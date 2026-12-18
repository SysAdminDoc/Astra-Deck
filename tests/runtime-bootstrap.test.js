'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const manifest = require('../extension/manifest.json');
const {
    SELECTOR_PACK_BUNDLE,
    selectorPackModules,
    withSelectorPackBundle,
} = require('../scripts/generate-runtime-bootstrap.js');
const bootstrapPath = path.join(repoRoot, 'extension', 'runtime-bootstrap.js');
const loaderPath = path.join(repoRoot, 'extension', 'runtime-core-loader.mjs');
const bootstrapSource = fs.readFileSync(bootstrapPath, 'utf8');
const loaderSource = fs.readFileSync(loaderPath, 'utf8');

function runtimeEntry() {
    return manifest.content_scripts.find((entry) =>
        Array.isArray(entry['x-ytkit-runtime-modules'])
        && entry['x-ytkit-runtime-modules'].includes('ytkit.js')
    );
}

function readGeneratedModules() {
    const match = bootstrapSource.match(
        /const RUNTIME_MODULES = Object\.freeze\(\s*(\[[\s\S]*?\])\s*\);/
    );
    assert.ok(match, 'runtime bootstrap must contain its generated module catalogue');
    return JSON.parse(match[1]);
}

function readGeneratedLoaderModules() {
    const match = loaderSource.match(
        /export const FOUNDATION_MODULES = Object\.freeze\(\s*(\[[\s\S]*?\])\s*\);/
    );
    assert.ok(match, 'the core loader must publish its foundation catalogue for diagnostics');
    return JSON.parse(match[1]);
}

