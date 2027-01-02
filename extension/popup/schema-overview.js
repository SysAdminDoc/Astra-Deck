'use strict';

// extension/popup/schema-overview.js
// Popup Schema Overview, Changed-Settings Diff, and per-key control builder.
// Loaded as a classic popup script before popup.js.

// Schema category ids ("watch-player") read through the spCategory_* keys
// the side panel uses, so both surfaces name a bucket the same way. The
// title-cased id is only the fallback for an id with no key.
function localizeSchemaCategory(category) {
    const id = String(category || 'general');
    const fallback = id.split('-').map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part)).join(' ');
    return t(`spCategory_${id.replace(/-/g, '_')}`, fallback);
}

function formatSchemaDiffReport(changes) {
    return JSON.stringify({
        astraDeckSettingsDiff: true,
        exportedAt: new Date().toISOString(),
        changed: sanitizeSchemaDiff(changes)
    }, null, 2);
}

function renderSchemaDiff(changes) {
    if (schemaOverviewDiffCount) {
        schemaOverviewDiffCount.textContent = t('schemaOverviewChangedCountTpl', '{count} changed')
            .replace('{count}', String(changes.length));
    }
    if (schemaOverviewDiffToggle) {
        schemaOverviewDiffToggle.setAttribute('aria-pressed', String(schemaOverviewState.showChangedOnly));
        schemaOverviewDiffToggle.textContent = schemaOverviewState.showChangedOnly
            ? t('schemaOverviewAllView', 'Show all settings')
            : t('schemaOverviewChangedView', 'Changed from defaults');
    }
    if (schemaOverviewDiff) schemaOverviewDiff.hidden = !schemaOverviewState.showChangedOnly;
    if (schemaOverviewList) schemaOverviewList.hidden = schemaOverviewState.showChangedOnly;
    if (!schemaOverviewDiffList) return;
    schemaOverviewDiffList.textContent = '';
    if (schemaOverviewDiffEmpty) schemaOverviewDiffEmpty.hidden = changes.length > 0;
    for (const change of changes) {
        const li = document.createElement('li');
        li.className = 'schema-overview-diff-row';

        const head = document.createElement('div');
        head.className = 'schema-overview-diff-head';
        const label = document.createElement('strong');
        // Same name the all-settings list and the in-page panel give it.
        label.textContent = window.__YTKIT_SETTINGS_SCHEMA__?.settingDisplayLabel?.(change.key, t) || change.key;
        label.title = change.key;
        const category = document.createElement('span');
        category.textContent = localizeSchemaCategory(change.category);
        head.appendChild(label);
        head.appendChild(category);

        const values = document.createElement('div');
        values.className = 'schema-overview-diff-values';
        const current = document.createElement('span');
        current.className = 'schema-overview-diff-value';
        current.textContent = t('schemaOverviewDiffCurrent', 'Current') + ': '
            + describeSchemaDiffValue(change.currentValue, change.key);
        const defaultValue = document.createElement('span');
        defaultValue.className = 'schema-overview-diff-value schema-overview-diff-default';
        defaultValue.textContent = t('schemaOverviewDiffDefault', 'Default') + ': '
            + describeSchemaDiffValue(change.defaultValue, change.key);
        values.appendChild(current);
        values.appendChild(defaultValue);

        li.appendChild(head);
        li.appendChild(values);
        schemaOverviewDiffList.appendChild(li);
    }
}

async function copySchemaOverviewDiff() {
    if (!schemaOverviewDiffCopy) return;
    const scope = window.__YTKIT_SETTINGS_SCHEMA__;
    if (!scope || !Array.isArray(scope.SETTINGS_SCHEMA)) return;
    const settings = popupState.settings || {};
    const policy = ensurePolicyProfile();
    const effectiveProfile = policy
        ? policy.resolveEffectiveProfile(settings)
        : 'store-safe';
    const changes = getVisibleSchemaChanges(scope, settings, effectiveProfile);
    if (!changes.length) {
        showStatus(t('schemaOverviewCopyDiffEmpty', 'No settings differ from their defaults.'), 'info', 3200);
        return;
    }
    schemaOverviewDiffCopy.disabled = true;
    const payload = formatSchemaDiffReport(changes);
    try {
        const copied = await copyTextToClipboard(payload);
        showStatus(copied
            ? t('schemaOverviewCopyDiffDone', 'Changed settings copied to clipboard.')
            : t('schemaOverviewCopyDiffFail', 'Could not copy changed settings.'),
        copied ? 'ok' : 'error', copied ? 2600 : 3600);
    } finally {
        schemaOverviewDiffCopy.disabled = false;
    }
}

// ── Finding a setting by what people call it ──
// The same ranking as the in-page panel, so both boxes find the same settings.
let settingSearchEntries = null;
let englishMessages = null;
let englishAsked = false;

// For someone who knows a setting by its English name.
function loadEnglishMessages() {
    if (englishAsked || /^en\b/.test(document.documentElement.lang)) return;
    englishAsked = true;
    window.YTKitBrowser?.readLocaleMessages?.('en').then((messages) => {
        englishMessages = messages;
        settingSearchEntries = null;
        render(popupState.settings, q.value);
        renderSchemaOverview();
    }).catch((error) => {
        englishAsked = false;
        console.warn('[Astra Deck] English setting names could not be read', error);
    });
}

function findSettingsByWords(term) {
    const schema = window.__YTKIT_SETTINGS_SCHEMA__;
    if (!term || !schema?.rankSettingSearch) return new Set();
    loadEnglishMessages();
    const english = (key, fallback) => englishMessages?.[key] || fallback;
    settingSearchEntries ||= schema.SETTINGS_SCHEMA.filter((entry) => !entry.internal).map((entry) => (
        schema.settingSearchEntry(entry.key, {
            names: [t, english].map((read) => schema.settingDisplayLabel(entry.key, read)),
            phrases: [t, english].map((read) => read(`feature_${entry.key}_search`, '')),
            rest: [entry.key, t(`feature_${entry.key}_desc`, entry.description || ''),
                localizeSchemaCategory(entry.category), entry.scope, entry.type].join(' ')
        })
    ));
    return new Set(schema.rankSettingSearch(settingSearchEntries, term).map((match) => match.item));
}

