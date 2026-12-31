'use strict';

// scripts/measure-playback-start.js times first frames with the zero-ad
// ruleset on and off. Its numbers decide whether rules get dropped, so the
// summary math is pinned here.

const test = require('node:test');
const assert = require('node:assert/strict');

const { summarize, median, parseArgs, DEFAULT_VIDEOS } = require('../scripts/measure-playback-start.js');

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

    assert.equal(DEFAULT_VIDEOS.length, 10);
    assert.equal(parseArgs([]).runs, 3);
    assert.throws(() => parseArgs(['--videos', 'short']), /11-character/);
    assert.throws(() => parseArgs(['--runs', '0']), /at least 1/);
});
