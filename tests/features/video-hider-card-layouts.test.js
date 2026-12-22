'use strict';

// YouTube's 2026-09-25 feed cards print counts and ages abbreviated ("1.1M",
// "6d ago"). Every view-count, age and lockup-duration read in Video Hider
// returned nothing on them, so the low-view, low-signal and duration filters
// passed every card while looking healthy. These tests drive the shipped
// extractors against markup trimmed from real captures of both layouts.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { selectorMatches, loadFeature } = require('../helpers/monolith');

require('../../extension/core/text-metrics.js');
require('../../extension/core/date-time.js');
const { createHideVideosFromHomeFeature } = require('../../extension/features/video-hider/index.js');
const { extractLoadedAgeMs } = require('../../extension/features/subscription-view/index.js');

const FIXTURES = path.join(__dirname, '..', 'fixtures');
const DAY_MS = 86_400_000;

const VOID_TAGS = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source']);

function decodeEntities(value) {
    return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** A dataset kept in the element's attributes, so `[data-x]` selectors see it. */
function datasetOver(attrs) {
    const name = key => 'data-' + String(key).replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    const has = key => typeof key === 'string' && Object.prototype.hasOwnProperty.call(attrs, name(key));
    return new Proxy({}, {
        get: (_target, key) => (has(key) ? attrs[name(key)] : undefined),
        set: (_target, key, value) => { attrs[name(key)] = String(value); return true; },
        has: (_target, key) => has(key),
        deleteProperty: (_target, key) => { delete attrs[name(key)]; return true; }
    });
}

/** An element over a parsed tree, enough for the extractors and for a
 *  feature that rewrites one element's text and attributes. */
function makeElement(tag, attrs, parent) {
    const element = {
        tag,
        tagName: tag.toUpperCase(),
        attrs,
        parent,
        children: [],
        dataset: datasetOver(attrs),
        get href() { return attrs.href; },
        get className() { return attrs.class || ''; },
        get title() { return attrs.title || ''; },
        set title(value) { attrs.title = String(value); },
        get childElementCount() { return this.children.filter(child => child.tag).length; },
        get ancestors() {
            const chain = [];
            for (let node = this.parent; node && node.tag !== '#root'; node = node.parent) chain.unshift(node);
            return chain;
        },
        get textContent() {
            return this.children.map(child => (child.tag ? child.textContent : child.text)).join('');
        },
        set textContent(value) {
            this.children = [{ text: String(value) }];
        },
        getAttribute(name) {
            return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
        },
        setAttribute(name, value) {
            attrs[name] = String(value);
        },
        hasAttribute(name) {
            return Object.prototype.hasOwnProperty.call(attrs, name);
        },
        matches(selector) {
            return selectorMatches(selector, this);
        },
        closest(selector) {
            for (let node = this; node && node.tag !== '#root'; node = node.parent) {
                if (selectorMatches(selector, node)) return node;
            }
            return null;
        },
        querySelectorAll(selector) {
            const found = [];
            const walk = (node) => {
                for (const child of node.children) {
                    if (!child.tag) continue;
                    if (selectorMatches(selector, child)) found.push(child);
                    walk(child);
                }
            };
            walk(this);
            return found;
        },
        querySelector(selector) {
            return this.querySelectorAll(selector)[0] || null;
        }
    };
    return element;
}

/** Parse trimmed capture markup. Unclosed tags simply nest, like a browser
 *  that never sees the end tag. */
function parseCard(html) {
    const root = makeElement('#root', {}, null);
    let current = root;
    const token = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g;
    for (const match of html.matchAll(token)) {
        if (match[1]) {
            let node = current;
            while (node && node.tag !== match[1].toLowerCase()) node = node.parent;
            if (node && node.parent) current = node.parent;
        } else if (match[2]) {
            const attrs = {};
            match[3].replace(/([^\s=>]+)(?:="([^"]*)")?/g, (_, name, value) => {
                attrs[name] = value === undefined ? '' : decodeEntities(value);
            });
            const node = makeElement(match[2].toLowerCase(), attrs, current);
            current.children.push(node);
            if (!VOID_TAGS.has(node.tag)) current = node;
        } else if (match[4]) {
            current.children.push({ text: decodeEntities(match[4]) });
        }
    }
    const card = root.children.find(child => child.tag);
    assert.ok(card, 'fixture block must hold an element');
    return card;
}

/** Fixture blocks keyed by their comment label. */
function fixtureBlocks(file) {
    const html = fs.readFileSync(path.join(FIXTURES, file), 'utf8');
    const blocks = {};
    const marker = /<!--\s*([^>]*?)\s*-->/g;
    // Empty <!----> markers are Polymer's, inside cards; only labels split.
    const marks = [...html.matchAll(marker)].filter(mark => mark[1]);
    marks.forEach((mark, index) => {
        const end = index + 1 < marks.length ? marks[index + 1].index : html.length;
        const body = html.slice(mark.index + mark[0].length, end).trim();
        if (body) blocks[mark[1]] = body;
    });
    return blocks;
}

const CURRENT = fixtureBlocks('feed-card-layouts-2026-10.html');
const OLD_LOCKUPS = fixtureBlocks('watch-sidebar-lockup-cards.html');

// The search layout before 2026-09-25 is the same renderer with the words
// spelled out, so the old fixture is the current capture with them restored.
const OLD_SEARCH = CURRENT['search: video']
    .replace('>193K<', '>193K views<')
    .replace('>1d ago<', '>1 day ago<');

