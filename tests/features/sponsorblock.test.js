'use strict';

// Per-area test bed for the SponsorBlock feature.
//
// NX12 modularization seed (v3.23.0). Future SponsorBlock regressions
// land here; pre-existing tests in `tests/hardening.test.js` migrate
// incrementally.

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { sources, config, extractFeatureBlock, userscriptBundles } = require('../helpers/source');

// SponsorBlock was peeled out of ytkit.js in v4.72.0; the monolith keeps only a
// descriptor stub, so source contracts read the module.
const sponsorBlockSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');

test('SponsorBlock feature block is reachable via the shared helper', () => {
    const block = sponsorBlockSource;
    assert.ok(block.length > 100,
        'SponsorBlock feature block must contain non-trivial source');
    assert.match(block, /_loadForVideo|_checkSkip|_segments/,
        'SponsorBlock feature must carry its segment-load / skip API');
});

test('SponsorBlock skip path announces via aria-live with a human-friendly category label (NX5)', () => {
    // The aria-live announcement landed in _checkSkip alongside the
    // already-shipped no-toast invariant. Pin the label map so a
    // refactor can't reduce screen-reader output to "Skipped sponsor"
    // (which is fine but the v3.23.0 surface uses richer labels).
    const block = sponsorBlockSource;
    const idx = block.indexOf('_checkSkip()');
    assert.ok(idx > -1, '_checkSkip must exist');
    const region = block.slice(idx, idx + 3500);
    assert.match(region, /announceA11y\(/,
        'SponsorBlock skip must announce via announceA11y');
    assert.match(region, /t\('sbSkippedAnnounceTpl', 'Skipped \{category\} segment\.'\)/,
        'SponsorBlock announcement must use a human-friendly category label, not the raw category id');
    assert.match(region, /t\('sbSkipCategory_selfpromo', 'self promotion'\)/,
        'the richer v3.23.0 category names stay, now through the catalogue');
});

// The announcement is what a screen-reader user hears instead of a toast, on
// every skip. It was English in every locale; it reads the catalogue now.
test('a skip announces the category in the active locale', () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const german = JSON.parse(require('node:fs').readFileSync(require('node:path').join(
        __dirname, '..', '..', 'extension', '_locales', 'de', 'messages.json'), 'utf8'));
    const skip = (t, category) => {
        const announced = [];
        const video = { paused: false, currentTime: 2 };
        const feature = createSponsorBlockFeature({
            appState: { settings: { [`sbCat_${category}`]: true } },
            getMainVideoElement: () => video,
            announceA11y: (message) => announced.push(message),
            ...(t ? { t } : {})
        });
        feature._segments = [{ segment: [1, 10], category, actionType: 'skip' }];
        feature._getEnabledCategories = () => [category];
        feature._scheduleNextSkip = () => {};
        feature._checkSkip();
        assert.equal(video.currentTime, 10, 'the segment is skipped');
        return announced;
    };
    assert.deepEqual(skip(null, 'selfpromo'), ['Skipped self promotion segment.']);
    assert.deepEqual(skip((key, fallback) => german[key]?.message ?? fallback, 'selfpromo'),
        ['Abschnitt übersprungen: Eigenwerbung.']);
    assert.deepEqual(skip(null, 'exclusive_access'), ['Skipped exclusive access segment.'],
        'a category with no name falls back to its id, spaced');
});

