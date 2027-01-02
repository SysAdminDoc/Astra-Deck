'use strict';

// The three Shorts settings against what a Shorts series really is on desktop.
// Measured on 2026-11-01, signed out, at /show/VLPLOHLtX9hAwfo: four
// ytd-playlist-video-renderer rows and a "Play episode" ytd-button-renderer, every
// link a bare /shorts/<id> that doesn't name the series. The episode's player
// reads "Episodes • E1". YouTube keeps one reel and one <video> across Shorts,
// and sets controls and loop back on that same video for each new Short and
// after a seek.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature, fakeNode, fakeTreeDocument, selectorMatches } = require('../helpers/monolith');

// ── Remove Shorts ───────────────────────────────────────────────────────────

function removeShortsOn(pathname, { alreadyHidden = false } = {}) {
    const row = fakeNode({ tag: 'ytd-playlist-video-renderer' });
    row.style = { display: alreadyHidden ? 'none' : '' };
    if (alreadyHidden) row.dataset.ytkitShortsHidden = '1';
    const link = { row };
    const mutationRules = new Map();
    const feature = loadFeature('removeAllShorts', {
        document: fakeTreeDocument((selector) => {
            if (String(selector).includes('data-ytkit-shorts-hidden')) return row.dataset.ytkitShortsHidden ? [row] : [];
            if (selector === 'a[href^="/shorts"]') return [link];
            return [];
        }),
        appState: { settings: { removeAllShorts: true } },
        window: { location: { pathname } },
        location: { pathname },
        HTMLElement: Object,
        isWatchPagePath: () => false,
        findShortsHideTarget: (anchor) => anchor.row,
        getFeatureName: () => 'Remove Shorts',
        applyHideAttribution: () => {},
        addMutationRule: (id, rule) => mutationRules.set(id, rule),
        removeMutationRule: () => {},
        addNavigateRule: () => {},
        removeNavigateRule: () => {},
        injectStyle: () => ({ remove() {} }),
    });
    return { row, feature, mutationRules };
}

const OPENED_ON_PURPOSE = [
    '/show/VLPLOHLtX9hAwfo',
    '/playlist',
    '/playlist/',
    '/channel/UC9HvSOvNpFpjydzDkAQJCNw/shorts',
    '/c/SomeName/shorts',
    '/user/SomeName/shorts',
    '/@KinigraDeon/shorts',
    '/results',
];

for (const pathname of OPENED_ON_PURPOSE) {
    test(`Remove Shorts leaves ${pathname} alone`, () => {
        const page = removeShortsOn(pathname);
        page.feature.init();
        assert.equal(page.row.style.display, '', 'the first scan keeps the row');
        page.mutationRules.get('removeAllShorts')();
        assert.equal(page.row.style.display, '', 'and so does every later mutation');
        assert.equal(page.row.dataset.ytkitShortsHidden, undefined);
    });

    test(`moving to ${pathname} gives back a row hidden on the last page`, () => {
        const page = removeShortsOn(pathname, { alreadyHidden: true });
        page.feature.init();
        assert.equal(page.row.style.display, '');
        assert.equal(page.row.dataset.ytkitShortsHidden, undefined);
    });
}

for (const pathname of ['/', '/feed/subscriptions', '/playlists', '/showcase', '/channels', '/feed/playlist']) {
    test(`Remove Shorts still hides Shorts on ${pathname}`, () => {
        const page = removeShortsOn(pathname);
        page.feature.init();
        assert.equal(page.row.style.display, 'none');
        assert.equal(page.row.dataset.ytkitShortsHidden, '1');
    });
}

// ── Redirect Shorts ─────────────────────────────────────────────────────────

function redirectShortsSession({ storage = new Map(), openedAt = Date.now() } = {}) {
    const replaced = [];
    const location = {
        href: 'https://www.youtube.com/',
        pathname: '/',
        replace: (url) => replaced.push(url),
    };
    const navigateRules = new Map();
    const feature = loadFeature('redirectShorts', {
        window: { location },
        location,
        URL,
        URLSearchParams,
        performance: { timeOrigin: openedAt },
        sessionStorage: storage && {
            getItem: (key) => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
        },
        addNavigateRule: (id, rule) => navigateRules.set(id, rule),
        removeNavigateRule: (id) => navigateRules.delete(id),
    });
    feature.init();
    return {
        replaced,
        navigateRules,
        feature,
        go(path) {
            const url = new URL(path, 'https://www.youtube.com');
            location.href = url.href;
            location.pathname = url.pathname;
            navigateRules.get('redirectShorts')();
        },
    };
}

