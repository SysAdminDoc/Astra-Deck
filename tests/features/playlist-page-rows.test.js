'use strict';

// YouTube's playlist page can render rows as lockups and its header as a page-header
// view model, with no ytd-playlist-video-renderer on the page. These stubs answer a
// selector list the way a real row does: with the first selector naming a part it has.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDeclarations, loadFeature } = require('../helpers/monolith');
require('../../extension/core/text-metrics.js');
const {
    createWatchLaterCleanupFeature,
    createWatchLaterWorkbenchFeature
} = require('../../extension/features/watch-later/index.js');

const getVideoId = (href) => /[?&]v=([\w-]{11})/.exec(href || '')?.[1] || null;

function stubRow(parts, extra = {}) {
    const row = {
        style: {},
        dataset: {},
        ...extra,
        querySelector(list) {
            for (const selector of list.split(',').map((part) => part.trim())) {
                if (parts[selector]) return parts[selector];
            }
            return null;
        },
        querySelectorAll: (list) => list.split(',').map((part) => parts[part.trim()]).filter(Boolean),
        getAttribute: () => null
    };
    return row;
}

function clickable(extra = {}) {
    return { clicked: 0, click() { this.clicked += 1; }, ...extra };
}

function lockupRow({ id = 'GvgqDSnpRQM', title = 'Andrew Willis', watched = null, menu = clickable() } = {}) {
    const parts = {
        'a.ytLockupMetadataViewModelTitle': { href: `https://www.youtube.com/watch?v=${id}&list=PLx&index=1`, textContent: ` ${title} ` },
        'yt-content-metadata-view-model a[href^="/@"]': { textContent: 'Google Search Stories' },
        '.ytBadgeShapeText': { textContent: '1:30' },
        '.ytLockupMetadataViewModelMenuButton button': menu
    };
    if (watched !== null) {
        parts['.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment'] = { style: { width: `${watched}%` }, getAttribute: () => null };
    }
    return stubRow(parts);
}

function fakeDocument(answers, extra = {}) {
    return {
        createElement: () => ({ style: {}, dataset: {}, setAttribute() {}, addEventListener() {} }),
        querySelector: () => null,
        addEventListener() {},
        removeEventListener() {},
        querySelectorAll(selector) {
            for (const [marker, nodes] of answers) {
                if (selector.includes(marker)) return nodes;
            }
            return [];
        },
        ...extra
    };
}

const badgeRow = (text, id = 'GvgqDSnpRQM') => stubRow({
    'a[href*="/watch"]': { href: `https://www.youtube.com/watch?v=${id}` },
    '.ytBadgeShapeText': { textContent: text }
});

const rendered = (extra = {}) => ({
    appended: [],
    getClientRects: () => [{}],
    querySelector: () => null,
    appendChild(child) { this.appended.push(child); },
    ...extra
});
const hidden = (extra = {}) => rendered({ getClientRects: () => [], ...extra });

function helpers(document) {
    return loadDeclarations(
        ['PLAYLIST_PAGE', 'PLAYLIST_PAGE_ROW_SELECTOR', 'CardMenus', 'playlistMenuItemOwnership', 'removePlaylistRow', 'firstRenderedIn', 'findPlaylistPageActionsHost', 'readPlaylistPageRow'],
        { getVideoId, document, setTimeout, YTKitCore: globalThis.YTKitCore }
    );
}

function featureGlobals(document) {
    const { globalThis: _sandbox, ...declared } = helpers(document);
    return { ...declared, getVideoId, document, YTKitCore: globalThis.YTKitCore, isWatchPagePath: () => false };
}

test('a lockup row reads the same way as a legacy row', () => {
    const { readPlaylistPageRow } = helpers();
    const lockup = readPlaylistPageRow(lockupRow({ watched: 56 }));
    assert.equal(lockup.videoId, 'GvgqDSnpRQM');
    assert.equal(lockup.title, 'Andrew Willis');
    assert.equal(lockup.channel, 'Google Search Stories');
    assert.equal(lockup.durationText, '1:30');
    assert.equal(lockup.watchedPct, 56);

    const legacy = readPlaylistPageRow(stubRow({
        'a#video-title': { href: 'https://www.youtube.com/watch?v=V4DDt30Aat4&list=PLx', textContent: 'Mark Lesek' },
        'ytd-channel-name a': { textContent: 'Channel' },
        'ytd-thumbnail-overlay-time-status-renderer': { textContent: ' 2:39 ' },
        '#progress': { style: { width: '100%' } }
    }));
    assert.equal(legacy.videoId, 'V4DDt30Aat4');
    assert.equal(legacy.title, 'Mark Lesek');
    assert.equal(legacy.channel, 'Channel');
    assert.equal(legacy.durationText, '2:39');
    assert.equal(legacy.watchedPct, 100);
});

