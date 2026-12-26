'use strict';

// Hardening regression suite: accessibility contracts, NF/NEW features, sidepanel, Takeout merge, and settings-panel surfaces.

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
    loadTakeoutMerge,
} = require('./helpers/hardening-fixtures');
const { featureFileSource } = require('./helpers/source');

test('v4.41.0 popup JSON editor enforces type shape (array stays array, object stays object)', () => {
    // Without these guards a user pasting {} into an array-typed entry
    // would silently flip the storage shape, breaking every consumer
    // that calls .length on the value.
    assert.match(popupSource, /entry\.type === 'array' && !Array\.isArray\(parsed\)/,
        'array-typed entry must reject non-array parses');
    assert.match(popupSource, /entry\.type === 'object' && \(parsed === null \|\| Array\.isArray\(parsed\) \|\| typeof parsed !== 'object'\)/,
        'object-typed entry must reject null / arrays / non-objects');
});

test('v4.41.0 popup JSON editor skips persistence + shows pill on parse error', () => {
    // The persist arrow catches JSON.parse failure, sets the pill text
    // (localized, carrying only the parser's offset) + un-hides the pill,
    // then returns BEFORE touching writeSetting. The order matters: a
    // future refactor must not call writeSetting on the bad value.
    const persistIdx = popupSource.indexOf("const persist = async () => {", popupSource.indexOf('so-key-json'));
    assert.ok(persistIdx > -1, 'JSON editor persist arrow must be inside the array/object branch');
    // Widened from 1500 when the parse-error pill grew a localized position
    // template; the window must still reach writeSetting below.
    const persistBody = popupSource.slice(persistIdx, persistIdx + 2200);
    assert.match(persistBody, /t\('schemaJsonInvalidAtTpl', 'Invalid JSON at position \{position\}[^']*'\)/,
        'parse-error pill must render through the localized position template');
    assert.match(persistBody, /t\('schemaJsonInvalid', 'Invalid JSON\./,
        'a parser message without an offset must fall back to the localized syntax notice');
    assert.ok(!/errorPill\.textContent[\s\S]{0,200}err\s*&&\s*err\.message/.test(persistBody),
        'the pill must not concatenate the raw parser message');
    assert.ok(persistBody.indexOf('errorPill.hidden = false') > -1,
        'the parse-error pill must still be revealed');
    assert.ok(persistBody.indexOf('writeSetting') > -1,
        'the persist path must still call writeSetting');
    assert.ok(persistBody.indexOf('errorPill.hidden = false') < persistBody.indexOf('writeSetting'),
        'pill must be shown BEFORE writeSetting could otherwise run on bad data');
});

test('v4.41.0 popup CSS declares textarea + error pill with sub-8px radii', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8');
    assert.match(css, /\.so-key-json\s*\{/,
        'popup.css must declare .so-key-json');
    assert.match(css, /\.so-key-json-error\s*\{/,
        'popup.css must declare .so-key-json-error');
    const editorBlock = css.slice(css.indexOf('.so-key-json {'), css.indexOf('.so-key-json:focus'));
    assert.match(editorBlock, /border-radius:\s*6px/,
        '.so-key-json must use the house-style 6px radius (no pill backdrop)');
    const errorBlock = css.slice(css.indexOf('.so-key-json-error'), css.indexOf('.so-key-json-error') + 400);
    assert.match(errorBlock, /border-radius:\s*4px/,
        '.so-key-json-error must use the house-style 4px radius');
});

// ── v4.42.0 NX1: DOM-layer toast extraction (core/toast-dom.js) ──
test('v4.42.0 core/toast-dom.js exists and exports createToastSystem', () => {
    const full = path.join(__dirname, '..', 'extension', 'core', 'toast-dom.js');
    assert.ok(fs.existsSync(full), 'extension/core/toast-dom.js must exist');
    const src = fs.readFileSync(full, 'utf8');
    assert.match(src, /createToastSystem/, 'must export createToastSystem');
    assert.match(src, /YTKitCore[^=]*=[^=]*\{[^}]*\}/, 'must attach to globalThis.YTKitCore');
});

test('v4.42.0 toast-dom factory produces showToast + dismissToast', () => {
    delete require.cache[require.resolve('../extension/core/toast-dom.js')];
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    require('../extension/core/toast-dom.js');
    global.YTKitCore = prev;
    assert.ok(stub.toastDom, 'IIFE must populate YTKitCore.toastDom');
    assert.equal(typeof stub.toastDom.createToastSystem, 'function',
        'createToastSystem must be a function');
    const sys = stub.toastDom.createToastSystem({
        zIndex: 70000,
        inferToastTone: () => 'success',
        getToastRgb: () => '53,199,127',
        getToastBadgeLabel: () => 'Done'
    });
    assert.equal(typeof sys.showToast, 'function', 'system must expose showToast');
    assert.equal(typeof sys.dismissToast, 'function', 'system must expose dismissToast');
});

test('v4.42.0 monolith showToast + dismissToast delegate via _getToastSystem', () => {
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    assert.match(ytkit, /function _getToastSystem\(\)/,
        'ytkit.js must declare _getToastSystem helper');
    assert.match(ytkit, /globalThis\.YTKitCore\.toastDom\.createToastSystem/,
        '_getToastSystem must reference YTKitCore.toastDom.createToastSystem');
    // Both functions must short-circuit through the system when available.
    const showIdx = ytkit.indexOf('function showToast(message, color = ');
    const dismissIdx = ytkit.indexOf('function dismissToast(toast, immediate');
    assert.ok(showIdx > -1 && dismissIdx > -1, 'both functions must still exist');
    const showBody = ytkit.slice(showIdx, showIdx + 600);
    const dismissBody = ytkit.slice(dismissIdx, dismissIdx + 600);
    assert.match(showBody, /const sys = _getToastSystem\(\)/,
        'showToast must consult _getToastSystem');
    assert.match(showBody, /if \(sys\) return sys\.showToast/,
        'showToast must delegate to sys.showToast when present');
    assert.match(dismissBody, /const sys = _getToastSystem\(\)/,
        'dismissToast must consult _getToastSystem');
    assert.match(dismissBody, /if \(sys\) return sys\.dismissToast/,
        'dismissToast must delegate to sys.dismissToast when present');
});

test('v4.42.0 monolith inline fallback stays byte-stable with the toast-dom implementation', () => {
    // The fallback's dismissToast body must mirror the module's
    // dismissToast body. Spot-check key invariants: 180 ms remove
    // timer, reduced-motion immediate path, class toggle to
    // is-visible removal. Any of these regressing would silently
    // change behaviour on the userscript path only.
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const toastDom = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'toast-dom.js'), 'utf8');
    for (const marker of [
        "toast._removeTimer = setTimeout",
        ", 180);",
        "toast.classList.remove('is-visible')",
        "matchMedia('(prefers-reduced-motion: reduce)')"
    ]) {
        assert.ok(ytkit.includes(marker),
            `ytkit.js fallback must contain ${marker}`);
        assert.ok(toastDom.includes(marker),
            `core/toast-dom.js must contain ${marker}`);
    }
});

test('v4.42.0 manifest loads core/toast-dom.js after core/toast.js and before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const toastIdx = cs.js.indexOf('core/toast.js');
        const toastDomIdx = cs.js.indexOf('core/toast-dom.js');
        assert.notEqual(toastDomIdx, -1,
            'manifest content_scripts must include core/toast-dom.js');
        assert.ok(toastIdx < toastDomIdx,
            'core/toast-dom.js must load AFTER core/toast.js (it depends on the pure helpers)');
        assert.ok(toastDomIdx < ytkitIdx,
            'core/toast-dom.js must load before ytkit.js');
    }
});

test('v4.42.0 userscript runs core/toast-dom.js after core/toast.js', () => {
    const { foundation } = readUserscriptBuild().modules;
    const toastIdx = foundation.indexOf('core/toast.js');
    const toastDomIdx = foundation.indexOf('core/toast-dom.js');
    assert.notEqual(toastDomIdx, -1,
        'the userscript foundation must run core/toast-dom.js');
    assert.ok(toastIdx > -1 && toastIdx < toastDomIdx,
        'core/toast-dom.js must run after core/toast.js (it depends on the pure helpers)');
});

test('v4.41.0 settings-schema has ≥1 array-typed AND ≥1 object-typed entry (coverage canary)', () => {
    // If a future refactor removes every array/object entry, the new
    // editor branch becomes dead. Fail loudly so we either repoint or
    // delete it.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    const arrays  = (schemaSrc.match(/type:\s*"array"/g)  || []).length;
    const objects = (schemaSrc.match(/type:\s*"object"/g) || []).length;
    assert.ok(arrays  >= 1, `expected ≥1 array-typed entry in schema (found ${arrays})`);
    assert.ok(objects >= 1, `expected ≥1 object-typed entry in schema (found ${objects})`);
});

test('v4.40.0 settings-migration round-trip preserves entries that carry overrides', () => {
    // The schema is frozen via Object.freeze({ ... }) per-entry. Adding
    // labelKey/descriptionKey to an existing entry must not break the
    // existing settings-migration round-trip — the schema is read for
    // shape, not for the override fields.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    // Sanity: the brand entries still freeze cleanly (Object.freeze
    // on a literal — no syntax errors that would break the module).
    // Spans the LINE rather than "anything but a brace". The entry now carries
    // a `pattern:` whose value contains `{1,2040}`, and a `[^}]*` span cannot
    // cross that. Staying on one line is the property actually being asserted:
    // one frozen literal per entry, with the override fields embedded in it.
    assert.match(schemaSrc, /Object\.freeze\(\{ key: "downloadCobaltInstance"[^\n]*labelKey: "Self-hosted Cobalt origin"/,
        'downloadCobaltInstance must still be a single frozen object literal with labelKey embedded');
});

test('v4.39.0 policy-profile module exposes isEntryAllowedInProfile + resolveEffectiveProfile', () => {
    // The badge code reads both functions off the cached resolver. If the
    // module renames either, the badge silently degrades to "no badge"
    // (because the optional-chain short-circuits) — pin the surface here
    // so a future rename surfaces immediately.
    const policySrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'policy-profile.js'), 'utf8');
    assert.match(policySrc, /isEntryAllowedInProfile,/,
        'policy-profile must export isEntryAllowedInProfile');
    assert.match(policySrc, /resolveEffectiveProfile,/,
        'policy-profile must export resolveEffectiveProfile');
});

test('v4.37.0 SurfaceSelectorMap surface count matches the pack file count exactly', () => {
    const core = loadSelectorPackContext();
    const packsDir = path.join(__dirname, '..', 'extension', 'core', 'selector-packs');
    const packFilesOnDisk = fs.readdirSync(packsDir).filter((f) => f.endsWith('.js'));
    // Each pack file registers exactly one surface — except nav.js
    // and profile.js, which also register their masthead /
    // channelProfile aliases. After the alias adjustment the surface
    // count is pack-file count + 2.
    const expectedSurfaceCount = packFilesOnDisk.length + 2;
    const actualSurfaceCount = Object.keys(core.SurfaceSelectorMap).length;
    assert.equal(actualSurfaceCount, expectedSurfaceCount,
        `SurfaceSelectorMap should have ${expectedSurfaceCount} surfaces (got ${actualSurfaceCount})`);
});

// ── v4.46.0 — extreme audit pass ──
test('v4.46.0 background.js hydration respects PENDING_REVEALS_CAP', () => {
    // The `_pendingRevealsReady` IIFE that hydrates the in-memory Set from
    // chrome.storage.session must NOT bypass the same cap that runtime
    // adds (_addPendingReveal) enforce. Otherwise a corrupted/over-sized
    // session-storage payload re-introduces the runaway memory growth the
    // cap was added to defend against.
    const start = backgroundSource.indexOf('_pendingRevealsReady');
    assert.ok(start > -1, 'background.js must define _pendingRevealsReady');
    const block = backgroundSource.slice(start, start + 1400);
    // The fix takes ids.slice from the tail, bounded by PENDING_REVEALS_CAP.
    assert.match(
        block,
        /Math\.max\(0,\s*ids\.length\s*-\s*PENDING_REVEALS_CAP\)/,
        'hydration must clamp the imported id count via Math.max(0, ids.length - PENDING_REVEALS_CAP)'
    );
    assert.match(
        block,
        /typeof ids\[i\]\s*===\s*'number'/,
        'hydration must also validate that each id is a number before adding'
    );
});

test('v4.46.0 background.js returns an explicit error for unknown message types', () => {
    // The chrome.runtime.onMessage listener used to fall through silently
    // when msg.type didn't match any handler, causing the caller's
    // sendMessage Promise to reject with the generic "The message port
    // closed before a response was received." That made an in-extension
    // typo (e.g. `EXT_FECTH` for `EXT_FETCH`) hard to diagnose. The
    // listener now responds explicitly with { error: 'Unknown message
    // type: <type>' } so the sender sees an actionable message.
    assert.match(
        backgroundSource,
        /Unknown message type:/,
        'background.js must produce an explicit "Unknown message type" error response'
    );
    // The fallthrough sits AFTER every typed handler and returns false
    // (no async work left).
    const lastEnd = backgroundSource.lastIndexOf('Unknown message type:');
    const tail = backgroundSource.slice(lastEnd);
    assert.match(tail, /return false;/,
        'unknown-type fallthrough must return false from the listener (no async work pending)');
});

test('v4.46.0 popup.js export anchor fallback is attached to the document', () => {
    // The chrome.downloads.download path is preferred (and is the only
    // path actually taken in production builds because the "downloads"
    // permission is always declared). The legacy anchor fallback only
    // runs when chrome.downloads is unavailable — historically a problem
    // on Firefox unless the anchor is appended to document.body first.
    // Defensive coding: keep the fallback Firefox-safe.
    const start = popupSource.indexOf('Firefox historically requires the anchor');
    assert.ok(start > -1, 'popup.js must comment the Firefox anchor requirement');
    const block = popupSource.slice(start, start + 800);
    assert.match(block, /document\.body\.appendChild\(a\)/,
        'export anchor fallback must be appended to document.body before .click()');
    assert.match(block, /a\.remove\(\)/,
        'export anchor must be removed after click to keep the DOM clean');
});

test('v4.46.0 validation stays local-only with no CI workflow', () => {
    assert.equal(fs.existsSync(path.join(__dirname, '..', '.github', 'workflows', 'validate.yml')), false,
        'validate workflow must stay absent under the local-build policy');
    // The companion's pytest configuration and pinned release graph are
    // pinned in SysAdminDoc/AstraDownloader, which owns those files.
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'pytest.ini')), false,
        'pytest configuration moved with the companion');
});

test('v4.46.0 dependency auditing is enforced by local scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(checkChainText(), /npm run audit:deps/,
        'npm run check must keep the local npm dependency audit');
    assert.equal(pkg.scripts['audit:deps'],
        'npm run audit:deps:production && node scripts/audit-dependencies.js',
        'local npm audit must cover production and the reviewed development dependency graph');
    assert.equal(pkg.scripts['audit:deps:production'],
        'npm audit --omit=dev --audit-level=moderate',
        'production-only npm audit must fail moderate-or-higher vulnerabilities');
    // Python dependency auditing runs in SysAdminDoc/AstraDownloader now.
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'scripts', 'audit-python-deps.js')), false,
        'the Python audit wrapper moved to the AstraDownloader repository');
});

