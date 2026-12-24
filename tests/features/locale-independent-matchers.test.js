'use strict';

// The five features that used to identify YouTube's own UI by matching
// English words. Each one is driven here against a NON-English fixture, so
// deleting the structural branch and leaving only the text test fails the
// test rather than silently making the feature inert on 10 of 11 locales.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFeature, loadDeclarations, fakeNode, fakeDocument } = require('../helpers/monolith');
const { FakeElement, feedDocument, slot, recycle } = require('../helpers/feed-dom');

// The real shared parser — the structural view-count gate delegates to it.
require('../../extension/core/text-metrics.js');
const YTKitCore = globalThis.YTKitCore;

// Wait for the click chain to finish rather than a fixed 20 ms: it runs
// through setImmediate hops, and on a loaded machine 20 ms of wall clock can
// pass before it reaches the end. The toast is its last step.
const settled = async (done, ms = 5000) => {
    const deadline = Date.now() + ms;
    while (!done() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
};
const visibleDropdown = (node) => {
    node.getBoundingClientRect = () => ({ width: 180, height: 120 });
    return node;
};

// ── notInterestedButton ────────────────────────────────────────────────
// YouTube's shared popup: one tp-yt-iron-dropdown that a card's menu button
// fills and opens, and that an outside click closes. `rows` builds what the
// card's menu holds; it runs when the button is clicked, the way the menu
// contents only exist once the menu opens.
function cardMenuPage({ lockupCard = false } = {}) {
    const page = feedDocument();
    const dropdown = page.body.appendChild(new FakeElement('ytd-popup-container'))
        .appendChild(new FakeElement('tp-yt-iron-dropdown'));
    let open = false;
    dropdown.getBoundingClientRect = () => (open ? { width: 230, height: 336 } : { width: 0, height: 0 });
    const card = page.grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    const state = { opened: 0, openedVideo: 0, rows: () => [] };
    // An old card's yt-icon-button host opens the menu too, but on a search
    // result YouTube then also opens the video (seen 2026-12-18); a click on
    // its inner button only opens the menu.
    let button;
    if (lockupCard) {
        button = card.appendChild(new FakeElement('yt-lockup-view-model'))
            .appendChild(new FakeElement('div', { class: 'ytLockupMetadataViewModelMenuButton' }))
            .appendChild(new FakeElement('button-view-model'))
            .appendChild(new FakeElement('button'));
    } else {
        const host = card.appendChild(new FakeElement('ytd-menu-renderer'))
            .appendChild(new FakeElement('yt-icon-button', { id: 'button', class: 'dropdown-trigger' }));
        host.addEventListener('click', () => { state.openedVideo += 1; });
        button = host.appendChild(new FakeElement('button', { id: 'button' }));
    }
    const show = (rows) => {
        dropdown.children.slice().forEach(child => child.remove());
        rows.forEach(row => dropdown.appendChild(row));
        open = true;
    };
    button.addEventListener('click', () => {
        state.opened += 1;
        show(state.rows());
    });
    page.body.addEventListener('click', () => { open = false; });
    state.isOpen = () => open;
    state.show = show;
    return { ...page, dropdown, card, button, state };
}

/** A row of the current lockup sheet: an icon path, its label and the button YouTube listens on. */
function sheetRow(label, iconPath = '') {
    const row = new FakeElement('yt-list-item-view-model', { class: 'ytListItemViewModelHost' });
    row.textContent = label;
    const icon = row.appendChild(new FakeElement('span', { class: 'ytIconWrapperHost' }));
    if (iconPath) icon.appendChild(new FakeElement('svg')).appendChild(new FakeElement('path', { d: iconPath }));
    const button = row.appendChild(new FakeElement('button', { role: 'menuitem' }));
    button.clicked = 0;
    button.addEventListener('click', () => { button.clicked += 1; });
    return { row, button };
}

/** A row of the older Polymer menu, which a content script can only tell apart by text or data. */
function polymerRow(label, data) {
    const row = new FakeElement('ytd-menu-service-item-renderer');
    row.textContent = label;
    row.data = data;
    row.clicked = 0;
    row.addEventListener('click', () => { row.clicked += 1; });
    return row;
}

// Icon paths as YouTube drew them in the 2026-12-18 capture.
const ICON = Object.freeze({
    notInterested: 'M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 2a9 9 0 018.246 12.605L4.755 6.661A8.99 8.99 0 0112 3ZM3.754 8.393l15.491 8.944A9 9 0 013.754 8.393Z',
    dontRecommend: 'M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 2a9 9 0 110 18.001A9 9 0 0112 3Zm4 8H8a1 1 0 000 2h8a1 1 0 000-2Z',
    watchLater: 'M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 2a9 9 0 110 18.001A9 9 0 0112 3Zm0 3a1 1 0 00-1 1v5.565l.485.292 3.33 2a1 1 0 001.03-1.714L13 11.435V7a1 1 0 00-1-1Z',
    share: 'M10 3.158V7.51c-5.428.223-8.27 3.75-8.875 11.199'
});

const quickTimers = { setTimeout: (fn) => setImmediate(fn) };

test('notInterestedButton sends native feedback on a Japanese menu', async () => {
    // The item YouTube renders as "興味なし" carries iconType NOT_INTERESTED.
    const h = cardMenuPage();
    const target = polymerRow('興味なし', { icon: { iconType: 'NOT_INTERESTED' } });
    const other = polymerRow('チャンネルをおすすめに表示しない', { icon: { iconType: 'REMOVE' } });
    h.state.rows = () => [target, other];
    const feature = loadFeature('notInterestedButton', { document: h.document, ...quickTimers });

    assert.equal(await feature._applyNativeFeedback(h.card), true);
    assert.equal(h.state.opened, 1, 'the card menu must be opened');
    assert.equal(h.state.openedVideo, 0, 'the click must land on the inner button, or the video opens too');
    assert.equal(target.clicked, 1, 'the NOT_INTERESTED item must be clicked');
    assert.equal(other.clicked, 0, 'the "don\'t recommend channel" item must not be clicked');
});

test('notInterestedButton finds Not interested on a lockup card in Japanese by its icon', async () => {
    const h = cardMenuPage({ lockupCard: true });
    const share = sheetRow('共有', ICON.share);
    const dontRecommend = sheetRow('チャンネルをおすすめに表示しない', ICON.dontRecommend);
    const notInterested = sheetRow('興味なし', ICON.notInterested);
    h.state.rows = () => [share.row, dontRecommend.row, notInterested.row];
    const feature = loadFeature('notInterestedButton', { document: h.document, ...quickTimers });

    assert.equal(await feature._applyNativeFeedback(h.card), true);
    assert.equal(h.state.opened, 1, 'the lockup menu button must be the one opened');
    assert.equal(notInterested.button.clicked, 1, 'the row is clicked on the button YouTube listens on');
    assert.equal(dontRecommend.button.clicked + share.button.clicked, 0);
});

test('notInterestedButton waits for an icon YouTube loads after the menu opens', async () => {
    const h = cardMenuPage({ lockupCard: true });
    // The rarer icons arrive on demand: the first menu of a page shows them blank.
    const notInterested = sheetRow('Kein Interesse');
    h.state.rows = () => [notInterested.row];
    let checks = 0;
    const feature = loadFeature('notInterestedButton', {
        document: h.document,
        setTimeout: (fn) => setImmediate(() => {
            checks += 1;
            if (checks === 4) {
                notInterested.row.children[0].appendChild(new FakeElement('svg'))
                    .appendChild(new FakeElement('path', { d: ICON.notInterested }));
            }
            fn();
        })
    });

    assert.equal(await feature._applyNativeFeedback(h.card), true);
    assert.equal(notInterested.button.clicked, 1);
});

test('notInterestedButton closes the menu it opened when no item matches', async () => {
    const h = cardMenuPage({ lockupCard: true });
    h.state.rows = () => [sheetRow('Partager', ICON.share).row];
    const feature = loadFeature('notInterestedButton', { document: h.document, ...quickTimers });

    assert.equal(await feature._applyNativeFeedback(h.card), false);
    assert.equal(h.state.opened, 1);
    assert.equal(h.state.isOpen(), false, 'a dangling dropdown must be dismissed');
});

test('notInterestedButton never reads a menu still open for another card', async () => {
    const h = cardMenuPage({ lockupCard: true });
    // Another card's menu is open and holds a Not interested row; this
    // card's menu has none (a channel grid's menu, say).
    const stale = sheetRow('Not interested', ICON.notInterested);
    h.state.show([stale.row]);
    h.state.rows = () => [sheetRow('Share', ICON.share).row];
    const feature = loadFeature('notInterestedButton', { document: h.document, ...quickTimers });

    assert.equal(await feature._applyNativeFeedback(h.card), false);
    assert.equal(h.state.opened, 1);
    assert.equal(stale.button.clicked, 0, 'the other card\'s row must never be clicked');
});

/** Click a card's X the way a user does, and collect the toasts it shows. */
function niClickHarness(rows) {
    const h = cardMenuPage({ lockupCard: true });
    h.card.querySelector('yt-lockup-view-model')
        .appendChild(new FakeElement('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost' }));
    h.state.rows = rows;
    const toasts = [];
    const feature = loadFeature('notInterestedButton', {
        document: h.document,
        ...quickTimers,
        t: (_key, fallback) => fallback,
        showToast: (message) => { toasts.push(message); }
    });
    feature._process();
    const button = h.card.querySelector('.ytkit-not-interested-btn');
    assert.ok(button, 'the lockup card gets an X');
    button.onclick({ preventDefault() {}, stopPropagation() {} });
    return { h, toasts };
}