test('a deleted lockup row has no title, but its thumbnail link still names the video', () => {
    const { readPlaylistPageRow } = helpers();
    const row = readPlaylistPageRow(stubRow({
        'a[href*="/watch"]': { href: 'https://www.youtube.com/watch?v=fIc_VEQ7Vo0&list=PLx&index=2' }
    }));
    assert.equal(row.videoId, 'fIc_VEQ7Vo0');
    assert.equal(row.title, '');
    assert.equal(row.channel, '');
    assert.equal(row.durationText, '');
    assert.equal(row.watchedPct, 0);
});

test('only lockups on a playlist page count as playlist rows', () => {
    const { PLAYLIST_PAGE_ROW_SELECTOR } = helpers();
    const parts = PLAYLIST_PAGE_ROW_SELECTOR.split(',').map((part) => part.trim());
    assert.ok(parts.includes('ytd-playlist-video-renderer'));
    assert.ok(parts.includes('ytd-browse[page-subtype="playlist"] yt-lockup-view-model'));
    assert.ok(!parts.includes('yt-lockup-view-model'), 'a home feed lockup is not a playlist row');
});

test('the duration lands on the rendered header, not the hidden sidebar left in the DOM', () => {
    const sidebar = hidden();
    const header = rendered();
    const document = fakeDocument([
        ['yt-page-header-renderer', [sidebar, header]],
        ['yt-lockup-view-model', ['1:30', ' 2:30 ', 'LIVE'].map(badgeRow)]
    ]);
    const feature = loadFeature('showPlaylistDuration', {
        ...featureGlobals(document),
        formatDuration: (seconds) => `${seconds}s`,
        getMainVideoElement: () => null
    });
    feature._calculate();
    assert.equal(sidebar.appended.length, 0);
    assert.equal(header.appended.length, 1);
    assert.equal(header.appended[0].textContent, '240s');
});

test('no rendered header means no badge yet, so the mutation rule can try again', () => {
    const sidebar = hidden();
    const document = fakeDocument([
        ['yt-page-header-renderer', [sidebar]],
        ['yt-lockup-view-model', [badgeRow('1:30')]]
    ]);
    const feature = loadFeature('showPlaylistDuration', {
        ...featureGlobals(document),
        formatDuration: (seconds) => `${seconds}s`,
        getMainVideoElement: () => null
    });
    feature._calculate();
    assert.equal(sidebar.appended.length, 0);
});

function durationFeature(document, extra = {}) {
    return loadFeature('showPlaylistDuration', {
        ...featureGlobals(document),
        formatDuration: (seconds) => `${seconds}s`,
        getMainVideoElement: () => null,
        ...extra
    });
}

test('rows of a playlist you own count too, though their badge holds the time twice', () => {
    const header = rendered();
    const owned = (text) => stubRow({ 'ytd-thumbnail-overlay-time-status-renderer': { textContent: text } });
    const feature = durationFeature(fakeDocument([
        ['yt-page-header-renderer', [header]],
        ['ytd-playlist-video-renderer', [owned('8:248:24'), owned('1:00:001:00:00'), owned('1.301.30')]]
    ]));
    feature._calculate();
    assert.equal(header.appended[0].textContent, `${504 + 3600 + 90}s`);
});

test('the watch page totals its own panel, not the miniplayer copy or a playlist page left behind', () => {
    const host = rendered();
    const mini = badgeRow('9:00');
    mini.closest = (selector) => (selector === 'ytd-miniplayer' ? {} : null);
    const document = fakeDocument([
        ['ytd-playlist-panel-video-renderer', [badgeRow('1:00'), badgeRow('2:00'), mini]],
        ['yt-lockup-view-model', [badgeRow('5:00')]],
        ['#publisher-container', [host]]
    ]);
    durationFeature(document, { isWatchPagePath: () => true })._calculate();
    assert.equal(host.appended[0].textContent, '180s');
});

test('the total follows the rows when more load or another playlist opens', () => {
    const header = rendered({
        querySelector() { return this.appended[0] || null; }
    });
    const rows = [badgeRow('1:00')];
    let onMutation = null;
    const document = fakeDocument([['yt-page-header-renderer', [header]], ['yt-lockup-view-model', rows]], {
        querySelector: () => header.appended[0] || null
    });
    const feature = durationFeature(document, { addMutationRule: (_id, fn) => { onMutation = fn; } });
    const runs = [];
    feature._scheduleCalculate = (delay) => runs.push(delay);
    feature.init();
    feature._calculate();
    assert.equal(header.appended[0].textContent, '60s');

    onMutation();
    assert.equal(runs.length, 1, 'nothing changed, so only the start asked for a count');

    rows.push(badgeRow('2:00', 'V4DDt30Aat4'));
    onMutation();
    assert.equal(runs.length, 2);
    feature._calculate();
    assert.equal(header.appended.length, 1, 'the one badge is updated');
    assert.equal(header.appended[0].textContent, '180s');

    rows.splice(0, 2, badgeRow('4:00', 'XDgC4FMftpg'), badgeRow('5:00', 'fIc_VEQ7Vo0'));
    onMutation();
    assert.equal(runs.length, 3, 'the same number of rows from another playlist counts again');
});

