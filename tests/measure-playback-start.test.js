'use strict';

// scripts/measure-playback-start.js times first frames with the zero-ad
// ruleset on and off. Its numbers decide whether rules get dropped, so the
// summary math is pinned here.

const test = require('node:test');
const assert = require('node:assert/strict');

const { adPlayback, summarize, median, parseArgs, DEFAULT_VIDEOS } = require('../scripts/measure-playback-start.js');

test('the summary keeps timeouts out of the medians and reports the rules\' cost', () => {
    assert.equal(median([5, 1, 3]), 3);
    assert.equal(median([4, 1, 3, 2]), 2.5);
    assert.equal(median([]), null);

    const summary = summarize([
        { lane: 'rules-on', firstFrameMs: 1200, adSeen: true, timedOut: false },
        { lane: 'rules-on', firstFrameMs: 1400, adSeen: false, timedOut: false },
        { lane: 'rules-on', firstFrameMs: null, adSeen: false, timedOut: true },
        { lane: 'rules-off', firstFrameMs: 1000, adSeen: false, timedOut: false },
        { lane: 'rules-off', firstFrameMs: 1100, adSeen: false, timedOut: false }
    ]);
    assert.deepEqual(summary.lanes['rules-on'], { trials: 3, timeouts: 1, adsSeen: 1, medianMs: 1300 });
    assert.deepEqual(summary.lanes['rules-off'], { trials: 2, timeouts: 0, adsSeen: 0, medianMs: 1050 });
    assert.equal(summary.rulesCostMs, 250);
    assert.equal(summary.rulesCostWithUblockMs, null, 'no uBlock lanes, no uBlock cost');
    assert.equal(summarize([
        { lane: 'rules-on-with-ublock', firstFrameMs: 3000, timedOut: false },
        { lane: 'rules-off-with-ublock', firstFrameMs: 2900, timedOut: false }
    ]).rulesCostWithUblockMs, 100);

    assert.equal(DEFAULT_VIDEOS.length, 10);
    assert.equal(parseArgs([]).runs, 3);
    assert.throws(() => parseArgs(['--videos', 'short']), /11-character/);
    assert.throws(() => parseArgs(['--runs', '0']), /at least 1/);
    assert.equal(parseArgs([]).offFirst, false);
    assert.equal(parseArgs(['--off-first']).offFirst, true);
});

test('an ad that plays 6 s of media over 20 s of clock reads as a 0.3 rate', () => {
    const crawl = adPlayback({ first: { ms: 1000, media: 0.5 }, last: { ms: 21000, media: 6.5 }, duration: 15.02 });
    assert.deepEqual(crawl, { wallSeconds: 20, mediaSeconds: 6, rate: 0.3, duration: 15 });
    assert.equal(adPlayback({ first: { ms: 0, media: 0 }, last: { ms: 500, media: 0.5 } }).rate, null, 'too short to rate');
    assert.equal(adPlayback(null), null);
});
