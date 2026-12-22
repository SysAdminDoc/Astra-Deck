'use strict';

// Hardening regression suite: core runtime safety, CSP, permissions, bridge, and manifest security invariants.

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

// ── v3.14.0 C1: ReDoS guard in videoHider ──
test('videoHider compiles filter regexes only through the shared ReDoS guard', () => {
    // This used to pin the shape of a LOCAL guard here: three flat
    // heuristics that catch `(a|b+)+` but not the polynomial forms.
    // `.*.*.*.*.*.*z` and `(a+)(a+)(a+)(a+)(a+)(a+)b` both passed it, and
    // each costs hundreds of milliseconds per test() on an ordinary video
    // title, once per feed card, against title AND channel name. Pinning the
    // local shape is what let it drift from the real guard in
    // core/predicate-sandbox.js, so pin the reuse instead.
    assert.ok(videoHiderSource.includes('globalThis.YTKitCore?.hasUnsafeRegexQuantifiers'),
        'videoHider must use the shared guard from core/predicate-sandbox.js');
    assert.ok(
        videoHiderSource.includes("if (typeof unsafeRegex !== 'function' || unsafeRegex(pat)) {"),
        'videoHider must fail closed when the shared guard is unavailable');
    assert.ok(!videoHiderSource.includes('const hasNestedQuantifiers ='),
        'videoHider must not reintroduce a private, weaker guard');
});

// ── v3.14.0 infrastructure: selectorChain helper ──
test('selectorChain helper exists with label, all:true, and first-miss logging', () => {
    assert.match(
        ytkitSource,
        /function\s+selectorChain\s*\(\s*selectors\s*,\s*options\s*=\s*\{\}\s*\)/,
        'selectorChain(selectors, options) must be defined'
    );

    const start = ytkitSource.indexOf('function selectorChain');
    // Slice generously — selectorChain is ~40 lines including comments.
    const body = ytkitSource.slice(start, start + 3500);

    assert.match(body, /options\.all\s*===\s*true/, 'Must support { all: true } mode for NodeList results');
    assert.match(body, /root\.querySelectorAll/, 'all:true branch must use querySelectorAll');
    assert.match(body, /root\.querySelector\b/, 'single-match branch must use querySelector');
    assert.match(body, /_selectorMissLogged/, 'Must deduplicate miss logs per session');
    assert.match(body, /DiagnosticLog\?\.record\?\.\(/, 'Misses must funnel into diagnosticLog');
});

test('selectorChain is adopted at macro-markers (chapter extract + chapter-jump)', () => {
    // Both copyChapterMarkdown._extract and chapterJumpButtons._getChapterTimes
    // should go through selectorChain with a label so drift surfaces.
    const extractMatches = ytkitSource.match(/selectorChain\(\s*\[[\s\S]*?'ytd-macro-markers-list-item-renderer'/g) || [];
    assert.ok(
        extractMatches.length >= 2,
        'Expected at least 2 selectorChain adoptions citing macro-markers (chapter + chapter-jump)'
    );

    const labelCount = (ytkitSource.match(/label:\s*'chapters\.macroMarkers'/g) || []).length;
    assert.ok(
        labelCount >= 2,
        `Expected at least 2 'chapters.macroMarkers' labels, found ${labelCount}`
    );
});

test('quality forcer uses MAIN-world setPlaybackQualityRange, not gear-menu DOM clicks (v3.18.0)', () => {
    // ISOLATED side: autoMaxResolution toggles a single attribute. The whole
    // _setQualityViaDOM / _temporarilyHideQualityPopup / settings-menu-click
    // path that caused the popup-flash bug must stay deleted.
    assert.match(
        ytkitSource,
        /id:\s*'autoMaxResolution'[\s\S]{0,800}data-ytkit-quality/,
        'autoMaxResolution must set data-ytkit-quality on <html>'
    );
    assert.ok(
        !/_setQualityViaDOM|_temporarilyHideQualityPopup|ytkit-hide-quality-popup/.test(ytkitSource),
        'gear-menu DOM-click quality forcing must remain removed'
    );

    // MAIN side: the bridge must use the documented player APIs.
    const mainSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit-main.js'),
        'utf8'
    );
    assert.match(mainSource, /setPlaybackQualityRange/, 'MAIN bridge must call setPlaybackQualityRange');
    assert.match(mainSource, /getAvailableQualityData/, 'MAIN bridge must use getAvailableQualityData for Premium awareness');
    assert.match(mainSource, /\/premium\/i/, 'MAIN bridge must detect Premium-labelled qualityLabel entries');
});

test('player-state retry manager is loaded before MAIN-world quality bridge', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
    const mainEntry = manifest.content_scripts.find(entry => entry.world === 'MAIN');
    assert.ok(mainEntry, 'manifest must declare a MAIN-world content script entry');
    assert.deepEqual(
        mainEntry.js,
        ['core/bridge-channel.js', 'core/injection-guard.js', 'core/resource-unlock.js', 'core/player.js', 'core/audio-track.js', 'core/feed-prefilter.js', 'core/classic-watch-layout.js', 'core/auto-chapters.js', 'core/channel-length-sort.js', 'ytkit-main.js'],
        'the sealed channel, then resource unlock, player and audio helpers, all before ytkit-main.js'
    );

    const playerCore = fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'player.js'), 'utf8');
    assert.match(playerCore, /createPlayerTaskManager/,
        'core/player.js must expose the shared player task manager');
    assert.match(playerCore, /yt-navigate-start/,
        'manager must cancel stale retries when YouTube starts SPA navigation');
    assert.match(playerCore, /loadedmetadata/,
        'manager must reapply registered tasks on media readiness');
    assert.match(playerCore, /yt-player-state-change/,
        'manager must reapply registered tasks on player-state changes');
});

