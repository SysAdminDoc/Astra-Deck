'use strict';

// persistentQueue builds a pill, a panel and a row per entry, and every one of
// these tests used to be a regex over the feature's source. A source pin
// cannot tell a working renderer from a broken one, so the queue is driven for
// real here: mutate it, render it, click the buttons it produced.
//
// Every assertion is bait-verified against a mutation of the shipped source.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadFeature, fakeNode, fakeDocument, fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/text-metrics.js');

const ytkitSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');

function descendants(node) {
    const found = [];
    (function walk(current) {
        for (const child of current.children || []) {
            found.push(child);
            walk(child);
        }
    })(node);
    return found;
}

function byClass(node, className) {
    return descendants(node).filter((element) => element.classList?.contains?.(className));
}

function queueFixture({ items = [], claim, currentVideoId = 'abcdefghijk', flexyVideoId = null } = {}) {
    const store = new Map();
    if (items.length || claim) store.set('ytkit-queue', { v: 1, items, ...(claim ? { claim } : {}) });
    const toasts = [];
    const navigations = [];
    const listeners = new Map();
    const storageWatchers = [];
    const persistentButtons = new Map();
    const styles = [];
    const video = {
        listeners: new Map(),
        addEventListener(type, handler) { this.listeners.set(type, handler); },
        removeEventListener(type) { this.listeners.delete(type); },
        play() { this.played = (this.played || 0) + 1; return Promise.resolve(); }
    };

    // destroy() sweeps the buttons it injected into feed cards; the fixture has
    // to own one so the sweep can be observed.
    const cardButton = fakeNode({ tag: 'button', attributes: { class: 'ytkit-queue-btn' } });
    // Off the watch page (the miniplayer) the URL names no video, and the
    // hidden ytd-watch-flexy still carries the id of the one playing.
    const flexy = flexyVideoId ? fakeNode({ tag: 'ytd-watch-flexy', attributes: { 'video-id': flexyVideoId } }) : null;
    const doc = fakeDocument((selector) => {
        if (selector.includes('ytkit-queue-btn')) return [cardButton];
        if (selector === 'ytd-watch-flexy' && flexy) return [flexy];
        return [];
    });
    const created = [];
    const create = doc.createElement.bind(doc);
    doc.createElement = (tag) => {
        const node = create(tag);
        node.querySelectorAll = (selector) => descendants(node)
            .filter((child) => { try { return child.matches(selector); } catch { return false; } });
        node.querySelector = (selector) => node.querySelectorAll(selector)[0] || null;
        node.focus = () => {};
        // Recorded rather than swallowed: the import flow reaches the parser
        // only through a change handler bound this way.
        node.handlers = new Map();
        node.addEventListener = (type, handler) => node.handlers.set(type, handler);
        node.removeEventListener = (type) => node.handlers.delete(type);
        node.click = () => { node.clicked = (node.clicked || 0) + 1; };
        created.push(node);
        return node;
    };

    class StubFileReader {
        readAsText(file) { this.result = file.text; this.onload(); }
    }

    const rules = { navigate: new Set(), scopedMutation: new Set() };
    const appState = { settings: {} };
    const feature = loadFeature('persistentQueue', {
        document: doc,
        appState,
        addNavigateRule: (id) => rules.navigate.add(id),
        removeNavigateRule: (id) => rules.navigate.delete(id),
        addScopedMutationRule: (id) => rules.scopedMutation.add(id),
        removeScopedMutationRule: (id) => rules.scopedMutation.delete(id),
        location: { get href() { return ''; }, set href(value) { navigations.push(value); } },
        window: {
            addEventListener: (type, handler) => listeners.set(type, handler),
            removeEventListener: (type) => listeners.delete(type)
        },
        onStorageChanged: (watcher) => {
            storageWatchers.push(watcher);
            return () => { storageWatchers.splice(storageWatchers.indexOf(watcher), 1); };
        },
        storageReadJSON: (key, fallback) => (store.has(key) ? store.get(key) : fallback),
        storageWriteJSON: (key, value) => store.set(key, value),
        showToast: (message, _colour, options) => toasts.push({ message, options }),
        registerCornerStackElement: () => () => {},
        _refreshCornerStack: () => {},
        injectStyle: (css) => { styles.push(css); return fakeNode(); },
        getVideoId: (value) => {
            if (!value) return currentVideoId;
            try {
                const url = new URL(value, 'https://www.youtube.com');
                return url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).at(-1) || '';
            } catch { return ''; }
        },
        getMainVideoElement: () => video,
        registerPersistentButton: (id, parentSelector, checkSelector, injectFn) => {
            persistentButtons.set(id, { parentSelector, checkSelector, injectFn });
        },
        unregisterPersistentButton: (id) => persistentButtons.delete(id),
        FileReader: StubFileReader
    });
    return {
        feature, doc, store, toasts, navigations, listeners, storageWatchers, created, rules,
        appState, cardButton, persistentButtons, styles, video
    };
}

