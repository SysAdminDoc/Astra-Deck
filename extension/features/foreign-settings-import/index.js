'use strict';

// extension/features/foreign-settings-import/index.js
// Settings files from other YouTube extensions. Each tool's export is
// recognised by its own shape, and only the options that mean the same thing
// here become Astra Deck settings; the rest are named in the preview as having
// no match. The popup loads it as a classic script before popup.js, and the
// in-page settings panel imports it on demand (LAZY_FEATURE_MODULES) when a
// file isn't an Astra Deck or BlockTube backup. Each shows the preview and
// applies the result through its normal import path (undo point, schema
// validation). Evaluating it twice is harmless.
//
//   UnTrap        More > Backup > Export copies a base64 text; saved to a file.
//                 The file holds every option, on or off.
//   ImprovedTube  Settings > Backup & reset > Export settings. The file holds
//                 only the options that were changed.
//   Control Panel for YouTube  Settings tab > Backup & restore > Export. Only
//                 changed options, inside an envelope naming the extension.
//
// Unhook has no export at all, so it has no entry here.

(function () {
    const FOREIGN_IMPORT_MAX_CHARS = 4 * 1024 * 1024;
    const FOREIGN_IMPORT_UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

    function foreignIsPlainObject(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    }

    // A rule takes one source value (and the file's whole option bag) and returns
    // the Astra settings it stands for, null when this value has no match here, or
    // false when the value means nothing by itself and is left out of the preview.
    const sameSwitch = (key) => (value) => (typeof value === 'boolean' ? { [key]: value } : null);
    const oppositeSwitch = (key) => (value) => (typeof value === 'boolean' ? { [key]: !value } : null);
    // Video Hider's card filters only act while Video Hider itself is on.
    const hiderSwitch = (key) => (value) => {
        if (typeof value !== 'boolean') return null;
        return value ? { [key]: true, hideVideosFromHome: true } : { [key]: false };
    };
    const watchedSwitch = (value) => {
        if (typeof value !== 'boolean') return null;
        return value ? { hideWatchedVideos: true, hideWatchedMode: 'hide' } : { hideWatchedVideos: false };
    };
    const choice = (table) => (value) => (Object.prototype.hasOwnProperty.call(table, value) ? { ...table[value] } : null);
    const channelTab = (tabs, homeValue) => (value) => {
        if (value === homeValue) return { redirectToVideosTab: false };
        if (!Object.prototype.hasOwnProperty.call(tabs, value)) return null;
        return { redirectToVideosTab: true, channelLandingTab: tabs[value] };
    };

    const UNTRAP_RULES = Object.freeze({
        untrap_global_hide_all_shorts: sameSwitch('removeAllShorts'),
        untrap_home_hide_shorts_row: sameSwitch('hideShortsOnHome'),
        untrap_subscriptions_hide_shorts: sameSwitch('hideShortsInSubscriptions'),
        untrap_search_hide_results_shorts: sameSwitch('hideShortsInSearch'),
        untrap_video_page_hide_shorts_from_sidebar: sameSwitch('hideShortsBesideVideos'),
        untrap_channel_hide_home_tab_section_shorts: sameSwitch('hideShortsOnChannels'),
        untrap_redirect_shorts_to_exclude_player: sameSwitch('redirectShorts'),
        untrap_home_hide_suggestions: sameSwitch('hideHomeFeed'),
        untrap_home_disable_infinity_scroll: sameSwitch('disableInfiniteScroll'),
        untrap_home_hide_watched_videos: watchedSwitch,
        untrap_redirect_home_to: choice({ subscriptions: { redirectHomeToSubs: true }, home: { redirectHomeToSubs: false } }),
        untrap_redirect_channel_to: channelTab({
            videos: 'videos', shorts: 'shorts', live: 'streams', playlists: 'playlists',
            podcasts: 'podcasts', community: 'posts'
        }, 'home'),
        untrap_video_page_hide_related_videos: sameSwitch('hideRelatedVideos'),
        untrap_video_page_disable_autoplay: sameSwitch('disableAutoplayNext'),
        untrap_video_page_auto_theater_mode: sameSwitch('autoTheaterMode'),
        untrap_video_page_auto_expand_description: sameSwitch('autoExpandDescription'),
        untrap_video_page_hide_merch_shelf: sameSwitch('hideMerchShelf'),
        untrap_video_page_hide_comment_teaser: sameSwitch('hideCommentTeaser'),
        untrap_video_page_hide_comment_add_textfield: sameSwitch('hideCommentComposer'),
        untrap_video_page_hide_comment_button_reply: sameSwitch('hideCommentReplyButton'),
        untrap_video_page_hide_comment_button_dislike: sameSwitch('hideCommentDislikeButton'),
        untrap_video_player_hide_end_screen_suggestions: sameSwitch('hideVideoEndContent'),
        untrap_video_player_hide_end_screen_infos: sameSwitch('hideEndCards'),
        untrap_video_player_hide_video_watermark: sameSwitch('hideChannelWatermark'),
        untrap_video_player_hide_autoplay_button: sameSwitch('hideAutoplayToggle'),
        untrap_video_player_hide_airplay_button: sameSwitch('hideAirplayButton'),
        untrap_header_hide_create_button: sameSwitch('hideCreateButton'),
        untrap_header_hide_voice_search_button: sameSwitch('hideVoiceSearch'),
        untrap_header_hide_notifications_bell: sameSwitch('hideNotificationButton'),
        untrap_header_hide_notifications_counter: sameSwitch('hideNotificationBadge'),
        untrap_video_card_disable_play_on_hover: sameSwitch('disablePlayOnHover'),
        untrap_video_card_display_full_title: sameSwitch('fullTitles'),
        untrap_video_card_hide_includes_paid_promotion: sameSwitch('hidePaidContentOverlay')
    });

    // ImprovedTube names are its storage keys, which differ from the menu item
    // names in a few places (comments, player_autoplay_disable).
    const IMPROVEDTUBE_RULES = Object.freeze({
        remove_home_page_shorts: sameSwitch('hideShortsOnHome'),
        remove_subscriptions_shorts: sameSwitch('hideShortsInSubscriptions'),
        remove_shorts_reel_search_results: sameSwitch('hideShortsInSearch'),
        redirect_shorts_to_watch: sameSwitch('redirectShorts'),
        related_videos: choice({ hidden: { hideRelatedVideos: true }, normal: { hideRelatedVideos: false } }),
        player_autoplay_disable: sameSwitch('preventAutoplay'),
        up_next_autoplay: oppositeSwitch('disableAutoplayNext'),
        ambient_lighting: oppositeSwitch('noAmbientMode'),
        player_loudness_normalization: oppositeSwitch('disableLoudnessNormalization'),
        player_hide_endscreen: sameSwitch('hideEndCards'),
        player_hide_cards: sameSwitch('hideInfoCards'),
        hide_merch_shelf: sameSwitch('hideMerchShelf'),
        remove_member_only: sameSwitch('hideMembersOnly'),
        remove_playables: sameSwitch('hidePlayables'),
        hide_ai_summary: sameSwitch('hideAiSummary'),
        hide_voice_search_button: sameSwitch('hideVoiceSearch'),
        forced_theater_mode: sameSwitch('autoTheaterMode'),
        hide_watched_videos: watchedSwitch,
        full_titles: sameSwitch('fullTitles'),
        remove_subscriptions_most_relevant: sameSwitch('hideSubscriptionsRelevantShelf'),
        player_autopause_when_switching_tabs: sameSwitch('autoPauseOnSwitch'),
        always_show_progress_bar: sameSwitch('alwaysShowProgressBar'),
        player_remaining_duration: sameSwitch('remainingTimeDisplay'),
        disable_thumbnail_playback: sameSwitch('disablePlayOnHover'),
        youtube_home_page: choice({ '/feed/subscriptions': { redirectHomeToSubs: true }, '/': { redirectHomeToSubs: false } }),
        channel_default_tab: channelTab({
            '/videos': 'videos', '/shorts': 'shorts', '/streams': 'streams', '/playlists': 'playlists',
            '/posts': 'posts', '/community': 'posts'
        }, '/'),
        player_forced_playback_speed: sameSwitch('persistentSpeed'),
        // The speed only applies while the forced-speed switch is on.
        player_playback_speed: (value, all) => {
            if (all.player_forced_playback_speed !== true) return false;
            return typeof value === 'number' && Number.isFinite(value) ? { persistentSpeedValue: value } : null;
        }
    });

    const CONTROL_PANEL_RULES = Object.freeze({
        hideShorts: sameSwitch('removeAllShorts'),
        redirectShorts: sameSwitch('redirectShorts'),
        stopShortsLooping: sameSwitch('stopShortsLooping'),
        // "Hide Related videos" is on by default and, by default, only below the
        // video. Astra Deck's switch removes the panel everywhere, so it carries
        // only when the "only below" narrowing is off.
        hideRelated: (value, all) => {
            if (value === false) return { hideRelatedVideos: false };
            if (value !== true) return null;
            return all.hideRelatedBelow === false ? { hideRelatedVideos: true } : null;
        },
        hideRelatedBelow: (value, all) => {
            if (Object.prototype.hasOwnProperty.call(all, 'hideRelated')) return false;
            return value === false ? { hideRelatedVideos: true } : false;
        },
        disableAutoplay: sameSwitch('disableAutoplayNext'),
        disableAmbientMode: sameSwitch('noAmbientMode'),
        disableHomeFeed: sameSwitch('redirectHomeToSubs'),
        redirectLogoToSubscriptions: sameSwitch('logoToSubscriptions'),
        redirectChannelToVideos: sameSwitch('redirectToVideosTab'),
        alwaysUseTheaterMode: sameSwitch('autoTheaterMode'),
        hideEndCards: sameSwitch('hideEndCards'),
        hideEndVideos: sameSwitch('hideVideoEndContent'),
        hideMerchEtc: sameSwitch('hideMerchShelf'),
        hideMembersOnly: sameSwitch('hideMembersOnly'),
        hideMixes: hiderSwitch('hideVideosHideMixes'),
        hidePlaylists: hiderSwitch('hideVideosHidePlaylists'),
        hideLive: hiderSwitch('hideVideosHideLive'),
        hideUpcoming: hiderSwitch('hideVideosHideUpcoming'),
        hideMoviesAndTV: hiderSwitch('hideVideosHideMovies'),
        hideAutoDubbed: hiderSwitch('hideVideosHideAutoDubbed'),
        hideWatched: watchedSwitch,
        hideChannelWatermark: sameSwitch('hideChannelWatermark'),
        hideInfoPanels: sameSwitch('hideInfoPanels'),
        hideThumbnailBadges: sameSwitch('hideThumbnailBadges'),
        hideCollaborations: sameSwitch('hideCollaborations'),
        hideJumpAheadButton: sameSwitch('hideJumpAheadButton'),
        hideVoiceSearch: sameSwitch('hideVoiceSearch'),
        hideCreateButton: sameSwitch('hideCreateButton'),
        hideNotifications: sameSwitch('hideNotificationButton'),
        hideAI: sameSwitch('hideAiSummary'),
        hideAskButton: sameSwitch('hideAskAi'),
        disableAIGeneratedChapters: sameSwitch('hideAutoChapters'),
        disableStableVolume: sameSwitch('disableLoudnessNormalization'),
        disableVideoPreviews: sameSwitch('disablePlayOnHover'),
        disableContinueWatching: sameSwitch('autoDismissStillWatching'),
        showFullVideoTitles: sameSwitch('fullTitles'),
        showViewsOnSeparateLine: sameSwitch('viewsOnSeparateLine'),
        restoreClassicSidebar: sameSwitch('classicSidebar'),
        revertWatchLayout: sameSwitch('restoreClassicWatchLayout'),
        addTakeSnapshot: sameSwitch('videoScreenshot'),
        alwaysUseOriginalAudio: sameSwitch('antiTranslateAudioTrack')
    });

    const UNTRAP_FILTER_LISTS = Object.freeze({
        untrap_filterChannelsRulesData3: 'Channel filters',
        untrap_videosFilterRulesData3: 'Video filters',
        untrap_filterCommentsRulesData3: 'Comment filters',
        untrap_filterPostsRulesData3: 'Post filters'
    });

    // Settings that only tune another one, named under it in the preview.
    const FOREIGN_COMPANION_OF = Object.freeze({
        persistentSpeedValue: 'persistentSpeed',
        hideWatchedMode: 'hideWatchedVideos',
        channelLandingTab: 'redirectToVideosTab'
    });

    // UnTrap writes every option, so an option that is off or on its neutral
    // choice says nothing about what the user picked.
    const UNTRAP_AT_REST = new Set(['', 'default', 'home', 'auto', '0', 'relevance', 'hqdefault']);

    const FOREIGN_TOOLS = Object.freeze({
        untrap: Object.freeze({
            productName: 'UnTrap',
            rules: UNTRAP_RULES,
            fullState: true,
            ignore: new Set(['untrap_global_enable']),
            atRest: (value) => value === false || value === null || UNTRAP_AT_REST.has(String(value))
        }),
        improvedtube: Object.freeze({ productName: 'ImprovedTube', rules: IMPROVEDTUBE_RULES, fullState: false, ignore: new Set() }),
        controlpanel: Object.freeze({ productName: 'Control Panel for YouTube', rules: CONTROL_PANEL_RULES, fullState: false, ignore: new Set() })
    });

    function foreignHumanizeKey(key) {
        const words = String(key)
            .replace(/^untrap_/, '')
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .split(/[_\s]+/)
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return words.charAt(0).toUpperCase() + words.slice(1);
    }

    function decodeBase64Json(text) {
        const compact = String(text || '').replace(/\s+/g, '');
        if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return undefined;
        try {
            const binary = atob(compact);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
            return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        } catch (_) {
            return undefined; // reason: not an UnTrap export, so the caller tries the other formats
        }
    }

    function readUnTrapEntries(value) {
        let entries = null;
        if (Array.isArray(value)) entries = value;
        else if (foreignIsPlainObject(value) && value.format === 'untrap-settings' && Array.isArray(value.entries)) entries = value.entries;
        if (!entries) return null;
        const byId = {};
        for (const entry of entries) {
            if (!foreignIsPlainObject(entry) || typeof entry.id !== 'string' || !entry.id.startsWith('untrap_')) return null;
            byId[entry.id] = entry.value;
        }
        if (!foreignIsPlainObject(byId.untrap_options_state)) return null;
        const pageState = foreignIsPlainObject(byId.untrap_system_config)
            && foreignIsPlainObject(byId.untrap_system_config.untrap_youtube_page_state)
            ? byId.untrap_system_config.untrap_youtube_page_state
            : {};
        const extraUnmatched = Object.keys(UNTRAP_FILTER_LISTS)
            .filter((key) => Array.isArray(pageState[key]) && pageState[key].length > 0)
            .map((key) => UNTRAP_FILTER_LISTS[key]);
        return { options: byId.untrap_options_state, extraUnmatched };
    }

    function looksLikeImprovedTube(value) {
        if (!foreignIsPlainObject(value)) return false;
        const keys = Object.keys(value);
        if (!keys.length) return false;
        if (!keys.some((key) => Object.prototype.hasOwnProperty.call(IMPROVEDTUBE_RULES, key))) return false;
        // ImprovedTube's storage keys are snake_case; Astra Deck, BlockTube and
        // Control Panel files are camelCase envelopes.
        const snake = keys.filter((key) => /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(key)).length;
        return snake / keys.length >= 0.6;
    }

    // Returns { tool, options, extraUnmatched } for a file another extension
    // exported, or null. `parsed` is the JSON value when the text parsed, and
    // undefined when it didn't (UnTrap's export is base64 text).
    function detectForeignExport(text, parsed) {
        if (typeof text !== 'string' || text.length > FOREIGN_IMPORT_MAX_CHARS) return null;
        const value = parsed === undefined ? decodeBase64Json(text) : parsed;
        if (value === undefined || value === null) return null;
        if (foreignIsPlainObject(value) && Object.prototype.hasOwnProperty.call(value, 'exportVersion')) return null;
        const untrap = readUnTrapEntries(value);
        if (untrap) return { tool: 'untrap', options: untrap.options, extraUnmatched: untrap.extraUnmatched };
        if (foreignIsPlainObject(value) && value.extensionId === 'control-panel-for-youtube' && foreignIsPlainObject(value.settings)) {
            return { tool: 'controlpanel', options: value.settings, extraUnmatched: [] };
        }
        if (looksLikeImprovedTube(value)) return { tool: 'improvedtube', options: value, extraUnmatched: [] };
        return null;
    }

    function foreignValueSays(value) {
        if (value === null || value === undefined) return false;
        if (Array.isArray(value)) return value.length > 0;
        if (foreignIsPlainObject(value)) return Object.keys(value).length > 0;
        return true;
    }

    function foreignValuesEqual(schema, a, b) {
        if (schema && typeof schema.settingsValuesEqual === 'function') return schema.settingsValuesEqual(a, b);
        return JSON.stringify(a) === JSON.stringify(b);
    }

    function foreignValueFits(entry, value) {
        switch (entry.type) {
        case 'boolean': return typeof value === 'boolean';
        case 'number': return typeof value === 'number' && Number.isFinite(value);
        case 'string': return typeof value === 'string' && (!Array.isArray(entry.enum) || entry.enum.includes(value));
        default: return false;
        }
    }

    // Works out what the file changes. `current` is the user's settings with
    // defaults filled in; the result's `settings` holds only Astra Deck keys the
    // schema knows, typed as the schema says, ready for the normal import merge.
    function planForeignImport(detected, { schema, current = {} } = {}) {
        const tool = detected && FOREIGN_TOOLS[detected.tool];
        if (!tool || !foreignIsPlainObject(detected.options)) throw new Error('Unknown foreign settings file');
        const findEntry = (key) => (schema && typeof schema.findSettingEntry === 'function' ? schema.findSettingEntry(key) : null);
        const settings = {};
        const unmatched = [];
        for (const [sourceKey, value] of Object.entries(detected.options)) {
            if (FOREIGN_IMPORT_UNSAFE_KEYS.has(sourceKey) || tool.ignore.has(sourceKey)) continue;
            if (tool.fullState && tool.atRest(value)) continue;
            const rule = Object.prototype.hasOwnProperty.call(tool.rules, sourceKey) ? tool.rules[sourceKey] : null;
            const mapped = rule ? rule(value, detected.options) : null;
            if (mapped === false) continue;
            if (!mapped) {
                if (foreignValueSays(value)) unmatched.push(foreignHumanizeKey(sourceKey));
                continue;
            }
            for (const [key, mappedValue] of Object.entries(mapped)) {
                const entry = findEntry(key);
                if (!entry || entry.internal || !foreignValueFits(entry, mappedValue)) continue;
                settings[key] = mappedValue;
            }
        }
        // A setting the file turns on switches off the ones it can't run beside,
        // the same as flipping it by hand. A partner the file also set is left
        // alone, and so is everything when the setting was already on.
        const changes = (key) => !foreignValuesEqual(schema, current[key], settings[key]);
        if (schema && typeof schema.resolveSettingConflicts === 'function') {
            for (const key of Object.keys(settings).filter(changes)) {
                const { switchedOff } = schema.resolveSettingConflicts({ ...current, ...settings }, key);
                for (const other of switchedOff) {
                    if (Object.prototype.hasOwnProperty.call(settings, other)) continue;
                    settings[other] = schema.settingConflictOffValue(other);
                }
            }
        }
        const changed = Object.keys(settings).filter(changes);
        for (const label of detected.extraUnmatched || []) unmatched.push(label);
        return {
            tool: detected.tool,
            toolName: tool.productName,
            settings,
            changed,
            // What the preview names: a value that only tunes another setting
            // is counted under that setting.
            carried: [...new Set(changed.map((key) => FOREIGN_COMPANION_OF[key] || key))],
            unmatched: [...new Set(unmatched)]
        };
    }

    function formatForeignImportPreview(plan, { t, tCount, label, joinNames, maxNames = 4 } = {}) {
        const say = typeof t === 'function' ? t : (_key, fallback) => fallback;
        const count = typeof tCount === 'function'
            ? tCount
            : (n, _key, one, other) => (Math.abs(Number(n)) === 1 ? one : other);
        const nameOf = typeof label === 'function' ? label : (key) => key;
        const join = typeof joinNames === 'function' ? joinNames : (names) => names.join(', ');
        const list = (names) => {
            const shown = names.slice(0, maxNames);
            const extra = names.length - shown.length;
            if (extra > 0) shown.push(say('foreignImportMoreTpl', '+{count} more').replace('{count}', String(extra)));
            return join(shown);
        };
        const carried = plan.carried.length
            ? count(plan.carried.length, 'foreignImportCarryTpl',
                '{count} setting carries over ({names})', '{count} settings carry over ({names})')
                .replace('{count}', String(plan.carried.length))
                .replace('{names}', () => list(plan.carried.map((key) => nameOf(key))))
            : say('foreignImportNoneCarry', 'none of it changes an Astra Deck setting');
        if (!plan.unmatched.length) {
            return say('foreignImportSummaryShortTpl', '{tool}: {carried}')
                .replace('{tool}', () => plan.toolName)
                .replace('{carried}', () => carried);
        }
        const unmatched = count(plan.unmatched.length, 'foreignImportNoMatchTpl',
            '{count} has no match here: {names}', '{count} have no match here: {names}')
            .replace('{count}', String(plan.unmatched.length))
            .replace('{names}', () => list(plan.unmatched));
        return say('foreignImportSummaryTpl', '{tool}: {carried}. {unmatched}')
            .replace('{tool}', () => plan.toolName)
            .replace('{carried}', () => carried)
            .replace('{unmatched}', () => unmatched);
    }

    const ForeignSettingsImport = Object.freeze({
        FOREIGN_TOOLS,
        detectForeignExport,
        planForeignImport,
        formatForeignImportPreview
    });

    if (typeof globalThis !== 'undefined') globalThis.AstraForeignSettingsImport = ForeignSettingsImport;
    if (typeof module !== 'undefined' && module.exports) module.exports = ForeignSettingsImport;
})();
