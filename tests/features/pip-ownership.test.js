'use strict';

// Cross-tab Picture-in-Picture ownership. `__ytkit_videoPopped` coordinates PiP
// within ONE page; nothing coordinated across tabs, so popping out in a second
// tab left the first still playing into the same speakers. What is guaranteed
// here is that the losing tab stops playing and clears its own state — what the
// browser does with the other PiP window varies by engine and is not asserted.

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { sources } = require('../helpers/source');

// Lift the helper out of the monolith and give each "tab" its own end of a
// fake tab-signal bus so two tabs can be driven against each other
// in-process. `bus` null means the core never exported the signal API.
function loadOwnership(bus) {
    const start = sources.ytkit.indexOf('const PipOwnership = (() => {');
    const end = sources.ytkit.indexOf('\n    })();', start) + '\n    })();'.length;
    assert.ok(start > -1 && end > start, 'the PipOwnership helper must exist');
    const tab = bus ? bus.join() : {};
    const sandbox = {
        console,
        onTabSignal: tab.onTabSignal,
        postTabSignal: tab.postTabSignal,
        DebugManager: { log() {} }
    };
    return vm.runInNewContext(`${sources.ytkit.slice(start, end)}\nPipOwnership`, sandbox);
}

// What core/storage.js does between tabs: a signal posted by one tab reaches
// every other tab's listeners on that name, never the sender's own.
function makeBus() {
    const tabs = [];
    const posted = [];
    function join() {
        const listeners = new Map();
        const self = { listeners };
        tabs.push(self);
        return {
            onTabSignal(name, listener) {
                if (!listeners.has(name)) listeners.set(name, new Set());
                listeners.get(name).add(listener);
                return () => listeners.get(name)?.delete(listener);
            },
            postTabSignal(name, payload) {
                posted.push({ name, payload });
                for (const peer of tabs) {
                    if (peer === self) continue;
                    for (const listener of peer.listeners.get(name) || []) listener(payload);
                }
                return Promise.resolve(true);
            }
        };
    }
    return { join, posted };
}

test('a second tab claiming PiP releases the first', () => {
    const bus = makeBus();
    const tabA = loadOwnership(bus);
    const tabB = loadOwnership(bus);

    let aReleased = 0;
    let bReleased = 0;

    assert.equal(tabA.claim(() => { aReleased += 1; }), true);
    assert.equal(aReleased, 0, 'claiming must not release the claimer');

    tabB.claim(() => { bReleased += 1; });
    assert.equal(aReleased, 1, 'the tab that had PiP must give it up');
    assert.equal(bReleased, 0);

    // Ownership is not re-delivered: A already let go.
    tabB.claim(() => { bReleased += 1; });
    assert.equal(aReleased, 1, 'a released tab must not be told twice');
});

test('the loser stops holding local state so a later claim is a no-op for it', () => {
    const bus = makeBus();
    const tabA = loadOwnership(bus);
    const tabB = loadOwnership(bus);

    tabA.claim(() => {});
    assert.equal(tabA._state().holdsLocal, true);
    tabB.claim(() => {});
    assert.equal(tabA._state().holdsLocal, false, 'the losing tab must drop its handler');

    // And an explicit release (PiP closed by the user) does the same.
    assert.equal(tabB._state().holdsLocal, true);
    tabB.release();
    assert.equal(tabB._state().holdsLocal, false);
});

test('missing tab signals degrade instead of throwing', () => {
    const ownership = loadOwnership(null);
    // An invalidated extension context leaves no signal API; PiP must still
    // work, just without cross-tab coordination.
    assert.equal(ownership.claim(() => {}), false);
    assert.equal(ownership._state().hasChannel, false);
    assert.doesNotThrow(() => ownership.release());
    assert.doesNotThrow(() => ownership.close());
});

test('a page-side BroadcastChannel post cannot take PiP from a tab', () => {
    // The old transport was a BroadcastChannel page script could open under
    // the same name. Prove that path is gone: a channel on the old name, and
    // a forged message on it, reach nothing.
    const bus = makeBus();
    const channels = [];
    const start = sources.ytkit.indexOf('const PipOwnership = (() => {');
    const end = sources.ytkit.indexOf('\n    })();', start) + '\n    })();'.length;
    const tab = bus.join();
    const ownership = vm.runInNewContext(`${sources.ytkit.slice(start, end)}\nPipOwnership`, {
        console,
        onTabSignal: tab.onTabSignal,
        postTabSignal: tab.postTabSignal,
        BroadcastChannel: function (name) { channels.push(name); return { postMessage() {}, close() {} }; },
        DebugManager: { log() {} }
    });
    let released = 0;
    ownership.claim(() => { released += 1; });
    assert.deepEqual(channels, [], 'PiP ownership must not open a BroadcastChannel');
    assert.equal(released, 0);
    assert.equal(ownership._state().holdsLocal, true);
});

test('a handler that throws does not break the claiming tab', () => {
    const bus = makeBus();
    const tabA = loadOwnership(bus);
    const tabB = loadOwnership(bus);

    tabA.claim(() => { throw new Error('window already gone'); });
    assert.doesNotThrow(() => tabB.claim(() => {}),
        'a torn-down PiP window in another tab must not break this one');
    assert.equal(tabA._state().holdsLocal, false);
});

test('every PiP entry point claims and releases ownership', () => {
    // Three code paths open PiP: popOutPlayer's Document PiP, its legacy
    // fallback, and pipButton. If one skips the announcement the handoff
    // depends on which button the user pressed.
    const claims = sources.ytkit.match(/PipOwnership\.claim\(/g) || [];
    assert.equal(claims.length, 3, 'all three PiP entry points must claim ownership');

    const releases = sources.ytkit.match(/PipOwnership\.release\(\)/g) || [];
    assert.ok(releases.length >= 3, 'each entry point must release when its PiP ends');

    // The losing tab pauses; that is the symptom being fixed.
    assert.match(sources.ytkit, /PipOwnership\.claim\(\(\) => \{[\s\S]{0,260}?video\.pause\(\);/,
        'the loss handler must stop playback, not just close a window');
});

test('PiP ownership does not ride on the pauseOtherTabs channel', () => {
    const start = sources.ytkit.indexOf('const PipOwnership = (() => {');
    const block = sources.ytkit.slice(start, start + 2600);
    assert.match(block, /const SIGNAL_NAME = 'pip-ownership';/,
        'pauseOtherTabs is independently toggleable, so PiP handoff must not depend on it being on');
    assert.doesNotMatch(block, /'pause-sync'/, 'and must not share its signal name');
});

// ── UI font family ─────────────────────────────────────────────────────
// A free-text font-family is a CSS injection surface. The setting only ever
// selects a key; the stacks live in code.
test('the UI font setting selects a curated stack, never user text', () => {
    const start = sources.ytkit.indexOf("id: 'uiFontFamily'");
    assert.ok(start > -1, 'the UI font feature must exist');
    const block = sources.ytkit.slice(start, start + 2600);

    assert.match(block, /type: 'select'/, 'a free-text field would put user input into CSS');
    assert.match(block, /const stack = this\._STACKS\[choice\];/);
    assert.match(block, /if \(!stack\) return;/,
        'an unrecognised value must inject nothing at all, not a default guess');
    assert.doesNotMatch(block, /font-family: \$\{choice\}/,
        'the chosen KEY must never reach the stylesheet');

    // The player chrome lays its controls out against Roboto metrics.
    assert.doesNotMatch(block, /movie_player|html5-video-player/,
        'the override must not touch the player');
});
