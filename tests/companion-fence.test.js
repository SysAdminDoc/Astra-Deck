'use strict';

// The companion fence keeps the Firefox and userscript smokes away from the
// Astra Downloader installed on the PC running them. These tests never use the
// real companion ports: every listener and canary runs on a throwaway port.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const fence = require('../scripts/companion-fence');
const { loadCompanionPortCatalogue } = require('../scripts/companion-port-catalogue');
const { firefoxSessionCapabilities } = require('../scripts/firefox-webdriver');
const firefoxSmoke = require('../scripts/smoke-firefox-webext');
const managerSmoke = require('../scripts/smoke-userscript-managers');
const settingsSmoke = require('../scripts/smoke-userscript-settings');

function freePort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });
}

async function listenOn(port) {
    const server = http.createServer((request, response) => {
        response.writeHead(200, { 'Content-Type': 'text/plain' });
        response.end('ok');
    });
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
    });
    return server;
}

function closeServer(server) {
    return new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
    });
}

// The browser half of the proof, played by Node's own fetch: no fence at all.
async function unfencedFetch({ urls }) {
    return Promise.all(urls.map((url) => fetch(url, { signal: AbortSignal.timeout(3000) })
        .then(() => ({ url, ok: true }), (error) => ({ url, ok: false, error: error.message }))));
}

// A fenced browser: the control listener is reached, every companion URL fails.
async function fencedFetch({ urls }) {
    const [controlUrl, ...companionUrls] = urls;
    const control = await fetch(controlUrl).then(() => ({ url: controlUrl, ok: true }));
    return [control, ...companionUrls.map((url) => ({ url, ok: false, error: 'NetworkError when attempting to fetch resource.' }))];
}

function pacFunction(prefs) {
    const url = prefs['network.proxy.autoconfig_url'];
    assert.match(url, /^data:application\/x-ns-proxy-autoconfig,/);
    const source = decodeURIComponent(url.slice(url.indexOf(',') + 1));
    return vm.runInNewContext(`${source}\nFindProxyForURL`);
}

test('Firefox fence prefs ban every catalogue port and keep mediadl: inside the browser', () => {
    const prefs = fence.firefoxCompanionFencePrefs();
    const catalogue = loadCompanionPortCatalogue();
    assert.deepEqual(prefs['network.security.ports.banned'].split(',').map(Number), [...catalogue.ports]);
    assert.equal(prefs['network.proxy.type'], 2, 'the PAC layer is a proxy auto-config');
    assert.equal(prefs['network.proxy.allow_hijacking_localhost'], true,
        'Firefox never proxies loopback without this, so the PAC would not see 127.0.0.1');
    assert.equal(prefs['network.proxy.no_proxies_on'], '');
    assert.equal(prefs['network.proxy.failover_direct'], false, 'a dead proxy must fail the request, not retry it direct');
    assert.equal(prefs['network.protocol-handler.external.mediadl'], false);
});

test('the Firefox PAC sends every companion host:port to a dead proxy and nothing else', () => {
    const findProxy = pacFunction(fence.firefoxCompanionFencePrefs());
    const blocked = `PROXY ${fence.FENCE_DEAD_PROXY}`;
    for (const endpoint of fence.companionEndpoints()) {
        const host = endpoint.replace(/:\d+$/, '');
        assert.equal(findProxy(`http://${endpoint}/health`, host), blocked, endpoint);
        // Firefox strips the path before calling the PAC.
        assert.equal(findProxy(`http://${endpoint}/`, host), blocked, endpoint);
        assert.equal(findProxy(`ws://${endpoint}/`, host), blocked, endpoint);
    }
    for (const [url, host] of [
        ['https://www.youtube.com/', 'www.youtube.com'],
        ['http://127.0.0.1:43123/fixture', '127.0.0.1'],
        ['http://127.0.0.1/', '127.0.0.1'],
        [`http://127.0.0.1:${fence.COMPANION_PORTS[0]}0/`, '127.0.0.1'],
        [`http://user:${fence.COMPANION_PORTS[0]}@example.com/`, 'example.com']
    ]) {
        assert.equal(findProxy(url, host), 'DIRECT', url);
    }
    // The dead proxy itself is not a companion port.
    assert.ok(!fence.COMPANION_PORTS.includes(Number(fence.FENCE_DEAD_PROXY.split(':')[1])));
});

