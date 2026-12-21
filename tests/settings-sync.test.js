'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const schemaModule = require('../extension/core/settings-schema');
const { createPolicyProfile } = require('../extension/core/policy-profile');
const fs = require('node:fs');
const path = require('node:path');
const repoRoot = path.join(__dirname, '..');
const sync = require('../extension/core/settings-sync');

const schema = schemaModule.SETTINGS_SCHEMA;
const policy = createPolicyProfile({ schema });
const settingsOptions = { schema, policy };

function clone(value) {
    return value === undefined ? undefined : structuredClone(value);
}

function same(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
}

function makeStorage(initial = {}, areaName = 'local') {
    const state = clone(initial);
    const listeners = new Set();

    function select(keys) {
        if (keys === null || keys === undefined) return clone(state);
        const requested = typeof keys === 'string'
            ? [keys]
            : Array.isArray(keys) ? keys : Object.keys(keys || {});
        const out = {};
        for (const key of requested) {
            if (Object.hasOwn(state, key)) out[key] = clone(state[key]);
            else if (keys && typeof keys === 'object' && !Array.isArray(keys)
                && Object.hasOwn(keys, key)) out[key] = clone(keys[key]);
        }
        return out;
    }

    function emit(changes) {
        if (Object.keys(changes).length === 0) return;
        for (const listener of listeners) listener(changes, areaName);
    }

    return {
        onChanged: {
            addListener(listener) { listeners.add(listener); },
            removeListener(listener) { listeners.delete(listener); }
        },
        async get(keys) {
            return select(keys);
        },
        async set(entries) {
            const changes = {};
            for (const [key, value] of Object.entries(entries || {})) {
                const oldValue = clone(state[key]);
                if (same(oldValue, value)) continue;
                state[key] = clone(value);
                changes[key] = { oldValue, newValue: clone(value) };
            }
            emit(changes);
        },
        async remove(keys) {
            const names = typeof keys === 'string' ? [keys] : (keys || []);
            const changes = {};
            for (const key of names) {
                if (!Object.hasOwn(state, key)) continue;
                const oldValue = clone(state[key]);
                delete state[key];
                changes[key] = { oldValue };
            }
            emit(changes);
        },
        setSilently(entries) {
            for (const [key, value] of Object.entries(entries || {})) state[key] = clone(value);
        },
        snapshot() {
            return clone(state);
        }
    };
}

function digest(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

function readRemotePayload(storage) {
    const state = storage.snapshot();
    const meta = state[sync.SYNC_META_KEY];
    const text = Array.from({ length: meta.chunkCount }, (_, index) => state[`${sync.SYNC_CHUNK_PREFIX}${index}`]).join('');
    return { meta, payload: JSON.parse(text) };
}

function makeMeta(info, overrides = {}) {
    return {
        schemaVersion: sync.SYNC_SCHEMA_VERSION,
        updatedAt: 1000,
        sequence: 1,
        deviceId: 'test-device',
        chunkCount: info.chunks.length,
        payloadBytes: info.payloadBytes,
        checksum: digest(info.payloadText),
        ...overrides
    };
}

test('settings sync builds a schema-validated, secret-scrubbed diff within chunk limits', () => {
    const info = sync.buildSyncPayload({
        syncSettings: true,
        privacyDataFlowPanel: true,
        aiSummaryApiKey: 'never-upload-this',
        customCssCode: 'body { color: red; }'
    }, {
        'ytkit-hidden-videos': ['aaaaaaaaaaa', 'not-a-video-id'],
        'ytkit-blocked-channels': [{ id: 'UC123', name: 'Example' }, { id: 7 }]
    }, settingsOptions);

    assert.equal(info.payload.settings.values.syncSettings, undefined);
    assert.equal(info.payload.settings.values.privacyDataFlowPanel, true);
    assert.equal(JSON.stringify(info.payload).includes('never-upload-this'), false);
    assert.equal(JSON.stringify(info.payload).includes('customCssCode'), false);
    assert.deepEqual(info.payload.blocklists.hiddenVideos, ['aaaaaaaaaaa']);
    assert.deepEqual(info.payload.blocklists.blockedChannels, [{ id: 'UC123', name: 'Example' }]);
    assert.ok(info.payloadBytes <= sync.SYNC_MAX_PAYLOAD_BYTES);
    assert.ok(info.chunks.length > 0);
    for (const chunk of info.chunks) {
        assert.ok(Buffer.byteLength(chunk, 'utf8') <= sync.SYNC_CHUNK_BYTES);
    }

    // Chunks are cut by their stored (escaped) size, so text that is mostly
    // quotes, control characters or emoji still fits the per-item quota.
    for (const text of ['"'.repeat(20000), '\\"\u0001'.repeat(5000), '\u{1F600}"'.repeat(4000)]) {
        const chunks = sync.splitUtf8(text);
        assert.equal(chunks.join(''), text, 'chunks rejoin to the exact text');
        assert.ok(chunks.length > 1);
        chunks.forEach((chunk, index) => {
            const stored = Buffer.byteLength(JSON.stringify(chunk), 'utf8') - 2;
            assert.ok(stored <= sync.SYNC_CHUNK_BYTES, `a chunk stores as ${stored} bytes`);
            if (index < chunks.length - 1) {
                assert.ok(stored > sync.SYNC_CHUNK_BYTES - 8, 'every full chunk is filled close to the limit');
            }
        });
    }

    assert.throws(() => sync.validateSyncPayload({
        ...info.payload,
        settings: {
            ...info.payload.settings,
            values: { privacyDataFlowPanel: 'yes' }
        }
    }, settingsOptions), /schema validation/);
    assert.throws(() => sync.validateSyncPayload({ ...info.payload, schemaVersion: 99 }, settingsOptions), /Unsupported/);
});

test('sync version comparison rejects foreign schema versions and orders newest writes deterministically', () => {
    const current = {
        schemaVersion: sync.SYNC_SCHEMA_VERSION,
        updatedAt: 20,
        sequence: 2,
        deviceId: 'b-device',
        chunkCount: 1,
        payloadBytes: 10,
        checksum: 'deadbeef'
    };
    assert.equal(sync.compareSyncVersions({ ...current, schemaVersion: 0 }, current), -1);
    assert.equal(sync.compareSyncVersions({ ...current, updatedAt: 19 }, current), -1);
    assert.equal(sync.compareSyncVersions({ ...current, deviceId: 'a-device' }, current), -1);
    assert.equal(sync.compareSyncVersions(current, current), 0);
});

test('a snapshot written before the defaults moved is never applied, and gets replaced (#52)', async () => {
    // A v1 payload lists a key under resetSettings because it sat at the default
    // of that day. Read today, that would quietly flip hideSidebar and friends.
    const localSettings = { syncSettings: true, hideSidebar: true, squareAvatars: true };
    const info = sync.buildSyncPayload({ syncSettings: true }, {}, settingsOptions);
    const oldPayload = JSON.stringify({ ...info.payload, schemaVersion: 1, resetSettings: ['hideSidebar', 'squareAvatars'] });
    const account = makeStorage({
        [sync.SYNC_META_KEY]: {
            schemaVersion: 1,
            updatedAt: Date.now() + 60000,
            sequence: 50,
            deviceId: 'old-device',
            chunkCount: 1,
            payloadBytes: oldPayload.length,
            checksum: digest(oldPayload)
        },
        [`${sync.SYNC_CHUNK_PREFIX}0`]: oldPayload
    }, 'sync');
    const local = makeStorage({ ytSuiteSettings: localSettings });
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        ...settingsOptions,
        callApi: (target, method, ...args) => target[method](...args)
    });
    controller.installListeners();

    const started = await controller.initialize();
    assert.equal(started.ok, true);
    const stored = local.snapshot().ytSuiteSettings;
    assert.equal(stored.hideSidebar, true);
    assert.equal(stored.squareAvatars, true);
    assert.equal(readRemotePayload(account).meta.schemaVersion, sync.SYNC_SCHEMA_VERSION,
        'the account now holds a snapshot this version can read');
    assert.equal(sync.compareSyncVersions({ ...readRemotePayload(account).meta, schemaVersion: 1 }, readRemotePayload(account).meta), -1);
});

