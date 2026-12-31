'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    createDownloadUIFeature,
    formatByteSize,
    normalizeDownloadHealthSnapshot,
    companionApiMismatchFromError,
    summarizeFormatProbe,
    DOWNLOAD_HEALTH_SCHEMA_VERSION,
    AUTO_START_RETRY_BUDGET,
} = require('../extension/features/download-ui');
const { waitForCondition } = require('./helpers/async');
const { sources, userscriptBundles } = require('./helpers/source');
const remoteListScope = require('../extension/core/remote-list-scope');

const fixture = JSON.parse(fs.readFileSync(
    path.join(__dirname, 'fixtures', 'download-health-v2.json'),
    'utf8'
));

test('a companion that refuses this extension is named, not reported as offline', () => {
    // The downloader answers /download with 426 and explains itself in the
    // body. extensionFetchJson throws on a 426, and rethrowing sent the user
    // to the CONNECTION-error handler, which offers to repair a downloader
    // that is running fine.
    const refusal = Object.assign(new Error('HTTP 426'), {
        response: { status: 426 },
        data: {
            error: 'This Astra Deck speaks API 1; Astra Downloader 2.9.0 needs at least 2.',
            code: 'client-api-too-old',
            api: 2,
            minimumClientApi: 2,
            remediation: 'Update the Astra Deck browser extension.',
        },
    });

    const mismatch = companionApiMismatchFromError(refusal);
    assert.equal(mismatch.error_code, 'client-api-too-old');
    assert.equal(mismatch.minimumClientApi, 2);
    assert.equal(mismatch.companionApi, 2);
    assert.equal(mismatch.next_action, 'update-extension');
    assert.match(mismatch.error, /needs at least 2/);
    assert.equal(mismatch.advice, 'Update the Astra Deck browser extension.');

    assert.equal(companionApiMismatchFromError(null), null);
    assert.equal(
        companionApiMismatchFromError(Object.assign(new Error('HTTP 500'), {
            response: { status: 500 },
        })),
        null,
        'only a 426 is the handshake refusal',
    );
    assert.equal(
        companionApiMismatchFromError(Object.assign(new Error('HTTP 426'), {
            response: { status: 426 },
            data: { code: 'something-else' },
        })),
        null,
        'a 426 raised for another reason must not be renamed',
    );

    const bare = companionApiMismatchFromError(Object.assign(new Error('HTTP 426'), {
        response: { status: 426 },
    }));
    assert.equal(bare.error_code, 'client-api-too-old');
    assert.equal(bare.minimumClientApi, null,
        'a refusal with no parseable body still gets the named state');
});