test('notInterestedButton hides the card once YouTube has the feedback', async () => {
    const notInterested = sheetRow('Not interested', ICON.notInterested);
    const { h, toasts } = niClickHarness(() => [sheetRow('Share', ICON.share).row, notInterested.row]);
    await settled(() => toasts.length > 0);
    assert.equal(notInterested.button.clicked, 1);
    assert.equal(h.card.style.display, 'none');
    assert.deepEqual(toasts, ['Dismissed']);
});

test('notInterestedButton brings the card back when its menu has no Not interested', async () => {
    // A search result's menu: Add to queue, Save to Watch later, Share, Report.
    const { h, toasts } = niClickHarness(() => [sheetRow('Share', ICON.share).row, sheetRow('Save to Watch later', ICON.watchLater).row]);
    await settled(() => toasts.length > 0);
    assert.equal(h.card.style.display, undefined, 'a card YouTube never heard about must not stay hidden');
    assert.equal(h.card.style.opacity, undefined);
    assert.equal(h.card.dataset.ytkitNiHidden, undefined);
    assert.equal(h.state.isOpen(), false, 'the menu it opened is closed again');
    assert.equal(toasts.length, 1);
    assert.notEqual(toasts[0], 'Dismissed', 'the user is told it did not go through');
});

test('notInterestedButton leaves Shorts shelf cards and channel pages alone', () => {
    const page = feedDocument();
    const shelfItem = page.grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    shelfItem.appendChild(new FakeElement('ytm-shorts-lockup-view-model-v2'))
        .appendChild(new FakeElement('ytm-shorts-lockup-view-model'))
        .appendChild(new FakeElement('a', { class: 'shortsLockupViewModelHostEndpoint', href: '/shorts/AAAAAAAAAAA' }))
        .appendChild(new FakeElement('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost ytThumbnailViewModelAspectRatio2By3' }));
    require('../../extension/core/page.js');
    const { PageTypes } = globalThis.YTKitCore;
    const feature = loadFeature('notInterestedButton', { document: page.document, PageTypes });
    feature._process();
    assert.equal(shelfItem.querySelector('.ytkit-not-interested-btn'), null, 'a Short has its own menu with no lockup button');
    // A channel grid's menu never offers Not interested.
    assert.ok(feature.pages.includes(PageTypes.HOME));
    assert.ok(!feature.pages.includes(PageTypes.CHANNEL));
});

