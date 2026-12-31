#!/usr/bin/env node
'use strict';

// Installs the shipped split userscript through real, signed Firefox builds of
// Tampermonkey and Violentmonkey in disposable profiles, or with
// --browser chromium through the Chrome Web Store build of Tampermonkey, its
// "Allow User Scripts" switch turned on. The local fixture is
// intentionally served over loopback: only @match/@require/@resource/update
// metadata is rewritten for isolation; the executable userscript and its
// libraries remain the repository artifacts. The smoke proves document-start shell suppression,
// SPA-style reinsertion suppression, and the deliberately narrower contract:
// an ordinary parser request still reaches the server because a userscript
// cannot promise browser-level pre-request interception.

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const {
    captureScreenshot,
    evaluateJson,
    reserveLoopbackPort,
    sleep,
    startFirefoxSession,
    waitForContext,
    waitForJson
} = require('./firefox-webdriver');
const {
    browserCandidates,
    connectCdp,
    evaluate,
    fetchJsonFromDevTools,
    hasLoadExtensionPolicyBlock,
    killProcessTree,
    removeDirWithRetries,
    shutdownChromiumProcess,
    waitForDevTools
} = require('./smoke-chromium-optional-hosts');
const { companionFenceArgs, proveChromiumCompanionFence, proveFirefoxCompanionFence } = require('./companion-fence');
const { unpackCrx } = require('./crx-archive');
const {
    AD_SELECTORS,
    resolveFirefoxExecutable
} = (() => {
    const firefoxSmoke = require('./smoke-firefox-webext');
    const chromiumSmoke = require('./smoke-zero-ads-live');
    return {
        AD_SELECTORS: chromiumSmoke.AD_SELECTORS,
        resolveFirefoxExecutable: firefoxSmoke.resolveFirefoxExecutable
    };
})();

const REPO_ROOT = path.join(__dirname, '..');
const FIXTURES_PATH = path.join(__dirname, 'userscript-manager-fixtures.json');
const USERSCRIPT_PATH = path.join(REPO_ROOT, 'YTKit.user.js');
const { INTEGRITY_FRAGMENT_RE, LIBRARIES, integrityFragment, stripIntegrity } = require('../sync-userscript');
const LIBRARY_FILES = LIBRARIES.map((library) => library.file);
// The tamper lane serves this library with one comment line appended, which
// is still valid JavaScript, so only an SRI check can stop it.
const TAMPERED_LIBRARY = 'YTKit-app.user.js';
const TAMPER_SUFFIX = Buffer.from('\n// tampered by the manager smoke\n');
const TAMPER_RUN_WAIT_MS = 15000;
const OUT_DIR = path.join(REPO_ROOT, 'build', 'userscript-manager-smoke');
const CONTRACT = 'document-start-shells-only';
const MAX_MANAGER_BYTES = 4 * 1024 * 1024;
const TRANSPARENT_GIF = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
    'base64'
);
// A signed-in masthead's avatar, minus the account: every other live smoke
// runs signed out, where YouTube shows "Sign in" instead (#51).
const AVATAR_SRC = `data:image/gif;base64,${TRANSPARENT_GIF.toString('base64')}`;
const BROWSERS = Object.freeze(['firefox', 'chromium']);
// Google's update service answers a CRX request with a redirect to one of
// its download hosts, and only ever for the newest build.
const CRX_UPDATE_HOST = 'clients2.google.com';
const CRX_DOWNLOAD_HOST_RE = /^(?:clients2\.googleusercontent\.com|(?:[a-z0-9-]+\.)+gvt1\.com)$/;
// Chrome 138+ puts this switch on the manager's details page.
const USER_SCRIPTS_SWITCH = "document.querySelector('extensions-manager')?.shadowRoot"
    + "?.querySelector('extensions-detail-view')?.shadowRoot?.querySelector('#allow-user-scripts')";

function parseArgs(argv) {
    const options = {
        browser: 'firefox',
        chromium: '',
        firefox: '',
        geckodriver: '',
        headed: false,
        keepDownloads: false,
        managers: [],
        // webExtension.install took 0.4 to 23 s in quiet runs and passed 60 s
        // once on a fully loaded machine (2026-12-18).
        timeoutMs: 120000
    };
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        const next = () => {
            const value = argv[index + 1];
            if (!value) throw new Error(`${arg} requires a value`);
            index += 1;
            return value;
        };
        if (arg === '--browser') options.browser = next();
        else if (arg === '--chromium') options.chromium = path.resolve(next());
        else if (arg === '--firefox') options.firefox = next();
        else if (arg === '--geckodriver') options.geckodriver = next();
        else if (arg === '--headed') options.headed = true;
        else if (arg === '--keep-downloads') options.keepDownloads = true;
        else if (arg === '--manager') options.managers.push(next());
        else if (arg === '--timeout-ms') options.timeoutMs = Number(next());
        else throw new Error(`Unknown argument: ${arg}`);
    }
    if (!Number.isFinite(options.timeoutMs) || options.timeoutMs < 10000) {
        throw new Error('--timeout-ms must be at least 10000');
    }
    if (!BROWSERS.includes(options.browser)) {
        throw new Error(`--browser must be one of: ${BROWSERS.join(', ')}`);
    }
    return options;
}

function assertManagerPin(manager, label) {
    if (!/^\d+(?:\.\d+){1,3}$/.test(manager.version || '')) {
        throw new Error(`${label} has an invalid version pin`);
    }
    if (!/^[a-f0-9]{64}$/.test(manager.sha256 || '')) {
        throw new Error(`${label} has an invalid SHA-256 pin`);
    }
    if (!Number.isInteger(manager.size) || manager.size <= 0 || manager.size > MAX_MANAGER_BYTES) {
        throw new Error(`${label} has an invalid package size pin`);
    }
    if (!manager.extensionId || !manager.installUrlPattern || !manager.installButton) {
        throw new Error(`${label} is missing install automation metadata`);
    }
    if (typeof manager.enforcesSri !== 'boolean') {
        throw new Error(`${label} must say whether it enforces @require SRI hashes (enforcesSri)`);
    }
}

