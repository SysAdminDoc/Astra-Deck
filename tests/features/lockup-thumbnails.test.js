'use strict';

// Home, Subscriptions, channel grids and the watch sidebar draw each video as
// a yt-lockup-view-model whose picture is a.ytLockupViewModelContentImage >
// yt-thumbnail-view-model > img. Four thumbnail features only knew
// ytd-thumbnail, #thumbnail and yt-image, so they did nothing on those cards.
// YouTube also hands a drawn card another video by changing it in place, so
// what a feature did to the old video must not follow the card.

const test = require('node:test');
const assert = require('node:assert/strict');

const thumbnails = require('../../extension/core/youtube-thumbnails.js');
const { buildGrayscaleThumbnailsCss } = require('../../extension/features/theme-css/index.js');
const { loadFeature } = require('../helpers/monolith');
const { FakeElement, slot, recycle, feedDocument } = require('../helpers/feed-dom');

const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';
const rendered = (id) => `https://i.ytimg.com/vi/${id}/hq720.jpg?sqp=-oaymwEcCNAFEJQDSFXyq4qpAw4IARUAAIhCGAFwAcABBg&rs=AOn4CLB`;
const canonical = (id) => `https://i.ytimg.com/vi/${id}/hq720.jpg`;

/** The picture a 2026 lockup draws, inside the card's thumbnail link. */
function addPicture(card, src = '') {
    const view = card.querySelector('a.ytLockupViewModelContentImage')
        .appendChild(new FakeElement('yt-thumbnail-view-model', {
            class: 'ytThumbnailViewModelHost ytThumbnailViewModelAspectRatio16By9 ytThumbnailViewModelLarge'
        }));
    const img = view.appendChild(new FakeElement('div', { class: 'ytThumbnailViewModelImage' }))
        .appendChild(new FakeElement('img', src ? { src, class: 'ytCoreImageHost' } : { class: 'ytCoreImageHost' }));
    return { view, img };
}

function fireError(img) {
    for (const handler of img.listeners.error || []) handler({ type: 'error', target: img });
}

// ── Resolution Badge on Thumbnails ──────────────────────────────────────
function badgeFeature(page) {
    return loadFeature('videoResolutionBadge', { document: page.document });
}

test('a lockup card gets its resolution badge on the picture, not on the taller link', () => {
    const page = feedDocument();
    const card = page.grid.appendChild(slot(A));
    card.querySelector('a.ytLockupMetadataViewModelTitle').textContent = 'Iceland from above in 4K';
    const { view } = addPicture(card, rendered(A));
    const plain = page.grid.appendChild(slot(B));
    addPicture(plain, rendered(B));

    badgeFeature(page)._addBadges();
    const badges = page.body.querySelectorAll('.ytkit-res-badge');
    assert.equal(badges.length, 1, 'only the card whose title names a quality is badged');
    assert.equal(badges[0].parentElement, view);
    assert.equal(badges[0].textContent, '4K');
    assert.ok(view.classList.contains('ytkit-res-host'));
});

test('a watch-sidebar lockup is badged, and a grid lockup only once through its slot', () => {
    const page = feedDocument();
    const gridCard = page.grid.appendChild(slot(A));
    gridCard.querySelector('a.ytLockupMetadataViewModelTitle').textContent = 'Rain walk 1080p';
    addPicture(gridCard, rendered(A));
    const sidebar = page.body.appendChild(new FakeElement('ytd-item-section-renderer'))
        .appendChild(slot(B).children[0]);
    sidebar.querySelector('a.ytLockupMetadataViewModelTitle').textContent = 'Old tape, 480p';
    addPicture(sidebar, rendered(B));

    badgeFeature(page)._addBadges();
    assert.equal(gridCard.querySelectorAll('.ytkit-res-badge').length, 1);
    assert.equal(gridCard.querySelector('.ytkit-res-badge').textContent, 'HD');
    assert.equal(sidebar.querySelector('.ytkit-res-badge').textContent, 'SD');
});