test('notInterestedButton gives a reused grid slot back its next video', () => {
    const page = feedDocument();
    const card = page.grid.appendChild(slot('dismissed01'));
    const feature = loadFeature('notInterestedButton', {
        document: page.document,
        getVideoId: (href) => new URL(href).searchParams.get('v'),
        setTimeout: (fn) => { fn(); return 0; }
    });
    feature._applyNativeFeedback = () => Promise.resolve(true);
    card.children[0].children[0].children[0]
        .appendChild(new FakeElement('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost' }));

    feature._process();
    const button = card.querySelector('.ytkit-not-interested-btn');
    assert.ok(button, 'a lockup card gets the button on its yt-thumbnail-view-model');
    assert.equal(button.parentElement.tag, 'yt-thumbnail-view-model');
    button.onclick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(card.style.display, 'none', 'the dismissed card is hidden');

    // YouTube's own "removed" notice has no video in it: still hidden.
    card.children.slice().forEach(child => child.remove());
    card.appendChild(new FakeElement('div', { class: 'removed-notice' }));
    feature._process();
    assert.equal(card.style.display, 'none');

    // A re-sort deals another video into the same slot.
    recycle(card, 'nextvideo02');
    feature._process();
    assert.equal(card.style.display, undefined, 'the video now in the slot must show');
    assert.equal(card.style.opacity, undefined);
    assert.equal(card.dataset.ytkitNiHidden, undefined);
});

