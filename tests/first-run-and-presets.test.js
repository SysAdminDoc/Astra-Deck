'use strict';

// Dozens of settings start on, and first run said nothing about them: it asked
// for a "profile" that changes nothing in a store build, and skipping that
// question also skipped the presets. No preset said what it flips.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { fakeTreeDocument, loadDeclarationsFrom, loadFeature } = require('./helpers/monolith');
const { sources } = require('./helpers/source');
const schema = require('../extension/core/settings-schema.js');
const { createPolicyProfile } = require('../extension/core/policy-profile.js');
const defaults = require('../extension/default-settings.json');

const LOCALES = path.join(__dirname, '..', 'extension', '_locales');
const messagesFor = (locale) => JSON.parse(fs.readFileSync(path.join(LOCALES, locale, 'messages.json'), 'utf8'));
const english = (_key, fallback) => fallback;

// popup.html's welcome card, as a tree the popup's own code can walk.
function welcomeDocument() {
    const document = fakeTreeDocument();
    const html = sources.popupHtml;
    const start = html.indexOf('<section class="welcome-card"');
    const stack = [document.body];
    const markup = html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
    for (const [, closing, tag, attributes, text] of markup.matchAll(/<(\/?)([a-z]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g)) {
        if (text !== undefined) {
            if (text.trim()) stack.at(-1).textContent = text.trim();
        } else if (closing) {
            stack.pop();
        } else {
            const node = document.createElement(tag);
            for (const [, name, value = ''] of attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
                node.setAttribute(name, value);
                if (name === 'class') node.className = value;
                if (name === 'id') node.id = value;
                if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-(\w)/g, (_all, letter) => letter.toUpperCase())] = value;
            }
            node.hidden = /\shidden(?=\s|$)/.test(attributes);
            stack.at(-1).append(node);
            stack.push(node);
        }
    }
    return document;
}

function openFirstRun({ buildProfile = 'github-full', settings = {}, lang = 'en' } = {}) {
    const document = welcomeDocument();
    document.documentElement.lang = lang;
    const policy = createPolicyProfile({ buildProfile, schema: schema.SETTINGS_SCHEMA, findSettingEntry: schema.findSettingEntry });
    const popupState = { settings: { ...defaults, ...settings } };
    const statuses = [];
    const stored = {};
    const firstRun = loadDeclarationsFrom(sources.popup, [
        'STARTING_SETTINGS', 'welcomeDetails', 'renderStartingSettings', 'renderPresetChanges'
    ], { document, __YTKIT_SETTINGS_SCHEMA__: schema });
    const popup = loadDeclarationsFrom(sources.popup, [
        'WELCOME_STEPS', 'showWelcomeStep', 'buildChoiceMatters', 'leaveDefaultsStep', 'showWelcomeCard', 'hideWelcomeCard',
        'dismissWelcomeCard', 'markWelcomeSeen', '_welcomePickInFlight', 'pickWelcomeProfile', 'transitionToPresetStep',
        'toggleWelcomePreset', 'pickWelcomePreset'
    ], {
        ...firstRun,
        document,
        popupState,
        t: english,
        welcomeCard: document.getElementById('welcome-card'),
        welcomeDismissBtn: document.getElementById('welcome-dismiss-btn'),
        welcomeProfileSafeBtn: document.getElementById('welcome-profile-safe'),
        welcomeProfileFullBtn: document.getElementById('welcome-profile-full'),
        FIRST_RUN_SEEN_KEY: 'seen',
        LAST_SEEN_VERSION_KEY: 'version',
        manifestVersion: '1.0.0',
        ensurePolicyProfile: () => policy,
        writeSetting: async (key, value) => { popupState.settings = { ...popupState.settings, [key]: value }; },
        storageSet: async (values) => { Object.assign(stored, values); },
        renderSchemaOverview() {},
        showStatus: (message) => statuses.push(message),
        failureText: (_scope, error) => { throw error; }
    });
    popup.showWelcomeCard();
    const step = () => ['defaults', 'profile', 'preset']
        .filter((name) => !document.getElementById(`welcome-step-${name}`).hidden).join();
    return { document, popup, popupState, statuses, stored, step };
}

test('every setting that starts on is in the first-run list, or known to be a detail', () => {
    const firstRun = require('../extension/popup/first-run.js');
    const listed = [...firstRun.STARTING_SETTINGS.flatMap(([, , keys]) => keys), ...firstRun.STARTING_DETAILS];
    const startsOn = schema.SETTINGS_SCHEMA
        .filter((entry) => !entry.internal)
        .filter((entry) => entry.defaultValue === true)
        .map((entry) => entry.key);
    assert.deepEqual([...listed].sort(), [...startsOn].sort());
});

