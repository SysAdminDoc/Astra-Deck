'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { sources, config } = require('../helpers/source');
const { loadFeature } = require('../helpers/monolith');
const { scopeCommentsCss } = require('../../extension/core/styles.js');

const MODULE_PATH = '../../extension/features/chat-style-comments/index.js';

function loadModule() {
    const originalFeatures = globalThis.YTKitFeatures;
    delete require.cache[require.resolve(MODULE_PATH)];
    globalThis.YTKitFeatures = {};
    const mod = require(MODULE_PATH);
    const exported = globalThis.YTKitFeatures.chatStyleComments;
    globalThis.YTKitFeatures = originalFeatures;
    return { mod, exported };
}

test('chatStyleComments module exports the style builder surface', () => {
    const { mod, exported } = loadModule();
    assert.equal(typeof mod.buildCommentRestyleCss, 'function');
    assert.equal(typeof mod.buildPremiumCommentsCss, 'function');
    assert.equal(typeof mod.buildPremiumInteractionCss, 'function');
    assert.equal(typeof mod.buildSelectorSupportFallbackCss, 'function');
    assert.equal(typeof mod.processComment, 'function');
    assert.equal(typeof mod.processAllComments, 'function');
    assert.equal(typeof mod.createChatStyleCommentsRuntime, 'function');
    assert.deepEqual(mod.STYLE_IDS, {
        base: 'chatStyleComments',
        premium: 'chatStyleComments-premium',
        interaction: 'chatStyleComments-premium-2'
    });
    assert.equal(typeof exported.buildCommentRestyleCss, 'function');
});

