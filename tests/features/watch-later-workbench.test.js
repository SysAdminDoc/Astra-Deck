'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { fakeNode, fakeDocument, fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/innertube-session.js');
const { createWatchLaterWorkbenchFeature } = require('../../extension/features/watch-later/index.js');

const watchLaterSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'watch-later', 'index.js'), 'utf8');

// Window widened when filters and recovery gained their own UI and native
// restore path — these slices are length-sensitive.
function featureSlice(id, span = 60000) {
    const start = watchLaterSource.indexOf(`id: '${id}'`);
    assert.notEqual(start, -1, `feature ${id} must exist in extension/features/watch-later/index.js`);
    return watchLaterSource.slice(start, start + span);
}

test('watchLaterWorkbench only activates on the WL playlist and bounds removal sessions', () => {
    const block = featureSlice('watchLaterWorkbench');
    assert.match(block, /params\.get\('list'\) === 'WL'/,
        'workbench must gate on the Watch Later playlist');
    assert.match(block, /_BATCH_LIMIT: 25/,
        'removal sessions are bounded to 25 rows per run');
    assert.match(block, /_PACE_MS: 400/,
        'removal clicks are paced at 400ms');
    assert.match(block, /matched\.slice\(0, this\._BATCH_LIMIT\)/,
        'each run consumes at most one batch');
});

test('watchLaterWorkbench keeps a capped removal log for recovery', () => {
    const block = featureSlice('watchLaterWorkbench');
    assert.match(block, /_LOG_KEY: 'ytkit-wl-removal-log'/,
        'removal log persists under a stable storage key');
    assert.match(block, /log\.slice\(-500\)/,
        'removal log is capped at 500 entries');
    assert.match(block, /Recovery list is in the removal log/,
        'completion toast points users at the recovery log');
});

test('watchLaterWorkbench filters, sorts, and exports the loaded scan', () => {
    const block = featureSlice('watchLaterWorkbench');
    assert.match(block, /watchedPct/,
        'scan must capture the watched percentage per row');
    assert.match(block, /ageDays/,
        'scan and matching must carry a conservative upload-age value');
    assert.match(block, /durationMin|durationMax/,
        'preview must support bounded duration filters');
    assert.match(block, /watchedState/,
        'matching must support explicit watched-state filters');
    assert.match(block, /duration-asc/,
        'preview supports duration sorting');
    assert.match(block, /videoId,title,channel,durationSec,watchedPct,watchedState,ageDays,publishedAt,url/,
        'CSV export carries the full column set');
    assert.match(block, /_csvEscape/,
        'CSV fields must be escaped');
    assert.match(block, /Scroll the playlist to load more rows/,
        'status must disclose that only loaded rows are covered (no silent cap)');
});

test('watchLaterWorkbench fails closed for unknown age or duration while matching explicit cleanup filters', () => {
    const feature = createWatchLaterWorkbenchFeature();
    const base = {
        watchedPct: 95,
        watchedState: 'watched',
        ageDays: 420,
        durationSec: 900,
        durationKnown: true,
        channel: 'Example Channel',
        title: 'Long Example'
    };
    assert.equal(feature._matches(base, {
        watched: 90, watchedState: 'watched', ageDays: 365,
        durationMin: 600, durationMax: 1200, channel: 'example', title: 'long'
    }), true, 'a row meeting every filter should match');
    assert.equal(feature._matches({ ...base, ageDays: null }, {
        watched: null, watchedState: 'any', ageDays: 365,
        durationMin: null, durationMax: null, channel: '', title: ''
    }), false, 'age filtering must not remove rows whose upload age is unknown');
    assert.equal(feature._matches({ ...base, durationKnown: false, durationSec: 0 }, {
        watched: null, watchedState: 'any', ageDays: null,
        durationMin: null, durationMax: 1200, channel: '', title: ''
    }), false, 'duration filtering must not remove rows whose duration is unknown');
    assert.equal(feature._watchedState(0), 'unwatched');
    assert.equal(feature._watchedState(12), 'in-progress');
    assert.equal(feature._watchedState(90), 'watched');
    const now = Date.parse('2026-08-11T00:00:00Z');
    assert.equal(feature._parseAgeDays('2 days ago', now), 2);
    assert.equal(feature._parseAgeDays('2 Jahren', now), 730);
});

