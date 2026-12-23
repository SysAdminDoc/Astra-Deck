'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature } = require('../helpers/monolith');

/** Per-Context Quality with a watch page whose view and settings can change. */
function buildFeature(settings, pathname = '/watch') {
    const events = new EventTarget();
    const state = { theater: false };
    const targets = [];
    const attrs = new Map();
    const feature = loadFeature('qualityProfileMatrix', {
        appState: { settings },
        location: { pathname },
        MutationObserver: class { observe() {} disconnect() {} },
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        window: { dispatchEvent() {} },
        document: {
            fullscreenElement: null,
            visibilityState: 'visible',
            querySelector: (selector) => (selector === 'ytd-watch-flexy[theater]' && state.theater ? {} : null),
            addEventListener: (type, fn) => events.addEventListener(type, fn),
            removeEventListener: (type, fn) => events.removeEventListener(type, fn)
        },
        publishBridgeAttribute(name, value) {
            attrs.set(name, value);
            if (name === 'data-ytkit-quality-target') targets.push(value);
        },
        clearBridgeAttribute(name) {
            attrs.delete(name);
            if (name === 'data-ytkit-quality-target') targets.push(null);
        }
    });
    return {
        feature, state, targets,
        target: () => attrs.get('data-ytkit-quality-target') ?? null,
        settingsChanged: () => events.dispatchEvent(new Event('ytkit-settings-changed')),
        viewChanged: () => events.dispatchEvent(new Event('visibilitychange'))
    };
}

test('picking another quality for the view you are in applies at once', () => {
    const settings = { qualityDefaultNormal: 'inherit', qualityDefaultTheater: 'hd720' };
    const world = buildFeature(settings);
    world.feature.init();
    assert.equal(world.target(), null);

    settings.qualityDefaultNormal = 'hd1080';
    world.settingsChanged();
    assert.equal(world.target(), 'hd1080');

    settings.qualityDefaultNormal = 'inherit';
    world.settingsChanged();
    assert.equal(world.target(), null);
});

test('a change to some other setting does not publish the same quality again', () => {
    const settings = { qualityDefaultNormal: 'hd1080' };
    const world = buildFeature(settings);
    world.feature.init();
    world.settingsChanged();
    world.viewChanged();
    assert.deepEqual(world.targets, ['hd1080']);
});

test('switching the feature off withdraws the quality and stops listening', () => {
    const settings = { qualityDefaultNormal: 'hd1080' };
    const world = buildFeature(settings);
    world.feature.init();
    world.feature.destroy();
    assert.equal(world.target(), null);
    settings.qualityDefaultNormal = 'hd720';
    world.settingsChanged();
    assert.equal(world.target(), null);
});

test('an embedded player opened in its own tab gets the quality picked for it', () => {
    const world = buildFeature({ qualityDefaultNormal: 'hd1080', qualityDefaultEmbed: 'small' }, '/embed/abc12345678');
    assert.ok([...world.feature.pages].includes('EMBED'), 'a feature kept to watch pages never starts there');
    world.feature.init();
    assert.equal(world.target(), 'small');
});
