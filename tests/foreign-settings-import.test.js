'use strict';

// UnTrap users rebuild every switch by hand when they move over. These files
// were exported by real installs (UnTrap 12.4, ImprovedTube 4.2400, Control
// Panel for YouTube 1.43.0) after changing a handful of options; the expected
// settings below come from what each option does in that extension, not from
// the importer's output.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const schema = require('../extension/core/settings-schema.js');
const { createPolicyProfile } = require('../extension/core/policy-profile.js');
const defaults = require('../extension/default-settings.json');
const foreign = require('../extension/features/foreign-settings-import/index.js');

const FIXTURES = path.join(__dirname, 'fixtures', 'foreign-exports');
const english = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'));
const t = (key, fallback) => english[key]?.message ?? fallback;
const tCount = (n, key, one, other) => (Math.abs(n) === 1 ? t(`${key}One`, one) : t(`${key}Other`, other));

function readFixture(name) {
    const text = fs.readFileSync(path.join(FIXTURES, name), 'utf8');
    let parsed;
    try { parsed = JSON.parse(text); } catch (_) { parsed = undefined; }
    return { text, parsed };
}

function planFor(name, current = defaults) {
    const { text, parsed } = readFixture(name);
    const detected = foreign.detectForeignExport(text, parsed);
    assert.ok(detected, `${name} must be recognised`);
    return { detected, plan: foreign.planForeignImport(detected, { schema, current: { ...current } }) };
}

const preview = (plan) => foreign.formatForeignImportPreview(plan, {
    t, tCount, label: (key) => schema.settingDisplayLabel(key, t), joinNames: (names) => schema.joinNames(names, 'en')
});

test('Control Panel for YouTube export: changed options carry over, Hide Comments is named as unmatched', () => {
    const { detected, plan } = planFor('control-panel-for-youtube-v1.43.0-settings.json');
    assert.equal(detected.tool, 'controlpanel');
    assert.deepEqual(plan.settings, {
        autoTheaterMode: true, // Always use theater mode
        redirectHomeToSubs: true, // Disable Home feed (redirects to Subscriptions)
        hideChannelWatermark: false,
        hideEndCards: false,
        hideVideosHideLive: true,
        hideVideosFromHome: true, // the Video Hider filters need Video Hider on
        hideVideosHideMixes: false,
        hideVideosHidePlaylists: true,
        redirectToVideosTab: true, // Open channels on the Videos tab
        logoToSubscriptions: true
    });
    assert.deepEqual(plan.unmatched, ['Hide comments']);
    // Astra Deck's own defaults already show the watermark and end cards, keep
    // mixes and open channels on Videos, so those don't count as changes.
    assert.deepEqual(plan.carried.sort(), [
        'autoTheaterMode', 'hideVideosHideLive', 'hideVideosHidePlaylists',
        'logoToSubscriptions', 'redirectHomeToSubs'
    ].sort());
    assert.match(preview(plan), /^Control Panel for YouTube: 5 settings carry over \(.+\+1 more\)\. 1 has no match here: Hide comments$/);
});

test('ImprovedTube export: storage keys map, hidden comments, live chat and quality are named as unmatched', () => {
    const { detected, plan } = planFor('improvedtube-settings-2026-12-24_03-17.json');
    assert.equal(detected.tool, 'improvedtube');
    assert.deepEqual(plan.settings, {
        noAmbientMode: true, // ambient_lighting: false
        redirectToVideosTab: true,
        channelLandingTab: 'videos',
        hideMerchShelf: true,
        preventAutoplay: true, // player_autoplay_disable
        persistentSpeed: true,
        hideEndCards: true,
        persistentSpeedValue: 1.5,
        redirectShorts: true,
        hideRelatedVideos: true, // related_videos: hidden
        hideShortsOnHome: true,
        hideShortsInSubscriptions: true,
        disableAutoplayNext: true, // up_next_autoplay: false
        redirectHomeToSubs: true // youtube_home_page: /feed/subscriptions
    });
    assert.deepEqual(plan.unmatched, ['Comments', 'Livechat', 'Player quality', 'Squared thumbnails']);
    // The speed value is counted under Persistent Playback Speed.
    assert.ok(plan.changed.includes('persistentSpeedValue'));
    assert.ok(!plan.carried.includes('persistentSpeedValue'));
    assert.match(preview(plan), /^ImprovedTube: 6 settings carry over .*4 have no match here: Comments, Livechat, Player quality, Squared thumbnails$/);
});

