'use strict';

// extension/popup/diagnostics-health.js
// Popup diagnostics dashboards: Selector Health, External Service Health,
// Connectivity status, Feature Health, and Feature Performance.
// Loaded as a classic popup script before popup.js.

// best-effort persistence into the existing _errors ring so
// future factory runs (per ROADMAP) can promote N4 follow-ups when
// the field detects corruption events. We do NOT show or save corruption
// findings during the storage-read-failed path (no settings to write to).
// selector-health dashboard. Queries the active YouTube tab
// for the per-surface health snapshot + DiagnosticLog ctx counts, then
// renders a compact list of top-K problematic surfaces. Bounded payload
// (top 12 surfaces per the message handler in ytkit.js); we render up to
// 6 here to keep the popup compact. Hides the section gracefully when
// no YT tab is active OR the content script doesn't respond.
async function renderSelectorHealthDashboard() {
    if (!selectorHealthSection || !selectorHealthList) return;
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!tab || !tab.id || !isSupportedInlinePanelUrl(tab.url || '')) {
            selectorHealthSection.hidden = true;
            return;
        }
        const response = await browserApi.sendTabMessage(
            tab.id,
            { type: 'YTKIT_GET_SELECTOR_HEALTH' },
            { timeoutMs: 1500 }
        );
        if (!response || response.ok === false || !Array.isArray(response.surfaces)) {
            selectorHealthSection.hidden = true;
            return;
        }
        // Top 6 problematic surfaces (already sorted by trouble-score
        // in the content-script handler).
        const top = response.surfaces.slice(0, 6);
        selectorHealthList.textContent = '';
        if (top.length === 0) {
            const empty = document.createElement('li');
            empty.className = 'selector-health-empty';
            empty.textContent = t('selectorHealthEmpty', 'No surfaces sampled yet.');
            selectorHealthList.appendChild(empty);
        } else {
            for (const surface of top) {
                const li = document.createElement('li');
                const name = document.createElement('span');
                name.className = 'sh-name';
                name.textContent = surface.surface
                    + (surface.highChurn ? ' ⚡' : '')
                    + (surface.needsFreshCapture ? ' 📷' : '');
                const stats = document.createElement('span');
                stats.className = 'sh-stats';
                const fill = (n, template) => template.replace('{count}', String(n));
                appendSelectorMetric(stats, fill(surface.hits || 0, tCount(surface.hits || 0, 'selectorHealthHitsTpl', '{count} hit', '{count} hits')));
                if (surface.errors > 0) appendSelectorMetric(stats, fill(surface.errors, tCount(surface.errors, 'selectorHealthErrorsTpl', '{count} error', '{count} errors')), 'sh-errors');
                if (surface.misses > 0) appendSelectorMetric(stats, fill(surface.misses, tCount(surface.misses, 'selectorHealthMissesTpl', '{count} miss', '{count} misses')));
                if (surface.shapeDrifts > 0) appendSelectorMetric(stats, fill(surface.shapeDrifts, tCount(surface.shapeDrifts, 'selectorHealthDriftsTpl', '{count} drift', '{count} drifts')), 'sh-drifts');
                li.appendChild(name);
                li.appendChild(stats);
                selectorHealthList.appendChild(li);
            }
        }
        // Total surfaces line.
        if (selectorHealthTotal) {
            const totalLabel = t('selectorHealthTotalTpl', `${response.totalSurfaces} surfaces tracked`);
            selectorHealthTotal.textContent = totalLabel.replace('{count}', String(response.totalSurfaces));
        }
        if (selectorHealthAsset) {
            const asset = response.selectorAsset || {};
            const assetLabel = t('selectorHealthAssetTpl', 'Rules: {status} · {version} · {source}')
                .replace('{status}', String(asset.status || 'unknown'))
                .replace('{version}', String(asset.assetVersion || 'unknown'))
                .replace('{source}', () => String(asset.source || 'unknown'));
            const youtubeBuild = response.youtubeClientVersion
                ? t('selectorHealthYouTubeBuildTpl', 'YouTube {version}')
                    .replace('{version}', String(response.youtubeClientVersion))
                : '';
            // The raw asset error is a fetch/parse throw. Showing it here put
            // untranslated exception text in the popup; the localized cause
            // sentence names a next action instead, and the raw text goes to
            // the diagnostic channel.
            if (asset.lastError) logFailure('selector-asset', asset.lastError);
            // raw-error-copy: the raw text only decides whether a cause line is
            // shown at all; describeFailureCause supplies every rendered character.
            const assetCause = asset.lastError ? describeFailureCause(asset.lastError) : '';
            // The opt-in schedule, when it is on. "Checked" is the last
            // attempt and "updated" the last one that changed anything, and
            // they differ whenever the asset was already current.
            const schedule = response.selectorAutoRefresh || {};
            let scheduleLabel = '';
            if (schedule.enabled) {
                const checked = schedule.lastCheckedAt
                    ? t('selectorAutoRefreshCheckedTpl', 'auto-checked {age}')
                        .replace('{age}', formatFeatureHealthAge(schedule.lastCheckedAt, Date.now()))
                    : t('selectorAutoRefreshNeverChecked', 'auto-refresh on, no check yet');
                const updated = schedule.lastSuccessAt
                    ? t('selectorAutoRefreshUpdatedTpl', 'last update {age}')
                        .replace('{age}', formatFeatureHealthAge(schedule.lastSuccessAt, Date.now()))
                    : '';
                scheduleLabel = [checked, updated].filter(Boolean).join(', ');
            }
            selectorHealthAsset.textContent = [assetLabel, youtubeBuild, scheduleLabel, assetCause].filter(Boolean).join(' · ');
            selectorHealthAsset.dataset.state = response.criticalCanary?.status === 'degraded'
                ? 'rollback'
                : (asset.status || 'unknown');
        }
        // Per-ctx diagnostic chip strip.
        if (selectorHealthCtx) {
            selectorHealthCtx.textContent = '';
            const counts = response.ctxCounts && typeof response.ctxCounts === 'object' ? response.ctxCounts : {};
            const ordered = Object.entries(counts)
                .filter(([, v]) => Number(v) > 0)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);
            const degradedMutationRules = Array.isArray(response.mutationRules)
                ? response.mutationRules.filter(rule => rule?.circuitOpen).slice(0, 5)
                : [];
            if (ordered.length === 0 && degradedMutationRules.length === 0) {
                selectorHealthCtx.hidden = true;
            } else {
                selectorHealthCtx.hidden = false;
                for (const [ctx, count] of ordered) {
                    const chip = document.createElement('span');
                    chip.className = 'sh-ctx-chip';
                    chip.textContent = t('selectorHealthCtxCountTpl', '{ctx}: {count}')
                        .replace('{ctx}', ctx)
                        .replace('{count}', String(count));
                    selectorHealthCtx.appendChild(chip);
                }
                for (const rule of degradedMutationRules) {
                    const chip = document.createElement('span');
                    chip.className = 'sh-ctx-chip sh-errors';
                    chip.textContent = String(rule.featureId || 'unknown');
                    selectorHealthCtx.appendChild(chip);
                }
            }
        }
        selectorHealthSection.hidden = false;
    } catch (_) {
        // Best-effort surface — never break the popup on a snapshot failure.
        selectorHealthSection.hidden = true;
    }
}

