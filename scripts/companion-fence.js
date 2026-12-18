'use strict';

// Keeps browser smokes away from the Astra Downloader installed on this PC.
//
// The live smokes stage the extension in a fresh temp folder, so every run is
// a new extension ID. Opening the settings panel builds the Downloads pane,
// which runs MediaDLManager.check(): it probes every companion port and POSTs
// /pair-extension. The real companion paired each throwaway ID it was sent
// (about 25 of them on 2026-11-23), and a download click could also fire
// mediadl://start and launch it.
//
// Three layers, so one that a Chromium build ignores still leaves the others:
//   1. chromiumArgs() maps every companion host:port to ~NOTFOUND through
//      --host-resolver-rules. Chromium resolves IP literals through the same
//      mapped resolver, and a MAP rule matches host:port, so nothing else on
//      127.0.0.1 is touched (DevTools and the smokes' own fixture servers use
//      ephemeral ports).
//   2. fenceCompanion() blocks the same URLs over CDP on the extension's
//      service worker and the page, which also covers --port attach runs that
//      did not launch the browser, and cancels any mediadl: anchor click in
//      the page before the browser hands it to the OS.
//   3. assertCompanionUnreachable() fetches /health on every port from the
//      worker and stops the smoke if anything answers.
//
// Firefox has no resolver-rules flag, so its lanes carry the fence as profile
// prefs (firefoxCompanionFencePrefs(), applied to every WebDriver session by
// firefox-webdriver.js):
//   1. network.security.ports.banned makes Firefox refuse any connection to a
//      companion port on any host, before a socket opens. That covers
//      127.0.0.1, localhost and [::1] alike, and every request the profile
//      makes: an extension worker, a content script, a userscript manager's
//      GM_xmlhttpRequest.
//   2. A PAC sends every companion host:port to a dead proxy. Firefox never
//      proxies loopback unless network.proxy.allow_hijacking_localhost is on,
//      and with network.proxy.failover_direct off a dead proxy fails the
//      request instead of retrying it direct.
//   3. network.protocol-handler.external.mediadl is off, so a mediadl:// click
//      never reaches the OS.
//
// proveCompanionFence() is the preflight every Firefox and userscript lane
// runs before YouTube (or its fixture) loads. It asks the fenced browser to
// fetch every companion host:port. A port with a real Astra Downloader on it
// is tested against that downloader, and every free port gets a throwaway
// canary listener, so each port is proven blocked on every run. A control
// listener on an ordinary port must be reached, or the probe proves nothing.
// If any companion port answers, the lane stops and names the port.

const http = require('node:http');
const net = require('node:net');

// The catalogue extension/core/companion-ports.js is generated from, read
// without that module's global side effect.
const { loadCompanionPortCatalogue } = require('./companion-port-catalogue');

const COMPANION_PORTS = Object.freeze([...loadCompanionPortCatalogue().ports]);
const LOOPBACK_HOSTS = Object.freeze(['127.0.0.1', 'localhost', '[::1]']);
const COMPANION_PROTOCOLS = Object.freeze(['mediadl:']);
// Port 1 (tcpmux) has nothing behind it, and Firefox bans it by default too.
const FENCE_DEAD_PROXY = '127.0.0.1:1';
// The addresses a canary or the listener check binds and dials. localhost
// resolves to one of them.
const CANARY_HOSTS = Object.freeze(['127.0.0.1', '::1']);

function companionEndpoints(ports = COMPANION_PORTS) {
    return LOOPBACK_HOSTS.flatMap((host) => ports.map((port) => `${host}:${port}`));
}

function companionHostResolverRules(ports = COMPANION_PORTS) {
    return companionEndpoints(ports).map((endpoint) => `MAP ${endpoint} ~NOTFOUND`).join(', ');
}

function companionFenceArgs(ports = COMPANION_PORTS) {
    return [`--host-resolver-rules=${companionHostResolverRules(ports)}`];
}

function companionBlockedUrls(ports = COMPANION_PORTS) {
    return companionEndpoints(ports).map((endpoint) => `*://${endpoint}/*`);
}

