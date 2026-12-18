'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
    buildPlaceholderBaseline,
    buildCoverageReport,
    checkPlaceholderBaseline,
    checkReportFreshness,
    DEFAULT_FEATURE_WARNING_BASELINE,
    emitWarnings,
    parseArgs,
    renderMarkdown
} = require('../scripts/i18n-coverage');
const {
    DO_NOT_TRANSLATE_TERMS,
    REVIEWED_EXACT_MESSAGES,
    missingProtectedTerms
} = require('../scripts/i18n-policy');
const { makeTempDir } = require('./helpers/temp');

function writeLocaleFixture() {
    const root = makeTempDir('astra-i18n-coverage-');
    const localesDir = path.join(root, 'extension', '_locales');
    fs.mkdirSync(path.join(localesDir, 'en'), { recursive: true });
    fs.mkdirSync(path.join(localesDir, 'de'), { recursive: true });

    const en = {
        extName: { message: 'Astra Deck' },
        settingsTitle: { message: 'Settings workspace' },
        feature_alpha_name: { message: 'Transcript Sidebar' },
        feature_alpha_desc: { message: 'Clickable transcript + export' },
        feature_sponsorBlock_name: { message: 'SponsorBlock' },
        feature_sponsorBlock_desc: { message: 'SponsorBlock' }
    };
    const de = {
        extName: { message: 'Astra Deck' },
        settingsTitle: { message: 'Settings workspace' },
        feature_alpha_name: { message: 'Transkript-Seitenleiste' },
        feature_alpha_desc: { message: 'Clickable transcript + export' },
        feature_sponsorBlock_name: { message: 'SponsorBlock' },
        feature_sponsorBlock_desc: { message: 'SponsorBlock' }
    };

    fs.writeFileSync(path.join(localesDir, 'en', 'messages.json'), JSON.stringify(en, null, 2) + '\n');
    fs.writeFileSync(path.join(localesDir, 'de', 'messages.json'), JSON.stringify(de, null, 2) + '\n');
    return { localesDir };
}

test('i18n coverage separates reviewed exact matches from placeholders', () => {
    const { localesDir } = writeLocaleFixture();
    const report = buildCoverageReport({ localesDir });
    const de = report.rows.find((row) => row.name === 'de');

    assert.equal(report.totalKeys, 6);
    assert.equal(report.featureKeys, 4);
    assert.equal(de.translated, 1);
    assert.equal(de.intentionalIdentical, 3);
    assert.equal(de.placeholderIdentical, 2);
    assert.equal(de.feature.placeholderNames, 0);
    assert.equal(de.feature.placeholderDescriptions, 1);
    assert.equal(de.feature.intentionalIdentical, 2);
    assert.deepEqual(de.feature.samples, ['feature_alpha_desc']);

    const markdown = renderMarkdown(report, { warnFeatureIdenticalAbove: 0 });
    assert.match(markdown, /Feature-Copy Proofing Queue/);
    assert.match(markdown, /feature_alpha_desc/);
    assert.match(markdown, /Feature warning threshold: more than 0/);
});

test('i18n coverage parses warning threshold and emits non-fatal warnings', () => {
    const { localesDir } = writeLocaleFixture();
    const parsed = parseArgs([
        '--locales-dir', localesDir,
        '--output', path.join(os.tmpdir(), 'i18n-report.md'),
        '--warn-feature-identical-above', '0',
        '--check-report',
        '--check-placeholder-baseline',
        '--no-write'
    ]);
    const report = buildCoverageReport({ localesDir: parsed.localesDir });
    const captured = [];
    const originalWarn = console.warn;
    console.warn = (message) => { captured.push(message); };
    let warnings;
    try {
        warnings = emitWarnings(report, parsed.warnFeatureIdenticalAbove);
    } finally {
        console.warn = originalWarn;
    }

    assert.equal(parsed.writeReport, false);
    assert.equal(parsed.checkReport, true);
    assert.equal(parsed.checkPlaceholderBaseline, true);
    assert.equal(parsed.warnFeatureIdenticalAbove, 0);
    assert.deepEqual(warnings, ['de: 1 unresolved feature messages exceed threshold 0']);
    assert.deepEqual(captured, ['[i18n-coverage] WARN de: 1 unresolved feature messages exceed threshold 0']);
    assert.throws(() => parseArgs(['--wat']), /unknown argument/);
    assert.throws(() => parseArgs(['--warn-feature-identical-above', 'bad']), /non-negative integer/);
});

test('--check-report implies --no-write so the staleness gate never rewrites the report', () => {
    const gateOnly = parseArgs(['--check-report']);
    assert.equal(gateOnly.checkReport, true);
    assert.equal(gateOnly.writeReport, false);

    const defaults = parseArgs([]);
    assert.equal(defaults.writeReport, true);
});

test('per-locale placeholder baseline fails on regressions and requires improvements to ratchet down', () => {
    const { localesDir } = writeLocaleFixture();
    const report = buildCoverageReport({ localesDir });
    const baseline = buildPlaceholderBaseline(report);
    assert.deepEqual(checkPlaceholderBaseline(report, baseline), []);

    const regression = structuredClone(report);
    regression.rows[0].placeholderIdentical += 1;
    assert.match(checkPlaceholderBaseline(regression, baseline)[0], /exceed baseline/);

    const improvement = structuredClone(report);
    improvement.rows[0].placeholderIdentical -= 1;
    assert.match(checkPlaceholderBaseline(improvement, baseline)[0], /ratchet the baseline down/);
});

