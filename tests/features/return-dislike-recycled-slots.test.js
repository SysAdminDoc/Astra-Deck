'use strict';

// YouTube keeps a feed slot's ytd-rich-item-renderer when it redraws the grid
// (chip switch, re-sort, back/forward) and swaps a new lockup in under it, or
// re-points the same nodes at another video. The thumbnail ratio bars track
// both the slot and the lockup, and the slot kept the old video's id: a
// lookup that answered late, or the once-a-minute budget reset, painted the
// old video's like ratio on the new video's thumbnail.

const test = require('node:test');
const assert = require('node:assert/strict');

const { selectorMatches } = require('../helpers/monolith');
const { createReturnDislikeCardsFeature } = require('../../extension/features/return-dislike/index.js');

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

class FakeElement {
    constructor(tag, attrs = {}) {
        this.tag = String(tag).toLowerCase();
        this.tagName = this.tag.toUpperCase();
        this.attrs = { ...attrs };
        this.dataset = datasetFor(this.attrs);
        this.children = [];
        this.parentElement = null;
        this.nodeType = 1;
        this.style = {};
        this.title = '';
    }
    get className() { return this.attrs.class || ''; }
    set className(value) { this.attrs.class = String(value); }
    get id() { return this.attrs.id || ''; }
    get href() { return this.attrs.href ? new URL(this.attrs.href, 'https://www.youtube.com').href : ''; }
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
    remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    matches(selector) { return selectorMatches(selector, this); }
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
}

function el(tag, attrs = {}, ...children) {
    const node = new FakeElement(tag, attrs);
    children.forEach((child) => node.appendChild(child));
    return node;
}

