#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'extension', 'manifest.json');
const OUTPUT_PATH = path.join(ROOT, 'extension', 'runtime-bootstrap.js');
const LOADER_OUTPUT_PATH = path.join(ROOT, 'extension', 'runtime-core-loader.mjs');
const LOADER_MODULE = 'runtime-core-loader.mjs';
// The selector packs stay one file per surface in the source tree (tests, the
// userscript build and the selector tooling read them there), but the
// extension imports them as one generated module. Each dynamic import has a
// fixed cost however small the file, and the 33 packs were 33 of the loader's
// ~110 imports for about 58 KB of code.
const SELECTOR_PACK_PREFIX = 'core/selector-packs/';
const SELECTOR_PACK_BUNDLE = 'core/selector-packs.bundle.js';
const SELECTOR_PACK_BUNDLE_PATH = path.join(ROOT, 'extension', SELECTOR_PACK_BUNDLE);

// Only modules whose every consumer in ytkit.js has an inline fallback may be
// skipped while their settings are off. A skipped module never loads later in
// the tab, so a feature factory (or a runtime factory read at init) left out
// here would make an off-to-on change a silent no-op until a reload. Everything
// else always loads: registering a factory starts nothing, init stays gated
// by the feature's own setting.
const FEATURE_SETTINGS = Object.freeze({
    'features/video-filters/index.js': ['videoVisualFilters', 'photosensitiveFlashProtection'],
    'features/blue-light-filter/index.js': ['blueLightFilter'],
});

// Modules nothing needs until the user asks for them. They never load at
// startup; the runtime imports one the first time ytkit.js calls
// YTKitCore.ensureFeatureModule(path), and only paths listed here are allowed.
// The settings panel is the largest feature module (about 300 KB) and is used
// only once the panel opens. Every reader of a module listed here has to go
// through ensureFeatureModule first; tests/lazy-feature-modules.test.js holds
// the settings panel to that. A failed load is retried on the next request, so
// a module listed here must be safe to evaluate twice (registering a factory
// is). The userscript ships these inline.
const LAZY_FEATURE_MODULES = Object.freeze([
    'features/settings-panel/index.js',
    // Reads settings files from other YouTube extensions; only the panel's
    // Import asks for it. The popup loads it as a classic script.
    'features/foreign-settings-import/index.js',
]);

// Default-off feature modules whose monolith entries carry a lazy-load stub
// (createLazyFeatureEntry) that calls YTKitCore.ensureFeatureModule() and swaps
// in the real feature before init on an off-to-on transition. Skipped at
// startup when none of their gating settings are true; loaded eagerly when any
// gating setting is already enabled so first paint never waits on a second hop.
const LAZY_SETTINGS_MODULES = Object.freeze({
    'features/sticky-video-styles/index.js': ['stickyVideo'],
    'features/sticky-video-autoscroll/index.js': ['stickyVideo'],
    'features/sticky-video-chat/index.js': ['stickyVideo'],
    'features/sticky-video-header/index.js': ['stickyVideo'],
    'features/sticky-video/index.js': ['stickyVideo'],
    'features/sticky-chat/index.js': ['stickyChat'],
    'features/subscription-groups/index.js': ['subscriptionGroups'],
    'features/return-dislike/index.js': ['returnDislike', 'returnDislikeOnCards'],
    'features/replay-chat-density/index.js': ['replayChatDensity'],
    'features/search-while-watching/index.js': ['searchWhileWatching'],
    'features/video-insights/index.js': ['videoInsights'],
    'features/shorts-controls/index.js': ['stopShortsLooping', 'hideShortsShopStickers'],
    'features/filmot-title-restore/index.js': ['filmotTitleRestore'],
    'features/watch-later/index.js': ['watchLaterCleanup', 'watchLaterWorkbench'],
    'features/local-summary/index.js': ['localAiSummary'],
    'features/frame-describe/index.js': ['describePausedFrame'],
    'features/caption-words/index.js': ['captionWordLookup'],
    'features/local-playlists/index.js': ['localPlaylists'],
    'features/watch-page-tabs/index.js': ['watchPageTabs'],
    'features/comment-draft/index.js': ['commentDraft'],
    'features/comment-summary/index.js': ['aiCommentSummary'],
    'features/channel-intro-outro/index.js': ['perChannelIntroOutro'],
    'features/home-feed/index.js': ['hideHomeFeed'],
    'features/sidebar-order/index.js': ['classicSidebar', 'sidebarChannelsByName'],
    'features/profile-switch/index.js': ['profileSwitchButton'],
    'features/caption-timing/index.js': ['skipAutoCaptions', 'captionTiming'],
    'features/passed-over/index.js': ['hideVideosPassedOver'],
    'features/followed-channels/index.js': ['hideVideosSubscribedOnHome'],
    'features/channel-play-all/index.js': ['channelPlayAll'],
    'features/chat-style-comments/index.js': ['chatStyleComments'],
    'features/watch-page-restyle/index.js': ['watchPageRestyle'],
    'features/transcript-viewer/index.js': ['transcriptViewer'],
    'features/reaction-spammer/index.js': ['reactionSpammer'],
    'features/spaced-review/index.js': ['researchSpacedReview'],
});

