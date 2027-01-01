#!/usr/bin/env node
'use strict';

const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const WebSocket = require('ws');
const {
    copyDir,
    getPageAccessibleResourceInventory,
    getRuntimeModuleResources,
    patchManifestForBuildProfile,
    shouldStageEntry,
    WEB_ACCESSIBLE_RESOURCE_POLICY,
} = require('../build-extension.js');
const { companionFenceArgs } = require('./companion-fence');

const REPO_ROOT = path.join(__dirname, '..');
const EXT_DIR = path.join(REPO_ROOT, 'extension');
const SETTINGS_STORAGE_KEY = 'ytSuiteSettings';
const DEVTOOLS_FETCH_TIMEOUT_MS = 2000;
const DYNAMIC_PAGE_RESOURCES = Object.freeze(
    getPageAccessibleResourceInventory().map((entry) => entry.resource)
);
// The loader reads the selector packs from one generated bundle.
const DYNAMIC_RUNTIME_RESOURCES = Object.freeze([
    'runtime-core-loader.mjs',
    ...require('./generate-runtime-bootstrap').withSelectorPackBundle(getRuntimeModuleResources()),
]);
const PAGE_ACCESSIBLE_RESOURCES = Object.freeze([
    ...DYNAMIC_PAGE_RESOURCES,
    ...DYNAMIC_RUNTIME_RESOURCES,
]);
const POPUP_BOOT_SETTINGS = Object.freeze({
    sponsorBlock: true,
    returnDislike: true,
    thumbnailQualityUpgrade: true,
    downloadThumbnail: true,
    privacyDataFlowPanel: true,
});

