'use strict';

// YouTube keeps a feed slot's ytd-rich-item-renderer when it re-renders the
// grid (chip switch, re-sort, back/forward) and swaps a new lockup in under
// it. The observer queued that inner lockup, the scanner skipped it as a
// nested host, and the slot kept the old video's id stamp, hidden class and
// X state. Measured live on 2026-12-01: after a chip switch, 30 of 30 slots
// carried a stale id and none had an X. Clicking an X on a recycled slot read
// the stale stamp first, so it saved the previous video's id and the clicked
// video stayed on screen.

const test = require('node:test');
const assert = require('node:assert/strict');

const { selectorMatches } = require('../helpers/monolith');

require('../../extension/core/text-metrics.js');
require('../../extension/core/date-time.js');
const { createHideVideosFromHomeFeature } = require('../../extension/features/video-hider/index.js');

class FakeClassList {
    constructor(owner) { this.owner = owner; }
    _list() { return String(this.owner.attrs.class || '').split(/\s+/).filter(Boolean); }
    _write(list) { this.owner.attrs.class = list.join(' '); }
    contains(name) { return this._list().includes(name); }
    add(...names) { const list = this._list(); names.forEach(name => { if (!list.includes(name)) list.push(name); }); this._write(list); }
    remove(...names) { this._write(this._list().filter(name => !names.includes(name))); }
    toggle(name, force) {
        const on = force === undefined ? !this.contains(name) : !!force;
        if (on) this.add(name); else this.remove(name);
        return on;
    }
}

class FakeElement {
    constructor(tag, attrs = {}) {
        this.tag = String(tag).toLowerCase();
        this.tagName = this.tag.toUpperCase();
        this.attrs = { ...attrs };
        this.children = [];
        this.parentElement = null;
        this.nodeType = 1;
        this.dataset = {};
        this.style = {};
        this.listeners = {};
        this.textContent = '';
        this.classList = new FakeClassList(this);
    }
    get className() { return this.attrs.class || ''; }
    set className(value) { this.attrs.class = String(value); }
    get id() { return this.attrs.id; }
    get href() { return this.attrs.href ? new URL(this.attrs.href, 'https://www.youtube.com').href : ''; }
    get parentNode() { return this.parentElement; }
    get isConnected() { return true; }
    get nextSibling() {
        const siblings = this.parentElement?.children || [];
        return siblings[siblings.indexOf(this) + 1] || null;
    }
    get ancestors() {
        const chain = [];
        for (let node = this.parentElement; node; node = node.parentElement) chain.unshift(node);
        return chain;
    }
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    removeAttribute(name) { delete this.attrs[name]; }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }
    appendChild(child) {
        child.remove();
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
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
    matches(selector) { return selectorMatches(selector, this); }
    contains(other) {
        for (let node = other; node; node = node.parentElement) if (node === this) return true;
        return false;
    }

    closest(selector) {
        for (let node = this; node; node = node.parentElement) {
            if (selectorMatches(selector, node)) return node;
        }
        return null;
    }
    querySelectorAll(selector) {
        const found = [];
        const walk = (node) => {
            for (const child of node.children) {
                if (selectorMatches(selector, child)) found.push(child);
                walk(child);
            }
        };
        walk(this);
        return found;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
    removeEventListener(type, handler) {
        this.listeners[type] = (this.listeners[type] || []).filter(fn => fn !== handler);
    }
    click() {
        const event = { type: 'click', target: this, preventDefault() {}, stopPropagation() {} };
        (this.listeners.click || []).forEach(handler => handler(event));
    }
}

/** A 2026 feed lockup for one video, shaped like the subscriptions capture. */
function lockup(videoId) {
    const host = new FakeElement('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' });
    const inner = host.appendChild(new FakeElement('div', { class: `ytLockupViewModelHost content-id-${videoId}` }));
    inner.appendChild(new FakeElement('a', {
        class: 'ytLockupViewModelContentImage',
        href: `/watch?v=${videoId}`,
        'aria-hidden': 'true'
    }));
    const title = inner.appendChild(new FakeElement('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` }));
    title.textContent = `Video ${videoId}`;
    return host;
}

function setup({ hidden = [] } = {}) {
    const saved = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        HTMLButtonElement: globalThis.HTMLButtonElement
    };
    const root = new FakeElement('ytd-app');
    globalThis.HTMLElement = FakeElement;
    globalThis.HTMLButtonElement = FakeElement;
    globalThis.window = {
        location: { pathname: '/feed/subscriptions' },
        getComputedStyle: () => ({ position: 'relative' })
    };
    globalThis.document = {
        body: root,
        documentElement: new FakeElement('html'),
        createElement: tag => new FakeElement(tag),
        createElementNS: (_ns, tag) => new FakeElement(tag),
        getElementById: () => null,
        querySelector: selector => root.querySelector(selector),
        querySelectorAll: selector => root.querySelectorAll(selector)
    };
    const storage = new Map([['ytkit-hidden-videos', hidden.slice()]]);
    const appState = { settings: { hideVideosFromHome: true } };
    const feature = createHideVideosFromHomeFeature({
        appState,
        getCurrentPath: () => '/feed/subscriptions',
        storageRead: (key, fallback) => (storage.has(key) ? storage.get(key) : fallback),
        storageWrite: (key, value) => storage.set(key, value)
    });
    const grid = root.appendChild(new FakeElement('div', { id: 'contents' }));
    const restore = () => {
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete globalThis[key];
            else globalThis[key] = value;
        }
    };
    return { feature, storage, grid, restore };
}