// ── sortCommentsNewest ─────────────────────────────────────────────────
test('sortCommentsNewest reads the active sort from renderer data, not English text', () => {
    const subMenu = (selectedIndex) => fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: {
            subMenuItems: [
                { title: 'Kommentar-Highlights', selected: selectedIndex === 0 },
                { title: 'Neueste zuerst', selected: selectedIndex === 1 }
            ]
        }
    });

    const already = loadFeature('sortCommentsNewest', {
        document: fakeDocument(sel => (sel.includes('sub-menu-renderer') ? subMenu(1) : []))
    });
    assert.equal(already._isAlreadyNewest(fakeNode({ text: 'Neueste zuerst' })), true,
        'a German UI already on "Neueste zuerst" must not re-open the sort menu');

    const notYet = loadFeature('sortCommentsNewest', {
        document: fakeDocument(sel => (sel.includes('sub-menu-renderer') ? subMenu(0) : []))
    });
    assert.equal(notYet._isAlreadyNewest(fakeNode({ text: 'Top-Kommentare' })), false);
});

test('sortCommentsNewest picks the newest option positionally on a non-English UI', () => {
    const top = fakeNode({ tag: 'tp-yt-paper-item', text: 'Top-Kommentare' });
    const newest = fakeNode({ tag: 'tp-yt-paper-item', text: 'Neueste zuerst' });
    const dropdown = visibleDropdown(fakeNode({ tag: 'tp-yt-iron-dropdown' }));
    dropdown.querySelectorAll = () => [top, newest];
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: {
            subMenuItems: [
                { title: 'Top-Kommentare', selected: true },
                { title: 'Neueste zuerst', selected: false }
            ]
        }
    });

    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.includes('tp-yt-iron-dropdown')) return dropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    assert.equal(feature._pickNewestOption(), newest,
        'the second option is "newest first" regardless of the UI language');
});

test('sortCommentsNewest refuses to click an unrelated dropdown', () => {
    // Three items means the open dropdown is not the two-item sort menu.
    const items = ['Teilen', 'Melden', 'Transkript'].map(text =>
        fakeNode({ tag: 'tp-yt-paper-item', text }));
    const dropdown = fakeNode({ tag: 'tp-yt-iron-dropdown' });
    dropdown.querySelectorAll = () => items;
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: { subMenuItems: [{ selected: true }, { selected: false }] }
    });

    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.includes('tp-yt-iron-dropdown')) return dropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    assert.equal(feature._pickNewestOption(), null,
        'a dropdown that is not the sort menu must never be clicked positionally');
});

test('sortCommentsNewest keeps the earliest pending run during mutation bursts', () => {
    let now = 1000;
    const scheduled = [];
    const cleared = [];
    const feature = loadFeature('sortCommentsNewest', {
        Date: { now: () => now },
        setTimeout(callback, delay) {
            scheduled.push({ callback, delay });
            return scheduled.length;
        },
        clearTimeout(id) { cleared.push(id); }
    });

    feature._scheduleSort(2000);
    now += 100;
    feature._scheduleSort(2000);
    assert.equal(scheduled.length, 1, 'repeated mutations must not postpone an existing run');
    assert.deepEqual(cleared, []);

    now += 100;
    feature._scheduleSort(500);
    assert.equal(scheduled.length, 2, 'an earlier requested run may replace the pending timer');
    assert.deepEqual(cleared, [1]);
});

