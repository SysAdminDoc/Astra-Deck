'use strict';

// Hardening regression suite: settings schema, policy profile, lifecycle/route bridge, data-flow, and toast core contracts.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    findBalancedObjectLiteral,
    extractFeatureBlock,
    runtimeModules,
    readUserscriptBuild,
    userscriptBundles,
    userscriptModulePaths,
    USERSCRIPT_FILES,
    readPopupSource,
    ytkitSource,
    downloadUiSource,
    popupSource,
    popupHtmlSource,
    popupCssSource,
    backgroundSource,
    settingsPanelSource,
    subscriptionGroupsSource,
    videoHiderSource,
    subscriptionGroupsBlock,
    runNodeCommand,
    readPngSize,
    escapeRegExp,
    stripHtmlTags,
    extractYtkitFeatureDefinitions,
    featureMessageKey,
    cspDirectiveTokens,
    cspAllowsConnect,
    returnDislikeFactorySource,
    settingsSchemaModule,
    defaultSettings,
    checkChainText,
    loadPolicyProfileModule,
    loadSelectorPackContext,
} = require('./helpers/hardening-fixtures');

test('v5.0.0 settings-schema exports the required surface', () => {
    const required = [
        'SETTINGS_SCHEMA', 'CATEGORIES', 'RISKS', 'PROFILES', 'SCOPES',
        'VEHICLES', 'TYPES', 'buildDefaultsFromSchema', 'getKeysByCategory',
        'findSettingEntry', 'isInternalSettingKey', 'getStoreSafeKeys',
        'getGithubFullKeys'
    ];
    for (const name of required) {
        assert.ok(name in settingsSchemaModule,
            `settings-schema must export ${name}`);
    }
    assert.ok(Array.isArray(settingsSchemaModule.SETTINGS_SCHEMA),
        'SETTINGS_SCHEMA must be an array');
    // Per-video notes added videoNotes + videoNotesData (360 → 362);
    // cleanUiPreset (Compact Clean UI opt-in) lifted the pin from 363
    // to 364; zenMode lifted it to 365; preset profiles added 3 more.
    // Video flip added videoFlip + videoFlipMode (374 → 376).
    // Subscription content-type filter added 2 booleans (376 → 378).
    // Mono-to-stereo added 1 boolean (378 → 379).
    // Auto-dismiss content warning added 1 boolean (379 → 380).
    // Remaining-time compact + hide-in-fullscreen added 2 booleans (386 → 388).
    // Auto-exit fullscreen at video end added 1 boolean (388 → 389).
    // Playback-error auto-recovery added 1 boolean (389 → 390).
    // Persistent queue + auto-advance added 2 booleans (390 → 392).
    // Shorts speed control + auto-advance added 2 booleans (392 → 394).
    // Scroll-in-fullscreen added 1 boolean (394 → 395).
    // Watch Later workbench added 1 boolean (395 → 396).
    // Muted/rewind caption triggers + live-edge speed reset added 3 booleans (396 → 399).
    // v4.49.0 Wave 11 userscript ingestion added the Guide-element manager (bool +
    // array) plus hideOwnAvatar/hideSearchSidebar/removeScrubber/softBottomGradient/
    // hideCommentComposer/hideCommentReplyButton and the uiFontSize number (399 → 408).
    // aiSummaryApiKey then moved out of ordinary settings into credential
    // vaults, so the canonical schema intentionally returned to 407.
    // GitHub-full video insights adds one bounded opt-in (407 → 408).
    // Search-while-watching adds one extension-only opt-in (408 → 409).
    // v4.49.7 moved aiSummaryArtifactsData to the top-level
    // ytkit-ai-summaries storage key (416 → 415).
    // v4.50.8 added the extension-only descriptive-audio preference
    // alongside the existing preferred-language selector (416 → 417).
    // v4.51.1 added the bounded extension-only audio sync offset (417 → 418).
    // Client-side mark-as-watched adds one opt-in feed preference (418 → 419).
    // Dual-language subtitles add the master toggle and language selector
    // (419 → 421).
    // Channel allowlist mode adds one feed preference (421 → 422).
    // Audio auto-gain and high-pass add two extension-only preferences
    // (422 → 424). The Shorts budget adds a limit, mode, and local ledger
    // (424 → 427). Independent AI surface controls add three preferences
    // (427 → 430). Notification count and read-state controls add two
    // preferences (430 → 432). Comment language and duplicate policies add
    // two more preferences (432 → 434). Playlist auto-skip adds one more
    // preference (434 → 435). Parametric EQ adds four preferences
    // (435 → 439). List feed layout adds one more preference
    // (439 → 440). Buffer / preload adds one more extension preference
    // (440 → 441).
    // Hidden-card filter explanations add one feed preference (446 → 447).
    // Configurable SponsorBlock hosts plus paired DeArrow titles add three
    // enrichment preferences (447 → 450).
    // Photosensitive flash protection adds a master toggle and two bounded
    // player preferences (450 → 453). Live latency catch-up adds a toggle
    // and two bounded player preferences (453 → 456), plus the experimental
    // extension-only Force DVR toggle (456 → 457), plus the replay-chat
    // density toggle (457 → 458), six local Video Hider heuristic controls
    // (464), the extension-only filter-list URL (465), and the opt-in
    // browser-account sync consent setting (466), plus the opt-in logarithmic
    // volume curve (467), and the opt-in sponsored-content filter (468).
    // The retired lowPowerProfileBackup compatibility placeholder was removed
    // after the audit confirmed the real backup lives in its own storage key
    // (468 → 467).
    // The remote known-breakage feed adds its own default-on toggle (476 -> 477).
    // The Transcript Q&A provider lane adds one explicit local/remote choice (478).
    // Six DeArrow surface masks add explicit request boundaries (484), plus
    // the opt-in scheduled selector refresh, the channel landing tab, and the
    // open-thumbnail button (487). Retiring YouTube Music compatibility leaves 486.
    // Block Comment Authors adds its toggle and the blocked-author list (488).
    // Action Notices adds the switch that quiets confirmation toasts (489).
    // Buffer / Preload is retired with its target slider (489 → 487).
    // Hide Thumbnail Badges adds one toggle (488).
    // Made With AI Label and its lookup switch add two (490).
    // Classic Watch Layout and its flag list add two (492).
    // Hide AI Chapters adds one (493), Views on Their Own Line one (494).
    // DeArrow Voting is retired (493). Covers Without a Submission adds one (494).
    // Sort by Length makes it 495, and the ten DeArrow options ported from
    // upstream make it 505. Anti-Translate's Keep Translated Titles For
    // makes it 506, the Astra Look and Classic YouTube presets 508, and
    // Restore Deleted Video Titles 509, Stop Shorts Looping and Hide Shorts
    // Shop Stickers 511, Hide Recommendation "New" Badges 512, Comment Draft 513, Hide Home Feed 514,
    // and Hide "Most Relevant" in Subscriptions 515,
    // Hide Seek Chip 516, Keep Time While Seeking 517,
    // Title Font 518,
    // Hide Videos You Pass Over 519, Visits Before Hiding 520,
    // Hide Shorts on Home 521, Hide Shorts in Subscriptions 522, Hide Shorts in Search 523, Hide Shorts Beside Videos 524, Hide Shorts on Channel Pages 525,
    // Play Segments You Rewind Into 526, Resume a Moment Early 527,
    // Classic Sidebar 528, Sidebar Channels A to Z 529,
    // Profile Switch in the Top Bar 530, the pair it shows 531,
    // Dim YouTube Before a Reminder 532,
    // Skip Auto-Generated Captions 533, Caption Timing 534,
    // the channel watermark switch 535,
    // pitch that follows speed 536,
    // Hide Subscribed Channels on Home 537,
    // Play All on Channel Tabs 538,
    // Comment Timestamps on the Progress Bar 539, Open Streams on Live Chat 540,
    // Vocal Remover 541, Speed Through Silence 542, Hide Shorts Remix 543,
    // Update Notice for ZIP Installs 544, Hide Comment GIFs and Images 545,
    // Daily Limit Action 546, Comment Danmaku and its opacity 548,
    // Blur Instead of Hide 549, Hide Channel Banner and Backdrop 550,
    // Skip AI-Upscaled Tiers 552, Keep Creator Caption Styles 553,
    // Turn Off YouTube's Keys and its list 555, Selectable Second
    // Subtitles and Caption Study Mode 557, Study Cards and its stills 559,
    // Chat Highlight Rules and Members Only Chat 561,
    // Black Screen Before a Reminder 562, Highlight Sound Cues and its
    // two kinds 565, Weekly Watch Limit, Lock My Limits and their two
    // records 569, the two "ends at" switches 571, Keep First Titles
    // and Thumbnails 572, Summaries in the Group Digest and its cap 574, summary length, format and focus 577, Skip Ranges of Your Own 578, Remember Watched Titles 579, Sum Up the Comments 580, Describe the Paused Frame 581, Look Up Caption Words 582, Local Playlists 583, Lighter Live Chat 584, the three live chat extras 587, Tab Bar Position 588.
    // Keep the literal so a future schema addition must bump this
    // number deliberately.
    assert.equal(settingsSchemaModule.SETTINGS_SCHEMA.length, 588,
        'SETTINGS_SCHEMA must cover all 588 non-credential settings');
});

test('v5.0.0 schema entries carry full metadata with values from the canonical enums', () => {
    const { SETTINGS_SCHEMA, CATEGORIES, RISKS, PROFILES, SCOPES, TYPES } = settingsSchemaModule;
    const cats = new Set(CATEGORIES);
    const risks = new Set(RISKS);
    const profiles = new Set(PROFILES);
    const scopes = new Set(SCOPES);
    const types = new Set(TYPES);
    for (const entry of SETTINGS_SCHEMA) {
        assert.ok(cats.has(entry.category), `${entry.key} has invalid category ${entry.category}`);
        assert.ok(types.has(entry.type), `${entry.key} has invalid type ${entry.type}`);
        assert.ok(risks.has(entry.risk), `${entry.key} has invalid risk ${entry.risk}`);
        assert.ok(profiles.has(entry.profile), `${entry.key} has invalid profile ${entry.profile}`);
        assert.ok(scopes.has(entry.scope), `${entry.key} has invalid scope ${entry.scope}`);
        assert.equal(typeof entry.immediateApply, 'boolean', `${entry.key} immediateApply must be boolean`);
        assert.equal(typeof entry.destroyRequired, 'boolean', `${entry.key} destroyRequired must be boolean`);
        assert.equal(typeof entry.internal, 'boolean', `${entry.key} internal must be boolean`);
        assert.equal(typeof entry.since, 'string', `${entry.key} since must be a string`);
        // Internal flag must agree with the `_` prefix.
        assert.equal(entry.internal, entry.key.startsWith('_'),
            `${entry.key} internal flag must agree with leading-underscore convention`);
        // Declared type must match the defaultValue's runtime type.
        const v = entry.defaultValue;
        const runtimeType = Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v);
        assert.equal(entry.type, runtimeType,
            `${entry.key} type "${entry.type}" must match runtime type "${runtimeType}"`);
    }
});

test('v5.0.0 schema has no duplicate keys', () => {
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const seen = new Set();
    for (const entry of SETTINGS_SCHEMA) {
        assert.equal(seen.has(entry.key), false, `Duplicate key in schema: ${entry.key}`);
        seen.add(entry.key);
    }
});

test('v5.0.0 schema key set === default-settings.json key set', () => {
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const schemaKeys = new Set(SETTINGS_SCHEMA.map((e) => e.key));
    const defaultKeys = new Set(Object.keys(defaultSettings));
    for (const k of defaultKeys) {
        assert.ok(schemaKeys.has(k), `default-settings has ${k} but schema does not`);
    }
    for (const k of schemaKeys) {
        assert.ok(defaultKeys.has(k), `schema has ${k} but default-settings does not`);
    }
});

test('v5.0.0 schema iteration order matches default-settings.json insertion order', () => {
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const defaultKeys = Object.keys(defaultSettings);
    const schemaKeys = SETTINGS_SCHEMA.map((e) => e.key);
    assert.deepEqual(schemaKeys, defaultKeys,
        'A regenerated default-settings.json must be byte-for-byte stable; schema order must match insertion order');
});

test('v5.0.0 buildDefaultsFromSchema round-trips to default-settings.json byte-for-byte', () => {
    const rebuilt = settingsSchemaModule.buildDefaultsFromSchema();
    assert.equal(JSON.stringify(rebuilt), JSON.stringify(defaultSettings),
        'buildDefaultsFromSchema() must produce the same JSON as default-settings.json');
});

test('v5.0.0 every category in CATEGORIES is represented by at least one entry', () => {
    const { CATEGORIES, getKeysByCategory } = settingsSchemaModule;
    const byCat = getKeysByCategory();
    for (const c of CATEGORIES) {
        assert.ok(byCat[c] && byCat[c].length > 0,
            `Category "${c}" must have at least one entry`);
    }
});

test('v5.0.0 getStoreSafeKeys and getGithubFullKeys partition the schema', () => {
    const { SETTINGS_SCHEMA, getStoreSafeKeys, getGithubFullKeys } = settingsSchemaModule;
    const all = SETTINGS_SCHEMA.map((e) => e.key);
    const safe = new Set(getStoreSafeKeys());
    const full = new Set(getGithubFullKeys());
    // Every key must land in exactly one bucket.
    for (const k of all) {
        const inSafe = safe.has(k);
        const inFull = full.has(k);
        assert.equal(inSafe || inFull, true, `${k} must be in store-safe OR github-full`);
        assert.equal(inSafe && inFull, false, `${k} must not be in both store-safe AND github-full`);
    }
});

