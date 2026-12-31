'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const {
    OBSERVED_REQUESTS,
    auditZeroAdRules,
    ruleCoversRequest
} = require('../scripts/check-zero-ad-rules');
const {
    CONTRACT,
    assertManagerFixture,
    buildIsolatedUserscript,
    chromiumManagerArgs,
    fixtureHtml: managerFixtureHtml,
    parseArgs: parseManagerSmokeArgs,
    readManagerFixtures,
    runManager,
    selectManagers
} = require('../scripts/smoke-userscript-managers');
const {
    ZERO_AD_RULESET_ID,
    assertPageSnapshot,
    firefoxWatchLinkNodeExpression,
    firefoxWatchLinkExpression,
    networkEventsForToken,
    parseArgs: parseFirefoxSmokeArgs
} = require('../scripts/smoke-firefox-webext');
const { removeTempTree, startFirefoxSession } = require('../scripts/firefox-webdriver');
const { LIBRARIES: USERSCRIPT_LIBRARIES } = require('../sync-userscript');

test('zero-ad static rules cover every request captured during live desktop reconnaissance', () => {
    const { failures, rules } = auditZeroAdRules();
    assert.deepEqual(failures, []);
    for (const request of OBSERVED_REQUESTS) {
        assert.ok(
            rules.some((rule) => ruleCoversRequest(rule, request)),
            `${request.url} must be blocked before the request leaves the browser`
        );
    }
});

test('zero-ad rules stay scoped away from media delivery', () => {
    const { rules } = auditZeroAdRules();
    const watchMediaRequest = {
        url: 'https://rr1---sn.example.googlevideo.com/videoplayback?id=video',
        initiator: 'https://www.youtube.com/watch?v=video',
        resourceType: 'media'
    };
    assert.equal(rules.some((rule) => ruleCoversRequest(rule, watchMediaRequest)), false);
});

test('Firefox live smoke requires enabled ruleset, collapsed shells, and intact desktop workflows', () => {
    assert.equal(ZERO_AD_RULESET_ID, 'astra_zero_ads');
    assert.doesNotThrow(() => assertPageSnapshot({
        rulesetState: 'enabled',
        astraTrigger: true,
        masthead: true,
        search: true,
        player: true,
        video: true,
        shells: [{ selector: '#player-ads', visible: 0, nonCollapsed: 0 }]
    }, 'watch'));
    assert.throws(() => assertPageSnapshot({
        rulesetState: 'unavailable',
        astraTrigger: true,
        masthead: true,
        search: true,
        player: true,
        video: true,
        shells: []
    }, 'watch'), /astra_zero_ads enabled/);
    assert.throws(() => assertPageSnapshot({
        rulesetState: 'enabled',
        astraTrigger: true,
        masthead: true,
        search: true,
        player: true,
        video: true,
        shells: [{ selector: '#player-ads', visible: 1, nonCollapsed: 1 }]
    }, 'watch'), /retained visible or non-collapsed ad space/);
});

test('Firefox watch navigation activates the visible title link instead of a player overlay', () => {
    const clicks = [];
    const makeLink = ({ href, text, title = false, owner = '' }) => ({
        href,
        textContent: text,
        click: () => clicks.push(text || owner),
        closest: () => owner || null,
        getBoundingClientRect: () => ({ width: 320, height: 180 }),
        matches: () => title
    });
    const playerOverlay = makeLink({
        href: 'https://www.youtube.com/watch?v=overlay',
        text: '',
        owner: 'ytd-player'
    });
    const thumbnail = makeLink({
        href: 'https://www.youtube.com/watch?v=thumbnail',
        text: ''
    });
    const title = makeLink({
        href: 'https://www.youtube.com/watch?v=title',
        text: 'Real search result',
        title: true
    });
    const result = vm.runInNewContext(firefoxWatchLinkExpression({ activate: true }), {
        document: { querySelectorAll: () => [playerOverlay, thumbnail, title] }
    });

    assert.equal(result.clicked, true);
    assert.equal(result.href, title.href);
    assert.deepEqual(clicks, ['Real search result']);
});