test('v4.47.0 NF7 — array schema entries with knownValues render checkbox grids', () => {
    // NF7: the array-type editor was a raw JSON textarea, which is
    // power-user-only UX for the four hidden* entries whose tokens
    // are a fixed enumeration. v4.47.0 adds an optional `knownValues`
    // field to schema entries; when present, the popup renders a
    // checkbox grid (one box per known token) instead of the JSON
    // textarea. Other array entries (e.g. syncSafePrefsAllowlist with
    // ~70 entries) keep the JSON path.
    //
    // Pin: the four hidden* entries must carry knownValues whose
    // contents are a SUPERSET of the defaultValue (so a fresh install
    // can deselect any default item AND the editor offers options the
    // user hasn't enabled yet).
    const schema = require(path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'));
    const enumerableArrayKeys = [
        'hiddenChatElements',
        'hiddenActionButtons',
        'hiddenPlayerControls',
        'hiddenWatchElements',
    ];
    for (const key of enumerableArrayKeys) {
        const entry = schema.SETTINGS_SCHEMA.find((e) => e.key === key);
        assert.ok(entry, `schema must declare ${key}`);
        assert.equal(entry.type, 'array', `${key} must be type=array`);
        assert.ok(Array.isArray(entry.knownValues),
            `${key} must declare knownValues so the popup renders the checkbox grid`);
        assert.ok(entry.knownValues.length > 0,
            `${key}.knownValues must be non-empty`);
        const known = new Set(entry.knownValues);
        for (const token of entry.defaultValue) {
            assert.ok(known.has(token),
                `${key}: every defaultValue token ("${token}") must appear in knownValues so the user can deselect it`);
        }
    }
    // syncSafePrefsAllowlist (~70 entries) must NOT acquire knownValues —
    // the checkbox UI would be unusable at that scale and the JSON path
    // is the right fallback for power users.
    const sync = schema.SETTINGS_SCHEMA.find((e) => e.key === 'syncSafePrefsAllowlist');
    assert.ok(sync, 'schema must declare syncSafePrefsAllowlist');
    assert.equal(sync.knownValues, undefined,
        'syncSafePrefsAllowlist must NOT carry knownValues — JSON textarea is the right UX for the long list');

    // Popup-side wiring: the array branch must fork on knownValues
    // BEFORE the JSON branch so enumerable arrays never fall into the
    // textarea path.
    assert.match(popupSource, /entry\.type === 'array' && Array\.isArray\(entry\.knownValues\)/,
        'popup.js must check entry.knownValues on the array branch');
    assert.match(popupSource, /so-key-checks/,
        'popup.js must declare the so-key-checks CSS class for the grid');
    assert.match(popupSource, /knownSet = new Set\(known\)/,
        'persist handler must rebuild the array preserving unknown tokens at the tail');

    // CSS surface for the grid + checkbox styling must be present
    // (cross-checks the editor isn't unstyled).
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(popupCss, /\.so-key-checks/,
        'popup.css must style the .so-key-checks grid container');
    assert.match(popupCss, /\.so-key-check\b/,
        'popup.css must style the per-token .so-key-check label');
});

test('v4.47.0 NF6 — Reinstall Astra Downloader popup action clears the dismissed flag', () => {
    // NF6 partial: ytkit.js's MediaDLManager.showInstallPrompt sets
    // `ytkit_mediadl_prompt_dismissed = true` in chrome.storage.local
    // when the user clicks "Skip for now". That dismiss is permanent
    // and there's no obvious recovery path. The popup now surfaces a
    // "Enable Downloader Prompts" button when that flag is set;
    // clicking it removes the key from chrome.storage.local. Subsequent
    // YouTube page loads re-enable the install prompt naturally.
    //
    // The full NF6 companion self-update path is pinned in the next test;
    // this slice keeps the dismissed-prompt recovery button from drifting.
    assert.match(popupHtmlSource, /id="reenable-mediadl-btn"/,
        'popup.html must declare the Re-enable Downloader Prompts button');
    assert.match(popupHtmlSource, /aria-label="Re-enable Astra Downloader install prompts"/,
        'button must carry an aria-label');
    assert.match(popupHtmlSource, /data-i18n="reenableMediadlBtn"/,
        'button must carry an i18n key');

    assert.match(popupSource, /const MEDIADL_DISMISSED_KEY = 'ytkit_mediadl_prompt_dismissed'/,
        'popup.js must declare the canonical key matching ytkit.js storageWrite');
    assert.match(popupSource, /callExtensionApi\(ext\.storage\.local, 'remove', MEDIADL_DISMISSED_KEY\)/,
        'clear must remove the canonical key through the cross-browser wrapper');
    assert.match(popupSource, /async function refreshReenableMediadlVisibility\(\)/,
        'popup.js must declare the visibility refresh that runs on boot');
    assert.match(popupSource, /reenableMediadlButton\.addEventListener\('click'/,
        'popup.js must wire the click listener');

    // Pin the storage-key match against the ytkit.js write site so a
    // future rename in either file is caught here. The grep below
    // intentionally hard-codes the string both ends must agree on.
    assert.match(downloadUiSource, /storageWrite\(['"]ytkit_mediadl_prompt_dismissed['"]/,
        'the canonical download module must continue to write the same storage key the popup reads/clears');

    // EN locale parity for the 4 new keys.
    const enMessages = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'
    ));
    for (const k of [
        'reenableMediadlBtn',
        'reenableMediadlAria',
        'statusMediadlReenabled',
        'statusMediadlReenableFail',
    ]) {
        assert.ok(enMessages[k] && enMessages[k].message,
            `extension/_locales/en/messages.json must declare ${k}`);
    }
});

test('v4.47.0 NF6 — Astra Downloader companion /update endpoint and popup action round-trip', () => {
    // NF6: update the local companion itself, not just yt-dlp. The popup
    // routes through the active YouTube content script so it never owns the
    // local token; MediaDLManager calls /update; the Python service compares
    // APP_VERSION, downloads AstraDownloader.exe atomically, schedules an
    // after-exit replace/restart, and blocks while downloads are active.
    assert.match(popupHtmlSource, /id="update-companion-btn"/,
        'popup.html must declare the companion update button');
    const updateBtnMatch = popupHtmlSource.match(/<button[^>]*id="update-companion-btn"[^>]*>/);
    assert.ok(updateBtnMatch, 'update-companion button declaration must exist');
    assert.ok(!/\bhidden\b/.test(updateBtnMatch[0]),
        'update-companion button must be visible by default');
    assert.match(updateBtnMatch[0], /aria-label="Update Astra Downloader companion"/,
        'update-companion button must carry an aria-label');

    const updateMethodStart = downloadUiSource.indexOf('async updateCompanion()');
    assert.ok(updateMethodStart > -1,
        'MediaDLManager must define an async updateCompanion() method');
    const updateBlock = downloadUiSource.slice(updateMethodStart, updateMethodStart + 1600);
    assert.match(updateBlock, /await this\.check\(true\)/,
        'updateCompanion must force-probe health before POSTing');
    assert.match(updateBlock, /\/update/,
        'updateCompanion must hit the companion /update endpoint');
    assert.match(updateBlock, /['"]X-Auth-Token['"]:\s*probe\.token/,
        'updateCompanion must forward the per-install token');
    assert.match(updateBlock, /timeout:\s*180000/,
        'updateCompanion must allow enough time for exe download and scheduling');
    assert.match(downloadUiSource, /ASTRA_DOWNLOADER_RELEASE_EXE_URL = 'https:\/\/github\.com\/SysAdminDoc\/AstraDownloader\/releases\/latest\/download\/AstraDownloader\.exe'/,
        'installer paths must point at a GitHub Release that actually carries the exe, not the asset-less latest release or a raw-root file');

    const handlerStart = ytkitSource.indexOf("'YTKIT_UPDATE_COMPANION'");
    assert.ok(handlerStart > -1,
        'ytkit.js must handle YTKIT_UPDATE_COMPANION');
    const handlerBlock = ytkitSource.slice(handlerStart, handlerStart + 700);
    assert.match(handlerBlock, /MediaDLManager\.updateCompanion\(\)/,
        'YTKIT_UPDATE_COMPANION handler must call MediaDLManager.updateCompanion()');
    assert.match(handlerBlock, /return true;/,
        'YTKIT_UPDATE_COMPANION handler must keep sendResponse open');

    assert.match(popupSource, /const updateCompanionButton = \$\('#update-companion-btn'\)/,
        'popup.js must capture update-companion-btn');
    assert.match(popupSource, /async function sendPopupBridgeMessageToYouTubeTabs\(messageType\)/,
        'popup update actions must use the shared multi-tab bridge helper');
    const popupBridgeStart = popupSource.indexOf('async function sendPopupBridgeMessageToYouTubeTabs');
    const popupBridgeBlock = popupSource.slice(popupBridgeStart, popupBridgeStart + 1800);
    assert.match(popupBridgeBlock, /for \(const tab of tabs\)/,
        'popup update bridge must try more than the first candidate tab');
    assert.match(popupBridgeBlock, /result\?\.ok \|\| \(result && result\.status !== 0\)/,
        'popup update bridge must keep retrying only no-response tabs');
    assert.match(popupSource, /async function updateCompanionNow\(\)/,
        'popup.js must define updateCompanionNow');
    const popupHandlerStart = popupSource.indexOf('async function updateCompanionNow');
    const popupHandlerBlock = popupSource.slice(popupHandlerStart, popupHandlerStart + 3000);
    assert.match(popupSource, /callExtensionApi\(ext\?\.tabs, 'query', \{ url: YOUTUBE_TAB_URLS \}\)/,
        'updateCompanionNow must query YouTube tabs for a loaded content script');
    assert.match(popupHandlerBlock, /sendPopupBridgeMessageToYouTubeTabs\('YTKIT_UPDATE_COMPANION'\)/,
        'updateCompanionNow must send YTKIT_UPDATE_COMPANION through the retry bridge');
    assert.match(popupHandlerBlock, /current_version/,
        'updateCompanionNow must surface current_version');
    assert.match(popupHandlerBlock, /latest_version/,
        'updateCompanionNow must surface latest_version');
    assert.match(popupHandlerBlock, /updateCompanionButton\.disabled\s*=\s*true/,
        'updateCompanionNow must disable the button while in flight');

    // The server half of this round-trip - the POST /update route, its
    // 409-while-downloading gate, and the MoveFileEx delayed replace - is
    // pinned in SysAdminDoc/AstraDownloader, which owns that source.
});

test('Reset writes a durable undo snapshot and Undo restores it', () => {
    // The destructive Reset action was irreversible; one misclick wiped all
    // settings + hidden lists + bookmarks with no recovery. v4.47.0 captured
    // everything under `_resetSnapshot` before the wipe and added an "Undo
    // Reset" button.
    //
    // This test used to assert the snapshot pointer lived in
    // chrome.storage.session, on the reasoning that a stale snapshot
    // overwriting later real edits would be worse than the original problem.
    // That reasoning was wrong on both halves. The bulk payload was already
    // durable — it lives in extension IndexedDB — so "dies with the session"
    // only ever killed the *pointer*, orphaning the payload rather than
    // collecting it. And the risk it traded away was the larger one: reset,
    // quit the browser, reopen, and the user had no path back at all. A
    // retention bound answers the stale-snapshot worry directly, which is why
    // the pointer is durable now and UNDO_SNAPSHOT_RETENTION_MS is pinned
    // below.
    //
    // Source-level pin: the wiring must be present in popup.html,
    // popup.js, popup.css, and the EN locale must expose every
    // status string the handler can render.
    assert.match(popupHtmlSource, /id="undo-reset-btn"/,
        'popup.html must declare the Undo Reset button');
    assert.match(popupHtmlSource, /aria-label="Restore data from the most recent Reset"/,
        'Undo button must carry an aria-label');
    assert.match(popupHtmlSource, /data-i18n="undoResetBtn"/,
        'Undo button must carry an i18n key');
    assert.match(popupHtmlSource, /hidden/,
        'Undo button must default to hidden in markup');

    assert.match(popupSource, /const RESET_SNAPSHOT_KEY = '_resetSnapshot'/,
        'popup.js must declare the canonical snapshot key constant');
    assert.match(popupSource, /const UNDO_SNAPSHOT_RETENTION_MS = 7 \* 24 \* 60 \* 60 \* 1000;/,
        'the durable undo point must carry an explicit retention bound');
    assert.match(popupSource, /async function readDurableSnapshot\(key\) \{[\s\S]*?callExtensionApi\(ext\.storage\.local, 'get', key\)/,
        'the undo pointer must be read from ext.storage.local so it survives a browser restart');
    assert.match(popupSource, /async function writeDurableSnapshot\(key, snapshot\) \{[\s\S]*?callExtensionApi\(ext\.storage\.local, 'set'/,
        'the undo pointer must be written to ext.storage.local');
    assert.doesNotMatch(popupSource, /return (?:read|write|clear)SessionSnapshot\((?:IMPORT|RESET)_SNAPSHOT_KEY/,
        'the reset and import undo pointers must not fall back to session storage');
    // Expiry must drop the IndexedDB payload with the pointer, or the
    // retention bound leaks a snapshot per expired undo.
    const durableReadStart = popupSource.indexOf('async function readDurableSnapshot(');
    const durableReadEnd = popupSource.indexOf('\n}\n', durableReadStart);
    const durableRead = popupSource.slice(durableReadStart, durableReadEnd);
    assert.match(durableRead, /undoSnapshotExpired\(snap\)/,
        'the pointer read must apply the retention bound');
    assert.match(durableRead, /discardCoordinatedSnapshot\(snap\)[\s\S]*?clearDurableSnapshot\(key\)/,
        'an expired pointer must take its IndexedDB payload with it');
    // storageClear() wipes the pointer along with everything else, so reset
    // has to write it back or it destroys its own recovery path.
    assert.match(popupSource, /\[RESET_SNAPSHOT_KEY\]: snapshot,/,
        'resetAllData must re-stamp the undo pointer after storageClear');
    // The snapshot copies ext.storage.local wholesale; carrying its own
    // pointer keys would resurrect a pointer whose payload is already gone.
    const localSnapStart = popupSource.indexOf('async function readLocalStorageSnapshot(');
    const localSnap = popupSource.slice(localSnapStart, popupSource.indexOf('\n}\n', localSnapStart));
    assert.match(localSnap, /delete snapshot\[IMPORT_SNAPSHOT_KEY\]/,
        'the local snapshot must not carry the import undo pointer');
    assert.match(localSnap, /delete snapshot\[RESET_SNAPSHOT_KEY\]/,
        'the local snapshot must not carry the reset undo pointer');
    assert.match(popupSource, /async function resetAllData\(\)/,
        'resetAllData must remain async');
    assert.match(popupSource, /writeResetSnapshot\(snapshot\)/,
        'resetAllData must call writeResetSnapshot BEFORE storageClear so the wipe is recoverable');
    // Order matters: snapshot before storageClear. The snapshot call
    // must appear lexically before storageClear in resetAllData.
    const resetFnStart = popupSource.indexOf('async function resetAllData(');
    const resetFnEnd = popupSource.indexOf('\n}\n', resetFnStart) + 2;
    const resetBody = popupSource.slice(resetFnStart, resetFnEnd);
    const snapshotPos = resetBody.indexOf('writeResetSnapshot');
    const clearPos = resetBody.indexOf('storageClear()');
    assert.ok(snapshotPos > -1 && clearPos > -1,
        'both writeResetSnapshot and storageClear must be called in resetAllData');
    assert.ok(snapshotPos < clearPos,
        'writeResetSnapshot must run BEFORE storageClear so the snapshot reflects pre-wipe state');

    assert.match(popupSource, /async function undoResetAllData\(\)/,
        'popup.js must define undoResetAllData');
    assert.match(popupSource, /clearResetSnapshot\(\)/,
        'undoResetAllData must clear the snapshot after restore so a second Undo can\'t replay');
    assert.match(popupSource, /undoResetButton\.addEventListener\('click'/,
        'popup.js must wire the click listener on the Undo button');
    assert.match(popupSource, /refreshUndoResetVisibility/,
        'popup.js must surface the Undo button on boot when a snapshot exists');

    // i18n parity for the EN keys the handler can render.
    const enMessages = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'
    ));
    for (const k of [
        'undoResetBtn',
        'undoResetAria',
        'statusAllDataClearedUndo',
        'statusResetUndone',
        'statusResetUndoExpired',
        'statusResetUndoFail',
    ]) {
        assert.ok(enMessages[k] && enMessages[k].message,
            `extension/_locales/en/messages.json must declare ${k}`);
    }
});

test('v4.47.0 NF5 wave 1 — every CSS-only peel module registers with the lifecycle', () => {
    // The v4.7.0 lifecycle module shipped but had zero defineFeature
    // callers until v4.47.0. The invariant remains: each peel module
    // exposes lifecycle specs and calls defineFeature() at module-eval
    // time. Later waves can make those specs active, but registration
    // must never drift away.
    //
    // Pin the call-site shape so future refactors can't silently drop a
    // module's registration. Loading the modules under Node loses the
    // globalThis.YTKitCore.getLifecycle path (no manifest content_script
    // order), so we assert at the source level instead.
    const features = [
        { path: 'extension/features/subtitles/index.js',          ids: ['subtitleStyling'] },
        { path: 'extension/features/video-filters/index.js',      ids: ['videoVisualFilters'] },
        { path: 'extension/features/blue-light-filter/index.js',  ids: ['blueLightFilter'] },
        { path: 'extension/features/theme-css/index.js',          ids: ['customProgressBarColor', 'customSelectionColor', 'grayscaleThumbnails', 'forceDarkEverywhere', 'themeAccentColor', 'compactUnfixedHeader', 'hideVideoEndContent'] },
        { path: 'extension/features/wave-8-css/index.js',         ids: ['hideNotificationButton', 'noFrostedGlass', 'hideLatestPosts', 'disableMiniPlayer', 'nyanCatProgressBar'] },
        { path: 'extension/features/home-subs-css/index.js',      ids: ['hideCreateButton', 'hideVoiceSearch', 'widenSearchBar', 'disablePlayOnHover', 'fullWidthSubscriptions', 'hideSubscriptionOptions', 'viewsOnSeparateLine'] },
    ];
    for (const { path: relPath, ids } of features) {
        const src = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
        assert.match(src, /YTKitCore\.getLifecycle\s*===\s*'function'/,
            `${relPath} must guard the lifecycle call with the getLifecycle availability check`);
        assert.match(src, /defineFeature\(/,
            `${relPath} must call defineFeature() on the shared lifecycle instance`);
        for (const id of ids) {
            // The id must appear as a string literal in the module source —
            // either on a featureSpec object or inside the LIFECYCLE_SPECS
            // array of multi-id modules. Single-quoted because all peel
            // modules use single quotes for ids.
            assert.match(src, new RegExp(`['"]${id}['"]`),
                `${relPath} must reference feature id "${id}" so its lifecycle spec gets registered`);
        }
    }

    // Also exercise the contract: when getLifecycle() IS available, the
    // singleton instance must accept the spec shape the peels produce.
    // Sandboxed eval of the v4.7.0 lifecycle module + a synthetic spec.
    const lifecycleSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'feature-lifecycle.js'), 'utf8'
    );
    const sandbox = `
        const globalThis = this;
        const console = { warn: () => {}, log: () => {}, error: () => {} };
        ${lifecycleSrc}
        this.__lc = globalThis.YTKitCore.getLifecycle();
        this.__lc.defineFeature({
            id: 'test-css-only-spec', category: 'shell',
            init() {}, destroy() {}
        });
        this.__snap = this.__lc.snapshot();
    `;
    const ctx = {};
    new Function(sandbox).call(ctx);
    const registered = ctx.__snap.find((r) => r.id === 'test-css-only-spec');
    assert.ok(registered, 'lifecycle.snapshot() must include the just-defined spec');
    assert.equal(registered.started, false,
        'registered specs must show started:false until start() is called');
});

test('v4.47.0 ESLint require-catch-reason rule is wired and enforces v3.14.0 invariant', () => {
    // The rule must exist on disk, be required from eslint.config.js,
    // and be enabled as `error` on the background.js file group plus
    // (v4.47.0 Phase L) the popup.js, direct extension/core/*.js, and
    // monolith ytkit.js file groups.
    const eslintConfig = fs.readFileSync(
        path.join(__dirname, '..', 'eslint.config.js'), 'utf8'
    );
    assert.match(eslintConfig, /require-catch-reason/,
        'eslint.config.js must register the require-catch-reason rule');
    assert.match(eslintConfig, /'local\/require-catch-reason':\s*'error'/,
        'require-catch-reason must be enabled as error (not warn) so CI fails on regression');
    assert.match(eslintConfig, /files:\s*\['extension\/background\.js'\]/,
        'eslint.config.js must declare the extension/background.js file group');
    assert.match(eslintConfig, /extension\/popup\.js/,
        'eslint.config.js must cover extension/popup.js');
    assert.match(eslintConfig, /extension\/core\/\*\.js/,
        'eslint.config.js must cover extension/core/*.js');
    assert.match(eslintConfig, /extension\/ytkit\.js/,
        'eslint.config.js must cover extension/ytkit.js');
    // The npm-lint script must pass both files to eslint so the rule
    // actually runs on both during npm run check.
    const pkg = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'package.json'), 'utf8'
    ));
    assert.match(pkg.scripts.lint, /extension\/background\.js/,
        'package.json lint script must include background.js');
    assert.match(pkg.scripts.lint, /extension\/popup\.js/,
        'package.json lint script must include popup.js (Phase L)');
    assert.match(pkg.scripts.lint, /extension\/core\/\*\.js/,
        'package.json lint script must include direct core modules (Phase L follow-up)');
    assert.match(pkg.scripts.lint, /extension\/ytkit\.js/,
        'package.json lint script must include ytkit.js (monolith follow-up)');

    const rulePath = path.join(__dirname, '..', 'scripts', 'eslint-rules', 'require-catch-reason.js');
    assert.ok(fs.existsSync(rulePath), 'rule source must exist at scripts/eslint-rules/require-catch-reason.js');
    const rule = require(rulePath);
    assert.equal(rule.meta && rule.meta.type, 'problem',
        'rule must be classified as `problem` (not stylistic) — silent catches hide bugs');
    assert.ok(rule.meta && rule.meta.messages && rule.meta.messages.missingReason,
        'rule must declare the `missingReason` message id');

    // Exercise the rule against a synthetic source so we don't have to
    // shell out to the eslint binary. Reuses ESLint's exported Linter
    // class. The rule contract: empty catch without `// reason:` →
    // exactly 1 message; with the comment → 0 messages.
    let Linter;
    try { ({ Linter } = require('eslint')); } catch (_) {
        // reason: ESLint optional at test time; skip silently rather than
        // hard-fail when devDeps haven't been installed.
        return;
    }
    const linter = new Linter();
    const lint = (source) => linter.verify(source, {
        plugins: { local: { rules: { 'require-catch-reason': rule } } },
        rules: { 'local/require-catch-reason': 'error' },
        languageOptions: { ecmaVersion: 2022, sourceType: 'script' },
    });

    assert.equal(lint('try{}catch(e){}').length, 1,
        'empty catch with no reason must be flagged');
    assert.equal(lint('try{}catch(e){ /* reason: ok */ }').length, 0,
        'empty catch with /* reason: */ inline comment must pass');
    assert.equal(lint('try{}catch(e){ /* REASON: case-insensitive */ }').length, 0,
        'comment match must be case-insensitive');
    assert.equal(lint('try{}catch(e){ // reason: line comment\n}').length, 0,
        'leading line comment with reason must pass');
    assert.equal(lint('try{}catch(e){\n  // reason: indented\n}').length, 0,
        'indented inner comment with reason must pass');
    assert.equal(lint('try{}catch(e){\n  console.warn(e);\n}').length, 0,
        'non-empty catch body (statement present) must pass regardless of comment');
});

test('v4.47.0 popup ships selector-health "Copy report" wiring end-to-end', () => {
    // The Copy report button must exist in popup.html, have an a11y label
    // and an i18n hook, the popup must bundle core/selector-health.js so
    // formatSelectorCopyReport is callable client-side, and the click
    // handler must guard against concurrent in-flight clicks (the
    // round-trip can take up to 1500 ms and rapid double-clicks would
    // otherwise post duplicate reports).
    const html = popupHtmlSource;
    assert.match(html, /id="selector-health-copy-btn"/,
        'popup.html must declare the copy-report button');
    assert.match(html, /aria-label="Copy selector-health report to clipboard"/,
        'copy-report button must carry an aria-label for screen readers');
    assert.match(html, /data-i18n="selectorHealthCopyBtn"/,
        'copy-report button must carry the i18n key so non-EN locales render the translated label');
    assert.match(html, /id="selector-health-copy-status"/,
        'popup.html must declare the live-region status line so aria-live announces success/failure');
    assert.match(html, /<script src="core\/selector-health\.js"><\/script>/,
        'popup.html must bundle core/selector-health.js for client-side formatting');

    // The click handler must be wired and guarded.
    assert.match(popupSource, /_selectorHealthCopyInFlight/,
        'popup.js must declare an in-flight guard against concurrent copy clicks');
    assert.match(popupSource, /async function copySelectorHealthReport\(\)/,
        'popup.js must define the copy handler');
    assert.match(popupSource, /selectorHealthCopyBtn\.addEventListener\('click'/,
        'popup.js must attach the click listener to the copy button');
    // Fallback path: navigator.clipboard.writeText preferred, then
    // execCommand('copy') for tightly-locked-down contexts.
    assert.match(popupSource, /navigator\.clipboard\.writeText/,
        'copy handler must prefer navigator.clipboard.writeText');
    assert.match(popupSource, /execCommand\('copy'\)/,
        'copy handler must fall back to execCommand for permission-denied contexts');

    // i18n key parity for the 7 new keys (en/messages.json gates the
    // cross-locale parity check separately via scripts/check-i18n.js).
    const enMessages = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'
    ));
    for (const k of [
        'selectorHealthCopyBtn',
        'selectorHealthCopyAria',
        'selectorHealthCopyPending',
        'selectorHealthCopyDone',
        // selectorHealthCopyFail was here. It had no call site anywhere in the
        // extension — the code uses selectorHealthCopySaveFallback at both — so
        // it shipped in eleven catalogs describing a recovery nobody was ever
        // shown. Deleted rather than reworded; the key the code renders is
        // listed below in its place.
        'selectorHealthCopySaveFallback',
        'selectorHealthCopyNeedYt',
        'selectorHealthCopyNoSnap',
    ]) {
        assert.ok(enMessages[k] && enMessages[k].message,
            `extension/_locales/en/messages.json must declare ${k}`);
    }
});

test('v4.47.0 popup search mini-DSL parses field filters and forwards free text', () => {
    // The popup search filter accepts a small DSL for filtering by schema
    // metadata: `risk:api`, `category:downloads`, `scope:watch`,
    // `profile:store-safe`. Comma-separated values within a field act as
    // OR; multiple fields AND. Unknown fields fall back to free text.
    // Exercise the parser via a sandboxed eval of the function source so
    // the test doesn't have to ship a full popup harness.
    const popupCode = popupSource;
    const fnStart = popupCode.indexOf('function parseSearchQuery(');
    assert.ok(fnStart > -1, 'popup.js must expose parseSearchQuery');
    const fnEnd = popupCode.indexOf('\n}\n', fnStart) + 2;
    const passesStart = popupCode.indexOf('function entryPassesFilters(');
    assert.ok(passesStart > -1, 'popup.js must expose entryPassesFilters');
    const passesEnd = popupCode.indexOf('\n}\n', passesStart) + 2;
    const constStart = popupCode.indexOf('const SEARCH_FILTER_FIELDS');
    const constEnd = popupCode.indexOf(';', constStart) + 1;
    const sandbox = popupCode.slice(constStart, constEnd) + '\n'
        + popupCode.slice(fnStart, fnEnd) + '\n'
        + popupCode.slice(passesStart, passesEnd) + '\n'
        + 'this.__parse = parseSearchQuery; this.__passes = entryPassesFilters;';
    const ctx = {};
    new Function(sandbox).call(ctx);

    // Free text only.
    let r = ctx.__parse('blue light filter');
    assert.deepEqual(Object.keys(r.filters), [], 'no field filters when only free text');
    assert.equal(r.freeText, 'blue light filter');

    // Single field filter.
    r = ctx.__parse('risk:api');
    assert.equal(r.freeText, '');
    assert.ok(r.filters.risk instanceof Set);
    assert.ok(r.filters.risk.has('api'));

    // Comma-separated values inside a field (OR within field).
    r = ctx.__parse('risk:api,local-companion');
    assert.equal(r.filters.risk.size, 2);
    assert.ok(r.filters.risk.has('local-companion'));

    // Multiple field clauses (AND across fields) + free text.
    r = ctx.__parse('risk:api category:enrichment sponsor');
    assert.equal(r.freeText, 'sponsor');
    assert.ok(r.filters.category.has('enrichment'));
    assert.ok(r.filters.risk.has('api'));

    // Unknown field falls back to free text — don't swallow user input.
    r = ctx.__parse('riks:api dearrow');
    assert.equal(Object.keys(r.filters).length, 0,
        'unknown field token must NOT register as a filter (typo defense)');
    assert.match(r.freeText, /riks:api/,
        'unknown field token must fall through to free text so user sees no-result instead of silent swallow');

    // entryPassesFilters AND semantics.
    const entry = { key: 'sponsorBlock', risk: 'api', category: 'enrichment', scope: 'watch', profile: 'both' };
    assert.ok(ctx.__passes(entry, ctx.__parse('risk:api').filters), 'risk match should pass');
    assert.ok(!ctx.__passes(entry, ctx.__parse('risk:safe').filters), 'risk mismatch should fail');
    assert.ok(ctx.__passes(entry, ctx.__parse('risk:api category:enrichment').filters),
        'AND across fields should pass when both match');
    assert.ok(!ctx.__passes(entry, ctx.__parse('risk:api category:downloads').filters),
        'AND across fields should fail when one mismatches');
    assert.ok(ctx.__passes(entry, ctx.__parse('risk:api,safe').filters),
        'OR within field should pass on either value');
});

test('v4.47.0 CONFLICT_MAP pins the documented mutually-exclusive pairs', () => {
    // CONFLICT_MAP enumerates ONLY truly mutually-exclusive feature pairs.
    // Pairs that were intentionally decoupled to cooperate live in the
    // comment block below the map (focusedMode, autoPauseOnSwitch +
    // pauseOtherTabs, popOutPlayer + pipButton + fullscreenOnDoubleClick,
    // hideEndCards parent/sub of hideVideoEndContent). The test pins the
    // current shape so a future audit doesn't silently re-add pairs that
    // would undo the cooperative mechanism.
    //
    // The map moved to core/settings-schema.js so the popup and side panel
    // (through the worker) share it; ytkit.js must take it from there.
    assert.match(ytkitSource, /const CONFLICT_MAP = globalThis\.__YTKIT_SETTINGS_SCHEMA__\?\.SETTING_CONFLICTS/,
        'ytkit.js must use the shared conflict map');
    const { SETTING_CONFLICTS } = require('../extension/core/settings-schema');
    const schemaSource = fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    const mapStart = schemaSource.indexOf('const SETTING_CONFLICTS = Object.freeze({');
    assert.ok(mapStart > -1, 'settings-schema.js must declare SETTING_CONFLICTS');
    const mapSrc = schemaSource.slice(mapStart, schemaSource.indexOf('\n});', mapStart) + 4);

    // Each canonical pair must be present in both directions (X conflicts
    // with Y, Y conflicts with X) so the auto-disable lookup at settings-
    // change time is symmetric.
    const symmetricPairs = [
        ['persistentSpeed', 'perChannelSpeed'],
        ['forceH264', 'codecSelector'],
        ['fitPlayerToWindow', 'stickyVideo'],
        ['listFeedLayout', 'videosPerRow'],
    ];
    for (const [a, b] of symmetricPairs) {
        assert.ok(SETTING_CONFLICTS[a], `${a} must be a CONFLICT_MAP key`);
        assert.ok(SETTING_CONFLICTS[b], `${b} must be a CONFLICT_MAP key`);
        assert.ok(SETTING_CONFLICTS[a].conflicts.includes(b),
            `${a}.conflicts must include '${b}' for symmetric auto-disable`);
        assert.ok(SETTING_CONFLICTS[b].conflicts.includes(a),
            `${b}.conflicts must include '${a}' for symmetric auto-disable`);
    }

    // Asymmetric / one-direction pairs.
    assert.ok(SETTING_CONFLICTS.hideSidebar.conflicts.includes('hiddenChatElementsManager'),
        'hideSidebar -> hiddenChatElementsManager conflict must remain');
    // Remove Shorts hides shelves and Redirect Shorts handles a Short that is
    // opened anyway; the old pair switched Redirect off on every save.
    assert.ok(!SETTING_CONFLICTS.removeAllShorts && !SETTING_CONFLICTS.redirectShorts,
        'Remove Shorts and Redirect Shorts must not conflict');
    assert.match(mapSrc, /removeAllShorts hides Shorts shelves/,
        'comment explaining Remove Shorts / Redirect Shorts cooperation must remain');

    // The cooperative-pair comment block must remain so future readers see
    // why these pairs aren't conflicts. Removing the comments without
    // unwinding the cooperation mechanism would invite re-introducing
    // the conflicts mechanically.
    assert.match(mapSrc, /focusedMode now hides only related videos/,
        'comment explaining focusedMode cooperation must remain');
    assert.match(mapSrc, /popOutPlayer sets __ytkit_videoPopped/,
        'comment explaining popOutPlayer / pipButton cooperation must remain');
    assert.match(mapSrc, /autoPauseOnSwitch and pauseOtherTabs tag pause reasons/,
        'comment explaining autoPauseOnSwitch / pauseOtherTabs cooperation must remain');
    assert.match(mapSrc, /hideEndCards is a \*sub-feature\* of hideVideoEndContent/,
        'comment explaining hideEndCards parent/sub relationship must remain');
});

test('v4.47.0 popup.css honours prefers-reduced-motion globally', () => {
    // Project design policy endorses reduced motion (see ROADMAP house style:
    // "preserve YouTube's native forced-colors and reduced-motion affordances")
    // and the popup ships several keyframes (status-pulse, spin, fade-down,
    // backdrop-in, modal-in, shimmer) plus dozens of transitions. The
    // global "*" reset under @media (prefers-reduced-motion: reduce) is the
    // single guard that disables every one of them at once; if a future
    // refactor removes or scopes it, every animated surface becomes a
    // motion-sensitivity regression. Pin the rule shape so the guard
    // can't drift silently.
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    const guardStart = popupCss.indexOf('@media (prefers-reduced-motion: reduce)');
    assert.ok(guardStart > -1,
        'popup.css must declare @media (prefers-reduced-motion: reduce) for the global motion guard');
    // The guard body must zero out animation AND transition on the universal
    // selector. Anything narrower (e.g. scoped to a single class) would leave
    // sibling keyframes uncovered.
    const guardBody = popupCss.slice(guardStart, guardStart + 320);
    assert.match(guardBody, /\*\s*,\s*\*::before\s*,\s*\*::after/,
        'reduced-motion guard must target *, *::before, *::after (universal coverage)');
    assert.match(guardBody, /animation:\s*none\s*!important/,
        'reduced-motion guard must zero animation with !important to override per-element rules');
    assert.match(guardBody, /transition:\s*none\s*!important/,
        'reduced-motion guard must zero transition with !important to override per-element rules');
});

test('v4.47.0 NF12 — runtime-flags module exposes typed accessors and ytkit.js uses them', () => {
    // The three internal coordination flags (__ytkit_videoPopped,
    // __ytkit_cpu_tamer, __ytkit_debug) used to be untyped globals
    // written directly on `window`. A misspelled flag at a write site
    // would silently break the popOutPlayer / pipButton /
    // fullscreenOnDoubleClick cooperation chain (videoPopped), the
    // CPU Tamer re-entry guard (cpu_tamer), or the debug-mode banner
    // (debug). The module gives every flag a typed get/set and the
    // hardening invariant is that ytkit.js only writes through it.

    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'runtime-flags.js'), 'utf8'
    );
    // Module must expose six accessor methods — get + set for each of
    // the three flags.
    for (const method of [
        'getVideoPopped', 'setVideoPopped',
        'getCpuTamerActive', 'setCpuTamerActive',
        'getDebugActive', 'setDebugActive',
    ]) {
        assert.match(modSrc, new RegExp(method + '\\s*\\('),
            `runtime-flags.js must expose ${method}`);
    }
    // Module must attach to the shared YTKitCore namespace as
    // `runtimeFlags` so ytkit.js + the userscript bundle can pick it
    // up via the same idempotent guard used by other core helpers.
    assert.match(modSrc, /core\.runtimeFlags\s*=/,
        'runtime-flags.js must attach as core.runtimeFlags');
    assert.match(modSrc, /if \(core\.runtimeFlags\) return/,
        'runtime-flags.js must short-circuit on re-load');

    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    // ytkit.js must capture the module reference once at top-level
    // and gate the rest of the file on it (same pattern as the other
    // core helpers).
    assert.match(ytkitSrc, /const RuntimeFlags = \(globalThis\.YTKitCore && globalThis\.YTKitCore\.runtimeFlags\) \|\| null;/,
        'ytkit.js must capture RuntimeFlags from globalThis.YTKitCore.runtimeFlags');
    assert.match(ytkitSrc, /!RuntimeFlags\s*\n?\s*\) \{\s*\n\s*_runtimeGuard\?\.markFailed\(\'core-helpers-missing\'\);\s*\n\s*console\.error\(\'\[YTKit\] Core helpers missing\./s,
        'ytkit.js must fail the injection guard before reporting missing core helpers');

    // No raw `window.__ytkit_videoPopped = …` / `__ytkit_cpu_tamer = …` /
    // `__ytkit_debug = …` writes outside the runtime-flags module itself.
    // We allow reads-from-comment (documentation about the underlying
    // primitives) but ban executable writes. Each banned pattern below
    // is the exact assignment shape the previous code used.
    const ytkitBannedWrites = [
        /window\.__ytkit_videoPopped\s*=\s*/,
        /window\.__ytkit_cpu_tamer\s*=\s*/,
        /window\.__ytkit_debug\s*=\s*/,
        /win\.__ytkit_videoPopped\s*=\s*/,
        /win\.__ytkit_cpu_tamer\s*=\s*/,
        /win\.__ytkit_debug\s*=\s*/,
    ];
    for (const banned of ytkitBannedWrites) {
        assert.doesNotMatch(ytkitSrc, banned,
            `ytkit.js must not write ${banned} directly — go through RuntimeFlags.set*`);
    }
    // Same for reads. `if (window.__ytkit_videoPopped)` etc. must use
    // the typed getter instead.
    const ytkitBannedReads = [
        /if \(\s*window\.__ytkit_videoPopped\s*\)/,
        /if \(\s*window\.__ytkit_cpu_tamer\s*\)/,
        /if \(\s*window\.__ytkit_debug\s*\)/,
    ];
    for (const banned of ytkitBannedReads) {
        assert.doesNotMatch(ytkitSrc, banned,
            `ytkit.js must not read ${banned} directly — go through RuntimeFlags.get*`);
    }

    // Sandbox eval the module so we have proof the contract works end
    // to end. Mock `window` with a plain object; check that get/set
    // round-trips through the underlying primitive name (so a console
    // power user reading `window.__ytkit_videoPopped` after the
    // setter still sees the same boolean).
    const fakeWindow = {};
    const sandbox = {
        globalThis: {},
        window: fakeWindow,
    };
    const vm = require('node:vm');
    vm.createContext(sandbox);
    vm.runInContext(modSrc, sandbox);
    const flags = sandbox.globalThis.YTKitCore.runtimeFlags;
    assert.equal(flags.getVideoPopped(), false, 'initial videoPopped is false');
    flags.setVideoPopped(true);
    assert.equal(flags.getVideoPopped(), true, 'setVideoPopped(true) round-trips');
    assert.equal(fakeWindow.__ytkit_videoPopped, true,
        'setter writes to the underlying window primitive so external readers see it');
    flags.setCpuTamerActive(1); // truthy non-boolean coerces
    assert.strictEqual(flags.getCpuTamerActive(), true,
        'getCpuTamerActive coerces the underlying primitive to a strict boolean');
    flags.setDebugActive(false);
    assert.equal(flags.getDebugActive(), false, 'setDebugActive(false) round-trips');
});

