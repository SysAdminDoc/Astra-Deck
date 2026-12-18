'use strict';

// On a 2026 lockup card the thumbnail is a link YouTube marks aria-hidden
// with tabindex -1 (seen signed in on Subscriptions, 2026-12-18). Video
// Hider's X and mark-watched check sat inside that link, so a screen reader
// skipped them and the Tab key never reached them. Each card now carries a
// visually hidden pair of buttons right after the link, outside it, doing the
// same things under the video's title, and the overlay buttons leave the tab
// order so nothing focusable stays inside the hidden link.

const test = require('node:test');
const assert = require('node:assert/strict');

const { FakeElement, lockup, recycle } = require('../helpers/feed-dom');

require('../../extension/core/text-metrics.js');
require('../../extension/core/date-time.js');
const { createHideVideosFromHomeFeature } = require('../../extension/features/video-hider/index.js');

function setup(settings = {}) {
    const saved = {
        window: globalThis.window,
        document: globalThis.document,
        HTMLElement: globalThis.HTMLElement,
        HTMLButtonElement: globalThis.HTMLButtonElement
    };
    const root = new FakeElement('ytd-app');
    globalThis.HTMLElement = FakeElement;
    globalThis.HTMLButtonElement = FakeElement;
    globalThis.window = {
        location: { pathname: '/feed/subscriptions' },
        getComputedStyle: () => ({ position: 'relative' })
    };
    const doc = {
        body: root,
        activeElement: null,
        documentElement: new FakeElement('html'),
        createElement: tag => new FakeElement(tag),
        createElementNS: (_ns, tag) => new FakeElement(tag),
        getElementById: () => null,
        querySelector: selector => root.querySelector(selector),
        querySelectorAll: selector => root.querySelectorAll(selector)
    };
    globalThis.document = doc;
    const storage = new Map([['ytkit-hidden-videos', []], ['ytkit-marked-watched-videos', []]]);
    const appState = { settings: { hideVideosFromHome: true, ...settings } };
    const feature = createHideVideosFromHomeFeature({
        appState,
        getCurrentPath: () => '/feed/subscriptions',
        storageRead: (key, fallback) => (storage.has(key) ? storage.get(key) : fallback),
        storageWrite: (key, value) => storage.set(key, value),
        sanitizeImportedVideoIdList: (value) => (Array.isArray(value) ? value.slice() : [])
    });
    const grid = root.appendChild(new FakeElement('div', { id: 'contents' }));
    const restore = () => {
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete globalThis[key];
            else globalThis[key] = value;
        }
    };
    return { feature, storage, grid, doc, appState, restore };
}

function addCard(grid, videoId) {
    const slot = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    slot.appendChild(lockup(videoId));
    return slot;
}

const thumbLink = slot => slot.querySelector('a.ytLockupViewModelContentImage');
const standIns = slot => slot.querySelector('.ytkit-video-card-actions');
const standIn = (slot, action) => standIns(slot)?.children.find(child => child.dataset.action === action) || null;

test('a lockup card gets a named, focusable hide button outside its hidden thumbnail link', () => {
    const { feature, grid, storage, restore } = setup();
    try {
        const slot = addCard(grid, 'AAAAAAAAAAA');
        feature._processVideoElementWithResult(slot);

        const link = thumbLink(slot);
        const group = standIns(slot);
        assert.ok(group, 'the card has stand-in buttons');
        assert.ok(!link.contains(group), 'outside the aria-hidden link');
        assert.ok(link.nextSibling === group, 'right after the link');
        const hide = standIn(slot, 'hide');
        assert.equal(hide.tag, 'button');
        assert.equal(hide.type, 'button');
        assert.equal(hide.getAttribute('aria-label'), 'Hide video: Video AAAAAAAAAAA');
        assert.equal(hide.getAttribute('tabindex'), null, 'a plain button keeps its tab stop');

        const overlay = link.querySelector('.ytkit-video-hide-btn');
        assert.ok(overlay, 'the overlay X stays for the mouse');
        assert.equal(overlay.getAttribute('tabindex'), '-1', 'nothing focusable stays inside the hidden link');
        assert.equal(overlay.getAttribute('aria-hidden'), 'true', 'and the X is not read twice');

        hide.click();
        assert.deepEqual(storage.get('ytkit-hidden-videos'), ['AAAAAAAAAAA'], 'the stand-in hides the same video the X would');
        assert.equal(slot.classList.contains('ytkit-video-hidden'), true);
    } finally {
        restore();
    }
});

test('reprocessing keeps one set of stand-ins, and a recycled slot gets its own', () => {
    const { feature, grid, storage, restore } = setup();
    try {
        const slot = addCard(grid, 'AAAAAAAAAAA');
        feature._processVideoElementWithResult(slot);
        const first = standIn(slot, 'hide');
        feature._processVideoElementWithResult(slot);
        assert.equal(slot.querySelectorAll('.ytkit-video-card-actions').length, 1);
        assert.ok(standIn(slot, 'hide') === first, 'the same button stays, so a focused one keeps focus');

        recycle(slot, 'BBBBBBBBBBB');
        feature._processVideoElementWithResult(slot);
        assert.equal(slot.querySelectorAll('.ytkit-video-card-actions').length, 1);
        assert.equal(standIn(slot, 'hide').getAttribute('aria-label'), 'Hide video: Video BBBBBBBBBBB');
        standIn(slot, 'hide').click();
        assert.deepEqual(storage.get('ytkit-hidden-videos'), ['BBBBBBBBBBB']);
    } finally {
        restore();
    }
});

