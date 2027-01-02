'use strict';

// Turn Off YouTube's Keys: the page-side filter in ytkit-main.js and the
// module that tells it which keys are off.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (...parts) => fs.readFileSync(path.resolve(__dirname, '..', ...parts), 'utf8');
const BRIDGE = read('extension', 'core', 'bridge-channel.js');
const MAIN = read('extension', 'ytkit-main.js');
const keys = require('../extension/features/youtube-keys/index.js');

const ATTR = 'data-ytkit-youtube-keys-off';

// A page with ytkit-main.js loaded and a YouTube key listener behind it.
function openPage(offRows = '') {
    const html = new Map();
    const observers = [];
    const windowListeners = new Map();
    const changed = (name) => {
        for (const observer of [...observers]) observer.callback([{ type: 'attributes', attributeName: name }]);
    };
    const on = (map) => (type, fn) => map.set(type, [...(map.get(type) || []), fn]);
    const documentElement = {
        setAttribute(name, value) { html.set(name, String(value)); changed(name); },
        getAttribute: (name) => (html.has(name) ? html.get(name) : null),
        removeAttribute(name) { if (html.delete(name)) changed(name); },
        hasAttribute: (name) => html.has(name),
        classList: { add() {}, remove() {}, contains: () => false },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }
    };
    class XMLHttpRequest { open() {} }
    const sandbox = {
        console, URL, URLSearchParams, XMLHttpRequest,
        setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        MutationObserver: class { constructor(callback) { this.callback = callback; } observe() { observers.push(this); } disconnect() {} },
        MediaSource: { isTypeSupported: () => true },
        HTMLVideoElement: class { canPlayType() { return 'probably'; } },
        CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
        navigator: { userAgent: 'Chrome/140' },
        location: { href: 'https://www.youtube.com/watch?v=vid12345678', pathname: '/watch', search: '?v=vid12345678', origin: 'https://www.youtube.com' },
        document: {
            documentElement,
            readyState: 'complete',
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent: () => true
        },
        YTKitCore: {},
        addEventListener: on(windowListeners),
        removeEventListener() {},
        dispatchEvent: () => true
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(BRIDGE, sandbox);
    const token = 'youtube-keys-token-1234567';
    const writer = sandbox.YTKitCore.createBridgeWriter({ documentRef: sandbox.document, token });
    if (offRows) writer.set(ATTR, offRows);
    documentElement.setAttribute(sandbox.YTKitCore.bridgeChannel.TOKEN_ATTR, token);
    vm.runInNewContext(MAIN, sandbox);

    // YouTube's own key handler, added after ours like the page does.
    const youtubeSaw = [];
    on(windowListeners)('keydown', (event) => youtubeSaw.push(event.key));
    return {
        writer,
        youtubeSaw,
        // Sends a keydown through window's listeners in order. Returns whether
        // YouTube's handler got it.
        press(key, { target = { tagName: 'DIV' }, ...rest } = {}) {
            let stopped = false;
            const event = {
                type: 'keydown', key, target, isTrusted: true,
                stopImmediatePropagation() { stopped = true; },
                ...rest
            };
            const before = youtubeSaw.length;
            for (const fn of windowListeners.get('keydown') || []) {
                if (stopped) break;
                fn(event);
            }
            return youtubeSaw.length > before;
        }
    };
}

const player = { tagName: 'DIV', id: 'movie_player', closest: () => null };
const button = { tagName: 'BUTTON', closest: (list) => (list.includes('button') ? button : null) };

test('a key that is off never reaches YouTube on the player, and the rest still do', () => {
    const page = openPage('k,digits,space,m');
    assert.equal(page.press('k', { target: player }), false);
    assert.equal(page.press('K', { target: player }), false, 'Caps Lock K is still K');
    assert.equal(page.press('7', { target: player }), false);
    assert.equal(page.press(' ', { target: player, code: 'Space' }), false);
    assert.equal(page.press('m', { target: player }), false);
    assert.equal(page.press('j', { target: player }), true, 'J was left on');
    assert.equal(page.press('ArrowLeft', { target: player }), true);
});

