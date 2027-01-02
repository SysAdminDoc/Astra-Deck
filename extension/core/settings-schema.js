'use strict';

// extension/core/settings-schema.js
//
// v5.0.0 single source of truth for all Astra Deck settings.
// scripts/check-settings.js enforces schema <-> default-settings parity on
// every `npm run check`; build emit (extension/default-settings.json) is
// downstream of this module.
//
// Safe to load as a Node CommonJS module (build + tests) and as an
// ISOLATED-world classic content-script (ytkit.js consumer).

const CATEGORIES = Object.freeze([
    'shell',
    'nav',
    'shorts',
    'feed',
    'watch-player',
    'playback-audio',
    'quality-codec',
    'content-filter',
    'comments',
    'live-chat',
    'subscriptions',
    'enrichment',
    'downloads',
    'subtitles',
    'research-ai',
    'privacy-profiles',
    'a11y-perf',
    'dev-diagnostics',
]);

const RISKS = Object.freeze(['safe', 'api', 'local-companion', 'experimental', 'store-risk']);
const PROFILES = Object.freeze(['store-safe', 'github-full', 'both']);
const SCOPES = Object.freeze(['global', 'feed', 'watch', 'player', 'comments', 'live-chat', 'subscriptions', 'downloads', 'popup']);
const VEHICLES = Object.freeze(['extension', 'userscript', 'both']);
const TYPES = Object.freeze(['boolean', 'string', 'number', 'array', 'object', 'null']);

// Finite-value controls must declare the same vocabulary used by their
// runtime select/allowlist. This keeps popup edits and imports from persisting
// strings that the feature would silently ignore or coerce later.
const QUALITY_PROFILE_VALUES = Object.freeze([
    'inherit', 'auto', 'highres', 'hd2880', 'hd2160', 'hd1440',
    'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'
]);
const COMMENT_TRANSLATE_LANGUAGES = Object.freeze([
    'auto', 'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar', 'hi'
]);
const DUAL_SUBTITLE_LANGUAGES = Object.freeze([
    'auto', 'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar'
]);

// v4.47.0 NF17: well-known runtime capability names that an entry can
// declare via an optional `requires:` array. Each name corresponds to a
// platform/runtime affordance the feature *cannot* work without — the
// NF10 capability probe detects each at session start and gates the popup
// row from being enabled when missing. Keep
// this list narrow and well-grounded — only add a capability when the
// feature has no graceful in-code fallback. Features that *do* fall
// back (e.g. popOutPlayer's Document PiP → standard PiP cascade) stay
// off the gated list because the toggle works on every browser, just
// at different fidelity.
//
// Adding a capability name here requires (a) updating the well-known
// allowlist below, (b) declaring it on every entry that strictly
// requires it, and (c) wiring the capability-probe module
// (extension/core/capability-probe.js).
const CAPABILITIES = Object.freeze([
    // Chrome 138+ built-in Summarizer (global Summarizer, or the retired
    // origin-trial ai.summarizer shape).
    // Used by localAiSummary and subscriptionAiTags. Firefox + Safari +
    // older Chrome lack this API; the popup chip should render
    // "Unavailable in this browser" when probe returns false.
    'summarizerApi',
    // Chrome 138+ built-in Translator API. Transcript translation has an
    // explicit BYO-key fallback, so this is reported but not a hard toggle
    // requirement.
    'translatorApi',
    // Astra Downloader companion service on 127.0.0.1:9751 (with 5
    // fallback ports). Probe is MediaDLManager.check(). Features that
    // *require* the companion (rather than degrade gracefully) gate on
    // this; legacy paths like `downloadCobaltFallback` stay off the
    // list because they have an explicit Cobalt path when companion is
    // unreachable.
    'mediaDL',
    // Local Ollama HTTP server at 127.0.0.1:11434. Drives the local AI
    // summary path when `aiSummaryProvider === 'ollama'`. The probe
    // pings /api/version. Toggling `aiVideoSummary` itself doesn't
    // require Ollama (BYO key works fine); per-provider gating is a
    // value-level concern, not a toggle-level one, so this capability
    // is reserved for future Ollama-only features.
    'ollama',
    // Document Picture-in-Picture API (Chrome 116+, Firefox 151+).
    // Used by popOutPlayer to open a rich PiP window with custom
    // controls. Falls back to standard video.requestPictureInPicture()
    // where unsupported (Safari, older Firefox).
    'documentPip',
    // Chrome 138+ Language Detector API. Used by antiTranslate to detect
    // whether a video title/description has been auto-translated by YouTube.
    'languageDetector',
    // Chrome 138+ Prompt API (Gemini Nano on-device). Used by
    // localAiTranscriptQa for on-device transcript Q&A.
    'promptApi',
    // RegExp.escape() is used for literal settings search filters. The
    // feature has a local fallback, so this is diagnostic rather than a hard
    // requirement for any setting.
    'regexpEscape',
    // CSS @scope is used opportunistically by feature-owned lifecycle styles.
    // Styles containing document-root selectors retain the unwrapped fallback.
    'cssScope',
    // CSS Custom Highlight paints transcript matches and the active segment
    // without rewriting text nodes; older hosts retain the DOM fallback.
    'cssHighlight',
]);

