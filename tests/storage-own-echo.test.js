'use strict';

// chrome.storage reports every write back to the tab that made it. The cache
// took each report as the newest value, so with two writes to one key in
// flight the first one's echo put the older value back: hide video A, hide B
// before A's save came back, and B reappeared. A third hide in that window
// was built on the rolled-back list and dropped B for good.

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

test("an earlier save's echo doesn't roll back a newer hide", async () => {
    const tab = loadStorage();
    tab.core.storageWrite(KEY, ['A'], { immediate: true });
    assert.equal(tab.sets.length, 1, 'the first save is in flight');

    // The second hide lands before the first save has come back.
    tab.core.storageWrite(KEY, ['A', 'B'], { immediate: true });
    tab.report({ [KEY]: { oldValue: [], newValue: ['A'] } });
    assert.deepEqual(tab.read(), ['A', 'B'], 'the cache must keep the newer list');
    assert.deepEqual(tab.delivered, [], 'and nothing may be told the list went back to one video');

    tab.sets[0].resolve();
    await tab.settle();
    assert.equal(tab.sets.length, 2, 'the second save follows the first');
    assert.deepEqual(tab.sets[1].writes[KEY], ['A', 'B']);
    tab.report({ [KEY]: { oldValue: ['A'], newValue: ['A', 'B'] } });
    tab.sets[1].resolve();
    await tab.settle();
    assert.deepEqual(tab.read(), ['A', 'B']);
    assert.deepEqual(tab.delivered, [{ key: KEY, value: ['A', 'B'] }],
        'the echo of the newest save is still reported, once');
});

test('an echo that arrives after its save resolved is still recognized', async () => {
    // Firefox answers the write first and reports the change afterwards.
    const tab = loadStorage();
    tab.core.storageWrite(KEY, ['A'], { immediate: true });
    tab.sets[0].resolve();
    await tab.settle();
    tab.core.storageWrite(KEY, ['A', 'B']);
    tab.report({ [KEY]: { oldValue: [], newValue: ['A'] } });
    assert.deepEqual(tab.read(), ['A', 'B'], 'a late echo is older than the queued hide');
    assert.deepEqual(tab.delivered, []);
});

test('a change from another tab is dropped only while this tab has a newer write on the way', async () => {
    const tab = loadStorage();
    tab.report({ [KEY]: { newValue: ['X'] } });
    assert.deepEqual(tab.read(), ['X'], 'with nothing of its own on the way, the tab takes the change');
    assert.deepEqual(tab.delivered, [{ key: KEY, value: ['X'] }]);

    // Queued here, not saved yet: this write lands after the other tab's and
    // replaces it, so the other tab's value is already history.
    tab.core.storageWrite(KEY, ['X', 'A']);
    tab.report({ [KEY]: { oldValue: ['X'], newValue: ['X', 'Y'] } });
    assert.deepEqual(tab.read(), ['X', 'A']);
    assert.equal(tab.delivered.length, 1, 'no report for a value this tab is about to replace');

    tab.core.flushPendingStorageWrites();
    tab.report({ [KEY]: { oldValue: ['X', 'Y'], newValue: ['X', 'A'] } });
    tab.sets[tab.sets.length - 1].resolve();
    await tab.settle();

    // Once this tab's write has come back, the next outside change counts.
    tab.report({ [KEY]: { oldValue: ['X', 'A'], newValue: ['X', 'A', 'Z'] } });
    assert.deepEqual(tab.read(), ['X', 'A', 'Z']);
    assert.deepEqual(tab.delivered.map((entry) => entry.value), [['X'], ['X', 'A'], ['X', 'A', 'Z']]);
});

