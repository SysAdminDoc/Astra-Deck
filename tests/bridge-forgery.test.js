'use strict';

// The acceptance test for the bridge hardening, driven end to end against the
// real `ytkit-main.js`.
//
// Two things a page script can do, and neither may reach the bridge:
//
//   * write `<html data-ytkit-codec="...">`. It used to be read directly, so
//     any script on youtube.com could pick the codec the player was allowed to
//     use. Now the bridge reads the sealed copy and the attribute is decor.
//   * dispatch a navigation event. `yt-navigate-finish` is a CustomEvent
//     YouTube itself dispatches, so a listener cannot tell YouTube's from a
//     forgery — same type, same isTrusted, same everything. The bridge stopped
//     listening to it and listens for one the isolated world seals instead.
//
// And the natives: the bridge takes its DOM and JSON entry points at
// document_start, before page script exists, so replacing them afterwards
// changes nothing.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { installBridgeChannel, bridgeChannel } = require('./helpers/main-bridge');

const VP9 = 'video/webm; codecs="vp09.00.10.08"';

const repoRoot = path.join(__dirname, '..');
const mainSource = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit-main.js'), 'utf8');
const guardSource = fs.readFileSync(
    path.join(repoRoot, 'extension', 'core', 'injection-guard.js'), 'utf8');

/** A MAIN world with a fake `<html>`, wired the way the manifest wires it. */
function mainWorld({ codec = 'auto', core = {} } = {}) {
    const attributes = new Map();
    const observers = new Set();
    const windowListeners = new Map();
    const documentListeners = new Map();

    // What a record reports as its attribute name. MutationRecord's getters
    // live on a prototype the page shares with the MAIN world, so a page can
    // make every record lie.
    let makeRecord = (name) => ({ type: 'attributes', attributeName: name });
    const fire = (name) => {
        for (const observer of [...observers]) {
            if (observer.active) observer.callback([makeRecord(name)]);
        }
    };

    const documentElement = {
        getAttribute: (name) => (attributes.has(name) ? attributes.get(name) : null),
        setAttribute(name, value) { attributes.set(name, String(value)); fire(name); },
        removeAttribute(name) { if (attributes.delete(name)) fire(name); },
        classList: { add() {}, remove() {}, contains() { return false; } },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ''; } },
    };

    class FakeMutationObserver {
        constructor(callback) { this.callback = callback; this.active = false; observers.add(this); }
        observe() { this.active = true; }
        disconnect() { this.active = false; }
    }

    const addListener = (registry, type, callback) => {
        if (!registry.has(type)) registry.set(type, []);
        registry.get(type).push(callback);
    };

    const originalCanPlayType = function canPlayType() { return 'probably'; };
    const context = {
        MutationObserver: FakeMutationObserver,
        MediaSource: { isTypeSupported: () => true },
        HTMLVideoElement: function HTMLVideoElement() {},
        YTKitCore: {},
        document: {
            documentElement,
            readyState: 'complete',
            querySelector: () => null,
            querySelectorAll: () => [],
            getElementById: () => null,
            addEventListener: (type, callback) => addListener(documentListeners, type, callback),
            removeEventListener() {},
        },
        location: { href: 'https://www.youtube.com/watch?v=forgery', pathname: '/watch' },
        console, Promise, Math, Number, Set, Map, WeakMap, JSON, Date, Infinity, Array, Object, String,
        setTimeout(callback) { callback(); return 1; },
        clearTimeout() {},
        setInterval() { return 1; },
        clearInterval() {},
    };
    context.HTMLVideoElement.prototype = { canPlayType: originalCanPlayType };
    const captureFlags = new Map();
    context.addEventListener = (type, callback, options) => {
        addListener(windowListeners, type, callback);
        captureFlags.set(callback, options === true || Boolean(options && options.capture));
    };
    context.removeEventListener = () => {};
    context.dispatchEvent = (event) => {
        for (const callback of windowListeners.get(event.type) || []) callback(event);
        return true;
    };
    context.window = context;
    context.self = context;
    context.globalThis = context;

    // A function gets the world, for core helpers that must listen on it.
    Object.assign(context.YTKitCore, typeof core === 'function' ? core(context) : core);
    // Its own JSON, so a bridge feature that hooks window.JSON.parse wraps
    // this world's copy and not the test runner's.
    context.JSON = { parse: JSON.parse, stringify: JSON.stringify };
    vm.createContext(context);
    vm.runInContext(guardSource, context, { filename: 'extension/core/injection-guard.js' });

    const channel = installBridgeChannel(documentElement, context.YTKitCore,
        { windowListeners, documentListeners });
    // `codec: null` leaves the sealed state genuinely empty, which is the case
    // that catches a bridge falling back to the attribute when it finds
    // nothing sealed.
    if (codec !== null) channel.publish('data-ytkit-codec', codec);

    vm.runInContext(mainSource, context, { filename: 'extension/ytkit-main.js' });

    return {
        context,
        channel,
        documentElement,
        attributes,
        windowListeners,
        captureOf: (callback) => captureFlags.get(callback) === true,
        originalCanPlayType,
        isPatched: () => context.HTMLVideoElement.prototype.canPlayType !== originalCanPlayType,
        canPlayType: (type) => context.HTMLVideoElement.prototype.canPlayType.call({}, type),
        blankRecordNames: () => { makeRecord = () => ({ type: 'attributes', attributeName: '' }); },
        throwingRecords: () => {
            makeRecord = () => ({
                get type() { throw new Error('page-made getter'); },
                get attributeName() { throw new Error('page-made getter'); },
            });
        },
    };
}