const cards = {
    channelLockup: () => parseCard(CURRENT['lockup: channel videos grid']),
    sidebarLockup: () => parseCard(CURRENT['lockup: watch sidebar']),
    searchVideo: () => parseCard(CURRENT['search: video']),
    searchLive: () => parseCard(CURRENT['search: live']),
    oldLockup: () => parseCard(OLD_LOCKUPS['sidebar recommendation 1']),
    oldSearch: () => parseCard(OLD_SEARCH)
};

function feature(settings = {}, deps = {}) {
    return createHideVideosFromHomeFeature({ appState: { settings }, ...deps });
}

test('the fixtures really are the two layouts', () => {
    assert.match(cards.searchVideo().querySelector('#metadata-line').textContent, /193K\s*1d ago/);
    assert.doesNotMatch(cards.searchVideo().textContent, /\bviews\b/);
    assert.match(cards.oldLockup().textContent, /1\.2M views/);
    assert.match(cards.oldLockup().textContent, /10 months ago/);
    assert.match(cards.oldSearch().textContent, /193K views/);
});

test('view counts read on the current and the previous card layouts', () => {
    const hider = feature();
    assert.equal(hider._extractViewCount(cards.channelLockup()), 1_100_000);
    assert.equal(hider._extractViewCount(cards.sidebarLockup()), 412_000_000);
    assert.equal(hider._extractViewCount(cards.searchVideo()), 193_000);
    assert.equal(hider._extractViewCount(cards.searchLive()), 17_000);
    assert.equal(hider._extractViewCount(cards.oldLockup()), 1_200_000);
    assert.equal(hider._extractViewCount(cards.oldSearch()), 193_000);
});

test('a bare age next to a missing count is never read as views', () => {
    // "6d ago" is a bare-looking token once the count span is gone; the
    // whole-candidate rule has to keep it from becoming 6 views.
    const html = CURRENT['lockup: channel videos grid']
        .replace(/<span[^>]*aria-label="1\.1 million views"[^>]*>1\.1M<\/span>/, '');
    assert.notEqual(html, CURRENT['lockup: channel videos grid'], 'fixture edit must apply');
    assert.equal(feature()._extractViewCount(parseCard(html)), null);
});

test('durations read from lockup badges, search overlays and the old layout', () => {
    const hider = feature();
    assert.equal(hider._extractDuration(cards.channelLockup()), 5 * 60 + 8);
    assert.equal(hider._extractDuration(cards.sidebarLockup()), 4 * 60 + 25);
    assert.equal(hider._extractDuration(cards.searchVideo()), 3600 + 4 * 60 + 42);
    assert.equal(hider._extractDuration(cards.oldLockup()), 35 * 60 + 41);
    assert.equal(hider._extractDuration(cards.searchLive()), 0);

    // The search overlay holds its time twice, and Danish, Finnish and
    // Indonesian pages write it with dots (live, 2026-12-22). Neither was read.
    for (const [drawn, seconds] of [['7:037:03', 423], ['1.04.42', 3882], ['18.4018.40', 1120]]) {
        const html = CURRENT['search: video'].replace('1:04:42', drawn);
        assert.notEqual(html, CURRENT['search: video'], 'fixture edit must apply');
        assert.equal(hider._extractDuration(parseCard(html)), seconds, drawn);
    }
});

test('a real duration badge wins over a clock-like title label', () => {
    // The colon-in-aria-label fallback used to be one arm of a single
    // querySelector, so whichever matched first in the document won.
    const html = CURRENT['lockup: channel videos grid']
        .replace('<a href="/watch?v=ONAuUyml0yI" class="ytLockupViewModelContentImage">',
            '<span aria-label="Starts at 12:30"></span><a href="/watch?v=ONAuUyml0yI" class="ytLockupViewModelContentImage">');
    assert.notEqual(html, CURRENT['lockup: channel videos grid'], 'fixture edit must apply');
    assert.equal(feature()._extractDuration(parseCard(html)), 5 * 60 + 8);
});

test('upload ages read from abbreviated rows and their aria-labels', () => {
    const hider = feature();
    const ageDays = card => hider._extractVideoMetadata(card).ageDays;
    assert.equal(ageDays(cards.channelLockup()), 6);
    assert.equal(ageDays(cards.searchVideo()), 1);
    assert.equal(ageDays(cards.oldSearch()), 1);
    const sidebar = ageDays(cards.sidebarLockup());
    assert.ok(sidebar >= 17 * 365 && sidebar <= 17 * 366 + 1, `17 years ago read as ${sidebar} days`);
    const old = ageDays(cards.oldLockup());
    assert.ok(old >= 300 && old <= 310, `10 months ago read as ${old} days`);
});

