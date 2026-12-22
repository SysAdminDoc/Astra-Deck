'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const HOST_SOURCE = fs.readFileSync(path.join(ROOT, 'userscript', 'host.js'), 'utf8');

function makeNode(tag) {
    const listeners = new Map();
    const attrs = new Map();
    const node = {
        tagName: String(tag).toUpperCase(),
        id: '',
        type: '',
        textContent: '',
        style: {},
        dataset: {},
        children: [],
        open: false,
        isConnected: true,
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        hasAttribute(k) { return attrs.has(k); },
        removeAttribute(k) { attrs.delete(k); },
        appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
        append(...items) { for (const item of items) this.appendChild(item); },
        remove() {
            this.isConnected = false;
            if (this.parentNode) {
                const idx = this.parentNode.children.indexOf(this);
                if (idx >= 0) this.parentNode.children.splice(idx, 1);
            }
        },
        showModal() { this.open = true; },
        close() { this.open = false; },
        focus() { this._focused = true; },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
        },
        dispatch(type, ev = {}) {
            for (const fn of listeners.get(type) || []) fn(ev);
        },
        find(predicate) {
            if (predicate(this)) return this;
            for (const child of this.children) {
                const found = child.find?.(predicate);
                if (found) return found;
            }
            return null;
        },
        findAll(predicate, out = []) {
            if (predicate(this)) out.push(this);
            for (const child of this.children) child.findAll?.(predicate, out);
            return out;
        }
    };
    return node;
}

function bootUserscriptHost({ withBody = true, confirmFn = undefined, initialGrants = [] } = {}) {
    const store = new Map();
    if (initialGrants.length) store.set('__astraDeck.grantedOrigins', [...initialGrants]);
    const body = withBody ? makeNode('body') : null;
    const docEl = makeNode('html');
    const loc = {
        href: 'https://www.youtube.com/watch?v=test',
        hostname: 'www.youtube.com',
        pathname: '/watch',
        origin: 'https://www.youtube.com'
    };
    const doc = {
        readyState: 'complete',
        documentElement: docEl,
        head: makeNode('head'),
        body,
        activeElement: null,
        createElement: (tag) => makeNode(tag),
        addEventListener() {},
        dispatchEvent() {}
    };
    const win = {
        location: loc,
        document: doc,
        addEventListener() {}
    };
    if (confirmFn) win.confirm = confirmFn;

    let capturedBgChrome = null;
    const sandbox = {
        console: { log() {}, warn() {}, error() {}, info() {} },
        URL,
        TextEncoder,
        TextDecoder,
        Date,
        Map,
        Set,
        Promise,
        performance: { now: () => 0 },
        setTimeout: () => 0,
        clearTimeout: () => {},
        location: loc,
        document: doc,
        window: win,
        __astraDeckUserscriptModules: {
            'background.js': (_g, _s, _w, chromeApi) => { capturedBgChrome = chromeApi; }
        },
        ASTRA_DECK_BUILD: {
            version: '4.114.0',
            runtimeId: 'test-userscript',
            profile: 'github-full',
            permissions: ['storage'],
            hostPermissions: ['https://www.youtube.com/*'],
            optionalHostPermissions: ['https://api.openai.com/*', 'https://sponsor.ajay.app/*'],
            requiredModules: [],
            entryModules: [],
            locales: ['en'],
            defaultLocale: 'en',
            messages: { en: {} },
            css: { early: '' },
            modules: { backgroundCore: [], background: 'background.js', bridgeToken: '', mainWorld: '', runtime: [], liveChat: [] },
            manifest: { version: '4.114.0', optional_host_permissions: ['https://api.openai.com/*', 'https://sponsor.ajay.app/*'] }
        },
        GM_getValue: (k, d) => (store.has(k) ? store.get(k) : d),
        GM_setValue: (k, v) => { store.set(k, v); },
        GM_deleteValue: (k) => { store.delete(k); },
        GM_listValues: () => Array.from(store.keys()),
        GM_xmlhttpRequest: () => {},
        GM_info: { script: { version: '4.114.0', connects: [] } }
    };
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    vm.runInNewContext(HOST_SOURCE, sandbox, { filename: 'userscript/host.js' });
    return { chrome: capturedBgChrome, store, body };
}

test('userscript permissions.request prompts via modal dialog, lists origins, and denies without persisting on Cancel', async () => {
    const { chrome, store, body } = bootUserscriptHost({ withBody: true });
    const addedEvents = [];
    chrome.permissions.onAdded.addListener((ev) => addedEvents.push(ev));

    const pending = chrome.permissions.request({ origins: ['https://api.openai.com/*'] });
    await new Promise((resolve) => setImmediate(resolve));
    const dialog = body.find((n) => n.id === 'ytkit-host-consent-dialog');
    assert.ok(dialog && dialog.open, 'consent dialog must open modally');
    const items = dialog.findAll((n) => n.tagName === 'LI').map((n) => n.textContent);
    assert.deepEqual(items, ['https://api.openai.com/*']);

    const denyBtn = dialog.find((n) => n.dataset?.action === 'deny');
    denyBtn.dispatch('click');
    const granted = await pending;
    assert.equal(granted, false);
    assert.equal(store.has('__astraDeck.grantedOrigins'), false, 'declined grant must not persist');
    assert.equal(addedEvents.length, 0, 'declined grant must not emit onAdded');
});

test('userscript permissions.request persists grant on Allow and skips re-prompting when already granted', async () => {
    const { chrome, store, body } = bootUserscriptHost({ withBody: true });
    const addedEvents = [];
    chrome.permissions.onAdded.addListener((ev) => addedEvents.push(ev));

    const pending = chrome.permissions.request({ origins: ['https://sponsor.ajay.app/*'] });
    await new Promise((resolve) => setImmediate(resolve));
    const dialog = body.find((n) => n.id === 'ytkit-host-consent-dialog');
    assert.ok(dialog && dialog.open);
    const allowBtn = dialog.find((n) => n.dataset?.action === 'allow');
    allowBtn.dispatch('click');
    assert.equal(await pending, true);
    assert.deepEqual(Array.from(store.get('__astraDeck.grantedOrigins')), ['https://sponsor.ajay.app/*']);
    assert.equal(addedEvents.length, 1);

    // Second request for the same origin resolves immediately with no new dialog
    const second = await chrome.permissions.request({ origins: ['https://sponsor.ajay.app/*'] });
    assert.equal(second, true);
    assert.equal(body.find((n) => n.id === 'ytkit-host-consent-dialog'), null);
});

test('userscript permissions.request falls back to confirm() without body and fails closed when non-interactive', async () => {
    const prompts = [];
    const envConfirm = bootUserscriptHost({
        withBody: false,
        confirmFn: (msg) => { prompts.push(msg); return true; }
    });
    assert.equal(await envConfirm.chrome.permissions.request({ origins: ['https://api.openai.com/*'] }), true);
    assert.equal(prompts.length, 1);
    assert.match(prompts[0], /https:\/\/api\.openai\.com\/\*/);

    const envHeadless = bootUserscriptHost({ withBody: false, confirmFn: undefined });
    assert.equal(await envHeadless.chrome.permissions.request({ origins: ['https://api.openai.com/*'] }), false);
    assert.equal(envHeadless.store.has('__astraDeck.grantedOrigins'), false);
});
