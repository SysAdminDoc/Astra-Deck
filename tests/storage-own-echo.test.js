'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const storagePath = path.join(__dirname, '..', 'extension', 'core', 'storage.js');
const ytkitPath = path.join(__dirname, '..', 'extension', 'ytkit.js');
const KEY = 'ytkit-hidden-videos';

/** storage.js against a chrome.storage whose writes resolve when told to. */
function loadStorage() {
    const sets = [];
    const timers = [];
    const windowEvents = [];
    let listener = null;
    const context = vm.createContext({
        console: { warn() {}, error() {} },
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        addEventListener() {},
        dispatchEvent: (event) => { windowEvents.push(event); return true; },
        setTimeout: (callback, ms) => { timers.push({ callback, ms }); return timers.length; },
        clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].callback = null; },
        chrome: {
            storage: {
                local: {
                    get: async () => ({}),
                    set: (writes) => new Promise((resolve, reject) => {
                        sets.push({ writes: JSON.parse(JSON.stringify(writes)), resolve, reject });
                    })
                },
                onChanged: { addListener: (fn) => { listener = fn; } }
            }
        }
    });
    context.globalThis = context;
    context.window = context;
    context.YTKitCore = { hasExtensionContext: () => true, privateContextState: () => 'regular' };
    vm.runInContext(fs.readFileSync(storagePath, 'utf8'), context);
    const core = context.YTKitCore;
    core.installStorageChangeListener();
    const delivered = [];
    core.onStorageChanged(({ changes }) => {
        for (const [key, change] of Object.entries(changes)) delivered.push({ key, value: change.newValue });
    });
    return {
        core,
        sets,
        delivered,
        windowEvents,
        read: () => JSON.parse(JSON.stringify(core.storageRead(KEY, null))),
        // What chrome sends back: a copy, never the object that was written.
        report: (changes) => listener(JSON.parse(JSON.stringify(changes)), 'local'),
        runTimers: () => timers.splice(0).forEach((timer) => timer.callback?.()),
        settle: () => new Promise((resolve) => setImmediate(resolve))
    };
}

test('the page can neither read a storage change nor forge one', () => {
    // A page shares window events with its content scripts. Changes used to
    // go out as a window event with every stored value in `detail`, and the
    // listener took any event of that name, the page's own included.
    const tab = loadStorage();
    tab.report({ [KEY]: { oldValue: [], newValue: ['X'] } });
    assert.equal(tab.delivered.length, 1, 'the change reaches this world');
    assert.equal(tab.windowEvents.length, 0, 'and nothing is dispatched where the page can listen');

    const ytkit = fs.readFileSync(ytkitPath, 'utf8');
    const start = ytkit.indexOf('    function attachExtensionBridgeListeners() {');
    const end = ytkit.indexOf('        // A private window keeps watch history', start);
    assert.ok(start > 0 && end > start, 'the bridge listeners are where the test expects them');
    const windowListeners = [];
    const applied = [];
    let subscriber = null;
    const context = vm.createContext({
        window: { addEventListener: (type) => { windowListeners.push(type); } },
        onStorageChanged: (fn) => { subscriber = fn; return () => {}; },
        handleExternalStorageChanges: (changes, source) => { applied.push({ keys: Object.keys(changes), source }); }
    });
    vm.runInContext(`let _extensionBridgeAttached = false;
${ytkit.slice(start, end)}
    }
    attachExtensionBridgeListeners();`, context);
    assert.deepEqual(windowListeners, [], 'a window listener is one the page can call');
    subscriber({ changes: { [KEY]: { newValue: [] } }, source: 'chrome-storage' });
    assert.deepEqual(applied, [{ keys: [KEY], source: 'chrome-storage' }]);
});