// managers: the signed Firefox builds from AMO. chromiumManagers: the Chrome
// Web Store build, fetched through Google's update service for its own id.
function readManagerFixtures(filePath = FIXTURES_PATH) {
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (payload?.schemaVersion !== 2 || !/^\d{4}-\d{2}-\d{2}$/.test(payload.verifiedAt || '')) {
        throw new Error('userscript-manager-fixtures.json has an unsupported schema or invalid verifiedAt date');
    }
    if (!Array.isArray(payload.managers) || payload.managers.length !== 2) {
        throw new Error('userscript-manager-fixtures.json must pin exactly Tampermonkey and Violentmonkey');
    }
    const seen = new Set();
    for (const manager of payload.managers) {
        if (!/^(?:tampermonkey|violentmonkey)$/.test(manager.id || '') || seen.has(manager.id)) {
            throw new Error(`Invalid or duplicate userscript manager id: ${manager.id}`);
        }
        seen.add(manager.id);
        const url = new URL(manager.downloadUrl);
        if (url.protocol !== 'https:' || url.hostname !== 'addons.mozilla.org' || !url.pathname.endsWith('.xpi')) {
            throw new Error(`${manager.id} must use an HTTPS addons.mozilla.org XPI URL`);
        }
        assertManagerPin(manager, manager.id);
    }
    // Stable, plus its beta while a new install method is on the way to
    // stable (5.6's inline install), so the smoke finds out first.
    const chromiumIds = Array.isArray(payload.chromiumManagers) ? payload.chromiumManagers.map((manager) => manager?.id) : [];
    if (!chromiumIds.includes('tampermonkey') || new Set(chromiumIds).size !== chromiumIds.length
        || chromiumIds.some((id) => !/^tampermonkey(?:-beta)?$/.test(id || ''))) {
        throw new Error('userscript-manager-fixtures.json must pin exactly Tampermonkey for Chromium, and at most its beta beside it');
    }
    for (const manager of payload.chromiumManagers) {
        const label = `${manager.id} (Chromium)`;
        if (!/^[a-p]{32}$/.test(manager.extensionId || '')) {
            throw new Error(`${label} needs its 32-letter Chrome Web Store extension id`);
        }
        const url = new URL(manager.downloadUrl);
        const request = new URLSearchParams(url.searchParams.get('x') || '');
        if (url.protocol !== 'https:' || url.hostname !== CRX_UPDATE_HOST || url.pathname !== '/service/update2/crx'
            || url.searchParams.get('response') !== 'redirect' || request.get('id') !== manager.extensionId) {
            throw new Error(`${label} must use the https://${CRX_UPDATE_HOST}/service/update2/crx redirect for its own id`);
        }
        assertManagerPin(manager, label);
    }
    return payload;
}

function selectManagers(payload, requested, browser = 'firefox') {
    const pinned = browser === 'chromium' ? payload.chromiumManagers : payload.managers;
    if (!requested.length) return pinned;
    const unique = [...new Set(requested)];
    const selected = unique.map((id) => pinned.find((manager) => manager.id === id));
    const missing = unique.filter((id, index) => !selected[index]);
    if (missing.length) throw new Error(`Unknown manager(s) for ${browser}: ${missing.join(', ')}`);
    return selected;
}

function sha256(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
}

function isCrxPin(manager) {
    return new URL(manager.downloadUrl).hostname === CRX_UPDATE_HOST;
}

// AMO serves the XPI itself, so any redirect is an error. Google's update
// service always redirects; the one hop has to stay on its download hosts.
async function fetchManagerPackage(manager, signal) {
    if (!isCrxPin(manager)) {
        return fetch(manager.downloadUrl, {
            redirect: 'error',
            signal,
            headers: { Accept: 'application/x-xpinstall, application/zip' }
        });
    }
    const hop = await fetch(manager.downloadUrl, { redirect: 'manual', signal });
    await hop.body?.cancel();
    const location = hop.headers.get('location');
    if (hop.status < 300 || hop.status > 399 || !location) {
        throw new Error(`${manager.name} update service returned HTTP ${hop.status} without a download redirect`);
    }
    const target = new URL(location, manager.downloadUrl);
    if (target.protocol !== 'https:' || !CRX_DOWNLOAD_HOST_RE.test(target.hostname)) {
        throw new Error(`${manager.name} update service redirected off Google's download hosts, to ${target.origin}`);
    }
    return fetch(target, { redirect: 'error', signal, headers: { Accept: 'application/x-chrome-extension' } });
}

async function downloadManager(manager, downloadDir, timeoutMs) {
    const kind = isCrxPin(manager) ? 'CRX' : 'XPI';
    // The update service only serves the newest build, so a CRX drift means
    // Tampermonkey shipped a release and the pin needs a refresh.
    const repin = kind === 'CRX' ? '; the Chrome Web Store moved on, so re-pin version, sha256 and size' : '';
    const response = await fetchManagerPackage(manager, AbortSignal.timeout(Math.min(timeoutMs, 30000)));
    if (!response.ok) throw new Error(`${manager.name} download returned HTTP ${response.status}`);
    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength !== manager.size) {
        throw new Error(`${manager.name} ${kind} size header drifted: expected ${manager.size}, got ${contentLength}${repin}`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length !== manager.size) {
        throw new Error(`${manager.name} ${kind} size drifted: expected ${manager.size}, got ${buffer.length}${repin}`);
    }
    const actualHash = sha256(buffer);
    if (actualHash !== manager.sha256) {
        throw new Error(`${manager.name} ${kind} SHA-256 drifted: expected ${manager.sha256}, got ${actualHash}${repin}`);
    }
    const filePath = path.join(downloadDir, `${manager.id}-${manager.version}.${kind.toLowerCase()}`);
    fs.writeFileSync(filePath, buffer);
    return filePath;
}

// The libraries and locale resources are pinned to a release commit on
// jsDelivr, and an unreleased version has none yet, so every one of them is
// served from the fixture server instead. The bytes are still the repository
// artifacts.
function buildIsolatedUserscript(port) {
    const source = fs.readFileSync(USERSCRIPT_PATH, 'utf8');
    const origin = `http://127.0.0.1:${port}`;
    const localMatch = `// @match        ${origin}/*`;
    const result = source
        .replace(/^\/\/ @match\s/m, `${localMatch}\n$&`)
        // Each #sha256= pin is re-taken from the tree this server sends: the
        // shipped pins name the last tag's bytes (check-userscript-drift
        // checks those), and this lane tests the managers' check itself.
        .replace(/^(\/\/ @require\s+)\S+\/(YTKit-[a-z]+\.user\.js)#sha256=[a-f0-9]{64}$/gm,
            (_, prefix, file) => `${prefix}${origin}/${file}${integrityFragment(fs.readFileSync(path.join(REPO_ROOT, file)))}`)
        .replace(/^(\/\/ @resource\s+\S+\s+)\S+\/(extension\/_locales\/[A-Za-z_]+\/messages\.json)#sha256=[a-f0-9]{64}$/gm,
            (_, prefix, file) => `${prefix}${origin}/${file}${integrityFragment(fs.readFileSync(path.join(REPO_ROOT, file)))}`)
        .replace(/^\/\/ @updateURL.*\r?\n/m, '')
        .replace(/^\/\/ @downloadURL.*\r?\n/m, '');
    const requires = [...result.matchAll(/^\/\/ @require\s+(\S+)$/gm)].map((match) => match[1]);
    const resources = [...result.matchAll(/^\/\/ @resource\s+\S+\s+(\S+)$/gm)].map((match) => match[1]);
    if (!result.includes(localMatch)
        || LIBRARY_FILES.some((file) => !requires.map(stripIntegrity).includes(`${origin}/${file}`))
        || requires.length !== LIBRARY_FILES.length
        || requires.some((url) => !INTEGRITY_FRAGMENT_RE.test(url))
        || resources.some((url) => !url.startsWith(`${origin}/`) || !INTEGRITY_FRAGMENT_RE.test(url))) {
        throw new Error('Could not isolate userscript @match/@require/@resource metadata for the manager smoke');
    }
    if (!result.includes(`'${CONTRACT}'`)) {
        throw new Error('Shipped userscript is missing the explicit shell-only ad contract marker');
    }
    return result;
}

