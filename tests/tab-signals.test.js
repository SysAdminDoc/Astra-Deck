'use strict';

// Pause Other Tabs and the picture-in-picture handoff used BroadcastChannels
// named 'ytkit-pause-sync' and 'ytkit-pip-ownership'. A BroadcastChannel is
// per origin, so any script on youtube.com could open the same name and pause
// every tab or take PiP away. The diagnostics rode DOM CustomEvents the page
// could dispatch too. Both now use paths page script can't reach: tab signals
// through extension storage, and an in-world event bus.

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const storagePath = path.join(repoRoot, 'extension', 'core', 'storage.js');
const envPath = path.join(repoRoot, 'extension', 'core', 'env.js');
const PREFIX = '_ytkitTabSignal:';
const plain = (value) => JSON.parse(JSON.stringify(value));

/** Tabs sharing one chrome.storage.local, each reporting changes the way chrome does. */
function createStore() {
    const store = { data: {}, tabs: [], removed: [] };
    store.apply = (changes) => {
        for (const tab of store.tabs) tab.report(changes);
    };
    store.settle = () => new Promise((resolve) => setImmediate(resolve));
    return store;
}

function loadTab(store, { scope = 'regular', refuse = false } = {}) {
    let listener = null;
    const pageEvents = new EventTarget();
    const context = vm.createContext({
        console: { warn() {}, error() {} },
        CustomEvent,
        addEventListener: (...args) => pageEvents.addEventListener(...args),
        removeEventListener: (...args) => pageEvents.removeEventListener(...args),
        dispatchEvent: (event) => pageEvents.dispatchEvent(event),
        setTimeout,
        clearTimeout,
        crypto: globalThis.crypto,
        chrome: {
            storage: {
                local: {
                    get: async () => ({}),
                    set: async (writes) => {
                        if (refuse) throw new Error('Extension context invalidated.');
                        const changes = {};
                        for (const [key, value] of Object.entries(writes)) {
                            changes[key] = { newValue: plain(value) };
                            if (key in store.data) changes[key].oldValue = store.data[key];
                            store.data[key] = plain(value);
                        }
                        store.apply(changes);
                    },
                    remove: async (key) => {
                        store.removed.push(key);
                        const oldValue = store.data[key];
                        delete store.data[key];
                        store.apply({ [key]: { oldValue } });
                    }
                },
                onChanged: { addListener: (fn) => { listener = fn; } }
            }
        }
    });
    context.globalThis = context;
    context.window = context;
    context.YTKitCore = { hasExtensionContext: () => true, privateContextState: () => scope };
    vm.runInContext(fs.readFileSync(storagePath, 'utf8'), context);
    const core = context.YTKitCore;
    core.installStorageChangeListener();
    const storageChanges = [];
    core.onStorageChanged(({ changes }) => storageChanges.push(...Object.keys(changes)));
    const tab = {
        core,
        context,
        pageEvents,
        storageChanges,
        report: (changes) => listener(plain(changes), 'local'),
        received(channel) {
            const got = [];
            core.onTabSignal(channel, (payload) => got.push(payload));
            return got;
        }
    };
    store.tabs.push(tab);
    return tab;
}

test('a tab signal reaches the other tabs and not the sender', async () => {
    const store = createStore();
    const a = loadTab(store);
    const b = loadTab(store);
    const atA = a.received('pause-sync');
    const atB = b.received('pause-sync');

    assert.equal(await a.core.postTabSignal('pause-sync', 'pause'), true);
    assert.deepEqual(atB, ['pause'], 'the other tab hears it');
    assert.deepEqual(atA, [], 'the sender never pauses itself');

    // Signals are momentary: they never show up as a settings change.
    assert.deepEqual(b.storageChanges, [], 'storage subscribers never see the signal key');
    assert.ok(Object.keys(store.data).every((key) => key.startsWith(PREFIX)));
});

test('the same signal sent twice is delivered twice', async () => {
    // chrome.storage reports nothing for a write that leaves the value as it
    // was, so every signal has to carry something new.
    const store = createStore();
    const a = loadTab(store);
    const b = loadTab(store);
    const atB = b.received('pause-sync');
    const seen = [];
    const realApply = store.apply;
    store.apply = (changes) => {
        seen.push(changes);
        realApply(changes);
    };

    await a.core.postTabSignal('pause-sync', 'pause');
    await a.core.postTabSignal('pause-sync', 'pause');
    assert.deepEqual(atB, ['pause', 'pause']);
    const [first, second] = seen.map((changes) => changes[`${PREFIX}pause-sync`].newValue);
    assert.notDeepEqual(first, second, 'two sends must not write an identical value');
});

