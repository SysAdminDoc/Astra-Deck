'use strict';

// extension/popup/data-flow-bisect.js
// Popup Data Flow panel, Runtime Host Permission controls, Enabled Feature
// Report, and Feature Bisect runner.
// Loaded as a classic popup script before popup.js.

// v4.12.0: data-flow panel. Reads extension/core/data-flow.js's
// catalogue (bundled into popup.html) and renders the per-origin chip
// surface gated on the `privacyDataFlowPanel` schema setting. Operates
// entirely inside the popup context — no content-script round-trip
// required, since the catalogue is static + the live settings are
// already in popupState.
function getRemovableRuntimeHostDescriptors(permissionSnapshot) {
    const describePattern = window.YTKitCore?.describeRemoteListOriginPattern;
    if (typeof describePattern !== 'function') return [];
    const required = new Set(getManifestRequiredHostPermissions());
    return uniqueOptionalOrigins(permissionSnapshot?.origins)
        .filter((originPattern) => !required.has(originPattern))
        .map((originPattern) => describePattern(originPattern))
        .filter((described) => described.ok)
        .sort((left, right) => left.hostname.localeCompare(right.hostname));
}

async function removeDataFlowRuntimeGrant(described, button) {
    if (!described?.ok || !button) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
        const configured = getConfiguredFilterListDescriptor();
        const cobalt = getConfiguredCobaltDescriptor();
        const clearsFilterList = configured.ok && configured.originPattern === described.originPattern;
        const disablesCobalt = popupState.settings?.downloadCobaltFallback === true
            && cobalt.ok && cobalt.originPattern === described.originPattern;
        let cleanup;
        if (clearsFilterList || disablesCobalt) {
            const nextSettings = { ...(popupState.settings || {}) };
            if (clearsFilterList) nextSettings.hideVideosFilterListUrl = '';
            if (disablesCobalt) nextSettings.downloadCobaltFallback = false;
            const result = await replaceSettings(nextSettings);
            cleanup = result.permissionCleanup;
            if (clearsFilterList) {
                if (typeof persistedDomains?.sanitizeVideoFilterListSubscription === 'function') {
                    await storageSet({
                        [STORAGE_KEYS.filterListSubscription]: persistedDomains.sanitizeVideoFilterListSubscription({})
                    });
                }
                syncFilterListUrlInput(popupState.settings, { force: true });
                await refreshFilterListStatus();
            }
        } else {
            cleanup = await revokeRuntimeOptionalHostOrigin(described.originPattern);
        }
        if (!cleanup?.ok) throw new Error(cleanup?.code || 'permission removal failed');
        render(popupState.settings, q.value);
        renderDataFlowPanel();
        renderSchemaOverview();
        showStatus(t('dataFlowGrantRemovedTpl', 'Removed site access for {host}.')
            .replace('{host}', described.hostname), 'success', 3600);
    } catch (error) {
        console.warn('[Astra Deck popup] Data-flow grant removal failed:', error);
        showStatus(t('dataFlowGrantRemoveFailedTpl', 'Could not remove site access for {host}.')
            .replace('{host}', described.hostname), 'error', 4800);
        renderDataFlowPanel();
    } finally {
        button.removeAttribute('aria-busy');
        button.disabled = false;
    }
}

