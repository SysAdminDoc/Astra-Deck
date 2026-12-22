'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

// ── Pass 1A: Security & cross-boundary regressions ──────────────────────────

test('userscript host isolates internal and credential storage keys from chrome.storage.local', async () => {
    const store = new Map([
        ['__astraDeck.grantedOrigins', ['https://api.example.com/*']],
        ['ytkit:ai-credential:openai', { apiKey: 'sk-secret-123' }],
        ['ytSuiteSettings', { sponsorBlock: true }]
    ]);
    const loc = {
        href: 'https://www.youtube.com/',
        hostname: 'www.youtube.com',
        pathname: '/',
        origin: 'https://www.youtube.com'
    };
    const sandbox = {
        console: { log() {}, warn() {}, error() {}, info() {} },
        URL,
        TextEncoder,
        TextDecoder,
        Date,
        Map,
        Set,
        Promise,
        performance: { now: () => 0 },
        setTimeout: () => 0,
        clearTimeout: () => {},
        location: loc,
        ASTRA_DECK_BUILD: {
            version: '4.113.0',
            profile: 'github-full',
            requiredModules: [],
            entryModules: [],
            locales: ['en'],
            messages: { en: {} },
            css: { early: '' },
            modules: { backgroundCore: [], bridgeToken: '', mainWorld: '', runtime: [], liveChat: [] },
            manifest: { version: '4.113.0', optional_host_permissions: [] }
        },
        GM_getValue: (k, d) => (store.has(k) ? store.get(k) : d),
        GM_setValue: (k, v) => {
            if (k === 'failKey') throw new Error('quota exceeded');
            store.set(k, v);
        },
        GM_deleteValue: (k) => { store.delete(k); },
        GM_listValues: () => Array.from(store.keys()),
        GM_xmlhttpRequest: () => {},
        GM_info: { script: { version: '4.113.0', connects: [] } },
        document: {
            readyState: 'complete',
            documentElement: { setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, appendChild() {} },
            head: { appendChild() {} },
            createElement: () => ({ setAttribute() {}, textContent: '', style: {} }),
            addEventListener() {},
            dispatchEvent() {}
        },
        window: { location: loc, addEventListener() {} }
    };
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    vm.runInNewContext(read('userscript', 'host.js'), sandbox, { filename: 'userscript/host.js' });

    const local = sandbox.chrome.storage.local;
    const all = await local.get(null);
    assert.equal(Object.prototype.hasOwnProperty.call(all, 'ytkit:ai-credential:openai'), false,
        'storage.local.get(null) must not leak plaintext AI credentials');
    assert.equal(Object.prototype.hasOwnProperty.call(all, '__astraDeck.grantedOrigins'), false,
        'storage.local.get(null) must not expose internal permission keys');
    assert.deepEqual(JSON.parse(JSON.stringify(all.ytSuiteSettings)), { sponsorBlock: true });

    // Attempt to forge granted origins or overwrite a credential via storage.local.set
    await local.set({
        '__astraDeck.grantedOrigins': ['https://evil.example/*'],
        'ytkit:ai-credential:openai': { apiKey: 'forged' },
        userPref: 42
    });
    assert.deepEqual(store.get('__astraDeck.grantedOrigins'), ['https://api.example.com/*']);
    assert.deepEqual(store.get('ytkit:ai-credential:openai'), { apiKey: 'sk-secret-123' });
    assert.equal((await local.get('userPref')).userPref, 42);

    // Atomic rollback when a multi-key write fails mid-batch
    await local.set({ a: 1 });
    await assert.rejects(() => local.set({ a: 2, failKey: 'boom' }), /quota exceeded/);
    assert.equal((await local.get('a')).a, 1, 'failed batch write must roll back earlier keys');

    // storage.local.clear() must preserve credentials and internal keys
    await local.clear();
    assert.equal(store.has('ytkit:ai-credential:openai'), true, 'clear() must preserve AI credentials');
    assert.equal(store.has('__astraDeck.grantedOrigins'), true, 'clear() must preserve internal keys');
    assert.equal((await local.get('userPref')).userPref, undefined);

    // Filmot provider must be supported in userscript credential menu providers
    assert.match(read('userscript', 'host.js'), /CREDENTIAL_PROVIDERS\s*=\s*Object\.freeze\(\[[^\]]*'filmot'[^\]]*\]\)/);
});