let _selectorHealthRefreshInFlight = false;
async function refreshSelectorAssetFromPopup() {
    if (_selectorHealthRefreshInFlight || !selectorHealthRefreshBtn) return;
    _selectorHealthRefreshInFlight = true;
    selectorHealthRefreshBtn.disabled = true;
    if (selectorHealthAsset) selectorHealthAsset.textContent = t('selectorHealthRefreshPending', 'Refreshing selector rules…');
    const refreshFailedLabel = t('selectorHealthRefreshFailed', 'Selector rules were not refreshed.');
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!tab?.id || !isSupportedInlinePanelUrl(tab.url || '')) {
            if (selectorHealthAsset) selectorHealthAsset.textContent = t('selectorHealthCopyNeedYt', 'Open a YouTube tab to build the report.');
            return;
        }
        const response = await browserApi.sendTabMessage(
            tab.id,
            { type: 'YTKIT_REFRESH_SELECTOR_ASSET' },
            { timeoutMs: 15000 }
        );
        if (!response?.ok) {
            if (selectorHealthAsset) selectorHealthAsset.textContent = [refreshFailedLabel, describeFailureCause(response?.error)].filter(Boolean).join(' ');
            return;
        }
        await renderSelectorHealthDashboard();
    } catch (error) {
        logFailure('selector-health-refresh', error);
        if (selectorHealthAsset) selectorHealthAsset.textContent = [refreshFailedLabel, describeFailureCause(error)].filter(Boolean).join(' ');
    } finally {
        _selectorHealthRefreshInFlight = false;
        selectorHealthRefreshBtn.disabled = false;
    }
}


