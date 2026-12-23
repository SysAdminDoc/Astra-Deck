'use strict';

// Hide Subscribed Channels on Home. ytkit-main.js reads the channels from the
// data behind YouTube's sidebar, features/followed-channels keeps the list, and
// Video Hider asks it about each card.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { FakeElement, lockup } = require('../helpers/feed-dom');
const { installBridgeChannel } = require('../helpers/main-bridge');
const { loadDeclarations } = require('../helpers/monolith');

require('../../extension/core/text-metrics.js');
require('../../extension/core/date-time.js');
const { createFollowedChannelsFeature } = require('../../extension/features/followed-channels/index.js');
const { createHideVideosFromHomeFeature } = require('../../extension/features/video-hider/index.js');
const { parseLockupChannels } = require('../../extension/core/feed-prefilter.js');

const read = (relative) => fs.readFileSync(path.join(__dirname, '..', '..', relative), 'utf8');
const mainSource = read('extension/ytkit-main.js');
const guardSource = read('extension/core/injection-guard.js');
const captured = read('tests/fixtures/sidebar-menus-2026-12.json');
const { getBlockedChannelIdentityKeys, normalizeBlockedChannelRecord } = loadDeclarations([
    'isPlainObject', 'isYouTubeHostname', 'YOUTUBE_CHANNEL_ID_PATTERN', 'YOUTUBE_CHANNEL_HANDLE_PATTERN',
    'normalizeChannelUrlCandidate', 'decodeChannelPathSegment', 'getChannelIdentityFromValue',
    'normalizeBlockedChannelRecord', 'getBlockedChannelIdentityKeys'
], { URL });

const KEY = 'ytkit-followed-channels';
const SWITCH = 'data-ytkit-followed';
const LIST = 'data-ytkit-followed-list';
const ID = (n) => `UC${String(n).padStart(22, '0')}`;

// --- The page-world half -------------------------------------------------

/** One captured sidebar section, with the handle the live rows also carry. */
function sidebarData() {
    const { items } = JSON.parse(captured);
    const visit = (value) => {
        if (!value || typeof value !== 'object') return;
        const own = value.entryData?.guideEntryData?.guideEntryId;
        if (/^UC/.test(own || '')) value.navigationEndpoint.browseEndpoint.canonicalBaseUrl = `/@number${Number(own.slice(2))}`;
        Object.values(value).forEach(visit);
    };
    visit(items);
    return { items };
}
const MENU = 'guideCollapsibleSectionEntryRenderer';
const subscriptions = (data) => data.items.find((item) => item[MENU]?.handlerDatas)[MENU].sectionItems;
const row = (n) => ({ guideEntryRenderer: {
    navigationEndpoint: { browseEndpoint: { browseId: ID(n), canonicalBaseUrl: `/@number${n}` } },
    entryData: { guideEntryData: { guideEntryId: ID(n) } }
} });
const guideOf = (...sections) => ({ items: sections.map((data) => ({ guideSectionRenderer: data })) });