test('versioned downloader health crosses the UI boundary without diagnostics or echoed tokens', () => {
    const normalized = normalizeDownloadHealthSnapshot({
        ...fixture,
        token: 'echoed-by-legacy-health'
    }, {
        token: 'native-channel-token',
        tokenSource: 'native'
    });

    assert.equal(DOWNLOAD_HEALTH_SCHEMA_VERSION, 2);
    assert.equal(normalized.schemaVersion, 2);
    assert.equal(normalized.token, 'native-channel-token');
    assert.equal(normalized.tokenSource, 'native');
    assert.equal(normalized.ytDlpVersion, '2026.07.04');
    assert.equal(normalized.javascriptRuntime.ejsReady, true);
    assert.equal(Object.hasOwn(normalized, 'recentErrors'), false);
    assert.equal(Object.hasOwn(normalized, 'updateRecovery'), false);
    assert.deepEqual(normalized.ffmpegCapabilities, { version: '7.1.1', current: true });
    // The companion still reports a PO-token provider it no longer uses.
    assert.equal(Object.hasOwn(normalized, 'poTokenProvider'), false);
    assert.equal(normalizeDownloadHealthSnapshot(fixture, {}).tokenSource, null);
    // A newer companion API is compatible. Astra Downloader 2.18 reports API 3
    // and still accepts API 1 clients; calling that "newer than this
    // extension" told users with a current downloader to update Astra Deck.
    const newer = normalizeDownloadHealthSnapshot({ ...fixture, api: 3, minimumClientApi: 1 }, {});
    assert.equal(newer.clientApiTooOld, undefined);
    assert.equal(newer.api, 3);
    assert.equal(newer.ytDlpVersion, '2026.07.04');
    assert.equal(normalizeDownloadHealthSnapshot({ ...fixture, api: 9 }, {}).api, 9,
        'a companion that predates minimumClientApi accepts every client');
    assert.equal(
        normalizeDownloadHealthSnapshot({ ...fixture, api: 3, minimumClientApi: DOWNLOAD_HEALTH_SCHEMA_VERSION }, {}).api,
        3,
        'a minimum this extension meets is compatible',
    );
    // Only the companion's own minimum makes this extension too old.
    assert.deepEqual(
        normalizeDownloadHealthSnapshot({ ...fixture, api: 4, minimumClientApi: DOWNLOAD_HEALTH_SCHEMA_VERSION + 1 }, {}),
        { clientApiTooOld: true, api: 4, minimumClientApi: DOWNLOAD_HEALTH_SCHEMA_VERSION + 1 },
    );
    assert.equal(normalizeDownloadHealthSnapshot({ ...fixture, api: 3, minimumClientApi: 'two' }, {}).api, 3,
        'an unreadable minimum is treated as the default of 1');
    assert.equal(normalizeDownloadHealthSnapshot({ ...fixture, api: 0 }, {}), null);
    assert.equal(normalizeDownloadHealthSnapshot({ ...fixture, api: 'two' }, {}), null);
    assert.equal(normalizeDownloadHealthSnapshot({ ...fixture, service: 'other', token_required: false }, {}), null);
});

class FakeElement {
    constructor() {
        this.children = [];
        this.dataset = {};
        this.style = {};
        this.attributes = new Map();
        this.isConnected = true;
        this.className = '';
        this.classList = { contains: (name) => this.className.split(/\s+/).includes(name) };
    }

    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    appendChild(child) { this.children.push(child); return child; }
    replaceChildren(...children) { this.children = [...children]; }
    addEventListener() {}
    remove() { this.isConnected = false; }
}

