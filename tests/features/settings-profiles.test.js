'use strict';

// Settings Profiles drew nothing: its description promised controls, and the
// object that did the work was reachable only from a console.

const test = require('node:test');
const assert = require('node:assert/strict');
require('../../extension/core/settings-schema');
require('../../extension/core/data-flow');
const { fakeTreeDocument, loadDeclarations, loadFeature } = require('../helpers/monolith');
const { createProfileSwitchFeature } = require('../../extension/features/profile-switch/index.js');

function world(start = {}) {
    const appState = { settings: {} };
    const storage = new Map();
    const featureIndex = new Map();
    const toasts = [];
    const onSettings = new Set();
    const saves = { ok: true };
    const api = loadDeclarations([
        'UNSAFE_OBJECT_KEYS', 'isPlainObject', 'isSafeObjectKey', 'RETIRED_SETTING_KEYS', 'settingsManager', 'settingsEchoForm',
        'areSettingValuesEqual', 'getChangedSettingKeys', 'normalizeProfileMode', 'getDefaultSyncSafePrefsAllowlist',
        'sanitizeProfileAllowlist', 'normalizeProfileModelSettings', 'getProfileExportMode', 'getProfileInternalKeys',
        'getProfileSecretKeys', 'getProfileUserDataKeys', 'cloneProfileValue', 'getSafeStoreExcludedKeys', 'shouldIncludeSettingInProfile',
        'createSettingsProfileSnapshot', 'PRESET_EXPLICIT_KEYS', 'activePresetLayers', 'buildPresetRecipeUpdate',
        'buildPresetRestoreUpdate', 'alignPresetBackups'
    ], {
        appState,
        featureIndex,
        DebugManager: { log() {} },
        __YTKIT_SETTINGS_SCHEMA__: globalThis.__YTKIT_SETTINGS_SCHEMA__,
        YTKitCore: globalThis.YTKitCore,
        t: (_key, fallback) => fallback
    });
    const { settingsManager } = api;
    settingsManager._getPolicyProfile = () => null;
    const saved = [];
    settingsManager.save = async (next) => { saved.push(next); return { ok: saves.ok }; };
    appState.settings = { ...settingsManager.defaults, settingsProfiles: true, _settingsVersion: 13, ...start };

    // The reconciler: swap the settings in, then start and stop what changed.
    const applyExternalSettingsUpdate = ({ nextSettings }) => {
        const before = appState.settings;
        appState.settings = nextSettings;
        for (const feature of featureIndex.values()) {
            const [was, is] = [before[feature.id] === true, nextSettings[feature.id] === true];
            if (is && !was) feature.init();
            if (was && !is) feature.destroy();
        }
        for (const tell of onSettings) tell();
    };
    const globals = {
        ...api,
        appState,
        applyExternalSettingsUpdate,
        __YTKIT_SETTINGS_SCHEMA__: globalThis.__YTKIT_SETTINGS_SCHEMA__,
        showToast: (message, color, options = {}) => toasts.push({ message, color, undo: options.action?.onClick })
    };
    const commitPresetSettings = (nextSettings) => applyExternalSettingsUpdate({ nextSettings });
    const focus = loadFeature('presetFocus', {
        ...globals,
        ...loadDeclarations(['presetUndo'], { appState, commitPresetSettings, t: (_key, fallback) => fallback }),
        storageReadJSON: (key, fallback) => (storage.has(key) ? JSON.parse(storage.get(key)) : fallback),
        storageWriteJSON: (key, value) => storage.set(key, JSON.stringify(value)),
        commitPresetSettings
    });
    featureIndex.set('presetFocus', focus);
    const profiles = loadFeature('settingsProfiles', globals);
    const set = (patch) => applyExternalSettingsUpdate({ nextSettings: { ...appState.settings, ...patch } });
    return { profiles, focus, appState, toasts, saves, saved, set, settingsManager, onSettings };
}

test('a profile saves, applies and undoes without a reload', async () => {
    const { profiles, appState, toasts, saved, set } = world({ hideRelatedVideos: false, dwWatchTimeToday: 5 });
    assert.equal(await profiles.save('  Work '), true);
    assert.deepEqual([...profiles.names()], ['Work']);
    assert.equal(appState.settings._activeProfile, 'Work');
    assert.equal(profiles.isChanged('Work'), false);

    set({ hideRelatedVideos: true, colorTheme: 'nord', dwWatchTimeToday: 90 });
    assert.equal(profiles.isChanged('Work'), true, 'the picker can say there are changes the profile lacks');

    assert.equal(await profiles.load('Work'), true);
    assert.equal(appState.settings.hideRelatedVideos, false);
    assert.equal(appState.settings.dwWatchTimeToday, 90, 'today\'s watch time is not part of a profile');
    assert.equal(saved.at(-1), appState.settings, 'what the page runs on is what was saved');
    assert.equal(toasts.at(-1).message, 'Switched to Work');

    await toasts.at(-1).undo();
    assert.equal(appState.settings.hideRelatedVideos, true);
    assert.equal(appState.settings.colorTheme, 'nord');
});