function page() {
    const state = { sections: [], manager: null };
    const attributes = new Map();
    const observers = [];
    const timers = [];
    const lists = [];
    const notify = (name) => observers.forEach((callback) => callback([{ type: 'attributes', attributeName: name }]));
    const documentElement = {
        lang: 'en',
        getAttribute: (name) => (attributes.has(name) ? attributes.get(name) : null),
        setAttribute(name, value) {
            if (name === LIST) lists.push(JSON.parse(value));
            attributes.set(name, String(value));
            notify(name);
        },
        removeAttribute(name) { attributes.delete(name); notify(name); },
        classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }
    };
    const tasks = new Map();
    const core = {
        playerTaskManager: {
            schedule(id, callback) { tasks.set(id, callback); },
            cancel(id) { tasks.delete(id); },
            notify() {}, bumpRoute() {}
        }
    };
    const channel = installBridgeChannel(documentElement, core, {});
    const document = {
        documentElement,
        addEventListener() {}, removeEventListener() {},
        createElement: () => ({ style: {}, setAttribute() {}, remove() {}, appendChild() {} }),
        getElementById: () => null,
        querySelector: (selector) => (selector === 'yt-guide-manager' ? state.manager : null),
        querySelectorAll: (selector) => (selector === 'ytd-guide-section-renderer' ? state.sections : [])
    };
    const context = {
        console, document, YTKitCore: core, URL, Intl,
        location: new URL('https://www.youtube.com/'),
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        performance: { now: () => 0 },
        MutationObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() { if (!observers.includes(this.callback)) observers.push(this.callback); }
            disconnect() {}
        },
        addEventListener() {}, removeEventListener() {},
        setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
        requestAnimationFrame: () => 0, cancelAnimationFrame() {},
        fetch: async () => ({}), XMLHttpRequest: class {}, Request: class {}, Response: class {}
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(guardSource, context, { filename: 'injection-guard.js' });
    vm.runInContext(mainSource, context, { filename: 'ytkit-main.js' });
    let looks = 0;
    return {
        state, lists,
        look() { channel.publish(SWITCH, `on:${++looks}`); },
        off() { channel.clear(SWITCH); },
        /** What the task manager does a moment later. */
        retry: () => tasks.get('sidebar:followed-channels')?.(),
        waiting: () => tasks.has('sidebar:followed-channels')
    };
}

test('the list comes from the drawn sidebar, "Show more" rows included, and only while the switch is on', () => {
    const live = page();
    live.state.sections = [{ data: sidebarData() }];
    assert.deepEqual(live.lists, []);
    live.look();
    assert.deepEqual(live.lists, [[1, 2, 3, 4, 5].map((n) => [ID(n), `/@number${n}`])]);
    live.look();
    assert.equal(live.lists.length, 1, 'the same list is not sent twice');
});

test('subscribing and unsubscribing, which edit the sidebar in place, send a new list', () => {
    const live = page();
    const data = sidebarData();
    live.state.sections = [{ data }];
    // The one that fetched the list keeps the old copy once Classic Sidebar
    // has given the section its own.
    live.state.manager = { data: guideOf(sidebarData()) };
    live.look();
    subscriptions(data).unshift(row(9));
    live.look();
    assert.deepEqual(live.lists[1].map(([id]) => id), [9, 1, 2, 3, 4, 5].map(ID));
    subscriptions(data).splice(0, 2);
    live.look();
    assert.deepEqual(live.lists[2].map(([id]) => id), [2, 3, 4, 5].map(ID));
});

test('a narrow window has no sidebar rows, so the list comes from what YouTube fetched, once it has', () => {
    const live = page();
    live.look();
    assert.equal(live.waiting(), true, 'nothing there yet');
    live.state.manager = { polymerController: {} };
    assert.equal(live.retry(), false);
    live.state.manager.polymerController.data = guideOf({ items: [{ guideEntryRenderer: {} }] }, sidebarData());
    assert.equal(live.retry(), true);
    assert.deepEqual(live.lists.map((list) => list.length), [5]);
});

test('signed out there is a sidebar without subscriptions, and the list is empty', () => {
    const live = page();
    const { items } = sidebarData();
    live.state.manager = { data: guideOf({ items: items.filter((item) => !item[MENU]?.handlerDatas) }) };
    live.look();
    assert.deepEqual(live.lists, [[]]);
});

test('switched off it stops looking, and switched on again it answers again', () => {
    const live = page();
    live.look();
    live.off();
    assert.equal(live.waiting(), false);
    live.state.sections = [{ data: sidebarData() }];
    live.look();
    live.off();
    live.look();
    assert.equal(live.lists.length, 2);
});

// --- The list and the verdict --------------------------------------------

const CARDS = {
    byHandle: { id: '@Number1', handle: '@Number1', name: 'One' },
    byId: { id: ID(2), channelId: ID(2), name: 'Two' },
    other: { id: '@somebodyelse', handle: '@somebodyelse', name: 'Three' }
};