function createChromiumStage(stageRoot) {
    const stageDir = path.join(stageRoot, 'store-safe-chromium-stage');
    fs.rmSync(stageDir, { recursive: true, force: true });
    copyDir(EXT_DIR, stageDir);

    const manifestPath = path.join(stageDir, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    patchManifestForBuildProfile(manifest, 'store-safe');
    validateDynamicWebAccessibleResourceManifest(manifest);
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    return { manifest, stageDir };
}

function validateDynamicWebAccessibleResourceManifest(manifest) {
    const entries = manifest.web_accessible_resources || [];
    if (entries.length !== 2) {
        throw new Error(`Expected two web-accessible resource entries; found ${entries.length}.`);
    }
    const dynamicEntries = entries.filter((entry) => entry.use_dynamic_url === true);
    if (dynamicEntries.length !== entries.length) {
        throw new Error('Every Chromium web-accessible resource entry must use a per-session dynamic URL.');
    }
    const dynamicEntry = dynamicEntries.find((entry) =>
        (entry.resources || []).includes('icons/32.png'));
    const runtimeEntry = dynamicEntries.find((entry) =>
        (entry.resources || []).includes('runtime-core-loader.mjs'));
    if (!dynamicEntry || !runtimeEntry) {
        throw new Error('Expected separate page-asset and runtime-module resource entries.');
    }
    const actualDynamicResources = [...(dynamicEntry.resources || [])].sort();
    const expectedDynamicResources = [...DYNAMIC_PAGE_RESOURCES].sort();
    const actualRuntimeResources = [...(runtimeEntry.resources || [])].sort();
    const expectedRuntimeResources = [...DYNAMIC_RUNTIME_RESOURCES].sort();
    if (JSON.stringify(actualDynamicResources) !== JSON.stringify(expectedDynamicResources)
            || JSON.stringify(actualRuntimeResources) !== JSON.stringify(expectedRuntimeResources)) {
        throw new Error(
            'Web-accessible resources exceed the generated consumer inventory: '
            + [...actualDynamicResources, ...actualRuntimeResources].join(', ')
        );
    }
    if ([...actualDynamicResources, ...actualRuntimeResources]
            .some((resource) => resource.includes('*'))) {
        throw new Error('Web-accessible resource paths must not contain wildcards.');
    }
    if (dynamicEntry.use_dynamic_url !== true) {
        throw new Error('Chromium web-accessible resources must use a per-session dynamic URL.');
    }
    const expectedMatches = [...WEB_ACCESSIBLE_RESOURCE_POLICY.matches].sort();
    for (const entry of entries) {
        const actualMatches = [...(entry.matches || [])].sort();
        if (JSON.stringify(actualMatches) !== JSON.stringify(expectedMatches)) {
            throw new Error(`Unexpected web-accessible resource matches: ${actualMatches.join(', ')}`);
        }
    }
}

function pushIfFile(candidates, label, filePath) {
    if (filePath) candidates.push({ label, path: filePath });
}

function browserCandidates(cliPath) {
    const candidates = [];
    pushIfFile(candidates, 'custom Chromium', cliPath);
    pushIfFile(candidates, 'env CHROMIUM_PATH', process.env.CHROMIUM_PATH);
    pushIfFile(candidates, 'env CHROME_PATH', process.env.CHROME_PATH);
    pushIfFile(candidates, 'env EDGE_PATH', process.env.EDGE_PATH);

    if (process.platform === 'win32') {
        const pf = process.env.ProgramFiles || 'C:\\Program Files';
        const pfx86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
        pushIfFile(candidates, 'Google Chrome', path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'));
        pushIfFile(candidates, 'Microsoft Edge', path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
        pushIfFile(candidates, 'Microsoft Edge (x86)', path.join(pfx86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    } else if (process.platform === 'darwin') {
        pushIfFile(candidates, 'Google Chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
        pushIfFile(candidates, 'Microsoft Edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
        pushIfFile(candidates, 'Chromium', '/Applications/Chromium.app/Contents/MacOS/Chromium');
    } else {
        pushIfFile(candidates, 'google-chrome', '/usr/bin/google-chrome');
        pushIfFile(candidates, 'chromium', '/usr/bin/chromium');
        pushIfFile(candidates, 'chromium-browser', '/usr/bin/chromium-browser');
        pushIfFile(candidates, 'microsoft-edge', '/usr/bin/microsoft-edge');
    }

    const seen = new Set();
    return candidates.filter((candidate) => {
        if (!candidate.path || seen.has(candidate.path)) return false;
        seen.add(candidate.path);
        return fs.existsSync(candidate.path);
    });
}

function parseArgs(argv) {
    const opts = {
        attemptGrant: false,
        browser: '',
        expectDeny: false,
        grantTimeoutMs: 5000,
        headed: false,
        keepStage: false,
        revokeAfterGrant: false,
        stageRoot: '',
        timeoutMs: 12000,
    };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = () => {
            const value = argv[i + 1];
            if (!value) throw new Error(`${arg} requires a value`);
            i += 1;
            return value;
        };

        if (arg === '--attempt-grant') opts.attemptGrant = true;
        else if (arg === '--browser') opts.browser = path.resolve(next());
        else if (arg === '--expect-deny') opts.expectDeny = true;
        else if (arg === '--grant-timeout-ms') opts.grantTimeoutMs = Number(next()) || opts.grantTimeoutMs;
        else if (arg === '--headed') opts.headed = true;
        else if (arg === '--keep-stage') opts.keepStage = true;
        else if (arg === '--revoke-after-grant') opts.revokeAfterGrant = true;
        else if (arg === '--stage-root') opts.stageRoot = path.resolve(next());
        else if (arg === '--timeout-ms') opts.timeoutMs = Number(next()) || opts.timeoutMs;
        else throw new Error(`Unknown argument: ${arg}`);
    }

    if (opts.expectDeny && opts.attemptGrant) {
        throw new Error('--expect-deny cannot be combined with --attempt-grant');
    }
    if (opts.expectDeny && opts.revokeAfterGrant) {
        throw new Error('--expect-deny cannot be combined with --revoke-after-grant');
    }
    if (opts.revokeAfterGrant && !opts.attemptGrant) {
        throw new Error('--revoke-after-grant requires --attempt-grant');
    }

    return opts;
}

// Every smoke that loads the staged extension launches through here, and each
// run is a new extension ID that the installed Astra Downloader would pair
// the moment the settings panel opens. The companion ports never resolve in
// these browsers; see scripts/companion-fence.js.
function chromiumArgs(browserProfile, stageDir, opts, devToolsPort) {
    const args = [
        `--user-data-dir=${browserProfile}`,
        `--load-extension=${stageDir}`,
        `--remote-debugging-port=${devToolsPort}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--enable-logging=stderr',
        ...companionFenceArgs(),
        'about:blank',
    ];
    if (!opts.headed) {
        args.splice(args.length - 1, 0, '--headless=new', '--disable-gpu');
    }
    return args;
}

function quoteCliArg(value) {
    return JSON.stringify(String(value));
}

function buildIsolatedHeadedCommand(opts, browserPath = opts.browser) {
    const args = ['npm run smoke:optional-hosts --', '--headed'];
    if (browserPath) args.push('--browser', quoteCliArg(browserPath));
    if (opts.expectDeny) args.push('--expect-deny');
    if (opts.attemptGrant) args.push('--attempt-grant');
    if (opts.revokeAfterGrant) args.push('--revoke-after-grant');
    if (opts.grantTimeoutMs !== 5000) {
        args.push('--grant-timeout-ms', String(opts.grantTimeoutMs));
    }
    if (opts.timeoutMs !== 12000) args.push('--timeout-ms', String(opts.timeoutMs));
    return args.join(' ');
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function reserveLoopbackPort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const address = server.address();
            const port = Number(address && address.port);
            server.close((error) => {
                if (error) reject(error);
                else if (!Number.isInteger(port) || port < 1 || port > 65535) {
                    reject(new Error(`Invalid loopback port reserved for DevTools: ${port}`));
                } else {
                    resolve(port);
                }
            });
        });
    });
}

function devToolsUrl(port, route) {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`Invalid DevTools port: ${port}`);
    }
    if (!String(route).startsWith('/json/')) {
        throw new Error(`Invalid DevTools route: ${route}`);
    }
    return `http://127.0.0.1:${port}${route}`;
}

async function fetchJsonFromDevTools(port, route, options = {}, timeoutMs = DEVTOOLS_FETCH_TIMEOUT_MS) {
    const url = devToolsUrl(port, route);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
        return response.json();
    } catch (error) {
        if (error && error.name === 'AbortError') {
            throw new Error(`Timed out waiting for Chromium DevTools response from ${url}.`);
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function waitForDevTools(port, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            await fetchJsonFromDevTools(port, '/json/version');
            return;
        } catch (_) {
            await sleep(100);
        }
    }
    throw new Error(`Timed out waiting for Chromium DevTools on 127.0.0.1:${port}.`);
}

// Current Chromium builds ship a component extension whose worker is also
// `background.js`, so the URL alone can pick the wrong one. Ask each worker
// whether it is ours: only Astra Deck's manifest carries ytkit-main.js.
const OWN_WORKER_EXPRESSION = `(() => {
    try {
        return (chrome.runtime.getManifest().content_scripts || [])
            .some((entry) => (entry.js || []).includes('ytkit-main.js'));
    } catch (_) {
        return false;
    }
})()`;

/** true or false once the worker answers; null while it can't yet. */
async function isOwnBackgroundTarget(target) {
    let client = null;
    try {
        client = await connectCdp(target.webSocketDebuggerUrl);
        await client.send('Runtime.enable');
        return (await evaluate(client, OWN_WORKER_EXPRESSION)) === true;
    } catch (_) {
        return null;
    } finally {
        if (client) client.close();
    }
}

async function waitForBackgroundTarget(port, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    const notOurs = new Set();
    let lastTargets = [];
    while (Date.now() < deadline) {
        lastTargets = await fetchJsonFromDevTools(port, '/json/list');
        const candidates = lastTargets.filter((entry) =>
            entry.type === 'service_worker'
            && /^chrome-extension:\/\//.test(entry.url)
            && /\/background\.js$/.test(entry.url)
            && !notOurs.has(entry.url));
        for (const target of candidates) {
            const own = await isOwnBackgroundTarget(target);
            if (own === true) return target;
            if (own === false) notOurs.add(target.url);
        }
        await sleep(200);
    }
    const targetSummary = lastTargets.map((target) => `${target.type}:${target.url}`).join(', ');
    throw new Error(`Timed out waiting for staged extension background.js target. Saw: ${targetSummary}`);
}

// A renderer that dies (a crash, or an allocation refused under a job memory
// cap) never answers, so every call gets a deadline and a closed socket fails
// whatever is still waiting. Without them a smoke hangs until it's killed.
const CDP_SEND_TIMEOUT_MS = 120000;

function connectCdp(wsUrl) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        let sequence = 0;
        const pending = new Map();
        const events = [];
        const settle = (id) => {
            const entry = pending.get(id);
            pending.delete(id);
            if (entry) clearTimeout(entry.timer);
            return entry;
        };

        ws.on('open', () => {
            resolve({
                events,
                send(method, params = {}, timeoutMs = CDP_SEND_TIMEOUT_MS) {
                    const id = sequence += 1;
                    return new Promise((res, rej) => {
                        const timer = setTimeout(() => {
                            settle(id);
                            rej(new Error(`${method}: no answer in ${timeoutMs} ms`));
                        }, timeoutMs);
                        pending.set(id, { method, res, rej, timer });
                        ws.send(JSON.stringify({ id, method, params }));
                    });
                },
                close() {
                    ws.close();
                },
            });
        });

        ws.on('message', (raw) => {
            const message = JSON.parse(raw.toString());
            if (message.id && pending.has(message.id)) {
                const entry = settle(message.id);
                if (message.error) entry.rej(new Error(`${entry.method}: ${JSON.stringify(message.error)}`));
                else entry.res(message.result);
                return;
            }
            events.push(message);
        });

        ws.on('close', () => {
            for (const id of [...pending.keys()]) {
                const entry = settle(id);
                entry.rej(new Error(`${entry.method}: the DevTools socket closed`));
            }
        });
        ws.on('error', reject);
    });
}

async function evaluate(client, expression, timeoutMs) {
    const result = await client.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
    }, timeoutMs);
    if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result?.value;
}

function validateDynamicWebAccessibleResourceResults(results, extensionId) {
    if (!Array.isArray(results) || results.length !== PAGE_ACCESSIBLE_RESOURCES.length) {
        throw new Error('Dynamic web-accessible resource probe returned an incomplete result set.');
    }
    const expected = [...PAGE_ACCESSIBLE_RESOURCES].sort();
    const actual = results.map((entry) => entry.resource).sort();
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Dynamic resource probe returned unexpected paths: ${actual.join(', ')}`);
    }

    const dynamicHosts = new Set();
    const dynamicResources = new Set(DYNAMIC_PAGE_RESOURCES);
    const runtimeResources = new Set(DYNAMIC_RUNTIME_RESOURCES);
    for (const result of results) {
        if (!result.ok || result.status !== 200 || !Number.isFinite(result.bytes) || result.bytes <= 0) {
            throw new Error(
                `Dynamic resource did not load: ${result.resource} `
                + `(${result.status || 0}${result.error ? `; ${result.error}` : ''})`
            );
        }
        const url = new URL(result.url);
        if (url.protocol !== 'chrome-extension:') {
            throw new Error(`Dynamic resource used an unexpected protocol: ${result.url}`);
        }
        if (decodeURIComponent(url.pathname.replace(/^\//, '')) !== result.resource) {
            throw new Error(`Dynamic resource URL did not preserve its path: ${result.url}`);
        }
        if (dynamicResources.has(result.resource)) {
            if (!url.hostname || url.hostname === extensionId) {
                throw new Error(`Resource URL did not use a per-session dynamic host: ${result.url}`);
            }
            dynamicHosts.add(url.hostname);
        } else if (runtimeResources.has(result.resource)) {
            if (!url.hostname || url.hostname === extensionId) {
                throw new Error(`Runtime module did not use a per-session dynamic host: ${result.url}`);
            }
        } else {
            throw new Error(`Unexpected web-accessible resource result: ${result.resource}`);
        }
    }
    if (dynamicHosts.size !== 1) {
        throw new Error('Web-accessible resources did not share one per-session dynamic host.');
    }
    return {
        dynamicHost: [...dynamicHosts][0],
        runtimeHost: [...dynamicHosts][0],
    };
}

async function probeDynamicWebAccessibleResources(backgroundTarget, extensionId) {
    const client = await connectCdp(backgroundTarget.webSocketDebuggerUrl);
    try {
        await client.send('Runtime.enable');
        const resourcesJson = JSON.stringify(PAGE_ACCESSIBLE_RESOURCES);
        const results = await evaluate(client, `(async () => Promise.all(${resourcesJson}.map(async (resource) => {
            const url = chrome.runtime.getURL(resource);
            try {
                const response = await fetch(url);
                const body = await response.arrayBuffer();
                return {
                    resource,
                    url,
                    ok: response.ok,
                    status: response.status,
                    bytes: body.byteLength,
                    contentType: response.headers.get('content-type') || '',
                    error: ''
                };
            } catch (error) {
                return {
                    resource,
                    url,
                    ok: false,
                    status: 0,
                    bytes: 0,
                    contentType: '',
                    error: error?.message || String(error)
                };
            }
        })))()`);
        const hosts = validateDynamicWebAccessibleResourceResults(results, extensionId);
        return { ...hosts, resources: results };
    } finally {
        client.close();
    }
}

function extensionIdFromTarget(target) {
    const match = String(target.url).match(/^chrome-extension:\/\/([^/]+)\//);
    if (!match) throw new Error(`Could not read extension id from target ${target.url}`);
    return match[1];
}

async function waitForPopupTarget(port, extensionId, timeoutMs) {
    const popupUrl = `chrome-extension://${extensionId}/popup.html`;
    const deadline = Date.now() + timeoutMs;
    let lastTargets = [];
    while (Date.now() < deadline) {
        lastTargets = await fetchJsonFromDevTools(port, '/json/list');
        const target = lastTargets.find((entry) =>
            entry.type === 'page' && String(entry.url).startsWith(popupUrl));
        if (target) return { popupUrl, target };
        await sleep(100);
    }
    const targetSummary = lastTargets.map((target) => `${target.type}:${target.url}`).join(', ');
    throw new Error(`Toolbar action did not create the popup target. Saw: ${targetSummary}`);
}

async function openPopupFromToolbar(backgroundTarget, port, extensionId, timeoutMs) {
    const backgroundClient = await connectCdp(backgroundTarget.webSocketDebuggerUrl);
    let openResult;
    try {
        await backgroundClient.send('Runtime.enable');
        openResult = await evaluate(backgroundClient, `(async () => {
            if (!chrome.action || typeof chrome.action.openPopup !== 'function') {
                return { opened: false, error: 'chrome.action.openPopup is unavailable' };
            }
            try {
                await chrome.action.openPopup();
                return { opened: true, error: '' };
            } catch (error) {
                return { opened: false, error: error?.message || String(error) };
            }
        })()`);
    } finally {
        backgroundClient.close();
    }
    if (!openResult?.opened) {
        throw new Error(`Toolbar action could not open popup.html: ${openResult?.error || 'unknown error'}`);
    }

    const { popupUrl, target } = await waitForPopupTarget(port, extensionId, timeoutMs);
    const client = await connectCdp(target.webSocketDebuggerUrl);
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    return { client, popupUrl };
}

async function seedPopupSettings(client) {
    const settingsJson = JSON.stringify({ [SETTINGS_STORAGE_KEY]: POPUP_BOOT_SETTINGS });
    return evaluate(client, `new Promise((resolve) => {
        chrome.storage.local.set(${settingsJson}, () => resolve({
            lastError: chrome.runtime.lastError?.message || '',
            hasPermissions: Boolean(chrome.permissions),
            hasStorage: Boolean(chrome.storage?.local),
            optional: chrome.runtime.getManifest().optional_host_permissions || []
        }));
    })`);
}

function popupStateExpression() {
    return `new Promise((resolve) => chrome.permissions.getAll((permissions) => resolve({
        href: location.href,
        hasPermissions: Boolean(chrome.permissions),
        hasStorage: Boolean(chrome.storage?.local),
        optional: chrome.runtime.getManifest().optional_host_permissions || [],
        required: chrome.runtime.getManifest().host_permissions || [],
        currentOrigins: permissions.origins || [],
        bannerHidden: document.getElementById('optional-host-banner')?.hidden,
        bannerText: document.getElementById('optional-host-banner-detail')?.textContent || '',
        buttonDisabled: document.getElementById('optional-host-grant-btn')?.disabled,
        buttonBusy: document.getElementById('optional-host-grant-btn')?.getAttribute('aria-busy') || '',
        missingBadges: document.querySelectorAll('.toggle-risk-permission,.so-key-permission-missing').length,
        status: document.getElementById('status')?.textContent || ''
    })))`;
}

async function readPopupState(client) {
    return evaluate(client, popupStateExpression());
}

async function waitForPromptReady(client, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let state = null;
    while (Date.now() < deadline) {
        state = await readPopupState(client);
        if (state.hasStorage && state.hasPermissions && state.bannerHidden === false) return state;
        await sleep(200);
    }
    return state || await readPopupState(client);
}

function sorted(values) {
    return values.slice().sort();
}

function missingValues(expected, actual) {
    const actualSet = new Set(actual);
    return expected.filter((value) => !actualSet.has(value));
}

function validatePromptReady(state, expectedOptionalOrigins, popupUrl) {
    if (!state.href.startsWith(popupUrl)) {
        throw new Error(`Popup did not load expected extension page. href=${state.href}`);
    }
    if (!state.hasStorage || !state.hasPermissions) {
        throw new Error('Popup extension APIs are unavailable.');
    }
    const missingDeclared = missingValues(expectedOptionalOrigins, state.optional || []);
    if (missingDeclared.length) {
        throw new Error(`Popup manifest is missing optional hosts: ${missingDeclared.join(', ')}`);
    }
    const alreadyGranted = expectedOptionalOrigins.filter((origin) =>
        (state.currentOrigins || []).includes(origin));
    if (alreadyGranted.length) {
        throw new Error(`Fresh profile already granted optional hosts: ${alreadyGranted.join(', ')}`);
    }
    if (state.bannerHidden !== false || state.buttonDisabled) {
        throw new Error('Optional-host Grant access banner is not ready for enabled missing hosts.');
    }
    const missingInBanner = expectedOptionalOrigins.filter((origin) => !state.bannerText.includes(origin));
    if (missingInBanner.length) {
        throw new Error(`Optional-host banner does not list: ${missingInBanner.join(', ')}`);
    }
    if (!state.missingBadges) {
        throw new Error('Popup did not render any permission-needed badge for missing optional hosts.');
    }
}

async function clickGrantButton(client) {
    const rect = await evaluate(client, `(() => {
        const button = document.getElementById('optional-host-grant-btn');
        const rect = button?.getBoundingClientRect();
        return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
    })()`);
    if (!rect) throw new Error('Grant access button not found.');
    await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y });
    await client.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: rect.x,
        y: rect.y,
        button: 'left',
        clickCount: 1,
    });
    await client.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: rect.x,
        y: rect.y,
        button: 'left',
        clickCount: 1,
    });
}