test('settings sync uploads blocklist-only changes, applies newer remote state, and offers Undo', async () => {
    const baseSettings = {
        syncSettings: true,
        privacyDataFlowPanel: false,
        sponsorBlock: false,
        safeStoreProfile: true,
        githubFullProfile: false
    };
    const originalLists = {
        'ytkit-hidden-videos': ['aaaaaaaaaaa'],
        'ytkit-video-hider-allowed-videos': [],
        'ytkit-marked-watched-videos': [],
        'ytkit-blocked-channels': [],
        'ytkit-allowed-channels': []
    };
    const local = makeStorage({ ytSuiteSettings: baseSettings, ...originalLists });
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        ...settingsOptions,
        callApi: (target, method, ...args) => target[method](...args)
    });
    controller.installListeners();

    const started = await controller.initialize();
    assert.equal(started.ok, true);
    const initialRemote = readRemotePayload(account);
    assert.equal(initialRemote.meta.schemaVersion, sync.SYNC_SCHEMA_VERSION);

    // The storage event contains only the list key. The controller must read
    // current consent rather than treating the missing settings change as
    // opt-out.
    await local.set({
        'ytkit-hidden-videos': ['aaaaaaaaaaa', 'bbbbbbbbbbb']
    });
    const uploaded = await controller.syncNow();
    assert.equal(uploaded.ok, true);
    assert.deepEqual(readRemotePayload(account).payload.blocklists.hiddenVideos, [
        'aaaaaaaaaaa', 'bbbbbbbbbbb'
    ]);

    const remoteInfo = sync.buildSyncPayload({
        ...baseSettings,
        privacyDataFlowPanel: true
    }, {
        ...originalLists,
        'ytkit-hidden-videos': ['ccccccccccc']
    }, settingsOptions);
    const remoteMeta = makeMeta(remoteInfo, {
        updatedAt: readRemotePayload(account).meta.updatedAt + 1000,
        sequence: readRemotePayload(account).meta.sequence + 1,
        deviceId: 'remote-device'
    });
    const remoteEntries = {};
    remoteInfo.chunks.forEach((chunk, index) => {
        remoteEntries[`${sync.SYNC_CHUNK_PREFIX}${index}`] = chunk;
    });
    remoteEntries[sync.SYNC_META_KEY] = remoteMeta;
    account.setSilently(remoteEntries);

    const pulled = await controller.handleSyncChanges({
        [sync.SYNC_META_KEY]: { newValue: remoteMeta }
    });
    assert.equal(pulled.ok, true);
    assert.equal(pulled.changed, true);
    assert.equal(local.snapshot().ytSuiteSettings.privacyDataFlowPanel, true);
    assert.deepEqual(local.snapshot()['ytkit-hidden-videos'], ['ccccccccccc']);
    assert.equal((await controller.getStatus()).hasUndo, true);

    const undone = await controller.undo();
    assert.equal(undone.ok, true);
    assert.deepEqual(local.snapshot().ytSuiteSettings, baseSettings);
    assert.deepEqual(local.snapshot()['ytkit-hidden-videos'], ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
    assert.equal((await controller.getStatus()).hasUndo, false);
});

function instrumentAccount(account) {
    const calls = [];
    const original = account.set.bind(account);
    const control = { failMetaWrite: false };
    account.set = async (entries) => {
        calls.push(Object.keys(entries || {}));
        if (control.failMetaWrite && Object.hasOwn(entries || {}, sync.SYNC_META_KEY)) {
            const error = new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded');
            error.code = 'SYNC_QUOTA';
            throw error;
        }
        return original(entries);
    };
    return { calls, control };
}