// v4.23.0: schema-driven category overview. Reads SETTINGS_SCHEMA
// (bundled in popup.html as core/settings-schema.js) and renders a
// dense per-category roll-up of enabled-vs-total counts. Internal
// (_-prefixed) entries excluded; counts derive from the live
// settings bag so the row tone updates as the user toggles features.
function renderSchemaOverview() {
    if (!schemaOverviewSection || !schemaOverviewList) return;
    const scope = window.__YTKIT_SETTINGS_SCHEMA__;
    if (!scope || !Array.isArray(scope.SETTINGS_SCHEMA)) {
        // Schema module didn't load — leave the section collapsed and
        // empty rather than render a broken UI.
        schemaOverviewSection.hidden = true;
        return;
    }
    schemaOverviewSection.hidden = false;
    const settings = popupState.settings || {};

    // v4.39.0: seed the policy-profile resolver before the row-builder
    // runs so each github-full row can render the gated badge from the
    // same cached instance. ensurePolicyProfile() is idempotent.
    ensurePolicyProfile();

    // v4.25.0: share the popup's existing `#q` filter with the schema
    // overview. When a search term is active, the overview auto-opens
    // any category that contains a matching key + filters keys within
    // those categories to only the matches. Empty filter restores the
    // user's manually-toggled state.
    // v4.47.0: parse the mini-DSL so `risk:api`, `category:downloads`,
    // `scope:watch`, `profile:store-safe` narrow the overview by
    // metadata. Free-text tokens still match key/category/label/desc.
    const rawTerm = (q && q.value ? q.value : '').toLowerCase().trim();
    const parsed = parseSearchQuery(rawTerm);
    const hasFilters = Object.keys(parsed.filters).length > 0;
    const freeTerm = parsed.freeText;
    const term = rawTerm; // preserve downstream callers
    const humanizerLocal = scope && scope.humanizeSettingKey;
    const matchEntry = (entry) => {
        if (hasFilters && !entryPassesFilters(entry, parsed.filters)) return false;
        if (!freeTerm) return true;
        if (entry.key.toLowerCase().includes(freeTerm)) return true;
        if (entry.category.toLowerCase().includes(freeTerm)) return true;
        // The row shows the localized category name, so that name finds it.
        if (localizeSchemaCategory(entry.category).toLowerCase().includes(freeTerm)) return true;
        // v4.47.0: also search the humanised label and any description
        // field so a user looking for "auto download" can find
        // `autoDownloadOnVisit` without remembering the exact camelCase.
        if (typeof humanizerLocal === 'function') {
            const label = String(humanizerLocal(entry.key) || '').toLowerCase();
            if (label.includes(freeTerm)) return true;
        }
        if (entry.description && String(entry.description).toLowerCase().includes(freeTerm)) {
            return true;
        }
        // The in-page panel matches the page a setting applies to and the
        // control type, so a popup that did not was a narrower search wearing
        // the same box. `scope` is the schema's name for the page; the DSL
        // above already filters on both, but only if the user knows to type
        // `scope:watch` rather than `watch`.
        if (entry.scope && String(entry.scope).toLowerCase().includes(freeTerm)) return true;
        if (entry.type && String(entry.type).toLowerCase().includes(freeTerm)) return true;
        return false;
    };
    const foundByWords = findSettingsByWords(freeTerm);
    const isFound = (entry) => matchEntry(entry)
        || (foundByWords.has(entry.key) && (!hasFilters || entryPassesFilters(entry, parsed.filters)));

    const buckets = new Map();
    const policy = ensurePolicyProfile();
    const effectiveProfile = policy
        ? policy.resolveEffectiveProfile(settings || {})
        : 'store-safe';
    renderSchemaDiff(getVisibleSchemaChanges(scope, settings, effectiveProfile));
    let switchTotal = 0;
    let switchesOn = 0;
    for (const entry of scope.SETTINGS_SCHEMA) {
        if (entry.internal) continue;
        if (policy && !policy.isEntryAllowedInProfile(entry, effectiveProfile)) continue;
        const isSwitch = entry.type === 'boolean';
        const isOn = isToggleEnabled(entry, settings);
        if (isSwitch) switchTotal += 1;
        if (isOn) switchesOn += 1;
        if (!buckets.has(entry.category)) buckets.set(entry.category, { total: 0, enabled: 0, matches: 0 });
        const b = buckets.get(entry.category);
        if (isSwitch) b.total += 1;
        if (isOn) b.enabled += 1;
        if (isFound(entry)) b.matches += 1;
    }
    // Render rolled-up counts.
    if (schemaOverviewCount) {
        const tpl = t('schemaOverviewCountTpl',
            '{enabled} of {total} switches on, across {categories} categories');
        schemaOverviewCount.textContent = tpl
            .replace('{enabled}',    String(switchesOn))
            .replace('{total}',      String(switchTotal))
            .replace('{categories}', String(buckets.size));
    }
    // Render per-category rows in CATEGORIES order so the layout stays
    // stable between renders.
    schemaOverviewList.textContent = '';
    // A search that matches nothing used to render an empty list, which reads
    // as broken rather than as "no results". Say so, and say what would help.
    if (term && [...buckets.values()].every((bucket) => bucket.matches === 0)) {
        const empty = document.createElement('li');
        empty.className = 'so-empty';
        empty.textContent = t('schemaOverviewNoMatchesTpl',
            'No setting matches "{term}". Try a feature name, a category, a page like watch or feed, or a control type like boolean.')
            .replace('{term}', () => rawTerm);
        schemaOverviewList.appendChild(empty);
        return;
    }
    const ordered = Array.isArray(scope.CATEGORIES) ? scope.CATEGORIES : [...buckets.keys()];
    for (const cat of ordered) {
        const bucket = buckets.get(cat);
        if (!bucket) continue;
        // v4.25.0: when a search term is active, hide categories that
        // don't contain any matching keys.
        if (term && bucket.matches === 0) continue;
        const li = document.createElement('li');
        li.dataset.active = bucket.enabled > 0 ? 'true' : 'false';
        li.dataset.category = cat;

        // v4.24.0: the row is now a clickable disclosure. Use <button>
        // so screen readers + keyboard activation work without bespoke
        // role/tabindex/keydown plumbing.
        //
        // v4.25.0: when a search term is active, force-expand every
        // matching category so users see results without an extra click.
        const isExpanded = (term && bucket.matches > 0) || schemaOverviewState.expanded.has(cat);
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'so-row-head';
        head.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
        head.dataset.category = cat;
        const nameSpan = document.createElement('span');
        nameSpan.className = 'so-category';
        nameSpan.textContent = localizeSchemaCategory(cat);
        const countsSpan = document.createElement('span');
        countsSpan.className = 'so-counts';
        countsSpan.textContent = bucket.enabled + '/' + bucket.total;
        head.appendChild(nameSpan);
        head.appendChild(countsSpan);
        head.addEventListener('click', () => {
            if (schemaOverviewState.expanded.has(cat)) {
                schemaOverviewState.expanded.delete(cat);
            } else {
                schemaOverviewState.expanded.add(cat);
            }
            renderSchemaOverview();
            // renderSchemaOverview() rebuilds the list, destroying the
            // focused disclosure button and dropping keyboard focus to
            // <body>. Refocus the rebuilt equivalent by data-category —
            // same pattern as the quick-toggle click delegation.
            refocusSchemaOverviewCategory(cat);
            // v4.29.0: best-effort persist so the user's chosen
            // expansion survives the next popup open.
            void persistSchemaOverviewExpanded();
        });
        li.appendChild(head);

        // Render the per-key sub-list only when the row is expanded.
        // Keeps the popup compact when none are open.
        // v4.25.0: search-term match also force-opens the row.
        if (isExpanded) {
            const subList = document.createElement('ul');
            subList.className = 'so-key-list';
            subList.setAttribute('role', 'list');
            const entriesInCat = scope.SETTINGS_SCHEMA
                .filter((entry) => entry.category === cat
                    && !entry.internal
                    && (!policy || policy.isEntryAllowedInProfile(entry, effectiveProfile))
                    && isFound(entry));
            for (const entry of entriesInCat) {
                subList.appendChild(buildSchemaOverviewKeyRow(entry, settings));
            }
            li.appendChild(subList);
        }

        schemaOverviewList.appendChild(li);
    }
}