// v4.47.0: "Copy report" button on the selector-health dashboard.
// Fetches the full snapshot from the active YT tab, formats it via the
// bundled core/selector-health.js `formatSelectorCopyReport`, and copies
// to the clipboard. The button stays disabled while the round-trip is
// in flight so a rapid double-click can't post two reports. Status line
// announces the outcome through aria-live="polite" so screen readers
// hear success/failure.
// The copy-status lines are aria-live regions, and unlike showStatus they had
// no auto-clear: a "Copied." sat there for the popup's lifetime, so two
// dashboards could show stale results at once and the next update announced
// them alongside the new one. Pending states are exempt, since the work they
// describe can outlast the timer.
const COPY_STATUS_CLEAR_MS = 4000;
const _copyStatusTimers = new WeakMap();
function makeCopyStatusSetter(el) {
    return (msg, { pending = false } = {}) => {
        if (!el) return;
        const queued = _copyStatusTimers.get(el);
        if (queued) {
            clearTimeout(queued);
            _copyStatusTimers.delete(el);
        }
        el.textContent = msg;
        if (!msg || pending) return;
        _copyStatusTimers.set(el, setTimeout(() => {
            el.textContent = '';
            _copyStatusTimers.delete(el);
        }, COPY_STATUS_CLEAR_MS));
    };
}

let _selectorHealthCopyInFlight = false;
async function copySelectorHealthReport() {
    if (_selectorHealthCopyInFlight) return;
    if (!selectorHealthCopyBtn) return;
    const setStatus = makeCopyStatusSetter(selectorHealthCopyStatus);
    _selectorHealthCopyInFlight = true;
    selectorHealthCopyBtn.disabled = true;
    setStatus(t('selectorHealthCopyPending', 'Building report…'), { pending: true });
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!tab || !tab.id || !isSupportedInlinePanelUrl(tab.url || '')) {
            setStatus(t('selectorHealthCopyNeedYt', 'Open a YouTube tab to build the report.'));
            return;
        }
        // Same message shape as renderSelectorHealthDashboard — the
        // content-script handler returns `surfaces` (already sorted by
        // trouble-score, top 12) + `totalSurfaces` + `ctxCounts`. The
        // formatter only needs the surfaces array.
        const response = await browserApi.sendTabMessage(
            tab.id,
            { type: 'YTKIT_GET_SELECTOR_HEALTH' },
            { timeoutMs: 1500 }
        );
        if (!response || response.ok === false || !Array.isArray(response.surfaces)) {
            setStatus(t('selectorHealthCopyNoSnap', 'No snapshot available. The page may still be loading.'));
            return;
        }
        // Formatter is bundled via core/selector-health.js; defensive
        // fallback for the (impossible) case where the module didn't
        // attach to globalThis.YTKitCore.
        const core = globalThis.YTKitCore || {};
        const formatter = typeof core.formatSelectorCopyReport === 'function'
            ? core.formatSelectorCopyReport
            : null;
        let payload;
        if (formatter) {
            payload = formatter(response.surfaces, {
                exportedAt: new Date().toISOString(),
                productVersion: getVersion(),
                browserUA: (navigator && navigator.userAgent) || 'unknown',
                youtubeClientVersion: response.youtubeClientVersion,
                mutationRules: response.mutationRules,
                selectorAsset: response.selectorAsset,
                topN: 10
            });
            // Prepend the active tab URL + the per-ctx counts the formatter
            // doesn't otherwise include. The popup ctx-counts strip already
            // surfaces them, but a bug report should carry them inline.
            let safeTabUrl = 'unknown';
            try { const u = new URL(tab.url || ''); safeTabUrl = u.origin + u.pathname; } catch (_) { /* reason: unparseable URL */ }
            const tabLine = 'activeTab: ' + safeTabUrl;
            const ctxLines = [];
            const ctx = (response.ctxCounts && typeof response.ctxCounts === 'object') ? response.ctxCounts : {};
            const ordered = Object.entries(ctx).filter(([, v]) => Number(v) > 0).sort((a, b) => b[1] - a[1]);
            if (ordered.length) {
                ctxLines.push('');
                ctxLines.push('diagnostic ctx counts:');
                for (const [k, v] of ordered) ctxLines.push('  - ' + k + ': ' + v);
            }
            payload = tabLine + '\n' + payload + ctxLines.join('\n');
        } else {
            // Minimal fallback — emit the raw snapshot so the user still has
            // something to file. Should never trigger in production.
            let safeTabUrlFallback = 'unknown';
            try { const u = new URL(tab.url || ''); safeTabUrlFallback = u.origin + u.pathname; } catch (_) { /* reason: unparseable URL */ }
            payload = JSON.stringify({
                productVersion: getVersion(),
                exportedAt: new Date().toISOString(),
                activeTab: safeTabUrlFallback,
                surfaces: response.surfaces,
                ctxCounts: response.ctxCounts || {},
                youtubeClientVersion: response.youtubeClientVersion || null,
                criticalCanary: response.criticalCanary || null,
                selectorAsset: response.selectorAsset || null
            }, null, 2);
        }
        // navigator.clipboard works in popup contexts because the popup
        // counts as a user-activated focused surface. Catch the
        // permission-denied path explicitly so we can fall back to the
        // ancient textarea-execCommand approach without a console warning
        // bubbling out of the .catch.
        setStatus(await copyTextToClipboard(payload)
            ? t('selectorHealthCopyDone', 'Copied. Paste it into a GitHub issue.')
            : t('selectorHealthCopySaveFallback', 'Couldn’t copy to the clipboard. Try again, or use the Diagnostics Save button to download the report instead.'));
    } catch (_) {
        // reason: any unexpected failure must not break the popup
        setStatus(t('selectorHealthCopySaveFallback', 'Couldn’t copy to the clipboard. Try again, or use the Diagnostics Save button to download the report instead.'));
    } finally {
        _selectorHealthCopyInFlight = false;
        if (selectorHealthCopyBtn) selectorHealthCopyBtn.disabled = false;
    }
}


