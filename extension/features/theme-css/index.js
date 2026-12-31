(() => {
    'use strict';

    // extension/features/theme-css/index.js
    //
    // v4.19.0 bundled peel for three small CSS-only theme features that
    // share a single pattern: read one or two schema settings, return a
    // pure CSS string. Each helper has its own monolith consumer; this
    // module just centralises the strings so they're testable in
    // isolation and reusable from the popup preview surfaces.
    //
    // Schema keys touched (category `shell`):
    //   customProgressBarColor (string)  — progress-bar swatch override
    //   customSelectionColor   (boolean) — gates the selection override
    //   selectionColor         (string)  — ::selection background
    //   grayscaleThumbnails    (boolean) — grayscale-on-rest thumbnails

    function isHexLike(value) {
        return typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value);
    }

    // customProgressBarColor: the prior inline implementation returned
    // *nothing* when the color matched the default '#ff0000' so the
    // monolith would skip the style-tag insertion entirely. Mirror that:
    // return `null` for the default, the CSS string otherwise.
    function buildProgressBarCss(settings) {
        const colour = (settings && settings.customProgressBarColor) || '#ff0000';
        if (!isHexLike(colour)) return null;
        if (colour.toLowerCase() === '#ff0000') return null;
        return '.ytp-play-progress, .ytp-swatch-background-color { background: ' + colour + ' !important; }'
            + ' .ytp-volume-slider-foreground::after { background: ' + colour + ' !important; }';
    }

    // customSelectionColor: the monolith block always emits the rules
    // when the master toggle is on. The pure helper is symmetric — it
    // emits the CSS unconditionally and lets the caller decide whether
    // to inject. Default selection color is the v0.1 schema fallback
    // '#2dd36f'.
    function buildSelectionColorCss(settings) {
        const colour = (settings && settings.selectionColor) || '#2dd36f';
        const safe = isHexLike(colour) ? colour : '#2dd36f';
        return '\n                    ::selection { background: ' + safe + ' !important; color: #000 !important; }\n'
            + '                    ::-moz-selection { background: ' + safe + ' !important; color: #000 !important; }\n                ';
    }

    // forceDarkEverywhere: parameter-less rules to drag YouTube's
    // non-standard pages (settings, about, embedded) into the same dark
    // surface tokens the main UI uses. Caller is responsible for the
    // `dark` attribute + `color-scheme: dark` documentElement bits —
    // those touch the DOM and stay in the monolith.
    function buildForceDarkEverywhereCss() {
        return '\n                    html[dark] { --yt-spec-base-background: #0f0f0f !important; --yt-spec-brand-background-solid: #0f0f0f !important; }\n'
            + '                    ytd-app, ytd-browse, ytd-page-manager, #content { background-color: #0f0f0f !important; }\n'
            + '                    body { background-color: #0f0f0f !important; color: #f1f1f1 !important; }\n'
            + '                    /* Force dark on non-standard pages */\n'
            + '                    .page-container, .yt-core-attributed-string, [light] { background: #0f0f0f !important; color: #f1f1f1 !important; }\n                ';
    }

    // themeAccentColor: only emits CSS when the accent is a valid hex
    // (#RGB / #RRGGBB / #RGBA / #RRGGBBAA, matching the prior inline
    // validation). Returns `null` otherwise so the monolith can skip the
    // style-tag insertion.
    const ACCENT_HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
    function accentRgbTuple(accent) {
        const raw = accent.slice(1);
        const rgbHex = raw.length <= 4
            ? raw.slice(0, 3).split('').map((digit) => digit + digit).join('')
            : raw.slice(0, 6);
        return [0, 2, 4].map((offset) => parseInt(rgbHex.slice(offset, offset + 2), 16)).join(',');
    }
    function buildAccentColorCss(settings) {
        const accent = settings && settings.themeAccentColor;
        if (!accent || !ACCENT_HEX_RE.test(accent)) return null;
        const rgb = accentRgbTuple(accent);
        return '\n                    :root { --ytkit-accent: ' + accent + ' !important; --ytkit-accent-rgb: ' + rgb + ' !important; }\n'
            + '                    .ytp-swatch-background-color, .ytp-play-progress,\n'
            + '                    #progress.ytd-thumbnail-overlay-resume-playback-renderer,\n'
            + '                    .ytwThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress,\n'
            + '                    .ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment {\n'
            + '                        background: ' + accent + ' !important;\n'
            + '                    }\n'
            // The second name is the newer chip-shape chip in chip-bar-view-model.
            // :root outranks Styled Filter Chips' active rule. A color theme
            // still wins with its own accent, as it does for --ytkit-accent.
            + '                    :root yt-chip-cloud-chip-renderer[selected],\n'
            + '                    :root .ytChipShapeActive {\n'
            + '                        background-color: ' + accent + ' !important;\n'
            + '                    }\n'
            + '                    ytd-toggle-button-renderer.style-default-active[is-icon-button] yt-icon {\n'
            + '                        color: ' + accent + ' !important;\n'
            + '                    }\n                ';
    }

    // compactUnfixedHeader: parameter-less rules that shrink the
    // masthead and let it scroll away. v4.22.0 peel.
    function buildCompactUnfixedHeaderCss() {
        return '\n                    #masthead-container { position: absolute !important; }\n'
            + '                    ytd-masthead { position: absolute !important; height: 40px !important; min-height: 40px !important; }\n'
            + '                    ytd-masthead #container.ytd-masthead { height: 40px !important; }\n'
            + '                    ytd-masthead #logo { height: 16px !important; }\n'
            + '                    ytd-masthead #search-form, ytd-masthead #search-input, ytd-masthead .ytSearchboxComponentInputBox, ytd-masthead .ytSearchboxComponentSearchButton { height: 32px !important; box-sizing: border-box !important; }\n'
            + '                    ytd-masthead yt-searchbox { margin-top: 8px !important; }\n'
            + '                    ytd-page-manager { margin-top: 40px !important; }\n'
            + '                    html[dark] #cinematics { top: 40px !important; }\n                ';
    }

    // hideVideoEndContent: parameter-less rules that suppress every
    // YouTube end-screen / end-card surface plus the fullscreen video
    // grid that shows after a video ends. v4.22.0 peel.
    function buildHideVideoEndContentCss() {
        return '\n                    .ytp-ce-element, .ytp-ce-covering-overlay, .ytp-ce-element-shadow,\n'
            + '                    .ytp-ce-covering-image, .ytp-ce-expanding-image,\n'
            + '                    .ytp-ce-element.ytp-ce-video, .ytp-ce-element.ytp-ce-channel,\n'
            + '                    .ytp-ce-element.ytp-ce-playlist,\n'
            + '                    .ytp-endscreen-content,\n'
            + '                    div.ytp-fullscreen-grid-stills-container { display: none !important; }\n                ';
    }

    // grayscaleThumbnails: pure constant — no parameters. Returned as a
    // function for symmetry with the other builders so the test surface
    // can call them uniformly. Home, Subscriptions, channel grids and the
    // watch sidebar draw yt-lockup-view-model cards, whose picture is a
    // yt-thumbnail-view-model; the channel avatar sits outside it. The
    // Shorts shelf draws ytm-shorts-lockup-view-model around the same
    // yt-thumbnail-view-model picture.
    function buildGrayscaleThumbnailsCss() {
        return '\n                    ytd-rich-item-renderer ytd-thumbnail img,\n'
            + '                    ytd-video-renderer ytd-thumbnail img,\n'
            + '                    ytd-grid-video-renderer ytd-thumbnail img,\n'
            + '                    ytd-compact-video-renderer ytd-thumbnail img,\n'
            + '                    yt-lockup-view-model yt-thumbnail-view-model img,\n'
            + '                    ytm-shorts-lockup-view-model yt-thumbnail-view-model img {\n'
            + '                        filter: grayscale(100%) !important;\n'
            + '                        transition: filter 0.3s ease !important;\n'
            + '                    }\n'
            + '                    ytd-rich-item-renderer:hover ytd-thumbnail img,\n'
            + '                    ytd-video-renderer:hover ytd-thumbnail img,\n'
            + '                    ytd-grid-video-renderer:hover ytd-thumbnail img,\n'
            + '                    ytd-compact-video-renderer:hover ytd-thumbnail img,\n'
            + '                    yt-lockup-view-model:hover yt-thumbnail-view-model img,\n'
            + '                    ytm-shorts-lockup-view-model:hover yt-thumbnail-view-model img {\n'
            + '                        filter: grayscale(0%) !important;\n'
            + '                    }\n                ';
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

    // v4.47.0 NF5 wave 3: lifecycle specs for the seven theme-css
    // feature ids this module owns. The specs now carry the style
    // injection/teardown implementation via core/styles.js; manual
    // feature blocks can delegate once their non-CSS side effects move.
    // The categories below match the settings-schema entries — schema
    // parity is pinned by the hardening test.
    const LIFECYCLE_SPECS = Object.freeze([
        createLifecycleSpec('customProgressBarColor', 'shell',        buildProgressBarCss,          ['watch', 'shorts', 'embed']),
        createLifecycleSpec('customSelectionColor',   'shell',        buildSelectionColorCss,       ['all']),
        createLifecycleSpec('grayscaleThumbnails',    'shell',        buildGrayscaleThumbnailsCss,  ['home', 'subscriptions', 'search', 'channel', 'watch']),
        createLifecycleSpec('forceDarkEverywhere',    'shell',        buildForceDarkEverywhereCss,  ['all']),
        createLifecycleSpec('themeAccentColor',       'shell',        buildAccentColorCss,          ['all']),
        createLifecycleSpec('compactUnfixedHeader',   'shell',        buildCompactUnfixedHeaderCss, ['all']),
        createLifecycleSpec('hideVideoEndContent',    'watch-player', buildHideVideoEndContentCss,  ['watch', 'shorts', 'embed']),
    ]);

    // YouTube sets some video titles in its condensed "YouTube Marquee" face.
    // Every value is a fixed stack: the setting only picks one of these keys.
    const TITLE_FONT_STACKS = Object.freeze({
        roboto: 'Roboto, Arial, sans-serif',
        system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        readable: '"Atkinson Hyperlegible", "OpenDyslexic", Verdana, Tahoma, sans-serif'
    });

    // Feed cards old and new, DeArrow's title in either, the watch page, a
    // Short, the end screen and the full-screen player.
    const VIDEO_TITLES = [
        '#video-title', '#video-title-link', '.daCustomTitle',
        '.ytLockupMetadataViewModelTitle', '.yt-lockup-metadata-view-model__title',
        '.shortsLockupViewModelHostMetadataTitle', 'yt-shorts-video-title-view-model',
        'ytd-watch-metadata #title h1',
        '.ytp-videowall-still-info-title', '.ytPlayerOverlayVideoDetailsRendererTitle'
    ].join(', ');

    // The ids in the list put this above UI Font's rule, so the two can be
    // set apart. Theater Split styles the title itself and reads the variable.
    function buildTitleFontCss(settings) {
        const stack = TITLE_FONT_STACKS[settings && settings.titleFontFamily];
        if (!stack) return null;
        return `html :is(${VIDEO_TITLES}), html :is(${VIDEO_TITLES}) * { font-family: ${stack} !important; } html { --ytkit-title-font: ${stack}; }`;
    }

    function createTitleFontFeature({ injectStyle, appState, t }) {
        return {
            id: 'titleFontFamily',
            name: t('feature_titleFontFamily_name', 'Title Font'),
            description: t('feature_titleFontFamily_desc', 'Changes the font of video titles only, on feeds, beside the player and above the description. Pick Roboto to get YouTube\'s older title font back.'),
            group: 'Theme',
            icon: 'type',
            type: 'select',
            settingKey: 'titleFontFamily',
            options: {
                default: t('uiFontDefault', 'YouTube default'),
                roboto: 'Roboto',
                system: t('uiFontSystem', 'System UI'),
                readable: t('uiFontReadable', 'High-legibility (dyslexia-friendly)')
            },
            _styleElement: null,
            init() {
                this.destroy();
                const css = buildTitleFontCss(appState.settings);
                if (css) this._styleElement = injectStyle(css, this.id, true);
            },
            destroy() {
                this._styleElement?.remove();
                this._styleElement = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.themeCss = Object.freeze({
        buildTitleFontCss,
        createTitleFontFeature,
        buildProgressBarCss,
        buildSelectionColorCss,
        buildGrayscaleThumbnailsCss,
        buildForceDarkEverywhereCss,
        buildAccentColorCss,
        buildCompactUnfixedHeaderCss,
        buildHideVideoEndContentCss,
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
            buildTitleFontCss,
            createTitleFontFeature,
            buildProgressBarCss,
            buildSelectionColorCss,
            buildGrayscaleThumbnailsCss,
            buildForceDarkEverywhereCss,
            buildAccentColorCss,
            buildCompactUnfixedHeaderCss,
            buildHideVideoEndContentCss,
            LIFECYCLE_SPECS
        };
    }
})();
