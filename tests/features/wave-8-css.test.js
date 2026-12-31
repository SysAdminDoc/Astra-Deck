'use strict';

// These were two scans: does the file mention "YTKitFeatures", and does it
// mention at least two of five feature names. Neither could tell working CSS
// from a typo, so each builder now runs and its rule is read.

const test = require('node:test');
const assert = require('node:assert/strict');

const wave8 = require('../../extension/features/wave-8-css');

test('every wave-8 feature has a spec and a builder that produces CSS', () => {
    const ids = wave8.LIFECYCLE_SPECS.map((spec) => spec.id);
    assert.deepEqual(ids.slice().sort(), [
        'disableMiniPlayer',
        'hideLatestPosts',
        'hideNotificationButton',
        'hideRecommendedNewBadge',
        'noAmbientMode',
        'noFrostedGlass',
        'nyanCatProgressBar',
    ], 'the wave-8 set is fixed; adding or dropping one has to be deliberate');

    for (const spec of wave8.LIFECYCLE_SPECS) {
        const css = spec.buildCss({});
        assert.equal(typeof css, 'string', `${spec.id} must build CSS`);
        assert.ok(css.includes('{') && css.includes('}'), `${spec.id} must build a real rule`);
    }
});

test('the hiding features hide, rather than merely mentioning a selector', () => {
    const notifications = wave8.buildHideNotificationButtonCss();
    assert.match(notifications, /ytd-notification-topbar-button-renderer[^{]*\{[^}]*display: none !important/);

    const posts = wave8.buildHideLatestPostsCss();
    assert.match(posts, /display: none !important/);
    assert.match(posts, /ytd-post-renderer/, 'the post renderer itself, not only its section wrapper');
    assert.match(posts, /ytd-backstage-post-thread-renderer/);

    const miniPlayer = wave8.buildDisableMiniPlayerCss();
    assert.match(miniPlayer, /ytd-miniplayer\[active\][^{]*\{[^}]*display: none !important/,
        'only the ACTIVE miniplayer: hiding the element outright breaks its own teardown');
    assert.match(miniPlayer, /\.ytp-miniplayer-button[^{]*\{[^}]*display: none !important/,
        'and the button that opens it, or the control is a dead end');
});

test('the frosted-glass removal is scoped, not a universal selector', () => {
    const css = wave8.buildNoFrostedGlassCss();
    assert.doesNotMatch(css, /^\s*\*\s*\{/,
        'a universal rule re-matches every element on every DOM mutation');
    assert.match(css, /backdrop-filter: none !important/);
    assert.match(css, /-webkit-backdrop-filter: none !important/,
        'the prefixed property has to go too or the blur survives');
    for (const surface of ['ytd-masthead', 'tp-yt-iron-dropdown', 'ytd-popup-container', '.ytp-chrome-bottom']) {
        assert.ok(css.includes(surface), `${surface} is one of the surfaces YouTube actually blurs`);
    }
});

test('the nyan progress bar animates a gradient rather than a static fill', () => {
    const css = wave8.buildNyanCatProgressBarCss();
    assert.match(css, /@keyframes ytkit-nyan-rainbow/, 'the keyframes it references must exist');
    assert.match(css, /animation: ytkit-nyan-rainbow [^;]*infinite !important/);
    assert.match(css, /background-size: 100% 600% !important/,
        'the gradient has to be taller than the bar for the animation to move through it');
});

test('hideRecommendedNewBadge uses locale-independent watch-recommendation selectors and preserves LIVE/Members badges', () => {
    const css = wave8.buildHideRecommendedNewBadgeCss();
    assert.match(css, /#related/);
    assert.match(css, /ytd-watch-next-secondary-results-renderer/);
    assert.match(css, /\.badge-style-type-simple/);
    assert.match(css, /:not\(\.ytBadgeShapeCommerce\):not\(\.ytBadgeShapeLive\)/);
    assert.match(css, /\.yt-content-metadata-view-model-wiz__badge:has\(badge-shape\.badge-shape-wiz--default:not\(\.badge-shape-wiz--commerce\):not\(\.badge-shape-wiz--live\)\)/);
    assert.match(css, /display: none !important/);
    assert.doesNotMatch(css, /aria-label/i, 'must stay locale-independent without aria-label text matching');
});

test('noAmbientMode covers both Watch page cinematics and desktop Shorts Ambient Mode variants', () => {
    const css = wave8.buildNoAmbientModeCss();
    for (const selector of [
        '#cinematics',
        '#cinematics-container',
        '.ytp-autonav-endscreen-upnext-cinematics',
        'ytd-shorts #cinematic-container',
        '#cinematic-container.ytd-reel-video-renderer',
        '#cinematic-shorts-container'
    ]) {
        assert.ok(css.includes(selector), `noAmbientMode must include ${selector}`);
    }
    assert.match(css, /display: none !important/);
});

test('comment attachment CSS follows the comments pack hook and leaves the text alone', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const asset = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'selector-packs.json'), 'utf8'));
    const packs = asset.packs || asset.surfaces || asset;
    const comments = Array.isArray(packs) ? packs.find((pack) => pack.surface === 'comments') : packs.comments;
    const hook = comments.hooks.attachment;
    assert.deepEqual([...hook.stable, ...hook.fallback],
        ['ytw-comment-image-attachment-view-model', '.ytwCommentImageAttachmentViewModelHost'],
        'the signed selector asset ships the attachment hook');

    const css = wave8.buildHideCommentAttachmentsCss([...hook.stable, ...hook.fallback]);
    assert.equal(css, ':is(ytw-comment-image-attachment-view-model, .ytwCommentImageAttachmentViewModelHost) { display: none !important; }');
    assert.doesNotMatch(css, /content-text|ytd-comment-view-model|ytd-comment-thread-renderer/, 'only the attachment is hidden');

    const renamed = wave8.buildHideCommentAttachmentsCss(['ytw-comment-media-attachment-view-model']);
    assert.equal(renamed, ':is(ytw-comment-media-attachment-view-model) { display: none !important; }',
        'a refreshed asset with a renamed hook hides the new name with no code change');
});

test('comment attachment CSS refuses selectors that could widen the rule', () => {
    const fallback = ':is(ytw-comment-image-attachment-view-model, .ytwCommentImageAttachmentViewModelHost) { display: none !important; }';
    for (const hostile of [['a), body, :is(b'], ['x { color: red }'], ['a; b'], ['a)'], [''], 'not-an-array', null]) {
        assert.equal(wave8.buildHideCommentAttachmentsCss(hostile), fallback, JSON.stringify(hostile));
    }
    assert.equal(wave8.buildHideCommentAttachmentsCss(['body)', 'ytw-x:not(.y)']), ':is(ytw-x:not(.y)) { display: none !important; }',
        'a bad entry is dropped and the good ones kept');
});

test('channel banner CSS follows the profile pack hook and stays on channel pages', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const asset = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'selector-packs.json'), 'utf8'));
    const packs = asset.packs || asset.surfaces || asset;
    const profile = Array.isArray(packs) ? packs.find((pack) => pack.surface === 'profile') : packs.profile;
    const hook = profile.hooks.banner;
    const chain = [...hook.stable, ...hook.fallback];
    assert.deepEqual(chain,
        ['#page-header-banner', '.ytPageHeaderViewModelBackground', '.ytPageHeaderViewModelVideoBannerSpacer'],
        'the signed selector asset ships the banner hook');

    const css = wave8.buildHideChannelBannerCss(chain);
    assert.equal(css, 'ytd-browse[page-subtype="channels"] :is(#page-header-banner, .ytPageHeaderViewModelBackground, '
        + '.ytPageHeaderViewModelVideoBannerSpacer) { display: none !important; }');
    assert.equal(wave8.buildHideChannelBannerCss(['a), body, :is(b']), css, 'a hostile asset entry falls back to the shipped names');
});
