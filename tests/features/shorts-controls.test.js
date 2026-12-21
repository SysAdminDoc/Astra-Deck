'use strict';

// These were ten regex pins on the two Shorts features' source. Both are
// stateful and both are route-gated, which a pin cannot check at all, so they
// now run against a fake reel: the speed chip is cycled, the auto-advance
// handler is fired, and both are torn down.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature, fakeTreeDocument, selectorMatches } = require('../helpers/monolith');

/**
 * A Shorts page. The reel carousel keeps several `<video>` elements mounted
 * and only one carries `is-active`, so the fixture answers the two selectors
 * separately: a fixture that returned the same node for any selector
 * containing "video" would let the active-reel targeting be deleted without a
 * single test noticing.
 */
function shortsPage({ pathname = '/shorts/abc12345678', settings = {}, activeReel = true } = {}) {
    // Built through the tree document so they record listeners the way a real
    // node does; a bare fakeNode swallows addEventListener.
    const scratch = fakeTreeDocument(() => null);
    const newVideo = () => {
        const node = scratch.createElement('video');
        node.playbackRate = 1;
        node.loop = true;
        return node;
    };
    // The reel that is on screen, and the neighbour the carousel keeps mounted
    // under #shorts-player. Driving the wrong one changes a Short the user
    // cannot see.
    const video = newVideo();
    const offscreenVideo = newVideo();
    const nextButton = scratch.createElement('button');
    // The box around it, which is first in the document and ignores a click.
    const nextContainer = scratch.createElement('div');
    const attributeWatches = [];
    class FakeMutationObserver {
        constructor(callback) { this.callback = callback; this.watching = []; attributeWatches.push(this); }
        observe(target, options) { this.watching.push({ target, attributes: options.attributeFilter }); }
        disconnect() { this.watching = []; }
    }
    // Each node declares what it IS and where it sits, and the selector has to
    // actually match it. Substring routing answered
    // `ytd-reel-video-renderer[is-active] video.NO-SUCH-CLASS` too, so both
    // Shorts lookups could be narrowed to nothing without a single failure.
    const activeIs = {
        tag: 'video',
        ancestors: [{ tag: 'ytd-reel-video-renderer', attrs: { 'is-active': '' } }],
    };
    const offscreenIs = { tag: 'video', ancestors: [{ tag: 'div', id: 'shorts-player' }] };
    const nextIs = { tag: 'button', ancestors: [{ tag: 'div', id: 'navigation-button-down' }] };
    const nextContainerIs = { tag: 'div', id: 'navigation-button-down' };
    const documentRef = fakeTreeDocument((selector) => {
        if (selectorMatches(selector, nextContainerIs)) return nextContainer;
        if (selectorMatches(selector, nextIs)) return nextButton;
        if (activeReel && selectorMatches(selector, activeIs)) return video;
        if (selectorMatches(selector, offscreenIs)) return offscreenVideo;
        return null;
    });
    const timers = [];
    const rates = [];
    const navigateRules = new Map();
    return {
        video,
        offscreenVideo,
        nextButton,
        nextContainer,
        documentRef,
        attributeWatchCount: () => attributeWatches.reduce((sum, observer) => sum + observer.watching.length, 0),
        // The player setting loop back on, with nothing else on the page changing.
        playerSetsLoop(target) {
            target.loop = true;
            attributeWatches.forEach((observer) => {
                if (observer.watching.some((entry) => entry.target === target && entry.attributes.includes('loop'))) observer.callback([]);
            });
        },
        timers,
        rates,
        navigateRules,
        globals: {
            document: documentRef,
            MutationObserver: FakeMutationObserver,
            location: { pathname },
            appState: { settings },
            setTimeout: (fn, delay) => { timers.push({ fn, delay }); return timers.length; },
            clearTimeout: () => {},
            addMutationRule: () => {},
            removeMutationRule: () => {},
            addNavigateRule: (id, rule) => navigateRules.set(id, rule),
            removeNavigateRule: (id) => navigateRules.delete(id),
            injectStyle: () => ({ remove() {} }),
            registerCornerStackElement: () => () => {},
            setProgrammaticPlaybackRate: (target, rate) => { rates.push(rate); target.playbackRate = rate; },
            getMainVideoElement: () => video,
        },
    };
}

