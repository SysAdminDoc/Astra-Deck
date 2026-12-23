'use strict';

// Skip Auto-Generated Captions and the Caption Timing button. What the page
// does with the values they publish is in tests/caption-rules-bridge.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');

const { fakeTreeDocument, loadFeature } = require('../helpers/monolith');
const captionTiming = require('../../extension/features/caption-timing/index.js');
const { createDualLanguageSubtitlesRuntime } = require('../../extension/features/subtitles/index.js');

const TIMING = 'data-ytkit-caption-timing';
const STATE = 'data-ytkit-caption-state';
const FIRST = 'AAAAAAAAAAA';
const SECOND = 'BBBBBBBBBBB';

function build(t, { state = 'yes', captionsOn = true } = {}) {
    const kept = ['document', 'MutationObserver', 'setTimeout', 'clearTimeout'].map((name) => [name, globalThis[name]]);
    const document = fakeTreeDocument();
    const timers = [];
    let observed = null;
    let navigate = null;
    const page = {
        document, video: FIRST, bridge: {}, published: [], shifts: 0,
        find: (selector) => document.querySelector(selector),
        button: () => document.querySelector('.ytkit-caption-timing-btn'),
        popover: () => document.querySelector('.ytkit-caption-timing'),
        slider: () => document.querySelector('.ytkit-caption-timing input'),
        words: () => document.querySelector('.ytkit-caption-timing output').textContent,
        press(node, extra = {}) {
            node.dispatchEvent({ type: 'click', stopPropagation() {}, preventDefault() {}, ...extra });
        },
        drag(value) {
            const slider = page.slider();
            slider.value = String(value);
            slider.dispatchEvent({ type: 'input' });
        },
        // The page side reports on the open video.
        report(value) { document.documentElement.setAttribute(STATE, value); observed?.(); },
        wait() { for (const timer of timers.splice(0)) timer.fn(); },
        watch(id) { page.video = id; navigate(); }
    };
    globalThis.document = document;
    globalThis.MutationObserver = class { constructor(fn) { this.fn = fn; } observe() { observed = this.fn; } disconnect() { observed = null; } };
    globalThis.setTimeout = (fn, ms) => { const timer = { fn, ms }; timers.push(timer); return timer; };
    globalThis.clearTimeout = (timer) => { const at = timers.indexOf(timer); if (at !== -1) timers.splice(at, 1); };
    t.after(() => { page.feature.destroy(); for (const [name, value] of kept) globalThis[name] = value; });

    const player = document.createElement('div');
    player.id = 'movie_player';
    player.className = 'html5-video-player';
    const controls = document.createElement('div');
    controls.className = 'ytp-right-controls';
    const cc = document.createElement('button');
    cc.className = 'ytp-subtitles-button';
    cc.setAttribute('aria-pressed', String(captionsOn));
    controls.append(cc);
    player.append(controls);
    document.body.append(player);
    if (state) document.documentElement.setAttribute(STATE, `${FIRST}|${state}`);

    page.feature = captionTiming.createCaptionTimingFeature({
        publishBridgeAttribute: (name, value) => { page.bridge[name] = value; page.published.push(value); },
        clearBridgeAttribute: (name) => { delete page.bridge[name]; },
        addNavigateRule: (_id, fn) => { navigate = fn; fn(); },
        removeNavigateRule: () => { navigate = null; },
        getVideoId: () => page.video,
        onShift: () => { page.shifts += 1; },
        formatLocale: () => 'en-US'
    });
    page.feature.init();
    return page;
}

test('the button is there only for a video with captions that can be moved', (t) => {
    const page = build(t, { state: null });
    assert.equal(page.button(), null, 'nothing known yet');
    page.report(`${FIRST}|yes`);
    assert.ok(page.button());
    page.report(`${SECOND}|yes`);
    assert.equal(page.button(), null, 'that answer is about another video');
    page.report(`${FIRST}|no`);
    assert.equal(page.button(), null);
});

test('a drag shows the new timing at once and tells the page when it stops', (t) => {
    const page = build(t);
    assert.equal(page.bridge[TIMING], 'on');
    page.press(page.button());
    assert.equal(page.words(), 'In sync');
    page.drag(1.2);
    page.drag(2.5);
    assert.equal(page.words(), '2.5 sec later');
    assert.equal(captionTiming.offsetSeconds(), 2.5);
    assert.deepEqual(page.published, ['on'], 'every reload is a download, so it waits for the drag to end');
    page.wait();
    assert.deepEqual(page.published, ['on', `${FIRST}|2500`]);
    page.drag(-3.1);
    page.wait();
    assert.equal(page.words(), '3.1 sec earlier');
    assert.equal(page.bridge[TIMING], `${FIRST}|-3100`);
});