test('SponsorBlock anti-adblock diagnostic records a string, not [object Object]', () => {
    // DiagnosticLog.record coerces the message via String(msg); passing an
    // object logs the literal "[object Object]" and loses the selector detail.
    const fs = require('fs');
    const path = require('path');
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    const idx = modSrc.indexOf("record('sb-anti-adblock'");
    assert.ok(idx > -1, 'anti-adblock diagnostic must call record with the sb-anti-adblock context');
    const region = modSrc.slice(idx, idx + 200);
    assert.doesNotMatch(region, /record\(\s*'sb-anti-adblock'\s*,\s*\{/,
        'record must not be passed an object literal (would log [object Object])');
    assert.match(region, /record\(\s*'sb-anti-adblock'\s*,\s*`/,
        'record must be passed a formatted string with the selector detail');
});

test('poi_highlight stays a marker, never a skip target (v3.20.1 Pass 8)', () => {
    // Pin the documented SponsorBlock API contract: poi_highlight is
    // a jump-to reference, never an auto-skip end. Pass 8 closed this
    // correctness finding; this regression keeps it closed.
    const block = sponsorBlockSource;
    const idx = block.indexOf('_checkSkip()');
    const region = block.slice(idx, idx + 1500);
    assert.match(region, /poi_highlight/,
        '_checkSkip must reference poi_highlight by name');
    assert.match(region, /continue/,
        '_checkSkip must short-circuit on poi_highlight (continue, not skip)');
});

test('SponsorBlock uses event-driven setTimeout scheduling, not requestAnimationFrame', () => {
    // Upstream SponsorBlock v6.1.5 (2026-04-21) fixed "segments not skipping
    // when video is scrolled away" — their old code path was gated on a
    // requestAnimationFrame loop that stops firing when YouTube hides the
    // off-screen video via IntersectionObserver. Our SponsorBlock has
    // always used event-driven setTimeout boundaries (scheduled from the
    // `playing` / `seeked` / `ratechange` events), which fire regardless
    // of viewport. This test pins the architecture so a future refactor
    // can't accidentally introduce the same regression.
    const block = sponsorBlockSource;
    assert.match(block, /_scheduleNextSkip\(\) \{/,
        '_scheduleNextSkip must exist as the boundary-scheduling primitive');
    assert.match(block, /setTimeout\(\(\) => \{[\s\S]*?_checkSkip\(\)/,
        '_scheduleNextSkip must schedule _checkSkip via setTimeout (not rAF)');
    // The dangerous regression would be using requestAnimationFrame ANYWHERE
    // inside the SponsorBlock feature object for skip orchestration. Bar
    // segment rendering is fine to repaint via rAF batching, but skip
    // SCHEDULING must not be — rAF is the failure mode upstream patched.
    assert.equal(/requestAnimationFrame\([^)]*_checkSkip/.test(block), false,
        'SponsorBlock must NEVER schedule _checkSkip via requestAnimationFrame');
    assert.equal(/requestAnimationFrame\([^)]*_scheduleNextSkip/.test(block), false,
        'SponsorBlock must NEVER schedule the boundary planner via requestAnimationFrame');
});

test('SponsorBlock pauses scheduling when video is paused', () => {
    // The schedule chain self-terminates on a paused video so a long-paused
    // background tab doesn't accumulate dangling timers. Pin the early-return.
    const block = sponsorBlockSource;
    assert.match(block, /_scheduleNextSkip\(\) \{[\s\S]*?if \(!video \|\| video\.paused/,
        '_scheduleNextSkip must early-return on a missing / paused video element');
});

test('SponsorBlock retries a failed primary API host through the validated mirror', async () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const videoId = 'dQw4w9WgXcQ';
    const calls = [];
    const health = [];
    const originalCrypto = globalThis.crypto;
    if (!globalThis.crypto) globalThis.crypto = require('node:crypto').webcrypto;
    try {
        const feature = createSponsorBlockFeature({
            appState: {
                settings: {
                    sbCat_sponsor: true,
                    sponsorBlockBaseUrl: 'https://sponsor.ajay.app',
                    sponsorBlockMirrorUrl: 'https://api.sponsor.ajay.app'
                }
            },
            storageReadJSON: () => ({}),
            storageWriteJSON() {},
            extensionFetchJson: async (request) => {
                calls.push(request);
                if (calls.length === 1) throw new Error('primary offline');
                return {
                    data: [{
                        videoID: videoId,
                        segments: [{ segment: [1, 4], category: 'sponsor', actionType: 'skip' }]
                    }]
                };
            },
            ExternalApiHealth: {
                recordSuccess: (...args) => health.push(args)
            },
            DiagnosticLog: { record() {} }
        });
        feature._scheduleCachePersist = () => {};

        const segments = await feature._fetchSegments(videoId);

        assert.equal(segments.length, 1);
        assert.match(calls[0].url, /^https:\/\/sponsor\.ajay\.app\/api\/skipSegments\//);
        assert.match(calls[1].url, /^https:\/\/api\.sponsor\.ajay\.app\/api\/skipSegments\//);
        const success = health.find(([id]) => id === 'sponsorBlock');
        assert.equal(success[1].host, 'https://api.sponsor.ajay.app');
        assert.equal(success[1].fallbackState, 'mirror');
    } finally {
        if (!originalCrypto) delete globalThis.crypto;
    }
});

test('SponsorBlock rejects unallowlisted API settings and stays on the canonical host', async () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const calls = [];
    const originalCrypto = globalThis.crypto;
    if (!globalThis.crypto) globalThis.crypto = require('node:crypto').webcrypto;
    try {
        const feature = createSponsorBlockFeature({
            appState: {
                settings: {
                    sbCat_sponsor: true,
                    sponsorBlockBaseUrl: 'http://evil.example/api',
                    sponsorBlockMirrorUrl: 'https://evil.example'
                }
            },
            storageReadJSON: () => ({}),
            storageWriteJSON() {},
            extensionFetchJson: async (request) => {
                calls.push(request);
                return { data: [] };
            },
            ExternalApiHealth: { recordSuccess() {} },
            DiagnosticLog: { record() {} }
        });
        feature._scheduleCachePersist = () => {};
        await feature._fetchSegments('dQw4w9WgXcQ');
        assert.equal(calls.length, 1);
        assert.match(calls[0].url, /^https:\/\/sponsor\.ajay\.app\//);
    } finally {
        if (!originalCrypto) delete globalThis.crypto;
    }
});

test('with the main SponsorBlock host down, default settings get segments from the direct API', async () => {
    const defaults = require('../../extension/default-settings.json');
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const { createDeArrowFeature } = require('../../extension/features/dearrow');
    const videoId = 'dQw4w9WgXcQ';
    const calls = [];
    const answer = (data) => async (request) => {
        calls.push(request.url);
        if (request.url.startsWith('https://sponsor.ajay.app/')) throw new Error('timeout');
        return { data };
    };
    const shared = {
        appState: { settings: { ...defaults } },
        storageReadJSON: () => ({}),
        storageWriteJSON() {},
        ExternalApiHealth: { recordSuccess() {}, recordFailure() {} },
        DiagnosticLog: { record() {} }
    };
    const sponsor = createSponsorBlockFeature({
        ...shared,
        extensionFetchJson: answer([{ videoID: videoId, segments: [{ segment: [1, 4], category: 'sponsor', actionType: 'skip' }] }])
    });
    sponsor._scheduleCachePersist = () => {};
    assert.equal((await sponsor._fetchSegments(videoId)).length, 1);

    const deArrow = createDeArrowFeature({
        ...shared,
        extensionFetchJson: answer({ titles: [], thumbnails: [], casualVotes: [] })
    });
    deArrow._schedulePersist = () => {};
    assert.deepEqual((await deArrow._doFetch(videoId)).titles, []);

    assert.deepEqual(calls.map((url) => new URL(url).origin), [
        'https://sponsor.ajay.app', 'https://api.sponsor.ajay.app',
        'https://sponsor.ajay.app', 'https://api.sponsor.ajay.app'
    ]);
});

test('settings that still name the retired SponsorBlock mirror move to a host that answers', () => {
    const { retireSponsorBlockMirror, getSponsorBlockApiOrigins } = require('../../extension/core/data-flow');
    const mirror = 'https://sponsorblock.kavin.rocks';
    const canonical = 'https://sponsor.ajay.app';
    const direct = 'https://api.sponsor.ajay.app';
    const move = (base, second) => {
        const s = retireSponsorBlockMirror({ sponsorBlockBaseUrl: base, sponsorBlockMirrorUrl: second });
        return [s.sponsorBlockBaseUrl, s.sponsorBlockMirrorUrl];
    };
    assert.deepEqual(move(canonical, mirror), [canonical, direct]);
    assert.deepEqual(move(direct, mirror), [direct, canonical]);
    assert.deepEqual(move(mirror, canonical), [canonical, canonical]);
    assert.deepEqual(move(canonical, ''), [canonical, ''], 'a turned-off second host stays off');
    assert.deepEqual(retireSponsorBlockMirror({ theme: 'x' }), { theme: 'x' });

    // Two of the same host still leaves one to fail over to.
    assert.deepEqual(getSponsorBlockApiOrigins({ sponsorBlockBaseUrl: canonical, sponsorBlockMirrorUrl: canonical }), [canonical, direct]);
    assert.deepEqual(getSponsorBlockApiOrigins({ sponsorBlockBaseUrl: direct, sponsorBlockMirrorUrl: direct }), [direct, canonical]);
});

test('SponsorBlock allowlists api.sponsor.ajay.app as a primary or fallback origin', async () => {
    const dataFlow = require('../../extension/core/data-flow');
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    assert.ok(dataFlow.SPONSORBLOCK_ALLOWED_ORIGINS.includes('https://api.sponsor.ajay.app'));
    assert.deepEqual(
        dataFlow.getSponsorBlockApiOrigins({
            sponsorBlockBaseUrl: 'https://sponsor.ajay.app',
            sponsorBlockMirrorUrl: 'https://api.sponsor.ajay.app'
        }),
        [
            'https://sponsor.ajay.app',
            'https://api.sponsor.ajay.app'
        ]
    );
    assert.deepEqual(
        dataFlow.getSponsorBlockApiOrigins({
            sponsorBlockBaseUrl: 'https://api.sponsor.ajay.app',
            sponsorBlockMirrorUrl: ''
        }),
        ['https://api.sponsor.ajay.app']
    );

    const videoId = 'dQw4w9WgXcQ';
    const calls = [];
    const originalCrypto = globalThis.crypto;
    if (!globalThis.crypto) globalThis.crypto = require('node:crypto').webcrypto;
    try {
        const feature = createSponsorBlockFeature({
            appState: {
                settings: {
                    sbCat_sponsor: true,
                    sponsorBlockBaseUrl: 'https://sponsor.ajay.app',
                    sponsorBlockMirrorUrl: 'https://api.sponsor.ajay.app'
                }
            },
            storageReadJSON: () => ({}),
            storageWriteJSON() {},
            extensionFetchJson: async (request) => {
                calls.push(request);
                if (calls.length === 1) throw new Error('primary Cloudflare 503');
                return {
                    data: [{
                        videoID: videoId,
                        segments: [{ segment: [2, 6], category: 'sponsor', actionType: 'skip' }]
                    }]
                };
            },
            ExternalApiHealth: { recordSuccess() {} },
            DiagnosticLog: { record() {} }
        });
        feature._scheduleCachePersist = () => {};
        const segments = await feature._fetchSegments(videoId);
        assert.equal(segments.length, 1);
        assert.equal(calls.length, 2);
        assert.match(calls[0].url, /^https:\/\/sponsor\.ajay\.app\/api\/skipSegments\//);
        assert.match(calls[1].url, /^https:\/\/api\.sponsor\.ajay\.app\/api\/skipSegments\//);
    } finally {
        if (!originalCrypto) delete globalThis.crypto;
    }
});

test('SponsorBlock renders timeline markers without adding a player-bar label', () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const originalDocument = globalThis.document;
    const makeNode = (tagName) => ({
        tagName: tagName.toUpperCase(),
        style: {},
        dataset: {},
        attributes: {},
        children: [],
        parentNode: null,
        isConnected: false,
        setAttribute(name, value) { this.attributes[name] = String(value); },
        addEventListener(type, listener) { this.listeners ||= {}; this.listeners[type] = listener; },
        appendChild(child) {
            child.parentNode = this;
            child.isConnected = true;
            this.children.push(child);
            return child;
        },
        insertBefore(child, before) {
            child.parentNode = this;
            child.isConnected = true;
            const index = before ? this.children.indexOf(before) : -1;
            if (index >= 0) this.children.splice(index, 0, child);
            else this.children.push(child);
            return child;
        },
        remove() {
            if (this.parentNode) {
                const index = this.parentNode.children.indexOf(this);
                if (index >= 0) this.parentNode.children.splice(index, 1);
            }
            this.parentNode = null;
            this.isConnected = false;
        },
        get firstChild() { return this.children[0] || null; }
    });
    const playerControls = makeNode('div');
    const progressBar = makeNode('div');
    globalThis.document = {
        createElement: makeNode,
        getElementById: (id) => id === 'ytkit-player-controls' ? playerControls : null,
        querySelector: () => null
    };
    try {
        const feature = createSponsorBlockFeature({
            appState: { settings: { sbCat_sponsor: true } },
            getMainVideoElement: () => ({ duration: 100 }),
            getPlayerProgressBar: () => progressBar,
            t: (_key, fallback) => fallback
        });
        feature._segments = [{ segment: [10, 20], category: 'sponsor', actionType: 'skip' }];

        feature._renderBarSegments();

        assert.equal(progressBar.children.length, 1, 'the segment marker must render');
        assert.equal(progressBar.children[0].dataset.category, 'sponsor',
            'the monetization pill counts the markers by category');
        assert.equal(playerControls.children.length, 0,
            'v4.88.2 removed the player-bar label; nothing may be inserted into the control row');

        feature._clearBarSegments();
        assert.equal(progressBar.children.length, 0, 'segment markers must be removed together');
        assert.equal(playerControls.children.length, 0, 'the control row must stay untouched');
    } finally {
        if (originalDocument === undefined) delete globalThis.document;
        else globalThis.document = originalDocument;
    }
});

// The userscript used to carry its own SponsorBlock and DeArrow copies, each
// needing the validated host resolver and the DeArrow 404 handling patched in
// separately. It now runs the extension modules and the shared resolver, so the
// behaviour tests above (mirror retry, unallowlisted settings) and the DeArrow
// ones in external-api-health.test.js cover both vehicles.
test('the userscript runs the same SponsorBlock and DeArrow modules and host resolver', () => {
    for (const file of ['features/sponsorblock/index.js', 'features/dearrow/index.js', 'core/data-flow.js']) {
        assert.ok(userscriptBundles(file), `the userscript must ship ${file}`);
    }
});

test('SponsorBlock skip detection ignores element visibility', () => {
    // The match condition for "should skip now" reads video.currentTime
    // against segment bounds — it does NOT consult IntersectionObserver,
    // getBoundingClientRect, offsetParent, or any other visibility primitive.
    // This is exactly why the scrolled-away bug never reproduces here.
    const block = sponsorBlockSource;
    const idx = block.indexOf('_checkSkip()');
    const region = block.slice(idx, idx + 1800);
    assert.equal(/IntersectionObserver|getBoundingClientRect|offsetParent/.test(region), false,
        '_checkSkip must remain viewport-agnostic — never consult IntersectionObserver / ' +
        'getBoundingClientRect / offsetParent. Adding any of those would re-introduce ' +
        'the scrolled-away segment-skip regression that upstream SB v6.1.5 patched.');
});

// ── SponsorBlock Per-Channel Skip Profiles ──

test('SponsorBlock per-channel profiles default settings exist', () => {
    const { defaultSettings } = config;
    assert.strictEqual(defaultSettings.sbPerChannelProfiles, false,
        'sbPerChannelProfiles must default to false');
    assert.deepStrictEqual(defaultSettings.sbPerChannelProfilesData, {},
        'sbPerChannelProfilesData must default to an empty object');
});

test('SponsorBlock _getEnabledCategories checks per-channel overrides when sbPerChannelProfiles is on', () => {
    const block = sponsorBlockSource;
    assert.match(block, /sbPerChannelProfiles/,
        '_getEnabledCategories must reference sbPerChannelProfiles setting');
    assert.match(block, /sbPerChannelProfilesData/,
        '_getEnabledCategories must read sbPerChannelProfilesData for channel overrides');
    assert.match(block, /profile\.categories\[apiName\]/,
        '_getEnabledCategories must look up per-category overrides from the channel profile');
});

test('sbPerChannelProfiles feature block exists with correct id and category labels', () => {
    const [block] = extractFeatureBlock(sources.ytkit, 'sbPerChannelProfiles');
    assert.ok(block.length > 100,
        'sbPerChannelProfiles feature block must contain non-trivial source');
    assert.match(block, /SponsorBlock Per-Channel Profiles/,
        'Feature must have a descriptive name');
    assert.match(block, /_CATEGORY_LABELS/,
        'Feature must carry category labels for the UI');
    assert.match(block, /ytkit-sb-channel-chip/,
        'Feature must render a channel chip on the watch page');
});

test('sbPerChannelProfiles caps storage at 500 entries', () => {
    const [block] = extractFeatureBlock(sources.ytkit, 'sbPerChannelProfiles');
    assert.match(block, /500/,
        'Per-channel profiles must enforce a 500-entry cap');
    assert.match(block, /entries\.sort/,
        'Over-cap pruning must sort by updatedAt before evicting');
});

test('sbPerChannelProfiles has reset-to-global-defaults action', () => {
    const [block] = extractFeatureBlock(sources.ytkit, 'sbPerChannelProfiles');
    assert.match(block, /Reset to global defaults/,
        'Panel must include a reset action to clear per-channel overrides');
    assert.match(block, /_resetChannel/,
        'Feature must have a _resetChannel method');
});

// ── Anti-detection monitoring (Research Cycle 5) ──

test('SponsorBlock skip timing includes jitter to reduce detection fingerprint', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8'
    );
    assert.match(src, /Math\.random\(\)/,
        '_scheduleNextSkip must include random jitter in timing');
    assert.match(src, /jitter/,
        'skip delay calculation must reference jitter variable');
});

test('SponsorBlock monitors for YouTube anti-adblock DOM elements', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8'
    );
    assert.match(src, /_checkAntiAdblock/,
        'feature must define _checkAntiAdblock detection method');
    assert.match(src, /enforcement-message/,
        'anti-adblock detection must target YouTube enforcement-message selectors');
    assert.match(src, /DiagnosticLog\.record\('sb-anti-adblock'/,
        'detection must log to DiagnosticLog with sb-anti-adblock key');
    assert.match(src, /setInterval.*_checkAntiAdblock/,
        'init must schedule periodic anti-adblock checks');
    assert.match(src, /clearInterval.*_antiAdblockTimer/,
        'destroy must clean up the anti-adblock timer');
});

test('anti-adblock detection ignores hidden templates and reports the matched structural selector', () => {
    const { findVisibleAntiAdblockSignal } = require('../../extension/features/sponsorblock');
    const hidden = {
        isConnected: true,
        hidden: true,
        style: {},
        closest: () => null,
        getClientRects: () => [{ width: 100, height: 100 }]
    };
    const visible = {
        isConnected: true,
        hidden: false,
        style: {},
        closest: () => null,
        getClientRects: () => [{ width: 100, height: 100 }]
    };
    const root = {
        querySelectorAll(selector) {
            return selector === 'ytd-enforcement-message-view-model'
                ? [hidden, visible]
                : [];
        }
    };

    const signal = findVisibleAntiAdblockSignal(root);
    assert.equal(signal.node, visible);
    assert.equal(signal.selector, 'ytd-enforcement-message-view-model');
    assert.equal(signal.strength, 'strong');
    assert.equal(signal.blocking, true);
});

test('anti-adblock playback classification waits for evidence and preserves unknown stalls', () => {
    const { classifyAntiAdblockPlayback } = require('../../extension/features/sponsorblock');
    const strong = { strength: 'strong', blocking: true };
    const weak = { strength: 'weak', blocking: false };
    const base = {
        observedAt: 1000,
        videoPresent: true,
        mediaKey: 'video-a',
        currentTime: 10,
        paused: false,
        ended: false,
        readyState: 4,
        waiting: false,
        error: false
    };

    assert.equal(classifyAntiAdblockPlayback(null, base, strong), 'unknown',
        'one sample cannot prove playback movement');
    assert.equal(classifyAntiAdblockPlayback(base, {
        ...base,
        observedAt: 3000,
        currentTime: 11.2
    }, strong), 'advancing');
    assert.equal(classifyAntiAdblockPlayback(base, {
        ...base,
        observedAt: 3000,
        paused: true
    }, strong), 'blocked', 'a repeated no-movement sample behind a structural modal is blocked');
    assert.equal(classifyAntiAdblockPlayback(base, {
        ...base,
        observedAt: 3000,
        readyState: 2,
        waiting: true
    }, strong), 'stalled', 'active playback with waiting evidence is stalled');
    assert.equal(classifyAntiAdblockPlayback(base, {
        ...base,
        observedAt: 3000
    }, strong), 'unknown', 'no movement with a ready player remains uncertain');
    assert.equal(classifyAntiAdblockPlayback(base, {
        ...base,
        observedAt: 3000,
        paused: true
    }, weak), 'unknown', 'a weak selector cannot turn a user pause into a YouTube block');
});

test('anti-adblock recovery card changes policy only through its rendered action and shows the deadline', async () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    class Element {
        constructor(tag) {
            this.tagName = tag.toUpperCase();
            this.children = [];
            this.attributes = new Map();
            this.dataset = {};
            this.className = '';
            this.textContent = '';
            this.isConnected = false;
            this.listeners = new Map();
        }
        appendChild(child) {
            child.parentNode = this;
            child.isConnected = this.isConnected;
            this.children.push(child);
            return child;
        }
        replaceChildren(...children) {
            this.children = [];
            for (const child of children) this.appendChild(child);
        }
        setAttribute(name, value) { this.attributes.set(name, String(value)); }
        addEventListener(type, listener) { this.listeners.set(type, listener); }
        remove() {
            this.isConnected = false;
            if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
        }
        click() { this.listeners.get('click')?.({ currentTarget: this }); }
    }
    const body = new Element('body');
    body.isConnected = true;
    const fakeDocument = {
        body,
        documentElement: body,
        createElement: (tag) => new Element(tag)
    };
    const priorDocument = global.document;
    let pauseCalls = 0;
    let resumeCalls = 0;
    const pauseUntil = Date.now() + 15 * 60 * 1000;
    const feature = createSponsorBlockFeature({
        pauseZeroAdRules: async () => {
            pauseCalls++;
            return { ok: true, enabled: false, paused: true, pauseUntil };
        },
        resumeZeroAdRules: async () => {
            resumeCalls++;
            return { ok: true, enabled: true, paused: false, pauseUntil: null };
        }
    });
    feature._antiAdblockSnapshot = {
        selector: 'ytd-enforcement-message-view-model',
        playbackState: 'unknown'
    };
    feature._zeroAdStatus = { ok: true, enabled: true, paused: false, pauseUntil: null };

    try {
        global.document = fakeDocument;
        feature._renderAntiAdblockNotice();
        const notice = body.children[0];
        const actions = notice.children.find((child) => child.className === 'ytkit-anti-adblock-actions');
        assert.ok(actions, 'the rendered card must contain an action row');
        assert.match(actions.children[0].textContent, /15 minutes/);
        assert.equal(pauseCalls, 0, 'rendering and detection must not change policy');

        actions.children[0].click();
        await new Promise((resolve) => setTimeout(resolve, 0));
        assert.equal(pauseCalls, 1, 'the explicit rendered action is the only pause path');
        assert.ok(notice.children.some((child) => child.className === 'ytkit-anti-adblock-deadline'),
            'the paused card must expose its restoration deadline');

        const pausedActions = notice.children.find((child) => child.className === 'ytkit-anti-adblock-actions');
        assert.match(pausedActions.children[0].textContent, /Resume/);
        pausedActions.children[0].click();
        await new Promise((resolve) => setTimeout(resolve, 0));
        assert.equal(resumeCalls, 1);
    } finally {
        clearTimeout(feature._antiAdblockDeadlineTimer);
        global.document = priorDocument;
    }
});

// ── poi_highlight is a POINT marker, not a zero-length segment to discard ──
// The API returns highlights as [t, t]. A strict `end > start` filter dropped
// every one of them before they reached the cache or the progress bar, so the
// "Jump to the highlight" sub-feature only ever widened the API query while
// _checkSkip's comment claimed the marker was rendered on the bar.
test('poi_highlight point markers survive normalization and render with a visible width', () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const feature = createSponsorBlockFeature({});
    const normalized = feature._normalizeSegments([
        { segment: [61.5, 61.5], category: 'poi_highlight', actionType: 'poi', UUID: 'poi-1' },
        { segment: [10, 20], category: 'sponsor', actionType: 'skip', UUID: 'sponsor-1' },
        { segment: [30, 30], category: 'sponsor', actionType: 'skip', UUID: 'bad-zero-length' },
        { segment: [50, 40], category: 'poi_highlight', actionType: 'poi', UUID: 'bad-reversed' },
    ]);

    const categories = normalized.map(s => s.category);
    assert.ok(categories.includes('poi_highlight'), 'the highlight marker must survive');
    assert.ok(categories.includes('sponsor'), 'ordinary segments still survive');
    assert.equal(normalized.length, 2,
        'a zero-length non-POI segment and a reversed POI must still be rejected');

    const poi = normalized.find(s => s.category === 'poi_highlight');
    assert.deepEqual(poi.segment, [61.5, 61.5]);
    assert.equal(feature._isPointSegment(poi), true);
    assert.equal(feature._isPointSegment({ category: 'sponsor', actionType: 'skip' }), false);
});

test('per-channel profiles resolve the same canonical key the chip writes', () => {
    // The chip that WRITES a profile canonicalises the owner href via
    // YTKitCore.channelSettingsKey, but this reader kept the raw href, so a
    // suffixed owner link (/featured, ?si=…) produced a key the stored
    // profile could never match: overrides were silently ignored on playback
    // while the chip still rendered them as active.
    const vm = require('node:vm');
    const fs = require('node:fs');
    const path = require('node:path');
    const { loadFallbackFeature, fakeNode, fakeDocument } = require('../helpers/monolith');

    // Use the REAL canonicaliser the writer uses, not a restatement of it.
    const urlContext = vm.createContext({ globalThis: undefined });
    urlContext.globalThis = urlContext;
    vm.runInContext(
        fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'core', 'url.js'), 'utf8'),
        urlContext,
        { filename: 'extension/core/url.js' }
    );
    const YTKitCore = urlContext.YTKitCore;
    assert.equal(typeof YTKitCore.channelSettingsKey, 'function',
        'the canonical key helper must load');

    // This used to build the feature from the ytkit.js inline fallback, which
    // was the copy nobody ran. Build it from the module instead: the module
    // reads document and globalThis.YTKitCore directly, so both are stubbed
    // for the duration of the check.
    delete require.cache[require.resolve('../../extension/features/sponsorblock/index.js')];
    const priorFeatures = globalThis.YTKitFeatures;
    const priorCore = globalThis.YTKitCore;
    const priorDocument = global.document;
    globalThis.YTKitFeatures = {};
    let mod;
    try {
        mod = require('../../extension/features/sponsorblock/index.js');
    } finally {
        globalThis.YTKitFeatures = priorFeatures;
    }
    assert.equal(typeof mod.createSponsorBlockFeature, 'function',
        'the sponsorblock module must export its factory');

    const ownerLink = (href) => fakeNode({ tag: 'a', attributes: { href } });
    const makeFeature = (href) => {
        global.document = fakeDocument((selector) =>
            (selector.includes('/@') ? [ownerLink(href)] : []));
        return mod.createSponsorBlockFeature({
            appState: {
                settings: {
                    sbPerChannelProfiles: true,
                    sbPerChannelProfilesData: {
                        '/@creator': { categories: { sponsor: false } },
                    },
                    sbCategorySponsor: true,
                },
            },
        });
    };

    try {
        globalThis.YTKitCore = YTKitCore;
        // The canonical key for every spelling of the same owner link.
        for (const href of ['/@creator', '/@creator/featured', '/@creator?si=abc']) {
            const feature = makeFeature(href);
            assert.equal(feature._getChannelId(), '/@creator',
                `owner href '${href}' must resolve to the canonical profile key`);
            // …and the override that key selects is actually applied.
            assert.equal(feature._getEnabledCategories().includes('sponsor'), false,
                `owner href '${href}' must apply the stored per-channel override`);
        }
    } finally {
        globalThis.YTKitCore = priorCore;
        if (priorDocument === undefined) delete global.document;
        else global.document = priorDocument;
    }

    const readerStart = sponsorBlockSource.indexOf('_getChannelId() {');
    assert.ok(readerStart > -1, 'the module must define _getChannelId');
    const reader = sponsorBlockSource.slice(
        readerStart, sponsorBlockSource.indexOf('_getEnabledCategories()', readerStart));
    assert.match(reader, /channelSettingsKey/,
        'the reader must canonicalise through the shared helper');
    assert.doesNotMatch(reader, /return handleLink\.getAttribute\('href'\)/,
        'the reader must not return a raw handle href');
});

// ── async anti-adblock status calls must respect destroy() ──
// getZeroAdStatus / pauseZeroAdRules / resumeZeroAdRules resolve whenever the
// background worker answers. A feature toggled off in between used to arm the
// deadline timer and re-append the recovery card on a torn-down feature.
function makeNoticeDocument() {
    class Element {
        constructor(tag) {
            this.tagName = tag.toUpperCase();
            this.children = [];
            this.dataset = {};
            this.isConnected = false;
        }
        appendChild(child) {
            child.parentNode = this;
            child.isConnected = this.isConnected;
            this.children.push(child);
            return child;
        }
        replaceChildren() { this.children = []; }
        setAttribute() {}
        addEventListener() {}
        remove() {
            this.isConnected = false;
            if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
        }
    }
    const body = new Element('body');
    body.isConnected = true;
    return { body, documentElement: body, createElement: (tag) => new Element(tag) };
}

test('anti-adblock status calls that resolve after destroy() leave no timer or card behind', async () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const pausedStatus = () => ({ ok: true, enabled: false, paused: true, pauseUntil: Date.now() + 15 * 60 * 1000 });
    const gates = {};
    const deferred = (name) => () => new Promise((resolve) => { gates[name] = resolve; });
    const feature = createSponsorBlockFeature({
        getZeroAdStatus: deferred('status'),
        pauseZeroAdRules: deferred('pause'),
        resumeZeroAdRules: deferred('resume')
    });
    const fakeDocument = makeNoticeDocument();
    const priorDocument = global.document;
    try {
        global.document = fakeDocument;
        for (const [name, call] of [
            ['status', () => feature._refreshZeroAdStatus()],
            ['pause', () => feature._pauseZeroAdRules()],
            ['resume', () => feature._resumeZeroAdRules()]
        ]) {
            const pending = call();
            feature.destroy();
            gates[name](pausedStatus());
            await pending;
            assert.equal(feature._antiAdblockDeadlineTimer, null, `${name}: no deadline timer after destroy`);
            assert.equal(fakeDocument.body.children.length, 0, `${name}: no recovery card after destroy`);
            assert.equal(feature._antiAdblockBusy, false, `${name}: busy flag is released`);
        }
    } finally {
        clearTimeout(feature._antiAdblockDeadlineTimer);
        global.document = priorDocument;
    }
});

test('a second init() without destroy() does not stack intervals, listeners or observers', () => {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const active = new Map();
    const fakeDocument = {
        addEventListener: (type, fn) => active.set(fn, type),
        removeEventListener: (type, fn) => active.delete(fn)
    };
    let liveObservers = 0;
    class FakeObserver {
        constructor() { this.on = false; }
        observe() { if (!this.on) { this.on = true; liveObservers++; } }
        disconnect() { if (this.on) { this.on = false; liveObservers--; } }
    }
    const intervals = new Set();
    const realSet = global.setInterval;
    const realClear = global.clearInterval;
    const priorDocument = global.document;
    const priorObserver = global.MutationObserver;
    const feature = createSponsorBlockFeature({ getMoviePlayerElement: () => ({}) });
    feature._checkAntiAdblock = () => null;
    feature._refreshZeroAdStatus = async () => null;
    try {
        global.document = fakeDocument;
        global.MutationObserver = FakeObserver;
        global.setInterval = () => { const h = {}; intervals.add(h); return h; };
        global.clearInterval = (h) => intervals.delete(h);
        feature.init();
        const baseline = { listeners: active.size, intervals: intervals.size, observers: liveObservers };
        assert.ok(baseline.listeners >= 5 && baseline.intervals === 1 && baseline.observers === 1);
        feature.init();
        assert.equal(active.size, baseline.listeners, 'document listeners must not stack');
        assert.equal(intervals.size, baseline.intervals, 'the 30 s interval must not stack');
        assert.equal(liveObservers, baseline.observers, 'only one bar observer stays connected');
        feature.destroy();
        assert.equal(active.size, 0, 'destroy removes every listener');
        assert.equal(intervals.size, 0);
        assert.equal(liveObservers, 0);
    } finally {
        global.setInterval = realSet;
        global.clearInterval = realClear;
        global.document = priorDocument;
        global.MutationObserver = priorObserver;
    }
});

// A click on a segment in the progress bar means "show me this one". The fake bar
// is 1000 px wide, so a marker at 20% starts at x = 200. Real clicks on a real bar
// were checked live: pointerup lands before the seek, and the marker doesn't get in
// the way of it because it stays pointer-events:none.
function withKeepFixture(segments, run) {
    const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');
    const priorDocument = global.document;
    global.document = {
        addEventListener() {},
        removeEventListener() {},
        createElement: () => ({
            style: { setProperty(name, value) { this[name] = value; } },
            dataset: {},
            remove() {},
            getBoundingClientRect() {
                const css = this.style.cssText;
                const left = parseFloat(/left:([\d.]+)%/.exec(css)[1]) * 10;
                const percent = /width:([\d.]+)%/.exec(css);
                return { left, right: left + (percent ? parseFloat(percent[1]) * 10 : 3) };
            }
        })
    };
    try {
        const video = { paused: false, currentTime: 0, duration: 100, playbackRate: 1 };
        const announced = [];
        let videoId = 'first';
        const playerClasses = new Set();
        const tooltip = { children: [], prepend(el) { this.children.unshift(el); el.parentNode = this; } };
        const feature = createSponsorBlockFeature({
            appState: { settings: { sbCat_sponsor: true, sbCat_intro: true, sbCat_poi_highlight: true } },
            getMainVideoElement: () => video,
            getMoviePlayerElement: () => ({
                classList: { contains: (name) => playerClasses.has(name) },
                querySelector: (selector) => (selector === '.ytp-tooltip-text-wrapper' ? tooltip : null)
            }),
            getPlayerProgressBar: () => ({ appendChild() {} }),
            getVideoId: () => videoId,
            announceA11y: (message) => announced.push(message)
        });
        feature._segments = segments;
        feature._renderBarSegments();
        const press = (x, { button = 0, onBar = true, toX = x } = {}) => {
            feature._onBarPointerDown({ button, clientX: x, target: { closest: () => (onBar ? {} : null) } });
            feature._onBarPointerUp({ clientX: toX });
        };
        const timeAfterCheck = (time) => {
            video.currentTime = time;
            feature._checkSkip();
            feature._clearSchedule();
            return video.currentTime;
        };
        return run({
            feature,
            video,
            announced,
            press,
            playerClasses,
            tooltip,
            timeAfterCheck,
            leaveFor(id) { videoId = id; }
        });
    } finally {
        global.document = priorDocument;
    }
}

const SPONSOR_AND_INTRO = () => [
    { segment: [20, 30], category: 'sponsor', UUID: 'sponsor-uuid' },
    { segment: [50, 60], category: 'intro', UUID: 'intro-uuid' }
];

test('hovering a segment names it in YouTube\'s progress bar preview', () => {
    withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, tooltip }) => {
        const move = (x, onBar = true) => feature._onBarPointerMove({ clientX: x, target: { closest: () => (onBar ? {} : null) } });
        move(250);
        const [label] = tooltip.children;
        assert.equal(label.className, 'ytkit-sb-tooltip-label');
        assert.equal(label.textContent, 'Sponsor');
        assert.equal(label.hidden, false);
        move(550);
        assert.equal(tooltip.children.length, 1, 'one label, reused');
        assert.equal(label.textContent, 'Intro');
        move(400);
        assert.equal(label.hidden, true, 'hidden between segments');
        move(250, false);
        assert.equal(label.hidden, true, 'hidden off the bar');
    });
});

test('clicking a segment on the progress bar plays it, and only that one', () => {
    withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, announced, press, timeAfterCheck }) => {
        assert.equal(timeAfterCheck(25), 30, 'skipped before the click');
        press(250);
        assert.equal(timeAfterCheck(25), 25, 'stays in the segment that was clicked');
        assert.equal(timeAfterCheck(55), 60, 'the other segment still skips');
        assert.equal(announced.filter((message) => /Playing this sponsor segment/.test(message)).length, 1);
        assert.match(feature._barSegments[0].style.cssText, /opacity:0\.3/, 'the clicked marker dims');
        assert.match(feature._barSegments[1].style.cssText, /opacity:0\.7/);
        for (const bar of feature._barSegments) {
            assert.match(bar.style.cssText, /pointer-events:none/, 'markers must not take clicks away from the seek');
        }
        press(250);
        assert.equal(announced.filter((message) => /Playing this/.test(message)).length, 1, 'said once');
    });
});

test('a kept segment no longer schedules an immediate skip', () => {
    withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, video, press }) => {
        const delays = [];
        const realSetTimeout = global.setTimeout;
        const realClearTimeout = global.clearTimeout;
        global.setTimeout = (fn, delay) => { delays.push(delay); return {}; };
        global.clearTimeout = () => {};
        try {
            video.currentTime = 25;
            feature._scheduleNextSkip();
            assert.ok(delays[0] < 500, 'inside a segment the skip is due now');
            press(250);
            feature._scheduleNextSkip();
            assert.ok(delays[1] >= 2000, 'after the click the next thing due is the intro, 25 s away');
        } finally {
            global.setTimeout = realSetTimeout;
            global.clearTimeout = realClearTimeout;
        }
    });
});

test('a drag, another button or a press off the bar leaves the skip alone', () => {
    withKeepFixture(SPONSOR_AND_INTRO(), ({ announced, press, timeAfterCheck }) => {
        press(100, { toX: 250 });
        assert.equal(timeAfterCheck(25), 30, 'a drag ending on the segment was aiming elsewhere');
        press(250, { button: 2 });
        assert.equal(timeAfterCheck(25), 30, 'a right click opens the player menu');
        press(250, { onBar: false });
        assert.equal(timeAfterCheck(25), 30, 'a press elsewhere on the page');
        assert.equal(announced.filter((message) => /Playing this/.test(message)).length, 0);
        press(248, { toX: 251 });
        assert.equal(timeAfterCheck(25), 25, 'a hand that moved a few pixels still clicked');
    });
});

test('a click on a gap or on a highlight marker keeps nothing', () => {
    const segments = [
        { segment: [20, 30], category: 'sponsor', UUID: 'sponsor-uuid' },
        { segment: [70, 70], category: 'poi_highlight', actionType: 'poi', UUID: 'highlight-uuid' }
    ];
    withKeepFixture(segments, ({ feature, press }) => {
        press(400);
        press(701);
        assert.equal(feature._keptSegments.size, 0);
    });
});

test('segments without a UUID are told apart by their times', () => {
    const segments = [
        { segment: [20, 30], category: 'sponsor' },
        { segment: [50, 60], category: 'sponsor' }
    ];
    withKeepFixture(segments, ({ press, timeAfterCheck }) => {
        press(250);
        assert.equal(timeAfterCheck(25), 25);
        assert.equal(timeAfterCheck(55), 60);
    });
});

// A real 183 second pre-roll, with this video's own segments loaded: the first 45
// seconds of the ad got "skipped" and the markers were painted 6000 px off the bar.
for (const adClass of ['ad-showing', 'ad-interrupting']) {
    test(`during an ad (${adClass}) nothing is measured against the video's segments`, () => {
        withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, playerClasses, video, timeAfterCheck }) => {
            playerClasses.add(adClass);
            assert.equal(timeAfterCheck(25), 25, 'the ad keeps playing where it is');
            feature._renderBarSegments();
            assert.equal(feature._barSegments.length, 0, 'the markers wait for the real duration');

            const delays = [];
            const realSetTimeout = global.setTimeout;
            const realClearTimeout = global.clearTimeout;
            global.setTimeout = (fn, delay) => { delays.push(delay); return {}; };
            global.clearTimeout = () => {};
            try {
                video.currentTime = 25;
                feature._scheduleNextSkip();
                assert.deepEqual(delays, [1000], 'it looks again rather than skip or give up');
            } finally {
                global.setTimeout = realSetTimeout;
                global.clearTimeout = realClearTimeout;
            }
            feature._clearSchedule();

            playerClasses.delete(adClass);
            feature._renderBarSegments();
            assert.equal(feature._barSegments.length, 2, 'the markers paint once the ad is over');
            assert.equal(timeAfterCheck(25), 30, 'and skipping is back');
        });
    });
}

