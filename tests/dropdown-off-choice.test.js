'use strict';

// Seven settings have a switch and a dropdown (Hide Watched Videos: on or off,
// dim or hide). The switch was ignored, so searches were re-sorted, watched
// videos dimmed, an AI button added and English audio picked for everybody.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { findBalancedObjectLiteral } = require('../scripts/catalog-utils');
const { loadDeclarations, loadFeature } = require('./helpers/monolith');

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');
const ytkit = read('extension', 'ytkit.js');
const defaults = JSON.parse(read('extension', 'default-settings.json'));

const { isFeatureEnabledInSettings } = loadDeclarations(
    ['isConfigFeature', 'isArrayFeatureEnabled', 'isFeatureEnabledInSettings'],
    { isRetiredCommentFeature: () => false, appState: { settings: defaults } }
);

const DROPDOWNS = ['hideWatchedVideos', 'persistentSpeed', 'searchFilterDefaults', 'transcriptAiHandoff', 'videoFlip', 'videoRotation'];

test('every dropdown with a switch of its own is off until that switch is on', () => {
    const found = ytkit.split(/\n        \{\n(?=            id: ')/).slice(1).filter((block) => {
        const id = /id: '(\w+)'/.exec(block)[1];
        const own = block.split(/\n        [{}]/)[0];
        return /\n            type: '(?:select|range|color)',/.test(own)
            && /\n            settingKey: '/.test(own) && typeof defaults[id] === 'boolean';
    }).map((block) => /id: '(\w+)'/.exec(block)[1]);
    assert.deepEqual(found.sort(), DROPDOWNS);

    for (const id of DROPDOWNS) {
        const feature = loadFeature(id);
        assert.equal(isFeatureEnabledInSettings(feature, defaults), false, `${id} on a fresh install`);
        assert.equal(isFeatureEnabledInSettings(feature, { ...defaults, [id]: true }), true, id);
        const values = (Array.isArray(feature.options) ? feature.options.map((option) => option.value) : Object.keys(feature.options)).map(String);
        assert.ok(values.includes(feature.offValue), `${id} offers its off choice`);
    }
    assert.equal(isFeatureEnabledInSettings({ id: 'uiStyle', type: 'select' }, {}), true, 'a dropdown with no switch always counts');
});

function migrations() {
    const manager = Function('isPlainObject', 'isSafeObjectKey', 'RETIRED_SETTING_KEYS', 'DiagnosticLog', 'DebugManager',
        `"use strict"; return (${findBalancedObjectLiteral(ytkit, 'const settingsManager =')});`
    )((value) => !!value && typeof value === 'object', () => true, new Set(), { record() {} }, { log() {} });
    const popup = Function('RETIRED_SETTING_KEYS', `"use strict"; return (${findBalancedObjectLiteral(read('extension', 'popup.js'), 'const SETTINGS_IMPORT_MIGRATIONS =')});`)(new Set());
    return { page: (saved) => manager._migrate({ _settingsVersion: 13, ...saved }), popup: (saved) => popup[14]({ ...saved }) };
}

test('a choice somebody made keeps working through the update, and an untouched one goes off', () => {
    const cases = [
        [{ searchFilterDefaults: false, searchFilterSort: 'view_count' }, { searchFilterDefaults: true, searchFilterSort: 'view_count' }],
        [{ hideWatchedVideos: false, hideWatchedMode: 'hide' }, { hideWatchedVideos: true }],
        [{ transcriptAiHandoff: false, transcriptAiTarget: 'claude' }, { transcriptAiHandoff: true }],
        [{ audioTrackLanguage: false, preferredAudioLang: 'ja' }, { audioTrackLanguage: true, preferredAudioLang: 'ja' }],
        [{ audioTrackLanguage: false, preferredAudioLang: 'en', preferDescriptiveAudio: true }, { audioTrackLanguage: true }],
        [{ audioTrackLanguage: false, preferredAudioLang: '' }, { audioTrackLanguage: false }],
        [{ persistentSpeed: false, persistentSpeedValue: 1.5 }, { persistentSpeed: true, persistentSpeedValue: 1.5 }],
        // Per-Channel Speed had switched the global one off, and the two don't mix.
        [{ persistentSpeed: false, persistentSpeedValue: 1.5, perChannelSpeed: true }, { persistentSpeed: false }],
        // Older versions stored the number as text.
        [{ persistentSpeed: false, persistentSpeedValue: '1' }, { persistentSpeed: false }],
        [{ videoRotation: false, videoRotationAngle: 90 }, { videoRotation: true }],
        [{ videoFlip: false, videoFlipMode: 'horizontal' }, { videoFlip: true }],
        [{ hideWatchedVideos: true, hideWatchedMode: 'dim' }, { hideWatchedVideos: true }]
    ];
    for (const [name, migrate] of Object.entries(migrations())) {
        for (const [saved, wanted] of cases) {
            const after = migrate(saved);
            for (const [key, value] of Object.entries(wanted)) {
                assert.equal(after[key], value, `${name}: ${JSON.stringify(saved)} -> ${key}`);
            }
        }
        const untouched = migrate(defaults);
        for (const id of [...DROPDOWNS, 'audioTrackLanguage']) assert.equal(untouched[id], false, `${name}: ${id}`);
        assert.deepEqual(Object.keys(migrate({})).filter((key) => !key.startsWith('_')), [], `${name}: an empty profile stays empty`);
    }
});

test('a speed picked in the dock keeps applying after the switch was off', () => {
    const started = [];
    const feature = { id: 'persistentSpeed', _initialized: false, _applied: true, _scheduleApply() {} };
    const settings = { persistentSpeed: false, persistentSpeedValue: 2 };
    const buttons = [];
    const element = (tag) => ({
        tag, style: {}, attributes: {}, children: [], className: '',
        classList: { add(name) { this.names = [...(this.names || []), name]; } },
        setAttribute(name, value) { this.attributes[name] = value; },
        appendChild(child) { this.children.push(child); if (child.tag === 'button') buttons.push(child); },
        addEventListener(type, handler) { this[type] = handler; },
        getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 })
    });
    loadDeclarations(['showSpeedPopup'], {
        document: { createElement: element, body: element('body'), addEventListener() {}, removeEventListener() {} },
        window: { innerHeight: 900, innerWidth: 900 },
        HTMLElement: function HTMLElement() {},
        CSS: { supports: () => true },
        SPEED_OPTIONS: [1, 2],
        appState: { settings },
        t: (_key, fallback) => fallback,
        storageWriteJSON() {},
        getMainVideoElement: () => ({ playbackRate: 1 }),
        getFeatureById: () => feature,
        safeInitFeature: (target) => { started.push(target.id); target._initialized = true; },
        installMenuKeyboardModel: () => () => {},
        _closeSpeedPopup() {},
        setTimeout: () => 0,
        clearTimeout() {}
    }).showSpeedPopup(element('button'));
    assert.deepEqual(buttons.map((button) => button.attributes['aria-checked']), ['true', 'false'], '2x is stored but switched off');
    buttons[1].click({ stopPropagation() {} });
    assert.equal(settings.persistentSpeed, true);
    assert.deepEqual(started, ['persistentSpeed'], 'or the next video would play at 1x');
    buttons[1].click({ stopPropagation() {} });
    assert.equal(started.length, 1, 'once is enough');
});