test('the token is gone from the page before any page script could read it', () => {
    const world = mainWorld();
    assert.equal(world.documentElement.getAttribute(bridgeChannel.TOKEN_ATTR), null,
        'the bridge takes the token as it starts; a token left behind is a token the page has');
    assert.ok(world.channel.token, 'and it really was handed over');
});

test('a forged attribute write does not reach the bridge', () => {
    const world = mainWorld({ codec: 'h264' });
    assert.equal(world.canPlayType(VP9), '', 'h264 is enforced, so vp9 is blocked');

    // Exactly what a page script can do: write the attribute the bridge used
    // to read, and wake its observer doing so.
    world.channel.forge('data-ytkit-codec', 'auto');
    assert.equal(world.documentElement.getAttribute('data-ytkit-codec'), 'auto',
        'the attribute really did change, so this is a real attempt');

    assert.equal(world.canPlayType(VP9), '',
        'the codec the player may use must not follow an attribute the page can write');
});

test('a forged value for a key nothing published is not read either', () => {
    // The sharper version of the test above. Forging over a value that IS
    // sealed can be refused just by preferring the sealed copy; forging a key
    // the isolated world never published is what catches a bridge that falls
    // back to the attribute when it finds nothing sealed.
    const world = mainWorld({ codec: null });
    assert.equal(world.channel.writer.get('data-ytkit-codec'), null,
        'nothing has been published for this key');
    assert.equal(world.canPlayType(VP9), 'probably', 'nothing is enforced yet');

    world.channel.forge('data-ytkit-codec', 'h264');
    assert.equal(world.documentElement.getAttribute('data-ytkit-codec'), 'h264');
    assert.equal(world.canPlayType(VP9), 'probably',
        'an unsealed attribute is not a value, however empty the sealed state is');
});

test('the navigate check is the channel\'s, not a rewrite of it', () => {
    // `_isOwnNavigate` is three lines delegating to the reader, and the
    // reader's own refusal is covered in tests/bridge-channel.test.js. What
    // this pins is the delegation: a wrapper that decided for itself would be
    // a second, unreviewed answer to "is this our event".
    assert.match(mainSource, /_bridgeReader\.isOwnNavigate\(event\)/,
        'the wrapper must ask the channel, not re-implement the check');
    const wrapper = mainSource.slice(
        mainSource.indexOf('function _isOwnNavigate(event) {'),
        mainSource.indexOf('function _isOwnNavigate(event) {') + 200);
    assert.doesNotMatch(wrapper, /return Boolean\(event\);/,
        'accepting any event is exactly the bug the token exists to stop');
});

test('the isolated world can still change the same value', () => {
    // The control. If the bridge ignored everything, the test above would
    // pass for the wrong reason.
    const world = mainWorld({ codec: 'auto' });
    assert.equal(world.canPlayType(VP9), 'probably', 'auto blocks nothing');

    world.channel.publish('data-ytkit-codec', 'h264');
    assert.equal(world.canPlayType(VP9), '', 'a sealed change is applied');

    world.channel.publish('data-ytkit-codec', 'auto');
    assert.equal(world.canPlayType(VP9), 'probably', 'and withdrawn again');
});