// A feature loaded in a vm sandbox returns arrays carrying the sandbox's
// Array prototype, which deepStrictEqual rejects on identity alone. Cross the
// boundary before comparing.
function pluck(items, key) {
    return Array.from(items, (item) => item[key]);
}

function entry(id, title = `Title ${id}`, channel = '') {
    return { id, title, channel, addedAt: 1 };
}

test('Watch Feed is ready on new installs and remains user-toggleable', () => {
    const schema = require('../../extension/core/settings-schema.js');
    const setting = schema.SETTINGS_SCHEMA.find((row) => row.key === 'persistentQueue');
    const defaults = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'default-settings.json'), 'utf8'));

    assert.equal(setting.defaultValue, true);
    assert.equal(setting.scope, 'global', 'the control spans feeds and watch pages');
    assert.equal(setting.destroyRequired, true, 'turning it off must remove every injected control');
    assert.equal(defaults.persistentQueue, true);
    assert.match(ytkitSource, /persistentQueue:\s*true/);
});

test('persistentQueue refuses a duplicate and caps the list it stores', () => {
    const { feature, store, toasts } = queueFixture();

    assert.equal(feature._add('aaaaaaaaaaa', 'First', 'Chan'), true);
    assert.equal(feature._add('aaaaaaaaaaa', 'First again', 'Chan'), false);
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa']);
    assert.match(toasts.at(-1).message, /Already in Watch Feed/);

    assert.equal(feature._MAX_ITEMS, 200, 'the cap is what _write slices to');
    const overfull = { v: 1, items: Array.from({ length: 205 }, (_v, i) => entry(String(i).padStart(11, 'x'))) };
    feature._write(overfull);
    assert.equal(store.get('ytkit-queue').items.length, 200, 'a stored queue is sliced to the cap');
});

test('persistentQueue renders the pill only while the queue has entries', () => {
    const { feature, doc } = queueFixture();

    feature._renderPill();
    assert.equal(doc.body.children.length, 0, 'an empty queue shows no pill');

    feature._add('aaaaaaaaaaa', 'First');
    assert.equal(doc.body.children.length, 1);
    assert.equal(doc.body.children[0].className, 'ytkit-queue-pill');
    assert.equal(doc.body.children[0].textContent, 'Watch Feed · 1');
    assert.equal(doc.body.children[0].getAttribute('aria-label'), 'Open Watch Feed (1 video)');

    feature._add('bbbbbbbbbbb', 'Second');
    assert.equal(doc.body.children.length, 1, 'the pill is updated, not duplicated');
    assert.equal(doc.body.children[0].textContent, 'Watch Feed · 2');
    assert.equal(doc.body.children[0].getAttribute('aria-label'), 'Open Watch Feed (2 videos)');

    feature._removeAt(0, 'aaaaaaaaaaa');
    feature._removeAt(0, 'bbbbbbbbbbb');
    assert.equal(doc.body.children.length, 0, 'emptying the queue takes the pill away');
    assert.equal(feature._pill, null);
});