function fixtureHtml(token) {
    const adSelectors = JSON.stringify(AD_SELECTORS);
    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Astra Deck userscript manager smoke</title>
  <script>
    window.__astraManagerTimeline = {
      parserStartedAt: performance.now(),
      contractAtParserStart: document.documentElement.getAttribute('data-ytkit-userscript-ad-contract') || ''
    };
    const recordContract = () => {
      const value = document.documentElement.getAttribute('data-ytkit-userscript-ad-contract') || '';
      if (value && !window.__astraManagerTimeline.contractObservedAt) {
        window.__astraManagerTimeline.contractObservedAt = performance.now();
        window.__astraManagerTimeline.contract = value;
      }
    };
    recordContract();
    new MutationObserver(recordContract).observe(document.documentElement, { attributes: true });
    document.addEventListener('DOMContentLoaded', () => {
      window.__astraManagerTimeline.domContentLoadedAt = performance.now();
      window.__astraManagerTimeline.contractAtDomContentLoaded =
        document.documentElement.getAttribute('data-ytkit-userscript-ad-contract') || '';
      const reinserted = document.createElement('div');
      reinserted.id = 'player-ads';
      reinserted.textContent = 'SPA-reinserted ad shell';
      reinserted.style.cssText = 'display:block;width:320px;height:100px;min-height:100px';
      document.body.append(reinserted);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const style = getComputedStyle(reinserted);
        const rect = reinserted.getBoundingClientRect();
        window.__astraManagerTimeline.reinserted = {
          display: style.display,
          visibility: style.visibility,
          width: rect.width,
          height: rect.height
        };
        document.documentElement.setAttribute('data-astra-manager-fixture-ready', '1');
      }));
    }, { once: true });
  </script>
</head>
<body>
  <header id="masthead"><input id="search" aria-label="Search">
    <ytd-topbar-menu-button-renderer class="style-scope ytd-masthead"><button id="avatar-btn" aria-label="Account menu"><yt-img-shadow class="style-scope ytd-topbar-menu-button-renderer no-transition" loaded><img id="img" class="style-scope yt-img-shadow" alt="Avatar image" width="32" height="32" src="${AVATAR_SRC}"></yt-img-shadow></button></ytd-topbar-menu-button-renderer>
  </header>
  <main>
    <ytd-video-owner-renderer><yt-img-shadow class="style-scope ytd-video-owner-renderer"><img id="channel-avatar" class="style-scope yt-img-shadow" alt="" width="40" height="40" src="${AVATAR_SRC}"></yt-img-shadow></ytd-video-owner-renderer>
    <div id="masthead-ad" style="display:block;width:320px;height:100px;min-height:100px">Initial ad shell</div>
    <img id="pre-request-probe" src="/pre-request-probe.gif?token=${encodeURIComponent(token)}" alt="">
    <div id="movie_player"><video></video></div>
  </main>
  <script>
    window.__astraManagerTimeline.initialParserShell = (() => {
      const node = document.querySelector('#masthead-ad');
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return { display: style.display, visibility: style.visibility, width: rect.width, height: rect.height };
    })();
    window.__astraManagerTimeline.knownSelectors = ${adSelectors};
  </script>
</body>
</html>`;
}

async function startFixtureServer({ tamper = '' } = {}) {
    const port = await reserveLoopbackPort();
    const requests = [];
    const userscript = buildIsolatedUserscript(port);
    const libraries = new Map(LIBRARY_FILES.map((file) => {
        const bytes = fs.readFileSync(path.join(REPO_ROOT, file));
        return [`/${file}`, file === tamper ? Buffer.concat([bytes, TAMPER_SUFFIX]) : bytes];
    }));
    const server = http.createServer((request, response) => {
        const receivedAt = Date.now();
        requests.push({ method: request.method, receivedAt, url: request.url || '' });
        const url = new URL(request.url || '/', `http://127.0.0.1:${port}`);
        if (url.pathname === '/YTKit-smoke.user.js') {
            response.writeHead(200, {
                'Cache-Control': 'no-store',
                'Content-Type': 'text/javascript; charset=utf-8'
            });
            response.end(userscript);
            return;
        }
        if (libraries.has(url.pathname)) {
            response.writeHead(200, {
                'Cache-Control': 'no-store',
                'Content-Type': 'text/javascript; charset=utf-8'
            });
            response.end(libraries.get(url.pathname));
            return;
        }
        const locale = /^\/extension\/_locales\/([A-Za-z_]+)\/messages\.json$/.exec(url.pathname);
        if (locale && fs.existsSync(path.join(REPO_ROOT, 'extension', '_locales', locale[1], 'messages.json'))) {
            response.writeHead(200, {
                'Cache-Control': 'no-store',
                'Content-Type': 'application/json; charset=utf-8'
            });
            response.end(fs.readFileSync(path.join(REPO_ROOT, 'extension', '_locales', locale[1], 'messages.json')));
            return;
        }
        if (url.pathname === '/fixture') {
            response.writeHead(200, {
                'Cache-Control': 'no-store',
                'Content-Type': 'text/html; charset=utf-8'
            });
            response.end(fixtureHtml(url.searchParams.get('token') || 'missing'));
            return;
        }
        if (url.pathname === '/pre-request-probe.gif') {
            response.writeHead(200, {
                'Cache-Control': 'no-store',
                'Content-Length': String(TRANSPARENT_GIF.length),
                'Content-Type': 'image/gif'
            });
            response.end(TRANSPARENT_GIF);
            return;
        }
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
    });
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
    });
    return {
        baseUrl: `http://127.0.0.1:${port}`,
        requests,
        close: () => new Promise((resolve) => server.close(() => resolve()))
    };
}