// Runs in the page's main world. The extension launches the companion with
// a hidden <a href="mediadl://start"> it clicks from its isolated world; the
// DOM and its event listeners are shared between worlds, so a capturing
// listener here sees that click and cancels the navigation.
const COMPANION_PROTOCOL_GUARD = `(() => {
    if (window.__astraCompanionProtocolGuard) return;
    const schemes = ${JSON.stringify(COMPANION_PROTOCOLS)};
    const guard = { blocked: [] };
    Object.defineProperty(window, '__astraCompanionProtocolGuard', { value: guard });
    window.addEventListener('click', (event) => {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
        for (const node of path) {
            const href = node && node.tagName === 'A' && typeof node.getAttribute === 'function'
                ? String(node.getAttribute('href') || '').trim().toLowerCase()
                : '';
            if (href && schemes.some((scheme) => href.startsWith(scheme))) {
                event.preventDefault();
                guard.blocked.push(href);
                return;
            }
        }
    }, true);
})();`;

// The worker's own fetch, so it goes out exactly the way the extension's
// companion requests do. no-cors: a companion that answers resolves even
// without CORS headers; only a refused or blocked connection rejects.
const REACHABILITY_PROBE = (ports) => `Promise.all(${JSON.stringify(ports)}.map((port) =>
    fetch('http://127.0.0.1:' + port + '/health', { mode: 'no-cors', cache: 'no-store' })
        .then(() => port, () => null)
)).then((answered) => answered.filter((port) => port !== null))`;

async function evaluateValue(client, expression) {
    const result = await client.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
    });
    if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result?.value;
}

async function assertCompanionUnreachable(background, ports = COMPANION_PORTS) {
    const answered = await evaluateValue(background, REACHABILITY_PROBE(ports));
    if (Array.isArray(answered) && answered.length) {
        throw new Error(`The companion fence is open: port ${answered.join(', ')} answered from the extension worker. `
            + 'Stopping before the extension can pair this throwaway ID with the installed Astra Downloader.');
    }
    return true;
}

async function blockCompanionUrls(client, extraUrls = []) {
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs', { urls: [...extraUrls, ...companionBlockedUrls()] });
}

async function fenceCompanion({ background, page }) {
    const notes = [];
    if (background) {
        try {
            await blockCompanionUrls(background);
        } catch (error) {
            // The launch flag and the reachability check below still hold.
            notes.push(`worker URL block unavailable: ${error.message}`);
        }
    }
    if (page) {
        await blockCompanionUrls(page);
        await page.send('Page.enable');
        await page.send('Page.addScriptToEvaluateOnNewDocument', { source: COMPANION_PROTOCOL_GUARD });
        await evaluateValue(page, COMPANION_PROTOCOL_GUARD);
    }
    if (background) await assertCompanionUnreachable(background);
    return notes;
}

// ------------------------------------------------------------------ Firefox

function companionPacScript(ports = COMPANION_PORTS) {
    const portList = JSON.stringify(ports.map(String));
    return [
        'function FindProxyForURL(url, host) {',
        String.raw`    var match = /^[a-z][a-z0-9+.-]*:\/\/[^\/?#]*?:(\d+)(?:[\/?#]|$)/i.exec(url);`,
        `    if (match && ${portList}.indexOf(match[1]) !== -1) return ${JSON.stringify(`PROXY ${FENCE_DEAD_PROXY}`)};`,
        "    return 'DIRECT';",
        '}'
    ].join('\n');
}

function companionPacUrl(ports = COMPANION_PORTS) {
    return `data:application/x-ns-proxy-autoconfig,${encodeURIComponent(companionPacScript(ports))}`;
}

function firefoxCompanionFencePrefs(ports = COMPANION_PORTS) {
    const prefs = {
        'network.security.ports.banned': ports.join(','),
        'network.proxy.type': 2,
        'network.proxy.autoconfig_url': companionPacUrl(ports),
        'network.proxy.allow_hijacking_localhost': true,
        'network.proxy.no_proxies_on': '',
        'network.proxy.failover_direct': false
    };
    for (const scheme of COMPANION_PROTOCOLS) {
        prefs[`network.protocol-handler.external.${scheme.replace(/:$/, '')}`] = false;
    }
    return prefs;
}