function formatExternalHealthAge(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return t('externalHealthAgeNever', 'never');
    const age = (key, fallback, count) => t(key, fallback).replace('{count}', () => String(count));
    const seconds = Math.max(0, Math.round((Date.now() - n) / 1000));
    if (seconds < 60) return age('featureHealthAgeSecondsTpl', '{count}s ago', seconds);
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return age('featureHealthAgeMinutesTpl', '{count}m ago', minutes);
    const hours = Math.round(minutes / 60);
    if (hours < 48) return age('featureHealthAgeHoursTpl', '{count}h ago', hours);
    return age('featureHealthAgeDaysTpl', '{count}d ago', Math.round(hours / 24));
}

function externalHealthTone(state) {
    if (state === 'ok') return 'ok';
    if (state === 'degraded') return 'degraded';
    if (state === 'rate-limited') return 'rate-limited';
    if (state === 'error') return 'error';
    return 'unknown';
}

function formatExternalHealthBudget(budget) {
    if (!budget || typeof budget !== 'object') return '';
    const used = Number.isFinite(Number(budget.used)) ? Number(budget.used) : null;
    const limit = Number.isFinite(Number(budget.limit)) ? Number(budget.limit) : null;
    if (used === null || limit === null) return '';
    const resetMs = Number(budget.resetMs);
    const line = Number.isFinite(resetMs) && resetMs > 0
        ? t('externalHealthBudgetResetTpl', 'budget {used}/{limit}, reset {seconds}s')
            .replace('{seconds}', String(Math.ceil(resetMs / 1000)))
        : t('externalHealthBudgetTpl', 'budget {used}/{limit}');
    return line.replace('{used}', String(used)).replace('{limit}', String(limit));
}

function formatExternalHealthDetail(service) {
    const parts = [];
    if (service.lastSuccessTs) parts.push(t('externalHealthSuccessTpl', 'success {age}')
        .replace('{age}', formatExternalHealthAge(service.lastSuccessTs)));
    if (service.lastSuccessSource) parts.push(t('externalHealthSourceTpl', 'source {source}')
        .replace('{source}', () => String(service.lastSuccessSource)));
    if (service.lastRefreshAgeMs !== null && service.lastRefreshAgeMs !== undefined) {
        parts.push(t('externalHealthRefreshTpl', 'refreshed {age}')
            .replace('{age}', formatExternalHealthAge(service.lastRefreshTs)));
    }
    if (service.availability && service.availability !== 'unknown') {
        parts.push(t('externalHealthAvailabilityTpl', 'availability {state}')
            .replace('{state}', String(service.availability)));
    }
    if (service.lastHost) parts.push(t('externalHealthHostTpl', 'host {host}')
        .replace('{host}', () => String(service.lastHost)));
    if (service.lastErrorClass) parts.push(t('externalHealthLastErrorTpl', 'last error {error}')
        .replace('{error}', () => String(service.lastErrorClass)));
    if (service.cacheState && service.cacheState !== 'unknown') {
        parts.push(t('externalHealthCacheTpl', 'cache {state}').replace('{state}', () => String(service.cacheState)));
    }
    if (service.fallbackState) parts.push(t('externalHealthFallbackTpl', 'fallback {state}')
        .replace('{state}', () => String(service.fallbackState)));
    const budget = formatExternalHealthBudget(service.requestBudget);
    if (budget) parts.push(budget);
    if (service.lastErrorMessage) parts.push(String(service.lastErrorMessage).slice(0, 90));
    return parts.join(' | ') || t('externalHealthDetailEmpty', 'No requests observed in this tab yet.');
}