// Fixed yt-dlp _make_sid_authorization vectors for https://www.youtube.com.
// The raw cookie values are "base=", "first" and "third", in scheme order.
const baseHash = 'SAPISIDHASH 1700000001_c2ffff6bf5929deaede716b1416139632c297465';
const firstHash = 'SAPISID1PHASH 1700000001_7a63edd6b4b0004a937ab4d798558bc31f703701';
const thirdHash = 'SAPISID3PHASH 1700000001_c4a463d3504e2d0851162928a2af3563d2577295';
const userBaseHash = 'SAPISIDHASH 1700000001_4c450561d39a6dd11f2b47a6de28e9c90b0a6901_u';
const userFirstHash = 'SAPISID1PHASH 1700000001_bbd8809659f8b7c8a53be24edf1910096fb92c28_u';
const userThirdHash = 'SAPISID3PHASH 1700000001_34eb3374fc10e3f500e398b06d1882de56571095_u';

test('Watch Later signs one, two and three cookies in yt-dlp order with and without a user ID', async (t) => {
    t.mock.method(Date, 'now', () => 1700000000800);
    const script = { textContent: '' };
    const doc = { cookie: '', querySelectorAll: selector => selector === 'script' ? [script] : [] };
    const feature = createWatchLaterWorkbenchFeature({ document: doc });
    for (const [cookie, plain, withUser] of [
        ['SAPISID=base=', baseHash, userBaseHash],
        ['__Secure-1PAPISID=first; SAPISID=base=', `${baseHash} ${firstHash}`, `${userBaseHash} ${userFirstHash}`],
        ['__Secure-3PAPISID=third; SAPISID=base=; __Secure-1PAPISID=first',
            `${baseHash} ${firstHash} ${thirdHash}`, `${userBaseHash} ${userFirstHash} ${userThirdHash}`]
    ]) {
        doc.cookie = cookie;
        script.textContent = '';
        assert.equal((await feature._innertubeAuthHeaders()).Authorization, plain);
        script.textContent = 'ytcfg.set({"DATASYNC_ID": "12345||", "SESSION_INDEX": 0});';
        assert.deepEqual(await feature._innertubeAuthHeaders(), {
            Authorization: withUser, 'X-Origin': 'https://www.youtube.com', 'X-Goog-AuthUser': '0'
        });
    }
});

test('Watch Later falls back to the third-party cookie and respects an explicit delegated channel', async (t) => {
    t.mock.method(Date, 'now', () => 1700000001000);
    const feature = createWatchLaterWorkbenchFeature({
        document: {
            cookie: 'OTHER_SAPISID=ignored; SAPISID=; __Secure-3PAPISID=third',
            querySelectorAll: () => [
                { textContent: 'var ytInitialData = {"DELEGATED_SESSION_ID":"999"};' },
                { textContent: 'ytcfg.set({"DATASYNC_ID":"111||12345","DELEGATED_SESSION_ID":"222"});' }
            ]
        }
    });
    assert.deepEqual(await feature._innertubeAuthHeaders(), {
        Authorization: `SAPISIDHASH 1700000001_34eb3374fc10e3f500e398b06d1882de56571095_u ${userThirdHash}`,
        'X-Origin': 'https://www.youtube.com', 'X-Goog-PageId': '222', 'X-Goog-AuthUser': '0'
    });
});

test('Watch Later sends an unsigned page request without session cookies', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'STATUS_SUCCEEDED' }));
    const feature = createWatchLaterWorkbenchFeature({
        document: { cookie: 'OTHER_SAPISID=ignored; SAPISID=', querySelectorAll: () => [] },
        TranscriptService: { _getInnertubeApiKey: () => '0123456789abcdefghij' }
    });
    await feature._editWatchLater('videoA123456');
    const [, { headers }] = fetch.mock.calls[0].arguments;
    assert.equal('Authorization' in headers, false);
    assert.equal('X-Origin' in headers, false);
});

