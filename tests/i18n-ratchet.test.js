'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
    buildUiCopyBaseline,
    checkToastLiterals,
    checkUiCopyBaseline,
    collectHtmlLiterals,
    collectJsLiterals,
    collectStrictJsLiterals
} = require('../scripts/check-localizable-ui-copy');
const { generatePseudolocale, pseudolocalizeMessage } = require('../scripts/generate-pseudolocale');
const { readUserscriptBuild } = require('./helpers/source');
const { makeTempDir } = require('./helpers/temp');

test('UI-copy ratchet rejects a newly added hardcoded literal at a rendered sink', () => {
    const root = makeTempDir('astra-i18n-copy-');
    const extensionDir = path.join(root, 'extension');
    fs.mkdirSync(extensionDir, { recursive: true });
    const filePath = path.join(extensionDir, 'panel.js');
    fs.writeFileSync(filePath, "status.textContent = 'Existing copy';\n", 'utf8');
    const baseline = buildUiCopyBaseline(extensionDir);
    assert.deepEqual(checkUiCopyBaseline(baseline, baseline), []);

    fs.appendFileSync(filePath, "showToast('New visible feedback');\n", 'utf8');
    const changed = buildUiCopyBaseline(extensionDir);
    assert.match(checkUiCopyBaseline(changed, baseline)[0], /UI-copy fingerprint changed/);
});

test('localized, reviewed-static, and annotated technical strings do not grow UI-copy debt', () => {
    const findings = collectJsLiterals([
        "status.textContent = t('statusReady', 'Ready');",
        "brand.textContent = 'Astra Deck';",
        "// i18n-static: protocol identifier",
        "label.textContent = 'SABR';",
        "status.textContent = 'Needs localization';"
    ].join('\n'));
    assert.deepEqual(findings, [{ sink: 'assignment:textContent', value: 'Needs localization' }]);

    const html = collectHtmlLiterals([
        '<button data-i18n="saveBtn">Save</button>',
        '<input aria-label="Search" data-i18n-attr-aria-label="searchAria">',
        '<button aria-label="New action">New action</button>'
    ].join('\n'));
    assert.deepEqual(html, [
        { sink: 'html-text:button', value: 'New action' },
        { sink: 'html-attr:aria-label', value: 'New action' }
    ]);
});

test('strict UI-copy sinks reject direct literals while allowing t() and reviewed names', () => {
    const findings = collectStrictJsLiterals([
        "button.textContent = 'Needs localization';",
        "button.title = `Tooltip copy`;",
        "button.setAttribute('aria-label', 'Accessible copy');",
        "showToast('Toast copy');",
        "button.textContent = t('buttonLabel', 'Localized');",
        "button.textContent = 'Astra Deck';",
        "button.textContent = 'JSON';",
        "button.textContent = statusText;"
    ].join('\n'));
    assert.deepEqual(findings, [
        { sink: 'assignment:textContent', value: 'Needs localization' },
        { sink: 'assignment:title', value: 'Tooltip copy' },
        { sink: 'feedback:showToast', value: 'Toast copy' },
        { sink: 'attribute:aria-label', value: 'Accessible copy' }
    ]);
});

test('strict UI-copy sink changes identify a new direct literal separately from the legacy ratchet', () => {
    const root = makeTempDir('astra-i18n-strict-');
    const extensionDir = path.join(root, 'extension');
    fs.mkdirSync(extensionDir, { recursive: true });
    const filePath = path.join(extensionDir, 'panel.js');
    fs.writeFileSync(filePath, "status.textContent = 'Existing copy';\n", 'utf8');
    const baseline = buildUiCopyBaseline(extensionDir);

    fs.appendFileSync(filePath, "showToast('New visible feedback');\n", 'utf8');
    const changed = buildUiCopyBaseline(extensionDir);
    const failures = checkUiCopyBaseline(changed, baseline);
    assert.ok(failures.some((failure) => /strict UI-copy sink changed/.test(failure)));
});