async function waitForGrantCompletion(client, expectedOptionalOrigins, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let state = null;
    while (Date.now() < deadline) {
        state = await readPopupState(client);
        if (missingValues(expectedOptionalOrigins, state.currentOrigins || []).length === 0) return state;
        await sleep(250);
    }
    return state || await readPopupState(client);
}

function validateGrantCompleted(state, expectedOptionalOrigins) {
    const stillMissing = missingValues(expectedOptionalOrigins, state.currentOrigins || []);
    if (stillMissing.length) {
        throw new Error(
            'Optional-host grant prompt did not complete. '
            + 'Run with --headed --attempt-grant and accept the browser prompt. '
            + `Still missing: ${stillMissing.join(', ')}`
        );
    }
    if (state.buttonBusy === 'true' || state.buttonDisabled) {
        throw new Error('Optional-host grant button did not settle after accepted prompt.');
    }
    if (state.bannerHidden !== true) {
        throw new Error('Optional-host Grant access banner stayed visible after all origins were granted.');
    }
}

async function waitForGrantDenial(client, expectedOptionalOrigins, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let state = null;
    while (Date.now() < deadline) {
        state = await readPopupState(client);
        const stillMissing = missingValues(expectedOptionalOrigins, state.currentOrigins || []);
        if (stillMissing.length
            && state.buttonBusy !== 'true'
            && !state.buttonDisabled
            && /needs host access|host access/i.test(state.status || '')) {
            return state;
        }
        await sleep(250);
    }
    return state || await readPopupState(client);
}