async function requestExternalApiHealthSnapshot(timeoutMs = 1500) {
    const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
    if (!tab || !tab.id || !isSupportedInlinePanelUrl(tab.url || '')) return null;
    const response = await browserApi.sendTabMessage(
        tab.id,
        { type: 'YTKIT_GET_EXTERNAL_API_HEALTH' },
        { timeoutMs }
    );
    if (!response || response.ok === false || !Array.isArray(response.services)) return null;
    return { tab, services: response.services, totalServices: response.totalServices || response.services.length };
}

function renderExternalHealthRows(services) {
    if (!externalHealthList) return;
    externalHealthList.textContent = '';
    if (!services.length) {
        const empty = document.createElement('li');
        empty.className = 'external-health-empty';
        empty.textContent = t('externalHealthEmpty', 'No external API services tracked yet.');
        externalHealthList.appendChild(empty);
        return;
    }
    for (const service of services) {
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'external-health-name';
        name.textContent = service.label || service.id;
        const state = document.createElement('span');
        state.className = 'external-health-state';
        const tone = externalHealthTone(service.state);
        state.dataset.tone = tone;
        state.textContent = service.state || 'unknown';
        const detail = document.createElement('span');
        detail.className = 'external-health-detail';
        detail.textContent = formatExternalHealthDetail(service);
        li.title = [service.privacy, service.localFallback].filter(Boolean).join(' · ');
        li.appendChild(name);
        li.appendChild(state);
        li.appendChild(detail);
        externalHealthList.appendChild(li);
    }
}

// Connectivity.
//
// Nothing in the extension observed it before v4.88.3: `navigator.onLine` was
// read in exactly one place (core/failure-copy.js, to pick a cause sentence
// after a request had already failed) and no file anywhere registered an
// `online` or `offline` listener. So every network-backed surface showed a
// generic failure with no cause, and nothing re-checked when the connection
// came back — the user had to reopen the popup to find out.
function isDeviceOffline() {
    try {
        return typeof navigator !== 'undefined' && navigator.onLine === false;
    } catch (_) {
        // reason: navigator is absent in the test harness
        return false;
    }
}

function offlineNoticeText() {
    return t('failureCauseOffline', 'Your device looks offline. Reconnect, then try again.');
}

// Renders (or clears) the connectivity notice on a health section. The notice
// element is created on demand so the markup carries no dead node.
function setConnectivityNotice(section, offline) {
    if (!section) return null;
    let notice = section.querySelector('.connectivity-notice');
    if (!offline) {
        notice?.remove();
        section.removeAttribute('data-offline');
        return null;
    }
    if (!notice) {
        notice = document.createElement('p');
        notice.className = 'connectivity-notice';
        notice.setAttribute('role', 'status');
        notice.setAttribute('aria-live', 'polite');
        section.insertBefore(notice, section.firstChild);
    }
    notice.textContent = offlineNoticeText();
    section.dataset.offline = 'true';
    return notice;
}

function renderConnectivityState() {
    const offline = isDeviceOffline();

    // The banner is the surface a user actually sees. Both health sections
    // ship `hidden`, and #external-health is unhidden only after a live
    // content script answers — which a dropped connection is what prevents —
    // so a notice drawn only into them was invisible in exactly the case it
    // exists for.
    const banner = $('#connectivity-banner');
    const detail = $('#connectivity-banner-detail');
    if (banner) banner.hidden = !offline;
    if (detail) detail.textContent = offline ? offlineNoticeText() : '';

    // Resolved here rather than closed over: the feature-health binding is
    // declared further down this file, and a call during module evaluation
    // would hit its temporal dead zone. These mark the sections for styling
    // and for anyone who has them open; the banner carries the message.
    setConnectivityNotice($('#external-health'), offline);
    setConnectivityNotice($('#feature-health'), offline);
    return offline;
}

// Re-check provider health the moment the connection returns, so a user who
// reconnects with the popup open sees live state instead of a stale outage.
function installConnectivityWatch() {
    if (typeof globalThis.addEventListener !== 'function') return () => {};
    const onOffline = () => { renderConnectivityState(); };
    const onOnline = () => {
        renderConnectivityState();
        void renderExternalApiHealthDashboard();
    };
    globalThis.addEventListener('offline', onOffline);
    globalThis.addEventListener('online', onOnline);
    renderConnectivityState();
    return () => {
        globalThis.removeEventListener('offline', onOffline);
        globalThis.removeEventListener('online', onOnline);
    };
}