function syncFixture(hiddenVideos, extra = {}) {
    return makeStorage({
        ytSuiteSettings: { syncSettings: true, privacyDataFlowPanel: true },
        'ytkit-hidden-videos': hiddenVideos,
        'ytkit-video-hider-allowed-videos': [],
        'ytkit-marked-watched-videos': [],
        'ytkit-blocked-channels': [],
        'ytkit-allowed-channels': [],
        ...extra
    });
}

function videoIds(count, seed) {
    return Array.from({ length: count }, (_, index) => (seed + String(index).padStart(6, '0')).slice(0, 11));
}

// WHEN the metadata write of a push fails after its chunks have landed, the
// controller SHALL restore the chunk set the previous metadata describes, so a
// peer reading the account still assembles the payload it read before.
//
// Metadata-last only protects a peer from a torn chunk set mid-write. It does
// nothing when the second write is the one that fails: the account is then
// holding the new chunk bytes under the old metadata, and every peer's
// checksum check rejects that as a corrupt payload until some device manages a
// clean push.
test('a failed metadata write leaves peers reading the previous payload', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { control } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    assert.equal((await controller.initialize()).ok, true);
    const before = readRemotePayload(account);
    assert.deepEqual(before.payload.blocklists.hiddenVideos, ['aaaaaaaaaaa']);

    control.failMetaWrite = true;
    await local.set({ 'ytkit-hidden-videos': ['aaaaaaaaaaa', 'bbbbbbbbbbb'] });
    const failed = await controller.syncNow();
    assert.equal(failed.ok, false);

    const after = readRemotePayload(account);
    assert.deepEqual(after.meta, before.meta);
    assert.deepEqual(after.payload, before.payload);
    assert.equal(JSON.stringify(account.snapshot()).includes('bbbbbbbbbbb'), false);

    // And the account is not poisoned: the next push succeeds and carries the
    // change the failed one dropped.
    control.failMetaWrite = false;
    const recovered = await controller.syncNow();
    assert.equal(recovered.ok, true);
    assert.deepEqual(readRemotePayload(account).payload.blocklists.hiddenVideos, [
        'aaaaaaaaaaa', 'bbbbbbbbbbb'
    ]);
});

// WHEN the failed push would have grown the payload past the previous chunk
// count, the controller SHALL remove the chunk keys it added, because those
// indexes have no previous value to restore and would otherwise be read as
// part of a later, shorter payload.
test('a failed metadata write removes the chunk keys that push added', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { control } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    assert.equal((await controller.initialize()).ok, true);
    const before = readRemotePayload(account);
    const baseChunks = before.meta.chunkCount;

    // Enough ids to spill well past the chunk count the account holds now.
    const many = videoIds(Math.ceil((sync.SYNC_CHUNK_BYTES * (baseChunks + 2)) / 14), 'ccccc');
    control.failMetaWrite = true;
    await local.set({ 'ytkit-hidden-videos': many });
    assert.equal((await controller.syncNow()).ok, false);

    const state = account.snapshot();
    assert.ok(readRemotePayload(account).meta.chunkCount === baseChunks);
    assert.equal(Object.hasOwn(state, `${sync.SYNC_CHUNK_PREFIX}${baseChunks}`), false,
        'the chunk indexes the failed push added must not survive it');
    assert.deepEqual(readRemotePayload(account).payload, before.payload);
});

// WHEN local changes arrive in a burst, the controller SHALL collapse them
// into one push. chrome.storage.sync allows 120 write operations per minute
// and each push is two or more of them, so hiding videos one after another
// used to reach the limit at around 60 of them.
test('a burst of local changes produces one push, not one per change', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { calls } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 25,
        ...settingsOptions
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    const baseline = calls.length;
    const hidden = ['aaaaaaaaaaa'];
    for (const id of videoIds(12, 'ddddd')) {
        hidden.push(id);
        await local.set({ 'ytkit-hidden-videos': hidden.slice() });
    }
    await new Promise((resolve) => setTimeout(resolve, 200));

    const writes = calls.length - baseline;
    assert.ok(writes > 0, 'the burst must still be pushed');
    assert.ok(writes <= 3, `12 changes must not cost 12 pushes (saw ${writes} account writes)`);
    assert.deepEqual(readRemotePayload(account).payload.blocklists.hiddenVideos, hidden);
});

// WHEN an explicit push runs while the debounce is holding a burst, the
// controller SHALL not push again afterwards: syncNow re-reads local storage,
// so the pending changes ship with it.
test('an explicit syncNow supersedes the pending debounced push', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { calls } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 300,
        ...settingsOptions
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    // The flush is synchronous at the top of syncNow, so the pending timer is
    // cancelled before it can fire. The wait below is longer than the debounce
    // on purpose: without the flush the timer lands inside it.
    await local.set({ 'ytkit-hidden-videos': ['aaaaaaaaaaa', 'eeeeeeeeeee'] });
    const baseline = calls.length;
    assert.equal((await controller.syncNow()).ok, true);
    const afterExplicit = calls.length;
    assert.deepEqual(readRemotePayload(account).payload.blocklists.hiddenVideos, [
        'aaaaaaaaaaa', 'eeeeeeeeeee'
    ]);

    await new Promise((resolve) => setTimeout(resolve, 700));
    assert.equal(calls.length, afterExplicit,
        'the superseded timer must not fire a second push');
    assert.ok(afterExplicit > baseline);
});

// ── the debounce, and what it must never swallow ──