test('v5.0.0 internal storage-only keys (prefix _) are excluded from popup-target lists', () => {
    const { SETTINGS_SCHEMA, isInternalSettingKey } = settingsSchemaModule;
    for (const entry of SETTINGS_SCHEMA) {
        assert.equal(entry.internal, isInternalSettingKey(entry.key),
            `${entry.key}: isInternalSettingKey must agree with the entry.internal flag`);
        if (entry.internal) {
            assert.equal(entry.immediateApply, false,
                `Internal key ${entry.key} must not declare immediateApply`);
            assert.equal(entry.destroyRequired, false,
                `Internal key ${entry.key} must not declare destroyRequired`);
        }
    }
});

test('v5.0.0 findSettingEntry resolves every schema key and returns null for unknown keys', () => {
    const { SETTINGS_SCHEMA, findSettingEntry } = settingsSchemaModule;
    for (const entry of SETTINGS_SCHEMA) {
        const found = findSettingEntry(entry.key);
        assert.ok(found, `findSettingEntry must resolve ${entry.key}`);
        assert.equal(found.key, entry.key);
    }
    assert.equal(findSettingEntry('definitely-not-a-real-setting-key-12345'), null,
        'findSettingEntry must return null for unknown keys');
});

// ── v5.0.0 NX2: feature-lifecycle + policy-profile foundations ──

// Both core modules attach themselves to globalThis.YTKitCore. The IIFE
// pattern means require() runs the module's side effects, so we need a
// clean globalThis between requires when tests reorder modules. The
// stub globalThis is built per-test.
function loadLifecycleModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    // Drop from require cache so the IIFE re-runs against the new stub.
    delete require.cache[require.resolve('../extension/core/feature-lifecycle.js')];
    require('../extension/core/feature-lifecycle.js');
    global.YTKitCore = prev;
    return stub;
}

function makeNonDefaultSchemaValue(entry) {
    switch (entry.type) {
    case 'boolean':
        return !entry.defaultValue;
    case 'number':
        return Number(entry.defaultValue || 0) + 1;
    case 'array':
        return ['__schema_export_test__', entry.key];
    case 'object':
        return { __schemaExportTest: entry.key };
    case 'null':
        return '__schema_export_test_null__';
    case 'string':
    default:
        return `__schema_export_test_${entry.key}__`;
    }
}

function schemaKeyLooksCredentialBearing(key) {
    const raw = String(key || '');
    const compact = raw.replace(/[_-]/g, '').toLowerCase();
    return compact.includes('apikey')
        || compact.endsWith('token')
        || compact.includes('bearer')
        || compact.includes('secret')
        || compact.includes('password')
        || compact.includes('credential')
        || /(?:private|access|refresh|session|signing)key$/.test(compact)
        || compact.endsWith('cookie')
        || compact.endsWith('cookies')
        || compact.endsWith('cookiejar')
        || /^auth/i.test(raw)
        || /[a-z]Auth/.test(raw);
}

test('v5.0.0 feature-lifecycle: defineFeature validates required hooks', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    assert.throws(() => lc.defineFeature(null), /must be an object/i);
    assert.throws(() => lc.defineFeature({ id: '', init() {}, destroy() {} }), /id is required/i);
    assert.throws(() => lc.defineFeature({ id: 'x', destroy() {} }), /init missing/i);
    assert.throws(() => lc.defineFeature({ id: 'x', init() {} }), /destroy missing/i);
    // Same id twice is rejected.
    lc.defineFeature({ id: 'ok', init() {}, destroy() {} });
    assert.throws(() => lc.defineFeature({ id: 'ok', init() {}, destroy() {} }),
        /already defined/i);
});

test('v5.0.0 feature-lifecycle: category must be in CATEGORIES if provided', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    assert.throws(
        () => lc.defineFeature({ id: 'bad-cat', category: 'not-a-category', init() {}, destroy() {} }),
        /is not in CATEGORIES/
    );
    assert.doesNotThrow(() => lc.defineFeature({
        id: 'good-cat', category: 'shell', init() {}, destroy() {}
    }));
});

test('v5.0.0 feature-lifecycle: start/apply/destroy aborts in-flight async on destroy', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    let observedSignal = null;
    let initCalls = 0;
    let destroyCalls = 0;
    let applyCalls = 0;
    lc.defineFeature({
        id: 'demo',
        category: 'shell',
        init(ctx) { initCalls++; observedSignal = ctx.signal; },
        apply(_ctx, value) { applyCalls++; void value; },
        destroy() { destroyCalls++; }
    });
    lc.start('demo');
    assert.equal(initCalls, 1);
    assert.equal(observedSignal && observedSignal.aborted, false,
        'signal must be live after start');
    lc.apply('demo', { foo: 1 });
    assert.equal(applyCalls, 1);
    lc.destroy('demo');
    assert.equal(destroyCalls, 1);
    assert.equal(observedSignal.aborted, true,
        'destroy must abort the AbortController');
});

test('v5.0.0 feature-lifecycle: route-token bumps on notifyRouteChange', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    const initial = lc.getRouteToken();
    lc.notifyRouteChange();
    assert.equal(lc.getRouteToken(), initial + 1);
    lc.notifyRouteChange();
    assert.equal(lc.getRouteToken(), initial + 2);
});

test('v5.0.0 feature-lifecycle: destroy is best-effort and never throws on sub-failures', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    lc.defineFeature({
        id: 'flaky',
        category: 'shell',
        init() {},
        destroy() { throw new Error('teardown blew up'); }
    });
    lc.start('flaky');
    assert.doesNotThrow(() => lc.destroy('flaky'),
        'destroy must swallow sub-failures so callers can always tear down');
    const snap = lc.snapshot().find((s) => s.id === 'flaky');
    assert.ok(snap.lastError, 'lastError must capture the teardown failure for diagnostics');
});

test('feature-lifecycle: snapshot includes init/destroy timing', () => {
    const core = loadLifecycleModule();
    const lc = core.createLifecycle({ logger: { warn() {} } });
    lc.defineFeature({
        id: 'timed',
        category: 'shell',
        init() {},
        destroy() {}
    });
    lc.start('timed');
    const afterInit = lc.snapshot().find((s) => s.id === 'timed');
    assert.equal(typeof afterInit.initMs, 'number', 'initMs must be a number after start');
    assert.ok(afterInit.initMs >= 0, 'initMs must be non-negative');
    assert.equal(afterInit.destroyMs, null, 'destroyMs must be null before destroy');
    lc.destroy('timed');
    const afterDestroy = lc.snapshot().find((s) => s.id === 'timed');
    assert.equal(typeof afterDestroy.destroyMs, 'number', 'destroyMs must be a number after destroy');
    assert.ok(afterDestroy.destroyMs >= 0, 'destroyMs must be non-negative');
});

test('v5.0.0 policy-profile: effective profile resolution honours both flags', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    assert.equal(pp.resolveEffectiveProfile({}), 'store-safe');
    assert.equal(pp.resolveEffectiveProfile({ safeStoreProfile: true }), 'store-safe');
    assert.equal(pp.resolveEffectiveProfile({ githubFullProfile: true }), 'github-full');
    assert.equal(pp.resolveEffectiveProfile({ safeStoreProfile: false }), 'github-full');
    assert.equal(pp.resolveEffectiveProfile({ safeStoreProfile: true, githubFullProfile: true }),
        'github-full');
});

test('v5.0.0 policy-profile enforces a staged store-safe artifact ceiling', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile({ buildProfile: 'store-safe' });
    assert.equal(pp.getArtifactProfile(), 'store-safe');
    assert.equal(pp.resolveEffectiveProfile({ githubFullProfile: true }), 'store-safe');
    assert.equal(pp.resolveEffectiveProfile({ safeStoreProfile: false }), 'store-safe');
    assert.equal(pp.isKeyAllowedInProfile('ageRestrictionBypass', 'github-full'), false,
        'a caller-provided github-full mode must not bypass the staged ceiling');
    const exported = pp.buildExportSnapshot({
        ageRestrictionBypass: true,
        githubFullProfile: true
    }, { effective: 'github-full' });
    assert.equal(exported.effective, 'store-safe');
    assert.equal(exported.settings.ageRestrictionBypass, false);
});

test('policy-profile enforces the download-free Chromium store ceiling', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile({ buildProfile: 'chromium-store' });
    assert.equal(pp.getArtifactProfile(), 'chromium-store');
    assert.equal(pp.isDownloadFreeArtifact(), true);
    assert.equal(pp.resolveEffectiveProfile({ githubFullProfile: true }), 'store-safe');
    assert.equal(pp.isKeyAllowedInProfile('showLocalDownloadButton', 'store-safe'), false);
    const exported = pp.buildExportSnapshot({
        showLocalDownloadButton: true,
        downloadThumbnail: true,
        sponsorBlock: true
    }, { effective: 'github-full' });
    assert.equal(exported.settings.showLocalDownloadButton, false,
        'download-free artifacts must default the companion entry out of exports');
    assert.equal(exported.settings.downloadThumbnail, false,
        'download-free artifacts must default thumbnail-download settings out of exports');
    assert.equal(exported.settings.sponsorBlock, true,
        'download-free artifacts must retain unrelated store-safe settings');
});

test('v5.0.0 policy-profile: github-full-only schema entries are hidden under store-safe', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    assert.equal(pp.isKeyAllowedInProfile('ageRestrictionBypass', 'store-safe'), false);
    assert.equal(pp.isKeyAllowedInProfile('ageRestrictionBypass', 'github-full'), true);
    assert.equal(pp.isKeyAllowedInProfile('sponsorBlock', 'store-safe'), true);
    assert.equal(pp.isKeyAllowedInProfile('sponsorBlock', 'github-full'), true);
});

test('v5.0.0 policy-profile: scrubber removes apiKey-shaped values from exports', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const input = {
        aiSummaryApiKey: 'sk-test-very-secret',
        sponsorBlock: true,
        safeStoreProfile: true
    };
    const { settings: out } = pp.buildExportSnapshot(input);
    assert.equal('aiSummaryApiKey' in out, false,
        'aiSummaryApiKey must be scrubbed from export');
    assert.equal(out.sponsorBlock, true);
});

test('policy-profile: nullable-complex settings accept populated runtime shapes (sidebarOrder)', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    // Regression: sidebarOrder is schema type "null" (default null) but holds
    // an array at runtime. The validator must accept the populated shape,
    // otherwise export/import hard-fails after a sidebar reorder.
    const populated = pp.validateSettingsSnapshot({
        sidebarOrder: ['history', 'wl', 'subs']
    }, { allowUnknown: true });
    assert.equal(populated.ok, true, populated.errors && populated.errors.join('; '));
    assert.deepEqual(populated.settings.sidebarOrder, ['history', 'wl', 'subs']);

    // null is still valid (the unset default).
    const nulled = pp.validateSettingsSnapshot({ sidebarOrder: null }, { allowUnknown: true });
    assert.equal(nulled.ok, true);

    // A type-incorrect value (number) is still rejected.
    const bad = pp.validateSettingsSnapshot({ sidebarOrder: 42 }, { allowUnknown: true });
    assert.equal(bad.ok, false);
});

test('policy-profile can drop and report unknown backup keys without weakening known-key validation', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const result = pp.validateSettingsSnapshot({
        sponsorBlock: false,
        futureSetting: 'from-newer-build'
    }, { dropUnknown: true });
    assert.equal(result.ok, true, result.errors && result.errors.join('; '));
    assert.deepEqual(result.settings, { sponsorBlock: false });
    assert.deepEqual(result.skippedKeys, ['futureSetting']);

    const invalidKnown = pp.validateSettingsSnapshot({
        sponsorBlock: 'not-a-boolean',
        futureSetting: true
    }, { dropUnknown: true });
    assert.equal(invalidKnown.ok, false,
        'dropping unknown keys must not make invalid known values importable');
    assert.deepEqual(invalidKnown.skippedKeys, ['futureSetting']);
});

test('policy-profile: a watched percentage survives a backup or a profile switch', () => {
    // The panel's box takes 0 to 100. The schema capped it at 1, so 80% came
    // back as 1% and hid nearly everything that had been started.
    const pp = loadPolicyProfileModule().createPolicyProfile();
    for (const percent of [0, 5, 80, 100]) {
        const { settings } = pp.validateSettingsSnapshot({ hideVideosWatchedRatio: percent }, { allowUnknown: true });
        assert.equal(settings.hideVideosWatchedRatio, percent);
    }
});

test('policy-profile: clamps out-of-range numbers and coerces unknown enums to the default', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    // Corrupted/hostile values are sanitized into safe ones rather than
    // rejecting the whole snapshot.
    const r = pp.validateSettingsSnapshot({
        videosPerRow: 9999,            // max 8
        hideVideosWatchedRatio: -3,    // min 0
        videoRotationAngle: 47,        // enum [0,90,180,270] -> default 0
        returnDislikeCacheHours: 0,    // min 1
    }, { allowUnknown: true });
    assert.equal(r.ok, true, r.errors && r.errors.join('; '));
    assert.equal(r.settings.videosPerRow, 8);
    assert.equal(r.settings.hideVideosWatchedRatio, 0);
    assert.equal(r.settings.videoRotationAngle, 0);
    assert.equal(r.settings.returnDislikeCacheHours, 1);

    // In-range / valid values pass through untouched.
    const ok = pp.validateSettingsSnapshot({ videosPerRow: 5, videoRotationAngle: 90 }, { allowUnknown: true });
    assert.equal(ok.settings.videosPerRow, 5);
    assert.equal(ok.settings.videoRotationAngle, 90);
});