// The userscript used to carry its own copy of this feature, driven through
// these same tests. It now runs this same ytkit.js, so they cover both
// vehicles.
test("sortCommentsNewest recognizes YouTube's Latest / Popular / Oldest menu", () => {
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: {
            subMenuItems: [
                { title: 'Neueste', selected: true },
                { title: 'Beliebteste', selected: false },
                { title: 'Älteste', selected: false }
            ]
        }
    });
    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument(selector => (selector.includes('sub-menu-renderer') ? subMenu : []))
    });

    assert.equal(feature._isAlreadyNewest(fakeNode({ text: 'Neueste' })), true,
        'the first item in the three-option sorter is the newest view');
});

test('sortCommentsNewest selects Latest from the verified three-item menu', () => {
    const labels = ['Neueste', 'Beliebteste', 'Älteste'];
    const options = labels.map(text => fakeNode({ tag: 'tp-yt-paper-item', text }));
    const dropdown = visibleDropdown(fakeNode({ tag: 'tp-yt-iron-dropdown' }));
    dropdown.querySelectorAll = () => options;
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: { subMenuItems: labels.map((title, index) => ({ title, selected: index === 1 })) }
    });
    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.includes('tp-yt-iron-dropdown')) return dropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    assert.equal(feature._pickNewestOption(), options[0],
        'the first item is Latest in YouTube\'s current sorter');
});

test('sortCommentsNewest rejects an unrelated dropdown with the same item count', () => {
    const labels = ['Neueste', 'Beliebteste', 'Älteste'];
    const unrelated = ['Teilen', 'Melden', 'Transkript']
        .map(text => fakeNode({ tag: 'tp-yt-paper-item', text }));
    const dropdown = visibleDropdown(fakeNode({ tag: 'tp-yt-iron-dropdown' }));
    dropdown.querySelectorAll = () => unrelated;
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: { subMenuItems: labels.map((title, index) => ({ title, selected: index === 1 })) }
    });
    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.includes('tp-yt-iron-dropdown')) return dropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    assert.equal(feature._pickNewestOption(), null,
        'matching the item count alone must never authorize a dropdown click');
});

test('sortCommentsNewest leaves a user-opened dropdown alone', () => {
    const sortButton = fakeNode({ tag: 'button', text: 'Top-Kommentare' });
    const openDropdown = visibleDropdown(fakeNode({ tag: 'tp-yt-iron-dropdown' }));
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: {
            subMenuItems: [
                { title: 'Top-Kommentare', selected: true },
                { title: 'Neueste zuerst', selected: false }
            ]
        }
    });
    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.startsWith('#comments #sort-menu')) return sortButton;
            if (selector.includes('tp-yt-iron-dropdown')) return openDropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    feature._sort();
    assert.equal(sortButton.clicked, 0,
        'automation must not toggle YouTube\'s marker-free visible popup');
});

test('sortCommentsNewest counts each nested menu option once', () => {
    const links = ['Top', 'Newest'].map(text => fakeNode({ tag: 'a', text }));
    const nestedItems = ['Top', 'Newest'].map(text => fakeNode({ tag: 'tp-yt-paper-item', text }));
    const dropdown = visibleDropdown(fakeNode({ tag: 'tp-yt-iron-dropdown' }));
    dropdown.querySelectorAll = selector => (
        selector === 'tp-yt-paper-listbox a' ? links : nestedItems
    );
    const feature = loadFeature('sortCommentsNewest', { document: fakeDocument(() => []) });

    assert.deepEqual(Array.from(feature._openDropdownOptions(dropdown)), links,
        'anchor endpoints must win over their nested paper-item children');
});

