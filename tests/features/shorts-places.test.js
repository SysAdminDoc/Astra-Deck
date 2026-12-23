'use strict';

// Remove Shorts has one switch per place. Measured on 2026-12-23, signed out:
// Home and search serve Shorts shelves and single Shorts, a channel's Home tab
// a ytd-reel-shelf-renderer, the watch page both a shelf and single lockups in
// ytd-watch-next-secondary-results-renderer. A description that links to a
// Short holds the same kind of link inside ytd-text-inline-expander
// (watch?v=ECLRQQbIPjU), and hiding by link used to take the whole description.

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature, fakeNode, fakeTreeDocument } = require('../helpers/monolith');

const SUGGESTIONS = 'ytd-watch-next-secondary-results-renderer ';
const LINKS = 'a[href^="/shorts"]';

function shortsPage(pathname, settings = {}) {
    const row = (zone) => {
        const node = fakeNode({ tag: 'ytd-rich-item-renderer' });
        node.style = { display: '' };
        const link = { node, zone, closest: (selector) => (zone === 'sidebar' && /guide-renderer/.test(selector) ? node : null) };
        node.querySelector = (selector) => (selector === LINKS ? link : null);
        return { node, link };
    };
    const rows = { feed: row('feed'), related: row('related'), description: row('description'), sidebar: row('sidebar') };
    const onWatch = pathname.startsWith('/watch');
    const links = [onWatch ? rows.description : rows.feed, onWatch ? rows.related : null, rows.sidebar]
        .filter(Boolean).map((entry) => entry.link);
    const nodes = Object.values(rows).map((entry) => entry.node);

    const location = { pathname };
    const document = fakeTreeDocument((selector) => {
        if (selector === '[data-ytkit-shorts-hidden]') return nodes.filter((node) => node.dataset.ytkitShortsHidden);
        if (selector === LINKS) return links;
        if (selector === SUGGESTIONS + LINKS) return links.filter((link) => link.zone === 'related');
        return [];
    });
    const body = new Set();
    document.body = {
        toggleAttribute: (name, on) => (on ? body.add(name) : body.delete(name)),
        removeAttribute: (name) => body.delete(name),
    };

    const appState = { settings: { removeAllShorts: true, ...settings } };
    const rules = { mutation: null, navigate: null };
    let css = '';
    const shared = {
        document,
        appState,
        location,
        window: { location },
        HTMLElement: Object,
        isWatchPagePath: () => location.pathname.startsWith('/watch'),
        findShortsHideTarget: (link) => link.node,
        getFeatureName: () => 'Remove Shorts',
        applyHideAttribution: () => {},
        addMutationRule: (_id, rule) => { rules.mutation = rule; },
        removeMutationRule: () => { rules.mutation = null; },
        addNavigateRule: (_id, rule) => { rules.navigate = rule; },
        removeNavigateRule: () => { rules.navigate = null; },
        injectStyle: (text) => { css = text; return { remove() { css = ''; } }; },
    };
    const feature = loadFeature('removeAllShorts', shared);
    feature.init();
    return {
        feature,
        rules,
        css: () => css,
        hidden: (zone) => rows[zone].node.style.display === 'none',
        shelvesShown: () => body.has('data-ytkit-shorts-shown'),
        // What the panel does: save the value, then run the row's own hook.
        flip(id, value) {
            appState.settings[id] = value;
            const rowFeature = loadFeature(id, { getFeatureById: (name) => (name === 'removeAllShorts' ? feature : null) });
            rowFeature[value ? 'init' : 'destroy']();
        },
        go(path) { location.pathname = path; rules.navigate(); },
    };
}

const PLACES = [
    { id: 'hideShortsOnHome', path: '/', normally: true },
    { id: 'hideShortsInSubscriptions', path: '/feed/subscriptions', normally: true },
    { id: 'hideShortsInSearch', path: '/results', normally: false },
    { id: 'hideShortsBesideVideos', path: '/watch', normally: true, zone: 'related' },
];

for (const { id, path, normally, zone = 'feed' } of PLACES) {
    test(`${id}: ${path} without a saved choice works as it did before the switch existed`, () => {
        const page = shortsPage(path);
        assert.equal(page.hidden(zone), normally);
        assert.equal(page.shelvesShown(), !normally);
    });

    test(`${id} decides ${path} by itself, on the open page`, () => {
        const page = shortsPage(path, { [id]: true });
        assert.equal(page.hidden(zone), true);
        page.flip(id, false);
        assert.equal(page.hidden(zone), false, 'switching it off gives the cards back at once');
        assert.equal(page.shelvesShown(), true);
        page.rules.mutation();
        assert.equal(page.hidden(zone), false, 'and new cards on the page do not bring the hiding back');
        page.flip(id, true);
        assert.equal(page.hidden(zone), true);
        assert.equal(page.shelvesShown(), false);
    });

    test(`${id} off leaves every other place alone`, () => {
        const page = shortsPage(path, { [id]: false });
        for (const other of PLACES) {
            if (other.id === id || other.zone) continue;
            page.go(other.path);
            assert.equal(page.shelvesShown(), !other.normally, other.path);
        }
    });
}

test('a channel loses the shelf on its Home tab and nothing else', () => {
    for (const path of ['/@MKBHD', '/@MKBHD/shorts', '/channel/UCBJycsmduvYEL83R_U4JriQ', '/c/MKBHD/featured', '/user/marquesbrownlee']) {
        const page = shortsPage(path);
        assert.equal(page.shelvesShown(), false, `${path} hides the shelf`);
        assert.equal(page.hidden('feed'), false, `${path} keeps single Shorts`);
        page.flip('hideShortsOnChannels', false);
        assert.equal(page.shelvesShown(), true, `${path} shows the shelf`);
    }
});

test('a page with no switch of its own follows the main one', () => {
    const everywhereOff = Object.fromEntries([...PLACES.map(({ id }) => [id, false]), ['hideShortsOnChannels', false]]);
    const page = shortsPage('/feed/history', everywhereOff);
    assert.equal(page.hidden('feed'), true);
    assert.equal(page.shelvesShown(), false);
});

test('on a watch page only the suggestions are touched, never a description that links to a Short', () => {
    const page = shortsPage('/watch');
    page.rules.mutation();
    assert.equal(page.hidden('related'), true);
    assert.equal(page.hidden('description'), false);
});

test('the sidebar link goes on every page, also where Shorts are shown', () => {
    const page = shortsPage('/results');
    assert.equal(page.shelvesShown(), true);
    const sidebar = page.css().split(',').map((part) => part.trim()).filter((part) => part.includes('guide-entry-renderer'));
    assert.deepEqual(sidebar.map((part) => part.startsWith('ytd-')), [true, true],
        'neither rule may wait for the page to hide its Shorts');
    page.go('/');
    assert.equal(page.hidden('feed'), true);
    assert.equal(page.hidden('sidebar'), false, 'the stylesheet does it, so the scan leaves the entry unmarked');
});

test('moving on takes the hiding along only where it applies, and switching off clears up', () => {
    const page = shortsPage('/');
    assert.equal(page.hidden('feed'), true);
    page.go('/results');
    assert.equal(page.hidden('feed'), false);
    assert.equal(page.shelvesShown(), true);
    page.feature.destroy();
    assert.equal(page.shelvesShown(), false, 'the page mark goes with the feature');
    page.flip('hideShortsInSearch', true);
    assert.equal(page.hidden('feed'), false, 'a switch under a feature that is off does nothing');
});
