'use strict';

// Render assertions for the UI-building monolith features whose tests only
// ever exercised their pure helpers. A source pin cannot tell a working
// renderer from a broken one, and the shared fake DOM grew real attach
// semantics in v4.79.0 precisely so these could be written: build the tree,
// then read `children`, `textContent` and class state off it.
//
// Every assertion here is bait-verified — the shipped source was mutated and
// the test confirmed to fail — so a silent renderer regression cannot pass.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFeature, fakeNode, fakeDocument } = require('../helpers/monolith');

function collect(node, className) {
    const found = [];
    (function walk(current) {
        if (!current) return;
        if (current.classList?.contains?.(className)) found.push(current);
        (current.children || []).forEach(walk);
    })(node);
    return found;
}

function textOf(node, className) {
    return collect(node, className).map((element) => element.textContent);
}


// A document whose elements answer descendant queries and can take focus.
// Several renderers read a node back out of the tree they just built
// (`chip.querySelector('.sleep-time')`) or move focus into it, and the shared
// fake stops short of both.
// Translate through a shipped catalogue, the way the extension does when that
// locale is active.
function catalogueT(locale) {
    const catalogue = JSON.parse(require('node:fs').readFileSync(require('node:path').join(
        __dirname, '..', '..', 'extension', '_locales', locale, 'messages.json'), 'utf8'));
    return (key, fallback) => catalogue[key]?.message ?? fallback;
}

function renderDocument(resolve = () => []) {
    const doc = fakeDocument(resolve);
    const create = doc.createElement.bind(doc);
    doc.activeElement = null;
    // Every element this document makes reports this box until a test says
    // otherwise, so a renderer that rebuilds its node still measures something.
    doc.elementRect = { width: 0, height: 0 };
    // Renderers that own a dismiss-on-outside-click listener bind it on the
    // document; record the handlers so a test can drive them.
    doc.listeners = new Map();
    doc.addEventListener = (type, handler) => {
        if (!doc.listeners.has(type)) doc.listeners.set(type, new Set());
        doc.listeners.get(type).add(handler);
    };
    doc.removeEventListener = (type, handler) => { doc.listeners.get(type)?.delete(handler); };
    doc.createElement = (tag) => {
        const node = create(tag);
        node.focus = () => { doc.activeElement = node; };
        node.blur = () => { if (doc.activeElement === node) doc.activeElement = null; };
        // Legacy clipboard fallbacks stage a textarea and select it.
        node.select = () => {};
        node.setSelectionRange = () => {};
        node.querySelectorAll = (selector) => collectMatching(node, selector);
        node.querySelector = (selector) => collectMatching(node, selector)[0] || null;
        // The launcher's edit mode slots its add form in ahead of a divider.
        node.before = (...nodes) => {
            const siblings = node.parentElement?.children;
            if (!siblings) return;
            for (const inserted of nodes) inserted.parentElement = node.parentElement;
            siblings.splice(siblings.indexOf(node), 0, ...nodes);
        };
        // Positioned surfaces clamp themselves against their own measured box.
        node.rect = { ...doc.elementRect };
        node.getBoundingClientRect = () => node.rect;
        node.handlers = new Map();
        node.addEventListener = (type, handler) => node.handlers.set(type, handler);
        node.removeEventListener = (type) => node.handlers.delete(type);
        node.contains = (other) => {
            if (other === node) return true;
            const stack = [...(node.children || [])];
            while (stack.length) {
                const child = stack.pop();
                if (child === other) return true;
                stack.push(...(child.children || []));
            }
            return false;
        };
        return node;
    };
    // SVG icons are built through createElementNS, which the shared fake does
    // not carry; the nodes behave the same for every assertion made here.
    doc.createElementNS = (_namespace, tag) => doc.createElement(tag);
    doc.body.appendChild = doc.body.appendChild.bind(doc.body);
    return doc;
}

function collectMatching(root, selector) {
    const found = [];
    (function walk(node) {
        for (const child of node.children || []) {
            let matched = false;
            try { matched = child.matches?.(selector); } catch (_) { matched = false; }
            if (matched) found.push(child);
            walk(child);
        }
    })(root);
    return found;
}

// ── timestampBookmarks ─────────────────────────────────────────────────
function bookmarksFixture({ bookmarks = {}, videoId = 'abc12345678' } = {}) {
    const store = new Map([['ytkit-bookmarks', bookmarks]]);
    const toasts = [];
    const panel = fakeNode({ tag: 'div', attributes: { class: 'ytkit-bookmarks-body' } });
    const countEl = fakeNode({ tag: 'span' });
    const statusEl = fakeNode({ tag: 'p' });
    const feature = loadFeature('timestampBookmarks', {
        document: fakeDocument(() => []),
        getVideoId: () => videoId,
        showToast: (message, _colour, options) => toasts.push({ message, options }),
        StorageManager: {
            get: (key, fallback) => (store.has(key) ? store.get(key) : fallback),
            set: (key, value) => store.set(key, value)
        },
        // The monolith's shared sanitiser caps counts and note length. The
        // renderer is what is under test here, so pass the records through.
        sanitizeTimestampBookmarks: (value) => (value && typeof value === 'object' ? value : {})
    });
    feature._panel = panel;
    feature._countEl = countEl;
    feature._statusEl = statusEl;
    return { feature, panel, countEl, statusEl, store, toasts };
}

test('timestampBookmarks renders the empty state with its own copy, not a bare list', () => {
    const { feature, panel, countEl, statusEl } = bookmarksFixture();

    feature._renderPanel();

    assert.equal(countEl.textContent, '0 Saved');
    assert.match(statusEl.textContent, /Save important moments here/);
    assert.equal(panel.getAttribute('aria-label'), '0 bookmarks for this video');
    assert.equal(panel.children.length, 1);
    const empty = panel.children[0];
    assert.equal(empty.className, 'ytkit-bookmarks-empty');
    assert.deepEqual(
        Array.from(empty.children, (child) => child.className),
        ['ytkit-bookmarks-empty-title', 'ytkit-bookmarks-empty-copy']
    );
    assert.equal(empty.children[0].textContent, 'No bookmarks yet');
    assert.equal(collect(panel, 'ytkit-bookmarks-list').length, 0);
});

test('timestampBookmarks renders one row per stored bookmark, with its stamp and note', () => {
    const { feature, panel, countEl, statusEl } = bookmarksFixture({
        bookmarks: {
            abc12345678: [
                { t: 62, n: 'the good bit', d: 1 },
                { t: 3725, n: '', d: 2 }
            ]
        }
    });

    feature._renderPanel();

    assert.equal(countEl.textContent, '2 Saved');
    assert.match(statusEl.textContent, /Jump back to saved moments/);
    assert.equal(panel.getAttribute('aria-label'), '2 bookmarks for this video');
    const list = collect(panel, 'ytkit-bookmarks-list');
    assert.equal(list.length, 1);
    assert.equal(list[0].getAttribute('role'), 'list');

    const rows = collect(panel, 'ytkit-bookmark-row');
    assert.equal(rows.length, 2);
    assert.equal(rows[0].getAttribute('role'), 'listitem');

    // The stamp is formatted, not raw seconds, and rolls into hours.
    assert.deepEqual(textOf(panel, 'ytkit-bookmark-ts'), ['1:02', '1:02:05']);

    // The meta line tells the two states apart, which is the only visible
    // difference between a bookmark with a note and one without.
    assert.deepEqual(textOf(panel, 'ytkit-bookmark-jump-meta'), [
        'Saved note included',
        'Add a note to remember why it matters'
    ]);

    const notes = collect(panel, 'ytkit-bookmark-note');
    assert.deepEqual(Array.from(notes, (input) => input.value), ['the good bit', '']);
    assert.equal(notes[0].getAttribute('aria-label'), 'Note for bookmark at 1:02');
});

test('timestampBookmarks re-renders in place rather than stacking a second list', () => {
    const { feature, panel } = bookmarksFixture({
        bookmarks: { abc12345678: [{ t: 10, n: '', d: 1 }] }
    });

    feature._renderPanel();
    feature._renderPanel();
    feature._renderPanel();

    assert.equal(collect(panel, 'ytkit-bookmarks-list').length, 1);
    assert.equal(collect(panel, 'ytkit-bookmark-row').length, 1);
});

test('timestampBookmarks writes an edited note back and re-renders it', () => {
    const { feature, panel, store } = bookmarksFixture({
        bookmarks: { abc12345678: [{ t: 10, n: '', d: 1 }] }
    });

    feature._renderPanel();
    const note = collect(panel, 'ytkit-bookmark-note')[0];
    assert.equal(note.getAttribute('aria-label'), 'Note for bookmark at 0:10');

    note.value = 'why it matters';
    note.onchange();

    assert.equal(store.get('ytkit-bookmarks').abc12345678[0].n, 'why it matters');
    assert.equal(collect(panel, 'ytkit-bookmark-note')[0].value, 'why it matters');
    assert.equal(textOf(panel, 'ytkit-bookmark-jump-meta')[0], 'Saved note included',
        'the meta line must follow the note that was just saved');
});

test('timestampBookmarks deleting the last bookmark falls back to the empty state, and Undo restores the row', () => {
    const { feature, panel, toasts } = bookmarksFixture({
        bookmarks: { abc12345678: [{ t: 45, n: 'keep me', d: 1 }] }
    });

    feature._renderPanel();
    assert.equal(collect(panel, 'ytkit-bookmark-row').length, 1);

    feature._deleteBookmark('abc12345678', 0);

    assert.equal(collect(panel, 'ytkit-bookmark-row').length, 0);
    assert.equal(collect(panel, 'ytkit-bookmarks-empty').length, 1,
        'an emptied panel shows the empty state, not a blank list');

    const undo = toasts.at(-1)?.options?.action;
    assert.equal(typeof undo?.onClick, 'function', 'a delete must offer Undo');
    undo.onClick();

    assert.equal(collect(panel, 'ytkit-bookmark-row').length, 1);
    assert.equal(textOf(panel, 'ytkit-bookmark-ts')[0], '0:45');
    assert.equal(collect(panel, 'ytkit-bookmark-note')[0].value, 'keep me',
        'Undo must restore the note as well as the timestamp');
});

// ── sleepTimer ─────────────────────────────────────────────────────────
function sleepTimerFixture() {
    const player = fakeNode({ tag: 'div', attributes: { class: 'ytp-chrome-bottom' } });
    const announced = [];
    const toasts = [];
    const video = { paused: false, pause() { this.paused = true; } };
    const doc = renderDocument((selector) => (selector === '.ytp-chrome-bottom' ? player : []));
    const feature = loadFeature('sleepTimer', {
        document: doc,
        announceA11y: (message) => announced.push(message),
        showToast: (message) => toasts.push(message),
        getMainVideoElement: () => video,
        setInterval: () => 1,
        clearInterval: () => {}
    });
    return { feature, player, announced, toasts, video, doc };
}

test('sleepTimer renders a countdown chip with the controls that drive it', () => {
    const { feature, player, announced } = sleepTimerFixture();

    feature._start(30);

    assert.equal(player.children.length, 1);
    const chip = player.children[0];
    assert.equal(chip.className, 'ytkit-sleep-timer-chip');
    assert.equal(chip.getAttribute('role'), 'status');
    assert.equal(chip.getAttribute('aria-live'), 'polite');
    assert.deepEqual(Array.from(chip.children, (child) => child.textContent),
        ['Sleep:', '30:00', '+5', 'Cancel']);
    assert.equal(chip.children[2].getAttribute('aria-label'), 'Add 5 minutes to sleep timer');
    assert.equal(chip.children[3].getAttribute('aria-label'), 'Cancel sleep timer');
    assert.ok(announced.some((message) => /set for 30 minutes/i.test(message)));
});

test('sleepTimer ticks the chip down and never renders a second one', () => {
    const { feature, player } = sleepTimerFixture();

    feature._start(2);
    feature._endsAt = Date.now() + 65_000;
    feature._tick();

    assert.equal(player.children.length, 1, 'the chip is replaced, not stacked');
    assert.equal(player.children[0].querySelector('.sleep-time').textContent, '1:05');

    feature._start(5);
    assert.equal(player.children.length, 1, 'restarting removes the previous chip');

    // The renderer carries its own guard, and it has to: a re-render outside
    // _start() (a player rebuild after an SPA navigation) would otherwise
    // leave one dead chip per pass.
    feature._renderChip();
    feature._renderChip();
    assert.equal(player.children.length, 1, 'a bare re-render replaces the chip in place');
});

test('sleepTimer elapsing pauses the video and takes its chip off the player', () => {
    const { feature, player, video, announced, toasts } = sleepTimerFixture();

    feature._start(1);
    feature._endsAt = Date.now() - 1;
    feature._tick();

    assert.equal(video.paused, true);
    assert.equal(player.children.length, 0, 'an elapsed timer leaves no chip behind');
    assert.equal(feature._chip, null);
    assert.ok(announced.some((message) => /elapsed/i.test(message)));
    assert.ok(toasts.some((message) => /timer is up\. Playback paused/i.test(message)),
        'the toast says why the video stopped');
});

test('sleepTimer rejects an out-of-range value in the popover instead of starting', () => {
    const { feature, player } = sleepTimerFixture();

    feature._showTimerPopover(null);
    assert.equal(player.children.length, 1);
    const popover = player.children[0];
    assert.equal(popover.className, 'ytkit-sleep-popover');
    assert.equal(popover.getAttribute('role'), 'dialog');

    const input = popover.querySelector('input');
    assert.equal(input.value, '30', 'the popover opens on a usable default');
    const error = popover.querySelector('[role="alert"]');
    assert.equal(error.textContent, '');

    input.value = '900';
    assert.equal(feature._startFromInput(input, error), false);
    assert.match(error.textContent, /1 to 180 minutes/);
    assert.equal(feature._interval, null, 'a rejected value must not start the timer');

    input.value = '45';
    assert.equal(feature._startFromInput(input, error), true);
    assert.equal(player.children.length, 1, 'the popover gives way to the chip');
    assert.equal(player.children[0].className, 'ytkit-sleep-timer-chip');
    assert.equal(player.children[0].querySelector('.sleep-time').textContent, '45:00');
});

test('sleepTimer chip, popover and announcements come from the catalogue', () => {
    const player = fakeNode({ tag: 'div', attributes: { class: 'ytp-chrome-bottom' } });
    const announced = [];
    const doc = renderDocument((selector) => (selector === '.ytp-chrome-bottom' ? player : []));
    const feature = loadFeature('sleepTimer', {
        document: doc,
        t: catalogueT('de'),
        announceA11y: (message) => announced.push(message),
        showToast: () => {},
        getMainVideoElement: () => ({ paused: true }),
        setInterval: () => 1,
        clearInterval: () => {}
    });

    feature._showTimerPopover(null);
    const popover = player.children[0];
    assert.equal(popover.getAttribute('aria-label'), 'Sleeptimer stellen');
    assert.equal(popover.querySelector('label').textContent, 'Minuten');
    assert.deepEqual(Array.from(popover.querySelectorAll('button'), (button) => button.textContent).slice(-2),
        ['Abbrechen', 'Starten']);
    const input = popover.querySelector('input');
    const error = popover.querySelector('[role="alert"]');
    input.value = '900';
    feature._startFromInput(input, error);
    assert.equal(error.textContent, 'Geben Sie einen Wert von 1 bis 180 Minuten ein.');

    feature._start(30);
    const chip = player.children[0];
    assert.deepEqual(Array.from(chip.children, (child) => child.textContent),
        ['Sleeptimer:', '30:00', '+5', 'Abbrechen']);
    assert.equal(chip.children[2].title, '5 Minuten hinzufügen');
    assert.equal(chip.children[2].getAttribute('aria-label'), '5 Minuten zum Sleeptimer hinzufügen');
    assert.equal(chip.children[3].title, 'Sleeptimer abbrechen');
    assert.equal(chip.children[3].getAttribute('aria-label'), 'Sleeptimer abbrechen');

    chip.children[3].handlers.get('click')();
    assert.equal(announced.at(-1), 'Sleeptimer abgebrochen.');
    feature._start(1);
    feature._endsAt = Date.now() - 1;
    feature._tick();
    assert.equal(announced.at(-1), 'Der Sleeptimer ist abgelaufen. Wiedergabe pausiert.');
});

// ── watchHistoryAnalytics ──────────────────────────────────────────────
function analyticsFixture(stats, { refuseModal = false } = {}) {
    const doc = renderDocument(() => []);
    const calls = [];
    const create = doc.createElement;
    // A browser's <dialog> as far as the dashboard can see it.
    doc.createElement = (tag) => {
        const node = create(tag);
        if (tag === 'dialog') {
            node.open = false;
            node.showModal = () => {
                if (refuseModal) throw new Error('refused');
                calls.push('showModal');
                node.open = true;
            };
            node.close = () => { calls.push('close'); node.open = false; };
            const remove = node.remove.bind(node);
            node.remove = () => { calls.push('remove'); remove(); };
        }
        return node;
    };
    const feature = loadFeature('watchHistoryAnalytics', {
        document: doc,
        HTMLElement: function HTMLElement() {},
        STORAGE_KEYS: { watchTime: 'ytkit-watch-time' },
        StorageManager: { get: (_key, fallback) => stats || fallback, set() {} },
        sanitizeWatchTimeStats: (value) => ({ days: value?.days || {}, total: value?.total || 0 }),
        YTKitCore: { toast: { raiseActiveToasts: () => calls.push('raise') } }
    });
    return { feature, doc, calls };
}

function dayKey(offset) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
}

test('watchHistoryAnalytics renders an empty state rather than thirty zero-height bars', () => {
    const { feature, doc } = analyticsFixture({ days: {}, total: 0 });

    feature._open();

    assert.equal(doc.body.children.length, 1);
    const overlay = doc.body.children[0];
    const card = overlay.children[0];
    assert.equal(overlay.tagName.toLowerCase(), 'dialog');
    assert.equal(overlay.getAttribute('aria-labelledby'), 'ytkit-wha-title');
    assert.equal(collect(card, 'ytkit-wha-chart').length, 0, 'no chart is drawn with no data');
    assert.equal(collect(card, 'ytkit-wha-stats').length, 0);
    const empty = collect(card, 'ytkit-wha-empty');
    assert.equal(empty.length, 1);
    assert.equal(textOf(card, 'ytkit-wha-empty-title')[0], 'No watch time tracked yet');
    assert.ok(doc.activeElement === card, 'the dialog takes focus when it opens');
});