test('persistentQueue renders a row per entry with its move and remove controls', () => {
    const { feature, doc } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha', 'Chan A'), entry('bbbbbbbbbbb', 'Beta'), entry('ccccccccccc', 'Gamma')]
    });

    feature._renderPill();
    feature._togglePanel();

    const panel = feature._panel;
    assert.equal(panel.getAttribute('role'), 'dialog');
    assert.equal(panel.getAttribute('aria-label'), 'Astra Watch Feed');

    const rows = byClass(panel, 'ytkit-queue-row');
    assert.equal(rows.length, 3);
    assert.deepEqual(pluck(byClass(panel, 'ytkit-queue-title'), 'textContent'), ['Alpha', 'Beta', 'Gamma']);
    assert.equal(byClass(panel, 'ytkit-queue-title')[0].href, 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
    assert.equal(byClass(panel, 'ytkit-queue-title')[0].title, 'Alpha by Chan A');
    assert.equal(byClass(panel, 'ytkit-queue-title')[1].title, 'Beta', 'no channel means no dangling separator');

    // The ends of the list cannot move further, and that has to show.
    const buttons = (row) => byClass(row, 'ytkit-queue-row-actions')[0].children;
    assert.equal(buttons(rows[0])[0].disabled, true, 'the first row cannot move up');
    assert.equal(buttons(rows[0])[1].disabled, false);
    assert.equal(buttons(rows[2])[1].disabled, true, 'the last row cannot move down');
    assert.equal(buttons(rows[1])[2].getAttribute('aria-label'), 'Remove from Watch Feed: Beta');
});

// A row's buttons close over the index they were rendered at, so the wiring has
// to carry the video id too. Proving that means clicking the button the
// renderer produced, not calling the mutator behind it: an earlier version of
// this test called the mutators directly and stayed green with the id argument
// removed from both call sites.
function rowButtons(panel, at) {
    const row = byClass(panel, 'ytkit-queue-row')[at];
    return byClass(row, 'ytkit-queue-row-actions')[0].children;
}

test('persistentQueue row actions follow the video they were rendered for, not the index', () => {
    const { feature, store } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta'), entry('ccccccccccc', 'Gamma')]
    });

    feature._renderPill();
    feature._togglePanel();

    // Another tab reorders the queue between render and click. The rendered
    // row for Gamma is still index 2, and a bare index would remove Alpha.
    const removeGamma = rowButtons(feature._panel, 2)[2];
    store.set('ytkit-queue', {
        v: 2,
        items: [entry('ccccccccccc', 'Gamma'), entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')],
        claim: { id: 'ccccccccccc', at: Date.now() }
    });
    removeGamma.handlers.get('click')();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'title'), ['Alpha', 'Beta']);
    assert.equal(store.get('ytkit-queue').claim, undefined,
        'removing a claimed item must release that playback claim');

    // Same for a move: the button rendered for Beta must move Beta, whatever
    // slid into its old position.
    const moveBetaUp = rowButtons(feature._panel, 1)[0];
    store.set('ytkit-queue', { v: 1, items: [entry('zzzzzzzzzzz', 'Zeta'), entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')] });
    moveBetaUp.handlers.get('click')();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'title'), ['Zeta', 'Beta', 'Alpha']);

    // An entry another tab already removed is a no-op, not a blind splice.
    feature._removeAt(1, 'not-in-queue');
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'title'), ['Zeta', 'Beta', 'Alpha']);

    // The panel follows every one of those writes.
    assert.deepEqual(pluck(byClass(feature._panel, 'ytkit-queue-title'), 'textContent'),
        ['Zeta', 'Beta', 'Alpha']);
});

test('persistentQueue consumes the finished item and auto-advances only when enabled', () => {
    const { feature, appState, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')],
        currentVideoId: 'aaaaaaaaaaa'
    });
    feature.init();

    assert.equal(typeof feature._endedHandler, 'function', 'the queue rides the video ended event');

    feature._endedHandler();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb'],
        'the item stays queued until its playback actually ends');
    assert.deepEqual(navigations, ['https://www.youtube.com/watch?v=bbbbbbbbbbb'],
        'the next queued item starts after the finished one is consumed');

    store.set('ytkit-queue', {
        v: 2,
        items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')]
    });
    navigations.length = 0;
    appState.settings.persistentQueueAutoAdvance = false;
    feature._endedHandler();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb'],
        'finishing a queued video still clears that watched entry');
    assert.deepEqual(navigations, [], 'auto-advance off must not navigate');
});

test('persistentQueue consumes a video that ends in the miniplayer instead of replaying it', () => {
    const { feature, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')],
        currentVideoId: null,
        flexyVideoId: 'aaaaaaaaaaa'
    });
    feature.init();

    feature._endedHandler();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb'],
        'the finished entry is found through the player, not the home page URL');
    assert.deepEqual(navigations, ['https://www.youtube.com/watch?v=bbbbbbbbbbb'],
        'auto-advance must start the next entry, never the video that just ended');
});

