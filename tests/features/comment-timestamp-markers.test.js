'use strict';

// Comment Timestamps on the Progress Bar: the top comments are read through
// the extension's fetch proxy and every timestamp link YouTube made in them
// becomes a dot above the progress bar.

const test = require('node:test');
const assert = require('node:assert/strict');

const { fakeTreeDocument, loadFeature } = require('../helpers/monolith');

const VIDEO = 'abc12345678';

function comment(text, runs) {
    return {
        payload: {
            commentEntityPayload: {
                properties: {
                    content: {
                        content: text,
                        commandRuns: runs.map(([startIndex, length, startTimeSeconds, videoId = VIDEO]) => ({
                            startIndex,
                            length,
                            onTap: { innertubeCommand: { watchEndpoint: { videoId, startTimeSeconds } } }
                        }))
                    }
                }
            }
        }
    };
}

function pageOf(comments, nextToken) {
    const items = nextToken
        ? [{ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: nextToken } } } }]
        : [];
    return {
        onResponseReceivedEndpoints: [
            { reloadContinuationItemsCommand: { continuationItems: [{ commentsHeaderRenderer: {} }] } },
            { reloadContinuationItemsCommand: { continuationItems: [{ commentThreadRenderer: {} }, ...items] } }
        ],
        frameworkUpdates: { entityBatchUpdate: { mutations: comments } }
    };
}

function build(responses) {
    const document = fakeTreeDocument();
    const bar = document.createElement('div');
    bar.className = 'ytp-progress-bar';
    document.body.append(bar);
    const video = document.createElement('video');
    video.duration = 600;
    video.currentTime = 0;
    document.body.append(video);
    const requests = [];
    let rule = null;
    const feature = loadFeature('commentTimestampMarkers', {
        document,
        isWatchPagePath: () => true,
        getVideoId: () => VIDEO,
        getMainVideoElement: () => video,
        getPlayerProgressBar: () => bar,
        TranscriptService: { _getClientVersion: () => '2.20261201.00.00' },
        addNavigateRule: (_id, fn) => { rule = fn; fn(); },
        extensionFetchJson: async (request) => {
            const body = JSON.parse(request.data);
            requests.push({ body, credentials: request.credentials });
            const key = body.videoId ? 'watch' : body.continuation;
            return { data: responses[key] || {} };
        }
    });
    return { feature, bar, video, requests, rerun: () => rule?.() };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

const WATCH = {
    contents: { twoColumnWatchNextResults: { results: { results: { contents: [
        { videoPrimaryInfoRenderer: {} },
        { itemSectionRenderer: { sectionIdentifier: 'comment-item-section', contents: [
            { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: 'p1' } } } }
        ] } }
    ] } } } }
};

test('timestamp links in the top comments become dots that seek, grouped and kept inside the video', async (t) => {
    const { feature, bar, video, requests } = build({
        watch: WATCH,
        p1: pageOf([
            comment('0:30 intro ends\n5:00 - the drop', [[0, 4, 30], [16, 4, 300]]),
            // A link to some other video and a time past the end are not dots.
            comment('see 1:00 here and 20:00', [[4, 4, 60, 'zzzzzzzzzzz'], [18, 5, 1200]])
        ], 'p2'),
        p2: pageOf([comment('5:01 best part', [[0, 4, 301]])])
    });
    t.after(() => feature.destroy());
    feature.init();
    await settle(); await settle(); await settle();

    assert.deepEqual(requests.map(r => r.body.videoId || r.body.continuation), [VIDEO, 'p1', 'p2']);
    assert.ok(requests.every(r => r.credentials === 'omit'), 'comments are read signed out');
    const dots = bar.querySelectorAll('.ytkit-comment-ts-dot');
    assert.deepEqual(dots.map(d => d.dataset.seconds), ['30', '300']);
    assert.equal(dots[0].style.left, '5%');
    assert.equal(dots[1].dataset.many, 'true');
    assert.equal(dots[1].title, '5:00, linked in 2 comments\n\u2022 the drop\n\u2022 best part');
    assert.equal(dots[0].title, '0:30, linked in a comment\n\u2022 intro ends');

    dots[1].dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    assert.equal(video.currentTime, 300);
    const press = { type: 'pointerdown', stopped: false, stopPropagation() { this.stopped = true; } };
    dots[1].dispatchEvent(press);
    assert.equal(press.stopped, true, 'pressing a dot does not reach the bar and start a scrub');
});

test('a revisit uses the cache, and destroy takes every dot away', async () => {
    const { feature, bar, requests, rerun } = build({
        watch: WATCH,
        p1: pageOf([comment('2:00 here', [[0, 4, 120]])])
    });
    feature.init();
    await settle(); await settle();
    assert.equal(bar.querySelectorAll('.ytkit-comment-ts-dot').length, 1);
    feature._videoId = null;
    rerun();
    assert.equal(requests.length, 2, 'the same video is not fetched twice');
    assert.equal(bar.querySelectorAll('.ytkit-comment-ts-dot').length, 1);
    feature.destroy();
    assert.equal(bar.querySelectorAll('.ytkit-comment-ts-dot').length, 0);
});