test('today\'s watch time moving on is not a change to the profile', async () => {
    const { profiles, set } = world();
    await profiles.save('Work');
    set({ dwWatchTimeToday: 400 });
    assert.equal(profiles.isChanged('Work'), false);
});

test('notes, groups and channel times made since stay, through the switch and its undo', async () => {
    const { profiles, appState, toasts, set } = world({
        videoNotesData: { aaaaaaaaaaa: 'first' },
        perChannelIntroOutroData: { '/@one': { introSec: 5, outroSec: 0 } }
    });
    await profiles.save('Work');
    const since = {
        videoNotesData: { aaaaaaaaaaa: 'first', bbbbbbbbbbb: 'second' },
        commentBlockedAuthors: '@spammer',
        shortsWatchTimeToday: { date: '2026-12-23', seconds: 300, snoozeUntil: 0 },
        perChannelIntroOutroData: { '/@one': { introSec: 9, outroSec: 0 }, '/@two': { introSec: 3, outroSec: 0 } },
        sbPerChannelProfilesData: { UCone: { intro: 'skip' } },
        deArrowChannelOverrides: { UCone: { mode: 'off' } },
        subscriptionGroupData: { groups: [{ id: 'g1', name: 'Music' }] },
        subscriptionLastVisitData: { UCone: 1 },
        subscriptionUnsubscribeStagingData: { UCtwo: 1 },
        subscriptionAiTagData: { UCone: ['music'] }
    };
    const kept = () => Object.fromEntries(Object.keys(since).map((key) => [key, appState.settings[key]]));
    set(since);
    assert.equal(profiles.isChanged('Work'), false, 'taking a note is not a change to the profile');

    set({ colorTheme: 'nord' });
    await profiles.load('Work');
    assert.equal(appState.settings.colorTheme, 'none');
    assert.deepEqual(kept(), since);

    since.videoNotesData = { ...since.videoNotesData, ccccccccccc: 'after the switch' };
    set({ videoNotesData: since.videoNotesData });
    await toasts.at(-1).undo();
    assert.equal(appState.settings.colorTheme, 'nord');
    assert.deepEqual(kept(), since, 'and what came after the switch outlives the undo');
});

test('a profile saved with an old copy of the notes does not bring it back', async () => {
    const { profiles, appState, settingsManager } = world({ videoNotesData: { aaaaaaaaaaa: 'now' } });
    appState.settings._profiles = { Old: { ...settingsManager.defaults, _settingsVersion: 13, videoNotesData: { aaaaaaaaaaa: 'then' } } };
    await profiles.load('Old');
    assert.deepEqual(appState.settings.videoNotesData, { aaaaaaaaaaa: 'now' });
    await profiles.save('New');
    assert.equal('videoNotesData' in appState.settings._profiles.New, false);
});

test('switching away from a preset and back leaves the preset\'s own backup in step', async () => {
    const { profiles, focus, appState, toasts, set } = world({ hideRelatedVideos: false, removeAllShorts: false });
    await profiles.save('Work');
    set({ presetFocus: true });
    assert.equal(appState.settings.hideRelatedVideos, true, 'Focus is on');
    set({ colorTheme: 'nord' });
    await profiles.save('Deep focus');

    await profiles.load('Work');
    assert.equal(appState.settings.presetFocus, false);
    assert.equal(appState.settings.hideRelatedVideos, false);
    assert.equal(focus._readBackup(), null, 'no record left to restore over the profile later');

    await toasts.at(-1).undo();
    assert.equal(appState.settings.presetFocus, true);
    assert.equal(appState.settings.colorTheme, 'nord');
    set({ presetFocus: false });
    assert.equal(appState.settings.hideRelatedVideos, false, 'Focus still knows what it changed');

    await profiles.load('Deep focus');
    assert.equal(appState.settings.hideRelatedVideos, true);
    set({ presetFocus: false });
    assert.equal(appState.settings.hideRelatedVideos, false);
});

test('Undo on a preset puts back every setting it changed', () => {
    const { appState, toasts, set } = world({ hideRelatedVideos: false, removeAllShorts: false, colorTheme: 'nord' });
    const before = { ...appState.settings, presetFocus: false };
    set({ presetFocus: true });
    assert.equal(appState.settings.hideRelatedVideos, true);
    assert.equal(toasts.length, 1);
    toasts[0].undo();
    assert.deepEqual({ ...appState.settings }, before);
});

