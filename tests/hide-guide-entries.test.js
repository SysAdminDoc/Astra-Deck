'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { loadFeature } = require('./helpers/monolith');
const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema.js');

// Links in YouTube's own sidebar, 2026-12-23: a signed-in page plus the public
// sidebar list for 21 countries. The labels differ in every language.
const SIDEBAR = {
    home: '/',
    subscriptions: '/feed/subscriptions',
    history: '/feed/history',
    playlists: '/feed/playlists',
    music: '/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ',
    movies: '/feed/storefront',
    live: '/channel/UC4R8DWoMoI7CAwX8_LjQHig',
    gaming: '/gaming',
    charts: '/feed/charts',
    podcasts: '/podcasts',
    playables: '/playables',
    memberships: '/channel_memberships',
    youtubeTv: 'https://tv.youtube.com/?utm_source=youtube_web&utm_medium=ep&utm_campaign=home&ve=34273',
    youtubeMusic: 'https://music.youtube.com/',
    youtubeKids: 'https://www.youtubekids.com/?source=youtube_web',
    youtubeLabs: '/labs',
    premium: '/premium',
    reportHistory: '/reporthistory'
};
const GONE = ['trending', 'news', 'sports', 'learning', 'settings', 'help'];

const feature = loadFeature('hiddenGuideElementsManager', { appState: { settings: {} } });
const known = SETTINGS_SCHEMA.find((entry) => entry.key === 'hiddenGuideElements').knownValues;

function linkMatches(selector, href) {
    return [...selector.matchAll(/a[^[\s)]*\[href(\^?)="([^"]+)"\]/g)]
        .some(([, starts, value]) => (starts ? href.startsWith(value) : href === value));
}

test('every sidebar link YouTube shows has one switch, found by its address', () => {
    for (const [key, href] of Object.entries(SIDEBAR)) {
        const hits = Object.keys(feature._selectors).filter((name) => linkMatches(feature._selectors[name], href));
        assert.deepEqual(hits, [key], href);
    }
});

test('each switch the panel lists has a rule, and the settings list knows it', () => {
    assert.deepEqual([...known].sort(), Object.keys(feature._selectors).sort());
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const list = source.slice(source.indexOf("...([['home','Home'"), source.indexOf("id:'guideHide_'+v"));
    assert.deepEqual([...list.matchAll(/\['(\w+)','/g)].map((match) => match[1]).sort(), [...known].sort());
});

test('an entry YouTube dropped says so in the panel, in every language, and the others do not', () => {
    const locales = path.join(__dirname, '..', 'extension', '_locales');
    for (const locale of fs.readdirSync(locales)) {
        const messages = JSON.parse(fs.readFileSync(path.join(locales, locale, 'messages.json'), 'utf8'));
        const text = (key) => messages[`feature_guideHide_${key}_desc`].message;
        for (const key of GONE) assert.equal(text(key), text('trending'), `${locale} ${key}`);
        for (const key of Object.keys(SIDEBAR)) {
            assert.notEqual(text(key), text('trending'), `${locale} ${key}`);
            assert.ok(messages[`feature_guideHide_${key}_name`].message, `${locale} ${key}`);
        }
    }
});