test('player-facing features schedule through the shared player task manager', () => {
    const mainSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit-main.js'),
        'utf8'
    );
    assert.match(mainSource, /PlayerTaskManager\.schedule\('ytkit-main:autoMaxResolution'/,
        'MAIN quality forcing must run through the shared player task manager');
    assert.match(mainSource, /PlayerTaskManager\.schedule\('ytkit-main:contextQuality'/,
        'per-context quality forcing must run through the shared player task manager');

    for (const [featureId, taskId] of [
        ['persistentSpeed', 'feature:persistentSpeed'],
        ['autoTheaterMode', 'feature:autoTheaterMode'],
        ['theaterAutoScroll', 'feature:theaterAutoScroll'],
        ['initialPlayerStateForeground', 'feature:initialPlayerStateForeground'],
        ['initialPlayerStateBackground', 'feature:initialPlayerStateBackground']
    ]) {
        const start = ytkitSource.indexOf(`id: '${featureId}'`);
        assert.ok(start > -1, `${featureId} must exist`);
        // Bounded by the next feature, so a feature that grows cannot push
        // its destroy() out of a fixed-length slice.
        const end = ytkitSource.indexOf("\n            id: '", start + 1);
        assert.ok(end > start, `${featureId} must be followed by another feature`);
        const block = ytkitSource.slice(start, end);
        assert.match(block, new RegExp(`schedulePlayerTask\\(this\\._taskId|schedulePlayerTask\\('${taskId}'`),
            `${featureId} must schedule through schedulePlayerTask`);
        assert.match(block, new RegExp(`cancelPlayerTask\\(this\\._taskId\\)|cancelPlayerTask\\('${taskId}'`),
            `${featureId} must cancel its player task on destroy`);
    }
});

test('audio track language delegates to the MAIN bridge without driving native menus', () => {
    const start = ytkitSource.indexOf("id: 'audioTrackLanguage'");
    // Bound the slice to the next feature object, not the end of the array —
    // otherwise later features unrelated to audioTrackLanguage pollute the
    // regex search.
    const next = ytkitSource.indexOf("\n        {", start + 1);
    const end = next > start ? next : ytkitSource.indexOf('    ];', start);
    assert.ok(start > -1 && end > start, 'audioTrackLanguage feature block should exist');
    const block = ytkitSource.slice(start, end);

    assert.match(
        block,
        /data-ytkit-audio-language/,
        'Feature should publish the requested language through the reviewed bridge'
    );
    assert.match(
        block,
        /data-ytkit-audio-description/,
        'Feature should publish the optional descriptive-audio preference'
    );
    assert.doesNotMatch(
        block,
        /\.ytp-settings-button|\.ytp-menuitem|\.click\(|setTimeout\(\s*\(\)\s*=>\s*this\._applyPreferred/,
        'audioTrackLanguage must not open or click YouTube native settings menu items'
    );
});

// ── v3.14.0 getSetting helper ──
test('getSetting helper exists and is null-safe', () => {
    assert.match(
        ytkitSource,
        /function\s+getSetting\s*\(\s*key\s*,\s*def\s*\)/,
        'getSetting(key, default) must be defined'
    );

    const start = ytkitSource.indexOf('function getSetting');
    // Slice a generous window — the function body is short so any later code
    // won't affect the assertions.
    const body = ytkitSource.slice(start, start + 600);

    assert.match(body, /appState\s*&&\s*appState\.settings/, 'Must guard against missing appState.settings');
    assert.match(body, /typeof\s+settings\s*!==\s*'object'/, 'Must guard against non-object settings');
});

// ── v3.14.0 L1: downloads.show via onChanged ──
test('background.js reveals downloads via onChanged, not setTimeout', () => {
    assert.match(
        backgroundSource,
        /ext\.downloads\.onChanged\.addListener/,
        'background.js must listen for downloads.onChanged'
    );
    assert.match(
        backgroundSource,
        /delta\.state\?\.current/,
        'onChanged handler must inspect delta.state.current transitions'
    );
    assert.match(
        backgroundSource,
        /state\s*===\s*'complete'/,
        'onChanged handler must branch on complete state'
    );
    assert.match(
        backgroundSource,
        /_pendingReveals/,
        'Pending reveals must be tracked via a Set, not timeouts'
    );

    // Confirm the legacy setTimeout(900, downloads.show) is gone.
    //
    // The gap between the callback brace and the reveal call is bounded to a
    // single statement body. It used to be `[\s\S]*?`, which is unbounded and
    // matched ANY setTimeout anywhere in the file as long as some later line
    // called downloads.show — so the first unrelated timeout added to
    // background.js failed this test while the legacy pattern it names stayed
    // absent. What the assertion is for is a reveal deferred inside its own
    // timeout callback, and that shape has no closing brace before the call.
    assert.doesNotMatch(
        backgroundSource,
        /setTimeout\(\s*\(\s*\)\s*=>\s*\{[^}]*?callExtensionApi\(ext\.downloads, 'show'/,
        'Legacy setTimeout + downloads.show pattern must be removed'
    );
});

// ── v3.14.0 C4: empty catch blocks must be documented ──
test('empty catch (_) {} blocks are eliminated from extension source', () => {
    for (const [name, source] of [
        ['ytkit.js', ytkitSource],
        ['background.js', backgroundSource],
        ['popup.js', popupSource]
    ]) {
        const matches = source.match(/catch\s*\(\s*_\s*\)\s*\{\s*\}/g) || [];
        assert.equal(
            matches.length,
            0,
            `${name} must not contain empty catch (_) {} blocks; each must carry a // reason: or log`
        );
    }
});

// ── v3.14.0 L2: diagnosticLog destroy clears _errors ──
test('diagnosticLog destroy clears _errors for immediate storage relief', () => {
    const idx = ytkitSource.indexOf("id: 'diagnosticLog'");
    assert.ok(idx > -1, 'diagnosticLog feature must exist');
    const end = ytkitSource.indexOf("id: 'storageQuotaLRU'", idx);
    const block = ytkitSource.slice(idx, end);

    assert.match(block, /destroy\s*\(\s*\)/, 'diagnosticLog must expose a destroy hook');
    assert.match(block, /DiagnosticLog\.clear\s*\(\s*\)/, 'destroy must call DiagnosticLog.clear()');
});

// Behavior (degraded mode, failed sends, the preview filter) is covered by
// tests/userscript-parity.test.js and tests/features/small-correctness-batch.
// This only keeps a page-reachable channel from coming back: a BroadcastChannel
// or DOM event on YouTube's origin can be posted to by any page script.
test('no Astra signal rides a channel page script can reach', () => {
    for (const [file, source] of Object.entries({
        'extension/ytkit.js': ytkitSource,
        'extension/core/selectors.js': fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'selectors.js'), 'utf8'),
        'extension/core/navigation.js': fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'navigation.js'), 'utf8')
    })) {
        assert.doesNotMatch(source, /new BroadcastChannel\(/, `${file} must not open a BroadcastChannel`);
        for (const name of ['ytkit-selector-miss', 'ytkit-selector-shape-drift', 'ytkit-mutation-rule-circuit-open', 'ytkit-comment-filter']) {
            assert.doesNotMatch(source, new RegExp(`(?:addEventListener|CustomEvent)\\(\\s*'${name}'`),
                `${file}: ${name} goes through core/env.js's in-world bus`);
        }
    }
});

test('crash-loop guard keeps an in-memory fallback when localStorage is denied', () => {
    const idx = ytkitSource.indexOf("const _CRASH_SESSION_KEY = '_ytkit_crash_guard'");
    assert.ok(idx > -1, 'crash-loop guard must declare its storage key');
    const end = ytkitSource.indexOf('const isSafeMode = _crashGuardTriggered', idx);
    assert.ok(end > idx, 'crash-loop guard block must precede safe-mode evaluation');
    const block = ytkitSource.slice(idx, end);

    assert.match(block, /_crashGuardMemoryTimestamps\s*=\s*\[\]/,
        'guard must keep a non-persistent memory timestamp ring');
    assert.match(block, /_recordCrashGuardStorageDegraded/,
        'guard must centralize storage-degraded reporting');
    assert.match(block, /DiagnosticLog\?\.record\?\.\(\s*'storage-degraded'/,
        'storage-denied guard path must emit a diagnostic breadcrumb');
    assert.match(block, /hasExtensionContext\(\)[\s\S]*?storageRead\(_CRASH_SESSION_KEY,\s*\[\]\)/,
        'extension builds must prefer preloaded extension storage over page localStorage');
    assert.match(block, /localStorage\.getItem\(_CRASH_SESSION_KEY\)/,
        'userscript builds must still use localStorage when extension storage is unavailable');
    assert.match(block, /catch\s*\(error\)\s*\{[\s\S]*?return _crashGuardMemoryTimestamps\.slice\(\)/,
        'storage read failures must fall back to the memory ring instead of skipping the guard');
    assert.match(block, /void storageWrite\(_CRASH_SESSION_KEY,\s*next,\s*\{\s*immediate:\s*true\s*\}\)/,
        'extension timestamp writes must flush through the shared storage cache');
    assert.match(ytkitSource, /if\s*\(!_crashGuardTriggered\)\s*_clearCrashGuardTimestamps\(\);/,
        'successful init must clear through the guarded storage helper');
});

// ── v3.16+ Audit Pass: popup.js serializes toggle writes ──
test('all settings surfaces serialize mutations through the background controller', () => {
    const fnStart = popupSource.indexOf('async function writeSetting');
    assert.ok(fnStart > -1, 'writeSetting must exist');
    const fnBody = popupSource.slice(fnStart, fnStart + 1400);
    assert.match(fnBody, /getSettingsMutationController\(\)\.mutate\(key, value\)/,
        'popup writes must call the shared mutation contract');
    // The controller's own queue (serial transactions, a failure that doesn't
    // stall the next, the rollback result) is tested by running it in
    // tests/settings-controller.test.js. This test keeps the cross-file wiring.
    assert.match(backgroundSource, /YTKIT_MUTATE_SETTING[\s\S]*_settingsMutationController\.mutate/,
        'the service worker must own the authoritative mutation queue');
    assert.match(ytkitSource, /controller\.mutateMany\(changes\)/,
        'the in-page surface must patch only changed keys through the shared queue');
    assert.match(backgroundSource, /YTKIT_MUTATE_SETTINGS[\s\S]*_settingsMutationController\.mutateMany/,
        'the service worker must merge multi-key patches against fresh persisted state');
    const liveMutationHandler = ytkitSource.slice(
        ytkitSource.indexOf("message.type === 'YTKIT_SETTING_CHANGED'"),
        ytkitSource.indexOf("message.type === 'YTKIT_SETTING_CHANGED'") + 1000
    );
    assert.doesNotMatch(liveMutationHandler, /settingsManager\.save/,
        'a background-persisted live setting must not be written back by each receiving tab');
});

test('popup.js requests declared optional hosts before enabling optional features', () => {
    assert.match(popupHtmlSource, /core\/data-flow\.js[\s\S]*core\/optional-host-permissions\.js[\s\S]*popup\.js/,
        'popup must load data-flow and optional-host permissions before popup.js');
    assert.match(popupSource, /function getDeclaredOptionalHostsForSetting/,
        'popup.js must map settings to declared optional hosts');
    assert.match(popupSource, /ext\?\.runtime\?\.getManifest\?\.\(\)\.optional_host_permissions/,
        'popup.js must only request hosts declared by the built manifest');
    assert.match(popupSource, /createOptionalHostPermissions/,
        'popup.js must use the shared optional host permission helper');
    assert.match(popupSource, /function refreshOptionalHostGrantState/,
        'popup.js must track missing optional-host grants after denial or revocation');
    assert.match(popupSource, /helper\.contains\(origins\)/,
        'popup.js must use permissions.contains to detect revoked optional-host grants');
    assert.match(popupSource, /helper\.onRemoved/,
        'popup.js must refresh when optional host permissions are removed');
    assert.match(popupSource, /helper\.onAdded/,
        'popup.js must refresh when optional host permissions are granted');
    assert.match(popupSource, /formatSettingWriteError/,
        'popup.js must surface the optional permission denial message instead of a generic write failure');
    assert.match(popupSource, /createQuickOptionalHostBadge/,
        'quick toggles must show a permission-needed chip for enabled settings whose grant is missing');
    assert.match(popupSource, /optionalHostPermissionAria/,
        'quick toggles must expose missing optional-host grants in their accessible label');
    assert.match(popupSource, /createSchemaOptionalHostBadge/,
        'schema overview rows must show a permission-needed chip for missing optional grants');
    assert.match(popupSource, /dataFlowOptionalGrantLabel/,
        'data-flow panel must distinguish granted vs missing runtime optional hosts');
    assert.match(popupHtmlSource, /id="optional-host-banner"[\s\S]*id="optional-host-grant-btn"/,
        'popup.html must expose a top-level Grant access action for already-enabled optional-host features');
    assert.match(popupSource, /async function grantMissingOptionalHostPermissions/,
        'popup.js must let users request missing optional-host grants from a direct button gesture');
    assert.match(popupSource, /getDeclaredOptionalHostsForSetting\(key,\s*\{\s*directOnly:\s*true\s*\}\)/,
        'popup grant-state chips must track direct feature owners instead of noisy sub-feature inheritance');
    assert.match(popupCssSource, /\.optional-host-banner/,
        'popup.css must style the optional-host grant banner');
    assert.match(popupCssSource, /\.toggle-risk-badge\.toggle-risk-permission/,
        'popup.css must style the quick-toggle permission-needed chip');
    assert.match(popupCssSource, /\.so-key-profile-badge\.so-key-permission-missing/,
        'popup.css must style the schema-overview permission-needed chip');

    const fnStart = popupSource.indexOf('async function writeSetting');
    assert.ok(fnStart > -1, 'writeSetting must exist');
    const fnBody = popupSource.slice(fnStart, fnStart + 1200);
    assert.match(fnBody, /await requestOptionalHostsForSetting\(key, value\)/,
        'writeSetting must request optional hosts before persisting enabled state');
    // Both anchors must be PRESENT: a deleted line yields indexOf === -1,
    // which is less than any positive index, so the ordering pin would pass
    // exactly when the code it guards had been removed.
    assert.ok(fnBody.indexOf('requestOptionalHostsForSetting') > -1,
        'the optional-host request must still be in writeSetting');
    assert.ok(fnBody.indexOf('.mutate(key, value)') > -1,
        'the background mutation must still be in writeSetting');
    assert.ok(
        fnBody.indexOf('requestOptionalHostsForSetting') < fnBody.indexOf('.mutate(key, value)'),
        'optional host request must happen before the background mutation persists enabled state'
    );
    assert.match(fnBody, /await refreshOptionalHostGrantState\(\{\s*render:\s*false\s*\}\)/,
        'writeSetting must refresh optional grant state immediately after successful storage writes');
});

test('popup.js exposes live result counts and the new data-management controls', () => {
    assert.ok(
        popupSource.includes('function updateResultsState(totalCount, visibleCount, filter)'),
        'popup.js should compute a live quick-control results summary'
    );
    assert.ok(
        popupHtmlSource.includes('id="resultsState"'),
        'popup.html should expose a dedicated results summary chip'
    );
    // v3.19.0: export/import/reset + storage stats were absorbed from the
    // removed options page. Every control must be wired up in the popup.
    for (const id of ['export-btn', 'import-btn', 'reset-btn', 'stat-keys', 'stat-size', 'stat-hidden-videos']) {
        assert.ok(
            popupHtmlSource.includes(`id="${id}"`),
            `popup.html must expose ${id} (ported from the removed options page)`
        );
    }
    assert.match(popupSource, /async function exportSettings/, 'popup.js must define exportSettings');
    assert.match(popupSource, /async function importSettings/, 'popup.js must define importSettings');
    assert.match(popupSource, /async function resetAllData/, 'popup.js must define resetAllData');
    assert.match(popupSource, /function summarizeStorage/, 'popup.js must own storage summarization');
});

// ── v3.19.0: options.html / options.js retirement ──
test('extension bundle no longer ships a standalone options page', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    assert.equal(
        manifest.options_ui,
        undefined,
        'manifest.options_ui must stay removed — the toolbar popup is the only settings surface'
    );
    assert.ok(
        !fs.existsSync(path.join(__dirname, '..', 'extension', 'options.html')),
        'extension/options.html must remain deleted'
    );
    assert.ok(
        !fs.existsSync(path.join(__dirname, '..', 'extension', 'options.js')),
        'extension/options.js must remain deleted'
    );
});

test('runtime settings guidance does not point users at the retired options page', () => {
    // YTKit.user.js used to carry its own copy of this guidance. It runs
    // ytkit.js itself now, and the generated file holds only the host and a
    // locale table, where a match would be a coincidence rather than proof.
    assert.ok(userscriptBundles('ytkit.js'), 'the userscript must ship ytkit.js and so its guidance');
    for (const [name, source] of [
        ['extension/ytkit.js', ytkitSource]
    ]) {
        assert.doesNotMatch(
            source,
            /via options page/i,
            `${name} must not tell users to use the retired options page`
        );
        // The quick controls end in an "All settings" row that opens the panel.
        assert.match(
            source,
            /t\('pageModalAllSettings', 'All settings'\)/,
            `${name} should point users at the current settings surface`
        );
    }
});

test('popup.js import accepts exportVersion >= 3 without an upper cap', () => {
    assert.doesNotMatch(
        popupSource,
        /exportVersion\s*>=\s*3\s*&&\s*data\.exportVersion\s*<\s*100/,
        'Arbitrary `< 100` import cap must be absent from the ported importer'
    );
});

test('settings imports run schema migrations before stamping the current version', () => {
    assert.match(
        ytkitSource,
        /_prepareImportedSettings\s*\(\s*settings\s*,\s*options\s*=\s*\{\}\s*\)/,
        'Content-script import path must prepare imported settings through a dedicated migration helper'
    );
    assert.match(
        ytkitSource,
        /_migrate\s*\(\s*this\._sanitize\s*\(\s*settings\s*\)\s*,\s*'profile-import'\s*,\s*options\s*\)/,
        'Content-script imports must run the migration chain from the imported _settingsVersion (seeded from the backup schema version when the inner marker is absent)'
    );
    assert.match(
        ytkitSource,
        /DiagnosticLog\?\.record\?\.\(\s*'settings-migration'/,
        'Migration steps must be sent to DiagnosticLog with ctx === settings-migration'
    );
    assert.match(
        ytkitSource,
        /preserved future settings schema/,
        'Future-version imports must preserve safe unknown fields while clamping local schema metadata'
    );

    assert.match(
        popupSource,
        /const\s+SETTINGS_IMPORT_MIGRATIONS\s*=\s*Object\.freeze/,
        'Popup import path must carry the same forward migration steps as the content script'
    );
    assert.match(
        popupSource,
        /function\s+migrateImportedSettings\s*\(/,
        'Popup imports must migrate old settings snapshots before writing storage'
    );
    assert.match(
        popupSource,
        /function\s+mergeImportedSettingsWithDefaults\s*\(/,
        'Popup imports must merge migrated settings over generated defaults so missing keys are restored'
    );
    assert.match(
        popupSource,
        /settings-meta\.json/,
        'Popup imports must read generated settings metadata instead of hard-stamping an imported version'
    );
    assert.match(
        popupSource,
        /ctx:\s*'settings-migration'/,
        'Popup imports must append settings-migration diagnostics for each migration step'
    );
});

test('popup root is a modal dialog with focus trapping and Escape close semantics', () => {
    assert.match(
        popupHtmlSource,
        /<body[^>]*role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="popup-title"/,
        'Popup body must expose modal dialog semantics to assistive technology'
    );
    assert.match(
        popupHtmlSource,
        /id="popup-title"/,
        'Popup dialog must be labelled by the visible title'
    );
    assert.match(
        popupSource,
        /const\s+FOCUSABLE_SELECTOR\s*=/,
        'Popup focus trap must enumerate focusable controls'
    );
    assert.match(
        popupSource,
        /function\s+handlePopupDialogKeydown\s*\(/,
        'Popup must own a keyboard handler for dialog-level focus management'
    );
    assert.match(
        popupSource,
        /event\.key\s*===\s*'Tab'[\s\S]*?event\.shiftKey[\s\S]*?last\.focus\(\)[\s\S]*?first\.focus\(\)/,
        'Tab and Shift+Tab must wrap between first and last popup controls'
    );
    assert.doesNotMatch(
        popupSource.slice(
            popupSource.indexOf('function handlePopupDialogKeydown'),
            popupSource.indexOf('function installPopupFocusManagement')
        ),
        /preventScroll\s*:\s*true/,
        'focus wrapping must scroll the destination into view instead of leaving it obscured'
    );
    assert.match(
        popupSource,
        /event\.key\s*===\s*'Escape'[\s\S]*?window\.close\(\)/,
        'Escape must close the extension popup when no nested dialog handled it'
    );
    assert.match(
        popupSource,
        /focusInitialPopupControl\s*\(\s*\)/,
        'Popup boot must move focus into the dialog after controls render'
    );
    // Focusing the first focusable meant focusing the skip link, which then
    // painted over the brand on every open, mouse users included.
    const initialFocus = popupSource.slice(
        popupSource.indexOf('function focusInitialPopupControl'),
        popupSource.indexOf('function handlePopupDialogKeydown')
    );
    assert.match(
        initialFocus,
        /getElementById\('popup-workspace'\)[\s\S]*?\.focus\(\{\s*preventScroll:\s*true\s*\}\)[\s\S]*?return;[\s\S]*?getFocusableElements/,
        'Popup boot must focus the workspace (the skip link target) before any fallback, not the skip link'
    );
    assert.match(initialFocus, /dataset\.quietFocus = 'true'[\s\S]*?'blur'[\s\S]*?delete workspace\.dataset\.quietFocus/,
        'boot focus must be quiet only until focus first leaves the workspace');
    assert.match(popupCssSource,
        /\.options-workspace\[data-quiet-focus\]:focus-visible\s*\{\s*box-shadow:\s*none;/,
        'the quiet boot focus must not frame the whole workspace');
});

// ── v3.16+ Audit Pass: SponsorBlock destroy is race-proof ──
test('sponsorBlock _loadForVideo aborts if destroy runs mid-fetch', () => {
    // Reads the feature module: ytkit.js carried a second copy of SponsorBlock
    // until v4.72.0 and now carries only a descriptor stub.
    const block = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    assert.ok(block.includes("id: 'sponsorBlock'"), 'sponsorBlock feature must exist');

    assert.match(block, /_generation:\s*0/, 'sponsorBlock must track a generation counter');
    assert.match(
        block,
        /gen\s*!==\s*this\._generation/,
        '_loadForVideo must short-circuit when destroy bumped the generation'
    );
    // The destroy() hook must bump the counter before clearing other state
    // so late fetches observe the bump. Match `destroy() {` to skip prose
    // that mentions destroy() in comments.
    const destroyIdx = block.search(/destroy\s*\(\s*\)\s*\{/);
    assert.ok(destroyIdx > -1, 'destroy() method must exist');
    const destroyBody = findBalancedObjectLiteral(block.slice(destroyIdx), 'destroy');
    assert.ok(destroyBody, 'destroy() body must be structurally readable');
    assert.match(destroyBody, /this\._generation\s*=/, 'destroy must bump _generation');
});

test('sponsorBlock caches segments before network and serves stale cache on failure', () => {
    // Reads the feature module: ytkit.js carried a second copy of SponsorBlock
    // until v4.72.0 and now carries only a descriptor stub.
    const block = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    assert.ok(block.includes("id: 'sponsorBlock'"), 'sponsorBlock feature must exist');

    assert.match(block, /_CACHE_KEY:\s*'sb_segments_cache'/,
        'SponsorBlock must store segment cache under a named top-level key');
    assert.match(block, /_CACHE_TTL_MS:\s*12\s*\*\s*60\s*\*\s*60\s*\*\s*1000/,
        'Fresh SponsorBlock cache TTL must be 12 hours');
    assert.match(block, /_CACHE_STALE_MAX_MS:\s*7\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1000/,
        'Stale fallback window must be capped at 7 days');
    assert.match(block, /_CACHE_MAX_ENTRIES:\s*500/,
        'SponsorBlock cache must be bounded to 500 videos');

    for (const helper of [
        '_getCachedSegments',
        '_rememberSegments',
        '_markCachedSegments',
        '_flushCachePersist',
        '_formatCacheTimestamp'
    ]) {
        assert.match(block, new RegExp(`${helper}\\s*\\(`), `${helper} helper must exist`);
    }

    const fetchStart = block.indexOf('async _fetchSegments');
    assert.ok(fetchStart > -1, '_fetchSegments must exist');
    // Window widened when the fallback copy absorbed host failover and
    // ExternalApiHealth reporting — this slice is length-sensitive.
    const fetchBody = block.slice(fetchStart, fetchStart + 6200);
    const cacheReadIdx = fetchBody.indexOf('_getCachedSegments(videoId, cats)');
    const networkIdx = fetchBody.indexOf('extensionFetchJson');
    assert.ok(cacheReadIdx > -1 && networkIdx > cacheReadIdx,
        '_fetchSegments must check fresh cache before network fetch');
    assert.match(fetchBody, /this\._rememberSegments\(videoId,\s*cats,\s*segments\)/,
        'Network results must be normalized and remembered in the cache');
    assert.match(fetchBody, /allowStale:\s*true/,
        'Fetch failure path must ask for stale cache entries');
    assert.match(fetchBody, /stale cache fallback/,
        'Stale fallback should emit a diagnostic breadcrumb');
    assert.match(fetchBody, /return\s+this\._markCachedSegments\(stale\.segments,\s*stale\.ts,\s*'stale'\)/,
        'Stale fallback must annotate returned segments as stale');

    const destroyIdx = block.search(/destroy\s*\(\s*\)\s*\{/);
    assert.ok(destroyIdx > -1, 'destroy() method must exist');
    const destroyBody = findBalancedObjectLiteral(block.slice(destroyIdx), 'destroy');
    assert.ok(destroyBody, 'destroy() body must be structurally readable');
    assert.match(destroyBody, /this\._flushCachePersist\(\)/,
        'Destroy must synchronously flush pending SponsorBlock cache writes');
    assert.match(destroyBody, /this\._cache\s*=\s*null/,
        'Destroy must release the in-memory SponsorBlock cache');
});

test('sponsorBlock stale cache markers are category-filtered and annotated', () => {
    // Reads the feature module: ytkit.js carried a second copy of SponsorBlock
    // until v4.72.0 and now carries only a descriptor stub.
    const block = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    assert.ok(block.includes("id: 'sponsorBlock'"), 'sponsorBlock feature must exist');

    const renderStart = block.search(/\n\s+_renderBarSegments\(\)\s*\{/);
    assert.ok(renderStart > -1, '_renderBarSegments must exist');
    const renderEnd = block.indexOf('\n\n            _clearBarSegments()', renderStart);
    assert.ok(renderEnd > renderStart, '_renderBarSegments must close before _clearBarSegments');
    const renderBody = block.slice(renderStart, renderEnd);

    assert.match(renderBody, /const\s+enabledCats\s*=\s*this\._getEnabledCategories\(\)/,
        'Cached segment rendering must re-read the current enabled categories');
    assert.match(renderBody, /enabledCats\.includes\(seg\.category\)/,
        'Cached segments from disabled categories must not render markers');
    assert.match(renderBody, /bar\.dataset\.ytkitCacheSource\s*=\s*'stale'/,
        'Stale markers must expose their cache source for diagnostics and CSS');
    assert.match(renderBody, /cached at/,
        'Stale marker tooltip must include the cached-at timestamp microcopy');
});

// ── v3.17.0 Perf Pass: scoped mutation rule helper ──
test('addScopedMutationRule exists in core/navigation.js and is selector-filtered', () => {
    const navSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'navigation.js'),
        'utf8'
    );
    // New helper that only fires when an element matching `selector` is added
    // in the mutation batch. Without it the shared observer fan-out ran all
    // ~37 rules on every rAF tick.
    assert.match(navSource, /function\s+addScopedMutationRule\s*\(\s*id\s*,\s*selector\s*,\s*ruleFn\s*\)/,
        'addScopedMutationRule(id, selector, ruleFn) must exist');
    assert.match(navSource, /scopedMutationRules/, 'scoped rules must live in a separate Map from addMutationRule rules');
    // The dispatch path must short-circuit when no added node matches.
    assert.match(navSource, /anyAddedMatchesSelector/, 'scoped dispatch must use the added-node match helper');
    // Core must export both the add and remove helpers.
    assert.match(navSource, /addScopedMutationRule,/, 'addScopedMutationRule must be exported on core');
    assert.match(navSource, /removeScopedMutationRule/, 'removeScopedMutationRule must be exported on core');
});

test('shared mutation runtime exposes route-scoped health circuits and degraded feature IDs', () => {
    const navSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'navigation.js'),
        'utf8'
    );
    assert.match(navSource, /function\s+executeMutationRule\s*\(/,
        'all mutation callbacks must pass through one health-budget boundary');
    assert.match(navSource, /mutationRuleMaxInvocations/,
        'the runtime must enforce a configurable invocation budget');
    assert.match(navSource, /mutationRuleMaxDurationMs/,
        'the runtime must enforce a configurable duration budget');
    assert.match(navSource, /function\s+retryMutationRule\s*\(/,
        'an explicit per-rule retry must reset an open circuit');
    assert.match(navSource, /resetMutationRuleHealthForRoute/,
        'SPA navigation must reset route-scoped circuits');
    assert.match(navSource, /MUTATION_DIAGNOSTIC_CAP\s*=\s*20/,
        'local circuit diagnostics must have a hard cap');
    assert.match(navSource, /getMutationRuleHealthSnapshot,/,
        'the runtime must expose degraded feature IDs to health surfaces');
    assert.match(ytkitSource, /getMutationRuleHealthSnapshot\?\.\(\)/,
        'selector-health responses must include mutation-rule health');
    assert.match(popupSource, /response\.mutationRules/,
        'the popup must render degraded mutation-rule IDs');
});

test('hot feed-driven mutation rules are migrated to scoped form', () => {
    // These four features ran `document.querySelectorAll`/debounced schedulers
    // on every mutation tick. After the perf pass they only fire when a
    // thumbnail-bearing renderer is added to the DOM.
    for (const id of [
        'thumbnailQualityUpgrade',
        'watchLaterQuickAdd',
        'videoResolutionBadge',
        'videoAgeColors'
    ]) {
        assert.ok(
            ytkitSource.includes(`addScopedMutationRule(\n                    '${id}'`)
            || ytkitSource.includes(`addScopedMutationRule(\n                    '${id}',`)
            || new RegExp(`addScopedMutationRule\\(\\s*'${id}'`).test(ytkitSource),
            `${id} must register via addScopedMutationRule, not addMutationRule`
        );
        // And cleanup must use the matching remove helper.
        assert.ok(
            new RegExp(`removeScopedMutationRule\\(\\s*'${id}'`).test(ytkitSource),
            `${id} destroy must call removeScopedMutationRule`
        );
    }
});

// ── v3.17.0 Perf Pass: 1Hz intervals → timeupdate events ──
test('remainingTimeDisplay + showTimeInTabTitle use timeupdate, not setInterval', () => {
    // These were setInterval(_update, 1000) — waking up once a second even in
    // background tabs. `timeupdate` is free (fires during playback only) and
    // stops when the video pauses.
    const remainIdx = ytkitSource.indexOf("id: 'remainingTimeDisplay'");
    assert.ok(remainIdx > -1, 'remainingTimeDisplay feature must exist');
    const nextFeatureIdx = ytkitSource.indexOf("id: 'showTimeInTabTitle'", remainIdx);
    const remainBlock = ytkitSource.slice(remainIdx, nextFeatureIdx);
    assert.doesNotMatch(remainBlock, /setInterval\s*\(\s*\(\s*\)\s*=>\s*this\._update/,
        'remainingTimeDisplay must not wake up once per second via setInterval');
    assert.match(remainBlock, /addEventListener\('timeupdate'/,
        'remainingTimeDisplay must bind to the video `timeupdate` event');

    const titleIdx = ytkitSource.indexOf("id: 'showTimeInTabTitle'");
    assert.ok(titleIdx > -1);
    const titleEnd = ytkitSource.indexOf("id: 'customProgressBarColor'", titleIdx);
    const titleBlock = ytkitSource.slice(titleIdx, titleEnd);
    assert.doesNotMatch(titleBlock, /setInterval\s*\(\s*\(\s*\)\s*=>\s*this\._update/,
        'showTimeInTabTitle must not wake up once per second via setInterval');
    assert.match(titleBlock, /addEventListener\('timeupdate'/,
        'showTimeInTabTitle must bind to the video `timeupdate` event');
});

// ── Audit pass: EXT_FETCH per-hop redirect validation ──
test('EXT_FETCH refuses redirects rather than following them unvalidated', () => {
    const fetchStart = backgroundSource.indexOf("if (msg.type === 'EXT_FETCH')");
    const fetchEnd = backgroundSource.indexOf("if (msg.type === 'DOWNLOAD_FILE')", fetchStart);
    assert.ok(fetchStart > -1 && fetchEnd > fetchStart, 'EXT_FETCH handler must be extractable');
    const fetchBlock = backgroundSource.slice(fetchStart, fetchEnd);

    // `redirect: 'manual'` yields an opaque-redirect filtered response for any
    // 3xx: status 0, no readable headers. A redirect target therefore cannot be
    // validated before the worker would contact it, so redirects are refused.
    // The hop-following branch this test used to pin could only ever run under
    // a mock that returned a readable 302 -- it was dead in every browser.
    assert.match(
        backgroundSource,
        /const MAX_EXT_FETCH_REDIRECTS = 0;/,
        'redirects are refused, so the followed-hop bound must be zero'
    );
    assert.doesNotMatch(
        backgroundSource,
        /const location = response\.headers\?\.get\?\.\('location'\)/,
        'the unreachable Location-following branch must not return'
    );
    assert.match(
        backgroundSource,
        /response\.type === 'opaqueredirect' \|\| EXT_FETCH_REDIRECT_STATUSES\.has\(response\.status\)/,
        'both the opaque and readable 3xx forms must be refused'
    );
    assert.match(
        backgroundSource,
        /Blocked redirect on a credentialed request/,
        'a credentialed redirect must keep its distinct credential-leak error'
    );
    assert.match(
        fetchBlock,
        /fetchWithValidatedRedirects\(url, fetchOpts\)/,
        'EXT_FETCH must use the per-hop redirect helper'
    );
    assert.doesNotMatch(
        fetchBlock,
        /redirect:\s*'follow'/,
        'EXT_FETCH must not delegate redirect validation to fetch()'
    );
    assert.match(
        backgroundSource,
        /Response URL not in allowlist after redirect/,
        'unexpected response URL changes must carry a descriptive error'
    );
});

// ── Audit pass: storage write backoff prevents retry storms ──
test('core/storage.js applies exponential backoff on persistent write failures', () => {
    const storageSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'storage.js'),
        'utf8'
    );
    // Without a backoff, a QUOTA_BYTES failure would retry every 140ms
    // forever, saturating the SW IPC channel and flooding the console.
    assert.match(
        storageSource,
        /storageFlushBackoffMs/,
        'Storage flush must track a backoff value on failure'
    );
    assert.match(
        storageSource,
        /storageFlushFailureCount/,
        'Storage flush must track consecutive failure count for backoff'
    );
    assert.match(
        storageSource,
        /STORAGE_FLUSH_MAX_BACKOFF_MS/,
        'Storage flush must cap the backoff so it cannot diverge'
    );
    // Success path must reset the backoff — a sticky backoff would keep
    // penalising writes long after the transient error cleared.
    const flushFn = storageSource.slice(
        storageSource.indexOf('function flushPendingStorageWrites')
    );
    const successBody = flushFn.slice(0, flushFn.indexOf('.catch('));
    assert.match(
        successBody,
        /storageFlushBackoffMs\s*=\s*0/,
        'Success path must reset backoff'
    );
    assert.match(
        successBody,
        /storageFlushFailureCount\s*=\s*0/,
        'Success path must reset failure count'
    );
});

// ── Audit pass: download progress poll is resilient and non-overlapping ──
test('showDownloadProgress uses self-scheduling poll with consecutive-error budget', () => {
    const progressStart = downloadUiSource.indexOf('function showDownloadProgress(');
    assert.ok(progressStart > -1, 'showDownloadProgress must exist');
    // Slice to the function's own closing brace rather than a fixed window.
    // The window was 16,000 chars, chosen when the function was ~14 KB; adding
    // an off-screen status line pushed the poll loop past it and the
    // assertions below started failing on a legitimate change rather than on a
    // regression.
    const progressBody = (() => {
        const open = downloadUiSource.indexOf('{', progressStart);
        let depth = 0;
        for (let i = open; i < downloadUiSource.length; i += 1) {
            const ch = downloadUiSource[i];
            if (ch === '{') depth += 1;
            else if (ch === '}') {
                depth -= 1;
                if (depth === 0) return downloadUiSource.slice(progressStart, i + 1);
            }
        }
        throw new Error('showDownloadProgress is unbalanced');
    })();

    // setInterval would allow a slow poll to overlap itself, doubling load
    // on the downloader when yt-dlp is busy merging or extracting audio.
    assert.doesNotMatch(
        progressBody,
        /setInterval\s*\(\s*poll/,
        'showDownloadProgress must not drive its poll loop with setInterval'
    );
    // Tolerate a small streak of transient failures before tearing down the
    // panel so a single network blip doesn't kill an otherwise healthy
    // download.
    assert.match(
        progressBody,
        /consecutiveErrors/,
        'Poll loop must track consecutive errors for graceful retry'
    );
    assert.match(
        progressBody,
        /MAX_CONSECUTIVE_ERRORS/,
        'Poll loop must cap consecutive errors before giving up'
    );
    assert.match(
        progressBody,
        /pollTimer\s*=\s*setTimeout\(poll/,
        'Poll loop must reschedule itself with setTimeout, not setInterval'
    );
});

// ── v3.20.0 Hardening Pass 7 ──
test('_pendingReveals is mirrored to storage.session for SW-restart survival', () => {
    // The roadmap audit-pass flagged the in-memory Set as fragile: a SW
    // terminated between download() and state.complete would lose the reveal.
    // Pass 7 mirrors writes into storage.session (MV3-only, survives
    // SW restart, cleared on browser restart) and hydrates on SW cold-start.
    assert.match(
        backgroundSource,
        /_PENDING_REVEALS_KEY\s*=\s*'_pendingReveals'/,
        'Session-storage key constant must exist'
    );
    assert.match(
        backgroundSource,
        /_pendingRevealsReady\s*=\s*\(async\s*\(\s*\)\s*=>/,
        'Hydration promise must bootstrap on SW cold-start'
    );
    assert.match(
        backgroundSource,
        /callExtensionApi\(ext\.storage\.session, 'get', _PENDING_REVEALS_KEY\)/,
        'Hydration must read from cross-browser storage.session'
    );
    assert.match(
        backgroundSource,
        /function\s+_persistPendingReveals/,
        'Persist helper must exist so add/delete mirror into storage.session'
    );
    assert.match(
        backgroundSource,
        /callExtensionApi\(ext\.storage\.session, 'set', payload\)/,
        'Persist helper must write through cross-browser storage.session'
    );
    // The onChanged listener must await the hydration promise so a reveal
    // queued before SW cold-start is still honoured when the event arrives.
    const listenerStart = backgroundSource.indexOf(
        'ext.downloads.onChanged.addListener'
    );
    assert.ok(listenerStart > -1, 'onChanged listener must exist');
    // Bound the slice to the closing brace of the addListener() call so
    // growth of the listener body doesn't silently let the assertion below
    // reach past it into unrelated code.
    const listenerEnd = backgroundSource.indexOf('\n}', listenerStart);
    assert.ok(listenerEnd > listenerStart, 'onChanged listener must have a closing brace');
    const listenerBody = backgroundSource.slice(listenerStart, listenerEnd);
    assert.match(
        listenerBody,
        /await\s+_pendingRevealsReady/,
        'onChanged listener must await the hydration promise before checking membership'
    );
    assert.match(
        listenerBody,
        /_persistPendingReveals\s*\(\s*\)/,
        'onChanged listener must persist the Set after deleting a completed/interrupted id'
    );

    // The DOWNLOAD_FILE handler must persist the add, not just update the
    // in-memory Set — otherwise a SW kill between add and state.complete
    // loses the reveal. Hardening pass moved the add behind _addPendingReveal
    // so the per-cap bound is enforced; scope the search to the DOWNLOAD_FILE
    // branch so we don't catch the cap helper's internal `.add()` call.
    const dlBranch = backgroundSource.indexOf("msg.type === 'DOWNLOAD_FILE'");
    assert.ok(dlBranch > -1, 'DOWNLOAD_FILE branch must exist');
    const dlBlock = backgroundSource.slice(dlBranch, dlBranch + 3000);
    assert.match(
        dlBlock,
        /(_pendingReveals\.add|_addPendingReveal)\s*\(\s*downloadId\s*\)/,
        'DOWNLOAD_FILE handler must populate _pendingReveals'
    );
    assert.match(
        dlBlock,
        /_persistPendingReveals\s*\(\s*\)/,
        'DOWNLOAD_FILE handler must mirror the add into storage.session'
    );
});

test('_pendingReveals add path is bounded by a hard cap', () => {
    // Hardening pass — defends against unbounded growth if storage.session
    // writes fail repeatedly. The cap must use _pendingReveals.values()/.delete()
    // to drop the oldest id when the Set is at capacity.
    assert.match(
        backgroundSource,
        /PENDING_REVEALS_CAP\s*=\s*\d+/,
        'background.js must declare a cap constant for _pendingReveals'
    );
    assert.match(
        backgroundSource,
        /_addPendingReveal\s*\(/,
        'background.js must expose the cap-enforcing _addPendingReveal() helper'
    );
    // The helper must drop the oldest id when the set is full.
    const helperStart = backgroundSource.indexOf('function _addPendingReveal');
    const helperBody = backgroundSource.slice(helperStart, helperStart + 600);
    assert.match(helperBody, /_pendingReveals\.size\s*>=\s*PENDING_REVEALS_CAP/,
        'cap helper must check Set.size against the cap');
    assert.match(helperBody, /_pendingReveals\.values\(\)\.next\(\)\.value/,
        'cap helper must drop the insertion-order-oldest entry');
});

test('_pendingReveals is pruned when a tracked download is erased from history', () => {
    // Pass 8 closes the Pass 7 LOW security finding: without onErased, a
    // download that is cancelled + erased (or wiped on crash recovery)
    // before reaching `state.complete` / `state.interrupted` would leave
    // its id in `_pendingReveals` forever — both in memory and in the
    // session mirror.
    assert.match(
        backgroundSource,
        /ext\.downloads\?\.onErased\?\.addListener/,
        'onErased listener must exist (guarded for older Firefox builds)'
    );
    const erasedStart = backgroundSource.indexOf('ext.downloads.onErased.addListener');
    assert.ok(erasedStart > -1, 'onErased listener must be registered');
    // Bound the slice to the closing brace of this addListener() call so
    // growth elsewhere in the file can't satisfy these assertions.
    const erasedEnd = backgroundSource.indexOf('\n}', erasedStart);
    assert.ok(erasedEnd > erasedStart, 'onErased listener must have a closing brace');
    const erasedBody = backgroundSource.slice(erasedStart, erasedEnd);
    assert.match(
        erasedBody,
        /await\s+_pendingRevealsReady/,
        'onErased listener must await the hydration promise before mutating the Set'
    );
    assert.match(
        erasedBody,
        /_pendingReveals\.delete\s*\(\s*downloadId\s*\)/,
        'onErased listener must drop the id from the in-memory Set'
    );
    assert.match(
        erasedBody,
        /_persistPendingReveals\s*\(\s*\)/,
        'onErased listener must mirror the delete into storage.session'
    );
    assert.match(
        erasedBody,
        /_pendingReveals\.has\s*\(\s*downloadId\s*\)/,
        'onErased listener must no-op on ids we never tracked (e.g. unrelated downloads)'
    );
});

test('manifest declares unlimitedStorage to exceed the 10 MB default quota', () => {
    // Watch history, DeArrow cache, and storageQuotaLRU can collectively
    // push chrome.storage.local past the 10 MB default quota for long-term
    // users. `unlimitedStorage` removes the ceiling without changing any
    // other permission surface.
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    assert.ok(
        Array.isArray(manifest.permissions) && manifest.permissions.includes('unlimitedStorage'),
        'manifest.permissions must include "unlimitedStorage"'
    );
});

test('v4.5.3: manifest declares no keyboard shortcuts (Chrome + Firefox patched)', () => {
    // The `commands` block was retired in v4.5.3 per the "no keyboard
    // shortcuts" project rule. Removing it from the Chrome manifest also
    // resolves the Firefox Ctrl+Shift+Y collision with "Show Downloads"
    // without a per-vendor patch — there is no shortcut left to collide.
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    assert.equal(
        manifest.commands,
        undefined,
        'Chrome manifest must NOT declare a `commands` block (no keyboard shortcuts)'
    );

    const {
        patchManifestForFirefox,
        FIREFOX_BUILTIN_DATA_CONSENT_MIN_VERSION,
        FIREFOX_BACKGROUND_DEPENDENCIES,
        FIREFOX_LOOPBACK_HOST_PERMISSION,
        FIREFOX_SIDEBAR_ACTION
    } = require('../scripts/manifest-patch');
    const {
        getFirefoxDataCollectionPermissionsForProfile
    } = require('../extension/core/data-flow');
    const ffManifest = JSON.parse(JSON.stringify(manifest));
    patchManifestForFirefox(ffManifest);

    assert.equal(
        ffManifest.commands,
        undefined,
        'Firefox-patched manifest must also be free of `commands`'
    );
    // The Firefox-specific gecko + background transformations must still
    // apply — a regression here would silently break Firefox at load time.
    assert.equal(ffManifest.browser_specific_settings?.gecko?.id, 'ytkit@sysadmindoc.github.io');
    assert.equal(
        ffManifest.browser_specific_settings?.gecko?.strict_min_version,
        FIREFOX_BUILTIN_DATA_CONSENT_MIN_VERSION
    );
    assert.deepEqual(
        ffManifest.browser_specific_settings?.gecko?.data_collection_permissions,
        getFirefoxDataCollectionPermissionsForProfile('store-safe'),
        'Firefox manifest must derive built-in data-consent categories from the store-safe data-flow profile'
    );
    assert.deepEqual(
        ffManifest.background?.scripts,
        [...FIREFOX_BACKGROUND_DEPENDENCIES, 'background.js'],
        'Firefox background must preload the service-worker globals in its classic scripts page'
    );
    assert.equal(
        ffManifest.host_permissions.includes(FIREFOX_LOOPBACK_HOST_PERMISSION),
        true,
        'Firefox must use the host-level loopback grant that applies to background fetches'
    );
    assert.equal(
        ffManifest.host_permissions.some((permission) => /^http:\/\/127\.0\.0\.1:\d+\/\*$/.test(permission)),
        false,
        'Firefox must not retain accepted-but-ineffective port-qualified loopback grants'
    );
    assert.equal(
        ffManifest.side_panel,
        undefined,
        'Firefox-patched manifest must strip Chrome-only side_panel'
    );
    assert.equal(
        ffManifest.permissions.includes('sidePanel'),
        false,
        'Firefox-patched manifest must strip the Chrome-only sidePanel permission'
    );
    assert.deepEqual(
        ffManifest.sidebar_action,
        FIREFOX_SIDEBAR_ACTION,
        'Firefox-patched manifest must expose the diagnostic dashboard through sidebar_action'
    );
    assert.ok(
        ffManifest.web_accessible_resources.every((entry) => entry.use_dynamic_url === undefined),
        'Firefox-patched manifest must omit Chromium-only use_dynamic_url keys'
    );
    assert.deepEqual(
        ffManifest.web_accessible_resources.flatMap((entry) => entry.resources),
        ['icons/32.png', 'assets/cat.gif', 'runtime-core-loader.mjs', ...require('../scripts/generate-runtime-bootstrap.js')
            .withSelectorPackBundle(runtimeModules(
                manifest.content_scripts.find((entry) => runtimeModules(entry).includes('ytkit.js'))
            ))],
        'Firefox must retain the exact page-resource allowlist'
    );

    // Running the patch twice must stay idempotent.
    patchManifestForFirefox(ffManifest);
    assert.equal(ffManifest.commands, undefined, 'Patch must remain idempotent across re-runs');
    assert.deepEqual(ffManifest.sidebar_action, FIREFOX_SIDEBAR_ACTION,
        'sidebar_action patch must remain idempotent across re-runs');
});

test('Firefox data consent follows each staged profile capability boundary', () => {
    const builder = require('../build-extension.js');
    const { patchManifestForFirefox } = require('../scripts/manifest-patch');
    const {
        getFirefoxDataCollectionPermissionsForProfile
    } = require('../extension/core/data-flow');
    const sourceManifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    const expectedByProfile = {
        'store-safe': {
            required: ['browsingActivity', 'websiteContent', 'websiteActivity', 'authenticationInfo'],
            optional: ['technicalAndInteraction']
        },
        'chromium-store': {
            required: ['browsingActivity', 'websiteContent', 'websiteActivity']
        },
        'github-full': {
            required: ['browsingActivity', 'websiteContent', 'websiteActivity', 'authenticationInfo'],
            optional: ['technicalAndInteraction']
        }
    };

    for (const [profile, expected] of Object.entries(expectedByProfile)) {
        const manifest = builder.patchManifestForBuildProfile(
            JSON.parse(JSON.stringify(sourceManifest)),
            profile,
            'firefox'
        );
        patchManifestForFirefox(manifest, profile);
        assert.deepEqual(
            getFirefoxDataCollectionPermissionsForProfile(profile),
            expected,
            `${profile} data-flow declaration must stay pinned`
        );
        assert.deepEqual(
            manifest.browser_specific_settings.gecko.data_collection_permissions,
            expected,
            `${profile} Firefox artifact must match its data-flow declaration`
        );
    }

    assert.deepEqual(
        getFirefoxDataCollectionPermissionsForProfile('chromium-store', []),
        { required: ['none'] },
        'a profile with no transmitting data-flow entry must use Firefox\'s explicit none sentinel'
    );
    assert.throws(
        () => getFirefoxDataCollectionPermissionsForProfile('store-safe', [{
            profile: 'store-safe',
            firefoxDataCollection: { required: ['technicalAndInteraction'] }
        }]),
        /cannot be a required Firefox data permission/,
        'technicalAndInteraction must never drift into Firefox\'s required list'
    );
});

test('popup side-panel launcher avoids static unsupported Firefox API references', () => {
    const src = readPopupSource();
    assert.doesNotMatch(src, /chrome\.sidePanel/,
        'popup must not contain static chrome.sidePanel references because AMO flags unsupported APIs even behind guards');
    assert.match(src, /ext\?\.\['sidePanel'\]/,
        'popup must feature-detect the Chromium-only sidePanel API through the resolved namespace');
    assert.match(src, /sidePanelApi\['open'\]\.bind\(sidePanelApi\)/,
        'popup must bind the dynamic sidePanel.open method before invoking it');
});

test('manifest PNG icons are square at declared sizes for AMO lint', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    const declaredIcons = {
        ...(manifest.icons || {}),
        ...(manifest.action?.default_icon || {})
    };

    for (const [declaredSize, rel] of Object.entries(declaredIcons)) {
        const expected = Number(declaredSize);
        const { width, height } = readPngSize(path.join(__dirname, '..', 'extension', rel));
        assert.equal(width, expected, `${rel} width must match manifest size ${expected}`);
        assert.equal(height, expected, `${rel} height must match manifest size ${expected}`);
    }
});

test('SponsorBlock never auto-skips poi_highlight (API contract: marker, not skip)', () => {
    // Pass 8 closes the Pass 7 POI correctness finding. The SponsorBlock
    // API defines poi_highlight as a jump-to marker. Previously we skipped
    // past it like any other segment. Both the skip check and the
    // scheduler now exclude it explicitly, while the progress-bar render
    // still paints the marker.
    // Match method DEFINITIONS (leading whitespace + name, not call sites).
    // Reads the feature module: ytkit.js carried a second copy of SponsorBlock
    // until v4.72.0 and now carries only a descriptor stub.
    const sponsorBlockSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    const checkStart = sponsorBlockSource.search(/\n\s+_checkSkip\(\)\s*\{/);
    assert.ok(checkStart > -1, '_checkSkip method definition must exist');
    const checkEnd = sponsorBlockSource.indexOf('\n            },', checkStart);
    assert.ok(checkEnd > checkStart, '_checkSkip must have a closing brace');
    const checkBody = sponsorBlockSource.slice(checkStart, checkEnd);
    assert.match(
        checkBody,
        /seg\.category\s*===\s*'poi_highlight'/,
        '_checkSkip must explicitly skip the poi_highlight category'
    );

    const schedStart = sponsorBlockSource.search(/\n\s+_scheduleNextSkip\(\)\s*\{/);
    assert.ok(schedStart > -1, '_scheduleNextSkip method definition must exist');
    const schedEnd = sponsorBlockSource.indexOf('\n            },', schedStart);
    assert.ok(schedEnd > schedStart, '_scheduleNextSkip must have a closing brace');
    const schedBody = sponsorBlockSource.slice(schedStart, schedEnd);
    assert.match(
        schedBody,
        /seg\.category\s*===\s*'poi_highlight'/,
        '_scheduleNextSkip must also exclude poi_highlight so no skip timer fires for it'
    );
});

// ── v3.20.2 H1: TrustedTypes createPolicy fallback is observable ──
//
// Previously the catch block at ytkit.js:~640 swallowed createPolicy()
// failures silently, so peer-extension policy-name collisions were
// invisible in field diagnostics — the userscript fell back to DOMParser
// with no signal in the ring buffer. H1 routes the fallback reason through
// DiagnosticLog so users can surface it via the diagnostic dump if another
// extension squats the 'ytkit-policy' name.
test('TrustedTypes IIFE captures a fallbackReason for DiagnosticLog', () => {
    const iifeStart = ytkitSource.indexOf('const TrustedHTML = (() => {');
    assert.ok(iifeStart > -1, 'TrustedHTML IIFE must still exist');
    const iifeEnd = ytkitSource.indexOf('})();', iifeStart);
    assert.ok(iifeEnd > iifeStart, 'TrustedHTML IIFE must close');
    const iifeBody = ytkitSource.slice(iifeStart, iifeEnd);

    assert.match(
        iifeBody,
        /let\s+fallbackReason\s*=\s*null/,
        'IIFE must declare a fallbackReason variable to capture the failure mode'
    );
    assert.match(
        iifeBody,
        /let\s+fallbackLogged\s*=/,
        'IIFE must debounce logging with a fallbackLogged flag so it records once'
    );
    assert.match(
        iifeBody,
        /TT_UNAVAILABLE/,
        'Firefox / older-browser path must be tagged TT_UNAVAILABLE so field logs distinguish it from policy collisions'
    );
    assert.match(
        iifeBody,
        /TT_POLICY_FAIL/,
        'createPolicy throw path must be tagged TT_POLICY_FAIL so field logs can distinguish it from TT_UNAVAILABLE'
    );
});

test('TrustedTypes createPolicy catch redacts URLs before logging', () => {
    const iifeStart = ytkitSource.indexOf('const TrustedHTML = (() => {');
    const iifeEnd = ytkitSource.indexOf('})();', iifeStart);
    const iifeBody = ytkitSource.slice(iifeStart, iifeEnd);

    // The raw error message can contain the offending page URL. Redacting
    // before it lands in DiagnosticLog prevents page-URL leakage in
    // diagnostic dumps that users send to us.
    assert.match(
        iifeBody,
        /replace\(\s*\/https\?:\\\/\\\/\[\^\\s\)\]\+\/g/,
        'createPolicy catch must redact http(s)://… URLs from the logged message'
    );
});

test('TrustedTypes setHTML and create both trigger lazy fallback log', () => {
    const iifeStart = ytkitSource.indexOf('const TrustedHTML = (() => {');
    const iifeEnd = ytkitSource.indexOf('})();', iifeStart);
    const iifeBody = ytkitSource.slice(iifeStart, iifeEnd);

    // setHTML runs before appState.settings is guaranteed ready, so the
    // log call must be deferred into the first public-method invocation.
    // Both setHTML and create are public entry points; both must call
    // logFallbackOnce so whichever fires first surfaces the signal.
    const setHTMLStart = iifeBody.indexOf('setHTML(element, html)');
    const createStart = iifeBody.indexOf('create(html)');
    assert.ok(setHTMLStart > -1 && createStart > -1, 'Both public methods must exist');

    const setHTMLBody = iifeBody.slice(setHTMLStart, createStart);
    const createBody = iifeBody.slice(createStart);

    assert.match(setHTMLBody, /logFallbackOnce\(\)/,
        'setHTML must call logFallbackOnce so the first render records the signal');
    assert.match(createBody, /logFallbackOnce\(\)/,
        'create must call logFallbackOnce in case it fires before any setHTML call');
});

test('TrustedTypes fallback uses DOMParser + replaceChildren (no raw innerHTML clear)', () => {
    const iifeStart = ytkitSource.indexOf('const TrustedHTML = (() => {');
    const iifeEnd = ytkitSource.indexOf('})();', iifeStart);
    const iifeBody = ytkitSource.slice(iifeStart, iifeEnd);

    // The fallback path for non-TrustedTypes browsers (Firefox) must not
    // use `innerHTML = ''` even for clearing — that's still a TrustedHTML
    // sink on strict-CSP pages. replaceChildren() + DOMParser template
    // extraction is the correct pattern.
    assert.match(iifeBody, /new DOMParser\(\)/,
        'Fallback must parse via DOMParser to avoid innerHTML sink');
    assert.match(iifeBody, /element\.replaceChildren\(\);/,
        'Fallback must clear via replaceChildren, not innerHTML = ""');
    assert.doesNotMatch(iifeBody, /element\.innerHTML\s*=\s*['"]{2}/,
        'Fallback must NOT use innerHTML = "" to clear — trips strict-CSP TrustedHTML sinks');
    assert.doesNotMatch(iifeBody, /element\.innerHTML\s*=/,
        'setHTML must avoid raw innerHTML sinks even when a TrustedTypes policy exists');
});

// ── v3.20.2 H4: popup surfaces TrustedTypes diagnostic signal ──
//
// The signal written by H1 only has value if a user sees it. The popup
// gains a conditional "health banner" that reads ytSuiteSettings._errors,
// filters for ctx === 'trusted-types', and surfaces the latest event
// with a Copy-to-clipboard payload so users filing bug reports include
// the reason code instead of a vague "something broke."
test('popup.html carries a hidden health-banner scaffold', () => {
    assert.match(popupHtmlSource, /id="health-banner"[^>]*hidden/,
        'Health banner must be rendered hidden by default so the happy path is quiet');
    assert.match(popupHtmlSource, /id="health-detail"/,
        'Banner must expose a detail slot so popup.js can fill the message in');
    assert.match(popupHtmlSource, /id="health-copy-btn"/,
        'Banner must include a Copy button to dump the diagnostic payload to clipboard');
    assert.match(popupHtmlSource, /role="status"[^>]*aria-live="polite"/,
        'Banner must be an aria-live polite status region so screen readers announce it non-intrusively');
});

test('popup.js filters trusted-types diagnostics from _errors and renders a count', () => {
    // Pin the filter predicate so a rename of ctx ('trusted-types' is the
    // tag ytkit.js uses when logging) breaks the test immediately.
    assert.match(popupSource, /entry\.ctx\s*===\s*'trusted-types'/,
        'summarizeDiagnostics must filter _errors entries where ctx === "trusted-types"');
    // Pin the shape returned so renderHealthBanner can rely on it.
    assert.match(popupSource, /trustedTypes:\s*\{[\s\S]*?count:/,
        'Diagnostic summary must expose trustedTypes.count so the banner can show an event total');
    assert.match(popupSource, /latestMessage:/,
        'Diagnostic summary must include the latest message verbatim (already URL-redacted at capture site)');
});

test('popup.js health banner stays hidden when no trusted-types events exist', () => {
    // The render path takes either null (no diagnostics) OR an object
    // whose trustedTypes.count is zero and must keep the banner hidden.
    const renderStart = popupSource.indexOf('function renderHealthBanner');
    assert.ok(renderStart > -1, 'renderHealthBanner must exist');
    const renderEnd = popupSource.indexOf('\nif (healthCopyBtn)', renderStart);
    assert.ok(renderEnd > renderStart, 'renderHealthBanner must have an identifiable end boundary');
    const renderBody = popupSource.slice(renderStart, renderEnd);

    assert.match(renderBody, /healthBanner\.hidden\s*=\s*true/,
        'Null / zero-count path must hide the banner');
    assert.match(renderBody, /!tt\s*\|\|\s*tt\.count\s*<=\s*0/,
        'Null / zero-count guard must match the trustedTypes.count shape');
    assert.match(renderBody, /healthCopyPayload\s*=\s*['"]{2}/,
        'Null path must reset the copy payload so a stale payload never reaches the clipboard on a later click');
});

test('popup.css styles the health banner with a warning-toned palette and focus-visible outline', () => {
    const cssSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'),
        'utf8'
    );
    assert.match(cssSource, /\.health-banner\s*\{/,
        'health-banner CSS rule must exist');
    assert.match(cssSource, /\.health-banner\[hidden\]\s*\{\s*display:\s*none/,
        'Banner must honor the [hidden] attribute (avoid grid-layout peek)');
    assert.match(cssSource, /\.health-copy-btn:focus-visible/,
        'Copy button must carry a focus-visible outline for keyboard users');
});

// ── v3.20.2 H5 + v3.20.x H13: storageQuotaLRU top-level cache pruning ──
//
// The prune loop iterated `appState.settings.deArrowCache`, but the actual
// DeArrow branding cache lives under the top-level storage key
// `da_branding_cache` (written via storageWriteJSON, not through settings).
// The entry was dead — it never matched a real cache, regardless of
// whether the DeArrow feature was running. H5 removes the stale entry
// and adds a belt-and-suspenders sweep on the real top-level key. H13 adds
// the same quota hygiene for SponsorBlock's top-level segment cache.
test('storageQuotaLRU._prune no longer references the dead deArrowCache key', () => {
    const pruneStart = ytkitSource.indexOf("id: 'storageQuotaLRU'");
    assert.ok(pruneStart > -1, 'storageQuotaLRU feature must still exist');
    const pruneEnd = ytkitSource.indexOf("this._timer = null;", pruneStart);
    assert.ok(pruneEnd > pruneStart, 'storageQuotaLRU must have a terminator');
    const pruneBlock = ytkitSource.slice(pruneStart, pruneEnd);

    assert.doesNotMatch(
        pruneBlock,
        /\['deArrowCache',/,
        "Dead 'deArrowCache' cap entry must be removed — DeArrow does not store under appState.settings.deArrowCache"
    );
    assert.match(
        pruneBlock,
        /storageReadJSON\(['"]da_branding_cache['"]/,
        "Prune must read da_branding_cache (the real DeArrow top-level storage key) via storageReadJSON"
    );
    assert.match(
        pruneBlock,
        /storageWriteJSON\(['"]da_branding_cache['"]/,
        "Prune must persist the trimmed da_branding_cache via storageWriteJSON"
    );
    assert.match(
        pruneBlock,
        /storageReadJSON\(['"]sb_segments_cache['"]/,
        "Prune must read sb_segments_cache (the SponsorBlock top-level storage key) via storageReadJSON"
    );
    assert.match(
        pruneBlock,
        /storageWriteJSON\(['"]sb_segments_cache['"]/,
        "Prune must persist the trimmed sb_segments_cache via storageWriteJSON"
    );
    assert.match(
        pruneBlock,
        /entries\.slice\(0,\s*500\)/,
        'SponsorBlock segment cache pruning must cap storage at 500 entries'
    );
    assert.match(
        pruneBlock,
        /_pruneTopLevelStore\(\s*STORAGE_KEYS\.hiddenVideos[\s\S]*sanitizeImportedVideoIdList/,
        'Video Hider hidden videos must be pruned from their real top-level store'
    );
    assert.match(
        pruneBlock,
        /_pruneTopLevelStore\(\s*STORAGE_KEYS\.blockedChannels[\s\S]*sanitizeImportedBlockedChannels/,
        'Video Hider blocked channels must be pruned from their real top-level store'
    );
    assert.doesNotMatch(
        pruneBlock,
        /\[['"]hiddenVideos['"],|\[['"]hiddenChannels['"],/,
        'Video Hider top-level stores must not be read as settings keys'
    );
});

test('storageQuotaLRU description names every top-level cache it prunes', () => {
    const pruneStart = ytkitSource.indexOf("id: 'storageQuotaLRU'");
    const pruneBlock = ytkitSource.slice(pruneStart, pruneStart + 700);
    // Pre-fix: description claimed to cover 'deArrowCache' (never existed).
    assert.doesNotMatch(pruneBlock, /description:\s*(?:t\([^,]+,\s*)?['"][^'"]*deArrowCache/,
        'Description must not reference the dead deArrowCache key');
    assert.match(pruneBlock, /description:\s*(?:t\([^,]+,\s*)?['"][^'"]*da_branding_cache/,
        'Description must name the real da_branding_cache top-level key so users can audit what the sweep actually touches');
    assert.match(pruneBlock, /description:\s*(?:t\([^,]+,\s*)?['"][^'"]*sb_segments_cache/,
        'Description must name the SponsorBlock segment cache key so users can audit quota pruning');
    assert.match(pruneBlock, /description:\s*(?:t\([^,]+,\s*)?['"][^'"]*ytkit-hidden-videos/,
        'Description must name the real hidden-video storage key');
    assert.match(pruneBlock, /description:\s*(?:t\([^,]+,\s*)?['"][^'"]*ytkit-blocked-channels/,
        'Description must name the real blocked-channel storage key');
});

test('storageQuotaLRU sweeps real note/bookmark/watch stores, not the timestampBookmarks toggle', () => {
    const pruneStart = ytkitSource.indexOf("id: 'storageQuotaLRU'");
    assert.ok(pruneStart > -1, 'storageQuotaLRU feature must still exist');
    const pruneEnd = ytkitSource.indexOf("this._timer = null;", pruneStart);
    const pruneBlock = ytkitSource.slice(pruneStart, pruneEnd);

    assert.doesNotMatch(pruneBlock, /\['timestampBookmarks',/,
        'timestampBookmarks is a boolean toggle; quota sweep must not treat it as the persisted bookmark map');
    assert.match(pruneBlock, /videoNotesData/,
        'storageQuotaLRU must backstop videoNotesData even when the notes feature is disabled');
    assert.match(pruneBlock, /STORAGE_KEYS\.bookmarks[\s\S]*sanitizeTimestampBookmarks/,
        'storageQuotaLRU must prune the real ytkit-bookmarks top-level store');
    assert.match(pruneBlock, /STORAGE_KEYS\.watchProgress[\s\S]*sanitizeWatchProgressStore/,
        'storageQuotaLRU must prune the real ytkit-watch-progress top-level store');
    assert.match(pruneBlock, /STORAGE_KEYS\.watchTime[\s\S]*sanitizeWatchTimeStats/,
        'storageQuotaLRU must prune the real ytkit-watch-time top-level store');
});

// ── v3.20.3 H6: explicit cookie-jar wire contract via normalizeCookieExpiry ──
//
// Three sites previously inlined `expirationDate: c.expirationDate || 0`:
// - extension/ytkit.js (MediaDL cookie mapper, ~line 2633)
// - extension/background.js (EXT_COOKIE_LIST handler, ~line 620)
// - YTKit.user.js (GM_cookie fallback, ~line 1851)
//
// The third site is gone: the userscript runs background.js itself now, and
// its host only hands GM_cookie's raw list to that worker, which filters it
// through core/cookie-handoff.js like the extension does. The three
// definitions left are download-ui, background.js and the handoff contract.
//
// The contract was implicit — null/undefined/negative/NaN/strings all
// happened to coerce to 0 because of JavaScript's truthiness rules. A
// future wire-format change (or a future Chrome cookies API that returns
// expirationDate as ISO string) could silently break that. Centralize as
// a named helper so the contract is explicit, parity across sites is
// testable, and the Python downloader's defensive parsing
// (test_astra_downloader.py:333+) has a documented JS counterpart.
function extractNormalizeFn(source, label) {
    const startIdx = source.indexOf('function normalizeCookieExpiry');
    assert.ok(startIdx > -1, `${label}: normalizeCookieExpiry must be defined`);
    // Find the matching closing brace (small function — ~5 lines).
    const openBrace = source.indexOf('{', startIdx);
    let depth = 1;
    let i = openBrace + 1;
    while (i < source.length && depth > 0) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}') depth--;
        i++;
    }
    const body = source.slice(startIdx, i);
    // eval is safe here — body is a vetted, repo-tracked function literal,
    // and the test runs in node:test sandboxes already.
    return new Function(body + '; return normalizeCookieExpiry;')();
}

test('normalizeCookieExpiry is defined identically in all three sites', () => {
    const cookieHandoffSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'cookie-handoff.js'),
        'utf8'
    );

    const fnYtkit = extractNormalizeFn(downloadUiSource, 'extension/features/download-ui/index.js');
    const fnBg = extractNormalizeFn(backgroundSource, 'extension/background.js');
    const fnHandoff = extractNormalizeFn(cookieHandoffSource, 'extension/core/cookie-handoff.js');

    // Parity check: every input shape must produce the same output across
    // all three implementations. If a site drifts, this test trips.
    const cases = [
        ['undefined', undefined, 0],
        ['null', null, 0],
        ['empty string', '', 0],
        ['zero', 0, 0],
        ['negative int', -42, 0],
        ['negative float', -1.5, 0],
        ['positive int', 1700000000, 1700000000],
        ['positive float (preserved)', 1700000000.123, 1700000000.123],
        ['NaN', NaN, 0],
        ['Infinity', Infinity, 0],
        ['-Infinity', -Infinity, 0],
        ['bogus string', 'bogus', 0],
        ['numeric string', '1700000000', 1700000000],
        ['boolean true (Number(true)===1, treated as 1s past epoch — quirky but consistent)', true, 1],
        ['boolean false', false, 0],
    ];

    for (const [label, input, expected] of cases) {
        const a = fnYtkit(input);
        const b = fnBg(input);
        const c = fnHandoff(input);
        assert.equal(a, expected, `ytkit.js: ${label} must return ${expected}, got ${a}`);
        assert.equal(b, expected, `background.js: ${label} must return ${expected}, got ${b}`);
        assert.equal(c, expected, `cookie-handoff.js: ${label} must return ${expected}, got ${c}`);
    }
    for (const file of ['features/download-ui/index.js', 'background.js', 'core/cookie-handoff.js']) {
        assert.ok(userscriptBundles(file), `the userscript must ship ${file}, so it runs the same contract`);
    }
});

test('normalizeCookieExpiry replaces every prior c.expirationDate || 0 site', () => {
    const hostSource = fs.readFileSync(
        path.join(__dirname, '..', 'userscript', 'host.js'),
        'utf8'
    );

    // The legacy `c.expirationDate || 0` pattern must be gone everywhere
    // we ship. Catches the case where a future PR adds back a fourth
    // inlined site. The userscript host is the one hand-written file the
    // userscript adds to the extension's, so it is the one to check.
    for (const [label, src] of [
        ['extension/features/download-ui/index.js', downloadUiSource],
        ['extension/background.js', backgroundSource],
        ['userscript/host.js', hostSource],
    ]) {
        assert.doesNotMatch(
            src,
            /expirationDate:\s*c\.expirationDate\s*\|\|\s*0/,
            `${label} must use normalizeCookieExpiry instead of "c.expirationDate || 0"`
        );
    }

    for (const [label, src] of [
        ['extension/features/download-ui/index.js', downloadUiSource],
        ['extension/background.js', backgroundSource],
    ]) {
        assert.match(
            src,
            /expirationDate:\s*normalizeCookieExpiry\(c\.expirationDate\)/,
            `${label} must call normalizeCookieExpiry on c.expirationDate at the cookie-mapper site`
        );
    }

    // The userscript no longer maps cookies by hand at all: its host hands
    // GM_cookie's list to background.js, which filters it through the same
    // reviewed contract the extension uses. That contract normalizes expiry
    // itself while also enforcing the allowed names, domains, and size caps.
    // Hand-mapping in the old userscript is what shipped the whole YouTube jar.
    assert.match(backgroundSource, /COOKIE_HANDOFF\.sanitizeCookieHandoff\(rawCookies\)/,
        'background.js must filter cookies through the shared handoff contract');
    const cookiesAt = hostSource.indexOf('const cookiesApi = {');
    assert.ok(cookiesAt > -1, 'userscript/host.js must define its chrome.cookies adapter');
    const cookiesApi = hostSource.slice(cookiesAt, hostSource.indexOf('\n    };', cookiesAt));
    assert.doesNotMatch(cookiesApi, /expirationDate|\.map\(/,
        'the userscript cookie adapter must hand over the raw list, not map the jar itself');
    assert.ok(userscriptBundles('background.js') && userscriptBundles('core/cookie-handoff.js'),
        'the userscript must ship the worker and the handoff contract it filters through');
});

// ── v1.0.7 H7: theater-split divider-drag mid-SPA-nav cleanup ──
//
// The divider-drag handler in theater-split.user.js attaches mousemove +
// mouseup to `window` and a position:fixed shield to document.body. The
// only cleanup path was the mouseup handler — but if a yt-navigate-finish
// fires between mousedown and mouseup, teardown() would remove the split
// wrapper while leaving the window listeners + dragShield orphaned. They
// would then fire closures over the disposed wrapper indefinitely.
//
// Fix: hoist drag handles to module-scope state (dragShield, dragOnMove,
// dragOnUp), provide an idempotent abortDividerDrag() helper, and call
// it from teardown() so SPA nav mid-drag cleans up the orphan listeners.
test('theater-split bumps to v1.0.7 with abortDividerDrag in teardown', () => {
    const tsSource = fs.readFileSync(
        path.join(__dirname, '..', 'theater-split.user.js'),
        'utf8'
    );
    assert.match(tsSource, /@version\s+1\.0\.7/, 'theater-split userscript must declare v1.0.7');
    assert.match(tsSource, /function abortDividerDrag\(\)/,
        'abortDividerDrag helper must be defined');
    // Module-scope state hoisted (was previously closure-local in initDividerDrag).
    assert.match(tsSource, /let dragShield\s*=\s*null/,
        'dragShield must be hoisted to module scope so teardown can reach it');
    assert.match(tsSource, /let dragOnMove\s*=\s*null/,
        'dragOnMove must be hoisted to module scope');
    assert.match(tsSource, /let dragOnUp\s*=\s*null/,
        'dragOnUp must be hoisted to module scope');
});

test('theater-split teardown calls abortDividerDrag to handle SPA-nav mid-drag', () => {
    const tsSource = fs.readFileSync(
        path.join(__dirname, '..', 'theater-split.user.js'),
        'utf8'
    );
    const teardownStart = tsSource.indexOf('function teardown()');
    assert.ok(teardownStart > -1, 'teardown function must exist');
    const teardownEnd = tsSource.indexOf('// ── Activate', teardownStart);
    assert.ok(teardownEnd > teardownStart, 'teardown must have a recognizable end');
    const teardownBody = tsSource.slice(teardownStart, teardownEnd);

    assert.match(teardownBody, /abortDividerDrag\(\)/,
        'teardown must call abortDividerDrag so a mid-drag SPA navigation does not orphan window listeners or the dragShield');
});

// ── v3.20.4 H9: EXT_FETCH controller.abort() consistency on size limits ──
//
// Five "responded = true" early-return paths in EXT_FETCH:
// 1. timeout → already aborted
// 2. redirect to non-allowlisted origin → already aborted
// 3. content-length declared > MAX_RESPONSE_BYTES → already aborted
// 4. streamed body exceeds limit while reading → reader.cancel() only,
// no controller.abort() — fetch could keep reading until natural EOF
// 5. non-streaming body exceeds limit after measuring → no abort either
//
// (4) and (5) leak: we've already responded to the content script, but the
// SW continues to consume bandwidth and a socket for a response we will
// never use. v3.20.4 adds controller.abort() to both paths so all five
// early-returns are consistent.

// ── v3.20.4 H10: scripts/check-versions.js — pre-push version drift check ──
//
// Product builds are local-only. A developer who bumps most sources locally
// (e.g. forgets to run `node sync-userscript.js`) must catch that before
// building or tagging. H10 keeps the local `npm run check` hook as the
// version-source gate; v4.46.14 also makes it fail on stale active docs that
// still describe retired hosted workflow paths.
test('check-versions.js exists and is wired into npm run check', () => {
    const scriptPath = path.join(__dirname, '..', 'scripts', 'check-versions.js');
    assert.ok(fs.existsSync(scriptPath), 'scripts/check-versions.js must exist');
    const scriptSource = fs.readFileSync(scriptPath, 'utf8');
    // Confirm every canonical version surface is read, including the lockfile.
    assert.match(scriptSource, /readPackageVersion/, 'must read package.json version');
    assert.match(scriptSource, /readPackageLockVersion/, 'must read package-lock.json version');
    assert.match(scriptSource, /readManifestVersion/, 'must read extension/manifest.json version');
    assert.match(scriptSource, /readYtkitVersion/, 'must read extension/ytkit.js YTKIT_VERSION');
    assert.match(scriptSource, /readUserscriptVersion/, 'must read YTKit.user.js @version');
    assert.match(scriptSource, /readUserscriptNameVersion/, 'must read the YTKit.user.js @name version suffix');
    assert.match(scriptSource, /checkActiveDocumentationTruth/,
        'must reject stale active docs that mention retired workflow paths or old current-version claims');
    assert.match(scriptSource, /ACTIVE_DOC_TRUTH_FILES/,
        'must define the active docs covered by release-truth checking');
    assert.match(scriptSource, /RESEARCH_REPORT\.md/,
        'must keep retired research-report references out of active docs');
    assert.match(scriptSource, /\.github\\\/workflows\\\//,
        'must keep retired hosted workflow paths out of active docs');
    // Confirm the empty-string guard fix (earlier draft had .includes('') bug).
    assert.match(scriptSource, /sources\[0\]\.value\s*!==\s*['"]{2}/,
        "Empty-string guard must use !== '' (not .includes('') — which would always evaluate true and silently break the happy path)");

    // Confirm npm run check chains both syntax + version validation.
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(checkChainText(), /check-versions/,
        '`npm run check` must include node scripts/check-versions.js after check-syntax');
});

test('check-versions.js runs cleanly against the current tree', () => {
    // Spawn the script and capture exit code. Should be 0 — all four
    // sources are kept in sync by the release workflow + the local
    // sync-userscript.js helper.
    const { execFileSync } = require('child_process');
    const scriptPath = path.join(__dirname, '..', 'scripts', 'check-versions.js');
    let exitCode = 0;
    try {
        execFileSync(process.execPath, [scriptPath], { stdio: 'pipe' });
    } catch (e) {
        exitCode = e.status || 1;
    }
    assert.equal(exitCode, 0,
        'check-versions must pass on a clean tree — if this fails, version drift exists somewhere in the canonical version surfaces');
});

test('active release docs match current product version and local-build policy', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    const activeDocPaths = [
        'README.md',
        path.join('docs', 'architecture.md'),
        path.join('docs', 'repo-settings.md'),
        path.join('docs', 'signing-keys.md'),
    ];
    const currentVersionDocPaths = new Set(['README.md']);
    for (const relPath of activeDocPaths) {
        const doc = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
        assert.doesNotMatch(doc, /RESEARCH_REPORT\.md/,
            `${relPath} must point at RESEARCH.md or active roadmap docs, not retired research reports`);
        assert.doesNotMatch(doc, /\.github\/workflows\/[A-Za-z0-9_.\/-]+/,
            `${relPath} must not cite retired hosted workflow paths as active release infrastructure`);
        const claims = currentVersionDocPaths.has(relPath) ? [
            ...doc.matchAll(/today,\s+at\s+v(\d+\.\d+\.\d+)\+?/gi),
            ...doc.matchAll(/currently\s+agree\s+at\s+v(\d+\.\d+\.\d+)/gi),
        ] : [];
        for (const claim of claims) {
            assert.equal(claim[1], pkg.version,
                `${relPath} current-version claim must match package.json`);
        }
    }
});

test('build-extension.js updates package-lock version during --bump', () => {
    const buildSource = fs.readFileSync(
        path.join(__dirname, '..', 'build-extension.js'),
        'utf8'
    );
    assert.match(buildSource, /package-lock\.json/,
        'build-extension.js must update package-lock.json during version bumps');
    assert.match(buildSource, /lock\.packages\[''\]\.version\s*=\s*version/,
        'build-extension.js must update packages[""].version so lockfile drift cannot ship');
});

test('CRX signing key custody stays outside the repository worktree', () => {
    const buildSource = fs.readFileSync(
        path.join(__dirname, '..', 'build-extension.js'),
        'utf8'
    );
    const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'build.yml');
    const signingPolicy = fs.readFileSync(
        path.join(__dirname, '..', 'docs', 'signing-keys.md'),
        'utf8'
    );
    const builder = require('../build-extension.js');

    assert.doesNotMatch(buildSource, /path\.join\(__dirname,\s*['"]ytkit\.pem['"]\)/,
        'build-extension.js must not default to ytkit.pem inside the repo root');
    assert.doesNotMatch(buildSource, /fs\.renameSync\(generatedKey,\s*CRX_KEY\)/,
        'generated CRX keys must never be moved into the repo worktree');
    assert.match(buildSource, /ASTRA_CRX_KEY_PATH/,
        'release builds must support an explicit external key path');
    assert.match(buildSource, /ASTRA_CRX_KEY_MODE/,
        'CI validation builds must opt into ephemeral CRX keys explicitly');
    assert.match(buildSource, /--crx-key/,
        'maintainers must have a CLI override for the external key path');
    assert.equal(fs.existsSync(workflowPath), false,
        'GitHub build workflow must stay absent under the local-build policy');
    assert.match(signingPolicy, /ASTRA_CRX_KEY_PATH/,
        'signing docs must document the external key path contract');
    assert.match(signingPolicy, /AppData\\Local\\Astra-Deck\\keys\\ytkit\.pem/,
        'signing docs must name the default Windows key location outside the repo');
    assert.match(signingPolicy, /Expected extension ID:\s*`lgbiefafhjdbplelniclnflbbilennlg`/,
        'signing docs must record the current self-distributed CRX identity baseline');

    assert.throws(
        () => builder.resolveCrxSigningConfig({
            mode: 'external',
            keyPath: path.join(__dirname, '..', 'ytkit.pem')
        }),
        /outside the repository worktree/,
        'external signing must reject repo-root ytkit.pem even when the file exists'
    );

    const missingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-crx-missing-'));
    try {
        assert.throws(
            () => builder.resolveCrxSigningConfig({
                mode: 'external',
                keyPath: path.join(missingDir, 'ytkit.pem')
            }),
            /CRX signing key not found/,
            'external signing must fail closed when the key path is missing'
        );
    } finally {
        fs.rmSync(missingDir, { recursive: true, force: true });
    }

    const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-crx-key-'));
    try {
        const externalKeyPath = path.join(keyDir, 'ytkit.pem');
        fs.writeFileSync(externalKeyPath, 'placeholder private key fixture', 'utf8');
        const externalConfig = builder.resolveCrxSigningConfig({
            mode: 'external',
            keyPath: externalKeyPath
        });
        assert.equal(externalConfig.mode, 'external');
        assert.equal(externalConfig.keyPath, path.resolve(externalKeyPath));
    } finally {
        fs.rmSync(keyDir, { recursive: true, force: true });
    }

    const validationConfig = builder.resolveCrxSigningConfig({
        mode: 'ephemeral',
        releaseBuild: true
    });
    assert.equal(validationConfig.mode, 'ephemeral');
    assert.equal(validationConfig.keyPath, null);
});

test('repository files do not ship Google API key literals', () => {
    const repoRoot = path.join(__dirname, '..');
    const secretPattern = /AIza[0-9A-Za-z_-]{35}/;
    const scannedExtensions = new Set([
        '.css',
        '.html',
        '.js',
        '.json',
        '.md',
        '.mjs',
        '.yml',
        '.yaml'
    ]);
    const skipDirs = new Set([
        '.git',
        'build',
        'node_modules'
    ]);
    const matches = [];

    function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.isDirectory()) {
                if (!skipDirs.has(entry.name)) {
                    walk(path.join(dir, entry.name));
                }
                continue;
            }
            if (!entry.isFile()) continue;
            const ext = path.extname(entry.name);
            if (!scannedExtensions.has(ext)) continue;
            const filePath = path.join(dir, entry.name);
            const text = fs.readFileSync(filePath, 'utf8');
            if (secretPattern.test(text)) {
                matches.push(path.relative(repoRoot, filePath));
            }
        }
    }

    walk(repoRoot);
    assert.deepEqual(matches, [],
        'Google API key literals should not be committed; parse Innertube keys from YouTube page scripts instead');
});

test('release manifest generation pins checksums, SBOM, attestations, and local signing policy', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'build.yml');
    const scriptSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'generate-release-manifest.js'), 'utf8'
    );
    const {
        expectedReleaseNames,
        parseAssetName,
        unexpectedReleaseNames
    } = require('../scripts/generate-release-manifest');

    assert.match(pkg.scripts['release:manifest'] || '', /scripts\/generate-release-manifest\.js/,
        'package.json must expose release:manifest for the local release recipe');
    assert.equal(pkg.scripts['release:stage-companion'], undefined,
        'companion staging moved to the AstraDownloader repository');
    assert.equal(fs.existsSync(workflowPath), false,
        'GitHub build workflow must stay absent because releases are built and uploaded locally');
    assert.match(scriptSource, /SHA256SUMS_NAME = 'SHA256SUMS'/,
        'release manifest script must write SHA256SUMS');
    assert.match(scriptSource, /MANIFEST_NAME = 'release-manifest\.json'/,
        'release manifest script must write release-manifest.json');
    assert.match(scriptSource, /localSigningRequired:\s*true/,
        'release manifest must disclose the local signing requirement');
    // Astra Downloader releases from its own repository, so its executable
    // is not an expected asset here and a staged copy is an error.
    assert.equal(expectedReleaseNames('1.2.3').includes('AstraDownloader.exe'), false,
        'the companion exe must not be an expected Astra Deck release asset');
    assert.deepEqual(unexpectedReleaseNames(['AstraDownloader.exe'], '1.2.3'), ['AstraDownloader.exe'],
        'a staged companion exe must be reported as an unexpected asset');
    const expected = expectedReleaseNames(pkg.version);
    assert.equal(expected.filter((name) => name.includes(`-v${pkg.version}.`)).length, 13,
        'expected release set must include twelve extension artifacts plus userscript');
    assert.ok(expected.includes('astra-deck-npm-sbom.cdx.json'),
        'expected release set must include the npm SBOM asset');
    assert.ok(expected.includes('browser-capability-matrix.json'),
        'expected release set must include the generated browser capability matrix');
    assert.deepEqual(
        unexpectedReleaseNames([...expected, 'debug-extra.zip'], pkg.version),
        ['debug-extra.zip'],
        'release manifest generation must fail closed on top-level debug or auxiliary assets'
    );
    const parsed = parseAssetName(`astra-deck-store-safe-firefox-v${pkg.version}.xpi`, pkg.version);
    assert.deepEqual(
        {
            kind: parsed.kind,
            profile: parsed.profile,
            browser: parsed.browser,
            artifactType: parsed.artifactType,
            version: parsed.version
        },
        {
            kind: 'extension',
            profile: 'store-safe',
            browser: 'firefox',
            artifactType: 'xpi',
            version: pkg.version
        },
        'release manifest metadata must classify Firefox store-safe XPI assets'
    );
});

test('README points at the Astra Downloader repository rather than a copy here', () => {
    // Astra Downloader used to release from this repository, which forced a
    // pinned tag in the README because newer extension-only releases did not
    // carry the executable. It has its own repository now, so /latest/
    // resolves and the pin - and the caveat explaining it - are gone.
    const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
    const signingDocs = fs.readFileSync(
        path.join(__dirname, '..', 'docs', 'signing-keys.md'), 'utf8'
    );

    assert.match(readme, /### Astra Downloader Companion Setup/,
        'README must give the companion its own setup section');
    assert.match(readme, /github\.com\/SysAdminDoc\/AstraDownloader\/releases\/latest/,
        'README must send users to the companion repository latest release');
    assert.doesNotMatch(readme, /Astra-Deck\/releases\/download\/[^\s)]*AstraDownloader\.exe/,
        'README must not link a companion executable published from this repository');
    assert.doesNotMatch(readme, /releases\/latest\/download` alias cannot resolve it/,
        'the pinned-tag caveat is obsolete now that the companion has its own releases');
    assert.match(readme, /Releases here never carry `AstraDownloader\.exe`/,
        'README must state that this repository does not republish the companion');
    assert.match(readme, /PO-token provider and Deno sections below are companion prerequisites/,
        'README must frame Deno and PO-token setup as companion prerequisites');
    assert.match(signingDocs, /Astra Downloader builds and releases from its own repository/,
        'release checklist must route companion packaging to the companion repository');
    assert.match(signingDocs, /signed installer\/MSI roadmap item remains separate/,
        'release checklist must not collapse portable companion proof into signed installer work');
});

test('GitHub workflow files stay absent under local-build policy', () => {
    const workflowDir = path.join(__dirname, '..', '.github', 'workflows');
    assert.equal(fs.existsSync(workflowDir), false,
        'GitHub Actions workflows must stay absent; builds and tests run locally');
});

test('local static security gates replace remote CodeQL workflow', () => {
    assert.equal(fs.existsSync(path.join(__dirname, '..', '.github', 'workflows', 'codeql.yml')), false,
        'CodeQL workflow must stay absent under the local-build policy');
    assert.equal(fs.existsSync(path.join(__dirname, '..', '.github', 'codeql.yml')), false,
        'the CodeQL config file must stay absent too; without a workflow reading it, it advertises a scan that never runs');
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(checkChainText(), /scripts\/check-no-eval\.js/,
        'local check gate must keep the no-eval source security scan');
    assert.match(checkChainText(), /npm run audit:deps/,
        'local check gate must keep dependency auditing');
});

test('branch CodeQL URL, DOM, and storage guardrails stay hardened', () => {
    // These used to be checked against YTKit.user.js as well, which carried
    // its own copy of every one of these call sites. The userscript runs
    // ytkit.js itself now, so the extension source is the only copy.
    assert.ok(userscriptBundles('ytkit.js'), 'the userscript must ship ytkit.js, so these guardrails reach it');
    for (const [label, source] of [
        ['extension/ytkit.js', ytkitSource]
    ]) {
        assert.match(source, /function\s+isYouTubeHostname\(/,
            `${label} must centralize exact YouTube host validation`);
        assert.doesNotMatch(source, /includes\(['"]youtube\.com['"]\)/,
            `${label} must not use substring youtube.com host checks`);
        assert.doesNotMatch(source, /includes\(['"]youtu\.be['"]\)/,
            `${label} must not use substring youtu.be host checks`);
        assert.doesNotMatch(source, /href\.includes\(['"]youtube\.com\//,
            `${label} SPA navigation must parse hrefs instead of substring-matching hosts`);
        assert.match(source, /new URL\(href,\s*window\.location\.href\)/,
            `${label} SPA navigation must resolve hrefs through URL`);
        assert.match(source, /url\.protocol !== 'http:' && url\.protocol !== 'https:'/,
            `${label} SPA navigation must reject non-http(s) schemes`);
        assert.match(source, /_normalizeQuickLinkUrl\(value\)/,
            `${label} Quick Links must normalize configured URLs through a shared helper`);
        assert.match(source, /new URL\(raw,\s*window\.location\.origin\)/,
            `${label} Quick Links must parse configured URLs before assigning anchor hrefs`);
        assert.match(source, /if \(!isYouTubeHostname\(parsed\.hostname\)\) return null;/,
            `${label} Quick Links must reject non-YouTube configured URLs`);
        assert.doesNotMatch(source, /return parsed\.href;/,
            `${label} Quick Links must not persist external absolute hrefs`);
        assert.match(source, /const itemUrl = this\._normalizeQuickLinkUrl\(item\.url\)/,
            `${label} Quick Links must re-check normalized URLs at the anchor sink`);
        assert.match(source, /parsedItemUrl = new URL\(itemUrl,\s*window\.location\.origin\)/,
            `${label} Quick Links must parse the row URL next to the anchor sink`);
        assert.match(source, /a\.href = 'https:\/\/www\.youtube\.com'/,
            `${label} Quick Links must start anchors from a fixed YouTube origin`);
        assert.match(source, /a\.pathname = parsedItemUrl\.pathname/,
            `${label} Quick Links must assign only the parsed local pathname`);
        assert.match(source, /a\.search = parsedItemUrl\.search/,
            `${label} Quick Links must assign only the parsed local search`);
        assert.match(source, /a\.hash = parsedItemUrl\.hash/,
            `${label} Quick Links must assign only the parsed local hash`);
        assert.doesNotMatch(source, /a\.href = itemHref/,
            `${label} Quick Links must not assign a user-derived href string`);
        assert.match(source, /_sanitizeQuickLinkIconPath\(pathData\)/,
            `${label} Quick Links must sanitize SVG path data before setAttribute`);
        assert.match(source, /_positions\s*=\s*this\._toPositionMap\(/,
            `${label} resume storage must normalize persisted data into a Map`);
        assert.match(source, /Object\.fromEntries\(this\._positions\)/,
            `${label} resume storage must serialize the Map back to plain JSON`);
        assert.doesNotMatch(source, /this\._positions\[[^\]]+\]/,
            `${label} resume storage must not index persisted object keys directly`);
        assert.doesNotMatch(source, /delete\s+this\._positions\[[^\]]+\]/,
            `${label} resume storage must not delete persisted object keys directly`);
        assert.doesNotMatch(source, /TrustedHTML\.setHTML\(\s*(?:a|del)\s*,/,
            `${label} quick-link labels and delete icons must be built with DOM APIs`);
    }

    assert.match(ytkitSource, /this\._positions\.set\(vid, \{ time, ts: Date\.now\(\) \}\);\s*this\._finished\?\.delete\(vid\);\s*this\._dirty = true;\s*void this\._save\(\)\.catch/,
        'extension resume playback must persist a newly sampled mid-video position');
    assert.match(ytkitSource, /await StorageManager\.set\('ytkit_resume_positions', Object\.fromEntries\(this\._positions\)\)/,
        'extension resume playback must write sampled positions through StorageManager');
    assert.match(ytkitSource, /this\._flushHandler = \(\) => \{[\s\S]*?void this\._save\(true\)\.catch/,
        'extension resume playback must force a final pagehide save');
    assert.match(ytkitSource, /window\.addEventListener\('pagehide', this\._flushHandler\)/,
        'extension resume playback must flush when the tab is closed');
    assert.match(ytkitSource, /window\.removeEventListener\('pagehide', this\._flushHandler\)/,
        'extension resume playback must remove its pagehide handler on destroy');

    // The old userscript was held to "no markup parser of its own": its
    // static fragments were built with DOM helpers (createFilledPathIcon,
    // appendTextSpan) and it never called DOMParser. Those helpers belonged to
    // the hand-written copy and went with it. The userscript now renders
    // through the extension's TrustedHTML path, whose sanitiser and Trusted
    // Types policy are covered by tests/trusted-types-enforcement.test.js.
    // The host itself still adds no parser.
    const hostSource = fs.readFileSync(path.join(__dirname, '..', 'userscript', 'host.js'), 'utf8');
    assert.doesNotMatch(hostSource, /const TrustedHTML = \(\(\) => \{/,
        'the userscript host must not add a userscript-local markup parser helper');
    assert.doesNotMatch(hostSource, /parseFromString|\.innerHTML\s*=/,
        'the userscript host must not reinterpret text as HTML');
    assert.ok(userscriptBundles('core/trusted-html.js'),
        'the userscript must ship the extension markup sanitiser it renders through');
});

test('branch CodeQL sanitizer guardrails keep single-pass parsing and entity order', () => {
    const transcriptServiceSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'transcript-service.js'),
        'utf8'
    );
    const auditPopupSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'audit-popup-a11y.js'),
        'utf8'
    );
    const extractKeysSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'extract-i18n-keys.js'),
        'utf8'
    );

    // YTKit.user.js carried its own transcript parser and was checked here
    // too. The userscript ships core/transcript-service.js itself now.
    assert.ok(userscriptBundles('core/transcript-service.js'),
        'the userscript must ship the transcript service these guardrails cover');
    for (const [label, source] of [
        ['extension/core/transcript-service.js', transcriptServiceSource]
    ]) {
        assert.match(source, /_decodeHTMLEntities\(this\._stripXmlTags\(match\[/,
            `${label} must strip XML tags before entity decoding`);
        assert.match(source, /_stripXmlTags\(value\)/,
            `${label} must keep the explicit XML tag scanner`);
        assert.doesNotMatch(source, /\.replace\(\s*\/<\[\^>\]\*>\//,
            `${label} must not reintroduce regex XML tag stripping`);
        const ltIdx = source.indexOf(".replace(/&lt;/g, '<')");
        const gtIdx = source.indexOf(".replace(/&gt;/g, '>')");
        const ampIdx = source.indexOf(".replace(/&amp;/g, '&')");
        assert.ok(ltIdx > -1 && gtIdx > -1 && ampIdx > gtIdx && ampIdx > ltIdx,
            `${label} must decode &amp; after other entities to avoid double-unescaping`);
    }

    assert.match(auditPopupSource, /function\s+stripHtmlTags\(value\)/,
        'popup a11y audit should use a scanner for accessible-text checks');
    assert.doesNotMatch(auditPopupSource, /\.replace\(\s*\/<\[\^>\]\+>\//,
        'popup a11y audit must not strip tags with a regex replacement');
    assert.doesNotMatch(auditPopupSource, /<script\[\\s\\S\]\*\?/,
        'popup a11y audit must not rely on a fragile script tag regex');
    assert.doesNotMatch(auditPopupSource, /<style\[\\s\\S\]\*\?/,
        'popup a11y audit must not rely on a fragile style tag regex');
    assert.match(extractKeysSource, /function\s+decodeSingleQuotedFallback\(raw\)/,
        'i18n extractor must use the single-pass fallback decoder');
    assert.doesNotMatch(extractKeysSource, /replace\(\/\\\\'\/g,[\s\S]*replace\(\/\\\\\\\\\/g,[\s\S]*replace\(\/\\\\n\/g/,
        'i18n extractor must not return to chained multi-character escaping replacements');
});

test('branch CodeQL file-race guardrails stay fixed', () => {
    const buildSource = fs.readFileSync(
        path.join(__dirname, '..', 'build-extension.js'),
        'utf8'
    );
    assert.match(buildSource, /function\s+readUtf8IfPresent\(filePath\)/,
        'version bump reads must use one read helper instead of existsSync/read races');
    // The bump rebuilds the userscript records through sync-userscript.js,
    // which compares against the file on disk through the same kind of helper.
    assert.match(buildSource, /writeUserscriptOutputs\(__dirname, version\)/,
        'userscript version bump must rebuild the records through sync-userscript.js');
    const syncSource = fs.readFileSync(path.join(__dirname, '..', 'sync-userscript.js'), 'utf8');
    const writer = syncSource.slice(syncSource.indexOf('function writeUserscriptOutputs('));
    assert.match(syncSource, /function\s+readUtf8IfPresent\(filePath\)/);
    assert.match(writer.slice(0, writer.indexOf('\n}\n')), /readUtf8IfPresent\(target\) === text/,
        'userscript record writes must read through readUtf8IfPresent');
    assert.doesNotMatch(writer.slice(0, writer.indexOf('\n}\n')), /existsSync/,
        'userscript record writes must not check existence before reading');
    assert.match(buildSource, /const pkgRaw = readUtf8IfPresent\(pkgPath\)/,
        'package.json version bump must read through readUtf8IfPresent');
    assert.match(buildSource, /const pkgLockRaw = readUtf8IfPresent\(pkgLockPath\)/,
        'package-lock version bump must read through readUtf8IfPresent');
    // The Python error-disclosure half of this guardrail moved to
    // SysAdminDoc/AstraDownloader with the companion source it pins.
});

test('FUNDING.yml names the same Ko-fi page the README links', () => {
    // GitHub shows the repo's Sponsor button only from this file.
    const funding = fs.readFileSync(path.join(__dirname, '..', '.github', 'FUNDING.yml'), 'utf8');
    const readmeText = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
    const slug = /^ko_fi:\s*([A-Za-z0-9_]+)\s*$/m.exec(funding)?.[1];
    assert.ok(slug, 'FUNDING.yml must carry a ko_fi entry');
    assert.ok(readmeText.includes(`https://ko-fi.com/${slug}`), 'the README must link the same Ko-fi page');
});

test('CODEOWNERS protects security-sensitive repository paths', () => {
    const codeowners = fs.readFileSync(
        path.join(__dirname, '..', '.github', 'CODEOWNERS'), 'utf8'
    );
    assert.match(codeowners, /Owners listed here must keep write access/,
        'CODEOWNERS must document the write-access requirement');
    assert.doesNotMatch(codeowners, /@[A-Za-z0-9-]+\/[A-Za-z0-9._-]+/,
        'do not reference organization teams until a real write-enabled team exists');

    for (const protectedPath of [
        '/.github/',
        '/SECURITY.md',
        '/package.json',
        '/package-lock.json',
        '/build-extension.js',
        '/scripts/generate-release-manifest.js',
        '/scripts/generate-release-readiness.js',
        '/scripts/generate-release-sbom.js',
        '/scripts/check-*.js',
        '/docs/signing-keys.md',
        '/docs/repo-settings.md',
        '/docs/privacy-policy.md',
        '/extension/manifest.json',
        '/extension/background.js',
        '/extension/core/',
        '/extension/ytkit.js',
    ]) {
        assert.match(
            codeowners,
            new RegExp(`^${escapeRegExp(protectedPath)}\\s+@SysAdminDoc\\s*$`, 'm'),
            `${protectedPath} must be owned by @SysAdminDoc`
        );
    }
});

test('check-syntax dynamically covers every extension and script JS file', () => {
    const scriptSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'check-syntax.js'),
        'utf8'
    );
    assert.match(scriptSource, /function\s+listJsFiles\s*\(/,
        'check-syntax.js must recursively discover JS files instead of carrying a stale hand list');
    for (const expectedDir of ["'extension'", "'scripts'"]) {
        assert.ok(scriptSource.includes(expectedDir),
            `check-syntax.js must scan ${expectedDir}`);
    }
    assert.doesNotMatch(scriptSource, /core\/storage-manager\.js/,
        'check-syntax.js must not regress to hard-coded recently extracted core modules');
});

test('EXT_FETCH aborts the controller on every size-limit early return path', () => {
    const fetchHandlerStart = backgroundSource.indexOf('const controller = new AbortController()');
    assert.ok(fetchHandlerStart > -1, 'EXT_FETCH AbortController must exist');
    const fetchHandlerEnd = backgroundSource.indexOf('return true; // keep sendResponse channel open', fetchHandlerStart);
    assert.ok(fetchHandlerEnd > fetchHandlerStart, 'EXT_FETCH handler must terminate');
    const handler = backgroundSource.slice(fetchHandlerStart, fetchHandlerEnd);

    // Count abort sites — should be at least 4 (timeout + redirect + content-length
    // + streamed-too-large + non-streaming-too-large = 5 total, but timeout fires
    // outside the success branch).
    const abortMatches = handler.match(/controller\.abort\(\)/g) || [];
    assert.ok(
        abortMatches.length >= 5,
        `Expected ≥5 controller.abort() call sites covering timeout + redirect + content-length + streamed-too-large + non-streaming-too-large; found ${abortMatches.length}`
    );

    // Pin the streamed-too-large block to require BOTH reader.cancel AND
    // controller.abort. reader.cancel alone closes the reader but doesn't
    // always tear down the network request.
    const streamErr = handler.indexOf('Response body too large');
    assert.ok(streamErr > -1, 'streamed too-large branch must exist');
    // Walk back from the error to find the opening of the if-block.
    const blockStart = handler.lastIndexOf('if (received > responseByteLimit)', streamErr);
    assert.ok(blockStart > -1, 'streamed too-large guard must exist');
    const blockBody = handler.slice(blockStart, streamErr + 200);
    assert.match(blockBody, /reader\.cancel\(\)/,
        'streamed too-large path must still call reader.cancel()');
    assert.match(blockBody, /controller\.abort\(\)/,
        'streamed too-large path must ALSO call controller.abort() so the SW socket is freed');

    // Pin the non-streaming too-large branch (text = await resp.text() path).
    const measuredBytesIdx = handler.indexOf('measuredBytes > responseByteLimit');
    assert.ok(measuredBytesIdx > -1, 'non-streaming too-large guard must exist');
    const nonStreamingBlock = handler.slice(measuredBytesIdx, measuredBytesIdx + 400);
    assert.match(nonStreamingBlock, /controller\.abort\(\)/,
        'non-streaming too-large path must call controller.abort() to free the SW + socket');
});

test('theater-split divider mousedown clears any pre-existing drag state defensively', () => {
    const tsSource = fs.readFileSync(
        path.join(__dirname, '..', 'theater-split.user.js'),
        'utf8'
    );
    const initStart = tsSource.indexOf('function initDividerDrag');
    assert.ok(initStart > -1, 'initDividerDrag must exist');
    // mousedown handler must clear any orphan drag before starting a new one.
    const mdStart = tsSource.indexOf("'mousedown'", initStart);
    const fnEnd = tsSource.indexOf('function ', mdStart + 1);
    const handlerBody = tsSource.slice(mdStart, fnEnd);
    assert.match(handlerBody, /abortDividerDrag\(\)/,
        'mousedown must defensively call abortDividerDrag before starting a new drag, so re-entrancy or orphans cannot stack listeners');
});

test('normalizeCookieExpiry produces wire-compatible output with the Python downloader', () => {
    // The Python downloader — now SysAdminDoc/AstraDownloader, split out of
    // this repo in a6bb685f — parses raw_expiry at astra_downloader.py:830-838
    // parses raw_expiry as `int(float(x)) if x not in (None, "") else 0`,
    // clamping negatives to 0. The JS helper must produce values that
    // survive that round-trip identically. Test the boundary cases:
    // - JS sends 0 → Python gets 0 → wire emits "0" (session marker)
    // - JS sends positive double → Python truncates to int, same int
    // - JS sends 0 for any non-positive-finite-number → Python sees 0
    const fn = extractNormalizeFn(downloadUiSource, 'extension/features/download-ui/index.js');
    // Mimic Python's `int(float(x))` truncation:
    const pythonRoundTrip = (jsOutput) => Math.trunc(Number(jsOutput));

    assert.equal(pythonRoundTrip(fn(undefined)), 0);
    assert.equal(pythonRoundTrip(fn(null)), 0);
    assert.equal(pythonRoundTrip(fn(-1)), 0);
    assert.equal(pythonRoundTrip(fn(1700000000)), 1700000000);
    assert.equal(pythonRoundTrip(fn(1700000000.999)), 1700000000);  // Python truncates
});

// ── Pass 17 NX1: i18n scaffold ──
test('_locales/en/messages.json exists and is valid JSON', () => {
    const localesPath = path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json');
    assert.ok(fs.existsSync(localesPath), '_locales/en/messages.json must exist');
    let parsed;
    assert.doesNotThrow(
        () => { parsed = JSON.parse(fs.readFileSync(localesPath, 'utf8')); },
        '_locales/en/messages.json must be valid JSON'
    );
    assert.equal(typeof parsed, 'object', 'Parsed messages must be an object');
});

test('_locales/en/messages.json contains the three required manifest-level keys', () => {
    // v4.5.3: toggleControlCenterDesc was removed along with the entire
    // `commands` keyboard-shortcut surface (no keyboard shortcuts rule).
    const localesPath = path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json');
    const messages = JSON.parse(fs.readFileSync(localesPath, 'utf8'));
    for (const key of ['extName', 'extDescription', 'extActionTitle']) {
        assert.ok(Object.prototype.hasOwnProperty.call(messages, key),
            `messages.json must define "${key}"`);
        assert.equal(typeof messages[key].message, 'string',
            `messages.json["${key}"].message must be a string`);
        assert.ok(messages[key].message.length > 0,
            `messages.json["${key}"].message must not be empty`);
    }
    assert.equal(
        Object.prototype.hasOwnProperty.call(messages, 'toggleControlCenterDesc'),
        false,
        'toggleControlCenterDesc must be absent — the keyboard command was retired in v4.5.3'
    );
});

test('manifest.json uses __MSG_ references for name, description, and action title', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    assert.equal(manifest.name, '__MSG_extName__',
        'manifest.json name must use __MSG_extName__ i18n reference');
    assert.equal(manifest.description, '__MSG_extDescription__',
        'manifest.json description must use __MSG_extDescription__ i18n reference');
    assert.equal(manifest.action?.default_title, '__MSG_extActionTitle__',
        'manifest.json action.default_title must use __MSG_extActionTitle__ i18n reference');
    assert.equal(manifest.commands, undefined,
        'manifest.json must NOT declare a commands block (no keyboard shortcuts)');
    assert.equal(manifest.default_locale, 'en',
        'manifest.json must declare default_locale: "en" alongside __MSG_ references');
});

test('check-i18n.js exists and all __MSG_ references in manifest resolve', () => {
    const scriptPath = path.join(__dirname, '..', 'scripts', 'check-i18n.js');
    assert.ok(fs.existsSync(scriptPath), 'scripts/check-i18n.js must exist');
    const { execFileSync } = require('child_process');
    let exitCode = 0;
    try {
        execFileSync(process.execPath, [scriptPath], { stdio: 'pipe' });
    } catch (e) {
        exitCode = e.status || 1;
    }
    assert.equal(exitCode, 0,
        'check-i18n must exit 0 on the current tree — all __MSG_ and getMessage() keys must resolve');
});

test('feature definitions are annotated with generated i18n metadata keys', () => {
    const definitions = extractYtkitFeatureDefinitions();
    assert.ok(definitions.length >= 300,
        `expected at least 300 feature label definitions, found ${definitions.length}`);
    const ids = new Set(definitions.map((def) => def.id));
    assert.equal(ids.size, definitions.length,
        'feature i18n extraction must not produce duplicate ids');
    assert.match(ytkitSource, /function getFeatureI18nKey\s*\(/,
        'ytkit.js must define a feature i18n key helper');
    assert.match(ytkitSource, /function ensureFeatureI18nKeys\s*\(/,
        'ytkit.js must annotate feature definitions with nameKey/descriptionKey');
    assert.match(ytkitSource, /features\.forEach\(ensureFeatureI18nKeys\)/,
        'the canonical features array must be annotated before registry/UI use');
    assert.match(ytkitSource, /nameKey:\s*feature\.nameKey/,
        'runtime feature registry entries must expose nameKey');
    assert.match(ytkitSource, /descriptionKey:\s*feature\.descriptionKey/,
        'runtime feature registry entries must expose descriptionKey');
});

test('all locales carry feature-definition name and description messages', () => {
    const definitions = extractYtkitFeatureDefinitions();
    const localesDir = path.join(__dirname, '..', 'extension', '_locales');
    const localeDirs = fs.readdirSync(localesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);
    const failures = [];
    for (const locale of localeDirs) {
        const messages = JSON.parse(fs.readFileSync(
            path.join(localesDir, locale, 'messages.json'),
            'utf8'
        ));
        for (const def of definitions) {
            for (const suffix of ['name', 'desc']) {
                const key = featureMessageKey(def.id, suffix);
                if (typeof messages[key]?.message !== 'string' || !messages[key].message.trim()) {
                    failures.push(`${locale}: missing ${key}`);
                }
            }
        }
    }
    assert.ok(failures.length === 0,
        `feature i18n locale gaps:\n  ${failures.join('\n  ')}`);
});

test('settings panel feature cards render labels through feature i18n helpers', () => {
    const start = settingsPanelSource.indexOf('function buildFeatureCard');
    assert.ok(start > -1, 'buildFeatureCard must exist in the settings-panel module');
    const block = settingsPanelSource.slice(start, start + 4500);
    assert.match(block, /const featureName = getFeatureName\(f\)/,
        'feature cards must resolve the display name through getFeatureName');
    assert.match(block, /getFeatureDescription\(f\)/,
        'feature cards must resolve the description through getFeatureDescription');
    assert.doesNotMatch(block, /\bf\.name\b/,
        'feature card display paths must not read f.name directly');
    assert.doesNotMatch(block, /\bf\.description\b/,
        'feature card display paths must not read f.description directly');

    // The quick controls resolve each row's name when they collect the
    // features, and its description in the helper that adds the tooltip.
    const quickStart = ytkitSource.indexOf('function openPageModal()');
    assert.ok(quickStart > -1, 'the page quick controls must exist');
    const quickEnd = ytkitSource.indexOf('const buildRow = (', quickStart);
    assert.ok(quickEnd > quickStart, 'the quick controls row builder must exist');
    const quickBlock = ytkitSource.slice(quickStart, quickEnd);
    assert.match(quickBlock, /const availableFeatures = featureList[\s\S]*?getFeatureName\(feature\)/,
        'page quick-settings rows must resolve names through getFeatureName');
    assert.match(quickBlock, /const describe = \(row, feat, fid\) => \{\s*const desc = String\(getFeatureDescription\(feat\)/,
        'page quick-settings rows must resolve descriptions through getFeatureDescription');
    assert.doesNotMatch(quickBlock, /\bfeat(?:ure)?\.(?:name|description)\b/,
        'page quick-settings rows must not read the English name or description directly');
});

// ── Pass 17 L9: DiagnosticLog clear button ──
test('popup.html carries a Clear button in the health banner', () => {
    assert.match(popupHtmlSource, /id="health-clear-btn"/,
        'Health banner must include a Clear button with id="health-clear-btn"');
    assert.match(popupHtmlSource, /class="health-clear-btn"/,
        'Clear button must carry the health-clear-btn CSS class');
    assert.match(popupHtmlSource, /aria-label="Clear diagnostic log"/,
        'Clear button must have an accessible aria-label for screen readers');
});

test('popup.js defines clearDiagnosticLog and wires the health-clear-btn', () => {
    assert.match(popupSource, /async function clearDiagnosticLog\s*\(\s*\)/,
        'popup.js must define clearDiagnosticLog()');
    assert.match(popupSource, /const healthClearBtn\s*=\s*\$\s*\(\s*'#health-clear-btn'\s*\)/,
        'popup.js must hold a reference to health-clear-btn');
    assert.match(popupSource, /healthClearBtn\.addEventListener\s*\(\s*'click'/,
        'popup.js bootstrap must wire the click listener on healthClearBtn');
    // v4.47.0 NF14: the confirmAction() dialog was retired in favor of
    // immediate-apply behavior. The diagnostic log is a runtime ring
    // buffer of past errors, not user-authored data, so no undo path
    // is needed. Clearing applies on click.
    const clearFnStart = popupSource.indexOf('async function clearDiagnosticLog');
    assert.ok(clearFnStart > -1, 'clearDiagnosticLog must exist');
    const clearFnBody = popupSource.slice(clearFnStart, clearFnStart + 1000);
    assert.doesNotMatch(clearFnBody, /confirmAction\s*\(/,
        'clearDiagnosticLog must apply immediately — confirmAction was retired in v4.47.0 NF14');
    assert.match(clearFnBody, /getSettingsMutationController\(\)\.mutate\('_errors', \[\]\)/,
        'clearDiagnosticLog must clear _errors through the background-serialized mutation controller (not a full-object storageSet)');
    assert.match(clearFnBody, /renderHealthBanner\s*\(\s*null\s*\)/,
        'clearDiagnosticLog must hide the banner after clearing via renderHealthBanner(null)');
});

test('popup.css carries .health-clear-btn styles with focus-visible outline', () => {
    const cssSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'),
        'utf8'
    );
    assert.match(cssSource, /\.health-clear-btn\s*\{/,
        '.health-clear-btn CSS rule must exist');
    assert.match(cssSource, /\.health-clear-btn:focus-visible/,
        'Clear button must carry a focus-visible outline for keyboard users');
});

// ── Pass 17 L1: ESLint SW addListener rule ──
test('eslint.config.js exists and registers the custom no-post-await-addlistener rule', () => {
    const configPath = path.join(__dirname, '..', 'eslint.config.js');
    assert.ok(fs.existsSync(configPath), 'eslint.config.js must exist');
    const configSource = fs.readFileSync(configPath, 'utf8');
    assert.match(configSource, /no-post-await-addlistener/,
        'eslint.config.js must reference the no-post-await-addlistener rule');
    assert.match(configSource, /extension\/background\.js/,
        'eslint.config.js must target extension/background.js');
});

test('scripts/eslint-rules/no-post-await-addlistener.js is loadable and has correct meta', () => {
    const rulePath = path.join(__dirname, '..', 'scripts', 'eslint-rules', 'no-post-await-addlistener.js');
    assert.ok(fs.existsSync(rulePath), 'Rule file must exist');
    const rule = require(rulePath);
    assert.equal(typeof rule.create, 'function', 'Rule must export a create function');
    assert.equal(rule.meta.type, 'problem', 'Rule must be typed as "problem"');
    assert.ok(rule.meta.messages.postAwaitAddListener,
        'Rule must define the postAwaitAddListener message ID');
});

test('npm run lint passes cleanly on extension/background.js', () => {
    const result = runNodeCommand([
        path.join(__dirname, '..', 'node_modules', 'eslint', 'bin', 'eslint.js'),
        'extension/background.js'
    ]);
    assert.equal(result.status, 0,
        'npm run lint must pass cleanly — all existing addListener calls must be at top level');
});

// ── Pass 18 L7: WCAG 2.2 a11y audit ──
test('popup carries dialog semantics with focus trap, Tab wrap, Escape close', () => {
    assert.match(
        popupHtmlSource,
        /<body[^>]*role="dialog"[^>]*aria-modal="true"/,
        'popup body must have role="dialog" and aria-modal="true"'
    );
    assert.match(
        popupHtmlSource,
        /aria-labelledby="popup-title"/,
        'popup must be labelled by popup-title element'
    );
    assert.match(
        popupSource,
        /const FOCUSABLE_SELECTOR/,
        'popup.js must define FOCUSABLE_SELECTOR for focus trap'
    );
    assert.match(
        popupSource,
        /function handlePopupDialogKeydown\s*\(/,
        'popup.js must define handlePopupDialogKeydown for Tab/Shift-Tab wrap and Escape close'
    );
});

test('all popup buttons carry aria-label or visible text for a11y', () => {
    // v4.47.0 NF14: previously this allowed `confirm-cancel-btn` and
    // `confirm-accept-btn` to satisfy the a11y rule via dynamically
    // assigned text content. Those buttons + the modal that hosted
    // them were retired alongside the confirm-shell removal. No
    // remaining popup button sets its text dynamically without a
    // static aria-label or visible text fallback.
    const buttons = [...popupHtmlSource.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
    assert.ok(buttons.length >= 10, 'popup.html should expose every static button to the audit');
    for (const [, attrs, body] of buttons) {
        const id = (attrs.match(/\bid="([^"]+)"/) || [])[1] || '(anonymous button)';
        const hasAriaLabel = /\baria-label="[^"]+"/.test(attrs);
        const hasVisibleText = stripHtmlTags(body).replace(/&times;/g, 'x').trim().length > 0;
        assert.ok(
            hasAriaLabel || hasVisibleText,
            `Button ${id} must have aria-label or visible text`
        );
    }
});

test('popup CSS includes focus-visible styles for keyboard navigation', () => {
    const cssSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'),
        'utf8'
    );
    for (const selector of [
        'button:focus-visible',
        'input:focus-visible',
        'textarea:focus-visible',
        '.toggle:focus-visible',
        '[role="switch"]:focus-visible'
    ]) {
        assert.ok(
            cssSource.includes(selector),
            `${selector} must be defined in popup.css for keyboard focus visibility`
        );
    }
});

test('health banner colors pass WCAG AA contrast (4.5:1 for text)', () => {
    const result = runNodeCommand([path.join(__dirname, '..', 'scripts', 'check-contrast.js')]);
    assert.equal(result.status, 0,
        'npm run audit:contrast must pass — all health banner colors must meet WCAG AA');
});

test('npm run audit:a11y reports no popup a11y issues', () => {
    const result = runNodeCommand([path.join(__dirname, '..', 'scripts', 'audit-popup-a11y.js')]);
    assert.equal(result.status, 0,
        'npm run audit:a11y must pass — all buttons must be labeled, dialog semantics must be present');
});

test('npm run audit:overlays covers in-page overlays and mutation canaries', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(checkChainText(), /audit-overlays-a11y\.js/,
        'npm run check must include the in-page overlay a11y audit');
    assert.match(pkg.scripts['audit:overlays'] || '', /scripts\/audit-overlays-a11y\.js/,
        'package.json must expose npm run audit:overlays');

    const scriptSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'audit-overlays-a11y.js'),
        'utf8'
    );
    for (const marker of [
        'unlabeled close button',
        'missing focus-visible',
        'sub-24px target',
        'Download options dialog',
        'Transcript search dialog',
        'Subscription group modal',
        'Tab/Shift-Tab focus movement behavior',
        'Enter/Space activation behavior',
        'select/typeahead behavior',
        'Download options popup must mirror aria-expanded'
    ]) {
        assert.ok(scriptSource.includes(marker), `overlay audit must cover ${marker}`);
    }

    const result = runNodeCommand([
        path.join(__dirname, '..', 'scripts', 'audit-overlays-a11y.js'),
        '--self-test'
    ]);
    assert.equal(result.status, 0,
        `npm run audit:overlays -- --self-test must pass\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`);
});

test('popup selector-health stats are rendered without template innerHTML', () => {
    assert.match(popupSource, /function\s+appendSelectorMetric\s*\(/,
        'popup.js must use a DOM helper for selector-health metrics');
    assert.doesNotMatch(popupSource, /tmpl\.innerHTML\s*=/,
        'selector-health metrics must not use template.innerHTML for mixed text/spans');
});

// ── v3.23.0 NX5: ARIA live region for SponsorBlock skip + DeArrow replace ──
test('announceA11y helper exists and uses a polite live region', () => {
    // The helper must declare a `role="status"` aria-live="polite"
    // region so screen readers queue the message rather than
    // interrupt. Aria-atomic ensures the full message reads.
    assert.match(ytkitSource, /function\s+announceA11y\s*\(/,
        'announceA11y helper must exist');
    const start = ytkitSource.indexOf('function announceA11y');
    const block = ytkitSource.slice(start, start + 2000);
    assert.match(block, /aria-live['"]?\s*,\s*['"]polite['"]/,
        'announceA11y must use aria-live=polite');
    assert.match(block, /role['"]?\s*,\s*['"]status['"]/,
        'announceA11y must use role=status');
    assert.match(block, /aria-atomic/,
        'announceA11y must use aria-atomic so the full message is announced');
});

test('sponsorBlock skip announces via aria-live and never via a toast', () => {
    // Toasts over the video were removed in an earlier pass as
    // distracting. The aria-live announcement replaces that signal
    // for assistive-tech users only — sighted users see no change.
    // Reads the feature module: ytkit.js carried a second copy of SponsorBlock
    // until v4.72.0 and now carries only a descriptor stub.
    const sponsorBlockSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sponsorblock', 'index.js'), 'utf8');
    const skipStart = sponsorBlockSource.indexOf('_checkSkip()');
    assert.ok(skipStart > -1, '_checkSkip method must exist');
    const block = sponsorBlockSource.slice(skipStart, skipStart + 3000);
    assert.match(block, /announceA11y\(/,
        '_checkSkip must announce skips via announceA11y for SR users');
    // SB skips must NOT call showToast inside _checkSkip — that would
    // regress the v3.20.x decision to remove distracting toasts.
    const showToastCount = (block.match(/showToast\(/g) || []).length;
    assert.equal(showToastCount, 0,
        '_checkSkip must not call showToast — toasts over the video were intentionally removed');
});

test('DeArrow watch-page title replacement announces via aria-live', () => {
    // Only the watch-page primary title gets announced — grid thumbnails
    // would spam the screen reader. Pin both the announcement and the
    // gating condition.
    // Reads the feature module: ytkit.js carried a second copy of DeArrow until
    // v4.72.0 and now carries only a descriptor stub.
    const deArrowSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'dearrow', 'index.js'), 'utf8');
    const deArrowStart = deArrowSource.indexOf('_renderTitle(titleEl, formatted');
    assert.ok(deArrowStart > -1, 'DeArrow primary-title block must exist');
    const block = deArrowSource.slice(deArrowStart, deArrowStart + 4200);
    assert.match(block, /announceA11y\(/,
        'DeArrow watch-page replacement must announce via announceA11y');
    // Cards never announce: _applyCard calls _applyTitle without the flag,
    // and the only announce: true lives in the watch-heading pass, which
    // returns before fetching anywhere but a watch page.
    const watchStart = deArrowSource.indexOf('async _processWatchTitle(');
    assert.ok(watchStart > -1, 'DeArrow watch-heading pass must exist');
    const watchBlock = deArrowSource.slice(watchStart, deArrowSource.indexOf('_syncDocumentTitle() {', watchStart));
    assert.match(watchBlock, /if \(!isWatchPagePath\(\)[^\n]*\) return;/,
        'the watch-heading pass must bail off the watch page');
    assert.match(watchBlock, /announce:\s*true/, 'the watch heading is the one announced title');
    assert.equal(deArrowSource.match(/announce:\s*true/g).length, 1,
        'only the watch heading announces, so grids never spam the screen reader');
});

test('extension manifest CSP scopes connect-src to documented host_permissions', () => {
    // Defense-in-depth: a compromised content-script (or a careless future
    // contributor wiring popup.js to off-self origins) should hit CSP
    // friction rather than exfiltrate freely. The allowlist mirrors the
    // manifest host_permissions for popup-originated fetches.
    const manifestSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8',
    );
    const manifest = JSON.parse(manifestSource);
    const csp = manifest.content_security_policy?.extension_pages || '';

    assert.match(csp, /script-src\s+'self'/,
        'CSP must keep script-src self-only');
    assert.match(csp, /object-src\s+'self'/,
        'CSP must keep object-src self-only');
    assert.match(csp, /connect-src\s+'self'/,
        'CSP must declare a connect-src directive starting with self');
    assert.equal(cspAllowsConnect("connect-src 'self' https://api.openai.com.evil", 'https://api.openai.com'), false,
        'CSP origin checks must be exact tokens, not URL substrings');

    // Required origins that popup.js or the legitimate AI/SponsorBlock /
    // localhost downloader flows may legitimately fetch.
    const requiredOrigins = [
        'https://*.youtube.com',
        'https://*.youtube-nocookie.com',
        'https://youtu.be',
        'https://i.ytimg.com',
        'https://sponsor.ajay.app',
        'https://sponsorblock.kavin.rocks',
        'https://returnyoutubedislikeapi.com',
        'https://www.reddit.com',
        'https://old.reddit.com',
        'https://api.openai.com',
        'https://api.anthropic.com',
        'https://generativelanguage.googleapis.com',
        'https://apiv1.filmot.com',
        'https://*',
        'http://127.0.0.1:9751',
        'http://127.0.0.1:11434',
    ];
    for (const origin of requiredOrigins) {
        assert.ok(
            cspAllowsConnect(csp, origin),
            `connect-src must include ${origin} so the corresponding host_permission stays usable from extension pages`,
        );
    }

    // CSP cannot name a host that the user has not configured yet, so the
    // github-full build uses a scheme-scoped wildcard alongside exact browser
    // host grants. An unscoped wildcard remains forbidden.
    assert.equal(cspDirectiveTokens(csp, 'connect-src').includes('*'), false,
        'connect-src must not contain an unscoped wildcard');
});

test('build-extension emits distinct store-safe, chromium-store, and github-full manifest profiles', () => {
    const builder = require('../build-extension.js');
    const baseManifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8',
    ));

    assert.deepEqual(builder.expandBuildProfileSelection('both'), ['store-safe', 'chromium-store', 'github-full']);
    assert.equal(builder.getArtifactBaseName('store-safe', 'chrome', '4.46.0'),
        'astra-deck-store-safe-chrome-v4.46.0');
    assert.equal(builder.getArtifactBaseName('github-full', 'firefox', '4.46.0'),
        'astra-deck-github-full-firefox-v4.46.0');

    const storeManifest = builder.patchManifestForBuildProfile(
        JSON.parse(JSON.stringify(baseManifest)), 'store-safe');
    const chromiumStoreManifest = builder.patchManifestForBuildProfile(
        JSON.parse(JSON.stringify(baseManifest)), 'chromium-store');
    const fullManifest = builder.patchManifestForBuildProfile(
        JSON.parse(JSON.stringify(baseManifest)), 'github-full');

    assert.equal(chromiumStoreManifest.permissions.includes('downloads'), false,
        'chromium-store manifest must not request downloads');
    assert.equal(chromiumStoreManifest.permissions.includes('cookies'), false,
        'chromium-store manifest must not request cookies without the companion');
    assert.equal(chromiumStoreManifest.permissions.includes('nativeMessaging'), false,
        'chromium-store manifest must not request nativeMessaging without the companion');
    const chromiumStoreResources = [
        ...(chromiumStoreManifest.host_permissions || []),
        ...(chromiumStoreManifest.optional_host_permissions || []),
        ...(chromiumStoreManifest.content_security_policy?.extension_pages || '').split(/\s+/),
        ...chromiumStoreManifest.content_scripts.flatMap((entry) => [
            ...(entry.js || []), ...(entry['x-ytkit-runtime-modules'] || [])
        ]),
        ...chromiumStoreManifest.web_accessible_resources.flatMap((entry) => entry.resources || [])
    ];
    assert.equal(chromiumStoreResources.some((value) => /api\.cobalt\.tools|127\.0\.0\.1|download-ui/i.test(value)), false,
        'chromium-store manifest must omit Cobalt, loopback, and downloader module names');

    const storeHosts = storeManifest.host_permissions || [];
    const storeOptionalHosts = storeManifest.optional_host_permissions || [];
    const fullHosts = fullManifest.host_permissions || [];
    const fullOptionalHosts = fullManifest.optional_host_permissions || [];
    for (const required of [
        'https://*.youtube.com/*',
        'https://*.youtube-nocookie.com/*',
        'https://youtu.be/*'
    ]) {
        assert.ok(storeHosts.includes(required), 'store-safe manifest must include ' + required);
        assert.ok(fullHosts.includes(required), 'github-full manifest must include ' + required);
    }

    for (const optional of [
        'https://sponsor.ajay.app/*',
        'https://i.ytimg.com/*',
        'https://returnyoutubedislikeapi.com/*',
        'https://www.reddit.com/*',
        'https://old.reddit.com/*'
    ]) {
        assert.ok(!storeHosts.includes(optional),
            'store-safe manifest must not install-time grant optional enrichment host ' + optional);
        assert.ok(storeOptionalHosts.includes(optional),
            'store-safe manifest must declare runtime optional host ' + optional);
        assert.ok(fullHosts.includes(optional),
            'github-full manifest keeps optional store-safe enrichment host as required: ' + optional);
    }
    for (const optional of [
        'https://api.openai.com/*',
        'https://api.anthropic.com/*',
        'https://generativelanguage.googleapis.com/*'
    ]) {
        assert.ok(!fullHosts.includes(optional),
            'github-full AI provider access must not be install-time granted: ' + optional);
        assert.ok(fullOptionalHosts.includes(optional),
            'github-full AI provider access must remain runtime-optional: ' + optional);
    }
    assert.ok(!fullHosts.includes('https://apiv1.filmot.com/*'),
        'github-full Filmot access must not be install-time granted');
    assert.ok(fullOptionalHosts.includes('https://apiv1.filmot.com/*'),
        'github-full Filmot access must remain runtime-optional');
    assert.ok(!storeOptionalHosts.includes('https://apiv1.filmot.com/*'),
        'store builds must not declare a Filmot host at all');

    for (const fullOnly of ['http://127.0.0.1:11434/*']) {
        assert.ok(!storeHosts.includes(fullOnly),
            'store-safe manifest must not include github-full host ' + fullOnly);
        assert.ok(fullHosts.includes(fullOnly),
            'github-full manifest must include ' + fullOnly);
    }
    assert.ok(!storeOptionalHosts.includes('https://*/*'),
        'store-safe must not expose the user-selected HTTPS capability');
    assert.ok(!fullHosts.includes('https://*/*'),
        'github-full must never install-time grant all HTTPS hosts');
    assert.ok(fullOptionalHosts.includes('https://*/*'),
        'github-full must declare the exact-origin prompt capability as optional');
    for (const manifestProfile of [storeManifest, chromiumStoreManifest, fullManifest]) {
        const allHosts = [
            ...(manifestProfile.host_permissions || []),
            ...(manifestProfile.optional_host_permissions || [])
        ];
        assert.equal(allHosts.includes('https://api.cobalt.tools/*'), false,
            'no profile may declare Cobalt public service');
    }
    assert.ok(storeHosts.includes('http://127.0.0.1:9751/*'),
        'store-safe manifest must retain the authenticated companion origin');

    const storeCsp = storeManifest.content_security_policy?.extension_pages || '';
    const fullCsp = fullManifest.content_security_policy?.extension_pages || '';
    assert.ok(!cspAllowsConnect(storeCsp, 'https://api.openai.com'),
        'store-safe CSP must exclude OpenAI');
    assert.ok(!cspAllowsConnect(storeCsp, 'https://api.cobalt.tools'),
        'store-safe CSP must exclude Cobalt');
    assert.ok(!cspAllowsConnect(storeCsp, 'https://*'),
        'store-safe CSP must exclude runtime-selected HTTPS origins');
    assert.ok(cspAllowsConnect(storeCsp, 'http://127.0.0.1:9751'),
        'store-safe CSP must retain the authenticated local companion');
    assert.ok(cspAllowsConnect(storeCsp, 'https://i.ytimg.com'),
        'store-safe CSP must keep optional thumbnail host connect-src eligible');
    assert.ok(cspAllowsConnect(storeCsp, 'https://sponsor.ajay.app'),
        'store-safe CSP must keep optional SponsorBlock/DeArrow host connect-src eligible');
    assert.ok(cspAllowsConnect(storeCsp, 'https://sponsorblock.kavin.rocks'),
        'store-safe CSP must keep optional SponsorBlock mirror connect-src eligible');
    assert.ok(cspAllowsConnect(storeCsp, 'https://returnyoutubedislikeapi.com'),
        'store-safe CSP must keep optional RYD host connect-src eligible');
    assert.ok(cspAllowsConnect(storeCsp, 'https://www.reddit.com'),
        'store-safe CSP must keep optional Reddit host connect-src eligible');
    assert.ok(cspAllowsConnect(fullCsp, 'https://api.openai.com'),
        'github-full CSP must include OpenAI');
    assert.ok(cspAllowsConnect(fullCsp, 'https://*'),
        'github-full CSP must admit the exact host selected through optional permissions');
    assert.ok(!cspAllowsConnect(fullCsp, 'https://api.cobalt.tools'),
        'github-full CSP must not name Cobalt public service');
    assert.ok(cspAllowsConnect(fullCsp, 'http://127.0.0.1:9751'),
        'github-full CSP must include local downloader loopback');
});

test('build-extension gates web_accessible_resources policy for every profile', () => {
    const builder = require('../build-extension.js');
    const baseManifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8',
    ));
    // The loader reads the selector packs from one generated bundle.
    const { withSelectorPackBundle } = require('../scripts/generate-runtime-bootstrap.js');
    const runtimeResources = withSelectorPackBundle(builder.getRuntimeModuleResources());
    const matches = [
        'https://www.youtube.com/*',
        'https://youtube.com/*',
        'https://*.youtube-nocookie.com/*',
        'https://youtu.be/*'
    ];
    const expectedChromiumWar = [
        {
            resources: ['icons/32.png', 'assets/cat.gif'],
            matches,
            use_dynamic_url: true
        },
        {
            resources: ['runtime-core-loader.mjs', ...runtimeResources],
            matches,
            use_dynamic_url: true
        }
    ];
    const expectedFirefoxWar = expectedChromiumWar.map(({ use_dynamic_url: _ignored, ...entry }) => entry);
    const inventory = builder.getPageAccessibleResourceInventory();

    assert.deepEqual(inventory.map((entry) => entry.resource), ['icons/32.png', 'assets/cat.gif'],
        'consumer inventory must contain only page-loaded assets');
    assert.ok(inventory.every((entry) => entry.source && entry.anchor && entry.consumer),
        'every page resource must carry a source anchor and named consumer');
    assert.deepEqual(builder.getManifestWebAccessibleResources(), expectedChromiumWar,
        'Chromium build policy must keep assets dynamic and the relative module graph stable');
    assert.deepEqual(builder.getManifestWebAccessibleResources('firefox'), expectedFirefoxWar,
        'Firefox build policy must omit the Chromium-only dynamic URL key');
    assert.deepEqual(baseManifest.web_accessible_resources, expectedChromiumWar,
        'source manifest WAR must match the reviewed build policy exactly');

    for (const profile of ['store-safe', 'chromium-store', 'github-full']) {
        const profileRuntimeResources = withSelectorPackBundle(builder.getRuntimeModuleResources(
            path.join(__dirname, '..'), profile
        ));
        const expectedProfileChromiumWar = profile === 'chromium-store'
            ? builder.getManifestWebAccessibleResources('chromium', path.join(__dirname, '..'), profile)
            : expectedChromiumWar;
        const expectedProfileFirefoxWar = profile === 'chromium-store'
            ? builder.getManifestWebAccessibleResources('firefox', path.join(__dirname, '..'), profile)
            : expectedFirefoxWar;
        const manifest = builder.patchManifestForBuildProfile(
            JSON.parse(JSON.stringify(baseManifest)), profile);
        assert.deepEqual(manifest.web_accessible_resources, expectedProfileChromiumWar,
            `${profile} manifest must keep the exact WAR allowlist`);
        const resources = manifest.web_accessible_resources.flatMap((entry) => entry.resources || []);
        assert.equal(resources.some((resource) => resource.includes('*')), false,
            `${profile} manifest must not expose directory wildcards`);
        assert.equal(resources.some((resource) =>
            (/\.(?:mjs|css|html|map|json)$/i.test(resource) && resource !== 'runtime-core-loader.mjs')
            || (resource.endsWith('.js') && !profileRuntimeResources.includes(resource))
        ), false, `${profile} manifest must not expose unapproved source, style, map, or data files`);

        const firefoxManifest = builder.patchManifestForBuildProfile(
            JSON.parse(JSON.stringify(baseManifest)), profile, 'firefox');
        assert.deepEqual(firefoxManifest.web_accessible_resources, expectedProfileFirefoxWar,
            `${profile} Firefox manifest must keep resources exact without use_dynamic_url`);
    }
});

test('store permission rationale covers live manifest permissions and profile host grants', () => {
    const builder = require('../build-extension.js');
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8',
    ));
    const rationale = fs.readFileSync(
        path.join(__dirname, '..', 'docs', 'store-permission-rationale.md'),
        'utf8',
    );
    const checklist = fs.readFileSync(
        path.join(__dirname, '..', 'docs', 'cws-submission-checklist.md'),
        'utf8',
    );

    assert.ok(checklist.includes('store-permission-rationale.md'),
        'CWS checklist must point reviewers to the copy-paste rationale doc');
    assert.ok(checklist.includes('<!-- BEGIN GENERATED REVIEWER RESOURCE INVENTORY -->'),
        'CWS checklist must carry the staged-manifest resource inventory');
    assert.ok(rationale.includes('## Single-Purpose Statement'),
        'rationale doc must include a single-purpose statement');
    assert.ok(rationale.includes('## Data-Handling Statement'),
        'rationale doc must include a data-handling statement');
    assert.ok(rationale.includes('## Firefox Data Consent'),
        'rationale doc must include Firefox data-consent reviewer copy');
    assert.ok(rationale.includes('<!-- BEGIN GENERATED REVIEWER RESOURCE INVENTORY -->'),
        'store rationale must carry the staged-manifest resource inventory');

    for (const permission of manifest.permissions || []) {
        assert.ok(rationale.includes('`' + permission + '`'),
            'rationale doc must mention manifest permission ' + permission);
    }

    for (const profile of ['store-safe', 'chromium-store', 'github-full']) {
        const hosts = [
            ...builder.getManifestProfileHostPermissions(profile),
            ...builder.getManifestProfileOptionalHostPermissions(profile)
        ];
        for (const host of hosts) {
            assert.ok(rationale.includes('`' + host + '`'),
                'rationale doc must mention ' + profile + ' host permission ' + host);
        }
    }
});

test('SponsorBlock API/database attribution is pinned across product and store surfaces', () => {
    const read = (relPath) => fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
    const requiredDocs = [
        'README.md',
        path.join('docs', 'privacy-policy.md'),
        path.join('docs', 'store-permission-rationale.md'),
        path.join('docs', 'cws-submission-checklist.md')
    ];
    for (const relPath of requiredDocs) {
        const source = read(relPath);
        assert.match(source, /SponsorBlock[\s\S]*CC BY-NC-SA 4\.0/,
            `${relPath} must identify SponsorBlock data and its licence`);
        assert.match(source, /sponsor\.ajay\.app/,
            `${relPath} must name the upstream SponsorBlock data source`);
    }

    const localeRoot = path.join(__dirname, '..', 'extension', '_locales');
    for (const locale of fs.readdirSync(localeRoot)) {
        const messages = JSON.parse(read(path.join('extension', '_locales', locale, 'messages.json')));
        // The in-product credit is the setting copy below. The per-card
        // "SponsorBlock data" badge was retired in v4.99.2.
        assert.equal(messages.sponsorBlockDataAttribution, undefined,
            `${locale} must not ship the retired per-card badge label`);
        assert.match(messages.feature_sponsorBlock_desc?.message || '', /CC BY-NC-SA 4\.0/,
            `${locale} SponsorBlock settings copy must disclose the data licence`);
        assert.match(messages.feature_deArrow_desc?.message || '', /CC BY-NC-SA 4\.0/,
            `${locale} DeArrow settings copy must disclose the data licence`);
    }
});

test('optional host permission helper supports callback and promise APIs', async () => {
    delete require.cache[require.resolve('../extension/core/optional-host-permissions.js')];
    const { createOptionalHostPermissions } = require('../extension/core/optional-host-permissions.js');
    const callbackApi = {
        request(payload, cb) {
            assert.deepEqual(payload, { origins: ['https://i.ytimg.com/*'] });
            cb(true);
        },
        contains(payload, cb) {
            assert.deepEqual(payload, { origins: ['https://i.ytimg.com/*'] });
            cb(false);
        },
        remove(payload, cb) {
            assert.deepEqual(payload, { origins: ['https://i.ytimg.com/*'] });
            cb(true);
        },
        getAll(cb) {
            cb({
                origins: ['https://i.ytimg.com/*', 'https://i.ytimg.com/*', ''],
                permissions: ['storage']
            });
        },
        onAdded: { addListener(listener) { this.listener = listener; } },
        onRemoved: { addListener(listener) { this.listener = listener; } }
    };
    const callbackHelper = createOptionalHostPermissions({
        permissionsApi: callbackApi,
        runtimeApi: {}
    });
    assert.equal(callbackHelper.isSupported(), true);
    assert.equal(await callbackHelper.contains(['https://i.ytimg.com/*']), false);
    assert.deepEqual(await callbackHelper.getAll(), {
        origins: ['https://i.ytimg.com/*'],
        permissions: ['storage']
    });
    assert.equal(await callbackHelper.request(['https://i.ytimg.com/*']), true);
    assert.equal(await callbackHelper.remove(['https://i.ytimg.com/*']), true);
    assert.equal(callbackHelper.onAdded(() => {}), true);
    assert.equal(callbackHelper.onRemoved(() => {}), true);

    const promiseHelper = createOptionalHostPermissions({
        permissionsApi: {
            request(_payload, ...extra) {
                if (extra.length) throw new TypeError('callback overload is unsupported');
                return Promise.resolve(false);
            },
            contains(_payload, ...extra) {
                if (extra.length) throw new TypeError('callback overload is unsupported');
                return Promise.resolve(true);
            },
            remove(_payload, ...extra) {
                if (extra.length) throw new TypeError('callback overload is unsupported');
                return Promise.resolve(true);
            },
            getAll(...args) {
                if (args.length) throw new TypeError('callback overload is unsupported');
                return Promise.resolve({
                    origins: ['https://returnyoutubedislikeapi.com/*'],
                    permissions: []
                });
            }
        },
        runtimeApi: {}
    });
    assert.equal(await promiseHelper.contains(['https://returnyoutubedislikeapi.com/*']), true);
    assert.deepEqual(await promiseHelper.getAll(), {
        origins: ['https://returnyoutubedislikeapi.com/*'],
        permissions: []
    });
    assert.equal(await promiseHelper.request(['https://returnyoutubedislikeapi.com/*']), false);
    assert.equal(await promiseHelper.remove(['https://returnyoutubedislikeapi.com/*']), true);
});

test('privacy policy covers store data categories and Firefox consent packet', () => {
    const read = (relPath) => fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
    const policy = read('docs/privacy-policy.md');
    const readme = read('README.md');
    const checklist = read('docs/cws-submission-checklist.md');
    const architecture = read('docs/architecture.md');
    const {
        getFirefoxDataCollectionPermissionsForProfile
    } = require('../extension/core/data-flow');

    assert.ok(readme.includes('docs/privacy-policy.md'),
        'README must link the stable privacy policy source');
    assert.ok(checklist.includes('docs/privacy-policy.md') || checklist.includes('privacy-policy.md'),
        'store checklist must point at the privacy policy source');
    assert.match(readme, /Firefox 142\+/,
        'README Firefox install/compatibility copy must match the manifest floor');
    assert.match(architecture, /Firefox 142\+/,
        'architecture map must match the manifest Firefox floor');

    for (const phrase of [
        'Chrome Web Store User Data Policy',
        'Limited Use',
        'No telemetry',
        'No advertising',
        'No sale of data',
        'YouTube cookies',
        'Astra Downloader',
        'BYO-key',
        'Retention',
        'Export',
        'Delete'
    ]) {
        assert.ok(policy.includes(phrase), 'privacy policy must mention ' + phrase);
    }

    for (const category of [
        'Authentication information',
        'Web history',
        'User activity',
        'Website content'
    ]) {
        assert.ok(policy.includes(category),
            'privacy policy must include Chrome data category ' + category);
    }

    const firefoxCategories = new Set(
        ['store-safe', 'chromium-store', 'github-full'].flatMap((profile) => {
            const permissions = getFirefoxDataCollectionPermissionsForProfile(profile);
            return [...permissions.required, ...(permissions.optional || [])];
        })
    );
    for (const firefoxCategory of firefoxCategories) {
        assert.ok(policy.includes('`' + firefoxCategory + '`'),
            'privacy policy must include Firefox data category ' + firefoxCategory);
        assert.ok(checklist.includes('`' + firefoxCategory + '`'),
            'store checklist must include Firefox data category ' + firefoxCategory);
    }
});

test('privacy, permission, setup and intake docs match the origin catalogue and defaults', () => {
    const read = (relPath) => fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
    const { ORIGIN_CATALOGUE, isOriginAvailableForProfile } = require('../extension/core/data-flow');
    const defaults = JSON.parse(read('extension/default-settings.json'));
    const policy = read('docs/privacy-policy.md');
    const checklist = read('docs/cws-submission-checklist.md');
    const rationale = read('docs/store-permission-rationale.md');

    // The policy's GitHub-full table may only hold origins no other build can reach.
    const fullOnlyStart = policy.indexOf('GitHub-full builds can additionally contact');
    assert.ok(fullOnlyStart > 0, 'privacy policy must keep a GitHub-full-only table');
    const fullOnlyTable = policy.slice(fullOnlyStart, policy.indexOf('\n## ', fullOnlyStart));
    const everyBuildTable = policy.slice(0, fullOnlyStart);
    for (const entry of ORIGIN_CATALOGUE) {
        if (!entry.origin.startsWith('http') || entry.origin.includes('*')) continue;
        // The companion's origin is a port range, which URL() rejects.
        const host = entry.origin.replace(/^https?:\/\//, '');
        const inFullOnly = fullOnlyTable.includes(host);
        if (isOriginAvailableForProfile(entry, 'store-safe')) {
            assert.equal(inFullOnly, false, `${host} reaches store-safe builds, so it can't sit in the GitHub-full-only table`);
        }
        if (entry.hostGrant === 'required' && isOriginAvailableForProfile(entry, 'chromium-store')) {
            assert.ok(everyBuildTable.includes(host), `privacy policy must list ${host}, which every build contacts without a prompt`);
        }
    }
    const repairRow = policy.split('\n').find((line) => line.includes('raw.githubusercontent.com'));
    assert.ok(repairRow, 'privacy policy must disclose the GitHub raw repair checks');
    assert.match(repairRow, /six hours/, 'the repair row must state the automatic six-hour check');
    assert.match(repairRow, /selector refresh/, 'the repair row must state the manual selector refresh');
    assert.equal(defaults.featureDisableFeed, true);
    assert.match(repairRow, /\(it's on by default\)/, 'Known-Breakage Notices is on by default, so the row must say so');
    // selectorAutoRefresh fetches the packs on a daily schedule, so "manual only" is false for anyone who turns it on.
    assert.equal(defaults.selectorAutoRefresh, false);
    assert.match(read('extension/ytkit.js'), /const SELECTOR_AUTO_REFRESH_INTERVAL_MS = 24 \* 60 \* 60 \* 1000;/,
        'the docs say "about once a day"; change them with the interval');
    for (const [label, text] of [
        ['privacy policy', repairRow],
        ['submission checklist', checklist.split('\n').find((line) => line.startsWith('| `host_permissions: raw.githubusercontent.com`'))],
        ['origin catalogue', ORIGIN_CATALOGUE.find((entry) => entry.origin === 'https://raw.githubusercontent.com').purpose]
    ]) {
        assert.doesNotMatch(text, /only when (you run|the user runs) a selector refresh/, `${label}: the selector packs also refresh on a schedule`);
        assert.match(text, /about once a day/, `${label} must disclose the daily selector auto-refresh`);
        assert.match(text, /off by default/, `${label} must say selector auto-refresh is off by default`);
    }
    assert.match(policy, /`chromium-store` build has no loopback access/);

    for (const key of ['sponsorBlock', 'deArrow']) {
        assert.equal(defaults[key], true, `${key} is a default-on API feature`);
    }
    const sponsorRow = policy.split('\n').find((line) => line.startsWith('| SponsorBlock / DeArrow'));
    assert.match(sponsorRow, /Both are on by default/, 'the policy must not imply SponsorBlock and DeArrow are opt-in');
    // The mirror (sponsorblock.kavin.rocks) has its own grant, so naming one host undersells it.
    assert.match(sponsorRow, /grant access to the SponsorBlock host/);

    // The companion row belongs to its own table, introduced by the profiles that carry it.
    const flatPolicy = policy.replace(/\s+/g, ' ');
    assert.match(flatPolicy, /The `store-safe` and `github-full` builds can also reach the local Astra Downloader companion\. The `chromium-store` build has no loopback access/);
    const companionTableStart = policy.indexOf('can also reach the local Astra');
    const companionRowAt = policy.indexOf('| Astra Downloader (`127.0.0.1:9751-9851`)');
    assert.ok(companionTableStart > 0 && companionRowAt > companionTableStart && companionRowAt < fullOnlyStart,
        'the companion row must sit in the store-safe/github-full table, before the GitHub-full-only one');

    const companion = ORIGIN_CATALOGUE.find((entry) => entry.purpose.startsWith('Astra Downloader'));
    assert.ok(isOriginAvailableForProfile(companion, 'store-safe'));
    assert.equal(isOriginAvailableForProfile(companion, 'chromium-store'), false);
    const loopbackRow = checklist.split('\n').find((line) => line.includes('127.0.0.1:9751-9851'));
    assert.doesNotMatch(loopbackRow, /GitHub-full only/i, 'the companion ships in store-safe too');
    assert.match(loopbackRow, /chromium-store/);
    assert.match(checklist, /`host_permissions: raw\.githubusercontent\.com`/,
        'the checklist must justify the GitHub raw host grant');
    assert.doesNotMatch(rationale, /companion is available in both profiles/,
        'there are three profiles; the rationale must say which two carry the companion');

    const contributing = read('CONTRIBUTING.md');
    const install = read('INSTALL.md');
    assert.match(contributing, /Allow User Scripts/);
    assert.match(install, /Allow User Scripts/, 'INSTALL.md must state the Chrome 138+ userscript permission step');

    const featureTpl = read('.github/ISSUE_TEMPLATE/feature_request.md');
    assert.doesNotMatch(featureTpl, /Default-off/i, 'SponsorBlock and DeArrow are API features that default on');
    const companionLine = featureTpl.split('\n').find((line) => line.includes('**local-companion**'));
    assert.doesNotMatch(companionLine, /GitHub-Full only/i);
    assert.doesNotMatch(featureTpl, /§ Phase 1/, 'ROADMAP.md has no Phase 1 competitor table');

    const prTpl = read('.github/pull_request_template.md');
    assert.doesNotMatch(prTpl, /\b(Fixes|Closes|Resolves) #\d/,
        'issues close on reporter confirmation, so the template must not suggest closing keywords');
    assert.match(prTpl, /Refs #\d/);

    const blocked = read('Roadmap_Blocked.md');
    assert.doesNotMatch(blocked, /Cannot verify without a running browser/,
        'scripts/smoke-chromium-optional-hosts.js loads the extension in headless Chromium');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'scripts', 'smoke-chromium-optional-hosts.js')));
    const sidepanel = read('extension/sidepanel.js');
    assert.match(sidepanel, /async function requestOptionalHostsForToggle/);
    assert.doesNotMatch(blocked, /Side-panel toggles bypass optional-host permission/,
        'the side panel already gates API toggles on the host grant');
});

// ── v3.23.0 N3: Reaction Spammer default-OFF + cooldown floor ──
test('reactionSpammer defaults to false in both ytkit.js source and the generated catalog', () => {
    // Brand-new feature; opt-in only. YouTube's automated-behavior heuristics
    // could rate-limit or flag accounts on rapid emoji reactions, so the
    // default must NOT enrol every user without consent.
    const defaultSettings = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'default-settings.json'),
        'utf8',
    ));
    assert.equal(defaultSettings.reactionSpammer, false,
        'default-settings.json must default reactionSpammer to false');
    assert.equal(defaultSettings._reactionSpammerAck, false,
        'default-settings.json must default _reactionSpammerAck to false');

    // Pin the source-side default too, so the generator can never produce
    // true again. A regex slice is sufficient — we're locking the literal.
    assert.match(
        ytkitSource,
        /reactionSpammer:\s*false,/,
        'ytkit.js defaults must declare reactionSpammer: false',
    );
});

test('SETTINGS_VERSION is 12 and migrations preserve safe AI and Cobalt defaults', () => {
    assert.match(
        ytkitSource,
        /SETTINGS_VERSION:\s*12,/,
        'ytkit.js settingsManager must declare SETTINGS_VERSION: 12',
    );
    // The v7 migration must reset reactionSpammer to false and reset the
    // ack flag so the warning toast re-fires on the next opt-in.
    const migrationStart = ytkitSource.indexOf('7: (s) =>');
    assert.ok(migrationStart > -1, 'migration 7 must exist');
    const migrationBlock = ytkitSource.slice(migrationStart, migrationStart + 1500);
    assert.match(migrationBlock, /s\.reactionSpammer\s*=\s*false/,
        'migration 7 must explicitly reset reactionSpammer to false');
    assert.match(migrationBlock, /s\._reactionSpammerAck\s*=\s*false/,
        'migration 7 must reset _reactionSpammerAck to false');

    const aiMigrationStart = ytkitSource.indexOf('9: (s) =>');
    assert.ok(aiMigrationStart > -1, 'migration 9 must exist');
    const aiMigrationBlock = ytkitSource.slice(aiMigrationStart, aiMigrationStart + 900);
    assert.match(aiMigrationBlock, /s\.hideAiSummary\s*===\s*false/,
        'migration 9 must detect the explicit legacy AI opt-out');
    assert.match(aiMigrationBlock, /s\.hideAskAi\s*===\s*undefined/,
        'migration 9 must seed Ask AI only when it was not already chosen');
    assert.match(aiMigrationBlock, /s\.hideGeminiButtons\s*=\s*false/,
        'migration 9 must preserve the legacy opt-out for Gemini controls');
    assert.match(aiMigrationBlock, /s\.hideAiContextPanels\s*=\s*false/,
        'migration 9 must preserve the legacy opt-out for context panels');

    const cobaltMigrationStart = ytkitSource.indexOf('10: (s) =>');
    assert.ok(cobaltMigrationStart > -1, 'migration 10 must exist');
    const cobaltMigrationBlock = ytkitSource.slice(cobaltMigrationStart, cobaltMigrationStart + 1800);
    assert.match(cobaltMigrationBlock, /describeCobaltInstanceUrl/,
        'migration 10 must validate a retained self-hosted endpoint');
    assert.match(cobaltMigrationBlock, /s\.downloadCobaltInstance\s*=\s*''/,
        'migration 10 must clear an invalid or public endpoint');
    assert.match(cobaltMigrationBlock, /s\.downloadCobaltFallback\s*=\s*false/,
        'migration 10 must disable fallback when no valid self-hosted endpoint remains');

    // v4.90.0: `fullTitles` only ever matched renderers YouTube has retired,
    // so migration 11 turns the now-working feature on for existing profiles.
    const fullTitlesMigrationStart = ytkitSource.indexOf('11: (s) =>');
    assert.ok(fullTitlesMigrationStart > -1, 'migration 11 must exist');
    const fullTitlesBlock = ytkitSource.slice(fullTitlesMigrationStart, fullTitlesMigrationStart + 1200);
    assert.match(fullTitlesBlock, /s\.fullTitles\s*=\s*true/,
        'migration 11 must enable fullTitles on existing profiles');
});

test('reaction spammer panel interval is clamped to a 500 ms minimum floor', () => {
    // Rapid reactions risk YouTube account flagging; the 50 ms floor that
    // shipped in v3.22.0 was too aggressive. Pin the floor at 500 ms.
    // v4.47.0 EI-NEW3: the property name changed from `_INTERVAL_MIN_MS`
    // to `_INTERVAL_MIN_MS_FLOOR` (the runtime min is now read via a
    // settings-aware getter). The 500ms safety floor is preserved.
    assert.match(
        ytkitSource,
        /_INTERVAL_MIN_MS_FLOOR:\s*500,/,
        'ytkit.js reaction-spammer feature must declare _INTERVAL_MIN_MS_FLOOR: 500',
    );
    // The userscript companion clamps the same floor — pin its constant too.
    const userscriptSource = fs.readFileSync(
        path.join(__dirname, '..', 'YT_Reaction_Spammer.user.js'),
        'utf8',
    );
    assert.match(
        userscriptSource,
        /const\s+MIN_INTERVAL_MS\s*=\s*500;/,
        'YT_Reaction_Spammer.user.js must declare MIN_INTERVAL_MS = 500',
    );
});

test('reaction spammer panel surfaces a one-shot rate-limit warning toast on first open', () => {
    // First-time launcher click warns the user about YouTube's heuristics;
    // _reactionSpammerAck is persisted so the toast doesn't re-fire forever.
    const toastStart = ytkitSource.indexOf('_maybeShowFirstUseWarning');
    assert.ok(toastStart > -1, 'reaction spammer must expose _maybeShowFirstUseWarning');
    const block = ytkitSource.slice(toastStart, toastStart + 1500);
    assert.match(block, /_reactionSpammerAck/,
        'first-use warning must read appState.settings._reactionSpammerAck');
    assert.match(block, /showToast\(/,
        'first-use warning must call showToast');
    assert.match(block, /rate-limit|rate\s*limit/i,
        'first-use warning message must mention rate-limiting');
});

// ── v3.25.0 P1: Predicate sandbox safety invariants ──
// What the sandbox does (only ctx's own fields, the ReDoS guard, the error
// shape, the 5 ms budget and the 10-error circuit) is tested by running it, in
// tests/core-foundation.test.js. eval and new Function are gated repo-wide by
// scripts/check-no-eval.js, and `with` by ESLint's no-with.
test('ytkit.js consumes the PredicateSandbox factory and wires DebugManager telemetry', () => {
    // After the extraction, ytkit.js no longer holds
    // the PredicateSandbox implementation — it constructs a sandbox via
    // the core factory and forwards budget/circuit telemetry through
    // DebugManager.log. A legacy fallback shape is retained so a missing
    // core module surfaces as a permanently-failing compile() rather
    // than crashing featureSet boot.
    assert.match(
        ytkitSource,
        /globalThis\.YTKitCore\.createPredicateSandbox\(\{[\s\S]*?debugLog:[\s\S]*?DebugManager\.log/,
        'ytkit.js must construct PredicateSandbox via createPredicateSandbox with a DebugManager-backed debugLog'
    );
    assert.match(
        ytkitSource,
        /PredicateSandbox core module not loaded/,
        'ytkit.js must keep the defensive fallback error string so featureSet boots when core/predicate-sandbox.js is missing'
    );
    // Manifest load-order: predicate-sandbox.js must load BEFORE ytkit.js
    // in every content_scripts entry that includes ytkit.js.
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    for (const entry of manifest.content_scripts || []) {
        if (!Array.isArray(entry.js)) continue;
        if (!entry.js.includes('ytkit.js')) continue;
        const sandboxIdx = entry.js.indexOf('core/predicate-sandbox.js');
        const ytkitIdx = entry.js.indexOf('ytkit.js');
        assert.ok(
            sandboxIdx > -1 && sandboxIdx < ytkitIdx,
            'core/predicate-sandbox.js must precede ytkit.js in every content_scripts entry'
        );
    }
});

test('videoHider integrates predicate evaluator between metadata and duration checks', () => {
    const idx = videoHiderSource.indexOf('_getPredicateEvaluator()');
    assert.ok(idx > -1, 'videoHider must call _getPredicateEvaluator');
    const ctxIdx = videoHiderSource.indexOf('_buildPredicateCtx(');
    assert.ok(ctxIdx > -1, 'videoHider must build a ctx surface for the predicate');
    // The ctx must be frozen at the call site per the investigation doc.
    // v4.47.0 NF16: predicate-ctx gained _extractSubsCount + _readRydLikes
    // helpers between the call site and the declaration, so the slice
    // window needs to be larger to span both helpers AND the declaration
    // body that contains Object.freeze(ctx).
    const buildSig = videoHiderSource.indexOf('_buildPredicateCtx(element, videoId, channelInfo)');
    assert.ok(buildSig > -1, '_buildPredicateCtx must accept (element, videoId, channelInfo)');
    const buildBlock = videoHiderSource.slice(buildSig, buildSig + 8000);
    assert.match(buildBlock, /Object\.freeze\(ctx\)/,
        '_buildPredicateCtx must return a frozen ctx object');
});

// ── v3.25.0 P1: Comment filter manager invariants ──
test('commentFilterManager rejects ReDoS regex inputs at compile time', () => {
    // Was pinned to the local `(adjacent || groupInner)` heuristics, the
    // same weaker copy videoHider carried. Both call sites share the guard
    // in core/predicate-sandbox.js now.
    const start = ytkitSource.indexOf("id: 'commentFilterManager'");
    assert.ok(start > -1, 'commentFilterManager feature must exist');
    const block = ytkitSource.slice(start, start + 8000);
    assert.match(block, /Regex rejected: unsafe quantifiers \(ReDoS risk\)/,
        'commentFilterManager must log the ReDoS rejection reason');
    assert.ok(block.includes('globalThis.YTKitCore?.hasUnsafeRegexQuantifiers'),
        'commentFilterManager must use the shared guard, not a local subset');
    assert.ok(block.includes("if (typeof unsafeRegex !== 'function' || unsafeRegex(pat)) {"),
        'commentFilterManager must fail closed when the shared guard is unavailable');
});

test('commentFilterManager strips stateful regex flags from cached rules', () => {
    const objectLiteral = findBalancedObjectLiteral(
        ytkitSource,
        "\n        {\n            id: 'commentFilterManager'"
    );
    assert.ok(objectLiteral, 'commentFilterManager object must be extractable');
    assert.match(objectLiteral, /m\[2\]\.replace\(\/\[gy\]\/g, ''\)/,
        'commentFilterManager must strip global/sticky flags at compile time'
    );

    // The compiler fails closed without the shared guard, which is the
    // point of the fix, so the harness has to load what the runtime loads.
    // _compileRules runs lazily inside _shouldHideThread, so the guard has
    // to stay in place until the last assertion, not just the construction.
    const previousCore = globalThis.YTKitCore;
    delete globalThis.YTKitCore;
    try {
        // The guard lives in its own module so the userscript bundle can ship
        // it too; predicate-sandbox.js is intentional-extension-only.
        Function(fs.readFileSync(
            path.join(__dirname, '..', 'extension', 'core', 'regex-safety.js'), 'utf8'
        )).call(globalThis);
        assert.equal(typeof globalThis.YTKitCore?.hasUnsafeRegexQuantifiers, 'function',
            'the shared guard must be loadable, or this test proves nothing');
        const manager = Function(
            'appState', 'DebugManager', 'PageTypes', 't',
            '"use strict"; return (' + objectLiteral + ');'
        )({ settings: { commentFilterRules: '/spam/gi' } }, { log() {} }, { WATCH: 'watch' },
            (_key, fallback) => fallback);
        const body = { textContent: 'spam' };
        const author = { textContent: 'creator' };
        const thread = {
            querySelector(selector) {
                if (selector.includes('#content-text')) return body;
                if (selector.includes('#author-text')) return author;
                return null;
            }
        };
        assert.equal(manager._shouldHideThread(thread), true);
        assert.equal(manager._shouldHideThread(thread), true,
            'cached regex rules must match consistently on the next thread');
    } finally {
        if (previousCore === undefined) delete globalThis.YTKitCore;
        else globalThis.YTKitCore = previousCore;
    }
});

test('commentFilterManager processes mutation addedNodes only, never full-document scans on tick', () => {
    const block = findBalancedObjectLiteral(
        ytkitSource,
        "\n        {\n            id: 'commentFilterManager'"
    );
    assert.ok(block, 'commentFilterManager object must be extractable');
    // The rule must be SCOPED: only scoped rules receive the added elements.
    // Registering it broad passes rule(document.body), which this callback
    // cannot consume — that shipped as a throw on every mutation batch.
    assert.match(block, /addScopedMutationRule\(this\.id/,
        'commentFilterManager must register a scoped mutation rule');
    assert.doesNotMatch(block, /addMutationRule\(this\.id/,
        'commentFilterManager must not register a broad mutation rule');
    const mutBlock = block.slice(block.indexOf('addScopedMutationRule'), block.indexOf('addNavigateRule'));
    assert.ok(!/document\.querySelectorAll/.test(mutBlock),
        'commentFilterManager mutation rule must not call document.querySelectorAll on every tick');
    assert.match(mutBlock, /addedElements/,
        'commentFilterManager mutation rule must process the dispatcher-supplied added elements');
    assert.match(block, /removeScopedMutationRule\(this\.id\)/,
        'destroy() must remove the scoped rule it registered');
});

test('commentFilterManager destroy() restores hidden threads and clears compiled rule cache', () => {
    const block = findBalancedObjectLiteral(
        ytkitSource,
        "\n        {\n            id: 'commentFilterManager'"
    );
    assert.ok(block, 'commentFilterManager object must be extractable');
    const destroyIdx = block.indexOf('destroy()');
    assert.ok(destroyIdx > -1, 'commentFilterManager must define destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 2000);
    assert.match(destroyBlock, /data-ytkit-comment-filter-hidden="1"/,
        'destroy() must unhide previously hidden threads');
    assert.match(destroyBlock, /this\._compiledRules\s*=\s*null/,
        'destroy() must clear the compiled rules cache');
});

// ── v3.25.0 P1: Bulk card actions invariants ──
test('bulkCardActions delegates hide/allow to videoHider rather than duplicating storage', () => {
    const start = ytkitSource.indexOf("id: 'bulkCardActions'");
    assert.ok(start > -1, 'bulkCardActions feature must exist');
    const block = ytkitSource.slice(start, start + 16000);
    assert.match(block, /getFeatureById\('hideVideosFromHome'\)/,
        'bulkCardActions must reuse the videoHider feature for storage');
    assert.match(block, /vh\?\._addHiddenVideos/,
        'bulkCardActions must defer to videoHider._addHiddenVideos');
    assert.match(block, /vh\?\._addAllowedVideos/,
        'bulkCardActions must defer to videoHider._addAllowedVideos');
});

test('bulkCardActions destroy() removes its toggle button, action bar, and document click listener', () => {
    const start = ytkitSource.indexOf("id: 'bulkCardActions'");
    const block = ytkitSource.slice(start, start + 28000);
    const destroyIdx = block.indexOf('destroy()');
    assert.ok(destroyIdx > -1, 'bulkCardActions must define destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    assert.match(destroyBlock, /removeEventListener\('click'/,
        'destroy() must remove the document click listener');
    assert.match(destroyBlock, /_toggleBtn\?\.remove\(\)/,
        'destroy() must remove the toggle button');
    assert.match(destroyBlock, /_actionBar\?\.remove\(\)/,
        'destroy() must remove the action bar');
});

test('settings overlay rendered smoke exists, is wired, and fails on the audited defect classes', () => {
    const smokePath = path.join(__dirname, '..', 'scripts', 'smoke-settings-overlay.js');
    assert.ok(fs.existsSync(smokePath), 'scripts/smoke-settings-overlay.js must exist');
    const smokeSrc = fs.readFileSync(smokePath, 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(pkg.scripts['smoke:settings-overlay'] || '', /scripts\/smoke-settings-overlay\.js/,
        'the rendered smoke must be wired as npm run smoke:settings-overlay');

    // Captured states: desktop + narrow, dark/light/RTL.
    for (const stateName of ['desktop-dark', 'desktop-light', 'desktop-rtl', 'mobile-dark']) {
        assert.ok(smokeSrc.includes(`'${stateName}'`), `smoke must capture the ${stateName} state`);
    }
    // Headless only — never a foreground window on the maintainer desktop.
    assert.match(smokeSrc, /--headless=new/, 'smoke must run the browser headless');
    // The four audited failure classes.
    assert.match(smokeSrc, /blank\/collapsed render/, 'smoke must fail on blank renders');
    assert.match(smokeSrc, /horizontal overflow/, 'smoke must fail on overflow');
    assert.match(smokeSrc, /no visible close target/, 'smoke must fail on a missing close target');
    assert.match(smokeSrc, /primary control contrast/, 'smoke must fail on unreadable primary controls');
    // It must exercise the REAL open path, not a bespoke panel build.
    assert.match(smokeSrc, /YTKIT_OPEN_PANEL/, 'smoke must open the overlay through the real message path');
    // The overlay root verified by the rendered smoke must stay in the
    // selector pack's stable set.
    const packSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'selector-packs', 'settingsOverlay.js'), 'utf8');
    assert.match(packSrc, /#ytkit-settings-panel/,
        'settingsOverlay selector pack must include the rendered overlay root');
});

test('bulkCardActions scrub sessions are bounded, paced, logged locally, and undoable', () => {
    const start = ytkitSource.indexOf("id: 'bulkCardActions'");
    const block = ytkitSource.slice(start, start + 28000);

    // Bounded: a session never fires more native clicks than the cap.
    assert.match(block, /_SCRUB_CAP: 25/, 'scrub sessions must be capped per run');
    assert.match(block, /\.slice\(0, this\._SCRUB_CAP\)/, 'the selection must be truncated to the cap');
    // Paced: sequential clicks with a delay, not a burst.
    assert.match(block, /await new Promise\(resolve => setTimeout\(resolve, 400\)\)/,
        'native feedback clicks must be paced');
    // Concurrent-session guard.
    assert.match(block, /if \(this\._scrubRunning\)/, 'a second session must not start mid-run');
    // Both native actions are supported, through the shared card-menu lookup
    // (tests/features/locale-independent-matchers.test.js drives it).
    assert.match(block, /CardMenus\.choose\(card, kind === 'dont-recommend' \? 'dontRecommend' : 'notInterested'/,
        "Not interested and Don't recommend channel must both be native targets");
    // Local-only capped log + export.
    assert.match(block, /_SCRUB_LOG_KEY: 'ytkit-scrub-sessions'/, 'scrub log must have a stable storage key');
    assert.match(block, /while \(log\.length > this\._SCRUB_LOG_MAX\) log\.shift\(\)/,
        'the session log must be capped');
    assert.match(block, /handleFileExport\(/, 'summary export must use the local file-download path');
    // Recoverable: undo removes the local hides.
    assert.match(block, /_removeHiddenVideos\?\.\(hiddenIds\)/, 'undo must remove the local hides');
    assert.match(block, /native feedback stays applied/, 'undo copy must be honest that native feedback is not reverted');
    assert.match(block, /_lifecycleToken: 0/, 'scrub sessions must track feature generations across teardown');
    assert.match(block, /if \(this\._lifecycleToken !== sessionToken\) break;/,
        'a scrub must stop after the feature is destroyed or reinitialized');
    assert.match(block, /videoIds: \[\],\s*partial: true/,
        'a destroyed scrub must retain a partial session record instead of falling through');
    assert.match(block, /this\._selected\?\.delete\(id\)/,
        'scrub finalization must tolerate selection teardown');
    assert.match(block, /ytd-rich-item-renderer\.ytkit-video-hidden/,
        'bulkCardActions must own a fallback hidden-card rule when Video Hider is disabled');

    const hideStart = block.indexOf('_bulkHide() {');
    assert.ok(hideStart > -1, '_bulkHide must exist');
    const hideBlock = block.slice(hideStart, hideStart + 900);
    assert.doesNotMatch(hideBlock, /if \(!vh\?\._addHiddenVideos\) return/,
        'bulk Hide must still hide cards when Video Hider storage is unavailable');
    assert.match(hideBlock, /card\.classList\.add\('ytkit-video-hidden'\)/,
        'bulk Hide must apply its own visible fallback state');
});

// ── v3.25.0 P1: Feed Triage profile invariants ──
test('feedTriageProfile backs up prior values before applying the recipe', () => {
    const start = ytkitSource.indexOf("id: 'feedTriageProfile'");
    assert.ok(start > -1, 'feedTriageProfile feature must exist');
    const block = ytkitSource.slice(start, start + 6000);
    assert.match(block, /_RECIPE:\s*\{/,
        'feedTriageProfile must declare a recipe object');
    assert.match(block, /_BACKUP_KEY:\s*'ytkit-feed-triage-backup'/,
        'feedTriageProfile must persist a backup under a stable storage key');
    // The snapshot itself now lives in the shared buildPresetRecipeUpdate
    // helper, which derives a new settings object rather than mutating
    // appState in place; the feature must still take and persist it.
    assert.match(block, /const \{ backup, next \} = buildPresetRecipeUpdate\(this\._RECIPE, this\.id\)/,
        'feedTriageProfile must snapshot current settings through the shared helper');
    assert.match(block, /this\._writeBackup\(backup\)/,
        'feedTriageProfile must persist the snapshot before applying the recipe');
    // A key another active preset already owns keeps that preset's baseline
    // (tests/preset-layers.test.js); every other key snapshots its current value.
    assert.match(ytkitSource, /function buildPresetRecipeUpdate\(recipe, presetId\) \{[\s\S]*?backup\[key\] = owner \? owner\.backup\[key\] : appState\.settings\[key\];/,
        'the shared helper must snapshot the current value of every recipe key');
});

test('feedTriageProfile destroy() restores prior values from the backup snapshot', () => {
    const start = ytkitSource.indexOf("id: 'feedTriageProfile'");
    const block = ytkitSource.slice(start, start + 6000);
    const destroyIdx = block.indexOf('destroy()');
    assert.ok(destroyIdx > -1, 'feedTriageProfile must define destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 800);
    assert.match(destroyBlock, /this\._restore\(\)/,
        'destroy() must call _restore() when a backup is present');
});

// ── v3.26.0 P1: Player control superset invariants ──
test('videoScreenshot honors the format setting (PNG/JPEG/WebP)', () => {
    // _getScreenshotFormat reads the user's downloadScreenshotFormat setting and
    // returns { mime, ext }. _capture passes mime through _blobFromCanvas.
    const start = ytkitSource.indexOf('_getScreenshotFormat()');
    assert.ok(start > -1, 'videoScreenshot must declare _getScreenshotFormat()');
    const block = ytkitSource.slice(start, start + 1200);
    assert.match(block, /'image\/jpeg'/,
        '_getScreenshotFormat must recognize JPEG');
    assert.match(block, /'image\/webp'/,
        '_getScreenshotFormat must recognize WebP');
    assert.match(block, /downloadScreenshotFormat/,
        '_getScreenshotFormat must read appState.settings.downloadScreenshotFormat');

    // _capture must thread the mime through _blobFromCanvas + clipboard helper.
    const capIdx = ytkitSource.indexOf('async _capture()');
    const capBlock = ytkitSource.slice(capIdx, capIdx + 2500);
    assert.match(capBlock, /_blobFromCanvas\(canvas,\s*mime\)/,
        '_capture must pass the chosen mime into _blobFromCanvas');
    assert.match(capBlock, /_copyBlobToClipboard\(blob,\s*mime\)/,
        '_capture must pass mime into _copyBlobToClipboard');
});

test('videoScreenshot bakes captions into the canvas when downloadSubtitlesWithScreenshot is on', () => {
    const captionsIdx = ytkitSource.indexOf('_drawCaptionsOntoCanvas(');
    assert.ok(captionsIdx > -1, 'videoScreenshot must declare _drawCaptionsOntoCanvas()');
    const block = ytkitSource.slice(captionsIdx, captionsIdx + 2000);
    assert.match(block, /\.ytp-caption-segment/,
        '_drawCaptionsOntoCanvas must read from .ytp-caption-segment');
    // _capture gate
    const gateIdx = ytkitSource.indexOf('_shouldIncludeSubtitles()');
    assert.ok(gateIdx > -1, 'videoScreenshot must declare _shouldIncludeSubtitles()');
});

test('SPEED_OPTIONS expanded to extreme range with at least 18 entries', () => {
    const m = ytkitSource.match(/const SPEED_OPTIONS = \[([^\]]+)\]/);
    assert.ok(m, 'SPEED_OPTIONS must be declared');
    const entries = m[1].split(',').map(s => parseFloat(s.trim())).filter(Number.isFinite);
    assert.ok(entries.length >= 18, `SPEED_OPTIONS must have >= 18 entries, got ${entries.length}`);
    assert.ok(entries.includes(0.25), 'SPEED_OPTIONS must include 0.25x');
    assert.ok(entries.includes(1), 'SPEED_OPTIONS must include 1x');
    assert.ok(entries.some(v => v >= 10), 'SPEED_OPTIONS must include 10x+');
});

test('volumeWheelMode uses passive:false wheel listener with preventDefault and shows visible HUD', () => {
    const start = ytkitSource.indexOf("id: 'volumeWheelMode'");
    assert.ok(start > -1, 'volumeWheelMode feature must exist');
    const block = ytkitSource.slice(start, start + 8000);
    assert.match(block, /addEventListener\('wheel',\s*this\._wheelHandler,\s*\{\s*passive:\s*false\s*\}\)/,
        'volumeWheelMode must register the wheel listener with passive:false (preventDefault required)');
    assert.match(block, /e\.preventDefault\(\)/,
        'volumeWheelMode wheel handler must call preventDefault');
    assert.match(block, /class="ytkit-volume-hint"|className = 'ytkit-volume-hint'/,
        'volumeWheelMode must surface a visible "Scroll to change volume" hint');
});

test('volumeWheelMode destroy() removes the wheel listener, HUD, hint, and style tag', () => {
    const start = ytkitSource.indexOf("id: 'volumeWheelMode'");
    const block = ytkitSource.slice(start, start + 9500);
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    assert.match(destroyBlock, /removeEventListener\('wheel'/,
        'destroy() must remove the wheel listener');
    assert.match(destroyBlock, /_hudEl\?\.remove\(\)/,
        'destroy() must remove the HUD element');
    assert.match(destroyBlock, /_styleElement\?\.remove\(\)/,
        'destroy() must remove the injected style tag');
});

test('initialPlayerState features respect visibility state and "inherit" mode', () => {
    const fgStart = ytkitSource.indexOf("id: 'initialPlayerStateForeground'");
    const bgStart = ytkitSource.indexOf("id: 'initialPlayerStateBackground'");
    assert.ok(fgStart > -1, 'initialPlayerStateForeground must exist');
    assert.ok(bgStart > -1, 'initialPlayerStateBackground must exist');
    const fg = ytkitSource.slice(fgStart, fgStart + 3000);
    const bg = ytkitSource.slice(bgStart, bgStart + 3000);
    assert.match(fg, /document\.visibilityState !== 'visible'/,
        'foreground variant must short-circuit when tab is hidden');
    assert.match(bg, /document\.visibilityState === 'visible'/,
        'background variant must short-circuit when tab is visible');
    assert.match(fg, /=== 'inherit'/, 'foreground variant must respect inherit mode');
    assert.match(bg, /=== 'inherit'/, 'background variant must respect inherit mode');
});

test('perChannelIntroOutro stores offsets keyed by channel ID and skips bidirectionally', () => {
    const start = ytkitSource.indexOf("id: 'perChannelIntroOutro'");
    assert.ok(start > -1, 'perChannelIntroOutro feature must exist');
    const block = ytkitSource.slice(start, start + 8000);
    assert.match(block, /_STORAGE_KEY: 'perChannelIntroOutroData'/,
        'must persist to perChannelIntroOutroData');
    assert.match(block, /introSec/,
        'must support intro offset');
    assert.match(block, /outroSec/,
        'must support outro offset');
    assert.match(block, /timeupdate/,
        'must hook video timeupdate');
    assert.match(block, /this\._video\.currentTime\s*=\s*offsets\.intro/,
        'must fast-forward past the intro window');
});

test('disableLoudnessNormalization asks the MAIN world to turn Stable Volume off', () => {
    const start = ytkitSource.indexOf("id: 'disableLoudnessNormalization'");
    assert.ok(start > -1, 'disableLoudnessNormalization must exist');
    const block = ytkitSource.slice(start, start + 5600);
    assert.match(block, /publishBridgeAttribute\('data-ytkit-stable-volume', 'off'\)/,
        'the switch must go through the sealed bridge');
    assert.match(block, /if \(this\._video !== video\)/,
        'the volume clamp must rebind when YouTube swaps the <video> element');
    // Anchor on the method definition, not the bare token — prose in the
    // feature's own comments mentions it too.
    const destroyIdx = block.search(/\n\s+destroy\(\) \{/);
    assert.ok(destroyIdx > -1, 'destroy() must be defined inside the pinned window');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1000);
    assert.match(destroyBlock, /clearBridgeAttribute\('data-ytkit-stable-volume'\)/,
        'destroy() must give Stable Volume back');
    assert.doesNotMatch(block.slice(0, destroyIdx), /pages: \[/,
        'leaving a watch page must not count as turning the feature off');
});

// ── v3.27.0 P1: Downloads & local media library invariants ──
test('downloadStreamLinksPanel reads ytInitialPlayerResponse and supports adaptive + combined formats', () => {
    const start = downloadUiSource.indexOf("id: 'downloadStreamLinksPanel'");
    assert.ok(start > -1, 'downloadStreamLinksPanel must exist');
    const block = downloadUiSource.slice(start, start + 12000);
    assert.match(block, /ytInitialPlayerResponse/,
        'must parse ytInitialPlayerResponse from script tags');
    assert.match(block, /streamingData\?\.adaptiveFormats/,
        'must extract adaptiveFormats');
    assert.match(block, /streamingData\?\.formats/,
        'must extract legacy combined formats');
    assert.match(block, /'SABR-only'/,
        'must render a SABR-only label when f.url is missing');
    const closeIdx = block.indexOf('_closePanel(');
    assert.ok(closeIdx > -1, '_closePanel helper must exist');
    assert.match(block.slice(closeIdx, closeIdx + 600), /_panel\?\.remove\(\)/,
        '_closePanel() must remove the panel');
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    assert.match(destroyBlock, /_btn\?\.remove\(\)/,
        'destroy() must remove the toolbar button');
    assert.match(destroyBlock, /_closePanel\(\{\s*restoreFocus:\s*false\s*\}\)/,
        'destroy() must close and remove the panel');
});

test('downloadCobaltFallback gates on github-full profile and only fires when downloader is offline', () => {
    const start = downloadUiSource.indexOf("id: 'downloadCobaltFallback'");
    assert.ok(start > -1, 'downloadCobaltFallback must exist');
    const block = downloadUiSource.slice(start, start + 8000);
    assert.match(block, /mode === 'github-full'/,
        'must gate on github-full profile mode');
    assert.match(block, /if \(mdl\?\.ok\)/,
        'must check Astra Downloader status before falling back to cobalt');
    assert.match(block, /downloadCobaltInstance/,
        'must read the configured cobalt instance URL');
    assert.match(block, /await openExternalUrl\(parsedMediaUrl\.toString\(\)\)/,
        'must open the validated media URL through the extension-owned external navigation helper');
    assert.match(block, /!parsedMediaUrl\.username && !parsedMediaUrl\.password/,
        'must reject credential-bearing media URLs returned by a remote instance');
});

test('downloadCobaltFallback records an actionable diagnostic when Cobalt is unreachable', () => {
    const start = downloadUiSource.indexOf("id: 'downloadCobaltFallback'");
    assert.ok(start > -1, 'downloadCobaltFallback must exist');
    const block = downloadUiSource.slice(start, start + 9000);
    assert.match(block, /_diagnosticInstanceLabel\s*\(\s*instance\s*\)/,
        'must format the configured Cobalt endpoint for diagnostics');
    assert.match(block, /new URL\s*\(\s*instance\s*\)/,
        'diagnostic endpoint label must parse the configured instance as a URL');
    assert.match(block, /return u\.origin/,
        'diagnostic endpoint label must use only the origin, not the full request URL');
    assert.match(block, /DiagnosticLog\?\.record\?\.\(\s*'cobalt-fallback'/,
        'Cobalt failures must be recorded in DiagnosticLog with a stable context');
    assert.match(block, /Cobalt fallback unreachable/,
        'diagnostic text must name the unreachable fallback');
    assert.match(block, /Astra Downloader was offline/,
        'diagnostic text must explain why the fallback path was used');
    assert.match(block, /check downloadCobaltInstance or start Astra Downloader/,
        'diagnostic text must include actionable next steps');
});

test('downloadHistoryPanel pages, filters, exports, and shows an offline state', () => {
    const start = downloadUiSource.indexOf("id: 'downloadHistoryPanel'");
    assert.ok(start > -1, 'downloadHistoryPanel must exist');
    const block = downloadUiSource.slice(start, start + 26000);
    assert.match(block, /new URLSearchParams/,
        'must encode bounded history query parameters');
    assert.match(block, /_pageSize:\s*50/,
        'must keep the initial history page bounded at 50 rows');
    for (const filter of ['q', 'status', 'format', 'dateFrom', 'dateTo']) {
        assert.match(block, new RegExp(`'${filter}'`), `must forward the ${filter} filter`);
    }
    assert.match(block, /data\.filteredTotal/);
    assert.match(block, /data\.hasMore/);
    assert.match(block, /_exportFiltered/);
    assert.match(block, /limit:\s*EXPORT_ROW_LIMIT/,
        'filtered export may load the bounded retained-history ceiling');
    assert.match(block, /dlHistoryExportTruncatedTpl/,
        'a truncated export must tell the user it was truncated');
    assert.match(block, /text\/csv;charset=utf-8/,
        'filtered export must produce a local CSV file');
    assert.match(block, /'X-MDL-Client': 'MediaDL'/,
        'must send the MediaDL client header');
    assert.match(block, /_companionAuthHeaders\(status\.token,/,
        'must forward the local downloader token');
    assert.match(block, /Astra Downloader unreachable\./,
        'must render an explicit offline state, not a blank panel');
});