// WHEN the user turns settings sync off, the account SHALL be wiped even if
// another local change lands inside the debounce window.
//
// The debounce keeps one slot and the newest run wins. A blocklist write
// arriving after the opt-out replaced the closure that carried the transition;
// the survivor read consent, found it already false, and returned "skipped".
// disableSync never ran, and settings the user had just asked to stop sharing
// stayed on their account.
test('opting out clears the account even when another change lands in the debounce window', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 200,
        ...settingsOptions
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);
    assert.ok(readRemotePayload(account).meta, 'the account must hold a payload to start');

    await local.set({ ytSuiteSettings: { syncSettings: false, privacyDataFlowPanel: true } });
    // A list edit arriving before the timer fires. This is the write that used
    // to replace the opt-out.
    await local.set({ 'ytkit-hidden-videos': ['aaaaaaaaaaa', 'bbbbbbbbbbb'] });
    await new Promise((resolve) => setTimeout(resolve, 500));

    const state = account.snapshot();
    assert.equal(Object.hasOwn(state, sync.SYNC_META_KEY), false,
        'withdrawing consent must remove the payload, not be coalesced away');
    const chunkKeys = Object.keys(state).filter((key) => key.startsWith(sync.SYNC_CHUNK_PREFIX));
    assert.deepEqual(chunkKeys, [], 'no chunk may survive the opt-out');
});

// WHEN an explicit push supersedes a debounced one, the waiters it displaces
// SHALL receive that push's real result. Telling a caller "ok" for a push that
// never ran, and whose replacement then failed, is a lie it cannot detect.
test('a superseded waiter is told the truth about the push that replaced it', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { control } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 400,
        ...settingsOptions
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    const waiter = controller.handleLocalChanges({
        'ytkit-hidden-videos': { oldValue: ['aaaaaaaaaaa'], newValue: ['aaaaaaaaaaa', 'bbbbbbbbbbb'] }
    });
    control.failMetaWrite = true;
    const explicit = await controller.syncNow();
    assert.equal(explicit.ok, false, 'the superseding push must actually fail here');

    const settled = await waiter;
    assert.equal(settled.ok, false,
        'the displaced waiter must carry the failure of the push that replaced it');
});

// ── the rollback ──

// WHEN this device has no record of the account's payload, a failed push SHALL
// NOT delete the chunk keys a peer wrote. previousMeta is read from LOCAL
// storage — what this device last recorded — so on a fresh device, or after an
// opt-out removed that key, it is null while the account still holds a peer's
// payload. Counting that as "zero previous chunks" made every index look like
// one this push had added, and the rollback deleted the peer's data.
test('a failed push does not delete a peer payload this device has no record of', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const { control } = instrumentAccount(account);

    // A peer's chunks, with no metadata this device could have recorded.
    account.setSilently({
        [`${sync.SYNC_CHUNK_PREFIX}0`]: 'PEER-CHUNK-0',
        [`${sync.SYNC_CHUNK_PREFIX}1`]: 'PEER-CHUNK-1',
        [`${sync.SYNC_CHUNK_PREFIX}2`]: 'PEER-CHUNK-2'
    });

    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });
    control.failMetaWrite = true;
    const failed = await controller.syncNow();
    assert.equal(failed.ok, false);

    const state = account.snapshot();
    const survivors = [0, 1, 2].filter((index) =>
        Object.hasOwn(state, `${sync.SYNC_CHUNK_PREFIX}${index}`));
    assert.deepEqual(survivors, [0, 1, 2],
        'the rollback must not remove chunk keys whose owner it cannot identify');
});

// WHEN the rollback itself cannot run — which is the normal case, because the
// write quota that killed the metadata write kills the restore too — the error
// SHALL say the account may be inconsistent rather than reporting a clean undo.
test('a rollback that could not run says so', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const original = account.set.bind(account);
    let ceilingReached = false;
    account.set = async (entries) => {
        if (ceilingReached || Object.hasOwn(entries || {}, sync.SYNC_META_KEY)) {
            ceilingReached = true;
            const error = new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded');
            error.code = 'SYNC_QUOTA';
            throw error;
        }
        return original(entries);
    };

    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    let thrown = null;
    try {
        await controller.handleSyncChanges({});
    } catch (_) { /* not the path under test */ }
    const result = await controller.syncNow();
    assert.equal(result.ok, false);
    // The controller wraps the error; the flag has to survive to the surface
    // that decides whether to re-push.
    thrown = result.error;
    assert.ok(thrown, 'the failure must be reported');
    assert.equal(result.error?.remoteMayBeInconsistent, true,
    'a rollback that could not run must not be reported as a clean undo');
});

// WHEN a locally-stored value fails the schema and the push repairs it, the
// user SHALL be told which setting is not being shared as they wrote it.
test('the push reports the settings it had to repair', async () => {
    const local = syncFixture(['aaaaaaaaaaa'], {
        ytSuiteSettings: {
            syncSettings: true,
            privacyDataFlowPanel: true,
            chatKeywordFilter: 'x'.repeat(20050)
        }
    });
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    const result = await controller.syncNow();
    assert.equal(result.ok, true, 'an over-long value must not stop the push');
    assert.deepEqual(result.repairedSettings, ['chatKeywordFilter'],
        'the user has to be told the value they typed is not the one being shared');
    assert.equal((await controller.getStatus()).repairedSettings.includes('chatKeywordFilter'), true,
        'and the status surface has to carry it too');
});

