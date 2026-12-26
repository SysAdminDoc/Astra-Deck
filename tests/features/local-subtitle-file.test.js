'use strict';

// Load Subtitle File: a local .srt or .vtt becomes a native text track on the
// main <video>, and it stays with the video it was loaded for.

const test = require('node:test');
const assert = require('node:assert/strict');

const { fakeTreeDocument, loadFeature } = require('../helpers/monolith');

class FakeCue {
    constructor(startTime, endTime, text) {
        Object.assign(this, { startTime, endTime, text });
    }
}

function fakeVideo() {
    const tracks = [];
    return {
        tracks,
        addTextTrack(kind, label, language) {
            const track = {
                kind, label, language, mode: 'hidden', cues: [], activeCues: [], listeners: new Set(),
                addCue(cue) { this.cues.push(cue); },
                removeCue(cue) { this.cues.splice(this.cues.indexOf(cue), 1); },
                addEventListener(type, fn) { if (type === 'cuechange') this.listeners.add(fn); },
                removeEventListener(type, fn) { this.listeners.delete(fn); },
                play(time) {
                    this.activeCues = this.cues.filter(c => c.startTime <= time && time < c.endTime);
                    this.listeners.forEach(fn => fn());
                }
            };
            tracks.push(track);
            return track;
        }
    };
}

function build() {
    const document = fakeTreeDocument();
    const player = document.createElement('div');
    player.setAttribute('id', 'movie_player');
    document.body.append(player);
    const video = fakeVideo();
    let videoId = 'aaaaaaaaaaa';
    let rule = null;
    const toasts = [];
    const feature = loadFeature('localSubtitleFile', {
        window: { VTTCue: FakeCue },
        document,
        getMainVideoElement: () => video,
        getVideoId: () => videoId,
        showToast: (message) => toasts.push(message),
        addNavigateRule: (_id, fn) => { rule = fn; }
    });
    return { feature, video, player, toasts, navigate: (id) => { videoId = id; rule?.(); } };
}

const plain = (value) => JSON.parse(JSON.stringify(value));

const SRT = '\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\n<font color="#ffff00">Hello</font> <i>there</i>\r\n\r\n'
    + '2\r\n01:02:03,250 --> 01:02:05,000\r\nSecond\r\nline\r\n\r\n'
    + '3\r\n00:00:09,000 --> 00:00:08,000\r\nends before it starts\r\n';

const VTT = 'WEBVTT\n\nNOTE made by hand\n\n00:04.000 --> 00:06.500 align:start position:10%\nShort stamps\n\n'
    + 'cue-2\n00:00:00.250 --> 00:00:01.000\n- First\n';

test('SRT and VTT files parse to sorted cues, dropping tags WebVTT cannot hold and broken timings', () => {
    const { feature } = build();
    assert.deepEqual(plain(feature._parse(SRT)), [
        { start: 1.5, end: 3, text: 'Hello <i>there</i>' },
        { start: 3723.25, end: 3725, text: 'Second\nline' }
    ]);
    assert.deepEqual(plain(feature._parse(VTT)), [
        { start: 0.25, end: 1, text: '- First' },
        { start: 4, end: 6.5, text: 'Short stamps' }
    ]);
    assert.deepEqual(plain(feature._parse('not a subtitle file')), []);
});

test('loaded cues show on one reused track and go away on a different video', () => {
    const { feature, video, player, toasts, navigate } = build();
    feature.init();

    assert.equal(feature._apply(feature._parse(SRT), 'a.srt'), true);
    assert.equal(video.tracks.length, 1);
    const [track] = video.tracks;
    assert.equal(track.mode, 'hidden', 'the browser keeps the timing, the overlay draws the text');
    assert.deepEqual(plain(track.cues.map(c => [c.startTime, c.text])), [[1.5, 'Hello <i>there</i>'], [3723.25, 'Second\nline']]);
    const overlay = player.querySelector('.ytkit-localsub-overlay');
    assert.ok(overlay, 'overlay mounted inside the player');
    assert.equal(overlay.hidden, true);
    track.play(2);
    assert.equal(overlay.hidden, false);
    assert.equal(overlay.querySelector('.ytkit-localsub-text')?.textContent, 'Hello <i>there</i>');
    track.play(5);
    assert.equal(overlay.hidden, true);

    // A second file replaces the first on the same track.
    feature._apply(feature._parse(VTT), 'b.vtt');
    assert.equal(video.tracks.length, 1);
    assert.equal(player.querySelectorAll('.ytkit-localsub-overlay').length, 1);
    assert.deepEqual(plain(track.cues.map(c => c.text)), ['- First', 'Short stamps']);

    navigate('aaaaaaaaaaa');
    assert.equal(track.cues.length, 2, 'same video keeps its subtitles');
    navigate('bbbbbbbbbbb');
    assert.equal(track.cues.length, 0);
    assert.equal(track.mode, 'disabled');
    assert.equal(feature._loaded, null);
    assert.ok(!player.querySelector('.ytkit-localsub-overlay'), 'overlay removed with the subtitles');
    assert.equal(track.listeners.size, 0);
    assert.deepEqual(toasts, []);
    feature.destroy();
});
