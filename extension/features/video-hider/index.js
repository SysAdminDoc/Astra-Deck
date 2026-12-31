(() => {
    'use strict';

    // extension/features/video-hider/index.js
    //
    // Video Hider runtime. ytkit.js keeps only a descriptor stub after the
    // module factory, so this is the one extension implementation that runs.

    function createFallbackSvg(viewBox, shapes = [], options = {}) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', viewBox);
        for (const shape of shapes) {
            if (!shape || shape.type !== 'path') continue;
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            if (shape.d) path.setAttribute('d', shape.d);
            path.setAttribute('fill', shape.fill || options.fill || 'currentColor');
            svg.appendChild(path);
        }
        return svg;
    }

    // Settings outside the hideVideos* family that still change which cards
    // a scan hides or marks.
    const REFILTER_SETTING_KEYS = new Set(['advancedLocalPredicate', 'advancedLocalPredicateCode', 'markWatchedVideos']);
    const DIRECT_WATCH_BACK_REPEAT_MS = 2000;
    const WATCH_CHANNEL_REQUEST_ATTR = 'data-ytkit-watch-channel-want';
    const WATCH_CHANNEL_REPLY_ATTR = 'data-ytkit-watch-channel';
    // About 3 s of retries before the page's owner link has to decide alone.
    const DIRECT_WATCH_PLAYER_WAIT_ATTEMPTS = 12;
    const SUBSCRIBER_COUNT_LABELS =/(?:subscribers?|abonnenten?|abonnés?|suscriptores?|inscritos?|inscritti|подписчик(?:и|ов|а)?|チャンネル登録者|登録者|購読者|订阅者|粉丝|구독자|المشترك(?:ون|ين)?)/i;
    const NO_SUBSCRIBERS_PATTERN = /(?:\bno\s+subscribers?\b|\bkeine[nr]?\s+abonnenten?\b|нет\s+подписчик|登録者\s*(?:なし|いません)|订阅者\s*暂无|구독자\s*없음)/i;
    // These markers are deliberately explicit rather than a general-purpose
    // "AI detector": a false positive is more harmful than leaving a card
    // visible, and card-local text is too sparse to support a probabilistic
    // classifier. The channel pattern is kept narrow for the same reason.
    const SYNTHETIC_NARRATION_PATTERN = /\b(?:ai[-\s]*(?:generated|narrat(?:ed|ion)|voice(?:[-\s]?over)?)|synthetic[-\s]+(?:voice|narration)|automated[-\s]+(?:narration|voice(?:[-\s]?over)?)|text[-\s]*to[-\s]*speech|tts(?:[-\s]+voice)?|voice[-\s]+clone|elevenlabs)\b/i;
    const SYNTHETIC_CHANNEL_PATTERN = /\b(?:ai[-\s]*(?:daily|news|facts|stories|channel)|(?:daily|news|facts|stories)[-\s]*ai)\b/i;
    // The card-type words below are matched against rows folded like
    // isUpcomingCardText's (NFD, marks dropped except kana voicing, NFC).
    // Cyrillic й is a mark too, so each pattern is folded the same way or
    // "плейлист" never matches. Kana voicing marks stay, or ライブ (live)
    // would read ライフ (life). Non-Latin words sit outside \b, which only
    // anchors on ASCII word characters. French bare "double" (from "doublé")
    // is deliberately absent: it folds onto a common word.
    const FOLDED_MARK = /(?![゙゚])\p{M}/gu;
    const foldRowText = (text) => text.normalize('NFD').replace(FOLDED_MARK, '').normalize('NFC');
    const foldedRowPattern = (source) => new RegExp(foldRowText(source), 'i');
    const LIVE_ROW_PATTERN = foldedRowPattern(String.raw`(?:\b(?:live|watching now|en vivo|en directo|transmitiendo|in diretta|ao vivo|en direct|regardent maintenant|jetzt live)\b|сейчас смотрят|прямой эфир|в эфире|ライブ|生配信|視聴中|라이브|생방송|시청 중|直播|正在观看|مباشر|بث مباشر|يشاهد الآن)`);
    const MIX_ROW_PATTERN = foldedRowPattern(String.raw`(?:\b(?:youtube\s+mix|mix|mezcla|melange|miscela)\b|микс|ミックス|믹스|混合|混音|ميكس)`);
    const PLAYLIST_ROW_PATTERN = foldedRowPattern(String.raw`(?:\b(?:playlist|playlists|lista de reproduccion|liste de lecture|lista de lectura)\b|плейлист|再生リスト|재생목록|播放列表|قائمة تشغيل|قايمة تشغيل|\b\d+\s+videos?\b)`);
    const MOVIE_ROW_PATTERN = foldedRowPattern(String.raw`(?:\b(?:movie|free with ads|buy or rent|rent or buy|pelicula|gratis con anuncios|comprar o alquilar|alquilar o comprar|film|kostenlos mit werbung|kaufen oder leihen|leihen oder kaufen|gratuit avec publicites|acheter ou louer|louer ou acheter|gratis con annunci|acquista o noleggia|noleggia o acquista|filme|gratis com anuncios|comprar ou alugar|alugar ou comprar)\b|фильм|бесплатно с рекламой|купить или взять напрокат|напрокат|映画|広告付きで無料|購入またはレンタル|レンタル|영화|광고 포함 무료|구매 또는 대여|대여|电影|含广告免费|购买或租借|租借|فيلم|مجاني مع الاعلانات|شراء او استئجار)`);
    const AUTO_DUBBED_ROW_PATTERN = foldedRowPattern(String.raw`(?:\b(?:auto[-\s]?dubbed|dubbed|audio track|doblado automaticamente|doblado|pista de audio|automatisch synchronisiert|synchronisiert|tonspur|audiospur|doublage|double automatiquement|piste audio|doppiato automaticamente|doppiato|traccia audio|dublado automaticamente|dublado|faixa de audio)\b|автоматический дубляж|дубляж|аудиодорожка|自動吹き替え|吹き替え|音声トラック|자동 더빙|더빙|오디오 트랙|自动配音|配音|音轨|مدبلج تلقائيا|مدبلج|المسار الصوتي)`);
    // YouTube discloses altered or synthetic content in the player response
    // itself. That beats reading the title: a correctly disclosed video whose
    // title says nothing was invisible to the pattern above, and an ordinary
    // video titled "How AI generated my logo" matched it.
    //
    // Four spellings, because the payload has used different ones across the
    // rollout and the signal is worth nothing if the key moved.
    const SYNTHETIC_DISCLOSURE_KEYS = Object.freeze([
        'generativeAi', 'generatedWithAi', 'alteredOrSynthetic', 'madeWithAi'
    ]);

    // Walks the payload for a disclosure key. Deliberately NOT
    // JSON.stringify + regex: that allocates a copy of a payload measured in
    // megabytes on every card, and it matches the key NAME wherever it appears
    // as a string value, so a video whose description mentioned "madeWithAi"
    // would read as disclosed.
    //
    // Bounded on node count and depth. A payload that exhausts the budget
    // returns null, which falls through to the text heuristic rather than
    // claiming the video is clean.
    function findSyntheticDisclosure(payload, { maxNodes = 5000, maxDepth = 14 } = {}) {
        if (!payload || typeof payload !== 'object') return null;
        const disclosureKeys = new Set(SYNTHETIC_DISCLOSURE_KEYS);
        const seen = new Set();
        const queue = [[payload, 0]];
        let budget = maxNodes;
        while (queue.length) {
            const [node, depth] = queue.shift();
            if (budget-- <= 0) return null;
            if (depth > maxDepth || seen.has(node)) continue;
            seen.add(node);
            if (Array.isArray(node)) {
                for (const item of node) {
                    if (item && typeof item === 'object') queue.push([item, depth + 1]);
                }
                continue;
            }
            for (const [key, value] of Object.entries(node)) {
                // The key has to be present AND affirmative. A payload
                // carrying `alteredOrSynthetic: false` is YouTube reporting
                // that the creator declared it is not, which must never hide
                // anything.
                if (disclosureKeys.has(key) && value !== false && value !== null
                    && value !== undefined && value !== '' && value !== 0) {
                    return key;
                }
                if (value && typeof value === 'object') queue.push([value, depth + 1]);
            }
        }
        return null;
    }

    // YouTube's "Made with AI" label ships only in watch-page data, as a
    // primary-info badge whose icon is INFO (label "AI", "Content was made
    // with AI"; 30 labeled videos checked live 2026-10-06, and the only other
    // primary badge seen there, Auto-dubbed, uses another icon). Feed, search
    // and sidebar cards carry nothing, so a card's verdict comes from a watch
    // page the user opened or, opt-in, from a lookup of that page.
    const AI_LABEL_CACHE_KEY = 'ytkit-ai-label-verdicts';
    const AI_LABEL_CACHE_MAX = 10000;
    const AI_LABEL_TTL_DAYS = Object.freeze({ labeled: 180, clean: 30 });
    const AI_LABEL_LOOKUP_FIELDS = 'contents.twoColumnWatchNextResults.results.results.contents.videoPrimaryInfoRenderer.badges';
    // Measured 2026-10-06, signed out: 40 masked lookups at 2, 4 and 8 at
    // once all came back 200 (p50 about 630 ms, about 510 bytes each). Four
    // clears a screen of cards in a few seconds and stays well inside that.
    const AI_LABEL_LOOKUP_CONCURRENCY = 4;
    const AI_LABEL_LOOKUP_BACKOFF_MS = 60000;
    const AI_LABEL_LOOKUP_MAX_ATTEMPTS = 2;

    // true or false for a watch response (full or masked) that has the
    // primary info section; null when it has none, like a removed video.
    function readMadeWithAiLabel(data) {
        const contents = data?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
        if (!Array.isArray(contents)) return null;
        const primary = contents.map(item => item?.videoPrimaryInfoRenderer).filter(Boolean);
        if (!primary.length) return null;
        return primary.some(info => Array.isArray(info.badges)
            && info.badges.some(badge => badge?.metadataBadgeRenderer?.icon?.iconType === 'INFO'));
    }

    const FILTER_REASON_MESSAGES = Object.freeze({
        manual: ['videoHiderReasonManual', 'your saved hidden list'],
        blockedChannel: ['videoHiderReasonBlockedChannel', 'a blocked channel rule'],
        channelNotAllowed: ['videoHiderReasonChannelNotAllowed', 'your channel allowlist'],
        keyword: ['videoHiderReasonKeyword', 'a keyword rule'],
        duration: ['videoHiderReasonDuration', 'the minimum-duration rule'],
        live: ['videoHiderReasonLive', 'the live-stream filter'],
        upcoming: ['videoHiderReasonUpcoming', 'the upcoming-premiere filter'],
        mix: ['videoHiderReasonMix', 'the YouTube Mix filter'],
        playlist: ['videoHiderReasonPlaylist', 'the playlist filter'],
        movie: ['videoHiderReasonMovie', 'the movie filter'],
        autoDubbed: ['videoHiderReasonAutoDubbed', 'the auto-dubbed filter'],
        lowView: ['videoHiderReasonLowView', 'the low-view filter'],
        'synthetic-narration': ['videoHiderReasonSyntheticNarration', 'the synthetic-narration marker filter'],
        'synthetic-disclosed': ['videoHiderReasonSyntheticDisclosed', "YouTube's own altered-or-synthetic disclosure"],
        'made-with-ai': ['videoHiderReasonMadeWithAi', 'YouTube\'s "Made with AI" label'],
        'low-signal': ['videoHiderReasonLowSignal', 'the low-signal view/age filter'],
        'upload-cadence': ['videoHiderReasonUploadCadence', 'the upload-cadence filter'],
        watchedRatio: ['videoHiderReasonWatchedRatio', 'the watched-ratio filter'],
        markedWatched: ['videoHiderReasonMarkedWatched', 'your local watched marker'],
        predicate: ['videoHiderReasonPredicate', 'your advanced local rule'],
        'passed-over': ['videoHiderReasonPassedOver', 'you passed it over on earlier visits'],
        subscribed: ['videoHiderReasonSubscribed', 'the rule that keeps your subscribed channels off Home']
    });

    function normalizeHeuristicText(value) {
        return String(value || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    const FILTER_LIST_MAX_BYTES = 1024 * 1024;
    const FILTER_LIST_SUBSCRIPTION_KEY = 'ytkit-video-filter-list-subscription';

    // Titles and channel names sit inside some metadata containers (a search
    // card's #meta holds the title, meta blocks hold the byline, and a
    // lockup's first row is the channel when the sidebar, Home and
    // Subscriptions print one). The type checks must not see them: "How to
    // mix audio" read as a Mix and a channel called "Film Theory" as a movie.
    // The byline row is told apart by its spans: the views and date spans
    // carry spelled-out aria-labels, the channel name doesn't. Channel pages
    // print no byline, so their first row is the views and date.
    const CARD_ROW_SKIP_SELECTOR = '#video-title, #title-wrapper, ytd-channel-name';
    const LOCKUP_ROW_SELECTOR = '.ytContentMetadataViewModelMetadataRow, .yt-content-metadata-view-model__metadata-row';
    const LOCKUP_LABELLED_TEXT_SELECTOR = '.ytContentMetadataViewModelMetadataText[aria-label], .yt-content-metadata-view-model__metadata-text[aria-label]';
    const INPUT_HEALTH_MIN_CARDS = 12;
    const INPUT_HEALTH_NAMES = Object.freeze({
        views: ['videoHiderInputViews', 'view counts'],
        ages: ['videoHiderInputAges', 'upload ages'],
        durations: ['videoHiderInputDurations', 'durations']
    });

    function filterListError(code, message) {
        const error = new Error(message);
        error.code = code;
        return error;
    }

    async function sha256Text(value) {
        if (!globalThis.crypto?.subtle || typeof TextEncoder === 'undefined') {
            throw filterListError('integrity-error', 'SHA-256 is unavailable');
        }
        const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value)));
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    function utf8ByteLength(value) {
        if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(value)).byteLength;
        return new Blob([String(value)]).size;
    }

    function readResponseHeader(response, name) {
        const target = String(name).toLowerCase();
        const lines = String(response?.responseHeaders || '').split(/\r?\n/);
        for (const line of lines) {
            const separator = line.indexOf(':');
            if (separator <= 0 || line.slice(0, separator).trim().toLowerCase() !== target) continue;
            return line.slice(separator + 1).trim();
        }
        return '';
    }

    function classifyFilterListRefreshError(error) {
        if (typeof error?.code === 'string') return error.code;
        if (Number(error?.response?.status) >= 400) return 'http-error';
        const message = String(error?.message || error || '').toLowerCase();
        if (message.includes('too large') || message.includes('exceeds')) return 'too-large';
        if (message.includes('invalid json') || message.includes('invalid astra deck filter-list')) return 'bad-format';
        return 'unreachable';
    }

    function extractUploadCadencePerDay(text) {
        const raw = normalizeHeuristicText(text);
        if (!raw) return null;
        const explicit = raw.match(/\b(\d+(?:[.,]\d+)?)\s*(?:videos?|uploads?)\s*(?:per|a|\/)\s*(day|week|month)s?\b/i);
        if (explicit) {
            const value = Number.parseFloat(explicit[1].replace(',', '.'));
            const divisor = { day: 1, week: 7, month: 30 }[explicit[2].toLowerCase()];
            return Number.isFinite(value) && divisor ? Math.max(0, value / divisor) : null;
        }
        if (/\bmultiple\s+(?:videos?|uploads?)\s+(?:daily|per\s+day)\b/i.test(raw)) return 2;
        if (/\b(?:daily|every\s+day)\s+(?:videos?|uploads?)\b/i.test(raw)) return 1;
        return null;
    }

    function createHideVideosFromHomeFeature(deps = {}) {
        const {
            Z = { BANNER: 10000, HIDE_BTN: 10000 },
            appState = { settings: {} },
            DebugManager = { log() {} },
            DiagnosticLog = { record() {} },
            setSettingsPanelOpen = () => {},
            storageRead = (_key, fallbackValue) => fallbackValue,
            storageReadJSON = (_key, fallbackValue) => fallbackValue,
            storageWrite = () => {},
            sanitizeImportedHiddenVideos = value => (Array.isArray(value) ? value : []),
            sanitizeImportedVideoIdList = value => (Array.isArray(value) ? value : []),
            sanitizeImportedBlockedChannels = value => (Array.isArray(value) ? value : []),
            sanitizeImportedAllowedChannels = null,
            IMPORT_LIMITS = { hiddenVideos: 50000, allowedVideos: 50000, markedWatchedVideos: 5000, blockedChannels: 2000, allowedChannels: 2000 },
            VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/,
            normalizeBlockedChannelRecord = value => value,
            getBlockedChannelIdentityKeys = value => (value ? [String(value.id || value.channelId || value.handle || value.url || value)] : []),
            parseLockupChannels = globalThis.YTKitCore?.parseLockupChannels || (() => null),
            isWatchPagePath = globalThis.YTKitCore?.isWatchPagePath || (path => String(path || '').startsWith('/watch')),
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {},
            isPlainObject = value => !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype,
            createSVG = (globalThis.YTKitCore && globalThis.YTKitCore.createSVG) || createFallbackSvg,
            showToast = () => {},
            PredicateSandbox = { compile() { return { ok: false, error: 'unavailable', position: 0 }; } },
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            getVideoId = () => {
                try {
                    return new URL(globalThis.location?.href || '').searchParams.get('v');
                } catch (_) {
                    return null;
                }
            },
            markCardHidden = () => {},
            unmarkCardHidden = () => {},
            getFeatureName = feature => feature?.name || '',
            getCurrentPath = () => globalThis.location?.pathname || '',
            setFeatureHealth = () => {},
            getPlayerResponseGlobal = () => globalThis.ytInitialPlayerResponse || null,
            getInitialDataGlobal = () => globalThis.ytInitialData || null,
            getInnertubeClientVersion = () => '',
            extensionFetchJson = null,
            storageWriteJSON = storageWrite,
            filterListCodec = null,
            nowFn = () => Date.now(),
            sha256TextFn = sha256Text,
            documentRef = typeof document !== 'undefined' ? document : null,
            setTimeoutFn = (callback, delay) => setTimeout(callback, delay),
            clearTimeoutFn = timer => clearTimeout(timer),
            navigateBack = () => {
                if (globalThis.history?.length > 1) globalThis.history.back();
                else globalThis.location?.assign?.('/');
            },
            t = (_key, fallback) => fallback,
            runBudgetedElementBatch = (items, callback) => {
                const list = Array.from(items || []);
                list.forEach(callback);
                return {
                    cancel() {},
                    promise: Promise.resolve({
                        // i18n-static: internal batch diagnostic label.
                        label: 'video-hider:fallback',
                        total: list.length,
                        processed: list.length,
                        chunks: 1,
                        durationMs: 0,
                        cancelled: false
                    })
                };
            },
            injectStyle = () => ({ remove() {} })
        } = deps;
        const sanitizeAllowedChannels = typeof sanitizeImportedAllowedChannels === 'function'
            ? sanitizeImportedAllowedChannels
            : sanitizeImportedBlockedChannels;
        // The manifest and generated userscript core own this codec. A missing
        // core is a fail-closed remote-list state, not a reason to retain a
        // second parser that can drift from the storage/import boundary.
        const codec = filterListCodec || globalThis.YTKitCore?.persistedDomains || null;

        return {
            id: 'hideVideosFromHome',
            name: t('feature_hideVideosFromHome_name', 'Video Hider'),
            description: t('feature_hideVideosFromHome_desc', 'Hide videos/channels from feeds. Includes keyword filter, duration filter, and channel blocking.'),
            group: 'Content',
            icon: 'eye-off',
            isParent: true,
            _styleElement: null,
            _observer: null,
            _lastHidden: null,
            _lastMarkedWatched: null,
            _STORAGE_KEY: 'ytkit-hidden-videos',
            _ALLOWLIST_KEY: 'ytkit-video-hider-allowed-videos',
            _MARKED_WATCHED_KEY: 'ytkit-marked-watched-videos',
            _CHANNELS_KEY: 'ytkit-blocked-channels',
            _ALLOWED_CHANNELS_KEY: 'ytkit-allowed-channels',
            _IMPORTED_FILTER_RULES_KEY: 'ytkit-imported-filter-rules',
            _FILTER_LIST_SUBSCRIPTION_KEY: FILTER_LIST_SUBSCRIPTION_KEY,
            _FILTER_LIST_REFRESH_MS: 24 * 60 * 60 * 1000,
            _FILTER_LIST_REFRESH_MIN_MS: 6 * 60 * 60 * 1000,
            _FILTER_LIST_REFRESH_MAX_MS: 7 * 24 * 60 * 60 * 1000,
            _VIDEO_SELECTORS: 'yt-lockup-view-model, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-playlist-video-renderer',
            _hiddenSet: null,
            _hiddenList: null,
            _allowedSet: null,
            _allowedList: null,
            _markedWatchedSet: null,
            _markedWatchedList: null,
            _channelsCache: null,
            _channelKeyCache: null,
            _allowedChannelsCache: null,
            _allowedChannelKeyCache: null,
            _importedFilterMatchers: null,
            _filterListSubscription: null,
            _filterListRefreshTimer: null,
            // destroy() clears the refresh timer, but a refresh already in
            // flight re-armed it from its own .then(), installing a timer
            // nothing would ever cancel. That zombie kept fetching on the daily
            // cadence and, on success, re-hid videos with the feature switched
            // off. Nothing else in this module tracked teardown.
            _destroyed: false,
            _filterListRefreshInFlight: false,
            _directWatchRouteKey: null,
            _directWatchAllowedRouteKey: null,
            _directWatchTimer: null,
            _directWatchEvaluationToken: 0,
            _directWatchDialog: null,
            _directWatchBackAt: 0,
            _directWatchPreviousFocus: null,
            _directWatchPlayHandler: null,
            _directWatchResumeAfterDecision: false,
            _removedVideoNodes: [],
            // WeakMap, not Map: the key is a feed card, and an infinite-scroll
            // session discards thousands of them. A strong Map pinned every
            // hidden card and its placeholder for the life of the page, which
            // is the same subtree-pinning risk `_removedVideoNodes` uses a
            // WeakRef and a 200-entry cap to avoid twelve lines below.
            // Teardown sweeps the DOM by class instead of iterating the map;
            // a placeholder that is no longer in the document needs no removal.
            _hiddenReasonPlaceholders: new WeakMap(),
            _subsBannerCollapsed: false,
            // Hide All on Subscriptions keeps going while the feed loads.
            // Hiding what's on screen collapses the grid, YouTube loads the
            // next page into view, and that page used to arrive unhidden. The
            // sweep hides each page as it lands, stops once a run of
            // _HIDE_ALL_SWEEP_CAUGHT_UP_RUN cards arrives already hidden (where
            // the last clear ended) or after _HIDE_ALL_SWEEP_MAX_PAGES, and
            // then pauses loading so an empty feed doesn't keep fetching.
            _hideAllSweep: null,
            _HIDE_ALL_SWEEP_MAX_PAGES: 20,
            _HIDE_ALL_SWEEP_IDLE_MS: 8000,
            // Longer than a hidden Shorts shelf, shorter than a feed page.
            _HIDE_ALL_SWEEP_CAUGHT_UP_RUN: 20,
            _subsLoadState: {
                consecutiveHiddenBatches: 0,
                lastBatchSize: 0,
                lastBatchHidden: 0,
                loadingBlocked: false,
                totalVideosLoaded: 0,
                totalVideosHidden: 0
            },
            _formatSubsLoadCount(value) {
                return new Intl.NumberFormat(globalThis.YTKitCore?.formatLocale?.()).format(Math.max(0, Math.floor(Number(value) || 0)));
            },
            _formatSubsLoadPercent(value, total) {
                if (!total) return '0%';
                const percent = Math.max(0, Math.min(100, Math.round((Number(value) / Number(total)) * 100)));
                return `${new Intl.NumberFormat(globalThis.YTKitCore?.formatLocale?.()).format(percent)}%`;
            },
            _createSubsLoadStat(label, value) {
                const stat = document.createElement('div');
                stat.className = 'ytkit-subs-load-banner__stat';

                const statLabel = document.createElement('span');
                statLabel.className = 'ytkit-subs-load-banner__stat-label';
                statLabel.textContent = label;

                const statValue = document.createElement('span');
                statValue.className = 'ytkit-subs-load-banner__stat-value';
                statValue.textContent = value;
                statValue.setAttribute('translate', 'no');

                stat.appendChild(statLabel);
                stat.appendChild(statValue);
                return stat;
            },
            _removeLoadBlockedUi() {
                document.getElementById('ytkit-subs-load-banner')?.remove();
                document.getElementById('ytkit-subs-load-chip')?.remove();
            },
            _resumeSubsLoading() {
                this._subsLoadState.consecutiveHiddenBatches = 0;
                this._subsBannerCollapsed = false;
                this._removeLoadBlocker();
                window.scrollBy(0, 100);
                setTimeout(() => window.scrollBy(0, -100), 100);
            },
            _expandLoadBlockedBanner() {
                if (!this._subsLoadState.loadingBlocked) return;
                this._subsBannerCollapsed = false;
                this._showLoadBlockedBanner();
            },
            _collapseLoadBlockedBanner() {
                if (!this._subsLoadState.loadingBlocked) return;
                this._subsBannerCollapsed = true;
                this._showLoadBlockedChip();
            },
            _showLoadBlockedChip() {
                if (!this._subsLoadState.loadingBlocked) return;
                this._removeLoadBlockedUi();

                const chip = document.createElement('div');
                chip.id = 'ytkit-subs-load-chip';
                chip.className = 'ytkit-subs-load-chip';
                chip.style.setProperty('--ytkit-banner-z', String(Z.BANNER));
                chip.setAttribute('role', 'status');
                chip.setAttribute('aria-live', 'polite');

                const summaryBtn = document.createElement('button');
                summaryBtn.type = 'button';
                summaryBtn.className = 'ytkit-subs-load-chip__main';
                summaryBtn.setAttribute('aria-label', t('videoHiderSubsLoadControlsAria', 'Open subscription load controls'));

                const copy = document.createElement('span');
                copy.className = 'ytkit-subs-load-chip__copy';

                const title = document.createElement('span');
                title.className = 'ytkit-subs-load-chip__title';
                title.textContent = t('videoHiderSubsLoadChipTitle', 'Subscriptions Paused');

                const meta = document.createElement('span');
                meta.className = 'ytkit-subs-load-chip__meta';
                meta.textContent = t('videoHiderSubsLoadSummaryTpl', '{hidden} hidden of {loaded} scanned')
                    .replace('{hidden}', this._formatSubsLoadCount(this._subsLoadState.totalVideosHidden))
                    .replace('{loaded}', this._formatSubsLoadCount(this._subsLoadState.totalVideosLoaded));
                meta.setAttribute('translate', 'no');

                copy.appendChild(title);
                copy.appendChild(meta);
                summaryBtn.appendChild(copy);
                summaryBtn.addEventListener('click', () => this._expandLoadBlockedBanner());

                const resumeBtn = document.createElement('button');
                resumeBtn.type = 'button';
                resumeBtn.className = 'ytkit-subs-load-chip__resume';
                resumeBtn.textContent = t('videoHiderSubsResume', 'Resume');
                resumeBtn.addEventListener('click', () => this._resumeSubsLoading());

                chip.appendChild(summaryBtn);
                chip.appendChild(resumeBtn);
                document.body.appendChild(chip);
            },

            _resetSubsLoadState() {
                this._subsLoadState = {
                    consecutiveHiddenBatches: 0,
                    lastBatchSize: 0,
                    lastBatchHidden: 0,
                    loadingBlocked: false,
                    totalVideosLoaded: 0,
                    totalVideosHidden: 0
                };
                this._removeLoadBlocker();
            },

            _blockSubsLoading() {
                if (this._subsLoadState.loadingBlocked) return;
                this._subsLoadState.loadingBlocked = true;
                this._subsBannerCollapsed = false;
                if (this._clearBatchBuffer) this._clearBatchBuffer();
                const continuations = document.querySelectorAll('ytd-continuation-item-renderer, #continuations, ytd-browse[page-subtype="subscriptions"] ytd-continuation-item-renderer');
                continuations.forEach(cont => {
                    if (!(cont instanceof HTMLElement)) return;
                    cont.style.display = 'none';
                    cont.dataset.ytkitBlocked = 'true';
                });
                // A page already in flight lands with a fresh load trigger of
                // its own, which the loop above never saw, so loading went on
                // after the pause (measured live: eight more pages). The
                // stylesheet rule covers triggers added later too.
                document.documentElement.setAttribute('data-ytkit-subs-paused', '');
                this._showLoadBlockedBanner();
                DebugManager.log('VideoHider', 'Subscription loading blocked - too many consecutive hidden batches');
            },

            _removeLoadBlocker() {
                this._subsLoadState.loadingBlocked = false;
                this._subsBannerCollapsed = false;
                document.documentElement.removeAttribute('data-ytkit-subs-paused');
                document.querySelectorAll('[data-ytkit-blocked="true"]').forEach(el => {
                    if (!(el instanceof HTMLElement)) return;
                    el.style.display = '';
                    delete el.dataset.ytkitBlocked;
                });
                this._removeLoadBlockedUi();
            },

            _showLoadBlockedBanner() {
                if (!this._subsLoadState.loadingBlocked) return;
                if (this._subsBannerCollapsed) {
                    this._showLoadBlockedChip();
                    return;
                }
                this._removeLoadBlockedUi();
                const banner = document.createElement('div');
                banner.id = 'ytkit-subs-load-banner';
                banner.className = 'ytkit-subs-load-banner';
                banner.style.setProperty('--ytkit-banner-z', String(Z.BANNER));
                banner.setAttribute('role', 'status');
                banner.setAttribute('aria-live', 'polite');

                const icon = document.createElement('div');
                icon.className = 'ytkit-subs-load-banner__icon';
                const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '24'); svg.setAttribute('height', '24');
                svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', '#f59e0b'); svg.setAttribute('stroke-width', '2');
                svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
                const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circle.setAttribute('cx', '12'); circle.setAttribute('cy', '12'); circle.setAttribute('r', '10');
                const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line1.setAttribute('x1', '12'); line1.setAttribute('y1', '8'); line1.setAttribute('x2', '12'); line1.setAttribute('y2', '12');
                const line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line2.setAttribute('x1', '12'); line2.setAttribute('y1', '16'); line2.setAttribute('x2', '12.01'); line2.setAttribute('y2', '16');
                svg.appendChild(circle); svg.appendChild(line1); svg.appendChild(line2);
                icon.appendChild(svg);

                const body = document.createElement('div');
                body.className = 'ytkit-subs-load-banner__body';

                const textContainer = document.createElement('div');
                textContainer.className = 'ytkit-subs-load-banner__copy';

                const eyebrow = document.createElement('div');
                eyebrow.className = 'ytkit-subs-load-banner__eyebrow';
                eyebrow.textContent = t('videoHiderSubsGuard', 'Subscriptions Guard');

                const title = document.createElement('div');
                title.className = 'ytkit-subs-load-banner__title';
                title.textContent = t('videoHiderSubsLoadPaused', 'Subscription Feed Paused');

                const subtitle = document.createElement('div');
                subtitle.className = 'ytkit-subs-load-banner__subtitle';
                subtitle.textContent = t('videoHiderSubsPauseReasonTpl', '{percent} of scanned videos were hidden, so Astra Deck paused auto-loading before the feed churned through more empty batches.')
                    .replace('{percent}', this._formatSubsLoadPercent(this._subsLoadState.totalVideosHidden, this._subsLoadState.totalVideosLoaded));

                const stats = document.createElement('div');
                stats.className = 'ytkit-subs-load-banner__stats';
                stats.appendChild(this._createSubsLoadStat(t('statHidden', 'Hidden'), this._formatSubsLoadCount(this._subsLoadState.totalVideosHidden)));
                stats.appendChild(this._createSubsLoadStat(t('videoHiderSubsScannedStat', 'Scanned'), this._formatSubsLoadCount(this._subsLoadState.totalVideosLoaded)));
                stats.appendChild(this._createSubsLoadStat(t('videoHiderSubsStreakStat', 'Streak'), this._formatSubsLoadCount(this._subsLoadState.consecutiveHiddenBatches)));

                textContainer.appendChild(eyebrow);
                textContainer.appendChild(title);
                textContainer.appendChild(subtitle);
                body.appendChild(textContainer);
                body.appendChild(stats);

                const buttonContainer = document.createElement('div');
                buttonContainer.className = 'ytkit-subs-load-banner__actions';

                const resumeBtn = document.createElement('button');
                resumeBtn.type = 'button';
                resumeBtn.className = 'ytkit-subs-load-banner__btn ytkit-subs-load-banner__btn--primary';
                resumeBtn.textContent = t('videoHiderSubsResumeLoading', 'Resume Loading');
                resumeBtn.addEventListener('click', () => this._resumeSubsLoading());

                const settingsBtn = document.createElement('button');
                settingsBtn.type = 'button';
                settingsBtn.className = 'ytkit-subs-load-banner__btn';
                settingsBtn.textContent = t('videoHiderSubsReviewFilters', 'Review Filters');
                settingsBtn.addEventListener('click', () => setSettingsPanelOpen(true));

                const keepPausedBtn = document.createElement('button');
                keepPausedBtn.type = 'button';
                keepPausedBtn.className = 'ytkit-subs-load-banner__btn ytkit-subs-load-banner__btn--quiet';
                keepPausedBtn.textContent = t('videoHiderSubsKeepPaused', 'Keep Paused');
                keepPausedBtn.addEventListener('click', () => this._collapseLoadBlockedBanner());

                buttonContainer.appendChild(resumeBtn);
                buttonContainer.appendChild(settingsBtn);
                buttonContainer.appendChild(keepPausedBtn);

                banner.appendChild(icon);
                banner.appendChild(body);
                banner.appendChild(buttonContainer);
                document.body.appendChild(banner);
            },

            _trackSubsLoadBatch(processedVideos, pages = 1) {
                if (window.location.pathname !== '/feed/subscriptions') return;
                if (!appState.settings.hideVideosSubsLoadLimit) return;
                if (this._subsLoadState.loadingBlocked) return;
                const hiddenCount = processedVideos.filter(v => v.hidden).length;
                const batchSize = processedVideos.length;
                if (batchSize === 0) return;
                this._subsLoadState.totalVideosLoaded += batchSize;
                this._subsLoadState.totalVideosHidden += hiddenCount;
                this._subsLoadState.lastBatchSize = batchSize;
                this._subsLoadState.lastBatchHidden = hiddenCount;
                // v4.47.0 NF33: the prior "100% hidden" gate (allHidden =
                // hiddenCount === batchSize) over-fired in practice — any
                // 3-batch streak where every single card was hidden halted
                // pagination, even when 20% non-hidden content would have
                // loaded normally afterwards. The new gate is configurable
                // via hideVideosSubsLoadHiddenRatio (default 0.8 = 80%).
                // A batch qualifies as "mostly hidden" when its hidden
                // ratio is >= the threshold; the streak still uses the
                // existing hideVideosSubsLoadThreshold (default 3) so the
                // sliding-window semantics are preserved.
                const hiddenRatio = hiddenCount / batchSize;
                const ratioCutoff = (() => {
                    const raw = Number(appState.settings.hideVideosSubsLoadHiddenRatio);
                    if (!Number.isFinite(raw) || raw <= 0 || raw > 1) return 0.8;
                    return raw;
                })();
                const mostlyHidden = hiddenRatio >= ratioCutoff;
                const threshold = appState.settings.hideVideosSubsLoadThreshold || 3;
                if (mostlyHidden) {
                    // A batch closes 300 ms after the feed goes quiet, and a
                    // fully hidden feed loads its next page sooner than that,
                    // so twenty pages could arrive as one batch and the streak
                    // never reached the threshold. Every page in it counts.
                    const pageCount = Math.max(1, Math.floor(Number(pages)) || 1);
                    this._subsLoadState.consecutiveHiddenBatches += pageCount;
                    DebugManager.log('VideoHider', `Subs load: streak ${this._subsLoadState.consecutiveHiddenBatches}/${threshold} after ${pageCount} mostly hidden page(s) (${hiddenCount}/${batchSize} = ${Math.round(hiddenRatio * 100)}% >= ${Math.round(ratioCutoff * 100)}%)`);
                    if (this._subsLoadState.consecutiveHiddenBatches >= threshold) this._blockSubsLoading();
                } else {
                    this._subsLoadState.consecutiveHiddenBatches = 0;
                }
            },

            _readFilterListSubscription() {
                if (this._filterListSubscription === null) {
                    let stored = {};
                    try { stored = storageReadJSON(this._FILTER_LIST_SUBSCRIPTION_KEY, {}); } catch (_) { /* reason: malformed storage is treated as empty */ }
                    this._filterListSubscription = typeof codec?.sanitizeVideoFilterListSubscription === 'function'
                        ? codec.sanitizeVideoFilterListSubscription(stored)
                        : {
                            schemaVersion: 2,
                            sourceUrl: '',
                            attemptedAt: 0,
                            httpStatus: 0,
                            state: 'disabled',
                            staleEnabled: true,
                            refreshMode: 'daily',
                            errorCode: '',
                            lastKnownGood: null
                        };
                }
                return this._filterListSubscription;
            },
            _getConfiguredFilterListUrl() {
                return typeof codec?.normalizeFilterListUrl === 'function'
                    ? codec.normalizeFilterListUrl(appState.settings.hideVideosFilterListUrl || '')
                    : '';
            },
            _getRemoteFilterRules() {
                const configuredUrl = this._getConfiguredFilterListUrl();
                const subscription = this._readFilterListSubscription();
                if (!configuredUrl
                    || subscription.sourceUrl !== configuredUrl
                    || typeof codec?.resolveVideoFilterListSubscriptionState !== 'function') return null;
                const resolved = codec.resolveVideoFilterListSubscriptionState(subscription, nowFn());
                if (!resolved.rulesActive || !resolved.subscription.lastKnownGood) return null;
                return {
                    ...resolved.subscription.lastKnownGood.rules,
                    // Remote lists are data-only. Predicate code is exported
                    // for local backups, but a fetched list must never turn
                    // into executable code in a YouTube page.
                    predicateEnabled: false,
                    predicateCode: ''
                };
            },
            // Title and channel-name rules from a BlockTube backup, compiled
            // once per stored list. Without the codec nothing compiles, so the
            // rules stay off rather than running unguarded.
            _setImportedFilterRulesCache(rules) {
                const sanitize = codec?.sanitizeImportedFilterRules;
                const compile = codec?.compileImportedFilterRule;
                const matchers = [];
                if (typeof sanitize === 'function' && typeof compile === 'function') {
                    for (const rule of sanitize(rules)) {
                        const regex = compile(rule);
                        if (regex) matchers.push({ field: rule.field, regex });
                    }
                }
                this._importedFilterMatchers = matchers;
                return matchers;
            },
            _getImportedFilterMatchers() {
                if (this._importedFilterMatchers === null) {
                    this._setImportedFilterRulesCache(storageRead(this._IMPORTED_FILTER_RULES_KEY, []));
                }
                return this._importedFilterMatchers;
            },
            _getEffectiveKeywordFilters() {
                const filters = [];
                const local = String(appState.settings.hideVideosKeywordFilter || '').trim();
                if (local) filters.push(local);
                const remote = this._getRemoteFilterRules()?.keywordFilter;
                if (remote) filters.push(remote);
                return filters;
            },
            async _refreshFilterList(url = appState.settings.hideVideosFilterListUrl, options = {}) {
                if (typeof codec?.normalizeFilterListUrl !== 'function'
                    || typeof codec?.sanitizeVideoFilterListSubscription !== 'function'
                    || typeof codec?.parseRemoteVideoFilterList !== 'function') {
                    return { ok: false, code: 'bad-format', reason: 'filter-list-codec-unavailable' };
                }
                const normalizedUrl = codec.normalizeFilterListUrl(url || '');
                if (!normalizedUrl) return { ok: false, reason: 'invalid-url' };
                if (this._filterListRefreshInFlight) return this._filterListRefreshInFlight;

                const now = Math.max(0, Math.floor(Number(nowFn()) || 0));
                const previous = this._readFilterListSubscription();
                const force = options.force === true;
                if (!force
                    && previous.sourceUrl === normalizedUrl
                    && previous.attemptedAt > 0
                    && now - previous.attemptedAt < this._FILTER_LIST_REFRESH_MIN_MS) {
                    return { ok: false, skipped: true, reason: 'refresh-cooldown', subscription: previous };
                }
                if (typeof extensionFetchJson !== 'function') return { ok: false, reason: 'extension-bridge-unavailable' };

                this._filterListRefreshInFlight = (async () => {
                    try {
                        const sameUrl = previous.sourceUrl === normalizedUrl;
                        const previousGood = sameUrl ? previous.lastKnownGood : null;
                        const requestHeaders = { Accept: 'application/json' };
                        if (previousGood?.etag) requestHeaders['If-None-Match'] = previousGood.etag;
                        if (previousGood?.lastModified) requestHeaders['If-Modified-Since'] = previousGood.lastModified;
                        const result = await extensionFetchJson({
                            method: 'GET',
                            url: normalizedUrl,
                            timeout: 15000,
                            credentials: 'omit',
                            headers: requestHeaders,
                            maxResponseBytes: codec.FILTER_LIST_MAX_BYTES || FILTER_LIST_MAX_BYTES,
                            acceptNotModified: true
                        });

                        const response = result?.response || {};
                        const responseStatus = Number(response.status) || (result?.notModified ? 304 : 200);
                        const responseEtag = readResponseHeader(response, 'etag');
                        const responseLastModified = readResponseHeader(response, 'last-modified');
                        let lastKnownGood;
                        if (result?.notModified || responseStatus === 304) {
                            if (!previousGood) {
                                throw filterListError('not-modified-without-cache', 'A 304 response requires a last-known-good list');
                            }
                            lastKnownGood = {
                                ...previousGood,
                                validatedAt: now,
                                httpStatus: 304,
                                etag: responseEtag || previousGood.etag,
                                lastModified: responseLastModified || previousGood.lastModified
                            };
                        } else {
                            const serialized = typeof response.responseText === 'string'
                                ? response.responseText
                                : JSON.stringify(result?.data);
                            if (typeof serialized !== 'string'
                                || utf8ByteLength(serialized) > (codec.FILTER_LIST_MAX_BYTES || FILTER_LIST_MAX_BYTES)) {
                                throw filterListError('too-large', 'Filter list exceeds the 1 MiB limit');
                            }
                            const parsed = codec.parseRemoteVideoFilterList(result?.data);
                            const contentSha256 = await sha256TextFn(serialized);
                            if (!/^[a-f0-9]{64}$/i.test(String(contentSha256 || ''))) {
                                throw filterListError('integrity-error', 'Filter list SHA-256 could not be computed');
                            }
                            lastKnownGood = {
                                filterListVersion: parsed.version,
                                fetchedAt: now,
                                validatedAt: now,
                                httpStatus: responseStatus,
                                contentSha256,
                                etag: responseEtag,
                                lastModified: responseLastModified,
                                rules: parsed.rules
                            };
                        }
                        const next = codec.sanitizeVideoFilterListSubscription({
                            schemaVersion: codec.FILTER_LIST_SUBSCRIPTION_VERSION || 2,
                            sourceUrl: normalizedUrl,
                            attemptedAt: now,
                            httpStatus: responseStatus,
                            state: 'active',
                            staleEnabled: sameUrl ? previous.staleEnabled : true,
                            refreshMode: sameUrl ? previous.refreshMode : 'daily',
                            errorCode: '',
                            lastKnownGood
                        });
                        const writeResult = await storageWriteJSON(this._FILTER_LIST_SUBSCRIPTION_KEY, next, { immediate: true });
                        if (writeResult?.ok === false) throw filterListError('storage-error', 'Filter list cache write failed');
                        this._filterListSubscription = next;
                        this._filterListRemoteRules = null;
                        this._processAllVideosDebounced?.(0);
                        return { ok: true, notModified: responseStatus === 304, subscription: next };
                    } catch (error) {
                        const sameUrl = previous.sourceUrl === normalizedUrl;
                        const errorCode = classifyFilterListRefreshError(error);
                        const httpStatus = Number(error?.response?.status);
                        const failed = codec.sanitizeVideoFilterListSubscription({
                            schemaVersion: codec.FILTER_LIST_SUBSCRIPTION_VERSION || 2,
                            sourceUrl: normalizedUrl,
                            attemptedAt: now,
                            httpStatus: Number.isInteger(httpStatus) ? httpStatus : 0,
                            state: sameUrl && previous.lastKnownGood ? 'stale' : 'error',
                            staleEnabled: sameUrl ? previous.staleEnabled : true,
                            refreshMode: sameUrl ? previous.refreshMode : 'daily',
                            errorCode,
                            lastKnownGood: sameUrl ? previous.lastKnownGood : null
                        });
                        try {
                            const writeResult = await storageWriteJSON(this._FILTER_LIST_SUBSCRIPTION_KEY, failed, { immediate: true });
                            if (writeResult?.ok === false) throw writeResult.error || new Error('Filter list failure state write failed');
                            this._filterListSubscription = failed;
                            this._filterListRemoteRules = null;
                        } catch (writeError) {
                            DebugManager.log('VideoHider', 'Filter list cache write failed', writeError?.message || writeError);
                        }
                        DebugManager.log('VideoHider', `Filter list refresh failed (${errorCode}; HTTP ${failed.httpStatus || 0})`);
                        return {
                            ok: false,
                            code: errorCode,
                            reason: 'refresh-failed',
                            status: failed.httpStatus,
                            subscription: failed
                        };
                    } finally {
                        this._filterListRefreshInFlight = null;
                    }
                })();
                return this._filterListRefreshInFlight;
            },
            _scheduleFilterListRefresh() {
                if (this._destroyed) return;
                if (this._filterListRefreshTimer) {
                    clearTimeoutFn(this._filterListRefreshTimer);
                    this._filterListRefreshTimer = null;
                }
                const url = this._getConfiguredFilterListUrl();
                if (!url || typeof extensionFetchJson !== 'function') return;
                const subscription = this._readFilterListSubscription();
                const sameUrl = subscription.sourceUrl === url;
                const refreshMode = sameUrl ? subscription.refreshMode : 'daily';
                if (refreshMode === 'manual') return;
                const cadence = refreshMode === 'weekly'
                    ? this._FILTER_LIST_REFRESH_MAX_MS
                    : this._FILTER_LIST_REFRESH_MS;
                const now = Math.max(0, Math.floor(Number(nowFn()) || 0));
                const elapsed = sameUrl && subscription.attemptedAt > 0
                    ? Math.max(0, now - subscription.attemptedAt)
                    : 0;
                const delay = Math.max(
                    this._FILTER_LIST_REFRESH_MIN_MS,
                    Math.min(this._FILTER_LIST_REFRESH_MAX_MS, cadence - elapsed)
                );
                this._filterListRefreshTimer = setTimeoutFn(() => {
                    this._filterListRefreshTimer = null;
                    if (this._destroyed) return;
                    void this._refreshFilterList(url).then(() => this._scheduleFilterListRefresh());
                }, delay);
            },
            _refreshFilterListNow() {
                return this._refreshFilterList(undefined, { force: true });
            },
            _initializeFilterListSubscription() {
                this._scheduleFilterListRefresh();
                const subscription = this._readFilterListSubscription();
                if (subscription.refreshMode !== 'manual'
                    && this._getConfiguredFilterListUrl()
                    && typeof extensionFetchJson === 'function') {
                    void this._refreshFilterList().then(() => this._scheduleFilterListRefresh());
                }
            },

            _getHiddenVideos() {
                if (this._hiddenList === null) {
                    this._hiddenList = storageRead(this._STORAGE_KEY, []);
                    this._hiddenSet = new Set(this._hiddenList);
                }
                return this._hiddenList;
            },
            _isVideoIdHidden(videoId) {
                if (this._hiddenSet === null) this._getHiddenVideos();
                const remote = this._getRemoteFilterRules();
                return this._hiddenSet.has(videoId) || !!remote?.hiddenVideos?.includes(videoId);
            },
            _setHiddenVideos(videos) {
                const sanitized = sanitizeImportedHiddenVideos(videos);
                this._hiddenList = sanitized;
                this._hiddenSet = new Set(sanitized);
                storageWrite(this._STORAGE_KEY, sanitized);
            },
            _getAllowedVideos() {
                if (this._allowedList === null) {
                    this._allowedList = sanitizeImportedVideoIdList(storageRead(this._ALLOWLIST_KEY, []), IMPORT_LIMITS.allowedVideos);
                    this._allowedSet = new Set(this._allowedList);
                }
                return this._allowedList;
            },
            _isVideoAllowed(videoId) {
                if (!videoId) return false;
                if (this._allowedSet === null) this._getAllowedVideos();
                const remote = this._getRemoteFilterRules();
                return this._allowedSet.has(videoId) || !!remote?.allowedVideos?.includes(videoId);
            },
            _setAllowedVideos(videos) {
                const sanitized = sanitizeImportedVideoIdList(videos, IMPORT_LIMITS.allowedVideos);
                this._allowedList = sanitized;
                this._allowedSet = new Set(sanitized);
                storageWrite(this._ALLOWLIST_KEY, sanitized);
            },
            _addAllowedVideos(videoIds, options = {}) {
                if (!options.force && appState.settings.hideVideosRememberRestoredVideos === false) return [];
                const allowed = this._getAllowedVideos();
                const present = new Set(allowed);
                const added = [];
                for (const id of videoIds || []) {
                    if (!VIDEO_ID_PATTERN.test(id) || present.has(id)) continue;
                    present.add(id);
                    allowed.push(id);
                    added.push(id);
                }
                if (allowed.length > IMPORT_LIMITS.allowedVideos) {
                    allowed.splice(0, allowed.length - IMPORT_LIMITS.allowedVideos);
                }
                if (added.length > 0) this._setAllowedVideos(allowed);
                return added;
            },
            _removeAllowedVideos(videoIds) {
                const idSet = new Set(videoIds || []);
                if (idSet.size === 0) return [];
                const allowed = this._getAllowedVideos();
                const removed = allowed.filter(id => idSet.has(id));
                if (removed.length === 0) return [];
                this._setAllowedVideos(allowed.filter(id => !idSet.has(id)));
                return removed;
            },
            _getMarkedWatchedVideos() {
                if (this._markedWatchedList === null) {
                    const stored = storageRead(this._MARKED_WATCHED_KEY, []);
                    const limit = IMPORT_LIMITS.markedWatchedVideos || 5000;
                    const sanitized = sanitizeImportedVideoIdList(
                        Array.isArray(stored) ? stored.slice(-limit) : stored,
                        limit
                    );
                    this._markedWatchedList = sanitized;
                    this._markedWatchedSet = new Set(sanitized);
                    try {
                        if (JSON.stringify(stored) !== JSON.stringify(sanitized)) storageWrite(this._MARKED_WATCHED_KEY, sanitized);
                    } catch (_) {
                        // reason: malformed storage must not break feed filtering
                    }
                }
                return this._markedWatchedList;
            },
            _isVideoMarkedWatched(videoId) {
                if (!videoId) return false;
                if (this._markedWatchedSet === null) this._getMarkedWatchedVideos();
                return this._markedWatchedSet.has(videoId);
            },
            _setMarkedWatchedVideos(videos) {
                const limit = IMPORT_LIMITS.markedWatchedVideos || 5000;
                const sanitized = sanitizeImportedVideoIdList(
                    Array.isArray(videos) ? videos.slice(-limit) : videos,
                    limit
                );
                this._markedWatchedList = sanitized;
                this._markedWatchedSet = new Set(sanitized);
                storageWrite(this._MARKED_WATCHED_KEY, sanitized);
            },
            _addMarkedWatchedVideo(videoId) {
                if (!VIDEO_ID_PATTERN.test(videoId)) return false;
                const marked = this._getMarkedWatchedVideos();
                const next = marked.filter(id => id !== videoId);
                next.push(videoId);
                const limit = IMPORT_LIMITS.markedWatchedVideos || 5000;
                if (next.length > limit) next.splice(0, next.length - limit);
                this._setMarkedWatchedVideos(next);
                return true;
            },
            _removeMarkedWatchedVideo(videoId) {
                if (!videoId) return false;
                const marked = this._getMarkedWatchedVideos();
                if (!marked.includes(videoId)) return false;
                this._setMarkedWatchedVideos(marked.filter(id => id !== videoId));
                return true;
            },
            _applyMarkedWatchedState(element, marked) {
                if (!element?.classList) return;
                const active = !!marked && appState.settings.markWatchedVideos === true;
                element.classList.toggle('ytkit-video-marked-watched', active);
                if (active) element.dataset.ytkitMarkedWatched = 'true';
                else delete element.dataset.ytkitMarkedWatched;
            },
            _addHiddenVideos(videoIds) {
                const hidden = this._getHiddenVideos();
                // A Set, not hidden.includes(): Hide All passes a page of ids
                // against a list that can hold tens of thousands.
                const present = new Set(hidden);
                const added = [];
                const validIds = [];
                for (const id of videoIds || []) {
                    if (!VIDEO_ID_PATTERN.test(id)) continue;
                    validIds.push(id);
                    if (present.has(id)) continue;
                    present.add(id);
                    hidden.push(id);
                    added.push(id);
                }
                if (validIds.length > 0) this._removeAllowedVideos(validIds);
                const overflow = hidden.length - IMPORT_LIMITS.hiddenVideos;
                if (overflow > 0) {
                    hidden.splice(0, overflow);
                    this._noteHiddenListFull(overflow);
                }
                if (added.length > 0) this._setHiddenVideos(hidden);
                return added;
            },
            _hiddenListFullNoticeShown: false,
            // The list used to drop its oldest hides without a word once it
            // filled, so they just started showing up in feeds again. Say so
            // once per page load; DebugManager keeps the running count. Toasts
            // replace each other, and the hide that filled the list is about to
            // show its own "Video hidden" toast with Undo, so this one waits
            // for that to finish. It goes out as a warning: with Action Toasts
            // off (the default) only errors and warnings are drawn, and a
            // neutral notice here would reach screen readers alone.
            _noteHiddenListFull(dropped) {
                DebugManager.log('VideoHider', `Hidden list full at ${IMPORT_LIMITS.hiddenVideos}; dropped the ${dropped} oldest`);
                if (this._hiddenListFullNoticeShown) return;
                this._hiddenListFullNoticeShown = true;
                setTimeoutFn(() => showToast(
                    t('videoHiderHiddenListFullTpl', 'Your hidden list is full ({count} videos), so the oldest hides are dropped to make room.')
                        .replace('{count}', () => Number(IMPORT_LIMITS.hiddenVideos).toLocaleString(globalThis.YTKitCore?.formatLocale?.())),
                    '#f59e0b',
                    {
                        duration: 8,
                        tone: 'warning',
                        action: { text: t('toastActionManage', 'Manage'), onClick: () => this._showManager() }
                    }
                ), 5500);
            },
            _removeHiddenVideos(videoIds) {
                const idSet = new Set(videoIds || []);
                if (idSet.size === 0) return [];
                const hidden = this._getHiddenVideos();
                const removed = hidden.filter(id => idSet.has(id));
                if (removed.length === 0) return [];
                this._setHiddenVideos(hidden.filter(id => !idSet.has(id)));
                return removed;
            },
            _normalizeBlockedChannels(channels) {
                return sanitizeImportedBlockedChannels(Array.isArray(channels) ? channels : []);
            },
            _setBlockedChannelCache(channels) {
                const cachedChannels = Array.isArray(channels) ? channels : [];
                const keyCache = new Set();
                for (const channel of cachedChannels) {
                    this._getChannelIdentityKeys(channel).forEach(key => keyCache.add(key));
                }
                this._channelsCache = cachedChannels;
                this._channelKeyCache = keyCache;
                return cachedChannels;
            },
            _getBlockedChannels() {
                if (this._channelsCache === null) {
                    const stored = storageRead(this._CHANNELS_KEY, []);
                    const sanitized = this._normalizeBlockedChannels(stored);
                    this._setBlockedChannelCache(sanitized);
                    try {
                        if (JSON.stringify(stored) !== JSON.stringify(sanitized)) storageWrite(this._CHANNELS_KEY, sanitized);
                    } catch (error) {
                        void error;
                    }
                }
                return this._channelsCache;
            },
            _setBlockedChannels(channels) {
                const sanitized = this._normalizeBlockedChannels(channels);
                this._setBlockedChannelCache(sanitized);
                storageWrite(this._CHANNELS_KEY, sanitized);
            },
            _getBlockedChannelKeys() {
                if (this._channelKeyCache === null) this._getBlockedChannels();
                const localKeys = this._channelKeyCache || new Set();
                const remote = this._getRemoteFilterRules();
                if (!remote?.blockedChannels?.length) return localKeys;
                const keys = new Set(localKeys);
                remote.blockedChannels.forEach(channel => this._getChannelIdentityKeys(channel).forEach(key => keys.add(key)));
                return keys;
            },
            _getChannelIdentityKeys(channelInfo) {
                return getBlockedChannelIdentityKeys(channelInfo);
            },
            _isSameChannel(left, right) {
                const leftKeys = new Set(this._getChannelIdentityKeys(left));
                if (leftKeys.size === 0) return false;
                return this._getChannelIdentityKeys(right).some(key => leftKeys.has(key));
            },
            // A card can name several channels: YouTube lists collaborators, and
            // AI-content channels publish as multi-channel collabs specifically
            // so a single-channel rule misses them. Blocking already matched any
            // named channel, but the hide reason said only "a blocked channel
            // rule" — with two names on the card the user could not tell which
            // rule fired, or which one to unblock.
            _matchedBlockedChannel(channelInfo) {
                const infos = Array.isArray(channelInfo) ? channelInfo : [channelInfo];
                if (!infos.length) return null;
                const blockedKeys = this._getBlockedChannelKeys();
                for (const info of infos) {
                    if (!info) continue;
                    if (this._getChannelIdentityKeys(info).some(key => blockedKeys.has(key))) return info;
                }
                return null;
            },

            _isChannelBlocked(channelInfo) {
                if (Array.isArray(channelInfo)) {
                    if (!channelInfo.length) return false;
                    const blockedKeys = this._getBlockedChannelKeys();
                    return channelInfo.some(info => this._getChannelIdentityKeys(info)
                        .some(key => blockedKeys.has(key)));
                }
                if (!channelInfo) return false;
                const blockedKeys = this._getBlockedChannelKeys();
                return this._getChannelIdentityKeys(channelInfo)
                    .some(key => blockedKeys.has(key));
            },
            _addBlockedChannel(channelInfo) {
                const record = normalizeBlockedChannelRecord({
                    ...(isPlainObject(channelInfo) ? channelInfo : { id: channelInfo }),
                    blockedAt: isPlainObject(channelInfo) && channelInfo.blockedAt ? channelInfo.blockedAt : Date.now(),
                    source: isPlainObject(channelInfo) && channelInfo.source ? channelInfo.source : 'thumbnail'
                });
                if (!record) return { added: false, record: null };
                const channels = this._getBlockedChannels();
                const existing = channels.find(channel => this._isSameChannel(channel, record));
                if (existing) return { added: false, record: existing };
                this._setBlockedChannels([...channels, record]);
                return { added: true, record };
            },
            _removeBlockedChannel(channelInfo) {
                const channels = this._getBlockedChannels();
                const removed = channels.filter(channel => this._isSameChannel(channel, channelInfo));
                if (removed.length === 0) return [];
                this._setBlockedChannels(channels.filter(channel => !this._isSameChannel(channel, channelInfo)));
                return removed;
            },
            _normalizeAllowedChannels(channels) {
                return sanitizeAllowedChannels(Array.isArray(channels) ? channels : []);
            },
            _setAllowedChannelCache(channels) {
                const cachedChannels = Array.isArray(channels) ? channels : [];
                const keyCache = new Set();
                for (const channel of cachedChannels) {
                    this._getChannelIdentityKeys(channel).forEach(key => keyCache.add(key));
                }
                this._allowedChannelsCache = cachedChannels;
                this._allowedChannelKeyCache = keyCache;
                return cachedChannels;
            },
            _getAllowedChannels() {
                if (this._allowedChannelsCache === null) {
                    const stored = storageRead(this._ALLOWED_CHANNELS_KEY, []);
                    const sanitized = this._normalizeAllowedChannels(stored);
                    this._setAllowedChannelCache(sanitized);
                    try {
                        if (JSON.stringify(stored) !== JSON.stringify(sanitized)) storageWrite(this._ALLOWED_CHANNELS_KEY, sanitized);
                    } catch (error) {
                        void error;
                    }
                }
                return this._allowedChannelsCache;
            },
            _setAllowedChannels(channels) {
                const sanitized = this._normalizeAllowedChannels(channels);
                this._setAllowedChannelCache(sanitized);
                storageWrite(this._ALLOWED_CHANNELS_KEY, sanitized);
            },
            _getAllowedChannelKeys() {
                if (this._allowedChannelKeyCache === null) this._getAllowedChannels();
                const localKeys = this._allowedChannelKeyCache || new Set();
                const remote = this._getRemoteFilterRules();
                if (!remote?.allowedChannels?.length) return localKeys;
                const keys = new Set(localKeys);
                remote.allowedChannels.forEach(channel => this._getChannelIdentityKeys(channel).forEach(key => keys.add(key)));
                return keys;
            },
            _isChannelAllowed(channelInfo) {
                if (Array.isArray(channelInfo)) {
                    if (!channelInfo.length) return false;
                    const allowedKeys = this._getAllowedChannelKeys();
                    return channelInfo.some(info => this._getChannelIdentityKeys(info)
                        .some(key => allowedKeys.has(key)));
                }
                if (!channelInfo) return false;
                const allowedKeys = this._getAllowedChannelKeys();
                return this._getChannelIdentityKeys(channelInfo)
                    .some(key => allowedKeys.has(key));
            },
            _normalizeChannelInput(value) {
                const raw = typeof value === 'string' ? value.trim() : '';
                if (!raw) return null;
                return normalizeBlockedChannelRecord({ id: raw, name: raw, source: 'settings' });
            },
            _isChannelAllowlistMode() {
                return appState.settings.hideVideosChannelAllowlist === true;
            },
            _addAllowedChannel(channelInfo) {
                const record = normalizeBlockedChannelRecord({
                    ...(isPlainObject(channelInfo) ? channelInfo : { id: channelInfo }),
                    source: isPlainObject(channelInfo) && channelInfo.source ? channelInfo.source : 'thumbnail'
                });
                if (!record) return { added: false, record: null };
                const channels = this._getAllowedChannels();
                const existing = channels.find(channel => this._isSameChannel(channel, record));
                if (existing) return { added: false, record: existing };
                this._setAllowedChannels([...channels, record]);
                return { added: true, record };
            },
            _removeAllowedChannel(channelInfo) {
                const channels = this._getAllowedChannels();
                const removed = channels.filter(channel => this._isSameChannel(channel, channelInfo));
                if (removed.length === 0) return [];
                this._setAllowedChannels(channels.filter(channel => !this._isSameChannel(channel, channelInfo)));
                return removed;
            },
            _getChannelUrl(channelInfo) {
                const record = normalizeBlockedChannelRecord(channelInfo);
                if (!record) return '';
                if (record.url) return record.url;
                if (record.channelId) return `https://www.youtube.com/channel/${record.channelId}`;
                if (record.handle) return `https://www.youtube.com/${record.handle}`;
                return '';
            },

            _getDirectWatchRouteKey() {
                if (getCurrentPath() !== '/watch') return null;
                const videoId = String(getVideoId() || '').trim();
                return VIDEO_ID_PATTERN.test(videoId) ? videoId : null;
            },

            _normalizeDirectWatchChannel({ channelId = '', name = '', url = '', source = 'watch' } = {}) {
                const record = normalizeBlockedChannelRecord({
                    id: channelId || url,
                    channelId,
                    name,
                    url,
                    source
                });
                return record ? { ...record, name: name || record.name || channelId || url } : null;
            },

            _getDirectWatchChannelFromPlayer(routeKey) {
                const response = getPlayerResponseGlobal();
                const details = response?.videoDetails;
                if (!details) return { channel: null, stale: false };
                if (String(details.videoId || '') !== routeKey) return { channel: null, stale: true };
                const microformat = response?.microformat?.playerMicroformatRenderer || {};
                const channelId = String(details.channelId || '').trim();
                const url = String(microformat.ownerProfileUrl || (channelId ? `/channel/${channelId}` : '')).trim();
                return {
                    channel: this._normalizeDirectWatchChannel({
                        channelId,
                        name: String(details.author || '').trim(),
                        url,
                        source: 'player-response'
                    }),
                    stale: false
                };
            },

            _getDirectWatchChannelFromDom(routeKey, attempt = 0) {
                if (!documentRef?.querySelector) return null;
                const watchRoot = documentRef.querySelector('ytd-watch-flexy');
                const rootVideoId = watchRoot?.getAttribute?.('video-id') || '';
                if (rootVideoId && rootVideoId !== routeKey) return null;
                // During SPA navigation YouTube briefly leaves the previous
                // owner DOM mounted. Give the new route a short settle window
                // when the watch root does not expose its current video ID.
                if (!rootVideoId && attempt < 4) return null;
                const root = watchRoot || documentRef;
                const link = root.querySelector?.([
                    'ytd-watch-metadata #owner a[href^="/@"]',
                    'ytd-watch-metadata #owner a[href*="/channel/"]',
                    'ytd-video-owner-renderer a[href^="/@"]',
                    'ytd-video-owner-renderer a[href*="/channel/"]',
                    '#owner-name a[href^="/@"]',
                    '#owner-name a[href*="/channel/"]'
                ].join(', '));
                if (!link) return null;
                const url = String(link.href || link.getAttribute?.('href') || '').trim();
                const name = String(link.textContent || link.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim();
                return this._normalizeDirectWatchChannel({ name, url, source: 'watch-dom' });
            },

            _readDirectWatchChannelReply(routeKey) {
                const raw = documentRef?.documentElement?.getAttribute?.(WATCH_CHANNEL_REPLY_ATTR);
                if (!raw) return null;
                let reply = null;
                try { reply = JSON.parse(raw); } catch (_) { /* reason: a malformed reply is the same as no reply */ }
                if (reply?.id !== routeKey) return null;
                return this._normalizeDirectWatchChannel({
                    channelId: String(reply.channelId || '').trim(),
                    name: String(reply.name || '').trim(),
                    url: String(reply.url || '').trim(),
                    source: 'player-response'
                });
            },

            _resolveDirectWatchChannel(routeKey, attempt = 0) {
                const playerResult = this._getDirectWatchChannelFromPlayer(routeKey);
                if (playerResult.channel) return playerResult.channel;
                // The inline response only describes the tab's first video, so
                // after an in-app move the player itself gets asked.
                const reply = this._readDirectWatchChannelReply(routeKey);
                if (reply) return reply;
                publishBridgeAttribute(WATCH_CHANNEL_REQUEST_ATTR, `${routeKey}:${attempt}`);
                if (playerResult.stale) return null;
                const fromDom = this._getDirectWatchChannelFromDom(routeKey, attempt);
                // The owner link only names a handle, which says nothing about a
                // block recorded by channel id. A match settles it, but "not
                // blocked" has to wait for the player's fuller answer.
                if (fromDom && attempt < DIRECT_WATCH_PLAYER_WAIT_ATTEMPTS && !this._isChannelBlocked(fromDom)) return null;
                return fromDom;
            },

            _getDirectWatchVideo() {
                return documentRef?.querySelector?.('video.html5-main-video, #movie_player video, video') || null;
            },

            _pauseDirectWatchPlayback() {
                const video = this._getDirectWatchVideo();
                if (video) {
                    this._directWatchResumeAfterDecision = !video.paused && !video.ended;
                    try { video.pause?.(); } catch (_) { /* reason: player teardown can race SPA navigation */ }
                }
                try { documentRef?.getElementById?.('movie_player')?.pauseVideo?.(); } catch (_) { /* reason: private player API is best-effort */ }
            },

            _resumeDirectWatchPlayback() {
                if (!this._directWatchResumeAfterDecision) return;
                this._directWatchResumeAfterDecision = false;
                const player = documentRef?.getElementById?.('movie_player');
                try {
                    if (typeof player?.playVideo === 'function') player.playVideo();
                    else {
                        const playResult = this._getDirectWatchVideo()?.play?.();
                        playResult?.catch?.(() => {});
                    }
                } catch (_) { /* reason: playback can be rejected without a fresh user gesture */ }
            },

            _installDirectWatchPlaybackGuard() {
                if (!documentRef?.addEventListener || this._directWatchPlayHandler) return;
                this._directWatchPlayHandler = event => {
                    if (!this._directWatchDialog || event?.target?.tagName !== 'VIDEO') return;
                    try { event.target.pause?.(); } catch (_) { /* reason: detached media element */ }
                };
                documentRef.addEventListener('play', this._directWatchPlayHandler, true);
            },

            _removeDirectWatchPlaybackGuard() {
                if (this._directWatchPlayHandler) {
                    documentRef?.removeEventListener?.('play', this._directWatchPlayHandler, true);
                    this._directWatchPlayHandler = null;
                }
            },

            _closeDirectWatchInterstitial({ restoreFocus = true } = {}) {
                this._removeDirectWatchPlaybackGuard();
                const dialog = this._directWatchDialog;
                // So the dialog's own close event, which is queued, isn't read as the browser closing it.
                this._directWatchDialog = null;
                this._directWatchBackAt = 0;
                if (dialog) {
                    if (dialog.open) dialog.close();
                    // Before it leaves the document, or a toast hosted inside goes with it.
                    globalThis.YTKitCore?.toast?.raiseActiveToasts?.();
                    dialog.remove?.();
                }
                if (restoreFocus && this._directWatchPreviousFocus?.isConnected) {
                    try { this._directWatchPreviousFocus.focus?.({ preventScroll: true }); } catch (_) { /* reason: focus restoration is best-effort */ }
                }
                this._directWatchPreviousFocus = null;
            },

            _handleDirectWatchDecision(action, channelInfo) {
                if (action === 'allow-once') {
                    this._directWatchAllowedRouteKey = this._directWatchRouteKey;
                    this._closeDirectWatchInterstitial();
                    this._resumeDirectWatchPlayback();
                    return;
                }
                if (action === 'unblock') {
                    this._removeBlockedChannel(channelInfo);
                    this._closeDirectWatchInterstitial();
                    this._resumeDirectWatchPlayback();
                    // Cards already processed for this channel (the watch-page
                    // related rail) keep their hidden marker until something
                    // re-runs the pass. The toast undo path does this; this one
                    // did not, so unblocking left the rail hidden all pageview.
                    // Debounced like the feature's other refresh triggers, so
                    // the authoritative unblock above never waits on a DOM walk.
                    this._processAllVideosDebounced(0);
                    return;
                }
                if (action === 'back') {
                    // Escape can repeat before the route changes, and every press
                    // would go another entry back. A later one may still try again,
                    // since a back that stays on this video changes nothing here.
                    const now = Date.now();
                    if (now - this._directWatchBackAt < DIRECT_WATCH_BACK_REPEAT_MS) return;
                    this._directWatchBackAt = now;
                    this._directWatchDialog?.querySelectorAll?.('button').forEach(button => { button.disabled = true; });
                    navigateBack();
                }
            },

            _showDirectWatchInterstitial(channelInfo) {
                if (!documentRef?.createElement || !documentRef.body || this._directWatchDialog) return;
                this._pauseDirectWatchPlayback();
                this._installDirectWatchPlaybackGuard();
                this._directWatchPreviousFocus = documentRef.activeElement || null;

                // The dialog is the whole dim overlay and the card stays centered by grid.
                const overlay = documentRef.createElement('dialog');
                overlay.className = 'ytkit-blocked-watch-overlay';
                overlay.dataset.ytkitBlockedWatch = 'true';
                overlay.setAttribute('role', 'alertdialog');
                overlay.setAttribute('aria-labelledby', 'ytkit-blocked-watch-title');
                overlay.setAttribute('aria-describedby', 'ytkit-blocked-watch-description');

                const card = documentRef.createElement('section');
                card.className = 'ytkit-blocked-watch-dialog';

                const eyebrow = documentRef.createElement('span');
                eyebrow.className = 'ytkit-blocked-watch-eyebrow';
                eyebrow.textContent = t('statBlocked', 'Blocked');

                const title = documentRef.createElement('h2');
                title.id = 'ytkit-blocked-watch-title';
                title.textContent = t('blockedWatchTitle', 'Blocked channel');

                const description = documentRef.createElement('p');
                description.id = 'ytkit-blocked-watch-description';
                description.textContent = t('blockedWatchDescription', 'This video is from a channel you blocked.');

                const channel = documentRef.createElement('p');
                channel.className = 'ytkit-blocked-watch-channel';
                channel.textContent = channelInfo?.name || channelInfo?.handle || channelInfo?.channelId || t('blockedWatchUnknownChannel', 'Unknown channel');
                channel.setAttribute('translate', 'no');

                const actions = documentRef.createElement('div');
                actions.className = 'ytkit-blocked-watch-actions';
                const definitions = [
                    ['back', t('blockedWatchBack', 'Back')],
                    ['unblock', t('blockedWatchUnblock', 'Unblock')],
                    ['allow-once', t('blockedWatchAllowOnce', 'Allow once')]
                ];
                for (const [action, label] of definitions) {
                    const button = documentRef.createElement('button');
                    button.type = 'button';
                    button.dataset.action = action;
                    button.className = `ytkit-blocked-watch-action ytkit-blocked-watch-action--${action}`;
                    button.textContent = label;
                    button.addEventListener('click', () => this._handleDirectWatchDecision(action, channelInfo));
                    actions.appendChild(button);
                }

                card.appendChild(eyebrow);
                card.appendChild(title);
                card.appendChild(description);
                card.appendChild(channel);
                card.appendChild(actions);
                overlay.appendChild(card);
                // Escape means Back here, and the screen stays up until the route changes.
                overlay.addEventListener('cancel', event => {
                    event.preventDefault();
                    this._handleDirectWatchDecision('back', channelInfo);
                });
                // With no recent click on the page the browser closes it anyway, so
                // put it back: the blocked video stays covered until the route changes.
                overlay.addEventListener('close', () => {
                    if (this._directWatchDialog !== overlay) return;
                    try { overlay.showModal(); } catch (_) { /* reason: the screen still paints by its z-index */ }
                    this._handleDirectWatchDecision('back', channelInfo);
                });

                documentRef.body.appendChild(overlay);
                this._directWatchDialog = overlay;
                try {
                    overlay.showModal();
                    // A toast shown before the dialog is now inert outside it, Undo included.
                    globalThis.YTKitCore?.toast?.raiseActiveToasts?.();
                } catch (_) { /* reason: the screen still paints by its z-index if the browser refuses */ }
                card.querySelector?.('[data-action="back"]')?.focus?.({ preventScroll: true });
            },

            _clearDirectWatchEvaluation() {
                this._directWatchEvaluationToken += 1;
                if (this._directWatchTimer) {
                    clearTimeoutFn(this._directWatchTimer);
                    this._directWatchTimer = null;
                }
            },

            _evaluateDirectWatchBlock() {
                const routeKey = this._getDirectWatchRouteKey();
                if (routeKey !== this._directWatchRouteKey) {
                    this._clearDirectWatchEvaluation();
                    this._closeDirectWatchInterstitial({ restoreFocus: false });
                    this._directWatchAllowedRouteKey = null;
                    this._directWatchRouteKey = routeKey;
                    this._directWatchResumeAfterDecision = false;
                } else {
                    this._clearDirectWatchEvaluation();
                }
                if (!routeKey || routeKey === this._directWatchAllowedRouteKey) return;

                const token = this._directWatchEvaluationToken;
                const retry = (attempt = 0) => {
                    if (token !== this._directWatchEvaluationToken || routeKey !== this._getDirectWatchRouteKey()) return;
                    const channelInfo = this._resolveDirectWatchChannel(routeKey, attempt);
                    if (channelInfo) {
                        if (this._isChannelBlocked(channelInfo)) this._showDirectWatchInterstitial(channelInfo);
                        else this._closeDirectWatchInterstitial();
                        return;
                    }
                    if (attempt >= 31) return;
                    this._directWatchTimer = setTimeoutFn(() => {
                        this._directWatchTimer = null;
                        retry(attempt + 1);
                    }, 250);
                };
                retry();
            },

            _getCurrentScope(pathname = window.location.pathname) {
                const path = pathname || '/';
                if (path === '/') return 'home';
                if (path === '/feed/subscriptions') return 'subscriptions';
                if (path === '/results') return 'search';
                if (isWatchPagePath(path)) return 'watch';
                if (path.startsWith('/@') || path.startsWith('/channel/') || path.startsWith('/c/') || path.startsWith('/user/')) return 'channel';
                return 'other';
            },

            _isScopeEnabledForPath(pathname = window.location.pathname) {
                const scope = this._getCurrentScope(pathname);
                const settingByScope = {
                    home: 'hideVideosScopeHome',
                    subscriptions: 'hideVideosScopeSubscriptions',
                    search: 'hideVideosScopeSearch',
                    watch: 'hideVideosScopeWatch',
                    channel: 'hideVideosScopeChannels',
                    other: 'hideVideosScopeOther'
                };
                const key = settingByScope[scope];
                return !key || appState.settings[key] !== false;
            },

            // Hiding a video by id (the card X, Hide All) cleans up feeds. A
            // channel's own page is where you go to see everything it posted,
            // so those hides don't apply there. Keyword, channel and duration
            // rules still follow hideVideosScopeChannels.
            _videoIdHidesApplyHere(pathname = getCurrentPath()) {
                return this._getCurrentScope(pathname) !== 'channel';
            },

            _restoreRemovedVideoNodes(ids = null) {
                const idSet = ids ? new Set(ids) : null;
                const remaining = [];
                let restored = 0;
                this._removedVideoNodes.forEach(record => {
                    if (!record || (idSet && !idSet.has(record.videoId))) {
                        remaining.push(record);
                        return;
                    }
                    if (record.element?.isConnected) {
                        delete record.element.dataset.ytkitRemoved;
                        return;
                    }
                    if (record.parent?.isConnected) {
                        delete record.element.dataset.ytkitRemoved;
                        const anchor = record.nextSibling?.deref?.();
                        if (anchor && anchor.parentNode === record.parent) record.parent.insertBefore(record.element, anchor);
                        else record.parent.appendChild(record.element);
                        restored++;
                    }
                });
                this._removedVideoNodes = remaining;
                return restored;
            },

            _removeVideoElement(element) {
                if (!(element instanceof HTMLElement) || element.dataset.ytkitRemoved === 'true') return;
                const videoId = element.dataset.ytkitVideoId || this._extractVideoId(element);
                if (!videoId || !element.parentNode) return;
                this._removedVideoNodes = this._removedVideoNodes.filter(record => record.element !== element);
                this._removedVideoNodes.push({
                    videoId,
                    element,
                    parent: element.parentNode,
                    // WeakRef: the ex-sibling is only an ordering anchor for
                    // restore. A strong ref would pin the whole sibling subtree
                    // in memory if it is later detached itself; when the anchor
                    // is gone, restore falls back to appendChild.
                    nextSibling: element.nextSibling ? new WeakRef(element.nextSibling) : null
                });
                if (this._removedVideoNodes.length > 200) {
                    this._removedVideoNodes.splice(0, this._removedVideoNodes.length - 200);
                }
                element.dataset.ytkitRemoved = 'true';
                element.remove();
            },

            _filterReasonLabel(reason, channelName = '') {
                const named = String(channelName || '').trim();
                const normalizedReason = {
                    'auto-dubbed': 'autoDubbed',
                    'low-view': 'lowView',
                    'watched-ratio': 'watchedRatio',
                    'marked-watched': 'markedWatched'
                }[reason] || reason;
                const [key, fallback] = FILTER_REASON_MESSAGES[normalizedReason] || FILTER_REASON_MESSAGES.manual;
                const label = t(key, fallback);
                if (!named) return label;
                if (normalizedReason === 'blockedChannel') {
                    return t('videoHiderReasonBlockedChannelNamedTpl', 'a blocked channel rule ({channel})')
                        .replace('{channel}', () => named);
                }
                if (normalizedReason === 'channelNotAllowed') {
                    return t('videoHiderReasonChannelNotAllowedNamedTpl', 'your channel allowlist ({channel})')
                        .replace('{channel}', () => named);
                }
                return label;
            },

            _removeHiddenReasonPlaceholder(element) {
                const placeholder = this._hiddenReasonPlaceholders.get(element);
                placeholder?.remove();
                this._hiddenReasonPlaceholders.delete(element);
            },

            _syncHiddenReasonPlaceholder(element, reason) {
                if (appState.settings.hideVideosShowFilterReason !== true || !element.parentNode || !documentRef) {
                    this._removeHiddenReasonPlaceholder(element);
                    return;
                }
                let placeholder = this._hiddenReasonPlaceholders.get(element);
                if (placeholder && !placeholder.isConnected) {
                    this._hiddenReasonPlaceholders.delete(element);
                    placeholder = null;
                }
                if (!placeholder) {
                    placeholder = documentRef.createElement('div');
                    placeholder.className = 'ytkit-video-hidden-placeholder';
                    placeholder.setAttribute('role', 'status');
                    this._hiddenReasonPlaceholders.set(element, placeholder);
                    element.parentNode.insertBefore(placeholder, element.nextSibling);
                }
                const reasonLabel = this._filterReasonLabel(reason, element?.dataset?.ytkitFilterChannel || '');
                const label = t('videoHiderHiddenReason', 'Hidden by Video Hider: {reason}')
                    .replace('{reason}', () => reasonLabel);
                placeholder.textContent = label;
                placeholder.setAttribute('aria-label', label);
                placeholder.dataset.ytkitHiddenReason = reason;
            },

            _applyVideoHiddenState(element, shouldHide, reason = '') {
                if (!(element instanceof HTMLElement)) return !!shouldHide;
                // Both scan paths and manual hides pass through here.
                if (!shouldHide && this._shouldBlurCard(element)) element.classList.add('ytkit-spoiler-blur');
                else element.classList.remove('ytkit-spoiler-blur');
                if (!shouldHide) {
                    this._removeHiddenReasonPlaceholder(element);
                    delete element.dataset.ytkitFilterReason;
                    element.classList.remove('ytkit-video-hidden');
                    delete element.dataset.ytkitRemoved;
                    unmarkCardHidden?.(element, this.id);
                    return false;
                }
                const resolvedReason = reason || element.dataset.ytkitFilterReason || 'manual';
                element.dataset.ytkitFilterReason = resolvedReason;
                markCardHidden?.(element, {
                    featureId: this.id,
                    featureName: getFeatureName(this) || this.name,
                    rule: resolvedReason
                });
                this._syncHiddenReasonPlaceholder(element, resolvedReason);
                if (appState.settings.hideVideosRemoveHiddenCards) {
                    element.classList.add('ytkit-video-hidden');
                    this._removeVideoElement(element);
                    return true;
                }
                element.classList.add('ytkit-video-hidden');
                return true;
            },

            _extractVideoId(element) {
                const lockup = element.querySelector('.yt-lockup-view-model[class*="content-id-"]');
                if (lockup) { const m = lockup.className.match(/content-id-([a-zA-Z0-9_-]+)/); if (m) return m[1]; }
                const links = element.querySelectorAll('a[href*="/watch?v="], a[href*="/shorts/"]');
                for (const link of links) {
                    const watchMatch = link.href.match(/[?&]v=([a-zA-Z0-9_-]+)/);
                    if (watchMatch) return watchMatch[1];
                    const shortsMatch = link.href.match(/\/shorts\/([a-zA-Z0-9_-]+)/);
                    if (shortsMatch) return shortsMatch[1];
                }
                const vidEl = element.querySelector('[data-video-id]');
                return vidEl ? vidEl.getAttribute('data-video-id') : null;
            },

            // The card's id as the DOM has it right now, re-stamped so later
            // reads agree. The stamp is only a fallback for a card whose
            // links are mid-render.
            _currentCardVideoId(element) {
                const id = this._extractVideoId(element);
                if (id) {
                    element.dataset.ytkitVideoId = id;
                    return id;
                }
                return element?.dataset?.ytkitVideoId || null;
            },

            _normalizeVideoIdInput(value) {
                const raw = String(value || '').trim();
                if (VIDEO_ID_PATTERN.test(raw)) return raw;
                const directMatch = raw.match(/(?:[?&]v=|\/(?:shorts|embed|live)\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
                if (directMatch) return directMatch[1];
                try {
                    const url = new URL(raw);
                    const queryId = url.searchParams.get('v');
                    if (queryId && VIDEO_ID_PATTERN.test(queryId)) return queryId;
                    const segments = url.pathname.split('/').filter(Boolean);
                    const hostname = String(url.hostname || '').toLowerCase();
                    if ((hostname === 'youtu.be' || hostname === 'www.youtu.be') && VIDEO_ID_PATTERN.test(segments[0] || '')) return segments[0];
                    for (let i = 0; i < segments.length - 1; i++) {
                        if (['shorts', 'embed', 'live'].includes(segments[i]) && VIDEO_ID_PATTERN.test(segments[i + 1])) {
                            return segments[i + 1];
                        }
                    }
                } catch (error) {
                    void error;
                }
                return null;
            },

            _extractChannelInfos(element) {
                if (!element) return [];
                const selector = 'a[href*="/@"], a[href*="/channel/"], a[href*="/c/"], a[href*="/user/"]';
                const links = Array.from(element.querySelectorAll?.(selector) || []);
                if (!links.length) {
                    const first = element.querySelector?.(selector);
                    if (first) links.push(first);
                }
                const fallbackName = element.querySelector?.('#channel-name a, .ytd-channel-name a, [id="text"] a')?.textContent?.trim() ||
                    element.querySelector?.('#channel-name, .ytd-channel-name')?.textContent?.trim() || '';
                const seenKeys = new Set();
                const records = [];
                for (const link of links) {
                    const href = String(link?.href || link?.getAttribute?.('href') || '').trim();
                    if (!href) continue;
                    const channelName = String(link?.textContent || link?.getAttribute?.('aria-label') || '').trim()
                        || fallbackName || href;
                    const record = normalizeBlockedChannelRecord({
                        id: href,
                        url: href,
                        name: channelName,
                        source: 'dom'
                    });
                    if (!record) continue;
                    const keys = this._getChannelIdentityKeys(record);
                    const dedupeKeys = keys.length ? keys : [href.toLowerCase()];
                    if (dedupeKeys.some(key => seenKeys.has(key))) continue;
                    dedupeKeys.forEach(key => seenKeys.add(key));
                    records.push({ ...record, name: channelName || record.name });
                }
                // Watch-sidebar lockups have no channel link. The MAIN world tags
                // each lockup with the channels its own data names, so those
                // count too, beside any link.
                const tagged = this._readLockupChannels(element);
                if (records.length === 1 && records[0].handle && tagged.length === 1) {
                    this._learnChannelId(records[0].handle, tagged[0].channelId);
                }
                // The lockup's first metadata row is its byline.
                const byline = tagged.length ? element.querySelector?.(LOCKUP_ROW_SELECTOR)?.textContent?.trim() || '' : '';
                for (const channel of tagged) {
                    const record = normalizeBlockedChannelRecord({
                        id: channel.channelId,
                        channelId: channel.channelId,
                        handle: channel.handle,
                        name: (records.length === 1 ? records[0].name : '') || fallbackName || byline || channel.handle || channel.channelId,
                        source: 'lockup'
                    });
                    const keys = record ? this._getChannelIdentityKeys(record) : [];
                    if (!keys.length || keys.some(key => seenKeys.has(key))) continue;
                    keys.forEach(key => seenKeys.add(key));
                    records.push(record);
                }
                return records;
            },

            // What ytkit-main.js wrote on the lockup. A tag naming another video
            // is left over from a card YouTube reused, and says nothing.
            _readLockupChannels(element) {
                const host = element?.matches?.('yt-lockup-view-model')
                    ? element
                    : element?.querySelector?.('yt-lockup-view-model[data-ytkit-lockup-channels]');
                const parsed = parseLockupChannels(host?.getAttribute?.('data-ytkit-lockup-channels'));
                if (!parsed || parsed.videoId !== this._extractVideoId(element)) return [];
                return parsed.channels;
            },

            // A channel blocked from a feed card was saved by its handle, and the
            // sidebar names only the channel id. A card that shows both pairs
            // them, and the saved record keeps the id from then on.
            _learnChannelId(handle, channelId) {
                const handleKey = `handle:${String(handle).toLowerCase()}`;
                const channelKey = `channel:${channelId}`;
                this._learnedChannelPairs ||= new Set();
                const lists = [
                    [() => this._getBlockedChannels(), () => this._channelKeyCache, next => this._setBlockedChannels(next)],
                    [() => this._getAllowedChannels(), () => this._allowedChannelKeyCache, next => this._setAllowedChannels(next)]
                ];
                for (const [read, keys, save] of lists) {
                    const channels = read();
                    const known = keys();
                    if (!known?.has(handleKey) || known.has(channelKey) || this._learnedChannelPairs.has(handleKey + channelKey)) continue;
                    this._learnedChannelPairs.add(handleKey + channelKey);
                    let changed = false;
                    const next = channels.map((channel) => {
                        if (channel.channelId || !this._getChannelIdentityKeys(channel).includes(handleKey)) return channel;
                        changed = true;
                        return { ...channel, channelId };
                    });
                    if (changed) save(next);
                }
            },

            // The MAIN world reads lockups only while there's a channel rule. A
            // card shared by several channels links none of them.
            _syncLockupChannelTags() {
                const state = this._getBlockedChannelKeys().size > 0
                    || appState.settings.hideVideosSubscribedOnHome === true
                    || (this._isChannelAllowlistMode() && this._getAllowedChannelKeys().size > 0) ? 'on' : 'off';
                if (this._lockupTagState === state) return;
                this._lockupTagState = state;
                try {
                    publishBridgeAttribute('data-ytkit-lockup-channels-on', state);
                } catch (error) {
                    DebugManager.log('VideoHider', `Lockup channel tags not published: ${error?.message || error}`);
                }
            },

            _extractChannelInfo(element) {
                return this._extractChannelInfos(element)[0] || null;
            },

            _extractDuration(element) {
                return globalThis.YTKitCore?.readDurationSeconds?.(element) || 0;
            },

            // Lockups (Home, Subscriptions, channel pages, the watch sidebar)
            // carry no #video-title; their title anchor's visible text is the
            // title, while its aria-label appends the duration.
            _extractTitle(element) {
                return this._extractDisplayTitle(element).toLowerCase();
            },
            // Case kept: an imported regex rule without `i` is case-sensitive.
            _extractDisplayTitle(element) {
                return element.querySelector('#video-title, .title, [id="video-title"], .ytLockupMetadataViewModelTitle, .yt-lockup-metadata-view-model__title, .shortsLockupViewModelHostMetadataTitle')?.textContent?.trim() || '';
            },

            _parseCompactCount(text, options = {}) {
                const fn = globalThis.YTKitCore && globalThis.YTKitCore.parseCompactCount;
                return fn ? fn(text, null, options) : null;
            },

            // YouTube's 2026-09 cards print the count bare ("1.1M") beside a
            // views icon. Lockups (Home, Subscriptions, channel, related) keep
            // the words in that span's aria-label ("1.1 million views"); search
            // cards drop them, leaving "57M" as the first inline metadata item.
            // Those come first, then the older layouts that spell out "views".
            _extractViewCount(element) {
                for (const node of element.querySelectorAll('yt-content-metadata-view-model [aria-label]')) {
                    const count = this._parseCompactCount(node.getAttribute('aria-label') || '')
                        ?? this._parseCompactCount(node.textContent || '', { allowBare: true });
                    if (count !== null) return count;
                }
                for (const node of element.querySelectorAll('#metadata-line .inline-metadata-item')) {
                    const count = this._parseCompactCount(node.textContent || '', { allowBare: true });
                    if (count !== null) return count;
                }
                const candidates = [
                    ...element.querySelectorAll(
                        '#metadata-line, ytd-video-meta-block, .metadata, #meta, ' +
                        '#metadata-line [aria-label], ytd-video-meta-block [aria-label]'
                    )
                ];
                for (const candidate of candidates) {
                    const text = `${candidate.textContent || ''} ${candidate.getAttribute('aria-label') || ''}`;
                    const count = this._parseCompactCount(text, { allowBare: true });
                    if (count !== null) return count;
                }
                for (const titleLink of element.querySelectorAll('#video-title[aria-label], #video-title-link[aria-label]')) {
                    const count = this._parseCompactCount(titleLink.getAttribute('aria-label') || '');
                    if (count !== null) return count;
                }
                return this._parseCompactCount(element.textContent || '');
            },

            _extractWatchedRatio(element) {
                return globalThis.YTKitCore?.readWatchedPercent?.(element) || 0;
            },

            _extractDescriptionText(element) {
                const nodes = [
                    element.querySelector('#description'),
                    element.querySelector('ytd-video-meta-block #description'),
                    element.querySelector('[id="description"]'),
                    element.querySelector('.description')
                ].filter(Boolean);
                return Array.from(new Set(nodes))
                    .map(node => `${node.textContent || ''} ${node.getAttribute?.('aria-label') || ''}`)
                    .join(' ')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .toLowerCase();
            },

            _extractChannelText(element) {
                return Array.from(element.querySelectorAll('#channel-name, #channel-name a, ytd-channel-name, a[href*="/@"], a[href*="/channel/"]'))
                    .map(node => `${node.textContent || ''} ${node.getAttribute?.('aria-label') || ''} ${node.getAttribute?.('href') || ''}`)
                    .join(' ')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .toLowerCase();
            },

            _extractPredicateAgeDays(text) {
                const raw = String(text || '').replace(/\u00a0/g, ' ').trim();
                if (!raw) return null;
                const parsed = globalThis.YTKitCore?.parseRelativeYouTubeAge?.(raw);
                if (parsed?.date instanceof Date && !Number.isNaN(parsed.date.getTime())) {
                    return Math.max(0, Math.round((Date.now() - parsed.date.getTime()) / (24 * 60 * 60 * 1000)));
                }
                const match = raw.match(/\b(\d+(?:[,.]\d+)?)\s*(minute|hour|day|week|month|year)s?\s+ago\b/i);
                if (!match) return null;
                const value = Number.parseFloat(match[1].replace(',', '.'));
                const unitDays = {
                    minute: 1 / 1440,
                    hour: 1 / 24,
                    day: 1,
                    week: 7,
                    month: 30,
                    year: 365
                }[match[2].toLowerCase()];
                return Number.isFinite(value) && unitDays ? Math.max(0, Math.round(value * unitDays)) : null;
            },

            // The loaded player response describes ONE video: the one the
            // page is playing. Reading it for a feed card would answer with a
            // different video's disclosure, so the id has to match before any
            // of it counts. When it does not, this returns null and the text
            // heuristic decides, exactly as before.
            _readSyntheticDisclosure(element) {
                const response = getPlayerResponseGlobal();
                const details = response?.videoDetails;
                if (!details) return null;
                const cardId = element?.dataset?.ytkitVideoId || this._extractVideoId(element);
                if (!cardId || String(details.videoId || '') !== String(cardId)) return null;
                return findSyntheticDisclosure(response);
            },

            _aiVerdicts: null,
            _aiLookupQueue: [],
            _aiLookupQueued: new Set(),
            _aiLookupAttempts: new Map(),
            _aiLookupRunning: 0,
            _aiLookupPausedUntil: 0,
            _aiLookupResumeTimer: null,
            _aiNavigateListener: null,
            _aiDay() {
                return Math.floor(nowFn() / 86400000);
            },
            _getAiVerdicts() {
                if (this._aiVerdicts === null) {
                    const stored = storageRead(AI_LABEL_CACHE_KEY, {});
                    const verdicts = Object.create(null);
                    if (isPlainObject(stored)) {
                        for (const [id, entry] of Object.entries(stored)) {
                            if (VIDEO_ID_PATTERN.test(id) && Array.isArray(entry)
                                && (entry[0] === 0 || entry[0] === 1) && Number.isInteger(entry[1])) {
                                verdicts[id] = [entry[0], entry[1]];
                            }
                        }
                    }
                    this._aiVerdicts = verdicts;
                }
                return this._aiVerdicts;
            },
            // true, false, or undefined when unknown or older than its TTL.
            _aiVerdict(videoId) {
                const entry = this._getAiVerdicts()[videoId];
                if (!entry) return undefined;
                const ttl = entry[0] === 1 ? AI_LABEL_TTL_DAYS.labeled : AI_LABEL_TTL_DAYS.clean;
                return this._aiDay() - entry[1] > ttl ? undefined : entry[0] === 1;
            },
            _recordAiVerdict(videoId, labeled) {
                if (!VIDEO_ID_PATTERN.test(String(videoId || '')) || typeof labeled !== 'boolean') return;
                const verdicts = this._getAiVerdicts();
                const previous = verdicts[videoId]?.[0];
                verdicts[videoId] = [labeled ? 1 : 0, this._aiDay()];
                const ids = Object.keys(verdicts);
                if (ids.length > AI_LABEL_CACHE_MAX) {
                    ids.sort((a, b) => verdicts[a][1] - verdicts[b][1]);
                    for (const id of ids.slice(0, ids.length - AI_LABEL_CACHE_MAX)) delete verdicts[id];
                }
                storageWrite(AI_LABEL_CACHE_KEY, { ...verdicts });
                if (labeled && previous !== 1 && !this._destroyed) {
                    documentRef?.querySelectorAll?.(`[data-ytkit-video-id="${videoId}"]`)
                        ?.forEach?.(card => this._processVideoElement(card));
                }
            },
            // A watch response names its own video, so the hard-load data
            // stays correct after in-app navigation moves past it.
            _captureAiLabel(data) {
                if (appState.settings.hideVideosMadeWithAiFilter !== true) return;
                const videoId = data?.currentVideoEndpoint?.watchEndpoint?.videoId;
                const labeled = readMadeWithAiLabel(data);
                if (labeled !== null) this._recordAiVerdict(videoId, labeled);
            },
            _installAiLabelCapture() {
                this._resetAiLabelState();
                try {
                    this._captureAiLabel(getInitialDataGlobal());
                } catch (_) {
                    // reason: unreadable hard-load data is no verdict, never a broken init
                }
                // Read during the dispatch: Firefox hands this world a live
                // view of YouTube's object, which YouTube empties right after.
                this._aiNavigateListener = (event) => {
                    if (appState.settings.hideVideosMadeWithAiFilter !== true) return;
                    try {
                        this._captureAiLabel(event?.detail?.response?.response);
                    } catch (_) {
                        // reason: a detail that throws is no verdict, never a broken navigation
                    }
                };
                documentRef?.addEventListener?.('yt-navigate-finish', this._aiNavigateListener);
            },
            _queueAiLookup(videoId) {
                if (appState.settings.hideVideosMadeWithAiLookups !== true || typeof extensionFetchJson !== 'function') return;
                if (this._destroyed || this._aiLookupQueued.has(videoId)
                    || (this._aiLookupAttempts.get(videoId) || 0) >= AI_LABEL_LOOKUP_MAX_ATTEMPTS) return;
                this._aiLookupQueued.add(videoId);
                this._aiLookupQueue.push(videoId);
                this._pumpAiLookups();
            },
            _pumpAiLookups() {
                if (this._destroyed) return;
                const wait = this._aiLookupPausedUntil - nowFn();
                if (wait > 0) {
                    if (!this._aiLookupResumeTimer) {
                        this._aiLookupResumeTimer = setTimeoutFn(() => {
                            this._aiLookupResumeTimer = null;
                            this._pumpAiLookups();
                        }, wait);
                    }
                    return;
                }
                while (this._aiLookupRunning < AI_LABEL_LOOKUP_CONCURRENCY && this._aiLookupQueue.length) {
                    const videoId = this._aiLookupQueue.shift();
                    this._aiLookupRunning += 1;
                    this._lookupAiLabel(videoId).finally(() => {
                        this._aiLookupRunning -= 1;
                        this._pumpAiLookups();
                    });
                }
            },
            async _lookupAiLabel(videoId) {
                this._aiLookupAttempts.set(videoId, (this._aiLookupAttempts.get(videoId) || 0) + 1);
                try {
                    const { data } = await extensionFetchJson({
                        method: 'POST',
                        url: `https://www.youtube.com/youtubei/v1/next?prettyPrint=false&fields=${encodeURIComponent(AI_LABEL_LOOKUP_FIELDS)}`,
                        headers: { 'Content-Type': 'application/json' },
                        // The label is public, so this never needs the account.
                        credentials: 'omit',
                        data: JSON.stringify({
                            context: { client: { clientName: 'WEB', clientVersion: getInnertubeClientVersion() || '2.20261001.00.00' } },
                            videoId
                        }),
                        timeout: 10000,
                        retry: false
                    });
                    if (this._destroyed) return;
                    const labeled = readMadeWithAiLabel(data);
                    // A video with no primary info (removed, private) stays
                    // unknown, so it isn't asked about again this session.
                    if (labeled !== null) this._recordAiVerdict(videoId, labeled);
                    this._aiLookupQueued.delete(videoId);
                    if (labeled === null) this._aiLookupAttempts.set(videoId, AI_LABEL_LOOKUP_MAX_ATTEMPTS);
                } catch (error) {
                    if (this._destroyed) return;
                    const status = error?.response?.status;
                    if (status === 429 || status >= 500 || !status) {
                        this._aiLookupPausedUntil = nowFn() + AI_LABEL_LOOKUP_BACKOFF_MS;
                    }
                    this._aiLookupQueued.delete(videoId);
                    if ((this._aiLookupAttempts.get(videoId) || 0) < AI_LABEL_LOOKUP_MAX_ATTEMPTS) this._queueAiLookup(videoId);
                    DebugManager.log('VideoHider', `AI label lookup failed (${status || 'network'})`);
                }
            },
            _resetAiLabelState() {
                if (this._aiNavigateListener) {
                    documentRef?.removeEventListener?.('yt-navigate-finish', this._aiNavigateListener);
                    this._aiNavigateListener = null;
                }
                if (this._aiLookupResumeTimer) {
                    clearTimeoutFn(this._aiLookupResumeTimer);
                    this._aiLookupResumeTimer = null;
                }
                this._aiLookupQueue = [];
                this._aiLookupQueued = new Set();
                this._aiLookupAttempts = new Map();
                this._aiLookupPausedUntil = 0;
                this._aiVerdicts = null;
            },

            _extractVideoMetadata(element) {
                const title = this._extractTitle(element);
                const descriptionText = this._extractDescriptionText(element);
                const channelText = this._extractChannelText(element);
                // The 2026-09 lockup rows abbreviate ("6d ago") and put the
                // spelled-out form on the spans' aria-labels ("6 days ago"),
                // so those labels ride along for the age and type checks.
                // Video Age Color Coding prints an absolute date over both,
                // so the relative one it replaced is put back first.
                const printedRowsText = Array.from(element.querySelectorAll('#metadata-line, ytd-video-meta-block, #meta, ytd-badge-supported-renderer, ytd-thumbnail-overlay-time-status-renderer, ytd-thumbnail-overlay-bottom-panel-renderer, ytd-thumbnail-overlay-side-panel-renderer, yt-content-metadata-view-model, yt-thumbnail-badge-view-model'))
                    .map(node => {
                        let parts = [node];
                        if (node.tagName === 'YT-CONTENT-METADATA-VIEW-MODEL') {
                            const rows = Array.from(node.querySelectorAll(LOCKUP_ROW_SELECTOR));
                            if (rows.length > 1 && !rows[0].querySelector(LOCKUP_LABELLED_TEXT_SELECTOR)) parts = rows.slice(1);
                        }
                        let text = parts.map(part => part.textContent || '').join(' ');
                        if (node.tagName === 'YTD-VIDEO-META-BLOCK' || node.getAttribute('id') === 'meta') {
                            for (const cut of node.querySelectorAll(CARD_ROW_SKIP_SELECTOR)) text = text.replace(cut.textContent || '', ' ');
                        }
                        const labels = /^YT-(?:CONTENT-METADATA|THUMBNAIL-BADGE)-VIEW-MODEL$/.test(node.tagName || '')
                            ? parts.flatMap(part => Array.from(part.querySelectorAll('[aria-label]'), labelled => labelled.getAttribute('aria-label') || '')).join(' ')
                            : '';
                        return `${text} ${node.getAttribute('aria-label') || ''} ${labels}`;
                    })
                    .join(' ');
                const rowsText = (globalThis.YTKitCore?.restoreRelativeDates?.(printedRowsText, element) ?? printedRowsText)
                    .replace(/\s+/g, ' ').trim().toLowerCase();
                // NFD splits Latin letters from their accents so the patterns
                // below can be written unaccented — but it ALSO decomposes each
                // Hangul syllable into conjoining Jamo, which are letters, not
                // marks, so \p{M} leaves them decomposed. A precomposed Korean
                // literal then never matches, which silently made every one of
                // the six type predicates below dead on Korean. Re-composing
                // restores the syllables; the accents cannot come back because
                // their marks are already gone.
                const normalizedRowsText = foldRowText(rowsText);
                const metadataText = `${title} ${rowsText}`.replace(/\s+/g, ' ').trim();
                const hrefText = Array.from(element.querySelectorAll('a[href]')).map(link => link.getAttribute('href') || '').join(' ').toLowerCase();
                const heuristicText = `${title} ${descriptionText} ${channelText} ${hrefText}`;
                const hasDuration = this._extractDuration(element) > 0;
                const isShort = element.querySelector('ytd-reel-video-renderer, a[href*="/shorts/"], [href*="/shorts/"], [is-shorts]') ? true : null;
                // The commerce badge style marks members-only in every page
                // language; the badge text fallback handles older markup.
                const isMembersOnly = element.querySelector('badge-shape.ytBadgeShapeCommerce, .badge-shape-wiz--commerce, .badge-style-type-members-only') || /\bmembers only\b/.test(rowsText) ? true : null;
                const hasLiveMarker = !!element.querySelector('ytd-thumbnail-overlay-time-status-renderer[overlay-style="LIVE"], .badge-style-type-live-now, yt-icon-badge-shape[overlay-style="LIVE"], .ytBadgeShapeLive, .ytBadgeShapeThumbnailLive');
                const hasUpcomingMarker = !!element.querySelector('ytd-thumbnail-overlay-time-status-renderer[overlay-style="UPCOMING"], [overlay-style="UPCOMING"], [data-upcoming], [is-upcoming]');
                // A 2026-09 lockup has none of those markers. Its premiere or
                // scheduled stream says so only in words: an "Upcoming" badge
                // and a "Scheduled for" or "Premieres" row.
                const rowsSayUpcoming = globalThis.YTKitCore?.isUpcomingCardText?.(normalizedRowsText) === true;
                // Music watch pages link plain videos into a radio as well, so
                // a radio link marks a Mix only on a card with no running
                // time. A Mix has none; a video always shows one, except a
                // live stream or premiere, which shows its badge instead.
                const radioCandidate = !hasDuration && !hasLiveMarker && !hasUpcomingMarker && !rowsSayUpcoming;
                const hasRadioLink = radioCandidate && !!element.querySelector('a[href*="start_radio=1"], a[href*="list=RD"]');
                const hasMixMarker = hasRadioLink || !!element.querySelector('[is-mix], ytd-radio-renderer, [data-list-type="RD"]');
                const hasPlaylistMarker = !!element.querySelector('a[href*="/playlist?list="], ytd-thumbnail-overlay-side-panel-renderer, ytd-playlist-video-renderer, [is-playlist], [data-list-type="playlist"]');
                return {
                    title,
                    metadataText,
                    descriptionText,
                    channelText,
                    hrefText,
                    views: this._extractViewCount(element),
                    watchedRatio: this._extractWatchedRatio(element),
                    ageDays: this._extractPredicateAgeDays(rowsText),
                    syntheticNarration: SYNTHETIC_NARRATION_PATTERN.test(heuristicText)
                        || SYNTHETIC_CHANNEL_PATTERN.test(heuristicText),
                    // The key that fired, or null. Kept separate from the
                    // heuristic so the hide reason can say which signal it was,
                    // and so a disclosure never quietly reads as a text match.
                    syntheticDisclosure: this._readSyntheticDisclosure(element),
                    uploadCadencePerDay: extractUploadCadencePerDay(`${metadataText} ${descriptionText} ${channelText}`),
                    isLive: hasLiveMarker
                        || LIVE_ROW_PATTERN.test(normalizedRowsText) && !hasDuration,
                    isUpcoming: hasUpcomingMarker || rowsSayUpcoming,
                    // Type detection reads ONLY badge/metadata rows — matching
                    // against the title hid videos titled "How to mix audio",
                    // "movie review", or "top 5 videos".
                    isMix: hasMixMarker
                        || MIX_ROW_PATTERN.test(normalizedRowsText)
                        || (radioCandidate && /(?:start_radio=1|list=rd)/i.test(hrefText)),
                    isPlaylist: hasPlaylistMarker
                        || PLAYLIST_ROW_PATTERN.test(normalizedRowsText),
                    isMovie: MOVIE_ROW_PATTERN.test(normalizedRowsText),
                    isAutoDubbed: AUTO_DUBBED_ROW_PATTERN.test(normalizedRowsText),
                    isShort,
                    isMembersOnly
                };
            },

            // A filter that needs a number it can't read passes every card,
            // which looks exactly like a feed with nothing to hide. Once a
            // page's worth of cards gives no readable value, feature health
            // says so. Upload cadence isn't watched: most cards never state one.
            _inputReadability: null,
            _inputHealthDegraded: false,

            _noteFilterInputs(element, metadata) {
                const settings = appState.settings;
                const lowSignal = settings.hideVideosLowSignalFilter === true;
                // What the enabled filters need, decided by the settings and
                // never by the card in hand: a Short with the duration filter
                // on needs nothing, but that says nothing about the page.
                const needed = [];
                if (settings.hideVideosLowViewFilter || lowSignal) needed.push('views');
                if (lowSignal) needed.push('ages');
                if ((settings.hideVideosDurationFilter || 0) > 0) needed.push('durations');
                if (!needed.length) {
                    // Every filter that needed an input was switched off.
                    if (this._inputHealthDegraded) {
                        this._inputHealthDegraded = false;
                        setFeatureHealth(this.id, { status: 'initialized', source: 'video-hider-inputs', initialized: true, lastError: null });
                    }
                    return;
                }
                // A card that never carries an input is no evidence either way.
                // Live, upcoming, Shorts, playlists and Mixes have no running
                // time; live and upcoming cards count watchers, not views;
                // playlists and Mixes print no views or age; Shorts often no age.
                const noRuntime = metadata.isLive || metadata.isUpcoming || metadata.isShort || metadata.isPlaylist || metadata.isMix;
                const exempt = {
                    durations: noRuntime,
                    views: metadata.isLive || metadata.isUpcoming || metadata.isPlaylist || metadata.isMix,
                    ages: noRuntime
                };
                const observed = needed
                    .filter(input => !exempt[input])
                    .map(input => [input, input === 'views' ? metadata.views !== null
                        : input === 'ages' ? metadata.ageDays !== null
                            : this._extractDuration(element) > 0]);
                const route = getCurrentPath();
                if (this._inputReadability?.route !== route) this._inputReadability = { route, seen: {}, read: {}, cards: new WeakMap() };
                const state = this._inputReadability;
                // Cards are re-checked on every feed mutation, so each one
                // counts once per input or a single odd card fills the page.
                let noted = state.cards.get(element);
                if (!noted) state.cards.set(element, noted = new Set());
                for (const [input, readable] of observed) {
                    if (!noted.has(input)) {
                        noted.add(input);
                        state.seen[input] = (state.seen[input] || 0) + 1;
                    }
                    if (readable && !noted.has(`${input}:read`)) {
                        noted.add(`${input}:read`);
                        state.read[input] = (state.read[input] || 0) + 1;
                    }
                }
                // Only inputs a filter still needs: one switched off since
                // must not keep the report alive.
                const unreadable = needed
                    .filter(input => (state.seen[input] || 0) >= INPUT_HEALTH_MIN_CARDS && !state.read[input]);
                if (unreadable.length) {
                    const names = unreadable.map(input => t(...INPUT_HEALTH_NAMES[input]));
                    const fill = (template) => template.replace('{first}', () => names[0])
                        .replace('{second}', () => names[1] || '').replace('{third}', () => names[2] || '');
                    const list = names.length > 2 ? fill(t('videoHiderInputTrioTpl', '{first}, {second} or {third}'))
                        : names.length > 1 ? fill(t('videoHiderInputPairTpl', '{first} or {second}'))
                            : names[0];
                    this._inputHealthDegraded = true;
                    setFeatureHealth(this.id, {
                        status: 'degraded',
                        source: 'video-hider-inputs',
                        initialized: true,
                        lastError: t('videoHiderInputsUnreadableTpl', "Can't read {inputs} on this page's cards, so the filters that need them aren't hiding anything.")
                            .replace('{inputs}', () => list)
                    });
                } else if (this._inputHealthDegraded) {
                    this._inputHealthDegraded = false;
                    setFeatureHealth(this.id, {
                        status: 'initialized',
                        source: 'video-hider-inputs',
                        initialized: true,
                        lastError: null
                    });
                }
            },

            _matchesMetadataFilters(element, metadata = this._extractVideoMetadata(element)) {
                this._noteFilterInputs(element, metadata);
                if (appState.settings.hideVideosHideLive && metadata.isLive) return { hide: true, reason: 'live' };
                if (appState.settings.hideVideosHideUpcoming && metadata.isUpcoming) return { hide: true, reason: 'upcoming' };
                if (appState.settings.hideVideosHideMixes && metadata.isMix) return { hide: true, reason: 'mix' };
                if (appState.settings.hideVideosHidePlaylists && metadata.isPlaylist) return { hide: true, reason: 'playlist' };
                if (appState.settings.hideVideosHideMovies && metadata.isMovie) return { hide: true, reason: 'movie' };
                if (appState.settings.hideVideosHideAutoDubbed && metadata.isAutoDubbed) return { hide: true, reason: 'auto-dubbed' };
                if (appState.settings.hideVideosLowViewFilter) {
                    const threshold = Math.max(0, Number(appState.settings.hideVideosLowViewThreshold) || 0);
                    if (threshold > 0 && metadata.views !== null && metadata.views < threshold) return { hide: true, reason: 'low-view' };
                }
                if (appState.settings.hideVideosSyntheticNarrationFilter === true) {
                    // YouTube's own disclosure first; the title patterns stay
                    // as the fallback for everything it does not cover.
                    if (metadata.syntheticDisclosure) {
                        return {
                            hide: true,
                            reason: 'synthetic-disclosed',
                            disclosureKey: metadata.syntheticDisclosure
                        };
                    }
                    if (metadata.syntheticNarration) {
                        // Shape unchanged: the reason string is already the
                        // report of which signal fired, and the disclosed
                        // branch is the only one with a key to name.
                        return { hide: true, reason: 'synthetic-narration' };
                    }
                }
                if (appState.settings.hideVideosMadeWithAiFilter === true) {
                    const videoId = element?.dataset?.ytkitVideoId || this._extractVideoId(element);
                    const labeled = videoId ? this._aiVerdict(videoId) : false;
                    if (labeled === true) return { hide: true, reason: 'made-with-ai' };
                    if (labeled === undefined) this._queueAiLookup(videoId);
                }
                if (appState.settings.hideVideosLowSignalFilter === true) {
                    const minViews = Math.max(0, Number(appState.settings.hideVideosLowSignalMinViews) || 0);
                    const minAgeDays = Math.max(0, Number(appState.settings.hideVideosLowSignalMinAgeDays) || 0);
                    if (minViews > 0 && metadata.views !== null && metadata.views < minViews
                        && metadata.ageDays !== null && metadata.ageDays >= minAgeDays) {
                        return { hide: true, reason: 'low-signal' };
                    }
                }
                if (appState.settings.hideVideosUploadCadenceFilter === true) {
                    const maxUploadsPerDay = Math.max(0, Number(appState.settings.hideVideosUploadCadencePerDay) || 0);
                    if (maxUploadsPerDay > 0 && Number.isFinite(metadata.uploadCadencePerDay)
                        && metadata.uploadCadencePerDay > maxUploadsPerDay) {
                        return { hide: true, reason: 'upload-cadence' };
                    }
                }
                const watchedThreshold = Math.max(0, Math.min(100, Number(appState.settings.hideVideosWatchedRatio) || 0));
                if (watchedThreshold > 0 && metadata.watchedRatio >= watchedThreshold) return { hide: true, reason: 'watched-ratio' };
                return { hide: false, reason: '' };
            },

            _findThumbnailContainer(element) {
                const selectors = ['a.yt-lockup-view-model__content-image', 'a.ytLockupViewModelContentImage', 'yt-thumbnail-view-model', '#thumbnail', 'ytd-thumbnail'];
                for (const sel of selectors) {
                    if (element.matches?.(sel)) return element;
                    const candidate = element.querySelector?.(sel);
                    if (candidate) return candidate;
                }
                return null;
            },

            _createSVG(pathD) {
                const svg = createSVG('0 0 24 24', [{ type: 'path', d: pathD, fill: 'currentColor' }], { fill: 'currentColor', stroke: false });
                svg.setAttribute('width', '14');
                svg.setAttribute('height', '14');
                return svg;
            },

            // The X's label. It tells a mouse user what a right-click does.
            _quickHideLabel() {
                if (appState.settings.hideVideosAllowChannelBlock === false) return t('videoHiderHideVideoButton', 'Hide Video');
                return this._isChannelAllowlistMode()
                    ? t('videoHiderHideButtonAllowChannel', 'Hide this video (right-click to allow channel)')
                    : t('videoHiderHideButtonBlockChannel', 'Hide this video (right-click to block channel)');
            },

            _createHideButton() {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ytkit-video-hide-btn';
                btn.title = this._quickHideLabel();
                btn.setAttribute('aria-label', btn.title);
                btn.appendChild(this._createSVG('M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z'));
                return btn;
            },

            _createMarkWatchedButton(marked = false) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ytkit-video-mark-watched-btn';
                this._updateMarkWatchedButton(btn, marked);
                btn.appendChild(this._createSVG('M20 6 9 17l-5-5 1.41-1.41L9 14.17 18.59 4.59 20 6z'));
                return btn;
            },

            _updateMarkWatchedButton(btn, marked) {
                const label = marked
                    ? t('videoHiderUnmarkWatched', 'Unmark as watched')
                    : t('videoHiderMarkWatched', 'Mark as watched');
                btn.dataset.marked = marked ? 'true' : 'false';
                btn.title = label;
                btn.setAttribute('aria-label', label);
            },

            // What the card's buttons do. Each reads the id off the card as it
            // is now: YouTube re-binds new video data into recycled card
            // elements (chip clicks), so both the caller's videoId and the
            // stamp from the last scan can name the video that used to be here.
            _quickHideCard(element, videoId) {
                const id = this._currentCardVideoId(element) || videoId;
                if (id) this._hideVideo(id, element);
            },

            _quickBlockCardChannel(element) {
                if (appState.settings.hideVideosAllowChannelBlock === false) return;
                const channelInfo = this._extractChannelInfo(element);
                if (channelInfo) this._blockChannel(channelInfo, element);
            },

            _toggleCardWatched(element, videoId) {
                const id = this._currentCardVideoId(element) || videoId;
                if (!id) return;
                if (this._isVideoMarkedWatched(id)) this._unmarkWatchedVideo(id, element);
                else this._markWatchedVideo(id, element);
            },

            _syncMarkWatchedButton(element, videoId) {
                const thumbnail = this._findThumbnailContainer(element);
                if (!thumbnail) return;
                const existing = thumbnail.querySelector('.ytkit-video-mark-watched-btn');
                const controlsEnabled = appState.settings.markWatchedVideos === true && this._isScopeEnabledForPath();
                if (!controlsEnabled || !videoId) {
                    existing?.remove();
                    this._syncCardActionProxies(element, thumbnail, videoId);
                    return;
                }
                const marked = this._isVideoMarkedWatched(videoId);
                if (existing) {
                    this._updateMarkWatchedButton(existing, marked);
                    this._syncCardActionProxies(element, thumbnail, videoId);
                    return;
                }
                if (typeof window !== 'undefined' && window.getComputedStyle && window.getComputedStyle(thumbnail).position === 'static') {
                    thumbnail.style.position = 'relative';
                }
                const btn = this._createMarkWatchedButton(marked);
                btn.addEventListener('click', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    this._toggleCardWatched(element, videoId);
                });
                thumbnail.appendChild(btn);
                this._syncCardActionProxies(element, thumbnail, videoId);
            },

            _syncQuickHideButton(element, videoId) {
                const thumbnail = this._findThumbnailContainer(element);
                if (!thumbnail) return;
                const existing = thumbnail.querySelector('.ytkit-video-hide-btn');
                // No X on a channel page: the hide it records wouldn't apply
                // there, so the card would come back on the next scan.
                const controlsEnabled = appState.settings.hideVideosShowQuickHideButton !== false
                    && this._isScopeEnabledForPath()
                    && this._videoIdHidesApplyHere();
                if (!controlsEnabled) {
                    existing?.remove();
                    this._syncCardActionProxies(element, thumbnail, videoId);
                    return;
                }
                if (existing) {
                    existing.title = this._quickHideLabel();
                    existing.setAttribute('aria-label', existing.title);
                    this._syncCardActionProxies(element, thumbnail, videoId);
                    return;
                }
                if (window.getComputedStyle(thumbnail).position === 'static') thumbnail.style.position = 'relative';
                const btn = this._createHideButton();
                btn.addEventListener('click', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    this._quickHideCard(element, videoId);
                });
                btn.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    this._quickBlockCardChannel(element);
                });
                thumbnail.appendChild(btn);
                this._syncCardActionProxies(element, thumbnail, videoId);
            },

            // On a lockup card the thumbnail is a link YouTube marks
            // aria-hidden with tabindex -1, so the X and the check inside it
            // reached no screen reader and no Tab press. A visually hidden
            // pair of buttons right after the link, outside it, carries the
            // same actions with the video's title in their names. The overlay
            // buttons stay for the mouse and leave the tab order, so nothing
            // focusable is left inside the hidden link; a focused stand-in
            // lights up the overlay button it stands for. Older cards keep
            // their buttons beside the link and need no stand-ins.
            _syncCardActionProxies(element, thumbnail, videoId) {
                const link = thumbnail?.closest?.('a[href]') || null;
                const overlays = [
                    { visible: thumbnail?.querySelector('.ytkit-video-mark-watched-btn'), kind: 'mark-watched' },
                    { visible: thumbnail?.querySelector('.ytkit-video-hide-btn'), kind: 'hide' }
                ].filter(entry => entry.visible);
                const parent = link?.parentElement || null;
                let group = parent
                    ? Array.from(parent.children || []).find(child => child.classList?.contains('ytkit-video-card-actions')) || null
                    : null;
                const proxied = !!(link && parent && overlays.length);
                for (const { visible } of overlays) {
                    if (proxied) {
                        if (visible.getAttribute?.('tabindex') !== '-1') visible.setAttribute('tabindex', '-1');
                        if (visible.getAttribute?.('aria-hidden') !== 'true') visible.setAttribute('aria-hidden', 'true');
                    } else {
                        visible.removeAttribute?.('tabindex');
                        visible.removeAttribute?.('aria-hidden');
                    }
                }
                if (!proxied) {
                    group?.remove();
                    return;
                }
                if (!group) {
                    group = document.createElement('span');
                    group.className = 'ytkit-video-card-actions';
                }
                if (group.parentElement !== parent || link.nextSibling !== group) parent.insertBefore(group, link.nextSibling);
                const title = String(this._extractDisplayTitle(element) || '').replace(/\s+/g, ' ').trim().slice(0, 200);
                const named = (key, fallback, plain, plainFallback) => (
                    title ? t(key, fallback).replace('{title}', () => title) : t(plain, plainFallback)
                );
                const wanted = new Set(overlays.map(entry => entry.kind));
                Array.from(group.children || []).forEach(child => {
                    if (!wanted.has(child.dataset?.action)) child.remove();
                });
                overlays.forEach(({ visible, kind }, index) => {
                    let proxy = Array.from(group.children || []).find(child => child.dataset?.action === kind) || null;
                    if (!proxy) {
                        proxy = document.createElement('button');
                        proxy.type = 'button';
                        proxy.className = 'ytkit-video-card-action';
                        proxy.dataset.action = kind;
                        if (kind === 'hide') {
                            proxy.addEventListener('click', e => {
                                e.preventDefault();
                                e.stopPropagation();
                                const focused = document.activeElement === proxy;
                                this._quickHideCard(element, videoId);
                                if (focused) this._focusNextCardAction(proxy);
                            });
                            // The context-menu key does what a right-click on the X does.
                            proxy.addEventListener('contextmenu', e => {
                                e.preventDefault();
                                e.stopPropagation();
                                this._quickBlockCardChannel(element);
                            });
                        } else {
                            proxy.addEventListener('click', e => {
                                e.preventDefault();
                                e.stopPropagation();
                                this._toggleCardWatched(element, videoId);
                            });
                        }
                    }
                    const label = kind === 'hide'
                        ? named('videoHiderHideVideoNamedTpl', 'Hide video: {title}', 'videoHiderHideVideoButton', 'Hide Video')
                        : visible.dataset.marked === 'true'
                            ? named('videoHiderUnmarkWatchedNamedTpl', 'Unmark as watched: {title}', 'videoHiderUnmarkWatched', 'Unmark as watched')
                            : named('videoHiderMarkWatchedNamedTpl', 'Mark as watched: {title}', 'videoHiderMarkWatched', 'Mark as watched');
                    if (proxy.getAttribute('aria-label') !== label) proxy.setAttribute('aria-label', label);
                    if (kind === 'mark-watched') {
                        const pressed = visible.dataset.marked === 'true' ? 'true' : 'false';
                        if (proxy.getAttribute('aria-pressed') !== pressed) proxy.setAttribute('aria-pressed', pressed);
                    }
                    if (group.children[index] !== proxy) group.insertBefore(proxy, group.children[index] || null);
                });
            },

            // A card hidden from its own stand-in takes the focus with it, so
            // it moves on to the next card's first stand-in still showing.
            _focusNextCardAction(from) {
                const all = Array.from(document.querySelectorAll('.ytkit-video-card-action'));
                const start = all.indexOf(from);
                const shown = (button) => button.isConnected !== false
                    && !button.closest?.('.ytkit-video-hidden')
                    && button.closest?.('.ytkit-video-card-actions') !== from.closest?.('.ytkit-video-card-actions');
                const next = all.slice(start + 1).find(shown) || all.slice(0, Math.max(0, start)).reverse().find(shown);
                try { next?.focus?.(); } catch (_) { /* reason: focus moves are best-effort; the toast still offers Undo */ }
            },

            _showToast(message, buttons = []) {
                showToast(message, '#6b7280', {
                    duration: 5,
                    tone: 'neutral',
                    actions: buttons.map(button => ({
                        text: button.text,
                        onClick: button.onClick
                    }))
                });
            },

            _markWatchedVideo(videoId, element) {
                if (!this._addMarkedWatchedVideo(videoId)) return false;
                this._lastMarkedWatched = { type: 'mark', id: videoId, element };
                this._processAllVideos();
                this._showToast(t('videoHiderMarkedWatched', 'Marked as watched'), [
                    { text: t('toastActionUndo', 'Undo'), onClick: () => this._undoMarkWatched() }
                ]);
                return true;
            },

            _unmarkWatchedVideo(videoId, element) {
                if (!this._removeMarkedWatchedVideo(videoId)) return false;
                this._lastMarkedWatched = { type: 'unmark', id: videoId, element };
                this._processAllVideos();
                this._showToast(t('videoHiderUnmarkedWatched', 'Watched mark removed'), [
                    { text: t('toastActionUndo', 'Undo'), onClick: () => this._undoMarkWatched() }
                ]);
                return true;
            },

            _undoMarkWatched() {
                const last = this._lastMarkedWatched;
                if (!last) return false;
                if (last.type === 'mark') this._removeMarkedWatchedVideo(last.id);
                else this._addMarkedWatchedVideo(last.id);
                this._processAllVideos();
                this._lastMarkedWatched = null;
                return true;
            },

            _hideVideo(videoId, element) {
                const removedAllowed = this._removeAllowedVideos([videoId]);
                this._addHiddenVideos([videoId]);
                this._applyVideoHiddenState(element, true, 'manual');
                this._lastHidden = { type: 'video', id: videoId, element, removedAllowed };
                this._updatePageActionButtons();
                this._showToast(t('videoHiderHiddenToast', 'Video hidden'), [
                    { text: t('toastActionUndo', 'Undo'), onClick: () => this._undoHide() },
                    { text: t('toastActionManage', 'Manage'), onClick: () => this._showManager() }
                ]);
            },

            _blockChannel(channelInfo, _element) {
                if (!channelInfo) return;
                if (appState.settings.hideVideosAllowChannelBlock === false) {
                    showToast(t('videoHiderChannelBlockingDisabled', 'Channel blocking is disabled'), '#6b7280');
                    return;
                }
                if (this._isChannelAllowlistMode()) {
                    const result = this._addAllowedChannel(channelInfo);
                    const record = result.record || channelInfo;
                    this._hideChannelVideos(record);
                    this._lastHidden = { type: 'allowed-channel', info: record };
                    const message = result.added
                        ? t('videoHiderAllowedChannelToast', 'Channel allowed: {name}').replace('{name}', () => record.name)
                        : t('videoHiderAlreadyAllowedChannelToast', '{name} is already allowed').replace('{name}', () => record.name);
                    this._showToast(message, [
                        { text: t('toastActionUndo', 'Undo'), onClick: () => this._undoHide() },
                        { text: t('toastActionManage', 'Manage'), onClick: () => this._showManager() }
                    ]);
                    return;
                }
                const result = this._addBlockedChannel(channelInfo);
                const record = result.record || channelInfo;
                this._hideChannelVideos(record);
                this._lastHidden = { type: 'channel', info: record };
                this._showToast(result.added
                    ? t('videoHiderBlockedChannelToast', 'Blocked: {name}').replace('{name}', () => record.name)
                    : t('videoHiderAlreadyBlockedChannelToast', '{name} is already blocked').replace('{name}', () => record.name), [
                    { text: t('toastActionUndo', 'Undo'), onClick: () => this._undoHide() },
                    { text: t('toastActionManage', 'Manage'), onClick: () => this._showManager() }
                ]);
            },

            _hideChannelVideos(channelInfo) {
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(el => {
                    const infos = this._extractChannelInfos(el);
                    if (infos.some(info => this._isSameChannel(info, channelInfo))) {
                        this._applyVideoHiddenState(el, this._shouldHide(el));
                    }
                });
            },

            _undoHide() {
                if (!this._lastHidden) return;
                if (this._lastHidden.type === 'video') {
                    const hidden = this._getHiddenVideos();
                    const idx = hidden.indexOf(this._lastHidden.id);
                    if (idx > -1) { hidden.splice(idx, 1); this._setHiddenVideos(hidden); }
                    if (this._lastHidden.removedAllowed?.length) this._addAllowedVideos(this._lastHidden.removedAllowed, { force: true });
                    this._restoreRemovedVideoNodes(new Set([this._lastHidden.id]));
                    this._lastHidden.element?.classList.remove('ytkit-video-hidden');
                    // The captured element may have been recycled between hide
                    // and Undo — strip the class wherever the id landed and
                    // reprocess, mirroring _unhideVideo.
                    document.querySelectorAll(`[data-ytkit-video-id="${this._lastHidden.id}"]`)?.forEach(el => {
                        el.classList.remove('ytkit-video-hidden');
                    });
                    this._processAllVideos();
                } else if (this._lastHidden.type === 'channel') {
                    this._removeBlockedChannel(this._lastHidden.info);
                    this._processAllVideos();
                } else if (this._lastHidden.type === 'allowed-channel') {
                    this._removeAllowedChannel(this._lastHidden.info);
                    this._processAllVideos();
                }
                this._updatePageActionButtons();
                this._lastHidden = null;
            },

            _unhideVideo(videoId, options = {}) {
                const removed = this._removeHiddenVideos([videoId]);
                if (removed.length > 0) {
                    if (options.remember !== false) {
                        this._addAllowedVideos([videoId]);
                    }
                    this._restoreRemovedVideoNodes(new Set([videoId]));
                    document.querySelectorAll(`[data-ytkit-video-id="${videoId}"]`)?.forEach(el => {
                        el.classList.remove('ytkit-video-hidden');
                    });
                    this._processAllVideos();
                    this._updatePageActionButtons();
                    return true;
                }
                return false;
            },

            _showManager() {
                setSettingsPanelOpen(true);
                setTimeout(() => {
                    const navBtn = document.querySelector('.ytkit-nav-btn[data-tab="Video-Hider"]');
                    if (navBtn) navBtn.click();
                }, 100);
            },

            // An exclusion also bypasses imported rules and later hide checks. A miss does neither.
            _matchKeywords(filterStrings, title, channelName) {
                const searchText = (title + ' ' + (channelName || '')).toLowerCase();

                for (const filterStr of filterStrings) {
                    if (filterStr.startsWith('/')) continue;
                    const negativeKw = filterStr.toLowerCase().split(',')
                        .map(k => k.trim())
                        .filter(k => k.startsWith('!'))
                        .map(k => k.slice(1))
                        .filter(Boolean);
                    if (negativeKw.some(k => searchText.includes(k))) return 'exclude';
                }

                for (const filterStr of filterStrings) {
                    if (filterStr.startsWith('/')) {
                        try {
                            const cache = this._regexFilterCache || (this._regexFilterCache = new Map());
                            let compiled = cache.get(filterStr);
                            if (compiled === undefined) {
                                compiled = null;
                                const regexMatch = filterStr.match(/^\/(.+)\/([gimsuy]*)$/);
                                if (regexMatch) {
                                    const pat = regexMatch[1];
                                    // Never compile untrusted patterns without the shared guard.
                                    const unsafeRegex = globalThis.YTKitCore?.hasUnsafeRegexQuantifiers;
                                    if (typeof unsafeRegex !== 'function' || unsafeRegex(pat)) {
                                        DebugManager.log('VideoHider', 'Regex rejected: unsafe quantifiers (ReDoS risk)');
                                    } else {
                                        // Filtering is boolean and must not carry lastIndex
                                        // across title/channel tests or repeated scans.
                                        const regexFlags = regexMatch[2].replace(/[gy]/g, '');
                                        compiled = new RegExp(regexMatch[1], regexFlags);
                                    }
                                }
                                if (cache.size >= 256) cache.clear();
                                cache.set(filterStr, compiled);
                            }
                            if (compiled && (compiled.test(title) || (channelName !== undefined && compiled.test(channelName)))) return 'match';
                        } catch (e) {
                            DebugManager.log('VideoHider', 'Invalid regex pattern', e.message);
                        }
                    } else {
                        const positiveKw = filterStr.toLowerCase().split(',')
                            .map(k => k.trim())
                            .filter(k => k && !k.startsWith('!'));
                        if (positiveKw.some(k => searchText.includes(k))) return 'match';
                    }
                }
                return null;
            },

            _shouldBlurCard(element) {
                const filter = String(appState.settings.hideVideosBlurKeywords || '').trim();
                if (this._destroyed || !filter || !this._isScopeEnabledForPath()) return false;
                let channels = this._extractChannelInfos(element).map(info => info?.name).filter(Boolean).join(' ');
                if (!channels) {
                    // Sidebar bylines can lack links. Skip the labelled views and date row.
                    const row = element.querySelector(LOCKUP_ROW_SELECTOR);
                    if (row && !row.querySelector(LOCKUP_LABELLED_TEXT_SELECTOR)) channels = row.textContent.trim();
                }
                return this._matchKeywords([filter], this._extractTitle(element), channels.toLowerCase()) === 'match';
            },

            _syncWatchTitleBlur() {
                const filter = String(appState.settings.hideVideosBlurKeywords || '').trim();
                const path = getCurrentPath();
                const title = !this._destroyed && filter && isWatchPagePath(path) && this._isScopeEnabledForPath(path)
                    ? documentRef?.querySelector?.('ytd-watch-metadata h1') : null;
                const text = title?.textContent?.trim().toLowerCase();
                const blur = !!text && this._matchKeywords([filter], text) === 'match';
                if (this._watchTitle && (title !== this._watchTitle || !blur)) {
                    this._watchTitle.classList.remove('ytkit-spoiler-blur');
                    if (this._watchTitleTabAdded) this._watchTitle.removeAttribute('tabindex');
                    this._watchTitleTabAdded = false;
                }
                this._watchTitle = title;
                if (!blur) return;
                title.classList.add('ytkit-spoiler-blur');
                // A heading needs a tab stop for keyboard reveal.
                if (!title.hasAttribute('tabindex')) {
                    title.setAttribute('tabindex', '0');
                    this._watchTitleTabAdded = true;
                }
            },

            _shouldHide(element) {
                delete element.dataset.ytkitFilterReason;
                const hideForReason = (reason, channelName = '') => {
                    element.dataset.ytkitFilterReason = reason;
                    const named = String(channelName || '').trim().slice(0, 120);
                    if (named) element.dataset.ytkitFilterChannel = named;
                    else delete element.dataset.ytkitFilterChannel;
                    return true;
                };
                const videoId = this._extractVideoId(element);
                if (videoId && this._isVideoAllowed(videoId)) return false;
                if (videoId && this._videoIdHidesApplyHere() && this._isVideoIdHidden(videoId)) return hideForReason('manual');
                if (videoId
                    && appState.settings.markWatchedVideos === true
                    && appState.settings.hideVideosRemoveHiddenCards === true
                    && this._isVideoMarkedWatched(videoId)) {
                    return hideForReason('marked-watched');
                }
                const channelInfos = this._extractChannelInfos(element);
                const channelInfo = channelInfos[0] || null;
                if (this._isChannelAllowlistMode()) {
                    // Empty or unresolved allowlists are fail-open: an empty
                    // list must never hide every feed card, and cards whose
                    // channel cannot be identified must remain recoverable.
                    if (channelInfos.length
                        && this._getAllowedChannelKeys().size > 0
                        && !this._isChannelAllowed(channelInfos)) {
                        // Name what was on the card, so a collab card explains
                        // which channels failed the allowlist.
                        return hideForReason('channelNotAllowed',
                            channelInfos.map(info => info?.name).filter(Boolean).join(', '));
                    }
                } else {
                    const matched = this._matchedBlockedChannel(channelInfos);
                    if (matched) return hideForReason('blockedChannel', matched.name);
                }

                const filterStrings = this._getEffectiveKeywordFilters();
                const importedMatchers = this._getImportedFilterMatchers();
                if (filterStrings.length || importedMatchers.length) {
                    const title = this._extractTitle(element);
                    const channelName = channelInfos.map(info => info?.name || '').filter(Boolean).join(' ').toLowerCase();
                    const result = this._matchKeywords(filterStrings, title, channelName);
                    if (result === 'exclude') return false;
                    if (result === 'match') return hideForReason('keyword');

                    // Imported rules keep their own field: a title rule never
                    // matches a channel name, and the reverse. Both see the
                    // text as shown, not lowercased; keyword rules carry `i`.
                    if (importedMatchers.length) {
                        const displayTitle = this._extractDisplayTitle(element);
                        const names = channelInfos.map(info => String(info?.name || '')).filter(Boolean);
                        for (const matcher of importedMatchers) {
                            const hit = matcher.field === 'title'
                                ? matcher.regex.test(displayTitle)
                                : names.some(name => matcher.regex.test(name));
                            if (hit) return hideForReason('keyword');
                        }
                    }
                }

                const metadataMatch = this._matchesMetadataFilters(element);
                if (metadataMatch.hide) {
                    return hideForReason(metadataMatch.reason);
                }

                if (appState.settings.advancedLocalPredicate) {
                    const evaluator = this._getPredicateEvaluator();
                    if (evaluator) {
                        const ctx = this._buildPredicateCtx(element, videoId, channelInfo);
                        if (evaluator(ctx)) {
                            return hideForReason('predicate');
                        }
                    }
                }

                const minDuration = (appState.settings.hideVideosDurationFilter || 0) * 60;
                if (minDuration > 0) {
                    const duration = this._extractDuration(element);
                    if (duration > 0 && duration < minDuration) return hideForReason('duration');
                }
                if (globalThis.YTKitFeatures?.followedChannels?.current?.hides(channelInfos)) return hideForReason('subscribed');
                if (globalThis.YTKitFeatures?.passedOver?.current?.hides(videoId)) return hideForReason('passed-over');
                return false;
            },

            _getPredicateEvaluator() {
                const code = appState.settings.advancedLocalPredicateCode || '';
                if (!code.trim()) return null;
                if (this._predicateCache?.source === code) return this._predicateCache.evaluator;
                const compiled = PredicateSandbox.compile(code);
                if (!compiled.ok) {
                    DebugManager.log('Predicate', `Compile failed: ${compiled.error} (pos ${compiled.position})`);
                    this._predicateCache = { source: code, evaluator: null, error: compiled.error };
                    return null;
                }
                this._predicateCache = { source: code, evaluator: compiled.evaluator, error: null };
                return compiled.evaluator;
            },

            // v4.47.0 NF16: best-effort sub-count parser for predicate
            // ctx. YouTube occasionally renders "1.2M subscribers" in
            // card hover metadata; when present we parse it so power
            // users can write `subsCount < 1000` style rules
            // (BlockTube + PocketTube parity). Returns null when no
            // such metadata is rendered so predicates can distinguish
            // "no data" from "0 subscribers".
            _extractSubsCount(metadataText) {
                return this._parseCompactCount(metadataText, {
                    labels: SUBSCRIBER_COUNT_LABELS,
                    zeroPattern: NO_SUBSCRIBERS_PATTERN
                });
            },

            // v4.47.0 NF16: like-count lookup from the RYD cache. Cached
            // by videoId in chrome.storage.local under 'ytkit-ryd-cache'
            // when the returnDislike feature has hit the API. Returns
            // null when no entry exists so predicates can distinguish
            // "no RYD data" from "0 likes". Cached per call inside
            // _rydCacheForPredicates to avoid re-reading storage on
            // every card during a feed scan.
            _rydCacheForPredicates: null,
            _rydCacheLoadedAt: 0,
            _readRydLikes(videoId) {
                if (!videoId) return null;
                const now = Date.now();
                // Refresh in-memory cache no more than every 5s; aligns
                // with the RYD feature's own caching cadence so a fresh
                // fetch surfaces quickly without thrashing storage.
                if (!this._rydCacheForPredicates || now - this._rydCacheLoadedAt > 5000) {
                    try { this._rydCacheForPredicates = storageReadJSON('ytkit-ryd-cache', null) || {}; }
                    catch (_) { /* reason: predicate ctx must not throw on cache read failure */ this._rydCacheForPredicates = {}; }
                    this._rydCacheLoadedAt = now;
                }
                const entry = this._rydCacheForPredicates[videoId];
                if (!entry) return null;
                return Number.isFinite(entry.likes) ? entry.likes : null;
            },

            _buildPredicateCtx(element, videoId, channelInfo) {
                const metadata = this._extractVideoMetadata(element);
                const path = window.location.pathname;
                let page = 'other';
                if (path === '/' || path === '') page = 'home';
                else if (path.startsWith('/feed/subscriptions')) page = 'subscriptions';
                else if (path.startsWith('/results')) page = 'search';
                else if (isWatchPagePath(path)) page = 'watch';
                else if (path.startsWith('/@') || path.startsWith('/channel/') || path.startsWith('/c/') || path.startsWith('/user/')) page = 'channel';
                const ctx = {
                    videoId: videoId || '',
                    channelId: channelInfo?.id || '',
                    channelHandle: channelInfo?.handle || '',
                    title: (metadata?.title || '').toLowerCase(),
                    channelName: (channelInfo?.name || '').toLowerCase(),
                    descriptionText: metadata?.descriptionText || '',
                    channelText: metadata?.channelText || '',
                    syntheticNarration: !!metadata?.syntheticNarration,
                    syntheticDisclosure: metadata?.syntheticDisclosure || null,
                    uploadCadencePerDay: metadata?.uploadCadencePerDay ?? null,
                    durationSec: this._extractDuration(element) || 0,
                    viewCount: metadata?.views || 0,
                    // v4.47.0 NF16: BlockTube/PocketTube parity additions.
                    // `likes` is null when RYD data is unavailable;
                    // `subsCount` is null when the card does not render
                    // subscriber metadata. Predicates can write
                    // `likes != null && likes > 100000` for explicit-
                    // data checks, or rely on the null-as-falsy
                    // semantics of the existing comparison operators.
                    likes: this._readRydLikes(videoId),
                    subsCount: this._extractSubsCount(metadata?.metadataText),
                    ageDays: metadata?.ageDays ?? null,
                    isLive: !!metadata?.isLive,
                    isUpcoming: !!metadata?.isUpcoming,
                    isShort: metadata?.isShort ?? null,
                    isMix: !!metadata?.isMix,
                    isMembersOnly: metadata?.isMembersOnly ?? null,
                    isAutoDubbed: !!metadata?.isAutoDubbed,
                    page
                };
                return Object.freeze(ctx);
            },

            _isNestedCardHost(element) {
                // Current feeds render ytd-rich-item-renderer > yt-lockup-view-model
                // (older layouts, > ytd-rich-grid-media). All of those tags are in
                // _VIDEO_SELECTORS so a card matches twice per pass; the outer host
                // owns the verdict, so the inner one is skipped rather than
                // re-running extraction and predicate evaluation on the same card.
                return !!element?.parentElement?.closest?.(this._VIDEO_SELECTORS);
            },

            // The card that owns a verdict for this node: the node itself, or
            // the outermost card host it sits in.
            _outermostCardHost(element) {
                let host = element;
                let parent = host?.parentElement?.closest?.(this._VIDEO_SELECTORS);
                while (parent) {
                    host = parent;
                    parent = host.parentElement?.closest?.(this._VIDEO_SELECTORS);
                }
                return host;
            },

            // Cards a batch of feed mutations needs (re)judged. YouTube keeps
            // a grid slot's ytd-rich-item-renderer when it re-renders the grid
            // (chip switch, re-sort, back/forward) and swaps a new lockup in
            // under it. Queueing that inner lockup did nothing, since the
            // scanner skips nested hosts, so the slot kept the previous
            // video's id, hidden class and X button state: the new video
            // showed with no X, or the X hid the old video. The owning outer
            // card is queued instead. Lockup channel tags land on the inner
            // lockup too, and need the same mapping.
            //
            // `arrived` (a Set or WeakSet) collects the cards that are new to
            // the page: the added node or something inside it. A card reached
            // by walking up from an added lockup was already there, and the
            // Subscriptions load guard must not count it as a loaded page.
            _collectMutationCards(mutations, into = [], arrived = null) {
                const selectors = this._VIDEO_SELECTORS;
                const queue = (card, added) => {
                    const host = this._outermostCardHost(card);
                    into.push(host);
                    if (arrived && (host === added || added?.contains?.(host))) arrived.add(host);
                };
                for (const m of mutations || []) {
                    if (m.type === 'attributes') {
                        const card = m.target?.closest?.(selectors);
                        if (card) queue(card, null);
                        continue;
                    }
                    for (const node of m.addedNodes || []) {
                        if (node.nodeType !== 1) continue;
                        if (node.matches?.(selectors)) queue(node, node);
                        node.querySelectorAll?.(selectors).forEach(el => queue(el, node));
                    }
                }
                return into;
            },

            // One entry per card for the load statistics and the Hide All
            // sweep. The inner card of a 2026-09 lockup pair carries no
            // verdict and always reported "not hidden", so every batch read
            // as at most half hidden: the Subscriptions guard's 80% cutoff
            // could never be reached, and no run of hidden cards ever formed.
            _loadBatchEntry(element, hidden) {
                if (this._isNestedCardHost(element)) return null;
                return { element, hidden };
            },

            // One card of a mutation batch: judge it, and hand back a
            // statistics entry only when the card is new to the page. A reused
            // slot is judged again but was counted when it first arrived.
            _judgeMutationCard(element, arrived) {
                const hidden = this._processVideoElementWithResult(element);
                return arrived?.delete(element) ? this._loadBatchEntry(element, hidden) : null;
            },

            _processVideoElement(element) {
                if (this._isNestedCardHost(element)) return;
                element.dataset.ytkitHideProcessed = 'true';
                const videoId = this._extractVideoId(element);
                // A recycled slot whose new lockup has no links yet must not
                // keep the previous video's id.
                if (videoId) element.dataset.ytkitVideoId = videoId;
                else delete element.dataset.ytkitVideoId;
                if (!this._isScopeEnabledForPath()) {
                    this._applyVideoHiddenState(element, false);
                    this._applyMarkedWatchedState(element, false);
                    this._syncQuickHideButton(element, videoId);
                    this._syncMarkWatchedButton(element, videoId);
                    return;
                }
                const shouldHide = this._shouldHide(element);
                globalThis.YTKitFeatures?.passedOver?.current?.watch(element, shouldHide ? null : videoId);
                this._applyVideoHiddenState(element, shouldHide);
                this._applyMarkedWatchedState(element, appState.settings.markWatchedVideos === true && this._isVideoMarkedWatched(videoId));
                this._syncQuickHideButton(element, videoId);
                this._syncMarkWatchedButton(element, videoId);
            },

            _processVideoElementWithResult(element) {
                if (this._isNestedCardHost(element)) return false;
                element.dataset.ytkitHideProcessed = 'true';
                const videoId = this._extractVideoId(element);
                // A recycled slot whose new lockup has no links yet must not
                // keep the previous video's id.
                if (videoId) element.dataset.ytkitVideoId = videoId;
                else delete element.dataset.ytkitVideoId;
                if (!this._isScopeEnabledForPath()) {
                    this._applyVideoHiddenState(element, false);
                    this._applyMarkedWatchedState(element, false);
                    this._syncQuickHideButton(element, videoId);
                    this._syncMarkWatchedButton(element, videoId);
                    return false;
                }
                const shouldHide = this._shouldHide(element);
                globalThis.YTKitFeatures?.passedOver?.current?.watch(element, shouldHide ? null : videoId);
                this._applyVideoHiddenState(element, shouldHide);
                this._applyMarkedWatchedState(element, appState.settings.markWatchedVideos === true && this._isVideoMarkedWatched(videoId));
                this._syncQuickHideButton(element, videoId);
                this._syncMarkWatchedButton(element, videoId);
                return shouldHide;
            },

            _processAllDebounceTimer: null,
            _chipSecondPassTimer: null,
            _processAllBudgetHandle: null,
            _mutationBudgetHandle: null,
            _lastScanDiagnostics: null,
            _cancelBudgetedScans() {
                this._processAllBudgetHandle?.cancel?.();
                this._mutationBudgetHandle?.cancel?.();
                this._processAllBudgetHandle = null;
                this._mutationBudgetHandle = null;
            },
            _recordScanDiagnostics(result) {
                if (!result) return;
                this._lastScanDiagnostics = {
                    label: result.label || 'video-hider',
                    total: result.total || 0,
                    processed: result.processed || 0,
                    chunks: result.chunks || 0,
                    durationMs: Math.round((result.durationMs || 0) * 10) / 10,
                    cancelled: !!result.cancelled
                };
                if ((result.chunks || 0) > 1 || (result.durationMs || 0) > 16) {
                    DebugManager.log('VideoHider', `Budgeted scan ${this._lastScanDiagnostics.label}: ${this._lastScanDiagnostics.processed}/${this._lastScanDiagnostics.total} cards in ${this._lastScanDiagnostics.chunks} chunks (${this._lastScanDiagnostics.durationMs}ms)`);
                }
            },
            // v4.58.1 invariant, extended to the rule-driven filters: a feed
            // filter that would hide more than a quarter of a reasonably sized
            // feed is misfiring, so it must fail OPEN, reveal what it hid and
            // say so. Only the HEURISTIC reasons are guarded - keyword,
            // duration and predicate rules are the ones that silently empty a
            // feed when a rule over-matches. Deliberate choices are exempt:
            // manual hides, blocked channels, subscribed channels on Home,
            // marked-watched, and allowlist mode, where hiding everything
            // unlisted is the entire point.
            // YouTube's Made with AI label is exempt too: it's YouTube's own
            // verdict, not a guess, and a search for AI videos can be mostly
            // labeled for real.
            _RULE_HIDE_REASONS: Object.freeze(['keyword', 'duration', 'predicate', 'synthetic-narration', 'synthetic-disclosed', 'low-signal', 'upload-cadence']),
            _MAX_RULE_HIDDEN_RATIO: 0.25,
            _RATIO_GUARD_MIN_CARDS: 8,
            _lastRuleHideGuard: null,
            // The page-wide card set for a ratio check. Cards detached by
            // remove-mode are no longer matched by a DOM query, so they have to
            // be added back in or the numerator silently shrinks to zero and
            // the guard can never fire in exactly the mode where an emptied
            // feed is most alarming.
            _guardCardSet() {
                const live = Array.from(document.querySelectorAll(this._VIDEO_SELECTORS));
                const detached = this._removedVideoNodes
                    .map((record) => record?.element)
                    .filter((el) => el && !el.isConnected);
                return detached.length ? live.concat(detached) : live;
            },
            _enforceRuleHideRatioGuard(cards) {
                if (!Array.isArray(cards) || cards.length < this._RATIO_GUARD_MIN_CARDS) return false;
                const guarded = this._RULE_HIDE_REASONS;
                const overreaching = cards.filter((el) => {
                    const reason = el?.dataset?.ytkitFilterReason;
                    return !!reason
                        && guarded.includes(reason)
                        && el.classList?.contains?.('ytkit-video-hidden');
                });
                if (overreaching.length / cards.length <= this._MAX_RULE_HIDDEN_RATIO) {
                    this._lastRuleHideGuard = null;
                    return false;
                }
                // Revealing means clearing the hide state AND putting back any
                // card that remove-mode detached. Without the second half the
                // guard cleared classes on orphaned nodes and toasted "left
                // visible" while the feed stayed empty until the next
                // navigation. Read the marker before _applyVideoHiddenState
                // deletes it.
                const removedIds = [];
                for (const el of overreaching) {
                    if (el?.dataset?.ytkitRemoved === 'true') {
                        const id = el.dataset.ytkitVideoId || this._extractVideoId(el);
                        if (id) removedIds.push(id);
                    }
                    this._applyVideoHiddenState(el, false);
                }
                if (removedIds.length) this._restoreRemovedVideoNodes(new Set(removedIds));
                this._lastRuleHideGuard = { hidden: overreaching.length, total: cards.length };
                const message = `refused to hide ${overreaching.length}/${cards.length} cards by rule`;
                try { DiagnosticLog?.record?.('videoHider', message); } catch (e) { void e; }
                DebugManager.log('VideoHider', `Rule filter bailed: ${message}`);
                try {
                    showToast?.(t('videoHiderRuleGuardTpl',
                        'Video Hider filters matched {count} of {total} cards, so they were left visible.')
                        .replace('{count}', String(overreaching.length))
                        .replace('{total}', String(cards.length)), undefined, { tone: 'warning' });
                } catch (e) { void e; }
                return true;
            },
            _processAllVideos() {
                // Clear pending batch to prevent race with MutationObserver
                this._clearBatchBuffer?.();
                this._cancelBudgetedScans();
                this._restoreRemovedVideoNodes();
                this._syncLockupChannelTags();
                this._syncWatchTitleBlur();
                document.querySelectorAll('[data-ytkit-hide-processed]').forEach(el => { delete el.dataset.ytkitHideProcessed; });
                const videos = Array.from(document.querySelectorAll(this._VIDEO_SELECTORS));
                const processOne = !this._isScopeEnabledForPath()
                    ? (el) => {
                        this._applyVideoHiddenState(el, false);
                        this._syncQuickHideButton(el, this._extractVideoId(el));
                    }
                    : (el) => this._processVideoElement(el);
                const handle = runBudgetedElementBatch(videos, processOne, {
                    // i18n-static: internal batch diagnostic label.
                    label: 'video-hider:process-all',
                    chunkSize: 60,
                    budgetMs: 8,
                    warnAfterMs: 16
                });
                this._processAllBudgetHandle = handle;
                Promise.resolve(handle.promise).then((result) => {
                    if (this._processAllBudgetHandle !== handle) return;
                    this._processAllBudgetHandle = null;
                    this._recordScanDiagnostics(result);
                    // The guard runs even on a cancelled scan: under heavy
                    // mutation churn the full scan can be cancelled every time,
                    // which used to starve the invariant completely. A partial
                    // scan has hidden FEWER cards, so the ratio under-triggers
                    // rather than over-triggers.
                    this._enforceRuleHideRatioGuard(videos);
                    if (!result?.cancelled) {
                        this._updatePageActionButtons();
                    }
                });
                return handle;
            },
            // The panel's keyword box re-runs the scan itself. A change made
            // anywhere else (popup, side panel, another tab) arrives through
            // applyExternalSettingsUpdate, which restarts a feature only when
            // its own toggle changes, so the open feed kept its old filters
            // until the next navigation.
            _settingsChangeRefilters(keys) {
                return keys.some((key) => typeof key === 'string' && key !== 'hideVideosFromHome'
                    && (key.startsWith('hideVideos') || REFILTER_SETTING_KEYS.has(key)));
            },
            _onSettingsChanged(detail) {
                if (this._destroyed) return;
                const keys = Array.isArray(detail?.keys) ? detail.keys : [detail?.key];
                if (!this._settingsChangeRefilters(keys)) return;
                this._restoreRemovedVideoNodes();
                this._processAllVideos();
            },
            // For the rows of this feature that only hold a number: a slider
            // moves many times before it settles. The rows can be set while
            // Video Hider is off, and then there is nothing to go over.
            _refilterSoon() {
                clearTimeout(this._refilterTimer);
                this._refilterTimer = setTimeout(() => {
                    if (this._initialized) this._onSettingsChanged({ key: 'hideVideosThreshold' });
                }, 300);
            },
            _attachSettingsListener() {
                // A second init without a destroy must not orphan the first handler.
                this._detachSettingsListener();
                this._settingsHandler = (event) => this._onSettingsChanged(event.detail);
                document.addEventListener('ytkit-settings-changed', this._settingsHandler);
            },
            _detachSettingsListener() {
                if (!this._settingsHandler) return;
                document.removeEventListener('ytkit-settings-changed', this._settingsHandler);
                this._settingsHandler = null;
            },
            _processAllVideosDebounced(delay = 300) {
                // A filter-list fetch started before destroy() still resolves
                // afterwards and lands here; without this the switched-off
                // feature re-hid cards and re-mounted its buttons.
                if (this._destroyed) return;
                if (this._processAllDebounceTimer) clearTimeout(this._processAllDebounceTimer);
                this._processAllDebounceTimer = setTimeout(() => {
                    this._processAllDebounceTimer = null;
                    if (this._destroyed) return;
                    this._processAllVideos();
                }, delay);
            },

            _getVisibleVideos() {
                const videos = [];
                if (!this._isScopeEnabledForPath()) return videos;
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(item => {
                    if (item.classList.contains('ytkit-video-hidden')) return;
                    const videoId = this._extractVideoId(item);
                    if (videoId) videos.push({ id: videoId, element: item });
                });
                return videos;
            },

            _getHiddenVideosOnPage() {
                const hiddenIds = new Set();
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(item => {
                    const videoId = this._extractVideoId(item);
                    if (!videoId || !this._isVideoIdHidden(videoId)) return;
                    hiddenIds.add(videoId);
                });
                this._removedVideoNodes.forEach(record => {
                    if (record?.videoId && this._isVideoIdHidden(record.videoId)) hiddenIds.add(record.videoId);
                });
                return [...hiddenIds];
            },

            _getRestorableVideoIdsOnPage() {
                const restorableIds = new Set(this._getHiddenVideosOnPage());
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(item => {
                    const videoId = this._extractVideoId(item);
                    if (videoId && item.classList.contains('ytkit-video-hidden')) restorableIds.add(videoId);
                });
                this._removedVideoNodes.forEach(record => {
                    if (record?.videoId) restorableIds.add(record.videoId);
                });
                return [...restorableIds];
            },

            _getHiddenVideoElementsOnPage() {
                const hiddenItems = [];
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(item => {
                    const videoId = this._extractVideoId(item);
                    if ((videoId && this._isVideoIdHidden(videoId)) || item.classList.contains('ytkit-video-hidden')) {
                        hiddenItems.push({ id: videoId, element: item });
                    }
                });
                return hiddenItems;
            },

            _updatePageActionButtons() {
                const hiddenCount = this._getRestorableVideoIdsOnPage().length;
                const removableCount = this._getHiddenVideoElementsOnPage().length;
                document.querySelectorAll('.ytkit-hide-all-restore-btn').forEach(btn => {
                    if (!(btn instanceof HTMLButtonElement)) return;
                    btn.disabled = hiddenCount === 0;
                    btn.title = hiddenCount === 0
                        ? t('videoHiderRestorePageNone', 'No hidden videos on this page')
                        : t('videoHiderRestorePageTpl', 'Restore {count} hidden videos on this page')
                            .replace('{count}', String(hiddenCount));
                    btn.setAttribute('aria-label', btn.title);
                });
                document.querySelectorAll('.ytkit-hide-all-remove-btn').forEach(btn => {
                    if (!(btn instanceof HTMLButtonElement)) return;
                    btn.disabled = removableCount === 0;
                    btn.title = removableCount === 0
                        ? t('videoHiderRemovePageNone', 'No hidden videos to remove from this page')
                        : t('videoHiderRemovePageTpl', 'Remove {count} hidden videos from this page')
                            .replace('{count}', String(removableCount));
                    btn.setAttribute('aria-label', btn.title);
                });
            },

            _hideAllVideos() {
                const onSubs = window.location.pathname === '/feed/subscriptions';
                if (onSubs && this._hideAllSweep) return;
                const videos = this._getVisibleVideos();
                // On Subscriptions an empty screen can still have pages on the
                // way (or paused), so the sweep starts anyway.
                if (videos.length === 0 && !onSubs) {
                    showToast(t('videoHiderNoVisibleVideos', 'No visible videos to hide'), '#6b7280');
                    return;
                }
                const { newlyHidden, removedAllowed } = this._hideVideoBatch(videos);
                if (onSubs) {
                    this._startHideAllSweep(videos, newlyHidden, removedAllowed);
                    return;
                }
                this._updatePageActionButtons();
                this._showHideAllResult(videos, newlyHidden, removedAllowed);
            },

            _hideVideoBatch(videos) {
                const hidden = this._getHiddenVideos();
                const known = new Set(hidden);
                let newlyHidden = 0;
                const removedAllowed = videos.length ? this._removeAllowedVideos(videos.map(v => v.id)) : [];
                videos.forEach(v => {
                    if (!known.has(v.id)) { known.add(v.id); hidden.push(v.id); newlyHidden++; }
                    this._applyVideoHiddenState(v.element, true);
                });
                if (hidden.length > IMPORT_LIMITS.hiddenVideos) {
                    this._noteHiddenListFull(hidden.length - IMPORT_LIMITS.hiddenVideos);
                    hidden.splice(0, hidden.length - IMPORT_LIMITS.hiddenVideos);
                }
                if (videos.length) this._setHiddenVideos(hidden);
                return { newlyHidden, removedAllowed };
            },

            _showHideAllResult(videos, newlyHidden, removedAllowed) {
                this._showToast(t('bulkHiddenTpl', 'Hidden {count} videos').replace('{count}', String(newlyHidden)), [
                    { text: t('videoHiderUndoAll', 'Undo All'), onClick: () => this._undoHideAll(videos, removedAllowed) },
                    { text: t('toastActionManage', 'Manage'), onClick: () => this._showManager() }
                ]);
            },

            _startHideAllSweep(videos, newlyHidden, removedAllowed) {
                // Cards on the page now are judged; only cards that arrive
                // later count as a new page. Lockups get re-queued when their
                // channel data lands, and counting those again read as "a page
                // that arrived already hidden" and ended the sweep early.
                const seen = new WeakSet();
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(card => seen.add(card));
                this._hideAllSweep = {
                    videos: [...videos],
                    newlyHidden,
                    removedAllowed: [...removedAllowed],
                    seen,
                    hiddenRun: 0,
                    pages: 0,
                    idleTimer: null
                };
                if (this._subsLoadState.loadingBlocked) this._resumeSubsLoading();
                this._armHideAllSweepIdle();
                this._updatePageActionButtons();
                this._showToast(t('videoHiderHideAllSweepingTpl', 'Hidden {count} videos. Hiding the rest as they load.')
                    .replace('{count}', String(newlyHidden)), [
                    { text: t('toastActionStop', 'Stop'), onClick: () => this._endHideAllSweep('stopped') }
                ]);
            },

            _armHideAllSweepIdle() {
                const sweep = this._hideAllSweep;
                if (!sweep) return;
                if (sweep.idleTimer) clearTimeoutFn(sweep.idleTimer);
                // No page for a while: the feed ran out, or its load trigger
                // isn't on screen. Either way the sweep is done.
                sweep.idleTimer = setTimeoutFn(() => this._endHideAllSweep('idle'), this._HIDE_ALL_SWEEP_IDLE_MS);
            },

            // `arrived` is one mutation batch: { element, hidden } per card.
            _continueHideAllSweep(arrived) {
                const sweep = this._hideAllSweep;
                if (!sweep) return;
                if (window.location.pathname !== '/feed/subscriptions') {
                    this._endHideAllSweep('navigated');
                    return;
                }
                const fresh = arrived.filter(entry => entry.element && !sweep.seen.has(entry.element));
                if (fresh.length === 0) return;
                // While the grid is collapsed YouTube loads pages back to back,
                // faster than batches flush, so one batch can hold the last new
                // page, the earlier clear and more after it. A long run of
                // cards that arrived already hidden marks the earlier clear
                // wherever it falls; the run carries across batches.
                let caughtUp = false;
                fresh.forEach(entry => {
                    sweep.seen.add(entry.element);
                    sweep.hiddenRun = entry.hidden ? sweep.hiddenRun + 1 : 0;
                    if (sweep.hiddenRun >= this._HIDE_ALL_SWEEP_CAUGHT_UP_RUN) caughtUp = true;
                });
                const visible = this._getVisibleVideos();
                const { newlyHidden, removedAllowed } = this._hideVideoBatch(visible);
                sweep.videos.push(...visible);
                sweep.newlyHidden += newlyHidden;
                sweep.removedAllowed.push(...removedAllowed);
                sweep.pages += 1;
                this._subsLoadState.totalVideosLoaded += fresh.length;
                this._subsLoadState.totalVideosHidden += fresh.length;
                this._updatePageActionButtons();
                // Everything already loaded is hidden either way, so cards
                // past the earlier clear don't sit visible under an empty feed.
                if (caughtUp) {
                    this._endHideAllSweep('caught-up');
                    return;
                }
                if (sweep.pages >= this._HIDE_ALL_SWEEP_MAX_PAGES) {
                    this._endHideAllSweep('limit');
                    return;
                }
                this._armHideAllSweepIdle();
            },

            _endHideAllSweep(reason) {
                const sweep = this._hideAllSweep;
                if (!sweep) return;
                this._hideAllSweep = null;
                if (sweep.idleTimer) clearTimeoutFn(sweep.idleTimer);
                if (reason === 'navigated' || reason === 'teardown') return;
                // Everything loaded is hidden now, so YouTube would keep
                // fetching pages into an empty feed. Resume is on the banner.
                if ((reason === 'caught-up' || reason === 'limit')
                    && window.location.pathname === '/feed/subscriptions') {
                    this._blockSubsLoading();
                }
                this._updatePageActionButtons();
                if (sweep.videos.length === 0) {
                    showToast(t('videoHiderNoVisibleVideos', 'No visible videos to hide'), '#6b7280');
                    return;
                }
                this._showHideAllResult(sweep.videos, sweep.newlyHidden, sweep.removedAllowed);
            },

            _undoHideAll(videos, removedAllowed = []) {
                const hidden = this._getHiddenVideos();
                const removeSet = new Set(videos.map(v => v.id));
                this._restoreRemovedVideoNodes(removeSet);
                videos.forEach(v => v.element.classList.remove('ytkit-video-hidden'));
                this._setHiddenVideos(hidden.filter(id => !removeSet.has(id)));
                if (removedAllowed.length > 0) this._addAllowedVideos(removedAllowed, { force: true });
                // The restored cards fill the feed again, so a pause the sweep
                // set has nothing left to protect.
                if (this._subsLoadState.loadingBlocked) this._removeLoadBlocker();
                this._updatePageActionButtons();
                showToast(t('videoHiderRestoredAllVideos', 'Restored all videos'), '#22c55e');
            },

            _restoreHiddenVideosOnPage() {
                const hiddenIds = this._getRestorableVideoIdsOnPage();
                if (hiddenIds.length === 0) {
                    showToast(t('videoHiderRestorePageNone', 'No hidden videos on this page'), '#6b7280');
                    this._updatePageActionButtons();
                    return;
                }
                const hiddenSet = new Set(hiddenIds);
                const previousHidden = this._getHiddenVideos();
                const allowedAdded = this._addAllowedVideos(hiddenIds);
                const remaining = previousHidden.filter(id => !hiddenSet.has(id));
                this._setHiddenVideos(remaining);
                this._restoreRemovedVideoNodes(hiddenSet);
                document.querySelectorAll(this._VIDEO_SELECTORS).forEach(item => {
                    const videoId = this._extractVideoId(item);
                    if (videoId && hiddenSet.has(videoId)) item.classList.remove('ytkit-video-hidden');
                });
                this._processAllVideos();
                this._updatePageActionButtons();
                showToast(t('videoHiderRestoreHiddenVideosTpl', 'Restored {count} hidden videos')
                    .replace('{count}', String(hiddenIds.length)), '#22c55e', {
                    duration: 5,
                    action: {
                        text: t('toastActionUndo', 'Undo'),
                        onClick: () => {
                            const restored = this._getHiddenVideos();
                            const merged = [...new Set([...restored, ...hiddenIds])];
                            this._setHiddenVideos(merged);
                            this._removeAllowedVideos(allowedAdded);
                            this._processAllVideos();
                            this._updatePageActionButtons();
                        }
                    }
                });
            },

            _removeHiddenVideosOnPage() {
                const hiddenItems = this._getHiddenVideoElementsOnPage();
                if (hiddenItems.length === 0) {
                    showToast(t('videoHiderRemovePageNone', 'No hidden videos to remove from this page'), '#6b7280');
                    this._updatePageActionButtons();
                    return;
                }
                const ids = hiddenItems.map(item => item.id).filter(Boolean);
                hiddenItems.forEach(item => this._removeVideoElement(item.element));
                this._updatePageActionButtons();
                this._showToast(t('videoHiderRemovedPageTpl', 'Removed {count} hidden videos from this page')
                    .replace('{count}', String(hiddenItems.length)), [
                    {
                        text: t('toastActionUndo', 'Undo'),
                        onClick: () => {
                            this._restoreRemovedVideoNodes(new Set(ids));
                            this._updatePageActionButtons();
                        }
                    }
                ]);
            },

            _createHideAllButtonElement(className) {
                const ns = 'http://www.w3.org/2000/svg';
                const createSvgElement = (tag, attrs) => {
                    const el = document.createElementNS(ns, tag);
                    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
                    return el;
                };
                const group = document.createElement('div');
                group.className = `${className} ytkit-hide-all-group`;
                group.setAttribute('role', 'group');
                group.setAttribute('aria-label', t('videoHiderQuickActionsAria', 'Video Hider quick actions'));

                const restoreBtn = document.createElement('button');
                restoreBtn.type = 'button';
                restoreBtn.className = 'ytkit-watch-action-btn ytkit-hide-all-restore-btn';
                restoreBtn.title = t('videoHiderRestorePageTitle', 'Restore hidden videos on this page');
                restoreBtn.setAttribute('aria-label', restoreBtn.title);
                const restoreSvg = createSvgElement('svg', { viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
                restoreSvg.appendChild(createSvgElement('path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z' }));
                restoreSvg.appendChild(createSvgElement('circle', { cx: '12', cy: '12', r: '3' }));
                const restoreIconWrap = document.createElement('span');
                restoreIconWrap.className = 'ytkit-watch-action-btn__icon';
                restoreIconWrap.appendChild(restoreSvg);
                restoreBtn.appendChild(restoreIconWrap);
                restoreBtn.addEventListener('click', () => this._restoreHiddenVideosOnPage());

                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'ytkit-watch-action-btn ytkit-hide-all-remove-btn';
                removeBtn.title = t('videoHiderRemovePage', 'Remove Hidden Videos On This Page');
                removeBtn.setAttribute('aria-label', removeBtn.title);
                const removeSvg = createSvgElement('svg', { viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
                removeSvg.appendChild(createSvgElement('path', { d: 'M3 6h18' }));
                removeSvg.appendChild(createSvgElement('path', { d: 'M8 6V4h8v2' }));
                removeSvg.appendChild(createSvgElement('path', { d: 'M19 6l-1 14H6L5 6' }));
                removeSvg.appendChild(createSvgElement('path', { d: 'M10 11v5' }));
                removeSvg.appendChild(createSvgElement('path', { d: 'M14 11v5' }));
                const removeIconWrap = document.createElement('span');
                removeIconWrap.className = 'ytkit-watch-action-btn__icon';
                removeIconWrap.appendChild(removeSvg);
                removeBtn.appendChild(removeIconWrap);
                removeBtn.addEventListener('click', () => this._removeHiddenVideosOnPage());

                const hideAllBtn = document.createElement('button');
                hideAllBtn.type = 'button';
                hideAllBtn.className = 'ytkit-watch-action-btn ytkit-hide-all-btn';
                hideAllBtn.title = t('hideAllButtonTitle', 'Hide all visible videos on this page');
                const svg = createSvgElement('svg', { viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
                svg.appendChild(createSvgElement('path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24' }));
                svg.appendChild(createSvgElement('line', { x1: '1', y1: '1', x2: '23', y2: '23' }));
                const iconWrap = document.createElement('span');
                iconWrap.className = 'ytkit-watch-action-btn__icon';
                iconWrap.appendChild(svg);
                hideAllBtn.appendChild(iconWrap);
                const text = document.createElement('span');
                text.className = 'ytkit-watch-action-btn__label';
                text.textContent = t('hideAllButtonLabel', 'Hide All');
                hideAllBtn.appendChild(text);
                hideAllBtn.addEventListener('click', () => this._hideAllVideos());
                group.appendChild(restoreBtn);
                group.appendChild(removeBtn);
                group.appendChild(hideAllBtn);
                this._updatePageActionButtons();
                return group;
            },

            _createSubsHideAllButton() {
                if (document.querySelector('.ytkit-subs-hide-all-btn')) return;
                if (window.location.pathname !== '/feed/subscriptions') return;
                if (!this._isScopeEnabledForPath('/feed/subscriptions')) return;
                const headerButtons = document.querySelector('#masthead #end #buttons');
                if (!headerButtons) return;
                const hideAllBtn = this._createHideAllButtonElement('ytkit-subs-hide-all-btn');
                headerButtons.appendChild(hideAllBtn);
                this._updatePageActionButtons();
            },

            _removeSubsHideAllButton() {
                document.querySelector('.ytkit-subs-hide-all-btn')?.remove();
            },

            _createHomeHideAllButton() {
                if (document.querySelector('.ytkit-home-hide-all-btn')) return;
                if (window.location.pathname !== '/') return;
                if (!this._isScopeEnabledForPath('/')) return;
                const headerButtons = document.querySelector('#masthead #end #buttons');
                if (!headerButtons) return;
                const hideAllBtn = this._createHideAllButtonElement('ytkit-home-hide-all-btn');
                headerButtons.appendChild(hideAllBtn);
                this._updatePageActionButtons();
            },

            _removeHomeHideAllButton() {
                document.querySelector('.ytkit-home-hide-all-btn')?.remove();
            },

            _syncMastheadPageActions() {
                const path = window.location.pathname;
                if (path === '/feed/subscriptions' && this._isScopeEnabledForPath('/feed/subscriptions')) {
                    this._createSubsHideAllButton();
                } else {
                    this._removeSubsHideAllButton();
                }
                if (path === '/' && this._isScopeEnabledForPath('/')) {
                    this._createHomeHideAllButton();
                } else {
                    this._removeHomeHideAllButton();
                }
            },

            _mutationTouchesMastheadControls(mutations) {
                const selector = '#masthead #end #buttons';
                const touches = node => node?.nodeType === 1 && Boolean(
                    node.matches?.(selector)
                    || node.closest?.(selector)
                    || node.querySelector?.(selector)
                );
                return Array.from(mutations || []).some(mutation =>
                    touches(mutation.target)
                    || Array.from(mutation.addedNodes || []).some(touches)
                    || Array.from(mutation.removedNodes || []).some(touches)
                );
            },

            init() {
                this._destroyed = false;
                this._initializeFilterListSubscription();
                this._installAiLabelCapture();
                const css = `
                    /* Both overlay controls sit on the INLINE-END corner and
                       stay visible. That corner is also where YouTube mounts
                       its own hover overlay (Watch Later / Add to queue), so
                       the two stack while the cursor is on the card; the
                       Hide Queue On Thumbnails setting clears YouTube's pair
                       for anyone who wants the corner to itself. Idle is
                       neutral so a feed of thumbnails doesn't read as a wall of
                       red dots — the destructive tint arrives on hover/focus,
                       when the click is actually imminent. */
                    .ytkit-video-hide-btn {
                        position: absolute !important;
                        top: 8px !important;
                        inset-inline-end: 8px !important;
                        width: 28px;
                        height: 28px;
                        background: rgba(8, 11, 16, 0.86) !important;
                        border: 1px solid rgba(255, 255, 255, 0.28) !important;
                        border-radius: 50%;
                        cursor: pointer;
                        display: flex !important;
                        align-items: center;
                        justify-content: center;
                        z-index: ${Z.HIDE_BTN} !important;
                        opacity: 1 !important;
                        visibility: visible !important;
                        pointer-events: auto !important;
                        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45) !important;
                        /* Enumerate specific properties instead of \`all\` so we
                           don't accidentally animate layout-affecting props on
                           YouTube's thumbnail cards (which trigger reflow
                           during rapid scroll). */
                        transition:
                            opacity 180ms var(--ytkit-ease-out),
                            background-color 180ms var(--ytkit-ease-out),
                            border-color 180ms var(--ytkit-ease-out),
                            transform 180ms var(--ytkit-ease-out);
                        padding: 0;
                        color: #fff;
                        backdrop-filter: none;
                    }
                    .ytkit-video-hide-btn:hover,
                    .ytkit-video-hide-btn:focus-visible {
                        background: rgba(220, 38, 38, 0.96) !important;
                        border-color: rgba(255, 255, 255, 0.5) !important;
                        transform: scale(1.08);
                    }
                    .ytkit-video-hide-btn:focus-visible {
                        outline: none;
                        box-shadow: var(--ytkit-focus-ring);
                    }
                    .ytkit-video-hide-btn svg { width: 14px; height: 14px; fill: #fff !important; pointer-events: none; }
                    .ytkit-video-mark-watched-btn {
                        position: absolute;
                        top: 8px;
                        inset-inline-end: 42px;
                        width: 28px;
                        height: 28px;
                        background: rgba(8, 11, 16, 0.86);
                        border: 1px solid rgba(255, 255, 255, 0.28);
                        border-radius: 50%;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: ${Z.HIDE_BTN};
                        opacity: 1;
                        transition: opacity 180ms var(--ytkit-ease-out), background-color 180ms var(--ytkit-ease-out), border-color 180ms var(--ytkit-ease-out), transform 180ms var(--ytkit-ease-out);
                        padding: 0;
                        color: #fff;
                        backdrop-filter: none;
                    }
                    .ytkit-video-mark-watched-btn:hover,
                    .ytkit-video-mark-watched-btn:focus-visible { background: rgba(8, 145, 178, 0.96); border-color: rgba(255, 255, 255, 0.4); transform: scale(1.08); }
                    .ytkit-video-mark-watched-btn:focus-visible { outline: none; box-shadow: var(--ytkit-focus-ring); }
                    .ytkit-video-mark-watched-btn svg { width: 14px; height: 14px; fill: #fff; pointer-events: none; }
                    /* Stand-ins for the two overlay buttons on a lockup card,
                       whose thumbnail link YouTube hides from screen readers
                       and the Tab key. Visually hidden; the overlay button a
                       focused stand-in speaks for shows the focus ring. */
                    .ytkit-video-card-actions {
                        position: absolute !important;
                        width: 1px !important;
                        height: 1px !important;
                        margin: -1px !important;
                        padding: 0 !important;
                        border: 0 !important;
                        overflow: hidden !important;
                        clip-path: inset(50%) !important;
                        white-space: nowrap !important;
                    }
                    a:has(~ .ytkit-video-card-actions [data-action="hide"]:focus-visible) .ytkit-video-hide-btn,
                    a:has(~ .ytkit-video-card-actions [data-action="mark-watched"]:focus-visible) .ytkit-video-mark-watched-btn {
                        outline: none;
                        box-shadow: var(--ytkit-focus-ring) !important;
                        transform: scale(1.08);
                    }
                    a:has(~ .ytkit-video-card-actions [data-action="hide"]:focus-visible) .ytkit-video-hide-btn { background: rgba(220, 38, 38, 0.96) !important; border-color: rgba(255, 255, 255, 0.5) !important; }
                    a:has(~ .ytkit-video-card-actions [data-action="mark-watched"]:focus-visible) .ytkit-video-mark-watched-btn { background: rgba(8, 145, 178, 0.96); border-color: rgba(255, 255, 255, 0.4); }
                    .ytkit-video-marked-watched { opacity: 0.48 !important; filter: saturate(0.72); }
                    .ytkit-video-hidden { display: none !important; }
                    .ytkit-spoiler-blur:not(:hover):not(:focus-within) :is(
                        ytd-thumbnail, yt-thumbnail-view-model, #thumbnail, .ytThumbnailViewModelHost,
                        .yt-lockup-view-model__content-image, .ytLockupViewModelContentImage,
                        ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2
                    ) img { filter: blur(12px) !important; }
                    .ytkit-spoiler-blur:not(:hover):not(:focus-within) :is(
                        #video-title, .title, .ytLockupMetadataViewModelTitle,
                        .yt-lockup-metadata-view-model__title, .shortsLockupViewModelHostMetadataTitle
                    ),
                    h1.ytkit-spoiler-blur:not(:hover):not(:focus-within) { filter: blur(6px) !important; }
                    html[data-ytkit-subs-paused] ytd-continuation-item-renderer { display: none !important; }
                    .ytkit-video-hidden-placeholder {
                        box-sizing: border-box;
                        display: flex !important;
                        align-items: center;
                        min-height: 44px;
                        margin: 4px 0;
                        padding: 10px 12px;
                        border: 1px solid var(--ytkit-card-border, rgba(255, 255, 255, 0.12));
                        border-radius: 8px;
                        color: var(--ytkit-card-text, #aeb6c3);
                        background: var(--ytkit-card-bg, rgba(255, 255, 255, 0.04));
                        font: 500 12px/1.4 system-ui, sans-serif;
                    }
                    /* In a grid the note takes the slot of the card it stands for. */
                    ytd-rich-item-renderer + .ytkit-video-hidden-placeholder {
                        align-self: flex-start;
                        width: calc(100% / var(--ytd-rich-grid-items-per-row) - var(--ytd-rich-grid-item-margin) - 0.01px);
                        margin: 0 calc(var(--ytd-rich-grid-item-margin) / 2) var(--ytd-rich-grid-row-margin);
                    }
                    html:not([dark]) .ytkit-video-hidden-placeholder {
                        color: var(--ytkit-card-text, #5f6875);
                        border-color: var(--ytkit-card-border, rgba(15, 23, 42, 0.12));
                        background: var(--ytkit-card-bg, rgba(15, 23, 42, 0.04));
                    }
                    .ytkit-blocked-watch-overlay {
                        position: fixed;
                        inset: 0;
                        z-index: ${Z.BANNER};
                        display: grid;
                        place-items: center;
                        width: auto;
                        height: auto;
                        max-width: none;
                        max-height: none;
                        margin: 0;
                        padding: 24px;
                        border: 0;
                        background: rgba(4, 7, 12, 0.82);
                    }
                    .ytkit-blocked-watch-overlay::backdrop {
                        background: transparent;
                    }
                    .ytkit-blocked-watch-dialog {
                        width: min(520px, 100%);
                        box-sizing: border-box;
                        padding: 28px;
                        border: 1px solid var(--ytkit-overlay-border, rgba(255, 255, 255, 0.2));
                        border-radius: 12px;
                        color: var(--ytkit-overlay-text, #e8ecf4);
                        background: var(--ytkit-overlay-bg, #171b23);
                        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
                    }
                    .ytkit-blocked-watch-eyebrow {
                        display: block;
                        margin-bottom: 8px;
                        color: var(--ytkit-danger, #ff6b6b);
                        font: 700 12px/1.3 system-ui, sans-serif;
                        letter-spacing: 0.08em;
                        text-transform: uppercase;
                    }
                    .ytkit-blocked-watch-dialog h2 {
                        margin: 0;
                        font: 700 24px/1.25 system-ui, sans-serif;
                    }
                    .ytkit-blocked-watch-dialog > p {
                        margin: 12px 0 0;
                        color: var(--ytkit-overlay-text-secondary, #a0acbf);
                        font: 400 15px/1.55 system-ui, sans-serif;
                    }
                    .ytkit-blocked-watch-channel {
                        overflow-wrap: anywhere;
                        color: var(--ytkit-overlay-text, #e8ecf4) !important;
                        font-weight: 650 !important;
                    }
                    .ytkit-blocked-watch-actions {
                        display: flex;
                        flex-wrap: wrap;
                        justify-content: flex-end;
                        gap: 10px;
                        margin-top: 24px;
                    }
                    .ytkit-blocked-watch-action {
                        min-width: 96px;
                        min-height: 44px;
                        padding: 10px 16px;
                        border: 1px solid var(--ytkit-overlay-border, rgba(255, 255, 255, 0.2));
                        border-radius: 10px;
                        color: var(--ytkit-overlay-text, #e8ecf4);
                        background: var(--ytkit-overlay-raised, #242a35);
                        font: 650 14px/1.2 system-ui, sans-serif;
                        cursor: pointer;
                    }
                    /* rgba white rather than #303746 so one hover token works
                       over both overlay grounds. Over --ytkit-overlay-raised
                       that composites to about #3a3f49, marginally lighter
                       than the literal it replaces. */
                    .ytkit-blocked-watch-action:hover { background: var(--ytkit-overlay-hover, rgba(255, 255, 255, 0.1)); }
                    .ytkit-blocked-watch-action:focus-visible { outline: none; box-shadow: var(--ytkit-focus-ring, 0 0 0 2px rgba(8,11,16,0.98), 0 0 0 4px rgba(255,107,74,0.55)); }
                    .ytkit-blocked-watch-action--allow-once {
                        border-color: transparent;
                        color: var(--ytkit-accent-contrast, #14181f);
                        background: var(--ytkit-accent, #a78bfa);
                    }
                    /* --ytkit-accent-light, not --ytkit-accent-hover: the light
                       variant is re-derived from the accent by every colour
                       theme, so the button and its hover stay a matched pair.
                       --ytkit-accent-hover was a fixed amber, which would have
                       left an amber hover on a purple button the moment the
                       palette started reaching this surface. */
                    .ytkit-blocked-watch-action--allow-once:hover { background: var(--ytkit-accent-light, #c4b5fd); }
                    .ytkit-blocked-watch-action:disabled { cursor: wait; opacity: 0.65; }
                    @media (max-width: 520px) {
                        .ytkit-blocked-watch-overlay { padding: 16px; }
                        .ytkit-blocked-watch-dialog { padding: 22px; }
                        .ytkit-blocked-watch-actions { display: grid; }
                    }
                    @media (forced-colors: active) {
                        .ytkit-blocked-watch-dialog,
                        .ytkit-blocked-watch-action { border: 2px solid CanvasText; }
                    }
                    @media (prefers-reduced-motion: reduce) {
                        .ytkit-blocked-watch-overlay,
                        .ytkit-blocked-watch-dialog { animation: none !important; transition: none !important; }
                    }
                `;
                this._styleElement = injectStyle(css, this.id, true);
                this._evaluateDirectWatchBlock();
                this._processAllVideos();

                let batchBuffer = [];
                let batchTimeout = null;
                // Each feed page arrives with a fresh continuation spinner,
                // which makes it the page count for the load guard.
                let pagesSinceBatch = 0;
                // A batch closes once the feed is quiet for 300 ms, or after a
                // second open. A fully hidden feed fetches page after page and
                // is never quiet, so without the cap the guard and the sweep
                // only saw it once it ran out (measured live: 22 pages).
                let batchOpenedAt = 0;
                const BATCH_MAX_WAIT_MS = 1000;
                this._clearBatchBuffer = () => {
                    batchBuffer = [];
                    pagesSinceBatch = 0;
                    batchOpenedAt = 0;
                    if (batchTimeout) { clearTimeout(batchTimeout); batchTimeout = null; }
                };

                const processBatch = () => {
                    batchTimeout = null;
                    batchOpenedAt = 0;
                    const pages = pagesSinceBatch;
                    pagesSinceBatch = 0;
                    if (this._hideAllSweep) {
                        // The sweep decides when loading stops while it runs.
                        const arrived = batchBuffer;
                        batchBuffer = [];
                        this._continueHideAllSweep(arrived);
                    } else if (batchBuffer.length > 0 && !this._subsLoadState.loadingBlocked) {
                        this._trackSubsLoadBatch(batchBuffer, pages);
                        batchBuffer = [];
                    }
                    this._updatePageActionButtons();
                };

                // Accumulate mutation-discovered cards between batch runs so
                // cancelling a prior batch for a new mutation flush does not
                // drop unprocessed items.
                let pendingMutationCards = [];
                // Queued cards that are new to the page and not judged yet.
                // Only these are load statistics; a reused slot being judged
                // again was counted when it first arrived.
                const arrivedCards = new WeakSet();
                const scheduleMutationBatch = () => {
                    if (!pendingMutationCards.length) return;
                    // Dedupe: a card that matches the selector AND sits inside
                    // another added node is pushed twice by the observer,
                    // double-counting in the subs-load statistics.
                    const cards = [...new Set(pendingMutationCards)];
                    pendingMutationCards = [];
                    const handle = runBudgetedElementBatch(cards, (el) => {
                        const entry = this._judgeMutationCard(el, arrivedCards);
                        // processBatch only drains the buffer while subs
                        // auto-loading is UNBLOCKED, but the push site was
                        // unguarded — so a blocked feed accumulated DOM
                        // references without bound until Resume or a
                        // navigation. The statistics these feed are only
                        // meaningful while loading is running anyway.
                        if (entry && !this._subsLoadState.loadingBlocked) {
                            batchBuffer.push(entry);
                        }
                    }, {
                        // i18n-static: internal batch diagnostic label.
                        label: 'video-hider:mutation-batch',
                        chunkSize: 80,
                        budgetMs: 8,
                        warnAfterMs: 16
                    });
                    this._mutationBudgetHandle = handle;
                    Promise.resolve(handle.promise).then((result) => {
                        if (result?.cancelled && result.processed < cards.length) {
                            // Requeue the cancelled tail ahead of newly
                            // discovered cards — cancelling at index N used to
                            // silently drop every card past N, leaving
                            // hidden/blocked videos visible until the next
                            // full navigation rescan.
                            pendingMutationCards = cards.slice(result.processed).concat(pendingMutationCards);
                        }
                        if (this._mutationBudgetHandle !== handle) return;
                        this._mutationBudgetHandle = null;
                        this._recordScanDiagnostics(result);
                        // Continuation batches hide cards too. Without this the
                        // >25% fail-open invariant only ever covered the
                        // navigation scan, so an over-matching rule emptied
                        // every batch loaded by scrolling — silently, until the
                        // next navigation. The guard is page-wide and
                        // idempotent, so running it per batch is safe.
                        this._enforceRuleHideRatioGuard(this._guardCardSet());
                        if (pendingMutationCards.length) scheduleMutationBatch();
                        if (batchTimeout) clearTimeout(batchTimeout);
                        if (!batchOpenedAt) batchOpenedAt = Date.now();
                        const openFor = Date.now() - batchOpenedAt;
                        batchTimeout = setTimeout(processBatch, Math.max(0, Math.min(300, BATCH_MAX_WAIT_MS - openFor)));
                    });
                };
                this._observer = new MutationObserver(mutations => {
                    // Watch metadata can arrive after the navigation scan.
                    if (appState.settings.hideVideosBlurKeywords && isWatchPagePath(getCurrentPath())
                        && (!this._watchTitle?.isConnected || mutations.some(m => this._watchTitle.contains(m.target)))) {
                        this._syncWatchTitleBlur();
                    }
                    if (window.location.pathname === '/feed/subscriptions') {
                        for (const m of mutations) {
                            for (const node of m.addedNodes || []) {
                                if (node.nodeType === 1
                                    && (node.matches?.('ytd-continuation-item-renderer')
                                        || node.querySelector?.('ytd-continuation-item-renderer'))) {
                                    pagesSinceBatch += 1;
                                }
                            }
                        }
                    }
                    this._collectMutationCards(mutations, pendingMutationCards, arrivedCards);
                    // Insert the Astra group in the same mutation turn that
                    // creates/replaces YouTube's masthead controls. Waiting a
                    // second painted the native buttons first, then shifted
                    // them when the group arrived.
                    if (this._mutationTouchesMastheadControls(mutations)) {
                        this._syncMastheadPageActions();
                    }
                    if (!pendingMutationCards.length) return;
                    // Cancel the in-flight batch and re-schedule with ALL
                    // pending cards (the accumulated ones plus the new ones).
                    this._mutationBudgetHandle?.cancel?.();
                    scheduleMutationBatch();
                });
                const observeTarget = document.querySelector('ytd-app') || document.body;
                this._observer.observe(observeTarget, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['data-ytkit-lockup-channels']
                });

                let wasOnSubsPage = window.location.pathname === '/feed/subscriptions';
                const checkPages = () => {
                    const path = window.location.pathname;
                    const isOnSubsPage = path === '/feed/subscriptions';
                    if (isOnSubsPage && this._isScopeEnabledForPath('/feed/subscriptions')) {
                        if (!wasOnSubsPage) {
                            this._resetSubsLoadState();
                            pagesSinceBatch = 0;
                        }
                    } else {
                        this._removeLoadBlocker();
                    }
                    if (!isOnSubsPage) this._endHideAllSweep('navigated');
                    this._syncMastheadPageActions();
                    wasOnSubsPage = isOnSubsPage;
                    this._updatePageActionButtons();
                };

                addNavigateRule('hideVideosFromHomeNav', () => {
                    // Audit pass: reset the predicate-sandbox circuit at every
                    // SPA route boundary so a transient eval failure on one
                    // page doesn't permanently disable filters across the
                    // session (the design doc promises route-level recovery,
                    // not session-wide auto-disable).
                    try { this._predicateCache?.evaluator?.reset?.(); } catch (_) { /* reason: route-level predicate reset is best-effort */ }
                    // A new search keeps the /results path but is a new page of cards.
                    this._inputReadability = null;
                    this._syncWatchTitleBlur();
                    this._processAllVideosDebounced(500);
                    checkPages();
                    this._evaluateDirectWatchBlock();
                });
                checkPages();

                // Filter chip clicks (e.g. "Recently uploaded") replace grid content
                // without firing yt-navigate-finish. Detect and reprocess after DOM settles.
                this._chipClickHandler = (e) => {
                    // chip-shape is the 2026 chip (channel Latest/Popular,
                    // feed topic chips); the older renderers stay for
                    // layouts that still ship them.
                    const chip = e.target.closest?.('chip-shape, yt-chip-cloud-chip-renderer, ytd-feed-filter-chip-bar-renderer yt-formatted-string');
                    if (chip) {
                        this._processAllVideosDebounced(800);
                        // Second pass for late-rendering thumbnails
                        if (this._chipSecondPassTimer) clearTimeout(this._chipSecondPassTimer);
                        this._chipSecondPassTimer = setTimeout(() => {
                            this._chipSecondPassTimer = null;
                            this._processAllVideosDebounced(300);
                        }, 1500);
                    }
                };
                document.addEventListener('click', this._chipClickHandler, true);
                this._attachSettingsListener();

                DebugManager.log('VideoHider', 'Initialized:', this._getHiddenVideos().length, 'videos,', this._getBlockedChannels().length, 'channels');
            },

            destroy() {
                this._destroyed = true;
                if (this._lockupTagState === 'on') {
                    this._lockupTagState = 'off';
                    publishBridgeAttribute('data-ytkit-lockup-channels-on', 'off');
                }
                if (this._filterListRefreshTimer) {
                    clearTimeoutFn(this._filterListRefreshTimer);
                    this._filterListRefreshTimer = null;
                }
                this._styleElement?.remove();
                this._observer?.disconnect();
                this._syncWatchTitleBlur();
                this._clearBatchBuffer?.();
                this._endHideAllSweep('teardown');
                this._cancelBudgetedScans();
                this._clearDirectWatchEvaluation();
                this._closeDirectWatchInterstitial({ restoreFocus: false });
                clearBridgeAttribute(WATCH_CHANNEL_REQUEST_ATTR);
                documentRef?.documentElement?.removeAttribute?.(WATCH_CHANNEL_REPLY_ATTR);
                this._directWatchRouteKey = null;
                this._directWatchAllowedRouteKey = null;
                this._directWatchResumeAfterDecision = false;
                this._inputReadability = null;
                this._inputHealthDegraded = false;
                this._resetAiLabelState();
                this._restoreRemovedVideoNodes();
                documentRef?.querySelectorAll?.('.ytkit-video-hidden-placeholder')
                    ?.forEach?.((placeholder) => placeholder.remove());
                this._hiddenReasonPlaceholders = new WeakMap();
                if (this._chipClickHandler) { document.removeEventListener('click', this._chipClickHandler, true); this._chipClickHandler = null; }
                this._detachSettingsListener();
                if (this._chipSecondPassTimer) { clearTimeout(this._chipSecondPassTimer); this._chipSecondPassTimer = null; }
                if (this._processAllDebounceTimer) { clearTimeout(this._processAllDebounceTimer); this._processAllDebounceTimer = null; }
                removeNavigateRule('hideVideosFromHomeNav');
                document.querySelectorAll('.ytkit-video-hide-btn').forEach(b => b.remove());
                document.querySelectorAll('.ytkit-video-mark-watched-btn').forEach(b => b.remove());
                document.querySelectorAll('.ytkit-video-card-actions').forEach(group => group.remove());
                document.querySelectorAll('.ytkit-video-hidden').forEach(e => e.classList.remove('ytkit-video-hidden'));
                document.querySelectorAll('.ytkit-spoiler-blur').forEach(e => e.classList.remove('ytkit-spoiler-blur'));
                document.querySelectorAll('.ytkit-video-marked-watched').forEach(e => e.classList.remove('ytkit-video-marked-watched'));
                document.querySelectorAll('[data-ytkit-hide-processed]').forEach(e => delete e.dataset.ytkitHideProcessed);
                this._removeSubsHideAllButton();
                this._removeHomeHideAllButton();
                this._removeLoadBlocker();
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.hideVideosFromHome = Object.freeze({
        createHideVideosFromHomeFeature
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            createHideVideosFromHomeFeature,
            readMadeWithAiLabel
        };
    }
})();