// WHEN the service worker is about to be suspended, a pending debounced push
// SHALL be forced out. The timer lives in the worker and dies with it, so
// without this a change made in the last moments before teardown is written
// locally and never reaches the account.
test('a pending push can be forced out before the worker is torn down', async () => {
    const local = syncFixture(['aaaaaaaaaaa']);
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 60000,
        ...settingsOptions
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    assert.equal(controller.flushLocalChanges(), null,
        'with nothing pending it must not start a push, or the worker is kept alive for nothing');

    await local.set({ 'ytkit-hidden-videos': ['aaaaaaaaaaa', 'bbbbbbbbbbb'] });
    const flushed = controller.flushLocalChanges();
    assert.ok(flushed, 'a pending push must be forceable');
    assert.equal((await flushed).ok, true);
    assert.deepEqual(readRemotePayload(account).payload.blocklists.hiddenVideos,
        ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
});

// WHEN the default debounce is chosen, it SHALL stay short enough that the MV3
// teardown window is small. This is a judgement pinned deliberately: a burst of
// hides lands in well under half a second, so anything past a second buys no
// extra coalescing and only widens the window where a change is lost.
test('the default debounce window stays under a second', () => {
    const source = fs.readFileSync(
        path.join(repoRoot, 'extension', 'core', 'settings-sync.js'), 'utf8');
    const match = source.match(/:\s*(\d+);\s*\n\s*let pendingLocalPush/);
    assert.ok(match, 'the default debounce must still be a literal here');
    assert.ok(Number(match[1]) <= 1000,
        `the default debounce is ${match[1]} ms; every millisecond is a window the worker can die in`);
});

// WHEN the worker is told it is about to be suspended, the background script
// SHALL use that notice.
test('the service worker flushes settings sync on suspend', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'extension', 'background.js'), 'utf8');
    assert.match(source, /ext\.runtime\?\.onSuspend\?\.addListener/,
        'onSuspend is the only notice the worker gets before its timers die');
    assert.match(source, /_settingsSync\?\.flushLocalChanges\?\.\(\)/);
});

// WHEN this device's local record of the account disagrees with what the
// account actually holds, the rollback SHALL follow the ACCOUNT. previousMeta
// is SYNC_LAST_META_KEY from local storage, so on a fresh device or after an
// opt-out cleared it, it is null or stale while a peer's payload is live.
// Restoring from the stale record put back the wrong number of chunks and left
// the rest of this push's bytes sitting under the peer's metadata.
test('the rollback restores what the account holds, not what this device remembered', async () => {
    // A peer's payload, complete and valid, that this device has no record of.
    const peerInfo = sync.buildSyncPayload(
        { syncSettings: true, privacyDataFlowPanel: true },
        {
            'ytkit-hidden-videos': videoIds(400, 'peeee'),
            'ytkit-video-hider-allowed-videos': [],
            'ytkit-marked-watched-videos': [],
            'ytkit-blocked-channels': [],
            'ytkit-allowed-channels': []
        },
        settingsOptions
    );
    const peerMeta = makeMeta(peerInfo, { deviceId: 'peer-device' });
    const account = makeStorage({}, 'sync');
    const seeded = { [sync.SYNC_META_KEY]: peerMeta };
    peerInfo.chunks.forEach((chunk, index) => {
        seeded[`${sync.SYNC_CHUNK_PREFIX}${index}`] = chunk;
    });
    account.setSilently(seeded);

    // This device pushes something strictly larger, and has no local record of
    // the account at all.
    const local = syncFixture(videoIds(3000, 'mineee'));
    const { control } = instrumentAccount(account);
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    control.failMetaWrite = true;
    const failed = await controller.syncNow();
    assert.equal(failed.ok, false);

    const after = account.snapshot();
    assert.deepEqual(after[sync.SYNC_META_KEY], peerMeta, 'the metadata write failed, so it must be unchanged');
    const restored = Array.from({ length: peerMeta.chunkCount },
        (_, index) => after[`${sync.SYNC_CHUNK_PREFIX}${index}`]).join('');
    assert.equal(restored, peerInfo.payloadText,
        'a peer reading this account must still assemble the payload it read before');
    const strays = Object.keys(after)
        .filter((key) => key.startsWith(sync.SYNC_CHUNK_PREFIX))
        .filter((key) => Number(key.slice(sync.SYNC_CHUNK_PREFIX.length)) >= peerMeta.chunkCount);
    assert.deepEqual(strays, [], 'the chunk indexes this push added must not outlive it');
});

test('the service worker policy knows the schema, so sync carries settings', () => {
    // An MV3 worker has no window and no module. The policy looked for the
    // schema on window only, found nothing there, and dropped every key from
    // the sync snapshot; a pull then reset every synced setting to default.
    const vm = require('node:vm');
    const worker = vm.createContext({ console, URL, TextEncoder, structuredClone });
    for (const file of ['settings-schema.js', 'persisted-domains.js', 'policy-profile.js']) {
        const source = fs.readFileSync(path.join(repoRoot, 'extension', 'core', file), 'utf8');
        vm.runInContext(source, worker, { filename: file });
    }
    const workerPolicy = vm.runInContext('YTKitCore.createPolicyProfile()', worker);
    const entry = schema.find((candidate) => candidate.type === 'boolean' && !candidate.internal
        && candidate.defaultValue === false && !sync.NON_SYNC_SETTING_KEYS.includes(candidate.key)
        && !policy.shouldScrubKey(candidate.key));
    assert.ok(entry, 'the schema has a syncable boolean setting');
    const delta = sync.buildSettingsDelta({ [entry.key]: true }, { schema, policy: workerPolicy });
    assert.equal(delta.values[entry.key], true, 'a changed setting must reach the sync payload');
    assert.ok(!delta.resetSettings.includes(entry.key), 'a changed setting must not be sent as a reset');
});

