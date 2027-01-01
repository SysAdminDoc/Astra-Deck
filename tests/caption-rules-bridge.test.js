'use strict';

// Skip Auto-Generated Captions and Caption Timing, on the page's side: what
// ytkit-main.js does to YouTube's player and to its caption download.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (...parts) => fs.readFileSync(path.resolve(__dirname, '..', ...parts), 'utf8');
const BRIDGE = read('extension', 'core', 'bridge-channel.js');
const MAIN = read('extension', 'ytkit-main.js');

const SKIP = 'data-ytkit-skip-auto-captions';
const TIMING = 'data-ytkit-caption-timing';
const STATE = 'data-ytkit-caption-state';
const REMEMBERED = 'yt-player-caption-persistence';
const VIDEO = 'vid12345678';
const NEXT = 'next2345678';
const AUTO_EN = { languageCode: 'en', kind: 'asr', vss_id: 'a.en' };
const WRITTEN_EN = { languageCode: 'en', kind: '', vss_id: '.en' };
const WRITTEN_DE = { languageCode: 'de', kind: '', vss_id: '.de' };

const settle = () => new Promise((resolve) => setImmediate(resolve));

// A player that keeps captions the way YouTube's does: every switch is written
// to localStorage and announced with `captionschanged`.
function makePlayer(storage, { tracks = [AUTO_EN], on = false, live = false } = {}) {
    const listeners = [];
    const player = {
        id: 'movie_player',
        video: VIDEO, tracks, live,
        active: on ? tracks[0] : null,
        ad: false, reloads: 0,
        classList: { contains: (name) => name === 'ad-showing' && player.ad },
        getVideoData: () => ({ video_id: player.video }),
        getPlayerResponse: () => ({
            videoDetails: { videoId: player.video, isLive: player.live },
            captions: { playerCaptionsTracklistRenderer: { captionTracks: player.tracks } }
        }),
        getOption: (_module, name) => (name === 'tracklist' ? player.tracks : player.active || {}),
        setOption(_module, name) {
            if (name === 'reload') { player.reloads += 1; storage.set(REMEMBERED, 'reload'); return; }
            player.turn(arguments[2]);
        },
        isSubtitlesOn: () => Boolean(player.active),
        toggleSubtitles() { player.turn(player.active ? null : player.tracks[0]); },
        addEventListener(type, fn) { if (type === 'captionschanged') listeners.push(fn); },
        // What YouTube itself does when captions change, for whatever reason.
        turn(track) {
            player.active = track;
            storage.set(REMEMBERED, track ? 'on' : 'off');
            for (const fn of listeners) fn(track || {});
        }
    };
    return player;
}