test('the Shorts speed chip starts at the persistent default and cycles from there', () => {
    const page = shortsPage({ settings: { persistentSpeed: true, persistentSpeedValue: 1.5 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);

    feature._apply();
    assert.equal(page.video.playbackRate, 1.5, 'the persistent speed is the starting point');

    feature._cycle();
    assert.equal(page.video.playbackRate, 2, '1.5x steps up to 2x');
    feature._cycle();
    assert.equal(page.video.playbackRate, 0.5, 'and wraps around the end of the list');
});

test('a persistent speed that is not one of the steps advances upward, never snapping down', () => {
    // 1.75 is reachable through the persistent-speed setting but is not a step.
    const page = shortsPage({ settings: { persistentSpeed: true, persistentSpeedValue: 1.75 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);

    feature._apply();
    assert.equal(page.video.playbackRate, 1.75);
    feature._cycle();
    assert.equal(page.video.playbackRate, 2, 'the next step ABOVE 1.75, not a snap back to 0.5x');
});

test('with no persistent speed the chip starts at 1x', () => {
    const page = shortsPage({ settings: {} });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();
    assert.equal(page.video.playbackRate, 1);

    const disabled = shortsPage({ settings: { persistentSpeed: false, persistentSpeedValue: 2 } });
    const off = loadFeature('shortsSpeedControl', disabled.globals);
    off._apply();
    assert.equal(disabled.video.playbackRate, 1, 'the value only counts while the toggle is on');
});

test('the speed chip does nothing off the Shorts route', () => {
    const page = shortsPage({ pathname: '/watch', settings: { persistentSpeed: true, persistentSpeedValue: 2 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();
    assert.equal(page.video.playbackRate, 1, 'a watch-page video must keep its own rate');
});

test('the speed chip restores 1x on teardown without persisting it', () => {
    const page = shortsPage({ settings: { persistentSpeed: true, persistentSpeedValue: 1.5 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();
    feature.destroy();
    assert.deepEqual(page.rates, [1],
        'teardown goes through the programmatic setter, so perChannelSpeed does not learn 1x as a choice');
});

test('auto-advance unloops the reel and clicks the native next control when it ends', () => {
    const page = shortsPage();
    const feature = loadFeature('shortsAutoAdvance', page.globals);

    feature.init();
    assert.equal(page.video.loop, false, 'a looping video never fires ended');
    assert.ok(page.video.listeners?.get('ended')?.size > 0, 'and the advance rides that event');

    page.video.listeners.get('ended').forEach((handler) => handler());
    assert.equal(page.nextButton.clicked, 1, 'the native down-navigation control is what advances the reel');
    assert.equal(page.nextContainer.clicked, 0, 'a click on the box around it moves nothing');
});

test('auto-advance keeps loop off when a seek sets it back with nothing else changing', () => {
    const page = shortsPage();
    const feature = loadFeature('shortsAutoAdvance', page.globals);
    feature.init();

    page.playerSetsLoop(page.video);
    assert.equal(page.video.loop, false, 'a looping video never fires ended');

    feature.destroy();
    page.playerSetsLoop(page.video);
    assert.equal(page.video.loop, true, 'switched off, the Short loops again');
    assert.equal(page.attributeWatchCount(), 0, 'and nothing is left watching the video');
});

test('auto-advance leaves a watch page alone and detaches on teardown', () => {
    const watch = shortsPage({ pathname: '/watch' });
    const off = loadFeature('shortsAutoAdvance', watch.globals);
    off.init();
    assert.equal(watch.video.loop, true, 'a watch-page video must keep its own loop setting');
    assert.equal(watch.video.listeners?.get('ended'), undefined);

    const page = shortsPage();
    const feature = loadFeature('shortsAutoAdvance', page.globals);
    feature.init();
    feature.destroy();
    page.video.listeners.get('ended')?.forEach((handler) => handler());
    assert.equal(page.nextButton.clicked, 0, 'a torn-down feature must not still be advancing reels');
});

test('the chip cycles the whole published step list, in order', () => {
    // The description promises 0.5x-2x. Proving only that 1.5 steps to 2 and 2
    // wraps to 0.5 leaves every step between them free to disappear.
    const page = shortsPage({ settings: { persistentSpeed: true, persistentSpeedValue: 0.5 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();

    const seen = [page.video.playbackRate];
    for (let i = 0; i < 8 && !(seen.length > 1 && seen[seen.length - 1] === seen[0]); i += 1) {
        feature._cycle();
        seen.push(page.video.playbackRate);
    }
    assert.equal(seen[seen.length - 1], seen[0], 'the cycle must return to where it started');
    assert.deepEqual(seen.slice(0, -1), [0.5, 0.75, 1, 1.25, 1.5, 2],
        'every advertised step is reachable by clicking the chip');
});

test('the chip drives the reel that is on screen, not a neighbour the carousel kept mounted', () => {
    const page = shortsPage({ settings: { persistentSpeed: true, persistentSpeedValue: 1.5 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();

    assert.equal(page.video.playbackRate, 1.5, 'the active reel is the one that changes speed');
    assert.equal(page.offscreenVideo.playbackRate, 1,
        'a mounted-but-offscreen Short must keep its own rate');
});

test('the chip falls back to the player video when no reel is marked active', () => {
    const page = shortsPage({ activeReel: false, settings: { persistentSpeed: true, persistentSpeedValue: 1.5 } });
    const feature = loadFeature('shortsSpeedControl', page.globals);
    feature._apply();
    assert.equal(page.offscreenVideo.playbackRate, 1.5,
        'the fallback selector is what keeps the chip working mid-transition');
});

test('auto-advance rides the active reel and re-attaches on navigation', () => {
    const page = shortsPage();
    const feature = loadFeature('shortsAutoAdvance', page.globals);
    feature.init();

    assert.equal(page.video.loop, false, 'the reel on screen is unlooped');
    assert.equal(page.offscreenVideo.loop, true, 'a neighbour reel is left alone');
    assert.ok(page.navigateRules.has('shortsAutoAdvance'),
        'Shorts are an SPA route; without a navigate rule the handler stays on the first reel');

    // The navigate rule schedules the re-attach rather than doing it inline.
    page.navigateRules.get('shortsAutoAdvance')();
    const scheduled = page.timers[page.timers.length - 1];
    assert.ok(scheduled && scheduled.delay > 0, 'the re-attach is deferred, not immediate');
});

test('auto-advance releases its navigate rule on teardown', () => {
    const page = shortsPage();
    const feature = loadFeature('shortsAutoAdvance', page.globals);
    feature.init();
    feature.destroy();
    assert.equal(page.navigateRules.has('shortsAutoAdvance'), false,
        'a rule left registered keeps firing after the feature is switched off');
});

// ── Stop Shorts Looping & Hide Shorts Shop Stickers (peeled module) ──────

const fs = require('node:fs');
const path = require('node:path');
const shortsControls = require('../../extension/features/shorts-controls/index.js');
const { SETTINGS_SCHEMA } = require('../../extension/core/settings-schema.js');
const defaultSettings = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'default-settings.json'), 'utf8')
);

function createLoopTestVideo({ duration = 15, playbackRate = 1, currentTime = 0, paused = false, loop = true } = {}) {
    const listeners = new Map();
    const tracks = [];
    const video = {
        duration,
        playbackRate,
        currentTime,
        paused,
        loop,
        pauseCalls: 0,
        textTracks: tracks,
        addTextTrack(kind, label) {
            const cues = [];
            const track = {
                kind,
                label,
                mode: 'showing',
                cues,
                addCue(c) { cues.push(c); },
                removeCue(c) {
                    const idx = cues.indexOf(c);
                    if (idx !== -1) cues.splice(idx, 1);
                }
            };
            tracks.push(track);
            return track;
        },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            listeners.get(type)?.delete(fn);
        },
        dispatch(type) {
            for (const fn of listeners.get(type) || []) fn({ type, target: video });
        },
        pause() {
            video.paused = true;
            video.pauseCalls += 1;
            video.dispatch('pause');
        },
        listenerCount(type) {
            return listeners.get(type)?.size || 0;
        }
    };
    return video;
}

class FakeVTTCue {
    constructor(startTime, endTime, text) {
        this.startTime = startTime;
        this.endTime = endTime;
        this.text = text;
        this.pauseOnExit = false;
    }
}

test('stopShortsLooping and hideShortsShopStickers default to false in schema and defaults', () => {
    for (const key of ['stopShortsLooping', 'hideShortsShopStickers']) {
        assert.equal(defaultSettings[key], false, `${key} must default to false`);
        const entry = SETTINGS_SCHEMA.find((item) => item.key === key);
        assert.ok(entry, `${key} must exist in SETTINGS_SCHEMA`);
        assert.equal(entry.defaultValue, false);
        assert.equal(entry.category, 'shorts');
    }
});

test('stopShortsLooping pauses a Short at its final frame and supports manual replay', () => {
    const video = createLoopTestVideo({ duration: 15, playbackRate: 1, currentTime: 0, paused: false, loop: true });
    const doc = {
        querySelector: (selector) => (selector.includes('ytd-reel-video-renderer[is-active] video') ? video : null)
    };
    const controller = shortsControls.createShortsPlaybackController({
        document: doc,
        getPathname: () => '/shorts/abcdefghijk',
        isAutoAdvanceEnabled: () => false,
        VTTCue: FakeVTTCue
    });

    controller.sync();
    assert.equal(video.textTracks.length, 1);
    const track = video.textTracks[0];
    assert.equal(track.label, shortsControls.TRACK_LABEL);
    assert.equal(track.mode, 'hidden');
    assert.equal(track.cues.length, 1);
    assert.equal(track.cues[0].pauseOnExit, true);
    assert.equal(track.cues[0].endTime, 14.9);

    // Reaching the cue exit pauses at the final frame and latches pausedAtEnd.
    video.currentTime = 14.9;
    video.paused = true;
    video.dispatch('pause');
    assert.equal(controller.isPausedAtEnd(), true);

    // Manual replay (unpausing at the final frame) resets to 0 cleanly.
    video.paused = false;
    video.dispatch('play');
    assert.equal(video.currentTime, 0);
    assert.equal(controller.isPausedAtEnd(), false);

    // Seeking backward clears pausedAtEnd cleanly.
    video.currentTime = 14.9;
    video.paused = true;
    video.dispatch('pause');
    assert.equal(controller.isPausedAtEnd(), true);
    video.currentTime = 4;
    video.dispatch('seeking');
    assert.equal(controller.isPausedAtEnd(), false);

    controller.disconnect();
    assert.equal(track.cues.length, 0);
    assert.equal(track.mode, 'disabled');
    assert.equal(video.listenerCount('play'), 0);
});

test('stopShortsLooping falls back to timeupdate pausing when VTTCue is unavailable', () => {
    const video = createLoopTestVideo({ duration: 10, playbackRate: 1, currentTime: 9.95, paused: false });
    const doc = { querySelector: () => video };
    const controller = shortsControls.createShortsPlaybackController({
        document: doc,
        getPathname: () => '/shorts/abcdefghijk',
        isAutoAdvanceEnabled: () => false,
        VTTCue: null
    });

    controller.sync();
    video.dispatch('timeupdate');
    assert.equal(video.pauseCalls, 1);
    assert.equal(video.paused, true);
    assert.equal(controller.isPausedAtEnd(), true);
    controller.disconnect();
});

test('stopShortsLooping yields when shortsAutoAdvance is enabled so auto-advance is never broken', () => {
    const video = createLoopTestVideo({ duration: 12, currentTime: 11.95, paused: false });
    const doc = { querySelector: () => video };
    let autoAdvance = false;
    const controller = shortsControls.createShortsPlaybackController({
        document: doc,
        getPathname: () => '/shorts/abcdefghijk',
        isAutoAdvanceEnabled: () => autoAdvance,
        VTTCue: FakeVTTCue
    });

    controller.sync();
    assert.equal(video.textTracks[0].cues.length, 1);

    autoAdvance = true;
    controller.sync();
    assert.equal(video.textTracks[0].cues.length, 0);
    assert.equal(video.textTracks[0].mode, 'disabled');
    assert.equal(video.listenerCount('timeupdate'), 0);
    controller.disconnect();
});

test('hideShortsShopStickers injects Shorts-scoped commerce sticker selectors and cleans up on destroy', () => {
    let injectedCss = '';
    let removed = false;
    const feature = shortsControls.createHideShortsShopStickersFeature({
        injectStyle: (css) => {
            injectedCss = css;
            return { remove() { removed = true; } };
        }
    });

    assert.equal(feature.id, 'hideShortsShopStickers');
    feature.init();
    assert.match(injectedCss, /ytd-shorts yt-overlay-product-sticker/);
    assert.match(injectedCss, /ytd-shorts yt-shopping-description-shelf-view-model/);
    assert.match(injectedCss, /yt-shorts-disclosures-view-model/);
    assert.match(injectedCss, /display: none !important/);
    assert.ok(shortsControls.SHORTS_SHOP_STICKER_SELECTORS.every(
        (s) => s.includes('ytd-shorts') || s.includes('ytd-reel-video-renderer') || s.includes('ytReel')
    ), 'every selector must be scoped to Shorts so Watch page merch shelves are never hidden');

    feature.destroy();
    assert.equal(removed, true);
});

test('stopShortsLooping feature re-syncs immediately when shortsAutoAdvance toggles live via ytkit-settings-changed', () => {
    const video = createLoopTestVideo({ duration: 12, currentTime: 0, paused: false });
    const docListeners = new Map();
    const doc = {
        querySelector: () => video,
        addEventListener(type, fn) {
            if (!docListeners.has(type)) docListeners.set(type, new Set());
            docListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            docListeners.get(type)?.delete(fn);
        },
        dispatch(type) {
            for (const fn of docListeners.get(type) || []) fn({ type });
        }
    };
    const appState = { settings: { shortsAutoAdvance: false } };
    const feature = shortsControls.createStopShortsLoopingFeature({
        document: doc,
        getPathname: () => '/shorts/abcdefghijk',
        VTTCue: FakeVTTCue,
        appState
    });

    feature.init();
    assert.equal(video.textTracks[0].cues.length, 1);

    appState.settings.shortsAutoAdvance = true;
    doc.dispatch('ytkit-settings-changed');
    assert.equal(video.textTracks[0].cues.length, 0);
    assert.equal(video.listenerCount('timeupdate'), 0);

    appState.settings.shortsAutoAdvance = false;
    doc.dispatch('ytkit-settings-changed');
    assert.equal(video.textTracks[0].cues.length, 1);
    assert.equal(video.listenerCount('timeupdate'), 1);

    feature.destroy();
    assert.equal(docListeners.get('ytkit-settings-changed')?.size || 0, 0);
});

test('stopShortsLooping clears stale cues on reused tracks, handles recycled videos, and replays cleanly above 2x', () => {
    const video = createLoopTestVideo({ duration: 10, playbackRate: 3, currentTime: 0, paused: false });
    const staleTrack = video.addTextTrack('metadata', shortsControls.TRACK_LABEL);
    staleTrack.addCue(new FakeVTTCue(0, 2, 'stale'));
    const doc = { querySelector: () => video };
    const controller = shortsControls.createShortsPlaybackController({
        document: doc,
        getPathname: () => '/shorts/abcdefghijk',
        VTTCue: FakeVTTCue
    });

    controller.sync();
    assert.equal(staleTrack.cues.length, 1, 'stale cue must be cleared on track reuse');
    assert.equal(staleTrack.cues[0].endTime, 9.7);

    // Pause in the [endTime - 0.05, endTime) window at 3x and press Play -> must replay from 0.
    video.currentTime = 9.67;
    video.paused = true;
    video.dispatch('pause');
    assert.equal(controller.isPausedAtEnd(), true);
    video.paused = false;
    video.dispatch('play');
    assert.equal(video.currentTime, 0, 'manual replay at 3x must reset currentTime to 0');

    // Recycling the same <video> element clears pausedAtEnd and re-enables disabled track.
    video.currentTime = 9.7;
    video.paused = true;
    video.dispatch('pause');
    assert.equal(controller.isPausedAtEnd(), true);
    staleTrack.mode = 'disabled';
    staleTrack.cues.length = 0;
    video.duration = 20;
    video.currentTime = 0;
    video.paused = false;
    video.dispatch('loadedmetadata');
    assert.equal(controller.isPausedAtEnd(), false);
    assert.equal(staleTrack.mode, 'hidden');
    assert.equal(staleTrack.cues.length, 1);
    assert.equal(staleTrack.cues[0].endTime, 19.7);

    controller.disconnect();
});