test('lockup titles read as their visible text', () => {
    const hider = feature();
    assert.equal(hider._extractTitle(cards.channelLockup()), "we're trying something new...");
    assert.equal(hider._extractTitle(cards.sidebarLockup()), 'daryl hall & john oates - maneater (official video)');
    assert.equal(hider._extractTitle(cards.oldLockup()), 'why the dating crisis is just natural selection');
    assert.match(hider._extractTitle(cards.searchVideo()), /^cozy autumn music/);
    // Home's Shorts shelf wraps this same lockup in a rich item.
    const shorts = parseCard(`<ytd-rich-item-renderer>${CURRENT['shorts: search shelf lockup']}</ytd-rich-item-renderer>`);
    assert.match(hider._extractTitle(shorts), /^woodworking tips and tricks #diy/);
});

test('title keywords hide lockup cards on every surface', () => {
    const hider = feature({ hideVideosKeywordFilter: 'something new, maneater, cozy autumn, dating crisis' });
    for (const [label, make] of Object.entries(cards)) {
        if (label === 'searchLive' || label === 'oldSearch') continue;
        const card = make();
        assert.equal(hider._shouldHide(card), true, `${label} must hide on a title keyword`);
        assert.equal(card.dataset.ytkitFilterReason, 'keyword', label);
    }
    const unrelated = feature({ hideVideosKeywordFilter: 'minutes' });
    assert.equal(unrelated._shouldHide(cards.channelLockup()), false,
        'the duration in the title aria-label is not part of the title');
});

test('Hide Mixes hides a real Mix but not a plain video linked into a radio', () => {
    const hider = feature({ hideVideosHideMixes: true });
    const mix = parseCard(CURRENT['lockup: watch sidebar mix']);
    const radioVideo = parseCard(CURRENT['lockup: watch sidebar radio-linked video']);
    assert.match(radioVideo.querySelector('a').getAttribute('href'), /start_radio=1/, 'fixture really is radio-linked');
    assert.equal(hider._extractVideoMetadata(radioVideo).isMix, false);
    assert.equal(hider._extractVideoMetadata(cards.sidebarLockup()).isMix, false);
    assert.deepEqual(hider._matchesMetadataFilters(radioVideo), { hide: false, reason: '' });
    assert.equal(hider._extractVideoMetadata(mix).isMix, true);
    assert.deepEqual(hider._matchesMetadataFilters(mix), { hide: true, reason: 'mix' });
});

test('type filters never read the title or the channel name', () => {
    const typeWords = 'how to mix audio for a free movie premiere live';
    const search = parseCard(CURRENT['search: video']
        .replaceAll('cozy autumn music 🍂 lofi beats to study / relax to', typeWords)
        .replaceAll('Lofi Girl', 'Film Theory Premieres Live'));
    const sidebar = parseCard(CURRENT['lockup: watch sidebar']
        .replace('>Daryl Hall &amp; John Oates<', '>Film Theory Live Mix Premiere<'));
    assert.match(search.querySelector('#meta').textContent, /mix audio/, 'the title really sits inside #meta');
    assert.match(sidebar.querySelector('yt-content-metadata-view-model').textContent, /Film Theory/);

    const hider = feature({ hideVideosHideMixes: true, hideVideosHideMovies: true, hideVideosHideUpcoming: true, hideVideosHideLive: true });
    for (const card of [search, sidebar]) {
        const metadata = hider._extractVideoMetadata(card);
        assert.deepEqual(
            { isMix: metadata.isMix, isMovie: metadata.isMovie, isUpcoming: metadata.isUpcoming, isLive: metadata.isLive },
            { isMix: false, isMovie: false, isUpcoming: false, isLive: false });
        assert.deepEqual(hider._matchesMetadataFilters(card), { hide: false, reason: '' });
    }
    // The age and view rows after the byline still read.
    assert.equal(hider._extractVideoMetadata(sidebar).ageDays > 6000, true);

    // The title also rides on aria-labels, where a substring marker caught it.
    const liveTitle = parseCard(CURRENT['lockup: watch sidebar']
        .replaceAll('Daryl Hall &amp; John Oates - Maneater (Official Video)', 'Billie Jean (Live) Members Only Alive'));
    assert.ok(liveTitle.querySelectorAll('[aria-label]').some((node) => node.getAttribute('aria-label').includes('(Live)')),
        'the title really sits on an aria-label');
    assert.equal(hider._extractVideoMetadata(liveTitle).isLive, false);
    assert.equal(hider._extractVideoMetadata(liveTitle).isMembersOnly, null);
    assert.equal(hider._extractVideoMetadata(cards.searchLive()).isLive, true, 'the LIVE badge still reads');
});

test('Subscriptions hides live and streamed lockups by their badge and date row', () => {
    const { createSubscriptionGroupsFeature } = require('../../extension/features/subscription-groups/index.js');
    const withClassList = (card) => {
        const classes = new Set();
        card.classList = { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) };
        return card;
    };
    const liveNow = withClassList(parseCard(CURRENT['lockup: channel live tab, live now']));
    const streamed = withClassList(parseCard(CURRENT['lockup: channel live tab, streamed']));
    const plain = withClassList(cards.channelLockup());
    const capsTitle = withClassList(parseCard(CURRENT['lockup: channel videos grid']
        .replaceAll("We're trying something new...", 'LIVE REACTION TO THE DELIVERY')));
    const streamedChannel = withClassList(parseCard(CURRENT['lockup: watch sidebar']
        .replace('>Daryl Hall &amp; John Oates<', '>Streamed Gaming<')));
    assert.ok(capsTitle.textContent.includes('LIVE REACTION'), 'fixture title really was replaced');
    // Older ytd-video-renderer cards: their #meta holds the title and channel too.
    const oldChannel = parseCard(CURRENT['search: video']).querySelector('ytd-channel-name').textContent.trim();
    const oldTitled = withClassList(parseCard(CURRENT['search: video'].replace(/cozy autumn music/g, 'Streamed highlights: cozy autumn music')));
    const oldChannelNamed = withClassList(parseCard(CURRENT['search: video'].split(oldChannel).join('Streamed Gaming')));
    const oldStreamed = withClassList(parseCard(CURRENT['search: video'].replace(/(<div id="metadata-line"[^>]*>)/, '$1<span>Streamed 2 years ago</span>')));
    assert.ok(oldTitled.textContent.includes('Streamed highlights') && oldChannelNamed.textContent.includes('Streamed Gaming'));
    assert.match(oldStreamed.querySelector('#metadata-line').textContent, /Streamed 2 years ago/, 'fixture date line really was replaced');

    const all = [liveNow, streamed, plain, capsTitle, streamedChannel, oldTitled, oldChannelNamed, oldStreamed];
    const originalDocument = globalThis.document;
    globalThis.document = { querySelectorAll: () => all };
    try {
        const feature = createSubscriptionGroupsFeature({
            appState: { settings: { subscriptionFilterLive: true, subscriptionFilterStreamed: true } }
        });
        feature._runCardBatch = (label, list, callback) => list.forEach(callback);
        feature._applyContentTypeFilter();
    } finally {
        globalThis.document = originalDocument;
    }
    const hidden = (card) => card.classList.contains('ytkit-sub-hidden-by-type');
    assert.equal(hidden(liveNow), true, 'the LIVE badge has no aria-label on lockups');
    assert.equal(hidden(streamed), true, '"Streamed 4y ago" sits in the lockup row');
    assert.equal(hidden(plain), false);
    assert.equal(hidden(capsTitle), false, 'an all-caps LIVE in the title is not a live badge');
    assert.equal(hidden(streamedChannel), false, 'the channel row is not the date row');
    assert.equal(hidden(oldTitled), false, 'an older card\'s title is not its date line');
    assert.equal(hidden(oldChannelNamed), false, 'nor is its channel name');
    assert.equal(hidden(oldStreamed), true, 'an older card that was streamed still hides');

    assert.equal(createHideVideosFromHomeFeature({ appState: { settings: {} } })._extractVideoMetadata(liveNow).isLive, true);
});