/** The slot keeps its ytd-rich-item-renderer; only the lockup inside changes. */
function recycle(slot, videoId) {
    slot.children.slice().forEach(child => child.remove());
    const fresh = slot.appendChild(lockup(videoId));
    return { type: 'childList', target: slot, addedNodes: [fresh] };
}

/** What the observer's batch does with the cards a mutation turned up. */
function runMutationBatch(feature, records) {
    const cards = [...new Set(feature._collectMutationCards(records))];
    cards.forEach(card => feature._processVideoElementWithResult(card));
    return cards;
}

function hideButton(slot) {
    return slot.querySelector('.ytkit-video-hide-btn');
}

test('a recycled feed slot is re-judged for the video now in it', () => {
    const { feature, grid, restore } = setup({ hidden: ['HHHHHHHHHHH'] });
    try {
        const slot = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        slot.appendChild(lockup('AAAAAAAAAAA'));
        feature._processVideoElementWithResult(slot);
        assert.equal(slot.dataset.ytkitVideoId, 'AAAAAAAAAAA');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), false);
        assert.ok(hideButton(slot), 'the first render gets an X');

        // The grid re-renders and puts an already hidden video in this slot.
        const cards = runMutationBatch(feature, [recycle(slot, 'HHHHHHHHHHH')]);
        assert.deepEqual(cards.map(card => card.tag), ['ytd-rich-item-renderer'],
            'the slot that owns the verdict must be queued, not the nested lockup');
        assert.equal(slot.dataset.ytkitVideoId, 'HHHHHHHHHHH', 'the stamp must follow the new video');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), true,
            'a hidden video swapped into a reused slot must stay hidden');

        // And back to a video nobody hid: the slot must show and carry an X.
        runMutationBatch(feature, [recycle(slot, 'BBBBBBBBBBB')]);
        assert.equal(slot.dataset.ytkitVideoId, 'BBBBBBBBBBB');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), false,
            'the old hidden class must not hide the next video in the slot');
        assert.ok(hideButton(slot), 'the new lockup needs its own X');
    } finally {
        restore();
    }
});

test('a lockup channel tag on the inner lockup re-judges the outer card', () => {
    const { feature, grid, restore } = setup();
    try {
        const slot = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        const inner = slot.appendChild(lockup('AAAAAAAAAAA'));
        inner.setAttribute('data-ytkit-lockup-channels', 'AAAAAAAAAAA;UCxxxxxxxxxxxxxxxxxxxxxx');
        const cards = feature._collectMutationCards([
            { type: 'attributes', target: inner, attributeName: 'data-ytkit-lockup-channels', addedNodes: [] }
        ]);
        assert.deepEqual(cards.map(card => card.tag), ['ytd-rich-item-renderer'],
            'the tag lands on the nested lockup, which the scanner skips');
    } finally {
        restore();
    }
});

test('a bare lockup (watch sidebar) is still queued as its own card', () => {
    const { feature, grid, restore } = setup();
    try {
        const bare = grid.appendChild(lockup('AAAAAAAAAAA'));
        const cards = feature._collectMutationCards([{ type: 'childList', target: grid, addedNodes: [bare] }]);
        assert.ok(cards.length === 1 && cards[0] === bare, 'a lockup with no card host above it owns its verdict');
    } finally {
        restore();
    }
});