async function renderDataFlowGrantedHosts(originEntries, renderToken) {
    if (!dataFlowGrants || !dataFlowGrantsList || !dataFlowGrantsCount) return;
    const helper = createOptionalHostPermissionHelper();
    if (!helper || typeof helper.getAll !== 'function') {
        dataFlowGrants.hidden = true;
        return;
    }
    try {
        const permissionSnapshot = await helper.getAll();
        if (renderToken !== popupState._dataFlowGrantRenderToken || dataFlowSection?.hidden) return;
        const descriptors = getRemovableRuntimeHostDescriptors(permissionSnapshot);
        dataFlowGrantsList.replaceChildren();
        dataFlowGrantsCount.textContent = t('dataFlowGrantedHostsCountTpl', '{count} granted')
            .replace('{count}', String(descriptors.length));
        for (const described of descriptors) {
            const catalogueEntry = originEntries.find((entry) =>
                entry.optionalManifestPermission === described.originPattern);
            const filterList = getConfiguredFilterListDescriptor();
            const cobalt = getConfiguredCobaltDescriptor();
            const servesFilterList = filterList.ok && filterList.originPattern === described.originPattern;
            const servesCobalt = cobalt.ok && cobalt.originPattern === described.originPattern;
            const li = document.createElement('li');
            li.className = 'data-flow-grant-row';
            li.dataset.originPattern = described.originPattern;

            const host = document.createElement('span');
            host.className = 'data-flow-grant-host';
            host.textContent = described.hostname;
            host.title = described.hostname;

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'data-flow-grant-remove';
            remove.textContent = t('dataFlowGrantRemove', 'Remove access');
            remove.setAttribute('aria-label', t('dataFlowGrantRemoveAriaTpl',
                'Remove site access for {host}').replace('{host}', described.hostname));
            remove.addEventListener('click', () => {
                void removeDataFlowRuntimeGrant(described, remove);
            });

            const purpose = document.createElement('span');
            purpose.className = 'data-flow-grant-purpose';
            if (servesFilterList && servesCobalt) {
                purpose.textContent = t('dataFlowSharedGrantPurpose',
                    'Video Hider and self-hosted Cobalt can use this site until access is removed.');
            } else if (servesCobalt) {
                purpose.textContent = t('dataFlowCobaltGrantPurpose',
                    'Self-hosted Cobalt can process this video through this site until access is removed.');
            } else {
                purpose.textContent = catalogueEntry?.purpose
                    || t('dataFlowFilterListGrantPurpose',
                        'Video Hider can fetch data from this site until access is removed.');
            }

            li.appendChild(host);
            li.appendChild(remove);
            li.appendChild(purpose);
            dataFlowGrantsList.appendChild(li);
        }
        dataFlowGrants.hidden = descriptors.length === 0;
    } catch (error) {
        if (renderToken !== popupState._dataFlowGrantRenderToken) return;
        console.warn('[Astra Deck popup] Granted host enumeration failed:', error);
        dataFlowGrants.hidden = true;
    }
}

function renderDataFlowPanel() {
    if (!dataFlowSection || !dataFlowList) return;
    const settings = popupState.settings || {};
    if (settings.privacyDataFlowPanel !== true) {
        popupState._dataFlowGrantRenderToken += 1;
        if (dataFlowGrants) dataFlowGrants.hidden = true;
        dataFlowSection.hidden = true;
        return;
    }
    const factory = window.YTKitCore && window.YTKitCore.createDataFlow;
    if (typeof factory !== 'function') {
        // Modules failed to load (CSP regression, missing file). Stay hidden
        // rather than render a broken panel.
        popupState._dataFlowGrantRenderToken += 1;
        if (dataFlowGrants) dataFlowGrants.hidden = true;
        dataFlowSection.hidden = true;
        return;
    }
    let manifest = null;
    try { manifest = ext.runtime.getManifest(); } catch (_) { /* reason: unavailable in some contexts */ }
    const df = factory({ manifest });
    const origins = df.getOrigins(settings);
    const summary = df.summarise(settings);

    dataFlowList.textContent = '';
    for (const entry of origins) {
        const li = document.createElement('li');
        li.classList.add(entry.currentlyActive ? 'df-active' : 'df-inactive');

        const dot = document.createElement('span');
        dot.className = 'data-flow-dot df-risk-' + entry.riskBand;
        dot.setAttribute('aria-hidden', 'true');

        const originSpan = document.createElement('span');
        originSpan.className = 'data-flow-origin';
        const specificOrigin = getSpecificDataFlowDescriptor(entry, settings);
        originSpan.textContent = specificOrigin?.ok ? specificOrigin.origin : entry.origin;

        const flag = document.createElement('span');
        flag.className = 'data-flow-active-flag' + (entry.currentlyActive ? '' : ' df-flag-inactive');
        flag.textContent = entry.currentlyActive
            ? t('dataFlowActive', 'active')
            : t('dataFlowInactive', 'idle');

        const purpose = document.createElement('span');
        purpose.className = 'data-flow-purpose';
        purpose.textContent = entry.purpose;

        const meta = document.createElement('span');
        meta.className = 'data-flow-meta';
        appendDataFlowMeta(meta, t('dataFlowProfile', 'profile'), entry.profile);
        appendDataFlowMeta(meta, t('dataFlowCreds', 'creds'), entry.credentialsPolicy);
        appendDataFlowMeta(meta, t('dataFlowRisk', 'risk'), entry.riskBand);
        const grantLabel = dataFlowOptionalGrantLabel(entry);
        if (grantLabel) appendDataFlowMeta(meta, t('dataFlowGrant', 'grant'), grantLabel);
        if (entry.requiredByFeatures.length > 0) {
            const featList = entry.requiredByFeatures.length <= 2
                ? entry.requiredByFeatures.join(', ')
                : entry.requiredByFeatures.slice(0, 2).join(', ') + ' +' + (entry.requiredByFeatures.length - 2);
            appendDataFlowMeta(meta, t('dataFlowDriver', 'driver'), featList);
        }

        li.appendChild(dot);
        li.appendChild(originSpan);
        li.appendChild(flag);
        li.appendChild(purpose);
        li.appendChild(meta);
        dataFlowList.appendChild(li);
    }

    if (dataFlowSummary) {
        const tpl = t('dataFlowSummaryTpl', '{active}/{total} origins active');
        dataFlowSummary.textContent = tpl
            .replace('{active}', String(summary.currentlyActive))
            .replace('{total}', String(summary.totalCatalogued));
    }
    dataFlowSection.hidden = false;
    if (dataFlowGrants) dataFlowGrants.hidden = true;
    const grantRenderToken = ++popupState._dataFlowGrantRenderToken;
    void renderDataFlowGrantedHosts(origins, grantRenderToken);
}