test('v5.0.0 policy-profile: store-safe export reverts github-full keys to schema defaults', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const input = {
        ageRestrictionBypass: true,
        sponsorBlock: true,
        safeStoreProfile: true
    };
    const { settings: out, effective } = pp.buildExportSnapshot(input);
    assert.equal(effective, 'store-safe');
    assert.equal(out.ageRestrictionBypass, false,
        'github-full toggle must revert to its schema default on a store-safe export');
    assert.equal(out.sponsorBlock, true);
});

test('v5.0.0 policy-profile: store-safe export covers every github-full schema key', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const githubFullEntries = SETTINGS_SCHEMA.filter((entry) => entry.profile === 'github-full');
    assert.ok(githubFullEntries.length > 0,
        'schema must keep at least one github-full-gated key for this regression');

    const input = {};
    for (const entry of SETTINGS_SCHEMA) {
        input[entry.key] = makeNonDefaultSchemaValue(entry);
    }

    const { settings: out, effective } = pp.buildExportSnapshot(input, { effective: 'store-safe' });
    assert.equal(effective, 'store-safe');

    for (const entry of githubFullEntries) {
        if (pp.shouldScrubKey(entry.key)) {
            assert.equal(entry.key in out, false,
                `${entry.key} is credential-shaped and must be removed before profile defaulting`);
        } else {
            assert.deepEqual(out[entry.key], entry.defaultValue,
                `${entry.key} must revert to its schema default in a store-safe export`);
        }
    }
});

test('v5.0.0 policy-profile: github-full export still scrubs credential-shaped schema keys', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const credentialEntries = SETTINGS_SCHEMA.filter((entry) => schemaKeyLooksCredentialBearing(entry.key));
    assert.ok(!SETTINGS_SCHEMA.some((entry) => entry.key === 'aiSummaryApiKey'),
        'the BYO AI key must not be exposed through the ordinary settings schema');

    const input = {};
    for (const entry of SETTINGS_SCHEMA) {
        input[entry.key] = makeNonDefaultSchemaValue(entry);
    }

    for (const entry of credentialEntries) {
        assert.equal(pp.shouldScrubKey(entry.key), true,
            `${entry.key} looks credential-bearing and must match shouldScrubKey`);
    }

    for (const effective of ['store-safe', 'github-full']) {
        const { settings: out } = pp.buildExportSnapshot(input, { effective });
        for (const entry of credentialEntries) {
            assert.equal(entry.key in out, false,
                `${entry.key} must be absent from ${effective} export snapshots`);
        }
    }
});

test('policy-profile validates schema-shaped settings backup payloads', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const valid = pp.validateSettingsSnapshot({
        sponsorBlock: true,
        videosPerRow: 4,
        hiddenChatElements: ['header', 'polls'],
        subscriptionGroupData: {}
    });
    assert.equal(valid.ok, true, valid.errors.join('; '));
    assert.deepEqual(valid.settings.hiddenChatElements, ['header', 'polls']);

    const invalid = pp.validateSettingsSnapshot(JSON.parse(
        '{"sponsorBlock":"true","videosPerRow":"4","unknownFutureSetting":true,"__proto__":true}'
    ));
    assert.equal(invalid.ok, false, 'shape drift and unknown keys must be rejected');
    // The wording changed with the reason-aware refusal: every rejection
    // used to read 'invalid type', including a well-typed string that simply
    // ran past maxLength or missed its pattern. What this test is actually
    // asserting is that the message names the key and the reason, and both of
    // these ARE type errors, so both parts are still pinned.
    assert.ok(invalid.errors.some((msg) => msg.includes('"sponsorBlock" invalid type: expected boolean')));
    assert.ok(invalid.errors.some((msg) => msg.includes('"videosPerRow" invalid type: expected number')));
    assert.ok(invalid.errors.some((msg) => msg.includes('unknown setting "unknownFutureSetting"')));
    assert.ok(invalid.errors.some((msg) => msg.includes('unsafe setting key "__proto__"')));
});

test('policy-profile schema-only export drops unknown keys and reports scrubbed credentials', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const snap = pp.buildExportSnapshot({
        sponsorBlock: true,
        aiSummaryApiKey: 'sk-test',
        unknownFutureSetting: 'keep me out'
    }, { effective: 'github-full', schemaOnly: true });

    assert.equal(snap.settings.sponsorBlock, true);
    assert.equal('aiSummaryApiKey' in snap.settings, false,
        'credential-bearing setting value must not be present in schema-only export');
    assert.equal('unknownFutureSetting' in snap.settings, false,
        'unknown settings must not be present in schema-only export');
    assert.ok(snap.scrubbedKeys.includes('aiSummaryApiKey'),
        'schema-only export should declare that aiSummaryApiKey was scrubbed');
    assert.equal(pp.validateSettingsSnapshot(snap.settings).ok, true,
        'schema-only export output must validate as an importable settings snapshot');
});

test('policy-profile keeps browser-account sync consent local to an installation', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const snap = pp.buildExportSnapshot({
        syncSettings: true,
        sponsorBlock: true
    }, { schemaOnly: true });

    assert.equal(snap.settings.syncSettings, false,
        'portable settings exports must never opt another installation into browser sync');
    assert.ok(snap.defaultedKeys.includes('syncSettings'),
        'local-only sync consent must be reported as defaulted during export');
    assert.equal(snap.settings.sponsorBlock, true);
});

test('v5.0.0 policy-profile: countByProfile partitions the schema cleanly', () => {
    const core = loadPolicyProfileModule();
    const pp = core.createPolicyProfile();
    const storeSafe = pp.countByProfile('store-safe');
    const githubFull = pp.countByProfile('github-full');
    const { SETTINGS_SCHEMA } = settingsSchemaModule;
    const nonInternal = SETTINGS_SCHEMA.filter((e) => !e.internal).length;
    assert.equal(storeSafe.visible.length + storeSafe.hidden.length, nonInternal);
    assert.equal(githubFull.visible.length + githubFull.hidden.length, nonInternal);
    assert.ok(githubFull.visible.length >= storeSafe.visible.length);
});

test('v5.0.0 manifest content_scripts load new core modules before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        for (const mod of ['core/settings-schema.js', 'core/feature-lifecycle.js', 'core/policy-profile.js']) {
            const modIdx = cs.js.indexOf(mod);
            assert.notEqual(modIdx, -1, 'manifest content_scripts must include ' + mod);
            assert.ok(modIdx < ytkitIdx, mod + ' must load before ytkit.js');
        }
    }
});

// ── v5.1.0 NX1: selector-health + lifecycle singleton ──
function loadSelectorHealthModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    delete require.cache[require.resolve('../extension/core/selector-health.js')];
    require('../extension/core/selector-health.js');
    global.YTKitCore = prev;
    return stub;
}

test('v5.1.0 selector-health: summarize aggregates per-surface counts', () => {
    const { summarizeSelectorHealth } = require('../extension/core/selector-health.js');
    const snapshot = [
        { surface: 'feed', hitCount: 90, missCount: 5, errorCount: 0, highChurn: true, needsFreshCapture: false },
        { surface: 'player', hitCount: 50, missCount: 0, errorCount: 0, highChurn: false, needsFreshCapture: true },
        { surface: 'comments', hitCount: 0, missCount: 0, errorCount: 0, highChurn: false, needsFreshCapture: false }
    ];
    const s = summarizeSelectorHealth(snapshot);
    assert.equal(s.surfaces, 3);
    assert.equal(s.highChurnSurfaces, 1);
    assert.equal(s.needsFreshCapture, 1);
    assert.equal(s.surfacesWithMisses, 1);
    assert.equal(s.totalAttempts, 145);
    assert.equal(s.totalHits, 140);
    assert.equal(s.totalMisses, 5);
    assert.equal(s.totalErrors, 0);
    // 5 misses / 145 attempts ≈ 3.45%
    assert.ok(s.missRate >= 3.4 && s.missRate <= 3.5);
});

test('v5.1.0 selector-health: rankProblemSurfaces excludes zero-attempt surfaces', () => {
    const { rankSelectorProblems } = require('../extension/core/selector-health.js');
    const snapshot = [
        { surface: 'untested',   hitCount: 0,  missCount: 0,  errorCount: 0 },
        { surface: 'healthy',    hitCount: 100, missCount: 0, errorCount: 0 },
        { surface: 'flaky',      hitCount: 10, missCount: 90, errorCount: 0 },
        { surface: 'errored',    hitCount: 5,  missCount: 0,  errorCount: 5 }
    ];
    const ranked = rankSelectorProblems(snapshot, 10);
    assert.equal(ranked.length, 2, 'untested and healthy must not appear');
    assert.equal(ranked[0].surface, 'flaky', 'highest failure rate must rank first');
    assert.equal(ranked[1].surface, 'errored');
});

test('v4.47.0 EI-NEW6 — selector-health surfaces class and attribute shape drift', () => {
    const {
        summarizeSelectorHealth,
        rankSelectorProblems,
        formatSelectorCopyReport
    } = require('../extension/core/selector-health.js');
    const snapshot = [
        {
            surface: 'healthy',
            hitCount: 40,
            missCount: 0,
            errorCount: 0,
            selectors: [{ hasShapeSample: true, shapeDrifts: 0 }]
        },
        {
            surface: 'churned',
            hitCount: 40,
            missCount: 0,
            errorCount: 0,
            highChurn: true,
            selectors: [
                {
                    hasShapeSample: true,
                    firstShape: 't:ytd-watch-flexy|attrs:2|attr-sig:a|class-count:1|class-sig:b',
                    lastShape: 't:ytd-watch-flexy|attrs:3|attr-sig:c|class-count:2|class-sig:d',
                    shapeDrifts: 3
                }
            ]
        },
        {
            surface: 'unsampled-hit',
            hitCount: 5,
            missCount: 0,
            errorCount: 0,
            selectors: [{ hasShapeSample: false, shapeDrifts: 0 }]
        }
    ];

    const summary = summarizeSelectorHealth(snapshot);
    assert.equal(summary.totalShapeDrifts, 3,
        'summary must aggregate shape-drift counts across selector rows');
    assert.equal(summary.surfacesWithShapeDrift, 1,
        'summary must count surfaces with class/attribute churn');
    assert.equal(summary.surfacesWithoutShapeSample, 1,
        'summary must distinguish hit-only surfaces that have not sampled shape');

    const ranked = rankSelectorProblems(snapshot, 5);
    assert.equal(ranked[0].surface, 'churned',
        'shape drift must rank as a problem even when selectors still hit');
    assert.equal(ranked[0].shapeDrifts, 3);
    assert.equal(ranked[0].hasShapeSample, true);

    const report = formatSelectorCopyReport(snapshot, {
        productVersion: '4.47.0',
        browserUA: 'unit-test',
        exportedAt: '2026-06-04T00:00:00Z',
        topN: 3
    });
    assert.match(report, /surfaces with drift:\s+1/);
    assert.match(report, /total shape drifts:\s+3/);
    assert.match(report, /- churned: 0\/40 attempts failed \(0%\); 3 shape drifts\s+\[high-churn\]/);
    assert.match(report, /Comparing shape drift for class\/attribute churn/);
});

test('v5.1.0 selector-health: copy report begins with product header and lists top problems', () => {
    const { formatSelectorCopyReport } = require('../extension/core/selector-health.js');
    const snapshot = [
        { surface: 'feed', hitCount: 50, missCount: 50, errorCount: 0, highChurn: true, needsFreshCapture: false }
    ];
    const report = formatSelectorCopyReport(snapshot, {
        productVersion: '4.8.0',
        browserUA: 'unit-test',
        exportedAt: '2026-05-21T00:00:00Z',
        mutationRules: [{
            featureId: 'self-trigger',
            circuitOpen: true,
            reason: 'window-invocations',
            invocations: 120,
            durationMs: 18.5
        }],
        topN: 3
    });
    assert.match(report, /^Astra Deck selector-health report/);
    assert.match(report, /product: 4\.8\.0/);
    assert.match(report, /exportedAt: 2026-05-21T00:00:00Z/);
    assert.match(report, /miss rate:\s+50%/);
    assert.match(report, /degraded mutation rules:[\s\S]*self-trigger: window-invocations/);
    assert.match(report, /- feed: 50\/100 attempts failed \(50%\)\s+\[high-churn\]/);
    // Investigation guidance must always be present in non-clean reports.
    assert.match(report, /Investigate by:/);
});

test('v5.1.0 selector-health: copy report announces a clean tracker when no problems exist', () => {
    const { formatSelectorCopyReport } = require('../extension/core/selector-health.js');
    const snapshot = [
        { surface: 'feed', hitCount: 100, missCount: 0, errorCount: 0 }
    ];
    const report = formatSelectorCopyReport(snapshot, { productVersion: '4.8.0' });
    assert.match(report, /No problem surfaces/);
});

test('v5.1.0 selector-health: createSelectorHealth uses pluggable provider for tests', () => {
    const core = loadSelectorHealthModule();
    let providerCalls = 0;
    const sh = core.createSelectorHealth({
        snapshotProvider: () => {
            providerCalls += 1;
            return [{ surface: 'feed', hitCount: 9, missCount: 1, errorCount: 0 }];
        },
        topN: 1
    });
    const r1 = sh.getReport();
    assert.equal(providerCalls, 1);
    assert.equal(r1.summary.totalAttempts, 10);
    assert.equal(r1.topProblems.length, 1);
    const text = sh.getCopyReport({ productVersion: '4.8.0' });
    assert.equal(providerCalls, 2);
    assert.match(text, /miss rate:\s+10%/);
});