test('sortCommentsNewest selects in one task without a delayed popup', () => {
    const sortButton = fakeNode({ tag: 'tp-yt-paper-button', text: 'Sort by' });
    const options = ['Top', 'Newest'].map(text => fakeNode({ tag: 'a', text }));
    const dropdown = fakeNode({
        tag: 'tp-yt-iron-dropdown',
        attributes: { 'aria-hidden': 'true' }
    });
    dropdown.querySelectorAll = selector => (
        selector === 'tp-yt-paper-listbox a' ? options : []
    );
    const subMenu = fakeNode({
        tag: 'yt-sort-filter-sub-menu-renderer',
        data: {
            subMenuItems: [
                { title: 'Top', selected: true },
                { title: 'Newest', selected: false }
            ]
        }
    });
    const feature = loadFeature('sortCommentsNewest', {
        document: fakeDocument((selector) => {
            if (selector.startsWith('#comments #sort-menu tp-yt-paper-button')) return sortButton;
            if (selector.includes('tp-yt-iron-dropdown')) return dropdown;
            if (selector.includes('sub-menu-renderer')) return subMenu;
            return [];
        })
    });

    feature._sort();
    assert.equal(sortButton.clicked, 1, 'the verified native sorter must open exactly once');
    assert.equal(options[1].clicked, 1, 'the verified Newest endpoint must be activated directly');
});

// ── autoLikeSubscribed ─────────────────────────────────────────────────
test('autoLikeSubscribed reads subscription state structurally', () => {
    const subscribedRenderer = fakeNode({
        tag: 'ytd-subscribe-button-renderer',
        text: '登録済み',
        data: { subscribed: true }
    });
    const subscribed = loadFeature('autoLikeSubscribed', {
        document: fakeDocument(sel => (sel.includes('subscribe-button') ? subscribedRenderer : []))
    });
    assert.equal(subscribed._isSubscribed(), true,
        'renderer data must be trusted on a Japanese UI where "subscribed" never appears');

    const pressedButton = fakeNode({ tag: 'button', attributes: { 'aria-pressed': 'true' } });
    const viaAria = loadFeature('autoLikeSubscribed', {
        document: fakeDocument((selector) => {
            if (selector.includes('ytd-subscribe-button-renderer button')) return pressedButton;
            return [];
        })
    });
    assert.equal(viaAria._isSubscribed(), true, 'aria-pressed is the modern button-view-model signal');

    const notSubscribed = fakeNode({
        tag: 'ytd-subscribe-button-renderer',
        text: 'チャンネル登録',
        data: { subscribed: false }
    });
    const off = loadFeature('autoLikeSubscribed', {
        document: fakeDocument(sel => (sel.includes('subscribe-button') ? notSubscribed : []))
    });
    assert.equal(off._isSubscribed(), false, 'an unsubscribed channel must stay unsubscribed');
});

// ── watchLaterQuickAdd ─────────────────────────────────────────────────
test('the card menu finds the Watch Later item by its playlist endpoint', () => {
    const h = cardMenuPage();
    const share = polymerRow('Partager', { serviceEndpoint: {} });
    const watchLater = polymerRow('Enregistrer dans À regarder plus tard', {
        serviceEndpoint: { playlistEditEndpoint: { playlistId: 'WL' } }
    });
    const queue = polymerRow('Ajouter à la file d’attente', {
        serviceEndpoint: { playlistEditEndpoint: { playlistId: 'PL123' } }
    });
    h.state.show([share, watchLater, queue]);
    const { CardMenus } = loadDeclarations(['CardMenus'], { document: h.document, setTimeout, clearTimeout });

    assert.equal(CardMenus.findItem('watchLater'), watchLater,
        'the WL playlist endpoint identifies the item in any language');
});

test('the card menu finds Watch Later on a French lockup sheet by its clock icon', () => {
    const h = cardMenuPage({ lockupCard: true });
    const queue = sheetRow('Ajouter à la file d’attente');
    const watchLater = sheetRow('Enregistrer dans « À regarder plus tard »', ICON.watchLater);
    h.state.show([queue.row, watchLater.row]);
    const { CardMenus } = loadDeclarations(['CardMenus'], { document: h.document, setTimeout, clearTimeout });

    assert.equal(CardMenus.findItem('watchLater'), watchLater.button);
});

