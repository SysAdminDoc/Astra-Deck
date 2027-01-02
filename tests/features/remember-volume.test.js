'use strict';

// Remember Volume on a Short opened from a watch page without a reload. A
// signed-out probe on 2027-01-01 found the watch player's <video> first on
// the page there, ahead of the Short on screen, so a first-match lookup set
// and saved the volume of a video nobody was watching.

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../extension/core/player');
const { loadFeature } = require('../helpers/monolith');

const { getMainVideoElement } = globalThis.YTKitCore;

function page(pathname) {
    const watchVideo = { id: 'watch', volume: 0.3 };
    const reelVideo = { id: 'reel', volume: 0.3 };
    const players = { '#movie_player': { id: 'movie_player' }, '#shorts-player': { id: 'shorts-player' } };
    const listeners = new Map();
    const document = {
        location: { pathname },
        querySelector(selector) {
            if (selector === 'video' || selector === 'video.html5-main-video' || selector === '#movie_player video') return watchVideo;
            if (selector === 'ytd-reel-video-renderer[is-active] video' || selector === '#shorts-player video') {
                return pathname.startsWith('/shorts/') ? reelVideo : null;
            }
            return players[selector] || null;
        },
        addEventListener: (type, fn) => listeners.set(type, fn),
        removeEventListener: (type) => listeners.delete(type),
    };
    return { document, watchVideo, reelVideo, listeners };
}

test('on a Short the main video is the reel on screen, on a watch page the watch player', () => {
    assert.equal(getMainVideoElement(page('/shorts/cx_R8_5d94M').document).id, 'reel');
    assert.equal(getMainVideoElement(page('/watch').document).id, 'watch');
});

test('Remember Volume sets and saves the Short on screen, never the hidden watch player', () => {
    const { document, watchVideo, reelVideo, listeners } = page('/shorts/cx_R8_5d94M');
    const timers = [];
    const saved = [];
    const appState = { settings: { rememberVolumeLevel: 80 } };
    const feature = loadFeature('rememberVolume', {
        document,
        appState,
        settingsManager: { save: (settings) => saved.push(settings.rememberVolumeLevel) },
        getMainVideoElement: () => getMainVideoElement(document),
        isShortsPagePath: () => true,
        VolumeCurveController: null,
        setTimeout: (fn) => { timers.push(fn); return timers.length; },
        clearTimeout: () => {},
    });
    feature.init();
    timers.forEach((fn) => fn());
    assert.equal(reelVideo.volume, 0.8);
    assert.equal(watchVideo.volume, 0.3, 'the hidden watch video is left alone');

    watchVideo.volume = 0.1;
    listeners.get('volumechange')({ target: watchVideo });
    assert.deepEqual(saved, [], 'a change on the hidden player is not a choice to remember');

    reelVideo.volume = 0.45;
    listeners.get('volumechange')({ target: reelVideo });
    assert.deepEqual(saved, [45]);
    feature.destroy();
});