test('applying a profile keeps the profile list, the picker and any key saved outside it', async () => {
    const { profiles, appState, set } = world({ settingsProfiles: false });
    await profiles.save('Bare');
    set({ settingsProfiles: true, aiSummaryApiKey: 'kept' });
    await profiles.save('Other');
    assert.equal('aiSummaryApiKey' in appState.settings._profiles.Other, false, 'a key never enters a profile');
    await profiles.load('Bare');
    assert.equal(appState.settings.settingsProfiles, true);
    assert.equal(appState.settings.aiSummaryApiKey, 'kept');
    assert.deepEqual([...profiles.names()], ['Bare', 'Other']);
});

test('names: refused, taken, renamed and deleted, each with an undo', async () => {
    const { profiles, appState, toasts } = world();
    for (const bad of ['', '   ', 'a<b', 'x'.repeat(65), '__proto__', null]) {
        assert.equal(profiles.nameProblem(bad), 'invalid', JSON.stringify(bad));
        assert.equal(await profiles.save(bad), false);
    }
    await profiles.save('Work');
    await profiles.save('Music');
    assert.equal(profiles.nameProblem('Work', 'Music'), 'taken');
    assert.equal(profiles.nameProblem('Music', 'Music'), null, 'keeping the name is fine');
    assert.equal(await profiles.rename('Music', 'Work'), false);

    assert.equal(await profiles.rename('Music', 'Songs'), true);
    assert.deepEqual([...profiles.names()], ['Songs', 'Work']);
    assert.equal(appState.settings._activeProfile, 'Songs', 'the one in use stays in use');
    await toasts.at(-1).undo();
    assert.deepEqual([...profiles.names()], ['Music', 'Work']);

    assert.equal(await profiles.delete('Music'), true);
    assert.deepEqual([...profiles.names()], ['Work']);
    assert.equal(appState.settings._activeProfile, 'default');
    await toasts.at(-1).undo();
    assert.deepEqual([...profiles.names()], ['Music', 'Work']);
    assert.equal(appState.settings._activeProfile, 'Music');
});

test('a save the browser refuses says nothing went through', async () => {
    const { profiles, toasts, saves } = world();
    saves.ok = false;
    assert.equal(await profiles.save('Work'), false);
    assert.equal(toasts.length, 0, 'the settings manager reports the failure, and no success follows it');
});

test('a profile from an older version is migrated when it is applied', async () => {
    const { profiles, appState, settingsManager } = world();
    const old = { ...settingsManager.defaults, _settingsVersion: 12, sponsorBlockMirrorUrl: 'https://sponsorblock.kavin.rocks' };
    appState.settings._profiles = { Old: old };
    await profiles.load('Old');
    assert.equal(appState.settings.sponsorBlockMirrorUrl, settingsManager.defaults.sponsorBlockMirrorUrl);
    assert.equal(appState.settings._settingsVersion, settingsManager.SETTINGS_VERSION);
    assert.equal(profiles.isChanged('Old'), false);
});

test('a stamp from a newer version is never lowered, whether it is on the profile or on the settings', async () => {
    const { profiles, appState, set, settingsManager } = world();
    const newer = settingsManager.SETTINGS_VERSION + 2;
    await profiles.save('Work');
    set({ _profiles: { Work: { ...appState.settings._profiles.Work, _settingsVersion: newer } } });
    await profiles.load('Work');
    assert.equal(appState.settings._settingsVersion, newer, 'the profile came from a newer version');

    await profiles.save('Plain');
    set({ _settingsVersion: newer + 1, _profiles: { Plain: { ...appState.settings._profiles.Plain, _settingsVersion: 13 } } });
    await profiles.load('Plain');
    assert.equal(appState.settings._settingsVersion, newer + 1, 'the settings did');
    await profiles.save('Later');
    assert.equal(appState.settings._profiles.Later._settingsVersion, newer + 1, 'and a copy of them says so');
});