// There is deliberately no route gate here. YouTube is a single-page app: the
// bootstrap runs once, on the landing URL, but the session then navigates
// everywhere. The monolith builds its feature array at load time, so a module
// imported after that point can no longer displace the feature object already
// constructed in the monolith. Route-gated modules therefore stayed missing
// for the whole session whenever the landing URL did not match. The settings
// gate above has the same problem for any module without an inline fallback.

// The foundation modules another module reads during its own evaluation. They
// load as a first tier, see the comment in the generated loader.
const READ_AT_EVALUATION = new Set([
    'core/styles.js',
    'core/page.js',
    'core/settings-schema.js',
    'core/companion-ports.js',
]);

function isReadAtEvaluation(modulePath) {
    return modulePath === SELECTOR_PACK_BUNDLE
        || modulePath.startsWith(SELECTOR_PACK_PREFIX)
        || READ_AT_EVALUATION.has(modulePath);
}

function selectorPackModules(modules) {
    return modules.filter((modulePath) => modulePath.startsWith(SELECTOR_PACK_PREFIX));
}

// What the extension imports in place of the catalogue: the packs collapse
// into the bundle at the first pack's position.
function withSelectorPackBundle(modules) {
    const out = [];
    for (const modulePath of modules) {
        if (!modulePath.startsWith(SELECTOR_PACK_PREFIX)) out.push(modulePath);
        else if (!out.includes(SELECTOR_PACK_BUNDLE)) out.push(SELECTOR_PACK_BUNDLE);
    }
    return out;
}