test('watchHistoryAnalytics draws one column per day and totals only the tracked ones', () => {
    const { feature, doc } = analyticsFixture({
        days: { [dayKey(0)]: 3600, [dayKey(3)]: 1800 },
        total: 7200
    });

    feature._open();

    const card = doc.body.children[0].children[0];
    assert.equal(collect(card, 'ytkit-wha-empty').length, 0);
    assert.equal(collect(card, 'ytkit-wha-col').length, 30, 'the window is thirty days wide');

    // Total 1h30m over 30 days, 2 of them active, and the all-time figure is
    // the stored one rather than the windowed sum.
    assert.deepEqual(textOf(card, 'ytkit-wha-stat-v'), ['1h 30m', '3m', '2/30', '2h 0m']);
    assert.deepEqual(textOf(card, 'ytkit-wha-stat-l'),
        ['Total (30d)', 'Daily avg', 'Active days', 'All time']);

    // The tallest tracked day is the 100% bar and the untracked ones are flat,
    // which is what makes the chart readable at all.
    const bars = collect(card, 'ytkit-wha-bar');
    assert.equal(bars.length, 30);
    assert.equal(bars.at(-1).style.height, '100%', 'today holds the largest value');
    assert.equal(bars.at(-4).style.height, '50%');
    assert.equal(bars[0].style.height, '0%');
    assert.match(bars.at(-1).title, /: 1h 0m$/);
});

test('watchHistoryAnalytics opens as a real modal, with no hand-written role to go stale', () => {
    const { feature, doc, calls } = analyticsFixture({ days: {}, total: 0 });

    feature._open();

    const overlay = doc.body.children[0];
    const card = overlay.children[0];
    assert.deepEqual(calls, ['showModal', 'raise'],
        'a toast already up moves inside once the rest of the page has gone inert');
    for (const node of [overlay, card]) {
        assert.equal(node.getAttribute('role'), null);
        assert.equal(node.getAttribute('aria-modal'), null);
    }
    assert.ok(doc.activeElement === card, 'focus starts on the card, not on the close button');
});

test('watchHistoryAnalytics still opens if the browser refuses the modal', () => {
    const { feature, doc, calls } = analyticsFixture({ days: {}, total: 0 }, { refuseModal: true });

    feature._open();

    assert.equal(doc.body.children.length, 1);
    assert.ok(doc.activeElement === doc.body.children[0].children[0]);
    assert.deepEqual(calls, []);
});

test('watchHistoryAnalytics lets a hosted toast out before the dialog leaves', () => {
    const { feature, calls } = analyticsFixture({ days: {}, total: 0 });

    feature._open();
    calls.length = 0;
    feature._closeOverlay();

    assert.deepEqual(calls, ['close', 'raise', 'remove'],
        'closed first so the toast stops looking inside, and moved before the removal takes it along');
    assert.ok(!feature._modal, 'nothing left to close');
});

test('watchHistoryAnalytics follows the browser closing it, and only for the dialog on screen', () => {
    const { feature, doc, calls } = analyticsFixture({ days: {}, total: 0 });

    feature._open();
    const first = doc.body.children[0];
    first.open = false;
    first.handlers.get('close')();
    assert.equal(doc.body.children.length, 0, 'Escape closes the dialog, and the dashboard follows');
    assert.ok(!feature._modal, 'nothing left to close');
    assert.equal(calls.includes('close'), false, 'the browser already closed it');

    feature._open();
    const second = doc.body.children[0];
    first.handlers.get('close')();
    assert.ok(feature._modal === second, 'a queued close from the last one leaves this one alone');
    assert.equal(doc.body.children.length, 1);
});

test('watchHistoryAnalytics closes on the dim and not on the card', () => {
    const { feature, doc } = analyticsFixture({ days: {}, total: 0 });

    feature._open();
    const overlay = doc.body.children[0];
    const card = overlay.children[0];
    const pressAndRelease = (from, to) => {
        overlay.onpointerdown({ target: from });
        overlay.onclick({ target: to });
    };
    pressAndRelease(card, card);
    assert.equal(doc.body.children.length, 1);
    // That click lands on the dialog, the one thing both ends share.
    pressAndRelease(card, overlay);
    assert.equal(doc.body.children.length, 1, 'a drag out of the card is not a click on the dim');
    pressAndRelease(overlay, card);
    assert.equal(doc.body.children.length, 1, 'nor is a drag that ends on the card');
    pressAndRelease(overlay, overlay);
    assert.equal(doc.body.children.length, 0);
});

test('watchHistoryAnalytics keeps Escape away from the page, and only Escape', () => {
    const { feature, doc } = analyticsFixture({ days: {}, total: 0 });

    feature._open();
    const overlay = doc.body.children[0];
    let stopped = 0;
    overlay.handlers.get('keydown')({ key: 'k', stopPropagation() { stopped += 1; } });
    assert.equal(stopped, 0);
    overlay.handlers.get('keydown')({ key: 'Escape', stopPropagation() { stopped += 1; } });
    assert.equal(stopped, 1);
    assert.equal(doc.body.children.length, 1, 'the browser does the closing, through the close event');
});

test('watchHistoryAnalytics leaves toasts alone when there is nothing to close', () => {
    const { feature, calls } = analyticsFixture({ days: {}, total: 0 });

    feature._closeOverlay();

    assert.deepEqual(calls, [], 'destroy runs this on every page, and each re-stack replays a toast');
});

test('watchHistoryAnalytics closes the dialog it opened instead of stacking a second one', () => {
    const { feature, doc } = analyticsFixture({ days: { [dayKey(1)]: 600 }, total: 600 });

    feature._open();
    assert.equal(doc.body.children.length, 1);

    feature._open();
    assert.equal(doc.body.children.length, 0, 'a second call closes rather than duplicating');
    assert.ok(!feature._modal, 'nothing left to close');
});

// ── quickLinkMenu ──────────────────────────────────────────────────────
function quickLinksFixture(quickLinkItems, extraGlobals = {}) {
    const doc = renderDocument(() => []);
    const settings = { quickLinkItems, logoToSubscriptions: false };
    const saved = [];
    const toasts = [];
    const feature = loadFeature('quickLinkMenu', {
        ...extraGlobals,
        document: doc,
        window: { location: { origin: 'https://www.youtube.com' } },
        URL,
        isYouTubeHostname: (host) => /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(String(host || '')),
        VIDEO_ID_PATTERN: /^[A-Za-z0-9_-]{11}$/,
        appState: { settings },
        settingsManager: { save: (next) => saved.push(next.quickLinkItems) },
        showToast: (message) => toasts.push(message),
        ICONS: new Proxy({}, { get: () => () => doc.createElement('svg') }),
        TrustedHTML: { setHTML: (node, html) => { node._trustedHtml = html; } },
        BRAND: { name: 'Astra Deck' }
    });
    const parent = doc.createElement('div');
    return { feature, parent, settings, saved, toasts, doc };
}

function quickLinkLabels(menu) {
    return collect(menu, 'ytkit-ql-item')
        .filter((node) => !node.classList.contains('ytkit-ql-bottom-btn'))
        .map((node) => node.textContent);
}

test('quickLinkMenu renders its own empty state when nothing is configured', () => {
    const { feature, parent } = quickLinksFixture('');

    feature._buildMenu(parent, 'ytkit-ql-drop-1');

    const menu = parent.querySelector('#ytkit-ql-drop-1') || collect(parent, 'ytkit-ql-drop')[0];
    assert.ok(menu, 'the dropdown must be built');
    assert.equal(menu.getAttribute('role'), 'group');
    assert.equal(collect(menu, 'ytkit-ql-row').length, 0);
    const empty = collect(menu, 'ytkit-ql-empty');
    assert.equal(empty.length, 1);
    assert.equal(textOf(menu, 'ytkit-ql-empty-title')[0], 'No quick links yet');
});

test('quickLinkMenu builds visible footer controls from shared icons', () => {
    const { feature, parent } = quickLinksFixture('History|/feed/history');

    feature._buildMenu(parent, 'drop');

    const menu = collect(parent, 'ytkit-ql-drop')[0];
    const buttons = collect(menu, 'ytkit-ql-bottom-btn');
    assert.equal(buttons.length, 2);
    assert.deepEqual(buttons.map((button) => button.getAttribute('aria-label')), [
        'Edit launcher links',
        'Open Astra Deck settings'
    ]);
    for (const button of buttons) {
        const icon = button.querySelector('svg');
        assert.ok(icon, 'each footer control must render an SVG icon node');
        assert.ok(icon.classList.contains('ytkit-ql-icon'));
        assert.equal(icon.getAttribute('aria-hidden'), 'true');
        const label = button.querySelector('span');
        assert.ok(label, 'each footer control keeps a non-visual text label');
        assert.equal(label.getAttribute('aria-hidden'), 'true');
        assert.equal(label.style.getPropertyValue('display'), 'none');
        assert.equal(label.style.getPropertyPriority('display'), 'important');
    }
});

test('quickLinkMenu un-presses Edit links when it closes, in any language', () => {
    // Closing looked the Edit button up by its English aria-label, so in a
    // translated browser it stayed pressed after the menu left edit mode.
    const { feature, parent } = quickLinksFixture('History|/feed/history', {
        t: (key, fallback) => (key === 'quickLinksEditAria' ? 'Launcher-Links bearbeiten' : fallback)
    });
    feature._buildMenu(parent, 'drop');
    const menu = collect(parent, 'ytkit-ql-drop')[0];
    const edit = collect(menu, 'ytkit-ql-bottom-btn')
        .find((button) => button.getAttribute('aria-label') === 'Launcher-Links bearbeiten');
    assert.ok(edit, 'the Edit control must carry the translated label');
    edit.onclick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(edit.getAttribute('aria-pressed'), 'true');
    assert.equal(menu.classList.contains('ytkit-ql-editing'), true);

    feature._closeMenu(parent);

    assert.equal(menu.classList.contains('ytkit-ql-editing'), false);
    assert.equal(edit.getAttribute('aria-pressed'), 'false', 'a closed menu must not leave Edit announced as pressed');
});

test('quickLinkMenu renders one row per valid line and drops the ones it cannot resolve', () => {
    const { feature, parent } = quickLinksFixture([
        'History|/feed/history',
        'no separator here',
        '|/feed/trending',
        'Blocked|javascript:alert(1)',
        'Offsite|https://example.test/x',
        'Short|https://youtu.be/abcdefghijk'
    ].join('\n'));

    feature._buildMenu(parent, 'drop');

    const menu = collect(parent, 'ytkit-ql-drop')[0];
    assert.deepEqual(quickLinkLabels(menu), ['History', 'Short']);
    assert.equal(collect(menu, 'ytkit-ql-empty').length, 0);

    // A youtu.be short link is rewritten to the watch path rather than kept
    // as an off-site host.
    const rows = collect(menu, 'ytkit-ql-item').filter((n) => !n.classList.contains('ytkit-ql-bottom-btn'));
    // href is what the reader clicks. Asserting pathname alone passed even with
    // the anchor's origin never assigned, which in a browser is a dead link.
    assert.equal(rows[0].href, 'https://www.youtube.com/feed/history');
    assert.equal(rows[1].href, 'https://www.youtube.com/watch?v=abcdefghijk');
    assert.equal(rows[1].pathname, '/watch');
    assert.equal(rows[1].search, '?v=abcdefghijk');

    // Every row carries an icon path, and an unknown destination falls back to
    // the default glyph rather than rendering an empty <path>.
    const paths = collect(menu, 'ytkit-ql-row')
        .flatMap((row) => collect(row, 'ytkit-ql-icon'))
        .map((svg) => svg.children[0].getAttribute('d'));
    assert.equal(paths.length, 2);
    assert.ok(paths.every((d) => /^[MmZzLlHhVvCcSsQqTtAa0-9,.\-\s]+$/.test(d)));
    assert.notEqual(paths[0], paths[1], 'a known destination gets its own glyph');
});

test('quickLinkMenu stops rendering at its ten-slot cap', () => {
    const lines = Array.from({ length: 14 }, (_value, index) => `Link ${index}|/feed/history`);
    const { feature, parent } = quickLinksFixture(lines.join('\n'));

    feature._buildMenu(parent, 'drop');

    const menu = collect(parent, 'ytkit-ql-drop')[0];
    assert.equal(quickLinkLabels(menu).length, 10);
    assert.deepEqual(quickLinkLabels(menu).at(-1), 'Link 9');
});

test('quickLinkMenu deleting a row splices the stored line, keeping entries past the cap intact', () => {
    const lines = Array.from({ length: 12 }, (_value, index) => `Link ${index}|https://www.youtube.com/feed/history?n=${index}`);
    const { feature, parent, settings, saved, toasts } = quickLinksFixture(lines.join('\n'));

    feature.rebuildMenus = () => {};
    feature._buildMenu(parent, 'drop');

    const menu = collect(parent, 'ytkit-ql-drop')[0];
    collect(menu, 'ytkit-ql-del')[1].onclick({ preventDefault() {}, stopPropagation() {} });

    const remaining = settings.quickLinkItems.split('\n');
    assert.equal(remaining.length, 11, 'exactly one stored line is removed');
    assert.ok(!remaining.some((line) => line.startsWith('Link 1|')));
    // The rendered list is capped at ten, so rebuilding the setting from it
    // used to destroy entries 10 and 11 outright.
    assert.ok(remaining.some((line) => line.startsWith('Link 11|')),
        'entries past the render cap must survive a delete');
    // Rebuilding from the parsed view also normalised full URLs into paths.
    assert.ok(remaining.every((line) => line.includes('https://www.youtube.com/feed/history')),
        'stored lines keep the form the user typed');
    assert.deepEqual(saved, [settings.quickLinkItems]);
    assert.deepEqual(toasts, ['Removed "Link 1"']);
});

// ── videoContextMenu ───────────────────────────────────────────────────
function contextMenuFixture({ downloaderRunning = true } = {}) {
    const doc = renderDocument(() => []);
    const downloads = [];
    const prompts = [];
    const feature = loadFeature('videoContextMenu', {
        document: doc,
        window: { location: { href: 'https://www.youtube.com/watch?v=abcdefghijk' }, innerWidth: 1000, innerHeight: 800 },
        ytKitDownload: (url, audioOnly, options) => downloads.push({ url, audioOnly, options }),
        showDownloadPopup: () => {},
        MediaDLManager: {
            isRunning: downloaderRunning,
            showInstallPrompt: (mode) => prompts.push(mode)
        }
    });
    return { feature, doc, downloads, prompts };
}

test('videoContextMenu offers the download actions and hides the installer while the companion runs', () => {
    const { feature, doc, downloads } = contextMenuFixture({ downloaderRunning: true });

    const menu = feature._createMenu();

    assert.equal(doc.body.children.length, 1, 'the menu is attached');
    assert.equal(menu.className, 'ytkit-context-menu');
    assert.equal(menu.style.display, 'none', 'it is built hidden');
    assert.equal(textOf(menu, 'ytkit-context-menu-header')[0], 'Local Downloads');

    const items = collect(menu, 'ytkit-context-menu-item');
    assert.deepEqual(Array.from(items, (item) => item.dataset.action),
        ['download-video', 'download-audio', 'download-options']);
    assert.deepEqual(Array.from(items, (item) => item.textContent), [
        'Download Video (MP4)',
        'Download Audio (MP3)',
        'Download Options…'
    ]);
    assert.equal(collect(menu, 'ytkit-context-menu-divider').length, 1);

    // Every row carries its glyph, so a missing icon is a visible defect.
    assert.ok(items.every((item) => item.children[0].tagName === 'SVG'));

    items[1].handlers.get('click')({ stopPropagation() {} });
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].url, 'https://www.youtube.com/watch?v=abcdefghijk');
    assert.equal(downloads[0].audioOnly, true);
    assert.equal(downloads[0].options.format, 'mp3');
    assert.equal(menu.style.display, 'none', 'acting on a row closes the menu');
});

test('videoContextMenu adds the installer row only while the companion is missing', () => {
    const { feature, prompts } = contextMenuFixture({ downloaderRunning: false });

    const menu = feature._createMenu();
    const items = collect(menu, 'ytkit-context-menu-item');
    assert.deepEqual(Array.from(items, (item) => item.dataset.action),
        ['download-video', 'download-audio', 'download-options', 'setup-mediadl']);
    assert.equal(collect(menu, 'ytkit-context-menu-divider').length, 2);

    items[3].handlers.get('click')({ stopPropagation() {} });
    assert.deepEqual(prompts, ['install']);
});

test('videoContextMenu is a real menu of real buttons', () => {
    const { feature } = contextMenuFixture({ downloaderRunning: false });

    const menu = feature._createMenu();
    assert.equal(menu.getAttribute('role'), 'menu');
    const header = collect(menu, 'ytkit-context-menu-header')[0];
    assert.ok(header.id, 'the header carries an id to name the menu by');
    assert.equal(menu.getAttribute('aria-labelledby'), header.id, 'the menu takes its name from the header');
    assert.equal(header.getAttribute('role'), 'presentation');

    const items = collect(menu, 'ytkit-context-menu-item');
    assert.equal(items.length, 4);
    for (const item of items) {
        assert.equal(item.tagName, 'BUTTON', 'Enter and Space only press a real button');
        assert.equal(item.type, 'button');
        assert.equal(item.getAttribute('role'), 'menuitem');
    }
    for (const divider of collect(menu, 'ytkit-context-menu-divider')) {
        assert.equal(divider.getAttribute('role'), 'separator');
    }
});

function menuKey(menu, key) {
    menu.handlers.get('keydown')({ key, preventDefault() {}, stopPropagation() {} });
}