test('mark-watched gets a stand-in too, ahead of hide like the overlay pair reads', async () => {
    const { feature, grid, storage, restore } = setup({ markWatchedVideos: true });
    try {
        const slot = addCard(grid, 'AAAAAAAAAAA');
        feature._processVideoElementWithResult(slot);
        const group = standIns(slot);
        assert.deepEqual(group.children.map(child => child.dataset.action), ['mark-watched', 'hide']);
        const mark = standIn(slot, 'mark-watched');
        assert.equal(mark.getAttribute('aria-label'), 'Mark as watched: Video AAAAAAAAAAA');
        assert.equal(mark.getAttribute('aria-pressed'), 'false');
        assert.equal(thumbLink(slot).querySelector('.ytkit-video-mark-watched-btn').getAttribute('tabindex'), '-1');

        mark.click();
        assert.deepEqual(storage.get('ytkit-marked-watched-videos'), ['AAAAAAAAAAA']);
        assert.ok(standIn(slot, 'mark-watched') === mark, 'the pressed button survives the rescan');
        assert.equal(mark.getAttribute('aria-pressed'), 'true');
        assert.equal(mark.getAttribute('aria-label'), 'Unmark as watched: Video AAAAAAAAAAA');
    } finally {
        // Marking rescans the page and reports back a tick later.
        await new Promise((resolve) => setImmediate(resolve));
        restore();
    }
});

test('turning the X off takes its stand-in away and gives the overlay its attributes back', () => {
    const { feature, grid, appState, restore } = setup({ markWatchedVideos: true });
    try {
        const slot = addCard(grid, 'AAAAAAAAAAA');
        feature._processVideoElementWithResult(slot);
        appState.settings.hideVideosShowQuickHideButton = false;
        feature._processVideoElementWithResult(slot);
        assert.deepEqual(standIns(slot).children.map(child => child.dataset.action), ['mark-watched']);

        appState.settings.markWatchedVideos = false;
        feature._processVideoElementWithResult(slot);
        assert.ok(!standIns(slot), 'no overlay buttons, no stand-ins');
    } finally {
        restore();
    }
});

test('an older ytd-thumbnail card gets its stand-ins after the a#thumbnail link', () => {
    const { feature, grid, restore } = setup();
    try {
        const card = grid.appendChild(new FakeElement('ytd-video-renderer'));
        const thumb = card.appendChild(new FakeElement('ytd-thumbnail'));
        const link = thumb.appendChild(new FakeElement('a', { id: 'thumbnail', href: '/watch?v=CCCCCCCCCCC', 'aria-hidden': 'true', tabindex: '-1' }));
        const title = card.appendChild(new FakeElement('a', { id: 'video-title', href: '/watch?v=CCCCCCCCCCC' }));
        title.textContent = 'An older card';
        feature._processVideoElementWithResult(card);
        assert.ok(link.querySelector('.ytkit-video-hide-btn'), 'the X goes in the link, as before');
        const group = card.querySelector('.ytkit-video-card-actions');
        assert.ok(group && link.nextSibling === group);
        assert.equal(group.children[0].getAttribute('aria-label'), 'Hide video: An older card');
    } finally {
        restore();
    }
});

test('a thumbnail outside any link keeps its X in the tab order with no stand-ins', () => {
    const { feature, grid, restore } = setup();
    try {
        const card = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
        const thumb = card.appendChild(new FakeElement('yt-thumbnail-view-model'));
        const title = card.appendChild(new FakeElement('a', { class: 'ytLockupMetadataViewModelTitle', href: '/watch?v=DDDDDDDDDDD' }));
        title.textContent = 'No link around the picture';
        feature._processVideoElementWithResult(card);
        const overlay = thumb.querySelector('.ytkit-video-hide-btn');
        assert.ok(overlay, 'the X is there');
        assert.equal(overlay.getAttribute('tabindex'), null, 'and keeps its own tab stop');
        assert.equal(overlay.getAttribute('aria-hidden'), null);
        assert.ok(!card.querySelector('.ytkit-video-card-actions'));
    } finally {
        restore();
    }
});

test('hiding a card from its focused stand-in moves focus to the next card', () => {
    const { feature, grid, doc, restore } = setup();
    try {
        const first = addCard(grid, 'AAAAAAAAAAA');
        const second = addCard(grid, 'BBBBBBBBBBB');
        feature._processVideoElementWithResult(first);
        feature._processVideoElementWithResult(second);
        const focused = [];
        for (const button of grid.querySelectorAll('.ytkit-video-card-action')) {
            button.focus = () => { focused.push(button); doc.activeElement = button; };
        }
        const hide = standIn(first, 'hide');
        doc.activeElement = hide;
        hide.click();
        assert.equal(first.classList.contains('ytkit-video-hidden'), true);
        assert.equal(focused.length, 1);
        assert.ok(focused[0] === standIn(second, 'hide'), 'focus lands on the next card, not on the page');
    } finally {
        restore();
    }
});

test('destroy removes the stand-ins with the overlay buttons', () => {
    const { feature, grid, restore } = setup();
    try {
        const slot = addCard(grid, 'AAAAAAAAAAA');
        feature._processVideoElementWithResult(slot);
        assert.ok(standIns(slot));
        feature.destroy();
        assert.ok(!standIns(slot));
        assert.ok(!slot.querySelector('.ytkit-video-hide-btn'));
    } finally {
        restore();
    }
});