test('a truncated remote list keeps the older local entries, and Undo restores all of them', async () => {
    // Remote lists carry only the sender's newest entries once they pass the
    // sync cap. A pull replaced the local list with that tail, so a device
    // holding 3000 hides lost 500 of them, and the Undo snapshot was cut to
    // the same cap, so Undo couldn't bring them back.
    const mine = videoIds(3000, 'aaaaa');
    const local = syncFixture(mine);
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        ...settingsOptions,
        callApi: (target, method, ...args) => target[method](...args)
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    const theirs = [...mine, 'bbbbb000000'];
    const remoteInfo = sync.buildSyncPayload(
        { syncSettings: true, privacyDataFlowPanel: true },
        { ...syncFixture(theirs).snapshot() },
        settingsOptions
    );
    assert.ok(remoteInfo.truncatedDomains.includes('hiddenVideos'), 'the remote list is a truncated tail');
    const previous = readRemotePayload(account).meta;
    const remoteMeta = makeMeta(remoteInfo, {
        updatedAt: previous.updatedAt + 1000,
        sequence: previous.sequence + 1,
        deviceId: 'remote-device'
    });
    const remoteEntries = { [sync.SYNC_META_KEY]: remoteMeta };
    remoteInfo.chunks.forEach((chunk, index) => {
        remoteEntries[`${sync.SYNC_CHUNK_PREFIX}${index}`] = chunk;
    });
    account.setSilently(remoteEntries);

    const pulled = await controller.handleSyncChanges({ [sync.SYNC_META_KEY]: { newValue: remoteMeta } });
    assert.equal(pulled.ok, true);
    assert.deepEqual(local.snapshot()['ytkit-hidden-videos'], theirs, 'older local entries survive the pull');

    assert.equal((await controller.undo()).ok, true);
    assert.deepEqual(local.snapshot()['ytkit-hidden-videos'], mine, 'Undo restores every entry the device had');
});

test('a heavy payload fits the sync quota the way Chrome counts it', () => {
    // Chrome charges each item as its key plus JSON.stringify(value), so every
    // quote in a chunk costs two bytes. Measured raw, a heavy user's payload
    // fit 90 KiB and went past the 100 KiB quota once escaped, so every push
    // failed.
    const channels = (count, seed) => Array.from({ length: count }, (_, index) => ({
        id: `UC${seed}${String(index).padStart(21, '0')}`,
        name: `Channel ${index}`
    }));
    const info = sync.buildSyncPayload({ syncSettings: true }, {
        'ytkit-hidden-videos': videoIds(2500, 'hhhhh'),
        'ytkit-video-hider-allowed-videos': videoIds(1500, 'aaaaa'),
        'ytkit-marked-watched-videos': videoIds(1500, 'wwwww'),
        'ytkit-blocked-channels': channels(800, 'b'),
        'ytkit-allowed-channels': channels(400, 'a')
    }, settingsOptions);
    const costs = info.chunks.map((chunk, index) => `${sync.SYNC_CHUNK_PREFIX}${index}`.length + JSON.stringify(chunk).length);
    const total = costs.reduce((sum, cost) => sum + cost, 0);
    assert.ok(total + 1024 <= sync.SYNC_QUOTA.totalBytes, `the chunks cost ${total} bytes, leaving no room for the metadata`);
    assert.ok(Math.max(...costs) <= sync.SYNC_QUOTA.bytesPerItem, 'every chunk fits the per-item quota');
});

test('a device at the local list caps keeps every hide through a truncated pull', async () => {
    // The local hidden list holds 50,000 ids. The shared domain sanitizer
    // still cut it to 5000 on every merge, so a pull from another device
    // deleted all but the newest 5000 hides here, and an Undo snapshot of
    // full lists was refused as too large.
    const longName = (index) => `Channel ${index} `.padEnd(200, 'x');
    const channels = (count, seed) => Array.from({ length: count }, (_, index) => ({
        id: `UC${seed}${String(index).padStart(21, '0')}`,
        name: longName(index)
    }));
    const mine = videoIds(50000, 'aaaaa');
    const allowed = videoIds(50000, 'ccccc');
    const local = syncFixture(mine, {
        'ytkit-video-hider-allowed-videos': allowed,
        'ytkit-marked-watched-videos': videoIds(5000, 'wwwww'),
        'ytkit-blocked-channels': channels(2000, 'b'),
        'ytkit-allowed-channels': channels(2000, 'a')
    });
    const account = makeStorage({}, 'sync');
    const controller = sync.createSettingsSyncController({
        localStorage: local,
        syncStorage: account,
        ...settingsOptions,
        callApi: (target, method, ...args) => target[method](...args)
    });
    controller.installListeners();
    assert.equal((await controller.initialize()).ok, true);

    // The other device holds the same allowed list and one newer hide.
    const theirs = [...mine.slice(1), 'bbbbb000000'];
    const remoteInfo = sync.buildSyncPayload(
        { syncSettings: true, privacyDataFlowPanel: true },
        { ...syncFixture(theirs, { 'ytkit-video-hider-allowed-videos': allowed }).snapshot() },
        settingsOptions
    );
    assert.ok(remoteInfo.truncatedDomains.includes('hiddenVideos'));
    const previous = readRemotePayload(account).meta;
    const remoteMeta = makeMeta(remoteInfo, {
        updatedAt: previous.updatedAt + 1000,
        sequence: previous.sequence + 1,
        deviceId: 'remote-device'
    });
    const remoteEntries = { [sync.SYNC_META_KEY]: remoteMeta };
    remoteInfo.chunks.forEach((chunk, index) => {
        remoteEntries[`${sync.SYNC_CHUNK_PREFIX}${index}`] = chunk;
    });
    account.setSilently(remoteEntries);

    const pulled = await controller.handleSyncChanges({ [sync.SYNC_META_KEY]: { newValue: remoteMeta } });
    assert.equal(pulled.ok, true, `the pull must apply: ${JSON.stringify(pulled.error || null)}`);
    const after = local.snapshot()['ytkit-hidden-videos'];
    assert.equal(after.length, 50000, 'the merge keeps the list at the local cap, not 5000');
    assert.equal(after[after.length - 1], 'bbbbb000000', 'the remote device\'s newest hide arrives');
    assert.equal(local.snapshot()['ytkit-video-hider-allowed-videos'].length, 50000,
        'the allowed list keeps its local cap too');

    // The Undo snapshot holds every list at its cap, about 2.5 MB here.
    assert.equal((await controller.undo()).ok, true);
    assert.deepEqual(local.snapshot()['ytkit-hidden-videos'], mine, 'Undo restores every entry the device had');
    assert.equal(local.snapshot()['ytkit-blocked-channels'].length, 2000);
});