async function renderExternalApiHealthDashboard() {
    if (!externalHealthSection || !externalHealthList) return;
    try {
        const snapshot = await requestExternalApiHealthSnapshot();
        if (!snapshot) {
            externalHealthSection.hidden = true;
            return;
        }
        renderExternalHealthRows(snapshot.services);
        renderConnectivityState();
        if (externalHealthTotal) {
            externalHealthTotal.textContent = t('externalHealthTotalTpl', '{count} services')
                .replace('{count}', String(snapshot.totalServices));
        }
        externalHealthSection.hidden = false;
    } catch (_) {
        externalHealthSection.hidden = true;
    }
}

function formatExternalApiHealthReport(services, meta = {}) {
    const lines = [
        'Astra Deck external API health report',
        `exportedAt: ${meta.exportedAt || new Date().toISOString()}`,
        `extensionVersion: ${meta.extensionVersion || getVersion()}`,
        `activeTab: ${meta.activeTab || 'unknown'}`,
        ''
    ];
    for (const service of services || []) {
        lines.push(`${service.label || service.id}: ${service.state || 'unknown'}`);
        lines.push(`  origin: ${service.origin || 'unknown'}`);
        lines.push(`  host: ${service.lastHost || 'unknown'}`);
        lines.push(`  lastSuccess: ${formatExternalHealthAge(service.lastSuccessTs)}`);
        lines.push(`  source: ${service.lastSuccessSource || 'unknown'}`);
        lines.push(`  refreshAgeMs: ${service.lastRefreshAgeMs ?? 'unknown'}`);
        lines.push(`  availability: ${service.availability || 'unknown'}`);
        lines.push(`  privacy: ${service.privacy || 'unknown'}`);
        lines.push(`  localFallback: ${service.localFallback || 'unknown'}`);
        lines.push(`  lastError: ${service.lastErrorClass || 'none'}`);
        if (service.lastErrorMessage) lines.push(`  message: ${service.lastErrorMessage}`);
        lines.push(`  cache: ${service.cacheState || 'unknown'}`);
        lines.push(`  fallback: ${service.fallbackState || 'none'}`);
        const budget = formatExternalHealthBudget(service.requestBudget);
        if (budget) lines.push(`  ${budget}`);
    }
    return lines.join('\n');
}

let _externalHealthCopyInFlight = false;
async function copyExternalApiHealthReport() {
    if (_externalHealthCopyInFlight || !externalHealthCopyBtn) return;
    const setStatus = makeCopyStatusSetter(externalHealthCopyStatus);
    _externalHealthCopyInFlight = true;
    externalHealthCopyBtn.disabled = true;
    setStatus(t('externalHealthCopyPending', 'Building report…'), { pending: true });
    try {
        const snapshot = await requestExternalApiHealthSnapshot();
        if (!snapshot) {
            setStatus(t('externalHealthCopyNeedYt', 'Open a YouTube tab to build the report.'));
            return;
        }
        let safeTabUrl = 'unknown';
        try { const u = new URL(snapshot.tab.url || ''); safeTabUrl = u.origin + u.pathname; } catch (_) { /* reason: unparseable URL */ }
        const payload = formatExternalApiHealthReport(snapshot.services, {
            exportedAt: new Date().toISOString(),
            extensionVersion: getVersion(),
            activeTab: safeTabUrl
        });
        setStatus(await copyTextToClipboard(payload)
            ? t('externalHealthCopyDone', 'Copied. Paste it into a GitHub issue.')
            : t('externalHealthCopyFail', 'Could not copy.'));
    } catch (_) {
        setStatus(t('externalHealthCopyFail', 'Could not copy.'));
    } finally {
        _externalHealthCopyInFlight = false;
        if (externalHealthCopyBtn) externalHealthCopyBtn.disabled = false;
    }
}


// v4.68.0 — feature health. One round-trip to the active tab for the
// joined per-feature report (built content-script side in
// buildFeatureHealthPayload, because that world owns all four inputs),
// rendered worst-first. Unlike the diagnostics dashboards below this
// panel is not gated on a debug setting: the whole point is that a user
// who thinks "something broke" gets an answer without knowing which
// toggle exposes the telemetry.

// How many rows the list renders. Healthy features are summarised by the
// count in the header; enumerating all of them would bury the problems
// and make the popup scroll for pages.
const FEATURE_HEALTH_MAX_ROWS = 25;