test('persistentQueue leaves the feed alone when an unknown video ends off the watch page', () => {
    const { feature, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha')],
        currentVideoId: null,
        flexyVideoId: 'not-an-id'
    });
    feature.init();

    feature._endedHandler();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa']);
    assert.deepEqual(navigations, ['https://www.youtube.com/watch?v=aaaaaaaaaaa'],
        'a video outside the feed ending still starts the feed, as on a watch page');
});

test('persistentQueue clears the last item without handing playback to YouTube autoplay', () => {
    const { feature, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha')],
        currentVideoId: 'aaaaaaaaaaa'
    });
    feature.init();

    feature._endedHandler();
    assert.deepEqual(Array.from(store.get('ytkit-queue').items), []);
    assert.deepEqual(navigations, [], 'an exhausted Watch Feed has nowhere to advance');
});

test('persistentQueue starts a normal pending feed without removing its first item early', () => {
    const { feature, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')],
        currentVideoId: 'notqueued01'
    });

    assert.equal(feature._playNext(), true);
    assert.deepEqual(navigations, ['https://www.youtube.com/watch?v=aaaaaaaaaaa']);
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa', 'bbbbbbbbbbb'],
        'navigation failure or tab close must not lose an unplayed item');
    assert.equal(store.get('ytkit-queue').claim.id, 'aaaaaaaaaaa');
});

test('persistentQueue leaves a freshly claimed head for the tab already starting it', () => {
    const claimedAt = Date.now();
    const { feature, store, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')],
        claim: { id: 'aaaaaaaaaaa', at: claimedAt }
    });

    assert.equal(feature._playNext(), false);

    assert.deepEqual(navigations, [], 'the entry another tab claimed must not play twice');
    assert.equal(store.get('ytkit-queue').claim.id, 'aaaaaaaaaaa');
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa', 'bbbbbbbbbbb'],
        'contention must not discard either video');
});