test('background proxy scopes raw.githubusercontent.com to Astra Deck and prefixes CON.tar.gz', () => {
    const bg = read('extension', 'background.js');
    assert.match(bg, /raw\.githubusercontent\.com[\s\S]{0,240}\/SysAdminDoc\/Astra-Deck\//,
        'raw.githubusercontent.com static allowlist must stay scoped to SysAdminDoc/Astra-Deck');
    assert.match(bg, /if \(responded\) return;/,
        'EXT_FETCH must guard against double sendResponse after async body reads');

    // Extract and run sanitizeDownloadFilename directly on multi-dot reserved Windows device names
    const reservedMatch = bg.match(/const WINDOWS_RESERVED_FILENAME_BASENAMES = [^;]+;/);
    const maxLenMatch = bg.match(/const MAX_DOWNLOAD_FILENAME_LENGTH = [^;]+;/);
    assert.ok(reservedMatch && maxLenMatch, 'filename sanitization constants must exist');
    const fnStart = bg.indexOf('function sanitizeDownloadFilename');
    const fnEnd = bg.indexOf('\n}\n', fnStart) + 2;
    const sandbox = {};
    vm.runInNewContext(`${reservedMatch[0]}\n${maxLenMatch[0]}\n${bg.slice(fnStart, fnEnd)}`, sandbox);
    assert.equal(sandbox.sanitizeDownloadFilename('CON.tar.gz'), '_CON.tar.gz');
    assert.equal(sandbox.sanitizeDownloadFilename('NUL.txt'), '_NUL.txt');
    assert.equal(sandbox.sanitizeDownloadFilename('normal-video.mp4'), 'normal-video.mp4');
});

test('bridge-channel rolls back oversized payload writes and exposes sealed navigate reason', () => {
    const bridge = require(path.join(ROOT, 'extension', 'core', 'bridge-channel.js'));
    const attrs = new Map();
    const doc = {
        documentElement: {
            setAttribute(k, v) { attrs.set(k, v); },
            getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
            removeAttribute(k) { attrs.delete(k); }
        },
        dispatchEvent() {}
    };
    const writer = bridge.createBridgeWriter({ documentRef: doc, token: 'tok-test-1' });
    assert.ok(writer.set('small', 'ok'), 'small payload writes cleanly');
    const huge = 'x'.repeat(70 * 1024);
    assert.equal(writer.set('tooBig', huge), null, 'oversized payload must be rejected');
    const after = writer.set('after', 'still-works');
    assert.ok(after && after.includes('still-works'),
        'oversized write rollback must allow subsequent valid writes to succeed');
    const reader = bridge.createBridgeReader({ documentRef: doc, token: 'tok-test-1' });
    assert.equal(typeof reader.getAdmittedNavigateReason, 'function');
});

test('settings-schema applySettingAliases ignores prototype-polluting keys', () => {
    const schema = require(path.join(ROOT, 'extension', 'core', 'settings-schema.js'));
    const payload = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"bad":1},"sponsorBlock":true}');
    const { settings } = schema.applySettingAliases(payload);
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(settings, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(settings, 'constructor'), false);
    assert.equal(settings.sponsorBlock, true);
});

// ── Pass 1B: Lifecycle, parsing, and feature correctness regressions ────────

test('watchLaterWorkbench _parseAgeDays distinguishes Spanish semanas and short minutes', () => {
    const wl = require(path.join(ROOT, 'extension', 'features', 'watch-later', 'index.js'));
    const watchLaterWorkbench = wl.createWatchLaterWorkbenchFeature({});
    assert.equal(watchLaterWorkbench._parseAgeDays('hace 2 semanas'), 14);
    assert.equal(watchLaterWorkbench._parseAgeDays('5 mins ago'), 5 / 1440);
    assert.equal(watchLaterWorkbench._parseAgeDays('1 Tag her'), 1);
    assert.equal(watchLaterWorkbench._parseAgeDays('3 ans'), 3 * 365);
});

test('subscriptionGroups OPML parser handles XML comments, quoted > attributes, numeric entities, and depth caps', () => {
    const sg = require(path.join(ROOT, 'extension', 'features', 'subscription-groups', 'index.js'));
    const feat = sg.createSubscriptionGroupsFeature({});
    const opml = `<?xml version="1.0"?>
    <opml version="1.1"><body>
      <!-- <outline text="Commented Out" xmlUrl="https://www.youtube.com/feeds/videos.xml?channel_id=UC0000000000000000000000"/> -->
      <outline text="Tech &amp; Science &#x26; Stuff">
        <outline text="A &gt; B &amp; &#39;C&#39;" title="A > B" xmlUrl="https://www.youtube.com/feeds/videos.xml?channel_id=UC1234567890123456789012"/>
      </outline>
    </body></opml>`;
    const parsed = feat._parseGroupsOpml(opml);
    const groupValues = Object.values(parsed.groups);
    assert.equal(groupValues.length, 1, 'commented-out outline must be ignored');
    assert.equal(groupValues[0].name, 'Tech & Science & Stuff');
    assert.deepEqual(groupValues[0].channelIds, ['UC1234567890123456789012']);
    assert.equal(parsed.importedChannels, 1);

    // Single-pass XML unescape: numeric ampersand must not double-decode, and surrogates must be rejected
    assert.equal(feat._xmlUnescape('&#38;lt;script&#38;gt;'), '&lt;script&gt;');
    assert.equal(feat._xmlUnescape('&#xD800;'), '&#xD800;');

    // Deeply nested OPML must fail closed with the depth cap instead of overflowing the stack
    const deep = '<opml><body>' + '<outline text="n">'.repeat(200) + '</outline>'.repeat(200) + '</body></opml>';
    assert.throws(() => feat._parseGroupsOpml(deep), /nesting too deep/i);
});