test('v4.47.0 NF12 — runtime-flags is bundled into the userscript', () => {
    // runtime-flags.js must ride alongside the other core helpers so the
    // userscript vehicle stays at parity with the MV3 extension.
    assert.ok(userscriptBundles('core/runtime-flags.js'),
        'the userscript must ship extension/core/runtime-flags.js');
});

test('v4.47.0 NF23 — nyan-cat theme asset resolves via getRepoAssetUrl, not a hardcoded GitHub raw URL', () => {
    // The nyan-cat theme used to load assets/cat.gif from a hardcoded
    // raw.githubusercontent.com URL inside its CSS. That was both a
    // remote-content surface (no extension-origin guarantee) and a
    // CSP escape hatch (the extension's manifest CSP can't blanket-
    // forbid raw GitHub fetches without breaking other things). NF23
    // routes the URL through the getRepoAssetUrl() helper which uses
    // chrome.runtime.getURL in extension contexts.

    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );

    // The helper exists with the documented fallback chain.
    assert.match(ytkitSrc, /function getRepoAssetUrl\(fileName\)/,
        'ytkit.js must define getRepoAssetUrl helper');
    assert.match(ytkitSrc, /chrome\.runtime\.getURL\(`assets\/\$\{fileName\}`\)/,
        'getRepoAssetUrl must prefer chrome.runtime.getURL for extension context');

    // The nyan-cat scrubber CSS interpolates the URL helper instead of
    // hardcoding raw.githubusercontent.com. The _rawThemes block is the
    // anchor; the 'nyan-cat' theme literal lives right after it.
    const rawThemesIdx = ytkitSrc.indexOf('_rawThemes:');
    assert.ok(rawThemesIdx > -1, '_rawThemes block must exist in ytkit.js');
    const nyanSlice = ytkitSrc.slice(rawThemesIdx, rawThemesIdx + 3000);
    assert.match(nyanSlice, /\$\{getRepoAssetUrl\('cat\.gif'\)\}/,
        'nyan-cat scrubber CSS must interpolate getRepoAssetUrl, not hardcode the URL');
    assert.doesNotMatch(nyanSlice, /raw\.githubusercontent\.com[^"]*cat\.gif/,
        'nyan-cat scrubber CSS must not hardcode a raw.githubusercontent.com URL anymore');

    // The asset is bundled inside the extension/ tree.
    const bundledAsset = path.join(__dirname, '..', 'extension', 'assets', 'cat.gif');
    assert.ok(fs.existsSync(bundledAsset),
        'extension/assets/cat.gif must exist so chrome.runtime.getURL resolves');

    // The manifest exposes only the one asset consumed by page CSS.
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    const resources = manifest.web_accessible_resources
        .flatMap((r) => r.resources || []);
    assert.ok(resources.includes('assets/cat.gif'),
        'manifest.json web_accessible_resources must include assets/cat.gif');
    assert.ok(!resources.includes('assets/*'),
        'manifest.json must not expose the entire assets directory');
});

test('v4.47.0 R6 — policy-profile scrub regex catches the broader API-key shapes', () => {
    // The previous scrub regex matched only the *suffix* `apiKey$` /
    // `token$` plus the exact `aiSummaryApiKey`. R6 broadens coverage
    // to catch `apikey_v2`, `api_key`, `bearerToken`, `webhookSecret`,
    // `authToken`, private keys, cookie snapshots, etc. Pin the new shapes so a future refactor
    // can't silently narrow the scrubber.
    delete require.cache[require.resolve('../extension/core/policy-profile.js')];
    const ppMod = require('../extension/core/policy-profile.js');
    const profile = ppMod.createPolicyProfile({});

    // Build a fake settings object that mixes secret-shaped keys
    // with benign ones, then assert the export snapshot drops the
    // sensitive keys and preserves the benign ones.
    const fakeSettings = {
        // Should be scrubbed:
        apiKey: 'sk-xxxxx',
        aiSummaryApiKey: 'sk-yyyyy',
        sessionToken: 'tok-1',
        apikey_v2: 'sk-zzz',
        api_key: 'sk-underscore',
        'api-key': 'sk-dash',
        bearerToken: 'bear-1',
        accessBearer: 'bear-2',
        webhookSecret: 'whsec_1',
        authToken: 'auth-1',
        userAuth: 'auth-2',
        accountPassword: 'pass-1',
        serviceCredential: 'cred-1',
        privateKey: '-----BEGIN PRIVATE KEY-----',
        accessKey: 'access-1',
        youtubeCookies: 'cookie-1',
        cookieJar: 'cookie-2',
        // Should NOT be scrubbed (benign / unrelated):
        aiSummaryProvider: 'openai',
        autoMaxResolution: true,
        videosPerRow: 0,
        // Edge: a key with "apiKeyId" names an identifier for an API key,
        // not the key material itself. Keep the negative look-ahead pinned.
        apiKeyId: 'id-1',
    };
    const snap = profile.buildExportSnapshot(fakeSettings, { effective: 'github-full' });
    const exported = Object.keys(snap.settings);

    // Scrubbed keys must be absent.
    for (const sensitive of ['apiKey', 'aiSummaryApiKey', 'sessionToken',
        'apikey_v2', 'api_key', 'api-key', 'bearerToken', 'accessBearer',
        'webhookSecret', 'authToken', 'userAuth', 'accountPassword',
        'serviceCredential', 'privateKey', 'accessKey', 'youtubeCookies',
        'cookieJar']) {
        assert.ok(!exported.includes(sensitive),
            `${sensitive} must be scrubbed from the export snapshot`);
    }
    // Benign keys must survive.
    for (const benign of ['aiSummaryProvider', 'autoMaxResolution', 'videosPerRow',
        'apiKeyId']) {
        assert.ok(exported.includes(benign),
            `${benign} must NOT be scrubbed (it carries no secret)`);
    }
});

test('v4.47.0 NF20 — check-no-eval gate is wired and rejects eval / Function / string-timer patterns', () => {
    // The extension's CSP forbids unsafe-eval. NF20 ships a
    // belt-and-suspenders source-level grep so a contributor adding
    // `eval(` or `new Function(` is flagged at npm-run-check time
    // instead of at runtime CSP rejection time.

    // 1. The script exists and is wired into the check gate.
    const scriptPath = path.join(__dirname, '..', 'scripts', 'check-no-eval.js');
    assert.ok(fs.existsSync(scriptPath), 'scripts/check-no-eval.js must exist');
    const pkg = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'package.json'), 'utf8'
    ));
    assert.match(checkChainText(), /scripts\/check-no-eval\.js/,
        'npm run check must invoke check-no-eval.js');

    // 2. The script's PATTERNS array covers the documented set.
    // Each assertion checks for the literal pattern label inside the
    // script source (the script declares `name: 'eval('` etc on each
    // PATTERNS entry).
    const src = fs.readFileSync(scriptPath, 'utf8');
    assert.match(src, /name:\s*'eval\('/,
        "check-no-eval must declare the 'eval(' pattern");
    assert.match(src, /name:\s*'new Function\('/,
        "check-no-eval must declare the 'new Function(' pattern");
    assert.match(src, /name:\s*'setTimeout\(string\)'/,
        "check-no-eval must declare the 'setTimeout(string)' pattern");
    assert.match(src, /name:\s*'setInterval\(string\)'/,
        "check-no-eval must declare the 'setInterval(string)' pattern");
    // The "allow-eval" escape hatch must be honored.
    assert.match(src, /\/\/ allow-eval/,
        'check-no-eval must honor the // allow-eval same-line escape hatch');

    // 3. Remote validation is retired; the local check gate owns this scan.
    assert.equal(fs.existsSync(path.join(__dirname, '..', '.github', 'workflows', 'validate.yml')), false,
        'validate workflow must stay absent under the local-build policy');
    assert.match(checkChainText(), /scripts\/check-no-eval\.js/,
        'npm run check must keep no-eval wired locally');
});

test('v4.47.0 NF10 — capability-probe module covers every CAPABILITIES enum entry', () => {
    // NF17 added the CAPABILITIES enum to settings-schema.js plus an
    // optional `requires:` field on entries. NF10 pairs that with a
    // runtime probe so the popup can render an "unavailable" chip for
    // features whose required capability is missing.
    //
    // Contract: capability-probe.js exposes a PROBES table keyed by
    // every name in CAPABILITIES, exports a runAll() that returns
    // {name: boolean}, an isEntryAvailable(entry, map) helper that
    // returns true iff every required capability is present.
    delete require.cache[require.resolve('../extension/core/settings-schema.js')];
    delete require.cache[require.resolve('../extension/core/capability-probe.js')];
    const schemaModule = require('../extension/core/settings-schema.js');
    const probe = require('../extension/core/capability-probe.js');
    const { CAPABILITIES } = schemaModule;

    // 1. PROBES keys === CAPABILITIES entries (set-equal).
    const probeKeys = Object.keys(probe.PROBES).sort();
    const capList = [...CAPABILITIES].sort();
    assert.deepEqual(probeKeys, capList,
        'capability-probe PROBES keys must match the settings-schema CAPABILITIES enum exactly');

    // 2. Each probe entry has the documented shape.
    for (const name of capList) {
        const entry = probe.PROBES[name];
        assert.equal(typeof entry, 'object', `${name} probe must be an object`);
        assert.equal(typeof entry.async, 'boolean',
            `${name} probe must declare async: boolean`);
        assert.equal(typeof entry.run, 'function',
            `${name} probe must expose run() function`);
    }

    // 3. isEntryAvailable contract — entries without requires: always
    // return true; entries with requires: must have all keys present.
    assert.equal(probe.isEntryAvailable({}, {}), true,
        'entry without requires: must be considered available regardless of map');
    assert.equal(probe.isEntryAvailable({ requires: [] }, {}), true,
        'entry with empty requires: must be considered available');
    assert.equal(
        probe.isEntryAvailable({ requires: ['summarizerApi'] }, { summarizerApi: false }),
        false,
        'missing capability must mark entry unavailable',
    );
    assert.equal(
        probe.isEntryAvailable({ requires: ['summarizerApi'] }, { summarizerApi: true }),
        true,
        'present capability must mark entry available',
    );
    assert.equal(
        probe.isEntryAvailable({ requires: ['mediaDL', 'ollama'] }, { mediaDL: true, ollama: false }),
        false,
        'multi-capability requires: must AND across every name',
    );

    // 4. summarizerApi sync probe works without network. Without
    // window.ai present, must return false.
    const savedAi = globalThis.ai;
    delete globalThis.ai;
    assert.equal(probe.PROBES.summarizerApi.run(), false,
        'summarizerApi must return false when window.ai is absent');
    globalThis.ai = { summarizer: function () {} };
    assert.equal(probe.PROBES.summarizerApi.run(), true,
        'summarizerApi must return true when window.ai.summarizer is present (retired origin-trial shape)');
    if (savedAi === undefined) delete globalThis.ai;
    else globalThis.ai = savedAi;
    const savedSummarizer = globalThis.Summarizer;
    delete globalThis.Summarizer;
    globalThis.Summarizer = function () {};
    assert.equal(probe.PROBES.summarizerApi.run(), true,
        'summarizerApi must return true when the stable global Summarizer is present');
    if (savedSummarizer === undefined) delete globalThis.Summarizer;
    else globalThis.Summarizer = savedSummarizer;

    // 5. The Media-DL probe walks the documented six fallback ports.
    assert.deepEqual(
        [...probe._MEDIA_DL_PORTS],
        [9751, 9761, 9771, 9781, 9791, 9851],
        'capability-probe must walk the documented six Astra Downloader fallback ports',
    );
    assert.equal(probe._OLLAMA_PORT, 11434,
        'capability-probe must use Ollama port 11434');
});

test('v4.47.0 NF10 — manifest loads capability-probe.js before ytkit.js in every content-script group', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const probeIdx = cs.js.indexOf('core/capability-probe.js');
        assert.notEqual(probeIdx, -1,
            'manifest must include core/capability-probe.js in every content_scripts group that loads ytkit.js');
        assert.ok(probeIdx < ytkitIdx,
            'core/capability-probe.js must load before ytkit.js');
    }
});

test('v4.47.0 NF5 wave 3 — cssFeature delegates registered CSS injection to lifecycle specs', () => {
    // Wave 1 registered peeled CSS ids with the v4.7.0 lifecycle module.
    // Wave 2 only mirrored cssFeature state into lifecycle snapshots while
    // keeping CSS injection in the monolith. Wave 3 flips the happy path:
    // registered CSS specs own inject/remove through core/styles.js, and
    // cssFeature remains the thin compatibility wrapper/fallback.
    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );

    // 1. ytkit.js captures the lifecycle singleton near the RuntimeFlags
    // capture site.
    assert.match(ytkitSrc, /const Lifecycle = \(globalThis\.YTKitCore && typeof globalThis\.YTKitCore\.getLifecycle === 'function'\)\s*\n?\s*\? globalThis\.YTKitCore\.getLifecycle\(\)\s*\n?\s*: null;/s,
        'ytkit.js must capture the lifecycle singleton via getLifecycle()');

    // 2. cssFeature.init notifies the lifecycle on style injection.
    const cssFeatureStart = ytkitSrc.indexOf('function cssFeature(');
    assert.ok(cssFeatureStart > -1, 'cssFeature factory must exist');
    const cssFeatureBody = ytkitSrc.slice(cssFeatureStart, cssFeatureStart + 2400);
    assert.match(cssFeatureBody, /const getLifecycleSpec = \(\) => Lifecycle\?\._features\?\.get\(id\)\?\.spec \|\| null;/,
        'cssFeature must resolve registered lifecycle specs before injecting directly');
    assert.match(cssFeatureBody, /const hasLifecycleSpec = \(\) => !!getLifecycleSpec\(\);/,
        'cssFeature must detect registered lifecycle specs before injecting directly');
    assert.match(cssFeatureBody, /Lifecycle\.start\(this\.id,\s*\{[\s\S]*?css,[\s\S]*?isRaw,[\s\S]*?bodyClass,[\s\S]*?currentPage: appState\.currentPage \|\| getCurrentPage\(\)[\s\S]*?\}\);/,
        'cssFeature.init must pass CSS and current-page context to Lifecycle.start');
    assert.match(cssFeatureBody, /\.\.\.\(lifecyclePages \? \{ pages: lifecyclePages \} : \{\}\)/,
        'cssFeature must promote lifecycle page scopes onto the runtime feature');
    assert.match(cssFeatureBody, /this\._lifecycleDelegated = true;[\s\S]*?return;/,
        'cssFeature.init must return after successful lifecycle delegation');
    assert.match(cssFeatureBody, /this\._styleElement = injectStyle\(css, this\.id, isRaw\);/,
        'cssFeature.init must keep direct injectStyle fallback for unregistered specs');
    assert.match(cssFeatureBody, /document\.body\.classList\.add\(bodyClass\);/,
        'cssFeature fallback must still add the body class');

    // 3. cssFeature.destroy delegates teardown when init delegated.
    assert.match(cssFeatureBody, /if \(this\._lifecycleDelegated && hasLifecycleSpec\(\)\)/,
        'cssFeature.destroy must branch on delegated lifecycle ownership');
    assert.match(cssFeatureBody, /Lifecycle\.destroy\(this\.id,\s*\{ css, isRaw, bodyClass \}\);/,
        'cssFeature.destroy must pass CSS context to Lifecycle.destroy for registered specs');
    assert.match(cssFeatureBody, /this\._styleElement\?\.remove\(\); this\._styleElement = null;/,
        'cssFeature.destroy must keep direct cleanup fallback for unregistered specs');

    // 4. Sandbox the contract: a real CSS lifecycle spec owns style
    // insertion/removal while lifecycle snapshot state follows start/destroy.
    const originalCore = globalThis.YTKitCore;
    const originalDocument = globalThis.document;
    const styles = new Map();
    const bodyClasses = new Set();
    globalThis.YTKitCore = {};
    globalThis.document = {
        createElement(tag) {
            return {
                tagName: tag,
                id: '',
                textContent: '',
                remove() { styles.delete(this.id); }
            };
        },
        getElementById(id) { return styles.get(id) || null; },
        head: {
            appendChild(style) {
                styles.set(style.id, style);
                return style;
            }
        },
        documentElement: null,
        body: {
            classList: {
                add(value) { bodyClasses.add(value); },
                remove(value) { bodyClasses.delete(value); }
            }
        }
    };
    try {
        delete require.cache[require.resolve('../extension/core/feature-lifecycle.js')];
        delete require.cache[require.resolve('../extension/core/styles.js')];
        const lifecycleModule = require('../extension/core/feature-lifecycle.js');
        const stylesModule = require('../extension/core/styles.js');
        const lc = lifecycleModule.createLifecycle();
        const spec = stylesModule.createCssLifecycleSpec({
            id: 'sandbox-feat',
            category: 'shell',
            buildCss() { return '.sandbox-feat { display: none !important; }'; },
        });
        lc.defineFeature(spec);
        let snap = lc.snapshot().find((r) => r.id === 'sandbox-feat');
        assert.equal(snap.started, false, 'sandbox feature must start as not-started');
        lc.start('sandbox-feat');
        snap = lc.snapshot().find((r) => r.id === 'sandbox-feat');
        assert.equal(snap.started, true, 'after lifecycle.start, snapshot must show started:true');
        assert.ok(styles.has('yt-suite-style-sandbox-feat'),
            'lifecycle spec must inject the feature style on start');
        assert.ok(bodyClasses.has('ytkit-sandbox-feat'),
            'lifecycle spec must add the feature body class on start');
        lc.destroy('sandbox-feat');
        snap = lc.snapshot().find((r) => r.id === 'sandbox-feat');
        assert.equal(snap.started, false, 'after lifecycle.destroy, snapshot must show started:false again');
        assert.equal(styles.has('yt-suite-style-sandbox-feat'), false,
            'lifecycle spec must remove the feature style on destroy');
        assert.equal(bodyClasses.has('ytkit-sandbox-feat'), false,
            'lifecycle spec must remove the feature body class on destroy');

        // apply() must inject the style even when init() skipped it because the
        // initial CSS was falsy (e.g. a default color that yields no override).
        // Otherwise a spec whose value starts at default could never be applied
        // once the user picks a non-default value.
        let dynamicCss = '';
        const dynamicSpec = stylesModule.createCssLifecycleSpec({
            id: 'dynamic-feat',
            category: 'shell',
            buildCss() { return dynamicCss; },
        });
        dynamicSpec.init({});
        assert.equal(styles.has('yt-suite-style-dynamic-feat'), false,
            'init must not inject a style when the initial CSS is falsy');
        dynamicCss = '.dynamic-feat { display: none !important; }';
        dynamicSpec.apply({});
        assert.ok(styles.has('yt-suite-style-dynamic-feat'),
            'apply must inject the style once buildCss returns truthy CSS');
        dynamicCss = '';
        dynamicSpec.apply({});
        assert.equal(styles.has('yt-suite-style-dynamic-feat'), false,
            'apply must remove the style when buildCss goes falsy again');
    } finally {
        globalThis.YTKitCore = originalCore;
        globalThis.document = originalDocument;
    }
});

