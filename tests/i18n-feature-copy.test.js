'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { findFeatureCopyDrifts } = require('../scripts/check-i18n');

const repoRoot = path.join(__dirname, '..');
const sourcePath = path.join(repoRoot, 'extension', 'ytkit.js');
const messagesPath = path.join(repoRoot, 'extension', '_locales', 'en', 'messages.json');
const source = fs.readFileSync(sourcePath, 'utf8');
const messages = JSON.parse(fs.readFileSync(messagesPath, 'utf8'));

test('English feature catalogue matches ytkit.js feature copy', () => {
    assert.deepStrictEqual(findFeatureCopyDrifts(messages, source), []);
});

test('feature catalogue gate catches an edited inline description', () => {
    const original = "description: t('feature_classicPlayerChrome_desc', 'One-toggle restoration of the pre-Delhi/Liquid Glass player look: opaque square controls, classic progress bar, original time display. CSS-only, no DOM rebuild.')";
    assert.ok(source.includes(original), 'fixture description must remain present in ytkit.js');

    const mutated = source.replace(original, "description: t('feature_classicPlayerChrome_desc', 'One-toggle restoration bait drift')");
    const findings = findFeatureCopyDrifts(messages, mutated);
    assert.ok(findings.some((finding) =>
        finding.type === 'drift' &&
        finding.key === 'feature_classicPlayerChrome_desc'
    ), 'editing inline feature copy must produce a catalog drift');
});

// German, Spanish, French, Italian and Portuguese never share a sentence of
// four or more words. When three of them do and it isn't the current English,
// it's an older English wording the locale generator carried into each one,
// which the placeholder count can't see because it differs from English.
const LATIN_LOCALES = ['de', 'es', 'fr', 'it', 'pt_BR'];

function sharedLatinSentences(en, catalogues) {
    const findings = [];
    for (const [key, entry] of Object.entries(en)) {
        const english = entry.message;
        const byValue = new Map();
        for (const locale of LATIN_LOCALES) {
            const value = catalogues[locale][key]?.message;
            if (!value || value === english) continue;
            if (!byValue.has(value)) byValue.set(value, []);
            byValue.get(value).push(locale);
        }
        for (const [value, locales] of byValue) {
            const prose = value.replace(/\{[^}]*\}|https?:\/\/\S+/g, ' ');
            const words = prose.match(/[^\W\d_]+/gu) || [];
            if (locales.length >= 3 && words.length >= 4) {
                findings.push(`${key} (${locales.join(', ')}): ${value}`);
            }
        }
    }
    return findings;
}

function readCatalogue(locale) {
    return JSON.parse(fs.readFileSync(
        path.join(repoRoot, 'extension', '_locales', locale, 'messages.json'), 'utf8'));
}

test('no Latin-script catalogue ships an old English sentence instead of a translation', () => {
    const catalogues = Object.fromEntries(LATIN_LOCALES.map((locale) => [locale, readCatalogue(locale)]));
    assert.deepStrictEqual(sharedLatinSentences(messages, catalogues), []);

    // The shape that shipped: one stale English description in all five.
    const planted = structuredClone(catalogues);
    for (const locale of LATIN_LOCALES) {
        planted[locale].feature_removeAllShorts_desc = { message: 'Remove Shorts shelves and links' };
    }
    assert.deepStrictEqual(sharedLatinSentences(messages, planted),
        ['feature_removeAllShorts_desc (de, es, fr, it, pt_BR): Remove Shorts shelves and links']);
});
