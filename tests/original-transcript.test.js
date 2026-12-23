'use strict';

// Anti-Translate Transcript. YouTube chooses the transcript's language on its
// server, so the page-world half names the original caption track in the one
// request that loads the panel. The params below are the ones a real watch
// page sent for this video.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { installBridgeChannel } = require('./helpers/main-bridge');
const audioTracks = require('../extension/core/audio-track.js');
const { selectOriginalCaptionTrack } = audioTracks;

const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit-main.js'), 'utf8');
const SWITCH = 'data-ytkit-original-transcript';
const VIDEO = 'aircAruvnKk';
const PARAMS = 'qgkPCgthaXJjQXJ1dm5LaxgB';
const PANEL_URL = 'https://www.youtube.com/youtubei/v1/get_panel?prettyPrint=false';

const track = (vssId, languageCode, kind) => ({ vssId, languageCode, ...(kind ? { kind } : {}) });
const response = (captionTracks, { audio = [], formats = [], videoId = VIDEO } = {}) => ({
    videoDetails: { videoId },
    streamingData: { adaptiveFormats: formats.map((id) => (id ? { audioTrack: { id } } : {})) },
    captions: { playerCaptionsTracklistRenderer: { captionTracks, audioTracks: audio.map((audioTrackId) => ({ audioTrackId })) } }
});
const NEURAL = response([track('.de', 'de'), track('.en', 'en'), track('a.en', 'en', 'asr'), track('.fr', 'fr')]);

test('the original caption track is the one in the spoken language', () => {
    const pick = (...args) => selectOriginalCaptionTrack(response(...args))?.vssId ?? null;
    assert.equal(pick(NEURAL.captions.playerCaptionsTracklistRenderer.captionTracks), '.en', 'written beats automatic');
    assert.equal(pick([track('.de', 'de'), track('a.en', 'en', 'asr')]), 'a.en');
    assert.equal(pick([track('.de', 'de'), track('.ja', 'ja')], { formats: ['', 'de.3', 'ja.4'] }), '.ja', 'the audio marked original decides');
    assert.equal(pick([track('.de', 'de'), track('.ja', 'ja')], { audio: ['de.3', 'ja.4'] }), '.ja');
    assert.equal(pick([track('.pt-BR', 'pt-BR'), track('.pt', 'pt'), track('a.pt', 'pt', 'asr')]), '.pt');
    assert.equal(pick([track('.de', 'de'), track('.ja', 'ja')]), null, 'nothing says which one is original');
    assert.equal(pick([track('.de', 'de')], { formats: ['ja.4'] }), null, 'no captions in the original language');
    assert.equal(pick([]), null);
    assert.equal(selectOriginalCaptionTrack(null), null);
});

function page({ player = NEURAL, search = `?v=${VIDEO}` } = {}) {
    const attributes = new Map();
    const observers = new Set();
    const notify = (attributeName) => observers.forEach((observer) => observer.callback([{ type: 'attributes', attributeName }]));
    const documentElement = {
        getAttribute: (name) => attributes.get(name) ?? null,
        setAttribute: (name, value) => { attributes.set(name, String(value)); notify(name); },
        removeAttribute: (name) => { attributes.delete(name); notify(name); },
        classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }
    };
    const sent = [];
    const pageFetch = async (input) => { sent.push(input); return 'answer'; };
    const context = {
        console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, queueMicrotask,
        Request, Response, Headers, Blob, DecompressionStream, TextDecoder, Uint8Array, atob, btoa,
        MutationObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() { observers.add(this); }
            disconnect() { observers.delete(this); }
        },
        document: {
            documentElement, addEventListener() {}, removeEventListener() {},
            querySelector: () => null, querySelectorAll: () => [],
            getElementById: (id) => (id === 'movie_player' ? { getPlayerResponse: () => player } : null),
            createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
            head: { appendChild() {} }, body: { appendChild() {} }, readyState: 'complete'
        },
        location: { href: `https://www.youtube.com/watch${search}`, pathname: '/watch', search },
        performance: { now: () => 0 },
        fetch: pageFetch,
        addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
        YTKitCore: { audioTrackSelection: audioTracks }
    };
    context.window = context.self = context.globalThis = context;
    vm.createContext(context);
    const channel = installBridgeChannel(documentElement, context.YTKitCore);
    vm.runInContext(source, context, { filename: 'extension/ytkit-main.js' });
    return { context, channel, sent, pageFetch };
}