test('the Watch Later tools take their button host from the rendered header', () => {
    const stale = hidden();
    const host = rendered();
    const { findPlaylistPageActionsHost } = helpers(fakeDocument([['yt-flexible-actions-view-model', [stale, host]]]));
    assert.ok(findPlaylistPageActionsHost() === host);
});

test('Quick Remove adds its button to lockup rows once', () => {
    const row = lockupRow();
    row.appended = [];
    row.appendChild = (child) => row.appended.push(child);
    const document = fakeDocument([['[can-reorder]', [rendered()]], ['yt-lockup-view-model', [row]]]);
    const feature = loadFeature('playlistQuickRemove', featureGlobals(document));
    feature._attachOverlays();
    feature._attachOverlays();
    assert.equal(row.appended.length, 1);
    assert.equal(row.dataset.ytkitQr, '1');
});

test('Quick Remove leaves the rows of someone else\'s playlist alone', () => {
    const row = lockupRow();
    row.appended = [];
    row.appendChild = (child) => row.appended.push(child);
    const document = fakeDocument([['yt-lockup-view-model', [row]]]);
    const feature = loadFeature('playlistQuickRemove', featureGlobals(document));
    feature._attachOverlays();
    assert.equal(row.appended.length, 0);
});

// One menu serves every row, as on YouTube. A removal rebinds the row elements:
// each one shows the next video and the last goes away.
const BIN = 'M19 3h-4V2a1 1 0 00-1-1h-4a1 1 0 00-1 1v1H5a2 2 0 00-2 2';
function playlistWithMenu(videos, { data = () => undefined, rebind = true } = {}) {
    const list = videos.map((video) => ({ ...video }));
    const removed = [];
    let openFor = -1;
    const rows = list.map((_video, index) => {
        const menu = { click() { openFor = index; } };
        const row = {
            dataset: {}, style: {}, isConnected: true, appended: [],
            appendChild(child) { this.appended.push(child); },
            get data() { return data('row', list[index]); },
            querySelector: (selector) => lockupRow({ ...list[index], menu }).querySelector(selector),
            querySelectorAll: (selector) => lockupRow({ ...list[index], menu }).querySelectorAll(selector)
        };
        return row;
    });
    const item = {
        textContent: '[後で見る]から削除',
        get data() { return data('item', list[openFor]); },
        matches: (selector) => selector === 'ytd-menu-service-item-renderer',
        closest: () => null,
        getAttribute: () => null,
        querySelector: () => null,
        querySelectorAll: () => [{ getAttribute: () => BIN }],
        click() {
            removed.push(list[openFor].id);
            if (rebind) list.splice(openFor, 1);
            openFor = -1;
        }
    };
    const dropdown = {
        style: {},
        getAttribute: () => (openFor < 0 ? 'true' : null),
        getBoundingClientRect: () => ({ width: 200, height: 90 }),
        querySelectorAll: () => [item]
    };
    const document = fakeDocument([], {
        body: { click() { openFor = -1; } },
        querySelectorAll(selector) {
            if (selector === 'tp-yt-iron-dropdown') return [dropdown];
            if (selector.includes('[can-reorder]')) return [rendered()];
            return selector.includes('yt-lockup-view-model') ? rows.slice(0, list.length) : [];
        }
    });
    return { document, rows, list, removed };
}

const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';
const C = 'CCCCCCCCCCC';

test('Remove Watched takes the watched videos and nothing else, though YouTube reuses the rows', async () => {
    const page = playlistWithMenu([{ id: A, watched: 95 }, { id: B, watched: 40 }, { id: C, watched: 100 }]);
    const location = { search: '?list=WL' };
    const feature = createWatchLaterCleanupFeature({ ...featureGlobals(page.document), window: { location } });
    const btn = { disabled: false, textContent: '' };
    await feature._removeWatched(btn);
    assert.deepEqual(page.removed, [A, C]);
    assert.deepEqual(page.list.map((video) => video.id), [B]);

    // Off Watch Later the button would press another playlist's "Remove from".
    location.search = '?list=PLother';
    const other = playlistWithMenu([{ id: A, watched: 100 }]);
    const offPage = createWatchLaterCleanupFeature({ ...featureGlobals(other.document), window: { location } });
    await offPage._removeWatched({ disabled: false, textContent: '' });
    assert.deepEqual(other.removed, [], 'nothing is removed from another playlist');
});