function installPageExpression(manager) {
    return `(() => {
            const button = document.querySelector(${JSON.stringify(manager.installButton)});
            const bodyText = document.body?.innerText || '';
            return {
                button: Boolean(button),
                disabled: Boolean(button?.disabled),
                nameVisible: /YTKit v\\d+\\.\\d+\\.\\d+/.test(bodyText),
                runAtDocumentStart: /@run-at\\s+document-start/.test(bodyText),
                text: bodyText.slice(0, 2000),
                title: document.title
            };
        })()`;
}

function isInstallPageReady(value) {
    return Boolean(value?.button && !value.disabled && value?.nameVisible && value?.runAtDocumentStart);
}

function clickInstallExpression(manager) {
    return `(() => {
            const button = document.querySelector(${JSON.stringify(manager.installButton)});
            if (!button) return false;
            button.click();
            return true;
        })()`;
}

async function installUserscript(client, baseContext, manager, baseUrl, timeoutMs) {
    await client.command('browsingContext.navigate', {
        context: baseContext,
        url: `${baseUrl}/YTKit-smoke.user.js`,
        // Managers intercept the userscript response and open their own
        // confirmation context. Waiting for the source document to reach
        // interactive can therefore hang on Tampermonkey even though the
        // install page is already being created.
        wait: 'none'
    }).catch((error) => {
        // Violentmonkey aborts the source navigation while it opens a separate
        // confirmation tab. That expected NS_ERROR_ABORT must not hide other
        // navigation failures.
        if (!/NS_ERROR_ABORT/.test(error.message)) throw error;
    });
    const installContext = await waitForContext(
        client,
        ({ url }) => String(url).includes(manager.installUrlPattern),
        { timeoutMs, label: `${manager.name} install page` }
    );
    const installPage = await waitForJson(
        client,
        installContext.context,
        installPageExpression(manager),
        isInstallPageReady,
        { timeoutMs, label: `${manager.name} install confirmation` }
    );
    if (!installPage.runAtDocumentStart) {
        throw new Error(`${manager.name} install page did not expose @run-at document-start`);
    }
    const clicked = await evaluateJson(client, installContext.context, clickInstallExpression(manager));
    if (!clicked) throw new Error(`${manager.name} install confirmation button disappeared`);

    if (manager.installedText) {
        await waitForJson(
            client,
            installContext.context,
            `(() => ({
                installed: (document.body?.innerText || '').includes(${JSON.stringify(manager.installedText)}),
                buttonDisabled: Boolean(document.querySelector('#confirm')?.disabled)
            }))()`,
            (value) => value?.installed && value?.buttonDisabled,
            { timeoutMs, label: `${manager.name} installed confirmation` }
        );
    } else {
        // Tampermonkey closes or retires its ask page after confirmation.
        // Either outcome is stable; the runtime fixture below is the
        // authoritative proof that installation persisted in the profile.
        await sleep(750);
    }
    return { installContext: installContext.context, installPageTitle: installPage.title };
}

function managerFixtureExpression() {
    return `(() => {
        const snapshot = (selector) => {
            const node = document.querySelector(selector);
            if (!node) return null;
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return { display: style.display, visibility: style.visibility, opacity: style.opacity,
                width: rect.width, height: rect.height, loaded: node.complete === true && node.naturalWidth > 0 };
        };
        // New installs start on YouTube's own look (restoreNativeYouTubeUi on), so
        // the default avatar hide is off. Snapshot that default first, then drop
        // the class the way opting into the Astra look does, so the hide rule and
        // the signed-in account exemption are still exercised.
        const root = document.documentElement;
        const nativeUi = root.classList.contains('ytkit-restore-native-ui');
        const channelAvatarNative = snapshot('#channel-avatar');
        root.classList.remove('ytkit-restore-native-ui');
        return {
            nativeUi,
            channelAvatarNative,
            contract: document.documentElement.getAttribute('data-ytkit-userscript-ad-contract') || '',
            ready: document.documentElement.getAttribute('data-astra-manager-fixture-ready') === '1',
            initial: snapshot('#masthead-ad'),
            reinserted: snapshot('#player-ads'),
            accountAvatar: snapshot('#avatar-btn img'),
            channelAvatar: snapshot('#channel-avatar'),
            timeline: window.__astraManagerTimeline || null,
            masthead: Boolean(document.querySelector('#masthead')),
            search: Boolean(document.querySelector('#search')),
            player: Boolean(document.querySelector('#movie_player')),
            video: Boolean(document.querySelector('video'))
        };
    })()`;
}

function assertManagerFixture(manager, state, parserRequestObserved) {
    const failures = [];
    if (state.contract !== CONTRACT) failures.push(`contract marker is ${JSON.stringify(state.contract)}`);
    if (!state.ready) failures.push('fixture never reached its post-DOMContentLoaded reinsertion check');
    if (!state.initial || state.initial.display !== 'none' || state.initial.height !== 0) {
        failures.push(`initial ad shell was not collapsed: ${JSON.stringify(state.initial)}`);
    }
    if (!state.reinserted || state.reinserted.display !== 'none' || state.reinserted.height !== 0) {
        failures.push(`SPA-reinserted ad shell was not collapsed: ${JSON.stringify(state.reinserted)}`);
    }
    if (state.timeline?.contract !== CONTRACT || !Number.isFinite(state.timeline?.contractObservedAt)) {
        failures.push('shell-only contract timing was not observed by the fixture');
    }
    const account = state.accountAvatar;
    if (!account?.loaded || account.display === 'none' || account.visibility !== 'visible'
        || !(account.width > 0 && account.height > 0) || !(Number(account.opacity) > 0)) {
        failures.push(`signed-in account avatar is not visible: ${JSON.stringify(account)}`);
    }
    // The default is YouTube's own look: native UI on, channel avatar left alone.
    if (!state.nativeUi || !state.channelAvatarNative || state.channelAvatarNative.display === 'none') {
        failures.push(`new-install native-UI default did not leave the channel avatar visible: ${JSON.stringify({ nativeUi: state.nativeUi, avatar: state.channelAvatarNative })}`);
    }
    // Without the avatar hide in force (native UI off), a visible account avatar proves nothing.
    if (!state.channelAvatar || state.channelAvatar.display !== 'none') {
        failures.push(`channel avatar hide did not apply with native UI off: ${JSON.stringify(state.channelAvatar)}`);
    }
    if (!state.masthead || !state.search || !state.player || !state.video) {
        failures.push('fixture masthead/search/player workflow was damaged');
    }
    if (!parserRequestObserved) {
        failures.push('parser request did not reach the fixture server, so the pre-request limitation was not proven');
    }
    if (failures.length) throw new Error(`${manager.name}: ${failures.join('; ')}`);
}

