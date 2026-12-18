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
const { LAZY_FEATURE_MODULES } = require('../scripts/generate-runtime-bootstrap.js');

const repoRoot = path.join(__dirname, '..');
const bootstrapSource = fs.readFileSync(path.join(repoRoot, 'extension', 'runtime-bootstrap.js'), 'utf8');
const PANEL = 'features/settings-panel/index.js';

/**
 * Runs extension/runtime-bootstrap.js with every module it imports replaced by
 * a file that records its own path. `failing` names modules that throw.
 */
async function bootRuntime({ failing = new Set() } = {}) {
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
        storage: { local: { get: (_key, callback) => callback({ ytSuiteSettings: {} }) } }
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

test('the settings panel is the module the runtime defers', () => {
    assert.deepEqual([...LAZY_FEATURE_MODULES], [PANEL]);
    assert.match(bootstrapSource, /"features\/settings-panel\/index\.js"/,
        'the generated bootstrap carries the list it was built from');
});

test('a page loads without the settings panel module, and the first ask loads it once', async () => {
    const run = await bootRuntime();
    try {
        assert.ok(!run.loaded.includes(PANEL), 'startup must not import the panel');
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