function validateGrantDenied(state, expectedOptionalOrigins) {
    const stillMissing = missingValues(expectedOptionalOrigins, state.currentOrigins || []);
    if (!stillMissing.length) {
        throw new Error('Optional-host denial was expected, but all optional hosts were granted.');
    }
    if (state.buttonBusy === 'true' || state.buttonDisabled) {
        throw new Error('Optional-host grant button did not settle after denied prompt.');
    }
    if (state.bannerHidden !== false) {
        throw new Error('Optional-host Grant access banner is not visible after denied prompt.');
    }
    if (!/needs host access|host access/i.test(state.status || '')) {
        throw new Error('Popup did not expose denied optional-host status copy.');
    }
}

async function removeOptionalHostOrigins(client, expectedOptionalOrigins) {
    const originsJson = JSON.stringify(expectedOptionalOrigins);
    return evaluate(client, `new Promise((resolve) => {
        if (!chrome.permissions || typeof chrome.permissions.remove !== 'function') {
            resolve({ removed: false, lastError: 'chrome.permissions.remove unavailable', currentOrigins: [] });
            return;
        }
        chrome.permissions.remove({ origins: ${originsJson} }, (removed) => {
            const lastError = chrome.runtime.lastError?.message || '';
            chrome.permissions.getAll((permissions) => resolve({
                removed: Boolean(removed),
                lastError,
                currentOrigins: permissions.origins || []
            }));
        });
    })`);
}

