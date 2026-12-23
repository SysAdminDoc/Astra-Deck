'use strict';

// The Watch Time Tracker counted and never showed the count: the text it built
// for the settings panel had no caller.

const test = require('node:test');
const assert = require('node:assert/strict');
require('../../extension/core/date-time');
const { loadDeclarations, loadFeature } = require('../helpers/monolith');

const KEY = 'ytkit-watch-time';
const DAY_MS = 24 * 60 * 60 * 1000;

function world(t, stored) {
    t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: new Date(2026, 11, 23, 12, 0, 0) });
    const store = new Map(stored ? [[KEY, stored]] : []);
    const writes = { ok: true };
    const video = { paused: false, ended: false };
    const { formatLocalDateKey, sanitizeWatchTimeStats } = loadDeclarations([
        'isPlainObject', 'formatLocalDateKey', 'STORAGE_CAPS', 'VIDEO_ID_PATTERN', 'normalizeTakeoutWatchTitle', 'extractTakeoutVideoId', 'isSafeObjectKey',
        'UNSAFE_OBJECT_KEYS', 'sanitizeWatchTimeImportedEntries', 'sanitizeWatchTimeStats'
    ], { Date, URL });
    const tracker = loadFeature('watchTimeTracker', {
        STORAGE_KEYS: { watchTime: KEY },
        StorageManager: {
            get: (key, fallback) => (store.has(key) ? structuredClone(store.get(key)) : fallback),
            set: (key, value) => { store.set(key, structuredClone(value)); },
            setSync: async (key, value) => { store.set(key, structuredClone(value)); return { ok: writes.ok }; }
        },
        document: { querySelector: () => video },
        window: { addEventListener() {}, removeEventListener() {} },
        Date,
        setInterval: (...args) => setInterval(...args),
        clearInterval: (id) => clearInterval(id),
        formatLocalDateKey,
        sanitizeWatchTimeStats,
        formatDuration: globalThis.YTKitCore.formatDuration,
        t: (_key, fallback) => fallback
    });
    const day = (back) => formatLocalDateKey(new Date(Date.now() - back * DAY_MS));
    return { tracker, store, writes, video, day, play: (seconds) => { for (let i = 0; i < seconds / 10; i++) t.mock.timers.tick(10000); } };
}

const rounded = (totals) => Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, Math.round(value)]));

test('the totals cover today, the last seven days and all time', (t) => {
    const { tracker, day } = world(t);
    assert.deepEqual({ ...tracker.totals() }, { today: 0, week: 0, total: 0 });
    tracker._invalidateStatsCache({ days: { [day(0)]: 60, [day(6)]: 600, [day(7)]: 9000 }, total: 99999 });
    assert.deepEqual({ ...tracker.totals() }, { today: 60, week: 660, total: 99999 }, 'the eighth day back is only in all time');
    assert.equal(tracker._formatDuration(0), '0m', 'nothing watched is a number, not a blank');
});

test('a playing video moves the totals and repaints the card', (t) => {
    const { tracker, play, video } = world(t);
    let paints = 0;
    tracker._onTotals = () => { paints++; };
    tracker.init();
    play(130);
    assert.deepEqual(rounded(tracker.totals()), { today: 120, week: 120, total: 120 });
    assert.equal(paints, 13);
    video.paused = true;
    play(20);
    assert.deepEqual(rounded(tracker.totals()), { today: 120, week: 120, total: 120 });
    tracker._invalidateStatsCache({ days: {}, total: 500 });
    assert.equal(paints, 16, 'another tab\'s count repaints too');
    tracker.destroy();
});

test('reset clears everything, and Undo brings it back with what played since', async (t) => {
    const start = { days: {}, total: 5000, imported: { x: { dayKey: '2026-12-22', watchedAt: '2026-12-22T10:00:00.000Z', seconds: 40 } } };
    const { tracker, store, play, day } = world(t, start);
    tracker.init();
    play(50);
    assert.equal(Math.round(tracker.totals().total), 5040);
    const undo = await tracker.reset();
    assert.deepEqual({ ...tracker.totals() }, { today: 0, week: 0, total: 0 });
    assert.equal(store.get(KEY).total, 0);
    assert.deepEqual(Object.keys(store.get(KEY).imported || {}), [], 'imported history goes with it');
    play(20);
    await undo();
    assert.deepEqual(rounded(tracker.totals()), { today: 60, week: 60, total: 5060 });
    assert.equal(Math.round(store.get(KEY).days[day(0)]), 60);
    play(60);
    tracker.destroy();
    assert.equal(Math.round(store.get(KEY).total), 5120, 'nothing is counted twice afterwards');
});

test('a reset that could not be saved keeps the numbers and offers no undo', async (t) => {
    const { tracker, writes, day } = world(t);
    tracker._invalidateStatsCache({ days: { [day(0)]: 90 }, total: 90 });
    writes.ok = false;
    assert.equal(await tracker.reset(), null);
    assert.deepEqual({ ...tracker.totals() }, { today: 90, week: 90, total: 90 });
});
