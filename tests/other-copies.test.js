'use strict';

// SponsorBlock, DeArrow or Return YouTube Dislike installed next to Astra:
// Astra's own version stands by while the other one is working in the page.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createOtherCopies, OTHER_COPIES_STORAGE_KEY } = require('../extension/features/other-copies');
const { loadDeclarations } = require('./helpers/monolith');
const schema = require('../extension/core/settings-schema.js');

const COPY_IDS = ['sponsorBlock', 'deArrow', 'returnDislike'];

// A page that holds the elements named in `marks`.
function withPage(marks, run) {
    const original = globalThis.document;
    globalThis.document = {
        querySelector: (selector) => (selector.split(', ').some((part) => marks.has(part)) ? {} : null)
    };
    try { return run(); } finally { globalThis.document = original; }
}

function build(stored = null, extra = {}) {
    const store = new Map(stored ? [[OTHER_COPIES_STORAGE_KEY, stored]] : []);
    const queue = [];
    const found = [];
    const decided = [];
    const copies = createOtherCopies({
        read: (key, fallback) => store.get(key) ?? fallback,
        write: (key, value) => store.set(key, structuredClone(value)),
        defer: (run) => queue.push(run),
        onFound: (ids) => found.push(ids),
        onChange: (ids) => decided.push(ids),
        ...extra
    });
    return { copies, store, found, decided, flush: () => { while (queue.length) queue.shift()(); } };
}

const MARKS = {
    sponsorBlock: ['#sbCategoryColorStyle', '#previewbar'],
    deArrow: ['style.cb-css', '.cbCustomTitle', '.cbCustomThumbnailCanvas'],
    returnDislike: ['#ryd-bar-container', '#return-youtube-dislike-bar-container']
};

test('each of the three is recognized by any one thing it puts in the page', () => {
    for (const [id, marks] of Object.entries(MARKS)) {
        for (const mark of marks) {
            const { copies } = build();
            withPage(new Set([mark]), () => {
                for (const other of Object.keys(MARKS)) {
                    assert.equal(copies.isStandingBy(other), other === id, `${mark} is about ${id}, asked for ${other}`);
                }
                assert.ok(copies.selector.split(', ').includes(mark), 'and the page watch listens for it');
            });
        }
    }
});

test('nothing stands by on a page without another copy, or for any other feature', () => {
    const { copies, found, flush } = build();
    withPage(new Set(), () => {
        copies.look();
        flush();
        for (const id of [...Object.keys(MARKS), 'hideShorts', 'toString', undefined]) {
            assert.equal(copies.isStandingBy(id), false, String(id));
        }
    });
    assert.deepEqual(found, []);
});

test('a copy stays recognized while the page swaps its content, and is reported once', () => {
    const { copies, found, flush } = build();
    withPage(new Set(['#previewbar', '#ryd-bar-container']), () => copies.look());
    withPage(new Set(), () => {
        assert.equal(copies.isStandingBy('sponsorBlock'), true, 'leaving the watch page takes the bar away, not the extension');
        copies.look();
        assert.deepEqual(found, [], 'the report waits, so it never runs inside a feature that is starting');
        flush();
        copies.look();
        flush();
    });
    assert.deepEqual(found, [['sponsorBlock', 'returnDislike']]);
});

test('the choice to use Astra\'s anyway is kept, and can be taken back', () => {
    const page = new Set(['#previewbar', 'style.cb-css']);
    const first = build();
    withPage(page, () => {
        first.copies.useAstra(['sponsorBlock'], true);
        assert.equal(first.copies.isStandingBy('sponsorBlock'), false);
        assert.equal(first.copies.isFound('sponsorBlock'), true, 'the row can still say both are running');
        assert.equal(first.copies.isStandingBy('deArrow'), true, 'the choice is per feature');
    });
    assert.deepEqual(first.decided, [['sponsorBlock']], 'the feature is started right away');

    const next = build(first.store.get(OTHER_COPIES_STORAGE_KEY));
    withPage(page, () => {
        assert.equal(next.copies.isStandingBy('sponsorBlock'), false, 'and it holds after a reload');
        next.copies.useAstra(['sponsorBlock'], false);
        assert.equal(next.copies.isStandingBy('sponsorBlock'), true);
    });
});

test('each copy is announced once, ever', () => {
    const first = build();
    assert.deepEqual(first.copies.takeUntold(['deArrow']), ['deArrow']);
    assert.deepEqual(first.copies.takeUntold(['deArrow', 'sponsorBlock']), ['sponsorBlock']);
    const next = build(first.store.get(OTHER_COPIES_STORAGE_KEY));
    assert.deepEqual(next.copies.takeUntold(['deArrow', 'sponsorBlock']), []);
});

test('a damaged saved choice is ignored', () => {
    for (const stored of [{ keep: 'deArrow', told: 5 }, { keep: ['nope', null] }, 'x', 7]) {
        const { copies } = build(stored);
        withPage(new Set(['style.cb-css']), () => assert.equal(copies.isStandingBy('deArrow'), true));
    }
});