test('chatStyleComments lets YouTube hide the placeholder when the composer opens', () => {
    const { mod } = loadModule();
    const css = [
        mod.buildCommentRestyleCss(),
        mod.buildPremiumCommentsCss(),
        mod.buildPremiumInteractionCss({ tooltipZ: 70002 })
    ].join('\n');
    assert.match(css, /#comments ytd-comment-simplebox-renderer #placeholder-area \{\s*display: flex !important;/);
    assert.match(css, /#comments ytd-comment-simplebox-renderer #placeholder-area\[hidden\] \{\s*display: none !important;/,
        'the forced display:flex must not keep the placeholder up over the open editor');
});

test('chatStyleComments preserves the YouTube split-thread line', () => {
    const { mod } = loadModule();
    const css = mod.buildCommentRestyleCss();

    assert.doesNotMatch(css, /\.ytSubThreadThreadline/);
    assert.match(
        css,
        /\.ytSubThreadConnection,\.ytSubThreadContinuation,\.ytSubThreadShadow\{display:none !important\}/,
        'the other decorative sub-thread elements should remain hidden'
    );
    const marker = '__astraDeckRegistry["features/chat-style-comments/index.js"]';
    const start = sources.userscript.indexOf(marker);
    assert.ok(start > -1, 'the userscript registers the chat-style comments module');
    const end = sources.userscript.indexOf('__astraDeckRegistry["', start + marker.length);
    assert.doesNotMatch(sources.userscript.slice(start, end > -1 ? end : undefined), /\.ytSubThreadThreadline/,
        'the userscript comments payload must preserve the thread line too');
    // Theater Split hides it, but only inside its own pane, where replies
    // move under the comment text and the connectors can no longer meet.
    const all = sources.userscript.match(/\.ytSubThreadThreadline/g) || [];
    const paneScoped = sources.userscript.match(/\$\{PANE\} ytd-comment-replies-renderer :is\(\.ytSubThreadThreadline/g) || [];
    assert.equal(all.length, paneScoped.length, 'only the Theater Split pane may hide the thread line');
});

test('chatStyleComments hides the current YouTube paper-input underline', () => {
    const { mod } = loadModule();
    assert.match(
        mod.buildPremiumCommentsCss(),
        /#comments \.tp-yt-paper-input-container\.style-scope\.underline\s*\{\s*display: none !important;/,
        'comment restyling must hide YouTube paper-input underline nodes without affecting non-comment inputs'
    );
});

test('Studio Comments puts in its three style sheets and takes all of them out again', () => {
    const { mod } = loadModule();
    const sheets = new Map();
    const rules = new Map();
    const listeners = new Map();
    const feature = loadFeature('chatStyleComments', {
        Z: { TOAST: 70000 },
        document: { querySelectorAll: () => [] },
        window: {
            addEventListener: (type, handler) => listeners.set(type, handler),
            removeEventListener: (type, handler) => { if (listeners.get(type) === handler) listeners.delete(type); }
        },
        requestAnimationFrame: (callback) => callback(),
        injectStyle(css, id) {
            sheets.set(id, css);
            return { remove: () => sheets.delete(id) };
        },
        addMutationRule: (id, handler) => rules.set(id, handler),
        removeMutationRule: (id) => rules.delete(id)
    });

    feature.init();
    assert.deepEqual([...sheets.keys()], [mod.STYLE_IDS.base, mod.STYLE_IDS.premium, mod.STYLE_IDS.interaction]);
    assert.equal(sheets.get(mod.STYLE_IDS.base), scopeCommentsCss(mod.buildCommentRestyleCss()));
    assert.equal(sheets.get(mod.STYLE_IDS.premium), scopeCommentsCss(mod.buildPremiumCommentsCss()));
    assert.equal(
        sheets.get(mod.STYLE_IDS.interaction),
        scopeCommentsCss(mod.buildPremiumInteractionCss({ tooltipZ: 70002 }) + mod.buildSelectorSupportFallbackCss()),
        'the heart tooltip sits two above the toasts'
    );
    assert.deepEqual([...rules.keys()], ['chatStyleComments']);
    assert.deepEqual([...listeners.keys()], ['selectstart']);

    feature.destroy();
    assert.equal(sheets.size, 0);
    assert.equal(rules.size, 0);
    assert.equal(listeners.size, 0);
});

test('chatStyleComments module loads before ytkit.js in content scripts', () => {
    for (const scriptGroup of config.manifest.content_scripts) {
        const scripts = scriptGroup.js || [];
        const ytkitIndex = scripts.indexOf('ytkit.js');
        if (ytkitIndex === -1) continue;
        const moduleIndex = scripts.indexOf('features/chat-style-comments/index.js');
        assert.ok(moduleIndex > -1, 'manifest content script must include chat-style-comments module');
        assert.ok(moduleIndex < ytkitIndex, 'chat-style-comments module must load before ytkit.js');
    }
});

test('chatStyleComments runtime registers and tears down mutation + selection handlers', () => {
    const { mod } = loadModule();
    const calls = [];
    let mutationHandler = null;
    const doc = { querySelectorAll() { return []; } };
    const win = {
        addEventListener(type, handler, capture) {
            calls.push(['add', type, capture]);
            assert.equal(typeof handler, 'function');
        },
        removeEventListener(type, handler, capture) {
            calls.push(['remove', type, capture]);
            assert.equal(typeof handler, 'function');
        }
    };
    const runtime = mod.createChatStyleCommentsRuntime({
        document: doc,
        window: win,
        requestAnimationFrame(fn) { fn(); },
        addMutationRule(id, handler) {
            calls.push(['addRule', id]);
            mutationHandler = handler;
        },
        removeMutationRule(id) {
            calls.push(['removeRule', id]);
        },
        featureId: 'chatStyleComments'
    });

    runtime.init();
    assert.deepEqual(calls.slice(0, 2), [
        ['add', 'selectstart', true],
        ['addRule', 'chatStyleComments']
    ]);
    assert.equal(typeof mutationHandler, 'function');
    mutationHandler();
    runtime.destroy();
    assert.deepEqual(calls.slice(-2), [
        ['remove', 'selectstart', true],
        ['removeRule', 'chatStyleComments']
    ]);
});

test('chatStyleComments follows a like that changes nothing but the button state', () => {
    // The shared page observer doesn't report aria-pressed, so a like whose
    // count stays "1.2K" would leave the badge showing the old state.
    const { mod } = loadModule();
    const observers = [];
    let passes = 0;
    const win = {
        addEventListener() {},
        removeEventListener() {},
        MutationObserver: class {
            constructor(fn) { this.fn = fn; this.live = false; observers.push(this); }
            observe(_node, options) { this.live = true; this.options = options; }
            disconnect() { this.live = false; }
        }
    };
    const frames = [];
    const runtime = mod.createChatStyleCommentsRuntime({
        document: {
            documentElement: {},
            querySelectorAll(selector) {
                if (selector === 'ytd-comment-view-model, ytd-comment-renderer') passes += 1;
                return [];
            }
        },
        window: win,
        requestAnimationFrame: (fn) => frames.push(fn),
        addMutationRule() {},
        removeMutationRule() {}
    });
    runtime.init();
    assert.equal(observers.length, 1);
    assert.deepEqual(observers[0].options, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true });
    assert.equal(passes, 1);

    observers[0].fn([{ target: { closest: () => null } }]);
    assert.equal(frames.length, 0, 'some other toggle on the page must not run a pass');

    observers[0].fn([{ target: { closest: (selector) => (selector === '#like-button' ? {} : null) } }]);
    frames.splice(0).forEach((fn) => fn());
    assert.equal(passes, 2, 'a like must repaint the badges');

    runtime.destroy();
    assert.equal(observers[0].live, false, 'switching the feature off must stop watching');
});

test('premium interaction CSS targets the kebab-case attributes the dataset flags create', () => {
    const { mod } = loadModule();
    const css = mod.buildPremiumInteractionCss();
    // dataset.ytkitPinned creates data-ytkit-pinned; camelCase attribute
    // selectors case-fold and never match, which silently killed the
    // pinned/hearted/linked styling and hid badges on ALL comments.
    for (const attr of ['data-ytkit-pinned="1"', 'data-ytkit-heart="1"', 'data-ytkit-linked="1"']) {
        assert.ok(css.includes(attr), `CSS must select [${attr}]`);
    }
    assert.ok(!/data-ytkit(?:Pinned|Heart|Linked)/.test(css),
        'no camelCase data-attribute selectors may remain');
});

test('premium comments finish with one flat tokenized theme in normal watch mode', () => {
    const { mod } = loadModule();
    const css = mod.buildPremiumInteractionCss();
    const normalLane = css.slice(css.indexOf('/* Final normal-watch theme layer.'));

    assert.match(normalLane, /html\.ytkit-watch-restyle:not\(\.ytkit-split-active\):not\(\.ytkit-split-open\)/);
    assert.match(normalLane, /background: var\(--ytkit-watch-panel\) !important/);
    assert.match(normalLane, /color: var\(--ytkit-watch-text\) !important/);
    // The --ytkit-watch-* names are the ones a picked color theme reaches.
    const restyled = normalLane.slice(0, normalLane.indexOf('html:is(.ytkit-split-active'));
    assert.deepEqual(restyled.match(/--ytkit-premium-(?!accent)[\w-]+/g), null);
    assert.match(normalLane, /\[disabled\][\s\S]*opacity: 0\.46 !important/);
    assert.match(normalLane, /:focus-visible[\s\S]*outline: 2px solid var\(--ytkit-premium-accent\)/);
    assert.match(normalLane, /ytd-comment-engagement-bar :is\(svg, path\)[\s\S]*fill: currentColor !important/);
    assert.match(normalLane, /ytd-comment-engagement-bar[\s\S]*background: transparent !important/);
});

test('the pinned flag reads the attribute and the badge under both of its names', () => {
    const moduleSource = require('fs').readFileSync(require.resolve('../../extension/features/chat-style-comments/index.js'), 'utf8');
    const line = moduleSource.split('\n').find((text) => text.includes("setDataFlag(comment, 'ytkitPinned'"));
    assert.ok(line, 'the pinned flag must still be set');
    for (const signal of ["matches?.('[pinned]')", 'ytw-pinned-comment-badge-renderer', 'ytd-pinned-comment-badge-renderer']) {
        assert.ok(line.includes(signal), `pinned flag must read ${signal}`);
    }
});

test('hearted flag requires is-hearted, not merely a visible heart button', () => {
    const moduleSource = require('fs').readFileSync(
        require.resolve(MODULE_PATH), 'utf8');
    assert.ok(moduleSource.includes("#creator-heart-button[is-hearted]:not([hidden])"),
        'ytkitHeart must gate on is-hearted');
    assert.ok(!moduleSource.includes("#creator-heart-button[is-hearted], #creator-heart-button:not([hidden])"),
        'over-broad visible-button alternative must be gone');
});

test('processComment skips restyling a comment that is already normalized', () => {
    // Every mutation batch re-ran ~30 inline style writes per comment across
    // the whole thread, so adding 20 comments restyled all 500.
    const { mod } = loadModule();

    class FakeStyle {
        constructor(owner) { this._values = new Map(); this._owner = owner; }
        setProperty(key, value) { this._owner.writes += 1; this._values.set(key, value); }
        getPropertyValue(key) { return this._values.get(key) || ''; }
        removeProperty(key) { this._values.delete(key); }
    }
    class FakeNode {
        constructor(counter, selectors = {}) {
            this.counter = counter;
            this.dataset = {};
            this.selectors = selectors;
            this.style = new FakeStyle(counter);
        }
        get writes() { return this.counter.writes; }
        // The normalize passes record which inline properties they set so
        // teardown can remove exactly those; a fake without the attribute API
        // no longer stands in for an Element.
        getAttribute(name) { return this._attrs?.get(name) ?? null; }
        setAttribute(name, value) {
            if (!this._attrs) this._attrs = new Map();
            this._attrs.set(name, String(value));
        }
        removeAttribute(name) { this._attrs?.delete(name); }
        matches() { return false; }
        closest() { return null; }
        _match(selector) {
            // Selector groups are passed as one string; match any mapped key
            // that appears in the group.
            for (const [key, node] of Object.entries(this.selectors)) {
                if (selector === key || selector.split(',').some(part => part.trim() === key)) return node;
            }
            return null;
        }
        querySelector(selector) { return this._match(selector); }
        querySelectorAll(selector) { const node = this._match(selector); return node ? [node] : []; }
    }
    const counter = { writes: 0 };
    const main = new FakeNode(counter);
    const content = new FakeNode(counter);
    const comment = new FakeNode(counter, {
        ':scope > #body > #main': main,
        '#content-text': content,
    });
    const originalElement = globalThis.Element;
    globalThis.Element = FakeNode;
    try {
        mod.processComment(comment);
        const afterFirst = counter.writes;
        assert.ok(afterFirst > 0, 'the first pass must normalize the comment');
        assert.equal(comment.dataset.ytkitChat, '1');

        mod.processComment(comment);
        assert.equal(counter.writes, afterFirst,
            'a second pass over an unchanged comment must write no styles');

        // Polymer re-renders replace children while keeping the host, so a
        // host-only marker is not enough — a stripped child must re-normalize.
        main.style.removeProperty('display');
        mod.processComment(comment);
        assert.ok(counter.writes > afterFirst,
            'a comment whose subtree lost its stamps must be normalized again');
    } finally {
        if (originalElement === undefined) delete globalThis.Element;
        else globalThis.Element = originalElement;
    }
});

test('teardown removes the inline styles the normalize passes wrote', () => {
    // The normalize passes write ~30 !important inline properties per comment.
    // cleanupRuntimeDom didn't remove them, so
    // toggling the feature off left native comments with 24px avatars and
    // forced flex layout until Polymer re-rendered or the page reloaded.
    const src = require('node:fs').readFileSync(
        require('node:path').join(__dirname, '..', '..', 'extension', 'features', 'chat-style-comments', 'index.js'),
        'utf8'
    );
    assert.match(src, /function setManagedStyle\(node, key, value\)/,
        'inline writes must be recorded as they are made');
    assert.match(src, /node\.setAttribute\(MANAGED_STYLE_ATTR, recorded\.join\(','\)\)/,
        'the property names must be recorded on the element itself, not a hand-kept list');
    assert.match(src, /function cleanupRuntimeDom\(doc\) \{\s*clearManagedStyles\(doc\);/,
        'teardown must strip the recorded properties first');
    assert.match(src, /forEach\(\(key\) => node\.style\.removeProperty\(key\)\)/,
        'exactly the recorded properties must be removed');
    assert.ok(!/\bcomment\.style\.setProperty\(/.test(src),
        'no normalize write may bypass the recorder');
});

test('chat-style comments are legible on YouTube light theme', () => {
    const src = require('node:fs').readFileSync(
        require('node:path').join(__dirname, '..', '..', 'extension', 'features', 'chat-style-comments', 'index.js'),
        'utf8'
    );
    for (const selector of [
        'ytd-comment-view-model #content-text',
        'ytd-comment-view-model .published-time-text',
        'ytd-commentbox #contenteditable-root',
    ]) {
        assert.ok(src.includes(`html:not([dark]) ${selector}`),
            `${selector} must have a light-theme override (it paints white-alpha text on the page background)`);
    }
});

// ── Vote badge ──────────────────────────────────────────────────────────
//
// The restyle hides YouTube's own #like-button and #vote-count-middle. The
// badge is the replacement, and it was lost when this feature was peeled out
// of the monolith: the CSS and all three removal paths came across, the
// constructor did not. These drive the real constructor against a fixture that
// implements exactly what it touches, so a second loss fails here rather than
// silently shipping a comment section with no like affordance.

function fakeElement(doc, tag) {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const el = {
        tagName: String(tag).toUpperCase(),
        ownerDocument: doc,
        children: [],
        textContent: '',
        title: '',
        dataset: {},
        style: { setProperty() {}, getPropertyValue: () => '' },
        matches: () => false,
        querySelectorAll: () => [],
        classList: {
            add: (n) => classes.add(n),
            remove: (n) => classes.delete(n),
            contains: (n) => classes.has(n),
            toggle: (n, force) => {
                const next = force === undefined ? !classes.has(n) : !!force;
                if (next) classes.add(n); else classes.delete(n);
                return next;
            }
        },
        get className() { return [...classes].join(' '); },
        set className(v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => classes.add(c)); },
        setAttribute: (n, v) => attrs.set(n, String(v)),
        getAttribute: (n) => (attrs.has(n) ? attrs.get(n) : null),
        removeAttribute: (n) => attrs.delete(n),
        hasAttribute: (n) => attrs.has(n),
        closest: () => null,
        appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
        after(node) {
            const parent = this.parentNode;
            if (!parent) return;
            parent.children.splice(parent.children.indexOf(this) + 1, 0, node);
            node.parentNode = parent;
        },
        remove() {
            const parent = this.parentNode;
            if (!parent) return;
            parent.children.splice(parent.children.indexOf(this), 1);
            this.parentNode = null;
        },
        addEventListener(type, fn) { listeners.set(type, fn); },
        dispatch(type, event = {}) {
            const fn = listeners.get(type);
            if (!fn) return false;
            fn({ stopPropagation() {}, preventDefault() {}, ...event });
            return true;
        },
        hasListener: (type) => listeners.has(type),
        querySelector() { return null; }
    };
    return el;
}

function fakeDoc() {
    const doc = {};
    doc.createElement = (tag) => fakeElement(doc, tag);
    doc.createElementNS = (_ns, tag) => fakeElement(doc, tag);
    return doc;
}

// A comment host that answers only the selectors the constructor asks for.
// Anything else returns null, so a constructor that starts depending on a new
// selector shows up as a null rather than a silent pass.
function fakeComment({ vote = '', liked = false, hasLikeButton = true } = {}) {
    const doc = fakeDoc();
    const authorText = fakeElement(doc, 'a');
    const host = fakeElement(doc, 'ytd-comment-view-model');
    host.appendChild(authorText);
    const likeButton = fakeElement(doc, 'button');
    likeButton.clicks = 0;
    likeButton.click = () => { likeButton.clicks += 1; };
    const voteEl = fakeElement(doc, 'span');
    voteEl.textContent = vote;

    host.querySelector = (selector) => {
        if (selector === '#author-text') return authorText;
        if (selector === '#vote-count-middle') return vote ? voteEl : null;
        if (selector === '#like-button button[aria-pressed="true"]') return liked ? likeButton : null;
        if (selector.startsWith('#like-button button')) return hasLikeButton ? likeButton : null;
        if (selector === '.ytkit-vote-badge') return host.children.find(c => c.classList.contains('ytkit-vote-badge')) || null;
        return null;
    };
    const recycle = (next) => { vote = next.vote; liked = next.liked; voteEl.textContent = vote; };
    return { host, authorText, likeButton, doc, recycle };
}

test('the vote badge is actually built, next to the author name', () => {
    const { mod } = loadModule();
    const { host, authorText } = fakeComment({ vote: '412' });
    const badge = mod.buildVoteBadge(host, (_k, fallback) => fallback);

    assert.ok(badge, 'buildVoteBadge must return the badge it created');
    assert.equal(badge.className, 'ytkit-vote-badge');
    assert.equal(host.children[host.children.indexOf(authorText) + 1], badge,
        'the badge must sit immediately after the author name');
    assert.equal(badge.children.map(c => c.textContent).join(''), '412',
        'the badge must show the comment vote count');
    assert.ok(badge.children.some(c => c.tagName === 'SVG'), 'the badge must carry the thumb icon');
});

test('the vote badge reflects and toggles the like state', () => {
    const { mod } = loadModule();
    const { host, likeButton } = fakeComment({ vote: '5', liked: true });
    const badge = mod.buildVoteBadge(host, (_k, fallback) => fallback);

    assert.equal(badge.classList.contains('ytkit-liked'), true,
        'an already-liked comment must render the badge in its liked state');
    assert.equal(badge.getAttribute('aria-pressed'), 'true');

    badge.dispatch('click');
    assert.equal(likeButton.clicks, 1, 'clicking the badge must click YouTube\'s own like button');
    assert.equal(badge.classList.contains('ytkit-liked'), false, 'the badge must un-toggle on the second state');
    assert.equal(badge.getAttribute('aria-pressed'), 'false');
});

test('the vote badge is keyboard operable', () => {
    const { mod } = loadModule();
    const { host, likeButton } = fakeComment({ vote: '1' });
    const badge = mod.buildVoteBadge(host, (_k, fallback) => fallback);

    assert.equal(badge.getAttribute('role'), 'button');
    assert.equal(badge.getAttribute('tabindex'), '0');
    badge.dispatch('keydown', { key: 'Enter' });
    assert.equal(likeButton.clicks, 1, 'Enter must activate the badge');
    badge.dispatch('keydown', { key: ' ' });
    assert.equal(likeButton.clicks, 2, 'Space must activate the badge');
    badge.dispatch('keydown', { key: 'a' });
    assert.equal(likeButton.clicks, 2, 'an unrelated key must not activate the badge');
});

test('the vote badge hides a zero count and routes its labels through t()', () => {
    const { mod } = loadModule();
    const seen = [];
    const translate = (key, fallback) => { seen.push(key); return fallback; };

    const zero = fakeComment({ vote: '0' });
    const zeroBadge = mod.buildVoteBadge(zero.host, translate);
    assert.equal(zeroBadge.children.map(c => c.textContent).join(''), '',
        'a zero vote count must render as an icon with no number');

    const counted = fakeComment({ vote: '9' });
    mod.buildVoteBadge(counted.host, translate);
    assert.ok(seen.includes('ui_commentLikeBadge'),
        'the badge label must come from a locale key, not a hardcoded literal');
    assert.ok(seen.includes('ui_commentLikeBadgeCountAriaTpl'),
        'the counted accessible name must come from a locale key');
});

test('a comment with no author anchor yields no badge instead of throwing', () => {
    const { mod } = loadModule();
    const doc = fakeDoc();
    const host = fakeElement(doc, 'ytd-comment-view-model');
    assert.equal(mod.buildVoteBadge(host, (_k, f) => f), null);
});

test('processComment leaves an unchanged badge alone and repaints it on a recycled comment host', () => {
    const { mod } = loadModule();
    // Adding or removing a node is a page change, and every page change runs
    // this pass again: a badge rebuilt each time rebuilt itself forever.
    // YouTube also reuses comment hosts as you scroll, so a kept badge must
    // still pick up the new comment's count and liked state.
    const first = fakeComment({ vote: '100' });
    // processComment also runs the two normalize passes, which walk a much
    // wider slice of the comment subtree than the badge does. Hand those a
    // throwaway element so this test stays about the badge; the strict
    // fixture above is what pins the constructor's own selector list.
    const strict = first.host.querySelector;
    first.host.querySelector = (selector) => strict(selector)
        || (selector.startsWith('#like-button') ? null : fakeElement(first.doc, 'div'));
    const priorElement = globalThis.Element;
    globalThis.Element = function Element() {};
    Object.defineProperty(globalThis.Element, Symbol.hasInstance, { value: () => true });
    try {
        mod.processComment(first.host, { t: (_k, f) => f });
        const badges = first.host.children.filter(c => c.classList.contains('ytkit-vote-badge'));
        assert.equal(badges.length, 1, 'the first pass must leave exactly one badge');
        assert.equal(badges[0].children.map(c => c.textContent).join(''), '100');

        const count = badges[0].children[badges[0].children.length - 1];
        let writes = 0;
        let text = count.textContent;
        Object.defineProperty(count, 'textContent', { get: () => text, set: (v) => { writes += 1; text = String(v); } });
        const badgeNow = () => first.host.children.filter(c => c.classList.contains('ytkit-vote-badge'));
        mod.processComment(first.host, { t: (_k, f) => f });
        assert.equal(badgeNow().length, 1, 'a second pass must not stack a second badge');
        assert.ok(badgeNow()[0] === badges[0], 'an unchanged comment must keep the badge it has');
        assert.equal(writes, 0, 'an unchanged count must not be written again');

        first.recycle({ vote: '7', liked: true });
        mod.processComment(first.host, { t: (_k, f) => f });
        assert.equal(badgeNow().length, 1);
        assert.equal(text, '7', 'a recycled host must show the new comment\'s count');
        assert.equal(badgeNow()[0].getAttribute('aria-pressed'), 'true');
        assert.equal(badgeNow()[0].classList.contains('ytkit-liked'), true);
        assert.match(badgeNow()[0].getAttribute('aria-label'), /7/);

        first.recycle({ vote: '0', liked: false });
        mod.processComment(first.host, { t: (_k, f) => f });
        assert.equal(text, '', 'a comment nobody liked shows no number');
        assert.equal(badgeNow()[0].getAttribute('aria-pressed'), 'false');
        assert.equal(badgeNow()[0].classList.contains('ytkit-liked'), false);

        // YouTube redrew the author row: the badge that sat in it is gone from
        // that row, so the comment gets a new one beside the new name.
        const stray = badgeNow()[0];
        first.authorText.parentNode = fakeElement(first.doc, 'div');
        first.authorText.parentNode.children.push(first.authorText);
        mod.processComment(first.host, { t: (_k, f) => f });
        assert.equal(first.host.children.includes(stray), false, 'the stray badge must go');
        assert.equal(first.authorText.parentNode.children[1].className, 'ytkit-vote-badge');
    } finally {
        if (priorElement === undefined) delete globalThis.Element;
        else globalThis.Element = priorElement;
    }
});

test('the restyle hides YouTube\'s own like affordance, so the badge is load-bearing', () => {
    // If this CSS ever stops hiding the native controls the badge becomes
    // redundant rather than essential. Pin the dependency so the two move
    // together.
    const { mod } = loadModule();
    const css = mod.buildCommentRestyleCss();
    assert.match(css, /ytd-comment-engagement-bar #like-button[^}]*display:none/,
        'the restyle must hide the native like button');
    assert.match(css, /ytd-comment-engagement-bar #vote-count-middle|#vote-count-middle[^}]*display:none/,
        'the restyle must hide the native vote count');
    assert.match(css, /\.ytkit-vote-badge\{/, 'the replacement badge must be styled');
});

test('buildPremiumCommentsCss and buildPremiumInteractionCss provide light-theme surfaces without watch-restyle', () => {
    const { mod } = loadModule();
    const premiumCss = mod.buildPremiumCommentsCss();
    const interactionCss = mod.buildPremiumInteractionCss({ tooltipZ: 70002 });

    assert.match(premiumCss, /html:not\(\[dark\]\)\s+#comments ytd-comments#comments:not\(\[hidden\]\)/);
    assert.match(premiumCss, /html:not\(\[dark\]\)\s+#comments ytd-comments-header-renderer #count/);
    assert.match(premiumCss, /html:not\(\[dark\]\)\s+#comments ytd-comment-view-model,\s*\n\s*html:not\(\[dark\]\)\s+#comments ytd-comment-renderer/);

    assert.match(interactionCss, /html:not\(\[dark\]\)\s+#comments ytd-comment-view-model #author-text/);
    assert.match(interactionCss, /html:not\(\[dark\]\)\s+#comments ytd-comment-replies-renderer ytd-comment-view-model/);
    assert.match(interactionCss, /html:not\(\[dark\]\)\s+#comments \.ytkit-comment-search\s*\{/);
    assert.match(interactionCss, /html:not\(\[dark\]\)\s+#comments ytd-comment-simplebox-renderer #placeholder-area/);
    assert.match(interactionCss, /html:not\(\[dark\]\):not\(\.ytkit-watch-restyle\)\s+#comments ytd-comment-engagement-bar #toolbar button:hover/);
    assert.match(interactionCss, /svg\[fill="none"\], svg\[fill="none"\] path, path\[fill="none"\]\)[\s\S]*fill: none !important/);
    assert.match(interactionCss, /html:not\(\[dark\]\)\s+#comments\s*\{[\s\S]*--ytkit-reply-text:/);
});
