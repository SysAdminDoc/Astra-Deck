'use strict';

// The transcript highlighted the spoken line and never scrolled, so on any
// video longer than a screenful the highlight walked off the bottom. These
// drive the real panel over a list with real numbers for its geometry.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature, fakeTreeDocument } = require('../helpers/monolith');

const VIDEO_ID = 'abc12345678';
const LINE = 50;
const LIST = 400;

async function openTranscript({ settings = {}, reduced = false, at = 0, lines = 40 } = {}) {
    const document = fakeTreeDocument();
    const flexy = document.createElement('ytd-watch-flexy');
    const secondary = document.createElement('div');
    secondary.id = 'secondary';
    flexy.appendChild(secondary);
    const video = document.createElement('video');
    video.currentTime = at;
    document.body.append(flexy, video);
    const feature = loadFeature('transcriptViewer', {
        document,
        window: { matchMedia: () => ({ matches: reduced }) },
        location: { href: `https://www.youtube.com/watch?v=${VIDEO_ID}` },
        appState: { settings },
        getVideoId: () => VIDEO_ID,
        clearCustomHighlight() {},
        setCustomHighlight: () => false,
        addNavigateRule() {},
        removeNavigateRule() {},
        // Ten seconds a line, silent for the last two.
        fetchTranscriptWithFallback: async () => ({
            cues: Array.from({ length: lines }, (_unused, index) => ({ start: index * 10, end: index * 10 + 8, text: `line ${index}` })),
            track: { languageCode: 'en' },
            provenance: { source: 'player-global', language: 'en', expiresAt: 1 }
        })
    });
    const create = document.createElement.bind(document);
    const jumps = [];
    let body;
    document.createElement = (tag) => {
        const node = create(tag);
        node.getBoundingClientRect = () => {
            const top = node === body ? 100
                : 100 + (body?.children.indexOf(node) ?? 0) * LINE - body.scrollTop;
            const height = node === body ? body.clientHeight : LINE;
            return { top, bottom: top + height, height };
        };
        return node;
    };
    feature._create();
    const panel = feature._panel;
    body = panel.querySelector('.ytkit-transcript-body');
    body.clientHeight = LIST;
    body.scrollTop = 0;
    body.scrollTo = ({ top, behavior }) => {
        jumps.push(behavior);
        body.scrollTop = Math.max(0, top);
        body.dispatchEvent({ type: 'scroll' });
    };
    await new Promise((resolve) => setImmediate(resolve));
    const back = panel.querySelector('.ytkit-transcript-follow');
    return {
        document, feature, panel, body, back, jumps, video,
        play(seconds) { video.currentTime = seconds; feature._timeUpdateHandler(); },
        hand(type, top) {
            body.dispatchEvent({ type });
            body.scrollTop = top;
            body.dispatchEvent({ type: 'scroll' });
        },
        shown(index) {
            const top = index * LINE - body.scrollTop;
            return top >= 0 && top + LINE <= LIST;
        }
    };
}

test('the spoken line stays in view through the whole video, with few movements', async () => {
    const view = await openTranscript();
    for (let second = 0; second < 400; second += 1) {
        view.play(second);
        assert.ok(view.shown(Math.floor(second / 10)), `line ${Math.floor(second / 10)} at ${second}s`);
    }
    assert.ok(view.jumps.length > 3 && view.jumps.length < 12, `${view.jumps.length} movements for 40 lines`);
    assert.ok(view.jumps.every((behavior) => behavior === 'smooth'));
    assert.equal(view.back.hidden, true, 'its own scrolling never counts as the viewer\'s');
    view.play(5);
    assert.ok(view.shown(0), 'and it follows a seek back');
});

test('scrolling by hand stops the following until "Back to current line"', async () => {
    for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
        const view = await openTranscript();
        view.play(100);
        assert.equal(view.back.hidden, true);
        view.hand(type, 1500);
        assert.equal(view.back.hidden, false, type);
        assert.equal(view.back.textContent, 'Back to current line');
        view.play(200);
        assert.equal(view.body.scrollTop, 1500, 'the list stays where the viewer put it');

        view.back.dispatchEvent({ type: 'click' });
        assert.ok(view.shown(20));
        assert.equal(view.back.hidden, true);
        assert.ok(view.document.activeElement === view.body.children[20], 'focus moves to the line, not to nothing');
        view.play(390);
        assert.ok(view.shown(39), 'and it follows again');
    }
});

