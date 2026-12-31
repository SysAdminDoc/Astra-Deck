'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { sources, extractFeatureBlock } = require('../helpers/source');
const fs = require('fs');
const path = require('path');
const {
    calculateLikeRatio,
    createReturnDislikeFeature,
    createReturnDislikeCardsFeature
} = require('../../extension/features/return-dislike/index.js');
const { fakeTreeDocument } = require('../helpers/monolith');

function makeCard(videoId) {
    const link = {
        href: `https://www.youtube.com/watch?v=${videoId}`,
        getAttribute: () => `/watch?v=${videoId}`
    };
    return {
        isConnected: true,
        dataset: {},
        matches: () => false,
        querySelector: () => null,
        querySelectorAll(selector) {
            return selector === 'a[href]' ? [link] : [];
        }
    };
}

function makeCardsHarness(cards, provider, extra = {}) {
    const observed = [];
    class FakeIntersectionObserver {
        constructor(callback) { this.callback = callback; }
        observe(card) { observed.push(card); }
        unobserve() {}
        disconnect() {}
    }
    const documentRef = {
        querySelectorAll(selector) {
            return selector.includes('ytd-rich-item-renderer') ? cards : [];
        }
    };
    const feature = createReturnDislikeCardsFeature({
        getProvider: () => provider,
        extractVideoIdFromUrl(value) {
            return new URL(value, 'https://www.youtube.com').searchParams.get('v');
        },
        documentRef,
        IntersectionObserverCtor: FakeIntersectionObserver,
        injectStyle: () => ({ remove() {} }),
        setTimeoutFn: () => 1,
        clearTimeoutFn() {},
        ...extra
    });
    return { feature, observed };
}

function flushPromises() {
    return new Promise((resolve) => setImmediate(resolve));
}

function makeDomElement(tagName = 'span') {
    const element = {
        tagName: tagName.toUpperCase(),
        children: [],
        parentNode: null,
        dataset: {},
        attributes: {},
        className: '',
        textContent: '',
        title: '',
        setAttribute(name, value) {
            this.attributes[name] = String(value);
        },
        appendChild(child) {
            child.parentNode = this;
            this.children.push(child);
            return child;
        },
        remove() {
            if (!this.parentNode) return;
            const index = this.parentNode.children.indexOf(this);
            if (index >= 0) this.parentNode.children.splice(index, 1);
            this.parentNode = null;
        },
        querySelectorAll(selector) {
            if (selector === '.ytkit-ryd-card-bar') return [];
            if (selector === '.ytkit-ryd-ratio') {
                return this.children.filter((child) => child.className === 'ytkit-ryd-ratio');
            }
            return [];
        },
        querySelector() { return null; }
    };
    return element;
}

