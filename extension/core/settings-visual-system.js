(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    const STYLE_ID = 'ytkit-settings-visual-v5';

    // Presentation-only index shared by the in-page panel, popup-search tests,
    // and the generated README. Canonical schema categories stay untouched.
    const SHORTS_SETTING_KEYS = Object.freeze([
        'removeAllShorts',
        'hideShortsOnHome',
        'hideShortsInSubscriptions',
        'hideShortsInSearch',
        'hideShortsBesideVideos',
        'hideShortsOnChannels',
        'redirectShorts',
        'disablePlayOnHover',
        'shortsSpeedControl',
        'shortsAutoAdvance',
        'stopShortsLooping',
        'hideShortsShopStickers',
        'hideShortsRemix',
        'shortsAsRegularVideo',
        'shortsDailyLimitMin',
        'shortsDailyLimitMode',
        'shortsWatchTimeToday'
    ]);
    const SHORTS_PANEL_SETTING_KEYS = SHORTS_SETTING_KEYS;

    function createShortsLedgerPresentation(settings = {}, translate = (_key, fallback) => fallback, nowValue = new Date()) {
        let now = nowValue instanceof Date ? new Date(nowValue.getTime()) : new Date(nowValue);
        if (!Number.isFinite(now.getTime())) now = new Date();
        const today = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, '0'),
            String(now.getDate()).padStart(2, '0')
        ].join('-');
        const raw = settings?.shortsWatchTimeToday || {};
        const isToday = raw.date === today;
        const seconds = isToday && Number.isFinite(Number(raw.seconds))
            ? Math.max(0, Math.floor(Number(raw.seconds)))
            : 0;
        const snoozeUntil = isToday && Number.isFinite(Number(raw.snoozeUntil))
            ? Math.max(0, Math.floor(Number(raw.snoozeUntil)))
            : 0;
        const minutes = seconds > 0 ? Math.max(1, Math.ceil(seconds / 60)) : 0;
        const parts = [minutes > 0
            ? String(translate('settingsShortsLedgerSummary', '{minutes} min watched today.'))
                .replace('{minutes}', String(minutes))
            : String(translate('settingsShortsLedgerEmpty', 'No Shorts watch time recorded today.'))];
        if (snoozeUntil > now.getTime()) {
            const time = new Intl.DateTimeFormat(globalThis.YTKitCore?.formatLocale?.(), {
                hour: 'numeric',
                minute: '2-digit'
            }).format(new Date(snoozeUntil));
            parts.push(String(translate('settingsShortsLedgerSnooze', 'Snoozed until {time}.'))
                .replace('{time}', time));
        }
        return {
            id: 'shortsWatchTimeToday',
            name: String(translate('settingsShortsLedgerName', 'Shorts today')),
            description: parts.join(' '),
            group: 'Content',
            icon: 'clock',
            type: 'info',
            i18nResolved: true
        };
    }

    function refreshShortsLedgerPresentation(
        root = globalThis.document,
        settings = {},
        translate = (_key, fallback) => fallback,
        nowValue = new Date()
    ) {
        const card = root?.querySelector?.(
            '.ytkit-feature-card[data-feature-id="shortsWatchTimeToday"]'
        );
        if (!card) return false;
        const presentation = createShortsLedgerPresentation(settings, translate, nowValue);
        const name = card.querySelector?.('.ytkit-feature-name');
        const description = card.querySelector?.('.ytkit-feature-desc');
        if (name) name.textContent = presentation.name;
        if (description) description.textContent = presentation.description;
        card.title = presentation.description || presentation.name;
        card.setAttribute?.('aria-label', presentation.name);
        if (card.dataset) {
            card.dataset.searchText = [
                presentation.name,
                presentation.description,
                presentation.id,
                presentation.group,
                presentation.type
            ].join(' ').toLowerCase();
        }
        return true;
    }

    const SETTINGS_CATEGORY_SECTIONS = Object.freeze({
        'Video Player': [
            { labelKey: 'settingsSectionPlaybackQuality', fallback: 'Playback & quality', match: /^(persistentSpeed|codecSelector|autoMaxResolution|autoMaxSkipUpscaled|forceH264|forceStandardFps|musicVideoSpeedLock|pitchFollowsSpeed|qualityProfileMatrix|perChannelSpeed|fineSpeedControl|customSpeedButtons|speedIndicatorOverlay|speedThroughSilence)$/ },
            { labelKey: 'settingsSectionTransformDisplay', fallback: 'Transform & display', match: /^(videoRotation|videoFlip|videoZoom|videoVisualFilters|photosensitiveFlashProtection|cinemaAmbientGlow|fitPlayerToWindow|adaptiveLiveLayout|fullscreenScroll|fullscreenOnDoubleClick|autoTheaterMode|miniPlayerBar|popOutPlayer|disableMiniPlayer|hideVideoEndContent|hideJumpAheadButton|hiddenPlayerControlsManager|playbackStatsOverlay|pipButton|frameByFrameButtons|chapterJumpButtons|hideAirplayButton|videoLoopButton|abLoop|sleepTimer)$/ },
            { labelKey: 'settingsSectionAudio', fallback: 'Audio', match: /^(audio|volume|mono|disableLoudness|preferDescriptive|notifyAutoDubbed)/ },
            { labelKey: 'settingsSectionCaptureSubtitles', fallback: 'Capture & subtitles', match: /^(downloadScreenshotFormat|videoScreenshot|downloadSubtitlesWithScreenshot|subtitleStyling|dualLanguageSubtitles)$/ },
            { labelKey: 'settingsSectionPlayerStateControls', fallback: 'Player state & controls', match: /.*/ }
        ],
        Playback: [
            { labelKey: 'settingsSectionSession', fallback: 'Session', match: /^(autoDismissStillWatching|resumePlayback|rememberVolume|pauseOtherTabs|autoPauseOnSwitch|disableAutoplayNext|preventAutoplay|ageRestrictionBypass|autoDismissContentWarning)$/ },
            { labelKey: 'settingsSectionTiming', fallback: 'Timing', match: /^(remainingTimeDisplay|showPlaylistDuration|showTimeInTabTitle|liveSpeedReset|scrollWheelSpeed|playbackSpeedOSD)$/ },
            { labelKey: 'settingsSectionCaptionsNavigation', fallback: 'Captions & navigation', match: /^(autoSubtitles|skipAutoCaptions|captionTiming|autoSubtitlesWhenMuted|subtitlesOnRewind|autoOpenChapters|autoOpenTranscript|preloadComments|reversePlaylist)$/ },
            { labelKey: 'settingsSectionRecoveryFullscreen', fallback: 'Recovery & fullscreen', match: /.*/ }
        ],
        Comments: [
            { labelKey: 'settingsSectionComposition', fallback: 'Composition', match: /^(hideCommentComposer|hideCommentReplyButton|chatStyleComments|commentDraft)$/ },
            { labelKey: 'settingsSectionThreadBehavior', fallback: 'Thread behavior', match: /^(hidePinnedComments|hideCommentDislikeButton|autoExpandComments|commentEnhancements|sortCommentsNewest|creatorCommentHighlight)$/ },
            { labelKey: 'settingsSectionDiscoveryTranslation', fallback: 'Discovery & translation', match: /^(commentSearch|commentNavigator|commentTranslate)$/ },
            { labelKey: 'settingsSectionFilters', fallback: 'Filters', match: /.*/ }
        ],
        'Watch Page': [
            { labelKey: 'settingsSectionTranscriptAi', fallback: 'Transcript & AI', match: /^(transcriptAiHandoff|transcriptViewer|aiVideoSummary|keyMoments|copyChapterMarkdown|localAiSummary|localAiTranscriptQa|describePausedFrame|transcriptQaLane|researchTranscriptIndex|researchTranscriptSearchPanel|researchSpacedReview)$/ },
            { labelKey: 'settingsSectionPlayerChrome', fallback: 'Player chrome', match: /^(removeScrubber|softBottomGradient|hideSeekChip|keepControlsWhileSeeking|hideChannelWatermark|alwaysShowProgressBar|autoSkipChapters|chapterNavButtons|hideAutoplayToggle|floatingLogoOnWatch|stickyVideo|scrollToPlayer|playlistEnhancer|playlistSearch|watchPageTabs|focusedMode|zenMode)$/ },
            // YouTube's own AI surfaces, kept together so the whole answer to
            // "turn this off" is visible at once. These sit ahead of Page
            // elements deliberately: that section's alternates are unanchored
            // and would otherwise absorb hideAskAi/hideGeminiButtons/
            // hideAiSummary by prefix.
            { labelKey: 'settingsSectionAiContent', fallback: 'AI content', match: /^(hideAskAi|hideGeminiButtons|hideAiSummary)$/ },
            { labelKey: 'settingsSectionPageElements', fallback: 'Page elements', match: /^(hiddenWatchElementsManager|hidePaidContentOverlay|hideInfoPanels|hideRelatedVideos|hideDescription|hideMerch|hideAsk|hideGemini|hideAi|hideHashtags|hideComment|condenseComments|hidePaidPromotionWatch|hideChannelJoinButton|hideFundraiser|hiddenActionButtonsManager|hideInfoCards)/ },
            { labelKey: 'settingsSectionInsightsNotes', fallback: 'Insights & notes', match: /^(preciseViewCounts|videoInsights|showChannelVideoCount|timestampBookmarks|videoNotes|watchTimeTracker|likeViewRatio|channelAgeDisplay|channelSubCount|redditComments|watchHistoryAnalytics|returnDislike|returnDislikeOnCards|monetizationIndicator)$/ },
            { labelKey: 'settingsSectionSharingActions', fallback: 'Sharing & actions', match: /.*/ }
        ],
        Content: [
            { labelKey: 'settingsSectionFeedVisibility', fallback: 'Feed visibility', match: /^(hideWatchedVideos|searchFilterDefaults|searchHide|hideCollaborations|hideVideosFromHome|titleNormalization|watchProgress|antiTranslate|notInterestedButton|thumbnail|watchLaterQuickAdd|grayscaleThumbnails|openInNewTab|hideLatestPosts)$/ },
            { labelKey: 'settingsSectionShortsDiscovery', fallback: 'Shorts controls', match: /^(removeAllShorts|hideShortsOnHome|hideShortsInSubscriptions|hideShortsInSearch|hideShortsBesideVideos|hideShortsOnChannels|redirectShorts|disablePlayOnHover|shortsSpeedControl|shortsAutoAdvance|stopShortsLooping|hideShortsShopStickers|hideShortsRemix|shortsAsRegularVideo|shortsDailyLimitMin|shortsDailyLimitMode|shortsWatchTimeToday)$/ },
            { labelKey: 'settingsSectionSponsorblockDearrow', fallback: 'SponsorBlock & DeArrow', match: /^(sponsorBlock|sbPerChannelProfiles|deArrow)/ },
            { labelKey: 'settingsSectionFeedToolsAutomation', fallback: 'Feed tools & automation', match: /.*/ }
        ],
        'Home / Subscriptions': [
            { labelKey: 'settingsSectionFeedLayout', fallback: 'Feed layout', match: /^(hideHomeFeed|videosPerRow|titleCaseTransform|subscriptionsGrid|homepageGridAlign|fullWidthSubscriptions|listFeedLayout|viewsOnSeparateLine|fullTitles|videoAgeColors|disableInfiniteScroll|hideQueueOnThumbnails)$/ },
            { labelKey: 'settingsSectionHeader', fallback: 'Header', match: /^(hideCreateButton|hideVoiceSearch|logoToSubscriptions|widenSearchBar|hideOwnAvatar|compactUnfixedHeader|hideNotificationBadge)$/ },
            { labelKey: 'settingsSectionNavigation', fallback: 'Navigation', match: /^(hiddenGuideElementsManager|classicSidebar|sidebarChannelsByName|hideSidebar|quickLinkMenu|rssFeedLink|redirectHomeToSubs|redirectToVideosTab)$/ },
            { labelKey: 'settingsSectionDiscovery', fallback: 'Discovery', match: /.*/ }
        ],
        Theme: [
            { labelKey: 'settingsSectionStartingLook', fallback: 'Starting look', match: /^(presetClassicLook|presetAstraLook|restoreNativeYouTubeUi)$/ },
            { labelKey: 'settingsSectionShape', fallback: 'Corners', match: /^(uiStyleManager|squareAvatars|squareSearchBar)$/ },
            { labelKey: 'settingsSectionFoundation', fallback: 'Foundation', match: /^(uiFontFamily|titleFontFamily|colorThemeManager|uiFontSize|themeAccentColor)$/ },
            { labelKey: 'settingsSectionDensity', fallback: 'Density', match: /^(styledFilterChips|compactLayout|thinScrollbar|cleanUiPreset)$/ },
            { labelKey: 'settingsSectionCustomCss', fallback: 'Custom CSS', match: /^customCssInjection$/ },
            { labelKey: 'settingsSectionSurfaces', fallback: 'Surfaces', match: /.*/ }
        ],
        'Live Chat': [
            { labelKey: 'settingsSectionPresentation', fallback: 'Presentation', match: /^(hideLiveChatEngagement|premiumLiveChat|stickyChat)$/ },
            { labelKey: 'settingsSectionVisibility', fallback: 'Visibility', match: /^hiddenChatElementsManager$/ },
            { labelKey: 'settingsSectionMessages', fallback: 'Messages', match: /.*/ }
        ],
        Downloads: [
            { labelKey: 'settingsSectionFormats', fallback: 'Formats', match: /^(downloadQuality|downloadVideoFormat|downloadAudioFormat)$/ },
            { labelKey: 'settingsSectionEntryPoints', fallback: 'Entry points', match: /^(showLocalDownloadButton|videoContextMenu)$/ },
            { labelKey: 'settingsSectionAutomation', fallback: 'Automation', match: /^(autoDownloadOnVisit|subtitleDownload)$/ },
            { labelKey: 'settingsSectionToolsHealth', fallback: 'Tools & health', match: /.*/ }
        ],
        Advanced: [
            { labelKey: 'settingsSectionNotifications', fallback: 'Notifications', match: /^chronologicalNotifications$/ },
            { labelKey: 'settingsSectionPerformance', fallback: 'Performance', match: /^(enableCPU_Tamer|disableSpaNavigation|storageQuotaLRU)$/ },
            { labelKey: 'settingsSectionDiagnostics', fallback: 'Diagnostics', match: /^(enableHandleRevealer|showStatisticsDashboard|debugMode|diagnosticLog|selectorHealthPanel)$/ },
            { labelKey: 'settingsSectionProfilesWellbeing', fallback: 'Profiles & wellbeing', match: /.*/ }
        ]
    });

    const SETTINGS_VISUAL_SYSTEM_CSS = `
        /* Astra Deck settings visual system v5. Shared settings workspace. */
        #ytkit-settings-panel {
            inset: auto;
            margin: 0;
            --ytkit-v3-bg: #191b1f;
            --ytkit-v3-rail: #141518;
            --ytkit-v3-panel: #202226;
            --ytkit-v3-surface: #25272c;
            --ytkit-v3-surface-raised: #30333a;
            --ytkit-v3-hover: rgba(220,222,228,0.06);
            --ytkit-v3-border: #34363c;
            --ytkit-v3-border-strong: #50535c;
            --ytkit-v3-control-stroke: #41444c;
            --ytkit-v3-text: #f1f1f3;
            --ytkit-v3-muted: #b0b3bc;
            --ytkit-v3-subtle: #a5a8af;
            --ytkit-v3-accent: #ff6259;
            --ytkit-v3-accent-rgb: 255,98,89;
            /* Filled controls carrying white text need a darker coral than
               the highlight accent: #fff on #ff5a4f is 3.08:1 (fails AA). */
            --ytkit-v3-accent-fill: #ce3c35;
            --ytkit-v3-accent-fill-hover: #b9302a;
            --ytkit-v3-success: #45d978;
            --ytkit-v3-danger: #ff7a86;
            /* Known-breakage notices. 10.77:1 on --ytkit-v3-bg. */
            --ytkit-v3-warning: #f6b863;
            /* Toggle parts. The off thumb is what tells you the state, so it
               has to stand off its track (6.0:1 here). It was near-white, as
               bright as the on thumb, so a column of off switches read as on
               at a glance; the muted grey matches the Quick Controls switch. */
            --ytkit-v3-switch-track-off: var(--ytkit-v3-surface-raised);
            --ytkit-v3-switch-stroke-off: rgba(151,178,208,0.30);
            --ytkit-v3-switch-thumb-off: #b0b3bc;
            --ytkit-v3-switch-thumb-on: #ffffff;
            /* Userscript-only panes still consume the original settings token
               names through inline styles. Keep them on the same semantic lane
               so a light panel cannot retain a dark card or low-contrast copy. */
            --ytkit-bg-base: var(--ytkit-v3-bg);
            --ytkit-bg-elevated: var(--ytkit-v3-rail);
            --ytkit-bg-surface: var(--ytkit-v3-surface);
            --ytkit-bg-hover: var(--ytkit-v3-hover);
            --ytkit-bg-active: var(--ytkit-v3-surface-raised);
            --ytkit-border: var(--ytkit-v3-border);
            --ytkit-border-subtle: var(--ytkit-v3-control-stroke);
            --ytkit-text-primary: var(--ytkit-v3-text);
            --ytkit-text-secondary: var(--ytkit-v3-muted);
            --ytkit-text-muted: var(--ytkit-v3-subtle);
            --ytkit-accent: var(--ytkit-v3-accent);
            --ytkit-accent-soft: rgba(var(--ytkit-v3-accent-rgb),0.12);
            --ytkit-success: var(--ytkit-v3-success);
            --ytkit-error: var(--ytkit-v3-danger);
            /* Above YouTube player chrome and ad overlays (was the folded
               "premium refresh" layer's job before v4 became the SSOT). */
            z-index: 2147483646 !important;
            width: min(1540px, calc(100vw - 40px)) !important;
            height: min(94vh, 920px) !important;
            max-height: min(94vh, 920px) !important;
            border: 1px solid var(--ytkit-v3-border-strong) !important;
            border-radius: 12px !important;
            background: var(--ytkit-v3-bg) !important;
            color: var(--ytkit-v3-text) !important;
            box-shadow: 0 28px 80px rgba(0,0,0,0.52) !important;
            color-scheme: dark !important;
            font-family: Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif !important;
            font-size: 15px !important;
            line-height: 1.45 !important;
            overflow: hidden !important;
        }

        #ytkit-settings-panel:modal {
            inset: auto !important;
            top: 50% !important;
            right: auto !important;
            bottom: auto !important;
            left: 50% !important;
            margin: 0 !important;
        }

        #ytkit-overlay {
            z-index: 2147483645 !important;
        }

        #ytkit-settings-panel .ytkit-header {
            display: grid !important;
            grid-template-columns: 260px minmax(320px, 1fr) auto !important;
            grid-template-areas: "brand search actions" !important;
            align-items: center !important;
            gap: 20px !important;
            min-height: 64px !important;
            padding: 0 20px !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            background: var(--ytkit-v3-bg) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-brand {
            grid-area: brand !important;
            display: flex !important;
            align-items: center !important;
            gap: 12px !important;
            min-width: 0 !important;
            padding: 0 !important;
        }

        #ytkit-settings-panel .ytkit-brand-mark {
            display: grid !important;
            place-items: center !important;
            width: 34px !important;
            height: 34px !important;
            min-width: 34px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-brand-image {
            width: 30px !important;
            height: 30px !important;
            object-fit: contain !important;
        }

        #ytkit-settings-panel .ytkit-brand-copy {
            display: flex !important;
            flex-direction: row !important;
            align-items: baseline !important;
            gap: 12px !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-brand-lockup {
            display: inline-flex !important;
            flex: 0 1 auto !important;
            flex-direction: row !important;
            align-items: baseline !important;
            gap: 12px !important;
            min-width: 0 !important;
            white-space: nowrap !important;
        }

        #ytkit-settings-panel .ytkit-eyebrow {
            color: var(--ytkit-v3-text) !important;
            font-size: 16px !important;
            font-weight: 700 !important;
            line-height: 1 !important;
            letter-spacing: -0.01em !important;
            text-transform: none !important;
            white-space: nowrap !important;
        }

        /* "Settings" is a label beside the product name, not a second brand.
           It was coral, uppercase and letterspaced, which put the loudest
           colour in the header on the least useful word. */
        #ytkit-settings-panel .ytkit-title {
            margin: 0 !important;
            padding-inline-start: 12px !important;
            border-inline-start: 1px solid var(--ytkit-v3-border-strong) !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 16px !important;
            font-weight: 400 !important;
            line-height: 1 !important;
            letter-spacing: 0 !important;
            text-transform: none !important;
            white-space: nowrap !important;
        }

        #ytkit-settings-panel .ytkit-brand-intro,
        #ytkit-settings-panel .ytkit-brand-badges {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-command-search {
            grid-area: search !important;
            position: relative !important;
            width: 100% !important;
            height: 42px !important;
            min-height: 42px !important;
            margin: 0 !important;
            /* An older sheet left 6px of bottom padding here, so the input
               (height: 100%) stopped 6px short of the box and its focus ring
               drew a second line above the box's own bottom edge. */
            padding: 0 !important;
            border: 0 !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-surface) !important;
            box-shadow: inset 0 0 0 1px var(--ytkit-v3-border) !important;
            overflow: hidden !important;
        }

        #ytkit-settings-panel .ytkit-command-search .ytkit-search-input {
            height: 100% !important;
            min-height: 0 !important;
            padding: 0 var(--ytkit-search-room, 50px) 0 44px !important;
            text-overflow: ellipsis !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 15px !important;
            font-weight: 480 !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-command-search .ytkit-search-input::placeholder {
            color: var(--ytkit-v3-subtle) !important;
            opacity: 1 !important;
        }

        #ytkit-settings-panel .ytkit-command-search .ytkit-search-icon {
            left: 15px !important;
            width: 18px !important;
            height: 18px !important;
            color: var(--ytkit-v3-muted) !important;
        }

        #ytkit-settings-panel .ytkit-search-meta {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-search-clear {
            width: 36px !important;
            min-width: 36px !important;
            height: 36px !important;
            min-height: 36px !important;
            border: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
        }

        #ytkit-settings-panel .ytkit-header-actions {
            grid-area: actions !important;
            display: flex !important;
            align-items: center !important;
            gap: 14px !important;
        }

        #ytkit-settings-panel .ytkit-header-live {
            min-height: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 500 !important;
            box-shadow: none !important;
            white-space: nowrap !important;
        }

        /* A status light, so it takes the status colour. The accent red read
           as a recording or error light beside a label that means "all good". */
        #ytkit-settings-panel .ytkit-header-live-dot {
            display: block !important;
            width: 8px !important;
            height: 8px !important;
            border-radius: 50% !important;
            background: var(--ytkit-v3-success) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-close {
            width: 36px !important;
            min-width: 36px !important;
            height: 36px !important;
            min-height: 36px !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 8px !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-close:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        /* Userscript-only "Updated to vX" note between header and body. */
        #ytkit-settings-panel .ytkit-release-note {
            display: flex !important;
            flex: 0 0 auto !important;
            flex-wrap: wrap !important;
            align-items: center !important;
            gap: 8px 12px !important;
            padding: 10px 20px !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            background: rgba(var(--ytkit-v3-accent-rgb), 0.08) !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 13px !important;
            line-height: 1.4 !important;
        }

        #ytkit-settings-panel .ytkit-release-note-copy {
            display: flex !important;
            flex: 1 1 260px !important;
            flex-wrap: wrap !important;
            gap: 4px 8px !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-release-note-copy span {
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-release-note-open,
        #ytkit-settings-panel .ytkit-release-note-dismiss {
            display: inline-flex !important;
            align-items: center !important;
            min-height: 30px !important;
            padding: 0 12px !important;
            border-radius: 8px !important;
            border: 1px solid var(--ytkit-v3-control-stroke) !important;
            background: var(--ytkit-v3-surface) !important;
            color: var(--ytkit-v3-text) !important;
            font: inherit !important;
            font-weight: 600 !important;
            text-decoration: none !important;
            cursor: pointer !important;
        }

        #ytkit-settings-panel .ytkit-release-note-open {
            border-color: rgba(var(--ytkit-v3-accent-rgb), 0.45) !important;
            color: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-release-note-open:hover,
        #ytkit-settings-panel .ytkit-release-note-dismiss:hover {
            background: var(--ytkit-v3-surface-raised) !important;
        }

        #ytkit-settings-panel .ytkit-release-note-open:hover {
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-body {
            display: grid !important;
            grid-template-columns: 260px minmax(0, 1fr) !important;
            min-height: 0 !important;
            background: var(--ytkit-v3-bg) !important;
        }

        #ytkit-settings-panel .ytkit-sidebar {
            display: flex !important;
            flex-direction: column !important;
            width: auto !important;
            min-width: 0 !important;
            height: auto !important;
            padding: 14px 12px 12px !important;
            gap: 0 !important;
            border: 0 !important;
            border-right: 1px solid var(--ytkit-v3-border) !important;
            background: var(--ytkit-v3-rail) !important;
            box-shadow: none !important;
            overflow: hidden !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-top,
        #ytkit-settings-panel .ytkit-nav-meta,
        #ytkit-settings-panel .ytkit-nav-state,
        #ytkit-settings-panel .ytkit-nav-arrow {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-nav-group-label {
            display: block !important;
            margin: 14px 10px 5px !important;
            color: var(--ytkit-v3-subtle) !important;
            font-size: 10px !important;
            font-weight: 720 !important;
            line-height: 1.2 !important;
            letter-spacing: 0.105em !important;
            text-transform: uppercase !important;
            user-select: none !important;
        }

        #ytkit-settings-panel .ytkit-nav-group-label:first-child {
            margin-top: 4px !important;
        }

        #ytkit-settings-panel .ytkit-nav-list {
            display: flex !important;
            flex: 1 1 auto !important;
            flex-direction: column !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            padding: 0 !important;
            gap: 2px !important;
            overflow: auto !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn {
            position: relative !important;
            display: grid !important;
            grid-template-columns: 28px minmax(0, 1fr) auto !important;
            align-items: center !important;
            gap: 10px !important;
            width: 100% !important;
            min-width: 0 !important;
            min-height: 42px !important;
            margin: 0 !important;
            padding: 0 12px !important;
            border: 0 !important;
            border-radius: 6px !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            box-shadow: none !important;
            text-align: start !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn::before {
            content: "" !important;
            position: absolute !important;
            top: 10px !important;
            bottom: 10px !important;
            inset-inline-start: 0 !important;
            width: 2px !important;
            border-radius: 0 !important;
            background: transparent !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active {
            border: 0 !important;
            background: rgba(var(--ytkit-v3-accent-rgb),0.075) !important;
            color: var(--ytkit-v3-text) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active::before {
            background: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-nav-icon {
            display: grid !important;
            place-items: center !important;
            width: 24px !important;
            height: 24px !important;
            min-width: 24px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: currentColor !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-nav-icon svg {
            width: 18px !important;
            height: 18px !important;
        }

        #ytkit-settings-panel .ytkit-nav-copy {
            display: block !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-nav-label {
            display: block !important;
            overflow: hidden !important;
            color: inherit !important;
            font-size: 15px !important;
            font-weight: 610 !important;
            line-height: 1.25 !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
        }

        /* Every category shows its enabled/total count, not just the open one.
           Hiding the rest meant the only way to find out where your settings
           actually were was to click all ten. */
        #ytkit-settings-panel .ytkit-nav-count {
            display: inline !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-subtle) !important;
            font-size: 11px !important;
            font-weight: 600 !important;
            font-variant-numeric: tabular-nums !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active .ytkit-nav-count {
            display: inline !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-footer {
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
            min-height: 44px !important;
            margin: 12px 4px 0 !important;
            padding: 8px 6px 0 !important;
            border: 0 !important;
            border-top: 1px solid var(--ytkit-v3-border) !important;
            background: transparent !important;
        }

        /* html:not([dark]) repeats the rule: an older light sheet in ytkit.js
           paints these two icon links as grey tiles with a higher-specificity
           selector, so the rail footer looked different in each theme. */
        #ytkit-settings-panel .ytkit-github,
        html:not([dark]) #ytkit-settings-panel .ytkit-github {
            width: 36px !important;
            min-width: 36px !important;
            height: 36px !important;
            min-height: 36px !important;
            border: 0 !important;
            border-radius: 8px !important;
            background: transparent !important;
            color: var(--ytkit-v3-subtle) !important;
        }

        #ytkit-settings-panel .ytkit-github:hover,
        html:not([dark]) #ytkit-settings-panel .ytkit-github:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-version {
            margin-left: auto !important;
            padding: 0 !important;
            border: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-subtle) !important;
            font-size: 11px !important;
        }

        #ytkit-settings-panel .ytkit-content {
            min-width: 0 !important;
            padding: 18px 34px 34px !important;
            background: var(--ytkit-v3-bg) !important;
            scrollbar-gutter: stable !important;
        }

        #ytkit-settings-panel .ytkit-pane-header {
            position: sticky !important;
            top: 0 !important;
            z-index: 4 !important;
            display: grid !important;
            grid-template-columns: minmax(250px, 1fr) minmax(320px, 0.95fr) auto !important;
            align-items: center !important;
            gap: 28px !important;
            min-height: 90px !important;
            margin: 0 !important;
            padding: 0 0 14px !important;
            border: 0 !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            background: var(--ytkit-v3-bg) !important;
            box-shadow: 0 -20px 0 var(--ytkit-v3-bg) !important;
            isolation: isolate !important;
        }

        #ytkit-settings-panel .ytkit-pane-title {
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-pane-eyebrow {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-pane-meta {
            display: flex !important;
            align-items: center !important;
            gap: 0 !important;
            margin-top: 7px !important;
            color: var(--ytkit-v3-subtle) !important;
            font-size: 11px !important;
            font-weight: 560 !important;
        }

        #ytkit-settings-panel .ytkit-pane-chip {
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: inherit !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-pane-chip + .ytkit-pane-chip::before {
            content: "·" !important;
            margin: 0 7px !important;
            color: var(--ytkit-v3-border-strong) !important;
        }

        #ytkit-settings-panel .ytkit-pane-title h2 {
            margin: 0 !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 29px !important;
            font-weight: 720 !important;
            line-height: 1.15 !important;
            letter-spacing: -0.025em !important;
        }

        #ytkit-settings-panel .ytkit-pane-description {
            display: block !important;
            max-width: 720px !important;
            margin: 5px 0 0 !important;
            overflow: hidden !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 14px !important;
            font-weight: 440 !important;
            line-height: 1.4 !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
        }

        #ytkit-settings-panel .ytkit-pane-context {
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            min-width: 0 !important;
            border-inline-start: 1px solid var(--ytkit-v3-border) !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-item {
            min-width: 0 !important;
            padding: 2px 16px !important;
            border-inline-end: 1px solid var(--ytkit-v3-border) !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-label,
        #ytkit-settings-panel .ytkit-pane-context-value {
            display: block !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-label {
            color: var(--ytkit-v3-subtle) !important;
            font-size: 10px !important;
            font-weight: 520 !important;
            line-height: 1.35 !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-value {
            margin-top: 2px !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 12px !important;
            font-weight: 640 !important;
            line-height: 1.35 !important;
        }

        #ytkit-settings-panel .ytkit-pane.ytkit-search-active .ytkit-pane-context {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-pane-actions {
            display: flex !important;
            align-items: center !important;
            gap: 10px !important;
            flex: 0 0 auto !important;
            /* Pin to the last grid column: the middle context block is
               conditional (absent on panes without select features, hidden
               during search), and auto-placement would otherwise float the
               actions into the 320px middle column. */
            grid-column: -2 / -1 !important;
            justify-self: end !important;
        }

        #ytkit-settings-panel .ytkit-reset-group-btn {
            min-height: 38px !important;
            padding: 0 10px !important;
            border: 0 !important;
            border-radius: 8px !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 620 !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-reset-group-btn:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-toggle-all {
            min-height: 38px !important;
            padding: 0 !important;
            border: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-toggle-all > span {
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 620 !important;
            letter-spacing: 0 !important;
        }

        #ytkit-settings-panel .ytkit-features-grid {
            display: block !important;
            margin: 14px 0 0 !important;
            padding: 0 !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 10px !important;
            background: var(--ytkit-v3-panel) !important;
            overflow: hidden !important;
        }

        #ytkit-settings-panel .ytkit-feature-card {
            position: relative !important;
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) minmax(190px, 300px) !important;
            align-items: center !important;
            gap: 32px !important;
            width: 100% !important;
            min-height: 76px !important;
            margin: 0 !important;
            padding: 12px 18px !important;
            border: 0 !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 0 !important;
            background: rgba(255,255,255,0.008) !important;
            box-shadow: none !important;
            color: var(--ytkit-v3-text) !important;
            overflow: visible !important;
        }

        #ytkit-settings-panel .ytkit-feature-card:first-child {
            border-top: 0 !important;
        }

        #ytkit-settings-panel .ytkit-feature-card:last-child {
            border-bottom: 0 !important;
        }

        #ytkit-settings-panel .ytkit-feature-card.ytkit-card-enabled {
            border-color: var(--ytkit-v3-border) !important;
            background: rgba(var(--ytkit-v3-accent-rgb),0.055) !important;
            box-shadow: none !important;
            transform: none !important;
        }

        #ytkit-settings-panel .ytkit-feature-card.ytkit-card-enabled::before {
            content: "" !important;
            display: block !important;
            position: absolute !important;
            top: 0 !important;
            bottom: 0 !important;
            inset-inline-start: 0 !important;
            width: 3px !important;
            background: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-feature-card:hover,
        #ytkit-settings-panel .ytkit-feature-card:focus-within {
            border-color: var(--ytkit-v3-border) !important;
            background: rgba(255,255,255,0.045) !important;
            box-shadow: none !important;
            transform: none !important;
        }

        #ytkit-settings-panel .ytkit-feature-card::before,
        #ytkit-settings-panel .ytkit-feature-card::after,
        #ytkit-settings-panel .ytkit-feature-card.ytkit-has-preview::after {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-info-card {
            grid-column: 1 / -1 !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner,
        #ytkit-settings-panel .ytkit-mediadl-banner[data-state] {
            margin: 0 0 10px !important;
            padding: 4px 4px 18px !important;
            border: 0 !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__top {
            gap: 18px !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__main {
            gap: 12px !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__title {
            color: var(--ytkit-v3-text) !important;
            font-size: 14px !important;
            font-weight: 650 !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__status {
            color: var(--ytkit-v3-muted) !important;
            font-size: 12.5px !important;
            line-height: 1.45 !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__actions {
            gap: 4px !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__btn {
            min-height: 40px !important;
            padding: 0 10px !important;
            border: 0 !important;
            border-radius: 8px !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 12.5px !important;
            font-weight: 620 !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__btn:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__btn--accent,
        #ytkit-settings-panel .ytkit-mediadl-banner__btn.is-success {
            background: var(--ytkit-v3-accent-fill) !important;
            color: #fff !important;
        }

        #ytkit-settings-panel .ytkit-feature-main {
            display: grid !important;
            grid-template-columns: 30px minmax(0, 1fr) !important;
            align-items: center !important;
            gap: 14px !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-feature-meta,
        #ytkit-settings-panel .ytkit-feature-badge {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-feature-glyph {
            display: grid !important;
            place-items: center !important;
            width: 28px !important;
            height: 28px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-feature-glyph svg {
            width: 20px !important;
            height: 20px !important;
        }

        #ytkit-settings-panel .ytkit-feature-info {
            display: block !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-feature-name {
            margin: 0 !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 16px !important;
            font-weight: 650 !important;
            line-height: 1.3 !important;
            letter-spacing: -0.008em !important;
        }

        #ytkit-settings-panel .ytkit-feature-desc {
            display: block !important;
            max-width: 640px !important;
            margin: 4px 0 0 !important;
            overflow: hidden !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 14px !important;
            font-weight: 430 !important;
            line-height: 1.4 !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
        }

        /* Known-breakage notice. Wraps, unlike the description above it: this
           is the one line on the card the user has to actually read. */
        #ytkit-settings-panel .ytkit-feature-broken-note {
            display: block !important;
            max-width: 640px !important;
            margin: 6px 0 0 !important;
            color: var(--ytkit-v3-warning) !important;
            font-size: 13px !important;
            font-weight: 500 !important;
            line-height: 1.45 !important;
            white-space: normal !important;
        }

        #ytkit-settings-panel .ytkit-feature-broken-link {
            color: inherit !important;
            text-decoration: underline !important;
        }

        #ytkit-settings-panel .ytkit-other-copy-note span {
            margin-inline-end: 6px !important;
        }

        #ytkit-settings-panel .ytkit-feature-note-action {
            min-height: 24px !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            background: none !important;
            color: inherit !important;
            font: inherit !important;
            text-decoration: underline !important;
            cursor: pointer !important;
        }

        #ytkit-settings-panel .ytkit-select-shell,
        #ytkit-settings-panel .ytkit-field-shell,
        #ytkit-settings-panel .ytkit-range-shell,
        #ytkit-settings-panel .ytkit-color-shell,
        #ytkit-settings-panel .ytkit-feature-custom {
            justify-self: stretch !important;
            width: 100% !important;
            max-width: 300px !important;
            margin: 0 !important;
        }

        #ytkit-settings-panel .ytkit-select-shell-chrome {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-select {
            width: 100% !important;
            min-height: 44px !important;
            padding: 0 42px 0 14px !important;
            border: 0 !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-surface) !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 14px !important;
            font-weight: 560 !important;
            box-shadow: inset 0 0 0 1px var(--ytkit-v3-control-stroke) !important;
        }

        #ytkit-settings-panel .ytkit-select:hover {
            background: var(--ytkit-v3-surface-raised) !important;
            box-shadow: inset 0 0 0 1px rgba(var(--ytkit-v3-accent-rgb),0.30) !important;
        }

        #ytkit-settings-panel .ytkit-select:focus-visible,
        #ytkit-settings-panel .ytkit-input:focus-visible,
        #ytkit-settings-panel .ytkit-vh-number:focus-visible {
            outline: 0 !important;
            box-shadow: inset 0 0 0 1px rgba(var(--ytkit-v3-accent-rgb),0.80), 0 0 0 3px rgba(var(--ytkit-v3-accent-rgb),0.14) !important;
        }

        /* The command-center reset sheet clears button shadows with
           !important. Keep the actual keyboard lane equally strong so
           :focus-visible remains visible on actions, tabs, and links. */
        #ytkit-settings-panel button:focus-visible,
        #ytkit-settings-panel input:focus-visible,
        #ytkit-settings-panel select:focus-visible,
        #ytkit-settings-panel textarea:focus-visible,
        #ytkit-settings-panel a:focus-visible {
            outline: 0 !important;
            box-shadow: 0 0 0 2px var(--ytkit-v3-bg), 0 0 0 4px rgba(var(--ytkit-v3-accent-rgb), 0.75) !important;
            border-color: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-switch {
            position: relative !important;
            justify-self: end !important;
            width: 46px !important;
            min-width: 46px !important;
            height: 26px !important;
            min-height: 26px !important;
            border: 0 !important;
            border-radius: 6px !important;
            background: transparent !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-switch .ytkit-switch-track {
            position: absolute !important;
            inset: 0 !important;
            border: 0 !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-switch-track-off) !important;
            box-shadow: inset 0 0 0 1px var(--ytkit-v3-switch-stroke-off) !important;
        }

        #ytkit-settings-panel .ytkit-switch .ytkit-switch-thumb {
            top: 3px !important;
            inset-inline-start: 3px !important;
            inset-inline-end: auto !important;
            width: 20px !important;
            height: 20px !important;
            border: 0 !important;
            border-radius: 4px !important;
            background: var(--ytkit-v3-switch-thumb-off) !important;
            box-shadow: 0 1px 4px rgba(0,0,0,0.32) !important;
            transform: none !important;
        }

        #ytkit-settings-panel .ytkit-switch.active .ytkit-switch-track {
            border-color: transparent !important;
            background: var(--ytkit-v3-accent) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-switch.active .ytkit-switch-thumb {
            inset-inline-start: 23px !important;
            inset-inline-end: auto !important;
            background: var(--ytkit-v3-switch-thumb-on) !important;
            transform: none !important;
        }

        /* The toggle's <input> is opacity:0 and this sheet resets the track's
           box-shadow, so without an explicit rule here the panel's primary
           control has NO visible keyboard focus indicator (the lower-
           specificity command-center focus rules lose the !important war). */
        #ytkit-settings-panel .ytkit-switch:focus-within .ytkit-switch-track {
            border-color: var(--ytkit-v3-accent) !important;
            box-shadow: 0 0 0 2px var(--ytkit-v3-bg), 0 0 0 4px rgba(var(--ytkit-v3-accent-rgb), 0.75) !important;
        }

        #ytkit-settings-panel .ytkit-switch-icon {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-textarea-card,
        #ytkit-settings-panel .ytkit-range-card,
        #ytkit-settings-panel .ytkit-color-card,
        #ytkit-settings-panel .ytkit-feature-card:has(.ytkit-feature-custom) {
            grid-template-columns: minmax(0, 1fr) minmax(220px, 360px) !important;
            min-height: 92px !important;
        }

        /* Text, switch and controls are three grid items, so a card with both a
           switch and its own controls wrapped the switch under them. The switch
           keeps its place at the end of the row and the controls go below. */
        #ytkit-settings-panel .ytkit-feature-card:has(> .ytkit-switch):has(> .ytkit-feature-custom) {
            grid-template-columns: minmax(0, 1fr) auto !important;
            row-gap: 12px !important;
        }

        #ytkit-settings-panel .ytkit-feature-card:has(> .ytkit-switch) > .ytkit-feature-custom {
            grid-area: 2 / 1 / auto / -1 !important;
            /* A full width on top of the indent ran past the card's edge. */
            width: auto !important;
            max-width: 480px !important;
            margin-inline-start: 38px !important;
        }

        #ytkit-settings-panel .ytkit-input,
        #ytkit-settings-panel .ytkit-vh-number {
            border: 0 !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-surface) !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 14px !important;
            box-shadow: inset 0 0 0 1px var(--ytkit-v3-control-stroke) !important;
        }

        #ytkit-settings-panel .ytkit-input[aria-invalid="true"] {
            box-shadow: inset 0 0 0 2px var(--ytkit-v3-danger) !important;
        }

        #ytkit-settings-panel .ytkit-sub-features {
            display: block !important;
            margin-block: 0 8px !important;
            margin-inline: 18px 0 !important;
            padding-block: 0 !important;
            padding-inline: 18px 0 !important;
            border: 0 !important;
            border-inline-start: 1px solid rgba(var(--ytkit-v3-accent-rgb),0.28) !important;
            border-radius: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-sub-card {
            min-height: 62px !important;
            padding-block: 10px !important;
        }

        #ytkit-settings-panel .ytkit-sub-card .ytkit-feature-name {
            font-size: 15px !important;
        }

        #ytkit-settings-panel .ytkit-sub-card .ytkit-feature-desc {
            font-size: 13.25px !important;
        }

        #ytkit-settings-panel .ytkit-insights {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-insight-section {
            margin: 0 0 26px !important;
            padding: 0 !important;
            border: 0 !important;
        }

        #ytkit-settings-panel .ytkit-insight-section[data-ytkit-insight-section="recent-activity"] {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-insight-heading {
            margin: 0 0 14px !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 15px !important;
            font-weight: 680 !important;
            line-height: 1.3 !important;
            letter-spacing: 0 !important;
            text-transform: none !important;
        }

        #ytkit-settings-panel .ytkit-insight-card,
        #ytkit-settings-panel .ytkit-status-card,
        #ytkit-settings-panel .ytkit-backup-card {
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-status-hero {
            display: block !important;
            margin: 0 0 10px !important;
            padding: 0 0 14px !important;
            border: 0 !important;
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
            background: transparent !important;
        }

        #ytkit-settings-panel .ytkit-status-hero-icon,
        #ytkit-settings-panel .ytkit-status-hero-copy span {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-status-hero-copy strong {
            color: var(--ytkit-v3-success) !important;
            font-size: 14px !important;
            font-weight: 680 !important;
        }

        #ytkit-settings-panel .ytkit-status-card .ytkit-status-row {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-status-card .ytkit-status-row[data-ytkit-insight="extension"],
        #ytkit-settings-panel .ytkit-status-card .ytkit-status-row[data-ytkit-insight="enabled"],
        #ytkit-settings-panel .ytkit-status-card .ytkit-status-row[data-ytkit-insight="profile"] {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto !important;
            gap: 10px !important;
            min-height: 34px !important;
            padding: 7px 0 !important;
            border: 0 !important;
            background: transparent !important;
        }

        #ytkit-settings-panel .ytkit-status-dot {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-status-label,
        #ytkit-settings-panel .ytkit-status-value {
            color: var(--ytkit-v3-muted) !important;
            font-size: 12.5px !important;
            font-weight: 500 !important;
        }

        #ytkit-settings-panel .ytkit-status-value {
            color: var(--ytkit-v3-text) !important;
            font-weight: 620 !important;
            text-align: right !important;
        }

        #ytkit-settings-panel .ytkit-backup-card .ytkit-status-row {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-footer {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto !important;
            align-items: center !important;
            gap: 24px !important;
            min-height: 58px !important;
            padding: 0 20px !important;
            border: 0 !important;
            border-top: 1px solid var(--ytkit-v3-border) !important;
            background: var(--ytkit-v3-bg) !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-panel-status {
            display: block !important;
            flex: 0 1 auto !important;
            width: auto !important;
            min-height: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 500 !important;
            line-height: 1.4 !important;
            text-align: start !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-panel-status::before,
        #ytkit-settings-panel .ytkit-panel-status::after {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-footer-right,
        #ytkit-settings-panel .ytkit-footer-actions {
            display: flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            gap: 8px !important;
            width: auto !important;
            /* Wrap instead of overflowing. Without this the footer is a single
               unwrappable row, so at a 320 CSS-pixel viewport (WCAG 1.4.10
               reflow) the Done button was pushed 13px past the panel edge and
               could not be clicked. */
            flex-wrap: wrap !important;
            max-width: 100% !important;
        }

        #ytkit-settings-panel #ytkit-reset-active-section {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn {
            min-width: 0 !important;
            min-height: 40px !important;
            padding: 0 14px !important;
            border: 1px solid transparent !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-surface) !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 14px !important;
            font-weight: 620 !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn svg {
            display: block !important;
            width: 16px !important;
            height: 16px !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:hover {
            border-color: var(--ytkit-v3-border-strong) !important;
            background: var(--ytkit-v3-surface-raised) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary {
            min-width: 112px !important;
            padding-inline: 22px !important;
            border-color: transparent !important;
            background: var(--ytkit-v3-accent-fill) !important;
            color: #fff !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary:hover {
            background: var(--ytkit-v3-accent-fill-hover) !important;
            color: #fff !important;
        }

        html:not([dark]) #ytkit-settings-panel {
            --ytkit-v3-bg: #f7f8fa;
            --ytkit-v3-rail: #eceff4;
            --ytkit-v3-panel: #ffffff;
            --ytkit-v3-surface: #eef1f5;
            --ytkit-v3-surface-raised: #e7ebf0;
            --ytkit-v3-hover: rgba(15,23,42,0.045);
            --ytkit-v3-border: rgba(15,23,42,0.10);
            --ytkit-v3-border-strong: rgba(15,23,42,0.16);
            /* 0.07 left selects and text fields with no visible edge on the
               white card; this matches the dark lane's relative weight. */
            --ytkit-v3-control-stroke: rgba(15,23,42,0.16);
            --ytkit-v3-text: #17202b;
            /* Was #5f6b79, 4.33:1 under the selected section's count. */
            --ytkit-v3-muted: #566170;
            /* #7d8997 on #f7f8fa was 3.36:1 — below AA for the placeholder,
               version, and nav-count text that consume this token. #66707d after
               that still read 4.36:1 on the footer behind the version. */
            --ytkit-v3-subtle: #5f6975;
            --ytkit-v3-accent: #bd2e28;
            --ytkit-v3-accent-rgb: 189,46,40;
            --ytkit-v3-success: #168845;
            --ytkit-v3-danger: #b3261e;
            /* The dark lane's amber is 1.36:1 on this ground. 6.01:1 here. */
            --ytkit-v3-warning: #8a5200;
            /* A white thumb on the pale off track was 1.20:1 and the track
               1.15:1 against the card, so an off toggle read as blank space.
               Stroke 3.73:1 on the card, grey thumb 4.17:1 on its track. */
            --ytkit-v3-switch-track-off: #dde2e9;
            --ytkit-v3-switch-stroke-off: #7b8594;
            --ytkit-v3-switch-thumb-off: #5f6b79;
            --ytkit-v3-switch-thumb-on: #ffffff;
            color-scheme: light !important;
            background: var(--ytkit-v3-bg) !important;
            color: var(--ytkit-v3-text) !important;
            box-shadow: 0 28px 80px rgba(15,23,42,0.26) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-header,
        html:not([dark]) #ytkit-settings-panel .ytkit-content,
        html:not([dark]) #ytkit-settings-panel .ytkit-footer {
            background: var(--ytkit-v3-bg) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-sidebar {
            background: var(--ytkit-v3-rail) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-feature-card {
            background: rgba(255,255,255,0.32) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-insights {
            background: rgba(15,23,42,0.012) !important;
        }

        /* Legacy panel classes still ship in the fallback renderer. Keep
           their text legible when YouTube removes its dark attribute. */
        html:not([dark]) #ytkit-settings-panel .ytkit-brand-intro,
        html:not([dark]) #ytkit-settings-panel .ytkit-nav-meta,
        html:not([dark]) #ytkit-settings-panel .ytkit-search-hint,
        html:not([dark]) #ytkit-settings-panel .ytkit-vh-field-copy,
        html:not([dark]) #ytkit-settings-panel .ytkit-vh-form-status {
            color: #5f6b79 !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-pane-eyebrow {
            color: #9b2c2a !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-speed-presets__title,
        html:not([dark]) #ytkit-settings-panel .ytkit-vh-field-label {
            color: #17202b !important;
        }

        @media (max-width: 1180px) and (min-width: 901px) {
            #ytkit-settings-panel .ytkit-header {
                grid-template-columns: 220px minmax(280px, 1fr) auto !important;
                gap: 16px !important;
            }

            #ytkit-settings-panel .ytkit-body {
                grid-template-columns: 210px minmax(0, 1fr) !important;
            }

            #ytkit-settings-panel .ytkit-insights {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-content {
                padding-inline: 32px !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                grid-template-columns: minmax(0, 1fr) auto !important;
            }

            #ytkit-settings-panel .ytkit-pane-context {
                display: none !important;
            }
        }

        @media (max-width: 900px) {
            #ytkit-settings-panel {
                width: min(100vw - 20px, 760px) !important;
                height: min(95vh, 920px) !important;
                max-height: min(95vh, 920px) !important;
                border-radius: 12px !important;
            }

            #ytkit-settings-panel .ytkit-header {
                grid-template-columns: minmax(0, 1fr) auto !important;
                grid-template-areas:
                    "brand actions"
                    "search search" !important;
                gap: 12px !important;
                min-height: auto !important;
                padding: 14px !important;
            }

            #ytkit-settings-panel .ytkit-header-live {
                display: block !important;
                font-size: 12.5px !important;
            }

            #ytkit-settings-panel .ytkit-body {
                display: flex !important;
                flex-direction: column !important;
                min-height: 0 !important;
            }

            #ytkit-settings-panel .ytkit-sidebar {
                display: block !important;
                flex: 0 0 66px !important;
                width: 100% !important;
                min-height: 66px !important;
                height: 66px !important;
                padding: 8px 12px !important;
                border: 0 !important;
                border-bottom: 1px solid var(--ytkit-v3-border) !important;
                overflow: hidden !important;
            }

            #ytkit-settings-panel .ytkit-nav-list {
                display: grid !important;
                grid-template-columns: none !important;
                grid-auto-flow: column !important;
                grid-auto-columns: minmax(142px, 170px) !important;
                width: 100% !important;
                height: 50px !important;
                gap: 4px !important;
                overflow-x: auto !important;
                overflow-y: hidden !important;
            }

            #ytkit-settings-panel .ytkit-nav-group-label,
            #ytkit-settings-panel .ytkit-pane-context {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn {
                min-height: 48px !important;
                padding-inline: 10px !important;
            }

            #ytkit-settings-panel .ytkit-sidebar-footer {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-content {
                flex: 1 1 auto !important;
                padding: 24px !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                grid-template-columns: minmax(0, 1fr) auto !important;
            }

            #ytkit-settings-panel .ytkit-insights {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-footer {
                min-height: 68px !important;
                padding: 10px 16px !important;
            }
        }

        /* At narrow desktop zoom the content viewport can be shorter than
           the command header. A sticky header that is taller than that
           viewport becomes a permanent overlay over every focused control;
           let the header scroll normally in this reflow lane. */
        @media (max-width: 720px) {
            #ytkit-settings-panel .ytkit-pane-header {
                position: static !important;
                min-height: 0 !important;
            }
        }

        @media (max-width: 560px) {
            #ytkit-settings-panel {
                width: 100vw !important;
                height: 100vh !important;
                max-height: 100vh !important;
                border: 0 !important;
                border-radius: 0 !important;
            }

            #ytkit-settings-panel .ytkit-header {
                padding: 12px 14px !important;
            }

            #ytkit-settings-panel .ytkit-brand-copy {
                gap: 9px !important;
            }

            #ytkit-settings-panel .ytkit-brand-lockup {
                gap: 9px !important;
            }

            #ytkit-settings-panel .ytkit-eyebrow {
                font-size: 16px !important;
            }

            #ytkit-settings-panel .ytkit-title {
                font-size: 12px !important;
            }

            #ytkit-settings-panel .ytkit-brand-mark {
                width: 32px !important;
                min-width: 32px !important;
                height: 32px !important;
            }

            #ytkit-settings-panel .ytkit-brand-image {
                width: 28px !important;
                height: 28px !important;
            }

            #ytkit-settings-panel .ytkit-command-search {
                height: 44px !important;
                min-height: 44px !important;
            }

            #ytkit-settings-panel .ytkit-nav-list {
                grid-auto-columns: minmax(144px, 164px) !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn {
                grid-template-columns: 24px minmax(0, 1fr) !important;
                gap: 8px !important;
            }

            #ytkit-settings-panel .ytkit-nav-count {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn.active .ytkit-nav-count {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-header-actions {
                gap: 8px !important;
            }

            #ytkit-settings-panel .ytkit-header-live {
                display: grid !important;
                place-items: center !important;
                width: 14px !important;
                min-width: 14px !important;
                height: 14px !important;
                min-height: 14px !important;
                overflow: visible !important;
                font-size: 0 !important;
            }

            #ytkit-settings-panel .ytkit-header-live-dot {
                display: block !important;
                width: 8px !important;
                height: 8px !important;
                border-radius: 50% !important;
                background: var(--ytkit-v3-success) !important;
                box-shadow: 0 0 0 3px rgba(34,197,94,0.16) !important;
            }

            #ytkit-settings-panel .ytkit-content {
                padding: 20px 18px 28px !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                display: block !important;
                margin-bottom: 14px !important;
                padding-bottom: 16px !important;
            }

            #ytkit-settings-panel .ytkit-pane-title h2 {
                font-size: 24px !important;
            }

            #ytkit-settings-panel .ytkit-pane-actions {
                justify-content: space-between !important;
                margin-top: 14px !important;
            }

            #ytkit-settings-panel .ytkit-feature-card,
            #ytkit-settings-panel .ytkit-textarea-card,
            #ytkit-settings-panel .ytkit-range-card,
            #ytkit-settings-panel .ytkit-color-card,
            #ytkit-settings-panel .ytkit-feature-card:has(.ytkit-feature-custom) {
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 14px !important;
                min-height: 0 !important;
                padding: 16px 0 !important;
            }

            #ytkit-settings-panel .ytkit-feature-card:has(> .ytkit-switch) > .ytkit-feature-custom {
                margin-inline-start: 0 !important;
            }

            #ytkit-settings-panel .ytkit-features-grid {
                padding-inline: 16px !important;
            }

            #ytkit-settings-panel .ytkit-feature-name {
                font-size: 15.5px !important;
            }

            /* No line clamp here. The later top-level .ytkit-feature-desc rule
               sets overflow: visible, and being later it wins — so the clamp
               produced a two-line-tall box with a third line painting outside
               it, sheared horizontally behind the select control. A clamp needs
               overflow: hidden to be a clamp at all. Descriptions wrap fully at
               every width now, which is what the later rule already intended. */
            #ytkit-settings-panel .ytkit-feature-desc {
                font-size: 13px !important;
                display: block !important;
                white-space: normal !important;
            }

            #ytkit-settings-panel .ytkit-select-shell,
            #ytkit-settings-panel .ytkit-field-shell,
            #ytkit-settings-panel .ytkit-range-shell,
            #ytkit-settings-panel .ytkit-color-shell,
            #ytkit-settings-panel .ytkit-feature-custom {
                justify-self: stretch !important;
                width: 100% !important;
                max-width: none !important;
            }

            #ytkit-settings-panel .ytkit-switch {
                justify-self: start !important;
            }

            #ytkit-settings-panel .ytkit-feature-main {
                grid-template-columns: minmax(0, 1fr) !important;
            }

            #ytkit-settings-panel .ytkit-feature-glyph {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-sub-features {
                margin-left: 8px !important;
                padding-left: 14px !important;
            }

            #ytkit-settings-panel .ytkit-footer {
                grid-template-columns: 1fr !important;
                gap: 8px !important;
                min-height: 0 !important;
                padding: 10px 14px !important;
            }

            #ytkit-settings-panel .ytkit-panel-status {
                overflow: hidden !important;
                font-size: 12.5px !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }

            #ytkit-settings-panel .ytkit-footer-right,
            #ytkit-settings-panel .ytkit-footer-actions {
                width: 100% !important;
            }

            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn {
                flex: 1 1 0 !important;
                min-height: 42px !important;
                padding-inline: 10px !important;
            }

            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary {
                min-width: 0 !important;
            }
        }

        /* v5 command-deck parity overrides. Kept after every legacy breakpoint
           so the imagegen-approved hierarchy is the final rendered contract. */
        #ytkit-settings-panel {
            width: min(1540px, calc(100vw - 48px)) !important;
            height: min(calc(100dvh - 48px), 980px) !important;
            max-height: min(calc(100dvh - 48px), 980px) !important;
            border-radius: 12px !important;
            background: var(--ytkit-v3-bg) !important;
            box-shadow: 0 24px 64px rgba(0,0,0,0.36) !important;
        }

        #ytkit-settings-panel .ytkit-header {
            grid-template-columns: 300px minmax(280px, 1fr) auto !important;
            gap: 22px !important;
            min-height: 64px !important;
            padding: 0 20px 0 24px !important;
            background: var(--ytkit-v3-rail) !important;
        }

        #ytkit-settings-panel .ytkit-command-search {
            height: 40px !important;
            min-height: 40px !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-bg) !important;
        }

        /* The browser's own clear button drew a second x on top of the
           Changed chip; the panel has its own clear button. */
        #ytkit-settings-panel .ytkit-search-input::-webkit-search-cancel-button,
        #ytkit-settings-panel .ytkit-search-input::-webkit-search-decoration {
            -webkit-appearance: none !important;
            appearance: none !important;
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-header-live {
            display: inline-flex !important;
            align-items: center !important;
            gap: 8px !important;
        }

        #ytkit-settings-panel .ytkit-body {
            grid-template-columns: 320px minmax(0, 1fr) !important;
            background: transparent !important;
        }

        #ytkit-settings-panel .ytkit-sidebar {
            padding: 12px 12px 12px !important;
            background: var(--ytkit-v3-rail) !important;
        }

        #ytkit-settings-panel .ytkit-nav-list {
            gap: 2px !important;
            scrollbar-width: thin !important;
            scrollbar-color: var(--ytkit-v3-border-strong) transparent !important;
        }

        #ytkit-settings-panel .ytkit-nav-group-label {
            display: none !important;
        }

        /* 44px rows fit all eleven categories in a 900px window. At 50px
           plus the old 52px floor below, Advanced sat half under the
           sidebar footer with nothing to say the list scrolled. */
        #ytkit-settings-panel .ytkit-nav-btn {
            grid-template-columns: 28px minmax(0, 1fr) auto !important;
            min-height: 44px !important;
            padding: 0 12px !important;
            border-radius: 8px !important;
        }

        #ytkit-settings-panel .ytkit-nav-icon svg {
            width: 18px !important;
            height: 18px !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn::before {
            top: 0 !important;
            bottom: 0 !important;
            width: 3px !important;
            border-radius: 0 4px 4px 0 !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active {
            background: rgba(var(--ytkit-v3-accent-rgb),0.11) !important;
        }

        #ytkit-settings-panel .ytkit-nav-label {
            font-size: 14px !important;
            font-weight: 500 !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active .ytkit-nav-label {
            font-weight: 600 !important;
        }

        #ytkit-settings-panel .ytkit-nav-count {
            min-width: 36px !important;
            padding: 2px 6px !important;
            border-radius: 4px !important;
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 11px !important;
            font-weight: 600 !important;
            font-variant-numeric: tabular-nums !important;
            text-align: center !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active .ytkit-nav-count {
            background: rgba(var(--ytkit-v3-accent-rgb),0.10) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-content {
            padding: 20px 28px 32px !important;
            background: var(--ytkit-v3-bg) !important;
            scrollbar-width: thin !important;
            scrollbar-color: var(--ytkit-v3-border-strong) transparent !important;
        }

        /* The header sticks while the list scrolls under it, so every pixel
           here is a pixel of settings you can't see. It was a 120px floor
           under a 32px title; now it's as tall as its content. */
        #ytkit-settings-panel .ytkit-pane-header {
            grid-template-columns: minmax(0, 1fr) auto !important;
            grid-template-areas: "lead actions" !important;
            align-items: center !important;
            gap: 12px 24px !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 8px 0 16px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: var(--ytkit-v3-bg) !important;
            background-color: var(--ytkit-v3-bg) !important;
            box-shadow: 0 -26px 0 var(--ytkit-v3-bg) !important;
        }

        #ytkit-settings-panel .ytkit-pane-lead {
            grid-area: lead !important;
            display: block !important;
            grid-template-columns: minmax(0, 1fr) !important;
            align-items: center !important;
            gap: 18px !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-pane-icon {
            position: relative !important;
            display: none !important;
            place-items: center !important;
            width: 78px !important;
            height: 78px !important;
            border: 1px solid color-mix(in srgb, var(--cat-color, var(--ytkit-v3-accent)) 38%, transparent) !important;
            border-radius: 12px !important;
            background: color-mix(in srgb, var(--cat-color, var(--ytkit-v3-accent)) 12%, var(--ytkit-v3-surface)) !important;
            color: var(--ytkit-v3-text) !important;
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16) !important;
        }

        #ytkit-settings-panel .ytkit-pane-icon svg {
            width: 36px !important;
            height: 36px !important;
            stroke-width: 1.65 !important;
        }

        #ytkit-settings-panel .ytkit-pane-title h2 {
            font-size: 24px !important;
            font-weight: 700 !important;
            line-height: 1.25 !important;
            letter-spacing: -0.01em !important;
        }

        #ytkit-settings-panel .ytkit-pane-description {
            max-width: 760px !important;
            margin-top: 4px !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 14px !important;
            white-space: normal !important;
            line-height: 1.5 !important;
        }

        #ytkit-settings-panel .ytkit-pane-meta {
            margin-top: 8px !important;
        }

        /* "4 on · 64 items" is a reading, not a heading; the uppercase,
           letterspaced chip made it shout louder than the description. */
        #ytkit-settings-panel .ytkit-pane-chip {
            color: var(--ytkit-v3-subtle) !important;
            font-size: 12px !important;
            font-weight: 500 !important;
            letter-spacing: 0 !important;
            text-transform: none !important;
            font-variant-numeric: tabular-nums !important;
        }

        #ytkit-settings-panel .ytkit-pane-context {
            grid-area: context !important;
            display: none !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 10px !important;
            min-width: 0 !important;
            border: 0 !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-item {
            display: grid !important;
            grid-template-columns: 28px minmax(0, 1fr) !important;
            align-items: center !important;
            gap: 9px !important;
            min-width: 0 !important;
            min-height: 60px !important;
            padding: 9px 11px !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 8px !important;
            background: rgba(8,17,29,0.28) !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-icon {
            display: grid !important;
            place-items: center !important;
            width: 28px !important;
            height: 28px !important;
            color: var(--ytkit-v3-muted) !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-icon svg {
            width: 22px !important;
            height: 22px !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-copy {
            display: block !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-label {
            color: var(--ytkit-v3-subtle) !important;
            font-size: 10.5px !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-value {
            margin-top: 3px !important;
            font-size: 12.5px !important;
            font-weight: 650 !important;
        }

        #ytkit-settings-panel .ytkit-pane-actions {
            grid-area: actions !important;
            grid-column: auto !important;
            justify-self: end !important;
            align-items: center !important;
            gap: 16px !important;
        }

        #ytkit-settings-panel .ytkit-reset-group-btn,
        #ytkit-settings-panel .ytkit-toggle-all {
            min-height: 32px !important;
        }

        /* Reset and Clear search were bare words that only turned into
           buttons on hover. Same outline button as the footer, one size down. */
        #ytkit-settings-panel :is(.ytkit-reset-group-btn, .ytkit-search-best-match) {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 0 12px !important;
            border: 1px solid var(--ytkit-v3-control-stroke) !important;
            border-radius: 6px !important;
            background: transparent !important;
            color: var(--ytkit-v3-text) !important;
            font: inherit !important;
            font-size: 13px !important;
            font-weight: 500 !important;
            line-height: 1 !important;
            box-shadow: none !important;
            cursor: pointer !important;
        }

        #ytkit-settings-panel :is(.ytkit-reset-group-btn, .ytkit-search-best-match):hover {
            border-color: var(--ytkit-v3-border-strong) !important;
            background: var(--ytkit-v3-hover) !important;
        }

        #ytkit-settings-panel .ytkit-toggle-all {
            display: inline-flex !important;
            align-items: center !important;
            gap: 10px !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 500 !important;
            cursor: pointer !important;
        }

        #ytkit-settings-panel .ytkit-features-grid {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 24px !important;
            margin: 4px 0 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            overflow: visible !important;
        }

        #ytkit-settings-panel .ytkit-feature-section {
            display: block !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-feature-section-title {
            margin: 0 0 8px 2px !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 11px !important;
            font-weight: 600 !important;
            line-height: 1.5 !important;
            letter-spacing: 0.06em !important;
            text-transform: uppercase !important;
        }

        #ytkit-settings-panel .ytkit-feature-section-body {
            overflow: hidden !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-panel) !important;
        }

        #ytkit-settings-panel .ytkit-shorts-dependency {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 12px !important;
            padding: 10px 14px !important;
            border-top: 1px solid var(--ytkit-v3-border) !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 12px !important;
        }

        #ytkit-settings-panel .ytkit-shorts-dependency button {
            flex: none !important;
            min-height: 32px !important;
            padding: 6px 10px !important;
            border: 1px solid var(--ytkit-v3-border-strong) !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-surface) !important;
            color: var(--ytkit-v3-text) !important;
            font: inherit !important;
            font-size: 12px !important;
            font-weight: 650 !important;
            line-height: 1.2 !important;
            cursor: pointer !important;
        }

        #ytkit-settings-panel .ytkit-shorts-dependency button:hover {
            background: var(--ytkit-v3-surface-raised) !important;
        }

        /* 64px rows with a 15/13 type pair. The 76px rows with 16/14 type set
           a 64-setting category at five rows a screen. */
        #ytkit-settings-panel .ytkit-feature-card {
            grid-template-columns: minmax(0, 1fr) minmax(180px, 260px) !important;
            gap: 24px !important;
            min-height: 64px !important;
            padding: 12px 16px !important;
            background: transparent !important;
            transition: background-color 120ms ease !important;
        }

        #ytkit-settings-panel .ytkit-feature-card:hover {
            background: var(--ytkit-v3-hover) !important;
        }

        #ytkit-settings-panel .ytkit-feature-card.ytkit-card-enabled {
            background: rgba(var(--ytkit-v3-accent-rgb),0.055) !important;
        }

        #ytkit-settings-panel .ytkit-feature-card.ytkit-card-enabled::before {
            display: block !important;
            width: 2px !important;
        }

        #ytkit-settings-panel .ytkit-feature-main {
            grid-template-columns: 24px minmax(0, 1fr) !important;
            gap: 14px !important;
        }

        #ytkit-settings-panel .ytkit-feature-glyph {
            display: grid !important;
            place-items: center !important;
            width: 24px !important;
            min-width: 24px !important;
            height: 24px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
        }

        #ytkit-settings-panel .ytkit-feature-glyph svg {
            width: 20px !important;
            height: 20px !important;
        }

        #ytkit-settings-panel .ytkit-feature-name {
            font-size: 15px !important;
            font-weight: 600 !important;
            line-height: 1.4 !important;
        }

        #ytkit-settings-panel .ytkit-feature-desc {
            margin-top: 2px !important;
            overflow: visible !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 400 !important;
            line-height: 1.5 !important;
            text-overflow: clip !important;
            white-space: normal !important;
        }

        #ytkit-settings-panel .ytkit-select,
        #ytkit-settings-panel .ytkit-input {
            min-height: 36px !important;
            border-radius: 6px !important;
            background: var(--ytkit-v3-surface) !important;
            font-family: inherit !important;
            font-weight: 500 !important;
        }

        /* Logical, so the branch line flips with the text in RTL. */
        #ytkit-settings-panel .ytkit-sub-features {
            margin: 0 !important;
            margin-inline-start: 26px !important;
            padding: 0 !important;
            padding-inline-start: 16px !important;
            border-inline-start: 1px solid rgba(var(--ytkit-v3-accent-rgb),0.38) !important;
        }

        #ytkit-settings-panel .ytkit-sub-features .ytkit-feature-card {
            min-height: 52px !important;
            padding-block: 8px !important;
        }

        /* A sub-setting whose parent is off. setSubFeatureAvailability()
           writes opacity 0.35 inline, which in the light theme left the row
           close to invisible; it is inert either way, so it only has to read
           as unavailable, not vanish. */
        #ytkit-settings-panel .ytkit-sub-features[aria-disabled="true"] {
            opacity: 0.55 !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner,
        #ytkit-settings-panel .ytkit-mediadl-banner[data-state] {
            margin: 14px 0 0 !important;
            padding: 12px 14px !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-panel) !important;
        }

        #ytkit-settings-panel .ytkit-mediadl-banner__btn {
            min-height: 42px !important;
            padding-inline: 14px !important;
        }

        #ytkit-settings-panel .ytkit-footer {
            min-height: 60px !important;
            padding: 0 20px 0 24px !important;
            background: var(--ytkit-v3-rail) !important;
        }

        /* flex-start: an older rule gives the status a 160px floor and
           centred its tick and word inside it, 52px off the pane's edge. */
        #ytkit-settings-panel .ytkit-panel-status {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: flex-start !important;
            gap: 8px !important;
            justify-self: start !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 500 !important;
        }

        /* A bare tick. The bordered 22px box around it was the exact shape of
           a ticked checkbox, sitting in a footer full of controls. */
        #ytkit-settings-panel .ytkit-panel-status::before {
            content: "✓" !important;
            display: grid !important;
            place-items: center !important;
            width: 16px !important;
            height: 16px !important;
            border: 0 !important;
            border-radius: 0 !important;
            font-size: 14px !important;
            font-weight: 700 !important;
            line-height: 1 !important;
            color: var(--ytkit-v3-success) !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions {
            gap: 8px !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn {
            min-height: 36px !important;
            padding-inline: 14px !important;
            border-color: var(--ytkit-v3-control-stroke) !important;
            border-radius: 6px !important;
            background: transparent !important;
            font-size: 13px !important;
            font-weight: 500 !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:not(.ytkit-btn-primary):hover {
            border-color: var(--ytkit-v3-border-strong) !important;
            background: var(--ytkit-v3-hover) !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn svg {
            width: 16px !important;
            height: 16px !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary {
            min-width: 96px !important;
            border-color: transparent !important;
            background: var(--ytkit-v3-accent-fill) !important;
            font-weight: 600 !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary:hover {
            background: var(--ytkit-v3-accent-fill-hover) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-header,
        html:not([dark]) #ytkit-settings-panel .ytkit-footer {
            background: var(--ytkit-v3-rail) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-command-search,
        html:not([dark]) #ytkit-settings-panel .ytkit-select,
        html:not([dark]) #ytkit-settings-panel .ytkit-input {
            background: var(--ytkit-v3-surface) !important;
        }

        /* :not(.ytkit-btn-primary) — this light-lane rule carries a higher
           specificity than the primary button's accent fill, so without the
           exclusion the Done button painted itself pale grey while keeping
           color:#fff, i.e. white text on near-white. White, not the surface
           grey: #eef1f5 on the #eceff4 footer was a button with no fill. */
        html:not([dark]) #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:not(.ytkit-btn-primary) {
            background: var(--ytkit-v3-panel) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:not(.ytkit-btn-primary):hover {
            background: var(--ytkit-v3-surface) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary {
            background: var(--ytkit-v3-accent-fill) !important;
            color: #fff !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-sidebar {
            background: var(--ytkit-v3-rail) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-pane-header {
            background: var(--ytkit-v3-bg) !important;
            background-color: var(--ytkit-v3-bg) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-pane-context-item,
        html:not([dark]) #ytkit-settings-panel .ytkit-feature-section-body,
        html:not([dark]) #ytkit-settings-panel .ytkit-mediadl-banner,
        html:not([dark]) #ytkit-settings-panel .ytkit-mediadl-banner[data-state] {
            background: var(--ytkit-v3-panel) !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-feature-glyph {
            background: transparent !important;
        }

        /* The brand column takes the width its title needs. At a fixed 220px
           the search box covered the end of "Einstellungen". */
        @media (max-width: 1180px) and (min-width: 901px) {
            #ytkit-settings-panel .ytkit-header {
                grid-template-columns: auto minmax(240px, 1fr) auto !important;
            }

            #ytkit-settings-panel .ytkit-body {
                grid-template-columns: fit-content(300px) minmax(0, 1fr) !important;
            }

            #ytkit-settings-panel .ytkit-sidebar {
                min-width: 220px !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn {
                gap: 8px !important;
                padding: 0 8px !important;
            }

            #ytkit-settings-panel .ytkit-content {
                padding-inline: 18px !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                grid-template-columns: minmax(0, 1fr) !important;
                grid-template-areas:
                    "lead"
                    "actions" !important;
            }

            #ytkit-settings-panel .ytkit-pane-context {
                display: none !important;
            }
        }

        @media (max-width: 900px) {
            #ytkit-settings-panel {
                width: min(100vw - 20px, 760px) !important;
                height: min(95vh, 920px) !important;
                max-height: min(95vh, 920px) !important;
            }

            #ytkit-settings-panel .ytkit-header {
                grid-template-columns: minmax(0, 1fr) auto !important;
                grid-template-areas:
                    "brand actions"
                    "search search" !important;
                gap: 12px !important;
                min-height: auto !important;
                padding: 14px !important;
            }

            #ytkit-settings-panel .ytkit-body {
                display: flex !important;
                flex-direction: column !important;
            }

            /* One scrolling row of tabs, each as wide as its name. The old
               fixed 66px box held 150px grid columns whose labels wrapped one
               letter per line ("Vid", "Play") and were cut off at the top. */
            #ytkit-settings-panel .ytkit-sidebar {
                display: flex !important;
                flex: 0 0 auto !important;
                flex-direction: row !important;
                align-items: center !important;
                gap: 8px !important;
                width: 100% !important;
                height: auto !important;
                min-height: 0 !important;
                padding: 8px 12px !important;
                border-right: 0 !important;
                border-bottom: 1px solid var(--ytkit-v3-border) !important;
                overflow: hidden !important;
            }

            #ytkit-settings-panel .ytkit-sidebar-top,
            #ytkit-settings-panel .ytkit-sidebar-footer {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-nav-list {
                display: flex !important;
                flex: 1 1 auto !important;
                flex-direction: row !important;
                gap: 4px !important;
                min-width: 0 !important;
                height: auto !important;
                overflow-x: auto !important;
                overflow-y: hidden !important;
                overscroll-behavior-x: contain !important;
                /* A thin bar under the row is the cue that it scrolls. */
                padding-bottom: 4px !important;
                scrollbar-width: thin !important;
                scrollbar-color: var(--ytkit-v3-border-strong) transparent !important;
            }

            #ytkit-settings-panel .ytkit-nav-reorder {
                order: 2 !important;
                flex: none !important;
                padding: 0 !important;
            }

            /* row: the legacy sheet in ytkit.js stacks the icon over the
               label under 701px, which made 109px tabs with 10px labels. */
            #ytkit-settings-panel .ytkit-nav-btn {
                display: inline-flex !important;
                flex: none !important;
                flex-direction: row !important;
                align-items: center !important;
                gap: 8px !important;
                width: auto !important;
                min-height: 36px !important;
                padding: 0 12px !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn::before {
                top: auto !important;
                bottom: 0 !important;
                left: 10px !important;
                right: 10px !important;
                width: auto !important;
                height: 2px !important;
                border-radius: 0 !important;
            }

            #ytkit-settings-panel .ytkit-nav-icon {
                width: 18px !important;
                min-width: 18px !important;
            }

            #ytkit-settings-panel .ytkit-nav-label {
                white-space: nowrap !important;
                overflow-wrap: normal !important;
            }

            #ytkit-settings-panel .ytkit-nav-meta,
            #ytkit-settings-panel .ytkit-nav-state,
            #ytkit-settings-panel .ytkit-nav-arrow {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-content {
                flex: 1 1 auto !important;
                padding: 18px !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                grid-template-columns: minmax(0, 1fr) !important;
                grid-template-areas:
                    "lead"
                    "actions" !important;
                min-height: 0 !important;
            }

            #ytkit-settings-panel .ytkit-pane-context {
                display: none !important;
            }

            /* Together at the start, not flung to opposite edges. */
            #ytkit-settings-panel .ytkit-pane-actions {
                justify-self: start !important;
                justify-content: flex-start !important;
            }

            /* The sidebar's tools (GitHub, diagnostics, the downloader setup,
               the version) have no room in a row of tabs, so
               features/settings-panel moves them into the footer, beside the
               save status. */
            /* A wrapping row: status and tools stay together, and the
               actions drop to a line of their own only when all of it
               doesn't fit (at 740px it doesn't, and the tools sat on top of
               the status in a three-column grid). */
            #ytkit-settings-panel .ytkit-footer.ytkit-footer--tools {
                display: flex !important;
                flex-wrap: wrap !important;
                align-items: center !important;
                column-gap: 16px !important;
                row-gap: 8px !important;
                /* The one-row footer relies on its min-height for breathing
                   room; wrapped, its buttons sat on the panel's edge. */
                padding-block: 12px !important;
            }

            #ytkit-settings-panel .ytkit-footer.ytkit-footer--tools .ytkit-panel-status {
                flex: 1 1 auto !important;
                width: auto !important;
                min-width: 0 !important;
            }

            #ytkit-settings-panel .ytkit-footer.ytkit-footer--tools .ytkit-footer-right {
                flex: none !important;
                margin-inline-start: auto !important;
            }

            /* width and min-height: a legacy sheet in ytkit.js makes
               .ytkit-footer-left full width when narrow, and the rail version
               of this strip is 44px tall. */
            #ytkit-settings-panel .ytkit-footer .ytkit-sidebar-footer {
                flex: none !important;
                width: auto !important;
                min-height: 0 !important;
                display: flex !important;
                align-items: center !important;
                gap: 2px !important;
                margin: 0 !important;
                padding: 0 !important;
                border: 0 !important;
            }

            #ytkit-settings-panel .ytkit-footer .ytkit-sidebar-footer .ytkit-version {
                margin-inline: 6px 0 !important;
            }
        }

        @media (max-width: 560px) {
            #ytkit-settings-panel {
                width: 100vw !important;
                height: 100vh !important;
                max-height: 100vh !important;
                border: 0 !important;
                border-radius: 0 !important;
            }

            #ytkit-settings-panel .ytkit-content {
                padding: 14px 12px 22px !important;
            }

            #ytkit-settings-panel .ytkit-header {
                row-gap: 14px !important;
            }

            /* An older rule shrank the badge to its dot (font-size 0), which
               left an unexplained green light beside the close button. */
            #ytkit-settings-panel .ytkit-header-live {
                width: auto !important;
                min-width: 0 !important;
                height: auto !important;
                min-height: 0 !important;
                font-size: 12px !important;
            }

            #ytkit-settings-panel .ytkit-brand,
            #ytkit-settings-panel .ytkit-brand-copy,
            #ytkit-settings-panel .ytkit-brand-lockup {
                align-items: flex-start !important;
            }

            #ytkit-settings-panel .ytkit-brand-copy,
            #ytkit-settings-panel .ytkit-brand-lockup {
                flex-wrap: wrap !important;
                gap: 5px 10px !important;
                white-space: normal !important;
            }

            #ytkit-settings-panel .ytkit-eyebrow,
            #ytkit-settings-panel .ytkit-title {
                line-height: 1.5 !important;
                white-space: normal !important;
                overflow-wrap: anywhere !important;
            }

            #ytkit-settings-panel .ytkit-pane-header {
                display: grid !important;
                margin: 0 !important;
                padding: 14px !important;
                border-radius: 10px !important;
            }

            #ytkit-settings-panel .ytkit-pane-lead {
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 12px !important;
            }

            #ytkit-settings-panel .ytkit-pane-icon {
                width: 52px !important;
                height: 52px !important;
                border-radius: 10px !important;
            }

            #ytkit-settings-panel .ytkit-pane-icon svg {
                width: 26px !important;
                height: 26px !important;
            }

            #ytkit-settings-panel .ytkit-pane-title h2 {
                font-size: 23px !important;
                line-height: 1.45 !important;
                overflow-wrap: anywhere !important;
            }

            #ytkit-settings-panel .ytkit-pane-description {
                font-size: 13px !important;
                line-height: 1.75 !important;
                white-space: normal !important;
                text-overflow: clip !important;
            }

            #ytkit-settings-panel .ytkit-pane-meta {
                align-items: flex-start !important;
                gap: 5px 10px !important;
                line-height: 1.65 !important;
                flex-wrap: wrap !important;
            }

            #ytkit-settings-panel .ytkit-pane-chip + .ytkit-pane-chip::before {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-features-grid {
                gap: 14px !important;
                padding: 0 !important;
            }

            #ytkit-settings-panel .ytkit-feature-section-title {
                margin-inline-start: 8px !important;
            }

            #ytkit-settings-panel .ytkit-feature-card,
            #ytkit-settings-panel .ytkit-textarea-card,
            #ytkit-settings-panel .ytkit-range-card,
            #ytkit-settings-panel .ytkit-color-card,
            #ytkit-settings-panel .ytkit-feature-card:has(.ytkit-feature-custom) {
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 12px !important;
                min-height: 0 !important;
                padding: 14px !important;
            }

            #ytkit-settings-panel .ytkit-feature-main {
                grid-template-columns: minmax(0, 1fr) !important;
            }

            #ytkit-settings-panel .ytkit-feature-name {
                line-height: 1.65 !important;
                overflow-wrap: anywhere !important;
            }

            #ytkit-settings-panel .ytkit-feature-desc,
            #ytkit-settings-panel .ytkit-feature-broken-note {
                margin-top: 7px !important;
                line-height: 1.75 !important;
                white-space: normal !important;
                text-overflow: clip !important;
                overflow-wrap: anywhere !important;
            }

            #ytkit-settings-panel .ytkit-feature-section-title,
            #ytkit-settings-panel .ytkit-feature-section-description {
                line-height: 1.65 !important;
                overflow-wrap: anywhere !important;
            }

            #ytkit-settings-panel .ytkit-feature-glyph {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-sub-features {
                margin-inline-start: 10px !important;
                padding-inline-start: 10px !important;
            }

            #ytkit-settings-panel .ytkit-footer {
                grid-template-columns: 1fr !important;
                gap: 10px !important;
                min-height: 0 !important;
                padding: 12px !important;
            }

            #ytkit-settings-panel .ytkit-panel-status {
                line-height: 1.65 !important;
                overflow-wrap: anywhere !important;
            }

            /* Three across with Done on its own row. Four in a row at 420px
               wrapped "Import History" onto two lines in a 93px button. */
            #ytkit-settings-panel .ytkit-footer-actions {
                display: grid !important;
                grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                gap: 8px !important;
                width: 100% !important;
            }

            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn {
                min-height: 40px !important;
                padding-inline: 8px !important;
                line-height: 1.25 !important;
                white-space: nowrap !important;
            }

            /* Even three across, icon plus "Import History" needed about
               117px of a 110px button and still broke in two. The labels say
               it all at this width, so the secondary icons step aside. */
            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:not(.ytkit-btn-primary) svg {
                display: none !important;
            }

            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn-primary {
                grid-column: 1 / -1 !important;
                min-width: 0 !important;
            }

            /* Status and the moved sidebar tools share the first row; the
               actions take the full width under them. */
            #ytkit-settings-panel .ytkit-footer.ytkit-footer--tools .ytkit-footer-right {
                flex: 1 1 100% !important;
                margin-inline-start: 0 !important;
            }

            /* A tab is a touch target here. */
            #ytkit-settings-panel .ytkit-nav-btn {
                min-height: 44px !important;
            }
        }

        /* Category labels wrap in the sidebar at every desktop width. Video
           Hider shares the workspace. Under 901px the categories are a single
           scrolling row, where a wrapping label broke one letter per line. */
        @media (min-width: 1181px) {
            #ytkit-settings-panel .ytkit-header {
                grid-template-columns: 300px minmax(280px, 1fr) auto !important;
            }

            #ytkit-settings-panel .ytkit-body {
                grid-template-columns: 320px minmax(0, 1fr) !important;
            }
        }

        @media (min-width: 901px) {
            #ytkit-settings-panel .ytkit-nav-btn {
                min-height: 44px !important;
            }

            #ytkit-settings-panel .ytkit-nav-label {
                overflow: visible !important;
                text-overflow: clip !important;
                white-space: normal !important;
                overflow-wrap: anywhere !important;
            }
        }

        #ytkit-settings-panel .ytkit-pane-context-label,
        #ytkit-settings-panel .ytkit-pane-context-value {
            overflow: visible !important;
            text-overflow: clip !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
        }

        #ytkit-settings-panel .ytkit-nav-label {
            line-height: 1.25 !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-item {
            min-height: 68px !important;
        }

        #ytkit-settings-panel .ytkit-pane-context-label,
        #ytkit-settings-panel .ytkit-pane-context-value {
            display: block !important;
            line-height: 1.25 !important;
        }

        #ytkit-settings-panel .ytkit-vh-pane .ytkit-pane-header {
            grid-template-columns: minmax(0, 1fr) auto !important;
            grid-template-areas: "lead actions" !important;
            align-items: center !important;
            min-height: 0 !important;
        }

        #ytkit-settings-panel .ytkit-vh-pane .ytkit-pane-actions {
            align-self: center !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary {
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 0 !important;
            margin: 4px 0 20px !important;
        
            padding: 16px 0 !important;
        
            border-block: 1px solid var(--ytkit-v3-border) !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card {
            display: grid !important;
            grid-template-columns: 44px minmax(0, 1fr) !important;
            align-items: center !important;
            gap: 12px !important;
            min-width: 0 !important;
            min-height: 64px !important;
            padding: 8px 20px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
        
            border-inline-end: 1px solid var(--ytkit-v3-border) !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card__icon {
            display: grid !important;
            place-items: center !important;
            width: 36px !important;
            height: 36px !important;
            border: 0 !important;
            border-radius: 10px !important;
            background: transparent !important;
            color: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card[data-kind="allowed"] .ytkit-vh-summary-card__icon {
            border-color: transparent !important;
            background: transparent !important;
            color: var(--ytkit-v3-success) !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card[data-kind="channels"] .ytkit-vh-summary-card__icon {
            border-color: transparent !important;
            background: transparent !important;
            color: var(--ytkit-v3-warning) !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card__icon svg {
            width: 22px !important;
            height: 22px !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card__copy {
            display: grid !important;
            gap: 3px !important;
            min-width: 0 !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card__value {
            color: var(--ytkit-v3-text) !important;
            font-size: 24px !important;
            font-weight: 700 !important;
            line-height: 1 !important;
            font-variant-numeric: tabular-nums !important;
        }

        #ytkit-settings-panel .ytkit-vh-summary-card__label {
            color: var(--ytkit-v3-muted) !important;
            font-size: 12px !important;
            font-weight: 620 !important;
            line-height: 1.3 !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
        }

        /* Five tabs since Filters & Limits joined; a fixed four-column grid
           left that one alone on a second row at every width. */
        #ytkit-settings-panel .ytkit-vh-tabs {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)) !important;
            gap: 0 !important;
            margin-bottom: 16px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            overflow: hidden !important;
        
            border-bottom: 1px solid var(--ytkit-v3-border) !important;
        }

        #ytkit-settings-panel .ytkit-vh-tab {
            min-height: 48px !important;
            padding: 0 12px !important;
            border: 0 !important;
            border-bottom: 2px solid transparent !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            font-weight: 620 !important;
        }

        #ytkit-settings-panel .ytkit-vh-tab:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-vh-tab.active {
            border-bottom-color: var(--ytkit-v3-accent) !important;
            background: transparent !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-vh-empty {
            display: grid !important;
            place-content: center !important;
            justify-items: center !important;
            gap: 8px !important;
            min-height: 220px !important;
            padding: 28px 18px !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-panel) !important;
            text-align: center !important;
        }

        #ytkit-settings-panel .ytkit-vh-empty__title {
            color: var(--ytkit-v3-text) !important;
            font-size: 15px !important;
            font-weight: 680 !important;
            line-height: 1.45 !important;
        }

        #ytkit-settings-panel .ytkit-vh-empty__copy {
            max-width: 440px !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 12px !important;
            line-height: 1.6 !important;
        }

        #ytkit-settings-panel #ytkit-vh-content > .ytkit-vh-hero.is-empty {
            place-content: center !important;
            justify-items: center !important;
            min-height: 220px !important;
            text-align: center !important;
        
            padding: 28px 24px !important;
        }

        /* "No hidden videos yet" is where every new user starts, not a
           problem. It wore the amber warning wash in both themes; it now
           matches the panel's other empty states. */
        #ytkit-settings-panel #ytkit-vh-content > .ytkit-vh-hero.is-empty,
        html:not([dark]) #ytkit-settings-panel #ytkit-vh-content > .ytkit-vh-hero.is-empty {
            border: 1px solid var(--ytkit-v3-border) !important;
            background: var(--ytkit-v3-panel) !important;
            box-shadow: none !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-vh-summary-card {
            background: var(--ytkit-v3-panel) !important;
        }

        @media (max-width: 1180px) {
            #ytkit-settings-panel .ytkit-vh-summary {
                grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)) !important;
            }
        }

        #ytkit-settings-panel .ytkit-vh-summary-card:last-child { border-inline-end: 0 !important; }
        #ytkit-settings-panel .ytkit-vh-empty-icon { display: grid; place-items: center; color: var(--ytkit-v3-muted); margin-bottom: 12px; }
        #ytkit-settings-panel .ytkit-vh-empty-icon svg { width: 40px; height: 40px; }
        #ytkit-settings-panel .ytkit-vh-hero.is-empty .ytkit-vh-hero__eyebrow { display: none !important; }
        #ytkit-settings-panel .ytkit-vh-hero__copy { max-width: 720px !important; }
        #ytkit-settings-panel .ytkit-vh-section { padding: 20px !important; border: 1px solid var(--ytkit-v3-border) !important; border-radius: 8px !important; background: var(--ytkit-v3-panel) !important; }
        #ytkit-settings-panel .ytkit-vh-summary-card { background: transparent !important; }

        #ytkit-settings-panel .ytkit-select { font-size: 14px !important; }

        /* Chromium 135+ draws the opened list from these rules. Every other
           browser keeps its own list, which color-scheme already paints to match. */
        @supports (appearance: base-select) {
            #ytkit-settings-panel .ytkit-select,
            #ytkit-settings-panel .ytkit-select::picker(select) {
                appearance: base-select !important;
            }

            #ytkit-settings-panel .ytkit-select {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                padding: 0 14px !important;
            }

            #ytkit-settings-panel .ytkit-select::picker-icon {
                margin-inline-start: auto;
                color: var(--ytkit-v3-muted);
            }

            #ytkit-settings-panel .ytkit-select::picker(select) {
                box-sizing: border-box;
                margin-block: 4px;
                padding: 4px;
                max-height: min(320px, 60vh);
                border: 1px solid var(--ytkit-v3-border-strong);
                border-radius: 8px;
                background: var(--ytkit-v3-surface-raised);
                color: var(--ytkit-v3-text);
                box-shadow: 0 14px 34px rgba(0,0,0,0.34);
            }

            #ytkit-settings-panel .ytkit-select option {
                min-height: 36px;
                padding: 6px 10px;
                border-radius: 6px;
                background: transparent;
                color: inherit;
                font-size: 14px;
                font-weight: 500;
            }

            #ytkit-settings-panel .ytkit-select option:hover,
            #ytkit-settings-panel .ytkit-select option:focus-visible {
                outline: 0;
                background: rgba(var(--ytkit-v3-accent-rgb),0.16);
            }

            #ytkit-settings-panel .ytkit-select option:checked {
                font-weight: 640;
            }

            #ytkit-settings-panel .ytkit-select option::checkmark {
                color: var(--ytkit-v3-accent);
            }
        }

        #ytkit-settings-panel .ytkit-footer-left { justify-content: flex-start !important; padding-inline-start: 0 !important; }
        #ytkit-settings-panel .ytkit-vh-hero.is-empty { border-radius: 8px !important; }
        #ytkit-settings-panel .ytkit-vh-hero__title { font-size: 20px !important; }
        #ytkit-settings-panel .ytkit-vh-hero__copy, #ytkit-settings-panel .ytkit-vh-section-copy { font-size: 14px !important; line-height: 1.6 !important; }
        #ytkit-settings-panel .ytkit-vh-text-input { min-height: 44px !important; border: 1px solid var(--ytkit-v3-control-stroke) !important; border-radius: 6px !important; background: var(--ytkit-v3-bg) !important; color: var(--ytkit-v3-text) !important; font: inherit !important; }
        #ytkit-settings-panel .ytkit-vh-list-btn { min-height: 44px !important; padding: 0 16px !important; border-radius: 6px !important; background: var(--ytkit-v3-surface) !important; color: var(--ytkit-v3-text) !important; font: inherit !important; }
        #ytkit-settings-panel .ytkit-vh-pane .ytkit-pane-meta { display: none !important; }

        /* The status lines up with the pane's own left edge (sidebar width
           plus content padding, less the footer's padding), not 44px past it. */
        @media (min-width: 1181px) {
            #ytkit-settings-panel .ytkit-panel-status { margin-inline-start: 324px !important; }
        }
        @media (min-width: 901px) and (max-width: 1180px) {
            #ytkit-settings-panel .ytkit-panel-status { margin-inline-start: 214px !important; }
        }

        /* Form controls don't inherit the page font, so selects and buttons
           fell back to Arial beside Inter text. */
        #ytkit-settings-panel :is(button, input, select, textarea) {
            font-family: inherit !important;
        }

        /* Search results banner. Its only styles lived in the dark-era sheet
           (a near-black card with a hardcoded dark fill), so on light YouTube
           the title was #17202b on #0b0f15, 1.09:1, and Clear search 2.79:1.
           The "Search" badge said what the box above already says. */
        #ytkit-settings-panel .ytkit-search-state {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto !important;
            grid-template-areas:
                "title actions"
                "copy actions" !important;
            align-items: center !important;
            gap: 2px 16px !important;
            margin: 0 0 20px !important;
            padding: 14px 16px !important;
            border: 1px solid var(--ytkit-v3-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-v3-panel) !important;
            box-shadow: none !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-search-state.is-empty {
            border-style: dashed !important;
            border-color: var(--ytkit-v3-border-strong) !important;
            background: transparent !important;
        }

        #ytkit-settings-panel .ytkit-search-state-badge {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-search-state-title {
            grid-area: title !important;
            margin: 0 !important;
            color: var(--ytkit-v3-text) !important;
            font-size: 15px !important;
            font-weight: 600 !important;
            line-height: 1.4 !important;
        }

        #ytkit-settings-panel .ytkit-search-state-copy {
            grid-area: copy !important;
            max-width: 760px !important;
            margin: 0 !important;
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
            line-height: 1.5 !important;
        }

        #ytkit-settings-panel .ytkit-search-state-actions {
            grid-area: actions !important;
            display: flex !important;
        }

        #ytkit-settings-panel .ytkit-search-best {
            display: flex !important;
            flex-wrap: wrap !important;
            align-items: center !important;
            gap: 8px !important;
            margin: -8px 0 20px !important;
        }

        #ytkit-settings-panel .ytkit-search-best-label {
            color: var(--ytkit-v3-muted) !important;
            font-size: 13px !important;
        }

        #ytkit-settings-panel .ytkit-search-best-match {
            min-height: 32px !important;
        }

        /* Matched text. Unstyled it fell back to the browser's #ffff00 <mark>
           with black text, loud on both themes and unlike the match counts. */
        #ytkit-settings-panel .ytkit-search-mark {
            padding: 0 2px !important;
            border-radius: 4px !important;
            background: rgba(var(--ytkit-v3-accent-rgb),0.24) !important;
            color: inherit !important;
            box-decoration-break: clone !important;
            -webkit-box-decoration-break: clone !important;
        }

        html:not([dark]) #ytkit-settings-panel .ytkit-search-mark {
            background: rgba(var(--ytkit-v3-accent-rgb),0.14) !important;
        }

        @media (max-width: 560px) {
            #ytkit-settings-panel .ytkit-search-state {
                grid-template-columns: minmax(0, 1fr) !important;
                grid-template-areas: "title" "copy" "actions" !important;
                gap: 6px !important;
            }
        }

        /* Search results stack every matching category, so each one gets a
           plain heading. The full header repeated a sticky title, description,
           counts, Reset and an All switch per group; Reset and All act on the
           whole category, not the matches under them (the old sheet hid the
           actions for that reason, but a later display:flex !important put
           them back), and each sticky header's cover shadow painted over the
           bottom edge of the group above it. */
        #ytkit-settings-panel .ytkit-pane.ytkit-search-active .ytkit-pane-header {
            position: static !important;
            display: block !important;
            min-height: 0 !important;
            padding: 0 0 10px !important;
            box-shadow: none !important;
        }

        #ytkit-settings-panel .ytkit-pane.ytkit-search-active .ytkit-pane-title h2 {
            font-size: 16px !important;
            font-weight: 600 !important;
            letter-spacing: 0 !important;
        }

        #ytkit-settings-panel .ytkit-pane.ytkit-search-active :is(.ytkit-pane-description, .ytkit-pane-meta, .ytkit-pane-actions) {
            display: none !important;
        }

        #ytkit-settings-panel .ytkit-pane.ytkit-search-active {
            margin-bottom: 28px !important;
        }

        /* While a search is showing results from every category, no single
           category is "open". The selected row kept its fill and rail, so
           Video Player looked chosen while the list showed Watch Page. */
        #ytkit-settings-panel:has(.ytkit-pane.ytkit-search-active) .ytkit-nav-btn.active {
            background: transparent !important;
        }

        #ytkit-settings-panel:has(.ytkit-pane.ytkit-search-active) .ytkit-nav-btn.active::before {
            opacity: 0 !important;
        }

        #ytkit-settings-panel:has(.ytkit-pane.ytkit-search-active) .ytkit-nav-btn.active .ytkit-nav-label {
            font-weight: 500 !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.ytkit-search-empty-nav .ytkit-nav-label,
        #ytkit-settings-panel .ytkit-nav-btn.ytkit-search-empty-nav .ytkit-nav-icon {
            color: var(--ytkit-v3-subtle) !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.ytkit-search-empty-nav .ytkit-nav-count {
            background: transparent !important;
            color: var(--ytkit-v3-subtle) !important;
        }

        #ytkit-settings-panel .ytkit-nav-count.is-match {
            background: rgba(var(--ytkit-v3-accent-rgb),0.12) !important;
            color: var(--ytkit-v3-accent) !important;
        }

        /* The light accent on its own 12% tint over the rail was 4.24:1 at
           11px. A deeper red on a lighter tint clears AA. */
        html:not([dark]) #ytkit-settings-panel .ytkit-nav-count.is-match {
            background: rgba(var(--ytkit-v3-accent-rgb),0.08) !important;
            color: #a3241f !important;
        }

        /* Sidebar footer: GitHub, diagnostics, downloader. Real 32px buttons
           with a hover, not loose glyphs. */
        #ytkit-settings-panel .ytkit-sidebar-footer {
            align-items: center !important;
            gap: 2px !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-footer .ytkit-github {
            display: inline-grid !important;
            place-items: center !important;
            width: 32px !important;
            height: 32px !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 6px !important;
            background: transparent !important;
            color: var(--ytkit-v3-muted) !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-footer .ytkit-github:hover {
            background: var(--ytkit-v3-hover) !important;
            color: var(--ytkit-v3-text) !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-footer .ytkit-github svg {
            width: 18px !important;
            height: 18px !important;
        }

        #ytkit-settings-panel .ytkit-sidebar-footer .ytkit-version {
            margin-inline-start: auto !important;
            color: var(--ytkit-v3-subtle) !important;
            font-size: 12px !important;
            font-variant-numeric: tabular-nums !important;
        }

        /* The legacy sheet stacks control cards under 1241px by moving the
           switch or select to column 1, but this system keeps two columns
           above 560px. The control fell to a second row and left the right
           column empty, squeezing descriptions to half the card at 900px.
           Auto placement puts it back beside the text, as on desktop. */
        @media (min-width: 561px) {
            #ytkit-settings-panel .ytkit-feature-card > .ytkit-switch,
            #ytkit-settings-panel .ytkit-feature-card > .ytkit-select-shell,
            #ytkit-settings-panel .ytkit-feature-card > .ytkit-range-shell,
            #ytkit-settings-panel .ytkit-feature-card > .ytkit-color-shell {
                grid-column: auto !important;
            }
        }

        /* A small window, or a laptop zoomed to 200%. The 260px the control
           column reserves left the text about 150px. A switch takes only its
           own width here, and a wider control goes below the text. */
        @media (min-width: 561px) and (max-width: 760px) {
            #ytkit-settings-panel .ytkit-feature-card.ytkit-feature-card--toggle {
                grid-template-columns: minmax(0, 1fr) auto !important;
            }

            #ytkit-settings-panel .ytkit-feature-card:not(.ytkit-feature-card--toggle) {
                grid-template-columns: minmax(0, 1fr) !important;
                gap: 10px !important;
            }
        }

        /* Keep this final focus lane after the footer, light-theme, and
           breakpoint overrides above. Those rules intentionally use
           !important for their visual contract, so focus must do the same. */
        #ytkit-settings-panel button:focus-visible,
        #ytkit-settings-panel input:focus-visible,
        #ytkit-settings-panel select:focus-visible,
        #ytkit-settings-panel textarea:focus-visible,
        #ytkit-settings-panel a:focus-visible {
            outline: 0 !important;
            box-shadow: 0 0 0 2px var(--ytkit-v3-bg), 0 0 0 4px rgba(var(--ytkit-v3-accent-rgb),0.75) !important;
            border-color: var(--ytkit-v3-accent) !important;
        }

        #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:focus-visible {
            box-shadow: 0 0 0 2px var(--ytkit-v3-bg), 0 0 0 4px rgba(var(--ytkit-v3-accent-rgb),0.75) !important;
            border-color: var(--ytkit-v3-accent) !important;
        }

        /* The search box clips its children (overflow: hidden), so the
           input's old outer ring was cut off along the bottom edge and drew
           a red bar under the field, on top of the box's own ring. The box
           draws the one ring now: the input's own inset 2px on top of the
           box's inset 1px and a 3px glow at 30% was a triple coral border,
           and the panel opens with the search focused, so it was the first
           thing anyone saw. One 1px line now, and it belongs to the input:
           the input fills the box edge to edge, so its inset ring traces the
           box exactly, and a focus ring that only exists on an ancestor is
           invisible to anything that asks the focused control how it shows
           focus. The box keeps only the soft outer glow, which the input
           can't draw past the clip. */
        #ytkit-settings-panel .ytkit-command-search .ytkit-search-input:focus-visible {
            border-radius: inherit !important;
            box-shadow: inset 0 0 0 1px rgba(var(--ytkit-v3-accent-rgb),0.85) !important;
        }

        #ytkit-settings-panel .ytkit-command-search:focus-within {
            box-shadow: 0 0 0 3px rgba(var(--ytkit-v3-accent-rgb),0.16) !important;
        }

        #ytkit-settings-panel .ytkit-nav-btn.active:focus-visible {
            box-shadow: 0 0 0 2px var(--ytkit-v3-bg), 0 0 0 4px rgba(var(--ytkit-v3-accent-rgb),0.75) !important;
        }

        /* Author display rules can override the browser's hidden UA rule;
           keep hidden dialog controls out of both sight and tab order. */
        #ytkit-settings-panel [hidden] {
            display: none !important;
        }

        @media (forced-colors: active) {
            #ytkit-settings-panel,
            #ytkit-settings-panel .ytkit-command-search,
            #ytkit-settings-panel .ytkit-select,
            #ytkit-settings-panel .ytkit-input {
                border-color: CanvasText !important;
            }

            #ytkit-settings-panel button:focus-visible,
            #ytkit-settings-panel input:focus-visible,
            #ytkit-settings-panel select:focus-visible,
            #ytkit-settings-panel textarea:focus-visible,
            #ytkit-settings-panel a:focus-visible,
            #ytkit-settings-panel .ytkit-footer-actions .ytkit-btn:focus-visible {
                outline: 2px solid Highlight !important;
                outline-offset: 2px !important;
                box-shadow: none !important;
            }

            #ytkit-settings-panel .ytkit-command-search .ytkit-search-input:focus-visible,
            #ytkit-settings-panel .ytkit-select:focus-visible,
            #ytkit-settings-panel .ytkit-input:focus-visible,
            #ytkit-settings-panel .ytkit-vh-number:focus-visible {
                outline: 2px solid Highlight !important;
                outline-offset: 2px !important;
                box-shadow: none !important;
            }

            #ytkit-settings-panel .ytkit-switch:focus-within .ytkit-switch-track {
                outline: 2px solid Highlight !important;
                outline-offset: 2px !important;
                box-shadow: none !important;
            }

            #ytkit-settings-panel .ytkit-nav-btn.active {
                outline: 2px solid Highlight !important;
                outline-offset: -2px !important;
            }

            #ytkit-settings-panel .ytkit-switch-track {
                border: 1px solid CanvasText !important;
                background: Canvas !important;
            }

            #ytkit-settings-panel .ytkit-switch.active .ytkit-switch-track {
                background: Highlight !important;
                border-color: Highlight !important;
            }

            #ytkit-settings-panel .ytkit-switch-thumb {
                background: CanvasText !important;
            }

            #ytkit-settings-panel .ytkit-switch.active .ytkit-switch-thumb {
                background: HighlightText !important;
            }

            #ytkit-settings-panel .ytkit-feature-card {
                border-bottom-color: CanvasText !important;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            #ytkit-settings-panel *,
            #ytkit-settings-panel *::before,
            #ytkit-settings-panel *::after {
                scroll-behavior: auto !important;
                transition-duration: 0.01ms !important;
                animation-duration: 0.01ms !important;
                animation-iteration-count: 1 !important;
            }
        }
    `;

    const SURFACE_STYLE_ID = 'ytkit-surface-visual-v1';
    const SURFACE_VISUAL_SYSTEM_CSS = `
        :root {
            --ytkit-premium-canvas: #111214;
            --ytkit-premium-panel: #191b1f;
            --ytkit-premium-raised: #222429;
            --ytkit-premium-hover: #2c2f35;
            --ytkit-premium-border: rgba(170,174,184,0.22);
            --ytkit-premium-border-strong: rgba(170,174,184,0.36);
            --ytkit-premium-text: #f5f5f7;
            --ytkit-premium-muted: #afb1ba;
            --ytkit-premium-subtle: #979ba6;
            --ytkit-premium-accent: #ff5d4a;
            --ytkit-premium-accent-rgb: 255,93,74;
            --ytkit-premium-accent-fill: #cf352f;
            --ytkit-premium-accent-text: #ff5d4a;
            --ytkit-premium-success: #45d978;
            --ytkit-premium-warning: #f6b863;
            --ytkit-premium-danger: #ff7a86;
            --ytkit-premium-scrollbar: rgba(170,174,184,0.34);
            --ytkit-premium-focus: 0 0 0 2px #111214, 0 0 0 4px rgba(255,93,74,0.72);
            --ytkit-premium-shadow: 0 20px 56px rgba(0,0,0,0.42);
            --ytkit-premium-control: #222429;
            --ytkit-premium-control-hover: #2c2f35;
            --ytkit-premium-control-active: #363940;
            --ytkit-premium-control-selected: rgba(255,93,74,0.14);
            --ytkit-premium-control-selected-border: rgba(255,93,74,0.52);
            --ytkit-premium-control-shadow: inset 0 1px 0 rgba(255,255,255,0.07), 0 5px 14px rgba(0,0,0,0.24);
            --ytkit-premium-control-shadow-hover: inset 0 1px 0 rgba(255,255,255,0.09), 0 8px 20px rgba(0,0,0,0.30);
        }

        html:not([dark]) {
            --ytkit-premium-canvas: #eef2f6;
            --ytkit-premium-panel: #ffffff;
            --ytkit-premium-raised: #f3f6f9;
            --ytkit-premium-hover: #e8edf3;
            --ytkit-premium-border: rgba(30,53,78,0.18);
            --ytkit-premium-border-strong: rgba(30,53,78,0.30);
            --ytkit-premium-text: #172335;
            --ytkit-premium-muted: #536278;
            /* Was #6d7c91, which measures 4.25:1 on white: under the AA floor
               for body text. Every "subtle" row in the probe failed on it. */
            --ytkit-premium-subtle: #5f6b78;
            /* Warning and danger previously had no light value at all, so they
               kept their dark-background hues: amber measured 1.76:1 on a white
               panel. These clear AA on #ffffff at 6.39:1 and 6.54:1. */
            --ytkit-premium-warning: #8a5200;
            --ytkit-premium-danger: #b3261e;
            /* The accent itself reads 2.5 to 2.8:1 as text on its own pale wash. */
            --ytkit-premium-accent-text: #a12a25;
            --ytkit-premium-scrollbar: rgba(30,53,78,0.30);
            /* The translucent red ring measured 2.42:1 on white, under the 3:1
               a focus indicator needs, and borderless controls (menu rows,
               close buttons, citations) had nothing else. Opaque #b3261e is
               6.54:1 on white and 5.81:1 on the canvas. */
            --ytkit-premium-focus: 0 0 0 2px #ffffff, 0 0 0 4px #b3261e;
            --ytkit-premium-shadow: 0 18px 48px rgba(20,35,54,0.18);
            --ytkit-premium-control: #f7f9fb;
            --ytkit-premium-control-hover: #edf2f7;
            --ytkit-premium-control-active: #e3eaf2;
            --ytkit-premium-control-selected: rgba(207,53,47,0.10);
            --ytkit-premium-control-selected-border: rgba(207,53,47,0.44);
            --ytkit-premium-control-shadow: inset 0 1px 0 rgba(255,255,255,0.82), 0 4px 12px rgba(20,35,54,0.12);
            --ytkit-premium-control-shadow-hover: inset 0 1px 0 rgba(255,255,255,0.92), 0 7px 18px rgba(20,35,54,0.17);
        }

        /* The leading html is load-bearing. Every feature stylesheet is
           injected AFTER this one: core/settings-visual-system.js is runtime
           module 5 and injects at evaluation, while the feature modules and
           ytkit.js come later. Where a feature sets a ground with !important
           at plain class specificity, the feature sheet wins on order and the
           panel keeps its own dark ground while the light lane below still
           repaints the text. That is how the speed popup ended up at 1.02:1
           and the transcript batch panel at 1.88:1 in light theme. One
           element of specificity is enough to settle it either way. */
        html :is(
            .ytkit-ai-qa-modal__body,
            .ytkit-local-ai-modal__body,
            .ytkit-aisum-panel,
            .ytkit-transcript-panel,
            .ytkit-transcript-search-panel,
            .ytkit-transcript-batch-panel,
            .ytkit-dl-popup,
            .ytkit-dl-history-panel,
            .ytkit-stream-links-panel,
            .ytkit-vvf-panel,
            .ytkit-wha-card,
            .ytkit-sub-group-dialog__card,
            .ytkit-sub-members-panel,
            .ytkit-sub-digest-panel,
            .ytkit-search-watch-panel,
            .ytkit-video-notes-container,
            .ytkit-bookmarks-container,
            .ytkit-queue-panel,
            .ytkit-wlwb-panel,
            .ytkit-speed-popup,
            .ytkit-sleep-popover,
            .ytkit-ql-drop,
            .ytkit-context-menu,
            .ytkit-wellbeing-card,
            .ytkit-blocked-watch-dialog
        ) {
            border: 1px solid var(--ytkit-premium-border-strong) !important;
            border-radius: 12px !important;
            background: var(--ytkit-premium-panel) !important;
            color: var(--ytkit-premium-text) !important;
            box-shadow: var(--ytkit-premium-shadow) !important;
            color-scheme: dark !important;
            font-family: Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif !important;
        }

        html:not([dark]) :is(
            .ytkit-ai-qa-modal__body,
            .ytkit-local-ai-modal__body,
            .ytkit-aisum-panel,
            .ytkit-transcript-panel,
            .ytkit-transcript-search-panel,
            .ytkit-transcript-batch-panel,
            .ytkit-dl-popup,
            .ytkit-dl-history-panel,
            .ytkit-stream-links-panel,
            .ytkit-wha-card,
            .ytkit-sub-group-dialog__card,
            .ytkit-sub-members-panel,
            .ytkit-sub-digest-panel,
            .ytkit-search-watch-panel,
            .ytkit-video-notes-container,
            .ytkit-bookmarks-container,
            .ytkit-queue-panel,
            .ytkit-wlwb-panel,
            .ytkit-vvf-panel,
            .ytkit-speed-popup,
            .ytkit-sleep-popover,
            .ytkit-ql-drop,
            .ytkit-context-menu,
            .ytkit-wellbeing-card,
            .ytkit-blocked-watch-dialog
        ) {
            color-scheme: light !important;
        }

        html :is(
            .ytkit-dl-progress,
            .ytkit-subs-load-banner,
            .ytkit-sub-toolbar,
            .ytkit-search-container,
            #ytkit-mediadl-install-prompt,
            #ytkit-reaction-spammer-panel,
            .ytkit-mediadl-banner,
            .ytkit-playlist-enhance,
            .ytkit-speed-presets,
            .ytkit-mini-player-bar
        ) {
            border: 1px solid var(--ytkit-premium-border-strong) !important;
            border-radius: 10px !important;
            background: var(--ytkit-premium-panel) !important;
            color: var(--ytkit-premium-text) !important;
            box-shadow: var(--ytkit-premium-shadow) !important;
            color-scheme: dark !important;
            font-family: Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif !important;
        }

        html:not([dark]) :is(
            .ytkit-dl-progress,
            .ytkit-subs-load-banner,
            .ytkit-sub-toolbar,
            .ytkit-search-container,
            #ytkit-mediadl-install-prompt,
            #ytkit-reaction-spammer-panel,
            .ytkit-mediadl-banner,
            .ytkit-playlist-enhance,
            .ytkit-speed-presets,
            .ytkit-mini-player-bar
        ) {
            color-scheme: light !important;
        }

        :is(
            .ytkit-dl-progress,
            .ytkit-subs-load-banner,
            .ytkit-sub-toolbar,
            .ytkit-search-container,
            #ytkit-mediadl-install-prompt,
            #ytkit-reaction-spammer-panel,
            .ytkit-mediadl-banner,
            .ytkit-playlist-enhance,
            .ytkit-speed-presets,
            .ytkit-mini-player-bar
        ) :is(button, input, select, textarea) {
            border-radius: 6px !important;
            box-shadow: none !important;
            font-family: inherit !important;
        }

        /* The surface picks the typeface. Size and weight stay with the feature, and a
           control with neither follows its surface rather than the browser's 13.33px.
           No specificity, so that any rule a feature writes for its control wins. */
        :where(
            .ytkit-dl-progress,
            .ytkit-subs-load-banner,
            .ytkit-sub-toolbar,
            .ytkit-search-container,
            #ytkit-mediadl-install-prompt,
            #ytkit-reaction-spammer-panel,
            .ytkit-mediadl-banner,
            .ytkit-playlist-enhance,
            .ytkit-speed-presets,
            .ytkit-mini-player-bar
        ) :where(button, input, select, textarea) {
            font-size: inherit;
            font-weight: inherit;
            line-height: inherit;
        }

        /* A forced-colors palette paints no box-shadow, so this ring doesn't exist
           there and the outline it replaces has to stay. */
        @media (forced-colors: none) {
            :is(
                .ytkit-dl-progress,
                .ytkit-subs-load-banner,
                .ytkit-sub-toolbar,
                .ytkit-search-container,
                #ytkit-mediadl-install-prompt,
                #ytkit-reaction-spammer-panel,
                .ytkit-mediadl-banner,
                .ytkit-playlist-enhance,
                .ytkit-speed-presets,
                .ytkit-mini-player-bar
            ) :is(button, input, select, textarea, a):focus-visible {
                outline: 0 !important;
                border-color: var(--ytkit-premium-accent) !important;
                box-shadow: var(--ytkit-premium-focus) !important;
            }
        }

        :is(
            .ytkit-ai-qa-modal__body,
            .ytkit-local-ai-modal__body,
            .ytkit-aisum-panel,
            .ytkit-transcript-search-panel,
            .ytkit-transcript-batch-panel,
            .ytkit-dl-popup,
            .ytkit-dl-history-panel,
            .ytkit-stream-links-panel,
            .ytkit-vvf-panel,
            .ytkit-wha-card,
            .ytkit-sub-group-dialog__card,
            .ytkit-sub-members-panel,
            .ytkit-sub-digest-panel,
            .ytkit-search-watch-panel,
            .ytkit-video-notes-container,
            .ytkit-bookmarks-container,
            .ytkit-queue-panel,
            .ytkit-wlwb-panel,
            .ytkit-speed-popup,
            .ytkit-sleep-popover,
            .ytkit-ql-drop,
            .ytkit-context-menu,
            .ytkit-wellbeing-card,
            .ytkit-blocked-watch-dialog
        ) :is(button, input, select, textarea) {
            border-radius: 6px !important;
            border-color: var(--ytkit-premium-border) !important;
            box-shadow: none !important;
            font-family: inherit !important;
        }

        :where(
            .ytkit-ai-qa-modal__body,
            .ytkit-local-ai-modal__body,
            .ytkit-aisum-panel,
            .ytkit-transcript-search-panel,
            .ytkit-transcript-batch-panel,
            .ytkit-dl-popup,
            .ytkit-dl-history-panel,
            .ytkit-stream-links-panel,
            .ytkit-vvf-panel,
            .ytkit-wha-card,
            .ytkit-sub-group-dialog__card,
            .ytkit-sub-members-panel,
            .ytkit-sub-digest-panel,
            .ytkit-search-watch-panel,
            .ytkit-video-notes-container,
            .ytkit-bookmarks-container,
            .ytkit-queue-panel,
            .ytkit-wlwb-panel,
            .ytkit-speed-popup,
            .ytkit-sleep-popover,
            .ytkit-ql-drop,
            .ytkit-context-menu,
            .ytkit-wellbeing-card,
            .ytkit-blocked-watch-dialog
        ) :where(button, input, select, textarea) {
            font-size: inherit;
            font-weight: inherit;
            line-height: inherit;
        }

        /* A forced-colors palette paints no box-shadow, so this ring doesn't exist
           there and the outline it replaces has to stay. */
        @media (forced-colors: none) {
            :is(
                .ytkit-ai-qa-modal__body,
                .ytkit-local-ai-modal__body,
                .ytkit-aisum-panel,
                .ytkit-transcript-search-panel,
                .ytkit-transcript-batch-panel,
                .ytkit-dl-popup,
                .ytkit-dl-history-panel,
                .ytkit-stream-links-panel,
                .ytkit-vvf-panel,
                .ytkit-wha-card,
                .ytkit-sub-group-dialog__card,
                .ytkit-sub-members-panel,
                .ytkit-sub-digest-panel,
                .ytkit-search-watch-panel,
                .ytkit-video-notes-container,
                .ytkit-bookmarks-container,
                .ytkit-queue-panel,
                .ytkit-wlwb-panel,
                .ytkit-speed-popup,
                .ytkit-sleep-popover,
                .ytkit-ql-drop,
                .ytkit-context-menu,
                .ytkit-wellbeing-card,
                .ytkit-blocked-watch-dialog
            ) :is(button, input, select, textarea, a):focus-visible {
                outline: 0 !important;
                border-color: var(--ytkit-premium-accent) !important;
                box-shadow: var(--ytkit-premium-focus) !important;
            }
        }


        /* ── LIGHT-LANE RELIGHT ──────────────────────────────────────────
           The blocks above force background: var(--ytkit-premium-panel) on
           ~35 injected surfaces, and that token is #ffffff under
           html:not([dark]). Each of those surfaces paints its own dark ground
           in its own stylesheet and writes its children against that ground,
           so in light theme the ground is white and the children were
           near-white on white. The Digital Wellbeing card, which pauses
           playback to show a break reminder, measured about 1.05:1 that way.

           The relight lives here rather than in fifteen feature stylesheets
           because this file is what removed the ground, this file loads last,
           and the premium tokens are defined a few hundred lines up. Roles are
           read off the dark value: near-white is primary text, a mid alpha is
           muted, a low alpha is subtle, and an amber or red literal keeps its
           semantic token.

           Verified by scripts/probe-light-surfaces.js, which renders these
           surfaces in Chromium and reads computed foreground against composited
           background in both themes. The source gate beside it cannot resolve a
           cascade and was green while the card was unreadable.
           ──────────────────────────────────────────────────────────── */
        html:not([dark]) :is(
            .ytkit-aisum-head h3, .ytkit-bookmarks-title, .ytkit-bookmarks-add,
            .ytkit-bookmark-jump, .ytkit-bookmark-note, .ytkit-bookmark-ts, .ytkit-dl-progress,
            .ytkit-dl-progress__title, .ytkit-mini-player-title, .ytkit-playlist-enhance__title,
            .ytkit-speed-popup, .ytkit-speed-popup__header,
            .ytkit-subs-load-banner__title, .ytkit-transcript-batch-panel,
            .ytkit-transcript-batch-name, .ytkit-transcript-search-panel,
            .ytkit-transcript-search-panel h4, .ytkit-vvf-panel, .ytkit-vvf-val,
            .ytkit-wha-card, .ytkit-wha-head h2, .ytkit-stream-links-panel,
            .ytkit-blocked-watch-dialog, .ytkit-blocked-watch-channel, .ytkit-wellbeing-card,
            .ytkit-wellbeing-title, .ytkit-wellbeing-badge, .ytkit-wellbeing-btn--quiet,
            .ytkit-install-prompt__title, .ytkit-install-prompt__btn, #ytkit-mediadl-install-prompt,
            .ytkit-ql-item, .ytkit-ql-empty-title, .ytkit-ql-input, .ytkit-ql-add-btn,
            .ytkit-ql-bottom-btn, .ytkit-context-menu-item, .ytkit-bookmarks-empty-title,
            .ytkit-bookmark-jump-label, .ytkit-stream-links-panel h4, .ytkit-vvf-title,
            .ytkit-vvf-reset, .ytkit-local-ai-modal__close,
            .ytkit-subs-load-banner__btn, .ytkit-subs-load-banner__stat-value,
            .ytkit-subs-load-banner__btn--quiet, .ytkit-subs-load-banner__btn--primary,
            .ytkit-mediadl-banner__title, .ytkit-mediadl-banner__btn,
            .ytkit-mediadl-banner__btn--accent, .ytkit-speed-presets__title,
            .ytkit-dl-history-panel__action, .ytkit-dl-history-panel__close
        ) { color: var(--ytkit-premium-text) !important; }
        html:not([dark]) :is(
            .ytkit-aisum-close, .ytkit-bookmarks-eyebrow, .ytkit-bookmarks-count,
            .ytkit-dl-progress__badge, .ytkit-dl-progress__state, .ytkit-dl-progress__stat,
            .ytkit-dl-progress__close, .ytkit-mini-player-btn, .ytkit-speed-popup__item,
            .ytkit-subs-load-banner__subtitle, .ytkit-transcript-search-panel .meta,
            .ytkit-transcript-search-panel__footer, .ytkit-wellbeing-msg,
            .ytkit-wellbeing-eyebrow, .ytkit-wha-close, .ytkit-install-prompt__close,
            .ytkit-install-prompt__note, .ytkit-ql-empty-copy,
            .ytkit-mediadl-banner__status, .ytkit-subs-load-banner__stat-label,
            .ytkit-dl-history-panel__count, .ytkit-speed-presets__status,
            .ytkit-vvf-row label, .ytkit-wha-stat-l
        ) { color: var(--ytkit-premium-muted) !important; }
        html:not([dark]) :is(
            .ytkit-bookmarks-status, .ytkit-bookmark-note-label, .ytkit-bookmark-delete,
            .ytkit-bookmarks-empty-copy, .ytkit-bookmark-jump-meta,
            .ytkit-dl-progress__status-copy, .ytkit-playlist-enhance__status,
            .ytkit-speed-popup__sub, .ytkit-subs-load-banner__eyebrow,
            .ytkit-transcript-batch-meta, .ytkit-wha-lbl, .ytkit-wellbeing-hint,
            .ytkit-install-prompt__desc, .ytkit-install-prompt__steps,
            .ytkit-install-prompt__btn-meta,
            .ytkit-ql-form-note, .ytkit-search-hint, .ytkit-context-menu-header,
            .ytkit-dl-history-panel__empty
        ) { color: var(--ytkit-premium-subtle) !important; }
        html:not([dark]) :is(
            .ytkit-stream-links-panel__warn
        ) { color: var(--ytkit-premium-warning) !important; }
        /* The player remains a dark-owned surface when the surrounding YouTube
           page is light. Do not pour light-page tokens into its quick-link drop. */
        html:not([dark]) #movie_player .ytkit-ql-form-note,
        html:not([dark]) #ytkit-po-drop .ytkit-ql-form-note {
            color: rgba(255,255,255,0.72) !important;
        }
        html:not([dark]) #ytkit-po-drop :is(
            .ytkit-ql-item, .ytkit-ql-empty-title, .ytkit-ql-input,
            .ytkit-ql-add-btn, .ytkit-ql-bottom-btn
        ) {
            color: #f4f6fa !important;
        }
        html:not([dark]) #ytkit-po-drop :is(
            .ytkit-ql-input, .ytkit-ql-add-btn, .ytkit-ql-bottom-btn
        ) {
            background: rgba(255,255,255,0.08) !important;
            border-color: rgba(255,255,255,0.16) !important;
        }
        html:not([dark]) #ytkit-po-drop .ytkit-ql-empty-copy {
            color: rgba(255,255,255,0.72) !important;
        }
        html:not([dark]) :is(
            .ytkit-blocked-watch-dialog > p,
            .ytkit-blocked-watch-eyebrow,
            #ytkit-reaction-spammer-panel,
            #ytkit-reaction-spammer-panel .ytkit-rs-status,
            #ytkit-reaction-spammer-panel .ytkit-rs-actions button
        ) {
            color: var(--ytkit-premium-text) !important;
        }
        html:not([dark]) #ytkit-reaction-spammer-panel .ytkit-rs-warning {
            color: var(--ytkit-premium-warning) !important;
        }
        html:not([dark]) .ytkit-blocked-watch-action:hover {
            background: var(--ytkit-premium-hover) !important;
            color: var(--ytkit-premium-text) !important;
        }
        html:not([dark]) :is(
            .ytkit-aisum-status--error, .ytkit-dl-progress__action
        ) { color: var(--ytkit-premium-danger) !important; }

        html:not([dark]) :is(
            .ytkit-bookmarks-add, .ytkit-bookmarks-count, .ytkit-bookmarks-eyebrow,
            .ytkit-bookmark-jump, .ytkit-bookmark-delete, .ytkit-bookmark-ts,
            .ytkit-dl-progress__badge, .ytkit-dl-progress__state, .ytkit-dl-progress__stat,
            .ytkit-dl-progress__close, .ytkit-mini-player-btn, .ytkit-playlist-enhance__status,
            .ytkit-speed-popup__item, .ytkit-wellbeing-eyebrow, .ytkit-wellbeing-badge,
            .ytkit-wellbeing-icon-wrap, .ytkit-wellbeing-btn--quiet,
            .ytkit-transcript-search-panel__footer button,
            .ytkit-stream-links-panel button, .ytkit-wha-close,
            .ytkit-install-prompt__btn:not(.ytkit-install-prompt__btn--primary), .ytkit-install-prompt__close,
            .ytkit-install-prompt__note, .ytkit-install-prompt__eyebrow,
            .ytkit-ql-input, .ytkit-ql-add-btn, .ytkit-ql-bottom-btn,
            .ytkit-subs-load-banner__btn, .ytkit-subs-load-banner__btn--quiet,
            .ytkit-mediadl-banner__btn, .ytkit-dl-history-panel__action,
            .ytkit-dl-history-panel__close, .ytkit-vvf-reset, .ytkit-local-ai-modal__close
        ) {
            /* !important, unlike the block this grew out of. Feature
               sheets load after this one, so a plain declaration here
               loses to any !important ground they set: the speed popup
               chip was invisible at rest for exactly that reason while
               its hover and active rules, which do carry !important,
               worked. */
            background: var(--ytkit-premium-raised) !important;
            border-color: var(--ytkit-premium-border) !important;
        }

        /* The ground above is !important, so the button's own hover rule never showed. */
        html:not([dark]) .ytkit-install-prompt__btn:hover {
            background: var(--ytkit-premium-hover) !important;
            border-color: var(--ytkit-premium-border-strong) !important;
        }

        /* Keep the primary action visually distinct in light mode too while
           staying well above WCAG AA contrast (>11:1). */
        html:not([dark]) .ytkit-install-prompt__btn.ytkit-install-prompt__btn--primary {
            background: rgba(207, 53, 47, 0.12) !important;
            border-color: var(--ytkit-premium-accent-fill) !important;
        }
        html:not([dark]) .ytkit-install-prompt__btn.ytkit-install-prompt__btn--primary:hover {
            background: rgba(207, 53, 47, 0.2) !important;
            border-color: var(--ytkit-premium-accent-fill) !important;
        }

        /* Branded pill: takes the accent fill the panel palette relights. */
        html:not([dark]) .ytkit-install-prompt__eyebrow { color: var(--ytkit-premium-accent-fill) !important; }
        /* The quick-link menu's "editing" affordance is #86c6ff, which reads
           on the dark drop and washes out on the white panel. */
        html:not([dark]) :is(
            .ytkit-ql-editing .ytkit-ql-bottom-btn[aria-pressed="true"],
            .ytkit-ql-bottom-btn[aria-pressed="true"]
        ) { color: var(--ytkit-premium-accent-fill) !important; }
        /* The menu's hover and dividers were written for its dark ground: the
           hover stayed dark under text the light lane had already turned dark. */
        html:not([dark]) .ytkit-context-menu button:is(:hover, :focus-visible) {
            background: var(--ytkit-premium-hover) !important;
        }
        html:not([dark]) .ytkit-context-menu-divider {
            background: var(--ytkit-premium-border) !important;
        }
        html:not([dark]) .ytkit-context-menu-header {
            border-bottom-color: var(--ytkit-premium-border) !important;
        }
        html:not([dark]) .ytkit-context-menu-item.ytkit-item-video svg { color: #15803d; }
        html:not([dark]) .ytkit-context-menu-item.ytkit-item-audio svg { color: #6d28d9; }
        html:not([dark]) .ytkit-context-menu-item.ytkit-item-options svg { color: #1d4ed8; }
        html:not([dark]) .ytkit-context-menu-item.ytkit-item-setup svg { color: #b45309; }
        html:not([dark]) .ytkit-speed-popup__item:hover {
            background: var(--ytkit-premium-hover) !important;
            color: var(--ytkit-premium-text) !important;
            border-color: var(--ytkit-premium-border-strong) !important;
        }
        html:not([dark]) .ytkit-speed-popup__item.is-active {
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-accent-fill) !important;
            border-color: var(--ytkit-premium-accent) !important;
        }
        html:not([dark]) :is(
            .ytkit-transcript-search-panel__footer button, .ytkit-stream-links-panel button
        ):focus-visible { box-shadow: var(--ytkit-premium-focus) !important; }
        /* White on white. The Speed Presets rule that used to cover these is scoped to
           the settings panel, and the card moved out of it. */
        html:not([dark]) :is(.ytkit-speed-btn, .ytkit-playlist-action) {
            background: var(--ytkit-premium-raised) !important;
            border-color: var(--ytkit-premium-border) !important;
            color: var(--ytkit-premium-text) !important;
        }
        html:not([dark]) :is(.ytkit-speed-btn, .ytkit-playlist-action):hover {
            background: var(--ytkit-premium-hover) !important;
            border-color: var(--ytkit-premium-border-strong) !important;
        }
        html:not([dark]) .ytkit-speed-btn-active {
            background: var(--ytkit-premium-raised) !important;
            border-color: var(--ytkit-premium-accent) !important;
            color: var(--ytkit-premium-accent-fill) !important;
        }
        html:not([dark]) .ytkit-playlist-action:is([data-state="active"], [data-state="success"]) {
            background: #f0fdf4 !important;
            border-color: rgba(22,101,52,0.34) !important;
            color: #166534 !important;
        }
        html:not([dark]) .ytkit-playlist-action[data-state="busy"] {
            border-color: var(--ytkit-premium-accent) !important;
            color: var(--ytkit-premium-accent-fill) !important;
        }
        html:not([dark]) .ytkit-playlist-action[data-state="error"] {
            background: #fef2f2 !important;
            border-color: rgba(179,38,30,0.34) !important;
            color: var(--ytkit-premium-danger) !important;
        }
        /* The grounds above are !important, so these buttons' own hover rules never showed. */
        html:not([dark]) :is(.ytkit-vvf-reset, .ytkit-local-ai-modal__close):hover {
            background: var(--ytkit-premium-hover) !important;
            border-color: var(--ytkit-premium-border-strong) !important;
        }
        html:not([dark]) .ytkit-stream-links-btn:hover {
            background: var(--ytkit-premium-hover) !important;
        }
        /* The text list above names the install prompt by id, which gives every class in
           that list an id's weight. This one sits on the accent fill and stays white. */
        html:not([dark]) #ytkit-settings-panel :is(
            .ytkit-mediadl-banner__btn--accent, .ytkit-mediadl-banner__btn.is-success
        ):not(:hover) { color: #fff !important; }
        /* The sleep timer's colors are inline, written for a dark card, and this card goes
           white with the other surfaces. Only !important reaches them. */
        html:not([dark]) :is(
            .ytkit-sleep-popover__title, .ytkit-sleep-popover__input, .ytkit-sleep-popover__preset
        ) { color: var(--ytkit-premium-text) !important; }
        html:not([dark]) :is(
            .ytkit-sleep-popover__hint, .ytkit-sleep-popover__label, .ytkit-sleep-popover__cancel
        ) { color: var(--ytkit-premium-muted) !important; }
        html:not([dark]) .ytkit-sleep-popover__error { color: var(--ytkit-premium-danger) !important; }
        html:not([dark]) :is(.ytkit-sleep-popover__input, .ytkit-sleep-popover__preset) {
            background: var(--ytkit-premium-raised) !important;
            border-color: var(--ytkit-premium-border) !important;
        }
        html:not([dark]) .ytkit-sleep-popover__cancel {
            border-color: var(--ytkit-premium-border) !important;
        }
        html:not([dark]) :is(.ytkit-sleep-popover__preset, .ytkit-sleep-popover__cancel):hover {
            background: var(--ytkit-premium-hover) !important;
        }
        html:not([dark]) .ytkit-sleep-popover__start {
            background: #f0fdf4 !important;
            border-color: rgba(22,101,52,0.34) !important;
            color: #166534 !important;
        }
        html:not([dark]) .ytkit-sleep-popover__start:hover {
            background: #dcfce7 !important;
        }
        html:not([dark]) :is(
            .ytkit-sleep-popover__input, .ytkit-sleep-popover__preset,
            .ytkit-sleep-popover__cancel, .ytkit-sleep-popover__start
        ):focus { box-shadow: var(--ytkit-premium-focus) !important; }
        /* Transcript search goes white with the other surfaces, and its field, rows and
           buttons kept the colors they had on the dark card. */
        html:not([dark]) .ytkit-transcript-search-panel input {
            background: var(--ytkit-premium-raised) !important;
            border-color: var(--ytkit-premium-border) !important;
            color: var(--ytkit-premium-text) !important;
        }
        html:not([dark]) .ytkit-transcript-search-panel li {
            border-bottom-color: var(--ytkit-premium-border) !important;
        }
        html:not([dark]) .ytkit-transcript-search-panel li a { color: #5b21b6 !important; }
        html:not([dark]) .ytkit-transcript-search-panel .state { color: var(--ytkit-premium-muted) !important; }
        html:not([dark]) .ytkit-transcript-search-panel .state[data-tone="error"] {
            color: var(--ytkit-premium-danger) !important;
        }
        html:not([dark]) .ytkit-transcript-search-panel .state button { color: #5b21b6 !important; }
        html:not([dark]) .ytkit-transcript-search-panel__footer button {
            color: var(--ytkit-premium-text) !important;
        }
        html:not([dark]) .ytkit-transcript-search-panel__footer button:hover {
            background: var(--ytkit-premium-hover) !important;
        }
        html:not([dark]) .ytkit-transcript-search-panel__footer button[data-danger="1"] {
            background: #fef2f2 !important;
            border-color: rgba(179,38,30,0.34) !important;
            color: var(--ytkit-premium-danger) !important;
        }
        /* YouTube no longer defines --yt-spec-*, so a feature's var(--yt-spec-text-primary, #fff)
           lands on its dark theme fallback. Named here rather than at the root because the
           player and other dark cards on a light page rely on those fallbacks. */
        html:not([dark]) :is(
            .ytkit-video-notes-container, .ytkit-dl-history-panel, .ytkit-dl-history-btn,
            .ytkit-stream-links-btn, .ytkit-search-watch-panel, .ytkit-video-insights,
            .ytkit-sub-group-dialog__card, .ytkit-sub-members-panel, .ytkit-sub-view-toolbar,
            .ytkit-wlwb-panel, .ytkit-wtab, .ytkit-exact-upload-date, .ytkit-download-health__pill
        ) {
            --yt-spec-text-primary: var(--ytkit-premium-text);
            --yt-spec-text-secondary: var(--ytkit-premium-muted);
            --yt-spec-10-percent-layer: var(--ytkit-premium-border);
            --yt-spec-badge-chip-background: var(--ytkit-premium-raised);
            --yt-spec-raised-background: var(--ytkit-premium-panel);
            --yt-spec-base-background: var(--ytkit-premium-panel);
            --yt-spec-menu-background: var(--ytkit-premium-panel);
            --yt-spec-call-to-action: #065fd4;
        }
        /* Its ground is the border token, which muted text only just misses on. */
        html:not([dark]) .ytkit-video-insights__source { color: var(--ytkit-premium-text) !important; }

        :is(
            .ytkit-pane-chip,
            .ytkit-meta-chip,
            .ytkit-badge,
            .ytkit-feature-badge,
            .ytkit-wellbeing-badge,
            .ytkit-transcript-meta__pill,
            .ytkit-audio-only-pill,
            .ytkit-subs-load-chip,
            .ytkit-sub-count-badge,
            .ytkit-sub-group-chip,
            .ytkit-download-health__pill,
            .ytkit-queue-pill,
            .ytkit-ryd-pill,
            .ytkit-monet-pill,
            .ytkit-dock-pill,
            .ytkit-vh-pill,
            .ytkit-speed-badge,
            .ytkit-dl-progress__badge
        ) {
            border-radius: 6px !important;
        }

        :is(
            .ytkit-progress-bar,
            .ytkit-dl-progress__bar,
            .ytkit-dl-progress__fill,
            .ytkit-wha-bar,
            .ytkit-volume-hud__bar,
            .ytkit-volume-hud__fill,
            .ytkit-mini-player-progress,
            .ytkit-mini-player-progress-fill
        ) {
            border-radius: 4px !important;
        }

        html .ytkit-ai-qa-modal {
            background: rgba(2,7,14,0.88) !important;
        }

        html .ytkit-ai-qa-modal__body {
            width: min(760px, 100%) !important;
            padding: 0 !important;
            gap: 0 !important;
            overflow: auto !important;
        }

        html .ytkit-ai-qa-head {
            align-items: center !important;
            min-height: 70px !important;
            padding: 14px 18px !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-panel) !important;
        }

        html .ytkit-ai-qa-head h3 {
            color: var(--ytkit-premium-text) !important;
            font-size: 20px !important;
            font-weight: 720 !important;
            line-height: 1.35 !important;
            letter-spacing: -0.015em !important;
        }

        html .ytkit-ai-qa-close {
            min-width: 40px !important;
            min-height: 40px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-muted) !important;
        }

        html .ytkit-ai-qa-description {
            padding: 14px 18px 6px !important;
            color: var(--ytkit-premium-muted) !important;
            font-size: 13px !important;
            line-height: 1.6 !important;
        }

        html .ytkit-ai-qa-meta {
            margin: 0 18px 14px !important;
            padding: 8px 10px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-subtle) !important;
            font-size: 11px !important;
            line-height: 1.55 !important;
        }

        html .ytkit-ai-qa-question-label {
            margin: 0 18px 7px !important;
            color: var(--ytkit-premium-text) !important;
            font-size: 12px !important;
            letter-spacing: 0.06em !important;
            text-transform: uppercase !important;
        }

        html .ytkit-ai-qa-input {
            width: calc(100% - 36px) !important;
            min-height: 88px !important;
            margin: 0 18px 12px !important;
            padding: 12px 14px !important;
            border: 1px solid var(--ytkit-premium-border-strong) !important;
            border-radius: 8px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-text) !important;
            line-height: 1.55 !important;
        }

        html .ytkit-ai-qa-input::placeholder {
            color: var(--ytkit-premium-subtle) !important;
        }

        /* A text field needs a 3:1 edge (WCAG 1.4.11). The shared border
           tokens measured 1.4 to 2.1:1 on these two, in both themes. */
        html:not([dark]) :is(.ytkit-aisum-search, .ytkit-ai-qa-input) {
            border-color: #7b8794 !important;
        }

        html[dark] :is(.ytkit-aisum-search, .ytkit-ai-qa-input) {
            border-color: #7c808a !important;
        }

        html .ytkit-ai-qa-status {
            min-height: 40px !important;
            margin: 0 18px 12px !important;
            padding: 9px 11px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-muted) !important;
            line-height: 1.5 !important;
        }

        html .ytkit-ai-qa-status--busy {
            border-color: rgba(var(--ytkit-premium-accent-rgb),0.34) !important;
            color: var(--ytkit-premium-accent-text) !important;
        }

        html .ytkit-ai-qa-status--error {
            border-color: color-mix(in srgb, var(--ytkit-premium-danger) 42%, transparent) !important;
            background: color-mix(in srgb, var(--ytkit-premium-danger) 10%, var(--ytkit-premium-raised)) !important;
            color: var(--ytkit-premium-danger) !important;
        }

        html .ytkit-ai-qa-history {
            gap: 10px !important;
            margin: 0 18px 14px !important;
        }

        html .ytkit-ai-qa-empty {
            padding: 14px !important;
            border: 1px dashed var(--ytkit-premium-border) !important;
            border-radius: 8px !important;
            color: var(--ytkit-premium-subtle) !important;
            line-height: 1.55 !important;
            text-align: center !important;
        }

        html .ytkit-ai-qa-turn {
            padding: 14px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-muted) !important;
        }

        html .ytkit-ai-qa-turn h4 {
            color: var(--ytkit-premium-text) !important;
            line-height: 1.45 !important;
        }

        html .ytkit-ai-qa-claims {
            gap: 10px !important;
            line-height: 1.6 !important;
        }

        html .ytkit-ai-qa-citation {
            min-height: 28px !important;
            padding: 4px 8px !important;
            border-color: rgba(var(--ytkit-premium-accent-rgb),0.34) !important;
            background: rgba(var(--ytkit-premium-accent-rgb),0.08) !important;
            color: var(--ytkit-premium-accent-text) !important;
        }

        html .ytkit-ai-qa-actions {
            padding: 12px 18px 16px !important;
            border-top: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-panel) !important;
        }

        html .ytkit-ai-qa-ask {
            min-height: 42px !important;
            padding: 0 18px !important;
            border: 1px solid transparent !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-accent-fill) !important;
            color: #fff !important;
            box-shadow: none !important;
        }

        html .ytkit-ai-qa-ask:hover {
            filter: brightness(0.92) !important;
        }

        html .ytkit-ai-qa-ask[aria-disabled="true"] {
            opacity: 1 !important;
            border-color: var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-subtle) !important;
        }

        .ytkit-transcript-panel {
            position: relative !important;
            max-height: min(620px, calc(100vh - 120px)) !important;
            overflow: hidden !important;
        }

        /* The long list used to squeeze these until the status text was cut. */
        .ytkit-transcript-header,
        .ytkit-transcript-meta,
        .ytkit-transcript-export {
            flex: none !important;
        }

        .ytkit-transcript-follow {
            position: absolute !important;
            inset-inline: 0 !important;
            bottom: 12px !important;
            width: fit-content !important;
            max-width: calc(100% - 32px) !important;
            min-height: 36px !important;
            margin: 0 auto !important;
            padding: 6px 14px !important;
            border: 1px solid var(--ytkit-premium-border-strong) !important;
            border-radius: 8px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-text) !important;
            box-shadow: var(--ytkit-premium-shadow) !important;
            font: 600 13px/1.3 Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif !important;
            cursor: pointer !important;
        }

        .ytkit-transcript-follow[hidden] {
            display: none !important;
        }

        .ytkit-transcript-follow:hover {
            background: var(--ytkit-premium-hover) !important;
        }

        .ytkit-transcript-follow:focus-visible {
            outline: 2px solid var(--ytkit-premium-accent) !important;
            outline-offset: 2px !important;
        }

        .ytkit-transcript-header {
            min-height: 58px !important;
            padding: 12px 16px !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-panel) !important;
        }

        .ytkit-transcript-heading {
            gap: 3px !important;
        }

        .ytkit-transcript-eyebrow {
            min-height: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-premium-subtle) !important;
        }

        .ytkit-transcript-title {
            color: var(--ytkit-premium-text) !important;
            font-size: 16px !important;
            font-weight: 680 !important;
        }

        .ytkit-transcript-toggle {
            min-width: 40px !important;
            min-height: 40px !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-muted) !important;
        }

        .ytkit-transcript-meta {
            min-height: 46px !important;
            padding: 8px 16px !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-panel) !important;
        }

        .ytkit-transcript-meta__copy {
            color: var(--ytkit-premium-muted) !important;
            line-height: 1.55 !important;
        }

        .ytkit-transcript-meta__pill {
            min-height: 26px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-muted) !important;
        }

        .ytkit-transcript-export {
            display: grid !important;
            grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
            gap: 0 !important;
            padding: 0 !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-raised) !important;
        }

        .ytkit-transcript-export[hidden] {
            display: none !important;
        }

        .ytkit-transcript-export__btn {
            min-height: 42px !important;
            border: 0 !important;
            border-inline-end: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-premium-text) !important;
            transform: none !important;
        }

        .ytkit-transcript-export__btn:last-child {
            border-inline-end: 0 !important;
        }

        .ytkit-transcript-export__btn:hover {
            background: var(--ytkit-premium-hover) !important;
            border-color: var(--ytkit-premium-border) !important;
            transform: none !important;
        }

        .ytkit-transcript-body {
            padding: 0 !important;
            color: var(--ytkit-premium-muted) !important;
        }

        .ytkit-transcript-line {
            display: grid !important;
            grid-template-columns: 72px minmax(0, 1fr) !important;
            align-items: center !important;
            gap: 16px !important;
            min-height: 52px !important;
            padding: 10px 16px !important;
            border: 0 !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 0 !important;
        }

        .ytkit-transcript-line:hover {
            background: var(--ytkit-premium-hover) !important;
        }

        .ytkit-transcript-line.is-active {
            background: rgba(var(--ytkit-premium-accent-rgb),0.12) !important;
            box-shadow: inset 3px 0 0 var(--ytkit-premium-accent) !important;
        }

        .ytkit-transcript-line__ts {
            min-width: 0 !important;
            color: var(--ytkit-premium-subtle) !important;
            font-variant-numeric: tabular-nums !important;
        }

        .ytkit-transcript-line.is-active .ytkit-transcript-line__ts,
        .ytkit-transcript-line.is-active .ytkit-transcript-line__text {
            color: var(--ytkit-premium-accent-text) !important;
        }

        .ytkit-transcript-line__text {
            color: var(--ytkit-premium-text) !important;
            font-size: 14px !important;
            line-height: 1.45 !important;
        }

        .ytkit-transcript-state {
            gap: 8px !important;
            min-height: 112px !important;
            /* Keeps title and copy together. The grid's default stretch split
               a two-line message across the whole min-height. */
            align-content: center !important;
            margin: 14px !important;
            padding: 16px !important;
            border-color: var(--ytkit-premium-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-premium-raised) !important;
        }

        .ytkit-transcript-state__title {
            color: var(--ytkit-premium-text) !important;
            font-size: 14px !important;
            line-height: 1.45 !important;
        }

        .ytkit-transcript-state__copy {
            color: var(--ytkit-premium-muted) !important;
            line-height: 1.6 !important;
        }

        .ytkit-transcript-state--error {
            border-color: color-mix(in srgb, var(--ytkit-premium-danger) 38%, transparent) !important;
            background: color-mix(in srgb, var(--ytkit-premium-danger) 8%, var(--ytkit-premium-raised)) !important;
        }

        .ytkit-transcript-state__action {
            min-height: 36px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-text) !important;
            transform: none !important;
        }

        .ytkit-transcript-state__action:hover {
            background: var(--ytkit-premium-hover) !important;
        }

        .ytkit-dl-popup {
            width: min(440px, calc(100vw - 24px)) !important;
            max-width: min(440px, calc(100vw - 24px)) !important;
            padding: 0 !important;
            overflow: hidden !important;
        }

        .ytkit-dl-popup::backdrop {
            background: rgba(2,7,14,0.68) !important;
        }

        .ytkit-dl-popup__toolbar {
            min-height: 54px !important;
            padding: 0 12px !important;
            border-bottom: 1px solid var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-panel) !important;
        }

        .ytkit-dl-popup__tabs {
            gap: 0 !important;
            align-self: stretch !important;
        }

        .ytkit-dl-popup__tab {
            min-width: 92px !important;
            min-height: 100% !important;
            border: 0 !important;
            border-bottom: 2px solid transparent !important;
            border-radius: 0 !important;
            background: transparent !important;
            color: var(--ytkit-premium-muted) !important;
        }

        .ytkit-dl-popup__tab.is-active,
        .ytkit-dl-popup__tab[aria-selected="true"] {
            border-bottom-color: var(--ytkit-premium-accent) !important;
            background: rgba(var(--ytkit-premium-accent-rgb),0.06) !important;
            color: var(--ytkit-premium-accent-text) !important;
        }

        .ytkit-dl-popup__close {
            width: 40px !important;
            height: 40px !important;
            border-radius: 6px !important;
            background: transparent !important;
        }

        .ytkit-dl-popup__body {
            gap: 14px !important;
            padding: 14px 16px 16px !important;
            background: var(--ytkit-premium-panel) !important;
        }

        .ytkit-dl-popup__row {
            gap: 7px !important;
        }

        .ytkit-dl-popup__label {
            color: var(--ytkit-premium-muted) !important;
            letter-spacing: 0.06em !important;
        }

        .ytkit-dl-popup__chips {
            gap: 6px !important;
        }

        .ytkit-dl-popup__chip,
        .ytkit-dl-popup__dir-btn,
        .ytkit-dl-popup__clip-input {
            min-height: 38px !important;
            border: 1px solid var(--ytkit-premium-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-raised) !important;
            color: var(--ytkit-premium-text) !important;
        }

        .ytkit-dl-popup__chip.is-active,
        .ytkit-dl-popup__chip[aria-pressed="true"] {
            border-color: var(--ytkit-premium-accent) !important;
            background: rgba(var(--ytkit-premium-accent-rgb),0.10) !important;
            color: var(--ytkit-premium-accent-text) !important;
        }

        .ytkit-dl-popup__chip:hover:not(:disabled),
        .ytkit-dl-popup__dir-btn:hover {
            border-color: var(--ytkit-premium-border-strong) !important;
            background: var(--ytkit-premium-hover) !important;
            color: var(--ytkit-premium-text) !important;
        }

        .ytkit-dl-popup__chip.is-unavailable,
        .ytkit-dl-popup__chip:disabled,
        .ytkit-dl-popup__go:disabled {
            opacity: 1 !important;
            border-color: var(--ytkit-premium-border) !important;
            background: color-mix(in srgb, var(--ytkit-premium-raised) 72%, transparent) !important;
            color: var(--ytkit-premium-subtle) !important;
            cursor: not-allowed !important;
            transform: none !important;
        }

        .ytkit-dl-popup__dir-path,
        .ytkit-dl-popup__clip-hint,
        .ytkit-dl-popup__playlist-meta {
            color: var(--ytkit-premium-muted) !important;
            line-height: 1.5 !important;
        }

        .ytkit-dl-popup__playlist-list {
            border-color: var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-raised) !important;
        }

        .ytkit-dl-popup__playlist-item {
            color: var(--ytkit-premium-text) !important;
        }

        .ytkit-dl-popup__go {
            min-height: 44px !important;
            border: 1px solid transparent !important;
            border-radius: 6px !important;
            background: var(--ytkit-premium-accent-fill) !important;
            color: #fff !important;
            box-shadow: none !important;
        }

        .ytkit-global-toast {
            border: 1px solid var(--ytkit-premium-border-strong) !important;
            border-radius: 10px !important;
            background: var(--ytkit-premium-panel) !important;
            color: var(--ytkit-premium-text) !important;
            box-shadow: var(--ytkit-premium-shadow) !important;
        }

        /* The toast's own sheet paints its text white for the old dark card.
           On the light panel that is white on white. */
        .ytkit-global-toast :is(.ytkit-toast-message, .ytkit-toast-badge, .ytkit-toast-action) {
            color: var(--ytkit-premium-text) !important;
        }

        .ytkit-global-toast :is(.ytkit-toast-action--secondary, .ytkit-toast-close) {
            color: var(--ytkit-premium-muted) !important;
        }

        .ytkit-global-toast :is(.ytkit-toast-action--secondary, .ytkit-toast-close):hover {
            color: var(--ytkit-premium-text) !important;
        }

        html:not([dark]) .ytkit-global-toast :is(.ytkit-toast-action, .ytkit-toast-close) {
            border-color: var(--ytkit-premium-border) !important;
            background: var(--ytkit-premium-raised) !important;
        }

        html:not([dark]) .ytkit-global-toast :is(.ytkit-toast-action, .ytkit-toast-close):hover {
            border-color: var(--ytkit-premium-border-strong) !important;
            background: var(--ytkit-premium-hover) !important;
        }

        :is(
            .ytkit-seek-hud,
            .ytkit-volume-hud,
            .ytkit-speed-osd,
            .ytkit-audio-only-status,
            .ytkit-photosensitive-status,
            .ytkit-live-latency-readout
        ) {
            /* Player HUDs sit over the dark video viewport in both page themes;
               keep light ink on dark ground so light-mode --ytkit-premium-text
               does not drop contrast to ~1.2:1. */
            border: 1px solid rgba(255,255,255,0.2) !important;
            border-radius: 8px !important;
            background: rgba(7,16,27,0.96) !important;
            color: #f4f6fa !important;
            box-shadow: 0 12px 30px rgba(0,0,0,0.34) !important;
            text-shadow: none !important;
        }

        .ytkit-context-menu {
            padding: 6px !important;
        }

        .ytkit-context-menu-item {
            min-height: 38px !important;
            border-radius: 6px !important;
        }

        #ytkit-player-controls {
            border-radius: 8px !important;
            border-color: var(--ytkit-premium-border) !important;
            background: rgba(7,16,27,0.94) !important;
            box-shadow: 0 12px 30px rgba(0,0,0,0.34) !important;
        }

        #ytkit-player-controls :is(.ytkit-player-btn, .ytkit-ql-launcher--player, .ytkit-ql-toggle) {
            border-radius: 6px !important;
            background: rgba(255,255,255,0.035) !important;
            box-shadow: none !important;
        }

        #ytkit-po-drop {
            border-radius: 10px !important;
            background: rgba(7,16,27,0.98) !important;
            box-shadow: 0 20px 48px rgba(0,0,0,0.42) !important;
        }

        #ytkit-po-drop :is(.ytkit-ql-item, .ytkit-ql-del, .ytkit-ql-bottom-btn, .ytkit-ql-input, .ytkit-ql-add-btn) {
            border-radius: 6px !important;
        }

        html.ytkit-watch-restyle {
            /* A color theme or OLED lends its own ground, panel and text. */
            --ytkit-watch-canvas: var(--ytkit-split-theme-canvas, var(--ytkit-premium-canvas));
            --ytkit-watch-panel: var(--ytkit-split-theme-panel, var(--ytkit-premium-panel));
            --ytkit-watch-raised: var(--ytkit-split-theme-raised, var(--ytkit-premium-raised));
            --ytkit-watch-hover: var(--ytkit-split-theme-hover, var(--ytkit-premium-hover));
            --ytkit-watch-border: var(--ytkit-premium-border);
            --ytkit-watch-border-strong: var(--ytkit-premium-border-strong);
            --ytkit-watch-text: var(--ytkit-split-theme-text, var(--ytkit-premium-text));
            --ytkit-watch-muted: var(--ytkit-split-theme-muted, var(--ytkit-premium-muted));
            --ytkit-watch-player-canvas: #000000;
            --yt-spec-base-background: var(--ytkit-watch-canvas) !important;
            --yt-spec-general-background-a: var(--ytkit-watch-panel) !important;
            --yt-spec-general-background-b: var(--ytkit-watch-raised) !important;
            --yt-spec-general-background-c: var(--ytkit-watch-hover) !important;
            --yt-spec-brand-background-solid: var(--ytkit-watch-panel) !important;
            --yt-spec-text-primary: var(--ytkit-watch-text) !important;
            --yt-spec-text-secondary: var(--ytkit-watch-muted) !important;
            background: var(--ytkit-watch-canvas) !important;
            color: var(--ytkit-watch-text) !important;
            color-scheme: dark !important;
            scrollbar-color: var(--ytkit-premium-scrollbar) transparent !important;
        }

        html.ytkit-watch-restyle:not([dark]) {
            color-scheme: light !important;
        }

        html.ytkit-watch-restyle body,
        html.ytkit-watch-restyle ytd-app,
        /* The page wrapper only. A bare #content also matched the content div
           of every ytd-expander, so each comment and the description painted
           a canvas band that showed under OLED and the color themes. */
        html.ytkit-watch-restyle ytd-app > #content,
        html.ytkit-watch-restyle #page-manager,
        html.ytkit-watch-restyle ytd-watch-flexy {
            background: var(--ytkit-watch-canvas) !important;
            color: var(--ytkit-watch-text) !important;
        }

        html.ytkit-watch-restyle :is(
            #full-bleed-container,
            #player-full-bleed-container,
            #player-theater-container
        ) {
            --ytkit-native-theater-page: var(--ytkit-watch-canvas);
            --ytkit-native-theater-text: var(--ytkit-watch-text);
            color: var(--ytkit-native-theater-text) !important;
        }

        html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) ytd-watch-flexy:is(
            [theater],
            [full-bleed-player]
        ) :is(
            #full-bleed-container,
            #player-full-bleed-container,
            #player-theater-container
        ),
        html.ytkit-watch-restyle:not(.ytkit-split-active):not(.ytkit-split-open) #movie_player.ytp-full-bleed-player {
            background: var(--ytkit-watch-player-canvas) !important;
        }

        html.ytkit-watch-restyle ytd-masthead,
        html.ytkit-watch-restyle ytd-masthead #container.ytd-masthead {
            border-bottom: 1px solid var(--ytkit-watch-border) !important;
            background: var(--ytkit-watch-panel) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle ytd-searchbox #container.ytd-searchbox,
        html.ytkit-watch-restyle ytd-searchbox #search-input,
        html.ytkit-watch-restyle #search-form {
            border-color: var(--ytkit-watch-border-strong) !important;
            border-radius: 8px !important;
            background: var(--ytkit-watch-raised) !important;
            color: var(--ytkit-watch-text) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            ytd-searchbox#search#search,
            ytd-searchbox #container#container,
            ytd-searchbox #search-input#search-input,
            ytd-searchbox input#search#search,
            #search-form#search-form,
            .ytSearchboxComponentInputBox,
            .ytSearchboxComponentInput
        ) {
            --ytd-searchbox-background: var(--ytkit-watch-raised) !important;
            --ytd-searchbox-border-color: var(--ytkit-watch-border-strong) !important;
            --ytd-searchbox-legacy-border-color: var(--ytkit-watch-border-strong) !important;
            --ytd-searchbox-text-color: var(--ytkit-watch-text) !important;
            border-color: var(--ytkit-watch-border-strong) !important;
            border-radius: 8px !important;
            background: var(--ytkit-watch-raised) !important;
            background-image: none !important;
            color: var(--ytkit-watch-text) !important;
            -webkit-text-fill-color: var(--ytkit-watch-text) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            #search-icon-legacy#search-icon-legacy,
            .ytSearchboxComponentSearchButton,
            .ytSearchboxComponentSearchButtonDark
        ) {
            border-color: var(--ytkit-watch-border-strong) !important;
            border-radius: 6px !important;
            background: var(--ytkit-watch-panel) !important;
            color: var(--ytkit-watch-text) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            #search-icon-legacy#search-icon-legacy,
            .ytSearchboxComponentSearchButton,
            .ytSearchboxComponentSearchButtonDark
        ) :is(yt-icon, svg, path):not([fill="none"]) {
            color: var(--ytkit-watch-text) !important;
            fill: currentColor !important;
        }

        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            #search-icon-legacy#search-icon-legacy,
            .ytSearchboxComponentSearchButton,
            .ytSearchboxComponentSearchButtonDark
        ) svg[fill="none"],
        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            #search-icon-legacy#search-icon-legacy,
            .ytSearchboxComponentSearchButton,
            .ytSearchboxComponentSearchButtonDark
        ) svg[fill="none"] path {
            fill: none !important;
        }

        html.ytkit-watch-restyle.ytkit-watch-restyle ytd-masthead :is(
            #search-icon-legacy#search-icon-legacy,
            .ytSearchboxComponentSearchButton,
            .ytSearchboxComponentSearchButtonDark
        ) :is(svg, path)[stroke]:not([stroke="none"]) {
            stroke: currentColor !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata {
            margin-top: 12px !important;
            padding: 16px !important;
            border: 1px solid var(--ytkit-watch-border) !important;
            border-radius: 10px !important;
            background: var(--ytkit-watch-panel) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata h1.ytd-watch-metadata,
        html.ytkit-watch-restyle ytd-watch-metadata h1.ytd-watch-metadata yt-formatted-string {
            margin: 0 !important;
            color: var(--yt-spec-text-primary, var(--ytkit-premium-text)) !important;
            font-size: clamp(20px, 1.55vw, 25px) !important;
            font-weight: 690 !important;
            line-height: 1.28 !important;
            text-align: start !important;
            text-transform: none !important;
            text-shadow: none !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata #top-row {
            gap: 10px !important;
            padding: 12px 0 8px !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next,
        html.ytkit-watch-restyle .ytkit-local-dl-btn,
        html.ytkit-watch-restyle ytd-watch-metadata #subscribe-button .yt-spec-button-shape-next,
        html.ytkit-watch-restyle #notification-preference-button .yt-spec-button-shape-next {
            min-height: 36px !important;
            height: 36px !important;
            padding-inline: 12px !important;
            border: 1px solid var(--ytkit-watch-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-watch-raised) !important;
            color: var(--ytkit-watch-text) !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata #top-level-buttons-computed .yt-spec-button-shape-next:hover,
        html.ytkit-watch-restyle .ytkit-local-dl-btn:hover,
        html.ytkit-watch-restyle ytd-watch-metadata #subscribe-button .yt-spec-button-shape-next:hover,
        html.ytkit-watch-restyle #notification-preference-button .yt-spec-button-shape-next:hover {
            border-color: var(--ytkit-watch-border-strong) !important;
            background: var(--ytkit-watch-hover) !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata :is(button, .yt-spec-button-shape-next):active,
        html.ytkit-watch-restyle .ytkit-local-dl-btn:active {
            transform: translateY(1px) !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata :is(button, .yt-spec-button-shape-next)[disabled],
        html.ytkit-watch-restyle .ytkit-local-dl-btn[disabled] {
            opacity: 0.46 !important;
            cursor: not-allowed !important;
            transform: none !important;
        }

        html.ytkit-watch-restyle :is(button, input, textarea, select, a):focus-visible {
            outline: 2px solid var(--ytkit-premium-accent) !important;
            outline-offset: 2px !important;
            box-shadow: none !important;
        }

        html.ytkit-watch-restyle ytd-watch-metadata #description.ytd-watch-metadata,
        html.ytkit-watch-restyle ytd-watch-metadata ytd-text-inline-expander {
            margin-top: 10px !important;
            padding: 12px 14px !important;
            border: 1px solid var(--ytkit-watch-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-watch-raised) !important;
        }

        html.ytkit-watch-restyle ytd-comments#comments {
            margin-top: 18px !important;
            padding: 18px !important;
            border: 1px solid var(--ytkit-watch-border) !important;
            border-radius: 10px !important;
            background: var(--ytkit-watch-panel) !important;
        }

        html.ytkit-watch-restyle :is(ytd-comment-view-model, ytd-comment-renderer) {
            padding-block: 12px !important;
            border-bottom: 1px solid var(--ytkit-watch-border) !important;
            background: transparent !important;
        }

        html.ytkit-watch-restyle ytd-commentbox #contenteditable-textarea,
        html.ytkit-watch-restyle ytd-comments-header-renderer ytd-comment-simplebox-renderer #placeholder-area {
            box-sizing: border-box !important;
            min-height: 44px !important;
            padding: 11px 12px !important;
            border: 1px solid var(--ytkit-watch-border) !important;
            border-radius: 8px !important;
            background: var(--ytkit-watch-raised) !important;
        }

        @media (max-width: 900px) {
            html.ytkit-watch-restyle ytd-watch-metadata,
            html.ytkit-watch-restyle ytd-comments#comments {
                padding: 12px !important;
                border-radius: 8px !important;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            html.ytkit-watch-restyle :is(button, input, textarea, select, a) {
                transition-duration: 0.01ms !important;
            }
        }

        html.ytkit-split-active,
        html.ytkit-split-active body {
            background: var(--ytkit-split-canvas) !important;
        }

        html.ytkit-split-active #ytkit-split-wrapper,
        html.ytkit-split-active #ytkit-split-left {
            background: transparent !important;
        }

        html.ytkit-split-active #ytkit-split-right {
            border-inline-start: 1px solid var(--ytkit-split-border) !important;
            background: var(--ytkit-split-panel) !important;
            color: var(--ytkit-split-text) !important;
        }

        html.ytkit-split-active :is(#ytkit-split-title-bar, .ytkit-split-live-header) {
            border-bottom: 1px solid var(--ytkit-split-border) !important;
            background: var(--ytkit-split-panel) !important;
            color: var(--ytkit-split-text) !important;
        }

        html.ytkit-split-active #ytkit-split-close {
            width: 36px !important;
            height: 36px !important;
            border: 1px solid var(--ytkit-split-border) !important;
            border-radius: 6px !important;
            background: var(--ytkit-split-raised) !important;
            color: var(--ytkit-split-muted) !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            #ytkit-split-title-bar,
            .ytkit-split-live-header,
            .ytkit-split-live-card,
            .ytkit-split-actions-docked,
            ytd-watch-metadata
        ) :is(button, .yt-spec-button-shape-next, yt-icon, svg) {
            color: var(--ytkit-split-text) !important;
            -webkit-text-fill-color: currentColor !important;
            opacity: 1 !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            #ytkit-split-title-bar,
            .ytkit-split-live-header,
            .ytkit-split-live-card,
            .ytkit-split-actions-docked,
            ytd-watch-metadata
        ) :is(yt-icon, svg, path):not([fill="none"]) {
            fill: currentColor !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            #ytkit-split-title-bar,
            .ytkit-split-live-header,
            .ytkit-split-live-card,
            .ytkit-split-actions-docked,
            ytd-watch-metadata
        ) :is(svg[fill="none"], svg[fill="none"] path) {
            fill: none !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            #ytkit-split-title-bar,
            .ytkit-split-live-header,
            .ytkit-split-live-card,
            .ytkit-split-actions-docked,
            ytd-watch-metadata
        ) :is(svg, path)[stroke]:not([stroke="none"]) {
            stroke: currentColor !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            ytd-watch-metadata
        ) :is(button, .yt-spec-button-shape-next):not([disabled]) {
            border-color: var(--ytkit-split-border) !important;
            background: var(--ytkit-split-raised) !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            ytd-watch-metadata
        ) :is(button, .yt-spec-button-shape-next):is([disabled], [aria-disabled="true"]) {
            border-color: var(--ytkit-split-border) !important;
            background: var(--ytkit-split-panel) !important;
            color: var(--ytkit-split-muted) !important;
            -webkit-text-fill-color: currentColor !important;
            opacity: 0.72 !important;
        }

        html.ytkit-split-active:not([dark]) :is(
            #ytkit-split-right,
            ytd-watch-metadata
        ) :is(button, .yt-spec-button-shape-next):is([disabled], [aria-disabled="true"])
        :is(span, yt-formatted-string, yt-icon, svg, path) {
            color: currentColor !important;
            -webkit-text-fill-color: currentColor !important;
            fill: currentColor !important;
            stroke: currentColor !important;
            opacity: 1 !important;
        }

        @media (max-width: 720px) {
            html .ytkit-ai-qa-modal {
                align-items: flex-end !important;
                padding: 8px !important;
            }

            html .ytkit-ai-qa-modal__body {
                max-height: calc(100vh - 16px) !important;
                border-radius: 10px !important;
            }

            html .ytkit-ai-qa-head,
            html .ytkit-ai-qa-description,
            html .ytkit-ai-qa-actions {
                padding-inline: 14px !important;
            }

            html .ytkit-ai-qa-meta,
            html .ytkit-ai-qa-question-label,
            html .ytkit-ai-qa-status,
            html .ytkit-ai-qa-history {
                margin-inline: 14px !important;
            }

            html .ytkit-ai-qa-input {
                width: calc(100% - 28px) !important;
                margin-inline: 14px !important;
            }

            html .ytkit-ai-qa-ask {
                width: 100% !important;
            }

            .ytkit-transcript-export {
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }

            .ytkit-transcript-export__btn {
                border-bottom: 1px solid var(--ytkit-premium-border) !important;
            }

            .ytkit-transcript-line {
                grid-template-columns: 58px minmax(0, 1fr) !important;
                gap: 10px !important;
                padding-inline: 12px !important;
            }

            .ytkit-dl-popup__clip-wrap {
                grid-template-columns: minmax(0, 1fr) !important;
            }

            .ytkit-dl-popup__clip-separator {
                justify-self: center !important;
            }
        }

        @media (forced-colors: active) {
            :is(
                .ytkit-ai-qa-modal__body,
                .ytkit-local-ai-modal__body,
                .ytkit-aisum-panel,
                .ytkit-transcript-panel,
                .ytkit-transcript-search-panel,
                .ytkit-transcript-batch-panel,
                .ytkit-dl-popup,
                .ytkit-dl-history-panel,
                .ytkit-stream-links-panel,
                .ytkit-vvf-panel,
                .ytkit-wha-card,
                .ytkit-sub-group-dialog__card,
                .ytkit-sub-members-panel,
                .ytkit-sub-digest-panel,
                .ytkit-search-watch-panel,
                .ytkit-video-notes-container,
                .ytkit-bookmarks-container,
                .ytkit-queue-panel,
                .ytkit-wlwb-panel,
                .ytkit-ql-drop,
                #ytkit-po-drop,
                .ytkit-context-menu,
                .ytkit-blocked-watch-dialog,
                .ytkit-wellbeing-card,
                .ytkit-install-prompt,
                .ytkit-speed-popup,
                .ytkit-dl-progress,
                .ytkit-mini-player-bar,
                .ytkit-playlist-enhance,
                #ytkit-reaction-spammer-panel,
                .ytkit-global-toast
            ) {
                border-color: CanvasText !important;
                box-shadow: none !important;
            }

            [class*="ytkit-"] :is(button, input, select, textarea, a):focus-visible,
            [id^="ytkit-"] :is(button, input, select, textarea, a):focus-visible {
                outline: 2px solid Highlight !important;
                outline-offset: 2px !important;
                box-shadow: none !important;
            }
        }
    `;

    function ensureSettingsVisualSystem(doc = globalThis.document) {
        if (!doc?.getElementById) return null;
        const id = `yt-suite-style-${STYLE_ID}`;
        const existing = doc.getElementById(id);
        if (existing) return existing;
        if (doc !== globalThis.document || typeof core.injectStyle !== 'function') return null;
        return core.injectStyle(SETTINGS_VISUAL_SYSTEM_CSS, STYLE_ID, true);
    }

    function ensureSurfaceVisualSystem(doc = globalThis.document) {
        if (!doc?.getElementById) return null;
        const id = `yt-suite-style-${SURFACE_STYLE_ID}`;
        const existing = doc.getElementById(id);
        if (existing) return existing;
        if (doc !== globalThis.document || typeof core.injectStyle !== 'function') return null;
        return core.injectStyle(SURFACE_VISUAL_SYSTEM_CSS, SURFACE_STYLE_ID, true);
    }

    Object.assign(core, {
        SETTINGS_CATEGORY_SECTIONS,
        SHORTS_SETTING_KEYS,
        SHORTS_PANEL_SETTING_KEYS,
        createShortsLedgerPresentation,
        refreshShortsLedgerPresentation,
        SETTINGS_VISUAL_SYSTEM_CSS,
        SURFACE_VISUAL_SYSTEM_CSS,
        ensureSettingsVisualSystem,
        ensureSurfaceVisualSystem
    });

    ensureSurfaceVisualSystem();

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            SETTINGS_CATEGORY_SECTIONS,
            SHORTS_SETTING_KEYS,
            SHORTS_PANEL_SETTING_KEYS,
            createShortsLedgerPresentation,
            refreshShortsLedgerPresentation,
            SETTINGS_VISUAL_SYSTEM_CSS,
            SURFACE_VISUAL_SYSTEM_CSS,
            STYLE_ID,
            SURFACE_STYLE_ID,
            ensureSettingsVisualSystem,
            ensureSurfaceVisualSystem
        };
    }
})();