test('videoContextMenu takes focus on open, moves with the arrows, and Escape hands focus back', () => {
    const { feature, doc } = contextMenuFixture();
    const player = doc.createElement('div');
    player.isConnected = true;
    player.focus();

    feature._showMenu(100, 120);
    assert.equal(doc.activeElement?.dataset?.action, 'download-video', 'focus moves onto the first row');
    menuKey(feature._menu, 'ArrowDown');
    assert.equal(doc.activeElement?.dataset?.action, 'download-audio', 'an arrow moves to the next row');
    menuKey(feature._menu, 'End');
    assert.equal(doc.activeElement?.dataset?.action, 'download-options');

    menuKey(feature._menu, 'Escape');
    assert.equal(feature._menu.style.display, 'none', 'Escape closes it');
    assert.ok(doc.activeElement === player, 'focus goes back to what had it');
    assert.equal(feature._menu.handlers.has('keydown'), false, 'the keyboard model goes with the menu');
});

test('videoContextMenu hands focus back when a row is pressed, before the row acts', () => {
    const { feature, doc, downloads } = contextMenuFixture();
    const player = doc.createElement('div');
    player.isConnected = true;
    player.focus();

    feature._showMenu(100, 120);
    const row = collect(feature._menu, 'ytkit-context-menu-item')[1];
    row.handlers.get('click')({ stopPropagation() {} });
    assert.equal(downloads.length, 1, 'the row still acts');
    assert.ok(doc.activeElement === player, 'focus does not stay on a hidden row');
});

test('videoContextMenu reopened over itself still remembers what had focus first', () => {
    const { feature, doc } = contextMenuFixture();
    const player = doc.createElement('div');
    player.isConnected = true;
    player.focus();

    feature._showMenu(100, 120);
    const first = feature._menu;
    feature._showMenu(200, 220);
    assert.equal(first.handlers.has('keydown'), false, 'the old menu lets go of its keys');
    assert.equal(doc.activeElement?.dataset?.action, 'download-video', 'the new menu takes focus');
    menuKey(feature._menu, 'Escape');
    assert.ok(doc.activeElement === player, 'the row of the old menu is not what focus goes back to');
});

test('videoContextMenu turned off while open gives focus back', () => {
    const { feature, doc } = contextMenuFixture();
    const player = doc.createElement('div');
    player.isConnected = true;
    player.focus();

    feature._showMenu(100, 120);
    const menu = feature._menu;
    feature.destroy();
    assert.equal(menu.handlers.has('keydown'), false);
    assert.ok(doc.activeElement === player);
});

test('videoContextMenu rebuilds on each open and clamps itself inside the viewport', () => {
    const { feature, doc } = contextMenuFixture();

    feature._showMenu(100, 120);
    assert.equal(doc.body.children.length, 1);
    const first = feature._menu;
    assert.equal(first.style.display, 'block');
    assert.equal(first.style.left, '100px');
    assert.equal(first.style.top, '120px');

    // A menu opened near the edge is pulled back rather than clipped.
    doc.elementRect = { width: 240, height: 200 };
    feature._showMenu(990, 790);
    assert.notEqual(feature._menu, first, 'the menu is rebuilt so it reflects the current companion state');
    assert.equal(doc.body.children.length, 1, 'the previous menu is removed, not left behind');
    assert.equal(feature._menu.style.left, '750px');
    assert.equal(feature._menu.style.top, '590px');

    feature._hideMenu();
    assert.equal(feature._menu.style.display, 'none');
});

// ── commentNavigator ───────────────────────────────────────────────────
// _getThreads() rejects anything that is not an HTMLElement, so the fixture
// nodes have to satisfy the instanceof. Re-parenting keeps every own property
// the shared fake defines.
class FakeHTMLElement {}

function navigatorFixture(threads = []) {
    const doc = renderDocument((selector) => {
        if (selector.includes('ytd-comments#comments')) return fakeNode({ tag: 'ytd-comments' });
        if (selector.includes('data-ytkit-comment-current')) {
            return threads.filter((thread) => thread.dataset.ytkitCommentCurrent === '1');
        }
        if (selector.includes('ytd-comment-thread-renderer')) return threads;
        return [];
    });
    const feature = loadFeature('commentNavigator', {
        document: doc,
        window: { location: { pathname: '/watch' } },
        isWatchPagePath: () => true,
        Intl,
        HTMLElement: FakeHTMLElement,
        getComputedStyle: () => ({ display: 'block' })
    });
    return { feature, doc };
}

function thread(visible = true) {
    const node = fakeNode({ tag: 'ytd-comment-thread-renderer' });
    Object.setPrototypeOf(node, FakeHTMLElement.prototype);
    node.offsetParent = visible ? fakeNode({ tag: 'div' }) : null;
    node.scrollIntoView = () => {};
    return node;
}

test('commentNavigator builds one navigator with its live-region counters', () => {
    const { feature, doc } = navigatorFixture();

    feature._ensureNav();
    feature._ensureNav();

    assert.equal(doc.body.children.length, 1, 'the navigator is built once');
    const nav = doc.body.children[0];
    assert.equal(nav.id, 'ytkit-comment-nav');
    assert.equal(nav.getAttribute('role'), 'navigation');
    assert.equal(nav.getAttribute('aria-label'), 'Comment thread navigator');
    assert.equal(nav.dataset.filtered, '0');

    assert.equal(textOf(nav, 'ytkit-comment-nav-label')[0], 'Thread Navigator');
    assert.equal(textOf(nav, 'ytkit-comment-nav-count')[0], '0');
    assert.equal(collect(nav, 'ytkit-comment-nav-count')[0].getAttribute('aria-live'), 'polite');
    assert.equal(textOf(nav, 'ytkit-comment-nav-status')[0], 'Waiting for comments to load…');
    assert.equal(collect(nav, 'ytkit-comment-nav-filter')[0].hidden, true);

    const buttons = collect(nav, 'ytkit-comment-nav-btn');
    assert.equal(buttons.length, 2);
    assert.deepEqual(Array.from(buttons, (button) => button.getAttribute('aria-label')), [
        'Jump to previous visible comment thread',
        'Jump to next visible comment thread'
    ]);
    assert.deepEqual(Array.from(buttons, (button) => button.textContent), ['↑Previous', '↓Next']);
});

test('commentNavigator counts only the threads that are actually visible', () => {
    const visible = [thread(), thread(), thread()];
    const hidden = thread(false);
    const { feature, doc } = navigatorFixture([visible[0], hidden, visible[1], visible[2]]);

    feature._ensureNav();
    feature._updateState();

    const nav = doc.body.children[0];
    assert.equal(textOf(nav, 'ytkit-comment-nav-count')[0], '3',
        'a collapsed thread must not be counted as navigable');
    assert.equal(textOf(nav, 'ytkit-comment-nav-status')[0], 'Visible threads ready');
});

test('commentNavigator shows the search filter it is navigating within', () => {
    const threads = [thread(), thread()];
    const { feature, doc } = navigatorFixture(threads);

    feature._ensureNav();
    feature._filterState = { query: 'a very long search phrase indeed', total: 40 };
    feature._updateState();

    const nav = doc.body.children[0];
    assert.equal(nav.dataset.filtered, '1');
    assert.equal(textOf(nav, 'ytkit-comment-nav-count')[0], '2/40',
        'a filtered view reports matches against the whole thread count');
    const badge = collect(nav, 'ytkit-comment-nav-filter')[0];
    assert.equal(badge.hidden, false);
    assert.equal(badge.textContent, '“a very long search ph…”', 'a long query is elided, not wrapped');
    assert.equal(badge.title, 'Search filter: a very long search phrase indeed');

    feature._filterState = { query: '', total: 0 };
    feature._updateState();
    assert.equal(nav.dataset.filtered, '0');
    assert.equal(collect(nav, 'ytkit-comment-nav-filter')[0].hidden, true);
    assert.equal(collect(nav, 'ytkit-comment-nav-filter')[0].getAttribute('title'), null);
});

test('commentNavigator says no matches only once the filter has settled', () => {
    const { feature, doc } = navigatorFixture([]);

    feature._ensureNav();
    feature._filterState = { query: 'nothing', total: 12, isPending: true };
    feature._updateState();
    assert.equal(textOf(doc.body.children[0], 'ytkit-comment-nav-status')[0], 'Waiting for comments to load…',
        'a filter still running must not claim there are no matches');

    feature._filterState = { query: 'nothing', total: 12, isPending: false };
    feature._updateState();
    assert.equal(textOf(doc.body.children[0], 'ytkit-comment-nav-status')[0], 'No matching threads');
});

// ── commentSearch ──────────────────────────────────────────────────────
function commentSearchFixture(threadTexts = []) {
    const comments = fakeNode({ tag: 'ytd-comments', attributes: { id: 'comments' } });
    const threads = threadTexts.map((text) => {
        const node = fakeNode({ tag: 'ytd-comment-thread-renderer', text });
        Object.setPrototypeOf(node, FakeHTMLElement.prototype);
        // A real element reports '' for an unset inline display, and the
        // restore path writes that value back.
        node.style.display = '';
        return node;
    });
    comments.querySelectorAll = (selector) => (
        selector.includes('ytd-comment-thread-renderer') ? threads : collectMatching(comments, selector)
    );
    comments.querySelector = (selector) => (comments.querySelectorAll(selector)[0] || null);

    const events = [];
    const doc = renderDocument((selector) => (selector.includes('ytd-comments#comments') ? comments : []));
    // The filter state goes out on the in-world bus (core/env.js), never as a
    // document event page script could forge.
    doc.dispatchEvent = () => { throw new Error('comment filter state must not be a document event'); };
    const feature = loadFeature('commentSearch', {
        YTKitCore: { emitIsolatedEvent: (type, detail) => events.push({ type, detail }) },
        document: doc,
        isWatchPagePath: () => true,
        Intl,
        HTMLElement: FakeHTMLElement,
        CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        ICONS: new Proxy({}, { get: () => () => doc.createElement('svg') })
    });
    return { feature, comments, threads, events, doc };
}

test('commentSearch builds one search bar and waits before claiming a count', () => {
    const { feature, comments } = commentSearchFixture();

    feature._create();
    feature._create();

    assert.equal(comments.children.length, 1, 'the bar is built once per comments section');
    const bar = comments.children[0];
    assert.equal(bar.className, 'ytkit-comment-search');
    assert.equal(bar.getAttribute('role'), 'search');
    assert.equal(textOf(bar, 'ytkit-comment-search-eyebrow')[0], 'Find in Comments');
    assert.equal(textOf(bar, 'ytkit-comment-search-summary')[0], 'Waiting for comments to load…');
    assert.equal(collect(bar, 'ytkit-comment-search-summary')[0].getAttribute('aria-live'), 'polite');
    assert.equal(textOf(bar, 'ytkit-search-count')[0], '0 threads');

    const clear = collect(bar, 'ytkit-comment-search-clear')[0];
    assert.equal(clear.hidden, true, 'nothing to clear before a query is typed');
    assert.equal(clear.disabled, true);
    assert.equal(collect(bar, 'ytkit-comment-search-empty')[0].hidden, true);
});

test('commentSearch hides the threads that do not match and restores them on clear', () => {
    const { feature, comments, threads, events } = commentSearchFixture([
        'a comment about cooking',
        'a comment about cycling',
        'another cooking thread'
    ]);

    feature._create();
    const bar = comments.children[0];
    const input = collect(bar, 'ytkit-comment-search-input')[0];

    input.value = 'cooking';
    feature._applyFilter();

    assert.deepEqual(Array.from(threads, (thread) => thread.style.display), ['', 'none', '']);
    assert.equal(bar.dataset.searchActive, '1');
    assert.equal(bar.dataset.searchEmpty, '0');
    assert.equal(textOf(bar, 'ytkit-search-count')[0], '2 matches');
    assert.match(textOf(bar, 'ytkit-comment-search-summary')[0], /Showing 2 of 3/);

    const clear = collect(bar, 'ytkit-comment-search-clear')[0];
    assert.equal(clear.hidden, false, 'a live query offers a way out of it');
    assert.equal(clear.disabled, false);

    // The navigator listens on this event, so its payload is a contract.
    assert.equal(events.at(-1).type, 'ytkit-comment-filter');
    assert.equal(events.at(-1).detail.visible, 2);
    assert.equal(events.at(-1).detail.total, 3);
    assert.equal(events.at(-1).detail.hasMatches, true);

    feature._clearSearch();
    assert.deepEqual(Array.from(threads, (thread) => thread.style.display), ['', '', '']);
    assert.equal(bar.dataset.searchActive, '0');
    assert.equal(textOf(bar, 'ytkit-search-count')[0], '3 threads');
    assert.equal(collect(bar, 'ytkit-comment-search-clear')[0].hidden, true);
});

test('commentSearch shows its empty state only when a query matched nothing', () => {
    const { feature, comments, events } = commentSearchFixture(['a comment about cooking']);

    feature._create();
    const bar = comments.children[0];
    const input = collect(bar, 'ytkit-comment-search-input')[0];

    input.value = 'nothing here';
    feature._applyFilter();

    assert.equal(bar.dataset.searchEmpty, '1');
    assert.equal(textOf(bar, 'ytkit-search-count')[0], 'No matches');
    const empty = collect(bar, 'ytkit-comment-search-empty')[0];
    assert.equal(empty.hidden, false);
    assert.equal(textOf(bar, 'ytkit-comment-search-empty-title')[0], 'No matching comments');
    assert.equal(events.at(-1).detail.hasMatches, false);
    assert.equal(events.at(-1).detail.isPending, false);
});

test('commentSearch leaves a thread another feature hid alone', () => {
    const { feature, comments, threads } = commentSearchFixture(['pinned thread', 'ordinary thread']);
    threads[0].dataset.ytkitPinnedCommentHidden = '1';
    threads[0].style.display = 'none';

    feature._create();
    const bar = comments.children[0];
    const input = collect(bar, 'ytkit-comment-search-input')[0];

    input.value = 'thread';
    feature._applyFilter();

    // Both threads match, but the pinned-comment feature already hid one, and
    // restoring it here would undo that feature behind its back.
    assert.equal(threads[0].style.display, 'none');
    assert.equal(threads[1].style.display, '');
    assert.equal(textOf(bar, 'ytkit-search-count')[0], '1 match',
        'a thread another feature hid is not counted as a visible match');
});

// ── aiVideoSummary ─────────────────────────────────────────────────────
// The panel renders a real artifact through the shipped sanitiser, so a
// citation that the sanitiser drops must not reach the DOM either.
const aiSummaryArtifacts = require('../../extension/core/ai-summary-artifacts.js');

function aiSummaryFixture(store = {}, extraGlobals = {}) {
    const doc = renderDocument(() => []);
    const toasts = [];
    const saved = [];
    const feature = loadFeature('aiVideoSummary', {
        document: doc,
        // The feature reaches the artifact service off the shared core
        // namespace, and a sandbox has its own globalThis.
        YTKitCore: { aiSummaryArtifacts },
        Intl,
        navigator: { clipboard: { writeText: async () => {} } },
        showToast: (message, _colour, options) => toasts.push({ message, options }),
        DiagnosticLog: { record() {} },
        getVideoId: () => 'abcdefghijk',
        StorageManager: {
            get: (_key, fallback) => store || fallback,
            set: (_key, value) => saved.push(value)
        },
        storageReadJSON: (_key, fallback) => store || fallback,
        storageWriteJSON: (_key, value) => saved.push(value),
        ...extraGlobals
    });
    // The feature reads the artifact service off the shared core namespace.
    feature._readArtifacts = () => store;
    feature._writeArtifacts = (next) => { saved.push(next); Object.assign(store, next); };
    return { feature, doc, toasts, saved };
}

function artifactInput(overrides = {}) {
    return {
        videoId: 'abcdefghijk',
        title: 'A talk about caching',
        transcriptLanguage: 'en',
        provider: 'ollama',
        model: 'llama3',
        generatedAt: '2026-08-01T12:00:00.000Z',
        summary: 'The speaker explains why caching is hard.',
        bullets: [
            { text: 'Invalidation is the hard part', citations: ['C0001'] },
            { text: 'Naming is the other hard part', citations: ['C0002', 'C9999'] },
            { text: 'A bullet with no valid citation', citations: ['C9999'] }
        ],
        tldr: { text: 'Caching is hard.', citations: ['C0001'] },
        citations: {
            C0001: { startSeconds: 62, text: 'first cue' },
            C0002: { startSeconds: 3725, text: 'second cue' }
        },
        ...overrides
    };
}

// A run that gets as far as the provider call, with the worker's answer in hand.
function aiSummaryRunFixture(answer) {
    const fixture = aiSummaryFixture({}, {
        sendRuntimeMessage: async () => answer,
        failureText: (_context, error, _key, label) => `${label}: ${error?.code || 'no code'}`
    });
    fixture.feature._requestByoHostAccess = async () => true;
    fixture.feature._getProviderEndpoint = () => ({ provider: 'openai', endpoint: 'https://api.openai.com/v1/chat/completions' });
    fixture.feature._fetchTranscript = async () => ({
        title: 'A talk about caching',
        language: 'en',
        prepared: aiSummaryArtifacts.prepareCues([{ text: 'first cue', start: 1, end: 2 }])
    });
    fixture.status = () => {
        const line = collect(fixture.doc.body.children[0], 'ytkit-aisum-status')[0];
        return { text: line?.textContent, error: line?.className.includes('ytkit-aisum-status--error') };
    };
    return fixture;
}

test('aiVideoSummary carries the worker\'s reason for a refusal through to the words on screen', async () => {
    const { feature, status } = aiSummaryRunFixture({
        ok: false,
        error: { code: 'CREDENTIAL_MISSING', message: 'No openai credential is configured in the toolbar popup.' }
    });
    await feature._run();
    assert.deepEqual(status(), { text: 'Summary failed: CREDENTIAL_MISSING', error: true });
});

test('aiVideoSummary still reports a refusal that came with no reason', async () => {
    const { feature, status } = aiSummaryRunFixture(undefined);
    await feature._run();
    assert.deepEqual(status(), { text: 'Summary failed: no code', error: true });
});

