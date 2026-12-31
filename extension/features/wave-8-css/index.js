(() => {
    'use strict';

    // extension/features/wave-8-css/index.js
    //
    // v4.38.0 bundled peel for five wave-8 CSS-only features that share
    // a single pattern: zero parameters, one static CSS string each.
    // The monolith block (cssFeature helper at ytkit.js:~4328) passes
    // the CSS through `injectStyle`. Centralising the strings here
    // gives them a single point of test coverage + makes them
    // reusable from any preview surface (future settings overlay,
    // popup live preview, etc.).
    //
    // Schema keys touched:
    //   hideNotificationButton  (boolean, default off)
    //   noFrostedGlass          (boolean, default off)
    //   hideLatestPosts         (boolean, default off)
    //   hideRecommendedNewBadge (boolean, default off)
    //   noAmbientMode           (boolean, default on)
    //   disableMiniPlayer       (boolean, default off)
    //   nyanCatProgressBar      (boolean, default off)

    function buildHideNotificationButtonCss() {
        return 'ytd-notification-topbar-button-renderer, ytd-topbar-menu-button-renderer:has(a[href="/notifications"]) { display: none !important; }';
    }

    function buildNoFrostedGlassCss() {
        // Scoped to the surfaces YouTube actually applies backdrop-filter to
        // (masthead, chip bar, dropdowns/dialogs, popup container, player
        // chrome, and the backdrop-filter experiment button class) instead of
        // a universal `*` selector, which forced the style engine to re-match
        // the rule against every element on every DOM mutation.
        return 'ytd-masthead, #masthead-container, #masthead, tp-yt-app-header, '
            + 'ytd-feed-filter-chip-bar-renderer, yt-chip-cloud-renderer, .ytChipBarViewModelHost, '
            + 'tp-yt-iron-dropdown, tp-yt-paper-dialog, ytd-popup-container, ytd-multi-page-menu-renderer, '
            + '.ytp-chrome-bottom, .ytp-gradient-bottom, .ytp-gradient-top, '
            + '.yt-spec-button-shape-next--enable-backdrop-filter-experiment '
            + '{ backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }';
    }

    function buildHideLatestPostsCss() {
        return 'ytd-rich-section-renderer:has(ytd-post-renderer), ytd-rich-section-renderer:has(ytd-backstage-post-thread-renderer), ytd-post-renderer, ytd-backstage-post-thread-renderer, ytd-reel-shelf-renderer:has(ytd-backstage-post-thread-renderer) { display: none !important; }';
    }

    function buildHideRecommendedNewBadgeCss() {
        return '#related ytd-compact-video-renderer ytd-badge-supported-renderer .badge-style-type-simple, '
            + 'ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer ytd-badge-supported-renderer .badge-style-type-simple, '
            + '#related yt-lockup-view-model .ytContentMetadataViewModelBadge:has(badge-shape.ytBadgeShapeDefault:not(.ytBadgeShapeCommerce):not(.ytBadgeShapeLive)), '
            + 'ytd-watch-next-secondary-results-renderer yt-lockup-view-model .ytContentMetadataViewModelBadge:has(badge-shape.ytBadgeShapeDefault:not(.ytBadgeShapeCommerce):not(.ytBadgeShapeLive)), '
            + '#related yt-lockup-view-model .yt-content-metadata-view-model-wiz__badge:has(badge-shape.badge-shape-wiz--default:not(.badge-shape-wiz--commerce):not(.badge-shape-wiz--live)), '
            + 'ytd-watch-next-secondary-results-renderer yt-lockup-view-model .yt-content-metadata-view-model-wiz__badge:has(badge-shape.badge-shape-wiz--default:not(.badge-shape-wiz--commerce):not(.badge-shape-wiz--live)), '
            + '#related yt-lockup-view-model .ytContentMetadataViewModelBadge:has(badge-shape.badge-shape-wiz--default:not(.badge-shape-wiz--commerce):not(.badge-shape-wiz--live)), '
            + 'ytd-watch-next-secondary-results-renderer yt-lockup-view-model .ytContentMetadataViewModelBadge:has(badge-shape.badge-shape-wiz--default:not(.badge-shape-wiz--commerce):not(.badge-shape-wiz--live)) '
            + '{ display: none !important; }';
    }

    function buildNoAmbientModeCss() {
        return '#cinematics, #cinematics-container, '
            + '.ytp-autonav-endscreen-upnext-cinematics, '
            + '#player-container.ytd-watch-flexy::before, '
            + 'ytd-shorts #cinematic-container, '
            + '#cinematic-container.ytd-reel-video-renderer, '
            + '#cinematic-shorts-container '
            + '{ display: none !important; }';
    }

    function buildDisableMiniPlayerCss() {
        return 'ytd-miniplayer[active] { display: none !important; } .ytp-miniplayer-button { display: none !important; }';
    }

    // Multi-rule CSS with a keyframes block. The interior whitespace
    // matches the monolith's template-literal indentation exactly so a
    // byte-stable parity check holds.
    function buildNyanCatProgressBarCss() {
        return `.ytp-play-progress {
                background: linear-gradient(180deg, #ff0000 0%, #ff9900 16.6%, #ffff00 33.3%, #33ff00 50%, #0099ff 66.6%, #6633ff 83.3%, #ff0000 100%) !important;
                background-size: 100% 600% !important;
                animation: ytkit-nyan-rainbow 1s linear infinite !important;
                height: 100% !important;
            }
            .ytp-scrubber-container .ytp-scrubber-button {
                background: radial-gradient(circle, #ff69b4, #ffcc00, #66ff66) !important;
                border-radius: 50% !important;
                width: 16px !important; height: 16px !important;
                box-shadow: 0 0 8px rgba(255,105,180,0.6) !important;
            }
            @keyframes ytkit-nyan-rainbow { 0% { background-position: 0% 0%; } 100% { background-position: 0% 100%; } }
            @media (prefers-reduced-motion: reduce) { .ytp-play-progress { animation: none !important; } }`;
    }

    function createLifecycleSpec(id, category, buildCss, pageScopes = ['all']) {
        const factory = globalThis.YTKitCore
            && typeof globalThis.YTKitCore.createCssLifecycleSpec === 'function'
            && globalThis.YTKitCore.createCssLifecycleSpec;
        if (factory) return factory({ id, category, buildCss, pageScopes });
        return {
            id,
            category,
            buildCss,
            pageScopes: Object.freeze([...pageScopes]),
            init() { /* reason: styles core helper unavailable in this context */ },
            destroy() { /* reason: styles core helper unavailable in this context */ }
        };
    }

    // GIF and image attachments on comments (not a wave-8 feature, but the
    // same CSS-only shape). Its selectors come from the comments pack's
    // `attachment` hook at init, so a refreshed selector asset can follow a
    // rename without a release. `:is()` skips a selector the browser can't
    // parse instead of dropping the whole rule, and a selector with braces or
    // unbalanced parentheses is refused so it can't close `:is()` early and
    // widen the rule. The comment text is a sibling and stays.
    const COMMENT_ATTACHMENT_FALLBACK = Object.freeze([
        'ytw-comment-image-attachment-view-model',
        '.ytwCommentImageAttachmentViewModelHost'
    ]);

    function isContainedSelector(selector) {
        if (typeof selector !== 'string' || !selector.trim() || /[{};]/.test(selector)) return false;
        let depth = 0;
        for (const char of selector) {
            if (char === '(') depth += 1;
            else if (char === ')' && --depth < 0) return false;
        }
        return depth === 0;
    }

    function buildHideCommentAttachmentsCss(chain) {
        const selectors = (Array.isArray(chain) ? chain : []).filter(isContainedSelector);
        const list = selectors.length ? selectors : COMMENT_ATTACHMENT_FALLBACK;
        return `:is(${list.join(', ')}) { display: none !important; }`;
    }

    // Channel header art, from the profile pack's `banner` hook with the same
    // guard. Only on channel pages: playlist pages use the same page header.
    // The name, handle, subscribe button and tabs are siblings and stay.
    const CHANNEL_BANNER_FALLBACK = Object.freeze([
        '#page-header-banner',
        '.ytPageHeaderViewModelBackground',
        '.ytPageHeaderViewModelVideoBannerSpacer'
    ]);

    function buildHideChannelBannerCss(chain) {
        const selectors = (Array.isArray(chain) ? chain : []).filter(isContainedSelector);
        const list = selectors.length ? selectors : CHANNEL_BANNER_FALLBACK;
        return `ytd-browse[page-subtype="channels"] :is(${list.join(', ')}) { display: none !important; }`;
    }

    // v4.47.0 NF5 wave 3: lifecycle specs for the five wave-8 CSS-only
    // feature ids this module owns. These specs now own style injection
    // and body-class teardown via core/styles.js; ytkit.js's cssFeature()
    // is only the compatibility wrapper/fallback.
    const LIFECYCLE_SPECS = Object.freeze([
        createLifecycleSpec('hideNotificationButton',  'comments',     buildHideNotificationButtonCss,  ['all']),
        createLifecycleSpec('noFrostedGlass',          'shell',        buildNoFrostedGlassCss,          ['all']),
        createLifecycleSpec('hideLatestPosts',         'feed',         buildHideLatestPostsCss,         ['home', 'subscriptions', 'channel']),
        createLifecycleSpec('hideRecommendedNewBadge', 'feed',         buildHideRecommendedNewBadgeCss, ['watch']),
        createLifecycleSpec('noAmbientMode',           'shell',        buildNoAmbientModeCss,           ['watch', 'shorts']),
        createLifecycleSpec('disableMiniPlayer',       'watch-player', buildDisableMiniPlayerCss,       ['all']),
        createLifecycleSpec('nyanCatProgressBar',      'shell',        buildNyanCatProgressBarCss,      ['watch', 'shorts', 'embed']),
    ]);

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.wave8Css = Object.freeze({
        buildHideNotificationButtonCss,
        buildNoFrostedGlassCss,
        buildHideLatestPostsCss,
        buildHideRecommendedNewBadgeCss,
        buildNoAmbientModeCss,
        buildDisableMiniPlayerCss,
        buildNyanCatProgressBarCss,
        buildHideCommentAttachmentsCss,
        buildHideChannelBannerCss,
        LIFECYCLE_SPECS
    });

    try {
        if (globalThis.YTKitCore && typeof globalThis.YTKitCore.getLifecycle === 'function') {
            const lc = globalThis.YTKitCore.getLifecycle();
            for (const spec of LIFECYCLE_SPECS) {
                try {
                    lc.defineFeature(spec);
                } catch (_) {
                    // reason: duplicate id from a prior load — safe to skip
                }
            }
        }
    } catch (_) {
        // reason: lifecycle unavailable in this context (e.g. test harness)
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            buildHideNotificationButtonCss,
            buildNoFrostedGlassCss,
            buildHideLatestPostsCss,
            buildHideRecommendedNewBadgeCss,
            buildNoAmbientModeCss,
            buildDisableMiniPlayerCss,
            buildNyanCatProgressBarCss,
            buildHideCommentAttachmentsCss,
            COMMENT_ATTACHMENT_FALLBACK,
            buildHideChannelBannerCss,
            LIFECYCLE_SPECS
        };
    }
})();