test('an episode opened from its series page keeps the series, so the next episode comes next', () => {
    const session = redirectShortsSession();
    session.go('/show/VLPLOHLtX9hAwfo?sbp=QAE%253D');
    assert.equal(session.replaced.length, 0, 'the series page itself stays put');
    session.go('/shorts/XGK5rHmUVi0');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0&list=PLOHLtX9hAwfo']);
});

test('a season tab of a series page counts as that series', () => {
    const session = redirectShortsSession();
    session.go('/show/VLPLOHLtX9hAwfo?season=1&sbp=CgEx');
    session.go('/shorts/XGK5rHmUVi0');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0&list=PLOHLtX9hAwfo']);
});

test('a Short opened from anywhere else has no list', () => {
    const session = redirectShortsSession();
    session.go('/feed/subscriptions');
    session.go('/shorts/XGK5rHmUVi0');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0']);
});

test('leaving a series page forgets the series', () => {
    const session = redirectShortsSession();
    session.go('/show/VLPLOHLtX9hAwfo');
    session.go('/feed/subscriptions');
    session.go('/shorts/XGK5rHmUVi0');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0']);
});

test('a shared link keeps its own parameters as parameters, not glued to the video id', () => {
    const session = redirectShortsSession();
    session.go('/shorts/XGK5rHmUVi0?si=abc123&t=5');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0&si=abc123&t=5']);
});

test('a shared link cannot swap the video by naming its own v', () => {
    const session = redirectShortsSession();
    session.go('/shorts/XGK5rHmUVi0?v=somethingElse');
    assert.deepEqual([...session.replaced], ['https://www.youtube.com/watch?v=XGK5rHmUVi0']);
});

test('a Shorts path with no id stays where it is', () => {
    const session = redirectShortsSession();
    session.go('/shorts/');
    assert.equal(session.replaced.length, 0);
});

// YouTube answered 13 of 129 signed-out /watch requests for Shorts with a 303
// back to /shorts/ on 2026-12-22. Every landing is a new page in the same tab.
test('a Short YouTube keeps sending back is retried once, then left to play', () => {
    const storage = new Map();
    const landings = [1, 2, 3, 4].map(() => {
        const page = redirectShortsSession({ storage });
        page.go('/shorts/XGK5rHmUVi0');
        return page.replaced.length;
    });
    assert.deepEqual(landings, [1, 1, 0, 0]);
});

test('a slow page load still counts as a bounce', () => {
    const storage = new Map([['ytkit-shorts-redirect', JSON.stringify({ id: 'XGK5rHmUVi0', at: Date.now() - 40000, tries: 2 })]]);
    const page = redirectShortsSession({ storage, openedAt: Date.now() - 39500 });
    page.go('/shorts/XGK5rHmUVi0');
    assert.equal(page.replaced.length, 0);
});

test('one Short that bounces leaves the next one, and a later visit, alone', () => {
    const storage = new Map();
    for (let i = 0; i < 3; i++) redirectShortsSession({ storage }).go('/shorts/XGK5rHmUVi0');
    const stuck = redirectShortsSession({ storage });
    stuck.go('/shorts/XGK5rHmUVi0');
    assert.equal(stuck.replaced.length, 0);
    stuck.go('/shorts/aaaaaaaaaaa');
    assert.equal(stuck.replaced.length, 1, 'the next Short in the same page still redirects');
    storage.set('ytkit-shorts-redirect', JSON.stringify({ id: 'XGK5rHmUVi0', at: Date.now() - 60000, tries: 2 }));
    const later = redirectShortsSession({ storage });
    later.go('/shorts/XGK5rHmUVi0');
    assert.equal(later.replaced.length, 1);
});

test('opening the same Short again by hand is not a bounce', () => {
    const storage = new Map();
    const page = redirectShortsSession({ storage });
    page.go('/');
    for (let i = 0; i < 4; i++) { page.go('/shorts/XGK5rHmUVi0'); page.go('/'); }
    assert.equal(page.replaced.length, 4);
});

test('a browser with session storage turned off still redirects', () => {
    const page = redirectShortsSession({ storage: null });
    page.go('/shorts/XGK5rHmUVi0');
    assert.equal(page.replaced.length, 1);
});

test('Redirect Shorts releases its rule on teardown', () => {
    const session = redirectShortsSession();
    session.feature.destroy();
    assert.equal(session.navigateRules.has('redirectShorts'), false);
});