test('download health polling and navigation teardown use a deterministic lifecycle boundary', async () => {
    const previousDocument = globalThis.document;
    const timeouts = new Map();
    const intervals = new Map();
    let nextTimerId = 1;
    let navRule = null;
    let removedRule = null;
    let fetchCalls = 0;
    const anchor = {
        nextElementSibling: null,
        insertAdjacentElement(_position, element) {
            this.nextElementSibling = element;
        }
    };
    globalThis.document = {
        visibilityState: 'visible',
        querySelector: () => anchor,
        createElement: () => new FakeElement()
    };

    try {
        const feature = createDownloadUIFeature({
            isWatchPagePath: () => true,
            requestNativeDownloaderToken: async () => ({ token: 'native-channel-token' }),
            extensionFetchJson: async () => {
                fetchCalls += 1;
                return { data: fixture };
            },
            injectStyle: () => new FakeElement(),
            addNavigateRule: (_id, callback) => { navRule = callback; },
            removeNavigateRule: (id) => { removedRule = id; },
            setTimeoutFn(callback, delay) {
                const id = nextTimerId++;
                timeouts.set(id, { callback, delay });
                return id;
            },
            clearTimeoutFn: (id) => { timeouts.delete(id); },
            setIntervalFn(callback, delay) {
                const id = nextTimerId++;
                intervals.set(id, { callback, delay });
                return id;
            },
            clearIntervalFn: (id) => { intervals.delete(id); }
        });
        const panel = feature.downloadHealthPanel;
        panel.init();

        await waitForCondition(() => panel._container?.children.length >= 5);
        assert.deepEqual([...intervals.values()].map((entry) => entry.delay), [30000]);
        assert.ok(panel._container.children.some((pill) => pill.textContent === 'Auth: native'));
        assert.ok(panel._container.children.some((pill) => pill.textContent === 'yt-dlp: 2026.07.04'));

        navRule();
        const staleNavigationCallback = [...timeouts.values()][0].callback;
        assert.deepEqual([...timeouts.values()].map((entry) => entry.delay), [1500]);
        const callsBeforeDestroy = fetchCalls;
        panel.destroy();
        assert.equal(removedRule, 'downloadHealthPanel');
        assert.equal(timeouts.size, 0);
        assert.equal(intervals.size, 0);

        staleNavigationCallback();
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(fetchCalls, callsBeforeDestroy, 'a queued navigation callback must not resurrect polling after destroy');
    } finally {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});

test('the health pills treat a newer companion API as compatible and name only a minimum this extension misses', async () => {
    const previousDocument = globalThis.document;
    globalThis.document = { createElement: () => new FakeElement() };
    const render = async (health) => {
        const feature = createDownloadUIFeature({
            requestNativeDownloaderToken: async () => ({ token: 'native-channel-token' }),
            extensionFetchJson: async () => ({ data: health }),
        });
        const panel = feature.downloadHealthPanel;
        panel._container = new FakeElement();
        await panel._render();
        return {
            pills: panel._container.children.map((pill) => pill.textContent),
            mismatch: feature.MediaDLManager._apiMismatch,
        };
    };
    try {
        // Astra Downloader 2.18: API 3, still accepting API 1 clients.
        const current = await render({ ...fixture, api: 3, minimumClientApi: 1 });
        assert.equal(current.mismatch, null, 'a newer companion must not arm the update-the-extension prompt');
        assert.ok(current.pills.includes('yt-dlp: 2026.07.04'), current.pills.join(' | '));
        assert.ok(!current.pills.some((text) => /newer than this extension/.test(text)), current.pills.join(' | '));

        const strict = await render({ ...fixture, api: 4, minimumClientApi: DOWNLOAD_HEALTH_SCHEMA_VERSION + 1 });
        assert.deepEqual(strict.pills, ['Downloader: newer than this extension']);
        assert.equal(strict.mismatch.error_code, 'client-api-too-old');
        assert.equal(strict.mismatch.minimumClientApi, DOWNLOAD_HEALTH_SCHEMA_VERSION + 1);
        assert.equal(strict.mismatch.companionApi, 4);
    } finally {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});

test('Cobalt fallback delegates a valid self-hosted request to the background contract', async () => {
    const previousCore = globalThis.YTKitCore;
    const toasts = [];
    const diagnostics = [];
    const requests = [];
    const opened = [];
    globalThis.YTKitCore = { ...(previousCore || {}), ...remoteListScope };

    try {
        const feature = createDownloadUIFeature({
            appState: {
                settings: {
                    githubFullProfile: true,
                    downloadCobaltInstance: 'https://cobalt.example.net/'
                }
            },
            getProfileExportMode: () => 'github-full',
            requestCobaltDownload: async (...args) => {
                requests.push(args);
                return {
                    ok: true,
                    data: { status: 'redirect', url: 'https://media.example.net/video.mp4' }
                };
            },
            openExternalUrl: async (url) => { opened.push(url); },
            showToast: (...args) => toasts.push(args),
            DiagnosticLog: { record: (...args) => diagnostics.push(args) }
        });
        feature.MediaDLManager.check = async () => ({ ok: false });

        await feature.downloadCobaltFallback._trigger();

        assert.equal(requests.length, 1, 'the UI must use the dedicated background contract once');
        assert.deepEqual(opened, ['https://media.example.net/video.mp4']);
        assert.match(toasts[0]?.[0] || '', /opened media URL/i);
        assert.equal(diagnostics.length, 0);
    } finally {
        if (previousCore === undefined) delete globalThis.YTKitCore;
        else globalThis.YTKitCore = previousCore;
    }
});

test('Cobalt fallback rejects the public service before the background contract', async () => {
    const previousCore = globalThis.YTKitCore;
    const toasts = [];
    const diagnostics = [];
    let requested = false;
    globalThis.YTKitCore = { ...(previousCore || {}), ...remoteListScope };

    try {
        const feature = createDownloadUIFeature({
            appState: {
                settings: {
                    githubFullProfile: true,
                    downloadCobaltInstance: 'https://api.cobalt.tools/'
                }
            },
            getProfileExportMode: () => 'github-full',
            requestCobaltDownload: async () => {
                requested = true;
                return { ok: false };
            },
            showToast: (...args) => toasts.push(args),
            DiagnosticLog: { record: (...args) => diagnostics.push(args) }
        });
        feature.MediaDLManager.check = async () => ({ ok: false });

        await feature.downloadCobaltFallback._trigger();

        assert.equal(requested, false);
        assert.match(toasts[0]?.[0] || '', /self-hosted Cobalt HTTPS origin/i);
        assert.match(diagnostics[0]?.[1] || '', /public-instance/);
    } finally {
        if (previousCore === undefined) delete globalThis.YTKitCore;
        else globalThis.YTKitCore = previousCore;
    }
});

// Regression: a stale/legacy downloader (e.g. an old YTYT-Downloader) can
// answer /health on 9751 — the companion's primary port — without being Astra
// Downloader. The extension must reject it by service identity, keep probing,
// adopt the real companion on a fallback port, and record the shadowing server
// so the repair prompt can name it instead of failing generically.
test('a non-Astra server squatting the primary port is skipped and recorded', async () => {
    // Legacy YTYT-Downloader health shape: no service/api/name, no token_required,
    // no port — but a token + status:ok, exactly what fooled older builds.
    const legacyHealth = { status: 'ok', downloads: 0, token: 'legacy-token', version: '4.1.0' };
    const realHealth = { ...fixture, port: 9761 };

    const feature = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: 'native-token' }),
        extensionFetchJson: async ({ url }) => {
            if (url.includes(':9751/')) return { data: legacyHealth };
            if (url.includes(':9761/')) return { data: realHealth };
            throw new Error('ECONNREFUSED');
        },
    });
    const mgr = feature.MediaDLManager;

    const result = await mgr.check(true);
    assert.equal(result.ok, true, 'should adopt the real companion despite the squatter');
    assert.equal(result.port, 9761, 'must fall through to the fallback port');
    assert.equal(mgr._foreignServer && mgr._foreignServer.port, 9751);
    assert.equal(mgr._foreignServer && mgr._foreignServer.version, '4.1.0');

    // And when ONLY the squatter is present, report not-installed but still
    // surface which port is shadowed.
    const shadowOnly = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: null, error: 'no native host' }),
        extensionFetchJson: async ({ url }) => {
            if (url.includes(':9751/')) return { data: legacyHealth };
            throw new Error('ECONNREFUSED');
        },
    });
    const shadowResult = await shadowOnly.MediaDLManager.check(true);
    assert.equal(shadowResult.ok, false);
    assert.deepEqual(shadowResult.foreignServer, { port: 9751, version: '4.1.0' });
});

