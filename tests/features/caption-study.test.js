'use strict';

// Caption Study Mode: the lines it pauses on, the pause clock, and the
// Replay line button. Selectable Second Subtitles is at the end.

const test = require('node:test');
const assert = require('node:assert/strict');
const subtitles = require('../../extension/features/subtitles/index.js');

const { buildStudyLines, createCaptionStudyController, createCaptionStudyRuntime, createDualLanguageSubtitlesRuntime } = subtitles;

test('written cues pause at their end, or where an overlapping next cue starts, and skip sound labels', () => {
    const lines = buildStudyLines([
        { start: 4, end: 6.5, text: 'Second line' },
        { start: 1, end: 4.5, text: 'First line' },
        { start: 7, end: 9, text: '[Music]' },
        { start: 9, end: 9.1, text: '♪ ♪' },
        { start: 10, end: 12, text: 'Third line' },
        { start: 12, end: null, text: 'Last line with no end' }
    ]);
    assert.deepEqual(lines.map((line) => [line.start, line.pauseAt]), [[1, 4], [4, 6.5], [10, 12]]);
});

test('a line too short to read joins the next one, and lines that start together are one pause', () => {
    const lines = buildStudyLines([
        { start: 1, end: 1.3, text: 'Oh.' },
        { start: 1.4, end: 3, text: 'Wait a second.' },
        { start: 5, end: 7, text: 'Top row' },
        { start: 5, end: 7.5, text: 'bottom row' }
    ]);
    assert.deepEqual(lines.map((line) => [line.start, line.pauseAt, line.text]), [
        [1, 3, 'Oh. Wait a second.'],
        [5, 7.5, 'Top row bottom row']
    ]);
});

// Auto-generated cues stay up for two or three lines, so their ends are no
// use. Word starts are: a phrase ends at a gap, and the pause comes just
// before the next word.
test('auto-generated tracks pause in the gaps between phrases, from word timings', () => {
    const lines = buildStudyLines([
        { start: 0, end: 6, text: 'so today we', words: [{ text: 'so', start: 0 }, { text: 'today', start: 0.3 }, { text: 'we', start: 0.7 }] },
        { start: 1, end: 8, text: 'look at', words: [{ text: 'look', start: 1 }, { text: 'at', start: 1.3 }] },
        { start: 4, end: 10, text: 'verbs and', words: [{ text: 'verbs', start: 4 }, { text: 'and', start: 4.4 }] },
        { start: 4.8, end: 11, text: 'nouns' }
    ]);
    assert.deepEqual(lines.map((line) => line.text), ['so today we look at', 'verbs and nouns']);
    assert.equal(lines[0].start, 0);
    assert.equal(lines[0].pauseAt, 1.3 + 1.2, 'a long silence pauses soon after the last word, not just before the next');
    assert.equal(lines[1].start, 4);
    assert.ok(Math.abs(lines[1].pauseAt - 6) < 1e-9);
});

// A video clock that only moves when the test says so, and a timer queue
// that runs only when flushed. Wall time and media time are separate.
function clock({ time = 0, rate = 1, paused = false } = {}) {
    const timers = [];
    const media = {
        t: time, r: rate, isPaused: paused, pauses: 0, plays: 0, seeks: [],
        time: () => media.t,
        rate: () => media.r,
        paused: () => media.isPaused,
        pause() { media.isPaused = true; media.pauses += 1; },
        play() { media.isPaused = false; media.plays += 1; },
        seek(seconds) { media.t = seconds; media.seeks.push(seconds); }
    };
    let suspended = false;
    const controller = createCaptionStudyController({
        media,
        isSuspended: () => suspended,
        setTimeout: (fn, ms) => { const entry = { fn, ms }; timers.push(entry); return entry; },
        clearTimeout: (entry) => { const at = timers.indexOf(entry); if (at >= 0) timers.splice(at, 1); }
    });
    return {
        media, controller, timers,
        suspend(value) { suspended = value; },
        // Plays to `time`, runs what's due and sends a timeupdate.
        playTo(time) {
            media.t = time;
            for (const entry of timers.splice(0)) entry.fn();
            if (!media.isPaused) controller.handle('timeupdate');
        }
    };
}

