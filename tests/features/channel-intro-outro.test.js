'use strict';

// The feature could skip saved times, but nothing on the page could save one.

const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/url.js');
const { createChannelIntroOutroFeature, nextSkip } = require('../../extension/features/channel-intro-outro/index.js');

const base = { time: 0, duration: 600, intro: 20, outro: 30, introDone: false, outroDone: false };

test('what to skip, and when to leave the video alone', () => {
    assert.deepEqual(nextSkip(base), { part: 'intro', to: 20 });
    assert.equal(nextSkip({ ...base, time: 20 }), null);
    assert.equal(nextSkip({ ...base, time: 5, introDone: true }), null, 'rewinding into the intro plays it');
    assert.deepEqual(nextSkip({ ...base, time: 570 }), { part: 'outro', to: 600 });
    assert.equal(nextSkip({ ...base, time: 580, outroDone: true }), null);
    assert.equal(nextSkip({ ...base, duration: Infinity }), null, 'a live stream');
    assert.equal(nextSkip({ ...base, duration: 45 }), null, 'a video shorter than both together');
    assert.equal(nextSkip({ ...base, intro: 0, outro: 0 }), null);
});

function world(t) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const document = fakeTreeDocument();
    const { createElement } = document;
    const box = { top: 100, bottom: 130, left: 40, width: 320, height: 150 };
    document.createElement = (tag) => Object.assign(createElement.call(document, tag), { getBoundingClientRect: () => box });
    const page = { id: 'aaaaaaaaaaa', href: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' };
    const window = { location: { get href() { return page.href; } }, innerHeight: 900, innerWidth: 1400, scrollX: 0, scrollY: 0 };
    const before = { document: globalThis.document, window: globalThis.window };
    Object.assign(globalThis, { document, window });
    t.after(() => Object.assign(globalThis, before));

    const make = (tag, id, ...children) => {
        const node = document.createElement(tag);
        if (id) node.id = id;
        node.append(...children);
        return node;
    };
    const link = make('a');
    const metadata = make('ytd-watch-metadata', '', make('ytd-video-owner-renderer', '', make('div', 'upload-info', make('div', 'channel-name', link))));
    document.body.append(metadata);
    const video = make('video');
    Object.assign(video, { currentTime: 0, duration: 600, closest: () => null });

    const settings = {};
    const saves = [];
    const rules = new Map();
    const feature = createChannelIntroOutroFeature({
        addNavigateRule: (id, rule) => rules.set(id, rule),
        removeNavigateRule: (id) => rules.delete(id),
        isWatchPagePath: () => true,
        getVideoId: () => page.id,
        getMainVideoElement: () => video,
        channelSettingsKey: globalThis.YTKitCore.channelSettingsKey,
        getSettings: () => settings,
        saveSettings: (next) => saves.push(structuredClone(next.perChannelIntroOutroData))
    });
    const show = (channel, id, ownerId = id) => {
        page.id = id;
        page.href = `https://www.youtube.com/watch?v=${id}`;
        link.setAttribute('href', channel);
        metadata.setAttribute('video-id', ownerId);
        Object.assign(video, { currentTime: 0, duration: 600 });
    };
    const arrive = (...where) => {
        show(...where);
        for (const rule of rules.values()) rule();
        t.mock.timers.tick(1200);
    };
    const at = (seconds) => { video.currentTime = seconds; video.dispatchEvent({ type: 'timeupdate' }); return video.currentTime; };
    const chip = () => document.querySelector('.ytkit-io-chip');
    const press = (label) => document.querySelectorAll('.ytkit-io-button').find((node) => node.textContent === label && !node.hidden)
        .dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    const open = () => chip().dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    feature.init();
    return { document, feature, settings, saves, video, arrive, at, chip, open, press, metadata, tick: (ms) => t.mock.timers.tick(ms) };
}

test('times set from the button beside the channel name skip that channel\'s next video and no other', (t) => {
    const { document, saves, video, arrive, at, chip, open, press } = world(t);
    arrive('/@first', 'aaaaaaaaaaa');
    assert.equal(chip().textContent, 'Skip intro/outro');
    assert.equal(at(3), 3, 'nothing set, nothing skipped');

    open();
    assert.equal(chip().getAttribute('aria-expanded'), 'true');
    video.currentTime = 12.7;
    press('Skip up to here');
    video.currentTime = 560;
    press('Skip from here on');
    assert.deepEqual(Object.keys(saves.at(-1)), ['/@first']);
    assert.equal(saves.at(-1)['/@first'].introSec, 12);
    assert.equal(saves.at(-1)['/@first'].outroSec, 40);
    assert.equal(chip().textContent, 'Skips first 12 s, last 40 s');
    assert.equal(at(565), 565, 'setting a number is not a request to jump');

    arrive('/@second', 'bbbbbbbbbbb');
    assert.equal(document.querySelector('.ytkit-io-panel'), null, 'the form closes with the page it was for');
    assert.equal(chip().textContent, 'Skip intro/outro');
    assert.equal(at(1), 1);
    assert.equal(at(590), 590);

    arrive('/@first', 'ccccccccccc');
    assert.equal(at(0.3), 12);
    assert.equal(at(4), 4, 'going back into the intro plays it');
    assert.equal(at(561), 600);
});

test('until the page names the new channel, the last one\'s times are not used', (t) => {
    const { settings, metadata, arrive, at, chip, tick } = world(t);
    settings.perChannelIntroOutroData = { '/@first': { introSec: 15, outroSec: 0 } };
    arrive('/@first', 'bbbbbbbbbbb', 'aaaaaaaaaaa');
    assert.equal(chip(), null);
    assert.equal(at(1), 1);
    metadata.setAttribute('video-id', 'bbbbbbbbbbb');
    metadata.querySelector('a').setAttribute('href', '/@second');
    tick(1000);
    assert.equal(chip().textContent, 'Skip intro/outro');
    assert.equal(at(2), 2);
});

test('each time clears on its own, an ad is left alone, and turning it off tidies up', (t) => {
    const { document, feature, settings, saves, video, arrive, at, chip, open, press } = world(t);
    settings.perChannelIntroOutroData = { '/@first': { introSec: 15, outroSec: 25 } };
    arrive('/@first', 'aaaaaaaaaaa');
    video.closest = () => ({});
    assert.equal(at(1), 1);
    video.closest = () => null;
    assert.equal(at(1), 15);

    open();
    press('Clear');
    assert.equal(chip().textContent, 'Skips last 25 s');
    press('Clear');
    assert.equal(chip().textContent, 'Skip intro/outro');
    assert.deepEqual(saves.at(-1), {}, 'nothing left to remember about the channel');

    feature.destroy();
    assert.equal(chip(), null);
    assert.equal(document.querySelector('.ytkit-io-panel'), null);
    assert.equal(video.listeners.get('timeupdate').size, 0);
});
