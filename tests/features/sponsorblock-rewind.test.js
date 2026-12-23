'use strict';

// Two choices about what a skip does to the video around it: whether going back
// into a skipped segment plays it, and whether the skip lands a moment early.
// The player here behaves like <video>: setting currentTime starts a seek, and
// 'seeked' arrives later, with timers able to fire in between.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createSponsorBlockFeature } = require('../../extension/features/sponsorblock');

function watch(segments, settings = {}, { duration = 200 } = {}) {
    const handlers = new Map();
    const timers = new Map();
    let nextTimer = 1;
    let videoId = 'first______';
    let adPlaying = false;
    const priors = ['document', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'MutationObserver']
        .map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
    globalThis.document = {
        addEventListener: (type, fn) => handlers.set(type, fn),
        removeEventListener: (type) => handlers.delete(type),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: () => ({ style: {}, dataset: {}, remove() {}, append() {}, setAttribute() {} }),
    };
    globalThis.setTimeout = (fn, delay) => { timers.set(nextTimer, { fn, delay }); return nextTimer++; };
    globalThis.clearTimeout = (id) => timers.delete(id);
    globalThis.setInterval = () => 0;
    globalThis.clearInterval = () => {};
    globalThis.MutationObserver = class { observe() {} disconnect() {} };

    let time = 0;
    const video = {
        paused: false,
        seeking: false,
        playbackRate: 1,
        duration,
        get currentTime() { return time; },
        set currentTime(value) { time = Math.min(value, duration); this.seeking = true; },
    };
    const appState = { settings: { sponsorBlock: true, sbCat_sponsor: true, sbCat_selfpromo: true, ...settings } };
    const feature = createSponsorBlockFeature({
        appState,
        getMainVideoElement: () => video,
        getMoviePlayerElement: () => ({ classList: { contains: () => adPlaying } }),
        getPlayerProgressBar: () => null,
        getVideoId: () => videoId,
    });
    feature._checkAntiAdblock = () => {};
    feature._refreshZeroAdStatus = async () => {};
    feature._noteAntiAdblockEvent = () => {};
    feature.init();
    feature._videoId = videoId;
    feature._segments = segments.map(([start, end, category = 'sponsor'], index) => ({
        segment: [start, end], category, UUID: `segment-${index}`,
    }));

    const fire = (type) => handlers.get(type)({ type, target: video });
    // Only the skip timer matters, and it's the last one set.
    const runTimers = () => {
        const id = feature._skipTimer;
        const timer = timers.get(id);
        if (!timer) return;
        timers.delete(id);
        timer.fn();
    };
    // Let every seek the feature makes settle, as the browser would.
    const settle = () => {
        for (let turn = 0; turn < 10; turn += 1) {
            if (video.seeking) { video.seeking = false; fire('seeked'); }
            const before = time;
            runTimers();
            if (time === before && !video.seeking) return time;
        }
        throw new Error('the skips never came to rest');
    };
    return {
        feature,
        video,
        appState,
        fire,
        runTimers,
        settle,
        ad(on) { adPlaying = on; },
        // The clock moves without a seek, as it does when an ad ends.
        at(to) { time = to; },
        // How long until it looks for a skip again, or null for never.
        due: () => (feature._skipTimer === null ? null : timers.get(feature._skipTimer).delay),
        go(id) { videoId = id; },
        // Someone drags the bar or presses an arrow key.
        seek(to) { video.currentTime = to; return settle(); },
        // The video plays up to a point, looking for skips on the way.
        play(to) {
            while (time < to) {
                time = Math.min(to, time + 0.25);
                runTimers();
                if (video.seeking) settle();
            }
            return time;
        },
        end() {
            feature._flushCachePersist = () => {};
            feature.destroy();
            for (const [name, descriptor] of priors) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor);
                else delete globalThis[name];
            }
        },
    };
}

function check(name, segments, settings, run, options) {
    test(name, async () => {
        const page = watch(segments, settings, options);
        try { await run(page); } finally { page.end(); }
    });
}

const REWIND = { sbReplayRewound: true };
const SPONSOR = [[20, 40]];

check('normally, going back into a segment skips it again and lands on its end', SPONSOR, {}, (page) => {
    assert.equal(page.seek(20), 40);
    assert.equal(page.seek(30), 40);
});

check('with the switch on, going back into a skipped segment plays it to the end', SPONSOR, REWIND, (page) => {
    assert.equal(page.seek(20), 40, 'the first time it is skipped');
    assert.equal(page.seek(30), 30, 'the second time it stays');
    assert.equal(page.play(39), 39, 'and keeps playing');
    assert.equal(page.seek(25), 25, 'also after another step back inside it');
});

check('a segment that was never skipped is skipped even when you seek into it', SPONSOR, REWIND, (page) => {
    assert.equal(page.seek(30), 40);
});

check('playing up to it from earlier skips it again', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.seek(10);
    assert.ok(page.play(45) >= 40);
    assert.equal(page.feature._rewoundInto.size, 0);
    page.seek(30);
    assert.equal(page.play(35), 35, 'going back into it still plays it');
});

check('stepping back through a segment to something before it is not asking to see it', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.seek(35);
    page.seek(15);
    page.video.currentTime = 19.9;
    page.settle();
    let left = false;
    while (page.video.currentTime < 41) {
        const before = page.video.currentTime;
        page.play(before + 0.25);
        if (page.video.currentTime - before > 5) left = true;
        if (left) break;
    }
    assert.equal(left, true, 'the segment is skipped');
});