test('Firefox smoke exposes the same visible title link for a trusted pointer click', () => {
    const makeLink = ({ href, text, title = false, owner = '' }) => ({
        href,
        textContent: text,
        closest: () => owner || null,
        getBoundingClientRect: () => ({ width: 320, height: 180 }),
        matches: () => title
    });
    const playerOverlay = makeLink({
        href: 'https://www.youtube.com/watch?v=overlay',
        text: '',
        owner: 'ytd-player'
    });
    const title = makeLink({
        href: 'https://www.youtube.com/watch?v=title',
        text: 'Real search result',
        title: true
    });

    const result = vm.runInNewContext(firefoxWatchLinkNodeExpression(), {
        document: { querySelectorAll: () => [playerOverlay, title] }
    });

    assert.equal(result.href, title.href);
});

test('Firefox network evidence filters by the unique deterministic probe token', () => {
    const events = [
        { method: 'network.beforeRequestSent', params: { request: { url: 'https://example.test/other' } } },
        { method: 'network.beforeRequestSent', params: { request: { url: 'https://doubleclick.net/astra-token.gif' } } },
        { method: 'network.fetchError', params: { request: { url: 'https://doubleclick.net/astra-token.gif' } } }
    ];
    assert.deepEqual(networkEventsForToken(events, 0, 'astra-token'), events.slice(1));
    assert.deepEqual(networkEventsForToken(events, 2, 'astra-token'), events.slice(2));
});

test('Firefox smoke resettles the home runtime after its blocked-request probe', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-firefox-webext.js'), 'utf8');
    const probeIndex = source.indexOf('proveMatchingRequestBlocked');
    const settledIndex = source.indexOf("label: 'post-probe Firefox home runtime'");
    const snapshotIndex = source.indexOf("assertPageSnapshot(home, 'home')");

    assert.ok(probeIndex >= 0);
    assert.ok(settledIndex > probeIndex);
    assert.ok(snapshotIndex > settledIndex);
});

test('Firefox probe insertion tolerates a transient BiDi document handoff', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-firefox-webext.js'), 'utf8');
    const shellBlock = source.slice(
        source.indexOf('async function injectDeterministicAdShell'),
        source.indexOf('async function runAutomatedFirefoxSmoke')
    );
    const requestBlock = source.slice(
        source.indexOf('async function proveMatchingRequestBlocked'),
        source.indexOf('async function injectDeterministicAdShell')
    );

    assert.match(shellBlock, /return waitForJson\(/);
    assert.match(shellBlock, /Firefox deterministic ad-shell probe insertion/);
    assert.match(requestBlock, /await waitForJson\(/);
    assert.match(requestBlock, /Firefox deterministic blocked-request probe insertion/);
});

test('Firefox watch proof follows a new top-level result context when YouTube opens one', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-firefox-webext.js'), 'utf8');
    assert.match(source, /let watchContext;/);
    assert.match(source, /watchContext = await waitForContext\(/);
    assert.match(source, /new URL\(url\)\.pathname === '\/watch'/);
    assert.match(source, /watchNavigation: context === searchContext \? 'same-context' : 'new-context'/);
});

test('Firefox trusted clicks retry transient pointer handoffs before the DOM fallback', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'firefox-webdriver.js'), 'utf8');
    const clickBlock = source.slice(
        source.indexOf('async function clickElementExpression'),
        source.indexOf('async function waitForContext')
    );
    assert.match(clickBlock, /attempt <= 3/);
    assert.match(clickBlock, /document\.elementFromPoint/);
    assert.match(clickBlock, /method: 'pointer'/);
    assert.match(clickBlock, /method: 'dom-fallback'/);
});

