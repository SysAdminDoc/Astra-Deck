'use strict';

// Hide Videos You Pass Over: a video on screen in enough separate visits to
// Home, never opened, stops showing up there.

const test = require('node:test');
const assert = require('node:assert/strict');

const { FakeElement, lockup, recycle } = require('../helpers/feed-dom');
const { loadDeclarations, loadFeature } = require('../helpers/monolith');

require('../../extension/core/text-metrics.js');
require('../../extension/core/date-time.js');
const { createPassedOverFeature } = require('../../extension/features/passed-over/index.js');
const { createHideVideosFromHomeFeature } = require('../../extension/features/video-hider/index.js');

const KEY = 'ytkit-passed-over';
const HOUR = 60;
const DAY = 24 * HOUR;
const START = 30000000;
const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';

// `look(id)` puts a card on screen for a full second, `visit()` comes to Home
// from somewhere else.
function build({ stored = null, settings = {}, hider = null } = {}) {
    const state = { minute: START, path: '/watch', video: null, visible: true, stored, writes: 0 };
    let onNavigate = null;
    let observer = null;
    const timers = [];
    const realSetTimeout = globalThis.setTimeout;
    const realClearTimeout = globalThis.clearTimeout;
    const withTimers = (run) => {
        globalThis.setTimeout = (fn, ms) => { const timer = { fn, ms }; timers.push(timer); return timer; };
        globalThis.clearTimeout = (timer) => { const at = timers.indexOf(timer); if (at !== -1) timers.splice(at, 1); };
        try { return run(); } finally {
            globalThis.setTimeout = realSetTimeout;
            globalThis.clearTimeout = realClearTimeout;
        }
    };
    const appState = { settings: { hideVideosPassedOver: true, hideVideosPassedOverVisits: 3, ...settings } };
    const feature = createPassedOverFeature({
        appState,
        storageReadJSON: (_key, fallback) => state.stored ?? fallback,
        storageWriteJSON: (key, value) => { assert.equal(key, KEY); state.stored = value; state.writes += 1; },
        getFeatureById: () => hider,
        addNavigateRule: (_id, fn) => { onNavigate = fn; fn(); },
        removeNavigateRule: () => { onNavigate = null; },
        getVideoId: () => state.video,
        getPath: () => state.path,
        now: () => state.minute * 60000,
        isPageVisible: () => state.visible,
        IntersectionObserverCtor: class {
            constructor(callback, options) { this.callback = callback; this.options = options; this.targets = new Set(); observer = this; }
            observe(target) { this.targets.add(target); }
            unobserve(target) { this.targets.delete(target); }
            disconnect() { this.targets.clear(); }
        }
    });
    feature.init();
    const verdicts = () => globalThis.YTKitFeatures.passedOver.current;
    const goto = (path, video = null) => { state.path = path; state.video = video; onNavigate(null, false, true); };
    const show = (card, isIntersecting = true) => withTimers(() => {
        if (observer?.targets.has(card)) observer.callback([{ target: card, isIntersecting }]);
    });
    return {
        feature, state, appState, verdicts, goto, show, timers,
        observed: () => observer?.targets.size || 0,
        observerOptions: () => observer?.options,
        wait: () => withTimers(() => { while (timers.length) timers.shift().fn(); }),
        watch: (card, id) => withTimers(() => verdicts().watch(card, id)),
        // YouTube reports a feed that grew as it was scrolled the same way.
        grow() { onNavigate(null, false, false); },
        visit() { goto('/watch', 'ZZZZZZZZZZZ'); goto('/'); },
        look(id) { const card = {}; this.watch(card, id); show(card); this.wait(); },
        count: (id) => state.stored?.[id]?.[0] || 0
    };
}

