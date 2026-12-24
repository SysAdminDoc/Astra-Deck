'use strict';

// Play All on channel tabs: features/channel-play-all links the open tab's
// list (UULF videos, UUSH Shorts, UULV live) beside the sort chips.

const test = require('node:test');
const assert = require('node:assert/strict');

const { FakeElement } = require('../helpers/feed-dom');
const { createChannelPlayAllFeature, playAllListId } = require('../../extension/features/channel-play-all/index.js');

const ID = 'UCYO_jab_esuFRV4b17AJtAw';

// The host's watcher; a test calls the newest one by hand, as a redraw would.
const watchers = [];
globalThis.MutationObserver = class {
    constructor(callback) { this.callback = callback; watchers.push(this); }
    observe(target) { this.target = target; }
    disconnect() { this.off = true; }
};

/** A drawn element, or one YouTube keeps with no size (display: none). */
class Drawn extends FakeElement {
    constructor(tag, attrs, shown = true) {
        super(tag, attrs);
        this.shown = shown;
    }
    getClientRects() { return this.shown ? [{}] : []; }
    after(node) { this.parentElement.insertBefore(node, this.nextSibling); }
    prepend(node) { this.insertBefore(node, this.children[0] || null); }
}

function channelPage({ chips = true, cards = 3 } = {}) {
    const grid = new Drawn('ytd-rich-grid-renderer');
    const header = new Drawn('div', { id: 'header' }, chips);
    if (chips) header.append(new Drawn('chip-bar-view-model'));
    const contents = new Drawn('div', { id: 'contents' });
    for (let n = 0; n < cards; n += 1) contents.append(new Drawn('ytd-rich-item-renderer'));
    grid.append(header, contents);
    globalThis.document = {
        querySelectorAll: (selector) => (selector.includes('ytd-rich-grid-renderer') ? [grid] : []),
        createElement: (tag) => new Drawn(tag),
        createElementNS: (_ns, tag) => new Drawn(tag)
    };
    return { grid, header, contents };
}

function start(page, path) {
    let rule = null;
    const feature = createChannelPlayAllFeature({
        addNavigateRule: (_id, fn) => { rule = fn; fn(); },
        getPath: () => path.value,
        getChannelId: () => ID
    });
    feature.init();
    return { feature, look: () => rule() };
}

test('each tab gets its own list, and pages without one get none', () => {
    const tail = ID.slice(2);
    assert.equal(playAllListId('/@3blue1brown/videos', ID), `UULF${tail}`);
    assert.equal(playAllListId('/@3blue1brown/shorts', ID), `UUSH${tail}`);
    assert.equal(playAllListId(`/channel/${ID}/streams`, ID), `UULV${tail}`);
    assert.equal(playAllListId('/@3blue1brown', ID), null);
    assert.equal(playAllListId('/@3blue1brown/playlists', ID), null);
    assert.equal(playAllListId('/watch', ID), null);
    assert.equal(playAllListId('/@3blue1brown/videos', '@3blue1brown'), null);
});

test('the link sits in the chip row, follows tab moves, and goes when a tab has no videos', () => {
    const page = channelPage();
    const path = { value: '/@3blue1brown/videos' };
    const { feature, look } = start(page, path);
    const link = page.header.querySelector('a.ytkit-play-all');
    assert.ok(link, 'link in the chip row');
    assert.equal(link.getAttribute('href'), `/playlist?list=UULF${ID.slice(2)}&playnext=1`);
    assert.ok(page.header.classList.contains('ytkit-play-all-host'));

    path.value = '/@3blue1brown/shorts';
    look();
    assert.equal(page.header.querySelectorAll('a.ytkit-play-all').length, 1);
    assert.equal(link.getAttribute('href'), `/playlist?list=UUSH${ID.slice(2)}&playnext=1`);

    page.contents.replaceChildren();
    look();
    assert.equal(page.grid.querySelectorAll('a.ytkit-play-all').length, 0);
    assert.ok(!page.header.classList.contains('ytkit-play-all-host'));
    feature.destroy();
});

test('a tab switch that redraws the chip row and drops the link gets it back', () => {
    const page = channelPage();
    const { feature } = start(page, { value: '/@3blue1brown/shorts' });
    const watcher = watchers.at(-1);
    assert.equal(watcher.target?.id, 'header');
    // What YouTube does about 90 ms after the switch, with nothing else added.
    page.header.querySelector('a.ytkit-play-all').remove();
    Object.defineProperty(feature._button, 'isConnected', { value: false });
    watcher.callback([]);
    const links = page.header.querySelectorAll('a.ytkit-play-all');
    assert.equal(links.length, 1);
    assert.equal(links[0].getAttribute('href'), `/playlist?list=UUSH${ID.slice(2)}&playnext=1`);
    feature.destroy();
    assert.ok(watcher.off, 'switching off stops watching');
});

test('with the chips hidden the link gets its own row, and switching off takes it away', () => {
    const page = channelPage({ chips: false, cards: 1 });
    const { feature } = start(page, { value: '/@jawed/videos' });
    const row = page.grid.children[1];
    assert.equal(row.className, 'ytkit-play-all-row');
    assert.equal(row.querySelectorAll('a.ytkit-play-all').length, 1);
    feature.destroy();
    assert.equal(page.grid.querySelectorAll('.ytkit-play-all-row, a.ytkit-play-all').length, 0);
});
