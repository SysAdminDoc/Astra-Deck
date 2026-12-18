(() => {
    'use strict';

    // the StorageManager cache+debounce layer
    // moved out of the 44k-line ytkit.js monolith into a focused core
    // module. NOTE: there are TWO storage layers in this codebase and this
    // module is the HIGH-LEVEL one:
    //
    // - extension/core/storage.js  -> low-level cache + chrome.storage
    // wire-up + debounced background
    // writes + change-listener fan-out.
    // Exposes storageRead / storageWrite /
    // storageWriteMany / flushPendingStorageWrites.
    //
    // - this module (storage-manager.js) -> per-monolith convenience layer
    // on top of the low-level functions:
    // in-memory cache, dirty set, debounce,
    // local-write echo dedupe for the
    // background.js relay loop, and an
    // unload-flush guard.
    //
    // The name collision between core.storageRead (low-level) and the
    // monolith's `StorageManager.get` (high-level) is a known confusion;
    // the new export is named `createStorageCache` to disambiguate, while
    // the call site in ytkit.js keeps the local variable name
    // `StorageManager` for minimal-diff continuity with and earlier.
    //
    // Dependencies are passed in as accessor callbacks so unit tests can
    // stub the chrome.storage round-trip with plain object mocks.

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.createStorageCache) return;

    // Module-scoped so the guard actually spans factory invocations: it is
// keyed on the window whose listeners were installed. The value is every
// manager registered on that window, so the single hook flushes all of them.
const _installedUnloadHooks = new WeakMap();

const DEFAULT_ECHO_TTL_MS = 1500;
    const DEFAULT_SAVE_DEBOUNCE_MS = 500;

    function createStorageCache(options = {}) {
        const storageRead = typeof options.storageRead === 'function'
            ? options.storageRead
            : () => null;
        const storageWrite = typeof options.storageWrite === 'function'
            ? options.storageWrite
            : () => Promise.resolve();
        const storageWriteMany = typeof options.storageWriteMany === 'function'
            ? options.storageWriteMany
            : () => Promise.resolve();
        const flushPendingStorageWrites = typeof options.flushPendingStorageWrites === 'function'
            ? options.flushPendingStorageWrites
            : () => Promise.resolve();
        const getSaveDebounceMs = typeof options.getSaveDebounceMs === 'function'
            ? options.getSaveDebounceMs
            : () => DEFAULT_SAVE_DEBOUNCE_MS;
        const echoTtlMs = Number.isFinite(options.echoTtlMs) && options.echoTtlMs > 0
            ? options.echoTtlMs
            : DEFAULT_ECHO_TTL_MS;
        // Resolvers registered on this manager win; otherwise the shared
        // registry in core/storage.js, the one the low-level layer merges with.
        const sharedMergeResolver = typeof options.getMergeResolver === 'function'
            ? options.getMergeResolver
            : (key) => (typeof core.getStorageMergeResolver === 'function' ? core.getStorageMergeResolver(key) : null);
        const localMergeResolvers = new Map();

        const manager = {
            _cache: {},
            _dirty: new Set(),
            _saveTimeout: null,
            _pageHiding: false,
            _recentLocalWrites: new Map(),

            _serialize(value) {
                try {
                    return JSON.stringify(value);
                } catch (_) {
                    return String(value);
                }
            },

            _rememberLocalWrite(key, value) {
                const serialized = this._serialize(value);
                let values = this._recentLocalWrites.get(key);
                if (!values) {
                    values = new Map();
                    this._recentLocalWrites.set(key, values);
                }
                let tokens = values.get(serialized);
                if (!tokens) {
                    tokens = new Set();
                    values.set(serialized, tokens);
                }
                const token = {};
                tokens.add(token);
                setTimeout(() => {
                    const activeValues = this._recentLocalWrites.get(key);
                    const activeTokens = activeValues?.get(serialized);
                    if (!activeTokens?.delete(token)) return;
                    if (activeTokens.size === 0) activeValues.delete(serialized);
                    if (activeValues.size === 0) this._recentLocalWrites.delete(key);
                }, echoTtlMs);
            },

            consumeLocalEcho(key, value) {
                const serialized = this._serialize(value);
                const values = this._recentLocalWrites.get(key);
                const tokens = values?.get(serialized);
                if (!tokens?.size) return false;
                const token = tokens.values().next().value;
                tokens.delete(token);
                if (tokens.size === 0) values.delete(serialized);
                if (values.size === 0) this._recentLocalWrites.delete(key);
                return true;
            },

            get(key, defaultVal = null) {
                if (Object.prototype.hasOwnProperty.call(this._cache, key)) {
                    return this._cache[key];
                }
                const val = storageRead(key, defaultVal);
                // Only cache a REAL read. Caching a miss stored the first
                // caller's fallback under the key, so a later call site with a
                // different default silently received the first one's value,
                // and a get() that ran before preload latched the default over
                // whatever was actually on disk.
                if (val !== defaultVal) this._cache[key] = val;
                return val;
            },

            set(key, value) {
                this._cache[key] = value;
                this._dirty.add(key);
                this._rememberLocalWrite(key, value);
                // The debounce timer dies with the page, so a save made while
                // the page is going away is written now. Watch time and the
                // resume position both save from their own pagehide handlers.
                if (this._pageHiding) {
                    this._flushNow();
                    return;
                }
                this._scheduleSave();
            },

            _flushNow() {
                if (this._saveTimeout) {
                    clearTimeout(this._saveTimeout);
                    this._saveTimeout = null;
                }
                if (this._dirty.size > 0) this._flush();
            },

            _scheduleSave() {
                if (this._saveTimeout) return;
                this._saveTimeout = setTimeout(() => this._flush(), getSaveDebounceMs());
            },

            _flush() {
                this._saveTimeout = null;
                const toSave = [...this._dirty];
                if (toSave.length === 0) return;

                const payload = {};
                for (const key of toSave) {
                    payload[key] = this._cache[key];
                    this._dirty.delete(key);
                }

                void storageWriteMany(payload, { immediate: true });
            },

            setSync(key, value) {
                this._cache[key] = value;
                this._dirty.delete(key);
                this._rememberLocalWrite(key, value);
                // Resolves { ok, error } — never rejects. Callers that must
                // confirm persistence (settings import) inspect the result;
                // fire-and-forget callers can keep ignoring it.
                return storageWrite(key, value, { immediate: true });
            },

            registerMergeResolver(key, resolver) {
                if (typeof key !== 'string' || !key) return;
                if (typeof resolver === 'function') localMergeResolvers.set(key, resolver);
                else localMergeResolvers.delete(key);
            },

            _mergeResolverFor(key) {
                return localMergeResolvers.get(key) || sharedMergeResolver(key) || null;
            },

            // Applies another tab's value and returns the value this tab now
            // holds, which is what callers should hand to features. A key with
            // a save still waiting on the debounce used to lose that save here
            // (the dirty flag was cleared under it). With a resolver, the
            // waiting edit is merged onto the incoming value, three ways against
            // `change.oldValue`, and saved again only when the merge differs
            // from what arrived. Equal means the other tab already has this
            // tab's edit, so no write goes out and no echo can loop back.
            syncFromExternal(key, value, change) {
                const resolver = this._dirty.has(key) && value !== undefined ? this._mergeResolverFor(key) : null;
                if (resolver) {
                    let merged;
                    try {
                        merged = resolver({ key, local: this._cache[key], remote: value, base: change?.oldValue });
                    } catch (error) {
                        merged = undefined;
                        console.warn(`[YTKit] Merge for ${key} failed; the incoming value replaces this tab's.`, error);
                    }
                    if (merged !== undefined) {
                        this._cache[key] = merged;
                        if (this._serialize(merged) === this._serialize(value)) {
                            this._dirty.delete(key);
                        } else {
                            this._scheduleSave();
                        }
                        return merged;
                    }
                }
                if (value === undefined) delete this._cache[key];
                else this._cache[key] = value;
                this._dirty.delete(key);
                return value;
            },

            // Idempotent install of beforeunload / yt-navigate-start hooks
            // that flush pending writes. The guard is MODULE-scoped and keyed
            // on the window: a per-factory WeakSet made the "idempotent across
            // multiple factory invocations" claim false, so a second call site
            // would stack listeners closing over a dead manager.
            _initUnloadFlush() {
                if (typeof window === 'undefined' || typeof document === 'undefined') return;
                const entry = { manager: this, flushPendingStorageWrites };
                const registered = _installedUnloadHooks.get(window);
                if (registered) {
                    // The hook is already installed; a later manager joins it
                    // instead of being skipped.
                    if (!registered.some((item) => item.manager === this)) registered.push(entry);
                    return;
                }
                const managers = [entry];
                _installedUnloadHooks.set(window, managers);
                window.addEventListener('beforeunload', () => {
                    for (const { manager: self, flushPendingStorageWrites: flushPending } of managers) {
                        self._flushNow();
                        void flushPending();
                    }
                });
                // pagehide comes after beforeunload, and it is where features
                // make their last save. Capture, so the flag is up before any
                // of their handlers on this window run. A page restored from
                // the back/forward cache goes back to debounced saves.
                window.addEventListener('pagehide', () => {
                    for (const { manager: self, flushPendingStorageWrites: flushPending } of managers) {
                        self._pageHiding = true;
                        self._flushNow();
                        void flushPending();
                    }
                }, { capture: true });
                window.addEventListener('pageshow', () => {
                    for (const { manager: self } of managers) self._pageHiding = false;
                });
                document.addEventListener('yt-navigate-start', () => {
                    for (const { manager: self, flushPendingStorageWrites: flushPending } of managers) {
                        if (self._dirty.size > 0) self._flush();
                        void flushPending();
                    }
                });
            }
        };

        return manager;
    }

    Object.assign(core, {
        createStorageCache
    });
})();
