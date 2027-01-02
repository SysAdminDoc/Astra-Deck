'use strict';

// Digital Wellbeing.
//
// This module had no test file of its own — it appeared only in the i18n
// ratchet, the light-theme lane and the peel inventory, none of which can tell a
// working timer from a broken one. What matters here is that it counts watch
// time only while something is actually playing and visible, that it survives a
// day boundary (the NF34 bug: sessionElapsed went negative across midnight and
// suppressed every break reminder for the rest of the day), and that its
// teardown actually releases the interval and the two document/window listeners
// it installs, since that is precisely what the steady-state budget now gates.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createDigitalWellbeingFeature, resolveCapLock, capRules, weekKey } = require('../../extension/features/digital-wellbeing');
const { fakeTreeDocument } = require('../helpers/monolith');

function stubEnvironment(t, { hasVideo = true, paused = false, hidden = false, pathname = '/watch' } = {}) {
    const documentListeners = new Map();
    const windowListeners = new Map();
    const video = { paused, pause() { this.paused = true; } };
    const documentRef = {
        hidden,
        visibilityState: hidden ? 'hidden' : 'visible',
        querySelector: (selector) => (selector === 'video' && hasVideo ? video : null),
        querySelectorAll: () => [],
        addEventListener: (type, handler) => {
            if (!documentListeners.has(type)) documentListeners.set(type, new Set());
            documentListeners.get(type).add(handler);
        },
        removeEventListener: (type, handler) => documentListeners.get(type)?.delete(handler),
        body: { appendChild() {}, contains: () => false }
    };
    const windowRef = {
        addEventListener: (type, handler) => {
            if (!windowListeners.has(type)) windowListeners.set(type, new Set());
            windowListeners.get(type).add(handler);
        },
        removeEventListener: (type, handler) => windowListeners.get(type)?.delete(handler)
    };

    // Timers are instrumented, not just observed through the feature's own
    // handle. Asserting `_timer === null` after destroy is satisfied by code
    // that nulls the field without ever calling clearInterval: the assertion
    // passes and the interval runs forever, which showed up as node --test
    // hanging rather than as a failure. Record the calls instead.
    const intervals = { started: [], cleared: [] };
    const previous = {
        document: global.document,
        window: global.window,
        location: globalThis.location,
        setInterval: global.setInterval,
        clearInterval: global.clearInterval
    };
    global.setInterval = (handler, ms) => {
        const handle = previous.setInterval(handler, ms);
        intervals.started.push(handle);
        return handle;
    };
    global.clearInterval = (handle) => {
        intervals.cleared.push(handle);
        return previous.clearInterval(handle);
    };
    global.document = documentRef;
    global.window = windowRef;
    Object.defineProperty(globalThis, 'location', {
        value: { pathname },
        configurable: true,
        writable: true
    });
    // Restoration is handed back rather than registered here. node runs after
    // hooks in registration order, so a hook registered inside this helper ran
    // BEFORE the caller's feature teardown and left destroy() reading
    // removeEventListener off an undefined window. One hook per test, tearing
    // the feature down first and restoring the globals second, is the only
    // order that works.
    const restore = () => {
        global.document = previous.document;
        global.window = previous.window;
        global.setInterval = previous.setInterval;
        global.clearInterval = previous.clearInterval;
        // Nothing may outlive the test, whatever the feature did or failed to do.
        for (const handle of intervals.started) previous.clearInterval(handle);
        Object.defineProperty(globalThis, 'location', {
            value: previous.location,
            configurable: true,
            writable: true
        });
    };

    return { documentRef, windowRef, video, documentListeners, windowListeners, intervals, restore };
}

// A regular window unless a test says otherwise: without Astra's core loaded,
// the module itself treats the window as maybe private.
function build({ settings = {}, store = {}, t = (_key, fallback) => fallback, privateWindow = false, saves = [], toasts = [] } = {}) {
    const styles = [];
    const feature = createDigitalWellbeingFeature({
        appState: { settings },
        StorageManager: {
            get: (key, fallbackValue) => (key in store ? store[key] : fallbackValue),
            set: (key, value) => { store[key] = value; }
        },
        settingsManager: { save: (value) => saves.push(JSON.parse(JSON.stringify(value))) },
        keepLedgersInMemory: () => privateWindow,
        showToast: (message) => toasts.push(message),
        t,
        injectStyle: (css, id) => {
            const handle = { id, css, removed: false, remove() { this.removed = true; } };
            styles.push(handle);
            return handle;
        }
    });
    return { feature, styles, store };
}

test('watch time accrues only while something is actually playing and visible', (t) => {
    const playing = stubEnvironment(t, { paused: false });
    t.after(playing.restore);
    const { feature } = build();

    feature._pendingSeconds = 0;
    feature._tick();
    assert.equal(feature._pendingSeconds, 1, 'a playing, visible video counts a second');

    playing.video.paused = true;
    feature._tick();
    assert.equal(feature._pendingSeconds, 1, 'a paused video counts nothing');

    playing.video.paused = false;
    playing.documentRef.hidden = true;
    feature._tick();
    assert.equal(feature._pendingSeconds, 1, 'a hidden tab counts nothing');
});