test('the X hides the video showing in the slot, not the one stamped earlier', () => {
    const { feature, storage, grid, restore } = setup();
    try {
        const slot = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        slot.appendChild(lockup('AAAAAAAAAAA'));
        feature._processVideoElementWithResult(slot);
        const firstButton = hideButton(slot);
        assert.ok(firstButton);

        // YouTube swaps the lockup's contents in place, keeping the thumbnail
        // anchor and the X, and no scan has run since.
        const anchor = slot.querySelector('a.ytLockupViewModelContentImage');
        anchor.setAttribute('href', '/watch?v=BBBBBBBBBBB');
        slot.querySelector('a.ytLockupMetadataViewModelTitle').setAttribute('href', '/watch?v=BBBBBBBBBBB');
        assert.equal(slot.dataset.ytkitVideoId, 'AAAAAAAAAAA', 'precondition: the stamp is stale');

        firstButton.click();
        assert.deepEqual(storage.get('ytkit-hidden-videos'), ['BBBBBBBBBBB'],
            'the click must save the video the user is looking at');
        assert.equal(slot.dataset.ytkitVideoId, 'BBBBBBBBBBB');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), true);
    } finally {
        restore();
    }
});

test('a slot whose new lockup has no links yet drops the old id stamp', () => {
    const { feature, grid, restore } = setup({ hidden: ['AAAAAAAAAAA'] });
    try {
        const slot = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        slot.appendChild(lockup('AAAAAAAAAAA'));
        feature._processVideoElementWithResult(slot);
        assert.equal(slot.dataset.ytkitVideoId, 'AAAAAAAAAAA');

        slot.children.slice().forEach(child => child.remove());
        const empty = slot.appendChild(new FakeElement('yt-lockup-view-model'));
        runMutationBatch(feature, [{ type: 'childList', target: slot, addedNodes: [empty] }]);
        assert.equal(slot.dataset.ytkitVideoId, undefined,
            'a stale stamp would let a later read act on the previous video');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), false);
    } finally {
        restore();
    }
});

test('only cards new to the page count toward the Subscriptions load statistics', () => {
    // The load guard reads each batch as "a page that just arrived". A reused
    // slot is judged again, but it was counted when it first arrived.
    const { feature, grid, restore } = setup();
    try {
        const arrived = new WeakSet();
        const slot = new FakeElement('ytd-rich-item-renderer');
        slot.appendChild(lockup('AAAAAAAAAAA'));
        grid.appendChild(slot);
        feature._collectMutationCards([{ type: 'childList', target: grid, addedNodes: [slot] }], [], arrived);
        assert.ok(arrived.has(slot), 'a card added to the grid is a new arrival');
        arrived.delete(slot);

        // A continuation page lands as one container holding its cards.
        const page = new FakeElement('div');
        const paged = page.appendChild(new FakeElement('ytd-rich-item-renderer'));
        paged.appendChild(lockup('BBBBBBBBBBB'));
        grid.appendChild(page);
        feature._collectMutationCards([{ type: 'childList', target: grid, addedNodes: [page] }], [], arrived);
        assert.ok(arrived.has(paged), 'a card inside an added container is a new arrival');

        const queued = feature._collectMutationCards([recycle(slot, 'CCCCCCCCCCC')], [], arrived);
        assert.ok(queued.includes(slot), 'the reused slot is still queued to be judged');
        assert.ok(!arrived.has(slot), 'but it is not a new arrival');

        const inner = slot.querySelector('yt-lockup-view-model');
        feature._collectMutationCards([
            { type: 'attributes', target: inner, attributeName: 'data-ytkit-lockup-channels', addedNodes: [] }
        ], [], arrived);
        assert.ok(!arrived.has(slot), 'a late channel tag is not a new card either');
    } finally {
        restore();
    }
});

test('a judged card reports to the load statistics once, when it arrives', () => {
    const { feature, grid, restore } = setup({ hidden: ['HHHHHHHHHHH'] });
    try {
        const arrived = new WeakSet();
        const slot = new FakeElement('ytd-rich-item-renderer');
        slot.appendChild(lockup('AAAAAAAAAAA'));
        grid.appendChild(slot);
        feature._collectMutationCards([{ type: 'childList', target: grid, addedNodes: [slot] }], [], arrived);
        const first = feature._judgeMutationCard(slot, arrived);
        assert.ok(first && first.element === slot, 'the arrival is one statistics entry');
        assert.equal(first.hidden, false);

        // The slot is reused for a hidden video: judged, hidden, not recounted.
        feature._collectMutationCards([recycle(slot, 'HHHHHHHHHHH')], [], arrived);
        assert.equal(feature._judgeMutationCard(slot, arrived), null,
            'a reused slot would read as a page that arrived already hidden');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), true, 'it is still judged');

        // Judging the same arrival twice (a requeued batch) counts it once.
        const next = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        next.appendChild(lockup('HHHHHHHHHHH'));
        feature._collectMutationCards([{ type: 'childList', target: grid, addedNodes: [next] }], [], arrived);
        assert.equal(feature._judgeMutationCard(next, arrived)?.hidden, true);
        assert.equal(feature._judgeMutationCard(next, arrived), null);
    } finally {
        restore();
    }
});