test('UnTrap export: base64 text from its Backup screen, only switches that are on carry over', () => {
    const { detected, plan } = planFor('untrap-settings.txt');
    assert.equal(detected.tool, 'untrap');
    assert.deepEqual(plan.settings, {
        hideShortsOnChannels: true,
        removeAllShorts: true,
        hideNotificationButton: true,
        disableInfiniteScroll: true,
        hideShortsOnHome: true,
        hideWatchedVideos: true,
        hideWatchedMode: 'hide',
        redirectShorts: true,
        hideShortsInSearch: true,
        hideShortsInSubscriptions: true,
        disablePlayOnHover: true,
        hideRelatedVideos: true,
        hideShortsBesideVideos: true,
        hideVideoEndContent: true
    });
    // The file lists all 337 options; switches left off (Hide Create button,
    // autoplay) must not switch Astra Deck's own defaults off.
    assert.ok(!Object.hasOwn(plan.settings, 'hideCreateButton'));
    assert.ok(!Object.hasOwn(plan.settings, 'disableAutoplayNext'));
    assert.ok(plan.unmatched.includes('Video page hide comments'));
    assert.ok(!plan.unmatched.includes('Global enable'), 'the on/off master is housekeeping, not a choice');
    assert.equal(plan.unmatched.length, 8);
    assert.match(preview(plan), /^UnTrap: 5 settings carry over \(Hide Notification Bell, .*\)\. 8 have no match here: .*\+4 more$/);
});

test('every UnTrap option the mapping reads exists in a real export', () => {
    const { detected } = planFor('untrap-settings.txt');
    const missing = Object.keys(foreign.FOREIGN_TOOLS.untrap.rules).filter((key) => !Object.hasOwn(detected.options, key));
    assert.deepEqual(missing, []);
});

test('a foreign file never writes a key or value the schema rejects', () => {
    const policy = createPolicyProfile({ schema: schema.SETTINGS_SCHEMA, findSettingEntry: schema.findSettingEntry });
    // Every rule, fed the values its tool can store, lands only on known,
    // non-internal settings with valid values.
    const samples = [true, false, 'hidden', 'normal', 'subscriptions', 'home', 'videos', 'live', 'community',
        '/', '/videos', '/community', '/feed/subscriptions', 2, 'x'];
    for (const [toolId, tool] of Object.entries(foreign.FOREIGN_TOOLS)) {
        for (const [sourceKey, rule] of Object.entries(tool.rules)) {
            for (const value of samples) {
                const out = rule(value, { player_forced_playback_speed: true, hideRelatedBelow: false });
                if (!out) continue;
                for (const [key, mapped] of Object.entries(out)) {
                    const entry = schema.findSettingEntry(key);
                    assert.ok(entry && !entry.internal, `${toolId}.${sourceKey} maps to unknown setting ${key}`);
                    const check = policy.validateSettingsSnapshot({ [key]: mapped });
                    assert.ok(check.ok, `${toolId}.${sourceKey}=${JSON.stringify(value)} -> ${key}: ${check.errors?.join('; ')}`);
                }
            }
        }
    }
    // A hostile file shaped like a Control Panel export.
    const hostile = JSON.stringify({
        extensionId: 'control-panel-for-youtube',
        schemaVersion: 1,
        settings: {
            __proto__: { polluted: true },
            customCssCode: 'body{display:none}',
            _profiles: { evil: {} },
            hideShorts: 'yes',
            redirectShorts: 1,
            alwaysUseTheaterMode: true
        }
    });
    const detected = foreign.detectForeignExport(hostile, JSON.parse(hostile));
    const plan = foreign.planForeignImport(detected, { schema, current: { ...defaults } });
    assert.deepEqual(plan.settings, { autoTheaterMode: true });
    assert.equal({}.polluted, undefined);
    assert.ok(policy.validateSettingsSnapshot(plan.settings).ok);
});

test('Astra Deck and BlockTube backups are not taken for foreign files', () => {
    for (const name of ['backup-v4.json', 'blocktube-backup.json']) {
        const text = fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
        assert.equal(foreign.detectForeignExport(text, JSON.parse(text)), null, name);
    }
    assert.equal(foreign.detectForeignExport('not json at all', undefined), null);
});

test('a file whose settings already match changes nothing', () => {
    const { plan: first } = planFor('control-panel-for-youtube-v1.43.0-settings.json');
    const { plan } = planFor('control-panel-for-youtube-v1.43.0-settings.json', { ...defaults, ...first.settings });
    assert.deepEqual(plan.changed, []);
    assert.match(preview(plan), /^Control Panel for YouTube: none of it changes an Astra Deck setting\. 1 has no match here/);
});