test('a page with no video element counts nothing and does not throw', (t) => {
    const env = stubEnvironment(t, { hasVideo: false });
    t.after(env.restore);
    const { feature } = build();

    feature._pendingSeconds = 0;
    feature._tick();
    assert.equal(feature._pendingSeconds, 0);
});

test('crossing a day boundary re-anchors the session instead of going negative', (t) => {
    const env = stubEnvironment(t, { paused: false });
    t.after(env.restore);
    const { feature } = build();

    // Yesterday's session had accumulated well past anything the new day can
    // hold, which is the shape that made sessionElapsed negative and suppressed
    // every break reminder for the rest of the day.
    feature._sessionStart = 4000;
    feature._pendingSeconds = 120;
    feature._lastTodayKey = '2026-09-04';

    // _todayKey reads the real clock, so whatever it returns differs from the
    // key planted above. That is the rollover the fix has to catch.
    feature._tick();

    assert.notEqual(feature._lastTodayKey, '2026-09-04', 'the day key advances to the current day');
    const elapsed = feature._loadToday().seconds - feature._sessionStart;
    assert.ok(elapsed >= 0,
        `sessionElapsed must not be negative after a day boundary, got ${elapsed}`);
    assert.ok(feature._sessionStart < 4000,
        'the baseline is re-anchored to the new day rather than left on yesterday total');
});

test('the shorts route is recognised only as its own path segment', (t) => {
    const shorts = stubEnvironment(t, { pathname: '/shorts/abc123' });
    t.after(shorts.restore);
    const { feature } = build();
    assert.equal(feature._isShortsRoute(), true);

    shorts.documentRef.hidden = false;
    for (const pathname of ['/watch', '/shortsomething', '/results?q=shorts', '/']) {
        Object.defineProperty(globalThis, 'location', {
            value: { pathname }, configurable: true, writable: true
        });
        assert.equal(feature._isShortsRoute(), false, `${pathname} is not the shorts route`);
    }
});

test('destroy releases the interval and both listeners it installed', (t) => {
    const env = stubEnvironment(t);
    const { feature, styles } = build();

    feature.init();
    // Unconditional teardown, feature first and globals second. A failing
    // assertion below used to leave the one-second interval running, which held
    // node --test open long past the test itself and made a plain assertion
    // failure look like a hang.
    t.after(() => { feature.destroy(); env.restore(); });

    assert.ok(feature._timer, 'init starts the one-second timer');
    assert.equal(env.windowListeners.get('pagehide')?.size, 1, 'init listens for pagehide');
    assert.equal(env.documentListeners.get('visibilitychange')?.size, 1, 'init listens for visibilitychange');
    assert.equal(styles.length, 1);

    feature.destroy();

    assert.equal(env.intervals.started.length, 1, 'init started exactly one interval');
    assert.deepEqual(env.intervals.cleared, env.intervals.started,
        'destroy must call clearInterval on the handle it started, not merely null the field');
    assert.equal(feature._timer, null, 'destroy clears the timer handle');
    assert.equal(env.windowListeners.get('pagehide')?.size ?? 0, 0,
        'destroy removes the pagehide listener, or the page leaks one per teardown');
    assert.equal(env.documentListeners.get('visibilitychange')?.size ?? 0, 0,
        'destroy removes the visibilitychange listener');
    assert.equal(feature._flushHandler, null);
    assert.equal(feature._visibilityHandler, null);
    assert.equal(styles[0].removed, true, 'destroy removes the injected stylesheet');
    assert.equal(feature._sessionStart, 0);
    assert.equal(feature._pendingSeconds, 0);
    assert.equal(feature._lastTodayKey, null);
});

test('counted seconds are flushed to storage on pagehide rather than lost', (t) => {
    const env = stubEnvironment(t, { paused: false });
    const settings = {};
    const { feature } = build({ settings });

    feature.init();
    t.after(() => { feature.destroy(); env.restore(); });
    feature._pendingSeconds = 7;

    for (const handler of env.windowListeners.get('pagehide')) handler();

    assert.equal(feature._pendingSeconds, 0, 'the pending seconds are merged, not dropped');
    assert.equal(settings.dwWatchTimeToday?.seconds, 7,
        'the counted seconds land in the daily ledger rather than being dropped with the page');
});


// The reminder itself.
//
// Everything above measures the counter. An adversarial review pointed out that
// the counter is not the feature: pushing the break threshold out of reach
// disables the entire user-visible purpose of Digital Wellbeing and every test
// stayed green, because the lightweight stub above cannot build an overlay.
// These use the real fake-DOM helper so the overlay path is reachable.

