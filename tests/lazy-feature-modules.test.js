'use strict';

// The settings panel module is the largest feature module (about 300 KB) and
// every YouTube page used to parse it at startup, though it does nothing until
// the panel opens. It now loads the first time the panel is asked for. These
// run the real generated bootstrap against stand-in modules, then the
// monolith's open and toggle paths against a stand-in loader.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadDeclarations } = require('./helpers/monolith');
const { lazyFeatureEntry } = require('./helpers/source');
const { LAZY_FEATURE_MODULES, LAZY_SETTINGS_MODULES } = require('../scripts/generate-runtime-bootstrap.js');

const repoRoot = path.join(__dirname, '..');
const bootstrapSource = fs.readFileSync(path.join(repoRoot, 'extension', 'runtime-bootstrap.js'), 'utf8');
const PANEL = 'features/settings-panel/index.js';

/**
 * Runs extension/runtime-bootstrap.js with every module it imports replaced by
 * a file that records its own path. `failing` names modules that throw.
 */
async function bootRuntime({ failing = new Set(), settings = {} } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-lazy-'));
    const stamp = `${Date.now()}${Math.random().toString(16).slice(2)}`;
    const previous = { chrome: globalThis.chrome, core: globalThis.YTKitCore, state: globalThis.__ytkitRuntimeBootstrap };
    fs.writeFileSync(path.join(dir, 'record.mjs'), [
        'const modulePath = new URL(import.meta.url).searchParams.get("m");',
        'globalThis.__lazyLoaded.push(modulePath);',
        'globalThis.__lazyUrls.push(import.meta.url);',
        'if (modulePath === "runtime-core-loader.mjs") {',
        '    globalThis.YTKitCore = { installLifecycleRouteBridge: () => true,',
        '        DiagnosticLog: { record: (...args) => globalThis.__lazyDiagnostics.push(args) } };',
        '}',
        'if (globalThis.__lazyFailing.has(modulePath)) throw new Error("broken module " + modulePath);',
        ''
    ].join('\n'));
    globalThis.__lazyLoaded = [];
    globalThis.__lazyUrls = [];
    globalThis.__lazyDiagnostics = [];
    globalThis.__lazyFailing = failing;
    delete globalThis.__ytkitRuntimeBootstrap;
    delete globalThis.__ytkitRuntimePromise;
    let attempt = 0;
    globalThis.chrome = {
        runtime: {
            getURL: (modulePath) => `${pathToFileURL(path.join(dir, 'record.mjs')).href}?m=${encodeURIComponent(modulePath)}&t=${stamp}-${attempt++}`
        },
        storage: { local: { get: (_key, callback) => callback({ ytSuiteSettings: settings }) } }
    };
    const errors = [];
    const originalError = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        // The bootstrap is a classic script with dynamic imports, which a
        // .cjs file runs the same way a content script does.
        fs.writeFileSync(path.join(dir, 'bootstrap.cjs'), bootstrapSource);
        require(path.join(dir, 'bootstrap.cjs'));
        await globalThis.__ytkitRuntimePromise;
        return {
            loaded: globalThis.__lazyLoaded,
            urls: globalThis.__lazyUrls,
            diagnostics: globalThis.__lazyDiagnostics,
            errors,
            core: globalThis.YTKitCore,
            cleanup() {
                console.error = originalError;
                for (const [key, value] of [['chrome', previous.chrome], ['YTKitCore', previous.core], ['__ytkitRuntimeBootstrap', previous.state]]) {
                    if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
                }
                delete globalThis.__ytkitRuntimePromise;
                fs.rmSync(dir, { recursive: true, force: true });
            }
        };
    } catch (error) {
        console.error = originalError;
        fs.rmSync(dir, { recursive: true, force: true });
        throw error;
    }
}

test('the settings panel and the foreign settings importer are the modules the runtime defers', () => {
    assert.deepEqual([...LAZY_FEATURE_MODULES], [PANEL, 'features/foreign-settings-import/index.js']);
    assert.match(bootstrapSource, /"features\/settings-panel\/index\.js"/,
        'the generated bootstrap carries the list it was built from');
    assert.match(bootstrapSource, /"features\/foreign-settings-import\/index\.js"/);
});