test('aiVideoSummary says the same as Transcript Q&A when the profile rules the provider out', async () => {
    const { feature, status } = aiSummaryRunFixture({ ok: true, data: {} });
    feature._requestByoHostAccess = async () => {
        const error = new Error('The configured provider is unavailable in the effective privacy profile.');
        error.code = 'PROVIDER_PROFILE_BLOCKED';
        throw error;
    };
    await feature._run();
    assert.deepEqual(status(), { text: 'The configured provider lane is unavailable in this build or profile.', error: true });
});

test('aiVideoSummary builds one dialog and replaces its content rather than appending', () => {
    const { feature, doc } = aiSummaryFixture();

    feature._showStatus('Working…');
    feature._showStatus('Still working…');

    assert.equal(doc.body.children.length, 1, 'the panel is built once');
    const panel = doc.body.children[0];
    assert.equal(panel.getAttribute('role'), 'dialog');
    assert.equal(textOf(panel, 'ytkit-aisum-status').length, 1, 'the status replaces, it does not stack');
    assert.equal(textOf(panel, 'ytkit-aisum-status')[0], 'Still working…');
    assert.equal(collect(panel, 'ytkit-aisum-status')[0].getAttribute('role'), 'status');

    feature._showStatus('It broke', 'error');
    const status = collect(panel, 'ytkit-aisum-status')[0];
    assert.equal(status.getAttribute('role'), 'alert', 'an error is announced assertively');
    assert.ok(status.classList.contains('ytkit-aisum-status--error'));
});

test('aiVideoSummary closing the panel abandons the run behind it', () => {
    const { feature, doc } = aiSummaryFixture();
    let aborted = false;
    feature._showStatus('Working…');
    feature._runController = { abort: () => { aborted = true; } };
    const before = feature._runToken;

    const close = collect(doc.body.children[0], 'ytkit-aisum-close')[0];
    close.handlers.get('click')();

    assert.equal(aborted, true, 'closing must not leave a request running against a dead panel');
    assert.equal(feature._runToken, before + 1, 'the token moves so a late response is discarded');
    assert.equal(doc.body.children.length, 0);
    assert.equal(feature._panel, null);
});

test('aiVideoSummary renders a bullet per citation-bearing point, with seekable timestamps', () => {
    const { feature, doc } = aiSummaryFixture();

    feature._renderArtifact(artifactInput());

    const panel = doc.body.children[0];
    // The third bullet cites only an id the sanitiser drops, so it carries no
    // citations and must not be rendered as a bare claim.
    const bullets = collect(panel, 'ytkit-aisum-bullets')[0].children;
    assert.equal(bullets.length, 2);
    assert.equal(bullets[0].children[0].textContent, 'Invalidation is the hard part');

    const links = collect(panel, 'ytkit-aisum-citation');
    assert.deepEqual(Array.from(links, (link) => link.textContent), ['1:02', '1:02:05', '1:02']);
    assert.equal(links[0].href, 'https://www.youtube.com/watch?v=abcdefghijk&t=62s');
    assert.equal(links[1].href, 'https://www.youtube.com/watch?v=abcdefghijk&t=3725s');
    assert.match(links[0].getAttribute('aria-label'), /Transcript citation 1:02/);

    assert.equal(textOf(panel, 'ytkit-aisum-overview')[0], 'The speaker explains why caching is hard.');
    assert.match(textOf(panel, 'ytkit-aisum-meta')[0], /en · ollama\/llama3$/);
    const tldr = collect(panel, 'ytkit-aisum-tldr')[0];
    assert.equal(tldr.hidden, false);
    assert.match(tldr.textContent, /^TL;DR: Caching is hard\./);
});

test('aiVideoSummary hides the TL;DR line when the model gave none it could cite', () => {
    const { feature, doc } = aiSummaryFixture();

    feature._renderArtifact(artifactInput({ tldr: { text: 'Uncited claim', citations: ['C9999'] } }));

    const tldr = collect(doc.body.children[0], 'ytkit-aisum-tldr')[0];
    assert.equal(tldr.hidden, true, 'an uncited TL;DR is dropped rather than shown unsourced');
});

test('aiVideoSummary refuses to display an artifact the sanitiser rejects', () => {
    const { feature, doc } = aiSummaryFixture();

    feature._renderArtifact({ videoId: 'not-an-id', summary: 'x' });

    const panel = doc.body.children[0];
    assert.equal(collect(panel, 'ytkit-aisum-bullets').length, 0);
    const status = collect(panel, 'ytkit-aisum-status')[0];
    assert.equal(status.getAttribute('role'), 'alert');
    assert.match(status.textContent, /invalid and cannot be displayed/);
});

test('aiVideoSummary library lists saved summaries and answers its own search', () => {
    const clean = aiSummaryArtifacts.sanitizeArtifact(artifactInput());
    const other = aiSummaryArtifacts.sanitizeArtifact(artifactInput({
        artifactId: 'second_one_x',
        title: 'A talk about naming',
        generatedAt: '2026-07-01T12:00:00.000Z'
    }));
    const store = { [clean.artifactId]: clean, [other.artifactId]: other };
    const { feature, doc } = aiSummaryFixture(store);

    const container = doc.createElement('div');
    feature._appendLibrary(container);

    const rows = collect(container, 'ytkit-aisum-library-row');
    assert.equal(rows.length, 2);
    assert.match(textOf(container, 'ytkit-aisum-library-open')[0], /A talk about/);
    assert.match(collect(container, 'ytkit-aisum-library')[0].children[0].textContent, /Saved summaries \(2\)/);

    const search = collect(container, 'ytkit-aisum-search')[0];
    // Both artifacts share a bullet mentioning naming, so the query has to be
    // one only the second one's title carries.
    search.value = 'about naming';
    search.handlers.get('input')();
    assert.deepEqual(
        Array.from(collect(container, 'ytkit-aisum-library-open'), (button) => button.textContent.split(' · ')[0]),
        ['A talk about naming']
    );

    search.value = 'nothing at all';
    search.handlers.get('input')();
    assert.equal(collect(container, 'ytkit-aisum-library-row').length, 0);
    assert.match(textOf(container, 'ytkit-aisum-empty')[0], /No saved summaries match/);
});

// ── customSpeedButtons ─────────────────────────────────────────────────
function speedPresetsFixture(video) {
    const below = fakeNode({ tag: 'div', attributes: { id: 'below' } });
    const doc = renderDocument((selector) => {
        if (selector.includes('.ytkit-speed-presets')) return collectMatching(below, '.ytkit-speed-presets');
        if (selector.includes('#below')) return below;
        if (selector === 'video') return video ? [video] : [];
        return [];
    });
    const feature = loadFeature('customSpeedButtons', {
        document: doc,
        Intl,
        isWatchPagePath: () => true,
        getMainVideoElement: () => video
    });
    return { feature, below, doc };
}

function fakeVideo(playbackRate = 1) {
    return {
        playbackRate,
        addEventListener() {},
        removeEventListener() {}
    };
}

test('customSpeedButtons renders every preset once and marks the active one', () => {
    const video = fakeVideo(1);
    const { feature, below } = speedPresetsFixture(video);

    feature._create();
    feature._create();

    assert.equal(below.children.length, 1, 'the preset row is built once');
    const container = below.children[0];
    assert.equal(container.getAttribute('role'), 'group');
    assert.equal(container.getAttribute('aria-label'), 'Playback speed presets');
    assert.equal(textOf(container, 'ytkit-speed-presets__title')[0], 'Speed Presets');

    const buttons = collect(container, 'ytkit-speed-btn');
    assert.deepEqual(Array.from(buttons, (button) => button.textContent),
        ['0.5x', '0.75x', '1x', '1.25x', '1.5x', '1.75x', '2x', '2.5x', '3x']);
    assert.deepEqual(Array.from(buttons, (button) => button.getAttribute('aria-pressed')),
        ['false', 'false', 'true', 'false', 'false', 'false', 'false', 'false', 'false']);
    assert.ok(buttons[2].classList.contains('ytkit-speed-btn-active'));

    const status = collect(container, 'ytkit-speed-presets__status')[0];
    assert.equal(status.textContent, '1x');
    assert.equal(status.dataset.state, 'default');
    assert.equal(status.getAttribute('aria-live'), 'polite');
});

test('customSpeedButtons applies the speed it was clicked for and follows the player', () => {
    const video = fakeVideo(1);
    const { feature, below } = speedPresetsFixture(video);

    feature._create();
    const container = below.children[0];
    const buttons = collect(container, 'ytkit-speed-btn');

    buttons[4].handlers.get('click')();

    assert.equal(video.playbackRate, 1.5);
    assert.equal(buttons[4].getAttribute('aria-pressed'), 'true');
    assert.equal(buttons[2].getAttribute('aria-pressed'), 'false');
    const status = collect(container, 'ytkit-speed-presets__status')[0];
    assert.equal(status.textContent, '1.50x');
    assert.equal(status.dataset.state, 'active');
    assert.equal(status.getAttribute('aria-label'), 'Current playback speed 1.50x');

    // A rate the player picked up elsewhere still lands on the row.
    video.playbackRate = 2;
    feature._syncState();
    assert.equal(collect(container, 'ytkit-speed-btn')[6].getAttribute('aria-pressed'), 'true');
    assert.equal(collect(container, 'ytkit-speed-presets__status')[0].textContent, '2x');

    // An off-preset rate leaves every button unpressed rather than guessing.
    video.playbackRate = 1.1;
    feature._syncState();
    assert.deepEqual(
        Array.from(collect(container, 'ytkit-speed-btn'), (button) => button.getAttribute('aria-pressed')),
        Array(9).fill('false')
    );
    assert.equal(collect(container, 'ytkit-speed-presets__status')[0].textContent, '1.10x');
});

// ── copyVideoTitle ─────────────────────────────────────────────────────
function copyTitleFixture({ title = 'A video title', clipboardWorks = true } = {}) {
    const titleContainer = fakeNode({ tag: 'h1', attributes: { class: 'ytd-watch-metadata' } });
    titleContainer.querySelector = (selector) => collectMatching(titleContainer, selector)[0] || null;
    const titleNode = fakeNode({ tag: 'yt-formatted-string', text: title });
    titleContainer.appendChild(titleNode);

    const toasts = [];
    const doc = renderDocument((selector) => (
        selector.includes('h1') ? titleContainer : []
    ));
    const feature = loadFeature('copyVideoTitle', {
        document: doc,
        isWatchPagePath: () => true,
        showToast: (message) => toasts.push(message),
        navigator: {
            clipboard: {
                writeText: async (value) => {
                    if (!clipboardWorks) throw new Error('denied');
                    copied.push(value);
                }
            }
        },
        ICONS: new Proxy({}, { get: () => () => doc.createElement('svg') }),
        createSVG: () => doc.createElement('svg'),
        HTMLElement: FakeHTMLElement
    });
    const copied = [];
    feature._getTitleText = () => title;
    return { feature, titleContainer, toasts, copied, doc };
}

test('copyVideoTitle builds one button that starts in its idle state', () => {
    const { feature, titleContainer } = copyTitleFixture();

    feature._create();
    feature._create();

    assert.equal(titleContainer.children.length, 2, 'the button joins the title, once');
    const button = titleContainer.children[1];
    assert.equal(button.className, 'ytkit-copy-title-btn');
    assert.equal(button.getAttribute('aria-live'), 'polite');
    assert.equal(button.dataset.state, 'idle');
    assert.equal(button.getAttribute('aria-label'), 'Copy video title');
    assert.equal(button.disabled, false);
    assert.equal(collect(button, 'ytkit-copy-title-btn__label')[0].textContent, 'Copy');
    assert.equal(collect(button, 'ytkit-copy-title-btn__icon')[0].children.length, 1,
        'the idle glyph is mounted');
});

test('copyVideoTitle swaps state and glyph without stacking icons', () => {
    const { feature } = copyTitleFixture();
    feature._create();
    const button = feature._btn;
    const iconWrap = collect(button, 'ytkit-copy-title-btn__icon')[0];

    feature._setState('copying');
    assert.equal(button.dataset.state, 'copying');
    assert.equal(button.disabled, true, 'a copy in flight cannot be started again');
    assert.equal(collect(button, 'ytkit-copy-title-btn__label')[0].textContent, 'Copying…');
    assert.equal(iconWrap.children.length, 1, 'the glyph is replaced, not appended');

    feature._setState('error');
    assert.equal(button.dataset.state, 'error');
    assert.equal(button.disabled, false);
    assert.equal(collect(button, 'ytkit-copy-title-btn__label')[0].textContent, 'Retry');
    assert.match(button.getAttribute('aria-label'), /Copy failed/);
    assert.equal(iconWrap.children.length, 1);

    feature._setState('idle');
    assert.equal(collect(button, 'ytkit-copy-title-btn__label')[0].textContent, 'Copy');
    assert.equal(iconWrap.children.length, 1);
});

test('copyVideoTitle reports a blocked clipboard on the button instead of failing silently', async () => {
    const { feature, toasts, doc } = copyTitleFixture({ clipboardWorks: false });
    // The legacy fallback stages a textarea and asks execCommand to copy it.
    // Refusing there is the case under test: both routes failed.
    doc.execCommand = () => false;
    doc.getSelection = () => ({ removeAllRanges() {}, addRange() {} });
    doc.createRange = () => ({ selectNodeContents() {} });

    feature._create();
    const button = feature._btn;
    await button.handlers.get('click')({ stopPropagation() {} });

    assert.equal(button.dataset.state, 'error');
    assert.equal(collect(button, 'ytkit-copy-title-btn__label')[0].textContent, 'Retry');
    assert.ok(toasts.some((message) => /Clipboard access was blocked/.test(message)));
});

test('copyVideoTitle refuses to copy a title that has not loaded yet', async () => {
    const { feature, toasts, copied } = copyTitleFixture({ title: '' });

    feature._create();
    const button = feature._btn;
    await button.handlers.get('click')({ stopPropagation() {} });

    assert.deepEqual(copied, []);
    assert.equal(button.dataset.state, 'error');
    assert.ok(toasts.some((message) => /still loading/.test(message)));
});

// ── researchSpacedReview (transcript study pack) ────────────────────────
function studyPackFixture() {
    const host = fakeNode({ tag: 'ytd-watch-metadata' });
    const doc = renderDocument((selector) => (selector.includes('ytd-watch-metadata') ? host : []));
    doc.head = fakeNode({ tag: 'head' });
    const feature = loadFeature('researchSpacedReview', {
        document: doc,
        window: { location: { pathname: '/watch' } },
        isWatchPagePath: () => true
    });
    return { feature, host, doc };
}

test('researchSpacedReview builds one queue panel, hidden until it has rows', () => {
    const { feature, host } = studyPackFixture();

    const panel = feature._ensureBatchPanel(null);
    assert.equal(feature._ensureBatchPanel(null), panel, 'the panel is reused, not rebuilt');
    assert.equal(host.children.length, 1);
    assert.equal(panel.hidden, true, 'an empty study pack stays out of the way');
    assert.equal(panel.getAttribute('aria-live'), 'polite');
    assert.equal(textOf(panel, 'ytkit-transcript-batch-title')[0], 'Transcript study pack');
    assert.equal(textOf(panel, 'ytkit-transcript-batch-summary')[0],
        'Queue cap 20, one recovery pass per video');
});