function formatFeatureHealthAge(at, now) {
    if (!Number.isFinite(at) || at <= 0) return '';
    const ms = Math.max(0, now - at);
    if (ms < 60000) return t('featureHealthAgeSecondsTpl', '{count}s ago').replace('{count}', String(Math.max(1, Math.round(ms / 1000))));
    if (ms < 3600000) return t('featureHealthAgeMinutesTpl', '{count}m ago').replace('{count}', String(Math.round(ms / 60000)));
    if (ms < 86400000) return t('featureHealthAgeHoursTpl', '{count}h ago').replace('{count}', String(Math.round(ms / 3600000)));
    return t('featureHealthAgeDaysTpl', '{count}d ago').replace('{count}', String(Math.round(ms / 86400000)));
}

function featureHealthStatusLabel(status, lifecycleStatus, knownIssue) {
    if (knownIssue) return t('featureHealthStatusPaused', 'Paused');
    if (status === 'failed') return t('featureHealthStatusFailed', 'Failed');
    if (status === 'degraded') return t('featureHealthStatusDegraded', 'Degraded');
    // An async init that hasn't settled yet is on its way, not missing.
    if (status === 'idle' && lifecycleStatus === 'starting') return t('featureHealthStatusStarting', 'Starting');
    if (status === 'idle') return t('featureHealthStatusIdle', 'Not active here');
    return t('featureHealthStatusHealthy', 'Working');
}

function renderFeatureHealthRows(report) {
    const now = Date.now();
    featureHealthList.textContent = '';
    const rows = Array.isArray(report.features) ? report.features : [];
    // Rows arrive worst-first from the builder, so a plain slice shows
    // every problem before any healthy row. A completely healthy install
    // still lists real feature names rather than a bare "all good" claim
    // the user has no way to check.
    const shown = rows.slice(0, FEATURE_HEALTH_MAX_ROWS);
    if (shown.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'feature-health-empty';
        empty.textContent = t('featureHealthEmpty', 'No enabled features sampled yet.');
        featureHealthList.appendChild(empty);
        return;
    }
    for (const row of shown) {
        const li = document.createElement('li');
        li.className = 'feature-health-row';
        li.dataset.status = row.status;

        const name = document.createElement('span');
        name.className = 'fh-name';
        name.id = `fh-name-${row.id}`;
        name.textContent = row.name;

        const badge = document.createElement('span');
        badge.className = 'fh-status';
        badge.dataset.status = row.status;
        badge.textContent = featureHealthStatusLabel(row.status, row.lifecycleStatus, row.knownIssue);

        li.appendChild(name);
        li.appendChild(badge);

        const reason = Array.isArray(row.reasons) ? row.reasons[0] : null;
        // A paused row explains itself in its controls below.
        if (reason && !row.knownIssue) {
            const detail = document.createElement('span');
            detail.className = 'fh-reason';
            const age = formatFeatureHealthAge(reason.at, now);
            const canaryVersion = reason.youtubeClientVersion
                || t('selectorCanaryBuildUnknown', 'current build');
            const antiAdblockState = reason.playbackState === 'advancing'
                ? t('antiAdblockPlaybackAdvancing', 'advancing')
                : reason.playbackState === 'stalled'
                    ? t('antiAdblockPlaybackStalled', 'stalled')
                    : reason.playbackState === 'blocked'
                        ? t('antiAdblockPlaybackBlocked', 'blocked')
                        : t('antiAdblockPlaybackUnknown', 'unknown');
            const what = reason.kind === 'selector'
                ? t('featureHealthReasonSelectorTpl', 'Page element “{surface}” no longer found')
                    .replace('{surface}', () => reason.surface || reason.detail || '')
                : reason.kind === 'selector-fallback'
                    ? t('featureHealthReasonSelectorFallbackTpl',
                        'Page element “{surface}” only matched a backup rule')
                        .replace('{surface}', () => reason.surface || reason.detail || '')
                : reason.kind === 'selector-canary'
                    ? t('featureHealthReasonCanaryTpl', 'YouTube {version} changed {surface}')
                        .replace('{version}', canaryVersion)
                        .replace('{surface}', () => reason.surface || reason.detail || '')
                : reason.kind === 'anti-adblock'
                    ? t('featureHealthReasonAntiAdblockTpl', 'YouTube warning via {selector}; playback {state}')
                        .replace('{selector}', () => reason.selector || '')
                        .replace('{state}', antiAdblockState)
                : reason.kind === 'api'
                    ? t('featureHealthReasonApiTpl', '{service}: {detail}')
                        .replace('{service}', reason.service || '')
                        .replace('{detail}', reason.detail || '')
                    : reason.detail || '';
            detail.textContent = age ? `${what} · ${age}` : what;
            li.appendChild(detail);
        }
        if (row.status === 'failed' || row.status === 'degraded') {
            li.appendChild(createProblemControls({
                id: row.id, reasons: row.reasons, source: 'health', describedBy: name.id
            }));
        }
        featureHealthList.appendChild(li);
    }
    if (rows.length > shown.length) {
        const more = document.createElement('li');
        more.className = 'feature-health-more';
        // Neutral wording: with more than FEATURE_HEALTH_MAX_ROWS problems
        // the overflow is not all healthy rows, and claiming it would be a lie
        // in exactly the situation the panel exists for.
        more.textContent = t('featureHealthMoreTpl', '+{count} more')
            .replace('{count}', String(rows.length - shown.length));
        featureHealthList.appendChild(more);
    }
}