const LINES = [
    { start: 1, pauseAt: 2, text: 'A' },
    { start: 2, pauseAt: 3, text: 'B' },
    { start: 5, pauseAt: 6, text: 'C' }
];

test('the clock pauses once at each line, and pressing play goes on to the next line', () => {
    const page = clock({ time: 0.5 });
    page.controller.setLines(LINES);
    page.playTo(1.9);
    assert.equal(page.media.pauses, 0);
    page.playTo(2.0);
    assert.equal(page.media.pauses, 1, 'paused at the end of A');
    page.media.play();
    page.controller.handle('play');
    page.playTo(2.01);
    page.playTo(2.5);
    assert.equal(page.media.pauses, 1, 'resuming right after the pause does not pause on A again');
    page.playTo(3.0);
    assert.equal(page.media.pauses, 2, 'then B pauses');
});

test('Replay after a pause on a shared boundary replays the line just heard and pauses at its end again', () => {
    const page = clock({ time: 1.5 });
    page.controller.setLines(LINES);
    page.playTo(2.03);
    assert.equal(page.media.pauses, 1);
    assert.equal(page.controller.replay(), true);
    assert.deepEqual(page.media.seeks, [1], 'A starts at 1, B would have been 2');
    page.controller.handle('seeked');
    page.playTo(1.5);
    page.playTo(2.0);
    assert.equal(page.media.pauses, 2, 'A paused again');
    assert.deepEqual(page.controller.state().last, 0);
});

test('a stall or a rate change never makes the pause early, and a missed pause is skipped, not made late', () => {
    const page = clock({ time: 1 });
    page.controller.setLines(LINES);
    page.playTo(1.2);
    // Stalled: wall time passes, media time doesn't.
    for (let i = 0; i < 5; i += 1) page.playTo(1.2);
    assert.equal(page.media.pauses, 0);
    page.media.r = 2;
    page.controller.handle('ratechange');
    assert.ok(page.timers[0].ms <= 400, `at 2x the wake-up comes sooner (${page.timers[0].ms} ms)`);
    page.playTo(2.0);
    assert.equal(page.media.pauses, 1);
    page.media.play();
    // The tab slept through B's end by more than the grace.
    page.playTo(4.5);
    assert.equal(page.media.pauses, 1, 'no catch-up pause for B');
    page.playTo(6.0);
    assert.equal(page.media.pauses, 2, 'C still pauses');
});

test('no pause while an ad plays, and seeking back brings earlier lines back', () => {
    const page = clock({ time: 0 });
    page.controller.setLines(LINES);
    page.suspend(true);
    page.playTo(2.0);
    assert.equal(page.media.pauses, 0, 'the ad has its own clock');
    page.suspend(false);
    page.playTo(5.5);
    page.playTo(6.0);
    assert.equal(page.media.pauses, 1, 'after the ad, C pauses');
    page.media.play();
    page.media.t = 1.2;
    page.controller.handle('seeked');
    page.playTo(2.0);
    assert.equal(page.media.pauses, 2, 'A pauses again after seeking back');
});

function fakeDom() {
    class Node {
        constructor(tag) {
            this.tagName = String(tag || 'div').toUpperCase();
            this.children = [];
            this.style = {};
            this.dataset = {};
            this.attributes = new Map();
            this.listeners = new Map();
            this.classList = { contains: (name) => (this.className || '').split(' ').includes(name) };
        }
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
        insertBefore(child) { child.parentNode = this; this.children.unshift(child); return child; }
        remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this); this.parentNode = null; }
        contains(node) { return this.children.includes(node); }
        setAttribute(name, value) { this.attributes.set(name, String(value)); }
        getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
        hasAttribute(name) { return this.attributes.has(name); }
        removeAttribute(name) { this.attributes.delete(name); }
        addEventListener(type, fn) { this.listeners.set(type, [...(this.listeners.get(type) || []), fn]); }
        removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn)); }
        fire(type, extra = {}) {
            let stopped = false;
            const event = { type, stopPropagation() { stopped = true; }, ...extra };
            for (const fn of this.listeners.get(type) || []) fn(event);
            return stopped;
        }
        querySelector() { return null; }
        getBoundingClientRect() { return { top: 0, bottom: 600, width: 1000, height: 600 }; }
    }
    const html = new Node('html');
    const player = new Node('div');
    const controls = new Node('div');
    const video = new Node('video');
    Object.assign(video, { currentTime: 0, playbackRate: 1, paused: true, duration: 60 });
    video.pause = () => { video.paused = true; };
    video.play = () => { video.paused = false; return Promise.resolve(); };
    const doc = {
        documentElement: html,
        createElement: (tag) => new Node(tag),
        createElementNS: (_ns, tag) => new Node(tag),
        querySelector: (selector) => (selector === '#movie_player' ? player
            : selector === '#movie_player .ytp-right-controls' ? controls : null)
    };
    return { Node, doc, html, player, controls, video };
}