function openPage({ attrs = {}, ...playerOptions } = {}) {
    const html = new Map();
    const storage = new Map();
    const windowListeners = new Map();
    const documentListeners = new Map();
    const observers = [];
    const player = makePlayer(storage, playerOptions);
    const changed = (name) => {
        for (const observer of [...observers]) observer.callback([{ type: 'attributes', attributeName: name }]);
    };
    const on = (map) => (type, fn) => map.set(type, [...(map.get(type) || []), fn]);
    const send = (map, event) => { for (const fn of map.get(event.type) || []) fn(event); };
    const find = (selector) => (/movie_player|shorts-player/.test(selector) ? player : null);
    const documentElement = {
        setAttribute(name, value) { html.set(name, String(value)); changed(name); },
        getAttribute: (name) => (html.has(name) ? html.get(name) : null),
        removeAttribute(name) { if (html.delete(name)) changed(name); },
        hasAttribute: (name) => html.has(name),
        classList: { add() {}, remove() {}, contains: () => false },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }
    };
    // The body arrives the way it does in a browser: getters on the prototype.
    class XMLHttpRequest {
        constructor() { this.state = 0; this.body = ''; }
        open(_method, url) { this.url = url; this.state = 1; }
        get readyState() { return this.state; }
        get responseText() { return this.body; }
        get response() { return this.body; }
        arrive(body) { this.body = body; this.state = 4; return this; }
    }
    const nativeOpen = XMLHttpRequest.prototype.open;
    const sandbox = {
        console, URL, URLSearchParams, XMLHttpRequest,
        setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
        localStorage: {
            getItem: (key) => (storage.has(key) ? storage.get(key) : null),
            setItem: (key, value) => storage.set(key, String(value)),
            removeItem: (key) => storage.delete(key)
        },
        MutationObserver: class { constructor(callback) { this.callback = callback; } observe() { observers.push(this); } disconnect() {} },
        MediaSource: { isTypeSupported: () => true },
        HTMLVideoElement: class { canPlayType() { return 'probably'; } },
        CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; this.bubbles = Boolean(init.bubbles); } },
        navigator: { userAgent: 'Chrome/140' },
        location: { href: '', pathname: '/watch', search: '', origin: 'https://www.youtube.com' },
        document: {
            documentElement,
            readyState: 'complete',
            getElementById: find,
            querySelector: find,
            querySelectorAll: () => [],
            addEventListener: on(documentListeners),
            removeEventListener() {},
            dispatchEvent(event) { send(documentListeners, event); if (event.bubbles) send(windowListeners, event); return true; }
        },
        YTKitCore: {},
        addEventListener: on(windowListeners),
        removeEventListener() {},
        dispatchEvent(event) { send(windowListeners, event); return true; }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    const goTo = (id) => {
        sandbox.location.search = `?v=${id}`;
        sandbox.location.href = `https://www.youtube.com/watch?v=${id}`;
    };
    goTo(VIDEO);
    vm.runInNewContext(BRIDGE, sandbox);
    const token = 'caption-rules-token-123456';
    const writer = sandbox.YTKitCore.createBridgeWriter({ documentRef: sandbox.document, token });
    for (const [name, value] of Object.entries(attrs)) writer.set(name, value);
    documentElement.setAttribute(sandbox.YTKitCore.bridgeChannel.TOKEN_ATTR, token);
    vm.runInNewContext(MAIN, sandbox);

    return {
        player, storage, html, writer,
        openIsNative: () => XMLHttpRequest.prototype.open === nativeOpen,
        captions(id, events) {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', `https://www.youtube.com/api/timedtext?v=${id}&lang=en&fmt=json3`);
            return xhr.arrive(JSON.stringify({ wireMagic: 'pb3', events }));
        },
        request(url, body) {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url);
            return xhr.arrive(body);
        },
        input(type, { on: selector = '', isTrusted = true, tagName = 'DIV', ...rest } = {}) {
            const target = { tagName, closest: (list) => (selector && list.includes(selector) ? target : null) };
            sandbox.dispatchEvent({ type, target, isTrusted, ...rest });
        },
        // An in-app navigation: YouTube has swapped the video already.
        watch(id, tracks) {
            player.video = id;
            player.tracks = tracks;
            player.active = null;
            goTo(id);
            writer.notifyNavigate('navigate');
        }
    };
}

const line = (tStartMs, dDurationMs, words) => ({ tStartMs, dDurationMs, segs: [{ utf8: words }] });
const eventsOf = (xhr, name = 'responseText') => JSON.parse(xhr[name]).events;

test('captions made by a machine go off again when they come on by themselves', async () => {
    const page = openPage({ attrs: { [SKIP]: 'on' } });
    page.storage.set(REMEMBERED, 'viewer');
    page.player.turn(AUTO_EN);
    page.storage.set(REMEMBERED, 'viewer');
    await settle();
    assert.equal(page.player.isSubtitlesOn(), false);
    assert.equal(page.storage.get(REMEMBERED), 'viewer', 'what YouTube remembers stays, or the next video would lose its captions');
});

test('captions that were on before the switch go off too, and only then', async () => {
    const page = openPage({ on: true });
    await settle();
    assert.equal(page.player.active.vss_id, 'a.en', 'nothing is touched while the switch is off');
    page.writer.set(SKIP, 'on');
    assert.equal(page.player.isSubtitlesOn(), false);
    assert.equal(page.storage.has(REMEMBERED), false, 'nothing was remembered before, so nothing is now');
});

test('a written track in the same language takes over, another language does not', async () => {
    const both = openPage({ attrs: { [SKIP]: 'on' }, tracks: [AUTO_EN, WRITTEN_DE, WRITTEN_EN] });
    both.player.turn(AUTO_EN);
    await settle();
    assert.equal(both.player.active.vss_id, '.en');

    const german = openPage({ attrs: { [SKIP]: 'on' }, tracks: [AUTO_EN, WRITTEN_DE] });
    german.player.turn(AUTO_EN);
    await settle();
    assert.equal(german.player.isSubtitlesOn(), false);
});

test('captions somebody wrote are left alone', async () => {
    const page = openPage({ attrs: { [SKIP]: 'on' }, tracks: [WRITTEN_EN, AUTO_EN] });
    page.player.turn(WRITTEN_EN);
    await settle();
    assert.equal(page.player.active.vss_id, '.en');
});

test('the viewer can turn them on for one video, and the next one skips them again', async () => {
    for (const choose of [
        (page) => page.input('click', { on: '.ytp-subtitles-button' }),
        (page) => page.input('click', { on: '.ytp-settings-menu' }),
        (page) => page.input('click', { on: '.ytkit-po-cc' }),
        (page) => page.input('keydown', { key: 'C' })
    ]) {
        const page = openPage({ attrs: { [SKIP]: 'on' } });
        choose(page);
        page.player.turn(AUTO_EN);
        await settle();
        assert.equal(page.player.active?.vss_id, 'a.en', String(choose));

        page.watch(NEXT, [AUTO_EN]);
        page.player.turn(AUTO_EN);
        await settle();
        assert.equal(page.player.isSubtitlesOn(), false, `next video after ${choose}`);
    }
});