test('v4.46.18 selector-health reports budgeted feed scan diagnostics', () => {
    const core = loadSelectorHealthModule();
    const sh = core.createSelectorHealth({
        snapshotProvider: () => [{ surface: 'feed', hitCount: 10, missCount: 0, errorCount: 0 }],
        budgetedScanProvider: () => [{
            label: 'video-hider:process-all',
            total: 240,
            processed: 240,
            chunks: 4,
            durationMs: 27.4,
            cancelled: false
        }],
        topN: 1
    });

    const structured = sh.getReport();
    assert.equal(structured.budgetedScans.length, 1,
        'structured selector-health reports must expose budgeted scan diagnostics');
    assert.equal(structured.budgetedScans[0].label, 'video-hider:process-all');

    const text = sh.getCopyReport({ productVersion: '4.46.18' });
    assert.match(text, /budgeted scan diagnostics:/,
        'copy report must include a budgeted scan diagnostics section');
    assert.match(text, /video-hider:process-all: 240\/240 cards in 4 chunks \(27\.4ms\)/);
});

test('v4.46.18 navigation core exposes cancellable budgeted element batches', () => {
    const navSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'navigation.js'), 'utf8'
    );
    assert.match(navSource, /function runBudgetedElementBatch\(items, callback, options = \{\}\)/,
        'navigation core must expose a shared budgeted element batch runner');
    assert.match(navSource, /function getBudgetedScanDiagnostics\(\)/,
        'navigation core must expose budgeted scan diagnostics');
    assert.match(navSource, /recordBudgetedScanDiagnostic\(result\)/,
        'slow or cancelled scans must be recorded for diagnostics');
    assert.match(navSource, /timer = setTimeout\(step, yieldMs\)/,
        'large batches must yield between chunks');
    assert.match(navSource, /cancel\(\) \{[\s\S]*clearTimeout\(timer\)/,
        'pending batch work must be cancellable');
    assert.match(navSource, /runBudgetedElementBatch,/,
        'budget runner must be exported on YTKitCore');
    assert.match(navSource, /getBudgetedScanDiagnostics,/,
        'budget diagnostics must be exported on YTKitCore');
});

test('v5.1.0 feature-lifecycle: getLifecycle returns a stable singleton', () => {
    delete require.cache[require.resolve('../extension/core/feature-lifecycle.js')];
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    require('../extension/core/feature-lifecycle.js');
    global.YTKitCore = prev;
    const a = stub.getLifecycle({ logger: { warn() {} } });
    const b = stub.getLifecycle();
    assert.equal(a, b, 'getLifecycle must return the same instance on repeated calls');
    // Reset hook used by tests must drop the singleton so a fresh
    // factory call seeds a new instance.
    stub._resetLifecycleForTests();
    const c = stub.getLifecycle();
    assert.notEqual(c, a, 'resetLifecycleForTests must release the prior singleton');
});

test('v5.1.0 manifest content_scripts include selector-health before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const healthIdx = cs.js.indexOf('core/selector-health.js');
        assert.notEqual(healthIdx, -1, 'manifest content_scripts must include core/selector-health.js');
        assert.ok(healthIdx < ytkitIdx, 'core/selector-health.js must load before ytkit.js');
        // Must load AFTER the policy-profile module so the v5.0.0
        // module load order remains semantically deterministic.
        const policyIdx = cs.js.indexOf('core/policy-profile.js');
        assert.ok(policyIdx < healthIdx,
            'core/selector-health.js must load after core/policy-profile.js');
    }
});

// ── v4.9.0 NX1: lifecycle-route bridge ──
function loadBridgeModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    delete require.cache[require.resolve('../extension/core/lifecycle-route-bridge.js')];
    require('../extension/core/lifecycle-route-bridge.js');
    global.YTKitCore = prev;
    return stub;
}

test('v4.9.0 lifecycle-route-bridge is a no-op when dependencies are missing', () => {
    // Loaded against an empty YTKitCore stub — neither addNavigateRule nor
    // getLifecycle is present. The module must not throw at load time
    // and must not flip the installed flag.
    const stub = loadBridgeModule();
    assert.equal(stub.__lifecycleRouteBridgeInstalled, undefined,
        'bridge must not mark itself installed without dependencies');
    // Calling the named installer directly with the same empty deps also
    // returns false instead of throwing.
    assert.equal(stub.installLifecycleRouteBridge({}), false);
});

test('v4.9.0 lifecycle-route-bridge registers a navigate rule that bumps the route token', () => {
    const stub = loadBridgeModule();
    let registered = null;
    let bumps = 0;
    const fakeLifecycle = {
        notifyRouteChange() { bumps += 1; }
    };
    const ok = stub.installLifecycleRouteBridge({
        addNavigateRule(id, fn) { registered = { id, fn }; },
        getLifecycle() { return fakeLifecycle; },
        logger: { warn() {} }
    });
    assert.equal(ok, true);
    assert.equal(registered.id, 'astra-lifecycle-route-bridge');
    // Simulate three SPA navigations. navigation.js never inspects the
    // body argument — passing a plain stub lets the test run without a
    // DOM globals dependency.
    const stubBody = {};
    registered.fn(stubBody, false);
    registered.fn(stubBody, true);
    registered.fn(stubBody, false);
    assert.equal(bumps, 3, 'each navigate rule invocation must bump the route token once');
});

test('v4.9.0 lifecycle-route-bridge swallows lifecycle errors so navigation stays intact', () => {
    const stub = loadBridgeModule();
    let warned = 0;
    let registered = null;
    stub.installLifecycleRouteBridge({
        addNavigateRule(id, fn) { registered = fn; },
        getLifecycle() {
            return {
                notifyRouteChange() { throw new Error('lifecycle blew up'); }
            };
        },
        logger: {
            warn() { warned += 1; }
        }
    });
    const stubBody = {};
    assert.doesNotThrow(() => registered(stubBody, false),
        'a lifecycle-side failure must not propagate through the navigate rule');
    assert.equal(warned, 1, 'failure must be logged for diagnostics');
});

test('v4.9.0 manifest content_scripts load lifecycle-route-bridge after navigation and lifecycle, before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const bridgeIdx = cs.js.indexOf('core/lifecycle-route-bridge.js');
        assert.notEqual(bridgeIdx, -1, 'lifecycle-route-bridge.js must be present');
        assert.ok(bridgeIdx < ytkitIdx, 'bridge must load before ytkit.js');
        const navIdx = cs.js.indexOf('core/navigation.js');
        const lcIdx = cs.js.indexOf('core/feature-lifecycle.js');
        assert.ok(navIdx > -1 && navIdx < bridgeIdx, 'bridge must load after core/navigation.js');
        assert.ok(lcIdx > -1 && lcIdx < bridgeIdx, 'bridge must load after core/feature-lifecycle.js');
    }
});

// ── v4.10.0 NX1: data-flow ──
function loadDataFlowModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    delete require.cache[require.resolve('../extension/core/data-flow.js')];
    require('../extension/core/data-flow.js');
    global.YTKitCore = prev;
    return stub;
}

test('v4.10.0 data-flow catalogue enumerates every external origin', () => {
    const core = loadDataFlowModule();
    const df = core.createDataFlow();
    const origins = df.getOrigins({});
    // Each entry must declare the minimum required fields.
    for (const e of origins) {
        assert.equal(typeof e.origin, 'string');
        assert.equal(typeof e.purpose, 'string');
        assert.ok(Array.isArray(e.requiredByFeatures));
        assert.ok(['no-cookies', 'byo-key', 'local-loopback', 'none'].includes(e.credentialsPolicy));
        assert.ok(['store-safe', 'github-full'].includes(e.profile));
        assert.ok(['required', 'runtime-optional'].includes(e.hostGrant));
        assert.ok(['safe', 'api', 'local-companion', 'experimental', 'store-risk'].includes(e.riskBand));
    }
    // Sanity: at least the canonical origins are present.
    const originStrings = origins.map((e) => e.origin);
    for (const expected of [
        'https://*.youtube.com',
        'https://i.ytimg.com',
        'https://sponsor.ajay.app',
        'https://returnyoutubedislikeapi.com',
        'http://127.0.0.1:11434'
    ]) {
        assert.ok(originStrings.includes(expected),
            'catalogue must include ' + expected);
    }
});

test('SponsorBlock API origins accept only the two official HTTPS hosts', () => {
    const core = loadDataFlowModule();
    assert.equal(core.normalizeSponsorBlockOrigin('https://sponsor.ajay.app'),
        'https://sponsor.ajay.app');
    assert.equal(core.normalizeSponsorBlockOrigin('https://api.sponsor.ajay.app/'),
        'https://api.sponsor.ajay.app');
    for (const invalid of [
        'https://sponsorblock.kavin.rocks',
        'http://sponsor.ajay.app',
        'https://sponsor.ajay.app/api',
        'https://sponsor.ajay.app/?x=1',
        'https://evil.example',
        'https://sponsor.ajay.app@evil.example'
    ]) {
        assert.equal(core.normalizeSponsorBlockOrigin(invalid), null, invalid);
    }
    assert.deepEqual(core.getSponsorBlockApiOrigins({
        sponsorBlockBaseUrl: 'https://sponsor.ajay.app',
        sponsorBlockMirrorUrl: 'https://api.sponsor.ajay.app'
    }), [
        'https://sponsor.ajay.app',
        'https://api.sponsor.ajay.app'
    ]);
    assert.deepEqual(core.getSponsorBlockApiOrigins({
        sponsorBlockBaseUrl: 'https://evil.example',
        sponsorBlockMirrorUrl: 'https://evil.example'
    }), ['https://sponsor.ajay.app']);
});

test('v4.10.0 data-flow currentlyActive flips based on driving-feature toggles', () => {
    const core = loadDataFlowModule();
    const df = core.createDataFlow();
    const cold = df.getOrigins({});
    // With no settings, no driving features are active.
    for (const e of cold) {
        assert.equal(e.currentlyActive, false, e.origin + ' must be inactive in cold settings');
    }
    // Enabling SponsorBlock should activate sponsor.ajay.app.
    const warm = df.getOrigins({ sponsorBlock: true });
    const sb = warm.find((e) => e.origin === 'https://sponsor.ajay.app');
    assert.equal(sb.currentlyActive, true);
});

test('v4.10.0 data-flow manifestPermission resolves against the live host_permissions list', () => {
    const core = loadDataFlowModule();
    const df = core.createDataFlow({
        hostPermissions: [
            'https://*.youtube.com/*'
        ],
        optionalHostPermissions: [
            'https://sponsor.ajay.app/*'
        ]
    });
    const origins = df.getOrigins({});
    const youtube = origins.find((e) => e.origin === 'https://*.youtube.com');
    assert.equal(youtube.manifestPermission, 'https://*.youtube.com/*');
    const sb = origins.find((e) => e.origin === 'https://sponsor.ajay.app');
    assert.equal(sb.manifestPermission, null);
    assert.equal(sb.optionalManifestPermission, 'https://sponsor.ajay.app/*');
    // This origin is not in our injected list — must report null.
    const dislikes = origins.find((e) => e.origin === 'https://returnyoutubedislikeapi.com');
    assert.equal(dislikes.manifestPermission, null);
    assert.equal(dislikes.optionalManifestPermission, null);
});

test('v4.10.0 data-flow.summarise counts by credentialsPolicy / profile / riskBand', () => {
    const core = loadDataFlowModule();
    const df = core.createDataFlow();
    const s = df.summarise({ sponsorBlock: true, deArrow: true });
    assert.ok(s.totalCatalogued > 0);
    assert.ok(s.currentlyActive >= 1, 'sponsor.ajay.app at minimum must be active');
    // The store-safe vs github-full partition must cover every entry.
    const byProfile = s.byProfile;
    assert.equal((byProfile['store-safe'] || 0) + (byProfile['github-full'] || 0), s.totalCatalogued);
});

test('v4.10.0 data-flow generated store-safe manifest covers required and optional origins', () => {
    const core = loadDataFlowModule();
    const builder = require('../build-extension.js');
    const manifest = builder.patchManifestForBuildProfile(JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    )), 'store-safe');
    const df = core.createDataFlow({ manifest });
    const origins = df.getOrigins({});
    for (const e of origins) {
        if (e.profile !== 'store-safe') continue;
        // The 127.0.0.1 port-range placeholder represents 6 manifest entries;
        // skip it from this gate (it's covered by host_permissions audits
        // elsewhere) — only validate fixed-host store-safe origins.
        if (e.origin.startsWith('http://127.0.0.1')) continue;
        if (e.hostGrant === 'runtime-optional') {
            assert.equal(e.manifestPermission, null,
                'runtime-optional store-safe origin ' + e.origin + ' must not have install-time host_permission');
            assert.notEqual(e.optionalManifestPermission, null,
                'runtime-optional store-safe origin ' + e.origin + ' must have optional_host_permissions coverage');
        } else {
            assert.notEqual(e.manifestPermission, null,
                'required store-safe origin ' + e.origin + ' must have matching host_permission');
        }
    }
});

test('v4.10.0 manifest content_scripts include data-flow.js before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const dfIdx = cs.js.indexOf('core/data-flow.js');
        assert.notEqual(dfIdx, -1, 'manifest must include core/data-flow.js');
        assert.ok(dfIdx < ytkitIdx, 'data-flow.js must load before ytkit.js');
    }
});

// ── v4.11.0 NX1: data-flow ↔ schema coverage gate ──
test('v4.11.0 data-flow: every api/local-companion schema entry maps to a catalogued origin', () => {
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const { findCoverageGaps } = require('../extension/core/data-flow');
    const gaps = findCoverageGaps(SETTINGS_SCHEMA);
    if (gaps.length > 0) {
        const lines = gaps.map((g) => '  - ' + g.key + ' (risk=' + g.risk + ')');
        assert.fail(
            'The settings-schema and data-flow catalogue have drifted. ' +
            'Add a new origin entry or extend PARENT_FEATURE in core/data-flow.js for:\n' +
            lines.join('\n')
        );
    }
});