test('a mid-roll takes the markers off the bar and watches for the video coming back', () => {
    withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, playerClasses }) => {
        let armed = 0;
        feature._armBarObserver = () => { armed += 1; };
        assert.equal(feature._barSegments.length, 2);
        playerClasses.add('ad-showing');
        feature._renderBarSegments();
        assert.equal(feature._barSegments.length, 0);
        assert.equal(armed, 1, 'nothing else repaints them if the ad class outlasts durationchange');
    });
});

test('a video trimmed after it was submitted keeps every marker on the bar', () => {
    withKeepFixture([
        { segment: [90, 104], category: 'sponsor', UUID: 'over-the-end' },
        { segment: [101, 110], category: 'sponsor', UUID: 'past-the-end' }
    ], ({ feature, video }) => {
        video.duration = 100;
        feature._renderBarSegments();
        assert.equal(feature._barSegments.length, 1);
        assert.match(feature._barSegments[0].style.cssText, /left:90%;width:10%;/);
    });
});

test('leaving the video or turning the feature off forgets what was kept', async () => {
    await withKeepFixture(SPONSOR_AND_INTRO(), async ({ feature, press, leaveFor }) => {
        press(250);
        assert.equal(feature._keptSegments.size, 1);
        feature._fetchSegments = async () => [];
        leaveFor('second');
        await feature._loadForVideo();
        assert.equal(feature._keptSegments.size, 0, 'a new video starts clean');
    });
    withKeepFixture(SPONSOR_AND_INTRO(), ({ feature, press }) => {
        press(250);
        feature._flushCachePersist = () => {};
        feature.destroy();
        assert.equal(feature._keptSegments.size, 0);
    });
});
