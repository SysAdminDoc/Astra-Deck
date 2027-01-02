(() => {
    'use strict';

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    if (features.liveChat) return;

    const SETTINGS_KEY = 'ytSuiteSettings';
    const REACTION_STATE_KEY = 'ytkitReactionSpammerState';
    const PREMIUM_ATTRIBUTE = 'data-ytkit-livechat-premium';
    const RUNTIME_ATTRIBUTE = 'data-ytkit-live-chat-runtime';
    const HIGHLIGHT_ATTRIBUTE = 'data-ytkit-chat-highlight';
    // Read by core/live-chat-light.js in the page world, which caps the rows
    // YouTube's list keeps and batches new ones.
    const LIGHT_ATTRIBUTE = 'data-ytkit-chat-light';
    const TICKER_ITEMS_SELECTOR = 'yt-live-chat-ticker-renderer #items > *';
    const TICKER_BACKGROUND = '--ytkit-ticker-bg';
    const TICKER_REPAINT_MS = 1000;
    // YouTube's chat list renders one element per message straight under #items.
    const ROW_ITEMS_SELECTOR = 'yt-live-chat-item-list-renderer #items > *';
    const STRIPE_ATTRIBUTE = 'data-ytkit-chat-stripe';
    const PAID_ROWS_SELECTOR = 'yt-live-chat-paid-message-renderer, yt-live-chat-paid-sticker-renderer';
    const SUPERCHAT_BAR_ID = 'ytkit-superchat-bar';
    const SUPERCHAT_DETAIL_ID = 'ytkit-scb-detail';
    const SUPERCHAT_BAR_SIZE = 5;
    const SUPERCHAT_SEEN_LIMIT = 2000;
    const CHAT_FEATURE_IDS = Object.freeze([
        'hideLiveChatEngagement',
        'premiumLiveChat',
        'hiddenChatElementsManager',
        'reactionSpammer',
        'chatKeywordFilter',
        'chatHighlightRules',
        'chatMembersOnly',
        'defaultToLiveChat',
        'lightLiveChat',
        'chatKeepDeleted',
        'chatAlternateRows',
        'chatSuperChatBar'
    ]);
    // The chat's Top chat / Live chat menu. Its entries carry no stable
    // names, so the order is the handle: Top first, Live second, in every
    // language and on replays too.
    const CHAT_VIEW_ITEMS_SELECTOR = '#live-chat-view-selector-sub-menu tp-yt-paper-listbox > a.yt-simple-endpoint';
    const CHAT_ELEMENT_SELECTORS = Object.freeze({
        header: 'yt-live-chat-header-renderer',
        // #overflow was the three-dot button until YouTube renamed it; today's
        // is yt-live-chat-button#live-chat-header-context-menu.
        menu: 'yt-live-chat-header-renderer #overflow, yt-live-chat-header-renderer #live-chat-header-context-menu',
        // Popout lives in the header's three-dot menu, where its "open in new"
        // glyph is the language-independent handle. A standalone /live_chat page
        // is already popout mode and has no such entry, so this only ever shows
        // in the chat embedded on a watch page. Keep the older glyph revisions
        // for accounts YouTube hasn't moved yet.
        popout: [
            'tp-yt-iron-dropdown.yt-live-chat-app ytd-menu-service-item-renderer:has(path[d^="M19 5H8a1 1 0 000 2h7.586L5.293 17.293"])',
            'tp-yt-iron-dropdown.yt-live-chat-app ytd-menu-service-item-renderer:has(path[d^="M21,21H3V3h9v1H4v16h16v-8h1V21z"])',
            'tp-yt-iron-dropdown.yt-live-chat-app ytd-menu-service-item-renderer:has(path[d^="M19 19H5V5h7V3H5c-1.11"])'
        ].join(', '),
        reactions: 'yt-reaction-control-panel-overlay-view-model, yt-reaction-control-panel-view-model',
        // This used to name the watch page's "Show chat" toggle, which has nothing
        // to do with message times.
        timestamps: 'yt-live-chat-text-message-renderer #timestamp',
        polls: 'yt-live-chat-poll-renderer, yt-live-chat-banner-manager, yt-live-chat-action-panel-renderer:has(yt-live-chat-poll-renderer)',
        ticker: 'yt-live-chat-ticker-renderer',
        leaderboard: 'yt-live-chat-participant-list-renderer, yt-pdg-buy-flow-renderer, yt-live-chat-header-renderer #viewer-leaderboard-entry-point',
        support: 'yt-live-chat-message-buy-flow-renderer, #product-picker, #jewels-gifts-button',
        banner: 'yt-live-chat-banner-renderer',
        emoji: '#emoji-picker-button, yt-live-chat-message-input-renderer yt-live-chat-icon-toggle-button-renderer#emoji',
        topFan: 'yt-live-chat-author-badge-renderer[type="member"], yt-live-chat-author-badge-renderer[type="top-gifter"]',
        superChats: 'yt-live-chat-paid-message-renderer, yt-live-chat-paid-sticker-renderer',
        levelUp: 'yt-live-chat-viewer-engagement-message-renderer[engagement-type="VIEWER_ENGAGEMENT_MESSAGE_TYPE_LEVEL_UP"]',
        // "Slow mode is on", "Members-only mode", and the rest of the chat
        // mode-change notices. The renderer tag is the only language-independent
        // handle: the visible copy is translated, and matching on it would break
        // in every locale but English.
        modeNotices: 'yt-live-chat-mode-change-message-renderer'
    });
    const REACTION_DEPENDENT_CONTROLS = new Set(['reactions']);
    const FALLBACK_DEFAULTS = Object.freeze({
        hideLiveChatEngagement: true,
        hideAiSummary: true,
        premiumLiveChat: true,
        hiddenChatElementsManager: true,
        hiddenChatElements: Object.freeze([
            'header', 'menu', 'popout', 'timestamps', 'polls', 'ticker',
            'leaderboard', 'support', 'banner', 'emoji', 'topFan',
            'superChats', 'levelUp', 'bots', 'modeNotices'
        ]),
        reactionSpammer: false,
        reactionSpammerMinIntervalMs: 500,
        chatKeywordFilter: '',
        chatHighlightRules: '',
        chatMembersOnly: false,
        defaultToLiveChat: false,
        lightLiveChat: false,
        chatKeepDeleted: false,
        chatAlternateRows: false,
        chatSuperChatBar: false,
        safeStoreProfile: true,
        githubFullProfile: false
    });

    // Theme-var driven (dark fallbacks) so the panel follows light YouTube
    // like its native siblings, with logical inline properties so the
    // launcher/panel mirror correctly in RTL locales.
    // YouTube's chat dropped its --yt-spec-* names, so the panel reads today's.
    // With Astra's dark chat style on, the page's own theme no longer describes
    // what is behind the panel, and it stays dark.
    const REACTION_CSS = `
        #ytkit-reaction-spammer-launcher, #ytkit-reaction-spammer-panel {
            --rs-bg: var(--yt-sys-color-baseline--menu-background, var(--yt-spec-menu-background, #111720));
            --rs-chip: var(--yt-sys-color-baseline--additive-background, var(--yt-spec-badge-chip-background, #202938));
            --rs-line: var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255,255,255,.14)));
            --rs-text: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #f8fafc));
            --rs-dim: var(--yt-sys-color-baseline--text-secondary, var(--yt-spec-text-secondary, #cbd5e1));
            --rs-warn: var(--rs-dim);
            --rs-heart: var(--rs-text);
        }
        html[${PREMIUM_ATTRIBUTE}] #ytkit-reaction-spammer-launcher, html[${PREMIUM_ATTRIBUTE}] #ytkit-reaction-spammer-panel {
            --rs-bg: #111720; --rs-chip: #202938; --rs-line: rgba(255,255,255,.14);
            --rs-text: #f8fafc; --rs-dim: #cbd5e1; --rs-warn: #fde68a;
            --rs-heart: var(--ytkit-accent, #a78bfa);
        }
        #ytkit-reaction-spammer-launcher {
            position: fixed; inset-inline-end: 12px; bottom: 12px; z-index: 2147483645;
            min-width: 44px; min-height: 44px; border: 1px solid rgba(var(--ytkit-accent-rgb,167,139,250),.45);
            border-radius: 12px; background: var(--rs-bg); color: var(--rs-heart); cursor: pointer;
            font: 700 16px/1 Roboto,Arial,sans-serif;
        }
        #ytkit-reaction-spammer-panel {
            position: fixed; inset-inline-end: 12px; bottom: 64px; z-index: 2147483646;
            width: min(280px, calc(100vw - 24px)); max-height: min(520px, calc(100vh - 80px));
            box-sizing: border-box; overflow: auto; padding: 12px; border: 1px solid var(--rs-line);
            border-radius: 12px; background: var(--rs-bg); color: var(--rs-text); box-shadow: 0 20px 60px rgba(0,0,0,.5);
            font: 12px/1.4 Roboto,Arial,sans-serif;
        }
        #ytkit-reaction-spammer-panel header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        #ytkit-reaction-spammer-panel h2 { margin: 0; font-size: 14px; }
        #ytkit-reaction-spammer-panel button,
        #ytkit-reaction-spammer-panel input { min-height: 32px; box-sizing: border-box; }
        #ytkit-reaction-spammer-panel button,
        #ytkit-reaction-spammer-panel input[type="number"] { border: 1px solid var(--rs-line); border-radius: 8px; background: var(--rs-chip); color: inherit; }
        #ytkit-reaction-spammer-panel button { padding: 0 10px; cursor: pointer; }
        #ytkit-reaction-spammer-panel input[type="number"] { min-width: 0; padding: 0 8px; font: inherit; }
        #ytkit-reaction-spammer-panel input[type="checkbox"] { width: 16px; height: 16px; min-height: 16px; margin: 0; accent-color: var(--ytkit-accent, #a78bfa); }
        #ytkit-reaction-spammer-panel button:focus-visible,
        #ytkit-reaction-spammer-panel input:focus-visible { outline: 2px solid var(--ytkit-accent, #a78bfa); outline-offset: 2px; }
        .ytkit-rs-options { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
        .ytkit-rs-options p { margin: 0; }
        .ytkit-rs-options label { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 10px; border: 1px solid var(--rs-line); border-radius: 8px; font-size: 18px; cursor: pointer; }
        .ytkit-rs-controls { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 8px; }
        .ytkit-rs-warning { margin: 8px 0; color: var(--rs-warn); }
        .ytkit-rs-status { min-height: 18px; margin-top: 8px; color: var(--rs-dim); }
        @media (forced-colors: active) {
            #ytkit-reaction-spammer-launcher,
            #ytkit-reaction-spammer-panel { border: 1px solid ButtonText; }
        }
    `;

    // Lighter Live Chat. Rows out of view skip layout and paint. The Super
    // Chat ticker's color bar is rebuilt by YouTube on every animation frame,
    // so the bar YouTube draws is blanked and the runtime hands its color to
    // the item once a second instead, after YouTube Live CPU Tamer by knoa
    // (https://greasyfork.org/scripts/396532).
    const LIGHT_CSS = `
        ${ROW_ITEMS_SELECTOR} {
            content-visibility: auto;
            contain-intrinsic-size: auto 40px;
        }
        ${TICKER_ITEMS_SELECTOR} #container {
            background: var(${TICKER_BACKGROUND}, none) !important;
        }
    `;

    // Keeping deleted messages and shading every other row follow BetterTTV
    // (https://betterttv.com), and the Super Chat bar follows HyperChat by the
    // LiveTL team (https://livetl.app/hyperchat).
    //
    // A message YouTube marks as deleted keeps its text in #message, and the
    // row gets [is-deleted]. YouTube's own sheet hides that text, and it hides
    // the whole row while the chat menu filters moderation activity (the
    // --yt-live-chat-item-mod-activity-display variable). removeChatItemAction
    // and removeChatItemByAuthorAction take a message out of the list for
    // good; those stay gone, since only the server sends them and one of
    // them may be the answer to a viewer hiding someone.
    const KEEP_DELETED_CSS = `
        yt-live-chat-text-message-renderer[is-deleted]:not([in-banner]) {
            display: flex !important;
        }
        yt-live-chat-text-message-renderer[is-deleted] #message {
            display: inline !important;
            text-decoration: line-through;
        }
        yt-live-chat-text-message-renderer[is-deleted] #show-original {
            display: none !important;
        }
        yt-live-chat-text-message-renderer[is-deleted] #deleted-state {
            margin-inline-start: 4px;
        }
    `;

    // Premium chat draws each message as a card with its own background, so
    // its shade sits between the card and the hover colors and leaves hover,
    // focus, the owner's messages and highlighted ones alone.
    const ALTERNATE_ROWS_CSS = `
        ${ROW_ITEMS_SELECTOR}[${STRIPE_ATTRIBUTE}="1"]:not([${HIGHLIGHT_ATTRIBUTE}]) {
            background-color: rgba(128, 128, 128, 0.1);
        }
        html[${PREMIUM_ATTRIBUTE}] ${ROW_ITEMS_SELECTOR}[${STRIPE_ATTRIBUTE}="1"]:not(:hover):not(:focus-within):not([author-is-owner]):not([${HIGHLIGHT_ATTRIBUTE}]) {
            background: #111f31 !important;
        }
    `;

    const SUPERCHAT_BAR_CSS = `
        #${SUPERCHAT_BAR_ID} {
            --scb-chip: var(--yt-sys-color-baseline--additive-background, var(--yt-spec-badge-chip-background, rgba(255,255,255,.08)));
            --scb-line: var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255,255,255,.14)));
            --scb-text: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #f8fafc));
            --scb-dim: var(--yt-sys-color-baseline--text-secondary, var(--yt-spec-text-secondary, #cbd5e1));
            flex: none;
            padding: 6px 8px;
            border-bottom: 1px solid var(--scb-line);
            color: var(--scb-text);
            font: 12px/1.4 Roboto, Arial, sans-serif;
        }
        html[${PREMIUM_ATTRIBUTE}] #${SUPERCHAT_BAR_ID} {
            --scb-chip: #0d1928; --scb-line: rgba(255,255,255,.1); --scb-text: #f8fafc; --scb-dim: #cbd5e1;
        }
        #${SUPERCHAT_BAR_ID} ul { display: flex; gap: 6px; margin: 0; padding: 0; list-style: none; overflow-x: auto; }
        #${SUPERCHAT_BAR_ID} li { flex: none; }
        #${SUPERCHAT_BAR_ID} button {
            display: inline-flex; align-items: center; gap: 6px; min-height: 28px; max-width: 180px;
            padding: 0 10px; border: 1px solid var(--scb-line);
            border-inline-start: 3px solid var(--ytkit-scb-tier, var(--ytkit-accent, #a78bfa));
            border-radius: 8px; background: var(--scb-chip); color: inherit; font: inherit; cursor: pointer;
        }
        #${SUPERCHAT_BAR_ID} button[aria-expanded="true"] { border-color: var(--ytkit-accent, #a78bfa); }
        #${SUPERCHAT_BAR_ID} button:focus-visible { outline: 2px solid var(--ytkit-accent, #a78bfa); outline-offset: 2px; }
        #${SUPERCHAT_BAR_ID} .ytkit-scb-amount { font-weight: 700; }
        #${SUPERCHAT_BAR_ID} .ytkit-scb-author { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--scb-dim); }
        #${SUPERCHAT_BAR_ID} .ytkit-scb-detail { margin: 6px 0 0; overflow-wrap: anywhere; }
        #${SUPERCHAT_BAR_ID} .ytkit-scb-detail[hidden] { display: none; }
        #${SUPERCHAT_BAR_ID} .ytkit-scb-who { margin-inline-end: 6px; font-weight: 700; }
        @media (forced-colors: active) {
            #${SUPERCHAT_BAR_ID} button { border: 1px solid ButtonText; }
            #${SUPERCHAT_BAR_ID} button[aria-expanded="true"] { outline: 2px solid Highlight; }
        }
    `;

    function createLiveChatRuntime(options = {}) {
        const scope = options.scope || globalThis;
        const doc = options.document || scope.document;
        const win = options.window || scope.window || scope;
        const browser = options.browser || scope.YTKitBrowser?.ns || scope.chrome || null;
        const core = options.core || scope.YTKitCore || {};
        const schemaApi = options.schemaApi || scope.__YTKIT_SETTINGS_SCHEMA__ || {};
        const policy = options.policy || core.createPolicyProfile?.({
            schema: schemaApi.SETTINGS_SCHEMA,
            findSettingEntry: schemaApi.findSettingEntry
        });
        const injectStyle = options.injectStyle || core.injectStyle;
        // core/chat-rules.js loads ahead of this file in the chat frame.
        const chatRules = options.chatRules || core.chatRules || scope.YTKitCore?.chatRules || null;
        const translate = typeof options.t === 'function'
            ? options.t
            : (typeof core.t === 'function' ? core.t : null);
        function t(key, fallback) {
            try {
                if (translate) {
                    const message = translate(key, fallback);
                    if (message) return message;
                } else if (browser?.i18n?.getMessage) {
                    const message = browser.i18n.getMessage(key);
                    if (message) return message;
                }
            } catch (_) {
                // reason: i18n is best-effort; the chat UI must never fail on it.
            }
            return (fallback != null) ? fallback : key;
        }
        const defaults = {
            ...FALLBACK_DEFAULTS,
            ...(schemaApi.buildDefaultsFromSchema?.() || {})
        };
        let settings = { ...defaults };
        let started = false;
        let destroyed = false;
        let observer = null;
        let storageListener = null;
        let pageHideListener = null;
        let scanQueued = false;
        let reactionController = null;
        let tickerTimer = null;
        let stripeCount = 0;
        // Newest first, SUPERCHAT_BAR_SIZE at most.
        let superChats = [];
        let seenSuperChats = new Set();
        let superChatBar = null;
        let openSuperChat = null;
        // Live chat is picked once per chat load, so switching back to Top
        // chat by hand sticks.
        let liveViewSettled = false;

        function isChatPath() {
            return String(win.location?.pathname || '').startsWith('/live_chat');
        }

        function getStyle(id) {
            return doc.getElementById(`yt-suite-style-${id}`);
        }

        function setStyle(id, css, enabled, raw = true) {
            getStyle(id)?.remove();
            if (enabled && css && typeof injectStyle === 'function') injectStyle(css, id, raw);
        }

        function restoreEngagementNodes() {
            doc.querySelectorAll('[data-ytkit-live-chat-engagement-hidden="1"]').forEach((node) => {
                node.style.display = node.dataset.ytkitLiveChatEngagementDisplay || '';
                node.style.visibility = node.dataset.ytkitLiveChatEngagementVisibility || '';
                delete node.dataset.ytkitLiveChatEngagementHidden;
                delete node.dataset.ytkitLiveChatEngagementDisplay;
                delete node.dataset.ytkitLiveChatEngagementVisibility;
            });
        }

        function hideEngagementNode(node) {
            if (!node?.dataset || node.dataset.ytkitLiveChatEngagementHidden === '1') return;
            node.dataset.ytkitLiveChatEngagementDisplay = node.style.display || '';
            node.dataset.ytkitLiveChatEngagementVisibility = node.style.visibility || '';
            node.style.setProperty('display', 'none', 'important');
            node.style.setProperty('visibility', 'hidden', 'important');
            node.dataset.ytkitLiveChatEngagementHidden = '1';
        }

        function scanEngagement() {
            if (!settings.hideLiveChatEngagement) return;
            doc.querySelectorAll('yt-live-chat-viewer-engagement-message-renderer, yt-live-chat-toast-renderer')
                .forEach(hideEngagementNode);
        }

        function restorePremiumMessages() {
            doc.querySelectorAll('[data-ytkit-livechat-enhanced]').forEach((message) => {
                delete message.dataset.ytkitLivechatEnhanced;
                delete message.dataset.ytkitLivechatAuthor;
                delete message.dataset.ytkitLivechatAvatarFallback;
                delete message.dataset.ytkitLivechatAvatarMissing;
                delete message.dataset.ytkitAuthorInitial;
            });
        }

        function scanPremiumMessages() {
            if (!settings.premiumLiveChat) return;
            doc.querySelectorAll('yt-live-chat-text-message-renderer')
                .forEach((message) => {
                    const author = message.querySelector?.('#author-name')?.textContent?.trim().replace(/^@+/, '') || '';
                    // Re-derive when the AUTHOR changed rather than skipping any
                    // node already marked: chat recycles its renderers, so a
                    // recycled node kept the previous author's fallback initial.
                    if (message.dataset?.ytkitLivechatEnhanced === '1'
                        && message.dataset?.ytkitLivechatAuthor === author) {
                        return;
                    }
                    message.dataset.ytkitLivechatAuthor = author;
                    message.dataset.ytkitAuthorInitial = Array.from(author)[0]?.toUpperCase() || '?';
                    delete message.dataset.ytkitLivechatAvatarFallback;
                    delete message.dataset.ytkitLivechatAvatarMissing;
                    const photo = message.querySelector?.('#author-photo');
                    const image = photo?.matches?.('img') ? photo : photo?.querySelector?.('img');
                    if (image) {
                        image.loading = 'eager';
                        image.decoding = 'async';
                        if (!image.getAttribute?.('src')) message.dataset.ytkitLivechatAvatarFallback = '1';
                    } else {
                        message.dataset.ytkitLivechatAvatarMissing = '1';
                    }
                    message.dataset.ytkitLivechatEnhanced = '1';
                });
        }

        function restoreFilteredMessages() {
            const marked = `[data-ytkit-chat-filtered="1"], [data-ytkit-chat-filter-signature], [${HIGHLIGHT_ATTRIBUTE}]`;
            doc.querySelectorAll(marked).forEach((message) => {
                if (message.dataset?.ytkitChatFiltered === '1') {
                    message.style.display = message.dataset.ytkitChatFilterDisplay || '';
                }
                delete message.dataset.ytkitChatFiltered;
                delete message.dataset.ytkitChatFilterDisplay;
                delete message.dataset.ytkitChatFilterReason;
                delete message.dataset.ytkitChatFilterSignature;
                message.removeAttribute?.(HIGHLIGHT_ATTRIBUTE);
            });
        }

        // The bot filter plus the chat rules: Chat Filter Rules, Chat Highlight
        // Rules and Members Only Chat, judged by core/chat-rules.js so the
        // userscript's chat pass reaches the same verdict for the same row.
        function scanMessageFilters() {
            if (!chatRules) return;
            const hidden = settings.hiddenChatElementsManager && Array.isArray(settings.hiddenChatElements)
                ? settings.hiddenChatElements
                : [];
            const hideBots = hidden.includes('bots');
            const compiled = chatRules.compileSettings(settings);
            // With nothing to do, applySettings has already put every row back.
            if (!hideBots && !compiled.active) return;
            const settingsSignature = `${hideBots ? 1 : 0}:${compiled.key}`;
            doc.querySelectorAll(chatRules.ROW_SELECTOR).forEach((message) => {
                const info = chatRules.readRow(message, compiled);
                // Live chat recycles its row elements the way the feed recycles
                // cards, so the signature covers what the row holds now: the
                // whole text and name (a chat message is at most 200
                // characters), the kind of row and the author's roles. A
                // settings-only signature let a reused row keep the verdict of
                // the message it used to hold.
                const signature = `${settingsSignature}:${info.type}:${info.roles.join(',')}:`
                    + `${info.author.length}:${info.text.length}:${info.author}:${info.text}`;
                if (message.dataset?.ytkitChatFilterSignature === signature) return;
                const verdict = hideBots && info.type === 'text' && chatRules.isLikelyBotName(info.author)
                    ? 'bot'
                    : chatRules.judgeRow(info, compiled);
                const reason = verdict === 'highlight' ? '' : verdict;
                if (reason) {
                    if (message.dataset.ytkitChatFiltered !== '1') {
                        message.dataset.ytkitChatFilterDisplay = message.style.display || '';
                    }
                    message.style.setProperty('display', 'none', 'important');
                    message.dataset.ytkitChatFiltered = '1';
                    message.dataset.ytkitChatFilterReason = reason;
                } else if (message.dataset.ytkitChatFiltered === '1') {
                    message.style.display = message.dataset.ytkitChatFilterDisplay || '';
                    delete message.dataset.ytkitChatFiltered;
                    delete message.dataset.ytkitChatFilterDisplay;
                    delete message.dataset.ytkitChatFilterReason;
                }
                if (verdict === 'highlight') message.setAttribute?.(HIGHLIGHT_ATTRIBUTE, '');
                else message.removeAttribute?.(HIGHLIGHT_ATTRIBUTE);
                message.dataset.ytkitChatFilterSignature = signature;
            });
        }

        // Hands each ticker item the color bar YouTube last drew for it. A
        // new item gets its color on the next scan; the rest wait for the
        // once-a-second pass.
        function paintTickers(all) {
            doc.querySelectorAll(TICKER_ITEMS_SELECTOR).forEach((item) => {
                if (!all && item.style.getPropertyValue(TICKER_BACKGROUND)) return;
                const background = item.querySelector?.('#container')?.style?.background || '';
                if (background) item.style.setProperty(TICKER_BACKGROUND, background);
            });
        }

        function restoreTickers() {
            doc.querySelectorAll(TICKER_ITEMS_SELECTOR).forEach((item) => {
                item.style.removeProperty(TICKER_BACKGROUND);
            });
        }

        function syncLightChat() {
            const on = settings.lightLiveChat === true;
            doc.documentElement?.toggleAttribute?.(LIGHT_ATTRIBUTE, on);
            if (on && !tickerTimer) {
                tickerTimer = win.setInterval(() => paintTickers(true), TICKER_REPAINT_MS);
            } else if (!on && tickerTimer) {
                win.clearInterval(tickerTimer);
                tickerTimer = null;
            }
            if (!on) restoreTickers();
        }

        // Each message takes the next shade the first time it shows, keyed to
        // its id. Shading by position would flip every row each time YouTube
        // trims the oldest one, and a renderer it reuses for a new message
        // takes the next shade too.
        function scanStripes() {
            doc.querySelectorAll(ROW_ITEMS_SELECTOR).forEach((row) => {
                const id = row.id || '';
                if (row.dataset.ytkitChatStripeId === id && row.hasAttribute?.(STRIPE_ATTRIBUTE)) return;
                row.dataset.ytkitChatStripeId = id;
                row.setAttribute(STRIPE_ATTRIBUTE, String(stripeCount % 2));
                stripeCount += 1;
            });
        }

        function restoreStripes() {
            doc.querySelectorAll(ROW_ITEMS_SELECTOR).forEach((row) => {
                row.removeAttribute?.(STRIPE_ATTRIBUTE);
                if (row.dataset) delete row.dataset.ytkitChatStripeId;
            });
        }

        // A Super Sticker has no #message at all; a Super Chat can have an
        // empty one.
        function readSuperChat(row) {
            const text = (selector) => row.querySelector?.(selector)?.textContent?.trim() || '';
            const amount = text('#purchase-amount') || text('#purchase-amount-chip');
            // Rendered before YouTube filled it in; the next scan reads it.
            if (!amount) return null;
            const author = text('#author-name');
            const messageNode = row.querySelector?.('#message');
            const message = messageNode?.textContent?.trim() || '';
            return {
                id: row.id || `${author}|${amount}|${message}`,
                author,
                amount,
                message,
                sticker: !messageNode,
                tier: row.style?.getPropertyValue?.('--yt-live-chat-paid-message-primary-color') || ''
            };
        }

        function superChatDetail() {
            return superChatBar?.querySelector?.(`#${SUPERCHAT_DETAIL_ID}`) || null;
        }

        function showSuperChat(id) {
            openSuperChat = superChats.some((entry) => entry.id === id) ? id : null;
            (superChatBar?.querySelectorAll?.('button') || []).forEach((button) => {
                button.setAttribute('aria-expanded', String(button.dataset.superChatId === openSuperChat));
            });
            const detail = superChatDetail();
            if (!detail) return;
            const entry = superChats.find((item) => item.id === openSuperChat);
            detail.replaceChildren();
            detail.hidden = !entry;
            if (!entry) return;
            const who = doc.createElement('strong');
            who.className = 'ytkit-scb-who';
            who.textContent = entry.author;
            const body = doc.createElement('span');
            body.textContent = entry.sticker
                ? t('liveChatSuperChatStickerNote', 'A Super Sticker, with no message')
                : (entry.message || t('liveChatSuperChatNoMessage', 'This Super Chat has no message.'));
            detail.append(who, body);
        }

        function ensureSuperChatBar() {
            if (superChatBar) return superChatBar;
            const bar = doc.createElement('section');
            bar.id = SUPERCHAT_BAR_ID;
            bar.setAttribute('aria-label', t('liveChatSuperChatBarLabel', 'Recent Super Chats'));
            const list = doc.createElement('ul');
            const detail = doc.createElement('p');
            detail.id = SUPERCHAT_DETAIL_ID;
            detail.className = 'ytkit-scb-detail';
            detail.setAttribute('aria-live', 'polite');
            detail.hidden = true;
            bar.append(list, detail);
            bar.addEventListener('keydown', (event) => {
                if (event.key !== 'Escape' || !openSuperChat) return;
                event.preventDefault();
                event.stopPropagation();
                showSuperChat(null);
            });
            superChatBar = bar;
            return bar;
        }

        // Just above YouTube's chat list, once there's something to show.
        function placeSuperChatBar() {
            if (!superChatBar || (superChatBar.isConnected && superChatBar.parentElement)) return;
            doc.querySelector('yt-live-chat-item-list-renderer')?.insertAdjacentElement?.('beforebegin', superChatBar);
        }

        function renderSuperChatBar() {
            const bar = ensureSuperChatBar();
            const list = bar.querySelector('ul');
            const focusedId = bar.contains?.(doc.activeElement) ? doc.activeElement?.dataset?.superChatId : null;
            list.replaceChildren();
            superChats.forEach((entry) => {
                const item = doc.createElement('li');
                const button = doc.createElement('button');
                button.type = 'button';
                button.dataset.superChatId = entry.id;
                button.setAttribute('aria-controls', SUPERCHAT_DETAIL_ID);
                button.setAttribute('aria-expanded', 'false');
                if (entry.tier) button.style.setProperty('--ytkit-scb-tier', entry.tier);
                const amount = doc.createElement('span');
                amount.className = 'ytkit-scb-amount';
                amount.textContent = entry.amount;
                const author = doc.createElement('span');
                author.className = 'ytkit-scb-author';
                author.textContent = entry.author;
                button.append(amount, author);
                button.addEventListener('click', () => showSuperChat(openSuperChat === entry.id ? null : entry.id));
                item.append(button);
                list.append(item);
                if (entry.id === focusedId) button.focus?.({ preventScroll: true });
            });
            showSuperChat(openSuperChat);
            placeSuperChatBar();
        }

        function scanSuperChats() {
            const rows = doc.querySelectorAll(PAID_ROWS_SELECTOR);
            let added = false;
            rows.forEach((row) => {
                const entry = readSuperChat(row);
                if (!entry || seenSuperChats.has(entry.id)) return;
                seenSuperChats.add(entry.id);
                superChats.unshift(entry);
                added = true;
            });
            if (seenSuperChats.size > SUPERCHAT_SEEN_LIMIT) {
                // Rows still in the chat stay known, so they aren't listed again.
                seenSuperChats = new Set(superChats.map((entry) => entry.id));
                rows.forEach((row) => {
                    const entry = readSuperChat(row);
                    if (entry) seenSuperChats.add(entry.id);
                });
            }
            superChats = superChats.slice(0, SUPERCHAT_BAR_SIZE);
            if (added) renderSuperChatBar();
            else placeSuperChatBar();
        }

        function removeSuperChatBar() {
            superChatBar?.remove();
            superChatBar = null;
            openSuperChat = null;
            superChats = [];
            seenSuperChats = new Set();
        }

        function syncChatExtras() {
            if (settings.chatAlternateRows !== true) restoreStripes();
            if (settings.chatSuperChatBar !== true) removeSuperChatBar();
        }

        function createReactionController() {
            let launcher = null;
            let panel = null;
            let timer = null;
            let running = false;
            let disposed = false;
            let state = { selected: [], intervalMs: 600 };
            // The top-frame reaction spammer persists extra fields (pos,
            // collapsed) under the same storage key; preserve them on write.
            let persistedExtras = {};

            function clampInterval(value) {
                const configuredFloor = Math.max(500, Math.min(60000, Number(settings.reactionSpammerMinIntervalMs) || 500));
                const number = Number(value);
                if (!Number.isFinite(number)) return Math.max(configuredFloor, 600);
                return Math.max(configuredFloor, Math.min(60000, Math.floor(number)));
            }

            async function loadState() {
                try {
                    const stored = await browser?.storage?.local?.get?.(REACTION_STATE_KEY);
                    const value = stored?.[REACTION_STATE_KEY];
                    if (value && typeof value === 'object') {
                        persistedExtras = { ...value };
                        state.selected = Array.isArray(value.selected)
                            ? value.selected.filter((item) => typeof item === 'string')
                            : [];
                        state.intervalMs = clampInterval(value.intervalMs);
                    }
                } catch (_) {
                    // reason: a storage failure leaves safe in-memory defaults active.
                }
            }

            function saveState() {
                try {
                    const write = browser?.storage?.local?.set?.({
                        [REACTION_STATE_KEY]: { ...persistedExtras, ...state }
                    });
                    if (write?.catch) write.catch(() => {
                        // reason: reaction preferences remain usable in memory when storage is unavailable.
                    });
                } catch (_) {
                    // reason: persisting a convenience preference is best-effort.
                }
            }

            function reactionButtons() {
                const buttons = new Map();
                // Accept any labelled reaction image: the "Send X" alt prefix
                // is English-only, and requiring it made the sender list
                // nothing on the 10 non-English locales the extension ships.
                doc.querySelectorAll('#expanded-buttons yt-reaction-control-panel-button-view-model button')
                    .forEach((button) => {
                        const image = button.querySelector?.('img[alt]');
                        const emoji = image?.alt?.replace(/^Send\s+/i, '').trim();
                        if (emoji && !buttons.has(emoji)) buttons.set(emoji, button);
                    });
                return buttons;
            }

            function dispatchReaction(button) {
                if (!button) return false;
                try {
                    const rect = button.getBoundingClientRect?.() || { left: 0, top: 0, width: 0, height: 0 };
                    const options = {
                        bubbles: true, cancelable: true, composed: true, button: 0,
                        clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2
                    };
                    button.dispatchEvent?.(new win.MouseEvent('mousedown', options));
                    button.dispatchEvent?.(new win.MouseEvent('mouseup', options));
                    button.click?.();
                    return true;
                } catch (_) {
                    return false;
                }
            }

            function setStatus(message) {
                const status = panel?.querySelector?.('.ytkit-rs-status');
                if (status) status.textContent = message;
            }

            function stop() {
                running = false;
                if (timer) win.clearTimeout(timer);
                timer = null;
                const button = panel?.querySelector?.('[data-action="toggle"]');
                if (button) button.textContent = t('reactionSenderStart', 'Start');
                setStatus(t('reactionSenderStopped', 'Stopped'));
            }

            function schedule() {
                if (!running) return;
                const available = reactionButtons();
                const selected = state.selected.filter((emoji) => available.has(emoji));
                if (!selected.length) {
                    stop();
                    setStatus(t('reactionSenderChooseOne', 'Choose at least one available reaction.'));
                    return;
                }
                const emoji = selected[Math.floor(Math.random() * selected.length)];
                dispatchReaction(available.get(emoji));
                setStatus(t('reactionSenderSentTpl', `Sent ${emoji}`).replace('{emoji}', () => emoji));
                timer = win.setTimeout(schedule, clampInterval(state.intervalMs));
            }

            function renderOptions() {
                const container = panel?.querySelector?.('.ytkit-rs-options');
                if (!container) return;
                container.replaceChildren();
                const available = reactionButtons();
                if (!available.size) {
                    const empty = doc.createElement('p');
                    empty.textContent = t('reactionSenderPickerHint', 'Open YouTube’s reaction picker, then refresh this list.');
                    container.append(empty);
                    return;
                }
                available.forEach((_button, emoji) => {
                    const label = doc.createElement('label');
                    const checkbox = doc.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.checked = state.selected.includes(emoji);
                    checkbox.addEventListener('change', () => {
                        const selected = new Set(state.selected);
                        if (checkbox.checked) selected.add(emoji); else selected.delete(emoji);
                        state.selected = [...selected];
                        saveState();
                    });
                    label.append(checkbox, doc.createTextNode(emoji));
                    container.append(label);
                });
            }

            // Escape must reach the panel from anywhere inside it, so the
            // listener lives on the panel and not on each control. Registered in
            // openPanel and dropped in closePanel, so a closed panel leaves no
            // document-level listener behind.
            function handlePanelKeydown(event) {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                if (event.altKey || event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                event.stopPropagation();
                closePanel();
            }

            function closePanel() {
                stop();
                panel?.removeEventListener('keydown', handlePanelKeydown);
                panel?.remove();
                panel = null;
                launcher?.focus?.({ preventScroll: true });
            }

            function openPanel() {
                if (panel) {
                    panel.focus?.({ preventScroll: true });
                    return;
                }
                panel = doc.createElement('section');
                panel.id = 'ytkit-reaction-spammer-panel';
                // Deliberately a NON-modal dialog: the chat behind it stays
                // usable and readable while the sender runs, which is the whole
                // point of the feature. A non-modal dialog must not trap focus —
                // Tab is how the user gets back to chat — but it still owes the
                // user Escape, which is what was missing.
                panel.setAttribute('role', 'dialog');
                panel.setAttribute('aria-modal', 'false');
                panel.setAttribute('aria-labelledby', 'ytkit-rs-title');
                panel.addEventListener('keydown', handlePanelKeydown);

                const header = doc.createElement('header');
                const title = doc.createElement('h2');
                title.id = 'ytkit-rs-title';
                title.textContent = t('reactionSenderTitle', 'Reaction sender');
                const close = doc.createElement('button');
                close.type = 'button';
                close.textContent = t('closeBtnAria', 'Close');
                close.addEventListener('click', closePanel);
                header.append(title, close);

                const warning = doc.createElement('p');
                warning.className = 'ytkit-rs-warning';
                warning.textContent = t('reactionSenderRateWarning', 'Rapid reactions may be rate-limited by YouTube. The minimum interval is 500 ms.');
                const optionsList = doc.createElement('div');
                optionsList.className = 'ytkit-rs-options';
                const controls = doc.createElement('div');
                controls.className = 'ytkit-rs-controls';
                const interval = doc.createElement('input');
                interval.type = 'number';
                interval.min = String(Math.max(500, Number(settings.reactionSpammerMinIntervalMs) || 500));
                interval.max = '60000';
                interval.step = '100';
                interval.value = String(clampInterval(state.intervalMs));
                interval.setAttribute('aria-label', t('reactionSenderIntervalAria', 'Reaction interval in milliseconds'));
                interval.addEventListener('change', () => {
                    state.intervalMs = clampInterval(interval.value);
                    interval.value = String(state.intervalMs);
                    saveState();
                });
                const toggle = doc.createElement('button');
                toggle.type = 'button';
                toggle.dataset.action = 'toggle';
                toggle.textContent = t('reactionSenderStart', 'Start');
                toggle.addEventListener('click', () => {
                    if (running) {
                        stop();
                    } else {
                        running = true;
                        toggle.textContent = t('reactionSenderStop', 'Stop');
                        schedule();
                    }
                });
                controls.append(interval, toggle);
                const refresh = doc.createElement('button');
                refresh.type = 'button';
                refresh.textContent = t('reactionSenderRefresh', 'Refresh reactions');
                refresh.addEventListener('click', renderOptions);
                const status = doc.createElement('div');
                status.className = 'ytkit-rs-status';
                status.setAttribute('role', 'status');
                status.textContent = t('reactionSenderStopped', 'Stopped');
                panel.append(header, warning, optionsList, controls, refresh, status);
                doc.body?.append(panel);
                renderOptions();
                close.focus?.({ preventScroll: true });
            }

            async function init() {
                await loadState();
                // destroy() can run while loadState awaits storage; mounting
                // afterwards would leave a launcher and style nothing removes.
                if (disposed) return;
                setStyle('reactionSpammer', REACTION_CSS, true);
                launcher = doc.createElement('button');
                launcher.id = 'ytkit-reaction-spammer-launcher';
                launcher.type = 'button';
                launcher.textContent = '♥';
                launcher.title = t('reactionSenderOpenAria', 'Open reaction sender');
                launcher.setAttribute('aria-label', t('reactionSenderOpenAria', 'Open reaction sender'));
                launcher.addEventListener('click', openPanel);
                doc.body?.append(launcher);
            }

            function destroy() {
                disposed = true;
                stop();
                panel?.remove();
                launcher?.remove();
                panel = null;
                launcher = null;
                setStyle('reactionSpammer', '', false);
            }

            return { destroy, init, isRunning: () => running };
        }

        function isReactionSpammerAllowed() {
            const effective = policy?.resolveEffectiveProfile?.(settings) || 'store-safe';
            return settings.reactionSpammer === true && effective === 'github-full';
        }

        // YouTube also answers this address with a plain notice ("Oh no!", update
        // your browser). It has no chat app and near-black text, which the dark
        // chat background would hide.
        function syncPremiumRoot() {
            const hasChat = Boolean(doc.querySelector?.('yt-live-chat-app'));
            doc.documentElement?.toggleAttribute?.(PREMIUM_ATTRIBUTE, settings.premiumLiveChat === true && hasChat);
        }

        function applyStyles() {
            // YouTube's tip bubbles ("people will be able to see that you
            // subscribe...") are the chat app's own yt-tooltip-renderer in every
            // language. Hover labels are a different element, tp-yt-paper-tooltip.
            setStyle(
                'hideLiveChatEngagement',
                'yt-live-chat-viewer-engagement-message-renderer, yt-live-chat-toast-renderer, yt-tooltip-renderer.yt-live-chat-app',
                settings.hideLiveChatEngagement,
                false
            );
            // The same banner carries pinned messages, so it goes only when it
            // holds YouTube's summary of the chat.
            setStyle(
                'hideAiSummary',
                'yt-live-chat-banner-renderer:has(yt-live-chat-banner-chat-summary-renderer)',
                settings.hideAiSummary,
                false
            );
            syncPremiumRoot();

            const hidden = settings.hiddenChatElementsManager && Array.isArray(settings.hiddenChatElements)
                ? settings.hiddenChatElements
                : [];
            const reactionEnabled = isReactionSpammerAllowed();
            const selectors = hidden
                .filter((key) => key !== 'bots')
                .filter((key) => !(reactionEnabled && REACTION_DEPENDENT_CONTROLS.has(key)))
                .map((key) => CHAT_ELEMENT_SELECTORS[key])
                .filter(Boolean)
                .join(', ');
            setStyle('hiddenChatElementsManager', selectors, Boolean(selectors), false);
            const highlighting = Boolean(chatRules?.compileSettings(settings).highlight.length);
            setStyle('chatHighlightRules', chatRules?.HIGHLIGHT_CSS || '', highlighting, true);
            setStyle('lightLiveChat', LIGHT_CSS, settings.lightLiveChat === true);
            setStyle('chatKeepDeleted', KEEP_DELETED_CSS, settings.chatKeepDeleted === true);
            setStyle('chatAlternateRows', ALTERNATE_ROWS_CSS, settings.chatAlternateRows === true);
            setStyle('chatSuperChatBar', SUPERCHAT_BAR_CSS, settings.chatSuperChatBar === true);
        }

        async function syncReactionController() {
            if (destroyed) return;
            if (isReactionSpammerAllowed()) {
                if (!reactionController) {
                    reactionController = createReactionController();
                    await reactionController.init();
                    if (destroyed) {
                        // destroy() ran while init was awaiting storage —
                        // tear the fresh controller down so nothing leaks
                        // into a bfcache'd document.
                        reactionController?.destroy();
                        reactionController = null;
                    }
                }
            } else if (reactionController) {
                reactionController.destroy();
                reactionController = null;
            }
        }

        // After YouTube - Default To Live Chat by EndzE (greasyfork 604260,
        // MIT). Top chat hides messages YouTube's filter guesses are spam; Live
        // chat shows them all.
        function selectLiveView() {
            if (liveViewSettled || settings.defaultToLiveChat !== true) return;
            const items = doc.querySelectorAll?.(CHAT_VIEW_ITEMS_SELECTOR) || [];
            if (items.length < 2) return;
            liveViewSettled = true;
            const live = items[1];
            const selected = live.classList?.contains('iron-selected') || live.getAttribute?.('aria-selected') === 'true';
            if (!selected) (live.querySelector?.('tp-yt-paper-item') || live).click?.();
        }

        function scan() {
            scanQueued = false;
            if (destroyed) return;
            selectLiveView();
            syncPremiumRoot();
            scanEngagement();
            scanPremiumMessages();
            scanMessageFilters();
            if (settings.lightLiveChat === true) paintTickers(false);
            if (settings.chatAlternateRows === true) scanStripes();
            if (settings.chatSuperChatBar === true) scanSuperChats();
        }

        function queueScan() {
            if (scanQueued || destroyed) return;
            scanQueued = true;
            const schedule = win.requestAnimationFrame || ((callback) => win.setTimeout(callback, 0));
            schedule(scan);
        }

        async function applySettings(nextSettings) {
            if (destroyed) return;
            settings = { ...defaults, ...(nextSettings && typeof nextSettings === 'object' ? nextSettings : {}) };
            restoreEngagementNodes();
            restorePremiumMessages();
            restoreFilteredMessages();
            applyStyles();
            syncLightChat();
            syncChatExtras();
            await syncReactionController();
            scan();
        }

        async function readSettings() {
            try {
                const snapshot = await browser?.storage?.local?.get?.(SETTINGS_KEY);
                return snapshot?.[SETTINGS_KEY] || {};
            } catch (_) {
                return {};
            }
        }

        async function start() {
            if (started || destroyed || !isChatPath()) return false;
            started = true;
            await applySettings(await readSettings());
            if (destroyed) return false;
            observer = new win.MutationObserver(queueScan);
            // A reused row can change its author's role or its text in place,
            // with no child added or removed, so those changes count too.
            observer.observe(doc.documentElement, {
                childList: true,
                subtree: true,
                characterData: true,
                attributes: true,
                attributeFilter: ['author-type', 'type']
            });
            storageListener = (changes, areaName) => {
                if (areaName !== 'local' || !changes?.[SETTINGS_KEY]) return;
                void applySettings(changes[SETTINGS_KEY].newValue || {});
            };
            browser?.storage?.onChanged?.addListener?.(storageListener);
            pageHideListener = () => destroy();
            win.addEventListener?.('pagehide', pageHideListener, { once: true });
            doc.documentElement?.setAttribute?.(RUNTIME_ATTRIBUTE, 'active');
            return true;
        }

        function destroy() {
            if (destroyed) return;
            destroyed = true;
            observer?.disconnect();
            observer = null;
            if (storageListener) browser?.storage?.onChanged?.removeListener?.(storageListener);
            if (pageHideListener) win.removeEventListener?.('pagehide', pageHideListener);
            storageListener = null;
            pageHideListener = null;
            reactionController?.destroy();
            reactionController = null;
            if (tickerTimer) win.clearInterval(tickerTimer);
            tickerTimer = null;
            restoreEngagementNodes();
            restorePremiumMessages();
            restoreFilteredMessages();
            restoreTickers();
            restoreStripes();
            removeSuperChatBar();
            ['hideLiveChatEngagement', 'hideAiSummary', 'hiddenChatElementsManager', 'reactionSpammer', 'chatHighlightRules',
                'lightLiveChat', 'chatKeepDeleted', 'chatAlternateRows', 'chatSuperChatBar']
                .forEach((id) => setStyle(id, '', false));
            doc.documentElement?.removeAttribute?.(LIGHT_ATTRIBUTE);
            doc.documentElement?.removeAttribute?.(PREMIUM_ATTRIBUTE);
            doc.documentElement?.removeAttribute?.(RUNTIME_ATTRIBUTE);
        }

        return Object.freeze({
            applySettings,
            destroy,
            getSettings: () => ({ ...settings }),
            isDestroyed: () => destroyed,
            start
        });
    }

    features.liveChat = Object.freeze({
        CHAT_ELEMENT_SELECTORS,
        CHAT_FEATURE_IDS,
        RUNTIME_ATTRIBUTE,
        createLiveChatRuntime
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = features.liveChat;
    }
})();