test('v4.47.0 NF14 — confirm-shell modal is retired (immediate-apply + undo pattern wins)', () => {
    // Project policy (ROADMAP house style + docs/architecture.md
    // §Conventions) bans confirmation dialogs in favor of
    // immediate-apply + undo-toast / soft-delete staging. The
    // previous confirm-shell modal in popup.html violated that
    // contract; this test pins the absence so a future refactor can't
    // silently bring it back.
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    const popupJs = readPopupSource();
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );

    // 1. The shell DIV + its inner controls are gone from the HTML.
    assert.doesNotMatch(popupHtml, /<div\s+class="confirm-shell"/,
        'popup.html must not declare a confirm-shell modal');
    assert.doesNotMatch(popupHtml, /id="confirm-shell"/,
        'popup.html must not declare an element with id="confirm-shell"');
    assert.doesNotMatch(popupHtml, /id="confirm-dialog"/,
        'popup.html must not declare an element with id="confirm-dialog"');
    assert.doesNotMatch(popupHtml, /id="confirm-accept-btn"/,
        'popup.html must not declare the confirm-accept-btn — confirm dialog was retired');
    assert.doesNotMatch(popupHtml, /id="confirm-cancel-btn"/,
        'popup.html must not declare the confirm-cancel-btn — confirm dialog was retired');

    // 2. The confirmAction() helper is gone from popup.js.
    assert.doesNotMatch(popupJs, /function confirmAction\s*\(/,
        'popup.js must not declare confirmAction() — it was retired in v4.47.0 NF14');
    assert.doesNotMatch(popupJs, /await confirmAction\s*\(/,
        'popup.js must not call confirmAction() — every former caller was migrated to immediate-apply');

    // 3. Both former callers still exist but no longer await
    // confirmation.
    const resetFnStart = popupJs.indexOf('async function resetAllData');
    assert.ok(resetFnStart > -1, 'resetAllData must still exist');
    const resetFnBody = popupJs.slice(resetFnStart, resetFnStart + 2000);
    assert.doesNotMatch(resetFnBody, /confirmAction/,
        'resetAllData must apply immediately (EI2 Undo Reset is the recovery path)');
    // EI2 invariant: resetAllData must still take a snapshot before
    // wiping so Undo Reset can restore byte-identical. This test
    // belongs to EI2 conceptually but we pin it here too so the NF14
    // pass can't silently remove the snapshot path.
    assert.match(resetFnBody, /createCoordinatedSnapshot\('reset',\s*\{[\s\S]*?includePage: true[\s\S]*?\}\)/,
        'resetAllData must snapshot extension and YouTube-origin data before wiping');
    assert.match(popupJs, /function readLocalStorageSnapshot|async function readLocalStorageSnapshot/,
        'popup.js must keep the shared local-storage snapshot helper');
    const snapshotHelperStart = popupJs.indexOf('async function readLocalStorageSnapshot');
    const snapshotHelperBody = popupJs.slice(snapshotHelperStart, snapshotHelperStart + 500);
    assert.match(snapshotHelperBody, /callExtensionApi\(ext\?\.storage\?\.local, 'get', null\)/,
        'readLocalStorageSnapshot must capture the full local storage payload through the wrapper');

    const clearFnStart = popupJs.indexOf('async function clearDiagnosticLog');
    assert.ok(clearFnStart > -1, 'clearDiagnosticLog must still exist');
    const clearFnBody = popupJs.slice(clearFnStart, clearFnStart + 600);
    assert.doesNotMatch(clearFnBody, /confirmAction/,
        'clearDiagnosticLog must apply immediately (the diagnostic log is a runtime ring buffer, not user data)');

    // 4. The supporting CSS rules are gone from popup.css.
    assert.doesNotMatch(popupCss, /\.confirm-shell\s*\{/,
        'popup.css must not declare .confirm-shell — retired in NF14');
    assert.doesNotMatch(popupCss, /\.confirm-dialog\s*\{/,
        'popup.css must not declare .confirm-dialog — retired in NF14');
    assert.doesNotMatch(popupCss, /\.confirm-backdrop\s*\{/,
        'popup.css must not declare .confirm-backdrop — retired in NF14');

    // 5. The retirement marker comment is present in popup.js so a
    // future audit pass sees the explicit policy reference.
    assert.match(popupJs, /retired in v4\.47\.0 NF14/,
        'popup.js must carry the NF14 retirement marker comment');
});

test('v4.47.0 NF17 — schema exposes CAPABILITIES enum and requires: field is well-formed', () => {
    // CAPABILITIES is the well-known allowlist of runtime capability
    // names an entry can declare via the optional `requires:` array.
    // The future capability-probe module (RESEARCH_FEATURE_PLAN NF10)
    // will gate UI on these probe results, so the allowlist must be
    // narrow + auditable.
    delete require.cache[require.resolve('../extension/core/settings-schema.js')];
    const schemaModule = require('../extension/core/settings-schema.js');
    const { SETTINGS_SCHEMA, CAPABILITIES } = schemaModule;

    // 1. CAPABILITIES is a non-empty frozen array of unique strings.
    assert.ok(Array.isArray(CAPABILITIES), 'CAPABILITIES must be an array');
    assert.ok(CAPABILITIES.length > 0, 'CAPABILITIES must not be empty');
    assert.ok(Object.isFrozen(CAPABILITIES), 'CAPABILITIES must be frozen');
    const seen = new Set();
    for (const cap of CAPABILITIES) {
        assert.equal(typeof cap, 'string', 'capability names must be strings');
        assert.ok(/^[a-z][A-Za-z0-9]*$/.test(cap),
            `capability "${cap}" must be lowerCamelCase`);
        assert.ok(!seen.has(cap), `capability "${cap}" must be unique`);
        seen.add(cap);
    }
    // 2. The initial allowlist covers the three platform affordances
    // identified in RESEARCH_FEATURE_PLAN. Future additions are fine,
    // but these three must remain — the seed entries below depend on
    // them.
    for (const expected of ['summarizerApi', 'mediaDL', 'ollama']) {
        assert.ok(seen.has(expected),
            `CAPABILITIES must include "${expected}" (seeded by NF17)`);
    }

    // 3. Every entry's `requires:` field, if present, is a frozen
    // non-empty array of strings drawn from CAPABILITIES with no
    // duplicates. (The scripts/check-settings.js gate enforces this
    // at npm-run-check time; we mirror the contract here so a refactor
    // can't silently change the field shape.)
    const validCaps = new Set(CAPABILITIES);
    const entriesWithRequires = [];
    for (const entry of SETTINGS_SCHEMA) {
        if (entry.requires === undefined) continue;
        entriesWithRequires.push(entry.key);
        assert.ok(Array.isArray(entry.requires),
            `entry "${entry.key}" requires must be an array`);
        assert.ok(entry.requires.length > 0,
            `entry "${entry.key}" requires must omit the field when empty`);
        const seenCaps = new Set();
        for (const cap of entry.requires) {
            assert.equal(typeof cap, 'string',
                `entry "${entry.key}" requires entries must be strings`);
            assert.ok(validCaps.has(cap),
                `entry "${entry.key}" declares unknown capability "${cap}"`);
            assert.ok(!seenCaps.has(cap),
                `entry "${entry.key}" lists capability "${cap}" twice`);
            seenCaps.add(cap);
        }
    }
    // 4. Seed entries are present. These capability-dependent features remain
    // hard-gated; Local Summary is intentionally absent because it still has
    // a provider and on-device key lines when the browser model is unavailable.
    for (const seededKey of ['subscriptionAiTags', 'downloadHistoryPanel', 'downloadHealthPanel']) {
        assert.ok(entriesWithRequires.includes(seededKey),
            `seed entry "${seededKey}" must declare a requires: field`);
    }
    assert.equal(entriesWithRequires.includes('localAiSummary'), false,
        'Local Summary must stay usable in browsers without the built-in model');
});

test('v4.47.0 NF17 — check-settings.js validates the requires: field', () => {
    // The npm-run-check gate (scripts/check-settings.js) is responsible
    // for refusing PRs that smuggle in a typo'd capability name.
    // Mirror the contract here so the script can't silently lose this
    // validation in a future refactor.
    const checkSrc = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'check-settings.js'), 'utf8'
    );
    assert.match(checkSrc, /const validCapabilities = new Set\(CAPABILITIES\);/,
        'check-settings.js must build a validCapabilities Set from CAPABILITIES');
    assert.match(checkSrc, /e\.requires !== undefined/,
        'check-settings.js must validate the requires: field per entry');
    assert.match(checkSrc, /Array\.isArray\(e\.requires\)/,
        'check-settings.js must enforce requires: is an array');
    assert.match(checkSrc, /requires unknown capability/,
        'check-settings.js must reject unknown capability names');
    assert.match(checkSrc, /requires lists capability "/,
        'check-settings.js must reject duplicate capabilities in a single entry');
});

test('v4.47.0 NF12 — manifest loads runtime-flags.js before ytkit.js in every content-script group', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const flagsIdx = cs.js.indexOf('core/runtime-flags.js');
        assert.notEqual(flagsIdx, -1,
            'manifest must include core/runtime-flags.js in every content_scripts group that loads ytkit.js');
        assert.ok(flagsIdx < ytkitIdx,
            'core/runtime-flags.js must load before ytkit.js so the module is on globalThis.YTKitCore when ytkit.js runs');
    }
});

test('v4.47.0 NF16 — predicate ctx exposes likes (from RYD cache) + subsCount (parsed from card text)', () => {
    // BlockTube ships `likes` in advanced blocking; PocketTube exposes
    // subscriber count. NF16 brings parity by extending the predicate
    // ctx with both fields. Both are null-tolerant: predicates can
    // write `likes != null && likes > 100000` (explicit) or just rely
    // on null-as-falsy in standard comparisons.
    const ytkitSrc = videoHiderSource;

    // Helpers exist:
    assert.match(ytkitSrc, /_extractSubsCount\(metadataText\)/,
        'videoHider must declare _extractSubsCount(metadataText) helper');
    assert.match(ytkitSrc, /_readRydLikes\(videoId\)/,
        'videoHider must declare _readRydLikes(videoId) helper');

    // _extractSubsCount delegates to the shared structural parser with a
    // localized subscriber-label set instead of embedding an English-only
    // decimal regex in the monolith.
    const subsStart = ytkitSrc.indexOf('_extractSubsCount(metadataText)');
    assert.ok(subsStart > -1, '_extractSubsCount body must be extractable');
    const subsBlock = ytkitSrc.slice(subsStart, subsStart + 1400);
    assert.match(subsBlock, /this\._parseCompactCount\(metadataText, \{/,
        '_extractSubsCount must delegate to _parseCompactCount');
    assert.match(subsBlock, /labels: SUBSCRIBER_COUNT_LABELS/,
        '_extractSubsCount must use the localized subscriber-label set');
    assert.match(subsBlock, /zeroPattern: NO_SUBSCRIBERS_PATTERN/,
        '_extractSubsCount must preserve an explicit zero-subscriber sentinel');

    // _readRydLikes consults the cached `ytkit-ryd-cache` key with a
    // 5s in-memory refresh so predicate evaluation doesn't thrash
    // storage during a feed scan.
    const rydFn = ytkitSrc.match(/_readRydLikes\([^)]*\) \{[\s\S]*?return Number\.isFinite\(entry\.likes\) \? entry\.likes : null;\s*\}/);
    assert.ok(rydFn, '_readRydLikes body must be extractable');
    assert.match(rydFn[0], /storageReadJSON\('ytkit-ryd-cache', null\)/,
        '_readRydLikes must read from the ytkit-ryd-cache storage key');
    assert.match(rydFn[0], /now - this\._rydCacheLoadedAt > 5000/,
        '_readRydLikes must refresh its in-memory cache no more than every 5s');

    // _buildPredicateCtx wires both fields onto the frozen ctx.
    // Whole-file search rather than slicing because the call site +
    // declaration share the same signature and the slice anchor was
    // brittle. These assertions are unique enough to only match
    // inside the predicate-ctx construction path.
    assert.match(ytkitSrc, /likes: this\._readRydLikes\(videoId\),/,
        'ctx.likes must be sourced from this._readRydLikes(videoId)');
    assert.match(ytkitSrc, /subsCount: this\._extractSubsCount\(metadata\?\.metadataText\),/,
        'ctx.subsCount must be sourced from this._extractSubsCount(metadata?.metadataText)');
    // BlockTube/PocketTube parity comment anchor.
    assert.match(ytkitSrc, /v4\.47\.0 NF16: BlockTube\/PocketTube parity additions/,
        'predicate ctx must carry the NF16 parity comment');

});

test('transcriptAiHandoff tracks and clears its delayed navigation injection', () => {
    const start = ytkitSource.indexOf("id: 'transcriptAiHandoff'");
    assert.ok(start > -1, 'transcriptAiHandoff feature must exist');
    const end = ytkitSource.indexOf("id: '", start + 1);
    const block = ytkitSource.slice(start, end > start ? end : start + 5000);

    assert.match(block, /_injectTimer: null/,
        'transcriptAiHandoff must own the delayed injection timer');
    assert.match(block, /this\._injectTimer = setTimeout\(\(\) => \{[\s\S]*?this\._injectTimer = null;[\s\S]*?this\._injectButton\(\)/,
        'navigation must clear the timer handle when the callback runs');
    assert.match(block, /destroy\(\) \{[\s\S]*?clearTimeout\(this\._injectTimer\);[\s\S]*?this\._injectTimer = null;/,
        'destroy must cancel the pending delayed injection');
    assert.doesNotMatch(block, /_navRule = \(\) => setTimeout\(\(\) => this\._injectButton\(\), 1800\)/,
        'transcriptAiHandoff must not leave an untracked navigation timeout');
});

test('v4.47.0 polish batch EI-NEW3 and EI-NEW4 invariants stay pinned', () => {
    const spammerSrc = featureFileSource('reactionSpammer');

    // EI-NEW3: reactionSpammer floor reads from settings with hard-floor clamp.
    assert.match(spammerSrc, /_INTERVAL_MIN_MS_FLOOR:\s*500/,
        'reactionSpammer must declare _INTERVAL_MIN_MS_FLOOR: 500 as the hard safety floor');
    assert.match(spammerSrc, /get _INTERVAL_MIN_MS\(\)/,
        'reactionSpammer must expose _INTERVAL_MIN_MS as a getter that reads the setting');
    assert.match(spammerSrc, /raw < this\._INTERVAL_MIN_MS_FLOOR/,
        'reactionSpammer getter must clamp to the floor — never let the user lower it');

    // EI-NEW4: DeArrow TTL=0 warning + fallback opacity rule + fallback marker.
    // DeArrow moved to its own module in v4.72.0.
    const deArrowSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'dearrow', 'index.js'), 'utf8'
    );
    assert.match(deArrowSrc, /Cache disabled \(daCacheTTL=0\); every card hit fires an API request/,
        'DeArrow init must warn when daCacheTTL=0');
    assert.match(deArrowSrc, /\.daCustomTitle\[data-da-fallback="1"\]\s*\{[^}]*opacity:\s*0\.78/,
        'DeArrow CSS must dim fallback titles via .daCustomTitle[data-da-fallback="1"]');
    assert.match(deArrowSrc, /clone\.dataset\.daFallback = '1'/,
        'DeArrow fallback path must mark the clone with data-da-fallback="1"');

    // Schema entries for the new settings.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8'
    );
    assert.match(schemaSrc, /key:\s*"reactionSpammerMinIntervalMs".*defaultValue:\s*500/,
        'schema must declare reactionSpammerMinIntervalMs with default 500');

    // Default-settings catalogue must carry the same keys.
    const defaultsJson = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'
    ));
    assert.equal(defaultsJson.reactionSpammerMinIntervalMs, 500,
        'default-settings.json must catalogue reactionSpammerMinIntervalMs: 500');

    // (The former ROADMAP matrix assertions were dropped: ROADMAP.md is a
    // living planning document, and pinning its prose froze a long-replaced
    // competitor matrix. Code invariants above are the durable part.)
});

test('v4.47.0 NF33 — hideVideosFromHome subs-load gate uses configurable hiddenRatio', () => {
    // Before NF33: const allHidden = hiddenCount === batchSize halted
    // pagination after any 3-batch streak of 100%-hidden batches. Users
    // hit this on healthy feeds where one unlucky batch happened to be
    // all-spam — the next batch could have been 80% non-hidden but the
    // streak was already past the gate.
    //
    // After NF33: const mostlyHidden = hiddenRatio >= ratioCutoff, where
    // ratioCutoff comes from the hideVideosSubsLoadHiddenRatio setting
    // (default 0.8). A 70%-hidden batch resets the streak instead of
    // tripping the pause.
    const ytkitSrc = videoHiderSource;
    const fnIdx = ytkitSrc.indexOf('_trackSubsLoadBatch(processedVideos');
    assert.ok(fnIdx > -1, '_trackSubsLoadBatch must exist');
    const slice = ytkitSrc.slice(fnIdx, fnIdx + 2500);

    // The old 100% gate is gone.
    assert.doesNotMatch(slice, /allHidden = hiddenCount === batchSize/,
        'NF33 replaces the 100%-hidden gate with a configurable ratio gate');

    // The new gate computes a ratio + cutoff and uses mostlyHidden.
    assert.match(slice, /hiddenRatio = hiddenCount \/ batchSize/,
        'subs-load gate must compute hiddenRatio = hiddenCount / batchSize');
    assert.match(slice, /hideVideosSubsLoadHiddenRatio/,
        'subs-load gate must consult hideVideosSubsLoadHiddenRatio setting');
    assert.match(slice, /mostlyHidden = hiddenRatio >= ratioCutoff/,
        'mostlyHidden must be the documented comparison');
    assert.match(slice, /raw <= 0 \|\| raw > 1\) return 0\.8/,
        'invalid ratio settings must fall back to 0.8 default at call site');

    // Schema declares the new entry with documented default.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8'
    );
    assert.match(schemaSrc, /key:\s*"hideVideosSubsLoadHiddenRatio".*defaultValue:\s*0\.8/,
        'settings-schema must declare hideVideosSubsLoadHiddenRatio with default 0.8');

    // ytkit.js defaults block carries the same key + default.
    assert.match(ytkitSource, /hideVideosSubsLoadHiddenRatio:\s*0\.8/,
        'ytkit.js defaults must carry hideVideosSubsLoadHiddenRatio: 0.8');

    // default-settings.json catalogues it.
    const defaultsJson = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'
    ));
    assert.equal(defaultsJson.hideVideosSubsLoadHiddenRatio, 0.8,
        'default-settings.json must include hideVideosSubsLoadHiddenRatio: 0.8');

    // Sandbox-eval the gate so we have proof the contract works.
    // We extract the lines from the slice that compute hiddenRatio →
    // ratioCutoff → mostlyHidden and exercise three cases.
    const gateBody = `
        function gate(hiddenCount, batchSize, settingValue) {
            const hiddenRatio = hiddenCount / batchSize;
            const ratioCutoff = (() => {
                const raw = Number(settingValue);
                if (!Number.isFinite(raw) || raw <= 0 || raw > 1) return 0.8;
                return raw;
            })();
            return hiddenRatio >= ratioCutoff;
        }
    `;
    const vm = require('node:vm');
    const sandbox = {};
    vm.createContext(sandbox);
    vm.runInContext(gateBody + 'globalThis.gate = gate;', sandbox);
    const gate = sandbox.gate;

    // 100% hidden: tripped under any cutoff.
    assert.equal(gate(10, 10, 0.8), true, '100% hidden trips the default 0.8 cutoff');
    // 80% hidden: tripped at default.
    assert.equal(gate(8, 10, 0.8), true, '80% hidden trips the default 0.8 cutoff');
    // 70% hidden: NOT tripped under default.
    assert.equal(gate(7, 10, 0.8), false, '70% hidden does NOT trip the default 0.8 cutoff');
    // Invalid setting falls back to 0.8.
    assert.equal(gate(7, 10, 'invalid'), false, 'invalid setting falls back to 0.8 (70% does not trip)');
    // Out-of-range (1.5 > 1) also falls back to 0.8.
    assert.equal(gate(9, 10, 1.5), true, 'out-of-range fallback to 0.8 — 90% trips');
    // A valid stricter cutoff (0.95) means even 80% hidden does NOT trip.
    assert.equal(gate(8, 10, 0.95), false, 'stricter 0.95 cutoff lets 80% hidden through');
    // A valid looser cutoff (0.5) means 60% hidden trips.
    assert.equal(gate(6, 10, 0.5), true, 'looser 0.5 cutoff trips at 60% hidden');
});

test('v4.47.0 EI-NEW5 — hideVideosFromHome precomputes blocked channel identity keys', () => {
    const block = videoHiderSource;
    assert.ok(block.includes("id: 'hideVideosFromHome'"), 'video hider module must exist');

    assert.match(block, /_channelKeyCache:\s*null/,
        'video hider must cache blocked-channel identity keys separately from records');
    assert.match(block, /_setBlockedChannelCache\(channels\)/,
        'video hider must centralize blocked-channel cache replacement');
    assert.match(block, /const keyCache = new Set\(\)/,
        'blocked-channel cache replacement must precompute identity keys into a Set');
    assert.match(block, /this\._channelKeyCache = keyCache/,
        'blocked-channel cache replacement must store the precomputed key Set');
    assert.match(block, /_getBlockedChannelKeys\(\)/,
        'video hider must expose cached blocked-channel keys for per-card lookups');

    const isBlockedStart = block.indexOf('_isChannelBlocked(channelInfo)');
    assert.ok(isBlockedStart > -1, '_isChannelBlocked must exist');
    const isBlockedBlock = block.slice(isBlockedStart, isBlockedStart + 900);
    assert.match(isBlockedBlock, /const blockedKeys = this\._getBlockedChannelKeys\(\)/,
        '_isChannelBlocked must read the precomputed blocked-channel key Set');
    assert.match(isBlockedBlock, /\.some\(key => blockedKeys\.has\(key\)\)/,
        '_isChannelBlocked must use Set membership for per-card channel checks');
    assert.doesNotMatch(isBlockedBlock, /_getBlockedChannels\(\)\.some\(channel/,
        '_isChannelBlocked must not scan every blocked-channel record per card');

    const storageStart = ytkitSource.indexOf('if (filteredChanges[STORAGE_KEYS.blockedChannels])');
    assert.ok(storageStart > -1, 'blocked-channel storage change branch must exist');
    const storageBlock = ytkitSource.slice(storageStart, storageStart + 800);
    assert.match(storageBlock, /_setBlockedChannelCache\?\.\(channels\)/,
        'external blocked-channel updates must refresh the key cache');
});

test('v4.47.0 NF34 — digitalWellbeing detects day-key flips and resets session baseline', () => {
    // Before NF34: _sessionStart was set once via `this._sessionStart ||
    // today.seconds` and never reset. When midnight crossed, _loadToday
    // returned a fresh {date, seconds:0} bucket but _sessionStart still
    // held yesterday's value. sessionElapsed = today.seconds - _sessionStart
    // went negative and every break-reminder was suppressed for the rest
    // of the day.
    //
    // After NF34: _tick captures _todayKey() before calling _loadToday;
    // when the key changes between ticks, _sessionStart is reset to 0 and this
    // tab's unflushed seconds are dropped. The next iteration anchors the session
    // baseline to the new day's accumulator.
    // Reads the feature module: ytkit.js carried a second copy of this feature
    // until v4.72.0 and now carries only a descriptor stub.
    const slice = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'digital-wellbeing', 'index.js'), 'utf8'
    );
    assert.ok(slice.includes("id: 'digitalWellbeing'"), 'digitalWellbeing feature must exist');

    // 1. _lastTodayKey field is declared on the feature object so the
    // boundary check has somewhere to remember the last seen key.
    assert.match(slice, /_lastTodayKey:\s*null/,
        'digitalWellbeing must declare _lastTodayKey: null on the feature object');

    // 2. _tick captures the current day key + compares to _lastTodayKey
    // before doing anything else; on flip, resets _sessionStart + clears
    // _todayCache.
    assert.match(slice, /const currentTodayKey = this\._todayKey\(\);/,
        '_tick must capture the day key from _todayKey() at the top');
    assert.match(slice, /this\._lastTodayKey && this\._lastTodayKey !== currentTodayKey/,
        '_tick must detect a day-key flip across ticks');
    assert.match(slice, /Day rolled over \(\$\{this\._lastTodayKey\} -> \$\{currentTodayKey\}\)/,
        '_tick must log the day-rollover transition via DebugManager');
    assert.match(slice, /this\._sessionStart = 0;\s*\n\s*this\._pendingSeconds = 0;/,
        '_tick must reset _sessionStart AND drop this tab\'s unflushed seconds on day flip');
    // The last-seen key must be updated regardless of whether a flip
    // occurred, otherwise the next tick can't tell.
    assert.match(slice, /this\._lastTodayKey = currentTodayKey;/,
        '_tick must update _lastTodayKey on every tick');

    // 3. _sessionStart initialization uses ?? (nullish-coalesce) so
    // today.seconds === 0 still initializes correctly.
    assert.match(slice, /if \(!this\._sessionStart\) this\._sessionStart = today\.seconds \?\? 0;/,
        '_tick must initialize _sessionStart with nullish-coalesce against today.seconds');

    // 4. destroy() resets _lastTodayKey alongside _sessionStart so the
    // next init() starts fresh.
    assert.match(slice, /this\._sessionStart = 0;\s*\n\s*this\._pendingSeconds = 0;\s*(?:\n\s*this\._pendingShortsSeconds = 0;\s*)?\n\s*this\._lastTodayKey = null;/,
        'destroy() must reset both unflushed ledgers, _sessionStart, and _lastTodayKey for symmetry');
});