test('Return Dislike feature block is reachable via the shared helper', () => {
    const [block] = extractFeatureBlock(sources.ytkit, 'returnDislike');
    assert.ok(block.length > 100,
        'returnDislike feature block must contain non-trivial source');
    assert.match(block, /name:\s*(?:t\(['"]feature_returnDislike_name['"],\s*)?['"]Return YouTube Dislike['"]/,
        'returnDislike feature block must carry the user-facing name');
});

test('Return Dislike peeled module exports a factory function', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    assert.match(modSrc, /createReturnDislikeFeature/,
        'Module must export a createReturnDislikeFeature factory');
    assert.match(modSrc, /YTKitFeatures/,
        'Module must register on the YTKitFeatures namespace');
    assert.equal(typeof createReturnDislikeCardsFeature, 'function',
        'Module must export the thumbnail-card factory');
});

test('Return Dislike renders the estimated count on the Shorts action bar across reel navigation', async () => {
    const originalDocument = global.document;
    const originalWindow = global.window;
    const originalSetTimeout = global.setTimeout;
    const originalClearTimeout = global.clearTimeout;
    const timers = [];
    const listeners = new Map();
    let currentVideoId = 'shorts00001';
    let activeHost = makeDomElement('dislike-button-view-model');
    let navigationRule = null;
    const hookCalls = [];
    let networkCalls = 0;

    global.setTimeout = (fn, delay) => {
        const timer = { fn, delay, cancelled: false };
        timers.push(timer);
        return timer;
    };
    global.clearTimeout = (timer) => {
        if (timer) timer.cancelled = true;
    };
    global.window = {
        addEventListener(type, callback) {
            listeners.set(type, callback);
        },
        removeEventListener(type, callback) {
            if (listeners.get(type) === callback) listeners.delete(type);
        }
    };
    global.document = {
        querySelector() { return null; },
        querySelectorAll() { return []; },
        createElement: makeDomElement
    };

    const runTimer = async (delay) => {
        const timer = timers.find((candidate) => !candidate.cancelled && candidate.delay === delay);
        assert.ok(timer, `expected a pending ${delay}ms timer`);
        timer.cancelled = true;
        timer.fn();
        await flushPromises();
        await flushPromises();
    };

    try {
        const feature = createReturnDislikeFeature({
            appState: { settings: { returnDislikeCacheHours: 24, returnDislikeShowRatio: true } },
            storageReadJSON: (_key, fallback) => fallback,
            storageWriteJSON() {},
            getVideoId: () => currentVideoId,
            isWatchPagePath: () => false,
            isShortsPagePath: () => true,
            findSurfaceHookElements(surface, hook) {
                hookCalls.push({ surface, hook });
                return [activeHost];
            },
            extensionFetchJson: async () => {
                const call = networkCalls++;
                return {
                    data: {
                        likes: 9,
                        dislikes: call === 0 ? 12345 : 42,
                        rawDislikes: call === 0 ? 12 : 800,
                        viewCount: 100,
                        rating: 4.5,
                        ...(call === 0 ? { archivedLikes: 1500, archivedDislikes: 0 } : {})
                    }
                };
            },
            addNavigateRule(_id, callback) { navigationRule = callback; },
            removeNavigateRule() {},
            injectStyle: () => ({ remove() {} }),
            PageTypes: { WATCH: 'watch', SHORTS: 'shorts' }
        });

        feature.init();
        await runTimer(1500);
        assert.equal(networkCalls, 1);
        assert.equal(activeHost.children.some((child) => child.textContent === '12.3K'), true);
        assert.equal(activeHost.children.some((child) => child.textContent === 'est.'), true);
        let pill = activeHost.children.find((child) => child.className === 'ytkit-ryd-pill');
        let estimate = activeHost.children.find((child) => child.className === 'ytkit-ryd-estimate');
        assert.equal(pill.dataset.confidence, 'low');
        assert.equal(estimate.dataset.confidence, 'low');
        assert.match(estimate.title, /12 recorded votes/);
        assert.equal(estimate.attributes['aria-label'], estimate.title);
        const [liveLine, archivedLine, ...extra] = pill.title.split('\n');
        assert.match(liveLine, /^Live dislike count from Return YouTube Dislike .*12 recorded votes\.$/,
            'the existing tooltip copy is unchanged');
        assert.equal(archivedLine, 'Recorded in early 2022: 1.5K likes, 0 dislikes.', 'zero shows as zero');
        assert.deepEqual(extra, []);
        assert.doesNotMatch(pill.attributes['aria-label'], /2022/, 'only the tooltip gains the line');
        assert.equal(hookCalls[0].surface, 'shortsShelf');
        assert.equal(hookCalls[0].hook, 'action.dislike');

        navigationRule();
        assert.ok(activeHost.children.some((child) => child.className === 'ytkit-ryd-pill'),
            'a navigate event for the same video keeps its pill');

        // YouTube can keep the button node across videos, so the old count
        // must not sit on the next video until that video's render lands.
        const previousHost = activeHost;
        currentVideoId = 'shorts00002';
        navigationRule();
        assert.equal(previousHost.children.some((child) => child.className === 'ytkit-ryd-pill'), false,
            'the previous video\'s pill goes as soon as the video changes');
        activeHost = makeDomElement('dislike-button-view-model');
        await runTimer(1500);
        assert.equal(networkCalls, 2, 'each newly navigated Short should fetch its own estimate');
        assert.equal(activeHost.children.some((child) => child.textContent === '42'), true);
        assert.equal(activeHost.children.some((child) => child.textContent === 'est.'), true);
        pill = activeHost.children.find((child) => child.className === 'ytkit-ryd-pill');
        estimate = activeHost.children.find((child) => child.className === 'ytkit-ryd-estimate');
        assert.equal(pill.dataset.confidence, 'high');
        assert.equal(estimate.dataset.confidence, 'high');
        assert.match(estimate.title, /800 recorded votes/);
        assert.doesNotMatch(pill.title, /2022/, 'a video without archived counts gets no extra line');
        feature.destroy();
        assert.equal(timers.every((timer) => timer.cancelled), true,
            'teardown cancels every pending render so no pill can return later');
    } finally {
        global.setTimeout = originalSetTimeout;
        global.clearTimeout = originalClearTimeout;
        if (originalDocument === undefined) delete global.document;
        else global.document = originalDocument;
        if (originalWindow === undefined) delete global.window;
        else global.window = originalWindow;
    }
});

test('thumbnail ratio calculation rejects malformed totals and clamps valid percentages', () => {
    assert.equal(calculateLikeRatio({ likes: 9, dislikes: 1 }), 90);
    assert.equal(calculateLikeRatio({ likes: 1, dislikes: 2 }), 33);
    assert.equal(calculateLikeRatio({ likes: 0, dislikes: 0 }), null);
    assert.equal(calculateLikeRatio({ likes: -1, dislikes: 2 }), null);
    assert.equal(calculateLikeRatio({ likes: 'unknown', dislikes: 2 }), null);
});

test('thumbnail ratios observe cards without fetching until they become visible', async () => {
    const card = makeCard('dQw4w9WgXcQ');
    let fetchCount = 0;
    const provider = {
        _readCache: () => null,
        _fetch: async () => { fetchCount += 1; return { likes: 9, dislikes: 1 }; }
    };
    const { feature, observed } = makeCardsHarness([card], provider);

    feature.init();
    assert.deepEqual(observed, [card]);
    assert.equal(fetchCount, 0, 'offscreen cards must not spend the RYD request budget');

    feature._handleIntersections([{ target: card, isIntersecting: true }]);
    await flushPromises();
    assert.equal(fetchCount, 1);
    feature.destroy();
});

test('duplicate visible cards share one RYD request and cached cards spend no budget', async () => {
    const first = makeCard('dQw4w9WgXcQ');
    const duplicate = makeCard('dQw4w9WgXcQ');
    let fetchCount = 0;
    let resolveFetch;
    const provider = {
        _readCache: () => null,
        _fetch: () => {
            fetchCount += 1;
            return new Promise((resolve) => { resolveFetch = resolve; });
        }
    };
    const { feature } = makeCardsHarness([first, duplicate], provider);
    feature.init();
    feature._handleIntersections([
        { target: first, isIntersecting: true },
        { target: duplicate, isIntersecting: true }
    ]);
    assert.equal(fetchCount, 1, 'duplicate cards for one video must coalesce in flight');
    resolveFetch({ likes: 9, dislikes: 1 });
    await flushPromises();
    feature.destroy();

    const cachedCard = makeCard('9bZkp7q19f0');
    const cachedProvider = {
        _readCache: () => ({ ts: Date.now(), likes: 8, dislikes: 2 }),
        _fetch: async () => { throw new Error('cache hit must not fetch'); }
    };
    const cachedHarness = makeCardsHarness([cachedCard], cachedProvider);
    cachedHarness.feature.init();
    cachedHarness.feature._handleIntersections([{ target: cachedCard, isIntersecting: true }]);
    assert.equal(cachedHarness.feature._getQueueSnapshot().budget.used, 0);
    cachedHarness.feature.destroy();
});

test('thumbnail ratios cap concurrent work and hold excess cards at the 24/min budget', async () => {
    const cards = Array.from({ length: 25 }, (_, index) => makeCard(`videoid${String(index).padStart(4, '0')}`));
    const pending = [];
    let fetchCount = 0;
    const provider = {
        _readCache: () => null,
        _fetch: () => {
            fetchCount += 1;
            return new Promise((resolve) => pending.push(resolve));
        }
    };
    const { feature } = makeCardsHarness(cards, provider);
    feature.init();
    feature._handleIntersections(cards.map((card) => ({ target: card, isIntersecting: true })));
    assert.equal(feature._getQueueSnapshot().active, 4);
    assert.equal(fetchCount, 4, 'only four thumbnail requests may run concurrently');

    while (fetchCount < 24) {
        const batch = pending.splice(0);
        for (const resolve of batch) resolve({ likes: 9, dislikes: 1 });
        await flushPromises();
    }
    assert.equal(fetchCount, 24);
    assert.equal(feature._getQueueSnapshot().budget.used, 24);
    assert.equal(feature._getQueueSnapshot().queued, 1,
        'the 25th visible video must wait for the card budget window to reset');

    for (const resolve of pending.splice(0)) resolve({ likes: 9, dislikes: 1 });
    await flushPromises();
    feature.destroy();
});

test('requests from before a re-init settle without freeing the new run\'s slots', async () => {
    // Toggling the feature off and on while requests were in flight let the
    // old ones decrement the new run's counter, so eight ran against a cap of four.
    const cards = Array.from({ length: 8 }, (_, index) => makeCard(`reinit${String(index).padStart(5, '0')}`));
    const pending = [];
    const provider = {
        _readCache: () => null,
        _fetch: () => new Promise((resolve) => pending.push(resolve))
    };
    const { feature } = makeCardsHarness(cards, provider);
    feature.init();
    feature._handleIntersections(cards.map((card) => ({ target: card, isIntersecting: true })));
    const stale = pending.splice(0);
    assert.equal(stale.length, 4);

    feature.destroy();
    feature.init();
    feature._handleIntersections(cards.map((card) => ({ target: card, isIntersecting: true })));
    assert.equal(feature._getQueueSnapshot().active, 4);

    for (const resolve of stale) resolve({ likes: 9, dislikes: 1 });
    await flushPromises();
    assert.equal(feature._getQueueSnapshot().active, 4, 'old requests must not free the new run\'s slots');
    assert.equal(pending.length, 4, 'so no fifth request starts');

    for (const resolve of pending.splice(0)) resolve({ likes: 9, dislikes: 1 });
    await flushPromises();
    feature.destroy();
});

test('thumbnail ratio queue drops cards that leave the viewport before a request slot opens', async () => {
    const cards = Array.from({ length: 6 }, (_, index) => makeCard(`visible${String(index).padStart(4, '0')}`));
    const pending = [];
    const fetched = [];
    const provider = {
        _readCache: () => null,
        _fetch: (videoId) => {
            fetched.push(videoId);
            return new Promise((resolve) => pending.push(resolve));
        }
    };
    const { feature } = makeCardsHarness(cards, provider);
    feature.init();
    feature._handleIntersections(cards.map((card) => ({ target: card, isIntersecting: true })));
    assert.equal(fetched.length, 4);

    feature._handleIntersections([{ target: cards[5], isIntersecting: false }]);
    for (const resolve of pending.splice(0)) resolve({ likes: 9, dislikes: 1 });
    await flushPromises();
    assert.equal(fetched.length, 5);
    assert.ok(!fetched.includes('visible0005'), 'an offscreen queued card must not trigger a late fetch');

    for (const resolve of pending.splice(0)) resolve({ likes: 9, dislikes: 1 });
    await flushPromises();
    feature.destroy();
});

test('thumbnail ratio bars render on the thumbnail with a text equivalent and clean teardown', () => {
    const documentRef = fakeTreeDocument();
    const card = documentRef.createElement('ytd-rich-item-renderer');
    const thumbnail = documentRef.createElement('ytd-thumbnail');
    const link = documentRef.createElement('a');
    link.href = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    card.append(thumbnail, link);
    documentRef.body.appendChild(card);
    class FakeIntersectionObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    const feature = createReturnDislikeCardsFeature({
        getProvider: () => ({
            _readCache: () => ({ likes: 9, dislikes: 1 }),
            _fetch: async () => { throw new Error('the cached result must render without a request'); }
        }),
        extractVideoIdFromUrl: (value) => new URL(value).searchParams.get('v'),
        documentRef,
        IntersectionObserverCtor: FakeIntersectionObserver,
        injectStyle: () => ({ remove() {} })
    });
    feature.init();

    feature._handleIntersections([{ target: card, isIntersecting: true }]);

    const bar = thumbnail.querySelector('.ytkit-ryd-card-bar');
    assert.ok(bar, 'the bar must attach inside the thumbnail it describes');
    assert.equal(bar.getAttribute('role'), 'img');
    assert.match(bar.getAttribute('aria-label'), /90% liked/);
    assert.equal(bar.title, bar.getAttribute('aria-label'));
    assert.equal(bar.querySelector('.ytkit-ryd-card-bar-fill').style.width, '90%');
    assert.equal(thumbnail.hasAttribute('data-ytkit-ryd-card-host'), true);
    assert.equal(card.dataset.ytkitRydCardState, 'cached');

    feature.destroy();
    assert.equal(thumbnail.querySelector('.ytkit-ryd-card-bar'), null);
    assert.equal(thumbnail.hasAttribute('data-ytkit-ryd-card-host'), false);
    assert.equal(card.dataset.ytkitRydCardState, undefined);
});

test('thumbnail ratio bar styling covers reduced motion and forced colors', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    assert.match(modSrc, /prefers-reduced-motion:reduce/);
    assert.match(modSrc, /forced-colors:active/);
});

test('Return Dislike uses the RYD API with rate-limit budget', () => {
    const block = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    assert.match(block, /returnyoutubedislikeapi\.com/,
        'returnDislike must query the RYD API');
    assert.match(block, /_budgetWindow|_BUDGET_PER_MIN/,
        'returnDislike must enforce a per-minute request budget');
});

test('Return Dislike guards against a stale video after the fetch await', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    for (const [label, src] of [['module', modSrc]]) {
        assert.match(src, /getVideoId\??\.?\(\)\s*!==\s*videoId/,
            `${label} _render must bail if the active video changed during the fetch await`);
    }
});