// A download initiated while the companion is stopped must fire mediadl://start
// and adopt the server once it comes up — the "start it on download" path.
test('initiating a download auto-starts a stopped companion via mediadl://start', async () => {
    let started = false;
    const protocolCalls = [];
    const realHealth = { ...fixture, port: 9751 };
    const feature = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: 'native-token' }),
        openProtocol: (uri) => { protocolCalls.push(uri); if (uri === 'mediadl://start') started = true; },
        showToast: () => {},
        extensionFetchJson: async ({ url }) => {
            // Server is down until the protocol launch flips `started`.
            if (!started) throw new Error('ECONNREFUSED');
            if (url.includes(':9751/')) return { data: realHealth };
            throw new Error('ECONNREFUSED');
        },
    });
    const result = await feature.MediaDLManager.tryAutoStart(AUTO_START_RETRY_BUDGET);
    assert.deepEqual(protocolCalls, ['mediadl://start'], 'must launch the companion via its registered protocol');
    assert.equal(result.ok, true, 'must adopt the server once it responds');
    assert.equal(result.port, 9751);
});

// No native host and nothing on any port is also what an unpacked or
// not-yet-paired copy sees when Astra Downloader is installed but stopped.
// The download button used to read that as "never installed" and say so
// without launching it.
test('a download with no native host launches the companion once before calling it not installed', async () => {
    let running = false;
    let paired = false;
    const protocolCalls = [];
    const toasts = [];
    const downloads = [];
    const feature = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: null, error: 'Specified native messaging host not found.' }),
        getExtensionRuntimeId: () => 'abcdefghijklmnopabcdefghijklmnop',
        openProtocol: (uri) => { protocolCalls.push(uri); if (uri === 'mediadl://start') running = true; },
        showToast: (message) => toasts.push(String(message)),
        storageRead: (key, fallback) => (key === 'ytkit_mediadl_prompt_dismissed' ? true : fallback),
        extensionFetchJson: async ({ url, method }) => {
            const target = new URL(url);
            if (!running || target.port !== '9751') throw new Error('ECONNREFUSED');
            if (target.pathname === '/health') {
                return { data: { ...fixture, port: 9751, ...(paired ? { token: 'paired-origin-token' } : {}) } };
            }
            if (target.pathname === '/pair-extension' && method === 'POST') {
                paired = true;
                return { data: { ok: true, paired: true } };
            }
            if (target.pathname === '/download') {
                downloads.push(url);
                return { response: { status: 202, responseText: '{}' }, data: { error: 'fixture' } };
            }
            throw new Error('unexpected ' + url);
        },
    });

    await feature.ytKitDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);

    assert.deepEqual(protocolCalls, ['mediadl://start'], 'the installed companion is started before anything else');
    assert.equal(downloads.length, 1, 'the download goes to the companion that started');
    assert.ok(!toasts.some((text) => /Install Astra Downloader/.test(text)), toasts.join(' | '));

    // The launch stays once per page: a second click with the companion gone
    // again reports it as not installed without another launch or wait.
    running = false;
    await feature.ytKitDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);
    assert.deepEqual(protocolCalls, ['mediadl://start']);
    assert.ok(toasts.some((text) => /Install Astra Downloader to enable downloads/.test(text)), toasts.join(' | '));
});

