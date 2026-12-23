'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    createDownloadUIFeature,
    AUTO_START_RETRY_BUDGET,
} = require('../../extension/features/download-ui');
const { fakeTreeDocument } = require('../helpers/monolith');

const LOCALES_ROOT = path.join(__dirname, '..', '..', 'extension', '_locales');
const LOCALES = fs.readdirSync(LOCALES_ROOT).filter((name) => fs.existsSync(path.join(LOCALES_ROOT, name, 'messages.json')));
const catalogue = (locale) => JSON.parse(fs.readFileSync(path.join(LOCALES_ROOT, locale, 'messages.json'), 'utf8'));
/** The extension's t() over one shipped catalogue. */
const translator = (messages) => (key, fallback) => messages[key]?.message ?? fallback;

const walk = (root) => {
    const all = [];
    (function visit(node) { all.push(node); for (const child of node.children || []) visit(child); })(root);
    return all;
};
const byClass = (root, name) => walk(root).find((node) => String(node.className).split(/\s+/).includes(name)) || null;

class FakeNode {
    constructor(tagName = 'div') {
        this.tagName = String(tagName).toUpperCase();
        this.children = [];
        this.parentNode = null;
        this.dataset = {};
        this.attributes = new Map();
        this.className = '';
        this.id = '';
        this.textContent = '';
        this.isConnected = true;
        this.listeners = new Map();
        this.classList = {
            add: (...names) => {
                const values = new Set(this.className.split(/\s+/).filter(Boolean));
                names.forEach((name) => values.add(name));
                this.className = Array.from(values).join(' ');
            },
            remove: (...names) => {
                const blocked = new Set(names);
                this.className = this.className.split(/\s+/).filter((name) => name && !blocked.has(name)).join(' ');
            },
            contains: (name) => this.className.split(/\s+/).includes(name),
        };
    }

    appendChild(child) {
        if (!child) return child;
        child.parentNode = this;
        child.isConnected = true;
        this.children.push(child);
        return child;
    }

    append(...children) {
        children.flat().forEach((child) => this.appendChild(child));
    }

    setAttribute(name, value) {
        this.attributes.set(name, String(value));
        if (name === 'id') this.id = String(value);
    }

    getAttribute(name) {
        return this.attributes.get(name) ?? null;
    }

    addEventListener(type, listener) {
        const handlers = this.listeners.get(type) || [];
        handlers.push(listener);
        this.listeners.set(type, handlers);
    }

    dispatchEvent(event) {
        for (const listener of this.listeners.get(event.type) || []) listener(event);
    }

    querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
    }

    querySelectorAll(selector) {
        const selectors = String(selector).split(',').map((value) => value.trim()).filter(Boolean);
        const matches = (node, query) => {
            if (query.startsWith('#')) return node.id === query.slice(1);
            if (query.startsWith('.')) return node.classList.contains(query.slice(1));
            return node.tagName.toLowerCase() === query.toLowerCase();
        };
        const found = [];
        const visit = (node) => {
            if (selectors.some((query) => matches(node, query))) found.push(node);
            node.children.forEach(visit);
        };
        this.children.forEach(visit);
        return found;
    }

    remove() {
        this.isConnected = false;
        if (this.parentNode) {
            this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
            this.parentNode = null;
        }
    }
}

class FakeDocument {
    constructor() {
        this.body = new FakeNode('body');
        this.head = new FakeNode('head');
    }

    createElement(tagName) {
        return new FakeNode(tagName);
    }

    getElementById(id) {
        return this.body.querySelector(`#${id}`) || this.head.querySelector(`#${id}`);
    }
}

test('download manager probes the cached port first, then the canonical fallback order', async () => {
    const calls = [];
    const feature = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: 'native-token' }),
        extensionFetchJson: async ({ url }) => {
            const port = Number(new URL(url).port);
            calls.push(port);
            if (port === 9791) {
                return {
                    data: {
                        service: 'astra-downloader',
                        token_required: true,
                        port,
                        version: '2.0.0',
                        downloads: 0,
                    },
                };
            }
            throw new Error('ECONNREFUSED');
        },
    });
    feature.MediaDLManager._port = 9781;

    const result = await feature.MediaDLManager.check(true);

    assert.deepEqual(calls, [9781, 9751, 9761, 9771, 9791]);
    assert.equal(result.ok, true);
    assert.equal(result.port, 9791);
    assert.equal(feature.MediaDLManager.baseUrl(), 'http://127.0.0.1:9791');
});

