'use strict';

// "Check for a fix" and "Report this" on a broken feature: one signed check,
// then a report the user reads in full before its GitHub link exists.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { fakeTreeDocument, loadDeclarations } = require('./helpers/monolith');
const { buildFeatureHealthReport, buildProblemReport, problemReportUrl } = require('../extension/core/feature-health.js');

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');
const ALL_KINDS = ['runtime', 'budget', 'selector', 'selector-fallback', 'selector-canary', 'anti-adblock', 'api', 'known-issue', 'new-kind'];
const context = { id: 'stickyVideo', name: 'Theater Split', version: '4.114.0', browser: 'Chrome 161', pageType: 'watch',
    names: { surfaces: ['feedCard', 'watch'], services: ['Return YouTube Dislike'] } };

test('a report says what broke in Astra\'s own words', () => {
    const noticed = (reason) => Object.fromEntries(buildProblemReport({ ...context, reasons: [reason] })).noticed;
    assert.equal(noticed({ kind: 'runtime', detail: 'TypeError: x is null' }), 'Stopped with a TypeError');
    assert.equal(noticed({ kind: 'selector', surface: 'feedCard' }), 'Not found on the page: feedCard');
    assert.equal(noticed({ kind: 'selector-canary', surfaces: ['feedCard', 'watch'], youtubeClientVersion: '2.20261222.01.00' }),
        'Changed in YouTube 2.20261222.01.00: feedCard, watch');
    assert.equal(noticed({ kind: 'api', service: 'Return YouTube Dislike' }), 'Not answering: Return YouTube Dislike');
    assert.equal(noticed({ kind: 'anti-adblock', playbackState: 'stalled' }), 'YouTube showed its ad blocker warning, playback stalled');
    assert.deepEqual(buildProblemReport({ ...context, source: 'bisect', reasons: [] }), [
        ['feature', 'Theater Split (stickyVideo)'],
        ['noticed', 'The feature bisect blamed it: the problem stopped with this one off'],
        ['page', 'watch'],
        ['version', '4.114.0'],
        ['browser', 'Chrome 161']
    ]);
});

