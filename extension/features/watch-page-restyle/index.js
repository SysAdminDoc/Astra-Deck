(() => {
    'use strict';

    // extension/features/watch-page-restyle/index.js
    //
    // Watch Page Restyle: the cleaner title, description and details under a
    // video, and the native menus that open over them.

    function createWatchPageRestyleFeature({
        t, PageTypes, injectStyle, stripCommentRestyleCss
    }) {
        return {
            id: 'watchPageRestyle',
            name: t('feature_watchPageRestyle_name', 'Watch Page Restyle'),
            description: t('feature_watchPageRestyle_desc', 'Gives the title, description and details under a video a cleaner layout. YouTube\'s own buttons stay.'),
            group: 'Theme',
            icon: 'layout',
            pages: [PageTypes.WATCH],
            _styleElement: null,
            _commentHeaderStyleElement: null,
            _popupStyleElement: null,
            init() {
                // CSS selectors are scoped to ytd-watch-metadata — safe to inject globally
                // (removing path guard so styles persist across SPA navigations)
                const css = `ytd-watch-metadata[style*="--yt-saturated"]{--yt-saturated-base-background:transparent !important;--yt-saturated-raised-background:transparent !important;--yt-saturated-additive-background:transparent !important;--yt-saturated-text-primary:rgba(255,255,255,0.95) !important;--yt-saturated-text-secondary:rgba(255,255,255,0.6) !important;--yt-saturated-overlay-background:transparent !important}ytd-watch-metadata h1.ytd-watch-metadata yt-formatted-string{font-size:1.55rem !important;line-height:2rem !important;font-weight:700 !important;letter-spacing: 0 !important;color:rgba(255,255,255,0.97) !important;text-shadow:0 1px 2px rgba(0,0,0,0.2) !important}ytd-watch-metadata #title.ytd-watch-metadata{margin-bottom:2px !important}ytd-watch-metadata #top-row{display:flex !important;flex-wrap:nowrap !important;align-items:center !important;gap:0 !important;margin-bottom:6px !important;padding:10px 0 8px !important}ytd-watch-metadata[actions-on-separate-line] #top-row{flex-wrap:wrap !important}#owner.ytd-watch-metadata{display:flex !important;align-items:center !important;gap:8px !important;margin-bottom:0 !important;padding:0 !important;flex-shrink:0 !important;margin-right:auto !important}#owner.ytd-watch-metadata>#ytkit-watch-btn,#owner.ytd-watch-metadata>#ytkit-page-btn-watch{order:99 !important}#owner.ytd-watch-metadata ytd-video-owner-renderer #avatar{width:32px !important;height:32px !important;margin-right:0 !important}#owner.ytd-watch-metadata ytd-video-owner-renderer #avatar img{width:32px !important;height:32px !important;border-radius:50% !important;border:1.5px solid rgba(var(--ytkit-accent-rgb),0.2) !important}#owner.ytd-watch-metadata ytd-video-owner-renderer{display:flex !important;align-items:center !important;gap:8px !important;min-width:0 !important}ytd-video-owner-renderer #upload-info{gap:0 !important}ytd-video-owner-renderer #channel-name{font-size:13px !important;font-weight:600 !important}ytd-video-owner-renderer #owner-sub-count{font-size:11px !important;opacity:0.4 !important;line-height:1.2 !important}ytd-watch-metadata #subscribe-button{margin:0 !important}ytd-watch-metadata #subscribe-button .yt-spec-button-shape-next,#notification-preference-button .yt-spec-button-shape-next{height:28px !important;font-size:11px !important;padding:0 12px !important;border-radius: 12px !important;min-height:unset !important}#notification-preference-button .yt-spec-button-shape-next{padding:0 6px !important}yt-animated-action .ytAnimatedActionLottie,yt-animated-action .ytAnimatedActionContentWithBackground .ytAnimatedActionLottie{display:none !important}ytd-watch-metadata #actions.ytd-watch-metadata,#actions.item.style-scope.ytd-watch-metadata{flex:0 0 auto !important;min-width:0 !important;margin-left:auto !important}ytd-watch-metadata #actions-inner{display:flex !important;flex-wrap:wrap !important;gap:5px !important;align-items:center !important;justify-content:flex-end !important}#menu.ytd-watch-metadata{margin:0 !important}#top-level-buttons-computed.style-scope.ytd-menu-renderer{display:flex !important;flex-wrap:wrap !important;gap:5px !important;align-items:center !important}ytd-watch-metadata #actions ytd-menu-renderer>yt-icon-button,ytd-watch-metadata #actions ytd-menu-renderer>yt-button-shape:last-child{display:none !important}ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next{height:30px !important;min-height:unset !important;min-width:unset !important;padding:0 12px !important;font-size:12px !important;border-radius:6px !important;background:rgba(255,255,255,0.05) !important;border:1px solid rgba(255,255,255,0.07) !important;color:rgba(255,255,255,0.7) !important;font-weight:500 !important;transition:all 0.2s ease !important}ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next:hover{background:rgba(var(--ytkit-accent-rgb),0.1) !important;border-color:rgba(var(--ytkit-accent-rgb),0.2) !important;color:rgba(255,255,255,0.95) !important}segmented-like-dislike-button-view-model .ytSegmentedLikeDislikeButtonViewModelSegmentedButtonsWrapper{gap:5px !important}ytd-watch-metadata .yt-spec-button-shape-next--segmented-start,ytd-watch-metadata .yt-spec-button-shape-next--segmented-end{border-radius:6px !important}ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next__icon{margin-right:3px !important}ytd-watch-metadata #top-level-buttons-computed yt-icon,ytd-watch-metadata #top-level-buttons-computed .ytIconWrapperHost{width:16px !important;height:16px !important}dislike-button-view-model .yt-spec-button-shape-next{padding:0 8px !important}.ytkit-local-dl-btn{height:30px !important;min-height:unset !important;padding:0 10px !important;font-size:12px !important;border-radius:6px !important;margin-left:0 !important;background:rgba(255,255,255,0.05) !important;border:1px solid rgba(255,255,255,0.07) !important;color:rgba(255,255,255,0.7) !important;font-weight:500 !important;font-family:"Roboto","Arial",sans-serif !important;gap:4px !important;transition:all 0.2s ease !important}.ytkit-local-dl-btn:hover{background:rgba(var(--ytkit-accent-rgb),0.1) !important;border-color:rgba(var(--ytkit-accent-rgb),0.2) !important;color:rgba(255,255,255,0.95) !important}.ytkit-local-dl-btn svg{width:14px !important;height:14px !important}.ytkit-local-dl-btn svg path{fill:currentColor !important}.ytkit-pc-wrap{margin-left:0 !important}.ytkit-pc-wrap .ytkit-pc-x{top:-4px !important;right:-4px !important;width:14px !important;height:14px !important;font-size:9px !important}ytd-watch-flexy .ytkit-trigger-btn{width:26px !important;height:26px !important;padding:4px !important;background:transparent !important;border:1px solid rgba(255,255,255,0.06) !important;border-radius:6px !important;opacity:0.35 !important;transition:opacity 0.15s,background 0.15s !important}ytd-watch-flexy .ytkit-trigger-btn:hover{opacity:0.9 !important;background:rgba(255,255,255,0.08) !important;border-color:rgba(255,255,255,0.12) !important}ytd-watch-metadata #description.ytd-watch-metadata,ytd-watch-metadata ytd-text-inline-expander{background:rgba(255,255,255,0.02) !important;border:1px solid rgba(255,255,255,0.04) !important;border-left:2px solid rgba(var(--ytkit-accent-rgb),0.25) !important;border-radius:6px !important;padding:10px 14px !important;margin-top:6px !important;transition:border-color 0.2s ease,background 0.2s ease !important}ytd-watch-metadata #description.ytd-watch-metadata:hover,ytd-watch-metadata ytd-text-inline-expander:hover{background:rgba(255,255,255,0.035) !important;border-color:rgba(255,255,255,0.06) !important;border-left-color:rgba(var(--ytkit-accent-rgb),0.4) !important}ytd-watch-metadata #description-inner{margin:0 !important}ytd-watch-metadata #description tp-yt-paper-button#expand,ytd-watch-metadata #description tp-yt-paper-button#collapse,ytd-text-inline-expander #expand,ytd-text-inline-expander #collapse{font-size:12px !important;font-weight:500 !important;color:inherit !important;text-transform:none !important;margin-top:6px !important;padding:2px 0 !important}ytd-watch-metadata #description-inline-expander #snippet{font-size:13px !important;line-height:1.6 !important;color:var(--ytkit-split-theme-muted,rgba(255,255,255,0.55)) !important}ytd-watch-metadata #info-container{font-size:12px !important;color:rgba(255,255,255,0.35) !important}ytd-watch-metadata #info span,ytd-watch-metadata #info-text{font-size:12px !important}#bottom-row.ytd-watch-metadata{margin-top:0 !important;margin-right:0 !important;gap:4px !important;padding:4px 0 !important}ytd-engagement-panel-title-header-renderer{padding:8px 16px !important}#below.ytd-watch-flexy{padding-bottom:12px !important}ytd-watch-metadata{min-height:unset !important}ytd-video-description-infocards-section-renderer{padding:8px 0 !important;margin-top:8px !important}ytd-video-description-music-section-renderer,ytd-video-description-transcript-section-renderer{padding:6px 0 !important}ytd-comments-header-renderer{min-height:0 !important;padding:12px 0 8px !important;margin:8px 0 4px 0 !important;border-top:1px solid rgba(255,255,255,0.05) !important}ytd-comments-header-renderer #count{font-size:13px !important;font-weight:600 !important;color:rgba(255,255,255,0.5) !important;letter-spacing: 0 !important}ytd-comments-header-renderer #sort-menu{opacity:0.5 !important;transition:opacity 0.2s !important}ytd-comments-header-renderer #sort-menu:hover{opacity:1 !important}ytd-comments-header-renderer ytd-comment-simplebox-renderer{margin:0 0 8px 0 !important;padding:0 !important}ytd-comments-header-renderer ytd-comment-simplebox-renderer #placeholder-area{background:rgba(255,255,255,0.03) !important;border:1px solid rgba(255,255,255,0.06) !important;border-radius:8px !important;padding:10px 14px !important;font-size:13px !important;color:rgba(255,255,255,0.3) !important;transition:border-color 0.2s !important}ytd-comments-header-renderer ytd-comment-simplebox-renderer #placeholder-area:hover{border-color:rgba(var(--ytkit-accent-rgb),0.25) !important}ytd-comments-header-renderer ytd-comment-simplebox-renderer #avatar{width:28px !important;height:28px !important}ytd-comments-header-renderer ytd-comment-simplebox-renderer #avatar img{width:28px !important;height:28px !important;border-radius:50% !important}h1.style-scope.ytd-watch-metadata{margin-top:20px !important;font-weight:900 !important;font-style:normal !important;text-align:center !important;text-transform:capitalize !important;max-width:100% !important;overflow:hidden !important;text-overflow:ellipsis !important}yt-formatted-string.style-scope.ytd-watch-metadata{margin-bottom:0 !important;word-break:break-word !important;overflow-wrap:break-word !important}#primary.ytd-watch-flexy{max-width:100% !important}ytd-watch-metadata{max-width:100% !important;overflow:hidden !important}#title.ytd-watch-metadata{max-width:100% !important;overflow:hidden !important}div.yt-spec-touch-feedback-shape__fill{display:none !important}div.yt-spec-touch-feedback-shape__stroke{display:none !important}yt-touch-feedback-shape.yt-spec-touch-feedback-shape.yt-spec-touch-feedback-shape--touch-response{display:none !important}yt-formatted-string.count-text.style-scope.ytd-comments-header-renderer{display:inline !important}yt-formatted-string.style-scope.ytd-video-owner-renderer{display:inline !important}ytd-watch-flexy button.ytkit-trigger-btn{display:inline-flex !important}ytd-watch-flexy yt-icon.style-scope.ytd-logo{display:inline-flex !important}div.item.style-scope.ytd-watch-metadata{display:flex !important}ytd-watch-metadata #info-container span.style-scope.yt-formatted-string{display:inline !important}#actions.ytd-watch-metadata button.yt-spec-button-shape-next.yt-spec-button-shape-next--tonal.yt-spec-button-shape-next--mono.yt-spec-button-shape-next--size-m.yt-spec-button-shape-next--icon-leading.yt-spec-button-shape-next--segmented-start.yt-spec-button-shape-next--enable-backdrop-filter-experiment{text-align:right !important}ytd-comment-view-model span.style-scope.yt-formatted-string,ytd-comment-renderer span.style-scope.yt-formatted-string,ytd-comment-thread-renderer span.style-scope.yt-formatted-string,ytd-comments-header-renderer span.style-scope.yt-formatted-string,ytd-comment-simplebox-renderer span.style-scope.yt-formatted-string{display:inline !important}ytd-comment-view-model yt-formatted-string,ytd-comment-renderer yt-formatted-string{display:inline !important}ytd-comments#comments{display:block !important;visibility:visible !important}ytd-comments#comments ytd-item-section-renderer{display:block !important}div.thread-hitbox.style-scope.ytd-comment-thread-renderer{display:none !important}html:not([dark]) ytd-watch-metadata[style*="--yt-saturated"]{--yt-saturated-text-primary:var(--yt-spec-text-primary,#0f0f0f) !important;--yt-saturated-text-secondary:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-watch-metadata h1.ytd-watch-metadata yt-formatted-string{color:var(--yt-spec-text-primary,#0f0f0f) !important;text-shadow:none !important}html:not([dark]) ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next,html:not([dark]) .ytkit-local-dl-btn{background:rgba(0,0,0,0.05) !important;border-color:rgba(0,0,0,0.1) !important;color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next:hover,html:not([dark]) .ytkit-local-dl-btn:hover{background:rgba(var(--ytkit-accent-rgb),0.12) !important;border-color:rgba(var(--ytkit-accent-rgb),0.38) !important;color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-watch-flexy .ytkit-trigger-btn{border-color:rgba(0,0,0,0.12) !important}html:not([dark]) ytd-watch-flexy .ytkit-trigger-btn:hover{background:rgba(0,0,0,0.06) !important;border-color:rgba(0,0,0,0.2) !important}html:not([dark]) ytd-watch-metadata #description.ytd-watch-metadata,html:not([dark]) ytd-watch-metadata ytd-text-inline-expander{background:rgba(0,0,0,0.03) !important;border-color:rgba(0,0,0,0.08) !important}html:not([dark]) ytd-watch-metadata #description.ytd-watch-metadata:hover,html:not([dark]) ytd-watch-metadata ytd-text-inline-expander:hover{background:rgba(0,0,0,0.05) !important;border-color:rgba(0,0,0,0.12) !important}html:not([dark]) ytd-watch-metadata #description-inline-expander #snippet{color:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-watch-metadata #info-container{color:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-comments-header-renderer{border-top-color:rgba(0,0,0,0.1) !important}html:not([dark]) ytd-comments-header-renderer #count{color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-comments-header-renderer ytd-comment-simplebox-renderer #placeholder-area{background:rgba(0,0,0,0.03) !important;border-color:rgba(0,0,0,0.1) !important;color:var(--yt-spec-text-secondary,#606060) !important}`;
                const saferCssTransforms = [
                    [
                        'ytd-watch-metadata #actions ytd-menu-renderer>yt-icon-button,ytd-watch-metadata #actions ytd-menu-renderer>yt-button-shape:last-child{display:none !important}',
                        ''
                    ],
                    [
                        'div.thread-hitbox.style-scope.ytd-comment-thread-renderer{display:none !important}',
                        ''
                    ],
                    [
                        'h1.style-scope.ytd-watch-metadata{margin-top:20px !important;font-weight:900 !important;font-style:normal !important;text-align:center !important;text-transform:capitalize !important;max-width:100% !important;overflow:hidden !important;text-overflow:ellipsis !important}',
                        'h1.style-scope.ytd-watch-metadata{margin-top:0 !important;max-width:100% !important}'
                    ],
                    [
                        '#primary.ytd-watch-flexy{max-width:100% !important}ytd-watch-metadata{max-width:100% !important;overflow:hidden !important}#title.ytd-watch-metadata{max-width:100% !important;overflow:hidden !important}',
                        '#primary.ytd-watch-flexy{max-width:100% !important}ytd-watch-metadata{max-width:100% !important}#title.ytd-watch-metadata{max-width:100% !important}'
                    ],
                    [
                        'div.yt-spec-touch-feedback-shape__fill{display:none !important}div.yt-spec-touch-feedback-shape__stroke{display:none !important}yt-touch-feedback-shape.yt-spec-touch-feedback-shape.yt-spec-touch-feedback-shape--touch-response{display:none !important}',
                        ''
                    ],
                    [
                        'yt-formatted-string.count-text.style-scope.ytd-comments-header-renderer{display:inline !important}',
                        ''
                    ],
                    [
                        'yt-formatted-string.style-scope.ytd-video-owner-renderer{display:inline !important}',
                        ''
                    ],
                    [
                        'ytd-watch-flexy yt-icon.style-scope.ytd-logo{display:inline-flex !important}',
                        ''
                    ],
                    [
                        'div.item.style-scope.ytd-watch-metadata{display:flex !important}',
                        ''
                    ],
                    [
                        'ytd-watch-metadata #info-container span.style-scope.yt-formatted-string{display:inline !important}',
                        ''
                    ],
                    [
                        '#actions.ytd-watch-metadata button.yt-spec-button-shape-next.yt-spec-button-shape-next--tonal.yt-spec-button-shape-next--mono.yt-spec-button-shape-next--size-m.yt-spec-button-shape-next--icon-leading.yt-spec-button-shape-next--segmented-start.yt-spec-button-shape-next--enable-backdrop-filter-experiment{text-align:right !important}',
                        ''
                    ],
                    [
                        'ytd-comment-view-model span.style-scope.yt-formatted-string,ytd-comment-renderer span.style-scope.yt-formatted-string,ytd-comment-thread-renderer span.style-scope.yt-formatted-string,ytd-comments-header-renderer span.style-scope.yt-formatted-string,ytd-comment-simplebox-renderer span.style-scope.yt-formatted-string{display:inline !important}',
                        ''
                    ],
                    [
                        'ytd-comment-view-model yt-formatted-string,ytd-comment-renderer yt-formatted-string{display:inline !important}',
                        ''
                    ],
                    [
                        'ytd-comments#comments{display:block !important;visibility:visible !important}ytd-comments#comments ytd-item-section-renderer{display:block !important}',
                        ''
                    ],
                ];
                const saferCss = saferCssTransforms.reduce(
                    (value, [unsafeFragment, safeFragment]) => value.replace(unsafeFragment, safeFragment),
                    css
                );
                const popupCss = `
                    html.ytkit-watch-restyle {
                        --ytkit-native-menu-panel: #0d1928;
                        --ytkit-native-menu-row: rgba(151, 178, 208, 0.06);
                        --ytkit-native-menu-row-hover: rgba(151, 178, 208, 0.13);
                        --ytkit-native-menu-row-selected: rgba(var(--ytkit-accent-rgb), 0.14);
                        --ytkit-native-menu-border: rgba(151, 178, 208, 0.24);
                        --ytkit-native-menu-text: #f5f7fb;
                        --ytkit-native-menu-muted: #aab7c8;
                        --ytkit-native-menu-shadow: 0 18px 42px rgba(0, 0, 0, 0.34);
                    }

                    html.ytkit-watch-restyle:not([dark]) {
                        --ytkit-native-menu-panel: #ffffff;
                        --ytkit-native-menu-row: rgba(30, 53, 78, 0.04);
                        --ytkit-native-menu-row-hover: rgba(30, 53, 78, 0.09);
                        --ytkit-native-menu-row-selected: rgba(var(--ytkit-accent-rgb), 0.10);
                        --ytkit-native-menu-border: rgba(30, 53, 78, 0.22);
                        --ytkit-native-menu-text: #172335;
                        --ytkit-native-menu-muted: #536278;
                        --ytkit-native-menu-shadow: 0 18px 42px rgba(20, 35, 54, 0.18);
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app):has(ytd-menu-popup-renderer :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) {
                        margin-top: 8px !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) #contentWrapper:has(ytd-menu-popup-renderer :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) {
                        border-radius: 8px !important;
                        border: 1px solid var(--ytkit-native-menu-border) !important;
                        background: var(--ytkit-native-menu-panel) !important;
                        box-shadow: var(--ytkit-native-menu-shadow) !important;
                        backdrop-filter: none;
                        overflow: hidden !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) {
                        min-width: 224px !important;
                        max-width: min(280px, calc(100vw - 24px)) !important;
                        max-height: min(320px, calc(100vh - 32px)) !important;
                        margin: 0 !important;
                        padding: 8px !important;
                        border: none !important;
                        background: transparent !important;
                        box-shadow: none !important;
                        color: var(--ytkit-native-menu-text) !important;
                        box-sizing: border-box !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) tp-yt-paper-listbox {
                        padding: 0 !important;
                        background: transparent !important;
                        outline: none !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) #footer:empty {
                        display: none !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) {
                        display: block !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        box-sizing: border-box !important;
                        margin: 0 !important;
                        padding: 0 0 0 0 !important;
                        border: 1px solid transparent !important;
                        border-radius: 6px !important;
                        background: transparent !important;
                        box-shadow: none !important;
                        overflow: hidden !important;
                        transition:
                            background 160ms ease,
                            border-color 160ms ease,
                            color 160ms ease,
                            transform 160ms ease !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) ytd-menu-navigation-item-renderer > a {
                        display: block !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        color: inherit !important;
                        text-decoration: none !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) tp-yt-paper-item {
                        width: 100% !important;
                        max-width: 100% !important;
                        min-height: 42px !important;
                        padding: 0 12px !important;
                        margin: 0 !important;
                        border: none !important;
                        border-radius: inherit !important;
                        background: transparent !important;
                        color: var(--ytkit-native-menu-text) !important;
                        -webkit-text-fill-color: var(--ytkit-native-menu-text) !important;
                        box-shadow: none !important;
                        box-sizing: border-box !important;
                        overflow: visible !important;
                        transition: none !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer):hover,
                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer):focus-within {
                        border-color: var(--ytkit-native-menu-border) !important;
                        background: var(--ytkit-native-menu-row-hover) !important;
                        color: var(--ytkit-native-menu-text) !important;
                        transform: translateY(-1px) !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer).iron-selected,
                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)[aria-selected="true"] {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.42) !important;
                        background: var(--ytkit-native-menu-row-selected) !important;
                        color: var(--ytkit-native-menu-text) !important;
                        box-shadow: none !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) yt-icon,
                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) svg {
                        width: 18px !important;
                        height: 18px !important;
                        margin-right: 10px !important;
                        color: inherit !important;
                        fill: currentColor !important;
                        vertical-align: middle !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) yt-formatted-string {
                        display: inline-block !important;
                        min-width: 0 !important;
                        color: inherit !important;
                        font-size: 12.5px !important;
                        line-height: 1.3 !important;
                        font-weight: 600 !important;
                        letter-spacing: 0 !important;
                        white-space: normal !important;
                        vertical-align: middle !important;
                    }

                    :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) ytd-menu-popup-renderer:has(:is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)) :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer) ytd-badge-supported-renderer {
                        display: none !important;
                    }

                    tp-yt-iron-dropdown:has(tp-yt-paper-listbox.yt-dropdown-menu) {
                        margin-top: 8px !important;
                    }

                    tp-yt-iron-dropdown #contentWrapper:has(tp-yt-paper-listbox.yt-dropdown-menu) {
                        border-radius: 8px !important;
                        border: 1px solid var(--ytkit-native-menu-border) !important;
                        background: var(--ytkit-native-menu-panel) !important;
                        box-shadow: var(--ytkit-native-menu-shadow) !important;
                        backdrop-filter: none;
                        overflow: hidden !important;
                    }

                    tp-yt-iron-dropdown .dropdown-content.style-scope.tp-yt-paper-menu-button:has(tp-yt-paper-listbox.yt-dropdown-menu) {
                        min-width: 252px !important;
                        max-width: min(320px, calc(100vw - 24px)) !important;
                        max-height: min(320px, calc(100vh - 32px)) !important;
                        margin: 0 !important;
                        padding: 8px !important;
                        background: transparent !important;
                        box-sizing: border-box !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu {
                        display: grid !important;
                        gap: 4px !important;
                        padding: 0 !important;
                        background: transparent !important;
                        outline: none !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu {
                        display: block !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        border: 1px solid transparent !important;
                        border-radius: 6px !important;
                        color: var(--ytkit-native-menu-text) !important;
                        -webkit-text-fill-color: var(--ytkit-native-menu-text) !important;
                        text-decoration: none !important;
                        background: transparent !important;
                        box-sizing: border-box !important;
                        transition:
                            background 160ms ease,
                            border-color 160ms ease,
                            color 160ms ease,
                            transform 160ms ease !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu:hover,
                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu:focus-visible {
                        border-color: var(--ytkit-native-menu-border) !important;
                        background: var(--ytkit-native-menu-row-hover) !important;
                        color: var(--ytkit-native-menu-text) !important;
                        outline: none !important;
                        transform: translateY(-1px) !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu.iron-selected,
                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu[aria-selected="true"] {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.42) !important;
                        background: var(--ytkit-native-menu-row-selected) !important;
                        color: var(--ytkit-native-menu-text) !important;
                        box-shadow: none !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu tp-yt-paper-item {
                        width: 100% !important;
                        min-height: 54px !important;
                        margin: 0 !important;
                        padding: 0 14px !important;
                        border: none !important;
                        border-radius: inherit !important;
                        background: transparent !important;
                        box-shadow: none !important;
                        box-sizing: border-box !important;
                        color: inherit !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu yt-icon,
                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu > a.yt-simple-endpoint.yt-dropdown-menu svg {
                        width: 18px !important;
                        height: 18px !important;
                        margin-right: 12px !important;
                        color: inherit !important;
                        fill: currentColor !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu tp-yt-paper-item-body {
                        min-width: 0 !important;
                        padding: 10px 0 !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu #item-with-badge {
                        display: flex !important;
                        align-items: center !important;
                        justify-content: space-between !important;
                        gap: 10px !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu .item.style-scope.yt-dropdown-menu {
                        color: inherit !important;
                        font-size: 13px !important;
                        line-height: 1.25 !important;
                        font-weight: 700 !important;
                        letter-spacing: 0 !important;
                    }

                    tp-yt-iron-dropdown tp-yt-paper-listbox.yt-dropdown-menu #subtitle.style-scope.yt-dropdown-menu {
                        margin-top: 3px !important;
                        color: var(--ytkit-native-menu-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-native-menu-muted) !important;
                        font-size: 11px !important;
                        line-height: 1.35 !important;
                        font-weight: 500 !important;
                        white-space: normal !important;
                    }

                    html.ytkit-watch-restyle :is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app) :is(
                        ytd-menu-popup-renderer,
                        tp-yt-paper-listbox,
                        tp-yt-paper-item,
                        yt-formatted-string,
                        .item,
                        #label,
                        #text
                    ) {
                        color: var(--ytkit-native-menu-text) !important;
                        -webkit-text-fill-color: var(--ytkit-native-menu-text) !important;
                        opacity: 1 !important;
                    }

                    /* Normal watch shell follows the shared surface tokens in both themes. */
                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) :is(
                        ytd-watch-metadata h1,
                        ytd-watch-metadata h1 *,
                        ytd-watch-metadata #channel-name,
                        ytd-watch-metadata #channel-name *,
                        ytd-watch-metadata #actions,
                        ytd-watch-metadata #actions *
                    ) {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata :is(
                        #owner-sub-count,
                        #owner-sub-count *,
                        #info-container,
                        #info-container *,
                        #info-text,
                        #info-text *
                    ) {
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata :is(
                        #owner,
                        #description,
                        ytd-text-inline-expander
                    ) {
                        border-color: var(--ytkit-watch-border) !important;
                        background: var(--ytkit-watch-raised) !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-masthead :is(
                        ytd-searchbox #container,
                        ytd-searchbox #search-input,
                        ytd-searchbox input#search,
                        #search-form
                    ) {
                        border-color: var(--ytkit-watch-border-strong) !important;
                        border-radius: 8px !important;
                        background: var(--ytkit-watch-raised) !important;
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-topbar-logo-renderer #logo-icon {
                        color: var(--ytkit-watch-text) !important;
                    }

                    /* Related content stays legible beside normal and native Theater players. */
                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) :is(
                        #related,
                        ytd-watch-next-secondary-results-renderer,
                        ytd-live-chat-frame#chat
                    ) {
                        border-color: var(--ytkit-watch-border) !important;
                        background: transparent !important;
                        color: var(--ytkit-watch-text) !important;
                        color-scheme: inherit !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) :is(
                        #related #video-title,
                        #related #video-title-link,
                        #related .ytLockupMetadataViewModelTitle,
                        ytd-watch-next-secondary-results-renderer #video-title,
                        ytd-watch-next-secondary-results-renderer .ytLockupMetadataViewModelTitle
                    ) {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) :is(
                        #related #metadata-line,
                        #related #channel-name,
                        #related .ytContentMetadataViewModelMetadataText,
                        ytd-watch-next-secondary-results-renderer #metadata-line,
                        ytd-watch-next-secondary-results-renderer .ytContentMetadataViewModelMetadataText
                    ) {
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        opacity: 1 !important;
                    }

                    /* Normal watch comments stay themed even when Studio Comments is disabled. */
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments ytd-comments-header-renderer {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                    }

                    /* YouTube draws the channel owner's name as a chip in the opposite of the page's colors. The fill above inherits onto it, white on white in dark mode and dark on dark in light, so the chip takes this look's raised surface instead. */
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments ytd-author-comment-badge-renderer[creator] {
                        --ytd-author-comment-badge-background-color: var(--ytkit-watch-raised) !important;
                        --ytd-author-comment-badge-icon-color: var(--ytkit-watch-text) !important;
                        background-color: var(--ytkit-watch-raised) !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments ytd-author-comment-badge-renderer[creator] yt-icon {
                        color: var(--ytkit-watch-text) !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comments-header-renderer #count#count,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comments-header-renderer #sort-menu#sort-menu,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comments-header-renderer #sort-menu#sort-menu *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #author-text#author-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #author-text#author-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content-text#content-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content-text#content-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content-text#content-text *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content-text#content-text *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar * {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #published-time-text#published-time-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #published-time-text#published-time-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #vote-count-middle#vote-count-middle,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #vote-count-middle#vote-count-middle {
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content#content,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content#content,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content-text#content-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content-text#content-text {
                        background: transparent !important;
                        background-image: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ) {
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        min-width: 30px !important;
                        min-height: 30px !important;
                        height: 30px !important;
                        padding: 0 9px !important;
                        border: 1px solid transparent !important;
                        border-radius: 6px !important;
                        background: var(--ytkit-watch-raised) !important;
                        background-image: none !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ) *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    )::before,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    )::after {
                        background: transparent !important;
                        background-image: none !important;
                        border: 0 !important;
                        outline: 0 !important;
                        color: inherit !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(svg, path) {
                        fill: currentColor !important;
                        stroke: currentColor !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ):hover {
                        border-color: var(--ytkit-watch-border-strong) !important;
                        background: var(--ytkit-watch-hover) !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #toolbar {
                        align-items: center !important;
                        gap: 8px !important;
                        min-height: 32px !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #like-button :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ) {
                        width: 30px !important;
                        min-width: 30px !important;
                        padding: 0 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #vote-count-middle {
                        display: inline-flex !important;
                        align-items: center !important;
                        min-width: 0 !important;
                        height: 30px !important;
                        margin: 0 4px 0 -4px !important;
                        padding: 0 4px !important;
                        border: 0 !important;
                        border-radius: 0 !important;
                        background: transparent !important;
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        box-shadow: none !important;
                        font-variant-numeric: tabular-nums !important;
                        pointer-events: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #vote-count-middle::before,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #vote-count-middle::after {
                        content: none !important;
                        display: none !important;
                        width: 0 !important;
                        height: 0 !important;
                        border: 0 !important;
                        background: transparent !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar #reply-button-end :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button
                    ) {
                        min-width: 48px !important;
                        padding-inline: 10px !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments ytd-comment-replies-renderer {
                        border: 0 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments :is(
                        .ytSubThreadConnection,
                        .ytSubThreadContinuation,
                        .ytSubThreadShadow
                    ) {
                        display: none !important;
                        border: 0 !important;
                        background: transparent !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments ytd-comment-replies-renderer :is(
                        #replies,
                        #expander,
                        #expanded-threads,
                        #collapsed-threads,
                        #more-replies,
                        #more-replies-sub-thread,
                        .show-replies-button
                    )::before,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments ytd-comment-replies-renderer :is(
                        #replies,
                        #expander,
                        #expanded-threads,
                        #collapsed-threads,
                        #more-replies,
                        #more-replies-sub-thread,
                        .show-replies-button
                    )::after {
                        content: none !important;
                        border: 0 !important;
                        background: transparent !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments ytd-comment-replies-renderer * {
                        border-inline-start-width: 0 !important;
                        border-left-width: 0 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments :is(
                        ytd-comment-view-model,
                        ytd-comment-renderer
                    ) .continuation {
                        border: 0 !important;
                        background: transparent !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body #comments ytd-comment-replies-renderer :is(
                        .show-replies-button button,
                        #more-replies .yt-spec-button-shape-next,
                        #more-replies-sub-thread .yt-spec-button-shape-next,
                        #less-replies .yt-spec-button-shape-next,
                        #less-replies-sub-thread .yt-spec-button-shape-next,
                        #more-replies button,
                        #more-replies-sub-thread button,
                        #less-replies button,
                        #less-replies-sub-thread button
                    ) {
                        min-height: 30px !important;
                        height: 30px !important;
                        padding-inline: 10px !important;
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 6px !important;
                        background: var(--ytkit-watch-raised) !important;
                        background-image: none !important;
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata #subscribe-button :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button
                    ) *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata #subscribe-button :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button
                    )::before,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata #subscribe-button :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button
                    )::after {
                        border: 0 !important;
                        outline: 0 !important;
                        background: transparent !important;
                        background-image: none !important;
                        color: inherit !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comments-header-renderer #sort-menu :is(
                        button,
                        tp-yt-paper-button,
                        .yt-spec-button-shape-next
                    ) {
                        min-height: 32px !important;
                        height: 32px !important;
                        padding-inline: 10px !important;
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 6px !important;
                        background: var(--ytkit-watch-raised) !important;
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata :is(
                        #actions,
                        #owner,
                        #top-level-buttons-computed,
                        ytd-menu-renderer
                    ) :is(button, .yt-spec-button-shape-next, tp-yt-paper-button, yt-icon-button) {
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 6px !important;
                        background: var(--ytkit-watch-raised) !important;
                        background-image: none !important;
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata #subscribe-button :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button
                    ) {
                        min-width: 98px !important;
                        min-height: 34px !important;
                        height: 34px !important;
                        padding-inline: 14px !important;
                        border-color: transparent !important;
                        border-radius: 6px !important;
                        outline: 0 !important;
                        background: var(--ytkit-premium-accent-fill) !important;
                        color: #ffffff !important;
                        -webkit-text-fill-color: #ffffff !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata :is(
                        #actions,
                        #owner,
                        #top-level-buttons-computed,
                        ytd-menu-renderer
                    ) :is(button, .yt-spec-button-shape-next, tp-yt-paper-button, yt-icon-button) * {
                        background: transparent !important;
                        background-image: none !important;
                        color: inherit !important;
                        -webkit-text-fill-color: inherit !important;
                        opacity: 1 !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-metadata :is(
                        #actions,
                        #owner,
                        #top-level-buttons-computed,
                        ytd-menu-renderer
                    ) :is(svg, path) {
                        fill: currentColor !important;
                        stroke: currentColor !important;
                    }
                `;
                document.documentElement.classList.add('ytkit-watch-restyle');
                this._styleElement = injectStyle(stripCommentRestyleCss(saferCss), this.id, true);
                this._popupStyleElement?.remove();
                this._popupStyleElement = injectStyle(popupCss, `${this.id}-popup`, true);
                this._commentHeaderStyleElement?.remove();
                this._commentHeaderStyleElement = null;
            },
            destroy() {
                document.documentElement.classList.remove('ytkit-watch-restyle');
                this._styleElement?.remove();
                this._styleElement = null;
                this._popupStyleElement?.remove();
                this._popupStyleElement = null;
                this._commentHeaderStyleElement?.remove();
                this._commentHeaderStyleElement = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.watchPageRestyle = Object.freeze({ createWatchPageRestyleFeature });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createWatchPageRestyleFeature };
    }
})();
