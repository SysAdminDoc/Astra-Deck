/**
 * Astra Deck: Chat Filter Rules, Chat Highlight Rules, Members Only Chat,
 * Lighter Live Chat, Keep Deleted Chat Messages, Shade Alternate Chat Rows
 * and Super Chat Bar
 *
 * Those settings rows, and the chat pass the userscript runs inside the
 * live chat frame. The extension keeps ytkit.js out of that frame and runs
 * features/live-chat/index.js there instead. Both judge every row through
 * core/chat-rules.js, so the two builds can't disagree about one.
 *
 * Rules by role and kind of message follow YtcFilter
 * (https://github.com/LiveTL/LiveTL, apps/YtcFilter) by the LiveTL team, and
 * highlighting instead of hiding follows BetterTTV (https://betterttv.com).
 */
(function () {
    'use strict';

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    if (features.chatFilter) return;

    const HIDDEN_CLASS = 'yt-suite-hidden-keyword';
    const STYLE_ID = 'chatHighlightRules';
    const RULE_ID = 'chatRules';

    // The pass over the chat rows. Every setting that feeds it calls sync()
    // when it starts or stops, so it runs while any of them has work, and the
    // highlight style is there only while something can be highlighted.
    function createChatRulesPass(deps = {}) {
        const doc = deps.document || globalThis.document;
        const win = deps.window || globalThis.window;
        const rulesApi = () => deps.chatRules || globalThis.YTKitCore?.chatRules || null;
        const settings = () => deps.getSettings?.() || {};
        let highlightStyle = null;

        function onChatPage() {
            return Boolean(deps.isLiveChatPath?.(win?.location?.pathname || ''));
        }

        function apply() {
            const rules = rulesApi();
            if (!rules || !onChatPage()) return;
            const compiled = rules.compileSettings(settings());
            doc.querySelectorAll(rules.ROW_SELECTOR).forEach((row) => {
                const info = rules.readRow(row, compiled);
                // Covers the rules, the kind of row, the author's roles, the
                // name and the text. Chat reuses its rows, so a row is judged
                // again when any of those moves.
                const fingerprint = rules.rowFingerprint(info, compiled);
                if (row.dataset.ytkitKwChecked === fingerprint) return;
                row.dataset.ytkitKwChecked = fingerprint;
                const verdict = rules.judgeRow(info, compiled);
                if (verdict === 'hide' || verdict === 'members') {
                    row.style.display = 'none';
                    row.classList.add(HIDDEN_CLASS);
                } else if (row.classList.contains(HIDDEN_CLASS)) {
                    row.style.display = '';
                    row.classList.remove(HIDDEN_CLASS);
                }
                if (verdict === 'highlight') row.setAttribute(rules.HIGHLIGHT_ATTRIBUTE, '');
                else row.removeAttribute?.(rules.HIGHLIGHT_ATTRIBUTE);
            });
        }

        function sync() {
            const rules = rulesApi();
            if (!rules || !onChatPage()) return;
            const compiled = rules.compileSettings(settings());
            if (compiled.highlight.length > 0) {
                if (!highlightStyle?.isConnected) highlightStyle = deps.injectStyle?.(rules.HIGHLIGHT_CSS, STYLE_ID, true) || null;
            } else if (highlightStyle) {
                highlightStyle.remove?.();
                highlightStyle = null;
            }
            if (compiled.active) {
                deps.addMutationRule?.(RULE_ID, apply);
            } else {
                deps.removeMutationRule?.(RULE_ID);
                // One pass with nothing active gives every row back.
                apply();
            }
        }

        return Object.freeze({ apply, sync });
    }

    function createChatFilterFeatures(deps = {}) {
        const t = typeof deps.t === 'function' ? deps.t : (_key, fallback) => fallback;
        const pass = deps.pass || createChatRulesPass(deps);
        const rulesApi = () => deps.chatRules || globalThis.YTKitCore?.chatRules || null;
        const unusableEntries = (text) => rulesApi()?.unusableEntries?.(text) || [];
        const textFormat = t('chatRulesTextFormat', 'Roles are member, moderator, owner and verified. Types are superchat, sticker and membership. A pattern needs a closing /, like /free gift/i.');
        return [
            {
                id: 'chatKeywordFilter',
                name: t('feature_chatKeywordFilter_name', 'Chat Filter Rules'),
                description: t('feature_chatKeywordFilter_desc', 'Hides chat messages that match a rule. Separate rules with commas or new lines. A word matches the message or the name, @name catches messages from someone or mentioning them, role: and type: pick people and kinds of message, and /pattern/i goes on its own line.'),
                group: 'Live Chat',
                icon: 'filter',
                type: 'textarea',
                settingKey: 'chatKeywordFilter',
                placeholder: t('chatKeywordFilterPlaceholder', 'spoiler\n@someone\ntype:sticker'),
                textFormat,
                unusableEntries,
                init() { pass.sync(); },
                destroy() { pass.sync(); }
            },
            {
                id: 'chatHighlightRules',
                name: t('feature_chatHighlightRules_name', 'Chat Highlight Rules'),
                description: t('feature_chatHighlightRules_desc', 'Marks chat messages that match a rule instead of hiding them. Put your own @handle here to spot replies to you. The rules are written the same way as Chat Filter Rules.'),
                group: 'Live Chat',
                icon: 'at-sign',
                type: 'textarea',
                settingKey: 'chatHighlightRules',
                placeholder: t('chatHighlightRulesPlaceholder', '@yourhandle\nrole:moderator'),
                textFormat,
                unusableEntries,
                init() { pass.sync(); },
                destroy() { pass.sync(); }
            },
            {
                id: 'chatMembersOnly',
                name: t('feature_chatMembersOnly_name', 'Members Only Chat'),
                description: t('feature_chatMembersOnly_desc', 'Shows only chat messages from channel members, moderators and the owner. Super Chats, stickers and membership news stay. In a chat with no members, nothing shows.'),
                group: 'Live Chat',
                icon: 'user-check',
                init() { pass.sync(); },
                destroy() { pass.sync(); }
            },
            {
                // The chat frame does the work: features/live-chat/index.js
                // and core/live-chat-light.js read the setting there.
                id: 'lightLiveChat',
                name: t('feature_lightLiveChat_name', 'Lighter Live Chat'),
                description: t('feature_lightLiveChat_desc', 'For long streams. Chat keeps its newest 100 messages instead of 250 and adds new ones in batches twice a second. The Super Chat ticker repaints its colors once a second instead of on every frame.'),
                group: 'Live Chat',
                icon: 'gauge',
                init() {},
                destroy() {}
            },
            // These three also work in the chat frame, in features/live-chat/index.js.
            {
                id: 'chatKeepDeleted',
                name: t('feature_chatKeepDeleted_name', 'Keep Deleted Chat Messages'),
                description: t('feature_chatKeepDeleted_desc', 'Chat messages YouTube marks as deleted stay in place, struck through, with YouTube\'s deleted label after them. They stay even when the chat menu hides moderation activity.'),
                group: 'Live Chat',
                icon: 'eye',
                init() {},
                destroy() {}
            },
            {
                id: 'chatAlternateRows',
                name: t('feature_chatAlternateRows_name', 'Shade Alternate Chat Rows'),
                description: t('feature_chatAlternateRows_desc', 'Shades every other chat message so a busy chat is easier to follow. A message keeps its shade as the chat scrolls.'),
                group: 'Live Chat',
                icon: 'rows-3',
                init() {},
                destroy() {}
            },
            {
                id: 'chatSuperChatBar',
                name: t('feature_chatSuperChatBar_name', 'Super Chat Bar'),
                description: t('feature_chatSuperChatBar_desc', 'Pins a bar above the chat with the last 5 Super Chats and Super Stickers and their amounts. Select one to read its message. The bar shows up with the first one it sees.'),
                group: 'Live Chat',
                icon: 'circle-dollar-sign',
                init() {},
                destroy() {}
            }
        ];
    }

    features.chatFilter = Object.freeze({ createChatFilterFeatures, createChatRulesPass });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = features.chatFilter;
    }
})();
