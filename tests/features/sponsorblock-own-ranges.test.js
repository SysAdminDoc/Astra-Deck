'use strict';

// Skip ranges someone marks on the player. They live in this browser's
// storage, skip like SponsorBlock segments, paint on the progress bar and go
// with backups, and no request ever names them.

const test = require('node:test');
const assert = require('node:assert/strict');

const domains = require('../../extension/core/persisted-domains');
const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');

const VIDEO = 'abcdefghijk';

function node(tag) {
    const classes = new Set();
    const listeners = new Map();
    return {
        tag,
        style: {},
        dataset: {},
        attributes: {},
        textContent: '',
        title: '',
        isConnected: true,
        classList: {
            add: (name) => classes.add(name),
            contains: (name) => classes.has(name),
            toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
        },
        setAttribute(name, value) { this.attributes[name] = String(value); },
        addEventListener: (type, fn) => listeners.set(type, fn),
        click() { listeners.get('click')?.({ stopPropagation() {} }); },
        remove() { this.isConnected = false; },
    };
}

function page(settings = {}) {
    const priors = ['document', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'MutationObserver']
        .map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
    const handlers = new Map();
    globalThis.document = {
        addEventListener: (type, fn) => handlers.set(type, fn),
        removeEventListener: (type) => handlers.delete(type),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: node,
    };
    globalThis.setTimeout = () => 0;
    globalThis.clearTimeout = () => {};
    globalThis.setInterval = () => 0;
    globalThis.clearInterval = () => {};
    globalThis.MutationObserver = class { observe() {} disconnect() {} };

    const stored = new Map();
    const requests = [];
    const toasts = [];
    const buttons = [];
    const bar = { children: [], appendChild(child) { this.children.push(child); } };
    const controls = { firstChild: null, insertBefore(child) { buttons.push(child); } };
    const player = {
        classList: { contains: () => false },
        querySelector: (selector) => (selector === '.ytp-right-controls' ? controls : null),
    };
    let time = 0;
    const video = {
        paused: false,
        seeking: false,
        playbackRate: 1,
        duration: 300,
        get currentTime() { return time; },
        set currentTime(value) { time = value; },
    };
    const appState = { settings: { sponsorBlock: true, sbOwnRanges: true, ...settings } };
    const feature = createSponsorBlockFeature({
        appState,
        storageReadJSON: (key, fallback) => (stored.has(key) ? JSON.parse(stored.get(key)) : fallback),
        storageWriteJSON: (key, value) => stored.set(key, JSON.stringify(value)),
        extensionFetchJson: async (request) => { requests.push(request.url); return { data: [] }; },
        getMainVideoElement: () => video,
        getMoviePlayerElement: () => player,
        getPlayerProgressBar: () => bar,
        getVideoId: () => VIDEO,
        showToast: (message) => toasts.push(message),
    });
    feature._checkAntiAdblock = () => {};
    feature._refreshZeroAdStatus = async () => {};
    feature.init();
    return {
        feature,
        video,
        stored,
        requests,
        toasts,
        buttons,
        bar,
        at(to) { time = to; },
        press() { buttons.at(-1).click(); },
        ranges: () => JSON.parse(stored.get('ytkit-own-skip-ranges') || '{}')[VIDEO]?.ranges || [],
        end() {
            feature._flushCachePersist = () => {};
            feature.destroy();
            for (const [name, descriptor] of priors) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor);
                else delete globalThis[name];
            }
        },
    };
}

test('two presses mark a range that is kept, painted, skipped, and never sent', async () => {
    const p = page({ sbCat_sponsor: true });
    try {
        await p.feature._loadForVideo();
        assert.equal(p.buttons.length, 1, 'the player gets the button');
        assert.equal(p.buttons[0].attributes['aria-label'], 'Mark where a skip range starts');

        p.at(10.04);
        p.press();
        assert.match(p.toasts.at(-1), /starts at 0:10/);
        assert.ok(p.buttons[0].classList.contains('ytkit-player-btn--warn'), 'it shows a range is open');
        p.at(25);
        p.press();
        assert.deepEqual(p.ranges(), [[10, 25]]);
        assert.equal(p.toasts.at(-1), 'This video now skips 0:10 to 0:25.');
        assert.ok(p.bar.children.some((child) => child.dataset.category === 'own'), 'the range shows on the progress bar');

        p.at(12);
        p.feature._checkSkip();
        assert.equal(p.video.currentTime, 25, 'it skips like a SponsorBlock segment');
        assert.equal(p.requests.length, 1);
        assert.doesNotMatch(decodeURIComponent(p.requests[0]), /own/, 'the SponsorBlock request never names it');

        // The next visit reads it back from storage.
        p.feature._videoId = null;
        await p.feature._loadForVideo();
        assert.equal(p.feature._segments.filter((seg) => seg.category === 'own').length, 1);
    } finally {
        p.end();
    }
});

test('with every category off nothing is fetched, and a press inside a range removes it', async () => {
    const p = page();
    try {
        p.stored.set('ytkit-own-skip-ranges', JSON.stringify({ [VIDEO]: { ranges: [[30, 60]], ts: 1 } }));
        await p.feature._loadForVideo();
        assert.equal(p.requests.length, 0, 'nothing goes out for your own ranges');
        assert.equal(p.feature._segments.length, 1);

        // Marked from the end back to the start, it plays this time.
        p.at(120);
        p.press();
        p.at(100);
        p.press();
        assert.deepEqual(p.ranges(), [[30, 60], [100, 120]]);
        p.feature._checkSkip();
        assert.equal(p.video.currentTime, 100, 'the range marked backward plays while you sit in it');

        p.at(45);
        p.feature._renderOwnButton();
        assert.equal(p.buttons[0].attributes['aria-label'], 'Remove this skip range');
        p.press();
        assert.deepEqual(p.ranges(), [[100, 120]]);
        assert.equal(p.toasts.at(-1), 'Skip range removed.');
    } finally {
        p.end();
    }
});

test('skip ranges go with backups, and a backup can only restore sane ranges', () => {
    const payload = domains.buildIncludedDomainPayload({
        'ytkit-own-skip-ranges': {
            [VIDEO]: { ranges: [[5.04, 9], [5, 9], [9, 9.2], [-1, 4], [20, 'x'], [40, 30]], ts: 2 },
            'bad id': { ranges: [[1, 5]], ts: 3 },
            bbbbbbbbbbb: { ranges: [], ts: 4 },
        },
    });
    assert.deepEqual(payload.ownSkipRanges, { [VIDEO]: { ranges: [[5, 9]], ts: 2 } });
    assert.deepEqual(domains.domainsToExtensionWrites(payload)['ytkit-own-skip-ranges'], payload.ownSkipRanges,
        'a restore writes them back where the player reads them');
});
