(() => {
    'use strict';

    // extension/features/home-subs-css/index.js
    //
    // v4.43.0 bundled peel for CSS-only "Home / Subscriptions"
    // features that share the cssFeature() helper's static-CSS
    // pattern. Each builder is parameter-less; the value of the peel
    // is centralising the CSS strings + their parity guards so a
    // future redesign (Premium-only thumbnail hover preview, etc.)
    // is a one-file edit instead of an inline literal hunt.
    //
    // Schema keys touched (all default off):
    //   hideCreateButton, hideVoiceSearch, widenSearchBar,
    //   disablePlayOnHover, fullWidthSubscriptions,
    //   hideSubscriptionOptions, listFeedLayout, fullTitles,
    //   viewsOnSeparateLine

    function buildHideCreateButtonCss() {
        const core = globalThis.YTKitCore;
        const chain = core?.getSurfaceHookSelectorChain?.('nav', 'createButton');
        if (Array.isArray(chain) && chain.length) return chain.join(', ');
        // The leading "+" glyph is stable across locales and is more
        // specific than the masthead button row, which also holds Sign in.
        return 'ytd-masthead #buttons ytd-button-renderer:has(path[d^="M12 3a1 1 0 00-1 1v7H4"])';
    }

    function buildHideVoiceSearchCss() {
        return '#voice-search-button';
    }

    // YouTube caps the search area at 732px. Letting it grow fills the free
    // space between the logo and the header buttons and can't run under them.
    // The box's own cap only shows up while it's focused in the newer layout.
    function buildWidenSearchBarCss() {
        return `ytd-masthead #center { flex: 1 1 732px !important; } ytd-masthead yt-searchbox { max-width: none !important; }`;
    }

    // Signed in, YouTube's hover preview sits in ytd-app > #video-preview >
    // ytd-video-preview-loader, whose container is laid over the hovered
    // thumbnail. Hiding only ytd-video-preview left that empty container on
    // top, so a thumbnail click hit it and opened nothing. The loader goes too.
    function buildDisablePlayOnHoverCss() {
        return `ytd-video-preview, ytd-video-preview-loader, #preview, #mouseover-overlay,
                    ytd-moving-thumbnail-renderer,
                    ytd-thumbnail-overlay-loading-preview-renderer {
                        display: none !important;
                    }`;
    }

    // Hiding the preview does not stop it. Signed in, YouTube still loads the
    // hovered video into the hidden preview player and plays it muted for as
    // long as the pointer rests on the thumbnail, so Disable Hover Preview
    // also pauses any video that starts playing inside the preview host.
    //  * Never the watch player (#movie_player), the miniplayer, a Shorts
    //    player, or anything on a watch, Shorts, live or embed page.
    //  * A press, a click or a YouTube navigation stands it down, so whatever
    //    YouTube carries from the preview into the watch page it opens is left
    //    alone. It picks up again on the next page, or once the pointer moves
    //    off the card that was pressed (a middle or Ctrl click opens a new tab
    //    and leaves this page as it was).
    // Measured signed in on Subscriptions, 2026-12-18, hovering 10 seconds:
    // the CSS alone streamed 1.4 to 2.7 MB while the hidden preview played to
    // 9 to 17 seconds. Paused, the preview stayed at 0 and loaded its first
    // chunk (0.6 to 0.8 MB) and nothing after. A click still opened the watch
    // page and its player played, its own video element, not the preview.
    const HOVER_PREVIEW_HOST = '#video-preview, ytd-video-preview, ytd-video-preview-loader';
    const HOVER_PREVIEW_NEVER_WITHIN = '#movie_player, ytd-player#ytd-player, ytd-watch-flexy, ytd-miniplayer, ytd-shorts';
    const HOVER_PREVIEW_CARD = 'ytd-rich-item-renderer, yt-lockup-view-model, ytd-video-renderer, ytd-grid-video-renderer,'
        + ' ytd-compact-video-renderer, ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2';
    const PLAYER_PAGE_PATH = /^\/(?:watch|shorts\/|live\/|embed\/)/;

    function isHoverPreviewVideo(node) {
        if (!node || typeof node.closest !== 'function') return false;
        if (String(node.tagName || '').toUpperCase() !== 'VIDEO') return false;
        return !!node.closest(HOVER_PREVIEW_HOST) && !node.closest(HOVER_PREVIEW_NEVER_WITHIN);
    }

    function createHoverPreviewPause(env = globalThis) {
        const doc = env && env.document;
        const LISTEN = { capture: true, passive: true };
        let running = false;
        let standingDown = false;
        let navigating = false;
        let pressedCard = null;

        const onPlayerPage = () => PLAYER_PAGE_PATH.test(String(env?.location?.pathname || ''));
        const cardOf = (node) => (node && typeof node.closest === 'function' ? node.closest(HOVER_PREVIEW_CARD) : null);

        function pausePreview(video) {
            if (!running || standingDown || navigating || onPlayerPage()) return false;
            if (!isHoverPreviewVideo(video) || video.paused) return false;
            try {
                video.pause();
                return true;
            } catch (_) {
                // reason: a video torn down mid-play can throw; the next play event tries again
                return false;
            }
        }

        function pauseOpenPreviews() {
            if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
            let paused = 0;
            for (const host of doc.querySelectorAll(HOVER_PREVIEW_HOST)) {
                for (const video of host.querySelectorAll('video')) {
                    if (pausePreview(video)) paused += 1;
                }
            }
            return paused;
        }

        function resume() {
            standingDown = false;
            pressedCard = null;
            pauseOpenPreviews();
        }

        // playing as well as play: YouTube can keep the preview element
        // unpaused between previews and only swap its source, and then the
        // next preview starts with a playing event and no play.
        const handlers = {
            play(event) { pausePreview(event.target); },
            playing(event) { pausePreview(event.target); },
            pointerdown(event) {
                standingDown = true;
                pressedCard = cardOf(event.target);
            },
            click(event) {
                standingDown = true;
                pressedCard = cardOf(event.target) || pressedCard;
            },
            pointerover(event) {
                if (!standingDown) return;
                if (pressedCard && typeof pressedCard.contains === 'function' && pressedCard.contains(event.target)) return;
                resume();
            },
            'yt-navigate-start'() { navigating = true; },
            'yt-navigate-finish'() {
                navigating = false;
                resume();
            }
        };

        function start() {
            if (running || !doc || typeof doc.addEventListener !== 'function') return false;
            running = true;
            standingDown = false;
            navigating = false;
            pressedCard = null;
            for (const [type, handler] of Object.entries(handlers)) doc.addEventListener(type, handler, LISTEN);
            pauseOpenPreviews();
            return true;
        }

        function stop() {
            if (!running) return;
            running = false;
            pressedCard = null;
            for (const [type, handler] of Object.entries(handlers)) doc.removeEventListener(type, handler, LISTEN);
        }

        return {
            start,
            stop,
            pauseOpenPreviews,
            isRunning: () => running,
            isStandingDown: () => standingDown || navigating
        };
    }

    // The CSS spec plus the pause. Both follow the feature's lifecycle: on
    // with the setting on a feed page, off when the setting is turned off or
    // the page leaves the feature's scope (the watch page among them).
    function withHoverPreviewPause(spec, env = globalThis) {
        let pause = null;
        const scopes = Array.isArray(spec.pageScopes) ? spec.pageScopes : ['all'];
        const inScope = (page) => scopes.includes('all') || scopes.includes(String(page || '').trim().toLowerCase());
        return {
            ...spec,
            init(ctx = {}) {
                const result = spec.init(ctx);
                pause?.stop();
                pause = null;
                if (inScope(ctx.currentPage)) {
                    pause = createHoverPreviewPause(env);
                    pause.start();
                }
                return result;
            },
            destroy(ctx = {}) {
                pause?.stop();
                pause = null;
                return spec.destroy(ctx);
            },
            getHoverPreviewPause: () => pause
        };
    }

    function buildFullWidthSubscriptionsCss() {
        return `ytd-browse[page-subtype="subscriptions"] #grid-container.ytd-two-column-browse-results-renderer {
                        max-width: 100% !important;
                    }`;
    }

    function buildHideSubscriptionOptionsCss() {
        return 'ytd-browse[page-subtype="subscriptions"] ytd-rich-section-renderer:has(.grid-subheader)';
    }

    // Subscriptions, signed in, 2026-12-23: "Most relevant" is the first shelf
    // after the first row of videos. It's an ordinary video shelf whose header
    // icon is empty, where the Shorts shelf has its own flag and icon. A later
    // shelf keeps its place, and so do the older date headings (.grid-subheader).
    function buildHideSubscriptionsRelevantShelfCss() {
        const shelf = '> #content > ytd-rich-shelf-renderer:not([is-shorts])';
        return 'ytd-browse[page-subtype="subscriptions"] ytd-rich-grid-renderer > #contents > '
            + `ytd-rich-section-renderer:has(${shelf} #rich-shelf-header #icon[hidden])`
            + `:not(ytd-rich-section-renderer:has(${shelf}) ~ *)`;
    }

    // The existing grid toggles own the feed workspace. The active-page guard
    // matters because YouTube retains hidden browse pages during SPA navigation.
    function buildFeedGridCss(page = 'home') {
        const feed = `ytd-browse[page-subtype="${page === 'subscriptions' ? 'subscriptions' : 'home'}"]`;
        const active = `html:has(ytd-page-manager > ${feed}:not([hidden]))`;
        // On Subscriptions a mounted View switcher set to Grid outranks List
        // Feed Layout, the same hand-over buildListFeedLayoutCss makes.
        const notOwnView = `${feed}:not([data-ytkit-subscription-view="list"]):not([data-ytkit-subscription-view="compact"])`;
        const grid = page === 'subscriptions'
            ? `${notOwnView}:is(body:not(.ytkit-listFeedLayout) *, [data-ytkit-subscription-view="grid"])`
            : `body:not(.ytkit-listFeedLayout) ${notOwnView}`;
        return `
${active} {
    --ytkit-feed-canvas: var(--ytkit-split-theme-canvas, #111214);
    --ytkit-feed-panel: var(--ytkit-split-theme-panel, #18191c);
    --ytkit-feed-text: var(--ytkit-split-theme-text, var(--ytkit-premium-text, #f1f1f1));
    --ytkit-feed-muted: var(--ytkit-split-theme-muted, var(--ytkit-premium-muted, #aaaaaa));
    --ytkit-feed-raised: color-mix(in srgb, var(--ytkit-feed-text) 6%, var(--ytkit-feed-panel));
    --ytkit-feed-hover: color-mix(in srgb, var(--ytkit-feed-text) 10%, var(--ytkit-feed-panel));
    --ytkit-feed-border: color-mix(in srgb, var(--ytkit-feed-text) 12%, transparent);
    --ytkit-feed-accent: var(--ytkit-split-theme-accent, #ff6259);
    --yt-spec-base-background: var(--ytkit-feed-canvas) !important;
    --yt-spec-brand-background-solid: var(--ytkit-feed-canvas) !important;
    --yt-spec-raised-background: var(--ytkit-feed-panel) !important;
    --yt-spec-menu-background: var(--ytkit-feed-panel) !important;
    --yt-spec-text-primary: var(--ytkit-feed-text) !important;
    --yt-spec-text-secondary: var(--ytkit-feed-muted) !important;
    --yt-spec-badge-chip-background: var(--ytkit-feed-raised) !important;
    --ytd-searchbox-background: var(--ytkit-feed-panel) !important;
    --ytd-searchbox-border-color: var(--ytkit-feed-border) !important;
    background: var(--ytkit-feed-canvas) !important;
    scrollbar-color: var(--ytkit-feed-border) transparent;
}
${active}:not([dark]) {
    --ytkit-feed-canvas: #f7f8fa;
    --ytkit-feed-panel: #ffffff;
    --ytkit-feed-text: var(--ytkit-premium-text, #172335);
    --ytkit-feed-muted: var(--ytkit-premium-muted, #536278);
}
${active} :is(body, ytd-app, ytd-page-manager, ytd-masthead #background, ytd-masthead #frosted-glass) {
    background: var(--ytkit-feed-canvas) !important;
}
${active} :is(#guide-content, #guide-inner-content, ytd-mini-guide-renderer) {
    background: var(--ytkit-feed-canvas) !important;
    border-inline-end: 1px solid var(--ytkit-feed-border) !important;
}
${active} ytd-guide-entry-renderer #endpoint {
    min-height: 42px !important;
    border-radius: 6px !important;
    transition: background-color 140ms ease !important;
}
${active} ytd-guide-entry-renderer[active] #endpoint {
    background: color-mix(in srgb, var(--ytkit-feed-accent) 10%, var(--ytkit-feed-panel)) !important;
    box-shadow: inset 3px 0 var(--ytkit-feed-accent) !important;
}
${active} ytd-guide-entry-renderer[active] yt-icon { color: var(--ytkit-feed-accent) !important; }
${active} ytd-guide-entry-renderer #endpoint:hover { background: var(--ytkit-feed-hover) !important; }
${active} ytd-masthead :is(.ytSearchboxComponentInputBox, #container.ytd-searchbox) {
    border: 1px solid var(--ytkit-feed-border) !important;
    border-radius: 8px 0 0 8px !important;
    background: var(--ytkit-feed-panel) !important;
    box-shadow: none !important;
}
${active} ytd-masthead :is(.ytSearchboxComponentInputBoxHasFocus, .ytSearchboxComponentInputBoxHasFocusDark, ytd-searchbox[has-focus] #container) {
    border-color: var(--ytkit-feed-accent) !important;
}
${active} ytd-masthead :is(.ytSearchboxComponentSearchButton, #search-icon-legacy) {
    border-color: var(--ytkit-feed-border) !important;
    border-radius: 0 8px 8px 0 !important;
    background: var(--ytkit-feed-raised) !important;
    color: var(--ytkit-feed-text) !important;
}
${active} ytd-masthead :is(.ytSearchboxComponentSuggestionsContainer, .ytSearchboxComponentSuggestionsContainerDark) {
    border: 1px solid var(--ytkit-feed-border) !important;
    border-radius: 8px !important;
    background: var(--ytkit-feed-panel) !important;
    color: var(--ytkit-feed-text) !important;
}
${feed} { background: var(--ytkit-feed-canvas) !important; }
${grid} #contents.ytd-rich-grid-renderer {
    display: grid !important;
    grid-template-columns: var(--ytkit-feed-columns, repeat(auto-fill, minmax(min(100%, 300px), 1fr))) !important;
    gap: 30px 20px !important;
    align-items: start !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 20px 24px 40px !important;
    box-sizing: border-box !important;
}
${grid} #contents.ytd-rich-grid-renderer > ytd-rich-grid-row,
${grid} #contents.ytd-rich-grid-renderer > ytd-rich-grid-row > #contents { display: contents !important; }
${grid} ytd-rich-item-renderer {
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
}
${grid} ytd-rich-item-renderer.ytkit-video-hidden { display: none !important; }
${grid} #contents.ytd-rich-grid-renderer > :is(ytd-rich-section-renderer, ytd-rich-shelf-renderer, ytd-continuation-item-renderer) {
    grid-column: 1 / -1 !important;
}
${feed} ytd-rich-item-renderer :is(yt-lockup-view-model, yt-lockup-metadata-view-model) { min-width: 0 !important; }
${feed} ytd-rich-item-renderer :is(yt-thumbnail-view-model, ytd-thumbnail, .ytThumbnailViewModelImage, .ytThumbnailViewModelImageAspectRatio16By9, .ytCoreImageHost, .ytLockupViewModelContentImage, .yt-lockup-view-model__content-image) {
    border-radius: 8px !important;
}
${feed} ytd-rich-item-renderer :is(yt-thumbnail-view-model, ytd-thumbnail) { overflow: hidden !important; }
${feed} ytd-rich-item-renderer :is(.ytLockupMetadataViewModelTitle, #video-title) {
    color: var(--ytkit-feed-text) !important;
    font-size: 16px !important;
    line-height: 1.4 !important;
    font-weight: 600 !important;
    letter-spacing: 0 !important;
    text-wrap: pretty !important;
}
${feed} ytd-rich-item-renderer :is(.ytLockupMetadataViewModelTitle, #video-title) .ytAttributedStringHost { font: inherit !important; }
${feed} ytd-rich-item-renderer :is(yt-lockup-metadata-view-model, #details.ytd-rich-grid-media) {
    padding-top: 12px !important;
    min-height: 0 !important;
    max-height: none !important;
}
${feed} ytd-rich-item-renderer :is(.ytContentMetadataViewModelMetadataText, #metadata-line) {
    color: var(--ytkit-feed-muted) !important;
    font-size: 13px !important;
    line-height: 1.5 !important;
}
${feed} ytd-rich-item-renderer :is(.ytLockupMetadataViewModelMenuButton, #menu) { border-radius: 6px !important; }
${feed} ytd-rich-item-renderer :is(.ytLockupMetadataViewModelMenuButton, #menu):hover { background: var(--ytkit-feed-hover) !important; }
${active} :is(ytd-guide-entry-renderer #endpoint, yt-chip-cloud-chip-renderer, ytd-masthead button, .ytLockupMetadataViewModelTitle):focus-visible {
    outline: 2px solid var(--ytkit-feed-accent) !important;
    outline-offset: 3px !important;
}
@media (max-width: 900px) {
    ${grid} #contents.ytd-rich-grid-renderer { padding-inline: 16px !important; gap: 24px 16px !important; }
}
@media (prefers-reduced-motion: reduce) {
    ${active} ytd-guide-entry-renderer #endpoint { transition: none !important; }
}
`;
    }

    function buildStyledFilterChipsCss() {
        return `
ytd-feed-filter-chip-bar-renderer, yt-chip-cloud-chip-renderer {
    --ytkit-chip-ink: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, currentColor));
    --ytkit-chip-ground: var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, #111214));
}
ytd-feed-filter-chip-bar-renderer #chips-wrapper { background: var(--ytkit-chip-ground) !important; }
ytd-feed-filter-chip-bar-renderer #scroll-container { padding-block: 8px !important; }
ytd-feed-filter-chip-bar-renderer :is(#left-arrow, #right-arrow) { background: var(--ytkit-chip-ground) !important; }
yt-chip-cloud-chip-renderer :is(.ytChipShapeChip, #chip-container) {
    height: 34px !important;
    padding-inline: 14px !important;
    border: 1px solid color-mix(in srgb, var(--ytkit-chip-ink) 10%, transparent) !important;
    border-radius: 6px !important;
    box-shadow: none !important;
    transition: background-color 140ms ease, color 140ms ease !important;
}
yt-chip-cloud-chip-renderer :is(.ytChipShapeInactive, #chip-container) {
    background: color-mix(in srgb, var(--ytkit-chip-ink) 6%, var(--ytkit-chip-ground)) !important;
    color: var(--ytkit-chip-ink) !important;
}
yt-chip-cloud-chip-renderer :is(.ytChipShapeInactive, #chip-container):hover {
    background: color-mix(in srgb, var(--ytkit-chip-ink) 12%, var(--ytkit-chip-ground)) !important;
}
yt-chip-cloud-chip-renderer .ytChipShapeActive,
yt-chip-cloud-chip-renderer[selected] #chip-container {
    background: var(--ytkit-chip-ink) !important;
    color: var(--ytkit-chip-ground) !important;
    font-weight: 600 !important;
}
yt-chip-cloud-chip-renderer .ytChipShapeTextContent { font-size: 13px !important; line-height: 1.2 !important; }
@media (prefers-reduced-motion: reduce) {
    yt-chip-cloud-chip-renderer :is(.ytChipShapeChip, #chip-container) { transition: none !important; }
}
`;
    }

    // NOTE: no apostrophes or backticks in comments in this function.
    // stripSafeLineComments refuses to drop a comment line carrying a quote,
    // so one costs bytes in a core bundle that sits against a 2 MiB host cap.
    //
    // v4.90.0: YouTube moved the feed off ytd-rich-grid-media and #video-title
    // onto yt-lockup-view-model, so the old fullTitles selector list matched
    // nothing at all on Home, Subscriptions, Channel or the watch sidebar.
    // Ground truth read off the captured Subscriptions page in the repo root,
    // verified 2026-09-14 -- 96 lockup titles, 0 legacy renderers:
    //   .ytLockupMetadataViewModelStandard .ytLockupMetadataViewModelTitle {
    //       overflow:hidden; max-height:4.4rem; display:-webkit-box;
    //       -webkit-box-orient:vertical; text-overflow:ellipsis }
    //   @supports (-webkit-line-clamp:1) { ... -webkit-line-clamp:2 }
    // The TypographyBump variant repeats the block at 5.2rem. Shorts lockups
    // clamp .shortsLockupViewModelHostMetadataTitle to 3 lines the same way.
    //
    // Two specificity notes, both deliberate:
    //  * Selectors lead with html body.ytkit-fullTitles. canScopeCss in
    //    core/styles.js refuses to wrap a sheet whose selectors start at the
    //    document root, so this sheet stays unwrapped and keeps its own
    //    specificity rather than inheriting the zero that @scope contributes.
    //  * listFeedLayout re-clamps titles to 3 lines at (1,1,2) and (0,2,3).
    //    The html body prefix clears both, so enabling full titles wins
    //    whichever order the two sheets happen to land in.
    //
    // CSS comments live out here rather than inside the returned template.
    // Anything in the template is shipped to every page on every load, and a
    // comment there is also a compaction hazard: an apostrophe inside one used
    // to be read as a string delimiter, which silently left the rest of the
    // template uncompacted.
    //
    // Rules in the returned sheet, in order:
    //  1. The unclamp itself, across every title surface.
    //  2. The attributed-string span inside a lockup title, which carries its
    //     own clamp on some experiments and would otherwise decide the
    //     rendered height even after the anchor is freed.
    //  3. Menu-button padding, so a title that now runs past two lines does
    //     not slide under the overflow button pinned to the metadata block.
    //  4. The legacy max-lines custom property, which sizes the old title box
    //     independently of the clamp and so has to move with it.
    function buildFullTitlesCss() {
        // Ordered so the parent-qualified forms carry an extra type unit. That
        // matters against the listFeedLayout rule ending yt-lockup-view-model
        // a[title], which is (0,2,3): the bare class form would only tie it,
        // and a tie is settled by sheet order, which nothing here controls.
        const MODERN = [
            'yt-lockup-metadata-view-model a.ytLockupMetadataViewModelTitle',
            'yt-lockup-view-model a.ytLockupMetadataViewModelTitle',
            'a.ytLockupMetadataViewModelTitle',
            '.ytLockupMetadataViewModelTitle',
            'h3.ytLockupMetadataViewModelHeadingReset',
            '.ytLockupMetadataViewModelHeadingReset',
            'ytm-shorts-lockup-view-model .shortsLockupViewModelHostMetadataTitle',
            '.shortsLockupViewModelHostMetadataTitle',
            'ytm-shorts-lockup-view-model h3'
        ];
        // Legacy Polymer renderers still back search results, playlist panels
        // and a few shelves. Written as a pair of :is lists rather than the
        // 27-selector cross product they expand to. An :is list takes the
        // specificity of its most specific argument, so the host list counts
        // as one type and the title list as one id, landing the whole rule at
        // (1,1,3) -- one unit above the listFeedLayout (1,1,2) -- for a
        // twentieth of the bytes.
        const LEGACY_HOSTS = ':is(ytd-rich-item-renderer, ytd-rich-grid-media, ytd-grid-video-renderer,'
            + ' ytd-video-renderer, ytd-compact-video-renderer, ytd-compact-radio-renderer,'
            + ' ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer, ytd-reel-item-renderer)';
        // The h3 anchor form also matches channel and playlist links, so it
        // only ever appears scoped to one of the renderers above.
        const LEGACY_TITLES = ':is(#video-title, #video-title-link, h3 a.yt-simple-endpoint)';
        const selectors = [
            ...MODERN,
            `${LEGACY_HOSTS} ${LEGACY_TITLES}`,
            // Safe unscoped: these two ids are only ever a video title.
            '#video-title',
            '#video-title-link'
        ].map((selector) => `html body.ytkit-fullTitles ${selector}`);
        return `
            ${selectors.join(',\n            ')} {
                display: block !important;
                -webkit-line-clamp: unset !important;
                line-clamp: unset !important;
                max-height: none !important;
                height: auto !important;
                overflow: visible !important;
                text-overflow: clip !important;
                white-space: normal !important;
                word-break: break-word !important;
                overflow-wrap: anywhere !important;
            }
            html body.ytkit-fullTitles .ytLockupMetadataViewModelTitle .ytAttributedStringHost,
            html body.ytkit-fullTitles .shortsLockupViewModelHostMetadataTitle .ytAttributedStringHost {
                display: inline !important;
                -webkit-line-clamp: unset !important;
                max-height: none !important;
                overflow: visible !important;
                text-overflow: clip !important;
                white-space: normal !important;
            }
            html body.ytkit-fullTitles .ytLockupMetadataViewModelHasMenuButton .ytLockupMetadataViewModelTitle {
                padding-right: 24px !important;
            }
            html body.ytkit-fullTitles ytd-rich-grid-media #video-title,
            html body.ytkit-fullTitles ytd-video-renderer #video-title {
                --yt-formatted-string-max-lines: none !important;
            }
        `;
    }

    // listFeedLayout: one card per row, thumbnail left and details right, on
    // Home, Subscriptions, search and a channel's video grids.
    //  * Since 2026-09 a lockup wraps its thumbnail link and its metadata in
    //    .ytLockupViewModelHost, so the row grid has to live on that host. The
    //    earlier form (both as direct children of yt-lockup-view-model) and the
    //    #dismissible renderers search still uses keep their own rules; the host
    //    spans both columns when its lockup is a grid too.
    //  * Channel grids are matched as grid items only, so the shelves on a
    //    channel's Home tab keep their own layout, and a grid holding Shorts
    //    lockups (the Shorts tab) stays a grid.
    //  * Subscriptions hand over to the in-page View switcher once Subscription
    //    View Controls has stamped the page, so the switcher never reads Grid
    //    over a list.
    //  * The title clamp rules keep their old selectors: fullTitles has to
    //    out-specify them (full-titles-css.test.js).
    function buildListFeedLayoutCss() {
        const SEARCH = 'ytd-search[page-subtype="search"]';
        const GRID = '#contents.ytd-rich-grid-renderer';
        const CHANNEL_GRID = 'ytd-browse[page-subtype="channels"]'
            + ` ytd-rich-grid-renderer:not(:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2)) > ${GRID}`;
        const grids = [
            `ytd-browse[page-subtype="home"] ${GRID}`,
            `ytd-browse[page-subtype="subscriptions"]:not([data-ytkit-subscription-view]) ${GRID}`,
            CHANNEL_GRID
        ];
        const itemsOf = (grid) => [
            `${grid} > ytd-rich-item-renderer`,
            `${grid} > ytd-rich-grid-row ytd-rich-item-renderer`
        ];
        const items = grids.flatMap(itemsOf);
        const lockupScopes = [...items, SEARCH];
        const legacyCards = [...items, `${SEARCH} ytd-video-renderer`];
        const rowGrid = [
            ...legacyCards.map((card) => `${card} #dismissible`),
            // Video Hider can tag a search lockup itself as hidden.
            ...lockupScopes.map((scope) => `${scope} yt-lockup-view-model:not(.ytkit-video-hidden)`),
            ...lockupScopes.map((scope) => `${scope} .ytLockupViewModelHost`)
        ];
        const join = (selectors) => selectors.join(',\n            ');
        return `
            ${join(grids)} {
                display: flex !important;
                flex-direction: column !important;
                gap: 12px !important;
                width: 100% !important;
            }
            ${join(grids.flatMap((grid) => [`${grid} > ytd-rich-grid-row`, `${grid} > ytd-rich-grid-row > #contents`]))} {
                display: contents !important;
            }
            ${join([...items, `${SEARCH} ytd-video-renderer`, `${SEARCH} yt-lockup-view-model`]
                .map((card) => `${card}:not(.ytkit-video-hidden)`))} {
                display: block !important;
                width: 100% !important;
                max-width: none !important;
                margin: 0 !important;
            }
            ${join(rowGrid)} {
                display: grid !important;
                grid-template-columns: minmax(180px, min(32vw, 360px)) minmax(0, 1fr) !important;
                align-items: start !important;
                column-gap: 16px !important;
                width: 100% !important;
                min-width: 0 !important;
                margin: 0 !important;
            }
            ${join(lockupScopes.map((scope) => `${scope} yt-lockup-view-model > .ytLockupViewModelHost`))} {
                grid-column: 1 / -1 !important;
                grid-row: 1 !important;
            }
            ${join([
                ...legacyCards.flatMap((card) => [`${card} #dismissible > #thumbnail`, `${card} #dismissible > ytd-thumbnail`]),
                ...lockupScopes.flatMap((scope) => [
                    `${scope} yt-lockup-view-model > yt-thumbnail-view-model`,
                    `${scope} yt-lockup-view-model > a.yt-lockup-view-model__content-image`,
                    `${scope} .ytLockupViewModelHost > .ytLockupViewModelContentImage`
                ])
            ])} {
                grid-column: 1 !important;
                grid-row: 1 !important;
                width: 100% !important;
                min-width: 0 !important;
                max-width: none !important;
                margin: 0 !important;
                aspect-ratio: 16 / 9 !important;
            }
            ${join([
                ...legacyCards.flatMap((card) => [`${card} #dismissible > #details`, `${card} #dismissible > .text-wrapper`]),
                ...lockupScopes.flatMap((scope) => [
                    `${scope} yt-lockup-view-model > yt-lockup-metadata-view-model`,
                    `${scope} .ytLockupViewModelHost > .ytLockupViewModelMetadata`
                ])
            ])} {
                grid-column: 2 !important;
                grid-row: 1 !important;
                min-width: 0 !important;
                padding: 4px 0 !important;
            }
            ytd-browse[page-subtype="home"] ytd-rich-item-renderer #video-title,
            ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer #video-title,
            ytd-search[page-subtype="search"] ytd-video-renderer #video-title,
            ytd-browse[page-subtype="home"] yt-lockup-view-model a[title],
            ytd-browse[page-subtype="subscriptions"] yt-lockup-view-model a[title],
            ytd-search[page-subtype="search"] yt-lockup-view-model a[title] {
                display: -webkit-box !important;
                -webkit-box-orient: vertical !important;
                -webkit-line-clamp: 3 !important;
                overflow: hidden !important;
                white-space: normal !important;
            }
            ${join([
                ...legacyCards.map((card) => `${card} #metadata-line`),
                ...lockupScopes.map((scope) => `${scope} yt-lockup-metadata-view-model`)
            ])} {
                min-width: 0 !important;
                max-width: 100% !important;
                overflow: hidden !important;
            }
            @media (max-width: 700px) {
                ${join(rowGrid)} {
                    grid-template-columns: minmax(128px, 38vw) minmax(0, 1fr) !important;
                    column-gap: 10px !important;
                }
            }
        `;
    }

    // viewsOnSeparateLine. Since 2026-09-25 Home and Subscriptions cards print
    // the channel, the views and the age on one metadata row: channel name,
    // badge, an empty delimiter, the eye icon, views, delimiter, age. A long
    // channel name pushes the numbers out of the card. The row wraps at the
    // delimiter in front of the eye icon, which becomes a full-width line of
    // no height, and the channel name ends in an ellipsis short of the badge
    // so the badge stays on the first line. Cards that already print views on
    // a row of their own (channel shelves) have no delimiter before the eye
    // icon and are left alone. Rendered and measured 2026-10-10 on a live
    // channel shelf card rebuilt into the one-row form.
    function buildViewsOnSeparateLineCss() {
        const row = 'ytd-browse:is([page-subtype="home"], [page-subtype="subscriptions"]) ytd-rich-item-renderer'
            + ' .ytContentMetadataViewModelMetadataRow:has(> .ytContentMetadataViewModelDelimiter + .ytContentMetadataViewModelLeadingIcon)';
        return `
            ${row} {
                flex-wrap: wrap !important;
            }
            ${row} > .ytContentMetadataViewModelMetadataText:first-child {
                max-width: calc(100% - 20px) !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }
            ${row} > .ytContentMetadataViewModelDelimiter:has(+ .ytContentMetadataViewModelLeadingIcon) {
                flex-basis: 100% !important;
                height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
            }
        `;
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

    // v4.47.0 NF5 wave 3: lifecycle specs for the home-subs CSS-only
    // feature ids this module owns. These specs now own style injection
    // and body-class teardown via core/styles.js; ytkit.js's cssFeature()
    // is only the compatibility wrapper/fallback.
    const LIFECYCLE_SPECS = Object.freeze([
        createLifecycleSpec('hideCreateButton',        'nav',          buildHideCreateButtonCss,        ['all']),
        createLifecycleSpec('hideVoiceSearch',         'nav',          buildHideVoiceSearchCss,         ['all']),
        createLifecycleSpec('widenSearchBar',          'shell',        buildWidenSearchBarCss,          ['all']),
        withHoverPreviewPause(
            createLifecycleSpec('disablePlayOnHover',  'shorts',       buildDisablePlayOnHoverCss,      ['home', 'subscriptions', 'search', 'channel'])),
        createLifecycleSpec('fullWidthSubscriptions',  'shell',        buildFullWidthSubscriptionsCss,  ['subscriptions']),
        createLifecycleSpec('hideSubscriptionOptions', 'watch-player', buildHideSubscriptionOptionsCss, ['subscriptions']),
        createLifecycleSpec('hideSubscriptionsRelevantShelf', 'feed', buildHideSubscriptionsRelevantShelfCss, ['subscriptions']),
        createLifecycleSpec('listFeedLayout',           'feed',         buildListFeedLayoutCss,          ['home', 'subscriptions', 'search', 'channel']),
        createLifecycleSpec('fullTitles',              'feed',         buildFullTitlesCss,              ['all']),
        createLifecycleSpec('viewsOnSeparateLine',     'feed',         buildViewsOnSeparateLineCss,     ['home', 'subscriptions']),
    ]);

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.homeSubsCss = Object.freeze({
        buildFeedGridCss,
        buildStyledFilterChipsCss,
        buildHideCreateButtonCss,
        buildHideVoiceSearchCss,
        buildWidenSearchBarCss,
        buildDisablePlayOnHoverCss,
        createHoverPreviewPause,
        isHoverPreviewVideo,
        buildFullWidthSubscriptionsCss,
        buildHideSubscriptionOptionsCss,
        buildHideSubscriptionsRelevantShelfCss,
        buildListFeedLayoutCss,
        buildFullTitlesCss,
        buildViewsOnSeparateLineCss,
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
            buildFeedGridCss,
            buildStyledFilterChipsCss,
            buildHideCreateButtonCss,
            buildHideVoiceSearchCss,
            buildWidenSearchBarCss,
            buildDisablePlayOnHoverCss,
            createHoverPreviewPause,
            isHoverPreviewVideo,
            withHoverPreviewPause,
            buildFullWidthSubscriptionsCss,
            buildHideSubscriptionOptionsCss,
            buildHideSubscriptionsRelevantShelfCss,
            buildListFeedLayoutCss,
            buildFullTitlesCss,
            buildViewsOnSeparateLineCss,
            LIFECYCLE_SPECS
        };
    }
})();