test('Firefox WebDriver enables privileged userscript-manager installation', () => {
    const driverSource = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'firefox-webdriver.js'), 'utf8');
    const managerSource = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-userscript-managers.js'), 'utf8');
    assert.match(driverSource, /if \(options\.systemAccess\) args\.push\('--allow-system-access'\)/,
        'geckodriver 0.37.1+ requires the system-access flag at the driver process boundary');
    assert.match(managerSource, /systemAccess: true/,
        'the real userscript-manager lane must explicitly request trusted add-on install access');
    assert.match(managerSource, /button\.click\(\)/,
        'Firefox 155 requires the privileged manager page to invoke its own install handler');
    assert.doesNotMatch(managerSource, /clickElementExpression/,
        'WebDriver pointer commands do not support Firefox privileged extension pages');
    assert.doesNotMatch(driverSource, /remote-allow-system-access/,
        'geckodriver 0.37.1+ rejects the equivalent Firefox capability argument');
});

test('Firefox watch proof falls back to trusted Enter activation before giving up', () => {
    const smokeSource = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-firefox-webext.js'), 'utf8');
    const driverSource = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'firefox-webdriver.js'), 'utf8');
    assert.match(smokeSource, /pressEnterElementExpression\(client, context, watchNodeExpression\)/);
    assert.match(smokeSource, /method: 'keyboard-fallback'/);
    assert.match(driverSource, /async function pressEnterElementExpression/);
    assert.match(driverSource, /type: 'keyDown', value: '\\uE007'/);
});

test('real userscript-manager smoke pins both signed managers and keeps its shell-only contract honest', () => {
    const fixtures = readManagerFixtures();
    assert.deepEqual(fixtures.managers.map(({ id }) => id).sort(), ['tampermonkey', 'violentmonkey']);
    assert.ok(fixtures.managers.every(({ downloadUrl }) => downloadUrl.startsWith('https://addons.mozilla.org/')));
    assert.ok(fixtures.managers.every(({ sha256 }) => /^[a-f0-9]{64}$/.test(sha256)));
    assert.equal(CONTRACT, 'document-start-shells-only');

    const isolated = buildIsolatedUserscript(43123);
    assert.match(isolated, /@match\s+http:\/\/127\.0\.0\.1:43123\/\*/);
    // The userscript loads three @require libraries now, not one core. Every
    // one has to come from the local fixture server, or the manager fetches
    // the published tag and the smoke tests a build other than this tree's.
    // Each keeps its #sha256= pin, which the managers check against the bytes
    // the fixture server sends.
    for (const { file } of USERSCRIPT_LIBRARIES) {
        assert.match(isolated, new RegExp(`@require\\s+http://127\\.0\\.0\\.1:43123/${file.replace(/\./g, '\\.')}#sha256=[a-f0-9]{64}\\s`),
            `the isolated userscript must load ${file} from the fixture server`);
    }
    assert.deepEqual(Object.fromEntries(fixtures.managers.map(({ id, enforcesSri }) => [id, enforcesSri])),
        { tampermonkey: true, violentmonkey: false });
    assert.doesNotMatch(isolated, /@require\s+https:\/\//,
        'no @require may still point at the published tag');
    assert.match(isolated, /document-start-shells-only/);
    assert.doesNotMatch(isolated, /@updateURL/);
    assert.doesNotMatch(isolated, /@downloadURL/);
    assert.deepEqual(selectManagers(fixtures, ['tampermonkey']).map(({ id }) => id), ['tampermonkey']);
    assert.throws(() => selectManagers(fixtures, ['unknown']), /Unknown manager/);
});