// ---------------------------------------------------------------- preflight

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function connects(host, port, timeoutMs) {
    return new Promise((resolve) => {
        const socket = net.connect({ host, port });
        const done = (answered) => {
            socket.destroy();
            resolve(answered);
        };
        socket.setTimeout(timeoutMs, () => done(false));
        socket.once('connect', () => done(true));
        // A refused connection, or no IPv6 loopback on this PC: nothing is
        // listening there.
        socket.once('error', () => done(false));
    });
}

// What is listening on a companion port right now, dialed from Node. Only a
// TCP connect: nothing is sent to whatever answers.
async function findListeningCompanionPorts(ports = COMPANION_PORTS, { timeoutMs = 1000 } = {}) {
    const found = await Promise.all(ports.map(async (port) => {
        const answers = await Promise.all(CANARY_HOSTS.map((host) => connects(host, port, timeoutMs)));
        return answers.some(Boolean) ? port : null;
    }));
    return found.filter((port) => port !== null);
}

function listen(server, port, host) {
    return new Promise((resolve, reject) => {
        const onError = (error) => reject(error);
        server.once('error', onError);
        server.listen(port, host, () => {
            server.off('error', onError);
            resolve(server);
        });
    });
}

function closeServer(server) {
    return new Promise((resolve) => {
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        server.close(() => resolve());
    });
}

// A canary counts connections, not requests: a fence that lets the socket
// open has already failed.
async function startCanary(port, host) {
    const canary = { host, port, hits: 0, server: null };
    const server = http.createServer((request, response) => {
        response.writeHead(204, { 'Cache-Control': 'no-store', Connection: 'close' });
        response.end();
    });
    server.on('connection', () => { canary.hits += 1; });
    try {
        canary.server = await listen(server, port, host);
        return canary;
    } catch (error) {
        if (error.code === 'EADDRINUSE') return { ...canary, inUse: true };
        // No IPv6 loopback here (EADDRNOTAVAIL, EAFNOSUPPORT), or Windows
        // reserves the port (EACCES): nothing else can listen there either.
        return null;
    }
}

async function startControl() {
    const control = { hits: [], server: null, port: 0 };
    const server = http.createServer((request, response) => {
        control.hits.push(request.url || '');
        response.writeHead(200, {
            'Cache-Control': 'no-store',
            'Content-Type': 'text/html; charset=utf-8'
        });
        response.end('<!doctype html><title>Astra Deck companion fence check</title>');
    });
    control.server = await listen(server, 0, '127.0.0.1');
    control.port = server.address().port;
    return control;
}

function companionProbeUrls(ports = COMPANION_PORTS) {
    return companionEndpoints(ports).map((endpoint) => `http://${endpoint}/health`);
}

// Runs in the browser page. no-cors: an answer resolves even without CORS
// headers, and only a refused or blocked connection rejects.
function companionProbeExpression(urls, timeoutMs = 3000) {
    return `Promise.all(${JSON.stringify(urls)}.map((url) =>
        fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(${Number(timeoutMs)}) })
            .then(() => ({ url, ok: true }), (error) => ({ url, ok: false, error: String((error && error.message) || error) }))
    ))`;
}

function portOf(url) {
    try {
        return Number(new URL(url).port);
    } catch (_) {
        // reason: a malformed outcome URL names no port to report.
        return 0;
    }
}