function overlayEnvironment(t, { paused = false, pathname = '/watch' } = {}) {
    const documentRef = fakeTreeDocument(() => null);
    const video = { paused, pause() { this.paused = true; }, play() { this.paused = false; } };
    const realQuerySelector = documentRef.querySelector.bind(documentRef);
    documentRef.querySelector = (selector) => (selector === 'video' ? video : realQuerySelector(selector));
    documentRef.hidden = false;
    documentRef.visibilityState = 'visible';
    // A real <dialog> needs showModal to open at all, so a harness without it
    // would pass over the one call the conversion rests on.
    const realCreateElement = documentRef.createElement.bind(documentRef);
    documentRef.createElement = (tag) => {
        const node = realCreateElement(tag);
        if (tag === 'dialog') {
            node.modalOpens = 0;
            node.showModal = () => { node.modalOpens += 1; };
        }
        return node;
    };

    const windowListeners = new Map();
    const windowRef = {
        addEventListener: (type, handler) => {
            if (!windowListeners.has(type)) windowListeners.set(type, new Set());
            windowListeners.get(type).add(handler);
        },
        removeEventListener: (type, handler) => windowListeners.get(type)?.delete(handler)
    };

    const previous = {
        document: global.document,
        window: global.window,
        location: globalThis.location,
        requestAnimationFrame: global.requestAnimationFrame,
        cancelAnimationFrame: global.cancelAnimationFrame
    };
    global.document = documentRef;
    global.window = windowRef;
    // The overlay focuses its button on the next frame. Without this the whole
    // reminder path throws ReferenceError and the feature looks like it simply
    // never fired, which is how it stayed untested.
    global.requestAnimationFrame = (fn) => { fn(0); return 1; };
    global.cancelAnimationFrame = () => {};
    Object.defineProperty(globalThis, 'location', { value: { pathname }, configurable: true, writable: true });
    const restore = () => {
        global.document = previous.document;
        global.window = previous.window;
        global.requestAnimationFrame = previous.requestAnimationFrame;
        global.cancelAnimationFrame = previous.cancelAnimationFrame;
        Object.defineProperty(globalThis, 'location', { value: previous.location, configurable: true, writable: true });
    };
    t.after(restore);
    return { documentRef, video, restore };
}

test('the break reminder appears once the session passes the configured interval', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const { feature } = build({ settings: { dwBreakIntervalMin: 1 } });

    // One minute configured, so sixty counted seconds past the session baseline
    // must trigger it. _sessionStart of 0 means "not yet anchored" to this
    // module, so the baseline here is a real second rather than zero.
    feature._sessionStart = 1;
    feature._pendingSeconds = 59;
    feature._tick();

    assert.equal(feature._overlay, null, 'nothing one tick short of the interval');

    feature._tick();

    assert.ok(feature._overlay, 'the reminder is the feature, not a nice-to-have');
    assert.equal(feature._overlay.dataset.kind, 'break');
    assert.equal(env.video.paused, true, 'a break reminder pauses playback');

    feature._clearOverlay();
});

// The Shorts badge, the card's label and the break card's button were English
// in every language. With every lookup answered by its own key, any words left
// on a card came from the code.
test('every word on the three cards comes from the language files', (t) => {
    const env = overlayEnvironment(t, { paused: false, pathname: '/shorts/abc123' });
    const translated = (key) => `[${key}]`;
    const wordsOn = (feature) => {
        const words = [];
        (function walk(node) {
            for (const child of node.children || []) {
                if (child.children?.length) walk(child);
                else if (/[A-Za-z]/.test(child.textContent)) words.push(child.textContent);
            }
        })(feature._overlay);
        return words;
    };
    // The daily limit has a second button, its snooze.
    const check = (label, settings, show, count = 6) => {
        env.video.paused = false;
        const { feature } = build({ settings, t: translated });
        show(feature);
        assert.ok(feature._overlay, `${label} opened`);
        const words = wordsOn(feature);
        assert.equal(words.length, count, `${label}: label, badge, title, message, hint and button`);
        assert.deepEqual(words.filter((text) => !/^\[\w+\]$/.test(text)), [], label);
        feature._clearOverlay();
    };
    const today = (feature, seconds) => ({ date: feature._todayKey(), seconds, snoozeUntil: 0 });
    for (const mode of ['snooze', 'hard']) {
        check(`shorts ${mode}`, { shortsDailyLimitMode: mode }, (feature) => feature._showShortsLimitOverlay(today(feature, 60), 60));
    }
    check('break', { dwBreakIntervalMin: 1 }, (feature) => {
        feature._sessionStart = 1;
        feature._pendingSeconds = 60;
        feature._tick();
    });
    check('daily cap', { dwDailyCapMin: 1 }, (feature) => {
        feature._pendingSeconds = 60;
        feature._tick();
    }, 7);
    check('daily cap hard', { dwDailyCapMin: 1, dwDailyCapMode: 'hard' }, (feature) => {
        feature._pendingSeconds = 60;
        feature._tick();
    });
});

test('one minute of Shorts reads as one minute', (t) => {
    overlayEnvironment(t, { paused: false, pathname: '/shorts/abc123' });
    const { feature } = build({ settings: { shortsDailyLimitMode: 'snooze' } });
    const message = (seconds) => {
        feature._showShortsLimitOverlay({ date: feature._todayKey(), seconds, snoozeUntil: 0 }, 60);
        const text = feature._overlay.children[0].children.find((node) => node.className === 'ytkit-wellbeing-msg').textContent;
        feature._clearOverlay();
        return text;
    };
    assert.match(message(75), /watched 1 minute of Shorts/);
    assert.match(message(120), /watched 2 minutes of Shorts/);
});