test('a video seen in enough separate visits and never opened is hidden from the next one', () => {
    const env = build();
    for (const seen of [1, 2, 3]) {
        env.visit();
        assert.equal(env.verdicts().hides(A), false, `still there on visit ${seen}`);
        env.look(A);
        assert.equal(env.count(A), seen);
        env.state.minute += HOUR;
    }
    assert.equal(env.verdicts().hides(A), false, 'nothing disappears from the page it is on');
    env.visit();
    assert.equal(env.verdicts().hides(A), true);
    assert.equal(env.verdicts().hides(B), false);
    // Half the card in view, reported at most every 100 ms per card.
    assert.deepEqual(env.observerOptions(), { threshold: 0.5, delay: 100 });
});

test('one visit counts once, and so does coming back within half an hour', () => {
    const env = build();
    env.visit();
    env.look(A);
    env.look(A);
    env.state.minute += 29;
    env.visit();
    env.look(A);
    assert.equal(env.count(A), 1);
    env.state.minute += 30;
    env.visit();
    env.look(A);
    assert.equal(env.count(A), 2);
});

test('going back to Home right after the last look still shows the video', () => {
    const env = build({ stored: { [A]: [2, START - DAY] } });
    env.visit();
    env.look(A);
    assert.equal(env.count(A), 3);
    env.state.minute += 5;
    env.visit();
    assert.equal(env.verdicts().hides(A), false, 'the viewer may be going back for it');
    env.state.minute += 25;
    env.visit();
    assert.equal(env.verdicts().hides(A), true);
});

test('the logo reloads the feed in place: a new visit only once half an hour has passed', () => {
    const env = build();
    env.visit();
    env.look(A);
    env.state.minute += 10;
    env.goto('/');
    env.look(A);
    assert.equal(env.count(A), 1);
    env.state.minute += 30;
    env.goto('/');
    env.look(A);
    assert.equal(env.count(A), 2);
});

test('a feed that grows as it is scrolled is still the same visit', () => {
    const env = build({ stored: { [A]: [2, START - DAY] } });
    env.visit();
    env.look(A);
    const waiting = {};
    env.watch(waiting, B);
    env.state.minute += 45;
    env.grow();
    assert.equal(env.verdicts().hides(A), false, 'nothing disappears from a page that stays open');
    env.look(A);
    assert.equal(env.count(A), 3, 'and an hour of scrolling is one visit');
    env.show(waiting);
    env.wait();
    assert.equal(env.count(B), 1, 'a card further down is still waited for');
    env.goto('/');
    assert.equal(env.verdicts().hides(A), true, 'the logo starts a new visit');
});

test('a feed reported before its page change still counts as the page it is on', () => {
    const env = build({ stored: { [A]: [3, START - DAY] } });
    env.goto('/watch', B);
    env.state.path = '/';
    env.state.video = null;
    env.grow();
    assert.equal(env.verdicts().hides(A), true);
});