test('a page loads without the settings panel module, and the first ask loads it once', async () => {
    const run = await bootRuntime();
    try {
        assert.ok(!run.loaded.includes(PANEL), 'startup must not import the panel');
        assert.ok(!run.loaded.includes('features/foreign-settings-import/index.js'),
            'startup must not import the foreign settings importer');
        assert.ok(run.loaded.includes('features/video-hider/index.js'), 'other feature modules still load at startup');
        assert.equal(run.loaded.at(-1), 'ytkit.js', 'the monolith still loads last');
        assert.equal(typeof run.core.ensureFeatureModule, 'function', 'ytkit.js gets a way to ask for it');

        const [first, second] = await Promise.all([
            run.core.ensureFeatureModule(PANEL),
            run.core.ensureFeatureModule(PANEL)
        ]);
        assert.equal(first, true);
        assert.equal(second, true);
        assert.equal(await run.core.ensureFeatureModule(PANEL), true);
        assert.equal(run.loaded.filter((modulePath) => modulePath === PANEL).length, 1,
            'one import however many callers ask');
    } finally {
        run.cleanup();
    }
});

// A name the factory takes and ytkit.js doesn't pass is undefined, and nothing
// says so until the line that needs it runs.
for (const [featureId, modulePath] of [
    ['watchPageRestyle', 'features/watch-page-restyle/index.js'],
    ['chatStyleComments', 'features/chat-style-comments/index.js'],
    ['transcriptViewer', 'features/transcript-viewer/index.js'],
    ['reactionSpammer', 'features/reaction-spammer/index.js'],
    ['researchSpacedReview', 'features/spaced-review/index.js']
]) {
    test(`${featureId} stays out of a page until it is on, and gets every name it takes`, async () => {
        const off = await bootRuntime({ settings: { [featureId]: false } });
        try {
            assert.ok(!off.loaded.includes(modulePath), 'off: the page never parses it');
            assert.equal(await off.core.ensureFeatureModule(modulePath), true, 'switching it on can load it');
        } finally {
            off.cleanup();
        }
        const on = await bootRuntime({ settings: { [featureId]: true } });
        try {
            assert.ok(on.loaded.indexOf(modulePath) > -1, 'on: it loads with the page');
            assert.ok(on.loaded.indexOf(modulePath) < on.loaded.indexOf('ytkit.js'), 'and before ytkit.js asks for it');
        } finally {
            on.cleanup();
        }

        const entry = lazyFeatureEntry(featureId);
        assert.deepEqual(entry.modules, [modulePath]);
        const factory = require(path.join(repoRoot, 'extension', modulePath))[entry.factory];
        const takes = String(factory).match(/^function \w+\(\{([\w$,\s]*)\}\)/)[1].split(',').map((name) => name.trim());
        assert.deepEqual([...entry.passes].sort(), takes.sort());
    });
}

test('ensureFeatureModule loads nothing outside its list', async () => {
    const run = await bootRuntime();
    try {
        const before = run.loaded.length;
        assert.equal(await run.core.ensureFeatureModule('features/download-ui/index.js'), false);
        assert.equal(await run.core.ensureFeatureModule('../background.js'), false);
        assert.equal(run.loaded.length, before, 'a path not on the list is never imported');
    } finally {
        run.cleanup();
    }
});

test('a panel module that fails to load says so and can be tried again', async () => {
    const failing = new Set([PANEL]);
    const run = await bootRuntime({ failing });
    try {
        assert.equal(await run.core.ensureFeatureModule(PANEL), false, 'it resolves false, it does not throw');
        assert.ok(run.errors.some((line) => line.includes(PANEL)), 'the console names the module');
        assert.ok(run.diagnostics.some(([category, message]) => category === 'feature-module-load' && message.includes(PANEL)),
            'and so does the diagnostic log');

        failing.delete(PANEL);
        assert.equal(await run.core.ensureFeatureModule(PANEL), true, 'a later open tries again');
        // The browser keeps a failed fetch in its module map, so the same URL
        // would fail again without ever reaching the network.
        const panelUrls = run.urls.filter((url) => url.includes(encodeURIComponent(PANEL)));
        assert.equal(panelUrls.length, 2);
        assert.doesNotMatch(panelUrls[0], /lazy=/);
        assert.match(panelUrls[1], /[?&]lazy=1/, 'the second try asks for a fresh URL');
    } finally {
        run.cleanup();
    }
});