// With the page-world bridge there, a Short opens through YouTube's own router
// (checked live on 2026-12-26: a click made no page load, a landing one, and
// Back from the watch page returned to the page before the Short).
function inAppSession() {
    const timers = [];
    const wants = [];
    const replaced = [];
    const assigned = [];
    const listeners = new Map();
    const docListeners = new Map();
    const location = {
        href: 'https://www.youtube.com/',
        pathname: '/',
        replace: (url) => replaced.push(url),
        assign: (url) => assigned.push(url),
    };
    const navigateRules = new Map();
    let back = 0;
    const feature = loadFeature('redirectShorts', {
        window: {
            location,
            addEventListener: (type, fn) => listeners.set(type, fn),
            removeEventListener: (type) => listeners.delete(type),
        },
        document: {
            querySelector: (selector) => (selector === 'ytd-app' ? {} : null),
            addEventListener: (type, fn) => docListeners.set(type, fn),
            removeEventListener: (type) => docListeners.delete(type),
        },
        history: { back: () => { back += 1; } },
        location,
        URL,
        URLSearchParams,
        performance: { timeOrigin: Date.now() },
        sessionStorage: null,
        setTimeout: (fn) => { timers.push(fn); return timers.length; },
        clearTimeout: () => {},
        publishBridgeAttribute: (name, value) => wants.push([name, value]),
        addNavigateRule: (id, rule) => navigateRules.set(id, rule),
        removeNavigateRule: (id) => navigateRules.delete(id),
    });
    feature.init();
    const goTo = (path) => {
        const url = new URL(path, 'https://www.youtube.com');
        location.href = url.href;
        location.pathname = url.pathname;
    };
    return {
        wants, replaced, assigned, timers, listeners, docListeners, feature,
        get back() { return back; },
        go(path) { goTo(path); navigateRules.get('redirectShorts')(); },
        goTo,
        click(href, extra = {}) {
            const event = {
                button: 0, defaultPrevented: false, prevented: false, stopped: false,
                target: { closest: (selector) => (selector.includes('/shorts/') ? { getAttribute: () => href } : null) },
                preventDefault() { this.prevented = true; },
                stopImmediatePropagation() { this.stopped = true; },
                ...extra,
            };
            listeners.get('click')(event);
            return event;
        },
    };
}

test('a Short the tab lands on opens in the watch player without a reload', () => {
    const page = inAppSession();
    page.go('/shorts/XGK5rHmUVi0?t=5');
    assert.deepEqual(page.wants, [['data-ytkit-shorts-watch-want', '1|/watch?v=XGK5rHmUVi0&t=5']]);
    assert.equal(page.replaced.length, 0, 'no page load while YouTube gets its chance');
    page.docListeners.get('yt-navigate-start')();
    page.timers.forEach((fn) => fn());
    assert.equal(page.replaced.length, 0, 'YouTube started moving, so nothing is loaded over it');
});

test('when YouTube never starts moving, the Short is loaded the old way', () => {
    const page = inAppSession();
    page.go('/shorts/XGK5rHmUVi0');
    page.timers.forEach((fn) => fn());
    assert.deepEqual(page.replaced, ['https://www.youtube.com/watch?v=XGK5rHmUVi0']);
});

test('a click on a Short goes to the watch page instead of the Shorts player', () => {
    const page = inAppSession();
    page.go('/@YouTube/shorts');
    const event = page.click('/shorts/XGK5rHmUVi0');
    assert.ok(event.prevented && event.stopped, 'YouTube never sees the click');
    assert.deepEqual(page.wants, [['data-ytkit-shorts-watch-want', '1|/watch?v=XGK5rHmUVi0']]);
    page.timers.forEach((fn) => fn());
    assert.deepEqual(page.assigned, ['https://www.youtube.com/watch?v=XGK5rHmUVi0'],
        'a click YouTube ignored still opens the video, as a new history entry');
    for (const extra of [{ ctrlKey: true }, { button: 1 }, { defaultPrevented: true }]) {
        assert.equal(page.click('/shorts/XGK5rHmUVi0', extra).prevented, false, JSON.stringify(extra));
    }
    assert.equal(page.click('https://example.com/shorts/XGK5rHmUVi0').prevented, false, 'another site is left alone');
});

test('Back from the watch page steps over the Short it replaced', () => {
    const page = inAppSession();
    page.go('/shorts/XGK5rHmUVi0');
    page.goTo('/watch?v=XGK5rHmUVi0');
    page.listeners.get('popstate')();
    page.go('/shorts/XGK5rHmUVi0');
    assert.equal(page.back, 1);
    assert.equal(page.wants.length, 1, 'no second redirect to trap Back');
    page.go('/shorts/XGK5rHmUVi0');
    assert.equal(page.wants.length, 2, 'opening it again later still redirects');
});