// The statuses Astra Downloader's DownloadManager actually sets
// (download.py DOWNLOAD_RUNNING_STATES). The panel looked for a `processing`
// no companion sends and had no entry for `transcribing` at all.
test('download progress labels every companion stage and keeps polling through a long transcription', async () => {
    const { fakeTreeDocument } = require('./helpers/monolith');
    const statuses = [
        'downloading', 'merging', 'extracting', 'trimming',
        ...Array(10).fill('transcribing'),
        'complete',
    ];
    const seen = [];
    let panelState = null;
    const originalDocument = globalThis.document;
    const realTimeout = globalThis.setTimeout;
    globalThis.document = fakeTreeDocument(() => null);
    try {
        const feature = createDownloadUIFeature({
            supportsPopover: () => false,
            extensionFetchJson: async ({ url }) => {
                assert.match(url, /\/status\/job1$/);
                panelState ||= globalThis.document.querySelector('.ytkit-dl-progress__state');
                if (seen.length) seen[seen.length - 1].label = panelState?.textContent;
                const status = statuses[seen.length] || 'complete';
                seen.push({ status, label: null });
                return { data: { status, progress: 99.9 } };
            },
        });
        // Every re-poll fires at once, so ten transcribing polls take no time.
        globalThis.setTimeout = (fn) => { queueMicrotask(fn); return 0; };
        feature.showDownloadProgress('job1', 'tok', false);
        for (let i = 0; i < 80 && seen.length < statuses.length; i += 1) {
            await new Promise((resolve) => setImmediate(resolve));
        }
    } finally {
        globalThis.setTimeout = realTimeout;
        globalThis.document = originalDocument;
    }

    const labelFor = (status) => [...new Set(seen.filter((entry) => entry.status === status).map((entry) => entry.label))];
    assert.deepEqual(labelFor('downloading'), ['Downloading']);
    // Each stage reads as itself, not as one shared Finishing.
    assert.deepEqual(labelFor('merging'), ['Merging']);
    assert.deepEqual(labelFor('extracting'), ['Extracting Audio']);
    assert.deepEqual(labelFor('trimming'), ['Trimming']);
    assert.deepEqual(labelFor('transcribing'), ['Generating Subtitles']);
    assert.equal(seen.length, statuses.length, 'a transcription that outlasts eight polls is still followed to the end');
    assert.equal(panelState?.textContent, 'Complete');
});

