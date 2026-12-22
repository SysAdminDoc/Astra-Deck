'use strict';

// Two tabs editing one key inside the same save window. The later write used
// to win whole: a video hidden in one tab came back when another tab hid a
// different one, and two tabs playing at once each dropped watch time the
// other had counted. Keys with a merge resolver are now merged three ways
// against the value the store held before the other tab's write.

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const storagePath = path.join(repoRoot, 'extension', 'core', 'storage.js');
const managerPath = path.join(repoRoot, 'extension', 'core', 'storage-manager.js');
const ytkitPath = path.join(repoRoot, 'extension', 'ytkit.js');
const ytkitSource = fs.readFileSync(ytkitPath, 'utf8');
const HIDDEN = 'ytkit-hidden-videos';
const CHANNELS = 'ytkit-blocked-channels';
const WATCH = 'ytkit-watch-time';
const plain = (value) => JSON.parse(JSON.stringify(value));

/**
 * One tab's core/storage.js. Its chrome.storage.local.set hands writes to
 * `bus`, which lands them in a shared store when told to and reports each
 * change to every tab, the way chrome does.
 */
function loadTab(bus, name) {
    const timers = [];
    let listener = null;
    const context = vm.createContext({
        console: { warn() {}, error() {} },
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        addEventListener() {},
        dispatchEvent: () => true,
        setTimeout: (callback, ms) => { timers.push({ callback, ms }); return timers.length; },
        clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].callback = null; },
        chrome: {
            storage: {
                local: {
                    get: async () => plain(bus.store),
                    set: (writes) => new Promise((resolve) => {
                        bus.queue.push({ from: name, writes: plain(writes), resolve });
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
        for (const [key, change] of Object.entries(changes)) delivered.push({ key, value: plain(change.newValue) });
    });
    const tab = {
        name,
        core,
        delivered,
        read: (key) => plain(core.storageRead(key, null)),
        report: (changes) => listener(plain(changes), 'local'),
        runTimers: () => timers.splice(0).forEach((timer) => timer.callback?.())
    };
    bus.tabs.push(tab);
    return tab;
}

function createBus(initial = {}) {
    const bus = { store: plain(initial), queue: [], tabs: [] };
    // Lands the oldest queued write, reports it to every tab, resolves it.
    bus.landNext = () => {
        const write = bus.queue.shift();
        if (!write) return false;
        const changes = {};
        for (const [key, value] of Object.entries(write.writes)) {
            const change = { newValue: value };
            if (Object.prototype.hasOwnProperty.call(bus.store, key)) change.oldValue = bus.store[key];
            bus.store[key] = value;
            changes[key] = change;
        }
        for (const tab of bus.tabs) tab.report(changes);
        write.resolve();
        return true;
    };
    bus.settle = () => new Promise((resolve) => setImmediate(resolve));
    // Runs debounce timers and lands writes until nothing is left to do.
    bus.drain = async (limit = 20) => {
        let landed = 0;
        let quiet = 0;
        for (let round = 0; round < limit; round += 1) {
            for (const tab of bus.tabs) tab.runTimers();
            // A flush can wait behind the previous write's promise chain.
            for (let tick = 0; tick < 4; tick += 1) await bus.settle();
            if (bus.landNext()) {
                landed += 1;
                quiet = 0;
            } else if (++quiet >= 2) {
                return landed;
            }
        }
        throw new Error(`still writing after ${limit} rounds: a write-back loop`);
    };
    return bus;
}

function registerListResolvers(tab) {
    const byId = tab.core.mergeIdentityList((videoId) => videoId);
    tab.core.registerStorageMergeResolver(HIDDEN, byId);
    tab.core.registerStorageMergeResolver(CHANNELS, tab.core.mergeIdentityList(
        (record) => [record.channelId && `channel:${record.channelId}`, record.handle && `handle:${record.handle.toLowerCase()}`]));
}

test('two tabs hiding different videos in the same save window both keep their hide', async () => {
    const bus = createBus({ [HIDDEN]: ['X'] });
    const a = loadTab(bus, 'a');
    const b = loadTab(bus, 'b');
    await a.core.preloadExtensionState();
    await b.core.preloadExtensionState();
    registerListResolvers(a);
    registerListResolvers(b);

    a.core.storageWrite(HIDDEN, ['X', 'A']);
    b.core.storageWrite(HIDDEN, ['X', 'B']);
    const writes = await bus.drain();

    assert.deepEqual(bus.store[HIDDEN].slice().sort(), ['A', 'B', 'X'], 'the store keeps both hides');
    assert.deepEqual(a.read(HIDDEN).slice().sort(), ['A', 'B', 'X']);
    assert.deepEqual(b.read(HIDDEN).slice().sort(), ['A', 'B', 'X']);
    assert.ok(writes <= 3, `two hides and one merge, not a loop (${writes} writes)`);
    assert.ok(a.delivered.some((entry) => entry.key === HIDDEN && entry.value.includes('B')),
        "the first tab's Video Hider hears about the other tab's hide");
});

test('a merge while this tab still has the save queued changes the queued save, with no extra write', async () => {
    const bus = createBus({ [HIDDEN]: ['X'] });
    const tab = loadTab(bus, 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    tab.core.storageWrite(HIDDEN, ['X', 'A']);
    tab.report({ [HIDDEN]: { oldValue: ['X'], newValue: ['X', 'Y'] } });
    assert.deepEqual(tab.read(HIDDEN), ['X', 'A', 'Y'], "this tab's order, the other tab's hide added");
    assert.deepEqual(tab.delivered.at(-1), { key: HIDDEN, value: ['X', 'A', 'Y'] });

    tab.runTimers();
    await bus.settle();
    assert.equal(bus.queue.length, 1, 'one save goes out');
    assert.deepEqual(bus.queue[0].writes[HIDDEN], ['X', 'A', 'Y']);
});

test("a merge after this tab's save went out sends one more save, so the store ends with both", async () => {
    const bus = createBus({ [HIDDEN]: ['X'] });
    const tab = loadTab(bus, 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    tab.core.storageWrite(HIDDEN, ['X', 'A'], { immediate: true });
    assert.equal(bus.queue.length, 1, 'the save is in flight');
    // The other tab's save lands first.
    tab.report({ [HIDDEN]: { oldValue: ['X'], newValue: ['X', 'Y'] } });
    assert.deepEqual(tab.read(HIDDEN), ['X', 'A', 'Y']);
    bus.landNext();
    await bus.settle();
    tab.runTimers();
    await bus.settle();
    assert.equal(bus.queue.length, 1, 'the merge follows the save that was already on its way');
    bus.landNext();
    assert.deepEqual(bus.store[HIDDEN], ['X', 'A', 'Y']);
});

test("this tab's own echo is never merged as if another tab wrote it", async () => {
    const bus = createBus({ [HIDDEN]: [] });
    const tab = loadTab(bus, 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    tab.core.storageWrite(HIDDEN, ['A'], { immediate: true });
    tab.core.storageWrite(HIDDEN, ['A', 'B'], { immediate: true });
    // The first save's echo, while the second is still on its way.
    tab.report({ [HIDDEN]: { oldValue: [], newValue: ['A'] } });
    assert.deepEqual(tab.read(HIDDEN), ['A', 'B']);
    assert.deepEqual(tab.delivered, [], 'an older echo of our own is dropped, merge or not');
});

test("the other tab's removal is kept, and so is this tab's", async () => {
    const tab = loadTab(createBus({ [HIDDEN]: ['X', 'Y', 'Z'] }), 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    // This tab unhides Z and hides A; the other tab unhid Y.
    tab.core.storageWrite(HIDDEN, ['X', 'Y', 'A']);
    tab.report({ [HIDDEN]: { oldValue: ['X', 'Y', 'Z'], newValue: ['X', 'Z'] } });
    assert.deepEqual(tab.read(HIDDEN), ['X', 'A']);
});

test('a merge that changes nothing sends nothing and reports nothing', async () => {
    const bus = createBus({ [HIDDEN]: ['X'] });
    const tab = loadTab(bus, 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    tab.core.storageWrite(HIDDEN, ['X', 'A'], { immediate: true });
    // The other tab already had this tab's hide in what it wrote, in its own
    // order (an identical list would be taken for this tab's own echo).
    tab.report({ [HIDDEN]: { oldValue: ['X'], newValue: ['A', 'X'] } });
    assert.deepEqual(tab.read(HIDDEN), ['X', 'A']);
    tab.runTimers();
    await bus.settle();
    assert.equal(bus.queue.length, 1, 'only the original save');
    assert.deepEqual(tab.delivered, []);
});

test('blocked channels match on any identity, so the same channel is not added twice', async () => {
    const tab = loadTab(createBus({ [CHANNELS]: [] }), 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);

    tab.core.storageWrite(CHANNELS, [{ channelId: 'UC1', handle: '@One' }]);
    tab.report({ [CHANNELS]: { oldValue: [], newValue: [{ handle: '@one' }, { channelId: 'UC2' }] } });
    assert.deepEqual(tab.read(CHANNELS), [{ channelId: 'UC1', handle: '@One' }, { channelId: 'UC2' }]);
});

test('a resolver that throws leaves the old rule: this tab keeps its value', async () => {
    const tab = loadTab(createBus({ [HIDDEN]: ['X'] }), 'tab');
    await tab.core.preloadExtensionState();
    tab.core.registerStorageMergeResolver(HIDDEN, () => { throw new Error('broken'); });

    tab.core.storageWrite(HIDDEN, ['X', 'A']);
    tab.report({ [HIDDEN]: { oldValue: ['X'], newValue: ['X', 'Y'] } });
    assert.deepEqual(tab.read(HIDDEN), ['X', 'A']);
    assert.deepEqual(tab.delivered, []);
});

test('a key with no resolver still drops a change older than this tab\'s own write', async () => {
    const tab = loadTab(createBus({ other: 1 }), 'tab');
    await tab.core.preloadExtensionState();
    registerListResolvers(tab);
    tab.core.storageWrite('other', 2);
    tab.report({ other: { oldValue: 1, newValue: 3 } });
    assert.equal(tab.read('other'), 2);
});

test('the watch-time ledger adds both tabs\' seconds', () => {
    const { mergeNumericLedger } = loadTab(createBus(), 'tab').core;
    const merged = plain(mergeNumericLedger({
        base: { days: { d1: 100 }, total: 100, imported: {} },
        local: { days: { d1: 130 }, total: 130, imported: {} },
        remote: { days: { d1: 120, d2: 5 }, total: 125, imported: {} }
    }));
    assert.deepEqual(merged, { days: { d1: 150, d2: 5 }, total: 155, imported: {} });
    // A day this tab pruned is no negative delta.
    const pruned = plain(mergeNumericLedger({
        base: { days: { old: 50, d1: 10 }, total: 60 },
        local: { days: { d1: 10 }, total: 60 },
        remote: { days: { old: 50, d1: 20 }, total: 70 }
    }));
    assert.deepEqual(pruned, { days: { old: 50, d1: 20 }, total: 70 });
});

// ---------------------------------------------------------------- StorageManager

function loadManager(options = {}) {
    globalThis.YTKitCore = {};
    (0, eval)(fs.readFileSync(managerPath, 'utf8'));
    const writes = [];
    const store = { ...(options.store || {}) };
    const timers = [];
    const realSetTimeout = globalThis.setTimeout;
    const manager = globalThis.YTKitCore.createStorageCache({
        storageRead: (key, fallback) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : fallback),
        storageWriteMany: (entries) => { writes.push(plain(entries)); Object.assign(store, plain(entries)); return Promise.resolve(); },
        getMergeResolver: options.getMergeResolver,
        getSaveDebounceMs: () => 60000
    });
    return { manager, writes, store, timers, realSetTimeout };
}

const ledgerResolver = (key) => (key === WATCH ? loadTab(createBus(), 'ledger').core.mergeNumericLedger : null);

test("StorageManager merges a save still waiting on its debounce instead of dropping it", () => {
    const { manager, writes } = loadManager({ getMergeResolver: ledgerResolver });
    manager.set(WATCH, { days: { d1: 130 }, total: 130 });
    const held = manager.syncFromExternal(WATCH, { days: { d1: 120 }, total: 120 }, {
        oldValue: { days: { d1: 100 }, total: 100 },
        newValue: { days: { d1: 120 }, total: 120 }
    });
    assert.deepEqual(plain(held), { days: { d1: 150 }, total: 150 });
    assert.equal(manager._dirty.has(WATCH), true, 'the merge still has to be saved');
    manager._flushNow();
    assert.deepEqual(writes.at(-1)[WATCH], { days: { d1: 150 }, total: 150 });
    clearTimeout(manager._saveTimeout);
});

test('StorageManager writes nothing back when the merge equals what arrived', () => {
    const { manager, writes } = loadManager({ getMergeResolver: ledgerResolver });
    manager.set(WATCH, { days: { d1: 130 }, total: 130 });
    // The other tab's write already counted this tab's thirty seconds.
    manager.syncFromExternal(WATCH, { days: { d1: 130 }, total: 130 }, {
        oldValue: { days: { d1: 130 }, total: 130 }
    });
    assert.equal(manager._dirty.has(WATCH), false, 'nothing left to save, so no echo comes back to merge');
    manager._flushNow();
    assert.equal(writes.length, 0);
    clearTimeout(manager._saveTimeout);
});

test('a resolver registered on the manager wins over the shared one', () => {
    const { manager } = loadManager({ getMergeResolver: () => () => 'shared' });
    manager.registerMergeResolver('k', ({ local, remote }) => [local, remote]);
    manager.set('k', 1);
    assert.deepEqual(manager.syncFromExternal('k', 2, { oldValue: 0 }), [1, 2]);
    clearTimeout(manager._saveTimeout);
});

test('Watch Time Tracker keeps both tabs\' seconds and counts its own once', () => {
    const marker = "\n        {\n            id: 'watchTimeTracker'";
    const start = ytkitSource.indexOf(marker);
    assert.ok(start > -1, 'watchTimeTracker must be extractable');
    let depth = 0;
    let end = -1;
    for (let index = start + 9; index < ytkitSource.length; index += 1) {
        const char = ytkitSource[index];
        if (char === '{') depth += 1;
        else if (char === '}') {
            depth -= 1;
            if (depth === 0) { end = index + 1; break; }
        }
    }
    const objectLiteral = ytkitSource.slice(start, end);
    const { manager, writes } = loadManager({ getMergeResolver: ledgerResolver });
    const sanitizeWatchTimeStats = (value) => ({
        days: { ...((value && value.days) || {}) },
        total: Number(value && value.total) || 0
    });
    const tracker = Function('STORAGE_KEYS', 'sanitizeWatchTimeStats', 'StorageManager', 't',
        '"use strict"; return (' + objectLiteral + ');')({ watchTime: WATCH }, sanitizeWatchTimeStats, manager, (_k, fb) => fb);
    const day = tracker._todayKey();
    const tick = (seconds) => {
        const stats = tracker._getStats();
        stats.days[day] = (stats.days[day] || 0) + seconds;
        stats.total = (stats.total || 0) + seconds;
        tracker._recordPendingDelta(day, seconds);
        tracker._writeStats(stats);
    };

    manager._cache[WATCH] = { days: { [day]: 100 }, total: 100 };
    tick(30);                         // saved: queued on the manager's debounce
    assert.equal(manager._dirty.has(WATCH), true);
    tick(10);                         // inside the throttle window: pending only
    assert.equal(tracker._pendingDelta.total, 10);

    // Another tab counted 20 seconds on the same base and its save landed.
    const change = { oldValue: { days: { [day]: 100 }, total: 100 }, newValue: { days: { [day]: 120 }, total: 120 } };
    const held = manager.syncFromExternal(WATCH, change.newValue, change);
    tracker._invalidateStatsCache(held);
    tracker._flushStats();
    manager._flushNow();
    assert.equal(writes.at(-1)[WATCH].days[day], 160, '100 + 30 + 10 here + 20 there, each counted once');
    assert.equal(writes.at(-1)[WATCH].total, 160);
    clearTimeout(manager._saveTimeout);
});

test('ytkit.js hands features the merged value and registers the list and ledger keys', () => {
    assert.match(ytkitSource,
        /const held = StorageManager\.syncFromExternal\(key, change\?\.newValue, change\);\s*filteredChanges\[key\] = held === change\?\.newValue \? change : \{ \.\.\.change, newValue: held \};/);
    for (const key of ['hiddenVideos', 'allowedVideos', 'markedWatchedVideos', 'blockedChannels', 'allowedChannels', 'watchTime']) {
        assert.match(ytkitSource, new RegExp(`registerStorageMergeResolver\\(STORAGE_KEYS\\.${key},`), key);
    }
});