// ── Estimate confidence ─────────────────────────────────────────────────────
// The API returns `rawDislikes`, the votes actually observed, next to the
// extrapolated `dislikes`. A live probe on 2026-08-11 read 10,831 observed
// against 6,267,301 estimated, a ~578x multiplier the pill gave the reader no
// way to see. Surfacing the sample turns the "est." disclaimer into something
// quantitative without ever claiming a statistical confidence interval.

const { sampleConfidence, SAMPLE_BANDS } = require('../../extension/features/return-dislike/index.js');

test('sample confidence bands are explicit, ordered, and frozen', () => {
    assert.ok(Object.isFrozen(SAMPLE_BANDS), 'the band list should be frozen');
    SAMPLE_BANDS.forEach(band => assert.ok(Object.isFrozen(band), 'each band should be frozen'));
    assert.deepEqual(
        SAMPLE_BANDS.map(band => [band.minSample, band.confidence]),
        [[500, 'high'], [50, 'medium']],
        'the bands should stay where the UI copy was written for them');
});

test('sample confidence grades on the sample size, not the estimate', () => {
    assert.equal(sampleConfidence(10831), 'high', 'the live-probe sample is a strong one');
    assert.equal(sampleConfidence(500), 'high');
    assert.equal(sampleConfidence(499), 'medium');
    assert.equal(sampleConfidence(50), 'medium');
    assert.equal(sampleConfidence(49), 'low');
    assert.equal(sampleConfidence(0), 'low', 'no observed votes is the weakest evidence, not unknown');
});

