(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.storageRead) return;

    const extensionStateCache = Object.create(null);
    let pendingStorageWrites = Object.create(null);
    let pendingStorageFlush = null;
    let extensionStateReady = false;
    let extensionStateReadyPromise = null;
    let storageChangeListenerInstalled = false;
    let storageFlushGuardsInstalled = false;
    const STORAGE_WRITE_DEBOUNCE_MS = 140;
    // Exponential backoff on persistent storage failures (e.g. QUOTA_BYTES
    // exceeded, corrupted profile). Without a backoff, a single quota error
    // would retry every 140 ms forever, saturating the SW IPC channel and
    // flooding the console.
    const STORAGE_FLUSH_MIN_BACKOFF_MS = 500;
    const STORAGE_FLUSH_MAX_BACKOFF_MS = 60000;
    let storageFlushBackoffMs = 0;
    let storageFlushFailureCount = 0;
    let storageFlushInFlight = null;
    // True from pagehide until the page is shown again (a back/forward cache
    // restore). While it is set, a write does not wait behind another one.
    let pageHiding = false;
    // Settings save() surfaces its own failures (rollback + role=alert toast)
    // and the flush retries with backoff, but fire-and-forget auxiliary writes
    // — watch progress, sticky-chat layout, the low-power backup — never
    // observed {ok:false}. On a persistently failing store their data was lost
    // at tab close behind nothing louder than a console.warn.
    //
    // Reported once per failure EPISODE, not once per failed flush: a full
    // disk fails every retry, and a toast per retry would be its own problem.
    // Cleared on the first success so a later episode reports again.
    const STORAGE_PERSISTENT_FAILURE_THRESHOLD = 3;
    let storagePersistentFailureReported = false;
    let onStoragePersistentFailure = null;

    // Private windows. Viewing history, Watch Feed consumption, in-app saves
    // and fetch caches written from a private (or unknown) context live only
    // in this tab's cache and never reach chrome.storage, so regular storage
    // and backups never change and closing the tab clears them. Reads still
    // fall through to the regular values, which is what makes the private
    // Watch Feed a copy. A key held here also ignores later storage echoes,
    // or a regular tab's write would overwrite the private copy.
    const privateMemoryKeys = new Set();
    let privateMemoryNoticeSent = false;

    // Listeners in this script's own world. Both notices used to be window
    // events, and a page shares window events with its content scripts: page
    // script could read every stored change off `detail`, and could dispatch
    // one of its own to make this side apply a change that never happened (an
    // empty hidden list, a blank watch-time ledger, any setting).
    const storageChangeListeners = new Set();
    const privateMemoryWriteListeners = new Set();

    function subscribe(listeners, listener) {
        if (typeof listener !== 'function') return () => {};
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    }

    function notify(listeners, payload) {
        for (const listener of [...listeners]) {
            try {
                listener(payload);
            } catch (error) {
                console.warn('[YTKit] Storage listener failed:', error);
            }
        }
    }

    function onStorageChanged(listener) {
        return subscribe(storageChangeListeners, listener);
    }

    // Signals between Astra tabs (Pause Other Tabs, picture-in-picture
    // handoff). They were BroadcastChannels on YouTube's origin, which page
    // script can open as well: any page could pause playback in every other
    // tab or take picture-in-picture away from it. A signal is now a write to
    // extension storage under its own key, which page script can neither read
    // nor write, and the userscript host carries it between tabs through the
    // manager's storage the same way. The change listener hands it to this
    // world's subscribers and keeps it out of the cache and out of the
    // storage-change fan-out. A signal from a private window is removed as soon
    // as it lands, so the window leaves nothing behind on disk.
    const TAB_SIGNAL_PREFIX = '_ytkitTabSignal:';
    const tabSignalListeners = new Map();
    const tabSignalSource = (() => {
        try {
            if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
        } catch (_) {
            // reason: crypto can be missing in a test context; the fallback below is unique enough per tab
        }
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    })();
    let tabSignalSequence = 0;

    function tabSignalScope() {
        return typeof core.privateContextState === 'function' ? core.privateContextState() : 'unknown';
    }

    function onTabSignal(channel, listener) {
        if (typeof channel !== 'string' || !channel || typeof listener !== 'function') return () => {};
        let listeners = tabSignalListeners.get(channel);
        if (!listeners) {
            listeners = new Set();
            tabSignalListeners.set(channel, listeners);
        }
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
            if (listeners.size === 0 && tabSignalListeners.get(channel) === listeners) tabSignalListeners.delete(channel);
        };
    }

    // Resolves true once the signal is written; false when this tab can't
    // reach extension storage (the caller degrades the way it did when a
    // BroadcastChannel couldn't open).
    function postTabSignal(channel, payload = null) {
        if (typeof channel !== 'string' || !channel) return Promise.resolve(false);
        if (!core.hasExtensionContext?.() || typeof chrome?.storage?.local?.set !== 'function') return Promise.resolve(false);
        tabSignalSequence += 1;
        const key = TAB_SIGNAL_PREFIX + channel;
        const scope = tabSignalScope();
        const signal = { source: tabSignalSource, seq: tabSignalSequence, at: Date.now(), scope, payload };
        let written;
        try {
            written = Promise.resolve(chrome.storage.local.set({ [key]: signal }));
        } catch (error) {
            written = Promise.reject(error);
        }
        return written.then(() => {
            if (scope === 'private' && typeof chrome.storage.local.remove === 'function') {
                void Promise.resolve(chrome.storage.local.remove(key)).catch(() => {
                    // reason: the next signal overwrites the key anyway
                });
            }
            return true;
        }, (error) => {
            console.warn(`[YTKit] Tab signal ${channel} could not be sent:`, error);
            return false;
        });
    }

    function deliverTabSignal(key, change) {
        const signal = change?.newValue;
        if (!signal || typeof signal !== 'object' || signal.source === tabSignalSource) return;
        // A private window and a regular one don't signal each other. A tab
        // that can't tell which it is (the userscript) takes every signal.
        const scope = tabSignalScope();
        if (signal.scope !== scope && signal.scope !== 'unknown' && scope !== 'unknown') return;
        const listeners = tabSignalListeners.get(key.slice(TAB_SIGNAL_PREFIX.length));
        if (!listeners) return;
        for (const listener of [...listeners]) {
            try {
                listener(signal.payload, { at: signal.at });
            } catch (error) {
                console.warn('[YTKit] Tab signal listener failed:', error);
            }
        }
    }

    function onPrivateMemoryWrite(listener) {
        return subscribe(privateMemoryWriteListeners, listener);
    }

    function keepsInPrivateMemory(key) {
        const state = typeof core.privateContextState === 'function' ? core.privateContextState() : 'unknown';
        if (state === 'regular') return false;
        const classify = core.persistedDomains?.isPrivateMemoryStorageKey;
        // Without the registry nothing says which keys are history, so every
        // write stays in memory: losing a private session's state beats
        // leaking it.
        return typeof classify === 'function' ? classify(key) === true : true;
    }

    function splitPrivateMemoryWrites(entries) {
        const durable = Object.create(null);
        const held = [];
        for (const key of Object.keys(entries)) {
            if (keepsInPrivateMemory(key)) {
                privateMemoryKeys.add(key);
                held.push(key);
            } else {
                durable[key] = entries[key];
            }
        }
        if (held.length > 0 && !privateMemoryNoticeSent) {
            privateMemoryNoticeSent = true;
            notify(privateMemoryWriteListeners);
        }
        return { durable, held };
    }

    function hasPrivateMemoryKeys() {
        return privateMemoryKeys.size > 0;
    }

    function setStoragePersistentFailureHandler(handler) {
        onStoragePersistentFailure = typeof handler === 'function' ? handler : null;
    }

    function reportPersistentStorageFailure(error, keys) {
        if (storagePersistentFailureReported) return;
        if (storageFlushFailureCount < STORAGE_PERSISTENT_FAILURE_THRESHOLD) return;
        storagePersistentFailureReported = true;
        if (!onStoragePersistentFailure) return;
        try {
            onStoragePersistentFailure({
                error,
                failureCount: storageFlushFailureCount,
                // Bounded: this reaches a toast and a diagnostic ring entry.
                keys: Array.isArray(keys) ? keys.slice(0, 10) : []
            });
        } catch (_) {
            // reason: a reporting surface that throws must not take the
            // storage layer down with it — the retry loop still matters.
        }
    }

    // Support-only reset surface for stale YouTube page state. This is an
    // exact allowlist: never broaden it to prefixes because YouTube and other
    // extensions can store unrelated data on the same origin. In particular,
    // no `ytkit-*` / Astra settings, cookies, Cache Storage, or IndexedDB data
    // are in scope.
    const YOUTUBE_RESET_STATE_KEYS = Object.freeze([
        'yt.config_',
        'yt.global_',
        'yt.innertube::nextId',
        'yt.innertube::requests',
        'yt.logging.errors',
        'yt-player-audio-track-language',
        'yt-player-bandwidth',
        'yt-player-caption-display-settings',
        'yt-player-caption-language',
        'yt-player-live-latency',
        'yt-player-performance-cap',
        'yt-player-quality',
        'yt-player-volume',
        'yt-remote-cast-installed',
        'yt-remote-connected-devices',
        'yt-remote-device-id',
        'yt-remote-fast-check-period',
        'yt-remote-session-app',
        'yt-remote-session-browser-channel',
        'yt-remote-session-name'
    ]);
    const YOUTUBE_RESET_STATE_KEY_SET = new Set(YOUTUBE_RESET_STATE_KEYS);
    const YOUTUBE_RESET_MAX_VALUE_BYTES = 128 * 1024;
    const YOUTUBE_RESET_MAX_SNAPSHOT_BYTES = 512 * 1024;

    function createYouTubeStateManager(options = {}) {
        const localStore = options.localStorage;
        const sessionStore = options.sessionStorage;
        const origin = String(options.origin || '');
        if (!localStore || !sessionStore) throw new Error('YouTube storage is unavailable');
        if (!/^https:\/\/(?:(?:[a-z0-9-]+\.)?(?:youtube\.com|youtube-nocookie\.com)|youtu\.be)$/i.test(origin)) {
            throw new Error('YouTube state reset is restricted to YouTube origins');
        }

        const areas = Object.freeze({ local: localStore, session: sessionStore });

        function readRecords(store) {
            const records = [];
            const oversized = [];
            for (const key of YOUTUBE_RESET_STATE_KEYS) {
                const value = store.getItem(key);
                if (value === null) continue;
                if (new Blob([value]).size > YOUTUBE_RESET_MAX_VALUE_BYTES) {
                    // Bloated values (yt.innertube::requests is the usual
                    // offender) are exactly what reset targets. They cannot be
                    // snapshotted for Undo, but they must not block the reset —
                    // clear() removes them without a recovery record.
                    oversized.push(key);
                    continue;
                }
                records.push([key, value]);
            }
            return { records, oversized };
        }

        function validateRecords(records) {
            if (!Array.isArray(records) || records.length > YOUTUBE_RESET_STATE_KEYS.length) {
                throw new Error('YouTube state snapshot has an invalid record list');
            }
            const seen = new Set();
            return records.map((record) => {
                if (!Array.isArray(record) || record.length !== 2) throw new Error('YouTube state snapshot record is malformed');
                const [key, value] = record;
                if (!YOUTUBE_RESET_STATE_KEY_SET.has(key) || seen.has(key) || typeof value !== 'string') {
                    throw new Error('YouTube state snapshot contains an unsupported record');
                }
                if (new Blob([value]).size > YOUTUBE_RESET_MAX_VALUE_BYTES) {
                    throw new Error('YouTube state snapshot value exceeds the recovery limit');
                }
                seen.add(key);
                return [key, value];
            });
        }

        function validateSnapshot(snapshot) {
            if (!snapshot || snapshot.schemaVersion !== 1 || snapshot.origin !== origin) {
                throw new Error('YouTube state snapshot does not match this tab');
            }
            const normalized = {
                schemaVersion: 1,
                origin,
                local: validateRecords(snapshot.local),
                session: validateRecords(snapshot.session)
            };
            if (new Blob([JSON.stringify(normalized)]).size > YOUTUBE_RESET_MAX_SNAPSHOT_BYTES) {
                throw new Error('YouTube state snapshot exceeds the recovery limit');
            }
            return normalized;
        }

        function snapshot() {
            const localRead = readRecords(localStore);
            const sessionRead = readRecords(sessionStore);
            const normalized = validateSnapshot({
                schemaVersion: 1,
                origin,
                local: localRead.records,
                session: sessionRead.records
            });
            // Advisory only — validateSnapshot() drops this field, so staged
            // clear/restore snapshots stay schema-exact.
            normalized.oversized = [
                ...localRead.oversized.map((key) => `local:${key}`),
                ...sessionRead.oversized.map((key) => `session:${key}`)
            ];
            return normalized;
        }

        function clear(snapshotValue) {
            const normalized = validateSnapshot(snapshotValue);
            const cleared = [];
            const skipped = [];
            try {
                for (const [area, records] of [['local', normalized.local], ['session', normalized.session]]) {
                    const store = areas[area];
                    for (const [key, value] of records) {
                        if (store.getItem(key) !== value) {
                            skipped.push(`${area}:${key}`);
                            continue;
                        }
                        store.removeItem(key);
                        cleared.push([area, key, value]);
                    }
                }
            } catch (error) {
                for (const [area, key, value] of cleared) areas[area].setItem(key, value);
                throw error;
            }
            // Oversized values were excluded from the snapshot (no Undo
            // record fits the recovery limit). Clear them anyway — after the
            // undoable clears committed — and report them as not-undoable.
            const notUndoable = [];
            for (const [area, records] of [['local', normalized.local], ['session', normalized.session]]) {
                const store = areas[area];
                const snapshotted = new Set(records.map(([key]) => key));
                for (const key of YOUTUBE_RESET_STATE_KEYS) {
                    if (snapshotted.has(key)) continue;
                    try {
                        const value = store.getItem(key);
                        if (value === null) continue;
                        if (new Blob([value]).size <= YOUTUBE_RESET_MAX_VALUE_BYTES) continue;
                        store.removeItem(key);
                        notUndoable.push(`${area}:${key}`);
                    } catch (_) {
                        skipped.push(`${area}:${key}`);
                    }
                }
            }
            return {
                cleared: cleared.map(([area, key]) => `${area}:${key}`),
                skipped,
                notUndoable
            };
        }

        function restore(snapshotValue) {
            const normalized = validateSnapshot(snapshotValue);
            const candidates = [
                ...normalized.local.map(([key, value]) => ['local', key, value]),
                ...normalized.session.map(([key, value]) => ['session', key, value])
            ];
            // Undo never overwrites state YouTube recreated after the reset.
            // Restore only keys that are still absent; this also makes the
            // original staged snapshot safe when clear() skipped a changed key.
            const targets = candidates.filter(([area, key]) => areas[area].getItem(key) === null);
            const skipped = candidates
                .filter(([area, key]) => areas[area].getItem(key) !== null)
                .map(([area, key]) => `${area}:${key}`);
            const before = targets.map(([area, key]) => [area, key, areas[area].getItem(key)]);
            const applied = [];
            try {
                for (const [area, key, value] of targets) {
                    areas[area].setItem(key, value);
                    applied.push(`${area}:${key}`);
                }
            } catch (error) {
                for (const [area, key, previous] of before) {
                    if (!applied.includes(`${area}:${key}`)) continue;
                    if (previous === null) areas[area].removeItem(key);
                    else areas[area].setItem(key, previous);
                }
                throw error;
            }
            return { restored: applied, skipped };
        }

        return Object.freeze({ clear, restore, snapshot });
    }

    function emitStorageUpdate(changes, source = 'chrome-storage') {
        notify(storageChangeListeners, { changes, source });
    }

    // chrome.storage reports every write back to the tab that made it, and
    // the cache took each report as the newest value. With two writes to one
    // key in flight, the first one's echo put the older value back: hide video
    // A, hide B before A's save had come back, and B reappeared. A third hide
    // in that window was built on the rolled-back list and dropped B for good.
    //
    // Reports arrive in the order the writes landed. So a report for a key is
    // older than this tab's own state whenever the tab has a write for that
    // key still queued, or sent and not yet echoed. Those reports are dropped;
    // the echo of the tab's newest write is the one that gets through.
    //
    // Sent values wait here for their echo, oldest first.
    const unechoedWrites = new Map();
    // A write that matched what was already stored produces no echo at all,
    // so a sent value stops waiting this long after its save resolved.
    const UNECHOED_WRITE_GRACE_MS = 1500;

    // chrome hands objects back with their keys sorted and drops what JSON
    // drops, so an echo is compared the way JSON would see both sides.
    function sameStoredValue(a, b) {
        if (a === b) return true;
        const plain = (value) => (value === undefined || typeof value === 'function'
            || (typeof value === 'number' && !Number.isFinite(value)) ? null : value);
        a = plain(a);
        b = plain(b);
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
        const aIsArray = Array.isArray(a);
        if (aIsArray !== Array.isArray(b)) return false;
        if (aIsArray) {
            if (a.length !== b.length) return false;
            for (let index = 0; index < a.length; index += 1) {
                if (!sameStoredValue(a[index], b[index])) return false;
            }
            return true;
        }
        const kept = (object) => Object.keys(object)
            .filter((key) => object[key] !== undefined && typeof object[key] !== 'function');
        const aKeys = kept(a);
        if (aKeys.length !== kept(b).length) return false;
        for (const key of aKeys) {
            if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
            if (!sameStoredValue(a[key], b[key])) return false;
        }
        return true;
    }

    function forgetUnechoedWrite(key, entry) {
        const waiting = unechoedWrites.get(key);
        if (!waiting) return;
        const at = waiting.indexOf(entry);
        if (at === -1) return;
        waiting.splice(at, 1);
        if (waiting.length === 0) unechoedWrites.delete(key);
    }

    // Two tabs editing one key inside the same save window. Without a merge,
    // the report of the other tab's write is dropped above (this tab's own
    // write is newer and lands after it), so the later write wins whole: a
    // video hidden in one tab vanished when another tab hid a different one,
    // and two tabs playing at once each dropped watch time the other counted.
    // A key with a resolver is merged three ways instead. `base` is what the
    // store held before the other tab's write (the change's oldValue), so
    // `local` minus `base` is this tab's unsaved edit and `remote` minus
    // `base` is the other tab's. The result keeps both.
    const storageMergeResolvers = new Map();

    function registerStorageMergeResolver(key, resolver) {
        if (typeof key !== 'string' || !key) return () => {};
        if (typeof resolver !== 'function') {
            storageMergeResolvers.delete(key);
            return () => {};
        }
        storageMergeResolvers.set(key, resolver);
        return () => {
            if (storageMergeResolvers.get(key) === resolver) storageMergeResolvers.delete(key);
        };
    }

    function getStorageMergeResolver(key) {
        return storageMergeResolvers.get(key) || null;
    }

    // Runs a resolver and never lets one break the change listener: a resolver
    // that throws, or hands back nothing, leaves this tab's value in place,
    // which is what happened before resolvers existed.
    function resolveStorageMerge(key, local, remote, base) {
        const resolver = storageMergeResolvers.get(key);
        if (!resolver) return { merged: false, value: remote };
        try {
            const value = resolver({ key, local, remote, base });
            if (value === undefined) return { merged: false, value: local };
            return { merged: true, value };
        } catch (error) {
            console.warn(`[YTKit] Storage merge for ${key} failed; keeping this tab's value.`, error);
            return { merged: false, value: local };
        }
    }

    // A list whose items have an identity (a video id, a channel's id, handle
    // or URL). The other tab's additions and removals are replayed onto this
    // tab's list, so the order stays this tab's and a merge that changes
    // nothing returns an equal list (no write goes out for it). `identify`
    // returns one key or several; two items are the same when any key matches.
    function mergeIdentityList(identify = (item) => item) {
        const keysOf = (item) => {
            let keys;
            try { keys = identify(item); } catch (_) { keys = null; /* reason: an item the identity can't read has no keys and is kept as is */ }
            const list = Array.isArray(keys) ? keys : [keys];
            return list.filter((key) => key !== null && key !== undefined && key !== '').map(String);
        };
        const keySetOf = (items) => {
            const keys = new Set();
            for (const item of items) for (const key of keysOf(item)) keys.add(key);
            return keys;
        };
        const within = (keys, item) => keysOf(item).some((key) => keys.has(key));
        return ({ local, remote, base }) => {
            const localList = Array.isArray(local) ? local : [];
            const remoteList = Array.isArray(remote) ? remote : [];
            const baseList = Array.isArray(base) ? base : [];
            const baseKeys = keySetOf(baseList);
            const remoteKeys = keySetOf(remoteList);
            // Items the other tab removed: there before, gone from its write.
            const removedKeys = keySetOf(baseList.filter((item) => !within(remoteKeys, item)));
            const merged = localList.filter((item) => !within(removedKeys, item));
            const mergedKeys = keySetOf(merged);
            for (const item of remoteList) {
                // Only what the other tab added. An item this tab removed since
                // the base is in the base, so it stays removed.
                if (within(baseKeys, item) || within(mergedKeys, item)) continue;
                merged.push(item);
                for (const key of keysOf(item)) mergedKeys.add(key);
            }
            return merged;
        };
    }

    // A ledger of seconds per day plus a running total (Watch Time Tracker).
    // Both tabs only ever add, so this tab's growth since the base is added on
    // top of the other tab's value. A shrink (old days pruned) is not a delta.
    function mergeNumericLedger({ local, remote, base }) {
        const plainObject = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
        const amount = (value) => {
            const number = Number(value);
            return Number.isFinite(number) ? number : 0;
        };
        const localLedger = plainObject(local);
        const remoteLedger = plainObject(remote);
        const baseLedger = plainObject(base);
        const localDays = plainObject(localLedger.days);
        const baseDays = plainObject(baseLedger.days);
        const merged = { ...remoteLedger, days: { ...plainObject(remoteLedger.days) } };
        for (const [day, seconds] of Object.entries(localDays)) {
            const growth = amount(seconds) - amount(baseDays[day]);
            if (growth > 0) merged.days[day] = amount(merged.days[day]) + growth;
        }
        const totalGrowth = amount(localLedger.total) - amount(baseLedger.total);
        if (totalGrowth > 0) merged.total = amount(remoteLedger.total) + totalGrowth;
        return merged;
    }

    // A caller may go on changing the array or object it handed over (Video
    // Hider pushes its next hide onto the list it just saved). The value that
    // waits for its echo is a copy of what was sent, the way JSON sees it, or
    // it would grow to look like the next save and take that save's echo.
    function snapshotSentValue(value) {
        if (!value || typeof value !== 'object') return value;
        try {
            return JSON.parse(JSON.stringify(value));
        } catch (_) {
            return value;
        }
    }

    // True when `change` is older than what this tab already holds for `key`.
    function isSupersededByLocalWrite(key, change) {
        const waiting = unechoedWrites.get(key);
        if (waiting) {
            const at = 'newValue' in change
                ? waiting.findIndex((entry) => sameStoredValue(entry.value, change.newValue))
                : -1;
            if (at === -1) {
                // Not one of ours. If the store held this tab's newest saved
                // value just before it, it landed after everything sent from
                // here (a save that changed nothing gets no echo and would
                // otherwise shield its key for the whole grace period).
                const newest = waiting[waiting.length - 1];
                const landedAfterOurs = newest.saved === true
                    && 'oldValue' in change
                    && sameStoredValue(newest.value, change.oldValue);
                // Otherwise it landed before the write still waiting.
                if (!landedAfterOurs) return true;
                unechoedWrites.delete(key);
            } else {
                // Ours. Earlier sends that never echoed changed nothing.
                waiting.splice(0, at + 1);
                if (waiting.length > 0) return true;
                unechoedWrites.delete(key);
            }
        }
        return Object.prototype.hasOwnProperty.call(pendingStorageWrites, key);
    }

    // Keys deleted while the initial get(null) is in flight. Cleared once the
    // preload has resolved and the merge can no longer overwrite them.
    const preloadWindowDeletions = new Set();

    // Set when the one-shot preload read rejected. Read by ytkit.js after
    // settings load so the degraded state reaches the user and the diagnostic
    // ring, instead of only a console.warn nobody sees.
    let storagePreloadError = null;

    function getStoragePreloadError() {
        return storagePreloadError;
    }

    async function preloadExtensionState() {
        if (extensionStateReady) return;
        if (extensionStateReadyPromise) return extensionStateReadyPromise;
        extensionStateReadyPromise = (async () => {
            if (core.hasExtensionContext()) {
                try {
                    // Skip-if-present merge: the onChanged listener is installed
                    // before this preload resolves and may write a fresher value
                    // into the cache during the get(null) round-trip. Listener
                    // values are always at-or-newer than this snapshot, so never
                    // clobber a key the cache already holds.
                    const snapshot = await chrome.storage.local.get(null);
                    for (const k in snapshot) {
                        if (preloadWindowDeletions.has(k) || k.startsWith(TAB_SIGNAL_PREFIX)) continue;
                        if (!Object.prototype.hasOwnProperty.call(extensionStateCache, k)) {
                            extensionStateCache[k] = snapshot[k];
                        }
                    }
                } catch (error) {
                    console.warn('[YTKit] Storage preload failed:', error);
                    // The cache stays empty and extensionStateReady still flips
                    // true, so settingsManager.load() merges {} over defaults and
                    // every feature runs at factory settings for the rest of this
                    // tab session — while the popup, which reads storage on its
                    // own, keeps showing the user's real values. Nothing is lost
                    // (save() diffs against the same-session baseline), but the
                    // two surfaces silently disagree. Record the failure so the
                    // page can say so instead of pretending these ARE the
                    // user's settings.
                    storagePreloadError = error instanceof Error
                        ? error
                        : new Error(String(error && error.message ? error.message : error));
                }
            }
            extensionStateReady = true;
            preloadWindowDeletions.clear();
        })();
        try {
            await extensionStateReadyPromise;
        } finally {
            extensionStateReadyPromise = null;
        }
    }

    function storageRead(key, defaultValue) {
        return Object.prototype.hasOwnProperty.call(extensionStateCache, key)
            ? extensionStateCache[key]
            : defaultValue;
    }

    // Every cached key that starts with `prefix`, for the backup domains stored
    // as one key per item (`ytkit_pc_*`).
    function storageReadPrefix(prefix) {
        const entries = {};
        if (typeof prefix !== 'string' || !prefix) return entries;
        for (const key of Object.keys(extensionStateCache)) {
            if (key.startsWith(prefix)) entries[key] = extensionStateCache[key];
        }
        return entries;
    }

    function hasPendingStorageWrites() {
        return Object.keys(pendingStorageWrites).length > 0;
    }

    function schedulePendingStorageFlush() {
        if (pendingStorageFlush || !core.hasExtensionContext() || !hasPendingStorageWrites()) return;
        const delay = Math.max(STORAGE_WRITE_DEBOUNCE_MS, storageFlushBackoffMs);
        pendingStorageFlush = setTimeout(() => {
            pendingStorageFlush = null;
            void flushPendingStorageWrites();
        }, delay);
    }

    function flushPendingStorageWrites() {
        if (pendingStorageFlush) {
            clearTimeout(pendingStorageFlush);
            pendingStorageFlush = null;
        }
        if (!hasPendingStorageWrites()) {
            return storageFlushInFlight || Promise.resolve({ ok: true });
        }
        if (!core.hasExtensionContext()) {
            // The extension was updated, reloaded or disabled while this tab
            // stayed open. The panel keeps working against extensionStateCache,
            // so without this branch every setSync/immediate write resolved
            // { ok: true } and imports, undo/rollback confirmations and "Settings
            // saved" toasts all claimed success for writes that could never
            // reach disk. The { ok, error } contract exists precisely so a
            // persistence failure cannot be reported as success — the messaging
            // paths already reject with this same wording.
            return storageFlushInFlight || Promise.resolve({
                ok: false,
                error: new Error('Extension context invalidated. Reload the page.')
            });
        }
        if (storageFlushInFlight && !pageHiding) {
            // Serialize flushes: with two set() calls in flight, an OLDER
            // failed flush could merge-back and retry its stale values over
            // a NEWER value the competing flush already persisted, leaving
            // disk and cache divergent until the next write.
            return storageFlushInFlight.then((result) => {
                if (result && result.ok === false && storageFlushBackoffMs > 0) {
                    // The in-flight flush failed and scheduled a backoff —
                    // flushing immediately here would cancel that timer and
                    // hammer a persistent quota error once per waiting
                    // caller. Wait out the backoff, then flush.
                    return new Promise((resolve) => {
                        setTimeout(() => resolve(flushPendingStorageWrites()), storageFlushBackoffMs);
                    });
                }
                return flushPendingStorageWrites();
            });
        }

        const writes = pendingStorageWrites;
        pendingStorageWrites = Object.create(null);
        const sent = Object.keys(writes).map((key) => {
            const entry = { value: snapshotSentValue(writes[key]), saved: false };
            const waiting = unechoedWrites.get(key);
            if (waiting) waiting.push(entry);
            else unechoedWrites.set(key, [entry]);
            return [key, entry];
        });

        // Never rejects: failures merge back for retry. The resolved
        // { ok, error } result is how callers that need write confirmation
        // (e.g. the settings-import transaction) observe a failed flush.
        const flush = chrome.storage.local.set(writes).then(() => {
            // Success — clear any backoff so the next flush runs on the
            // normal debounce schedule instead of the failure cadence.
            storageFlushBackoffMs = 0;
            storageFlushFailureCount = 0;
            storagePersistentFailureReported = false;
            for (const [, entry] of sent) entry.saved = true;
            setTimeout(() => {
                for (const [key, entry] of sent) forgetUnechoedWrite(key, entry);
            }, UNECHOED_WRITE_GRACE_MS);
            return { ok: true };
        }).catch((error) => {
            console.warn('[YTKit] Storage flush failed:', error);
            // Merge back onto a prototype-less target so retries cannot
            // inherit Object.prototype entries. Newer pending writes that
            // arrived while the failing set() was in flight take precedence
            // over the ones that failed.
            const merged = Object.create(null);
            for (const [key, entry] of sent) {
                // A value is retried only while it is still this tab's newest
                // send for its key. A page that is going away can have a
                // newer one in flight behind it, or already landed, and the
                // retry would put the older value back over that.
                const waiting = unechoedWrites.get(key);
                const at = waiting ? waiting.indexOf(entry) : -1;
                if (at !== -1 && at === waiting.length - 1) merged[key] = writes[key];
                // Nothing landed, so no echo is coming. Back in the queue,
                // the value stays ahead of older reports.
                forgetUnechoedWrite(key, entry);
            }
            Object.assign(merged, pendingStorageWrites);
            pendingStorageWrites = merged;
            // Exponential backoff so persistent failures (QUOTA_BYTES,
            // corrupted profile) do not retry every 140 ms forever.
            storageFlushFailureCount += 1;
            storageFlushBackoffMs = Math.min(
                STORAGE_FLUSH_MAX_BACKOFF_MS,
                STORAGE_FLUSH_MIN_BACKOFF_MS * Math.pow(2, Math.min(storageFlushFailureCount - 1, 8))
            );
            schedulePendingStorageFlush();
            reportPersistentStorageFailure(error, Object.keys(writes));
            return { ok: false, error };
        });
        // The page is going away with a write still in flight. Waiting behind
        // it would leave these values to a continuation that never runs once
        // the page is gone, so they went out now, alongside it. The store
        // still receives the two in the order they were sent.
        if (storageFlushInFlight) return flush;
        storageFlushInFlight = flush.finally(() => {
            storageFlushInFlight = null;
        });
        return storageFlushInFlight;
    }

    function storageWriteMany(entries, options = {}) {
        Object.assign(extensionStateCache, entries);
        const { durable, held } = splitPrivateMemoryWrites(entries);
        Object.assign(pendingStorageWrites, durable);
        // A held key never reaches disk. Say so in the result, or a caller
        // that confirms persistence (import, undo) reports it saved.
        const noteHeld = (result) => (held.length ? { ...result, heldInMemory: held } : result);

        if (options.immediate) {
            return flushPendingStorageWrites().then(noteHeld);
        }

        schedulePendingStorageFlush();
        return Promise.resolve(noteHeld({ ok: true, queued: true }));
    }

    function storageWrite(key, value, options = {}) {
        return storageWriteMany({ [key]: value }, options);
    }

    function storageReadJSON(key, defaultValue) {
        const rawValue = storageRead(key, undefined);
        if (rawValue === undefined || rawValue === null || rawValue === '') return defaultValue;
        if (typeof rawValue === 'string') {
            try {
                const parsed = JSON.parse(rawValue);
                return parsed ?? defaultValue;
            } catch (_) {
                return defaultValue;
            }
        }
        if (typeof rawValue === 'object') return rawValue;
        return defaultValue;
    }

    function storageWriteJSON(key, value, options = {}) {
        return storageWrite(key, value, options);
    }

    function installStorageFlushGuards() {
        if (storageFlushGuardsInstalled) return;
        const flush = () => { void flushPendingStorageWrites(); };
        window.addEventListener('beforeunload', flush, { capture: true });
        window.addEventListener('pagehide', () => {
            pageHiding = true;
            flush();
        }, { capture: true });
        window.addEventListener('pageshow', () => { pageHiding = false; });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flush();
        });
        storageFlushGuardsInstalled = true;
    }

    function installStorageChangeListener() {
        if (storageChangeListenerInstalled) return;
        if (!core.hasExtensionContext() || !chrome.storage?.onChanged) return;
        chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName !== 'local') return;
            try {
                const normalizedChanges = {};
                for (const [key, change] of Object.entries(changes)) {
                    if (key.startsWith(TAB_SIGNAL_PREFIX)) {
                        deliverTabSignal(key, change);
                        continue;
                    }
                    if (privateMemoryKeys.has(key)) continue;
                    // Decided before isSupersededByLocalWrite, which consumes
                    // this tab's echoes from the waiting list.
                    const ownEcho = 'newValue' in change
                        && (unechoedWrites.get(key) || []).some((entry) => sameStoredValue(entry.value, change.newValue));
                    if (isSupersededByLocalWrite(key, change)) {
                        // Another tab's write that landed before this tab's
                        // queued or unechoed one. Ours lands last, so it has
                        // to carry the other tab's edit too.
                        if (ownEcho || !('newValue' in change) || !storageMergeResolvers.has(key)) continue;
                        const local = extensionStateCache[key];
                        const { merged, value } = resolveStorageMerge(key, local, change.newValue, change.oldValue);
                        if (!merged || sameStoredValue(value, local)) continue;
                        extensionStateCache[key] = value;
                        // Still queued: the queued payload becomes the merge,
                        // so no extra write. Already sent: one more write, so
                        // the merge is what the store ends up holding.
                        pendingStorageWrites[key] = value;
                        schedulePendingStorageFlush();
                        normalizedChanges[key] = { oldValue: local, newValue: value };
                        continue;
                    }
                    if ('newValue' in change) {
                        extensionStateCache[key] = change.newValue;
                        preloadWindowDeletions.delete(key);
                    } else {
                        delete extensionStateCache[key];
                        // The preload's skip-if-present merge only protects keys
                        // the cache HOLDS; a key deleted during the get(null)
                        // round-trip is absent, so the stale snapshot value used
                        // to come straight back. Record it for the merge.
                        if (!extensionStateReady) preloadWindowDeletions.add(key);
                    }
                    normalizedChanges[key] = {
                        oldValue: change.oldValue,
                        newValue: change.newValue
                    };
                }
                if (Object.keys(normalizedChanges).length > 0) emitStorageUpdate(normalizedChanges);
            } catch (error) {
                console.error('[YTKit] Storage listener error:', error);
            }
        });
        storageChangeListenerInstalled = true;
    }

    Object.assign(core, {
        createYouTubeStateManager,
        flushPendingStorageWrites,
        getStorageMergeResolver,
        getStoragePreloadError,
        hasPrivateMemoryKeys,
        mergeIdentityList,
        mergeNumericLedger,
        registerStorageMergeResolver,
        installStorageChangeListener,
        installStorageFlushGuards,
        onPrivateMemoryWrite,
        onStorageChanged,
        onTabSignal,
        postTabSignal,
        preloadExtensionState,
        storageRead,
        storageReadJSON,
        storageReadPrefix,
        storageWrite,
        storageWriteJSON,
        storageWriteMany,
        setStoragePersistentFailureHandler
    });
    core.YOUTUBE_RESET_STATE_KEYS = YOUTUBE_RESET_STATE_KEYS;
})();
