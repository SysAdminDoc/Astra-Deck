'use strict';

// Regression coverage for the extraction of the StorageManager
// cache+debounce layer out of ytkit.js into
// extension/core/storage-manager.js (exported as createStorageCache).
//
// Disambiguation reminder: this is the HIGH-LEVEL convenience layer that
// sits on top of core/storage.js (the LOW-LEVEL chrome.storage wrapper).
// The two used to share a name; the factory's export is now
// createStorageCache so the layer boundary is explicit.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const repoRoot = path.join(__dirname, '..');
const corePath = path.join(repoRoot, 'extension', 'core', 'storage-manager.js');
const ytkitPath = path.join(repoRoot, 'extension', 'ytkit.js');
const manifestPath = path.join(repoRoot, 'extension', 'manifest.json');
const { runtimeModules } = require('./helpers/source');

function loadFactoryIntoFreshGlobal() {
    globalThis.YTKitCore = {};
    const src = fs.readFileSync(corePath, 'utf8');
    (0, eval)(src);
    if (typeof globalThis.YTKitCore.createStorageCache !== 'function') {
        throw new Error('createStorageCache not attached to YTKitCore');
    }
    return globalThis.YTKitCore.createStorageCache;
}

function makeBackingStore() {
    const store = {};
    const writeLog = [];
    return {
        store,
        writeLog,
        storageRead: (key, defaultVal) =>
            Object.prototype.hasOwnProperty.call(store, key) ? store[key] : defaultVal,
        storageWrite: (key, value, options = {}) => {
            store[key] = value;
            writeLog.push({ kind: 'single', key, value, options });
            return Promise.resolve();
        },
        storageWriteMany: (entries, options = {}) => {
            Object.assign(store, entries);
            writeLog.push({ kind: 'many', entries: { ...entries }, options });
            return Promise.resolve();
        },
        flushPendingStorageWrites: () => Promise.resolve()
    };
}

test('createStorageCache exposes the StorageManager API used by ytkit.js', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const cache = factory({});
    for (const method of [
        '_serialize',
        '_rememberLocalWrite',
        'consumeLocalEcho',
        'get',
        'set',
        '_scheduleSave',
        '_flush',
        'setSync',
        'syncFromExternal',
        '_initUnloadFlush'
    ]) {
        assert.equal(typeof cache[method], 'function', `${method} should exist on the manager`);
    }
    assert.ok(cache._cache && typeof cache._cache === 'object');
    assert.ok(cache._dirty instanceof Set);
});

test('get() reads through to the backing store on cold cache, then memoizes', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const backing = makeBackingStore();
    backing.store.foo = 42;
    const cache = factory(backing);
    assert.equal(cache.get('foo'), 42);
    backing.store.foo = 99; // mutate backing AFTER cache primed
    assert.equal(cache.get('foo'), 42, 'expected memoized value, not refreshed read');
});

test('set() + _flush() emits a single storageWriteMany call for all dirty keys', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const backing = makeBackingStore();
    const cache = factory({ ...backing, getSaveDebounceMs: () => 0 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache._flush();
    const many = backing.writeLog.find(e => e.kind === 'many');
    assert.ok(many, 'expected a storageWriteMany call');
    assert.deepEqual(many.entries, { a: 1, b: 2 });
    assert.equal(many.options.immediate, true);
});

test('setSync() bypasses dirty set and writes through immediately', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const backing = makeBackingStore();
    const cache = factory(backing);
    cache.set('a', 1);  // becomes dirty
    cache.setSync('a', 9);  // should clear dirty
    assert.equal(cache._dirty.has('a'), false);
    const single = backing.writeLog.find(e => e.kind === 'single' && e.key === 'a');
    assert.ok(single);
    assert.equal(single.value, 9);
    assert.equal(single.options.immediate, true);
});

test('consumeLocalEcho returns true exactly once for a recently written value', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const cache = factory({});
    cache.set('k', { x: 1 });
    assert.equal(cache.consumeLocalEcho('k', { x: 1 }), true);
    assert.equal(cache.consumeLocalEcho('k', { x: 1 }), false, 'echo should be consumed');
});

test('consumeLocalEcho retains multiple queued snapshots for the same key', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const cache = factory({});
    cache._rememberLocalWrite('settings', { toggle: true });
    cache._rememberLocalWrite('settings', { toggle: false });

    assert.equal(cache.consumeLocalEcho('settings', { toggle: true }), true);
    assert.equal(cache.consumeLocalEcho('settings', { toggle: false }), true);
    assert.equal(cache.consumeLocalEcho('settings', { toggle: true }), false);
    assert.equal(cache._recentLocalWrites.has('settings'), false);
});

test('syncFromExternal updates cache without marking dirty (avoids write-back loop)', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const cache = factory({});
    cache.set('a', 1);  // dirty
    cache.syncFromExternal('a', 7);
    assert.equal(cache._cache.a, 7);
    assert.equal(cache._dirty.has('a'), false);
});

test('syncFromExternal with undefined deletes the cache entry', () => {
    const factory = loadFactoryIntoFreshGlobal();
    const cache = factory({});
    cache.set('a', 1);
    cache.syncFromExternal('a', undefined);
    assert.equal('a' in cache._cache, false);
});