async function renderFeatureHealthPanel() {
    if (!featureHealthSection || !featureHealthList) return;
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!tab || !tab.id || !isSupportedInlinePanelUrl(tab.url || '')) {
            featureHealthSection.hidden = true;
            return;
        }
        const response = await browserApi.sendTabMessage(
            tab.id,
            { type: 'YTKIT_GET_FEATURE_HEALTH' },
            { timeoutMs: 1500 }
        );
        if (!response || response.ok === false || !response.report) {
            featureHealthSection.hidden = true;
            return;
        }
        const report = response.report;
        if (featureHealthLine) {
            // Same formatter the report itself ships with, so the collapsed
            // header can never disagree with the expanded list.
            const format = window.YTKitCore?.formatFeatureHealthLine;
            featureHealthLine.textContent = typeof format === 'function'
                ? format(report, t)
                : String(report.counts?.healthy || 0);
            featureHealthLine.dataset.status = report.worstStatus || 'healthy';
        }
        noteFeatureHealthReport(report);
        renderFeatureHealthRows(report);
        featureHealthSection.hidden = false;
        // Open on arrival when something is wrong. A healthy install keeps
        // it collapsed so the popup stays compact.
        const worst = report.worstStatus;
        if (worst === 'failed' || worst === 'degraded') featureHealthSection.open = true;
    } catch (_) {
        // reason: feature health is a diagnostic read; a non-responsive tab hides the panel
        featureHealthSection.hidden = true;
    }
}

// Feature performance dashboard. Queries the active YouTube tab for
// per-feature init timing via YTKIT_GET_FEATURE_PERF, then renders the
// slowest features with a visual bar. Threshold: features > 50ms are
// flagged. The section is hidden when no YT tab is active or the
// content script doesn't respond.

async function renderFeaturePerfDashboard() {
    if (!featurePerfSection || !featurePerfList) return;
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!tab || !tab.id || !isSupportedInlinePanelUrl(tab.url || '')) {
            featurePerfSection.hidden = true;
            return;
        }
        const response = await browserApi.sendTabMessage(
            tab.id,
            { type: 'YTKIT_GET_FEATURE_PERF' },
            { timeoutMs: 1500 }
        );
        if (!response || response.ok === false || !Array.isArray(response.features)) {
            featurePerfSection.hidden = true;
            return;
        }
        const top = response.features.slice(0, 10);
        featurePerfList.textContent = '';
        if (top.length === 0) {
            const empty = document.createElement('li');
            empty.className = 'feature-perf-empty';
            empty.textContent = t('featurePerfEmpty', 'No features initialized yet.');
            featurePerfList.appendChild(empty);
        } else {
            const maxMs = top[0].initMs || 1;
            for (const feat of top) {
                const li = document.createElement('li');
                li.className = 'feature-perf-row';
                if (feat.initMs > 50) li.classList.add('feature-perf-slow');
                const name = document.createElement('span');
                name.className = 'fp-name';
                name.textContent = String(feat.name || feat.id);
                name.title = String(feat.id);
                const bar = document.createElement('span');
                bar.className = 'fp-bar';
                bar.style.width = Math.max(2, (feat.initMs / maxMs) * 100) + '%';
                const ms = document.createElement('span');
                ms.className = 'fp-ms';
                ms.textContent = feat.initMs + 'ms';
                li.appendChild(name);
                li.appendChild(bar);
                li.appendChild(ms);
                featurePerfList.appendChild(li);
            }
        }
        if (featurePerfTotal) {
            featurePerfTotal.textContent = t('featurePerfTotalTpl', '{count} features measured')
                .replace('{count}', String(response.totalFeatures));
        }
        featurePerfSection.hidden = false;
    } catch (_) {
        featurePerfSection.hidden = true;
    }
}