test('a page that blanks MutationRecord.attributeName cannot freeze the sealed state', () => {
    // The observer used to read the records before it pulled the sealed
    // payload, and returned early when no record named an attribute. A page
    // that redefined the getter turned every isolated-world update into a
    // no-op: Force H.264 switched on and the player kept using vp9.
    const world = mainWorld({ codec: 'auto' });
    world.blankRecordNames();
    world.channel.publish('data-ytkit-codec', 'h264');
    assert.equal(world.canPlayType(VP9), '', 'a sealed change lands whatever the records say');
});

test('a page that makes MutationRecord getters throw cannot freeze it either', () => {
    const world = mainWorld({ codec: 'auto' });
    world.throwingRecords();
    assert.doesNotThrow(() => world.channel.publish('data-ytkit-codec', 'h264'));
    assert.equal(world.canPlayType(VP9), '', 'the sealed change still lands');
});

/** The flash guard switched on, over a sampler the test feeds frames to. */
function photosensitiveWorld() {
    const sampler = { stopped: false };
    const core = {
        createFrameLuminanceReader: () => ({ read: (video) => video.luminance, reset() {} }),
        createVideoFrameSampler(options) {
            sampler.onFrame = options.onFrame;
            return { start: () => true, stop() { sampler.stopped = true; }, isRunning: () => !sampler.stopped, getVideo: () => null };
        },
    };
    const world = mainWorld({ codec: 'auto', core });
    world.channel.publish('data-ytkit-photosensitive', 'on');
    return {
        world,
        sampler,
        frame: (currentSrc, luminance) => sampler.onFrame({ currentSrc, luminance }),
        status: () => world.documentElement.getAttribute('data-ytkit-photosensitive-status'),
        flashes: () => world.documentElement.getAttribute('data-ytkit-photosensitive-event'),
    };
}

test('a page dispatching yt-navigate-start cannot switch the flash guard off', () => {
    const { world, sampler, status } = photosensitiveWorld();
    assert.equal(status(), 'monitoring', 'the guard is running before the page acts');
    world.context.dispatchEvent({ type: 'yt-navigate-start' });
    assert.equal(sampler.stopped, false, 'the sampler keeps reading frames');
    assert.equal(status(), 'monitoring');
});

const playerSource = fs.readFileSync(path.join(repoRoot, 'extension', 'core', 'player.js'), 'utf8');

/**
 * The flash guard over the real task manager, with timers that wait until
 * flushed: the gap a page gets between a task being scheduled and running.
 */
function pendingTaskWorld() {
    const playerContext = { console, setTimeout() { return 0; }, clearTimeout() {} };
    playerContext.globalThis = playerContext;
    vm.runInNewContext(playerSource, playerContext, { filename: 'extension/core/player.js' });
    const playerCore = playerContext.YTKitCore;

    const pending = new Map();
    let nextTimer = 1;
    const created = [];
    const video = {};
    const sampler = { started: 0 };
    const world = mainWorld({
        codec: 'auto',
        core: (context) => {
            const env = (options) => ({
                ...options,
                document: { addEventListener() {}, removeEventListener() {} },
                window: context,
                setTimeout: (callback) => { pending.set(nextTimer, callback); return nextTimer++; },
                clearTimeout: (id) => pending.delete(id),
                getVideo: () => video,
                getPlayer: () => null,
            });
            return {
                createFrameLuminanceReader: () => ({ read: () => null, reset() {} }),
                createVideoFrameSampler: () => ({
                    start: () => { sampler.started += 1; return true; },
                    stop() {},
                    isRunning: () => sampler.started > 0,
                    getVideo: () => video,
                }),
                // What core/player.js leaves on YTKitCore in this world.
                playerTaskManager: playerCore.createPlayerTaskManager(env({})),
                createPlayerTaskManager(options) {
                    const manager = playerCore.createPlayerTaskManager(env(options));
                    created.push(manager);
                    return manager;
                },
            };
        },
    });
    world.channel.publish('data-ytkit-photosensitive', 'on');
    return {
        world,
        sampler,
        created,
        pending,
        flush() { for (const [id, callback] of [...pending]) { pending.delete(id); callback(); } },
        status: () => world.documentElement.getAttribute('data-ytkit-photosensitive-status'),
    };
}