test('private and regular windows do not signal each other', async () => {
    const store = createStore();
    const regular = loadTab(store, { scope: 'regular' });
    const otherRegular = loadTab(store, { scope: 'regular' });
    const incognito = loadTab(store, { scope: 'private' });
    const userscript = loadTab(store, { scope: 'unknown' });
    const atRegular = regular.received('pause-sync');
    const atOtherRegular = otherRegular.received('pause-sync');
    const atIncognito = incognito.received('pause-sync');
    const atUserscript = userscript.received('pause-sync');

    await incognito.core.postTabSignal('pause-sync', 'pause');
    assert.deepEqual(atRegular, [], 'a private window must not pause a regular one');
    assert.deepEqual(atOtherRegular, []);
    assert.deepEqual(atUserscript, ['pause'], "a tab that can't tell takes every signal");
    await store.settle();
    assert.deepEqual(store.removed, [`${PREFIX}pause-sync`], "a private window's signal does not stay on disk");

    await regular.core.postTabSignal('pause-sync', 'pause');
    assert.deepEqual(atOtherRegular, ['pause']);
    assert.deepEqual(atIncognito, [], 'and a regular window must not pause a private one');
});

test('a refused write resolves false instead of throwing', async () => {
    const store = createStore();
    const tab = loadTab(store, { refuse: true });
    assert.equal(await tab.core.postTabSignal('pause-sync', 'pause'), false);
    assert.equal(await tab.core.postTabSignal('', 'pause'), false, 'a nameless signal is refused');
});

test('an unsubscribed listener hears nothing more', async () => {
    const store = createStore();
    const a = loadTab(store);
    const b = loadTab(store);
    const got = [];
    const off = b.core.onTabSignal('pip-ownership', (payload) => got.push(payload));
    await a.core.postTabSignal('pip-ownership', 'claim');
    off();
    await a.core.postTabSignal('pip-ownership', 'claim');
    assert.deepEqual(got, ['claim']);
});

test('page script cannot forge a tab signal', async () => {
    const store = createStore();
    const a = loadTab(store);
    const b = loadTab(store);
    const atB = b.received('pause-sync');

    // Everything a page script on youtube.com can reach: the old channel names
    // on a BroadcastChannel and DOM events on window.
    const page = new BroadcastChannel('ytkit-pause-sync');
    const pip = new BroadcastChannel('ytkit-pip-ownership');
    try {
        page.postMessage('pause');
        pip.postMessage('claim');
        b.pageEvents.dispatchEvent(new CustomEvent('ytkit-pause-sync', { detail: 'pause' }));
        b.pageEvents.dispatchEvent(new CustomEvent(`${PREFIX}pause-sync`, { detail: { payload: 'pause' } }));
        await store.settle();
        await store.settle();
    } finally {
        page.close();
        pip.close();
    }
    assert.deepEqual(atB, [], 'only a write to extension storage carries a tab signal');

    await a.core.postTabSignal('pause-sync', 'pause');
    assert.deepEqual(atB, ['pause'], 'while the real path still works');
});

/** env.js in a page whose window is a real EventTarget. */
function loadEnv() {
    const pageWindow = new EventTarget();
    const context = vm.createContext({
        console: { warn() {}, error() {} },
        window: pageWindow,
        document: new EventTarget(),
        chrome: { runtime: { id: 'test' } }
    });
    context.globalThis = context;
    pageWindow.top = pageWindow;
    pageWindow.location = { pathname: '/watch' };
    vm.runInContext(fs.readFileSync(envPath, 'utf8'), context);
    return { core: context.YTKitCore, pageWindow, pageDocument: context.document };
}

test('page script cannot forge the diagnostic events', () => {
    const { core, pageWindow, pageDocument } = loadEnv();
    const heard = [];
    for (const type of ['ytkit-selector-miss', 'ytkit-mutation-rule-circuit-open', 'ytkit-comment-filter']) {
        core.onIsolatedEvent(type, (event) => heard.push(event));
        pageWindow.dispatchEvent(new CustomEvent(type, { detail: { forged: true } }));
        pageDocument.dispatchEvent(new CustomEvent(type, { detail: { forged: true } }));
    }
    assert.deepEqual(heard, [], 'a DOM event of the same name reaches nothing');

    core.emitIsolatedEvent('ytkit-selector-miss', { key: 'player' });
    assert.equal(heard.length, 1, 'the in-world emitter does');
    assert.equal(heard[0].type, 'ytkit-selector-miss');
    assert.deepEqual(plain(heard[0].detail), { key: 'player' });
    assert.ok(Object.isFrozen(heard[0]), 'one listener cannot rewrite what the next one sees');
});

test('a failing diagnostic listener does not stop the others', () => {
    const { core } = loadEnv();
    const heard = [];
    core.onIsolatedEvent('ytkit-selector-miss', () => { throw new Error('boom'); });
    const off = core.onIsolatedEvent('ytkit-selector-miss', (event) => heard.push(event.detail));
    assert.doesNotThrow(() => core.emitIsolatedEvent('ytkit-selector-miss', 1));
    off();
    core.emitIsolatedEvent('ytkit-selector-miss', 2);
    assert.deepEqual(heard, [1], 'the unsubscribed listener hears nothing more');
    assert.doesNotThrow(() => core.emitIsolatedEvent('nobody-listens', null));
});