test('the Chromium manager pin is the Web Store Tampermonkey from Google\'s update service', () => {
    const fixtures = readManagerFixtures();
    const [tampermonkey, beta] = fixtures.chromiumManagers;
    assert.deepEqual(fixtures.chromiumManagers.map(({ id }) => id), ['tampermonkey', 'tampermonkey-beta'],
        'stable, and the beta that carries 5.6\'s inline install');
    assert.equal(tampermonkey.extensionId, 'dhdgffkkebhmkfjojejmpbldmpobfkfo');
    assert.equal(beta.extensionId, 'gcalenpjmijncebpfijmoaglllgpjagf');
    assert.equal(tampermonkey.enforcesSri, true);
    assert.deepEqual(selectManagers(fixtures, [], 'chromium').map(({ extensionId }) => extensionId),
        [tampermonkey.extensionId, beta.extensionId]);
    assert.equal(selectManagers(fixtures, ['tampermonkey-beta'], 'chromium')[0].version, beta.version);
    assert.equal(selectManagers(fixtures, ['tampermonkey'])[0].extensionId, 'firefox@tampermonkey.net',
        'the Firefox lane, and smoke-private-window, keep reading the AMO builds');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-manager-fixtures-'));
    const variant = (mutate) => {
        const copy = structuredClone(fixtures);
        mutate(copy);
        const file = path.join(dir, `${Math.random().toString(16).slice(2)}.json`);
        fs.writeFileSync(file, JSON.stringify(copy));
        return file;
    };
    try {
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers[0].downloadUrl = copy.chromiumManagers[0].downloadUrl.replace('clients2.google.com', 'crx.example.com');
        })), /clients2\.google\.com\/service\/update2\/crx redirect for its own id/);
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers[0].downloadUrl = copy.chromiumManagers[0].downloadUrl.replace(tampermonkey.extensionId, 'a'.repeat(32));
        })), /for its own id/);
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers[0].sha256 = 'not-a-hash';
        })), /tampermonkey \(Chromium\) has an invalid SHA-256 pin/);
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers.push({ ...tampermonkey, id: 'violentmonkey' });
        })), /exactly Tampermonkey for Chromium/);
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers.push({ ...beta });
        })), /exactly Tampermonkey for Chromium/, 'a second beta pin is refused');
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers.shift();
        })), /exactly Tampermonkey for Chromium/, 'the beta never stands in for stable');
        assert.throws(() => readManagerFixtures(variant((copy) => {
            copy.chromiumManagers[1].downloadUrl = copy.chromiumManagers[1].downloadUrl.replace(beta.extensionId, tampermonkey.extensionId);
        })), /tampermonkey-beta \(Chromium\) must use .*for its own id/);
        assert.throws(() => readManagerFixtures(variant((copy) => {
            delete copy.chromiumManagers;
        })), /exactly Tampermonkey for Chromium/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }

    const lane = parseManagerSmokeArgs(['--browser', 'chromium', '--chromium', 'C:/cft/chrome.exe']);
    assert.equal(lane.browser, 'chromium');
    assert.equal(parseManagerSmokeArgs([]).browser, 'firefox', 'the default lane stays Firefox');
    assert.throws(() => parseManagerSmokeArgs(['--browser', 'safari']), /--browser must be one of/);
    const args = chromiumManagerArgs('C:/tmp/profile', 'C:/tmp/tm', 9333);
    assert.ok(args.includes('--load-extension=C:/tmp/tm') && args.includes('--headless=new'));
    assert.ok(args.some((arg) => arg.startsWith('--host-resolver-rules=')), 'Chromium maps the companion ports away');
    assert.equal(args.at(-1), 'about:blank');
});

test('Firefox smoke CLI separates live automation from the headed manual permission harness', () => {
    const live = parseFirefoxSmokeArgs(['--geckodriver', 'C:/tools/geckodriver.exe', '--timeout-ms', '12000']);
    assert.equal(live.geckodriver, 'C:/tools/geckodriver.exe');
    assert.equal(live.timeoutMs, 12000);
    assert.equal(live.manualOptionalHosts, false);
    const manager = parseManagerSmokeArgs(['--manager', 'violentmonkey', '--headed']);
    assert.deepEqual(manager.managers, ['violentmonkey']);
    assert.equal(manager.headed, true);
});

test('Chromium zero-ad smoke skips candidates without the MV3 DNR API', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-zero-ads-live.js'), 'utf8');
    assert.match(source, /declarativeNetRequest\?\.getEnabledRulesets/);
    assert.match(source, /DNR_UNAVAILABLE/);
    assert.match(source, /LOAD_EXTENSION_BLOCKED.*DNR_UNAVAILABLE/s);
});

test('Chromium zero-ad smoke pins its live watch fixture to a comment-capable video', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-zero-ads-live.js'), 'utf8');
    assert.match(source, /const LIVE_WATCH_FIXTURE_ID = '[A-Za-z0-9_-]{11}';/);
    assert.match(source, /search_query=\$\{LIVE_WATCH_FIXTURE_ID\}/);
    assert.match(source, /a\[href\*="\/watch\?v=\$\{LIVE_WATCH_FIXTURE_ID\}"\]/);
});