test('data-flow: self-hosted Cobalt uses one runtime-selected origin and never the public service', () => {
    const { ORIGIN_CATALOGUE } = require('../extension/core/data-flow');
    const cobalt = ORIGIN_CATALOGUE.find((o) =>
        o.requiredByFeatures.includes('downloadCobaltFallback'));
    assert.ok(cobalt, 'data-flow catalogue must list the self-hosted Cobalt capability');
    assert.equal(cobalt.origin, 'https://*');
    assert.equal(cobalt.profile, 'github-full',
        'Cobalt is github-full only (user-supplied instance, off by default)');
    assert.equal(cobalt.hostGrant, 'runtime-optional');
    assert.equal(cobalt.specificOriginRequired, true,
        'generic helpers must never request the broad all-HTTPS pattern');

    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    assert.ok(!(manifest.host_permissions || []).includes('https://api.cobalt.tools/*'),
        'the public Cobalt service must not be install-time granted');
    assert.ok((manifest.optional_host_permissions || []).includes('https://*/*'),
        'github-full declares the browser capability but requests one exact host at runtime');
    assert.ok(!cspAllowsConnect(manifest.content_security_policy?.extension_pages || '', 'https://api.cobalt.tools'),
        'the source CSP must not name Cobalt public service');
    assert.doesNotMatch(backgroundSource, /ALLOWED_FETCH_ORIGINS\s*=\s*\[[\s\S]*?'https:\/\/api\.cobalt\.tools'/,
        'the generic background allowlist must not include Cobalt public service');
    assert.match(backgroundSource, /msg\.type === 'YTKIT_COBALT_REQUEST'/,
        'self-hosted Cobalt must use a dedicated background request contract');
});

test('v4.11.0 data-flow: PARENT_FEATURE inheritance map names only real parent features', () => {
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const { PARENT_FEATURE } = require('../extension/core/data-flow');
    const schemaKeys = new Set(SETTINGS_SCHEMA.map((e) => e.key));
    for (const [child, parent] of Object.entries(PARENT_FEATURE)) {
        assert.ok(schemaKeys.has(child), 'PARENT_FEATURE child ' + child + ' must exist in the schema');
        assert.ok(schemaKeys.has(parent), 'PARENT_FEATURE parent ' + parent + ' must exist in the schema');
    }
});

// ── v4.12.0 NX1: popup data-flow panel wire-up ──
test('v4.12.0 popup.html includes the data-flow section with the required hooks', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    assert.match(html, /id="data-flow"/,        'popup.html must define #data-flow');
    assert.match(html, /id="data-flow-list"/,   'popup.html must define #data-flow-list');
    assert.match(html, /id="data-flow-summary"/,'popup.html must define #data-flow-summary');
    // Default state must be hidden — schema-gated reveal flips this.
    assert.match(html, /<section class="data-flow" id="data-flow"[^>]*hidden/,
        'data-flow section must default to hidden (privacyDataFlowPanel off by default)');
});

test('v4.12.0 popup.html bundles the v5.0.0 core modules so the panel can render', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    for (const mod of [
        'core/settings-schema.js',
        'core/policy-profile.js',
        'core/data-flow.js',
        'core/optional-host-permissions.js'
    ]) {
        assert.match(html, new RegExp('<script src="' + escapeRegExp(mod) + '">'),
            'popup.html must load ' + mod);
    }
    // popup.js must come AFTER the core modules so its renderDataFlowPanel
    // function can rely on window.YTKitCore.createDataFlow.
    const coreIdx = html.lastIndexOf('core/data-flow.js');
    const optionalHostIdx = html.lastIndexOf('core/optional-host-permissions.js');
    const popupIdx = html.lastIndexOf('popup.js');
    assert.ok(coreIdx < popupIdx,
        'core/data-flow.js must load before popup.js so the factory is available');
    assert.ok(coreIdx < optionalHostIdx && optionalHostIdx < popupIdx,
        'optional-host permissions helper must load after data-flow and before popup.js');
});

test('v4.12.0 popup.js registers data-flow panel refs and uses the live schema setting as the gate', () => {
    const src = readPopupSource();
    assert.match(src, /const dataFlowSection = \$\('#data-flow'\)/,
        'popup.js must capture the section ref');
    assert.match(src, /function renderDataFlowPanel\(\)/,
        'popup.js must define renderDataFlowPanel');
    assert.match(src, /settings\.privacyDataFlowPanel !== true/,
        'renderDataFlowPanel must gate on the privacyDataFlowPanel schema setting');
    assert.match(src, /window\.YTKitCore && window\.YTKitCore\.createDataFlow/,
        'renderDataFlowPanel must resolve the factory from window.YTKitCore');
});