test('every Firefox WebDriver session carries the fence, and a lane pref cannot drop it', () => {
    const capabilities = firefoxSessionCapabilities({
        firefox: 'C:/Program Files/Mozilla Firefox/firefox.exe',
        prefs: {
            'devtools.console.stdout.content': true,
            'network.security.ports.banned': '',
            'network.proxy.type': 0
        }
    });
    const options = capabilities.alwaysMatch['moz:firefoxOptions'];
    assert.deepEqual(options.args, ['-headless']);
    assert.equal(options.prefs['devtools.console.stdout.content'], true, 'the lane keeps its own prefs');
    for (const [name, value] of Object.entries(fence.firefoxCompanionFencePrefs())) {
        assert.deepEqual(options.prefs[name], value, name);
    }
    assert.deepEqual(firefoxSessionCapabilities({ headed: true }).alwaysMatch['moz:firefoxOptions'].args, []);
});

test('the listener check finds a port something listens on and only dials, never sends', async () => {
    const busy = await freePort();
    const idle = await freePort();
    let requests = 0;
    const server = await listenOn(busy);
    server.on('request', () => { requests += 1; });
    try {
        assert.deepEqual(await fence.findListeningCompanionPorts([busy, idle]), [busy]);
        assert.equal(requests, 0);
    } finally {
        await closeServer(server);
    }
});

test('the preflight stops a lane when a canaried companion port answers from the browser', async () => {
    const ports = [await freePort(), await freePort()];
    await assert.rejects(
        fence.proveCompanionFence(unfencedFetch, { label: 'the test browser', ports }),
        (error) => {
            assert.match(error.message, /The companion fence is open in the test browser/);
            for (const port of ports) {
                assert.match(error.message, new RegExp(`${port} \\(a canary listener caught the request\\)`));
            }
            assert.match(error.message, /Stopping before the extension can pair/);
            return true;
        }
    );
    // Canaries are gone once the proof ends.
    for (const port of ports) await closeServer(await listenOn(port));
});

test('a running downloader the browser can reach stops the lane, named as such', async () => {
    const port = await freePort();
    const downloader = await listenOn(port);
    let healthChecks = 0;
    downloader.on('request', () => { healthChecks += 1; });
    try {
        await assert.rejects(
            fence.proveCompanionFence(unfencedFetch, { ports: [port] }),
            new RegExp(`port ${port} \\(an Astra Downloader is listening there\\)`)
        );
        assert.ok(healthChecks > 0, 'the unfenced browser reached the stand-in downloader');
    } finally {
        await closeServer(downloader);
    }
});

test('a fenced browser passes and the proof reports what it blocked', async () => {
    const ports = [await freePort(), await freePort()];
    const downloader = await listenOn(ports[0]);
    try {
        const summary = await fence.proveCompanionFence(fencedFetch, { ports });
        assert.deepEqual(summary, {
            blocked: fence.companionEndpoints(ports).length,
            canaryPorts: [ports[1]],
            livePorts: [ports[0]]
        });
    } finally {
        await closeServer(downloader);
    }
});

test('a probe that never reaches the control listener proves nothing and stops the lane', async () => {
    const ports = [await freePort()];
    await assert.rejects(
        fence.proveCompanionFence(async ({ urls }) => urls.map((url) => ({ url, ok: false, error: 'blocked' })), { ports }),
        /Could not prove the companion fence in the browser: its request to the control listener http:\/\/127\.0\.0\.1:\d+\/control never arrived \(blocked\)/
    );
});

test('the in-page probe expression reports reached and blocked URLs', async () => {
    const reached = await freePort();
    const server = await listenOn(reached);
    const refused = await freePort();
    try {
        const urls = [`http://127.0.0.1:${reached}/control`, `http://127.0.0.1:${refused}/health`];
        // Node's fetch stands in for the page's: the expression must run as is.
        const outcomes = await (0, eval)(fence.companionProbeExpression(urls, 2000));
        assert.deepEqual(outcomes.map(({ url, ok }) => ({ url, ok })), [
            { url: urls[0], ok: true },
            { url: urls[1], ok: false }
        ]);
        assert.equal(typeof outcomes[1].error, 'string');
    } finally {
        await closeServer(server);
    }
});

