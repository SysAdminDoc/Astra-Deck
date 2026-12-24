#!/usr/bin/env node
'use strict';

// Rendered visual smoke for the in-page settings overlay.
//
// Static a11y/theme audits (audit-overlays-a11y.js, check-contrast.js) pin
// source contracts but cannot prove the settings window actually RENDERS.
// This smoke stages the real ISOLATED-world content-script stack onto a
// local fixture page with a minimal chrome-API stub, opens the overlay
// through the real YTKIT_OPEN_PANEL message path in Chromium,
// captures desktop plus legacy narrow-window screenshots for dark/light/RTL states, and fails
// on blank render, horizontal overflow, a missing close/focus target, or
// unreadable primary controls.
//
// Usage: npm run smoke:settings-overlay [-- --browser <path>] [--keep-stage]
//        npm run smoke:settings-overlay -- --desktop-only
//        npm run smoke:settings-overlay -- --health-only
//        YTKIT_VISUAL_ISOLATED=1 node scripts/smoke-settings-overlay.js --headed-private
// Screenshots land in build/settings-overlay-smoke/.

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const WebSocket = require('ws');
const { copyDir } = require('../build-extension.js');
const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema.js');

const REPO_ROOT = path.join(__dirname, '..');
const EXT_DIR = path.join(REPO_ROOT, 'extension');
const OUT_DIR = path.join(REPO_ROOT, 'build', 'settings-overlay-smoke');
const PANEL_SELECTOR = '#ytkit-settings-panel, [data-ytkit-surface="control-center"], .ytkit-control-center, #ytkit-panel, .ytkit-panel';
const VISUAL_SETTING_KEYS = Object.freeze(SETTINGS_SCHEMA
    .filter(({ category }) => category === 'shell' || category === 'subtitles')
    .map(({ key }) => key));
const VISUAL_SETTING_KEY_SET = new Set(VISUAL_SETTING_KEYS);

const STATES = [
    { name: 'desktop-dark', width: 1440, height: 900, dark: true, dir: 'ltr', mobile: false },
    { name: 'desktop-light', width: 1440, height: 900, dark: false, dir: 'ltr', mobile: false },
    { name: 'desktop-rtl', width: 1440, height: 900, dark: true, dir: 'rtl', mobile: false },
    { name: 'desktop-wide', width: 1920, height: 1080, dark: true, dir: 'ltr', mobile: false },
    { name: 'tablet-dark', width: 760, height: 900, dark: true, dir: 'ltr', mobile: false },
    // mobile: false is deliberate — YouTube desktop is not a mobile-UA site;
    // the honest narrow-screen case is a desktop window at phone width, where
    // window.innerWidth really is 390 (mobile emulation without a viewport
    // meta falls back to a 980px layout viewport and hides real overflow).
    { name: 'mobile-dark', width: 390, height: 844, dark: true, dir: 'ltr', mobile: false },
    { name: 'mobile-light', width: 390, height: 844, dark: false, dir: 'ltr', mobile: false },
];

function parseArgs(argv) {
    const opts = {
        browser: '',
        keepStage: false,
        healthOnly: false,
        headedPrivate: false,
        desktopOnly: false,
        timeoutMs: 45000
    };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--browser') { opts.browser = path.resolve(argv[++i] || ''); continue; }
        if (arg === '--keep-stage') { opts.keepStage = true; continue; }
        if (arg === '--health-only') { opts.healthOnly = true; continue; }
        if (arg === '--headed-private') { opts.headedPrivate = true; continue; }
        if (arg === '--desktop-only') { opts.desktopOnly = true; continue; }
        if (arg === '--timeout') { opts.timeoutMs = Number(argv[++i]) || opts.timeoutMs; continue; }
        throw new Error(`unknown argument: ${arg}`);
    }
    return opts;
}

