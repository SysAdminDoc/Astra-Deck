'use strict';

// Astra Downloader saves into its own folder (Videos unless changed), so the
// browser's download list never shows the file. The progress panel said
// "finished successfully" and closed four seconds later, the Save to row
// showed the video folder on the Audio tab, and History listed titles with no
// location, so a finished download could not be found from the extension.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createDownloadUIFeature } = require('../extension/features/download-ui');
const { fakeNode, fakeTreeDocument } = require('./helpers/monolith');

const settle = async () => {
    for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

const walk = (root) => {
    const all = [];
    (function visit(node) { all.push(node); for (const child of node.children || []) visit(child); })(root);
    return all;
};
const byClass = (root, name) => walk(root).find((node) => String(node.className).split(/\s+/).includes(name)) || null;
const fire = (node, type, event = {}) => {
    for (const callback of node.listeners?.get(type) || []) callback({ type, ...event });
};

/** A companion's error the way extensionFetchJson throws it. */
const httpError = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status }, data });

/** Swap navigator for one test; Node's own is a getter with no setter. */
function fakeClipboard(t) {
    const copied = [];
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: { clipboard: { writeText: async (text) => { copied.push(text); } } },
    });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'navigator', original);
        else delete globalThis.navigator;
    });
    return copied;
}

/** Run one progress panel against a scripted companion. */
async function finishDownload({ status, config = null, audioOnly = false, documentRef = null, canReveal = false, reveal = null }) {
    const realSetTimeout = globalThis.setTimeout;
    const timers = [];
    const requests = [];
    const reveals = [];
    const toasts = [];
    globalThis.document = documentRef || fakeTreeDocument(() => null);
    globalThis.setTimeout = (_fn, ms) => { timers.push(ms); return 0; };
    const feature = createDownloadUIFeature({
        showToast: (message, color) => toasts.push({ message, color }),
        t: (_key, fallback) => fallback,
        extensionFetchJson: async (request) => {
            const path = new URL(request.url).pathname;
            requests.push(path);
            if (path.startsWith('/status/')) return { data: status };
            if (path === '/config') return { data: config };
            if (path.startsWith('/reveal/') && reveal) {
                reveals.push(request);
                return reveal(request);
            }
            throw new Error(`unexpected ${path}`);
        },
    });
    feature.MediaDLManager._canReveal = canReveal;
    try {
        feature.showDownloadProgress('job1', 'tok', audioOnly);
        await settle();
    } finally {
        globalThis.setTimeout = realSetTimeout;
    }
    const panel = globalThis.document.body.children.find((node) => node.id === 'ytkit-dl-progress-job1');
    return { feature, panel, timers, requests, reveals, toasts };
}

test('a finished download names the file it saved and stays until closed', async () => {
    const file = 'C:\\Users\\me\\Videos\\Frosty Drip (TikTok Version).mp4';
    const { panel, timers, requests } = await finishDownload({
        status: { status: 'complete', progress: 100, title: 'Frosty Drip', filename: file },
    });
    assert.equal(panel.dataset.state, 'success');
    const saved = byClass(panel, 'ytkit-dl-progress__saved');
    assert.equal(saved.hidden, false);
    assert.equal(byClass(panel, 'ytkit-dl-progress__saved-label').textContent, 'Saved to');
    assert.equal(byClass(panel, 'ytkit-dl-progress__saved-path').textContent, file);
    assert.equal(byClass(panel, 'ytkit-dl-progress__copy').textContent, 'Copy path');
    assert.equal(panel.isConnected, true);
    assert.ok(!timers.includes(4000), 'a panel with a location is not closed on a timer');
    assert.ok(!requests.includes('/config'), 'the reported file needs no folder lookup');
});