function keyEvent(key, target) {
    const event = {
        key,
        target,
        prevented: false,
        stopped: false,
        preventDefault() { this.prevented = true; },
        stopPropagation() { this.stopped = true; }
    };
    return event;
}

function cancelEvent() {
    return { type: 'cancel', prevented: false, preventDefault() { this.prevented = true; } };
}

test('a prompt opens as a real modal dialog, so the browser does the trapping', (t) => {
    overlayEnvironment(t, { paused: false });
    const { feature } = build();

    feature._showOverlay('break', {});

    assert.equal(feature._overlay.tagName, 'DIALOG');
    assert.equal(feature._overlay.modalOpens, 1,
        'show() would leave the page live behind it, only showModal makes it inert');
    assert.equal(feature._overlay.getAttribute('aria-modal'), null,
        'showModal already says this, and a stale attribute is how the claim drifts from the truth');
    assert.ok(!feature._overlayKeyHandler, 'an ordinary prompt leaves the keyboard to the browser');
    feature._clearOverlay();
});

test('Escape on an ordinary prompt dismisses it through the dialog and resumes the video', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const { feature } = build();
    let dismissed = 0;

    feature._showOverlay('break', { onDismiss: () => { dismissed += 1; } });
    assert.equal(env.video.paused, true);

    const cancel = cancelEvent();
    feature._overlay.dispatchEvent(cancel);

    assert.ok(cancel.prevented, 'the feature closes it, so its own clean-up is what runs');
    assert.ok(!feature._overlay, 'the prompt is gone');
    assert.equal(env.video.paused, false, 'a break reminder gives the video back');
    assert.equal(dismissed, 1);
});

test('a close the page was not allowed to refuse still runs the whole dismissal', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const { feature } = build();

    // Chrome fires a cancel that can't be prevented when there has been no user
    // gesture, then closes the dialog anyway. Without this the node would stay
    // in the page, closed, and the video would stay paused.
    feature._showOverlay('break', {});
    feature._overlay.dispatchEvent({ type: 'close' });

    assert.ok(!feature._overlay, 'the prompt is gone');
    assert.equal(env.video.paused, false, 'and the video came back');
});

test('closing a prompt from code does not run its dismissal twice', (t) => {
    overlayEnvironment(t, { paused: false });
    const { feature } = build();
    let dismissed = 0;

    feature._showOverlay('break', { onDismiss: () => { dismissed += 1; } });
    const dialog = feature._overlay;
    feature._clearOverlay();
    dialog.dispatchEvent({ type: 'close' });

    assert.equal(dismissed, 0, 'a route change clears the prompt, nobody dismissed it');
});

test('a prompt closes on a click on the backdrop, not on a drag that ends there', (t) => {
    overlayEnvironment(t, { paused: false, pathname: '/shorts/abc123' });
    const { feature } = build();

    feature._showOverlay('shorts-limit', { onAction: () => true });
    const dialog = feature._overlay;
    const [button] = dialog.querySelectorAll('.ytkit-wellbeing-btn');

    dialog.dispatchEvent({ type: 'pointerdown', target: button });
    dialog.dispatchEvent({ type: 'click', target: dialog });
    assert.ok(feature._overlay === dialog, 'that click lands on the dialog, the one thing both ends share');

    dialog.dispatchEvent({ type: 'pointerdown', target: dialog });
    dialog.dispatchEvent({ type: 'click', target: button });
    assert.ok(feature._overlay === dialog, 'nor does a drag that ends on the card close it');

    dialog.dispatchEvent({ type: 'pointerdown', target: dialog });
    dialog.dispatchEvent({ type: 'click', target: dialog });
    assert.ok(!feature._overlay, 'pressed and let go on the backdrop');
});