test('Chromium live smoke clicks and drags the Theater Split divider', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'smoke-zero-ads-live.js'), 'utf8');
    const start = source.indexOf('async function verifyTheaterSplitDividerInteraction');
    const end = source.indexOf('async function verifyWatchThemeSurfaces', start);
    const block = source.slice(start, end);

    assert.ok(start >= 0 && end > start);
    assert.match(block, /dispatchDividerClick\(client, initial\)/,
        'the live lane must click the open divider closed');
    assert.match(block, /dataset\.ytkitPanelState === 'closed'/,
        'the collapsed divider must remain visible as the reopening rail');
    assert.match(block, /dispatchDividerClick\(client, collapsed\)/,
        'the live lane must click the rail to restore comments');
    assert.match(block, /type: 'mouseMoved'[\s\S]{0,160}buttons: 1/,
        'the live lane must exercise a held pointer drag');
    assert.match(block, /resized\.rightWidth <= reopened\.rightWidth/,
        'the live lane must reject a drag that does not widen comments');
});

test('Firefox WebDriver cleanup retries a locked profile before failing', async () => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-firefox-cleanup-'));
    const originalRmSync = fs.rmSync;
    let attempts = 0;
    fs.rmSync = (target, options) => {
        attempts += 1;
        if (attempts < 3) {
            const error = new Error('simulated profile lock');
            error.code = 'EPERM';
            throw error;
        }
        return originalRmSync(target, options);
    };
    try {
        await removeTempTree(profile, 'test profile', { attempts: 4, retryDelayMs: 1 });
        assert.equal(attempts, 3);
        assert.equal(fs.existsSync(profile), false);
    } finally {
        fs.rmSync = originalRmSync;
        if (fs.existsSync(profile)) originalRmSync(profile, { recursive: true, force: true });
    }
});

test('a Firefox startup timeout is still the error when the profile will not delete', async () => {
    // geckodriver answers /status and then never creates the session, so the
    // fetch times out. That rejection is a DOMException with a read-only
    // message, and the cleanup note used to be appended to it in place.
    const originalFetch = globalThis.fetch;
    const originalRmSync = fs.rmSync;
    const originalMkdtempSync = fs.mkdtempSync;
    // A hung start is retried, and every attempt makes a profile the stubbed
    // delete leaves behind. Remember them all so none stay in the temp folder.
    const profiles = [];
    globalThis.fetch = async (url) => {
        if (String(url).endsWith('/status')) return new Response(JSON.stringify({ value: { ready: true } }));
        throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    };
    fs.mkdtempSync = (...args) => {
        const created = originalMkdtempSync(...args);
        profiles.push(created);
        return created;
    };
    fs.rmSync = () => {
        const error = new Error('simulated profile lock');
        error.code = 'EBUSY';
        throw error;
    };
    let failure = null;
    try {
        await startFirefoxSession({ geckodriver: process.execPath, firefox: process.execPath, startupTimeoutMs: 2000 });
    } catch (error) {
        failure = error;
    } finally {
        globalThis.fetch = originalFetch;
        fs.rmSync = originalRmSync;
        fs.mkdtempSync = originalMkdtempSync;
        for (const profile of profiles) {
            if (fs.existsSync(profile)) fs.rmSync(profile, { recursive: true, force: true });
        }
    }
    assert.ok(profiles.length > 0, 'the start made at least one profile');
    assert.ok(profiles.every((profile) => !fs.existsSync(profile)), 'no profile is left in the temp folder');
    assert.ok(failure, 'startup must fail');
    assert.match(failure.message, /aborted due to timeout/, 'the startup error is what gets reported');
    assert.match(failure.message, /profile cleanup failed: simulated profile lock/, 'with the cleanup failure after it');
});