test('the study runtime studies the track on screen and puts a Replay line button in the controls', async () => {
    const { doc, html, controls, video } = fakeDom();
    const bridge = [];
    const fetched = [];
    const runtime = createCaptionStudyRuntime({
        document: doc,
        window: { navigator: { language: 'en-US' } },
        appState: { settings: { transcriptPreferredLanguage: 'auto' } },
        getVideoId: () => 'vid12345678',
        getMainVideoElement: () => video,
        getCaptionTracks: async () => [
            { languageCode: 'en', kind: '', vssId: '.en' },
            { languageCode: 'es', kind: '', vssId: '.es' }
        ],
        fetchCaptionTrack: async (track) => {
            fetched.push(track.languageCode);
            return { cues: [{ start: 1, end: 2, text: 'Hola' }, { start: 3, end: 4, text: 'Adiós' }] };
        },
        publishBridgeAttribute: (name, value) => bridge.push(['set', name, value]),
        clearBridgeAttribute: (name) => bridge.push(['clear', name]),
        setTimeout: () => 0,
        clearTimeout() {},
        t: (_key, fallback) => fallback
    });
    html.setAttribute('data-ytkit-caption-track', 'vid12345678|es');
    runtime.init();
    await runtime._load();
    assert.deepEqual(fetched.at(-1), 'es', 'Spanish is on screen, so Spanish is studied');
    assert.equal(runtime._controller.state().lines, 2);

    const button = controls.children[0];
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.type, 'button');
    assert.equal(button.getAttribute('aria-label'), 'Replay line');
    assert.equal(button.fire('keydown', { key: ' ' }), true, 'Space on the button stays with the button');

    video.currentTime = 2.02;
    video.paused = true;
    button.fire('click', { detail: 0 });
    assert.equal(video.currentTime, 1, 'Replay line seeks to the start of the line');
    assert.equal(video.paused, false);

    runtime.destroy();
    assert.equal(controls.children.length, 0, 'the button goes with the feature');
    assert.deepEqual(bridge.at(-1), ['clear', 'data-ytkit-want-caption-track']);
});

test('Replay line goes away on a video with no captions and comes back on one that has them', async () => {
    const { doc, controls, video } = fakeDom();
    let tracks = [{ languageCode: 'es', kind: '', vssId: '.es' }];
    let videoId = 'vid12345678';
    const runtime = createCaptionStudyRuntime({
        document: doc,
        window: { navigator: { language: 'es' } },
        appState: { settings: {} },
        getVideoId: () => videoId,
        getMainVideoElement: () => video,
        getCaptionTracks: async () => tracks,
        fetchCaptionTrack: async () => ({ cues: [{ start: 1, end: 2, text: 'Hola' }] }),
        publishBridgeAttribute() {},
        clearBridgeAttribute() {},
        setTimeout: () => 0,
        clearTimeout() {},
        t: (_key, fallback) => fallback
    });
    runtime.init();
    await runtime._load();
    assert.equal(controls.children.length, 1);
    tracks = [];
    await runtime._load();
    assert.equal(controls.children.length, 0, 'nothing to replay, so no button');
    tracks = [{ languageCode: 'es', kind: '', vssId: '.es' }];
    await runtime._load();
    assert.equal(controls.children.length, 1);
    videoId = '';
    await runtime._load();
    assert.equal(controls.children.length, 0, 'off a watch page the miniplayer gets no Replay line button');
    runtime.destroy();
});