async function waitForRevokedState(client, expectedOptionalOrigins, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let state = null;
    while (Date.now() < deadline) {
        state = await readPopupState(client);
        const stillMissing = missingValues(expectedOptionalOrigins, state.currentOrigins || []);
        if (stillMissing.length === expectedOptionalOrigins.length
            && state.bannerHidden === false
            && state.buttonBusy !== 'true'
            && !state.buttonDisabled
            && /revoked|host access/i.test(state.status || state.bannerText || '')) {
            return state;
        }
        await sleep(250);
    }
    return state || await readPopupState(client);
}

function validateRevokedState(state, expectedOptionalOrigins) {
    const stillMissing = missingValues(expectedOptionalOrigins, state.currentOrigins || []);
    if (stillMissing.length !== expectedOptionalOrigins.length) {
        throw new Error(`Optional-host revoke left origins granted: ${missingValues(expectedOptionalOrigins, stillMissing).join(', ')}`);
    }
    if (state.buttonBusy === 'true' || state.buttonDisabled) {
        throw new Error('Optional-host grant button did not settle after revocation.');
    }
    if (state.bannerHidden !== false) {
        throw new Error('Optional-host Grant access banner is not visible after revocation.');
    }
    if (!state.missingBadges) {
        throw new Error('Popup did not render permission-needed badges after optional-host revocation.');
    }
}