test('a locked prompt can only be left through its own button', (t) => {
    const env = overlayEnvironment(t, { paused: false, pathname: '/shorts/abc123' });
    const { feature } = build();
    let acted = 0;

    feature._showOverlay('shorts-limit', { locked: true, onAction: () => { acted += 1; return true; } });
    const dialog = feature._overlay;
    const [button] = dialog.querySelectorAll('.ytkit-wellbeing-btn');
    assert.ok(button, 'the button is in the dialog');

    const cancel = cancelEvent();
    dialog.dispatchEvent(cancel);
    assert.ok(cancel.prevented, 'Escape must not close it');
    assert.ok(feature._overlay === dialog, 'still up after the cancel');

    dialog.dispatchEvent({ type: 'close' });
    assert.ok(feature._overlay === dialog, 'still ours after a close nobody could refuse');
    assert.equal(dialog.modalOpens, 2, 'and straight back on screen');

    dialog.dispatchEvent({ type: 'pointerdown', target: dialog });
    dialog.dispatchEvent({ type: 'click', target: dialog });
    assert.ok(feature._overlay === dialog, 'a click on the backdrop leaves it up');

    const escape = keyEvent('Escape', button);
    feature._overlayKeyHandler(escape);
    assert.ok(escape.prevented && escape.stopped, 'a cancelled keydown is what stops the close request');

    const shortcut = keyEvent('k', button);
    feature._overlayKeyHandler(shortcut);
    assert.ok(shortcut.prevented && shortcut.stopped, 'page shortcuts must not run behind it');

    const tab = keyEvent('Tab', button);
    feature._overlayKeyHandler(tab);
    assert.ok(!tab.prevented, 'Tab is the browser\'s job now');

    for (const key of ['Enter', ' ']) {
        const press = keyEvent(key, button);
        feature._overlayKeyHandler(press);
        assert.ok(!press.prevented && !press.stopped,
            `${key} on the button is the only keyboard way out, and it used to be cancelled too`);
    }
    const stray = keyEvent('Enter', env.documentRef.body);
    feature._overlayKeyHandler(stray);
    assert.ok(stray.prevented, 'Enter anywhere else still stops here');

    button.dispatchEvent({ type: 'click' });
    assert.equal(acted, 1);
    assert.ok(!feature._overlay, 'the button did its job');
    assert.ok(!feature._overlayKeyHandler, 'and the key guard went with the prompt');
});

test('a break interval of zero never interrupts', (t) => {
    overlayEnvironment(t, { paused: false });
    const { feature } = build({ settings: { dwBreakIntervalMin: 0 } });

    feature._sessionStart = 1;
    feature._pendingSeconds = 100000;
    feature._tick();

    assert.equal(feature._overlay, null, 'off means off, however long the session ran');
});

test('the shorts ledger accrues separately from the all-video ledger', (t) => {
    overlayEnvironment(t, { paused: false, pathname: '/shorts/abc123' });
    const { feature } = build();

    feature._pendingSeconds = 0;
    feature._pendingShortsSeconds = 0;
    feature._tick();

    assert.equal(feature._pendingSeconds, 1, 'shorts time counts toward the overall day too');
    assert.equal(feature._pendingShortsSeconds, 1, 'and toward the separate shorts budget');
});

test('a new local day starts the persisted counter from zero', (t) => {
    overlayEnvironment(t);
    const settings = { dwWatchTimeToday: { date: '2001-01-01', seconds: 9999 } };
    const { feature } = build({ settings });

    // A stored bucket from another day must not be carried into today, or the
    // daily cap fires immediately every morning.
    assert.equal(feature._persistedToday().seconds, 0);
    assert.notEqual(feature._persistedToday().date, '2001-01-01');
});

// The card sits under YouTube's 10px root, so a button with no size of its own
// reads at 10px. tests/ux-theming-fixes.test.js pins the shared surface rule that
// has to leave this one standing.
test('the prompt button keeps its own type size against the shared surface rule', (t) => {
    overlayEnvironment(t);
    const { feature, styles } = build();
    feature.init();
    const css = styles[0].css;
    feature.destroy();
    assert.match(css, /\.ytkit-wellbeing-btn \{[^}]*\bfont: 700 14px /);
});

test('destroy flushes counted seconds rather than dropping them', (t) => {
    overlayEnvironment(t);
    const settings = {};
    const { feature } = build({ settings });

    feature.init();
    feature._pendingSeconds = 11;
    feature.destroy();

    assert.equal(settings.dwWatchTimeToday?.seconds, 11,
        'closing the tab must not lose the time already counted');
});

test('snoozing the daily limit plays on for five minutes, then it is back', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const realNow = Date.now;
    t.after(() => { Date.now = realNow; });
    let clock = new Date(2026, 11, 23, 12, 0, 0).getTime();
    Date.now = () => clock;
    const settings = { dwDailyCapMin: 1 };
    const { feature, store } = build({ settings });
    feature._pendingSeconds = 60;
    feature._tick();
    const [dismiss, snooze] = feature._overlay.querySelectorAll('button');
    assert.equal(dismiss.textContent, 'Dismiss Until Tomorrow');
    assert.equal(snooze.textContent, 'Snooze 5 Minutes');
    assert.equal(env.video.paused, true);

    snooze.dispatchEvent({ type: 'click' });
    assert.equal(feature._overlay, null);
    assert.equal(env.video.paused, false, 'the video goes on');
    assert.deepEqual(store, {}, 'nothing says "not again today"');
    const { snoozeUntil } = settings.dwWatchTimeToday;
    assert.equal(snoozeUntil, clock + 5 * 60 * 1000);

    clock += 5 * 60 * 1000 - 1000;
    for (let i = 0; i < 40; i += 1) feature._tick();
    assert.equal(feature._overlay, null);
    assert.equal(settings.dwWatchTimeToday.snoozeUntil, snoozeUntil, 'saving the watch time keeps the snooze, for the other tabs');
    clock += 1000;
    feature._tick();
    assert.equal(feature._overlay?.dataset.kind, 'cap');
    feature._clearOverlay();

    // A clock set back an hour must not turn five minutes into 65.
    clock -= 60 * 60 * 1000;
    env.video.paused = false;
    feature._tick();
    assert.equal(feature._overlay?.dataset.kind, 'cap');
    feature._clearOverlay();
});

