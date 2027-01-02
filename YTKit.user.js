// ==UserScript==
// @name         YTKit v4.135.0
// @namespace    https://github.com/SysAdminDoc/Astra-Deck
// @version      4.135.0
// @description  The Astra Deck YouTube extension as a userscript, with the same features, settings panel and themes. Loads its three YTKit libraries through @require, and downloads use the optional Astra Downloader companion app.
// @author       Matthew Parker
// @homepageURL  https://github.com/SysAdminDoc/Astra-Deck
// @supportURL   https://github.com/SysAdminDoc/Astra-Deck/issues
// @updateURL    https://raw.githubusercontent.com/SysAdminDoc/Astra-Deck/main/YTKit.user.js
// @downloadURL  https://raw.githubusercontent.com/SysAdminDoc/Astra-Deck/main/YTKit.user.js
// @license      MIT
// @icon         https://raw.githubusercontent.com/SysAdminDoc/Astra-Deck/main/extension/icons/128.png
// @match        https://youtube.com/*
// @match        https://*.youtube.com/*
// @match        https://*.youtube-nocookie.com/*
// @match        https://youtu.be/*
// @match        https://*.youtube.com/live_chat*
// @exclude      https://m.youtube.com/*
// @exclude      https://music.youtube.com/*
// @exclude      https://studio.youtube.com/*
// @run-at       document-start
// @inject-into  content
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addValueChangeListener
// @grant        GM_addStyle
// @grant        GM_addElement
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_getResourceText
// @grant        GM_cookie
// @connect      youtube.com
// @connect      youtube-nocookie.com
// @connect      youtu.be
// @connect      i.ytimg.com
// @connect      sponsor.ajay.app
// @connect      api.sponsor.ajay.app
// @connect      returnyoutubedislikeapi.com
// @connect      raw.githubusercontent.com
// @connect      127.0.0.1
// @connect      api.openai.com
// @connect      api.anthropic.com
// @connect      generativelanguage.googleapis.com
// @connect      apiv1.filmot.com
// @connect      *
// @require      https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/YTKit-core.user.js#sha256=90214d4ce65cacd816888510c4499716108e5c8ceb0b589918da6287b0fa67be
// @require      https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/YTKit-features.user.js#sha256=84e195f4c1a0bc9390e96b3299f660c322db4c15a528f134bd56fff02dbc60f9
// @require      https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/YTKit-app.user.js#sha256=2c814b81b2a74fbdb115edf6ea542a83ba8c2dcd5da4be827bc3071baa64c831
// @resource     astra-locale-ar https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/ar/messages.json#sha256=c83c3084b21af5ee728eec714bf06afa4aa2b287e9f18b94a31b896adf44e9c9
// @resource     astra-locale-de https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/de/messages.json#sha256=53fbe3da988e2608a398204c56d83e138badc702a1d7098d06023bcdcc540c35
// @resource     astra-locale-es https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/es/messages.json#sha256=1ae113daf71a4a7ca7e2d8d7eb41cd2ca4498f624cee7dcb167a4418c54010df
// @resource     astra-locale-fr https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/fr/messages.json#sha256=5ca2a46055f5e2545fe29d1343b864522261f6bc56719bda621a1ba0eb559426
// @resource     astra-locale-it https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/it/messages.json#sha256=74cc6be19f6829d0b0c5632d2a25de6adbb209f493de40c1ea5aad02624b8ce1
// @resource     astra-locale-ja https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/ja/messages.json#sha256=441f921427b50f54777d07d52ed82b9815ef22486eff190112654249ba6b9f3f
// @resource     astra-locale-ko https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/ko/messages.json#sha256=ddfa7c27b5d512f9d1cc6daf3ea656b11c6583e456a9e5fd4fc494f3ec71721b
// @resource     astra-locale-pt_BR https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/pt_BR/messages.json#sha256=624a34f35cd3b06838300939ad331b788fa6d2ac4c3903490189d4ff0aa68ed7
// @resource     astra-locale-ru https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/ru/messages.json#sha256=f0e8c0aeda962c5175ac3045f95330ee74e09914ab12b5718a5f4e79c00031da
// @resource     astra-locale-zh_CN https://cdn.jsdelivr.net/gh/SysAdminDoc/Astra-Deck@67761945a64bfedbe9ab0cc8ac70ec3859253fc2/extension/_locales/zh_CN/messages.json#sha256=e3179995aa4c68763bf216be3ab0ee39b081ad5ed91ae4cf256ce5b2612b2c46
// ==/UserScript==

// Generated by sync-userscript.js. Do not edit: the code that runs is the
// extension's own, packed into the @require libraries above, and the host
// below (userscript/host.js) stands in for the chrome.* APIs with GM_* grants.
//
// localhost is deliberately not in @connect. The companion is always reached
// by literal IP, and Firefox still resolves localhost through DNS, so a
// hostile resolver could rebind it to an internal address and use the grant
// to probe the LAN. The extension refuses it for the same reason.

const ASTRA_DECK_BUILD = {
	"version": "4.135.0",
	"runtimeId": "astra-deck-userscript",
	"menuLabel": "Open Astra Deck settings",
	"credentialMenuLabel": "AI provider key",
	"diagnosticsMenuLabel": "Copy Astra Deck diagnostics",
	"defaultLocale": "en",
	"locales": [
		"ar",
		"de",
		"en",
		"es",
		"fr",
		"it",
		"ja",
		"ko",
		"pt_BR",
		"ru",
		"zh_CN"
	],
	"localeResourcePrefix": "astra-locale-",
	"manifest": {
		"manifest_version": 3,
		"name": "__MSG_extName__",
		"description": "__MSG_extDescription__",
		"default_locale": "en",
		"homepage_url": "https://github.com/SysAdminDoc/Astra-Deck",
		"permissions": [
			"storage",
			"alarms",
			"unlimitedStorage",
			"declarativeNetRequest",
			"cookies",
			"downloads",
			"nativeMessaging",
			"sidePanel"
		],
		"host_permissions": [
			"https://*.youtube.com/*",
			"https://*.youtube-nocookie.com/*",
			"https://youtu.be/*",
			"https://i.ytimg.com/*",
			"https://sponsor.ajay.app/*",
			"https://api.sponsor.ajay.app/*",
			"https://returnyoutubedislikeapi.com/*",
			"https://raw.githubusercontent.com/*",
			"http://127.0.0.1:11434/*",
			"http://127.0.0.1:9751/*",
			"http://127.0.0.1:9761/*",
			"http://127.0.0.1:9771/*",
			"http://127.0.0.1:9781/*",
			"http://127.0.0.1:9791/*",
			"http://127.0.0.1:9851/*"
		],
		"optional_host_permissions": [
			"https://api.openai.com/*",
			"https://api.anthropic.com/*",
			"https://generativelanguage.googleapis.com/*",
			"https://apiv1.filmot.com/*",
			"https://*/*"
		],
		"minimum_chrome_version": "120",
		"version": "4.135.0",
		"x-ytkit-build-profile": "github-full",
		"x-ytkit-host": "userscript"
	},
	"permissions": [
		"storage",
		"alarms",
		"unlimitedStorage",
		"declarativeNetRequest",
		"cookies",
		"downloads",
		"nativeMessaging",
		"sidePanel"
	],
	"hostPermissions": [
		"https://*.youtube.com/*",
		"https://*.youtube-nocookie.com/*",
		"https://youtu.be/*",
		"https://i.ytimg.com/*",
		"https://sponsor.ajay.app/*",
		"https://api.sponsor.ajay.app/*",
		"https://returnyoutubedislikeapi.com/*",
		"https://raw.githubusercontent.com/*",
		"http://127.0.0.1:11434/*",
		"http://127.0.0.1:9751/*",
		"http://127.0.0.1:9761/*",
		"http://127.0.0.1:9771/*",
		"http://127.0.0.1:9781/*",
		"http://127.0.0.1:9791/*",
		"http://127.0.0.1:9851/*"
	],
	"optionalHostPermissions": [
		"https://api.openai.com/*",
		"https://api.anthropic.com/*",
		"https://generativelanguage.googleapis.com/*",
		"https://apiv1.filmot.com/*",
		"https://*/*"
	],
	"featureSettings": {
		"features/video-filters/index.js": [
			"videoVisualFilters",
			"photosensitiveFlashProtection"
		],
		"features/blue-light-filter/index.js": [
			"blueLightFilter"
		]
	},
	"mainWorldModule": "@main-world",
	"liveChatMainWorldModule": "@live-chat-main-world",
	"requiredModules": [
		"core/bridge-token.js",
		"core/browser-api.js",
		"core/injection-guard.js",
		"core/bridge-channel.js",
		"core/env.js",
		"core/storage.js",
		"core/styles.js",
		"core/settings-visual-system.js",
		"core/registry.js",
		"core/runtime-flags.js",
		"core/local-ai.js",
		"core/capability-probe.js",
		"core/selector-packs/appShell.js",
		"core/selector-packs/nav.js",
		"core/selector-packs/search.js",
		"core/selector-packs/searchResults.js",
		"core/selector-packs/subscriptions.js",
		"core/selector-packs/leftNav.js",
		"core/selector-packs/feed.js",
		"core/selector-packs/feedCard.js",
		"core/selector-packs/feedExperimentChips.js",
		"core/selector-packs/feedPlayables.js",
		"core/selector-packs/feedPrompt.js",
		"core/selector-packs/feedSponsored.js",
		"core/selector-packs/thumbnail.js",
		"core/selector-packs/shortsShelf.js",
		"core/selector-packs/watch.js",
		"core/selector-packs/relatedSidebar.js",
		"core/selector-packs/player.js",
		"core/selector-packs/mainVideo.js",
		"core/selector-packs/playerChrome.js",
		"core/selector-packs/playerSettings.js",
		"core/selector-packs/sidebar.js",
		"core/selector-packs/modals.js",
		"core/selector-packs/comments.js",
		"core/selector-packs/commentComposer.js",
		"core/selector-packs/engagementPanels.js",
		"core/selector-packs/transcriptPanel.js",
		"core/selector-packs/settingsOverlay.js",
		"core/selector-packs/profile.js",
		"core/selector-packs/notifications.js",
		"core/selector-packs/media.js",
		"core/selector-packs/liveChatFrame.js",
		"core/selector-packs/liveChat.js",
		"core/selector-packs/liveChatPlaceholder.js",
		"core/selectors.js",
		"core/trusted-html.js",
		"core/diagnostic-log.js",
		"core/external-api-health.js",
		"core/regex-safety.js",
		"core/chat-rules.js",
		"core/predicate-sandbox.js",
		"core/video-type.js",
		"core/playability.js",
		"core/transcript-service.js",
		"core/innertube-session.js",
		"core/transcript-index.js",
		"core/ai-summary-artifacts.js",
		"core/remote-list-scope.js",
		"core/persisted-domains.js",
		"core/settings-import-transaction.js",
		"core/storage-manager.js",
		"core/icons.js",
		"core/url.js",
		"core/text-metrics.js",
		"core/date-time.js",
		"core/failure-copy.js",
		"core/page.js",
		"core/navigation.js",
		"core/player.js",
		"core/settings-schema.js",
		"core/feature-lifecycle.js",
		"core/policy-profile.js",
		"core/settings-controller.js",
		"core/selector-health.js",
		"core/feature-health.js",
		"core/feature-disable-feed.js",
		"core/feature-bisect.js",
		"core/chapters.js",
		"core/csv.js",
		"core/dialog-guard.js",
		"core/zero-ad-dom.js",
		"core/element-zapper.js",
		"core/hide-attribution.js",
		"core/heatmap.js",
		"core/youtube-thumbnails.js",
		"core/original-titles.js",
		"core/feed-prefilter.js",
		"core/credential-vault.js",
		"core/feature-schedule.js",
		"core/companion-ports.js",
		"core/cookie-handoff.js",
		"core/data-flow.js",
		"core/toast.js",
		"core/toast-dom.js",
		"core/lifecycle-route-bridge.js",
		"features/download-ui/index.js",
		"ytkit.js",
		"background.js",
		"core/settings-sync.js",
		"features/live-chat/index.js",
		"live-chat.js",
		"@main-world"
	],
	"optionalModules": [
		"core/early-switches.js",
		"features/element-zapper/index.js",
		"features/subtitles/index.js",
		"features/video-filters/index.js",
		"features/blue-light-filter/index.js",
		"features/theme-css/index.js",
		"features/wave-8-css/index.js",
		"features/home-subs-css/index.js",
		"features/chat-style-comments/index.js",
		"features/comment-author-block/index.js",
		"features/sticky-video-styles/index.js",
		"features/sticky-video-autoscroll/index.js",
		"features/sticky-video-chat/index.js",
		"features/sticky-video-header/index.js",
		"features/sticky-video/index.js",
		"features/sticky-chat/index.js",
		"features/look-presets/index.js",
		"features/classic-watch-layout/index.js",
		"features/hide-auto-chapters/index.js",
		"features/auto-max-quality/index.js",
		"features/youtube-keys/index.js",
		"features/study-cards/index.js",
		"features/chat-filter/index.js",
		"features/shorts-controls/index.js",
		"features/channel-length-sort/index.js",
		"features/anti-translate/index.js",
		"features/video-hider/index.js",
		"features/video-notes/index.js",
		"features/replay-chat-density/index.js",
		"features/subscription-view/index.js",
		"features/subscription-groups/index.js",
		"features/digital-wellbeing/index.js",
		"features/settings-panel/index.js",
		"features/foreign-settings-import/index.js",
		"features/player-dock/index.js",
		"features/search-hygiene/index.js",
		"features/search-while-watching/index.js",
		"features/video-insights/index.js",
		"features/return-dislike/index.js",
		"features/sponsorblock/index.js",
		"features/dearrow/index.js",
		"features/filmot-title-restore/index.js",
		"features/watch-later/index.js",
		"features/local-summary/index.js",
		"features/frame-describe/index.js",
		"features/caption-words/index.js",
		"features/local-playlists/index.js",
		"features/watch-page-tabs/index.js",
		"features/comment-draft/index.js",
		"features/comment-summary/index.js",
		"features/channel-intro-outro/index.js",
		"features/home-feed/index.js",
		"features/sidebar-order/index.js",
		"features/profile-switch/index.js",
		"features/caption-timing/index.js",
		"features/passed-over/index.js",
		"features/followed-channels/index.js",
		"features/channel-play-all/index.js",
		"features/comment-danmaku/index.js",
		"features/other-copies/index.js",
		"features/watch-page-restyle/index.js",
		"features/transcript-viewer/index.js",
		"features/reaction-spammer/index.js",
		"features/spaced-review/index.js",
		"features/watched-titles/index.js",
		"@live-chat-main-world"
	],
	"modules": {
		"bridgeToken": "core/bridge-token.js",
		"bridgeChannel": "core/bridge-channel.js",
		"earlyStart": [
			"core/early-switches.js"
		],
		"foundation": [
			"core/browser-api.js",
			"core/injection-guard.js",
			"core/bridge-channel.js",
			"core/env.js",
			"core/storage.js",
			"core/styles.js",
			"core/settings-visual-system.js",
			"core/registry.js",
			"core/runtime-flags.js",
			"core/local-ai.js",
			"core/capability-probe.js",
			"core/selector-packs/appShell.js",
			"core/selector-packs/nav.js",
			"core/selector-packs/search.js",
			"core/selector-packs/searchResults.js",
			"core/selector-packs/subscriptions.js",
			"core/selector-packs/leftNav.js",
			"core/selector-packs/feed.js",
			"core/selector-packs/feedCard.js",
			"core/selector-packs/feedExperimentChips.js",
			"core/selector-packs/feedPlayables.js",
			"core/selector-packs/feedPrompt.js",
			"core/selector-packs/feedSponsored.js",
			"core/selector-packs/thumbnail.js",
			"core/selector-packs/shortsShelf.js",
			"core/selector-packs/watch.js",
			"core/selector-packs/relatedSidebar.js",
			"core/selector-packs/player.js",
			"core/selector-packs/mainVideo.js",
			"core/selector-packs/playerChrome.js",
			"core/selector-packs/playerSettings.js",
			"core/selector-packs/sidebar.js",
			"core/selector-packs/modals.js",
			"core/selector-packs/comments.js",
			"core/selector-packs/commentComposer.js",
			"core/selector-packs/engagementPanels.js",
			"core/selector-packs/transcriptPanel.js",
			"core/selector-packs/settingsOverlay.js",
			"core/selector-packs/profile.js",
			"core/selector-packs/notifications.js",
			"core/selector-packs/media.js",
			"core/selector-packs/liveChatFrame.js",
			"core/selector-packs/liveChat.js",
			"core/selector-packs/liveChatPlaceholder.js",
			"core/selectors.js",
			"core/trusted-html.js",
			"core/diagnostic-log.js",
			"core/external-api-health.js",
			"core/regex-safety.js",
			"core/chat-rules.js",
			"core/predicate-sandbox.js",
			"core/video-type.js",
			"core/playability.js",
			"core/transcript-service.js",
			"core/innertube-session.js",
			"core/transcript-index.js",
			"core/ai-summary-artifacts.js",
			"core/remote-list-scope.js",
			"core/persisted-domains.js",
			"core/settings-import-transaction.js",
			"core/storage-manager.js",
			"core/icons.js",
			"core/url.js",
			"core/text-metrics.js",
			"core/date-time.js",
			"core/failure-copy.js",
			"core/page.js",
			"core/navigation.js",
			"core/player.js",
			"core/settings-schema.js",
			"core/feature-lifecycle.js",
			"core/policy-profile.js",
			"core/settings-controller.js",
			"core/selector-health.js",
			"core/feature-health.js",
			"core/feature-disable-feed.js",
			"core/feature-bisect.js",
			"core/chapters.js",
			"core/csv.js",
			"core/dialog-guard.js",
			"core/zero-ad-dom.js",
			"core/element-zapper.js",
			"core/hide-attribution.js",
			"core/heatmap.js",
			"core/youtube-thumbnails.js",
			"core/original-titles.js",
			"core/feed-prefilter.js",
			"core/credential-vault.js",
			"core/feature-schedule.js",
			"core/companion-ports.js",
			"core/cookie-handoff.js",
			"core/data-flow.js",
			"core/toast.js",
			"core/toast-dom.js",
			"core/lifecycle-route-bridge.js",
			"features/download-ui/index.js"
		],
		"features": [
			"features/element-zapper/index.js",
			"features/subtitles/index.js",
			"features/video-filters/index.js",
			"features/blue-light-filter/index.js",
			"features/theme-css/index.js",
			"features/wave-8-css/index.js",
			"features/home-subs-css/index.js",
			"features/chat-style-comments/index.js",
			"features/comment-author-block/index.js",
			"features/sticky-video-styles/index.js",
			"features/sticky-video-autoscroll/index.js",
			"features/sticky-video-chat/index.js",
			"features/sticky-video-header/index.js",
			"features/sticky-video/index.js",
			"features/sticky-chat/index.js",
			"features/look-presets/index.js",
			"features/classic-watch-layout/index.js",
			"features/hide-auto-chapters/index.js",
			"features/auto-max-quality/index.js",
			"features/youtube-keys/index.js",
			"features/study-cards/index.js",
			"features/chat-filter/index.js",
			"features/shorts-controls/index.js",
			"features/channel-length-sort/index.js",
			"features/anti-translate/index.js",
			"features/video-hider/index.js",
			"features/video-notes/index.js",
			"features/replay-chat-density/index.js",
			"features/subscription-view/index.js",
			"features/subscription-groups/index.js",
			"features/digital-wellbeing/index.js",
			"features/settings-panel/index.js",
			"features/foreign-settings-import/index.js",
			"features/player-dock/index.js",
			"features/search-hygiene/index.js",
			"features/search-while-watching/index.js",
			"features/video-insights/index.js",
			"features/return-dislike/index.js",
			"features/sponsorblock/index.js",
			"features/dearrow/index.js",
			"features/filmot-title-restore/index.js",
			"features/watch-later/index.js",
			"features/local-summary/index.js",
			"features/frame-describe/index.js",
			"features/caption-words/index.js",
			"features/local-playlists/index.js",
			"features/watch-page-tabs/index.js",
			"features/comment-draft/index.js",
			"features/comment-summary/index.js",
			"features/channel-intro-outro/index.js",
			"features/home-feed/index.js",
			"features/sidebar-order/index.js",
			"features/profile-switch/index.js",
			"features/caption-timing/index.js",
			"features/passed-over/index.js",
			"features/followed-channels/index.js",
			"features/channel-play-all/index.js",
			"features/comment-danmaku/index.js",
			"features/other-copies/index.js",
			"features/watch-page-restyle/index.js",
			"features/transcript-viewer/index.js",
			"features/reaction-spammer/index.js",
			"features/spaced-review/index.js",
			"features/watched-titles/index.js"
		],
		"app": "ytkit.js",
		"background": "background.js",
		"backgroundCore": [
			"core/companion-ports.js",
			"core/cookie-handoff.js",
			"core/remote-list-scope.js",
			"core/settings-schema.js",
			"core/persisted-domains.js",
			"core/policy-profile.js",
			"core/settings-sync.js",
			"core/settings-controller.js",
			"core/credential-vault.js",
			"core/feature-disable-feed.js"
		],
		"liveChat": [
			"core/browser-api.js",
			"core/env.js",
			"core/styles.js",
			"core/settings-schema.js",
			"core/policy-profile.js",
			"core/regex-safety.js",
			"core/chat-rules.js",
			"features/live-chat/index.js",
			"live-chat.js"
		],
		"mainWorld": [
			"core/bridge-channel.js",
			"core/injection-guard.js",
			"core/resource-unlock.js",
			"core/player.js",
			"core/audio-track.js",
			"core/feed-prefilter.js",
			"core/classic-watch-layout.js",
			"core/auto-chapters.js",
			"core/channel-length-sort.js",
			"ytkit-main.js"
		],
		"liveChatMainWorld": [
			"core/live-chat-light.js"
		]
	},
	"css": {
		"early": "/* Astra Deck - Early CSS injection (document_start)\n   Prevents FOUC for CSS-based features before ytkit.js loads at document_idle.\n   Rules are scoped to body classes that ytkit.js applies when features are enabled,\n   so disabled features don't incorrectly hide elements. */\n\n/* Zero-ad baseline — unconditional by design. The extension's static DNR\n   rules stop separable requests before they leave the browser; this persistent\n   document_start layer collapses known YouTube ad shells and any SPA\n   reinsertion without waiting for the document_idle runtime. Keep this list\n   narrow and selector-backed: media delivery hosts are intentionally absent. */\n#masthead-ad,\n#player-ads,\nytd-in-feed-ad-layout-renderer,\nytd-ad-slot-renderer,\nytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer),\nytd-rich-item-renderer:has(> ytd-ad-slot-renderer),\nytd-page-top-ad-layout-renderer,\nytd-promoted-video-renderer,\nytd-display-ad-renderer,\nytd-promoted-sparkles-web-renderer,\nytm-promoted-sparkles-web-renderer,\nytd-ad-feedback-renderer,\nytd-action-companion-ad-renderer,\nytd-companion-slot-renderer,\nytd-player-legacy-desktop-watch-ads-renderer,\n[data-ytkit-zero-ad-semantic],\n.video-ads,\n.ytp-ad-module,\n.ytp-ad-overlay-container,\n.ytp-ad-player-overlay,\n.ytp-ad-text-overlay,\n.ytp-ad-skip-button-container {\n    display: none !important;\n    visibility: hidden !important;\n    pointer-events: none !important;\n    block-size: 0 !important;\n    min-block-size: 0 !important;\n    max-block-size: 0 !important;\n    margin: 0 !important;\n    padding: 0 !important;\n    overflow: hidden !important;\n}\n\n/* YouTube renamed its color variables from --yt-spec-* to --yt-sys-color-baseline--*\n   and stopped defining the old names. In dark theme the old names point at the new\n   ones here. :where() has no specificity, so a page still on the old names, and every\n   Astra theme, keeps its own value. Light theme is left out on purpose: the player's\n   dark cards on a light page rely on their fallbacks, and the surfaces that need\n   light values get them in core/settings-visual-system.js. */\n:where(html[dark]) {\n    --yt-spec-text-primary: var(--yt-sys-color-baseline--text-primary, #f1f1f1);\n    --yt-spec-text-secondary: var(--yt-sys-color-baseline--text-secondary, #aaa);\n    --yt-spec-call-to-action: var(--yt-sys-color-baseline--call-to-action, #3ea6ff);\n    --yt-spec-base-background: var(--yt-sys-color-baseline--base-background, #0f0f0f);\n    --yt-spec-raised-background: var(--yt-sys-color-baseline--raised-background, #212121);\n    --yt-spec-menu-background: var(--yt-sys-color-baseline--menu-background, #282828);\n    --yt-spec-general-background-a: var(--yt-sys-color-baseline--surface-container, #181818);\n    --yt-spec-badge-chip-background: var(--yt-sys-color-baseline--additive-background, rgba(255, 255, 255, 0.1));\n    --yt-spec-button-chip-background-hover: var(--yt-sys-color-baseline--button-chip-background-hover, rgba(255, 255, 255, 0.2));\n    --yt-spec-10-percent-layer: var(--yt-sys-color-baseline--outline, rgba(255, 255, 255, 0.2));\n}\n\n/* hideEndCards */\nbody.ytkit-hideEndCards .ytp-ce-element { display: none !important; }\n\n/* hideInfoCards */\nbody.ytkit-hideInfoCards .ytp-cards-button,\nbody.ytkit-hideInfoCards .ytp-cards-teaser { display: none !important; }\n\n/* hideNotificationBadge */\nbody.ytkit-hideNotificationBadge ytd-notification-topbar-button-renderer .notification-count,\nbody.ytkit-hideNotificationBadge .ytd-notification-topbar-button-renderer[aria-label*=\"notification\"] .yt-spec-icon-badge-shape__badge {\n    display: none !important;\n}\n\n/* hideAutoplayToggle */\nbody.ytkit-hideAutoplayToggle :is(.ytp-autonav-toggle, .ytp-autonav-toggle-button-container) { display: none !important; }\n\n/* creatorCommentHighlight — logical inset so the accent sits on the reading\n   edge in RTL locales, matching the settings layer's logical-property pass. */\nbody.ytkit-creatorCommentHighlight ytd-comment-view-model.ytd-comment-view-model[creator] #body {\n    border-inline-start: 3px solid var(--yt-sys-color-baseline--call-to-action, var(--yt-spec-call-to-action, #3ea6ff));\n}\n\n/* keyMoments highlight — the white-alpha rule was invisible on light theme. */\nbody.ytkit-keyMoments ytd-macro-markers-list-item-renderer.ytd-structured-description-content-renderer {\n    border-inline-start: 3px solid var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.12)));\n    padding-inline-start: 8px;\n    margin-bottom: 4px;\n}\n\nhtml:not([dark]) body.ytkit-keyMoments ytd-macro-markers-list-item-renderer.ytd-structured-description-content-renderer {\n    border-inline-start-color: rgba(0, 0, 0, 0.14);\n}\n\n/* removeAllShorts — prevent Shorts shelf flash on home/subscriptions */\nbody.ytkit-removeAllShorts ytd-rich-shelf-renderer[is-shorts],\nbody.ytkit-removeAllShorts ytd-reel-shelf-renderer,\nbody.ytkit-removeAllShorts [is-shorts].ytd-rich-grid-row,\nbody.ytkit-removeAllShorts ytd-browse grid-shelf-view-model:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2):not(:has(yt-lockup-view-model)) {\n    display: none !important;\n}\n\n/* hideRelatedVideos — prevent related panel flash on watch pages */\nbody.ytkit-hideRelatedVideos ytd-watch-next-secondary-results-renderer {\n    display: none !important;\n}\n\n/* AI surfaces — each policy has its own body class so users can keep\n * summaries, Ask, Gemini, or context panels independently. The structural\n * tokens mirror the capture-backed selector packs. */\nbody.ytkit-hideAskAi ytd-watch-metadata #flexible-item-buttons > yt-button-view-model:has(.you-chat-entrypoint-button),\nbody.ytkit-hideAskAi yt-player-quick-action-buttons > .you-chat-entrypoint-button,\nbody.ytkit-hideAskAi yt-video-description-youchat-section-view-model,\nbody.ytkit-hideAskAi ytd-engagement-panel-section-list-renderer[target-id=\"PAyouchat\"],\nbody.ytkit-hideAskAi yt-searchbox [client-ve-type=\"307188\"],\nbody.ytkit-hideAskAi yt-searchbox .ytSearchboxComponentAddMultimodalContextButtonContainer,\nbody.ytkit-hideAskAi yt-searchbox .ytSearchboxComponentAiSuggestionsContainer,\nbody.ytkit-hideAskAi yt-searchbox div:has(> .ytSearchboxComponentSuggestionsHeader),\nbody.ytkit-hideAskAi yt-searchbox .ytSuggestionComponentSuggestion:has(path[d^=\"M19 0a5 5 0 01-5 5\"]),\nbody.ytkit-hideAskAi yt-searchbox .ytSuggestionComponentSuggestion:has(.ytSuggestionComponentAskHistorySubtitle),\nbody.ytkit-hideAskAi ytd-shorts button-view-model:has(path[d^=\"M12 2a1 1 0 00-1 1 8 8 0 01-8 8 1 1 0 000 2 8 8 0 018 8\"]),\nbody.ytkit-hideAskAi ytd-popup-container ytd-menu-service-item-renderer:has(path[d^=\"M12 2a1 1 0 00-1 1 8 8 0 01-8 8 1 1 0 000 2 8 8 0 018 8\"]),\nbody.ytkit-hideAskAi ytd-watch-metadata #flexible-item-buttons > conversational-ui-watch-metadata-button-view-model,\nbody.ytkit-hideAskAi ytd-watch-metadata #flexible-item-buttons > yt-button-view-model:has([is-ask-ai]),\nbody.ytkit-hideAskAi ytd-watch-metadata #flexible-item-buttons > yt-button-view-model:has([data-action=\"ask\"]),\nbody.ytkit-hideAskAi ytd-reel-shelf-renderer:has([is-ask-ai]) {\n    display: none !important;\n}\n\nbody.ytkit-hideGeminiButtons ytd-watch-metadata #flexible-item-buttons > yt-button-view-model:has([data-action=\"gemini\"]),\nbody.ytkit-hideGeminiButtons ytd-watch-metadata #flexible-item-buttons > button-view-model:has([data-action=\"gemini\"]),\nbody.ytkit-hideGeminiButtons ytd-engagement-panel-section-list-renderer[target-id*=\"gemini\" i],\nbody.ytkit-hideGeminiButtons ytd-engagement-panel-section-list-renderer[panel-target-id*=\"gemini\" i],\nbody.ytkit-hideGeminiButtons [data-gemini],\nbody.ytkit-hideGeminiButtons [data-ai-type=\"gemini\"] {\n    display: none !important;\n}\n\nbody.ytkit-hideAiSummary ytd-engagement-panel-section-list-renderer[target-id*=\"ai-summary\" i],\nbody.ytkit-hideAiSummary ytd-engagement-panel-section-list-renderer[target-id*=\"summary\" i],\nbody.ytkit-hideAiSummary ytd-engagement-panel-section-list-renderer[panel-target-id*=\"summary\" i],\nbody.ytkit-hideAiSummary ytd-ai-summary-renderer,\nbody.ytkit-hideAiSummary ytd-expandable-metadata-renderer[has-video-summary],\nbody.ytkit-hideAiSummary ytd-structured-description-content-renderer > #video-summary,\nbody.ytkit-hideAiSummary yt-live-chat-banner-renderer:has(yt-live-chat-banner-chat-summary-renderer),\nbody.ytkit-hideAiSummary [class*=\"ai-summary\" i],\nbody.ytkit-hideAiSummary [class*=\"aiSummary\"] {\n    display: none !important;\n}\n\nbody.ytkit-hideAiContextPanels ytd-info-panel-content-renderer:has([icon=\"info_outline\"]),\nbody.ytkit-hideAiContextPanels ytd-factoid-renderer,\nbody.ytkit-hideAiContextPanels ytd-engagement-panel-section-list-renderer[target-id*=\"context\" i],\nbody.ytkit-hideAiContextPanels ytd-engagement-panel-section-list-renderer[panel-target-id*=\"context\" i],\nbody.ytkit-hideAiContextPanels [data-panel-type=\"context\"],\nbody.ytkit-hideAiContextPanels [data-ai-surface=\"context\"] {\n    display: none !important;\n}\n\n/* hideVoiceSearch */\nbody.ytkit-hideVoiceSearch #voice-search-button { display: none !important; }\n\n/* hideMiniPlayer */\nbody.ytkit-hideMiniPlayer ytd-miniplayer { display: none !important; }\n\n/* ─────────────────────────────────────────────────────────────────────\n * Compact Clean UI preset (owner preferences, opt-in since v4.46.2)\n *\n * Previously maintained as external Stylebot + uBlock element-hiding\n * rules, then inlined unconditionally in v3.16.0. They are now gated\n * behind the `cleanUiPreset` setting (default OFF): ytkit.js adds\n * `html.ytkit-clean-ui` when the feature is enabled, exactly as the\n * v3.16.0 comment prescribed. A clean install keeps the panel search,\n * category headers (incl. their Enable-all switches), nav counts, and —\n * critically — the global toast notifications (the product's only\n * feedback + Undo surface) fully visible.\n * ──────────────────────────────────────────────────────────────────── */\n\n/* Settings panel: remove decorative / redundant chrome ───────────────── */\nhtml.ytkit-clean-ui .ytkit-brand-intro,\nhtml.ytkit-clean-ui .ytkit-brand-badges,\nhtml.ytkit-clean-ui .ytkit-search-container,\nhtml.ytkit-clean-ui .ytkit-pane-header,\nhtml.ytkit-clean-ui .ytkit-nav-count,\nhtml.ytkit-clean-ui .ytkit-shortcut,\nhtml.ytkit-clean-ui .ytkit-version {\n    display: none !important;\n}\n\n/* Settings panel: compress the left nav list.\n * Tight margins/padding on the buttons reclaim vertical room so more\n * feature toggles fit in the viewport at once. */\nhtml.ytkit-clean-ui button.ytkit-nav-btn {\n    margin: 0 !important;\n    padding: 0 !important;\n}\nhtml.ytkit-clean-ui div.ytkit-nav-list {\n    margin: -10px 0 !important;\n    padding: 0 !important;\n}\n\n/* Settings panel: suppress the global toast notifications.\n * Feedback is still visible in the diagnosticLog and inline status\n * banners; removing the floating toast keeps the UI quieter. */\nhtml.ytkit-clean-ui div.ytkit-global-toast {\n    display: none !important;\n}\n\n/* Subscriptions page: hide the \"resume load\" banner. */\nhtml.ytkit-clean-ui div.ytkit-subs-load-banner {\n    display: none !important;\n}\n\n/* Watch page: bump the channel/video-owner row down slightly so the\n * collapsed header (without the avatar image) doesn't crowd the title.\n * Pairs with the avatar hide below, so it shares the same\n * restore-native-ui opt-out guard rather than the clean-ui preset. */\nhtml:not(.ytkit-restore-native-ui) ytd-video-owner-renderer.style-scope.ytd-watch-metadata {\n    margin-top: 10px !important;\n}\n\n/* YouTube page chrome: remove skeleton / loading placeholders and\n * the \"For You\" / \"Breaking News\" / \"Shorts\" rich-section shelves.\n *\n * These (and the avatar hides below) are the author's canonical UX\n * defaults, applied at document_start so there is no flash before the\n * content script runs. They are now OPT-OUT: the \"Restore Native YouTube\n * UI\" feature adds `html.ytkit-restore-native-ui`, which the\n * `html:not(.ytkit-restore-native-ui)` guard below disables so YouTube's\n * own styling applies cleanly (no display:revert guesswork). The default\n * — class absent — keeps the rules active with zero FOUC. */\nhtml:not(.ytkit-restore-native-ui) ytd-ghost-grid-renderer.style-scope.ytd-continuation-item-renderer,\nhtml:not(.ytkit-restore-native-ui) div.style-scope.ytd-rich-section-renderer,\nhtml:not(.ytkit-restore-native-ui) ytd-rich-section-renderer.style-scope.ytd-rich-grid-renderer {\n    display: none !important;\n}\n\n/* The grid's continuation renderer is the infinite-scroll trigger: YouTube\n * loads the next page when an IntersectionObserver sees it. display:none\n * gives it no box, so channel /videos grids stopped at the first 30 videos.\n * Hiding the spinner keeps the box, and the observer still fires. */\nhtml:not(.ytkit-restore-native-ui) ytd-continuation-item-renderer.style-scope.ytd-rich-grid-renderer {\n    visibility: hidden !important;\n}\n\n/* Hide Home Feed. core/early-switches.js puts the class on <html> as soon as\n * storage answers, so neither the loading placeholder nor the feed paints\n * first. The feature's own line stays, and its button adds the second class.\n * The sidebar's placeholder sits beside #home-container-skeleton. */\nhtml.ytkit-hide-home-feed:not(.ytkit-show-home-feed) ytd-browse[page-subtype=\"home\"] > :not(.ytkit-home-note),\nhtml.ytkit-hide-home-feed:not(.ytkit-show-home-feed) #home-container-skeleton {\n    display: none !important;\n}\n\n/* YouTube avatars: hide the IMG element inside yt-img-shadow wrappers,\n * which collapses channel/comment avatars site-wide. The more specific\n * watch-page owner-row avatar is handled by the same rule. Opt-out via\n * the `html.ytkit-restore-native-ui` guard (see above). The signed-in\n * account button keeps its picture: hiding it left an empty outlined\n * square in the masthead (#51); `hideOwnAvatar` removes that button.\n * Product pictures use the same wrapper and aren't avatars, so the merch\n * shelf and the Products panel keep theirs. */\nhtml:not(.ytkit-restore-native-ui) img.style-scope.yt-img-shadow:not(ytd-topbar-menu-button-renderer img):not(ytd-product-list-item-renderer img):not(ytd-merch-shelf-item-renderer img),\nhtml:not(.ytkit-restore-native-ui) yt-img-shadow.style-scope.ytd-video-owner-renderer.no-transition {\n    display: none !important;\n}\n\n/* Note: the upstream Stylebot rule\n *   a.yt-simple-endpoint.style-scope.yt-formatted-string { margin-bottom: -px; }\n * was omitted because `-px` is not a valid CSS length. If a specific\n * negative margin is wanted, replace with e.g. `margin-bottom: -4px`.\n */\n\n/* ─────────────────────────────────────────────────────────────────────\n * Motion accessibility — global, always-injected coverage.\n *\n * Disables the Astra entrance animations (install prompt, download\n * progress panel, download options popup) and the What's New badge\n * pulse when the OS asks for reduced motion. `!important` is required:\n * the badge animation is applied via an inline style, and stylesheet\n * !important declarations win over non-important inline styles.\n * ──────────────────────────────────────────────────────────────────── */\n@media (prefers-reduced-motion: reduce) {\n    #ytkit-mediadl-install-prompt,\n    .ytkit-dl-progress,\n    .ytkit-dl-popup {\n        animation: none !important;\n    }\n}\n",
		"liveChat": "/* Generated from premiumLiveChat in extension/ytkit.js. Run npm run generate:live-chat-css after editing that source. */\n/* Parent-page shell: theme-var driven (dark fallbacks) so\n   the frame around the chat follows light YouTube like its\n   native siblings; the iframe interior keeps the premium\n   dark aesthetic on purpose. */\nhtml:not(.ytkit-split-active) ytd-live-chat-frame#chat,\nhtml:not(.ytkit-split-active) ytd-live-chat-frame:not([collapsed]),\nhtml:not(.ytkit-split-active) #chat.ytd-live-chat-frame {\n    position: relative;\n    border-radius: 12px !important;\n    overflow: hidden !important;\n    border: 1px solid var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255,255,255,0.08))) !important;\n    background: var(--yt-sys-color-baseline--menu-background, var(--yt-spec-menu-background, #0d1119)) !important;\n    box-shadow: 0 28px 80px rgba(2,6,12,0.42) !important;\n    isolation: isolate;\n}\nhtml:not(.ytkit-split-active) ytd-live-chat-frame#chat > iframe,\nhtml:not(.ytkit-split-active) ytd-live-chat-frame > iframe,\nhtml:not(.ytkit-split-active) #chat.ytd-live-chat-frame > iframe {\n    border: none !important;\n    border-radius: inherit !important;\n    background: transparent !important;\n}\nhtml:not(.ytkit-split-active) ytd-live-chat-frame #show-hide-button,\nhtml:not(.ytkit-split-active) #chat #show-hide-button {\n    border-top: 1px solid var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255,255,255,0.08))) !important;\n    background: var(--yt-sys-color-baseline--menu-background, var(--yt-spec-menu-background, #0d1119)) !important;\n    backdrop-filter: none;\n}\n\nhtml[data-ytkit-livechat-premium],\nhtml[data-ytkit-livechat-premium] body {\n    color-scheme: dark;\n    background: #07101b !important;\n    --ytkit-livechat-panel: rgba(15,20,30,0.86);\n    --ytkit-livechat-panel-strong: rgba(18,24,35,0.94);\n    --ytkit-livechat-surface: rgba(255,255,255,0.04);\n    --ytkit-livechat-surface-hover: rgba(255,255,255,0.065);\n    --ytkit-livechat-border: rgba(255,255,255,0.09);\n    --ytkit-livechat-border-strong: rgba(255,255,255,0.14);\n    --ytkit-livechat-text: rgba(248,250,252,0.96);\n    --ytkit-livechat-muted: rgba(148,163,184,0.86);\n    --ytkit-livechat-soft: rgba(148,163,184,0.58);\n    --ytkit-livechat-accent: #f59e0b;\n    --yt-live-chat-background-color: transparent;\n    --yt-live-chat-secondary-background-color: transparent;\n    --yt-live-chat-primary-text-color: var(--ytkit-livechat-text);\n    --yt-live-chat-secondary-text-color: var(--ytkit-livechat-muted);\n    --yt-live-chat-tertiary-text-color: var(--ytkit-livechat-soft);\n}\nhtml[data-ytkit-livechat-premium] #chat-messages,\nhtml[data-ytkit-livechat-premium] yt-live-chat-renderer,\nhtml[data-ytkit-livechat-premium] #content-pages,\nhtml[data-ytkit-livechat-premium] yt-live-chat-item-list-renderer #items {\n    background: transparent !important;\n}\nhtml[data-ytkit-livechat-premium] #chat-messages { padding: 12px 12px 0; }\nhtml[data-ytkit-livechat-premium] yt-live-chat-item-list-renderer #items { padding: 2px 2px 28px !important; }\n\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer {\n    position: sticky;\n    top: 0;\n    z-index: 5;\n    margin: 0 0 12px;\n    padding: 14px 16px !important;\n    border: 1px solid var(--ytkit-livechat-border);\n    border-radius: 12px;\n    background: #0d1928 !important;\n    box-shadow: none;\n    backdrop-filter: none;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #primary-content {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    min-width: 0;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #title {\n    font-size: 20px;\n    font-weight: 700;\n    letter-spacing: 0;\n    color: var(--ytkit-livechat-text);\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #view-selector { margin-inline-start: auto; }\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer tp-yt-paper-button#label,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #viewer-leaderboard-entry-point button,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #action-buttons button,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #live-chat-header-context-menu button,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #close-button button {\n    min-height: 36px !important;\n    border-radius: 6px !important;\n    border: 1px solid rgba(255,255,255,0.08) !important;\n    background: rgba(255,255,255,0.045) !important;\n    color: var(--ytkit-livechat-text) !important;\n    box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);\n    backdrop-filter: none;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer tp-yt-paper-button#label:hover,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #viewer-leaderboard-entry-point button:hover,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #action-buttons button:hover,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #live-chat-header-context-menu button:hover,\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer #close-button button:hover {\n    border-color: rgba(245,158,11,0.24) !important;\n    background: rgba(255,255,255,0.08) !important;\n}\n/* The chat stays dark in YouTube's light theme, and the\n   dropdown's label and arrow take YouTube's light text\n   color from inside the button unless told otherwise. */\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer tp-yt-paper-button#label :is(#label-text, yt-icon) {\n    color: var(--ytkit-livechat-text) !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-header-renderer :is(tp-yt-paper-button#label, button):focus-visible,\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-renderer :is(a, button):focus-visible {\n    outline: 2px solid var(--ytkit-livechat-accent) !important;\n    outline-offset: 2px !important;\n}\n\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-membership-item-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-viewer-engagement-message-renderer {\n    animation: ytkit-livechat-fade-in 0.24s cubic-bezier(0.2,0.8,0.2,1) both;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer {\n    position: relative !important;\n    display: flex !important;\n    align-items: flex-start !important;\n    gap: 12px !important;\n    min-height: 0 !important;\n    margin: 0 0 10px !important;\n    padding: 10px 48px 10px 12px !important;\n    border-radius: 8px !important;\n    border: 1px solid var(--ytkit-livechat-border) !important;\n    background: #0d1928 !important;\n    box-shadow: none;\n    backdrop-filter: none;\n    overflow: visible !important;\n    transition: border-color 160ms ease, background 160ms ease, transform 160ms ease;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer:hover,\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer:focus-within {\n    border-color: rgba(245,158,11,0.2) !important;\n    background: #122238 !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[author-is-owner] {\n    border-color: rgba(245,158,11,0.24) !important;\n    background: rgba(245,158,11,0.10) !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-missing=\"1\"] {\n    padding-inline-start: 60px !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-fallback=\"1\"]::before,\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-missing=\"1\"]::before {\n    content: attr(data-ytkit-author-initial);\n    position: absolute;\n    top: 10px;\n    inset-inline-start: 12px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    width: 36px;\n    height: 36px;\n    border-radius: 8px;\n    border: 1px solid rgba(255,255,255,0.1);\n    background: #f59e0b;\n    color: rgba(8,11,16,0.92);\n    font-size: 15px;\n    font-weight: 800;\n    line-height: 1;\n    box-shadow: 0 10px 20px rgba(0,0,0,0.28);\n}\nhtml[data-ytkit-livechat-premium] #author-photo.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-img-shadow#author-photo.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] img#author-photo.yt-live-chat-text-message-renderer {\n    display: block !important;\n    visibility: visible !important;\n    opacity: 1 !important;\n    flex: 0 0 36px !important;\n    width: 36px !important;\n    height: 36px !important;\n    min-width: 36px !important;\n    min-height: 36px !important;\n    margin: 0 !important;\n    border-radius: 12px !important;\n    border: 1px solid rgba(255,255,255,0.1);\n    background:\n        linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.025)),\n        rgba(10,14,21,0.86) !important;\n    box-shadow: 0 10px 20px rgba(0,0,0,0.28);\n    object-fit: cover !important;\n    overflow: hidden !important;\n}\nhtml[data-ytkit-livechat-premium] #author-photo.yt-live-chat-text-message-renderer img,\nhtml[data-ytkit-livechat-premium] yt-img-shadow#author-photo.yt-live-chat-text-message-renderer img,\nhtml[data-ytkit-livechat-premium] img#author-photo.yt-live-chat-text-message-renderer {\n    display: block !important;\n    visibility: visible !important;\n    opacity: 1 !important;\n    width: 100% !important;\n    height: 100% !important;\n    min-width: 100% !important;\n    min-height: 100% !important;\n    border-radius: inherit !important;\n    object-fit: cover !important;\n    filter: none !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-fallback=\"1\"] #author-photo.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-fallback=\"1\"] yt-img-shadow#author-photo.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[data-ytkit-livechat-avatar-fallback=\"1\"] img#author-photo.yt-live-chat-text-message-renderer {\n    opacity: 0.18 !important;\n}\nhtml[data-ytkit-livechat-premium] #timestamp.yt-live-chat-text-message-renderer {\n    flex: 0 0 auto !important;\n    margin: 0 10px 0 0 !important;\n    color: var(--ytkit-livechat-muted) !important;\n    font-size: 10px !important;\n    font-weight: 700;\n    letter-spacing: 0.12em;\n    text-transform: uppercase;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-author-chip.yt-live-chat-text-message-renderer {\n    flex: 0 1 auto !important;\n    min-width: 0 !important;\n    max-width: 42% !important;\n    margin: 1px 8px 0 0 !important;\n}\nhtml[data-ytkit-livechat-premium] #author-name.yt-live-chat-author-chip {\n    color: var(--ytkit-livechat-text) !important;\n    font-size: 13px !important;\n    font-weight: 700 !important;\n    letter-spacing: 0 !important;\n    white-space: nowrap !important;\n    overflow: hidden !important;\n    text-overflow: ellipsis !important;\n}\nhtml[data-ytkit-livechat-premium] #author-name.member.yt-live-chat-author-chip { color: #86efac !important; }\nhtml[data-ytkit-livechat-premium] #author-name.moderator.yt-live-chat-author-chip { color: #7dd3fc !important; }\nhtml[data-ytkit-livechat-premium] #author-name.owner.yt-live-chat-author-chip,\nhtml[data-ytkit-livechat-premium] yt-live-chat-author-chip[is-highlighted] #author-name.owner.yt-live-chat-author-chip {\n    padding: 4px 10px !important;\n    border-radius: 6px !important;\n    background: #f59e0b !important;\n    color: #16181d !important;\n}\nhtml[data-ytkit-livechat-premium] #chip-badges.yt-live-chat-author-chip:empty,\nhtml[data-ytkit-livechat-premium] #chat-badges.yt-live-chat-author-chip:empty { display: none !important; }\nhtml[data-ytkit-livechat-premium] #message.yt-live-chat-text-message-renderer {\n    flex: 1 1 auto !important;\n    min-width: 0 !important;\n    margin-top: 1px !important;\n    color: rgba(241,245,249,0.96) !important;\n    font-size: 15px !important;\n    line-height: 1.5 !important;\n    overflow-wrap: anywhere !important;\n}\nhtml[data-ytkit-livechat-premium] #message.yt-live-chat-text-message-renderer a,\nhtml[data-ytkit-livechat-premium] #show-original.yt-live-chat-text-message-renderer { color: var(--ytkit-livechat-accent) !important; }\nhtml[data-ytkit-livechat-premium] #menu.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] #menu.yt-live-chat-paid-message-renderer {\n    top: 10px !important;\n    inset-inline-end: 10px !important;\n    bottom: auto !important;\n    transform: none !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer[use-opacity-for-context-menu-visibility] #menu.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-paid-message-renderer[use-opacity-for-context-menu-visibility] #menu.yt-live-chat-paid-message-renderer {\n    opacity: 0;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer:hover #menu.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer:focus-within #menu.yt-live-chat-text-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-paid-message-renderer:hover #menu.yt-live-chat-paid-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-paid-message-renderer:focus-within #menu.yt-live-chat-paid-message-renderer {\n    opacity: 1 !important;\n}\nhtml[data-ytkit-livechat-premium] #menu-button button,\nhtml[data-ytkit-livechat-premium] #menu.yt-live-chat-text-message-renderer button,\nhtml[data-ytkit-livechat-premium] #menu.yt-live-chat-paid-message-renderer button {\n    width: 30px;\n    height: 30px;\n    border-radius: 6px;\n    border: 1px solid rgba(255,255,255,0.08);\n    background: rgba(7,10,16,0.72);\n    color: var(--ytkit-livechat-muted);\n}\n\nhtml[data-ytkit-livechat-premium] #card.yt-live-chat-paid-message-renderer,\nhtml[data-ytkit-livechat-premium] #card.yt-live-chat-paid-sticker-renderer,\nhtml[data-ytkit-livechat-premium] #card.yt-live-chat-membership-item-renderer {\n    border-radius: 8px !important;\n    border: 1px solid rgba(255,255,255,0.14);\n    box-shadow: none;\n    overflow: hidden;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-viewer-engagement-message-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-banner-renderer,\nhtml[data-ytkit-livechat-premium] yt-live-chat-item-bumper-view-model {\n    margin: 10px 0 !important;\n    padding: 12px 14px !important;\n    border-radius: 8px !important;\n    border: 1px solid var(--ytkit-livechat-border);\n    background: #122238 !important;\n    color: var(--ytkit-livechat-muted) !important;\n}\n\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-input-renderer {\n    position: sticky;\n    bottom: 0;\n    z-index: 5;\n    margin-top: 4px;\n    padding: 16px 14px 18px !important;\n    border-top: 1px solid var(--ytkit-livechat-border);\n    background: #07101b !important;\n    backdrop-filter: none;\n}\nhtml[data-ytkit-livechat-premium] #input-container.yt-live-chat-message-input-renderer {\n    min-height: 44px !important;\n    border-radius: 8px !important;\n    border: 1px solid rgba(255,255,255,0.08);\n    background: rgba(15,20,28,0.84) !important;\n    box-shadow: none;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-input-renderer:focus-within #input-container.yt-live-chat-message-input-renderer {\n    border-color: rgba(245,158,11,0.28);\n    background: rgba(18,24,33,0.96) !important;\n    box-shadow: inset 0 1px 0 rgba(255,255,255,0.05), 0 0 0 4px rgba(245,158,11,0.08), 0 18px 40px rgba(2,6,12,0.3);\n}\nhtml[data-ytkit-livechat-premium] #emoji-picker-button.yt-live-chat-message-input-renderer button,\nhtml[data-ytkit-livechat-premium] #picker-buttons.yt-live-chat-message-input-renderer yt-icon-button button {\n    width: 34px;\n    height: 34px;\n    border-radius: 6px;\n    background: rgba(255,255,255,0.04);\n    color: var(--ytkit-livechat-muted);\n}\nhtml[data-ytkit-livechat-premium] #send-button.yt-live-chat-message-input-renderer > .yt-live-chat-message-input-renderer {\n    min-width: 38px;\n    height: 38px;\n    border-radius: 6px !important;\n    background: #f59e0b !important;\n    color: #14181f !important;\n    box-shadow: none;\n}\nhtml[data-ytkit-livechat-premium] #send-button.yt-live-chat-message-input-renderer > .yt-live-chat-message-input-renderer[disabled] {\n    background: rgba(255,255,255,0.05) !important;\n    color: var(--ytkit-livechat-soft) !important;\n    box-shadow: none;\n}\n\n/* Whatever else YouTube puts in the input panel, its sign-in prompt\n   first. Those colors come from the sheet it serves for the page's\n   theme, so on a light page the prompt stayed white in the dark chat. */\nhtml[data-ytkit-livechat-premium] #input-panel > * {\n    border-top: 1px solid var(--ytkit-livechat-border);\n    background: #07101b !important;\n    color: var(--ytkit-livechat-muted) !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-renderer #subtext {\n    color: var(--ytkit-livechat-muted) !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-renderer :is(a, button) {\n    background: rgba(255,255,255,0.08) !important;\n    color: var(--ytkit-livechat-text) !important;\n}\nhtml[data-ytkit-livechat-premium] yt-live-chat-message-renderer :is(a, button):is(:hover, :focus-visible) {\n    background: rgba(255,255,255,0.14) !important;\n}\n\nhtml[data-ytkit-livechat-premium] ::-webkit-scrollbar { width: 10px; }\nhtml[data-ytkit-livechat-premium] ::-webkit-scrollbar-track { background: transparent; }\nhtml[data-ytkit-livechat-premium] ::-webkit-scrollbar-thumb {\n    border-radius: 10px;\n    border: 2px solid transparent;\n    background: rgba(148,163,184,0.28);\n    background-clip: padding-box;\n}\nhtml[data-ytkit-livechat-premium] ::-webkit-scrollbar-thumb:hover {\n    background: rgba(245,158,11,0.34);\n    background-clip: padding-box;\n}\n\n@keyframes ytkit-livechat-fade-in {\n    from { opacity: 0; transform: translateY(8px); }\n    to { opacity: 1; transform: translateY(0); }\n}\n\n@media (prefers-reduced-motion: reduce) {\n    html[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer,\n    html[data-ytkit-livechat-premium] yt-live-chat-membership-item-renderer,\n    html[data-ytkit-livechat-premium] yt-live-chat-viewer-engagement-message-renderer {\n        animation: none !important;\n    }\n}\n\n/* This restyle paints ~50 chat selectors with hard-coded\n   rgba backgrounds, borders and text colours. In forced-colors\n   mode those are ignored for colour but the layering still\n   reads as flat, and any focusable chat control inherits a\n   box-shadow ring that is never painted. Hand every surface\n   back to the system palette and give focus a real outline. */\n@media (forced-colors: active) {\n    html[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer,\n    html[data-ytkit-livechat-premium] yt-live-chat-membership-item-renderer,\n    html[data-ytkit-livechat-premium] yt-live-chat-paid-message-renderer,\n    html[data-ytkit-livechat-premium] yt-live-chat-viewer-engagement-message-renderer {\n        background: Canvas !important;\n        color: CanvasText !important;\n        border: 1px solid CanvasText !important;\n        forced-color-adjust: none;\n    }\n\n    html[data-ytkit-livechat-premium] yt-live-chat-text-message-renderer a,\n    html[data-ytkit-livechat-premium] #author-name {\n        color: LinkText !important;\n    }\n\n    html[data-ytkit-livechat-premium] *:focus-visible {\n        outline: 2px solid Highlight !important;\n        outline-offset: 2px;\n        box-shadow: none !important;\n    }\n}\n"
	},
	"assets": {
		"icons/32.png": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAACxIAAAsSAdLdfvwAAAfGSURBVFhH1Zd5VFTXHcfHpjYxLiggM8zC7DOCHBWpSmIbehJkdIbZZ95D7alGAhqRZWSRRRgEQUTEqEgUVEBk19j2VG2ruEQ0xEhiYyUVU42aSoxLtC6oMPfb84AoPtMYoz09+Zxzz5k/fr/f/dzfvffNexzOT5QBUX8MfHl+g9+Q+Q3BQxL+MmawvcH+Ajvof4K1UTN65p9070bt0TXF7tceSG7WHsg4ot2/+Ihui61qqh87/rkSWhbqbnzP2DRztwlRTUbEHzIgtUWP7FY94pr0CMie1hATo3iRnffcmFKl/61xu7lr5m4zovYaSfz7BpLWYiDZrXqi3RSGiKQJ1/cl8YLZec+F4OLgISHVlr8ad1gxc6eZRO41EaYD6UcNWLhfTyZlTiFbEhVoTuRvhJPzM3b+M/NqmVH7eo3ttmGHFTN2Wkhkkwnxh4xI/9BAwirCSHj8RLIvQYgPFvI7PnaMHMvOfyYCNwQODNpsqX29zg7DDhum77LgrSYz4ptNiDtoRIBTQ9bEqUmzQ4DWRCFOJPLz2TWeiYC1pldeqaSuvlFPwfCejUzfaSURey0k7rAZxmoD0cRNJn92iMjhhUJyPEmIfyTzT5+K95Kx6/xYBgSst657dQuNHoHf2xG+y4qIJgvm7TdjTI4WWbGj8b5DgJYEITmRLMI/U0U4n8JPZBf6UfgW6UcHlFFfTq6iEfKtwG4bIvZZYag3Y1Lcb7DDIUFzghDHkkTkZKqInF3sg44MYWuHk+vFrvfU+BZbl4zfFI4egQZGgAK9y05m7bFhdL6h683o8ef2LxS6jiSJ8EmKDzm12Iecd4pxKVvcdS1b8Dt2vadCXmgU+a2jPgvcHI5fbe0V0PcJGBot8IzXnk6OVs84mCj8+ugiH5xIF5PPnWLyZZaEXMmV4EaueM8l58gh7Lo/GOVKywL/d2kyoTwcv66mMaVPgNplR0CREcPmalYdi+IMPJQsqGtN80Fbpph8sURCOnIk5NoyCW4WSG7fWi7Wsuv+IITOUHfVanvLmA3hmFgejtcYgUYK+j9Q0Dba4J2su+r+VkgQE/tBEt9wPF3UeXqJBBdypORSnpR8ky8ltwul6CyS1GIDZyC7/hMR55mmq9ZQ98eWMgJ0j0Bon8D4NSYMf3tao5/d7xdM7LGoEW4nMkQHz+RIcDFXSq7kS8mNAhnpLJLh3jvSK/dXSiey638v3s6wl6UrbLt914VjXFk4JlXQeK2GRug2GpoGO/hp+rtuc6eY++e0Z/DnncuVuL5eLsP1FTLcXslMLkdXMTOk7/SPfSKiHFOorMh+y3cdjYAyGkEVNIL7BH5ZYoFbtLbZbVbw8P457U6BsCNX0vbNChn+XSgnd1bJyf21crhKFOher/ji7lqpqn/8f8cZ/HNRnqVKvoqGH0uAeRBJnAYMmxu6gJ3GcDlPvORmoQydq+S4t4ZZuYK41itANirRXSpPY8d/J7yMsAmifNvlxwRqaUwss4KbpCOiRaHZnO/4x2uP5DluLJO67q/ubX13iYK4ShUE5Uq4yuXHUSzmsXMeg5tlWSUqoKDoJ9B7Bigoco2Em6yFzDnt1uhcTXJgVGDP6WauYst07oKPLNyrHck+6O5pvRykVAGySQlUKkEqld3dm6Vz2PM9gmeSTumVYzv7UIDCuFIaQZU0Jmy0gZuigyBNSxQ5Wviv0HaOK9IsdS5SSw5F8go+nO3d+XG4N07NEZD7q2Ug6+UgGxVAhRKoUgHVKri2yPaRKvdh7Hkf4JFuSuHmUmAEvt0CRmBSJQ1lgQmeSVqIMrREuVRL/At1CF4ZcrciRXbmcDTf1RrFx6ez+aRtJp/cyJEAZQpgswKoUgI1KqBODVKtvNNVJTGw5+3BK1bP9XDajvP6CTC3gBEIKLWDm6onXot0xCdTB1WeDv7Lp34yIzco4kAir6bF4X3vbwsE+GyugLTP5pOLcSJm73tXX60C6tVAoxqoV8FVI9+Ght7nxyO4pZjf9Myiunm5NEQFdK9AMY2xpTQUBRa4J4QRXmoYfDJ0XYqsabW+i0OUTN4Rh3DQR7HciE/jvNtPxwhwbp4AFyIFzEOIoLK39WgYBWwfBWxTg9Qrr5GtPpMfmdxjjmHoiFRrk+cSCr0deCjgX0KBm2aER2IYeIu0X4lSNAu5CVMGP1KAw+GceNvd90wsf+u/YgV3v5onwPXFYkLKVcBW9UOB7cxvJVy1snXgcAY8SB7qMGrd0m13PLIocJdSEC6nICuiMaqYhrzAiuGOMHg4tId4jpDvfeM9O0v8Ukccf87lOH77tXghukqYM6AG6pjV90k0quCqk10glWLf3qyYqS8OTbLUuqVT8HD2CeRTkK2koF5NgZtquDksWlM0cn7wk+9wH1dieH5XY/jVd/LE91CpBmqYiX0fCKBege6tEmdP8OBYnf/QJNtFRsA9k4JXDgVBPgVpIQVpgeXvI2I0FMfOeerPrvM24aBbmcKI7jL55z3bUN/XhT4BV7XkKCkTunOGxEwdOSzBXO6WYm0bnm45OTLTcpKfYzkmzjMXKHJMcnbhp+VeidDftVlR6qpWHXfVqdpcdfI2V7WsrWuLzzKyuu8rSmgLGuQZqfH2iA7hM4Mf/YYHu9CzADvnBVIi8yIVQgEzbq338YaT8/hV/H/wH+y7SsnuHLiqAAAAAElFTkSuQmCC",
		"assets/cat.gif": "data:image/gif;base64,R0lGODlhIgAVAKIHAL3/9/+Zmf8zmf/MmZmZmf+Z/wAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh/wtYTVAgRGF0YVhNUDw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuMy1jMDExIDY2LjE0NTY2MSwgMjAxMi8wMi8wNi0xNDo1NjoyNyAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iIHhtbG5zOnN0UmVmPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvc1R5cGUvUmVzb3VyY2VSZWYjIiB4bWxuczp4bXA9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC8iIHhtcE1NOk9yaWdpbmFsRG9jdW1lbnRJRD0ieG1wLmRpZDpDMkJBNjY5RTU1NEJFMzExOUM4QUM2MDAwNDQzRERBQyIgeG1wTU06RG9jdW1lbnRJRD0ieG1wLmRpZDpCREIzOEIzMzRCN0IxMUUzODhEQjgwOTYzMTgyNTE0QiIgeG1wTU06SW5zdGFuY2VJRD0ieG1wLmlpZDpCREIzOEIzMjRCN0IxMUUzODhEQjgwOTYzMTgyNTE0QiIgeG1wOkNyZWF0b3JUb29sPSJBZG9iZSBQaG90b3Nob3AgQ1M2IChXaW5kb3dzKSI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSJ4bXAuaWlkOkM1QkE2NjlFNTU0QkUzMTE5QzhBQzYwMDA0NDNEREFDIiBzdFJlZjpkb2N1bWVudElEPSJ4bXAuZGlkOkMyQkE2NjlFNTU0QkUzMTE5QzhBQzYwMDA0NDNEREFDIi8+IDwvcmRmOkRlc2NyaXB0aW9uPiA8L3JkZjpSREY+IDwveDp4bXBtZXRhPiA8P3hwYWNrZXQgZW5kPSJyIj8+Af/+/fz7+vn49/b19PPy8fDv7u3s6+rp6Ofm5eTj4uHg397d3Nva2djX1tXU09LR0M/OzczLysnIx8bFxMPCwcC/vr28u7q5uLe2tbSzsrGwr66trKuqqainpqWko6KhoJ+enZybmpmYl5aVlJOSkZCPjo2Mi4qJiIeGhYSDgoGAf359fHt6eXh3dnV0c3JxcG9ubWxramloZ2ZlZGNiYWBfXl1cW1pZWFdWVVRTUlFQT05NTEtKSUhHRkVEQ0JBQD8+PTw7Ojk4NzY1NDMyMTAvLi0sKyopKCcmJSQjIiEgHx4dHBsaGRgXFhUUExIREA8ODQwLCgkIBwYFBAMCAQAAIfkECQcABwAsAAAAACIAFQAAA6J4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93bqCA7f7TFaYoIFAMMwczB5EkTzJllEUttmIGoG5bfPBjDawD7CsJC67uWcv2CRov929C/q2ZpcBbYBmLGk6W1BRY4MUDnMvJEsBAXdlknk2fCeRk2iJliAijpBlEmigjR0plKSgpKWvEUheF4tUZqZID1RHjEe8PsDBBwkAIfkECQcABwAsAAAAACIAFQAAA6B4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93TqS40XiKSYgTLBgIBAMqE/zmQSaZEzns+jQ9pC/5dQJ0VIv5KMVWxqb36opxHrNvu9ptPfGbmsBbgSAeRdydCdjXWRPchQPh1hNAQF4TpM9NnwukpRyi5chGjqJEoSOIh0plaYsZBKvsCuNjY5ptElgDyFIuj6+vwcJACH5BAkHAAcALAAAAAAiABUAAAOfeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GKifWaddvNQAtszXYCxgR/Zy5jYTFeXmSDiIZGdQEBd06QSBQ5e4cEkE9nnZQaG2J4F4MSLx8rkqUSZBeurhlTUqsLsi60DpZxSWBJugcJACH5BAkHAAcALAAAAAAiABUAAAOgeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GuifWaddvNwMkZtmY7AWMEgGcKY2ExXl5khFMVc0Z1AQF3TpJShDl8iASST2efloV5JTyJFpgOch8dgW9KZxexshGNLqgLtbW0SXFwvaJfCQAh+QQJBwAHACwAAAAAIgAVAAADoXi63P7wmUmrnVGOzbvfRsYYXGGe6MmF4kEOaSGYMwq2LizHfDGwIlLPNKGZfi6gZmggEAy2iVPZEKZqzakq+1xUFFYe90lxTsHmim6HGpvf3eR7skYJ3PC5tyystc0AboFnVXQ9XFJTZIQOYUYFTQEBeWaSVF4bbCeRk1meBJYSL3WbaReMIxQfHXh6jaYXsbEQni6oaF21ERR7l0ksvA0JACH5BAkHAAcALAAAAAAiABUAAAOeeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMfFlA4hTITEMxkIBMOuADwmhzqeM6mashTCXKw2TVKQyKuTRSx2wegnNkyJ1ozpOFiMLqcEU8BZHx6NYW8nVlZefQ1tZgQBAXJIi1eHUTRwi0lhl48QL0sogxaGDhMlUo2gh14fHhcVmnOrrxNqrU9joX21Q0IUElm7DQkAIfkECQcABwAsAAAAACIAFQAAA6J4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93bqCA7f7TFaYoIFAMMwczB5EkTzJllEUttmIGoG5bfPBjDawD7CsJC67uWcv2CRov929C/q2ZpcBbYBmLGk6W1BRY4MUDnMvJEsBAXdlknk2fCeRk2iJliAijpBlEmigjR0plKSgpKWvEUheF4tUZqZID1RHjEe8PsDBBwkAIfkECQcABwAsAAAAACIAFQAAA6B4umv+MDpG6zEj682zsRaWFWRpltoHMuJZCCRseis7xG5eDGp93TqS40XiKSYgTLBgIBAMqE/zmQSaZEzns+jQ9pC/5dQJ0VIv5KMVWxqb36opxHrNvu9ptPfGbmsBbgSAeRdydCdjXWRPchQPh1hNAQF4TpM9NnwukpRyi5chGjqJEoSOIh0plaYsZBKvsCuNjY5ptElgDyFIuj6+vwcJACH5BAkHAAcALAAAAAAiABUAAAOfeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GKifWaddvNQAtszXYCxgR/Zy5jYTFeXmSDiIZGdQEBd06QSBQ5e4cEkE9nnZQaG2J4F4MSLx8rkqUSZBeurhlTUqsLsi60DpZxSWBJugcJACH5BAkHAAcALAAAAAAiABUAAAOgeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMd8MbAiUu802flYGIhwaCAQDKpQ86nUoWqF6dP00wIby572SXE6vyMrlmhuu9GuifWaddvNwMkZtmY7AWMEgGcKY2ExXl5khFMVc0Z1AQF3TpJShDl8iASST2efloV5JTyJFpgOch8dgW9KZxexshGNLqgLtbW0SXFwvaJfCQAh+QQJBwAHACwAAAAAIgAVAAADoXi63P7wmUmrnVGOzbvfRsYYXGGe6MmF4kEOaSGYMwq2LizHfDGwIlLPNKGZfi6gZmggEAy2iVPZEKZqzakq+1xUFFYe90lxTsHmim6HGpvf3eR7skYJ3PC5tyystc0AboFnVXQ9XFJTZIQOYUYFTQEBeWaSVF4bbCeRk1meBJYSL3WbaReMIxQfHXh6jaYXsbEQni6oaF21ERR7l0ksvA0JACH5BAkHAAcALAAAAAAiABUAAAOeeLrc/vCZSaudUY7Nu99GxhhcYZ7oyYXiQQ5pIZgzCrYuLMfFlA4hTITEMxkIBMOuADwmhzqeM6mashTCXKw2TVKQyKuTRSx2wegnNkyJ1ozpOFiMLqcEU8BZHx6NYW8nVlZefQ1tZgQBAXJIi1eHUTRwi0lhl48QL0sogxaGDhMlUo2gh14fHhcVmnOrrxNqrU9joX21Q0IUElm7DQkAOw=="
	},
	"messages": {
		"abLoopTitle": "A-B Loop: Click=Set A, Click again=Set B, Click again=Clear",
		"advancedFiltersHint": "Use risk:, category:, scope:, or profile:. Spaces combine filters; commas match alternatives.",
		"advancedFiltersTitle": "Advanced filters",
		"ageRestrictedIframeTitle": "Age-restricted YouTube video",
		"aiAddKey": "Add a key",
		"aiAddKeyByHand": "Open Astra Deck from the browser toolbar to add the key.",
		"aiCopyOllamaOrigin": "Copy the setting",
		"aiCredentialDeleteFailed": "Credential could not be deleted.",
		"aiCredentialDeleted": "Credential deleted. This can't be undone, so re-enter the key to use it again.",
		"aiCredentialInputPlaceholder": "Paste your API key",
		"aiCredentialInputRequired": "Enter a credential to save.",
		"aiCredentialNewLabel": "New credential",
		"aiCredentialNote": "The stored value is never shown or included in settings exports.",
		"aiCredentialProviderLabel": "Provider",
		"aiCredentialRememberLabel": "Remember after browser restart",
		"aiCredentialReplaceBtn": "Replace credential",
		"aiCredentialSaveBtn": "Save credential",
		"aiCredentialSaveFailed": "Credential could not be saved.",
		"aiCredentialSaved": "Credential saved without exposing its value.",
		"aiCredentialStatusError": "Credential status unavailable.",
		"aiCredentialStatusNotConfigured": "Not configured",
		"aiCredentialStatusRemembered": "Configured · remembered",
		"aiCredentialStatusSession": "Configured · this session",
		"aiCredentialStatusUnavailable": "Status unavailable",
		"aiCredentialTitle": "Provider credential",
		"aiOllamaOriginCopied": "Copied. Restart Ollama after you set it.",
		"aiSummaryButtonTitle": "AI Summary (set the provider key in the Astra Deck toolbar popup, or the userscript manager menu)",
		"aiSummaryByoFallbackNotice": "Using your configured BYO-key provider instead.",
		"aiSummaryCalling": "Calling AI provider…",
		"aiSummaryCallingTruncated": "Calling AI provider with the first 120,000 transcript characters…",
		"aiSummaryCitationLabel": "Transcript citation",
		"aiSummaryClose": "Close AI summary",
		"aiSummaryCopied": "Summary copied with citations",
		"aiSummaryCopy": "Copy with citations",
		"aiSummaryDelete": "Delete",
		"aiSummaryDeleted": "Saved summary deleted",
		"aiSummaryDialogLabel": "AI video summary",
		"aiSummaryExport": "Export archive",
		"aiSummaryExported": "Saved summaries exported",
		"aiSummaryFailed": "Summary failed",
		"aiSummaryFetchingTranscript": "Fetching transcript…",
		"aiSummaryInvalid": "The saved summary is invalid and cannot be displayed.",
		"aiSummaryLibrary": "Saved summaries",
		"aiSummaryNoExport": "No saved summaries to export.",
		"aiSummaryNoSaved": "No saved summaries match this search.",
		"aiSummaryRestored": "Saved summary restored",
		"aiSummarySaveFailed": "Saving the summary failed. It may disappear after a reload.",
		"aiSummarySearchLabel": "Search saved summaries",
		"aiSummarySearchPlaceholder": "Search saved summaries…",
		"aiSummaryTitle": "AI Summary",
		"aiSummaryTldr": "TL;DR",
		"altFrontendOpenAriaTpl": "Open externally at {host}",
		"altFrontendOpenBtn": "Open externally",
		"alternativeFrontendTextFormat": "Use one full address that starts with https://.",
		"antiAdblockEvidenceTpl": "Selector: {selector} · Playback: {state}",
		"antiAdblockPauseAction": "Pause Astra ad blocking for 15 minutes",
		"antiAdblockPausedUntilTpl": "Astra ad blocking is paused until {time}.",
		"antiAdblockPlaybackAdvancing": "advancing",
		"antiAdblockPlaybackBlocked": "blocked",
		"antiAdblockPlaybackStalled": "stalled",
		"antiAdblockPlaybackUnknown": "unknown",
		"antiAdblockReloadHint": "Reload this YouTube tab to retry playback.",
		"antiAdblockResumeAction": "Resume Astra ad blocking",
		"antiAdblockResumed": "Astra ad blocking resumed.",
		"antiAdblockRulesPaused": "Astra ad blocking is temporarily paused.",
		"antiAdblockStateAdvancing": "YouTube showed an ad-block warning, but this video is still playing.",
		"antiAdblockStateBlocked": "YouTube showed an ad-block warning and playback appears blocked.",
		"antiAdblockStateStalled": "YouTube showed an ad-block warning and playback is stalled.",
		"antiAdblockStateUnknown": "YouTube showed an ad-block warning. Astra cannot confirm the playback state yet.",
		"antiAdblockTitle": "YouTube playback check",
		"antiTranslateChannelExceptionsTextFormat": "Use a channel ID that starts with UC, or a /channel/ link.",
		"astraContextCopyCardUrl": "Copy card URL",
		"astraContextCopyTimestamp": "Copy timestamp link",
		"astraContextCopyVideoUrl": "Copy video URL",
		"astraContextHideChannel": "Hide this channel",
		"astraContextMenuAria": "Astra actions",
		"astraContextOpenTranscript": "Open transcript",
		"audioOnlyActive": "Audio only",
		"audioOnlyLowest": "Audio mode · lowest quality",
		"audioOnlyUnavailable": "Audio-only unavailable",
		"autoDubbedAnnounceTpl": "Audio track is {track}; the original track may be available in the player settings.",
		"autoDubbedToastTpl": "Audio: YouTube selected {track}. Switch to Original in the player settings if preferred.",
		"autoDubbedTrackFallback": "an AI-dubbed track",
		"bisectAbort": "Stop and restore",
		"bisectAborted": "Bisect stopped. Your features are back on.",
		"bisectCopy": "Copy result",
		"bisectCopyDone": "Result copied. Nothing was sent anywhere.",
		"bisectCopyFail": "Could not copy the result.",
		"bisectCulpritTpl": "It is {feature}.",
		"bisectExpired": "An unfinished bisect expired. Your features are back on.",
		"bisectFailed": "The bisect could not continue. Check Settings.",
		"bisectIntro": "Switches your features off and back on in halves so you can narrow {count} of them down to one in about ten reloads. Your settings are restored when it finishes, when you stop it, and automatically if you walk away.",
		"bisectIntroCountUnknown": "Switches your features off and back on in halves until one is left, in about ten reloads. Your settings are restored when it finishes, when you stop it, and automatically if you walk away.",
		"bisectNo": "Gone",
		"bisectNoCulprit": "No single feature is responsible. Something outside Astra Deck, or a combination of features, is causing it.",
		"bisectNothingEnabled": "No features are switched on, so there is nothing to search.",
		"bisectReportCulpritTpl": "Astra Deck feature bisect: {feature}",
		"bisectReportNoCulprit": "Astra Deck feature bisect: no single feature is responsible",
		"bisectReportPageTpl": "Page: {page}",
		"bisectReportSearchedTplOne": "Searched {count} enabled feature in {steps}",
		"bisectReportSearchedTplOther": "Searched {count} enabled features in {steps}",
		"bisectReportStepsTplOne": "{count} step",
		"bisectReportStepsTplOther": "{count} steps",
		"bisectReportUnknown": "unknown",
		"bisectReportUnknownBrowser": "unknown browser",
		"bisectRestoreFailed": "Could not put your settings back. Open Settings and check them.",
		"bisectStart": "Start bisect",
		"bisectStartFailed": "Could not start: this browser profile will not save the bisect session.",
		"bisectStarted": "Reload YouTube, then answer below.",
		"bisectStepTpl": "Step {step} of about {total}. Reload YouTube, then answer: does the problem still happen?",
		"bisectTitle": "Find the feature that broke it",
		"bisectYes": "Still happens",
		"blockTubeImportDuplicateTplOne": "{count} already there",
		"blockTubeImportDuplicateTplOther": "{count} already there",
		"blockTubeImportInvalidTplOne": "{count} invalid",
		"blockTubeImportInvalidTplOther": "{count} invalid",
		"blockTubeImportNothingTpl": "{summary}. Nothing was changed.",
		"blockTubeImportOverLimitTplOne": "{count} over the limit",
		"blockTubeImportOverLimitTplOther": "{count} over the limit",
		"blockTubeImportSummaryTpl": "BlockTube backup: {summary}",
		"blockTubeImportTooLarge": "That BlockTube backup is over 8 MB, so nothing was imported.",
		"blockTubeImportUnsupportedTplOne": "{count} not supported",
		"blockTubeImportUnsupportedTplOther": "{count} not supported",
		"blockTubeImportValidTplOne": "{count} filter added",
		"blockTubeImportValidTplOther": "{count} filters added",
		"blockedWatchAllowOnce": "Allow once",
		"blockedWatchBack": "Back",
		"blockedWatchDescription": "This video is from a channel you blocked.",
		"blockedWatchTitle": "Blocked channel",
		"blockedWatchUnblock": "Unblock",
		"blockedWatchUnknownChannel": "Unknown channel",
		"brandName": "Astra Deck",
		"bufferTargetSecondsTpl": "{count}s",
		"bulkActionsAria": "Bulk card actions",
		"bulkAllow": "Allow",
		"bulkAllowedTpl": "Allowed {count} videos",
		"bulkCopiedTpl": "Copied {count} URLs",
		"bulkCopyUrls": "Copy URLs",
		"bulkDontRecommend": "Don’t recommend",
		"bulkDontRecommendTitleTpl": "Tell YouTube not to recommend these channels, up to {count} at a time. Astra hides the videos too.",
		"bulkExportLog": "Export log",
		"bulkExportLogTitle": "Save a list of what you did here as a JSON file on this computer.",
		"bulkExportedScrubTpl": "Batches exported: {count}",
		"bulkHiddenTpl": "Hidden {count} videos",
		"bulkHide": "Hide",
		"bulkNoScrubSessions": "Nothing to export yet.",
		"bulkNotInterested": "Not interested",
		"bulkNotInterestedTitleTpl": "Tell YouTube you're not interested, up to {count} at a time. Astra hides the videos too.",
		"bulkRestoredTpl": "Videos shown again: {count}. YouTube keeps what you told it.",
		"bulkSaveFailedTpl": "Couldn't save to {playlist}: {error}",
		"bulkSaveHasAllTpl": "{title} (has them all)",
		"bulkSaveListFailedTpl": "Couldn't load your playlists: {error}",
		"bulkSaveLoading": "Loading playlists",
		"bulkSaveNoPlaylists": "YouTube didn't list any playlists for this account.",
		"bulkSavePickerAria": "Your playlists",
		"bulkSaveToPlaylist": "Save to playlist",
		"bulkSaveToPlaylistTitleTpl": "Add the picked videos to one of your playlists, up to {count} at a time.",
		"bulkSavedTpl": "Videos saved to {playlist}: {count}",
		"bulkScrubCapTpl": " ({skipped} still picked, since it does {cap} at a time)",
		"bulkScrubDoneTpl": "Videos hidden: {count}. YouTube was told about {native}{capNote}",
		"bulkScrubPartialTpl": "YouTube's menu item wasn't found, so YouTube wasn't told. Videos hidden by Astra: {count}{capNote}",
		"bulkScrubRunning": "Still working on the last batch.",
		"bulkScrubSelectFirst": "Pick some videos first.",
		"bulkSelect": "Bulk Select",
		"bulkSelectedTpl": "{count} selected",
		"bulkUndoHides": "Undo hides",
		"captionFontSans": "Sans serif",
		"captionTimingEarlierButton": "A little earlier",
		"captionTimingEarlierTpl": "{time} earlier",
		"captionTimingInSync": "In sync",
		"captionTimingLaterButton": "A little later",
		"captionTimingLaterTpl": "{time} later",
		"captionTimingOffNote": "Turn captions on to see the change.",
		"captionTimingTitle": "Caption timing",
		"categoryMeta_accessibility_description": "Reduced motion, contrast, focus, and reading comfort.",
		"categoryMeta_accessibility_name": "Accessibility",
		"categoryMeta_accessibility_summary": "Motion, contrast & reading comfort",
		"categoryMeta_advanced_description": "Diagnostics, experiments, and power-user controls.",
		"categoryMeta_advanced_name": "Advanced",
		"categoryMeta_advanced_summary": "Power-user toggles & experimental controls",
		"categoryMeta_comments_description": "Readability, filtering, and focused comment threads.",
		"categoryMeta_comments_name": "Comments",
		"categoryMeta_comments_summary": "Readability, filtering & creator context",
		"categoryMeta_content_description": "What reaches your feeds, and what gets filtered out.",
		"categoryMeta_content_name": "Content",
		"categoryMeta_content_summary": "Hiding, filtering & what reaches your feeds",
		"categoryMeta_downloads_description": "Download quality, formats, and companion service.",
		"categoryMeta_downloads_name": "Downloads",
		"categoryMeta_downloads_summary": "Local yt-dlp downloads and server status",
		"categoryMeta_homeSubscriptions_description": "Layout and density for the home and subscription feeds.",
		"categoryMeta_homeSubscriptions_name": "Home / Subscriptions",
		"categoryMeta_homeSubscriptions_summary": "Feed layout, density & subscription views",
		"categoryMeta_integrations_description": "Handing video to other players and services you choose.",
		"categoryMeta_integrations_name": "Integrations",
		"categoryMeta_integrations_summary": "External players and third-party services",
		"categoryMeta_liveChat_description": "Filtering, spacing, and visibility for live streams.",
		"categoryMeta_liveChat_name": "Live Chat",
		"categoryMeta_liveChat_summary": "Filters, density & live viewing comfort",
		"categoryMeta_navigation_description": "The guide, the masthead, and moving around YouTube.",
		"categoryMeta_navigation_name": "Navigation",
		"categoryMeta_navigation_summary": "Guide, masthead & moving around the site",
		"categoryMeta_playback_description": "Resuming, looping, timing, and tab-aware playback.",
		"categoryMeta_playback_name": "Playback",
		"categoryMeta_playback_summary": "Speed, looping & tab-aware behavior",
		"categoryMeta_playlists_description": "The queue, Watch Later, and playlist management.",
		"categoryMeta_playlists_name": "Playlists",
		"categoryMeta_playlists_summary": "Queue, Watch Later & playlist tools",
		"categoryMeta_ratings_description": "Like and dislike counts, and community rating signal.",
		"categoryMeta_ratings_name": "Ratings",
		"categoryMeta_ratings_summary": "Likes, dislikes & community signal",
		"categoryMeta_research_description": "Transcripts, summaries, questions, and notes.",
		"categoryMeta_research_name": "Research",
		"categoryMeta_research_summary": "Transcripts, summaries & note taking",
		"categoryMeta_subscriptions_description": "Grouping, tagging, and managing the channels you follow.",
		"categoryMeta_subscriptions_name": "Subscriptions",
		"categoryMeta_subscriptions_summary": "Groups, tags & managing who you follow",
		"categoryMeta_theme_description": "Color, contrast, density, and custom appearance.",
		"categoryMeta_theme_name": "Theme",
		"categoryMeta_theme_summary": "Color, density & visual polish",
		"categoryMeta_videoPlayer_description": "Playback defaults, quality, and player behavior.",
		"categoryMeta_videoPlayer_name": "Video Player",
		"categoryMeta_videoPlayer_summary": "Layout, theater behavior & player chrome",
		"categoryMeta_watchPage_description": "Actions, utilities, and helpers for the watch page.",
		"categoryMeta_watchPage_name": "Watch Page",
		"categoryMeta_watchPage_summary": "Actions, utilities & page-level helpers",
		"channelAgePublishedOnTpl": "Published on {date}",
		"channelAgeScheduledForTpl": "Scheduled for {date}",
		"channelLengthSort_option": "Length",
		"channelPlayAllButton": "Play all",
		"channelSubCountTitleTpl": "Channel subscribers: {count}",
		"channelTabLive": "Live",
		"channelTabPlaylists": "Playlists",
		"channelTabPodcasts": "Podcasts",
		"channelTabPosts": "Posts",
		"channelTabVideos": "Videos",
		"chapterNavLastChapter": "Last chapter",
		"chapterNavNextTitle": "Next Chapter",
		"chapterNavPrevTitle": "Previous Chapter",
		"chapterSkippedToastTpl": "Skipped: \"{title}\"",
		"chaptersCopiedMarkdownTplOne": "{count} chapter copied as Markdown",
		"chaptersCopiedMarkdownTplOther": "{count} chapters copied as Markdown",
		"chaptersNoneFound": "No chapters found",
		"clearFilterAria": "Clear quick toggle filter",
		"clearFilterBtn": "Clear Filter",
		"clipboardWriteFailed": "Clipboard write failed",
		"closeBtnAria": "Close",
		"closeDashboard": "Close dashboard",
		"codecAuto": "Auto (YouTube decides)",
		"codecEfficient": "Power-efficient (ask this device)",
		"codecForceTpl": "Force {codec}",
		"colorThemeNone": "None (Default)",
		"commentBlockAlreadyTpl": "{author} is already blocked",
		"commentBlockMenuItemTpl": "Block {author}",
		"commentBlockToastTpl": "Blocked {author}. Their comments are hidden.",
		"commentBlockUndoneTpl": "Unblocked {author}",
		"commentBlockedAuthorsTextFormat": "Use an @handle, a channel ID or a channel link.",
		"commentCreatorBadge": "OP",
		"commentDraftButton": "Draft",
		"commentDraftButtonTitle": "Write up the words you typed. You still post it yourself.",
		"commentDraftChanged": "You changed the comment, so the draft wasn’t used.",
		"commentDraftEmpty": "Type a few words first, then press Draft.",
		"commentDraftFailed": "The draft didn’t work. Your words are still here.",
		"commentDraftReady": "Draft ready. Read it over before you post it.",
		"commentDraftReadyMarked": "Draft ready. Edge hid a mark in it that says an AI wrote it, and the mark stays in the comment. Read it over before you post it.",
		"commentDraftStop": "Stop",
		"commentDraftUnavailable": "This browser has no built-in model, and no AI provider is set up.",
		"commentDraftUndo": "Undo",
		"commentDraftWorking": "Writing on your device…",
		"commentDraftWorkingProvider": "Writing with your AI provider…",
		"commentSummaryButton": "Sum up",
		"commentSummaryButtonTitle": "Group the comments loaded on the page into themes",
		"commentSummaryClose": "Close",
		"commentSummaryFailed": "The comments couldn’t be summed up this time. Try again.",
		"commentSummaryHeadingTpl": "What {count} comments say",
		"commentSummaryKindCorrection": "Correction",
		"commentSummaryKindOther": "Other",
		"commentSummaryKindPraise": "Praise",
		"commentSummaryKindQuestion": "Question",
		"commentSummaryNone": "No comments have loaded yet. Scroll down a little, then press Sum up again.",
		"commentSummaryReadTpl": "Read {count} of the comments loaded on the page. Scroll for more, then press Sum up again.",
		"commentSummaryStop": "Stop",
		"commentSummaryThemeCountTpl": "{count} comments",
		"commentSummaryThemeOne": "1 comment",
		"commentSummaryTitle": "Comment themes",
		"commentSummaryUnavailable": "This browser has no built-in model, and no AI provider is set up.",
		"commentSummaryWorking": "Reading the comments on your device…",
		"commentSummaryWorkingProvider": "Reading the comments with your AI provider…",
		"commentDuplicateHide": "Hide similar comments",
		"commentDuplicateShowTpl": "Show {count} similar comments",
		"commentFilterRulesPlaceholder": "@channel-name\nspam phrase\n!keep this",
		"commentFilterRulesTextFormat": "A rule that starts with / needs a closing /, like /free gift/i. Commas and repeats inside repeats don't work.",
		"commentHeatLikesTplOne": "{count} like",
		"commentHeatLikesTplOther": "{count} likes",
		"commentLanguageAllowlistTextFormat": "Use language codes like en, es or pt-BR.",
		"commentNavAria": "Comment thread navigator",
		"commentNavFilterTitleTpl": "Search filter: {query}",
		"commentNavLabel": "Thread Navigator",
		"commentNavNext": "Next",
		"commentNavNextTitle": "Jump to next visible comment thread",
		"commentNavNoMatches": "No matching threads",
		"commentNavPrevious": "Previous",
		"commentNavPreviousTitle": "Jump to previous visible comment thread",
		"commentNavThreadsReady": "Visible threads ready",
		"commentRepliesCollapse": "Collapse replies",
		"commentRepliesExpand": "Expand replies",
		"commentRepliesHideTitle": "Hide loaded replies",
		"commentRepliesLoadedTplOne": "{count} reply",
		"commentRepliesLoadedTplOther": "{count} replies",
		"commentRepliesShowTitle": "Show loaded replies",
		"commentSearchActiveHint": "Your search stays active while YouTube loads the comment list.",
		"commentSearchAria": "Search comments",
		"commentSearchClearAria": "Clear comment search",
		"commentSearchCountMatch": "{count} match",
		"commentSearchCountMatches": "{count} matches",
		"commentSearchCountThread": "{count} thread",
		"commentSearchCountThreads": "{count} threads",
		"commentSearchEmptyCopy": "Try a shorter phrase, a creator name, or clear the filter to bring every thread back.",
		"commentSearchEmptyTitle": "No matching comments",
		"commentSearchEscapeHint": "Press Esc to clear anytime. New comments stay counted automatically.",
		"commentSearchEyebrow": "Find in Comments",
		"commentSearchMatchPositionTpl": "Match {current} of {total}",
		"commentSearchNavigatorHint": "Use Next or Previous in Comment Navigator to jump between matches.",
		"commentSearchNoMatches": "No matches",
		"commentSearchNoThreadsForQuery": "No comment threads match “{query}”.",
		"commentSearchPlaceholder": "Search creators, phrases, or topics…",
		"commentSearchReadyThread": "{count} comment thread is ready to scan. Search creators, phrases, or topics.",
		"commentSearchReadyThreads": "{count} comment threads are ready to scan. Search creators, phrases, or topics.",
		"commentSearchShorterHint": "Try a shorter phrase, a creator name, or clear the filter.",
		"commentSearchShowingMatches": "Showing {visible} of {total} comment threads for “{query}”.",
		"commentSearchSyncHint": "The search bar will stay in sync as more comments arrive.",
		"commentSearchThreadPositionTpl": "Thread {current} of {total}",
		"commentSearchThreadsReadyTpl": "{visible} of {total} threads ready",
		"commentSearchWaiting": "Waiting for comments to load…",
		"commentSearchWaitingForQuery": "Waiting for comments to load for “{query}”…",
		"commentTimestampsManyTpl": "{time}, linked in {count} comments",
		"commentTimestampsOneTpl": "{time}, linked in a comment",
		"commentTranslateAction": "Translate",
		"commentTranslateAuto": "Auto (browser language)",
		"commentTranslateFailed": "Translation failed",
		"commentTranslateShowOriginal": "Show original",
		"commentTranslateUnavailable": "Translation unavailable in this browser",
		"commentTranslating": "Translating…",
		"commonActive": "Active",
		"commonAll": "All",
		"commonChecking": "Checking…",
		"commonClear": "Clear",
		"commonClose": "Close",
		"commonCopyFailed": "Copy failed",
		"commonDone": "Done",
		"commonExport": "Export",
		"commonImport": "Import",
		"commonJustNow": "Just now",
		"commonLoading": "Loading…",
		"commonPreparing": "Preparing…",
		"commonReady": "Ready",
		"commonRefresh": "Refresh",
		"commonReset": "Reset",
		"commonTryAgain": "Try again",
		"commonUnexpectedError": "unexpected error",
		"commonUntitled": "Untitled",
		"contextMenuDownloadAudioMp3": "Download Audio (MP3)",
		"contextMenuDownloadOptions": "Download Options…",
		"contextMenuDownloadVideoMp4": "Download Video (MP4)",
		"contextMenuInstallDownloader": "Install Astra Downloader",
		"contextMenuLocalDownloadsTitle": "Local Downloads",
		"contextNoteAnyTab": "Quick toggles are saved now and sync when YouTube is open.",
		"contextNoteInlinePanel": "Open the settings workspace on this tab. Quick toggles apply immediately.",
		"contextNoteLaunch": "Open a watchable YouTube tab to use the full in-page workspace.",
		"contextStateAnyTab": "Any Tab",
		"contextStateAriaLabel": "Tab context",
		"contextStateLocal": "Local",
		"contextStateYouTube": "YouTube",
		"controlPlural": "controls",
		"controlSingular": "control",
		"copyChapterMarkdownTitle": "Copy Chapters as Markdown (Astra Deck)",
		"copyVideoTitleCopied": "Video title copied",
		"copyVideoTitleCopying": "Copying video title…",
		"copyVideoTitleFailed": "Copy failed. Retry",
		"copyVideoTitleIdle": "Copy video title",
		"customCssPlaceholder": "/* Add CSS rules here */",
		"dataFlowActive": "active",
		"dataFlowCobaltGrantPurpose": "Self-hosted Cobalt can process this video through this site until access is removed.",
		"dataFlowCreds": "creds",
		"dataFlowDriver": "driver",
		"dataFlowFilterListGrantPurpose": "Video Hider can fetch data from this site until access is removed.",
		"dataFlowGrant": "grant",
		"dataFlowGrantActive": "granted",
		"dataFlowGrantNeeded": "permission needed",
		"dataFlowGrantRemove": "Remove access",
		"dataFlowGrantRemoveAriaTpl": "Remove site access for {host}",
		"dataFlowGrantRemoveFailedTpl": "Could not remove site access for {host}.",
		"dataFlowGrantRemovedTpl": "Removed site access for {host}.",
		"dataFlowGrantedHostsCountTpl": "{count} granted",
		"dataFlowGrantedHostsTitle": "Granted site access",
		"dataFlowInactive": "idle",
		"dataFlowNote": "Active origins are highlighted. Disable the driving toggle to mute an origin entirely.",
		"dataFlowProfile": "profile",
		"dataFlowRisk": "risk",
		"dataFlowSharedGrantPurpose": "Video Hider and self-hosted Cobalt can use this site until access is removed.",
		"dataFlowSummaryTpl": "{active}/{total} origins active",
		"dataFlowTitle": "Data flow",
		"dataMgmtAria": "Data management",
		"deArrowCache12h": "12 hours",
		"deArrowCache1h": "1 hour",
		"deArrowCache24h": "24 hours",
		"deArrowCache3d": "3 days",
		"deArrowCache4h": "4 hours",
		"deArrowCacheNone": "No cache",
		"deArrowCasualIgnored": "Ignored",
		"deArrowChannelChipTitle": "Click to cycle DeArrow mode for this channel (DeArrow / Original / Off)",
		"deArrowChannelChipTpl": "DeArrow: {mode}",
		"deArrowChannelOverrideToastTpl": "DeArrow override set to \"{mode}\" for this channel.",
		"deArrowCoverEnd": "Still near the end",
		"deArrowCoverMiddle": "Still from the middle",
		"deArrowCoverOriginal": "Keep the original",
		"deArrowCoverRandom": "Random frame (DeArrow)",
		"deArrowCoverStart": "Still near the start",
		"deArrowModeDearrow": "DeArrow",
		"deArrowModeOff": "Off",
		"deArrowModeOriginal": "Original",
		"deArrowTitleReplacedTpl": "Title replaced by DeArrow: {title}",
		"deArrowTitleSentenceCase": "Sentence case",
		"deArrowTitleTitleCase": "Title Case",
		"diagnosticsMenuCopyFailed": "Couldn't copy the diagnostics. Open the settings panel and use the bug button under the sidebar.",
		"dlCobaltButtonTitle": "Try your self-hosted Cobalt instance when Astra Downloader is offline",
		"dlCobaltFailedTpl": "Cobalt fallback failed: {error}",
		"dlCobaltInstanceRequired": "Configure a self-hosted Cobalt HTTPS origin in the toolbar popup Settings overview, then grant access to that site.",
		"dlCobaltOpened": "Cobalt fallback: opened media URL in new tab.",
		"dlCobaltProfileOnly": "Cobalt fallback is only enabled in the GitHub/full profile.",
		"dlCobaltRunningSkip": "Astra Downloader is running; fallback skipped.",
		"dlFailureClientApiTooOld": "This Astra Deck is older than the installed Astra Downloader accepts.",
		"dlFailureClientApiTooOldAdvice": "Update the Astra Deck extension, then retry.",
		"dlFailureDenoRuntimeMissing": "This download needs Deno or another JavaScript runtime.",
		"dlFailureDenoRuntimeMissingAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureDenoRuntimeUnsupported": "Deno needs an update for this yt-dlp build.",
		"dlFailureDenoRuntimeUnsupportedAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureEjsRuntimeNotReady": "The JavaScript runtime failed yt-dlp readiness checks.",
		"dlFailureEjsRuntimeNotReadyAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureExtensionPairingClosed": "Astra Downloader is running but hasn’t paired with this copy of Astra Deck yet.",
		"dlFailureExtensionPairingClosedAdvice": "In Astra Downloader, open Browser extension and choose Allow extension pairing, then choose Check again here within two minutes.",
		"dlFailureFallbackAdvice": "Open Astra Downloader diagnostics, then retry.",
		"dlFailureFfmpegMissingOrStale": "ffmpeg is missing, stale, or failed during merge.",
		"dlFailureFfmpegMissingOrStaleAdvice": "Refresh ffmpeg from Astra Downloader before retrying.",
		"dlFailureJsRuntimeMissing": "A JavaScript runtime is required for this yt-dlp build.",
		"dlFailureJsRuntimeMissingAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureJsRuntimeUnsupported": "The selected JavaScript runtime needs an update.",
		"dlFailureJsRuntimeUnsupportedAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureJsRuntimeUnverified": "The selected JavaScript runtime could not be verified.",
		"dlFailureJsRuntimeUnverifiedAdvice": "In Astra Downloader's settings, set JavaScript runtime to Auto, then retry. It downloads one that works.",
		"dlFailureNativeChannelRequired": "Astra Downloader is running but cannot share its private token with this browser.",
		"dlFailureNativeChannelRequiredAdvice": "Update it with Download setup in the panel below, then choose Check again.",
		"dlFailureNetworkUnreachable": "Astra Downloader could not reach YouTube or a required provider.",
		"dlFailureNetworkUnreachableAdvice": "Check your network, VPN, firewall, and provider process, then retry.",
		"dlFailurePoProviderStale": "YouTube didn't accept the PO token for this video.",
		"dlFailurePoProviderStaleAdvice": "Sign in to YouTube and retry, or try again later.",
		"dlFailurePoTokenRequired": "YouTube requires a PO token for this video.",
		"dlFailurePoTokenRequiredAdvice": "Sign in to YouTube and retry, or try again later.",
		"dlFailureSabrLimited": "This video is currently SABR-limited.",
		"dlFailureSabrLimitedAdvice": "Update yt-dlp when SABR support lands, or retry after YouTube exposes standard formats.",
		"dlFailureSignInRequired": "YouTube needs signed-in browser access for this video.",
		"dlFailureSignInRequiredAdvice": "Sign in to YouTube, allow the cookie bridge, then retry.",
		"dlFailureTpl": "Astra Downloader: {error} {advice}",
		"dlFailureUserscriptPairingRequired": "Astra Downloader is running but isn’t paired with the userscript yet.",
		"dlFailureUserscriptPairingRequiredAdvice": "In Astra Downloader, open Browser extension and choose Pair userscript, then choose Check again below.",
		"dlFormatAudio320": "320kbps, universal",
		"dlFormatAudioAac": "AAC, Apple-friendly",
		"dlFormatAudioLossless": "Lossless audio",
		"dlFormatAudioOpus": "Smaller, high quality",
		"dlFormatAudioPcm": "Uncompressed PCM",
		"dlFormatVideoLossless": "Lossless container",
		"dlFormatVideoUniversal": "Universal, best compat",
		"dlFormatVideoWeb": "Web-optimized",
		"dlHealthApiTooNew": "newer than this extension",
		"dlHealthAuth": "Auth",
		"dlHealthDenoFailed": "Deno provision failed",
		"dlHealthDenoFailedLabel": "Deno: failed",
		"dlHealthDenoFailedTpl": "Deno provision failed: {error}",
		"dlHealthDenoProvisioned": "Deno provisioned successfully",
		"dlHealthDownloader": "Downloader",
		"dlHealthLegacy": "legacy",
		"dlHealthLegacyAuthTitle": "Using legacy /health token bootstrap because native messaging is unavailable.",
		"dlHealthNative": "native",
		"dlHealthNativeAuthTitle": "Token received over browser native messaging; /health token echo suppressed.",
		"dlHealthOffline": "offline",
		"dlHealthPillAriaTpl": "{label} {value}",
		"dlHealthPillTpl": "{label}: {value}",
		"dlHealthProvisioning": "Provisioning…",
		"dlHealthRegionAria": "Downloader health",
		"dlHealthRuntimeBundledTpl": "{status} (bundled)",
		"dlHealthRuntimeMissing": "missing",
		"dlHealthRuntimeReady": "ready",
		"dlHealthRuntimeRepairTitleTpl": "Repair the configured {runtime} runtime",
		"dlHealthRuntimeRepairTpl": "{version} · repair",
		"dlHealthRuntimeUnverified": "unverified",
		"dlHealthSabrLimitedTitle": "Some YouTube videos use SABR-only formats that yt-dlp cannot yet download natively. See yt-dlp issue #12482.",
		"dlHealthUnknown": "unknown",
		"dlHealthUserscriptAuthTitle": "Token from the one-time userscript pairing in Astra Downloader.",
		"dlHealthUserscriptPaired": "paired",
		"dlHistoryAllFormats": "All formats",
		"dlHistoryAllStatuses": "All statuses",
		"dlHistoryButton": "History",
		"dlHistoryButtonTitle": "View recent downloads",
		"dlHistoryCloseAria": "Close recent downloads",
		"dlHistoryComplete": "Complete",
		"dlHistoryCount": "{start}-{end} of {filtered} filtered · {total} retained",
		"dlHistoryDateFromAria": "Filter history saved from date",
		"dlHistoryDateToAria": "Filter history saved through date",
		"dlHistoryEmpty": "No completed downloads yet.",
		"dlHistoryExportTruncatedTpl": "Exported the most recent {count} downloads. Narrow the filters to export older entries.",
		"dlHistoryExporting": "Exporting…",
		"dlHistoryFormatAria": "Filter history by format",
		"dlHistoryNewest": "Newest first",
		"dlHistoryNext": "Next",
		"dlHistoryNoMatches": "No downloads match these filters.",
		"dlHistoryOldest": "Oldest first",
		"dlHistoryPrevious": "Previous",
		"dlHistoryRegionAria": "Recent downloads",
		"dlHistorySearchAria": "Search download history",
		"dlHistorySearchPlaceholder": "Search title or filename",
		"dlHistorySortAria": "Sort download history",
		"dlHistoryStatusAria": "Filter history by status",
		"dlHistoryTitle": "Recent Downloads",
		"dlHistoryUnavailableCount": "History unavailable",
		"dlHistoryUnreachable": "Astra Downloader unreachable. Start Astra Downloader and try again.",
		"dlInstallApiMismatchTpl": "Astra Downloader is running, but this Astra Deck speaks an older API than it accepts{versions}. Update the extension, then choose Check again.",
		"dlInstallApiVersionsTpl": " (it needs at least API {minimum})",
		"dlInstallCheckAgain": "Check again",
		"dlInstallCheckDetail": "Use this after running the setup file.",
		"dlInstallCheckingService": "Checking for the Astra Downloader service…",
		"dlInstallCloseAria": "Close local downloader prompt",
		"dlInstallCommandCopied": "Command copied",
		"dlInstallCommandCopiedHint": "Fallback command copied. Use it in PowerShell only if the setup file cannot run.",
		"dlInstallCommandDetail": "Use only if the downloaded setup file cannot run.",
		"dlInstallConnectionCheck": "Connection check",
		"dlInstallCopyCommand": "Copy fallback command",
		"dlInstallDownloadDetail": "Recommended. Installs or repairs Astra Downloader.",
		"dlInstallDownloadSetup": "Download setup",
		"dlInstallDownloadedHint": "Setup downloaded. Open the file, finish installation, then choose Check again.",
		"dlInstallDownloadingSetup": "Downloading the setup file…",
		"dlInstallDownloadingSetupShort": "Downloading setup…",
		"dlInstallLocalDownloads": "Local downloads",
		"dlInstallNativeRequiredDesc": "Astra Downloader is running, but this version cannot hand its private token to the browser. Update it with Download setup below, then choose Check again.",
		"dlInstallNoResponse": "The service did not respond. Run setup below to repair Astra Downloader, then check again.",
		"dlInstallNotDetected": "Not detected yet",
		"dlInstallNotDetectedHint": "Setup was not detected yet. Make sure the installer finished, then check again.",
		"dlInstallNotPaired": "Not paired yet",
		"dlInstallOpenSetup": "Open setup file",
		"dlInstallOpenedHint": "The setup file should be open. Finish installation, then choose Check again.",
		"dlInstallPortConflictTpl": "Another program is answering on Astra Downloader’s port {port}{version}. It is usually a leftover downloader from an earlier install. Close it, remove it from Startup apps (look for “YTYT-Downloader” or “Astra Deck Downloader”), then start Astra Downloader and choose Check again.",
		"dlInstallPortVersionTpl": " (reporting version {version})",
		"dlInstallReconnectTitle": "Reconnect Astra Downloader",
		"dlInstallRepairDesc": "Astra Deck cannot reach the downloader service right now. Start it again if it is installed, or run setup to repair the local service.",
		"dlInstallRepairHint": "Fastest path: start the service again first. If it still does not respond, run setup to repair the install.",
		"dlInstallSetupDesc": "Enable reliable audio and video downloads by installing Astra Downloader on this device. One setup covers future downloads.",
		"dlInstallSetupHint": "Recommended path: download setup, open the file, then return here and check again.",
		"dlInstallSetupReady": "Setup ready",
		"dlInstallSetupTitle": "Set up local downloads",
		"dlInstallSkip": "Skip for now",
		"dlInstallStartDetail": "Fastest fix if the downloader is installed but idle.",
		"dlInstallStartService": "Start service",
		"dlInstallStarting": "Starting…",
		"dlInstallStartingService": "Starting the Astra Downloader service…",
		"dlInstallStepCheck": "Choose Check again so Astra Deck can confirm the service is ready.",
		"dlInstallStepDownload": "Download the Astra Downloader setup file.",
		"dlInstallStepOpen": "Open the setup file from Downloads and finish installation.",
		"dlInstallStepStart": "Start the service again if the downloader is already installed.",
		"dlInstallUserscriptNotPairedHint": "Astra Downloader is running but did not pair. Choose Pair userscript there first, then check again within two minutes.",
		"dlInstallUserscriptPairDesc": "Astra Downloader is running and needs to pair with the userscript once. In Astra Downloader, open Browser extension and choose Pair userscript, then choose Check again here within two minutes. Pairing needs Astra Downloader 2.16.0 or newer, which Download setup below installs.",
		"dlInstallerReadyCopiedTpl": "Setup file ready. {hint} The fallback command was copied too.",
		"dlInstallerReadyTpl": "Setup file ready. {hint}",
		"dlInstallerRunHint": "Open Downloads and double-click the setup file to install.",
		"dlLocalOptionsTitle": "Show local download options",
		"dlOpenFolder": "Open folder",
		"dlOpenFolderAria": "Show the downloaded file in File Explorer",
		"dlOpenFolderCopiedInstead": "Couldn't open the folder, so the path was copied.",
		"dlOpenFolderFailed": "Couldn't open the folder.",
		"dlOpenFolderGone": "That folder no longer exists.",
		"dlOpenFolderMoved": "The file was moved or renamed, so its folder opened instead.",
		"dlOpenFolderOpened": "Opened in File Explorer",
		"dlPopupAria": "Download options",
		"dlPopupChange": "Change",
		"dlPopupChangeAria": "Choose a download folder",
		"dlPopupClipEndAria": "Clip end timestamp",
		"dlPopupClipEndPlaceholder": "End · 1:30",
		"dlPopupClipFormat": "Enter both clip times as seconds, MM:SS, or HH:MM:SS.",
		"dlPopupClipHint": "Leave blank for the full video. Clips are frame-accurately re-cut after download.",
		"dlPopupClipInvalid": "Enter a valid clip range with an end later than its start.",
		"dlPopupClipRange": "Clip range (optional)",
		"dlPopupClipStartAria": "Clip start timestamp",
		"dlPopupClipStartPlaceholder": "Start · 0:00",
		"dlPopupClipTooShort": "Clip must be at least 0.1 seconds long.",
		"dlPopupCtaAudio": "Download audio",
		"dlPopupCtaAudioAriaTpl": "Download audio as {format}",
		"dlPopupCtaVideo": "Download video",
		"dlPopupCtaVideoAriaTpl": "Download video as {format} at {quality}",
		"dlPopupDefault": "Default",
		"dlPopupDownloaderNotPaired": "Pair Astra Downloader with the userscript first",
		"dlPopupDownloaderOffline": "Downloader not running",
		"dlPopupFormat": "Format",
		"dlPopupFormatsAdjusted": "switched to Best",
		"dlPopupFormatsHint": "Ask Astra Downloader which resolutions this video actually has.",
		"dlPopupFormatsLoading": "Checking…",
		"dlPopupFormatsNone": "Astra Downloader reported no video streams for this URL.",
		"dlPopupFormatsProbe": "Check what's available",
		"dlPopupFormatsRecheck": "Check again",
		"dlPopupFormatsRungUnavailableTpl": "Not available. This video tops out at {max}p",
		"dlPopupFormatsSummaryTpl": "{count} formats · {min}p to {max}p available",
		"dlPopupFormatsUnavailable": "Format list unavailable.",
		"dlPopupLoading": "Loading…",
		"dlPopupOutsideRoots": "That folder is outside the allowed download locations and will be rejected. Add it to ExtraOutputRoots or pick a subfolder of your download path.",
		"dlPopupPickerUnavailable": "Folder picker unavailable",
		"dlPopupPicking": "Picking…",
		"dlPopupPlaylistClear": "Clear",
		"dlPopupPlaylistClipConflict": "Choose either a clip range or playlist items.",
		"dlPopupPlaylistHint": "Preview to choose a bounded subset. Without a selection, this video downloads normally.",
		"dlPopupPlaylistItems": "Playlist items",
		"dlPopupPlaylistListAria": "Playlist item selection",
		"dlPopupPlaylistLoading": "Loading…",
		"dlPopupPlaylistPreview": "Preview playlist",
		"dlPopupPlaylistRefresh": "Refresh preview",
		"dlPopupPlaylistSelectAll": "Select all",
		"dlPopupPlaylistSelectionTpl": "{selected} selected · {shown} shown · {total} total",
		"dlPopupPlaylistUnavailable": "Playlist preview unavailable.",
		"dlPopupQuality": "Quality",
		"dlPopupQualitySizeTitleTpl": "Estimated download size: {size}",
		"dlPopupQualitySizeTpl": "{quality} · {size}",
		"dlPopupReset": "Reset",
		"dlPopupResetAria": "Reset to default download folder",
		"dlPopupSaveTo": "Save to",
		"dlPopupTabAudioOnly": "Audio only",
		"dlPopupTabVideo": "Video",
		"dlPopupTitle": "Download options",
		"dlPopupTypeAria": "Download type",
		"dlProgressActiveEtaTpl": "{pct}% complete. {eta} remaining.",
		"dlProgressActiveTpl": "{pct}% complete. Stay on YouTube while Astra Downloader finishes.",
		"dlProgressAriaAudio": "Audio download progress",
		"dlProgressAriaVideo": "Video download progress",
		"dlProgressBadgeAudio": "Audio Download",
		"dlProgressBadgeVideo": "Video Download",
		"dlProgressCancelledCopy": "This download was cancelled in Astra Downloader.",
		"dlProgressCompleteCopy": "Astra Downloader finished successfully.",
		"dlProgressConnectAudio": "Connecting to Astra Downloader.",
		"dlProgressConnectVideo": "Connecting to Astra Downloader.",
		"dlProgressCopyPath": "Copy path",
		"dlProgressCopyPathAria": "Copy where the download was saved",
		"dlProgressDismissAria": "Dismiss download progress",
		"dlProgressEtaPrefix": "ETA",
		"dlProgressFailureDefault": "Astra Downloader failed",
		"dlProgressInProgress": "In progress",
		"dlProgressLocal": "Local",
		"dlProgressLostCopy": "Astra Deck lost contact with Astra Downloader. Choose Repair downloader to recover.",
		"dlProgressLostTitle": "Connection to Astra Downloader lost",
		"dlProgressLostToast": "Lost contact with Astra Downloader.",
		"dlProgressLostTrackCopy": "Astra Downloader reported an unrecognized status. Check its window for the result.",
		"dlProgressLostTrackTitle": "Lost track of this download",
		"dlProgressPathCopied": "Location copied",
		"dlProgressPreparing": "Preparing download…",
		"dlProgressQueue": "Queue",
		"dlProgressReady": "Ready",
		"dlProgressReconnectingCopy": "Momentary hiccup with Astra Downloader. Retrying automatically.",
		"dlProgressSavedTo": "Saved to",
		"dlProgressSkippedDefault": "Nothing was downloaded.",
		"dlProgressStateCancelled": "Cancelled",
		"dlProgressStateComplete": "Complete",
		"dlProgressStateDownloading": "Downloading",
		"dlProgressStateEmbedding": "Embedding Metadata",
		"dlProgressStateError": "Error",
		"dlProgressStateExtracting": "Extracting Audio",
		"dlProgressStateFailed": "Failed",
		"dlProgressStateFinishing": "Finishing",
		"dlProgressStateLost": "Connection Lost",
		"dlProgressStateMerging": "Merging",
		"dlProgressStateNeedsAttention": "Needs Attention",
		"dlProgressStateNothingDownloaded": "Nothing Downloaded",
		"dlProgressStatePreparing": "Preparing",
		"dlProgressStateReconnecting": "Reconnecting",
		"dlProgressStateSkipped": "Skipped",
		"dlProgressStateTranscribing": "Generating Subtitles",
		"dlProgressStateTrimming": "Trimming",
		"dlProgressStateUnknown": "Status Unknown",
		"dlProgressWaiting": "Waiting",
		"dlProgressWrappingUp": "Wrapping up",
		"dlRepairAria": "Open Astra Downloader repair steps",
		"dlRepairBtn": "Repair downloader",
		"dlStreamAdaptive": "Adaptive",
		"dlStreamButtonTitle": "Show adaptive format URLs",
		"dlStreamCombined": "Combined (legacy)",
		"dlStreamCopied": "Stream URL copied",
		"dlStreamCopyUrl": "Copy URL",
		"dlStreamEmpty": "No stream URLs parsed. YouTube may have served SABR-only formats. Astra Downloader handles those through youtube:formats=duplicate.",
		"dlStreamLinksTitle": "Stream Links",
		"dlStreamSabrOnly": "SABR-only",
		"dlStreamWarning": "URLs are short-lived and may not work in your browser. Use Astra Downloader or hand off to yt-dlp/VLC instead.",
		"dlWatchActionLabel": "Download",
		"downloadQualityBest": "Best Available",
		"dualSubtitleLanguageAuto": "Automatic alternate language",
		"dualSubtitleTrackAria": "Secondary subtitles",
		"dwBreakBadgeTpl": "{minutes} Min Session",
		"dwBreakHint": "Playback is paused until you choose to resume.",
		"dwBreakMessageTplOne": "You have been watching for {minutes} minute. Rest your eyes, stretch, or look away from the screen for a moment before continuing.",
		"dwBreakMessageTplOther": "You have been watching for {minutes} minutes. Rest your eyes, stretch, or look away from the screen for a moment before continuing.",
		"dwBreakResumeButton": "Resume Video",
		"dwBreakTitle": "Take a Break",
		"dwDailyCapMode_snooze": "Snooze or dismiss",
		"dwDailyLimitBadgeTpl": "{minutes} Min Today",
		"dwDailyLimitBlockMessage": "You have reached your {limit}-minute limit for today. Videos stay paused until your next local midnight.",
		"dwDailyLimitDismissButton": "Dismiss Until Tomorrow",
		"dwDailyLimitHint": "Dismissing this reminder will keep it quiet until your next local day starts.",
		"dwWeeklyLimitTitle": "Weekly Limit Reached",
		"dwWeeklyLimitBadgeTpl": "{minutes} Min This Week",
		"dwWeeklyLimitBlockMessage": "You have reached your {limit}-minute limit for this week. Videos stay paused until your next week starts.",
		"dwWeeklyLimitHardHint": "This hard block resets when your next week starts.",
		"dwWeeklyLimitMessageTplOne": "You have watched {minutes} minute this week. Take the rest of the day off, or come back tomorrow.",
		"dwWeeklyLimitMessageTplOther": "You have watched {minutes} minutes this week. Take the rest of the day off, or come back tomorrow.",
		"dwCapLockPendingTpl": "Your limits are locked. This change takes effect {time}.",
		"dwCapLockPendingHintTpl": "Your change to these limits takes effect {time}.",
		"dwDailyLimitLeaveButton": "Leave This Video",
		"dwDailyLimitMessageTplOne": "You have watched {minutes} minute today. Take the rest of the day off, or come back tomorrow with a fresh reset.",
		"dwDailyLimitMessageTplOther": "You have watched {minutes} minutes today. Take the rest of the day off, or come back tomorrow with a fresh reset.",
		"dwDailyLimitTitle": "Daily Limit Reached",
		"dwShortsBadgeTpl": "{minutes} Min Shorts",
		"dwShortsHardBlockHint": "This hard block resets at your next local midnight.",
		"dwShortsHardBlockMessage": "You have reached your {limit}-minute Shorts budget for today. Leave Shorts to continue watching other YouTube videos.",
		"dwShortsLeaveButton": "Leave Shorts",
		"dwShortsLimitEyebrow": "Shorts Guard",
		"dwShortsLimitResetHint": "The Shorts budget resets at your next local midnight.",
		"dwShortsLimitTitle": "Shorts Limit Reached",
		"dwShortsSnoozeButton": "Snooze 5 Minutes",
		"dwShortsSnoozeMessageOne": "You have watched {minutes} minute of Shorts today. Take a break, or snooze the guard for five more minutes.",
		"dwShortsSnoozeMessageOther": "You have watched {minutes} minutes of Shorts today. Take a break, or snooze the guard for five more minutes.",
		"emptyNoMatch": "No quick toggles match",
		"emptyNoMatchHint": "Clear the filter to see every quick control again.",
		"emptyNoToggles": "No quick toggles available",
		"emptyNoTogglesHint": "The popup could not load any quick controls right now.",
		"enabledLabel": "enabled",
		"exportBtn": "Export",
		"exportFilterListBtn": "Export rules",
		"extActionTitle": "Astra Deck",
		"extDescription": "Premium watch-page customization, split layouts, content controls, and local downloads for YouTube.",
		"extName": "Astra Deck",
		"externalHealthAgeNever": "never",
		"externalHealthAria": "External API health",
		"externalHealthAvailabilityTpl": "availability {state}",
		"externalHealthBudgetResetTpl": "budget {used}/{limit}, reset {seconds}s",
		"externalHealthBudgetTpl": "budget {used}/{limit}",
		"externalHealthCacheTpl": "cache {state}",
		"externalHealthCopyAria": "Copy external API health report to clipboard",
		"externalHealthCopyBtn": "Copy report",
		"externalHealthCopyDone": "Copied. Paste it into a GitHub issue.",
		"externalHealthCopyFail": "Could not copy.",
		"externalHealthCopyNeedYt": "Open a YouTube tab to build the report.",
		"externalHealthCopyPending": "Building report…",
		"externalHealthDetailEmpty": "No requests observed in this tab yet.",
		"externalHealthEmpty": "No external API services tracked yet.",
		"externalHealthFallbackTpl": "fallback {state}",
		"externalHealthHostTpl": "host {host}",
		"externalHealthLastErrorTpl": "last error {error}",
		"externalHealthRefreshTpl": "refreshed {age}",
		"externalHealthSourceTpl": "source {source}",
		"externalHealthSuccessTpl": "success {age}",
		"externalHealthTitle": "External API health",
		"externalHealthTotalTpl": "{count} services",
		"failureCauseAuth": "The credentials were rejected. Check the key in Settings, then retry.",
		"failureCauseAiRequest": "The AI service turned the request down. Check the model name and address in Settings, then try again.",
		"failureCauseAiAnswer": "The AI model sent an answer that could not be used. Try again, or pick a different model.",
		"failureCauseAiCutOff": "The AI answer was cut off before it finished. Try a shorter video, or pick a different model.",
		"failureCauseAiEmpty": "The AI model sent back an empty answer. Try again, or pick a different model.",
		"failureCauseAiLanguage": "The on-device AI model can’t read this language yet. Use your own AI provider for this video.",
		"failureCauseAiModel": "That AI model is not available. Clear the AI summary model in Settings to use the default, or type another name.",
		"failureCauseAiRefused": "The AI model declined to answer. Try a different model or provider.",
		"failureCauseAiTooLong": "That’s more text than the on-device AI model can hold. Use your own AI provider for this video.",
		"failureCauseBadData": "The data could not be read. Check the file, then try again.",
		"failureCauseCancelled": "The request was cancelled.",
		"failureCauseCaptionBlocked": "YouTube blocked automated caption requests for this video. Open the YouTube transcript panel or reload the page, then try again.",
		"failureCauseCredentialMissing": "No key is set for this service. Add one in the Astra Deck toolbar popup or the userscript manager menu, then try again.",
		"failureCauseNetwork": "The service could not be reached. Check your connection, then try again.",
		"failureCauseNoLocalModel": "Ollama is running but has no models. Install one in Ollama, then try again.",
		"failureCauseNotFound": "That item was not found. It may have moved or been removed.",
		"failureCauseNoTranscript": "No transcript was found for this video. Try a video with captions, or reload the page.",
		"failureCauseOffline": "Your device looks offline. Reconnect, then try again.",
		"failureCauseOllamaOrigin": "Ollama does not accept this browser yet. Set OLLAMA_ORIGINS to {value}, restart Ollama, then try again.",
		"failureCausePermission": "Access was not granted. Allow it, then retry.",
		"failureCauseRateLimit": "Too many requests were sent. Wait a minute, then try again.",
		"failureCauseRefused": "The service refused the request. Try again later.",
		"failureCauseServer": "The service reported an error on its side. Try again later.",
		"failureCauseStorage": "There is not enough storage space. Free some space, then try again.",
		"failureCauseTimeout": "The request took too long. Try again in a moment.",
		"failureCauseTooLarge": "The data is too large to handle. Use a smaller file.",
		"failureCauseUnknown": "Something unexpected went wrong. The diagnostic log has the details.",
		"failureCauseUnsupported": "This browser cannot run that feature. Update it, then retry.",
		"featureHealthAgeDaysTpl": "{count}d ago",
		"featureHealthAgeHoursTpl": "{count}h ago",
		"featureHealthAgeMinutesTpl": "{count}m ago",
		"featureHealthAgeSecondsTpl": "{count}s ago",
		"featureHealthAllWellTpl": "{healthy} features working",
		"featureHealthDegradedTpl": "{count} degraded",
		"featureHealthEmpty": "No enabled features sampled yet.",
		"featureHealthFailedTpl": "{count} failed",
		"featureHealthHealthyTpl": "{count} working",
		"featureHealthMoreTpl": "+{count} more",
		"featureHealthNote": "Degraded means the feature loaded but something it depends on stopped answering. Reload YouTube to re-check.",
		"featureHealthReasonAntiAdblockTpl": "YouTube warning via {selector}; playback {state}",
		"featureHealthReasonApiTpl": "{service}: {detail}",
		"featureHealthReasonCanaryTpl": "YouTube {version} changed {surface}",
		"featureHealthReasonSelectorFallbackTpl": "Page element “{surface}” only matched a backup rule",
		"featureHealthReasonSelectorTpl": "Page element “{surface}” no longer found",
		"featureHealthStatusDegraded": "Degraded",
		"featureHealthStatusFailed": "Failed",
		"featureHealthStatusHealthy": "Working",
		"featureHealthStatusIdle": "Not active here",
		"featureHealthStatusPaused": "Paused",
		"featureHealthStatusStarting": "Starting",
		"featureHealthTitle": "Feature health",
		"featurePerfAria": "Feature performance",
		"featurePerfEmpty": "No features initialized yet.",
		"featurePerfTitle": "Feature init timing",
		"featurePerfTotalTpl": "{count} features measured",
		"featureReportChangedTpl": "Settings changed from their defaults ({count}):",
		"featureReportCopy": "Copy feature list",
		"featureReportCopyDone": "Feature list copied. Nothing was sent anywhere.",
		"featureReportCopyFail": "Could not copy the feature list.",
		"featureReportCopyTitle": "Copies setting names only, never their values. Nothing is sent anywhere.",
		"featureReportNoneChanged": "none",
		"featureReportPrivacyNote": "Names only, no values. Nothing was sent anywhere. This is on your clipboard and you decide whether to paste it.",
		"featureScheduleDaysTpl": "Active {window} on {days}",
		"featureScheduleEveryDayTpl": "Active {window} every day",
		"feature_abHide_ask_desc": "Hide Ask or AI button below videos",
		"feature_abHide_ask_name": "Ask/AI Button",
		"feature_abHide_clip_desc": "Hide clip button below videos",
		"feature_abHide_clip_name": "Clip Button",
		"feature_abHide_like_desc": "Hide like button below videos",
		"feature_abHide_like_name": "Like Button",
		"feature_abHide_moreActions_desc": "Hide more actions button below videos",
		"feature_abHide_moreActions_name": "More Actions (…)",
		"feature_abHide_save_desc": "Hide save button below videos",
		"feature_abHide_save_name": "Save Button",
		"feature_abHide_share_desc": "Hide share button below videos",
		"feature_abHide_share_name": "Share Button",
		"feature_abHide_sponsor_desc": "Hide join/sponsor button below videos",
		"feature_abHide_sponsor_name": "Join/Sponsor Button",
		"feature_abHide_thanks_desc": "Hide thanks button below videos",
		"feature_abHide_thanks_name": "Thanks Button",
		"feature_abLoop_desc": "Set two points on the video timeline and loop between them. Visual markers on the progress bar.",
		"feature_abLoop_name": "A-B Loop",
		"feature_actionToasts_desc": "Shows a short notice after actions like hiding a video or skipping a chapter. Warnings show even when this is off, unless Compact Clean UI is on, and screen readers hear every notice either way.",
		"feature_actionToasts_name": "Action Notices",
		"feature_adaptiveLiveLayout_desc": "Automatically adjust layout for live stream chat side-by-side",
		"feature_adaptiveLiveLayout_name": "Adaptive Live Layout",
		"feature_ageRestrictionBypass_desc": "Tries to play age-restricted videos without signing in or confirming your age. Some videos still won't load.",
		"feature_ageRestrictionBypass_name": "Age Restriction Bypass",
		"feature_aiVideoSummary_desc": "Sums up the video from its captions, using your own key for OpenAI, Anthropic or Gemini, or Ollama on your computer.",
		"feature_aiSummaryLength_name": "Summary Length",
		"feature_aiSummaryLength_desc": "How long the summary is. Local AI Summary uses this too.",
		"feature_aiSummaryFormat_name": "Summary Format",
		"feature_aiSummaryFormat_desc": "Bullets, one paragraph, or questions with their answers. Every format keeps its timestamp links.",
		"feature_aiSummaryFocus_name": "Summary Focus",
		"feature_aiSummaryFocus_desc": "What the summary pays attention to. On your device, Q&A and a focus need Chrome’s Prompt API.",
		"aiSummaryLengthShort": "Short",
		"aiSummaryLengthMedium": "Medium",
		"aiSummaryLengthLong": "Long",
		"aiSummaryFormatBullets": "Bullets",
		"aiSummaryFormatParagraph": "Paragraph",
		"aiSummaryFormatQa": "Q&A",
		"aiSummaryFocusKeyPoints": "Key points",
		"aiSummaryFocusActionable": "What to do",
		"aiSummaryFocusQuestions": "Questions it raises",
		"localSummaryPresetFallback": "Q&A and the focus choices need Chrome’s on-device Prompt API, which isn’t ready here, so this is a plain summary.",
		"feature_aiVideoSummary_name": "AI Video Summary",
		"feature_alternativeFrontendInstance_desc": "The site the button opens videos on. Leave it empty for yewtu.be.",
		"feature_alternativeFrontendInstance_name": "Alternative Frontend Address",
		"feature_alternativeFrontendInstance_search": "Invidious, Piped, instance, server",
		"feature_alwaysShowProgressBar_desc": "Keep the video progress bar visible at all times instead of hiding on idle",
		"feature_alwaysShowProgressBar_name": "Always Show Progress Bar",
		"feature_antiTranslateAudioTrack_desc": "Switches back to the original voice when YouTube starts a video with a dubbed one.",
		"feature_antiTranslateAudioTrack_name": "Anti-Translate Audio Track",
		"feature_antiTranslateAudioTrack_search": "dubbing, dubbed audio, AI dubbing, original voice, original language",
		"feature_antiTranslateChannelExceptions_desc": "Channels whose titles stay the way YouTube shows them. Put one channel ID (UC...) or /channel/ link on each line, not a @name, since those can change owners.",
		"feature_antiTranslateChannelExceptions_name": "Keep Translated Titles For",
		"feature_keepFirstSeenTitles_name": "Keep First Titles and Thumbnails",
		"feature_keepFirstSeenTitles_desc": "Keeps showing the first title and thumbnail you saw for each video when YouTube tests others or the creator changes them. It remembers up to 2,000 videos on this device. DeArrow and Anti-Translate come first while they're on.",
		"feature_antiTranslateChapters_desc": "Shows chapter titles in their original language, in the chapter list and beside the player's clock.",
		"feature_antiTranslateChapters_name": "Anti-Translate Chapters",
		"feature_antiTranslateThumbnails_desc": "Shows the original thumbnail when YouTube swaps in a translated one. It asks YouTube about each video, without your cookies.",
		"feature_antiTranslateThumbnails_name": "Anti-Translate Thumbnails",
		"feature_antiTranslateTranscript_desc": "Shows the transcript in the video's own language instead of a translation, when YouTube has captions in that language.",
		"feature_antiTranslateTranscript_name": "Anti-Translate Transcript",
		"feature_antiTranslate_desc": "Shows video titles and descriptions in the language they were written in, on video cards and on the watch page.",
		"feature_antiTranslate_name": "Anti-Translate (Original Titles + Descriptions)",
		"feature_antiTranslate_search": "original titles, auto-translated titles, titles in the wrong language, stop translating titles",
		"feature_astraContextMenu_desc": "Right-click the player or a video card for Astra's actions: hide the channel, copy a link or timestamp link, or open the transcript. Everywhere else you get the browser's own menu.",
		"feature_astraContextMenu_name": "Astra Context Menu",
		"feature_audioAutoGain_desc": "Turns quiet videos up to a comfortable level while they play. Good when some videos are much softer than others.",
		"feature_audioAutoGain_name": "Audio Auto-Gain",
		"feature_audioEqHighGainDb_desc": "Turns the treble up or down, by up to 12 dB (around 8 kHz).",
		"feature_audioEqHighGainDb_name": "EQ High Band",
		"feature_audioEqLowGainDb_desc": "Turns the bass up or down, by up to 12 dB (around 120 Hz).",
		"feature_audioEqLowGainDb_name": "EQ Low Band",
		"feature_audioEqMidGainDb_desc": "Turns voices and most instruments up or down, by up to 12 dB (around 1 kHz).",
		"feature_audioEqMidGainDb_name": "EQ Mid Band",
		"feature_audioHighPass_desc": "Cuts low rumble such as wind, traffic or a bumped microphone.",
		"feature_audioHighPass_name": "Audio High-Pass Filter",
		"feature_audioNormalization_desc": "Evens out loud and quiet parts so you don't keep reaching for the volume. Good for late-night watching.",
		"feature_audioNormalization_name": "Audio Normalization",
		"feature_audioNormalization_search": "quiet voices, even volume, sudden loud sounds, compressor",
		"feature_audioOnlyPlayback_desc": "Hides the picture and asks YouTube for its smallest stream, so listening uses little data. A label says whether you got sound only or just the lowest quality.",
		"feature_audioOnlyPlayback_name": "Audio-Only Mode",
		"feature_audioOnlyPlayback_search": "listen only, music, save data, podcast, sound without picture",
		"feature_audioPan_desc": "Moves the sound to one side. -1 is all the way left, 0 is the center and 1 is all the way right.",
		"feature_audioPan_name": "Audio Pan",
		"feature_audioParametricEq_desc": "Turn the bass, voices and treble up or down separately. Set each one below.",
		"feature_audioParametricEq_name": "Parametric EQ",
		"feature_audioSyncOffsetMs_desc": "Delays the sound when it runs ahead of the picture, by up to 500 ms. Negative numbers have no effect.",
		"feature_audioSyncOffsetMs_name": "Audio Sync Offset",
		"feature_audioTrackLanguage_desc": "Starts videos in the audio language you pick, when the video has it.",
		"feature_audioTrackLanguage_name": "Preferred Audio Track Language",
		"feature_audioVocalRemover_desc": "Cancels the lead vocal for karaoke by removing what sits in the middle of a stereo mix, and keeps the bass. Works on most stereo music. On a mono upload only the bass is left.",
		"feature_audioVocalRemover_name": "Vocal Remover",
		"feature_audioVocalRemover_search": "karaoke, remove vocals, instrumental, mute singer, voice cancel",
		"feature_autoClosePopups_desc": "Automatically dismisses cookie consent, survey prompts, and other YouTube popups",
		"feature_autoClosePopups_name": "Auto-Close Popups",
		"feature_autoDismissContentWarning_desc": "Automatically clicks \"I understand and wish to proceed\" on videos with content warnings",
		"feature_autoDismissContentWarning_name": "Auto-Dismiss Content Warnings",
		"feature_autoDismissStillWatching_desc": "Automatically clicks the \"Continue Watching\" button when YouTube pauses playback for inactivity",
		"feature_autoDismissStillWatching_name": "Auto-Dismiss \"Still Watching?\"",
		"feature_autoDismissStillWatching_search": "video paused continue watching, are you still there, keeps pausing",
		"feature_autoDownloadOnVisit_desc": "Automatically start download when visiting a video page",
		"feature_autoDownloadOnVisit_name": "Auto-Download Videos",
		"feature_autoExitFullscreen_desc": "Leave fullscreen automatically when a video finishes, unless a playlist or queue advances to a next video",
		"feature_autoExitFullscreen_name": "Auto-Exit Fullscreen at End",
		"feature_autoExpandComments_desc": "Automatically expand truncated comments so full text is always visible",
		"feature_autoExpandComments_name": "Auto-Expand Comments",
		"feature_autoExpandDescription_desc": "Automatically expands the video description so you never need to click \"Show more\"",
		"feature_autoExpandDescription_name": "Auto-Expand Description",
		"feature_autoLikeSubscribed_desc": "Automatically like videos from channels you’re subscribed to after watching for 30 seconds",
		"feature_autoLikeSubscribed_name": "Auto-Like Subscribed Channels",
		"feature_autoMaxResolution_desc": "Force the highest available stream on every video (1080p Premium when offered)",
		"feature_autoMaxResolution_name": "Always Best Quality",
		"feature_autoMaxSkipUpscaled_name": "Skip AI-Upscaled Tiers",
		"feature_autoMaxSkipUpscaled_desc": "Leaves out the tiers YouTube makes by upscaling a lower-resolution upload with AI (marked Super resolution), so the best quality is the real upload",
		"feature_youtubeKeysOff_name": "Turn Off YouTube’s Keys",
		"feature_youtubeKeysOff_desc": "Pick which of YouTube’s own player keys do nothing, so a stray key press can’t pause, mute or skip the video. Typing in search, comments and chat works as before.",
		"ytKeyRow_space": "Space: play and pause",
		"ytKeyRow_k": "K: play and pause",
		"ytKeyRow_j": "J: back 10 seconds",
		"ytKeyRow_l": "L: forward 10 seconds",
		"ytKeyRow_seekArrows": "Left and right arrows: back and forward 5 seconds",
		"ytKeyRow_volumeArrows": "Up and down arrows: volume",
		"ytKeyRow_m": "M: mute",
		"ytKeyRow_f": "F: full screen",
		"ytKeyRow_t": "T: theater mode",
		"ytKeyRow_i": "I: miniplayer",
		"ytKeyRow_c": "C: captions",
		"ytKeyRow_digits": "0 to 9: jump to a point in the video",
		"ytKeyRow_homeEnd": "Home and End: start and end of the video",
		"ytKeyRow_frames": "Comma and period: one frame back or forward",
		"ytKeyRow_speed": "< and >: slower and faster",
		"ytKeyRow_nextPrevious": "Shift+N and Shift+P: next and previous video",
		"ytKeyRow_slash": "/: jump to the search box",
		"feature_autoMaxResolution_search": "1080p, 1440p, 4K, HD, resolution, video quality, highest quality, blurry video",
		"feature_autoOpenChapters_desc": "Automatically open the chapters panel when available",
		"feature_autoOpenChapters_name": "Auto-Open Chapters",
		"feature_autoOpenTranscript_desc": "Automatically open the transcript panel when available",
		"feature_autoOpenTranscript_name": "Auto-Open Transcript",
		"feature_autoPauseOnSwitch_desc": "Pauses playback when you switch to another tab, resumes when you return",
		"feature_autoPauseOnSwitch_name": "Auto-Pause on Tab Switch",
		"feature_autoPauseOnSwitch_search": "pause when I leave, switching tabs, background",
		"feature_autoSkipChapters_desc": "Automatically skip chapters matching patterns (intro, outro, recap, sponsor). Comma-separated.",
		"feature_autoSkipChapters_name": "Auto-Skip Chapters",
		"feature_autoSubtitleLang_desc": "Language codes for the captions to turn on, your first choice first. Leave it empty to keep YouTube's pick.",
		"feature_autoSubtitleLang_name": "Caption Languages",
		"feature_autoSubtitleLang_search": "subtitle language, preferred captions",
		"feature_autoSubtitlesWhenMuted_desc": "Turn captions on automatically while the video is muted and restore the previous caption state on unmute",
		"feature_autoSubtitlesWhenMuted_name": "Subtitles While Muted",
		"feature_autoSubtitles_desc": "Automatically turns on closed captions when a video starts playing",
		"feature_autoSubtitles_name": "Auto-Enable Subtitles",
		"feature_autoSubtitles_search": "captions, always show captions, turn on captions, CC",
		"feature_autoTheaterMode_desc": "Automatically enter theater (wide) mode when opening a video",
		"feature_autoTheaterMode_name": "Auto Theater Mode",
		"feature_autoTheaterMode_search": "cinema mode, wide player, bigger player, theatre",
		"feature_blueLightFilter_desc": "Apply a warm tint to reduce blue light emission. Configurable intensity.",
		"feature_blueLightFilter_name": "Blue Light Filter",
		"feature_blueLightFilter_search": "night light, warm colors, eye strain, evening",
		"feature_blueLightIntensity_desc": "Set the strength of the warm tint when Blue Light Filter is enabled.",
		"feature_blueLightIntensity_name": "Blue Light Intensity",
		"feature_bulkCardActions_desc": "Adds a button for picking several videos at once, so you can hide or allow them, copy their links, save up to 50 to one of your playlists, or tell YouTube you're not interested in up to 25.",
		"feature_bulkCardActions_name": "Bulk Card Actions",
		"feature_bypassPlaylistMode_desc": "Strip the &list= parameter from clicked thumbnails so you don’t get stuck inside someone’s playlist",
		"feature_bypassPlaylistMode_name": "Bypass Playlist Mode on Clicks",
		"feature_captionTiming_desc": "Adds a player button that moves captions up to 10 seconds earlier or later when they don't match the sound. Every video starts back at zero.",
		"feature_captionTiming_name": "Caption Timing",
		"feature_captionTiming_search": "subtitle delay, captions out of sync, late captions, early subtitles, caption offset, shift subtitles",
		"feature_channelAgeDisplay_desc": "Shows how old a video is (e.g. \"2 years, 3 months ago\") next to the upload date.",
		"feature_channelAgeDisplay_name": "Video Age Display",
		"feature_channelLandingTab_desc": "A channel that doesn't have this tab opens on Videos.",
		"feature_channelLandingTab_name": "Tab Channels Open On",
		"feature_channelLandingTab_search": "channel page tab, default channel tab",
		"feature_channelLengthSort_desc": "Adds Length to the sort menu on a channel's Videos tab. Picking it loads every video and puts the longest first.",
		"feature_channelLengthSort_name": "Sort Channel Videos by Length",
		"feature_channelPlayAll_desc": "Adds a Play all button to a channel's Videos, Shorts and Live tabs. It plays that tab as a playlist, newest first.",
		"feature_channelPlayAll_name": "Play All on Channel Tabs",
		"feature_channelPlayAll_search": "play all, play every video, channel playlist, uploads playlist, binge a channel, autoplay a channel",
		"feature_channelSubCount_desc": "Shows the channel subscriber count more prominently below videos",
		"feature_channelSubCount_name": "Enhanced Channel Info",
		"feature_chapterJumpButtons_desc": "Prev/Next chapter buttons in the player right-controls, so you can skip to the previous or next chapter",
		"feature_chapterJumpButtons_name": "Chapter Jump Buttons",
		"feature_chapterNavButtons_desc": "Add Previous/Next Chapter buttons to the video player controls",
		"feature_chapterNavButtons_name": "Chapter Navigation",
		"feature_chatHide_banner_desc": "Hide chat banners",
		"feature_chatHide_banner_name": "Chat Banner",
		"feature_chatHide_bots_desc": "Filter out known bot messages",
		"feature_chatHide_bots_name": "Bot Messages",
		"feature_chatHide_emoji_desc": "Hide emoji picker button",
		"feature_chatHide_emoji_name": "Emoji Button",
		"feature_chatHide_header_desc": "Hide the live chat header bar",
		"feature_chatHide_header_name": "Chat Header",
		"feature_chatHide_leaderboard_desc": "Hide chat leaderboard",
		"feature_chatHide_leaderboard_name": "Leaderboard",
		"feature_chatHide_levelUp_desc": "Hide level up messages",
		"feature_chatHide_levelUp_name": "Level Up Messages",
		"feature_chatHide_menu_desc": "Hide the chat overflow menu",
		"feature_chatHide_menu_name": "Chat Menu (…)",
		"feature_chatHide_modeNotices_desc": "Hide the \"slow mode is on\" notice and its members-only siblings",
		"feature_chatHide_modeNotices_name": "Mode Notices",
		"feature_chatHide_polls_desc": "Hide polls in live chat",
		"feature_chatHide_polls_name": "Polls & Poll Banner",
		"feature_chatHide_popout_desc": "Hide the popout chat button",
		"feature_chatHide_popout_name": "Popout Button",
		"feature_chatHide_reactions_desc": "Hide chat reactions panel",
		"feature_chatHide_reactions_name": "Reactions",
		"feature_chatHide_superChats_desc": "Hide super chat messages",
		"feature_chatHide_superChats_name": "Super Chats",
		"feature_chatHide_support_desc": "Hide support/buy buttons in chat",
		"feature_chatHide_support_name": "Support Buttons",
		"feature_chatHide_ticker_desc": "Hide the super chat ticker",
		"feature_chatHide_ticker_name": "Super Chat Ticker",
		"feature_chatHide_timestamps_desc": "Hide chat timestamps",
		"feature_chatHide_timestamps_name": "Timestamps",
		"feature_chatHide_topFan_desc": "Hide fan/member badges",
		"feature_chatHide_topFan_name": "Fan Badges",
		"feature_chatKeywordFilter_desc": "Hides chat messages that match a rule. Separate rules with commas or new lines. A word matches the message or the name, @name catches messages from someone or mentioning them, role: and type: pick people and kinds of message, and /pattern/i goes on its own line.",
		"feature_chatKeywordFilter_name": "Chat Filter Rules",
		"chatKeywordFilterPlaceholder": "spoiler\n@someone\ntype:sticker",
		"chatRulesTextFormat": "Roles are member, moderator, owner and verified. Types are superchat, sticker and membership. A pattern needs a closing /, like /free gift/i.",
		"feature_chatHighlightRules_name": "Chat Highlight Rules",
		"feature_chatHighlightRules_desc": "Marks chat messages that match a rule instead of hiding them. Put your own @handle here to spot replies to you. The rules are written the same way as Chat Filter Rules.",
		"chatHighlightRulesPlaceholder": "@yourhandle\nrole:moderator",
		"feature_chatMembersOnly_name": "Members Only Chat",
		"feature_chatMembersOnly_desc": "Shows only chat messages from channel members, moderators and the owner. Super Chats, stickers and membership news stay. In a chat with no members, nothing shows.",
		"feature_lightLiveChat_name": "Lighter Live Chat",
		"feature_lightLiveChat_desc": "For long streams. Chat keeps its newest 100 messages instead of 250 and adds new ones in batches twice a second. The Super Chat ticker repaints its colors once a second instead of on every frame.",
		"feature_chatKeepDeleted_name": "Keep Deleted Chat Messages",
		"feature_chatKeepDeleted_desc": "Chat messages YouTube marks as deleted stay in place, struck through, with YouTube's deleted label after them. They stay even when the chat menu hides moderation activity.",
		"feature_chatAlternateRows_name": "Shade Alternate Chat Rows",
		"feature_chatAlternateRows_desc": "Shades every other chat message so a busy chat is easier to follow. A message keeps its shade as the chat scrolls.",
		"feature_chatSuperChatBar_name": "Super Chat Bar",
		"feature_chatSuperChatBar_desc": "Pins a bar above the chat with the last 5 Super Chats and Super Stickers and their amounts. Select one to read its message. The bar shows up with the first one it sees.",
		"liveChatSuperChatBarLabel": "Recent Super Chats",
		"liveChatSuperChatStickerNote": "A Super Sticker, with no message",
		"liveChatSuperChatNoMessage": "This Super Chat has no message.",
		"feature_chatStyleComments_desc": "Gives comments a cleaner layout. Pinned comments, creator hearts, replies and YouTube's own buttons all stay.",
		"feature_chatStyleComments_name": "Studio Comments",
		"feature_chronologicalNotifications_desc": "Sort notifications chronologically (newest first)",
		"feature_chronologicalNotifications_name": "Sort Notifications",
		"feature_cinemaAmbientGlow_desc": "Projects dominant video colors as a soft glow behind the player for an immersive cinema feel",
		"feature_cinemaAmbientGlow_name": "Cinema Ambient Glow",
		"feature_classicLayoutProfile_desc": "Modern keeps YouTube's current layout. Classic 2020 closes up the gaps between videos and narrows the column beside the player. Classic 2016 closes them up further and keeps the player small, at 854 px wide.",
		"feature_classicLayoutProfile_name": "Layout Profile",
		"feature_classicPlayerChrome_desc": "Brings back the older player look, with solid square controls, the plain progress bar and the original time display.",
		"feature_classicPlayerChrome_name": "Classic Player Chrome",
		"feature_classicPlayerChrome_search": "old player, old progress bar, glass buttons, see-through controls",
		"feature_classicSidebar_desc": "Keeps the menus in the left sidebar open under their old headings. Subscriptions goes back under Shorts, and You shows all its links.",
		"feature_classicSidebar_name": "Classic Sidebar",
		"feature_classicSidebar_search": "old sidebar, old layout, expand menus, keep sections open, subscriptions link, liked videos, your videos",
		"feature_cleanShareUrls_desc": "Strip tracking params (si, pp, feature) from copied/shared YouTube links",
		"feature_cleanShareUrls_name": "Clean Share URLs",
		"feature_cleanUiPreset_desc": "Slims down Astra's settings panel by removing its logo, search box and group headings. It also silences Astra's notices and hides the resume banner on Subscriptions.",
		"feature_cleanUiPreset_name": "Compact Clean UI",
		"feature_codecSelector_desc": "Picks the video format YouTube plays. H.264 is easy on older computers, AV1 gives the best quality, and Power-efficient takes what your device handles best.",
		"feature_codecSelector_name": "Codec Selector",
		"feature_colorThemeManager_desc": "Apply a color palette across YouTube (dark mode only)",
		"feature_colorThemeManager_name": "Color Theme",
		"feature_colorThemeManager_search": "colors, change colors, skin, themes, purple, blue",
		"feature_commentAuthorBlock_desc": "Adds Block to the menu on every comment. Comments and replies from a blocked author stay hidden on every video.",
		"feature_commentAuthorBlock_name": "Block Comment Authors",
		"feature_commentBlockedAuthors_desc": "One author per line: an @handle, a channel id, or a channel link. Delete a line to unblock that author.",
		"feature_commentBlockedAuthors_name": "Blocked Comment Authors",
		"feature_commentDanmakuOpacity_desc": "How solid the flying comment lines look. Lower lets more of the video show through.",
		"feature_commentDanmakuOpacity_name": "Danmaku Opacity",
		"feature_commentDanmaku_desc": "Flies what people wrote next to each timestamp in the top comments across the top of the video at that moment. At most four rows and twelve lines at once, and it never covers the player controls.",
		"feature_commentDanmaku_name": "Comment Danmaku",
		"feature_commentDraft_desc": "Adds a Draft button to YouTube's comment box that turns a few words into a comment, using Chrome's built-in AI or the AI service you set up. Nothing is posted until you press Comment.",
		"feature_commentDraft_name": "Comment Draft Button",
		"feature_aiCommentSummary_desc": "Adds a Sum up button above the comments. It groups the comments loaded on the page into themes, such as praise, corrections and questions, using Chrome's built-in AI or the AI service you set up, and says how many it read.",
		"feature_aiCommentSummary_name": "Sum Up the Comments",
		"feature_commentDuplicateCollapse_desc": "Folds comments that say nearly the same thing into one line you can open. Good against copied spam.",
		"feature_commentDuplicateCollapse_name": "Collapse Similar Comments",
		"feature_commentEnhancements_desc": "Marks the video creator's comments, highlights like counts of 1,000 or more, and adds a button that folds a thread's replies.",
		"feature_commentEnhancements_name": "Comment Enhancements",
		"feature_commentFilterManager_desc": "Hides comments that contain words you don't want to see or come from people you'd rather skip. Write the rules below.",
		"feature_commentFilterManager_name": "Comment Filter",
		"feature_commentFilterRules_desc": "Put each rule on its own line or separate them with commas. A word hides matching comments, !word always keeps them, @name matches the author, and /pattern/i is a regular expression.",
		"feature_commentFilterRules_name": "Comment Filter Rules",
		"feature_commentLanguageAllowlist_desc": "Shows only comments in these languages (en, es or fr, for example), plus any it isn't sure about. Leave it empty to show them all.",
		"feature_commentLanguageAllowlist_name": "Comment Language Allowlist",
		"feature_commentNavigator_desc": "Floating thread navigator with live counts for visible comments and filtered results",
		"feature_commentNavigator_name": "Comment Navigator",
		"feature_commentSearch_desc": "Adds a search bar above comments to filter and find specific comments",
		"feature_commentSearch_name": "Comment Search",
		"feature_commentTimestampMarkers_desc": "Reads the top comments and puts a dot above the progress bar at each moment people link to. Hover a dot to read what they said about it, or click it to jump there.",
		"feature_commentTimestampMarkers_name": "Comment Timestamps on the Progress Bar",
		"feature_commentTimestampMarkers_search": "comment timestamps, times from comments, progress bar markers, jump to a moment, chapters from comments",
		"feature_commentTranslateTarget_desc": "Language to translate comments into. Auto follows your browser language.",
		"feature_commentTranslateTarget_name": "Translate Comments Into",
		"feature_commentTranslate_desc": "Adds a Translate link under comments in other languages. Chrome translates them on your device, and the link tells you if your browser can't.",
		"feature_commentTranslate_name": "Translate Comments",
		"feature_compactLayout_desc": "Reduce spacing and padding for a denser interface",
		"feature_compactLayout_name": "Compact Layout",
		"feature_compactUnfixedHeader_desc": "Reduce header height and let it scroll away instead of staying fixed",
		"feature_compactUnfixedHeader_name": "Compact / Unfixed Header",
		"feature_condenseComments_desc": "Reduce spacing between comments for a tighter layout",
		"feature_condenseComments_name": "Condense Comments",
		"feature_copyChapterMarkdown_desc": "Copy all video chapters as a markdown timestamp list, from a button in the player controls",
		"feature_copyChapterMarkdown_name": "Copy Chapters as Markdown",
		"feature_copyVideoTitle_desc": "Adds a copy button next to the video title for one-click title copying",
		"feature_copyVideoTitle_name": "Copy Video Title Button",
		"feature_creatorCommentHighlight_desc": "Makes creator-badged and creator-hearted comments stand out with a stronger visual treatment",
		"feature_creatorCommentHighlight_name": "Highlight Creator Comments",
		"feature_customCssCode_desc": "The CSS rules to add to YouTube while Custom CSS is on.",
		"feature_customCssCode_name": "Custom CSS Rules",
		"feature_customCssInjection_desc": "Restyles YouTube with CSS rules you write yourself.",
		"feature_customCssInjection_name": "Custom CSS",
		"feature_customProgressBarColor_desc": "Change the red progress bar to any color",
		"feature_customProgressBarColor_name": "Custom Progress Bar Color",
		"feature_customSelectionColor_desc": "Override the default text-selection background with your chosen color",
		"feature_customSelectionColor_name": "Custom Text Selection Color",
		"feature_customSpeedButtons_desc": "Adds quick speed buttons below the video player with presets from 0.5x to 3x",
		"feature_customSpeedButtons_name": "Speed Preset Buttons",
		"feature_customSpeedButtons_search": "playback speed, faster than 2x, 3x, speed up",
		"feature_daCacheTTL_desc": "How many hours to keep DeArrow's titles and thumbnails before checking for newer ones.",
		"feature_daCacheTTL_name": "Cache Duration",
		"feature_daCasualClever_desc": "Votes in the clever category that keep an original title in casual mode. 0 ignores the category.",
		"feature_daCasualClever_name": "Casual Votes: Clever",
		"feature_daCasualCreative_desc": "Votes in the creative category that keep an original title in casual mode. 0 ignores the category.",
		"feature_daCasualCreative_name": "Casual Votes: Creative",
		"feature_daCasualDescriptive_desc": "Votes in the descriptive category that keep an original title in casual mode. 0 ignores the category.",
		"feature_daCasualDescriptive_name": "Casual Votes: Descriptive",
		"feature_daCasualFormat_desc": "In casual mode, still format an original title that voters accepted.",
		"feature_daCasualFormat_name": "Format Accepted Originals",
		"feature_daCasualFunny_desc": "Votes in the funny category that keep an original title in casual mode. 0 ignores the category.",
		"feature_daCasualFunny_name": "Casual Votes: Funny",
		"feature_daCasualOriginalThumb_desc": "In casual mode, also keep the creator's thumbnail when voters accepted the original title.",
		"feature_daCasualOriginalThumb_name": "Keep the Thumbnail Too",
		"feature_daCasualOther_desc": "Votes in the other category that keep an original title in casual mode. 0 ignores the category.",
		"feature_daCasualOther_name": "Casual Votes: Other",
		"feature_daCleanEmojis_desc": "Strips emojis and fancy lettering from the titles DeArrow formats.",
		"feature_daCleanEmojis_name": "Remove Emojis",
		"feature_daFallbackFormat_desc": "Tidies the original title with your Title Format when nobody has suggested a better one on DeArrow. Casual Mode turns this off.",
		"feature_daFallbackFormat_name": "Format Original Titles",
		"feature_daHideWhileFetching_desc": "Hide a card's title and thumbnail until DeArrow answers, so the clickbait never flashes. They come back after 7 seconds if it doesn't.",
		"feature_daHideWhileFetching_name": "Hide While Loading",
		"feature_daReplaceThumbs_desc": "Replace clickbait thumbnails with video screenshots",
		"feature_daReplaceThumbs_name": "Replace Thumbnails",
		"feature_daReplaceTitles_desc": "Replace clickbait titles with crowdsourced alternatives",
		"feature_daReplaceTitles_name": "Replace Titles",
		"feature_daShowOriginalHover_desc": "Hover over a replaced title to see the original",
		"feature_daShowOriginalHover_name": "Show Original on Hover",
		"feature_daShowOriginalTitle_desc": "Show the original title beneath the DeArrow replacement",
		"feature_daShowOriginalTitle_name": "Show Original Title",
		"feature_daSurfaceHome_desc": "Use DeArrow on the YouTube home feed",
		"feature_daSurfaceHome_name": "Home Feed",
		"feature_daSurfacePlaylist_desc": "Use DeArrow on playlist pages and in the watch-page playlist panel",
		"feature_daSurfacePlaylist_name": "Playlists",
		"feature_daSurfaceRelated_desc": "Use DeArrow in the recommendations beside a video",
		"feature_daSurfaceRelated_name": "Related Videos",
		"feature_daSurfaceSearch_desc": "Use DeArrow in YouTube search results",
		"feature_daSurfaceSearch_name": "Search Results",
		"feature_daSurfaceSubscriptions_desc": "Use DeArrow in the subscriptions feed",
		"feature_daSurfaceSubscriptions_name": "Subscriptions Feed",
		"feature_daSurfaceWatch_desc": "Use DeArrow's title for the video you're watching.",
		"feature_daSurfaceWatch_name": "Watch Page",
		"feature_daThumbFallback_desc": "What replaces a thumbnail nobody has submitted to DeArrow yet. Random frame matches DeArrow itself, and the stills are frames YouTube takes from every upload.",
		"feature_daThumbFallback_name": "Covers Without a Submission",
		"feature_daThumbSaturation_desc": "Fades the color out of thumbnails on cards DeArrow handles. 0% is black and white.",
		"feature_daThumbSaturation_name": "Thumbnail Saturation",
		"feature_daTitleFormat_desc": "How to format replacement titles",
		"feature_daTitleFormat_name": "Title Format",
		"feature_deArrowCasualMode_desc": "Keeps the original title when enough DeArrow users have voted it good enough, and only swaps the others.",
		"feature_deArrowCasualMode_name": "Casual Mode",
		"feature_deArrowChannelOverridesPanel_desc": "Adds a small DeArrow button next to the channel name. With DeArrow on, each click switches that channel between DeArrow, the original titles, and off.",
		"feature_deArrowChannelOverridesPanel_name": "DeArrow Per-Channel Overrides",
		"feature_deArrow_desc": "Replace clickbait titles and thumbnails with SponsorBlock data licensed under CC BY-NC-SA 4.0",
		"feature_deArrow_name": "DeArrow",
		"feature_deArrow_search": "clickbait, clickbait titles, better titles, better thumbnails, honest titles",
		"feature_dearrowPeekButton_desc": "Hold Alt to temporarily reveal original YouTube titles (undoes DeArrow/custom titles while pressed)",
		"feature_dearrowPeekButton_name": "DeArrow Peek Button",
		"feature_debugMode_desc": "Enable verbose diagnostic logging to the console",
		"feature_debugMode_name": "Debug Mode",
		"feature_defaultToLiveChat_desc": "Stream chats open on Top chat, which hides messages YouTube guesses are spam. This switches each chat to Live chat when it loads so you see every message. Switching back by hand still works.",
		"feature_defaultToLiveChat_name": "Open Streams on Live Chat",
		"feature_defaultToLiveChat_search": "live chat, top chat, stream chat, all messages, chat filter",
		"feature_denseMode_desc": "Makes Astra's own panels, buttons and toolbars more compact. YouTube's layout stays the same.",
		"feature_denseMode_name": "Dense Mode",
		"feature_diagnosticLog_desc": "Keeps a list of Astra's recent errors that you can save as a file for a bug report.",
		"feature_diagnosticLog_name": "Diagnostic Error Log",
		"feature_digitalWellbeing_desc": "Reminds you to take breaks while you watch, and tells you when you've reached your limit for the day.",
		"feature_digitalWellbeing_name": "Digital Wellbeing",
		"feature_digitalWellbeing_search": "screen time, time limit, take a break, daily limit, watching too much",
		"feature_disableAutoplayNext_desc": "Prevents the next video from automatically playing when the current one finishes",
		"feature_disableAutoplayNext_name": "Disable Autoplay Next Video",
		"feature_disableAutoplayNext_search": "autoplay, stop autoplay, next video, play next automatically",
		"feature_disableInfiniteScroll_desc": "Replace infinite scroll with a \"Load More\" button on home, search, and subscriptions pages",
		"feature_disableInfiniteScroll_name": "Disable Infinite Scroll",
		"feature_disableLoudnessNormalization_desc": "Turn off YouTube’s Stable Volume and stop the volume slider drifting below 100%. YouTube still turns down loud videos.",
		"feature_disableLoudnessNormalization_name": "Keep Volume At Full",
		"feature_disableMiniPlayer_desc": "Prevent the mini player from appearing when navigating away",
		"feature_disableMiniPlayer_name": "Disable Mini Player",
		"feature_disableMiniPlayer_search": "corner player, small player, video in the corner",
		"feature_disablePlayOnHover_desc": "Stop videos from playing when hovering over thumbnails",
		"feature_disablePlayOnHover_name": "Disable Hover Preview",
		"feature_disablePlayOnHover_search": "thumbnail preview, hover autoplay, inline playback, moving thumbnails",
		"feature_disableSpaNavigation_desc": "Loads every YouTube page from scratch instead of switching in place. It's slower, but it can fix a player that ends up the wrong size.",
		"feature_disableSpaNavigation_name": "Full Page Loads",
		"feature_downloadAudioFormat_desc": "Default format for audio-only downloads",
		"feature_downloadAudioFormat_name": "Audio Format",
		"feature_downloadCobaltFallback_desc": "Downloads through your own Cobalt server when Astra Downloader can't be reached. Turn on GitHub-Full Profile and set the server's address in the toolbar popup first.",
		"feature_downloadCobaltFallback_name": "Self-Hosted Cobalt Fallback",
		"feature_downloadHealthPanel_desc": "Shows next to the download button which yt-dlp version Astra Downloader has, whether ffmpeg is current and which JavaScript runtime it uses.",
		"feature_downloadHealthPanel_name": "Downloader Health Pills",
		"feature_downloadHistoryPanel_desc": "Adds a History button next to the download button that lists your Astra Downloader downloads, 50 at a time.",
		"feature_downloadHistoryPanel_name": "Download History Panel",
		"feature_downloadQuality_desc": "Preferred video quality for downloads",
		"feature_downloadQuality_name": "Download Quality",
		"feature_downloadScreenshotFormat_desc": "Output format for the player screenshot button. PNG is lossless and copies to clipboard; JPEG/WebP are smaller files but download-only.",
		"feature_downloadScreenshotFormat_name": "Screenshot Format",
		"feature_downloadStreamLinksPanel_desc": "Lists the direct video and audio links of the video, for tools like yt-dlp or VLC. Meant for advanced use.",
		"feature_downloadStreamLinksPanel_name": "Stream Links Panel",
		"feature_downloadSubtitlesWithScreenshot_desc": "Adds the caption on screen to the bottom of the picture when you take a Video Screenshot.",
		"feature_downloadSubtitlesWithScreenshot_name": "Include Subtitles In Screenshot",
		"feature_downloadThumbnail_desc": "Adds a button below the video to download the current video thumbnail in max resolution",
		"feature_downloadThumbnail_name": "Download Thumbnail Button",
		"feature_downloadVideoFormat_desc": "Default container format for video downloads",
		"feature_downloadVideoFormat_name": "Video Format",
		"feature_dualLanguageSubtitles_desc": "Show an independently selected second caption track below YouTube captions when available",
		"feature_dualLanguageSubtitles_name": "Dual-language Subtitles",
		"feature_dualSubtitleLanguage_desc": "The second caption language, shown under YouTube's own captions.",
		"feature_dualSubtitleSelectable_name": "Selectable Second Subtitles",
		"feature_dualSubtitleSelectable_desc": "Lets you select the second subtitle line, so a popup dictionary like Yomitan can read it. Clicks anywhere else on the video still reach the player.",
		"feature_captionStudyMode_name": "Caption Study Mode",
		"feature_captionStudyMode_desc": "Pauses the video at the end of each caption line so you can read it or say it back, and adds a Replay line button to the player controls. It follows the captions on screen, or your transcript language when captions are off.",
		"captionStudyReplay": "Replay line",
		"feature_captionStudyCards_name": "Study Cards from Captions",
		"feature_captionStudyCards_desc": "Adds Save line and Export buttons to the player controls. Save line keeps the caption line on screen, the second subtitle line when Dual Subtitles shows one, a link to that moment and a still of the frame. Export writes a CSV that Anki imports, with the stills in a ZIP to copy into Anki’s collection.media folder. Nothing leaves your browser.",
		"feature_captionStudyCardFrames_name": "Save a Still with Each Card",
		"feature_captionStudyCardFrames_desc": "Keeps a small picture of the video frame with each study card. The userscript saves text only.",
		"feature_captionWordLookup_name": "Look Up Caption Words",
		"feature_captionWordLookup_desc": "With Caption Study Mode on, hover, click or Tab to a word in the captions to see what it means in that line, from your browser's built-in translator or the AI service you set up. The video pauses while the card is open. Saved words are underlined in later captions, and the side panel lists them.",
		"captionWordClose": "Close",
		"captionWordLooking": "Looking it up…",
		"captionWordSave": "Save word",
		"captionWordSaved": "Saved",
		"captionWordSameLanguage": "These captions are already in your language.",
		"captionWordFailed": "This word couldn’t be looked up this time.",
		"captionWordUnavailable": "No translator is available. This browser has no built-in translator for these languages, and no AI service is set up.",
		"captionWordNoMeaning": "No meaning came back for this word.",
		"captionWordSaveFailed": "The word couldn't be saved. Browser storage may be full.",
		"feature_captionSoundCues_name": "Highlight Sound Cues in Captions",
		"feature_captionSoundCues_desc": "Shows sound cues in brackets, like [Music] or (laughing), and lines with a music note in their own color and a smaller size, so they stand apart from speech. It goes by the brackets and notes, so it works in any caption language.",
		"feature_captionSoundCues_search": "sound cues, captions, subtitles, music, brackets, sound effects, deaf, hard of hearing",
		"feature_captionSoundCueBrackets_name": "Bracketed Cues",
		"feature_captionSoundCueBrackets_desc": "Highlight cues in brackets, like [Applause] or (door slams).",
		"feature_captionSoundCueBrackets_search": "brackets, applause, laughter, sound effects",
		"feature_captionSoundCueMusic_name": "Music Lines",
		"feature_captionSoundCueMusic_desc": "Highlight lines marked with a music note, like sung lyrics.",
		"feature_captionSoundCueMusic_search": "music note, lyrics, singing, song",
		"studyCardSave": "Save line as a study card",
		"studyCardExport": "Export cards",
		"studyCardExportCount": "Export {count} study cards",
		"studyCardSaved": "Line saved. {count} study cards.",
		"studyCardNoLine": "There’s no caption line to save. Turn captions on and try again.",
		"studyCardFull": "Study cards are full. Export them and delete the saved ones to save more.",
		"studyCardSaveFailed": "The card couldn’t be saved. Browser storage may be full.",
		"studyCardNone": "No study cards saved yet.",
		"studyCardExported": "Exported {count} study cards. Import the CSV in Anki.",
		"studyCardExportedPictures": "Exported {count} study cards. Copy the pictures from the ZIP into Anki’s collection.media folder, then import the CSV.",
		"studyCardDeleteSaved": "Delete saved cards",
		"studyCardDeleted": "Saved study cards deleted.",
		"feature_dualSubtitleLanguage_name": "Second Subtitle Language",
		"feature_dwBreakIntervalMin_desc": "How many minutes you watch before the next break reminder. Set it to 0 for no reminders.",
		"feature_dwBreakIntervalMin_name": "Break Reminder Interval",
		"feature_dwBreakIntervalMin_search": "take a break, pause reminder, rest",
		"feature_dwDailyCapMin_desc": "How many minutes a day you want to watch before Astra Deck tells you, or 0 for no limit.",
		"feature_dwDailyCapMin_name": "Daily Watch Limit",
		"feature_dwDailyCapMin_search": "screen time, time limit, daily cap",
		"feature_dwCapLockHours_desc": "Makes a looser change to your daily or weekly limit wait this many hours before it applies. That covers a higher limit or none, Snooze in place of Hard block, a shorter lock and turning Digital Wellbeing off. A stricter change applies right away.",
		"feature_dwCapLockHours_name": "Lock My Limits",
		"feature_dwCapLockHours_search": "lock, commitment, cooldown, delay, self control",
		"feature_dwWeeklyCapMin_desc": "How many minutes a week you want to watch, or 0 for no weekly limit. It works like the daily limit and uses the same action. Weeks start on Sunday or Monday, the way your browser's language has it.",
		"feature_dwWeeklyCapMin_name": "Weekly Watch Limit",
		"feature_dwWeeklyCapMin_search": "weekly limit, weekly allowance, screen time, time limit",
		"feature_dwDailyCapMode_desc": "Choose whether reaching the daily limit blocks videos until midnight or lets you snooze or dismiss it.",
		"feature_dwDailyCapMode_name": "Daily Limit Action",
		"feature_dwDimPage_desc": "Darkens the video and the page in small steps over the last five minutes before a break or a limit, so the reminder doesn't come out of nowhere. Text stays easy to read.",
		"feature_dwDimPage_name": "Dim YouTube Before a Reminder",
		"feature_dwDimPage_search": "darken screen, fade out, gradual reminder, wind down, grayscale, less jarring break reminder",
		"feature_dwBlackScreenFirst_desc": "Fades the screen to black for two seconds before a break or limit reminder shows its text. With Reduced Motion on, it cuts to black without the fade.",
		"feature_dwBlackScreenFirst_name": "Black Screen Before a Reminder",
		"feature_dwBlackScreenFirst_search": "black screen, fade to black, blackout, pause cue, break reminder",
		"feature_elementZapper_desc": "Click a shelf, panel, or promo to hide it, and keep hiding it.",
		"feature_elementZapper_name": "Element Zapper",
		"feature_enableCPU_Tamer_desc": "Reduce CPU usage by throttling background timers; in hidden tabs it also force-releases YouTube web locks and closes idle database connections",
		"feature_enableCPU_Tamer_name": "CPU Tamer",
		"feature_enableCPU_Tamer_search": "slow, laggy, lag, high CPU, performance",
		"feature_enableHandleRevealer_desc": "Show the original channel name next to @handle in comments",
		"feature_enableHandleRevealer_name": "Comment Handle Revealer",
		"feature_expandVideoWidth_desc": "Stretch the video to fill the space when sidebar is hidden",
		"feature_expandVideoWidth_name": "Expand Video Width",
		"feature_featureDisableFeed_desc": "Pauses a feature that a YouTube change has broken until a fix is out. Astra reads a small list from its GitHub repository, and that list can only pause features.",
		"feature_featureDisableFeed_name": "Known-Breakage Notices",
		"feature_feedPrefilter_desc": "Takes blocked channels out of what YouTube loads as you scroll and move between pages, so their cards don't flash up first. The first page you open is cleaned right after it loads. Playlists and the player aren't touched.",
		"feature_feedPrefilter_name": "Filter Feeds Before Render",
		"feature_feedTriageProfile_desc": "Flip on a curated focus recipe: hides Shorts, live streams, upcoming premieres, mixes, watched videos, and AI Summary. Toggling off restores prior values.",
		"feature_feedTriageProfile_name": "Feed Triage Profile",
		"feature_filmotTitleRestore_desc": "Puts titles back on deleted and private videos in a playlist, after you turn on Show unavailable videos in the playlist's menu. Sends those video IDs to Filmot using your own API key from the toolbar popup, or links each video to its Filmot page when there's no key.",
		"feature_filmotTitleRestore_name": "Restore Deleted Video Titles",
		"feature_fineSpeedControl_desc": "Extend speed range to 0.1x-16x with 0.05x increments. Scroll on the speed badge to adjust.",
		"feature_fineSpeedControl_name": "Fine Speed Control",
		"feature_fitPlayerToWindow_desc": "Make the video player fill the entire browser window",
		"feature_fitPlayerToWindow_name": "Fit Player to Window",
		"feature_fitPlayerToWindow_search": "full window, fill the window, bigger player, wide player",
		"feature_floatingLogoOnWatch_desc": "Puts Astra's own buttons in the player's lower right corner in place of YouTube's: quick links, tools and settings.",
		"feature_floatingLogoOnWatch_name": "Astra Player Dock",
		"feature_focusedMode_desc": "Hides everything except the video player and comments for a distraction-free experience",
		"feature_focusedMode_name": "Focused Mode",
		"feature_focusedMode_search": "distraction free, only the video, no distractions",
		"feature_forceDarkEverywhere_desc": "Applies dark theme to YouTube pages that may not respect dark mode (settings, about, etc.)",
		"feature_forceDarkEverywhere_name": "Force Dark on All YouTube Pages",
		"feature_forceDarkEverywhere_search": "dark mode, night mode, dark theme",
		"feature_forceDvr_desc": "Tries to let you rewind live streams that have rewinding turned off. It won't work on every stream.",
		"feature_forceDvr_name": "Force DVR for Live Streams",
		"feature_forceH264_desc": "Plays videos in H.264 instead of VP9 or AV1, which is easier on older computers. Quality usually tops out at 1080p.",
		"feature_forceH264_name": "Force H.264 Codec",
		"feature_forceStandardFps_desc": "Plays videos at up to 30 frames per second instead of 60, which is easier on older computers. If a video has a quality only at 60 fps, that quality is left out. Starts with the next video.",
		"feature_forceStandardFps_name": "Force Standard Frame Rate",
		"feature_forcedColorsSupport_desc": "Always on. When your system uses a high-contrast theme, Astra's buttons and panels use your system's colors, so this switch changes nothing.",
		"feature_forcedColorsSupport_name": "Forced Colors / High Contrast Support",
		"feature_frameByFrameButtons_desc": "Add visible step-back (,) and step-forward (.) buttons to the player controls for precise frame navigation",
		"feature_frameByFrameButtons_name": "Frame-by-Frame Buttons",
		"feature_fullTitles_desc": "Remove the 2-line clamp on thumbnail titles so long titles show in full",
		"feature_fullTitles_name": "Show Full Video Titles",
		"feature_fullWidthSubscriptions_desc": "Expand the subscription grid to fill the page",
		"feature_fullWidthSubscriptions_name": "Full-Width Subscriptions",
		"feature_fullscreenOnDoubleClick_desc": "Double-click anywhere on the video to toggle fullscreen (replaces default seek behavior)",
		"feature_fullscreenOnDoubleClick_name": "Double-Click Fullscreen",
		"feature_fullscreenScroll_desc": "Scroll down while fullscreen to read the description, comments, and related videos; scroll back up to return to the video",
		"feature_fullscreenScroll_name": "Scroll in Fullscreen",
		"feature_globalAriaLiveRegion_desc": "Turn this on if your screen reader skips Astra's pop-up notices. They're then read out in a way more screen readers support.",
		"feature_globalAriaLiveRegion_name": "Screen Reader Notices",
		"feature_grayscaleThumbnails_desc": "Shows thumbnails in grayscale to reduce visual distraction. Color comes back on hover.",
		"feature_grayscaleThumbnails_name": "Grayscale Thumbnails",
		"feature_guideHide_charts_desc": "Hide the Charts entry",
		"feature_guideHide_charts_name": "Charts",
		"feature_guideHide_footer_desc": "Hide the Guide footer links",
		"feature_guideHide_footer_name": "Footer",
		"feature_guideHide_gaming_desc": "Hide the Gaming entry",
		"feature_guideHide_gaming_name": "Gaming",
		"feature_guideHide_help_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_help_name": "Help",
		"feature_guideHide_history_desc": "Hide the History entry",
		"feature_guideHide_history_name": "History",
		"feature_guideHide_home_desc": "Hide the Home entry in the Guide",
		"feature_guideHide_home_name": "Home",
		"feature_guideHide_learning_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_learning_name": "Learning",
		"feature_guideHide_likedVideos_desc": "Hide the Liked Videos entry",
		"feature_guideHide_likedVideos_name": "Liked Videos",
		"feature_guideHide_live_desc": "Hide the Live topic entry",
		"feature_guideHide_live_name": "Live",
		"feature_guideHide_memberships_desc": "Hide the Memberships entry",
		"feature_guideHide_memberships_name": "Memberships",
		"feature_guideHide_movies_desc": "Hide the Movies & TV entry",
		"feature_guideHide_movies_name": "Movies & TV",
		"feature_guideHide_music_desc": "Hide the Music topic entry",
		"feature_guideHide_music_name": "Music",
		"feature_guideHide_news_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_news_name": "News",
		"feature_guideHide_playables_desc": "Hide the Playables entry",
		"feature_guideHide_playables_name": "Playables",
		"feature_guideHide_playlists_desc": "Hide the Playlists entry",
		"feature_guideHide_playlists_name": "Playlists",
		"feature_guideHide_podcasts_desc": "Hide the Podcasts entry",
		"feature_guideHide_podcasts_name": "Podcasts",
		"feature_guideHide_premium_desc": "Hide the YouTube Premium entry",
		"feature_guideHide_premium_name": "YouTube Premium",
		"feature_guideHide_reportHistory_desc": "Hide the Report History entry",
		"feature_guideHide_reportHistory_name": "Report History",
		"feature_guideHide_settings_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_settings_name": "Settings",
		"feature_guideHide_sports_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_sports_name": "Sports",
		"feature_guideHide_studio_desc": "Hide the YouTube Studio entry",
		"feature_guideHide_studio_name": "YouTube Studio",
		"feature_guideHide_subscriptions_desc": "Hide the Subscriptions entry",
		"feature_guideHide_subscriptions_name": "Subscriptions",
		"feature_guideHide_trending_desc": "YouTube no longer shows this entry in its sidebar",
		"feature_guideHide_trending_name": "Trending",
		"feature_guideHide_watchLater_desc": "Hide the Watch Later entry",
		"feature_guideHide_watchLater_name": "Watch Later",
		"feature_guideHide_yourVideos_desc": "Hide the Your Videos / Studio entry",
		"feature_guideHide_yourVideos_name": "Your Videos",
		"feature_guideHide_youtubeKids_desc": "Hide the YouTube Kids entry",
		"feature_guideHide_youtubeKids_name": "YouTube Kids",
		"feature_guideHide_youtubeLabs_desc": "Hide the YouTube Labs entry",
		"feature_guideHide_youtubeLabs_name": "YouTube Labs",
		"feature_guideHide_youtubeMusic_desc": "Hide the YouTube Music entry",
		"feature_guideHide_youtubeMusic_name": "YouTube Music",
		"feature_guideHide_youtubeTv_desc": "Hide the YouTube TV entry",
		"feature_guideHide_youtubeTv_name": "YouTube TV",
		"feature_heatmapSmartSpeed_desc": "Play the parts nobody rewatches faster, and drop back to your own speed through the most-replayed moments. Off by default; needs a video with heatmap data.",
		"feature_heatmapSmartSpeed_name": "Heatmap Smart Speed",
		"feature_hiddenActionButtonsManager_desc": "Choose which action buttons to hide below videos",
		"feature_hiddenActionButtonsManager_name": "Hide Action Buttons",
		"feature_hiddenActionButtonsManager_search": "buttons under the video, like and share buttons, thanks button, clip button",
		"feature_hiddenChatElementsManager_desc": "Choose which live chat elements to hide",
		"feature_hiddenChatElementsManager_name": "Hide Chat Elements",
		"feature_hiddenGuideElementsManager_desc": "Choose individual left-navigation (Guide) entries to hide",
		"feature_hiddenGuideElementsManager_name": "Hide Guide Elements",
		"feature_hiddenGuideElementsManager_search": "left menu, left sidebar, sidebar links, sidebar items, menu entries",
		"feature_hiddenPlayerControlsManager_desc": "Choose which player control buttons to hide",
		"feature_hiddenPlayerControlsManager_name": "Hide Player Controls",
		"feature_hiddenPlayerControlsManager_search": "player buttons, buttons on the video, control bar",
		"feature_hiddenWatchElementsManager_desc": "Choose which elements to hide below videos",
		"feature_hiddenWatchElementsManager_name": "Hide Watch Page Elements",
		"feature_hideAiContextPanels_desc": "Remove fact-checking and contextual information panels",
		"feature_hideAiContextPanels_name": "Hide AI Context Panels",
		"feature_hideAiSummary_desc": "Remove AI summaries from videos, search results, and live chat",
		"feature_hideAiSummary_name": "Hide AI Summary",
		"feature_hideAirplayButton_desc": "Remove the Airplay icon from the player controls",
		"feature_hideAirplayButton_name": "Hide Airplay Button",
		"feature_hideAskAi_desc": "Remove Ask buttons, panels, and search suggestions, on Shorts too",
		"feature_hideAskAi_name": "Hide Ask AI",
		"feature_hideAskAi_search": "remove AI, no AI, ask button, Gemini",
		"feature_hideAutoChapters_desc": "Removes the chapters YouTube generates on its own, from the progress bar and the chapters panel. Chapters the creator wrote in the description stay.",
		"feature_hideAutoChapters_name": "Hide AI Chapters",
		"feature_hideAutoplayToggle_desc": "Removes the autoplay toggle switch from the player controls",
		"feature_hideAutoplayToggle_name": "Hide Autoplay Toggle",
		"feature_hideChannelBanner_desc": "Hides the banner art at the top of a channel page and the video some channels play behind their name. The name, subscribe button and tabs stay where they are.",
		"feature_hideChannelBanner_name": "Hide Channel Banner and Backdrop",
		"feature_hideChannelJoinButton_desc": "Remove the Join/membership button on channel pages",
		"feature_hideChannelJoinButton_name": "Hide Channel Join Button",
		"feature_hideChannelWatermark_desc": "Hides the channel's logo in the bottom corner of the video. Captions stay where they are.",
		"feature_hideChannelWatermark_name": "Hide Channel Watermark",
		"feature_hideChannelWatermark_search": "channel logo on video, subscribe logo in the corner, branding watermark",
		"feature_hideCollaborations_desc": "Hide multi-creator collaboration uploads from your subscriptions feed",
		"feature_hideCollaborations_name": "Hide Collaborations",
		"feature_hideCommentActionMenu_desc": "Remove action menu from individual comments",
		"feature_hideCommentActionMenu_name": "Hide Comment Actions",
		"feature_hideCommentAttachments_desc": "Hides the GIFs and pictures people attach to comments. The comment text stays.",
		"feature_hideCommentAttachments_name": "Hide Comment GIFs and Images",
		"feature_hideCommentComposer_desc": "Remove the \"Add a comment\" text field above comments",
		"feature_hideCommentComposer_name": "Hide Comment Composer",
		"feature_hideCommentDislikeButton_desc": "Remove the dislike button from comment actions since it adds no useful feedback",
		"feature_hideCommentDislikeButton_name": "Hide Comment Dislike",
		"feature_hideCommentReplyButton_desc": "Remove the Reply button on individual comments",
		"feature_hideCommentReplyButton_name": "Hide Comment Reply Button",
		"feature_hideCommentTeaser_desc": "Remove the \"Scroll for comments\" prompt on watch pages",
		"feature_hideCommentTeaser_name": "Hide Comment Teaser",
		"feature_hideCreateButton_desc": "Remove the \"Create\" button from the header toolbar",
		"feature_hideCreateButton_name": "Hide Create Button",
		"feature_hideDescriptionExtras_desc": "Remove extra elements in the description area",
		"feature_hideDescriptionExtras_name": "Hide Description Extras",
		"feature_hideDescriptionRow_desc": "Remove the video description panel below the player",
		"feature_hideDescriptionRow_name": "Hide Description",
		"feature_hideEndCards_desc": "Removes the clickable end screen cards/annotations that overlay the video in the last seconds. Also covered by Hide Video End Content.",
		"feature_hideEndCards_name": "Hide End Screen Cards",
		"feature_hideEndCards_search": "end screen, end screen suggestions, videos covering the end",
		"feature_hideFundraiser_desc": "Remove fundraiser and donation badges",
		"feature_hideFundraiser_name": "Hide Fundraisers",
		"feature_hideGeminiButtons_desc": "Hides YouTube's Gemini buttons and leaves its other AI features alone.",
		"feature_hideGeminiButtons_name": "Hide Gemini Buttons",
		"feature_hideHashtags_desc": "Remove hashtag links above video titles",
		"feature_hideHashtags_name": "Hide Hashtags",
		"feature_hideHomeFeed_desc": "Leaves Home empty except for the search bar and the sidebar. A button brings the feed back until you leave the page.",
		"feature_hideHomeFeed_name": "Hide Home Feed",
		"feature_hideHomeFeed_search": "empty home page, blank home, home recommendations, distraction free",
		"feature_hideInfoCards_desc": "Removes the \"i\" info card teasers and popups that appear during video playback",
		"feature_hideInfoCards_name": "Hide Info Cards",
		"feature_hideInfoCards_search": "cards in the corner, popup cards, i button",
		"feature_hideInfoPanels_desc": "Remove Wikipedia/context info boxes that appear below videos (FEMA, COVID, etc.)",
		"feature_hideInfoPanels_name": "Hide Info Panels",
		"feature_hideJumpAheadButton_desc": "Remove the Jump Ahead prompt that appears after skipping on eligible videos.",
		"feature_hideJumpAheadButton_name": "Hide Jump Ahead",
		"feature_hideLatestPosts_desc": "Hide community posts and updates sections from feeds",
		"feature_hideLatestPosts_name": "Hide Latest Posts",
		"feature_hideLiveChatEngagement_desc": "Remove engagement prompts in live chat",
		"feature_hideLiveChatEngagement_name": "Hide Chat Engagement",
		"feature_hideMembersOnly_desc": "Hide members-only feed cards on Home and Subscriptions",
		"feature_hideMembersOnly_name": "Hide Members Only",
		"feature_hideMerchShelf_desc": "Remove merchandise promotions below videos",
		"feature_hideMerchShelf_name": "Hide Merch Shelf",
		"feature_hideNewsHome_desc": "Hide news sections from the homepage",
		"feature_hideNewsHome_name": "Hide News Section",
		"feature_hideNotificationBadge_desc": "Removes the red notification count badge from the bell icon",
		"feature_hideNotificationBadge_name": "Hide Notification Badge",
		"feature_hideNotificationButton_desc": "Remove the notification bell icon from the header",
		"feature_hideNotificationButton_name": "Hide Notification Bell",
		"feature_hideOwnAvatar_desc": "Remove your account avatar button from the header",
		"feature_hideOwnAvatar_name": "Hide Own Avatar",
		"feature_hidePaidContentOverlay_desc": "Remove \"Includes paid promotion\" overlays on thumbnails and watch pages",
		"feature_hidePaidContentOverlay_name": "Hide Promotion Badges",
		"feature_hidePaidPromotionWatch_desc": "Remove \"paid promotion\" labels on watch pages",
		"feature_hidePaidPromotionWatch_name": "Hide Paid Promotion",
		"feature_hidePinnedComments_desc": "Remove pinned comments from the comments section",
		"feature_hidePinnedComments_name": "Hide Pinned Comments",
		"feature_hidePlannedLivestreams_desc": "On the Subscriptions page, hide scheduled livestreams and premieres that only show a \"Notify me\" button. They reappear automatically once they go live.",
		"feature_hidePlannedLivestreams_name": "Hide Planned Livestreams",
		"feature_hidePlayables_desc": "Hide YouTube Playables gaming content from feeds",
		"feature_hidePlayables_name": "Hide Playables",
		"feature_hidePlaylistsHome_desc": "Hide playlist sections from the homepage",
		"feature_hidePlaylistsHome_name": "Hide Playlist Shelves",
		"feature_hideQueueOnThumbnails_desc": "Remove the \"Add to queue\" overlay button that appears on thumbnail hover",
		"feature_hideQueueOnThumbnails_name": "Hide \"Add to Queue\" on Thumbnails",
		"feature_hideRecommendedNewBadge_desc": "Hide default \"New\" badges on watch-page recommendation cards while keeping LIVE and Members badges visible.",
		"feature_hideRecommendedNewBadge_name": "Hide Recommendation \"New\" Badges",
		"feature_hideRelatedVideos_desc": "Remove the related videos panel on watch pages",
		"feature_hideRelatedVideos_name": "Hide Related Videos",
		"feature_hideRelatedVideos_search": "right sidebar, suggested videos, recommended videos, recommendations, up next",
		"feature_hideSearchSidebar_desc": "Remove the right-hand sidebar on search results pages",
		"feature_hideSearchSidebar_name": "Hide Search Sidebar",
		"feature_hideSeekChip_desc": "Hides the small \"+5\" or \"-10\" bubble that rides along the progress bar when you skip with the keyboard.",
		"feature_hideSeekChip_name": "Hide Seek Chip",
		"feature_hideSeekChip_search": "+5 bubble, skip bubble, arrow key overlay, seek indicator",
		"feature_hideShortsBesideVideos_desc": "Takes Shorts out of the suggestions on the watch page.",
		"feature_hideShortsBesideVideos_name": "Hide Shorts Beside Videos",
		"feature_hideShortsBesideVideos_search": "shorts in related videos, shorts sidebar, up next shorts",
		"feature_hideShortsInSearch_desc": "Takes Shorts out of search results. While this is off, you can still look one up.",
		"feature_hideShortsInSearch_name": "Hide Shorts in Search",
		"feature_hideShortsInSearch_search": "shorts in results, short videos when searching",
		"feature_hideShortsInSubscriptions_desc": "Takes the Shorts shelf and single Shorts off your Subscriptions feed.",
		"feature_hideShortsInSubscriptions_name": "Hide Shorts in Subscriptions",
		"feature_hideShortsInSubscriptions_search": "shorts subs feed, shorts from channels I follow",
		"feature_hideShortsOnChannels_desc": "Hides the Shorts shelf on a channel's Home tab. The Shorts tab always stays.",
		"feature_hideShortsOnChannels_name": "Hide Shorts on Channel Pages",
		"feature_hideShortsOnChannels_search": "shorts shelf on channel, creator page shorts",
		"feature_hideShortsOnHome_desc": "Takes the Shorts shelf and single Shorts off your Home feed.",
		"feature_hideShortsOnHome_name": "Hide Shorts on Home",
		"feature_hideShortsOnHome_search": "home shorts, shorts shelf home, short videos on the front page",
		"feature_hideShortsRemix_desc": "Removes the Remix button from the buttons beside a Short.",
		"feature_hideShortsRemix_name": "Hide Shorts Remix Button",
		"feature_hideShortsRemix_search": "remix, remix button, shorts buttons, action bar",
		"feature_hideShortsShopStickers_desc": "Hide Shop stickers, disclosure tags, and product cards overlaid on YouTube Shorts.",
		"feature_hideShortsShopStickers_name": "Hide Shorts Shop Stickers",
		"feature_hideSidebar_desc": "Remove the left navigation sidebar completely",
		"feature_hideSidebar_name": "Hide Sidebar",
		"feature_hideSidebar_search": "left menu, left sidebar, navigation menu",
		"feature_hideSubscriptionOptions_desc": "Remove the \"Latest\" header and view toggles on subscriptions",
		"feature_hideSubscriptionOptions_name": "Hide Layout Options",
		"feature_hideSubscriptionsRelevantShelf_desc": "Remove the shelf YouTube puts above your newest uploads. Shorts and the rest of the feed stay.",
		"feature_hideSubscriptionsRelevantShelf_name": "Hide \"Most Relevant\" in Subscriptions",
		"feature_hideThumbnailBadges_desc": "Hide the \"New\", \"4K\" and \"CC\" badges on video cards. The duration and the watched bar stay.",
		"feature_hideThumbnailBadges_name": "Hide Thumbnail Badges",
		"feature_hideVideoEndContent_desc": "Remove end cards, end screen, annotations, and video grid when videos finish. Superset of Hide End Screen Cards.",
		"feature_hideVideoEndContent_name": "Hide Video End Content",
		"feature_hideVideosBlurKeywords_desc": "Blur thumbnails and titles when the video title or channel name matches a keyword.",
		"feature_hideVideosBlurKeywords_name": "Blur Instead of Hide",
		"feature_hideVideosFromHome_desc": "Hide videos/channels from feeds. Includes keyword filter, duration filter, and channel blocking.",
		"feature_hideVideosFromHome_name": "Video Hider",
		"feature_hideVideosFromHome_search": "block a channel, block channels, mute words, keyword filter, blacklist, hide videos longer than",
		"feature_hideVideosLowSignalFilter_desc": "Hides older videos that still have few views. You set the age and the view count below, and a video stays when YouTube doesn't show them.",
		"feature_hideVideosLowSignalFilter_name": "Hide Low-Signal Videos",
		"feature_hideVideosLowSignalMinAgeDays_desc": "How many days a video gets to find viewers before it can be hidden.",
		"feature_hideVideosLowSignalMinAgeDays_name": "Low-Signal Age Threshold",
		"feature_hideVideosLowSignalMinViews_desc": "Videos with fewer views than this can be hidden. Set it to 0 to hide none.",
		"feature_hideVideosLowSignalMinViews_name": "Low-Signal View Threshold",
		"feature_hideVideosMadeWithAiFilter_desc": "Hides videos that YouTube labels as made with AI. Astra learns the label when you open a video, then hides that video's cards everywhere.",
		"feature_hideVideosMadeWithAiFilter_name": "Made With AI Label",
		"feature_hideVideosMadeWithAiFilter_search": "AI slop, AI videos, AI generated, fake videos",
		"feature_hideVideosMadeWithAiLookups_desc": "Asks YouTube for each video's AI label, so labeled ones are hidden before you open them. Works with Made With AI Label and sends one small request for every card, without your cookies.",
		"feature_hideVideosMadeWithAiLookups_name": "Look Up AI Labels",
		"feature_hideVideosPassedOverVisits_desc": "How many visits a video gets to catch your eye before Home stops showing it. Looks less than 30 minutes apart count as one visit.",
		"feature_hideVideosPassedOverVisits_name": "Visits Before Hiding",
		"feature_hideVideosPassedOverVisits_search": "how many times, seen count, repeat limit",
		"feature_hideVideosPassedOver_desc": "Hides a video from Home once you've passed it over in several separate visits. Opening it starts the count again. The counts stay on this device for 30 days. Subscriptions and search aren't touched.",
		"feature_hideVideosPassedOver_name": "Hide Videos You Pass Over",
		"feature_hideVideosPassedOver_search": "seen before, same videos again, repeated recommendations, ignored videos, stale home feed",
		"feature_hideVideosSubscribedOnHome_desc": "Keeps videos from channels you're subscribed to off Home, so it has room for new ones. They stay in Subscriptions, in search and beside videos. The list of your channels comes from YouTube's sidebar and stays on this device.",
		"feature_hideVideosSubscribedOnHome_name": "Hide Subscribed Channels on Home",
		"feature_hideVideosSubscribedOnHome_search": "discover new channels, only new channels, already subscribed, followed channels, channels I follow",
		"feature_hideVideosSyntheticNarrationFilter_desc": "Hide cards whose title, description, or channel text contains explicit synthetic-narration markers. Runs locally with no network or crowd database.",
		"feature_hideVideosSyntheticNarrationFilter_name": "Synthetic Narration Markers",
		"feature_hideVideosUploadCadenceFilter_desc": "Hides videos from channels that upload more often than the limit below. It only works on cards that say how often a channel posts.",
		"feature_hideVideosUploadCadenceFilter_name": "Upload Cadence Filter",
		"feature_hideVideosUploadCadencePerDay_desc": "The most videos a channel can upload in a day before its cards are hidden.",
		"feature_hideVideosUploadCadencePerDay_name": "Upload Cadence Threshold",
		"feature_hideVoiceSearch_desc": "Remove the microphone icon from the search bar",
		"feature_hideVoiceSearch_name": "Hide Voice Search",
		"feature_hideWatchedVideos_desc": "Dim or hide videos with a red progress bar (already watched) from feeds",
		"feature_hideWatchedVideos_name": "Hide Watched Videos",
		"feature_hideWatchedVideos_search": "already watched, seen videos, videos I've seen",
		"feature_homepageGridAlign_desc": "Lines up the videos on Home in even rows, even when some titles take more space than others.",
		"feature_homepageGridAlign_name": "Homepage Grid Align",
		"feature_initialPlayerStateBackground_desc": "When opening a watch page in a background tab, play or pause regardless of YouTube’s default. Useful for queueing-up multiple tabs.",
		"feature_initialPlayerStateBackground_name": "Initial Player State (Background)",
		"feature_initialPlayerStateForeground_desc": "What a video does when you open it in the tab you're looking at. Inherit leaves it to YouTube.",
		"feature_initialPlayerStateForeground_name": "Initial Player State (Foreground)",
		"feature_jumpToMostReplayed_desc": "Add a player control that seeks straight to the most-replayed moment. It appears only on videos where YouTube actually provides the heatmap.",
		"feature_jumpToMostReplayed_name": "Jump to Most Replayed",
		"feature_keepControlsWhileSeeking_desc": "Keeps the time, the buttons and the full-screen title on the player while you skip with the keyboard. YouTube fades them out until you stop.",
		"feature_keepControlsWhileSeeking_name": "Keep Time While Seeking",
		"feature_keepControlsWhileSeeking_search": "clock disappears, time hidden while seeking, controls vanish on arrow key",
		"feature_keyMoments_desc": "Highlights chapter markers on the progress bar with colored segments for quick visual navigation",
		"feature_keyMoments_name": "Key Moments Highlights",
		"feature_likeViewRatio_desc": "Shows the like-to-view percentage next to the view count on watch pages",
		"feature_likeViewRatio_name": "Like-to-View Ratio",
		"feature_listFeedLayout_desc": "Shows videos on Home, Subscriptions, Search and channel pages as rows, with the thumbnail on the left. It can't be used with Videos Per Row, and Subscription View Controls takes over on Subscriptions when it's on.",
		"feature_listFeedLayout_name": "List Feed Layout",
		"feature_liveLatencyCatchup_desc": "Shows how far behind a live stream you are and plays a little faster until you've caught up. Set the target and the top speed below.",
		"feature_liveLatencyCatchup_name": "Live Latency Catch-up",
		"feature_liveLatencyMaxRate_desc": "The fastest speed used while catching up. Your own speed comes back afterward.",
		"feature_liveLatencyMaxRate_name": "Live Catch-up Max Rate",
		"feature_liveLatencyTargetSeconds_desc": "How many seconds behind you can be before it speeds up. A lower number catches up sooner but changes speed more often.",
		"feature_liveLatencyTargetSeconds_name": "Live Latency Target",
		"feature_liveSpeedReset_desc": "When a live stream played above 1x catches up to the live edge, reset to 1x; your speed is restored if you seek back behind the edge",
		"feature_liveSpeedReset_name": "Live Catch-Up Speed Reset",
		"feature_localAiSummary_desc": "Summarizes the video with Chrome’s built-in model. Without it, Astra uses the AI provider you set up, or picks key lines from the captions on your device if you haven’t set one up.",
		"feature_localAiSummary_name": "Local AI Summary (Browser Built-In)",
		"feature_localAiTranscriptQa_desc": "Ask questions about the video and get answers that link to the moment they come from. It works with Chrome's built-in AI or the AI service you set up.",
		"feature_localAiTranscriptQa_name": "Transcript Q&A",
		"feature_describePausedFrame_desc": "Adds a Describe button to the player. It pauses the video and has Chrome's built-in AI describe the picture on screen, which your screen reader reads out, and you can ask one question about it. The frame stays on your device. The button only shows where the built-in AI can look at pictures.",
		"feature_describePausedFrame_name": "Describe the Paused Frame",
		"feature_localSubtitleFile_desc": "Adds a player button that loads an .srt or .vtt file from your computer and shows it as captions on the video.",
		"feature_localSubtitleFile_name": "Load Subtitle File",
		"feature_localSubtitleFile_search": "subtitles, captions, srt, vtt, local subtitles, subtitle file",
		"feature_logarithmicVolume_desc": "Makes the volume slider finer at the quiet end, so a small move doesn't make a big jump.",
		"feature_logarithmicVolume_name": "Logarithmic Volume Curve",
		"feature_logoToSubscriptions_desc": "Clicking the YouTube logo opens your Subscriptions page instead of Home.",
		"feature_logoToSubscriptions_name": "Logo Click → Subscriptions",
		"feature_lowPowerProfile_desc": "Turns off the features that work your computer hardest. Turn it off to get your old settings back.",
		"feature_lowPowerProfile_name": "Low Power Profile",
		"feature_lowPowerProfile_search": "slow, laggy, lag, battery, fan noise, performance",
		"feature_miniPlayerBar_desc": "Shows a floating mini-player bar at the bottom when you scroll past the video",
		"feature_miniPlayerBar_name": "Mini Player Bar",
		"feature_monetizationIndicator_desc": "Shows a label under the title that says whether the video seems to have ads or a sponsor. It's a guess from what's on the page and what SponsorBlock knows.",
		"feature_monetizationIndicator_name": "Monetization Indicator",
		"feature_monoToStereo_desc": "Center mono audio equally in both ears. Fixes one-sided recordings, lectures, and old content that sounds unbalanced on headphones.",
		"feature_monoToStereo_name": "Mono to Stereo",
		"feature_musicVideoSpeedLock_desc": "When Persistent Playback Speed is enabled, keep music-category videos at 1x so songs aren’t sped up",
		"feature_musicVideoSpeedLock_name": "Lock 1x Speed on Music Videos",
		"feature_newPlayerUiRestore_desc": "Removes the extra buttons YouTube's newest player added and makes the progress bar thin and straight. It changes less than Classic Player Chrome.",
		"feature_newPlayerUiRestore_name": "Restore Classic Player Chrome",
		"feature_newPlayerUiRestore_search": "old player, old controls, previous player, pill buttons",
		"feature_noAmbientMode_desc": "Turn off the glowing background effect that matches video colors",
		"feature_noAmbientMode_name": "Disable Ambient Mode",
		"feature_noAmbientMode_search": "glow, glow around the video, colored background",
		"feature_noFrostedGlass_desc": "Remove blur effects from UI elements",
		"feature_noFrostedGlass_name": "Disable Frosted Glass",
		"feature_notInterestedButton_desc": "Adds an X to thumbnails that tells YouTube you're not interested in the video.",
		"feature_notInterestedButton_name": "\"Not Interested\" on Thumbnails",
		"feature_notificationHideRead_desc": "Hide notifications that YouTube marks as already read.",
		"feature_notificationHideRead_name": "Hide Read Notifications",
		"feature_notificationMaxCount_desc": "Limit the number of notifications shown. Set to 0 to show all.",
		"feature_notificationMaxCount_name": "Notification Count",
		"feature_notifyAutoDubbedAudio_desc": "Tells you when YouTube starts a video with an AI-dubbed voice. You can switch back to the original in the player's settings.",
		"feature_notifyAutoDubbedAudio_name": "Notify on AI-Dubbed Audio",
		"feature_nyanCatProgressBar_desc": "Replace the video progress bar with a Nyan Cat animation",
		"feature_nyanCatProgressBar_name": "Nyan Cat Progress Bar",
		"feature_oledTheme_desc": "Turns YouTube's dark backgrounds pure black, which saves power on OLED screens.",
		"feature_oledTheme_name": "OLED Theme",
		"feature_oledTheme_search": "black background, pure black, AMOLED, dark mode",
		"feature_openInAlternativeFrontend_desc": "Adds a button next to the player that opens the video on another site, such as an Invidious or Piped server.",
		"feature_openInAlternativeFrontend_name": "Open In Alternative Frontend",
		"feature_openInNewTab_desc": "Makes video links on the home/subscriptions page open in a new tab instead of navigating away",
		"feature_openInNewTab_name": "Open Videos in New Tab",
		"feature_openThumbnailButton_desc": "Adds a View button next to it that opens the thumbnail at full size.",
		"feature_openThumbnailButton_name": "Open Thumbnail Button",
		"feature_openThumbnailButton_search": "view thumbnail, full size image",
		"feature_pauseOtherTabs_desc": "When a video starts playing, pause YouTube in all other tabs",
		"feature_pauseOtherTabs_name": "Pause Other Tabs on Play",
		"feature_pcHide_autoplay_desc": "Hide autoplay toggle from player",
		"feature_pcHide_autoplay_name": "Autoplay Toggle",
		"feature_pcHide_captions_desc": "Hide captions overlay on video",
		"feature_pcHide_captions_name": "Captions Display",
		"feature_pcHide_fullscreen_desc": "Hide fullscreen button from player",
		"feature_pcHide_fullscreen_name": "Fullscreen Button",
		"feature_pcHide_miniplayer_desc": "Hide miniplayer button from player",
		"feature_pcHide_miniplayer_name": "Miniplayer Button",
		"feature_pcHide_next_desc": "Hide next video button from player",
		"feature_pcHide_next_name": "Next Video Button",
		"feature_pcHide_pip_desc": "Hide PiP button from player",
		"feature_pcHide_pip_name": "Picture-in-Picture",
		"feature_pcHide_settings_desc": "Hide settings gear from player controls",
		"feature_pcHide_settings_name": "Settings Gear",
		"feature_pcHide_subtitles_desc": "Hide subtitles button from player",
		"feature_pcHide_subtitles_name": "Subtitles Button",
		"feature_pcHide_theater_desc": "Hide theater mode button from player",
		"feature_pcHide_theater_name": "Theater Mode Button",
		"feature_pcHide_ytLogo_desc": "Hides the YouTube logo button in the player's controls.",
		"feature_pcHide_ytLogo_name": "Native Brand Button",
		"feature_perChannelIntroOutro_desc": "Skips the start and end of every video on the channels you choose. Set the seconds with the button beside the channel name.",
		"feature_perChannelIntroOutro_name": "Per-Channel Intro/Outro Skip",
		"feature_perChannelSpeed_desc": "Remember and auto-apply preferred playback speed for each channel",
		"feature_perChannelSpeed_name": "Per-Channel Speed Memory",
		"feature_persistentQueueAutoAdvance_desc": "Remove the finished video and start the next Watch Feed entry automatically.",
		"feature_localPlaylists_name": "Local Playlists",
		"feature_localPlaylists_desc": "Keep your own named playlists in this browser, with no YouTube account. Save a video to one from any thumbnail or under the video, import a YouTube playlist, and play a list in order. This card creates, renames and deletes them, and they go along with backups.",
		"localListsSavedInTpl": "Change lists for {title}, saved in {count} now",
		"localListsSaveTpl": "Save {title} to a list",
		"localListsInListButton": "In a list",
		"localListsSaveButton": "Save to list",
		"localListsPickerTitle": "Save to a list",
		"localListsClose": "Close",
		"localListsYourLists": "Your lists",
		"localListsPickerEmpty": "No lists yet. Name one below and the video goes in it.",
		"localListsNewName": "New list name",
		"localListsCreate": "Create",
		"localListsFullTpl": "{name} is full ({count} videos).",
		"localListsAddedTpl": "Saved to {name}.",
		"localListsRemovedTpl": "Taken out of {name}.",
		"localListsTooManyTpl": "You have {count} lists, the most this keeps. Delete one first.",
		"localListsCreatedTpl": "Made {name} and saved the video to it.",
		"localListsCreateList": "Create list",
		"localListsMadeTpl": "Made {name}.",
		"localListsImportLabel": "YouTube playlist link or ID",
		"localListsImporting": "Importing…",
		"localListsImport": "Import",
		"localListsEmpty": "No lists yet. Make one here, or use the list button on any thumbnail.",
		"localListsRenameLabelTpl": "New name for {name}",
		"localListsSaveName": "Save name",
		"localListsRenamed": "Renamed.",
		"localListsCountTpl": "Videos: {count}",
		"localListsHideVideos": "Hide videos",
		"localListsShowVideos": "Show videos",
		"localListsPlay": "Play",
		"localListsPlayTpl": "Play {name}",
		"localListsRename": "Rename",
		"localListsRenameTpl": "Rename {name}",
		"localListsDelete": "Delete",
		"localListsDeleteTpl": "Delete {name}",
		"localListsPlayFromHere": "Play from here",
		"localListsPlayFromTpl": "Play {name} from {title}",
		"localListsRemove": "Remove",
		"localListsRemoveTpl": "Remove {title} from {name}",
		"localListsNoVideos": "Nothing in this list yet.",
		"localListsNothingToPlay": "This list has no videos to play yet.",
		"localListsPlayChunkTpl": "Playing {count} videos in order. Use Play from here for the rest.",
		"localListsDeletedTpl": "Deleted {name}",
		"localListsImportBadLink": "That doesn’t look like a YouTube playlist link or ID.",
		"localListsImportUnavailable": "Importing needs a YouTube page. Open this panel on YouTube and try again.",
		"localListsImportProgressTpl": "Importing… {count} so far",
		"localListsImportNone": "No videos came back. The playlist may be private or empty.",
		"localListsImportedNameTpl": "Imported playlist {id}",
		"localListsImportedCappedTpl": "Made {name} with the first {count} videos, the most a list holds.",
		"localListsImportedTpl": "Made {name}. Videos: {count}.",
		"localListsImportFailed": "The playlist couldn’t be imported.",
		"localListsSaveFailed": "The list couldn't be saved. Browser storage may be full.",
		"feature_persistentQueueAutoAdvance_name": "Watch Feed Auto-Advance",
		"feature_persistentQueue_desc": "Build a local Watch Feed from video pages and thumbnails, then play it in order.",
		"feature_persistentQueue_name": "Watch Feed",
		"feature_persistentSpeed_desc": "Remember your preferred playback speed globally and auto-apply it to every video",
		"feature_persistentSpeed_name": "Persistent Playback Speed",
		"feature_persistentSpeed_search": "default speed, remember speed, playback speed, always 2x",
		"feature_photosensitiveDimPercent_desc": "How strongly to dim the player while flashing content is detected.",
		"feature_photosensitiveDimPercent_name": "Dim Strength",
		"feature_photosensitiveFlashProtection_desc": "Sample video frames locally and briefly dim the player when a large luminance change is detected.",
		"feature_photosensitiveFlashProtection_name": "Photosensitive Flash Protection",
		"feature_photosensitiveFlashThreshold_desc": "Minimum frame luminance change that triggers protection.",
		"feature_photosensitiveFlashThreshold_name": "Flash Sensitivity",
		"feature_pipButton_desc": "Adds a player button that keeps the video playing in a small window on top of your other apps.",
		"feature_pipButton_name": "Picture-in-Picture Button",
		"feature_pipButton_search": "PiP, floating player, floating window, small window, watch while browsing",
		"feature_pitchFollowsSpeed_desc": "Sound gets higher when you speed a video up and lower when you slow it down, like a record player. YouTube normally keeps the pitch the same.",
		"feature_pitchFollowsSpeed_name": "Let Pitch Follow Speed",
		"feature_pitchFollowsSpeed_search": "chipmunk voice, tape speed, vinyl effect, preserve pitch, time stretch",
		"feature_playbackErrorRecovery_desc": "When the player shows an error screen, reload the page and restore position and speed automatically (max 3 attempts per video)",
		"feature_playbackErrorRecovery_name": "Playback Error Auto-Recovery",
		"feature_playbackSpeedOSD_desc": "Show speed overlay on the video player (like VLC) instead of corner toast",
		"feature_playbackSpeedOSD_name": "Speed Change OSD",
		"feature_playbackStatsOverlay_desc": "Shows video codec, resolution, bitrate, and dropped frame count as a togglable overlay",
		"feature_playbackStatsOverlay_name": "Playback Stats Overlay",
		"feature_playlistAutoSkipWatched_desc": "When a playlist entry reaches at least 90% watched, continue to the next entry below that threshold. This stays off until enabled.",
		"feature_playlistAutoSkipWatched_name": "Auto-Skip Watched Playlist Items",
		"feature_playlistEnhancer_desc": "Adds shuffle, copy, duration sorting, per-playlist resume, and watched-item controls to playlist panels.",
		"feature_playlistEnhancer_name": "Playlist Enhancer",
		"feature_playlistQuickRemove_desc": "Show a trash icon on each item in playlists you own for one-click removal",
		"feature_playlistQuickRemove_name": "Playlist Quick-Remove Overlay",
		"feature_playlistSearch_desc": "Adds a search input above playlist panels to filter items by title",
		"feature_playlistSearch_name": "Playlist Search",
		"feature_popOutPlayer_desc": "Detach the video into a resizable floating Picture-in-Picture window with transport controls",
		"feature_popOutPlayer_name": "Pop-Out Player",
		"feature_preciseViewCounts_desc": "Shows the full view count and the exact upload date under a video, such as 1,234,567 views instead of 1.2M.",
		"feature_preciseViewCounts_name": "Precise View Counts",
		"feature_preferDescriptiveAudio_desc": "When the preferred language offers an audio-description track, select it before the standard track.",
		"feature_preferDescriptiveAudio_name": "Prefer Descriptive Audio",
		"feature_preferredAudioLang_desc": "Language codes for the audio, your first choice first. The first one the video has is played.",
		"feature_preferredAudioLang_name": "Audio Languages",
		"feature_preloadComments_desc": "Eagerly load the comment section so it is ready when you scroll down",
		"feature_preloadComments_name": "Preload Comments",
		"feature_premiumLiveChat_desc": "Refine live chat with a polished header, raised message rows, and a better composer.",
		"feature_premiumLiveChat_name": "Premium Live Chat",
		"feature_presetAstraLook_desc": "Square corners, no left sidebar, denser grids, a restyled watch page, the Player Dock, and Theater Split. Toggle off to restore prior values.",
		"feature_presetAstraLook_name": "Astra Look",
		"feature_presetClassicLook_desc": "YouTube's own layout: rounded corners, the sidebar, avatars, related videos and the description, with Astra's clean-up still on. Toggle off to restore prior values.",
		"feature_presetClassicLook_name": "Classic YouTube",
		"feature_presetClassicLook_search": "old layout, old YouTube, normal YouTube, original look",
		"feature_presetFocus_desc": "Hides Shorts, related videos, endless scrolling, notifications and autoplay, and turns on Zen Mode and Digital Wellbeing. Turn it off to get your old settings back.",
		"feature_presetFocus_name": "Focus Preset",
		"feature_presetPowerUser_desc": "Turns on playback stats, a remembered speed, fine speed steps, resume playback, the mini player bar, focused mode and A-B loop. Turn it off to get your old settings back.",
		"feature_presetPowerUser_name": "Power User Preset",
		"feature_presetPrivacy_desc": "Cleans tracking out of the links you share and hides more of the clutter. Turn it off to get your old settings back.",
		"feature_presetPrivacy_name": "Privacy Preset",
		"feature_presetResearcher_desc": "Turns on the transcript viewer, timestamp bookmarks, the watch time tracker, AI summaries and comment search. Turn it off to get your old settings back.",
		"feature_presetResearcher_name": "Researcher Preset",
		"feature_preventAutoplay_desc": "Stop videos from automatically playing on page load",
		"feature_preventAutoplay_name": "Prevent Autoplay",
		"feature_preventAutoplay_search": "autoplay, start paused, videos starting on their own",
		"feature_profileSwitchButton_desc": "Shows two of your profiles in YouTube's top bar with the one in use filled in, so you can change over with one click. Needs two saved profiles.",
		"feature_profileSwitchButton_name": "Profile Switch in the Top Bar",
		"feature_profileSwitchButton_search": "focus mode, explore mode, switch profile, top bar button, one click, toggle modes",
		"feature_qualityDefaultBackground_desc": "Quality while you're on another tab. A low one saves data when you only listen.",
		"feature_qualityDefaultBackground_name": "Background Tab Quality",
		"feature_qualityDefaultBackground_search": "hidden tab, save data, listen only",
		"feature_qualityDefaultEmbed_desc": "Quality for YouTube's embedded player when it's open in a tab of its own.",
		"feature_qualityDefaultEmbed_name": "Embedded Player Quality",
		"feature_qualityDefaultFullscreen_desc": "Quality while the video fills the screen.",
		"feature_qualityDefaultFullscreen_name": "Fullscreen Quality",
		"feature_qualityDefaultNormal_desc": "Quality for the normal player. If a video doesn't go that high, it plays at the best it has.",
		"feature_qualityDefaultNormal_name": "Default View Quality",
		"feature_qualityDefaultNormal_search": "resolution, video quality, 1080p, 4K",
		"feature_qualityDefaultTheater_desc": "Quality while theater mode is on.",
		"feature_qualityDefaultTheater_name": "Theater Quality",
		"feature_qualityProfileMatrix_desc": "Pick a different quality for the normal player, theater mode, fullscreen and background tabs.",
		"feature_qualityProfileMatrix_name": "Per-Context Quality",
		"feature_qualityProfileMatrix_search": "1080p, 720p, 480p, 4K, resolution, video quality, default quality",
		"feature_quickLinkEditor_desc": "Customize the Astra launcher menu. One link per line: Label | URL.",
		"feature_quickLinkEditor_name": "Edit Launcher Links",
		"feature_quickLinkMenu_desc": "Adds a compact quick-links menu in the masthead with customizable links",
		"feature_quickLinkMenu_name": "Quick Links",
		"feature_reactionSpammer_desc": "Select live chat reactions and send them in a randomized loop.",
		"feature_reactionSpammer_name": "Reaction Spammer",
		"feature_rectangularizeYouTube_desc": "Gives YouTube's pill-shaped buttons and panels squarer corners. Avatars and progress rings stay round.",
		"feature_rectangularizeYouTube_name": "Rectangularize UI",
		"feature_rectangularizeYouTube_search": "rounded corners, square corners, square thumbnails",
		"feature_redditComments_desc": "Adds a link above the comments that searches Reddit for the current video in a new tab.",
		"feature_redditComments_name": "Reddit Search Link",
		"feature_redirectHomeToSubs_desc": "Automatically redirect the YouTube homepage to your subscriptions feed",
		"feature_redirectHomeToSubs_name": "Redirect Home to Subscriptions",
		"feature_redirectHomeToSubs_search": "start on subscriptions, open subscriptions first, skip the home page, start page",
		"feature_redirectShorts_desc": "Open Shorts in the standard video player",
		"feature_redirectShorts_name": "Redirect Shorts",
		"feature_redirectShorts_search": "shorts in the normal player, shorts as normal videos, rewind shorts",
		"feature_redirectToVideosTab_desc": "Open channel pages directly on the Videos tab",
		"feature_redirectToVideosTab_name": "Channels → Videos Tab",
		"feature_reducedMotion_desc": "Turns off Astra's animations and smooth scrolling. If your system already asks for less motion, Astra follows that without this switch.",
		"feature_reducedMotion_name": "Reduced Motion (strong)",
		"feature_releaseUpdateNotice_desc": "If you installed Astra Deck from a ZIP, the popup says when a newer version is on GitHub. It reads the known-breakage list Astra already downloads, so it adds no request of its own.",
		"feature_releaseUpdateNotice_name": "Update Notice for ZIP Installs",
		"feature_remainingTimeCompact_desc": "Show remaining time as minutes (e.g. -1h24m) instead of full h:mm:ss.",
		"feature_remainingTimeCompact_name": "Compact Remaining Time",
		"feature_remainingTimeDisplay_desc": "Show time remaining next to current time in the player, adjusted for playback speed",
		"feature_remainingTimeDisplay_name": "Remaining Time Display",
		"feature_remainingTimeHideFullscreen_desc": "Hide the remaining time readout while the player is fullscreen",
		"feature_remainingTimeHideFullscreen_name": "Hide in Fullscreen",
		"feature_remainingTimeEndsAt_desc": "Adds the clock time the video ends at your current speed, like \"ends 9:42 PM\", in your own clock format.",
		"feature_remainingTimeEndsAt_name": "Show When It Ends",
		"feature_rememberVolume_desc": "Persist your volume level across videos and sessions",
		"feature_rememberVolume_name": "Remember Volume",
		"feature_rememberVolume_search": "default volume, save volume, volume resets",
		"feature_removeAllShorts_desc": "Hides Shorts and the Shorts link in the sidebar. Pick the places below.",
		"feature_removeAllShorts_name": "Remove Shorts",
		"feature_removeAllShorts_search": "block shorts, shorts shelf, short videos, vertical videos, home feed without shorts",
		"feature_removeScrubber_desc": "Remove the round scrubber handle from the video progress bar",
		"feature_removeScrubber_name": "Hide Scrubber Handle",
		"feature_replayChatDensity_desc": "Show an optional activity sparkline above the progress bar for videos with replay chat, with click-to-seek highlights.",
		"feature_replayChatDensity_name": "Replay Chat Density",
		"feature_researchSpacedReview_desc": "Exports your timestamp bookmarks and watch time as Markdown or CSV. It can also collect the transcripts of up to 20 videos on the page.",
		"feature_researchSpacedReview_name": "Study / Work Export",
		"feature_researchTranscriptIndex_desc": "Saves the captions of videos you watch so you can search them later, without opening YouTube's transcript panel. They stay on this device, in the browser's IndexedDB storage.",
		"feature_researchTranscriptIndex_name": "Transcript Search Index",
		"feature_researchTranscriptSearchPanel_desc": "Adds a Search transcripts button to watch pages that searches the captions of videos you've watched. Turn on Transcript Search Index first.",
		"feature_researchTranscriptSearchPanel_name": "Transcript Search Panel",
		"feature_restoreClassicWatchLayout_desc": "Undoes the side-panel watch page YouTube started testing in October 2026. Comments and the description go back under the video, recommendations go back to the right and the theater button returns.",
		"feature_restoreClassicWatchLayout_name": "Classic Watch Layout",
		"feature_restoreClassicWatchLayout_search": "old layout, old YouTube, old design, previous layout, right sidebar, videos on the right, comments below the video",
		"feature_restoreNativeYouTubeUi_desc": "Keep channel and comment avatars and the home feed shelves. Turn this off for a sparser page without them.",
		"feature_restoreNativeYouTubeUi_name": "Show Avatars and Feed Shelves",
		"feature_restoreNativeYouTubeUi_search": "channel pictures, missing avatars, profile pictures, icons gone",
		"feature_resumePlayback_desc": "Remember where you stopped watching and automatically resume from that point",
		"feature_resumePlayback_name": "Resume Playback Position",
		"feature_resumePlayback_search": "continue watching, where I left off, remember position, start over",
		"feature_returnDislikeOnCards_desc": "Shows a small bar on thumbnails for the share of likes. The numbers are estimates from Return YouTube Dislike.",
		"feature_returnDislikeOnCards_name": "Thumbnail Like-Ratio Bars",
		"feature_returnDislike_desc": "Restore an estimated dislike count, using the public Return YouTube Dislike service. Your cookies aren't sent.",
		"feature_returnDislike_name": "Return YouTube Dislike",
		"feature_returnDislike_search": "dislikes, dislike count, number of dislikes, thumbs down",
		"feature_reversePlaylist_desc": "Adds a \"Reverse\" button to playlist panels to play oldest first",
		"feature_reversePlaylist_name": "Reverse Playlist Button",
		"feature_rssFeedLink_desc": "Shows RSS feed links on channel pages, one with everything and one without Shorts, for subscribing in a feed reader",
		"feature_rssFeedLink_name": "RSS Feed Link",
		"feature_sbCat_filler_desc": "Tangential or filler content",
		"feature_sbCat_filler_name": "Skip Filler",
		"feature_sbCat_interaction_desc": "\"Like, subscribe, comment\" reminders",
		"feature_sbCat_interaction_name": "Skip Interaction Reminders",
		"feature_sbCat_intro_desc": "Intro animations and branding",
		"feature_sbCat_intro_name": "Skip Intros",
		"feature_sbCat_music_offtopic_desc": "Non-music sections in music videos",
		"feature_sbCat_music_offtopic_name": "Skip Non-Music",
		"feature_sbCat_outro_desc": "Endcards and outro sequences",
		"feature_sbCat_outro_name": "Skip Outros",
		"feature_sbCat_poi_highlight_desc": "Jump to the highlight/point of interest (disabled by default)",
		"feature_sbCat_poi_highlight_name": "Highlight Point of Interest",
		"feature_sbCat_preview_desc": "Preview or recap of upcoming content",
		"feature_sbCat_preview_name": "Skip Previews",
		"feature_sbCat_selfpromo_desc": "Creator promoting their own products or channels",
		"feature_sbCat_selfpromo_name": "Skip Self-Promotion",
		"feature_sbCat_sponsor_desc": "Paid promotions and sponsorship segments",
		"feature_sbCat_sponsor_name": "Skip Sponsors",
		"feature_sbLandEarly_desc": "Plays the last moment of each skipped segment, so the first word after it isn't cut off.",
		"feature_sbOwnRanges_name": "Skip Ranges of Your Own",
		"feature_sbOwnRanges_desc": "Adds a [ ] button to the player. Press it where a part you want skipped starts and again where it ends, and that video skips it from then on. Your ranges stay in this browser, show on the progress bar, and go with your backups. Press the button inside a range to remove it.",
		"feature_watchedTitleSearch_name": "Remember Watched Titles",
		"feature_watchedTitleSearch_desc": "Keeps the title, channel and date of each video you watch for 10 seconds or more, so you can search them from the dashboard side panel. It stays in this browser, holds up to 2,000 videos, and nothing is sent anywhere.",
		"spWatchedTitle": "Watched videos",
		"spWatchedCopy": "Search the titles and channels of videos you've watched in this browser.",
		"spWatchedSearchPlaceholder": "Words from a title or channel",
		"spWatchedSearchAria": "Search watched videos",
		"spWatchedListAria": "Watched videos",
		"spWatchedCountTpl": "Videos: {count}",
		"spWatchedEmpty": "The videos you watch for 10 seconds or more show up here.",
		"spWatchedNoMatch": "No watched video matches those words.",
		"spWatchedEmptyTitle": "Nothing watched yet",
		"spWatchedNoMatchTitle": "No matches",
		"spCaptionWordsTitle": "Saved words",
		"spCaptionWordsCopy": "Words you saved from captions, with what they meant in that line.",
		"spCaptionWordsListAria": "Saved words",
		"spCaptionWordsCountTpl": "Words: {count}",
		"spCaptionWordsEmpty": "Hover a word in the captions and press Save word to keep it here.",
		"spCaptionWordsEmptyTitle": "No saved words yet",
		"spCaptionWordsOpenAt": "Open the video at {time}",
		"spCaptionWordsRemove": "Remove",
		"spCaptionWordsRemoveAria": "Remove {word}",
		"spCaptionWordsRemoveFailed": "Couldn't remove that word. Try again.",
		"spCaptionWordsExport": "Export for Anki",
		"spCaptionWordsExported": "Exported {count} words. Import the file in Anki.",
		"spCaptionWordsExportFailed": "Couldn't export the words. Try again.",
		"sbOwnRangeMarkStart": "Mark where a skip range starts",
		"sbOwnRangeMarkEndTpl": "Mark where the skip range ends. It starts at {time}.",
		"sbOwnRangeRemove": "Remove this skip range",
		"sbOwnRangeStartedTpl": "Skip range starts at {time}. Press the button again where it ends.",
		"sbOwnRangeSavedTpl": "This video now skips {start} to {end}.",
		"sbOwnRangeCanceled": "Skip range canceled.",
		"sbOwnRangeRemoved": "Skip range removed.",
		"sbOwnRangeSkippedAnnounce": "Skipped your skip range.",
		"sbOwnRangeKeptAnnounce": "Playing your skip range. It won't be skipped until you leave this video, and the skip range button removes it.",
		"sbSkipCategory_own": "your skip range",
		"feature_sbLandEarly_name": "Resume a Moment Early",
		"feature_sbLandEarly_search": "skip buffer, land early, sponsor cuts first word",
		"feature_sbPerChannelProfiles_desc": "Adds a button next to the channel name where you pick which parts SponsorBlock skips on that channel. SponsorBlock has to be on.",
		"feature_sbPerChannelProfiles_name": "SponsorBlock Per-Channel Profiles",
		"feature_sbReplayRewound_desc": "Once a segment was skipped, going back into it plays it. Playing up to it from earlier still skips it.",
		"feature_sbReplayRewound_name": "Play Segments You Rewind Into",
		"feature_sbReplayRewound_search": "skip once, rewind sponsor, watch skipped part again",
		"feature_scrollToPlayer_desc": "Automatically scrolls to the top of the page when navigating to a new video",
		"feature_scrollToPlayer_name": "Scroll to Player on Navigate",
		"feature_scrollWheelSpeed_desc": "Adjust playback speed by scrolling the mouse wheel over the video player",
		"feature_scrollWheelSpeed_name": "Scroll Wheel Speed",
		"feature_searchFilterDefaults_desc": "Automatically apply a default sort order (upload date, view count, or rating) to YouTube search results",
		"feature_searchFilterDefaults_name": "Search Filter Defaults",
		"feature_searchHideRelatedSearches_desc": "Hide related-search chip blocks without removing filters, corrections, or direct results.",
		"feature_searchHideRelatedSearches_name": "Hide Related Search Blocks",
		"feature_searchHideUnrelatedShelves_desc": "Keep direct video, channel, and playlist results while hiding unrelated search-page shelves.",
		"feature_searchHideUnrelatedShelves_name": "Hide Unrelated Search Shelves",
		"feature_searchHideWatchedRecommended_desc": "Hide watched-progress results and recommendation interleaves from YouTube search.",
		"feature_searchHideWatchedRecommended_name": "Hide Watched and Recommended Results",
		"feature_searchWhileWatching_desc": "Show YouTube search results in a lightweight watch-page panel without interrupting playback.",
		"feature_searchWhileWatching_name": "Search While Watching",
		"feature_selectionColor_desc": "Choose the highlight color used while custom text selection is enabled",
		"feature_selectionColor_name": "Selection Color",
		"feature_selectorHealthPanel_desc": "Shows which parts of YouTube's page Astra can't find after a redesign. You can save the report as a file and attach it to a bug report.",
		"feature_selectorHealthPanel_name": "Selector Health",
		"feature_settingsProfiles_desc": "Save your settings under a name, like Work or Music, and switch between them right here.",
		"feature_settingsProfiles_name": "Settings Profiles",
		"feature_settingsProfiles_search": "save my settings, switch settings, several setups, backup",
		"feature_shareMenuCleaner_desc": "Removes social media buttons from the share dialog, leaving only the URL copy option. Links in descriptions and comments go straight to their site instead of through YouTube's redirect page.",
		"feature_shareMenuCleaner_name": "Clean Share Menu",
		"feature_shortsAsRegularVideo_desc": "Adds normal playback controls and a seek bar to Shorts, and stops them from looping.",
		"feature_shortsAsRegularVideo_name": "Shorts Player Controls",
		"feature_shortsAutoAdvance_desc": "Stop Shorts from looping and scroll to the next Short automatically when one finishes",
		"feature_shortsAutoAdvance_name": "Shorts Auto-Advance",
		"feature_shortsDailyLimitMin_desc": "Maximum minutes of Shorts playback per local day. Set to 0 to disable.",
		"feature_shortsDailyLimitMin_name": "Shorts Daily Limit",
		"feature_shortsDailyLimitMode_desc": "Choose whether reaching the limit blocks Shorts or offers five-minute snoozes.",
		"feature_shortsDailyLimitMode_name": "Shorts Limit Action",
		"feature_shortsSpeedControl_desc": "Adds a click-to-cycle playback speed chip to the Shorts player (0.5x-2x), honoring your persistent speed default",
		"feature_shortsSpeedControl_name": "Shorts Speed Control",
		"feature_showChannelVideoCount_desc": "Display total uploaded video count next to the channel name on watch pages",
		"feature_showChannelVideoCount_name": "Show Channel Video Count",
		"feature_showLocalDownloadButton_desc": "Add a yt-dlp download options button on watch pages",
		"feature_showLocalDownloadButton_name": "Download Button",
		"feature_showLocalDownloadButton_search": "save video, download video, download music, mp4, mp3, save offline",
		"feature_showPlaylistDuration_desc": "Display total playlist runtime and speed-adjusted estimate next to the playlist header",
		"feature_showPlaylistDuration_name": "Show Playlist Duration",
		"feature_playlistDurationEndsAt_desc": "Adds the clock time the playlist ends at your current speed. On a video in the playlist it counts from where you are.",
		"feature_playlistDurationEndsAt_name": "Show When the Playlist Ends",
		"feature_showStatisticsDashboard_desc": "Track videos watched, time on YouTube, and videos hidden",
		"feature_showStatisticsDashboard_name": "Statistics Dashboard",
		"feature_showTimeInTabTitle_desc": "Prepend current playback time [5:23] to the browser tab title",
		"feature_showTimeInTabTitle_name": "Show Time in Tab Title",
		"feature_sidebarChannelsByName_desc": "Lists your subscriptions in the left sidebar by name, including the ones behind Show more",
		"feature_sidebarChannelsByName_name": "Sidebar Channels A to Z",
		"feature_sidebarChannelsByName_search": "sort subscriptions, alphabetical order, find a channel, subscription list",
		"feature_skipAutoCaptions_desc": "Keeps auto-generated captions from coming on by themselves, so you get captions somebody wrote or none. The CC button still turns them on for the video you're watching.",
		"feature_skipAutoCaptions_name": "Skip Auto-Generated Captions",
		"feature_skipAutoCaptions_search": "ASR captions, automatic captions off, wrong captions, human captions only, manual subtitles",
		"feature_sleepTimer_desc": "Pause playback after a chosen number of minutes. The player countdown chip lets you cancel or add 5 minutes.",
		"feature_sleepTimer_name": "Sleep Timer",
		"feature_sleepTimer_search": "bedtime, stop after a while, pause after an hour, fall asleep",
		"feature_softBottomGradient_desc": "Reduce the dark gradient behind the player control bar",
		"feature_softBottomGradient_name": "Soften Bottom Gradient",
		"feature_sortCommentsNewest_desc": "Automatically switch the comment sort order to \"Newest first\" on every video",
		"feature_sortCommentsNewest_name": "Sort Comments Newest First",
		"feature_sortCommentsNewest_search": "newest comments, latest comments, comment order, top comments",
		"feature_speedIndicatorOverlay_desc": "Shows the current playback speed as a small overlay on the video when not at 1x",
		"feature_speedIndicatorOverlay_name": "Speed Indicator Overlay",
		"feature_speedStep_desc": "How much to change speed per scroll tick",
		"feature_speedStep_name": "Speed Step Amount",
		"feature_speedThroughSilence_desc": "Plays the quiet stretches of a video at double your speed and drops back to your speed the moment someone talks again. Handy for lectures and talks. It leaves live streams and ads alone.",
		"feature_speedThroughSilence_name": "Speed Through Silence",
		"feature_speedThroughSilence_search": "skip silence, silence speed, lectures, playback speed, dead air",
		"feature_sponsorBlockBaseUrl_desc": "The server SponsorBlock and DeArrow get their data from. Pick another one from the list if the first is slow or down.",
		"feature_sponsorBlockBaseUrl_name": "SponsorBlock API Host",
		"feature_sponsorBlockCanonicalHost_label": "Canonical (sponsor.ajay.app)",
		"feature_sponsorBlockDirectApiHost_label": "Direct API (api.sponsor.ajay.app)",
		"feature_sponsorBlockDisabled_label": "Disabled",
		"feature_sponsorBlockMirrorUrl_desc": "A second server to try once when the main one doesn't answer.",
		"feature_sponsorBlockMirrorUrl_name": "SponsorBlock Fallback Host",
		"feature_sponsorBlock_desc": "Automatically skip sponsored segments, intros, outros, and other non-content sections using SponsorBlock data licensed under CC BY-NC-SA 4.0. Click a segment on the progress bar to watch it instead.",
		"feature_sponsorBlock_name": "SponsorBlock",
		"feature_sponsorBlock_search": "skip sponsors, skip ads inside videos, sponsored segments, skip intros",
		"feature_sponsoredContentFilter_desc": "Collapse comment and description blocks that look like sponsorships or affiliate promotions. Each item explains the match and can be restored.",
		"feature_sponsoredContentFilter_name": "Sponsored Content Filter",
		"feature_sponsoredContentFilter_search": "ads, promoted, affiliate links, sponsored",
		"feature_squareAvatars_desc": "Make channel avatars square instead of round",
		"feature_squareAvatars_name": "Square Avatars",
		"feature_squareSearchBar_desc": "Remove rounded corners from the search bar",
		"feature_squareSearchBar_name": "Square Search Bar",
		"feature_stickyChat_desc": "Keeps the live chat panel pinned at the top of the sidebar when scrolling. In fullscreen, chat floats over the video, where you can drag it and set its opacity.",
		"feature_stickyChat_name": "Sticky Live Chat",
		"feature_stickyVideo_desc": "Fills the window with the video on watch pages. Scroll down to read comments beside it, and back to the top to fill the window again.",
		"feature_stickyVideo_name": "Theater Split",
		"feature_stickyVideo_search": "comments beside the video, side by side, split screen, scroll comments while watching",
		"feature_stopShortsLooping_desc": "Pause Shorts on their final frame instead of looping, while keeping manual replay and Shorts Auto-Advance working.",
		"feature_stopShortsLooping_name": "Stop Shorts Looping",
		"feature_storageQuotaLRU_desc": "Drops the oldest entries when a saved list gets very long: hidden videos, watched marks, blocked channels, allowed channels, notes, bookmarks, AI summaries, watch progress and watch time. Old DeArrow titles and SponsorBlock segments go too.",
		"feature_storageQuotaLRU_name": "Storage Quota Management",
		"feature_styledFilterChips_desc": "Gives the topic buttons above Home and Subscriptions squarer corners, a thin outline and calmer colors.",
		"feature_styledFilterChips_name": "Styled Filter Chips",
		"feature_subStyleBgColor_desc": "Choose the color behind caption text",
		"feature_subStyleBgColor_name": "Caption Background Color",
		"feature_subStyleBgOpacity_desc": "Set the opacity behind caption text",
		"feature_subStyleBgOpacity_name": "Caption Background Opacity",
		"feature_subStyleBottomOffset_desc": "Move captions up from the bottom edge of the player",
		"feature_subStyleBottomOffset_name": "Caption Bottom Offset",
		"feature_subStyleColor_desc": "Choose the caption foreground color",
		"feature_subStyleColor_name": "Caption Text Color",
		"feature_subStyleFontFamily_desc": "Choose the typeface used for captions",
		"feature_subStyleFontFamily_name": "Caption Font Family",
		"feature_subStyleFontSize_desc": "Scale caption text from 50% to 300%",
		"feature_subStyleFontSize_name": "Caption Font Size",
		"feature_subStyleTextShadow_desc": "Add a dark shadow so captions stay readable over bright video",
		"feature_subStyleTextShadow_name": "Caption Text Shadow",
		"feature_subStyleKeepCreatorStyles_desc": "Leave colors and placement alone on captions their creator styled, like color-coded speakers or lines moved off on-screen text",
		"feature_subStyleKeepCreatorStyles_name": "Keep Creator Caption Styles",
		"feature_subscriptionAiTags_desc": "Shift+click a group to get tags for it from Chrome's built-in AI. The video titles stay on your computer.",
		"feature_subscriptionAiTags_name": "AI Tags For Subscription Groups",
		"feature_subscriptionGroups_desc": "Sort your subscriptions into named groups with the Edit Channels panel, then filter the Subscriptions page by them. Bring in channels from Google Takeout or NewPipe, and save your groups as JSON, CSV or OPML.",
		"feature_subscriptionGroups_name": "Subscription Groups",
		"feature_subscriptionViewControls_desc": "Choose Grid, List, or Compact subscriptions layouts and optionally sort the currently loaded cards newest first.",
		"feature_subscriptionViewControls_name": "Subscription View Controls",
		"feature_subscriptionsGrid_desc": "Use a denser grid layout on the subscriptions page",
		"feature_subscriptionsGrid_name": "Subscriptions Grid",
		"feature_subtitleDownload_desc": "One-click SRT download of the active caption track. It’s a standalone player button, so no sidebar is required.",
		"feature_subtitleDownload_name": "Subtitle Download (SRT)",
		"feature_subtitleStyling_desc": "Override YouTube caption appearance: font size, family, and color, plus background, position, and shadow",
		"feature_subtitleStyling_name": "Subtitle Styling",
		"feature_subtitleStyling_search": "caption size, caption color, bigger captions, caption font, caption style",
		"feature_subtitlesOnRewind_desc": "After seeking backwards, show captions for 10 seconds so you can catch the missed line, then restore the previous caption state",
		"feature_subtitlesOnRewind_name": "Subtitles on Rewind",
		"feature_theaterAutoScroll_desc": "Scroll video into full view when theater mode activates",
		"feature_theaterAutoScroll_name": "Theater Auto-Scroll",
		"feature_themeAccentColor_desc": "Custom accent color for highlights, progress bar, and active UI elements",
		"feature_themeAccentColor_name": "Accent Color",
		"feature_thinScrollbar_desc": "Use a slim, unobtrusive scrollbar",
		"feature_thinScrollbar_name": "Thin Scrollbar",
		"feature_thumbnailPreviewSize_desc": "Increase the size of thumbnail hover previews for easier viewing on large screens",
		"feature_thumbnailPreviewSize_name": "Large Thumbnail Previews",
		"feature_thumbnailQualityUpgrade_desc": "Upgrades video thumbnails to maximum resolution where available",
		"feature_thumbnailQualityUpgrade_name": "HD Thumbnails",
		"feature_timestampBookmarks_desc": "Lets you mark moments in a video and add notes to them. Click a bookmark to jump back to it, even days later.",
		"feature_timestampBookmarks_name": "Timestamp Bookmarks",
		"feature_titleCaseMode_desc": "Choose the casing used while title transformation is enabled",
		"feature_titleCaseMode_name": "Title Case Style",
		"feature_titleCaseTransform_desc": "Override YouTube’s clickbait UPPERCASE titles with a casing style of your choice",
		"feature_titleCaseTransform_name": "Transform Video Title Case",
		"feature_titleFontFamily_desc": "Changes the font of video titles only, on feeds, beside the player and above the description. Pick Roboto to get YouTube's older title font back.",
		"feature_titleFontFamily_name": "Title Font",
		"feature_titleFontFamily_search": "video title font, narrow titles, condensed font, YouTube Sans, Marquee, typeface",
		"feature_titleNormalization_desc": "Convert ALL CAPS titles to Title Case. Reduces clickbait without changing meaning.",
		"feature_titleNormalization_name": "Normalize Clickbait Titles",
		"feature_tokenThemeBridge_desc": "Uses your accent color in place of YouTube's red and the blue of its links and buttons.",
		"feature_tokenThemeBridge_name": "Accent Color on YouTube",
		"feature_transcriptAiHandoff_desc": "Adds a player-button that copies the transcript and opens your chosen AI tool with a summarization prompt pre-filled",
		"feature_transcriptAiHandoff_name": "Transcript → AI One-Click Handoff",
		"feature_transcriptQaLane_desc": "Choose whether Chrome's built-in AI on this device or the AI service you set up answers your questions.",
		"feature_transcriptQaLane_name": "Transcript Q&A Provider",
		"feature_transcriptViewer_desc": "Adds a clickable transcript panel in the sidebar with timestamp navigation and export (txt/srt/clipboard/LLM prompt)",
		"feature_transcriptViewer_name": "Transcript Sidebar",
		"feature_transcriptViewer_search": "transcript, video text, read the video, captions as text",
		"feature_uiFontFamily_desc": "Changes the font on YouTube's pages and Astra's panels, but not in the player. Pick one from the list.",
		"feature_uiFontFamily_name": "UI Font",
		"feature_uiFontFamily_search": "sidebar font, menu font, title font, typeface, change font",
		"feature_uiFontSize_desc": "Makes YouTube's text larger or smaller, from 8 to 20. YouTube's own size is 10, so 12 makes everything a fifth larger. 0 leaves it alone.",
		"feature_uiFontSize_name": "UI Font Size",
		"feature_uiFontSize_search": "text size, bigger text, smaller text, letters too small",
		"feature_uiStyleManager_desc": "Choose rounded or square UI elements",
		"feature_uiStyleManager_name": "UI Style",
		"feature_videoAgeColors_desc": "Color-coded thumbnail borders by upload age: fresh (green), week (blue), month (yellow), year (orange), ancient (red)",
		"feature_videoAgeColors_name": "Video Age Color Coding",
		"feature_videoContextMenu_desc": "Right-click on the video player for yt-dlp download actions",
		"feature_videoContextMenu_name": "Player Download Menu",
		"feature_videoFlip_desc": "Mirror the video horizontally or vertically. Useful for mirrored dance tutorials, text readability, or flipped recordings.",
		"feature_videoFlip_name": "Video Flip",
		"feature_videoInsights_desc": "Shows the video's category, exact upload date, channel ID and tags. When the page is missing some of them, it asks YouTube once, without your cookies.",
		"feature_videoInsights_name": "Video Insights",
		"feature_videoLoopButton_desc": "Add a loop toggle button to the player controls for one-click video looping",
		"feature_videoLoopButton_name": "Video Loop Button",
		"feature_videoLoopButton_search": "repeat, replay, play again, on repeat",
		"feature_videoNotes_desc": "Write a private note for each video, kept on this device. You can export your notes, and Astra keeps the 1,000 you edited last.",
		"feature_videoNotes_name": "Per-Video Notes",
		"feature_videoResolutionBadge_desc": "Shows a 4K, HD, or SD badge on video thumbnails based on available quality",
		"feature_videoResolutionBadge_name": "Resolution Badge on Thumbnails",
		"feature_videoRotation_desc": "Turns the picture by 90, 180 or 270 degrees, for videos filmed sideways.",
		"feature_videoRotation_name": "Video Rotation",
		"feature_videoScreenshot_desc": "Capture the current video frame as a PNG image. It copies to the clipboard and downloads.",
		"feature_videoScreenshot_name": "Video Screenshot",
		"feature_videoScreenshot_search": "capture a frame, snapshot, save a picture, screen grab",
		"feature_videoVisualFilters_desc": "Adjust the picture's brightness, contrast, color strength and tint, or make it gray or sepia.",
		"feature_videoVisualFilters_name": "Video Visual Filters",
		"feature_videoZoom_desc": "Hold Ctrl and scroll on the video to zoom in, then drag to pan around",
		"feature_videoZoom_name": "Video Zoom & Pan",
		"feature_videosPerRow_desc": "Set how many video thumbnails per row (0 = dynamic based on window width)",
		"feature_videosPerRow_name": "Videos Per Row",
		"feature_videosPerRow_search": "columns, grid size, smaller thumbnails, bigger thumbnails, thumbnail size, too few videos",
		"feature_viewsOnSeparateLine_desc": "On Home and Subscriptions, put the views and the upload age back on their own line under the channel name, so a long channel name no longer cuts them off.",
		"feature_viewsOnSeparateLine_name": "Views on Their Own Line",
		"feature_vlcMpvHandoff_desc": "Adds buttons next to the download button that open the video in VLC or MPV. Turn on GitHub-Full Profile in the toolbar popup first, and set your computer up to open ytvlc:// and ytmpv:// links.",
		"feature_vlcMpvHandoff_name": "VLC / MPV Stream Handoff",
		"feature_volumeBoostLevel_desc": "How much louder Volume Boost makes the sound. 1 is no change and 10 is the most.",
		"feature_volumeBoostLevel_name": "Volume Boost Level",
		"feature_volumeBoost_desc": "Makes quiet videos louder than YouTube's 100%, up to 10 times. Set how much with Volume Boost Level.",
		"feature_volumeBoost_name": "Volume Boost",
		"feature_volumeBoost_search": "louder, too quiet, amplify, over 100%, sound",
		"feature_volumeWheelMode_desc": "Scroll the mouse wheel over the player to change the volume in steps of 5%.",
		"feature_volumeWheelMode_name": "Volume Wheel",
		"feature_watchHistoryAnalytics_desc": "Adds a button that shows your YouTube watch time for the last 30 days as a chart. Turn on Watch Time Tracker first.",
		"feature_watchHistoryAnalytics_name": "Watch History Analytics",
		"feature_watchLaterCleanup_desc": "Adds a \"Remove Watched\" button to the Watch Later playlist header for batch cleanup",
		"feature_watchLaterCleanup_name": "Watch Later Cleanup Button",
		"feature_watchLaterQuickAdd_desc": "Adds a clock icon on every thumbnail for one-click Watch Later saving",
		"feature_watchLaterQuickAdd_name": "Watch Later Quick Button",
		"feature_watchLaterWorkbench_desc": "Filters and sorts your Watch Later list by age, length, channel, title or whether you've watched it. You can export the matches, or remove them and put them back if you change your mind.",
		"feature_watchLaterWorkbench_name": "Watch Later Workbench",
		"feature_watchLayoutFlagOverrides_desc": "Astra already turns off the flags behind the side-panel page. Add a flag name per line to turn off more of them, or put a minus sign in front of one of Astra's to leave it on.",
		"feature_watchLayoutFlagOverrides_name": "Extra Layout Flags",
		"feature_watchPageRestyle_desc": "Gives the title, description and details under a video a cleaner layout. YouTube's own buttons stay.",
		"feature_watchPageRestyle_name": "Watch Page Restyle",
		"feature_watchPageTabs_desc": "Horizontal tab bar above the comments/description area to quickly switch views on the watch page",
		"feature_watchPageTabs_name": "Watch Page Tabs",
		"watchPageTabsLabel": "Watch page views",
		"watchPageTabDescription": "Description",
		"watchPageTabComments": "Comments",
		"watchPageTabChapters": "Chapters",
		"watchPageTabTranscript": "Transcript",
		"watchPageTabRelated": "Related",
		"watchPageTabPlaylist": "Playlist",
		"watchPageTabChat": "Chat",
		"feature_watchPageTabsPlacement_name": "Tab Bar Position",
		"feature_watchPageTabsPlacement_desc": "Keep the tabs under the video, or put them at the top of the right column with Related, Playlist and Chat tabs added. The comments move into the right column there. Theater Split, Hide Related Videos, Focused Mode and narrow windows keep the bar under the video.",
		"watchPageTabsPlacementBelow": "Under the video",
		"watchPageTabsPlacementSidebar": "Right column",
		"feature_watchProgress_desc": "Show colored progress bars on video thumbnails based on your watch history (saved locally)",
		"feature_watchProgress_name": "Watch Progress Indicators",
		"feature_watchTimeTracker_desc": "Add up how long you watch videos. Today, the last 7 days and all time show right here, and you can reset them.",
		"feature_watchTimeTracker_name": "Watch Time Tracker",
		"feature_watchTimeTracker_search": "screen time, hours watched, how long I watch",
		"feature_wheelSeekStepSec_desc": "How many seconds one notch of the wheel moves the video.",
		"feature_wheelSeekStepSec_name": "Wheel Seek Step",
		"feature_wheelSeekStepSec_search": "seconds per notch, scroll seek amount",
		"feature_wheelSeek_desc": "Scroll the mouse wheel over the progress bar to move through the video. Anywhere else on the player, Volume Wheel still works if it's on.",
		"feature_wheelSeek_name": "Wheel Seek",
		"feature_widenSearchBar_desc": "Expand the search bar to use more available space",
		"feature_widenSearchBar_name": "Widen Search Bar",
		"feature_wpHide_askAISection_desc": "Hide AI section in description",
		"feature_wpHide_askAISection_name": "Ask AI Section",
		"feature_wpHide_askButton_desc": "Hide Ask AI button",
		"feature_wpHide_askButton_name": "Ask Button",
		"feature_wpHide_channelInfoCards_desc": "Hide channel info cards in description",
		"feature_wpHide_channelInfoCards_name": "Channel Info Cards",
		"feature_wpHide_joinButton_desc": "Hide join/membership button",
		"feature_wpHide_joinButton_name": "Join Button",
		"feature_wpHide_moreActions_desc": "Hide more actions menu button",
		"feature_wpHide_moreActions_name": "More Actions (…)",
		"feature_wpHide_podcastSection_desc": "Hide podcast/course section in description",
		"feature_wpHide_podcastSection_name": "Podcast/Course Section",
		"feature_wpHide_saveButton_desc": "Hide save to playlist button",
		"feature_wpHide_saveButton_name": "Save Button",
		"feature_wpHide_transcriptSection_desc": "Hide transcript section in description",
		"feature_wpHide_transcriptSection_name": "Transcript Section",
		"feature_zenMode_desc": "Dims the page around the video player for a focused viewing experience",
		"feature_zenMode_name": "Zen Mode",
		"filmotHostNeeded": "Key saved, but Filmot lookups can't run until you allow Astra Deck to reach Filmot.",
		"filmotLookupLink": "Look this video up on Filmot",
		"filmotRestoredTooltip": "Title restored from Filmot. Click to open its page for this video.",
		"filterListExportFail": "Filter-list export failed",
		"filterListExported": "Video Hider rules exported.",
		"filterListFailureBadFormat": "the response was not a supported Astra Deck filter list",
		"filterListFailureExpired": "the last verification is older than 7 days",
		"filterListFailureHttpTpl": "the server returned HTTP {status}",
		"filterListFailureIntegrity": "SHA-256 verification was unavailable",
		"filterListFailureStorage": "the verified list could not be saved",
		"filterListFailureTooLarge": "the response exceeded the 1 MiB limit",
		"filterListFailureUnreachable": "the source could not be reached",
		"filterListHashUnavailable": "not recorded",
		"filterListImportFail": "Filter-list import failed",
		"filterListImportNotJson": "That file is not valid JSON.",
		"filterListImportRollback": "Filter-list import failed; previous data was restored.",
		"filterListImported": "Video Hider rules imported. Undo Import is available.",
		"filterListNotModified": "Filter list checked; cached content is unchanged.",
		"filterListRefreshDaily": "Daily",
		"filterListRefreshFail": "Filter-list refresh failed",
		"filterListRefreshManual": "Manual only",
		"filterListRefreshModeLabel": "Automatic refresh",
		"filterListRefreshWeekly": "Weekly",
		"filterListRefreshed": "Video Hider filter list refreshed.",
		"filterListStatusActiveTpl": "Following {host}. Checked {age}; format v{version}; SHA-256 {hash}.",
		"filterListStatusErrorTpl": "No rules from {host} are active. Last refresh failed because {reason}.",
		"filterListStatusExported": "Local filter rules exported.",
		"filterListStatusFail": "Something went wrong. Your saved rules were not changed.",
		"filterListStatusFollowingTpl": "Following the filter list at {host}.",
		"filterListStatusImported": "Filter rules imported. Undo Import is available.",
		"filterListStatusInvalidUrl": "Enter a full HTTPS address, with no username, password, or # fragment.",
		"filterListStatusLastFailedTpl": "The last refresh of {host} did not succeed. Cached rules are still in use.",
		"filterListStatusNoTab": "Open a YouTube tab to refresh the remote list.",
		"filterListStatusPendingTpl": "Not fetched yet. Choose Refresh list now to follow {host}.",
		"filterListStatusPermissionNeeded": "Astra Deck needs your permission to read from that site. Choose Allow when your browser asks.",
		"filterListStatusPreferenceFail": "Could not save filter-list preferences.",
		"filterListStatusPrivateHost": "That address is on a private or local network. Filter lists must be served from a public HTTPS site.",
		"filterListStatusReady": "No filter list is being followed.",
		"filterListStatusRefreshFail": "Could not refresh the list. Check the address, then try again.",
		"filterListStatusRefreshReasonTpl": "Could not refresh the list because {reason}.",
		"filterListStatusRefreshed": "Remote filter list refreshed.",
		"filterListStatusStaleActiveTpl": "Cached {host} rules remain active; checked {age}; {reason}. Format v{version}; SHA-256 {hash}.",
		"filterListStatusStalePausedTpl": "Cached {host} rules are paused; checked {age}; {reason}. Format v{version}; SHA-256 {hash}.",
		"filterListStatusStateReadFail": "Could not read the filter-list state. Reload the extension, then open the popup again.",
		"filterListStopFailed": "Could not stop following the filter list.",
		"filterListStoppedTpl": "Stopped following {host}. No filter-list-only site access remains.",
		"filterListTimeUnknown": "at an unknown time",
		"filterListToolsDesc": "Back up your Video Hider rules, restore them from a file, or follow a filter list published on a site you trust.",
		"filterListToolsEyebrow": "Video Hider",
		"filterListToolsTitle": "Filter lists",
		"filterListUrlLabel": "Filter list URL (optional)",
		"filterListUrlPlaceholder": "https://example.com/astra-deck-rules.json",
		"filterListUseStaleLabel": "Use the last verified rules if refresh fails or they become older than 7 days",
		"filterTogglesHelpTitle": "Free text matches names, descriptions, keys, and translated labels. Mini-DSL: risk:safe|api|local-companion|experimental|store-risk, category:<name>, scope:global|feed|watch|player|comments|live-chat|subscriptions|downloads|popup, profile:store-safe|github-full|both. Combine with spaces (AND) and commas (OR within field).",
		"filterTogglesLabel": "Filter quick toggles",
		"filterTogglesPlaceholder": "Filter controls…",
		"fineSpeedBadgeTitle": "Scroll to adjust speed (0.1x-16x)",
		"floatingChatControlsAria": "Floating chat controls",
		"floatingChatDragAria": "Move floating chat",
		"floatingChatDragKeysAria": "Use the arrow keys to move the panel, or hold Shift to move it further.",
		"floatingChatDragTitle": "Drag to move",
		"floatingChatOpacityAria": "Chat opacity",
		"forceDvrDegraded": "DVR could not be enabled because the live player response changed.",
		"foreignImportCarryTplOne": "{count} setting carries over ({names})",
		"foreignImportCarryTplOther": "{count} settings carry over ({names})",
		"foreignImportMoreTpl": "+{count} more",
		"foreignImportNoMatchTplOne": "{count} has no match here: {names}",
		"foreignImportNoMatchTplOther": "{count} have no match here: {names}",
		"foreignImportNoneCarry": "none of it changes an Astra Deck setting",
		"foreignImportNothingTpl": "{summary}. Your settings already match, so nothing was changed.",
		"foreignImportSummaryShortTpl": "{tool}: {carried}",
		"foreignImportSummaryTpl": "{tool}: {carried}. {unmatched}",
		"groupQuickControls": "Quick Controls",
		"healthClearAria": "Clear diagnostic log",
		"healthClearBtn": "Clear",
		"healthCopyAria": "Copy diagnostic details",
		"healthCopyBtn": "Copy",
		"healthEventPlural": "events",
		"healthEventSingular": "event",
		"healthFallbackPrefix": "TrustedTypes fallback active",
		"healthSaveAria": "Save diagnostic log as JSON",
		"healthSaveBtn": "Save",
		"healthTitle": "Diagnostics",
		"heatmapJumpAfterAdToast": "Jumping to the most replayed moment once the ad ends",
		"heatmapJumpAria": "Jump to the most replayed moment",
		"heatmapJumpedToast": "Jumped to the most replayed moment",
		"hiddenCardNoteTpl": "Hidden by {feature}: {rule}",
		"hiddenControlRestoreTpl": "Restore: {label}",
		"hiddenRuleCollaboration": "multi-creator upload",
		"hiddenRuleScheduled": "scheduled livestream or premiere",
		"hiddenRuleShorts": "Shorts video",
		"hideAllButtonLabel": "Hide All",
		"hideAllButtonTitle": "Hide all visible videos on this page",
		"homeFeedHiddenNote": "Your Home feed is hidden.",
		"homeFeedShowOnce": "Show feed this time",
		"importBtn": "Import",
		"importFilterListBtn": "Import rules",
		"importPreviewDroppedTplOne": "{count} item dropped",
		"importPreviewDroppedTplOther": "{count} items dropped",
		"importPreviewExcludedTplOne": "{count} cache, runtime, diagnostic, or credential domain intentionally excluded",
		"importPreviewExcludedTplOther": "{count} cache, runtime, diagnostic, or credential domains intentionally excluded",
		"importPreviewMergeTplOne": "{count} setting merges",
		"importPreviewMergeTplOther": "{count} settings merge",
		"importPreviewReplaceTplOne": "{count} item replaces",
		"importPreviewReplaceTplOther": "{count} items replace",
		"importPreviewTpl": "{replace}, {merge}, {dropped}; {excluded}",
		"importSummaryAiSummariesTplOne": "{count} AI summary",
		"importSummaryAiSummariesTplOther": "{count} AI summaries",
		"importSummaryAllowedChannelsTplOne": "{count} allowed channel",
		"importSummaryAllowedChannelsTplOther": "{count} allowed channels",
		"importSummaryAllowedVideosTplOne": "{count} allowed video",
		"importSummaryAllowedVideosTplOther": "{count} allowed videos",
		"importSummaryBlockedChannelsTplOne": "{count} blocked channel",
		"importSummaryBlockedChannelsTplOther": "{count} blocked channels",
		"importSummaryBookmarksTplOne": "{count} video with bookmarks",
		"importSummaryBookmarksTplOther": "{count} videos with bookmarks",
		"importSummaryDuplicatesTplOne": "{count} duplicate",
		"importSummaryDuplicatesTplOther": "{count} duplicates",
		"importSummaryExtrasTpl": "{extras}.",
		"importSummaryFilterRulesTplOne": "{count} title or channel rule",
		"importSummaryFilterRulesTplOther": "{count} title or channel rules",
		"importSummaryHiddenVideosTplOne": "{count} hidden video",
		"importSummaryHiddenVideosTplOther": "{count} hidden videos",
		"importSummaryNoChanges": "no value changes",
		"importSummarySettingsTplOne": "{count} setting updated",
		"importSummarySettingsTplOther": "{count} settings updated",
		"importSummarySkippedTpl": "{count} skipped",
		"importSummaryTpl": "Imported {summary}.",
		"importSummaryWatchedVideosTplOne": "{count} marked-watched video",
		"importSummaryWatchedVideosTplOther": "{count} marked-watched videos",
		"introOutroChipBothTpl": "Skips first {intro} s, last {outro} s",
		"introOutroChipEmpty": "Skip intro/outro",
		"introOutroChipIntroTpl": "Skips first {intro} s",
		"introOutroChipOutroTpl": "Skips last {outro} s",
		"introOutroChipTitle": "Skip the start or end of every video on this channel",
		"introOutroEndLabel": "Seconds to skip at the end",
		"introOutroPanelTitle": "Skip on this channel",
		"introOutroStartLabel": "Seconds to skip at the start",
		"introOutroUseEnd": "Skip from here on",
		"introOutroUseStart": "Skip up to here",
		"languageAr": "العربية (Arabic)",
		"languageAuto": "Auto (browser default)",
		"languageAutoDetectedTpl": "{label} ({detected})",
		"languageCoverageTpl": "{language} ({percent}% translated)",
		"languageDe": "Deutsch (German)",
		"languageEn": "English",
		"languageEs": "Español (Spanish)",
		"languageFr": "Français (French)",
		"languageIt": "Italiano (Italian)",
		"languageJa": "日本語 (Japanese)",
		"languageKo": "한국어 (Korean)",
		"languagePtBr": "Português (Brazilian Portuguese)",
		"languageRu": "Русский (Russian)",
		"languageSelectLabel": "Display language",
		"languageTitle": "Display language",
		"languageZhCn": "简体中文 (Simplified Chinese)",
		"layoutProfileClassicTpl": "Classic {year}",
		"layoutProfileModern": "Modern (default)",
		"likeViewRatioAriaTpl": "Like rate {ratio}% based on {likes} likes and {views} views",
		"likeViewRatioLabel": "Like Rate",
		"likeViewRatioTitleTpl": "{likes} likes from {views} views",
		"liveLatencyReadout": "Live {latency}s · buffer {buffer}s",
		"loadMoreButton": "Load More",
		"loadingState": "Loading",
		"localAiModelDownloading": "Downloading on-device AI model",
		"frameDescribeAsk": "Ask",
		"frameDescribeAskHint": "One question per frame. Press Describe again for a new one.",
		"frameDescribeAskLabel": "Ask one question about this frame",
		"frameDescribeButton": "Describe",
		"frameDescribeButtonTitle": "Pause and describe this frame",
		"frameDescribeClose": "Close",
		"frameDescribeFailed": "The frame couldn’t be described this time. Try again.",
		"frameDescribeHeadingTpl": "Frame at {time}",
		"frameDescribeNoFrame": "The picture hasn’t loaded yet. Try again in a moment.",
		"frameDescribeProtected": "This video’s picture can’t be read, so it can’t be described.",
		"frameDescribeQuestionFailed": "That question couldn’t be answered this time.",
		"frameDescribeStop": "Stop",
		"frameDescribeThinking": "Thinking about your question…",
		"frameDescribeUnavailable": "This browser’s built-in AI can’t look at pictures.",
		"frameDescribeWorking": "Looking at the frame…",
		"localAiOtherLanguage": "The on-device AI model can’t write in your language yet, so this is in the video’s language or English.",
		"localSubtitleEmpty": "No subtitles found in that file",
		"localSubtitleLoadTitle": "Load a subtitle file (Astra Deck)",
		"localSubtitleLoadedTpl": "Loaded {count} subtitles from {file}",
		"localSubtitleNoPlayer": "No video to add subtitles to",
		"localSubtitleRemoveTitle": "Remove the loaded subtitles (Astra Deck)",
		"localSubtitleRemoved": "Subtitles removed",
		"localSummaryButton": "Local Summary",
		"localSummaryButtonHint": "Summarize this video from its captions",
		"localSummaryKeyLinesNote": "No AI model could write a summary here, so Astra picked the lines that stand out in the captions. They’re word for word, and the captions weren’t sent anywhere.",
		"localSummaryKeyLinesTooLongNote": "The on-device AI model couldn’t hold this video’s captions, so Astra picked the lines that stand out instead. They’re word for word, and the captions weren’t sent anywhere.",
		"localSummaryKeyLinesTitle": "Key lines",
		"localSummaryLoading": "Reading the captions…",
		"localSummaryPartProgressTpl": "Summarizing part {current} of {total}…",
		"localSummaryTooShort": "The captions are too short to pick key lines from.",
		"loopDisabledToast": "Loop disabled",
		"loopEnabledToast": "Loop enabled",
		"maintenanceMenu": "Maintenance",
		"miniPlayerDismiss": "Dismiss mini player bar",
		"miniPlayerNowPlaying": "Now Playing",
		"miniPlayerPause": "Pause video",
		"miniPlayerPlay": "Play video",
		"monetizationAds": "Ads on this page",
		"monetizationNone": "No paid overlays detected",
		"monetizationPaid": "Paid promotion declared",
		"monetizationSegmentsTplOne": "{count} SponsorBlock segment",
		"monetizationSegmentsTplOther": "{count} SponsorBlock segments",
		"monetizationSponsorCard": "Sponsor or shop card on this page",
		"notInterestedNotInMenu": "YouTube doesn’t offer Not interested on this card.",
		"notificationLimitTplOne": "{count} notification",
		"notificationLimitTplOther": "{count} notifications",
		"openDashboard": "Dashboard",
		"openFullSettings": "Open Workspace",
		"openThumbnailChecking": "Checking…",
		"openThumbnailFailed": "Could not open the thumbnail. Try again in a moment.",
		"openThumbnailLabel": "View",
		"openThumbnailRetry": "Retry",
		"openThumbnailTitle": "Open thumbnail at full size",
		"openYouTube": "Open YouTube",
		"optionalHostBannerDetailMany": "{count} enabled enrichment features need host access: {origins}.",
		"optionalHostBannerDetailOne": "1 enabled enrichment feature needs host access: {origins}.",
		"optionalHostBannerTitle": "External access needed",
		"optionalHostConsentAllow": "Allow",
		"optionalHostConsentDesc": "Astra Deck needs permission to send requests to these sites:",
		"optionalHostConsentTitle": "Allow optional site access?",
		"optionalHostGrantAria": "Grant optional host access",
		"optionalHostGrantBtn": "Grant access",
		"optionalHostGrantName": "optional host access",
		"optionalHostPermissionAria": "Permission needed.",
		"optionalHostPermissionBadge": "permission needed",
		"optionalHostPermissionGranted": "Optional host access granted.",
		"optionalHostPermissionMissingTooltip": "Host access for this optional feature is denied or was revoked. Enable the setting again to grant access.",
		"optionalHostPermissionRevoked": "Optional host access was revoked. Re-enable the affected setting to grant access again.",
		"optionalHostPrevious": "the previous host",
		"optionalHostUnknown": "optional host access",
		"otherCopyBothTpl": "{name} is also installed, and both are running.",
		"otherCopyFoundTpl": "Also installed: {names}. Astra's own version is standing by.",
		"otherCopyStandingByTpl": "{name} is also installed, so Astra's version is standing by.",
		"otherCopyUseAstra": "Use Astra's anyway",
		"otherCopyUseOtherTpl": "Leave it to {name}",
		"pageControlDismissTpl": "Dismiss {label}",
		"pageLabelLibrary": "Library",
		"pageLabelOther": "Other",
		"pageLabelSearch": "Search",
		"pageModalAllSettings": "All settings",
		"pageModalCloseAria": "Close quick controls",
		"pageModalEmptyCopy": "You'll find every feature in All settings.",
		"pageModalEmptyTitle": "No quick controls here",
		"pageModalLabelDenseGrid": "Dense grid",
		"pageModalLabelExpandWidth": "Expand width",
		"pageModalLabelFullWidth": "Full width",
		"pageModalLabelMaxResolution": "Max resolution",
		"pageModalLabelPlayAll": "Play all button",
		"pageModalLabelScheduled": "Scheduled streams",
		"pageModalLabelSortByLength": "Sort videos by length",
		"pageModalLabelVideosPerRow": "Videos per row",
		"pageModalLabelVideosTab": "Open on the Videos tab",
		"pageModalLabelWatched": "Watched videos",
		"pageModalPageChannel": "Channel",
		"pageModalPageWatch": "Watch page",
		"pageModalSaveFailed": "Couldn't save that change. It's back how it was.",
		"pageModalSectionHide": "Hide from feed",
		"pageModalSectionLayout": "Layout",
		"pageModalSectionTitles": "Titles and thumbnails",
		"pageModalTitle": "Quick controls",
		"panelCloseAria": "Close settings",
		"panelCloseTitle": "Close settings",
		"panelIntro": "Search, tune, and apply YouTube controls live without leaving the page.",
		"panelLiveApplyBadge": "Live apply",
		"panelNavGroupCommunity": "Community",
		"panelNavGroupInteraction": "Interaction",
		"panelNavGroupPersonalization": "Personalization",
		"panelNavGroupPlayer": "Player",
		"panelNavGroupSystem": "System",
		"panelPaneContextAriaTpl": "{category} current preferences",
		"panelReorderAria": "Reorder categories",
		"panelReorderDown": "Move the selected category down",
		"panelReorderMoved": "Category moved.",
		"panelReorderUp": "Move the selected category up",
		"panelSearchAria": "Search settings by name, page, category, or control type",
		"panelSearchBest": "Best matches",
		"panelSearchClearAria": "Clear settings search",
		"panelSearchClearTitle": "Clear search",
		"panelSearchHint": "Search by name, page, category, control type, or description.",
		"panelSearchPlaceholder": "Search settings, pages, controls…",
		"panelSearchStateBadge": "Search",
		"panelSearchStateClear": "Clear search",
		"panelSearchStateCopy": "Type a control, page, or category to narrow the menu instantly.",
		"panelSearchStateTitle": "Search across all settings",
		"panelSidebarAria": "Settings categories",
		"panelTitle": "Settings",
		"passedOverClear": "Forget counts",
		"passedOverCleared": "Counts cleared",
		"passedOverCounted": "Videos counted",
		"passedOverHidden": "Kept off Home",
		"photosensitiveFlashDetected": "Flashing content detected. Player dimmed.",
		"pipFailedReload": "PiP failed. Try reloading the page.",
		"pipNeedsFirefox": "PiP unavailable. Update Firefox to 151+ for Document PiP support.",
		"playbackSpeedNormal": "1x (Normal)",
		"playbackStatsAheadTpl": "{count}s ahead",
		"playbackStatsBandwidthTpl": "Bandwidth: {value}",
		"playbackStatsBufferedTpl": "Buffered: {value}",
		"playbackStatsDataChecking": "Checking with Astra Downloader…",
		"playbackStatsDataQualityTpl": "{quality}: {size}",
		"playbackStatsDataUnavailable": "Unavailable",
		"playbackStatsDataUsage": "Download size estimates",
		"playbackStatsDroppedTpl": "Dropped: {dropped}/{total} frames",
		"playbackStatsResolutionTpl": "Resolution: {value}",
		"playbackStatsSpeedTpl": "Playback: {value}",
		"playbackStatsToggleAria": "Toggle playback stats overlay",
		"playbackStatsToggleTitle": "Toggle Stats",
		"playerCcAria": "Toggle closed captions",
		"playerCcTitle": "Closed captions",
		"playerDockHomeLink": "Go to home",
		"playerDownloadAria": "Download video",
		"playerDownloadTitle": "Download Video",
		"playerGearAriaTpl": "Open {brand} settings",
		"playerGearTitleTpl": "{brand} Settings",
		"playerRepeatAria": "Toggle repeat",
		"playerRepeatOffToast": "Repeat off",
		"playerRepeatOnToast": "Repeat on",
		"playerRepeatTitle": "Repeat",
		"playerStateInherit": "Inherit (YouTube default)",
		"playerStatePause": "Force pause",
		"playerStatePlay": "Force play",
		"playlistAutoSkipOff": "Auto-skip: Off",
		"playlistAutoSkipOn": "Auto-skip: On",
		"playlistAutoSkipTitle": "Skip playlist entries with at least 90% watched progress",
		"playlistCopied": "Copied",
		"playlistCopyAllTitle": "Copy all playlist video URLs",
		"playlistCopyBlocked": "Clipboard access was blocked. Try again or use the browser copy shortcut.",
		"playlistCopyRetry": "Retry",
		"playlistCopyUrls": "Copy URLs",
		"playlistCopyVisibleTitle": "Copy the visible playlist video URLs",
		"playlistCopying": "Copying…",
		"playlistCurrentIsLast": "Resume Last",
		"playlistDuplicateCountTpl": "{count} duplicates",
		"playlistDurationLongest": "Duration ↓",
		"playlistDurationShortest": "Duration ↑",
		"playlistHiddenDuplicatesTpl": "{count} duplicates hidden",
		"playlistHideDuplicates": "Hide Duplicates",
		"playlistHideDuplicatesTitle": "Hide repeated videos in this playlist panel",
		"playlistNoResumeTitle": "No earlier video is remembered for this playlist",
		"playlistNoUrls": "No URLs",
		"playlistNoUrlsToast": "No playlist URLs are ready to copy yet.",
		"playlistQuickRemoveAria": "Remove from playlist",
		"playlistRestoreOrderTitle": "Restore the original playlist order",
		"playlistResumeLast": "Resume Last",
		"playlistResumeLastTitle": "Open the last video remembered for this playlist",
		"playlistSearchAria": "Search playlist items",
		"playlistSearchFilteredCountTpl": "{visible} of {total}",
		"playlistSearchItemCountTplOne": "{count} item",
		"playlistSearchItemCountTplOther": "{count} items",
		"playlistSearchPlaceholder": "Search playlist…",
		"playlistShowDuplicates": "Show Duplicates",
		"playlistShowDuplicatesTitle": "Show repeated videos in this playlist panel",
		"playlistShuffle": "Shuffle",
		"playlistShuffleNeedTwo": "Need at least 2 playlist items to shuffle.",
		"playlistShuffleTitle": "Play a random visible video from this playlist panel",
		"playlistSortDuration": "Sort Duration",
		"playlistSortDurationTitle": "Sort playlist items by duration; activate again to reverse",
		"playlistStatusLoading": "Playlist",
		"playlistToolsTitle": "Playlist Tools",
		"playlistVideoCountTpl": "{count} videos",
		"popOutPlayerTitle": "Pop-out Player (Astra Deck)",
		"popupTitle": "Astra Deck",
		"preciseViewCountTpl": "{count} views",
		"presetAstraLookOff": "Astra Look off. Previous values restored.",
		"presetAstraLookOn": "Astra Look applied. Toggle off to restore.",
		"presetChangesTpl": "What it changes ({count})",
		"presetClassicLookOff": "Classic YouTube look off. Previous values restored.",
		"presetClassicLookOn": "Classic YouTube look applied. Toggle off to restore.",
		"presetFocusOff": "Focus preset off. Previous values restored.",
		"presetFocusOn": "Focus preset applied. Toggle off to restore.",
		"presetLowPowerOff": "Low Power off. Previous feature flags restored.",
		"presetLowPowerOn": "Low Power on. Toggle off to restore your previous feature flags.",
		"presetPowerUserOff": "Power User preset off. Previous values restored.",
		"presetPowerUserOn": "Power User preset applied. Toggle off to restore.",
		"presetPrivacyOff": "Privacy preset off. Previous values restored.",
		"presetPrivacyOn": "Privacy preset applied. Toggle off to restore.",
		"presetResearcherOff": "Researcher preset off. Previous values restored.",
		"presetResearcherOn": "Researcher preset applied. Toggle off to restore.",
		"presetSetsTpl": "Sets: {names}",
		"presetTurnsOffTpl": "Turns off: {names}",
		"presetTurnsOnTpl": "Turns on: {names}",
		"privateImportHeldNotice": "This is a private window, so imported history, Watch Feed and bookmarks last only until you close it.",
		"privateMemoryNotice": "Private window: watch progress, history, Watch Feed changes and bookmarks you make here are kept only until you close it. Copy, Export and Download still work.",
		"privateMemoryUnknownNotice": "Astra can't tell whether this is a private window, so watch progress, history, Watch Feed changes and bookmarks are kept only until you close this tab.",
		"problemCheck": "Check for a fix",
		"problemCheckCurrent": "No fix yet. A report helps get one made.",
		"problemCheckFailed": "Couldn't check for a fix.",
		"problemCheckNeedsTab": "Open a YouTube tab first, then check from there.",
		"problemCheckUpdated": "Astra has newer rules now. Reload YouTube to use them, and report this if it's still broken.",
		"problemChecking": "Checking…",
		"problemFieldBrowser": "Browser",
		"problemFieldFeature": "Feature",
		"problemFieldNoticed": "What Astra noticed",
		"problemFieldPage": "YouTube page",
		"problemFieldVersion": "Astra Deck version",
		"problemReport": "Report this",
		"problemReportIntro": "GitHub's form opens with this filled in, in English. Astra sends nothing itself, and you can change any of it before you post. You'll need a GitHub account.",
		"problemReportOpen": "Open the form on GitHub",
		"profileImportFailed": "Profile import failed",
		"profileSwitchGroup": "Settings profile",
		"profileSwitchToTpl": "Switch to {name}",
		"protocolHandoffToastTpl": "{player} handoff fired. If nothing opened, register the handler on your OS first.",
		"qtGroup_Feed_Cleanup": "Feed Cleanup",
		"qtGroup_Focus": "Focus",
		"qtGroup_Playback": "Playback",
		"qtGroup_Privacy": "Privacy",
		"qtGroup_Utilities": "Utilities",
		"qtGroup_Watch_Flow": "Watch Flow",
		"qt_autoTheaterMode_desc": "Open videos in theater view",
		"qt_autoTheaterMode_name": "Auto Theater Mode",
		"qt_blueLightFilter_desc": "Warm the player for late viewing",
		"qt_blueLightFilter_name": "Blue-Light Filter",
		"qt_cleanShareUrls_desc": "Remove tracking from share links",
		"qt_cleanShareUrls_name": "Clean URLs",
		"qt_commentSearch_desc": "Filter watch-page comments inline",
		"qt_commentSearch_name": "Comment Search",
		"qt_deArrow_desc": "Replace clickbait titles and thumbnails",
		"qt_deArrow_name": "DeArrow",
		"qt_debugMode_desc": "Record detailed local diagnostics",
		"qt_debugMode_name": "Diagnostic Logging",
		"qt_digitalWellbeing_desc": "Track breaks and daily viewing",
		"qt_digitalWellbeing_name": "Digital Wellbeing",
		"qt_disableAutoplayNext_desc": "Stop the next video from starting",
		"qt_disableAutoplayNext_name": "Disable Autoplay",
		"qt_disableInfiniteScroll_desc": "Stop endless feed loading",
		"qt_disableInfiniteScroll_name": "Cap Infinite Scroll",
		"qt_githubFullProfile_desc": "Turns on the extras left out of store versions, such as Cobalt downloads, VLC and MPV buttons and AI keys",
		"qt_githubFullProfile_name": "GitHub-Full Profile",
		"qt_hideRelatedVideos_desc": "Clear the watch-page side rail",
		"qt_hideRelatedVideos_name": "Hide Related",
		"qt_miniPlayerBar_desc": "Keep controls visible while scrolling",
		"qt_miniPlayerBar_name": "Mini Player Bar",
		"qt_persistentSpeed_desc": "Keep playback speed consistent",
		"qt_persistentSpeed_name": "Persistent Speed",
		"qt_privacyDataFlowPanel_desc": "Lists every website Astra Deck can contact",
		"qt_privacyDataFlowPanel_name": "Data-Flow Panel",
		"qt_removeAllShorts_desc": "Remove Shorts shelves and links",
		"qt_removeAllShorts_name": "Hide Shorts",
		"qt_safeStoreProfile_desc": "Sticks to what the store versions offer, and leaves the extras' settings out of exports",
		"qt_safeStoreProfile_name": "Store-Safe Profile",
		"qt_sponsorBlock_desc": "Skip crowd-marked sponsor segments",
		"qt_sponsorBlock_name": "SponsorBlock",
		"qt_syncSettings_desc": "Opt in to sync safe preferences and Video Hider blocklists",
		"qt_syncSettings_name": "Browser Sync",
		"qt_transcriptViewer_desc": "Read, jump, and export captions",
		"qt_transcriptViewer_name": "Transcript Sidebar",
		"qualityProfileKeep": "Don't change it",
		"queueClear": "Clear",
		"queueCleared": "Watch Feed cleared",
		"queueClose": "Close",
		"queueExport": "Export",
		"queueImport": "Import",
		"queuePanelAria": "Astra Watch Feed",
		"queuePanelTitle": "Watch Feed",
		"queuePlayNext": "Start watching",
		"quickGroupCountTpl": "{enabled}/{total}",
		"quickLinksAdd": "Add",
		"quickLinksAddAria": "Add launcher link",
		"quickLinksAddedTpl": "Added \"{name}\"",
		"quickLinksEdit": "Edit",
		"quickLinksEditAria": "Edit launcher links",
		"quickLinksEditTitle": "Edit links",
		"quickLinksEditorPlaceholder": "History | /feed/history\nWatch Later | /playlist?list=WL",
		"quickLinksEmptyCopy": "Add a few destinations to turn this launcher into a faster home base.",
		"quickLinksEmptyTitle": "No quick links yet",
		"quickLinksInvalidUrlNote": "Use a path that starts with / or a full https:// URL.",
		"quickLinksLabelAria": "Launcher link label",
		"quickLinksLabelPlaceholder": "Label…",
		"quickLinksLimitNoteTpl": "Limit reached ({count}/{max}). Remove an entry above to add a new one.",
		"quickLinksLimitToastTpl": "Quick Links limit reached ({max}). Remove one to add a new entry.",
		"quickLinksMenuAria": "Quick links menu",
		"quickLinksMenuClose": "Close quick links menu",
		"quickLinksMenuOpen": "Open quick links menu",
		"quickLinksRemove": "Remove",
		"quickLinksRemovedTpl": "Removed \"{name}\"",
		"quickLinksSettings": "Settings",
		"quickLinksSettingsAriaTpl": "Open {brand} settings",
		"quickLinksSettingsTitle": "Open settings",
		"quickLinksTextFormat": "Write each line as Label | address, with a path like /feed/history or a full YouTube link.",
		"quickLinksUrlAria": "Launcher link destination",
		"quickLinksUrlPlaceholder": "/path or URL…",
		"quickLinksUsageNoteTpl": "Use a site path like /feed/history or a full https:// URL. ({count}/{max} used)",
		"quickToggleAriaTpl": "{name}. {description}. {state}.{permission}",
		"quickTogglesAria": "Quick toggles",
		"quickTogglesEyebrow": "Quick toggles",
		"rangeChangeTpl": "{percent}% change",
		"rangeDimTpl": "{percent}% dim",
		"rangeMinutesTpl": "{count} min",
		"rangeHoursTpl": "{count} hr",
		"endsAtTpl": "ends {time}",
		"reactionSenderChooseOne": "Choose at least one available reaction.",
		"reactionSenderCollapseAria": "Collapse panel",
		"reactionSenderEmpty": "No reactions found. Open the reaction button, then refresh.",
		"reactionSenderExpandAria": "Expand panel",
		"reactionSenderHideAria": "Hide reaction spammer panel",
		"reactionSenderIntervalAria": "Reaction interval in milliseconds",
		"reactionSenderIntervalLabel": "Interval",
		"reactionSenderLauncherBtn": "React",
		"reactionSenderOpenAria": "Open reaction sender",
		"reactionSenderPickerHint": "Open YouTube’s reaction picker, then refresh this list.",
		"reactionSenderRateWarning": "Rapid reactions may be rate-limited by YouTube. The minimum interval is 500 ms.",
		"reactionSenderRefresh": "Refresh reactions",
		"reactionSenderRiskToast": "Reaction Spammer: YouTube may rate-limit or flag rapid reactions. Use at your own risk.",
		"reactionSenderRunningTplOne": "Running with {count} reaction.",
		"reactionSenderRunningTplOther": "Running with {count} reactions.",
		"reactionSenderRunningWaiting": "Running, waiting for selected reactions.",
		"reactionSenderSelectOne": "Select at least one reaction.",
		"reactionSenderSelectedTplOne": "{count} reaction selected.",
		"reactionSenderSelectedTplOther": "{count} reactions selected.",
		"reactionSenderSentTpl": "Sent {emoji}",
		"reactionSenderStart": "Start",
		"reactionSenderStartSpamming": "Start spamming",
		"reactionSenderStop": "Stop",
		"reactionSenderStopped": "Stopped",
		"reactionSenderTest": "Test",
		"reactionSenderTestHint": "Use Test to send one reaction before starting.",
		"reactionSenderTestTitleTpl": "Send {emoji} once",
		"reactionSenderTitle": "Reaction sender",
		"redditSearchLink": "Search Reddit for this video",
		"reenableMediadlAria": "Re-enable Astra Downloader install prompts",
		"reenableMediadlBtn": "Enable Downloader Prompts",
		"refreshFilterListBtn": "Refresh list now",
		"relativeAgeToday": "Today",
		"relativeAgeTomorrow": "Tomorrow",
		"relativeAgeYesterday": "Yesterday",
		"releaseNoticeDetail": "This copy was installed from a ZIP, so it won't update itself.",
		"releaseNoticeDismissAria": "Dismiss the update notice",
		"releaseNoticeOpen": "Get it",
		"releaseNoticeTitleTpl": "Astra Deck {version} is out",
		"replayChatDensityAria": "Chat activity across this video. Click the chart to seek.",
		"replayChatDensityTitle": "Chat activity. Click to seek.",
		"resBadgeDesc4k": "4K video quality",
		"resBadgeDesc8k": "8K video quality",
		"resBadgeDescHd": "HD video quality",
		"resBadgeDescQhd": "Quad HD video quality",
		"resBadgeDescSd": "Standard definition video quality",
		"resetBtn": "Reset",
		"resultsAllAvailableTpl": "{count} quick controls are available in this popup",
		"resultsCountTpl": "{count} {controls}",
		"resultsMatchTpl": "{visible} of {total} {controls} match this filter",
		"resultsMatching": "matching",
		"resultsVisibleTpl": "{count} matching",
		"reversePlaylistButton": "Reverse",
		"reversePlaylistTitle": "Play oldest first",
		"rssFeedLinkTitle": "RSS Feed",
		"sbProfileActionAllow": "allow",
		"sbProfileActionSkip": "skip",
		"sbProfileCategoryFiller": "Filler",
		"sbProfileCategoryHighlight": "Highlights",
		"sbProfileCategoryInteraction": "Interaction reminders",
		"sbProfileCategoryIntro": "Intros",
		"sbProfileCategoryMusicOfftopic": "Non-Music",
		"sbProfileCategoryOutro": "Outros",
		"sbProfileCategoryPreview": "Previews",
		"sbProfileCategorySelfpromo": "Self-Promo",
		"sbProfileCategorySponsor": "Sponsors",
		"sbProfileChipTitle": "Click to configure SponsorBlock skip categories for this channel",
		"sbProfileReset": "Reset to global defaults",
		"sbProfileSourceChannel": "channel",
		"sbProfileSourceGlobal": "global",
		"sbProfileTitle": "SponsorBlock Categories",
		"sbSegmentKeptAnnounceTpl": "Playing this {category} segment. It won't be skipped until you leave this video.",
		"sbSkipCategory_filler": "filler tangent",
		"sbSkipCategory_interaction": "interaction reminder",
		"sbSkipCategory_intro": "intro",
		"sbSkipCategory_music_offtopic": "non-music section",
		"sbSkipCategory_outro": "outro",
		"sbSkipCategory_preview": "preview or recap",
		"sbSkipCategory_selfpromo": "self promotion",
		"sbSkipCategory_sponsor": "sponsor",
		"sbSkippedAnnounceTpl": "Skipped {category} segment.",
		"schemaBadgeGithubFullTitle": "This setting only applies when GitHub-Full Profile is enabled.",
		"schemaBadgeLocalOnly": "local only",
		"schemaBadgeLocalOnlyTitle": "This value is stored in extension storage on this device. It is never synced to a Google account, never sent to Astra Deck servers, and is redacted from the bug-report bundle (Diagnostics → Save).",
		"schemaBadgeNoEditorTpl": "{type} (no inline editor)",
		"schemaBadgeUnavailable": "unavailable",
		"schemaBadgeUnavailableTitleTpl": "This setting requires a capability not available in this browser: {capabilities}. Toggling the setting has no effect until the capability becomes available.",
		"schemaJsonExpectedArray": "Expected an array",
		"schemaJsonExpectedObject": "Expected an object",
		"schemaJsonInvalid": "Invalid JSON. Check the syntax, then apply.",
		"schemaJsonInvalidAtTpl": "Invalid JSON at position {position}. Fix it, then apply.",
		"schemaOverviewAllView": "Show all settings",
		"schemaOverviewChangedCountTpl": "{count} changed",
		"schemaOverviewChangedView": "Changed from defaults",
		"schemaOverviewCopyDiff": "Copy changed settings",
		"schemaOverviewCopyDiffDone": "Changed settings copied to clipboard.",
		"schemaOverviewCopyDiffEmpty": "No settings differ from their defaults.",
		"schemaOverviewCopyDiffFail": "Could not copy changed settings.",
		"schemaOverviewCountTpl": "{enabled} of {total} switches on, across {categories} categories",
		"schemaOverviewDiffCurrent": "Current",
		"schemaOverviewDiffDefault": "Default",
		"schemaOverviewDiffEmpty": "All settings use their defaults.",
		"schemaOverviewEyebrow": "Settings overview",
		"schemaOverviewNoMatchesTpl": "No setting matches \"{term}\". Try a feature name, a category, a page like watch or feed, or a control type like boolean.",
		"schemaOverviewToolsAria": "Settings diff tools",
		"schemaOverviewValueEmpty": "Empty",
		"schemaResetAriaTpl": "Reset {key} to default value",
		"schemaResetTitleTpl": "Reset {key} to default ({value})",
		"schemaSurfaceBackup": "backup file",
		"schemaSurfaceBackupTitle": "No editor for this one yet. Export a backup, change the value in the file, then import it.",
		"schemaSurfaceHere": "here",
		"schemaSurfaceHereTitle": "This setting can be changed in the popup.",
		"schemaSurfacePanel": "in-page panel",
		"schemaSurfacePanelTitle": "This setting is edited in the Astra Deck panel on YouTube. Opens it.",
		"screenshotCapture": "Capture screenshot",
		"screenshotCaptureFailed": "Screenshot capture failed",
		"screenshotFailedRetry": "Screenshot failed. Retry",
		"screenshotFormatLosslessTpl": "{format} (lossless)",
		"screenshotFormatQualityTpl": "{format} (90% quality)",
		"screenshotLabel": "Shot",
		"screenshotSaved": "Screenshot saved",
		"screenshotSaving": "Saving screenshot…",
		"searchSortRating": "Rating",
		"searchSortUploadDate": "Upload Date",
		"searchSortViewCount": "View Count",
		"searchWatchClose": "Close search results",
		"searchWatchEmpty": "No supported results found.",
		"searchWatchError": "Search results could not be loaded.",
		"searchWatchInputLabel": "Search YouTube",
		"searchWatchLoading": "Searching YouTube…",
		"searchWatchOpenError": "The result could not be opened.",
		"searchWatchOpenHintNew": "Results open in a new tab.",
		"searchWatchOpenHintSame": "Results replace the current video.",
		"searchWatchPlaceholder": "Search while watching…",
		"searchWatchResultsStatus": "{count} results for \"{query}\"",
		"searchWatchRetry": "Try again",
		"searchWatchSubmit": "Search",
		"searchWatchTitle": "Search without stopping playback",
		"selectorAutoRefreshCheckedTpl": "auto-checked {age}",
		"selectorAutoRefreshNeverChecked": "auto-refresh on, no check yet",
		"selectorAutoRefreshUpdatedTpl": "last update {age}",
		"selectorCanaryBuildUnknown": "current build",
		"selectorCanaryDiagnosticsAction": "Open diagnostics",
		"selectorCanaryNoticeTpl": "YouTube {version} changed page elements used by {features}.",
		"selectorHealthAssetTpl": "Rules: {status} · {version} · {source}",
		"selectorHealthCaptureNeeded": "capture needed",
		"selectorHealthCopyAria": "Copy selector-health report to clipboard",
		"selectorHealthCopyBtn": "Copy report",
		"selectorHealthCopyDone": "Copied. Paste it into a GitHub issue.",
		"selectorHealthCopyNeedYt": "Open a YouTube tab to build the report.",
		"selectorHealthCopyNoSnap": "No snapshot available. The page may still be loading.",
		"selectorHealthCopyPending": "Building report…",
		"selectorHealthCopySaveFallback": "Couldn’t copy to the clipboard. Try again, or use the Diagnostics Save button to download the report instead.",
		"selectorHealthCtxCountTpl": "{ctx}: {count}",
		"selectorHealthDriftsTplOne": "{count} drift",
		"selectorHealthDriftsTplOther": "{count} drifts",
		"selectorHealthEmpty": "No surfaces sampled yet.",
		"selectorHealthErrorsTplOne": "{count} error",
		"selectorHealthErrorsTplOther": "{count} errors",
		"selectorHealthExportAria": "Export selector health JSON",
		"selectorHealthHitsTplOne": "{count} hit",
		"selectorHealthHitsTplOther": "{count} hits",
		"selectorHealthMetricErrors": "errors",
		"selectorHealthMetricHits": "hits",
		"selectorHealthMetricMisses": "misses",
		"selectorHealthMetricSurfaces": "surfaces",
		"selectorHealthMetricTested": "tested",
		"selectorHealthMissesTplOne": "{count} miss",
		"selectorHealthMissesTplOther": "{count} misses",
		"selectorHealthNoDrift": "No selector drift has been recorded this session.",
		"selectorHealthRefreshAria": "Refresh selector rules",
		"selectorHealthRefreshBtn": "Refresh rules",
		"selectorHealthRefreshFailed": "Selector rules were not refreshed.",
		"selectorHealthRefreshPending": "Refreshing selector rules…",
		"selectorHealthTitle": "Selector health",
		"selectorHealthTotalTpl": "{count} surfaces tracked",
		"selectorHealthWaiting": "Selector health will populate as surfaces are resolved during normal browsing.",
		"selectorHealthYouTubeBuildTpl": "YouTube {version}",
		"serviceOutageDismiss": "Dismiss",
		"serviceOutageTpl": "{service} is not answering. That is the service, not Astra Deck.",
		"settingValueUnrecognized": "Unrecognized: {value}",
		"settingsActiveSectionFallback": "Video Player",
		"settingsAutoDisabledConflictTpl": "Auto-disabled {features}. {reason}",
		"settingsCardReset": "Reset",
		"settingsCardResetTitleTpl": "Reset “{name}” to its default",
		"settingsCategoryAriaTpl": "{category}. {summary}",
		"settingsCategoryFractionTpl": "{enabled}/{total}",
		"settingsCategoryItemsTpl": "{count} items",
		"settingsCategoryOnTpl": "{count} on",
		"settingsCategorySummaryFallback": "Category settings",
		"settingsChangedCountTpl": "{count} changed",
		"settingsChangedFilter": "Changed",
		"settingsChangedFilterTitle": "Show only settings you have changed from their defaults",
		"settingsChangedNone": "Nothing changed",
		"settingsChoiceChangedTpl": "{name} changed to {value}.",
		"settingsColorSettingFallback": "Color setting",
		"settingsColorUpdatedTpl": "{name} updated.",
		"settingsConflictWithTpl": "conflicts with {featureName}",
		"settingsCopyDiagnosticsTitle": "Copy diagnostics for a bug report",
		"settingsDlActionsAria": "Downloader actions",
		"settingsDlCheckingStatus": "Checking downloader status…",
		"settingsDlCommandCopied": "Fallback command copied. Use it only if the setup file cannot run.",
		"settingsDlCopyCommand": "Copy command",
		"settingsDlCopyCommandTitle": "Copy the fallback PowerShell install command",
		"settingsDlDownloadTitle": "Download the Astra Downloader setup file and reveal it in Downloads",
		"settingsDlGetSetup": "Get setup file",
		"settingsDlGetSetupTitle": "Download the current Astra Downloader setup file to install or update it",
		"settingsDlNotConnected": "Not connected. Local downloads need the setup helper.",
		"settingsDlOpenSetup": "Open setup",
		"settingsDlPreparingSetup": "Preparing the setup file…",
		"settingsDlRunning": "Running",
		"settingsDlRunningTpl": "Running{version}. yt-dlp server ready.",
		"settingsDlSetupDownloaded": "Setup downloaded. Open the file, finish installation, then refresh.",
		"settingsDlSetupOpened": "Setup opened. Finish installation, then refresh.",
		"settingsDlStartFailed": "The service did not start. Run setup to repair Astra Downloader.",
		"settingsDlStartFailedToast": "Astra Downloader did not start. Run setup to repair it.",
		"settingsDlStartTitle": "Try to start the Astra Downloader service",
		"settingsDlTryingStart": "Trying to start the Astra Downloader service…",
		"settingsDownloaderSetupTitle": "Download the Astra Deck downloader setup file",
		"settingsDownloaderTitle": "Astra Downloader",
		"settingsEnableAllAriaTpl": "Enable all settings in {category}",
		"settingsExportAriaTpl": "Export {brand} settings",
		"settingsExportedStatus": "Settings exported. The download is ready.",
		"settingsExportedToast": "Settings exported successfully",
		"settingsFeatureClearAriaTpl": "Clear {featureName}",
		"settingsFeatureFeedStaleTpl": "Couldn't refresh the notice list. Using the copy checked {checked}, which is good until {expires}.",
		"settingsFeatureKnownBroken": "Paused: a YouTube change broke this feature in this version of Astra Deck. Your setting is untouched and it starts working again when a fix ships.",
		"settingsFeatureKnownBrokenIssueTpl": "Issue #{issue}",
		"settingsFooterSaved": "Saved",
		"settingsGenericSettingFallback": "Setting",
		"settingsGitHubTitle": "View on GitHub",
		"settingsGroupSummaryFallback": "Settings group",
		"settingsHealthNeedsAttention": "Needs attention",
		"settingsHostAccessNeededAll": "Some settings need host access. Try again and approve the browser prompt.",
		"settingsHostAccessNeededTpl": "{name} needs host access before it can be enabled. Try again and approve the browser prompt.",
		"settingsImportAriaTpl": "Import {brand} settings",
		"settingsImportDoneTpl": "{message} Undo is available in the toast.",
		"settingsImportHistoryAriaLabel": "Import YouTube Takeout watch history",
		"settingsImportHistoryLabel": "Import History",
		"settingsImportInvalid": "Import failed. Choose a valid Astra Deck settings export.",
		"settingsImportReadFailed": "Could not read import file",
		"settingsImportUndoUnavailable": "Import undo is no longer available.",
		"settingsInsightsAria": "Settings status and backup actions",
		"settingsInsightsEnabled": "Enabled",
		"settingsInsightsExtension": "Extension",
		"settingsInsightsHealth": "Health",
		"settingsInsightsLastSave": "Last save",
		"settingsInsightsLiveApply": "Live apply",
		"settingsInsightsProfile": "Profile",
		"settingsInsightsProfileCustom": "Custom",
		"settingsInsightsReadyDesc": "Controls are loaded. Service health appears beside affected features.",
		"settingsInsightsRecovery": "Recovery",
		"settingsInsightsRuleEngine": "Rule engine",
		"settingsInsightsSavedLocally": "Saved locally",
		"settingsInsightsSections": "Sections",
		"settingsInsightsStatus": "Status",
		"settingsInsightsUndoToasts": "Undo toasts",
		"settingsNewCountTpl": "{count} new",
		"settingsNewFilter": "New",
		"settingsNewFilterTitle": "Show only settings added since you last looked",
		"settingsPaneDescriptionFallback": "Adjust how this part of YouTube behaves.",
		"settingsPanelContentControls": "Content Controls",
		"settingsPanelUnavailable": "The settings panel didn't load. Reload the page to try again.",
		"settingsProfileAppliedTpl": "Switched to {name}",
		"settingsProfileAppliedUnsavedTpl": "Switched to {name}. Your latest changes weren't saved in a profile.",
		"settingsProfileDeletedTpl": "Profile deleted: {name}",
		"settingsProfileNotFoundTpl": "Profile not found: {name}",
		"settingsProfileRenamedTpl": "Profile renamed: {name}",
		"settingsProfileSavedTpl": "Profile saved: {name}",
		"settingsProfileUndone": "Undone",
		"settingsProfilesActiveTpl": "Using {name}.",
		"settingsProfilesApply": "Apply",
		"settingsProfilesCancel": "Cancel",
		"settingsProfilesChangedTpl": "Using {name}, with changes not saved to it.",
		"settingsProfilesDelete": "Delete",
		"settingsProfilesEmpty": "No profiles yet. Name your current settings to save them as one.",
		"settingsProfilesImportedTplOne": "Imported {count} profile",
		"settingsProfilesImportedTplOther": "Imported {count} profiles",
		"settingsProfilesNameInvalid": "Type a name of up to 64 characters, without <, > or \\.",
		"settingsProfilesNamePlaceholder": "Name for these settings",
		"settingsProfilesNameTaken": "You already have a profile with that name.",
		"settingsProfilesNewName": "New profile name",
		"settingsProfilesNoneActive": "Pick a profile and press Apply to switch to it.",
		"settingsProfilesPick": "Saved profiles",
		"settingsProfilesRename": "Rename",
		"settingsProfilesRenameTpl": "New name for {name}",
		"settingsProfilesSave": "Save",
		"settingsProfilesSwitch": "In the top bar",
		"settingsProfilesSwitchFirst": "First profile",
		"settingsProfilesSwitchSecond": "Second profile",
		"settingsProfilesUpdate": "Save changes",
		"settingsRangeSettingFallback": "Range setting",
		"settingsResetChooseSection": "Choose a settings section before resetting.",
		"settingsResetDoneTpl": "{category} reset to defaults. Undo is available in the toast.",
		"settingsResetGroupTitle": "Reset this group to defaults",
		"settingsResetRestoredToastTpl": "“{category}” restored",
		"settingsResetRestoredTpl": "{category} restored.",
		"settingsResetSectionAria": "Reset the active settings section to defaults",
		"settingsResetToastTpl": "“{category}” reset to defaults",
		"settingsSearchHint": "Try a feature name, page, or words like comments, transcript, download, or theme.",
		"settingsSearchMatchingTplOne": "{count} matching setting",
		"settingsSearchMatchingTplOther": "{count} matching settings",
		"settingsSearchNoMatches": "No matches",
		"settingsSearchNoneTpl": "No settings found for “{query}”",
		"settingsSearchResultsTpl": "Results for “{query}”. Changes save as you make them.",
		"settingsSearchSectionMatchesTplOne": "{count} match",
		"settingsSearchSectionMatchesTplOther": "{count} matches",
		"settingsSectionAiContent": "AI content",
		"settingsSectionAllDisabled": "Disabled all settings in this section.",
		"settingsSectionAllEnabled": "Enabled all settings in this section.",
		"settingsSectionAudio": "Audio",
		"settingsSectionAutomation": "Automation",
		"settingsSectionCaptionsNavigation": "Captions & navigation",
		"settingsSectionCaptureSubtitles": "Capture & subtitles",
		"settingsSectionComposition": "Composition",
		"settingsSectionControls": "Controls",
		"settingsSectionCustomCss": "Custom CSS",
		"settingsSectionDensity": "Density",
		"settingsSectionDiagnostics": "Diagnostics",
		"settingsSectionDiscovery": "Discovery",
		"settingsSectionDiscoveryTranslation": "Discovery & translation",
		"settingsSectionEntryPoints": "Entry points",
		"settingsSectionFeedLayout": "Feed layout",
		"settingsSectionFeedToolsAutomation": "Feed tools & automation",
		"settingsSectionFeedVisibility": "Feed visibility",
		"settingsSectionFilters": "Filters",
		"settingsSectionFormats": "Formats",
		"settingsSectionFoundation": "Foundation",
		"settingsSectionHeader": "Header",
		"settingsSectionInsightsNotes": "Insights & notes",
		"settingsSectionMessages": "Messages",
		"settingsSectionNavigation": "Navigation",
		"settingsSectionNotifications": "Notifications",
		"settingsSectionPageElements": "Page elements",
		"settingsSectionPerformance": "Performance",
		"settingsSectionPlaybackQuality": "Playback & quality",
		"settingsSectionPlayerChrome": "Player chrome",
		"settingsSectionPlayerStateControls": "Player state & controls",
		"settingsSectionPresentation": "Presentation",
		"settingsSectionProfilesWellbeing": "Profiles & wellbeing",
		"settingsSectionRecoveryFullscreen": "Recovery & fullscreen",
		"settingsSectionSession": "Session",
		"settingsSectionShape": "Corners",
		"settingsSectionSharingActions": "Sharing & actions",
		"settingsSectionShortsDiscovery": "Shorts controls",
		"settingsSectionSponsorblockDearrow": "SponsorBlock & DeArrow",
		"settingsSectionStartingLook": "Starting look",
		"settingsSectionSurfaces": "Surfaces",
		"settingsSectionThreadBehavior": "Thread behavior",
		"settingsSectionTiming": "Timing",
		"settingsSectionToolsHealth": "Tools & health",
		"settingsSectionTranscriptAi": "Transcript & AI",
		"settingsSectionTransformDisplay": "Transform & display",
		"settingsSectionVisibility": "Visibility",
		"settingsShortsDependencyAction": "Open Digital Wellbeing",
		"settingsShortsDependencyCopy": "Daily Shorts limits run through Digital Wellbeing.",
		"settingsShortsLedgerEmpty": "No Shorts watch time recorded today.",
		"settingsShortsLedgerName": "Shorts today",
		"settingsShortsLedgerSnooze": "Snoozed until {time}.",
		"settingsShortsLedgerSummary": "{minutes} min watched today.",
		"settingsSingleResetToastTpl": "“{name}” reset to default",
		"settingsSubFeatureBadge": "Sub",
		"settingsSyncDesc": "Optional: sync validated preferences and Video Hider blocklists through your browser account. Secrets and consent stay local.",
		"settingsSyncOff": "Off. This device only.",
		"settingsSyncOn": "On. Preferences and blocklists sync through your browser account.",
		"settingsSyncTitle": "Browser sync",
		"settingsSyncUnavailable": "Browser sync is unavailable in this browser.",
		"settingsSyncUndo": "Undo last sync",
		"settingsSyncUndoAria": "Restore the local state from before the last browser sync",
		"settingsSyncUndoDone": "Last browser sync undone locally.",
		"settingsSyncUndoFailed": "Could not undo the last browser sync.",
		"settingsTakeoutImportInvalid": "Import failed. Choose a valid YouTube Takeout watch-history JSON file.",
		"settingsTextNotSavedTpl": "“{entry}” wasn't saved. {format}",
		"settingsTextRefusedTpl": "“{entry}” won't work here. {format}",
		"settingsTextSettingFallback": "Text setting",
		"settingsValueSavedTpl": "{name} saved.",
		"settingsVersionPrefix": "v",
		"settingsWordListPlaceholder": "word1, word2, phrase",
		"settingsWriteFailed": "Settings could not be saved",
		"shortsDailyLimitMode_hard": "Hard block",
		"shortsDailyLimitMode_snooze": "Snooze 5 minutes",
		"shortsSpeedChipAriaTpl": "Shorts playback speed {speed}x. Click to cycle.",
		"sidebarDocTitle": "Astra Deck: Firefox Sidebar",
		"sidepanelDocTitle": "Astra Deck: Dashboard",
		"siteAccessBadgeTitle": "Astra Deck can't run on YouTube. Click to allow it.",
		"siteAccessBannerDetail": "Your browser isn't letting Astra Deck run on YouTube, so none of its features work there.",
		"siteAccessBannerTitle": "YouTube access is off",
		"siteAccessGrantAria": "Allow Astra Deck on YouTube",
		"siteAccessGrantBtn": "Allow",
		"siteAccessGrantName": "YouTube site access",
		"siteAccessGranted": "Astra Deck can run on YouTube again. Reload your YouTube tabs.",
		"sleepTimerAddFiveAria": "Add 5 minutes to sleep timer",
		"sleepTimerAddFiveTitle": "Add 5 minutes",
		"sleepTimerCancel": "Cancel",
		"sleepTimerCancelAria": "Cancel sleep timer",
		"sleepTimerCancelledAnnounce": "Sleep timer cancelled.",
		"sleepTimerChipLabel": "Sleep:",
		"sleepTimerElapsedAnnounce": "Sleep timer elapsed. Playback paused.",
		"sleepTimerExtendedAnnounceTplOne": "Sleep timer extended by {count} minute.",
		"sleepTimerExtendedAnnounceTplOther": "Sleep timer extended by {count} minutes.",
		"sleepTimerHint": "Pause playback after the selected number of minutes.",
		"sleepTimerMinutesLabel": "Minutes",
		"sleepTimerPresetAriaTplOne": "Set sleep timer for {count} minute",
		"sleepTimerPresetAriaTplOther": "Set sleep timer for {count} minutes",
		"sleepTimerRangeError": "Enter a value from 1 to 180 minutes.",
		"sleepTimerSetAnnounceTplOne": "Sleep timer set for {count} minute.",
		"sleepTimerSetAnnounceTplOther": "Sleep timer set for {count} minutes.",
		"sleepTimerSetAria": "Set sleep timer",
		"sleepTimerStart": "Start",
		"sleepTimerTitle": "Sleep timer",
		"spAgeNever": "never",
		"spCategory_a11y_perf": "Accessibility and Performance",
		"spCategory_comments": "Comments",
		"spCategory_content_filter": "Content Filters",
		"spCategory_dev_diagnostics": "Developer Diagnostics",
		"spCategory_downloads": "Downloads",
		"spCategory_enrichment": "Enrichment",
		"spCategory_feed": "Feed",
		"spCategory_general": "General",
		"spCategory_live_chat": "Live Chat",
		"spCategory_nav": "Navigation",
		"spCategory_playback_audio": "Playback and Audio",
		"spCategory_privacy_profiles": "Privacy Profiles",
		"spCategory_quality_codec": "Quality and Codecs",
		"spCategory_research_ai": "Research AI",
		"spCategory_shell": "Page Layout",
		"spCategory_shorts": "Shorts",
		"spCategory_subscriptions": "Subscriptions",
		"spCategory_subtitles": "Subtitles",
		"spCategory_watch_player": "Video Player",
		"spCloseAria": "Close the dashboard",
		"spContextChecking": "Checking tab",
		"spContextYouTubeTab": "YouTube tab",
		"spEmptyNoTab": "No YouTube tab active.",
		"spEmptyTitleError": "Needs a refresh",
		"spEmptyTitleIdle": "Waiting for signal",
		"spEmptyTitleSuccess": "All clear",
		"spExternalBudgetTpl": "budget {used}/{limit}",
		"spExternalCacheTpl": "cache {state}",
		"spExternalCopy": "Shows whether SponsorBlock, DeArrow, and RYD are responding.",
		"spExternalEmptyNoData": "No external services have been used in this session. Play or navigate once to collect request health.",
		"spExternalEmptyNoDataTitle": "No requests observed yet",
		"spExternalEmptyNoResponse": "Content script is not responding. Reload YouTube, then refresh external API health.",
		"spExternalEmptyNoResponseTitle": "Reconnect integration health",
		"spExternalEmptyNoTab": "Open YouTube to see SponsorBlock, DeArrow, and RYD request health.",
		"spExternalEmptyNoTabTitle": "Open YouTube to check integrations",
		"spExternalFallbackTpl": "fallback {state}",
		"spExternalHostTpl": "host {host}",
		"spExternalKicker": "Integrations",
		"spExternalListAria": "External API health list",
		"spExternalNoRequests": "No requests observed yet.",
		"spExternalOkAgoTpl": "ok {age} ago",
		"spExternalTitle": "Service connections",
		"spLocalOnly": "Local only",
		"spMeta_api": "API",
		"spMeta_comments": "Comments",
		"spMeta_feed": "Feed",
		"spMeta_global": "Global",
		"spMeta_player": "Player",
		"spMeta_safe": "Safe",
		"spMeta_watch": "Watch",
		"spOverviewContextLabel": "Context",
		"spOverviewCopy": "Open a YouTube tab to stream diagnostics, then use quick settings for live recovery.",
		"spOverviewEnabledLabel": "Enabled",
		"spOverviewKicker": "Live workspace",
		"spOverviewSummaryAria": "Dashboard summary",
		"spOverviewTitle": "Workspace health at a glance",
		"spPerfCopy": "Shows which features take longest to start on this YouTube tab.",
		"spPerfEmptyNoData": "Start playback or navigate once, then refresh to capture feature timing.",
		"spPerfEmptyNoDataTitle": "No startup timings yet",
		"spPerfEmptyNoResponse": "Content script is not responding. Reload the YouTube tab, then refresh diagnostics.",
		"spPerfEmptyNoResponseTitle": "Reconnect the active tab",
		"spPerfEmptyNoTab": "Open YouTube in the active tab, then refresh to measure startup timing.",
		"spPerfEmptyNoTabTitle": "Open YouTube to measure startup",
		"spPerfKicker": "Runtime",
		"spPerfListAria": "Feature init timing list",
		"spPerfRowAriaTpl": "{feature}: {ms}ms",
		"spPerfTitle": "Startup timing",
		"spPerfTotalTpl": "{count} measured",
		"spRefreshAria": "Refresh all dashboard sections",
		"spRefreshBtn": "Refresh",
		"spRefreshStatusReady": "Ready",
		"spReloadPanel": "Reload panel",
		"spReloadPanelAria": "Reload the Astra Deck panel",
		"spRiskTpl": "{risk} risk",
		"spRowHostAccessDeniedTpl": "{name}. Needs site access before it can be enabled.",
		"spRowSaveFailedTpl": "{name}. Save failed. Try refreshing the dashboard.",
		"spRowStateRetry": "Try again",
		"spRowStateSaving": "Saving",
		"spScopeTpl": "{scope} scope",
		"spSelectorCopy": "Flags page changes before a control stops working.",
		"spSelectorDriftTpl": "{count} drift",
		"spSelectorEmptyNoData": "Navigate YouTube once, then refresh to sample the surfaces this dashboard tracks.",
		"spSelectorEmptyNoDataTitle": "No surfaces sampled yet",
		"spSelectorEmptyNoResponse": "Content script is not responding. Reload YouTube, then refresh diagnostics.",
		"spSelectorEmptyNoResponseTitle": "Reconnect selector health",
		"spSelectorEmptyNoTab": "Open YouTube in the active tab to check whether page selectors still fit.",
		"spSelectorEmptyNoTabTitle": "Open YouTube to check page fit",
		"spSelectorErrTpl": "{count} err",
		"spSelectorHighChurn": "high churn",
		"spSelectorHitsTpl": "{count} hits",
		"spSelectorKicker": "Page fit",
		"spSelectorListAria": "Selector health list",
		"spSelectorMissTpl": "{count} miss",
		"spSelectorNeedsCapture": "needs capture",
		"spSelectorTitle": "Page compatibility",
		"spSelectorTotalTpl": "{count} surfaces",
		"spSettingRowTitleTpl": "{key} ({category})",
		"spSettingsClearAria": "Clear settings filter",
		"spSettingsClearBtn": "Clear",
		"spSettingsClearFilter": "Clear filter",
		"spSettingsClearFilterAria": "Clear quick settings filter",
		"spSettingsCopy": "Grouped toggles save immediately and sync to open YouTube tabs.",
		"spSettingsCountOnTpl": "{enabled}/{total} on",
		"spSettingsEmptyDefault": "No settings match.",
		"spSettingsEmptyMsg": "Quick settings could not load. Reload the panel, or use the toolbar popup on a YouTube tab to manage every Astra Deck control.",
		"spSettingsEmptyTitle": "No quick settings available",
		"spSettingsErrorMsg": "Quick settings could not load because browser storage is unavailable. Reload the panel, or use the toolbar popup after the extension context is ready.",
		"spSettingsErrorTitle": "Quick settings unavailable",
		"spSettingsKicker": "Live apply",
		"spSettingsListAria": "Settings toggles",
		"spSettingsNoMatchTitle": "No matching quick settings",
		"spSettingsNoMatchTpl": "No settings match \"{query}\". Clear the filter to return to all controls.",
		"spSettingsSearchAria": "Filter settings by name, risk, scope, or category",
		"spSettingsSearchPlaceholder": "Filter settings, risk, scope, or category",
		"spSettingsTitle": "Quick settings",
		"spSkipToSettings": "Skip to settings",
		"spStatSize": "Storage",
		"spStatStoredSettings": "Customized",
		"spStatUnavailable": "Unavailable",
		"spStateUnknown": "unknown",
		"spStatusDisabledTpl": "{name} disabled",
		"spStatusEnabledTpl": "{name} enabled",
		"spStatusHostAccessDenied": "Astra Deck needs host access for this optional feature before it can be enabled.",
		"spStatusOpenYouTube": "Open YouTube for live diagnostics",
		"spStatusRefreshFailed": "Refresh failed. Try again.",
		"spStatusRefreshing": "Refreshing…",
		"spStatusSaveFailed": "Could not save setting",
		"spStatusSettingsLoadFailed": "Diagnostics updated; quick settings could not load",
		"spStatusUpdated": "Live diagnostics updated",
		"spStorageCopy": "Counts local settings, hidden videos, blocked channels, and saved notes.",
		"spStorageStatsAria": "Storage statistics",
		"spStorageUnavailableDetail": "Reload the extension context to read local data.",
		"spSubtitle": "Live diagnostics",
		"spVersionAria": "Extension version",
		"speedBtnAriaTpl": "Default playback speed {speed}. Click to change.",
		"speedBtnTitleTpl": "Default playback speed: {speed}. Applies to every video.",
		"speedPopupAria": "Default playback speed",
		"speedPopupHeader": "Default speed",
		"speedPopupSub": "Applies to every video until changed.",
		"speedPresetsAria": "Playback speed presets",
		"speedPresetsCurrentAriaTpl": "Current playback speed {speed}",
		"speedPresetsSetTitleTpl": "Set playback speed to {speed}x",
		"speedPresetsTitle": "Speed Presets",
		"sponsorCachedSegmentTitleTpl": "{label} (cached at {time})",
		"sponsoredFilterAffiliateReason": "affiliate promotion",
		"sponsoredFilterCommentLabel": "Sponsored comment",
		"sponsoredFilterDescriptionLabel": "Sponsored description",
		"sponsoredFilterHideTpl": "Hide {label} ({reason})",
		"sponsoredFilterShowTpl": "Show {label} ({reason})",
		"sponsoredFilterSponsorReason": "sponsor disclosure",
		"spq_autoTheaterMode_desc": "Open videos in theater view.",
		"spq_blueLightFilter_desc": "Warm the player for late viewing.",
		"spq_cleanShareUrls_desc": "Remove tracking parameters from copied links.",
		"spq_commentSearch_desc": "Filter watch-page comments inline.",
		"spq_deArrow_desc": "Replace clickbait titles and thumbnails.",
		"spq_debugMode_desc": "Record detailed local diagnostics for troubleshooting.",
		"spq_debugMode_name": "Diagnostic Logging",
		"spq_digitalWellbeing_desc": "Track breaks and daily viewing time.",
		"spq_disableAutoplayNext_desc": "Stop the next video from starting automatically.",
		"spq_disableAutoplayNext_name": "Disable Autoplay",
		"spq_disableInfiniteScroll_desc": "Stop feeds from loading forever.",
		"spq_disableInfiniteScroll_name": "Cap Infinite Scroll",
		"spq_hideRelatedVideos_desc": "Clear the watch-page side rail.",
		"spq_miniPlayerBar_desc": "Keep essential controls visible while scrolling.",
		"spq_persistentSpeed_desc": "Keep playback speed consistent between videos.",
		"spq_privacyDataFlowPanel_desc": "Review every service Astra Deck can contact.",
		"spq_privacyDataFlowPanel_name": "Data-Flow Panel",
		"spq_removeAllShorts_desc": "Remove Shorts shelves and navigation links.",
		"spq_sponsorBlock_desc": "Skip crowd-marked sponsor segments.",
		"spq_transcriptViewer_desc": "Read, jump through, and export captions.",
		"statBlocked": "Blocked",
		"statBookmarks": "Bookmarks",
		"statHidden": "Hidden",
		"statKeys": "Keys",
		"statStorage": "Storage",
		"statusAllDataCleared": "All data cleared.",
		"statusAllDataClearedUndo": "All data cleared. Click Undo Reset to restore (until you close the browser).",
		"statusBackupExported": "Backup exported.",
		"statusBackupExportedNoTranscript": "Backup exported without the transcript index because no responsive YouTube tab was available.",
		"statusBackupImported": "Backup imported.",
		"statusBackupImportedNoTranscript": "Extension data imported with Undo available. The transcript index was left unchanged because no responsive YouTube tab was available.",
		"statusBackupImportedUndo": "Backup imported. Click Undo Import to restore the previous state. The undo point lasts 7 days and survives closing the browser.",
		"statusClipboardUnavailable": "Copying isn’t available here. Select the text and copy it yourself instead.",
		"statusCompanionCurrentTpl": "Astra Downloader already at v{version}.",
		"statusCompanionReadyTpl": "Astra Downloader update ready: v{current} → v{latest}. Restarting with v{rollback} retained for automatic rollback.",
		"statusCompanionUpdateFailedTpl": "Astra Downloader update failed. {error}",
		"statusDiagClearFail": "Could not clear log",
		"statusDiagCleared": "Diagnostic log cleared.",
		"statusDiagCopied": "Diagnostic copied to clipboard.",
		"statusDiagSaveFail": "Could not save log",
		"statusDiagSaved": "Diagnostic log saved.",
		"statusExportFail": "Export failed",
		"statusForeignImportedUndo": "Settings imported. Click Undo Import to restore the previous state. The undo point lasts 7 days and survives closing the browser.",
		"statusImportBackupFileFailed": "Astra Deck could not save a backup file of your previous data first, so Undo Import is the only way back.",
		"statusImportBackupTooNew": "That backup comes from a newer version of Astra Deck. Update Astra Deck, then import it again. Nothing was changed.",
		"statusImportBackupWrittenTpl": "Your previous data was saved to {file} first.",
		"statusImportFail": "Import failed",
		"statusImportNotBackup": "That file is not an Astra Deck backup. Choose the .json file produced by Export. A valid backup contains an \"exportVersion\" field.",
		"statusImportNothingFound": "That backup holds nothing Astra Deck can import, so nothing was changed.",
		"statusImportPreviewApplyTpl": "Import preview: {preview}. Applying with rollback…",
		"statusImportPreviewSummaryTpl": "Preview: {preview}.",
		"statusImportSkippedKeysTplOne": "{count} setting from a newer version was skipped: {keys}",
		"statusImportSkippedKeysTplOther": "{count} settings from a newer version were skipped: {keys}",
		"statusImportSnapshotFail": "Import stopped. Astra Deck could not save an undo point to extension storage, so export a backup first.",
		"statusImportSummaryTpl": "{status} {preview}",
		"statusImportUndoExpired": "Undo Import is no longer available. The undo point expired after 7 days.",
		"statusImportUndoFail": "Undo Import failed",
		"statusImportWrongFile": "That file isn't an Astra Deck backup, so nothing was imported. Choose the .json file that Export saved.",
		"statusMediadlReenableFail": "Could not re-enable Astra Downloader prompts. Open your browser's extensions page and reload.",
		"statusMediadlReenabled": "Astra Downloader install prompts re-enabled. Reload a YouTube tab to see them.",
		"statusOpenDashboardFail": "Could not open dashboard",
		"statusOpenWorkspaceFail": "Could not open the full workspace. Try again.",
		"statusPerKeyResetFail": "Could not reset",
		"statusPerKeyResetTpl": "{key} reset to default.",
		"statusPresetOffTpl": "{name} is off, and your settings are back as they were.",
		"statusPresetOnTpl": "{name} is on. Press it again to undo.",
		"statusQuickCtrlLoadFail": "Quick controls could not be loaded. Try reopening the popup.",
		"statusResetDoneNoTranscript": "Extension data cleared with Undo available. Transcript data was left unchanged because no responsive YouTube tab was available. Stored AI credentials were retained.",
		"statusResetDoneUndo": "Portable settings, histories, queues, and transcript data cleared. Stored AI credentials are retained; use Delete credential to remove them. Click Undo Reset to restore them. The undo point lasts 7 days and survives closing the browser.",
		"statusResetFail": "Reset failed",
		"statusResetSnapshotFail": "Reset stopped. Astra Deck could not save an undo point to extension storage, so export a backup first.",
		"statusResetUndoExpired": "Undo is no longer available. The undo point expired after 7 days.",
		"statusResetUndoFail": "Undo failed",
		"statusResetUndone": "Reset undone. All data restored.",
		"statusSettingsImportFailed": "Import failed while applying data; previous state was restored.",
		"statusSettingsImportInvalidFormat": "Invalid file format.",
		"statusSettingsImportNoEntries": "No importable settings or local data found.",
		"statusSettingsImportNoKnown": "No known settings found in file.",
		"statusSettingsImportNoKnownKeys": "No known settings found in file.",
		"statusSettingsImportNothing": "No importable settings or local data found.",
		"statusSettingsImportUndoFailed": "Import undo failed.",
		"statusSettingsImportUndone": "Import undone. Previous settings and local data restored.",
		"statusStorageReadFail": "Storage read failed",
		"statusTakeoutImportUndone": "Takeout import undone",
		"statusTakeoutNoEntries": "No valid YouTube Takeout watch-history entries found.",
		"statusUpdateFailed": "Update failed.",
		"statusUpdateYtdlpNoTab": "Open a YouTube tab first. The popup needs one to reach Astra Downloader.",
		"statusWelcomePresetFail": "Could not apply preset",
		"statusWelcomeProfileFail": "Could not apply profile",
		"statusWelcomeProfileFull": "You're set, and the extra tools are on. Open Full Settings to set them up.",
		"statusWelcomeProfileSafe": "You're set. Open Full Settings to see everything else.",
		"statusYoutubeStateChanged": "YouTube changed its page state before reset, so nothing was cleared.",
		"statusYoutubeStateEmpty": "No stale YouTube page-state keys were found.",
		"statusYoutubeStateNoTab": "Open a YouTube tab before resetting its local page state.",
		"statusYoutubeStateReset": "Cleared {count} stale YouTube page-state keys. Reload YouTube to apply; Undo remains available while the original tab stays open.",
		"statusYoutubeStateResetFail": "YouTube state reset failed",
		"statusYoutubeStateResetPartialUndo": "Cleared {count} stale YouTube page-state keys. {big} exceeded the backup limit, so Undo cannot restore them.",
		"statusYoutubeStateRestored": "Restored {count} YouTube page-state keys. Reload YouTube to apply them.",
		"statusYoutubeStateUndoExpired": "YouTube state Undo is no longer available for the original tab.",
		"statusYoutubeStateUndoFail": "YouTube state Undo failed",
		"statusYtdlpCurrentTpl": "yt-dlp already at v{version}",
		"statusYtdlpFromTpl": " (from v{version})",
		"statusYtdlpRestoredTpl": " Active version restored to v{version}.",
		"statusYtdlpRollbackTpl": " Last-known-good: v{version}.",
		"statusYtdlpUpdateFailedTpl": "yt-dlp update failed. {error}{recovery}",
		"statusYtdlpUpdatedTpl": "yt-dlp updated to v{version}{from}",
		"stickyVideoCloseSidePanelTitle": "Close side panel",
		"stickyVideoLiveActionsAria": "Live video actions",
		"stickyVideoLiveBadge": "LIVE",
		"stickyVideoLiveInfoAria": "Live video information",
		"stickyVideoLiveVideoFallback": "Live video",
		"stickyVideoNarrowerPanel": "Narrower side panel",
		"stickyVideoNowWatching": "Now watching",
		"stickyVideoPanelWidthGroup": "Side panel width",
		"stickyVideoQuickLinksAria": "Quick links",
		"stickyVideoReplayChatTab": "Live chat replay",
		"stickyVideoReplayCommentsTab": "Comments",
		"stickyVideoReplayPaneAria": "Side panel content",
		"stickyVideoResizePanelsLabel": "Resize Theater Split panels",
		"stickyVideoShowCommentsLabel": "Show comments",
		"stickyVideoSubscriptionsLink": "Go to subscriptions",
		"stickyVideoUploadedTpl": "Uploaded {date}",
		"stickyVideoVideoActionsAria": "Video actions",
		"stickyVideoWatchingNowTpl": "{count} watching now",
		"stickyVideoWiderPanel": "Wider side panel",
		"storageBannerCorruptionTpl": "Storage data is malformed. Choose Reset to recover.",
		"storageBannerHardTpl": "Astra Deck is storing {size}. Trimming the largest lists below keeps it fast.",
		"storageBannerReset": "Reset",
		"storageBannerResetAria": "Reset all local data",
		"storageBannerSoftTpl": "Astra Deck is storing {size} of data on this device.",
		"storageBannerTitle": "Storage usage high",
		"storagePreloadFailed": "Astra Deck could not read your saved settings. This page is running on defaults, so reload to try again.",
		"storageStatsAriaLabel": "Storage statistics",
		"studyExportCsv": "Export study CSV",
		"studyExportMarkdown": "Export study MD",
		"studyTranscriptPack": "Transcript pack",
		"subImportChannelsTplOne": "{count} channel",
		"subImportChannelsTplOther": "{count} channels",
		"subImportDuplicateChannelsTplOne": "skipped {count} duplicate channel",
		"subImportDuplicateChannelsTplOther": "skipped {count} duplicate channels",
		"subImportGroupNameTpl": "{source} subscriptions",
		"subImportNewTpl": "{count} new",
		"subImportRemovedTpl": "{count} removed",
		"subImportReplacedAll": "Replaced all groups.",
		"subImportSkippedChannelsTplOne": "{count} skipped channel",
		"subImportSkippedChannelsTplOther": "{count} skipped channels",
		"subImportSkippedGroupsTplOne": "{count} skipped group",
		"subImportSkippedGroupsTplOther": "{count} skipped groups",
		"subImportSkippedTpl": "{skipped}.",
		"subImportSummaryTplOne": "Imported {count} subscription group from {source} ({details}).",
		"subImportSummaryTplOther": "Imported {count} subscription groups from {source} ({details}).",
		"subImportUpdatedTpl": "{count} updated",
		"subStaleReasonTplOne": "{count} day since the newest upload on its page",
		"subStaleReasonTplOther": "{count} days since the newest upload on its page",
		"subscriptionAgeDaysShortTpl": "{days}d",
		"subscriptionAiTagsGenerateTitle": "Shift+click to generate AI tags",
		"subscriptionAiTagsGeneratingTpl": "Generating tags for \"{group}\"…",
		"subscriptionAiTagsGenerationFailedTpl": "Tag generation failed: {error}",
		"subscriptionAiTagsNoCards": "No matching cards rendered yet. Scroll the feed, then try again.",
		"subscriptionAiTagsNoUsable": "Summarizer returned no usable tags.",
		"subscriptionAiTagsRegenerateTitleTpl": "AI tags: {tags} · Shift+click to regenerate",
		"subscriptionAiTagsRequired": "Enable \"AI Tags For Subscription Groups\" first.",
		"subscriptionAiTagsTaggedTpl": "Tagged \"{group}\": {tags}",
		"subscriptionAllSubscriptions": "All subscriptions",
		"subscriptionArchiveAdded": "Scheduled",
		"subscriptionArchiveExisting": "already configured",
		"subscriptionArchiveNoChannels": "Add channels to this group before scheduling downloads.",
		"subscriptionArchiveStartCompanion": "Start Astra Downloader before scheduling channel downloads.",
		"subscriptionArchiveUnavailable": "The Astra Downloader companion is not available.",
		"subscriptionChannelPlural": "channels",
		"subscriptionChannelSingular": "channel",
		"subscriptionChannelsMarkedReadTpl": "Marked {count} {channels} read for {group}",
		"subscriptionCreateGroupDialogAria": "Create subscription group",
		"subscriptionCreateSubgroupDialogAria": "Create subscription subgroup",
		"subscriptionDialogCancel": "Cancel",
		"subscriptionDialogCreate": "Create",
		"subscriptionDigestCloseAria": "Close group notifications digest",
		"subscriptionDigestEmpty": "Create subscription groups with + Group to split new-video counts by topic.",
		"subscriptionDigestMarkAllRead": "Mark all read",
		"subscriptionDigestMarkAllReadAria": "Mark every rendered channel as read",
		"subscriptionDigestMarkAllReadEmpty": "Nothing new since your last visit",
		"subscriptionDigestMarkRead": "Mark read",
		"subscriptionDigestMarkReadAriaTpl": "Mark {group} digest as read",
		"subscriptionDigestMetaTplOne": "{newCount} new of {renderedCount} rendered video",
		"subscriptionDigestMetaTplOther": "{newCount} new of {renderedCount} rendered videos",
		"subscriptionDigestNewTpl": "{count} new",
		"subscriptionDigestOpen": "Open Digest",
		"subscriptionDigestOpenAria": "Open the per-group notifications digest",
		"subscriptionDigestRegionAria": "Group notifications digest",
		"subscriptionDigestRenderedTplOne": "{shown} shown / {channels} channel",
		"subscriptionDigestRenderedTplOther": "{shown} shown / {channels} channels",
		"subscriptionDigestTitle": "Group Digest",
		"feature_subscriptionDigestSummaries_name": "Summaries in the Group Digest",
		"feature_subscriptionDigestSummaries_desc": "Adds a Summaries button to each group in the Group Digest. It summarizes the group's new uploads with Chrome's built-in AI, or with the AI provider you set up, which then gets each video's captions.",
		"feature_subscriptionDigestSummaryCap_name": "Summaries per Run",
		"feature_subscriptionDigestSummaryCap_desc": "How many new uploads one press of Summaries summarizes. The rest are listed without one.",
		"subscriptionDigestSummaries": "Summaries",
		"subscriptionDigestSummariesButtonAriaTpl": "Summarize the new uploads from {group}",
		"subscriptionDigestSummariesAriaTpl": "Summaries of new uploads from {group}",
		"subscriptionDigestSummariesTitleTpl": "New from {group}",
		"subscriptionDigestSummariesNone": "Nothing new from this group on the page yet. Scroll the feed to load more.",
		"subscriptionDigestSummaryWaiting": "Waiting…",
		"subscriptionDigestSummarySkipped": "Not summarized this run.",
		"subscriptionDigestSummariesNoModel": "Summaries need Chrome's built-in AI or your own AI key. You can add a key in the Astra Deck popup.",
		"subscriptionDigestSummariesRunningTpl": "Summarizing {current} of {total}…",
		"subscriptionDigestSummaryWorking": "Summarizing…",
		"subscriptionDigestSummaryNoCaptions": "No captions to summarize.",
		"subscriptionDigestSummaryFailed": "The AI couldn't summarize this one.",
		"subscriptionDigestSummariesDoneTplOne": "Summarized {done} of {count} new upload.",
		"subscriptionDigestSummariesDoneTplOther": "Summarized {done} of {count} new uploads.",
		"subscriptionDigestSummariesByDevice": "Chrome's built-in AI wrote them on this device.",
		"subscriptionDigestSummariesByProvider": "Your AI provider wrote them from each video's captions.",
		"subscriptionDigestView": "View",
		"subscriptionDigestViewAriaTpl": "View {group} subscriptions",
		"subscriptionExportCsvAria": "Export subscription groups as CSV",
		"subscriptionExportCsvLabel": "CSV",
		"subscriptionExportJsonAria": "Export subscription groups as JSON",
		"subscriptionExportOpmlAria": "Export subscription groups as OPML",
		"subscriptionExportOpmlLabel": "OPML",
		"subscriptionGroupChipAriaTpl": "{name}. {count} {channels}{subgroup}",
		"subscriptionGroupChipTpl": "{prefix}{name} ({count}){tags}",
		"subscriptionGroupDelete": "Delete",
		"subscriptionGroupDeleteAriaTpl": "Delete the group {group}",
		"subscriptionGroupDeleteConfirmTpl": "Delete \"{group}\" and its {count} channels? Your subscriptions are not affected.",
		"subscriptionGroupDeleted": "Group deleted",
		"subscriptionGroupDeletedTplOne": "Deleted \"{group}\" and its {count} channel. Your subscriptions are not affected.",
		"subscriptionGroupDeletedTplOther": "Deleted \"{group}\" and its {count} channels. Your subscriptions are not affected.",
		"subscriptionGroupDialogTitle": "Name this group",
		"subscriptionGroupEmpty": "No channels in this group yet. Choose Edit Channels to add some.",
		"subscriptionGroupOneCreator": "One creator: show these channels under the group's name",
		"subscriptionGroupOneCreatorOnTpl": "{group} now shows as one creator",
		"subscriptionGroupOneCreatorOffTpl": "{group} shows each channel's own name again",
		"subscriptionDigestCreatorTpl": "{shown} shown / one creator",
		"subscriptionGroupNameAria": "Group name",
		"subscriptionGroupNoVideos": "No videos visible in this group",
		"subscriptionGroupPlaceholder": "e.g. Coding, Music, News",
		"subscriptionGroupPlayingTplOne": "Playing {count} video from {group}{truncated}",
		"subscriptionGroupPlayingTplOther": "Playing {count} videos from {group}{truncated}",
		"subscriptionGroupRename": "Rename",
		"subscriptionGroupRenameAriaTpl": "Rename the group {group}",
		"subscriptionGroupRenamePrompt": "New name for this group",
		"subscriptionGroupRenamed": "Group renamed",
		"subscriptionGroupRestoreConflict": "That group name is in use again, so it was not restored.",
		"subscriptionGroupRestored": "Group restored",
		"subscriptionGroupsEmptyCopy": "Choose + Group to create your first group.",
		"subscriptionGroupsEmptyTitle": "No groups yet",
		"subscriptionGroupsExported": "Exported subscription groups",
		"subscriptionGroupsExportedCsv": "Exported subscription groups as CSV",
		"subscriptionGroupsExportedOpml": "Exported subscription groups as OPML",
		"subscriptionGroupsImportFailedTpl": "Import failed: {error}",
		"subscriptionGroupsImportOpmlFailedTpl": "OPML import failed: {error}",
		"subscriptionGroupsRestored": "Restored previous subscription groups",
		"subscriptionHealthChannelsTplOne": "{count} rendered channel",
		"subscriptionHealthChannelsTplOther": "{count} rendered channels",
		"subscriptionHealthCloseAria": "Close subscription health center",
		"subscriptionHealthFailedTpl": "Health scan failed: {error} The feed may still be loading, so Rescan may help.",
		"subscriptionHealthGroupsTplOne": "{count} group",
		"subscriptionHealthGroupsTplOther": "{count} groups",
		"subscriptionHealthMoreTpl": "+{count} more. Use Stage Stale in the toolbar to stage every candidate at once.",
		"subscriptionHealthNewEmpty": "Nothing new since your last visit stamp.",
		"subscriptionHealthNewHeading": "New since last visit",
		"subscriptionHealthNewSummaryTplOne": "{count} new video since your last visit.",
		"subscriptionHealthNewSummaryTplOther": "{count} new videos since your last visit.",
		"subscriptionHealthNoStaleCards": "No stale subscription cards found in the rendered feed.",
		"subscriptionHealthOpenAria": "Open the subscription health center",
		"subscriptionHealthRegionAria": "Subscription health center",
		"subscriptionHealthRemovedStagedTplOne": "Removed {count} staged unsubscribe",
		"subscriptionHealthRemovedStagedTplOther": "Removed {count} staged unsubscribes",
		"subscriptionHealthRescan": "Rescan",
		"subscriptionHealthRescanAria": "Rescan the rendered feed for subscription health",
		"subscriptionHealthStage": "Stage",
		"subscriptionHealthStageAriaTpl": "Stage {channel} for unsubscribe review",
		"subscriptionHealthStaged": "staged",
		"subscriptionHealthStagedCountTplOne": "Staged {count} stale channel for unsubscribe review",
		"subscriptionHealthStagedCountTplOther": "Staged {count} stale channels for unsubscribe review",
		"subscriptionHealthStagedEmpty": "Nothing staged. Stage stale channels to review them before a bounded unsubscribe session.",
		"subscriptionHealthStagedHeading": "Staged unsubscribes (review before applying, 30-day recovery window)",
		"subscriptionHealthStaleEmpty": "No stale channels detected among the rendered cards. Scroll to load more of the feed, then Rescan.",
		"subscriptionHealthStaleHeadingTpl": "Stale channels (≥{days} days, rendered feed)",
		"subscriptionHealthStatNewChannelsOne": "new channel",
		"subscriptionHealthStatNewChannelsOther": "new channels",
		"subscriptionHealthStatNewVideosOne": "new video",
		"subscriptionHealthStatNewVideosOther": "new videos",
		"subscriptionHealthStatStaged": "staged for review",
		"subscriptionHealthStatStaleOne": "stale candidate",
		"subscriptionHealthStatStaleOther": "stale candidates",
		"subscriptionHealthTitle": "Subscription Health",
		"subscriptionHealthUndoAllAria": "Undo every staged unsubscribe",
		"subscriptionHealthUndoAllTpl": "Undo all staged ({count})",
		"subscriptionHealthUndoByTpl": "undo by {date}",
		"subscriptionHealthUndoStage": "Undo stage",
		"subscriptionHealthUndoStageAriaTpl": "Undo staged unsubscribe for {channel}",
		"subscriptionImportAria": "Import subscription groups",
		"subscriptionImportTitle": "Import subscription groups (merges with your groups; Shift+click replaces them)",
		"subscriptionImportedOpml": "Imported OPML",
		"subscriptionLoadedOnlyHint": "Newest first sorts only videos loaded on this page. Scroll to load more.",
		"subscriptionMembersAdded": "Channel added to group",
		"subscriptionMembersCapped": "Group is full at 1000 channels. Remove one first.",
		"subscriptionMembersCloseAria": "Close the channel membership editor",
		"subscriptionMembersEmpty": "No channels rendered yet. Scroll the subscriptions feed, then reopen this panel.",
		"subscriptionMembersIncludeChannelAriaTpl": "Include {channel} in {group}",
		"subscriptionMembersListAria": "Rendered channels",
		"subscriptionMembersMeta": "Check a channel to add it to this group. Changes save immediately. Scroll the feed to surface more channels.",
		"subscriptionMembersRegionAriaTpl": "Edit channels in {group}",
		"subscriptionMembersRemoved": "Channel removed from group",
		"subscriptionMembersTitleTpl": "Edit channels in {group}",
		"subscriptionMenuUnsubscribe": "Unsubscribe",
		"subscriptionNewBadge": "NEW",
		"subscriptionOrderGroupsHint": "Sort in the group toolbar orders this feed. Your saved order applies when Subscription Groups is off.",
		"subscriptionOrderLabel": "Order",
		"subscriptionOrderNative": "YouTube order",
		"subscriptionOrderNewestLoaded": "Newest first (loaded only)",
		"subscriptionQueueCappedTpl": " (capped at {count})",
		"subscriptionRenderedSubscriptions": "rendered subscriptions",
		"subscriptionSortLatest": "Latest first",
		"subscriptionSortNewSinceLastVisit": "New since last visit",
		"subscriptionSortPopular": "Most popular (views)",
		"subscriptionSortShortest": "Shortest first",
		"subscriptionSortUnwatched": "Unwatched first",
		"subscriptionSortYouTubeDefault": "YouTube default",
		"subscriptionStagedBadge": "STAGED",
		"subscriptionStagedReviewTitle": "Unsubscribe staged for review.",
		"subscriptionStagedUndoTitleTpl": "Unsubscribe staged. Undo window ends {date}.",
		"subscriptionStaleAgeTitleTpl": "{days} days since the newest rendered upload on this card",
		"subscriptionStaleBadge": "STALE",
		"subscriptionSubgroupNameTpl": "Name a subgroup under {group}",
		"subscriptionSubgroupPlaceholder": "e.g. Frontend, DevOps, Jazz",
		"subscriptionSubgroupSuffix": ". Subgroup",
		"subscriptionSummarizerUnavailable": "Local Summarizer not available; enable the Chrome AI origin trial.",
		"subscriptionToolbarAllAria": "Show all subscriptions",
		"subscriptionToolbarArchive": "Auto-download",
		"subscriptionToolbarArchiveAriaTpl": "Schedule new uploads from {group}",
		"subscriptionToolbarArchiveTitle": "Schedule this group in Astra Downloader. Existing uploads are deduplicated by the companion archive.",
		"subscriptionToolbarAria": "Subscription group controls",
		"subscriptionToolbarDigest": "Digest",
		"subscriptionToolbarEditChannels": "Edit Channels",
		"subscriptionToolbarGroups": "Groups",
		"subscriptionToolbarHealth": "Health",
		"subscriptionToolbarHealthCountTpl": "Health ({count})",
		"subscriptionToolbarHealthTitle": "Stale channels, staged unsubscribes, new-video counts, and exports in one panel.",
		"subscriptionToolbarNewGroup": "+ Group",
		"subscriptionToolbarNewGroupAria": "Create subscription group",
		"subscriptionToolbarNewSubgroup": "+ Subgroup",
		"subscriptionToolbarNewSubgroupAria": "Create subscription subgroup",
		"subscriptionToolbarPlayAll": "Play All",
		"subscriptionToolbarPlayAllAriaTpl": "Play all videos from {group}",
		"subscriptionToolbarScanStale": "Scan Stale",
		"subscriptionToolbarScanStaleAria": "Scan rendered subscriptions for stale channels",
		"subscriptionToolbarSort": "Sort",
		"subscriptionToolbarSortAria": "Sort subscriptions",
		"subscriptionToolbarStageStale": "Stage Stale",
		"subscriptionToolbarStageStaleAria": "Stage rendered stale channels for unsubscribe review",
		"subscriptionToolbarStageStaleTitle": "Stage rendered stale channels for review. No YouTube unsubscribe buttons are clicked.",
		"subscriptionToolbarStale": "Stale",
		"subscriptionToolbarStaleFlaggedTplOne": "{count} stale channel flagged",
		"subscriptionToolbarStaleFlaggedTplOther": "{count} stale channels flagged",
		"subscriptionToolbarUndoStagedAriaTplOne": "Undo {count} staged unsubscribe item",
		"subscriptionToolbarUndoStagedAriaTplOther": "Undo {count} staged unsubscribe items",
		"subscriptionToolbarUndoStagedTpl": "Undo Staged ({count})",
		"subscriptionUnsubscribeCapTplOne": "{count} remains staged beyond the {cap}-per-run cap.",
		"subscriptionUnsubscribeCapTplOther": "{count} remain staged beyond the {cap}-per-run cap.",
		"subscriptionUnsubscribeEmpty": "Nothing is staged for unsubscribe.",
		"subscriptionUnsubscribeLogAria": "Export the local unsubscribe session log as JSON",
		"subscriptionUnsubscribeLogButton": "Unsubscribe log",
		"subscriptionUnsubscribeLogEmpty": "No unsubscribe sessions recorded yet.",
		"subscriptionUnsubscribeLogExportedTplOne": "Exported {count} unsubscribe session",
		"subscriptionUnsubscribeLogExportedTplOther": "Exported {count} unsubscribe sessions",
		"subscriptionUnsubscribeRunAriaTpl": "Unsubscribe up to {count} staged channels in this bounded session",
		"subscriptionUnsubscribeRunTitleTpl": "Apply YouTube unsubscribe only to the staged review list, up to {count} channels at 400 ms pacing.",
		"subscriptionUnsubscribeRunTpl": "Unsubscribe staged ({count})",
		"subscriptionUnsubscribeRunning": "An unsubscribe session is already running.",
		"subscriptionUnsubscribeSessionTpl": "{removed} unsubscribed, {failed} unchanged; {remaining} remain staged.",
		"subscriptionViewCompact": "Compact",
		"subscriptionViewGrid": "Grid",
		"subscriptionViewLabel": "View",
		"subscriptionViewList": "List",
		"subscriptionViewToolbarLabel": "Subscription view controls",
		"subtitleDownloadFailed": "Subtitle download failed",
		"subtitleDownloadTitle": "Download SRT (Astra Deck)",
		"switchLabelOff": "off",
		"switchLabelOn": "on",
		"takeoutDuplicatesTplOne": "{count} duplicate already existed.",
		"takeoutDuplicatesTplOther": "{count} duplicates already existed.",
		"takeoutImportedTplOne": "Imported {count} Takeout watch entry into local watch analytics.",
		"takeoutImportedTplOther": "Imported {count} Takeout watch entries into local watch analytics.",
		"takeoutNothingNew": "No new watch-history entries imported.",
		"takeoutSkippedTplOne": "{count} older entry was outside the {days}-day analytics window.",
		"takeoutSkippedTplOther": "{count} older entries were outside the {days}-day analytics window.",
		"thumbnailDownloadAria": "Download thumbnail",
		"thumbnailDownloadBusy": "Downloading…",
		"thumbnailDownloadDone": "Downloaded",
		"thumbnailDownloadDoneAria": "Thumbnail downloaded",
		"thumbnailDownloadFailed": "Thumbnail download failed. Check the browser download prompt and try again.",
		"thumbnailDownloadFailedAria": "Thumbnail download failed. Retry",
		"thumbnailDownloadLabel": "Thumbnail",
		"thumbnailDownloadRetry": "Retry",
		"timestampBookmarkAddedTpl": "Bookmarked at {time}",
		"timestampBookmarkAlreadyExists": "Bookmark already exists here",
		"timestampBookmarkRemovedTpl": "Removed bookmark at {time}",
		"timestampBookmarkRestoredTpl": "Restored bookmark at {time}",
		"timestampBookmarksAddNoteMeta": "Add a note to remember why it matters",
		"timestampBookmarksDeleteAriaTpl": "Delete bookmark at {time}",
		"timestampBookmarksEmptyCopy": "Use Save Current Time to pin a moment from this video and add notes you can revisit later.",
		"timestampBookmarksEmptyStatus": "Save important moments here so you can jump back without scrubbing.",
		"timestampBookmarksEmptyTitle": "No bookmarks yet",
		"timestampBookmarksEyebrow": "Jump Back In",
		"timestampBookmarksJumpAriaTpl": "Jump to {time}",
		"timestampBookmarksJumpLabel": "Jump to moment",
		"timestampBookmarksNoteAriaTpl": "Note for bookmark at {time}",
		"timestampBookmarksNoteLabel": "Note",
		"timestampBookmarksNotePlaceholder": "Add note…",
		"timestampBookmarksRegionAriaTpl": "{count} bookmarks for this video",
		"timestampBookmarksSaveCurrentTime": "Save Current Time",
		"timestampBookmarksSavedNoteMeta": "Saved note included",
		"timestampBookmarksSavedStatus": "Jump back to saved moments and keep quick notes beside each one.",
		"timestampBookmarksSavedTpl": "{count} Saved",
		"timestampHighlightExport": "Export Highlight Pack",
		"timestampHighlightExportAria": "Export this video’s highlights, notes, bookmarks, and summary",
		"timestampHighlightExportFailed": "Highlight export failed. Your saved data is unchanged.",
		"timestampHighlightExported": "Highlight pack exported as Markdown and JSON.",
		"timestampHighlightExporting": "Preparing highlight pack…",
		"timestampHighlightNoVideo": "No video is currently open.",
		"titleCaseKeep": "Keep original",
		"titleCaseLower": "lowercase",
		"titleCaseUpper": "UPPERCASE",
		"titleCaseWords": "Capitalize Each Word",
		"toastActionManage": "Manage",
		"toastActionOpen": "Open",
		"toastActionStop": "Stop",
		"toastActionUndo": "Undo",
		"toastAgeBypassNeedsAttention": "Age-restriction bypass couldn't handle this video. The diagnostic log has the details.",
		"toastAgeBypassed": "Age restriction bypassed",
		"toastAgeBypassStricterTier": "This video uses a stricter age check that the bypass can't get past, so YouTube's own prompt is back.",
		"toastAgeBypassNoEmbed": "This video's owner turned off playback on other sites, so the bypass can't open it.",
		"toastAlreadyPoppedOut": "The video is already popped out",
		"toastAutoDownloadStarted": "Auto-download started",
		"toastBadgeError": "Issue",
		"toastBadgeInfo": "Update",
		"toastBadgeNeutral": "Notice",
		"toastBadgeSuccess": "Done",
		"toastBadgeWarning": "Heads Up",
		"toastCaughtUpToLive": "Caught up to live. Speed is back to 1x.",
		"toastCookieHandoffDisclosure": "Authenticated download: only the required YouTube sign-in cookies are being sent to Astra Downloader on this device.",
		"toastCrashSafeMode": "Astra Deck crashed several times in a row and switched to safe mode. Check your settings or reset them.",
		"toastDiagnosticLogActive": "Diagnostic log is on. To share it, open the settings panel and use the bug button under the sidebar.",
		"toastDismissAria": "Dismiss notification",
		"toastDismissed": "Dismissed",
		"toastDlCmdCopied": "Fallback install command copied. Use it only if you cannot run the downloaded setup file.",
		"toastDlInProgress": "A download is already in progress.",
		"toastDlInstallPrompt": "Install Astra Downloader to enable downloads.",
		"toastDlPreparingAudio": "Preparing your audio download…",
		"toastDlPreparingVideo": "Preparing your video download…",
		"toastDlReady": "Astra Downloader is ready.",
		"toastDlRequestFailed": "Astra Downloader request failed.",
		"toastDlRunning": "Astra Downloader is running!",
		"toastDlStarted": "Astra Downloader started!",
		"toastDlStarting": "Starting Astra Downloader…",
		"toastDlStopped": "Astra Downloader stopped. Starting it again…",
		"toastDlTimedOut": "Astra Downloader took too long to answer. The download may already be queued, so check the downloader before trying again.",
		"toastFeedTriageApplied": "Feed Triage applied. Turn it off to restore your previous filter settings.",
		"toastFeedTriageOff": "Feed Triage is off. Your previous filter settings are back.",
		"toastFetchingCaptions": "Fetching captions…",
		"toastHandoffFailed": "Handoff failed. Check the diagnostic log.",
		"toastImportTooLargeTpl": "The import file is over the {size} MB limit.",
		"toastLoopCleared": "A-B loop cleared",
		"toastLoopPointATpl": "Loop point A set at {time}",
		"toastLoopPointBTpl": "Loop point B set at {time}",
		"toastLoopingTpl": "Looping {start} to {end}",
		"toastPipActive": "Picture-in-Picture is on",
		"toastPipUnsupported": "Picture-in-Picture isn't supported here",
		"toastPlaybackRecoveredTpl": "Playback recovered (attempt {attempt} of {max})",
		"toastPlaylistReversed": "Playlist reversed",
		"toastPromptCopiedTargetOpened": "Prompt copied and the chosen site opened",
		"toastSafeMode": "Safe mode: every feature is off. Run ytkit.unsafe() in the console to leave it.",
		"toastScreenshotCopyBlocked": "Screenshot saved. Copying it to the clipboard was blocked, but the PNG still downloaded.",
		"toastScreenshotCopyUnavailable": "Screenshot saved. Copying images to the clipboard isn't available here.",
		"toastScreenshotSavedCopied": "Screenshot saved and copied to the clipboard.",
		"toastSleepTimerElapsed": "Sleep timer is up. Playback paused.",
		"toastSpeedTpl": "Speed: {speed}x",
		"toastSponsorBlockOverridesReset": "This channel's SponsorBlock overrides are back to your global defaults.",
		"toastSrtDownloaded": "SRT downloaded",
		"toastStorageWriteFailed": "Astra Deck cannot save to this browser profile. Recent changes may be lost.",
		"toastStudyExportOne": "Exported {format} with {count} bookmark",
		"toastStudyExportOther": "Exported {format} with {count} bookmarks",
		"toastTitleStillLoading": "The video title is still loading. Try again in a moment.",
		"toastTranscriptIndexClearFailed": "Couldn't clear the transcript index. Try again.",
		"toastTranscriptIndexCleared": "Transcript index cleared.",
		"toastTranscriptIndexOff": "Transcript Search Index is off. Turn it on first.",
		"toastTranscriptIndexPaused": "Transcript indexing paused. It'll try again when you come back to this video.",
		"toastVideoPoppedOut": "Video popped out",
		"toggleRiskTooltip_api": "Talks to an external API server",
		"toggleRiskTooltip_experimental": "Experimental feature; behaviour may change",
		"toggleRiskTooltip_local_companion": "Talks to the local Astra Downloader (127.0.0.1)",
		"toggleRiskTooltip_store_risk": "Higher review-policy sensitivity. GitHub-full only.",
		"toggleStateOff": "Disabled",
		"toggleStateOffLower": "disabled",
		"toggleStateOn": "Enabled",
		"toggleStateOnLower": "enabled",
		"toggleStatusTpl": "{name} {state}.",
		"toggleUpdateFailTpl": "Couldn’t update {name}. Try again.",
		"transcriptAiHandoffLabel": "Send transcript to AI tool",
		"transcriptBatchAlreadyRunning": "Transcript batch already running",
		"transcriptBatchCancelled": "Transcript batch cancelled after navigation",
		"transcriptBatchCuesTplOne": "{count} cue",
		"transcriptBatchCuesTplOther": "{count} cues",
		"transcriptBatchExportedToastTpl": "Exported transcript study pack ({done}/{total} succeeded)",
		"transcriptBatchExportedTpl": "Exported {done}/{total}; failures are included in JSONL",
		"transcriptBatchFetchingTpl": "Fetching {current}/{total}; one recovery pass per video",
		"transcriptBatchNoVideos": "No visible videos found for transcript batch",
		"transcriptBatchQueueCapTpl": "Queue cap {count}, one recovery pass per video",
		"transcriptBatchQueuedTpl": "{count}/{max} queued; one recovery pass per video",
		"transcriptBatchSourceChannel": "Channel",
		"transcriptBatchSourceCurrent": "Now playing",
		"transcriptBatchSourcePlaylist": "Playlist",
		"transcriptBatchSourceRelated": "Related",
		"transcriptBatchSourceVisible": "On screen",
		"transcriptBatchSourceWatch": "Watch page",
		"transcriptBatchStateFailed": "failed",
		"transcriptBatchStatePending": "pending",
		"transcriptBatchStateRunning": "running",
		"transcriptBatchStateSuccess": "done",
		"transcriptBatchTitle": "Transcript study pack",
		"transcriptCaptions": "Captions",
		"transcriptCollapse": "Collapse",
		"transcriptCollapseAria": "Collapse transcript",
		"transcriptCopiedTpl": "{label} copied to clipboard",
		"transcriptCopyAiPrompt": "Copy AI Prompt",
		"transcriptCopyAiPromptTitle": "Copy a ready-to-paste summary prompt",
		"transcriptCopyFailedTpl": "Failed to copy {label}",
		"transcriptCopyText": "Copy Text",
		"transcriptCopyTextTitle": "Copy plain-text transcript to clipboard",
		"transcriptDownloadFailed": "Download failed",
		"transcriptDownloadSrt": "Download SRT",
		"transcriptDownloadSrtTitle": "Download SubRip subtitle file",
		"transcriptDownloadTxt": "Download TXT",
		"transcriptDownloadTxtTitle": "Download plain-text transcript",
		"transcriptDownloadedTpl": "Transcript downloaded! ({count} segments)",
		"transcriptEmptyHelp": "YouTube has a caption track for this video, but it doesn't have readable lines yet. Try again in a moment.",
		"transcriptEmptyMeta": "The caption track loaded, but no readable lines came back.",
		"transcriptEmptyTitle": "Transcript is empty",
		"transcriptExpand": "Expand",
		"transcriptExpandAria": "Expand transcript",
		"transcriptExportActionsAria": "Transcript export actions",
		"transcriptEyebrow": "Captions & Exports",
		"transcriptFetching": "Fetching transcript…",
		"transcriptFollow": "Back to current line",
		"transcriptIndexClear": "Clear local index",
		"transcriptIndexClearAria": "Clear local transcript index",
		"transcriptIndexClearConfirm": "Clear again to confirm",
		"transcriptIndexClearConfirmAria": "Confirm clearing the local transcript index",
		"transcriptIndexClearing": "Clearing…",
		"transcriptIndexCloseAria": "Close transcript search",
		"transcriptIndexInputAria": "Search transcript index",
		"transcriptIndexSearchButton": "Search transcripts",
		"transcriptIndexSearchLocal": "Search local transcript index",
		"transcriptIndexUsageFailed": "Could not measure the local index.",
		"transcriptIndexUsageLoading": "Measuring local index…",
		"transcriptIndexUsageTpl": "{count} of {maxCount} videos indexed, {size} of {budget}. Oldest entries are removed first.",
		"transcriptJumpAriaTpl": "Jump to {time} in the transcript",
		"transcriptLanguageUnknown": "language unknown",
		"transcriptLlmPrompt": "LLM prompt",
		"transcriptLoadFailed": "Failed to load transcript",
		"transcriptLoadingHelp": "Checking the available caption tracks for this video.",
		"transcriptLoadingMeta": "Looking for caption tracks and preparing export actions.",
		"transcriptLoadingTitle": "Loading transcript…",
		"transcriptMetaPanelTpl": "Loaded from {source} {age}; {language}.",
		"transcriptMetaRefreshedTpl": "Replaced an expired caption URL from {source}; fetched {age}; {language}.",
		"transcriptNoCaptions": "No Captions",
		"transcriptNoCaptionsHelp": "Try another video with captions enabled, or reopen this panel after captions finish loading.",
		"transcriptNoVideoId": "No video ID found",
		"transcriptPanelFallback": "Panel Fallback",
		"transcriptPreparingControls": "Preparing transcript controls for this video.",
		"transcriptQaAsk": "Ask",
		"transcriptQaButton": "Q&A",
		"transcriptQaButtonTitle": "Ask citation-backed questions about this video.",
		"transcriptQaChatFull": "This chat got too long for the on-device AI model, so it has forgotten your first questions.",
		"transcriptQaCitationLabel": "Transcript citation",
		"transcriptQaClose": "Close Transcript Q&A",
		"transcriptQaConfiguredUnavailable": "The configured provider lane is unavailable in this build or profile.",
		"transcriptQaDialogDescription": "Answers use selected transcript passages. Every displayed claim links to its supporting timestamp.",
		"transcriptQaDialogTitle": "Transcript Q&A",
		"transcriptQaFailed": "The transcript question could not be answered.",
		"transcriptQaFreshChat": "Start a fresh chat",
		"transcriptQaFreshReady": "Fresh chat started. Your saved answers are still below.",
		"transcriptQaLoadFailed": "The transcript could not be loaded.",
		"transcriptQaHistory": "Transcript Q&A history",
		"transcriptQaHistoryRestored": "Saved questions restored for this transcript and provider.",
		"transcriptQaLaneConfigured": "Configured provider",
		"transcriptQaLaneOnDevice": "On-device only",
		"transcriptQaLoading": "Loading transcript evidence…",
		"transcriptQaLocalUnavailable": "This browser has no on-device AI model. To ask anyway, set Transcript Q&A Provider to your own AI provider.",
		"transcriptQaNoAnswer": "The selected transcript passages do not support an answer.",
		"transcriptQaNoHistory": "No saved questions for this transcript yet.",
		"transcriptQaNoTranscript": "No transcript is available for this video.",
		"transcriptQaQuestionLabel": "Question",
		"transcriptQaQuestionPlaceholder": "Ask a question about this video…",
		"transcriptQaReady": "Ready for a transcript question.",
		"transcriptQaSaveFailed": "Saving the Q&A history failed. It may disappear after a reload.",
		"transcriptQaThinking": "Checking transcript evidence…",
		"transcriptReadProblem": "Astra Deck hit a problem while reading the transcript.",
		"transcriptRefreshedTrack": "Refreshed Track",
		"transcriptRetry": "Retry",
		"transcriptRetryableHelp": "YouTube may still be preparing the captions. Try again in a moment.",
		"transcriptSearchIndexPlaceholder": "Find phrases across every video you’ve visited…",
		"transcriptSearchNoMatchesTpl": "No transcripts matched \"{query}\".",
		"transcriptSearchStillIndexing": "The current video is still being indexed.",
		"transcriptShowOriginal": "Show Original",
		"transcriptSourceInnertube": "fresh YouTube player data",
		"transcriptSourcePanel": "the current YouTube transcript panel",
		"transcriptSourcePlayerGlobal": "the current page player data",
		"transcriptSourceUnknown": "YouTube captions",
		"transcriptSourceWatchPage": "a fresh YouTube watch page",
		"transcriptStoreChecking": "Checking the transcript store…",
		"transcriptStoreClearFailed": "The export was saved, but the store could not be cleared.",
		"transcriptStoreClearNow": "Clear the store",
		"transcriptStoreClearNowAria": "Clear the store, after checking the exported file",
		"transcriptStoreDamagedTplOne": "Transcript store: {size} across {count} video, {corrupt} of them unreadable.",
		"transcriptStoreDamagedTplOther": "Transcript store: {size} across {count} videos, {corrupt} of them unreadable.",
		"transcriptStoreEmpty": "Transcript store: empty.",
		"transcriptStoreExportFailed": "Could not export the transcript store. Nothing was cleared.",
		"transcriptStoreExportUnconfirmed": "Astra Deck can't confirm the export reached your downloads, so nothing was cleared yet. Check for astra-deck-transcripts-recovery.json, then press Clear the store.",
		"transcriptStoreFailed": "Transcript store: could not be measured.",
		"transcriptStoreNoTab": "Transcript store: open a YouTube tab to measure it.",
		"transcriptStoreOkTplOne": "Transcript store: {size} across {count} video.",
		"transcriptStoreOkTplOther": "Transcript store: {size} across {count} videos.",
		"transcriptStoreRecover": "Export and clear",
		"transcriptStoreRecoverAria": "Export the readable transcripts, then clear the damaged store",
		"transcriptStoreRecoveredTplOne": "Exported {count} readable transcript and cleared the store.",
		"transcriptStoreRecoveredTplOther": "Exported {count} readable transcripts and cleared the store.",
		"transcriptTimeUnknown": "at an unknown time",
		"transcriptTitle": "Transcript",
		"transcriptTranslate": "Translate",
		"transcriptTranslateTitle": "Translate transcript on-device using Chrome Translator API",
		"transcriptTranslateUnavailable": "Chrome Translator API not available in this browser",
		"transcriptTranslatedTpl": "Translated to {language}",
		"transcriptTranslating": "Translating…",
		"transcriptTranslationFailedTpl": "Translation failed: {error}",
		"transcriptUnavailable": "No transcript available for this video",
		"transcriptUnavailableLabel": "Unavailable",
		"transcriptUnavailableNow": "The transcript could not be fetched from YouTube right now.",
		"uiFontDefault": "YouTube default",
		"uiFontMono": "Monospace",
		"uiFontReadable": "High-legibility (dyslexia-friendly)",
		"uiFontSerif": "Serif",
		"uiFontSystem": "System UI",
		"uiStyleRounded": "Rounded (Default)",
		"uiStyleSquare": "Square",
		"ui_commentLikeBadge": "Like",
		"ui_commentLikeBadgeCountAriaTpl": "{label}. {count} likes",
		"ui_rydArchivedTpl": "Recorded in early 2022: {likes} likes, {dislikes} dislikes.",
		"ui_rydCachedTitleHoursTpl": "Cached dislike count from Return YouTube Dislike ({hours}h old).",
		"ui_rydCachedTitleRecent": "Cached dislike count from Return YouTube Dislike (<1h old).",
		"ui_rydCardRatioSuffix": "liked · estimated by Return YouTube Dislike",
		"ui_rydCountAriaTpl": "{count} estimated dislikes. {estimate}",
		"ui_rydEstimateDisclosure": "Return YouTube Dislike counts are estimates after YouTube removed public dislike totals; low-traffic videos can be less accurate.",
		"ui_rydEstimateShort": "est.",
		"ui_rydLiveTitleTpl": "Live dislike count from Return YouTube Dislike ({used}/{limit}/min used). {estimate}",
		"ui_rydOff": "RYD off",
		"ui_rydPaused": "RYD paused",
		"ui_rydPausedTitleTpl": "Return YouTube Dislike is paused. Rate limited at {used}/{limit} per minute. Resumes in {seconds}s.",
		"ui_rydRatioTitleTpl": "Like ratio uses estimated Return YouTube Dislike counts. {estimate}",
		"ui_rydRatioTpl": "{ratio}% liked",
		"ui_rydSampleTpl": "Estimated from {sample} recorded votes.",
		"ui_rydUnavailableTitle": "Return YouTube Dislike is unavailable. The API didn’t return a usable response, so check your network or try again later.",
		"undo": "Undo",
		"undoImportAria": "Restore data from the most recent Import",
		"undoImportBtn": "Undo Import",
		"undoResetAria": "Restore data from the most recent Reset",
		"undoResetBtn": "Undo Reset",
		"unknown": "Unknown",
		"updateCompanionAria": "Update Astra Downloader companion",
		"updateCompanionBtn": "Update Astra Downloader",
		"updateYtdlpAria": "Force yt-dlp self-update",
		"updateYtdlpBtn": "Update yt-dlp",
		"userscriptMenuAiKey": "AI provider key",
		"userscriptMenuDiagnostics": "Copy Astra Deck diagnostics",
		"userscriptMenuSettings": "Open Astra Deck settings",
		"videoFlipBoth": "Both",
		"videoFlipHorizontal": "Horizontal",
		"videoFlipNone": "None",
		"videoFlipVertical": "Vertical",
		"videoHiderAddAllowedChannelCopy": "Paste a channel URL, handle, or channel ID. Only channels in this list are filtered by allowlist mode; an empty list is safe and applies no channel filter.",
		"videoHiderAddAllowedChannelTitle": "Add Allowed Channel",
		"videoHiderAddAllowedVideoCopy": "Paste a YouTube URL or video ID to keep it visible even when a filter still matches.",
		"videoHiderAddAllowedVideoTitle": "Add Allowed Video",
		"videoHiderAddBlockedChannelCopy": "Paste a channel URL, handle, or channel ID to add it to the channel blocklist.",
		"videoHiderAddBlockedChannelTitle": "Add Blocked Channel",
		"videoHiderAddHiddenVideoCopy": "Paste a YouTube URL or video ID to add it directly to the hidden list.",
		"videoHiderAddHiddenVideoTitle": "Add Hidden Video",
		"videoHiderAddedAllowedVideoToast": "Video added to allowed list",
		"videoHiderAddedHiddenVideoToast": "Video added to hidden list",
		"videoHiderAiLabelDesc": "YouTube only shows its \"Made with AI\" label on the watch page, never on a card.",
		"videoHiderAiLabelTitle": "YouTube's AI label",
		"videoHiderAllowChannelButton": "Allow Channel",
		"videoHiderAllowRightClickBlockDesc": "Use right-click on the thumbnail X button to block the whole channel.",
		"videoHiderAllowRightClickBlockTitle": "Allow right-click channel blocking",
		"videoHiderAllowVideoButton": "Allow Video",
		"videoHiderAllowedChannelAddedToast": "{name} allowed",
		"videoHiderAllowedChannelCountTplOne": "{count} Allowed Channel",
		"videoHiderAllowedChannelCountTplOther": "{count} Allowed Channels",
		"videoHiderAllowedChannelLabel": "Allowed Channel",
		"videoHiderAllowedChannelToast": "Channel allowed: {name}",
		"videoHiderAllowedChannelsCountTpl": "{count} channels allowed",
		"videoHiderAllowedChannelsStatus": "Allowed",
		"videoHiderAllowedChannelsTab": "Allowed Channels",
		"videoHiderAllowedEmptyCopy": "Restore a hidden video while remembering restores is enabled to keep that video visible even when a keyword, duration, or channel rule still matches it.",
		"videoHiderAllowedEmptyEyebrow": "No Exceptions",
		"videoHiderAllowedEmptyTitle": "No allowed videos yet",
		"videoHiderAllowedProtectedTplOne": "{count} Allowed Video Protected From Filters",
		"videoHiderAllowedProtectedTplOther": "{count} Allowed Videos Protected From Filters",
		"videoHiderAllowedVideoPreviewAltTpl": "Preview thumbnail for allowed video {videoId}",
		"videoHiderAllowedVideoSummary": "Allowed by manual restore. Automatic filters skip this video while the exception remains.",
		"videoHiderAllowedVideosRestored": "Allowed videos restored",
		"videoHiderAllowedVideosTab": "Allowed Videos",
		"videoHiderAlreadyAllowedChannelToast": "{name} is already allowed",
		"videoHiderAlreadyAllowedVideoToast": "Video is already allowed",
		"videoHiderAlreadyBlockedChannelToast": "{name} is already blocked",
		"videoHiderAlreadyHiddenVideoToast": "Video is already hidden",
		"videoHiderBatchesSuffix": "batches",
		"videoHiderBlockChannelButton": "Block Channel",
		"videoHiderBlockedChannelAddedToast": "{name} blocked",
		"videoHiderBlockedChannelCountTplOne": "{count} Blocked Channel",
		"videoHiderBlockedChannelCountTplOther": "{count} Blocked Channels",
		"videoHiderBlockedChannelLabel": "Blocked Channel",
		"videoHiderBlockedChannelToast": "Blocked: {name}",
		"videoHiderBlockedChannelsStatus": "Blocked",
		"videoHiderBlockedChannelsTab": "Blocked Channels",
		"videoHiderBlurKeywordsCopy": "Matching videos stay in the feed, blurred until you hover or tab to them. Same format as the keyword filter.",
		"videoHiderBlurKeywordsLabel": "Blur instead of hide",
		"videoHiderChannelActionToggle": "Allow right-click channel actions",
		"videoHiderChannelActionToggleDesc": "Use right-click on the thumbnail X button to add the channel to the active channel list.",
		"videoHiderChannelAllowlistCopy": "Only channels in this list remain eligible for channel-based filtering. Remove an entry to let that channel pass the allowlist check again. Astra Deck matches the canonical channel ID first, then falls back to handle, vanity path, URL, and legacy ID.",
		"videoHiderChannelAllowlistEmptyCopy": "Add channels here or right-click the thumbnail X button to allow a channel. An empty allowlist is safe and applies no channel filter.",
		"videoHiderChannelAllowlistEmptyEyebrow": "Allowlist is empty",
		"videoHiderChannelAllowlistEmptyTitle": "No allowed channels yet",
		"videoHiderChannelAllowlistEyebrow": "Allowlist",
		"videoHiderChannelAllowlistPlaceholder": "https://youtube.com/@channel or @handle",
		"videoHiderChannelAllowlistToggle": "Use channel allowlist mode",
		"videoHiderChannelAllowlistToggleDesc": "Only channels in Allowed Channels are considered by channel filtering. An empty list is safe and applies no channel filter.",
		"videoHiderChannelBlockingDisabled": "Channel blocking is disabled",
		"videoHiderChannelBlocklistCopy": "Blocked channels stay hidden across supported feeds until you remove them here. Astra Deck matches the canonical channel ID first, then falls back to handle, vanity path, URL, and legacy ID.",
		"videoHiderChannelBlocklistEmptyCopy": "Right-click the thumbnail X button when you want to block a channel everywhere that Video Hider runs. Channel IDs are preferred, with handles and URLs kept as fallbacks.",
		"videoHiderChannelBlocklistEmptyEyebrow": "Channel Blocks",
		"videoHiderChannelBlocklistEmptyTitle": "No blocked channels yet",
		"videoHiderChannelBlocklistEyebrow": "Blocklist",
		"videoHiderChannelBlocklistPlaceholder": "https://youtube.com/@channel or @handle",
		"videoHiderChannelListCount": "{count} in Your List",
		"videoHiderChannelsRestored": "Channels restored",
		"videoHiderClearAllowedChannels": "Clear Allowed Channels",
		"videoHiderClearAllowedTpl": "Clear Allowed Videos ({count})",
		"videoHiderClearAllowedVideosTpl": "Cleared {count} allowed videos",
		"videoHiderClearBlockedChannels": "Unblock All Channels",
		"videoHiderClearBlockedChannelsTpl": "Unblock All Channels ({count})",
		"videoHiderClearHiddenEntriesTpl": "Cleared {count} hidden list entries",
		"videoHiderClearHiddenListTpl": "Clear Hidden List Only ({count})",
		"videoHiderClearedAllowedChannelsToast": "Cleared {count} allowed channels",
		"videoHiderConsecutiveBatchesDesc": "Lower values stop faster. Higher values allow more loading before the limiter steps in.",
		"videoHiderConsecutiveBatchesLabel": "Consecutive Hidden Batches",
		"videoHiderDaysSuffix": "days old",
		"videoHiderDurationFilterDesc": "Automatically hide videos shorter than your chosen minimum length.",
		"videoHiderDurationFilterTitle": "Duration Filter",
		"videoHiderEnableAria": "Enable Video Hider",
		"videoHiderExceptionsCopy": "Remove an exception to let automatic rules evaluate the video again, or hide it again to move it back to the hidden list.",
		"videoHiderExceptionsEyebrow": "Manual Exceptions",
		"videoHiderFeatureOff": "Feature Off",
		"videoHiderFeatureOn": "Feature On",
		"videoHiderFiltersLimitsTab": "Filters & Limits",
		"videoHiderHiddenEmptyCopy": "Use the X button on video thumbnails to hide items you do not want to see. Restored videos can be remembered in the allowed list so filters do not re-hide them.",
		"videoHiderHiddenEmptyEyebrow": "Nothing Hidden",
		"videoHiderHiddenEmptyTitle": "No hidden videos yet",
		"videoHiderHiddenListFullTpl": "Your hidden list is full ({count} videos), so the oldest hides are dropped to make room.",
		"videoHiderHiddenListRestored": "Hidden list restored",
		"videoHiderHiddenReadyTplOne": "{count} Hidden Video Ready to Review",
		"videoHiderHiddenReadyTplOther": "{count} Hidden Videos Ready to Review",
		"videoHiderHiddenReason": "Hidden by Video Hider: {reason}",
		"videoHiderHiddenToast": "Video hidden",
		"videoHiderHiddenVideoPreviewAltTpl": "Preview thumbnail for hidden video {videoId}",
		"videoHiderHiddenVideoSummary": "Hidden from recommendations until you restore it. Restoring can add an exception so automatic rules leave it visible.",
		"videoHiderHiddenVideosRestored": "Hidden videos restored",
		"videoHiderHiddenVideosTab": "Hidden Videos",
		"videoHiderHideAgain": "Hide Again",
		"videoHiderHideAllSweepingTpl": "Hidden {count} videos. Hiding the rest as they load.",
		"videoHiderHideAllowedVideoAriaTpl": "Hide allowed video {videoId} again",
		"videoHiderHideAutoDubbedDesc": "Hide cards labeled as dubbed, auto-dubbed, or alternate-audio videos.",
		"videoHiderHideAutoDubbedTitle": "Hide auto-dubbed videos",
		"videoHiderHideButtonAllowChannel": "Hide this video (right-click to allow channel)",
		"videoHiderHideButtonBlockChannel": "Hide this video (right-click to block channel)",
		"videoHiderHideLiveDesc": "Hide live-now cards and live recommendations when they appear in supported feeds.",
		"videoHiderHideLiveTitle": "Hide live streams",
		"videoHiderHideLowViewDesc": "Hide videos below the view-count threshold when YouTube exposes a view count on the card.",
		"videoHiderHideLowViewTitle": "Hide low-view videos",
		"videoHiderHideMixesDesc": "Hide radio-style mixes and auto-generated recommendation mixes.",
		"videoHiderHideMixesTitle": "Hide YouTube Mixes",
		"videoHiderHideMoviesDesc": "Hide rental, purchase, free-with-ads, and movie-labeled cards.",
		"videoHiderHideMoviesTitle": "Hide movies",
		"videoHiderHidePlaylistsDesc": "Hide playlist and multi-video cards from supported feed surfaces.",
		"videoHiderHidePlaylistsTitle": "Hide playlist cards",
		"videoHiderHideUpcomingDesc": "Hide scheduled, upcoming, and reminder-driven video cards.",
		"videoHiderHideUpcomingTitle": "Hide upcoming premieres",
		"videoHiderHideVideoButton": "Hide Video",
		"videoHiderHideVideoNamedTpl": "Hide video: {title}",
		"videoHiderImportedRuleChannelField": "Channel rule",
		"videoHiderImportedRuleKeyword": "Keyword",
		"videoHiderImportedRuleRegex": "Regex",
		"videoHiderImportedRuleRemove": "Remove",
		"videoHiderImportedRuleRemoveAriaTpl": "Remove rule {rule}",
		"videoHiderImportedRuleTitleField": "Title rule",
		"videoHiderImportedRulesClearTpl": "Clear Imported Rules ({count})",
		"videoHiderImportedRulesClearedTpl": "Cleared imported rules ({count})",
		"videoHiderImportedRulesCopy": "Rules from a BlockTube or ChannelSieve import. Each one checks only the title or only the channel name.",
		"videoHiderImportedRulesEmpty": "Title and channel rules from a BlockTube or ChannelSieve import show up here.",
		"videoHiderImportedRulesRestored": "Imported rules restored",
		"videoHiderImportedRulesSaveFailed": "That change wasn't saved. Try again.",
		"videoHiderImportedRulesTitle": "Imported Title and Channel Rules",
		"videoHiderInputAges": "upload ages",
		"videoHiderInputDurations": "durations",
		"videoHiderInputPairTpl": "{first} or {second}",
		"videoHiderInputTrioTpl": "{first}, {second} or {third}",
		"videoHiderInputViews": "view counts",
		"videoHiderInputsUnreadableTpl": "Can't read {inputs} on this page's cards, so the filters that need them aren't hiding anything.",
		"videoHiderInvalidChannelInput": "Enter a valid YouTube channel URL, handle, or channel ID.",
		"videoHiderInvalidVideoInput": "Enter a valid YouTube video URL or 11-character video ID.",
		"videoHiderKeywordHintAllow": "!keyword always allows matches",
		"videoHiderKeywordHintHide": "keyword hides matches",
		"videoHiderKeywordHintRegex": "/pattern/i runs a regex rule",
		"videoHiderKeywordRulesTab": "Keyword Rules",
		"videoHiderKeywordStatusEmpty": "Empty",
		"videoHiderKeywordStatusLive": "Live",
		"videoHiderKeywordsPlaceholder": "reaction, unboxing, prank, shorts…",
		"videoHiderKeywordsRulesCopy": "Separate entries with commas. Rules apply immediately after you update this field.",
		"videoHiderKeywordsRulesLabel": "Keywords & Rules",
		"videoHiderKeywordsRulesSectionCopy": "Hide videos by title or channel text. Add comma-separated keywords, use ! to always allow a match, or start with / for regex.",
		"videoHiderLoadLimiterAria": "Enable subscription load limiter",
		"videoHiderLoadLimiterDesc": "Recommended if you hide a lot of subscription feed content.",
		"videoHiderLoadLimiterLabel": "Enable Load Limiter",
		"videoHiderLocalHeuristicsDesc": "Optional, card-local checks for explicit synthetic narration, aging low-view uploads, and unusually high upload cadence. No network or crowd database is used.",
		"videoHiderLocalHeuristicsTitle": "Local low-signal heuristics",
		"videoHiderLowViewThresholdDesc": "Videos below this view count are hidden only when low-view filtering is enabled.",
		"videoHiderLowViewThresholdLabel": "Low-View Threshold",
		"videoHiderMarkWatched": "Mark as watched",
		"videoHiderMarkWatchedNamedTpl": "Mark as watched: {title}",
		"videoHiderMarkWatchedToggle": "Show mark-as-watched button",
		"videoHiderMarkWatchedToggleDesc": "Add a per-card control that marks a video watched locally. Marked cards dim, or hide when Remove hidden cards is enabled.",
		"videoHiderMarkedWatched": "Marked as watched",
		"videoHiderMinimumDurationDesc": "Use 0 to disable this rule.",
		"videoHiderMinimumDurationLabel": "Minimum Duration",
		"videoHiderMinutesSuffix": "minutes",
		"videoHiderMissingHiddenVideoToast": "Video was not in the hidden list",
		"videoHiderMovedHiddenVideoToast": "Video moved from hidden to allowed",
		"videoHiderNoVisibleVideos": "No visible videos to hide",
		"videoHiderOpenAllowedVideoAriaTpl": "Open allowed video {videoId} on YouTube",
		"videoHiderOpenChannel": "Open Channel",
		"videoHiderOpenHiddenVideoAriaTpl": "Open hidden video {videoId} on YouTube",
		"videoHiderOpenOnYouTube": "Open on YouTube",
		"videoHiderPaneDescription": "Review hidden videos, manage channel lists, and tune automatic filters without leaving the page.",
		"videoHiderPreviewUnavailable": "Preview unavailable",
		"videoHiderQuickActionsAria": "Video Hider quick actions",
		"videoHiderReasonAutoDubbed": "the auto-dubbed filter",
		"videoHiderReasonBlockedChannel": "a blocked channel rule",
		"videoHiderReasonBlockedChannelNamedTpl": "a blocked channel rule ({channel})",
		"videoHiderReasonChannelNotAllowed": "your channel allowlist",
		"videoHiderReasonChannelNotAllowedNamedTpl": "your channel allowlist ({channel})",
		"videoHiderReasonDuration": "the minimum-duration rule",
		"videoHiderReasonKeyword": "a keyword rule",
		"videoHiderReasonLive": "the live-stream filter",
		"videoHiderReasonLowSignal": "the low-signal view/age filter",
		"videoHiderReasonLowView": "the low-view filter",
		"videoHiderReasonMadeWithAi": "YouTube's \"Made with AI\" label",
		"videoHiderReasonManual": "your saved hidden list",
		"videoHiderReasonMarkedWatched": "your local watched marker",
		"videoHiderReasonMix": "the YouTube Mix filter",
		"videoHiderReasonMovie": "the movie filter",
		"videoHiderReasonPassedOver": "you passed it over on earlier visits",
		"videoHiderReasonPlaylist": "the playlist filter",
		"videoHiderReasonPredicate": "your advanced local rule",
		"videoHiderReasonSubscribed": "the rule that keeps your subscribed channels off Home",
		"videoHiderReasonSyntheticDisclosed": "YouTube's own altered-or-synthetic disclosure",
		"videoHiderReasonSyntheticNarration": "the synthetic-narration marker filter",
		"videoHiderReasonUpcoming": "the upcoming-premiere filter",
		"videoHiderReasonUploadCadence": "the upload-cadence filter",
		"videoHiderReasonWatchedRatio": "the watched-ratio filter",
		"videoHiderRememberRestoredDesc": "Keep restored videos visible by adding them to Allowed Videos, even when another rule still matches.",
		"videoHiderRememberRestoredTitle": "Remember restored videos",
		"videoHiderRemoveAllowedChannel": "Remove from Allowlist",
		"videoHiderRemoveAllowedVideoAriaTpl": "Remove allowed-video exception for {videoId}",
		"videoHiderRemoveException": "Remove Exception",
		"videoHiderRemoveFromList": "Remove From List",
		"videoHiderRemoveHiddenCardsDesc": "When enabled, matching videos are removed from the feed DOM instead of only being hidden with CSS.",
		"videoHiderRemoveHiddenCardsTitle": "Remove hidden cards automatically",
		"videoHiderRemoveHiddenVideoAriaTpl": "Remove hidden video {videoId} from the hidden list without adding an exception",
		"videoHiderRemovePage": "Remove Hidden Videos On This Page",
		"videoHiderRemovePageNone": "No hidden videos to remove from this page",
		"videoHiderRemovePageTpl": "Remove {count} hidden videos from this page",
		"videoHiderRemovedHiddenVideoToast": "Video removed from hidden list",
		"videoHiderRemovedPageTpl": "Removed {count} hidden videos from this page",
		"videoHiderRestoreAllTpl": "Restore & Allow All Hidden Videos ({count})",
		"videoHiderRestoreAllow": "Restore & Allow",
		"videoHiderRestoreHiddenVideoAriaTpl": "Restore hidden video {videoId} and add an allowed-video exception",
		"videoHiderRestoreHiddenVideosTpl": "Restored {count} hidden videos",
		"videoHiderRestorePageNone": "No hidden videos on this page",
		"videoHiderRestorePageTitle": "Restore hidden videos on this page",
		"videoHiderRestorePageTpl": "Restore {count} hidden videos on this page",
		"videoHiderRestoredAllVideos": "Restored all videos",
		"videoHiderReviewCopy": "Restore one item at a time, remove an entry from the list without creating an exception, or reset the whole list if you want YouTube recommendations to start fresh again.",
		"videoHiderReviewEyebrow": "Restore & Review",
		"videoHiderRuleGuardTpl": "Video Hider filters matched {count} of {total} cards, so they were left visible.",
		"videoHiderScopeChannelsDesc": "Apply your filter rules on channel pages. Videos you hid yourself still show on their own channel.",
		"videoHiderScopeChannelsTitle": "Channel pages",
		"videoHiderScopeHomeDesc": "Hide matches on the YouTube home feed.",
		"videoHiderScopeHomeTitle": "Home",
		"videoHiderScopeOtherDesc": "Keep Video Hider active on miscellaneous browse surfaces.",
		"videoHiderScopeOtherTitle": "Other YouTube surfaces",
		"videoHiderScopeSearchDesc": "Apply video and channel rules on search result pages.",
		"videoHiderScopeSearchTitle": "Search results",
		"videoHiderScopeSubscriptionsDesc": "Hide matches and show bulk controls on the subscriptions feed.",
		"videoHiderScopeSubscriptionsTitle": "Subscriptions",
		"videoHiderScopeWatchDesc": "Apply rules to recommendations beside and below the player.",
		"videoHiderScopeWatchTitle": "Watch pages",
		"videoHiderShowFilterReasonDesc": "Show a small note beside every card Astra Deck hides, whether it came from Video Hider, Hide Collaborations, Hide planned livestreams, or Remove Shorts. The note names the feature and the rule that matched.",
		"videoHiderShowFilterReasonTitle": "Explain hidden cards",
		"videoHiderShowMoreTpl": "Show More ({shown} of {total} shown)",
		"videoHiderShowThumbnailHideButtonDesc": "Display the X button on supported video thumbnails for one-click hiding.",
		"videoHiderShowThumbnailHideButtonTitle": "Show thumbnail hide button",
		"videoHiderSubsGuard": "Subscriptions Guard",
		"videoHiderSubsKeepPaused": "Keep Paused",
		"videoHiderSubsLoadChipTitle": "Subscriptions Paused",
		"videoHiderSubsLoadControlsAria": "Open subscription load controls",
		"videoHiderSubsLoadPaused": "Subscription Feed Paused",
		"videoHiderSubsLoadSummaryTpl": "{hidden} hidden of {loaded} scanned",
		"videoHiderSubsPauseReasonTpl": "{percent} of scanned videos were hidden, so Astra Deck paused auto-loading before the feed churned through more empty batches.",
		"videoHiderSubsResume": "Resume",
		"videoHiderSubsResumeLoading": "Resume Loading",
		"videoHiderSubsReviewFilters": "Review Filters",
		"videoHiderSubsScannedStat": "Scanned",
		"videoHiderSubsStreakStat": "Streak",
		"videoHiderSubscriptionLoadLimiterDesc": "Stop endless loading on Subscriptions when too many consecutive batches are fully hidden.",
		"videoHiderSubscriptionLoadLimiterTitle": "Subscription Load Limiter",
		"videoHiderTabsAria": "Video Hider Sections",
		"videoHiderUnblockChannel": "Unblock",
		"videoHiderUnblockChannelAriaTpl": "Unblock channel {channelName}",
		"videoHiderUnblockedChannelsTpl": "Unblocked {count} channels",
		"videoHiderUndoAll": "Undo All",
		"videoHiderUnmarkWatched": "Unmark as watched",
		"videoHiderUnmarkWatchedNamedTpl": "Unmark as watched: {title}",
		"videoHiderUnmarkedWatched": "Watched mark removed",
		"videoHiderUploadsPerDaySuffix": "uploads/day",
		"videoHiderVideoIdLabel": "Video ID",
		"videoHiderVideoUrlPlaceholder": "https://youtube.com/watch?v=...",
		"videoHiderViewsSuffix": "views",
		"videoHiderWatchedRatioDesc": "Use 0 to disable. Cards with a resume bar at or above this percent are hidden.",
		"videoHiderWatchedRatioLabel": "Hide Watched Ratio",
		"videoHiderWatchedRatioSuffix": "% watched",
		"videoInsightsCategory": "Category",
		"videoInsightsChannelId": "Channel ID",
		"videoInsightsLoading": "Loading video details…",
		"videoInsightsNoTags": "No tags published",
		"videoInsightsSourceCache": "Cached YouTube details",
		"videoInsightsSourceDegraded": "From this page. YouTube lookup unavailable.",
		"videoInsightsSourceNetwork": "Refreshed from YouTube",
		"videoInsightsSourcePage": "From this page",
		"videoInsightsSourceThrottled": "From this page. YouTube lookup paused.",
		"videoInsightsTags": "Tags",
		"videoInsightsTitle": "Video insights",
		"videoInsightsUnavailable": "Not provided",
		"videoInsightsUnchecked": "Not checked",
		"videoInsightsUploaded": "Uploaded",
		"videoLoopButtonDockNote": "While Astra Player Dock is on, it hides this button. Use the dock's Repeat button instead.",
		"videoLoopToggleTitle": "Toggle Loop",
		"videoNotesDelete": "Delete",
		"videoNotesDeleteAria": "Delete the note for this video",
		"videoNotesEmpty": "No note saved for this video.",
		"videoNotesEmptyCopy": "Start typing below to save a note for this video.",
		"videoNotesEmptyTitle": "No note yet",
		"videoNotesExport": "Export Notes",
		"videoNotesExportAria": "Export all video notes",
		"videoNotesExportEmpty": "No video notes to export.",
		"videoNotesExportedTpl": "Exported {count} video notes",
		"videoNotesEyebrow": "Local Notes",
		"videoNotesIdUnavailable": "Video ID unavailable",
		"videoNotesInputAria": "Notes for this video",
		"videoNotesPlaceholder": "Write notes for this video…",
		"videoNotesRegionAria": "Per-video notes",
		"videoNotesRemoved": "Removed video note",
		"videoNotesRestored": "Video note restored",
		"videoNotesSaveFailed": "Couldn’t save. Storage is full or unavailable.",
		"videoNotesSaved": "Saved locally.",
		"videoNotesSavedUnderTpl": "Saved under {videoId}",
		"videoNotesSaving": "Saving…",
		"videoNotesTitle": "Video Notes",
		"videoRotation0": "0° (normal)",
		"videoRotation180": "180° (flip)",
		"videoRotation270": "270° (90° counter-clockwise)",
		"videoRotation90": "90° clockwise",
		"videosPerRowDynamic": "Dynamic",
		"visualFiltersButtonTitle": "Visual Filters (Astra Deck)",
		"visualFiltersTitle": "Visual Filters",
		"volumeWheelHint": "Scroll to change volume",
		"watchFeedAddButton": "Add to Watch Feed",
		"watchFeedAddCurrent": "Add this video to Watch Feed",
		"watchFeedAddVideoTpl": "Add {title} to Watch Feed",
		"watchFeedAdded": "Added to Watch Feed",
		"watchFeedAddedButton": "In Watch Feed",
		"watchFeedAlreadyAdded": "Already in Watch Feed",
		"watchFeedFullTpl": "Watch Feed is full ({count})",
		"watchFeedImportFullTpl": "Watch Feed import: {added} added, {duplicates} already present, {full} left out because the feed holds {count}",
		"watchFeedImportInvalid": "Import failed: not a valid Watch Feed JSON file",
		"watchFeedImportResultTpl": "Watch Feed import: {added} added, {duplicates} already present",
		"watchFeedMoveDownTpl": "Move down: {title}",
		"watchFeedMoveUpTpl": "Move up: {title}",
		"watchFeedOpenAriaOne": "Open Watch Feed ({count} video)",
		"watchFeedOpenAriaOther": "Open Watch Feed ({count} videos)",
		"watchFeedPillTpl": "Watch Feed · {count}",
		"watchFeedPlayingNow": "Playing now",
		"watchFeedRemoveCurrent": "Remove this video from Watch Feed",
		"watchFeedRemoveTpl": "Remove from Watch Feed: {title}",
		"watchFeedRemoveVideoTpl": "Remove {title} from Watch Feed",
		"watchFeedRemoved": "Removed from Watch Feed",
		"watchFeedRowTooltipTpl": "{title} by {channel}",
		"watchLaterNotInMenu": "Couldn’t find Watch Later in this menu. Try the native Save action on this card.",
		"watchLaterNothingToRemove": "Nothing to remove",
		"watchLaterQuickFailed": "Could not save to Watch Later",
		"watchLaterQuickSave": "Save to Watch Later",
		"watchLaterQuickSaved": "Saved to Watch Later",
		"watchLaterQuickSaving": "Saving to Watch Later…",
		"watchLaterRemoveFailedOne": "Couldn’t remove {count} video. YouTube’s menu item wasn’t found.",
		"watchLaterRemoveFailedOther": "Couldn’t remove {count} videos. YouTube’s menu item wasn’t found.",
		"watchLaterRemoveWatched": "Remove Watched",
		"watchLaterRemoveWatchedAria": "Remove all watched videos from Watch Later",
		"watchLaterRemovedAll": "Removed {count} ✓",
		"watchLaterRemovedPartial": "Removed {removed} of {total}",
		"watchLaterRemovingProgress": "Removing {current} / {total}…",
		"watchLaterSaveManually": "Open More actions on this card to save it manually.",
		"watchLaterScanning": "Scanning…",
		"watchLayoutFlagsTextFormat": "Use flag names made of letters, numbers and _. Put \"-\" in front to leave one on.",
		"watchTimeReset": "Reset totals",
		"watchTimeResetDone": "Watch time reset",
		"watchTimeWeek": "Last 7 days",
		"watchedVideosDim": "Dim (50% opacity)",
		"watchedVideosHide": "Fully Hidden",
		"welcomeBody": "This version has a few tools the browser stores don't allow. You can change this later with GitHub-Full Profile in the Settings overview.",
		"welcomeDefaultsBody": "Astra Deck is already working. Here's what's on, and you can turn any of it off in Settings.",
		"welcomeDismiss": "Close",
		"welcomeDismissAria": "Close the welcome card",
		"welcomeNext": "Next",
		"welcomeOnAi": "Hides YouTube's AI buttons, summaries and panels.",
		"welcomeOnComments": "Opens long comments, hides pinned ones and tidies live chat.",
		"welcomeOnDownloads": "Adds a download button and a right-click download menu.",
		"welcomeOnFeeds": "Keeps games, news, playlists, shops and members-only videos out of your feeds.",
		"welcomeOnFixes": "Checks a list on GitHub for features a YouTube change has broken, and pauses them.",
		"welcomeOnLayout": "Tidies the layout: channels open on Videos, titles show in full, and shared links lose their tracking.",
		"welcomeOnQuality": "Plays every video at its best quality.",
		"welcomeOnShorts": "Hides Shorts, and opens Shorts links in the normal player.",
		"welcomeOnSkips": "Skips sponsors, intros and other filler that viewers have marked in a video.",
		"welcomeOnTitles": "Swaps clickbait titles and thumbnails for ones viewers wrote.",
		"welcomeOnTools": "Adds ways to hide a video or channel, queue videos and sort a channel by length.",
		"welcomeOnWatch": "Clears promotions, end screens, hashtags and spare buttons off the watch page.",
		"welcomePresetAstraLookDesc": "Square corners, no sidebar, denser grids, a restyled watch page, and Theater Split.",
		"welcomePresetAstraLookTitle": "Astra Look",
		"welcomePresetBody": "How do you use YouTube? A preset turns on at once, and pressing it again puts your settings back.",
		"welcomePresetFocusDesc": "Reduce Shorts, related videos, infinite scroll, autoplay, and session drift.",
		"welcomePresetFocusTitle": "Focus",
		"welcomePresetGroupAria": "Pick a usage preset",
		"welcomePresetPowerDesc": "Persistent speed, A-B loop, stats overlay, PiP, and focused mode.",
		"welcomePresetPowerTitle": "Power User",
		"welcomePresetPrivacyDesc": "Clean URLs, hide Shorts, block infinite scroll, and keep AI summaries off.",
		"welcomePresetPrivacyTitle": "Privacy",
		"welcomePresetResearcherDesc": "Transcripts, bookmarks, watch time, summaries, and comment search.",
		"welcomePresetResearcherTitle": "Researcher",
		"welcomePresetSkip": "Skip and configure manually",
		"welcomeProfileFullDesc": "Adds Cobalt downloads, your own CSS, opening videos in VLC or mpv, and AI summaries with your own key.",
		"welcomeProfileFullTitle": "With extra tools",
		"welcomeProfileGroupAria": "Choose whether to turn on the extra tools",
		"welcomeProfileRecommended": "Recommended",
		"welcomeProfileSafeDesc": "Leaves the extra tools off.",
		"welcomeProfileSafeTitle": "Standard",
		"welcomeProfileSkip": "Skip this step",
		"welcomeTitle": "Welcome to Astra Deck",
		"whaCloseAria": "Close watch time dashboard",
		"whaEmptyCopy": "Turn on Watch Time Tracker in Astra Deck settings, then watch a video. Your last 30 days appear here, and the data never leaves this device.",
		"whaEmptyTitle": "No watch time tracked yet",
		"whaOpenButton": "📊 Watch Stats",
		"whaStatActiveDays": "Active days",
		"whaStatAllTime": "All time",
		"whaStatDailyAvg": "Daily avg",
		"whaStatTotal": "Total (30d)",
		"whaTitle": "Watch Time, Last 30 Days",
		"whatsNewDetailFromTpl": "Updated to v{version} (from v{previous}). See what changed.",
		"whatsNewDetailTpl": "Updated to v{version}. See what changed.",
		"whatsNewDismiss": "Dismiss",
		"whatsNewDismissAria": "Dismiss",
		"whatsNewOpen": "Read changelog",
		"whatsNewTitle": "Updated",
		"wlwbAgeAria": "Minimum video age in days",
		"wlwbAgeDaysTpl": "{days}d",
		"wlwbAgeLoading": "Loading upload dates…",
		"wlwbAgePlaceholder": "Older than days…",
		"wlwbAgeUnavailableTplOne": "{count} loaded row has no readable upload age and is excluded from age filtering.",
		"wlwbAgeUnavailableTplOther": "{count} loaded rows have no readable upload age and are excluded from age filtering.",
		"wlwbChannelAria": "Channel name filter",
		"wlwbChannelPlaceholder": "Channel contains…",
		"wlwbCloseAria": "Close workbench",
		"wlwbDurationMaxAria": "Maximum duration in minutes",
		"wlwbDurationMaxPlaceholder": "Duration ≤ minutes…",
		"wlwbDurationMinAria": "Minimum duration in minutes",
		"wlwbDurationMinPlaceholder": "Duration ≥ minutes…",
		"wlwbEmptyCopy": "Clear a filter or scroll Watch Later to load more videos.",
		"wlwbEmptyTitle": "No videos in this view",
		"wlwbExportCsv": "Export CSV",
		"wlwbExportJson": "Export JSON",
		"wlwbExportedToastTpl": "Exported {count} loaded Watch Later entries",
		"wlwbLogEmpty": "Removal log is empty",
		"wlwbNoMatches": "No matching rows to remove",
		"wlwbNothingToUndo": "No removed Watch Later videos are waiting for Undo.",
		"wlwbOpenAria": "Open the Watch Later workbench",
		"wlwbOpenBtn": "Workbench",
		"wlwbPanelAria": "Watch Later workbench",
		"wlwbRecoveryEmpty": "No removed videos are waiting for recovery.",
		"wlwbRecoveryStatusTplOne": "{count} removed video is available to restore.",
		"wlwbRecoveryStatusTplOther": "{count} removed videos are available to restore.",
		"wlwbRecoveryTitle": "Undo recovery",
		"wlwbRemovalLogBtn": "Removal log",
		"wlwbRemoveMatchedTpl": "Remove matched (max {limit}/run)",
		"wlwbRemovedRemainingTpl": "{count} still match, so run it again",
		"wlwbRemovedToastTplOne": "Removed {count} video{remaining}. Recovery list is in the removal log.",
		"wlwbRemovedToastTplOther": "Removed {count} videos{remaining}. Recovery list is in the removal log.",
		"wlwbRemovingTpl": "Removing {current} / {total}…",
		"wlwbRestoreFailedTpl": "Could not restore {title}: {error}",
		"wlwbRestoredBatchTplOne": "Restored {restored} of {total} removed video to Watch Later.",
		"wlwbRestoredBatchTplOther": "Restored {restored} of {total} removed videos to Watch Later.",
		"wlwbRestoredItemTpl": "Restored {title} to Watch Later",
		"wlwbRowMetaTpl": "{percent}% · {duration} · {age}",
		"wlwbRowTitleTpl": "{title} by {channel} ({percent}% watched)",
		"wlwbSortAria": "Preview sort order",
		"wlwbSortLongest": "Longest first",
		"wlwbSortPlaylist": "Playlist order",
		"wlwbSortShortest": "Shortest first",
		"wlwbSortTitle": "Title A to Z",
		"wlwbStateAny": "Any watched state",
		"wlwbStateInProgress": "In progress",
		"wlwbStateUnwatched": "Unwatched",
		"wlwbStateWatched": "Watched (90%+)",
		"wlwbStatusTpl": "{matched} of {loaded} loaded videos match. Scroll the playlist to load more rows before running.",
		"wlwbTitleAria": "Title filter",
		"wlwbTitlePlaceholder": "Title contains…",
		"wlwbUndoAll": "Undo all",
		"wlwbUndoItem": "Undo",
		"wlwbUnknownAge": "age ?",
		"wlwbUnknownDuration": "duration ?",
		"wlwbWatchedAria": "Minimum watched percent filter",
		"wlwbWatchedPlaceholder": "Watched ≥ % (e.g. 90)",
		"wlwbWatchedStateAria": "Watched state filter",
		"workspaceEyebrow": "Settings workspace",
		"workspaceSupport": "Quick toggles save immediately and sync to YouTube.",
		"workspaceTitle": "Controls and backups",
		"youtubeStateResetToast": "YouTube state cleared ({count}). Use Undo in Astra Deck before closing this tab.",
		"youtubeStateRestoreToast": "YouTube state restored ({count}). Reload the page to apply it.",
		"zapConfidenceBroad": "Matches this element anywhere it appears",
		"zapConfidenceHigh": "Scoped to one page section",
		"zapHiddenNote": "Hidden by an element rule you made.",
		"zapNoRules": "No rules yet.",
		"zapPaneDesc": "Hide a shelf, panel, or promo by clicking it. Rules are built from YouTube’s own element names, so they keep working after a redesign.",
		"zapPaneTitle": "Element Zapper",
		"zapPickCancel": "Cancel",
		"zapPickHint": "Click a shelf, panel, or promo to hide it. Press Escape to cancel.",
		"zapPickHintKeys": "Or press the arrow keys to move through the page and Enter to choose.",
		"zapPickStart": "Pick an element to hide",
		"zapRefuseOwnUi": "That is part of Astra Deck.",
		"zapRefusePlayer": "The player is off limits. Hiding part of it breaks playback.",
		"zapRefusePlaylist": "Playlist items are off limits. Hiding one renumbers the list.",
		"zapRefuseTooBroad": "That is the whole page, not an element on it.",
		"zapRefuseUnknown": "Nothing here can be turned into a durable rule.",
		"zapRefuseVideoCard": "That is a single video. Use Video Hider to hide videos and channels.",
		"zapRuleAdded": "Element hidden. The rule is saved.",
		"zapRuleDuplicate": "A rule for that element already exists.",
		"zapRuleRemove": "Remove",
		"zapRuleRemoveAriaTpl": "Remove the rule for {selector}",
		"zapRuleToggleAriaTpl": "Apply the rule for {selector}",
		"downloadChoicesGrantDenied": "Not allowed. Downloads keep the default format and quality.",
		"downloadChoicesGrantDetail": "Firefox asks before Astra Downloader gets the format and quality you saved. While this is off, downloads use MP4 or MP3 at the best quality.",
		"downloadChoicesGrantNeeded": "Your saved download format and quality stay on this device until you turn on Send download settings in the toolbar popup.",
		"downloadChoicesGrantOn": "Astra Downloader now gets your saved format and quality.",
		"downloadChoicesGrantTitle": "Send download settings",
		"rssFeedNoShortsLabel": "RSS, no Shorts",
		"rssFeedNoShortsTitle": "RSS feed of this channel's videos without Shorts"
	}
};

// Astra Deck userscript host.
//
// The userscript runs the extension's own code. sync-userscript.js packs the
// extension sources into @require libraries that only REGISTER each file as a
// function; this host decides what runs where and when, the way the manifest
// does for the extension:
//
//   document-start  early.css, then core/bridge-token.js, in the sandbox
//                   the MAIN-world scripts, injected into the page
//                   background.js, in the sandbox under its own scope
//   document-idle   the ISOLATED runtime, in the manifest's order
//   live_chat frame the live-chat content group, and nothing else
//
// Every chrome.* call the extension makes lands on an adapter built here from
// GM_* grants. The adapter lives in the userscript sandbox only: the page can
// never reach it, and nothing privileged is ever handed to the MAIN world.
(function astraDeckUserscriptHost(BUILD) {
    'use strict';

    const HOST_GLOBAL = globalThis;
    const HOST_WINDOW = typeof window !== 'undefined' ? window : HOST_GLOBAL;
    const HOST_SELF = typeof self !== 'undefined' ? self : HOST_WINDOW;
    const LOG_PREFIX = '[Astra Deck userscript]';
    const REGISTRY_KEY = '__astraDeckUserscriptModules';
    const STATE_KEY = '__astraDeckUserscript';
    const INTERNAL_PREFIX = '__astraDeck.';
    const JOURNAL_KEY = INTERNAL_PREFIX + 'journal';
    const INSTALLED_VERSION_KEY = INTERNAL_PREFIX + 'installedVersion';
    const RUNTIME_ID = BUILD.runtimeId;
    const PACKAGE_BASE_URL = 'https://' + RUNTIME_ID + '.userscript.invalid/';
    const TAB_ID = 1 + Math.floor(Math.random() * 2147483000);
    const INSTANCE_TOKEN = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const nativeFetch = typeof HOST_GLOBAL.fetch === 'function' ? HOST_GLOBAL.fetch.bind(HOST_GLOBAL) : null;
    // A manager can't block a request before it's sent the way the extension's
    // declarativeNetRequest ruleset does, so the userscript states the narrower
    // contract it does keep: ad shells hidden from document-start.
    const AD_CONTRACT_ATTRIBUTE = 'data-ytkit-userscript-ad-contract';
    const AD_CONTRACT = 'document-start-shells-only';

    const hostState = {
        version: BUILD.version,
        route: 'pending',
        manager: describeManager(),
        phase: 'starting',
        startedAt: Date.now(),
        errors: []
    };
    HOST_GLOBAL[STATE_KEY] = hostState;

    function describeManager() {
        try {
            if (typeof GM_info === 'object' && GM_info) {
                return String(GM_info.scriptHandler || 'unknown') + ' ' + String(GM_info.version || '');
            }
        } catch (_) {
            // reason: GM_info is informational only
        }
        return 'unknown';
    }

    // The manager's own private-window flag: true, false, or null when it
    // doesn't report one. It fills chrome.extension.inIncognitoContext and the
    // sender tab's incognito field so the shared code takes the same private
    // path it does in the extension. null reads as unknown there, which keeps
    // automatic records in memory and sends background fetches anonymously.
    const INCOGNITO = (() => {
        try {
            if (typeof GM_info === 'object' && GM_info && typeof GM_info.isIncognito === 'boolean') {
                return GM_info.isIncognito;
            }
        } catch (_) {
            // reason: an unreadable GM_info is the same as no flag
        }
        return null;
    })();

    function recordError(stage, error) {
        const message = String(error?.message || error || 'unknown error').slice(0, 400);
        hostState.errors.push({ stage, message, at: Date.now() });
        if (hostState.errors.length > 50) hostState.errors.shift();
        try {
            console.error(LOG_PREFIX + ' ' + stage + ' failed:', error);
        } catch (_) {
            // reason: console may be unavailable in exotic sandboxes
        }
    }

    // ── Route ────────────────────────────────────────────────────────────────
    // Mirrors the manifest: the main groups run in the top frame of a YouTube
    // page, the live-chat group runs in every live_chat document (the iframe
    // and the pop-out window), and every other frame gets nothing.
    function classifyRoute() {
        const hostname = String(location.hostname || '').toLowerCase();
        const pathname = String(location.pathname || '');
        if (/^(m|music|studio)\.youtube\.com$/.test(hostname)) return 'skip';
        const youtube = hostname === 'youtube.com' || hostname.endsWith('.youtube.com');
        if (youtube && pathname.startsWith('/live_chat')) return 'live-chat';
        let top = true;
        try {
            top = HOST_WINDOW.top === HOST_WINDOW.self;
        } catch (_) {
            top = false;
        }
        return top ? 'main' : 'skip';
    }

    const route = classifyRoute();
    hostState.route = route;
    if (route === 'skip') {
        hostState.phase = 'skipped';
        return;
    }

    // Only the modules the host can't boot without. Between releases this
    // file on main can be newer than the release libraries it pins, and a
    // feature module they don't carry yet is skipped and recorded by the
    // runtime instead (failedFeatureModules), not fatal for the whole script.
    const registry = HOST_GLOBAL[REGISTRY_KEY];
    hostState.missingOptionalModules = (BUILD.optionalModules || [])
        .filter((path) => typeof registry?.[path] !== 'function');
    const missingModules = BUILD.requiredModules.filter((path) => typeof registry?.[path] !== 'function');
    if (missingModules.length) {
        hostState.phase = 'failed';
        recordError('library check', new Error('The Astra Deck libraries did not load (missing '
            + missingModules.slice(0, 3).join(', ') + (missingModules.length > 3 ? ', ...' : '')
            + '). Reinstall the userscript or check that cdn.jsdelivr.net is reachable.'));
        return;
    }

    // ── Small helpers ────────────────────────────────────────────────────────
    function cloneJson(value) {
        if (value === undefined) return undefined;
        return JSON.parse(JSON.stringify(value));
    }

    function sameJson(left, right) {
        return JSON.stringify(left) === JSON.stringify(right);
    }

    function later(run) {
        Promise.resolve().then(run).catch((error) => recordError('deferred task', error));
    }

    function createEvent(label) {
        const listeners = new Set();
        return {
            addListener(listener) {
                if (typeof listener === 'function') listeners.add(listener);
            },
            removeListener(listener) {
                listeners.delete(listener);
            },
            hasListener(listener) {
                return listeners.has(listener);
            },
            hasListeners() {
                return listeners.size > 0;
            },
            dispatch(...args) {
                for (const listener of [...listeners]) {
                    try {
                        listener(...args);
                    } catch (error) {
                        recordError(label + ' listener', error);
                    }
                }
            },
            listeners() {
                return [...listeners];
            }
        };
    }

    // chrome.runtime.lastError is only meaningful inside a callback, exactly
    // as in the browser: it is set for the duration of the call and cleared.
    let activeLastError = null;

    function invokeCallback(callback, value, error) {
        activeLastError = error ? { message: String(error?.message || error) } : null;
        try {
            callback(value);
        } catch (callbackError) {
            recordError('api callback', callbackError);
        } finally {
            activeLastError = null;
        }
    }

    // Every method accepts a trailing callback (Chrome style) and otherwise
    // returns a promise (Firefox and MV3 style), and results always arrive
    // asynchronously, as they do from a real extension API.
    function apiMethod(implementation) {
        return function adaptedApiMethod(...args) {
            let callback = null;
            if (args.length && typeof args[args.length - 1] === 'function') callback = args.pop();
            let result;
            try {
                result = Promise.resolve(implementation(...args));
            } catch (error) {
                result = Promise.reject(error);
            }
            if (!callback) return result;
            result.then(
                (value) => invokeCallback(callback, value, null),
                (error) => invokeCallback(callback, undefined, error)
            );
            return undefined;
        };
    }

    function gm(name) {
        // Each grant is read by its literal name: a manager exposes only the
        // grants the header declares, as free identifiers in the sandbox.
        try {
            switch (name) {
                case 'getValue': return typeof GM_getValue === 'function' ? GM_getValue : null;
                case 'setValue': return typeof GM_setValue === 'function' ? GM_setValue : null;
                case 'deleteValue': return typeof GM_deleteValue === 'function' ? GM_deleteValue : null;
                case 'listValues': return typeof GM_listValues === 'function' ? GM_listValues : null;
                case 'addValueChangeListener': return typeof GM_addValueChangeListener === 'function' ? GM_addValueChangeListener : null;
                case 'addStyle': return typeof GM_addStyle === 'function' ? GM_addStyle : null;
                case 'addElement': return typeof GM_addElement === 'function' ? GM_addElement : null;
                case 'xmlhttpRequest': return typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null;
                case 'download': return typeof GM_download === 'function' ? GM_download : null;
                case 'openInTab': return typeof GM_openInTab === 'function' ? GM_openInTab : null;
                case 'registerMenuCommand': return typeof GM_registerMenuCommand === 'function' ? GM_registerMenuCommand : null;
                case 'setClipboard': return typeof GM_setClipboard === 'function' ? GM_setClipboard : null;
                case 'getResourceText': return typeof GM_getResourceText === 'function' ? GM_getResourceText : null;
                case 'cookie': return (typeof GM_cookie === 'object' || typeof GM_cookie === 'function') && GM_cookie ? GM_cookie : null;
                default: return null;
            }
        } catch (_) {
            return null;
        }
    }

    const GM_API = {
        getValue: gm('getValue'),
        setValue: gm('setValue'),
        deleteValue: gm('deleteValue'),
        listValues: gm('listValues'),
        addValueChangeListener: gm('addValueChangeListener'),
        addStyle: gm('addStyle'),
        addElement: gm('addElement'),
        xmlhttpRequest: gm('xmlhttpRequest'),
        download: gm('download'),
        openInTab: gm('openInTab'),
        registerMenuCommand: gm('registerMenuCommand'),
        setClipboard: gm('setClipboard'),
        getResourceText: gm('getResourceText'),
        cookie: gm('cookie')
    };

    // ── storage ──────────────────────────────────────────────────────────────
    // storage.local maps key for key onto GM values, the same keys the old
    // hand-written userscript used, so an existing install keeps its settings,
    // hidden videos, bookmarks and caches with no migration step. Other tabs
    // hear about a write through one journal key, because a GM value listener
    // has to name the key it watches.
    const storageChanged = createEvent('storage.onChanged');
    const contentStorageChanged = createEvent('content storage.onChanged');
    const localChanged = createEvent('storage.local.onChanged');
    const sessionChanged = createEvent('storage.session.onChanged');
    const lastKnownLocal = new Map();

    function normalizeKeyQuery(keys) {
        if (keys === null || keys === undefined) return { all: true, names: [], defaults: {} };
        if (typeof keys === 'string') return { all: false, names: [keys], defaults: {} };
        if (Array.isArray(keys)) return { all: false, names: keys.map(String), defaults: {} };
        if (typeof keys === 'object') return { all: false, names: Object.keys(keys), defaults: keys };
        throw new TypeError('storage.get: invalid keys argument');
    }

    // A macrotask, so the write's own promise settles first, as in Chrome.
    function emitStorageChange(changes, areaName) {
        if (!Object.keys(changes).length) return;
        setTimeout(() => {
            storageChanged.dispatch(cloneJson(changes), areaName);
            (areaName === 'local' ? localChanged : sessionChanged).dispatch(cloneJson(changes));
            if (areaName === 'local') contentStorageChanged.dispatch(cloneJson(changes), areaName);
        }, 0);
    }

    function isReservedStorageKey(key) {
        const name = String(key);
        return name.startsWith(INTERNAL_PREFIX) || name.startsWith(CREDENTIAL_PREFIX);
    }

    function localKeys() {
        const list = GM_API.listValues ? GM_API.listValues() : [];
        return (Array.isArray(list) ? list : []).filter((key) => !isReservedStorageKey(key));
    }

    const NO_VALUE = Symbol('no value');

    function readLocal(key) {
        const value = GM_API.getValue(key, NO_VALUE);
        if (value === NO_VALUE || value === undefined) {
            lastKnownLocal.delete(key);
            return NO_VALUE;
        }
        lastKnownLocal.set(key, cloneJson(value));
        return value;
    }

    function publishJournal(keys) {
        if (!keys.length) return;
        try {
            GM_API.setValue(JOURNAL_KEY, { source: INSTANCE_TOKEN, keys, at: Date.now(), nonce: Math.random() });
        } catch (error) {
            recordError('storage journal', error);
        }
    }

    const localArea = {
        QUOTA_BYTES: 1073741824,
        onChanged: localChanged,
        get: apiMethod((keys) => {
            const query = normalizeKeyQuery(keys);
            const names = query.all
                ? localKeys()
                : query.names.filter((key) => !isReservedStorageKey(key));
            const out = {};
            for (const key of names) {
                const value = readLocal(key);
                if (value !== NO_VALUE) out[key] = cloneJson(value);
                else if (Object.hasOwn(query.defaults, key)) out[key] = cloneJson(query.defaults[key]);
            }
            return out;
        }),
        getKeys: apiMethod(() => localKeys()),
        set: apiMethod((items) => {
            if (!items || typeof items !== 'object') throw new TypeError('storage.set: items must be an object');
            const staged = [];
            for (const [key, raw] of Object.entries(items)) {
                if (isReservedStorageKey(key)) continue;
                if (raw === undefined || typeof raw === 'function') continue;
                const next = cloneJson(raw);
                const previous = readLocal(key);
                if (previous !== NO_VALUE && sameJson(previous, next)) continue;
                staged.push({ key, next, previous });
            }
            const written = [];
            const changes = {};
            try {
                for (const entry of staged) {
                    GM_API.setValue(entry.key, entry.next);
                    written.push(entry);
                    lastKnownLocal.set(entry.key, cloneJson(entry.next));
                    changes[entry.key] = entry.previous === NO_VALUE
                        ? { newValue: entry.next }
                        : { oldValue: cloneJson(entry.previous), newValue: entry.next };
                }
            } catch (error) {
                for (let i = written.length - 1; i >= 0; i -= 1) {
                    const entry = written[i];
                    try {
                        if (entry.previous === NO_VALUE) {
                            GM_API.deleteValue(entry.key);
                            lastKnownLocal.delete(entry.key);
                        } else {
                            const restored = cloneJson(entry.previous);
                            GM_API.setValue(entry.key, restored);
                            lastKnownLocal.set(entry.key, cloneJson(restored));
                        }
                    } catch (_) {
                        // reason: best-effort rollback of earlier keys after storage write error
                    }
                }
                throw error;
            }
            publishJournal(Object.keys(changes));
            emitStorageChange(changes, 'local');
        }),
        remove: apiMethod((keys) => {
            const names = (typeof keys === 'string' ? [keys] : (Array.isArray(keys) ? keys.map(String) : []))
                .filter((key) => !isReservedStorageKey(key));
            const changes = {};
            for (const key of names) {
                const previous = readLocal(key);
                if (previous === NO_VALUE) continue;
                GM_API.deleteValue(key);
                lastKnownLocal.delete(key);
                changes[key] = { oldValue: cloneJson(previous) };
            }
            publishJournal(Object.keys(changes));
            emitStorageChange(changes, 'local');
        }),
        clear: apiMethod(() => {
            const changes = {};
            for (const key of localKeys()) {
                const previous = readLocal(key);
                GM_API.deleteValue(key);
                lastKnownLocal.delete(key);
                if (previous !== NO_VALUE) changes[key] = { oldValue: cloneJson(previous) };
            }
            publishJournal(Object.keys(changes));
            emitStorageChange(changes, 'local');
        }),
        getBytesInUse: apiMethod((keys) => {
            const query = normalizeKeyQuery(keys);
            const names = query.all
                ? localKeys()
                : query.names.filter((key) => !isReservedStorageKey(key));
            let total = 0;
            for (const key of names) {
                const value = readLocal(key);
                if (value !== NO_VALUE) total += key.length + JSON.stringify(value).length;
            }
            return total;
        }),
        setAccessLevel: apiMethod(() => undefined)
    };

    if (GM_API.addValueChangeListener) {
        try {
            GM_API.addValueChangeListener(JOURNAL_KEY, (_name, _oldValue, entry, remote) => {
                if (!remote || !entry || entry.source === INSTANCE_TOKEN || !Array.isArray(entry.keys)) return;
                const changes = {};
                for (const key of entry.keys) {
                    if (typeof key !== 'string' || key.startsWith(INTERNAL_PREFIX)) continue;
                    const hadPrevious = lastKnownLocal.has(key);
                    const previous = lastKnownLocal.get(key);
                    const current = readLocal(key);
                    if (current === NO_VALUE) {
                        if (hadPrevious) changes[key] = { oldValue: previous };
                    } else if (!hadPrevious || !sameJson(previous, current)) {
                        changes[key] = hadPrevious
                            ? { oldValue: previous, newValue: cloneJson(current) }
                            : { newValue: cloneJson(current) };
                    }
                }
                emitStorageChange(changes, 'local');
            });
        } catch (error) {
            recordError('cross-tab storage listener', error);
        }
    }

    // storage.session lives as long as the tab, the closest a userscript gets
    // to a browser session. It is shared by this tab's content and background.
    const sessionValues = new Map();
    const sessionArea = {
        QUOTA_BYTES: 10485760,
        onChanged: sessionChanged,
        get: apiMethod((keys) => {
            const query = normalizeKeyQuery(keys);
            const names = query.all ? [...sessionValues.keys()] : query.names;
            const out = {};
            for (const key of names) {
                if (sessionValues.has(key)) out[key] = cloneJson(sessionValues.get(key));
                else if (Object.hasOwn(query.defaults, key)) out[key] = cloneJson(query.defaults[key]);
            }
            return out;
        }),
        getKeys: apiMethod(() => [...sessionValues.keys()]),
        set: apiMethod((items) => {
            if (!items || typeof items !== 'object') throw new TypeError('storage.set: items must be an object');
            const changes = {};
            for (const [key, raw] of Object.entries(items)) {
                if (raw === undefined || typeof raw === 'function') continue;
                const next = cloneJson(raw);
                const had = sessionValues.has(key);
                const previous = sessionValues.get(key);
                if (had && sameJson(previous, next)) continue;
                sessionValues.set(key, next);
                changes[key] = had ? { oldValue: cloneJson(previous), newValue: cloneJson(next) } : { newValue: cloneJson(next) };
            }
            emitStorageChange(changes, 'session');
        }),
        remove: apiMethod((keys) => {
            const names = typeof keys === 'string' ? [keys] : (Array.isArray(keys) ? keys.map(String) : []);
            const changes = {};
            for (const key of names) {
                if (!sessionValues.has(key)) continue;
                changes[key] = { oldValue: cloneJson(sessionValues.get(key)) };
                sessionValues.delete(key);
            }
            emitStorageChange(changes, 'session');
        }),
        clear: apiMethod(() => {
            const changes = {};
            for (const [key, value] of sessionValues) changes[key] = { oldValue: cloneJson(value) };
            sessionValues.clear();
            emitStorageChange(changes, 'session');
        }),
        getBytesInUse: apiMethod(() => {
            let total = 0;
            for (const [key, value] of sessionValues) total += key.length + JSON.stringify(value).length;
            return total;
        }),
        setAccessLevel: apiMethod(() => undefined)
    };

    const storageApi = {
        local: localArea,
        session: sessionArea,
        onChanged: storageChanged
    };

    // Chrome keeps storage.session away from content scripts unless the worker
    // opens it up, and the AI credential vault caches keys there.
    const contentStorageApi = {
        local: localArea,
        onChanged: contentStorageChanged
    };

    // ── i18n ─────────────────────────────────────────────────────────────────
    // English ships inside the main file so every label resolves even if a
    // locale resource failed to download; the others arrive as @resource
    // files. Lookup is case-insensitive and falls back to English per key,
    // as chrome.i18n does.
    const RTL_LOCALES = new Set(['ar', 'fa', 'he', 'ur']);
    const localeCache = new Map();

    function lowerKeyMap(flat) {
        const map = new Map();
        for (const [key, message] of Object.entries(flat || {})) map.set(key.toLowerCase(), message);
        return map;
    }

    function readBundledLocale(locale) {
        if (localeCache.has(locale)) return localeCache.get(locale);
        let flat = null;
        if (locale === BUILD.defaultLocale) {
            flat = BUILD.messages;
        } else if (BUILD.locales.includes(locale) && GM_API.getResourceText) {
            try {
                const text = GM_API.getResourceText(BUILD.localeResourcePrefix + locale);
                if (text) {
                    flat = {};
                    for (const [key, entry] of Object.entries(JSON.parse(text))) {
                        if (entry && typeof entry.message === 'string') flat[key] = entry.message;
                    }
                }
            } catch (error) {
                recordError('locale ' + locale, error);
            }
        }
        localeCache.set(locale, flat);
        return flat;
    }

    function resolveUiLocale() {
        const requested = String((HOST_GLOBAL.navigator && HOST_GLOBAL.navigator.language) || BUILD.defaultLocale);
        const tag = requested.replace(/-/g, '_');
        const exact = BUILD.locales.find((locale) => locale.toLowerCase() === tag.toLowerCase());
        if (exact) return exact;
        const base = tag.split('_')[0].toLowerCase();
        return BUILD.locales.find((locale) => locale.toLowerCase() === base) || BUILD.defaultLocale;
    }

    const uiLocale = resolveUiLocale();
    let activeMessages = null;
    let fallbackMessages = null;

    function messageTables() {
        if (!fallbackMessages) fallbackMessages = lowerKeyMap(readBundledLocale(BUILD.defaultLocale));
        if (!activeMessages) {
            const flat = uiLocale === BUILD.defaultLocale ? null : readBundledLocale(uiLocale);
            activeMessages = flat ? lowerKeyMap(flat) : fallbackMessages;
        }
        return [activeMessages, fallbackMessages];
    }

    function predefinedMessage(name) {
        const rtl = RTL_LOCALES.has(uiLocale.split('_')[0]);
        switch (name) {
            case '@@extension_id': return RUNTIME_ID;
            case '@@ui_locale': return uiLocale;
            case '@@bidi_dir': return rtl ? 'rtl' : 'ltr';
            case '@@bidi_reversed_dir': return rtl ? 'ltr' : 'rtl';
            case '@@bidi_start_edge': return rtl ? 'right' : 'left';
            case '@@bidi_end_edge': return rtl ? 'left' : 'right';
            default: return null;
        }
    }

    function getMessage(name, substitutions) {
        const key = String(name ?? '');
        const predefined = predefinedMessage(key.toLowerCase());
        if (predefined !== null) return predefined;
        const [active, fallback] = messageTables();
        const lower = key.toLowerCase();
        const template = active.has(lower) ? active.get(lower) : fallback.get(lower);
        if (typeof template !== 'string') return '';
        const values = substitutions === undefined || substitutions === null
            ? []
            : (Array.isArray(substitutions) ? substitutions : [substitutions]).map((value) => String(value));
        return template.replace(/\$(\$|[1-9])/g, (match, token) => (token === '$' ? '$' : (values[Number(token) - 1] ?? '')));
    }

    const i18nApi = {
        getMessage,
        getUILanguage: () => uiLocale.replace(/_/g, '-'),
        getAcceptLanguages: apiMethod(() => Array.from(HOST_GLOBAL.navigator?.languages || [uiLocale.replace(/_/g, '-')])),
        detectLanguage: apiMethod(() => ({ isReliable: false, languages: [] }))
    };

    // ── Packaged resources ───────────────────────────────────────────────────
    // runtime.getURL() hands out data: URLs for the small bundled images and a
    // private .invalid address for everything else. The content fetch below
    // answers those addresses from the bundle (locale files included), so the
    // extension's own `fetch(chrome.runtime.getURL(...))` works unchanged.
    function packagePath(path) {
        return String(path ?? '').replace(/^\/+/, '');
    }

    function getURL(path) {
        const relative = packagePath(path);
        if (Object.hasOwn(BUILD.assets, relative)) return BUILD.assets[relative];
        return PACKAGE_BASE_URL + relative;
    }

    function packagedResponse(relative) {
        const localeMatch = /^_locales\/([A-Za-z_]+)\/messages\.json$/.exec(relative);
        if (localeMatch) {
            const flat = readBundledLocale(localeMatch[1]);
            if (flat) {
                const body = {};
                for (const [key, message] of Object.entries(flat)) body[key] = { message };
                return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
            }
        }
        return new Response('Not found', { status: 404, statusText: 'Not Found' });
    }

    function requestUrlOf(input) {
        if (typeof input === 'string') return input;
        if (input && typeof input.url === 'string') return input.url;
        return String(input);
    }

    function contentFetch(input, init) {
        const url = requestUrlOf(input);
        if (url.startsWith(PACKAGE_BASE_URL)) {
            return Promise.resolve(packagedResponse(url.slice(PACKAGE_BASE_URL.length).split(/[?#]/)[0]));
        }
        if (!nativeFetch) return Promise.reject(new TypeError('fetch is unavailable'));
        return nativeFetch(input, init);
    }

    // ── Background fetch ─────────────────────────────────────────────────────
    // The service worker fetches cross-origin under host permissions. Here the
    // same calls go through GM_xmlhttpRequest (bounded by @connect) and come
    // back as real Response objects, so the worker's streaming size caps,
    // header checks and redirect refusal all run exactly as written.
    const NULL_BODY_STATUSES = new Set([101, 103, 204, 205, 304]);

    function headersToObject(headers) {
        const out = {};
        if (!headers) return out;
        if (typeof headers.forEach === 'function' && !Array.isArray(headers)) {
            headers.forEach((value, key) => { out[key] = value; });
            return out;
        }
        const entries = Array.isArray(headers) ? headers : Object.entries(headers);
        for (const [key, value] of entries) out[String(key)] = String(value);
        return out;
    }

    function parseResponseHeaders(raw) {
        const headers = new Headers();
        for (const line of String(raw || '').split(/\r?\n/)) {
            const at = line.indexOf(':');
            if (at <= 0) continue;
            try {
                headers.append(line.slice(0, at).trim(), line.slice(at + 1).trim());
            } catch (_) {
                // reason: a header the Fetch API refuses is dropped, as a browser would
            }
        }
        return headers;
    }

    function abortError(signal) {
        const reason = signal?.reason;
        if (reason instanceof Error) return reason;
        try {
            return new DOMException('The operation was aborted.', 'AbortError');
        } catch (_) {
            const error = new Error('The operation was aborted.');
            error.name = 'AbortError';
            return error;
        }
    }

    function sameOriginAsPage(url) {
        try {
            return new URL(url).origin === location.origin;
        } catch (_) {
            return false;
        }
    }

    function normalizedUrl(url) {
        try {
            return new URL(url).href;
        } catch (_) {
            return String(url);
        }
    }

    function backgroundFetch(input, init = {}) {
        const request = typeof Request === 'function' && input instanceof Request ? input : null;
        const url = normalizedUrl(new URL(requestUrlOf(input), location.href).href);
        if (url.startsWith(PACKAGE_BASE_URL)) return contentFetch(url, init);
        // The page's own origin needs no grant and keeps real streaming.
        if (sameOriginAsPage(url) && nativeFetch) return nativeFetch(input, init);
        if (!GM_API.xmlhttpRequest) return Promise.reject(new TypeError('Failed to fetch: GM_xmlhttpRequest is not granted'));

        return new Promise((resolve, reject) => {
            const signal = init.signal || request?.signal || null;
            if (signal?.aborted) {
                reject(abortError(signal));
                return;
            }
            const method = String(init.method || request?.method || 'GET').toUpperCase();
            const headers = headersToObject(init.headers || request?.headers);
            let data = init.body;
            if (typeof URLSearchParams === 'function' && data instanceof URLSearchParams) {
                if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) {
                    headers['content-type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
                }
                data = data.toString();
            }
            const redirectMode = init.redirect || request?.redirect || 'follow';
            let settled = false;
            let handle = null;
            const finish = (settle, value) => {
                if (settled) return;
                settled = true;
                if (signal) signal.removeEventListener('abort', onAbort);
                settle(value);
            };
            const onAbort = () => {
                try {
                    handle?.abort?.();
                } catch (_) {
                    // reason: the request may already have finished
                }
                finish(reject, abortError(signal));
            };
            if (signal) signal.addEventListener('abort', onAbort, { once: true });

            const details = {
                method,
                url,
                headers,
                responseType: 'arraybuffer',
                anonymous: (init.credentials || request?.credentials) === 'omit',
                onload(result) {
                    const status = Number(result?.status) || 0;
                    if (status < 200 || status > 599) {
                        finish(reject, new TypeError('Failed to fetch'));
                        return;
                    }
                    const finalUrl = result.finalUrl ? normalizedUrl(result.finalUrl) : url;
                    const redirected = finalUrl !== url;
                    if (redirected && redirectMode === 'error') {
                        finish(reject, new TypeError('Failed to fetch: redirect refused'));
                        return;
                    }
                    let response;
                    try {
                        // A redirect under 'manual' is reported as an opaque
                        // redirect for the requested address, matching the Fetch
                        // spec (only actual 3xx redirect statuses, never 304).
                        const isManualRedirect = redirectMode === 'manual'
                            && (redirected || status === 301 || status === 302 || status === 303 || status === 307 || status === 308);
                        if (isManualRedirect) {
                            response = new Response(null, { status: 200, statusText: '' });
                            Object.defineProperties(response, {
                                status: { value: 0 },
                                statusText: { value: '' },
                                ok: { value: false },
                                url: { value: url },
                                redirected: { value: false },
                                type: { value: 'opaqueredirect' }
                            });
                        } else {
                            const body = NULL_BODY_STATUSES.has(status) || method === 'HEAD'
                                ? null
                                : (result.response ?? null);
                            response = new Response(body, {
                                status,
                                statusText: String(result.statusText || ''),
                                headers: parseResponseHeaders(result.responseHeaders)
                            });
                            Object.defineProperties(response, {
                                url: { value: finalUrl },
                                redirected: { value: redirected && redirectMode === 'follow' },
                                type: { value: 'basic' }
                            });
                        }
                    } catch (error) {
                        finish(reject, error);
                        return;
                    }
                    finish(resolve, response);
                },
                onerror() {
                    finish(reject, new TypeError('Failed to fetch'));
                },
                ontimeout() {
                    finish(reject, new TypeError('Failed to fetch: timed out'));
                },
                onabort() {
                    finish(reject, abortError(signal));
                }
            };
            if (redirectMode === 'manual' || redirectMode === 'error') details.redirect = redirectMode;
            if (data !== undefined && data !== null && method !== 'GET' && method !== 'HEAD') details.data = data;
            try {
                handle = GM_API.xmlhttpRequest(details);
            } catch (error) {
                finish(reject, error);
            }
        });
    }

    // ── runtime messaging ────────────────────────────────────────────────────
    const contentOnMessage = createEvent('content runtime.onMessage');
    const backgroundOnMessage = createEvent('background runtime.onMessage');

    function pageSender() {
        return {
            id: RUNTIME_ID,
            url: location.href,
            origin: location.origin,
            frameId: 0,
            documentLifecycle: 'active',
            tab: currentTab()
        };
    }

    function extensionSender() {
        return { id: RUNTIME_ID, url: PACKAGE_BASE_URL + '_generated_background_page.html', origin: PACKAGE_BASE_URL.slice(0, -1) };
    }

    function currentTab() {
        return {
            id: TAB_ID,
            index: 0,
            windowId: 1,
            active: true,
            highlighted: true,
            incognito: INCOGNITO,
            pinned: false,
            url: location.href,
            title: document.title || ''
        };
    }

    function deliverMessage(event, message, sender) {
        return new Promise((resolve, reject) => {
            let payload;
            try {
                payload = cloneJson(message);
            } catch (error) {
                reject(new Error('Could not serialize message: ' + (error?.message || error)));
                return;
            }
            later(() => {
                const listeners = event.listeners();
                if (!listeners.length) {
                    reject(new Error('Could not establish connection. Receiving end does not exist.'));
                    return;
                }
                let settled = false;
                let keepOpen = false;
                const sendResponse = (value) => {
                    if (settled) return;
                    settled = true;
                    try {
                        resolve(cloneJson(value));
                    } catch (error) {
                        reject(error);
                    }
                };
                for (const listener of listeners) {
                    let result;
                    try {
                        result = listener(payload, sender, sendResponse);
                    } catch (error) {
                        recordError('onMessage listener', error);
                        continue;
                    }
                    if (result === true) {
                        keepOpen = true;
                    } else if (result && typeof result.then === 'function') {
                        keepOpen = true;
                        result.then((value) => sendResponse(value), (error) => {
                            if (settled) return;
                            settled = true;
                            reject(error instanceof Error ? error : new Error(String(error)));
                        });
                    }
                }
                if (!settled && !keepOpen) {
                    settled = true;
                    resolve(undefined);
                }
            });
        });
    }

    function sendMessageArgs(args) {
        // sendMessage(message) or sendMessage(extensionId, message, options)
        if (typeof args[0] === 'string' && args.length >= 2) return args[1];
        return args[0];
    }

    // ── alarms (background) ──────────────────────────────────────────────────
    const onAlarm = createEvent('alarms.onAlarm');
    const alarms = new Map();
    const MAX_TIMER_MS = 2147483000;

    function snapshotAlarm(alarm) {
        const out = { name: alarm.name, scheduledTime: alarm.scheduledTime };
        if (alarm.periodInMinutes) out.periodInMinutes = alarm.periodInMinutes;
        return out;
    }

    function armAlarm(alarm) {
        clearTimeout(alarm.timer);
        const wait = Math.max(0, alarm.scheduledTime - Date.now());
        alarm.timer = setTimeout(() => {
            if (alarms.get(alarm.name) !== alarm) return;
            if (Date.now() + 5 < alarm.scheduledTime) {
                armAlarm(alarm);
                return;
            }
            const fired = snapshotAlarm(alarm);
            if (alarm.periodInMinutes) {
                alarm.scheduledTime = Date.now() + alarm.periodInMinutes * 60000;
                armAlarm(alarm);
            } else {
                alarms.delete(alarm.name);
            }
            onAlarm.dispatch(fired);
        }, Math.min(wait, MAX_TIMER_MS));
    }

    const alarmsApi = {
        onAlarm,
        create: apiMethod((nameOrInfo, maybeInfo) => {
            const name = typeof nameOrInfo === 'string' ? nameOrInfo : '';
            const info = (typeof nameOrInfo === 'string' ? maybeInfo : nameOrInfo) || {};
            const period = Number(info.periodInMinutes) > 0 ? Number(info.periodInMinutes) : 0;
            let when = Number(info.when);
            if (!Number.isFinite(when)) {
                const delay = Number(info.delayInMinutes) > 0 ? Number(info.delayInMinutes) : period;
                when = Date.now() + delay * 60000;
            }
            const existing = alarms.get(name);
            if (existing) clearTimeout(existing.timer);
            const alarm = { name, scheduledTime: when, periodInMinutes: period, timer: null };
            alarms.set(name, alarm);
            armAlarm(alarm);
        }),
        get: apiMethod((name = '') => {
            const alarm = alarms.get(String(name));
            return alarm ? snapshotAlarm(alarm) : undefined;
        }),
        getAll: apiMethod(() => [...alarms.values()].map(snapshotAlarm)),
        clear: apiMethod((name = '') => {
            const alarm = alarms.get(String(name));
            if (!alarm) return false;
            clearTimeout(alarm.timer);
            alarms.delete(String(name));
            return true;
        }),
        clearAll: apiMethod(() => {
            for (const alarm of alarms.values()) clearTimeout(alarm.timer);
            const had = alarms.size > 0;
            alarms.clear();
            return had;
        })
    };

    // ── downloads (background) ───────────────────────────────────────────────
    const downloadsChanged = createEvent('downloads.onChanged');
    const downloadsErased = createEvent('downloads.onErased');
    let nextDownloadId = 1;
    // How long a download can go unanswered before it counts as started. A
    // manager refuses in milliseconds (Tampermonkey 5.5.1 took 6 ms to answer
    // not_whitelisted for an .exe), but it can also sit on its own permission
    // prompt, with no callback at all, for as long as nobody clicks it.
    const DOWNLOAD_ANSWER_WAIT_MS = 3000;

    function fileNameFromUrl(url) {
        try {
            const last = new URL(url).pathname.split('/').filter(Boolean).pop();
            return last ? decodeURIComponent(last) : 'download';
        } catch (_) {
            return 'download';
        }
    }

    const downloadsApi = {
        onChanged: downloadsChanged,
        onErased: downloadsErased,
        download: apiMethod((options = {}) => {
            const url = String(options.url || '');
            const id = nextDownloadId++;
            const name = String(options.filename || fileNameFromUrl(url)).split(/[\\/]/).pop();
            if (!GM_API.download) {
                if (!GM_API.openInTab) throw new Error('Downloads are not available in this userscript manager.');
                GM_API.openInTab(url, { active: true });
                return id;
            }
            // chrome.downloads.download settles once the browser took the
            // download or refused it. GM_download only answers through callbacks,
            // so handing back the id right away reported a refused file as saved.
            return new Promise((resolve, reject) => {
                // On a later task, so the caller holds the id before it hears the end.
                const report = (current, error) => setTimeout(() => downloadsChanged.dispatch({
                    id,
                    state: { previous: 'in_progress', current },
                    ...(error ? { error: { current: error } } : {})
                }));
                const started = () => {
                    clearTimeout(noAnswer);
                    resolve(id);
                };
                const refused = (error) => {
                    clearTimeout(noAnswer);
                    reject(new Error(error));
                    report('interrupted', error);
                };
                const noAnswer = setTimeout(started, DOWNLOAD_ANSWER_WAIT_MS);
                GM_API.download({
                    url,
                    name,
                    saveAs: options.saveAs === true,
                    headers: options.headers ? headersToObject(Object.fromEntries((options.headers || []).map((h) => [h.name, h.value]))) : undefined,
                    onprogress: started,
                    onload: () => {
                        started();
                        report('complete');
                    },
                    onerror: (result) => refused(String(result?.error || 'FAILED')),
                    ontimeout: () => refused('TIMEOUT')
                });
            });
        }),
        show: apiMethod(() => true),
        showDefaultFolder: apiMethod(() => undefined),
        search: apiMethod(() => []),
        erase: apiMethod(() => []),
        cancel: apiMethod(() => undefined)
    };

    // ── tabs, permissions, cookies, action (background) ──────────────────────
    let nextOpenedTabId = TAB_ID + 1;
    const tabsApi = {
        query: apiMethod(() => [currentTab()]),
        get: apiMethod((tabId) => {
            if (Number(tabId) !== TAB_ID) throw new Error('No tab with id: ' + tabId + '.');
            return currentTab();
        }),
        sendMessage: apiMethod((tabId, message) => {
            if (Number(tabId) !== TAB_ID) throw new Error('Could not establish connection. Receiving end does not exist.');
            return deliverMessage(contentOnMessage, message, extensionSender());
        }),
        create: apiMethod((properties = {}) => {
            const url = String(properties.url || '');
            if (!GM_API.openInTab) throw new Error('Opening tabs is not available in this userscript manager.');
            GM_API.openInTab(url, { active: properties.active !== false, insert: true, setParent: true });
            return { id: nextOpenedTabId++, index: 1, windowId: 1, active: properties.active !== false, url, pendingUrl: url };
        })
    };

    // Host permissions work as in the browser: the manifest's hosts are always
    // granted, optional ones only after permissions.request(), which the
    // extension only calls from the user's click on a "grant access" control.
    // Grants persist per install. Until one exists the worker refuses the host
    // before any request is made, so @connect * never becomes a silent proxy.
    const GRANTED_ORIGINS_KEY = INTERNAL_PREFIX + 'grantedOrigins';
    const permissionsAdded = createEvent('permissions.onAdded');
    const permissionsRemoved = createEvent('permissions.onRemoved');

    function grantedOrigins() {
        let value = [];
        try {
            value = GM_API.getValue(GRANTED_ORIGINS_KEY, []);
        } catch (_) {
            value = [];
        }
        return Array.isArray(value) ? value.filter((origin) => typeof origin === 'string') : [];
    }

    function parsePattern(pattern) {
        const match = /^(\*|https?|wss?):\/\/(\*|(?:\*\.)?[^/*]+)(\/.*)$/.exec(String(pattern || ''));
        return match ? { scheme: match[1], host: match[2].toLowerCase(), path: match[3] } : null;
    }

    function patternCovers(grant, wanted) {
        if (grant === '<all_urls>') return true;
        const outer = parsePattern(grant);
        const inner = parsePattern(wanted);
        if (!outer || !inner) return grant === wanted;
        const schemeOk = outer.scheme === inner.scheme
            || (outer.scheme === '*' && inner.scheme !== '*' && /^https?$/.test(inner.scheme));
        if (!schemeOk) return false;
        let hostOk = outer.host === '*' || outer.host === inner.host;
        if (!hostOk && outer.host.startsWith('*.')) {
            const base = outer.host.slice(2);
            const innerHost = inner.host.startsWith('*.') ? inner.host.slice(2) : inner.host;
            hostOk = innerHost === base || innerHost.endsWith('.' + base);
        }
        if (!hostOk) return false;
        const pathRe = new RegExp('^' + outer.path.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
        return pathRe.test(inner.path);
    }

    function originGranted(origin) {
        return [...BUILD.hostPermissions, ...grantedOrigins()].some((grant) => patternCovers(grant, origin));
    }

    function isDeclaredOptional(origin) {
        return BUILD.optionalHostPermissions.some((declared) => patternCovers(declared, origin));
    }

    let _consentQueue = Promise.resolve();
    function promptOptionalHostConsentNow(origins) {
        const list = Array.isArray(origins) ? origins.filter((origin) => typeof origin === 'string' && origin) : [];
        if (!list.length) return Promise.resolve(true);

        return new Promise((resolve) => {
            let settled = false;
            const finish = (approved) => {
                if (settled) return;
                settled = true;
                resolve(Boolean(approved));
            };

            const doc = HOST_WINDOW?.document;
            const body = doc?.body;
            if (doc && body && typeof doc.createElement === 'function' && typeof body.appendChild === 'function') {
                let mountNode = null;
                let dialog = null;
                try {
                    dialog = doc.createElement('dialog');
                    if (typeof dialog?.showModal === 'function') {
                        const prevFocus = doc.activeElement || null;
                        const isDark = Boolean(doc.documentElement?.hasAttribute?.('dark'));
                        dialog.id = 'ytkit-host-consent-dialog';
                        dialog.setAttribute('aria-labelledby', 'ytkit-host-consent-title');
                        dialog.setAttribute('aria-describedby', 'ytkit-host-consent-desc');
                        dialog.style.cssText = [
                            'padding:0',
                            'border-radius:12px',
                            `border:1px solid ${isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.2)'}`,
                            `background:${isDark ? '#181a1f' : '#ffffff'}`,
                            `color:${isDark ? '#f4f6fa' : '#0f172a'}`,
                            'max-width:min(440px,calc(100vw - 32px))',
                            'width:100%',
                            'box-shadow:0 20px 56px rgba(0,0,0,0.45)',
                            'font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
                        ].join(';');

                        const card = doc.createElement('div');
                        card.style.cssText = 'padding:18px 20px;display:grid;gap:12px;';

                        const title = doc.createElement('h2');
                        title.id = 'ytkit-host-consent-title';
                        title.style.cssText = 'margin:0;font-size:16px;font-weight:700;';
                        title.textContent = hostText('optionalHostConsentTitle', 'Allow optional site access?');

                        const desc = doc.createElement('p');
                        desc.id = 'ytkit-host-consent-desc';
                        desc.style.cssText = `margin:0;font-size:13px;color:${isDark ? 'rgba(244,246,250,0.78)' : '#334155'};`;
                        desc.textContent = hostText(
                            'optionalHostConsentDesc',
                            'Astra Deck needs permission to send requests to these sites:'
                        );

                        const ul = doc.createElement('ul');
                        ul.style.cssText = [
                            'margin:0',
                            'padding:10px 12px 10px 26px',
                            'border-radius:8px',
                            `background:${isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9'}`,
                            'font:12px/1.6 ui-monospace,Cascadia Mono,Consolas,monospace',
                            'word-break:break-all'
                        ].join(';');
                        for (const origin of list) {
                            const li = doc.createElement('li');
                            li.textContent = origin;
                            ul.appendChild(li);
                        }

                        const actions = doc.createElement('div');
                        actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:4px;';

                        const denyBtn = doc.createElement('button');
                        denyBtn.type = 'button';
                        denyBtn.dataset.action = 'deny';
                        denyBtn.textContent = hostText('subscriptionDialogCancel', 'Cancel');
                        denyBtn.style.cssText = [
                            'min-height:34px',
                            'padding:6px 14px',
                            'border-radius:8px',
                            `border:1px solid ${isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.2)'}`,
                            'background:transparent',
                            'color:inherit',
                            'font:600 13px/1 inherit',
                            'cursor:pointer'
                        ].join(';');

                        const allowBtn = doc.createElement('button');
                        allowBtn.type = 'button';
                        allowBtn.dataset.action = 'allow';
                        allowBtn.textContent = hostText('optionalHostConsentAllow', 'Allow');
                        allowBtn.style.cssText = [
                            'min-height:34px',
                            'padding:6px 16px',
                            'border-radius:8px',
                            'border:1px solid transparent',
                            'background:#cf352f',
                            'color:#ffffff',
                            'font:600 13px/1 inherit',
                            'cursor:pointer'
                        ].join(';');

                        const cleanup = (approved) => {
                            if (settled) return;
                            settled = true;
                            try { if (dialog.open && typeof dialog.close === 'function') dialog.close(); } catch (_) { /* reason: close may fail in minimal DOM mocks */ }
                            try { mountNode?.remove?.(); } catch (_) { /* reason: cleanup is best-effort */ }
                            if (prevFocus && prevFocus.isConnected !== false && typeof prevFocus.focus === 'function') {
                                try { prevFocus.focus({ preventScroll: true }); } catch (_) { /* reason: focus restore is best-effort */ }
                            }
                            resolve(Boolean(approved));
                        };

                        denyBtn.addEventListener('click', () => cleanup(false));
                        allowBtn.addEventListener('click', (event) => {
                            if (event && event.isTrusted === false) return;
                            cleanup(true);
                        });
                        dialog.addEventListener('cancel', (event) => {
                            event?.preventDefault?.();
                            cleanup(false);
                        });
                        dialog.addEventListener('close', () => cleanup(false));
                        dialog.addEventListener('click', (event) => {
                            if (event?.target === dialog) cleanup(false);
                        });

                        actions.append(denyBtn, allowBtn);
                        card.append(title, desc, ul, actions);
                        dialog.appendChild(card);

                        // Isolate the consent modal inside a closed ShadowRoot when supported so
                        // page scripts cannot tamper with the origin list or click Allow.
                        const hostEl = doc.createElement('div');
                        if (typeof hostEl?.attachShadow === 'function') {
                            const shadow = hostEl.attachShadow({ mode: 'closed' });
                            shadow.appendChild(dialog);
                            mountNode = hostEl;
                        } else {
                            mountNode = dialog;
                        }
                        body.appendChild(mountNode);
                        dialog.showModal();
                        try { allowBtn.focus?.({ preventScroll: true }); } catch (_) { /* reason: focus error must not dismiss an open modal */ }
                        return;
                    }
                } catch (_) {
                    // reason: clean up orphaned modal before falling back to confirm()
                    try { if (dialog?.open && typeof dialog.close === 'function') dialog.close(); } catch (__) { /* reason: best-effort cleanup */ }
                    try { mountNode?.remove?.(); } catch (__) { /* reason: best-effort cleanup */ }
                }
            }

            if (typeof HOST_WINDOW?.confirm === 'function') {
                const promptText = [
                    hostText('optionalHostConsentDesc', 'Astra Deck needs permission to send requests to these sites:'),
                    list.join('\n'),
                    hostText('optionalHostConsentTitle', 'Allow optional site access?')
                ].join('\n\n');
                try {
                    finish(Boolean(HOST_WINDOW.confirm(promptText)));
                    return;
                } catch (_) {
                    finish(false);
                    return;
                }
            }
            finish(false);
        });
    }

    function enqueueConsentWork(task) {
        const next = _consentQueue.then(task, task);
        _consentQueue = next.then(() => {}, () => {});
        return next;
    }

    const permissionsApi = {
        onAdded: permissionsAdded,
        onRemoved: permissionsRemoved,
        contains: apiMethod((query = {}) => {
            const permissions = Array.isArray(query.permissions) ? query.permissions : [];
            const origins = Array.isArray(query.origins) ? query.origins : [];
            return permissions.every((permission) => BUILD.permissions.includes(permission))
                && origins.every(originGranted);
        }),
        request: apiMethod((query = {}) => {
            const origins = Array.isArray(query.origins) ? query.origins.map(String) : [];
            const permissions = Array.isArray(query.permissions) ? query.permissions : [];
            if (!permissions.every((permission) => BUILD.permissions.includes(permission))) return Promise.resolve(false);
            if (!origins.every(isDeclaredOptional)) return Promise.resolve(false);
            return enqueueConsentWork(async () => {
                const added = origins.filter((origin) => !originGranted(origin));
                if (!added.length) return true;
                const approved = await promptOptionalHostConsentNow(added);
                if (!approved) return false;
                const current = grantedOrigins();
                const stillNeeded = added.filter((origin) => !originGranted(origin));
                if (stillNeeded.length) {
                    GM_API.setValue(GRANTED_ORIGINS_KEY, [...new Set([...current, ...stillNeeded])]);
                    permissionsAdded.dispatch({ permissions: [], origins: stillNeeded });
                }
                return true;
            });
        }),
        remove: apiMethod((query = {}) => {
            const origins = Array.isArray(query.origins) ? query.origins.map(String) : [];
            const current = grantedOrigins();
            const kept = current.filter((grant) => !origins.includes(grant));
            if (kept.length === current.length) return false;
            GM_API.setValue(GRANTED_ORIGINS_KEY, kept);
            permissionsRemoved.dispatch({ permissions: [], origins: current.filter((grant) => origins.includes(grant)) });
            return true;
        }),
        getAll: apiMethod(() => ({ permissions: [...BUILD.permissions], origins: [...BUILD.hostPermissions, ...grantedOrigins()] }))
    };

    const cookiesApi = {
        getAll: apiMethod((details = {}) => new Promise((resolve, reject) => {
            const list = GM_API.cookie?.list;
            if (typeof list !== 'function') {
                reject(new Error('Cookie access is not available in this userscript manager.'));
                return;
            }
            try {
                list.call(GM_API.cookie, details, (cookies, error) => {
                    if (error) reject(new Error(String(error)));
                    else resolve(Array.isArray(cookies) ? cookies : []);
                });
            } catch (error) {
                reject(error);
            }
        }))
    };

    const noop = apiMethod(() => undefined);
    const actionApi = {
        setBadgeText: noop,
        setBadgeBackgroundColor: noop,
        setBadgeTextColor: noop,
        setTitle: noop,
        setIcon: noop,
        getBadgeText: apiMethod(() => ''),
        // A userscript has no toolbar popup, so its key box is the menu's.
        openPopup: apiMethod(() => manageAiCredential()),
        onClicked: createEvent('action.onClicked')
    };

    // ── runtime ──────────────────────────────────────────────────────────────
    const onInstalled = createEvent('runtime.onInstalled');
    const onSuspend = createEvent('runtime.onSuspend');

    function createRuntime(kind) {
        const isBackground = kind === 'background';
        const runtime = {
            id: RUNTIME_ID,
            getURL,
            getManifest: () => cloneJson(BUILD.manifest),
            getPlatformInfo: apiMethod(() => ({ os: 'unknown', arch: 'unknown', nacl_arch: 'unknown' })),
            onMessage: isBackground ? backgroundOnMessage : contentOnMessage,
            onMessageExternal: createEvent('runtime.onMessageExternal'),
            onConnect: createEvent('runtime.onConnect'),
            onInstalled,
            onStartup: createEvent('runtime.onStartup'),
            onSuspend,
            onUpdateAvailable: createEvent('runtime.onUpdateAvailable'),
            sendMessage: apiMethod((...args) => {
                const message = sendMessageArgs(args);
                if (isBackground || route !== 'main') {
                    // The worker's own runtime.sendMessage targets extension
                    // pages, which a userscript does not have; so does a frame
                    // that runs no background.
                    throw new Error('Could not establish connection. Receiving end does not exist.');
                }
                return deliverMessage(backgroundOnMessage, message, pageSender());
            }),
            openOptionsPage: apiMethod(() => deliverMessage(contentOnMessage, { type: 'YTKIT_OPEN_PANEL' }, extensionSender()).catch(() => undefined)),
            reload: () => location.reload()
        };
        Object.defineProperty(runtime, 'lastError', {
            get: () => activeLastError || undefined,
            enumerable: true
        });
        return runtime;
    }

    function createApi(kind) {
        const api = {
            runtime: createRuntime(kind),
            storage: kind === 'background' ? storageApi : contentStorageApi,
            i18n: i18nApi,
            extension: { inIncognitoContext: INCOGNITO }
        };
        if (kind === 'background') {
            api.alarms = alarmsApi;
            api.downloads = downloadsApi;
            api.tabs = tabsApi;
            api.permissions = permissionsApi;
            api.cookies = cookiesApi;
            api.action = actionApi;
        }
        return api;
    }

    const contentApi = createApi('content');

    // ── Module execution ─────────────────────────────────────────────────────
    // Each registered file is `function (globalThis, self, window, chrome,
    // browser, fetch, importScripts, trustedTypes)`, so the same source runs
    // against whichever scope it needs.
    const contentScope = {
        global: HOST_GLOBAL,
        self: HOST_SELF,
        window: HOST_WINDOW,
        chrome: contentApi,
        browser: contentApi,
        fetch: contentFetch,
        importScripts: undefined,
        trustedTypes: HOST_GLOBAL.trustedTypes
    };

    function runModule(path, scope) {
        const moduleFunction = registry[path];
        if (typeof moduleFunction !== 'function') throw new Error('Module is not bundled: ' + path);
        moduleFunction.call(undefined, scope.global, scope.self, scope.window, scope.chrome, scope.browser,
            scope.fetch, scope.importScripts, scope.trustedTypes);
    }

    // The ISOLATED modules read chrome/browser from globalThis as well as by
    // name. Both point at the adapter, in the sandbox only.
    function exposeContentApi() {
        for (const name of ['chrome', 'browser']) {
            try {
                Object.defineProperty(HOST_GLOBAL, name, { value: contentApi, configurable: true, writable: true, enumerable: false });
            } catch (_) {
                try {
                    HOST_GLOBAL[name] = contentApi;
                } catch (__) {
                    // reason: checked below
                }
            }
        }
        if (HOST_GLOBAL.chrome !== contentApi || HOST_GLOBAL.browser !== contentApi) {
            throw new Error('Could not install the extension API adapter in this userscript sandbox');
        }
    }

    // Tampermonkey on Firefox hands scripts a window with addEventListener but
    // no dispatchEvent. Listeners added through it sit on the real window, so
    // dispatching there reaches them (storage-changed, the player resize nudge,
    // selector misses, runtime-ready).
    function completeEventTarget() {
        const realWindow = typeof document !== 'undefined' ? document.defaultView : null;
        if (!realWindow || typeof realWindow.dispatchEvent !== 'function') return;
        for (const target of new Set([HOST_GLOBAL, HOST_WINDOW])) {
            if (typeof target.dispatchEvent === 'function') continue;
            try {
                Object.defineProperty(target, 'dispatchEvent', {
                    value: (event) => realWindow.dispatchEvent(event),
                    configurable: true,
                    writable: true,
                    enumerable: false
                });
            } catch (error) {
                recordError('event target', error);
            }
        }
    }

    function addStyle(css, label) {
        try {
            if (GM_API.addStyle) {
                const node = GM_API.addStyle(css);
                if (node && typeof node.setAttribute === 'function') node.setAttribute('data-astra-deck-style', label);
                return;
            }
            const style = document.createElement('style');
            style.setAttribute('data-astra-deck-style', label);
            style.textContent = css;
            (document.head || document.documentElement).appendChild(style);
        } catch (error) {
            recordError('style ' + label, error);
        }
    }

    function whenDocumentElement(run) {
        if (document.documentElement) {
            run();
            return;
        }
        const observer = new MutationObserver(() => {
            if (!document.documentElement) return;
            observer.disconnect();
            run();
        });
        observer.observe(document, { childList: true });
    }

    function whenIdle(run) {
        const go = () => setTimeout(run, 0);
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', go, { once: true });
        } else {
            go();
        }
    }

    // ── MAIN world ───────────────────────────────────────────────────────────
    // The page-world scripts are one registered function whose SOURCE is
    // injected; it never runs in the sandbox. GM_addElement is the only route
    // that clears YouTube's Trusted Types and script-src policy under every
    // manager; a manager without it gets the ISOLATED runtime alone.
    function injectPageBundle(bundle) {
        if (!GM_API.addElement) throw new Error('GM_addElement is not granted; page-world features are off');
        const code = '(' + Function.prototype.toString.call(bundle) + ')();';
        const node = GM_API.addElement(document.documentElement, 'script', { textContent: code });
        // Tampermonkey returns null when it couldn't add the element (a strict
        // page CSP, a manager setting). Retrying with a plain inline script
        // would hit the same CSP, so this reports it once instead. Older
        // managers returned undefined even on success, so only null counts.
        if (node === null) throw new Error('GM_addElement returned null, so the page-world scripts did not load');
        if (node && typeof node.remove === 'function') node.remove();
    }

    function injectMainWorld() {
        const mainWorld = registry[BUILD.mainWorldModule];
        if (typeof mainWorld !== 'function') throw new Error('MAIN-world bundle is missing');
        injectPageBundle(mainWorld);
        document.documentElement.setAttribute('data-astra-deck-userscript', BUILD.version);
    }

    // ── Background ───────────────────────────────────────────────────────────
    // background.js runs in this tab's sandbox with its own global object, so
    // the core modules it loads through importScripts get a namespace of their
    // own, exactly as they would in the service worker.
    let backgroundStarted = false;

    // ── AI provider keys ─────────────────────────────────────────────────────
    // Kept where the old userscript kept them, in the manager's own storage,
    // which youtube.com's scripts can't read. Left alone, the extension's vault
    // falls back to IndexedDB, and in a userscript that is the page's. Keys the
    // old userscript saved sit under the same names, so they carry over.
    const CREDENTIAL_PREFIX = 'ytkit:ai-credential:';
    const CREDENTIAL_PROVIDERS = Object.freeze(['openai', 'anthropic', 'gemini', 'filmot']);
    const credentialStore = Object.freeze({
        get: async (provider) => {
            const value = GM_API.getValue(CREDENTIAL_PREFIX + provider, '');
            return typeof value === 'string' ? value : '';
        },
        set: async (provider, credential) => {
            GM_API.setValue(CREDENTIAL_PREFIX + provider, String(credential));
        },
        delete: async (provider) => {
            GM_API.deleteValue(CREDENTIAL_PREFIX + provider);
        }
    });

    function useManagerCredentialStore(core) {
        const create = core?.createCredentialVault;
        // Without the module, background.js runs with no vault, as it would in
        // the extension, and AI features report the vault unavailable.
        if (typeof create !== 'function') return;
        core.createCredentialVault = (options = {}) => create({ ...options, persistentStore: credentialStore });
    }

    function startBackground() {
        const backgroundApi = createApi('background');
        const backgroundGlobal = {
            chrome: backgroundApi,
            browser: undefined,
            crypto: HOST_GLOBAL.crypto,
            indexedDB: HOST_GLOBAL.indexedDB,
            IDBKeyRange: HOST_GLOBAL.IDBKeyRange,
            navigator: HOST_GLOBAL.navigator,
            location: { href: PACKAGE_BASE_URL + 'background.js', origin: PACKAGE_BASE_URL.slice(0, -1) }
        };
        backgroundGlobal.globalThis = backgroundGlobal;
        backgroundGlobal.self = backgroundGlobal;
        const scope = {
            global: backgroundGlobal,
            self: backgroundGlobal,
            window: undefined,
            chrome: backgroundApi,
            browser: undefined,
            fetch: backgroundFetch,
            importScripts: undefined,
            trustedTypes: undefined
        };
        for (const path of BUILD.modules.backgroundCore) runModule(path, scope);
        useManagerCredentialStore(backgroundGlobal.YTKitCore);
        runModule(BUILD.modules.background, scope);
        backgroundStarted = true;
        HOST_WINDOW.addEventListener('pagehide', () => onSuspend.dispatch(), { once: true });
        later(dispatchInstallEvent);
    }

    function dispatchInstallEvent() {
        let previous = null;
        try {
            previous = GM_API.getValue(INSTALLED_VERSION_KEY, null);
        } catch (_) {
            previous = null;
        }
        if (previous === BUILD.version) return;
        let reason = 'update';
        if (!previous) {
            // A settings object from the old hand-written userscript means this
            // is an upgrade, not a first run: no first-run onboarding.
            let legacy = null;
            try {
                legacy = GM_API.getValue('ytSuiteSettings', null);
            } catch (_) {
                legacy = null;
            }
            reason = legacy ? 'update' : 'install';
        }
        try {
            GM_API.setValue(INSTALLED_VERSION_KEY, BUILD.version);
        } catch (error) {
            recordError('install marker', error);
        }
        onInstalled.dispatch(previous ? { reason, previousVersion: String(previous) } : { reason });
    }

    // ── ISOLATED runtime ─────────────────────────────────────────────────────
    // The same sequence runtime-bootstrap.js runs in the extension, with the
    // same observable state, minus dynamic import().
    function shouldLoadFeature(modulePath, settings) {
        const keys = BUILD.featureSettings[modulePath];
        return !(Array.isArray(keys) && keys.length
            && keys.every((key) => Object.hasOwn(settings, key) && settings[key] === false));
    }

    async function startIsolatedRuntime() {
        const bootstrapState = {
            schemaVersion: 1,
            phase: 'starting',
            active: true,
            duplicateInjections: 0,
            generation: 1,
            startedAt: Date.now(),
            completedAt: null,
            failure: null,
            failedFeatureModules: [],
            host: 'userscript'
        };
        HOST_GLOBAL.__ytkitRuntimeBootstrap = bootstrapState;
        const stageTimings = Object.create(null);
        bootstrapState.stageTimings = stageTimings;
        const timeStage = (name, run) => {
            const startedAt = performance.now();
            try {
                return run();
            } finally {
                stageTimings[name] = Math.round((performance.now() - startedAt) * 100) / 100;
            }
        };

        contentApi.runtime.sendMessage({ type: 'YTKIT_ZERO_AD_STATUS' }).then((status) => {
            const state = status?.ok && status?.enabled ? 'enabled' : 'unavailable';
            document.documentElement?.setAttribute('data-ytkit-zero-ad-ruleset', state);
            bootstrapState.zeroAdRuleset = state;
        }, () => {
            bootstrapState.zeroAdRuleset = 'unavailable';
        });

        const settingsPromise = contentApi.storage.local.get('ytSuiteSettings')
            .then((result) => (result?.ytSuiteSettings && typeof result.ytSuiteSettings === 'object' ? result.ytSuiteSettings : {}))
            .catch(() => ({}));

        timeStage('coreLoaderMs', () => {
            for (const path of BUILD.modules.foundation) runModule(path, contentScope);
        });
        const routeBridgeInstalled = HOST_GLOBAL.YTKitCore?.installLifecycleRouteBridge?.() === true;
        if (!routeBridgeInstalled) {
            console.error('[YTKit] Lifecycle route bridge failed to install; SPA route tokens will not advance');
        }
        bootstrapState.routeBridgeInstalled = routeBridgeInstalled;
        const settingsStartedAt = performance.now();
        const settings = await settingsPromise;
        stageTimings.settingsReadMs = Math.round((performance.now() - settingsStartedAt) * 100) / 100;
        // A module the pinned libraries don't carry yet is a newer feature
        // than this release has; it's listed, not loaded and not an error.
        bootstrapState.unbundledFeatureModules = hostState.missingOptionalModules.slice();
        const featureModules = BUILD.modules.features.filter((path) => shouldLoadFeature(path, settings)
            && typeof registry[path] === 'function');
        stageTimings.featureModuleCount = featureModules.length;
        const failedFeatureModules = [];
        timeStage('featureModulesMs', () => {
            for (const path of featureModules) {
                try {
                    runModule(path, contentScope);
                } catch (error) {
                    failedFeatureModules.push(path);
                    const reason = error?.message || String(error || 'unknown error');
                    console.error('[YTKit] feature module failed to load: ' + path + ' - ' + reason);
                    HOST_GLOBAL.YTKitCore?.DiagnosticLog?.record?.('feature-module-load', 'feature module failed to load: ' + path + ' - ' + reason);
                }
            }
        });
        bootstrapState.failedFeatureModules = failedFeatureModules;
        stageTimings.featureModuleFailureCount = failedFeatureModules.length;
        timeStage('monolithMs', () => runModule(BUILD.modules.app, contentScope));
        HOST_GLOBAL.dispatchEvent?.(new CustomEvent('ytkit-runtime-ready'));
        bootstrapState.phase = 'ready';
        bootstrapState.completedAt = Date.now();
    }

    function startLiveChat() {
        whenIdle(() => {
            try {
                addStyle(BUILD.css.liveChat, 'live-chat');
                for (const path of BUILD.modules.liveChat) runModule(path, contentScope);
                hostState.phase = 'ready';
            } catch (error) {
                hostState.phase = 'failed';
                recordError('live chat runtime', error);
            }
            // The chat's page-world half. Libraries from before it existed
            // don't carry it, and the chat runs without it.
            const chatPageWorld = registry[BUILD.liveChatMainWorldModule];
            if (typeof chatPageWorld !== 'function') return;
            try {
                injectPageBundle(chatPageWorld);
            } catch (error) {
                recordError('live chat page world', error);
            }
        });
    }

    function hostText(key, fallback) {
        try {
            return getMessage(key) || fallback;
        } catch (_) {
            // reason: missing locale tables must fall back to inline English copy
            return fallback;
        }
    }

    let hostToast = null;
    function notify(message, isError = false) {
        const core = HOST_GLOBAL.YTKitCore;
        if (!hostToast && core?.toastDom?.createToastSystem && core.toast) {
            hostToast = core.toastDom.createToastSystem({
                inferToastTone: core.toast.inferToastTone,
                getToastRgb: core.toast.getToastRgb,
                getToastBadgeLabel: core.toast.getToastBadgeLabel
            });
        }
        if (hostToast) hostToast.showToast(message, isError ? '#ef4444' : '#22c55e');
        else if (isError) recordError('ai credential', new Error(message));
    }

    function currentAiProvider() {
        const settings = GM_API.getValue('ytSuiteSettings', null);
        const provider = settings && typeof settings === 'object' ? settings.aiSummaryProvider : '';
        return CREDENTIAL_PROVIDERS.includes(provider) ? provider : CREDENTIAL_PROVIDERS[0];
    }

    // The manager menu is the userscript's toolbar popup: a sender with no tab,
    // the only kind the background accepts a key from. Prompts are the input a
    // userscript has there. An empty key removes the saved one, and the prompt
    // says so.
    async function manageAiCredential() {
        const title = hostText('aiCredentialTitle', 'AI provider credential');
        const providerLabel = hostText('aiCredentialProviderLabel', 'Provider');
        const choices = CREDENTIAL_PROVIDERS.join(', ');
        const answer = HOST_WINDOW.prompt(`${title}\n${providerLabel}: ${choices}`, currentAiProvider());
        if (answer === null) return;
        const provider = String(answer).trim().toLowerCase();
        if (!CREDENTIAL_PROVIDERS.includes(provider)) {
            notify(`${providerLabel}: ${choices}`, true);
            return;
        }
        const placeholder = hostText('aiCredentialInputPlaceholder', 'Paste your API key');
        const credential = HOST_WINDOW.prompt(`${placeholder} (${provider}). Leave it empty to remove the saved key.`, '');
        if (credential === null) return;
        const remove = !String(credential).trim();
        const message = remove
            ? { type: 'YTKIT_AI_CREDENTIAL_DELETE', provider }
            : { type: 'YTKIT_AI_CREDENTIAL_SET', provider, credential: String(credential), remember: true };
        const response = await deliverMessage(backgroundOnMessage, message, extensionSender());
        if (!response?.ok) {
            const fallback = remove
                ? hostText('aiCredentialDeleteFailed', 'Credential could not be deleted.')
                : hostText('aiCredentialSaveFailed', 'Credential could not be saved.');
            notify(response?.error?.message || fallback, true);
            return;
        }
        notify(remove
            ? hostText('aiCredentialDeleted', 'AI credential deleted.')
            : hostText('aiCredentialSaved', 'AI credential saved without exposing its value.'));
    }

    // A manager menu click gives the page no user activation, so the page
    // clipboard refuses it; GM_setClipboard doesn't need one.
    async function copyDiagnostics() {
        const response = await deliverMessage(contentOnMessage, { type: 'YTKIT_BUILD_BUG_REPORT' }, extensionSender());
        if (!response?.ok || !response.report) throw new Error(response?.error || 'diagnostics unavailable');
        const text = JSON.stringify(response.report, null, 2);
        // Awaited so a manager whose GM_setClipboard returns a promise can
        // report a refusal; the plain sync form only fails by throwing.
        if (GM_API.setClipboard) await GM_API.setClipboard(text);
        else await HOST_WINDOW.navigator.clipboard.writeText(text);
        notify(hostText('statusDiagCopied', 'Diagnostic copied to clipboard.'));
    }

    function registerMenu() {
        if (!GM_API.registerMenuCommand) return;
        try {
            GM_API.registerMenuCommand(hostText('userscriptMenuSettings', BUILD.menuLabel), () => {
                deliverMessage(contentOnMessage, { type: 'YTKIT_OPEN_PANEL' }, extensionSender())
                    .catch((error) => recordError('open settings', error));
            });
            GM_API.registerMenuCommand(hostText('userscriptMenuDiagnostics', BUILD.diagnosticsMenuLabel), () => {
                copyDiagnostics().catch((error) => {
                    recordError('diagnostics', error);
                    notify(hostText(
                        'diagnosticsMenuCopyFailed',
                        "Couldn't copy the diagnostics. Open the settings panel and use the bug button under the sidebar."
                    ), true);
                });
            });
            GM_API.registerMenuCommand(hostText('userscriptMenuAiKey', BUILD.credentialMenuLabel), () => {
                manageAiCredential().catch((error) => {
                    recordError('ai credential', error);
                    notify(hostText('aiCredentialSaveFailed', 'Credential could not be saved.'), true);
                });
            });
        } catch (error) {
            recordError('menu command', error);
        }
    }

    // The old hand-written userscript kept Return YouTube Dislike under a key
    // the extension retired, so loading its settings would quietly turn the
    // feature off. Renamed once, on this host's first run over an old install.
    // Extension installs never pass through here, so a years-old retired key
    // there stays retired.
    const LEGACY_USERSCRIPT_RENAMES = Object.freeze({ returnYoutubeDislike: 'returnDislike' });

    function migrateLegacyUserscriptSettings() {
        if (GM_API.getValue(INSTALLED_VERSION_KEY, null)) return;
        const settings = GM_API.getValue('ytSuiteSettings', null);
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return;
        const next = { ...settings };
        let changed = false;
        for (const [from, to] of Object.entries(LEGACY_USERSCRIPT_RENAMES)) {
            if (!Object.prototype.hasOwnProperty.call(next, from)) continue;
            if (!Object.prototype.hasOwnProperty.call(next, to)) next[to] = next[from];
            delete next[from];
            changed = true;
        }
        if (changed) GM_API.setValue('ytSuiteSettings', next);
    }

    // ── Start ────────────────────────────────────────────────────────────────
    // Ad shells are hidden before anything else runs. The adapter, the
    // settings migration and the background scope below take a few hundred
    // milliseconds, and a shell the parser reaches in that window would show.
    // The extension's manifest also inserts early.css ahead of its scripts.
    if (route !== 'live-chat') {
        whenDocumentElement(() => {
            addStyle(BUILD.css.early, 'early');
            document.documentElement.setAttribute(AD_CONTRACT_ATTRIBUTE, AD_CONTRACT);
        });
    }

    completeEventTarget();
    try {
        exposeContentApi();
    } catch (error) {
        hostState.phase = 'failed';
        recordError('adapter', error);
        return;
    }

    try {
        migrateLegacyUserscriptSettings();
    } catch (error) {
        recordError('settings migration', error);
    }

    if (route === 'live-chat') {
        startLiveChat();
        return;
    }

    try {
        startBackground();
    } catch (error) {
        recordError('background', error);
    }
    hostState.backgroundStarted = backgroundStarted;

    whenDocumentElement(() => {
        try {
            runModule(BUILD.modules.bridgeToken, contentScope);
        } catch (error) {
            recordError('bridge token', error);
        }
        try {
            injectMainWorld();
        } catch (error) {
            recordError('page-world scripts', error);
        }
        // The early page-world switches, after the page world as in the
        // manifest. The extension imports the channel module there; here it
        // runs from the registry first, and the runtime's later run of it
        // keeps this writer.
        const earlyModules = (BUILD.modules.earlyStart || []).filter((path) => typeof registry[path] === 'function');
        if (earlyModules.length) {
            try {
                runModule(BUILD.modules.bridgeChannel, contentScope);
                for (const modulePath of earlyModules) runModule(modulePath, contentScope);
            } catch (error) {
                recordError('early switches', error);
            }
        }
    });

    registerMenu();

    whenIdle(() => {
        HOST_GLOBAL.__ytkitRuntimePromise = startIsolatedRuntime().then(
            () => {
                hostState.phase = 'ready';
            },
            (error) => {
                hostState.phase = 'failed';
                const state = HOST_GLOBAL.__ytkitRuntimeBootstrap;
                if (state) {
                    state.phase = 'failed';
                    state.active = false;
                    state.completedAt = Date.now();
                    state.failure = String(error?.message || error || 'runtime-load-failed').slice(0, 240);
                }
                // The early switches published at document start have no
                // feature left to confirm them, so they come off.
                try {
                    HOST_GLOBAL.YTKitCore?.earlyBridgeSwitches?.settle?.(() => false);
                } catch (settleError) {
                    recordError('early switches', settleError);
                }
                recordError('runtime', error);
            }
        );
    });
})(ASTRA_DECK_BUILD);