function hasLoadExtensionPolicyBlock(stderr) {
    return /--load-extension is not allowed in Google Chrome, ignoring/i.test(stderr || '');
}

function isGoogleChromeCandidate(candidate) {
    return /(?:google chrome|google-chrome|chrome\.exe)$/i.test(`${candidate.label} ${candidate.path}`);
}

function killProcessTree(proc) {
    if (!proc || proc.exitCode != null || proc.signalCode != null) return true;
    if (process.platform === 'win32') {
        const result = spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
        return result.status === 0;
    }
    return proc.kill('SIGTERM');
}

function isProcessAlive(proc) {
    if (!proc || proc.exitCode != null || proc.signalCode != null) return false;
    if (!Number.isInteger(proc.pid) || proc.pid <= 0) return true;
    try {
        process.kill(proc.pid, 0);
        return true;
    } catch (error) {
        return error?.code !== 'ESRCH';
    }
}

function hasProcessExited(proc, processAlive = isProcessAlive) {
    return !proc || proc.exitCode != null || proc.signalCode != null || !processAlive(proc);
}

function waitForProcessExit(proc, processAlive) {
    if (hasProcessExited(proc, processAlive)) return Promise.resolve();
    return new Promise((resolve) => {
        const handleExit = () => resolve();
        proc.once('exit', handleExit);
        if (hasProcessExited(proc, processAlive)) {
            proc.removeListener('exit', handleExit);
            resolve();
        }
    });
}

async function shutdownChromiumProcess(proc, client, timeoutMs = 3000, overrides = {}) {
    if (!proc) return;
    const stopTree = overrides.killProcessTree || killProcessTree;
    const wait = overrides.sleep || sleep;
    const platform = overrides.platform || process.platform;
    const processAlive = overrides.isProcessAlive || isProcessAlive;
    const processExit = waitForProcessExit(proc, processAlive);
    if (!hasProcessExited(proc, processAlive) && client && typeof client.send === 'function') {
        const closeRequest = Promise.resolve(client.send('Browser.close')).catch(() => undefined);
        // CDP can acknowledge Browser.close only after the Windows parent PID
        // has vanished. Send the graceful request first, then terminate the
        // still-addressable tree before awaiting that acknowledgement.
        if (platform === 'win32' && !hasProcessExited(proc, processAlive)) stopTree(proc);
        await Promise.race([
            closeRequest,
            wait(Math.min(timeoutMs, 1000)),
        ]);
    }
    await Promise.race([processExit, wait(timeoutMs)]);
    if (!hasProcessExited(proc, processAlive)) {
        stopTree(proc);
        await Promise.race([processExit, wait(timeoutMs)]);
    }
    if (!hasProcessExited(proc, processAlive)) {
        throw new Error(`Chromium process ${proc.pid || '(unknown PID)'} did not exit after bounded shutdown`);
    }
}