test('a search result reads the 4K badge YouTube now draws as a badge-shape', () => {
    const page = feedDocument();
    const result = page.body.appendChild(new FakeElement('ytd-video-renderer'));
    const thumb = result.appendChild(new FakeElement('ytd-thumbnail'));
    thumb.appendChild(new FakeElement('a', { id: 'thumbnail', href: `/watch?v=${A}` }));
    result.appendChild(new FakeElement('div', { id: 'title-wrapper' }))
        .appendChild(new FakeElement('a', { id: 'video-title' })).textContent = 'Earth from above';
    const shape = result.appendChild(new FakeElement('div', { id: 'badges' }))
        .appendChild(new FakeElement('yt-badge-supported-renderer'))
        .appendChild(new FakeElement('badge-shape', { class: 'ytBadgeShapeHost ytBadgeShapeMedia', 'aria-label': '4K' }));
    shape.textContent = '4K';

    badgeFeature(page)._addBadges();
    const badge = thumb.querySelector('.ytkit-res-badge');
    assert.ok(badge, 'the badge-shape names the quality');
    assert.equal(badge.textContent, '4K');
});

// ── Anti-Translate Thumbnails ───────────────────────────────────────────
function antiTranslate(page) {
    const feature = loadFeature('antiTranslateThumbnails', {
        document: page.document,
        window: { location: { pathname: '/' } },
        isWatchPagePath: () => false,
        _rw: {},
        ...thumbnails
    });
    feature._oEmbedCache = new Map();
    feature._inFlight = new Set();
    feature._oEmbedControllers = new Set();
    feature._restore = new WeakMap();
    return feature;
}

test('Anti-Translate Thumbnails restores the picture on a lockup card', () => {
    const page = feedDocument();
    const { img } = addPicture(page.grid.appendChild(slot(A)), rendered(A));
    antiTranslate(page)._process();
    assert.equal(img.getAttribute('src'), canonical(A));
    assert.equal(img.dataset.ytkitOriginalThumbnail, 'canonical-url');
});

test('a reused card keeps the picture of the video YouTube put in it', () => {
    const page = feedDocument();
    const { img } = addPicture(page.grid.appendChild(slot(A)), rendered(A));
    const feature = antiTranslate(page);
    feature._process();

    // YouTube deals the card another video by giving the same <img> a new src.
    img.setAttribute('src', rendered(B));
    // A late load error from the first swap must not bring A's picture back.
    fireError(img);
    assert.equal(img.getAttribute('src'), rendered(B), 'the old error handler restored the previous video');

    feature._process();
    assert.equal(img.getAttribute('src'), canonical(B), 'the new video gets its own original picture');

    img.setAttribute('src', rendered(A));
    feature.destroy();
    assert.equal(img.getAttribute('src'), rendered(A), 'turning the feature off leaves YouTube\'s current picture');
});

test('on a watch page the sidebar keeps its own pictures, not the watched video\'s', () => {
    const page = feedDocument();
    const sidebar = page.body.appendChild(new FakeElement('ytd-item-section-renderer'));
    const card = sidebar.appendChild(slot(B).children[0]);
    const { img } = addPicture(card, rendered(B));
    const feature = loadFeature('antiTranslateThumbnails', {
        document: page.document,
        window: { location: { pathname: '/watch' } },
        isWatchPagePath: () => true,
        // The player response of the video being watched.
        _rw: { ytInitialPlayerResponse: { videoDetails: { videoId: A, thumbnail: { thumbnails: [{ url: `https://i.ytimg.com/vi/${A}/maxresdefault.jpg`, width: 1280 }] } } } },
        ...thumbnails
    });
    feature._oEmbedCache = new Map();
    feature._inFlight = new Set();
    feature._oEmbedControllers = new Set();
    feature._restore = new WeakMap();
    feature._process();
    assert.equal(img.getAttribute('src'), canonical(B));
});

test('turning Anti-Translate Thumbnails off puts back what YouTube drew', () => {
    const page = feedDocument();
    const { img } = addPicture(page.grid.appendChild(slot(A)), rendered(A));
    const feature = antiTranslate(page);
    feature._process();
    feature.destroy();
    assert.equal(img.getAttribute('src'), rendered(A));
    assert.equal(img.dataset.ytkitOriginalThumbnail, undefined);
});

test('an oEmbed answer for a card that moved on to another video is dropped', async () => {
    const page = feedDocument();
    // A thumbnail with no signed variant has nothing to strip, so it waits on oEmbed.
    const { img } = addPicture(page.grid.appendChild(slot(A)), canonical(A));
    let answer;
    const feature = antiTranslate(page);
    feature._lookupOEmbed = () => new Promise((resolve) => { answer = resolve; });
    feature._process();
    img.setAttribute('src', canonical(B));
    answer({ thumbnailUrl: `https://i.ytimg.com/vi/${A}/maxresdefault.jpg` });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(img.getAttribute('src'), canonical(B));
    assert.equal(img.dataset.ytkitOriginalThumbnail, undefined);
});