function getVisibleSchemaChanges(scope, settings, effectiveProfile) {
    if (typeof scope.getChangedSettings !== 'function') return [];
    const policy = ensurePolicyProfile();
    return scope.getChangedSettings(settings).filter((change) => {
        const entry = typeof scope.findSettingEntry === 'function'
            ? scope.findSettingEntry(change.key)
            : scope.SETTINGS_SCHEMA.find((candidate) => candidate.key === change.key);
        return !policy || policy.isEntryAllowedInProfile(entry, effectiveProfile);
    });
}

function formatSchemaDiffValue(value, key) {
    const safe = redactBugReportSettings({ [key]: value })[key];
    if (safe === undefined) return '—';
    if (typeof safe === 'string') return safe;
    try { return JSON.stringify(safe); } catch (_) {
        // reason: a malformed imported value should still be visible as a
        // bounded scalar instead of breaking the changed-settings view.
        return String(safe);
    }
}

// The on-screen form of a diff value. Rows read "Current: true" and
// "Default:" with nothing after it; toggles now read on/off and an empty
// string says so. The copied JSON keeps the raw values.
function describeSchemaDiffValue(value, key) {
    if (value === true) return t('switchLabelOn', 'on');
    if (value === false) return t('switchLabelOff', 'off');
    const text = formatSchemaDiffValue(value, key);
    return text === '' || text === '""' || text === '[]'
        ? t('schemaOverviewValueEmpty', 'Empty')
        : text;
}

function sanitizeSchemaDiff(changes) {
    return changes.map((change) => ({
        key: change.key,
        category: change.category,
        current: redactBugReportSettings({ [change.key]: change.currentValue })[change.key],
        default: redactBugReportSettings({ [change.key]: change.defaultValue })[change.key]
    }));
}

// Copies text, falling back to the hidden-textarea route when the popup's
// clipboard permission is denied. Four surfaces need this and each had grown
// its own copy of the same twenty lines, differing only in which status
// string it showed on the way out. Returns whether the text landed; the
// caller owns the message.
async function copyTextToClipboard(text) {
    try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(text);
        return true;
    } catch (_) {
        // reason: popup clipboard permission varies by browser and profile
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'absolute';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {
        // reason: execCommand throws in tightly-locked-down contexts
        copied = false;
    }
    textarea.remove();
    return copied;
}