const panelRequest = (body, { zip = true, url = PANEL_URL } = {}) => {
    const text = JSON.stringify(body);
    return new Request(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-youtube-client-name': '1', ...(zip ? { 'content-encoding': 'gzip' } : {}) },
        body: zip ? zlib.gzipSync(text) : text
    });
};
const BODY = { context: { client: { hl: 'de' } }, panelId: 'PAmodern_transcript_view', params: PARAMS };
const bytes = (params) => Buffer.from(decodeURIComponent(params), 'base64').toString('latin1');

test('the panel request names the original caption track and nothing else changes', async () => {
    for (const zip of [true, false]) {
        const { context, channel, sent } = page();
        channel.publish(SWITCH, 'on');
        const request = panelRequest(BODY, { zip });
        assert.equal(await context.fetch(request), 'answer');
        assert.equal(sent.length, 1);
        assert.equal(sent[0] === request, false);
        assert.equal(sent[0].url, PANEL_URL);
        assert.equal(sent[0].method, 'POST');
        assert.equal(sent[0].headers.get('content-encoding'), null, 'the new body is plain JSON');
        assert.equal(sent[0].headers.get('x-youtube-client-name'), '1');
        const body = await sent[0].json();
        assert.equal(bytes(body.params), `\xaa\x09\x14\x0a\x0b${VIDEO}\x18\x01\x32\x03.en`);
        assert.deepEqual({ ...body, params: PARAMS }, BODY, 'the page language stays, so the labels do too');
    }
});

test('requests that carry a choice, or belong to something else, go out as they are', async () => {
    const { context, channel, sent } = page();
    channel.publish(SWITCH, 'on');
    const untouched = [
        panelRequest({ ...BODY, params: undefined, continuation: 'kta-abc' }),
        panelRequest({ ...BODY, panelId: 'PAsomething_else' }),
        panelRequest({ ...BODY, params: encodeURIComponent(Buffer.from(`\xaa\x09\x14\x0a\x0b${VIDEO}\x18\x01\x32\x03.de`, 'latin1').toString('base64')) }),
        panelRequest({ ...BODY, params: encodeURIComponent(Buffer.from('\xaa\x09\x0f\x0a\x0bxxxxxxxxxxx\x18\x01', 'latin1').toString('base64')) }),
        panelRequest(BODY, { url: 'https://www.youtube.com/youtubei/v1/next' }),
        new Request(PANEL_URL, { method: 'POST', body: 'not json' })
    ];
    for (const request of untouched) await context.fetch(request);
    assert.equal(sent.length, untouched.length);
    untouched.forEach((request, index) => {
        assert.equal(sent[index] === request, true, `request ${index}`);
        assert.equal(request.bodyUsed, false, `request ${index} can still be sent`);
    });
});

test('without a known original, or for another video, YouTube decides', async () => {
    for (const player of [response([track('.de', 'de'), track('.ja', 'ja')]), { ...NEURAL, videoDetails: { videoId: 'otherVideo1' } }]) {
        const { context, channel, sent } = page({ player });
        channel.publish(SWITCH, 'on');
        const request = panelRequest(BODY);
        await context.fetch(request);
        assert.equal(sent[0] === request, true);
    }
});

test('the page keeps its own fetch until the switch is on, and gets it back', async () => {
    const { context, channel, pageFetch, sent } = page();
    assert.equal(context.fetch === pageFetch, true);
    channel.forge(SWITCH, 'on');
    assert.equal(context.fetch === pageFetch, true, 'a page script cannot turn it on');

    channel.publish(SWITCH, 'on');
    const ours = context.fetch;
    assert.equal(ours === pageFetch, false);
    channel.clear(SWITCH);
    assert.equal(context.fetch === pageFetch, true);

    // Another script wrapped fetch in between: its wrapper stays, ours goes quiet.
    channel.publish(SWITCH, 'on');
    const inner = context.fetch;
    const wrapper = (...args) => inner(...args);
    context.fetch = wrapper;
    channel.clear(SWITCH);
    assert.equal(context.fetch === wrapper, true);
    const request = panelRequest(BODY);
    await context.fetch(request);
    assert.equal(sent.at(-1) === request, true);
    channel.publish(SWITCH, 'on');
    await context.fetch(panelRequest(BODY));
    assert.match(bytes((await sent.at(-1).json()).params), /\.en$/, 'and works again without wrapping twice');
});