test('subscriptionView precomputes ages once per card in newest-loaded sort and keeps continuation last', () => {
    const sv = require(path.join(ROOT, 'extension', 'features', 'subscription-view', 'index.js'));
    let queryCalls = 0;
    const makeCard = (iso, idx) => {
        const attrs = new Map();
        return {
            tagName: 'YTD-RICH-ITEM-RENDERER',
            dataset: { publishedAt: iso },
            getAttribute: (k) => attrs.get(k) ?? null,
            setAttribute: (k, v) => { attrs.set(k, String(v)); },
            querySelectorAll: () => { queryCalls++; return []; },
            _idx: idx
        };
    };
    const now = Date.parse('2026-12-21T00:00:00Z');
    const cOld = makeCard('2026-12-10T00:00:00Z', 0);
    const cNew = makeCard('2026-12-20T00:00:00Z', 1);
    const cMid = makeCard('2026-12-15T00:00:00Z', 2);
    const continuation = { tagName: 'YTD-CONTINUATION-ITEM-RENDERER' };
    const children = [cOld, cNew, cMid, continuation];
    const container = {
        querySelectorAll(sel) {
            if (sel.includes('ytd-continuation-item-renderer')) return [continuation];
            return [cOld, cNew, cMid];
        },
        insertBefore(frag, anchor) {
            const idx = children.indexOf(anchor);
            const moved = new Set(frag.nodes);
            const rest = children.filter((n) => !moved.has(n));
            const nextIdx = rest.indexOf(anchor);
            rest.splice(nextIdx, 0, ...frag.nodes);
            children.splice(0, children.length, ...rest);
            assert.ok(idx >= 0);
        }
    };
    const fakeDoc = {
        createDocumentFragment: () => ({ nodes: [], appendChild(n) { this.nodes.push(n); } })
    };
    sv.sortLoadedCards(container, 'newest-loaded', fakeDoc, now);
    assert.deepEqual(children, [cNew, cMid, cOld, continuation]);
    assert.equal(queryCalls, 0);
});

// ── Pass 3: Dual-theme, nested surfaces, and reduced-motion regressions ─────

test('OLED Theme and Color Theme tokens are strictly scoped to dark YouTube (html[dark])', () => {
    const ytkit = read('extension', 'ytkit.js');
    const oledStart = ytkit.indexOf("id: 'oledTheme'");
    const oledBlock = ytkit.slice(oledStart, oledStart + 1400);
    assert.doesNotMatch(oledBlock, /html:not\(\[light\]\)/, 'oledTheme must not match Light YouTube via html:not([light])');
    assert.doesNotMatch(oledBlock, /\n\s*ytd-app, ytd-page-manager, body/, 'oledTheme body/ytd-app background must be scoped to html[dark]');

    const themeStart = ytkit.indexOf('_buildCSS(t) {');
    const themeHeader = ytkit.slice(themeStart, themeStart + 260);
    assert.doesNotMatch(themeHeader, /:\s*root\s*,/, 'colorThemeManager must not apply dark tokens to bare :root on Light YouTube');
});

test('Player HUDs keep light ink on dark backdrop in both themes, and Nyan bar honors reduced-motion', () => {
    const svs = read('extension', 'core', 'settings-visual-system.js');
    const hudStart = svs.indexOf('.ytkit-seek-hud,');
    const hudBlock = svs.slice(hudStart, hudStart + 720);
    assert.match(hudBlock, /color:\s*#f4f6fa\s*!important/, 'player HUDs must stay light ink over dark video viewport in light mode');

    const wave8 = require(path.join(ROOT, 'extension', 'features', 'wave-8-css', 'index.js'));
    assert.match(wave8.buildNyanCatProgressBarCss(), /@media \(prefers-reduced-motion: reduce\)/,
        'Nyan progress bar must disable animation under prefers-reduced-motion');
});

test('forced-colors checked switches paint HighlightText thumb over Highlight track in popup and sidepanel', () => {
    assert.match(read('extension', 'popup.css'), /\.toggle\.on \.switch::after\s*\{\s*background:\s*HighlightText;\s*\}/);
    assert.match(read('extension', 'sidepanel.css'), /\.sp-setting-row\[aria-checked="true"\] \.sp-setting-switch::after\s*\{\s*background:\s*HighlightText;\s*\}/);
});