test('no video, channel, address, key or thrown text can reach a report', () => {
    const secrets = ['dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '@somechannel', 'sk-ant-secret123', 'my.server.example', 'Some Channel'];
    for (const secret of secrets) {
        const poisoned = ALL_KINDS.map((kind) => ({
            kind, surface: secret, surfaces: [secret], service: secret, selector: secret,
            playbackState: secret, youtubeClientVersion: secret, detail: `TypeError: ${secret}`
        }));
        const url = problemReportUrl(buildProblemReport({
            ...context, reasons: poisoned, pageType: secret, version: secret, browser: `Chrome 161 ${secret}`
        }));
        assert.ok(!decodeURIComponent(url).includes(secret), `${secret} must not be in ${url}`);
    }
});

test('the link opens the shipped form and fills in fields the form has', () => {
    const report = buildProblemReport({ ...context, reasons: [{ kind: 'budget' }, { kind: 'selector', surface: 'watch' }] });
    const url = new URL(problemReportUrl(report));
    assert.equal(url.origin + url.pathname, 'https://github.com/SysAdminDoc/Astra-Deck/issues/new');
    const form = read('.github', 'ISSUE_TEMPLATE', url.searchParams.get('template'));
    const fields = [...form.matchAll(/^ {4}id: (\w+)$/gm)].map((match) => match[1]);
    for (const [field, value] of report) {
        assert.ok(fields.includes(field), `the form has no ${field} field to fill in`);
        assert.equal(url.searchParams.get(field), value);
    }
    assert.equal(url.searchParams.get('title'), '[Bug] Theater Split (stickyVideo)');
});

test('a paused feature is reported with its issue, even though its code never ran', () => {
    const [row] = buildFeatureHealthReport({ features: [{ id: 'stickyVideo', name: 'Theater Split', knownIssue: 412 }] }).features;
    assert.equal(row.knownIssue, 412);
    assert.equal(row.status, 'degraded');
    const [clean] = buildFeatureHealthReport({ features: [{ id: 'stickyVideo', knownIssue: null }] }).features;
    assert.equal(clean.knownIssue, null);
    assert.equal(clean.status, 'idle');
});

// ── The page's half ──

function loadCheck({ rules, notices = async () => null, apply = () => {} }) {
    const writes = [];
    const core = { SurfaceSelectors: { watch: ['#a'], feed: ['#b'] } };
    const asked = [];
    const api = loadDeclarations(['checkForFix'], {
        YTKitCore: core,
        SELECTOR_ASSET_SCHEDULE_KEY: 'schedule',
        refreshSelectorAsset: async () => { asked.push('rules'); apply(core); return rules(); },
        refreshFeatureDisableNotices: async (force) => { asked.push(['notices', force]); return notices(); },
        storageWriteJSON: async (key, value) => { writes.push([key, value]); }
    });
    return { api, writes, asked };
}

test('a check asks for both signed lists and says whether the rules changed', async () => {
    const same = loadCheck({
        rules: () => ({ ok: true }),
        apply: (core) => { core.SurfaceSelectors = { feed: ['#b'], watch: ['#a'] }; }
    });
    assert.deepEqual({ ...await same.api.checkForFix() }, { ok: true, error: null, updated: false },
        'the same rules in another order are not an update');
    assert.deepEqual([...same.asked], ['rules', ['notices', true]]);
    assert.equal(same.writes[0][0], 'schedule');
    assert.ok(same.writes[0][1].lastSuccessAt > 0, 'the check time is kept, so a reload leads to the report');

    const newer = loadCheck({
        rules: () => ({ ok: true }),
        apply: (core) => { core.SurfaceSelectors = { feed: ['#b2'], watch: ['#a'] }; }
    });
    assert.equal((await newer.api.checkForFix()).updated, true);
});

test('a check that can\'t get the rules says so and isn\'t recorded', async () => {
    const refused = loadCheck({ rules: () => ({ ok: false, error: 'Selector asset signature could not be verified.' }) });
    const result = await refused.api.checkForFix();
    assert.equal(result.ok, false);
    assert.match(result.error, /signature/);
    assert.equal(refused.writes.length, 0);

    const offline = loadCheck({
        rules: () => { throw new Error('Failed to fetch'); },
        notices: () => { throw new Error('Failed to fetch'); }
    });
    assert.equal((await offline.api.checkForFix()).ok, false);
});

// ── The popup's half ──

const health = (features = [], rulesCheckedAt = Date.now()) => ({ features, rulesCheckedAt, names: { surfaces: ['watch'], services: [] } });

function openPopup({ answer, tabUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }) {
    const document = fakeTreeDocument();
    const sent = [];
    const sandbox = vm.createContext({
        document, Date, URL, console: { warn() {} },
        ext: { tabs: {} }, manifestVersion: '4.114.0',
        t: (_key, fallback) => fallback,
        callExtensionApi: async () => [{ id: 7, url: tabUrl }],
        isSupportedInlinePanelUrl: (url) => url.startsWith('https://www.youtube.com/'),
        browserApi: { sendTabMessage: async (id, message) => { sent.push([id, message.type]); return answer(); } },
        describeFailureCause: () => 'You seem to be offline.',
        describeBisectPageType: (url) => (url.includes('/watch') ? 'watch' : 'other'),
        describeBrowserForReport: () => 'Chrome 161',
        logFailure() {}
    });
    sandbox.window = {
        YTKitCore: { buildProblemReport, problemReportUrl },
        YTKitBrowser: { readLocaleMessages: async () => ({ feature_stickyVideo_name: 'Theater Split' }) },
        __YTKIT_SETTINGS_SCHEMA__: { settingDisplayLabel: (id, t) => t(`feature_${id}_name`, id) }
    };
    vm.runInContext(read('extension', 'popup', 'problem-report.js'), sandbox);
    sandbox.noteFeatureHealthReport(health([], null));
    const controls = (id, source = 'health') => {
        const root = sandbox.createProblemControls({ id, source, reasons: [{ kind: 'selector', surface: 'watch' }], describedBy: `fh-name-${id}` });
        document.body.append(root);
        const [button, note, report] = root.children;
        const press = async () => {
            button.dispatchEvent({ type: 'click' });
            for (let turn = 0; turn < 12; turn += 1) await Promise.resolve();
        };
        return { root, button, note, report, press };
    };
    return { document, sandbox, sent, controls };
}

test('a broken row checks once, then shows the whole report before the link', async () => {
    const popup = openPopup({ answer: () => ({ ok: true, updated: false, report: health() }) });
    const first = popup.controls('stickyVideo');
    const second = popup.controls('returnDislike');
    assert.equal(first.button.textContent, 'Check for a fix');
    assert.equal(first.root.querySelectorAll('a').length, 0);

    await first.press();
    assert.deepEqual(popup.sent, [[7, 'YTKIT_CHECK_FOR_FIX']]);
    assert.equal(first.note.textContent, 'No fix yet. A report helps get one made.');
    assert.equal(first.button.textContent, 'Report this');
    assert.equal(second.button.textContent, 'Report this', 'one check covers every broken row');
    assert.equal(first.root.querySelectorAll('a').length, 0, 'no link before the report has been shown');

    await first.press();
    assert.equal(popup.sent.length, 1, 'reporting asks for nothing more');
    assert.equal(first.report.hidden, false);
    assert.equal(first.button.getAttribute('aria-expanded'), 'true');
    const shown = first.report.querySelectorAll('dd').map((node) => node.textContent);
    assert.deepEqual([...shown], ['Theater Split (stickyVideo)', 'Not found on the page: watch', 'watch', '4.114.0', 'Chrome 161']);
    const [link] = first.report.querySelectorAll('a');
    const carried = [...new URL(link.href).searchParams].filter(([key]) => !['template', 'title'].includes(key)).map(([, value]) => value);
    assert.deepEqual(carried, [...shown], 'the link carries what was shown and nothing else');
    assert.ok(!link.href.includes('dQw4w9WgXcQ'));

    await first.press();
    assert.equal(first.report.hidden, true);
    assert.equal(first.button.getAttribute('aria-expanded'), 'false');
});

test('newer rules ask for a reload, and the check still counts afterwards', async () => {
    const popup = openPopup({ answer: () => ({ ok: true, updated: true, report: health() }) });
    const row = popup.controls('stickyVideo');
    await row.press();
    assert.match(row.note.textContent, /Reload YouTube/);

    const reopened = openPopup({ answer: () => null });
    reopened.sandbox.noteFeatureHealthReport(health([], Date.now() - 60000));
    assert.equal(reopened.controls('stickyVideo').button.textContent, 'Report this');
    const nextDay = openPopup({ answer: () => null });
    nextDay.sandbox.noteFeatureHealthReport(health([], Date.now() - 86400000));
    assert.equal(nextDay.controls('stickyVideo').button.textContent, 'Check for a fix');
});

test('a known problem links its issue instead of asking for another report', async () => {
    const popup = openPopup({
        answer: () => ({ ok: true, updated: false, report: health([{ id: 'stickyVideo', knownIssue: 412 }]) })
    });
    const row = popup.controls('stickyVideo');
    row.button.focus();
    await row.press();
    assert.equal(row.button.hidden, true);
    const [link] = row.note.querySelectorAll('a');
    assert.equal(link.href, 'https://github.com/SysAdminDoc/Astra-Deck/issues/412');
    assert.ok(popup.document.activeElement === link, 'focus moves to the link, not to nowhere');
});

test('a failed check still leaves a way to report', async () => {
    const popup = openPopup({ answer: () => null });
    const row = popup.controls('stickyVideo');
    await row.press();
    assert.equal(row.note.textContent, 'Couldn\'t check for a fix. You seem to be offline.');
    assert.equal(row.button.textContent, 'Report this');
    assert.equal(row.button.getAttribute('aria-busy') ?? null, null);
});

test('a second row pressed during a check waits for the same answer', async () => {
    let finish;
    const popup = openPopup({ answer: () => new Promise((resolve) => { finish = resolve; }) });
    const first = popup.controls('stickyVideo');
    const second = popup.controls('returnDislike');
    await first.press();
    await second.press();
    for (const row of [first, second]) {
        assert.equal(row.note.textContent, 'Checking…');
        assert.equal(row.button.getAttribute('aria-busy'), 'true');
    }
    assert.equal(popup.sent.length, 1);
    finish({ ok: true, updated: false, report: health() });
    await new Promise((resolve) => setImmediate(resolve));
    for (const row of [first, second]) {
        assert.equal(row.note.textContent, 'No fix yet. A report helps get one made.');
        assert.equal(row.button.getAttribute('aria-busy') ?? null, null);
    }
});

test('without a YouTube tab the check waits instead of being used up', async () => {
    const popup = openPopup({ answer: () => null, tabUrl: 'https://example.com/' });
    const row = popup.controls('stickyVideo', 'bisect');
    await row.press();
    assert.equal(popup.sent.length, 0);
    assert.match(row.note.textContent, /Open a YouTube tab first/);
    assert.equal(row.button.textContent, 'Check for a fix');
});