test('two devices editing concurrently merge settings and blocklists 3-way instead of losing updates', async () => {
    const sharedSettings = {
        syncSettings: true,
        privacyDataFlowPanel: false,
        sponsorBlock: false,
        deArrow: false
    };
    const sharedLists = {
        'ytkit-hidden-videos': ['aaaaaaaaaa0', 'aaaaaaaaaa1'],
        'ytkit-video-hider-allowed-videos': [],
        'ytkit-marked-watched-videos': [],
        'ytkit-blocked-channels': [{ id: 'UC0000000000000000000001', name: 'Base Channel' }],
        'ytkit-allowed-channels': []
    };
    const account = makeStorage({}, 'sync');
    const localA = makeStorage({ ytSuiteSettings: sharedSettings, ...sharedLists });
    const localB = makeStorage({ ytSuiteSettings: sharedSettings, ...sharedLists });

    const deviceA = sync.createSettingsSyncController({
        localStorage: localA,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });
    const deviceB = sync.createSettingsSyncController({
        localStorage: localB,
        syncStorage: account,
        localChangeDebounceMs: 0,
        ...settingsOptions
    });

    // Both devices start converged on the same base snapshot.
    assert.equal((await deviceA.initialize()).ok, true);
    assert.equal((await deviceB.initialize()).ok, true);
    assert.ok(localA.snapshot()[sync.SYNC_BASE_KEY], 'device A stores a bounded base snapshot');
    assert.ok(localB.snapshot()[sync.SYNC_BASE_KEY], 'device B stores a bounded base snapshot');

    // Device A edits privacyDataFlowPanel=true, unhides aaaaaaaaaa0, hides bbbbbbbbbb1, blocks a new channel, and pushes.
    await localA.set({
        ytSuiteSettings: { ...localA.snapshot().ytSuiteSettings, privacyDataFlowPanel: true },
        'ytkit-hidden-videos': ['aaaaaaaaaa1', 'bbbbbbbbbb1'],
        'ytkit-blocked-channels': [
            { id: 'UC0000000000000000000001', name: 'Base Channel' },
            { id: 'UC0000000000000000000002', name: 'Channel A' }
        ]
    });
    assert.equal((await deviceA.syncNow()).ok, true);

    // Before Device B pulls A's push, Device B edits sponsorBlock=true, unhides aaaaaaaaaa1, hides cccccccccc2, and blocks Channel B.
    await localB.set({
        ytSuiteSettings: { ...localB.snapshot().ytSuiteSettings, sponsorBlock: true },
        'ytkit-hidden-videos': ['aaaaaaaaaa0', 'cccccccccc2'],
        'ytkit-blocked-channels': [
            { id: 'UC0000000000000000000001', name: 'Base Channel' },
            { id: 'UC0000000000000000000003', name: 'Channel B' }
        ]
    });

    // Device B pushes while diverged: must detect divergence and 3-way merge instead of overwriting A's changes.
    const mergedPush = await deviceB.syncNow();
    assert.equal(mergedPush.ok, true);
    assert.equal(mergedPush.merged, true);
    assert.equal(localB.snapshot().ytSuiteSettings.privacyDataFlowPanel, true, 'Device A setting survives');
    assert.equal(localB.snapshot().ytSuiteSettings.sponsorBlock, true, 'Device B setting survives');
    assert.deepEqual(
        [...localB.snapshot()['ytkit-hidden-videos']].sort(),
        ['bbbbbbbbbb1', 'cccccccccc2'],
        'both hides survive and both unhides are respected'
    );
    assert.deepEqual(
        localB.snapshot()['ytkit-blocked-channels'].map((row) => row.id).sort(),
        ['UC0000000000000000000001', 'UC0000000000000000000002', 'UC0000000000000000000003']
    );

    // Device A pulls the merged revision and converges on the exact same state.
    const mergedMeta = account.snapshot()[sync.SYNC_META_KEY];
    const pulledA = await deviceA.handleSyncChanges({ [sync.SYNC_META_KEY]: { newValue: mergedMeta } });
    assert.equal(pulledA.ok, true);
    assert.equal(localA.snapshot().ytSuiteSettings.privacyDataFlowPanel, true);
    assert.equal(localA.snapshot().ytSuiteSettings.sponsorBlock, true);
    assert.deepEqual([...localA.snapshot()['ytkit-hidden-videos']].sort(), ['bbbbbbbbbb1', 'cccccccccc2']);
});