test('the Firefox proof loads the check page and runs the probe in the given context', async () => {
    const ports = [await freePort()];
    const calls = [];
    const client = {
        async command(method, params) {
            calls.push({ method, params });
            if (method === 'browsingContext.navigate') return { navigation: 'n1', url: params.url };
            if (method === 'script.evaluate') {
                const urls = JSON.parse(/Promise\.all\((\[.*?\])\.map\(/s.exec(params.expression)[1]);
                const outcomes = await fencedFetch({ urls });
                return { type: 'success', result: { type: 'string', value: JSON.stringify(outcomes) } };
            }
            throw new Error(`unexpected ${method}`);
        }
    };
    const summary = await fence.proveFirefoxCompanionFence(client, 'ctx-1', { ports });
    assert.equal(summary.blocked, fence.companionEndpoints(ports).length);
    assert.deepEqual(calls.map(({ method }) => method), ['browsingContext.navigate', 'script.evaluate']);
    assert.match(calls[0].params.url, /^http:\/\/127\.0\.0\.1:\d+\/fence$/);
    assert.equal(calls[0].params.context, 'ctx-1');
    assert.deepEqual(calls[1].params.target, { context: 'ctx-1' });
    assert.equal(calls[1].params.awaitPromise, true);
});

// ------------------------------------------------------------ lane wiring

function fakeFirefoxSession({ failOn = '' } = {}) {
    const commands = [];
    let closed = false;
    const session = {
        browserVersion: '0',
        client: {
            events: [],
            async command(method, params) {
                commands.push({ method, params });
                if (method === failOn) throw new Error(`stopped at ${method}`);
                if (method === 'browsingContext.getTree') return { contexts: [{ context: 'top', url: 'about:blank' }] };
                if (method === 'webExtension.install') return { extension: 'unexpected@test' };
                return {};
            }
        },
        capturedLines: () => [],
        logs: () => '',
        async close() { closed = true; }
    };
    return { session, commands, isClosed: () => closed };
}

function tempStage() {
    const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-fence-test-'));
    const stageDir = path.join(stageRoot, 'stage');
    fs.mkdirSync(stageDir);
    return { stageRoot, stageDir };
}

const FIREFOX_OPTS = {
    extensionUuid: firefoxSmoke.FIREFOX_OPTIONAL_HOST_UUID,
    geckodriver: '',
    headed: false,
    keepStage: false,
    startUrl: firefoxSmoke.DEFAULT_START_URL,
    timeoutMs: 10000
};

test('the Firefox WebExtension smoke stops before installing or loading YouTube when the fence is open', async () => {
    const fake = fakeFirefoxSession();
    const { stageRoot, stageDir } = tempStage();
    let provedIn = null;
    await assert.rejects(
        firefoxSmoke.runAutomatedFirefoxSmoke(FIREFOX_OPTS, 'firefox.exe', stageRoot, stageDir, { manifest_version: 3 }, {
            startFirefoxSession: async () => fake.session,
            proveCompanionFence: async (client, context) => {
                provedIn = context;
                throw new Error('The companion fence is open in Firefox: port 9751');
            }
        }),
        /The companion fence is open in Firefox: port 9751/
    );
    assert.equal(provedIn, 'top');
    const methods = fake.commands.map(({ method }) => method);
    assert.ok(!methods.includes('webExtension.install'), 'the extension never reached the profile');
    assert.ok(!fake.commands.some(({ params }) => /youtube\.com/.test(params?.url || '')), 'YouTube never loaded');
    assert.equal(fake.isClosed(), true);
    assert.equal(fs.existsSync(stageRoot), false);
});

test('the Firefox WebExtension smoke proves the fence before it installs the extension', async () => {
    const fake = fakeFirefoxSession();
    const { stageRoot, stageDir } = tempStage();
    const order = [];
    const session = {
        ...fake.session,
        client: {
            ...fake.session.client,
            command: async (method, params) => {
                order.push(method);
                return fake.session.client.command(method, params);
            }
        }
    };
    await assert.rejects(
        firefoxSmoke.runAutomatedFirefoxSmoke(FIREFOX_OPTS, 'firefox.exe', stageRoot, stageDir, { manifest_version: 3 }, {
            startFirefoxSession: async () => session,
            proveCompanionFence: async () => { order.push('proveCompanionFence'); return { blocked: 18 }; }
        }),
        /unexpected extension id/
    );
    assert.ok(order.indexOf('proveCompanionFence') > -1);
    assert.ok(order.indexOf('proveCompanionFence') < order.indexOf('webExtension.install'));
    assert.equal(fs.existsSync(stageRoot), false);
});

test('the manual web-ext lane carries the fence prefs and refuses to start next to a running downloader', async () => {
    const args = firefoxSmoke.buildWebExtRunArgs('stage', 'firefox.exe', firefoxSmoke.parseArgs(['--headed', '--manual-optional-hosts']));
    const prefArgs = args.filter((arg, index) => args[index - 1] === '--pref');
    for (const [name, value] of Object.entries(fence.firefoxCompanionFencePrefs())) {
        assert.ok(prefArgs.includes(`${name}=${value}`), name);
    }
    await assert.rejects(firefoxSmoke.assertNoCompanionListening(async () => [9751]), /companion port 9751/);
    await assert.doesNotReject(firefoxSmoke.assertNoCompanionListening(async () => []));
});

for (const [name, run] of [['runManager', managerSmoke.runManager], ['runTamperedManager', managerSmoke.runTamperedManager]]) {
    test(`userscript-manager ${name} proves the fence before installing the manager`, async () => {
        let fixtureClosed = false;
        const fake = fakeFirefoxSession();
        let provedIn = null;
        await assert.rejects(
            run(
                { id: 'tampermonkey', name: 'Tampermonkey', extensionId: 'firefox@tampermonkey.net' },
                { geckodriver: '', headed: false, timeoutMs: 10000 },
                'firefox.exe',
                'C:/tmp/tampermonkey.xpi',
                {
                    startFixtureServer: async () => ({
                        baseUrl: 'http://127.0.0.1:43123',
                        requests: [],
                        close: async () => { fixtureClosed = true; }
                    }),
                    startFirefoxSession: async () => fake.session,
                    proveCompanionFence: async (client, context) => {
                        provedIn = context;
                        throw new Error('The companion fence is open in Firefox: port 9761');
                    }
                }
            ),
            /The companion fence is open in Firefox: port 9761/
        );
        assert.equal(provedIn, 'top');
        assert.ok(!fake.commands.some(({ method }) => method === 'webExtension.install'));
        assert.equal(fixtureClosed, true);
        assert.equal(fake.isClosed(), true);
    });
}

test('the userscript settings smoke launches fenced on about:blank and loads its fixture only after the proof', async () => {
    const args = settingsSmoke.settingsBrowserArgs('profile', 9333);
    assert.ok(args.includes(fence.companionFenceArgs()[0]), 'Chromium maps the companion ports away');
    assert.equal(args.at(-1), 'about:blank');
    assert.ok(!args.some((arg) => arg.startsWith('file:')), 'the fixture is not a launch URL');

    const sent = [];
    const client = { send: async (method, params) => { sent.push({ method, params }); } };
    await assert.rejects(
        settingsSmoke.openFixtureBehindFence(client, 'file:///C:/stage/fixture.html', async () => {
            throw new Error('The companion fence is open in Chromium: port 9771');
        }),
        /port 9771/
    );
    assert.deepEqual(sent, [], 'no fixture navigation after a failed proof');

    const order = [];
    const summary = await settingsSmoke.openFixtureBehindFence(
        { send: async (method, params) => { order.push(`${method} ${params.url}`); } },
        'file:///C:/stage/fixture.html',
        async () => { order.push('prove'); return { blocked: 18 }; }
    );
    assert.deepEqual(summary, { blocked: 18 });
    assert.deepEqual(order, ['prove', 'Page.navigate file:///C:/stage/fixture.html']);
});
