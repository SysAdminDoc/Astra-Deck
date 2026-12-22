'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

function runMainWorldBridge({ pathname = '/watch', search = '?v=vid12345678', player, attrs = {} }) {
    const htmlAttrs = new Map();
    const docListeners = new Map();
    const winListeners = new Map();
    const observers = new Set();

    const fire = (name) => {
        for (const observer of [...observers]) {
            if (observer.active) observer.callback([{ type: 'attributes', attributeName: name }]);
        }
    };

    const documentElement = {
        setAttribute(k, v) { htmlAttrs.set(k, String(v)); fire(k); },
        getAttribute(k) { return htmlAttrs.has(k) ? htmlAttrs.get(k) : null; },
        removeAttribute(k) { if (htmlAttrs.delete(k)) fire(k); },
        hasAttribute(k) { return htmlAttrs.has(k); },
        classList: { add() {}, remove() {}, contains() { return false; } },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ''; } }
    };

    const doc = {
        documentElement,
        readyState: 'complete',
        getElementById(id) {
            if (id === 'movie_player' || id === 'shorts-player') return player;
            return null;
        },
        querySelector(sel) {
            if (sel.includes('movie_player') || sel.includes('shorts-player')) return player;
            return null;
        },
        querySelectorAll: () => [],
        addEventListener(type, fn) {
            if (!docListeners.has(type)) docListeners.set(type, []);
            docListeners.get(type).push(fn);
        },
        removeEventListener() {},
        dispatchEvent(ev) {
            for (const fn of docListeners.get(ev.type) || []) fn(ev);
            if (ev.bubbles) sandbox.dispatchEvent(ev);
            return true;
        }
    };

    class FakeMutationObserver {
        constructor(callback) { this.callback = callback; this.active = false; observers.add(this); }
        observe() { this.active = true; }
        disconnect() { this.active = false; }
    }

    const sandbox = {
        console,
        URL,
        URLSearchParams,
        JSON,
        Math,
        Date,
        Promise,
        Infinity,
        Map,
        Set,
        WeakMap,
        WeakSet,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        Error,
        setTimeout: (fn) => { fn(); return 0; },
        clearTimeout: () => {},
        setInterval: () => 0,
        clearInterval: () => {},
        MutationObserver: FakeMutationObserver,
        MediaSource: { isTypeSupported: () => true },
        HTMLVideoElement: function HTMLVideoElement() {},
        CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; this.bubbles = Boolean(init.bubbles); } },
        document: doc,
        location: { href: `https://www.youtube.com${pathname}${search}`, pathname, search, origin: 'https://www.youtube.com' },
        navigator: { userAgent: 'Chrome/130' },
        YTKitCore: {},
        addEventListener(type, fn) {
            if (!winListeners.has(type)) winListeners.set(type, []);
            winListeners.get(type).push(fn);
        },
        removeEventListener() {},
        dispatchEvent(ev) {
            for (const fn of winListeners.get(ev.type) || []) fn(ev);
            return true;
        }
    };
    sandbox.HTMLVideoElement.prototype = { canPlayType: () => 'probably' };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;

    // Load core bridge + audio-track inside the MAIN sandbox first
    vm.runInNewContext(read('extension', 'core', 'bridge-channel.js'), sandbox, { filename: 'extension/core/bridge-channel.js' });
    vm.runInNewContext(read('extension', 'core', 'audio-track.js'), sandbox, { filename: 'extension/core/audio-track.js' });

    const token = 'test-token-sub-autodub-123456';
    const writer = sandbox.YTKitCore.createBridgeWriter({ documentRef: doc, token });
    for (const [k, v] of Object.entries(attrs)) {
        writer.set(k, v);
    }
    documentElement.setAttribute(sandbox.YTKitCore.bridgeChannel.TOKEN_ATTR, token);

    vm.runInNewContext(read('extension', 'ytkit-main.js'), sandbox, { filename: 'extension/ytkit-main.js' });
    return { doc, htmlAttrs, writer, sandbox };
}

test('MAIN-world autoSubtitles bridge prefers manual track across preference list and honors vss_id', () => {
    const tracks = [
        { languageCode: 'ja', kind: 'asr', vss_id: 'a.ja' },
        { languageCode: 'en', kind: '', vss_id: '.en' }
    ];
    let activeTrack = tracks[0];
    const setCalls = [];
    const player = {
        getVideoData: () => ({ video_id: 'vid12345678' }),
        getOption(mod, key) {
            if (mod === 'captions' && key === 'tracklist') return tracks;
            if (mod === 'captions' && key === 'track') return activeTrack;
            return null;
        },
        setOption(mod, key, val) {
            setCalls.push({ mod, key, val });
            if (mod === 'captions' && key === 'track') activeTrack = val;
        }
    };
    const { writer } = runMainWorldBridge({
        player,
        attrs: {
            'data-ytkit-auto-subtitles': 'on',
            'data-ytkit-auto-subtitle-lang': 'ja, en'
        }
    });
    assert.equal(setCalls.length, 1);
    assert.equal(activeTrack.vss_id, '.en', 'manual English track must beat earlier ASR Japanese track');

    // Unrelated sealed bridge writes and same-URL page-data must NOT override a user's manual toggle
    activeTrack = null;
    writer.set('data-ytkit-codec', 'av1');
    writer.notifyNavigate('page-data');
    assert.equal(setCalls.length, 1, 'unrelated bridge updates and same-URL page-data must not re-apply captions');
});