/** A 2026 feed lockup shaped like the Home capture. */
function lockup(videoId) {
    return el('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' },
        el('div', { class: `ytLockupViewModelHost content-id-${videoId}` },
            el('a', { class: 'ytLockupViewModelContentImage', href: `/watch?v=${videoId}` },
                el('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost' })),
            el('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` })));
}

/** The slot keeps its ytd-rich-item-renderer; only the lockup inside changes. */
function recycle(slot, fresh) {
    slot.children.slice().forEach((child) => child.remove());
    slot.appendChild(fresh);
    return [fresh];
}

/** YouTube points the same lockup nodes at another video. */
function repoint(slot, videoId) {
    slot.querySelectorAll('a[href]').forEach((link) => link.setAttribute('href', `/watch?v=${videoId}`));
}

function barLabel(card) {
    return card.querySelector('.ytkit-ryd-card-bar')?.getAttribute('aria-label') || null;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
    const html = el('html');
    html.isDocumentRoot = true;
    const grid = html.appendChild(el('body')).appendChild(el('div', { id: 'contents' }));
    const documentRef = {
        body: html.children[0],
        createElement: (tag) => el(tag),
        querySelector: (selector) => html.querySelector(selector),
        querySelectorAll: (selector) => html.querySelectorAll(selector)
    };
    // The browser reports each newly observed card once. Everything in these
    // grids is on screen.
    const observers = [];
    class FakeIntersectionObserver {
        constructor(callback) { this.callback = callback; this.targets = new Set(); this.fresh = []; observers.push(this); }
        observe(target) {
            if (this.targets.has(target)) return;
            this.targets.add(target);
            this.fresh.push(target);
        }
        unobserve(target) { this.targets.delete(target); }
        disconnect() { this.targets.clear(); }
    }
    const reportVisible = () => {
        const observer = observers.at(-1);
        const fresh = observer.fresh.splice(0);
        if (fresh.length) observer.callback(fresh.map((target) => ({ target, isIntersecting: true })));
    };
    const fetched = [];
    const pending = new Map();
    const provider = {
        _readCache: () => null,
        _fetch: (videoId) => {
            fetched.push(videoId);
            return new Promise((resolve) => pending.set(videoId, resolve));
        }
    };
    const answer = async (videoId, data) => {
        pending.get(videoId)(data);
        pending.delete(videoId);
        await flush();
    };
    // Scoped rules run when an added element matches or holds the rule's
    // selector, and get every added element (core/navigation.js).
    let rule = null;
    const runRule = (added) => {
        if (added.some((node) => node.matches(rule.selector) || node.querySelector(rule.selector))) {
            rule.fn(documentRef.body, added);
        }
    };
    let clock = 1_000_000;
    const timers = [];
    const feature = createReturnDislikeCardsFeature({
        getProvider: () => provider,
        addScopedMutationRule: (_id, selector, fn) => { rule = { selector, fn }; },
        extractVideoIdFromUrl: (value) => new URL(value, 'https://www.youtube.com').searchParams.get('v'),
        documentRef,
        IntersectionObserverCtor: FakeIntersectionObserver,
        injectStyle: () => ({ remove() {} }),
        now: () => clock,
        setTimeoutFn: (fn) => { timers.push(fn); return timers.length; },
        clearTimeoutFn() {}
    });
    const slotFor = (videoId) => {
        const slot = grid.appendChild(el('ytd-rich-item-renderer'));
        slot.appendChild(lockup(videoId));
        return slot;
    };
    const advance = (ms) => { clock += ms; };
    return { feature, grid, slotFor, reportVisible, fetched, pending, answer, runRule, timers, advance };
}

test('a ratio that answers after its slot was reused is not painted on the new video', async () => {
    const { feature, slotFor, reportVisible, fetched, answer, runRule } = setup();
    try {
        const slot = slotFor('AAAAAAAAAAA');
        feature.init();
        reportVisible();
        assert.deepEqual(fetched, ['AAAAAAAAAAA']);

        // A chip switch while A's lookup is still out.
        runRule(recycle(slot, lockup('BBBBBBBBBBB')));
        reportVisible();
        assert.deepEqual(fetched, ['AAAAAAAAAAA', 'BBBBBBBBBBB']);

        await answer('BBBBBBBBBBB', { likes: 9, dislikes: 1 });
        assert.match(barLabel(slot), /^90% liked/);
        await answer('AAAAAAAAAAA', { likes: 1, dislikes: 3 });
        assert.match(barLabel(slot), /^90% liked/, 'the video that used to be here must not paint its ratio');
        assert.equal(slot.querySelectorAll('.ytkit-ryd-card-bar').length, 1);
        assert.equal(slot.dataset.ytkitRydCardVideo, 'BBBBBBBBBBB', 'the slot follows the lockup it holds');
    } finally {
        feature.destroy();
    }
});

test('a ratio for a card YouTube re-pointed in place lands on neither video until its own answers', async () => {
    const { feature, slotFor, reportVisible, fetched, answer } = setup();
    try {
        const slot = slotFor('AAAAAAAAAAA');
        feature.init();
        reportVisible();

        // Same nodes, new video, and no card element added for a rule to see.
        repoint(slot, 'BBBBBBBBBBB');
        await answer('AAAAAAAAAAA', { likes: 1, dislikes: 3 });
        assert.equal(barLabel(slot), null, 'A\'s ratio must not be drawn on B');
        assert.ok(fetched.includes('BBBBBBBBBBB'), 'the video the card shows now is looked up');

        await answer('BBBBBBBBBBB', { likes: 9, dislikes: 1 });
        assert.match(barLabel(slot), /^90% liked/);
    } finally {
        feature.destroy();
    }
});

test('the budget reset asks for the video a reused slot shows now, not the one it showed', async () => {
    const { feature, slotFor, reportVisible, fetched, pending, answer, runRule, timers, advance } = setup();
    try {
        // 24 videos spend the minute's budget.
        const slot = slotFor('AAAAAAAAAAA');
        for (let i = 0; i < 23; i += 1) slotFor(`filler${String(i).padStart(5, '0')}`);
        feature.init();
        reportVisible();
        while (pending.size) {
            for (const videoId of [...pending.keys()]) await answer(videoId, { likes: 1, dislikes: 3 });
        }
        assert.equal(fetched.length, 24);
        assert.match(barLabel(slot), /^25% liked/);

        // The slot is re-pointed at B, and a new card waits for the budget.
        repoint(slot, 'BBBBBBBBBBB');
        const late = slotFor('ZZZZZZZZZZZ');
        runRule([late]);
        reportVisible();
        assert.equal(timers.length, 1, 'the over-budget card waits for the reset');

        advance(60_000);
        timers.shift()();
        assert.notEqual(barLabel(slot)?.startsWith('25%'), true, 'A\'s ratio must not be drawn on B');
        assert.ok(fetched.includes('BBBBBBBBBBB'), 'the reset asks for B');
        await answer('BBBBBBBBBBB', { likes: 9, dislikes: 1 });
        assert.match(barLabel(slot), /^90% liked/);
    } finally {
        feature.destroy();
    }
});