test('the Workbench scans lockup rows and removes one through its own menu', async () => {
    const page = playlistWithMenu([{ id: A, title: 'First' }, { id: B, title: 'Mark Kempton', watched: 100 }]);
    const feature = createWatchLaterWorkbenchFeature({
        ...featureGlobals(page.document),
        window: { location: { search: '?list=WL' } }
    });
    feature._ageCacheFor = () => null;
    feature._panel = { isConnected: true };
    feature._PACE_MS = 0;
    const entry = feature._scanRows()[1];
    assert.equal(entry.videoId, B);
    assert.equal(entry.title, 'Mark Kempton');
    assert.equal(entry.channel, 'Google Search Stories');
    assert.equal(entry.durationSec, 90);
    assert.equal(entry.durationKnown, true);
    assert.equal(entry.watchedPct, 100);
    assert.equal(await feature._removeRow(entry), true);
    assert.deepEqual(page.removed, [B]);
    assert.equal(await feature._removeRow(entry), false, 'its row is gone, and the one now in its place stays');
    assert.deepEqual(page.removed, [B]);
});

test('Quick Remove removes the video shown when its button is pressed', async () => {
    const page = playlistWithMenu([{ id: A }, { id: B }]);
    page.document.createElement = () => ({
        dataset: {}, isConnected: true, setAttribute() {}, addEventListener(_type, fn) { this.press = fn; }
    });
    const feature = loadFeature('playlistQuickRemove', featureGlobals(page.document));
    feature._attachOverlays();
    const press = () => page.rows[0].appended[0].press({ preventDefault() {}, stopPropagation() {} });
    press();
    await new Promise((resolve) => setTimeout(resolve, 200));
    press();
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.deepEqual(page.removed, [A, B], 'the first row element showed B by the second press');
});

test('a menu that belongs to another row is left alone', async () => {
    // YouTube names the row by its own entry ID (setVideoId), never the video's.
    const entries = { [A]: 'ENTRY_A', [B]: 'ENTRY_B' };
    const removal = (setVideoId) => ({ serviceEndpoint: { playlistEditEndpoint: { actions: [{ action: 'ACTION_REMOVE_VIDEO', setVideoId }] } } });
    const own = playlistWithMenu([{ id: A }, { id: B }], {
        data: (kind, video) => video && (kind === 'row' ? { setVideoId: entries[video.id] } : removal(entries[video.id]))
    });
    assert.equal(await helpers(own.document).removePlaylistRow(own.rows[1], { videoId: B }), true);
    assert.deepEqual(own.removed, [B]);

    const stale = playlistWithMenu([{ id: A }, { id: B }], {
        data: (kind, video) => video && (kind === 'row' ? { setVideoId: entries[video.id] } : removal('ENTRY_OLD'))
    });
    const { removePlaylistRow, playlistMenuItemOwnership } = helpers(stale.document);
    let looks = 0;
    assert.equal(await removePlaylistRow(stale.rows[1], { videoId: B, alive: () => (looks += 1) < 6 }), false);
    assert.deepEqual(stale.removed, []);

    const item = (action) => ({ matches: () => true, data: { serviceEndpoint: { playlistEditEndpoint: { actions: [{ action: 'ACTION_REMOVE_VIDEO', ...action }] } } } });
    assert.equal(playlistMenuItemOwnership(item({ removedVideoId: A }), {}, A), true);
    assert.equal(playlistMenuItemOwnership(item({ removedVideoId: A }), {}, B), false);
    assert.equal(playlistMenuItemOwnership(item({ setVideoId: 'ENTRY_A' }), {}, A), null, 'the extension cannot read the row');
    assert.equal(playlistMenuItemOwnership({ matches: () => true }, {}, A), null);
});

test('the Workbench reads a lockup age from its label, since the text is abbreviated', () => {
    const feature = createWatchLaterWorkbenchFeature(featureGlobals(fakeDocument([])));
    const row = lockupRow();
    row.querySelectorAll = (selector) => (selector.includes('yt-content-metadata-view-model')
        ? [{ getAttribute: () => '2.6 million views' }, { getAttribute: () => '13 years ago' }]
        : []);
    assert.equal(feature._publishedValue(row), '13 years ago');
});

test('Quick Remove knows an owned playlist by what is drawn, in any language', () => {
    const owned = (nodes) => loadFeature('playlistQuickRemove', featureGlobals(fakeDocument([['#edit-button', nodes]])))._isOwnedPlaylist();
    assert.equal(owned([rendered()]), true);
    assert.equal(owned([hidden(), rendered()]), true);
    // Signed in, someone else's playlist still carries the old header's edit button, never drawn.
    assert.equal(owned([hidden(), hidden()]), false);
    assert.equal(owned([]), false);
});