test('manifest.json loads core/storage-manager.js BEFORE every ytkit.js entry', () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const isoBlocks = manifest.content_scripts.filter(b => runtimeModules(b).includes('ytkit.js'));
    assert.ok(isoBlocks.length >= 1, 'expected a ytkit.js content_script entry');
    for (const block of isoBlocks) {
        const scripts = runtimeModules(block);
        const idxCache = scripts.indexOf('core/storage-manager.js');
        const idxYtkit = scripts.indexOf('ytkit.js');
        assert.notEqual(idxCache, -1, 'core/storage-manager.js missing from content_scripts.js');
        assert.ok(idxCache < idxYtkit, 'core/storage-manager.js must load before ytkit.js');
        // Must load AFTER core/storage.js because the factory accessors
        // resolve at first-call against the low-level functions.
        const idxLowLevel = scripts.indexOf('core/storage.js');
        assert.notEqual(idxLowLevel, -1, 'core/storage.js (low-level) missing from content_scripts.js');
        assert.ok(idxLowLevel < idxCache,
            'core/storage.js must load BEFORE core/storage-manager.js so the high-level cache can reach the low-level functions');
    }
});

test('ytkit.js no longer declares the inline `const StorageManager = {` block', () => {
    const src = fs.readFileSync(ytkitPath, 'utf8');
    // The exact opening line of the OLD inline block.
    assert.equal(src.includes('const StorageManager = {\n        _cache: {},\n        _dirty: new Set(),'), false,
        'inline StorageManager block still present in ytkit.js');
    // The factory instantiation must be present.
    assert.ok(src.includes('createStorageCache('),
        'ytkit.js should instantiate StorageManager via the createStorageCache factory');
});

test('two managers on one window both flush their debounced writes on unload', () => {
    // The unload hook is installed once per window, and it used to close over
    // whichever manager installed it first; a second manager's dirty keys
    // never reached storage when the page went away.
    const factory = loadFactoryIntoFreshGlobal();
    const handlers = { window: {}, document: {} };
    const priorWindow = global.window;
    const priorDocument = global.document;
    const fakeWindow = { addEventListener: (type, fn) => { handlers.window[type] = fn; } };
    const fakeDocument = { addEventListener: (type, fn) => { handlers.document[type] = fn; } };
    try {
        global.window = fakeWindow;
        global.document = fakeDocument;
        const first = makeBackingStore();
        const second = makeBackingStore();
        const a = factory({ ...first, getSaveDebounceMs: () => 60000 });
        const b = factory({ ...second, getSaveDebounceMs: () => 60000 });
        a._initUnloadFlush();
        b._initUnloadFlush();
        a.set('fromA', 1);
        b.set('fromB', 2);
        try {
            handlers.window.beforeunload();
        } finally {
            clearTimeout(a._saveTimeout);
            clearTimeout(b._saveTimeout);
        }
        assert.deepEqual(first.writeLog.find(e => e.kind === 'many')?.entries, { fromA: 1 });
        assert.deepEqual(second.writeLog.find(e => e.kind === 'many')?.entries, { fromB: 2 },
            'the second manager must flush too');

        b.set('later', 3);
        handlers.document['yt-navigate-start']();
        assert.deepEqual(second.writeLog.filter(e => e.kind === 'many').at(-1).entries, { later: 3 });
        clearTimeout(b._saveTimeout);
    } finally {
        global.window = priorWindow;
        global.document = priorDocument;
    }
});

test('a save made while the page is going away is written at once', () => {
    // Watch time and the resume position save from their own pagehide
    // handlers. Those ran after the only unload flush (beforeunload), so the
    // value sat behind a 500 ms timer that died with the page: each tab close
    // dropped the last stretch of watch time and the final resume position.
    const factory = loadFactoryIntoFreshGlobal();
    const handlers = { window: {}, document: {} };
    const options = {};
    const priorWindow = global.window;
    const priorDocument = global.document;
    try {
        global.window = { addEventListener: (type, fn, opts) => { handlers.window[type] = fn; options[type] = opts; } };
        global.document = { addEventListener: (type, fn) => { handlers.document[type] = fn; } };
        const backing = makeBackingStore();
        const cache = factory({ ...backing, getSaveDebounceMs: () => 60000 });
        cache._initUnloadFlush();
        const written = () => backing.writeLog.filter(e => e.kind === 'many').map(e => e.entries);

        cache.set('queued', 1);
        assert.deepEqual(written(), [], 'an ordinary save waits for the debounce');
        assert.equal(options.pagehide?.capture, true, 'the page-hiding flag must be up before feature handlers run');
        handlers.window.pagehide();
        assert.deepEqual(written(), [{ queued: 1 }], 'pagehide flushes what was already queued');

        // A feature's own pagehide handler runs next and saves its last value.
        cache.set('resume', { time: 615 });
        assert.deepEqual(written(), [{ queued: 1 }, { resume: { time: 615 } }]);
        assert.equal(cache._saveTimeout, null, 'nothing is left waiting on a timer');

        // Back from the back/forward cache: saves are debounced again.
        handlers.window.pageshow();
        cache.set('later', 2);
        assert.equal(written().length, 2);
        clearTimeout(cache._saveTimeout);
    } finally {
        global.window = priorWindow;
        global.document = priorDocument;
    }
});