// A compact browser label from the user agent.
//
// The full UA string is a fingerprinting surface and most of it is noise a
// reader skips anyway. This keeps the engine and its major version — the two
// things that decide whether a report is reproducible — and drops the rest.
function describeBrowserForReport(userAgent = (typeof navigator !== 'undefined' && navigator.userAgent) || '') {
    const ua = String(userAgent);
    // Order matters: Edge and Brave both carry "Chrome/", so the specific
    // engines have to be tried before the one they impersonate.
    for (const [label, pattern] of [
        ['Firefox', /Firefox\/(\d+)/],
        ['Edge', /Edg\/(\d+)/],
        ['Opera', /OPR\/(\d+)/],
        ['Chrome', /Chrome\/(\d+)/],
        ['Safari', /Version\/(\d+).*Safari/]
    ]) {
        const match = pattern.exec(ua);
        if (match) return `${label} ${match[1]}`;
    }
    return 'unknown browser';
}

// The privacy-safe sibling of the diagnostic bundle.
//
// The maintainer's blind spot is which of 291 features anyone actually turns
// on, and the project takes no telemetry, so the only honest answer is a
// report the user chooses to produce and chooses where to paste. That only
// works if it is safe to paste in public, which means IDs and nothing else:
// not one setting VALUE reaches this string, so a filter-list URL, a channel
// name, a note, a bookmark, or a provider key cannot ride along even when the
// user has all of them populated.
function buildEnabledFeatureReport(options = {}) {
    const {
        scope = window.__YTKIT_SETTINGS_SCHEMA__,
        settings = popupState.settings || {},
        version = '',
        profile = '',
        userAgent = undefined
    } = options;

    const changes = scope && Array.isArray(scope.SETTINGS_SCHEMA)
        ? getVisibleSchemaChanges(scope, settings, profile || 'store-safe')
        : [];
    // getChangedSettings already drops internal (`_`-prefixed) keys, so what
    // is left is the user-facing surface and nothing else.
    const keys = changes.map((change) => change.key).sort();

    const lines = [
        `Astra Deck ${version}`,
        describeBrowserForReport(userAgent),
        `Profile: ${profile || 'store-safe'}`,
        '',
        t('featureReportChangedTpl', 'Settings changed from their defaults ({count}):')
            .replace('{count}', String(keys.length))
    ];
    if (keys.length) {
        for (const key of keys) lines.push(`  ${key}`);
    } else {
        lines.push('  ' + t('featureReportNoneChanged', 'none'));
    }
    lines.push('');
    lines.push(t('featureReportPrivacyNote',
        'Names only, no values. Nothing was sent anywhere. This is on your clipboard '
        + 'and you decide whether to paste it.'));
    return lines.join('\n');
}

async function copyEnabledFeatureReport() {
    if (!featureReportCopy) return;
    const settings = popupState.settings || {};
    const policy = ensurePolicyProfile();
    featureReportCopy.disabled = true;
    try {
        const report = buildEnabledFeatureReport({
            settings,
            version: manifestVersion,
            profile: policy ? policy.resolveEffectiveProfile(settings) : 'store-safe'
        });
        const copied = await copyTextToClipboard(report);
        showStatus(copied
            ? t('featureReportCopyDone', 'Feature list copied. Nothing was sent anywhere.')
            : t('featureReportCopyFail', 'Could not copy the feature list.'),
        copied ? 'ok' : 'error', copied ? 3200 : 3600);
    } finally {
        featureReportCopy.disabled = false;
    }
}

// ── Feature bisect ──
//
// "When something breaks for you but not for me, your report is the only
// signal I get." With 291 features a reporter cannot say which one, and this
// moves that work to the only person who can reproduce it: about ten reloads
// of a binary search over their own enabled set.
//
// The state machine lives in core/feature-bisect.js and is pure. Everything
// here is the parts it deliberately does not own: persisting the session,
// applying a step to real settings, and putting the snapshot back.
const BISECT_SESSION_KEY = 'ytkit-feature-bisect';