// Keyboard-focus restoration after a renderSchemaOverview() rebuild.
// The overview re-renders wholesale on expand/collapse, per-key toggle,
// and per-key reset — destroying the focused element and silently
// dropping keyboard focus to <body>. Mirror the quick-toggle click
// delegation, which refocuses the rebuilt control by data-key.
function refocusSchemaOverviewCategory(cat) {
    if (!schemaOverviewList || typeof cat !== 'string') return;
    const head = schemaOverviewList.querySelector(
        `.so-row-head[data-category="${CSS.escape(cat)}"]`);
    if (head) head.focus();
}

function refocusSchemaOverviewKey(entry) {
    if (!schemaOverviewList || !entry?.key) return;
    const esc = CSS.escape(entry.key);
    // Prefer the row's interactive control (switch / inline editor —
    // they all carry data-key). A per-key reset removes its own button
    // on success, so fall back to the row's control, then the category
    // disclosure so focus never lands on <body>.
    const control = schemaOverviewList.querySelector(
        `.so-key-row[data-key="${esc}"] button[data-key="${esc}"], `
        + `.so-key-row[data-key="${esc}"] input[data-key="${esc}"], `
        + `.so-key-row[data-key="${esc}"] select[data-key="${esc}"], `
        + `.so-key-row[data-key="${esc}"] textarea[data-key="${esc}"], `
        + `.so-key-row[data-key="${esc}"] .so-key-reset-btn`);
    if (control) { control.focus(); return; }
    refocusSchemaOverviewCategory(entry.category);
}

// v4.24.0: per-key row inside an expanded category. Booleans become a
// real switch button (read + write through ext.storage.local).
// Non-booleans show their current value as a read-only badge — the
// editing surface for non-boolean types lives in the in-page workspace.
// The popup edits booleans, numbers, strings, and finite selects inline. An
// array or object value (a channel list, a notes store, a group tree) has no
// inline editor here and belongs to the in-page panel.
// Two values have no editor on any surface yet: a feature's active-hours
// window and the sync allowlist. Their chip used to open the panel, which
// landed on nothing, so it says where they can be changed instead.
const SCHEMA_KEYS_EDITED_BY_BACKUP = new Set(['featureSchedules', 'syncSafePrefsAllowlist']);

// Text settings that hold one entry per line, or code. A one-line <input>
// drops line breaks as soon as it is given the value, so these need a textarea.
const MULTILINE_TEXT_SETTINGS = new Set([
    'quickLinkItems', 'chatKeywordFilter', 'chatHighlightRules', 'hideVideosKeywordFilter', 'watchLayoutFlagOverrides',
    'customCssCode', 'commentFilterRules', 'commentBlockedAuthors', 'antiTranslateChannelExceptions',
    'advancedLocalPredicateCode'
]);

function schemaSurfaceForEntry(entry) {
    if (SCHEMA_KEYS_EDITED_BY_BACKUP.has(entry.key)) return 'backup';
    return entry.type === 'array' || entry.type === 'object' ? 'panel' : 'popup';
}

