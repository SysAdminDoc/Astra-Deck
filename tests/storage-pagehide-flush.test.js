'use strict';

// Watch time and the resume position make their last save from a pagehide
// handler. Two things kept those saves from landing: the cache layer held
// them behind a 500 ms timer (tests/core-storage-manager.test.js), and this
// layer queued a second write behind the first one's promise, which never
// settles in a page that is already gone.

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const storagePath = path.join(__dirname, '..', 'extension', 'core', 'storage.js');

function loadStorage() {
    const sets = [];
    const handlers = {};
    const context = vm.createContext({
        console: { warn() {}, error() {} },
        setTimeout: () => 0,
        clearTimeout() {},
        addEventListener: (type, handler) => { handlers[type] = handler; },
        document: { addEventListener() {}, visibilityState: 'visible' },
        chrome: {
            storage: {
                local: {
                    get: async () => ({}),
                    set: (writes) => new Promise((resolve) => { sets.push({ keys: Object.keys(writes), resolve }); })
                }
            }
        }
    });
    context.globalThis = context;
    context.window = context;
    context.YTKitCore = { hasExtensionContext: () => true, privateContextState: () => 'regular' };
    vm.runInContext(fs.readFileSync(storagePath, 'utf8'), context);
    context.YTKitCore.installStorageFlushGuards();
    return { core: context.YTKitCore, sets, handlers, settle: () => new Promise((resolve) => setImmediate(resolve)) };
}

test('two saves made while the page goes away are both sent', async () => {
    const tab = loadStorage();
    tab.handlers.pagehide();
    tab.core.storageWrite('ytkit-watch-time', { total: 90 }, { immediate: true });
    tab.core.storageWrite('ytkit_resume_positions', { abc: { time: 615 } }, { immediate: true });
    assert.deepEqual(tab.sets.map((entry) => entry.keys), [['ytkit-watch-time'], ['ytkit_resume_positions']],
        'the second save must not wait for the first to come back');
});

test('away from page teardown, writes still go out one at a time', async () => {
    const tab = loadStorage();
    tab.core.storageWrite('a', 1, { immediate: true });
    tab.core.storageWrite('b', 2, { immediate: true });
    assert.equal(tab.sets.length, 1, 'the second write waits behind the first');
    tab.sets[0].resolve();
    await tab.settle();
    assert.deepEqual(tab.sets.map((entry) => entry.keys), [['a'], ['b']]);

    // A page restored from the back/forward cache serializes again.
    tab.sets[1].resolve();
    await tab.settle();
    tab.handlers.pagehide();
    tab.handlers.pageshow();
    tab.core.storageWrite('c', 3, { immediate: true });
    tab.core.storageWrite('d', 4, { immediate: true });
    assert.equal(tab.sets.length, 3);
});