test('researchSpacedReview renders one queue row per video and replaces the previous queue', () => {
    const { feature } = studyPackFixture();

    feature._renderBatchQueue([
        { videoId: 'aaaaaaaaaaa', title: 'First video', source: 'playlist' },
        { videoId: 'bbbbbbbbbbb', title: '', source: 'visible' }
    ], null);

    const panel = feature._batchPanel;
    assert.equal(panel.hidden, false, 'a queued pack shows itself');
    const rows = collect(panel, 'ytkit-transcript-batch-row');
    assert.equal(rows.length, 2);
    assert.deepEqual(Array.from(rows, (row) => row.dataset.videoId), ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
    assert.deepEqual(textOf(panel, 'ytkit-transcript-batch-name'), ['First video', 'bbbbbbbbbbb']);
    // The row names where a video came from in words; the source id stays in
    // the data, so a reader never sees "visible" or "playlist".
    assert.deepEqual(textOf(panel, 'ytkit-transcript-batch-meta'),
        ['Playlist - aaaaaaaaaaa', 'On screen - bbbbbbbbbbb']);
    assert.deepEqual(Array.from(collect(panel, 'ytkit-transcript-batch-status'), (s) => s.dataset.state),
        ['pending', 'pending']);
    assert.equal(textOf(panel, 'ytkit-transcript-batch-summary')[0],
        '2/20 queued; one recovery pass per video');

    feature._renderBatchQueue([{ videoId: 'ccccccccccc', title: 'Only one now', source: 'watch' }], null);
    assert.equal(collect(feature._batchPanel, 'ytkit-transcript-batch-row').length, 1,
        'a second run replaces the queue rather than appending to it');
});

test('researchSpacedReview updates the row for the video it names, and ignores one it does not have', () => {
    const { feature } = studyPackFixture();

    feature._renderBatchQueue([
        { videoId: 'aaaaaaaaaaa', title: 'First', source: 'feed' },
        { videoId: 'bbbbbbbbbbb', title: 'Second', source: 'feed' }
    ], null);

    feature._setBatchRow('bbbbbbbbbbb', 'failed', 'No captions available');
    feature._setBatchRow('zzzzzzzzzzz', 'failed', 'not queued');

    const statuses = collect(feature._batchPanel, 'ytkit-transcript-batch-status');
    assert.equal(statuses[0].dataset.state, 'pending', 'the other row is untouched');
    assert.equal(statuses[0].textContent, 'pending');
    assert.equal(statuses[1].dataset.state, 'failed');
    assert.equal(statuses[1].textContent, 'failed: No captions available');
    assert.equal(statuses[1].title, 'No captions available',
        'the full reason stays reachable when the cell is narrow');

    feature._setBatchRow('aaaaaaaaaaa', 'done');
    assert.equal(collect(feature._batchPanel, 'ytkit-transcript-batch-status')[0].textContent, 'done',
        'a state with no detail renders the state alone, not a dangling separator');
});

// ── bulkCardActions ────────────────────────────────────────────────────
function bulkFixture() {
    const doc = renderDocument(() => []);
    const toasts = [];
    const hidden = [];
    const allowed = [];
    const feature = loadFeature('bulkCardActions', {
        document: doc,
        location: { href: 'https://www.youtube.com/' },
        URL,
        showToast: (message) => toasts.push(message),
        _refreshCornerStack: () => {},
        registerCornerStackElement: () => () => {},
        getFeatureById: (id) => (id === 'hideVideosFromHome' ? {
            _addHiddenVideos: (ids) => hidden.push(...ids),
            _addAllowedVideos: (ids) => allowed.push(...ids),
            _removeHiddenVideos: () => {},
            _processAllVideos: () => {}
        } : null)
    });
    return { feature, doc, toasts, hidden, allowed };
}

function card(videoId) {
    const node = fakeNode({ tag: 'ytd-rich-item-renderer' });
    const link = fakeNode({ tag: 'a', attributes: { href: `https://www.youtube.com/watch?v=${videoId}` } });
    node.appendChild(link);
    node.querySelector = () => link;
    return node;
}

test('bulkCardActions builds one toolbar and keeps it out of the way until select mode', () => {
    const { feature, doc } = bulkFixture();

    const bar = feature._findActionBar();
    assert.equal(feature._findActionBar(), bar, 'the toolbar is reused');
    assert.equal(bar.className, 'ytkit-bulk-bar');
    assert.equal(bar.getAttribute('role'), 'toolbar');
    assert.equal(bar.getAttribute('aria-label'), 'Bulk card actions');

    const count = collect(bar, 'ytkit-bulk-count')[0];
    assert.equal(count.dataset.role, 'count');
    assert.equal(count.getAttribute('aria-live'), 'polite');
    assert.equal(count.textContent, '0 selected');

    feature._renderActionBar();
    assert.equal(bar.hidden, true, 'the toolbar hides while select mode is off');

    feature._enterSelectMode();
    assert.equal(bar.hidden, false);
    assert.equal(doc.body.dataset.ytkitBulkSelect, '1',
        'the page is marked so the select-mode styling applies');

    feature._exitSelectMode();
    assert.equal(bar.hidden, true);
    assert.equal(doc.body.dataset.ytkitBulkSelect, undefined);
});

test('bulkCardActions counts the cards it selected and marks each one', () => {
    const { feature } = bulkFixture();
    const first = card('aaaaaaaaaaa');
    const second = card('bbbbbbbbbbb');

    feature._enterSelectMode();
    const bar = feature._actionBar;

    feature._toggleCardSelection(first);
    assert.equal(first.dataset.ytkitBulkSelected, '1');
    assert.equal(textOf(bar, 'ytkit-bulk-count')[0], '1 selected');

    feature._toggleCardSelection(second);
    assert.equal(textOf(bar, 'ytkit-bulk-count')[0], '2 selected');

    // Clicking a selected card takes it back out rather than counting it twice.
    feature._toggleCardSelection(first);
    assert.equal(first.dataset.ytkitBulkSelected, undefined);
    assert.equal(textOf(bar, 'ytkit-bulk-count')[0], '1 selected');

    feature._clearSelection();
    assert.equal(second.dataset.ytkitBulkSelected, undefined);
    assert.equal(textOf(bar, 'ytkit-bulk-count')[0], '0 selected');
});

test('bulkCardActions ignores a card it cannot resolve to a video', () => {
    const { feature } = bulkFixture();
    const stranger = fakeNode({ tag: 'ytd-rich-item-renderer' });
    stranger.querySelector = () => null;

    feature._enterSelectMode();
    feature._toggleCardSelection(stranger);

    assert.equal(stranger.dataset.ytkitBulkSelected, undefined,
        'a card with no watch link must not look selected when nothing was selected');
    assert.equal(textOf(feature._actionBar, 'ytkit-bulk-count')[0], '0 selected');
});

test('bulkCardActions hiding the selection empties it and reports the count', () => {
    const { feature, toasts, hidden } = bulkFixture();
    const first = card('aaaaaaaaaaa');
    const second = card('bbbbbbbbbbb');

    feature._enterSelectMode();
    feature._toggleCardSelection(first);
    feature._toggleCardSelection(second);
    feature._bulkHide();

    assert.deepEqual(Array.from(hidden), ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
    assert.ok(first.classList.contains('ytkit-video-hidden'));
    assert.equal(first.dataset.ytkitBulkSelected, undefined,
        'a card that was just hidden must not stay marked as selected');
    assert.equal(textOf(feature._actionBar, 'ytkit-bulk-count')[0], '0 selected');
    assert.ok(toasts.some((message) => /Hidden 2 videos/.test(message)));

    // Nothing selected means nothing to do, and no toast claiming otherwise.
    const before = toasts.length;
    feature._bulkHide();
    assert.equal(toasts.length, before);
});

// ── redditComments ─────────────────────────────────────────────────────
function redditFixture(response) {
    const doc = renderDocument(() => []);
    const feature = loadFeature('redditComments', {
        document: doc,
        URL,
        getVideoId: () => 'abcdefghijk',
        extensionFetchJson: async () => response,
        YTKitCore: {
            describeFailure: () => 'The service could not be reached. Check your connection, then try again.',
            describeFailureWithLabel: (label, _error) => `${label}: reached the fallback`,
            failureDiagnosticText: (error) => String(error?.message || error)
        },
        DiagnosticLog: { record() {} }
    });
    return { feature, doc };
}

function redditPost(overrides = {}) {
    return {
        data: {
            permalink: '/r/videos/comments/abc/a_thread/',
            title: 'A thread about the video',
            subreddit: 'videos',
            score: 42,
            num_comments: 7,
            ...overrides
        }
    };
}

test('redditComments renders a row per thread with its subreddit line', async () => {
    const { feature, doc } = redditFixture({
        data: { data: { children: [redditPost(), redditPost({ title: '', subreddit: 'youtube', score: 1, num_comments: 0 })] } }
    });
    const container = doc.createElement('div');

    await feature._load(container);

    const rows = collect(container, 'ytkit-rc-row');
    assert.equal(rows.length, 2);
    assert.equal(rows[0].href, 'https://www.reddit.com/r/videos/comments/abc/a_thread/');
    assert.equal(rows[0].target, '_blank');
    assert.equal(rows[0].rel, 'noopener noreferrer', 'an off-site row must not hand over the opener');
    assert.deepEqual(textOf(container, 'ytkit-rc-title'), ['A thread about the video', '(untitled)']);
    assert.deepEqual(textOf(container, 'ytkit-rc-meta'), [
        'r/videos • 42 pts • 7 comments',
        'r/youtube • 1 pts • 0 comments'
    ]);
});

// The Reddit meta line and its untitled fallback were English literals. They
// render from the catalogue now, shown with the shipped German one, and Reddit's
// own text goes in literally even when it carries a `$` replacement pattern.

test('redditComments renders its meta line in the active locale', async () => {
    const doc = renderDocument(() => []);
    const response = { data: { data: { children: [
        redditPost(),
        redditPost({ title: '', subreddit: 'a$&b', score: 1, num_comments: 0 })
    ] } } };
    const feature = loadFeature('redditComments', {
        document: doc,
        URL,
        t: catalogueT('de'),
        getVideoId: () => 'abcdefghijk',
        extensionFetchJson: async () => response,
        YTKitCore: { describeFailure: () => '', describeFailureWithLabel: () => '', failureDiagnosticText: String },
        DiagnosticLog: { record() {} }
    });
    const container = doc.createElement('div');
    await feature._load(container);
    assert.deepEqual(textOf(container, 'ytkit-rc-title'), ['A thread about the video', '(ohne Titel)']);
    assert.deepEqual(textOf(container, 'ytkit-rc-meta'), [
        'r/videos • Punkte: 42 • Kommentare: 7',
        'r/a$&b • Punkte: 1 • Kommentare: 0'
    ]);
});

test('commentEnhancements labels loaded replies with a real singular and plural', () => {
    const replies = { querySelector: () => null };
    const german = loadFeature('commentEnhancements', { t: catalogueT('de') });
    assert.equal(german._getReplyMeta(replies, 1), '1 Antwort');
    assert.equal(german._getReplyMeta(replies, 3), '3 Antworten');
    const english = loadFeature('commentEnhancements', {});
    assert.equal(english._getReplyMeta(replies, 1), '1 reply');
    assert.equal(english._getReplyMeta(replies, 12), '12 replies');
    // YouTube's own button text wins whenever it is there.
    const native = { querySelector: (selector) => (selector.includes('#less-replies') ? { textContent: ' Hide  replies ' } : null) };
    assert.equal(german._getReplyMeta(native, 3), 'Hide replies');
});

test('redditComments skips a permalink that would leave reddit.com', async () => {
    const { feature, doc } = redditFixture({
        data: {
            data: {
                children: [
                    redditPost({ permalink: '//evil.test/phish', title: 'Protocol relative' }),
                    redditPost({ permalink: 'https://evil.test/phish', title: 'Absolute off-site' }),
                    redditPost({ permalink: '/r/videos/comments/ok/', title: 'Genuine thread' })
                ]
            }
        }
    });
    const container = doc.createElement('div');

    await feature._load(container);

    assert.deepEqual(textOf(container, 'ytkit-rc-title'), ['Genuine thread'],
        'only a permalink that resolves back to reddit.com may be rendered');
    assert.equal(collect(container, 'ytkit-rc-row')[0].href, 'https://www.reddit.com/r/videos/comments/ok/');
});

test('redditComments says so when there is nothing to show', async () => {
    const { feature, doc } = redditFixture({ data: { data: { children: [] } } });
    const container = doc.createElement('div');

    await feature._load(container);

    assert.equal(container.textContent, 'No Reddit threads found for this video.');
    assert.equal(collect(container, 'ytkit-rc-row').length, 0);
});

test('redditComments builds its panel once, collapsed until asked to load', () => {
    const secondary = fakeNode({ tag: 'div', attributes: { id: 'secondary', class: 'ytd-watch-flexy' } });
    secondary.querySelector = (selector) => collectMatching(secondary, selector)[0] || null;
    const doc = renderDocument((selector) => (selector.includes('#secondary') ? secondary : []));
    const feature = loadFeature('redditComments', {
        document: doc,
        URL,
        getVideoId: () => 'abcdefghijk',
        extensionFetchJson: async () => ({ data: { data: { children: [] } } }),
        DiagnosticLog: { record() {} }
    });

    feature._inject();
    feature._inject();

    assert.equal(secondary.children.length, 1, 'the panel is injected once per sidebar');
    const panel = secondary.children[0];
    assert.equal(panel.className, 'ytkit-rc-panel');
    assert.equal(textOf(panel, 'ytkit-rc-head')[0], 'Reddit Discussions');
    assert.equal(collect(panel, 'ytkit-rc-body')[0].children.length, 0,
        'nothing is fetched until the reader asks for it');
    assert.equal(textOf(panel, 'ytkit-rc-load')[0], 'Load threads');
});

// ── miniPlayerBar ──────────────────────────────────────────────────────
function miniPlayerFixture({ title = 'The video title', video } = {}) {
    const titleNode = fakeNode({ tag: 'yt-formatted-string', text: title });
    const player = fakeNode({ tag: 'div', attributes: { id: 'movie_player' } });
    const observers = [];
    const doc = renderDocument((selector) => {
        if (selector.includes('h1')) return titleNode;
        if (selector === 'video') return video ? [video] : [];
        if (selector.includes('#movie_player')) return player;
        return [];
    });
    const feature = loadFeature('miniPlayerBar', {
        document: doc,
        URL,
        location: { href: 'https://www.youtube.com/watch?v=abcdefghijk' },
        window: { scrollTo: () => {} },
        isWatchPagePath: () => true,
        IntersectionObserver: class IntersectionObserver {
            constructor(callback) { this.callback = callback; observers.push(this); }
            observe() {}
            disconnect() {}
        }
    });
    return { feature, doc, observers };
}

function playerVideo({ paused = false, currentTime = 0, duration = 100 } = {}) {
    return {
        paused,
        currentTime,
        duration,
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; }
    };
}

test('miniPlayerBar builds one bar carrying the current video thumbnail and title', () => {
    const { feature, doc } = miniPlayerFixture({ video: playerVideo() });

    feature._create();
    feature._create();

    assert.equal(doc.body.children.length, 1, 'the bar is built once');
    const bar = doc.body.children[0];
    assert.equal(bar.id, 'ytkit-mini-player-bar');
    assert.equal(bar.getAttribute('role'), 'complementary');
    assert.equal(collect(bar, 'ytkit-mini-player-thumb-image')[0].src,
        'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg');
    assert.equal(textOf(bar, 'ytkit-mini-player-title')[0], 'The video title');
    assert.equal(collect(bar, 'ytkit-mini-player-progress-fill').length, 1);
});

test('miniPlayerBar falls back to a generic label when the title has not rendered', () => {
    const { feature, doc } = miniPlayerFixture({ title: '', video: playerVideo() });

    feature._create();

    assert.equal(textOf(doc.body.children[0], 'ytkit-mini-player-title')[0], 'Now Playing',
        'an empty title must not render as a blank strip');
});

test('miniPlayerBar toggles the player and keeps its own control in sync', () => {
    const video = playerVideo({ paused: false });
    const { feature, doc } = miniPlayerFixture({ video });

    feature._create();
    const bar = doc.body.children[0];
    const playBtn = collect(bar, 'ytkit-mini-player-btn--primary')[0];
    assert.equal(playBtn.textContent, '⏸');
    assert.equal(playBtn.getAttribute('aria-label'), 'Pause video');

    playBtn.handlers.get('click')();
    assert.equal(video.paused, true);
    assert.equal(playBtn.textContent, '▶');
    assert.equal(playBtn.getAttribute('aria-label'), 'Play video');

    playBtn.handlers.get('click')();
    assert.equal(video.paused, false);
    assert.equal(playBtn.getAttribute('aria-label'), 'Pause video');
});

test('miniPlayerBar draws progress only while it is on screen', () => {
    const video = playerVideo({ currentTime: 25, duration: 100 });
    const { feature, doc, observers } = miniPlayerFixture({ video });

    feature._create();
    const bar = doc.body.children[0];
    const fill = collect(bar, 'ytkit-mini-player-progress-fill')[0];

    // The bar starts hidden, so a timeupdate must not cost anything.
    bar.style.display = 'none';
    feature._updateProgress();
    assert.equal(fill.style.width, '', 'a hidden bar does not repaint');

    // Scrolling the player out of view reveals the bar and refreshes it at
    // once, because timeupdate will not fire again while the video is paused.
    observers[0].callback([{ isIntersecting: false }]);
    assert.equal(bar.style.display, 'flex');
    assert.equal(fill.style.width, '25%');

    video.currentTime = 60;
    feature._updateProgress();
    assert.equal(fill.style.width, '60%');

    observers[0].callback([{ isIntersecting: true }]);
    assert.equal(bar.style.display, 'none');
});

test('miniPlayerBar stays dismissed once the reader closes it', () => {
    const { feature, doc, observers } = miniPlayerFixture({ video: playerVideo() });

    feature._create();
    const bar = doc.body.children[0];
    const close = collect(bar, 'ytkit-mini-player-btn').at(-1);
    assert.equal(close.getAttribute('aria-label'), 'Dismiss mini player bar');

    close.handlers.get('click')();
    assert.equal(bar.style.display, 'none');

    observers[0].callback([{ isIntersecting: false }]);
    assert.equal(bar.style.display, 'none',
        'scrolling again must not bring back a bar the reader dismissed');
});

// ── playlistSearch ─────────────────────────────────────────────────────
function playlistSearchFixture(titles = []) {
    const header = fakeNode({ tag: 'div', attributes: { id: 'header-contents' } });
    const panel = fakeNode({ tag: 'ytd-playlist-panel-renderer' });
    panel.appendChild(header);
    const items = titles.map((text) => {
        const item = fakeNode({ tag: 'ytd-playlist-panel-video-renderer' });
        const titleNode = fakeNode({ tag: 'span', text, attributes: { id: 'video-title' } });
        item.appendChild(titleNode);
        item.querySelector = () => titleNode;
        item.style.display = '';
        return item;
    });
    const container = fakeNode({ tag: 'div', attributes: { id: 'items' } });
    container.querySelectorAll = () => items;
    const doc = renderDocument((selector) => {
        if (selector.includes('#header-contents')) return header;
        if (selector.includes('#items')) return container;
        return [];
    });
    const feature = loadFeature('playlistSearch', { document: doc });
    return { feature, panel, header, items };
}

test('playlistSearch builds one bar and reports the unfiltered item count', () => {
    const { feature, panel } = playlistSearchFixture(['Alpha', 'Beta', 'Gamma']);

    feature._create();
    feature._create();

    assert.equal(panel.children.length, 2, 'the bar joins the header, once');
    const bar = panel.children[1];
    assert.equal(bar.className, 'ytkit-playlist-search-bar');
    assert.equal(collect(bar, 'ytkit-playlist-search-count')[0].textContent, '3 items');
    const input = bar.children[0];
    assert.equal(input.type, 'search');
    assert.equal(input.getAttribute('aria-label'), 'Search playlist items');
});

test('playlistSearch pluralises a single item rather than saying "1 items"', () => {
    const { feature, panel } = playlistSearchFixture(['Only one']);
    feature._create();
    assert.equal(collect(panel.children[1], 'ytkit-playlist-search-count')[0].textContent, '1 item');
});

test('playlistSearch hides the rows that do not match and restores them on clear', () => {
    const { feature, panel, items } = playlistSearchFixture(['Cooking basics', 'Cycling basics', 'More cooking']);

    feature._create();
    const bar = panel.children[1];
    const input = bar.children[0];
    const count = collect(bar, 'ytkit-playlist-search-count')[0];

    input.value = 'cooking';
    feature._applyFilter();
    assert.deepEqual(Array.from(items, (item) => item.style.display), ['', 'none', '']);
    assert.equal(count.textContent, '2 of 3');

    input.value = '';
    feature._applyFilter();
    assert.deepEqual(Array.from(items, (item) => item.style.display), ['', '', '']);
    assert.equal(count.textContent, '3 items');
});

// ── abLoop ─────────────────────────────────────────────────────────────
function abLoopFixture(video) {
    const progressBar = fakeNode({ tag: 'div', attributes: { class: 'ytp-progress-bar' } });
    const toasts = [];
    const doc = renderDocument(() => []);
    const feature = loadFeature('abLoop', {
        document: doc,
        getMainVideoElement: () => video,
        getPlayerProgressBar: () => progressBar,
        showToast: (message) => toasts.push(message)
    });
    feature._btn = doc.createElement('button');
    return { feature, progressBar, toasts, doc };
}

function loopVideo(duration = 200) {
    return {
        duration,
        currentTime: 0,
        _handlers: new Map(),
        addEventListener(type, handler) { this._handlers.set(type, handler); },
        removeEventListener(type) { this._handlers.delete(type); }
    };
}

test('abLoop draws the loop region across the progress bar once both points are set', () => {
    const video = loopVideo(200);
    const { feature, progressBar } = abLoopFixture(video);

    video.currentTime = 50;
    feature._setPoint('A');
    assert.equal(progressBar.children.length, 0, 'one point alone draws nothing');

    video.currentTime = 150;
    feature._setPoint('B');

    assert.equal(progressBar.children.length, 1);
    const markers = progressBar.children[0];
    assert.equal(markers.className, 'ytkit-ab-markers');
    const region = markers.children[0];
    assert.equal(region.style.left, '25%');
    assert.equal(region.style.width, '50%');
});

test('abLoop orders the points it was given backwards before drawing them', () => {
    const video = loopVideo(200);
    const { feature, progressBar } = abLoopFixture(video);

    video.currentTime = 150;
    feature._setPoint('A');
    video.currentTime = 50;
    feature._setPoint('B');

    assert.equal(feature._pointA, 50);
    assert.equal(feature._pointB, 150);
    assert.equal(progressBar.children[0].children[0].style.left, '25%',
        'a backwards region would render a negative width');
    assert.equal(progressBar.children[0].children[0].style.width, '50%');
});

test('abLoop clearing takes the region off the bar and resets the button state', () => {
    const video = loopVideo(200);
    const { feature, progressBar, toasts } = abLoopFixture(video);

    video.currentTime = 20;
    feature._setPoint('A');
    video.currentTime = 60;
    feature._setPoint('B');
    assert.ok(feature._btn.classList.contains('ytkit-player-btn--active'));

    feature._clearLoop();

    assert.equal(progressBar.children.length, 0);
    assert.equal(feature._pointA, null);
    assert.equal(feature._pointB, null);
    assert.equal(feature._btn.classList.contains('ytkit-player-btn--active'), false);
    assert.equal(feature._btn.classList.contains('ytkit-player-btn--warn'), false);
    assert.ok(toasts.some((message) => /A-B loop cleared/.test(message)));
});

test('abLoop marks a half-set loop differently from a running one', () => {
    const video = loopVideo(200);
    const { feature } = abLoopFixture(video);

    video.currentTime = 20;
    feature._setPoint('A');
    feature._updateBtn();

    assert.equal(feature._btn.classList.contains('ytkit-player-btn--warn'), true,
        'a loop waiting for its second point must not look like a running one');
    assert.equal(feature._btn.classList.contains('ytkit-player-btn--active'), false);
});

test('abLoop rewinds to A once playback passes B', () => {
    const video = loopVideo(200);
    const { feature } = abLoopFixture(video);

    video.currentTime = 40;
    feature._setPoint('A');
    video.currentTime = 80;
    feature._setPoint('B');

    video.currentTime = 81;
    video._handlers.get('timeupdate')();
    assert.equal(video.currentTime, 40);

    feature._stopLoop();
    video.currentTime = 81;
    assert.equal(video._handlers.has('timeupdate'), false,
        'a stopped loop must not keep seeking the player');
});

// ── watchPageTabs ──────────────────────────────────────────────────────
function watchTabsFixture() {
    const below = fakeNode({ tag: 'div', attributes: { id: 'below', class: 'ytd-watch-flexy' } });
    const description = fakeNode({ tag: 'ytd-watch-metadata' });
    below.appendChild(description);
    const comments = fakeNode({ tag: 'ytd-comments', attributes: { id: 'comments' } });
    const chapters = fakeNode({ tag: 'ytd-macro-markers-list-renderer' });
    const transcript = fakeNode({ tag: 'ytd-engagement-panel-section-list-renderer' });
    // Start every panel hidden. An unset inline display already reads '', so a
    // test that expects '' on the shown panel cannot fail unless the reveal has
    // something to undo.
    for (const panel of [description, comments, chapters]) panel.style.display = 'none';
    // The transcript panel belongs to YouTube, and only its own buttons move it.
    const panelState = { open: false, opens: 0, closes: 0 };
    const openButton = { click() { panelState.open = true; panelState.opens += 1; } };
    const closeButton = { click() { panelState.open = false; panelState.closes += 1; } };
    transcript.querySelector = (selector) => (selector === 'close button' ? closeButton : null);
    below.querySelector = (selector) => (
        selector.includes('ytd-watch-metadata') ? description : collectMatching(below, selector)[0] || null
    );

    const doc = renderDocument((selector) => {
        if (selector === 'open button') return openButton;
        if (selector.includes('#below')) return below;
        if (selector.includes('ytd-comments#comments')) return comments;
        if (selector.includes('macro-markers')) return chapters;
        return [];
    });
    const feature = loadFeature('watchPageTabs', {
        document: doc,
        YTKitCore: {
            TRANSCRIPT_OPEN_BUTTON: 'open button',
            TRANSCRIPT_CLOSE_BUTTON: 'close button',
            getTranscriptPanelElement: (_root, { open } = {}) => (open && !panelState.open ? null : transcript)
        }
    });
    return { feature, below, description, comments, chapters, transcript, panelState };
}

test('watchPageTabs builds one tab bar and opens on the description', () => {
    const { feature, below, description, comments } = watchTabsFixture();

    feature._inject();
    feature._inject();

    const bars = collect(below, 'ytkit-wtabs');
    assert.equal(bars.length, 1, 'the bar is injected once per watch page');
    assert.equal(below.children[0], bars[0], 'the bar goes above the panels it switches');

    const tabs = collect(bars[0], 'ytkit-wtab');
    assert.deepEqual(Array.from(tabs, (tab) => tab.textContent),
        ['Description', 'Comments', 'Chapters', 'Transcript']);
    assert.deepEqual(Array.from(tabs, (tab) => tab.dataset.wtab),
        ['desc', 'comments', 'chapters', 'transcript']);

    assert.ok(tabs[0].classList.contains('ytkit-wtab--active'));
    assert.equal(description.style.display, '');
    assert.equal(comments.style.display, 'none');
});

test('watchPageTabs shows exactly one panel per tab and moves the active mark with it', () => {
    const { feature, below, description, comments, chapters, panelState } = watchTabsFixture();

    feature._inject();
    const tabs = collect(collect(below, 'ytkit-wtabs')[0], 'ytkit-wtab');

    tabs[1].onclick();
    assert.deepEqual(
        [description.style.display, comments.style.display, chapters.style.display],
        ['none', '', 'none']
    );
    assert.equal(panelState.opens, 0, 'no other tab opens YouTube\'s transcript panel');
    assert.equal(panelState.closes, 0, 'and there is nothing to close yet');
    assert.deepEqual(Array.from(tabs, (tab) => tab.classList.contains('ytkit-wtab--active')),
        [false, true, false, false]);

    tabs[3].onclick();
    assert.deepEqual(
        [description.style.display, comments.style.display, chapters.style.display],
        ['none', 'none', 'none']
    );
    assert.equal(panelState.open, true, 'the Transcript tab opens the panel with YouTube\'s button');
    assert.deepEqual(Array.from(tabs, (tab) => tab.classList.contains('ytkit-wtab--active')),
        [false, false, false, true]);

    // Back to the first tab, so the description's own reveal is exercised too
    // and not left resting on the state the fixture started in.
    tabs[0].onclick();
    assert.deepEqual(
        [description.style.display, comments.style.display, chapters.style.display],
        ['', 'none', 'none']
    );
    assert.equal(panelState.open, false, 'leaving the Transcript tab closes the panel with YouTube\'s button');
    assert.equal(panelState.closes, 1);

    tabs[1].onclick();
    assert.equal(panelState.closes, 1, 'moving between other tabs clicks nothing of YouTube\'s');
    assert.equal(panelState.opens, 1);
});

// ── playbackStatsOverlay ───────────────────────────────────────────────
function statsOverlayFixture(video) {
    const controls = fakeNode({ tag: 'div', attributes: { class: 'ytp-right-controls' } });
    const player = fakeNode({ tag: 'div', attributes: { id: 'movie_player' } });
    player.appendChild(controls);
    player.querySelector = (selector) => collectMatching(player, selector)[0] || null;
    player.getStatsForNerds = () => ({ codecs: 'av01', resolution: '1920x1080' });

    const doc = renderDocument((selector) => {
        if (selector === 'video') return video ? [video] : [];
        if (selector.includes('#movie_player')) return player;
        return [];
    });
    const feature = loadFeature('playbackStatsOverlay', {
        document: doc,
        window: { location: { href: 'https://www.youtube.com/watch?v=abcdefghijk' } },
        navigator: { connection: { downlink: 25 } },
        setInterval: () => 1,
        clearInterval: () => {},
        getVideoId: () => 'abcdefghijk',
        downloadFormatEstimates: null,
        QUALITY_OPTIONS: []
    });
    return { feature, player, controls, doc };
}

function statsVideo() {
    return {
        videoWidth: 1280,
        videoHeight: 720,
        playbackRate: 1.25,
        currentTime: 10,
        buffered: { length: 1, end: () => 40 },
        getVideoPlaybackQuality: () => ({ droppedVideoFrames: 3, totalVideoFrames: 900 })
    };
}

test('playbackStatsOverlay builds a hidden overlay and a toggle that reports its state', () => {
    const { feature, player, controls } = statsOverlayFixture(statsVideo());

    feature._create();
    feature._create();

    const overlays = collect(player, 'ytkit-stats-btn');
    assert.equal(overlays.length, 1, 'the toggle is built once');
    assert.equal(feature._overlay.id, 'ytkit-stats-overlay');
    assert.equal(feature._overlay.style.display, 'none', 'stats stay off until asked for');
    assert.equal(controls.children[0], overlays[0], 'the toggle leads the right-hand controls');

    const button = overlays[0];
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.equal(button.getAttribute('aria-label'), 'Toggle playback stats overlay');

    button.handlers.get('click')();
    assert.equal(feature._overlay.style.display, 'block');
    assert.equal(button.getAttribute('aria-pressed'), 'true');

    button.handlers.get('click')();
    assert.equal(feature._overlay.style.display, 'none');
    assert.equal(button.getAttribute('aria-pressed'), 'false');
});

test('playbackStatsOverlay writes the player numbers only while it is visible', () => {
    const video = statsVideo();
    const { feature, player } = statsOverlayFixture(video);

    feature._create();
    feature._update();
    assert.equal(feature._overlay.textContent, '', 'a hidden overlay costs nothing to keep');

    collect(player, 'ytkit-stats-btn')[0].handlers.get('click')();
    feature._update();

    const lines = feature._overlay.textContent.split('\n');
    // Resolution comes from the player's own stats when it exposes them, and
    // falls back to the element's intrinsic size otherwise.
    assert.equal(lines[0], 'Resolution: 1920x1080');
    assert.equal(lines[1], 'Dropped: 3/900 frames');
    assert.equal(lines[2], 'Bandwidth: 25 Mbps');
    assert.equal(lines[3], 'Playback: 1.25x');
    assert.equal(lines[4], 'Buffered: 30s ahead');
});

test('playbackStatsOverlay falls back to the element size when the player exposes no stats', () => {
    const video = statsVideo();
    const { feature, player } = statsOverlayFixture(video);
    player.getStatsForNerds = () => null;

    feature._create();
    collect(player, 'ytkit-stats-btn')[0].handlers.get('click')();
    feature._update();

    assert.equal(feature._overlay.textContent.split('\n')[0], 'Resolution: 1280x720');
});

test('playbackStatsOverlay cleanup takes both its nodes off the player', () => {
    const { feature, player } = statsOverlayFixture(statsVideo());

    feature._create();
    assert.equal(collect(player, 'ytkit-stats-btn').length, 1);

    feature._cleanup();

    assert.equal(collect(player, 'ytkit-stats-btn').length, 0);
    assert.equal(feature._overlay, null);
    assert.equal(feature._btn, null);
});

// ── sbPerChannelProfiles ───────────────────────────────────────────────
function sbProfilesFixture(settings = {}, extras = {}) {
    const host = fakeNode({ tag: 'ytd-channel-name' });
    host.querySelector = (selector) => collectMatching(host, selector)[0] || null;
    const doc = renderDocument((selector) => {
        if (selector.includes('#upload-info') || selector.includes('ytd-channel-name')) return host;
        return [];
    });
    const toasts = [];
    const appState = { settings: { sbCat_sponsor: true, ...settings } };
    const feature = loadFeature('sbPerChannelProfiles', {
        document: doc,
        window: { innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 500 },
        appState,
        isWatchPagePath: () => true,
        settingsManager: { save() {} },
        showToast: (message) => toasts.push(message),
        getFeatureById: () => null,
        YTKitCore: { channelSettingsKey: () => 'UCchannel' },
        ...extras
    });
    return { feature, host, appState, toasts, doc };
}

test('sbPerChannelProfiles renders a chip that says whether this channel overrides the global set', () => {
    const { feature, host, appState } = sbProfilesFixture();

    feature._renderChip();
    feature._renderChip();

    assert.equal(host.children.length, 1, 'one chip per owner row');
    const chip = host.children[0];
    assert.equal(chip.className, 'ytkit-sb-channel-chip');
    assert.equal(chip.textContent, 'SB: global');
    assert.equal(chip.dataset.hasOverride, 'false');

    appState.settings.sbPerChannelProfilesData = { UCchannel: { categories: { sponsor: false }, updatedAt: 1 } };
    feature._updateChipState('UCchannel');
    assert.equal(chip.textContent, 'SB: channel');
    assert.equal(chip.dataset.hasOverride, 'true');
});

test('sbPerChannelProfiles panel shows each category with the source its state came from', () => {
    const { feature } = sbProfilesFixture({
        sbPerChannelProfilesData: { UCchannel: { categories: { sponsor: false }, updatedAt: 1 } }
    });

    feature._renderChip();
    feature._openPanel('UCchannel');

    const panel = feature._panel;
    assert.equal(panel.className, 'ytkit-sb-profile-panel');
    assert.equal(textOf(panel, 'ytkit-sb-profile-panel-title')[0], 'SponsorBlock Categories');
    const rows = collect(panel, 'ytkit-sb-profile-row');
    assert.ok(rows.length > 1, 'every SponsorBlock category gets a row');

    // The row title is where the reader learns whether a category is following
    // the global setting or this channel's own answer.
    const sponsorRow = rows.find((row) => /^Sponsors:/.test(row.title));
    assert.equal(sponsorRow.title, 'Sponsors: allow (channel)');
    const otherRow = rows.find((row) => row !== sponsorRow);
    assert.match(otherRow.title, /\((global|channel)\)$/);

    // A disabled category is greyed rather than shown in its category colour.
    assert.equal(collect(sponsorRow, 'ytkit-sb-profile-dot')[0].style.background, 'rgba(115,115,115,0.5)');
});

test('sbPerChannelProfiles offers a reset only once the channel actually overrides something', () => {
    const clean = sbProfilesFixture();
    clean.feature._renderChip();
    clean.feature._openPanel('UCchannel');
    assert.equal(collect(clean.feature._panel, 'ytkit-sb-profile-reset').length, 0,
        'a channel with no override has nothing to reset');

    const overridden = sbProfilesFixture({
        sbPerChannelProfilesData: { UCchannel: { categories: { sponsor: false }, updatedAt: 1 } }
    });
    overridden.feature._renderChip();
    overridden.feature._openPanel('UCchannel');
    const reset = collect(overridden.feature._panel, 'ytkit-sb-profile-reset');
    assert.equal(reset.length, 1);
    assert.equal(reset[0].textContent, 'Reset to global defaults');

    reset[0].handlers.get('click')({ stopPropagation() {} });
    assert.equal(overridden.appState.settings.sbPerChannelProfilesData.UCchannel, undefined);
    assert.equal(overridden.feature._panel, null, 'resetting closes the panel it was in');
    assert.equal(overridden.feature._btn.textContent, 'SB: global');
    assert.ok(overridden.toasts.some((message) => /back to your global defaults/i.test(message)));
});

test('sbPerChannelProfiles toggling a category writes the channel override', () => {
    const { feature, appState } = sbProfilesFixture();

    feature._renderChip();
    feature._toggleCategory('UCchannel', 'sponsor');

    assert.equal(appState.settings.sbPerChannelProfilesData.UCchannel.categories.sponsor, false,
        'the global setting was on, so the channel override turns it off');

    feature._toggleCategory('UCchannel', 'sponsor');
    assert.equal(appState.settings.sbPerChannelProfilesData.UCchannel.categories.sponsor, true);
});

test('sbPerChannelProfiles opening the panel twice replaces it rather than stacking', () => {
    const { feature, doc } = sbProfilesFixture();

    feature._renderChip();
    feature._openPanel('UCchannel');
    const first = feature._panel;
    feature._openPanel('UCchannel');

    assert.notEqual(feature._panel, first);
    assert.equal(collect(doc.body, 'ytkit-sb-profile-panel').length, 1);

    feature._closePanel();
    assert.equal(feature._panel, null);
    assert.equal(collect(doc.body, 'ytkit-sb-profile-panel').length, 0);
});

test('sbPerChannelProfiles panel sits outside the clipped owner row and stays open while you choose', () => {
    const { feature, doc, host } = sbProfilesFixture({}, {
        t: (key, fallback) => ({ sbProfileSourceGlobal: 'allgemein', sbProfileSourceChannel: 'Kanal' })[key] || fallback
    });
    feature._renderChip();
    const chip = feature._btn;
    assert.equal(chip.textContent, 'SB: allgemein');
    chip.rect = { left: 90, right: 170, top: 600, bottom: 620, width: 80, height: 20 };
    doc.elementRect = { width: 260, height: 300 };
    chip.handlers.get('click')({ preventDefault() {}, stopPropagation() {} });

    // YouTube cuts off anything that sticks out of the owner row.
    assert.equal(collect(host, 'ytkit-sb-profile-panel').length, 0);
    assert.equal(collect(doc.body, 'ytkit-sb-profile-panel').length, 1);
    // No room for 300px below the chip, so it opens above, in page coordinates.
    assert.equal(feature._panel.style.top, `${600 - 6 - 300 + 500}px`);
    assert.equal(feature._panel.style.left, '90px');

    const row = (category) => collect(feature._panel, 'ytkit-sb-profile-row')
        .find((node) => node.title.startsWith(category));
    row('Sponsors').handlers.get('click')();
    row('Intros').handlers.get('click')();
    assert.equal(collect(doc.body, 'ytkit-sb-profile-panel').length, 1, 'one visit can change several categories');
    assert.equal(chip.textContent, 'SB: Kanal');
    assert.equal(row('Sponsors').getAttribute('aria-checked'), 'false');
    assert.equal(row('Intros').getAttribute('aria-checked'), 'true');
    assert.equal(doc.activeElement, row('Intros'), 'focus stays on the row that was pressed');

    for (const handler of doc.listeners.get('keydown')) {
        handler({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    }
    assert.equal(feature._panel, null);
    assert.equal(doc.activeElement, chip);
    assert.equal(doc.listeners.get('click').size + doc.listeners.get('keydown').size, 0);
});

// ── videoVisualFilters ─────────────────────────────────────────────────
function visualFiltersFixture(settings = {}) {
    const doc = renderDocument(() => []);
    const styles = [];
    const saved = [];
    const appState = {
        settings: {
            vvfBrightness: 100, vvfContrast: 100, vvfSaturation: 100,
            vvfHue: 0, vvfGrayscale: 0, vvfSepia: 0, ...settings
        }
    };
    const feature = loadFeature('videoVisualFilters', {
        document: doc,
        appState,
        settingsManager: { save: () => saved.push(true) },
        injectStyle: (css) => { styles.push(css); return fakeNode(); }
    });
    return { feature, doc, appState, styles, saved };
}

test('videoVisualFilters renders one row per adjustable channel, showing its current value', () => {
    const { feature } = visualFiltersFixture({ vvfBrightness: 130, vvfHue: -40 });

    feature._togglePanel();

    const panel = feature._panel;
    assert.equal(panel.className, 'ytkit-vvf-panel');
    assert.equal(textOf(panel, 'ytkit-vvf-title')[0], 'Visual Filters');
    const rows = collect(panel, 'ytkit-vvf-row');
    assert.equal(rows.length, 6);
    assert.deepEqual(textOf(panel, 'ytkit-vvf-val'), ['130%', '100%', '100%', '-40°', '0%', '0%'],
        'each readout carries its own unit, and hue is degrees rather than percent');

    const sliders = rows.map((row) => row.children[1]);
    assert.deepEqual(Array.from(sliders, (slider) => `${slider.min}..${slider.max}`),
        ['0..200', '0..200', '0..200', '-180..180', '0..100', '0..100']);
    assert.equal(sliders[0].value, 130, 'a slider opens on the stored value');
});

test('videoVisualFilters dragging a slider updates its readout and reapplies the filter', () => {
    const { feature, appState, styles, saved } = visualFiltersFixture();

    feature._togglePanel();
    const brightness = collect(feature._panel, 'ytkit-vvf-row')[0].children[1];
    const before = styles.length;

    brightness.value = '150';
    brightness.oninput();

    assert.equal(appState.settings.vvfBrightness, 150);
    assert.equal(textOf(feature._panel, 'ytkit-vvf-val')[0], '150%');
    assert.ok(styles.length > before, 'the filter is reapplied while the slider moves');
    assert.match(styles.at(-1), /brightness\(150%\)/);
    assert.deepEqual(saved, [], 'a drag does not write to storage on every frame');

    brightness.onchange();
    assert.deepEqual(saved, [true], 'letting go of the slider is what persists it');
});

test('videoVisualFilters reset returns every channel to neutral and rebuilds the panel', () => {
    const { feature, appState, styles } = visualFiltersFixture({
        vvfBrightness: 140, vvfContrast: 60, vvfSaturation: 10, vvfHue: 90, vvfGrayscale: 50, vvfSepia: 30
    });

    feature._togglePanel();
    const first = feature._panel;
    collect(first, 'ytkit-vvf-reset')[0].onclick();

    assert.deepEqual(
        [appState.settings.vvfBrightness, appState.settings.vvfContrast, appState.settings.vvfSaturation,
            appState.settings.vvfHue, appState.settings.vvfGrayscale, appState.settings.vvfSepia],
        [100, 100, 100, 0, 0, 0]
    );
    assert.notEqual(feature._panel, first, 'the panel is rebuilt so its readouts follow the reset');
    assert.deepEqual(textOf(feature._panel, 'ytkit-vvf-val'), ['100%', '100%', '100%', '0°', '0%', '0%']);
    assert.match(styles.at(-1), /brightness\(100%\)/);
});

test('videoVisualFilters closes the panel it opened rather than stacking a second one', () => {
    const { feature } = visualFiltersFixture();

    feature._togglePanel();
    assert.ok(feature._panel);
    feature._togglePanel();
    assert.equal(feature._panel, null);
});

// ── downloadThumbnail ──────────────────────────────────────────────────
function thumbnailFixture({ title = 'A: video / title', maxresOk = true, downloadWorks = true } = {}) {
    const actions = fakeNode({ tag: 'div', attributes: { id: 'actions' } });
    const titleNode = fakeNode({ tag: 'yt-formatted-string', text: title });
    const doc = renderDocument((selector) => {
        if (selector.includes('.ytkit-dl-thumb-btn')) return collectMatching(actions, '.ytkit-dl-thumb-btn');
        if (selector.includes('h1')) return titleNode;
        if (selector.includes('#actions')) return actions;
        return [];
    });
    const downloads = [];
    const toasts = [];
    const feature = loadFeature('downloadThumbnail', {
        document: doc,
        isWatchPagePath: () => true,
        getVideoId: () => 'abcdefghijk',
        showToast: (message) => toasts.push(message),
        extensionRequestAsync: async ({ url }) => (
            url.includes('maxresdefault') && !maxresOk ? { status: 404 } : { status: 200 }
        ),
        triggerDownload: async (url, filename) => {
            if (!downloadWorks) throw new Error('blocked');
            downloads.push({ url, filename });
        }
    });
    return { feature, actions, downloads, toasts };
}

test('downloadThumbnail builds one labelled button next to the watch actions', () => {
    const { feature, actions } = thumbnailFixture();

    feature._create();
    feature._create();

    assert.equal(actions.children.length, 1, 'one button per watch page');
    const button = actions.children[0];
    assert.ok(button.classList.contains('ytkit-dl-thumb-btn'));
    assert.equal(button.dataset.state, 'idle');
    assert.equal(button.getAttribute('aria-label'), 'Download thumbnail');
    assert.equal(collect(button, 'ytkit-watch-action-btn__label')[0].textContent, 'Thumbnail');
    assert.equal(collect(button, 'ytkit-watch-action-btn__icon')[0].getAttribute('aria-hidden'), 'true');
});

test('downloadThumbnail names the file after the video, with the path characters stripped', async () => {
    const { feature, actions, downloads } = thumbnailFixture();

    feature._create();
    await actions.children[0].handlers.get('click')();

    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].url, 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg');
    assert.equal(downloads[0].filename, 'A_video_title_thumbnail.jpg',
        'a title with a slash or colon must not reach the filesystem intact');
});

test('downloadThumbnail falls back to the resolution YouTube actually has', async () => {
    const { feature, actions, downloads } = thumbnailFixture({ maxresOk: false });

    feature._create();
    await actions.children[0].handlers.get('click')();

    assert.equal(downloads[0].url, 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
        'a missing maxres must not download a 404 page');
});

test('downloadThumbnail walks the button through its states and reports a failure on it', async () => {
    const { feature, actions, toasts } = thumbnailFixture({ downloadWorks: false });

    feature._create();
    const button = actions.children[0];
    await button.handlers.get('click')();

    assert.equal(button.dataset.state, 'error');
    assert.equal(collect(button, 'ytkit-watch-action-btn__label')[0].textContent, 'Retry');
    assert.match(button.getAttribute('aria-label'), /failed/i);
    assert.equal(button.disabled, false, 'a failed attempt must leave the button usable');
    assert.ok(toasts.some((message) => /Thumbnail download failed/.test(message)));
});

test('downloadThumbnail reports success on the button itself', async () => {
    const { feature, actions } = thumbnailFixture();

    feature._create();
    const button = actions.children[0];
    await button.handlers.get('click')();

    assert.equal(button.dataset.state, 'success');
    assert.equal(collect(button, 'ytkit-watch-action-btn__label')[0].textContent, 'Downloaded');
    assert.equal(button.getAttribute('aria-label'), 'Thumbnail downloaded');
});

// ── volumeWheelMode ────────────────────────────────────────────────────
function volumeWheelFixture(video) {
    const player = fakeNode({ tag: 'div', attributes: { id: 'movie_player' } });
    player.querySelector = (selector) => collectMatching(player, selector)[0] || null;
    const doc = renderDocument((selector) => {
        if (selector.includes('video.html5-main-video')) return video ? [video] : [];
        if (selector.includes('#movie_player')) return player;
        return [];
    });
    const feature = loadFeature('volumeWheelMode', {
        document: doc,
        window: {},
        location: { pathname: '/watch' },
        isWatchPagePath: () => true,
        injectStyle: () => fakeNode(),
        VolumeCurveController: null
    });
    feature._player = player;
    return { feature, player, doc };
}

function wheelEvent(deltaY, player) {
    return { deltaY, currentTarget: player, preventDefault() {}, stopPropagation() {} };
}

test('volumeWheelMode renders one announced level chip and updates it in place', () => {
    const { feature, player } = volumeWheelFixture({ volume: 0.4, muted: false });

    feature._showHud(40);
    feature._showHud(45);

    const huds = collect(player, 'ytkit-volume-hud');
    assert.equal(huds.length, 1, 'the chip is built once and reused');
    assert.equal(huds[0].getAttribute('role'), 'status');
    assert.equal(huds[0].getAttribute('aria-live'), 'polite');
    assert.equal(huds[0].dataset.visible, '1');
    assert.equal(textOf(player, 'ytkit-volume-hud__num')[0], '45%');
    assert.equal(collect(player, 'ytkit-volume-hud__fill')[0].style.width, '45%',
        'the bar has to follow the number, or the chip reads as stuck');
});

test('volumeWheelMode steps the real player volume rather than snapping to a default', () => {
    const video = { volume: 0.4, muted: false };
    const { feature, player } = volumeWheelFixture(video);

    feature._onWheel(wheelEvent(-1, player));
    assert.equal(Math.round(video.volume * 100), 45, 'scrolling up steps 5% from where it was');
    assert.equal(textOf(player, 'ytkit-volume-hud__num')[0], '45%');

    feature._onWheel(wheelEvent(1, player));
    feature._onWheel(wheelEvent(1, player));
    assert.equal(Math.round(video.volume * 100), 35);
    assert.equal(textOf(player, 'ytkit-volume-hud__num')[0], '35%');
});

test('volumeWheelMode clamps at both ends and unmutes on the way up', () => {
    const video = { volume: 0.02, muted: true };
    const { feature, player } = volumeWheelFixture(video);

    feature._onWheel(wheelEvent(1, player));
    assert.equal(Math.round(video.volume * 100), 0, 'volume cannot go below zero');
    assert.equal(textOf(player, 'ytkit-volume-hud__num')[0], '0%');
    assert.equal(video.muted, true, 'scrolling down to silence leaves the mute alone');

    feature._onWheel(wheelEvent(-1, player));
    assert.equal(Math.round(video.volume * 100), 5);
    assert.equal(video.muted, false, 'scrolling up past silence has to be audible');

    video.volume = 0.98;
    feature._onWheel(wheelEvent(-1, player));
    assert.equal(Math.round(video.volume * 100), 100, 'volume cannot go above full');
});

test('volumeWheelMode leaves one discoverability hint on the player, not one per attach', () => {
    const { feature, player } = volumeWheelFixture({ volume: 0.5, muted: false });

    feature._ensureHint();
    feature._ensureHint();

    const hints = collect(player, 'ytkit-volume-hint');
    assert.equal(hints.length, 1);
    assert.equal(hints[0].textContent, 'Scroll to change volume');
});

// ── wheelSeek ──────────────────────────────────────────────────────────
function wheelSeekFixture(video, settings = {}) {
    const player = fakeNode({ tag: 'div', attributes: { id: 'movie_player', class: 'html5-video-player' } });
    const doc = renderDocument((selector) => {
        if (selector.includes('video.html5-main-video')) return video ? [video] : [];
        if (selector.includes('#movie_player')) return player;
        return [];
    });
    const feature = loadFeature('wheelSeek', {
        document: doc,
        location: { pathname: '/watch' },
        isWatchPagePath: () => true,
        injectStyle: () => fakeNode(),
        appState: { settings }
    });
    return { feature, player };
}

function seekEvent(deltaY) {
    return { deltaY, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} };
}

test('wheelSeek renders one announced position chip that names the direction', () => {
    const video = { currentTime: 100, duration: 600 };
    const { feature, player } = wheelSeekFixture(video);

    feature._onWheel(seekEvent(-1));
    assert.equal(video.currentTime, 105, 'the default step is five seconds');

    const huds = collect(player, 'ytkit-seek-hud');
    assert.equal(huds.length, 1);
    assert.equal(huds[0].getAttribute('role'), 'status');
    assert.equal(huds[0].dataset.visible, '1');
    assert.equal(textOf(player, 'ytkit-seek-hud__arrow')[0], '▶▶');
    assert.equal(textOf(player, 'ytkit-seek-hud__time')[0], '1:45',
        'the chip shows where the seek landed, formatted, not raw seconds');

    feature._onWheel(seekEvent(1));
    assert.equal(collect(player, 'ytkit-seek-hud').length, 1, 'the chip is reused');
    assert.equal(textOf(player, 'ytkit-seek-hud__arrow')[0], '◀◀');
    assert.equal(textOf(player, 'ytkit-seek-hud__time')[0], '1:40');
});

test('wheelSeek honours a configured step and refuses an absurd one', () => {
    const video = { currentTime: 100, duration: 600 };
    const { feature } = wheelSeekFixture(video, { wheelSeekStepSec: 30 });

    feature._onWheel(seekEvent(-1));
    assert.equal(video.currentTime, 130);

    // A corrupted import must not seek by a billion seconds per tick.
    const wild = { currentTime: 100, duration: 600 };
    const wildFixture = wheelSeekFixture(wild, { wheelSeekStepSec: 1e9 });
    wildFixture.feature._onWheel(seekEvent(-1));
    assert.equal(wild.currentTime, 105, 'an out-of-range step falls back to the default');
});

test('wheelSeek clamps inside the video and survives a live stream', () => {
    const video = { currentTime: 2, duration: 600 };
    const { feature, player } = wheelSeekFixture(video);

    feature._onWheel(seekEvent(1));
    assert.equal(video.currentTime, 0, 'seeking back past the start clamps at zero');

    video.currentTime = 598;
    feature._onWheel(seekEvent(-1));
    assert.equal(video.currentTime, 600, 'seeking past the end clamps at the duration');

    // A live stream reports Infinity for duration. The clamp has to leave a
    // finite time behind; note that Math.min(Infinity, x) already does, so this
    // asserts the outcome rather than the guard that spells it out.
    const live = { currentTime: 100, duration: Infinity };
    const liveFixture = wheelSeekFixture(live);
    liveFixture.feature._onWheel(seekEvent(-1));
    assert.equal(Number.isFinite(live.currentTime), true);
    assert.equal(live.currentTime, 105);
    void player;
});

test('wheelSeek stops the gesture reaching the volume wheel behind it', () => {
    const video = { currentTime: 10, duration: 600 };
    const { feature } = wheelSeekFixture(video);
    const stopped = [];
    feature._onWheel({
        deltaY: -1,
        preventDefault() { stopped.push('default'); },
        stopPropagation() { stopped.push('propagation'); },
        stopImmediatePropagation() { stopped.push('immediate'); }
    });

    assert.ok(stopped.includes('immediate'),
        'without stopImmediatePropagation the same scroll also changes the volume');
    assert.ok(stopped.includes('default'));
});

// ── astraContextMenu ───────────────────────────────────────────────────
function contextMenuActionsFixture() {
    const copied = [];
    const blocked = [];
    const video = { currentTime: 125 };
    const opened = [];
    const clickable = (name) => ({ click: () => opened.push(name) });
    const doc = renderDocument((selector) => {
        if (selector.includes('video.html5-main-video')) return [video];
        // Both transcript panels sit hidden in the page, with their close buttons.
        if (selector === 'button[aria-label*="transcript" i]') return [clickable('a hidden panel\'s close button')];
        if (selector === 'ytd-video-description-transcript-section-renderer button') return [clickable('Show transcript')];
        return [];
    });
    doc.elementRect = { width: 200, height: 160 };
    const feature = loadFeature('astraContextMenu', {
        document: doc,
        window: { innerWidth: 1000, innerHeight: 800 },
        navigator: { clipboard: { writeText: (value) => copied.push(value) } },
        injectStyle: () => fakeNode(),
        getVideoId: () => 'abcdefghijk',
        getFeatureById: (id) => (id === 'hideVideosFromHome' ? {
            _extractChannelInfo: () => ({ id: 'UCchannel' }),
            _blockChannel: (info) => blocked.push(info.id)
        } : null),
        YTKitCore: { TRANSCRIPT_OPEN_BUTTON: 'ytd-video-description-transcript-section-renderer button' }
    });
    return { feature, doc, copied, blocked, video, opened };
}

function contextEvent(target, x = 100, y = 120) {
    return {
        target,
        clientX: x,
        clientY: y,
        stopped: 0,
        preventDefault() {},
        stopPropagation() { this.stopped += 1; }
    };
}

function playerTarget() {
    const node = fakeNode({ tag: 'div', attributes: { id: 'movie_player' } });
    node.closest = (selector) => (selector.includes('movie_player') ? node : null);
    return node;
}

function cardTarget() {
    const node = fakeNode({ tag: 'ytd-rich-item-renderer' });
    const link = fakeNode({ tag: 'a', attributes: { href: 'https://www.youtube.com/watch?v=zzzzzzzzzzz' } });
    node.appendChild(link);
    node.querySelector = () => link;
    node.closest = (selector) => (selector.includes('ytd-rich-item-renderer') ? node : null);
    return node;
}

test('astraContextMenu offers the player actions on the player and nothing elsewhere', () => {
    const { feature, doc } = contextMenuActionsFixture();

    const stranger = fakeNode({ tag: 'div' });
    stranger.closest = () => null;
    feature._onContext(contextEvent(stranger));
    assert.equal(doc.body.children.length, 0, 'a right-click away from a card or the player is left alone');

    feature._onContext(contextEvent(playerTarget()));

    assert.equal(doc.body.children.length, 1);
    const menu = doc.body.children[0];
    assert.equal(menu.getAttribute('role'), 'menu');
    assert.deepEqual(Array.from(menu.children, (item) => item.textContent),
        ['Copy video URL', 'Copy timestamp link', 'Open transcript']);
    assert.ok(menu.children.every((item) => item.getAttribute('role') === 'menuitem'));
});

// YouTube opens its own menu from the same event further down the page, so
// without this both showed, with YouTube's dark one underneath.
test('astraContextMenu keeps YouTube\'s own menu from opening under it on the player', () => {
    const { feature } = contextMenuActionsFixture();
    const onPlayer = contextEvent(playerTarget());
    feature._onContext(onPlayer);
    assert.equal(onPlayer.stopped, 1);

    feature._hideMenu();
    const onCard = contextEvent(cardTarget());
    feature._onContext(onCard);
    assert.equal(onCard.stopped, 0, 'a card has no menu of YouTube\'s to hold back');
});

// A watch page's related cards are bare lockups now, outside every older
// renderer, so a right-click there got no menu at all.
test('astraContextMenu counts a bare lockup as a card', () => {
    const { feature, doc } = contextMenuActionsFixture();
    const lockup = fakeNode({ tag: 'yt-lockup-view-model' });
    lockup.closest = (selector) => (selector.split(',').some((part) => part.trim() === 'yt-lockup-view-model') ? lockup : null);
    feature._onContext(contextEvent(lockup));
    const labels = Array.from(doc.body.children[0].children, (node) => node.textContent);
    assert.deepEqual(labels, ['Hide this channel', 'Copy card URL']);
});

// The word "transcript" in a label also matches the close buttons of the two
// panels YouTube keeps hidden in the page, and those come first. Measured live:
// the row did nothing.
test('astraContextMenu opens the transcript through YouTube\'s own Show transcript button', () => {
    const { feature, doc, opened } = contextMenuActionsFixture();
    feature._onContext(contextEvent(playerTarget()));
    const row = doc.body.children[0].children[2];
    assert.equal(row.textContent, 'Open transcript');
    row.handlers.get('click')();
    assert.deepEqual(opened, ['Show transcript']);
});

test('astraContextMenu copies a timestamp link at the position the video is at', () => {
    const { feature, doc, copied, video } = contextMenuActionsFixture();

    feature._onContext(contextEvent(playerTarget()));
    const menu = doc.body.children[0];

    menu.children[0].handlers.get('click')();
    assert.deepEqual(copied, ['https://youtu.be/abcdefghijk']);
    assert.equal(doc.body.children.length, 0, 'acting on an item closes the menu');

    feature._onContext(contextEvent(playerTarget()));
    video.currentTime = 125.9;
    doc.body.children[0].children[1].handlers.get('click')();
    assert.equal(copied.at(-1), 'https://youtu.be/abcdefghijk?t=125',
        'the timestamp is whole seconds, not a fraction YouTube will not parse');
});

test('astraContextMenu offers the card actions on a feed card', () => {
    const { feature, doc, copied, blocked } = contextMenuActionsFixture();

    feature._onContext(contextEvent(cardTarget()));
    const menu = doc.body.children[0];
    assert.deepEqual(Array.from(menu.children, (item) => item.textContent),
        ['Hide this channel', 'Copy card URL']);

    menu.children[0].handlers.get('click')();
    assert.deepEqual(blocked, ['UCchannel']);

    feature._onContext(contextEvent(cardTarget()));
    doc.body.children[0].children[1].handlers.get('click')();
    assert.deepEqual(copied, ['https://www.youtube.com/watch?v=zzzzzzzzzzz']);
});

test('astraContextMenu pulls a menu opened near the edge back on screen', () => {
    const { feature, doc } = contextMenuActionsFixture();

    feature._onContext(contextEvent(playerTarget(), 100, 120));
    assert.equal(doc.body.children[0].style.left, '100px');
    assert.equal(doc.body.children[0].style.top, '120px');

    // The fixture reports a 200x160 menu, so a click at the far corner would
    // otherwise put most of it past the viewport.
    doc.elementRect = { width: 200, height: 160, right: 1180, bottom: 940 };
    feature._onContext(contextEvent(playerTarget(), 980, 780));
    assert.equal(doc.body.children.length, 1, 'the previous menu is replaced, not stacked');
    assert.equal(doc.body.children[0].style.left, '792px');
    assert.equal(doc.body.children[0].style.top, '632px');
});

// ── transcriptAiHandoff ────────────────────────────────────────────────
function aiHandoffFixture({ target = 'notebooklm', segments = [{ text: 'a cue' }] } = {}) {
    const controls = fakeNode({ tag: 'div', attributes: { class: 'ytp-right-controls' } });
    const channel = fakeNode({ tag: 'a', text: 'A Channel' });
    const doc = renderDocument((selector) => {
        if (selector.includes('.ytp-right-controls')) return controls;
        if (selector.includes('ytd-channel-name')) return channel;
        return [];
    });
    doc.title = 'The video title - YouTube';
    doc.getElementById = (id) => collectMatching(controls, `#${id}`)[0] || null;
    const copied = [];
    const opened = [];
    const toasts = [];
    const feature = loadFeature('transcriptAiHandoff', {
        document: doc,
        isWatchPagePath: () => true,
        getVideoId: () => 'abcdefghijk',
        appState: { settings: { transcriptAiTarget: target } },
        navigator: { clipboard: { writeText: async (value) => { copied.push(value); } } },
        openExternalUrl: async (url) => { opened.push(url); },
        showToast: (message) => toasts.push(message),
        DebugManager: { log() {} },
        TranscriptService: {
            fetchTranscript: async () => (segments.length
                ? { status: 'ready', segments, title: 'The video title' }
                : { status: 'empty', segments: [] }),
            formatTranscript: (cues) => cues.map((cue) => cue.text).join('\n')
        }
    });
    return { feature, controls, copied, opened, toasts };
}

test('transcriptAiHandoff builds one labelled player button carrying its glyph', () => {
    const { feature, controls } = aiHandoffFixture();

    feature._injectButton();
    feature._injectButton();

    assert.equal(controls.children.length, 1, 'one button per player');
    const button = controls.children[0];
    assert.equal(button.id, 'ytkit-ai-handoff');
    assert.equal(button.getAttribute('aria-label'), 'Send transcript to AI tool');
    assert.equal(button.children[0].tagName, 'SVG');
    assert.equal(button.children[0].getAttribute('aria-hidden'), 'true',
        'a decorative glyph must not be announced');
});

test('transcriptAiHandoff copies a prompt that names the video and opens the chosen tool', async () => {
    const { feature, copied, opened, toasts } = aiHandoffFixture({ target: 'claude' });

    await feature._handoff();

    assert.equal(copied.length, 1);
    assert.match(copied[0], /Title: The video title/);
    assert.match(copied[0], /Channel: A Channel/);
    assert.match(copied[0], /a cue$/, 'the transcript itself has to be in the prompt');
    assert.deepEqual(opened, ['https://claude.ai/new']);
    assert.ok(toasts.some((message) => /Prompt copied/.test(message)));
});

test('transcriptAiHandoff pre-fills the query for the one tool that accepts it', async () => {
    const long = Array.from({ length: 4000 }, (_value, index) => ({ text: `cue number ${index}` }));
    const { feature, opened, copied } = aiHandoffFixture({ target: 'chatgpt', segments: long });

    await feature._handoff();

    assert.equal(opened.length, 1);
    assert.ok(opened[0].startsWith('https://chatgpt.com/?q='));
    assert.ok(opened[0].length < 24_000, 'the URL is truncated so the browser will accept it');
    assert.ok(copied[0].length > 40_000, 'the untruncated prompt is far past any URL limit');
    assert.ok(copied[0].length > 6000, 'the full prompt still reaches the clipboard');
});

test('transcriptAiHandoff says so rather than opening a tool with nothing to paste', async () => {
    const { feature, opened, copied, toasts } = aiHandoffFixture({ segments: [] });

    await feature._handoff();

    assert.deepEqual(opened, [], 'a video with no transcript must not open the AI tool');
    assert.deepEqual(copied, []);
    assert.ok(toasts.some((message) => /No transcript available/.test(message)));
});

// ── videoScreenshot ────────────────────────────────────────────────────
function screenshotFixture(video) {
    const controls = fakeNode({ tag: 'div', attributes: { class: 'ytp-right-controls' } });
    controls.querySelector = (selector) => collectMatching(controls, selector)[0] || null;
    const doc = renderDocument((selector) => (selector.includes('.ytp-right-controls') ? controls : []));
    const toasts = [];
    const feature = loadFeature('videoScreenshot', {
        document: doc,
        isWatchPagePath: () => true,
        getMainVideoElement: () => video,
        showToast: (message) => toasts.push(message),
        DebugManager: { log() {} },
        ICONS: new Proxy({}, { get: () => () => doc.createElement('svg') }),
        createSVG: () => doc.createElement('svg')
    });
    return { feature, controls, toasts, doc };
}

test('videoScreenshot builds one announced player button in its idle state', () => {
    const { feature, controls } = screenshotFixture({ videoWidth: 1280, videoHeight: 720 });

    feature._inject();
    feature._inject();

    assert.equal(controls.children.length, 1, 'one button per player');
    const button = controls.children[0];
    assert.ok(button.classList.contains('ytkit-screenshot-btn'));
    assert.equal(button.getAttribute('aria-live'), 'polite');
    assert.equal(button.getAttribute('aria-label'), 'Capture screenshot');
    assert.equal(collect(button, 'ytkit-screenshot-btn__label')[0].textContent, 'Shot');
    assert.equal(collect(button, 'ytkit-screenshot-btn__icon')[0].children.length, 1);
    assert.equal(collect(button, 'ytkit-screenshot-btn__icon')[0].getAttribute('aria-hidden'), 'true');
});

test('videoScreenshot adopts a button the player already carries instead of stacking one', () => {
    const { feature, controls } = screenshotFixture({ videoWidth: 1280, videoHeight: 720 });

    feature._inject();
    const first = feature._btn;
    feature._btn = null;
    feature._inject();

    assert.equal(controls.children.length, 1);
    assert.equal(feature._btn, first, 'the reference rebinds to the button already there');
});

test('videoScreenshot swaps its state and glyph in place', () => {
    const { feature } = screenshotFixture({ videoWidth: 1280, videoHeight: 720 });

    feature._inject();
    const button = feature._btn;
    const iconWrap = collect(button, 'ytkit-screenshot-btn__icon')[0];

    feature._setState('capturing');
    assert.equal(collect(button, 'ytkit-screenshot-btn__label')[0].textContent, 'Saving…');
    assert.equal(iconWrap.children.length, 1, 'the glyph is replaced, not appended');

    feature._setState('saved');
    assert.equal(collect(button, 'ytkit-screenshot-btn__label')[0].textContent, 'Saved');
    assert.equal(button.getAttribute('aria-label'), 'Screenshot saved');
    assert.ok(button.classList.contains('ytkit-player-btn--active'));

    feature._setState('idle');
    assert.equal(collect(button, 'ytkit-screenshot-btn__label')[0].textContent, 'Shot');
    assert.equal(button.classList.contains('ytkit-player-btn--active'), false,
        'the state class has to clear, or the button stays lit after the flash');
    assert.equal(iconWrap.children.length, 1);
});

test('videoScreenshot refuses a frame that has not decoded yet', async () => {
    const { feature } = screenshotFixture({ videoWidth: 0, videoHeight: 0 });

    feature._inject();
    await assert.rejects(() => feature._capture(), /still loading/,
        'capturing a zero-sized frame would write a blank PNG');
});

// YouTube keeps one empty paid-promotion box in every player and leaves the last
// video's text in it after an in-page move, so the pill called every video paid.
function monetizationFixture(page, t = (_key, fallback) => fallback) {
    const doc = renderDocument();
    const titleHost = doc.createElement('div');
    const attributes = new Map();
    const timers = [];
    const node = (shown) => ({ getClientRects: () => (shown ? [{}] : []) });
    doc.documentElement = {
        getAttribute: (name) => attributes.get(name) ?? null,
        setAttribute: (name, value) => {
            attributes.set(name, value);
            // The page's world answers the ask about the video it is on.
            if (name === 'data-ytkit-paid-promotion-want' && page.reply !== undefined) {
                attributes.set('data-ytkit-paid-promotion', JSON.stringify(page.reply));
            }
        },
        removeAttribute: (name) => attributes.delete(name)
    };
    doc.querySelector = () => titleHost;
    doc.querySelectorAll = (selector) => {
        if (selector.includes('.ytp-paid-content-overlay-link')) return [node(page.label)];
        if (selector.includes('ytd-merch-shelf-renderer')) return [node(page.shop)];
        if (selector.includes('ytd-ad-slot-renderer')) {
            assert.match(selector, /^ytd-watch-flexy /, 'an ad in the feed behind the page says nothing about this video');
            return [node(page.ads)];
        }
        if (selector.includes('.ytkit-sb-segment')) return Array.from({ length: page.segments || 0 }, () => node(true));
        return [];
    };
    const feature = loadFeature('monetizationIndicator', {
        document: doc,
        t,
        tCount: (count, key, one, other) => t(`${key}${Math.abs(count) === 1 ? 'One' : 'Other'}`, Math.abs(count) === 1 ? one : other),
        getVideoId: () => page.id,
        setTimeout: (run) => timers.push(run),
        clearTimeout: () => { timers.length = 0; }
    });
    const settle = () => { while (timers.length) timers.shift()(); };
    const pills = () => titleHost.children.map((pill) => [pill.dataset.tone, pill.textContent]);
    return { feature, pills, settle, attributes };
}

test('monetizationIndicator goes by the player\'s own data, not the box every player has', () => {
    const page = { id: 'plainVideo0', label: false, reply: { id: 'plainVideo0', paid: false } };
    const { feature, pills, settle } = monetizationFixture(page);
    feature.init();
    settle();
    assert.deepEqual(pills(), [['clean', 'No paid overlays detected']]);

    // The label from the last video is still on screen for a moment.
    page.label = true;
    feature._navRule();
    settle();
    assert.deepEqual(pills(), [['clean', 'No paid overlays detected']]);

    Object.assign(page, { id: 'paidVideo00', label: false, reply: { id: 'paidVideo00', paid: true } });
    feature._navRule();
    assert.deepEqual(pills(), [], 'the last video\'s verdict leaves with it');
    settle();
    assert.deepEqual(pills(), [['paid', 'Paid promotion declared']]);
});

test('monetizationIndicator still reads the label when the player has not answered', () => {
    const page = { id: 'paidVideo00', label: true };
    const { feature, pills, settle, attributes } = monetizationFixture(page);
    feature.init();
    settle();
    assert.deepEqual(pills(), [['paid', 'Paid promotion declared']]);
    feature.destroy();
    assert.equal(attributes.size, 0, 'nothing is left on the page');
});

test('monetizationIndicator corrects the pill when SponsorBlock answers late, and counts segments', () => {
    const page = { id: 'plainVideo0', reply: { id: 'plainVideo0', paid: false }, ads: true };
    const { feature, pills } = monetizationFixture(page, catalogueT('de'));
    feature._render();
    assert.deepEqual(pills(), [['sponsored', 'Werbung auf dieser Seite']]);
    page.segments = 3;
    feature._render();
    assert.deepEqual(pills(), [['sponsored', '3 SponsorBlock-Segmente']]);
    page.segments = 1;
    feature._render();
    assert.deepEqual(pills(), [['sponsored', '1 SponsorBlock-Segment']]);
    page.shop = true;
    feature._render();
    assert.deepEqual(pills(), [['sponsored', 'Sponsor- oder Shop-Karte auf dieser Seite']]);
});

test('player and picker labels come from the catalogue', () => {
    const t = catalogueT('de');
    const languageName = (_code, fallback) => fallback;
    const options = (id) => Object.values(loadFeature(id, { t, languageName }).options);
    assert.deepEqual(options('hideWatchedVideos'), ['Abdunkeln (50 % Deckkraft)', 'Ganz ausblenden']);
    assert.deepEqual(options('codecSelector').slice(2), ['H.264 (AVC) erzwingen', 'VP9 erzwingen', 'AV1 erzwingen']);
    assert.deepEqual(options('initialPlayerStateForeground'), ['Übernehmen (YouTube-Standard)', 'Immer abspielen', 'Immer pausieren']);
    assert.deepEqual(options('downloadScreenshotFormat'), ['PNG (verlustfrei)', 'JPEG (90 % Qualität)', 'WebP (90 % Qualität)']);
    const range = loadFeature('photosensitiveDimPercent', { t });
    assert.equal(range.formatValue(40), '40 % abgedunkelt');
});