test('Open folder asks the companion to show the file, by id only', async (t) => {
    const copied = fakeClipboard(t);
    const file = 'C:\\Users\\me\\Videos\\Clip.mp4';
    const { panel, reveals, toasts } = await finishDownload({
        status: { status: 'complete', progress: 100, filename: file },
        canReveal: true,
        reveal: () => ({ data: { ok: true, revealed: 'file', path: file } }),
    });
    const button = byClass(panel, 'ytkit-dl-progress__copy');
    assert.equal(button.textContent, 'Open folder');
    assert.equal(button.dataset.action, 'open-folder');
    assert.equal(button.getAttribute('aria-label'), 'Show the downloaded file in File Explorer');

    fire(button, 'click');
    await settle();

    assert.equal(reveals.length, 1);
    const [request] = reveals;
    assert.equal(request.method, 'POST');
    assert.equal(new URL(request.url).pathname, '/reveal/job1');
    assert.equal(request.headers['X-Auth-Token'], 'tok');
    assert.equal(request.retry, false, 'every call opens a window, so it is never retried');
    assert.ok(!String(request.data || '').includes('Clip.mp4'), 'the path never travels to the companion');
    assert.deepEqual(toasts.map((item) => item.message), ['Opened in File Explorer']);
    assert.deepEqual(copied, []);
    assert.equal(button.disabled, false);
});

test('an older companion, or a folder with no file, keeps Copy path', async (t) => {
    const copied = fakeClipboard(t);
    const older = await finishDownload({
        status: { status: 'complete', progress: 100, filename: 'C:\\V\\a.mp4' },
        canReveal: false,
    });
    const olderButton = byClass(older.panel, 'ytkit-dl-progress__copy');
    assert.equal(olderButton.textContent, 'Copy path');
    assert.equal(olderButton.dataset.action, 'copy-path');
    fire(olderButton, 'click');
    await settle();
    assert.deepEqual(copied, ['C:\\V\\a.mp4']);
    assert.ok(!older.requests.some((path) => path.startsWith('/reveal/')));

    const folderOnly = await finishDownload({
        status: { status: 'complete', progress: 100 },
        config: { downloadPath: 'C:\\Users\\me\\Videos' },
        canReveal: true,
    });
    assert.equal(byClass(folderOnly.panel, 'ytkit-dl-progress__copy').textContent, 'Copy path',
        'a folder from /config has no file for the companion to select');
});

test('Open folder explains a moved file and a missing folder', async (t) => {
    const copied = fakeClipboard(t);
    const moved = await finishDownload({
        status: { status: 'complete', progress: 100, filename: 'C:\\V\\gone.mp4' },
        canReveal: true,
        reveal: () => ({ data: { ok: true, revealed: 'folder', path: 'C:\\V', fileMissing: true } }),
    });
    fire(byClass(moved.panel, 'ytkit-dl-progress__copy'), 'click');
    await settle();
    assert.deepEqual(moved.toasts.map((item) => item.message),
        ['The file was moved or renamed, so its folder opened instead.']);

    const missing = await finishDownload({
        status: { status: 'complete', progress: 100, filename: 'C:\\Gone\\a.mp4' },
        canReveal: true,
        reveal: () => { throw httpError(410, { code: 'file-missing' }); },
    });
    fire(byClass(missing.panel, 'ytkit-dl-progress__copy'), 'click');
    await settle();
    assert.deepEqual(missing.toasts.map((item) => item.message), ['That folder no longer exists.']);
    assert.deepEqual(copied, [], 'a path to a folder that is gone is not worth copying');
});

test('when the companion cannot open it, the path is copied instead', async (t) => {
    const copied = fakeClipboard(t);
    const { panel, toasts } = await finishDownload({
        status: { status: 'complete', progress: 100, filename: 'C:\\V\\a.mp4' },
        canReveal: true,
        reveal: () => { throw httpError(404, { code: 'download-not-found' }); },
    });
    fire(byClass(panel, 'ytkit-dl-progress__copy'), 'click');
    await settle();
    assert.deepEqual(copied, ['C:\\V\\a.mp4']);
    assert.deepEqual(toasts.map((item) => item.message), ["Couldn't open the folder, so the path was copied."]);
});