let _bisectFinishedSession = null;

function bisectCore() {
    return (typeof window !== 'undefined' && window.YTKitCore) || {};
}

// Booleans that are modes, not features. Switching one of these does not turn
// a behaviour off — it re-derives OTHER settings. The profile pair is the
// example that bit: the settings controller keeps exactly one of them true, so
// a step that switched safeStoreProfile off flipped githubFullProfile on, and
// the run both searched a differently-configured extension and left the user
// on the other profile afterwards.
const BISECT_EXCLUDED_KEYS = new Set(['safeStoreProfile', 'githubFullProfile']);

// Boolean feature settings that are currently on. A colour or a speed is a
// value, not a feature, and cannot be "the one that broke it"; internal keys
// are not the user's choices at all.
function enabledFeatureIdsForBisect(settings = popupState.settings || {}) {
    const scope = window.__YTKIT_SETTINGS_SCHEMA__;
    if (!scope || !Array.isArray(scope.SETTINGS_SCHEMA)) return [];
    return scope.SETTINGS_SCHEMA
        .filter((entry) => !entry.internal
            && entry.type === 'boolean'
            && !BISECT_EXCLUDED_KEYS.has(entry.key)
            && settings[entry.key] === true)
        .map((entry) => entry.key);
}

// Drops keys the running schema no longer ships.
//
// A session can outlive an update by up to its 24-hour deadline, and the
// settings controller rejects a replacement containing a key it does not
// recognise. Without this, one renamed or retired feature made every restore
// path throw — forever, because each of them restores before clearing the
// session, so the failure repeated on every attempt with the user's features
// still switched off.
function sanitizeBisectSettings(settings) {
    const scope = window.__YTKIT_SETTINGS_SCHEMA__;
    if (!scope || !Array.isArray(scope.SETTINGS_SCHEMA) || !isPlainObject(settings)) {
        return { ...settings };
    }
    const known = new Set(scope.SETTINGS_SCHEMA.map((entry) => entry.key));
    const out = {};
    for (const [key, value] of Object.entries(settings)) {
        if (known.has(key) || key.startsWith('_')) out[key] = value;
    }
    return out;
}

async function readBisectSession() {
    try {
        const stored = await storageGet(BISECT_SESSION_KEY);
        const session = stored?.[BISECT_SESSION_KEY];
        return session && Array.isArray(session.snapshot) ? session : null;
    } catch (_) {
        // reason: an unreadable session is no session; never block the popup
        return null;
    }
}

// Persisting is NOT best-effort. Without a stored session the Yes/No and Stop
// buttons all read null and return, so a swallowed write failure left every
// feature switched off with no route back and a UI that looked like a run in
// progress. The caller has to know.
async function writeBisectSession(session) {
    if (session) await storageSet({ [BISECT_SESSION_KEY]: session });
    else await storageRemove([BISECT_SESSION_KEY]);
}

// Writes the settings a step needs. The base is the settings the run STARTED
// with, not the half-state the previous step left and not whatever
// popupState happens to hold, so no sequence of steps can drift the user's
// real configuration and no ordering of popup startup can lose a key.
async function applyBisectSettings(session, offIds) {
    const off = new Set(offIds);
    const next = sanitizeBisectSettings(session.settings);
    for (const id of session.snapshot) next[id] = !off.has(id);
    await replaceSettings(next);
}

// Restores the whole bag the run started with, key for key.
//
// It used to force the snapshot's feature IDs back to true on top of
// popupState.settings, which was wrong twice over. Anything the step had
// changed INDIRECTLY was not in the snapshot and stayed changed. And on the
// expiry path this runs before the popup has loaded settings at all, so
// popupState.settings was still {} and replacing with it dropped every key the
// snapshot did not name.
async function restoreBisectSnapshot(session) {
    if (!session || !isPlainObject(session.settings)) return;
    await replaceSettings(sanitizeBisectSettings(session.settings));
}