test('no feature starts while its other copy is working', () => {
    const standing = new Set(['deArrow']);
    const globals = {
        YTKitFeatures: { otherCopies: { current: { isStandingBy: (id) => standing.has(id) } } },
        isRetiredCommentFeature: () => false,
        isFeatureEnabledInSettings: (feature, settings) => settings[feature.id] === true,
        getFeatureDisableNotice: () => null,
        updateFeatureHealth() {},
        settleFeatureInitOutcome() {},
        appState: { settings: {}, currentPage: 'watch' }
    };
    const { shouldFeatureBeActive, initFeatureLifecycle } = loadDeclarations(['shouldFeatureBeActive', 'initFeatureLifecycle'], globals);
    let started = 0;
    const feature = { id: 'deArrow', init() { started += 1; } };

    assert.equal(shouldFeatureBeActive(feature, { deArrow: true }, 'watch'), false);
    assert.equal(initFeatureLifecycle(feature, 'panel'), false, 'the settings panel starts features on its own');
    assert.equal(started, 0);
    assert.ok(!feature._initialized);

    standing.clear();
    assert.equal(shouldFeatureBeActive(feature, { deArrow: true }, 'watch'), true);
    initFeatureLifecycle(feature, 'panel');
    assert.equal(started, 1);
});

// The page side: what happens when a copy turns up. `running` are the
// features that have started.
function watch(settings, running = Object.keys(settings).filter((id) => settings[id])) {
    const toasts = [];
    const rules = [];
    const live = new Set(running);
    let redraws = 0;
    let handlers;
    const module = {
        current: null,
        start(options) {
            handlers = options;
            const real = createOtherCopies({ ...options, defer: () => {} });
            return { ...real, isStandingBy: (id) => COPY_IDS.includes(id) && !module.keeping, useAstra(ids, on) { module.kept = [ids, on]; } };
        }
    };
    const { startOtherCopiesWatch } = loadDeclarations(['startOtherCopiesWatch'], {
        YTKitFeatures: { otherCopies: module },
        __YTKIT_SETTINGS_SCHEMA__: schema,
        appState: { settings },
        shouldFeatureBeActive: (feature) => settings[feature.id] === true && (module.keeping === true || !COPY_IDS.includes(feature.id)),
        safeInitFeature: (feature) => live.add(feature.id),
        safeDestroyFeature: (feature) => live.delete(feature.id),
        updateAllToggleStates: () => { redraws += 1; },
        storageReadJSON: () => null,
        storageWriteJSON() {},
        isFeatureEnabledInSettings: (feature, current) => current[feature.id] === true,
        getFeatureById: (id) => ({ id }),
        formatLocale: () => 'en',
        t: (_key, fallback) => fallback,
        showToast: (message, color, options) => toasts.push({ message, color, options }),
        addScopedMutationRule: (id, selector) => rules.push([id, selector])
    });
    startOtherCopiesWatch();
    return { module, handlers, rules, toasts, running: () => [...live], redraws: () => redraws };
}

test('when a copy turns up, Astra\'s version stops and says so once with a way back', () => {
    const page = watch({ sponsorBlock: true, returnDislike: true, deArrow: false });
    assert.equal(page.rules.length, 1);
    assert.match(page.rules[0][1], /#previewbar/, 'the page is watched for the marks');

    page.handlers.onFound(['sponsorBlock', 'deArrow', 'returnDislike']);
    assert.deepEqual(page.running(), [], 'the running features are stopped');
    assert.equal(page.redraws(), 1, 'an open panel says so');
    assert.equal(page.toasts.length, 1);
    assert.equal(page.toasts[0].message, 'Also installed: SponsorBlock, Return YouTube Dislike. Astra\'s own version is standing by.',
        'a feature that was off is not mentioned');
    page.toasts[0].options.action.onClick();
    assert.deepEqual([[...page.module.kept[0]], page.module.kept[1]], [['sponsorBlock', 'returnDislike'], true]);

    page.handlers.onFound(['sponsorBlock']);
    assert.equal(page.toasts.length, 1, 'the next page load stays quiet');
});

test('only the features concerned stop and start', () => {
    const settings = { sponsorBlock: true, returnDislike: true, deArrow: false, crashedThreeTimes: true, waitsForFirstPaint: true };
    const page = watch(settings, ['sponsorBlock', 'returnDislike']);
    page.handlers.onFound(['sponsorBlock', 'deArrow']);
    assert.deepEqual(page.running(), ['returnDislike']);

    page.module.keeping = true;
    page.handlers.onFound(['sponsorBlock']);
    assert.deepEqual(page.running(), ['returnDislike'], 'finding a copy never starts anything');
    page.handlers.onChange(['sponsorBlock', 'deArrow']);
    assert.deepEqual(page.running(), ['returnDislike', 'sponsorBlock'], 'one that is switched off stays off');

    page.module.keeping = false;
    page.handlers.onChange(['sponsorBlock']);
    assert.deepEqual(page.running(), ['returnDislike']);
});

test('no message when the user already chose to run both, or has Astra\'s switched off', () => {
    const both = watch({ sponsorBlock: true });
    both.module.keeping = true;
    both.handlers.onFound(['sponsorBlock']);
    assert.deepEqual(both.toasts, []);

    const off = watch({ sponsorBlock: false });
    off.handlers.onFound(['sponsorBlock']);
    assert.deepEqual(off.toasts, []);
});