async function removeDirWithRetries(dir, overrides = {}) {
    const resolved = path.resolve(dir);
    const protectedPaths = new Set([
        path.parse(resolved).root.toLowerCase(),
        path.resolve(os.homedir()).toLowerCase(),
        path.resolve(REPO_ROOT).toLowerCase(),
    ]);
    if (protectedPaths.has(resolved.toLowerCase())) {
        throw new Error(`Refusing unsafe cleanup target: ${resolved}`);
    }
    const allowedRoots = [
        path.resolve(os.tmpdir()),
        path.resolve(path.parse(resolved).root, 'Temp'),
    ];
    const isDisposableTarget = /^astra-[A-Za-z0-9._-]+$/.test(path.basename(resolved))
        && allowedRoots.some((root) => {
            const relative = path.relative(root, resolved);
            return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
        });
    if (!isDisposableTarget) {
        throw new Error(`Refusing non-disposable cleanup target: ${resolved}`);
    }
    const removeSync = overrides.rmSync || fs.rmSync;
    const runProcess = overrides.spawnSync || spawnSync;
    const existsSync = overrides.existsSync || fs.existsSync;
    const wait = overrides.sleep || sleep;
    const platform = overrides.platform || process.platform;
    const maxAttempts = overrides.maxAttempts || 60;
    let lastError = null;
    const runWindowsCleanup = () => runProcess('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '$target = $env:ASTRA_DECK_DISPOSABLE_CLEANUP_TARGET; '
            + 'if ([string]::IsNullOrWhiteSpace($target)) { throw "Missing cleanup target" }; '
            // Chromium can leave renderer and utility children alive after the
            // parent exits. Match only the validated disposable profile path,
            // never every browser process on the machine.
            + '$procs = @(Get-CimInstance Win32_Process | Where-Object { '
            + '$_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine.Contains($target) }); '
            + 'foreach ($proc in $procs) { Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue }; '
            + 'if ($procs.Count -gt 0) { Start-Sleep -Milliseconds 250 }; '
            + 'Remove-Item -LiteralPath $target -Recurse -Force -ErrorAction Stop',
    ], {
        encoding: 'utf8',
        env: { ...process.env, ASTRA_DECK_DISPOSABLE_CLEANUP_TARGET: resolved },
        windowsHide: true
    });
    let targetedCleanupAttempted = false;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
            removeSync(resolved, { recursive: true, force: true });
            return true;
        } catch (error) {
            lastError = error;
            if (platform === 'win32' && !targetedCleanupAttempted) {
                targetedCleanupAttempted = true;
                const cleanup = runWindowsCleanup();
                if (cleanup.status === 0 && !existsSync(resolved)) return true;
                const detail = String(cleanup.stderr || cleanup.stdout || '').trim();
                if (detail) lastError = new Error(detail);
            }
            if (attempt === maxAttempts - 1) break;
            await wait(500);
        }
    }
    if (platform === 'win32') {
        const cleanup = runWindowsCleanup();
        if (cleanup.status === 0 && !existsSync(resolved)) return true;
        const detail = String(cleanup.stderr || cleanup.stdout || '').trim();
        if (detail) lastError = new Error(detail);
    }
    throw new Error(
        `Could not remove disposable browser directory ${resolved}: ${lastError?.message || 'unknown cleanup failure'}`
    );
}

async function runWithBrowser(candidate, manifest, stageDir, opts) {
    const browserProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-chromium-profile-'));
    const devToolsPort = await reserveLoopbackPort();
    const args = chromiumArgs(browserProfile, stageDir, opts, devToolsPort);
    const proc = spawn(candidate.path, args, {
        cwd: REPO_ROOT,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
    });

    let stderr = '';
    proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
    });

    let client = null;
    try {
        await waitForDevTools(devToolsPort, opts.timeoutMs);
        const backgroundTarget = await waitForBackgroundTarget(devToolsPort, opts.timeoutMs);
        const extensionId = extensionIdFromTarget(backgroundTarget);
        const webAccessibleResources = await probeDynamicWebAccessibleResources(
            backgroundTarget,
            extensionId
        );
        const popup = await openPopupFromToolbar(
            backgroundTarget,
            devToolsPort,
            extensionId,
            opts.timeoutMs
        );
        client = popup.client;
        await sleep(1000);

        const seedResult = await seedPopupSettings(client);
        if (seedResult.lastError) throw new Error(seedResult.lastError);
        await evaluate(client, 'location.reload(); true');
        await sleep(500);
        const promptState = await waitForPromptReady(client, opts.timeoutMs);
        const expectedOptionalOrigins = sorted(manifest.optional_host_permissions || []);
        validatePromptReady(promptState, expectedOptionalOrigins, popup.popupUrl);

        let denialState = null;
        let grantState = null;
        let revokeResult = null;
        let revokeState = null;
        if (opts.expectDeny) {
            await clickGrantButton(client);
            denialState = await waitForGrantDenial(client, expectedOptionalOrigins, opts.grantTimeoutMs);
            validateGrantDenied(denialState, expectedOptionalOrigins);
        } else if (opts.attemptGrant) {
            await clickGrantButton(client);
            grantState = await waitForGrantCompletion(client, expectedOptionalOrigins, opts.grantTimeoutMs);
            validateGrantCompleted(grantState, expectedOptionalOrigins);

            if (opts.revokeAfterGrant) {
                revokeResult = await removeOptionalHostOrigins(client, expectedOptionalOrigins);
                if (revokeResult.lastError) {
                    throw new Error(`Optional-host revoke failed: ${revokeResult.lastError}`);
                }
                if (!revokeResult.removed) {
                    throw new Error('Optional-host revoke failed: chrome.permissions.remove returned false.');
                }
                revokeState = await waitForRevokedState(client, expectedOptionalOrigins, opts.grantTimeoutMs);
                validateRevokedState(revokeState, expectedOptionalOrigins);
            }
        }

        return {
            browser: candidate.label,
            browserPath: candidate.path,
            denialState,
            extensionId,
            expectedOptionalOrigins,
            grantState,
            promptState,
            revokeResult,
            revokeState,
            stageDir,
            stderr,
            webAccessibleResources,
        };
    } catch (error) {
        if (!opts.headed && /chrome\.action\.openPopup is unavailable/i.test(error.message || '')) {
            error.code = 'ACTION_POPUP_HEADLESS_UNAVAILABLE';
        }
        if (
            hasLoadExtensionPolicyBlock(stderr)
            || (isGoogleChromeCandidate(candidate)
                && /Timed out waiting for staged extension background\.js target/i.test(error.message || ''))
        ) {
            error.code = 'LOAD_EXTENSION_BLOCKED';
        }
        error.stderr = stderr;
        throw error;
    } finally {
        await shutdownChromiumProcess(proc, client);
        if (client) client.close();
        await removeDirWithRetries(browserProfile);
    }
}