function build({ stored, settings = {}, pathname = '/', hider = null } = {}) {
    const attributes = new Map();
    const observers = new Set();
    const saved = { document: globalThis.document, MutationObserver: globalThis.MutationObserver };
    const root = {
        getAttribute: (name) => attributes.get(name) ?? null,
        setAttribute(name, value) { attributes.set(name, value); if (name === LIST) observers.forEach((callback) => callback()); },
        removeAttribute(name) { if (attributes.delete(name) && name === LIST) observers.forEach((callback) => callback()); }
    };
    globalThis.document = { documentElement: root };
    globalThis.MutationObserver = class {
        constructor(callback) { this.callback = callback; }
        observe() { observers.add(this.callback); }
        disconnect() { observers.delete(this.callback); }
    };
    const env = {
        path: pathname, stored, writes: 0, refilters: 0, switches: [], rules: new Map(),
        settings: { hideVideosSubscribedOnHome: true, ...settings },
        root,
        verdict: (...cards) => globalThis.YTKitFeatures.followedChannels.current.hides(cards),
        restore() { Object.assign(globalThis, saved); }
    };
    env.feature = createFollowedChannelsFeature({
        appState: env,
        storageReadJSON: (key, fallback) => { assert.equal(key, KEY); return env.stored ?? fallback; },
        storageWriteJSON: (_key, value) => { env.stored = value; env.writes += 1; },
        getFeatureById: () => hider || { _refilterSoon: () => { env.refilters += 1; } },
        addNavigateRule: (id, fn) => { env.rules.set(`navigate:${id}`, fn); fn(); },
        removeNavigateRule: (id) => env.rules.delete(`navigate:${id}`),
        addScopedMutationRule: (id, _selector, fn) => { env.rules.set(`rows:${id}`, fn); fn(); },
        removeScopedMutationRule: (id) => env.rules.delete(`rows:${id}`),
        publishBridgeAttribute: (name, value) => env.switches.push([name, value]),
        clearBridgeAttribute: (name) => env.switches.push([name, null]),
        getChannelIdentityKeys: getBlockedChannelIdentityKeys,
        getPath: () => env.path
    });
    env.feature.init();
    return env;
}

test('a subscribed channel is off Home by its handle or its id, and stays everywhere else', () => {
    const env = build({ stored: [[ID(1), '/@number1'], [ID(2), '']] });
    try {
        assert.equal(env.verdict(CARDS.byHandle), true, 'kept from the last visit, so the first cards are judged too');
        assert.equal(env.verdict(CARDS.byId), true);
        assert.equal(env.verdict(CARDS.other), false);
        assert.equal(env.verdict(CARDS.other, CARDS.byId), true, 'a video two channels share');
        assert.equal(env.verdict(), false, 'a card that names no channel stays');
        for (const elsewhere of ['/watch', '/results', '/feed/subscriptions', '/@number1/videos']) {
            env.path = elsewhere;
            assert.equal(env.verdict(CARDS.byHandle), false, elsewhere);
        }
    } finally { env.restore(); }
});

test('a handle in another script matches however YouTube spells the address', () => {
    const env = build({ stored: [[ID(1), '/@%E6%97%A5%E6%9C%AC%E8%AA%9E']] });
    try {
        const card = normalizeBlockedChannelRecord({ id: 'https://www.youtube.com/@日本語', url: 'https://www.youtube.com/@日本語' });
        assert.equal(env.verdict(card), true);
    } finally { env.restore(); }
});

test('a new list is stored, taken off the page and used at once; the same one changes nothing', () => {
    const env = build();
    try {
        assert.equal(env.verdict(CARDS.byHandle), false);
        const before = env.refilters;
        env.root.setAttribute(LIST, JSON.stringify([[ID(1), '/@number1']]));
        assert.equal(env.root.getAttribute(LIST), null);
        assert.equal(env.refilters, before + 1);
        assert.equal(env.verdict(CARDS.byHandle), true);
        env.root.setAttribute(LIST, JSON.stringify([[ID(1), '/@number1']]));
        assert.equal(env.writes, 1);
        assert.equal(env.refilters, before + 1);

        env.root.setAttribute(LIST, '[]');
        assert.equal(env.verdict(CARDS.byHandle), false, 'signed out, or unsubscribed from all of them');
    } finally { env.restore(); }
});