test('turning them on during an ad counts for the video behind it', async () => {
    const page = openPage({ attrs: { [SKIP]: 'on' } });
    page.player.ad = true;
    page.player.video = 'advert12345';
    page.input('keydown', { key: 'c' });
    page.player.ad = false;
    page.player.video = VIDEO;
    page.player.turn(AUTO_EN);
    await settle();
    assert.equal(page.player.active?.vss_id, 'a.en');
});

test('a script pressing the button, or a c typed in a box, is not the viewer choosing', async () => {
    for (const notAChoice of [
        (page) => page.input('click', { on: '.ytp-subtitles-button', isTrusted: false }),
        (page) => page.input('click', { on: '' }),
        (page) => page.input('keydown', { key: 'c', tagName: 'INPUT' }),
        (page) => page.input('keydown', { key: 'c', ctrlKey: true }),
        (page) => page.input('keydown', { key: 'x' })
    ]) {
        const page = openPage({ attrs: { [SKIP]: 'on' } });
        notAChoice(page);
        page.player.turn(AUTO_EN);
        await settle();
        assert.equal(page.player.isSubtitlesOn(), false, String(notAChoice));
    }
});

test('an ad keeps its own captions, and turning the switch off stops everything', async () => {
    const page = openPage({ attrs: { [SKIP]: 'on' } });
    page.player.ad = true;
    page.player.turn(AUTO_EN);
    await settle();
    assert.equal(page.player.isSubtitlesOn(), true);
    page.player.ad = false;
    page.player.turn(AUTO_EN);
    await settle();
    assert.equal(page.player.isSubtitlesOn(), false);

    page.writer.clear(SKIP);
    page.player.turn(AUTO_EN);
    await settle();
    assert.equal(page.player.isSubtitlesOn(), true);
});

test('the page says whether the open video has captions that can be moved', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' } });
    assert.equal(page.html.get(STATE), `${VIDEO}|yes`);
    page.watch(NEXT, []);
    assert.equal(page.html.get(STATE), `${NEXT}|no`);
    page.player.live = true;
    page.watch(VIDEO, [AUTO_EN]);
    assert.equal(page.html.get(STATE), `${VIDEO}|no`, 'a live stream sends its captions as it goes');
    page.writer.clear(TIMING);
    assert.equal(page.html.has(STATE), false);
});

test('moving captions later shifts every line and leaves the caption window open for them', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' }, on: true });
    assert.equal(page.openIsNative(), true, 'requests are untouched until somebody moves captions');
    page.storage.set(REMEMBERED, 'viewer');
    page.writer.set(TIMING, `${VIDEO}|2500`);
    assert.equal(page.player.reloads, 1, 'the player loads the captions again to show the change');
    assert.equal(page.storage.get(REMEMBERED), 'viewer');

    const xhr = page.captions(VIDEO, [{ tStartMs: 0, dDurationMs: 60000, id: 1 }, line(1000, 2000, 'one'), line(4000, 1000, 'two')]);
    for (const name of ['responseText', 'response']) {
        assert.deepEqual(eventsOf(xhr, name).map((event) => [event.tStartMs, event.dDurationMs]), [[0, 62500], [3500, 2000], [6500, 1000]], name);
    }
    assert.equal(JSON.parse(xhr.responseText).wireMagic, 'pb3');
});

test('moving captions earlier cuts the line at zero and drops the ones already over', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' }, on: true });
    page.writer.set(TIMING, `${VIDEO}|-3000`);
    const xhr = page.captions(VIDEO, [line(0, 2000, 'gone'), line(2000, 3000, 'half'), line(5000, 1000, 'whole')]);
    assert.deepEqual(eventsOf(xhr).map((event) => [event.segs[0].utf8, event.tStartMs, event.dDurationMs]), [['half', 0, 2000], ['whole', 2000, 1000]]);
});

test('ten seconds is the most the page moves them, whatever it is told', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' }, on: true });
    page.writer.set(TIMING, `${VIDEO}|999999`);
    assert.equal(eventsOf(page.captions(VIDEO, [line(1000, 500, 'one')]))[0].tStartMs, 11000);
});