test('an object echo matches whatever order chrome returns its keys in', async () => {
    const tab = loadStorage();
    tab.core.storageWrite('ytkit-watch-progress', { zed: { t: 1 }, alpha: { t: 2, skipped: undefined } }, { immediate: true });
    tab.core.storageWrite('ytkit-watch-progress', { zed: { t: 1 }, alpha: { t: 3 } });
    tab.report({ 'ytkit-watch-progress': { newValue: { alpha: { t: 2 }, zed: { t: 1 } } } });
    assert.equal(tab.core.storageRead('ytkit-watch-progress', null).alpha.t, 3);

    tab.sets[0].resolve();
    await tab.settle();
    tab.core.flushPendingStorageWrites();
    tab.report({ 'ytkit-watch-progress': { newValue: { alpha: { t: 3 }, zed: { t: 1 } } } });
    assert.deepEqual(tab.delivered.map((entry) => entry.key), ['ytkit-watch-progress'],
        'the newest save reports once; the stale one never does');
});

test('a save that changed nothing stops shielding its key after the grace period', async () => {
    // chrome reports no change for a write that matched what was stored, so
    // no echo ever arrives to clear it.
    const tab = loadStorage();
    tab.core.storageWrite(KEY, ['A'], { immediate: true });
    tab.sets[0].resolve();
    await tab.settle();
    tab.runTimers();
    // No old value to go by, so only the grace period lets this through.
    tab.report({ [KEY]: { newValue: ['A', 'Q'] } });
    assert.deepEqual(tab.read(), ['A', 'Q'], 'another tab must be heard again');
});

test("another tab's change right after a save that changed nothing is heard at once", async () => {
    const tab = loadStorage();
    tab.report({ [KEY]: { newValue: ['A'] } });
    // Saving what is already stored reports nothing back, so this value sits
    // waiting for an echo until the grace period ends.
    tab.core.storageWrite(KEY, ['A'], { immediate: true });
    tab.sets[0].resolve();
    await tab.settle();

    // The store held this tab's value when the other tab's write landed, so
    // that write is the newer one. Dropping it left this tab a list behind,
    // and its next save put that older list back.
    tab.report({ [KEY]: { oldValue: ['A'], newValue: ['A', 'Q'] } });
    assert.deepEqual(tab.read(), ['A', 'Q']);
    assert.deepEqual(tab.delivered.map((entry) => entry.value), [['A'], ['A', 'Q']]);

    // A change that landed before this tab's save is still the older one.
    tab.core.storageWrite(KEY, ['A', 'Q', 'B'], { immediate: true });
    tab.report({ [KEY]: { oldValue: ['A', 'Q'], newValue: ['A', 'Q', 'Z'] } });
    assert.deepEqual(tab.read(), ['A', 'Q', 'B'], 'its old value is not what this tab sent');
});

test('a list the caller keeps adding to still gets its newest echo through', async () => {
    // Video Hider pushes the next hide onto the very array it just saved. The
    // value waiting for its echo was that same array, so it grew to look like
    // the newer save, took that save's echo, and left the newer one waiting.
    const tab = loadStorage();
    const list = ['A'];
    tab.core.storageWrite(KEY, list, { immediate: true });
    list.push('B');
    tab.core.storageWrite(KEY, list.slice(), { immediate: true });
    tab.report({ [KEY]: { oldValue: [], newValue: ['A'] } });
    assert.deepEqual(tab.delivered, [], "the first save's echo is the older value");

    tab.sets[0].resolve();
    await tab.settle();
    tab.report({ [KEY]: { oldValue: ['A'], newValue: ['A', 'B'] } });
    tab.sets[1].resolve();
    await tab.settle();
    assert.deepEqual(tab.delivered, [{ key: KEY, value: ['A', 'B'] }], 'the newest save reports once');

    // Nothing of this tab's is left waiting, so another tab is heard.
    tab.report({ [KEY]: { newValue: ['A', 'B', 'Z'] } });
    assert.deepEqual(tab.read(), ['A', 'B', 'Z']);
});

test('a failed save keeps its value ahead of what other tabs wrote meanwhile', async () => {
    const tab = loadStorage();
    tab.core.storageWrite(KEY, ['A'], { immediate: true });
    tab.sets[0].reject(new Error('QUOTA_BYTES quota exceeded'));
    await tab.settle();
    // The write is queued for a retry, so it is still the newer intent.
    tab.report({ [KEY]: { newValue: ['X'] } });
    assert.deepEqual(tab.read(), ['A']);
});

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