test('typing in search, comments and chat boxes goes through untouched', () => {
    const page = openPage('k,digits,space,slash');
    const search = { tagName: 'INPUT', closest: () => null };
    const comment = { tagName: 'DIV', isContentEditable: true, closest: () => null };
    assert.equal(page.press('k', { target: search }), true);
    assert.equal(page.press('7', { target: { tagName: 'TEXTAREA' } }), true);
    assert.equal(page.press(' ', { target: comment, code: 'Space' }), true);
    // A field inside a shadow root: the event's target is the host, the path's
    // first entry is the field.
    const host = { tagName: 'YT-SEARCHBOX', closest: () => null };
    assert.equal(page.press('/', { target: host, composedPath: () => [search, host] }), true);
});

test('Space still presses a focused button, and held Ctrl, Alt or Meta is never stopped', () => {
    const page = openPage('space,k,f');
    assert.equal(page.press(' ', { target: button, code: 'Space' }), true);
    assert.equal(page.press('k', { target: button }), false, 'only Space belongs to the button');
    assert.equal(page.press('f', { target: player, ctrlKey: true }), true);
    assert.equal(page.press('k', { target: player, altKey: true }), true);
    assert.equal(page.press('k', { target: player, metaKey: true }), true);
    assert.equal(page.press('k', { target: player, isComposing: true }), true);
});

test('arrows, Home and End still move through menus, tabs and sliders', () => {
    const page = openPage('seekArrows,volumeArrows,homeEnd,k');
    const inside = (role) => ({ tagName: 'DIV', closest: (list) => (list.includes(`[role="${role}"]`) ? {} : null) });
    // YouTube's player settings menu, and a tab list in Astra's own panel.
    assert.equal(page.press('ArrowDown', { target: inside('menuitem') }), true);
    assert.equal(page.press('ArrowUp', { target: inside('menu') }), true);
    assert.equal(page.press('ArrowRight', { target: inside('tab') }), true);
    assert.equal(page.press('End', { target: inside('listbox') }), true);
    assert.equal(page.press('ArrowLeft', { target: inside('slider') }), true);
    // On the player itself they stay off, and a letter in a menu is still YouTube's.
    assert.equal(page.press('ArrowDown', { target: player }), false);
    assert.equal(page.press('Home', { target: player }), false);
    assert.equal(page.press('k', { target: inside('menuitem') }), false);
    // The player's seek and volume bars are sliders, but they're the player.
    const playerSlider = { tagName: 'DIV', closest: (list) => (list.includes('[role="slider"]') || list.includes('.ytp-progress-bar') ? {} : null) };
    assert.equal(page.press('ArrowLeft', { target: playerSlider }), false);
    assert.equal(page.press('End', { target: playerSlider }), false);
});

test('Shift+N and Shift+P go by their own row, and the filter follows the setting live', () => {
    const page = openPage();
    assert.equal(page.press('N', { target: player, shiftKey: true }), true, 'nothing is off yet');
    page.writer.set(ATTR, 'nextPrevious');
    assert.equal(page.press('N', { target: player, shiftKey: true }), false);
    assert.equal(page.press('n', { target: player }), true, 'a bare N is not the next-video key');
    page.writer.clear(ATTR);
    assert.equal(page.press('P', { target: player, shiftKey: true }), true);
});

test('the module publishes the rows that are off in list order, and clears when none are', () => {
    const published = [];
    const cleared = [];
    let settings = { youtubeKeysOffList: ['m', 'space', 'bogus'] };
    const [parent, ...rows] = keys.createYouTubeKeysFeatures({
        publishBridgeAttribute: (name, value) => published.push([name, value]),
        clearBridgeAttribute: (name) => cleared.push(name),
        getSettings: () => settings
    });
    assert.equal(rows.length, keys.KEY_ROWS.length);
    assert.ok(rows.every((row) => row.parentId === 'youtubeKeysOff' && row._arrayKey === 'youtubeKeysOffList'));
    parent.init();
    assert.deepEqual(published, [[ATTR, 'space,m']]);
    settings = { youtubeKeysOffList: [] };
    parent._publish();
    parent.destroy();
    assert.deepEqual(cleared, [ATTR, ATTR]);
});