const SETTINGS_SCHEMA = Object.freeze([

    // ─── nav ───
    Object.freeze({ key: "hideCreateButton", category: "nav", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVoiceSearch", category: "nav", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "logoToSubscriptions", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "widenSearchBar", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "squareSearchBar", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "squareAvatars", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionsGrid", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionViewControls", category: "subscriptions", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "subscriptionViewMode", category: "subscriptions", type: "string", defaultValue: "grid", enum: Object.freeze(["grid","list","compact"]), risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "subscriptionOrderMode", category: "subscriptions", type: "string", defaultValue: "native", enum: Object.freeze(["native","newest-loaded"]), risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "homepageGridAlign", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "styledFilterChips", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideSidebar", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "uiStyle", category: "shell", type: "string", defaultValue: "rounded", enum: Object.freeze(["square","rounded"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "noAmbientMode", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "compactLayout", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "thinScrollbar", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchPageRestyle", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "chatStyleComments", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shorts ───
    Object.freeze({ key: "removeAllShorts", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideShortsOnHome", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideShortsInSubscriptions", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideShortsInSearch", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideShortsBesideVideos", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideShortsOnChannels", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "redirectShorts", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "disablePlayOnHover", category: "shorts", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "fullWidthSubscriptions", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hideSubscriptionOptions", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideSubscriptionsRelevantShelf", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hidePaidContentOverlay", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "redirectToVideosTab", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "channelLengthSort", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.100.0" }),
    Object.freeze({ key: "channelPlayAll", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),

    // ─── feed ───
    Object.freeze({ key: "hidePlayables", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideChannelBanner", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.120.0" }),
    Object.freeze({ key: "hideMembersOnly", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideNewsHome", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hidePlaylistsHome", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hideRelatedVideos", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "expandVideoWidth", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "floatingLogoOnWatch", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hideDescriptionRow", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideoEndContent", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideJumpAheadButton", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "stickyVideo", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "cleanShareUrls", category: "nav", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── feed ───
    Object.freeze({ key: "videosPerRow", category: "feed", type: "number", defaultValue: 0, min: 0, max: 8, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "listFeedLayout", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "viewsOnSeparateLine", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.98.0" }),

    // ─── nav ───
    Object.freeze({ key: "quickLinkMenu", category: "nav", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "quickLinkItems", category: "nav", type: "string", maxLength: 4000, defaultValue: "History | /feed/history\nWatch Later | /playlist?list=WL\nPlaylists | /feed/library\nLiked Videos | /playlist?list=LL\nSubscriptions | /feed/subscriptions\nFor You Page | /", risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "autoMaxResolution", category: "quality-codec", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoMaxSkipUpscaled", category: "quality-codec", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.121.0" }),
    Object.freeze({ key: "youtubeKeysOff", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.123.0" }),
    Object.freeze({ key: "youtubeKeysOffList", category: "watch-player", type: "array", defaultValue: [], knownValues: Object.freeze(["space","k","j","l","seekArrows","volumeArrows","m","f","t","i","c","digits","homeEnd","frames","speed","nextPrevious","slash"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.123.0" }),

    // ─── feed ───
    Object.freeze({ key: "hideMerchShelf", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideAiSummary", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideAskAi", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "hideGeminiButtons", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "hideAiContextPanels", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),

    // ─── watch-player ───
    Object.freeze({ key: "hideDescriptionExtras", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideHashtags", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "hidePinnedComments", category: "comments", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideCommentDislikeButton", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideCommentActionMenu", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "condenseComments", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideCommentTeaser", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoExpandComments", category: "comments", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── live-chat ───
    Object.freeze({ key: "hideLiveChatEngagement", category: "live-chat", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "premiumLiveChat", category: "live-chat", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "defaultToLiveChat", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),
    Object.freeze({ key: "reactionSpammer", category: "live-chat", type: "boolean", defaultValue: false, risk: "store-risk", profile: "github-full", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    // v4.47.0 EI-NEW3: configurable floor for the reactionSpammer
    // interval. The hardcoded 500 ms safety floor is preserved at the
    // call site (raw < 500 -> clamped to 500); admins can tighten the
    // floor to 1000+ ms to stay further from YouTube's automated-
    // behavior heuristics. Cannot be lowered below 500 — that would
    // defeat the safety guarantee documented in v3.23.0 N3.
    Object.freeze({ key: "reactionSpammerMinIntervalMs", category: "live-chat", type: "number", defaultValue: 500, min: 500, max: 60000, risk: "store-risk", profile: "github-full", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "_reactionSpammerAck", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hidePaidPromotionWatch", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideChannelJoinButton", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideFundraiser", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── live-chat ───
    Object.freeze({ key: "hiddenChatElementsManager", category: "live-chat", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    // v4.47.0: `knownValues` is the canonical enumeration the popup's
    // array-type editor renders as a checkbox grid (replacing the raw
    // JSON textarea). Optional — entries without `knownValues` keep
    // the JSON path. The array MUST be a superset of the default value
    // so a fresh install can deselect any element.
    Object.freeze({ key: "hiddenChatElements", category: "live-chat", type: "array", defaultValue: ["header","menu","popout","timestamps","polls","ticker","leaderboard","support","banner","emoji","topFan","superChats","levelUp","bots","modeNotices"], knownValues: Object.freeze(["header","menu","popout","reactions","timestamps","polls","ticker","leaderboard","support","banner","emoji","topFan","superChats","levelUp","bots","modeNotices"]), risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "chatKeywordFilter", category: "live-chat", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "chatHighlightRules", category: "live-chat", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "chatMembersOnly", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "lightLiveChat", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.134.0" }),
    Object.freeze({ key: "chatKeepDeleted", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.135.0" }),
    Object.freeze({ key: "chatAlternateRows", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.135.0" }),
    Object.freeze({ key: "chatSuperChatBar", category: "live-chat", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "live-chat", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.135.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hiddenActionButtonsManager", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hiddenActionButtons", category: "watch-player", type: "array", defaultValue: ["like","share","ask","clip","thanks","save","sponsor","moreActions"], knownValues: Object.freeze(["like","dislike","share","ask","clip","thanks","save","sponsor","moreActions"]), risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hiddenPlayerControlsManager", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hiddenPlayerControls", category: "watch-player", type: "array", defaultValue: ["next","autoplay","subtitles","miniplayer","pip","theater"], knownValues: Object.freeze(["ytLogo","settings","next","autoplay","subtitles","captions","miniplayer","pip","theater","fullscreen"]), risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hiddenWatchElementsManager", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hiddenWatchElements", category: "watch-player", type: "array", defaultValue: ["joinButton","askButton","saveButton","moreActions","askAISection","podcastSection","transcriptSection","channelInfoCards"], knownValues: Object.freeze(["joinButton","askButton","saveButton","moreActions","askAISection","podcastSection","transcriptSection","channelInfoCards"]), risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "showLocalDownloadButton", category: "downloads", type: "boolean", defaultValue: true, risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoContextMenu", category: "downloads", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "hideCollaborations", category: "watch-player", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── content-filter ───
    Object.freeze({ key: "hideVideosFromHome", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosKeywordFilter", category: "content-filter", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosBlurKeywords", category: "content-filter", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.119.0" }),
    Object.freeze({ key: "hideVideosFilterListUrl", category: "content-filter", type: "string", maxLength: 2048, pattern: "^(?:|https://[^\\s<>]{1,2040})$", defaultValue: "", risk: "experimental", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosDurationFilter", category: "content-filter", type: "number", defaultValue: 0, min: 0, max: 60, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosSubsLoadLimit", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosSubsLoadThreshold", category: "content-filter", type: "number", defaultValue: 3, min: 1, max: 20, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    // v4.47.0 NF33: hidden-ratio cutoff for the subs-load pause gate.
    // Previous gate was "100% hidden in N consecutive batches"; the
    // new gate is "hiddenRatio >= cutoff in N consecutive batches".
    // Default 0.8 lets a feed where 20% of cards survive the filter
    // continue to paginate normally instead of locking after one
    // unlucky batch streak. Invalid values fall back to 0.8 at the
    // call site; range is documented as (0, 1]. min is 0.05 (not 0):
    // every consumer treats raw <= 0 as invalid and silently falls back
    // to 0.8, so a schema-legal 0 would never actually behave as 0.
    Object.freeze({ key: "hideVideosSubsLoadHiddenRatio", category: "content-filter", type: "number", defaultValue: 0.8, min: 0.05, max: 1, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "hideVideosRemoveHiddenCards", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosShowFilterReason", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.57.0" }),
    Object.freeze({ key: "elementZapper", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.72.0" }),
    Object.freeze({ key: "hideVideosShowQuickHideButton", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "markWatchedVideos", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.52.0" }),
    Object.freeze({ key: "hideVideosAllowChannelBlock", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosChannelAllowlist", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "hideVideosRememberRestoredVideos", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeHome", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeSubscriptions", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeSearch", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeWatch", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeChannels", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosScopeOther", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosLowViewFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosLowViewThreshold", category: "content-filter", type: "number", defaultValue: 1000, min: 0, max: 10000000, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosSyntheticNarrationFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosMadeWithAiFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.97.0" }),
    Object.freeze({ key: "hideVideosMadeWithAiLookups", category: "content-filter", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.97.0" }),
    Object.freeze({ key: "hideVideosLowSignalFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosLowSignalMinViews", category: "content-filter", type: "number", defaultValue: 1000, min: 0, max: 10000000, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosLowSignalMinAgeDays", category: "content-filter", type: "number", defaultValue: 30, min: 0, max: 3650, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosUploadCadenceFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosUploadCadencePerDay", category: "content-filter", type: "number", defaultValue: 5, min: 1, max: 100, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "hideVideosPassedOver", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideVideosPassedOverVisits", category: "content-filter", type: "number", defaultValue: 5, min: 2, max: 20, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideVideosSubscribedOnHome", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideVideosHideLive", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosHideUpcoming", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hidePlannedLivestreams", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.50.0" }),
    Object.freeze({ key: "hideVideosHideMixes", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosHidePlaylists", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosHideMovies", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosHideAutoDubbed", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideVideosWatchedRatio", category: "content-filter", type: "number", defaultValue: 0, min: 0, max: 100, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── feed ───
    Object.freeze({ key: "hideInfoPanels", category: "feed", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "colorTheme", category: "shell", type: "string", defaultValue: "none", enum: Object.freeze(["none","catppuccin-mocha","styled-dark","dracula","nord","gruvbox","tokyo-night","nyan-cat"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "commentEnhancements", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── privacy-profiles ───
    Object.freeze({ key: "sidebarOrder", category: "privacy-profiles", type: "null", defaultValue: null, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "forceH264", category: "quality-codec", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "titleNormalization", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "watchProgress", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchedTitleSearch", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'extension', immediateApply: true, destroyRequired: true, internal: false, since: "4.128.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "autoDismissStillWatching", category: "playback-audio", type: "boolean", defaultValue: false, risk: "store-risk", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "remainingTimeDisplay", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "remainingTimeCompact", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "remainingTimeHideFullscreen", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "remainingTimeEndsAt", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.125.0" }),
    Object.freeze({ key: "autoExitFullscreen", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "playbackErrorRecovery", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "persistentQueue", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "persistentQueueAutoAdvance", category: "content-filter", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "localPlaylists", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.133.0" }),
    Object.freeze({ key: "shortsSpeedControl", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "shortsAutoAdvance", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "stopShortsLooping", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.113.0" }),
    Object.freeze({ key: "hideShortsShopStickers", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.113.0" }),
    Object.freeze({ key: "hideShortsRemix", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),
    Object.freeze({ key: "fullscreenScroll", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "skipAutoCaptions", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "captionTiming", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "autoSubtitlesWhenMuted", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "subtitlesOnRewind", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "liveSpeedReset", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "liveLatencyCatchup", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "liveLatencyTargetSeconds", category: "playback-audio", type: "number", defaultValue: 8, min: 2, max: 60, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "liveLatencyMaxRate", category: "playback-audio", type: "number", defaultValue: 1.25, min: 1.05, max: 2, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "forceDvr", category: "playback-audio", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "feedPrefilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.69.0" }),
    Object.freeze({ key: "replayChatDensity", category: "watch-player", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "showPlaylistDuration", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "playlistDurationEndsAt", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.125.0" }),
    Object.freeze({ key: "showTimeInTabTitle", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "customProgressBarColor", category: "shell", type: "string", maxLength: 64, pattern: "^(?:|#[0-9A-Fa-f]{3,8}|rgba?\\([^)]{1,64}\\)|hsla?\\([^)]{1,64}\\)|[A-Za-z]{1,24})$", defaultValue: "#ff0000", risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "compactUnfixedHeader", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "reversePlaylist", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "rssFeedLink", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "preciseViewCounts", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoInsights", category: "watch-player", type: "boolean", defaultValue: false, risk: "api", profile: "github-full", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "videoScreenshot", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "perChannelSpeed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── content-filter ───
    Object.freeze({ key: "hideWatchedVideos", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideWatchedMode", category: "content-filter", type: "string", defaultValue: "dim", enum: Object.freeze(["dim","hide"]), risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "antiTranslate", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "pauseOtherTabs", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "abLoop", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "fineSpeedControl", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "showChannelVideoCount", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "hideHomeFeed", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "classicSidebar", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "sidebarChannelsByName", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "redirectHomeToSubs", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "notInterestedButton", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "timestampBookmarks", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoNotes", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoNotesData", category: "watch-player", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "blueLightFilter", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "blueLightIntensity", category: "playback-audio", type: "number", defaultValue: 30, min: 10, max: 80, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── feed ───
    Object.freeze({ key: "disableInfiniteScroll", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "popOutPlayer", category: "watch-player", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "watchTimeTracker", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "alwaysShowProgressBar", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "sortCommentsNewest", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "autoSkipChapters", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoSkipChapterPatterns", category: "playback-audio", type: "string", maxLength: 2000, defaultValue: "intro,outro,recap,sponsor", risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "chapterNavButtons", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "videoLoopButton", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "persistentSpeed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "persistentSpeedValue", category: "playback-audio", type: "number", defaultValue: 1, min: 0.1, max: 16, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "jumpToMostReplayed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.68.0" }),
    Object.freeze({ key: "commentTimestampMarkers", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),
    Object.freeze({ key: "commentDanmaku", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.119.0" }),
    Object.freeze({ key: "commentDanmakuOpacity", category: "playback-audio", type: "number", defaultValue: 80, min: 20, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.119.0" }),
    Object.freeze({ key: "heatmapSmartSpeed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.68.0" }),
    Object.freeze({ key: "heatmapSmartSpeedColdRate", category: "playback-audio", type: "number", defaultValue: 1.5, min: 1, max: 4, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.68.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "codecSelector", category: "quality-codec", type: "string", defaultValue: "auto", enum: Object.freeze(["auto","efficient","h264","vp9","av1"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "ageRestrictionBypass", category: "playback-audio", type: "boolean", defaultValue: false, risk: "store-risk", profile: "github-full", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoLikeSubscribed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "store-risk", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "thumbnailPreviewSize", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "cinemaAmbientGlow", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "transcriptViewer", category: "watch-player", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    // v4.47.0 NF29: language preference for the transcript viewer.
    // 'auto' = derive from navigator.language (default); empty string
    // also treated as auto. Otherwise a 2-letter ISO 639-1 code
    // ('es', 'fr', 'ja', 'pt', etc.). Selection precedence inside
    // ytkit.js#transcriptViewer._loadTranscript:
    //   1. exact languageCode match for the preference
    //   2. exact languageCode match for navigator.language base
    //   3. exact 'en' (the v4.46.0 hardcoded fallback)
    //   4. first available track
    Object.freeze({ key: "transcriptPreferredLanguage", category: "watch-player", type: "string", maxLength: 35, pattern: "^(?:|[A-Za-z0-9-]{1,35})$", defaultValue: "auto", risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "searchFilterDefaults", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "searchFilterSort", category: "playback-audio", type: "string", defaultValue: "upload_date", enum: Object.freeze(["upload_date","view_count","rating"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "forceStandardFps", category: "quality-codec", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "stickyChat", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "restoreClassicWatchLayout", category: "watch-player", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.98.0" }),
    Object.freeze({ key: "watchLayoutFlagOverrides", category: "watch-player", type: "string", maxLength: 4000, pattern: "^[A-Za-z0-9_,\\s-]*$", defaultValue: "", risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.98.0" }),
    Object.freeze({ key: "hideAutoChapters", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.98.0" }),
    Object.freeze({ key: "autoExpandDescription", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "keyMoments", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "scrollToPlayer", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideEndCards", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideInfoCards", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoTheaterMode", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "resumePlayback", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "miniPlayerBar", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "playbackStatsOverlay", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "hideNotificationBadge", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "autoPauseOnSwitch", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "creatorCommentHighlight", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "copyVideoTitle", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "channelAgeDisplay", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "speedIndicatorOverlay", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideAutoplayToggle", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "fullscreenOnDoubleClick", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "rememberVolume", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "rememberVolumeLevel", category: "playback-audio", type: "number", defaultValue: 100, min: 0, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "logarithmicVolume", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "pipButton", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoSubtitles", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoSubtitleLang", category: "playback-audio", type: "string", maxLength: 120, pattern: "^(?:| *[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*(?: *, *[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*)* *)$", defaultValue: "en", risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "focusedMode", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "zenMode", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "playlistSearch", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),

    // ─── shell ───
    Object.freeze({ key: "thumbnailQualityUpgrade", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "watchLaterQuickAdd", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "playlistEnhancer", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "playlistAutoSkipWatched", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),

    // ─── comments ───
    Object.freeze({ key: "commentSearch", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "videoZoom", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "forceDarkEverywhere", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "customCssInjection", category: "shell", type: "boolean", defaultValue: false, risk: "store-risk", profile: "github-full", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "customCssCode", category: "shell", type: "string", maxLength: 20000, defaultValue: "", risk: "store-risk", profile: "github-full", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "shareMenuCleaner", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "autoClosePopups", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoDismissContentWarning", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "videoResolutionBadge", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "likeViewRatio", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "downloadThumbnail", category: "downloads", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "grayscaleThumbnails", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "disableAutoplayNext", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "channelSubCount", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "customSpeedButtons", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "openInNewTab", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "searchWhileWatching", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "preventAutoplay", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "hideNotificationButton", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "noFrostedGlass", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "autoOpenChapters", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "autoOpenTranscript", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "chronologicalNotifications", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "notificationMaxCount", category: "comments", type: "number", defaultValue: 0, min: 0, max: 100, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "notificationHideRead", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),

    // ─── feed ───
    Object.freeze({ key: "hideLatestPosts", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideThumbnailBadges", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.97.0" }),
    Object.freeze({ key: "hideRecommendedNewBadge", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.113.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "disableMiniPlayer", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "adaptiveLiveLayout", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "commentNavigator", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shorts ───
    Object.freeze({ key: "shortsAsRegularVideo", category: "shorts", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "themeAccentColor", category: "shell", type: "string", maxLength: 64, pattern: "^(?:|#[0-9A-Fa-f]{3,8}|rgba?\\([^)]{1,64}\\)|hsla?\\([^)]{1,64}\\)|[A-Za-z]{1,24})$", defaultValue: "", risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "theaterAutoScroll", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "scrollWheelSpeed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "speedStep", category: "playback-audio", type: "number", defaultValue: 0.25, min: 0.05, max: 1, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "audioOnlyPlayback", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.54.0" }),
    Object.freeze({ key: "preloadComments", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "playbackSpeedOSD", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "enableCPU_Tamer", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "enableHandleRevealer", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "autoDownloadOnVisit", category: "downloads", type: "boolean", defaultValue: false, risk: "local-companion", profile: "github-full", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "downloadQuality", category: "downloads", type: "string", defaultValue: "best", enum: Object.freeze(["best","2160","1440","1080","720","480"]), risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "downloadVideoFormat", category: "downloads", type: "string", defaultValue: "mp4", enum: Object.freeze(["mp4","mkv","webm"]), risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "downloadAudioFormat", category: "downloads", type: "string", defaultValue: "mp3", enum: Object.freeze(["mp3","m4a","opus","flac","wav"]), risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── enrichment ───
    Object.freeze({ key: "deArrow", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "daSurfaceWatch", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daSurfaceRelated", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daSurfaceHome", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daSurfaceSearch", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daSurfaceSubscriptions", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daSurfacePlaylist", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.86.0" }),
    Object.freeze({ key: "daReplaceTitles", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "daReplaceThumbs", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "daThumbFallback", category: "enrichment", type: "string", defaultValue: "random", enum: Object.freeze(["random","start","middle","end","original"]), risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.99.0" }),
    Object.freeze({ key: "daHideWhileFetching", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daThumbSaturation", category: "enrichment", type: "number", defaultValue: 100, min: 0, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCleanEmojis", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daTitleFormat", category: "enrichment", type: "string", defaultValue: "sentence", enum: Object.freeze(["sentence","title_case","original"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "deArrowCasualMode", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "daCasualFunny", category: "enrichment", type: "number", defaultValue: 1, min: 0, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualCreative", category: "enrichment", type: "number", defaultValue: 1, min: 0, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualClever", category: "enrichment", type: "number", defaultValue: 1, min: 0, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualDescriptive", category: "enrichment", type: "number", defaultValue: 1, min: 0, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualOther", category: "enrichment", type: "number", defaultValue: 1, min: 0, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualFormat", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daCasualOriginalThumb", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.101.0" }),
    Object.freeze({ key: "daFallbackFormat", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "daShowOriginalHover", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "daShowOriginalTitle", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.57.0" }),
    Object.freeze({ key: "daCacheTTL", category: "enrichment", type: "string", defaultValue: "4", enum: Object.freeze(["0","1","4","12","24","72"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sponsorBlock", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sponsorBlockBaseUrl", category: "enrichment", type: "string", defaultValue: "https://sponsor.ajay.app", enum: Object.freeze(["https://sponsor.ajay.app", "https://api.sponsor.ajay.app"]), risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.57.0", labelKey: "SponsorBlock API host", descriptionKey: "Primary HTTPS host used by SponsorBlock and DeArrow." }),
    Object.freeze({ key: "sponsorBlockMirrorUrl", category: "enrichment", type: "string", defaultValue: "https://api.sponsor.ajay.app", enum: Object.freeze(["", "https://sponsor.ajay.app", "https://api.sponsor.ajay.app"]), risk: "api", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.57.0", labelKey: "SponsorBlock fallback host", descriptionKey: "Approved HTTPS mirror tried once when the primary API host fails." }),
    Object.freeze({ key: "sbCat_sponsor", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_intro", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_outro", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_selfpromo", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_interaction", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_music_offtopic", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_preview", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_filler", category: "enrichment", type: "boolean", defaultValue: true, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbCat_poi_highlight", category: "enrichment", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sbReplayRewound", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "sbLandEarly", category: "enrichment", type: "number", defaultValue: 0, min: 0, max: 3, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "sbOwnRanges", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.127.0" }),
    Object.freeze({ key: "sbPerChannelProfiles", category: "enrichment", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "sbPerChannelProfilesData", category: "enrichment", type: "object", defaultValue: {}, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: false, since: "4.47.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "showStatisticsDashboard", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── privacy-profiles ───
    Object.freeze({ key: "settingsProfiles", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "actionToasts", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.95.0" }),

    // ─── dev-diagnostics ───
    Object.freeze({ key: "debugMode", category: "dev-diagnostics", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "nyanCatProgressBar", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "fitPlayerToWindow", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── a11y-perf ───
    Object.freeze({ key: "disableSpaNavigation", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "videoRotation", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoRotationAngle", category: "playback-audio", type: "number", defaultValue: 0, enum: [0, 90, 180, 270], risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "videoFlip", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "videoFlipMode", category: "playback-audio", type: "string", defaultValue: "none", enum: ["none", "horizontal", "vertical", "both"], risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "monoToStereo", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "volumeBoost", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "volumeBoostLevel", category: "playback-audio", type: "number", defaultValue: 2, min: 1, max: 10, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "audioNormalization", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),
    Object.freeze({ key: "audioAutoGain", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioHighPass", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioVocalRemover", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),
    Object.freeze({ key: "speedThroughSilence", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),
    Object.freeze({ key: "audioParametricEq", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioEqLowGainDb", category: "playback-audio", type: "number", defaultValue: 0, min: -12, max: 12, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioEqMidGainDb", category: "playback-audio", type: "number", defaultValue: 0, min: -12, max: 12, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioEqHighGainDb", category: "playback-audio", type: "number", defaultValue: 0, min: -12, max: 12, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "audioPan", category: "playback-audio", type: "number", defaultValue: 0, min: -1, max: 1, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "audioSyncOffsetMs", category: "playback-audio", type: "number", defaultValue: 0, min: -500, max: 500, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "frameByFrameButtons", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── research-ai ───
    Object.freeze({ key: "digitalWellbeing", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "dwBreakIntervalMin", category: "research-ai", type: "number", defaultValue: 30, min: 0, max: 1440, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "dwDailyCapMin", category: "research-ai", type: "number", defaultValue: 0, min: 0, max: 1440, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "dwDailyCapMode", category: "research-ai", type: "string", defaultValue: "snooze", enum: ["hard", "snooze"], risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.119.0" }),
    Object.freeze({ key: "dwWeeklyCapMin", category: "research-ai", type: "number", defaultValue: 0, min: 0, max: 10080, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "dwCapLockHours", category: "research-ai", type: "number", defaultValue: 0, min: 0, max: 168, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "dwDimPage", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "dwBlackScreenFirst", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "dwWatchTimeToday", category: "research-ai", type: "object", defaultValue: {"date":"","seconds":0}, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "dwWatchTimeWeek", category: "research-ai", type: "object", defaultValue: {"week":"","seconds":0}, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "_dwCapLock", category: "research-ai", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "4.124.0" }),
    Object.freeze({ key: "shortsDailyLimitMin", category: "research-ai", type: "number", defaultValue: 0, min: 0, max: 1440, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "shortsDailyLimitMode", category: "research-ai", type: "string", defaultValue: "hard", enum: ["hard", "snooze"], risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "shortsWatchTimeToday", category: "research-ai", type: "object", defaultValue: {"date":"","seconds":0,"snoozeUntil":0}, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),

    // ─── privacy-profiles ───
    Object.freeze({ key: "featureSchedules", category: "privacy-profiles", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.69.0" }),
    Object.freeze({ key: "_scheduleRestore", category: "privacy-profiles", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "4.69.0" }),
    Object.freeze({ key: "_profiles", category: "privacy-profiles", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "0.1.0" }),
    Object.freeze({ key: "_activeProfile", category: "privacy-profiles", type: "string", maxLength: 64, pattern: "^[^\\u0000-\\u001f\\u007f<>\\\\]{1,64}$", defaultValue: "default", risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "0.1.0" }),
    Object.freeze({ key: "profileSwitchButton", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "_profileSwitchPair", category: "privacy-profiles", type: "array", defaultValue: [], risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "4.115.0" }),
    Object.freeze({ key: "privacyDataFlowPanel", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "syncSettings", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'extension', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),
    Object.freeze({ key: "safeStoreProfile", category: "privacy-profiles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "githubFullProfile", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "syncSafePrefs", category: "privacy-profiles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "syncSafePrefsAllowlist", category: "privacy-profiles", type: "array", defaultValue: ["hideCreateButton","hideVoiceSearch","logoToSubscriptions","widenSearchBar","squareSearchBar","squareAvatars","subscriptionsGrid","homepageGridAlign","styledFilterChips","hideSidebar","uiStyle","compactLayout","thinScrollbar","watchPageRestyle","removeAllShorts","redirectShorts","disablePlayOnHover","fullWidthSubscriptions","hideRelatedVideos","expandVideoWidth","hideDescriptionRow","hideVideoEndContent","hideJumpAheadButton","videosPerRow","listFeedLayout","liveLatencyCatchup","liveLatencyTargetSeconds","liveLatencyMaxRate","autoMaxResolution","autoMaxSkipUpscaled","colorTheme","themeAccentColor","hideVideosFromHome","hideVideosKeywordFilter","hideVideosDurationFilter","hideVideosSubsLoadLimit","hideVideosSubsLoadThreshold","hideVideosRemoveHiddenCards","hideVideosShowFilterReason","hideVideosShowQuickHideButton","markWatchedVideos","hideVideosAllowChannelBlock","hideVideosChannelAllowlist","hideVideosRememberRestoredVideos","hideVideosScopeHome","hideVideosScopeSubscriptions","hideVideosScopeSearch","hideVideosScopeWatch","hideVideosScopeChannels","hideVideosScopeOther","hideVideosLowViewFilter","hideVideosLowViewThreshold","hideVideosSyntheticNarrationFilter","hideVideosLowSignalFilter","hideVideosLowSignalMinViews","hideVideosLowSignalMinAgeDays","hideVideosUploadCadenceFilter","hideVideosUploadCadencePerDay","hideVideosHideLive","hideVideosHideUpcoming","hidePlannedLivestreams","hideVideosHideMixes","hideVideosHidePlaylists","hideVideosHideMovies","hideVideosHideAutoDubbed","hideVideosWatchedRatio","sponsoredContentFilter","hiddenActionButtonsManager","hiddenActionButtons","hiddenPlayerControlsManager","hiddenPlayerControls","hiddenWatchElementsManager","hiddenWatchElements","sponsorBlock","sponsorBlockBaseUrl","sponsorBlockMirrorUrl","sbCat_sponsor","sbCat_intro","sbCat_outro","sbCat_selfpromo","sbCat_interaction","sbCat_music_offtopic","sbCat_preview","sbCat_filler","sbCat_poi_highlight","sbPerChannelProfiles"], risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── content-filter ───
    Object.freeze({ key: "advancedLocalPredicate", category: "content-filter", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "advancedLocalPredicateCode", category: "content-filter", type: "string", maxLength: 2000, defaultValue: "", risk: "experimental", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── comments ───
    Object.freeze({ key: "commentDraft", category: "comments", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "aiCommentSummary", category: "comments", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.129.0" }),
    Object.freeze({ key: "commentTranslate", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.54.0" }),
    Object.freeze({ key: "commentTranslateTarget", category: "comments", type: "string", defaultValue: "auto", enum: COMMENT_TRANSLATE_LANGUAGES, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.54.0" }),
    Object.freeze({ key: "commentFilterManager", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "commentFilterRules", category: "comments", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "commentLanguageAllowlist", category: "comments", type: "string", maxLength: 200, pattern: "^[A-Za-z0-9,\\s-]*$", defaultValue: "", risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "commentDuplicateCollapse", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "commentAuthorBlock", category: "comments", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.91.0" }),
    Object.freeze({ key: "commentBlockedAuthors", category: "comments", type: "string", maxLength: 20000, defaultValue: "", risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.91.0" }),
    Object.freeze({ key: "sponsoredContentFilter", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.59.1" }),

    // ─── content-filter ───
    Object.freeze({ key: "bulkCardActions", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "feedTriageProfile", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "downloadScreenshotFormat", category: "playback-audio", type: "string", defaultValue: "png", enum: Object.freeze(["png","jpeg","webp"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "downloadSubtitlesWithScreenshot", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "volumeWheelMode", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "wheelSeek", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "wheelSeekStepSec", category: "playback-audio", type: "number", defaultValue: 5, min: 0.1, max: 300, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "disableLoudnessNormalization", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "perChannelIntroOutro", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "perChannelIntroOutroData", category: "playback-audio", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "initialPlayerStateForeground", category: "quality-codec", type: "string", defaultValue: "inherit", enum: Object.freeze(["inherit","play","pause"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "initialPlayerStateBackground", category: "quality-codec", type: "string", defaultValue: "inherit", enum: Object.freeze(["inherit","play","pause"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "downloadHistoryPanel", category: "downloads", type: "boolean", defaultValue: false, risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0", requires: Object.freeze(["mediaDL"]) }),
    Object.freeze({ key: "downloadHealthPanel", category: "downloads", type: "boolean", defaultValue: false, risk: "local-companion", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0", requires: Object.freeze(["mediaDL"]) }),
    Object.freeze({ key: "downloadStreamLinksPanel", category: "downloads", type: "boolean", defaultValue: false, risk: "local-companion", profile: "github-full", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "downloadCobaltFallback", category: "downloads", type: "boolean", defaultValue: false, risk: "api", profile: "github-full", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0", labelKey: "Self-hosted Cobalt fallback", descriptionKey: "When Astra Downloader is unreachable, use a self-hosted Cobalt instance after granting access to that one HTTPS origin." }),
    Object.freeze({ key: "downloadCobaltInstance", category: "downloads", type: "string", maxLength: 2048, pattern: "^(?:|https://[^\\s<>]{1,2040})$", defaultValue: "", risk: "api", profile: "github-full", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0", labelKey: "Self-hosted Cobalt origin", descriptionKey: "Required. Enter the root HTTPS origin of a Cobalt instance you operate or are authorized to use; public api.cobalt.tools is not permitted." }),

    // ─── enrichment ───
    Object.freeze({ key: "returnDislike", category: "enrichment", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "returnDislikeOnCards", category: "enrichment", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "returnDislikeCacheHours", category: "enrichment", type: "number", defaultValue: 24, min: 1, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "returnDislikeShowRatio", category: "enrichment", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "deArrowChannelOverrides", category: "enrichment", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "deArrowChannelOverridesPanel", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── quality-codec ───
    Object.freeze({ key: "qualityProfileMatrix", category: "quality-codec", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "qualityDefaultNormal", category: "quality-codec", type: "string", defaultValue: "inherit", enum: QUALITY_PROFILE_VALUES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "qualityDefaultTheater", category: "quality-codec", type: "string", defaultValue: "inherit", enum: QUALITY_PROFILE_VALUES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "qualityDefaultFullscreen", category: "quality-codec", type: "string", defaultValue: "inherit", enum: QUALITY_PROFILE_VALUES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "qualityDefaultBackground", category: "quality-codec", type: "string", defaultValue: "inherit", enum: QUALITY_PROFILE_VALUES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "qualityDefaultEmbed", category: "quality-codec", type: "string", defaultValue: "inherit", enum: QUALITY_PROFILE_VALUES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "antiTranslateAudioTrack", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "antiTranslateTranscript", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "antiTranslateThumbnails", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.69.0" }),
    Object.freeze({ key: "antiTranslateChapters", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.70.0" }),
    Object.freeze({ key: "antiTranslateChannelExceptions", category: "playback-audio", type: "string", maxLength: 16000, defaultValue: "", risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.103.0" }),
    Object.freeze({ key: "keepFirstSeenTitles", category: "content-filter", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.125.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "monetizationIndicator", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── subscriptions ───
    Object.freeze({ key: "subscriptionGroups", category: "subscriptions", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionGroupData", category: "subscriptions", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionSortMode", category: "subscriptions", type: "string", defaultValue: "default", enum: Object.freeze(["default","date-desc","duration-asc","unwatched","new-since-last-visit","popular"]), risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionShowNewSinceLastVisit", category: "subscriptions", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionLastVisitData", category: "subscriptions", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionUnsubscribeStagingData", category: "subscriptions", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionAiTags", category: "subscriptions", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0", requires: Object.freeze(["summarizerApi"]) }),
    Object.freeze({ key: "subscriptionDigestSummaries", category: "subscriptions", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.126.0" }),
    Object.freeze({ key: "subscriptionDigestSummaryCap", category: "subscriptions", type: "number", defaultValue: 5, min: 1, max: 20, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.126.0" }),
    Object.freeze({ key: "subscriptionAiTagData", category: "subscriptions", type: "object", defaultValue: {}, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subscriptionFilterLive", category: "subscriptions", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "subscriptionFilterStreamed", category: "subscriptions", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "subscriptions", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.47.0" }),

    // ─── research-ai ───
    // The local lane is preferred but the feature explicitly hands off to
    // the configured BYO-key summary lane when the browser model is absent.
    Object.freeze({ key: "localAiSummary", category: "research-ai", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "localAiTranscriptQa", category: "research-ai", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "describePausedFrame", category: "research-ai", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.130.0", requires: Object.freeze(["promptApi"]) }),
    Object.freeze({ key: "transcriptQaLane", category: "research-ai", type: "string", defaultValue: "on-device", enum: Object.freeze(["on-device", "configured-provider"]), risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.84.3", labelKey: "Transcript Q&A provider", descriptionKey: "Choose on-device processing or the configured OpenAI, Anthropic, Gemini, or Ollama provider." }),
    Object.freeze({ key: "researchSpacedReview", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "researchTranscriptIndex", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "researchTranscriptSearchPanel", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── a11y-perf ───
    Object.freeze({ key: "reducedMotion", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "forcedColorsSupport", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "globalAriaLiveRegion", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "lowPowerProfile", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "presetPrivacy", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "presetResearcher", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "presetPowerUser", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "presetFocus", category: "a11y-perf", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "presetAstraLook", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.106.0" }),
    Object.freeze({ key: "presetClassicLook", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.106.0" }),

    // ─── shell ───
    Object.freeze({ key: "oledTheme", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "denseMode", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "rectangularizeYouTube", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "classicLayoutProfile", category: "shell", type: "string", defaultValue: "modern", enum: Object.freeze(["modern","classic-2020","classic-2016"]), risk: "experimental", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "newPlayerUiRestore", category: "shell", type: "boolean", defaultValue: false, risk: "experimental", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "classicPlayerChrome", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
    Object.freeze({ key: "tokenThemeBridge", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "openInAlternativeFrontend", category: "nav", type: "boolean", defaultValue: false, risk: "store-risk", profile: "github-full", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "alternativeFrontendInstance", category: "nav", type: "string", maxLength: 2048, pattern: "^(?:|https://[^\\s<>]{1,2040})$", defaultValue: "https://yewtu.be", risk: "store-risk", profile: "github-full", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "vlcMpvHandoff", category: "downloads", type: "boolean", defaultValue: false, risk: "local-companion", profile: "github-full", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "astraContextMenu", category: "downloads", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── downloads ───
    Object.freeze({ key: "subtitleDownload", category: "downloads", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "downloads", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "localSubtitleFile", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.116.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "videoVisualFilters", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "photosensitiveFlashProtection", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.57.0" }),
    Object.freeze({ key: "photosensitiveFlashThreshold", category: "playback-audio", type: "number", defaultValue: 0.2, min: 0.05, max: 0.8, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.57.0" }),
    Object.freeze({ key: "photosensitiveDimPercent", category: "playback-audio", type: "number", defaultValue: 35, min: 10, max: 80, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.57.0" }),
    Object.freeze({ key: "vvfBrightness", category: "playback-audio", type: "number", defaultValue: 100, min: 0, max: 200, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "vvfContrast", category: "playback-audio", type: "number", defaultValue: 100, min: 0, max: 200, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "vvfSaturation", category: "playback-audio", type: "number", defaultValue: 100, min: 0, max: 200, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "vvfHue", category: "playback-audio", type: "number", defaultValue: 0, min: -180, max: 180, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "vvfGrayscale", category: "playback-audio", type: "number", defaultValue: 0, min: 0, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "vvfSepia", category: "playback-audio", type: "number", defaultValue: 0, min: 0, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── enrichment ───
    Object.freeze({ key: "dearrowPeekButton", category: "enrichment", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── watch-player ───
    Object.freeze({ key: "videoAgeColors", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchPageTabs", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchPageTabsPlacement", category: "watch-player", type: "string", defaultValue: "below", enum: Object.freeze(["below","sidebar"]), risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.136.0" }),

    // ─── research-ai ───
    Object.freeze({ key: "redditComments", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── dev-diagnostics ───
    Object.freeze({ key: "diagnosticLog", category: "dev-diagnostics", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    // Honour the project's known-breakage notices. Default on: a feature the
    // maintainer has confirmed broken against a YouTube change is doing
    // nothing useful, and leaving it running is how an extension gets blamed
    // for the site. Turning this off keeps every feature running exactly as
    // configured and stops the feed being fetched at all.
    Object.freeze({ key: "featureDisableFeed", category: "dev-diagnostics", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.84.0" }),
    // A ZIP or unpacked install has no update_url, so the popup says when the
    // known-breakage feed above names a newer GitHub release. It reads the
    // feed copy already cached, so it adds no request, and store copies,
    // which update themselves, never show it.
    Object.freeze({ key: "releaseUpdateNotice", category: "dev-diagnostics", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'extension', immediateApply: true, destroyRequired: false, internal: false, since: "4.118.0" }),
    Object.freeze({ key: "openThumbnailButton", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.89.0" }),
    Object.freeze({ key: "channelLandingTab", category: "nav", type: "string", defaultValue: "videos", enum: Object.freeze(["videos","shorts","streams","podcasts","playlists","posts"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.89.0" }),
    Object.freeze({ key: "selectorAutoRefresh", category: "dev-diagnostics", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.89.0" }),
    Object.freeze({ key: "_errors", category: "dev-diagnostics", type: "array", defaultValue: [], risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: false, destroyRequired: false, internal: true, since: "0.1.0" }),

    // ─── privacy-profiles ───
    Object.freeze({ key: "storageQuotaLRU", category: "privacy-profiles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── a11y-perf ───
    Object.freeze({ key: "apiRetryBackoff", category: "a11y-perf", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── research-ai ───
    Object.freeze({ key: "watchHistoryAnalytics", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── subtitles ───
    Object.freeze({ key: "dualLanguageSubtitles", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "dualSubtitleLanguage", category: "subtitles", type: "string", defaultValue: "auto", enum: DUAL_SUBTITLE_LANGUAGES, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.51.1" }),
    Object.freeze({ key: "dualSubtitleSelectable", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.123.0" }),
    Object.freeze({ key: "captionStudyMode", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.123.0" }),
    Object.freeze({ key: "captionStudyCards", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.123.0" }),
    Object.freeze({ key: "captionStudyCardFrames", category: "subtitles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.123.0" }),
    Object.freeze({ key: "captionWordLookup", category: "subtitles", type: "boolean", defaultValue: false, risk: "api", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.131.0" }),
    Object.freeze({ key: "captionSoundCues", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "captionSoundCueBrackets", category: "subtitles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "captionSoundCueMusic", category: "subtitles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.124.0" }),
    Object.freeze({ key: "subtitleStyling", category: "subtitles", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleFontSize", category: "subtitles", type: "number", defaultValue: 100, min: 50, max: 300, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleFontFamily", category: "subtitles", type: "string", defaultValue: "default", enum: Object.freeze(["default","sans","serif","mono","YouTube Sans"]), risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleColor", category: "subtitles", type: "string", maxLength: 64, pattern: "^(?:|#[0-9A-Fa-f]{3,8}|rgba?\\([^)]{1,64}\\)|hsla?\\([^)]{1,64}\\)|[A-Za-z]{1,24})$", defaultValue: "#ffffff", risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleBgOpacity", category: "subtitles", type: "number", defaultValue: 75, min: 0, max: 100, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleBgColor", category: "subtitles", type: "string", maxLength: 64, pattern: "^(?:|#[0-9A-Fa-f]{3,8}|rgba?\\([^)]{1,64}\\)|hsla?\\([^)]{1,64}\\)|[A-Za-z]{1,24})$", defaultValue: "#000000", risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleBottomOffset", category: "subtitles", type: "number", defaultValue: 10, min: 0, max: 90, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleTextShadow", category: "subtitles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "subStyleKeepCreatorStyles", category: "subtitles", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.123.0" }),

    // ─── research-ai ───
    Object.freeze({ key: "filmotTitleRestore", category: "enrichment", type: "boolean", defaultValue: false, risk: "api", profile: "github-full", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.107.0" }),
    Object.freeze({ key: "aiVideoSummary", category: "research-ai", type: "boolean", defaultValue: false, risk: "api", profile: "github-full", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    // aiSummaryArtifactsData retired in v4.49.7 — summary artifacts live in
    // the top-level ytkit-ai-summaries storage key, not the settings bag.
    Object.freeze({ key: "aiSummaryEndpoint", category: "research-ai", type: "string", maxLength: 2048, pattern: "^(?:|https?://[^\\s<>]{1,2040})$", defaultValue: "https://api.openai.com/v1/chat/completions", risk: "api", profile: "github-full", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0", labelKey: "AI summary endpoint URL", descriptionKey: "Chat-completions endpoint for OpenAI, Anthropic, Gemini, or a local Ollama." }),
    Object.freeze({ key: "aiSummaryModel", category: "research-ai", type: "string", maxLength: 120, pattern: "^[A-Za-z0-9._:/-]{0,120}$", defaultValue: "", risk: "api", profile: "github-full", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0", labelKey: "AI summary model", descriptionKey: "Leave empty to use your provider's current model. With Ollama, empty means the first model you've installed." }),
    Object.freeze({ key: "aiSummaryProvider", category: "research-ai", type: "string", defaultValue: "openai", enum: Object.freeze(["openai","anthropic","gemini","ollama"]), risk: "api", profile: "github-full", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0", labelKey: "AI summary provider", descriptionKey: "Provider id: openai, anthropic, gemini, or ollama (local)." }),
    Object.freeze({ key: "aiSummaryLength", category: "research-ai", type: "string", defaultValue: "medium", enum: Object.freeze(["short","medium","long"]), risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.127.0", labelKey: "AI summary length", descriptionKey: "How long AI Video Summary and Local AI Summary write." }),
    Object.freeze({ key: "aiSummaryFormat", category: "research-ai", type: "string", defaultValue: "bullets", enum: Object.freeze(["bullets","paragraph","qa"]), risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.127.0", labelKey: "AI summary format", descriptionKey: "Bullets, one paragraph, or questions with answers. Citations stay in each." }),
    Object.freeze({ key: "aiSummaryFocus", category: "research-ai", type: "string", defaultValue: "key-points", enum: Object.freeze(["key-points","actionable","questions"]), risk: "api", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.127.0", labelKey: "AI summary focus", descriptionKey: "Key points, what the viewer can do, or the questions the video raises." }),

    // ─── watch-player ───
    Object.freeze({ key: "copyChapterMarkdown", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "chapterJumpButtons", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── shell ───
    Object.freeze({ key: "hideAirplayButton", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "hideQueueOnThumbnails", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "fullTitles", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "titleCaseTransform", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "titleCaseMode", category: "shell", type: "string", defaultValue: "none", enum: Object.freeze(["none","uppercase","lowercase","capitalize"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "customSelectionColor", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "selectionColor", category: "shell", type: "string", maxLength: 64, pattern: "^(?:|#[0-9A-Fa-f]{3,8}|rgba?\\([^)]{1,64}\\)|hsla?\\([^)]{1,64}\\)|[A-Za-z]{1,24})$", defaultValue: "#2dd36f", risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── nav ───
    Object.freeze({ key: "bypassPlaylistMode", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "musicVideoSpeedLock", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "pitchFollowsSpeed", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "playlistQuickRemove", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchLaterCleanup", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "watchLaterWorkbench", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.48.0" }),

    // ─── research-ai ───
    Object.freeze({ key: "transcriptAiHandoff", category: "research-ai", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "transcriptAiTarget", category: "research-ai", type: "string", defaultValue: "notebooklm", enum: Object.freeze(["notebooklm","chatgpt","claude","gemini","perplexity"]), risk: "safe", profile: "both", scope: "watch", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),

    // ─── playback-audio ───
    Object.freeze({ key: "audioTrackLanguage", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "preferredAudioLang", category: "playback-audio", type: "string", maxLength: 120, pattern: "^(?:| *[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*(?: *, *[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*)* *)$", defaultValue: "en", risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "preferDescriptiveAudio", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.50.8" }),
    Object.freeze({ key: "notifyAutoDubbedAudio", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "sleepTimer", category: "playback-audio", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "0.1.0" }),
    Object.freeze({ key: "restoreNativeYouTubeUi", category: "shell", type: "boolean", defaultValue: true, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.46.0" }),
    Object.freeze({ key: "cleanUiPreset", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.46.3" }),

    // ─── v4.49.0 Wave 11 — external-userscript feature ingestion ───
    Object.freeze({ key: "hiddenGuideElementsManager", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hiddenGuideElements", category: "nav", type: "array", defaultValue: [], knownValues: Object.freeze(["home","subscriptions","history","playlists","yourVideos","watchLater","likedVideos","trending","music","movies","live","gaming","news","sports","learning","charts","podcasts","playables","memberships","youtubeTv","youtubeMusic","youtubeKids","youtubeLabs","premium","studio","settings","reportHistory","help","footer"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: false, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hideOwnAvatar", category: "nav", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hideSearchSidebar", category: "shell", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "searchHideUnrelatedShelves", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "searchHideRelatedSearches", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "searchHideWatchedRecommended", category: "feed", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "feed", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "removeScrubber", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "softBottomGradient", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hideSeekChip", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "keepControlsWhileSeeking", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideChannelWatermark", category: "watch-player", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "player", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "hideCommentComposer", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hideCommentReplyButton", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
    Object.freeze({ key: "hideCommentAttachments", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.118.0" }),
    Object.freeze({ key: "uiFontFamily", category: "shell", type: "string", defaultValue: "default", enum: Object.freeze(["default","system","serif","mono","readable"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.54.0" }),
    Object.freeze({ key: "titleFontFamily", category: "shell", type: "string", defaultValue: "default", enum: Object.freeze(["default","roboto","system","readable"]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.115.0" }),
    Object.freeze({ key: "uiFontSize", category: "shell", type: "number", defaultValue: 0, enum: Object.freeze([0,8,9,10,11,12,13,14,15,16,17,18,19,20]), risk: "safe", profile: "both", scope: "global", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.49.0" }),
]);

// Build a {key: defaultValue} map for chrome.storage.local seeding +
// for the build-time emit of extension/default-settings.json.
function buildDefaultsFromSchema(schema) {
    const src = schema || SETTINGS_SCHEMA;
    const out = {};
    for (const entry of src) out[entry.key] = entry.defaultValue;
    return out;
}

// Group keys by category in declared order. The popup renders
// category sections from this map.
function getKeysByCategory(schema) {
    const src = schema || SETTINGS_SCHEMA;
    const out = {};
    for (const c of CATEGORIES) out[c] = [];
    for (const entry of src) {
        if (!out[entry.category]) out[entry.category] = [];
        out[entry.category].push(entry.key);
    }
    return out;
}

// O(n) lookup. Cache the result if used on a hot path.
function findSettingEntry(key, schema) {
    const src = schema || SETTINGS_SCHEMA;
    for (const entry of src) if (entry.key === key) return entry;
    return null;
}

// Compare schema values without assuming that every setting is scalar. The
// persisted settings bag is sparse, so callers should resolve an absent key
// to its schema default before using this helper for an effective-value check.
function settingsValuesEqual(left, right, comparedPairs) {
    if (left === right) return true;
    if (Number.isNaN(left) && Number.isNaN(right)) return true;
    if (typeof left !== typeof right) return false;
    if (!left || !right || typeof left !== "object") return false;

    const leftIsArray = Array.isArray(left);
    if (leftIsArray !== Array.isArray(right)) return false;
    if (!leftIsArray) {
        const leftPrototype = Object.getPrototypeOf(left);
        const rightPrototype = Object.getPrototypeOf(right);
        const leftIsPlain = leftPrototype === Object.prototype || leftPrototype === null;
        const rightIsPlain = rightPrototype === Object.prototype || rightPrototype === null;
        if (!leftIsPlain || !rightIsPlain) return false;
    }

    const pairs = comparedPairs || new WeakMap();
    let rights = pairs.get(left);
    if (rights?.has(right)) return true;
    if (!rights) {
        rights = new WeakSet();
        pairs.set(left, rights);
    }
    rights.add(right);

    if (leftIsArray) {
        return left.length === right.length
            && left.every((value, index) => settingsValuesEqual(value, right[index], pairs));
    }
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return leftKeys.length === rightKeys.length
        && leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key)
            && settingsValuesEqual(left[key], right[key], pairs));
}

// Return the user-visible settings whose persisted value differs from the
// schema default. Untouched sparse keys are deliberately omitted: an absent
// key has the same effective value as its default and is not a user change.
function getChangedSettings(settings, schema) {
    const src = schema || SETTINGS_SCHEMA;
    const bag = settings && typeof settings === "object" ? settings : {};
    return src
        .filter((entry) => !entry.internal
            && Object.prototype.hasOwnProperty.call(bag, entry.key)
            && bag[entry.key] !== undefined
            && !settingsValuesEqual(bag[entry.key], entry.defaultValue))
        .map((entry) => ({
            key: entry.key,
            category: entry.category,
            type: entry.type,
            currentValue: bag[entry.key],
            defaultValue: entry.defaultValue
        }));
}

// The settings that arrived after `seen` and are in the `running` version, so a
// checkout holding settings for the next version doesn't announce them early.
function getSettingsAddedAfter(seen, running, schema) {
    const parse = (value) => (/^\d+\.\d+\.\d+/.exec(String(value || ""))?.[0] || "").split(".").map(Number);
    const from = parse(seen);
    const to = parse(running);
    if (from.length !== 3 || to.length !== 3) return [];
    const isNewer = (left, right) => {
        const at = left.findIndex((part, index) => part !== right[index]);
        return at !== -1 && left[at] > right[at];
    };
    return (schema || SETTINGS_SCHEMA)
        .filter((entry) => !entry.internal && isNewer(parse(entry.since), from) && !isNewer(parse(entry.since), to))
        .map((entry) => entry.key);
}

// Internal storage-only keys (prefix `_`). Excluded from the popup
// toggle surface and from data-flow advertising; still imported/exported.
function isInternalSettingKey(key) {
    return typeof key === "string" && key.startsWith("_");
}

// Store-safe vs github-full filters drive the dual-profile build.
function getStoreSafeKeys(schema) {
    const src = schema || SETTINGS_SCHEMA;
    return src.filter((e) => e.profile !== "github-full").map((e) => e.key);
}
function getGithubFullKeys(schema) {
    const src = schema || SETTINGS_SCHEMA;
    return src.filter((e) => e.profile === "github-full").map((e) => e.key);
}

// v4.28.0: deterministic humanisation helper for settings storage keys.
// Used by popup surfaces (and any future in-page UI) as the fallback
// label when an entry's `labelKey` i18n string isn't set. Rules:
//   1. Drop leading underscores.
//   2. Split on camel-case boundaries (xByY -> x By y).
//   3. Insert spaces around digit runs (vvf1 -> vvf 1).
//   4. Short-form acronyms get all-caps (api -> API, css -> CSS).
//   5. Lowercase + capitalise the first character of the joined string.
// ── Identity across renames ──────────────────────────────────────────────
//
// A rename orphans stored user state. The browser still holds the value under
// the old key, the loader reads the new one, finds nothing, and the setting
// silently reverts to its default — no error, no diagnostic, and the user's
// only clue is that a toggle they set months ago is back to how it shipped.
// This table is the one place that keeps an old name resolvable. Left side is
// the historical key, right side is the key it is now.
//
// The table is empty, and that is a measurement rather than an oversight.
// Every commit that touched the settings source of truth was walked on
// 2026-08-21 — extension/ytkit.js settingsManager.defaults for the pre-v4.6.0
// era, extension/core/settings-schema.js after it — and every tagged release
// back to v3.0.1 was compared key by key. Seven key-removal events, twenty-five
// identities gone, and not one of them a rename: keys have been retired or
// their data relocated, never renamed in place. Nothing is aliased here on a
// guess, because a wrong alias is worse than no alias — it pushes a stale
// value, possibly of the wrong type, into a live setting.
//
// Two rules for adding an entry. The rename must be verifiable in the commit
// that made it, and the two keys must carry the same value type; a rename that
// also changes the shape of the value is a retirement plus a new setting.
//
// scripts/check-settings.js fails the build if a key or feature ID that
// shipped in a tagged release stops resolving through this table, the schema,
// or the retirement list below.
const SETTING_ALIASES = Object.freeze({});

// Identities that shipped in a tagged release and were removed outright. A
// retired identity has no current equivalent, so stored values under these
// names are dropped rather than migrated. This is the gate's accounting of
// history; the runtime's own strip-on-load list lives in ytkit.js, is a
// subset of this one, and covers only the keys that could still be sitting
// in a user's settings bag.
const RETIRED_SHIPPED_IDS = Object.freeze([
    // v3.18.0: Auto Quality replaced its select and sub-features with a
    // single Premium-aware MAIN-world toggle.
    "preferredQuality",
    "useEnhancedBitrate",
    "hideQualityPopup",
    // v4.90.2: YouTube Music is fully excluded from Astra Deck.
    "youtubeMusicCompat",
    // v4.49.0: credentials moved behind the background worker.
    "aiSummaryApiKey",
    // v4.96.0: Buffer / Preload retired. The player no longer exposes
    // setBufferingGoal and paces buffering from the server.
    "bufferPreload",
    "bufferPreloadSeconds",
    // v4.98.0: DeArrow Voting retired. It posted to a branding vote route
    // DeArrow doesn't have, so every vote failed. Roadmap_Blocked tracks a
    // rebuild on the real submission contract.
    "deArrowVoting",
    // v4.62.0: low-power restore state has always lived in the dedicated
    // top-level ytkit-low-power-backup store; the schema key was never read.
    "lowPowerProfileBackup",
    // v4.0.0 (b73fa623): the bundled ad blocker was replaced by static
    // declarativeNetRequest rules, which carry no per-user setting.
    "ytAdBlock",
    "adblockCosmeticHide",
    "adblockSsapAutoSkip",
    "adblockAntiDetect",
    "muteAdAudio",
    "adblockFilterAutoUpdate",
    "adblockFilterUrl",
    // Root-userscript settings removed before the current schema was
    // introduced. They have no value-compatible replacement.
    "autoResumePosition",
    "autoResumeThreshold",
    "autoSkipStillWatching",
    "cinemaMode",
    "defaultPlaybackSpeed",
    "disableSeekPreview",
    "gpuContextRecovery",
    "playbackSpeedPresets",
    // v4.0.0 (b73fa623): the download stack was rebuilt around the Astra
    // Downloader companion and the Cobalt fallback. None of these map onto a
    // current key — the new settings model different things.
    "replaceWithCobaltDownloader",
    "cobaltUrl",
    "downloadProvider",
    "showMp3DownloadButton",
    "showDownloadPlayButton",
    "showVlcButton",
    "showVlcQueueButton",
    "showMpvButton",
    "preferredMediaPlayer",
    "subsVlcPlaylist",
    // v4.0.0 (b73fa623): audio processing removed with the Web Audio graph.
    "skipSilence",
    "audioEqualizer",
    "audioEqPreset",
    "skipSilenceSpeed",
    "skipSilenceThreshold",
    "volumeScrollWheel",
    "mousewheelSpeed",
    "mousewheelVolume",
    "enableEmbedPlayer",
    // v4.0.0 (b73fa623): SponsorBlock was rewritten against the public API.
    "skipSponsors",
    "hideSponsorBlockLabels",
    "sponsorBlockCategories",
    // v3.22.0 (8649fc8f): Return YouTube Dislike was rewritten as its own
    // feature module with a different settings model.
    "returnYoutubeDislike"
]);

const RETIRED_SHIPPED_ID_SET = new Set(RETIRED_SHIPPED_IDS);

// Resolves a stored key to the key it is known by now. Unknown keys pass
// through unchanged — this is not a validator, and rejecting anything it does
// not recognise would break every forward-compatible read.
function resolveSettingKey(key) {
    if (typeof key !== "string" || key.length === 0) return "";
    return Object.prototype.hasOwnProperty.call(SETTING_ALIASES, key)
        ? SETTING_ALIASES[key]
        : key;
}

function isRetiredShippedId(id) {
    return RETIRED_SHIPPED_ID_SET.has(id);
}

// Rewrites a stored settings bag onto current key names. A value already
// stored under the current name wins: it is the later, deliberate choice, and
// an alias must never overwrite one. Returns the rewritten bag plus the list
// of keys it moved so callers can log the migration.
const UNSAFE_ALIAS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function applySettingAliases(settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
        return { settings: {}, renamed: [] };
    }
    const out = {};
    const renamed = [];
    // Two passes: current-name values are claimed first so a stale aliased
    // value cannot win by iterating earlier.
    for (const [key, value] of Object.entries(settings)) {
        if (UNSAFE_ALIAS_KEYS.has(key)) continue;
        if (resolveSettingKey(key) === key) out[key] = value;
    }
    for (const [key, value] of Object.entries(settings)) {
        if (UNSAFE_ALIAS_KEYS.has(key)) continue;
        const resolved = resolveSettingKey(key);
        if (UNSAFE_ALIAS_KEYS.has(resolved) || resolved === key) continue;
        if (Object.prototype.hasOwnProperty.call(out, resolved)) continue;
        out[resolved] = value;
        renamed.push({ from: key, to: resolved });
    }
    return { settings: out, renamed };
}

// ─── Conflicting settings ───
// Only pairs that are mutually exclusive in the underlying mechanism.
// Turning one side on switches the other off, on every surface: the in-page
// panel and Quick Settings, and the worker's single-key write that the popup
// and side panel use. The shape is pinned by tests/hardening.test.js.
const SETTING_CONFLICTS = Object.freeze({
    hideRelatedVideos: Object.freeze({ conflicts: Object.freeze([]), note: 'expandVideoWidth depends on this' }),
    listFeedLayout: Object.freeze({ conflicts: Object.freeze(['videosPerRow']), reason: 'Row feed layout and fixed grid columns cannot control the same cards' }),
    videosPerRow: Object.freeze({ conflicts: Object.freeze(['listFeedLayout']), reason: 'Fixed grid columns and row feed layout cannot control the same cards' }),
    hideSidebar: Object.freeze({ conflicts: Object.freeze(['hiddenChatElementsManager', 'hiddenGuideElementsManager']), reason: 'Sidebar hidden removes chat access and makes per-Guide-item hiding moot' }),
    persistentSpeed: Object.freeze({ conflicts: Object.freeze(['perChannelSpeed']), reason: 'Global speed overrides per-channel speed' }),
    speedThroughSilence: Object.freeze({ conflicts: Object.freeze(['heatmapSmartSpeed']), reason: 'Both change the playback rate on their own and would undo each other' }),
    heatmapSmartSpeed: Object.freeze({ conflicts: Object.freeze(['speedThroughSilence']), reason: 'Both change the playback rate on their own and would undo each other' }),
    perChannelSpeed: Object.freeze({ conflicts: Object.freeze(['persistentSpeed']), reason: 'Per-channel speed overrides global speed' }),
    // forceH264 silently overrides codecSelector via _syncMainWorldCodec():
    // codecSelector=AV1 still plays H.264 with no UI feedback. codecSelector is
    // a select, so it only conflicts while it names a codec; "auto" is its off.
    forceH264: Object.freeze({ conflicts: Object.freeze(['codecSelector']), reason: 'forceH264 silently overrides codecSelector, so it is disabled for predictability' }),
    codecSelector: Object.freeze({ conflicts: Object.freeze(['forceH264']), reason: 'codecSelector and forceH264 fight for the MAIN-world canPlayType bridge' }),
    fitPlayerToWindow: Object.freeze({ conflicts: Object.freeze(['stickyVideo']), reason: 'Both control player positioning on watch pages' }),
    // Audio-only pins the CHEAPEST stream; every quality-raising feature pins
    // the opposite through the same MAIN-world call, so whichever ran last won.
    audioOnlyPlayback: Object.freeze({ conflicts: Object.freeze(['autoMaxResolution', 'qualityProfileMatrix']), reason: 'Audio-only pins the lowest quality, and a best-quality or per-context target would fight it through the same player API' }),
    autoMaxResolution: Object.freeze({ conflicts: Object.freeze(['audioOnlyPlayback']), reason: 'Best quality and audio-only pin opposite ends of the same quality API' }),
    qualityProfileMatrix: Object.freeze({ conflicts: Object.freeze(['audioOnlyPlayback']), reason: 'Per-context quality targets and audio-only pin opposite ends of the same quality API' }),
    stickyVideo: Object.freeze({ conflicts: Object.freeze(['fitPlayerToWindow']), reason: 'Both control player positioning on watch pages' })
    // The following pairs LOOK like conflicts but were intentionally
    // decoupled and now cooperate. Do not re-add them without also undoing
    // the mechanism that made them safe:
    //   • focusedMode now hides only related videos, not all of #secondary,
    //     so it cooperates with transcriptViewer / timestampBookmarks / stickyVideo.
    //   • autoPauseOnSwitch and pauseOtherTabs tag pause reasons, so both can
    //     fire on the same media element without competing.
    //   • popOutPlayer sets __ytkit_videoPopped; pipButton and
    //     fullscreenOnDoubleClick check it before activating.
    //   • removeAllShorts hides Shorts shelves on the pages its sub-switches
    //     name, and redirectShorts acts on a Short that is opened anyway (a
    //     channel's Shorts tab, a shared link). Both are on by default. The
    //     old pair switched Redirect off whenever Remove Shorts was saved,
    //     and settings migration 15 turns it back on.
    //   • hideEndCards is a *sub-feature* of hideVideoEndContent (see
    //     `{ isSubFeature: true, parentId: 'hideVideoEndContent' }` on the
    //     hideEndCards definition), redundant when the parent is on, never
    //     conflicting.
});

// The value that switches a conflict partner off: false for a toggle, the
// schema default for anything else (codecSelector's "auto"). Writing false
// into a string setting failed validation and rolled the whole save back.
function settingConflictOffValue(key) {
    const entry = findSettingEntry(key);
    return !entry || entry.type === "boolean" ? false : entry.defaultValue;
}

// Whether a setting is on for conflict purposes. The stored bag is sparse, so
// an absent key reads as its schema default (Always Best Quality is on by
// default and usually absent).
function isSettingConflictOn(key, settings) {
    const entry = findSettingEntry(key);
    const bag = settings && typeof settings === "object" ? settings : {};
    const value = Object.prototype.hasOwnProperty.call(bag, key) ? bag[key] : entry?.defaultValue;
    if (!entry || entry.type === "boolean") return !!value;
    return !settingsValuesEqual(value, settingConflictOffValue(key));
}

// Switches off every partner of `key` that is on, when `key` itself is on.
// Returns a new bag and the keys it switched off; the input is not mutated.
function resolveSettingConflicts(settings, key) {
    const bag = settings && typeof settings === "object" ? settings : {};
    const rule = Object.prototype.hasOwnProperty.call(SETTING_CONFLICTS, key) ? SETTING_CONFLICTS[key] : null;
    if (!rule || !isSettingConflictOn(key, bag)) return { settings: bag, switchedOff: [] };
    const next = { ...bag };
    const switchedOff = [];
    for (const other of rule.conflicts) {
        if (!isSettingConflictOn(other, next)) continue;
        next[other] = settingConflictOffValue(other);
        switchedOff.push(other);
    }
    return { settings: switchedOff.length ? next : bag, switchedOff };
}

const HUMANISE_SHORT_FORMS = new Set([
    "api", "ai", "url", "osd", "rgb", "rgba", "css", "bg", "fps",
    "hd", "id", "ids", "ip", "json", "kb", "lru", "nsfw",
    "oss", "pwa", "rest", "rss", "sdk", "svg", "tls", "ttl", "uri",
    "ui", "uuid", "vod", "vpn", "ascii", "mv3", "spa", "cpu",
    "cdn", "pip", "dom", "sb", "da", "ryd", "h264", "vp9", "av1",
    "oled", "usb", "lan", "cors", "csp",
    // Astra Deck-specific short forms surfaced by the schema:
    //   vvf = "video visual filter" (videoVisualFilters sub-knobs)
    //   sbCat = SponsorBlock category, sub-toggle prefix
    //   da = DeArrow prefix on shape/format sub-toggles
    //   dw = Digital Wellbeing prefix on break/cap counters
    "vvf", "sbcat", "dw"
]);

// Product names the camel-case split tears apart or lower-cases: without
// this pass the overview listed "De arrow", "Sponsor block", "Rectangularize
// you tube", "Github full profile" and "Vlc mpv handoff".
const HUMANISE_BRAND_NAMES = [
    [/\byou tube\b/gi, "YouTube"],
    [/\bde ?arrow\b/gi, "DeArrow"],
    [/\bsponsor block\b/gi, "SponsorBlock"],
    [/\bgithub\b/gi, "GitHub"],
    [/\bgemini\b/gi, "Gemini"],
    [/\bvlc\b/gi, "VLC"],
    [/\bmpv\b/gi, "MPV"],
    [/\bH264\b/g, "H.264"]
];

function humanizeSettingKey(rawKey) {
    if (typeof rawKey !== "string" || rawKey.length === 0) return "";
    let s = rawKey;
    while (s.length && s[0] === "_") s = s.slice(1);
    // Split on camel-case boundaries only. The regex allows a digit on
    // the left side so `vp9Codec` splits into `vp9 Codec` (so `vp9`
    // can round-trip through HUMANISE_SHORT_FORMS as a single token).
    // We deliberately don't split letter↔digit pairs themselves so
    // short-forms with embedded digits (h264, vp9, av1, mv3) stay
    // intact.
    s = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
    const tokens = s.split(/[\s_]+/).filter(Boolean);
    const out = tokens.map((tok, i) => {
        const lower = tok.toLowerCase();
        if (HUMANISE_SHORT_FORMS.has(lower)) return lower.toUpperCase();
        if (i === 0) return lower.charAt(0).toUpperCase() + lower.slice(1);
        return lower;
    });
    let label = out.join(" ");
    for (const [pattern, name] of HUMANISE_BRAND_NAMES) label = label.replace(pattern, name);
    return label;
}

// Schema v12 (#52): a fresh install now starts close to YouTube's own look, and
// the square corners, hidden sidebar, restyled watch page and Theater Split are
// opt-in. These are the values those settings carried before that. A saved
// profile only stores what it stores: a key it doesn't hold meant "whatever the
// default is", and that default just moved, so an older profile gets the old
// value written in exactly once. Only absent keys are filled, so an explicit
// choice always wins. The Astra Look preset applies the same values.
const LOOK_DEFAULTS_SCHEMA_VERSION = 12;
const LEGACY_LOOK_DEFAULTS = Object.freeze({
    logoToSubscriptions: true,
    widenSearchBar: true,
    squareSearchBar: true,
    squareAvatars: true,
    subscriptionsGrid: true,
    homepageGridAlign: true,
    styledFilterChips: true,
    hideSidebar: true,
    uiStyle: "square",
    compactLayout: true,
    watchPageRestyle: true,
    fullWidthSubscriptions: true,
    hideRelatedVideos: true,
    expandVideoWidth: true,
    floatingLogoOnWatch: true,
    hideDescriptionRow: true,
    stickyVideo: true,
    restoreNativeYouTubeUi: false
});

// The same settings at today's defaults: the Classic YouTube preset's recipe.
const CURRENT_LOOK_DEFAULTS = Object.freeze(Object.fromEntries(
    Object.keys(LEGACY_LOOK_DEFAULTS).map((key) => [key, findSettingEntry(key)?.defaultValue])
));

// What each preset sets. The page applies it and puts it back; the popup and
// the preset's own card read the same table to say what it changes.
const PRESET_RECIPES = Object.freeze({
    feedTriageProfile: Object.freeze({
        removeAllShorts: true,
        redirectShorts: true,
        hideVideosHideLive: true,
        hideVideosHideUpcoming: true,
        hideVideosHideMixes: true,
        hideVideosHideMovies: true,
        hideVideosHideAutoDubbed: true,
        hideWatchedVideos: true,
        hideAiSummary: true,
        hideJumpAheadButton: true,
        hideMerchShelf: true,
        hideRelatedVideos: false,
        disableInfiniteScroll: true,
        autoDismissStillWatching: true,
        hideNotificationBadge: false
    }),
    lowPowerProfile: Object.freeze({
        cinemaAmbientGlow: false,
        videoVisualFilters: false,
        playbackStatsOverlay: false,
        monetizationIndicator: false,
        researchTranscriptIndex: false,
        transcriptViewer: false,
        blueLightFilter: false,
        speedIndicatorOverlay: false,
        enableCPU_Tamer: true
    }),
    presetPrivacy: Object.freeze({
        cleanShareUrls: true,
        removeAllShorts: true,
        redirectShorts: true,
        disableInfiniteScroll: true,
        hideNotificationBadge: true,
        autoClosePopups: true,
        hideAiSummary: true,
        hideJumpAheadButton: true,
        antiTranslate: true,
        forceDarkEverywhere: true
    }),
    presetResearcher: Object.freeze({
        transcriptViewer: true,
        timestampBookmarks: true,
        watchTimeTracker: true,
        localAiSummary: true,
        commentSearch: true,
        copyVideoTitle: true,
        autoExpandDescription: true,
        showPlaylistDuration: true,
        remainingTimeDisplay: true,
        researchTranscriptIndex: true
    }),
    presetPowerUser: Object.freeze({
        persistentSpeed: true,
        fineSpeedControl: true,
        resumePlayback: true,
        miniPlayerBar: true,
        playbackStatsOverlay: true,
        abLoop: true,
        focusedMode: true,
        showTimeInTabTitle: true,
        chapterNavButtons: true,
        videoLoopButton: true,
        alwaysShowProgressBar: true,
        pipButton: true
    }),
    presetFocus: Object.freeze({
        removeAllShorts: true,
        redirectShorts: true,
        hideRelatedVideos: true,
        disableInfiniteScroll: true,
        disableAutoplayNext: true,
        hideNotificationBadge: true,
        hideNotificationButton: true,
        zenMode: true,
        digitalWellbeing: true,
        autoClosePopups: true,
        focusedMode: true,
        hideAiSummary: true
    }),
    presetAstraLook: LEGACY_LOOK_DEFAULTS,
    presetClassicLook: CURRENT_LOOK_DEFAULTS
});

// The message that names a setting on screen. Most are named by their own
// card; Video Hider's switches and the UI style are named elsewhere.
function settingNameKey(key) {
    if (key === "uiStyle") return "feature_uiStyleManager_name";
    const hider = /^hideVideos((?:Hide|Scope)\w+)$/.exec(key);
    return hider ? `videoHider${hider[1]}Title` : `feature_${key}_name`;
}

function settingDisplayLabel(key, t) {
    return t(settingNameKey(key), findSettingEntry(key)?.labelKey || humanizeSettingKey(key));
}

function joinNames(names, locale) {
    const language = String(locale || "").slice(0, 2).toLowerCase();
    return names.join({ ja: "、", zh: "、", ar: "، " }[language] || ", ");
}

// { count, summary, lines } in the user's language, or null for a setting that
// isn't a preset.
function describePresetChanges(id, t, locale) {
    if (!Object.hasOwn(PRESET_RECIPES, id)) return null;
    const entries = Object.entries(PRESET_RECIPES[id]);
    const names = (wanted) => joinNames(entries.filter(([, value]) => value === wanted)
        .map(([key]) => settingDisplayLabel(key, t)), locale);
    const set = joinNames(entries.filter(([, value]) => typeof value !== "boolean").map(([key, value]) => {
        const word = String(value).charAt(0).toUpperCase() + String(value).slice(1);
        return `${settingDisplayLabel(key, t)}: ${t(`${key}${word}`, word)}`;
    }), locale);
    const lines = [
        ["presetTurnsOnTpl", "Turns on: {names}", names(true)],
        ["presetTurnsOffTpl", "Turns off: {names}", names(false)],
        ["presetSetsTpl", "Sets: {names}", set]
    ].filter(([, , list]) => list).map(([key, fallback, list]) => t(key, fallback).replace("{names}", () => list));
    return {
        count: entries.length,
        summary: t("presetChangesTpl", "What it changes ({count})").replace("{count}", () => String(entries.length)),
        lines
    };
}

// ── Settings search ──
// Every settings search ranks through here: the panel and the popup.

// "How do I turn off autoplay" is about autoplay.
const SEARCH_FILLER = new Set(("a an and any can change disable do does enable for from get hide how i in is it its make "
    + "me my of off on or out please remove rid show stop the to turn want when with youtube").split(" "));
const WORD_START = "(?<![\\p{L}\\p{N}])";
const WORD_END = "(?![\\p{L}\\p{N}])";
// Written without spaces between words, so a word can start anywhere.
const UNSPACED_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

// Accents, case and apostrophes don't matter to a search.
function foldSearchText(value) {
    return String(value ?? "").toLowerCase().normalize("NFD").replace(/[\p{M}'’]+/gu, "").replaceAll("ß", "ss");
}

// Words between single spaces.
function searchText(value) {
    return ` ${foldSearchText(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

function searchWords(query) {
    const words = [...new Set(searchText(query).trim().split(" ").filter(Boolean))];
    const telling = words.filter((word) => !SEARCH_FILLER.has(word));
    return telling.length ? telling : words;
}

// A word matches part of a longer one, except that "ai" isn't in "trail".
// "fonts" finds "Font". With whole, only the word itself counts.
function searchPattern(word, whole = false) {
    const singular = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
    if (whole && !UNSPACED_SCRIPT.test(word)) return `${WORD_START}${singular}s?${WORD_END}`;
    const inside = word.length < 3 && /^[a-z0-9]+$/.test(word) ? WORD_START + word : word;
    return singular === word ? inside : `${inside}|${WORD_START}${singular}${WORD_END}`;
}

// `names` in each language on hand, `phrases` as comma-separated lists of what
// people call the setting, and `rest` for anything else on its card.
function settingSearchEntry(item, { names = [], phrases = [], rest = "" }) {
    const named = names.filter(Boolean).map(searchText);
    const called = phrases.flatMap((list) => String(list || "").split(/[,،、，]/))
        .filter((phrase) => phrase.trim()).map(searchText);
    return {
        item, names: named, phrases: called,
        all: named.join("") + called.join("") + searchText(rest),
        joined: named.map((name) => name.replaceAll(" ", "")).join(" ")
    };
}

// The entries that match, best first. Every word has to match, in any order.
// When nothing has them all, the entries whose name comes closest.
function rankSettingSearch(entries, query) {
    const words = searchWords(query);
    if (!words.length) return [];
    const typed = searchText(query);
    const wanted = ` ${words.join(" ")} `;
    const isPhrase = (text) => text === wanted || text === typed;
    const tests = words.map((word) => new RegExp(searchPattern(word), "u"));
    const joined = words.join("");
    const ranked = [];
    for (const entry of entries) {
        const { names, phrases } = entry;
        const hasAll = tests.every((one) => one.test(entry.all));
        // "miniplayer" and "mini player" are the same thing.
        const inName = joined.length > 3 && entry.joined.includes(joined);
        if (!hasAll && !inName) continue;
        const points = tests.map((one) => (inName || names.some((name) => one.test(name)) ? 40
            : phrases.some((phrase) => one.test(phrase)) ? 30 : 10));
        let score = points.reduce((sum, one) => sum + one, 0) / points.length;
        if (names.some(isPhrase) || phrases.some(isPhrase)) score += 40;
        else if (names.some((name) => name.includes(wanted))) score += 20;
        else if (phrases.some((phrase) => phrase.includes(wanted))) score += 15;
        // Of two names with the same words, the shorter says less besides them.
        ranked.push({ item: entry.item, score: score - (names[0]?.length || 0) / 20 });
    }
    return ranked.length ? ranked.sort((a, b) => b.score - a.score) : closestSettings(entries, words, typed);
}

function closestSettings(entries, words, typed) {
    const scores = new Map();
    const add = (entry, points) => scores.set(entry, (scores.get(entry) || 0) + points);
    for (const word of words) {
        const test = new RegExp(searchPattern(word, true), "u");
        const having = entries.filter(({ names, phrases }) => [...names, ...phrases].some((text) => test.test(text)));
        // A word few settings share says more than one that many do.
        for (const entry of having) add(entry, Math.log(1 + entries.length / having.length));
    }
    // A whole name or phrase inside what was typed.
    for (const entry of entries) {
        const said = [...entry.names, ...entry.phrases].filter((text) => (UNSPACED_SCRIPT.test(text)
            ? text.trim().length > 1 && typed.includes(text.trim()) : typed.includes(text)));
        if (said.length) add(entry, 3);
    }
    const best = Math.max(0, ...scores.values());
    return [...scores].filter(([, score]) => score >= best * 0.6).sort((a, b) => b[1] - a[1])
        .map(([entry, score]) => ({ item: entry.item, score }));
}

// Where the searched words sit in a text, as [start, end) pairs.
function findSearchMarks(text, query) {
    const words = searchWords(query);
    if (!words.length) return [];
    let folded = "";
    const at = [];
    let index = 0;
    for (const character of String(text ?? "")) {
        const plain = foldSearchText(character);
        folded += plain;
        for (let unit = 0; unit < plain.length; unit += 1) at.push(index);
        index += character.length;
    }
    at.push(index);
    const pattern = new RegExp(words.map((word) => searchPattern(word)).join("|"), "gu");
    return [...folded.matchAll(pattern)].map((match) => [at[match.index], at[match.index + match[0].length]])
        // One character can fold to several, and a match can end inside it.
        .filter(([start, end]) => end > start);
}

function seedLegacyLookDefaults(settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) return settings;
    for (const [key, value] of Object.entries(LEGACY_LOOK_DEFAULTS)) {
        if (settings[key] === undefined) settings[key] = value;
    }
    return settings;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        SETTINGS_SCHEMA, CATEGORIES, RISKS, PROFILES, SCOPES, VEHICLES, TYPES,
        CAPABILITIES,
        SETTING_ALIASES, RETIRED_SHIPPED_IDS,
        buildDefaultsFromSchema, getKeysByCategory, findSettingEntry,
        settingsValuesEqual, getChangedSettings, getSettingsAddedAfter,
        isInternalSettingKey, getStoreSafeKeys, getGithubFullKeys,
        humanizeSettingKey, resolveSettingKey, applySettingAliases,
        isRetiredShippedId,
        SETTING_CONFLICTS, settingConflictOffValue, isSettingConflictOn, resolveSettingConflicts,
        LOOK_DEFAULTS_SCHEMA_VERSION, LEGACY_LOOK_DEFAULTS, CURRENT_LOOK_DEFAULTS, seedLegacyLookDefaults,
        PRESET_RECIPES, settingDisplayLabel, joinNames, describePresetChanges,
        settingSearchEntry, rankSettingSearch, findSearchMarks
    };
}
if (typeof globalThis !== "undefined") {
    globalThis.__YTKIT_SETTINGS_SCHEMA__ = {
        SETTINGS_SCHEMA, CATEGORIES, RISKS, PROFILES, SCOPES, VEHICLES, TYPES,
        CAPABILITIES,
        SETTING_ALIASES, RETIRED_SHIPPED_IDS,
        buildDefaultsFromSchema, getKeysByCategory, findSettingEntry,
        settingsValuesEqual, getChangedSettings, getSettingsAddedAfter,
        isInternalSettingKey, getStoreSafeKeys, getGithubFullKeys,
        humanizeSettingKey, resolveSettingKey, applySettingAliases,
        isRetiredShippedId,
        SETTING_CONFLICTS, settingConflictOffValue, isSettingConflictOn, resolveSettingConflicts,
        LOOK_DEFAULTS_SCHEMA_VERSION, LEGACY_LOOK_DEFAULTS, CURRENT_LOOK_DEFAULTS, seedLegacyLookDefaults,
        PRESET_RECIPES, settingDisplayLabel, joinNames, describePresetChanges,
        settingSearchEntry, rankSettingSearch, findSearchMarks
    };
}