test('the audio list goes to the page in order, and an edit reaches a running feature', () => {
    const sent = [];
    const settings = { preferredAudioLang: ' ja, pt_BR ,en' };
    const globals = {
        getSetting: (key, fallback) => settings[key] ?? fallback,
        publishBridgeAttribute: (name, value) => sent.push([name.replace('data-ytkit-audio-', ''), value]),
        clearBridgeAttribute: (name) => sent.push([name.replace('data-ytkit-audio-', ''), null]),
        addNavigateRule() {},
        removeNavigateRule() {}
    };
    const parent = loadFeature('audioTrackLanguage', globals);
    parent.init();
    assert.deepEqual(sent, [['language', 'ja,pt-br,en'], ['description', 'off']]);
    const row = loadFeature('preferredAudioLang', { ...globals, getFeatureById: () => parent });
    assert.equal(row.parentId, 'audioTrackLanguage');
    sent.length = 0;
    row.init();
    assert.deepEqual(sent, [], 'its row starts at boot even with the switch off');
    parent._initialized = true;
    settings.preferredAudioLang = '';
    row.destroy();
    assert.deepEqual(sent[0], ['language', ''], 'an emptied box leaves the choice to YouTube');
    assert.deepEqual([...row.unusableEntries('ja, english, pt-BR, e')], ['english', 'e']);
});
