'use strict';

// Resume Playback runs its restore after an await, and YouTube reuses one
// <video> element across navigations. A restore that was still waiting for the
// player when the user moved on used to seek the next video to the old one's
// saved spot, and an init that resolved after a newer one installed a second
// pagehide listener that destroy never removed.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFeature } = require('../helpers/monolith');

const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';

function listenerTarget() {
    const listeners = new Map();
    return {
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
        fire(type) { for (const fn of [...(listeners.get(type) || [])]) fn(); },
        count(type) { return listeners.get(type)?.size || 0; }
    };
}

function harness(saved) {
    const timers = new Map();
    let nextTimer = 1;
    const intervals = new Set();
    const loads = [];
    const writes = [];
    const storageListeners = new Set();
    const location = { href: `https://www.youtube.com/watch?v=${A}` };
    const video = Object.assign(listenerTarget(), { readyState: 0, currentTime: 0, duration: 600 });
    const win = listenerTarget();
    let navigate = null;
    const feature = loadFeature('resumePlayback', {
        URL,
        location,
        window: win,
        document: { querySelector: (selector) => (selector === 'video' ? video : null) },
        setTimeout: (fn) => { const id = nextTimer++; timers.set(id, fn); return id; },
        clearTimeout: (id) => { timers.delete(id); },
        setInterval: () => { const id = nextTimer++; intervals.add(id); return id; },
        clearInterval: (id) => { intervals.delete(id); },
        VIDEO_ID_PATTERN: /^[A-Za-z0-9_-]{11}$/,
        isSafeObjectKey: (key) => !['__proto__', 'constructor', 'prototype'].includes(key),
        StorageManager: {
            get: () => new Promise((resolve) => loads.push(() => resolve(saved))),
            set: async (key, value) => { writes.push({ key, value: JSON.parse(JSON.stringify(value)) }); }
        },
        onStorageChanged: (listener) => {
            storageListeners.add(listener);
            return () => { storageListeners.delete(listener); };
        },
        addNavigateRule: (_id, fn) => { navigate = fn; },
        removeNavigateRule: () => { navigate = null; }
    });
    const runTimers = () => {
        const due = [...timers.entries()];
        timers.clear();
        for (const [, fn] of due) fn();
    };
    const settle = () => new Promise((resolve) => setImmediate(resolve));
    // What chrome.storage reports to this tab when another tab saves.
    const otherTabSaved = (oldValue, newValue) => {
        for (const listener of [...storageListeners]) {
            listener({ changes: { ytkit_resume_positions: { oldValue, newValue } }, source: 'chrome-storage' });
        }
    };
    // Closing or leaving the tab samples the player and saves at once.
    const leavePage = async () => {
        win.fire('pagehide');
        await settle();
        return writes.at(-1)?.value;
    };
    return {
        feature, timers, intervals, loads, writes, storageListeners, location, video, win,
        runTimers, settle, otherTabSaved, leavePage, navigate: () => navigate?.()
    };
}

test('a restore still waiting for the player never seeks the video that replaced it', async () => {
    const h = harness({ [A]: { time: 123, ts: 1 }, [B]: { time: 40, ts: 1 } });
    h.feature._initialized = true;
    const init = h.feature.init();
    h.loads.shift()();
    await init;

    h.runTimers();
    await h.settle();
    assert.equal(h.video.count('loadeddata'), 1, 'the restore for A waits on the player');

    h.location.href = `https://www.youtube.com/watch?v=${B}`;
    h.navigate();
    assert.equal(h.video.count('loadeddata'), 0, 'navigating cancels the wait for A');
    h.runTimers();
    await h.settle();
    h.video.fire('loadeddata');
    await h.settle();
    assert.equal(h.video.currentTime, 40, 'B resumes at its own saved spot, not at A\'s 123 s');

    h.feature._initialized = false;
    h.feature.destroy();
});

test('an init superseded during its load installs nothing, and destroy leaves nothing behind', async () => {
    const h = harness({ [A]: { time: 123, ts: 1 } });
    h.feature._initialized = true;
    const first = h.feature.init();
    h.feature._initialized = false;
    h.feature.destroy();
    h.feature._initialized = true;
    const second = h.feature.init();
    h.loads.shift()();
    h.loads.shift()();
    await Promise.all([first, second]);
    assert.equal(h.win.count('pagehide'), 1, 'only the newest init installs a pagehide listener');
    assert.equal(h.storageListeners.size, 1, 'and one storage listener');

    h.runTimers();
    await h.settle();
    h.feature._initialized = false;
    h.feature.destroy();
    assert.equal(h.win.count('pagehide'), 0, 'destroy removes the listener');
    assert.equal(h.storageListeners.size, 0, 'and stops watching storage');
    assert.equal(h.video.count('loadeddata'), 0, 'destroy cancels a pending player wait');
    assert.equal(h.timers.size, 0, 'no restore timer survives destroy');
    assert.equal(h.intervals.size, 0, 'no save interval survives destroy');
    h.video.fire('loadeddata');
    await h.settle();
    assert.equal(h.video.currentTime, 0, 'nothing seeks after destroy');
});