test('another video, another request and an answer that is not JSON come through as sent', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' }, on: true });
    page.writer.set(TIMING, `${VIDEO}|2000`);
    assert.equal(eventsOf(page.captions(NEXT, [line(1000, 500, 'an ad')]))[0].tStartMs, 1000);
    const other = JSON.stringify({ events: [line(1000, 500, 'x')] });
    assert.equal(page.request(`https://www.youtube.com/youtubei/v1/next?v=${VIDEO}`, other).responseText, other);
    assert.equal(page.request(`https://www.youtube.com/api/timedtext?v=${VIDEO}`, '<xml/>').responseText, '<xml/>');
});

test('back at zero, and on the next video, captions come as YouTube sends them', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' }, on: true });
    page.writer.set(TIMING, `${VIDEO}|2000`);
    page.writer.set(TIMING, 'on');
    assert.equal(page.player.reloads, 2);
    assert.equal(eventsOf(page.captions(VIDEO, [line(1000, 500, 'one')]))[0].tStartMs, 1000);

    page.writer.set(TIMING, `${VIDEO}|2000`);
    page.watch(NEXT, [AUTO_EN]);
    assert.equal(eventsOf(page.captions(NEXT, [line(1000, 500, 'one')]))[0].tStartMs, 1000);
});

test('captions that are off stay off when they are moved', () => {
    const page = openPage({ attrs: { [TIMING]: 'on' } });
    page.writer.set(TIMING, `${VIDEO}|2000`);
    assert.equal(page.player.reloads, 0);
    assert.equal(page.player.isSubtitlesOn(), false);
});

test('the page says which caption language is on screen while Dual Subtitles asks', async () => {
    const WANT = 'data-ytkit-want-caption-track';
    const TRACK = 'data-ytkit-caption-track';
    const page = openPage({ tracks: [WRITTEN_EN, WRITTEN_DE] });
    assert.equal(page.html.has(TRACK), false, 'nothing is said until it is asked for');

    page.writer.set(WANT, 'on');
    assert.equal(page.html.get(TRACK), `${VIDEO}|`, 'captions are off');
    page.player.turn(WRITTEN_DE);
    await settle();
    assert.equal(page.html.get(TRACK), `${VIDEO}|de`);

    page.watch(NEXT, [WRITTEN_EN]);
    assert.equal(page.html.get(TRACK), `${NEXT}|`);

    page.writer.clear(WANT);
    assert.equal(page.html.has(TRACK), false);
});

// Shapes read from YouTube's own json3 on 2027-01-01: a plain written track, an
// auto-generated one (its window sits bottom left, at the bottom), and
// YTSubConverter's color-coded sample (sc3-z_2aNX0, en).
const PLAIN = { wireMagic: 'pb3', pens: [{}], wsWinStyles: [{}], wpWinPositions: [{}], events: [] };
const MACHINE = {
    wireMagic: 'pb3', pens: [{}],
    wsWinStyles: [{}, { mhModeHint: 2, juJustifCode: 0, sdScrollDir: 3 }],
    wpWinPositions: [{}, { apPoint: 6, ahHorPos: 20, avVerPos: 100, rcRows: 2, ccCols: 40 }],
    events: []
};
const COLORED = {
    wireMagic: 'pb3',
    pens: [{}, { fcForeColor: 14899090, bcBackColor: 16777215, boBackAlpha: 254 }],
    wsWinStyles: [{}], wpWinPositions: [{}, { apPoint: 7, ahHorPos: 50, avVerPos: 100 }], events: []
};
const PLACED = { ...PLAIN, wpWinPositions: [{}, { apPoint: 4, ahHorPos: 50, avVerPos: 14 }] };

test('the page says whether the captions it downloaded carry their creator\'s colors or placement', () => {
    const WATCH = 'data-ytkit-watch-caption-styles';
    const STYLED = 'data-ytkit-caption-styled';
    const url = `https://www.youtube.com/api/timedtext?v=${VIDEO}&lang=en&fmt=json3`;
    const page = openPage({ on: true });
    page.request(url, JSON.stringify(COLORED)).responseText;
    assert.equal(page.html.has(STYLED), false, 'nothing is read until Subtitle Styling asks');
    assert.equal(page.openIsNative(), true);

    page.writer.set(WATCH, 'on');
    assert.equal(page.player.reloads, 1, 'captions already downloaded are fetched again to be read');
    for (const [body, expected] of [[PLAIN, 'no'], [MACHINE, 'no'], [COLORED, 'yes'], [PLACED, 'yes'], ['not json', 'no']]) {
        const xhr = page.request(url, typeof body === 'string' ? body : JSON.stringify(body));
        assert.equal(xhr.responseText, typeof body === 'string' ? body : JSON.stringify(body), 'the text itself is untouched');
        assert.equal(page.html.get(STYLED), `${VIDEO}|${expected}`);
    }

    page.writer.clear(WATCH);
    assert.equal(page.html.has(STYLED), false);
});