/** The monolith's panel entry points against a stand-in loader and runtime. */
function loadPanelEntryPoints({ ensure, loadsRuntime = true } = {}) {
    const calls = [];
    const toasts = [];
    let runtime = null;
    const madeRuntime = {
        setSettingsPanelOpen: (open) => { calls.push(['set', open]); return true; },
        toggleSettingsPanel: (force) => { calls.push(['toggle', force]); return true; },
        isSettingsPanelOpen: () => false
    };
    const asked = [];
    const api = loadDeclarations([
        'loadSettingsPanelRuntime',
        'isSettingsPanelOpen',
        'setSettingsPanelOpen',
        'openSettingsPanelWhenLoaded',
        'toggleSettingsPanel',
        'reportSettingsPanelUnavailable'
    ], {
        Promise,
        SETTINGS_PANEL_MODULE: PANEL,
        _settingsPanelLoad: null,
        _settingsPanelRuntimeReady: true,
        PANEL_OPEN_CLASS: 'ytkit-panel-open',
        document: { body: { classList: { contains: () => false } } },
        getSettingsPanelRuntime: () => runtime,
        showToast: (message) => toasts.push(message),
        t: (_key, fallback) => fallback,
        YTKitCore: ensure === null ? {} : {
            ensureFeatureModule: ensure || (async (modulePath) => {
                asked.push(modulePath);
                if (loadsRuntime) runtime = madeRuntime;
                return loadsRuntime;
            })
        }
    });
    return { api, calls, toasts, asked, setRuntime: (value) => { runtime = value; }, madeRuntime };
}

test('opening the panel the first time loads the module, then opens it', async () => {
    const page = loadPanelEntryPoints();
    const result = page.api.setSettingsPanelOpen(true);
    assert.equal(typeof result?.then, 'function', 'the first open waits for the module');
    assert.equal(await result, true);
    assert.deepEqual(page.asked, [PANEL]);
    assert.deepEqual(page.calls, [['set', true]]);
    assert.deepEqual(page.toasts, [], 'no unavailable toast when it loaded');

    // Loaded now, so the next open goes straight through.
    assert.equal(page.api.setSettingsPanelOpen(true), true);
    assert.deepEqual(page.asked, [PANEL], 'and never asks again');
});

test('the gear button toggle loads the module before it toggles', async () => {
    const page = loadPanelEntryPoints();
    await page.api.toggleSettingsPanel();
    assert.deepEqual(page.asked, [PANEL]);
    assert.deepEqual(page.calls, [['toggle', undefined]]);
});

test('closing a panel that never loaded loads nothing', async () => {
    const page = loadPanelEntryPoints();
    assert.equal(page.api.setSettingsPanelOpen(false), false);
    await page.api.toggleSettingsPanel(false);
    assert.deepEqual(page.asked, [], 'a close must not pull 300 KB in');
    assert.deepEqual(page.calls, []);
});

test('a module that will not load leaves the unavailable toast', async () => {
    const page = loadPanelEntryPoints({ loadsRuntime: false });
    assert.equal(await page.api.setSettingsPanelOpen(true), false);
    assert.equal(page.toasts.length, 1);
    assert.match(page.toasts[0], /didn't load/);
});

test('the userscript, which ships the panel inline, never asks', async () => {
    const page = loadPanelEntryPoints({ ensure: null });
    page.setRuntime(page.madeRuntime);
    assert.equal(page.api.setSettingsPanelOpen(true), true, 'a loaded runtime opens synchronously');
    assert.deepEqual(page.calls, [['set', true]]);
});

test('two quick clicks share one load', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    let asks = 0;
    let page;
    page = loadPanelEntryPoints({
        ensure: async () => {
            asks += 1;
            await gate;
            page.setRuntime(page.madeRuntime);
            return true;
        }
    });
    const first = page.api.setSettingsPanelOpen(true);
    const second = page.api.setSettingsPanelOpen(true);
    release();
    await Promise.all([first, second]);
    assert.equal(asks, 1);
});

