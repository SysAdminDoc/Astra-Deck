'use strict';

// "Ends at": the clock time a video or a playlist finishes at the current
// speed, beside Remaining Time and Show Playlist Duration.

const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeNode, fakeDocument, loadFeature } = require('../helpers/monolith');

require('../../extension/core/date-time.js');
const { formatEndsAt } = globalThis.YTKitCore;

test('the end time follows the locale clock, and names the day once it is tomorrow', () => {
    const now = new Date(2027, 0, 1, 20, 12).getTime();
    // ICU puts a narrow no-break space before PM.
    const plain = (text) => text.replace(/\s/g, ' ');
    assert.equal(plain(formatEndsAt(30 * 60, { now, locale: 'en-US' })), '8:42 PM');
    assert.equal(formatEndsAt(30 * 60, { now, locale: 'de-DE' }), '20:42');
    assert.match(formatEndsAt(5 * 60 * 60, { now, locale: 'en-US' }), /^Sat/, 'past midnight it says which day');
    assert.equal(formatEndsAt(-5, { now, locale: 'de-DE' }), '20:12', 'nothing left ends now');
});

test('Remaining Time adds the end time only with its switch on, and counts the speed', () => {
    const timeDisplay = fakeNode({ tag: 'div', attributes: { class: 'ytp-time-display' } });
    timeDisplay.querySelector = (selector) => timeDisplay.children.find((child) => child.matches(selector)) || null;
    const settings = {};
    const asked = [];
    const feature = loadFeature('remainingTimeDisplay', {
        document: fakeDocument((selector) => (selector === '.ytp-time-display' ? timeDisplay : [])),
        appState: { settings },
        getFeatureById: () => null,
        getMainVideoElement: () => ({ currentTime: 0, duration: 600, playbackRate: 2 }),
        YTKitCore: { formatEndsAt: (seconds) => { asked.push(seconds); return '9:42 PM'; } }
    });

    feature._update();
    assert.equal(timeDisplay.children[0].textContent, '(-5:00)');
    settings.remainingTimeEndsAt = true;
    feature._update();
    assert.equal(timeDisplay.children[0].textContent, '(-5:00 · ends 9:42 PM)');
    assert.deepEqual(asked, [300], 'ten minutes at 2x end in five');
});

test('on the watch page the playlist ends after this video and the rows below it', () => {
    const row = (text, selected = false) => {
        const node = fakeNode({ tag: 'ytd-playlist-panel-video-renderer' });
        node.hasAttribute = (name) => name === 'selected' && selected;
        node.duration = text;
        return node;
    };
    const rows = [row(600), row(600, true), row(300), row(900)];
    const feature = loadFeature('showPlaylistDuration', {
        appState: { settings: { playlistDurationEndsAt: true } },
        isWatchPagePath: () => true,
        YTKitCore: {
            readDurationSeconds: (node) => node.duration
        }
    });
    const video = { duration: 600, currentTime: 200, playbackRate: 1 };
    assert.equal(feature._secondsLeft(rows, video, 2400), 400 + 300 + 900);
    assert.equal(feature._secondsLeft([row(60), row(60)], video, 120), 120, 'no current row counts the whole list');
});