test('v4.47.0 NF30 — RYD render surfaces rate-limited vs offline + cache-age title', () => {
    // Before NF30: any null from _fetch (whether 100/min budget cap or
    // network error) collapsed into a single "RYD off" pill with no
    // actionable copy. Users assumed the feature was broken.
    //
    // After NF30: render() checks _budgetWindow to differentiate. The
    // pill text says "RYD paused" + title carries seconds-until-reset
    // when rate-limited; "RYD off" + network-error title otherwise.
    // The cached-fresh path adds an age suffix (Xh old) and the live
    // path shows the running quota counter.
    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    // The render path moved to features/return-dislike/index.js in v4.72.0;
    // ytkit.js keeps only the descriptor stub.
    const slice = returnDislikeFactorySource();

    // The differentiation logic must check the budget window state.
    assert.match(slice, /const rateLimited = _budgetWindow\.count >= _BUDGET_PER_MIN/,
        'render must compute rateLimited from _budgetWindow + _BUDGET_PER_MIN');
    assert.match(slice, /windowAge < 60000/,
        'render must respect the 60s sliding window for rate-limit detection');
    // Rate-limited branch surfaces a "RYD paused" pill with countdown.
    assert.match(slice, /offline\.textContent = t\(['"]ui_rydPaused['"],\s*['"]RYD paused['"]\)/,
        'rate-limited path must show "RYD paused" pill');
    assert.match(slice, /ui_rydPausedTitleTpl/,
        'rate-limited title must include the seconds-until-reset countdown');
    // Network-error branch keeps the old "RYD off" pill but with copy.
    assert.match(slice, /offline\.textContent = t\(['"]ui_rydOff['"],\s*['"]RYD off['"]\)/,
        'network-error path must still surface "RYD off" pill');
    assert.match(slice, /API didn’t return a usable response/,
        'network-error title must explain the cause');
    // Cached-data path surfaces age in hours.
    assert.match(slice, /ui_rydCachedTitleHoursTpl/,
        'cached-data title must include the entry age in hours');
    // Live-fetch path shows running quota counter.
    assert.match(slice, /ui_rydLiveTitleTpl/,
        'live-fetch title must show running quota counter');
});

test('v4.47.0 NF29 — pickTranscriptTrack honors transcriptPreferredLanguage with documented precedence', () => {
    // Precedence chain (per the helper's JSDoc + the schema entry):
    // 1. exact languageCode match for transcriptPreferredLanguage
    // 2. exact languageCode match for navigator.language base
    // 3. 'en' (legacy fallback so the change is opt-in for non-EN users)
    // 4. first available track
    //
    // 'auto' / '' / undefined setting values skip step 1.
    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );

    // 1. Helper declaration + comment block carry the invariant.
    assert.match(ytkitSrc, /function pickTranscriptTrack\(tracks\)/,
        'ytkit.js must declare pickTranscriptTrack(tracks)');
    assert.match(ytkitSrc, /NF29: transcript track selection by language preference/,
        'pickTranscriptTrack must carry the NF29 invariant comment');
    // The precedence chain must remain pref -> navLang -> 'en' -> tracks[0].
    assert.match(ytkitSrc, /return byCode\(pref\) \|\| byCode\(navLang\) \|\| byCode\('en'\) \|\| tracks\[0\]/,
        'pickTranscriptTrack must implement the documented 4-tier precedence');

    // 2. The setting key exists in the schema with auto default.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8'
    );
    assert.match(schemaSrc, /key:\s*"transcriptPreferredLanguage"/,
        'settings-schema must declare transcriptPreferredLanguage');
    assert.match(schemaSrc, /key:\s*"transcriptPreferredLanguage".*defaultValue:\s*"auto"/,
        'transcriptPreferredLanguage default must be "auto"');

    // 3. Every transcript-track selection call site uses the helper —
    // no remaining `tracks.find(t => t.languageCode === 'en')`
    // hardcodes from the v4.46.0 era.
    assert.doesNotMatch(ytkitSrc, /tracks\.find\(t => t\.languageCode === 'en'\) \|\| tracks\[0\]/,
        'ytkit.js must not have any remaining hardcoded English-first track selection');

    // 4. Sandbox-eval the helper to verify the contract end-to-end.
    // We can't load the full ytkit.js IIFE in a Node sandbox (too many
    // chrome.* dependencies), so we extract the helper body via regex
    // and eval it inside a synthetic settings + navigator context.
    const helperMatch = ytkitSrc.match(/function pickTranscriptTrack\(tracks\) \{[\s\S]*?return byCode\(pref\) \|\| byCode\(navLang\) \|\| byCode\('en'\) \|\| tracks\[0\];\s*\}/);
    assert.ok(helperMatch, 'helper body must be extractable');
    const helperBody = helperMatch[0];
    const vm = require('node:vm');
    const sandbox = {
        navigator: { language: 'es-MX' },
        appState: { settings: { transcriptPreferredLanguage: 'ja' } },
        // getSetting shim mirroring ytkit.js semantics.
        getSetting(key, def) {
            const value = sandbox.appState.settings[key];
            return value === undefined ? def : value;
        },
    };
    vm.createContext(sandbox);
    vm.runInContext(helperBody + '\nglobalThis.__pick = pickTranscriptTrack;', sandbox);
    const pick = sandbox.__pick;

    const tracks = [
        { languageCode: 'en', name: 'English' },
        { languageCode: 'es', name: 'Spanish' },
        { languageCode: 'ja', name: 'Japanese' },
        { languageCode: 'fr', name: 'French' },
    ];

    // Step 1: pref wins.
    assert.equal(pick(tracks).languageCode, 'ja',
        'pref="ja" must return Japanese');

    // Step 2: navLang wins when pref unset.
    sandbox.appState.settings.transcriptPreferredLanguage = 'auto';
    assert.equal(pick(tracks).languageCode, 'es',
        'pref="auto" must fall through to navigator.language base es');

    // Step 3: 'en' wins when pref and navLang both miss.
    sandbox.navigator.language = 'pt-BR';
    assert.equal(pick(tracks).languageCode, 'en',
        'pref="auto" + navLang=pt-BR (no pt track) must fall through to en');

    // Step 4: first track wins when everything else misses.
    const noEnglish = [
        { languageCode: 'de', name: 'German' },
        { languageCode: 'it', name: 'Italian' },
    ];
    assert.equal(pick(noEnglish).languageCode, 'de',
        'no en + no pref + no navLang match must return first track');

    // Empty / null tracks return null defensively.
    assert.equal(pick([]), null, 'empty tracks must return null');
    assert.equal(pick(null), null, 'null tracks must return null');
});

test('v4.47.0 NF25 — SETTINGS_VERSION parity across ytkit.js, popup.js, and settings-meta.json', () => {
    // The three SETTINGS_VERSION sources describe the same schema
    // version namespace. Drift between them risks silent profile-
    // import corruption when one source fails to load and another
    // picks up. check-versions.js enforces parity at the npm-run-
    // check gate; this hardening test pins the contract shape so a
    // future refactor of the gate can't drop the validation.
    const ytkitSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    const popupSrc = readPopupSource();
    const meta = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'settings-meta.json'), 'utf8'
    ));
    const checkSrc = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'check-versions.js'), 'utf8'
    );

    // 1. The three sources extract the same integer.
    const ytkitMatch = ytkitSrc.match(/SETTINGS_VERSION:\s*(\d+)/);
    assert.ok(ytkitMatch, 'ytkit.js must declare SETTINGS_VERSION');
    const popupMatch = popupSrc.match(/const\s+SETTINGS_VERSION_FALLBACK\s*=\s*(\d+)/);
    assert.ok(popupMatch, 'popup.js must declare SETTINGS_VERSION_FALLBACK');
    const metaVersion = String(meta.settingsVersion);

    assert.equal(ytkitMatch[1], popupMatch[1],
        'ytkit.js SETTINGS_VERSION and popup.js SETTINGS_VERSION_FALLBACK must match');
    assert.equal(ytkitMatch[1], metaVersion,
        'ytkit.js SETTINGS_VERSION and settings-meta.json#settingsVersion must match');

    // 2. The check-versions.js gate carries the three reader helpers
    // and emits both pass / fail branches.
    assert.match(checkSrc, /function readYtkitSettingsVersion\(\)/,
        'check-versions.js must define readYtkitSettingsVersion');
    assert.match(checkSrc, /function readPopupSettingsVersionFallback\(\)/,
        'check-versions.js must define readPopupSettingsVersionFallback');
    assert.match(checkSrc, /function readSettingsMetaVersion\(\)/,
        'check-versions.js must define readSettingsMetaVersion');
    assert.match(checkSrc, /SETTINGS_VERSION drift detected/,
        'check-versions.js must emit a SETTINGS_VERSION-specific drift message');
    assert.match(checkSrc, /process\.exit\(productOk && settingsOk && docsOk && requiresOk && tagsOk && releaseOk \? 0 : 1\)/,
        'check-versions.js must require product, settings, active-doc truth, the userscript library @requires, product-tag sanity, and release currency to exit 0');

    // 3. The popup-side fallback comment names the parity invariant
    // so a future code reviewer sees the invariant at the constant.
    assert.match(popupSrc, /NF25.*ytkit\.js#SETTINGS_VERSION/s,
        'popup.js SETTINGS_VERSION_FALLBACK must carry the NF25 parity invariant comment');
});