test('the shared parsers accept the 2026-09 spellings', () => {
    const { parseCompactCount, parseRelativeYouTubeAge } = globalThis.YTKitCore;
    assert.equal(parseCompactCount('186 thousand views'), 186_000);
    assert.equal(parseCompactCount('1.2 billion views'), 1_200_000_000);
    assert.equal(parseCompactCount('57M', null, { allowBare: true }), 57_000_000);
    assert.equal(parseCompactCount('4y ago', null, { allowBare: true }), null);
    const now = new Date(2026, 9, 6, 12);
    assert.equal(parseRelativeYouTubeAge('4y ago', now).unit, 'year');
    assert.equal(parseRelativeYouTubeAge('1mo ago', now).unit, 'month');
    assert.equal(parseRelativeYouTubeAge('3m ago', now).unit, 'minute');
    assert.equal(parseRelativeYouTubeAge('6d ago', now).date.getTime(), now.getTime() - 6 * DAY_MS);
    assert.equal(parseRelativeYouTubeAge('1.1M 6d ago', now).unit, 'day');
    assert.equal(parseRelativeYouTubeAge('1.1M views', now), null);
});

test('low-view and low-signal filters act on the current layout', () => {
    const lowView = feature({ hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 1_000_000 });
    assert.deepEqual(lowView._matchesMetadataFilters(cards.searchVideo()), { hide: true, reason: 'low-view' });
    assert.equal(lowView._matchesMetadataFilters(cards.channelLockup()).hide, false);

    const lowSignal = feature({
        hideVideosLowSignalFilter: true,
        hideVideosLowSignalMinViews: 2_000_000,
        hideVideosLowSignalMinAgeDays: 3
    });
    assert.deepEqual(lowSignal._matchesMetadataFilters(cards.channelLockup()), { hide: true, reason: 'low-signal' });
    assert.equal(lowSignal._matchesMetadataFilters(cards.searchVideo()).hide, false, '1 day old is under the age floor');
});

test('feature health reports a page of cards whose filter inputs cannot be read', () => {
    const calls = [];
    let route = '/results';
    const hider = feature(
        { hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 1000, hideVideosDurationFilter: 2 },
        { setFeatureHealth: (id, patch) => calls.push({ id, ...patch }), getCurrentPath: () => route }
    );
    const blank = () => parseCard('<ytd-video-renderer><a id="video-title" href="/watch?v=abcdefghijk">Untitled</a><div id="metadata-line"><span class="inline-metadata-item">Recommended for you</span></div></ytd-video-renderer>');

    for (let i = 0; i < 11; i += 1) hider._matchesMetadataFilters(blank());
    assert.equal(calls.length, 0, 'eleven cards are not a page yet');

    hider._matchesMetadataFilters(blank());
    assert.equal(calls.length, 1);
    assert.equal(calls[0].id, 'hideVideosFromHome');
    assert.equal(calls[0].status, 'degraded');
    assert.equal(calls[0].source, 'video-hider-inputs');
    assert.match(calls[0].lastError, /view counts or durations/);

    hider._matchesMetadataFilters(cards.searchVideo());
    assert.equal(calls.length, 2, 'a readable card clears the report');
    assert.equal(calls[1].status, 'initialized');
    assert.equal(calls[1].lastError, null);

    route = '/feed/subscriptions';
    for (let i = 0; i < 20; i += 1) hider._matchesMetadataFilters(cards.channelLockup());
    assert.equal(calls.length, 2, 'readable cards never report');
});

test('feature health counts cards, not re-checks of the same card', () => {
    const calls = [];
    const hider = feature(
        { hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 1000 },
        { setFeatureHealth: (...args) => calls.push(args), getCurrentPath: () => '/results' }
    );
    // A shelf card with no count is re-checked on every feed mutation.
    const shelf = parseCard('<ytd-video-renderer><a id="video-title" href="/watch?v=abcdefghijk">Untitled</a></ytd-video-renderer>');
    for (let i = 0; i < 30; i += 1) hider._matchesMetadataFilters(shelf);
    assert.equal(calls.length, 0, 'one unreadable card is not a page of them');
});

