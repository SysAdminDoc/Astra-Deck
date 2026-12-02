'use strict';

// The 2026 Subscriptions grid is ytd-rich-item-renderer slots holding
// yt-lockup-view-model cards. When YouTube redraws the grid it keeps the
// slots and swaps new lockups in under them. The group filter's mutation rule
// only listened for the slots, so a swapped-in video kept the verdict of the
// one before it until the next navigation. Lockups also have no #video-title,
// so AI tags found no titles on a feed full of cards.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { selectorMatches } = require('../helpers/monolith');
const { createSubscriptionGroupsFeature } = require('../../extension/features/subscription-groups');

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
    matches(selector) { return this.nodeType === 1 && selectorMatches(selector, this); }
    closest(selector) {
        for (let node = this; node; node = node.parentElement) {
            if (node.matches(selector)) return node;
        }
        return null;
    }
    querySelectorAll(selector) {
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
    addEventListener() {}
}

function el(tag, attrs = {}, ...children) {
    const node = new FakeElement(tag, attrs);
    children.forEach((child) => node.appendChild(typeof child === 'string' ? new FakeElement('#text', {}, child) : child));
    return node;
}

/** A lockup shaped like an ordinary upload in the 2026-08 Subscriptions capture. */
function lockup(videoId, handle, title) {
    return el('yt-lockup-view-model', { class: 'ytd-rich-item-renderer lockup ytLockupViewModelWrapper' },
        el('div', { class: `ytLockupViewModelHost content-id-${videoId}` },
            el('a', { class: 'ytLockupViewModelContentImage', href: `/watch?v=${videoId}` },
                el('yt-thumbnail-view-model', {}, el('div', { class: 'ytBadgeShapeText' }, '14:12'))),
            el('div', { class: 'ytLockupViewModelMetadata' },
                el('yt-lockup-metadata-view-model', {},
                    el('h3', {}, el('a', { class: 'ytLockupMetadataViewModelTitle', href: `/watch?v=${videoId}` },
                        el('span', { class: 'ytAttributedStringHost' }, title))),
                    el('div', { class: 'ytLockupMetadataViewModelMetadata' },
                        el('yt-content-metadata-view-model', {},
                            el('div', { class: 'ytContentMetadataViewModelMetadataRow' },
                                el('span', { class: 'ytContentMetadataViewModelMetadataText' },
                                    el('a', { class: 'ytAttributedStringLink', href: `/${handle}` }, handle.slice(1)))),
                            el('div', { class: 'ytContentMetadataViewModelMetadataRow' },
                                el('span', { class: 'ytContentMetadataViewModelMetadataText', 'aria-label': '1.1 million views' }, '1.1M'),
                                el('span', { class: 'ytContentMetadataViewModelMetadataText', 'aria-label': '6 days ago' }, '6d ago'))))))));
}

const VOID_TAGS = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source']);

/** Parse trimmed capture markup into fake elements. */
function parseMarkup(html) {
    const root = el('#root');
    let current = root;
    const token = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g;
    const decode = (value) => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    for (const match of html.matchAll(token)) {
        if (match[1]) {
            let node = current;
            while (node && node.tag !== match[1].toLowerCase()) node = node.parentElement;
            if (node && node.parentElement) current = node.parentElement;
        } else if (match[2]) {
            const attrs = {};
            match[3].replace(/([^\s=>]+)(?:="([^"]*)")?/g, (_whole, name, value) => {
                attrs[name] = value === undefined ? '' : decode(value);
            });
            const node = current.appendChild(new FakeElement(match[2].toLowerCase(), attrs));
            if (!VOID_TAGS.has(node.tag)) current = node;
        } else if (match[4]) {
            current.appendChild(new FakeElement('#text', {}, decode(match[4])));
        }
    }
    return root.children.filter((child) => child.nodeType === 1);
}