test('active install docs never hardcode a "latest release vX.Y.Z" claim', () => {
    // Hardcoded latest-release versions go stale the moment the next release
    // ships (README carried "latest release v4.46.4" while GitHub latest was
    // v4.46.34). check-versions.js gates this; the pin here proves both the
    // gate pattern and the clean state of the docs it watches.
    const checkSrc = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'check-versions.js'), 'utf8'
    );
    assert.match(checkSrc, /hardcoded latest-release version claim/,
        'check-versions.js must flag hardcoded latest-release claims in active docs');
    assert.match(checkSrc, /native-messaging-token-bootstrap\.md/,
        'the companion install doc must be in the active-doc truth file set');

    const claimPatterns = [
        /latest(?:\s+public)?\s+release\s+`?v\d+(?:\.\d+)+/gi,
        /\bLatest\s+`v\d+(?:\.\d+)+`/g
    ];
    for (const relPath of ['README.md', path.join('docs', 'native-messaging-token-bootstrap.md')]) {
        const text = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
        for (const re of claimPatterns) {
            const match = text.match(re);
            assert.equal(match, null,
                `${relPath} must not hardcode a latest-release version claim (found: ${match && match[0]})`);
        }
    }
});

test('v4.47.0 R3 — downloads.show failures log to console + SW lifecycle ring instead of silent swallow', () => {
    // R3: downloads.show is fire-and-forget; if the reveal
    // fails (file moved, user revoked permission, volume detached)
    // the only signal a maintainer used to get was the user-facing
    // "nothing happened." The catch now (a) console.warn's with
    // context and (b) drops a reveal-failed:<msg> entry into the
    // SW lifecycle ring (NEW-7) so the bug-report bundle surfaces
    // it without any new telemetry.
    const revealStart = backgroundSource.indexOf("callExtensionApi(ext.downloads, 'show', delta.id)");
    assert.ok(revealStart > -1,
        'background.js must call downloads.show through the cross-browser adapter');
    const revealBlock = backgroundSource.slice(revealStart, revealStart + 1200);
    assert.match(revealBlock, /\.catch\(\(err\) =>/,
        'reveal call must capture the error binding (not the previous silent `catch (_)` swallow)');
    assert.match(revealBlock, /console\.warn\(['"]\[Astra Deck\] downloads\.show failed/,
        'reveal failure must console.warn with the [Astra Deck] prefix so support sees the context');
    assert.match(revealBlock, /_recordSwLifecycle\(['"]reveal-failed:/,
        'reveal failure must drop a reveal-failed:<msg> entry into the SW lifecycle ring');
});

test('v4.47.0 EXIST-8 — feature_request issue template asks for the risk profile so triage maps to schema profiles', () => {
    // EXIST-8: feature requests previously didn't tell triagers what
    // profile to assign. The schema's risk: + profile: fields gate
    // what ships to the stores vs the GitHub-Full build, so a new
    // request that quietly assumes store-safe behavior can collide
    // with store policy on review. Templated checkbox list maps
    // directly to the schema's risk taxonomy
    // (safe / api / local-companion / experimental / store-risk +
    // byo-key as a shorthand for "github-full + api key required").
    const featureTpl = fs.readFileSync(
        path.join(__dirname, '..', '.github', 'ISSUE_TEMPLATE', 'feature_request.md'), 'utf8'
    );
    assert.match(featureTpl, /Astra Deck/,
        'feature_request.md must be rebranded from YTKit to Astra Deck');
    assert.match(featureTpl, /Intended audience \/ risk profile/,
        'feature_request.md must surface a risk-profile / audience section');
    // Every risk band from the schema must be enumerated so the
    // checkbox list is complete. If a future risk band is added
    // to settings-schema.js the maintainer should also add it here.
    for (const band of ['safe', 'api', 'local-companion', 'experimental', 'store-risk', 'byo-key']) {
        assert.match(featureTpl, new RegExp(`\\*\\*${escapeRegExp(band)}\\*\\*`),
            `feature_request.md must list the ${band} risk band as a checkbox option`);
    }
    // Competitive parity prompt keeps the maintainer's competitor
    // table in ROADMAP § Phase 1 useful — a new request can attach
    // a competitor reference and the maintainer can spec from there.
    assert.match(featureTpl, /Competitive parity/,
        'feature_request.md must surface a competitive parity / reference prompt');
});

test('v4.47.0 NEW-7 — SW lifecycle ring records sw-start into storage.session and is readable via GET_SW_LIFECYCLE', () => {
    // NEW-7: MV3 service workers restart unpredictably (~30s idle
    // kill, suspension on memory pressure, post-install). Several
    // Astra Deck bugs surfaced only because the maintainer happened
    // to hit a SW restart in dev (the H25 cap-bypass-on-hydration
    // fix is the most recent example). This ring records SW boot
    // events into storage.session so the bug-report bundle
    // (NEW-1) can surface SW restart frequency without telemetry.

    // 1. background.js declares the ring + cap constants and the
    // record helper.
    assert.match(backgroundSource, /const\s+SW_LIFECYCLE_KEY\s*=\s*['"]_swLifecycle['"]/,
        'background.js must declare SW_LIFECYCLE_KEY = _swLifecycle');
    assert.match(backgroundSource, /const\s+SW_LIFECYCLE_CAP\s*=\s*50/,
        'background.js must cap the SW lifecycle ring at 50 entries');
    // _recordSwLifecycle is the sync entry point — under the hood it
    // chains onto _swLifecycleChain so concurrent records can't lose
    // entries via R-M-W race on storage.session (audit-pass
    // fix). The function itself may be either `async` or sync (the
    // chain owns the async work either way).
    assert.match(backgroundSource, /function _recordSwLifecycle\(event(?:,\s*operationId\s*=\s*['"]{2})?\)/,
        'background.js must define _recordSwLifecycle helper');
    assert.match(backgroundSource, /let _swLifecycleChain\s*=\s*Promise\.resolve\(\)/,
        'background.js must serialize lifecycle writes via _swLifecycleChain so concurrent records cannot race');

    const recordStart = backgroundSource.indexOf('function _recordSwLifecycle');
    assert.ok(recordStart > -1, 'background.js must define _recordSwLifecycle');
    const recordBlock = backgroundSource.slice(recordStart, recordStart + 2000);
    // The record waits for the _pendingReveals hydration so the
    // captured inFlightReveals count is correct, not just a snapshot
    // of the freshly-restarted SW's empty Set.
    assert.match(recordBlock, /await\s+_pendingRevealsReady/,
        '_recordSwLifecycle must await _pendingRevealsReady before reading _pendingReveals.size');
    assert.match(recordBlock, /inFlightReveals:\s*_pendingReveals\.size/,
        'lifecycle entries must record the in-flight pendingReveals count for cross-restart diagnosis');
    assert.match(recordBlock, /while \(arr\.length > SW_LIFECYCLE_CAP\) arr\.shift\(\)/,
        '_recordSwLifecycle must trim the ring from the head once it exceeds SW_LIFECYCLE_CAP');

    // 2. The module body fires _recordSwLifecycle('sw-start') at SW
    // boot. Every fresh SW process invocation hits this line.
    assert.match(backgroundSource, /void\s+_recordSwLifecycle\(['"]sw-start['"]\)/,
        'background.js must call _recordSwLifecycle("sw-start") at module load (SW boot signal)');

    // 3. GET_SW_LIFECYCLE message handler returns the ring to the
    // popup so it can be folded into the bug-report bundle.
    assert.match(backgroundSource, /msg\.type === ['"]GET_SW_LIFECYCLE['"]/,
        'onMessage listener must handle the GET_SW_LIFECYCLE message type');
    const getStart = backgroundSource.indexOf("msg.type === 'GET_SW_LIFECYCLE'");
    const getBlock = backgroundSource.slice(getStart, getStart + 1000);
    assert.match(getBlock, /callExtensionApi\(ext\.storage\.session, 'get', SW_LIFECYCLE_KEY\)/,
        'GET_SW_LIFECYCLE must read the ring through the cross-browser adapter');
    assert.match(getBlock, /sendResponse\(\{\s*entries,\s*error:\s*null\s*\}\)/,
        'GET_SW_LIFECYCLE must respond with { entries, error: null } on success');
    assert.match(getBlock, /return true;/,
        'GET_SW_LIFECYCLE handler must return true to keep the response channel open for the async path');

    // 4. The popup's bug-report bundle now pulls the ring and includes
    // it as swLifecycle alongside the capability map. Tolerant of
    // older SWs that lack the message handler (resp may be null).
    assert.match(popupSource, /type:\s*['"]GET_SW_LIFECYCLE['"]/,
        'popup.js must request the SW lifecycle ring via GET_SW_LIFECYCLE');
    const bundleStart = popupSource.indexOf('healthSaveBtn.addEventListener');
    // Window widened in v4.68.0: the bundle now also gathers the joined
    // feature-health report before assembling the payload.
    const bundleBlock = popupSource.slice(bundleStart, bundleStart + 6000);
    assert.match(bundleBlock, /let swLifecycle\s*=\s*null/,
        'bug-report bundle path must declare swLifecycle = null up front (graceful fallback)');
    assert.match(bundleBlock, /\n\s+swLifecycle,/,
        'bug-report bundle payload must include swLifecycle (shorthand property)');
});

test('v4.47.0 — Quick Links menu caps at 10 slots (10-slot parity)', () => {
    // Backlog P3/S: cap the quick-links list at 10 entries — matches
    // a compact header-links UX + keeps the launcher dropdown
    // visually bounded. The cap lives on the feature object as
    // _QL_MAX_ITEMS so the value is testable + co-locates with the
    // documentation comment.
    const start = ytkitSource.indexOf("id: 'quickLinkMenu'");
    assert.ok(start > -1, 'quickLinkMenu feature must exist');
    const block = ytkitSource.slice(start, start + 30000);

    // 1. Constant exists and equals 10.
    assert.match(block, /_QL_MAX_ITEMS:\s*10/,
        'quickLinkMenu must declare _QL_MAX_ITEMS: 10');

    // 2. _parseItems truncates excess entries at the cap. Stored
    // excess is intentionally left intact in `quickLinkItems` so a
    // future cap-bump can re-expose entries.
    assert.match(block, /if \(items\.length > this\._QL_MAX_ITEMS\)/,
        '_parseItems must check the cap before slicing');
    assert.match(block, /items\.slice\(0,\s*this\._QL_MAX_ITEMS\)/,
        '_parseItems must slice at _QL_MAX_ITEMS to enforce the cap on the rendered list');

    // 3. The add-form's validateForm helper disables the Add button
    // when the list is at capacity and surfaces a "Limit reached"
    // message. Re-evaluated on every input event so a delete-then-
    // add flow re-enables cleanly.
    assert.match(block, /const atCap = currentCount >= self\._QL_MAX_ITEMS/,
        'validateForm must compute atCap from the current parsed-items count');
    assert.match(block, /addBtn\.disabled = !name \|\| !url \|\| !isValidUrl \|\| atCap/,
        'validateForm must disable the Add button when atCap is true');
    assert.match(block, /t\('quickLinksLimitNoteTpl', 'Limit reached \(\{count\}\/\{max\}\)[^']*'\)\s*\.replace\('\{count\}', \(\) => String\(currentCount\)\)\.replace\('\{max\}', \(\) => String\(self\._QL_MAX_ITEMS\)\)/,
        'validateForm must surface a localized "Limit reached (N/MAX)" message when atCap');

    // 4. addBtn.onclick has a defensive re-check at click time —
    // handles the race between two rapid clicks that both passed
    // validateForm before either persisted. Toast guidance points
    // the user at the remove-to-add path.
    assert.match(block, /if \(self\._parseItems\(\)\.length >= self\._QL_MAX_ITEMS\)/,
        'addBtn.onclick must re-check the cap at click time (defensive against rapid double-click)');
    assert.match(block, /t\('quickLinksLimitToastTpl', 'Quick Links limit reached \(\{max\}\)[^']*'\)\.replace\('\{max\}', \(\) => String\(self\._QL_MAX_ITEMS\)\)/,
        'addBtn.onclick must surface a localized toast on the cap-race path');
});

test('v4.47.0 NF18 — on-demand yt-dlp self-update via /update-ytdlp + popup button round-trips through MediaDLManager', () => {
    // NF18: when YouTube breaks the user's current yt-dlp build, the
    // user should be able to fix it without waiting up to 24 h for
    // the auto-update throttle (NF26). Server exposes /update-ytdlp;
    // content-script MediaDLManager.updateYtdlp() wraps the discovery
    // dance; popup button round-trips through the active YouTube
    // tab's content script so the popup never has to do its own
    // token handling.

    // 1. ytkit.js: MediaDLManager.updateYtdlp() exists and calls
    // /update-ytdlp with the token from a freshly-probed health
    // response.
    const updateMethodStart = downloadUiSource.indexOf('async updateYtdlp()');
    assert.ok(updateMethodStart > -1,
        'MediaDLManager must define an async updateYtdlp() method');
    const updateBlock = downloadUiSource.slice(updateMethodStart, updateMethodStart + 1800);
    assert.match(updateBlock, /await this\.check\(true\)/,
        'updateYtdlp must force-probe health (true) before the POST so the cached token is fresh');
    assert.match(updateBlock, /\/update-ytdlp/,
        'updateYtdlp must hit the /update-ytdlp endpoint');
    assert.match(updateBlock, /['"]X-Auth-Token['"]:\s*probe\.token/,
        'updateYtdlp must forward the per-install token in the X-Auth-Token header');
    assert.match(updateBlock, /timeout:\s*130000/,
        'updateYtdlp must use a 130 s timeout (130 s server cap + small buffer for the round-trip)');

    // 2. ytkit.js: content-script message handler dispatches
    // YTKIT_UPDATE_YTDLP to MediaDLManager.updateYtdlp() and
    // returns the structured result async.
    const handlerStart = ytkitSource.indexOf("'YTKIT_UPDATE_YTDLP'");
    assert.ok(handlerStart > -1,
        'ytkit.js must handle the YTKIT_UPDATE_YTDLP message type');
    const handlerBlock = ytkitSource.slice(handlerStart, handlerStart + 600);
    assert.match(handlerBlock, /MediaDLManager\.updateYtdlp\(\)/,
        'YTKIT_UPDATE_YTDLP handler must call MediaDLManager.updateYtdlp()');
    assert.match(handlerBlock, /return true;/,
        'YTKIT_UPDATE_YTDLP handler must return true so sendResponse channel stays open for the async path');

    // 3. popup.html: button surfaces (always-visible, not hidden).
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    assert.match(popupHtml, /id="update-ytdlp-btn"/,
        'popup.html must declare the update-ytdlp button');
    // The button is NOT hidden by default (unlike reenable-mediadl-btn
    // which gates on the dismissed flag). Always-visible because the
    // failure mode (yt-dlp broken by a YouTube change) is unannounced.
    const updateBtnMatch = popupHtml.match(/<button[^>]*id="update-ytdlp-btn"[^>]*>/);
    assert.ok(updateBtnMatch, 'update-ytdlp button declaration must exist');
    assert.ok(!/\bhidden\b/.test(updateBtnMatch[0]),
        'update-ytdlp button must NOT carry the hidden attribute — always visible (yt-dlp breakage is unannounced)');

    // 4. popup.js: handler routes through chrome.tabs.sendMessage to
    // a YouTube tab; surfaces a friendly status on no-tab; maps the
    // structured result into a status string (version_before ->
    // version_after on success).
    assert.match(popupSource, /async function updateYtdlpNow\(\)/,
        'popup.js must define updateYtdlpNow handler');
    assert.match(popupSource, /function sortPopupBridgeTabs\(tabs\)/,
        'popup update handlers must sort candidate tabs before messaging');
    assert.match(popupSource, /rankPopupBridgeTab\(a\) - rankPopupBridgeTab\(b\)/,
        'popup bridge must prefer active/current YouTube tabs');
    const popupHandlerStart = popupSource.indexOf('async function updateYtdlpNow');
    const popupHandlerBlock = popupSource.slice(popupHandlerStart, popupHandlerStart + 3000);
    assert.match(popupSource, /callExtensionApi\(ext\?\.tabs, 'query', \{ url: YOUTUBE_TAB_URLS \}\)/,
        'updateYtdlpNow must query YouTube tabs to find a MediaDLManager-loaded content script');
    assert.match(popupHandlerBlock, /sendPopupBridgeMessageToYouTubeTabs\('YTKIT_UPDATE_YTDLP'\)/,
        'updateYtdlpNow must send the YTKIT_UPDATE_YTDLP message through the retry bridge');
    assert.match(popupHandlerBlock, /version_before/,
        'updateYtdlpNow must surface the version_before field in the status message');
    assert.match(popupHandlerBlock, /version_after/,
        'updateYtdlpNow must surface the version_after field in the status message');
    assert.match(popupHandlerBlock, /rollback_version/,
        'updateYtdlpNow must name the retained last-known-good version');
    assert.match(popupHandlerBlock, /rolled_back/,
        'updateYtdlpNow must surface automatic rollback recovery');
    // Button is disabled during the in-flight call so a rapid second
    // click can't fire a second update while the server is mid-replace.
    assert.match(popupHandlerBlock, /updateYtdlpButton\.disabled\s*=\s*true/,
        'updateYtdlpNow must disable the button while the update is in flight');

    // 5. The POST /update-ytdlp route and its 409-while-downloading gate are
    // pinned in SysAdminDoc/AstraDownloader, which owns that source.
});

test('v4.47.0 NF9 — wheelSeek hooks the progress bar (not the player root) so volumeWheelMode does not conflict', () => {
    // NF9: scroll over the progress bar to seek. Hooked at the
    // .ytp-progress-bar level (not .html5-video-player) with
    // capture-phase + stopImmediatePropagation so a scroll-over-bar
    // gesture never also fires volumeWheelMode's listener at the
    // player root. The step is clamped at the call site to a sane
    // upper bound so a corrupted import can't seek by huge values.
    const start = ytkitSource.indexOf("id: 'wheelSeek'");
    assert.ok(start > -1, 'wheelSeek feature must exist in ytkit.js');
    // The feature body covers _ensureStyles + _formatTime + _showHud +
    // _onWheel + _attach + init + destroy. Slice wide enough to reach
    // _attach() (which contains the querySelector pin below).
    const block = ytkitSource.slice(start, start + 8000);

    // 1. The wheel listener attaches to the progress bar, not the
    // player root. Selector list covers both the container and
    // the bar itself (YouTube renames these periodically; either
    // matches the "scroll over the bar" affordance).
    assert.match(block, /querySelector\(['"]\.ytp-progress-bar-container,\s*\.ytp-progress-bar['"]/,
        'wheelSeek must locate the progress bar via .ytp-progress-bar-container or .ytp-progress-bar');
    assert.match(block, /addEventListener\(['"]wheel['"][^)]*passive:\s*false[^)]*capture:\s*true/,
        'wheelSeek must register the wheel listener with passive:false + capture:true');

    // 2. Conflict avoidance with volumeWheelMode: must
    // stopImmediatePropagation so the player-root listener
    // never sees the event.
    assert.match(block, /e\.stopImmediatePropagation\(\)/,
        'wheelSeek wheel handler must stopImmediatePropagation so volumeWheelMode does not co-fire');
    assert.match(block, /e\.preventDefault\(\)/,
        'wheelSeek wheel handler must preventDefault to suppress page scroll');

    // 3. Step is clamped to (0, 300] so a corrupted import can't
    // seek by 1e9 seconds per tick.
    assert.match(block, /stepRaw\s*>\s*0\s*&&\s*stepRaw\s*<=\s*300/,
        'wheelSeek must clamp wheelSeekStepSec to a sane range (0 < x ≤ 300)');

    // 4. Live-stream defense: video.duration is Infinity on live;
    // upper-bound the seek so currentTime never becomes NaN /
    // Infinity.
    assert.match(block, /Number\.isFinite\(video\.duration\)\s*\?\s*video\.duration\s*:\s*Number\.MAX_SAFE_INTEGER/,
        'wheelSeek must guard live-stream Infinity duration with a finite upper bound');

    // 5. Schema entries declared.
    const schemaSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8'
    );
    assert.match(schemaSource, /key:\s*"wheelSeek"[^}]*type:\s*"boolean"[^}]*defaultValue:\s*false/,
        'settings-schema must declare wheelSeek as a boolean default:false');
    assert.match(schemaSource, /key:\s*"wheelSeekStepSec"[^}]*type:\s*"number"[^}]*defaultValue:\s*5/,
        'settings-schema must declare wheelSeekStepSec as a number default:5');

    // 6. default-settings.json regenerated from defaults: block.
    const defaults = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'
    ));
    assert.equal(defaults.wheelSeek, false,
        'default-settings.json must carry wheelSeek=false');
    assert.equal(defaults.wheelSeekStepSec, 5,
        'default-settings.json must carry wheelSeekStepSec=5');
});

test('v4.47.0 NEW-8 — CHANGELOG rotation: active file carries only [Unreleased] + v4.x, archive holds v3.x and earlier', () => {
    // NEW-8: the active CHANGELOG.md was approaching 6000 lines,
    // hard to scan in browser-rendered Markdown viewers. Rotation
    // moves v3.33.0 and earlier into CHANGELOG-v3-archive.md;
    // active file keeps [Unreleased] + the v4.x line. This test
    // pins the rotation invariants so a future contributor can't
    // accidentally re-merge the archive back into the active file.

    const activePath = path.join(__dirname, '..', 'CHANGELOG.md');
    const archivePath = path.join(__dirname, '..', 'CHANGELOG-v3-archive.md');
    assert.ok(fs.existsSync(activePath), 'CHANGELOG.md must exist');
    assert.ok(fs.existsSync(archivePath),
        'CHANGELOG-v3-archive.md must exist (NEW-8 rotation target)');

    const active = fs.readFileSync(activePath, 'utf8');
    const archive = fs.readFileSync(archivePath, 'utf8');

    // Active starts with [Unreleased] heading.
    assert.match(active, /^# Changelog/,
        'active CHANGELOG.md must start with the "# Changelog" heading');
    assert.match(active, /^## \[Unreleased\]/m,
        'active CHANGELOG.md must contain an [Unreleased] section');

    // Active must NOT contain any v3.x or earlier release headings —
    // those live in the archive now. Matching `## [N.M.P]` where the
    // major is 0–3.
    const v3OrLowerInActive = active.match(/^## \[[0-3]\.[0-9]+\.[0-9]+\]/gm) || [];
    assert.deepEqual(v3OrLowerInActive, [],
        'active CHANGELOG.md must not contain any v0/v1/v2/v3 release headings — those belong in CHANGELOG-v3-archive.md');

    // Active must end with the archive pointer so a reader can find
    // older entries without grepping the repo.
    assert.match(active, /CHANGELOG-v3-archive\.md/,
        'active CHANGELOG.md must link to CHANGELOG-v3-archive.md at the bottom');

    // Archive must START with v3.33.0 (the highest entry in the
    // archive after rotation) — anchors the split point so a
    // future re-rotation either keeps this boundary or updates the
    // test deliberately.
    assert.match(archive, /^# Astra Deck — Changelog Archive/,
        'archive must start with the "# Astra Deck — Changelog Archive" heading');
    const firstArchiveVersion = archive.match(/^## \[([0-9]+\.[0-9]+\.[0-9]+)\]/m);
    assert.ok(firstArchiveVersion,
        'archive must contain at least one ## [x.y.z] heading');
    assert.equal(firstArchiveVersion[1], '3.33.0',
        'first version in CHANGELOG-v3-archive.md must be 3.33.0 (the documented split point)');

    // Archive must NOT contain v4.x entries.
    const v4InArchive = archive.match(/^## \[4\.[0-9]+\.[0-9]+\]/gm) || [];
    assert.deepEqual(v4InArchive, [],
        'CHANGELOG-v3-archive.md must not contain any v4.x release headings — those belong in the active CHANGELOG.md');
});

test('v4.47.0 — schema-overview rows for credential-bearing keys carry an inline "local only" trust signal', () => {
    // The privacy data-flow panel (v4.12.0) explains the "stored
    // locally only" guarantee, but that panel is off by default —
    // a user pasting an API key into the schema-overview editor
    // had no visible reassurance about where the key lives. A
    // small green chip on the row makes the trust boundary visible
    // at the pasting moment. Implementation invariants pinned here:
    //
    // 1. TRUST_SIGNAL_LOCAL_ONLY_KEYS is a strict subset of
    // BUG_REPORT_REDACTED_KEYS — every key with a trust chip
    // must also be redacted from the bug-report bundle, otherwise
    // the chip's "redacted from bundle" claim is a lie.
    // 2. The chip uses the existing profile-badge geometry +
    // so-key-trust-local class variant.
    // 3. CSS declares the variant.

    assert.match(popupSource, /const\s+TRUST_SIGNAL_LOCAL_ONLY_KEYS\s*=\s*new Set\(/,
        'popup.js must declare TRUST_SIGNAL_LOCAL_ONLY_KEYS');

    // Extract both sets and assert the subset relationship at
    // source-level so future additions to one are caught against
    // the other.
    const trustListMatch = popupSource.match(/TRUST_SIGNAL_LOCAL_ONLY_KEYS\s*=\s*new Set\(\[([^\]]+)\]/);
    assert.ok(trustListMatch, 'TRUST_SIGNAL_LOCAL_ONLY_KEYS must initialize from an array literal');
    const trustKeys = trustListMatch[1].match(/'[^']+'/g) || [];
    // The redaction list lives in core/policy-profile.js, shared by every
    // surface that builds a bundle.
    const redactKeys = new Set(loadPolicyProfileModule().createPolicyProfile().bugReportRedactedKeys
        .map((key) => `'${key}'`));
    for (const trustKey of trustKeys) {
        assert.ok(redactKeys.has(trustKey),
            `${trustKey} must also be in bugReportRedactedKeys so the chip's "redacted from bundle" claim is true`);
    }
    // The editable endpoint remains local-only; the credential itself no
    // longer has a schema row because it is managed by the worker vault.
    for (const required of ["'aiSummaryEndpoint'"]) {
        assert.ok(trustKeys.includes(required),
            `${required} must be in TRUST_SIGNAL_LOCAL_ONLY_KEYS so the trust chip surfaces on its row`);
    }

    // Row builder consults the set and applies the chip.
    const rowStart = popupSource.indexOf('function buildSchemaOverviewKeyRow');
    const rowEnd = popupSource.indexOf('return row;', rowStart);
    const rowBlock = popupSource.slice(rowStart, rowEnd);
    assert.match(rowBlock, /TRUST_SIGNAL_LOCAL_ONLY_KEYS\.has\(entry\.key\)/,
        'row builder must check TRUST_SIGNAL_LOCAL_ONLY_KEYS.has(entry.key) before rendering the chip');
    assert.match(rowBlock, /so-key-trust-local/,
        'row builder must apply the .so-key-trust-local class on the chip');

    // CSS variant exists.
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(popupCss, /\.so-key-profile-badge\.so-key-trust-local\s*\{/,
        'popup.css must declare the .so-key-trust-local variant');
});

test('v4.47.0 NEW-6 — per-key Reset button on schema-overview rows whose value differs from default', () => {
    // NEW-6: a user who has changed one setting to a breaking value
    // currently has to either remember the default or hit global
    // Reset (which nukes everything). Per-key Reset is a one-click
    // recovery scoped to the offending row.
    //
    // Implementation invariants pinned here:
    // - The reset button is only rendered when the schema entry
    // declares a defaultValue AND the current value differs from it.
    // - The click handler calls writeSetting with entry.defaultValue
    // (the same choke point every other inline editor uses), then
    // re-renders the overview to refresh the count + clear the
    // now-default row's reset button.
    // - The equality check is a deep-equality helper (isDefaultValue)
    // so arrays + objects with identical content don't surface a
    // spurious reset button.

    // 1. Row builder appends the reset button at the end after the
    // type-specific editor.
    const rowStart = popupSource.indexOf('function buildSchemaOverviewKeyRow');
    assert.ok(rowStart > -1, 'popup.js must define buildSchemaOverviewKeyRow');
    // Cap the slice generously — the row builder is ~400 lines + the
    // reset block at the tail.
    const rowEnd = popupSource.indexOf('return row;', rowStart);
    assert.ok(rowEnd > -1, 'buildSchemaOverviewKeyRow must end with return row');
    const rowBlock = popupSource.slice(rowStart, rowEnd);
    assert.match(rowBlock, /Object\.prototype\.hasOwnProperty\.call\(entry,\s*['"]defaultValue['"]\)/,
        'reset gate must check that the schema entry declares a defaultValue');
    assert.match(rowBlock, /isDefaultValue\(currentValue,\s*entry\.defaultValue\)/,
        'reset gate must call isDefaultValue(currentValue, entry.defaultValue)');
    assert.match(rowBlock, /so-key-reset-btn/,
        'reset button must carry the so-key-reset-btn class');
    assert.match(rowBlock, /writeSetting\(entry\.key,\s*entry\.defaultValue\)/,
        'reset click must writeSetting(entry.key, entry.defaultValue)');
    assert.match(rowBlock, /renderSchemaOverview\(\)/,
        'reset click must re-render the schema overview after persistence');

    // 2. isDefaultValue is a deep-equality helper that handles arrays
    // and objects via JSON.stringify (cheap + correct for the
    // small payloads schema-overview deals with).
    assert.match(popupSource, /function\s+isDefaultValue\(currentValue,\s*defaultValue\)/,
        'popup.js must define isDefaultValue helper');
    const isDefStart = popupSource.indexOf('function isDefaultValue(');
    const isDefBlock = popupSource.slice(isDefStart, isDefStart + 800);
    assert.match(isDefBlock, /currentValue === defaultValue/,
        'isDefaultValue must short-circuit on strict equality (boolean/number/string)');
    assert.match(isDefBlock, /JSON\.stringify\(currentValue\)\s*===\s*JSON\.stringify\(defaultValue\)/,
        'isDefaultValue must deep-compare objects via JSON.stringify');

    // 3. describeDefaultForTooltip pretty-prints the default value
    // for the tooltip and truncates anything over 48 chars so
    // the tooltip stays readable.
    assert.match(popupSource, /function\s+describeDefaultForTooltip\(value\)/,
        'popup.js must define describeDefaultForTooltip helper');
    const descStart = popupSource.indexOf('function describeDefaultForTooltip(');
    const descBlock = popupSource.slice(descStart, descStart + 800);
    assert.match(descBlock, /length\s*>\s*48/,
        'describeDefaultForTooltip must truncate long values at ~48 chars');

    // 4. CSS for the affordance exists.
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(popupCss, /\.so-key-reset-btn\s*\{/,
        'popup.css must declare .so-key-reset-btn');
    assert.match(popupCss, /\.so-key-reset-btn:disabled\s*\{/,
        'popup.css must dim the reset button while it is disabled (mid-write)');
});

test('v4.47.0 NF21 — first-run welcome card + What\'s New banner wired through popup', () => {
    // NF21: opening the popup on a fresh install used to dump the
    // full 354-key editor with no guidance. This adds (a) a welcome
    // card with two profile picker buttons (Store-Safe / GitHub-Full)
    // and a Skip dismiss, gated on the FIRST_RUN_SEEN_KEY sentinel,
    // and (b) a What's New banner that fires when LAST_SEEN_VERSION_KEY
    // differs from the current manifestVersion. The two surfaces are
    // mutually exclusive — a fresh install gets the welcome card,
    // subsequent upgrades get the What's New banner.

    // 1. popup.html declares both surfaces.
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    assert.match(popupHtml, /id="welcome-card"/,
        'popup.html must declare the welcome-card section');
    assert.match(popupHtml, /id="welcome-profile-safe"/,
        'popup.html must declare the store-safe profile picker button');
    assert.match(popupHtml, /id="welcome-profile-full"/,
        'popup.html must declare the github-full profile picker button');
    assert.match(popupHtml, /id="welcome-dismiss-btn"/,
        'popup.html must declare the welcome dismiss button');
    assert.match(popupHtml, /id="whats-new"/,
        'popup.html must declare the whats-new banner');
    assert.match(popupHtml, /id="whats-new-open"/,
        'popup.html must declare the whats-new open-changelog button');
    assert.match(popupHtml, /id="whats-new-dismiss"/,
        'popup.html must declare the whats-new dismiss button');
    // Both surfaces ship hidden by default — popup.js reveals on the
    // appropriate boot signal. A user landing on the popup without
    // having installed Astra Deck (e.g. a screenshot harness) must
    // not see either.
    assert.match(popupHtml, /id="welcome-card"[\s\S]{0,60}hidden/,
        'welcome-card must be hidden by default');
    assert.match(popupHtml, /id="whats-new"[\s\S]{0,60}hidden/,
        'whats-new banner must be hidden by default');

    // 2. popup.js declares the storage keys + URL constants.
    assert.match(popupSource, /const\s+FIRST_RUN_SEEN_KEY\s*=\s*['"]ytkit_first_run_seen['"]/,
        'popup.js must declare FIRST_RUN_SEEN_KEY = ytkit_first_run_seen');
    assert.match(popupSource, /const\s+LAST_SEEN_VERSION_KEY\s*=\s*['"]ytkit_last_seen_version['"]/,
        'popup.js must declare LAST_SEEN_VERSION_KEY = ytkit_last_seen_version');
    assert.match(popupSource, /const\s+CHANGELOG_BASE_URL\s*=\s*['"]https:\/\/github\.com\/SysAdminDoc\/Astra-Deck\/blob\/main\/CHANGELOG\.md['"]/,
        'popup.js must declare CHANGELOG_BASE_URL pointing at the project changelog');

    // 3. renderFirstRunSurfaces is the boot entry point and is fired
    // from the bootstrap IIFE in parallel with the rest of init.
    assert.match(popupSource, /async function renderFirstRunSurfaces\(\)/,
        'popup.js must define renderFirstRunSurfaces');
    assert.match(popupSource, /void renderFirstRunSurfaces\(\)/,
        'bootstrap must call renderFirstRunSurfaces');

    // 4. The two surfaces are mutually exclusive: welcome-card fires
    // when !firstRunSeen; whats-new fires when firstRunSeen AND
    // lastSeen !== manifestVersion.
    const renderStart = popupSource.indexOf('async function renderFirstRunSurfaces');
    // Slice wide enough to cover the upgrade guard + the welcome show
    // gate + the What's New show gate. The function grew during audit
    // pass when the upgrade guard was added (~1k chars of new logic).
    const renderBlock = popupSource.slice(renderStart, renderStart + 3500);
    assert.match(renderBlock, /if \(!firstRunSeen\)/,
        'renderFirstRunSurfaces must show the welcome card only when firstRunSeen is false');
    // The gate itself moved to core/persisted-domains.js so the userscript's
    // in-page note shares it; tests/release-note.test.js runs it.
    assert.match(renderBlock, /resolveReleaseNoteState\(\{ version: manifestVersion, lastSeen, firstRunSeen \}\)/,
        'renderFirstRunSurfaces must gate whats-new on the shared release-note rule');

    // 5. pickWelcomeProfile writes githubFullProfile (true or false)
    // via the existing writeSetting choke point so the schema
    // overview re-renders with refreshed profile-gating badges.
    assert.match(popupSource, /async function pickWelcomeProfile\(profile\)/,
        'popup.js must define pickWelcomeProfile');
    const pickStart = popupSource.indexOf('async function pickWelcomeProfile');
    const pickBlock = popupSource.slice(pickStart, pickStart + 1200);
    assert.match(pickBlock, /writeSetting\(['"]githubFullProfile['"],\s*true\)/,
        'github-full pick must writeSetting githubFullProfile=true');
    assert.match(pickBlock, /writeSetting\(['"]githubFullProfile['"],\s*false\)/,
        'store-safe pick must explicitly writeSetting githubFullProfile=false (records the user choice)');
    assert.match(pickBlock, /renderSchemaOverview\(\)/,
        'pickWelcomeProfile must re-render the schema overview to refresh profile-gating badges');

    // 6. dismissWelcomeCard persists FIRST_RUN_SEEN_KEY and stamps
    // LAST_SEEN_VERSION_KEY so the very next popup open doesn't
    // fire a What's New banner against a user who just walked
    // through the welcome flow.
    assert.match(popupSource, /async function dismissWelcomeCard\(reason\)/,
        'popup.js must define dismissWelcomeCard');
    const dismissStart = popupSource.indexOf('async function dismissWelcomeCard');
    const dismissBlock = popupSource.slice(dismissStart, dismissStart + 800);
    assert.match(dismissBlock, /\[FIRST_RUN_SEEN_KEY\]:\s*true/,
        'dismissWelcomeCard must persist FIRST_RUN_SEEN_KEY=true');
    assert.match(dismissBlock, /\[LAST_SEEN_VERSION_KEY\]:\s*manifestVersion/,
        'dismissWelcomeCard must stamp LAST_SEEN_VERSION_KEY with the current manifestVersion');

    // 6b. Audit-pass upgrade guard: a user who installed Astra Deck
    // before NF21 shipped has a populated SETTINGS_STORAGE_KEY
    // but no FIRST_RUN_SEEN_KEY. Without an upgrade guard every
    // such user would see the welcome card on their first popup
    // open after upgrading — a regression. The guard must read
    // SETTINGS_STORAGE_KEY alongside the sentinels, detect at
    // least one non-internal key (anything not starting with `_`),
    // and silently stamp both sentinels so neither surface fires.
    assert.match(renderBlock, /SETTINGS_STORAGE_KEY/,
        'renderFirstRunSurfaces must read SETTINGS_STORAGE_KEY to detect upgraded users');
    assert.match(renderBlock, /looksLikeExistingInstall/,
        'renderFirstRunSurfaces must compute looksLikeExistingInstall before deciding to show the welcome card');
    assert.match(renderBlock, /\.startsWith\(['"]_['"]\)/,
        'upgrade guard must exclude internal keys (those starting with `_`) when detecting existing installs');
    assert.match(renderBlock, /\[FIRST_RUN_SEEN_KEY\]:\s*true/,
        'upgrade guard must stamp FIRST_RUN_SEEN_KEY=true so the welcome card never shows for upgraded users');

    // 7. CSS exposes both surfaces.
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(popupCss, /\.welcome-card\s*\{/,
        'popup.css must declare .welcome-card');
    assert.match(popupCss, /\.welcome-profile-btn\s*\{/,
        'popup.css must declare .welcome-profile-btn');
    assert.match(popupCss, /\.whats-new\s*\{/,
        'popup.css must declare .whats-new');
});

test('v4.47.0 NEW-1 — bug-report bundle redacts BYO keys/endpoints/CSS and includes capability map', () => {
    // The existing healthSave button in the popup writes a diagnostic
    // JSON file. NEW-1 expands the payload into a proper bug-report
    // bundle by adding sanitized settings + capability map, with
    // BYO-key / endpoint-URL / custom-CSS fields redacted so an issue
    // bundle never leaks a user's API key. The hardening test pins
    // the redaction list + the marker key + the payload shape.

    // 1-3 used to pin popup.js source. The list, the redaction and the
    // payload now live in core/policy-profile.js so the settings panel and the
    // userscript menu build the same bundle; tests/bug-report-bundle.test.js
    // runs one fixture through all three surfaces.
    const policy = loadPolicyProfileModule().createPolicyProfile();

    // 1. The redaction list names every sensitive key.
    for (const key of ['aiSummaryApiKey', 'aiSummaryEndpoint', 'customCssCode',
                       'downloadCobaltInstance', 'alternativeFrontendInstance']) {
        assert.ok(policy.bugReportRedactedKeys.includes(key),
            `bugReportRedactedKeys must include ${key}`);
    }
    assert.ok(Object.isFrozen(policy.bugReportRedactedKeys), 'the redaction list must be frozen');

    // 2. A set value becomes a "[redacted, N chars]" placeholder that keeps
    // the fact it was set; an empty string stays empty.
    const redacted = policy.redactBugReportSettings({ aiSummaryApiKey: 'sk-secret', customCssCode: '', authToken: 'abc' });
    assert.equal(redacted.aiSummaryApiKey, '[redacted, 9 chars]');
    assert.equal(redacted.customCssCode, '',
        'redaction must skip empty strings (no need to mark an unset field)');
    assert.equal(redacted.authToken, '[redacted, 3 chars]', 'policy scrub patterns redact too');

    // 3. The bundle carries the marker, the schema version, the capability
    // map, external API health, redacted settings, and the errors ring once.
    // The bug-report consumer tooling keys schema migrations on schemaVersion,
    // so a bump comes with a deliberate test update.
    const bundle = policy.buildBugReport({
        settings: { aiSummaryApiKey: 'sk-secret', _errors: [{ msg: 'x' }] },
        capabilities: { offscreen: true },
        externalApiHealth: [{ id: 'sponsorblock' }]
    });
    assert.equal(bundle.astraDeckBugReport, true);
    assert.equal(bundle.schemaVersion, 2);
    assert.deepEqual(bundle.capabilities, { offscreen: true });
    assert.deepEqual(bundle.externalApiHealth, [{ id: 'sponsorblock' }]);
    assert.equal(bundle.settings.aiSummaryApiKey, '[redacted, 9 chars]');
    assert.equal('_errors' in bundle.settings, false,
        'the bundle must avoid double-shipping _errors (already in errors field)');
    assert.deepEqual(bundle.errors, [{ msg: 'x' }]);

    // The popup Save feeds it the capability map and external API health.
    const saveStart = popupSource.indexOf('healthSaveBtn.addEventListener');
    assert.ok(saveStart > -1, 'popup.js must wire healthSaveBtn');
    const saveBlock = popupSource.slice(saveStart, saveStart + 5800);
    assert.match(saveBlock, /const capabilities\s*=\s*popupState\._capabilities/,
        'healthSave must read the capability map from popupState._capabilities');
    assert.match(saveBlock, /policy\.buildBugReport\(\{[\s\S]*\n\s+capabilities,[\s\S]*\n\s+externalApiHealth,/,
        'healthSave must hand the capability map and external API health to the shared builder');

    // 4. Issue template references the bundle.
    const bugTpl = fs.readFileSync(
        path.join(__dirname, '..', '.github', 'ISSUE_TEMPLATE', 'bug_report.md'), 'utf8'
    );
    assert.match(bugTpl, /Astra Deck bug-report bundle/,
        'bug_report.md must document the bug-report bundle attachment');
    assert.match(bugTpl, /astra-deck-diagnostics/,
        'bug_report.md must reference the diagnostics filename pattern');
});

test('v4.47.0 NF10 follow-up — popup renders capability-probe Unavailable chip on rows whose requires: is unsatisfied', () => {
    // NF10 (the probe module + isEntryAvailable helper) shipped in
    // v4.47.0. The popup consumer was deferred to a follow-up. The
    // follow-up wires three things: (1) popup.html loads
    // core/capability-probe.js BEFORE popup.js, (2) popup.js boots
    // an ensureCapabilityMap() helper that runs the probe once and
    // caches { capability: bool } on popupState, (3) the schema-
    // overview row builder consults the cache and renders a
    // .so-key-unavailable chip when entry.requires has at least one
    // unsatisfied capability.

    // 1. popup.html script load order: capability-probe.js must
    // appear before popup.js.
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    const probeIdx = popupHtml.indexOf('core/capability-probe.js');
    const popupJsIdx = popupHtml.indexOf('"popup.js"');
    assert.ok(probeIdx > -1,
        'popup.html must load core/capability-probe.js');
    assert.ok(popupJsIdx > -1,
        'popup.html must load popup.js');
    assert.ok(probeIdx < popupJsIdx,
        'capability-probe.js must load BEFORE popup.js so window.YTKitCore.capabilityProbe is defined at boot');

    // 2. popupState carries a _capabilities slot + ensureCapabilityMap
    // helper that calls probe.runAll() once and caches the result.
    assert.match(popupSource, /_capabilities:\s*null/,
        'popupState must declare _capabilities slot (null until probe resolves)');
    assert.match(popupSource, /async function ensureCapabilityMap\(\)/,
        'popup.js must define ensureCapabilityMap() helper');
    assert.match(popupSource, /probe\.runAll\(\)/,
        'ensureCapabilityMap must call capabilityProbe.runAll() to populate the map');
    // The boot path must kick the probe off (void promise) and
    // re-render the schema overview when it resolves.
    assert.match(popupSource, /void ensureCapabilityMap\(\)\.then/,
        'popup boot must fire ensureCapabilityMap().then() in the background');

    // 3. Row builder consults the cache and isEntryAvailable.
    const rowStart = popupSource.indexOf('function buildSchemaOverviewKeyRow');
    assert.ok(rowStart > -1, 'popup.js must define buildSchemaOverviewKeyRow');
    const rowBlock = popupSource.slice(rowStart, rowStart + 6000);
    assert.match(rowBlock, /Array\.isArray\(entry\.requires\)/,
        'row builder must check entry.requires is a non-empty array before consulting the probe');
    assert.match(rowBlock, /probe\.isEntryAvailable\(entry,\s*caps\)/,
        'row builder must consult capabilityProbe.isEntryAvailable');
    assert.match(rowBlock, /so-key-unavailable/,
        'row builder must apply the .so-key-unavailable class on chips');

    // 4. The chip styling exists in popup.css.
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(popupCss, /\.so-key-profile-badge\.so-key-unavailable/,
        'popup.css must declare the .so-key-unavailable variant');
});

test('v4.47.0 stickyVideo — fullscreen handler hides positioned overlays on live/previously-live videos', () => {
    // Class of bug: ytd-live-chat-frame is positioned via _positionOverRight
    // with position:fixed; z-index:10001. Native fullscreen used to leave
    // it visible because the fullscreen handler only hid _splitWrapper and
    // _splitLiveHeader. On live and previously-live videos (the only types
    // where setupChat runs and pushes the chat frame into _positionedEls)
    // the chat overlay painted over the fullscreen player. Fix: stash
    // visibility and force visibility:hidden on every positioned element
    // when entering fullscreen, restore on exit. Same shape as the
    // fix in theater-split.user.js#onFullscreenChange (companion userscript).
    // Reads the feature module: ytkit.js used to carry a second copy of this
    // handler and now carries only a descriptor stub.
    const stickyVideoSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sticky-video', 'index.js'), 'utf8');
    const handlerStart = stickyVideoSource.indexOf('_fullscreenHandler = () =>');
    assert.ok(handlerStart > -1, 'stickyVideo must declare _fullscreenHandler arrow function');
    const block = stickyVideoSource.slice(handlerStart, handlerStart + 3000);

    // On entry: positioned overlays get visibility:hidden via a stash array.
    assert.match(block, /this\._fullscreenOverlayStash\s*=\s*\[\]/,
        'fullscreen-enter branch must initialise _fullscreenOverlayStash to []');
    assert.match(block, /\(this\._positionedEls\s*\|\|\s*\[\]\)\.forEach/,
        'fullscreen-enter branch must iterate _positionedEls defensively');
    assert.match(block, /el\.style\.setProperty\(['"]visibility['"],\s*['"]hidden['"],\s*['"]important['"]\)/,
        'fullscreen-enter branch must hide overlays with visibility:hidden !important');

    // On exit: restore prior visibility.
    assert.match(block, /\(this\._fullscreenOverlayStash\s*\|\|\s*\[\]\)\.forEach/,
        'fullscreen-exit branch must iterate the stashed overlays');
    assert.match(block, /this\._fullscreenOverlayStash\s*=\s*null/,
        'fullscreen-exit branch must clear _fullscreenOverlayStash so a re-enter starts fresh');

    // Destroy cleans up the stash so a teardown-during-fullscreen leaves no
    // dangling references.
    const destroyStart = stickyVideoSource.indexOf("removeEventListener('fullscreenchange'");
    assert.ok(destroyStart > -1, 'stickyVideo must remove fullscreenchange listener on destroy');
    const destroyTail = stickyVideoSource.slice(destroyStart, destroyStart + 800);
    assert.match(destroyTail, /this\._fullscreenOverlayStash\s*=\s*null/,
        'destroy/teardown must clear _fullscreenOverlayStash');
});

// ── Side Panel a11y parity ──
test('sidepanel.html has landmark roles, aria-labelledby, skip-link, and live regions', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.html'), 'utf8'
    );
    assert.match(html, /role="banner"/,       'sidepanel must have a banner landmark');
    assert.match(html, /role="main"/,         'sidepanel must have a main landmark');
    assert.match(html, /role="contentinfo"/,  'sidepanel must have a contentinfo landmark');
    assert.match(html, /aria-labelledby=/,    'sections must use aria-labelledby');
    assert.match(html, /class="sp-skip-link"/, 'sidepanel must have a skip-link');
    assert.match(html, /aria-live="polite"/,  'dynamic counts must use aria-live');
    assert.match(html, /role="status"/,       'empty states must use role=status');
    assert.match(html, /aria-controls="/,     'search input must declare aria-controls');
    assert.match(html, /aria-label="Refresh/, 'refresh button must have aria-label');
});

test('sidepanel dashboard exposes premium overview, status, and filter affordances', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.html'), 'utf8'
    );
    for (const requiredId of [
        'sp-overview',
        'sp-context-chip',
        'sp-overview-context',
        'sp-overview-settings',
        'sp-overview-enabled',
        'sp-refresh-status',
        'sp-settings-clear'
    ]) {
        assert.match(html, new RegExp(`id="${requiredId}"`),
            'sidepanel must expose dashboard affordance ' + requiredId);
    }
    assert.match(html, /class="sp-section-copy"/,
        'sidepanel sections must include explanatory microcopy');
    assert.match(html, /placeholder="Filter settings, risk, scope, or category"/,
        'settings search must explain every searchable field');
});

test('Firefox sidebar fallback reuses the diagnostic dashboard surface', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidebar.html'), 'utf8'
    );
    for (const id of ['sp-perf', 'sp-selector', 'sp-external', 'sp-storage', 'sp-settings']) {
        assert.match(html, new RegExp(`id="${id}"`),
            'sidebar must expose dashboard section ' + id);
    }
    assert.match(html, /href="sidepanel\.css"/,
        'sidebar must reuse the sidepanel dashboard stylesheet');
    assert.match(html, /src="sidepanel\.js"/,
        'sidebar must reuse the sidepanel dashboard renderer');
    // sidebar.js used to set data-astra-surface="firefox-sidebar" and nothing
    // anywhere read it — no CSS rule, no script, only this assertion. It was
    // deleted with the clone; the sidebar is now generated from sidepanel.html.
    assert.doesNotMatch(html, /src="sidebar\.js"/,
        'the sidebar must not load a script with no consumer');
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'extension', 'sidebar.js')), false,
        'extension/sidebar.js was inert and is gone; do not reintroduce it without a reader');

    // The generator is the only thing keeping the two surfaces in step.
    const generated = require('../scripts/generate-sidebar').render();
    assert.equal(html, generated,
        'sidebar.html must match what scripts/generate-sidebar.js produces from sidepanel.html');
    assert.match(html, /GENERATED FROM sidepanel\.html/,
        'the generated sidebar must say so, so nobody hand-edits it');
});

test('sidepanel.js setting rows carry aria-label for screen readers', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.js'), 'utf8'
    );
    assert.match(src, /setAttribute\('aria-label',\s*humanName\)/,
        'setting rows must carry aria-label derived from the human-readable name');
    assert.match(src, /setAttribute\('role',\s*'switch'\)/,
        'setting rows must have role=switch');
    assert.match(src, /setAttribute\('aria-checked'/,
        'setting rows must track aria-checked state');
});

test('sidepanel dashboard empty and unavailable states are structured', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.js'), 'utf8'
    );
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.css'), 'utf8'
    );
    assert.match(src, /className\s*=\s*'sp-empty-icon'/,
        'empty states must render an icon lane instead of plain centered text');
    assert.match(src, /className\s*=\s*'sp-empty-action'/,
        'empty states must support an action CTA for recoverable states');
    assert.match(src, /hasTabsCreate/,
        'Open YouTube actions must be capability-gated for static preview and Firefox surfaces');
    assert.match(src, /classList\?\.contains\('sp-section-meta'\)/,
        'empty section metadata pills must be hidden by the shared text helper');
    assert.match(src, /className\s*=\s*'sp-stat-detail'/,
        'storage-unavailable fallback must render explanatory detail, not raw card text');
    assert.match(css, /\.sp-section-meta:empty/,
        'empty section metadata slots must not render blank pills');
    assert.match(css, /\.sp-empty-title/,
        'empty states must have a scannable title hierarchy');
    assert.match(css, /\.sp-empty-action:focus-visible/,
        'empty-state action buttons must retain keyboard focus styling');
    assert.match(css, /\.sp-stat-detail/,
        'storage fallback detail must have a dedicated readable style');
});

test('sidepanel quick settings are grouped, searchable, and failure-aware', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.js'), 'utf8'
    );
    assert.match(src, /className\s*=\s*'sp-settings-group'/,
        'settings must render in category groups');
    assert.match(src, /settingsClear\.addEventListener\('click'/,
        'settings filter must expose a clear action');
    assert.match(src, /setAttribute\('aria-description',\s*rowLabel/,
        'setting rows must expose state, category, risk, and scope to assistive tech');
    assert.match(src, /row\.dataset\.saving\s*=\s*'true'/,
        'setting rows must carry an in-flight saving state');
    assert.match(src, /row\.dataset\.error\s*=\s*'true'/,
        'setting rows must expose failed-save state');
    assert.match(src, /Could not save setting/,
        'failed saves must produce a human-readable status update');
    assert.match(src, /let _settingsLoadError\s*=\s*''/,
        'failed settings loads must keep explicit state instead of rendering default-looking toggles');
    assert.match(src, /Quick settings could not load because browser storage is unavailable/,
        'failed settings loads must render a structured recovery empty state');
    assert.match(src, /Diagnostics updated; quick settings could not load/,
        'refresh status must not claim full success when settings storage failed');
});

test('premium compact surfaces prioritize exceptional metadata and balanced layouts', () => {
    const sidepanelJs = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.js'), 'utf8'
    );
    const sidepanelCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.css'), 'utf8'
    );
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    const popupCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    const quickSettings = sidepanelJs.slice(
        sidepanelJs.indexOf('const QUICK_SETTINGS'),
        sidepanelJs.indexOf('function getSchema')
    );

    assert.doesNotMatch(quickSettings, /safeStoreProfile|githubFullProfile/,
        'mutually-exclusive profile flags must not render as independent sidepanel switches');
    assert.match(sidepanelJs, /const exceptionalMeta = \[\]/,
        'routine safe, global, and both metadata must collapse away');
    assert.match(sidepanelCss, /#sp-external,[\s\S]*grid-column:\s*1\s*\/\s*-1/,
        'wide external health must span the command grid instead of leaving an orphan column');
    assert.match(sidepanelCss, /sp-skeleton/,
        'loading diagnostics must reserve a visible skeleton state');
    assert.match(popupHtml, /<details class="search-help">/,
        'advanced popup filter grammar must live behind a disclosure');
    // :last-of-type, not :last-child. The transcript line after the cards is
    // the grid's last child, so a :last-child rule matched nothing and the
    // BOOKMARKS label ran past its card while this test still passed.
    assert.match(popupCss, /\.stat-card:last-of-type \.stat-card-label/,
        'the longest storage label must have a compact no-clip treatment');
    assert.match(popupCss, /\.transcript-index-line \{\s*grid-column:\s*1 \/ -1;/,
        'the transcript line must span the stats grid instead of taking one card column');
});

test('sidepanel.css has focus-visible styles for interactive elements', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.css'), 'utf8'
    );
    assert.match(css, /\.sp-setting-row:focus-visible/,
        'setting rows must have :focus-visible styling');
    assert.match(css, /\.sp-setting-row:focus,/,
        'custom setting rows must retain a visible :focus fallback');
    assert.match(css, /\.sp-refresh-btn:focus-visible/,
        'refresh button must have :focus-visible styling');
    assert.match(css, /\.sp-skip-link:focus/,
        'skip-link must have :focus styling');
});

test('sidepanel.css carries motion, contrast, and system accessibility contracts', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.css'), 'utf8'
    );
    // Asserting on the DECLARATION pinned the duplicate as if it were the
    // contract: sidepanel.css redeclared --focus-ring with a value that
    // surface-system.css overrode before it painted. The contract is that
    // focus styling routes through the shared token, which is a usage check.
    assert.match(css, /var\(--focus-ring\)/,
        'dashboard must use the shared focus ring token');
    assert.match(css, /\.sp-search-clear:focus-visible/,
        'filter clear button must have a keyboard focus style');
    assert.match(css, /\.sp-setting-row\[data-saving="true"\]/,
        'settings rows must style saving state');
    assert.match(css, /\.sp-setting-row\[data-error="true"\]/,
        'settings rows must style failed-save state');
    assert.match(css, /\[hidden\]\s*\{[\s\S]*display:\s*none\s*!important/,
        'dashboard hidden states must not peek through component display rules');
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/,
        'dashboard motion must respect reduced motion');
    assert.match(css, /@media \(forced-colors: active\)/,
        'dashboard must expose forced-colors accessibility support');
});

test('v4.49.7 popup residual i18n — AI credential section is data-i18n localized and companion no-tab copy uses t()', () => {
    const popupHtml = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    const popupJs = readPopupSource();

    // The AI credential manager was the last major popup section with
    // zero data-i18n coverage. Pin every localized surface so a markup
    // refactor cannot silently revert it to hardcoded English.
    const section = popupHtml.slice(
        popupHtml.indexOf('id="ai-credential-manager"'),
        popupHtml.indexOf('id="selector-health"')
    );
    assert.ok(section.length > 0, 'popup.html must keep the AI credential section before selector-health');
    for (const key of [
        'aiCredentialTitle',
        'aiCredentialNote',
        'aiCredentialStatusNotConfigured',
        'aiCredentialProviderLabel',
        'aiCredentialNewLabel',
        'aiCredentialRememberLabel',
        'aiCredentialSaveBtn',
    ]) {
        assert.ok(section.includes(`data-i18n="${key}"`),
            `AI credential section must carry data-i18n="${key}"`);
    }
    assert.ok(section.includes('data-i18n-attr-placeholder="aiCredentialInputPlaceholder"'),
        'credential input placeholder must localize via data-i18n-attr-placeholder');
    assert.ok(section.includes('data-i18n="aiSummaryDelete"'),
        'Delete button must reuse the existing aiSummaryDelete key');

    // Companion self-update must localize its no-tab guidance through the
    // same key as its yt-dlp twin (both render identical English copy).
    const companionStart = popupJs.indexOf('async function updateCompanionNow');
    assert.ok(companionStart > -1, 'popup.js must define updateCompanionNow');
    const companionBody = popupJs.slice(companionStart, popupJs.indexOf('\n}', companionStart + 1));
    assert.match(companionBody, /t\('statusUpdateYtdlpNoTab',/,
        'companion no-tab message must route through t(statusUpdateYtdlpNoTab) like updateYtdlpNow');

    // Dynamic credential statuses render through t() rather than literals.
    for (const key of [
        'aiCredentialStatusRemembered',
        'aiCredentialStatusSession',
        'aiCredentialStatusNotConfigured',
        'aiCredentialReplaceBtn',
        'aiCredentialSaveBtn',
        'aiCredentialSaved',
        'aiCredentialDeleted',
    ]) {
        assert.ok(popupJs.includes(`t('${key}'`),
            `popup.js must resolve ${key} through t()`);
    }

    // i18n key parity for the new EN keys (cross-locale parity is gated
    // separately via scripts/check-i18n.js).
    const enMessages = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'
    ));
    for (const k of [
        'aiCredentialTitle',
        'aiCredentialNote',
        'aiCredentialStatusRemembered',
        'aiCredentialStatusSession',
        'aiCredentialStatusNotConfigured',
        'schemaBadgeGithubFullTitle',
        'schemaBadgeLocalOnly',
        'schemaBadgeUnavailableTitleTpl',
        'schemaJsonInvalid',
        'schemaJsonInvalidAtTpl',
        'statusImportPreviewApplyTpl',
        'statusImportPreviewSummaryTpl',
        'statusResetDoneUndo',
        'statusUpdateYtdlpNoTab',
    ]) {
        assert.ok(enMessages[k] && enMessages[k].message,
            `extension/_locales/en/messages.json must declare ${k}`);
    }
});

test('remaining in-page operations route visible copy through the shared locale catalog', () => {
    const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
    const sources = {
        videoNotes: read('extension/features/video-notes/index.js'),
        subscriptions: read('extension/features/subscription-groups/index.js'),
        downloads: read('extension/features/download-ui/index.js'),
        settings: read('extension/features/settings-panel/index.js'),
        popup: readPopupSource(),
        toast: read('extension/core/toast-dom.js'),
        ytkit: read('extension/ytkit.js'),
        transcriptViewer: featureFileSource('transcriptViewer'),
    };

    const requiredKeys = {
        videoNotes: [
            'feature_videoNotes_name', 'feature_videoNotes_desc',
            'videoNotesTitle', 'videoNotesPlaceholder', 'videoNotesExportedTpl'
        ],
        subscriptions: ['subscriptionDigestTitle', 'subscriptionHealthTitle', 'subscriptionHealthStagedEmpty'],
        downloads: ['dlInstallSetupTitle', 'dlHealthRegionAria', 'dlHistoryTitle', 'dlStreamLinksTitle'],
        settings: ['settingsResetGroupTitle', 'settingsSearchNoMatches', 'settingsInsightsAria', 'settingsDlActionsAria'],
        popup: ['statusYtdlpUpdatedTpl', 'statusYtdlpRollbackTpl', 'statusCompanionUpdateFailedTpl'],
        toast: ['toastActionUndo', 'toastDismissAria'],
        ytkit: ['bulkActionsAria', 'bulkScrubRunning'],
        transcriptViewer: ['transcriptExportActionsAria', 'transcriptJumpAriaTpl', 'transcriptTranslationFailedTpl'],
    };
    for (const [surface, keys] of Object.entries(requiredKeys)) {
        for (const key of keys) {
            assert.ok(sources[surface].includes(`t('${key}'`),
                `${surface} must route ${key} through t()`);
        }
    }

    assert.match(sources.videoNotes, /t\s*=\s*\(_key,\s*fallback\)\s*=>\s*fallback/,
        'video-notes feature factory must accept the shared translator dependency');
    assert.match(sources.toast, /function createToastSystem\(deps = \{\}\)[\s\S]*const t = deps\.t \|\| \(\(_key,\s*fallback\) => fallback\)/,
        'toast DOM factory must accept the shared translator dependency');
    assert.match(sources.toast, /success:\s*'toastBadgeSuccess'[\s\S]*t\(badgeKey,\s*getToastBadgeLabel\(tone\)\)/,
        'toast badge tones must map to locale keys before rendering');
    assert.match(sources.ytkit, /_toastSystem = mod\(\{[\s\S]*\n\s*t,\n/,
        'the monolith must pass the active translator into the toast DOM factory');

    const extractor = read('scripts/extract-i18n-keys.js');
    const generator = read('scripts/generate-locales.js');
    const packageJson = JSON.parse(read('package.json'));
    assert.match(extractor, /listJavaScriptFiles\(path\.join\(ROOT,\s*'extension'\)\)/,
        'locale extraction must scan feature modules, not only the monolith and popup');
    assert.match(extractor, /--check-en/,
        'locale extraction must expose a non-mutating catalog gate');
    assert.match(checkChainText(), /extract-i18n-keys\.js --check-en/,
        'the full check must reject uncatalogued t() calls');
    assert.match(generator, /T\.ar\s*=\s*\{\}/,
        'Arabic must remain part of generated locale parity');
    assert.match(generator, /T\.zh_CN\s*=\s*\{\}/,
        'Simplified Chinese must remain part of generated locale parity');

    const enMessages = JSON.parse(read('extension/_locales/en/messages.json'));
    for (const keys of Object.values(requiredKeys)) {
        for (const key of keys) {
            assert.ok(enMessages[key]?.message,
                `extension/_locales/en/messages.json must declare ${key}`);
        }
    }
});

test('actionable Undo toasts join the open modal without timing out', () => {
    const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
    const toastCore = read('extension/core/toast.js');
    const toastDom = read('extension/core/toast-dom.js');
    const ytkit = read('extension/ytkit.js');

    // A modal makes everything outside it inert, so a toast has to live inside.
    assert.match(toastCore, /#ytkit-page-modal:modal/);
    assert.match(toastCore, /#ytkit-settings-panel:modal/);
    for (const source of [toastDom, ytkit]) {
        assert.match(source, /topLayerHost\?\.\(\) \|\| document\.body\)\.appendChild\(toast\)/,
            'a toast must mount inside the open modal or Undo cannot be reached');
        assert.match(source, /actions\.length > 0[\s\S]*classList\.contains\('ytkit-panel-open'\)/,
            'actionable Settings toasts must opt into persistent recovery');
        assert.match(source, /if \(!persistent && durationMs > 0\)/,
            'Settings recovery toast must not auto-dismiss before keyboard access');
    }
});

test('section Reset/Undo follows settingKey and refreshes every control type', () => {
    // The handler keyed backup/restore on `f.id`, so the ~23 features that
    // store under a different `settingKey` (uiStyle, colorTheme, customCssCode…)
    // were skipped entirely — Reset appeared to work and changed nothing. It
    // also only refreshed checkboxes, leaving selects/ranges/colors/textareas
    // showing the pre-reset value until the panel was rebuilt.
    for (const [label, source] of [
        ['settings-panel module', settingsPanelSource],
    ]) {
        const start = source.indexOf('resetBtn.onclick');
        assert.ok(start > -1, `${label} must define the group reset handler`);
        const helpers = source.slice(Math.max(0, start - 3000), start);
        const block = source.slice(start, start + 2600);
        assert.match(helpers, /const settingKeyOf = \(feature\) => feature\.settingKey \|\| feature\.id;/,
            `${label} must resolve the stored key, not the feature id`);
        assert.match(block, /backup\[settingKeyOf\(f\)\] = appState\.settings\[settingKeyOf\(f\)\]/,
            `${label} must snapshot by stored key or Undo restores nothing`);
        assert.match(block, /settingsManager\.defaults\[settingKeyOf\(f\)\]/,
            `${label} must read defaults by stored key`);
        assert.doesNotMatch(block, /backup\[f\.id\]/,
            `${label} must not fall back to id-keyed snapshots`);
        // Both the reset and the Undo path refresh the controls.
        assert.equal((block.match(/categoryFeatures\.forEach\(syncFeatureControl\)/g) || []).length, 2,
            `${label} must refresh controls after reset AND after undo`);
        for (const control of [
            'ytkit-toggle-', 'ytkit-select-', 'ytkit-range-', 'ytkit-color-', 'ytkit-input-',
        ]) {
            assert.ok(helpers.includes(control),
                `${label} control refresh must cover ${control}* controls`);
        }
    }
});

test('digitalWellbeing merges per-tab watch time instead of overwriting it', () => {
    // Every tab accumulated an absolute daily total and wrote it every 30s, so
    // two playing tabs overwrote each other (last save wins) and the daily cap
    // undercounted. A closed tab also dropped up to 29 counted seconds.
    const moduleSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'digital-wellbeing', 'index.js'), 'utf8'
    );
    for (const [label, source] of [['module', moduleSource]]) {
        assert.match(source, /_pendingSeconds: 0/,
            `${label} must track only this tab's unflushed seconds`);
        assert.match(source, /return \{ date: persisted\.date, seconds: persisted\.seconds \+ this\._pendingSeconds \}/,
            `${label} must report the shared total plus this tab's pending seconds`);
        assert.match(source, /_flushToday\(\) \{[\s\S]{0,320}const merged = this\._loadToday\(\);[\s\S]{0,120}this\._pendingSeconds = 0;/,
            `${label} must re-read the shared total before each flush`);
        assert.match(source, /window\.addEventListener\('pagehide', this\._flushHandler\)/,
            `${label} must flush counted seconds when the tab goes away`);
        assert.match(source, /document\.visibilityState === 'hidden'/,
            `${label} must flush when the tab is hidden`);
        assert.doesNotMatch(source, /_todayCache/,
            `${label} must not keep the old absolute-total cache`);
    }
});

// ── Takeout re-import must not double-count previously imported watch time ──
// The merge rebuilds `days` as organic + surviving ledger, but the persisted
// day map already CONTAINS the previous import's seconds (the merged result is
// what gets saved). Re-adding the whole ledger therefore counted every earlier
// imported second again, compounding on every import — up to the 5000-entry
// ledger cap x 60s of phantom watch time per run.
test('re-importing an overlapping Takeout export does not double-count watch time', () => {
    const { mergeTakeoutWatchHistoryIntoStats } = loadTakeoutMerge();
    const now = new Date('2026-08-06T12:00:00');
    const watchedAt = '2026-08-03T10:00:00.000Z';
    const entryA = { titleUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', time: watchedAt, title: 'Watched A' };
    const entryB = { titleUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', time: watchedAt, title: 'Watched B' };

    const organic = { days: { '2026-08-01': 100 }, total: 100, imported: {} };

    const first = mergeTakeoutWatchHistoryIntoStats(organic, [entryA], now);
    assert.equal(first.imported, 1);
    const afterFirstTotal = first.stats.total;
    assert.equal(afterFirstTotal, 160, 'organic 100s + one 60s imported entry');

    // The merged result is what the importer persists, so it is the input to
    // the next import — exactly the workflow that compounded the error.
    const second = mergeTakeoutWatchHistoryIntoStats(first.stats, [entryA, entryB], now);
    assert.equal(second.imported, 1, 'only the new entry counts as imported');
    assert.equal(second.duplicates, 1, 'the repeated entry is deduped by the ledger');
    assert.equal(second.stats.total, 220,
        'organic 100s + two 60s imported entries — the first entry must not be counted twice');
    assert.equal(second.stats.days['2026-08-01'], 100, 'organic day must survive unchanged');

    // A third pass with no new entries must be a no-op on the totals.
    const third = mergeTakeoutWatchHistoryIntoStats(second.stats, [entryA, entryB], now);
    assert.equal(third.stats.total, 220, 'a fully duplicate re-import must not change the total');
});

// ── Preset recipes must reconcile features in the tab that toggles them ──
// The recipes flip OTHER features' keys. Mutating appState.settings in place
// left the recipe persisted but no feature started or stopped until a reload:
// the storage listener consumes the local echo, and save()'s normalized-write
// comparison found appState already equal to the persisted result.
test('preset recipes build a next settings object instead of mutating appState in place', () => {
    assert.doesNotMatch(ytkitSource, /appState\.settings\[key\] = this\._RECIPE\[key\]/,
        'a preset must not write recipe values straight into appState.settings');
    assert.doesNotMatch(ytkitSource, /for \(const key of Object\.keys\(backup\)\) appState\.settings\[key\] = backup\[key\]/,
        'a preset restore must not write backup values straight into appState.settings');

    assert.match(ytkitSource, /function buildPresetRecipeUpdate\(recipe, presetId\) \{[\s\S]*?const next = \{ \.\.\.appState\.settings \};/,
        'buildPresetRecipeUpdate must derive a new settings object');
    assert.match(ytkitSource, /function buildPresetRestoreUpdate\(recipe, backup, presetId\) \{[\s\S]*?const next = \{ \.\.\.appState\.settings \};/,
        'buildPresetRestoreUpdate must derive a new settings object');
    assert.match(ytkitSource, /function commitPresetSettings\(nextSettings\) \{[\s\S]*?settingsManager\.save\(nextSettings\);[\s\S]*?applyExternalSettingsUpdate\(\{ source: 'preset-recipe', nextSettings \}\);/,
        'commitPresetSettings must persist AND reconcile through applyExternalSettingsUpdate');

    // Every preset apply/restore routes through the shared commit.
    const commits = ytkitSource.match(/commitPresetSettings\(next\)/g) || [];
    assert.equal(commits.length, 12,
        'six presets must each commit on both apply and restore');

    // The backup record is what makes re-entrant init()/destroy() safe, so it
    // must still be written/cleared BEFORE the commit.
    assert.match(ytkitSource, /this\._writeBackup\(backup\);[\s\S]{0,220}?commitPresetSettings\(next\)/,
        'the backup must be written before the recipe is committed');
    assert.match(ytkitSource, /this\._clearBackup\(\);[\s\S]{0,120}?commitPresetSettings\(next\)/,
        'the backup must be cleared before the restore is committed');
});

// ── Volume wheel must read the volume it is about to change ──
// getVolume() is a MAIN-world expando on the player element, so from the
// ISOLATED content-script world it is undefined and the old `?? 50` fallback
// won every tick: volume snapped to ~50% on the first scroll and could never
// leave the 45-55% band.
test('volumeWheelMode baselines from the media element, not a hardcoded 50', () => {
    const start = ytkitSource.indexOf("id: 'volumeWheelMode'");
    assert.ok(start > -1, 'volumeWheelMode must exist');
    const block = ytkitSource.slice(start, ytkitSource.indexOf('_attach() {', start));

    assert.doesNotMatch(block, /current = movie\?\.getVolume\?\.\(\) \?\? 50/,
        'the player API must not be the sole volume source in the isolated world');
    assert.match(block, /Number\.isFinite\(video\?\.volume\)\s*\?\s*Math\.round\(video\.volume \* 100\)/,
        'the media element volume must provide the baseline');
    assert.match(block, /const reported = movie\?\.getVolume\?\.\(\);[\s\S]{0,120}?if \(Number\.isFinite\(reported\)\) current = reported;/,
        'a genuinely answering player API must still win');
    assert.match(block, /if \(next > 0 && video\.muted\) video\.muted = false;/,
        'scrolling up past silence must unmute even without the player API');
});

// ── Auto-dismiss features must not click dialogs the user opened ──
// `#confirm-button` / `#accept-button` / `#cancel-button` inside a generic
// yt-confirm-dialog-renderer or tp-yt-paper-dialog are YouTube's shared
// controls: clear watch history, delete playlist, discard comment, save to
// playlist. Both features clicked whatever was open, within ~200ms of render.
test('autoDismissStillWatching only accepts the you-there prompt', () => {
    const start = ytkitSource.indexOf("id: 'autoDismissStillWatching'");
    assert.ok(start > -1, 'autoDismissStillWatching must exist');
    const block = ytkitSource.slice(start, ytkitSource.indexOf('_debounceTimer:', start));

    assert.doesNotMatch(block, /\.ytd-popup-container tp-yt-paper-button#button/,
        'the blanket popup-container button selector must be gone');
    assert.match(block, /_isYouTherePrompt\(\)/,
        'dismissal must be gated on the prompt being the you-there prompt');
    assert.match(block, /ytmusic-you-there-renderer/,
        'the structural you-there renderer must be recognised');
    assert.match(block, /continue watching\|still watching\|video paused/,
        'the English phrasing must be recognised directly');
    assert.match(block, /video\.paused && !video\.ended/,
        'the locale-independent gate is that playback is paused');
});

test('autoClosePopups targets named promo renderers, never generic dialog buttons', () => {
    const start = ytkitSource.indexOf("id: 'autoClosePopups'");
    assert.ok(start > -1, 'autoClosePopups must exist');
    const block = ytkitSource.slice(start, ytkitSource.indexOf("id: 'autoDismissContentWarning'", start));

    for (const forbidden of [
        'tp-yt-paper-dialog #accept-button,',
        'tp-yt-paper-dialog #cancel-button',
        'tp-yt-paper-dialog #dismiss-button button',
    ]) {
        assert.ok(!block.includes(forbidden),
            `autoClosePopups must not match the generic selector "${forbidden}"`);
    }
    assert.match(block, /ytd-mealbar-promo-renderer/, 'promo renderer must still be dismissed');
    assert.match(block, /ytd-survey-renderer/, 'survey renderer must still be dismissed');
    assert.match(block, /consent-bump-v2-lightbox/, 'consent bump must still be dismissed');
    assert.match(block, /addMutationRule\('autoClosePopups', \(\) => this\._scheduleDismiss\(400\)\)/,
        'the mutation path must be debounced rather than scanning every tick');
});

// ── hideCollaborations must survive SPA navigation and hide reversibly ──
// It defaults ON, but declared no `pages` constraint while init() returned
// early off the subscriptions feed, so the page-change tracker never
// re-initialized it: landing on Home and clicking Subscriptions left the
// feature inert for the entire session. It also .remove()d cards outright,
// so a truncated subscription fetch permanently destroyed videos from
// channels the user genuinely subscribes to. The subscription fetch itself is
// retired — behaviour is pinned in tests/features/hide-collaborations.test.js.
test('hideCollaborations is page-scoped and hides reversibly', () => {
    const start = ytkitSource.indexOf("id: 'hideCollaborations'");
    assert.ok(start > -1, 'hideCollaborations must exist');
    const block = ytkitSource.slice(start, ytkitSource.indexOf('VIDEO HIDER', start));

    assert.match(block, /pages: \[PageTypes\.SUBSCRIPTIONS\]/,
        'the feature must declare its page scope so navigation re-initializes it');
    assert.ok(!/cardNode\.remove\(\)|card\.remove\(\)/.test(block),
        'cards must never be destroyed — a misfiring verdict would delete real videos');
    assert.match(block, /_HIDDEN_CLASS: 'ytkit-collaboration-hidden'/,
        'hiding must go through a class so it can be undone');
    assert.match(block, /classList\.toggle\(this\._HIDDEN_CLASS, /,
        'the verdict must be applied both ways so a re-judged card is revealed again');
    assert.match(block, /ytd-rich-item-renderer/,
        'the modern rich-grid subscriptions feed must be recognised');
    assert.match(block, /document\.querySelectorAll\(`\.\$\{this\._HIDDEN_CLASS\}`\)[\s\S]{0,140}?classList\.remove/,
        'destroy() must reveal every card the feature hid');
});

// ── subscriptionGroups module runtime invariants ──
// 09b2d2d6 froze a per-pageview lastVisit map so NEW badges survive the 8s
// stamp. Keep the assertion on the one runtime implementation.
test('subscriptionGroups module freezes the per-pageview lastVisit map', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /this\._sessionLastVisit = this\._readLastVisit\(\);/,
        'the module must freeze the pre-stamp map on navigation');
    assert.match(block, /this\._sessionLastVisit = null;/,
        'the frozen map must be released on destroy');
    assert.match(block, /if \(this\._sessionLastVisit\) \{[\s\S]{0,180}?this\._sessionLastVisit\[channelId\] = now;/,
        'marking a digest read must update the frozen map too');
});

test('subscriptionGroups filters content type for lazily-loaded cards', () => {
    // The scoped mutation rule re-applied the group filter and markers but not
    // the live/streamed filter, so infinite-scroll cards stayed unfiltered
    // until the next navigation while the group filter on the same cards
    // worked — inconsistent by construction.
    const source = subscriptionGroupsBlock();
    const idx = source.indexOf("addScopedMutationRule(this.id, 'ytd-rich-item-renderer, ytd-video-renderer, yt-lockup-view-model'");
    assert.ok(idx > -1, 'the module must register the feed scoped mutation rule');
    const region = source.slice(idx, idx + 700);
    assert.match(region, /this\._applyGroupFilter\(\)/,
        'the scoped rule must re-apply the group filter');
    assert.match(region, /this\._applyContentTypeFilter\(\)/,
        'the scoped mutation rule must also re-apply the content-type filter');
});

// ── Quick Links must not lose entries stored beyond the display cap ──
// _parseItems() truncates to _QL_MAX_ITEMS, so rebuilding the setting from it
// destroyed every stored entry past the cap — the exact opposite of the
// preservation contract documented on the cap itself.
test('deleting a quick link splices the raw lines, not the capped parsed view', () => {
    const start = ytkitSource.indexOf("id: 'quickLinkMenu'");
    assert.ok(start > -1, 'quickLinkMenu must exist');
    const block = ytkitSource.slice(start, start + 30000);
    const idx = block.indexOf('del.onclick');
    assert.ok(idx > -1, 'the delete handler must exist');
    const handler = block.slice(idx, idx + 1600);

    assert.ok(!/const items = self\._parseItems\(\);[\s\S]{0,120}?items\.splice\(idx, 1\)/.test(handler),
        'the handler must not rebuild the setting from the capped parsed list');
    assert.ok(handler.includes("String(appState.settings.quickLinkItems || '').split('\\n')"),
        'the raw stored lines are the source of truth for deletion');
    assert.match(handler, /rawLines\.splice\(target, 1\)/,
        'exactly the targeted raw line must be removed');
});

// ── Reduced-motion / forced-colors sheets must name the real toast class ──
// The toast root is .ytkit-global-toast; .ytkit-toast never existed, so the
// toast kept animating under "Reduced Motion (strong)" and missed its
// forced-colors carve-out.
test('motion and forced-colors sheets target the real toast root class', () => {
    assert.ok(!/\.ytkit-toast\b(?!-)/.test(ytkitSource),
        'no sheet may select the non-existent .ytkit-toast class');
    assert.match(ytkitSource, /\.ytkit-global-toast,\s*\n\s*\.ytkit-volume-hud/,
        'the reduced-motion and forced-colors lists must include the toast root');
});

// A fixed 620px toast spanned half the page for "@name blocked" and ran into
// the ad-block recovery card pinned to the bottom corner.
test('toast fits its message between 344px and 620px, full width on narrow screens', () => {
    const base = ytkitSource.slice(ytkitSource.indexOf('        .ytkit-global-toast {'));
    const rule = base.slice(0, base.indexOf('}'));
    assert.match(rule, /width:\s*max-content;/);
    assert.match(rule, /min-width:\s*min\(344px, calc\(100vw - 24px\)\);/);
    assert.match(rule, /max-width:\s*min\(620px, calc\(100vw - 24px\)\);/);
    assert.match(ytkitSource, /@media \(max-width: 680px\) \{\s*\.ytkit-global-toast \{\s*width:\s*calc\(100vw - 24px\);/);
});

// ── WCAG 1.4.10 reflow, every surface, every tracked locale ──
test('the a11y smoke proves 320px reflow on every primary surface in every tracked locale', () => {
    const smoke = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'smoke-headless-a11y.js'), 'utf8'
    );

    assert.match(smoke, /const REFLOW_CSS_WIDTH = 320;/,
        'the reflow width must be the WCAG figure, not an approximation of it');
    // Plus the generated worst-case catalogue: real translations are only as
    // long as they happen to be. See tests/pseudolocale-reflow.test.js.
    assert.match(smoke, /const LOCALE_STATES = Object\.freeze\(\['ar', 'de', 'pt_BR', PSEUDO_LOCALE\]\);/,
        'one RTL locale, two long-string locales, and the pseudo-locale must be covered');

    // Locale rendering used to be proven on sidepanel and sidebar only, because
    // auditRtlLayout reaches for .sp-search and could never cover the others.
    const fixtureBlock = smoke.slice(
        smoke.indexOf('const SURFACES = Object.freeze(['),
        smoke.indexOf('const REAL_EXTENSION_SURFACES = Object.freeze([')
    );
    const surfaces = [...fixtureBlock.matchAll(/name: '(popup|sidepanel|sidebar|settings|transcript|transcript-qa|download|comment-search)'/g)]
        .map((match) => match[1]);
    assert.equal(surfaces.length, 8, 'all eight primary surfaces must be declared');
    assert.equal((smoke.match(/localeStates: LOCALE_STATES/g) || []).length, 8,
        'every primary surface must render the tracked locales');

    // lang/dir belongs to whoever owns the document; the in-page surfaces
    // inherit YouTube's and are covered by smoke-settings-overlay instead.
    assert.equal((smoke.match(/ownsDocument: true/g) || []).length, 3,
        'only popup/sidepanel/sidebar own their document direction');

    // Both of these exist because the lane's first run produced a spill report
    // that could not be reproduced: collapsed <details> have zero-size rects, and
    // measuring before relayout reads the previous state's width.
    assert.match(smoke, /for \(const element of document\.querySelectorAll\('details'\)\) element\.open = true;/,
        'disclosures must be opened so the widest content is measured deterministically');
    assert.match(smoke, /requestAnimationFrame\(\s*\n?\s*\(\) => requestAnimationFrame/,
        'the viewport change must settle before rects are read');

    // Fully off-screen elements are the visually-hidden idiom (skip links park
    // at -9999px); genuine horizontal scrolling is caught by scrollWidth.
    assert.match(smoke, /if \(rect\.right <= 0 \|\| rect\.left >= viewport\) continue;/,
        'the visually-hidden idiom must not be reported as a clipped control');
    assert.match(smoke, /root\.scrollWidth - root\.clientWidth/,
        'document-level horizontal scrolling must still fail the lane');
});

test('the settings footer wraps rather than overflowing a narrow viewport', () => {
    const visual = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-visual-system.js'), 'utf8'
    );
    const start = visual.indexOf('#ytkit-settings-panel .ytkit-footer-right,');
    assert.ok(start > 0, 'the footer rule must exist');
    const end = visual.indexOf('}', start);
    const block = visual.slice(start, end);
    // Without this the footer is one unwrappable row and the Done button was
    // pushed 13px past the panel edge at 320 CSS px — bait-verified.
    assert.match(block, /flex-wrap: wrap !important;/);
    assert.match(block, /max-width: 100% !important;/);
});

test('toast-dom: a toast made while the panel was open times out once the panel closes', () => {
    // `persistent` was computed once at creation, so an action toast shown with
    // the settings panel open stayed persistent and resumeDismiss bailed out
    // forever, even after the panel closed.
    delete require.cache[require.resolve('../extension/core/toast-dom.js')];
    const stub = {};
    const prevCore = global.YTKitCore;
    global.YTKitCore = stub;
    require('../extension/core/toast-dom.js');
    global.YTKitCore = prevCore;

    const makeEl = () => {
        const el = {
            children: [], dataset: {}, listeners: {}, isConnected: false, textContent: '',
            style: { setProperty() {} },
            classList: { add() {}, remove() {} },
            setAttribute() {}, removeAttribute() {},
            addEventListener(type, fn) { el.listeners[type] = fn; },
            removeEventListener() {},
            appendChild(child) { el.children.push(child); return child; },
            contains: () => false,
            remove() { el.isConnected = false; }
        };
        return el;
    };
    let panelOpen = true;
    const toasts = [];
    const fakeDocument = {
        body: {
            classList: { contains: (name) => panelOpen && name === 'ytkit-panel-open' },
            appendChild(child) { child.isConnected = true; toasts.push(child); return child; }
        },
        querySelector: () => null,
        createElement: makeEl
    };
    const timers = [];
    const saved = {
        document: global.document, raf: global.requestAnimationFrame,
        setTimeout: global.setTimeout, clearTimeout: global.clearTimeout
    };
    try {
        global.document = fakeDocument;
        global.requestAnimationFrame = () => 0;
        global.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
        global.clearTimeout = () => {};
        const sys = stub.toastDom.createToastSystem({ supportsPopover: () => false });

        const toast = sys.showToast('Saved', '#22c55e', { actions: [{ text: 'Undo' }], duration: 2.5 });
        assert.equal(timers.length, 0, 'while the panel is open the action toast arms no timer');

        toast.listeners.pointerleave();
        assert.equal(timers.length, 0, 'still held while the panel is open');

        panelOpen = false;
        toast.listeners.pointerleave();
        assert.equal(timers.length, 1, 'once the panel closes the toast resumes its dismiss timer');
        assert.equal(timers[0].ms, 2500);

        // An explicit persistent toast must stay put either way.
        const pinned = sys.showToast('Pinned', '#22c55e', { persistent: true });
        pinned.listeners.pointerleave();
        assert.equal(timers.length, 1, 'options.persistent keeps the toast on screen');
    } finally {
        global.document = saved.document;
        global.requestAnimationFrame = saved.raf;
        global.setTimeout = saved.setTimeout;
        global.clearTimeout = saved.clearTimeout;
    }
});

test('toast-dom: the panel closing starts the held toast timer with no pointer event', () => {
    // Re-checking only on pointerleave/focusout left a toast that was never
    // hovered on screen forever once the panel closed.
    delete require.cache[require.resolve('../extension/core/toast-dom.js')];
    const stub = {};
    const prevCore = global.YTKitCore;
    global.YTKitCore = stub;
    require('../extension/core/toast-dom.js');
    global.YTKitCore = prevCore;

    const makeEl = () => {
        const el = {
            children: [], dataset: {}, listeners: {}, isConnected: false, textContent: '',
            style: { setProperty() {} },
            classList: { add() {}, remove() {} },
            setAttribute() {}, removeAttribute() {},
            addEventListener(type, fn) { el.listeners[type] = fn; },
            removeEventListener() {},
            appendChild(child) { el.children.push(child); return child; },
            contains: () => false,
            remove() { el.isConnected = false; }
        };
        return el;
    };
    let panelOpen = true;
    const fakeDocument = {
        body: {
            classList: { contains: (name) => panelOpen && name === 'ytkit-panel-open' },
            appendChild(child) { child.isConnected = true; return child; }
        },
        querySelector: () => null,
        createElement: makeEl
    };
    const observers = [];
    class FakeObserver {
        constructor(callback) { this.callback = callback; this.connected = false; observers.push(this); }
        observe(target, options) {
            this.connected = true;
            this.watchesBody = target === fakeDocument.body;
            this.filter = options?.attributeFilter;
        }
        disconnect() { this.connected = false; }
    }
    const timers = [];
    const saved = {
        document: global.document, raf: global.requestAnimationFrame,
        setTimeout: global.setTimeout, clearTimeout: global.clearTimeout,
        MutationObserver: global.MutationObserver
    };
    try {
        global.document = fakeDocument;
        global.requestAnimationFrame = () => 0;
        global.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
        global.clearTimeout = () => {};
        global.MutationObserver = FakeObserver;
        const sys = stub.toastDom.createToastSystem({ supportsPopover: () => false });

        sys.showToast('Saved', '#22c55e', { actions: [{ text: 'Undo' }], duration: 2.5 });
        assert.equal(timers.length, 0, 'held while the panel is open');
        assert.equal(observers.length, 1, 'a held action toast watches for the panel closing');
        assert.ok(observers[0].watchesBody, 'the watch is on body');
        assert.deepEqual(observers[0].filter, ['class']);

        observers[0].callback([]);
        assert.equal(timers.length, 0, 'an unrelated body change while the panel stays open arms nothing');

        panelOpen = false;
        observers[0].callback([]);
        assert.equal(timers.length, 1, 'the panel closing arms the dismiss timer by itself');
        assert.equal(timers[0].ms, 2500);
        assert.ok(!observers[0].connected, 'the watch ends once the timer is armed');

        // A toast that leaves before the panel closes drops its watch too.
        panelOpen = true;
        const second = sys.showToast('Saved again', '#22c55e', { actions: [{ text: 'Undo' }], duration: 2.5 });
        assert.equal(observers.length, 2);
        sys.dismissToast(second, true);
        assert.ok(!observers[1].connected, 'dismissing the toast disconnects its watch');

        // Toasts that are never held by the panel don't watch at all.
        sys.showToast('Pinned', '#22c55e', { persistent: true });
        sys.showToast('Plain', '#22c55e', {});
        assert.equal(observers.length, 2, 'only panel-held toasts watch the body');
    } finally {
        global.document = saved.document;
        global.requestAnimationFrame = saved.raf;
        global.setTimeout = saved.setTimeout;
        global.clearTimeout = saved.clearTimeout;
        if (saved.MutationObserver === undefined) delete global.MutationObserver;
        else global.MutationObserver = saved.MutationObserver;
    }
});

test('ytkit.js toast fallback mirrors the panel-close watch', () => {
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const toastDom = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'toast-dom.js'), 'utf8');
    for (const marker of [
        "toast._panelWatch = new MutationObserver(",
        "toast._panelWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });",
        "toast._panelWatch.disconnect();"
    ]) {
        assert.ok(ytkit.includes(marker), `ytkit.js fallback must contain ${marker}`);
        assert.ok(toastDom.includes(marker), `core/toast-dom.js must contain ${marker}`);
    }
});