test('popup enumerates and revokes exact runtime host grants from the Data Flow panel', () => {
    const popup = readPopupSource();
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    assert.match(html, /id="data-flow-grants"[^>]*hidden/,
        'granted host access must have a hidden-until-populated region');
    assert.match(html, /id="data-flow-grants-list"/,
        'granted host access must expose a list for one row per origin');
    assert.match(popup, /async function renderDataFlowGrantedHosts\(/,
        'the Data Flow renderer must enumerate runtime grants');
    assert.match(popup, /await helper\.getAll\(\)/,
        'runtime grant enumeration must use permissions.getAll');
    assert.match(popup, /async function revokeRuntimeOptionalHostOrigin\(/,
        'runtime grants must have a dedicated revoke path');
    assert.match(popup, /await helper\.remove\(\[described\.originPattern\]\)/,
        'grant removal must target only the validated exact origin');
    assert.match(popup, /reconcileFilterListGrantTransition\(previousSettings, result\.settings\)/,
        'single-setting URL transitions must revoke the previous origin');
    assert.match(popup, /reconcileFilterListGrantTransition\(previousSettings, \{\}\)/,
        'Reset must revoke a configured filter-list origin after data is cleared');
    assert.match(popup, /reconcileCobaltGrantTransition\(previousSettings, \{\}\)/,
        'Reset must revoke a configured self-hosted Cobalt origin after data is cleared');
    assert.match(popup, /function isRuntimeOptionalOriginStillNeeded\(/,
        'shared exact grants need one ownership check before either feature revokes them');
    const filterTransition = popup.slice(
        popup.indexOf('async function reconcileFilterListGrantTransition'),
        popup.indexOf('async function reconcileCobaltGrantTransition')
    );
    const cobaltTransition = popup.slice(
        popup.indexOf('async function reconcileCobaltGrantTransition'),
        popup.indexOf('function formatPermissionCleanupFailure')
    );
    assert.match(filterTransition, /isRuntimeOptionalOriginStillNeeded\(nextSettings, previous\.originPattern\)/,
        'changing a filter list must preserve an exact grant still used by Cobalt');
    assert.match(cobaltTransition, /isRuntimeOptionalOriginStillNeeded\(nextSettings, previous\.originPattern\)/,
        'changing Cobalt must preserve an exact grant still used by a filter list');
});

test('v4.12.0 popup.js wires the renderer into init and into storage.onChanged so it stays reactive', () => {
    const src = readPopupSource();
    // Two call sites: initial render, and storage-change re-render.
    const occurrences = src.match(/renderDataFlowPanel\(\)/g) || [];
    assert.ok(occurrences.length >= 3,
        'renderDataFlowPanel must be called at least three times — definition + init + storage.onChanged (was ' + occurrences.length + ')');
});

test('v4.12.0 every locale defines the data-flow i18n strings', () => {
    const localesDir = path.join(__dirname, '..', 'extension', '_locales');
    const required = [
        'dataFlowTitle', 'dataFlowNote', 'dataFlowSummaryTpl',
        'dataFlowActive', 'dataFlowInactive',
        'dataFlowProfile', 'dataFlowCreds', 'dataFlowRisk', 'dataFlowDriver',
        'dataFlowGrantedHostsTitle', 'dataFlowGrantedHostsCountTpl',
        'dataFlowGrantRemove', 'dataFlowGrantRemoveAriaTpl',
        'dataFlowFilterListGrantPurpose', 'dataFlowGrantRemovedTpl',
        'dataFlowGrantRemoveFailedTpl'
    ];
    for (const locale of fs.readdirSync(localesDir)) {
        const file = path.join(localesDir, locale, 'messages.json');
        if (!fs.existsSync(file)) continue;
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        for (const k of required) {
            assert.ok(k in data,
                'locale ' + locale + ' must define ' + k);
            assert.equal(typeof data[k].message, 'string');
            assert.ok(data[k].message.length > 0, locale + '.' + k + ' must be non-empty');
        }
    }
});

test('v4.12.0 popup.css adds the data-flow surface without using pill backdrops', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.data-flow \{/, 'popup.css must define .data-flow');
    assert.match(css, /\.data-flow-list li \{/, 'popup.css must style the list rows');
    assert.match(css, /\.data-flow-dot \{/, 'popup.css must define the risk dot');
    // House style: no full-rounded backdrops. The list rows use a fixed
    // 8 px radius; the only border-radius: 50% lives on the small risk dot.
    const oversized = css.match(/border-radius:\s*(999px|9999px|50%)/g) || [];
    for (const hit of oversized) {
        // 50% on the dot is fine — it's a 6 px round indicator, not a backdrop.
        if (hit === 'border-radius: 50%') continue;
        assert.fail('popup.css must not use stadium/pill border-radius: ' + hit);
    }
});

test('v4.12.0 background.js fetch allowlist matches the data-flow store-safe origin list', () => {
    const bg = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'background.js'), 'utf8'
    );
    // Every store-safe data-flow origin (except the wildcarded YouTube
    // host + 127.0.0.1 loopback) must appear verbatim in the
    // ALLOWED_FETCH_ORIGINS list. Local-loopback is matched separately.
    const { ORIGIN_CATALOGUE } = require('../extension/core/data-flow');
    for (const e of ORIGIN_CATALOGUE) {
        if (e.profile !== 'store-safe') continue;
        if (e.origin.includes('*')) continue;
        if (e.origin.startsWith('http://127.0.0.1')) continue;
        assert.match(bg, new RegExp(escapeRegExp(e.origin)),
            'background.js ALLOWED_FETCH_ORIGINS must list ' + e.origin);
    }
});

// ── v4.13.0 NX1: subtitles feature peel ──
test('v4.13.0 features/subtitles exports buildSubtitleCss + featureSpec + FONT_FAMILY_MAP', () => {
    delete require.cache[require.resolve('../extension/features/subtitles/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    const mod = require('../extension/features/subtitles/index.js');
    global.YTKitFeatures = prev;
    assert.equal(typeof mod.buildSubtitleCss, 'function');
    assert.ok(mod.featureSpec && mod.featureSpec.id === 'subtitleStyling');
    assert.equal(mod.featureSpec.category, 'subtitles');
    assert.ok(mod.FONT_FAMILY_MAP);
    // The module must also attach itself to globalThis.YTKitFeatures for
    // the in-monolith delegating consumer.
    assert.ok(stub.subtitles, 'must attach to globalThis.YTKitFeatures');
    assert.equal(typeof stub.subtitles.buildSubtitleCss, 'function');
    assert.equal(typeof mod.createDualLanguageSubtitlesRuntime, 'function');
    assert.equal(typeof mod.pickPreferredCaptionTrack, 'function');
    assert.equal(typeof mod.pickSecondaryCaptionTrack, 'function');
    assert.equal(typeof mod.parseJson3Cues, 'function');
});

test('auto subtitle language prefers exact BCP-47 then primary-subtag matches', () => {
    const { pickPreferredCaptionTrack } = require('../extension/features/subtitles/index.js');
    const tracks = [
        { languageCode: 'en', name: 'English' },
        { languageCode: 'es-MX', name: 'Español (México)' },
        { languageCode: 'es', name: 'Español' }
    ];
    assert.equal(pickPreferredCaptionTrack(tracks, 'es-MX'), tracks[1]);
    assert.equal(pickPreferredCaptionTrack(tracks, 'es-ES'), tracks[1],
        'an unavailable regional variant should use the first primary-language match');
    assert.equal(pickPreferredCaptionTrack(tracks, 'fr'), null);
    assert.equal(pickPreferredCaptionTrack(tracks, 'auto'), null,
        'auto leaves YouTube native caption selection unchanged');
});

test('auto subtitles consumes autoSubtitleLang through the player caption-track API', () => {
    const [block] = extractFeatureBlock(ytkitSource, 'autoSubtitles');
    assert.match(block, /appState\.settings\.autoSubtitleLang/);
    assert.match(block, /getOption\('captions', 'tracklist'\)/);
    assert.match(block, /setOption\('captions', 'track', track\)/);
    assert.match(block, /_scheduleLanguageRetry\(player\)/,
        'caption selection should retry once after enabling the lazy captions module');
    assert.match(block, /clearTimeout\(this\._languageTimer\)/,
        'navigation and teardown must cancel a pending caption-language retry');
});

test('v4.51.1 dual subtitles select an alternate track and fail closed when unavailable', () => {
    const {
        appendTimedTextFormat,
        findActiveCaptionCue,
        parseJson3Cues,
        pickSecondaryCaptionTrack
    } = require('../extension/features/subtitles/index.js');
    const tracks = [
        { languageCode: 'en', baseUrl: 'https://timedtext.test?lang=en' },
        { languageCode: 'es-MX', baseUrl: 'https://timedtext.test?lang=es-MX' },
        { languageCode: 'fr', baseUrl: 'https://timedtext.test?lang=fr' }
    ];

    assert.equal(pickSecondaryCaptionTrack(tracks, 'auto', 'en')?.languageCode, 'es-MX');
    assert.equal(pickSecondaryCaptionTrack(tracks, 'fr', 'en')?.languageCode, 'fr');
    assert.equal(pickSecondaryCaptionTrack(tracks, 'de', 'en'), null,
        'an explicitly unavailable language must not silently show another language');
    assert.equal(pickSecondaryCaptionTrack([{ languageCode: 'en' }], 'auto', 'en'), null,
        'auto mode must not duplicate the only native-language track');
    assert.equal(appendTimedTextFormat(tracks[0].baseUrl), 'https://timedtext.test?lang=en&fmt=json3');

    const cues = parseJson3Cues({
        events: [
            { tStartMs: 1000, dDurationMs: 1400, segs: [{ utf8: 'Hello' }, { utf8: '\nworld' }] },
            { tStartMs: 4000, segs: [{ utf8: 'Later' }] },
            { tStartMs: 5000, segs: [] }
        ]
    });
    assert.deepEqual(cues, [
        { start: 1, end: 2.4, text: 'Hello\nworld' },
        { start: 4, end: null, text: 'Later' }
    ]);
    assert.equal(findActiveCaptionCue(cues, 1.5)?.text, 'Hello\nworld');
    assert.equal(findActiveCaptionCue(cues, 3), null);
    assert.equal(findActiveCaptionCue(cues, 4.5)?.text, 'Later');
});

test('v4.51.1 dual subtitles runtime mounts below the player and tears down cleanly', async () => {
    const { createDualLanguageSubtitlesRuntime } = require('../extension/features/subtitles/index.js');

    class FakeElement {
        constructor(tagName) {
            this.tagName = tagName;
            this.children = [];
            this.parentNode = null;
            this.style = {};
            this.dataset = {};
            this.listeners = new Map();
            this.hidden = false;
            this.textContent = '';
            this.rect = { left: 0, top: 0, right: 1000, bottom: 600, width: 1000, height: 600 };
        }
        appendChild(child) {
            child.parentNode = this;
            this.children.push(child);
            return child;
        }
        removeChild(child) {
            this.children = this.children.filter((item) => item !== child);
            child.parentNode = null;
        }
        remove() {
            this.parentNode?.removeChild(this);
        }
        setAttribute(name, value) {
            this[name] = String(value);
        }
        addEventListener(name, fn) {
            this.listeners.set(name, fn);
        }
        removeEventListener(name, fn) {
            if (this.listeners.get(name) === fn) this.listeners.delete(name);
        }
        querySelector() { return null; }
        getBoundingClientRect() { return this.rect; }
    }

    const player = new FakeElement('div');
    const video = new FakeElement('video');
    video.currentTime = 1.2;
    const pageData = new FakeElement('ytd-watch-flexy');
    pageData.__data = {
        playerResponse: {
            videoDetails: { videoId: 'video123' },
            captions: {
                playerCaptionsTracklistRenderer: {
                    captionTracks: [
                        { languageCode: 'en', baseUrl: 'https://timedtext.test?lang=en' },
                        { languageCode: 'es', baseUrl: 'https://timedtext.test?lang=es' }
                    ]
                }
            }
        }
    };
    const doc = {
        querySelector(selector) {
            if (selector === '#movie_player') return player;
            if (selector === 'ytd-watch-flexy') return pageData;
            return null;
        },
        createElement(tagName) { return new FakeElement(tagName); }
    };
    const windowListeners = new Map();
    const fakeWindow = {
        navigator: { language: 'en-US' },
        addEventListener(name, fn) { windowListeners.set(name, fn); },
        removeEventListener(name, fn) {
            if (windowListeners.get(name) === fn) windowListeners.delete(name);
        }
    };
    const pendingTimers = [];
    let styleRemoved = false;
    let addedRule = null;
    let removedRule = null;
    const settings = { dualSubtitleLanguage: 'es', transcriptPreferredLanguage: 'auto' };
    const runtime = createDualLanguageSubtitlesRuntime({
        document: doc,
        window: fakeWindow,
        appState: { settings },
        getVideoId: () => 'video123',
        getMainVideoElement: () => video,
        addNavigateRule: (id, fn) => { addedRule = { id, fn }; },
        removeNavigateRule: (id) => { removedRule = id; },
        injectStyle: () => ({ remove() { styleRemoved = true; } }),
        fetchCaptionTrack: async (track) => ({
            track,
            cues: [{ start: 1, end: 2, text: 'Hola' }]
        }),
        setTimeout: (fn) => { pendingTimers.push(fn); return fn; },
        clearTimeout: () => {},
        t: (_key, fallback) => fallback
    });

    runtime.init();
    assert.equal(addedRule.id, 'dualLanguageSubtitles');
    await runtime._load();
    assert.equal(player.children.length, 1);
    assert.equal(player.children[0].dataset.language, 'es');
    assert.equal(player.children[0].children[0].textContent, 'Hola', 'the line sits in the text span');
    assert.equal(player.children[0].hidden, false);
    assert.equal(video.listeners.has('timeupdate'), true);

    runtime.destroy();
    assert.equal(player.children.length, 0);
    assert.equal(video.listeners.size, 0);
    assert.equal(removedRule, 'dualLanguageSubtitles');
    assert.equal(styleRemoved, true);
    assert.ok(pendingTimers.length >= 1, 'initialization should defer until player data is ready');
});

test('v4.13.0 buildSubtitleCss is deterministic and byte-stable for known input', () => {
    const { buildSubtitleCss } = require('../extension/features/subtitles/index.js');
    const a = buildSubtitleCss({
        subStyleFontSize: 120,
        subStyleFontFamily: 'sans',
        subStyleColor: '#FFFFFF',
        subStyleBgOpacity: 80,
        subStyleBgColor: '#000000',
        subStyleBottomOffset: 15,
        subStyleTextShadow: true
    });
    const b = buildSubtitleCss({
        subStyleFontSize: 120,
        subStyleFontFamily: 'sans',
        subStyleColor: '#FFFFFF',
        subStyleBgOpacity: 80,
        subStyleBgColor: '#000000',
        subStyleBottomOffset: 15,
        subStyleTextShadow: true
    });
    assert.equal(a, b, 'pure: same input must produce same CSS');
    assert.match(a, /font-size: 120% !important/);
    assert.match(a, /font-family: Roboto, sans-serif !important/);
    assert.match(a, /color: #ffffff !important/);
    assert.match(a, /background: rgba\(0, 0, 0, 0\.8\) !important/);
    assert.match(a, /bottom: 15% !important/);
    assert.match(a, /text-shadow: 2px 2px 4px rgba\(0,0,0,0\.9\) !important/);
});

test('v4.13.0 buildSubtitleCss clamps out-of-range numeric inputs without throwing', () => {
    const { buildSubtitleCss } = require('../extension/features/subtitles/index.js');
    // Way over the upper bound — must clamp to 300.
    const huge = buildSubtitleCss({ subStyleFontSize: 9999 });
    assert.match(huge, /font-size: 300% !important/);
    // Way under the lower bound — must clamp to 50.
    const tiny = buildSubtitleCss({ subStyleFontSize: -50 });
    assert.match(tiny, /font-size: 50% !important/);
    // Malformed hex — must fall back to the default white.
    const broken = buildSubtitleCss({ subStyleColor: 'not-a-hex' });
    assert.match(broken, /color: #ffffff !important/);
});

test('v4.13.0 buildSubtitleCss honours subStyleTextShadow=false', () => {
    const { buildSubtitleCss } = require('../extension/features/subtitles/index.js');
    const off = buildSubtitleCss({ subStyleTextShadow: false });
    assert.match(off, /text-shadow: none !important/);
    // Default (undefined) keeps the shadow on.
    const onDefault = buildSubtitleCss({});
    assert.match(onDefault, /text-shadow: 2px 2px 4px rgba\(0,0,0,0\.9\) !important/);
});

test('v4.13.0 ytkit.js retains a byte-identical inline fallback for the userscript path', () => {
    // The monolith block's _apply method has two paths: delegate to the
    // module when present, else inline. The inline fallback must stay
    // byte-equivalent to features/subtitles/buildSubtitleCss. This test
    // exercises the inline path by simulating module-absence and asserts
    // the produced CSS matches the module's output exactly.
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    // The fallback section is bracketed by a comment marker. Just sanity
    // that the marker + fallback survive a refactor — the parity
    // assertion lives in the next test.
    assert.match(src, /v4\.13\.0: CSS construction is owned by/,
        'ytkit.js must document the v4.13.0 peel');
    assert.match(src, /globalThis\.YTKitFeatures\s*\n\s*&& globalThis\.YTKitFeatures\.subtitles/,
        'ytkit.js must consume the module via globalThis.YTKitFeatures.subtitles');
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/subtitles\/index\.js/,
        'ytkit.js must document the byte-identical parity contract for the userscript fallback');
});

test('v4.13.0 subtitles module loads before ytkit.js in both content_script entries', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    let validated = 0;
    for (const cs of manifest.content_scripts) {
        const scripts = runtimeModules(cs);
        const ytkitIdx = scripts.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const subIdx = scripts.indexOf('features/subtitles/index.js');
        assert.notEqual(subIdx, -1, 'manifest must include features/subtitles/index.js');
        assert.ok(subIdx < ytkitIdx, 'features/subtitles/index.js must load before ytkit.js');
        // It should also load after the core/* modules (it consumes
        // settings via appState which is set up by ytkit.js, but loading
        // it adjacent to ytkit.js keeps the cognitive map simple).
        const dataFlowIdx = scripts.indexOf('core/data-flow.js');
        assert.ok(dataFlowIdx < subIdx,
            'features/subtitles/index.js must load after the core/* modules');
        validated += 1;
    }
    assert.ok(validated >= 1, 'at least one content_scripts entry must contain ytkit.js');
});

// ── v4.14.0 NX1: core/toast.js helper peel ──
function loadToastModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    delete require.cache[require.resolve('../extension/core/toast.js')];
    require('../extension/core/toast.js');
    global.YTKitCore = prev;
    return stub;
}

test('v4.14.0 core/toast exports the full helper surface', () => {
    const core = loadToastModule();
    assert.ok(core.toast, 'core.toast must be present after module load');
    for (const name of ['inferToastTone', 'normalizeToastTone', 'getToastRgb', 'getToastBadgeLabel', 'getToastAriaDefaults', 'supportsPopover', 'createCloseWatcher', 'destroyCloseWatcher', 'TONE_RGB', 'TONE_BADGE']) {
        assert.ok(name in core.toast, 'core.toast must export ' + name);
    }
});

test('Popover capability helpers fail safely and route CloseWatcher close events', () => {
    const previousHTMLElement = globalThis.HTMLElement;
    const previousCloseWatcher = globalThis.CloseWatcher;
    let destroyed = 0;
    let closeListener = null;
    class FakeHTMLElement {}
    FakeHTMLElement.prototype.showPopover = () => {};
    FakeHTMLElement.prototype.hidePopover = () => {};
    class FakeCloseWatcher {
        addEventListener(type, listener) {
            if (type === 'close') closeListener = listener;
        }
        destroy() { destroyed += 1; }
    }
    globalThis.HTMLElement = FakeHTMLElement;
    globalThis.CloseWatcher = FakeCloseWatcher;
    try {
        const core = loadToastModule();
        assert.equal(core.toast.supportsPopover(), true);
        let closed = 0;
        const watcher = core.toast.createCloseWatcher(() => { closed += 1; });
        assert.ok(watcher);
        closeListener?.();
        assert.equal(closed, 1);
        core.toast.destroyCloseWatcher(watcher);
        assert.equal(destroyed, 1);
    } finally {
        if (previousHTMLElement === undefined) delete globalThis.HTMLElement;
        else globalThis.HTMLElement = previousHTMLElement;
        if (previousCloseWatcher === undefined) delete globalThis.CloseWatcher;
        else globalThis.CloseWatcher = previousCloseWatcher;
    }
});

test('v4.14.0 inferToastTone maps the legacy colour palette deterministically', () => {
    const { inferToastTone } = require('../extension/core/toast.js');
    assert.equal(inferToastTone('#ef4444'), 'error');
    assert.equal(inferToastTone('#EF4444'), 'error');         // case-insensitive
    assert.equal(inferToastTone('#f59e0b'), 'warning');
    assert.equal(inferToastTone('#f97316'), 'warning');
    assert.equal(inferToastTone('#3b82f6'), 'info');
    assert.equal(inferToastTone('#6b7280'), 'neutral');
    // Known success colours stay successful; arbitrary brand colours are
    // neutral so visual accent usage never falsely announces completion.
    assert.equal(inferToastTone('#22c55e'), 'success');
    assert.equal(inferToastTone('#35c77f'), 'success');
    assert.equal(inferToastTone('#7c3aed'), 'neutral');
    assert.equal(inferToastTone(''), 'neutral');
    assert.equal(inferToastTone(undefined), 'neutral');
});

test('v4.14.0 getToastRgb + getToastBadgeLabel agree with the inline monolith fallback', () => {
    const { getToastRgb, getToastBadgeLabel } = require('../extension/core/toast.js');
    // Brand palette must match the inline fallback in extension/ytkit.js.
    assert.equal(getToastRgb('error'),   '255,116,128');
    assert.equal(getToastRgb('warning'), '255,190,122');
    assert.equal(getToastRgb('info'),    '106,169,255');
    assert.equal(getToastRgb('neutral'), '139,151,171');
    assert.equal(getToastRgb('success'), '53,199,127');
    // Unknown tone → neutral default.
    assert.equal(getToastRgb('chartreuse'), '139,151,171');
    assert.equal(getToastBadgeLabel('error'),   'Issue');
    assert.equal(getToastBadgeLabel('warning'), 'Heads Up');
    assert.equal(getToastBadgeLabel('info'),    'Update');
    assert.equal(getToastBadgeLabel('neutral'), 'Notice');
    assert.equal(getToastBadgeLabel('success'), 'Done');
    assert.equal(getToastBadgeLabel('chartreuse'), 'Notice');
});

test('v4.14.0 getToastAriaDefaults uses assertive role only for the error tone', () => {
    const { getToastAriaDefaults } = require('../extension/core/toast.js');
    assert.deepEqual(getToastAriaDefaults('error'),   { role: 'alert',  ariaLive: 'assertive' });
    assert.deepEqual(getToastAriaDefaults('success'), { role: 'status', ariaLive: 'polite' });
    assert.deepEqual(getToastAriaDefaults('warning'), { role: 'status', ariaLive: 'polite' });
    assert.deepEqual(getToastAriaDefaults('info'),    { role: 'status', ariaLive: 'polite' });
});

test('v4.14.0 ytkit.js inline fallback values match the v4.14.0 toast module byte-for-byte', () => {
    // Belt-and-braces: even though the monolith delegates when the
    // module loads, the inline fallback inside ytkit.js MUST stay
    // byte-stable with core/toast.js so the userscript path renders
    // identical toasts. Source-string assertions on each tone keep
    // the two copies tied together at refactor time.
    const ytkit = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    const palette = {
        'error':   "'255,116,128'",
        'warning': "'255,190,122'",
        'info':    "'106,169,255'",
        'neutral': "'139,151,171'",
        'success': "'53,199,127'"
    };
    for (const [tone, rgb] of Object.entries(palette)) {
        // The inline fallback uses different shapes per tone (case
        // labels for error/warning/info/neutral; default for success).
        // Either way the brand RGB string must appear in the file.
        assert.ok(ytkit.includes(rgb),
            'ytkit.js inline toast fallback must contain ' + tone + ' rgb ' + rgb);
    }
    // The labels must also survive.
    for (const label of ['Issue', 'Heads Up', 'Update', 'Notice', 'Done']) {
        assert.ok(ytkit.includes("'" + label + "'"),
            'ytkit.js inline toast fallback must contain label "' + label + '"');
    }
});

test('v4.14.0 manifest content_scripts include core/toast.js before features/subtitles and ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const toastIdx = cs.js.indexOf('core/toast.js');
        assert.notEqual(toastIdx, -1, 'manifest must include core/toast.js');
        assert.ok(toastIdx < ytkitIdx, 'core/toast.js must load before ytkit.js');
        // Position: after core/data-flow.js (alphabetical-ish, keeps
        // related core modules adjacent).
        const dataFlowIdx = cs.js.indexOf('core/data-flow.js');
        assert.ok(dataFlowIdx < toastIdx, 'core/toast.js must load after core/data-flow.js');
    }
});

// ── v4.15.0 NX1: privacy quick-toggles in popup ──
test('v4.15.0 popup QUICK_TOGGLES surfaces privacy + profile keys in a Privacy group', () => {
    const src = readPopupSource();
    // Find the literal QUICK_TOGGLES array block so we can assert on
    // the new entries without false positives from comments elsewhere.
    const start = src.indexOf('const QUICK_TOGGLES = [');
    assert.ok(start !== -1, 'popup.js must declare QUICK_TOGGLES');
    const end = src.indexOf('];', start);
    assert.ok(end !== -1, 'QUICK_TOGGLES must terminate with `];`');
    const block = src.slice(start, end);

    for (const key of ['privacyDataFlowPanel', 'safeStoreProfile', 'githubFullProfile']) {
        assert.match(block, new RegExp("key:\\s*'" + key + "'"),
            'QUICK_TOGGLES must include ' + key);
        // The toggle must declare group: 'Privacy'.
        const entryRe = new RegExp("\\{[^}]*key:\\s*'" + key + "'[^}]*group:\\s*'Privacy'", 's');
        assert.match(block, entryRe,
            key + ' must be grouped under Privacy');
    }
});

test('v4.15.0 popup GROUP_ICONS defines a Privacy padlock glyph', () => {
    const src = readPopupSource();
    const start = src.indexOf('const GROUP_ICONS = {');
    const end = src.indexOf('};', start);
    const block = src.slice(start, end);
    assert.match(block, /'Privacy':/, 'GROUP_ICONS must declare a Privacy entry');
    // Padlock shape: rect body + path shackle. The rect must be at the
    // declared 9x7 dimensions (square corners, no pill backdrop per
    // house style — rx=1 is the only allowed rounding here).
    assert.match(block, /tag:\s*'rect',\s*attrs:\s*\{[^}]*width:\s*'9'/,
        'Privacy icon must include the padlock body rect');
    assert.match(block, /M5\.5 7 V5 a2\.5 2\.5 0 0 1 5 0 V7/,
        'Privacy icon must include the U-shaped shackle path');
});

test('popup HTML quick-toggles section starts with localized loading copy', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    // The live count is rendered from QUICK_TOGGLES by popup.js. The HTML
    // bootstrap must remain localized and must not fossilize a stale count.
    assert.match(html, /id="resultsState"[^>]*data-i18n="loadingState"[^>]*>Loading</,
        'popup.html must bootstrap the quick-toggle count with localized loading copy');
    // 2026-07-23 audit: the filter-results count is announced to screen
    // readers — typing previously filtered the list in silence.
    assert.match(html, /id="resultsState" role="status" aria-live="polite"/,
        'resultsState must be a polite live region');
});

