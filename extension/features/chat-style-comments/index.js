(() => {
    'use strict';

    // extension/features/chat-style-comments/index.js
    //
    // Studio Comments: the compact comment layout, its styles and the pass that
    // keeps new comments in it.

    const STYLE_IDS = Object.freeze({
        base: 'chatStyleComments',
        premium: 'chatStyleComments-premium',
        interaction: 'chatStyleComments-premium-2'
    });

    function buildCommentRestyleCss() {
        return `ytd-comments#comments{background:rgba(var(--ytkit-accent-rgb),0.03) !important;background-image:linear-gradient(180deg,rgba(var(--ytkit-accent-rgb),0.05) 0%,rgba(var(--ytkit-accent-rgb),0.01) 100%) !important;border-radius:12px !important;padding:4px 8px !important}ytd-comment-thread-renderer{margin:0 !important;padding:0 !important;border:none !important;background:none !important}ytd-comment-thread-renderer[is-pinned]{background:none !important;border-radius:0 !important;padding:0 !important;margin:0 !important}#contents.ytd-item-section-renderer{margin:0 !important;padding:0 !important}ytd-comment-view-model,ytd-comment-renderer{position:relative !important;padding:8px 4px 6px !important;margin:0 !important;display:block !important;border-bottom:1px solid rgba(255,255,255,0.035) !important;transition:background 0.15s ease !important}ytd-comment-view-model:last-child,ytd-comment-renderer:last-child{border-bottom:none !important}ytd-comment-view-model:hover,ytd-comment-renderer:hover{background:rgba(var(--ytkit-accent-rgb),0.03) !important}ytd-comment-view-model>#body,ytd-comment-renderer>#body{display:flex !important;flex-direction:row !important;gap:10px !important;align-items:flex-start !important}ytd-comment-view-model #author-thumbnail,ytd-comment-renderer #author-thumbnail{display:block !important;flex-shrink:0 !important;width:28px !important;height:28px !important;margin-top:2px !important}ytd-comment-view-model #author-thumbnail img,ytd-comment-renderer #author-thumbnail img,ytd-comment-view-model #author-thumbnail yt-img-shadow,ytd-comment-renderer #author-thumbnail yt-img-shadow{width:28px !important;height:28px !important;border-radius:50% !important}ytd-comment-view-model>#body>#main,ytd-comment-renderer>#body>#main{flex:1 !important;min-width:0 !important;display:block !important}ytd-comment-view-model>#body>#main>#header,ytd-comment-renderer>#body>#main>#header{display:block !important;margin-bottom:3px !important}ytd-comment-view-model>#body>#main>#header>#header-author,ytd-comment-renderer>#body>#main>#header>#header-author{display:flex !important;flex-wrap:wrap !important;align-items:baseline !important;gap:0 6px !important}ytd-comment-view-model>#body>#main>#header>#header-author>h3,ytd-comment-renderer>#body>#main>#header>#header-author>h3{display:contents !important}ytd-comment-view-model #author-text,ytd-comment-renderer #author-text{display:inline !important;font-size:12.5px !important;font-weight:600 !important;color:var(--ytkit-accent) !important;line-height:1.4 !important;text-decoration:none !important;transition:color 0.15s !important}ytd-comment-view-model #author-text:hover,ytd-comment-renderer #author-text:hover{color:var(--ytkit-accent-light) !important}ytd-comment-view-model #author-text span,ytd-comment-renderer #author-text span{font-size:12.5px !important}ytd-comment-view-model ytd-author-comment-badge-renderer,ytd-comment-renderer ytd-author-comment-badge-renderer{display:inline-flex !important;vertical-align:baseline !important;margin-left:2px !important}.ytkit-vote-badge{display:inline-flex !important;align-items:center !important;font-size:10.5px !important;color:rgba(255,255,255,0.3) !important;cursor:pointer !important;vertical-align:baseline !important;gap:2px !important;padding:1px 4px !important;border-radius:4px !important;transition:all 0.15s ease !important}.ytkit-vote-badge:hover{color:rgba(var(--ytkit-accent-rgb),0.9) !important;background:rgba(var(--ytkit-accent-rgb),0.08) !important}.ytkit-vote-badge svg{width:11px !important;height:11px !important;fill:currentColor !important;vertical-align:-1px !important}.ytkit-vote-badge.ytkit-liked{color:rgba(var(--ytkit-accent-rgb),0.9) !important}ytd-comment-view-model #published-time-text,ytd-comment-renderer #published-time-text,ytd-comment-view-model .published-time-text,ytd-comment-renderer .published-time-text{display:inline !important;font-size:11px !important;color:rgba(255,255,255,0.25) !important;line-height:1.4 !important}ytd-comment-view-model #published-time-text a,ytd-comment-renderer #published-time-text a,ytd-comment-view-model .published-time-text a,ytd-comment-renderer .published-time-text a{color:rgba(255,255,255,0.25) !important;text-decoration:none !important}ytd-comment-view-model #pinned-comment-badge,ytd-comment-renderer #pinned-comment-badge,ytd-comment-view-model #linked-comment-badge,ytd-comment-view-model #paid-comment-background,ytd-comment-view-model #creator-heart-button,ytd-comment-renderer #creator-heart-button,ytd-comment-view-model #inline-action-menu,ytd-comment-renderer #inline-action-menu,ytd-comment-view-model #action-menu,ytd-comment-renderer #action-menu,ytd-comment-view-model #more,ytd-comment-view-model [slot="more"],ytd-comment-view-model #less,ytd-comment-view-model [slot="less"],ytd-comment-renderer tp-yt-paper-button.ytd-expander,ytd-comment-view-model #sponsor-comment-badge,ytd-comment-renderer #sponsor-comment-badge,ytd-comment-engagement-bar #dislike-button{display:none !important}ytd-comment-view-model #content-text,ytd-comment-renderer #content-text{display:block !important;font-size:13px !important;line-height:1.55 !important;color:rgba(255,255,255,0.78) !important;margin:0 !important;padding:0 !important;word-break:break-word !important}ytd-comment-view-model #content-text *,ytd-comment-renderer #content-text *{font-size:13px !important;line-height:1.55 !important}ytd-comment-view-model #content-text a,ytd-comment-renderer #content-text a{color:rgba(var(--ytkit-accent-rgb),0.75) !important;text-decoration:none !important}ytd-comment-view-model #content-text a:hover,ytd-comment-renderer #content-text a:hover{color:var(--ytkit-accent-light) !important;text-decoration:underline !important}ytd-comment-view-model #error-text{display:none !important}ytd-comment-view-model ytd-comment-engagement-bar,ytd-comment-renderer ytd-comment-engagement-bar{position:absolute !important;top:6px !important;right:4px !important;margin:0 !important;padding:0 !important;z-index:2 !important;pointer-events:none !important}ytd-comment-view-model:hover ytd-comment-engagement-bar,ytd-comment-renderer:hover ytd-comment-engagement-bar{pointer-events:auto !important}ytd-comment-engagement-bar #toolbar{display:none !important;position:static !important;align-items:center !important;gap:4px !important;margin:0 !important}ytd-comment-view-model:hover>* ytd-comment-engagement-bar #toolbar,ytd-comment-view-model:hover ytd-comment-engagement-bar #toolbar,ytd-comment-renderer:hover ytd-comment-engagement-bar #toolbar{display:inline-flex !important}ytd-comment-engagement-bar #like-button,ytd-comment-engagement-bar #dislike-button,ytd-comment-engagement-bar #vote-count-middle,ytd-comment-engagement-bar #vote-count-left,ytd-comment-engagement-bar #vote-count-right,ytd-comment-engagement-bar #creator-heart-button{display:none !important}ytd-comment-engagement-bar #reply-button-end .yt-spec-button-shape-next{height:24px !important;min-height:unset !important;padding:0 10px !important;font-size:11px !important;min-width:unset !important;color:rgba(var(--ytkit-accent-rgb),0.6) !important;background:rgba(var(--ytkit-accent-rgb),0.06) !important;border-radius:4px !important;transition:all 0.15s !important}ytd-comment-engagement-bar #reply-button-end .yt-spec-button-shape-next:hover{color:rgba(var(--ytkit-accent-rgb),0.9) !important;background:rgba(var(--ytkit-accent-rgb),0.12) !important}ytd-comment-engagement-bar #reply-button-end yt-icon{display:none !important}ytd-comment-engagement-bar #reply-dialog{padding:10px 0 4px !important;margin:0 !important;position:relative !important;width:100% !important;box-sizing:border-box !important;overflow:visible !important;border:none !important;outline:none !important;background:transparent !important}ytd-comment-engagement-bar #reply-dialog #unopened-dialog{display:none !important}ytd-comment-engagement-bar #reply-dialog:not(:has(ytd-commentbox:not([hidden]))){display:none !important}ytd-comment-engagement-bar #reply-dialog:empty{display:none !important;padding:0 !important}.ytkit-replying ytd-comment-engagement-bar{position:relative !important;top:auto !important;right:auto !important;pointer-events:auto !important;margin:4px 0 0 !important;width:100% !important;display:block !important}.ytkit-replying ytd-comment-engagement-bar #toolbar{display:none !important}.ytkit-replying:hover ytd-comment-engagement-bar #toolbar{display:none !important}ytd-comment-replies-renderer{margin:0 !important;padding:4px 0 4px 20px !important;border:none !important;display:block !important}.ytSubThreadConnection,.ytSubThreadContinuation,.ytSubThreadShadow{display:none !important}yt-sub-thread{padding:0 !important;margin:0 !important}.ytSubThreadSubThreadContent{padding:0 !important}ytd-comment-replies-renderer #expanded-threads ytd-comment-view-model,ytd-comment-replies-renderer #expanded-threads ytd-comment-renderer,ytd-comment-replies-renderer #expander-contents ytd-comment-view-model,ytd-comment-replies-renderer #expander-contents ytd-comment-renderer{padding:8px 4px 8px 12px !important;border-bottom:none !important;border-left:2px solid rgba(var(--ytkit-accent-rgb),0.12) !important;border-radius:0 !important;margin:0 !important}ytd-comment-replies-renderer #expanded-threads ytd-comment-view-model:hover,ytd-comment-replies-renderer #expanded-threads ytd-comment-renderer:hover,ytd-comment-replies-renderer #expander-contents ytd-comment-view-model:hover,ytd-comment-replies-renderer #expander-contents ytd-comment-renderer:hover{border-left-color:rgba(var(--ytkit-accent-rgb),0.3) !important;background:rgba(var(--ytkit-accent-rgb),0.025) !important}ytd-comment-replies-renderer ytd-comment-view-model #author-thumbnail,ytd-comment-replies-renderer ytd-comment-renderer #author-thumbnail{width:22px !important;height:22px !important}ytd-comment-replies-renderer ytd-comment-view-model #author-thumbnail img,ytd-comment-replies-renderer ytd-comment-renderer #author-thumbnail img,ytd-comment-replies-renderer ytd-comment-view-model #author-thumbnail yt-img-shadow,ytd-comment-replies-renderer ytd-comment-renderer #author-thumbnail yt-img-shadow{width:22px !important;height:22px !important}.show-replies-button,ytd-comment-replies-renderer #more-replies,ytd-comment-replies-renderer #more-replies-sub-thread{margin:2px 0 !important;padding:0 !important}ytd-comment-replies-renderer #more-replies .yt-spec-button-shape-next,ytd-comment-replies-renderer #more-replies-sub-thread .yt-spec-button-shape-next{font-size:11px !important;height:24px !important;padding:0 10px !important;color:rgba(var(--ytkit-accent-rgb),0.6) !important;min-height:unset !important;min-width:unset !important;background:rgba(var(--ytkit-accent-rgb),0.06) !important;border-radius:4px !important;transition:all 0.15s !important}ytd-comment-replies-renderer #more-replies .yt-spec-button-shape-next:hover,ytd-comment-replies-renderer #more-replies-sub-thread .yt-spec-button-shape-next:hover{background:rgba(var(--ytkit-accent-rgb),0.12) !important;color:rgba(var(--ytkit-accent-rgb),0.9) !important}ytd-comment-replies-renderer #more-replies .yt-spec-button-shape-next yt-icon,ytd-comment-replies-renderer #more-replies-sub-thread .yt-spec-button-shape-next yt-icon,ytd-comment-replies-renderer #more-replies svg,ytd-comment-replies-renderer #more-replies-sub-thread svg,ytd-comment-replies-renderer #more-replies yt-icon,ytd-comment-replies-renderer #more-replies-sub-thread yt-icon,ytd-comment-replies-renderer .show-replies-button yt-icon,ytd-comment-replies-renderer .show-replies-button svg{display:none !important}ytd-comment-replies-renderer #expanded-threads,ytd-comment-replies-renderer #expander-contents,#collapsed-threads.ytd-comment-replies-renderer{padding:0 !important;margin:0 !important}ytd-comment-replies-renderer #less-replies,ytd-comment-replies-renderer #less-replies-sub-thread{margin:2px 0 !important;padding:0 !important}ytd-comment-replies-renderer #less-replies .yt-spec-button-shape-next,ytd-comment-replies-renderer #less-replies-sub-thread .yt-spec-button-shape-next{font-size:11px !important;height:24px !important;padding:0 10px !important;color:rgba(var(--ytkit-accent-rgb),0.35) !important;min-height:unset !important;background:rgba(var(--ytkit-accent-rgb),0.04) !important;border-radius:4px !important}ytd-comment-replies-renderer #less-replies .yt-spec-button-shape-next yt-icon,ytd-comment-replies-renderer #less-replies-sub-thread .yt-spec-button-shape-next yt-icon,ytd-comment-replies-renderer #less-replies svg,ytd-comment-replies-renderer #less-replies-sub-thread svg,ytd-comment-replies-renderer #less-replies yt-icon,ytd-comment-replies-renderer #less-replies-sub-thread yt-icon{display:none !important}ytd-comments-header-renderer{margin:0 0 4px 0 !important;padding:0 !important}ytd-comments-entry-point-header-renderer,ytd-comments-entry-point-teaser-renderer{display:none !important}ytd-continuation-item-renderer{padding:4px 0 !important}ytd-commentbox #divider-line{display:none !important}ytd-commentbox #thumbnail-input-row{display:flex !important;align-items:flex-start !important;gap:10px !important;background:transparent !important;border:none !important;padding:0 !important;margin:0 !important;width:100% !important;box-sizing:border-box !important}ytd-commentbox #creation-box,ytd-commentbox #main{background:transparent !important;border:none !important;padding:0 !important;margin:0 !important;flex:1 !important;min-width:0 !important;width:100% !important;box-sizing:border-box !important}ytd-commentbox .underline,ytd-commentbox .unfocused-line,ytd-commentbox .focused-line{display:none !important}ytd-commentbox #contenteditable-textarea{display:block !important;font-size:13px !important;padding:10px 12px !important;background:rgba(255,255,255,0.04) !important;border:1px solid rgba(var(--ytkit-accent-rgb),0.15) !important;border-radius:8px !important;min-height:44px !important;color:rgba(255,255,255,0.85) !important;line-height:1.5 !important;outline:none !important;width:100% !important;box-sizing:border-box !important;transition:border-color 0.2s,background 0.2s,box-shadow 0.2s !important}ytd-commentbox #creation-box:not(.not-focused) #contenteditable-textarea,ytd-commentbox #contenteditable-textarea:focus-within{border-color:rgba(var(--ytkit-accent-rgb),0.4) !important;background:rgba(255,255,255,0.06) !important;box-shadow:0 0 0 2px rgba(var(--ytkit-accent-rgb),0.08) !important}ytd-commentbox #contenteditable-root{font-size:13px !important;color:rgba(255,255,255,0.85) !important;line-height:1.5 !important;outline:none !important;border:none !important;background:transparent !important;padding:0 !important}ytd-commentbox #input-container,ytd-commentbox tp-yt-paper-input-container{background:transparent !important;border:none !important;padding:0 !important;width:100% !important;box-sizing:border-box !important}ytd-commentbox .input-wrapper{width:100% !important;box-sizing:border-box !important}ytd-commentbox #labelAndInputContainer{width:100% !important;box-sizing:border-box !important}ytd-commentbox .paper-input-input{width:100% !important;box-sizing:border-box !important}ytd-commentbox .floated-label-placeholder{display:none !important}ytd-commentbox #footer{margin-top:8px !important;gap:6px !important;display:flex !important;align-items:center !important}ytd-commentbox #footer #buttons{display:flex !important;align-items:center !important;gap:6px !important}ytd-commentbox #footer #buttons .yt-spec-button-shape-next{height:30px !important;font-size:12px !important;padding:0 16px !important;min-height:unset !important;border-radius:6px !important;transition:all 0.15s !important}ytd-commentbox #submit-button .yt-spec-button-shape-next--filled:not([disabled]){background:var(--ytkit-accent) !important;color:#000 !important}ytd-commentbox #submit-button .yt-spec-button-shape-next--filled:not([disabled]):hover{filter:brightness(1.15) !important}ytd-commentbox #cancel-button .yt-spec-button-shape-next{color:rgba(255,255,255,0.5) !important}ytd-commentbox #cancel-button .yt-spec-button-shape-next:hover{color:rgba(255,255,255,0.75) !important}ytd-commentbox #emoji-button .yt-spec-button-shape-next{color:rgba(255,255,255,0.3) !important;transition:color 0.15s !important}ytd-commentbox #emoji-button .yt-spec-button-shape-next:hover{color:rgba(var(--ytkit-accent-rgb),0.7) !important}ytd-commentbox #author-thumbnail{flex-shrink:0 !important;width:28px !important;height:28px !important;margin:0 !important;padding:0 !important}ytd-commentbox #author-thumbnail img,ytd-commentbox #author-thumbnail yt-img-shadow{width:28px !important;height:28px !important;border-radius:50% !important}html:not([dark]) ytd-comment-view-model #content-text,html:not([dark]) ytd-comment-renderer #content-text{color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-comment-view-model .published-time-text,html:not([dark]) ytd-comment-renderer .published-time-text,html:not([dark]) ytd-comment-view-model .published-time-text a,html:not([dark]) ytd-comment-renderer .published-time-text a{color:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-comment-view-model,html:not([dark]) ytd-comment-renderer{border-bottom-color:rgba(0,0,0,0.08) !important}html:not([dark]) .ytkit-vote-badge{color:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-commentbox #contenteditable-textarea{background:rgba(0,0,0,0.03) !important}html:not([dark]) ytd-commentbox #contenteditable-root{color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-commentbox #cancel-button .yt-spec-button-shape-next{color:var(--yt-spec-text-secondary,#606060) !important}html:not([dark]) ytd-commentbox #cancel-button .yt-spec-button-shape-next:hover{color:var(--yt-spec-text-primary,#0f0f0f) !important}html:not([dark]) ytd-commentbox #emoji-button .yt-spec-button-shape-next{color:var(--yt-spec-text-secondary,#606060) !important}`;
    }

    function buildPremiumCommentsCss() {
        return `
                    #comments .tp-yt-paper-input-container.style-scope.underline {
                        display: none !important;
                    }

                    #comments ytd-comments#comments:not([hidden]),
                    ytd-comments#comments:not([hidden]) {
                        display: block !important;
                        visibility: visible !important;
                        margin-top: 10px !important;
                        padding: 8px 10px 6px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.045) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.014), rgba(255, 255, 255, 0.004)),
                            rgba(8, 11, 17, 0.6) !important;
                        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12) !important;
                        overflow: hidden !important;
                    }

                    #comments #contents.ytd-item-section-renderer,
                    #comments ytd-item-section-renderer > #contents {
                        margin: 0 !important;
                        padding: 0 !important;
                    }

                    #comments ytd-comments-header-renderer {
                        margin: 0 0 10px !important;
                        padding: 0 0 8px !important;
                        border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
                    }

                    #comments ytd-comments-header-renderer #title,
                    #comments ytd-comments-header-renderer #leading-section,
                    #comments ytd-comments-header-renderer #additional-section {
                        display: flex !important;
                        align-items: center !important;
                        gap: 6px !important;
                        flex-wrap: wrap !important;
                    }

                    #comments ytd-comments-header-renderer #title {
                        justify-content: flex-start !important;
                        margin: 0 !important;
                    }

                    #comments ytd-comments-header-renderer #count,
                    #comments yt-formatted-string.count-text.style-scope.ytd-comments-header-renderer {
                        display: inline-block !important;
                        margin: 0 !important;
                        font-size: 13.5px !important;
                        font-weight: 700 !important;
                        letter-spacing: 0 !important;
                        color: rgba(255, 255, 255, 0.88) !important;
                    }

                    #comments yt-formatted-string.count-text.style-scope.ytd-comments-header-renderer {
                        display: inline-flex !important;
                        align-items: baseline !important;
                        gap: 0.26em !important;
                    }

                    #comments ytd-comments-header-renderer #count::before {
                        content: none !important;
                        display: none !important;
                    }

                    #comments ytd-comments-header-renderer #sort-menu,
                    #comments ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer {
                        margin: 0 !important;
                        opacity: 1 !important;
                    }

                    #comments ytd-comments-header-renderer #sort-menu tp-yt-paper-button,
                    #comments ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer tp-yt-paper-button,
                    #comments ytd-comments-header-renderer #sort-menu button {
                        min-height: 28px !important;
                        padding: 0 11px !important;
                        border-radius: 10px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background: rgba(255, 255, 255, 0.04) !important;
                        color: rgba(255, 255, 255, 0.76) !important;
                        font-size: 10.5px !important;
                        font-weight: 700 !important;
                        text-transform: none !important;
                    }

                    #comments ytd-comment-thread-renderer {
                        margin: 0 0 8px !important;
                        padding: 0 !important;
                        border: none !important;
                        background: transparent !important;
                    }

                    #comments ytd-comment-view-model,
                    #comments ytd-comment-renderer {
                        margin: 0 !important;
                        padding: 6px 6px 6px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.05) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.014), rgba(255, 255, 255, 0.005)),
                            rgba(9, 13, 19, 0.62) !important;
                        box-shadow: none !important;
                        transition: border-color 180ms ease, background 180ms ease !important;
                    }

                    #comments ytd-comment-view-model:hover,
                    #comments ytd-comment-renderer:hover {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.018), rgba(255, 255, 255, 0.007)),
                            rgba(10, 13, 20, 0.68) !important;
                    }

                    #comments ytd-comment-view-model #pinned-comment-badge,
                    #comments ytd-comment-renderer #pinned-comment-badge,
                    #comments ytd-comment-view-model #linked-comment-badge,
                    #comments ytd-comment-renderer #linked-comment-badge,
                    #comments ytd-comment-view-model #creator-heart-button,
                    #comments ytd-comment-renderer #creator-heart-button,
                    #comments ytd-comment-view-model #action-menu,
                    #comments ytd-comment-renderer #action-menu,
                    #comments ytd-comment-view-model #inline-action-menu,
                    #comments ytd-comment-renderer #inline-action-menu,
                    #comments ytd-comment-engagement-bar #dislike-button {
                        display: inline-flex !important;
                    }

                    /* Light-theme surfaces for Studio Comments (works with or without watch restyle). */
                    html:not([dark]) #comments ytd-comments#comments:not([hidden]),
                    html:not([dark]) ytd-comments#comments:not([hidden]) {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.12)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06) !important;
                    }

                    html:not([dark]) #comments ytd-comments-header-renderer {
                        border-bottom: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.12)) !important;
                    }

                    html:not([dark]) #comments ytd-comments-header-renderer #count,
                    html:not([dark]) #comments yt-formatted-string.count-text.style-scope.ytd-comments-header-renderer {
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comments-header-renderer #sort-menu tp-yt-paper-button,
                    html:not([dark]) #comments ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer tp-yt-paper-button,
                    html:not([dark]) #comments ytd-comments-header-renderer #sort-menu button {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.14)) !important;
                        background: var(--ytkit-premium-raised, #f8fafc) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model,
                    html:not([dark]) #comments ytd-comment-renderer {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.1)) !important;
                        background: var(--ytkit-premium-raised, #f8fafc) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model:hover,
                    html:not([dark]) #comments ytd-comment-renderer:hover {
                        border-color: var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.2)) !important;
                        background: var(--ytkit-premium-hover, #f1f5f9) !important;
                    }
                `;
    }

    function buildPremiumInteractionCss(options = {}) {
        const n = Number(options && options.tooltipZ);
        const tooltipZ = Number.isFinite(n) ? n : 70002;
        return `
                    #comments ytd-comment-view-model > #body,
                    #comments ytd-comment-renderer > #body {
                        gap: 6px !important;
                        align-items: flex-start !important;
                    }

                    #comments ytd-comment-view-model,
                    #comments ytd-comment-renderer {
                        --ytd-comment-thumb-dimension: 24px !important;
                    }

                    #comments ytd-comment-view-model #author-thumbnail,
                    #comments ytd-comment-renderer #author-thumbnail,
                    #comments ytd-comment-view-model #author-thumbnail img,
                    #comments ytd-comment-renderer #author-thumbnail img,
                    #comments ytd-comment-view-model #author-thumbnail yt-img-shadow,
                    #comments ytd-comment-renderer #author-thumbnail yt-img-shadow {
                        width: 24px !important;
                        height: 24px !important;
                        border-radius: 50% !important;
                    }

                    #comments ytd-comment-view-model #author-thumbnail,
                    #comments ytd-comment-renderer #author-thumbnail {
                        margin-right: 0 !important;
                        flex: 0 0 24px !important;
                    }

                    #comments ytd-comment-view-model > #body > #main,
                    #comments ytd-comment-renderer > #body > #main {
                        min-width: 0 !important;
                        flex: 1 1 0 !important;
                        padding-right: 6px !important;
                    }

                    #comments ytd-comment-view-model #header-author,
                    #comments ytd-comment-renderer #header-author {
                        align-items: center !important;
                        gap: 6px !important;
                    }

                    #comments ytd-comment-view-model #author-text,
                    #comments ytd-comment-renderer #author-text {
                        color: rgba(255, 255, 255, 0.95) !important;
                        font-size: 12.5px !important;
                        font-weight: 750 !important;
                        letter-spacing: 0 !important;
                    }

                    #comments ytd-comment-view-model #author-text:hover,
                    #comments ytd-comment-renderer #author-text:hover {
                        color: rgba(var(--ytkit-accent-rgb), 0.95) !important;
                    }

                    #comments ytd-comment-view-model #published-time-text,
                    #comments ytd-comment-renderer #published-time-text,
                    #comments ytd-comment-view-model .published-time-text,
                    #comments ytd-comment-renderer .published-time-text {
                        color: rgba(255, 255, 255, 0.48) !important;
                    }

                    #comments ytd-comment-view-model #content-text,
                    #comments ytd-comment-renderer #content-text {
                        color: rgba(255, 255, 255, 0.88) !important;
                        font-size: 13.5px !important;
                        line-height: 1.62 !important;
                        display: block !important;
                        width: 100% !important;
                        max-width: none !important;
                        min-width: 0 !important;
                    }

                    #comments ytd-comment-view-model #content-text a,
                    #comments ytd-comment-renderer #content-text a {
                        color: rgba(var(--ytkit-accent-rgb), 0.88) !important;
                    }

                    #comments ytd-comment-view-model > #body > #main,
                    #comments ytd-comment-renderer > #body > #main,
                    #comments ytd-comment-view-model #header,
                    #comments ytd-comment-renderer #header,
                    #comments ytd-comment-view-model #header-author,
                    #comments ytd-comment-renderer #header-author,
                    #comments ytd-comment-view-model ytd-expander,
                    #comments ytd-comment-renderer ytd-expander,
                    #comments ytd-comment-view-model #content,
                    #comments ytd-comment-renderer #content {
                        display: block !important;
                        position: relative !important;
                        z-index: 1 !important;
                        pointer-events: auto !important;
                        width: 100% !important;
                        max-width: none !important;
                        min-width: 0 !important;
                    }

                    #comments ytd-comment-view-model #author-text,
                    #comments ytd-comment-renderer #author-text,
                    #comments ytd-comment-view-model #author-text a,
                    #comments ytd-comment-renderer #author-text a,
                    #comments ytd-comment-view-model #published-time-text,
                    #comments ytd-comment-renderer #published-time-text,
                    #comments ytd-comment-view-model #published-time-text a,
                    #comments ytd-comment-renderer #published-time-text a {
                        position: relative !important;
                        z-index: 2 !important;
                        pointer-events: auto !important;
                    }

                    #comments ytd-comment-thread-renderer .thread-hitbox,
                    #comments ytd-comment-thread-renderer .thread-hitbox.style-scope.ytd-comment-thread-renderer {
                        display: none !important;
                        pointer-events: none !important;
                    }

                    #comments ytd-comment-view-model #content-text,
                    #comments ytd-comment-renderer #content-text,
                    #comments ytd-comment-view-model yt-attributed-string,
                    #comments ytd-comment-renderer yt-attributed-string,
                    #comments ytd-comment-view-model .ytAttributedStringHost,
                    #comments ytd-comment-renderer .ytAttributedStringHost,
                    #comments ytd-comment-view-model yt-core-attributed-string,
                    #comments ytd-comment-renderer yt-core-attributed-string {
                        display: block !important;
                        pointer-events: auto !important;
                        -webkit-user-select: text !important;
                        user-select: text !important;
                        width: 100% !important;
                        max-width: none !important;
                        min-width: 0 !important;
                    }

                    #comments ytd-comment-view-model #content-text *,
                    #comments ytd-comment-renderer #content-text * {
                        pointer-events: auto !important;
                        -webkit-user-select: text !important;
                        user-select: text !important;
                    }

                    #comments ytd-comment-view-model #content-text,
                    #comments ytd-comment-renderer #content-text,
                    #comments ytd-comment-view-model yt-attributed-string,
                    #comments ytd-comment-renderer yt-attributed-string,
                    #comments ytd-comment-view-model .ytAttributedStringHost,
                    #comments ytd-comment-renderer .ytAttributedStringHost,
                    #comments ytd-comment-view-model yt-core-attributed-string,
                    #comments ytd-comment-renderer yt-core-attributed-string {
                        cursor: text !important;
                    }

                    #comments .ytkit-vote-badge {
                        display: none !important;
                    }

                    #comments ytd-comment-view-model #action-menu,
                    #comments ytd-comment-renderer #action-menu,
                    #comments ytd-comment-view-model #inline-action-menu,
                    #comments ytd-comment-renderer #inline-action-menu {
                        position: absolute !important;
                        top: 10px !important;
                        right: 6px !important;
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        opacity: 0 !important;
                        pointer-events: none !important;
                        transform: translateY(-2px) !important;
                        transition: opacity 160ms ease, transform 160ms ease !important;
                        z-index: 3 !important;
                    }

                    #comments ytd-comment-view-model:hover #action-menu,
                    #comments ytd-comment-renderer:hover #action-menu,
                    #comments ytd-comment-view-model:hover #inline-action-menu,
                    #comments ytd-comment-renderer:hover #inline-action-menu,
                    #comments ytd-comment-view-model:focus-within #action-menu,
                    #comments ytd-comment-renderer:focus-within #action-menu,
                    #comments ytd-comment-view-model:focus-within #inline-action-menu,
                    #comments ytd-comment-renderer:focus-within #inline-action-menu {
                        opacity: 1 !important;
                        pointer-events: auto !important;
                        transform: translateY(0) !important;
                    }

                    #comments ytd-comment-view-model #action-menu button,
                    #comments ytd-comment-renderer #action-menu button,
                    #comments ytd-comment-view-model #inline-action-menu button,
                    #comments ytd-comment-renderer #inline-action-menu button,
                    #comments ytd-comment-view-model #action-menu tp-yt-paper-icon-button,
                    #comments ytd-comment-renderer #action-menu tp-yt-paper-icon-button,
                    #comments ytd-comment-view-model #inline-action-menu tp-yt-paper-icon-button,
                    #comments ytd-comment-renderer #inline-action-menu tp-yt-paper-icon-button {
                        width: 28px !important;
                        height: 28px !important;
                        min-width: 28px !important;
                        min-height: 28px !important;
                        padding: 0 !important;
                        border-radius: 10px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background: rgba(255, 255, 255, 0.04) !important;
                        color: rgba(255, 255, 255, 0.66) !important;
                        box-shadow: none !important;
                    }

                    #comments ytd-comment-view-model #action-menu button:hover,
                    #comments ytd-comment-renderer #action-menu button:hover,
                    #comments ytd-comment-view-model #inline-action-menu button:hover,
                    #comments ytd-comment-renderer #inline-action-menu button:hover,
                    #comments ytd-comment-view-model #action-menu tp-yt-paper-icon-button:hover,
                    #comments ytd-comment-renderer #action-menu tp-yt-paper-icon-button:hover,
                    #comments ytd-comment-view-model #inline-action-menu tp-yt-paper-icon-button:hover,
                    #comments ytd-comment-renderer #inline-action-menu tp-yt-paper-icon-button:hover {
                        background: rgba(255, 255, 255, 0.08) !important;
                        color: rgba(255, 255, 255, 0.92) !important;
                        border-color: rgba(var(--ytkit-accent-rgb), 0.22) !important;
                    }

                    #comments ytd-comment-view-model #action-menu yt-icon,
                    #comments ytd-comment-renderer #action-menu yt-icon,
                    #comments ytd-comment-view-model #inline-action-menu yt-icon,
                    #comments ytd-comment-renderer #inline-action-menu yt-icon,
                    #comments ytd-comment-view-model #action-menu svg,
                    #comments ytd-comment-renderer #action-menu svg,
                    #comments ytd-comment-view-model #inline-action-menu svg,
                    #comments ytd-comment-renderer #inline-action-menu svg {
                        width: 16px !important;
                        height: 16px !important;
                        color: inherit !important;
                        fill: currentColor !important;
                    }

                    #comments ytd-comment-view-model:not([has-author-badge]) ytd-author-comment-badge-renderer,
                    #comments ytd-comment-renderer:not([has-author-badge]) ytd-author-comment-badge-renderer {
                        display: none !important;
                    }

                    #comments ytd-comment-engagement-bar,
                    #comments .ytkit-replying ytd-comment-engagement-bar {
                        position: relative !important;
                        top: auto !important;
                        right: auto !important;
                        width: auto !important;
                        margin: 8px 0 0 0 !important;
                        padding: 0 !important;
                        pointer-events: auto !important;
                        display: block !important;
                    }

                    #comments ytd-comment-engagement-bar #toolbar {
                        display: flex !important;
                        align-items: center !important;
                        gap: 4px !important;
                        flex-wrap: nowrap !important;
                        margin: 0 !important;
                        row-gap: 0 !important;
                        width: max-content !important;
                        max-width: 100% !important;
                        white-space: nowrap !important;
                    }

                    #comments ytd-comment-engagement-bar #toolbar > * {
                        flex: 0 0 auto !important;
                        min-width: 0 !important;
                    }

                    #comments ytd-comment-engagement-bar #reply-button-end,
                    #comments ytd-comment-engagement-bar #reply-button-end yt-button-shape,
                    #comments ytd-comment-engagement-bar #reply-button-end .yt-spec-button-shape-next,
                    #comments ytd-comment-engagement-bar #creator-heart,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer {
                        display: inline-flex !important;
                        align-items: center !important;
                        flex: 0 0 auto !important;
                    }

                    #comments ytd-comment-engagement-bar #dislike-button {
                        display: none !important;
                    }

                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox tp-yt-paper-input-container,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox #input-container,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox #creation-box {
                        border: none !important;
                        border-bottom: none !important;
                        box-shadow: none !important;
                        background: transparent !important;
                    }

                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox .underline,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox .unfocused-line,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox .focused-line,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox .add-on-content,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox tp-yt-paper-input-container[use-v2-underline]::before,
                    #comments ytd-comment-engagement-bar #reply-dialog ytd-commentbox tp-yt-paper-input-container[use-v2-underline]::after {
                        content: none !important;
                        display: none !important;
                        opacity: 0 !important;
                        visibility: hidden !important;
                        height: 0 !important;
                        border: none !important;
                        border-bottom: none !important;
                        box-shadow: none !important;
                        overflow: hidden !important;
                    }

                    #comments ytd-comment-engagement-bar #like-button,
                    #comments ytd-comment-engagement-bar #dislike-button,
                    #comments ytd-comment-engagement-bar #vote-count-middle,
                    #comments ytd-comment-engagement-bar #vote-count-left,
                    #comments ytd-comment-engagement-bar #vote-count-right,
                    #comments ytd-comment-engagement-bar #creator-heart-button {
                        display: inline-flex !important;
                    }

                    #comments ytd-comment-engagement-bar #toolbar button,
                    #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next {
                        min-height: 28px !important;
                        height: 28px !important;
                        padding: 0 10px !important;
                        border-radius: 10px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background: rgba(255, 255, 255, 0.04) !important;
                        color: rgba(255, 255, 255, 0.72) !important;
                        box-shadow: none !important;
                        font-size: 10.5px !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-pinned="1"],
                    #comments ytd-comment-renderer[data-ytkit-pinned="1"] {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.26) !important;
                        background:
                            radial-gradient(circle at top right, rgba(var(--ytkit-accent-rgb), 0.16), transparent 42%),
                            linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.018)),
                            rgba(11, 15, 23, 0.92) !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-heart="1"],
                    #comments ytd-comment-renderer[data-ytkit-heart="1"] {
                        box-shadow: 0 0 0 1px rgba(255, 112, 122, 0.16) !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-linked="1"],
                    #comments ytd-comment-renderer[data-ytkit-linked="1"] {
                        border-color: rgba(125, 211, 252, 0.24) !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-pinned="1"] #pinned-comment-badge,
                    #comments ytd-comment-renderer[data-ytkit-pinned="1"] #pinned-comment-badge,
                    #comments ytd-comment-view-model[data-ytkit-linked="1"] #linked-comment-badge,
                    #comments ytd-comment-renderer[data-ytkit-linked="1"] #linked-comment-badge {
                        display: inline-flex !important;
                        align-items: center !important;
                        align-self: flex-start !important;
                        gap: 6px !important;
                        max-width: fit-content !important;
                        margin: 0 0 10px !important;
                        padding: 5px 10px !important;
                        border-radius: 10px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background: rgba(255, 255, 255, 0.05) !important;
                        color: rgba(255, 255, 255, 0.76) !important;
                        font-size: 10px !important;
                        font-weight: 800 !important;
                        letter-spacing: 0.08em !important;
                        text-transform: uppercase !important;
                    }

                    #comments ytd-comment-view-model:not([data-ytkit-pinned="1"]) #pinned-comment-badge,
                    #comments ytd-comment-renderer:not([data-ytkit-pinned="1"]) #pinned-comment-badge,
                    #comments ytd-comment-view-model:not([data-ytkit-linked="1"]) #linked-comment-badge,
                    #comments ytd-comment-renderer:not([data-ytkit-linked="1"]) #linked-comment-badge {
                        display: none !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-pinned="1"] #pinned-comment-badge,
                    #comments ytd-comment-renderer[data-ytkit-pinned="1"] #pinned-comment-badge {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.2) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: rgba(255, 189, 170, 0.96) !important;
                    }

                    #comments ytd-comment-view-model[data-ytkit-linked="1"] #linked-comment-badge,
                    #comments ytd-comment-renderer[data-ytkit-linked="1"] #linked-comment-badge {
                        border-color: rgba(125, 211, 252, 0.22) !important;
                        background: rgba(125, 211, 252, 0.12) !important;
                        color: rgba(194, 236, 255, 0.96) !important;
                    }

                    #comments ytd-comment-view-model #pinned-comment-badge yt-icon,
                    #comments ytd-comment-renderer #pinned-comment-badge yt-icon,
                    #comments ytd-comment-view-model #linked-comment-badge yt-icon,
                    #comments ytd-comment-renderer #linked-comment-badge yt-icon,
                    #comments ytd-comment-view-model #pinned-comment-badge svg,
                    #comments ytd-comment-renderer #pinned-comment-badge svg,
                    #comments ytd-comment-view-model #linked-comment-badge svg,
                    #comments ytd-comment-renderer #linked-comment-badge svg {
                        width: 12px !important;
                        height: 12px !important;
                        color: inherit !important;
                        fill: currentColor !important;
                    }

                    #comments ytd-comment-view-model #pinned-comment-badge #label,
                    #comments ytd-comment-renderer #pinned-comment-badge #label,
                    #comments ytd-comment-view-model #linked-comment-badge #label,
                    #comments ytd-comment-renderer #linked-comment-badge #label {
                        color: inherit !important;
                        font-size: 10px !important;
                        line-height: 1 !important;
                    }

                    #comments ytd-comment-view-model #creator-heart-button,
                    #comments ytd-comment-renderer #creator-heart-button {
                        color: rgba(255, 112, 122, 0.95) !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer,
                    #comments ytd-comment-engagement-bar #creator-heart-button {
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        flex: 0 0 auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        min-width: 0 !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart-button,
                    #comments ytd-comment-engagement-bar #creator-heart-button button {
                        width: 28px !important;
                        min-width: 28px !important;
                        height: 28px !important;
                        min-height: 28px !important;
                        padding: 0 !important;
                        border-radius: 10px !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart-button button {
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        border: 1px solid rgba(255, 112, 122, 0.22) !important;
                        background: radial-gradient(circle at 30% 30%, rgba(255, 132, 144, 0.2), rgba(255, 112, 122, 0.08)) !important;
                        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
                        overflow: hidden !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart-button yt-interaction,
                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted-thumbnail,
                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted-border {
                        display: none !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted,
                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted svg,
                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted .yt-icon-shape {
                        display: block !important;
                        width: 14px !important;
                        height: 14px !important;
                        color: rgba(255, 112, 122, 0.98) !important;
                        fill: currentColor !important;
                    }

                    #comments ytd-comment-engagement-bar #creator-heart-button #hearted {
                        margin: 0 !important;
                    }

                    tp-yt-paper-tooltip.ytd-creator-heart-renderer,
                    tp-yt-paper-tooltip.ytd-creator-heart-renderer #tooltip,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer tp-yt-paper-tooltip,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer tp-yt-paper-tooltip #tooltip {
                        border-radius: 10px !important;
                    }

                    tp-yt-paper-tooltip.ytd-creator-heart-renderer,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer tp-yt-paper-tooltip {
                        z-index: ${tooltipZ} !important;
                        pointer-events: none !important;
                    }

                    tp-yt-paper-tooltip.ytd-creator-heart-renderer #tooltip,
                    #comments ytd-comment-engagement-bar ytd-creator-heart-renderer tp-yt-paper-tooltip #tooltip {
                        min-height: 24px !important;
                        padding: 0 10px !important;
                        border: 1px solid rgba(255, 112, 122, 0.22) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.015)),
                            rgba(11, 15, 21, 0.96) !important;
                        color: rgba(255, 228, 232, 0.96) !important;
                        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.34) !important;
                        backdrop-filter: none;
                        font-size: 10.5px !important;
                        font-weight: 700 !important;
                        letter-spacing: 0.01em !important;
                        line-height: 24px !important;
                        white-space: nowrap !important;
                    }

                    #comments ytd-comment-view-model ytd-author-comment-badge-renderer[creator],
                    #comments ytd-comment-renderer ytd-author-comment-badge-renderer[creator] {
                        padding: 2px 8px !important;
                        border-radius: 10px !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.14) !important;
                        border: 1px solid rgba(var(--ytkit-accent-rgb), 0.2) !important;
                    }

                    #comments ytd-comment-replies-renderer {
                        position: relative !important;
                        margin: 8px 0 0 14px !important;
                        padding: 8px 0 0 8px !important;
                        border-left: none !important;
                    }

                    #comments ytd-comment-replies-renderer::before {
                        content: '' !important;
                        position: absolute !important;
                        top: 2px !important;
                        bottom: 8px !important;
                        left: 0 !important;
                        width: 1px !important;
                        background: linear-gradient(180deg, rgba(125, 211, 252, 0.16), rgba(255, 255, 255, 0.04)) !important;
                    }

                    #comments ytd-comment-replies-renderer::after {
                        content: '' !important;
                        position: absolute !important;
                        top: -1px !important;
                        left: -3px !important;
                        width: 7px !important;
                        height: 7px !important;
                        border-radius: 50% !important;
                        background: rgba(125, 211, 252, 0.16) !important;
                        box-shadow: 0 0 0 3px rgba(125, 211, 252, 0.03) !important;
                    }

                    #comments ytd-comment-replies-renderer ytd-comment-view-model,
                    #comments ytd-comment-replies-renderer ytd-comment-renderer {
                        padding: 9px 11px 8px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.055) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.014), rgba(255, 255, 255, 0.005)),
                            rgba(8, 11, 17, 0.6) !important;
                        box-shadow: none !important;
                    }

                    #comments ytd-comment-replies-renderer ytd-comment-view-model:hover,
                    #comments ytd-comment-replies-renderer ytd-comment-renderer:hover {
                        border-color: rgba(125, 211, 252, 0.18) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(255, 255, 255, 0.014)),
                            rgba(10, 13, 20, 0.88) !important;
                    }

                    #comments ytd-comment-view-model #more,
                    #comments ytd-comment-view-model [slot="more"],
                    #comments ytd-comment-view-model #less,
                    #comments ytd-comment-view-model [slot="less"],
                    #comments ytd-comment-renderer #more,
                    #comments ytd-comment-renderer [slot="more"],
                    #comments ytd-comment-renderer #less,
                    #comments ytd-comment-renderer [slot="less"],
                    #comments ytd-comment-renderer tp-yt-paper-button.ytd-expander,
                    #comments .more-button.ytd-comment-view-model.style-scope,
                    #comments .less-button.ytd-comment-view-model.style-scope {
                        align-items: center !important;
                        justify-content: flex-start !important;
                        gap: 6px !important;
                        width: auto !important;
                        min-height: 0 !important;
                        margin: 10px 0 0 !important;
                        padding: 0 !important;
                        border: none !important;
                        background: transparent !important;
                        box-shadow: none !important;
                        color: rgba(var(--ytkit-accent-rgb), 0.82) !important;
                        font-size: 11px !important;
                        font-weight: 700 !important;
                        letter-spacing: 0.08em !important;
                        line-height: 1.2 !important;
                        text-transform: uppercase !important;
                    }

                    #comments ytd-comment-view-model #more:hover,
                    #comments ytd-comment-view-model [slot="more"]:hover,
                    #comments ytd-comment-view-model #less:hover,
                    #comments ytd-comment-view-model [slot="less"]:hover,
                    #comments ytd-comment-renderer #more:hover,
                    #comments ytd-comment-renderer [slot="more"]:hover,
                    #comments ytd-comment-renderer #less:hover,
                    #comments ytd-comment-renderer [slot="less"]:hover,
                    #comments ytd-comment-renderer tp-yt-paper-button.ytd-expander:hover,
                    #comments .more-button.ytd-comment-view-model.style-scope:hover,
                    #comments .less-button.ytd-comment-view-model.style-scope:hover {
                        color: rgba(255, 255, 255, 0.96) !important;
                    }

                    #comments ytd-comment-view-model #more yt-formatted-string,
                    #comments ytd-comment-view-model [slot="more"] yt-formatted-string,
                    #comments ytd-comment-view-model #less yt-formatted-string,
                    #comments ytd-comment-view-model [slot="less"] yt-formatted-string,
                    #comments ytd-comment-renderer #more yt-formatted-string,
                    #comments ytd-comment-renderer [slot="more"] yt-formatted-string,
                    #comments ytd-comment-renderer #less yt-formatted-string,
                    #comments ytd-comment-renderer [slot="less"] yt-formatted-string,
                    #comments ytd-comment-renderer tp-yt-paper-button.ytd-expander yt-formatted-string {
                        color: inherit !important;
                        font-size: inherit !important;
                        font-weight: inherit !important;
                        letter-spacing: inherit !important;
                    }

                    #comments .ytkit-comment-search {
                        display: grid !important;
                        gap: 12px !important;
                        margin: 12px 0 16px !important;
                        padding: 14px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background:
                            radial-gradient(circle at top right, rgba(var(--ytkit-accent-rgb), 0.12), transparent 42%),
                            linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(255, 255, 255, 0.012)),
                            rgba(8, 11, 18, 0.92) !important;
                        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.04) !important;
                    }

                    #comments .ytkit-comment-search[data-search-empty="1"] {
                        border-color: rgba(245, 158, 11, 0.24) !important;
                        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(245, 158, 11, 0.08) !important;
                    }

                    #comments .ytkit-comment-search-head {
                        display: flex !important;
                        align-items: flex-start !important;
                        justify-content: space-between !important;
                        gap: 12px !important;
                    }

                    #comments .ytkit-comment-search-copy {
                        display: grid !important;
                        gap: 8px !important;
                        min-width: 0 !important;
                        overflow-wrap: anywhere !important;
                    }

                    #comments .ytkit-comment-search-eyebrow {
                        color: rgba(255, 255, 255, 0.48) !important;
                        font-size: 10px !important;
                        font-weight: 800 !important;
                        letter-spacing: 0.12em !important;
                        line-height: 1.7 !important;
                        text-transform: uppercase !important;
                    }

                    #comments .ytkit-comment-search-summary {
                        margin: 0 !important;
                        color: rgba(255, 255, 255, 0.92) !important;
                        font-size: 12.5px !important;
                        line-height: 1.7 !important;
                        font-weight: 600 !important;
                        text-wrap: pretty !important;
                    }

                    #comments .ytkit-comment-search-field {
                        display: grid !important;
                        grid-template-columns: auto minmax(0, 1fr) auto !important;
                        align-items: center !important;
                        gap: 10px !important;
                        min-width: 0 !important;
                        min-height: 48px !important;
                        padding: 0 14px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background: rgba(255, 255, 255, 0.035) !important;
                        transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease !important;
                    }

                    #comments .ytkit-comment-search-field:focus-within {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.3) !important;
                        background: rgba(255, 255, 255, 0.055) !important;
                        box-shadow: 0 0 0 4px rgba(var(--ytkit-accent-rgb), 0.08) !important;
                    }

                    #comments .ytkit-comment-search-input {
                        width: 100% !important;
                        min-width: 0 !important;
                        border: none !important;
                        background: transparent !important;
                        color: rgba(255, 255, 255, 0.94) !important;
                        font-size: 13px !important;
                        font-weight: 600 !important;
                        outline: none !important;
                        text-overflow: ellipsis !important;
                    }

                    #comments .ytkit-comment-search-input:focus-visible,
                    #comments .ytkit-comment-search-clear:focus-visible,
                    #comments .ytkit-comment-search-empty-btn:focus-visible,
                    #comments ytd-comment-engagement-bar #toolbar button:focus-visible,
                    #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next:focus-visible {
                        outline: 2px solid rgba(var(--ytkit-accent-rgb), 0.44) !important;
                        outline-offset: 2px !important;
                    }

                    #comments .ytkit-comment-search-input::placeholder {
                        color: rgba(255, 255, 255, 0.42) !important;
                    }

                    #comments .ytkit-comment-search-icon {
                        width: 16px !important;
                        height: 16px !important;
                        color: rgba(255, 255, 255, 0.52) !important;
                    }

                    #comments .ytkit-comment-search-clear {
                        width: 34px !important;
                        height: 34px !important;
                        padding: 0 !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        border-radius: 12px !important;
                        background: rgba(255, 255, 255, 0.04) !important;
                        color: rgba(255, 255, 255, 0.72) !important;
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        cursor: pointer !important;
                        touch-action: manipulation !important;
                        transition: border-color 160ms ease, background 160ms ease, color 160ms ease, transform 160ms ease !important;
                    }

                    #comments .ytkit-comment-search-clear:hover:not(:disabled) {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.2) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: rgba(255, 255, 255, 0.96) !important;
                        transform: translateY(-1px) !important;
                    }

                    #comments .ytkit-comment-search-clear:disabled {
                        opacity: 0.5 !important;
                        cursor: default !important;
                    }

                    #comments .ytkit-comment-search-clear svg {
                        width: 14px !important;
                        height: 14px !important;
                    }

                    #comments .ytkit-search-count {
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        min-height: 38px !important;
                        min-width: 96px !important;
                        padding: 4px 12px !important;
                        border-radius: 10px !important;
                        background: rgba(255, 255, 255, 0.05) !important;
                        border: 1px solid rgba(255, 255, 255, 0.06) !important;
                        color: rgba(255, 255, 255, 0.76) !important;
                        font-size: 10px !important;
                        font-weight: 800 !important;
                        letter-spacing: 0.08em !important;
                        line-height: 1.5 !important;
                        text-align: center !important;
                        text-transform: uppercase !important;
                        white-space: normal !important;
                        font-variant-numeric: tabular-nums !important;
                    }

                    #comments .ytkit-comment-search-hint {
                        color: rgba(255, 255, 255, 0.56) !important;
                        font-size: 11px !important;
                        font-weight: 600 !important;
                        line-height: 1.7 !important;
                        overflow-wrap: anywhere !important;
                        text-wrap: pretty !important;
                    }

                    #comments .ytkit-comment-search-empty {
                        display: grid !important;
                        gap: 10px !important;
                        padding: 14px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(245, 158, 11, 0.16) !important;
                        background: linear-gradient(180deg, rgba(245, 158, 11, 0.08), rgba(255, 255, 255, 0.015)) !important;
                    }

                    #comments .ytkit-comment-search-empty[hidden] {
                        display: none !important;
                    }

                    #comments .ytkit-comment-search-empty-title {
                        color: rgba(255, 255, 255, 0.96) !important;
                        font-size: 13px !important;
                        font-weight: 700 !important;
                        line-height: 1.55 !important;
                    }

                    #comments .ytkit-comment-search-empty-copy {
                        color: rgba(255, 255, 255, 0.68) !important;
                        font-size: 11.5px !important;
                        line-height: 1.65 !important;
                        text-wrap: pretty !important;
                    }

                    #comments .ytkit-comment-search-empty-btn {
                        justify-self: start !important;
                        min-height: 34px !important;
                        padding: 0 14px !important;
                        border-radius: 10px !important;
                        border: 1px solid rgba(var(--ytkit-accent-rgb), 0.22) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: rgba(255, 255, 255, 0.96) !important;
                        font-size: 11px !important;
                        font-weight: 700 !important;
                        cursor: pointer !important;
                        touch-action: manipulation !important;
                        transition: border-color 160ms ease, background 160ms ease, transform 160ms ease !important;
                    }

                    #comments .ytkit-comment-search-empty-btn:hover {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.34) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.18) !important;
                        transform: translateY(-1px) !important;
                    }

                    #comments ytd-comment-simplebox-renderer {
                        margin: 0 0 14px !important;
                        padding: 0 !important;
                    }

                    #comments ytd-comment-simplebox-renderer #thumbnail-input-row {
                        gap: 8px !important;
                    }

                    #comments ytd-comment-simplebox-renderer #placeholder-area {
                        display: flex !important;
                        align-items: center !important;
                        width: 100% !important;
                        min-height: 40px !important;
                        padding: 0 12px !important;
                        border-radius: 12px !important;
                        border: 1px solid rgba(255, 255, 255, 0.08) !important;
                        background:
                            linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0.008)),
                            rgba(9, 13, 19, 0.56) !important;
                        color: rgba(255, 255, 255, 0.58) !important;
                    }

                    /* YouTube hides the placeholder with [hidden] when the composer opens. */
                    #comments ytd-comment-simplebox-renderer #placeholder-area[hidden] {
                        display: none !important;
                    }

                    #comments {
                        --ytkit-reply-bg: rgba(255, 255, 255, 0.04);
                        --ytkit-reply-bg-focus: rgba(255, 255, 255, 0.06);
                        --ytkit-reply-text: rgba(255, 255, 255, 0.85);
                    }

                    html:not([dark]) #comments {
                        --ytkit-reply-bg: var(--ytkit-premium-panel, #ffffff);
                        --ytkit-reply-bg-focus: var(--ytkit-premium-panel, #ffffff);
                        --ytkit-reply-text: var(--ytkit-premium-text, #0f172a);
                    }

                    /* Light-theme interaction, badge, reply, search, and composer tokens. */
                    html:not([dark]) #comments ytd-comment-view-model #author-text,
                    html:not([dark]) #comments ytd-comment-renderer #author-text,
                    html:not([dark]) #comments ytd-comment-view-model #content-text,
                    html:not([dark]) #comments ytd-comment-renderer #content-text {
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model #published-time-text,
                    html:not([dark]) #comments ytd-comment-renderer #published-time-text,
                    html:not([dark]) #comments ytd-comment-view-model .published-time-text,
                    html:not([dark]) #comments ytd-comment-renderer .published-time-text,
                    html:not([dark]) #comments ytd-comment-view-model #published-time-text a,
                    html:not([dark]) #comments ytd-comment-renderer #published-time-text a {
                        color: var(--ytkit-premium-muted, #475569) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model #action-menu button,
                    html:not([dark]) #comments ytd-comment-renderer #action-menu button,
                    html:not([dark]) #comments ytd-comment-view-model #inline-action-menu button,
                    html:not([dark]) #comments ytd-comment-renderer #inline-action-menu button,
                    html:not([dark]) #comments ytd-comment-view-model #action-menu tp-yt-paper-icon-button,
                    html:not([dark]) #comments ytd-comment-renderer #action-menu tp-yt-paper-icon-button,
                    html:not([dark]) #comments ytd-comment-view-model #inline-action-menu tp-yt-paper-icon-button,
                    html:not([dark]) #comments ytd-comment-renderer #inline-action-menu tp-yt-paper-icon-button {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.14)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model #action-menu button:hover,
                    html:not([dark]) #comments ytd-comment-renderer #action-menu button:hover,
                    html:not([dark]) #comments ytd-comment-view-model #inline-action-menu button:hover,
                    html:not([dark]) #comments ytd-comment-renderer #inline-action-menu button:hover,
                    html:not([dark]) #comments ytd-comment-view-model #action-menu tp-yt-paper-icon-button:hover,
                    html:not([dark]) #comments ytd-comment-renderer #action-menu tp-yt-paper-icon-button:hover,
                    html:not([dark]) #comments ytd-comment-view-model #inline-action-menu tp-yt-paper-icon-button:hover,
                    html:not([dark]) #comments ytd-comment-renderer #inline-action-menu tp-yt-paper-icon-button:hover {
                        background: var(--ytkit-premium-hover, #e2e8f0) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                        border-color: var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.24)) !important;
                    }

                    html:not([dark]):not(.ytkit-watch-restyle) #comments ytd-comment-engagement-bar #toolbar button,
                    html:not([dark]):not(.ytkit-watch-restyle) #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next,
                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #comments ytd-comment-engagement-bar #toolbar button,
                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.14)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]):not(.ytkit-watch-restyle) #comments ytd-comment-engagement-bar #toolbar button:hover,
                    html:not([dark]):not(.ytkit-watch-restyle) #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next:hover,
                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #comments ytd-comment-engagement-bar #toolbar button:hover,
                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #comments ytd-comment-engagement-bar #toolbar .yt-spec-button-shape-next:hover {
                        border-color: var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.24)) !important;
                        background: var(--ytkit-premium-hover, #e2e8f0) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model[data-ytkit-pinned="1"],
                    html:not([dark]) #comments ytd-comment-renderer[data-ytkit-pinned="1"] {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.36) !important;
                        background:
                            linear-gradient(180deg, rgba(var(--ytkit-accent-rgb), 0.08), rgba(var(--ytkit-accent-rgb), 0.02)),
                            var(--ytkit-premium-panel, #ffffff) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model[data-ytkit-pinned="1"] #pinned-comment-badge,
                    html:not([dark]) #comments ytd-comment-renderer[data-ytkit-pinned="1"] #pinned-comment-badge {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.32) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: #7f1d1d !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model[data-ytkit-linked="1"] #linked-comment-badge,
                    html:not([dark]) #comments ytd-comment-renderer[data-ytkit-linked="1"] #linked-comment-badge {
                        border-color: rgba(2, 132, 199, 0.3) !important;
                        background: rgba(2, 132, 199, 0.1) !important;
                        color: #0c4a6e !important;
                    }

                    html:not([dark]) tp-yt-paper-tooltip.ytd-creator-heart-renderer #tooltip,
                    html:not([dark]) #comments ytd-comment-engagement-bar ytd-creator-heart-renderer tp-yt-paper-tooltip #tooltip {
                        border: 1px solid rgba(220, 38, 38, 0.24) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        color: #7f1d1d !important;
                        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.14) !important;
                    }

                    html:not([dark]) #comments ytd-comment-replies-renderer::before {
                        background: linear-gradient(180deg, rgba(15, 23, 42, 0.2), rgba(15, 23, 42, 0.05)) !important;
                    }

                    html:not([dark]) #comments ytd-comment-replies-renderer::after {
                        background: rgba(15, 23, 42, 0.24) !important;
                        box-shadow: 0 0 0 3px rgba(15, 23, 42, 0.05) !important;
                    }

                    html:not([dark]) #comments ytd-comment-replies-renderer ytd-comment-view-model,
                    html:not([dark]) #comments ytd-comment-replies-renderer ytd-comment-renderer {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.1)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                    }

                    html:not([dark]) #comments ytd-comment-replies-renderer ytd-comment-view-model:hover,
                    html:not([dark]) #comments ytd-comment-replies-renderer ytd-comment-renderer:hover {
                        border-color: var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.2)) !important;
                        background: var(--ytkit-premium-hover, #f1f5f9) !important;
                    }

                    html:not([dark]) #comments ytd-comment-view-model #more:hover,
                    html:not([dark]) #comments ytd-comment-view-model [slot="more"]:hover,
                    html:not([dark]) #comments ytd-comment-view-model #less:hover,
                    html:not([dark]) #comments ytd-comment-view-model [slot="less"]:hover,
                    html:not([dark]) #comments ytd-comment-renderer #more:hover,
                    html:not([dark]) #comments ytd-comment-renderer [slot="more"]:hover,
                    html:not([dark]) #comments ytd-comment-renderer #less:hover,
                    html:not([dark]) #comments ytd-comment-renderer [slot="less"]:hover,
                    html:not([dark]) #comments ytd-comment-renderer tp-yt-paper-button.ytd-expander:hover,
                    html:not([dark]) #comments .more-button.ytd-comment-view-model.style-scope:hover,
                    html:not([dark]) #comments .less-button.ytd-comment-view-model.style-scope:hover {
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.14)) !important;
                        background: var(--ytkit-premium-raised, #f8fafc) !important;
                        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search[data-search-empty="1"] {
                        border-color: rgba(217, 119, 6, 0.34) !important;
                        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(217, 119, 6, 0.12) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-eyebrow,
                    html:not([dark]) #comments .ytkit-comment-search-hint,
                    html:not([dark]) #comments .ytkit-comment-search-empty-copy,
                    html:not([dark]) #comments .ytkit-comment-search-icon {
                        color: var(--ytkit-premium-muted, #475569) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-summary,
                    html:not([dark]) #comments .ytkit-comment-search-input,
                    html:not([dark]) #comments .ytkit-comment-search-empty-title {
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-input::placeholder {
                        color: #64748b !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-field {
                        border: 1px solid var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.18)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-field:focus-within {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.45) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-clear,
                    html:not([dark]) #comments .ytkit-search-count {
                        border: 1px solid var(--ytkit-premium-border, rgba(15, 23, 42, 0.14)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-clear:hover:not(:disabled) {
                        border-color: rgba(var(--ytkit-accent-rgb), 0.34) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-empty {
                        border: 1px solid rgba(217, 119, 6, 0.3) !important;
                        background: #fffbeb !important;
                    }

                    html:not([dark]) #comments .ytkit-comment-search-empty-btn {
                        border: 1px solid rgba(var(--ytkit-accent-rgb), 0.32) !important;
                        background: rgba(var(--ytkit-accent-rgb), 0.12) !important;
                        color: var(--ytkit-premium-text, #0f172a) !important;
                    }

                    html:not([dark]) #comments ytd-comment-simplebox-renderer #placeholder-area {
                        border: 1px solid var(--ytkit-premium-border-strong, rgba(15, 23, 42, 0.18)) !important;
                        background: var(--ytkit-premium-panel, #ffffff) !important;
                        color: var(--ytkit-premium-muted, #475569) !important;
                    }

                    /* Final normal-watch theme layer. Shared tokens keep dark and light in lockstep. */
                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments ytd-comments#comments {
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 10px !important;
                        background: var(--ytkit-watch-panel) !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments ytd-comments-header-renderer {
                        padding-bottom: 14px !important;
                        border-bottom: 1px solid var(--ytkit-watch-border) !important;
                        color: var(--ytkit-watch-text) !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        ytd-comment-view-model,
                        ytd-comment-renderer
                    ) {
                        border: 0 !important;
                        border-bottom: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 0 !important;
                        background: transparent !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        ytd-comment-view-model,
                        ytd-comment-renderer
                    ):hover {
                        background: var(--ytkit-watch-hover) !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        #content-text,
                        #content-text *,
                        #author-text,
                        #author-text *
                    ) {
                        color: var(--ytkit-watch-text) !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        #published-time-text,
                        #published-time-text *,
                        .published-time-text,
                        .published-time-text *,
                        .ytkit-comment-search-hint,
                        .ytkit-comment-search-empty-copy
                    ) {
                        color: var(--ytkit-watch-muted) !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        ytd-comment-simplebox-renderer,
                        ytd-commentbox,
                        .ytkit-comment-search,
                        .ytkit-comment-search-empty
                    ) {
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 8px !important;
                        background: var(--ytkit-watch-raised) !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        ytd-comment-simplebox-renderer #placeholder-area,
                        ytd-commentbox #contenteditable-textarea,
                        .ytkit-comment-search-field,
                        .ytkit-comment-search-field input
                    ) {
                        border-color: var(--ytkit-watch-border-strong) !important;
                        border-radius: 8px !important;
                        background: var(--ytkit-watch-panel) !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ) {
                        border-radius: 6px !important;
                        background-image: none !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    )[disabled] {
                        opacity: 0.46 !important;
                        cursor: not-allowed !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #comments :is(
                        button,
                        input,
                        textarea,
                        [contenteditable="true"]
                    ):focus-visible {
                        outline: 2px solid var(--ytkit-premium-accent) !important;
                        outline-offset: 2px !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments {
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 10px !important;
                        background: var(--ytkit-watch-panel) !important;
                        color: var(--ytkit-watch-text) !important;
                        box-shadow: none !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments :is(
                        ytd-comments-header-renderer #count,
                        yt-formatted-string.count-text,
                        ytd-comment-view-model #author-text,
                        ytd-comment-renderer #author-text,
                        ytd-comment-view-model #content-text,
                        ytd-comment-renderer #content-text,
                        ytd-comment-view-model #content-text *,
                        ytd-comment-renderer #content-text *,
                        .ytkit-comment-search-empty-title
                    ) {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments :is(
                        ytd-comment-view-model #content-text,
                        ytd-comment-renderer #content-text,
                        ytd-comment-view-model #content-text *,
                        ytd-comment-renderer #content-text *
                    ) {
                        background: transparent !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments :is(
                        ytd-comment-view-model #published-time-text,
                        ytd-comment-renderer #published-time-text,
                        ytd-comment-view-model .published-time-text,
                        ytd-comment-renderer .published-time-text,
                        ytd-comment-view-model #vote-count-middle,
                        ytd-comment-renderer #vote-count-middle
                    ) {
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments :is(
                        ytd-comments-header-renderer #sort-menu,
                        ytd-comments-header-renderer #sort-menu *,
                        ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer,
                        ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer *,
                        ytd-comment-engagement-bar,
                        ytd-comment-engagement-bar *
                    ) {
                        color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    /* YouTube ships late ID-heavy comment rules. Keep the normal watch palette authoritative. */
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments :is(
                        ytd-comments-header-renderer #count#count,
                        ytd-comments-header-renderer #sort-menu#sort-menu,
                        ytd-comments-header-renderer #sort-menu#sort-menu *,
                        ytd-comment-view-model #author-text#author-text,
                        ytd-comment-renderer #author-text#author-text,
                        ytd-comment-view-model #content-text#content-text,
                        ytd-comment-renderer #content-text#content-text,
                        ytd-comment-view-model #content-text#content-text *,
                        ytd-comment-renderer #content-text#content-text *,
                        ytd-comment-engagement-bar,
                        ytd-comment-engagement-bar *
                    ) {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments :is(
                        ytd-comment-view-model #published-time-text#published-time-text,
                        ytd-comment-renderer #published-time-text#published-time-text,
                        ytd-comment-view-model #vote-count-middle#vote-count-middle,
                        ytd-comment-renderer #vote-count-middle#vote-count-middle
                    ) {
                        color: var(--ytkit-watch-muted) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-muted) !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-comments#comments#comments :is(
                        ytd-comment-view-model #content#content,
                        ytd-comment-renderer #content#content,
                        ytd-comment-view-model #content-text#content-text,
                        ytd-comment-renderer #content-text#content-text,
                        ytd-comment-view-model #content-text#content-text *,
                        ytd-comment-renderer #content-text#content-text *
                    ) {
                        background: transparent !important;
                        background-image: none !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #author-text#author-text#author-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #author-text#author-text#author-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content-text#content-text#content-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content-text#content-text#content-text,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-view-model #content-text#content-text#content-text *,
                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-renderer #content-text#content-text#content-text * {
                        color: var(--ytkit-watch-text) !important;
                        -webkit-text-fill-color: var(--ytkit-watch-text) !important;
                        background: transparent !important;
                        background-image: none !important;
                        opacity: 1 !important;
                    }

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(
                        button,
                        .yt-spec-button-shape-next,
                        tp-yt-paper-button,
                        yt-icon-button
                    ) {
                        min-height: 30px !important;
                        border: 1px solid var(--ytkit-watch-border) !important;
                        border-radius: 4px !important;
                        background: transparent !important;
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

                    html.ytkit-watch-restyle.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) body ytd-comment-engagement-bar :is(svg[fill="none"], svg[fill="none"] path, path[fill="none"]) {
                        fill: none !important;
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

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comments#comments,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below ytd-comments#comments {
                        margin-top: 10px !important;
                        padding: 12px 12px 76px !important;
                        border-radius: 12px !important;
                        box-shadow: none !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comments-header-renderer {
                        grid-template-columns: minmax(0, 1fr) !important;
                        margin-bottom: 12px !important;
                        padding: 0 0 12px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comments-header-renderer #simple-box {
                        justify-self: stretch !important;
                        width: 100% !important;
                        min-width: 0 !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer {
                        padding: 12px 14px 10px !important;
                        border-radius: 12px !important;
                        box-shadow: 0 14px 34px rgba(0, 0, 0, 0.18) !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model > #body,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer > #body {
                        gap: 10px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model #author-thumbnail,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer #author-thumbnail,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model #author-thumbnail img,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer #author-thumbnail img,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model #author-thumbnail yt-img-shadow,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer #author-thumbnail yt-img-shadow {
                        width: 30px !important;
                        height: 30px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-engagement-bar,
                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments .ytkit-replying ytd-comment-engagement-bar {
                        margin: 8px 0 0 0 !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-replies-renderer {
                        margin: 8px 0 0 10px !important;
                        padding: 8px 0 0 6px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments .ytkit-comment-search {
                        margin: 10px 0 14px !important;
                        padding: 12px !important;
                        gap: 10px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments .ytkit-comment-search-head {
                        flex-direction: column !important;
                        align-items: stretch !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments .ytkit-search-count {
                        align-self: flex-start !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments .ytkit-comment-search-field {
                        min-height: 46px !important;
                        gap: 8px !important;
                        padding: 0 12px !important;
                        border-radius: 12px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-simplebox-renderer {
                        margin-bottom: 14px !important;
                    }

                    html:is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-simplebox-renderer #placeholder-area {
                        min-height: 46px !important;
                        border-radius: 12px !important;
                    }

                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-view-model,
                    html:not([dark]):is(.ytkit-split-active, .ytkit-split-open) #below #comments ytd-comment-renderer {
                        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08) !important;
                    }
                `;
    }

    function buildSelectorSupportFallbackCss() {
        return `
                    @supports selector(:has(*)) {
                        #comments ytd-comment-engagement-bar #reply-dialog:not(:has(ytd-commentbox:not([hidden]))) {
                            display: none !important;
                            padding: 0 !important;
                        }
                    }

                    @supports not selector(:has(*)) {
                        #comments ytd-comment-engagement-bar #reply-dialog {
                            display: none !important;
                            padding: 0 !important;
                        }

                        #comments .ytkit-replying ytd-comment-engagement-bar #reply-dialog {
                            display: block !important;
                            padding: 10px 0 4px !important;
                        }
                    }
                `;
    }

    function isCommentTextSelectionTarget(target) {
        const node = target instanceof Element ? target : target?.parentElement;
        if (!node) return false;

        const scope = globalThis.YTKitCore?.scopeCommentsCss || ((selector) => selector);
        const comment = node.closest(scope('#comments ytd-comment-view-model, #comments ytd-comment-renderer'));
        if (!comment) return false;

        if (node.closest([
            'button',
            '[role="button"]',
            'yt-icon-button',
            'tp-yt-paper-button',
            'ytd-button-renderer',
            'ytd-menu-renderer',
            'ytd-toggle-button-renderer',
            '#action-menu',
            '#inline-action-menu',
            '#reply-button-end',
            '#creator-heart',
            '#more-replies',
            '#more-replies-sub-thread',
            '#less-replies',
            '#less-replies-sub-thread'
        ].join(','))) return false;

        return !!node.closest([
            '#content',
            '#content-text',
            'yt-attributed-string',
            '.ytAttributedStringHost',
            'yt-core-attributed-string'
        ].join(','));
    }

    function setDataFlag(comment, flagName, enabled) {
        if (enabled) comment.dataset[flagName] = '1';
        else delete comment.dataset[flagName];
    }

    // The restyle hides YouTube's own #like-button and #vote-count-middle, so
    // without a replacement a comment shows neither its like count nor any way
    // to like it. The badge is that replacement. It was lost when this feature
    // was peeled out of the monolith: the CSS and all three removal paths came
    // across, the constructor did not, so the extension styled and removed an
    // element it never built while the userscript kept rendering it.
    const THUMB_ICON_PATH = 'M18.77 11h-4.23l1.52-4.94C16.38 5.03 15.54 4 14.38 4c-.58 0-1.14.24-1.52.65L7.87 10H4v10h2.5S11 21 13.21 21h3.04c1.37 0 2.57-.93 2.88-2.27l1.23-5.35c.4-1.73-.7-3.38-2.59-3.38z';
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // Writes only what differs. Setting even the same text counts as a page
    // change, and every page change runs the comment pass again.
    function paintVoteBadge(badge, comment, translate) {
        const voteText = comment.querySelector('#vote-count-middle')?.textContent?.trim() || '';
        const shown = voteText && voteText !== '0' ? voteText : '';
        const likeLabel = translate('ui_commentLikeBadge', 'Like');
        const label = shown
            ? translate('ui_commentLikeBadgeCountAriaTpl', '{label}. {count} likes')
                .replace('{label}', () => likeLabel).replace('{count}', () => shown)
            : likeLabel;
        const liked = !!comment.querySelector('#like-button button[aria-pressed="true"]');

        // Never innerHTML: the count is YouTube-supplied text.
        const count = badge.children[badge.children.length - 1];
        if (count.textContent !== shown) count.textContent = shown;
        if (badge.title !== likeLabel) badge.title = likeLabel;
        if (badge.getAttribute('aria-label') !== label) badge.setAttribute('aria-label', label);
        if (badge.getAttribute('aria-pressed') !== String(liked)) {
            badge.classList.toggle('ytkit-liked', liked);
            badge.setAttribute('aria-pressed', String(liked));
        }
    }

    // YouTube recycles comment hosts, so the badge is repainted on every pass
    // instead of being trusted. It's only rebuilt when YouTube threw away the
    // row it sat in.
    function syncVoteBadge(comment, translate) {
        const badge = comment.querySelector('.ytkit-vote-badge');
        const authorText = badge && comment.querySelector('#author-text');
        if (authorText && badge.parentNode === authorText.parentNode) {
            paintVoteBadge(badge, comment, translate);
            return;
        }
        badge?.remove();
        buildVoteBadge(comment, translate);
    }

    function buildVoteBadge(comment, translate) {
        const doc = comment.ownerDocument;
        if (!doc) return null;
        const authorText = comment.querySelector('#author-text');
        if (!authorText) return null;

        const badge = doc.createElement('span');
        badge.className = 'ytkit-vote-badge';
        badge.setAttribute('role', 'button');
        badge.setAttribute('tabindex', '0');

        const svg = doc.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        const path = doc.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', THUMB_ICON_PATH);
        svg.appendChild(path);
        badge.appendChild(svg);

        badge.appendChild(doc.createElement('span'));
        paintVoteBadge(badge, comment, translate);

        const activate = (event) => {
            event.stopPropagation();
            const likeBtn = comment.querySelector('#like-button button, #like-button yt-button-shape button');
            if (!likeBtn) return;
            likeBtn.click();
            const nowLiked = !badge.classList.contains('ytkit-liked');
            badge.classList.toggle('ytkit-liked', nowLiked);
            badge.setAttribute('aria-pressed', String(nowLiked));
        };
        badge.addEventListener('click', activate);
        badge.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
            event.preventDefault();
            activate(event);
        });

        authorText.after(badge);
        return badge;
    }

    // Inline styles written by the normalize passes are recorded on the element
    // so destroy() can remove exactly the properties it set. A hand-maintained
    // list would drift the moment a normalize pass grows a property.
    const MANAGED_STYLE_ATTR = 'data-ytkit-chat-styled';

    function setManagedStyle(node, key, value) {
        if (!(node instanceof Element)) return;
        node.style.setProperty(key, value, 'important');
        const recorded = (node.getAttribute(MANAGED_STYLE_ATTR) || '').split(',').filter(Boolean);
        if (!recorded.includes(key)) {
            recorded.push(key);
            node.setAttribute(MANAGED_STYLE_ATTR, recorded.join(','));
        }
    }

    function clearManagedStyles(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        root.querySelectorAll('[' + MANAGED_STYLE_ATTR + ']').forEach((node) => {
            (node.getAttribute(MANAGED_STYLE_ATTR) || '').split(',').filter(Boolean)
                .forEach((key) => node.style.removeProperty(key));
            node.removeAttribute(MANAGED_STYLE_ATTR);
        });
    }

    function applyLayoutStyles(nodes, styles) {
        nodes.forEach((node) => {
            if (!(node instanceof Element)) return;
            Object.entries(styles).forEach(([key, value]) => setManagedStyle(node, key, value));
        });
    }

    function normalizeCommentLayoutSurface(comment) {
        if (!(comment instanceof Element)) return;
        comment.removeAttribute('optimal-reading-width-comments');
        setManagedStyle(comment, '--ytd-comment-thumb-dimension', '24px');
        setManagedStyle(comment, 'padding', '6px 6px 6px');
        setManagedStyle(comment, 'width', '100%');
        setManagedStyle(comment, 'max-width', 'none');
        setManagedStyle(comment, 'box-sizing', 'border-box');

        const body = comment.querySelector(':scope > #body');
        applyLayoutStyles([body], {
            display: 'flex',
            'align-items': 'flex-start',
            gap: '6px',
            width: '100%',
            'max-width': 'none',
            'box-sizing': 'border-box'
        });

        const authorThumbnail = comment.querySelector('#author-thumbnail');
        applyLayoutStyles([authorThumbnail], {
            'margin-right': '0',
            flex: '0 0 24px',
            width: '24px',
            'min-width': '24px'
        });
        applyLayoutStyles(comment.querySelectorAll('#author-thumbnail yt-img-shadow, #author-thumbnail img, #author-thumbnail button'), {
            width: '24px',
            height: '24px'
        });

        const main = comment.querySelector(':scope > #body > #main');
        applyLayoutStyles([main], {
            display: 'block',
            flex: '1 1 0',
            width: 'auto',
            'max-width': 'none',
            'min-width': '0',
            'padding-right': '6px',
            'box-sizing': 'border-box'
        });

        applyLayoutStyles(comment.querySelectorAll('#header, #header-author, ytd-expander, #content, #content-text, yt-attributed-string, .ytAttributedStringHost, yt-core-attributed-string'), {
            width: '100%',
            'max-width': 'none',
            'min-width': '0',
            'box-sizing': 'border-box'
        });

        const actionMenu = comment.querySelector('#action-menu, #inline-action-menu');
        applyLayoutStyles([actionMenu], {
            right: '6px',
            top: '8px'
        });
    }

    function normalizeCommentInteractionSurface(comment) {
        if (!(comment instanceof Element)) return;
        const thread = comment.closest('ytd-comment-thread-renderer');
        thread?.querySelectorAll('.thread-hitbox').forEach((hitbox) => {
            setManagedStyle(hitbox, 'display', 'none');
            setManagedStyle(hitbox, 'pointer-events', 'none');
            setManagedStyle(hitbox, 'visibility', 'hidden');
            setManagedStyle(hitbox, 'opacity', '0');
            setManagedStyle(hitbox, 'width', '0');
            setManagedStyle(hitbox, 'height', '0');
        });

        comment.querySelectorAll('#main, #header, #header-author, ytd-expander, #content, #content-text').forEach((node) => {
            setManagedStyle(node, 'position', 'relative');
            setManagedStyle(node, 'z-index', '1');
            setManagedStyle(node, 'pointer-events', 'auto');
        });

        comment.querySelectorAll('#author-text, #author-text a, #published-time-text, #published-time-text a').forEach((node) => {
            setManagedStyle(node, 'position', 'relative');
            setManagedStyle(node, 'z-index', '2');
            setManagedStyle(node, 'pointer-events', 'auto');
        });

        comment.querySelectorAll('#content, #content-text, yt-attributed-string, .ytAttributedStringHost, yt-core-attributed-string').forEach((node) => {
            setManagedStyle(node, 'pointer-events', 'auto');
            setManagedStyle(node, '-webkit-user-select', 'text');
            setManagedStyle(node, 'user-select', 'text');
        });
    }

    // The layout/interaction normalization below writes ~30 inline styles across
    // a comment's subtree. Every mutation batch re-ran it for the whole thread,
    // so adding 20 comments restyled all 500. A host-only marker is not enough
    // evidence — Polymer re-renders replace children while keeping the host —
    // so sample a child stamp too.
    function isCommentSurfaceNormalized(comment) {
        if (comment.style.getPropertyValue('--ytd-comment-thumb-dimension') !== '24px') return false;
        const main = comment.querySelector(':scope > #body > #main');
        if (main && main.style.getPropertyValue('display') !== 'block') return false;
        const content = comment.querySelector('#content-text');
        if (content && content.style.getPropertyValue('pointer-events') !== 'auto') return false;
        return true;
    }

    function processComment(comment, options = {}) {
        if (!(comment instanceof Element)) return;
        const translate = typeof options.t === 'function' ? options.t : (_key, fallback) => fallback;
        const wasStyled = comment.dataset.ytkitChat === '1';
        comment.dataset.ytkitChat = '1';
        setDataFlag(comment, 'ytkitPinned', comment.matches?.('[pinned]') || !!comment.querySelector('ytw-pinned-comment-badge-renderer:not([hidden]), ytd-pinned-comment-badge-renderer:not([hidden])'));
        setDataFlag(comment, 'ytkitHeart', !!comment.querySelector('#creator-heart-button[is-hearted]:not([hidden])'));
        setDataFlag(comment, 'ytkitLinked', comment.matches?.('[linked]') || !!comment.querySelector('#linked-comment-badge:not([hidden])'));
        syncVoteBadge(comment, translate);
        if (wasStyled && isCommentSurfaceNormalized(comment)) return;
        normalizeCommentLayoutSurface(comment);
        normalizeCommentInteractionSurface(comment);
    }

    function styleReplyDialogs(doc) {
        doc.querySelectorAll('ytd-comment-engagement-bar #reply-dialog').forEach(dialog => {
            const cb = dialog.querySelector('ytd-commentbox:not([hidden])');
            const isOpen = cb && !cb.closest('[hidden]') && cb.offsetParent !== null;

            if (!isOpen) {
                if (dialog.dataset.ytkitStyled) {
                    delete dialog.dataset.ytkitStyled;
                    dialog.removeAttribute('style');
                    const allCb = dialog.querySelector('ytd-commentbox');
                    if (allCb) {
                        allCb.removeAttribute('style');
                        allCb.querySelectorAll('#thumbnail-input-row, #main, #divider-line, #creation-box, #input-container, tp-yt-paper-input-container, .input-wrapper, #labelAndInputContainer, .paper-input-input, ytd-emoji-input, yt-user-mention-autosuggest-input, #author-thumbnail, .underline, .unfocused-line, .focused-line, #contenteditable-textarea, #contenteditable-root, #footer, ytd-comment-reply-dialog-renderer').forEach(el => el.removeAttribute('style'));
                        allCb.querySelectorAll('#footer .yt-spec-button-shape-next').forEach(el => el.removeAttribute('style'));
                        const ta = allCb.querySelector('#contenteditable-textarea');
                        if (ta) delete ta.dataset.ytkitFocus;
                    }
                    const rr = dialog.querySelector('ytd-comment-reply-dialog-renderer');
                    if (rr) rr.removeAttribute('style');
                }
                return;
            }
            dialog.dataset.ytkitStyled = '1';

            const S = (el, props) => { if (!el) return; for (const [k, v] of Object.entries(props)) setManagedStyle(el, k, v); };
            const HIDE = { display: 'none', height: '0', border: 'none', 'border-bottom': 'none', overflow: 'hidden', opacity: '0', visibility: 'hidden', 'box-shadow': 'none' };
            const CLEAR = { display: 'block', width: '100%', border: 'none', 'border-bottom': 'none', outline: 'none', background: 'transparent', 'box-shadow': 'none', padding: '0', margin: '0', 'box-sizing': 'border-box' };

            S(dialog, { display: 'block', padding: '10px 0 4px', margin: '0', position: 'relative', width: '100%', 'box-sizing': 'border-box', overflow: 'visible', border: 'none', outline: 'none', background: 'transparent' });
            S(cb, { ...CLEAR, overflow: 'visible' });
            S(cb.querySelector('#thumbnail-input-row'), CLEAR);
            S(cb.querySelector('#main'), CLEAR);
            S(cb.querySelector('#divider-line'), HIDE);
            S(cb.querySelector('#creation-box'), CLEAR);
            const inputContainer = cb.querySelector('#input-container') || cb.querySelector('tp-yt-paper-input-container');
            S(inputContainer, { ...CLEAR, 'border-bottom': 'none', 'box-shadow': 'none' });
            S(cb.querySelector('.input-wrapper'), CLEAR);
            S(cb.querySelector('#labelAndInputContainer'), CLEAR);
            cb.querySelectorAll('.paper-input-input').forEach(el => S(el, CLEAR));
            S(cb.querySelector('ytd-emoji-input'), CLEAR);
            S(cb.querySelector('yt-user-mention-autosuggest-input'), CLEAR);
            S(cb.querySelector('#author-thumbnail'), { display: 'none' });
            const replyRenderer = dialog.querySelector('ytd-comment-reply-dialog-renderer');
            S(replyRenderer, { ...CLEAR, overflow: 'visible' });

            cb.querySelectorAll('.underline, .unfocused-line, .focused-line, .add-on-content').forEach(el => S(el, HIDE));

            const textarea = cb.querySelector('#contenteditable-textarea');
            S(textarea, { display: 'block', 'font-size': '13px', padding: '10px 12px', background: 'var(--ytkit-reply-bg, rgba(255,255,255,0.04))', border: '1px solid rgba(var(--ytkit-accent-rgb),0.2)', 'border-radius': '8px', 'min-height': '60px', height: 'auto', color: 'var(--ytkit-reply-text, var(--yt-spec-text-primary, inherit))', 'line-height': '1.5', outline: 'none', width: '100%', 'box-sizing': 'border-box', transition: 'border-color 0.2s, background 0.2s' });

            const root = cb.querySelector('#contenteditable-root');
            S(root, { display: 'block', 'font-size': '13px', color: 'var(--ytkit-reply-text, var(--yt-spec-text-primary, inherit))', 'line-height': '1.5', outline: 'none', border: 'none', background: 'transparent', padding: '0', 'min-height': 'unset', width: '100%' });

            if (textarea && !textarea.dataset.ytkitFocus) {
                textarea.dataset.ytkitFocus = '1';
                textarea.addEventListener('focusin', () => { setManagedStyle(textarea, 'border-color', 'rgba(var(--ytkit-accent-rgb),0.45)'); setManagedStyle(textarea, 'background', 'var(--ytkit-reply-bg-focus, rgba(255,255,255,0.06))'); });
                textarea.addEventListener('focusout', () => { setManagedStyle(textarea, 'border-color', 'rgba(var(--ytkit-accent-rgb),0.2)'); setManagedStyle(textarea, 'background', 'var(--ytkit-reply-bg, rgba(255,255,255,0.04))'); });
            }

            const footer = cb.querySelector('#footer');
            S(footer, { 'margin-top': '8px', gap: '6px', display: 'flex', 'justify-content': 'flex-end' });
            cb.querySelectorAll('#footer .yt-spec-button-shape-next').forEach(btn => S(btn, { height: '28px', 'font-size': '11px', padding: '0 14px', 'min-height': 'unset', 'border-radius': '6px' }));
        });
    }

    function processAllComments(doc, options = {}) {
        doc.querySelectorAll('ytd-comment-view-model, ytd-comment-renderer')
            .forEach((comment) => processComment(comment, options));
        doc.querySelectorAll('ytd-comment-view-model.ytkit-replying, ytd-comment-renderer.ytkit-replying').forEach(c => {
            const replyBox = c.querySelector('#reply-dialog ytd-commentbox:not([hidden])');
            const isOpen = replyBox && !replyBox.closest('[hidden]') && replyBox.offsetParent !== null;
            if (!isOpen) c.classList.remove('ytkit-replying');
        });
        doc.querySelectorAll('#reply-dialog ytd-commentbox:not([hidden])').forEach(d => {
            if (d.closest('[hidden]') || d.offsetParent === null) return;
            const comment = d.closest('ytd-comment-view-model, ytd-comment-renderer');
            if (comment) comment.classList.add('ytkit-replying');
        });
        styleReplyDialogs(doc);
    }

    function cleanupRuntimeDom(doc) {
        clearManagedStyles(doc);
        doc.querySelectorAll('.ytkit-vote-badge').forEach(el => el.remove());
        doc.querySelectorAll('[data-ytkit-chat]').forEach(el => {
            delete el.dataset.ytkitChat;
            delete el.dataset.ytkitPinned;
            delete el.dataset.ytkitHeart;
            delete el.dataset.ytkitLinked;
        });
        doc.querySelectorAll('.ytkit-replying').forEach(el => el.classList.remove('ytkit-replying'));
    }

    function createChatStyleCommentsRuntime(options = {}) {
        const doc = options.document || globalThis.document;
        const win = options.window || globalThis.window;
        const raf = options.requestAnimationFrame || globalThis.requestAnimationFrame || ((fn) => setTimeout(fn, 0));
        const addRule = typeof options.addMutationRule === 'function' ? options.addMutationRule : null;
        const removeRule = typeof options.removeMutationRule === 'function' ? options.removeMutationRule : null;
        const featureId = options.featureId || 'chatStyleComments';
        const t = typeof options.t === 'function' ? options.t : (_key, fallback) => fallback;
        let processScheduled = false;
        let destroyed = false;
        const runtime = {
            _commentSelectionSelectStartHandler: null,
            _mutationHandler: null,
            _likeObserver: null,
            init() {
                if (!doc || !win || !addRule) return;
                destroyed = false;
                this._commentSelectionSelectStartHandler = (e) => {
                    if (!isCommentTextSelectionTarget(e.target)) return;
                    e.stopPropagation();
                    e.stopImmediatePropagation?.();
                };
                win.addEventListener('selectstart', this._commentSelectionSelectStartHandler, true);
                processAllComments(doc, { t });
                this._mutationHandler = () => {
                    if (destroyed || processScheduled) return;
                    processScheduled = true;
                    raf(() => {
                        processScheduled = false;
                        // A rAF queued just before destroy() fires after it —
                        // without this guard it would re-tag the DOM that
                        // cleanupRuntimeDom() just stripped.
                        if (destroyed) return;
                        processAllComments(doc, { t });
                    });
                };
                addRule(featureId, this._mutationHandler);
                // Liking a comment can change nothing but this attribute, which
                // the shared page observer doesn't report.
                if (typeof win.MutationObserver === 'function' && doc.documentElement) {
                    this._likeObserver = new win.MutationObserver((records) => {
                        if (records.some((record) => record.target.closest?.('#like-button'))) this._mutationHandler?.();
                    });
                    this._likeObserver.observe(doc.documentElement, {
                        attributes: true,
                        attributeFilter: ['aria-pressed'],
                        subtree: true
                    });
                }
            },
            destroy() {
                destroyed = true;
                processScheduled = false;
                this._likeObserver?.disconnect();
                this._likeObserver = null;
                if (this._commentSelectionSelectStartHandler && win) {
                    win.removeEventListener('selectstart', this._commentSelectionSelectStartHandler, true);
                    this._commentSelectionSelectStartHandler = null;
                }
                if (removeRule) removeRule(featureId);
                if (doc) cleanupRuntimeDom(doc);
                this._mutationHandler = null;
            }
        };
        return runtime;
    }

    function createChatStyleCommentsFeature({
        t, PageTypes, scopeCommentsCss, injectStyle, Z, addMutationRule, removeMutationRule
    }) {
        return {
            id: 'chatStyleComments',
            name: t('feature_chatStyleComments_name', 'Studio Comments'),
            description: t('feature_chatStyleComments_desc', 'Gives comments a cleaner layout. Pinned comments, creator hearts, replies and YouTube\'s own buttons all stay.'),
            group: 'Comments',
            icon: 'message-square',
            pages: [PageTypes.WATCH],
            _styleElement: null,
            _premiumStyleElement: null,
            _premiumInteractionStyleElement: null,
            _runtime: null,
            init() {
                // The selectors only match comments, so the sheets go in on any
                // page and survive YouTube's in-page navigation.
                this._styleElement = injectStyle(scopeCommentsCss(buildCommentRestyleCss()), this.id, true);
                this._premiumStyleElement = injectStyle(scopeCommentsCss(buildPremiumCommentsCss()), STYLE_IDS.premium, true);
                const interactionCss = buildPremiumInteractionCss({ tooltipZ: Z.TOAST + 2 }) + buildSelectorSupportFallbackCss();
                this._premiumInteractionStyleElement = injectStyle(scopeCommentsCss(interactionCss), STYLE_IDS.interaction, true);
                this._runtime = createChatStyleCommentsRuntime({
                    document,
                    window,
                    requestAnimationFrame,
                    addMutationRule,
                    removeMutationRule,
                    featureId: this.id,
                    t
                });
                this._runtime.init();
            },
            destroy() {
                this._styleElement?.remove(); this._styleElement = null;
                this._premiumStyleElement?.remove(); this._premiumStyleElement = null;
                this._premiumInteractionStyleElement?.remove(); this._premiumInteractionStyleElement = null;
                this._runtime?.destroy(); this._runtime = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.chatStyleComments = Object.freeze({
        STYLE_IDS,
        buildCommentRestyleCss,
        buildPremiumCommentsCss,
        buildPremiumInteractionCss,
        buildSelectorSupportFallbackCss,
        isCommentTextSelectionTarget,
        buildVoteBadge,
        processComment,
        processAllComments,
        createChatStyleCommentsRuntime,
        createChatStyleCommentsFeature
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            STYLE_IDS,
            buildCommentRestyleCss,
            buildPremiumCommentsCss,
            buildPremiumInteractionCss,
            buildSelectorSupportFallbackCss,
            isCommentTextSelectionTarget,
            buildVoteBadge,
            processComment,
            processAllComments,
            createChatStyleCommentsRuntime,
            createChatStyleCommentsFeature
        };
    }
})();