// The userscript's MediaDL code reaches the companion through the manager's
// GM_xmlhttpRequest, which leaves from this Firefox profile. The profile
// carries the fence prefs (firefox-webdriver.js); this proves them from inside
// Firefox before the manager or the userscript is installed.
async function proveFenceBeforeInstall(client, prove) {
    const tree = await client.command('browsingContext.getTree', {});
    const context = tree.contexts?.[0]?.context;
    if (!context) throw new Error('Firefox session has no top-level context for the companion fence check');
    return prove(client, context);
}

async function runManager(manager, options, firefox, xpiPath, dependencies = {}) {
    const openFixture = dependencies.startFixtureServer || startFixtureServer;
    const openFirefox = dependencies.startFirefoxSession || startFirefoxSession;
    const proveFence = dependencies.proveCompanionFence || proveFirefoxCompanionFence;
    const fixture = await openFixture();
    const token = `${manager.id}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    let session = null;
    try {
        session = await openFirefox({
            cwd: REPO_ROOT,
            firefox,
            geckodriver: options.geckodriver,
            headed: options.headed,
            systemAccess: true,
            commandTimeoutMs: options.timeoutMs,
            startupTimeoutMs: Math.min(options.timeoutMs, 30000)
        });
        const { client } = session;
        const companionFence = await proveFenceBeforeInstall(client, proveFence);
        const installed = await client.command('webExtension.install', {
            extensionData: { type: 'archivePath', path: xpiPath.split(path.sep).join('/') }
        });
        if (installed.extension !== manager.extensionId) {
            throw new Error(`${manager.name} installed unexpected extension id: ${installed.extension}`);
        }
        const tree = await client.command('browsingContext.getTree', {});
        const baseContext = tree.contexts?.[0]?.context;
        if (!baseContext) throw new Error(`${manager.name} Firefox session has no top-level context`);
        await client.command('browsingContext.setViewport', {
            context: baseContext,
            viewport: { width: 1440, height: 900 },
            devicePixelRatio: 1
        });
        const install = await installUserscript(
            client,
            baseContext,
            manager,
            fixture.baseUrl,
            options.timeoutMs
        );
        // The first post-install navigation lets the manager persist/cache the
        // @require graph. Measure document-start timing on the following cold
        // document so a one-time install compilation does not masquerade as
        // the manager's steady-state injection contract.
        await client.command('browsingContext.navigate', {
            context: baseContext,
            url: `${fixture.baseUrl}/fixture?token=${manager.id}-warmup-${Date.now()}`,
            wait: 'complete'
        });
        await waitForJson(
            client,
            baseContext,
            managerFixtureExpression(),
            (value) => value?.ready && value?.contract === CONTRACT,
            { timeoutMs: options.timeoutMs, label: `${manager.name} post-install userscript warmup` }
        );
        await client.command('browsingContext.navigate', {
            context: baseContext,
            url: `${fixture.baseUrl}/fixture?token=${encodeURIComponent(token)}`,
            wait: 'complete'
        });
        const state = await waitForJson(
            client,
            baseContext,
            managerFixtureExpression(),
            (value) => value?.ready && value?.contract === CONTRACT && value?.timeline?.reinserted,
            { timeoutMs: options.timeoutMs, label: `${manager.name} userscript runtime fixture` }
        );
        const parserRequest = fixture.requests.find(({ url }) =>
            url.startsWith('/pre-request-probe.gif') && url.includes(encodeURIComponent(token))
        );
        assertManagerFixture(manager, state, Boolean(parserRequest));
        const managerDir = path.join(OUT_DIR, manager.id);
        await captureScreenshot(client, baseContext, path.join(managerDir, 'fixture-1440x900.png'));

        const result = {
            browser: 'Firefox',
            browserVersion: session.browserVersion,
            companionFence,
            contract: CONTRACT,
            desktopOnly: true,
            extensionId: installed.extension,
            generatedAt: new Date().toISOString(),
            installPageTitle: install.installPageTitle,
            manager: manager.name,
            managerId: manager.id,
            managerVersion: manager.version,
            parserRequestObserved: true,
            parserRequestReceivedAt: parserRequest.receivedAt,
            runAtDocumentStart: true,
            sha256: manager.sha256,
            shellSuppression: {
                initial: state.initial,
                reinserted: state.reinserted
            },
            timeline: state.timeline
        };
        fs.mkdirSync(managerDir, { recursive: true });
        fs.writeFileSync(path.join(managerDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
        return result;
    } catch (error) {
        const logs = session?.logs().trim() || '';
        if (logs) error.message += `\n${logs.slice(-4000)}`;
        throw error;
    } finally {
        if (session) await session.close();
        await fixture.close();
    }
}

function judgeTamperLane(manager, fixture, ran, installError) {
    if (!fixture.requests.some(({ url }) => url.startsWith(`/${TAMPERED_LIBRARY}`))) {
        throw new Error(`${manager.name} never fetched the tampered ${TAMPERED_LIBRARY}, so the lane proves nothing`
            + (installError ? ` (install: ${installError.message.split('\n')[0]})` : ''));
    }
    if (manager.enforcesSri && ran) {
        throw new Error(`${manager.name} ran the userscript with a tampered ${TAMPERED_LIBRARY} despite its #sha256= pin`);
    }
    if (!manager.enforcesSri && !ran) {
        throw new Error(`${manager.name} refused a tampered ${TAMPERED_LIBRARY}: it enforces SRI now, so set enforcesSri`);
    }
    return { enforced: manager.enforcesSri, refusedAt: ran ? '' : (installError ? 'install' : 'page load') };
}