async function startFeatureBisectRun() {
    const core = bisectCore();
    if (typeof core.createFeatureBisect !== 'function') return;
    const enabled = enabledFeatureIdsForBisect();
    if (!enabled.length) {
        showStatus(t('bisectNothingEnabled',
            'No features are switched on, so there is nothing to search.'), 'info', 3200);
        return;
    }
    const session = {
        ...core.createFeatureBisect(enabled, Date.now()),
        // The entire settings bag as it stands right now. Restoring from this
        // is what makes "exactly" true: an indirect change a step causes, a
        // key no step ever names, and a popup that has not finished loading
        // are all covered by replacing the whole object.
        settings: sanitizeBisectSettings(popupState.settings || {})
    };
    // Persist BEFORE touching settings. A session that failed to save cannot
    // be answered or stopped, so applying a step first would strand every
    // feature switched off.
    try {
        await writeBisectSession(session);
    } catch (error) {
        showStatus(t('bisectStartFailed',
            'Could not start: this browser profile will not save the bisect session.'), 'error', 4200);
        return;
    }
    await applyBisectSettings(session, core.disabledForBisectStep(session));
    renderBisect(session);
    showStatus(t('bisectStarted', 'Reload YouTube, then answer below.'), 'ok', 3600);
}

// Restores and clears, in that order, and clears even when the restore throws.
//
// Order matters: clearing first would drop the only record of what to put
// back. But a restore that throws must not keep the session either, because
// every entry point restores before clearing and the same failure would
// repeat on every attempt with the features still off. So the session goes
// either way, and the user is told rather than left with a silent rejection.
async function endFeatureBisectRun(session) {
    let failure = null;
    try {
        await restoreBisectSnapshot(session);
    } catch (error) {
        failure = error;
    }
    try {
        await writeBisectSession(null);
    } catch (_) {
        // reason: an unwritable store is already the worse problem above
    }
    if (failure) {
        showStatus(t('bisectRestoreFailed',
            'Could not put your settings back. Open Settings and check them.'), 'error', 6000);
    }
    return !failure;
}

let _bisectBusy = false;

function setBisectControlsBusy(busy) {
    _bisectBusy = Boolean(busy);
    const ids = ['bisect-start', 'bisect-yes', 'bisect-no', 'bisect-abort'];
    const doc = globalThis.document;
    for (const id of ids) {
        const button = doc?.getElementById?.(id);
        if (!button) continue;
        button.disabled = _bisectBusy;
        if (_bisectBusy) button.setAttribute?.('aria-busy', 'true');
        else button.removeAttribute?.('aria-busy');
    }
}

async function answerFeatureBisectRun(stillHappens) {
    if (_bisectBusy) return;
    setBisectControlsBusy(true);
    try {
        const core = bisectCore();
        const session = await readBisectSession();
        if (!session || typeof core.answerFeatureBisect !== 'function') return;
        const next = core.answerFeatureBisect(session, stillHappens);

        if (core.isBisectFinished(next)) {
            // Put the user's world back before showing the answer. A finished run
            // that leaves features switched off is a worse outcome than not
            // running one at all.
            await endFeatureBisectRun(next);
            renderBisect(next);
            return;
        }
        // Same ordering as the start: a step that cannot be recorded must not be
        // applied, or the run becomes unanswerable with features off.
        try {
            await writeBisectSession(next);
        } catch (error) {
            await endFeatureBisectRun(session);
            renderBisect(null);
            showStatus(t('bisectStartFailed',
                'Could not start: this browser profile will not save the bisect session.'), 'error', 4200);
            return;
        }
        await applyBisectSettings(next, core.disabledForBisectStep(next));
        renderBisect(next);
    } finally {
        setBisectControlsBusy(false);
    }
}

async function abortFeatureBisectRun() {
    if (_bisectBusy) return;
    setBisectControlsBusy(true);
    try {
        const session = await readBisectSession();
        if (!session) return;
        const restored = await endFeatureBisectRun(session);
        renderBisect(null);
        if (restored) {
            showStatus(t('bisectAborted', 'Bisect stopped. Your features are back on.'), 'ok', 3000);
        }
    } finally {
        setBisectControlsBusy(false);
    }
}