test('a Short YouTube\'s router keeps sending back from the watch page is retried once, then left to play', () => {
    // No page load in between, and no session storage to count in.
    const page = inAppSession();
    for (let i = 0; i < 4; i++) {
        page.go('/shorts/XGK5rHmUVi0');
        page.go('/watch?v=XGK5rHmUVi0');
    }
    assert.equal(page.wants.length, 2);
    page.go('/');
    page.go('/shorts/XGK5rHmUVi0');
    assert.equal(page.wants.length, 3, 'opening it again from another page still redirects');
});

// ── Shorts Player Controls ──────────────────────────────────────────────────

const REEL_VIDEO = { tag: 'video', ancestors: [{ tag: 'ytd-reel-video-renderer' }] };

// An observer that delivers what the player sets, for the attributes it was told to watch.
function fakeAttributeObservers() {
    const observers = [];
    class FakeMutationObserver {
        constructor(callback) {
            this.callback = callback;
            this.watching = [];
            observers.push(this);
        }
        observe(target, options) {
            this.watching = this.watching.filter((entry) => entry.target !== target);
            this.watching.push({ target, attributes: options.attributeFilter });
        }
        disconnect() { this.watching = []; }
    }
    return {
        FakeMutationObserver,
        deliver(target, attribute) {
            observers.forEach((observer) => {
                if (observer.watching.some((entry) => entry.target === target && entry.attributes.includes(attribute))) {
                    observer.callback([]);
                }
            });
        },
    };
}

function shortsPlayer({ videoReady = true } = {}) {
    const state = { videoReady };
    const attributeObservers = fakeAttributeObservers();
    const documentRef = fakeTreeDocument((selector) => {
        if (selectorMatches(selector, REEL_VIDEO)) return state.videoReady ? [state.video] : [];
        return null;
    });
    state.video = documentRef.createElement('video');
    state.video.controls = false;
    state.video.loop = true;
    const mutationRules = new Map();
    state.documentRef = documentRef;
    state.mutationRules = mutationRules;
    state.feature = loadFeature('shortsAsRegularVideo', {
        document: documentRef,
        MutationObserver: attributeObservers.FakeMutationObserver,
        addMutationRule: (id, rule) => mutationRules.set(id, rule),
        removeMutationRule: (id) => mutationRules.delete(id),
        injectStyle: (css) => {
            state.css = css;
            return { remove() { state.cssRemoved = true; } };
        },
    });
    // What the player does to the video it keeps: for each new Short and after
    // a seek. Measured live, with no other mutation on the page to follow it.
    state.playerSets = (attribute, value) => {
        state.video[attribute] = value;
        attributeObservers.deliver(state.video, attribute);
    };
    return state;
}

function assertEnhanced(video, when) {
    assert.equal(video.controls, true, `controls ${when}`);
    assert.equal(video.loop, false, `no loop ${when}`);
    assert.equal(video.style.objectFit, 'contain', `contain ${when}`);
}

test('Shorts Player Controls covers the Short on screen when it turns on', () => {
    const player = shortsPlayer();
    player.feature.init();
    player.mutationRules.get('shortsAsRegularVideo')();
    assertEnhanced(player.video, 'on the first Short');
});

test('the controls come back on every next Short, since YouTube resets the one video it keeps', () => {
    const player = shortsPlayer();
    player.feature.init();
    player.mutationRules.get('shortsAsRegularVideo')();

    player.video.controls = false;
    player.video.loop = true;
    player.mutationRules.get('shortsAsRegularVideo')();
    assertEnhanced(player.video, 'after a page change');
});

test('a reset with nothing else on the page changing is undone too, as after a seek', () => {
    const player = shortsPlayer();
    player.feature.init();
    player.mutationRules.get('shortsAsRegularVideo')();

    player.playerSets('loop', true);
    assert.equal(player.video.loop, false, 'a looping video never ends');
    player.playerSets('controls', false);
    assert.equal(player.video.controls, true, 'and the controls stay');
});

test('a reel that had no video yet gets the controls once the video shows up', () => {
    const player = shortsPlayer({ videoReady: false });
    player.feature.init();
    player.mutationRules.get('shortsAsRegularVideo')();
    player.videoReady = true;
    player.mutationRules.get('shortsAsRegularVideo')();
    assertEnhanced(player.video, 'on a late video');
});

// The rule for one selector, read from what the feature injects.
function ruleFor(css, selector) {
    const at = css.indexOf(`${selector} {`);
    if (at < 0) return '';
    return css.slice(at + selector.length, css.indexOf('}', at));
}