test('the location stays hidden while a download is still running', async () => {
    const { panel } = await finishDownload({ status: { status: 'downloading', progress: 40 } });
    assert.equal(byClass(panel, 'ytkit-dl-progress__saved').hidden, true);
});

test('a companion that reports no file falls back to the folder it saves into', async () => {
    const config = { downloadPath: 'C:\\Users\\me\\Videos', audioDownloadPath: 'C:\\Users\\me\\Music' };
    const audio = await finishDownload({ status: { status: 'complete', progress: 100 }, config, audioOnly: true });
    assert.equal(byClass(audio.panel, 'ytkit-dl-progress__saved-path').textContent, 'C:\\Users\\me\\Music');

    const video = await finishDownload({ status: { status: 'complete', progress: 100 }, config, audioOnly: false });
    assert.equal(byClass(video.panel, 'ytkit-dl-progress__saved-path').textContent, 'C:\\Users\\me\\Videos');

    const noAudioFolder = await finishDownload({
        status: { status: 'complete', progress: 100 },
        config: { DownloadPath: 'D:\\Media' },
        audioOnly: true,
    });
    assert.equal(byClass(noAudioFolder.panel, 'ytkit-dl-progress__saved-path').textContent, 'D:\\Media',
        'audio with no audio folder goes where the companion puts it, the download folder');
});

test('with no file and no folder the panel closes as before', async () => {
    const { panel, timers } = await finishDownload({ status: { status: 'complete', progress: 100 }, config: null });
    assert.equal(byClass(panel, 'ytkit-dl-progress__saved').hidden, true);
    assert.ok(timers.includes(4000));
});

test('a new download clears a finished panel instead of stacking over it', async () => {
    const first = await finishDownload({
        status: { status: 'complete', progress: 100, filename: 'C:\\V\\a.mp4' },
    });
    assert.equal(first.panel.isConnected, true);
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try {
        first.feature.showDownloadProgress('job2', 'tok', false);
    } finally {
        globalThis.setTimeout = realSetTimeout;
    }
    const ids = globalThis.document.body.children.map((node) => node.id).filter(Boolean);
    assert.ok(!ids.includes('ytkit-dl-progress-job1'), 'the finished panel is gone');
    assert.ok(ids.includes('ytkit-dl-progress-job2'));
});

/** Render one History page from scripted rows; returns the list items. */
async function renderHistory(entries, options = {}) {
    globalThis.document = fakeTreeDocument(() => null);
    const feature = createDownloadUIFeature({ t: (_key, fallback) => fallback, ...options });
    const history = feature.downloadHistoryPanel;
    const panel = fakeNode({ tag: 'div' });
    const body = fakeNode({ tag: 'div' });
    body.replaceChildren = () => { body.children.length = 0; };
    const parts = { body, count: fakeNode({ tag: 'div' }), previous: {}, next: {}, export: {} };
    panel.querySelector = (selector) => {
        if (selector.includes('__body')) return parts.body;
        if (selector.includes('__count')) return parts.count;
        const action = /data-history-action="(\w+)"/.exec(selector)?.[1];
        return parts[action] || null;
    };
    history._panel = panel;
    history._fetchHistory = async () => ({
        history: entries,
        offset: 0,
        filteredTotal: entries.length,
        total: entries.length,
        hasMore: false,
    });
    return { feature, render: async () => { await history._renderHistory(); return body.children[0].children; } };
}

const openButtonOf = (row) => row.children.find((node) => node.dataset?.action === 'open-folder') || null;