async function runChromiumOptionalHostSmoke(opts) {
    const candidates = browserCandidates(opts.browser);
    if (!candidates.length) {
        throw new Error('No Chromium-family browser found. Pass --browser <chrome-or-edge-path>.');
    }

    const stageRoot = opts.stageRoot || fs.mkdtempSync(path.join(os.tmpdir(), 'astra-chromium-optional-hosts-'));
    fs.mkdirSync(stageRoot, { recursive: true });
    const { manifest, stageDir } = createChromiumStage(stageRoot);

    const blocked = [];
    try {
        let lastError = null;
        for (const candidate of candidates) {
            try {
                const result = await runWithBrowser(candidate, manifest, stageDir, opts);
                result.blockedBrowsers = blocked;
                return result;
            } catch (error) {
                lastError = error;
                if (error.code === 'LOAD_EXTENSION_BLOCKED') {
                    blocked.push(candidate);
                    continue;
                }
                if (error.code === 'ACTION_POPUP_HEADLESS_UNAVAILABLE') {
                    const verificationCommand = buildIsolatedHeadedCommand(opts, candidate.path);
                    error.verificationCommand = verificationCommand;
                    error.message = `${error.message} Headless smoke stopped without opening a visible browser. To verify the real toolbar action on a dedicated isolated desktop, rerun explicitly: ${verificationCommand}`;
                }
                throw error;
            }
        }
        const blockedLabels = blocked.map((candidate) => candidate.label).join(', ');
        throw lastError || new Error(`All browser candidates rejected --load-extension: ${blockedLabels}`);
    } finally {
        if (!opts.keepStage && fs.existsSync(stageRoot)) {
            await removeDirWithRetries(stageRoot);
        }
    }
}

async function main(argv = process.argv.slice(2)) {
    const opts = parseArgs(argv);
    const result = await runChromiumOptionalHostSmoke(opts);
    for (const blocked of result.blockedBrowsers || []) {
        console.log(`[smoke-chromium-optional-hosts] ${blocked.label}: --load-extension blocked by local Chrome policy; tried next browser`);
    }
    console.log(`[smoke-chromium-optional-hosts] ${result.browser}: loaded store-safe MV3 ${result.extensionId}`);
    console.log(
        `[smoke-chromium-optional-hosts] page assets and runtime modules loaded from dynamic host `
        + `${result.webAccessibleResources.dynamicHost}`
    );
    console.log(`[smoke-chromium-optional-hosts] optional hosts before grant: ${result.expectedOptionalOrigins.length} missing`);
    console.log(`[smoke-chromium-optional-hosts] banner: ${result.promptState.bannerText}`);
    if (opts.expectDeny) {
        console.log('[smoke-chromium-optional-hosts] optional host denial confirmed; missing origins stayed visible');
    } else if (opts.attemptGrant) {
        console.log('[smoke-chromium-optional-hosts] optional host grant completed');
        if (opts.revokeAfterGrant) {
            console.log('[smoke-chromium-optional-hosts] optional host revoke completed; Grant access banner returned');
        }
    } else {
        console.log('[smoke-chromium-optional-hosts] grant not attempted; use --headed --attempt-grant for acceptance, --headed --expect-deny for denial, or --headed --attempt-grant --revoke-after-grant for revocation');
    }
}

if (require.main === module) {
    main().catch((err) => {
        console.error('[smoke-chromium-optional-hosts]', err.message || err);
        process.exit(1);
    });
}

module.exports = {
    POPUP_BOOT_SETTINGS,
    DYNAMIC_PAGE_RESOURCES,
    PAGE_ACCESSIBLE_RESOURCES,
    DYNAMIC_RUNTIME_RESOURCES,
    browserCandidates,
    buildIsolatedHeadedCommand,
    chromiumArgs,
    connectCdp,
    createChromiumStage,
    evaluate,
    extensionIdFromTarget,
    fetchJsonFromDevTools,
    hasLoadExtensionPolicyBlock,
    killProcessTree,
    missingValues,
    parseArgs,
    probeDynamicWebAccessibleResources,
    removeDirWithRetries,
    reserveLoopbackPort,
    shouldStageEntry,
    shutdownChromiumProcess,
    sleep,
    validateGrantCompleted,
    validateGrantDenied,
    validateDynamicWebAccessibleResourceManifest,
    validateDynamicWebAccessibleResourceResults,
    validatePromptReady,
    validateRevokedState,
    waitForBackgroundTarget,
    waitForDevTools,
};