test('watchLaterWorkbench appends recoverable sessions and restores one item or the whole bounded session', async (t) => {
    let log = [];
    t.mock.method(Date, 'now', () => 1700000001000);
    const pageFetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'STATUS_SUCCEEDED' }));
    const feature = createWatchLaterWorkbenchFeature({
        document: {
            cookie: 'SAPISID=base=',
            querySelectorAll: () => [
                { textContent: 'ytcfg.set({"DATASYNC_ID":"67890||12345"});' },
                { textContent: 'ytcfg.set({"SESSION_INDEX": "2"});' }
            ]
        },
        storageReadJSON: (_key, fallback) => log.length ? log : fallback,
        storageWriteJSON: (_key, value) => { log = value; },
        hasExtensionContext: () => true,
        TranscriptService: {
            _getInnertubeApiKey: () => '0123456789abcdefghij',
            _getClientVersion: () => '2.20260401.00.00'
        },
        extensionFetchJson: () => assert.fail('Playlist writes must stay on the page')
    });
    const sessionId = feature._appendLog([
        { videoId: 'videoA123456', title: 'A', channel: 'Channel A' },
        { videoId: 'videoB123456', title: 'B', channel: 'Channel B' }
    ]);
    assert.equal(typeof sessionId, 'string');
    assert.equal(log.length, 2);
    assert.ok(log.every(entry => entry.sessionId === sessionId && entry.restoredAt === null));

    assert.equal(await feature._restoreEntry(log[0]), true, 'per-item Undo should restore through YouTube');
    assert.equal(log[0].restoredAt > 0, true);
    const [url, request] = pageFetch.mock.calls[0].arguments;
    assert.equal(url, 'https://www.youtube.com/youtubei/v1/browse/edit_playlist?key=0123456789abcdefghij');
    assert.equal(request.method, 'POST');
    assert.equal(request.credentials, 'include');
    assert.equal(request.headers.Authorization, userBaseHash);
    assert.equal(request.headers['X-Origin'], 'https://www.youtube.com');
    assert.equal(request.headers['X-Goog-PageId'], '67890');
    assert.equal(request.headers['X-Goog-AuthUser'], '2');
    assert.deepEqual(JSON.parse(request.body).actions, [{ action: 'ACTION_ADD_VIDEO', addedVideoId: 'videoA123456' }]);

    const restored = await feature._undoSession(sessionId);
    assert.equal(restored, 1, 'Undo all should restore the remaining item in the session');
    assert.equal(log.every(entry => entry.restoredAt > 0), true);
    assert.equal(pageFetch.mock.callCount(), 2);
});

function restoreFeature(t, payloads) {
    let log = [];
    const toasts = [];
    t.mock.method(globalThis, 'fetch', async () => Response.json(payloads.shift() || { status: 'STATUS_SUCCEEDED' }));
    const feature = createWatchLaterWorkbenchFeature({
        document: { cookie: 'SAPISID=base=', querySelectorAll: () => [] },
        storageReadJSON: (_key, fallback) => log.length ? log : fallback,
        storageWriteJSON: (_key, value) => { log = value; },
        showToast: (message, color) => toasts.push({ message, color }),
        TranscriptService: { _getInnertubeApiKey: () => '0123456789abcdefghij' }
    });
    return { feature, toasts, log: () => log };
}

test('Watch Later Undo keeps a video recoverable when YouTube refuses the edit with HTTP 200', async (t) => {
    const { feature, toasts, log } = restoreFeature(t, [{ status: 'STATUS_FAILED' }]);
    feature._appendLog([{ videoId: 'videoA123456', title: 'A', channel: 'Channel A' }]);
    assert.equal(await feature._restoreEntry(log()[0]), false);
    assert.equal(log()[0].restoredAt, null, 'the video stays in the recovery list');
    assert.equal(toasts.at(-1).color, '#f59e0b', 'the failure is said, not a green success');
});

test('the panel\'s Undo all restores every listed video, whichever run removed it', async (t) => {
    const { feature, log } = restoreFeature(t, []);
    const first = feature._appendLog([{ videoId: 'videoA123456', title: 'A' }]);
    const second = feature._appendLog([{ videoId: 'videoB123456', title: 'B' }]);
    assert.notEqual(first, second);
    assert.equal(await feature._undoSession(second), 1, 'a toast\'s Undo restores its own run');
    assert.equal(await feature._undoSession(), 1, 'the earlier run is still listed, so Undo all reaches it');
    assert.equal(log().every(entry => entry.restoredAt > 0), true);
});

test('Undo all leaves alone removals another tab logged after the panel listed its own', async (t) => {
    const { feature, log } = restoreFeature(t, []);
    feature._appendLog([{ videoId: 'videoA123456', title: 'A' }]);
    feature._shownRecovery = new Set(log().map(entry => feature._recoveryKey(entry)));
    feature._appendLog([{ videoId: 'videoB123456', title: 'B' }]);
    assert.equal(await feature._undoSession(), 1, 'only the listed video comes back');
    assert.ok(!log().find(entry => entry.videoId === 'videoB123456').restoredAt);
});