test('download history shows where each finished file was saved', async () => {
    const { render } = await renderHistory([
        { title: 'Saved one', status: 'complete', format: 'mp4', filename: 'C:\\Users\\me\\Videos\\Saved one.mp4' },
        { title: 'Broken one', status: 'failed', format: 'mp4', filename: 'C:\\Users\\me\\Videos\\Broken one.mp4.part' },
        { title: 'Old entry', format: 'mp3' },
    ]);
    const rows = await render();
    assert.equal(rows.length, 3);
    assert.equal(openButtonOf(rows[0]), null, 'an older companion gets no Open folder button');
    const pathOf = (row) => row.children.find((node) => node.className === 'path') || null;
    assert.equal(pathOf(rows[0]).textContent, 'C:\\Users\\me\\Videos\\Saved one.mp4');
    assert.equal(pathOf(rows[0]).title, 'C:\\Users\\me\\Videos\\Saved one.mp4');
    assert.equal(pathOf(rows[1]), null, 'a failed download has no file to point at');
    assert.equal(pathOf(rows[2]), null, 'an entry with no recorded file shows no path');
});

test('History opens each finished file from its own row', async (t) => {
    fakeClipboard(t);
    const reveals = [];
    const toasts = [];
    const { feature, render } = await renderHistory([
        { id: 'dl_7_abc', title: 'Saved one', status: 'complete', filename: 'C:\\Users\\me\\Videos\\Saved one.mp4' },
        { id: 'dl_8_def', title: 'Broken one', status: 'failed', filename: 'C:\\Users\\me\\Videos\\Broken one.mp4.part' },
        { title: 'No id', status: 'complete', filename: 'C:\\Users\\me\\Videos\\Archive.mp4' },
    ], {
        showToast: (message) => toasts.push(message),
        extensionFetchJson: async (request) => {
            reveals.push(request);
            return { data: { ok: true, revealed: 'file' } };
        },
    });
    feature.MediaDLManager._canReveal = true;
    feature.MediaDLManager.check = async () => ({ ok: true, token: 'history-token' });

    const rows = await render();
    const open = openButtonOf(rows[0]);
    assert.equal(open.textContent, 'Open folder');
    assert.equal(openButtonOf(rows[1]), null, 'a failed row has no file to open');
    assert.equal(openButtonOf(rows[2]), null, 'a row without an id cannot be looked up');

    fire(open, 'click');
    await settle();
    assert.equal(reveals.length, 1);
    assert.equal(new URL(reveals[0].url).pathname, '/reveal/dl_7_abc');
    assert.equal(reveals[0].headers['X-Auth-Token'], 'history-token');
    assert.deepEqual(toasts, ['Opened in File Explorer']);
});

test('Open folder follows what the companion says in /health', async () => {
    const fixture = JSON.parse(require('node:fs').readFileSync(
        require('node:path').join(__dirname, 'fixtures', 'download-health-v2.json'), 'utf8'));
    const managerFor = (health) => createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: 'native-token' }),
        extensionFetchJson: async ({ url }) => {
            if (health && url.includes(':9751/')) return { data: { ...health, port: 9751 } };
            throw new Error('ECONNREFUSED');
        },
    }).MediaDLManager;

    const current = managerFor({ ...fixture, canRevealDownloads: true });
    assert.equal((await current.check(true)).ok, true);
    assert.equal(current._canReveal, true);

    const older = managerFor({ ...fixture, canRevealDownloads: undefined });
    assert.equal((await older.check(true)).ok, true);
    assert.equal(older._canReveal, false, 'a companion without the route keeps Copy path');

    const gone = managerFor(null);
    gone._canReveal = true;
    assert.equal((await gone.check(true)).ok, false);
    assert.equal(gone._canReveal, false, 'a stopped companion forgets it');
});

