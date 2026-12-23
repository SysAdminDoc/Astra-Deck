'use strict';

// Which parts of a text setting it can't use. The settings panel refuses those
// while they're typed. They used to be saved and quietly ignored: "english" in
// the language list, a handle where only a channel ID works, a pattern with no
// closing slash.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFeature } = require('../helpers/monolith');
const { hasUnsafeRegexQuantifiers } = require('../../extension/core/regex-safety');
const { parseChannelExceptions } = require('../../extension/core/original-titles');

const CHANNEL = 'UCabcdefghijklmnopqrstuv';
const channelId = CHANNEL.padEnd(24, 'x').slice(0, 24);

function pair(id, parentId, globals = {}) {
    const parent = loadFeature(parentId, globals);
    return loadFeature(id, { ...globals, getFeatureById: (wanted) => (wanted === parentId ? parent : null) });
}

function fromModule(file, namespace, factory, id, deps = {}) {
    const saved = globalThis.YTKitFeatures;
    globalThis.YTKitFeatures = {};
    try {
        delete require.cache[require.resolve(file)];
        const mod = require(file);
        const api = mod?.[factory] ? mod : globalThis.YTKitFeatures[namespace];
        return api[factory](deps).find((feature) => feature.id === id);
    } finally {
        globalThis.YTKitFeatures = saved;
    }
}

const cases = [
    ['launcher links', () => pair('quickLinkEditor', 'quickLinkMenu', {
        window: { location: { origin: 'https://www.youtube.com' } }, URL,
        VIDEO_ID_PATTERN: /^[\w-]{11}$/,
        isYouTubeHostname: (host) => /(^|\.)(youtube\.com|youtu\.be)$/.test(host)
    }), 'History | /feed/history\n\nMine | https://www.youtube.com/@me',
    { 'My list': 'My list', '| /feed/history': '| /feed/history', 'Mail | https://example.com': 'Mail | https://example.com' }],
    ['comment rules', () => pair('commentFilterRules', 'commentFilterManager', { YTKitCore: { hasUnsafeRegexQuantifiers } }),
        'spam phrase, !keep this\n@someone\n/free (gift|money)/i',
        { '/free gift': '/free gift', '/(a+)+$/': '/(a+)+$/', '/[/': '/[/' }],
    ['comment languages', () => pair('commentLanguageAllowlist', 'commentFilterManager'), 'en, es;pt-BR\nzh_CN',
        { 'en, english': 'english', 'auto': 'auto' }],
    ['blocked authors', () => fromModule('../../extension/features/comment-author-block/index.js', 'commentAuthorBlock',
        'createCommentAuthorBlockFeatures', 'commentBlockedAuthors'),
    `@handle a note\n# friends\n${channelId}\nhttps://www.youtube.com/@other`,
    { 'https://example.com/@who': 'https://example.com/@who', '!!!': '!!!' }],
    ['translated title exceptions', () => fromModule('../../extension/features/anti-translate/index.js', 'antiTranslate',
        'createAntiTranslateFeatures', 'antiTranslateChannelExceptions', { core: { parseChannelExceptions } }),
    `${channelId}\nhttps://www.youtube.com/channel/${channelId}`, { '@handle': '@handle' }],
    ['layout flags', () => fromModule('../../extension/features/classic-watch-layout/index.js', 'classicWatchLayout',
        'createClassicWatchLayoutFeatures', 'watchLayoutFlagOverrides'),
    'web_watch_hero_list\n-kevlar_watch_cinematics', { '--double': '--double', '9lives': '9lives' }]
];

for (const [name, load, good, bad] of cases) {
    test(`${name}: good entries pass and each bad one is named`, () => {
        const feature = load();
        assert.ok(feature.textFormat, 'the hint says what the format is');
        assert.deepEqual([...feature.unusableEntries('')], []);
        assert.deepEqual([...feature.unusableEntries(good)], []);
        for (const [text, entry] of Object.entries(bad)) {
            assert.deepEqual([...feature.unusableEntries(text)], [entry], text);
        }
    });
}