test('what is not a channel list is dropped, and the last good list stays', () => {
    const env = build({ stored: [[ID(1), '/@number1']] });
    try {
        env.root.setAttribute(LIST, '{oops');
        assert.equal(env.writes, 0);
        env.root.setAttribute(LIST, JSON.stringify([[ID(2), 'javascript:alert(1)'], ['nope', '/@x'], 7, [ID(3), 9]]));
        assert.deepEqual(env.stored, [[ID(2), ''], [ID(3), '']]);
    } finally { env.restore(); }
});

test('switching off drops the list and shows the feed again; a restart keeps it', () => {
    const env = build({ stored: [[ID(1), '/@number1']] });
    try {
        env.feature.destroy();
        assert.equal(env.stored.length, 1, 'a restart with the switch on');
        env.feature.init();
        env.settings.hideVideosSubscribedOnHome = false;
        const before = env.refilters;
        env.feature.destroy();
        assert.deepEqual(env.stored, []);
        assert.equal(globalThis.YTKitFeatures.followedChannels.current, null);
        assert.equal(env.refilters, before + 1);
        assert.deepEqual(env.switches.at(-1), [SWITCH, null]);
        assert.equal(env.rules.size, 0);
        env.root.setAttribute(LIST, JSON.stringify([[ID(1), '/@number1']]));
        assert.deepEqual(env.stored, [], 'a late answer is not kept');
    } finally { env.restore(); }
});

test('switched off while no YouTube tab was open, the next visit drops the list', () => {
    const run = (on) => {
        let stored = [[ID(1), '/@number1']];
        loadDeclarations(['dropUnusedFollowedChannels'], {
            appState: { settings: { hideVideosSubscribedOnHome: on } },
            storageReadJSON: () => stored,
            storageWriteJSON: (_key, value) => { stored = value; }
        }).dropUnusedFollowedChannels();
        return stored.length;
    };
    assert.equal(run(false), 0);
    assert.equal(run(true), 1);
});

// --- Video Hider ---------------------------------------------------------

test('Video Hider hides the card on Home, names the rule, and keeps one the viewer allowed', () => {
    const saved = { window: globalThis.window, HTMLElement: globalThis.HTMLElement, HTMLButtonElement: globalThis.HTMLButtonElement };
    const env = build({ stored: [[ID(1), '/@number1'], [ID(2), '/@number2']] });
    const published = [];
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
        const hider = createHideVideosFromHomeFeature({
            appState: { settings: { hideVideosFromHome: true, hideVideosSubscribedOnHome: true } },
            getCurrentPath: () => '/',
            normalizeBlockedChannelRecord,
            getBlockedChannelIdentityKeys,
            parseLockupChannels,
            publishBridgeAttribute: (name, value) => published.push([name, value])
        });
        const card = (videoId, href, tag) => {
            const item = root.appendChild(new FakeElement('ytd-rich-item-renderer'));
            const host = item.appendChild(lockup(videoId));
            if (href) host.appendChild(new FakeElement('a', { href })).textContent = 'Somebody';
            if (tag) host.setAttribute('data-ytkit-lockup-channels', `${videoId};${tag}`);
            hider._processVideoElement(item);
            return item;
        };
        const hidden = (item) => item.classList.contains('ytkit-video-hidden');

        const mine = card('AAAAAAAAAAA', '/@Number1');
        assert.equal(hidden(mine), true);
        assert.equal(mine.dataset.ytkitFilterReason, 'subscribed');
        assert.match(hider._filterReasonLabel('subscribed'), /keeps your subscribed channels off Home/);
        assert.equal(hidden(card('BBBBBBBBBBB', '/@somebodyelse')), false);
        // A card several channels share links none of them, so the page-world
        // tags have to be on for this switch as well.
        assert.equal(hidden(card('CCCCCCCCCCC', '', `${ID(7)};${ID(2)}@number2`)), true);
        hider._syncLockupChannelTags();
        assert.deepEqual(published, [['data-ytkit-lockup-channels-on', 'on']]);

        hider._isVideoAllowed = (id) => id === 'AAAAAAAAAAA';
        hider._processVideoElement(mine);
        assert.equal(hidden(mine), false);
    } finally {
        env.restore();
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
        }
    }
});
