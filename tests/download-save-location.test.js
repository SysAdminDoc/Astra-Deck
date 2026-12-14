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

/** Run one progress panel against a scripted companion. */
async function finishDownload({ status, config = null, audioOnly = false, documentRef = null }) {
    const realSetTimeout = globalThis.setTimeout;
    const timers = [];
    const requests = [];
    globalThis.document = documentRef || fakeTreeDocument(() => null);
    globalThis.setTimeout = (_fn, ms) => { timers.push(ms); return 0; };
    const feature = createDownloadUIFeature({
        showToast: () => {},
        t: (_key, fallback) => fallback,
        extensionFetchJson: async ({ url }) => {
            const path = new URL(url).pathname;
            requests.push(path);
            if (path.startsWith('/status/')) return { data: status };
            if (path === '/config') return { data: config };
            throw new Error(`unexpected ${path}`);
        },
    });
    try {
        feature.showDownloadProgress('job1', 'tok', audioOnly);
        await settle();
    } finally {
        globalThis.setTimeout = realSetTimeout;
    }
    const panel = globalThis.document.body.children.find((node) => node.id === 'ytkit-dl-progress-job1');
    return { feature, panel, timers, requests };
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

test('download history shows where each finished file was saved', async () => {
    globalThis.document = fakeTreeDocument(() => null);
    const feature = createDownloadUIFeature({ t: (_key, fallback) => fallback });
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
        history: [
            { title: 'Saved one', status: 'complete', format: 'mp4', filename: 'C:\\Users\\me\\Videos\\Saved one.mp4' },
            { title: 'Broken one', status: 'failed', format: 'mp4', filename: 'C:\\Users\\me\\Videos\\Broken one.mp4.part' },
            { title: 'Old entry', format: 'mp3' },
        ],
        offset: 0,
        filteredTotal: 3,
        total: 3,
        hasMore: false,
    });

    await history._renderHistory();

    const rows = body.children[0].children;
    assert.equal(rows.length, 3);
    const pathOf = (row) => row.children.find((node) => node.className === 'path') || null;
    assert.equal(pathOf(rows[0]).textContent, 'C:\\Users\\me\\Videos\\Saved one.mp4');
    assert.equal(pathOf(rows[0]).title, 'C:\\Users\\me\\Videos\\Saved one.mp4');
    assert.equal(pathOf(rows[1]), null, 'a failed download has no file to point at');
    assert.equal(pathOf(rows[2]), null, 'an entry with no recorded file shows no path');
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