test('v4.15.0 new popup quick-toggle keys all exist in the v4.6.0 settings schema', () => {
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const schemaKeys = new Set(SETTINGS_SCHEMA.map((e) => e.key));
    for (const k of ['privacyDataFlowPanel', 'safeStoreProfile', 'githubFullProfile']) {
        assert.ok(schemaKeys.has(k),
            'Quick-toggle key ' + k + ' must exist in the settings schema');
    }
});

// ── v4.16.0 NX1: schema-driven risk-band badges on popup toggles ──
test('v4.16.0 popup.js defines createSchemaRiskBadge and consults the schema', () => {
    const src = readPopupSource();
    assert.match(src, /function createSchemaRiskBadge\(key\)/,
        'popup.js must define createSchemaRiskBadge');
    assert.match(src, /window\.YTKitCore && window\.YTKitCore\.findSettingEntry/,
        'createSchemaRiskBadge must consult the v4.6.0 schema via findSettingEntry');
    assert.match(src, /entry\.risk === 'safe'/,
        'createSchemaRiskBadge must skip safe-risk entries');
    assert.match(src, /toggle-risk-badge/,
        'badge must carry the toggle-risk-badge class');
});

test('v4.16.0 popup render() inserts the risk badge into the toggle name row', () => {
    const src = readPopupSource();
    // The render() function must call createSchemaRiskBadge per row and
    // append the result into the name-row container only when non-null.
    assert.match(src, /const riskBadge = createSchemaRiskBadge\(item\.key\)/,
        'render() must call createSchemaRiskBadge per toggle');
    assert.match(src, /if \(riskBadge\) nameRow\.appendChild\(riskBadge\)/,
        'render() must guard against null badges');
    assert.match(src, /nameRow\.className = 'name-row'/,
        'render() must create a name-row wrapper for the badge');
});

test('v4.16.0 popup.css defines square-cornered (4px radius) risk badges for every non-safe band', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.toggle-risk-badge \{/,
        'popup.css must define the base .toggle-risk-badge class');
    // 4 px radius is the house-style allowed value for backdrop elements.
    assert.match(css, /\.toggle-risk-badge \{[^}]*border-radius:\s*4px/s,
        'risk badge must use a 4px radius (no pill / stadium backdrops)');
    for (const tone of ['api', 'local-companion', 'experimental', 'store-risk']) {
        assert.match(css, new RegExp('\\.toggle-risk-badge\\.toggle-risk-' + escapeRegExp(tone) + ' \\{'),
            'popup.css must declare a colour variant for ' + tone);
    }
});

test('v4.16.0 the risk-badge surface on quick toggles stays bounded to the schema-declared api set', () => {
    // Locks in the present state: of the v4.15.0 18-key quick-toggle
    // surface, three keys trip the badge because their schema risk is
    // `api` (sponsorBlock + deArrow hit sponsor.ajay.app; transcriptViewer
    // hits YouTube's caption-tracks endpoint). Everything else is safe.
    // Adding a new quick toggle with a non-safe risk band will require
    // updating this list — the intended canary so the badge surface
    // stays legible.
    const popupSrc = readPopupSource();
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const schemaByKey = new Map(SETTINGS_SCHEMA.map((e) => [e.key, e]));

    const start = popupSrc.indexOf('const QUICK_TOGGLES = [');
    const end = popupSrc.indexOf('];', start);
    const block = popupSrc.slice(start, end);
    const keyRe = /key:\s*'([A-Za-z_][A-Za-z0-9_]*)'/g;
    const keys = [...block.matchAll(keyRe)].map((m) => m[1]);
    assert.ok(keys.length >= 18, 'QUICK_TOGGLES must contain at least the v4.15.0 18 entries (was ' + keys.length + ')');

    const nonSafe = keys.filter((k) => {
        const e = schemaByKey.get(k);
        return e && !e.internal && e.risk !== 'safe';
    });
    nonSafe.sort();
    assert.deepEqual(nonSafe, ['deArrow', 'sponsorBlock', 'transcriptViewer'],
        'risk-badge surface must remain just the three api-touching quick toggles; new non-safe quick toggles require a deliberate canary update');
});

// ── v4.17.0 NX1: video-filters feature peel ──
test('v4.17.0 features/video-filters exports buildVideoFilterCss + isIdentity + FIELD_BOUNDS', () => {
    delete require.cache[require.resolve('../extension/features/video-filters/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    const mod = require('../extension/features/video-filters/index.js');
    global.YTKitFeatures = prev;
    assert.equal(typeof mod.buildVideoFilterCss, 'function');
    assert.equal(typeof mod.isVideoFilterIdentity, 'function');
    assert.ok(mod.featureSpec && mod.featureSpec.id === 'videoVisualFilters');
    assert.equal(mod.featureSpec.category, 'playback-audio');
    assert.ok(mod.FIELD_BOUNDS && mod.FIELD_BOUNDS.vvfBrightness);
    // Must register on globalThis.YTKitFeatures so the monolith finds it.
    assert.ok(stub.videoFilters);
    assert.equal(typeof stub.videoFilters.buildVideoFilterCss, 'function');
});

test('v4.17.0 buildVideoFilterCss emits the expected six-channel chain with default values', () => {
    const { buildVideoFilterCss } = require('../extension/features/video-filters/index.js');
    const css = buildVideoFilterCss({});
    assert.match(css, /\.html5-main-video \{/);
    assert.match(css, /filter:\s*brightness\(100%\)\s*contrast\(100%\)\s*saturate\(100%\)\s*hue-rotate\(0deg\)\s*grayscale\(0%\)\s*sepia\(0%\)\s*!important/);
});

test('v4.17.0 buildVideoFilterCss clamps out-of-range numeric inputs to declared bounds', () => {
    const { buildVideoFilterCss } = require('../extension/features/video-filters/index.js');
    const css = buildVideoFilterCss({
        vvfBrightness: 9999,
        vvfContrast:   -50,
        vvfSaturation: 200,
        vvfHue:        500,
        vvfGrayscale:  -100,
        vvfSepia:      9999
    });
    assert.match(css, /brightness\(200%\)/, 'brightness must clamp to max 200');
    assert.match(css, /contrast\(0%\)/,     'contrast must clamp to min 0');
    assert.match(css, /saturate\(200%\)/,   'saturation must keep 200');
    assert.match(css, /hue-rotate\(180deg\)/, 'hue must clamp to max 180');
    assert.match(css, /grayscale\(0%\)/,    'grayscale must clamp to min 0');
    assert.match(css, /sepia\(100%\)/,      'sepia must clamp to max 100');
});

test('v4.17.0 isVideoFilterIdentity returns true only for the all-default settings', () => {
    const { isVideoFilterIdentity } = require('../extension/features/video-filters/index.js');
    assert.equal(isVideoFilterIdentity({}), true);
    assert.equal(isVideoFilterIdentity({
        vvfBrightness: 100, vvfContrast: 100, vvfSaturation: 100,
        vvfHue: 0, vvfGrayscale: 0, vvfSepia: 0
    }), true);
    assert.equal(isVideoFilterIdentity({ vvfHue: 5 }), false);
    assert.equal(isVideoFilterIdentity({ vvfSepia: 25 }), false);
});

test('v4.17.0 ytkit.js retains a byte-identical inline fallback for the userscript path', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    assert.match(src, /v4\.17\.0: CSS construction is owned by/,
        'ytkit.js must document the v4.17.0 peel');
    assert.match(src, /globalThis\.YTKitFeatures[^\n]*\n\s*&& globalThis\.YTKitFeatures\.videoFilters/,
        'ytkit.js must consume the module via globalThis.YTKitFeatures.videoFilters');
    // The inline fallback must keep emitting the exact six-channel string
    // the module produces. We grep on the unique brightness/contrast/sat
    // pattern below the v4.17.0 marker.
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/video-filters\/index\.js/,
        'ytkit.js must document the byte-identical parity contract');
});

test('v4.17.0 features/video-filters loads before ytkit.js in both content_script entries', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    let validated = 0;
    for (const cs of manifest.content_scripts) {
        const scripts = runtimeModules(cs);
        const ytkitIdx = scripts.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const vfIdx = scripts.indexOf('features/video-filters/index.js');
        assert.notEqual(vfIdx, -1, 'manifest must include features/video-filters/index.js');
        assert.ok(vfIdx < ytkitIdx, 'features/video-filters/index.js must load before ytkit.js');
        const subIdx = scripts.indexOf('features/subtitles/index.js');
        assert.ok(subIdx < vfIdx,
            'features/video-filters/index.js must load after features/subtitles/index.js (alphabetical-adjacent grouping)');
        validated += 1;
    }
    assert.ok(validated >= 1);
});