test('the page dims in five steps before a break, and clears with it', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const settings = { dwBreakIntervalMin: 20, dwDimPage: true };
    const { feature } = build({ settings });
    const root = env.documentRef.documentElement;
    const shown = () => root.getAttribute('data-ytkit-wind-down');
    // Seconds of this session watched after the tick.
    const at = (seconds) => {
        settings.dwWatchTimeToday = undefined;
        feature._sessionStart = 1;
        feature._pendingSeconds = seconds;
        feature._tick();
        return shown();
    };
    assert.equal(at(14 * 60), null);
    assert.equal(at(15 * 60 + 1), '1');
    assert.equal(at(16 * 60 + 1), '2');
    assert.equal(at(17 * 60 + 1), '3');
    assert.equal(at(18 * 60 + 1), '4');
    assert.equal(at(19 * 60 + 1), '5');

    env.video.paused = true;
    feature._tick();
    assert.equal(shown(), '0', 'fades up while paused');
    feature._tick();
    assert.equal(shown(), null, 'and leaves nothing behind');
    env.video.paused = false;
    assert.equal(at(19 * 60 + 30), '5');

    assert.equal(at(20 * 60), '0', 'the reminder is up');
    assert.equal(feature._overlay.dataset.kind, 'break');
    feature._clearOverlay();
    env.video.paused = false;
    feature._tick();
    assert.equal(shown(), null, 'a new session starts bright');

    assert.equal(at(19 * 60 + 30), '5');
    settings.dwDimPage = false;
    feature._tick();
    feature._tick();
    assert.equal(shown(), null);
});

test('the nearest limit decides the dimming, and a dismissed one does not count', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const settings = { dwBreakIntervalMin: 0, dwDailyCapMin: 60, dwDimPage: true };
    const { feature, store } = build({ settings });
    const root = env.documentRef.documentElement;
    const at = (seconds) => {
        settings.dwWatchTimeToday = undefined;
        feature._pendingSeconds = seconds;
        feature._tick();
        return root.getAttribute('data-ytkit-wind-down');
    };
    assert.equal(at(57 * 60 + 1), '3');
    // An interval of five minutes dims over its second half only.
    settings.dwBreakIntervalMin = 5;
    feature._sessionStart = 57 * 60;
    assert.equal(at(57 * 60 + 100), '4', 'the daily limit is nearer');
    assert.equal(at(57 * 60 + 140), '5');
    store.ytkit_dw_cap_dismissed_date = feature._todayKey();
    assert.equal(at(57 * 60 + 100), '0');
    assert.equal(at(57 * 60 + 160), '1');
    feature.destroy();
    assert.equal(root.getAttribute('data-ytkit-wind-down'), null);
});