test('the reveal request escapes the id and reports what the companion said', async () => {
    const seen = [];
    const feature = createDownloadUIFeature({
        extensionFetchJson: async (request) => {
            seen.push(request);
            if (seen.length === 1) return { data: { ok: true, revealed: 'folder', fileMissing: true } };
            throw httpError(404, { code: 'download-not-found' });
        },
    });
    const manager = feature.MediaDLManager;
    assert.deepEqual(await manager.revealDownload('a/../b', 'tok'), { ok: true, status: 200, code: '', fileMissing: true });
    assert.equal(new URL(seen[0].url).pathname, '/reveal/a%2F..%2Fb');
    assert.deepEqual(await manager.revealDownload('x', 'tok'), { ok: false, status: 404, code: 'download-not-found' });
    assert.deepEqual(await manager.revealDownload('', 'tok'), { ok: false, status: 0, code: '' });
    assert.deepEqual(await manager.revealDownload('x', ''), { ok: false, status: 0, code: '' });
    assert.equal(seen.length, 2, 'no request without an id and a token');
});

test('the Save to row follows the Video and Audio tabs', async () => {
    const documentRef = fakeTreeDocument(() => null);
    const createElement = documentRef.createElement.bind(documentRef);
    documentRef.createElement = (tag) => {
        const node = createElement(tag);
        node.getBoundingClientRect = () => ({ left: 0, width: 400, top: 0, bottom: 26, right: 400, height: 26 });
        node.replaceChildren = () => { node.children.length = 0; };
        node.scrollIntoView = () => {};
        node.focus = () => {};
        return node;
    };
    documentRef.getElementById = () => null;
    documentRef.documentElement = { getAttribute: () => null, removeAttribute: () => {} };
    globalThis.document = documentRef;
    globalThis.window = {
        location: { href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        innerWidth: 1280,
        innerHeight: 900,
        addEventListener() {}, removeEventListener() {},
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
    };
    globalThis.CSS = { supports: () => true };
    globalThis.Event = class FakeEvent {
        constructor(type, init = {}) { this.type = type; this.bubbles = Boolean(init.bubbles); }
    };
    const feature = createDownloadUIFeature({
        getVideoId: () => 'dQw4w9WgXcQ',
        isWatchPagePath: () => true,
        supportsPopover: () => false,
        getPlayerResponseGlobal: () => ({ videoDetails: { videoId: 'dQw4w9WgXcQ', lengthSeconds: '213' } }),
        getMainVideoElement: () => ({ duration: 213, currentTime: 0, addEventListener() {}, removeEventListener() {} }),
        publishBridgeAttribute: () => {},
        clearBridgeAttribute: () => {},
        setTimeoutFn: () => 0,
        clearTimeoutFn: () => {},
        setIntervalFn: () => 0,
        clearIntervalFn: () => {},
        t: (_key, fallback) => fallback,
        extensionFetchJson: async ({ url }) => {
            if (new URL(url).pathname === '/config') {
                return { data: { downloadPath: 'C:\\Users\\me\\Videos', audioDownloadPath: 'C:\\Users\\me\\Music' } };
            }
            throw new Error(`unexpected ${url}`);
        },
    });
    feature.downloadFormatEstimates.probe = async () => ({ status: 'error', error: 'stubbed' });
    feature.MediaDLManager.check = async () => ({ ok: true, token: 'tok' });
    const anchor = fakeNode({ tag: 'button', attributes: { class: 'ytkit-po-dl' } });
    anchor.getBoundingClientRect = () => ({ top: 400, bottom: 424, left: 600, width: 40 });
    anchor.focus = () => {};

    feature.showDownloadPopup(anchor);
    await settle();

    const popup = documentRef.body.children[documentRef.body.children.length - 1];
    const dir = byClass(popup, 'ytkit-dl-popup__dir-path');
    const tabs = walk(popup).filter((node) => String(node.className).split(/\s+/).includes('ytkit-dl-popup__tab'));
    assert.equal(tabs.length, 2);
    assert.equal(dir.textContent, 'C:\\Users\\me\\Videos');
    assert.equal(dir.dataset.kind, 'path');

    fire(tabs[1], 'click');
    assert.equal(dir.textContent, 'C:\\Users\\me\\Music', 'audio goes to the audio folder when one is set');

    fire(tabs[0], 'click');
    assert.equal(dir.textContent, 'C:\\Users\\me\\Videos');
});