test('feature health clears its report once no filter needs the input', () => {
    const calls = [];
    const settings = { hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 1000 };
    const hider = createHideVideosFromHomeFeature({
        appState: { settings },
        setFeatureHealth: (id, patch) => calls.push(patch),
        getCurrentPath: () => '/results'
    });
    const blank = () => parseCard('<ytd-video-renderer><a id="video-title" href="/watch?v=abcdefghijk">Untitled</a></ytd-video-renderer>');
    for (let i = 0; i < 12; i += 1) hider._matchesMetadataFilters(blank());
    assert.equal(calls.at(-1).status, 'degraded');

    settings.hideVideosLowViewFilter = false;
    hider._matchesMetadataFilters(blank());
    assert.equal(calls.at(-1).status, 'initialized', 'a switched-off filter has nothing left to report');
    assert.equal(calls.at(-1).lastError, null);
    hider._matchesMetadataFilters(blank());
    assert.equal(calls.length, 2, 'and it says so once');
});

test('feature health holds its report while a card that needs no input goes by', () => {
    const calls = [];
    const hider = feature(
        { hideVideosDurationFilter: 2 },
        { setFeatureHealth: (id, patch) => calls.push(patch.status), getCurrentPath: () => '/results' }
    );
    const blank = () => parseCard('<ytd-video-renderer><a id="video-title" href="/watch?v=abcdefghijk">Untitled</a></ytd-video-renderer>');
    const short = () => parseCard('<ytd-video-renderer><a id="video-title" href="/shorts/abcdefghijk">A Short</a></ytd-video-renderer>');
    for (let i = 0; i < 12; i += 1) hider._matchesMetadataFilters(blank());
    hider._matchesMetadataFilters(short());
    hider._matchesMetadataFilters(blank());
    assert.equal(calls.includes('initialized'), false, 'a Short has no running time, which says nothing about the page');
    assert.equal(calls.at(-1), 'degraded');
});

test('feature health does not call a page of live streams unreadable', () => {
    // A channel's Live tab: every card counts watchers, not views, and has no
    // age. That is how live cards look, not a broken read.
    const calls = [];
    const hider = feature(
        { hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 1000, hideVideosLowSignalFilter: true },
        { setFeatureHealth: (id, patch) => calls.push(patch.status), getCurrentPath: () => '/@channel/streams' }
    );
    const live = () => parseCard(CURRENT['lockup: channel live tab, live now']);
    assert.equal(hider._extractVideoMetadata(live()).isLive, true);
    for (let i = 0; i < 15; i += 1) hider._matchesMetadataFilters(live());
    assert.deepEqual(calls, []);
});

test('feature health drops an input whose filter was switched off while another stays on', () => {
    const calls = [];
    const settings = { hideVideosLowViewFilter: true, hideVideosLowViewThreshold: 10, hideVideosDurationFilter: 2 };
    const hider = createHideVideosFromHomeFeature({
        appState: { settings },
        setFeatureHealth: (id, patch) => calls.push(patch),
        getCurrentPath: () => '/results'
    });
    const viewsOnly = () => parseCard('<ytd-video-renderer><a id="video-title" href="/watch?v=abcdefghijk">Untitled</a><div id="metadata-line"><span class="inline-metadata-item">1.2K views</span></div></ytd-video-renderer>');
    for (let i = 0; i < 12; i += 1) hider._matchesMetadataFilters(viewsOnly());
    assert.equal(calls.at(-1).status, 'degraded');
    assert.match(calls.at(-1).lastError, /durations/);

    settings.hideVideosDurationFilter = 0;
    hider._matchesMetadataFilters(viewsOnly());
    assert.equal(calls.at(-1).status, 'initialized', 'views still read, and nothing needs durations any more');
});

test('a channel-page lockup keeps its views and date row when a badge row follows', () => {
    // Channel pages print no byline, so the first row is the views and date.
    const html = CURRENT['lockup: channel videos grid'].replace('</div></yt-content-metadata-view-model>',
        '</div><div class="ytContentMetadataViewModelMetadataRow"><span class="ytAttributedStringHost ytContentMetadataViewModelMetadataText">New</span></div></yt-content-metadata-view-model>');
    const card = parseCard(html);
    assert.equal(card.querySelectorAll('.ytContentMetadataViewModelMetadataRow').length, 2, 'fixture really has two rows');
    const metadata = feature()._extractVideoMetadata(card);
    assert.equal(metadata.ageDays, 6);
    assert.equal(metadata.views, 1_100_000);
});

test('a live stream linked into a radio is live, not a Mix', () => {
    const card = parseCard(CURRENT['lockup: channel live tab, live now']
        .replaceAll('href="/watch?v=1-LpQekNa9g"', 'href="/watch?v=1-LpQekNa9g&amp;list=RD1-LpQekNa9g&amp;start_radio=1"'));
    assert.match(card.querySelector('a').getAttribute('href'), /start_radio=1/, 'fixture really is radio-linked');
    const metadata = feature()._extractVideoMetadata(card);
    assert.equal(metadata.isLive, true);
    assert.equal(metadata.isMix, false);
});

