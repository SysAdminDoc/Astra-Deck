'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature } = require('../helpers/monolith');

const video = () => ({ tagName: 'VIDEO', preservesPitch: true });

function page(videos) {
    const listeners = [];
    return {
        listeners,
        querySelectorAll: (selector) => (selector === 'video' ? videos : []),
        addEventListener: (type, fn, capture) => { listeners.push({ type, fn, capture }); },
        removeEventListener: (type, fn, capture) => {
            const at = listeners.findIndex((one) => one.type === type && one.fn === fn && one.capture === capture);
            if (at !== -1) listeners.splice(at, 1);
        },
        fire(type, target) { for (const one of listeners) if (one.type === type) one.fn({ target }); }
    };
}

test('the pitch follows the speed on the videos of the page and on players added later', () => {
    const videos = [video(), video()];
    const document = page(videos);
    const feature = loadFeature('pitchFollowsSpeed', { document });
    feature.init();
    assert.deepEqual(videos.map((one) => one.preservesPitch), [false, false]);
    // Media events don't bubble, so only a capturing listener hears them.
    assert.equal(document.listeners.every((one) => one.capture === true), true);

    const preview = video();
    videos.push(preview);
    document.fire('loadstart', preview);
    assert.equal(preview.preservesPitch, false);

    // The page puts it back, for instance along with a new speed.
    preview.preservesPitch = true;
    document.fire('ratechange', preview);
    assert.equal(preview.preservesPitch, false);

    const image = { tagName: 'IMG' };
    document.fire('loadstart', image);
    assert.equal('preservesPitch' in image, false);
});

test('switching it off gives every video its own pitch back and stops listening', () => {
    const videos = [video()];
    const document = page(videos);
    const feature = loadFeature('pitchFollowsSpeed', { document });
    feature.init();
    feature.destroy();
    assert.equal(videos[0].preservesPitch, true);
    assert.equal(document.listeners.length, 0);
});