function findBrowser(cliPath) {
    const candidates = [];
    const push = (p) => { if (p) candidates.push(p); };
    push(cliPath);
    push(process.env.CHROMIUM_PATH);
    push(process.env.CHROME_PATH);
    push(process.env.EDGE_PATH);
    if (process.platform === 'win32') {
        const pf = process.env.ProgramFiles || 'C:\\Program Files';
        const pfx86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
        push(path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'));
        push(path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
        push(path.join(pfx86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    } else if (process.platform === 'darwin') {
        push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
        push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    } else {
        push('/usr/bin/google-chrome');
        push('/usr/bin/chromium');
        push('/usr/bin/chromium-browser');
    }
    return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const CHROME_STUB = `'use strict';
// Minimal chrome-API stub so the real content-script stack boots on a
// local fixture page. Storage is in-memory; onMessage listeners are
// captured so the smoke can drive the real YTKIT_OPEN_PANEL path.
(() => {
    const store = Object.create(null);
    const smokeParams = new URLSearchParams(globalThis.location?.search || '');
    const injectedRuntimeSettings = null; // __ASTRA_SMOKE_RUNTIME_SETTINGS__
    const seededRuntimeSettings = { transcriptViewer: true };
    if (smokeParams.get('settingsDiff') === '1') {
        Object.assign(seededRuntimeSettings, {
            githubFullProfile: true,
            customCssCode: '/* astra-settings-diff-smoke-secret */'
        });
    }
    if (smokeParams.get('filterGrant') === '1') {
        Object.assign(seededRuntimeSettings, {
            privacyDataFlowPanel: true,
            hideVideosFilterListUrl: 'https://lists.example.com/rules.json'
        });
    }
    store.ytSuiteSettings = injectedRuntimeSettings || seededRuntimeSettings;
    const permissionOrigins = new Set(smokeParams.get('filterGrant') === '1'
        ? ['https://lists.example.com/*']
        : []);
    const requestedLocale = smokeParams.get('locale');
    if (requestedLocale) store._localeOverride = requestedLocale;
    const messageListeners = [];
    const changeListeners = [];
    let zeroAdPauseUntil = null;
    const normalizeKeys = (keys) => {
        if (keys == null) return Object.keys(store);
        if (typeof keys === 'string') return [keys];
        if (Array.isArray(keys)) return keys;
        return Object.keys(keys);
    };
    const readOut = (keys) => {
        const out = {};
        for (const key of normalizeKeys(keys)) {
            if (key in store) out[key] = store[key];
            else if (keys && typeof keys === 'object' && !Array.isArray(keys)) out[key] = keys[key];
        }
        return out;
    };
    const settle = (value, cb) => {
        if (typeof cb === 'function') {
            if (value && typeof value.then === 'function') { value.then(cb); return undefined; }
            cb(value);
            return undefined;
        }
        return Promise.resolve(value);
    };
    const clone = (value) => value === undefined
        ? undefined
        : JSON.parse(JSON.stringify(value));
    const permissionRequestOrigins = (request) => Array.isArray(request?.origins)
        ? request.origins.filter((origin) => typeof origin === 'string' && origin)
        : [];
    const handleRuntimeMessage = (message) => {
        const current = clone(store.ytSuiteSettings || {});
        if (message?.type === 'YTKIT_MUTATE_SETTING') {
            const next = { ...current, [message.key]: clone(message.value) };
            store.ytSuiteSettings = next;
            return {
                ok: true,
                persisted: true,
                key: message.key,
                previous: clone(current[message.key]),
                value: clone(next[message.key]),
                settings: clone(next)
            };
        }
        if (message?.type === 'YTKIT_MUTATE_SETTINGS') {
            const next = { ...current, ...clone(message.changes || {}) };
            store.ytSuiteSettings = next;
            return { ok: true, persisted: true, previous: current, value: clone(next), settings: clone(next) };
        }
        if (message?.type === 'YTKIT_REPLACE_SETTINGS') {
            const next = clone(message.settings || {});
            store.ytSuiteSettings = next;
            return { ok: true, persisted: true, previous: current, value: clone(next), settings: clone(next) };
        }
        if (message?.type === 'YTKIT_ZERO_AD_STATUS') {
            const paused = Number.isFinite(zeroAdPauseUntil) && zeroAdPauseUntil > Date.now();
            return {
                ok: true,
                rulesetId: 'astra_zero_ads',
                enabled: !paused,
                enabledRulesets: paused ? [] : ['astra_zero_ads'],
                paused,
                pauseUntil: paused ? zeroAdPauseUntil : null,
                pauseDurationMs: 15 * 60 * 1000
            };
        }
        if (message?.type === 'YTKIT_ZERO_AD_PAUSE_SESSION') {
            zeroAdPauseUntil = Date.now() + (15 * 60 * 1000);
            return {
                ok: true,
                rulesetId: 'astra_zero_ads',
                enabled: false,
                enabledRulesets: [],
                paused: true,
                pauseUntil: zeroAdPauseUntil,
                pauseDurationMs: 15 * 60 * 1000
            };
        }
        if (message?.type === 'YTKIT_ZERO_AD_RESUME_SESSION') {
            zeroAdPauseUntil = null;
            return {
                ok: true,
                rulesetId: 'astra_zero_ads',
                enabled: true,
                enabledRulesets: ['astra_zero_ads'],
                paused: false,
                pauseUntil: null,
                pauseDurationMs: 15 * 60 * 1000
            };
        }
        if (message?.type === 'YTKIT_GET_LOCALE_MESSAGES') {
            // The page asks the worker for a language file (a content script
            // can't fetch _locales). Answer the way background.js does, from
            // the staged copy, so a locale lane renders that locale.
            return fetch(new URL('_locales/' + message.locale + '/messages.json', document.baseURI).href)
                .then((response) => {
                    if (!response.ok) throw new Error('Language file returned HTTP ' + response.status + '.');
                    return response.json();
                })
                .then((raw) => {
                    const messages = {};
                    for (const [key, entry] of Object.entries(raw)) {
                        if (typeof entry?.message === 'string') messages[key] = entry.message;
                    }
                    return { ok: true, messages };
                })
                .catch((error) => ({ ok: false, error: error?.message || 'The language file could not be read.' }));
        }
        return {};
    };
    const storageArea = {
        get: (keys, cb) => settle(readOut(keys), cb),
        set: (items, cb) => { Object.assign(store, items); return settle(undefined, cb); },
        remove: (keys, cb) => {
            for (const key of normalizeKeys(keys)) delete store[key];
            return settle(undefined, cb);
        },
        clear: (cb) => {
            for (const key of Object.keys(store)) delete store[key];
            return settle(undefined, cb);
        },
        getBytesInUse: (_keys, cb) => settle(JSON.stringify(store).length, cb)
    };
    const noOpEvent = { addListener() {}, removeListener() {} };
    globalThis.chrome = {
        runtime: {
            id: 'ytkit-smoke-fixture',
            getURL: (p) => new URL(p, document.baseURI).href,
            getManifest: () => ({
                version: '0.0.0-smoke',
                host_permissions: ['https://*.youtube.com/*'],
                optional_host_permissions: ['https://*/*']
            }),
            sendMessage: (msg, cb) => settle(handleRuntimeMessage(msg), cb),
            onMessage: {
                addListener: (fn) => messageListeners.push(fn),
                removeListener: (fn) => {
                    const index = messageListeners.indexOf(fn);
                    if (index >= 0) messageListeners.splice(index, 1);
                }
            },
            lastError: null
        },
        storage: {
            local: storageArea,
            session: storageArea,
            onChanged: { addListener: (fn) => changeListeners.push(fn) }
        },
        i18n: {
            getMessage: () => '',
            getUILanguage: () => new URLSearchParams(location.search).get('locale')
                || (document.documentElement.dir === 'rtl' ? 'ar' : 'en')
        },
        permissions: {
            contains: (request, cb) => settle(
                permissionRequestOrigins(request).every((origin) => permissionOrigins.has(origin)),
                cb
            ),
            getAll: (cb) => settle({ origins: Array.from(permissionOrigins), permissions: [] }, cb),
            request: (request, cb) => {
                for (const origin of permissionRequestOrigins(request)) permissionOrigins.add(origin);
                return settle(true, cb);
            },
            remove: (request, cb) => {
                let removed = false;
                for (const origin of permissionRequestOrigins(request)) {
                    removed = permissionOrigins.delete(origin) || removed;
                }
                return settle(removed, cb);
            },
            onAdded: noOpEvent,
            onRemoved: noOpEvent
        },
        tabs: {
            query: (_q, cb) => settle([], cb),
            sendMessage: (_id, _msg, cb) => settle({}, cb),
            create: (_opts, cb) => settle({ id: 1 }, cb)
        },
        sidePanel: { open: (_opts, cb) => settle(undefined, cb) },
        downloads: { download: (_opts, cb) => settle(1, cb) },
        action: { openPopup: (cb) => settle(undefined, cb) },
        extension: { inIncognitoContext: false }
    };
    globalThis.__ytkitSmoke = {
        openPanel() {
            let dispatched = 0;
            for (const listener of messageListeners) {
                try { listener({ type: 'YTKIT_OPEN_PANEL' }, {}, () => {}); dispatched += 1; }
                catch (err) { console.warn('smoke openPanel listener failed', err); }
            }
            return dispatched;
        },
        listenerCount: () => messageListeners.length,
        permissionOrigins: () => Array.from(permissionOrigins),
        readLocale: () => store._localeOverride || '',
        readSettings: () => clone(store.ytSuiteSettings || {}),
        writeSettings(patch) {
            const oldValue = clone(store.ytSuiteSettings || {});
            const newValue = { ...oldValue, ...clone(patch || {}) };
            store.ytSuiteSettings = newValue;
            const changes = { ytSuiteSettings: { oldValue, newValue: clone(newValue) } };
            for (const listener of changeListeners) listener(changes, 'local');
            return clone(newValue);
        }
    };
})();
`;

const IN_PAGE_CHECKS = `(() => {
    const PANEL_SELECTOR = ${JSON.stringify(PANEL_SELECTOR)};
    const failures = [];
    const panel = document.querySelector(PANEL_SELECTOR);
    if (!panel) return JSON.stringify({ failures: ['settings overlay root not found (' + PANEL_SELECTOR + ')'] });
    if (panel.tagName !== 'DIALOG') failures.push('settings panel is not a dialog');
    if (!panel.matches(':modal')) failures.push('settings panel did not open modally');
    const rect = panel.getBoundingClientRect();
    const controls = panel.querySelectorAll('button, input, select, textarea, [role="tab"]');
    if (rect.width < 280 || rect.height < 300) {
        failures.push('blank/collapsed render: panel rect ' + Math.round(rect.width) + 'x' + Math.round(rect.height));
    }
    if (controls.length < 10) {
        failures.push('blank render: only ' + controls.length + ' interactive controls inside the panel');
    }
    if (rect.left < -1 || rect.right > window.innerWidth + 1) {
        const panelStyle = getComputedStyle(panel);
        failures.push('horizontal overflow: panel spans ' + Math.round(rect.left) + '..' + Math.round(rect.right) + ' in a ' + window.innerWidth + 'px viewport (left ' + panelStyle.left + ', top ' + panelStyle.top + ', inset ' + panelStyle.inset + ', margin ' + panelStyle.margin + ', transform ' + panelStyle.transform + ')');
    }
    if (document.documentElement.scrollWidth > window.innerWidth + 1) {
        failures.push('document horizontal overflow: scrollWidth ' + document.documentElement.scrollWidth + ' > viewport ' + window.innerWidth);
    }
    const headerSearch = panel.querySelector('.ytkit-header > .ytkit-command-search #ytkit-search');
    const liveBadge = panel.querySelector('.ytkit-header-live');
    // Under 901px the panel moves these tools into its footer.
    const sidebarFooter = panel.querySelector(window.innerWidth <= 900
        ? '.ytkit-footer > .ytkit-sidebar-footer'
        : '.ytkit-sidebar > .ytkit-sidebar-footer');
    const footerActions = panel.querySelectorAll('.ytkit-footer-actions > button');
    const historyImport = panel.querySelector('.ytkit-footer-actions #ytkit-import-history');
    const insightsRail = panel.querySelector('.ytkit-insights');
    const footerStatus = panel.querySelector('.ytkit-panel-status');
    const selectChrome = panel.querySelector('.ytkit-select-shell-chrome');
    const obsoleteVersionBadge = panel.querySelector('#ytkit-whats-new-badge');
    if (!headerSearch) failures.push('command search is not mounted in the header');
    if (!liveBadge || getComputedStyle(liveBadge).display === 'none') failures.push('live connection badge is not visible');
    if (!sidebarFooter) failures.push('version and project tools are not mounted in the sidebar footer');
    if (footerActions.length !== 5) failures.push('footer action parity expected 5 buttons, found ' + footerActions.length);
    if (!historyImport) failures.push('history import action is not mounted in the footer');
    else if (!historyImport.getBoundingClientRect().width) failures.push('history import action has no size, so nobody can press it');
    if (obsoleteVersionBadge) failures.push('obsolete version notification badge is visible');
    if (insightsRail && getComputedStyle(insightsRail).display !== 'none') {
        failures.push('redundant desktop insights rail is visible');
    }
    if (selectChrome && getComputedStyle(selectChrome).display !== 'none') {
        failures.push('decorative select outline chrome is visible');
    }
    if (footerStatus) {
        const statusStyle = getComputedStyle(footerStatus);
        if ([statusStyle.borderTopWidth, statusStyle.borderRightWidth, statusStyle.borderBottomWidth, statusStyle.borderLeftWidth].some((width) => parseFloat(width) > 0)) {
            failures.push('footer status retains an outlined box');
        }
    }
    if (window.innerWidth > 900) {
        const featureName = panel.querySelector('.ytkit-feature-name');
        const featureDescription = panel.querySelector('.ytkit-feature-desc');
        const headerRect = panel.querySelector('.ytkit-header')?.getBoundingClientRect();
        const footerRect = panel.querySelector('.ytkit-footer')?.getBoundingClientRect();
        // 4.110.0 set the rows on a 15/13 type pair; anything smaller is a regression.
        if (featureName && parseFloat(getComputedStyle(featureName).fontSize) < 15) failures.push('desktop setting names are undersized');
        if (featureDescription && parseFloat(getComputedStyle(featureDescription).fontSize) < 13) failures.push('desktop setting descriptions are undersized');
        if (headerRect && headerRect.height > 72) failures.push('desktop settings header is taller than 72px');
        if (footerRect && footerRect.height > 66) failures.push('desktop settings footer is taller than 66px');
    }
    const inactiveSwitch = panel.querySelector('#ytkit-toggle-videoScreenshot')?.closest('.ytkit-switch');
    const activeSwitch = panel.querySelector('#ytkit-toggle-autoMaxResolution')?.closest('.ytkit-switch');
    const inlineStartOffset = (switchEl) => {
        const trackRect = switchEl?.querySelector('.ytkit-switch-track')?.getBoundingClientRect();
        const thumbRect = switchEl?.querySelector('.ytkit-switch-thumb')?.getBoundingClientRect();
        if (!trackRect || !thumbRect) return null;
        return panel.getAttribute('dir') === 'rtl'
            ? trackRect.right - thumbRect.right
            : thumbRect.left - trackRect.left;
    };
    const inactiveOffset = inlineStartOffset(inactiveSwitch);
    const activeOffset = inlineStartOffset(activeSwitch);
    if (inactiveOffset === null || activeOffset === null) {
        failures.push('could not measure settings toggle thumb positions');
    } else if (activeOffset < inactiveOffset + 12) {
        failures.push('active toggle thumb does not move toward inline end (' + inactiveOffset.toFixed(1) + ' -> ' + activeOffset.toFixed(1) + ')');
    }
    if (panel.getAttribute('dir') === 'rtl' && headerSearch) {
        const searchIcon = panel.querySelector('.ytkit-command-search .ytkit-search-icon');
        const searchActions = panel.querySelector('.ytkit-command-search .ytkit-search-actions');
        const inputRect = headerSearch.getBoundingClientRect();
        const iconRect = searchIcon?.getBoundingClientRect();
        const actionsRect = searchActions?.getBoundingClientRect();
        if (!iconRect || iconRect.left < inputRect.left + (inputRect.width / 2)) {
            failures.push('RTL search icon is not anchored to the input start edge');
        }
        if (!actionsRect || actionsRect.right > inputRect.left + (inputRect.width / 2)) {
            failures.push('RTL search actions are not anchored to the input end edge');
        }
        if (iconRect && actionsRect && iconRect.left < actionsRect.right && iconRect.right > actionsRect.left) {
            failures.push('RTL search icon overlaps its actions');
        }
    }
    for (const id of ['ytkit-export', 'ytkit-import', 'ytkit-import-history', 'ytkit-reset-active-section', 'ytkit-close-footer']) {
        if (panel.querySelectorAll('#' + id).length !== 1) failures.push(id + ' must render exactly once');
    }
    const blueLightToggle = panel.querySelector('#ytkit-toggle-blueLightFilter');
    const blueLightIntensity = panel.querySelector('#ytkit-range-blueLightIntensity');
    const blueLightSubFeatures = blueLightIntensity?.closest('.ytkit-sub-features');
    if (!blueLightToggle) failures.push('Blue Light Filter master toggle is missing from the main settings overlay');
    if (!blueLightIntensity) failures.push('Blue Light Intensity range is missing from the main settings overlay');
    if (blueLightToggle?.checked) failures.push('Blue Light Filter must render disabled by default');
    if (blueLightSubFeatures?.dataset.parentId !== 'blueLightFilter') {
        failures.push('Blue Light Intensity must be nested under the Blue Light Filter toggle');
    }
    if (blueLightIntensity && !blueLightIntensity.disabled) {
        failures.push('Blue Light Intensity must stay disabled while the master toggle is off');
    }
    const zapperPane = panel.querySelector('.ytkit-zap-pane');
    if (zapperPane && zapperPane.closest('#ytkit-pane-Content') === null) {
        failures.push('Element Zapper is mounted outside the Content category pane');
    }
    const activeTab = panel.querySelector('.ytkit-nav-btn.active');
    const activePane = activeTab ? panel.querySelector('#ytkit-pane-' + activeTab.dataset.tab) : null;
    if (!activeTab || activeTab.getAttribute('role') !== 'tab' || activeTab.getAttribute('aria-selected') !== 'true') {
        failures.push('active category does not expose selected tab semantics');
    }
    if (!activePane || activePane.getAttribute('role') !== 'tabpanel' || activePane.getAttribute('aria-hidden') !== 'false') {
        failures.push('active settings pane does not expose visible tabpanel semantics');
    }
    const disabledSubFeatures = panel.querySelector('.ytkit-sub-features[aria-disabled="true"]');
    if (!disabledSubFeatures || !disabledSubFeatures.hasAttribute('inert')) {
        failures.push('disabled sub-features are not removed from keyboard interaction');
    } else if (Array.from(disabledSubFeatures.querySelectorAll('input, select, textarea, button')).some((control) => !control.disabled)) {
        failures.push('disabled sub-feature controls remain operable');
    }
    if (window.innerWidth <= 560) {
        const sidebarRect = panel.querySelector('.ytkit-sidebar')?.getBoundingClientRect();
        const navListRect = panel.querySelector('.ytkit-nav-list')?.getBoundingClientRect();
        const footerRect = panel.querySelector('.ytkit-footer')?.getBoundingClientRect();
        const firstNavRect = panel.querySelector('.ytkit-nav-btn')?.getBoundingClientRect();
        if (sidebarRect && sidebarRect.height > 96) failures.push('mobile navigation consumes ' + Math.round(sidebarRect.height) + 'px (>96px)');
        // Tabs are as wide as their names, so the row has to show at least two
        // whole ones; a narrower viewport hides where the row goes.
        const wholeTabs = navListRect
            ? Array.from(panel.querySelectorAll('.ytkit-nav-btn')).filter((button) => {
                const rect = button.getBoundingClientRect();
                return rect.width > 0 && rect.left >= navListRect.left - 1 && rect.right <= navListRect.right + 1;
            }).length
            : 0;
        if (navListRect && wholeTabs < 2) {
            failures.push('mobile navigation viewport shows ' + wholeTabs + ' whole tab(s) in ' + Math.round(navListRect.width) + 'px');
        }
        if (footerRect && footerRect.height > 180) failures.push('mobile footer consumes ' + Math.round(footerRect.height) + 'px (>180px)');
        const firstNavLabel = panel.querySelector('.ytkit-nav-btn .ytkit-nav-label');
        const labelCut = firstNavLabel && firstNavLabel.scrollWidth > firstNavLabel.clientWidth + 1;
        if (firstNavRect && (firstNavRect.height < 44 || firstNavRect.width < 88 || labelCut)) {
            failures.push('mobile navigation target is clipped at ' + Math.round(firstNavRect.width) + 'x' + Math.round(firstNavRect.height)
                + (labelCut ? ' (label cut off)' : ''));
        }
    }
    if (window.innerWidth <= 900) {
        // The sidebar footer can't sit in a row of tabs; its tools move to
        // the panel footer and must still be on screen and reachable.
        for (const selector of ['.ytkit-github[href]', '#ytkit-copy-diagnostics', '.ytkit-downloader-link', '.ytkit-version']) {
            const tool = panel.querySelector(selector);
            const rect = tool?.getBoundingClientRect();
            const panelRect = panel.getBoundingClientRect();
            if (!tool || !rect || rect.width === 0 || rect.height === 0
                    || rect.bottom > panelRect.bottom + 1 || rect.top < panelRect.top - 1) {
                failures.push('narrow window hides the sidebar tool ' + selector);
            }
        }
    }
    if (window.innerWidth <= 560) {
        // Descriptions used to paint ~2.5 lines on mobile: a two-line clamp box
        // with overflow: visible, so the third line sheared out from behind it
        // mid-glyph with no ellipsis. Content taller than its own box is the
        // signature, and it is invisible to the readable-controls check above.
        for (const description of panel.querySelectorAll('.ytkit-feature-desc')) {
            const text = (description.textContent || '').trim();
            if (!text) continue;
            const overflowsBox = description.scrollHeight > description.clientHeight + 1;
            if (!overflowsBox) continue;
            const style = getComputedStyle(description);
            const truncates = style.overflow === 'hidden' || style.overflowY === 'hidden';
            failures.push(
                'mobile feature description overflows its box by '
                + Math.round(description.scrollHeight - description.clientHeight) + 'px'
                + (truncates ? ' (clipped)' : ' and paints outside it')
                + ': ' + text.slice(0, 48)
            );
        }
    }
    const closeCandidates = Array.from(panel.querySelectorAll('button')).filter((btn) => {
        const label = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.textContent || '')).toLowerCase();
        return label.includes('close');
    });
    const visibleClose = closeCandidates.find((btn) => {
        const r = btn.getBoundingClientRect();
        return r.width >= 20 && r.height >= 20 && getComputedStyle(btn).visibility !== 'hidden';
    });
    if (!visibleClose) failures.push('no visible close target (>=20px, labeled "close") inside the panel');
    if (!panel.contains(document.activeElement)) {
        failures.push('focus is not inside the panel (activeElement=' + (document.activeElement && document.activeElement.tagName) + ')');
    }
    const parseRgb = (value) => {
        const m = String(value || '').match(/rgba?\\(([^)]+)\\)/);
        if (!m) return null;
        const parts = m[1].split(',').map((x) => parseFloat(x));
        if (parts.length >= 4 && parts[3] === 0) return null;
        return parts.slice(0, 3);
    };
    const luminance = (rgb) => {
        const [r, g, b] = rgb.map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const effectiveBackground = (el) => {
        let node = el;
        while (node && node !== document.documentElement) {
            const bg = parseRgb(getComputedStyle(node).backgroundColor);
            if (bg) return bg;
            node = node.parentElement;
        }
        return document.documentElement.hasAttribute('dark') ? [15, 15, 15] : [255, 255, 255];
    };
    const doneButton = panel.querySelector('#ytkit-close-footer');
    const doneLabel = doneButton?.querySelector('span');
    const doneLabelStyle = doneLabel ? getComputedStyle(doneLabel) : null;
    const doneLabelRect = doneLabel?.getBoundingClientRect();
    if (!doneLabel || (doneLabel.textContent || '').trim().length === 0) {
        failures.push('footer Done button has no visible text node');
    } else if (doneLabelStyle.display === 'none'
        || doneLabelStyle.visibility === 'hidden'
        || Number(doneLabelStyle.opacity) <= 0
        || String(doneLabelStyle.webkitTextFillColor || '').includes('rgba(0, 0, 0, 0)')
        || !doneLabelRect
        || doneLabelRect.width < 8
        || doneLabelRect.height < 8) {
        failures.push('footer Done label is hidden or collapsed');
    }
    const primary = panel.querySelector('h1, h2, h3, [class*="title"]') || panel.querySelector('button');
    if (primary) {
        const fg = parseRgb(getComputedStyle(primary).color);
        if (fg) {
            const bg = effectiveBackground(primary);
            const l1 = luminance(fg);
            const l2 = luminance(bg);
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio < 4.5) {
                failures.push('primary control contrast ' + ratio.toFixed(2) + ':1 < 4.5:1 (' + getComputedStyle(primary).color + ' on rgb(' + bg.join(',') + '))');
            }
        }
    }
    return JSON.stringify({
        failures,
        controls: controls.length,
        rect: { w: Math.round(rect.width), h: Math.round(rect.height) },
        doneLabel: doneLabelStyle && doneLabelRect ? {
            text: doneLabel.textContent,
            color: doneLabelStyle.color,
            textFillColor: doneLabelStyle.webkitTextFillColor,
            display: doneLabelStyle.display,
            visibility: doneLabelStyle.visibility,
            opacity: doneLabelStyle.opacity,
            rect: {
                x: Math.round(doneLabelRect.x),
                y: Math.round(doneLabelRect.y),
                w: Math.round(doneLabelRect.width),
                h: Math.round(doneLabelRect.height)
            }
        } : null
    });
})()`;

// A source scanner cannot tell page-embedded text from an opaque Astra shell,
// and it cannot prove that a YouTube-owned host stays dark while the page
// switches themes. Keep those decisions tied to a rendered light fixture.
const LIGHT_THEME_CONTEXT_CHECKS = `(() => {
    const failures = [];
    const ratios = {};
    const parseRgb = (value) => {
        const match = String(value || '').match(/rgba?\\(([^)]+)\\)/i);
        if (!match) return null;
        const parts = match[1].split(/\\s*,\\s*/).map(Number);
        if (parts.length < 3 || parts.slice(0, 3).some((part) => !Number.isFinite(part))) return null;
        return [parts[0], parts[1], parts[2], parts.length >= 4 && Number.isFinite(parts[3]) ? parts[3] : 1];
    };
    const blend = (foreground, background) => {
        const alpha = Math.max(0, Math.min(1, foreground[3] ?? 1));
        return [0, 1, 2].map((index) => foreground[index] * alpha + background[index] * (1 - alpha));
    };
    const luminance = (rgb) => {
        const channels = rgb.map((channel) => {
            const value = channel / 255;
            return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const contrastRatio = (foreground, background) => {
        const foregroundRgb = blend(foreground, background);
        const foregroundLum = luminance(foregroundRgb);
        const backgroundLum = luminance(background);
        return (Math.max(foregroundLum, backgroundLum) + 0.05) / (Math.min(foregroundLum, backgroundLum) + 0.05);
    };
    const effectiveBackground = (element) => {
        const ancestors = [];
        for (let node = element; node && node !== document.documentElement; node = node.parentElement) {
            ancestors.unshift(node);
        }
        let background = [255, 255, 255];
        for (const node of ancestors) {
            const parsed = parseRgb(getComputedStyle(node).backgroundColor);
            if (parsed && parsed[3] > 0) background = blend(parsed, background);
        }
        return background;
    };
    const check = (label, selector, groundSelector, options = {}) => {
        const element = document.querySelector(selector);
        if (!element) {
            failures.push(label + ' fixture surface is missing (' + selector + ')');
            return;
        }
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= 0) {
            failures.push(label + ' fixture surface is not visible');
        }
        if (rect.width < 1 || rect.height < 1
            || rect.left < -1 || rect.top < -1
            || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1) {
            failures.push(label + ' fixture surface is offscreen or has no area ('
                + Math.round(rect.left) + ',' + Math.round(rect.top) + ' '
                + Math.round(rect.width) + 'x' + Math.round(rect.height) + ')');
        }
        if (options.runtimeGenerated
            && !element.closest('[data-ytkit-runtime-fixture="true"]')) {
            failures.push(label + ' fixture surface was not generated after runtime boot');
        }
        const foreground = parseRgb(style.color);
        const ground = groundSelector ? document.querySelector(groundSelector) : null;
        if (!foreground) {
            failures.push(label + ' has no measurable computed text colour');
            return;
        }
        const background = ground ? effectiveBackground(ground) : effectiveBackground(element.parentElement || element);
        const ratio = contrastRatio(foreground, background);
        ratios[label] = Number(ratio.toFixed(2));
        if (ratio < 4.5) {
            failures.push(label + ' contrast ' + ratio.toFixed(2) + ':1 < 4.5:1 ('
                + getComputedStyle(element).color + ' on rgb(' + background.map((value) => Math.round(value)).join(',') + '))');
        }
    };
    check('light like-rate value', '#fixture-light-rate .ytkit-meta-chip__value', '#fixture-light-rate', { runtimeGenerated: true });
    check('light like-rate label', '#fixture-light-rate .ytkit-meta-chip__label', '#fixture-light-rate', { runtimeGenerated: true });
    check('settings feature name', '#ytkit-settings-panel .ytkit-feature-name', '#ytkit-settings-panel');
    check('dark player CC host', '#ytkit-player-controls .ytkit-po-cc', '#movie_player', { runtimeGenerated: true });
    check('dark quick-link note', '#ytkit-po-drop .ytkit-ql-form-note', '#ytkit-po-drop', { runtimeGenerated: true });
    return JSON.stringify({ failures, ratios });
})()`;

const SCROLLED_HEADER_CHECKS = `(() => {
    const failures = [];
    const content = document.querySelector('#ytkit-settings-panel .ytkit-content');
    const header = document.querySelector('#ytkit-settings-panel .ytkit-pane.active .ytkit-pane-header');
    if (!content || !header) {
        return JSON.stringify({ failures: ['could not stage sticky section header scroll check'] });
    }
    const style = getComputedStyle(header);
    const color = String(style.backgroundColor || '');
    const rgba = color.match(/rgba?\\(([^)]+)\\)/);
    const alpha = rgba && rgba[1].split(',').length >= 4
        ? Number(rgba[1].split(',')[3])
        : (rgba ? 1 : 0);
    if (style.position !== 'sticky') {
        failures.push('section header is not sticky after scrolling');
    }
    if (!Number.isFinite(alpha) || alpha < 0.98) {
        failures.push('sticky section header background is not opaque after scrolling (' + color + ')');
    }
    if (Number(style.zIndex) < 2) {
        failures.push('sticky section header does not stack above scrolling controls');
    }
    const contentRect = content.getBoundingClientRect();
    const headerRect = header.getBoundingClientRect();
    if (headerRect.top < contentRect.top - 1 || headerRect.top > contentRect.top + 32) {
        failures.push('sticky section header escaped its scroll viewport (header ' + Math.round(headerRect.top) + ', content ' + Math.round(contentRect.top) + ')');
    }
    return JSON.stringify({ failures });
})()`;

const CATEGORY_PARITY_CHECKS = `(() => {
    const failures = [];
    const pane = document.querySelector('#ytkit-settings-panel .ytkit-pane.active');
    if (!pane) return JSON.stringify({ failures: ['active category pane is missing'] });
    const paneId = pane.id.replace('ytkit-pane-', '');
    // The Video Hider pane manages stored lists (hidden videos, allowed videos,
    // blocked channels) instead of feature toggles, so there is no feature grid
    // to measure. It gets its own contract rather than an exemption.
    if (pane.classList.contains('ytkit-vh-pane')) {
        const header = pane.querySelector(':scope > .ytkit-pane-header');
        const lead = header?.querySelector('.ytkit-pane-lead');
        const icon = header?.querySelector('.ytkit-pane-icon');
        const title = header?.querySelector('.ytkit-pane-title h2');
        const statusChips = Array.from(header?.querySelectorAll('.ytkit-vh-status-chip') || []);
        const summaryCards = Array.from(pane.querySelectorAll(':scope > .ytkit-vh-summary > .ytkit-vh-summary-card'));
        const tabs = Array.from(pane.querySelectorAll('.ytkit-vh-tab'));
        const body = pane.querySelector('#ytkit-vh-content');
        if (!header || !lead || !icon || !title?.textContent?.trim()) {
            failures.push('list pane is missing its mission lead, icon, or title');
        }
        if (statusChips.length !== 1 || !statusChips[0]?.textContent.trim()) {
            failures.push('list pane expected one non-empty feature-state chip');
        }
        if (summaryCards.length !== 3) failures.push('list pane expected 3 summary cards, found ' + summaryCards.length);
        for (const card of summaryCards) {
            const value = card.querySelector('.ytkit-vh-summary-card__value');
            const label = card.querySelector('.ytkit-vh-summary-card__label');
            if (!value?.textContent.trim() || !label?.textContent.trim()) {
                failures.push('list pane has an empty summary value or label');
            }
            if (label && label.scrollWidth > label.clientWidth + 1) {
                failures.push('list pane summary label is clipped: ' + label.textContent.trim());
            }
        }
        if (tabs.length < 3) failures.push('list pane expected a tablist, found ' + tabs.length + ' tabs');
        if (tabs.some((tab) => !tab.querySelector('.ytkit-vh-tab__badge')?.textContent?.trim())) {
            failures.push('a list-pane tab is missing its count badge');
        }
        if (!tabs.some((tab) => tab.getAttribute('aria-selected') === 'true')) {
            failures.push('list pane has no selected tab');
        }
        if (!body || !body.children.length) failures.push('list pane rendered no content for the selected tab');
        if (body && body.getBoundingClientRect().height < 40) failures.push('list pane content collapsed to no height');
        return JSON.stringify({
            failures,
            paneId,
            title: title?.textContent?.trim() || '',
            sections: tabs.map((tab) => tab.querySelector('.ytkit-vh-tab__label')?.textContent?.trim() || ''),
            contextItems: summaryCards.length,
            parentCards: 0,
            settingKeys: []
        });
    }
    const mission = pane.querySelector(':scope > .ytkit-pane-header');
    const lead = mission?.querySelector('.ytkit-pane-lead');
    const icon = mission?.querySelector('.ytkit-pane-icon');
    const title = mission?.querySelector('.ytkit-pane-title h2');
    const contextItems = Array.from(mission?.querySelectorAll('.ytkit-pane-context-item') || []);
    const sections = Array.from(pane.querySelectorAll(':scope > .ytkit-features-grid > .ytkit-feature-section'))
        .filter((section) => getComputedStyle(section).display !== 'none');
    const grid = pane.querySelector(':scope > .ytkit-features-grid');
    const parentCards = Array.from(pane.querySelectorAll(':scope > .ytkit-features-grid .ytkit-feature-card:not(.ytkit-sub-card)'))
        .filter((card) => getComputedStyle(card).display !== 'none');
    const sectionCards = sections.flatMap((section) => Array.from(
        section.querySelectorAll(':scope > .ytkit-feature-section-body > .ytkit-feature-card:not(.ytkit-sub-card)')
    )).filter((card) => getComputedStyle(card).display !== 'none');
    if (!mission || !lead || !title?.textContent?.trim()) {
        failures.push('section header is missing its lead or title');
    }
    if (icon && getComputedStyle(icon).display !== 'none') {
        failures.push('section header still displays its decorative icon tile');
    }
    if (mission) {
        const style = getComputedStyle(mission);
        if (parseFloat(style.borderTopWidth) || parseFloat(style.borderBottomWidth)) {
            failures.push('section header retains the old card frame');
        }
    }
    if (window.innerWidth > 1180 && contextItems.length !== 3) {
        failures.push('mission card expected 3 live preference chips, found ' + contextItems.length);
    }
    if (sections.length < 2) failures.push('expected at least 2 visible semantic control sections, found ' + sections.length);
    if (window.innerWidth > 900 && grid) {
        const gridWidth = grid.getBoundingClientRect().width;
        for (const section of sections) {
            const width = section.getBoundingClientRect().width;
            if (width < gridWidth * 0.9) failures.push('semantic section is only ' + Math.round(width) + 'px of a ' + Math.round(gridWidth) + 'px content column');
        }
    }
    for (const section of sections) {
        const heading = section.querySelector(':scope > .ytkit-feature-section-title');
        const body = section.querySelector(':scope > .ytkit-feature-section-body');
        if (!heading?.textContent?.trim() || !body) failures.push('semantic section is missing its heading or body');
        if (heading && getComputedStyle(heading).textTransform !== 'uppercase') failures.push('semantic section heading is not uppercase');
    }
    if (sectionCards.length !== parentCards.length) {
        failures.push('semantic sections contain ' + sectionCards.length + ' of ' + parentCards.length + ' parent controls');
    }
    return JSON.stringify({
        failures,
        paneId,
        title: title?.textContent?.trim() || '',
        sections: sections.map((section) => section.querySelector('.ytkit-feature-section-title')?.textContent?.trim() || ''),
        contextItems: contextItems.length,
        parentCards: parentCards.length,
        settingKeys: Array.from(
            pane.querySelectorAll('.ytkit-feature-card[data-setting-key]'),
            (card) => card.dataset.settingKey
        )
    });
})()`;

function buildChromeStub(runtimeSettings = null) {
    if (runtimeSettings === null) return CHROME_STUB;
    const marker = 'const injectedRuntimeSettings = null; // __ASTRA_SMOKE_RUNTIME_SETTINGS__';
    if (!CHROME_STUB.includes(marker)) {
        throw new Error('chrome stub runtime-settings marker is missing');
    }
    return CHROME_STUB.replace(
        marker,
        `const injectedRuntimeSettings = ${JSON.stringify(runtimeSettings)};`
    );
}

function buildFixture(stageDir, { runtimeSettings = null } = {}) {
    copyDir(EXT_DIR, stageDir);
    const chromeStub = buildChromeStub(runtimeSettings);
    fs.writeFileSync(path.join(stageDir, 'chrome-stub.js'), chromeStub, 'utf8');
    const manifest = JSON.parse(fs.readFileSync(path.join(stageDir, 'manifest.json'), 'utf8'));
    const isolatedGroup = (manifest.content_scripts || []).find((group) => {
        const scripts = group['x-ytkit-runtime-modules'] || group.js || [];
        return Array.isArray(scripts) && scripts.includes('ytkit.js')
            && !scripts.includes('ytkit-main.js') && !group.all_frames;
    });
    if (!isolatedGroup) throw new Error('could not locate the ISOLATED-world content-script group in manifest.json');
    const isolatedScripts = ['runtime-bootstrap.js'];
    const scriptTags = ['chrome-stub.js', ...isolatedScripts, 'a11y-fixture-driver.js']
        .map((src) => `    <script src="${src}"></script>`)
        .join('\n');
    fs.writeFileSync(path.join(stageDir, 'a11y-fixture-driver.js'), `'use strict';
(() => {
    const anchor = document.getElementById('fixture-download-anchor');
    let downloadUi = null;
    const ensureDownloadUi = () => {
        if (downloadUi) return downloadUi;
        const factory = globalThis.YTKitFeatures?.createDownloadUIFeature;
        if (typeof factory !== 'function') return null;
        downloadUi = factory({
            appState: { settings: {} },
            extensionFetchJson: async () => ({ data: null }),
            supportsPopover: () => globalThis.YTKitCore?.toast?.supportsPopover?.() === true,
            t: (_key, fallback) => fallback
        });
        return downloadUi;
    };
    const ensureThemeFixtures = () => {
        const rate = document.getElementById('fixture-light-rate');
        if (rate) {
            rate.className = 'ytkit-lv-ratio';
            rate.dataset.ytkitRuntimeFixture = 'true';
            if (!rate.querySelector('.ytkit-meta-chip__value')) {
                const value = document.createElement('span');
                value.className = 'ytkit-meta-chip__value';
                value.textContent = '4.2%';
                rate.appendChild(value);
            }
            if (!rate.querySelector('.ytkit-meta-chip__label')) {
                const label = document.createElement('span');
                label.className = 'ytkit-meta-chip__label';
                label.textContent = 'Like Rate';
                rate.appendChild(label);
            }
        }
        const host = document.getElementById('movie_player');
        if (!host) return false;
        const rightControls = host.querySelector('.ytp-right-controls') || host;
        let controls = document.getElementById('ytkit-player-controls');
        if (!controls) {
            controls = document.createElement('div');
            controls.id = 'ytkit-player-controls';
            rightControls.appendChild(controls);
        }
        controls.dataset.ytkitRuntimeFixture = 'true';
        let cc = controls.querySelector('.ytkit-po-cc');
        if (!cc) {
            cc = document.createElement('button');
            cc.type = 'button';
            cc.className = 'ytp-button ytkit-player-btn ytkit-po-cc';
            cc.setAttribute('aria-pressed', 'false');
            cc.textContent = 'CC';
            controls.appendChild(cc);
        }
        cc.dataset.ytkitRuntimeFixture = 'true';
        let drop = document.getElementById('ytkit-po-drop');
        if (!drop) {
            drop = document.createElement('div');
            drop.id = 'ytkit-po-drop';
            drop.className = 'ytkit-ql-drop';
            drop.innerHTML = '<span class="ytkit-ql-form-note">Use a site path</span>';
            host.appendChild(drop);
        }
        drop.dataset.ytkitRuntimeFixture = 'true';
        return Boolean(rate?.querySelector('.ytkit-meta-chip__value')
            && cc && drop.querySelector('.ytkit-ql-form-note'));
    };
    const ensureTranscriptQa = () => {
        const feature = globalThis.ytkit?.allFeatures?.find((candidate) => candidate?.id === 'localAiTranscriptQa');
        const service = globalThis.YTKitCore?.aiSummaryArtifacts;
        if (!feature || !service) return false;
        let launcher = feature._btn;
        if (!launcher?.isConnected) {
            launcher = document.getElementById('fixture-transcript-qa-launcher');
            if (!launcher) {
                launcher = document.createElement('button');
                launcher.id = 'fixture-transcript-qa-launcher';
                launcher.type = 'button';
                launcher.className = 'ytkit-ai-qa-btn';
                launcher.textContent = 'Q&A';
                launcher.setAttribute('aria-label', 'Ask citation-backed questions about this video.');
                anchor?.insertAdjacentElement('afterend', launcher);
            }
            feature._btn = launcher;
        }
        const transcript = {
            videoId: 'abc12345678',
            title: 'Transcript Q&A accessibility fixture',
            language: 'en',
            prepared: service.prepareQaTranscript([
                { startMs: 0, endMs: 4000, text: 'Opening context.' },
                { startMs: 65000, endMs: 70000, text: 'The accessibility finding is supported here.' }
            ])
        };
        const identity = {
            videoId: transcript.videoId,
            title: transcript.title,
            language: transcript.language,
            provider: 'chrome-on-device',
            model: 'prompt-api',
            promptVersion: service.QA_PROMPT_VERSION
        };
        const context = service.selectQaContext(transcript.prepared, 'What finding is supported?');
        const result = service.parseQaResponse(JSON.stringify({
            notFound: false,
            claims: [{ text: 'The accessibility finding is supported.', citations: ['C0002'] }]
        }), context.cues);
        const conversation = service.appendQaTurn(service.createQaConversation(identity), {
            question: 'What finding is supported?',
            result,
            cues: context.cues
        });
        feature._writeConversations(service.mergeQaConversation({}, conversation));
        feature._fetchTranscript = async () => transcript;
        globalThis.LanguageModel = {
            availability: async () => 'available',
            create: async () => ({
                prompt: async () => JSON.stringify({
                    notFound: false,
                    claims: [{ text: 'The accessibility finding is supported.', citations: ['C0002'] }]
                }),
                destroy() {}
            })
        };
        feature._ensureStyles();
        launcher.focus();
        feature._openQaPanel();
        return true;
    };
    globalThis.__ytkitA11y = {
        openDownload() {
            const ui = ensureDownloadUi();
            if (!ui) return false;
            ui.showDownloadPopup(anchor);
            return Boolean(document.querySelector('.ytkit-dl-popup'));
        },
        closeDownload() {
            downloadUi?._closeDlPopup?.();
        },
        openTranscriptQa() {
            return ensureTranscriptQa();
        },
        closeTranscriptQa() {
            globalThis.ytkit?.allFeatures?.find((candidate) => candidate?.id === 'localAiTranscriptQa')
                ?._closePanel?.({ restoreFocus: false });
        }
    };
    globalThis.__ytkitSmoke = globalThis.__ytkitSmoke || {};
    globalThis.__ytkitSmoke.ensureThemeFixtures = ensureThemeFixtures;
})();
`, 'utf8');
    const html = `<!DOCTYPE html>
<html lang="en" dark>
<head>
<meta charset="utf-8">
<title>Astra Deck settings overlay smoke fixture</title>
<script>
if (new URLSearchParams(location.search).get('theme') === 'light') {
    document.documentElement.removeAttribute('dark');
}
</script>
<style>
body{margin:0;background:#0f0f0f;color:#e5e7eb;font-family:Roboto,system-ui,sans-serif;}
html:not([dark]) body{background:#f7f8fa;color:#17202b;}
#fixture-context-strip{position:fixed;right:12px;bottom:12px;width:360px;min-height:112px;padding:8px;border:1px solid rgba(148,163,184,.28);border-radius:10px;background:rgba(15,23,42,.92);color:#e2e8f0;z-index:2;pointer-events:none;box-sizing:border-box;}
#fixture-light-rate{display:inline-flex;align-items:center;gap:6px;min-height:22px;padding:0 8px;border-radius:10px;}
#movie_player{position:relative;width:100%;height:72px;margin-top:6px;background:#0f0f0f;color:#f1f1f1;}
#movie_player .ytp-right-controls{display:flex;align-items:center;height:40px;background:#0f0f0f;}
#ytkit-player-controls{display:flex;align-items:center;background:#06090e;}
#ytkit-po-drop{display:block;position:absolute;right:8px;bottom:8px;background:#080b10;color:#f1f1f1;}
#fixture-context-strip #ytkit-po-drop{display:block!important;visibility:visible!important;opacity:1!important;}
ytd-comments,ytd-comments-header-renderer,ytd-comment-thread-renderer{display:block;}
ytd-comments{max-width:860px;margin:24px auto;padding:0 20px;}
ytd-comments-header-renderer{font-size:22px;font-weight:700;margin-bottom:16px;}
ytd-comment-thread-renderer{margin:10px 0;padding:14px 16px;border:1px solid rgba(148,163,184,.24);border-radius:14px;background:rgba(30,41,59,.38);}
html:not([dark]) ytd-comment-thread-renderer{background:#fff;border-color:#d9dee8;}
</style>
</head>
<body>
    <div id="fixture-note" style="color:#666;padding:16px;">settings overlay smoke fixture</div>
    <ytd-watch-flexy>
        <div id="top-level-buttons-computed"></div>
        <div id="secondary"></div>
    </ytd-watch-flexy>
    <ytd-comments id="comments">
        <ytd-comments-header-renderer id="header">Comments</ytd-comments-header-renderer>
        <ytd-comment-thread-renderer><div id="content-text">The accessibility details made this workflow much easier.</div></ytd-comment-thread-renderer>
        <ytd-comment-thread-renderer><div id="content-text">A thoughtful chapter about keyboard navigation.</div></ytd-comment-thread-renderer>
        <ytd-comment-thread-renderer><div id="content-text">The color palette looks excellent on my display.</div></ytd-comment-thread-renderer>
    </ytd-comments>
    <div id="fixture-context-strip" aria-label="Theme context fixtures">
        <div id="fixture-light-rate"></div>
        <div id="movie_player">
        <div class="ytp-right-controls">
            <div id="ytkit-player-controls"></div>
        </div>
        </div>
    </div>
    <button id="fixture-download-anchor" type="button">Download fixture</button>
${scriptTags}
</body>
</html>
`;
    const fixturePath = path.join(stageDir, 'fixture.html');
    fs.writeFileSync(fixturePath, html, 'utf8');
    return fixturePath;
}

function httpGetJson(url, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => {
                try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
            });
        });
        req.on('timeout', () => req.destroy(new Error('devtools http timeout')));
        req.on('error', reject);
    });
}