test('all normal and recovery auto-start paths use the documented cold-start budget', () => {
    assert.equal(AUTO_START_RETRY_BUDGET, 8);
    const moduleSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );
    const monolithSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'),
        'utf8'
    );
    assert.match(moduleSource, /tryAutoStart\(retries = AUTO_START_RETRY_BUDGET\)/);
    const callArgs = [...moduleSource.matchAll(/(?:this|MediaDLManager)\.tryAutoStart\(([^)\n]+)\)/g)]
        .map((match) => match[1].trim());
    assert.ok(callArgs.length >= 4, 'module should cover the initial, recovery, and UI retry paths');
    assert.ok(callArgs.every((arg) => arg === 'AUTO_START_RETRY_BUDGET'
        || arg === 'likelyNeverInstalled ? 2 : AUTO_START_RETRY_BUDGET'));
    // The other caller was the inline settings-panel copy in ytkit.js, retired
    // on 2026-10-06. The module's panel takes the default, which is the budget.
    const panelSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'),
        'utf8'
    );
    assert.match(panelSource, /MediaDLManager\.tryAutoStart\(\)/);
    assert.doesNotMatch(monolithSource, /\.tryAutoStart\(/);

    // The userscript used to ship a SEPARATE GM downloader implementation, so
    // this fix had to be hand-ported, and the pin that was supposed to protect
    // it excluded the file, leaving the cold-start timeout live for every
    // userscript user. A ~12s cold start of the one-file companion exe does not
    // fit in a 4/5-retry budget. The userscript is generated from extension/
    // now, so the budget above is its budget as long as it ships these files.
    for (const file of ['features/download-ui/index.js', 'ytkit.js', 'features/settings-panel/index.js']) {
        assert.ok(userscriptBundles(file), `the userscript must run ${file}, not a copy with its own budget`);
    }

    // The settings-panel module reinstated the short budget at its own
    // "Start service" button while its ytkit.js twin had been fixed — the
    // module is the shipping path, so the timeout was live.
    const settingsPanelSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'),
        'utf8'
    );
    assert.doesNotMatch(settingsPanelSource, /tryAutoStart\(\s*[45]\s*\)/,
        'the settings panel must not pass a short retry budget');
    assert.doesNotMatch(`${moduleSource}\n${monolithSource}`, /tryAutoStart\(\s*[45]\s*\)/);
});

// The userscript twins of three extension fixes (localized watch-page action
// hooks, clearing a per-channel speed reset to 1x, focused mode on watch pages
// only) were never hand-ported, and a test here pinned the copies. There are no
// twins now: the userscript runs ytkit.js, which the test above holds it to.
// The fixes themselves are covered where they live, in
// tests/selector-localization.test.js ("watch and nav hooks put structural
// selectors before English fallbacks") and tests/ytkit-logic-fixes.test.js
// ("perChannelSpeed removes 1x overrides ..." and "focusedMode is limited to
// watch pages ...").

