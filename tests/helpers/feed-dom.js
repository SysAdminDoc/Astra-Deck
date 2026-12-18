'use strict';

// A small connected DOM for feed-card tests. Elements really nest, so
// closest(), querySelectorAll() and attribute selectors answer from the tree
// a test built, and a slot can have its lockup swapped the way YouTube does
// it. Selector matching is the monolith helper's engine.

const { selectorMatches } = require('./monolith');

function dataAttribute(key) {
    return 'data-' + String(key).replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
}

/** A dataset backed by the element's attributes, so `[data-x]` selectors see it. */
function datasetFor(attrs) {
    const has = (key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(attrs, dataAttribute(key));
    return new Proxy({}, {
        get: (_target, key) => (has(key) ? attrs[dataAttribute(key)] : undefined),
        set: (_target, key, value) => { attrs[dataAttribute(key)] = String(value); return true; },
        has: (_target, key) => has(key),
        deleteProperty: (_target, key) => { delete attrs[dataAttribute(key)]; return true; }
    });
}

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

class FakeStyle {
    setProperty(name, value) { this[name] = String(value); }
    getPropertyValue(name) { return this[name] || ''; }
    removeProperty(name) { delete this[name]; }
}

class FakeElement {
    constructor(tag, attrs = {}) {
        this.tag = String(tag).toLowerCase();
        this.tagName = this.tag.toUpperCase();
        this.attrs = { ...attrs };
        this.children = [];
        this.parentElement = null;
        this.nodeType = 1;
        this.dataset = datasetFor(this.attrs);
        this.style = new FakeStyle();
        this.listeners = {};
        this.textContent = '';
        this.classList = new FakeClassList(this);
    }
    get className() { return this.attrs.class || ''; }
    set className(value) { this.attrs.class = String(value); }
    get id() { return this.attrs.id; }
    get href() { return this.attrs.href ? new URL(this.attrs.href, 'https://www.youtube.com').href : ''; }
    get parentNode() { return this.parentElement; }
    get childElementCount() { return this.children.length; }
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
    toggleAttribute(name, force) {
        const on = force === undefined ? !this.hasAttribute(name) : !!force;
        if (on) this.setAttribute(name, '');
        else this.removeAttribute(name);
        return on;
    }
    appendChild(child) {
        child.remove();
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
    append(...children) { children.forEach(child => this.appendChild(child)); }
    replaceChildren(...children) {
        this.children.splice(0).forEach(child => { child.parentElement = null; });
        this.append(...children);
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

/**
 * A 2026 feed lockup for one video, shaped like the subscriptions capture.
 * `membersOnly` adds the badge (a string sets its words), `collaboration` the stacked avatars, and
 * `age` the metadata row as YouTube prints it: a view count and an
 * abbreviated age in adjacent spans, spelled out only on their aria-labels.
 */
function lockup(videoId, { membersOnly = false, collaboration = false, age = '' } = {}) {
    const host = new FakeElement('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' });
    const inner = host.appendChild(new FakeElement('div', { class: `ytLockupViewModelHost content-id-${videoId}` }));
    inner.appendChild(new FakeElement('a', {
        class: 'ytLockupViewModelContentImage',
        href: `/watch?v=${videoId}`,
        'aria-hidden': 'true'
    }));
    const title = inner.appendChild(new FakeElement('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` }));
    title.textContent = `Video ${videoId}`;
    if (membersOnly) {
        // Shaped like the 2026-12-18 capture: the commerce badge style, with
        // the words in the page's language. A string gives those words
        // ('Nur für Kanalmitglieder' is what hl=de prints).
        const words = typeof membersOnly === 'string' ? membersOnly : 'Members only';
        const badge = inner.appendChild(new FakeElement('yt-badge-view-model', { class: 'ytBadgeViewModelHost' }));
        const shape = badge.appendChild(new FakeElement('badge-shape', { class: 'ytBadgeShapeHost ytBadgeShapeCommerce ytBadgeShapeTypography' }));
        const text = shape.appendChild(new FakeElement('div', { class: 'ytBadgeShapeText' }));
        badge.textContent = shape.textContent = text.textContent = words;
    }
    if (collaboration) inner.appendChild(new FakeElement('yt-avatar-stack-view-model', { class: 'ytAvatarStackViewModelHost' }));
    if (age) {
        const row = inner.appendChild(new FakeElement('yt-content-metadata-view-model', { class: 'ytContentMetadataViewModelHost' }))
            .appendChild(new FakeElement('div', { class: 'ytContentMetadataViewModelMetadataRow' }));
        const views = row.appendChild(new FakeElement('span', {
            class: 'ytAttributedStringHost ytContentMetadataViewModelMetadataText', 'aria-label': '1.1 million views'
        }));
        views.textContent = '1.1M';
        const when = row.appendChild(new FakeElement('span', {
            class: 'ytAttributedStringHost ytContentMetadataViewModelMetadataText ytContentMetadataViewModelMetadataTextLastPart'
        }));
        when.textContent = age;
    }
    return host;
}

/** A grid slot holding one video. */
function slot(videoId, options) {
    const host = new FakeElement('ytd-rich-item-renderer');
    host.appendChild(lockup(videoId, options));
    return host;
}

/**
 * What YouTube does when a grid redraws: the slot's ytd-rich-item-renderer
 * stays and only the lockup inside it changes. Returns the mutation record.
 */
function recycle(host, videoId, options) {
    host.children.slice().forEach(child => child.remove());
    const fresh = host.appendChild(lockup(videoId, options));
    return { type: 'childList', target: host, addedNodes: [fresh] };
}

/** A document over one root, with a rich grid to put slots in. */
function feedDocument() {
    const body = new FakeElement('body');
    const grid = body.appendChild(new FakeElement('ytd-rich-grid-renderer'))
        .appendChild(new FakeElement('div', { id: 'contents' }));
    const listeners = new Map();
    const document = {
        body,
        documentElement: new FakeElement('html'),
        createElement: tag => new FakeElement(tag),
        createElementNS: (_ns, tag) => new FakeElement(tag),
        getElementById: () => null,
        querySelector: selector => body.querySelector(selector),
        querySelectorAll: selector => body.querySelectorAll(selector),
        addEventListener(type, handler) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(handler);
        },
        removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
        fire(type, event) { for (const handler of [...(listeners.get(type) || [])]) handler(event); }
    };
    return { document, body, grid };
}

module.exports = { FakeElement, lockup, slot, recycle, feedDocument };