test('persistentQueue plays a head whose claim has expired', () => {
    const { feature, navigations } = queueFixture({
        items: [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')],
        // Older than _CLAIM_WINDOW_MS, so the tab that set it is gone.
        claim: { id: 'aaaaaaaaaaa', at: Date.now() - 60_000 }
    });

    feature._playNext();

    assert.deepEqual(navigations, ['https://www.youtube.com/watch?v=aaaaaaaaaaa'],
        'a stale claim must not wedge the queue');
});

test('persistentQueue injects a watch-page button that toggles the current video', () => {
    const { feature, store, persistentButtons } = queueFixture({ currentVideoId: 'aaaaaaaaaaa' });
    feature.init();

    const registration = persistentButtons.get('persistentQueueWatchFeed');
    assert.ok(registration, 'the Watch Feed action must register with the durable watch-page button system');

    const actions = fakeNode();
    registration.injectFn(actions);
    const button = actions.children[0];
    assert.equal(button.className, 'ytkit-watch-feed-btn');
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.equal(button.getAttribute('aria-label'), 'Add this video to Watch Feed');

    button.handlers.get('click')({ preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa']);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(button.getAttribute('aria-label'), 'Remove this video from Watch Feed');

    button.handlers.get('click')({ preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(Array.from(store.get('ytkit-queue').items), []);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
});

test('persistentQueue keeps the thumbnail action visible and follows recycled card data', () => {
    const store = new Map();
    const documentRef = fakeTreeDocument();
    const card = documentRef.createElement('yt-lockup-view-model');
    const thumbnail = documentRef.createElement('yt-thumbnail-view-model');
    const link = documentRef.createElement('a');
    link.className = 'yt-lockup-view-model__content-image';
    link.href = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
    const title = documentRef.createElement('span');
    title.id = 'video-title';
    title.textContent = 'Alpha';
    const channel = documentRef.createElement('ytd-channel-name');
    channel.textContent = 'Chan A';
    thumbnail.appendChild(link);
    card.append(thumbnail, title, channel);
    documentRef.body.appendChild(card);

    const styles = [];
    const feature = loadFeature('persistentQueue', {
        document: documentRef,
        location: { href: '' },
        window: { addEventListener() {}, removeEventListener() {} },
        onStorageChanged: () => () => {},
        storageReadJSON: (key, fallback) => store.get(key) || fallback,
        storageWriteJSON: (key, value) => store.set(key, value),
        showToast() {},
        injectStyle: (css) => { styles.push(css); return fakeNode(); },
        getVideoId: (value) => new URL(value, 'https://www.youtube.com').searchParams.get('v'),
        getMainVideoElement: () => null,
        registerCornerStackElement: () => () => {},
        _refreshCornerStack() {},
        registerPersistentButton() {},
        unregisterPersistentButton() {}
    });

    feature.init();
    feature._addButtons();
    let buttons = byClass(thumbnail, 'ytkit-queue-btn');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].dataset.videoId, 'aaaaaaaaaaa');
    assert.equal(buttons[0].getAttribute('aria-label'), 'Add Alpha to Watch Feed');
    assert.match(styles[0], /min-width:\s*40px/,
        'the desktop hit target must be substantially larger than the old 26px button');
    assert.doesNotMatch(styles[0], /\.ytkit-queue-btn\s*\{[^}]*opacity:\s*0[;\s]/,
        'the action must not disappear until hover');

    link.href = 'https://www.youtube.com/watch?v=bbbbbbbbbbb';
    title.textContent = 'Beta';
    feature._addButtons();
    buttons = byClass(thumbnail, 'ytkit-queue-btn');
    assert.equal(buttons.length, 1, 'a recycled card must reuse its action');
    assert.equal(buttons[0].dataset.videoId, 'bbbbbbbbbbb');
    assert.equal(buttons[0].getAttribute('aria-label'), 'Add Beta to Watch Feed');

    const click = buttons[0].listeners.get('click').values().next().value;
    click({ preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb'],
        'the click must use the card data that is visible now, not its first render');
    assert.equal(buttons[0].getAttribute('aria-pressed'), 'true');
});

function treeQueue(store, documentRef = fakeTreeDocument(), extra = {}) {
    const toasts = [];
    const feature = loadFeature('persistentQueue', {
        document: documentRef,
        YTKitCore: globalThis.YTKitCore,
        appState: { settings: {} },
        location: { href: '' },
        window: { addEventListener() {}, removeEventListener() {} },
        onStorageChanged: () => () => {},
        storageReadJSON: (key, fallback) => store.get(key) || fallback,
        storageWriteJSON: (key, value) => store.set(key, value),
        showToast: (message, _colour, options) => toasts.push({ message, options }),
        injectStyle: () => fakeNode(),
        getVideoId: (value) => (value ? new URL(value, 'https://www.youtube.com').searchParams.get('v') : null),
        getMainVideoElement: () => null,
        registerCornerStackElement: () => () => {},
        _refreshCornerStack() {},
        registerPersistentButton() {},
        unregisterPersistentButton() {},
        URL,
        ...extra
    });
    return { feature, documentRef, toasts };
}

function lockupCard(documentRef, href, titleText, tag = 'yt-lockup-view-model') {
    const card = documentRef.createElement(tag);
    const thumbnail = documentRef.createElement('yt-thumbnail-view-model');
    const link = documentRef.createElement('a');
    link.className = 'yt-lockup-view-model__content-image';
    link.href = href;
    const title = documentRef.createElement('span');
    title.id = 'video-title';
    title.textContent = titleText;
    thumbnail.appendChild(link);
    card.append(thumbnail, title);
    documentRef.body.appendChild(card);
    return { card, thumbnail, link, title };
}

test('persistentQueue offers no button on Mix or playlist cards, but keeps playlist rows', () => {
    const store = new Map();
    const { feature, documentRef } = treeQueue(store);
    const mix = lockupCard(documentRef, 'https://www.youtube.com/watch?v=aaaaaaaaaaa&list=RDaaaaaaaaaaa&start_radio=1', 'Mix - Some Artist');
    const playlist = lockupCard(documentRef, 'https://www.youtube.com/watch?v=bbbbbbbbbbb&list=PLxxxxxxxxxxxxxxxx', 'A playlist');
    const row = lockupCard(documentRef, 'https://www.youtube.com/watch?v=ccccccccccc&list=PLxxxxxxxxxxxxxxxx&index=2', 'Playlist entry', 'ytd-playlist-video-renderer');
    const plain = lockupCard(documentRef, 'https://www.youtube.com/watch?v=ddddddddddd', 'Plain video');

    feature._addButtons();
    assert.equal(byClass(mix.thumbnail, 'ytkit-queue-btn').length, 0, 'a Mix is not one video');
    assert.equal(byClass(playlist.thumbnail, 'ytkit-queue-btn').length, 0, 'a playlist card is not one video');
    assert.equal(byClass(row.thumbnail, 'ytkit-queue-btn').length, 1, 'a row of a playlist page is a single video');
    assert.equal(byClass(plain.thumbnail, 'ytkit-queue-btn').length, 1);

    // YouTube recycles the card: the plain video's slot now shows a Mix.
    plain.link.href = 'https://www.youtube.com/watch?v=eeeeeeeeeee&list=RDeeeeeeeeeee&start_radio=1';
    plain.title.textContent = 'Mix - Other Artist';
    feature._addButtons();
    assert.equal(byClass(plain.thumbnail, 'ytkit-queue-btn').length, 0,
        'the button from the recycled video must not stay on the Mix');
});

test('persistentQueue keeps the button on a plain video linked into a radio', () => {
    // Music watch pages link every sidebar video through list=RD...&start_radio=1.
    // Its running time says it's one video; a Mix shows none.
    const { feature, documentRef } = treeQueue(new Map());
    const video = lockupCard(documentRef, 'https://www.youtube.com/watch?v=fffffffffff&list=RDfffffffffff&start_radio=1', 'Eye of the Tiger');
    const badge = documentRef.createElement('yt-thumbnail-badge-view-model');
    badge.textContent = '4:05';
    video.thumbnail.appendChild(badge);
    const mix = lockupCard(documentRef, 'https://www.youtube.com/watch?v=ggggggggggg&list=RDggggggggggg&start_radio=1', 'Mix - Survivor');
    const mixBadge = documentRef.createElement('yt-thumbnail-badge-view-model');
    mixBadge.textContent = 'Mix';
    mix.thumbnail.appendChild(mixBadge);

    // A live stream has no running time either; its LIVE badge says it's one video.
    const live = lockupCard(documentRef, 'https://www.youtube.com/watch?v=hhhhhhhhhhh&list=RDhhhhhhhhhhh&start_radio=1', 'Live radio');
    const liveBadge = documentRef.createElement('badge-shape');
    liveBadge.className = 'ytBadgeShapeHost ytBadgeShapeThumbnailLive';
    liveBadge.textContent = 'LIVE';
    live.thumbnail.appendChild(liveBadge);

    feature._addButtons();
    assert.equal(byClass(video.thumbnail, 'ytkit-queue-btn').length, 1, 'a radio-linked video is still one video');
    assert.equal(byClass(mix.thumbnail, 'ytkit-queue-btn').length, 0);
    assert.equal(byClass(live.thumbnail, 'ytkit-queue-btn').length, 1, 'a radio-linked live stream is one video');
});

test('persistentQueue puts titles into labels as written, dollar signs included', () => {
    const store = new Map([['ytkit-queue', { v: 2, items: [entry('aaaaaaaaaaa', "Save $$ and $& now $'", 'Chan $1')] }]]);
    const { feature, documentRef } = treeQueue(store);
    feature._togglePanel();
    const row = byClass(documentRef.body, 'ytkit-queue-row')[0];
    const [, , remove] = byClass(row, 'ytkit-queue-row-actions')[0].children;
    assert.equal(remove.getAttribute('aria-label'), "Remove from Watch Feed: Save $$ and $& now $'");
    assert.equal(byClass(row, 'ytkit-queue-title')[0].title, "Save $$ and $& now $' by Chan $1",
        'the row tooltip comes from the catalogue template, filled literally');
});

test('persistentQueue keeps keyboard focus on the row controls after move and remove', () => {
    const store = new Map([['ytkit-queue', { v: 2, items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta'), entry('ccccccccccc', 'Gamma')] }]]);
    const { feature, documentRef } = treeQueue(store);
    feature._togglePanel();
    const buttonsOf = (id) => {
        const row = byClass(documentRef.body, 'ytkit-queue-row').find((node) => node.dataset.videoId === id);
        return Object.fromEntries(byClass(row, 'ytkit-queue-row-actions')[0].children.map((b) => [b.dataset.action, b]));
    };

    buttonsOf('aaaaaaaaaaa').down.focus();
    buttonsOf('aaaaaaaaaaa').down.listeners.get('click').values().next().value();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb', 'aaaaaaaaaaa', 'ccccccccccc']);
    assert.equal(documentRef.activeElement, buttonsOf('aaaaaaaaaaa').down,
        'focus follows the moved video to its new row');

    buttonsOf('aaaaaaaaaaa').remove.focus();
    buttonsOf('aaaaaaaaaaa').remove.listeners.get('click').values().next().value();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['bbbbbbbbbbb', 'ccccccccccc']);
    assert.equal(documentRef.activeElement, buttonsOf('ccccccccccc').remove,
        'after a remove, focus lands on the row that took its place');

    buttonsOf('ccccccccccc').remove.focus();
    buttonsOf('ccccccccccc').remove.listeners.get('click').values().next().value();
    assert.equal(documentRef.activeElement, buttonsOf('bbbbbbbbbbb').remove,
        'removing the last row moves focus up, not to <body>');
});

test('persistentQueue import reports only what fit under the cap', () => {
    const items = Array.from({ length: 199 }, (_, i) => entry(`v${String(i).padStart(10, '0')}`));
    const { feature, store, toasts, created } = queueFixture({ items });
    feature._importJson();
    const input = created.filter((node) => node.tagName === 'INPUT').at(-1);
    input.files = [{ text: JSON.stringify({ items: [
        { id: 'aaaaaaaaaaa', title: 'Fits' },
        { id: 'bbbbbbbbbbb', title: 'Over' },
        { id: 'ccccccccccc', title: 'Over too' },
        { id: items[0].id, title: 'Duplicate' }
    ] }) }];
    input.handlers.get('change')();
    assert.equal(store.get('ytkit-queue').items.length, 200);
    assert.equal(store.get('ytkit-queue').items.at(-1).id, 'aaaaaaaaaaa');
    assert.equal(toasts.at(-1).message,
        'Watch Feed import: 1 added, 1 already present, 2 left out because the feed holds 200');
    assert.equal(toasts.at(-1).options.tone, 'warning');
});

// The panel's Import is reachable only through the pill, and an empty feed has
// no pill. A new install or a cleared feed still has to be able to restore a
// backup, so the settings card carries Import too.
test('persistentQueue settings card offers Import while the feed is empty', () => {
    const { feature, doc, store, toasts, created } = queueFixture();
    feature._renderPill();
    assert.equal(doc.body.children.length, 0, 'empty feed: no pill, so no panel either');

    const custom = feature.render();
    const button = descendants(custom).find((node) => node.tagName === 'BUTTON');
    assert.ok(button, 'the card renders a real button, so Tab reaches it');
    assert.equal(button.type, 'button');
    assert.equal(button.textContent, 'Import');

    button.handlers.get('click')();
    const input = created.filter((node) => node.tagName === 'INPUT').at(-1);
    assert.equal(input?.type, 'file');
    assert.equal(input.clicked, 1, 'the card button opens the same picker as the panel');
    input.files = [{ text: JSON.stringify({ items: [{ id: 'aaaaaaaaaaa', title: 'Restored' }] }) }];
    input.handlers.get('change')();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa']);
    assert.match(toasts.at(-1).message, /1 added/);
    assert.equal(doc.body.children[0]?.className, 'ytkit-queue-pill', 'the restored feed gets its pill');
});

test('persistentQueue keeps an import made while it is off and shows no pill until it is on', () => {
    const { feature, doc, store, appState } = queueFixture();
    appState.settings.persistentQueue = false;
    feature._write({ v: 2, items: [entry('aaaaaaaaaaa', 'Restored')] });
    assert.equal(store.get('ytkit-queue').items.length, 1, 'the file is stored');
    assert.equal(doc.body.children.length, 0, 'a switched-off feature puts nothing on the page');

    appState.settings.persistentQueue = true;
    feature._renderPill();
    assert.equal(doc.body.children[0]?.textContent, 'Watch Feed · 1');
});

test('persistentQueue Clear offers Undo that restores the cleared entries first', () => {
    const store = new Map([['ytkit-queue', { v: 2, items: [entry('aaaaaaaaaaa', 'Alpha'), entry('bbbbbbbbbbb', 'Beta')] }]]);
    const { feature, documentRef, toasts } = treeQueue(store);
    feature._togglePanel();
    const clear = byClass(documentRef.body, 'ytkit-queue-actions')[0].children.find((b) => b.textContent === 'Clear');
    clear.listeners.get('click').values().next().value();
    assert.deepEqual(Array.from(store.get('ytkit-queue').items), []);
    assert.equal(toasts.at(-1).options.action.text, 'Undo');

    feature._add('ccccccccccc', 'Gamma', '');
    toasts.findLast((toast) => toast.options?.action).options.action.onClick();
    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'],
        'undo brings the cleared entries back and keeps what was queued since');
});

test('persistentQueue import keeps valid ids, reports duplicates, and survives a bad file', () => {
    const { feature, store, toasts, created } = queueFixture({ items: [entry('aaaaaaaaaaa', 'Alpha')] });

    const runImport = (text) => {
        feature._importJson();
        const input = created.filter((node) => node.tagName === 'INPUT').at(-1);
        assert.equal(input.type, 'file');
        assert.equal(input.clicked, 1, 'the picker must be opened');
        input.files = [{ text }];
        input.handlers.get('change')();
        return input;
    };

    runImport(JSON.stringify({
        items: [
            { id: 'aaaaaaaaaaa', title: 'Alpha again' },
            { id: 'short', title: 'Rejected' },
            { id: 'bbbbbbbbbbb', title: 'Beta', channel: 'Chan B' },
            { title: 'No id at all' }
        ]
    }));

    assert.deepEqual(pluck(store.get('ytkit-queue').items, 'id'), ['aaaaaaaaaaa', 'bbbbbbbbbbb'],
        'only 11-character ids are imported, and an existing id is not added twice');
    assert.equal(store.get('ytkit-queue').items[1].channel, 'Chan B');
    assert.match(toasts.at(-1).message, /1 added, 1 already present/);

    runImport('{ not json');
    assert.match(toasts.at(-1).message, /Import failed: not a valid Watch Feed JSON file/);
    assert.equal(store.get('ytkit-queue').items.length, 2, 'a bad file must not touch the stored queue');
});

test('persistentQueue re-renders when another tab edits the queue, and detaches on destroy', () => {
    const { feature, doc, store, listeners, storageWatchers, rules, cardButton, persistentButtons } = queueFixture({ items: [entry('aaaaaaaaaaa', 'Alpha')] });

    feature.init();
    const handler = storageWatchers[0];
    assert.equal(typeof handler, 'function', 'the pill must follow cross-tab storage changes');
    assert.equal(listeners.has('ytkit-storage-changed'), false, 'a window listener is one the page can call');

    assert.equal(doc.body.children.length, 1);
    assert.equal(doc.body.children[0].textContent, 'Watch Feed · 1');

    store.set('ytkit-queue', { v: 1, items: [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')] });
    handler({ changes: { 'other-key': 1 } });
    assert.equal(doc.body.children[0].textContent, 'Watch Feed · 1', 'an unrelated key must not re-render');

    handler({ changes: { 'ytkit-queue': 1 } });
    assert.equal(doc.body.children[0].textContent, 'Watch Feed · 2');

    feature.destroy();
    assert.equal(storageWatchers.length, 0, 'destroy detaches the storage listener');
    // A leaked navigate or mutation rule keeps re-rendering the pill after the
    // feature is switched off, and a leaked card button keeps offering to queue.
    assert.equal(rules.navigate.has('persistentQueue'), false, 'destroy releases the navigate rule');
    assert.equal(rules.scopedMutation.has('persistentQueue'), false, 'destroy releases the mutation rule');
    assert.equal(persistentButtons.has('persistentQueueWatchFeed'), false,
        'destroy unregisters the watch-page action');
    assert.equal(doc.body.children.length, 0, 'destroy takes the pill off the page');
    assert.equal(cardButton.removed, 1, 'destroy removes the buttons it injected into cards');
});

test('autoExitFullscreen treats a pending queue entry as up-next', () => {
    let items = [entry('aaaaaaaaaaa')];
    const feature = loadFeature('autoExitFullscreen', {
        appState: { settings: { persistentQueue: true, persistentQueueAutoAdvance: true } },
        storageReadJSON: () => ({ v: 2, items }),
        getVideoId: () => 'aaaaaaaaaaa',
        document: fakeDocument(() => null)
    });

    assert.equal(feature._hasUpNext(), false,
        'the currently playing final item is not another video waiting to start');

    items = [entry('aaaaaaaaaaa'), entry('bbbbbbbbbbb')];
    assert.equal(feature._hasUpNext(), true,
        'fullscreen stays engaged when a different Watch Feed item will start next');

    // Keep the storage coupling visible as well as exercised. A future rename
    // must move both features together rather than quietly reading two lists.
    const start = ytkitSource.indexOf("id: 'autoExitFullscreen'");
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /ytkit-queue/);
});