// Each pack is a self-contained IIFE that registers its surface, so joining
// them in catalogue order evaluates exactly what importing them did.
function renderSelectorPackBundle(modules) {
    const packs = selectorPackModules(modules);
    if (!packs.length) throw new Error('The runtime catalogue lists no selector packs to bundle');
    const parts = packs.map((modulePath) => {
        const source = fs.readFileSync(path.join(ROOT, 'extension', modulePath), 'utf8')
            .replace(/\r\n/g, '\n')
            .trimEnd();
        if (!/^\(\(\) => \{/.test(source) || !source.endsWith('})();')) {
            throw new Error(`${modulePath} must be one IIFE ending in "})();" to be bundled`);
        }
        return `// ---- ${modulePath} ----\n${source}\n`;
    });
    return `// Generated by scripts/generate-runtime-bootstrap.js from the ${packs.length} files in\n`
        + `// extension/${SELECTOR_PACK_PREFIX}. Do not edit by hand; edit a pack and regenerate.\n\n`
        + parts.join('\n');
}

function readManifest() {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

function findRuntimeEntry(manifest) {
    const entry = manifest.content_scripts?.find((candidate) => {
        const scripts = candidate['x-ytkit-runtime-modules'] || candidate.js || [];
        return scripts.includes('ytkit.js');
    });
    if (!entry) {
        throw new Error('Could not find the normal YouTube runtime content-script entry');
    }
    return entry;
}

function readRuntimeModules() {
    const manifest = readManifest();
    const entry = findRuntimeEntry(manifest);
    const modules = entry['x-ytkit-runtime-modules'] || entry.js;

    if (!Array.isArray(modules) || modules.length === 0) {
        throw new Error('The normal YouTube runtime module list is empty');
    }
    if (!modules.includes('ytkit.js')) {
        throw new Error('The normal YouTube runtime module list must include ytkit.js');
    }
    if (modules.at(-1) !== 'ytkit.js') {
        throw new Error('ytkit.js must remain the final runtime module so feature factories are ready before construction');
    }
    if (modules.includes('runtime-bootstrap.js')) {
        throw new Error('runtime-bootstrap.js cannot load itself');
    }

    for (const modulePath of modules) {
        if (!modulePath.endsWith('.js')) {
            throw new Error(`Runtime module is not JavaScript: ${modulePath}`);
        }
        if (!fs.existsSync(path.join(ROOT, 'extension', modulePath))) {
            throw new Error(`Runtime module does not exist: ${modulePath}`);
        }
    }

    return modules;
}

function render(modules) {
    const moduleLiteral = JSON.stringify(modules, null, 4)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
    const settingsLiteral = JSON.stringify(FEATURE_SETTINGS, null, 4)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
    const lazyLiteral = JSON.stringify(LAZY_FEATURE_MODULES, null, 4)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
    const lazySettingsLiteral = JSON.stringify(LAZY_SETTINGS_MODULES, null, 4)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');

    return `// Generated by scripts/generate-runtime-bootstrap.js. Do not edit by hand.
(() => {
    'use strict';

    const BOOTSTRAP_STATE_KEY = '__ytkitRuntimeBootstrap';
    const priorState = globalThis[BOOTSTRAP_STATE_KEY]
        || (globalThis.__ytkitRuntimePromise ? {
            schemaVersion: 1,
            phase: 'starting',
            active: true,
            duplicateInjections: 0,
            generation: 0,
            startedAt: Date.now(),
            failure: null
        } : null);
    if (priorState && !globalThis[BOOTSTRAP_STATE_KEY]) {
        // A tab may still contain a runtime from the pre-state bootstrap. Make
        // that legacy generation observable before declining re-entry.
        globalThis[BOOTSTRAP_STATE_KEY] = priorState;
    }
    if (priorState && (priorState.phase === 'starting' || priorState.phase === 'ready')) {
        priorState.duplicateInjections = Number(priorState.duplicateInjections || 0) + 1;
        priorState.lastDuplicateAt = Date.now();
        try {
            console.warn('[YTKit] Duplicate runtime bootstrap ignored.', {
                duplicateInjections: priorState.duplicateInjections,
                phase: priorState.phase
            });
        } catch (_) {
            // reason: diagnostics must not block the existing runtime
        }
        return;
    }

    const bootstrapState = {
        schemaVersion: 1,
        phase: 'starting',
        active: true,
        duplicateInjections: 0,
        generation: Number(priorState?.generation || 0) + 1,
        startedAt: Date.now(),
        completedAt: null,
        failure: null,
        failedFeatureModules: []
    };
    globalThis[BOOTSTRAP_STATE_KEY] = bootstrapState;

    const RUNTIME_MODULES = Object.freeze(
${moduleLiteral}
    );
    const FEATURE_SETTINGS = Object.freeze(
${settingsLiteral}
    );
    const LAZY_FEATURE_MODULES = Object.freeze(
${lazyLiteral}
    );
    const LAZY_SETTINGS_MODULES = Object.freeze(
${lazySettingsLiteral}
    );
    const extensionRuntime = globalThis.chrome?.runtime || globalThis.browser?.runtime;
    const getURL = extensionRuntime?.getURL;

    if (typeof getURL !== 'function') {
        bootstrapState.phase = 'failed';
        bootstrapState.active = false;
        bootstrapState.failure = 'runtime-url-unavailable';
        console.error('[YTKit] Extension runtime URL API is unavailable');
        return;
    }

    const publishZeroAdStatus = () => new Promise((resolve) => {
        if (typeof extensionRuntime?.sendMessage !== 'function') {
            resolve(null);
            return;
        }
        let settled = false;
        const finish = (status) => {
            if (settled) return;
            settled = true;
            const state = status?.ok && status?.enabled ? 'enabled' : 'unavailable';
            try {
                globalThis.document?.documentElement?.setAttribute('data-ytkit-zero-ad-ruleset', state);
            } catch (_) {
                // reason: diagnostics must never delay or fail runtime startup
            }
            bootstrapState.zeroAdRuleset = state;
            resolve(status || null);
        };
        try {
            const pending = extensionRuntime.sendMessage({ type: 'YTKIT_ZERO_AD_STATUS' }, finish);
            if (pending && typeof pending.then === 'function') pending.then(finish, () => finish(null));
        } catch (_) {
            finish(null);
        }
    });

    void publishZeroAdStatus();

    const readRuntimeSettings = () => new Promise((resolve) => {
        const storage = globalThis.chrome?.storage?.local || globalThis.browser?.storage?.local;
        if (typeof storage?.get !== 'function') {
            resolve({});
            return;
        }
        let settled = false;
        const finish = (result) => {
            if (settled) return;
            settled = true;
            const settings = result?.ytSuiteSettings;
            resolve(settings && typeof settings === 'object' ? settings : {});
        };
        try {
            const pending = storage.get('ytSuiteSettings', finish);
            if (pending && typeof pending.then === 'function') pending.then(finish, () => finish({}));
        } catch (_) {
            try {
                const pending = storage.get('ytSuiteSettings');
                if (pending && typeof pending.then === 'function') pending.then(finish, () => finish({}));
                else finish({});
            } catch (_) {
                finish({});
            }
        }
    });

    // Only the settings gate remains: a module whose every feature is switched
    // off is skipped. Route gating is deliberately absent — see the note in
    // scripts/generate-runtime-bootstrap.js.
    const shouldLoadFeature = (modulePath, settings) => {
        const keys = FEATURE_SETTINGS[modulePath];
        if (Array.isArray(keys) && keys.length
            && keys.every((key) => Object.hasOwn(settings, key) && settings[key] === false)) {
            return false;
        }
        const lazyKeys = LAZY_SETTINGS_MODULES[modulePath];
        if (Array.isArray(lazyKeys) && lazyKeys.length
            && lazyKeys.every((key) => settings[key] !== true)) {
            return false;
        }
        return true;
    };

    // Per-stage attribution. loadRuntime is four serial awaits and, until this
    // existed, a startup regression could only be measured end-to-end — which
    // is how a ~2x one accumulated across ~15 commits before anyone could say
    // WHICH stage grew. Cost is four performance.now() reads; the numbers ride
    // on the bootstrap state that already carries startedAt/completedAt, so
    // diagnostics and the startup bench can both read them.
    const stageTimings = Object.create(null);
    bootstrapState.stageTimings = stageTimings;
    const timeStage = async (name, run) => {
        const startedAt = performance.now();
        try {
            return await run();
        } finally {
            stageTimings[name] = Math.round((performance.now() - startedAt) * 100) / 100;
        }
    };

    // A module fetch can reject before anything evaluates (Firefox 157, first
    // page after a temporary install: a value-less rejection, or "error loading
    // dynamically imported module"). Retry only that, with a growing pause and a
    // cache-busting query, and name the module when it still fails. A real Error
    // thrown by module code is never retried, so nothing executes twice.
    const FETCH_FAILURE = /dynamically imported module|importing a module script failed/i;
    const RETRY_PAUSES_MS = [0, 60, 250, 800];
    const importRuntimeModule = async (modulePath, query = '') => {
        const url = getURL(modulePath) + query;
        const retryJoin = query ? '&' : '?';
        let reason;
        try {
            return await import(url);
        } catch (error) {
            reason = error;
        }
        for (let attempt = 1; attempt < RETRY_PAUSES_MS.length; attempt += 1) {
            const valueless = !(reason instanceof Error) && !reason?.message;
            const fetchFailed = reason instanceof TypeError && FETCH_FAILURE.test(String(reason.message || ''));
            if (!valueless && !fetchFailed) break;
            if (RETRY_PAUSES_MS[attempt]) await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSES_MS[attempt]));
            try {
                return await import(url + retryJoin + 'retry=' + attempt);
            } catch (error) {
                reason = error;
            }
        }
        const failure = new Error(
            'module failed to load: ' + modulePath + ' - '
            + (reason?.message || String(reason ?? 'the import rejected without a value')),
            { cause: reason }
        );
        failure.module = modulePath;
        throw failure;
    };

    // On-demand feature modules (LAZY_FEATURE_MODULES). One import per module
    // however many callers ask at once; a failed one is forgotten so the next
    // request tries again, and it resolves false instead of throwing so a
    // caller can say the surface is unavailable. The browser keeps a failed
    // fetch in its module map, so a later try asks for a fresh URL.
    const lazyFeatureLoads = new Map();
    let lazyFeatureTries = 0;
    const ensureFeatureModule = (modulePath) => {
        const allowed = LAZY_FEATURE_MODULES.includes(modulePath)
            || Object.hasOwn(LAZY_SETTINGS_MODULES, modulePath);
        if (!allowed) return Promise.resolve(false);
        let pending = lazyFeatureLoads.get(modulePath);
        if (!pending) {
            const query = lazyFeatureTries ? '?lazy=' + lazyFeatureTries : '';
            lazyFeatureTries += 1;
            pending = importRuntimeModule(modulePath, query).then(() => true, (error) => {
                lazyFeatureLoads.delete(modulePath);
                const reason = error?.message || String(error || 'unknown error');
                console.error('[YTKit] feature module failed to load: ' + modulePath + ' - ' + reason);
                globalThis.YTKitCore?.DiagnosticLog?.record?.(
                    'feature-module-load',
                    'feature module failed to load: ' + modulePath + ' - ' + reason
                );
                return false;
            });
            lazyFeatureLoads.set(modulePath, pending);
        }
        return pending;
    };

    const loadRuntime = async () => {
        const firstFeatureIndex = RUNTIME_MODULES.findIndex((modulePath) => modulePath.startsWith('features/'));
        const optionalFeatureModules = firstFeatureIndex === -1
            ? []
            : RUNTIME_MODULES.slice(firstFeatureIndex, -1);
        const settingsPromise = readRuntimeSettings();
        await timeStage('coreLoaderMs', () => importRuntimeModule('${LOADER_MODULE}'));
        // The route bridge is installed here, not by the module itself: it is
        // the one foundation module with cross-module dependencies at install
        // time, and self-installing on load both forced the whole graph to load
        // sequentially and failed SILENTLY (the installer returns false, it does
        // not throw) whenever its dependencies had not registered yet. Without
        // it, SPA route tokens never advance and every stale-result guard that
        // compares them stops working.
        const routeBridgeInstalled = globalThis.YTKitCore?.installLifecycleRouteBridge?.() === true;
        if (!routeBridgeInstalled) {
            console.error('[YTKit] Lifecycle route bridge failed to install; SPA route tokens will not advance');
        }
        bootstrapState.routeBridgeInstalled = routeBridgeInstalled;
        if (globalThis.YTKitCore) globalThis.YTKitCore.ensureFeatureModule = ensureFeatureModule;
        const settings = await timeStage('settingsReadMs', () => settingsPromise);
        const deferredFeatureModules = optionalFeatureModules.filter((modulePath) =>
            modulePath !== 'features/download-ui/index.js'
            && !LAZY_FEATURE_MODULES.includes(modulePath)
            && shouldLoadFeature(modulePath, settings)
        );
        stageTimings.featureModuleCount = deferredFeatureModules.length;
        // allSettled, NOT all -- and the difference is deliberate.
        //
        // Fail-closed is right for the FOUNDATION tier: a missing guard module
        // must never be softened into a partial load. But these are the peeled
        // FEATURE modules, and Promise.all turned "one feature is broken" into
        // "the extension does nothing on this page", because a single rejected
        // import means ytkit.js never executes at all. A truncated store
        // install or one unfetchable file should cost that feature, not the
        // whole runtime.
        const featureResults = await timeStage('featureModulesMs', () => Promise.allSettled(
            deferredFeatureModules.map((modulePath) => importRuntimeModule(modulePath))
        ));
        const failedFeatureModules = [];
        featureResults.forEach((result, index) => {
            if (result.status !== 'rejected') return;
            const modulePath = deferredFeatureModules[index];
            failedFeatureModules.push(modulePath);
            const reason = result.reason?.message || String(result.reason || 'unknown error');
            console.error('[YTKit] feature module failed to load: ' + modulePath + ' - ' + reason);
            globalThis.YTKitCore?.DiagnosticLog?.record?.(
                'feature-module-load',
                'feature module failed to load: ' + modulePath + ' - ' + reason
            );
        });
        // Surfaced so the feature-health panel can report a degraded runtime
        // rather than leaving the user with a silently missing feature.
        bootstrapState.failedFeatureModules = failedFeatureModules;
        stageTimings.featureModuleFailureCount = failedFeatureModules.length;
        // The monolith reads YTKitFeatures while constructing its top-level
        // feature array. It must execute only after every selected peeled
        // module has registered its factory; otherwise a descriptor stub wins
        // and the feature remains inert for the lifetime of the tab.
        await timeStage('monolithMs', () => importRuntimeModule('ytkit.js'));
        globalThis.dispatchEvent?.(new CustomEvent('ytkit-runtime-ready'));
    };

    const scheduleRuntime = () => new Promise((resolve, reject) => {
        const run = () => {
            loadRuntime().then(resolve, reject);
        };

        Promise.resolve().then(run);
    });

    globalThis.__ytkitRuntimePromise = scheduleRuntime().then(
        (result) => {
            bootstrapState.phase = 'ready';
            bootstrapState.active = true;
            bootstrapState.completedAt = Date.now();
            return result;
        },
        (error) => {
            bootstrapState.phase = 'failed';
            bootstrapState.active = false;
            bootstrapState.completedAt = Date.now();
            // core/early-switches.js may have switched page-world features on
            // at document_start. No feature will start to confirm them now,
            // so they come off instead of outliving the runtime.
            try {
                globalThis.YTKitCore?.earlyBridgeSwitches?.settle?.(() => false);
            } catch (_) {
                // reason: a failed settle must not hide the load failure logged below
            }
            // A dynamic import can reject with undefined (seen on Firefox's first
            // page after a temporary install), and logging that bare value printed
            // "Runtime module load failed undefined". Always name the module and
            // the message; the loader attaches the module to the error it throws.
            const failedModule = typeof error?.module === 'string' ? error.module : '';
            const failureMessage = String(error?.message || error || 'no error value was thrown');
            bootstrapState.failure = (failedModule ? failedModule + ': ' : '') + failureMessage.slice(0, 240);
            console.error('[YTKit] Runtime module load failed' + (failedModule ? ': ' + failedModule : '') + ' - ' + failureMessage, error);
            throw error;
        }
    );
})();
`;
}

function renderLoader(modules) {
    const firstFeatureIndex = modules.findIndex((modulePath) => modulePath.startsWith('features/'));
    const foundationModules = firstFeatureIndex === -1
        ? modules.slice(0, -1)
        : modules.slice(0, firstFeatureIndex);
    const criticalFeature = 'features/download-ui/index.js';
    if (!modules.includes(criticalFeature)) {
        throw new Error(`Runtime module catalogue must include ${criticalFeature}`);
    }
    const imports = withSelectorPackBundle([...foundationModules, criticalFeature]);
    const indentedList = (list) => JSON.stringify(list, null, 4)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
    const moduleLiteral = indentedList(imports);
    const loadedFirstLiteral = indentedList(imports.filter(isReadAtEvaluation));
    return `// Generated by scripts/generate-runtime-bootstrap.js. Do not edit by hand.
const extensionRuntime = globalThis.chrome?.runtime || globalThis.browser?.runtime;
const getURL = extensionRuntime?.getURL;
if (typeof getURL !== 'function') {
    throw new Error('Extension runtime URL API is unavailable while loading the runtime graph');
}
export const FOUNDATION_MODULES = Object.freeze(
${moduleLiteral}
);
// What a sibling reads while it evaluates: the settings schema, the selector
// packs core/selectors.js freezes into its map, and the few helpers below. These
// settle first. Reading one of them too early never throws. The reader quietly
// keeps a null schema or a surface short, and a tab can run that way for the
// whole session. tests/runtime-graph-order.test.js fails when a module reads a
// sibling that isn't listed here.
export const LOADED_FIRST = Object.freeze(
${loadedFirstLiteral}
);
// Each tier is imported CONCURRENTLY. These are classic IIFE modules that all
// attach to one globalThis.YTKitCore namespace, so the browser evaluates a tier
// in completion order rather than list order -- which is safe only because
// nothing in a tier reads a sibling from its own tier at evaluation time.
// (core/lifecycle-route-bridge.js used to break that: it self-installed on load
// and silently no-opped when its dependencies had not registered yet. The
// bootstrap installs it explicitly after this resolves.)
//
// This was a \`for (const m of FOUNDATION_MODULES) await import(getURL(m))\`
// loop: 75 sequential compile-and-evaluate round-trips, ~48 ms of a ~140 ms
// parse+init on the captured watch fixture. Loading concurrently lets V8
// compile the graph off-thread in parallel and costs ~18 ms for the same work.
//
// Measured alternatives that do NOT work: STATIC \`import './core/x.js'\`
// specifiers are marginally faster and spec-ordered, but resolve relative to
// the canonical extension origin, where these resources are deliberately not
// exposed under \`use_dynamic_url: true\` -- the real extension then fails to
// boot at all. Warming the fetches ahead of the sequential loop changes
// nothing, because the cost is compile, not fetch.
//
// A rejection can arrive with no value at all (Firefox, first page after a
// temporary install), which used to reach the log as "undefined" with no clue
// which module failed. Every rejection is rethrown as an Error that names the
// module. A value-less rejection is retried once with a cache-busting query,
// because it means the fetch failed before anything evaluated; a real Error
// from module code is never retried, so nothing executes twice.
//
// A fetch failure gets the same one retry. The browser keeps a failed fetch
// in its module map, and core/early-switches.js imports
// core/bridge-channel.js at document_start, so one bad fetch there would
// otherwise fail this import too. Chrome, Firefox and Safari word it as
// below, and nothing has evaluated when they do.
const FETCH_FAILURE = /dynamically imported module|importing a module script failed/i;
// Firefox 157 rejects a share of the ~75 simultaneous moz-extension fetches on
// the first page after a temporary install, and the single retry fired into the
// same burst and failed too. So on Firefox keep a bounded number of imports in
// flight. Chromium has no such failure, and the same cap cost it about half
// again on startup (real pages, 820 ms to 1260 ms, 2026-10-31), so it stays
// fully parallel. A failed fetch retries with a growing pause on both.
const MAX_IN_FLIGHT = String(getURL('')).startsWith('moz-extension:') ? 8 : Infinity;
const RETRY_PAUSES_MS = [0, 60, 250, 800];
let inFlight = 0;
const waiting = [];
const takeSlot = () => {
    if (inFlight < MAX_IN_FLIGHT) {
        inFlight += 1;
        return Promise.resolve();
    }
    return new Promise((resolve) => waiting.push(resolve));
};
const freeSlot = () => {
    const next = waiting.shift();
    if (next) next();
    else inFlight -= 1;
};
const importFoundationModule = async (modulePath) => {
    await takeSlot();
    try {
        return await importWithRetries(modulePath);
    } finally {
        freeSlot();
    }
};
const importWithRetries = async (modulePath) => {
    const url = getURL(modulePath);
    let reason;
    try {
        return await import(url);
    } catch (error) {
        reason = error;
    }
    for (let attempt = 1; attempt < RETRY_PAUSES_MS.length; attempt += 1) {
        const valueless = !(reason instanceof Error) && !reason?.message;
        const fetchFailed = reason instanceof TypeError && FETCH_FAILURE.test(String(reason.message || ''));
        if (!valueless && !fetchFailed) break;
        if (RETRY_PAUSES_MS[attempt]) await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSES_MS[attempt]));
        try {
            return await import(url + '?retry=' + attempt);
        } catch (error) {
            reason = error;
        }
    }
    const failure = new Error(
        'foundation module failed to load: ' + modulePath + ' - '
        + (reason?.message || String(reason ?? 'the import rejected without a value')),
        { cause: reason }
    );
    failure.module = modulePath;
    throw failure;
};
const loadedFirst = new Set(LOADED_FIRST);
await Promise.all(LOADED_FIRST.map(importFoundationModule));
await Promise.all(
    FOUNDATION_MODULES.filter((modulePath) => !loadedFirst.has(modulePath)).map(importFoundationModule)
);
`;
}

// FEATURE_SETTINGS decides which feature modules the extension loads AT ALL:
// a module whose listed keys are all explicitly false is skipped. Nothing
// validated those keys against the schema, so a renamed or mistyped key rotted
// silently, and a new gating key added to a listed module could strand the
// whole module for users who disabled only the older keys.
function assertFeatureSettingsKeysExist() {
    let schema;
    try {
        ({ SETTINGS_SCHEMA: schema } = require(path.join(ROOT, 'extension', 'core', 'settings-schema.js')));
    } catch (error) {
        throw new Error(`Could not load settings-schema.js to validate FEATURE_SETTINGS: ${error.message}`);
    }
    if (!Array.isArray(schema) || schema.length === 0) {
        throw new Error('settings-schema.js exported no SETTINGS_SCHEMA array; cannot validate FEATURE_SETTINGS');
    }
    const known = new Set(schema.map((entry) => entry.key));
    const defaultsByKey = new Map(schema.map((entry) => [entry.key, entry.defaultValue]));
    const unknown = [];
    for (const [modulePath, keys] of Object.entries(FEATURE_SETTINGS)) {
        for (const key of keys) {
            if (!known.has(key)) unknown.push(`${modulePath} -> ${key}`);
        }
    }
    for (const [modulePath, keys] of Object.entries(LAZY_SETTINGS_MODULES)) {
        for (const key of keys) {
            if (!known.has(key)) unknown.push(`${modulePath} -> ${key}`);
            else if (defaultsByKey.get(key) !== false) {
                throw new Error(`LAZY_SETTINGS_MODULES key ${modulePath} -> ${key} must default to false in SETTINGS_SCHEMA`);
            }
        }
    }
    if (unknown.length) {
        throw new Error(
            ['FEATURE_SETTINGS references setting keys that do not exist in SETTINGS_SCHEMA:']
                .concat(unknown.map((item) => `  ${item}`))
                .join(String.fromCharCode(10))
        );
    }
}

function main() {
    assertFeatureSettingsKeysExist();
    const modules = readRuntimeModules();
    for (const modulePath of LAZY_FEATURE_MODULES) {
        if (!modulePath.startsWith('features/') || !modules.includes(modulePath)) {
            throw new Error(`LAZY_FEATURE_MODULES lists ${modulePath}, which is not a feature module in the runtime catalogue`);
        }
        if (Object.hasOwn(FEATURE_SETTINGS, modulePath) || Object.hasOwn(LAZY_SETTINGS_MODULES, modulePath)) {
            throw new Error(`${modulePath} can't be both lazy and settings-gated`);
        }
    }
    for (const modulePath of Object.keys(LAZY_SETTINGS_MODULES)) {
        if (!modulePath.startsWith('features/') || !modules.includes(modulePath)) {
            throw new Error(`LAZY_SETTINGS_MODULES lists ${modulePath}, which is not a feature module in the runtime catalogue`);
        }
        if (Object.hasOwn(FEATURE_SETTINGS, modulePath)) {
            throw new Error(`${modulePath} can't be in both FEATURE_SETTINGS and LAZY_SETTINGS_MODULES`);
        }
    }
    const expected = render(modules);
    const expectedLoader = renderLoader(modules);
    const expectedBundle = renderSelectorPackBundle(modules);
    const checkOnly = process.argv.includes('--check');

    if (checkOnly) {
        const actual = fs.readFileSync(OUTPUT_PATH, 'utf8');
        if (actual !== expected) {
            throw new Error('extension/runtime-bootstrap.js is stale; run npm run generate:runtime-bootstrap');
        }
        const actualLoader = fs.readFileSync(LOADER_OUTPUT_PATH, 'utf8');
        if (actualLoader !== expectedLoader) {
            throw new Error('extension/runtime-core-loader.mjs is stale; run npm run generate:runtime-bootstrap');
        }
        const actualBundle = fs.existsSync(SELECTOR_PACK_BUNDLE_PATH)
            ? fs.readFileSync(SELECTOR_PACK_BUNDLE_PATH, 'utf8')
            : '';
        if (actualBundle !== expectedBundle) {
            throw new Error(`extension/${SELECTOR_PACK_BUNDLE} is stale; run npm run generate:runtime-bootstrap`);
        }
        return;
    }

    fs.writeFileSync(OUTPUT_PATH, expected);
    fs.writeFileSync(LOADER_OUTPUT_PATH, expectedLoader);
    fs.writeFileSync(SELECTOR_PACK_BUNDLE_PATH, expectedBundle);
}

// sync-userscript.js reads FEATURE_SETTINGS so the userscript gates feature
// modules on exactly the keys the extension bootstrap does.
if (require.main === module) {
    try {
        main();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = {
    FEATURE_SETTINGS,
    LAZY_FEATURE_MODULES,
    LAZY_SETTINGS_MODULES,
    SELECTOR_PACK_BUNDLE,
    readRuntimeModules,
    selectorPackModules,
    withSelectorPackBundle,
};