test('a switch that drops settings no profile holds says so, and Undo has them', async () => {
    const { profiles, appState, toasts, set } = world({ colorTheme: 'nord' });
    await profiles.save('Work');
    await profiles.save('Music');
    await profiles.load('Work');
    assert.equal(toasts.at(-1).message, 'Switched to Work');
    const quiet = toasts.at(-1).color;

    set({ hideRelatedVideos: !appState.settings.hideRelatedVideos });
    const { hideRelatedVideos } = appState.settings;
    await profiles.load('Music');
    assert.match(toasts.at(-1).message, /^Switched to Music\. Your latest changes weren't saved/);
    assert.notEqual(toasts.at(-1).color, quiet, 'in the color that shows with Action Notices off');
    assert.notEqual(appState.settings.hideRelatedVideos, hideRelatedVideos);
    await toasts.at(-1).undo();
    assert.equal(appState.settings.hideRelatedVideos, hideRelatedVideos);

    // Applying the one in use again is how its changes are dropped on purpose.
    await profiles.load('Work');
    assert.equal(toasts.at(-1).message, 'Switched to Work');
});

test('the top bar switch survives a profile saved before it was turned on', async () => {
    const { profiles, appState, toasts, set } = world();
    await profiles.save('Focus');
    set({ profileSwitchButton: true });
    assert.equal(profiles.isChanged('Focus'), false, 'turning it on is not a change to the profile');
    await profiles.save('Explore');
    assert.equal('profileSwitchButton' in appState.settings._profiles.Explore, false);
    await profiles.load('Focus');
    assert.equal(appState.settings.profileSwitchButton, true);
    await toasts.at(-1).undo();
    assert.equal(appState.settings.profileSwitchButton, true);
});

test('the switch keeps its two profiles through new, renamed and deleted ones', async () => {
    const { profiles, toasts } = world();
    const pair = () => profiles.switchPair() && [...profiles.switchPair()];
    await profiles.save('Focus');
    assert.equal(pair(), null, 'one profile is nothing to switch between');
    await profiles.save('Explore');
    assert.deepEqual(pair(), ['Explore', 'Focus']);

    await profiles.save('Bedtime');
    assert.deepEqual(pair(), ['Explore', 'Focus'], 'a name that sorts first takes no one\'s place');
    await profiles.setSwitchSide(0, 'Bedtime');
    assert.deepEqual(pair(), ['Bedtime', 'Focus']);
    await profiles.setSwitchSide(0, 'Focus');
    assert.deepEqual(pair(), ['Focus', 'Bedtime'], 'picking the other side\'s profile trades places');
    assert.equal(await profiles.setSwitchSide(1, 'Gone'), false);

    await profiles.rename('Focus', 'Zen');
    assert.deepEqual(pair(), ['Zen', 'Bedtime']);
    await toasts.at(-1).undo();
    assert.deepEqual(pair(), ['Focus', 'Bedtime']);

    await profiles.delete('Focus');
    assert.deepEqual(pair(), ['Bedtime', 'Explore']);
    await toasts.at(-1).undo();
    assert.deepEqual(pair(), ['Focus', 'Bedtime']);
});

test('the top bar switch shows which profile is in use and changes over with a click', async (t) => {
    const { profiles, appState, set, onSettings } = world({ profileSwitchButton: true });
    const doc = fakeTreeDocument();
    const had = globalThis.document;
    globalThis.document = doc;
    t.after(() => { if (had === undefined) delete globalThis.document; else globalThis.document = had; });
    onSettings.add(() => { for (const handler of doc.listeners.get('ytkit-settings-changed') || []) handler(); });
    const bar = doc.createElement('div');
    const own = doc.createElement('button');
    bar.append(own);
    doc.body.append(bar);

    let source = profiles;
    let navigate = null;
    const feature = createProfileSwitchFeature({
        getProfiles: () => source,
        addNavigateRule: (_id, fn) => { navigate = fn; fn(); },
        removeNavigateRule: () => { navigate = null; },
        waitForElement: (selector, found) => { assert.equal(selector, 'ytd-masthead #end'); found(bar); return () => {}; }
    });
    feature.init();
    const box = bar.children[0];
    const [first, second] = box.children;
    assert.equal(box.hidden, true, 'nothing to switch between yet');

    await profiles.save('Focus');
    set({ hideRelatedVideos: !appState.settings.hideRelatedVideos });
    const { hideRelatedVideos } = appState.settings;
    await profiles.save('Explore');
    const state = () => [first, second].map((side) => `${side.textContent} ${side.getAttribute('aria-pressed')}`);
    assert.equal(box.hidden, false);
    assert.deepEqual(state(), ['Explore true', 'Focus false']);
    assert.equal(second.title, 'Switch to Focus');

    const click = async (side) => {
        side.dispatchEvent({ type: 'click' });
        await new Promise((resolve) => setImmediate(resolve));
    };
    await click(second);
    assert.notEqual(appState.settings.hideRelatedVideos, hideRelatedVideos);
    assert.deepEqual(state(), ['Explore false', 'Focus true']);
    const loads = appState.settings;
    await click(second);
    assert.equal(appState.settings === loads, true, 'the one in use does nothing');
    await click(first);
    assert.equal(appState.settings.hideRelatedVideos, hideRelatedVideos);

    // The buttons are the same ones throughout, so a keyboard user stays put.
    navigate();
    assert.equal(bar.children[0] === box && box.children[0] === first, true);
    assert.equal(bar.children.length, 2);

    source = null;
    feature.refresh();
    assert.equal(box.hidden, true, 'Settings Profiles is off');
    feature.destroy();
    assert.equal(bar.children.length, 1);
    assert.equal(doc.listeners.get('ytkit-settings-changed').size, 0);
});
