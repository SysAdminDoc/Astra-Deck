'use strict';

// YouTube keeps a feed slot's ytd-rich-item-renderer when it redraws the grid
// (a chip switch on Home, a re-sort, back/forward) and swaps a new lockup in
// under it, with no navigation. DeArrow's pass only takes cards without a
// processed flag, so the slot kept the flag and the old video's id, the new
// lockup was skipped as a nested card, and the new video showed its own
// clickbait title and cover. These tests drive the feature's own observer.

const test = require('node:test');
const assert = require('node:assert/strict');

const { selectorMatches } = require('../helpers/monolith');
const { createDeArrowFeature } = require('../../extension/features/dearrow');

// The fake reads `:not(.class)`, which the shared matcher doesn't parse and
// DeArrow's title selector relies on.
function matchesSelector(selector, node) {
    return String(selector).split(',').some((part) => {
        const excluded = [];
        const bare = part.replace(/:not\(\.([\w-]+)\)/g, (_match, name) => {
            excluded.push(name);
            return '';
        });
        return selectorMatches(bare, node) && !excluded.some((name) => node.classList.contains(name));
    });
}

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
        this.nodeType = 1;
        this.style = {};
        this.listeners = {};
        this._text = text;
    }
    get className() { return this.attrs.class || ''; }
    set className(value) { this.attrs.class = String(value); }
    get id() { return this.attrs.id || ''; }
    get href() { return this.attrs.href ? new URL(this.attrs.href, 'https://www.youtube.com').href : ''; }
    get src() { return this.attrs.src || ''; }
    set src(value) { this.attrs.src = String(value); }
    get parentNode() { return this.parentElement; }
    get isConnected() {
        let node = this;
        while (node.parentElement) node = node.parentElement;
        return node.isDocumentRoot === true;
    }
    get ancestors() {
        const chain = [];
        for (let node = this.parentElement; node; node = node.parentElement) chain.unshift(node);
        return chain;
    }
    get previousElementSibling() {
        const siblings = this.parentElement?.children || [];
        return siblings[siblings.indexOf(this) - 1] || null;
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
    cloneNode() { return new FakeElement(this.tag, this.attrs); }
    appendChild(child) {
        child.remove();
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
    append(...children) { children.forEach((child) => this.appendChild(child)); }
    insertBefore(child, reference) {
        child.remove();
        child.parentElement = this;
        const index = reference ? this.children.indexOf(reference) : -1;
        if (index > -1) this.children.splice(index, 0, child);
        else this.children.push(child);
        return child;
    }
    remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    matches(selector) { return matchesSelector(selector, this); }
    closest(selector) {
        for (let node = this; node; node = node.parentElement) {
            if (matchesSelector(selector, node)) return node;
        }
        return null;
    }
    querySelectorAll(selector) {
        const found = [];
        const walk = (node) => {
            for (const child of node.children) {
                if (matchesSelector(selector, child)) found.push(child);
                walk(child);
            }
        };
        walk(this);
        return found;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
}

function el(tag, attrs = {}, ...children) {
    const node = new FakeElement(tag, attrs);
    children.forEach((child) => node.appendChild(typeof child === 'string' ? new FakeElement('#text', {}, child) : child));
    return node;
}

/** A 2026 lockup shaped like the Home capture: cover, duration and title. */
function lockupParts(videoId) {
    return [
        el('a', { class: 'ytLockupViewModelContentImage', href: `/watch?v=${videoId}` },
            el('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost' },
                el('img', { src: `https://i.ytimg.com/vi/${videoId}/hq720.jpg` }),
                el('div', { class: 'ytBadgeShapeText' }, '12:34'))),
        el('div', { class: 'ytLockupViewModelMetadata' },
            el('yt-lockup-metadata-view-model', {},
                el('h3', { class: 'ytLockupMetadataViewModelHeadingReset' },
                    el('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` },
                        el('span', { class: 'ytAttributedStringHost' }, `Clickbait ${videoId}`)))))
    ];
}

function lockup(videoId) {
    return el('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' },
        el('div', { class: `ytLockupViewModelHost content-id-${videoId}` }, ...lockupParts(videoId)));
}

/** The slot keeps its ytd-rich-item-renderer; only the lockup inside changes. */
function recycle(slot, fresh) {
    const removed = slot.children.slice();
    removed.forEach((child) => child.remove());
    slot.appendChild(fresh);
    return { type: 'childList', target: slot, addedNodes: [fresh], removedNodes: removed };
}

/** The title a viewer reads on the card: DeArrow's if it drew one. */
function shownTitle(card) {
    const custom = card.querySelector('.daCustomTitle');
    if (custom) return custom.textContent;
    return card.querySelector('a.ytLockupMetadataViewModelTitle')?.textContent || '';
}

