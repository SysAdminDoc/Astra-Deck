'use strict';

// The side panel's storage card used to read and serialize all of local
// storage on every local write while it was open.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'sidepanel.js'), 'utf8');

function loadStats() {
    const start = source.indexOf('// Side panel storage stats.');
    const end = source.indexOf('\nasync function renderStorage()', start);
    assert.ok(start > -1 && end > start, 'sidepanel.js must define the storage stats block');
    const sandbox = { SETTINGS_KEY: 'ytSuiteSettings', TextEncoder, Promise, Math, Date, Object, JSON, setTimeout };
    vm.createContext(sandbox);
    vm.runInContext(source.slice(start, end)
        + '\nglobalThis.__api = { readStorageStats, scheduleStorageRedraw };', sandbox);
    return sandbox.__api;
}

const stored = {
    ytSuiteSettings: { sponsorBlock: false, deArrow: false },
    'ytkit-hidden-videos': ['a', 'b', 'c'],
    'ytkit-watch-progress': { big: 'x'.repeat(5000) }
};

function countingArea({ canCount }) {
    const calls = [];
    const area = {
        async get(keys) {
            calls.push(['get', keys === null ? null : [...keys]]);
            if (keys === null) return { ...stored };
            return Object.fromEntries(keys.filter((key) => key in stored).map((key) => [key, stored[key]]));
        }
    };
    if (canCount) {
        area.getKeys = async () => { calls.push(['getKeys']); return Object.keys(stored); };
        area.getBytesInUse = async () => { calls.push(['getBytesInUse']); return 6000; };
    }
    return { area, calls };
}

test('a browser that can count reads only the two keys the card shows', async () => {
    const { readStorageStats } = loadStats();
    const { area, calls } = countingArea({ canCount: true });
    const stats = JSON.parse(JSON.stringify(await readStorageStats(area)));
    assert.equal(stats.keyCount, 3);
    assert.equal(stats.bytes, 6000);
    assert.equal(stats.hidden.length, 3);
    assert.equal(Object.keys(stats.settings).length, 2);
    assert.equal(calls.some(([method, keys]) => method === 'get' && keys === null), false, 'no full read');
    assert.deepEqual(JSON.parse(JSON.stringify(calls.find(([method]) => method === 'get'))),
        ['get', ['ytSuiteSettings', 'ytkit-hidden-videos']]);

    const fallback = countingArea({ canCount: false });
    const counted = await readStorageStats(fallback.area);
    assert.equal(counted.keyCount, 3);
    assert.equal(counted.bytes, Buffer.byteLength(JSON.stringify(stored)));
    assert.deepEqual(JSON.parse(JSON.stringify(fallback.calls)), [['get', null]], 'Firefox and older Chrome keep the full read');
});

test('a burst of writes redraws the card once, then at most once a second', () => {
    const { scheduleStorageRedraw } = loadStats();
    let clock = 10_000;
    const timers = [];
    let renders = 0;
    const render = async () => { renders += 1; };
    const setTimer = (fn, delay) => { timers.push({ fn, delay }); return timers.length; };
    const fire = () => { const timer = timers.shift(); clock += timer.delay; timer.fn(); };

    for (let i = 0; i < 50; i++) scheduleStorageRedraw(render, () => clock, setTimer);
    assert.equal(timers.length, 1, 'fifty writes wait on one redraw');
    assert.equal(timers[0].delay, 0, 'the first one is right away');
    fire();
    assert.equal(renders, 1);

    clock += 200;
    scheduleStorageRedraw(render, () => clock, setTimer);
    scheduleStorageRedraw(render, () => clock, setTimer);
    assert.equal(timers.length, 1);
    assert.equal(timers[0].delay, 800, 'the next one waits out the rest of the second');
    fire();
    assert.equal(renders, 2);
});