// Captured live on 2026-10-06 from a channel's Live tab. A 2026-09 upcoming
// lockup has no overlay-style or upcoming attribute: an "Upcoming" badge and a
// "Scheduled for" row are its only markers. No upcoming card was in a watch
// sidebar at capture time, so the radio link music sidebars use is added here.
function upcomingRadioCard() {
    return parseCard(CURRENT['lockup: channel live tab, upcoming']
        .replaceAll('href="/watch?v=dGSqblvgLIE"', 'href="/watch?v=dGSqblvgLIE&amp;list=RDdGSqblvgLIE&amp;start_radio=1"'));
}

test('an upcoming premiere linked into a radio is upcoming, not a Mix', () => {
    const card = upcomingRadioCard();
    assert.match(card.querySelector('a').getAttribute('href'), /start_radio=1/, 'fixture really is radio-linked');
    assert.equal(card.querySelector('[overlay-style], [data-upcoming], [is-upcoming]'), null,
        'the capture really has none of the old upcoming markers');
    const hider = feature({ hideVideosHideMixes: true });
    const metadata = hider._extractVideoMetadata(card);
    assert.equal(metadata.isUpcoming, true);
    assert.equal(metadata.isMix, false);
    assert.deepEqual(hider._matchesMetadataFilters(card), { hide: false, reason: '' });
});

test('Watch Feed keeps its button on an upcoming premiere linked into a radio', () => {
    const { loadFeature } = require('../helpers/monolith');
    // A vm context has no URL, and the collection check parses the href.
    const watchFeed = loadFeature('persistentQueue', {
        URL,
        YTKitCore: globalThis.YTKitCore,
        getVideoId: (value) => new URL(value, 'https://www.youtube.com').searchParams.get('v')
    });
    const data = watchFeed._extractCardData(upcomingRadioCard());
    assert.equal(data?.id, 'dGSqblvgLIE', 'an upcoming video is one video, so it gets the button');
    // The same check still drops a real Mix, so the case above can fail.
    assert.equal(watchFeed._extractCardData(parseCard(CURRENT['lockup: watch sidebar mix'])), null);
});

test('a new search starts a fresh count even though the path stays /results', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'features', 'video-hider', 'index.js'), 'utf8');
    const start = source.indexOf("addNavigateRule('hideVideosFromHomeNav'");
    assert.match(source.slice(start, start + 900), /this\._inputReadability = null;/);
});

test('feature health stays quiet when no filter needs a number', () => {
    const calls = [];
    const hider = feature({ hideVideosHideLive: true }, { setFeatureHealth: (...args) => calls.push(args) });
    const blank = parseCard('<ytd-video-renderer><a id="video-title">Untitled</a></ytd-video-renderer>');
    for (let i = 0; i < 30; i += 1) hider._matchesMetadataFilters(blank);
    assert.equal(calls.length, 0);
});

test('the shipped factory call hands Video Hider the feature-health setter', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('createHideVideosFromHomeFeature?.({');
    assert.ok(start > -1);
    assert.match(source.slice(start, source.indexOf('}) ||', start)), /\n\s*setFeatureHealth,\n/);
});

test('subscription sort reads the age off the lockup aria-label', () => {
    const now = Date.now();
    assert.equal(extractLoadedAgeMs(cards.channelLockup(), now), 6 * DAY_MS);
    assert.equal(extractLoadedAgeMs(cards.oldLockup(), now), 10 * 2_629_746_000);
});

// Video Age Color Coding prints "≈ Nov 24, 2026" over a card's "6d ago" and
// over the "6 days ago" on its label. Those were the only places the card
// gave its age or said "Streamed", so the age rules, the Subscriptions sort,
// the new-since-last-visit marker and the streamed filter all went blind on a
// card once its date was rewritten. The real writer rewrites these fixtures.
function withAbsoluteDate(card) {
    const colors = loadFeature('videoAgeColors', {
        document: { querySelectorAll: () => [] },
        location: { pathname: '/' },
        YTKitCore: globalThis.YTKitCore
    });
    const meta = card.querySelector(colors._META_SELECTOR);
    colors._decorateAbsoluteDate(meta);
    const date = card.querySelector('[data-ytkit-absolute-date]');
    assert.ok(date, 'the fixture date was rewritten');
    assert.match(date.textContent, /^≈ /);
    assert.equal(date.getAttribute('aria-label'), date.textContent, 'label and text both turn absolute');
    return card;
}

test('a date Video Age Color Coding turned absolute still gives Video Hider the age', () => {
    const hider = feature();
    const read = card => hider._extractVideoMetadata(card);
    assert.equal(read(withAbsoluteDate(cards.channelLockup())).ageDays, 6);
    assert.equal(read(withAbsoluteDate(cards.searchVideo())).ageDays, 1);
    assert.equal(read(withAbsoluteDate(cards.oldSearch())).ageDays, 1);
    const sidebar = read(withAbsoluteDate(cards.sidebarLockup())).ageDays;
    assert.ok(sidebar >= 17 * 365 && sidebar <= 17 * 366 + 1, `17 years ago read as ${sidebar} days`);
    const old = read(withAbsoluteDate(cards.oldLockup())).ageDays;
    assert.ok(old >= 300 && old <= 310, `10 months ago read as ${old} days`);
    // The year in the new date is not a view count.
    for (const name of ['channelLockup', 'searchVideo', 'sidebarLockup']) {
        assert.equal(read(withAbsoluteDate(cards[name]())).views, read(cards[name]()).views, name);
    }
});

test('the Subscriptions sort still reads an age Video Age Color Coding turned absolute', () => {
    const now = Date.now();
    assert.equal(extractLoadedAgeMs(withAbsoluteDate(cards.channelLockup()), now), 6 * DAY_MS);
    assert.equal(extractLoadedAgeMs(withAbsoluteDate(cards.oldLockup()), now), 10 * 2_629_746_000);
    assert.equal(extractLoadedAgeMs(withAbsoluteDate(cards.searchVideo()), now), extractLoadedAgeMs(cards.searchVideo(), now));
});