test('a page dispatching yt-navigate-start cannot cancel the flash guard\'s pending start', () => {
    const { world, sampler, pending, flush, status } = pendingTaskWorld();
    assert.ok(pending.size > 0, 'the start is waiting on its timer');
    assert.equal(sampler.started, 0);
    world.context.dispatchEvent({ type: 'yt-navigate-start' });
    flush();
    assert.equal(sampler.started, 1, 'the start still ran');
    assert.equal(status(), 'monitoring');
});

test('player tasks here follow the sealed navigate, not YouTube\'s events', () => {
    const { world, created } = pendingTaskWorld();
    assert.equal(created.length, 1, 'the bridge builds a task manager of its own');
    const route = () => created[0].snapshot().routeToken;
    const before = route();
    for (const type of ['yt-navigate-start', 'yt-navigate-finish', 'yt-page-data-updated']) {
        world.context.dispatchEvent({ type });
    }
    world.context.dispatchEvent(world.channel.forgedNavigate());
    assert.equal(route(), before, 'nothing a page can dispatch starts a new route');
    world.context.dispatchEvent(world.channel.navigate('page-data'));
    assert.equal(route(), before, 'more feed is not a new route');
    world.context.dispatchEvent(world.channel.navigate());
    assert.equal(route(), before + 1, 'a sealed navigate is');
});

test('the cut to a new video is not a flash, and a flash inside one still is', () => {
    const { frame, flashes } = photosensitiveWorld();
    frame('blob:a', 0.1);
    frame('blob:a', 0.1);
    frame('blob:b', 0.9);
    assert.equal(flashes(), null, 'a new source starts a new baseline');
    frame('blob:b', 0.1);
    assert.equal(flashes(), '1:0.8', 'the control: the guard still fires');
});

test('a forged navigate is not a navigation', () => {
    const world = mainWorld({ codec: 'h264' });

    // The old channel: YouTube's own event names, dispatched by anyone.
    for (const type of ['yt-navigate-finish', 'yt-page-data-updated']) {
        assert.doesNotThrow(() => world.context.dispatchEvent({ type }));
    }
    // And the new name, without the token.
    assert.doesNotThrow(() => world.context.dispatchEvent(world.channel.forgedNavigate()));

    assert.equal(world.isPatched(), true, 'the bridge is still doing its job');
    assert.equal(world.canPlayType(VP9), '',
        'and none of those events changed what it enforces');
});

test('a sealed navigate from the isolated world is accepted', () => {
    const world = mainWorld({ codec: 'h264' });
    assert.doesNotThrow(() => world.context.dispatchEvent(world.channel.navigate()));
    assert.equal(world.isPatched(), true);
});