test('text on a fully dimmed page keeps 4.5:1 in both themes', (t) => {
    t.after(stubEnvironment(t).restore);
    const { feature, styles } = build();
    feature.init();
    feature.destroy();
    const [, perStep] = /body::after,[\s\S]*?rgba\(0,0,0,calc\(var\(--ytkit-wind-down\) \* ([\d.]+)\)\)/.exec(styles[0].css);
    const luminance = (hex) => [1, 3, 5].map((at) => {
        const value = parseInt(hex.slice(at, at + 2), 16) * (1 - 5 * Number(perStep)) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    // YouTube's quiet text and link colors on its page and card grounds.
    for (const [text, ground] of [['#aaaaaa', '#0f0f0f'], ['#aaaaaa', '#272727'], ['#3ea6ff', '#0f0f0f'], ['#606060', '#ffffff'], ['#606060', '#f2f2f2'], ['#065fd4', '#ffffff']]) {
        const [light, dark] = [luminance(text), luminance(ground)].sort((a, b) => b - a);
        const ratio = (light + 0.05) / (dark + 0.05);
        assert.ok(ratio >= 4.5, `${text} on ${ground}: ${ratio.toFixed(2)}`);
    }
});

test('in a private window watch time stays in the tab and still counts toward the limit', (t) => {
    const env = overlayEnvironment(t, { paused: false, pathname: '/shorts/abc' });
    const stored = { date: '', seconds: 0 };
    const settings = { dwDailyCapMin: 60, shortsDailyLimitMin: 0, dwWatchTimeToday: stored };
    const saves = [];
    const { feature } = build({ settings, privateWindow: true, saves });
    const today = feature._todayKey();
    settings.dwWatchTimeToday = { date: today, seconds: 59 * 60 + 30 };

    for (let i = 0; i < 30; i += 1) feature._tick();
    feature._flushToday();
    feature._flushShortsToday();
    assert.deepEqual(settings.dwWatchTimeToday, { date: today, seconds: 59 * 60 + 30 }, 'the saved total is never written');
    assert.equal(settings.shortsWatchTimeToday, undefined);
    assert.deepEqual(saves, [], 'nothing is saved from a private window');
    assert.equal(feature._loadToday().seconds, 60 * 60, 'the regular total plus this tab');
    assert.equal(feature._loadShortsToday().seconds, 30);
    assert.equal(feature._overlay?.dataset.kind, 'cap', 'the limit still applies');
    assert.equal(env.video.paused, true);
    assert.equal(feature.ledgerSettings().shortsWatchTimeToday.seconds, 30,
        'the settings panel\'s "Shorts today" card reads this tab\'s count');
    assert.equal(feature.ledgerSettings().dwDailyCapMin, 60, 'the other settings come along');
});

test('Black Screen First holds the screen black for two seconds before the card, and Reduced Motion drops the fade', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const env = overlayEnvironment(t, { paused: false });
    const settings = { dwBreakIntervalMin: 1, dwBlackScreenFirst: true };
    const { feature, styles } = build({ settings });
    // Torn down in the body: overlayEnvironment's restore is the first after
    // hook, so a destroy() hook would find no window left.
    feature.init();
    try {
        blackScreenChecks(t, env, feature, settings, styles);
    } finally {
        feature.destroy();
    }
});

function blackScreenChecks(t, env, feature, settings, styles) {
    const showBreak = () => {
        env.video.paused = false;
        feature._sessionStart = 1;
        feature._pendingSeconds = 60;
        feature._tick();
        return feature._overlay;
    };

    const overlay = showBreak();
    assert.equal(overlay?.dataset.kind, 'break');
    assert.equal(overlay.dataset.phase, 'black');
    assert.equal(env.video.paused, true, 'the video stops as the screen goes dark');
    const button = overlay.querySelector('.ytkit-wellbeing-btn');
    t.mock.timers.tick(1999);
    assert.equal(overlay.dataset.phase, 'black');
    assert.ok(env.documentRef.activeElement !== button, 'nothing to press while the card is hidden');
    t.mock.timers.tick(1);
    assert.equal(overlay.dataset.phase, 'card');
    assert.ok(env.documentRef.activeElement === button, 'the card takes focus when it shows');

    // Dismissed in the black moment, nothing fires later on a gone prompt.
    feature._clearOverlay();
    const early = showBreak();
    feature._clearOverlay();
    t.mock.timers.tick(2000);
    assert.equal(early.dataset.phase, 'black');
    assert.equal(feature._overlay, null);

    settings.dwBlackScreenFirst = false;
    assert.equal(showBreak().dataset.phase, undefined, 'off, the card shows at once');
    feature._clearOverlay();

    const css = styles[0].css;
    assert.match(css, /\[data-phase="black"\] \.ytkit-wellbeing-card \{ visibility: hidden; \}/);
    assert.match(css, /\.ytkit-wellbeing-overlay\[data-phase="card"\] \{ animation: none; \}/,
        'the overlay does not fade in again from clear when the card shows');
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    assert.match(reduced, /\.ytkit-wellbeing-overlay\[data-phase="black"\],[\s\S]*?\{ animation: none; \}/);
}

test('in hard mode the daily limit stays blocked until local midnight', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const visited = [];
    globalThis.location.assign = (path) => { visited.push(path); };
    const settings = { dwDailyCapMin: 1, dwDailyCapMode: 'hard' };
    const today = build({ settings }).feature._todayKey();
    // Dismissed and snoozed earlier today, back in snooze mode.
    settings.dwWatchTimeToday = { date: today, seconds: 60, snoozeUntil: Date.now() + 60 * 1000 };
    const store = { ytkit_dw_cap_dismissed_date: today };

    let { feature } = build({ settings, store });
    feature._tick();
    let dialog = feature._overlay;
    assert.equal(dialog?.dataset.kind, 'cap', 'an earlier dismissal or snooze does not let it go');
    assert.equal(dialog.dataset.locked, 'true');
    assert.equal(env.video.paused, true, 'reaching the cap pauses the video');
    assert.equal(dialog.querySelectorAll('button').length, 1, 'no dismiss and no snooze');

    const cancel = cancelEvent();
    dialog.dispatchEvent(cancel);
    assert.ok(cancel.prevented && feature._overlay === dialog, 'Escape leaves it up');

    env.video.paused = false;
    feature._tick();
    assert.equal(env.video.paused, true, 'a new video is paused as well');
    assert.ok(feature._overlay === dialog);

    // A reload is a fresh instance reading the same stored day.
    feature._clearOverlay();
    ({ feature } = build({ settings, store }));
    env.video.paused = false;
    feature._tick();
    dialog = feature._overlay;
    assert.equal(dialog?.dataset.locked, 'true', 'still blocked after a reload');

    dialog.querySelectorAll('button')[0].dispatchEvent({ type: 'click' });
    assert.deepEqual(visited, ['/'], 'its one button leaves the video');
    assert.equal(feature._overlay, null);

    env.video.paused = false;
    feature._tick();
    assert.equal(feature._overlay?.dataset.locked, 'true', 'and the next video is blocked again');

    feature._lastTodayKey = '2001-01-01';
    feature._tick();
    assert.equal(feature._overlay, null, 'local midnight clears it');

    env.video.paused = false;
    feature._tick();
    assert.equal(feature._overlay?.dataset.locked, 'true');
    settings.dwDailyCapMode = 'snooze';
    feature._tick();
    assert.equal(feature._overlay, null, 'snooze mode lets go, and today was already dismissed there');
});