// How long the CDP socket may go completely silent before a pending call is
// declared dead. This is an idle window, not a per-call budget: see send().
const DEFAULT_CDP_IDLE_TIMEOUT_MS = 20000;

class DevtoolsClient {
    constructor(ws, { callTimeoutMs = DEFAULT_CDP_IDLE_TIMEOUT_MS } = {}) {
        this.ws = ws;
        this.nextId = 1;
        this.pending = new Map();
        this.callTimeoutMs = callTimeoutMs;
        // Set by callers to whatever they are currently auditing. A timeout
        // that only names the CDP method tells you nothing about which of eight
        // states on which of six surfaces was in flight.
        this.context = '';
        this.lastMessageAt = Date.now();
        ws.on('message', (raw) => {
            this.lastMessageAt = Date.now();
            let msg;
            try { msg = JSON.parse(raw); } catch { return; }
            if (msg.id && this.pending.has(msg.id)) {
                const { resolve, reject, timer } = this.pending.get(msg.id);
                // The old code never cleared this. The keyboard sweep issues
                // roughly 850 calls per state across eight states, so a run
                // accumulated thousands of live 15s timers.
                clearTimeout(timer);
                this.pending.delete(msg.id);
                if (msg.error) reject(new Error(msg.error.message || 'devtools error'));
                else resolve(msg.result);
            }
        });
    }
    send(method, params = {}, { timeoutMs = this.callTimeoutMs } = {}) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            const armedAt = Date.now();
            // Idle-based, not a fixed per-call deadline. The settings surface
            // makes hundreds of calls per state; under load an individual one
            // could exceed a flat 15s while the connection was plainly alive
            // and answering, which is what made this lane fail about one run in
            // three. A call now only fails if NOTHING has come back over the
            // socket for the whole window — a genuinely wedged target.
            const check = () => {
                const entry = this.pending.get(id);
                if (!entry) return;
                const quietSince = Math.max(armedAt, this.lastMessageAt);
                const idleFor = Date.now() - quietSince;
                if (idleFor < timeoutMs) {
                    entry.timer = setTimeout(check, timeoutMs - idleFor);
                    return;
                }
                this.pending.delete(id);
                const where = this.context ? ` during ${this.context}` : '';
                reject(new Error(
                    `devtools call timed out: ${method}${where} `
                    + `(no message from the target for ${Math.round(idleFor / 1000)}s, `
                    + `${this.pending.size} other call(s) still in flight)`
                ));
            };
            this.pending.set(id, { resolve, reject, timer: setTimeout(check, timeoutMs) });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
    async evaluate(expression) {
        const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) {
            const detail = result.exceptionDetails.exception?.description
                || result.exceptionDetails.exception?.value
                || result.exceptionDetails.text
                || 'exception';
            throw new Error(`page evaluate failed: ${detail}`);
        }
        return result.result?.value;
    }
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Stop a spawned browser and wait for it to exit. Chrome holds its profile's
// files until the whole process tree is gone, so deleting the profile straight
// after kill() failed quietly and every run left one in the temp folder. On a
// machine short of memory a killed browser took more than 3 s to go away, and
// even after the exit Windows can keep the fresh cache files locked for several
// seconds, so delete a profile with PROFILE_RM_OPTIONS' longer retries.
// Resolves true once the browser has exited, false if it outlived timeoutMs.
async function stopBrowser(browser, timeoutMs = 15000) {
    const browserExit = browser.exitCode !== null || browser.signalCode !== null
        ? Promise.resolve()
        : new Promise((resolve) => browser.once('exit', resolve));
    if (process.platform === 'win32' && browser.pid) {
        try {
            execFileSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
        } catch (_) { /* reason: the browser may already have exited; kill() below covers a failed taskkill */ }
    }
    // An already-dead child makes kill() a quiet no-op (ESRCH).
    if (browser.exitCode === null && browser.signalCode === null) browser.kill();
    let timer = null;
    const timedOut = new Promise((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); });
    const exited = await Promise.race([browserExit.then(() => true), timedOut]);
    clearTimeout(timer);
    return exited;
}