test('a scroll nobody made by hand doesn\'t stop the following', async () => {
    const view = await openTranscript();
    view.play(100);
    view.body.scrollTop = 40;
    view.body.dispatchEvent({ type: 'scroll' });
    assert.equal(view.back.hidden, true, 'the browser keeping its place in a list that changed');
    view.play(110);
    assert.ok(view.shown(11));
});

test('pressing a line jumps there and follows from it', async () => {
    const view = await openTranscript();
    view.hand('wheel', 1500);
    view.body.dispatchEvent({ type: 'pointerdown' });
    view.body.children[32].dispatchEvent({ type: 'click' });
    assert.equal(view.video.currentTime, 320);
    assert.equal(view.back.hidden, true);
    view.play(390);
    assert.ok(view.shown(39));
});

test('reduced motion, from the system or from Astra, jumps instead of gliding', async () => {
    for (const options of [{ reduced: true }, { settings: { reducedMotion: true } }]) {
        const view = await openTranscript(options);
        view.play(300);
        assert.ok(view.shown(30));
        assert.deepEqual([...new Set(view.jumps)], ['instant']);
    }
});

test('a seek moves the list before the video has loaded there', async () => {
    const view = await openTranscript();
    view.video.currentTime = 300;
    view.video.dispatchEvent({ type: 'seeking' });
    assert.ok(view.shown(30));
    view.feature.destroy();
    view.video.currentTime = 0;
    view.video.dispatchEvent({ type: 'seeking' });
    view.video.dispatchEvent({ type: 'timeupdate' });
    assert.equal(view.jumps.length, 1, 'turning the panel off stops the listening');
});

test('an ad in the middle leaves the list where it was', async () => {
    const view = await openTranscript();
    const player = view.document.createElement('div');
    player.className = 'html5-video-player';
    view.document.body.append(player);
    player.append(view.video);
    view.play(300);
    const before = view.body.scrollTop;
    const jumps = view.jumps.length;
    player.classList.add('ad-showing');
    for (const second of [0, 5, 14]) view.play(second);
    assert.deepEqual([view.body.scrollTop, view.jumps.length], [before, jumps], 'the ad\'s clock isn\'t the video\'s');
    player.classList.remove('ad-showing');
    view.play(390);
    assert.ok(view.shown(39));
});

test('a video opened part way through, paused, starts on its line', async () => {
    const view = await openTranscript({ at: 250 });
    assert.ok(view.shown(25));
});

test('the status line says where the transcript came from, for each way of getting it', async () => {
    const view = await openTranscript();
    const status = () => [view.panel.querySelector('.ytkit-transcript-meta__pill'), view.panel.querySelector('.ytkit-transcript-meta__copy')]
        .map((node) => node.textContent);
    assert.equal(status()[1], 'Loaded from the current page player data at an unknown time; en.');
    view.feature._showTranscriptProvenance('English', { source: 'dom-panel', language: 'de', fallbackReason: 'track-refresh' });
    assert.deepEqual(status(), ['Panel Fallback', 'Loaded from the current YouTube transcript panel at an unknown time; de.']);
    view.feature._showTranscriptProvenance('English', { source: 'innertube-player', language: 'en', fallbackReason: 'track-refresh' });
    assert.deepEqual(status(), ['Refreshed Track', 'Replaced an expired caption URL from fresh YouTube player data; fetched at an unknown time; en.']);
});

test('the list catches up after being collapsed, and the way back hides with it', async () => {
    const view = await openTranscript();
    const toggle = view.panel.querySelector('.ytkit-transcript-toggle');
    const collapse = () => {
        view.body.clientHeight = view.body.hidden ? LIST : 0;
        toggle.dispatchEvent({ type: 'click' });
    };
    collapse();
    view.play(300);
    assert.equal(view.jumps.length, 0, 'nothing to scroll while it\'s closed');
    collapse();
    assert.ok(view.shown(30));

    view.hand('wheel', 0);
    collapse();
    assert.equal(view.back.hidden, true);
    collapse();
    assert.equal(view.back.hidden, false);
    assert.equal(view.body.scrollTop, 0);
});