test('a locked limit holds a looser change for the lock, restarts on a new one, and lets a stricter one through', () => {
    const hour = 60 * 60 * 1000;
    const locked = { digitalWellbeing: true, dwDailyCapMin: 60, dwDailyCapMode: 'hard', dwCapLockHours: 24 };
    const start = resolveCapLock({}, capRules(locked), 0);
    assert.deepEqual(start.record.rules, capRules(locked), 'turning the lock on applies at once');

    const off = capRules({ ...locked, digitalWellbeing: false, dwDailyCapMode: 'snooze', dwDailyCapMin: 30 });
    const waiting = resolveCapLock(start.record, off, 1000);
    assert.equal(waiting.started, true);
    assert.equal(waiting.pendingUntil, 1000 + 24 * hour);
    assert.deepEqual(waiting.effective, { on: true, daily: 30, weekly: 0, hard: true, lockHours: 24 },
        'the stricter 30 minutes applies now, the rest waits');

    const later = resolveCapLock(waiting.record, off, 1000 + 23 * hour);
    assert.equal(later.started, false);
    assert.equal(later.effective.on, true, 'still held an hour before');
    const other = resolveCapLock(later.record, { ...off, daily: 0 }, 1000 + 23 * hour);
    assert.equal(other.started, true, 'another looser change starts the wait over');
    assert.equal(other.pendingUntil, 1000 + 47 * hour);

    const done = resolveCapLock(later.record, off, 1000 + 24 * hour);
    assert.deepEqual(done.effective, off, 'after the lock the change applies');
    assert.deepEqual(done.record, {}, 'and with Digital Wellbeing off nothing is held');

    const setBack = resolveCapLock(waiting.record, off, 500);
    assert.equal(setBack.pendingUntil, 500 + 24 * hour, 'a clock set back starts the wait over');
});

test('switched off under a lock, Digital Wellbeing holds itself on and keeps blocking until the lock lets go', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    globalThis.location.assign = () => {};
    const settings = { digitalWellbeing: true, dwDailyCapMin: 1, dwDailyCapMode: 'hard', dwCapLockHours: 2 };
    const toasts = [];
    const saves = [];
    const { feature } = build({ settings, toasts, saves });
    settings.dwWatchTimeToday = { date: feature._todayKey(), seconds: 60 };
    feature._tick();
    assert.equal(feature._overlay?.dataset.locked, 'true');
    assert.ok(settings._dwCapLock.rules, 'the lock record is saved');

    settings.digitalWellbeing = false;
    settings.dwDailyCapMode = 'snooze';
    assert.equal(feature.holdsOn(settings), true, 'the runtime keeps it running');
    feature._tick();
    assert.equal(toasts.length, 1, 'a notice says when the change applies');
    assert.match(toasts[0], /takes effect/);
    assert.equal(feature._overlay?.dataset.locked, 'true', 'still blocked');
    assert.equal(saves.at(-1)._dwCapLock.requested.on, false, 'the waiting change survives a reload');

    // Two hours on.
    settings._dwCapLock.since -= 2 * 60 * 60 * 1000 + 1;
    feature._tick();
    assert.equal(feature.holdsOn(settings), false);
    assert.equal(feature._overlay, null, 'the hold ends');
    env.video.paused = false;
    feature._tick();
    assert.equal(feature._overlay, null, 'and it stays out of the way until the runtime stops it');
});

test('the weekly limit counts the whole week, starts with the locale week, and resets with a new one', (t) => {
    const env = overlayEnvironment(t, { paused: false });
    const wednesday = new Date(2027, 0, 6, 12);
    assert.equal(weekKey(wednesday, 'en-US'), '2027-01-03', 'US weeks start on Sunday');
    assert.equal(weekKey(wednesday, 'de-DE'), '2027-01-04', 'German weeks start on Monday');

    const settings = { dwWeeklyCapMin: 120 };
    const { feature } = build({ settings });
    const week = feature._weekKey();
    settings.dwWatchTimeToday = { date: feature._todayKey(), seconds: 10 };
    settings.dwWatchTimeWeek = { week, seconds: 120 * 60 - 1 };
    feature._tick();
    assert.equal(feature._overlay?.dataset.kind, 'cap', 'the last second of the week reaches it');
    const text = feature._overlay.children[0].children.find((node) => node.className === 'ytkit-wellbeing-msg').textContent;
    assert.match(text, /watched 120 minutes this week/);
    feature._clearOverlay();

    feature._flushToday();
    assert.equal(settings.dwWatchTimeWeek.seconds, 120 * 60, 'the counted second joins the week');
    assert.equal(settings.dwWatchTimeToday.seconds, 11);

    settings.dwWatchTimeWeek = { week: '2001-01-01', seconds: 999999 };
    assert.equal(feature._loadWeek().seconds, 11, 'a new week starts from today');
    env.video.paused = false;
});
