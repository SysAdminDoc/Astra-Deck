'use strict';

// extension/popup/problem-report.js
// "Check for a fix" and "Report this", under a broken feature and under the one
// the bisect blames. The check asks the open YouTube tab for both signed lists.
// The report is shown in full before its GitHub link appears, because the link
// carries it: opening the form is what hands it over, and Astra sends nothing.

const FIX_CHECK_FRESH_MS = 60 * 60 * 1000;
const problemControls = new Set();
let knownIssues = {};
let reportNames = null;
let fixChecked = false;
// The controls waiting on the check that's running, if one is.
const fixCheckWaiting = new Set();

// A check made in the last hour still counts, so reloading YouTube to try the
// new rules leads straight to the report.
function noteFeatureHealthReport(report) {
    if (report) {
        knownIssues = Object.fromEntries(report.features
            .filter((row) => Number.isInteger(row.knownIssue))
            .map((row) => [row.id, row.knownIssue]));
        reportNames = report.names;
    }
    const age = Date.now() - Number(report?.rulesCheckedAt || 0);
    if (age >= 0 && age < FIX_CHECK_FRESH_MS) fixChecked = true;
    problemControls.forEach(updateProblemControl);
}

// problem: { id, reasons, source: 'health' | 'bisect', describedBy }
function createProblemControls(problem) {
    const root = document.createElement('div');
    root.className = 'problem-controls';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'schema-overview-tool';
    button.setAttribute('aria-describedby', problem.describedBy);
    const note = document.createElement('p');
    note.className = 'problem-note';
    note.setAttribute('aria-live', 'polite');
    const report = document.createElement('div');
    report.className = 'problem-report';
    report.hidden = true;
    root.append(button, note, report);

    const control = { problem, root, button, note, report };
    for (const old of problemControls) if (!old.root.isConnected) problemControls.delete(old);
    problemControls.add(control);
    button.addEventListener('click', () => {
        const run = fixChecked ? toggleProblemReport(control) : checkForFixFrom(control);
        run.catch((error) => logFailure('problem-report', error));
    });
    updateProblemControl(control);
    return root;
}

function updateProblemControl({ problem, button, note, report }) {
    if (button.hidden) return;
    const issue = knownIssues[problem.id];
    if (issue) {
        const link = document.createElement('a');
        link.className = 'problem-link';
        link.href = `https://github.com/SysAdminDoc/Astra-Deck/issues/${issue}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = t('settingsFeatureKnownBrokenIssueTpl', 'Issue #{issue}').replace('{issue}', String(issue));
        const hadFocus = document.activeElement === button;
        note.textContent = `${t('settingsFeatureKnownBroken',
            'Paused: a YouTube change broke this feature in this version of Astra Deck. '
            + 'Your setting is untouched and it starts working again when a fix ships.')} `;
        note.appendChild(link);
        button.hidden = true;
        report.hidden = true;
        if (hadFocus) link.focus();
        return;
    }
    button.textContent = fixChecked ? t('problemReport', 'Report this') : t('problemCheck', 'Check for a fix');
    if (fixChecked) button.setAttribute('aria-expanded', String(!report.hidden));
}

async function checkForFixFrom(control) {
    const running = fixCheckWaiting.size > 0;
    fixCheckWaiting.add(control);
    control.button.setAttribute('aria-busy', 'true');
    control.note.textContent = t('problemChecking', 'Checking…');
    if (running) return;
    const failed = (cause) => [
        t('problemCheckFailed', 'Couldn\'t check for a fix.'), describeFailureCause(cause)
    ].filter(Boolean).join(' ');
    let outcome;
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (!isSupportedInlinePanelUrl(tab?.url || '')) {
            outcome = t('problemCheckNeedsTab', 'Open a YouTube tab first, then check from there.');
            return;
        }
        const response = await browserApi.sendTabMessage(tab.id, { type: 'YTKIT_CHECK_FOR_FIX' }, { timeoutMs: 20000 });
        // Failed or not, the check has been made. What's left is the report.
        fixChecked = true;
        noteFeatureHealthReport(response?.report);
        outcome = !response?.ok
            ? failed(response?.error)
            : response.updated
                ? t('problemCheckUpdated', 'Astra has newer rules now. Reload YouTube to use them, and report this if it\'s still broken.')
                : t('problemCheckCurrent', 'No fix yet. A report helps get one made.');
    } catch (error) {
        logFailure('problem-check', error);
        outcome = failed(error);
    } finally {
        for (const waiting of fixCheckWaiting) {
            waiting.button.removeAttribute('aria-busy');
            if (!knownIssues[waiting.problem.id]) waiting.note.textContent = outcome;
        }
        fixCheckWaiting.clear();
    }
}

async function toggleProblemReport(control) {
    const { problem, button, report } = control;
    if (report.hidden) await fillProblemReport(problem, report);
    report.hidden = !report.hidden;
    button.setAttribute('aria-expanded', String(!report.hidden));
}

async function fillProblemReport(problem, host) {
    const core = window.YTKitCore;
    const schema = window.__YTKIT_SETTINGS_SCHEMA__;
    let url = '';
    let english = null;
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        url = tab?.url || '';
        english = await window.YTKitBrowser?.readLocaleMessages?.('en');
    } catch (error) {
        // The report still says which feature, version and browser.
        logFailure('problem-report', error);
    }
    const lines = core.buildProblemReport({
        ...problem,
        names: reportNames,
        name: schema?.settingDisplayLabel?.(problem.id, (key, fallback) => english?.[key] || fallback),
        pageType: describeBisectPageType(url),
        version: manifestVersion,
        browser: describeBrowserForReport()
    });
    const labels = {
        feature: t('problemFieldFeature', 'Feature'),
        noticed: t('problemFieldNoticed', 'What Astra noticed'),
        page: t('problemFieldPage', 'YouTube page'),
        version: t('problemFieldVersion', 'Astra Deck version'),
        browser: t('problemFieldBrowser', 'Browser')
    };
    const intro = document.createElement('p');
    intro.textContent = t('problemReportIntro',
        'GitHub\'s form opens with this filled in, in English. Astra sends nothing itself, and you can change any of it before you post. You\'ll need a GitHub account.');
    const list = document.createElement('dl');
    for (const [field, value] of lines) {
        const term = document.createElement('dt');
        term.textContent = labels[field];
        const text = document.createElement('dd');
        text.lang = 'en';
        text.dir = 'ltr';
        text.textContent = value;
        list.append(term, text);
    }
    const link = document.createElement('a');
    link.className = 'schema-overview-tool';
    link.href = core.problemReportUrl(lines);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = t('problemReportOpen', 'Open the form on GitHub');
    host.replaceChildren(intro, list, link);
}