function setup(settings = {}) {
    const saved = new Map(['document', 'window'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    const html = el('html');
    html.isDocumentRoot = true;
    const body = html.appendChild(el('body'));
    const grid = body.appendChild(el('ytd-rich-grid-renderer')).appendChild(el('div', { id: 'contents' }));
    const define = (key, value) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    define('document', {
        body,
        documentElement: html,
        createElement: (tag) => el(tag),
        querySelector: (selector) => html.querySelector(selector),
        querySelectorAll: (selector) => html.querySelectorAll(selector)
    });
    define('window', { location: { pathname: '/feed/subscriptions' } });
    const appState = { settings: { ...settings } };
    const toasts = [];
    let rule = null;
    const feature = createSubscriptionGroupsFeature({
        appState,
        showToast: (...args) => toasts.push(args),
        addScopedMutationRule: (_id, selector, fn) => { rule = { selector, fn }; }
    });
    feature._renderToolbar = () => {};
    // Scoped rules run when an added element matches or holds the rule's
    // selector, and get every added element (core/navigation.js).
    const runRule = (added) => {
        if (added.some((node) => node.matches(rule.selector) || node.querySelector(rule.selector))) {
            rule.fn(body, added);
        }
    };
    const restore = () => {
        for (const [key, descriptor] of saved) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        }
    };
    return { feature, appState, grid, toasts, runRule, restore };
}

/** The slot keeps its ytd-rich-item-renderer; only the lockup inside changes. */
function recycle(slot, fresh) {
    slot.children.slice().forEach((child) => child.remove());
    slot.appendChild(fresh);
    return [fresh];
}

test('a lockup swapped into a kept Subscriptions slot is filtered for its own channel', () => {
    const { feature, grid, runRule, restore } = setup({
        subscriptionGroupData: { science: { name: 'Science', channelIds: ['@sciencelab'] } }
    });
    try {
        feature.init();
        feature._activeGroupId = 'science';
        const slot = el('ytd-rich-item-renderer');
        slot.appendChild(lockup('AAAAAAAAAAA', '@sciencelab', 'How magnets work'));
        grid.appendChild(slot);
        runRule([slot]);
        assert.equal(slot.classList.contains('ytkit-sub-hidden-by-group'), false, 'a group channel shows');

        // The grid redraws without a navigation and puts another channel's
        // video in this slot.
        runRule(recycle(slot, lockup('BBBBBBBBBBB', '@gamingzone', 'Speedrun')));
        assert.equal(slot.classList.contains('ytkit-sub-hidden-by-group'), true,
            'a video from outside the group must not inherit the shown verdict');

        runRule(recycle(slot, lockup('CCCCCCCCCCC', '@sciencelab', 'How lenses work')));
        assert.equal(slot.classList.contains('ytkit-sub-hidden-by-group'), false,
            'and a group video swapped back in must not inherit the hidden one');
    } finally {
        feature.destroy();
        restore();
    }
});

test('AI tags read titles from the lockup cards the Subscriptions feed renders', async () => {
    // The ordinary upload from the real 2026-08-09 capture. That capture
    // stored absolute hrefs, and the 2026-10 capture shows YouTube writes
    // them relative, so they're put back the way the page has them.
    const capture = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'subs-collaboration-cards.html'), 'utf8');
    const block = capture.split('<!-- ordinary upload 2')[1].replace(/^[^>]*>/, '')
        .replace(/https:\/\/www\.youtube\.com\//g, '/');
    const [card] = parseMarkup(block);
    assert.equal(card.tag, 'ytd-rich-item-renderer');
    assert.ok(!card.querySelector('#video-title'), 'lockups carry no #video-title');

    const { feature, appState, grid, toasts, restore } = setup({
        subscriptionAiTags: true,
        subscriptionGroupData: { weather: { name: 'Weather', channelIds: ['@weathermanplus'] } }
    });
    const asked = [];
    globalThis.window.Summarizer = {
        create: async () => ({
            summarize: async (text) => { asked.push(text); return 'weather, storms'; },
            destroy() {}
        })
    };
    try {
        grid.appendChild(card);
        await feature._generateAiTagsForGroup('weather');
        assert.deepEqual(toasts.map(([message]) => message).filter((message) => /No matching cards/.test(message)), [],
            'a rendered card must count as a rendered card');
        assert.equal(asked.length, 1);
        assert.match(asked[0], /This Weather Pattern Just Turned VERY Concerning!/);
        assert.deepEqual(appState.settings.subscriptionAiTagData.weather.tags, ['weather', 'storms']);
    } finally {
        restore();
    }
});

// A card whose channel can't be named is hidden by every group, so a channel
// link written as a full URL would empty the feed whenever a group is on.
// The 2026-08-09 capture is stored that way, and is used as stored here.
test('a channel link written as a full URL still names its channel', () => {
    const capture = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'subs-collaboration-cards.html'), 'utf8');
    const [card] = parseMarkup(capture.split('<!-- ordinary upload 2')[1].replace(/^[^>]*>/, ''));
    assert.equal(card.querySelector('a[href*="/@"]').getAttribute('href'), 'https://www.youtube.com/@weathermanplus');

    const { feature, grid, restore } = setup({
        subscriptionGroupData: { weather: { name: 'Weather', channelIds: ['@weathermanplus'] } }
    });
    try {
        grid.appendChild(card);
        assert.equal(feature._extractChannelIdFromCard(card), '@weathermanplus');
    } finally {
        restore();
    }
});