test('MAIN-world autoSubtitles bridge honors explicit regional subtag and enables captions on Shorts auto mode', () => {
    const zhTracks = [
        { languageCode: 'zh-CN', kind: '', vss_id: '.zh-CN' },
        { languageCode: 'zh-HK', kind: '', vss_id: '.zh-HK' }
    ];
    let activeZh = null;
    const zhPlayer = {
        getVideoData: () => ({ video_id: 'zhvid123456' }),
        getOption: (m, k) => (m === 'captions' && k === 'tracklist' ? zhTracks : activeZh),
        setOption: (m, k, v) => { if (m === 'captions' && k === 'track') activeZh = v; }
    };
    runMainWorldBridge({
        pathname: '/watch',
        search: '?v=zhvid123456',
        player: zhPlayer,
        attrs: {
            'data-ytkit-auto-subtitles': 'on',
            'data-ytkit-auto-subtitle-lang': 'zh-TW, zh-HK'
        }
    });
    assert.equal(activeZh?.languageCode, 'zh-HK', 'later explicit zh-HK must beat zh-CN base fallback');

    const shortTracks = [
        { languageCode: 'es', kind: 'asr', vss_id: 'a.es' },
        { languageCode: 'es', kind: '', vss_id: '.es' }
    ];
    let activeShort = null;
    const shortPlayer = {
        getVideoData: () => ({ video_id: 'short123456' }),
        getOption: (m, k) => (m === 'captions' && k === 'tracklist' ? shortTracks : activeShort),
        setOption: (m, k, v) => { if (m === 'captions' && k === 'track') activeShort = v; }
    };
    runMainWorldBridge({
        pathname: '/shorts/short123456',
        search: '',
        player: shortPlayer,
        attrs: {
            'data-ytkit-auto-subtitles': 'on',
            'data-ytkit-auto-subtitle-lang': 'auto'
        }
    });
    assert.equal(activeShort?.vss_id, '.es', 'Shorts auto mode must turn on a manual caption track when inactive');
});

test('MAIN-world autoSubtitles waits when player getVideoData still reports outgoing video across SPA nav', () => {
    let playerVid = 'oldVid11111';
    const tracks = [{ languageCode: 'en', kind: '', vss_id: '.en' }];
    let active = null;
    const setCalls = [];
    const player = {
        getVideoData: () => ({ video_id: playerVid }),
        getOption: (m, k) => (m === 'captions' && k === 'tracklist' ? tracks : active),
        setOption: (m, k, v) => { setCalls.push(v); active = v; }
    };
    const { writer } = runMainWorldBridge({
        pathname: '/watch',
        search: '?v=newVid22222',
        player,
        attrs: {
            'data-ytkit-auto-subtitles': 'on',
            'data-ytkit-auto-subtitle-lang': 'en'
        }
    });
    assert.equal(setCalls.length, 0, 'must not settle against stale outgoing player video_id');
    playerVid = 'newVid22222';
    writer.notifyNavigate('navigate');
    assert.equal(setCalls.length, 1, 'must apply once player video_id matches URL');
});

test('MAIN-world notifyAutoDubbedAudio bridge extracts getLanguageInfo().id and detects default dubbed tracks', () => {
    const player = {
        getVideoData: () => ({ video_id: 'dubvid12345' }),
        getAudioTrack: () => ({
            id: '251;Cg8Kblob',
            getLanguageInfo: () => ({ id: 'en.3', name: 'English (dubbed)', isDefault: true })
        }),
        getAvailableAudioTracks: () => [
            { getLanguageInfo: () => ({ id: 'ko.4', name: 'Korean original', isOriginal: true }) },
            { getLanguageInfo: () => ({ id: 'en.3', name: 'English (dubbed)', isDefault: true }) }
        ]
    };
    const { htmlAttrs } = runMainWorldBridge({
        pathname: '/watch',
        search: '?v=dubvid12345',
        player,
        attrs: { 'data-ytkit-notify-autodub': 'on' }
    });
    const raw = htmlAttrs.get('data-ytkit-autodub-info');
    assert.ok(raw, 'MAIN bridge must publish data-ytkit-autodub-info');
    const info = JSON.parse(raw);
    assert.equal(info.videoId, 'dubvid12345');
    assert.equal(info.id, 'en.3', 'must extract language info id rather than raw itag blob');
    assert.equal(info.autoDubbed, true, 'must flag default dubbed track even without isAutoDubbed flag');
    assert.equal(info.isOriginal, false);
    assert.equal(info.name, 'English (dubbed)');
});

test('MAIN-world notifyAutoDubbedAudio bridge does not settle on empty placeholder track and ignores normal original audio', () => {
    let trackObj = {};
    const player = {
        getVideoData: () => ({ video_id: 'origvid1234' }),
        getAudioTrack: () => trackObj,
        getAvailableAudioTracks: () => (trackObj.getLanguageInfo ? [trackObj] : [])
    };
    const { htmlAttrs, writer } = runMainWorldBridge({
        pathname: '/watch',
        search: '?v=origvid1234',
        player,
        attrs: { 'data-ytkit-notify-autodub': 'on' }
    });
    assert.equal(htmlAttrs.has('data-ytkit-autodub-info'), false, 'empty placeholder {} must not publish or settle');

    trackObj = {
        getLanguageInfo: () => ({ id: 'en.4', name: 'English original', isDefault: true, isAutoDubbed: false })
    };
    writer.notifyNavigate('navigate');
    const raw = htmlAttrs.get('data-ytkit-autodub-info');
    assert.ok(raw);
    const info = JSON.parse(raw);
    assert.equal(info.id, 'en.4');
    assert.equal(info.autoDubbed, false);
    assert.equal(info.isOriginal, true);
});