test('Shorts Player Controls leaves presses on the video and on YouTube\'s own buttons alone', () => {
    const player = shortsPlayer();
    player.feature.init();
    // A press in the middle of the Short did nothing while this rule was here:
    // it made YouTube's full-size overlay wrapper catch the pointer.
    assert.equal(/\.overlay[^{]*>\s*\*\s*\{[^}]*pointer-events:\s*auto/.test(player.css), false);
    assert.equal(player.css.includes('.overlay.ytd-reel-video-renderer'), false, 'that wrapper is YouTube\'s to manage');
    assert.equal(player.css.includes('yt-reel-player-overlay-view-model'), false);
});

test('Shorts Player Controls clears the box over the native bar and keeps what is in it working', () => {
    const player = shortsPlayer();
    player.feature.init();
    const metadataBox = ruleFor(player.css, 'ytd-reel-video-renderer [class*="ytReelPlayerOverlayViewModelMetadataContainer"]');
    const titleBlock = ruleFor(player.css, 'ytd-reel-video-renderer yt-reel-metapanel-view-model');
    const youTubeBar = ruleFor(player.css, 'ytd-reel-video-renderer yt-progress-bar');

    // YouTube's own class rule on the box wins unless these are important.
    assert.match(metadataBox, /pointer-events:\s*none !important/, 'a press goes through the box to the native bar');
    assert.match(titleBlock, /pointer-events:\s*auto !important/, 'the channel and title stay pressable');
    assert.match(youTubeBar, /pointer-events:\s*auto !important/, 'YouTube\'s own timeline still seeks');
    // The native buttons sit 49 px up and the timeline 23 px, under the title row.
    assert.match(titleBlock, /transform:\s*translateY\(-56px\)/, 'the title row sits above the native bar');
});

test('turning it off removes the pointer rules along with the rest', () => {
    const player = shortsPlayer();
    player.feature.init();
    player.feature.destroy();
    assert.equal(player.cssRemoved, true);
});

test('turning it off hands the player back and stops listening', () => {
    const player = shortsPlayer();
    player.feature.init();
    player.mutationRules.get('shortsAsRegularVideo')();
    player.feature.destroy();

    assert.equal(player.video.controls, false);
    assert.equal(player.video.loop, true, 'a Short loops again');
    assert.equal(player.video.style.objectFit, '');
    assert.equal(player.mutationRules.has('shortsAsRegularVideo'), false);

    player.playerSets('loop', true);
    player.playerSets('controls', false);
    assert.equal(player.video.loop, true, 'a torn-down feature leaves the next Short alone');
    assert.equal(player.video.controls, false);
});

// ── Remove Shorts and Redirect Shorts together ──────────────────────────────

test('saving Remove Shorts leaves Redirect Shorts on, and migration 15 turns back on what the old conflict switched off', () => {
    const fs = require('fs');
    const path = require('path');
    const { findBalancedObjectLiteral } = require('../../scripts/catalog-utils');
    const schema = require('../../extension/core/settings-schema');
    const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', '..', ...parts), 'utf8');

    const saved = schema.resolveSettingConflicts({ removeAllShorts: true, redirectShorts: true }, 'removeAllShorts');
    assert.deepEqual(saved.switchedOff, []);

    const manager = Function('isPlainObject', 'isSafeObjectKey', 'RETIRED_SETTING_KEYS', 'DiagnosticLog', 'DebugManager',
        `"use strict"; return (${findBalancedObjectLiteral(read('extension', 'ytkit.js'), 'const settingsManager =')});`
    )((value) => !!value && typeof value === 'object', () => true, new Set(), { record() {} }, { log() {} });
    const popup = Function('RETIRED_SETTING_KEYS',
        `"use strict"; return (${findBalancedObjectLiteral(read('extension', 'popup.js'), 'const SETTINGS_IMPORT_MIGRATIONS =')});`
    )(new Set());
    const lanes = {
        page: (bag) => manager._migrate({ _settingsVersion: 14, ...bag }),
        popup: (bag) => popup[15]({ ...bag }),
    };
    for (const [lane, migrate] of Object.entries(lanes)) {
        assert.equal(migrate({ removeAllShorts: true, redirectShorts: false }).redirectShorts, true, `${lane}: the conflict's leftover`);
        assert.equal(migrate({ redirectShorts: false }).redirectShorts, true, `${lane}: Remove Shorts on by default`);
        assert.equal(migrate({ removeAllShorts: false, redirectShorts: false }).redirectShorts, false, `${lane}: both turned off stays off`);
        assert.equal(migrate({}).redirectShorts, undefined, `${lane}: an untouched profile keeps the default`);
    }
});