test('a missing sample is unknown rather than a bad grade', () => {
    // Entries cached before this shipped carry no rawDislikes at all, and a
    // cached video must not be smeared as low-confidence for that.
    assert.equal(sampleConfidence(undefined), 'unknown');
    assert.equal(sampleConfidence(null), 'unknown');
    assert.equal(sampleConfidence('nonsense'), 'unknown');
    assert.equal(sampleConfidence(-5), 'unknown', 'a negative sample is not a real one');
});

test('a thin sample is marked by shape, not colour alone', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');

    assert.match(modSrc, /\[data-confidence="low"\]\{[^}]*text-decoration:underline dotted/,
        'a colour-only signal is invisible in forced-colors and to colour-blind readers');
    assert.match(modSrc, /html:not\(\[dark\]\) \.ytkit-ryd-estimate\[data-confidence="low"\]/,
        'the low-confidence treatment needs a light-theme lane like its siblings');
});

test('archived 2022 counts show only as a whole numeric pair', () => {
    const { archivedCounts } = require('../../extension/features/return-dislike/index.js');
    assert.deepEqual(archivedCounts({ archivedLikes: 10, archivedDislikes: 0 }), { archivedLikes: 10, archivedDislikes: 0 });
    for (const record of [
        { archivedLikes: 10 },
        { archivedDislikes: 3 },
        { archivedLikes: '10', archivedDislikes: 3 },
        { archivedLikes: null, archivedDislikes: 3 },
        { archivedLikes: 10, archivedDislikes: -1 },
        { archivedLikes: Number.NaN, archivedDislikes: 3 },
        { likes: 9, dislikes: 12 },
        null
    ]) {
        assert.equal(archivedCounts(record), null, JSON.stringify(record));
    }
});