// The #sha256= pins, the other way round: a fresh profile, the same install,
// and TAMPERED_LIBRARY served with a byte change. A manager that enforces SRI
// must not run the script, whether it refuses at install or at page load. One
// that doesn't (Violentmonkey, its issue #1558) must still run it, so the
// smoke notices the day that changes and enforcesSri gets flipped.
async function runTamperedManager(manager, options, firefox, xpiPath, dependencies = {}) {
    const openFixture = dependencies.startFixtureServer || startFixtureServer;
    const openFirefox = dependencies.startFirefoxSession || startFirefoxSession;
    const proveFence = dependencies.proveCompanionFence || proveFirefoxCompanionFence;
    const fixture = await openFixture({ tamper: TAMPERED_LIBRARY });
    let session = null;
    try {
        session = await openFirefox({
            cwd: REPO_ROOT,
            firefox,
            geckodriver: options.geckodriver,
            headed: options.headed,
            systemAccess: true,
            commandTimeoutMs: options.timeoutMs,
            startupTimeoutMs: Math.min(options.timeoutMs, 30000)
        });
        const { client } = session;
        await proveFenceBeforeInstall(client, proveFence);
        await client.command('webExtension.install', {
            extensionData: { type: 'archivePath', path: xpiPath.split(path.sep).join('/') }
        });
        const tree = await client.command('browsingContext.getTree', {});
        const baseContext = tree.contexts?.[0]?.context;
        if (!baseContext) throw new Error(`${manager.name} Firefox session has no top-level context`);
        let installError = null;
        try {
            await installUserscript(client, baseContext, manager, fixture.baseUrl, options.timeoutMs);
        } catch (error) {
            installError = error;
        }
        let ran = false;
        for (const lane of ['warmup', 'measured']) {
            await client.command('browsingContext.navigate', {
                context: baseContext,
                url: `${fixture.baseUrl}/fixture?token=${manager.id}-tamper-${lane}-${Date.now()}`,
                wait: 'complete'
            });
            await waitForJson(client, baseContext, managerFixtureExpression(), (value) => value?.ready,
                { timeoutMs: options.timeoutMs, label: `${manager.name} tamper fixture` });
            const state = await waitForJson(client, baseContext, managerFixtureExpression(),
                (value) => value?.contract === CONTRACT,
                { timeoutMs: TAMPER_RUN_WAIT_MS, label: `${manager.name} tampered userscript run` }).catch(() => null);
            ran = ran || Boolean(state);
        }
        return judgeTamperLane(manager, fixture, ran, installError);
    } catch (error) {
        const logs = session?.logs().trim() || '';
        if (logs) error.message += `\n${logs.slice(-4000)}`;
        throw error;
    } finally {
        if (session) await session.close();
        await fixture.close();
    }
}

// --load-extension works in Chromium, Chrome for Testing and Edge; branded
// Chrome 137+ ignores it. Every run is a fresh headless profile with the
// companion ports mapped away, like the other Chromium smokes.
function chromiumManagerArgs(profile, extensionDir, port, headed = false) {
    return [
        `--user-data-dir=${profile}`,
        `--load-extension=${extensionDir}`,
        `--disable-extensions-except=${extensionDir}`,
        `--remote-debugging-port=${port}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--enable-logging=stderr',
        ...(headed ? [] : ['--headless=new', '--disable-gpu']),
        ...companionFenceArgs(),
        'about:blank'
    ];
}

async function waitForTarget(port, predicate, timeoutMs, label) {
    const deadline = Date.now() + timeoutMs;
    let targets = [];
    while (Date.now() < deadline) {
        targets = await fetchJsonFromDevTools(port, '/json/list').catch(() => targets);
        const match = targets.find(predicate);
        if (match) return match;
        await sleep(200);
    }
    throw new Error(`Timed out waiting for ${label}; targets: ${targets.map((target) => `${target.type}:${target.url}`).join(', ')}`);
}

// An evaluation during a navigation loses its context; that just means "not yet".
async function waitForCdpValue(client, expression, predicate, timeoutMs, label) {
    const deadline = Date.now() + timeoutMs;
    let last;
    while (Date.now() < deadline) {
        last = await evaluate(client, expression).catch(() => undefined);
        if (predicate(last)) return last;
        await sleep(200);
    }
    throw new Error(`Timed out waiting for ${label}; last value: ${String(JSON.stringify(last)).slice(0, 1000)}`);
}

async function startChromiumManagerSession(candidate, extensionDir, options) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-userscript-manager-profile-'));
    const port = await reserveLoopbackPort();
    const proc = spawn(candidate.path, chromiumManagerArgs(profile, extensionDir, port, options.headed),
        { cwd: REPO_ROOT, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-20000); });
    const clients = [];
    const session = {
        browser: candidate.label,
        port,
        logs: () => stderr,
        async attach(target) {
            const client = await connectCdp(target.webSocketDebuggerUrl);
            clients.push(client);
            await client.send('Runtime.enable');
            return client;
        },
        async close() {
            await shutdownChromiumProcess(proc, clients[0]).catch(() => killProcessTree(proc));
            for (const client of clients) client.close();
            await removeDirWithRetries(profile);
        }
    };
    try {
        await waitForDevTools(port, Math.min(options.timeoutMs, 30000));
        session.browserVersion = (await fetchJsonFromDevTools(port, '/json/version')).Browser;
        session.page = await session.attach(await waitForTarget(port, (target) => target.type === 'page', 10000, 'the first tab'));
        await session.page.send('Page.enable');
        return session;
    } catch (error) {
        await session.close();
        throw error;
    }
}

async function waitForManagerLoaded(session, manager, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const targets = await fetchJsonFromDevTools(session.port, '/json/list').catch(() => []);
        if (targets.some(({ url }) => String(url).startsWith(`chrome-extension://${manager.extensionId}/`))) return;
        if (hasLoadExtensionPolicyBlock(session.logs())) break;
        await sleep(200);
    }
    const error = new Error(`${session.browser} did not load the unpacked ${manager.name}`);
    error.code = 'LOAD_EXTENSION_BLOCKED';
    throw error;
}