// Called on every popup open. An abandoned run is the expected ending, not the
// exception: the problem being investigated is often "the page is unusable",
// which is exactly the state someone closes the tab on. The deadline is what
// gives their settings back, not the user remembering.
async function resumeOrExpireFeatureBisect() {
    const core = bisectCore();
    const session = await readBisectSession();
    if (!session) {
        renderBisect(null);
        return;
    }
    if (core.isBisectExpired?.(session, Date.now())) {
        const restored = await endFeatureBisectRun(session);
        renderBisect(null);
        if (restored) {
            showStatus(t('bisectExpired',
                'An unfinished bisect expired. Your features are back on.'), 'info', 4200);
        }
        return;
    }
    renderBisect(session);
}

async function copyFeatureBisectResult() {
    const core = bisectCore();
    const session = _bisectFinishedSession;
    if (!session || typeof core.formatBisectResult !== 'function') return;
    let pageType = 'unknown';
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        pageType = describeBisectPageType(tab?.url || '');
    } catch (_) {
        // reason: page type is context, not the answer; unknown is fine
    }
    const report = core.formatBisectResult(session, {
        version: manifestVersion,
        browser: describeBrowserForReport(),
        pageType,
        t,
        tCount
    });
    const copied = await copyTextToClipboard(report);
    showStatus(copied
        ? t('bisectCopyDone', 'Result copied. Nothing was sent anywhere.')
        : t('bisectCopyFail', 'Could not copy the result.'),
    copied ? 'ok' : 'error', copied ? 3200 : 3600);
}

// Which kind of YouTube page the problem was on. A path shape, never the URL
// itself: a bisect result is pasted in public like the feature report is, and
// a watch URL names what the user was watching.
function describeBisectPageType(url) {
    let parsed;
    try { parsed = new URL(String(url || '')); } catch (_) { return 'unknown'; }
    if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(parsed.hostname)) return 'not-youtube';
    const path = parsed.pathname;
    if (path === '/watch') return 'watch';
    if (path.startsWith('/shorts')) return 'shorts';
    if (path.startsWith('/results')) return 'search';
    if (path.startsWith('/feed/subscriptions')) return 'subscriptions';
    if (path.startsWith('/playlist')) return 'playlist';
    if (path.startsWith('/@') || path.startsWith('/channel') || path.startsWith('/c/')) return 'channel';
    if (path === '/' ) return 'home';
    return 'other';
}

function renderBisect(session) {
    if (!bisectPanel) return;
    const core = bisectCore();
    const finished = !!session && core.isBisectFinished?.(session) === true;
    const running = !!session && !finished;

    if (bisectStart) bisectStart.hidden = running;
    if (bisectStep) bisectStep.hidden = !running;
    if (bisectAbort) bisectAbort.hidden = !running;
    if (bisectResult) bisectResult.hidden = !finished;
    if (bisectCopy) bisectCopy.hidden = !finished;

    if (running && bisectPrompt) {
        bisectPrompt.textContent = t('bisectStepTpl',
            'Step {step} of about {total}. Reload YouTube, then answer: does the problem still happen?')
            .replace('{step}', String(session.step))
            .replace('{total}', String(core.bisectTotalSteps?.(session) || 0));
    }
    if (finished && bisectResult) {
        bisectResult.textContent = session.phase === core.BISECT_PHASES?.CULPRIT
            ? t('bisectCulpritTpl', 'It is {feature}.').replace('{feature}',
                () => window.__YTKIT_SETTINGS_SCHEMA__?.settingDisplayLabel?.(session.candidates[0], t) || session.candidates[0])
            : t('bisectNoCulprit',
                'No single feature is responsible. Something outside Astra Deck, or a combination of features, is causing it.');
        _bisectFinishedSession = session;
    }
    const culprit = finished && session.phase === core.BISECT_PHASES?.CULPRIT ? session.candidates[0] : null;
    document.getElementById('bisect-problem')?.replaceChildren(...(culprit
        ? [createProblemControls({ id: culprit, reasons: [], source: 'bisect', describedBy: 'bisect-result' })]
        : []));
    if (!session) _bisectFinishedSession = null;
}