test('a toast literal fails even when the baseline was refreshed to include it', () => {
    const root = makeTempDir('astra-i18n-toast-');
    const extensionDir = path.join(root, 'extension');
    fs.mkdirSync(extensionDir, { recursive: true });
    const filePath = path.join(extensionDir, 'panel.js');
    fs.writeFileSync(filePath, "showToast(t('toastSaved', 'Saved'), '#22c55e');\n", 'utf8');
    assert.deepEqual(checkToastLiterals(extensionDir), []);

    fs.appendFileSync(filePath, "showToast('Saved again', '#22c55e');\nshowToast(`Speed: ${speed}x`);\n", 'utf8');
    const grandfathered = buildUiCopyBaseline(extensionDir);
    assert.deepEqual(checkUiCopyBaseline(grandfathered, grandfathered), [], 'the fingerprint alone would let them through');
    const failures = checkToastLiterals(extensionDir);
    assert.equal(failures.length, 2);
    assert.match(failures[0], /panel\.js: showToast copy must go through t\(\), found "Saved again"/);
});

test('the shipped extension has no English toast literal left', () => {
    assert.deepEqual(checkToastLiterals(), []);
});

test('core, sidepanel, download, video-notes, settings-panel, video-hider, and popup surfaces keep rendered copy behind locale keys', () => {
    const repoRoot = path.join(__dirname, '..');
    const baseline = JSON.parse(fs.readFileSync(
        path.join(repoRoot, 'scripts', 'i18n-ui-copy-baseline.json'),
        'utf8'
    ));
    assert.equal(baseline.entries['extension/features/download-ui/index.js'], undefined,
        'download UI copy debt should stay at zero after the first burn-down pass');
    assert.equal(baseline.entries['extension/features/video-notes/index.js'], undefined,
        'video-notes copy debt should stay at zero after the first burn-down pass');
    assert.equal(baseline.entries['extension/features/settings-panel/index.js'], undefined,
        'settings-panel rendered sink copy should stay at zero after the burn-down passes');
    assert.equal(baseline.entries['extension/features/video-hider/index.js'], undefined,
        'video-hider rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/popup.js'], undefined,
        'popup.js rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/popup.html'], undefined,
        'popup.html rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/core/transcript-service.js'], undefined,
        'transcript-service rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/sidepanel.js'], undefined,
        'sidepanel rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/dearrow/index.js'], undefined,
        'deArrow rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/digital-wellbeing/index.js'], undefined,
        'digital wellbeing rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/player-dock/index.js'], undefined,
        'player dock rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/search-while-watching/index.js'], undefined,
        'search-while-watching rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/sponsorblock/index.js'], undefined,
        'SponsorBlock rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/return-dislike/index.js'], undefined,
        'Return YouTube Dislike rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/sticky-video/index.js'], undefined,
        'Sticky Video rendered sink copy should stay at zero after the burn-down pass');
    assert.equal(baseline.entries['extension/features/sticky-video-header/index.js'], undefined,
        'the Theater Split header part carries the rendered copy the controller used to, and none of it may be English');

    const downloadSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );
    const notesSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'features', 'video-notes', 'index.js'),
        'utf8'
    );
    assert.match(downloadSource, /t\('dlCobaltProfileOnly'/);
    assert.match(downloadSource, /t\('dlFailureTpl'/);
    assert.match(downloadSource, /t\('feature_downloadHistoryPanel_name'/);
    assert.match(notesSource, /i18n-static: numeric character-count display/);
    const settingsSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'features', 'settings-panel', 'index.js'),
        'utf8'
    );
    assert.match(settingsSource, /t\('settingsPanelContentControls'/);
    // The summary cards show bare counts now, so the old "{count} videos
    // hidden" template is gone; the channels tab's list heading is the
    // localized count this panel still renders.
    assert.match(settingsSource, /t\('videoHiderChannelListCount'/);
    assert.match(settingsSource, /t\(\s*['"]videoHiderRestoreAllTpl/);
    assert.match(settingsSource, /t\(\s*['"]videoHiderOpenHiddenVideoAriaTpl/);
    const videoHiderSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'features', 'video-hider', 'index.js'),
        'utf8'
    );
    assert.match(videoHiderSource, /t\('videoHiderSubsPauseReasonTpl'/);
    assert.match(videoHiderSource, /t\('videoHiderQuickActionsAria'/);
    const { readPopupSource } = require('./helpers/source');
    const popupSource = readPopupSource();
    assert.match(popupSource, /t\('quickToggleAriaTpl'/);
    assert.match(popupSource, /t\('schemaResetTitleTpl'/);
    const popupHtmlSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'popup.html'),
        'utf8'
    );
    assert.match(popupHtmlSource, /data-i18n="advancedFiltersTitle"/);
    assert.match(popupHtmlSource, /data-i18n-attr-title="filterTogglesHelpTitle"/);
    const transcriptSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'core', 'transcript-service.js'),
        'utf8'
    );
    assert.match(transcriptSource, /t\('transcriptDownloadedTpl'/);
    assert.match(transcriptSource, /i18n-static: diagnostic method identifier/);
    const sidepanelSource = fs.readFileSync(
        path.join(repoRoot, 'extension', 'sidepanel.js'),
        'utf8'
    );
    assert.match(sidepanelSource, /t\('spPerfRowAriaTpl'/);
    assert.match(sidepanelSource, /t\('spSettingRowTitleTpl'/);
    for (const [file, key] of [
        ['dearrow/index.js', 'feature_deArrow_desc'],
        ['digital-wellbeing/index.js', 'dwDailyLimitTitle'],
        ['player-dock/index.js', 'playerDockHomeLink'],
        ['search-while-watching/index.js', 'feature_searchWhileWatching_desc'],
        ['sponsorblock/index.js', 'sponsorCachedSegmentTitleTpl'],
        ['return-dislike/index.js', 'ui_rydPausedTitleTpl'],
        ['sticky-video-header/index.js', 'stickyVideoLiveInfoAria']
    ]) {
        const source = fs.readFileSync(path.join(repoRoot, 'extension', 'features', file), 'utf8');
        assert.match(source, new RegExp(`t\\(['"]${key}`));
    }
});

test('Comment Search keeps its rendered copy localized in every shipped locale', () => {
    const repoRoot = path.join(__dirname, '..');
    // One source: the userscript runs this same ytkit.js and ships the same
    // catalogues (checked at the end), so it renders the same localized copy.
    const source = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf("id: 'commentSearch'");
    const end = source.indexOf("id: 'videoZoom'", start);
    assert.ok(start > -1 && end > start, 'Comment Search boundaries must remain discoverable');
    const commentSearchSource = source.slice(start, end);
    assert.deepEqual(collectJsLiterals(commentSearchSource), [],
        'Comment Search must not add rendered English outside t()');
    assert.deepEqual(collectStrictJsLiterals(commentSearchSource), [],
        'Comment Search strict UI sinks must remain behind locale keys');

    const baseline = JSON.parse(fs.readFileSync(
        path.join(repoRoot, 'scripts', 'i18n-ui-copy-baseline.json'),
        'utf8'
    ));
    assert.ok((baseline.entries['extension/ytkit.js']?.count || 0) <= 911,
        'the Comment Search pass must retain its 23-literal reduction');
    // The gate drops strictCount from an entry once it reaches zero and reads
    // a missing one as zero, so this does the same.
    assert.ok((baseline.entries['extension/ytkit.js']?.strictCount || 0) <= 315,
        'the Comment Search pass must retain its 20 strict-sink reduction');

    const localesRoot = path.join(repoRoot, 'extension', '_locales');
    const en = JSON.parse(fs.readFileSync(path.join(localesRoot, 'en', 'messages.json'), 'utf8'));
    const keys = Object.keys(en).filter((key) => key.startsWith('commentSearch'));
    // 25 since 2026-10-09: the match, thread and threads-ready status lines
    // were template literals the gate couldn't see.
    assert.equal(keys.length, 25, 'the complete Comment Search state model needs 25 locale keys');
    const locales = fs.readdirSync(localesRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name !== 'en')
        .map((entry) => entry.name);
    assert.equal(locales.length, 10);
    for (const locale of locales) {
        const messages = JSON.parse(fs.readFileSync(path.join(localesRoot, locale, 'messages.json'), 'utf8'));
        for (const key of keys) {
            assert.equal(typeof messages[key]?.message, 'string', `${locale} is missing ${key}`);
            assert.notEqual(messages[key].message, en[key].message,
                `${locale}.${key} must not fall through to English`);
        }
    }
    const build = readUserscriptBuild();
    assert.deepEqual([...build.locales].sort(), ['en', ...locales].sort(),
        'the userscript must ship every locale catalogue the extension does');
    assert.equal(build.modules.app, 'ytkit.js', 'the userscript must run the same Comment Search');

    const generator = fs.readFileSync(path.join(repoRoot, 'scripts', 'generate-locales.js'), 'utf8');
    assert.match(generator, /COMMENT_SEARCH_TRANSLATIONS/,
        'translations must remain in the locale generator before catalog regeneration');

    const extensionSource = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    const preloadIndex = extensionSource.indexOf('await preloadExtensionState();');
    const localeLoadIndex = extensionSource.indexOf('await _loadLocaleOverride();', preloadIndex);
    assert.ok(preloadIndex > -1 && localeLoadIndex > preloadIndex,
        'manual locale loading must wait for the extension storage preload');
});

test('generated pseudolocale expands copy and isolates interpolation tokens for RTL proofing', () => {
    const source = 'Downloaded {count} files for $USER$';
    const pseudo = pseudolocalizeMessage(source);
    assert.ok(pseudo.length > source.length);
    assert.ok(pseudo.startsWith('\u2067⟦'));
    assert.ok(pseudo.endsWith('⟧\u2069'));
    assert.match(pseudo, /\u2068\{count\}\u2069/);
    assert.match(pseudo, /\u2068\$USER\$\u2069/);

    const messages = generatePseudolocale({
        downloadStatus: {
            message: source,
            placeholders: { count: { content: '$1' }, user: { content: '$2' } }
        }
    });
    assert.deepEqual(messages.downloadStatus.placeholders, {
        count: { content: '$1' },
        user: { content: '$2' }
    });
    assert.notEqual(messages.downloadStatus.message, source);

    const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.match(packageJson.scripts['i18n:pseudolocale'] || '', /generate-pseudolocale\.js/);
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'generate-pseudolocale.js'), 'utf8'), /build.*i18n-pseudolocale/);
});

test('every key picked by a t(cond ? a : b) call exists in the English catalogue', () => {
    // A ternary inside t() hides both keys from the literal-key gates. Four
    // Video Hider channel toasts were written that way and never added to any
    // catalogue, so every locale fell back to the inline English.
    const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'));
    const skip = new Set(['_locales', '_metadata', 'icons', 'rules', 'assets']);
    const files = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { if (!skip.has(entry.name)) walk(full); }
            else if (entry.name.endsWith('.js')) files.push(full);
        }
    })(path.join(__dirname, '..', 'extension'));
    const pattern = /\bt\(\s*[^'"()]+?\?\s*'([A-Za-z0-9_]+)'\s*:\s*'([A-Za-z0-9_]+)'/g;
    const missing = [];
    for (const file of files) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(pattern)) {
            for (const key of [match[1], match[2]]) {
                if (!Object.prototype.hasOwnProperty.call(en, key)) missing.push(`${path.basename(file)}: ${key}`);
            }
        }
    }
    assert.deepEqual(missing, []);
});

test('a rerun of the locale generator leaves every committed string alone', () => {
    const repoRoot = path.join(__dirname, '..');
    const result = spawnSync(process.execPath, ['scripts/generate-locales.js', '--check'], {
        cwd: repoRoot,
        encoding: 'utf8',
        windowsHide: true
    });
    assert.equal(result.status, 0, result.stderr);
});

test('every proofed locale string still translates the English it was proofed against', () => {
    const repoRoot = path.join(__dirname, '..');
    const generator = fs.readFileSync(path.join(repoRoot, 'scripts', 'generate-locales.js'), 'utf8');
    const start = generator.indexOf('const PROOFED_KEY_TRANSLATIONS = ');
    assert.ok(start > -1, 'the proofed table must stay in the generator');
    const end = generator.indexOf('\n};', start);
    // The table is a plain literal: no calls, no references.
    const table = Function(`return ${generator.slice(start + 'const PROOFED_KEY_TRANSLATIONS = '.length, end + 2)}`)();
    const en = JSON.parse(fs.readFileSync(path.join(repoRoot, 'extension', '_locales', 'en', 'messages.json'), 'utf8'));
    let entries = 0;
    for (const [locale, rows] of Object.entries(table)) {
        const catalogue = JSON.parse(fs.readFileSync(path.join(repoRoot, 'extension', '_locales', locale, 'messages.json'), 'utf8'));
        for (const [key, row] of Object.entries(rows)) {
            entries += 1;
            assert.equal(en[key]?.message, row.en, `${locale}:${key} was proofed against older English; proof it again or drop the entry`);
            assert.equal(catalogue[key]?.message, row.message, `${locale}:${key} must ship its proofed string`);
        }
    }
    assert.ok(entries > 0, 'an empty table means the scan read nothing');
});

test('dates and numbers follow the popup language, and the browser one when none is picked', () => {
    const { loadDeclarations } = require('./helpers/monolith');
    const core = {};
    const { _i18n, formatLocale } = loadDeclarations(['_i18n', 'formatLocale'], { YTKitCore: core });
    assert.equal(formatLocale(), undefined, 'no pick leaves Intl on the browser locale');
    _i18n.overrideLocale = 'pt_BR';
    assert.equal(formatLocale(), 'pt-BR', 'a catalogue name becomes the BCP 47 tag Intl takes');
    assert.equal(new Intl.NumberFormat(formatLocale()).format(1234.5), '1.234,5');
    _i18n.overrideLocale = 'de';
    assert.equal(formatLocale(), 'de');

    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    assert.match(ytkit, /if \(globalThis\.YTKitCore\) globalThis\.YTKitCore\.formatLocale = formatLocale;/,
        'the feature modules reach it through YTKitCore');
    // Every formatter the content scripts build names a locale: a bare
    // Intl.NumberFormat() or toLocaleString() follows the browser, not the pick.
    const page = (name) => fs.readFileSync(path.join(__dirname, '..', 'extension', name), 'utf8');
    const popupParts = fs.readdirSync(path.join(__dirname, '..', 'extension', 'popup'))
        .filter((file) => file.endsWith('.js'))
        .map((file) => fs.readFileSync(path.join(__dirname, '..', 'extension', 'popup', file), 'utf8'));
    const sources = [ytkit, page('popup.js'), ...popupParts, page('sidepanel.js'), ...fs.readdirSync(path.join(__dirname, '..', 'extension', 'features'))
        .map((dir) => path.join(__dirname, '..', 'extension', 'features', dir, 'index.js'))
        .filter((file) => fs.existsSync(file))
        .map((file) => fs.readFileSync(file, 'utf8'))];
    const bare = /new Intl\.(?:NumberFormat|DateTimeFormat|RelativeTimeFormat)\((?:undefined)?[,)]|\.toLocale(?:Date|Time)?String\((?:undefined)?[,)]/;
    for (const source of sources) assert.doesNotMatch(source, bare);
});