// Chrome 138+ runs no userscript until the manager's "Allow User Scripts"
// switch is on, and a fresh profile starts with it off. On chrome://extensions
// the smoke presses that switch with a real pointer click (a scripted
// element.click() leaves it off). Edge serves its own edge://extensions page
// without that element, so there it makes the call the switch makes.
async function enableUserScripts(session, manager, timeoutMs) {
    const target = await fetchJsonFromDevTools(session.port,
        `/json/new?${encodeURIComponent(`chrome://extensions/?id=${manager.extensionId}`)}`, { method: 'PUT' });
    const client = await session.attach(target);
    const infoExpression = `chrome.developerPrivate.getExtensionInfo(${JSON.stringify(manager.extensionId)})
        .then((info) => ({ version: info.version, state: info.state, location: info.location,
            userScripts: info.userScriptsAccess || null, page: location.protocol }))`;
    try {
        const before = await waitForCdpValue(client, infoExpression, (value) => value?.version, timeoutMs,
            `the extensions page to list ${manager.name}`);
        if (before.version !== manager.version || before.state !== 'ENABLED') {
            throw new Error(`${manager.name} loaded as ${JSON.stringify(before)}, expected version ${manager.version}, enabled`);
        }
        let method = 'already on';
        if (!before.userScripts?.isActive) {
            if (before.page === 'chrome:') {
                await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
                const point = await waitForCdpValue(client, `(() => {
                    const toggle = ${USER_SCRIPTS_SWITCH}?.shadowRoot?.querySelector('cr-toggle');
                    if (!toggle) return null;
                    toggle.scrollIntoView({ block: 'center' });
                    const rect = toggle.getBoundingClientRect();
                    return rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
                })()`, Boolean, timeoutMs, `${manager.name}'s Allow User Scripts switch`);
                for (const type of ['mousePressed', 'mouseReleased']) {
                    await client.send('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, button: 'left', clickCount: 1 });
                }
                method = 'a click on its chrome://extensions switch';
            } else {
                await evaluate(client, `chrome.developerPrivate.updateExtensionConfiguration({
                    extensionId: ${JSON.stringify(manager.extensionId)}, userScriptsAccess: true })`);
                method = `developerPrivate.updateExtensionConfiguration on ${before.page}//extensions`;
            }
        }
        await waitForCdpValue(client, infoExpression, (value) => value?.userScripts?.isActive === true, 10000,
            `${manager.name}'s Allow User Scripts switch to turn on`);
        return { startedOff: before.userScripts?.isActive === false, method, location: before.location };
    } finally {
        client.close();
        await fetchJsonFromDevTools(session.port, `/json/close/${target.id}`).catch(() => {});
    }
}

// Tampermonkey takes over the .user.js tab, sends it on to a tampermonkey.net
// page, opens its ask page in another tab and closes both after the install.
// Run in the measured tab, that redirect landed on top of the fixture, so the
// page opens the script in a tab of its own. A DevTools /json/new tab won't
// do: Tampermonkey doesn't see it as a browser tab and lets the raw script load.
// Until its worker has finished starting, Tampermonkey lets a .user.js load
// as plain text, so a missed attempt closes that tab and opens the script again.
async function installUserscriptChromium(session, manager, baseUrl, timeoutMs) {
    const scriptUrl = `${baseUrl}/YTKit-smoke.user.js`;
    const attempts = 3;
    let askTarget = null;
    for (let attempt = 1; !askTarget; attempt += 1) {
        await evaluate(session.page, `Boolean(window.open(${JSON.stringify(scriptUrl)}))`);
        try {
            askTarget = await waitForTarget(session.port, ({ type, url }) => type === 'page'
                && String(url).startsWith(`chrome-extension://${manager.extensionId}/`) && String(url).includes(manager.installUrlPattern),
            attempt < attempts ? Math.min(timeoutMs, 15000) : timeoutMs, `${manager.name} install page`);
        } catch (error) {
            if (attempt >= attempts) throw error;
            const raw = (await fetchJsonFromDevTools(session.port, '/json/list').catch(() => [])).filter(({ url }) => url === scriptUrl);
            for (const { id } of raw) await fetchJsonFromDevTools(session.port, `/json/close/${id}`).catch(() => {});
        }
    }
    const ask = await session.attach(askTarget);
    try {
        const installPage = await waitForCdpValue(ask, installPageExpression(manager), isInstallPageReady, timeoutMs,
            `${manager.name} install confirmation`);
        if (!await evaluate(ask, clickInstallExpression(manager))) {
            throw new Error(`${manager.name} install confirmation button disappeared`);
        }
        // The fixture runs below are the proof that the install persisted.
        await sleep(750);
        return { installPageTitle: installPage.title };
    } finally {
        ask.close();
    }
}

const FIXTURE_READY_EXPRESSION = `(() => ({
    href: location.href,
    ready: document.documentElement.getAttribute('data-astra-manager-fixture-ready') === '1',
    contract: document.documentElement.getAttribute('data-ytkit-userscript-ad-contract') || ''
}))()`;

// Read-only, unlike managerFixtureExpression(), which is evaluated once the
// page is ready. The install tabs leave this one in the background, where
// requestAnimationFrame never fires and the fixture never reports ready.
async function openChromiumFixture(session, baseUrl, token, predicate, timeoutMs, label) {
    const url = `${baseUrl}/fixture?token=${encodeURIComponent(token)}`;
    await session.page.send('Page.bringToFront');
    const navigation = await session.page.send('Page.navigate', { url });
    if (navigation?.errorText) throw new Error(`${label}: navigating to the fixture failed with ${navigation.errorText}`);
    return waitForCdpValue(session.page, FIXTURE_READY_EXPRESSION,
        (value) => value?.href === url && value.ready && predicate(value), timeoutMs, label);
}

async function withChromiumManager(manager, options, candidate, extensionDir, fixtureOptions, run, dependencies = {}) {
    const openFixture = dependencies.startFixtureServer || startFixtureServer;
    const openBrowser = dependencies.startChromiumManagerSession || startChromiumManagerSession;
    const proveFence = dependencies.proveCompanionFence || proveChromiumCompanionFence;
    const fixture = await openFixture(fixtureOptions);
    let session = null;
    try {
        session = await openBrowser(candidate, extensionDir, options);
        const companionFence = await proveFence(session.page);
        await waitForManagerLoaded(session, manager, Math.min(options.timeoutMs, 30000));
        const userScripts = await enableUserScripts(session, manager, options.timeoutMs);
        await session.page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
        return await run({ session, fixture, companionFence, userScripts });
    } catch (error) {
        const logs = error.code === 'LOAD_EXTENSION_BLOCKED' ? '' : session?.logs().trim() || '';
        if (logs) error.message += `\n${logs.slice(-4000)}`;
        throw error;
    } finally {
        if (session) await session.close();
        await fixture.close();
    }
}

async function runChromiumManager(manager, options, candidate, extensionDir, dependencies = {}) {
    return withChromiumManager(manager, options, candidate, extensionDir, {}, async ({ session, fixture, companionFence, userScripts }) => {
        const install = await installUserscriptChromium(session, manager, fixture.baseUrl, options.timeoutMs);
        // As in Firefox: the first document lets the manager cache the
        // @require graph, the second is the one measured.
        await openChromiumFixture(session, fixture.baseUrl, `${manager.id}-chromium-warmup-${Date.now()}`,
            (value) => value.contract === CONTRACT, options.timeoutMs, `${manager.name} post-install userscript warmup`);
        const token = `${manager.id}-chromium-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        await openChromiumFixture(session, fixture.baseUrl, token,
            (value) => value.contract === CONTRACT, options.timeoutMs, `${manager.name} userscript runtime fixture`);
        const state = await evaluate(session.page, managerFixtureExpression());
        const parserRequest = fixture.requests.find(({ url }) =>
            url.startsWith('/pre-request-probe.gif') && url.includes(encodeURIComponent(token))
        );
        assertManagerFixture(manager, state, Boolean(parserRequest));
        const managerDir = path.join(OUT_DIR, 'chromium', manager.id);
        fs.mkdirSync(managerDir, { recursive: true });
        const screenshot = await session.page.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(managerDir, 'fixture-1440x900.png'), Buffer.from(screenshot.data, 'base64'));
        const result = {
            browser: session.browser,
            browserVersion: session.browserVersion,
            companionFence,
            contract: CONTRACT,
            desktopOnly: true,
            extensionId: manager.extensionId,
            extensionLocation: userScripts.location,
            generatedAt: new Date().toISOString(),
            installPageTitle: install.installPageTitle,
            manager: manager.name,
            managerId: manager.id,
            managerVersion: manager.version,
            parserRequestObserved: true,
            parserRequestReceivedAt: parserRequest.receivedAt,
            runAtDocumentStart: true,
            sha256: manager.sha256,
            shellSuppression: {
                initial: state.initial,
                reinserted: state.reinserted
            },
            timeline: state.timeline,
            userScripts: { startedOff: userScripts.startedOff, turnedOnBy: userScripts.method }
        };
        fs.writeFileSync(path.join(managerDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
        return result;
    }, dependencies);
}

async function runTamperedChromiumManager(manager, options, candidate, extensionDir, dependencies = {}) {
    return withChromiumManager(manager, options, candidate, extensionDir, { tamper: TAMPERED_LIBRARY }, async ({ session, fixture }) => {
        let installError = null;
        try {
            await installUserscriptChromium(session, manager, fixture.baseUrl, options.timeoutMs);
        } catch (error) {
            installError = error;
        }
        let ran = false;
        for (const lane of ['warmup', 'measured']) {
            await openChromiumFixture(session, fixture.baseUrl, `${manager.id}-chromium-tamper-${lane}-${Date.now()}`,
                () => true, options.timeoutMs, `${manager.name} tamper fixture`);
            const state = await waitForCdpValue(session.page, FIXTURE_READY_EXPRESSION,
                (value) => value?.contract === CONTRACT, TAMPER_RUN_WAIT_MS, `${manager.name} tampered userscript run`).catch(() => null);
            ran = ran || Boolean(state);
        }
        return judgeTamperLane(manager, fixture, ran, installError);
    }, dependencies);
}

// Unpacks the pinned CRX once, then tries each Chromium candidate in turn. A
// browser that won't load an unpacked extension is skipped; any other
// failure fails the smoke.
async function runChromiumLanes(manager, options, crxPath) {
    // A browser named on the command line is the only one tried.
    const candidates = browserCandidates(options.chromium).slice(0, options.chromium ? 1 : undefined);
    if (!candidates.length) throw new Error('No Chromium-family browser found. Pass --chromium <path> or set CHROMIUM_PATH.');
    const extensionDir = path.join(path.dirname(crxPath), `${manager.id}-${manager.version}`);
    const unpacked = unpackCrx(fs.readFileSync(crxPath), extensionDir);
    if (unpacked.extensionId !== manager.extensionId || unpacked.manifest.version !== manager.version) {
        throw new Error(`${manager.name} CRX is ${unpacked.extensionId} ${unpacked.manifest.version}, expected ${manager.extensionId} ${manager.version}`);
    }
    for (const candidate of candidates) {
        try {
            const result = await runChromiumManager(manager, options, candidate, extensionDir);
            result.sri = await runTamperedChromiumManager(manager, options, candidate, extensionDir);
            return result;
        } catch (error) {
            if (error.code !== 'LOAD_EXTENSION_BLOCKED') throw error;
            console.warn(`[smoke-userscript-managers] skipped ${candidate.label}: ${error.message}`);
        }
    }
    throw new Error(`No Chromium candidate loaded the unpacked ${manager.name}. Point --chromium or CHROMIUM_PATH at `
        + 'Chromium or Chrome for Testing; branded Chrome 137+ ignores --load-extension.');
}

function passLine(manager, result) {
    const where = result.userScripts
        ? ` in ${result.browser} (${result.browserVersion}), Allow User Scripts turned on by ${result.userScripts.turnedOnBy}`
        : '';
    return `[smoke-userscript-managers] PASS — ${manager.name} ${manager.version}${where}: `
        + `${CONTRACT}; initial + reinserted shells collapsed; signed-in avatar visible; parser request observed (no pre-request claim); `
        + (result.sri.enforced
            ? `pinned libraries load, a tampered one is refused at ${result.sri.refusedAt}`
            : 'pinned libraries load, SRI not enforced (a tampered library still runs)');
}

async function main(argv = process.argv.slice(2)) {
    const options = parseArgs(argv);
    const payload = readManagerFixtures();
    const chromium = options.browser === 'chromium';
    const managers = selectManagers(payload, options.managers, options.browser);
    const firefox = chromium ? '' : resolveFirefoxExecutable(options.firefox);
    const outDir = chromium ? path.join(OUT_DIR, 'chromium') : OUT_DIR;
    const downloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-userscript-managers-'));
    const results = [];
    try {
        for (const manager of managers) {
            const packagePath = await downloadManager(manager, downloadDir, options.timeoutMs);
            let result;
            if (chromium) {
                result = await runChromiumLanes(manager, options, packagePath);
            } else {
                result = await runManager(manager, options, firefox, packagePath);
                result.sri = await runTamperedManager(manager, options, firefox, packagePath);
            }
            results.push(result);
            console.log(passLine(manager, result));
        }
        const summary = {
            schemaVersion: 1,
            verifiedAt: payload.verifiedAt,
            generatedAt: new Date().toISOString(),
            browser: options.browser,
            desktopOnly: true,
            contract: CONTRACT,
            results
        };
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, 'result.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
        console.log(`[smoke-userscript-managers] evidence: ${outDir}`);
        return summary;
    } finally {
        if (!options.keepDownloads && fs.existsSync(downloadDir)) {
            await removeDirWithRetries(downloadDir);
        } else if (options.keepDownloads) {
            console.log(`[smoke-userscript-managers] retained manager packages: ${downloadDir}`);
        }
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error('[smoke-userscript-managers]', error.message || error);
        process.exitCode = 1;
    });
}

module.exports = {
    CONTRACT,
    FIXTURES_PATH,
    MAX_MANAGER_BYTES,
    assertManagerFixture,
    buildIsolatedUserscript,
    chromiumManagerArgs,
    downloadManager,
    fixtureHtml,
    installUserscript,
    managerFixtureExpression,
    parseArgs,
    readManagerFixtures,
    runChromiumManager,
    runManager,
    runTamperedChromiumManager,
    runTamperedManager,
    selectManagers,
    sha256,
    startFixtureServer
};