test('standalone userscript never falls through to public Cobalt APIs', () => {
    // Every generated file: the host and the libraries that hold the code.
    const userscriptSource = sources.userscript;
    const main = fs.readFileSync(path.join(__dirname, '..', 'YTKit.user.js'), 'utf8');
    const metadata = main.slice(0, main.indexOf('// ==/UserScript=='));
    const retiredHosts = [
        'cobalt-api.meowing.de',
        'cobalt-backend.canine.tools',
        'kityune.imput.net',
        'nachos.imput.net',
        'sunny.imput.net',
        'blossom.imput.net',
        'capi.3kh0.net',
        'downloadapi.stuff.solutions',
    ];

    assert.doesNotMatch(metadata, /@connect\s+.*cobalt/i,
        'userscript metadata must not grant a public Cobalt request channel');
    for (const host of retiredHosts) {
        assert.equal(userscriptSource.includes(host), false,
            `userscript runtime must not carry the retired public instance ${host}`);
    }
    assert.doesNotMatch(userscriptSource, /_cobaltApiInstances|_tryCobaltApiDownload|_resolveCobaltApiUrl/,
        'automatic community-instance failover must stay deleted');

    // The hand-written userscript had its own navigation-only "Web Downloader
    // URL" fallback (the cobaltUrl setting). The schema retired cobaltUrl with
    // the v4.0.0 download rebuild, and the generated userscript runs the
    // extension's Cobalt fallback instead: a self-hosted instance only, the
    // public service refused before any request is made. The two Cobalt tests
    // above drive exactly that path, so here the userscript is held to
    // shipping it.
    for (const file of ['features/download-ui/index.js', 'core/remote-list-scope.js', 'background.js']) {
        assert.ok(userscriptBundles(file), `the userscript must run the extension's Cobalt path, including ${file}`);
    }
});

test('quality ladder rungs the companion cannot honor are rejected', () => {
    // The static ladder promised 4K on a 720p upload and 480p on a video whose
    // lowest stream is 1080p. yt-dlp's cascade silently downloads something
    // else in both cases, so the picker looked like it worked.
    const probe = {
        formats: [
            { format_id: '137', has_video: true, has_audio: false, height: 1080 },
            { format_id: '136', has_video: true, has_audio: false, height: 720 },
            { format_id: '140', has_video: false, has_audio: true, height: 0 },
        ],
    };
    const summary = summarizeFormatProbe(probe);
    assert.deepEqual(summary.heights, [1080, 720]);
    assert.equal(summary.maxHeight, 1080);
    assert.equal(summary.minHeight, 720);
    assert.equal(summary.formatCount, 3, 'audio-only entries still count as formats');
    assert.equal(summary.canHonor('best'), true, 'Best is always honorable');
    assert.equal(summary.canHonor('1080'), true);
    assert.equal(summary.canHonor('720'), true);
    assert.equal(summary.canHonor('2160'), false, 'nothing at or above 4K exists');
    assert.equal(summary.canHonor('1440'), false);
    assert.equal(summary.canHonor('480'), false, 'no stream is at or below 480p');
});

test('a probe with no video streams honors nothing but Best', () => {
    const summary = summarizeFormatProbe({ formats: [{ has_video: false, has_audio: true, height: 0 }] });
    assert.deepEqual(summary.heights, []);
    assert.equal(summary.maxHeight, 0);
    assert.equal(summary.canHonor('best'), true);
    assert.equal(summary.canHonor('1080'), false);
    // Malformed payloads must not throw on the way to the status line.
    assert.equal(summarizeFormatProbe(null).formatCount, 0);
    assert.equal(summarizeFormatProbe({ formats: 'nope' }).formatCount, 0);
});