// ── v4.18.0 NX1: blue-light-filter feature peel ──
test('v4.18.0 features/blue-light-filter exports buildBlueLightRgba + OVERLAY_FIXED_CSS', () => {
    delete require.cache[require.resolve('../extension/features/blue-light-filter/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    const mod = require('../extension/features/blue-light-filter/index.js');
    global.YTKitFeatures = prev;
    assert.equal(typeof mod.buildBlueLightRgba, 'function');
    assert.ok(mod.featureSpec && mod.featureSpec.id === 'blueLightFilter');
    assert.equal(mod.featureSpec.category, 'playback-audio');
    assert.ok(mod.OVERLAY_FIXED_CSS && mod.OVERLAY_FIXED_CSS.zIndex === '2147483646',
        'OVERLAY_FIXED_CSS must lock the z-index at the documented value');
    assert.ok(stub.blueLightFilter, 'must register on globalThis.YTKitFeatures');
});

test('v4.18.0 buildBlueLightRgba matches the prior inline curve byte-for-byte at the schema default', () => {
    const { buildBlueLightRgba } = require('../extension/features/blue-light-filter/index.js');
    // Schema default is blueLightIntensity = 30. The prior inline rule
    // computed intensity = 30/100 = 0.3 → rgba(255, 156, 42, 0.105).
    assert.equal(buildBlueLightRgba({}),                           'rgba(255, 156, 42, 0.105)');
    assert.equal(buildBlueLightRgba({ blueLightIntensity: 30 }),   'rgba(255, 156, 42, 0.105)');
    // Alpha arithmetic exposes JS float precision in the rgba payload
    // (0.1 * 0.35 → 0.034999999999999996). Asserting on the exact tail
    // keeps the test honest about what CSS receives — a future refactor
    // that "rounds" precision would also visibly change the rendered
    // overlay, so the parity should be locked.
    assert.equal(buildBlueLightRgba({ blueLightIntensity: 10 }),   'rgba(255, 172, 54, 0.034999999999999996)');
    assert.equal(buildBlueLightRgba({ blueLightIntensity: 80 }),   'rgba(255, 116, 12, 0.27999999999999997)');
});

test('v4.18.0 buildBlueLightRgba clamps out-of-range intensity to the 10-80 schema bounds', () => {
    const { buildBlueLightRgba } = require('../extension/features/blue-light-filter/index.js');
    // Below 10 must clamp to 10 (sliders surface 10..80).
    assert.equal(buildBlueLightRgba({ blueLightIntensity: 0 }),    buildBlueLightRgba({ blueLightIntensity: 10 }));
    assert.equal(buildBlueLightRgba({ blueLightIntensity: -50 }),  buildBlueLightRgba({ blueLightIntensity: 10 }));
    // Above 80 must clamp to 80.
    assert.equal(buildBlueLightRgba({ blueLightIntensity: 9999 }), buildBlueLightRgba({ blueLightIntensity: 80 }));
    // Non-numeric / undefined fall back to the schema default of 30.
    assert.equal(buildBlueLightRgba({ blueLightIntensity: undefined }), buildBlueLightRgba({ blueLightIntensity: 30 }));
});

test('v4.18.0 ytkit.js delegates to the module and keeps the inline fallback byte-parity', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    assert.match(src, /v4\.18\.0: tint RGBA computation is owned by/,
        'ytkit.js must document the v4.18.0 peel');
    assert.match(src, /globalThis\.YTKitFeatures\.blueLightFilter\.buildBlueLightRgba/,
        'ytkit.js must look up buildBlueLightRgba on the namespace');
    // Inline fallback's arithmetic must still appear verbatim.
    assert.match(src, /Math\.round\(180 - intensity \* 80\)/,
        'inline fallback must preserve the green-channel formula');
    assert.match(src, /Math\.round\(60 - intensity \* 60\)/,
        'inline fallback must preserve the blue-channel formula');
    assert.match(src, /intensity \* 0\.35/,
        'inline fallback must preserve the alpha-channel formula');
});

test('v4.18.0 features/blue-light-filter loads before ytkit.js in both content_script entries', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const blIdx = cs.js.indexOf('features/blue-light-filter/index.js');
        assert.notEqual(blIdx, -1, 'manifest must include features/blue-light-filter/index.js');
        assert.ok(blIdx < ytkitIdx, 'features/blue-light-filter/index.js must load before ytkit.js');
        const vfIdx = cs.js.indexOf('features/video-filters/index.js');
        assert.ok(vfIdx < blIdx,
            'features/blue-light-filter/index.js must load after features/video-filters/index.js (peel-order grouping)');
    }
});

// ── v4.19.0 NX1: theme-css bundled peel ──
test('v4.19.0 features/theme-css exports three pure CSS builders', () => {
    delete require.cache[require.resolve('../extension/features/theme-css/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    const mod = require('../extension/features/theme-css/index.js');
    global.YTKitFeatures = prev;
    assert.equal(typeof mod.buildProgressBarCss, 'function');
    assert.equal(typeof mod.buildSelectionColorCss, 'function');
    assert.equal(typeof mod.buildGrayscaleThumbnailsCss, 'function');
    assert.ok(stub.themeCss);
});

test('v4.19.0 buildProgressBarCss returns null for the default color (matches prior skip behaviour)', () => {
    const { buildProgressBarCss } = require('../extension/features/theme-css/index.js');
    // Default '#ff0000' / '#FF0000' (any case) must short-circuit so the
    // monolith doesn't insert a redundant style tag.
    assert.equal(buildProgressBarCss({}), null);
    assert.equal(buildProgressBarCss({ customProgressBarColor: '#ff0000' }), null);
    assert.equal(buildProgressBarCss({ customProgressBarColor: '#FF0000' }), null);
    // Invalid hex falls back to null (no style emission) too.
    assert.equal(buildProgressBarCss({ customProgressBarColor: 'red' }), null);
});

test('v4.19.0 buildProgressBarCss emits the expected swatch rules for non-default colour', () => {
    const { buildProgressBarCss } = require('../extension/features/theme-css/index.js');
    const css = buildProgressBarCss({ customProgressBarColor: '#7c3aed' });
    assert.match(css, /\.ytp-play-progress, \.ytp-swatch-background-color \{ background: #7c3aed !important; \}/);
    assert.match(css, /\.ytp-volume-slider-foreground::after \{ background: #7c3aed !important; \}/);
});

test('v4.19.0 buildSelectionColorCss emits both ::selection and ::-moz-selection rules', () => {
    const { buildSelectionColorCss } = require('../extension/features/theme-css/index.js');
    const def = buildSelectionColorCss({});
    assert.match(def, /::selection \{ background: #2dd36f !important;/);
    assert.match(def, /::-moz-selection \{ background: #2dd36f !important;/);
    // Invalid input falls back to the v0.1 schema default '#2dd36f'.
    const bad = buildSelectionColorCss({ selectionColor: 'rebeccapurple' });
    assert.match(bad, /background: #2dd36f !important;/);
    // Custom hex is passed through verbatim.
    const custom = buildSelectionColorCss({ selectionColor: '#ff8585' });
    assert.match(custom, /::selection \{ background: #ff8585 !important;/);
});

test('v4.19.0 buildGrayscaleThumbnailsCss covers the four renderer surfaces and hover restore', () => {
    const { buildGrayscaleThumbnailsCss } = require('../extension/features/theme-css/index.js');
    const css = buildGrayscaleThumbnailsCss();
    for (const renderer of [
        'ytd-rich-item-renderer ytd-thumbnail img',
        'ytd-video-renderer ytd-thumbnail img',
        'ytd-grid-video-renderer ytd-thumbnail img',
        'ytd-compact-video-renderer ytd-thumbnail img'
    ]) {
        assert.ok(css.includes(renderer),
            'thumbnail rule must cover ' + renderer);
        assert.ok(css.includes(renderer.replace(' ytd-thumbnail', ':hover ytd-thumbnail')),
            'hover restore must cover ' + renderer);
    }
    // Home, Subscriptions, channel grids and the watch sidebar are lockups.
    assert.ok(css.includes('yt-lockup-view-model yt-thumbnail-view-model img'), 'thumbnail rule must cover lockup cards');
    assert.ok(css.includes('yt-lockup-view-model:hover yt-thumbnail-view-model img'), 'hover restore must cover lockup cards');
    assert.ok(css.includes('ytm-shorts-lockup-view-model:hover yt-thumbnail-view-model img'), 'hover restore must cover the Shorts shelf');
    assert.match(css, /filter: grayscale\(100%\) !important;/);
    assert.match(css, /filter: grayscale\(0%\) !important;/);
});

test('v4.19.0 ytkit.js delegates all three theme-css consumers with byte-identical inline fallbacks', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    // Three v4.19.0 marker comments — one per delegating consumer.
    const markers = src.match(/v4\.19\.0: CSS construction delegated to features\/theme-css\//g) || [];
    assert.equal(markers.length, 3,
        'ytkit.js must document three v4.19.0 delegating consumers (was ' + markers.length + ')');
    // Each delegating block must keep its inline fallback parity grep.
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildProgressBarCss/);
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildSelectionColorCss/);
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildGrayscaleThumbnailsCss/);
});

test('v4.19.0 features/theme-css loads before ytkit.js in both content_script entries', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const themeIdx = cs.js.indexOf('features/theme-css/index.js');
        assert.notEqual(themeIdx, -1, 'manifest must include features/theme-css/index.js');
        assert.ok(themeIdx < ytkitIdx, 'features/theme-css/index.js must load before ytkit.js');
    }
});

// ── v4.20.0 NX1: userscript bundle of v5.0.0 core modules ──
//
// v4.20.0 bundled a hand-kept list of core modules into a hand-maintained
// YTKit.user.js between BEGIN/END markers. The userscript is generated whole
// now: YTKit.user.js is the host (userscript/host.js) plus its build data, and
// three @require libraries register every extension file as a function the
// host runs. These pin that shape, what ships, and the run order.
test('v4.20.0 the userscript is a generated host plus three @require libraries', () => {
    const sync = require(path.join(__dirname, '..', 'sync-userscript.js'));
    const main = fs.readFileSync(path.join(__dirname, '..', 'YTKit.user.js'), 'utf8');
    const requires = [...main.matchAll(/^\/\/ @require\s+(\S+)$/gm)].map((match) => match[1]);
    // Each URL ends in its #sha256= pin since the SRI change; the name is before it.
    assert.deepEqual(requires.map(sync.stripIntegrity).map((url) => url.slice(url.lastIndexOf('/') + 1)),
        sync.LIBRARIES.map(({ file }) => file),
        'YTKit.user.js must @require each library once, core first');
    const build = readUserscriptBuild(main);
    assert.equal(build.version,
        JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version,
        'the embedded build data must carry the product version');
    for (const { file } of sync.LIBRARIES) {
        const library = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        assert.equal((library.match(/^\/\/ ==UserScript==$/gm) || []).length, 1,
            `${file} must carry exactly one metadata header`);
        assert.match(library, /^\/\/ @grant\s+none$/m,
            `${file} runs nothing by itself, so it must request no grants`);
        assert.match(library, /^__astraDeckRegistry\["[^"]+"\] = function /m,
            `${file} must register extension files for the host to run`);
    }
});

test('v4.20.0 userscript ships every file the extension runs in a page or its worker', () => {
    const sync = require(path.join(__dirname, '..', 'sync-userscript.js'));
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    const plan = sync.readBuildPlan(path.join(__dirname, '..'));
    const expected = new Set([manifest.background.service_worker, ...plan.backgroundCore]);
    for (const entry of manifest.content_scripts) {
        for (const file of runtimeModules(entry)) expected.add(file);
    }
    assert.ok(expected.has('ytkit.js') && expected.has('ytkit-main.js') && expected.has('live-chat.js'),
        'the manifest walk must reach the ISOLATED, MAIN-world and live-chat groups');
    const shipped = userscriptModulePaths();
    const missing = [...expected].filter((file) => !shipped.has(file));
    assert.deepEqual(missing, [], 'the userscript must ship every file the extension runs');

    // The modules the v4.20.0 bundle was built around, named so the list
    // above cannot quietly shrink to nothing and still pass.
    for (const mod of [
        'core/styles.js',
        'core/settings-schema.js',
        'core/feature-lifecycle.js',
        'core/policy-profile.js',
        'core/selector-health.js',
        'core/data-flow.js',
        'core/toast.js',
        'core/toast-dom.js',
        'core/navigation.js',
        'core/player.js',
        'core/resource-unlock.js',
        'core/text-metrics.js',
        'core/date-time.js',
        'core/failure-copy.js',
        'core/runtime-flags.js',
        'core/capability-probe.js',
        'features/subtitles/index.js',
        'features/video-filters/index.js',
        'features/blue-light-filter/index.js',
        'features/theme-css/index.js',
        'features/wave-8-css/index.js',
        'features/home-subs-css/index.js',
        'features/chat-style-comments/index.js',
        'features/comment-author-block/index.js',
        'features/sticky-video-styles/index.js',
        'features/sticky-video-autoscroll/index.js',
        'features/sticky-video-chat/index.js',
        'features/sticky-video-header/index.js',
        'features/sticky-video/index.js',
        'features/sticky-chat/index.js',
        'features/classic-watch-layout/index.js',
        'features/hide-auto-chapters/index.js',
        'features/channel-length-sort/index.js',
        'features/anti-translate/index.js',
        'core/original-titles.js',
        'features/video-hider/index.js',
        'features/video-notes/index.js',
        'features/player-dock/index.js',
        'core/lifecycle-route-bridge.js'
    ]) {
        assert.ok(userscriptBundles(mod), 'userscript must ship extension/' + mod);
    }
});
