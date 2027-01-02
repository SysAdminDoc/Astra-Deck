'use strict';

// Subscription Groups on the cards the 2026 Subscriptions feed renders
// (yt-lockup-view-model in ytd-rich-item-renderer slots), shaped like the
// signed-in capture of 2026-12-18:
//
// - NEW, STALE and STAGED went to #metadata-line / ytd-video-meta-block /
//   #meta, which a lockup card doesn't have, so they never showed.
// - YouTube keeps a visited Home page in the document, hidden, ahead of
//   Subscriptions. Document-wide queries met Home's grid first, so the sort,
//   the filters and the last-visit stamps worked on the hidden page.
// - A grid redraw refills the slots where they stand with YouTube's list in
//   document order. Default restamped only the changed slots, at the end of
//   the order, so after sort, redraw, Default the feed came back scrambled.
// - A handle was read only up to its first character outside plain ASCII, so
//   '@abc東京' was saved as '@abc' and '@東京' as nothing.

const test = require('node:test');
const assert = require('node:assert/strict');

const { selectorMatches } = require('../helpers/monolith');
require('../../extension/core/text-metrics.js');
const {
    createSubscriptionGroupsFeature,
    migrateGroupChannelIds,
    normalizeChannelHandle
} = require('../../extension/features/subscription-groups/index.js');

function datasetFor(attrs) {
    const toAttr = (key) => `data-${String(key).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    const has = (key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(attrs, toAttr(key));
    return new Proxy({}, {
        get: (_target, key) => (has(key) ? attrs[toAttr(key)] : undefined),
        set: (_target, key, value) => { attrs[toAttr(key)] = String(value); return true; },
        deleteProperty: (_target, key) => { delete attrs[toAttr(key)]; return true; },
        has: (_target, key) => has(key)
    });
}

class FakeClassList {
    constructor(owner) { this.owner = owner; }
    _list() { return String(this.owner.attrs.class || '').split(/\s+/).filter(Boolean); }
    contains(name) { return this._list().includes(name); }
    add(...names) {
        const list = this._list();
        names.forEach((name) => { if (!list.includes(name)) list.push(name); });
        this.owner.attrs.class = list.join(' ');
    }
    remove(...names) { this.owner.attrs.class = this._list().filter((name) => !names.includes(name)).join(' '); }
}

class FakeElement {
    constructor(tag, attrs = {}, text = '') {
        this.tag = String(tag).toLowerCase();
        this.tagName = this.tag.toUpperCase();
        this.attrs = { ...attrs };
        this.dataset = datasetFor(this.attrs);
        this.classList = new FakeClassList(this);
        this.children = [];
        this.parentElement = null;
        this.nodeType = this.tag === '#text' ? 3 : 1;
        this.style = {};
        this._text = text;
    }
    get className() { return this.attrs.class || ''; }
    set className(value) { this.attrs.class = String(value); }
    get id() { return this.attrs.id || ''; }
    get isConnected() { return true; }
    get ancestors() {
        const chain = [];
        for (let node = this.parentElement; node; node = node.parentElement) chain.unshift(node);
        return chain;
    }
    get textContent() { return this._text + this.children.map((child) => child.textContent).join(''); }
    set textContent(value) {
        this.children.slice().forEach((child) => child.remove());
        this._text = String(value);
    }
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    removeAttribute(name) { delete this.attrs[name]; }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }
    appendChild(child) {
        // A fragment hands over its children, the way the DOM's does.
        if (child.tag === '#fragment') {
            child.children.slice().forEach((node) => this.appendChild(node));
            return child;
        }
        child.remove();
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
    remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    insertBefore(child, reference) {
        child.remove();
        child.parentElement = this;
        const index = reference ? this.children.indexOf(reference) : -1;
        if (index > -1) this.children.splice(index, 0, child);
        else this.children.push(child);
        return child;
    }
    matches(selector) { return this.nodeType === 1 && selectorMatches(selector, this); }
    closest(selector) {
        for (let node = this; node; node = node.parentElement) {
            if (node.matches(selector)) return node;
        }
        return null;
    }
    querySelectorAll(selector) {
        // ':scope > x' lists (the sort's) are answered from the children.
        const scoped = String(selector).split(',').map((part) => /^\s*:scope\s*>\s*(.+)$/.exec(part));
        if (scoped.every(Boolean)) {
            const inner = scoped.map((match) => match[1]).join(',');
            return this.children.filter((child) => child.matches(inner));
        }
        const found = [];
        const walk = (node) => {
            for (const child of node.children) {
                if (child.matches(selector)) found.push(child);
                walk(child);
            }
        };
        walk(this);
        return found;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    append(...nodes) { nodes.forEach((node) => this.appendChild(typeof node === 'string' ? new FakeElement('#text', {}, node) : node)); }
    insertAdjacentElement(_position, node) {
        const siblings = this.parentElement.children;
        return this.parentElement.insertBefore(node, siblings[siblings.indexOf(this) + 1] || null);
    }
    contains(node) { return node === this || Boolean(node?.ancestors?.includes(this)); }
    focus() { document.activeElement = this; }
    addEventListener(type, listener) { (this.listeners ??= []).push([type, listener]); }
    /** Bubbles, like the page's own: true when somebody called preventDefault. */
    fire(type, init = {}) {
        let stopped = false;
        const event = { type, target: this, defaultPrevented: false, ...init };
        event.preventDefault = () => { event.defaultPrevented = true; };
        event.stopPropagation = () => { stopped = true; };
        for (let node = this; node && !stopped; node = node.parentElement) {
            (node.listeners || []).filter(([name]) => name === type).forEach(([, listener]) => listener(event));
        }
        return event.defaultPrevented;
    }
}

function el(tag, attrs = {}, ...children) {
    const node = new FakeElement(tag, attrs);
    children.forEach((child) => node.appendChild(typeof child === 'string' ? new FakeElement('#text', {}, child) : child));
    return node;
}

/**
 * A lockup as Subscriptions rendered it on 2026-12-18: one metadata row
 * holding the channel link, the views and the upload age, which is the row's
 * last part. `href` is the channel link as the page writes it.
 */
function lockup(videoId, { href = '/@sciencelab', duration = '10:00', age = '2 days ago' } = {}) {
    return el('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup' },
        el('div', { class: `ytLockupViewModelHost content-id-${videoId}` },
            el('a', { class: 'ytLockupViewModelContentImage', href: `/watch?v=${videoId}`, tabindex: '-1', 'aria-hidden': 'true' },
                el('yt-thumbnail-view-model', {},
                    el('yt-thumbnail-badge-view-model', {}, el('div', { class: 'ytBadgeShapeText' }, duration)))),
            el('div', { class: 'ytLockupViewModelMetadata' },
                el('yt-lockup-metadata-view-model', {},
                    el('h3', {}, el('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` },
                        el('span', {}, `Video ${videoId}`))),
                    el('div', { class: 'ytLockupMetadataViewModelMetadata' },
                        el('yt-content-metadata-view-model', {},
                            el('div', { class: 'ytContentMetadataViewModelMetadataRow ytContentMetadataViewModelMetadataRowWrap' },
                                el('span', { class: 'ytContentMetadataViewModelMetadataText' },
                                    el('a', { class: 'ytAttributedStringLink', href }, 'Channel')),
                                el('span', { class: 'ytContentMetadataViewModelMetadataText', 'aria-label': '346 views' }, '346 views'),
                                el('span', {
                                    class: 'ytContentMetadataViewModelMetadataText ytContentMetadataViewModelMetadataTextLastPart',
                                    'aria-label': age
                                }, age))))))));
}