test('an incoming remote pull merges with unpushed local edits instead of discarding them', async () => {
    const sharedSettings = {
        syncSettings: true,
        privacyDataFlowPanel: false,
        sponsorBlock: false
    };
    const sharedLists = {
        'ytkit-hidden-videos': ['aaaaaaaaaa0'],
        'ytkit-video-hider-allowed-videos': [],
        'ytkit-marked-watched-videos': [],
        'ytkit-blocked-channels': [],
        'ytkit-allowed-channels': []
    };
    const account = makeStorage({}, 'sync');
    const localA = makeStorage({ ytSuiteSettings: sharedSettings, ...sharedLists });
    const localB = makeStorage({ ytSuiteSettings: sharedSettings, ...sharedLists });
    const deviceA = sync.createSettingsSyncController({ localStorage: localA, syncStorage: account, ...settingsOptions });
    const deviceB = sync.createSettingsSyncController({ localStorage: localB, syncStorage: account, ...settingsOptions });

    assert.equal((await deviceA.initialize()).ok, true);
    assert.equal((await deviceB.initialize()).ok, true);

    // Device A pushes privacyDataFlowPanel=true and hides bbbbbbbbbb1.
    await localA.set({
        ytSuiteSettings: { ...localA.snapshot().ytSuiteSettings, privacyDataFlowPanel: true },
        'ytkit-hidden-videos': ['aaaaaaaaaa0', 'bbbbbbbbbb1']
    });
    assert.equal((await deviceA.syncNow()).ok, true);

    // Device B has unpushed local edits (sponsorBlock=true, hides cccccccccc2) when A's sync change arrives.
    localB.setSilently({
        ytSuiteSettings: { ...localB.snapshot().ytSuiteSettings, sponsorBlock: true },
        'ytkit-hidden-videos': ['aaaaaaaaaa0', 'cccccccccc2']
    });
    const remoteMeta = account.snapshot()[sync.SYNC_META_KEY];
    const pulledB = await deviceB.handleSyncChanges({ [sync.SYNC_META_KEY]: { newValue: remoteMeta } });
    assert.equal(pulledB.ok, true);
    assert.equal(pulledB.merged, true);
    assert.equal(localB.snapshot().ytSuiteSettings.privacyDataFlowPanel, true);
    assert.equal(localB.snapshot().ytSuiteSettings.sponsorBlock, true);
    assert.deepEqual(
        [...localB.snapshot()['ytkit-hidden-videos']].sort(),
        ['aaaaaaaaaa0', 'bbbbbbbbbb1', 'cccccccccc2']
    );

    // Disabling sync removes the local base snapshot along with last-meta and undo.
    await localB.set({ ytSuiteSettings: { ...localB.snapshot().ytSuiteSettings, syncSettings: false } });
    const disabled = await deviceB.handleLocalChanges({
        ytSuiteSettings: {
            oldValue: { ...localB.snapshot().ytSuiteSettings, syncSettings: true },
            newValue: localB.snapshot().ytSuiteSettings
        }
    });
    assert.equal(disabled.ok, true);
    assert.equal(localB.snapshot()[sync.SYNC_BASE_KEY], undefined);
});

test('3-way merge preserves oversized skipped settings, ignores older remote revisions, and honors prefer on add/add channel conflicts', async () => {
    const account = makeStorage({}, 'sync');
    const initialNotes = { dQw4w9WgXcQ: 'initial note' };
    const localA = makeStorage({
        ytSuiteSettings: { syncSettings: true, privacyDataFlowPanel: false, videoNotesData: initialNotes },
        'ytkit-hidden-videos': [],
        'ytkit-video-hider-allowed-videos': [],
        'ytkit-marked-watched-videos': [],
        'ytkit-blocked-channels': [],
        'ytkit-allowed-channels': []
    });
    const localB = makeStorage(localA.snapshot());
    const deviceA = sync.createSettingsSyncController({ localStorage: localA, syncStorage: account, ...settingsOptions });
    const deviceB = sync.createSettingsSyncController({ localStorage: localB, syncStorage: account, ...settingsOptions });

    assert.equal((await deviceA.initialize()).ok, true);
    assert.equal((await deviceB.initialize()).ok, true);

    // 1. Device A toggles privacyDataFlowPanel and adds a channel; Device B grows videoNotesData past 24 KiB and adds the same channel with a different name.
    const bigNotes = {};
    for (let i = 0; i < 600; i += 1) {
        bigNotes[`vid${String(i).padStart(8, '0')}`] = `Note entry ${i} ${'x'.repeat(50)}`;
    }
    await localA.set({
        ytSuiteSettings: { ...localA.snapshot().ytSuiteSettings, privacyDataFlowPanel: true },
        'ytkit-blocked-channels': [{ id: 'UC0000000000000000000099', name: 'Remote Name' }]
    });
    assert.equal((await deviceA.syncNow()).ok, true);

    // Make remote strictly newer than B's next clock so prefer === 'remote' on add/add conflict.
    const remoteMetaNow = account.snapshot()[sync.SYNC_META_KEY];
    const futureMeta = { ...remoteMetaNow, updatedAt: Date.now() + 60000 };
    account.setSilently({ [sync.SYNC_META_KEY]: futureMeta });

    localB.setSilently({
        ytSuiteSettings: { ...localB.snapshot().ytSuiteSettings, videoNotesData: bigNotes },
        'ytkit-blocked-channels': [{ id: 'UC0000000000000000000099', name: 'Local Name' }]
    });
    const mergedPush = await deviceB.syncNow();
    assert.equal(mergedPush.ok, true);
    assert.equal(localB.snapshot().ytSuiteSettings.privacyDataFlowPanel, true);
    assert.equal(Object.keys(localB.snapshot().ytSuiteSettings.videoNotesData).length, 600,
        'oversized skipped local setting must survive 3-way merge intact');
    assert.equal(localB.snapshot()['ytkit-blocked-channels'][0].name, 'Remote Name',
        'concurrent add/add channel conflict must honor prefer === remote');

    // 2. An older remote snapshot must NOT roll back newer local state during initialize().
    const olderInfo = sync.buildSyncPayload(
        { syncSettings: true, privacyDataFlowPanel: false },
        {},
        settingsOptions
    );
    const currentLast = localB.snapshot()[sync.SYNC_LAST_META_KEY];
    const olderMeta = makeMeta(olderInfo, {
        updatedAt: currentLast.updatedAt - 60000,
        sequence: Math.max(1, currentLast.sequence - 1),
        deviceId: 'stale-device'
    });
    const olderEntries = { [sync.SYNC_META_KEY]: olderMeta };
    olderInfo.chunks.forEach((chunk, index) => {
        olderEntries[`${sync.SYNC_CHUNK_PREFIX}${index}`] = chunk;
    });
    account.setSilently(olderEntries);

    const reinit = await deviceB.initialize();
    assert.equal(reinit.ok, true);
    assert.equal(localB.snapshot().ytSuiteSettings.privacyDataFlowPanel, true,
        'older remote revision must not revert newer local state');
    assert.equal(readRemotePayload(account).payload.settings.values.privacyDataFlowPanel, true,
        'newer local state must replace the stale remote revision');
});