async function withHome(run) {
    const saved = new Map(['document', 'location', 'MutationObserver']
        .map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    const html = el('html');
    html.isDocumentRoot = true;
    const body = html.appendChild(el('body'));
    const grid = body.appendChild(el('ytd-browse', { 'page-subtype': 'home' })).appendChild(el('div', { id: 'contents' }));
    const doc = {
        body,
        documentElement: html,
        title: 'YouTube',
        createElement: (tag) => el(tag),
        querySelector: (selector) => html.querySelector(selector),
        querySelectorAll: (selector) => html.querySelectorAll(selector)
    };
    const observers = [];
    const define = (key, value) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    define('document', doc);
    define('location', { origin: 'https://www.youtube.com', pathname: '/', href: 'https://www.youtube.com/' });
    define('MutationObserver', class {
        constructor(callback) { this.callback = callback; observers.push(this); }
        observe() {}
        disconnect() {}
    });
    const fetched = [];
    const feature = createDeArrowFeature({
        appState: {
            settings: {
                daReplaceTitles: true,
                daReplaceThumbs: true,
                daTitleFormat: 'original',
                daCacheTTL: '4'
            }
        },
        isWatchPagePath: () => false
    });
    feature._fetchBranding = async (videoId) => {
        fetched.push(videoId);
        return { titles: [{ title: `Honest ${videoId}`, votes: 3, UUID: `uuid-${videoId}` }], thumbnails: [{ timestamp: 42, votes: 3 }] };
    };
    feature.init();
    // What the page's observer does with a batch of changes: its callback,
    // then the pass it schedules, run now instead of 300 ms later.
    const observe = async (records) => {
        observers[0].callback(records, observers[0]);
        clearTimeout(feature._processTimer);
        await feature._processPage();
    };
    try {
        await run({ feature, grid, fetched, observe });
    } finally {
        feature.destroy();
        for (const [key, descriptor] of saved) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        }
    }
}

test('a lockup swapped into a reused Home slot gets its own DeArrow title and cover', () => withHome(async ({ feature, grid, fetched, observe }) => {
    const slot = grid.appendChild(el('ytd-rich-item-renderer'));
    slot.appendChild(lockup('AAAAAAAAAAA'));
    await feature._processPage();
    assert.equal(shownTitle(slot), 'Honest AAAAAAAAAAA');
    assert.equal(slot.dataset.daVideoId, 'AAAAAAAAAAA');

    // A chip switch: same slot, new lockup, no navigation.
    await observe([recycle(slot, lockup('BBBBBBBBBBB'))]);
    assert.equal(slot.dataset.daVideoId, 'BBBBBBBBBBB', 'the slot must carry the id of the video it shows');
    assert.deepEqual(fetched, ['AAAAAAAAAAA', 'BBBBBBBBBBB'], 'the new video is looked up');
    assert.equal(shownTitle(slot), 'Honest BBBBBBBBBBB', 'the new video must not keep its clickbait title');
    assert.match(slot.querySelector('img').src, /videoID=BBBBBBBBBBB&time=42/, 'and gets its own cover');
    assert.equal(slot.querySelectorAll('.daCustomTitle').length, 1);
}));

test('the same video drawn into a fresh lockup gets its title back', () => withHome(async ({ feature, grid, observe }) => {
    const slot = grid.appendChild(el('ytd-rich-item-renderer'));
    slot.appendChild(lockup('AAAAAAAAAAA'));
    await feature._processPage();
    assert.equal(shownTitle(slot), 'Honest AAAAAAAAAAA');

    // A re-sort can put the same video back in the same slot. The old
    // lockup, and the title DeArrow drew in it, are gone.
    await observe([recycle(slot, lockup('AAAAAAAAAAA'))]);
    assert.equal(shownTitle(slot), 'Honest AAAAAAAAAAA');
    assert.match(slot.querySelector('img').src, /videoID=AAAAAAAAAAA&time=42/);
}));

test('a swapped-in lockup whose links render after the pass still gets its title', () => withHome(async ({ feature, grid, observe }) => {
    const slot = grid.appendChild(el('ytd-rich-item-renderer'));
    slot.appendChild(lockup('AAAAAAAAAAA'));
    await feature._processPage();

    const empty = el('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' });
    await observe([recycle(slot, empty)]);
    const host = empty.appendChild(el('div', { class: 'ytLockupViewModelHost content-id-BBBBBBBBBBB' }));
    await observe([{ type: 'childList', target: empty, addedNodes: [host], removedNodes: [] }]);
    const parts = lockupParts('BBBBBBBBBBB');
    parts.forEach((part) => host.appendChild(part));
    await observe([{ type: 'childList', target: host, addedNodes: parts, removedNodes: [] }]);
    assert.equal(slot.dataset.daVideoId, 'BBBBBBBBBBB');
    assert.equal(shownTitle(slot), 'Honest BBBBBBBBBBB');
}));

test('DeArrow drawing its own title, or a slot being moved, does not restart a finished card', () => withHome(async ({ feature, grid, fetched, observe }) => {
    const slot = grid.appendChild(el('ytd-rich-item-renderer'));
    slot.appendChild(lockup('AAAAAAAAAAA'));
    await feature._processPage();
    const drawn = slot.querySelector('.daCustomTitle');
    const cover = slot.querySelector('img').src;

    await observe([{ type: 'childList', target: drawn.parentElement, addedNodes: [drawn], removedNodes: [] }]);
    grid.appendChild(slot);
    await observe([{ type: 'childList', target: grid, addedNodes: [slot], removedNodes: [] }]);
    assert.ok(slot.querySelector('.daCustomTitle') === drawn, 'the drawn title stays put');
    assert.equal(slot.querySelector('img').src, cover);
    assert.deepEqual(fetched, ['AAAAAAAAAAA'], 'a finished card is not looked up again');
}));