async function startOn(saved) {
    const h = harness(saved);
    h.feature._initialized = true;
    const init = h.feature.init();
    h.loads.shift()();
    await init;
    return h;
}

test("a position another tab saved survives this tab's next save", async () => {
    // Every tab writes its whole map. One that loaded before another tab saved
    // used to write its own copy back, and the other tab's video lost its spot.
    const atLoad = { [A]: { time: 123, ts: 1000 } };
    const h = await startOn(atLoad);

    h.otherTabSaved(atLoad, { ...atLoad, [B]: { time: 40, ts: 2000 } });

    h.video.currentTime = 200;
    const saved = await h.leavePage();
    assert.equal(saved?.[B]?.time, 40, "the other tab's spot in B is still stored");
    assert.equal(saved[A].time, 200, "next to this tab's own spot in A");
});

test('the newer of two positions for one video wins, whichever tab sampled it', async () => {
    const atLoad = { [B]: { time: 40, ts: 1000 } };
    const h = await startOn(atLoad);

    // This tab plays A to 200 s and saves.
    h.video.currentTime = 200;
    const first = await h.leavePage();
    assert.equal(first[A].time, 200);
    // It moves on to B, so A is no longer the video it samples.
    h.location.href = `https://www.youtube.com/watch?v=${B}`;
    h.video.currentTime = 300;

    // A tab that sampled A before this one did saves its older copy.
    h.otherTabSaved(first, { ...first, [A]: { time: 50, ts: first[A].ts - 5000 } });
    assert.equal((await h.leavePage())[A].time, 200, 'an older copy does not replace a newer spot');

    // A tab that watched A after this one did saves a later spot.
    const before = h.writes.at(-1).value;
    h.otherTabSaved(before, { ...before, [A]: { time: 555, ts: before[A].ts + 5000 } });
    assert.equal((await h.leavePage())[A].time, 555, 'a newer copy does');
});

test('a video another tab finished stops resuming here, unless this tab watched it later', async () => {
    const atLoad = { [A]: { time: 123, ts: 1000 }, [B]: { time: 40, ts: 2000 } };
    const h = await startOn(atLoad);

    // This tab is partway through A. Another tab, holding the copies from
    // load, plays both videos to the end and drops them.
    h.video.currentTime = 200;
    await h.leavePage();
    h.otherTabSaved(atLoad, {});

    const saved = await h.leavePage();
    assert.equal(saved[B], undefined, 'B was finished over there and is not put back');
    assert.equal(saved[A]?.time, 200, 'A was sampled here after the copy that tab dropped');
});

test("a video this tab just finished isn't brought back by another tab's older copy", async () => {
    // Dropping a finished video is saved at most once a minute. A tab that had
    // taken this tab's spot in before then still carried it in its next save,
    // and this tab took it back as if it were new.
    const C = 'CCCCCCCCCCC';
    const h = await startOn({});
    h.video.currentTime = 200;
    const first = await h.leavePage();
    assert.equal(first[A].time, 200);

    // A plays to its end here, and autoplay moves on to B.
    h.video.currentTime = 595;
    h.feature._savePosition();
    h.location.href = `https://www.youtube.com/watch?v=${B}`;
    h.video.currentTime = 30;

    h.otherTabSaved(first, { ...first, [C]: { time: 40, ts: first[A].ts + 1 } });
    const saved = await h.leavePage();
    assert.equal(saved[A], undefined, 'A was finished here and stays finished');
    assert.equal(saved[C]?.time, 40, "the other tab's own spot is kept");
    assert.equal(saved[B]?.time, 30);

    // Someone starts A again in another tab afterwards. That spot is new.
    const before = h.writes.at(-1).value;
    h.otherTabSaved(before, { ...before, [A]: { time: 77, ts: Date.now() + 5000 } });
    assert.equal((await h.leavePage())[A]?.time, 77, 'a spot sampled after the finish counts');
});