check('a timer that fires before the seek settles does not skip', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.play(41);
    page.video.currentTime = 30;
    page.feature._checkSkip();
    assert.equal(page.video.currentTime, 30, 'the browser has not said where the seek went yet');
    assert.equal(page.settle(), 30);
});

check('a segment nested in the one you went back into plays along', [[20, 40], [28, 32, 'selfpromo']], REWIND, (page) => {
    assert.equal(page.seek(20), 40);
    page.seek(25);
    assert.equal(page.play(39), 39);
});

check('a chain of overlapping segments plays as one', [[20, 40], [35, 60, 'selfpromo'], [55, 70]], REWIND, (page) => {
    assert.equal(page.seek(20), 70);
    page.seek(25);
    assert.equal(page.play(69), 69);
});

check('a segment that is not being skipped links nothing together', [[20, 40], [35, 60, 'filler'], [55, 70, 'selfpromo']], REWIND, (page) => {
    page.seek(20);
    page.seek(30);
    assert.equal(page.play(54), 54);
    assert.ok(page.play(56) >= 70, 'the self promotion is skipped');
});

check('changing the speed as a segment comes up is not a seek', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.seek(10);
    page.at(20.1);
    page.fire('ratechange');
    assert.equal(page.settle(), 40);
});

check('nothing is left waiting to skip while a segment plays again', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.seek(30);
    page.fire('playing');
    assert.equal(page.due(), null);
});

check('a segment that starts where the other ends is its own', [[20, 40], [40, 50, 'selfpromo']], REWIND, (page) => {
    assert.equal(page.seek(20), 50, 'both go the first time');
    page.seek(30);
    assert.ok(page.play(41) >= 50, 'only the one you went back into plays');
});

check('the skip out of one segment into the next is not someone rewinding', [[20, 40], [40, 60, 'selfpromo']], REWIND, (page) => {
    page.seek(20);
    page.seek(10);
    assert.ok(page.play(22) >= 60, 'both are skipped again');
});

check('the clock of an ad says nothing about the video', SPONSOR, REWIND, (page) => {
    page.seek(20);
    page.seek(30);
    page.ad(true);
    page.at(0);
    page.fire('seeked');
    page.ad(false);
    page.at(30);
    page.fire('playing');
    assert.equal(page.play(39), 39, 'after the ad the segment plays on');
});

check('another video starts clean', SPONSOR, REWIND, async (page) => {
    page.seek(20);
    page.seek(30);
    page.feature._fetchSegments = async () => [{ segment: [20, 40], category: 'sponsor', UUID: 'segment-0' }];
    page.go('second_____');
    await page.feature._loadForVideo();
    assert.equal(page.seek(30), 40);
});

// ── Landing early ───────────────────────────────────────────────────────────

const lands = (name, segments, early, from, expected, options) => check(name, segments, { sbLandEarly: early }, (page) => {
    assert.equal(page.seek(from), expected);
    const next = Math.min(expected + 0.5, options?.duration ?? 200);
    assert.equal(page.play(next), next, 'the moment before the end plays instead of being skipped again');
}, options);

lands('off, a skip lands on the segment\'s end', SPONSOR, 0, 20, 40);
lands('two seconds early', SPONSOR, 2, 20, 38);
lands('half a second early', SPONSOR, 0.5, 20, 39.5);
lands('a short segment plays half of itself at most', [[20, 22]], 3, 20, 21);
lands('a segment right behind it leaves no word to catch', [[20, 40], [40, 60, 'selfpromo']], 2, 20, 58);
lands('a segment overlapping its end neither', [[20, 40], [35, 60, 'selfpromo']], 2, 20, 58);
lands('one well behind it changes nothing', [[20, 40], [45, 60, 'selfpromo']], 2, 20, 38);
lands('one of a kind that is not skipped changes nothing', [[20, 40], [40, 60, 'filler']], 2, 20, 38);
lands('an outro that runs to the end of the video goes completely', [[180, 199.8]], 3, 180, 199.8, { duration: 200 });

check('half a second between two segments is not worth landing early for', [[20, 40], [40.5, 60, 'selfpromo']], { sbLandEarly: 2 }, (page) => {
    assert.equal(page.seek(20), 40);
    assert.equal(page.play(41), 58);
});

check('after landing early nothing is due until the next segment', [[20, 40], [100, 110]], { sbLandEarly: 2 }, (page) => {
    assert.equal(page.seek(20), 38);
    assert.ok(page.due() >= 2000);
});

check('the next segment is one the viewer picked, so its first word counts', [[20, 40], [40, 60, 'selfpromo']], { sbLandEarly: 2 }, (page) => {
    page.feature._keepSegment(page.feature._segments[1]);
    assert.equal(page.seek(20), 38);
});

check('a setting from an older copy without the slider lands on the end', SPONSOR, { sbLandEarly: undefined }, (page) => {
    assert.equal(page.seek(20), 40);
});

check('both together: early out, back in, and it plays', SPONSOR, { ...REWIND, sbLandEarly: 3 }, (page) => {
    assert.equal(page.seek(20), 37);
    assert.equal(page.seek(25), 25);
    assert.equal(page.play(41), 41);
});
