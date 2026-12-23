'use strict';

// Hide Home Feed: Home keeps the search bar, the sidebar and one line with a
// button. early.css does the hiding off a class on <html>;
// core/early-switches.js adds it at document_start so nothing flashes, and
// features/home-feed owns it from there.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const HIDE = 'ytkit-hide-home-feed';
const SHOW = 'ytkit-show-home-feed';

function classList() {
    const set = new Set();
    return {
        set,
        add: (...names) => names.forEach((name) => set.add(name)),
        remove: (...names) => names.forEach((name) => set.delete(name)),
        contains: (name) => set.has(name)
    };
}

function node(tag) {
    return {
        tag,
        children: [],
        parentElement: null,
        listeners: {},
        textContent: '',
        className: '',
        append(...kids) { kids.forEach((kid) => { kid.parentElement = this; this.children.push(kid); }); },
        prepend(kid) { kid.parentElement = this; this.children.unshift(kid); },
        remove() {
            if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((kid) => kid !== this);
            this.parentElement = null;
        },
        addEventListener(type, fn) { this.listeners[type] = fn; },
        querySelector() { return null; }
    };
}

function loadFeature(pathname = '/') {
    const html = { classList: classList() };
    const home = node('ytd-browse');
    const state = { rule: null, waits: [], cancelled: 0, styles: [], removedRules: [] };
    const context = {
        window: { location: { pathname } },
        document: { documentElement: html, createElement: node }
    };
    context.globalThis = context;
    vm.runInNewContext(read('extension', 'features', 'home-feed', 'index.js'), context);
    const feature = context.YTKitFeatures.homeFeed.createHideHomeFeedFeature({
        injectStyle: (css, id, raw) => { state.styles.push([id, raw]); return { remove: () => state.styles.pop() }; },
        // The real one runs the rule at once, then on every navigation.
        addNavigateRule: (_id, fn) => { state.rule = fn; fn(); },
        removeNavigateRule: (id) => { state.removedRules.push(id); state.rule = null; },
        waitForElement: (selector, callback) => {
            state.waits.push(selector);
            callback(home);
            return () => { state.cancelled += 1; };
        }
    });
    const go = (next) => { context.window.location.pathname = next; state.rule(); };
    return { feature, html, home, state, go };
}

function loadEarly({ stored = {}, search = '' } = {}) {
    const html = { classList: classList() };
    const context = {
        YTKitCore: {},
        location: { pathname: '/', search },
        document: { documentElement: html },
        chrome: { runtime: {}, storage: { local: { get: () => Promise.resolve(stored) } } }
    };
    context.globalThis = context;
    vm.runInNewContext(read('extension', 'core', 'early-switches.js'), context);
    return { early: context.YTKitCore.earlyBridgeSwitches, html };
}

test('Home gets one line and a button, and the button brings the feed back until you leave', () => {
    const { feature, html, home, go } = loadFeature('/');
    feature.init();
    assert.ok(html.classList.contains(HIDE));
    assert.equal(home.children.length, 1);
    const note = home.children[0];
    assert.equal(note.className, 'ytkit-home-note');
    const [text, button] = note.children;
    assert.equal(text.textContent, 'Your Home feed is hidden.');
    assert.equal(button.textContent, 'Show feed this time');

    button.listeners.click();
    assert.ok(html.classList.contains(SHOW), 'the feed shows');
    go('/');
    assert.ok(html.classList.contains(SHOW), 'the Home button pressed on Home keeps it');
    assert.equal(home.children.length, 1, 'and never adds a second line');

    go('/watch');
    assert.ok(!html.classList.contains(SHOW), 'leaving ends "this time"');
    go('/');
    assert.ok(html.classList.contains(HIDE) && !html.classList.contains(SHOW), 'Home is empty again');
    assert.equal(home.children.length, 1);
});

test('a page other than Home is left alone, and turning it off takes everything back', () => {
    const { feature, html, home, state, go } = loadFeature('/watch');
    feature.init();
    assert.deepEqual(state.waits, [], 'nothing is looked for on a watch page');
    assert.equal(home.children.length, 0);
    go('/');
    assert.equal(home.children.length, 1);

    feature.destroy();
    assert.equal(html.classList.set.size, 0);
    assert.equal(home.children.length, 0);
    assert.equal(state.styles.length, 0);
    assert.deepEqual(state.removedRules, ['hideHomeFeed']);
});

test('the class is there as soon as storage answers, so the feed never paints first', async () => {
    const on = loadEarly({ stored: { ytSuiteSettings: { hideHomeFeed: true } } });
    await on.early.ready;
    assert.ok(on.html.classList.contains(HIDE));

    for (const settings of [undefined, null, {}, { hideHomeFeed: false }, { hideHomeFeed: 'true' }]) {
        const off = loadEarly({ stored: { ytSuiteSettings: settings } });
        await off.early.ready;
        assert.ok(!off.html.classList.contains(HIDE), JSON.stringify(settings));
    }
});

test('safe mode shows the feed, by link or by the stored switch', async () => {
    const settings = { hideHomeFeed: true };
    const link = loadEarly({ stored: { ytSuiteSettings: settings }, search: '?ytkit=safe' });
    await link.early.ready;
    assert.ok(!link.html.classList.contains(HIDE));
    const stored = loadEarly({ stored: { ytSuiteSettings: settings, ytkit_safe_mode: true } });
    await stored.early.ready;
    assert.ok(!stored.html.classList.contains(HIDE));
});

test('a feature that never started gives Home back', async () => {
    const stored = { ytSuiteSettings: { hideHomeFeed: true } };
    const failed = loadEarly({ stored });
    await failed.early.ready;
    failed.early.settle(() => false);
    assert.ok(!failed.html.classList.contains(HIDE));

    const started = loadEarly({ stored });
    await started.early.ready;
    started.early.settle((id) => id === 'hideHomeFeed');
    assert.ok(started.html.classList.contains(HIDE));

    const late = loadEarly({ stored });
    late.early.settle(() => false);
    await late.early.ready;
    assert.ok(!late.html.classList.contains(HIDE), 'storage answering after the runtime gave up adds nothing');
});

test('the hide keeps the line, the sidebar and every other page', () => {
    const css = read('extension', 'early.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = css.match(/[^{}]*ytkit-hide-home-feed[^{}]*\{[^}]*\}/g) || [];
    assert.equal(rules.length, 1);
    const selectors = rules[0].slice(0, rules[0].indexOf('{')).split(/,\s*\n/).map((part) => part.trim());
    assert.deepEqual(selectors, [
        `html.${HIDE}:not(.${SHOW}) ytd-browse[page-subtype="home"] > :not(.ytkit-home-note)`,
        `html.${HIDE}:not(.${SHOW}) #home-container-skeleton`
    ]);
    assert.match(rules[0], /display: none !important/);
});
