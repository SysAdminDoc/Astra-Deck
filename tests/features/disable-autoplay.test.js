'use strict';

// YouTube draws the autoplay switch before it listens to it. One click two
// seconds after a page load was lost whenever the page was slower than that,
// and autoplay stayed on with nothing to show for it.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature, fakeTreeDocument, selectorMatches } = require('../helpers/monolith');

function openWatchPage({ drawnAt = 0, listensAt = 0, buttonClass = 'ytp-button ytp-autonav-toggle' } = {}) {
    const document = fakeTreeDocument();
    const page = { videoId: 'aaaaaaaaaaa', path: '/watch', clicks: 0 };
    let now = 0;
    let timers = [];
    let navigate;
    const button = document.createElement('button');
    button.className = buttonClass;
    button.dataset.tooltipTargetId = 'ytp-autonav-toggle-button';
    button.setAttribute('data-tooltip-target-id', 'ytp-autonav-toggle-button');
    const toggle = document.createElement('div');
    toggle.className = 'ytp-autonav-toggle-button';
    toggle.setAttribute('aria-checked', 'true');
    button.appendChild(toggle);
    const flip = () => toggle.setAttribute('aria-checked', String(toggle.getAttribute('aria-checked') !== 'true'));
    toggle.click = () => { page.clicks += 1; if (now >= listensAt) flip(); };
    const draw = () => { if (now >= drawnAt && !button.parentElement) document.body.appendChild(button); };
    draw();
    const feature = loadFeature('disableAutoplayNext', {
        document,
        Date: { now: () => now },
        // Chrome runs a hidden tab's timers about once a minute.
        setTimeout: (fn, delay) => {
            const timer = { fn, at: document.hidden ? Math.ceil((now + delay) / 60000) * 60000 : now + delay };
            timers.push(timer);
            return timer;
        },
        clearTimeout: (timer) => { timers = timers.filter((entry) => entry !== timer); },
        isWatchPagePath: () => page.path === '/watch',
        getVideoId: () => page.videoId,
        addNavigateRule: (_id, fn) => { navigate = fn; fn(); },
        removeNavigateRule() {}
    });
    return {
        feature, page, document, isOn: () => toggle.getAttribute('aria-checked') === 'true',
        pending: () => timers.length,
        go: (videoId) => { page.videoId = videoId; navigate(); },
        press() {
            for (const handler of document.listeners.get('click')) handler({ type: 'click', isTrusted: true, target: toggle });
            flip();
        },
        turnOnByItself: () => toggle.setAttribute('aria-checked', 'true'),
        wait(ms) {
            for (const end = now + ms; ;) {
                const next = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
                if (!next) { now = end; draw(); return; }
                timers = timers.filter((timer) => timer !== next);
                now = next.at;
                draw();
                next.fn();
            }
        }
    };
}

test('a click YouTube ignored is tried again until the switch is off', () => {
    const page = openWatchPage({ drawnAt: 700, listensAt: 4000 });
    page.feature.init();
    page.wait(3500);
    assert.equal(page.isOn(), true);
    page.wait(1000);
    assert.equal(page.isOn(), false);
    const { clicks } = page.page;
    page.wait(60000);
    assert.equal(page.page.clicks, clicks, 'nothing is pressed once it is off');
    assert.equal(page.pending(), 0, 'and the checking ends');
});

test('a switch that shows up late, or turns itself back on, is still caught', () => {
    const late = openWatchPage({ drawnAt: 12000 });
    late.feature.init();
    late.wait(13000);
    assert.equal(late.isOn(), false);

    const restored = openWatchPage();
    restored.feature.init();
    assert.equal(restored.isOn(), false);
    restored.turnOnByItself();
    restored.wait(600);
    assert.equal(restored.isOn(), false);
});

test('a tab opened in the background is still handled once it is looked at', () => {
    const page = openWatchPage({ drawnAt: 120000 });
    page.document.hidden = true;
    page.feature.init();
    page.wait(100000);
    page.document.hidden = false;
    page.wait(21000);
    assert.equal(page.isOn(), false);
});

test('looking at the tab between two of its once-a-minute checks does not end them', () => {
    const page = openWatchPage({ drawnAt: 125000 });
    page.document.hidden = true;
    page.feature.init();
    page.wait(70000);
    page.document.hidden = false;
    page.wait(56000);
    assert.equal(page.isOn(), false);

    const never = openWatchPage({ drawnAt: Infinity });
    never.document.hidden = true;
    never.feature.init();
    never.wait(70000);
    never.document.hidden = false;
    never.wait(100000);
    assert.equal(never.pending(), 0, 'a page with no switch still ends the checking');
});

test('turning autoplay back on by hand holds in the older button too', () => {
    const page = openWatchPage({ buttonClass: 'ytp-button' });
    page.feature.init();
    page.wait(2000);
    page.press();
    page.wait(20000);
    assert.equal(page.isOn(), true);
});

test('turning autoplay back on by hand holds for that video only', () => {
    const page = openWatchPage();
    page.feature.init();
    page.wait(2000);
    page.press();
    assert.equal(page.isOn(), true);
    page.wait(20000);
    assert.equal(page.isOn(), true);
    page.go('aaaaaaaaaaa');
    page.wait(2000);
    assert.equal(page.isOn(), true, 'a jump inside the same video changes nothing');
    page.go('bbbbbbbbbbb');
    page.wait(1000);
    assert.equal(page.isOn(), false);
});

test('it leaves other pages alone and stops when it is turned off', () => {
    const page = openWatchPage({ listensAt: 5000 });
    page.page.path = '/';
    page.feature.init();
    page.wait(5000);
    assert.equal(page.page.clicks, 0);
    page.page.path = '/watch';
    page.go('ccccccccccc');
    page.turnOnByItself();
    page.feature.destroy();
    page.wait(20000);
    assert.deepEqual([page.isOn(), page.pending()], [true, 0]);
});

test('hiding the switch hides the button it sits in', () => {
    // YouTube nests the switch in a 48 px button. Hiding only the switch left
    // that button behind, blank and still clickable.
    const document = fakeTreeDocument();
    const button = document.createElement('button');
    button.className = 'ytp-button ytp-autonav-toggle';
    document.body.appendChild(button);
    let hidden = '';
    loadFeature('hiddenPlayerControlsManager', {
        document,
        appState: { settings: { hiddenPlayerControls: ['autoplay'] } },
        injectStyle: (selectors) => { hidden = selectors; }
    }).init();
    assert.ok(selectorMatches(hidden, button), hidden);
});