test('the two small buttons go by a tenth and stop at ten seconds', (t) => {
    const page = build(t);
    page.press(page.button());
    const [earlier, later] = page.popover().querySelectorAll('.ytkit-caption-timing__row button');
    for (let i = 0; i < 3; i += 1) page.press(later);
    assert.equal(captionTiming.offsetSeconds(), 0.3);
    assert.equal(page.slider().value, '0.3');
    page.press(earlier);
    assert.equal(captionTiming.offsetSeconds(), 0.2);
    page.drag(10);
    page.press(later);
    assert.equal(captionTiming.offsetSeconds(), 10);
    assert.equal(later.getAttribute('aria-disabled'), 'true');
    page.drag(-10);
    page.press(earlier);
    assert.equal(captionTiming.offsetSeconds(), -10);
});

test('Reset goes back to zero', (t) => {
    const page = build(t);
    page.press(page.button());
    page.drag(4);
    page.wait();
    page.press(page.find('.ytkit-caption-timing__foot button'));
    page.wait();
    assert.equal(captionTiming.offsetSeconds(), 0);
    assert.equal(page.words(), 'In sync');
    assert.equal(page.bridge[TIMING], 'on');
});

test('the next video starts at zero, a refresh of the same one keeps its timing', (t) => {
    const page = build(t);
    page.press(page.button());
    page.drag(4);
    page.wait();
    page.watch(FIRST);
    assert.equal(captionTiming.offsetSeconds(), 4);
    assert.ok(page.popover());

    page.watch(SECOND);
    assert.equal(captionTiming.offsetSeconds(), 0);
    assert.equal(page.popover(), null);
    assert.equal(page.bridge[TIMING], 'on');
    page.report(`${SECOND}|yes`);
    page.press(page.button());
    assert.equal(page.slider().value, '0');
});

test('a drag that is still waiting when the video changes is not applied to the next one', (t) => {
    const page = build(t);
    page.press(page.button());
    page.drag(4);
    page.watch(SECOND);
    page.wait();
    assert.equal(page.bridge[TIMING], 'on');
});

test('Escape closes the box and goes back to the button, a press outside just closes it', (t) => {
    const page = build(t);
    page.press(page.button());
    assert.equal(page.document.activeElement, page.slider());
    let kept = false;
    page.popover().dispatchEvent({ type: 'keydown', key: 'Escape', stopPropagation() { kept = true; }, preventDefault() {} });
    assert.equal(page.popover(), null);
    assert.equal(kept, true, 'YouTube would leave full screen on the same press');
    assert.equal(page.document.activeElement?.className.includes('ytkit-caption-timing-btn'), true);
    assert.equal(page.button().getAttribute('aria-expanded'), 'false');

    page.press(page.button());
    const outside = (target) => { for (const fn of [...page.document.listeners.get('pointerdown')]) fn({ target }); };
    outside(page.slider());
    assert.ok(page.popover());
    outside(page.document.body);
    assert.equal(page.popover(), null);
});

test('with captions off the box says why nothing seems to change', (t) => {
    const off = build(t, { captionsOn: false });
    off.press(off.button());
    assert.equal(off.find('.ytkit-caption-timing__note').textContent, 'Turn captions on to see the change.');
});

test('switching it off takes everything away', (t) => {
    const page = build(t);
    page.press(page.button());
    page.drag(4);
    page.feature.destroy();
    page.wait();
    assert.equal(page.button(), null);
    assert.equal(page.popover(), null);
    assert.deepEqual(page.bridge, {});
    assert.equal(captionTiming.offsetSeconds(), 0);
});

test('Skip Auto-Generated Captions only holds its switch for the page', () => {
    const bridge = {};
    const feature = captionTiming.createSkipAutoCaptionsFeature({
        publishBridgeAttribute: (name, value) => { bridge[name] = value; },
        clearBridgeAttribute: (name) => { delete bridge[name]; }
    });
    feature.init();
    assert.deepEqual(bridge, { 'data-ytkit-skip-auto-captions': 'on' });
    feature.destroy();
    assert.deepEqual(bridge, {});
});

test('the second subtitle line moves with the captions', () => {
    let offset = 0;
    const runtime = createDualLanguageSubtitlesRuntime({ document: fakeTreeDocument(), getCaptionOffset: () => offset });
    runtime._overlay = { textContent: '', hidden: true };
    runtime._positionOverlay = () => {};
    runtime._cues = [{ start: 10, end: 12, text: 'hello' }];
    runtime._video = { currentTime: 13 };
    runtime._renderCue();
    assert.equal(runtime._overlay.textContent, '');
    offset = 2;
    runtime._renderCue();
    assert.equal(runtime._overlay.textContent, 'hello');

    const feature = loadFeature('dualLanguageSubtitles', {
        appState: { settings: {} }, addNavigateRule() {}, removeNavigateRule() {}, injectStyle() {},
        getVideoId: () => '', getMainVideoElement: () => null, extensionFetchJson() {},
        YTKitFeatures: {
            subtitles: { createDualLanguageSubtitlesRuntime: (options) => { offset = options.getCaptionOffset; return null; } },
            captionTiming: { offsetSeconds: () => 1.5 }
        }
    });
    feature.init();
    assert.equal(offset(), 1.5);
});