test('foreign downloader detection names the shadowing service in repair copy', async () => {
    const previousDocument = globalThis.document;
    globalThis.document = new FakeDocument();

    try {
        const feature = createDownloadUIFeature({
            extensionFetchJson: async ({ url }) => {
                if (url.includes(':9751/')) {
                    return { data: { status: 'ok', token: 'legacy-token', version: '4.1.0' } };
                }
                throw new Error('ECONNREFUSED');
            },
        });

        const result = await feature.MediaDLManager.check(true);
        assert.equal(result.ok, false);
        assert.deepEqual(result.foreignServer, { port: 9751, version: '4.1.0' });

        feature.MediaDLManager.showInstallPrompt('retry');
        const prompt = document.body.querySelector('#ytkit-mediadl-install-prompt');
        const description = prompt.querySelector('#ytkit-install-prompt-desc');
        assert.equal(prompt.dataset.mode, 'repair');
        assert.equal(prompt.dataset.state, 'error');
        assert.match(description.textContent, /port 9751/);
        assert.match(description.textContent, /version 4\.1\.0/);
        assert.match(description.textContent, /Startup apps/);
        assert.match(description.textContent, /start Astra Downloader/);
    } finally {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});

// Astra Downloader 2.18.1 and older pair an unpacked copy only while the user
// has Allow extension pairing open, and newer ones do the same with open
// pairing turned off. The repair prompt answered that 403 with "update it with
// Download setup", which changes nothing on a downloader that is current.
test('a downloader with pairing closed is answered with the button that opens it', async () => {
    const previousDocument = globalThis.document;
    globalThis.document = new FakeDocument();
    let pairingOpen = false;
    let paired = false;
    const toasts = [];
    const downloads = [];

    try {
        const feature = createDownloadUIFeature({
            requestNativeDownloaderToken: async () => ({ token: null, error: 'Specified native messaging host not found.' }),
            getExtensionRuntimeId: () => 'abcdefghijklmnopabcdefghijklmnop',
            showToast: (message) => toasts.push(String(message)),
            extensionFetchJson: async ({ url, method }) => {
                const target = new URL(url);
                if (target.port !== '9751') throw new Error('ECONNREFUSED');
                if (target.pathname === '/health') {
                    return {
                        data: {
                            service: 'astra-downloader',
                            api: 3,
                            minimumClientApi: 1,
                            token_required: true,
                            port: 9751,
                            version: '2.18.1',
                            nativeChannelRequired: true,
                            legacyTokenEcho: false,
                            ...(paired ? { token: 'paired-origin-token' } : {}),
                        },
                    };
                }
                if (target.pathname === '/pair-extension' && method === 'POST') {
                    if (!pairingOpen) {
                        const refusal = new Error('HTTP 403');
                        refusal.data = { ok: false, paired: false, code: 'extension-pairing-closed' };
                        throw refusal;
                    }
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
        const manager = feature.MediaDLManager;

        await feature.ytKitDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);

        assert.equal(manager._pairingClosed, true);
        assert.equal(downloads.length, 0);
        assert.ok(toasts.some((text) => /hasn.t paired with this copy.*Allow extension pairing/s.test(text)), toasts.join(' | '));
        assert.ok(!toasts.some((text) => /Download setup|Install Astra Downloader/.test(text)), toasts.join(' | '));
        const prompt = document.body.querySelector('#ytkit-mediadl-install-prompt');
        const description = prompt.querySelector('#ytkit-install-prompt-desc');
        assert.equal(prompt.dataset.mode, 'repair');
        assert.equal(prompt.dataset.state, 'error');
        assert.match(description.textContent, /open Browser extension and choose Allow extension pairing/);
        assert.doesNotMatch(description.textContent, /Download setup/);

        // The user opens pairing in the downloader: the next press pairs,
        // reads the token from /health and sends the download.
        pairingOpen = true;
        await feature.ytKitDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);

        assert.equal(manager._pairingClosed, false);
        assert.equal(downloads.length, 1);
    } finally {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});

// A refusal for any other reason keeps the update advice: a downloader too old
// to hand a paired copy its token is the case that advice was written for.
test('a downloader that withholds its token for another reason keeps the update advice', async () => {
    const toasts = [];
    const feature = createDownloadUIFeature({
        requestNativeDownloaderToken: async () => ({ token: null, error: 'Specified native messaging host not found.' }),
        getExtensionRuntimeId: () => 'abcdefghijklmnopabcdefghijklmnop',
        showToast: (message) => toasts.push(String(message)),
        extensionFetchJson: async ({ url, method }) => {
            const target = new URL(url);
            if (target.port !== '9751') throw new Error('ECONNREFUSED');
            if (target.pathname === '/health') {
                return {
                    data: {
                        service: 'astra-downloader',
                        token_required: true,
                        port: 9751,
                        version: '2.12.0',
                        nativeChannelRequired: true,
                    },
                };
            }
            if (target.pathname === '/pair-extension' && method === 'POST') return { data: { ok: true, paired: true } };
            throw new Error('unexpected ' + url);
        },
    });

    await feature.ytKitDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', false);

    assert.equal(feature.MediaDLManager._pairingClosed, false);
    assert.ok(toasts.some((text) => /private token.*Download setup/s.test(text)), toasts.join(' | '));
    assert.ok(!toasts.some((text) => /Allow extension pairing/.test(text)), toasts.join(' | '));
});

test('auto-start honors the full cold-start retry budget', async () => {
    const protocolCalls = [];
    const retryDelays = [];
    const feature = createDownloadUIFeature({
        openProtocol: (uri) => protocolCalls.push(uri),
        showToast: () => {},
    });
    let checkCalls = 0;
    feature.MediaDLManager.check = async () => {
        checkCalls += 1;
        return checkCalls === AUTO_START_RETRY_BUDGET + 1
            ? { ok: true, token: 'native-token', port: 9751 }
            : { ok: false };
    };

    const previousSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (callback, delay) => {
        retryDelays.push(delay);
        callback();
        return 1;
    };
    try {
        const result = await feature.MediaDLManager.tryAutoStart(AUTO_START_RETRY_BUDGET);
        assert.equal(result.ok, true);
    } finally {
        globalThis.setTimeout = previousSetTimeout;
    }

    assert.deepEqual(protocolCalls, ['mediadl://start']);
    assert.equal(checkCalls, AUTO_START_RETRY_BUDGET + 1);
    assert.deepEqual(retryDelays, Array(AUTO_START_RETRY_BUDGET).fill(1500));
});

test('every documented downloader error code keeps its recovery branch and copy', () => {
    const feature = createDownloadUIFeature();
    const expected = new Map([
        ['po-token-required', /PO token/i],
        ['po-provider-stale', /PO token/i],
        ['sabr-limited', /SABR/i],
        ['deno-runtime-missing', /Deno/i],
        ['deno-runtime-unsupported', /Deno|update/i],
        ['js-runtime-missing', /JavaScript runtime/i],
        ['js-runtime-unverified', /verified|repair/i],
        ['js-runtime-unsupported', /update|upgrade/i],
        ['ejs-runtime-not-ready', /readiness|repair/i],
        ['sign-in-required', /signed-in|Sign in/i],
        ['ffmpeg-missing-or-stale', /ffmpeg/i],
        ['network-unreachable', /network/i],
        // Names the fix rather than the mechanism: "verify the native host
        // registration" was accurate and useless to the reader who hit it.
        ['native-channel-required', /private token.*Download setup/is],
        ['extension-pairing-closed', /Allow extension pairing/],
    ]);

    for (const [code, pattern] of expected) {
        const failure = feature.classifyDownloaderFailureResponse({ error_code: code });
        assert.equal(failure.code, code);
        assert.match(`${failure.message} ${failure.advice}`, pattern);
        assert.equal(typeof failure.nextAction, 'string');
        assert.ok(failure.nextAction.length > 0);
        assert.match(failure.tone, /^#/);
        assert.ok(failure.duration > 0);
    }
});

const FAILURE_CODES = [
    'client-api-too-old', 'po-token-required', 'po-provider-stale', 'sabr-limited',
    'deno-runtime-missing', 'deno-runtime-unsupported', 'js-runtime-missing', 'js-runtime-unverified',
    'js-runtime-unsupported', 'ejs-runtime-not-ready', 'sign-in-required', 'ffmpeg-missing-or-stale',
    'network-unreachable', 'native-channel-required', 'userscript-pairing-required', 'extension-pairing-closed',
];
const failureKey = (code) => 'dlFailure' + code.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('');

// The failure copy was a table of English strings, so the toast, the failed
// card and the repair prompt read English in every locale.
test('every downloader failure reads its message and advice from the catalogue', () => {
    const en = catalogue('en');
    // English is what it was: the catalogue and the in-code fallback agree.
    const english = createDownloadUIFeature();
    for (const code of FAILURE_CODES) {
        const failure = english.classifyDownloaderFailureResponse({ error_code: code });
        assert.equal(failure.message, en[failureKey(code)].message, code);
        assert.equal(failure.advice, en[`${failureKey(code)}Advice`].message, code);
    }
    assert.equal(english.classifyDownloaderFailureResponse({ error_code: 'not-a-known-code' }).advice,
        en.dlFailureFallbackAdvice.message);

    for (const locale of LOCALES.filter((name) => name !== 'en')) {
        const messages = catalogue(locale);
        const feature = createDownloadUIFeature({ t: translator(messages) });
        for (const code of FAILURE_CODES) {
            const failure = feature.classifyDownloaderFailureResponse({ error_code: code });
            const messageKey = failureKey(code);
            assert.equal(failure.message, messages[messageKey].message, `${locale} ${code}`);
            assert.equal(failure.advice, messages[`${messageKey}Advice`].message, `${locale} ${code}`);
            assert.notEqual(failure.message, en[messageKey].message, `${locale} ${code} is still English`);
            assert.notEqual(failure.advice, en[`${messageKey}Advice`].message, `${locale} ${code} advice is still English`);
        }
        const unknown = feature.classifyDownloaderFailureResponse({ error_code: 'not-a-known-code' });
        assert.equal(unknown.advice, messages.dlFailureFallbackAdvice.message, locale);
    }
});

// Astra Downloader runs yt-dlp without plugins, so a PO-token provider started
// by hand changes nothing. Both messages used to tell people to run one, and
// the health row warned "PO Token: not running" on every computer.
test('no failure message or health pill sends anyone to a PO-token provider', async () => {
    for (const locale of LOCALES) {
        const text = FAILURE_CODES
            .flatMap((code) => [failureKey(code), `${failureKey(code)}Advice`])
            .map((key) => catalogue(locale)[key].message)
            .join('\n');
        assert.doesNotMatch(text, /4416|bgutil|pot-provider/i, locale);
    }

    const previousDocument = globalThis.document;
    globalThis.document = fakeTreeDocument(() => null);
    try {
        for (const poTokenProvider of [{ ok: false }, { ok: true, port: 4416 }]) {
            const health = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'download-health-v2.json'), 'utf8'));
            const feature = createDownloadUIFeature({
                requestNativeDownloaderToken: async () => ({ token: 'native-channel-token' }),
                extensionFetchJson: async () => ({ data: { ...health, poTokenProvider } }),
            });
            const panel = feature.downloadHealthPanel;
            panel._container = globalThis.document.createElement('div');
            await panel._render();
            const pills = panel._container.children.map((pill) => pill.textContent);
            assert.ok(pills.includes('yt-dlp: 2026.07.04'), pills.join(' | '));
            assert.ok(!pills.some((text) => /PO.?Token/i.test(text)), pills.join(' | '));
        }
    } finally {
        globalThis.document = previousDocument;
    }
});

/** Open one progress card and answer its first /status poll with `status`. */
async function pollProgressCard(status, { t } = {}) {
    const realSetTimeout = globalThis.setTimeout;
    const previousDocument = globalThis.document;
    const timers = [];
    const toasts = [];
    const prompts = [];
    globalThis.document = fakeTreeDocument(() => null);
    globalThis.setTimeout = (_callback, ms) => { timers.push(ms); return 0; };
    try {
        const feature = createDownloadUIFeature({
            ...(t ? { t } : {}),
            showToast: (message) => toasts.push(String(message)),
            extensionFetchJson: async () => ({ data: status }),
        });
        feature.MediaDLManager.showInstallPrompt = (mode) => { prompts.push(mode); return null; };
        feature.showDownloadProgress('job1', 'tok', false);
        for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
        const panel = globalThis.document.body.children.find((node) => node.id === 'ytkit-dl-progress-job1');
        return { panel, timers, toasts, prompts };
    } finally {
        globalThis.setTimeout = realSetTimeout;
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
}

test('a failed download card shows the localized failure, not the companion text', async () => {
    const de = catalogue('de');
    const { panel, toasts } = await pollProgressCard(
        { status: 'failed', error_code: 'sign-in-required', error: 'Sign in to confirm you are not a bot' },
        { t: translator(de) }
    );
    const expected = `${de.dlFailureSignInRequired.message} ${de.dlFailureSignInRequiredAdvice.message}`;
    assert.equal(byClass(panel, 'ytkit-dl-progress__status-copy').textContent, expected);
    assert.deepEqual(toasts, [expected]);
});

// Astra Downloader's /status values (download.py). `status` names merging,
// extracting, trimming and transcribing; embedding arrives as `step` only.
// The card read Finishing for every one of them.
test('the progress card names each stage Astra Downloader reports', async () => {
    const de = catalogue('de');
    const cases = [
        [{ status: 'downloading', step: 'downloading' }, 'dlProgressStateDownloading'],
        [{ status: 'merging', step: 'merging' }, 'dlProgressStateMerging'],
        [{ status: 'extracting', step: 'extracting' }, 'dlProgressStateExtracting'],
        [{ status: 'merging', step: 'embedding' }, 'dlProgressStateEmbedding'],
        [{ status: 'downloading', step: 'embedding' }, 'dlProgressStateEmbedding'],
        [{ status: 'trimming', step: 'embedding' }, 'dlProgressStateTrimming'],
        [{ status: 'transcribing', step: 'merging' }, 'dlProgressStateTranscribing'],
        // A playlist's next video downloads while `status` still says merging.
        [{ status: 'merging', step: 'downloading' }, 'dlProgressStateDownloading'],
        // Companions older than `step`.
        [{ status: 'merging' }, 'dlProgressStateMerging'],
        [{ status: 'extracting' }, 'dlProgressStateExtracting'],
        // A stage this build cannot name.
        [{ status: 'converting' }, 'dlProgressStateFinishing'],
    ];
    for (const [status, key] of cases) {
        const { panel } = await pollProgressCard({ ...status, progress: 99.5 }, { t: translator(de) });
        const label = `${status.status}/${status.step || '-'}`;
        assert.equal(panel.dataset.state, 'active', label);
        assert.equal(byClass(panel, 'ytkit-dl-progress__state').textContent, de[key].message, label);
    }
    const labels = ['Merging', 'Extracting', 'Embedding', 'Trimming', 'Transcribing', 'Finishing', 'Downloading']
        .map((name) => de[`dlProgressState${name}`].message);
    assert.equal(new Set(labels).size, labels.length, 'every stage reads differently');

    // English is the in-code fallback.
    const { panel } = await pollProgressCard({ status: 'extracting', step: 'extracting', progress: 100 });
    assert.equal(byClass(panel, 'ytkit-dl-progress__state').textContent, 'Extracting Audio');
});

test('a download cancelled in Astra Downloader reads Cancelled, not as a failure', async () => {
    for (const t of [undefined, translator(catalogue('de'))]) {
        const { panel, timers, toasts, prompts } = await pollProgressCard(
            { status: 'cancelled', step: 'cancelled', progress: 42, title: 'Clip', error: 'Cancelled by user.' },
            { t }
        );
        const messages = t ? catalogue('de') : catalogue('en');
        assert.equal(byClass(panel, 'ytkit-dl-progress__state').textContent, messages.dlProgressStateCancelled.message);
        assert.equal(byClass(panel, 'ytkit-dl-progress__status-copy').textContent, messages.dlProgressCancelledCopy.message);
        assert.notEqual(panel.dataset.state, 'error');
        assert.equal(byClass(panel, 'ytkit-dl-progress__announcer').getAttribute('aria-live'), 'polite');
        assert.equal(byClass(panel, 'ytkit-dl-progress__actions').hidden, true, 'no Repair downloader button');
        assert.deepEqual(prompts, [], 'no repair prompt');
        assert.deepEqual(toasts, []);
        const fill = byClass(panel, 'ytkit-dl-progress__fill');
        assert.equal(fill.classList.contains('is-error'), false);
        assert.equal(fill.style.width, '0%');
        assert.equal(byClass(panel, 'ytkit-dl-progress__title').textContent, 'Clip');
        assert.ok(timers.includes(8000), 'the card closes itself like the other quiet outcomes');
    }
});

test('the pairing-closed repair prompt and its Check again note are localized', async () => {
    const previousDocument = globalThis.document;
    const realSetTimeout = globalThis.setTimeout;
    globalThis.document = new FakeDocument();
    try {
        const de = catalogue('de');
        const feature = createDownloadUIFeature({ t: translator(de), showToast: () => {} });
        const manager = feature.MediaDLManager;
        manager._pairingClosed = true;
        manager.showInstallPrompt('retry');

        const prompt = document.body.querySelector('#ytkit-mediadl-install-prompt');
        const description = prompt.querySelector('#ytkit-install-prompt-desc');
        assert.equal(description.textContent,
            `${de.dlFailureExtensionPairingClosed.message} ${de.dlFailureExtensionPairingClosedAdvice.message}`);

        // Check again re-probes, still finds pairing closed, and says what to do.
        manager.tryAutoStart = async () => {
            manager._pairingClosed = true;
            return { ok: false };
        };
        const recheck = prompt.querySelectorAll('button').find((button) => (
            button.querySelector('.ytkit-install-prompt__btn-label')?.textContent === de.dlInstallCheckAgain.message
        ));
        assert.ok(recheck, 'the Check again button carries its localized label');
        globalThis.setTimeout = () => 0;
        await recheck.onclick();
        const note = prompt.querySelector('.ytkit-install-prompt__note');
        assert.equal(note.textContent, de.dlFailureExtensionPairingClosedAdvice.message);
        // The note names the button by the label the reader sees on it.
        assert.ok(note.textContent.includes(de.dlInstallCheckAgain.message), note.textContent);
    } finally {
        globalThis.setTimeout = realSetTimeout;
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});

test('pairing advice names Astra Downloader\'s buttons the way its own window shows them', () => {
    // The user reads this advice and then looks for the button in Astra
    // Downloader, whose window is translated too (2.19.x,
    // astra_downloader/translations/*.ts). Its Browser extension page is
    // translated in every locale; the two pairing buttons only in German.
    const ASTRA_DOWNLOADER_LABELS = {
        ar: ['امتداد المتصفح'],
        de: ['Browser-Erweiterung', 'Userscript koppeln', 'Erweiterungskopplung erlauben'],
        es: ['Extensión del navegador'],
        fr: ['Extension du navigateur'],
        it: ['Estensione del browser'],
        ja: ['ブラウザー拡張機能'],
        ko: ['브라우저 확장 프로그램'],
        pt_BR: ['Extensão do navegador'],
        ru: ['Расширение браузера'],
        zh_CN: ['浏览器扩展']
    };
    const pageKeys = ['dlFailureUserscriptPairingRequiredAdvice', 'dlFailureExtensionPairingClosedAdvice', 'dlInstallUserscriptPairDesc'];
    for (const locale of LOCALES.filter((name) => name !== 'en')) {
        const labels = ASTRA_DOWNLOADER_LABELS[locale];
        assert.ok(labels, `${locale} needs Astra Downloader's labels in this table`);
        const messages = catalogue(locale);
        for (const key of pageKeys) {
            const text = messages[key].message;
            assert.ok(text.includes(labels[0]), `${locale} ${key} must name the page as Astra Downloader does: ${text}`);
            assert.ok(!text.includes('Browser extension'), `${locale} ${key} still names the page in English`);
        }
        if (locale === 'de') {
            assert.ok(messages.dlFailureUserscriptPairingRequiredAdvice.message.includes(labels[1]));
            assert.ok(messages.dlInstallUserscriptNotPairedHint.message.includes(labels[1]));
            assert.ok(messages.dlFailureExtensionPairingClosedAdvice.message.includes(labels[2]));
        }
    }
});

test('download panel labels read as what is known, not as failures', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const source = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'features', 'download-ui', 'index.js'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    // Every quality chip read "Size unavailable" before the downloader had
    // been asked anything. With no estimate a chip is just its quality.
    assert.doesNotMatch(source, /dlPopupQualitySizeUnavailable/);
    assert.match(source, /if \(!size\) \{\s*chip\.textContent = option\.label;/);
    // "Downloader not running" and "Default" are statuses, not folder paths,
    // so only a real path takes the monospace face.
    assert.equal((source.match(/dirDisplay\.textContent\s*=/g) || []).length, 1,
        'every save-to write goes through setDirText so it carries its kind');
    assert.match(source, /dirDisplay\.dataset\.kind = isPath \? 'path' : 'status'/);
    assert.match(css, /\.ytkit-dl-popup__dir-path\[data-kind="status"\]\s*\{\s*font-family:\s*inherit;/);
});
