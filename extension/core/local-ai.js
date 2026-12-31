(() => {
    'use strict';

    // Shared adapter for Chrome's built-in AI task APIs. Keep feature code
    // independent from the legacy window.ai names so a browser rollout or a
    // userscript host can expose either API generation without changing the
    // lane-selection contract.
    const root = globalThis;
    const core = root.YTKitCore || (root.YTKitCore = {});
    if (core.localAi) return;

    const API_DEFINITIONS = Object.freeze({
        summarizer: Object.freeze({ globalName: 'Summarizer', legacyName: 'summarizer' }),
        translator: Object.freeze({ globalName: 'Translator', legacyName: 'translator' }),
        languageDetector: Object.freeze({ globalName: 'LanguageDetector', legacyName: 'languageDetector' }),
        prompt: Object.freeze({ globalName: 'LanguageModel', legacyName: 'languageModel' })
    });
    const AVAILABILITY_VALUES = new Set([
        'available', 'downloadable', 'downloading', 'unavailable', 'unknown'
    ]);

    function getFactory(kind, scope = root) {
        const definition = API_DEFINITIONS[kind];
        if (!definition || !scope) return null;
        try {
            return scope[definition.globalName]
                || scope.ai?.[definition.legacyName]
                || null;
        } catch (_) {
            return null;
        }
    }

    function has(kind, scope = root) {
        return Boolean(getFactory(kind, scope));
    }

    function normalizeAvailability(value) {
        if (value === true) return 'available';
        if (value === false || value == null) return 'unavailable';
        const normalized = String(value).trim().toLowerCase();
        return AVAILABILITY_VALUES.has(normalized) ? normalized : 'unknown';
    }

    // Chromium can leave this question unanswered: Summarizer and LanguageModel were
    // still pending after 60 s on 153, with no on-device model, while Translator took
    // 1 ms. Every caller waits on the answer before it shows anything else.
    const AVAILABILITY_TIMEOUT_MS = 5000;

    async function availability(kind, options = {}, scope = root) {
        const factory = getFactory(kind, scope);
        if (!factory) return 'unavailable';
        if (typeof factory.availability !== 'function') return 'unknown';
        let timer = null;
        try {
            const unanswered = new Promise((resolve) => {
                timer = setTimeout(() => resolve('unavailable'), AVAILABILITY_TIMEOUT_MS);
            });
            return normalizeAvailability(await Promise.race([factory.availability(options), unanswered]));
        } catch (_) {
            return 'unavailable';
        } finally {
            clearTimeout(timer);
        }
    }

    // 'pt-BR' and 'pt_BR' give 'pt'. '' for anything the browser would refuse as a tag.
    function baseLanguage(tag) {
        try {
            const { language } = new Intl.Locale(String(tag || '').replace(/_/g, '-'));
            return language === 'und' ? '' : language;
        } catch (_) {
            return '';
        }
    }

    function languageOptions(kind, { input = '', output = '' } = {}) {
        if (kind === 'summarizer') {
            return {
                ...(input ? { expectedInputLanguages: [input] } : {}),
                ...(output ? { outputLanguage: output } : {})
            };
        }
        if (kind !== 'prompt') return {};
        return {
            // The instructions are always in English, whatever the video speaks.
            expectedInputs: [{ type: 'text', languages: [...new Set(['en', input].filter(Boolean))] }],
            expectedOutputs: [{ type: 'text', languages: [output || 'en'] }]
        };
    }

    // The model writes a handful of languages. Asks for the reader's own, then the
    // video's, then English. 'language' means it runs here but takes none of them.
    async function pickLanguages(kind, { input = '', output = '' } = {}, scope = root) {
        const read = baseLanguage(input);
        const wanted = baseLanguage(output) || 'en';
        const choices = [...new Set([wanted, read, 'en'].filter(Boolean))]
            .map((choice) => ({ output: choice, options: languageOptions(kind, { input: read, output: choice }) }));
        // Together, because a browser with no model can leave each one unanswered.
        const [any, ...answers] = await Promise.all([
            availability(kind, {}, scope),
            ...choices.map((choice) => availability(kind, choice.options, scope))
        ]);
        const index = answers.findIndex((answer) => answer !== 'unavailable');
        if (index < 0) {
            return Object.freeze({
                availability: any === 'unavailable' ? 'unavailable' : 'language',
                output: '',
                fellBack: false,
                options: {}
            });
        }
        return Object.freeze({
            availability: answers[index],
            output: choices[index].output,
            fellBack: index > 0,
            options: choices[index].options
        });
    }

    function normalizeDownloadProgress(event) {
        const rawLoaded = Number(event?.loaded);
        const rawTotal = Number(event?.total);
        const loaded = Number.isFinite(rawLoaded) && rawLoaded >= 0 ? rawLoaded : 0;
        const total = Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : 0;
        if (total > 0) {
            const percent = Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
            return Object.freeze({ loaded, total, percent, indeterminate: false });
        }
        return Object.freeze({ loaded, total: 0, percent: null, indeterminate: true });
    }

    function formatDownloadProgress(progress, label = 'Downloading on-device AI model') {
        const prefix = String(label || 'Downloading on-device AI model').trim();
        if (progress && typeof progress.percent === 'number' && Number.isFinite(progress.percent)) {
            return `${prefix} (${progress.percent}%)…`;
        }
        return `${prefix}…`;
    }

    // Chrome 160 added samplingMode to the Prompt API and exposes it as a session
    // attribute, so the factory's prototype says whether this browser knows it.
    function supportsSamplingMode(factory) {
        try {
            const proto = typeof factory === 'function' ? factory.prototype : null;
            return Boolean(proto) && 'samplingMode' in proto;
        } catch (_) {
            return false;
        }
    }

    async function create(kind, options = {}, scope = root) {
        const factory = getFactory(kind, scope);
        if (!factory || typeof factory.create !== 'function') {
            throw new Error(`${kind} API is unavailable.`);
        }
        if (!options || typeof options !== 'object') {
            return factory.create(options);
        }
        if ('samplingMode' in options && !supportsSamplingMode(factory)) {
            const { samplingMode: _unsupported, ...known } = options;
            options = known;
        }
        const { onDownloadProgress, monitor: existingMonitor, ...rest } = options;
        if (typeof onDownloadProgress !== 'function') {
            return factory.create(options);
        }
        const createOptions = {
            ...rest,
            monitor(target) {
                if (typeof existingMonitor === 'function') {
                    existingMonitor(target);
                }
                target?.addEventListener?.('downloadprogress', (event) => {
                    try {
                        onDownloadProgress(normalizeDownloadProgress(event));
                    } catch (_) {
                        // reason: progress UI updates must not abort model creation
                    }
                });
            }
        };
        return factory.create(createOptions);
    }

    function lane(localAvailable, fallbackLane) {
        return Object.freeze({
            localAvailable: Boolean(localAvailable),
            activeLane: localAvailable ? 'local' : fallbackLane,
            fallbackLane
        });
    }

    function getLaneStatus(options = {}, scope = root) {
        const summaryFallback = options.summaryFallback || 'byo-key';
        const translationFallback = options.translationFallback || 'byo-key';
        const promptFallback = options.promptFallback || 'configured-provider';
        return Object.freeze({
            summary: Object.freeze({
                capability: 'summarizerApi',
                ...lane(has('summarizer', scope), summaryFallback)
            }),
            transcriptTranslation: Object.freeze({
                capability: 'translatorApi',
                ...lane(has('translator', scope), translationFallback)
            }),
            transcriptQa: Object.freeze({
                capability: 'promptApi',
                ...lane(has('prompt', scope), promptFallback)
            }),
            languageDetection: Object.freeze({
                capability: 'languageDetector',
                ...lane(has('languageDetector', scope), 'conservative-text')
            })
        });
    }

    async function resolveLaneStatus(options = {}, scope = root) {
        const status = getLaneStatus(options, scope);
        const [summaryAvailability, translationAvailability, promptAvailability] = await Promise.all([
            availability('summarizer', options.summaryOptions || {}, scope),
            availability('translator', options.translationOptions || {}, scope),
            availability('prompt', options.promptOptions || {}, scope)
        ]);
        const withAvailability = (entry, value) => Object.freeze({
            ...entry,
            availability: value,
            activeLane: value === 'unavailable' ? entry.fallbackLane : 'local'
        });
        return Object.freeze({
            ...status,
            summary: withAvailability(status.summary, summaryAvailability),
            transcriptTranslation: withAvailability(status.transcriptTranslation, translationAvailability),
            transcriptQa: withAvailability(status.transcriptQa, promptAvailability)
        });
    }

    const surface = Object.freeze({
        API_DEFINITIONS,
        availability,
        create,
        formatDownloadProgress,
        getFactory,
        getLaneStatus,
        has,
        normalizeAvailability,
        normalizeDownloadProgress,
        pickLanguages,
        resolveLaneStatus,
        supportsSamplingMode
    });
    core.localAi = surface;

    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
