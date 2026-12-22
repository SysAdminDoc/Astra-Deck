(() => {
    'use strict';

    const root = globalThis;
    const core = root.YTKitCore || (root.YTKitCore = {});
    if (core.createCredentialVault) return;

    const SESSION_PREFIX = 'ytkitAiCredential:';
    const PROVIDER_POLICIES = Object.freeze({
        openai: Object.freeze({
            origin: 'https://api.openai.com',
            defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
            credentialHeader: 'Authorization',
            credentialPrefix: 'Bearer '
        }),
        anthropic: Object.freeze({
            origin: 'https://api.anthropic.com',
            defaultEndpoint: 'https://api.anthropic.com/v1/messages',
            credentialHeader: 'x-api-key',
            credentialPrefix: ''
        }),
        gemini: Object.freeze({
            origin: 'https://generativelanguage.googleapis.com',
            defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
            credentialHeader: 'x-goog-api-key',
            credentialPrefix: ''
        }),
        ollama: Object.freeze({
            origin: 'http://127.0.0.1:11434',
            defaultEndpoint: 'http://127.0.0.1:11434/v1/chat/completions',
            credentialHeader: '',
            credentialPrefix: ''
        })
    });
    // Holds a key the same way, but it's not an AI provider: the summary path
    // validates its endpoint against PROVIDER_POLICIES alone and can't reach this.
    const SERVICE_POLICIES = Object.freeze({
        filmot: Object.freeze({
            origin: 'https://apiv1.filmot.com',
            defaultEndpoint: 'https://apiv1.filmot.com/api/v1/getvideos',
            credentialHeader: 'X-API-Key',
            credentialPrefix: ''
        })
    });
    const STORED_POLICIES = Object.freeze({ ...PROVIDER_POLICIES, ...SERVICE_POLICIES });
    const SENSITIVE_QUERY_KEYS = /^(?:key|api[-_]?key|token|access[-_]?token|client[-_]?secret|credential|auth|authorization)$/i;

    function normalizeProvider(provider) {
        const normalized = String(provider || '').trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(PROVIDER_POLICIES, normalized)
            ? normalized
            : null;
    }

    function normalizeStoredProvider(provider) {
        const normalized = String(provider || '').trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(STORED_POLICIES, normalized)
            ? normalized
            : null;
    }

    function validateProviderEndpoint(provider, endpoint) {
        const normalizedProvider = normalizeProvider(provider);
        if (!normalizedProvider) throw new Error('Unsupported AI provider.');
        const policy = PROVIDER_POLICIES[normalizedProvider];
        const parsed = new URL(String(endpoint || policy.defaultEndpoint));
        if (parsed.origin !== policy.origin) {
            throw new Error(`The ${normalizedProvider} endpoint must use ${policy.origin}.`);
        }
        for (const key of parsed.searchParams.keys()) {
            if (SENSITIVE_QUERY_KEYS.test(key)) {
                throw new Error('Credentials are not allowed in AI endpoint URLs.');
            }
        }
        return { provider: normalizedProvider, policy, url: parsed.toString() };
    }

    function createIndexedDbCredentialStore(options = {}) {
        const indexedDb = options.indexedDB || root.indexedDB;
        const databaseName = options.databaseName || 'ytkit-credential-vault';
        const storeName = options.storeName || 'credentials';

        function openDatabase() {
            if (!indexedDb?.open) return Promise.reject(new Error('Persistent credential storage is unavailable.'));
            return new Promise((resolve, reject) => {
                const request = indexedDb.open(databaseName, 1);
                request.onupgradeneeded = () => {
                    if (!request.result.objectStoreNames.contains(storeName)) {
                        request.result.createObjectStore(storeName);
                    }
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error || new Error('Could not open credential storage.'));
            });
        }

        async function transact(mode, operation) {
            const db = await openDatabase();
            try {
                return await new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, mode);
                    const store = transaction.objectStore(storeName);
                    let request;
                    try { request = operation(store); } catch (error) { reject(error); return; }
                    // Resolve on commit, not on request success: a write can
                    // still abort at commit time (quota) after onsuccess.
                    let result;
                    request.onsuccess = () => { result = request.result; };
                    request.onerror = () => reject(request.error || new Error('Credential storage transaction failed.'));
                    transaction.oncomplete = () => resolve(result);
                    transaction.onabort = () => reject(transaction.error || new Error('Credential storage transaction aborted.'));
                });
            } finally {
                db.close();
            }
        }

        return Object.freeze({
            get(provider) { return transact('readonly', (store) => store.get(provider)); },
            set(provider, credential) { return transact('readwrite', (store) => store.put(credential, provider)); },
            delete(provider) { return transact('readwrite', (store) => store.delete(provider)); }
        });
    }

    function createCredentialVault(options = {}) {
        const sessionStorage = options.sessionStorage || root.chrome?.storage?.session || null;
        const persistentStore = options.persistentStore || createIndexedDbCredentialStore(options);
        const memorySession = new Map();

        async function sessionGet(provider) {
            const key = SESSION_PREFIX + provider;
            if (sessionStorage?.get) {
                const result = await sessionStorage.get(key);
                return typeof result?.[key] === 'string' ? result[key] : '';
            }
            return memorySession.get(provider) || '';
        }

        async function sessionSet(provider, credential) {
            const key = SESSION_PREFIX + provider;
            if (sessionStorage?.set) {
                await sessionStorage.set({ [key]: credential });
                return;
            }
            memorySession.set(provider, credential);
        }

        async function sessionDelete(provider) {
            const key = SESSION_PREFIX + provider;
            if (sessionStorage?.remove) {
                await sessionStorage.remove(key);
                return;
            }
            memorySession.delete(provider);
        }

        // Bumped when a set or remove starts and again when it finishes, so a
        // get whose persistent read overlapped one knows its value is stale.
        const generations = new Map();
        function bumpGeneration(provider) {
            generations.set(provider, (generations.get(provider) || 0) + 1);
        }

        async function get(provider) {
            const normalized = normalizeStoredProvider(provider);
            if (!normalized || normalized === 'ollama') return '';
            const generation = generations.get(normalized) || 0;
            const sessionValue = await sessionGet(normalized);
            if (sessionValue) return sessionValue;
            const persisted = await persistentStore.get(normalized);
            if (typeof persisted === 'string' && persisted) {
                // A remove or set that ran during the read owns the session
                // slot now; caching this value would resurrect or clobber it.
                if ((generations.get(normalized) || 0) === generation) {
                    await sessionSet(normalized, persisted);
                }
                return persisted;
            }
            return '';
        }

        async function set(provider, credential, setOptions = {}) {
            const normalized = normalizeStoredProvider(provider);
            if (!normalized || normalized === 'ollama') throw new Error('This provider does not accept a stored credential.');
            const value = String(credential || '').trim();
            if (!value || value.length > 4096 || /[\r\n\0]/.test(value)) {
                throw new Error('Credential must be 1-4096 characters without control characters.');
            }
            bumpGeneration(normalized);
            try {
                if (setOptions.remember === true) {
                    let previousPersisted = '';
                    let hasPreviousSnapshot = false;
                    try {
                        previousPersisted = await persistentStore.get(normalized);
                        hasPreviousSnapshot = true;
                    } catch (_) {
                        // reason: pre-read is best-effort for rollback only
                    }
                    // Persistent write first: a failed remember operation must not
                    // delete or supersede the legacy durable copy during migration.
                    await persistentStore.set(normalized, value);
                    try {
                        await sessionSet(normalized, value);
                    } catch (sessionError) {
                        if (hasPreviousSnapshot) {
                            try {
                                if (previousPersisted) await persistentStore.set(normalized, previousPersisted);
                                else await persistentStore.delete(normalized);
                            } catch (_) {
                                // reason: best-effort rollback of durable store when session write fails
                            }
                        }
                        throw sessionError;
                    }
                } else {
                    // Session write first so a session failure never deletes an
                    // existing durable credential (and never blocks on persistent reads).
                    await sessionSet(normalized, value);
                    await persistentStore.delete(normalized);
                }
            } finally {
                bumpGeneration(normalized);
            }
            return { provider: normalized, configured: true, remembered: setOptions.remember === true };
        }

        async function remove(provider) {
            const normalized = normalizeStoredProvider(provider);
            if (!normalized || normalized === 'ollama') throw new Error('This provider has no stored credential.');
            bumpGeneration(normalized);
            try {
                let persistError = null;
                try {
                    await persistentStore.delete(normalized);
                } catch (error) {
                    persistError = error;
                }
                try {
                    await sessionDelete(normalized);
                } catch (sessionError) {
                    throw persistError || sessionError;
                }
                if (persistError) throw persistError;
            } finally {
                bumpGeneration(normalized);
            }
            return { provider: normalized, configured: false, remembered: false };
        }

        async function status() {
            const providers = {};
            for (const provider of Object.keys(STORED_POLICIES)) {
                if (provider === 'ollama') {
                    providers[provider] = { configured: true, remembered: false, credentialRequired: false };
                    continue;
                }
                const sessionValue = await sessionGet(provider);
                const persisted = await persistentStore.get(provider);
                providers[provider] = {
                    configured: Boolean(sessionValue || persisted),
                    remembered: Boolean(persisted),
                    credentialRequired: true
                };
            }
            return providers;
        }

        async function migrateLegacy(settings) {
            const source = settings && typeof settings === 'object' && !Array.isArray(settings)
                ? { ...settings }
                : {};
            const credential = typeof source.aiSummaryApiKey === 'string'
                ? source.aiSummaryApiKey.trim()
                : '';
            if (!credential) {
                delete source.aiSummaryApiKey;
                return { migrated: false, settings: source };
            }
            const provider = normalizeProvider(source.aiSummaryProvider) || 'openai';
            if (provider === 'ollama') {
                delete source.aiSummaryApiKey;
                return { migrated: false, settings: source };
            }
            await set(provider, credential, { remember: true });
            delete source.aiSummaryApiKey;
            return { migrated: true, provider, settings: source };
        }

        return Object.freeze({ get, set, remove, status, migrateLegacy });
    }

    Object.assign(core, {
        AI_PROVIDER_POLICIES: PROVIDER_POLICIES,
        SERVICE_CREDENTIAL_POLICIES: SERVICE_POLICIES,
        createCredentialVault,
        createIndexedDbCredentialStore,
        normalizeAiProvider: normalizeProvider,
        validateAiProviderEndpoint: validateProviderEndpoint
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            PROVIDER_POLICIES,
            SERVICE_POLICIES,
            createCredentialVault,
            createIndexedDbCredentialStore,
            normalizeProvider,
            validateProviderEndpoint
        };
    }
})();
