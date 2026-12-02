'use strict';

// Home, Subscriptions and channel grids draw each video as a
// yt-lockup-view-model inside its ytd-rich-item-renderer. The thumbnail link
// has a class and no id, and the metadata is a row of spans that print "1.1M"
// and "6d ago". Two features still looked for the older renderers' parts
// (a#thumbnail, #metadata-line, "6 days ago") and so did nothing on those
// pages.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../../extension/core/date-time.js');
const { loadFeature, loadDeclarationsFrom } = require('../helpers/monolith');
const { FakeElement, slot, recycle, feedDocument } = require('../helpers/feed-dom');

const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';
const C = 'CCCCCCCCCCC';

const { collectAddedElements, anyAddedMatchesSelector } = loadDeclarationsFrom(
    fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'core', 'navigation.js'), 'utf8'),
    ['collectAddedElements', 'anyAddedMatchesSelector']);

function mutationRules() {
    const scoped = new Map();
    const broad = new Map();
    return {
        globals: {
            addScopedMutationRule: (id, selector, fn) => scoped.set(id, { selector, fn }),
            removeScopedMutationRule: (id) => scoped.delete(id),
            addMutationRule: (id, fn) => broad.set(id, fn),
            removeMutationRule: (id) => broad.delete(id)
        },
        /** One observer tick: every broad rule, then the scoped rules the gate lets through. */
        deliver(body, records = []) {
            for (const fn of [...broad.values()]) fn(body);
            const added = collectAddedElements(records);
            for (const { selector, fn } of [...scoped.values()]) {
                if (anyAddedMatchesSelector(added, selector)) fn(body, added);
            }
        }
    };
}

// ── Watch Progress Indicators ───────────────────────────────────────────

function progressFeed(progress) {
    const page = feedDocument();
    const observer = mutationRules();
    const feature = loadFeature('watchProgress', {
        document: page.document,
        STORAGE_KEYS: { watchProgress: 'ytkit-watch-progress' },
        STORAGE_CAPS: { watchProgressVideos: 1000 },
        StorageManager: { get: () => progress, set() {} },
        sanitizeWatchProgressStore: (value) => ({ ...value }),
        isWatchPagePath: () => false,
        setInterval: () => 1,
        clearInterval() {},
        ...observer.globals
    });
    const bar = (card) => card.querySelector('.ytkit-progress-bar');
    const width = (card) => bar(card)?.style.getPropertyValue('--ytkit-progress-width');
    return { ...page, observer, feature, bar, width };
}

test('a video you started shows its progress bar on a 2026 feed card', () => {
    const { feature, grid, bar, width } = progressFeed({ [A]: { p: 40, t: 1 }, [B]: { p: 95, t: 1 } });
    const started = grid.appendChild(slot(A));
    const finished = grid.appendChild(slot(B));
    const untouched = grid.appendChild(slot(C));
    feature.init();

    assert.equal(width(started), '40%');
    assert.equal(bar(started).parentElement.matches('a.ytLockupViewModelContentImage'), true, 'the bar sits on the thumbnail');
    assert.equal(bar(finished).classList.contains('is-complete'), true);
    assert.ok(bar(untouched) === null, 'a video never started has no bar');
});

test('a reused card shows the progress of the video it holds now', () => {
    const { feature, observer, body, grid, bar, width } = progressFeed({ [A]: { p: 40, t: 1 }, [B]: { p: 95, t: 1 } });
    // A search result keeps its thumbnail link and is pointed at another video.
    const result = grid.appendChild(new FakeElement('ytd-video-renderer'));
    const link = result.appendChild(new FakeElement('ytd-thumbnail'))
        .appendChild(new FakeElement('a', { id: 'thumbnail', href: `/watch?v=${A}` }));
    feature.init();
    assert.equal(width(result), '40%');

    link.setAttribute('href', `/watch?v=${C}`);
    observer.deliver(body);
    assert.ok(bar(result) === null, 'a video never started has no bar');

    link.setAttribute('href', `/watch?v=${B}`);
    observer.deliver(body);
    assert.equal(width(result), '95%');
    assert.equal(bar(result).classList.contains('is-complete'), true);
});

// ── Video Age Color Coding ──────────────────────────────────────────────

function ageFeed() {
    const page = feedDocument();
    const observer = mutationRules();
    const feature = loadFeature('videoAgeColors', {
        document: page.document,
        location: { pathname: '/' },
        YTKitCore: globalThis.YTKitCore,
        ...observer.globals
    });
    const ageOf = (card) => ['fresh', 'week', 'month', 'year', 'ancient']
        .filter((name) => card.classList.contains(`ytkit-age-${name}`));
    return { ...page, observer, feature, ageOf };
}

test('2026 feed cards get their age color from the abbreviated date', () => {
    const { feature, grid, ageOf } = ageFeed();
    const cards = ['3h ago', '6d ago', '2w ago', '1mo ago', '17y ago']
        .map((age, index) => grid.appendChild(slot(`video${String(index).padStart(6, '0')}`, { age })));
    feature.init();

    assert.deepEqual(cards.map(ageOf), [['fresh'], ['week'], ['month'], ['year'], ['ancient']]);
    const date = cards[1].querySelector('.ytContentMetadataViewModelMetadataTextLastPart');
    assert.match(date.textContent, /^≈ /, 'and the date next to the view count turns absolute');
    assert.equal(cards[1].querySelector('.ytContentMetadataViewModelMetadataText').textContent, '1.1M',
        'the view count is left alone');
});

test('a reused slot takes the age color of the video now in it', () => {
    const { feature, observer, body, grid, ageOf } = ageFeed();
    const reused = grid.appendChild(slot(A, { age: '6d ago' }));
    feature.init();
    assert.deepEqual(ageOf(reused), ['week']);

    observer.deliver(body, [recycle(reused, B, { age: '4y ago' })]);
    assert.deepEqual(ageOf(reused), ['ancient']);
    assert.equal(reused.dataset.ytkitAge, 'ancient');
});
