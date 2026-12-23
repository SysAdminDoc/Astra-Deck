(() => {
    'use strict';

    const root = globalThis;
    const core = root.YTKitCore || (root.YTKitCore = {});
    if (core.createCredentialVault) return;

    const SESSION_PREFIX = 'ytkitAiCredential:';
    // defaultModel answers when the model box is empty. Ollama has none: it can
    // only run what's installed, so the worker asks it for the first one.
    const PROVIDER_POLICIES = Object.freeze({
        openai: Object.freeze({
            origin: 'https://api.openai.com',
            defaultModel: 'gpt-6-luna',
            defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
            credentialHeader: 'Authorization',
            credentialPrefix: 'Bearer '
        }),
        anthropic: Object.freeze({
            origin: 'https://api.anthropic.com',
            defaultModel: 'claude-haiku-5-5',
            defaultEndpoint: 'https://api.anthropic.com/v1/messages',
            credentialHeader: 'x-api-key',
            credentialPrefix: ''
        }),
        gemini: Object.freeze({
            origin: 'https://generativelanguage.googleapis.com',
            defaultModel: 'gemini-3.6-flash',
            defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent',
            credentialHeader: 'x-goog-api-key',
            credentialPrefix: ''
        }),
        ollama: Object.freeze({
            origin: 'http://127.0.0.1:11434',
            defaultModel: '',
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
    // Defaults Astra shipped before, with the day each provider switches the
    // model off. A profile still holding one never chose it.
    const RETIRED_DEFAULT_MODELS = Object.freeze({
        'gpt-4o-mini': '2027-01-14',
        'gemini-2.0-flash': '2026-06-01'
    });
    const RETIRED_DEFAULT_ENDPOINTS = Object.freeze([
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent'
    ]);
    // Room for the longest summary. A model the user typed may think first, and
    // that counts against the same limit.
    const ANSWER_TOKENS = 4000;
    const THINKING_ANSWER_TOKENS = 12000;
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

    function retireDefaultAiModel(settings) {
        if (Object.hasOwn(RETIRED_DEFAULT_MODELS, settings?.aiSummaryModel)) settings.aiSummaryModel = '';
        if (RETIRED_DEFAULT_ENDPOINTS.includes(settings?.aiSummaryEndpoint)) {
            settings.aiSummaryEndpoint = PROVIDER_POLICIES.openai.defaultEndpoint;
        }
        return settings;
    }

    function resolveAiModel(provider, typed) {
        const model = String(typed || '').trim();
        return model || PROVIDER_POLICIES[normalizeProvider(provider)]?.defaultModel || '';
    }

    // An address the user never typed follows the provider. Gemini names the
    // model in the path, so there it follows the model too.
    function resolveAiEndpoint(provider, typed, model) {
        const policy = PROVIDER_POLICIES[normalizeProvider(provider)];
        const address = String(typed || '').trim();
        const isDefault = !address || RETIRED_DEFAULT_ENDPOINTS.includes(address)
            || Object.values(PROVIDER_POLICIES).some((entry) => entry.defaultEndpoint === address);
        if (!isDefault || !policy) return address;
        if (policy !== PROVIDER_POLICIES.gemini) return policy.defaultEndpoint;
        const name = String(model || policy.defaultModel).replace(/^models\//, '');
        return `${policy.origin}/v1beta/models/${encodeURIComponent(name)}:generateContent`;
    }

    // The fields differ by provider: GPT-6 refuses max_tokens, Ollama knows
    // nothing else. Only our own default is known to accept thinking off.
    function buildAiPayload(provider, model, prompt) {
        const usesDefault = model === PROVIDER_POLICIES[provider]?.defaultModel;
        const messages = [{ role: 'user', content: prompt }];
        const limit = usesDefault ? ANSWER_TOKENS : THINKING_ANSWER_TOKENS;
        if (provider === 'gemini') return { contents: [{ parts: [{ text: prompt }] }] };
        if (provider === 'anthropic') {
            return { model, max_tokens: limit, messages, ...(usesDefault && { thinking: { type: 'disabled' } }) };
        }
        if (provider === 'openai') {
            return { model, messages, max_completion_tokens: limit, ...(usesDefault && { reasoning_effort: 'none' }) };
        }
        return { model, messages, max_tokens: ANSWER_TOKENS };
    }

    function answerError(code, message) {
        const error = new Error(message);
        error.code = code;
        return error;
    }

    // The answer's text, or an error that says why there isn't one. A thinking
    // block can come first, so the text is found by its type, not its place.
    function readAiAnswer(provider, data) {
        let text = '';
        let ending = '';
        if (provider === 'anthropic') {
            text = (data?.content || []).filter((block) => block?.type === 'text').map((block) => block.text).join('');
            ending = data?.stop_reason;
        } else if (provider === 'gemini') {
            const candidate = data?.candidates?.[0];
            text = (candidate?.content?.parts || []).filter((part) => part?.text && !part.thought).map((part) => part.text).join('');
            ending = data?.promptFeedback?.blockReason ? 'SAFETY' : candidate?.finishReason;
        } else {
            const choice = data?.choices?.[0];
            text = typeof choice?.message?.content === 'string' ? choice.message.content : '';
            ending = choice?.message?.refusal ? 'refusal' : choice?.finish_reason;
        }
        if (['refusal', 'content_filter', 'SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(ending)) {
            throw answerError('AI_ANSWER_REFUSED', `The model declined to answer (${ending}).`);
        }
        if (['length', 'max_tokens', 'MAX_TOKENS'].includes(ending)) {
            throw answerError('AI_ANSWER_CUT_OFF', `The answer hit its length limit (${ending}).`);
        }
        if (!text.trim()) throw answerError('AI_ANSWER_EMPTY', 'The model sent no text.');
        return text;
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
        validateAiProviderEndpoint: validateProviderEndpoint,
        retireDefaultAiModel,
        resolveAiModel,
        resolveAiEndpoint,
        buildAiPayload,
        readAiAnswer
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            PROVIDER_POLICIES,
            SERVICE_POLICIES,
            createCredentialVault,
            createIndexedDbCredentialStore,
            normalizeProvider,
            validateProviderEndpoint,
            retireDefaultAiModel,
            resolveAiModel,
            resolveAiEndpoint,
            buildAiPayload,
            readAiAnswer
        };
    }
})();