function createSchemaSurfaceChip(entry) {
    const surface = schemaSurfaceForEntry(entry);
    const chip = document.createElement(surface === 'panel' ? 'button' : 'span');
    chip.className = 'so-key-profile-badge so-key-surface';
    if (surface === 'popup') {
        chip.textContent = t('schemaSurfaceHere', 'here');
        chip.title = t('schemaSurfaceHereTitle', 'This setting can be changed in the popup.');
        return chip;
    }
    if (surface === 'backup') {
        chip.textContent = t('schemaSurfaceBackup', 'backup file');
        chip.title = t('schemaSurfaceBackupTitle',
            'No editor for this one yet. Export a backup, change the value in the file, then import it.');
        return chip;
    }
    chip.type = 'button';
    chip.dataset.surfaceOpen = 'panel';
    chip.textContent = t('schemaSurfacePanel', 'in-page panel');
    chip.title = t('schemaSurfacePanelTitle',
        'This setting is edited in the Astra Deck panel on YouTube. Opens it.');
    chip.addEventListener('click', (event) => {
        event.stopPropagation();
        void openSettingsSurfaceForKey(entry.key);
    });
    return chip;
}

// The chip that says a setting lives in the in-page panel now carries the key
// there. It used to open the panel on whatever category was last shown and
// leave the user to find the row again, which for 484 settings is not a link.
const PANEL_DEEP_LINK = '#ytkit-setting=';

async function openSettingsSurfaceForKey(settingKey = '') {
    const key = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(String(settingKey || '')) ? String(settingKey) : '';
    try {
        const [tab] = await callExtensionApi(ext?.tabs, 'query', { active: true, lastFocusedWindow: true });
        if (tab?.id && getTabContext(tab || null).mode === 'inline-panel') {
            if (await sendPanelOpenMessage(tab.id, key)) { window.close(); return; }
        }
        // A fresh tab has no content script to message yet, so the key rides on
        // the URL and the panel picks it up when it builds.
        await callExtensionApi(ext?.tabs, 'create', {
            url: key
                ? `https://www.youtube.com/${PANEL_DEEP_LINK}${encodeURIComponent(key)}`
                : 'https://www.youtube.com/'
        });
        window.close();
    } catch (_) {
        showStatus(t('statusOpenWorkspaceFail', 'Could not open the full workspace. Try again.'), 'error', 4200);
    }
}

