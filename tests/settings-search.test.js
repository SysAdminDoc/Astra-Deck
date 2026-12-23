'use strict';

// Settings search, in the panel and the popup, on the names and descriptions
// that ship. It used to look for the typed text as one exact run, so "hide home
// shorts" and "old layout" found nothing.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { loadDeclarationsFrom } = require('./helpers/monolith');
const { sources } = require('./helpers/source');
const schema = require('../extension/core/settings-schema.js');

const LOCALES = ['en', 'de', 'es', 'fr', 'it', 'ja', 'ko', 'pt_BR', 'ru', 'zh_CN', 'ar'];
const CATALOGUES = Object.fromEntries(LOCALES.map((locale) => {
    const messages = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', locale, 'messages.json'), 'utf8'));
    return [locale, Object.fromEntries(Object.entries(messages).map(([key, entry]) => [key, entry.message]))];
}));
const IDS = Object.keys(CATALOGUES.en).map((key) => /^feature_(.+)_name$/.exec(key)?.[1]).filter(Boolean);

// Every named setting, the way the panel describes its cards to the search.
const ENTRIES = Object.fromEntries(LOCALES.map((locale) => {
    const known = locale === 'en' ? [CATALOGUES.en] : [CATALOGUES[locale], CATALOGUES.en];
    return [locale, IDS.map((id) => schema.settingSearchEntry(id, {
        names: known.map((messages) => messages[`feature_${id}_name`]),
        phrases: known.map((messages) => messages[`feature_${id}_search`]),
        rest: `${id} ${CATALOGUES[locale][`feature_${id}_desc`] || ''}`
    }))];
}));
const search = (query, locale = 'en') => schema.rankSettingSearch(ENTRIES[locale], query).map((match) => match.item);

test('everyday words find the right setting in the first five results, in every language', () => {
    const wanted = {
        'old layout': 'restoreClassicWatchLayout',
        'right sidebar': 'hideRelatedVideos',
        autoplay: 'disableAutoplayNext',
        'sidebar font': 'uiFontFamily',
        '1080p': 'autoMaxResolution',
        'hide home shorts': 'removeAllShorts',
        'dark mode': 'forceDarkEverywhere',
        'block a channel': 'hideVideosFromHome'
    };
    for (const locale of LOCALES) {
        for (const [query, id] of Object.entries(wanted)) {
            const top = search(query, locale).slice(0, 5);
            assert.ok(top.includes(id), `${locale}: "${query}" finds ${id}, got ${top.join(', ')}`);
        }
    }
});

test('the words people use are searchable in their own language', () => {
    for (const locale of LOCALES) {
        for (const id of IDS) {
            for (const phrase of (CATALOGUES[locale][`feature_${id}_search`] || '').split(/[,،、，]/)) {
                if (!phrase.trim()) continue;
                assert.ok(search(phrase, locale).slice(0, 5).includes(id), `${locale}: "${phrase.trim()}" finds ${id}`);
            }
        }
    }
});

test('a setting is found by its English name in every language', () => {
    for (const locale of LOCALES) {
        for (const id of IDS) {
            const name = CATALOGUES.en[`feature_${id}_name`];
            assert.ok(search(name, locale).slice(0, 5).includes(id), `${locale}: "${name}" finds ${id}`);
        }
    }
});

test('words match in any order, and a question is read for its subject', () => {
    assert.deepEqual(search('shorts home hide'), search('hide home shorts'));
    assert.deepEqual(search('font sidebar'), search('sidebar font'));
    assert.deepEqual(search('How do I turn off autoplay?'), search('autoplay'));
    assert.ok(search('wie schalte ich autoplay aus', 'de').slice(0, 5).includes('disableAutoplayNext'));
    assert.ok(search('自動再生を止めたい', 'ja').slice(0, 5).includes('disableAutoplayNext'));
});

test('case, accents, spacing and plurals do not matter', () => {
    assert.deepEqual(search('VIDEOS SUGERIDOS', 'es'), search('vídeos sugeridos', 'es'));
    assert.deepEqual(search('grossere schrift', 'de'), search('größere Schrift', 'de'));
    for (const typed of ['miniplayer', 'mini player', 'Mini-Player']) {
        assert.ok(search(typed).slice(0, 5).includes('disableMiniPlayer'), typed);
    }
    assert.ok(search('fonts').includes('uiFontFamily'));
});

test('short words match whole beginnings, and symbols are only separators', () => {
    const entries = [['trail', 'Trail Mix'], ['ai', 'Hide AI Summary']].map(([id, name]) => (
        schema.settingSearchEntry(id, { names: [name] })));
    assert.deepEqual(schema.rankSettingSearch(entries, 'ai').map((match) => match.item), ['ai']);
    assert.deepEqual(search('autoplay (.*[+'), search('autoplay'));
    assert.deepEqual(search('?!'), []);
    assert.deepEqual(search('qqqxyz'), []);
});

test('the marks sit on the words that were typed', () => {
    const marked = (text, query) => schema.findSearchMarks(text, query).map(([start, end]) => text.slice(start, end));
    assert.deepEqual(marked('Remove Shorts from Home', 'home shorts'), ['Shorts', 'Home']);
    assert.deepEqual(marked('Vidéos déjà vues, vidéo', 'video'), ['Vidéo', 'vidéo']);
    assert.deepEqual(marked('Größere Schrift', 'schrift grossere'), ['Größere', 'Schrift']);
    assert.deepEqual(marked('자동재생 끄기', '자동'), ['자동']);
    assert.deepEqual(marked('AI trail', 'ai'), ['AI']);
    assert.deepEqual(marked('Anything', '?!'), []);
});

test('the popup finds the same settings, by English name once that is loaded', async () => {
    const messages = CATALOGUES.de;
    let rendered = 0;
    let deliver;
    const { findSettingsByWords } = loadDeclarationsFrom(sources.popup, [
        'settingSearchEntries', 'englishMessages', 'englishAsked', 'loadEnglishMessages', 'findSettingsByWords'
    ], {
        window: {
            __YTKIT_SETTINGS_SCHEMA__: schema,
            YTKitBrowser: { readLocaleMessages: () => new Promise((resolve) => { deliver = resolve; }) }
        },
        document: { documentElement: { lang: 'de' } },
        t: (key, fallback) => messages[key] || fallback,
        localizeSchemaCategory: (category) => category,
        popupState: { settings: {} },
        q: { value: '' },
        render() {},
        renderSchemaOverview() { rendered += 1; }
    });
    assert.ok(findSettingsByWords('altes layout').has('restoreClassicWatchLayout'));
    assert.ok(!findSettingsByWords('right sidebar').has('restoreClassicWatchLayout'), 'English is not read yet');
    deliver(CATALOGUES.en);
    await new Promise(setImmediate);
    assert.equal(rendered, 1, 'the list is drawn again with the English names');
    assert.ok(findSettingsByWords('right sidebar').has('restoreClassicWatchLayout'));
    assert.equal(findSettingsByWords('').size, 0);
});