// Evaluate in the page after a theme switch or a forced pseudo state, before
// reading colours. A fixed pause loses to a loaded machine: the light-surface
// probe slept 250 ms, read a 180 ms colour transition mid-fade and reported
// light-theme colours in the dark theme. This forces a style pass, lets two
// frames start the transitions, then waits for every finite animation (5 s
// ceiling). Resolves to how many it waited for.
const SETTLE_ANIMATIONS_EXPRESSION = `(async () => {
    const frame = () => new Promise((resolve) => {
        requestAnimationFrame(() => resolve());
        setTimeout(resolve, 100);
    });
    void getComputedStyle(document.documentElement).color;
    await frame();
    await frame();
    const finite = document.getAnimations().filter((animation) => {
        const timing = animation.effect?.getComputedTiming?.();
        return Boolean(timing) && Number.isFinite(timing.endTime);
    });
    await Promise.race([
        Promise.allSettled(finite.map((animation) => animation.finished)),
        new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
    return finite.length;
})()`;

// Node retries with a linear backoff, so this waits up to 16.5 s in total. Six
// tries at 250 ms (5.25 s) lost to a profile Windows kept locked for 6 to 8 s
// after Chrome exited.
const PROFILE_RM_OPTIONS = Object.freeze({ recursive: true, force: true, maxRetries: 10, retryDelay: 300 });