test('i18n coverage freshness gate fails on stale markdown reports', () => {
    const { localesDir } = writeLocaleFixture();
    const report = buildCoverageReport({ localesDir });
    const markdown = renderMarkdown(report, { warnFeatureIdenticalAbove: 0 });
    const reportPath = path.join(makeTempDir('astra-i18n-report-'), 'report.md');

    fs.writeFileSync(reportPath, '# stale\n', 'utf8');
    const captured = [];
    const originalError = console.error;
    let failures;
    try {
        console.error = (message) => { captured.push(message); };
        failures = checkReportFreshness(markdown, reportPath);
    } finally {
        console.error = originalError;
    }
    assert.deepEqual(failures, [
        `${path.relative(path.join(__dirname, '..'), reportPath).split(path.sep).join('/')} is stale; run npm run i18n:coverage`
    ]);
    assert.match(captured[0], /is stale; run npm run i18n:coverage/);

    fs.writeFileSync(reportPath, `${markdown}\n`, 'utf8');
    assert.deepEqual(checkReportFreshness(markdown, reportPath), []);
});

test('i18n policy names protected terms and detects over-translation', () => {
    assert.ok(DO_NOT_TRANSLATE_TERMS.includes('Astra Deck'));
    assert.ok(DO_NOT_TRANSLATE_TERMS.includes('SponsorBlock'));
    assert.ok(REVIEWED_EXACT_MESSAGES.includes('Return YouTube Dislike'));
    assert.ok(REVIEWED_EXACT_MESSAGES.includes('Theater Split'));
    assert.equal(DO_NOT_TRANSLATE_TERMS.includes('Theater Split'), false);
    assert.deepEqual(
        missingProtectedTerms('Open YouTube with SponsorBlock', 'YouTube mit SponsorBlock öffnen'),
        []
    );
    assert.deepEqual(
        missingProtectedTerms('YouTube', 'Videoportal'),
        ['YouTube']
    );
});

test('a word reviewed for one locale still counts as untranslated in the others', () => {
    // "Home" is the Italian YouTube label, so Italian may keep it; German
    // keeping it is a miss. A template with nothing but placeholders and
    // punctuation can't be translated, so it never counts against a locale.
    const root = makeTempDir('astra-i18n-per-locale-');
    const localesDir = path.join(root, 'extension', '_locales');
    const en = {
        homeTitle: { message: 'Home' },
        fractionTpl: { message: '{enabled}/{total}' },
        itemsTpl: { message: '{count} items' }
    };
    for (const locale of ['en', 'de', 'it']) {
        fs.mkdirSync(path.join(localesDir, locale), { recursive: true });
        fs.writeFileSync(path.join(localesDir, locale, 'messages.json'), JSON.stringify(en, null, 2) + '\n');
    }
    const report = buildCoverageReport({ localesDir });
    const counts = (name) => {
        const row = report.rows.find((entry) => entry.name === name);
        return { intentional: row.intentionalIdentical, placeholder: row.placeholderIdentical };
    };

    assert.deepEqual(counts('de'), { intentional: 1, placeholder: 2 },
        'German must translate "Home" and "{count} items"');
    assert.deepEqual(counts('it'), { intentional: 2, placeholder: 1 },
        'Italian keeps "Home" but still owes "{count} items"');
});

test('README language table matches bundled locale directories', () => {
    const repoRoot = path.join(__dirname, '..');
    const localesDir = path.join(repoRoot, 'extension', '_locales');
    const localeCodes = fs.readdirSync(localesDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();
    const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
    const languageStart = readme.indexOf('## Languages');
    const languageEnd = readme.indexOf('## Compatibility');
    assert.ok(languageStart > -1 && languageEnd > languageStart, 'README must have a Languages section before Compatibility');
    const languageBlock = readme.slice(languageStart, languageEnd);
    const documentedCodes = [...languageBlock.matchAll(/\| `([^`]+)` \|/g)]
        .map((match) => match[1])
        .sort();

    assert.match(languageBlock, new RegExp(`ships in ${localeCodes.length} languages`));
    // The userscript reads the same catalogues through @resource (host.js
    // readBundledLocale), so the README must not call it English-only.
    assert.match(languageBlock, /userscript loads the same catalogues through `@resource`/);
    assert.doesNotMatch(languageBlock, /userscript tier is English/);
    assert.deepEqual(documentedCodes, localeCodes);
});

test('i18n warning command is exposed through package scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.equal(DEFAULT_FEATURE_WARNING_BASELINE, 582);
    assert.match(pkg.scripts['i18n:coverage:warn'] || '', /--warn-feature-identical-above 582/);
    assert.match(pkg.scripts['i18n:coverage:gate'] || '', /--check-report/);
    assert.match(pkg.scripts['i18n:coverage:gate'] || '', /--check-placeholder-baseline/);
    assert.doesNotMatch(pkg.scripts['i18n:coverage:gate'] || '', /--fail-above/);
});