function slot(videoId, options) {
    return el('ytd-rich-item-renderer', {}, lockup(videoId, options));
}

/** A redraw keeps the slot and puts another video's lockup in it. */
function refill(card, videoId, options) {
    card.children.slice().forEach((child) => child.remove());
    card.appendChild(lockup(videoId, options));
}

/**
 * Subscriptions in its browse page. Given `home` cards, the page after
 * Home -> Subscriptions: Home's browse page kept in the document ahead of
 * it, hidden. `layout: 'plain'` is a page with no browse pages.
 */
function setup({ settings = {}, home = [], layout = 'browse', toolbar = false, deps = {} } = {}) {
    const saved = new Map(['document', 'window'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    const html = el('html');
    const body = html.appendChild(el('body'));
    const grid = (parent) => parent.appendChild(el('ytd-rich-grid-renderer')).appendChild(el('div', { id: 'contents' }));
    let homeGrid = null;
    let subsGrid;
    if (layout === 'plain') {
        subsGrid = grid(body);
    } else {
        const manager = body.appendChild(el('ytd-app')).appendChild(el('ytd-page-manager'));
        if (home.length) {
            homeGrid = grid(manager.appendChild(el('ytd-browse', { 'page-subtype': 'home', hidden: '' })));
            home.forEach((card) => homeGrid.appendChild(card));
        }
        subsGrid = grid(manager.appendChild(el('ytd-browse', { 'page-subtype': 'subscriptions' })));
    }
    const define = (key, value) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    define('document', {
        body,
        activeElement: body,
        documentElement: html,
        createElement: (tag) => el(tag),
        createDocumentFragment: () => el('#fragment'),
        querySelector: (selector) => html.querySelector(selector),
        querySelectorAll: (selector) => html.querySelectorAll(selector)
    });
    define('window', { location: { pathname: '/feed/subscriptions' } });
    const appState = { settings: { ...settings } };
    const saves = [];
    const feature = createSubscriptionGroupsFeature({
        appState,
        settingsManager: { save: (value) => saves.push(JSON.parse(JSON.stringify(value))) },
        ...deps
    });
    if (!toolbar) feature._renderToolbar = () => {};
    const restore = () => {
        for (const [key, descriptor] of saved) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        }
    };
    return { feature, appState, saves, homeGrid, subsGrid, restore };
}

// The same letter in its two Unicode spellings, spelled out so the
// source shows which is which.
const E_ACUTE = String.fromCharCode(0xe9);
const DECOMPOSED_E = 'e' + String.fromCharCode(0x301);

const videoOf = (card) => /content-id-([\w-]{11})/.exec(card.querySelector('.ytLockupViewModelHost').className)[1];
const order = (container) => container.children.map(videoOf);
const lastRow = (card) => card.querySelector('.ytContentMetadataViewModelMetadataRow');
// A card scan finishes a tick later (the empty-group notice, the
// last-visit save); tests that start one wait for it.
const flush = () => new Promise((resolve) => setImmediate(resolve));
const badgeClasses = (row) => row.children.map((child) => child.className).filter((name) => name.startsWith('ytkit-sub-'));

test('NEW, STALE and STAGED land in a lockup card\'s metadata row, right after the upload age', () => {
    const { feature, subsGrid, restore } = setup({
        settings: {
            subscriptionShowNewSinceLastVisit: true,
            subscriptionUnsubscribeStagingData: {
                '@oldchannel': { stagedAt: Date.now(), undoUntil: Date.now() + 86400000 }
            }
        }
    });
    try {
        const fresh = subsGrid.appendChild(slot('AAAAAAAAAAA', { href: '/@sciencelab', age: '2 days ago' }));
        const old = subsGrid.appendChild(slot('BBBBBBBBBBB', { href: '/@oldchannel', age: '2 years ago' }));
        feature._applyNewSinceMarkers();
        feature._renderDeadChannelMarkers();

        const row = lastRow(fresh);
        assert.equal(row.children.at(-2).getAttribute('aria-label'), '2 days ago');
        assert.equal(row.children.at(-1).className, 'ytkit-sub-new-badge', 'NEW follows the upload age');
        assert.equal(row.children.at(-1).textContent, 'NEW');

        assert.deepEqual(badgeClasses(lastRow(old)),
            ['ytkit-sub-new-badge', 'ytkit-sub-dead-badge', 'ytkit-sub-staged-badge'],
            'a never-visited channel two years quiet and staged carries all three, in the row');
        assert.equal(old.classList.contains('ytkit-sub-staged-card'), true);

        feature._applyNewSinceMarkers();
        feature._renderDeadChannelMarkers();
        assert.deepEqual(badgeClasses(lastRow(old)),
            ['ytkit-sub-new-badge', 'ytkit-sub-dead-badge', 'ytkit-sub-staged-badge'], 'a rerun replaces, never stacks');
    } finally {
        restore();
    }
});

test('a lockup with its byline on a row of its own gets the badges on the age row', () => {
    const { feature, subsGrid, restore } = setup({ settings: { subscriptionShowNewSinceLastVisit: true } });
    try {
        const card = subsGrid.appendChild(slot('AAAAAAAAAAA'));
        // The 2026-08 shape: channel row, then views and age.
        const row = lastRow(card);
        const byline = row.parentElement.insertBefore(el('div', { class: 'ytContentMetadataViewModelMetadataRow' }, row.children[0]), row);
        feature._applyNewSinceMarkers();
        assert.deepEqual(badgeClasses(byline), []);
        assert.deepEqual(badgeClasses(row), ['ytkit-sub-new-badge']);
    } finally {
        restore();
    }
});

test('with Home kept hidden ahead of Subscriptions, everything acts on the Subscriptions grid only', async () => {
    const home = [slot('HHHHHHHHHH1', { href: '/@homechannel', duration: '9:00' }), slot('HHHHHHHHHH2', { href: '/@homechannel', duration: '1:00' })];
    const { feature, appState, homeGrid, subsGrid, restore } = setup({
        home,
        settings: {
            subscriptionShowNewSinceLastVisit: true,
            subscriptionGroupData: { science: { name: 'Science', channelIds: ['@sciencelab'], idFormat: 2 } }
        }
    });
    try {
        subsGrid.appendChild(slot('AAAAAAAAAAA', { href: '/@sciencelab', duration: '5:00' }));
        subsGrid.appendChild(slot('BBBBBBBBBBB', { href: '/@gamingzone', duration: '1:00' }));

        feature._applySort('duration-asc');
        assert.deepEqual(order(subsGrid), ['BBBBBBBBBBB', 'AAAAAAAAAAA'], 'the Subscriptions grid is the one sorted');
        assert.deepEqual(order(homeGrid), ['HHHHHHHHHH1', 'HHHHHHHHHH2'], 'Home keeps its order');
        assert.ok(homeGrid.children.every((card) => card.dataset.ytkitOrigIdx === undefined), 'and gets no order stamps');

        feature._activeGroupId = 'science';
        feature._applyGroupFilter();
        assert.deepEqual(subsGrid.children.map((card) => card.classList.contains('ytkit-sub-hidden-by-group')), [true, false]);
        assert.ok(homeGrid.children.every((card) => !card.classList.contains('ytkit-sub-hidden-by-group')));

        feature._applyNewSinceMarkers();
        assert.equal(homeGrid.querySelectorAll('.ytkit-sub-new-badge').length, 0);
        assert.equal(subsGrid.querySelectorAll('.ytkit-sub-new-badge').length, 2);

        feature._stampLastVisit();
        await flush();
        assert.deepEqual(Object.keys(appState.settings.subscriptionLastVisitData).sort(), ['@gamingzone', '@sciencelab'],
            'a visit to Subscriptions never stamps Home\'s channels as seen');
    } finally {
        await flush();
        restore();
    }
});

test('a group marked as one creator shows its name on its cards and in the digest, and keeps it through OPML', async () => {
    const { feature, appState, subsGrid, restore } = setup({
        settings: {
            subscriptionGroupData: {
                linus: { name: 'Linus', channelIds: ['@mainchannel', '@clipschannel'], idFormat: 2 },
                other: { name: 'Other', channelIds: ['@someoneelse'], idFormat: 2 }
            }
        },
        deps: { showToast: () => {} }
    });
    const creatorName = (card) => card.querySelector('a.ytAttributedStringLink').getAttribute('data-ytkit-creator-name');
    try {
        ['@mainchannel', '@clipschannel', '@someoneelse'].forEach((handle, index) => {
            subsGrid.appendChild(slot(`CCCCCCCCCC${index}`, { href: `/${handle}` }));
        });
        const cards = subsGrid.children;
        feature._activeGroupId = 'linus';
        feature._applyGroupFilter();
        assert.deepEqual(cards.map(creatorName), [null, null, null], 'an ordinary group keeps the channels\' names');

        feature._setGroupOneCreator('linus', true);
        assert.equal(appState.settings.subscriptionGroupData.linus.oneCreator, true);
        assert.deepEqual(cards.map(creatorName), ['Linus', 'Linus', null]);
        const digest = feature._buildGroupDigestEntries();
        assert.deepEqual(digest.map((entry) => [entry.groupId, entry.oneCreator]), [['linus', true], ['other', false]]);

        const opml = feature._buildGroupsOpml();
        assert.match(opml, /astra:id="linus"[^>]*astra:oneCreator="1"/);
        assert.doesNotMatch(opml, /astra:id="other"[^>]*astra:oneCreator/);
        assert.equal(feature._parseGroupsOpml(opml).groups.linus.oneCreator, true);

        feature._activeGroupId = 'other';
        feature._applyGroupFilter();
        assert.deepEqual(cards.map(creatorName), [null, null, null], 'another group clears the creator name');

        feature._activeGroupId = 'linus';
        feature._applyGroupFilter();
        feature._setGroupOneCreator('linus', false);
        assert.equal('oneCreator' in appState.settings.subscriptionGroupData.linus, false);
        assert.deepEqual(cards.map(creatorName), [null, null, null]);
    } finally {
        await flush();
        restore();
    }
});

test('a page with no browse pages still sorts its one grid', () => {
    const { feature, subsGrid, restore } = setup({ layout: 'plain' });
    try {
        subsGrid.appendChild(slot('AAAAAAAAAAA', { duration: '5:00' }));
        subsGrid.appendChild(slot('BBBBBBBBBBB', { duration: '1:00' }));
        feature._applySort('duration-asc');
        assert.deepEqual(order(subsGrid), ['BBBBBBBBBBB', 'AAAAAAAAAAA']);
    } finally {
        restore();
    }
});

// Four videos in YouTube's order, A to D, with durations that sort them
// B, D, C, A.
function sortedFeed() {
    const ctx = setup();
    const durations = { AAAAAAAAAAA: '5:00', BBBBBBBBBBB: '1:00', CCCCCCCCCCC: '3:00', DDDDDDDDDDD: '2:00' };
    for (const [id, duration] of Object.entries(durations)) ctx.subsGrid.appendChild(slot(id, { duration }));
    ctx.feature._applySort('duration-asc');
    assert.deepEqual(order(ctx.subsGrid), ['BBBBBBBBBBB', 'DDDDDDDDDDD', 'CCCCCCCCCCC', 'AAAAAAAAAAA']);
    return ctx;
}

for (const resorted of [false, true]) {
    test(`Default after a redraw puts back the order a fresh load shows${resorted ? ', sorted again in between' : ''}`, () => {
        const { feature, subsGrid, restore } = sortedFeed();
        try {
            // YouTube redraws (a refresh with the same list): every slot,
            // where it stands, gets the next video of its list. The third
            // slot happens to get the video it had.
            const list = ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'DDDDDDDDDDD'];
            subsGrid.children.forEach((card, index) => refill(card, list[index], {
                duration: { AAAAAAAAAAA: '5:00', BBBBBBBBBBB: '1:00', CCCCCCCCCCC: '3:00', DDDDDDDDDDD: '2:00' }[list[index]]
            }));
            if (resorted) feature._applySort('duration-asc');
            feature._applySort('default');
            assert.deepEqual(order(subsGrid), list);
        } finally {
            restore();
        }
    });
}