test('Dual Subtitles on auto shows the language that is not on screen, even with a preferred transcript language', async () => {
    const { doc, html, video } = fakeDom();
    const fetched = [];
    const runtime = createDualLanguageSubtitlesRuntime({
        document: doc,
        window: { navigator: { language: 'en-US' }, addEventListener() {}, removeEventListener() {} },
        appState: { settings: { dualSubtitleLanguage: 'auto', transcriptPreferredLanguage: 'en, fr' } },
        getVideoId: () => 'vid12345678',
        getMainVideoElement: () => video,
        getCaptionTracks: async () => [{ languageCode: 'ja', vssId: '.ja' }, { languageCode: 'en', vssId: '.en' }],
        fetchCaptionTrack: async (track) => {
            fetched.push(track.languageCode);
            return { track, cues: [{ start: 0, end: 5, text: 'line' }] };
        },
        addNavigateRule() {},
        removeNavigateRule() {},
        injectStyle: (css) => ({ css, remove() {} }),
        setTimeout: () => 0,
        clearTimeout() {},
        t: (_key, fallback) => fallback
    });
    runtime.init();
    html.setAttribute('data-ytkit-caption-track', 'vid12345678|ja');
    await runtime._load();
    assert.equal(fetched.at(-1), 'en', 'Japanese is on screen, so English goes below it');

    // The viewer switches YouTube's captions to English: the second line follows.
    html.setAttribute('data-ytkit-caption-track', 'vid12345678|en');
    let scheduled = 0;
    runtime._scheduleLoad = () => { scheduled += 1; };
    runtime._checkPrimaryLanguage();
    assert.equal(scheduled, 1);
    assert.equal(runtime._video, video, 'the video stays attached, so a reload that finds nothing still hears the next switch');
    runtime._checkPrimaryLanguage();
    assert.equal(scheduled, 1, 'the same switch reloads once');
    html.setAttribute('data-ytkit-caption-track', 'vid12345678|fr');
    runtime._loadController = new AbortController();
    runtime._checkPrimaryLanguage();
    assert.equal(scheduled, 1, 'a load in flight is left to finish');
    runtime._loadController = null;
    html.setAttribute('data-ytkit-caption-track', 'vid12345678|en');
    delete runtime._scheduleLoad;
    await runtime._load();
    assert.equal(fetched.at(-1), 'ja');
    runtime.destroy();
});

test('Selectable Second Subtitles keeps clicks on the words from the player, and only there', async () => {
    const { doc, html, player, video } = fakeDom();
    const runtime = createDualLanguageSubtitlesRuntime({
        document: doc,
        window: { navigator: { language: 'en-US' }, addEventListener() {}, removeEventListener() {} },
        appState: { settings: { dualSubtitleLanguage: 'es', transcriptPreferredLanguage: 'auto' } },
        getVideoId: () => 'vid12345678',
        getMainVideoElement: () => video,
        getCaptionTracks: async () => [{ languageCode: 'es', vssId: '.es' }],
        fetchCaptionTrack: async (track) => ({ track, cues: [{ start: 0, end: 5, text: 'Buenos días' }] }),
        addNavigateRule() {},
        removeNavigateRule() {},
        injectStyle: (css) => ({ css, remove() {} }),
        setTimeout: () => 0,
        clearTimeout() {},
        t: (_key, fallback) => fallback
    });
    runtime.init();
    await runtime._load();
    const layer = player.children[0];
    const words = layer.children[0];
    assert.equal(words.className, 'ytkit-dual-subtitles-text');
    assert.equal(words.textContent, 'Buenos días');
    assert.match(runtime._styleEl.css, /html\[data-ytkit-dual-selectable\] #movie_player \.ytkit-dual-subtitles-text \{\s*pointer-events: auto;/);
    assert.equal(words.fire('click'), false, 'off: the click goes on to the player');
    html.setAttribute('data-ytkit-dual-selectable', '');
    assert.equal(words.fire('mousedown'), true);
    assert.equal(words.fire('dblclick'), true);
    runtime.destroy();
});