test('subscription groups still read the age and "Streamed" off a date turned absolute', () => {
    const { createSubscriptionGroupsFeature } = require('../../extension/features/subscription-groups/index.js');
    const withClassList = (card) => {
        const classes = new Set();
        card.classList = { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) };
        return card;
    };
    const streamed = withClassList(withAbsoluteDate(parseCard(CURRENT['lockup: channel live tab, streamed'])));
    const oldStreamed = withClassList(withAbsoluteDate(parseCard(CURRENT['search: video']
        .replace(/(<div id="metadata-line"[^>]*>)/, '$1<span>Streamed 2 years ago</span>'))));
    const plain = withClassList(withAbsoluteDate(cards.channelLockup()));
    const all = [streamed, oldStreamed, plain];

    const originalDocument = globalThis.document;
    globalThis.document = { querySelectorAll: () => all };
    let groups;
    try {
        groups = createSubscriptionGroupsFeature({
            appState: { settings: { subscriptionFilterStreamed: true } }
        });
        groups._runCardBatch = (label, list, callback) => list.forEach(callback);
        groups._applyContentTypeFilter();
    } finally {
        globalThis.document = originalDocument;
    }
    const hidden = card => card.classList.contains('ytkit-sub-hidden-by-type');
    assert.equal(hidden(streamed), true, 'a streamed lockup still hides');
    assert.equal(hidden(oldStreamed), true, 'and an older streamed card');
    assert.equal(hidden(plain), false);

    // The new-since-last-visit marker and the quiet-channel list.
    assert.equal(groups._extractCardAgeMs(groups._getCardMetaText(plain)), 6 * DAY_MS);
    const lastVisit = { UCchannel: Date.now() - 7 * DAY_MS };
    assert.equal(groups._isCardNewSinceLastVisit(plain, 'UCchannel', lastVisit), true, 'a 6 day old upload is new after a week away');
    assert.equal(groups._isCardNewSinceLastVisit(plain, 'UCchannel', { UCchannel: Date.now() - 2 * DAY_MS }), false);
});

// Watch-sidebar lockups name their channel only in their own view model, which
// ytkit-main.js reads and writes on the card. A live run identified 0 of 20
// sidebar cards, so a blocked channel showed under every video. These use the
// real tag format and the real record rules from ytkit.js.
const { describeLockupChannels, parseLockupChannels } = require('../../extension/core/feed-prefilter.js');
const { loadDeclarations } = require('../helpers/monolith');

const channelRules = loadDeclarations([
    'isPlainObject', 'YOUTUBE_CHANNEL_ID_PATTERN', 'YOUTUBE_CHANNEL_HANDLE_PATTERN',
    'normalizeChannelUrlCandidate', 'decodeChannelPathSegment', 'getChannelIdentityFromValue',
    'normalizeBlockedChannelRecord', 'getBlockedChannelIdentityKeys'
], { URL });

// Maneater's channel, as the live sidebar data named it.
const SIDEBAR_VIDEO = 'yRYFKcMa_Ek';
const SIDEBAR_CHANNEL = 'UCSRoN5Sxu5M-jc0JXt3E-xg';

/** A lockup view model in the shape the live watch sidebar used, 2026-10-06. */
function lockupViewModel(contentId, channels, contentType = 'LOCKUP_CONTENT_TYPE_VIDEO') {
    const tap = ({ id, handle }) => ({
        rendererContext: { commandContext: { onTap: { innertubeCommand: {
            commandMetadata: { webCommandMetadata: { url: handle ? `/${handle}` : `/channel/${id}` } },
            browseEndpoint: handle ? { browseId: id, canonicalBaseUrl: `/${handle}` } : { browseId: id }
        } } } }
    });
    const image = channels.length === 1
        ? { decoratedAvatarViewModel: tap(channels[0]) }
        : { avatarStackViewModel: { rendererContext: { commandContext: { onTap: { innertubeCommand: { showDialogCommand: {
            panelLoadingStrategy: { inlineContent: { dialogViewModel: { customContent: { listViewModel: {
                listItems: channels.map(channel => ({ listItemViewModel: tap(channel) }))
            } } } } }
        } } } } } } };
    return { contentId, contentType, metadata: { lockupMetadataViewModel: { image } } };
}

/** The real sidebar card from the fixture, tagged the way ytkit-main.js tags it. */
function sidebarCard(tag) {
    const html = CURRENT['lockup: watch sidebar'];
    return parseCard(tag ? html.replace('<yt-lockup-view-model ', `<yt-lockup-view-model data-ytkit-lockup-channels="${tag}" `) : html);
}

function channelHider({ blocked = [], allowed = [], settings = {} } = {}) {
    const storage = new Map([['ytkit-blocked-channels', blocked], ['ytkit-allowed-channels', allowed]]);
    const sanitize = list => list.map(channelRules.normalizeBlockedChannelRecord).filter(Boolean);
    const hider = feature(settings, {
        storageRead: (key, fallback) => (storage.has(key) ? storage.get(key) : fallback),
        storageWrite: (key, value) => storage.set(key, value),
        normalizeBlockedChannelRecord: channelRules.normalizeBlockedChannelRecord,
        getBlockedChannelIdentityKeys: channelRules.getBlockedChannelIdentityKeys,
        sanitizeImportedBlockedChannels: sanitize,
        sanitizeImportedAllowedChannels: sanitize,
        parseLockupChannels
    });
    return { hider, storage };
}