// fetchFromBrowser({ pageUrl, urls, expression }) must load pageUrl in the
// browser under test, evaluate expression there and resolve with its
// [{ url, ok, error }] outcomes.
async function proveCompanionFence(fetchFromBrowser, {
    label = 'the browser',
    ports = COMPANION_PORTS,
    probeTimeoutMs = 3000,
    settleMs = 400
} = {}) {
    const live = await findListeningCompanionPorts(ports);
    const canaries = [];
    const control = await startControl();
    try {
        for (const port of ports.filter((candidate) => !live.includes(candidate))) {
            for (const host of CANARY_HOSTS) {
                const canary = await startCanary(port, host);
                if (canary?.inUse) {
                    // Something bound it between the check and now: treat it
                    // as a running downloader and test the browser against it.
                    if (!live.includes(port)) live.push(port);
                } else if (canary) {
                    canaries.push(canary);
                }
            }
        }
        const pageUrl = `http://127.0.0.1:${control.port}/fence`;
        const controlUrl = `http://127.0.0.1:${control.port}/control`;
        const urls = [controlUrl, ...companionProbeUrls(ports)];
        const outcomes = await fetchFromBrowser({
            pageUrl,
            urls,
            expression: companionProbeExpression(urls, probeTimeoutMs)
        });
        await sleep(settleMs);
        const results = Array.isArray(outcomes) ? outcomes : [];
        const controlOutcome = results.find((outcome) => outcome?.url === controlUrl);
        if (!control.hits.includes('/control') || !controlOutcome?.ok) {
            throw new Error(`Could not prove the companion fence in ${label}: its request to the control listener `
                + `${controlUrl} never arrived (${controlOutcome?.error || 'no outcome'}). Stopping before YouTube loads.`);
        }
        const answered = new Set();
        for (const outcome of results) {
            if (outcome?.ok && outcome.url !== controlUrl) answered.add(portOf(outcome.url));
        }
        for (const canary of canaries) if (canary.hits > 0) answered.add(canary.port);
        if (answered.size) {
            const named = [...answered].sort((a, b) => a - b).map((port) => (live.includes(port)
                ? `${port} (an Astra Downloader is listening there)`
                : `${port} (a canary listener caught the request)`));
            throw new Error(`The companion fence is open in ${label}: port ${named.join(', ')} answered before YouTube loaded. `
                + 'Stopping before the extension can pair this throwaway ID with the installed Astra Downloader.');
        }
        return {
            blocked: results.length - 1,
            canaryPorts: [...new Set(canaries.map((canary) => canary.port))],
            livePorts: live.slice().sort((a, b) => a - b)
        };
    } finally {
        await Promise.all([control, ...canaries].map((entry) => closeServer(entry.server)));
    }
}

// The probe as a Firefox lane runs it, over WebDriver BiDi in a top-level
// context, before the lane installs anything.
function proveFirefoxCompanionFence(client, context, options = {}) {
    return proveCompanionFence(async ({ pageUrl, expression }) => {
        await client.command('browsingContext.navigate', { context, url: pageUrl, wait: 'complete' });
        const evaluation = await client.command('script.evaluate', {
            expression: `(${expression}).then((outcomes) => JSON.stringify(outcomes))`,
            target: { context },
            awaitPromise: true,
            resultOwnership: 'none'
        });
        if (evaluation?.type === 'exception') {
            throw new Error(`Firefox could not run the companion fence probe: ${JSON.stringify(evaluation.exceptionDetails || {})}`);
        }
        return JSON.parse(evaluation?.result?.value || '[]');
    }, { label: 'Firefox', ...options });
}

// The same probe over CDP in a Chromium page target.
function proveChromiumCompanionFence(page, options = {}) {
    return proveCompanionFence(async ({ pageUrl, expression }) => {
        await page.send('Page.navigate', { url: pageUrl });
        const deadline = Date.now() + (options.loadTimeoutMs || 10000);
        for (;;) {
            const state = await evaluateValue(page, '({ href: location.href, ready: document.readyState })').catch(() => null);
            if (state?.href === pageUrl && state.ready === 'complete') break;
            if (Date.now() > deadline) throw new Error(`Chromium never loaded the companion fence page ${pageUrl}`);
            await sleep(100);
        }
        return evaluateValue(page, expression);
    }, { label: 'Chromium', ...options });
}

module.exports = {
    COMPANION_PORTS,
    COMPANION_PROTOCOLS,
    COMPANION_PROTOCOL_GUARD,
    FENCE_DEAD_PROXY,
    assertCompanionUnreachable,
    blockCompanionUrls,
    companionBlockedUrls,
    companionEndpoints,
    companionFenceArgs,
    companionHostResolverRules,
    companionPacScript,
    companionPacUrl,
    companionProbeExpression,
    companionProbeUrls,
    fenceCompanion,
    findListeningCompanionPorts,
    firefoxCompanionFencePrefs,
    proveChromiumCompanionFence,
    proveCompanionFence,
    proveFirefoxCompanionFence,
};