test('watchLaterWorkbench routes its user-facing copy through locale keys', () => {
    const block = featureSlice('watchLaterWorkbench');
    assert.match(block, /heading\.textContent = t\('feature_watchLaterWorkbench_name', 'Watch Later Workbench'\)/,
        'panel title must route through t()');
    assert.match(block, /t\('wlwbPanelAria', 'Watch Later workbench'\)/,
        'panel dialog aria-label must route through t()');
    assert.match(block, /t\('wlwbStatusTpl', /,
        'preview status must route through the {matched}/{loaded} template key');
    assert.match(block, /t\('wlwbRemoveMatchedTpl', /,
        'run button label must route through the {limit} template key');
    const en = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'));
    for (const key of [
        'wlwbPanelAria', 'wlwbStatusTpl', 'wlwbRemoveMatchedTpl', 'wlwbOpenBtn',
        'wlwbAgePlaceholder', 'wlwbDurationMinPlaceholder', 'wlwbWatchedStateAria',
        'wlwbRecoveryTitle', 'wlwbUndoAll',
        // Was one key carrying "video(s)". Chrome's i18n has no plural support,
        // so a count string is a pair chosen between at the call site; both
        // halves have to exist or one of them renders as the raw key.
        'wlwbRestoredBatchTplOne', 'wlwbRestoredBatchTplOther'
    ]) {
        assert.ok(en[key]?.message, `en messages must define ${key}`);
    }
});

test('watchLaterWorkbench cleans up its UI on destroy', () => {
    const documentRef = fakeTreeDocument();
    const expectedHost = documentRef.createElement('main');
    const wrongTarget = documentRef.createElement('aside');
    documentRef.body.append(expectedHost, wrongTarget);
    const panel = documentRef.createElement('section');
    const button = documentRef.createElement('button');
    const style = documentRef.createElement('style');
    expectedHost.append(panel, button, style);
    const removedRules = [];
    const feature = createWatchLaterWorkbenchFeature({
        document: documentRef,
        removeNavigateRule: (id) => removedRules.push(id)
    });
    feature._panel = panel;
    feature._btn = button;
    feature._styleEl = style;

    feature.destroy();

    assert.deepEqual(removedRules, ['watchLaterWorkbench']);
    assert.equal(expectedHost.children.length, 0,
        'destroy must remove every owned node from its rendered host');
    assert.equal(wrongTarget.children.length, 0,
        'the placement oracle must stay empty when teardown targets the real host');
    assert.equal(feature._panel, null);
    assert.equal(feature._btn, null);
    assert.equal(feature._styleEl, null);
    assert.equal(feature._navRule, null);
});

// ── Render assertions ───────────────────────────────────────────────────────
// The tests above prove the data half: what gets logged, restored, filtered.
// The DOM half was covered only by source pins, so a render path could be
// broken in any way that still left the right text in ytkit.js and every test
// stayed green. The shared helper attaches for real now, so these drive
// _renderRecovery and read the tree it actually builds.

function recoveryHarness(entries) {
    let log = entries;
    const documentRef = fakeTreeDocument();
    const wrongTarget = documentRef.createElement('aside');
    const panel = documentRef.createElement('section');
    const status = documentRef.createElement('div');
    status.className = 'ytkit-wlwb-recovery-status';
    const list = documentRef.createElement('div');
    list.className = 'ytkit-wlwb-recovery-list';
    const undoAll = documentRef.createElement('button');
    panel.append(status, list, undoAll);
    documentRef.body.append(wrongTarget, panel);
    const feature = createWatchLaterWorkbenchFeature({
        document: documentRef,
        storageReadJSON: (_key, fallback) => (log.length ? log : fallback),
        storageWriteJSON: (_key, value) => { log = value; },
        hasExtensionContext: () => true
    });
    feature._panel = panel;
    feature._undoAllBtn = undoAll;
    return { documentRef, feature, status, list, wrongTarget };
}

function recoverable(videoId, title, channel) {
    return {
        videoId, title, channel,
        sessionId: 'session-1',
        removedAt: 1,
        restoredAt: null
    };
}

test('watchLaterWorkbench builds one recovery row per restorable entry', () => {
    const { documentRef, feature, status, list, wrongTarget } = recoveryHarness([
        recoverable('videoA123456', 'First video', 'Channel A'),
        recoverable('videoB123456', 'Second video', 'Channel B')
    ]);

    feature._renderRecovery();

    assert.equal(list.children.length, 2, 'each recoverable entry should render a row');
    const [first] = list.children;
    assert.equal(first.className, 'ytkit-wlwb-recovery-row');
    assert.equal(first.children.length, 2, 'a row is a label plus its Undo button');
    assert.equal(first.children[0].textContent, 'First video',
        'the label should carry the stored title');
    assert.equal(first.children[1].tagName, 'BUTTON');
    assert.ok(first.children[1].textContent, 'the Undo control needs a label');
    assert.equal(first.parentElement, list, 'rows must attach to the recovery list');
    assert.equal(documentRef.contains(first), true, 'rows must exist in the connected page tree');
    assert.equal(wrongTarget.children.length, 0,
        'the recovery renderer must not redirect rows into a sibling host');
    assert.match(status.textContent, /2/, 'the status line should count what it rendered');
    assert.equal(feature._undoAllBtn.disabled, false, 'Undo all is available when work exists');
});

test('watchLaterWorkbench empties the recovery list when nothing is restorable', () => {
    const { feature, status, list } = recoveryHarness([]);

    feature._renderRecovery();

    assert.equal(list.children.length, 0, 'no entries means no rows');
    assert.ok(status.textContent.length > 0, 'the empty state still needs to say something');
    assert.doesNotMatch(status.textContent, /\d/,
        'the empty state should not report a count');
    assert.equal(feature._undoAllBtn.disabled, true, 'Undo all is disabled with nothing to undo');
});

test('watchLaterWorkbench replaces previous recovery rows instead of appending to them', () => {
    // replaceChildren is the only thing standing between a re-render and a
    // list that grows a duplicate set of rows on every restore.
    const { feature, list } = recoveryHarness([
        recoverable('videoA123456', 'First video', 'Channel A')
    ]);

    feature._renderRecovery();
    feature._renderRecovery();
    feature._renderRecovery();

    assert.equal(list.children.length, 1,
        're-rendering must rebuild the list, not stack onto it');
});

test('watchLaterWorkbench renders a restorable entry that has no title', () => {
    // Removal logs written before titles were captured carry only an id.
    const { feature, list } = recoveryHarness([
        { videoId: 'videoC123456', sessionId: 's', removedAt: Date.now(), restoredAt: null }
    ]);

    feature._renderRecovery();

    assert.equal(list.children.length, 1);
    assert.equal(list.children[0].children[0].textContent, 'videoC123456',
        'the id stands in for a missing title rather than rendering blank');
});

test('watchLaterWorkbench renders a labelled zero-match state with recovery guidance', () => {
    const list = fakeNode({ tag: 'div', attributes: { class: 'ytkit-wlwb-list' } });
    const status = fakeNode({ tag: 'div', attributes: { class: 'ytkit-wlwb-status' } });
    const feature = createWatchLaterWorkbenchFeature({
        document: fakeDocument(() => [])
    });
    feature._panel = fakeNode({ tag: 'div' });
    feature._panel.querySelector = (selector) => {
        if (selector === '.ytkit-wlwb-list') return list;
        if (selector === '.ytkit-wlwb-status') return status;
        return null;
    };
    feature._scanRows = () => [];
    feature._renderRecovery = () => {};

    feature._refreshPreview();

    assert.equal(list.children.length, 1, 'zero matches must render one state instead of a blank list');
    const empty = list.children[0];
    assert.equal(empty.className, 'ytkit-wlwb-empty');
    assert.equal(empty.getAttribute('role'), 'status');
    assert.equal(empty.getAttribute('aria-labelledby'), 'ytkit-wlwb-empty-title');
    assert.equal(empty.children[0].tagName, 'STRONG');
    assert.equal(empty.children[0].id, 'ytkit-wlwb-empty-title');
    assert.match(empty.children[0].textContent, /videos/i);
    assert.match(empty.children[1].textContent, /filter|scroll/i,
        'the state must explain how to recover matches');
    assert.match(status.textContent, /0/, 'the live summary must still report the loaded count');
});