test('a sidebar lockup tag names each channel its data does, and nothing for a Mix', () => {
    const one = { id: SIDEBAR_CHANNEL };
    const handled = { id: 'UCX6OQ3DkcsbYNE6H8uQQuVA', handle: '@MrBeast' };
    assert.equal(describeLockupChannels(lockupViewModel(SIDEBAR_VIDEO, [one])), `${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`);
    assert.equal(describeLockupChannels(lockupViewModel(SIDEBAR_VIDEO, [handled])), `${SIDEBAR_VIDEO};UCX6OQ3DkcsbYNE6H8uQQuVA@MrBeast`);
    assert.equal(describeLockupChannels(lockupViewModel(SIDEBAR_VIDEO, [one, handled])),
        `${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL};UCX6OQ3DkcsbYNE6H8uQQuVA@MrBeast`, 'a collab names every channel');
    assert.equal(describeLockupChannels(lockupViewModel('RDdQw4w9WgXcQ', [one, handled], 'LOCKUP_CONTENT_TYPE_PLAYLIST')), '',
        'a Mix is not one channel\'s video');
    assert.equal(describeLockupChannels(null), '');

    assert.deepEqual(parseLockupChannels(`${SIDEBAR_VIDEO};UCX6OQ3DkcsbYNE6H8uQQuVA@MrBeast;junk;${SIDEBAR_CHANNEL}`), {
        videoId: SIDEBAR_VIDEO,
        channels: [{ channelId: 'UCX6OQ3DkcsbYNE6H8uQQuVA', handle: '@MrBeast' }, { channelId: SIDEBAR_CHANNEL, handle: '' }]
    });
    for (const bad of ['', `short;${SIDEBAR_CHANNEL}`, SIDEBAR_VIDEO, `${SIDEBAR_VIDEO};@MrBeast`]) {
        assert.equal(parseLockupChannels(bad), null, bad);
    }
});

test('a blocked channel hides in the watch sidebar by the id its card data names', () => {
    const { hider } = channelHider({ blocked: [{ channelId: SIDEBAR_CHANNEL, name: 'Daryl Hall & John Oates' }] });
    assert.equal(hider._shouldHide(sidebarCard('')), false, 'untagged, the card names no channel at all');
    const card = sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`);
    assert.equal(hider._shouldHide(card), true);
    assert.equal(card.dataset.ytkitFilterReason, 'blockedChannel');
    assert.equal(card.dataset.ytkitFilterChannel, 'Daryl Hall & John Oates', 'the byline names the hide');
    assert.equal(hider._shouldHide(sidebarCard(`dQw4w9WgXcQ;${SIDEBAR_CHANNEL}`)), false,
        'a tag left from another video on a reused card says nothing');

    const namesake = channelHider({ blocked: [{ channelId: 'UCuAXFkgsw1L7xaCfnd5JJOw', name: 'Daryl Hall & John Oates' }] });
    assert.equal(namesake.hider._shouldHide(sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`)), false,
        'another channel with the same name is not this one');
});

test('a channel blocked by its handle learns its id from a card that shows both', () => {
    // Feed cards link the handle, so that's what a block from one saved. The
    // sidebar names only the id.
    const { hider, storage } = channelHider({ blocked: [{ id: '@hallandoates', handle: '@hallandoates', name: 'Daryl Hall & John Oates' }] });
    assert.equal(hider._shouldHide(sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`)), false, 'nothing pairs them yet');

    const feedCard = parseCard(`<yt-lockup-view-model data-ytkit-lockup-channels="${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}">`
        + `<a href="/watch?v=${SIDEBAR_VIDEO}">Maneater</a><a href="/@hallandoates">Daryl Hall &amp; John Oates</a></yt-lockup-view-model>`);
    assert.equal(hider._shouldHide(feedCard), true, 'the feed card still hides by its handle');
    const [saved] = storage.get('ytkit-blocked-channels');
    assert.equal(saved.channelId, SIDEBAR_CHANNEL);
    assert.equal(saved.handle, '@hallandoates', 'the handle stays, search cards show only that');

    assert.equal(hider._shouldHide(sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`)), true);
});

test('the allowlist judges a sidebar card by its channel instead of letting it through', () => {
    const settings = { hideVideosChannelAllowlist: true };
    const { hider } = channelHider({ allowed: [{ channelId: SIDEBAR_CHANNEL, name: 'Daryl Hall & John Oates' }], settings });
    assert.equal(hider._shouldHide(sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`)), false);
    const other = channelHider({ allowed: [{ channelId: 'UCuAXFkgsw1L7xaCfnd5JJOw', name: 'Rick Astley' }], settings });
    const card = sidebarCard(`${SIDEBAR_VIDEO};${SIDEBAR_CHANNEL}`);
    assert.equal(other.hider._shouldHide(card), true);
    assert.equal(card.dataset.ytkitFilterReason, 'channelNotAllowed');
});

test('a saved channel keeps both its id and its handle', () => {
    const record = channelRules.normalizeBlockedChannelRecord({ id: '@hallandoates', handle: '@hallandoates', channelId: SIDEBAR_CHANNEL, name: 'x' });
    assert.equal(record.channelId, SIDEBAR_CHANNEL);
    assert.equal(record.handle, '@hallandoates');
    const keys = channelRules.getBlockedChannelIdentityKeys(record);
    assert.ok(keys.includes(`channel:${SIDEBAR_CHANNEL}`) && keys.includes('handle:@hallandoates'), keys.join(' '));
});