function buildSchemaOverviewKeyRow(entry, settings) {
    const row = document.createElement('li');
    row.className = 'so-key-row';
    row.dataset.key = entry.key;

    const label = document.createElement('span');
    label.className = 'so-key-name';
    // The name this setting has on its card in the panel, in the user's
    // language, used everywhere the row speaks. The storage key stays in the
    // tooltip for support.
    const visibleLabel = window.__YTKIT_SETTINGS_SCHEMA__?.settingDisplayLabel?.(entry.key, t) || entry.key;
    label.textContent = visibleLabel;
    const overrideDesc = typeof entry.descriptionKey === 'string' && entry.descriptionKey.trim();
    label.title = overrideDesc
        ? `${entry.key}: ${overrideDesc}`
        : entry.key;
    row.appendChild(label);

    // v4.39.0: profile-badge integration. A `github-full` entry only
    // takes effect when `githubFullProfile=true`; under store-safe the
    // toggle is a no-op. Make that visible up-front via a small lock
    // badge so users understand why a flip didn't change anything.
    // policy-profile.js exposes `isEntryAllowedInProfile`; we cache
    // the factory once per render via `popupState._policyProfile`.
    if (entry.profile === 'github-full') {
        const policy = popupState._policyProfile;
        const effective = policy
            ? policy.resolveEffectiveProfile(settings || {})
            : 'store-safe';
        if (!policy || !policy.isEntryAllowedInProfile(entry, effective)) {
            const badge = document.createElement('span');
            badge.className = 'so-key-profile-badge so-key-profile-gated';
            // i18n-static: build-profile identifier, matches manifest naming
            badge.textContent = 'github-full';
            badge.title = t('schemaBadgeGithubFullTitle',
                'This setting only applies when GitHub-Full Profile is enabled.');
            row.appendChild(badge);
        }
    }

    // v4.47.0 NF10 follow-up: capability-probe chip. Schema entries
    // with a `requires:` array declare runtime browser capabilities
    // (e.g. ['summarizerApi'] for subscriptionAiTags, ['mediaDL'] for the
    // download* family, ['ollama'] for the local-LLM provider). If
    // the capability map is populated and the entry's required set
    // is not satisfied, render an "Unavailable" chip with the missing
    // capability names in the tooltip so users understand the no-op.
    // The chip uses the same compact pill geometry as the profile
    // badge above; styling lives in popup.css under .so-key-unavailable.
    if (Array.isArray(entry.requires) && entry.requires.length > 0) {
        const probe = window.YTKitCore && window.YTKitCore.capabilityProbe;
        const caps = popupState._capabilities;
        // Skip the chip while the probe is still resolving (caps === null)
        // so we don't flash "Unavailable" on every row at boot. Once
        // ensureCapabilityMap() resolves and renderSchemaOverview()
        // re-runs, the chip surfaces on the entries that actually
        // lack a required capability.
        if (caps && probe && typeof probe.isEntryAvailable === 'function'
            && !probe.isEntryAvailable(entry, caps)) {
            const missing = entry.requires.filter((cap) => caps[cap] !== true);
            const chip = document.createElement('span');
            chip.className = 'so-key-profile-badge so-key-unavailable';
            chip.textContent = t('schemaBadgeUnavailable', 'unavailable');
            chip.title = t('schemaBadgeUnavailableTitleTpl',
                'This setting requires a capability not available in this browser: {capabilities}. '
                + 'Toggling the setting has no effect until the capability becomes available.')
                .replace('{capabilities}', missing.join(', '));
            row.appendChild(chip);
        }
    }

    // v4.47.0: inline trust signal on credential-bearing rows. The
    // privacy data-flow panel (v4.12.0) already explains the "stored
    // locally only" guarantee, but that panel is off by default — a
    // user pasting an API key into the schema-overview editor has no
    // visible reassurance about where the key lives. A small green
    // "local only" chip on the row makes the trust boundary visible
    // at the pasting moment, not buried in an opt-in panel. Tooltip
    // expands: bug-report bundles redact the value via NEW-1's
    // policy profile redaction list, and ext.storage.local is
    // origin-scoped (never synced to a Google account).
    if (TRUST_SIGNAL_LOCAL_ONLY_KEYS.has(entry.key)) {
        const trustChip = document.createElement('span');
        trustChip.className = 'so-key-profile-badge so-key-trust-local';
        trustChip.textContent = t('schemaBadgeLocalOnly', 'local only');
        trustChip.title = t('schemaBadgeLocalOnlyTitle',
            'This value is stored in extension storage on this device. '
            + 'It is never synced to a Google account, never sent to Astra Deck servers, '
            + 'and is redacted from the bug-report bundle (Diagnostics → Save).');
        row.appendChild(trustChip);
    }

    const optionalHostChip = createSchemaOptionalHostBadge(entry.key);
    if (optionalHostChip) row.appendChild(optionalHostChip);

    // Which surface owns this setting, and a way to get there.
    //
    // Five settings surfaces exist with nothing telling the user how they
    // relate. A row that is editable right here says so; one that is not says
    // where it lives and opens it. Without this, searching the popup and
    // finding a setting you cannot change here is a dead end.
    row.appendChild(createSchemaSurfaceChip(entry));

    if (entry.type === 'boolean') {
        // Resolve through the schema default: an untouched default-on feature
        // is on, and rendering it as off contradicted the quick toggles that
        // sit a few pixels away in the same popup.
        const on = resolveEffectiveSettingValue(entry, settings) === true;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'so-key-switch' + (on ? ' on' : '');
        btn.setAttribute('role', 'switch');
        btn.setAttribute('aria-checked', String(on));
        // The visible word was a CSS ::before content: string, so it rendered
        // English in every locale. Short forms rather than the sentence-length
        // toggleStateOn/Off keys: this is a ~17px pill with 8px of padding.
        const stateWord = on
            ? t('switchLabelOn', 'on')
            : t('switchLabelOff', 'off');
        btn.textContent = stateWord;
        // Accessible name must CONTAIN the visible label, or voice control
        // cannot target the row: the switch used to announce the raw storage
        // key while the row reads a humanised label.
        btn.setAttribute('aria-label', visibleLabel + ' (' + stateWord + ')');
        btn.dataset.key = entry.key;
        btn.addEventListener('click', async () => {
            // Settings persist sparsely, so an untouched default-on key is
            // absent from the bag. Deriving `next` from the raw bag made the
            // first click on such a row rewrite the value it already had: the
            // row rendered on, stayed on, and only the second click did
            // anything. Resolve through the schema, exactly as the row renders.
            const next = resolveEffectiveSettingValue(entry, popupState.settings) !== true;
            btn.disabled = true;
            try {
                await writeSetting(entry.key, next);
                // Re-render the overview to refresh the count + this row,
                // then restore keyboard focus to the rebuilt switch.
                renderSchemaOverview();
                refocusSchemaOverviewKey(entry);
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview toggle failed:', err);
                showStatus(formatSettingWriteError(visibleLabel, err), 'error', 5200);
            } finally {
                btn.disabled = false;
            }
        });
        row.appendChild(btn);
    } else if (Array.isArray(entry.enum) && entry.enum.length > 0) {
        // Finite settings are choices, not free-form text/numbers. Rendering a
        // select keeps the popup vocabulary identical to the runtime control
        // and makes it impossible to save a value the feature will ignore.
        const select = document.createElement('select');
        select.className = 'so-key-select';
        select.dataset.key = entry.key;
        select.setAttribute('aria-label', label.textContent);
        const effective = resolveEffectiveSettingValue(entry, settings);
        // A stored value from before this key gained an enum still drives the
        // runtime, but has no option to select - so the browser would show the
        // FIRST option and quietly claim a value that is not in storage. Show
        // it instead, disabled, so display and storage agree and picking any
        // real option is what replaces it.
        const recognized = entry.enum.some((value) => value === effective);
        if (!recognized) {
            const legacy = document.createElement('option');
            legacy.value = String(effective);
            legacy.disabled = true;
            legacy.selected = true;
            legacy.textContent = t('settingValueUnrecognized', 'Unrecognized: {value}')
                .replace('{value}', () => String(effective) || '—');
            select.appendChild(legacy);
        }
        for (const value of entry.enum) {
            const option = document.createElement('option');
            option.value = String(value);
            option.textContent = String(value) || '—';
            option.selected = recognized && value === effective;
            select.appendChild(option);
        }
        select.addEventListener('change', async () => {
            const previous = resolveEffectiveSettingValue(entry, popupState.settings);
            const next = entry.type === 'number' ? Number(select.value) : select.value;
            if (previous === next) return;
            select.disabled = true;
            try {
                await writeSetting(entry.key, next);
                renderSchemaOverview();
                refocusSchemaOverviewKey(entry);
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview enum persist failed:', err);
                select.value = String(previous);
                showStatus(formatSettingWriteError(visibleLabel, err), 'error', 5200);
            } finally {
                select.disabled = false;
            }
        });
        row.appendChild(select);
    } else if (entry.type === 'number') {
        // v4.26.0: number-type inline editor. <input type="number">
        // accepts any numeric value the user enters and persists on
        // change/blur. Schema default fills the placeholder so the
        // user can recover by clearing and re-typing.
        const input = document.createElement('input');
        input.type = 'number';
        input.className = 'so-key-number';
        input.dataset.key = entry.key;
        input.placeholder = String(entry.defaultValue);
        input.setAttribute('aria-label', label.textContent);
        const current = resolveEffectiveSettingValue(entry, settings);
        if (current !== undefined && current !== null) input.value = String(current);
        // Persist on every change/blur. We deliberately don't debounce
        // — typing in a number field implies a deliberate edit, and
        // writeSetting's chained Promise already serialises rapid
        // edits so race conditions are bounded.
        const persist = async () => {
            const raw = input.value.trim();
            // Clearing then committing is an explicit reset. The old path
            // silently retained storage while the empty field displayed the
            // default placeholder, so the visible and persisted values lied.
            let next = raw === '' ? entry.defaultValue : Number(raw);
            if (!Number.isFinite(next)) return;
            // Route through the same clamp/enum coercion the import path
            // applies (policy-profile clampSettingValue) so an inline edit
            // can't persist an out-of-range value that a backup
            // round-trip would clamp. Reflect the clamped value back
            // into the input so the user sees what was saved.
            const policy = ensurePolicyProfile();
            if (policy && typeof policy.clampSettingValue === 'function') {
                next = policy.clampSettingValue(next, entry);
                if (String(next) !== raw) input.value = String(next);
            }
            const previous = resolveEffectiveSettingValue(entry, popupState.settings);
            if (previous === next) return;
            const shouldRefocus = document.activeElement === input;
            input.disabled = true;
            try {
                await writeSetting(entry.key, next);
                renderSchemaOverview();
                if (shouldRefocus) refocusSchemaOverviewKey(entry);
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview number persist failed:', err);
                input.value = previous !== undefined && previous !== null ? String(previous) : '';
                showStatus(formatSettingWriteError(visibleLabel, err), 'error', 5200);
            } finally {
                input.disabled = false;
            }
        };
        input.addEventListener('change', persist);
        input.addEventListener('blur',   persist);
        row.appendChild(input);
    } else if (entry.type === 'string') {
        // v4.27.0: string-type inline editor. Schema entries whose
        // default looks like a hex colour (#RGB or #RRGGBB or #RRGGBBAA)
        // get a real <input type="color"> picker; everything else gets
        // a compact text input. Either way the persist path is the
        // same — writeSetting on change/blur, empty short-circuits.
        const def = typeof entry.defaultValue === 'string' ? entry.defaultValue : '';
        const looksHex = /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?$/.test(def)
            || /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?$/.test(settings[entry.key] || '');
        const effectiveText = resolveEffectiveSettingValue(entry, settings);
        const multiline = !looksHex
            && (MULTILINE_TEXT_SETTINGS.has(entry.key) || /\n/.test(String(effectiveText ?? '')));
        const input = document.createElement(multiline ? 'textarea' : 'input');
        if (multiline) {
            input.className = 'so-key-lines';
            input.rows = 4;
            input.spellcheck = false;
        } else {
            input.type = looksHex ? 'color' : 'text';
            input.className = looksHex ? 'so-key-color' : 'so-key-text';
        }
        input.dataset.key = entry.key;
        input.setAttribute('aria-label', label.textContent);
        if (looksHex) {
            const current = settings[entry.key] || def || '#000000';
            // input[type=color] only accepts #RRGGBB. Coerce shorter
            // forms by mirroring the digit-expand from theme-css.
            const safe = /^#[0-9a-fA-F]{3}$/.test(current)
                ? '#' + current[1] + current[1] + current[2] + current[2] + current[3] + current[3]
                : current;
            input.value = /^#[0-9a-fA-F]{6}$/.test(safe) ? safe : '#000000';
        } else {
            input.placeholder = def;
            if (typeof effectiveText === 'string') input.value = effectiveText;
        }
        const previousValue = input.value;
        const persist = async () => {
            // Leaving the field untouched never writes, whatever the browser
            // did to the text when it was put in.
            if (input.value === previousValue) return;
            // A space pasted along with an address or a name would otherwise
            // be saved with it.
            let raw = (input.value || '').toString().trim();
            if (input.value !== raw) input.value = raw;
            // For the colour picker an empty value never happens; for
            // the text input we let empty strings persist so a user
            // can intentionally clear a string-shaped setting.
            // Same clamp/enum coercion as the import path: an enum-typed
            // string entry edited to an unrecognized value coerces back
            // to the schema default instead of persisting raw. Reflect
            // the coerced value so the input shows what was saved.
            const policy = ensurePolicyProfile();
            if (policy && typeof policy.clampSettingValue === 'function') {
                const coerced = policy.clampSettingValue(raw, entry);
                if (typeof coerced === 'string' && coerced !== raw) {
                    raw = coerced;
                    input.value = coerced;
                }
            }
            // Compare against the EFFECTIVE value: a sparse key reads back as
            // undefined, which never equals the field's text, so a focus and
            // blur with no edit used to persist '' over a non-empty default.
            if (resolveEffectiveSettingValue(entry, popupState.settings) === raw) return;
            input.disabled = true;
            try {
                await writeSetting(entry.key, raw);
                input.removeAttribute('aria-invalid');
                renderSchemaOverview();
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview string persist failed:', err);
                input.value = previousValue;
                input.setAttribute('aria-invalid', 'true');
                showStatus(formatSettingWriteError(visibleLabel, err), 'error', 5200);
            } finally {
                input.disabled = false;
            }
        };
        input.addEventListener('change', persist);
        input.addEventListener('blur',   persist);
        if (multiline) {
            const wrap = document.createElement('div');
            wrap.className = 'so-key-lines-wrap';
            wrap.appendChild(input);
            row.appendChild(wrap);
        } else {
            row.appendChild(input);
        }
    } else if (entry.type === 'array' && Array.isArray(entry.knownValues) && entry.knownValues.length > 0) {
        // v4.47.0 NF7: checkbox-grid editor for array-typed entries
        // that carry a `knownValues` enumeration on the schema. Replaces
        // the raw JSON textarea for the four hidden* entries
        // (hiddenChatElements, hiddenActionButtons, hiddenPlayerControls,
        // hiddenWatchElements) so users don't have to hand-edit JSON to
        // toggle individual items. Each token becomes a checkbox; checking
        // adds the token to the array, unchecking removes it. Order
        // matches knownValues so the storage payload stays deterministic
        // for export-import round-trips.
        const grid = document.createElement('div');
        grid.className = 'so-key-checks';
        grid.setAttribute('role', 'group');
        grid.setAttribute('aria-label', label.textContent);
        const effective = resolveEffectiveSettingValue(entry, settings);
        const seed = Array.isArray(effective) ? effective : [];
        const seedSet = new Set(seed);
        const known = entry.knownValues;
        const inputs = [];
        for (const token of known) {
            const label = document.createElement('label');
            label.className = 'so-key-check';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.value = token;
            cb.checked = seedSet.has(token);
            cb.dataset.key = entry.key;
            inputs.push(cb);
            const text = document.createElement('span');
            text.textContent = token;
            label.appendChild(cb);
            label.appendChild(text);
            grid.appendChild(label);
        }
        const persist = async () => {
            // Rebuild the array in known-values order from the checked
            // boxes; preserve any unknown tokens (legacy / import) at the
            // tail so a user who has a saved value with deprecated tokens
            // doesn't lose them when toggling a checkbox.
            const checked = new Set(inputs.filter((i) => i.checked).map((i) => i.value));
            const knownSet = new Set(known);
            const preserved = seed.filter((t) => !knownSet.has(t));
            const next = known.filter((t) => checked.has(t)).concat(preserved);
            for (const cb of inputs) cb.disabled = true;
            try {
                await writeSetting(entry.key, next);
                renderSchemaOverview();
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview checkbox persist failed:', err);
            } finally {
                for (const cb of inputs) cb.disabled = false;
            }
        };
        for (const cb of inputs) cb.addEventListener('change', persist);
        row.appendChild(grid);
    } else if (entry.type === 'array' || entry.type === 'object') {
        // v4.41.0: array / object JSON editor. The schema overview
        // can now edit every type — closes the editor coverage from
        // ~340 to all schema keys. The editor renders the current
        // value via JSON.stringify(value, null, 2) and persists on
        // commit (change/blur) via JSON.parse. If parse fails the
        // row shows a parse-error pill below the textarea and skips
        // persistence; the user sees the bad JSON until they fix it.
        const wrap = document.createElement('div');
        wrap.className = 'so-key-json-wrap';
        const textarea = document.createElement('textarea');
        textarea.className = 'so-key-json';
        textarea.dataset.key = entry.key;
        textarea.setAttribute('aria-label', label.textContent);
        textarea.spellcheck = false;
        textarea.rows = 4;
        const seed = resolveEffectiveSettingValue(entry, settings);
        const seedSafe = (seed === undefined || seed === null)
            ? (entry.type === 'array' ? [] : {})
            : seed;
        try {
            textarea.value = JSON.stringify(seedSafe, null, 2);
        } catch (_) {
            // reason: a cyclic / non-JSON-serialisable value can't be
            // stringified — render as empty so the user can re-key
            // from a clean slate.
            textarea.value = entry.type === 'array' ? '[]' : '{}';
        }
        const errorPill = document.createElement('span');
        errorPill.className = 'so-key-json-error';
        errorPill.hidden = true;
        // Announce parse failures: the pill was visual-only, so a screen-reader
        // user got no feedback that their edit had been rejected.
        errorPill.id = 'so-json-error-' + entry.key;
        errorPill.setAttribute('role', 'alert');
        textarea.setAttribute('aria-describedby', errorPill.id);
        const persist = async () => {
            const raw = textarea.value;
            let parsed;
            try {
                parsed = JSON.parse(raw);
            } catch (err) {
                // A hand-edited JSON textarea is the one surface where the
                // parser's offset is the next action, so keep the position and
                // drop the English prose the engine wraps around it.
                logFailure('schema-json-edit', err);
                const position = /position\s+(\d+)/i.exec(String(err?.message || ''));
                // raw-error-copy: only the parser's numeric offset is kept, never its prose
                errorPill.textContent = position
                    ? t('schemaJsonInvalidAtTpl', 'Invalid JSON at position {position}. Fix it, then apply.')
                        .replace('{position}', position[1])
                    : t('schemaJsonInvalid', 'Invalid JSON. Check the syntax, then apply.');
                errorPill.hidden = false;
                return;
            }
            // Reject type mismatches up-front so a user who pastes
            // `{}` into an array-typed entry sees a clear error
            // instead of silently corrupting the storage shape.
            if (entry.type === 'array' && !Array.isArray(parsed)) {
                errorPill.textContent = t('schemaJsonExpectedArray', 'Expected an array');
                errorPill.hidden = false;
                return;
            }
            if (entry.type === 'object' && (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object')) {
                errorPill.textContent = t('schemaJsonExpectedObject', 'Expected an object');
                errorPill.hidden = false;
                return;
            }
            errorPill.hidden = true;
            errorPill.textContent = '';
            // Skip the write when the value is unchanged. `change` and `blur`
            // both fire persist, so editing then blurring would otherwise issue
            // two identical writeSetting calls (double storage write + tab
            // broadcast + re-render flicker). Mirrors the number editor's guard.
            let unchanged = false;
            try {
                unchanged = JSON.stringify(resolveEffectiveSettingValue(entry, popupState.settings))
                    === JSON.stringify(parsed);
            } catch { unchanged = false; }
            if (unchanged) return;
            textarea.disabled = true;
            try {
                await writeSetting(entry.key, parsed);
                renderSchemaOverview();
            } catch (err) {
                console.warn('[Astra Deck popup] schema-overview JSON persist failed:', err);
            } finally {
                textarea.disabled = false;
            }
        };
        textarea.addEventListener('change', persist);
        textarea.addEventListener('blur',   persist);
        wrap.appendChild(textarea);
        wrap.appendChild(errorPill);
        row.appendChild(wrap);
    } else {
        // Read-only value badge for null types. The schema-overview
        // popup ships type-specific editors for boolean / number /
        // string / array / object; the remaining cases (only `null`
        // in the current schema) fall through to this read-only path.
        const badge = document.createElement('span');
        badge.className = 'so-key-value';
        const value = settings[entry.key];
        let display;
        if (value === undefined || value === null) display = '—';
        else display = String(value);
        badge.textContent = display;
        badge.title = t('schemaBadgeNoEditorTpl', '{type} (no inline editor)')
            .replace('{type}', entry.type);
        row.appendChild(badge);
    }

    // v4.47.0 NEW-6: per-key Reset affordance. A user who has changed
    // one setting to a non-default value (e.g. pasted breaking CSS
    // into customCssCode, or set vvfBrightness to 0 making the page
    // invisible) currently has to either remember the default or hit
    // global Reset (which nukes everything). Per-key reset is a
    // one-click recovery scoped to this row.
    //
    // Only rendered when (a) the schema declares a defaultValue and
    // (b) the current value differs from it. Internal entries
    // (`_activeProfile`, `_settingsVersion`, etc.) get the affordance
    // too — they're already filtered out of the schema overview by
    // the rendering layer.
    if (Object.prototype.hasOwnProperty.call(entry, 'defaultValue')) {
        const currentValue = settings[entry.key];
        if (!isDefaultValue(currentValue, entry.defaultValue)) {
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'so-key-reset-btn';
            resetBtn.textContent = '↺';
            resetBtn.title = t('schemaResetTitleTpl', 'Reset {key} to default ({value})')
                .replace('{key}', () => visibleLabel)
                .replace('{value}', () => describeDefaultForTooltip(entry.defaultValue));
            resetBtn.setAttribute('aria-label',
                t('schemaResetAriaTpl', 'Reset {key} to default value')
                    .replace('{key}', () => visibleLabel));
            resetBtn.addEventListener('click', async () => {
                resetBtn.disabled = true;
                try {
                    const written = await writeSetting(entry.key, entry.defaultValue);
                    // Tpl + token: the catalogue wins over this fallback in the
                    // extension, and the old tokenless message meant every
                    // reset toasted the same context-free "… reset to default."
                    if (!written.switchedOff?.length) showStatus(t('statusPerKeyResetTpl', '{key} reset to default.')
                        .replace('{key}', () => visibleLabel), 'ok', 2400);
                    renderSchemaOverview();
                    // The rebuild removed this reset button (value is back
                    // at default) — refocus the row's remaining control so
                    // keyboard focus doesn't fall to <body>.
                    refocusSchemaOverviewKey(entry);
                } catch (err) {
                    showStatus(failureText('schema-key-reset', err,
                        'statusPerKeyResetFail', 'Could not reset'), 'error', 3600);
                } finally {
                    resetBtn.disabled = false;
                }
            });
            row.appendChild(resetBtn);
        }
    }

    return row;
}

// v4.47.0 NEW-6: deep-equality check for the per-key reset gate.
// Booleans / numbers / strings compare with ===. Arrays + objects
// fall through to a JSON-string comparison — slow but correct for
// the small payloads the schema overview deals with (the heaviest
// is `hiddenChatElements` at ~10 short strings). Null / undefined
// are treated as equivalent so a never-set storage slot doesn't
// surface a reset button against the schema default.
// A schema entry's effective value: what the feature actually behaves as,
// which is the stored value when present and the schema default otherwise.
function resolveEffectiveSettingValue(entry, settings) {
    const raw = settings ? settings[entry.key] : undefined;
    if (raw !== undefined) return raw;
    return Object.prototype.hasOwnProperty.call(entry, 'defaultValue') ? entry.defaultValue : undefined;
}

function isDefaultValue(currentValue, defaultValue) {
    if (currentValue === defaultValue) return true;
    // A key that was never written IS at its default — the comment above the
    // reset affordance always claimed this, but it only held for null
    // defaults, so every untouched key with a `false`/`0`/`''` default grew a
    // spurious "reset to default" button.
    if (currentValue === undefined) return true;
    if ((currentValue == null) && (defaultValue == null)) return true;
    if (currentValue == null || defaultValue == null) return false;
    if (typeof currentValue !== typeof defaultValue) return false;
    if (typeof currentValue === 'object') {
        try {
            return JSON.stringify(currentValue) === JSON.stringify(defaultValue);
        } catch (_) { /* reason: cyclic refs are not expected in settings */ return false; }
    }
    return false;
}

// v4.47.0 NEW-6: short pretty-print of the default value for the
// reset button's tooltip. Truncates anything over 48 chars so the
// tooltip stays readable.
function describeDefaultForTooltip(value) {
    if (value === null) return 'null';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') {
        if (value.length === 0) return '(empty)';
        return value.length > 48 ? `"${value.slice(0, 45)}…"` : `"${value}"`;
    }
    try {
        const json = JSON.stringify(value);
        return json.length > 48 ? json.slice(0, 45) + '…' : json;
    } catch (_) { /* reason: cyclic refs are not expected in settings */ return '<value>'; }
}

// Only a switch can be on. A size, a list or a chosen language is set, and
// counting those claimed 171 settings were on where 89 were.
function isToggleEnabled(entry, settings) {
    // The stored bag is SPARSE — only changed keys are persisted — so a
    // default-on feature that was never touched has no stored value. Treating
    // that as "off" rendered default-on features as Disabled and undercounted
    // every category roll-up on a fresh install. Same resolution the quick
    // toggles and the sidepanel already use.
    return entry.type === 'boolean' && resolveEffectiveSettingValue(entry, settings) === true;
}

function appendDataFlowMeta(container, label, value) {
    const wrap = document.createElement('span');
    const strong = document.createElement('strong');
    strong.textContent = label + ':';
    wrap.appendChild(strong);
    wrap.appendChild(document.createTextNode(' ' + value));
    container.appendChild(wrap);
}