test('normal YouTube pages inject a thin generated bootstrap and defer the runtime graph', () => {
    const entry = runtimeEntry();
    assert.ok(entry, 'normal YouTube runtime entry must exist');
    assert.deepEqual(entry.js, ['runtime-bootstrap.js']);
    assert.ok(fs.statSync(bootstrapPath).size <= 150 * 1024,
        'the always-on isolated script must remain below the 150 KB budget');
    assert.match(bootstrapSource, /importRuntimeModule\(modulePath\)/,
        'the bootstrap must dynamically import extension modules');
    assert.match(bootstrapSource, /Promise\.resolve\(\)\.then\(run\)/,
        'the runtime graph must be scheduled asynchronously after the bootstrap turn');
    assert.match(bootstrapSource, /storage\.get\('ytSuiteSettings'/,
        'the bootstrap must read the persisted settings before selecting deferred features');
    assert.match(bootstrapSource, /shouldLoadFeature/,
        'deferred modules must use the settings gate');
    assert.match(bootstrapSource, /__ytkitRuntimePromise/,
        'duplicate bootstrap execution must be idempotent');
    assert.match(bootstrapSource, /BOOTSTRAP_STATE_KEY/,
        'bootstrap re-entry must expose a diagnostic state object');
    assert.match(bootstrapSource, /duplicateInjections/,
        'duplicate bootstrap attempts must be counted, not silently ignored');
    assert.match(bootstrapSource, /phase = 'failed'/,
        'a failed module load must be observable and retryable');
});

test('generated runtime order, manifest catalogue, and dynamic resource allowlist stay aligned', () => {
    const entry = runtimeEntry();
    const manifestModules = entry['x-ytkit-runtime-modules'];
    const generatedModules = readGeneratedModules();
    assert.deepEqual(generatedModules, manifestModules,
        'runtime bootstrap must be regenerated when the manifest catalogue changes');
    assert.equal(new Set(generatedModules).size, generatedModules.length,
        'runtime module catalogue must not contain duplicates');
    assert.equal(generatedModules.includes('runtime-bootstrap.js'), false,
        'bootstrap must not recursively import itself');

    const warResources = new Set(
        manifest.web_accessible_resources.flatMap((entry) => entry.resources || [])
    );
    const runtimeResourceEntry = manifest.web_accessible_resources.find((entry) =>
        (entry.resources || []).includes('runtime-core-loader.mjs')
    );
    assert.ok(runtimeResourceEntry, 'runtime module resources must have a manifest entry');
    assert.equal(runtimeResourceEntry.use_dynamic_url, true,
        'every Chromium runtime resource must use a per-session dynamic URL');
    assert.ok(warResources.has('runtime-core-loader.mjs'),
        'the static module graph loader must be exposed for the dynamic import URL');
    // The loader imports the 75-module foundation graph CONCURRENTLY so V8 can
    // compile it off-thread; the sequential `await import()` loop it replaced
    // cost ~48 ms of a ~140 ms parse+init. This is safe only while nothing in a
    // tier reads a sibling from its own tier at evaluation time, which
    // tests/runtime-graph-order.test.js holds.
    // The per-module wrapper only adds error naming and one retry; each of the
    // two tiers is one Promise.all, each import going through getURL.
    assert.match(loaderSource, /await Promise\.all\(LOADED_FIRST\.map\(importFoundationModule\)\)/,
        'the core loader must import the first tier concurrently');
    assert.match(loaderSource, /await Promise\.all\(\s*FOUNDATION_MODULES\.filter\([^\n]*\)\.map\(importFoundationModule\)\s*\)/,
        'the core loader must import the rest of the foundation graph concurrently');
    assert.match(loaderSource, /const url = getURL\(modulePath\);[\s\S]*?return await import\(url\);/,
        'every foundation import must go through runtime.getURL');
    assert.doesNotMatch(loaderSource, /for \(const modulePath of FOUNDATION_MODULES\)/,
        'the sequential dynamic-import loop must not come back — it serialized 75 compiles');
    // Static `import './core/x.js'` specifiers resolve against the canonical
    // extension origin, where these resources are deliberately NOT exposed under
    // use_dynamic_url — the real extension fails to boot. Measured, not guessed.
    assert.doesNotMatch(loaderSource, /^import '\.\//m,
        'static relative specifiers are incompatible with use_dynamic_url resources');
    assert.deepEqual(readGeneratedLoaderModules(), withSelectorPackBundle(generatedModules.slice(0, -1).filter(
        (modulePath) => !modulePath.startsWith('features/') || modulePath === 'features/download-ui/index.js'
    )), 'the loader catalogue must track the manifest catalogue, packs as one bundle');
    assert.match(loaderSource, /core\/browser-api\.js/);
    assert.match(loaderSource, /features\/download-ui\/index\.js/);
    assert.doesNotMatch(loaderSource, /import '\.\/ytkit\.js';/,
        'the core loader must not construct the monolith before deferred feature factories register');
    assert.match(bootstrapSource, /await timeStage\('monolithMs', \(\) => importRuntimeModule\('ytkit\.js'\)\)/,
        'the bootstrap must construct the monolith after deferred feature imports');
    assert.match(
        bootstrapSource,
        /await timeStage\('featureModulesMs'[\s\S]*?await timeStage\('monolithMs', \(\) => importRuntimeModule\('ytkit\.js'\)\)/,
        'the monolith import must follow the complete deferred feature-module barrier'
    );
    // Stage attribution exists so a future startup regression can be pinned to
    // a stage instead of only showing up in the end-to-end number.
    for (const stage of ['coreLoaderMs', 'settingsReadMs', 'featureModulesMs', 'monolithMs']) {
        assert.ok(bootstrapSource.includes(`timeStage('${stage}'`),
            `the bootstrap must time the ${stage} stage`);
    }
    for (const modulePath of generatedModules) {
        assert.ok(fs.existsSync(path.join(repoRoot, 'extension', modulePath)),
            `${modulePath} must exist on disk`);
    }
    for (const modulePath of withSelectorPackBundle(generatedModules)) {
        assert.ok(warResources.has(modulePath),
            `${modulePath} must be exposed for the dynamic import URL`);
    }
    for (const modulePath of selectorPackModules(generatedModules)) {
        assert.ok(!warResources.has(modulePath),
            `${modulePath} is read from ${SELECTOR_PACK_BUNDLE}, so it must not be exposed on its own`);
    }
});

// One import for the packs instead of 33. The bundle has to run exactly what
// the separate files ran, in the same order, or a surface goes missing.
test('the selector-pack bundle registers every surface the pack files do', () => {
    const vm = require('node:vm');
    const register = (sources) => {
        const context = vm.createContext({});
        context.globalThis = context;
        for (const source of sources) vm.runInContext(source, context);
        return context.YTKitCore.SurfacePackRegistry;
    };
    const packs = selectorPackModules(readGeneratedModules());
    assert.equal(packs.length, 33);
    const separate = register(packs.map((modulePath) =>
        fs.readFileSync(path.join(repoRoot, 'extension', modulePath), 'utf8')));
    const bundled = register([fs.readFileSync(path.join(repoRoot, 'extension', SELECTOR_PACK_BUNDLE), 'utf8')]);
    assert.deepEqual([...bundled.keys()], [...separate.keys()], 'same surfaces, same order');
    for (const [surface, pack] of separate) {
        assert.deepEqual(JSON.parse(JSON.stringify(bundled.get(surface))), JSON.parse(JSON.stringify(pack)),
            `${surface} must match its pack file`);
    }
});

test('runtime bootstrap has no executable code-generation path', () => {
    assert.doesNotMatch(bootstrapSource, /\beval\s*\(|\bnew\s+Function\s*\(/);
    assert.doesNotMatch(bootstrapSource, /set(?:Timeout|Interval)\s*\(\s*["'`]/);
});

test('deferred feature modules are never gated by the landing route', () => {
    // YouTube is an SPA: the bootstrap runs once, on the landing URL, and the
    // session then navigates everywhere. Because the monolith builds its
    // feature array at load time, a module imported after that point can no
    // longer displace the inline fallback that already won — so a route gate
    // silently swapped implementations for the whole session based on nothing
    // but which page the user opened first. That is how the in-page
    // Subscription Groups copy (destructive import) and the fallback Video
    // Hider (no Mark-Watched runtime at all) reached users.
    assert.doesNotMatch(bootstrapSource, /FEATURE_ROUTES/,
        'the bootstrap must not carry a route table for feature modules');
    assert.doesNotMatch(bootstrapSource, /routeMatches/,
        'the bootstrap must not gate feature-module imports by pathname');

    // The settings gate must survive: it keys on user settings, which do not
    // change under the session's feet.
    const gate = bootstrapSource.slice(
        bootstrapSource.indexOf('const shouldLoadFeature'),
        bootstrapSource.indexOf('const loadRuntime')
    );
    assert.ok(gate.length > 0, 'shouldLoadFeature must precede loadRuntime');
    assert.match(gate, /FEATURE_SETTINGS\[modulePath\]/,
        'a module whose every feature is switched off may still be skipped');
    assert.doesNotMatch(gate, /pathname/,
        'the surviving gate must not consider the pathname');

    const generator = fs.readFileSync(
        path.join(repoRoot, 'scripts', 'generate-runtime-bootstrap.js'), 'utf8');
    assert.doesNotMatch(generator, /^const FEATURE_ROUTES/m,
        'the generator must not reintroduce a route table');
});

test('feed and subscription view factories are available for off-to-on settings changes', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'scripts', 'generate-runtime-bootstrap.js'), 'utf8');
    const settings = source.slice(source.indexOf('const FEATURE_SETTINGS'), source.indexOf('// There is deliberately no route gate'));
    assert.doesNotMatch(settings, /'features\/(?:home-subs-css|subscription-view)\/index\.js'\s*:/,
        'a descriptor-only consumer cannot replace a missing factory after startup');
});

// A skipped module never loads later in the tab, so a factory it registers is
// gone for the session and switching its setting on does nothing until a
// reload. Only helper modules whose ytkit.js consumers inline a fallback may
// stay behind the settings gate.
test('every feature and runtime factory loads even when its settings start off', () => {
    const match = bootstrapSource.match(/const FEATURE_SETTINGS = Object\.freeze\(\s*(\{[\s\S]*?\})\s*\);/);
    assert.ok(match, 'runtime bootstrap must contain its generated settings gate');
    const gated = Object.keys(JSON.parse(match[1]));
    const inlineFallbackFactories = new Map([
        ['features/chat-style-comments/index.js', new Set(['createChatStyleCommentsRuntime'])]
    ]);
    const ytkitSource = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    for (const modulePath of gated) {
        const source = fs.readFileSync(path.join(repoRoot, 'extension', modulePath), 'utf8');
        const factories = new Set(source.match(/\bcreate[A-Z]\w*(?:Features?|Runtime)\b/g) || []);
        const allowed = inlineFallbackFactories.get(modulePath) || new Set();
        for (const name of factories) {
            assert.ok(allowed.has(name),
                `${modulePath} registers ${name}, so it must load while its settings are off`);
        }
    }

    const offSettings = Object.fromEntries(Object.values(JSON.parse(match[1])).flat().map((key) => [key, false]));
    const skipped = gated.filter((modulePath) => JSON.parse(match[1])[modulePath].every((key) => offSettings[key] === false));
    for (const modulePath of [
        'features/dearrow/index.js',
        'features/sponsorblock/index.js',
        'features/digital-wellbeing/index.js',
        'features/sticky-video/index.js',
        'features/sticky-video-styles/index.js',
        'features/video-hider/index.js',
        'features/subtitles/index.js',
        'features/element-zapper/index.js'
    ]) {
        assert.ok(readGeneratedModules().includes(modulePath), `${modulePath} must stay a runtime module`);
        assert.ok(!skipped.includes(modulePath), `${modulePath} must load with every setting off`);
    }
    assert.ok(ytkitSource.includes('createChatStyleCommentsRuntime'),
        'the chat-style allowance names a consumer that still exists');
});

// A dynamic import can reject with no value (seen on Firefox's first page after a
// temporary install), and the old log line read "Runtime module load failed
// undefined". These run the real generated loader against modules that throw.
async function runLoaderAgainst(badBody) {
    const os = require('node:os');
    const { pathToFileURL } = require('node:url');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-loader-'));
    const stamp = `${Date.now()}${Math.random().toString(16).slice(2)}`;
    try {
        fs.writeFileSync(path.join(dir, 'ok.mjs'), 'export {};\n');
        fs.writeFileSync(path.join(dir, 'bad.mjs'),
            `globalThis.__loaderBadRuns = (globalThis.__loaderBadRuns || 0) + 1;\n${badBody}\n`);
        fs.writeFileSync(path.join(dir, 'loader.mjs'), loaderSource);
        globalThis.__loaderBadRuns = 0;
        const previous = globalThis.chrome;
        globalThis.chrome = {
            runtime: {
                getURL: (modulePath) => pathToFileURL(
                    path.join(dir, modulePath === 'core/storage.js' ? 'bad.mjs' : 'ok.mjs')).href
            }
        };
        try {
            return await import(`${pathToFileURL(path.join(dir, 'loader.mjs')).href}?t=${stamp}`)
                .then(() => null, (error) => error);
        } finally {
            if (previous === undefined) delete globalThis.chrome; else globalThis.chrome = previous;
        }
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

// Every module here waits a moment before it finishes, so the peak counts what
// the loader really has in flight at once.
async function peakImportsInFlight(extensionBaseUrl) {
    const os = require('node:os');
    const { pathToFileURL } = require('node:url');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-loader-'));
    const stamp = `${Date.now()}${Math.random().toString(16).slice(2)}`;
    const previous = globalThis.chrome;
    try {
        fs.writeFileSync(path.join(dir, 'slow.mjs'), `
            globalThis.__loaderLive += 1;
            globalThis.__loaderPeak = Math.max(globalThis.__loaderPeak, globalThis.__loaderLive);
            await new Promise((resolve) => setTimeout(resolve, 5));
            globalThis.__loaderLive -= 1;
        `);
        fs.writeFileSync(path.join(dir, 'loader.mjs'), loaderSource);
        globalThis.__loaderLive = 0;
        globalThis.__loaderPeak = 0;
        globalThis.chrome = {
            runtime: {
                getURL: (modulePath) => (modulePath === ''
                    ? extensionBaseUrl
                    : `${pathToFileURL(path.join(dir, 'slow.mjs')).href}?m=${encodeURIComponent(modulePath)}&t=${stamp}`)
            }
        };
        await import(`${pathToFileURL(path.join(dir, 'loader.mjs')).href}?t=${stamp}`);
        return globalThis.__loaderPeak;
    } finally {
        if (previous === undefined) delete globalThis.chrome; else globalThis.chrome = previous;
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

test('only Firefox gets the import cap', async () => {
    const firefox = await peakImportsInFlight('moz-extension://id/');
    assert.ok(firefox > 1 && firefox <= 8, `Firefox stays bounded and still runs in parallel, peak ${firefox}`);
    // The cap cost Chromium about half again on startup and fixes nothing there.
    const chromium = await peakImportsInFlight('chrome-extension://id/');
    assert.ok(chromium > 8, `Chromium stays fully parallel, peak ${chromium}`);
});

test('a foundation module that rejects with no value is retried three times, then reported by name', async () => {
    const error = await runLoaderAgainst('throw undefined;');
    assert.ok(error instanceof Error, 'the loader rethrows an Error, never the bare value');
    assert.equal(error.module, 'core/storage.js');
    assert.match(error.message, /core\/storage\.js/);
    assert.doesNotMatch(error.message, /undefined/);
    assert.equal(globalThis.__loaderBadRuns, 4, 'one try plus three paced retries, no more');
});

// The bad module throws the browser's fetch-failure TypeError itself, which
// is the only way to make Node report one; in a browser it means the fetch
// failed and nothing ran, so the one retry is what makes the second fetch.
test('a foundation module whose fetch failed is retried three times, then reported by name', async () => {
    const error = await runLoaderAgainst(
        "throw new TypeError('Failed to fetch dynamically imported module: chrome-extension://x/core/storage.js');");
    assert.ok(error instanceof Error);
    assert.equal(error.module, 'core/storage.js');
    assert.match(error.message, /core\/storage\.js - Failed to fetch dynamically imported module/);
    assert.equal(globalThis.__loaderBadRuns, 4, 'one try plus three paced retries, no more');
});

test('a TypeError from module code is not mistaken for a fetch failure', async () => {
    const error = await runLoaderAgainst("throw new TypeError('x is not a function');");
    assert.match(error.message, /core\/storage\.js - x is not a function/);
    assert.equal(globalThis.__loaderBadRuns, 1, 'module code that already ran must not run twice');
});

test('a foundation module that throws a real Error is reported with its message and never re-run', async () => {
    const error = await runLoaderAgainst("throw new Error('boom from storage');");
    assert.ok(error instanceof Error);
    assert.equal(error.module, 'core/storage.js');
    assert.match(error.message, /core\/storage\.js - boom from storage/);
    assert.equal(globalThis.__loaderBadRuns, 1, 'module code that already ran must not run twice');
});

test('the bootstrap failure log names the module and the message', () => {
    assert.match(bootstrapSource, /'\[YTKit\] Runtime module load failed' \+ \(failedModule/);
    assert.doesNotMatch(bootstrapSource, /Runtime module load failed', error\)/,
        'the bare-value log call is what printed "undefined"');
});