test('userscript-manager smoke closes its fixture when Firefox startup fails', async () => {
    let fixtureClosed = false;
    await assert.rejects(
        runManager(
            { id: 'tampermonkey', name: 'Tampermonkey' },
            { geckodriver: '', headed: false, timeoutMs: 10000 },
            'C:/Program Files/Mozilla Firefox/firefox.exe',
            'C:/tmp/tampermonkey.xpi',
            {
                startFixtureServer: async () => ({
                    baseUrl: 'http://127.0.0.1:43123',
                    close: async () => { fixtureClosed = true; }
                }),
                startFirefoxSession: async () => { throw new Error('driver unavailable'); }
            }
        ),
        /driver unavailable/
    );
    assert.equal(fixtureClosed, true);
});

test('userscript-manager smoke fails when the signed-in account avatar is hidden (#51)', () => {
    const html = managerFixtureHtml('t');
    assert.match(html, /<ytd-topbar-menu-button-renderer[^>]*><button id="avatar-btn"[^>]*><yt-img-shadow[^>]*><img id="img" class="style-scope yt-img-shadow"[^>]*src="data:image\/gif;base64,/);
    assert.match(html, /<ytd-video-owner-renderer><yt-img-shadow[^>]*><img id="channel-avatar" class="style-scope yt-img-shadow"/);
    const collapsed = { display: 'none', visibility: 'visible', opacity: '1', width: 0, height: 0, loaded: false };
    const passing = () => ({
        contract: CONTRACT,
        ready: true,
        nativeUi: true,
        channelAvatarNative: { display: 'inline', visibility: 'visible', opacity: '1', width: 40, height: 40, loaded: true },
        initial: { ...collapsed },
        reinserted: { ...collapsed },
        accountAvatar: { display: 'inline', visibility: 'visible', opacity: '1', width: 32, height: 32, loaded: true },
        channelAvatar: { display: 'none', visibility: 'visible', opacity: '1', width: 0, height: 0, loaded: true },
        timeline: { contract: CONTRACT, contractObservedAt: 1 },
        masthead: true, search: true, player: true, video: true
    });
    const manager = { name: 'Violentmonkey' };
    assert.doesNotThrow(() => assertManagerFixture(manager, passing(), true));
    for (const account of [
        { display: 'none', width: 0, height: 0 },
        { opacity: '0' },
        { visibility: 'hidden' },
        { loaded: false }
    ]) {
        const state = passing();
        Object.assign(state.accountAvatar, account);
        assert.throws(() => assertManagerFixture(manager, state, true), /signed-in account avatar is not visible/);
    }
    const unguarded = passing();
    unguarded.channelAvatar.display = 'inline';
    assert.throws(() => assertManagerFixture(manager, unguarded, true), /channel avatar hide did not apply with native UI off/);
    const hiddenByDefault = passing();
    hiddenByDefault.nativeUi = false;
    assert.throws(() => assertManagerFixture(manager, hiddenByDefault, true), /native-UI default did not leave the channel avatar visible/);
});

test('release preparation gates the Chromium, live-chat, Firefox, and real-manager desktop contracts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    // smoke:light-surfaces joined the chain: it is the only check that reads
    // computed foreground against composited background in a real engine, and
    // the source-level light-theme gate was green while the Digital Wellbeing
    // card rendered at about 1.05:1.
    // smoke:main-bridge:live joined for the same reason: every unit test
    // passed while Chrome skipped the channel module in the MAIN world and
    // every MAIN-world feature read nothing on real pages.
    assert.equal(
        pkg.scripts['release:browser-smokes'],
        'npm run smoke:a11y && npm run smoke:light-surfaces && npm run smoke:theme-controls'
        + ' && npm run smoke:zero-ads:live && npm run smoke:main-bridge:live'
        + ' && npm run smoke:live-chat && npm run smoke:firefox && npm run smoke:userscript-managers -- --manager tampermonkey'
        + ' && npm run smoke:userscript-managers -- --browser chromium'
    );
    assert.match(pkg.scripts['release:prepare'], /npm run release:browser-smokes/);
    assert.match(pkg.scripts['release:prepare:no-crx'], /npm run release:browser-smokes/);
});