// ── Grayscale Thumbnails ────────────────────────────────────────────────
test('the inline Grayscale fallback matches the theme-css builder, lockups included', () => {
    let injected = '';
    const feature = loadFeature('grayscaleThumbnails', {
        injectStyle: (css) => { injected = css; return new FakeElement('style'); }
    });
    feature.init();
    assert.equal(injected, buildGrayscaleThumbnailsCss(),
        'the userscript fallback and the module must draw the same rules');
    assert.ok(injected.includes('yt-lockup-view-model yt-thumbnail-view-model img'));
});

/** The selector lists of the gray rule and the hover rule that brings color back. */
function grayscaleRules() {
    const [gray, hover] = buildGrayscaleThumbnailsCss().split('}').map(block => block.split('{')[0]);
    const list = (text) => text.split(',').map(s => s.trim()).filter(Boolean);
    return { gray: list(gray), hover: list(hover) };
}

test('Grayscale Thumbnails reaches the Shorts shelf picture, and hover brings its color back', () => {
    // Home's Shorts shelf, as drawn in December 2026.
    const shelfItem = new FakeElement('ytd-rich-item-renderer');
    const img = shelfItem
        .appendChild(new FakeElement('ytm-shorts-lockup-view-model-v2', { class: 'shortsLockupViewModelHost' }))
        .appendChild(new FakeElement('ytm-shorts-lockup-view-model', { class: 'shortsLockupViewModelHost' }))
        .appendChild(new FakeElement('a', { class: 'shortsLockupViewModelHostEndpoint reel-item-endpoint', href: '/shorts/AAAAAAAAAAA' }))
        .appendChild(new FakeElement('div', { class: 'shortsLockupViewModelHostThumbnailParentContainer' }))
        .appendChild(new FakeElement('yt-thumbnail-view-model', { class: 'ytThumbnailViewModelHost ytThumbnailViewModelAspectRatio2By3' }))
        .appendChild(new FakeElement('div', { class: 'ytThumbnailViewModelImage' }))
        .appendChild(new FakeElement('img', { class: 'ytCoreImageHost ytCoreImageFillParentHeight' }));
    const { gray, hover } = grayscaleRules();
    assert.ok(gray.some(selector => img.matches(selector)), 'the Shorts picture stays in color');
    // A hover selector, with the card under the pointer, must match the same picture.
    const hovered = hover.filter(selector => img.matches(selector.replace(':hover', '')));
    assert.ok(hovered.length > 0, 'hovering a Short leaves it gray');
});

// ── Large Thumbnail Previews ────────────────────────────────────────────
test('Large Thumbnail Previews sizes a lockup picture through its padding box', () => {
    let injected = '';
    const feature = loadFeature('thumbnailPreviewSize', {
        injectStyle: (css) => { injected = css; return new FakeElement('style'); }
    });
    feature.init();
    // The picture is height 0 plus padding-top 56.25%: a min-height there
    // would add 180px under the image instead of setting a floor.
    assert.match(injected, /ytd-rich-item-renderer yt-thumbnail-view-model\.ytThumbnailViewModelAspectRatio16By9 \{ padding-top: max\(56\.25%, 180px\) !important; \}/);
    assert.doesNotMatch(injected, /yt-thumbnail-view-model[^{]*\{[^}]*min-height/);
    // The hover preview is one player laid over the hovered card from outside it.
    assert.match(injected, /#video-preview \.ytdVideoPreviewLoaderVideoPreviewContainer \{ transform: scale\(1\.15\)/);
});

test('a recycled slot gets the badge of the video now in it', () => {
    const page = feedDocument();
    const card = page.grid.appendChild(slot(A));
    card.querySelector('a.ytLockupMetadataViewModelTitle').textContent = 'Sunrise 8K';
    addPicture(card, rendered(A));
    const feature = badgeFeature(page);
    feature._addBadges();
    assert.equal(card.querySelector('.ytkit-res-badge').textContent, '8K');

    recycle(card, B);
    addPicture(card, rendered(B));
    feature._addBadges();
    assert.equal(card.querySelector('.ytkit-res-badge'), null, 'the new video names no quality');
});
