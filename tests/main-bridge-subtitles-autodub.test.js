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
        CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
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
    return { doc, htmlAttrs, writer };
}

test('MAIN-world autoSubtitles bridge selects preferred manual caption track ahead of ASR', () => {
    const tracks = [
        { languageCode: 'ja', kind: 'asr', vssId: 'a.ja' },
        { languageCode: 'en', kind: '', vssId: '.en' },
        { languageCode: 'ja', kind: '', vssId: '.ja' }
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
    runMainWorldBridge({
        player,
        attrs: {
            'data-ytkit-auto-subtitles': 'on',
            'data-ytkit-auto-subtitle-lang': 'ja, en'
        }
    });
    assert.equal(setCalls.length, 1);
    assert.equal(activeTrack.vssId, '.ja', 'manual Japanese track must beat ASR Japanese track');
});

test('MAIN-world notifyAutoDubbedAudio bridge publishes auto-dubbed track metadata to isolated world', () => {
    const player = {
        getVideoData: () => ({ video_id: 'dubvid12345' }),
        getAudioTrack: () => ({
            getLanguageInfo: () => ({ id: 'en.3', name: 'English (auto-dubbed)', isDefault: true, isAutoDubbed: true })
        }),
        getAvailableAudioTracks: () => [
            { getLanguageInfo: () => ({ id: 'ko.4', name: 'Korean original', isOriginal: true }) },
            { getLanguageInfo: () => ({ id: 'en.3', name: 'English (auto-dubbed)', isDefault: true, isAutoDubbed: true }) }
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
    assert.equal(info.autoDubbed, true);
    assert.equal(info.isOriginal, false);
    assert.equal(info.name, 'English (auto-dubbed)');
});

test('MAIN-world notifyAutoDubbedAudio bridge does not flag normal single-track original audio', () => {
    const player = {
        getVideoData: () => ({ video_id: 'origvid1234' }),
        getAudioTrack: () => ({
            getLanguageInfo: () => ({ id: 'en.4', name: 'English original', isDefault: true, isAutoDubbed: false })
        }),
        getAvailableAudioTracks: () => [
            { getLanguageInfo: () => ({ id: 'en.4', name: 'English original', isDefault: true, isAutoDubbed: false }) }
        ]
    };
    const { htmlAttrs } = runMainWorldBridge({
        pathname: '/watch',
        search: '?v=origvid1234',
        player,
        attrs: { 'data-ytkit-notify-autodub': 'on' }
    });
    const raw = htmlAttrs.get('data-ytkit-autodub-info');
    assert.ok(raw);
    const info = JSON.parse(raw);
    assert.equal(info.autoDubbed, false);
    assert.equal(info.isOriginal, true);
});