test('first run opens on what is already on, naming each setting', () => {
    const { document, step } = openFirstRun();
    assert.equal(step(), 'defaults');
    const lines = document.getElementById('welcome-starting').children;
    assert.equal(lines.length, 12);
    const shorts = lines.map((line) => line.textContent).find((text) => text.startsWith('Hides Shorts'));
    assert.match(shorts, new RegExp(schema.settingDisplayLabel('removeAllShorts', english)));
});

test('lists are joined the way the language does it', () => {
    const names = (lang) => openFirstRun({ lang }).document.getElementById('welcome-starting').children[0].textContent;
    assert.match(names('en'), /SponsorBlock, /);
    for (const [lang, comma] of [['ja', '、'], ['zh-CN', '、'], ['ar', '، ']]) {
        assert.ok(names(lang).split(comma).length > 5, lang);
    }
});

test('a setting someone already turned off is left out of the list', () => {
    const { document } = openFirstRun({ settings: { autoMaxResolution: false } });
    const text = document.getElementById('welcome-starting').textContent;
    assert.doesNotMatch(text, /best quality/);
    assert.match(text, /Hides Shorts/);
});

test('the build without a downloader does not claim one', () => {
    const lines = (buildProfile) => openFirstRun({ buildProfile }).document.getElementById('welcome-starting').textContent;
    assert.match(lines('github-full'), /download button/);
    assert.doesNotMatch(lines('chromium-store'), /download/i);
});

test('the build choice appears only where it changes something, and skipping it still offers presets', () => {
    const full = openFirstRun({ buildProfile: 'github-full' });
    full.popup.leaveDefaultsStep();
    assert.equal(full.step(), 'profile');
    full.popup.transitionToPresetStep();
    assert.equal(full.step(), 'preset');

    for (const buildProfile of ['store-safe', 'chromium-store']) {
        const store = openFirstRun({ buildProfile });
        store.popup.leaveDefaultsStep();
        assert.equal(store.step(), 'preset', `${buildProfile} has nothing to choose`);
    }
});

test('a preset turns on with one press, off with the next, and the card stays for both', async () => {
    const { document, popup, popupState, statuses, stored } = openFirstRun();
    popup.transitionToPresetStep();
    const button = document.getElementById('welcome-preset-focus');
    assert.equal(button.getAttribute('aria-pressed'), 'false');

    await popup.pickWelcomePreset('presetFocus');
    assert.equal(popupState.settings.presetFocus, true);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(button.disabled, false, 'it can be pressed again');
    assert.ok(document.activeElement === button, 'and still has the focus');
    assert.equal(document.getElementById('welcome-card').hidden, false);
    assert.equal(stored.seen, true, 'closing the popup now does not start first run over');

    await popup.pickWelcomePreset('presetFocus');
    assert.equal(popupState.settings.presetFocus, false);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(statuses, [
        'Focus is on. Press it again to undo.',
        'Focus is off, and your settings are back as they were.'
    ]);

    await popup.pickWelcomePreset(null);
    assert.equal(document.getElementById('welcome-card').hidden, true);
});

test('each preset names every setting it changes, and the page applies that same list', () => {
    for (const [id, recipe] of Object.entries(schema.PRESET_RECIPES)) {
        const changes = schema.describePresetChanges(id, english, 'en');
        assert.equal(changes.count, Object.keys(recipe).length, id);
        const text = changes.lines.join('\n');
        for (const [key, value] of Object.entries(recipe)) {
            const line = changes.lines.find((one) => one.includes(schema.settingDisplayLabel(key, english)));
            assert.ok(line, `${id} must name ${key} in:\n${text}`);
            if (typeof value === 'boolean') assert.ok(line.startsWith(value ? 'Turns on: ' : 'Turns off: '), `${id} ${key}`);
        }
        for (const key of Object.keys(recipe)) assert.ok(Object.hasOwn(defaults, key), `${id} sets ${key}, which exists`);
    }
    for (const id of ['feedTriageProfile', 'lowPowerProfile', 'presetPrivacy', 'presetResearcher', 'presetPowerUser', 'presetFocus']) {
        const feature = loadFeature(id, { __YTKIT_SETTINGS_SCHEMA__: schema });
        assert.deepEqual({ ...feature._RECIPE }, { ...schema.PRESET_RECIPES[id] }, id);
    }
});

test('the names in both lists come from the catalogue in every language', () => {
    const { STARTING_SETTINGS } = require('../extension/popup/first-run.js');
    const keys = new Set(STARTING_SETTINGS.flatMap(([, , names]) => names));
    for (const recipe of Object.values(schema.PRESET_RECIPES)) for (const key of Object.keys(recipe)) keys.add(key);
    for (const locale of fs.readdirSync(LOCALES)) {
        const messages = messagesFor(locale);
        for (const key of keys) {
            schema.settingDisplayLabel(key, (messageKey) => {
                assert.ok(messages[messageKey]?.message, `${locale}: ${key} needs ${messageKey}`);
            });
        }
    }
});