test('mixes and playlists are never counted', () => {
    const env = build();
    env.visit();
    for (const id of [`RD${A}`, 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf', 'WL']) env.look(id);
    assert.equal(env.state.stored, null);
    const slot = {};
    env.watch(slot, B);
    env.watch(slot, `RD${B}`);
    env.show(slot);
    env.wait();
    assert.equal(env.count(B), 0, 'a slot that now holds a mix stops waiting for the video');
});

test('counts expire after 30 days with the switch off too', () => {
    const minute = Math.floor(Date.now() / 60000);
    const fresh = { [B]: [4, minute - 29 * DAY] };
    const after = (settings, stored) => {
        const writes = [];
        loadDeclarations(['isPlainObject', 'expirePassedOverCounts'], {
            appState: { settings },
            storageReadJSON: () => stored,
            storageWriteJSON: (key, value) => writes.push([key, { ...value }])
        }).expirePassedOverCounts();
        return writes;
    };
    assert.deepEqual(after({ hideVideosPassedOver: false }, { [A]: [9, minute - 31 * DAY], ...fresh, bad: null }), [[KEY, fresh]]);
    assert.deepEqual(after({ hideVideosPassedOver: false }, fresh), [], 'nothing old, nothing written');
    assert.deepEqual(after({ hideVideosPassedOver: false }, null), []);
    assert.deepEqual(after({ hideVideosPassedOver: true }, { [A]: [9, 1] }), [], 'switched on, the feature does it');
});

test('a card scrolled past, a hidden tab and a slot reused in the meantime are not looks', () => {
    const env = build();
    env.visit();
    const card = {};
    env.watch(card, A);
    env.show(card);
    env.show(card, false);
    env.wait();
    assert.equal(env.count(A), 0, 'gone within a second');

    env.show(card);
    env.state.visible = false;
    env.wait();
    env.state.visible = true;
    assert.equal(env.count(A), 0, 'the tab was in the background');

    env.show(card);
    env.watch(card, B);
    env.wait();
    assert.equal(env.count(A), 0, 'YouTube put another video in the slot');
    env.show(card);
    env.wait();
    assert.equal(env.count(B), 1, 'which counts for itself');

    env.show(card);
    env.watch(card, null);
    assert.equal(env.observed(), 0, 'a card Video Hider hides is not watched any more');

    env.watch(card, A);
    env.show(card);
    env.goto('/feed/subscriptions');
    env.wait();
    assert.equal(env.count(A), 0, 'leaving Home ends the look');
    env.goto('/');
    env.watch(card, A);
    env.show(card);
    env.visit();
    env.wait();
    assert.equal(env.count(A), 0, 'and coming straight back does not finish it');
});

test('opening a video forgets its count', () => {
    const env = build({ stored: { [A]: [9, START - DAY], [B]: [9, START - DAY] } });
    env.goto('/');
    assert.equal(env.verdicts().hides(A), true);
    env.goto('/watch', A);
    assert.deepEqual(Object.keys(env.state.stored), [B]);
    env.goto('/');
    assert.equal(env.verdicts().hides(A), false);
    assert.equal(env.verdicts().hides(B), true);
});

test('only Home hides and counts', () => {
    const env = build({ stored: { [A]: [9, START - DAY] } });
    for (const path of ['/feed/subscriptions', '/results', '/watch', '/@someone/videos', '/feed/history']) {
        env.goto(path);
        assert.equal(env.verdicts().hides(A), false, path);
        env.look(B);
        assert.equal(env.count(B), 0, path);
    }
});

test('a card judged before the navigation event is judged for the page it is on', () => {
    const env = build({ stored: { [A]: [9, START - DAY] } });
    env.state.path = '/';
    assert.equal(env.verdicts().hides(A), true);
    env.state.path = '/feed/subscriptions';
    assert.equal(env.verdicts().hides(A), false);
});

test('counts expire after 30 days, bad entries are dropped, and 3,000 are kept', () => {
    const env = build({ stored: {
        [A]: [9, START - 30 * DAY - 1], [B]: [9, START - 30 * DAY],
        short: [9, START], CCCCCCCCCCC: 9, DDDDDDDDDDD: ['9', START], EEEEEEEEEEE: [9]
    } });
    assert.deepEqual(Object.keys(env.state.stored), [B], 'the leftovers leave storage as well');

    const id = (n) => String(n).padStart(11, 'v');
    const many = Object.fromEntries(Array.from({ length: 3000 }, (_, n) => [id(n), [1, START - 3000 + n]]));
    const full = build({ stored: many });
    full.visit();
    full.look(A);
    assert.equal(Object.keys(full.state.stored).length, 3000);
    assert.equal(full.count(A), 1);
    assert.equal(full.count(id(0)), 0, 'the one seen longest ago makes room');
    assert.equal(full.count(id(1)), 1);
});

test('another tab\'s counts and a cleared list are picked up', () => {
    const env = build();
    env.goto('/');
    env.state.stored = { [A]: [3, START - DAY] };
    assert.equal(env.verdicts().hides(A), true);
    env.state.stored = {};
    assert.equal(env.verdicts().hides(A), false);
    env.appState.settings.hideVideosPassedOverVisits = 5;
    env.state.stored = { [A]: [4, START - DAY], [B]: [5, START - DAY] };
    assert.equal(env.verdicts().hides(A), false);
    assert.equal(env.verdicts().hides(B), true);
});

test('switching it off stops it at once', () => {
    let refilters = 0;
    const env = build({ stored: { [A]: [9, START - DAY] }, hider: { _refilterSoon: () => { refilters += 1; } } });
    env.goto('/');
    const card = {};
    env.watch(card, B);
    env.show(card);
    env.feature.destroy();
    env.wait();
    assert.equal(env.count(B), 0);
    assert.equal(env.verdicts(), null);
    assert.equal(refilters, 2, 'Video Hider goes over the feed on start and on stop');
    assert.equal(env.count(A), 9, 'the counts wait for it to come back');
});

test('moving any of Video Hider\'s number sliders goes over the open feed, once the slider settles', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const hider = createHideVideosFromHomeFeature({ appState: { settings: {} } });
    let passes = 0;
    hider._initialized = true;
    hider._restoreRemovedVideoNodes = () => {};
    hider._processAllVideos = () => { passes += 1; };
    for (const id of ['hideVideosPassedOverVisits', 'hideVideosLowSignalMinViews', 'hideVideosLowSignalMinAgeDays', 'hideVideosUploadCadencePerDay']) {
        const row = loadFeature(id, { getFeatureById: (wanted) => (wanted === 'hideVideosFromHome' ? hider : null) });
        passes = 0;
        row.destroy();
        row.init();
        row.destroy();
        row.init();
        t.mock.timers.tick(300);
        assert.equal(passes, 1, id);
    }
    // The runtime clears this after destroy(), and never set it on a Video
    // Hider that was off from the start.
    hider._initialized = false;
    hider._refilterSoon();
    t.mock.timers.tick(300);
    assert.equal(passes, 1, 'a switched-off Video Hider stays off');
});

test('Video Hider hides the card, says why, and keeps one the viewer allowed', () => {
    const saved = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement, HTMLButtonElement: globalThis.HTMLButtonElement };
    const root = new FakeElement('ytd-app');
    globalThis.HTMLElement = globalThis.HTMLButtonElement = FakeElement;
    globalThis.window = { location: { pathname: '/' }, getComputedStyle: () => ({ position: 'relative' }) };
    globalThis.document = {
        body: root, activeElement: null, documentElement: new FakeElement('html'),
        createElement: (tag) => new FakeElement(tag), createElementNS: (_ns, tag) => new FakeElement(tag),
        getElementById: () => null,
        querySelector: (selector) => root.querySelector(selector), querySelectorAll: (selector) => root.querySelectorAll(selector)
    };
    try {
        const storage = new Map([['ytkit-hidden-videos', []], ['ytkit-video-hider-allowed-videos', []]]);
        const hider = createHideVideosFromHomeFeature({
            appState: { settings: { hideVideosFromHome: true, hideVideosRememberRestoredVideos: true } },
            getCurrentPath: () => '/',
            storageRead: (key, fallback) => (storage.has(key) ? storage.get(key) : fallback),
            storageWrite: (key, value) => storage.set(key, value),
            sanitizeImportedVideoIdList: (value) => (Array.isArray(value) ? value.slice() : [])
        });
        const env = build({ stored: { [A]: [9, START - DAY] } });
        env.goto('/');
        const card = root.appendChild(new FakeElement('ytd-rich-item-renderer'));
        card.appendChild(lockup(A));
        for (const judge of ['_processVideoElement', '_processVideoElementWithResult']) {
            recycle(card, A);
            hider[judge](card);
            assert.equal(card.classList.contains('ytkit-video-hidden'), true, judge);
            assert.equal(card.dataset.ytkitFilterReason, 'passed-over');
            assert.equal(env.observed(), 0);
            recycle(card, B);
            hider[judge](card);
            assert.equal(card.classList.contains('ytkit-video-hidden'), false, judge);
            assert.equal(env.observed(), 1, `${judge} hands over the card that stays`);
        }
        assert.match(hider._filterReasonLabel('passed-over'), /passed it over/);

        recycle(card, A);
        hider._isVideoAllowed = (id) => id === A;
        hider._processVideoElement(card);
        assert.equal(card.classList.contains('ytkit-video-hidden'), false);
    } finally {
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
        }
    }
});