test('the card menu still matches Watch Later by English text when no endpoint is exposed', () => {
    const h = cardMenuPage();
    const queue = polymerRow('Add to queue');
    const watchLater = polymerRow('Save to Watch later');
    h.state.show([queue, watchLater]);
    const { CardMenus } = loadDeclarations(['CardMenus'], { document: h.document, setTimeout, clearTimeout });
    assert.equal(CardMenus.findItem('watchLater'), watchLater);

    h.state.show([queue]);
    assert.equal(CardMenus.findItem('watchLater'), null);
});

test('the card menu finds no Watch Later item in a menu that is closed', () => {
    const h = cardMenuPage();
    h.state.show([polymerRow('Save to Watch later')]);
    h.body.click();
    const { CardMenus } = loadDeclarations(['CardMenus'], { document: h.document, setTimeout, clearTimeout });
    assert.equal(CardMenus.findItem('watchLater'), null, 'rows of a hidden menu belong to no card');
});

test('watchLaterQuickAdd puts its button on lockup cards, the watch sidebar included', () => {
    const page = feedDocument();
    const thumbnailOf = (lockupHost) => lockupHost.querySelector('a.ytLockupViewModelContentImage')
        .appendChild(new FakeElement('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost' }));
    const gridSlot = page.grid.appendChild(slot('gridvideo01'));
    thumbnailOf(gridSlot);
    const sidebarLockup = page.body.appendChild(new FakeElement('ytd-item-section-renderer'))
        .appendChild(slot('sidebarvid2').children[0]);
    thumbnailOf(sidebarLockup);
    const mixSlot = page.grid.appendChild(slot('mixvideo003'));
    thumbnailOf(mixSlot).parentElement
        .appendChild(new FakeElement('yt-collection-thumbnail-view-model'));
    const feature = loadFeature('watchLaterQuickAdd', {
        document: page.document,
        HTMLElement: FakeElement,
        getVideoId: (href) => new URL(href).searchParams.get('v')
    });

    feature._addButtons();
    const buttons = page.body.querySelectorAll('.ytkit-wl-btn');
    assert.equal(buttons.length, 2, 'one button per video card and none on the Mix');
    assert.deepEqual(buttons.map(button => button.parentElement.tag), ['yt-thumbnail-view-model', 'yt-thumbnail-view-model']);
    assert.equal(gridSlot.querySelectorAll('.ytkit-wl-btn').length, 1, 'the grid lockup is handled once, through its slot');
});

// ── preciseViewCounts ──────────────────────────────────────────────────
test('preciseViewCounts replaces a localized truncated count', () => {
    // YouTube shortens 1,234,567 to 123万 here.
    const infoEl = fakeNode({ tag: 'yt-formatted-string', text: '123万 回視聴' });
    const feature = loadFeature('preciseViewCounts', {
        document: fakeDocument(sel => (sel.includes('info') || sel.includes('view-count') ? infoEl : [])),
        getVideoId: () => 'dQw4w9WgXcQ',
        _rw: { ytInitialPlayerResponse: { videoDetails: { videoId: 'dQw4w9WgXcQ', viewCount: '1234567' } } },
        YTKitCore
    });
    // Only the count branch is under test here.
    feature._renderExactUploadDate = () => {};
    feature._process();

    assert.equal(infoEl.dataset.ytkitPrecise, '1',
        'a Japanese view-count line must be recognised as a view count');
    assert.match(infoEl.textContent, /1,234,567/);
    assert.equal(infoEl.dataset.ytkitPreciseOriginal, '123万 回視聴');
});

test('preciseViewCounts leaves a line that carries no count alone', () => {
    const infoEl = fakeNode({ tag: 'yt-formatted-string', text: 'Streamed 3 years ago' });
    const feature = loadFeature('preciseViewCounts', {
        document: fakeDocument(sel => (sel.includes('info') || sel.includes('view-count') ? infoEl : [])),
        getVideoId: () => 'dQw4w9WgXcQ',
        _rw: { ytInitialPlayerResponse: { videoDetails: { videoId: 'dQw4w9WgXcQ', viewCount: '1234567' } } },
        YTKitCore
    });
    feature._renderExactUploadDate = () => {};
    feature._process();

    assert.equal(infoEl.dataset.ytkitPrecise, undefined);
    assert.equal(infoEl.textContent, 'Streamed 3 years ago');
});