test('default-off LAZY_SETTINGS_MODULES skip startup when off and load eagerly when enabled', async () => {
    const offRun = await bootRuntime({ settings: {} });
    try {
        for (const modulePath of Object.keys(LAZY_SETTINGS_MODULES)) {
            assert.ok(!offRun.loaded.includes(modulePath), `${modulePath} must be skipped on default startup`);
        }
        assert.equal(await offRun.core.ensureFeatureModule('features/sticky-video/index.js'), true,
            'a skipped LAZY_SETTINGS_MODULES entry must load on demand via ensureFeatureModule');
        assert.equal(
            offRun.loaded.filter((m) => m === 'features/sticky-video/index.js').length,
            1
        );
    } finally {
        offRun.cleanup();
    }

    const onRun = await bootRuntime({ settings: { stickyVideo: true } });
    try {
        for (const modulePath of [
            'features/sticky-video-styles/index.js',
            'features/sticky-video-autoscroll/index.js',
            'features/sticky-video-chat/index.js',
            'features/sticky-video-header/index.js',
            'features/sticky-video/index.js'
        ]) {
            assert.ok(onRun.loaded.includes(modulePath), `${modulePath} must load eagerly when stickyVideo is true`);
        }
        assert.ok(!onRun.loaded.includes('features/subscription-groups/index.js'),
            'unrelated default-off modules stay skipped when only stickyVideo is enabled');
    } finally {
        onRun.cleanup();
    }
});