// After a long overlay run Windows held the closed profile for more than those
// 16.5 s and let go within a minute or two. The next run removes what an
// earlier one couldn't: only folders with these prefixes, and only ones older
// than an hour, so a run still going elsewhere keeps its profile.
const SCRATCH_PROFILE_PREFIXES = Object.freeze(['astra-overlay-smoke-', 'astra-light-probe-', 'astra-theme-control-probe-']);
function sweepStaleProfiles(maxAgeMs = 60 * 60 * 1000) {
    const tmp = os.tmpdir();
    let removed = 0;
    for (const entry of fs.readdirSync(tmp, { withFileTypes: true })) {
        if (!entry.isDirectory() || !SCRATCH_PROFILE_PREFIXES.some((prefix) => entry.name.startsWith(prefix))) continue;
        const target = path.join(tmp, entry.name);
        try {
            if (Date.now() - fs.statSync(target).mtimeMs < maxAgeMs) continue;
            fs.rmSync(target, { recursive: true, force: true });
            removed += 1;
        } catch (_) { /* reason: a profile that is still locked gets another try on the next run */ }
    }
    return removed;
}

async function waitFor(fn, timeoutMs, label) {
    const start = Date.now();
    for (;;) {
        const value = await fn();
        if (value) return value;
        if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`);
        await sleep(300);
    }
}

async function captureVisualSettingCards(client, outDir, stateName, categoryId, settingKeys, coverage) {
    const failures = [];
    const uniqueKeys = [...new Set(settingKeys)].filter((key) => VISUAL_SETTING_KEY_SET.has(key)).sort();
    const stateSlug = stateName.replace(/^desktop-/, '');
    const stateDir = path.join(outDir, 'visual-settings', stateSlug);
    fs.mkdirSync(stateDir, { recursive: true });

    for (const key of uniqueKeys) {
        client.context = `${stateName} visual setting ${key}`;
        let staged = null;
        try {
            staged = await client.evaluate(`(() => {
                const key = ${JSON.stringify(key)};
                const card = Array.from(document.querySelectorAll('.ytkit-pane.active .ytkit-feature-card[data-setting-key]'))
                    .find((node) => node.dataset.settingKey === key);
                if (!card) return { ok: false, reason: 'card is missing from the active category' };
                const subFeatures = card.closest('.ytkit-sub-features[data-parent-id]');
                const parentId = subFeatures?.dataset.parentId || '';
                const parentToggle = parentId ? document.getElementById('ytkit-toggle-' + parentId) : null;
                const parentWasChecked = Boolean(parentToggle?.checked);
                let toggledParent = false;
                if (subFeatures?.hasAttribute('inert')) {
                    if (!parentToggle) return { ok: false, reason: 'disabled sub-feature has no parent toggle' };
                    parentToggle.click();
                    toggledParent = true;
                }
                return { ok: true, parentId, parentWasChecked, toggledParent };
            })()`);
            if (!staged?.ok) {
                failures.push(`${key}: ${staged?.reason || 'could not stage card'}`);
                continue;
            }
            if (staged.toggledParent) {
                await waitFor(
                    () => client.evaluate(`(() => {
                        const group = document.querySelector('.ytkit-sub-features[data-parent-id=${JSON.stringify(staged.parentId)}]');
                        return Boolean(group && !group.hasAttribute('inert') && group.getAttribute('aria-disabled') !== 'true');
                    })()`),
                    5000,
                    `${key} parent feature to become available`
                );
            }
            await client.evaluate(`(() => {
                const key = ${JSON.stringify(key)};
                const card = Array.from(document.querySelectorAll('.ytkit-pane.active .ytkit-feature-card[data-setting-key]'))
                    .find((node) => node.dataset.settingKey === key);
                card?.scrollIntoView({ block: 'center', inline: 'nearest' });
                return Boolean(card);
            })()`);
            await sleep(140);

            const geometry = await client.evaluate(`(() => {
                const key = ${JSON.stringify(key)};
                const card = Array.from(document.querySelectorAll('.ytkit-pane.active .ytkit-feature-card[data-setting-key]'))
                    .find((node) => node.dataset.settingKey === key);
                if (!card) return { ok: false, reason: 'card disappeared before capture' };
                const rect = card.getBoundingClientRect();
                const control = card.querySelector('input:not([type="hidden"]), select, textarea, button');
                const controlRect = control?.getBoundingClientRect();
                let effectiveOpacity = 1;
                for (let node = card; node && node.id !== 'ytkit-settings-panel'; node = node.parentElement) {
                    effectiveOpacity *= Number(getComputedStyle(node).opacity || 1);
                }
                const x = Math.max(0, Math.floor(rect.left - 8));
                const y = Math.max(0, Math.floor(rect.top - 8));
                return {
                    ok: rect.width > 0 && rect.height > 0,
                    reason: rect.width > 0 && rect.height > 0 ? '' : 'card has no rendered bounds',
                    x,
                    y,
                    width: Math.max(1, Math.min(innerWidth - x, Math.ceil(rect.width + 16))),
                    height: Math.max(1, Math.min(innerHeight - y, Math.ceil(rect.height + 16))),
                    name: card.querySelector('.ytkit-feature-name')?.textContent?.trim() || '',
                    effectiveOpacity,
                    controlVisible: Boolean(controlRect?.width && controlRect?.height),
                    clipped: rect.left < 0 || rect.right > innerWidth || rect.top < 0 || rect.bottom > innerHeight
                };
            })()`);
            if (!geometry?.ok) failures.push(`${key}: ${geometry?.reason || 'card has no geometry'}`);
            else {
                if (!geometry.name) failures.push(`${key}: rendered card has no visible name`);
                if (!geometry.controlVisible) failures.push(`${key}: rendered card has no visible control`);
                if (geometry.effectiveOpacity < 0.9) failures.push(`${key}: rendered card remains dimmed at ${geometry.effectiveOpacity.toFixed(2)} opacity`);
                if (geometry.clipped) failures.push(`${key}: rendered card is clipped at the capture viewport`);
                const shot = await client.send('Page.captureScreenshot', {
                    format: 'png',
                    captureBeyondViewport: false,
                    clip: {
                        x: geometry.x,
                        y: geometry.y,
                        width: geometry.width,
                        height: geometry.height,
                        scale: 1
                    }
                });
                const file = path.join(stateDir, `${key}.png`);
                fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
                const entry = coverage.get(key);
                entry.states.add(stateName);
                entry.categories.add(categoryId);
                entry.files.push(path.relative(REPO_ROOT, file).replace(/\\/g, '/'));
            }
        } finally {
            if (staged?.toggledParent && staged.parentId) {
                await client.evaluate(`(() => {
                    const toggle = document.getElementById(${JSON.stringify(`ytkit-toggle-${staged.parentId}`)});
                    if (toggle && toggle.checked !== ${staged.parentWasChecked ? 'true' : 'false'}) toggle.click();
                })()`).catch(() => undefined);
                await sleep(100);
            }
        }
    }
    client.context = '';
    return failures;
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.headedPrivate && process.env.YTKIT_VISUAL_ISOLATED !== '1') {
        throw new Error('--headed-private requires YTKIT_VISUAL_ISOLATED=1 and an external private-desktop launcher');
    }
    const browserPath = findBrowser(opts.browser);
    if (!browserPath) {
        console.error('[settings-overlay-smoke] no Chromium-family browser found; set CHROME_PATH/EDGE_PATH or pass --browser');
        process.exit(2);
    }

    const stageDir = path.join(REPO_ROOT, 'build', 'settings-overlay-smoke-stage');
    fs.rmSync(stageDir, { recursive: true, force: true });
    const fixturePath = buildFixture(stageDir, opts);
    const outDir = OUT_DIR;
    fs.rmSync(outDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    fs.mkdirSync(outDir, { recursive: true });

    sweepStaleProfiles();
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-overlay-smoke-'));
    const fixtureUrl = 'file:///' + fixturePath.split(path.sep).join('/');
    const browserArgs = [
        ...(opts.headedPrivate ? ['--window-size=1356,920'] : ['--headless=new']),
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--remote-debugging-port=0',
        '--allow-file-access-from-files',
        `--user-data-dir=${profileDir}`,
        fixtureUrl
    ];
    const browser = spawn(browserPath, browserArgs, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: !opts.headedPrivate
    });

    let stderrBuf = '';
    const devtoolsUrl = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('browser did not expose a DevTools endpoint')), opts.timeoutMs);
        browser.stderr.on('data', (chunk) => {
            stderrBuf += chunk;
            const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
            if (match) { clearTimeout(timer); resolve(match[1]); }
        });
        browser.on('exit', (code) => { clearTimeout(timer); reject(new Error(`browser exited early (code ${code})`)); });
    });

    const failuresByState = {};
    const diagnosticsByState = {};
    const visualSettingCoverage = new Map(VISUAL_SETTING_KEYS.map((key) => [key, {
        states: new Set(),
        categories: new Set(),
        files: []
    }]));
    const progressPath = path.join(outDir, 'progress.json');
    try {
        const port = new URL(devtoolsUrl).port;
        const pages = await waitFor(async () => {
            const list = await httpGetJson(`http://127.0.0.1:${port}/json/list`).catch(() => []);
            return list.find((entry) => entry.type === 'page' && String(entry.url || '').includes('fixture.html')) || null;
        }, opts.timeoutMs, 'the fixture page target');

        const ws = new WebSocket(pages.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
        await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
        const client = new DevtoolsClient(ws);
        await client.send('Page.enable');
        await client.send('Runtime.enable');
        // Surface page-side warnings/errors — a blank overlay almost always
        // leaves its cause in the console.
        ws.on('message', (raw) => {
            let msg;
            try { msg = JSON.parse(raw); } catch { return; }
            if (msg.method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(msg.params?.type)) {
                const text = (msg.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
                console.error(`[page-console:${msg.params.type}] ${text.slice(0, 400)}`);
            }
            if (msg.method === 'Runtime.exceptionThrown') {
                const detail = msg.params?.exceptionDetails;
                console.error(`[page-exception] ${detail?.text || ''} ${detail?.exception?.description?.slice(0, 400) || ''}`);
            }
        });

        await waitFor(
            () => client.evaluate('Boolean(globalThis.__ytkitSmoke && globalThis.__ytkitSmoke.listenerCount() > 0)'),
            opts.timeoutMs,
            'the content-script stack to register its message listener'
        );
        await client.evaluate('globalThis.__ytkitRuntimePromise || true');

        const selectedStates = opts.desktopOnly
            ? STATES.filter(({ name }) => name.startsWith('desktop-'))
            : STATES;
        for (const state of selectedStates) {
            await client.send('Emulation.setDeviceMetricsOverride', {
                width: state.width,
                height: state.height,
                deviceScaleFactor: 1,
                mobile: state.mobile
            });
            await client.evaluate(`(() => {
                document.querySelector(${JSON.stringify(PANEL_SELECTOR)})?.remove();
                document.getElementById('ytkit-overlay')?.remove();
                document.querySelectorAll('.ytkit-global-toast').forEach((toast) => toast.remove());
                document.body.classList.remove('ytkit-panel-open');
                document.documentElement.toggleAttribute('dark', ${state.dark});
                document.documentElement.setAttribute('dir', '${state.dir}');
                return true;
            })()`);
            await client.evaluate('globalThis.__ytkitSmoke.ensureThemeFixtures?.()');
            await client.evaluate('globalThis.__ytkitSmoke.openPanel()');
            try {
                await waitFor(
                    () => client.evaluate(`Boolean(document.querySelector(${JSON.stringify(PANEL_SELECTOR)}))`),
                    opts.timeoutMs,
                    `the settings overlay in state ${state.name}`
                );
            } catch (err) {
                const diag = await client.evaluate(`JSON.stringify({
                    bodyClasses: document.body.className,
                    panelById: Boolean(document.getElementById('ytkit-settings-panel')),
                    overlayById: Boolean(document.getElementById('ytkit-overlay')),
                    ytkitIds: Array.from(document.querySelectorAll('[id^="ytkit"]')).map(el => el.id).slice(0, 20),
                    ytkitClasses: Array.from(new Set(Array.from(document.querySelectorAll('[class*="ytkit"]')).flatMap(el => Array.from(el.classList)))).slice(0, 30),
                    listenerCount: globalThis.__ytkitSmoke.listenerCount()
                })`).catch(() => 'diagnostics unavailable');
                console.error(`[settings-overlay-smoke] diagnostics: ${diag}`);
                throw err;
            }
            const renderedDir = await client.evaluate(`document.querySelector(${JSON.stringify(PANEL_SELECTOR)})?.getAttribute('dir') || ''`);
            const directionFailures = renderedDir === state.dir
                ? []
                : [`panel direction ${renderedDir || 'missing'} != ${state.dir}`];
            await sleep(600); // let fonts/layout settle before measuring
            const report = JSON.parse(await client.evaluate(IN_PAGE_CHECKS));
            const contextReport = state.name.endsWith('-light')
                ? JSON.parse(await client.evaluate(LIGHT_THEME_CONTEXT_CHECKS))
                : { failures: [] };
            diagnosticsByState[state.name] = {
                panel: report.rect || null,
                controls: report.controls || 0,
                doneLabel: report.doneLabel || null,
                lightThemeRatios: contextReport.ratios || null
            };
            failuresByState[state.name] = [
                ...directionFailures,
                ...(report.failures || []),
                ...(contextReport.failures || [])
            ];

            if (state.name === 'desktop-dark') {
                // The mutable appState object used to be stored as the save
                // diff baseline. The first edit after load then changed both
                // objects and emitted no storage mutation. Exercise a real
                // select event before any other settings interaction.
                const firstWriteStage = await client.evaluate(`(() => {
                    const select = document.getElementById('ytkit-select-codecSelector');
                    if (!select) return { ok: false, reason: 'codec selector is missing' };
                    const before = select.value;
                    const after = Array.from(select.options).map((option) => option.value)
                        .find((value) => value !== before);
                    if (!after) return { ok: false, reason: 'codec selector has no alternate value' };
                    select.value = after;
                    select.dispatchEvent(new Event('input', { bubbles: true }));
                    return { ok: true, before, after };
                })()`);
                if (!firstWriteStage?.ok) {
                    failuresByState[state.name].push(`could not stage first-write persistence proof: ${firstWriteStage?.reason || 'unknown reason'}`);
                } else {
                    await sleep(250);
                    const persistedValue = await client.evaluate('globalThis.__ytkitSmoke.readSettings().codecSelector');
                    if (persistedValue !== firstWriteStage.after) {
                        failuresByState[state.name].push(
                            `first edited setting was not persisted (${String(persistedValue)} != ${firstWriteStage.after})`
                        );
                    }
                    await client.evaluate(`(() => {
                        const select = document.getElementById('ytkit-select-codecSelector');
                        if (!select) return false;
                        select.value = ${JSON.stringify(firstWriteStage.before)};
                        select.dispatchEvent(new Event('input', { bubbles: true }));
                        return true;
                    })()`);
                    await sleep(150);
                    await client.evaluate(`(() => {
                        document.querySelectorAll('.ytkit-global-toast').forEach((toast) => toast.remove());
                        const status = document.getElementById('ytkit-panel-status');
                        if (status) {
                            status.textContent = 'Saved';
                            status.dataset.tone = 'idle';
                        }
                        return true;
                    })()`);
                }
            }

            if (!opts.healthOnly) {
                const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
                fs.writeFileSync(path.join(outDir, `${state.name}.png`), Buffer.from(shot.data, 'base64'));
            }
            if (['desktop-dark', 'mobile-dark'].includes(state.name) && !opts.healthOnly) {
                const recoveryReport = await client.evaluate(`(async () => {
                    const feature = globalThis.ytkit?.allFeatures?.find((entry) => entry?.id === 'sponsorBlock');
                    if (!feature) return { ok: false, failures: ['SponsorBlock runtime feature is missing'] };
                    document.querySelector('#ytkit-settings-panel .ytkit-close')?.click();
                    await new Promise((resolve) => setTimeout(resolve, 60));
                    const manualInit = !feature._styleEl?.isConnected;
                    if (manualInit) feature.init();

                    const video = document.createElement('video');
                    video.className = 'html5-main-video';
                    video.style.cssText = 'display:block;width:320px;height:180px';
                    document.body.appendChild(video);
                    const warning = document.createElement('ytd-enforcement-message-view-model');
                    warning.textContent = 'YouTube enforcement fixture';
                    warning.style.cssText = 'position:fixed;left:24px;bottom:24px;display:block;width:320px;height:80px';
                    document.body.appendChild(warning);

                    feature._antiAdblockPreviousSample = {
                        observedAt: Date.now() - 2000,
                        videoPresent: true,
                        mediaKey: '',
                        currentTime: 0,
                        paused: true,
                        ended: false,
                        readyState: 0,
                        waiting: false,
                        error: false,
                        _signalSelector: 'ytd-enforcement-message-view-model'
                    };
                    feature._checkAntiAdblock();
                    const pauseButton = document.querySelector('#ytkit-anti-adblock-recovery button');
                    pauseButton?.click();
                    await new Promise((resolve) => setTimeout(resolve, 80));

                    const card = document.getElementById('ytkit-anti-adblock-recovery');
                    const rect = card?.getBoundingClientRect();
                    const evidence = card?.querySelector('.ytkit-anti-adblock-evidence')?.textContent || '';
                    const deadline = card?.querySelector('.ytkit-anti-adblock-deadline')?.textContent || '';
                    const action = card?.querySelector('button')?.textContent || '';
                    const failures = [];
                    if (!card || !rect?.width || !rect?.height) failures.push('recovery card did not render');
                    if (!evidence.includes('ytd-enforcement-message-view-model')) failures.push('observed selector is missing');
                    if (!/blocked/i.test(evidence)) failures.push('measured playback state is missing');
                    if (!deadline) failures.push('restoration deadline is missing');
                    if (!/resume/i.test(action)) failures.push('pause action did not switch to resume');
                    if (!warning.isConnected) failures.push('native enforcement node was dismissed');
                    if (card && card.scrollWidth > card.clientWidth + 1) failures.push('recovery card overflows horizontally');
                    if (rect && (rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1 || rect.left < -1)) {
                        failures.push('recovery card escaped the viewport ('
                            + Math.round(rect.left) + ',' + Math.round(rect.top) + ' to '
                            + Math.round(rect.right) + ',' + Math.round(rect.bottom)
                            + ' in ' + innerWidth + 'x' + innerHeight + ')');
                    }
                    if (card?.getAttribute('aria-live') !== 'polite') failures.push('recovery card live region is missing');
                    globalThis.__ytkitAntiAdblockSmoke = { feature, warning, video, manualInit };
                    return { ok: failures.length === 0, failures, evidence, deadline, action };
                })()`);
                failuresByState[state.name].push(
                    ...(recoveryReport.failures || []).map((failure) => `anti-adblock recovery: ${failure}`)
                );
                if (recoveryReport.ok) {
                    const recoveryShot = await client.send('Page.captureScreenshot', {
                        format: 'png',
                        captureBeyondViewport: false
                    });
                    fs.writeFileSync(
                        path.join(outDir, `${state.name}-anti-adblock-recovery.png`),
                        Buffer.from(recoveryShot.data, 'base64')
                    );
                }
                await client.evaluate(`(() => {
                    const smoke = globalThis.__ytkitAntiAdblockSmoke;
                    if (!smoke) return;
                    smoke.warning?.remove();
                    smoke.video?.remove();
                    if (smoke.manualInit) smoke.feature.destroy();
                    else {
                        smoke.feature._antiAdblockSnapshot = null;
                        smoke.feature._zeroAdStatus = { ok: true, enabled: true, paused: false, pauseUntil: null };
                        smoke.feature._renderAntiAdblockNotice();
                    }
                    delete globalThis.__ytkitAntiAdblockSmoke;
                    globalThis.__ytkitSmoke?.openPanel?.();
                })()`);
                await sleep(120);
            }
            if (['desktop-dark', 'desktop-light', 'desktop-wide'].includes(state.name)) {
                const categoryIds = await client.evaluate(`Array.from(
                    document.querySelectorAll('.ytkit-nav-btn[data-tab]'),
                    (tab) => tab.dataset.tab
                )`);
                for (const categoryId of categoryIds) {
                    const staged = await client.evaluate(`(() => {
                        const tab = document.querySelector('.ytkit-nav-btn[data-tab=${JSON.stringify(categoryId)}]');
                        if (!tab) return false;
                        tab.click();
                        window.scrollTo(0, 0);
                        const content = document.querySelector('.ytkit-content');
                        if (content) content.scrollTop = 0;
                        return true;
                    })()`);
                    if (!staged) {
                        failuresByState[state.name].push(`could not stage category ${categoryId}`);
                        continue;
                    }
                    // The active pane fades for 220ms. Capturing at 120ms
                    // produced partially composited light-theme evidence where
                    // fixed-footer descendants had not repainted yet even
                    // though layout and computed styles already reported them
                    // visible. Wait through the real transition before visual
                    // checks and screenshots.
                    await sleep(300);
                    const footerLabelReport = await client.evaluate(`(() => {
                        const button = document.getElementById('ytkit-close-footer');
                        const label = button?.querySelector('span');
                        const icon = button?.querySelector('svg');
                        const rectOf = (node) => {
                            const rect = node?.getBoundingClientRect();
                            return rect ? {
                                x: Math.round(rect.x),
                                y: Math.round(rect.y),
                                w: Math.round(rect.width),
                                h: Math.round(rect.height),
                                right: Math.round(rect.right),
                                bottom: Math.round(rect.bottom)
                            } : null;
                        };
                        const buttonRect = rectOf(button);
                        const labelRect = rectOf(label);
                        const iconRect = rectOf(icon);
                        const labelStyle = label ? getComputedStyle(label) : null;
                        const inside = Boolean(buttonRect && labelRect
                            && labelRect.x >= buttonRect.x
                            && labelRect.y >= buttonRect.y
                            && labelRect.right <= buttonRect.right
                            && labelRect.bottom <= buttonRect.bottom);
                        return {
                            inside,
                            buttonRect,
                            labelRect,
                            iconRect,
                            labelText: label?.textContent || '',
                            labelDisplay: labelStyle?.display || '',
                            labelVisibility: labelStyle?.visibility || '',
                            labelOpacity: labelStyle?.opacity || '',
                            labelColor: labelStyle?.color || '',
                            labelTransform: labelStyle?.transform || '',
                            activeElement: document.activeElement?.id || document.activeElement?.tagName || ''
                        };
                    })()`);
                    diagnosticsByState[state.name].categories ||= {};
                    diagnosticsByState[state.name].categories[categoryId] = footerLabelReport;
                    if (!footerLabelReport?.inside) {
                        failuresByState[state.name].push(`${categoryId}: footer Done label escaped its button`);
                    }
                    const categorySlug = String(categoryId).toLowerCase().replace(/[^a-z0-9]+/g, '-');
                    const parityReport = JSON.parse(await client.evaluate(CATEGORY_PARITY_CHECKS));
                    failuresByState[state.name].push(
                        ...(parityReport.failures || []).map((failure) => `${categoryId}: ${failure}`)
                    );
                    if (!opts.healthOnly) {
                        await client.evaluate('window.scrollTo(0, 0)');
                        const categoryShot = await client.send('Page.captureScreenshot', {
                            format: 'png',
                            captureBeyondViewport: false
                        });
                        fs.writeFileSync(
                            path.join(outDir, `${state.name}-category-${categorySlug}.png`),
                            Buffer.from(categoryShot.data, 'base64')
                        );
                    }
                    if (!opts.healthOnly && ['desktop-dark', 'desktop-light'].includes(state.name)) {
                        failuresByState[state.name].push(...await captureVisualSettingCards(
                            client,
                            outDir,
                            state.name,
                            categoryId,
                            parityReport.settingKeys || [],
                            visualSettingCoverage
                        ));
                    }

                    const scrollState = await client.evaluate(`(() => {
                        const content = document.querySelector('#ytkit-settings-panel .ytkit-content');
                        if (!content) return { found: false, scrollable: false, scrollTop: 0 };
                        const maxScroll = Math.max(0, content.scrollHeight - content.clientHeight);
                        content.scrollTop = Math.min(220, maxScroll);
                        return {
                            found: true,
                            scrollable: maxScroll > 0,
                            scrollTop: content.scrollTop
                        };
                    })()`);
                    if (!scrollState?.found) {
                        failuresByState[state.name].push(`could not find scroll viewport for category ${categoryId}`);
                        continue;
                    }
                    if (scrollState.scrollable && scrollState.scrollTop <= 0) {
                        failuresByState[state.name].push(`could not scroll category ${categoryId} for sticky header proof`);
                        continue;
                    }
                    await sleep(120);
                    const scrolledReport = JSON.parse(await client.evaluate(SCROLLED_HEADER_CHECKS));
                    failuresByState[state.name].push(
                        ...(scrolledReport.failures || []).map((failure) => `${categoryId}: ${failure}`)
                    );
                    if (!opts.healthOnly) {
                        const scrolledShot = await client.send('Page.captureScreenshot', {
                            format: 'png',
                            captureBeyondViewport: false
                        });
                        fs.writeFileSync(
                            path.join(outDir, `${state.name}-category-${categorySlug}-scrolled-header.png`),
                            Buffer.from(scrolledShot.data, 'base64')
                        );
                    }
                }
            }
            if (state.name === 'desktop-dark') {
                // Section Reset used to key on the feature id, so the features
                // that store under a different settingKey were skipped and any
                // non-checkbox control kept its pre-reset value on screen.
                // Drive a real reset over a select-backed feature and read the
                // rendered control back.
                const resetProof = await client.evaluate(`(() => {
                    const select = document.querySelector('#ytkit-settings-panel select[id^="ytkit-select-"]');
                    if (!select) return { ok: false, reason: 'no select control rendered' };
                    const options = Array.from(select.options).map((option) => option.value);
                    const other = options.find((value) => value !== select.value);
                    if (!other) return { ok: false, reason: 'select has no alternative option' };
                    const before = select.value;
                    select.value = other;
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    const pane = select.closest('.ytkit-pane');
                    const resetBtn = pane?.querySelector('.ytkit-reset-group-btn');
                    if (!resetBtn) return { ok: false, reason: 'pane has no reset control' };
                    resetBtn.click();
                    return {
                        ok: true,
                        id: select.id,
                        before,
                        staged: other,
                        after: select.value,
                    };
                })()`);
                if (!resetProof?.ok) {
                    failuresByState[state.name].push(`section reset proof: ${resetProof?.reason || 'unavailable'}`);
                } else if (resetProof.after === resetProof.staged) {
                    failuresByState[state.name].push(
                        `section reset left ${resetProof.id} showing the pre-reset value ${resetProof.staged}`
                    );
                }
            }
            if (state.name === 'desktop-dark') {
                // A sub-feature of a disabled parent must stay visibly and
                // functionally disabled while it matches a search — search used
                // to clear only the opacity, leaving an enabled-looking card
                // that ignored every click.
                const searchProof = await client.evaluate(`(() => {
                    const search = document.getElementById('ytkit-search');
                    if (!search) return { ok: false, reason: 'search input missing' };
                    const groups = Array.from(document.querySelectorAll('.ytkit-sub-features[data-parent-id]'));
                    let target = groups.find((node) => node.hasAttribute('inert'));
                    let toggled = null;
                    if (!target) {
                        // Nothing is disabled in the default profile — turn a
                        // parent off so the disabled state actually exists.
                        for (const group of groups) {
                            const parentToggle = document.getElementById('ytkit-toggle-' + group.dataset.parentId);
                            if (!parentToggle || !parentToggle.checked) continue;
                            parentToggle.click();
                            if (group.hasAttribute('inert')) { target = group; toggled = parentToggle; break; }
                            if (parentToggle.checked !== true) parentToggle.click();
                        }
                    }
                    if (!target) return { ok: false, reason: 'no disabled sub-feature group could be staged' };
                    const label = target.querySelector('.ytkit-feature-name')?.textContent?.trim() || '';
                    if (!label) return { ok: false, reason: 'sub-feature has no searchable label' };
                    search.value = label.slice(0, 6);
                    search.dispatchEvent(new Event('input', { bubbles: true }));
                    // The panel debounces search by 150ms, so the rendered
                    // state has to be read after it settles.
                    window.__ytkitSearchProof = { ok: true, label, parentId: target.dataset.parentId, toggledId: toggled?.id || '' };
                    return { ok: true, label };
                })()`);
                if (searchProof?.ok) {
                    await sleep(400);
                    Object.assign(searchProof, await client.evaluate(`(() => {
                        const proof = window.__ytkitSearchProof || {};
                        const target = document.querySelector('.ytkit-sub-features[data-parent-id=' + JSON.stringify(proof.parentId) + ']');
                        const observed = {
                            inert: target?.hasAttribute('inert') || false,
                            ariaDisabled: target?.getAttribute('aria-disabled') || '',
                            opacity: target?.style.opacity || '',
                        };
                        const search = document.getElementById('ytkit-search');
                        if (search) { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
                        const toggled = proof.toggledId ? document.getElementById(proof.toggledId) : null;
                        if (toggled) toggled.click();
                        return observed;
                    })()`));
                    await sleep(300);
                }
                if (!searchProof?.ok) {
                    failuresByState[state.name].push(`search dimming proof: ${searchProof?.reason || 'unavailable'}`);
                } else if (searchProof.inert && !searchProof.opacity) {
                    failuresByState[state.name].push(
                        `search un-dimmed the inert sub-features of "${searchProof.label}" — it looks enabled but ignores clicks`
                    );
                }
            }
            if (state.name === 'desktop-dark') {
                const attributionSearchReady = await client.evaluate(`(() => {
                    const search = document.getElementById('ytkit-search');
                    if (!search) return false;
                    search.value = 'CC BY-NC-SA';
                    search.dispatchEvent(new Event('input', { bubbles: true }));
                    return true;
                })()`);
                if (!attributionSearchReady) {
                    failuresByState[state.name].push('could not stage the SponsorBlock attribution search');
                } else {
                    await sleep(400);
                    const attributionProof = await client.evaluate(`(() => {
                        const cards = Array.from(document.querySelectorAll('.ytkit-feature-card'));
                        const byName = (name) => cards.find((card) =>
                            card.querySelector('.ytkit-feature-name')?.textContent?.trim() === name
                        );
                        const sponsor = byName('SponsorBlock');
                        const deArrow = byName('DeArrow');
                        const describe = (card) => {
                            const description = card?.querySelector('.ytkit-feature-desc');
                            const rect = description?.getBoundingClientRect();
                            return {
                                visible: Boolean(card && getComputedStyle(card).display !== 'none' && rect?.width && rect?.height),
                                text: description?.textContent?.trim() || '',
                                clipped: Boolean(description && description.scrollWidth > description.clientWidth + 1)
                            };
                        };
                        sponsor?.scrollIntoView({ block: 'center' });
                        return { sponsor: describe(sponsor), deArrow: describe(deArrow) };
                    })()`);
                    for (const [featureName, proof] of Object.entries(attributionProof || {})) {
                        if (!proof?.visible) {
                            failuresByState[state.name].push(`${featureName} attribution settings card is not visible after search`);
                        } else if (!/CC BY-NC-SA 4\.0/.test(proof.text)) {
                            failuresByState[state.name].push(`${featureName} settings description omits the data licence`);
                        } else if (proof.clipped) {
                            failuresByState[state.name].push(`${featureName} attribution settings description is clipped`);
                        }
                    }
                    await sleep(150);
                    if (!opts.healthOnly) {
                        const attributionShot = await client.send('Page.captureScreenshot', {
                            format: 'png',
                            captureBeyondViewport: false
                        });
                        fs.writeFileSync(
                            path.join(outDir, 'sponsorblock-data-attribution.png'),
                            Buffer.from(attributionShot.data, 'base64')
                        );
                    }
                    await client.evaluate(`(() => {
                        const search = document.getElementById('ytkit-search');
                        if (search) {
                            search.value = '';
                            search.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                    })()`);
                    await sleep(300);
                }
            }
            if (state.name === 'desktop-dark') {
                const featureReady = await client.evaluate(`(() => {
                    const toggle = document.getElementById('ytkit-toggle-blueLightFilter');
                    const intensity = document.getElementById('ytkit-range-blueLightIntensity');
                    const pane = toggle?.closest('.ytkit-pane');
                    const tab = pane ? document.querySelector('.ytkit-nav-btn[data-tab="' + pane.id.replace('ytkit-pane-', '') + '"]') : null;
                    if (!toggle || !intensity || !tab) return false;
                    tab.click();
                    toggle.closest('.ytkit-feature-card')?.scrollIntoView({ block: 'center' });
                    return true;
                })()`);
                if (!featureReady) failuresByState[state.name].push('could not stage the Blue Light Filter visual proof');
                await sleep(300);
                if (!opts.healthOnly) {
                    const featureShot = await client.send('Page.captureScreenshot', {
                        format: 'png',
                        captureBeyondViewport: false
                    });
                    fs.writeFileSync(path.join(outDir, 'blue-light-default.png'), Buffer.from(featureShot.data, 'base64'));
                }
            }
            if (state.name === 'desktop-dark') {
                // Open the download options over the already-open settings
                // panel. In Popover-capable engines the later top-layer entry
                // must win hit testing even though both legacy fallbacks keep
                // their historical maximum z-index values.
                const stackingProof = await client.evaluate(`(() => {
                    const opened = globalThis.__ytkitA11y?.openDownload?.() === true;
                    const popup = document.querySelector('.ytkit-dl-popup');
                    const panel = document.querySelector('#ytkit-settings-panel');
                    if (!opened || !popup || !panel) return { opened, found: Boolean(popup), panelOpen: Boolean(panel) };
                    const rect = popup.getBoundingClientRect();
                    const probe = document.elementFromPoint(
                        rect.left + Math.max(1, Math.min(rect.width / 2, rect.width - 1)),
                        rect.top + Math.max(1, Math.min(rect.height / 2, rect.height - 1))
                    );
                    return {
                        opened,
                        found: true,
                        popupOpen: popup.matches(':modal'),
                        panelOpen: panel.matches(':modal'),
                        width: Math.round(rect.width),
                        height: Math.round(rect.height),
                        abovePanel: probe === popup || popup.contains(probe)
                    };
                })()`);
                if (!stackingProof?.opened || !stackingProof?.found) {
                    failuresByState[state.name].push('download options popup did not render for the stacking proof');
                } else {
                    if (!stackingProof.popupOpen) {
                        failuresByState[state.name].push('download options popup did not open as a modal');
                    }
                    if (!stackingProof.panelOpen) {
                        failuresByState[state.name].push('settings panel closed when the download popup opened');
                    }
                    if (!stackingProof.abovePanel) {
                        failuresByState[state.name].push('download popup did not win hit testing over the settings panel');
                    }
                }
                await client.evaluate('globalThis.__ytkitA11y?.closeDownload?.()');
            }
            console.log(`[settings-overlay-smoke:module] ${state.name}: ${report.rect?.w}x${report.rect?.h}, ${report.controls} controls, ${failuresByState[state.name].length} failure(s)`);
            fs.writeFileSync(progressPath, `${JSON.stringify({ completedState: state.name, failuresByState }, null, 2)}\n`, 'utf8');
        }
        if (!opts.healthOnly) {
            const coverageFailures = [];
            for (const key of VISUAL_SETTING_KEYS) {
                const evidence = visualSettingCoverage.get(key);
                for (const stateName of ['desktop-dark', 'desktop-light']) {
                    if (!evidence.states.has(stateName)) coverageFailures.push(`${key}: no ${stateName} visual capture`);
                }
                if (evidence.categories.size !== 1) {
                    coverageFailures.push(`${key}: expected one settings category, found ${evidence.categories.size}`);
                }
            }
            failuresByState['visual-settings'] = coverageFailures;
        }
        ws.close();
    } finally {
        const browserExited = await stopBrowser(browser);
        const cleanupFailures = [];
        if (!opts.keepStage) {
            try {
                fs.rmSync(stageDir, PROFILE_RM_OPTIONS);
            } catch (err) {
                cleanupFailures.push(`fixture stage cleanup failed: ${err.message}`);
            }
        }
        try {
            fs.rmSync(profileDir, PROFILE_RM_OPTIONS);
        } catch (err) {
            // A browser that outlived taskkill is a leak worth failing on. A
            // closed profile Windows still holds is not; the next run sweeps it.
            if (browserExited) {
                console.warn(`[settings-overlay-smoke] left ${profileDir} for the next run to remove: ${err.code || err.message}`);
            } else {
                cleanupFailures.push(`browser profile cleanup failed: ${err.message} (the browser was still running)`);
            }
        }
        if (cleanupFailures.length) failuresByState.cleanup = cleanupFailures;
    }

    let failed = false;
    for (const [state, failures] of Object.entries(failuresByState)) {
        for (const failure of failures) {
            failed = true;
            console.error(`[settings-overlay-smoke] ${state}: ${failure}`);
        }
    }
    const result = {
        mode: 'module',
        captureScreenshots: !opts.healthOnly,
        browserMode: opts.headedPrivate ? 'headed-private' : 'headless',
        passed: !failed,
        states: failuresByState,
        diagnostics: diagnosticsByState,
        visualSettings: {
            required: VISUAL_SETTING_KEYS.length,
            captured: [...visualSettingCoverage.values()].filter((entry) => entry.states.size > 0).length,
            evidence: Object.fromEntries([...visualSettingCoverage].map(([key, entry]) => [key, {
                states: [...entry.states].sort(),
                categories: [...entry.categories].sort(),
                files: entry.files
            }]))
        }
    };
    fs.writeFileSync(path.join(outDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    fs.rmSync(progressPath, { force: true });
    if (!opts.healthOnly) {
        console.log(`[settings-overlay-smoke] screenshots: ${path.relative(REPO_ROOT, outDir).replace(/\\/g, '/')}`);
    }
    if (failed) process.exit(1);
    console.log('[settings-overlay-smoke] PASS — all states rendered with close/focus targets and readable primary controls');
}

if (require.main === module) {
    main().catch((err) => {
        console.error('[settings-overlay-smoke] ' + err.message);
        try {
            const outDir = OUT_DIR;
            fs.mkdirSync(outDir, { recursive: true });
            fs.writeFileSync(
                path.join(outDir, 'fatal-result.json'),
                `${JSON.stringify({ passed: false, fatal: err.stack || err.message }, null, 2)}\n`,
                'utf8'
            );
        } catch (_) { /* reason: the original failure is more actionable than report I/O */ }
        process.exit(1);
    });
}

module.exports = {
    buildChromeStub,
    buildFixture,
    CHROME_STUB,
    CATEGORY_PARITY_CHECKS,
    LIGHT_THEME_CONTEXT_CHECKS,
    SCROLLED_HEADER_CHECKS,
    DevtoolsClient,
    findBrowser,
    PANEL_SELECTOR,
    parseArgs,
    PROFILE_RM_OPTIONS,
    SETTLE_ANIMATIONS_EXPRESSION,
    sleep,
    STATES,
    stopBrowser,
    sweepStaleProfiles,
    waitFor,
};