test('the bridge no longer listens to a page event by name', () => {
    // Exhaustive over the source: the claim is that NO listener anywhere in
    // the bridge is bound to an event a page script can name.
    assert.doesNotMatch(mainSource, /addEventListener\('yt-navigate-finish'/,
        'YouTube\'s navigate event and a forged one are the same object to a listener');
    assert.doesNotMatch(mainSource, /addEventListener\('yt-page-data-updated'/);
    // The two names above were checked and yt-navigate-start was not, so the
    // flash guard kept a raw listener a page could use to stop it.
    assert.doesNotMatch(mainSource, /addEventListener\(\s*['"]yt-/,
        'no YouTube event name at all, start included');
    assert.match(mainSource, /_isOwnNavigate\(event\)/,
        'every navigate handler has to check the token');
});

test('the bridge holds its own DOM and JSON natives from document_start', () => {
    const world = mainWorld({ codec: 'h264' });

    // Page script replacing the entry points the bridge uses. It runs after
    // document_start, so it is replacing references the bridge already took.
    world.context.MutationObserver = function Hijacked() {
        throw new Error('page script must not receive the bridge observer');
    };
    world.context.JSON = {
        parse() { throw new Error('page script must not parse the bridge payload'); },
        stringify() { throw new Error('nor serialize it'); },
    };

    assert.doesNotThrow(() => world.channel.publish('data-ytkit-codec', 'auto'),
        'the bridge must not route through natives the page has replaced');
    assert.equal(world.canPlayType(VP9), 'probably', 'and the sealed change still applied');
});

test('the natives are captured before anything else in the bridge runs', () => {
    // Ordering inside one file. `_NATIVE` has to be built before the first
    // thing that uses a native, or the capture is decoration.
    const nativeAt = mainSource.indexOf('var _NATIVE = (function()');
    const observerAt = mainSource.indexOf('new _NATIVE.MutationObserver(');
    const readerAt = mainSource.indexOf('createBridgeReader({');
    assert.ok(nativeAt > 0 && observerAt > 0 && readerAt > 0, 'all three must exist');
    assert.ok(nativeAt < readerAt, 'the reader parses with a captured JSON.parse');
    assert.ok(nativeAt < observerAt, 'and the observer is the captured constructor');
});

test('nothing a page script can reach holds the reader or the token', () => {
    // YTKitCore in the MAIN world is a property of the page's own window. The
    // reader used to be published there as `mainBridgeReader`, with a `token`
    // getter: any script on youtube.com could read the token and seal
    // whatever it liked, or swap the reader for one of its own.
    const world = mainWorld({ codec: 'h264' });
    assert.equal(world.context.YTKitCore.mainBridgeReader, undefined);
    const exposed = JSON.stringify(Object.keys(world.context).concat(Object.keys(world.context.YTKitCore)));
    assert.doesNotMatch(exposed, new RegExp(world.channel.token),
        'the token is not a key or value on any global the page shares');

    // What the page could then do with a token, shown not to be possible
    // without one: a payload sealed under a guess is refused.
    world.channel.forgeSealed('data-ytkit-codec', 'auto', 'f'.repeat(64));
    assert.equal(world.canPlayType(VP9), '', 'h264 is still enforced');
});

test('a page listener learns nothing from a navigate it overhears', () => {
    const world = mainWorld({ codec: 'h264' });
    let overheard = null;
    world.context.addEventListener(bridgeChannel.NAVIGATE_EVENT, (event) => { overheard = event; });
    world.channel.navigate('watch');
    assert.ok(overheard, 'the page does see the event');
    assert.doesNotMatch(JSON.stringify(overheard.detail), new RegExp(world.channel.token));
});

test('every navigate dispatch is judged once, before any handler asks', () => {
    // Several handlers ask `_isOwnNavigate` about the same event, so the reader
    // keeps an admitted event admitted. A page re-dispatching that object
    // would ride on it, unless something judges each dispatch afresh first.
    // tests/bridge-channel.test.js drives the refusal; this pins that the
    // bridge wires the judge in as the first listener, in the capture phase.
    const world = mainWorld({ codec: 'h264' });
    const listeners = world.windowListeners.get(bridgeChannel.NAVIGATE_EVENT) || [];
    assert.ok(listeners.length >= 2, 'the gate and the handlers are all registered');
    assert.equal(world.captureOf(listeners[0]), true, 'the gate listens in the capture phase');
    assert.match(String(listeners[0]), /_bridgeReader\.admitNavigate\(event\)/,
        'and it is the first navigate listener the bridge adds');
    assert.ok(listeners.slice(1).every((callback) => !world.captureOf(callback)),
        'the handlers run after it');
});

test('every bridge input is read through the channel, not off the document', () => {
    // Behavioural coverage reaches two of these (the codec pair). The claim
    // is about all twenty-one, and reverting any one of the other nineteen to
    // `document.documentElement.getAttribute(...)` hands that feature back to
    // the page with nothing going red. An exhaustive source sweep is what
    // makes the set complete; the codec tests above are what prove the
    // mechanism works.
    const reads = [...mainSource.matchAll(/_bridgeGet\(([^)]+)\)/g)].map((m) => m[1].trim());
    assert.ok(reads.length >= 19,
        `expected the bridge's inputs to go through the channel, saw ${reads.length}`);

    assert.doesNotMatch(mainSource, /document\.documentElement\.getAttribute\(/,
        'a read straight off the document is an input the page can write');

    // Through any alias, too. `var root = document.documentElement` and then
    // `root.getAttribute(ENABLE_ATTR)` passed the check above, and that is how
    // the feed prefilter, Force DVR and the photosensitive guard kept reading
    // page-writable inputs after the channel existed.
    const anyReads = [...mainSource.matchAll(/\.getAttribute\(([^)]+)\)/g)].map((m) => m[1].trim());
    // The two aria states are on YouTube's own settings menu, read to drive that same
    // menu (Stable Volume). They aren't bridge inputs: a page that forges them can only
    // click its own menu item.
    const ownMenuState = new Set(['STATUS_ATTR', 'REASON_ATTR', "'aria-expanded'", "'aria-checked'"]);
    assert.deepEqual(anyReads.filter((arg) => !ownMenuState.has(arg)), [],
        'every attribute the bridge reads back is one of its own outputs');

    // The OUTPUT attributes are the deliberate exception: a bridge that
    // writes them may read them back through the captured native to dedupe.
    // They must not be read through the channel, which never carries them.
    // Buffer / Preload was the one bridge doing that, and it's retired, so
    // the set can be empty; anything else read back is a page-writable input.
    const nativeReads = [...mainSource.matchAll(/_NATIVE\.getAttribute\(([^)]+)\)/g)]
        .map((m) => m[1].trim());
    assert.deepEqual(nativeReads.filter((arg) => arg !== 'STATUS_ATTR' && arg !== 'REASON_ATTR'), [],
        'only the bridge\'s own outputs may be read back off the attribute');
});

test('a page script cannot hand the feed prefilter its own blocklist', () => {
    // The prefilter drops videos out of YouTube's feed data before a card is
    // built. It read its switch and its list straight off <html>, so any
    // script on the page could make videos of its choosing vanish.
    const filtered = [];
    const core = {
        filterBrowseResponse: (value, options) => {
            filtered.push([...options.blocklist]);
            return { removed: 0, refusedItems: 0 };
        },
    };
    const world = mainWorld({ codec: null, core });
    const status = () => world.documentElement.getAttribute('data-ytkit-feed-prefilter-status');

    world.channel.forge('data-ytkit-feed-prefilter-ids', JSON.stringify(['UCforgedforgedforged0000']));
    world.channel.forge('data-ytkit-feed-prefilter', 'on');
    assert.match(status(), /^off;/, 'the forged switch and list are not believed');
    world.context.JSON.parse('{"contents":{}}');
    assert.deepEqual(filtered, [], 'and nothing is filtered on their say-so');

    // The control: the same values, sealed by the isolated world, do apply.
    world.channel.publish('data-ytkit-feed-prefilter-ids', JSON.stringify(['UCrealrealrealrealreal00']));
    world.channel.publish('data-ytkit-feed-prefilter', 'on');
    assert.match(status(), /^on;/);
    world.context.JSON.parse('{"contents":{}}');
    assert.deepEqual(filtered, [['UCrealrealrealrealreal00']]);
});

test('the blocked-channel check asks the player, and a page script cannot ask for it', () => {
    const world = mainWorld();
    let response = {
        videoDetails: { videoId: 'firstVideo0', channelId: 'UCownerownerownerowner00', author: 'Owner' },
        microformat: { playerMicroformatRenderer: { ownerProfileUrl: 'http://www.youtube.com/@owner' } },
    };
    world.context.document.getElementById = (id) => (id === 'movie_player' ? { getPlayerResponse: () => response } : null);
    const reply = () => world.attributes.get('data-ytkit-watch-channel');

    world.documentElement.setAttribute('data-ytkit-watch-channel-want', 'firstVideo0:0');
    assert.equal(reply(), undefined, 'a forged ask is decor');

    world.channel.publish('data-ytkit-watch-channel-want', 'otherVideo0:0');
    assert.equal(reply(), undefined, 'the player is still on the other video');

    world.channel.publish('data-ytkit-watch-channel-want', 'firstVideo0:1');
    assert.deepEqual(JSON.parse(reply()), {
        id: 'firstVideo0',
        channelId: 'UCownerownerownerowner00',
        name: 'Owner',
        url: 'http://www.youtube.com/@owner',
    });

    world.attributes.delete('data-ytkit-watch-channel');
    world.channel.publish('data-ytkit-watch-channel-want', 'firstVideo0:1');
    assert.equal(reply(), undefined, 'the same ask is answered once');

    response = { videoDetails: { videoId: 'firstVideo0' } };
    world.channel.publish('data-ytkit-watch-channel-want', 'firstVideo0:2');
    assert.equal(reply(), undefined, 'a player with no channel yet says nothing');

    response = { videoDetails: { videoId: 'firstVideo0', channelId: 'UCownerownerownerowner00' } };
    world.channel.publish('data-ytkit-watch-channel-want', 'firstVideo0:3');
    assert.deepEqual(JSON.parse(reply()), { id: 'firstVideo0', channelId: 'UCownerownerownerowner00', name: '', url: '' });
});

test('the monetization pill asks the player whether this video declares a paid promotion', () => {
    const world = mainWorld();
    let response = { videoDetails: { videoId: 'paidVideo00' }, paidContentOverlay: { paidContentOverlayRenderer: {} } };
    world.context.document.getElementById = (id) => (id === 'movie_player' ? { getPlayerResponse: () => response } : null);
    const reply = () => JSON.parse(world.attributes.get('data-ytkit-paid-promotion') || 'null');

    world.documentElement.setAttribute('data-ytkit-paid-promotion-want', 'paidVideo00:0');
    assert.equal(reply(), null, 'a forged ask is decor');

    world.channel.publish('data-ytkit-paid-promotion-want', 'plainVideo0:0');
    assert.equal(reply(), null, 'the player is still on the other video');

    world.channel.publish('data-ytkit-paid-promotion-want', 'paidVideo00:1');
    assert.deepEqual(reply(), { id: 'paidVideo00', paid: true });

    response = { videoDetails: { videoId: 'plainVideo0' } };
    world.channel.publish('data-ytkit-paid-promotion-want', 'plainVideo0:1');
    assert.deepEqual(reply(), { id: 'plainVideo0', paid: false });
});

// A player that saves every choice for all videos, the way YouTube's does.
function qualityWorld(saved = null) {
    const tasks = new Map();
    const world = mainWorld({
        core: {
            createPlayerTaskManager: () => ({
                schedule(id, run) { tasks.set(id, run); run({ reason: 'attribute' }); },
                cancel: (id) => tasks.delete(id),
            }),
        },
    });
    const store = new Map(saved === null ? [] : [['yt-player-quality', saved]]);
    const player = {
        loaded: true,
        preferred: 'auto',
        getPreferredQuality() { return this.preferred; },
        setPlaybackQualityRange(quality) {
            if (!this.loaded) return;
            this.preferred = quality;
            store.set('yt-player-quality', `saved:${quality}`);
        },
        getAvailableQualityLevels: () => ['hd2160', 'hd720', 'tiny', 'auto'],
    };
    world.context.localStorage = {
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, value) => store.set(key, value),
        removeItem: (key) => store.delete(key),
    };
    world.context.document.getElementById = (id) => (id === 'movie_player' ? player : null);
    const target = (quality) => (quality
        ? world.channel.publish('data-ytkit-quality-target', quality)
        : world.channel.clear('data-ytkit-quality-target'));
    const playerEvent = (reason) => tasks.get('ytkit-main:contextQuality')({ reason });
    return { world, player, target, playerEvent, saved: () => store.get('yt-player-quality') ?? null };
}

test('a per-context quality leaves with its context and is never saved as the viewer\'s own', () => {
    const { player, target, saved } = qualityWorld('mine');
    target('tiny');
    assert.equal(player.preferred, 'tiny');
    assert.equal(saved(), 'mine', 'a hidden tab\'s 144p must not greet the next video');
    target('hd720');
    assert.equal(player.preferred, 'hd720');
    target(null);
    assert.equal(player.preferred, 'auto', 'back to what the player had before the first one');
    assert.equal(saved(), 'mine');
});

test('a per-context quality wins over Always Best Quality, which comes back after it', () => {
    const { world, player, target } = qualityWorld();
    world.channel.publish('data-ytkit-quality', 'on');
    assert.equal(player.preferred, 'hd2160');
    target('hd720');
    world.channel.clear('data-ytkit-quality');
    world.channel.publish('data-ytkit-quality', 'on');
    assert.equal(player.preferred, 'hd720', 'the best tier must not go back over the choice');
    target(null);
    assert.equal(player.preferred, 'hd2160');
});

test('a per-context quality the player ignored while loading is asked for again', () => {
    const { player, target, playerEvent } = qualityWorld();
    player.loaded = false;
    target('hd720');
    assert.equal(player.preferred, 'auto');
    player.loaded = true;
    playerEvent('canplay');
    assert.equal(player.preferred, 'hd720');
});