test('lazy feature off-to-on materialization swaps in the real feature, materializes siblings, and honors cancellation', async () => {
    const loadedModules = [];
    const initializedIds = [];
    const destroyedIds = [];
    let moduleReady = false;
    const features = [];
    const liveFeatureList = [];
    const toggleFeatureList = [];
    const pageScopedFeatures = [];
    const featureIndex = new Map();
    const appState = { settings: { returnDislike: false, returnDislikeOnCards: true }, currentPage: 'watch' };
    const healthEvents = [];

    const api = loadDeclarations([
        'createLazyFeatureEntry',
        'swapMaterializedFeature',
        'materializeLazyFeature',
        'initFeatureLifecycle',
        'destroyFeatureLifecycle',
        'safeDestroyFeature'
    ], {
        Promise,
        Set,
        Map,
        Array,
        Object,
        Error,
        performance: { now: () => 0 },
        features,
        liveFeatureList,
        toggleFeatureList,
        _pageScopedFeatures: pageScopedFeatures,
        featureIndex,
        appState,
        DebugManager: { log() {} },
        updateFeatureHealth: (f, status) => healthEvents.push([f.id, status]),
        shouldFeatureBeActive: (f) => Boolean(appState.settings[f.id]),
        YTKitCore: {
            ensureFeatureModule: async (modulePath) => {
                loadedModules.push(modulePath);
                moduleReady = true;
                return true;
            }
        }
    });

    const providerStub = api.createLazyFeatureEntry(
        ['features/return-dislike/index.js'],
        () => (moduleReady ? { id: 'returnDislike', isReal: true, init() { initializedIds.push('returnDislike'); }, destroy() { destroyedIds.push('returnDislike'); } } : null),
        { id: 'returnDislike', name: 'RYD' }
    );
    const cardsStub = api.createLazyFeatureEntry(
        ['features/return-dislike/index.js'],
        () => (moduleReady ? { id: 'returnDislikeOnCards', isReal: true, init() { initializedIds.push('returnDislikeOnCards'); }, destroy() { destroyedIds.push('returnDislikeOnCards'); } } : null),
        { id: 'returnDislikeOnCards', name: 'RYD Cards' }
    );
    assert.notEqual(providerStub._moduleUnavailable, true, 'deferred stubs with ensureFeatureModule must stay eligible for layout holds');
    for (const list of [features, liveFeatureList, toggleFeatureList, pageScopedFeatures]) {
        list.push(providerStub, cardsStub);
    }
    featureIndex.set('returnDislike', providerStub);
    featureIndex.set('returnDislikeOnCards', cardsStub);

    // Concurrent off-to-on materialization on both siblings must produce ONE shared instance per feature across all registries.
    appState.settings.returnDislike = true;
    let factoryCalls = 0;
    const origMat = providerStub._materialize;
    providerStub._materialize = () => { factoryCalls += 1; return origMat(); };
    api.initFeatureLifecycle(providerStub, 'settings');
    api.initFeatureLifecycle(cardsStub, 'settings');
    await Promise.all([providerStub._initSettled, cardsStub._initSettled]);
    assert.equal(factoryCalls, 1, 'concurrent sibling materialization must not instantiate duplicate features');
    assert.equal(featureIndex.get('returnDislikeOnCards').isReal, true);
    assert.equal(featureIndex.get('returnDislike').isReal, true);
    assert.equal(features[0], featureIndex.get('returnDislike'));
    assert.equal(liveFeatureList[1], featureIndex.get('returnDislikeOnCards'));
    assert.equal(toggleFeatureList[1], featureIndex.get('returnDislikeOnCards'));
    assert.equal(pageScopedFeatures[1], featureIndex.get('returnDislikeOnCards'));
    assert.deepEqual(initializedIds.sort(), ['returnDislike', 'returnDislikeOnCards']);

    // Destroying via the stale stub reference tears down the materialized real feature.
    api.safeDestroyFeature(cardsStub, 'settings');
    assert.deepEqual(destroyedIds, ['returnDislikeOnCards']);
    assert.equal(featureIndex.get('returnDislikeOnCards')._initialized, false);

    // Synchronous throw in realFeature.init() settles { ok: false, error } without unhandled rejection.
    const throwingStub = api.createLazyFeatureEntry(
        ['features/sticky-chat/index.js'],
        () => ({ id: 'stickyChat', init() { throw new Error('boom'); }, destroy() {} }),
        { id: 'stickyChat', name: 'Sticky Chat' }
    );
    // Force stub path even though factory is already ready by constructing directly.
    const deferredThrow = {
        id: 'stickyChat',
        _lazyModules: ['features/sticky-chat/index.js'],
        _materialize: () => ({ id: 'stickyChat', init() { throw new Error('sync init boom'); }, destroy() {} })
    };
    appState.settings.stickyChat = true;
    features.push(deferredThrow);
    featureIndex.set('stickyChat', deferredThrow);
    api.initFeatureLifecycle(deferredThrow, 'settings');
    const syncOutcome = await deferredThrow._initSettled;
    assert.equal(syncOutcome.ok, false);
    assert.match(syncOutcome.error.message, /sync init boom/);
    assert.ok(throwingStub.id === 'stickyChat');

    // Toggling off before the dynamic import settles cancels initialization cleanly.
    moduleReady = false;
    let resolveGate;
    const gate = new Promise((resolve) => { resolveGate = resolve; });
    const cancelledApi = loadDeclarations([
        'createLazyFeatureEntry',
        'swapMaterializedFeature',
        'materializeLazyFeature',
        'initFeatureLifecycle',
        'destroyFeatureLifecycle'
    ], {
        Promise,
        Set,
        Map,
        Array,
        Object,
        Error,
        performance: { now: () => 0 },
        features: [],
        liveFeatureList: [],
        toggleFeatureList: [],
        _pageScopedFeatures: [],
        featureIndex: new Map(),
        appState: { settings: { stickyChat: true }, currentPage: 'watch' },
        DebugManager: { log() {} },
        updateFeatureHealth() {},
        shouldFeatureBeActive: () => true,
        YTKitCore: {
            ensureFeatureModule: async () => {
                await gate;
                moduleReady = true;
                return true;
            }
        }
    });
    let lateInitRan = false;
    const chatStub = cancelledApi.createLazyFeatureEntry(
        ['features/sticky-chat/index.js'],
        () => (moduleReady ? { id: 'stickyChat', init() { lateInitRan = true; }, destroy() {} } : null),
        { id: 'stickyChat', name: 'Sticky Chat' }
    );
    cancelledApi.initFeatureLifecycle(chatStub, 'settings');
    cancelledApi.destroyFeatureLifecycle(chatStub, 'settings');
    resolveGate();
    const outcome = await chatStub._initSettled;
    assert.equal(outcome.ok, false);
    assert.equal(lateInitRan, false, 'a feature toggled off mid-load must not initialize when the import settles');
});