test('Default after a redraw with a new upload on top matches a fresh load', () => {
    const { feature, subsGrid, restore } = sortedFeed();
    try {
        const list = ['NNNNNNNNNNN', 'AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'DDDDDDDDDDD'];
        subsGrid.children.forEach((card, index) => refill(card, list[index]));
        subsGrid.appendChild(slot(list[4]));
        feature._applySort('default');
        assert.deepEqual(order(subsGrid), list);
    } finally {
        restore();
    }
});

test('cards a continuation adds after a sort go to the end of Default, not the top', () => {
    const { feature, subsGrid, restore } = sortedFeed();
    try {
        subsGrid.appendChild(slot('EEEEEEEEEEE'));
        subsGrid.appendChild(slot('FFFFFFFFFFF'));
        feature._applySort('default');
        assert.deepEqual(order(subsGrid),
            ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'DDDDDDDDDDD', 'EEEEEEEEEEE', 'FFFFFFFFFFF']);
    } finally {
        restore();
    }
});

test('a card read before its lockup filled in is not taken for a redraw', () => {
    const { feature, subsGrid, restore } = setup();
    try {
        subsGrid.appendChild(slot('AAAAAAAAAAA', { duration: '5:00' }));
        const late = subsGrid.appendChild(el('ytd-rich-item-renderer'));
        subsGrid.appendChild(slot('CCCCCCCCCCC', { duration: '1:00' }));
        feature._applySort('duration-asc');
        late.appendChild(lockup('BBBBBBBBBBB', { duration: '3:00' }));
        feature._applySort('duration-asc');
        feature._applySort('default');
        assert.deepEqual(order(subsGrid), ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC']);
    } finally {
        restore();
    }
});

test('a channel handle is read whole, in one spelling however the link writes it', () => {
    const { feature, restore } = setup();
    try {
        const idFor = (href) => feature._extractChannelIdFromCard(lockup('AAAAAAAAAAA', { href }));
        assert.equal(idFor('/@%E6%9D%B1%E4%BA%AC'), '@東京', 'percent-encoded, as a link carries it');
        assert.equal(idFor('/@東京'), '@東京', 'or as it reads');
        assert.equal(idFor('/@abc%E6%9D%B1%E4%BA%AC'), '@abc東京', 'not cut at the first non-ASCII character');
        assert.equal(idFor('/@Caf' + DECOMPOSED_E + 'TV'), '@Caf' + E_ACUTE + 'TV', 'one Unicode form (NFC)');
        assert.equal(idFor('/@Caf%C3%A9TV/videos'), '@Caf' + E_ACUTE + 'TV');
        assert.equal(idFor('https://www.youtube.com/@%E6%9D%B1%E4%BA%AC?si=x'), '@東京', 'from a full address too');
        assert.equal(idFor('/@SciLab.Daily_2-go'), '@SciLab.Daily_2-go', 'plain handles keep their case');
        assert.equal(idFor('/channel/UCabcdefghijklmnopqrstuv'), 'UCabcdefghijklmnopqrstuv');
        assert.equal(idFor('/@%E6%9D%B'), '@%E6%9D%B', 'a broken escape stays as written');
        assert.equal(normalizeChannelHandle('@two words'), '', 'nothing a handle can\'t hold');
    } finally {
        restore();
    }
});

test('the move to whole handles rewrites saved groups once and keeps everything in them', () => {
    const before = {
        mixed: {
            name: 'Mixed',
            color: '#22c55e',
            sortMode: 'duration-asc',
            channelIds: ['@abc', '@%E6%9D%B1%E4%BA%AC', '@東京', ' UCabcdefghijklmnopqrstuv ', '@Caf' + DECOMPOSED_E, '@bad/handle', 42, '']
        },
        channels: { name: 'Channels', channelIds: ['UCabcdefghijklmnopqrstuv'] },
        done: { name: 'Done', channelIds: ['@東京'], idFormat: 2 },
        junk: 'not a group'
    };
    const snapshot = JSON.parse(JSON.stringify(before));
    const after = migrateGroupChannelIds(before);
    assert.deepEqual(before, snapshot, 'the saved object is not changed in place');
    assert.deepEqual(after, {
        mixed: {
            name: 'Mixed',
            color: '#22c55e',
            sortMode: 'duration-asc',
            idFormat: 2,
            channelIds: ['@abc', '@東京', 'UCabcdefghijklmnopqrstuv', '@Caf' + E_ACUTE, '@bad/handle', 42, ''],
            handlePrefixes: true
        },
        channels: { name: 'Channels', channelIds: ['UCabcdefghijklmnopqrstuv'], idFormat: 2 },
        done: { name: 'Done', channelIds: ['@東京'], idFormat: 2 },
        junk: 'not a group'
    });
    assert.equal(migrateGroupChannelIds(after), null, 'a second run has nothing to do');
    assert.equal(migrateGroupChannelIds({}), null);
    assert.equal(migrateGroupChannelIds(null), null);
});

test('the feature runs the move on its saved groups once', () => {
    const { feature, appState, saves, restore } = setup({
        settings: { subscriptionGroupData: { g: { name: 'G', channelIds: ['@%E6%9D%B1%E4%BA%AC'] } } }
    });
    try {
        assert.equal(feature._migrateSavedChannelIds(), true);
        assert.deepEqual(appState.settings.subscriptionGroupData.g.channelIds, ['@東京']);
        assert.equal(saves.length, 1, 'saved');
        assert.equal(feature._migrateSavedChannelIds(), false);
        assert.equal(saves.length, 1, 'and not again');
    } finally {
        restore();
    }
});

test('a group saved with cut-short handles keeps showing those channels; a new group matches exactly', async () => {
    const { feature, subsGrid, restore } = setup({
        settings: {
            subscriptionGroupData: {
                old: { name: 'Old', channelIds: ['@abc', 'UCabcdefghijklmnopqrstuv'] },
                fresh: { name: 'Fresh', channelIds: ['@abc', '@東京'], idFormat: 2 }
            }
        }
    });
    try {
        feature._migrateSavedChannelIds();
        const mixed = subsGrid.appendChild(slot('AAAAAAAAAAA', { href: '/@abc%E6%9D%B1%E4%BA%AC' }));
        const plain = subsGrid.appendChild(slot('BBBBBBBBBBB', { href: '/@abc' }));
        const kanji = subsGrid.appendChild(slot('CCCCCCCCCCC', { href: '/@%E6%9D%B1%E4%BA%AC' }));
        const other = subsGrid.appendChild(slot('DDDDDDDDDDD', { href: '/@abcdef' }));
        const hidden = (card) => card.classList.contains('ytkit-sub-hidden-by-group');

        feature._activeGroupId = 'old';
        feature._applyGroupFilter();
        assert.deepEqual([mixed, plain, kanji, other].map(hidden), [false, false, true, true],
            '@abc saved before stands for @abc東京 as it did, and for nothing else');

        feature._activeGroupId = 'fresh';
        feature._applyGroupFilter();
        assert.deepEqual([mixed, plain, kanji, other].map(hidden), [true, false, false, true],
            'a handle saved whole matches only itself, and @東京 finally shows');
    } finally {
        await flush();
        restore();
    }
});

test('a visit stamped under a cut-short handle still counts', () => {
    const { feature, subsGrid, restore } = setup({
        settings: {
            subscriptionShowNewSinceLastVisit: true,
            subscriptionLastVisitData: { '@abc': Date.now() - 60 * 60 * 1000 }
        }
    });
    try {
        subsGrid.appendChild(slot('AAAAAAAAAAA', { href: '/@abc%E6%9D%B1%E4%BA%AC', age: '2 days ago' }));
        feature._applyNewSinceMarkers();
        assert.equal(subsGrid.querySelectorAll('.ytkit-sub-new-badge').length, 0, 'an old upload is not NEW after the update');
    } finally {
        restore();
    }
});

test('imports read whole handles, and an older backup keeps its cut-short ones matching', async () => {
    const { feature, appState, restore } = setup();
    try {
        const older = JSON.stringify({ groups: { a: { name: 'A', channelIds: ['@%E6%9D%B1%E4%BA%AC', '@abc'] } } });
        assert.equal(feature._importGroups(older).ok, true);
        assert.deepEqual(appState.settings.subscriptionGroupData.a.channelIds, ['@東京', '@abc']);
        assert.equal(appState.settings.subscriptionGroupData.a.idFormat, 2);
        assert.equal(appState.settings.subscriptionGroupData.a.handlePrefixes, true);

        const current = JSON.stringify({ groups: { b: { name: 'B', channelIds: ['@abc'], idFormat: 2 } } });
        feature._importGroups(current);
        assert.equal(appState.settings.subscriptionGroupData.b.handlePrefixes, undefined, 'a current file means what it says');

        assert.equal(feature._channelIdFromExport('https://www.youtube.com/@%E6%9D%B1%E4%BA%AC'), '@東京', 'NewPipe and Takeout links too');
        assert.equal(feature._channelIdFromExport('http://youtube.com/@abc東京'), '@abc東京');
    } finally {
        await flush();
        restore();
    }
});

test('OPML carries a non-ASCII handle and the cut-short marker through a round trip', () => {
    const { feature, restore } = setup();
    try {
        const opml = feature._buildGroupsOpml({
            a: { name: 'A', channelIds: ['@東京', '@abc'], idFormat: 2, handlePrefixes: true },
            b: { name: 'B', channelIds: ['@abc'], idFormat: 2 }
        });
        assert.match(opml, /htmlUrl="https:\/\/www\.youtube\.com\/@%E6%9D%B1%E4%BA%AC"/, 'the page address is encoded');
        const { groups } = feature._parseGroupsOpml(opml);
        assert.deepEqual(groups.a.channelIds, ['@東京', '@abc']);
        assert.equal(groups.a.handlePrefixes, true);
        assert.equal(groups.b.handlePrefixes, undefined);

        const older = opml.replace(/ astra:idFormat="2"/g, '').replace(/ astra:handlePrefixes="1"/g, '');
        assert.equal(feature._parseGroupsOpml(older).groups.b.handlePrefixes, true, 'an export from before the move');
    } finally {
        restore();
    }
});

// ── The toolbar and its panels, built for real ──

const DAY = 86400000;
const button = (root, label) => root.querySelectorAll('button')
    .find((node) => (node.getAttribute('aria-label') || node.textContent).includes(label) || node.textContent.includes(label));
const focusLabel = () => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent;

function openGroups(options = {}) {
    const page = setup({
        toolbar: true,
        ...options,
        settings: {
            subscriptionGroupData: {
                science: { name: 'Science', channelIds: ['@sciencelab', '@gamingzone'], idFormat: 2 },
                quiet: { name: 'Quiet', channelIds: ['@quietone'], idFormat: 2 }
            },
            subscriptionLastVisitData: { '@sciencelab': Date.now() - 10 * DAY, '@gamingzone': Date.now() - 10 * DAY, '@quietone': Date.now() - 10 * DAY },
            ...options.settings
        }
    });
    page.subsGrid.appendChild(slot('AAAAAAAAAAA', { href: '/@sciencelab', age: '2 days ago' }));
    page.subsGrid.appendChild(slot('BBBBBBBBBBB', { href: '/@gamingzone', age: '2 days ago' }));
    page.subsGrid.appendChild(slot('CCCCCCCCCCC', { href: '/@quietone', age: '3 years ago' }));
    page.feature._sessionLastVisit = page.feature._readLastVisit();
    page.feature._renderToolbar();
    return page;
}

test('Health still counts the new videos after the visit is stamped, and marking them read leaves Digest closed', async () => {
    const { feature, restore } = openGroups();
    try {
        feature._stampLastVisit();
        await flush();
        feature._toggleHealthPanel();
        assert.match(feature._healthPanel.textContent, /2 new videos/, 'the stamp only counts from the next visit on');

        button(feature._healthPanel, 'Mark all read').fire('click');
        assert.equal(feature._digestPanel, null, 'the button is in Health, so Health is what updates');
        assert.match(feature._healthPanel.textContent, /0 new videos/);
    } finally {
        await flush();
        restore();
    }
});

test('Digest counts the channels it shows, and one of something reads as one', async () => {
    const { feature, restore } = openGroups();
    try {
        feature._toggleDigestPanel();
        const rows = () => feature._digestPanel.querySelectorAll('.ytkit-sub-digest-row').map((row) => row.textContent);
        assert.match(rows()[1], /Science2 new2 shown \/ 2 channels/);
        assert.match(rows()[2], /Quiet0 new1 shown \/ 1 channelM/);

        button(feature._digestPanel, 'Mark Science digest as read').fire('click');
        assert.match(rows()[1], /Science0 new2 shown \/ 2 channels/, 'read channels are still on the page');
    } finally {
        await flush();
        restore();
    }
});

for (const [name, action, slotName, open] of [
    ['Health', 'health', '_healthPanel', (feature) => feature._toggleHealthPanel()],
    ['Digest', 'digest', '_digestPanel', (feature) => feature._toggleDigestPanel()],
    ['Edit Channels', 'edit-channels', '_membersPanel', (feature) => feature._toggleMembersPanel('science')]
]) {
    test(`Escape closes ${name} from inside it or from its button, and the button says which it is`, async () => {
        const { feature, restore } = openGroups();
        try {
            feature._activeGroupId = 'science';
            feature._renderToolbar();
            const opener = () => feature._toolbar.querySelector(`button[data-action="${action}"]`);
            assert.equal(opener().getAttribute('aria-expanded'), 'false');
            for (const from of [() => feature[slotName].querySelector('button'), opener]) {
                opener().focus();
                open(feature);
                assert.equal(opener().getAttribute('aria-expanded'), 'true');
                from().focus();
                assert.equal(document.activeElement.fire('keydown', { key: 'Escape' }), true);
                assert.equal(feature[slotName], null);
                assert.equal(document.activeElement, opener(), 'focus goes back to what opened it');
                assert.equal(opener().getAttribute('aria-expanded'), 'false');
            }
            assert.equal(opener().fire('keydown', { key: 'Escape' }), false, 'with nothing open, Escape stays YouTube\'s');
        } finally {
            await flush();
            restore();
        }
    });
}

test('rebuilding the toolbar or a panel keeps keyboard focus on the control that was pressed', async () => {
    const { feature, restore } = openGroups();
    const press = (node) => { node.focus(); node.fire('click'); };
    try {
        press(button(feature._toolbar, 'Science. 2 channels'));
        assert.ok(feature._toolbar.contains(document.activeElement));
        assert.match(focusLabel(), /^Science\./);
        press(button(feature._toolbar, 'Show all subscriptions'));
        await flush();

        feature._toggleHealthPanel();
        press(feature._healthPanel.querySelector('.ytkit-sub-health-row').querySelector('button'));
        assert.ok(feature._healthPanel.contains(document.activeElement), 'staging a channel redraws the bar and the panel');

        feature._closeHealthPanel();
        press(button(feature._toolbar, 'Science. 2 channels'));
        feature._toggleMembersPanel('science');
        press(button(feature._membersPanel, 'Close the channel membership editor'));
        assert.equal(document.activeElement, feature._toolbar.querySelector('button[data-action="edit-channels"]'));
    } finally {
        await flush();
        restore();
    }
});

test('a channel checked off the group shows on its chip before the editor closes', async () => {
    const { feature, restore } = openGroups();
    try {
        feature._toggleMembersPanel('science');
        feature._setGroupMembership('science', '@gamingzone', false);
        assert.ok(feature._membersPanel, 'the editor stays open');
        const chip = feature._toolbar.querySelectorAll('.ytkit-sub-group-chip').find((node) => node.dataset.groupId === 'science');
        assert.equal(chip.textContent, 'Science (1)');
        assert.equal(chip.getAttribute('aria-label'), 'Science. 1 channel');
    } finally {
        await flush();
        restore();
    }
});

test('the undo on a staging toast is in the reader\'s language', async () => {
    const toasts = [];
    const { feature, restore } = openGroups({
        deps: { showToast: (...args) => toasts.push(args), t: (key, fallback) => (key === 'toastActionUndo' ? 'Annuler' : fallback) }
    });
    try {
        feature._stageDeadChannelUnsubscribes();
        const [text, , options] = toasts.at(-1);
        assert.equal(text, 'Staged 1 stale channel for unsubscribe review');
        assert.equal(options.action.text, 'Annuler');
    } finally {
        await flush();
        restore();
    }
});