test('quality size estimates use reported muxed or video-plus-audio sizes', () => {
    const summary = summarizeFormatProbe({
        formats: [
            { format_id: '137', has_video: true, has_audio: false, height: 1080, filesize: 1000 },
            { format_id: '136', has_video: true, has_audio: false, height: 720, filesize: 600 },
            { format_id: '140', has_video: false, has_audio: true, height: 0, filesize: 200 },
            { format_id: '18', has_video: true, has_audio: true, height: 480, filesize: 700 },
        ],
    });

    assert.equal(summary.qualitySizes.best.bytes, 1200,
        'Best should account for the largest separate video/audio path');
    assert.equal(summary.qualitySizes['2160'].bytes, 1200);
    assert.equal(summary.qualitySizes['1080'].bytes, 1200);
    assert.equal(summary.qualitySizes['720'].bytes, 800,
        '720p should use the largest eligible separate path');
    assert.equal(summary.qualitySizes['480'].bytes, 700,
        '480p should use the reported muxed stream');
    assert.equal(summary.qualitySizes['480'].approximate, false);
    assert.equal(formatByteSize(summary.qualitySizes.best.bytes), '1.17 KB');
});

test('a size the companion flags as estimated reads as approximate', () => {
    const summary = summarizeFormatProbe({
        formats: [
            // Astra Downloader repeats an estimated size in filesize_approx.
            { format_id: '18', has_video: true, has_audio: true, height: 480, filesize: 500, filesize_approx: 500 },
            // A raw yt-dlp row with two different numbers is exact.
            { format_id: '22', has_video: true, has_audio: true, height: 720, filesize: 900, filesize_approx: 950 },
            // Only an estimate.
            { format_id: '37', has_video: true, has_audio: true, height: 1080, filesize_approx: 1500 },
        ],
    });
    assert.deepEqual({ ...summary.qualitySizes['480'] }, { bytes: 500, approximate: true });
    assert.deepEqual({ ...summary.qualitySizes['720'] }, { bytes: 900, approximate: false });
    assert.deepEqual({ ...summary.qualitySizes['1080'] }, { bytes: 1500, approximate: true });
});

test('quality size estimates stay unavailable when the companion reports no size', () => {
    const summary = summarizeFormatProbe({
        formats: [
            { format_id: '137', has_video: true, has_audio: false, height: 1080, tbr: 4200 },
            { format_id: '140', has_video: false, has_audio: true, height: 0, abr: 128 },
        ],
    });

    for (const value of ['best', '2160', '1440', '1080', '720', '480']) {
        assert.equal(summary.qualitySizes[value], null, `${value} must not be guessed from bitrate`);
    }
});

test('format estimate cache reports companion failures as unavailable', async () => {
    const feature = createDownloadUIFeature({
        extensionFetchJson: async () => { throw new Error('connection refused'); },
    });
    feature.MediaDLManager.check = async () => ({ ok: false });

    await assert.rejects(
        feature.downloadFormatEstimates.probe('video-id', 'https://www.youtube.com/watch?v=video-id'),
        /Downloader not running/
    );
    const entry = feature.downloadFormatEstimates.get('video-id');
    assert.equal(entry.status, 'unavailable');
    assert.equal(entry.summary, null);
});

test('the quality row probes the companion /formats endpoint', () => {
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );
    const start = source.indexOf('const applyFormatProbe');
    assert.ok(start > -1, 'the popup must apply a format probe');
    const block = source.slice(start, start + 4000);
    assert.match(block, /MediaDLManager\.baseUrl\(\) \+ '\/formats'/,
        'the probe must call the companion endpoint that already ships');
    assert.match(block, /'X-Auth-Token': status\.token/,
        'the probe must authenticate like every other companion call');
    assert.match(block, /summarizeFormatProbe\(probe\)/,
        'availability must come from the shared, tested helper');
});

test('playback stats consumes the shared per-video quality estimate cache', () => {
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'),
        'utf8'
    );
    const start = source.indexOf("id: 'playbackStatsOverlay'");
    assert.ok(start > -1, 'playbackStatsOverlay must exist');
    const block = source.slice(start, start + 7000);
    assert.match(block, /downloadFormatEstimates/);
    assert.match(block, /qualitySizes/);
    assert.match(block, /playbackStatsDataUnavailable/);
    assert.match(block, /estimateStore\.probe/);
});
