(() => {
    'use strict';

    // TranscriptService moved out of the
    // 44k-line ytkit.js monolith into a focused core module.
    //
    // Owns YouTube transcript retrieval via 5-method failover:
    //   1) ytInitialPlayerResponse window-variable read
    //   2) Innertube API POST
    //   3) HTML page fetch + regex extract
    //   4) captionTracks direct regex
    //   5) DOM transcript-renderer scrape
    //
    // The service couples to a handful of ytkit.js externals — getVideoId(),
    // showToast(), the MAIN-world _rw.ytInitialPlayerResponse bridge, and
    // the extensionFetchJson/extensionFetchText proxy helpers. We pass them
    // through as accessor callbacks at instantiation time so the module
    // itself stays free of feature-monolith coupling and works in unit tests
    // with plain object mocks.

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.createTranscriptService) return;

    const DEFAULT_CONFIG = {
        preferredLanguages: ['en', 'en-US', 'en-GB'],
        preferManualCaptions: true,
        includeTimestamps: true,
        debug: false
    };

    const INNERTUBE_CLIENT_VERSION_FALLBACK = '2.20260708.00.00';
    const CAPTION_TRACK_EXPIRY_SKEW_MS = 30 * 1000;
    const MOBILE_BLOCK_FAILURE_THRESHOLD = 2;
    const MOBILE_BLOCK_COOLDOWN_MS = 5 * 60 * 1000;
    const CAPTION_BLOCKED_CODES = Object.freeze(new Set([
        'po-token-blocked',
        'caption-blocked',
        'mobile-po-token-blocked'
    ]));
    // The web player's caption URLs carry exp=xpe and answer 200 with an empty
    // body unless they also hold a token only YouTube's own player can make.
    // These clients get URLs that still return words. TVHTML5, MWEB and
    // WEB_EMBEDDED_PLAYER returned no tracks at all when this was measured.
    const MOBILE_CAPTION_CLIENTS = Object.freeze([
        Object.freeze({
            clientName: 'ANDROID',
            clientVersion: '21.26.364',
            androidSdkVersion: 30,
            osName: 'Android',
            osVersion: '11'
        }),
        Object.freeze({
            clientName: 'IOS',
            clientVersion: '21.26.4',
            deviceMake: 'Apple',
            deviceModel: 'iPhone16,2',
            osName: 'iPhone',
            osVersion: '18.3.2.22D82'
        }),
        Object.freeze({
            clientName: 'ANDROID_VR',
            clientVersion: '1.65.10',
            deviceMake: 'Oculus',
            deviceModel: 'Quest 3',
            androidSdkVersion: 32,
            osName: 'Android',
            osVersion: '12L'
        })
    ]);
    const MOBILE_CAPTION_SOURCE = 'innertube-mobile';
    const TRANSCRIPT_SOURCES = new Set([
        'none', 'player-global', 'innertube-player', MOBILE_CAPTION_SOURCE, 'watch-page-player',
        'watch-page-regex', 'dom-panel-track', 'dom-panel'
    ]);
    const TRANSCRIPT_PANEL_SELECTORS = Object.freeze([
        'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]',
        'ytd-engagement-panel-section-list-renderer[target-id="PAmodern_transcript_view"]',
        // Once open, the list inside the newer panel carries this attribute. The
        // outer panel comes first since it's the one holding the Close button.
        '[data-target-id="PAmodern_transcript_view"]',
        'ytd-transcript-renderer'
    ]);
    const TRANSCRIPT_OPEN_BUTTON = 'ytd-video-description-transcript-section-renderer button';
    const TRANSCRIPT_CLOSE_BUTTON = '#visibility-button button';
    // Rows arrive within about 250 ms on a good connection.
    const RENDERED_PANEL_POLL_MS = 250;
    const RENDERED_PANEL_POLLS = 32;

    function formatTranscriptSeconds(seconds) {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const secs = total % 60;
        return hours > 0
            ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
            : `${minutes}:${String(secs).padStart(2, '0')}`;
    }

    // Consumers that combine transcripts with bookmarks or citations need a
    // bounded, deterministic shape rather than provider-specific raw
    // segments. Keep this helper side-effect free so exports and tests can
    // use it without opening YouTube's transcript panel.
    function normalizeTranscriptSegments(segments, options = {}) {
        const maxSegments = Math.max(1, Math.min(5000, Math.floor(Number(options.maxSegments) || 2500)));
        const maxTextChars = Math.max(100, Math.min(5000, Math.floor(Number(options.maxTextChars) || 1600)));
        const maxChars = Math.max(1000, Math.min(500000, Math.floor(Number(options.maxChars) || 220000)));
        const cues = [];
        let totalChars = 0;
        let truncated = false;
        for (const segment of Array.isArray(segments) ? segments : []) {
            if (!segment || typeof segment !== 'object') continue;
            const text = String(segment.text || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
                .replace(/\s+/g, ' ').trim().slice(0, maxTextChars);
            if (!text) continue;
            if (cues.length >= maxSegments || totalChars + text.length > maxChars) {
                truncated = true;
                break;
            }
            const startMs = Number.isFinite(Number(segment.startMs))
                ? Number(segment.startMs)
                : Number(segment.startSeconds ?? segment.start ?? 0) * 1000;
            const endMs = Number.isFinite(Number(segment.endMs))
                ? Number(segment.endMs)
                : Number(segment.endSeconds ?? segment.end ?? segment.startSeconds ?? segment.start ?? 0) * 1000;
            const startSeconds = Math.max(0, Math.floor(startMs / 1000));
            const endSeconds = Math.max(startSeconds, Math.ceil(Math.max(startMs, endMs) / 1000));
            cues.push({
                id: `C${String(cues.length + 1).padStart(4, '0')}`,
                startSeconds,
                endSeconds,
                timestamp: formatTranscriptSeconds(startSeconds),
                text
            });
            totalChars += text.length;
        }
        return { cues, truncated };
    }

    function getTranscriptPanelElement(root = typeof document !== 'undefined' ? document : null, options = {}) {
        if (!root?.querySelector) return null;
        const candidates = [];
        const addCandidate = (candidate) => {
            if (candidate && !candidates.includes(candidate)) candidates.push(candidate);
        };
        if (typeof core.findSurfaceElement === 'function') {
            addCandidate(core.findSurfaceElement('transcriptPanel', { root, required: false }));
        }
        for (const selector of TRANSCRIPT_PANEL_SELECTORS) {
            if (typeof root.querySelectorAll === 'function') {
                const matches = Array.from(root.querySelectorAll(selector) || []);
                for (const match of matches) addCandidate(match);
                if (matches.length === 0) addCandidate(root.querySelector(selector));
            } else {
                addCandidate(root.querySelector(selector));
            }
        }
        // Every rollout's panel sits in the page from the start, hidden, so being
        // found says nothing about being open.
        const isOnScreen = (panel) => !(panel.isConnected === false
            || panel.hidden === true
            || panel.getAttribute?.('aria-hidden') === 'true'
            || (typeof panel.getClientRects === 'function' && panel.getClientRects().length === 0));
        let isActive = () => true;
        if (typeof options.isForVideo === 'function') {
            isActive = (panel) => {
                if (!isOnScreen(panel)) return false;
                try { return options.isForVideo(options.videoId, panel) === true; }
                catch (_) { return false; }
            };
        } else if (options.open === true) {
            isActive = isOnScreen;
        }
        const match = candidates.find(isActive) || null;
        if (match) return match;
        if (options.required) {
            throw new Error('Required selector surface "transcriptPanel" was not found.');
        }
        return null;
    }

    function createAbortError() {
        return core.transcriptIndex?.createAbortError?.() || Object.assign(new Error('Operation cancelled'), {
            // i18n-static: standard DOMException-style error name.
            name: 'AbortError'
        });
    }

    function throwIfAborted(signal) {
        if (!signal?.aborted) return;
        throw signal.reason?.name === 'AbortError' ? signal.reason : createAbortError();
    }

    function parseCaptionTrackExpiresAt(baseUrl) {
        if (typeof baseUrl !== 'string' || !baseUrl) return 0;
        try {
            const value = Number(new URL(baseUrl, 'https://www.youtube.com').searchParams.get('expire'));
            return Number.isFinite(value) && value > 0 ? Math.floor(value * 1000) : 0;
        } catch (_) {
            return 0;
        }
    }

    function getCaptionTrackVideoId(baseUrl) {
        if (typeof baseUrl !== 'string') return '';
        try {
            if (typeof URL !== 'undefined') {
                return new URL(baseUrl, 'https://www.youtube.com').searchParams.get('v') || '';
            }
        } catch (_) {
            // reason: fall through to a narrow query parser for test/legacy contexts
        }
        const match = baseUrl.match(/[?&]v=([^&#]+)/);
        try { return match?.[1] ? decodeURIComponent(match[1]) : ''; }
        catch (_) { return match?.[1] || ''; }
    }

    // Mobile clients' URLs already name a format (fmt=srv3), and asking for a
    // second one would leave the answer up to which fmt the server reads.
    function stripCaptionFormat(baseUrl) {
        return String(baseUrl).replace(/([?&])fmt=[^&#]*&?/g, '$1').replace(/[?&]$/, '');
    }

    function getPageLanguage() {
        const lang = typeof document !== 'undefined' ? document.documentElement?.lang : '';
        return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang || '') ? lang : 'en';
    }

    function getTranscriptHttpStatus(error) {
        const status = Number(error?.response?.status ?? error?.status);
        return Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0;
    }

    function classifyCaptionFailure(error) {
        if (CAPTION_BLOCKED_CODES.has(error?.code)) return error.code;
        const status = getTranscriptHttpStatus(error);
        if (status === 403) return 'http-403';
        if (status === 404) return 'http-404';
        return 'fetch-failed';
    }

    function isPoTokenCaptionUrl(baseUrl) {
        if (typeof baseUrl !== 'string' || !baseUrl) return false;
        try {
            const params = new URL(baseUrl, 'https://www.youtube.com').searchParams;
            const exp = String(params.get('exp') || '').toLowerCase();
            if (exp.split(',').includes('xpe')) return true;
            return params.has('pot') || params.has('potc');
        } catch (_) {
            return /[?&]exp=[^&#]*\bxpe\b/i.test(baseUrl);
        }
    }

    function getCaptionBlockedCode(provenance) {
        if (!provenance || typeof provenance !== 'object') return '';
        if (CAPTION_BLOCKED_CODES.has(provenance.fallbackReason)) return provenance.fallbackReason;
        if (CAPTION_BLOCKED_CODES.has(provenance.staleReason)) return provenance.staleReason;
        return '';
    }

    function isCaptionBlockedProvenance(provenance) {
        return Boolean(getCaptionBlockedCode(provenance));
    }

    function isPoTokenPlayabilityBlock(playerResponse) {
        const status = String(playerResponse?.playabilityStatus?.status || '');
        if (status !== 'LOGIN_REQUIRED' && status !== 'UNPLAYABLE' && status !== 'ERROR') return false;
        const reason = String(playerResponse?.playabilityStatus?.reason || '').toLowerCase();
        return /confirm you['’]?re not a bot|po.?token|integrity|automated/i.test(reason);
    }

    function sanitizeTranscriptProvenance(rawValue) {
        // A default parameter only fires on `undefined`. Every caller passes
        // `row.provenance` / `raw?.provenance`, which is null whenever the
        // property exists and holds null, and `null.source` threw. Two of those
        // call sites run inside an IndexedDB onsuccess handler, where the throw
        // leaves the wrapping promise unsettled, so the read hangs rather than
        // rejecting. Normalise anything that is not an object to an empty one.
        const value = rawValue && typeof rawValue === 'object' ? rawValue : {};
        const source = TRANSCRIPT_SOURCES.has(value.source) ? value.source : 'none';
        const fetchedAt = Number(value.fetchedAt);
        const expiresAt = Number(value.expiresAt);
        const cleanToken = (token, maxLength) => String(token || '')
            .replace(/[^A-Za-z0-9._-]/g, '')
            .slice(0, maxLength);
        return {
            source,
            language: cleanToken(value.language, 40),
            fetchedAt: Number.isFinite(fetchedAt) && fetchedAt > 0 ? Math.floor(fetchedAt) : 0,
            expiresAt: Number.isFinite(expiresAt) && expiresAt > 0 ? Math.floor(expiresAt) : 0,
            staleReason: cleanToken(value.staleReason, 80),
            fallbackReason: cleanToken(value.fallbackReason, 80)
        };
    }

    function createTranscriptService(options = {}) {
        const hasVideoIdResolver = typeof options.getVideoId === 'function';
        const getVideoId = hasVideoIdResolver
            ? options.getVideoId
            : () => null;
        const showToast = typeof options.showToast === 'function'
            ? options.showToast
            : () => {};
        const getPlayerResponseGlobal = typeof options.getPlayerResponseGlobal === 'function'
            ? options.getPlayerResponseGlobal
            : () => null;
        const extensionFetchJson = typeof options.extensionFetchJson === 'function'
            ? options.extensionFetchJson
            : async () => { throw new Error('extensionFetchJson not provided'); };
        const extensionFetchText = typeof options.extensionFetchText === 'function'
            ? options.extensionFetchText
            : async () => { throw new Error('extensionFetchText not provided'); };
        const t = typeof options.t === 'function' ? options.t : (_key, fallback) => fallback;
        const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
        const recordDiagnostic = typeof options.recordDiagnostic === 'function'
            ? options.recordDiagnostic
            : () => {};
        const isDomTranscriptForVideo = typeof options.isDomTranscriptForVideo === 'function'
            ? options.isDomTranscriptForVideo
            : (videoId) => {
                const currentVideoId = getVideoId();
                return !hasVideoIdResolver || currentVideoId === videoId;
            };

        const service = {
            config: { ...DEFAULT_CONFIG, ...(options.config || {}) },

            // Main entry point — downloads transcript with automatic failover
            async downloadTranscript() {
                const videoId = getVideoId();
                if (!videoId) {
                    showToast(t('transcriptNoVideoId', 'No video ID found'), '#ef4444');
                    return { success: false, error: 'No video ID' };
                }

                showToast(t('transcriptFetching', 'Fetching transcript…'), '#3b82f6');
                this._log('Starting transcript fetch for:', videoId);

                try {
                    const transcript = await this.fetchTranscript(videoId);

                    if (transcript.status !== 'ready') {
                        const captionless = transcript.status === 'captionless';
                        const blockedCode = captionless ? '' : getCaptionBlockedCode(transcript.provenance);
                        showToast(captionless
                            ? t('transcriptUnavailable', 'No transcript available for this video')
                            : blockedCode
                                ? t('failureCauseCaptionBlocked', 'YouTube blocked automated caption requests for this video. Open the YouTube transcript panel or reload the page, then try again.')
                                : t('transcriptUnavailableNow', 'The transcript could not be fetched from YouTube right now.'), '#ef4444');
                        return {
                            success: false,
                            error: captionless
                                ? 'No captions available'
                                : blockedCode
                                    ? 'Captions blocked by YouTube (PO token required)'
                                    : 'Transcript unavailable',
                            ...(blockedCode ? { diagnosticCode: blockedCode } : {}),
                            provenance: transcript.provenance
                        };
                    }

                    const videoTitle = this._sanitizeFilename(transcript.title || videoId);
                    const content = this._formatTranscript(transcript.segments);

                    this._downloadFile(content, `${videoTitle}_transcript.txt`);

                    showToast(t('transcriptDownloadedTpl', 'Transcript downloaded! ({count} segments)')
                        .replace('{count}', String(transcript.segments.length)), '#22c55e');
                    return {
                        success: true,
                        segments: transcript.segments.length,
                        language: transcript.language,
                        provenance: transcript.provenance
                    };

                } catch (error) {
                    // Navigating away mid-download cancels it; that is the
                    // user's choice, not a failure worth a red toast.
                    if (error?.name === 'AbortError') {
                        return { success: false, cancelled: true, error: 'Cancelled' };
                    }
                    if (typeof console !== 'undefined') {
                        console.error('[YTKit TranscriptService] Error:', error);
                    }
                    // The diagnostic slot is shared with off-page fetches, so
                    // only report it when it describes this video.
                    const diagnostic = this.getDiagnostics();
                    const provenance = diagnostic?.videoId === videoId ? diagnostic.provenance : null;
                    const blockedCode = CAPTION_BLOCKED_CODES.has(error?.code)
                        ? error.code
                        : getCaptionBlockedCode(provenance);
                    showToast(blockedCode
                        ? t('failureCauseCaptionBlocked', 'YouTube blocked automated caption requests for this video. Open the YouTube transcript panel or reload the page, then try again.')
                        : t('transcriptDownloadFailed', 'Failed to download transcript'), '#ef4444');
                    return {
                        success: false,
                        error: error.message,
                        ...(blockedCode ? { diagnosticCode: blockedCode } : {}),
                        provenance
                    };
                }
            },

            // Shared retrieval path for indexing, study exports, panels, and
            // downloads. A signed timedtext URL can expire while a tab stays
            // open, so one 403/404/expired URL is allowed exactly one fresh
            // discovery pass. Any rendered-panel fallback is bound to the
            // same current video before its text can leave this service.
            async fetchTranscript(videoId, options = {}) {
                if (!/^[A-Za-z0-9_-]{11}$/.test(String(videoId || ''))) throw new Error('Invalid video ID');
                const signal = options.signal;
                const allowOffPage = options.allowOffPage === true;
                const strictTrack = options.strictTrack === true;
                const allowDomFallback = options.allowDomFallback !== false
                    && !allowOffPage
                    && !strictTrack;
                this._assertVideoCurrent(videoId, signal, allowOffPage);
                const tryRenderedPanel = async (fallbackReason, title = videoId, staleReason = '') => {
                    if (!allowDomFallback) return null;
                    const panelSegments = this._scrapeRenderedTranscript(videoId, { signal })
                        || await this._openRenderedTranscript(videoId, { signal });
                    if (!panelSegments?.length) return null;
                    return this._finalizeTranscriptResult({
                        status: 'ready',
                        videoId,
                        title: title || videoId,
                        segments: panelSegments
                    }, {
                        source: 'dom-panel',
                        language: '',
                        fetchedAt: nowFn(),
                        staleReason,
                        fallbackReason
                    });
                };

                const mobileState = {
                    attempted: false,
                    skippedByCooldown: false,
                    cooldownReason: '',
                    blockedReason: ''
                };
                let trackData;
                try {
                    trackData = await this._getCaptionTracks(videoId, { signal, allowOffPage, _mobileState: mobileState });
                } catch (error) {
                    if (error?.name === 'AbortError') throw error;
                    this._assertVideoCurrent(videoId, signal, allowOffPage);
                    const discoveryBlocked = mobileState.blockedReason
                        || (CAPTION_BLOCKED_CODES.has(error?.code) ? error.code : '');
                    const panelResult = await tryRenderedPanel(
                        discoveryBlocked ? `dom-after-${discoveryBlocked}` : 'discovery-failed',
                        videoId,
                        discoveryBlocked || ''
                    );
                    if (panelResult) return panelResult;
                    if (discoveryBlocked && !error.code) error.code = discoveryBlocked;
                    this._setTranscriptDiagnostic(videoId, 'error', {
                        source: 'none',
                        fetchedAt: nowFn(),
                        staleReason: discoveryBlocked || 'discovery-failed',
                        fallbackReason: allowDomFallback ? 'panel-unavailable' : 'dom-disabled'
                    });
                    throw error;
                }
                this._assertVideoCurrent(videoId, signal, allowOffPage);
                if (trackData?.captionless === true) {
                    return this._finalizeTranscriptResult({
                        status: 'captionless', videoId, title: trackData?.videoTitle || '', segments: []
                    }, {
                        source: trackData?.source || 'none',
                        fetchedAt: nowFn(),
                        fallbackReason: 'no-caption-tracks'
                    });
                }
                if (!trackData?.tracks?.length) {
                    const panelResult = await tryRenderedPanel(
                        mobileState.blockedReason ? `dom-after-${mobileState.blockedReason}` : 'no-fetchable-track',
                        trackData?.videoTitle,
                        mobileState.blockedReason || ''
                    );
                    if (panelResult) return panelResult;
                    return this._finalizeTranscriptResult({
                        status: 'unavailable', videoId, title: trackData?.videoTitle || '', segments: []
                    }, {
                        source: trackData?.source || 'none',
                        fetchedAt: nowFn(),
                        staleReason: mobileState.blockedReason || 'discovery-empty',
                        fallbackReason: allowDomFallback ? 'panel-unavailable' : 'dom-disabled'
                    });
                }
                let selectedTrack = this._selectTrackForFetch(trackData.tracks, options);
                if (!selectedTrack?.baseUrl) {
                    return this._finalizeTranscriptResult({
                        status: 'unavailable', videoId, title: trackData.videoTitle || '', segments: []
                    }, {
                        source: trackData.source || 'none',
                        language: options.trackPreference?.languageCode || '',
                        fetchedAt: nowFn(),
                        staleReason: 'requested-track-missing',
                        fallbackReason: strictTrack ? 'strict-track-unavailable' : 'track-url-missing'
                    });
                }
                this._log('Selected track:', selectedTrack.languageCode, selectedTrack.kind);

                let expiresAt = parseCaptionTrackExpiresAt(selectedTrack.baseUrl);
                let staleReason = expiresAt && expiresAt <= nowFn() + CAPTION_TRACK_EXPIRY_SKEW_MS
                    ? 'expired-url'
                    : '';
                let fallbackReason = '';
                let segments = null;
                let fetchError = null;
                if (!staleReason) {
                    try {
                        segments = await this._fetchTranscriptContent(selectedTrack.baseUrl, {
                            signal,
                            ...(trackData.source === MOBILE_CAPTION_SOURCE ? { credentials: 'omit' } : {})
                        });
                        if (trackData.source === MOBILE_CAPTION_SOURCE) {
                            if (segments?.length) {
                                this._resetMobileBlockState();
                            } else {
                                this._recordMobileBlockFailure('po-token-blocked');
                                mobileState.attempted = true;
                                mobileState.blockedReason = 'po-token-blocked';
                            }
                        }
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        fetchError = error;
                        staleReason = classifyCaptionFailure(error);
                        if (trackData.source === MOBILE_CAPTION_SOURCE && staleReason === 'http-403') {
                            this._recordMobileBlockFailure('po-token-blocked');
                            mobileState.attempted = true;
                            mobileState.blockedReason = 'po-token-blocked';
                        }
                    }
                }
                this._assertVideoCurrent(videoId, signal, allowOffPage);

                const refreshable = (staleReason === 'expired-url'
                    || staleReason === 'http-403'
                    || staleReason === 'http-404')
                    && !(trackData.source === MOBILE_CAPTION_SOURCE && staleReason === 'http-403');
                if ((!segments || segments.length === 0) && refreshable) {
                    // One forced-fresh pass only. It skips the page-global
                    // player response because that is the stale object that
                    // commonly supplied the expired URL in the first place.
                    let freshData = null;
                    try {
                        freshData = await this._getCaptionTracks(videoId, {
                            signal,
                            forceFresh: true,
                            allowOffPage,
                            _mobileState: mobileState
                        });
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        fetchError = fetchError || error;
                        fallbackReason = 'refresh-discovery-failed';
                    }
                    this._assertVideoCurrent(videoId, signal, allowOffPage);
                    if (freshData?.tracks?.length) {
                        const freshTrack = this._selectRefreshedTrack(freshData.tracks, selectedTrack, options);
                        if (freshTrack?.baseUrl) {
                            selectedTrack = freshTrack;
                            trackData = freshData;
                            expiresAt = parseCaptionTrackExpiresAt(freshTrack.baseUrl);
                            const refreshedUrlExpired = expiresAt
                                && expiresAt <= nowFn() + CAPTION_TRACK_EXPIRY_SKEW_MS;
                            if (refreshedUrlExpired) {
                                fallbackReason = 'refresh-expired-url';
                                fetchError = null;
                            } else {
                                try {
                                    segments = await this._fetchTranscriptContent(freshTrack.baseUrl, {
                                        signal,
                                        ...(freshData.source === MOBILE_CAPTION_SOURCE ? { credentials: 'omit' } : {})
                                    });
                                    if (freshData.source === MOBILE_CAPTION_SOURCE) {
                                        if (segments?.length) {
                                            this._resetMobileBlockState();
                                        } else {
                                            this._recordMobileBlockFailure('po-token-blocked');
                                            mobileState.attempted = true;
                                            mobileState.blockedReason = 'po-token-blocked';
                                        }
                                    }
                                    fallbackReason = segments?.length ? 'track-refresh' : 'track-refresh-empty';
                                    fetchError = null;
                                } catch (error) {
                                    if (error?.name === 'AbortError') throw error;
                                    fetchError = error;
                                    if (freshData.source === MOBILE_CAPTION_SOURCE && getTranscriptHttpStatus(error) === 403) {
                                        this._recordMobileBlockFailure('po-token-blocked');
                                        mobileState.attempted = true;
                                        mobileState.blockedReason = 'po-token-blocked';
                                    }
                                    fallbackReason = 'refresh-fetch-failed';
                                }
                            }
                            this._assertVideoCurrent(videoId, signal, allowOffPage);
                        } else if (strictTrack) {
                            fallbackReason = 'strict-track-unavailable';
                        }
                    } else if (freshData?.captionless === true) {
                        fallbackReason = 'refresh-captionless';
                    }
                }

                // A track can answer 200 with nothing in it, which no refresh
                // above treats as a failure, and a fresh web URL has the same
                // problem. Skipped when the mobile route already supplied the
                // track, already failed with a PO-token block in this pass, or
                // is in cooldown after repeated 403/empty responses.
                const mobileCooldownActive = this._isMobileBlockCooldownActive();
                if (mobileCooldownActive) {
                    mobileState.skippedByCooldown = true;
                    if (!mobileState.cooldownReason) {
                        mobileState.cooldownReason = this._mobileBlockState.lastReason || 'po-token-blocked';
                    }
                }
                const skipMobileFailover = trackData.source === MOBILE_CAPTION_SOURCE
                    || Boolean(mobileState.blockedReason)
                    || mobileCooldownActive;
                if (!segments?.length && !skipMobileFailover) {
                    let mobileData = null;
                    try {
                        mobileData = await this._getCaptionTracks(videoId, {
                            signal,
                            mobileOnly: true,
                            _mobileState: mobileState
                        });
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        if (CAPTION_BLOCKED_CODES.has(error?.code)) {
                            mobileState.blockedReason = error.code;
                        }
                        this._log('Mobile caption route found nothing:', error.message);
                    }
                    this._assertVideoCurrent(videoId, signal, allowOffPage);
                    const mobileTrack = mobileData?.tracks?.length
                        ? this._selectRefreshedTrack(mobileData.tracks, selectedTrack, options)
                        : null;
                    if (mobileTrack?.baseUrl) {
                        try {
                            const mobileSegments = await this._fetchTranscriptContent(
                                mobileTrack.baseUrl,
                                { signal, credentials: 'omit' }
                            );
                            if (mobileSegments?.length) {
                                this._resetMobileBlockState();
                                segments = mobileSegments;
                                selectedTrack = mobileTrack;
                                trackData = mobileData;
                                expiresAt = parseCaptionTrackExpiresAt(mobileTrack.baseUrl);
                                fallbackReason = 'mobile-client';
                            } else {
                                this._recordMobileBlockFailure('po-token-blocked');
                                mobileState.blockedReason = 'po-token-blocked';
                            }
                        } catch (error) {
                            if (error?.name === 'AbortError') throw error;
                            if (getTranscriptHttpStatus(error) === 403) {
                                this._recordMobileBlockFailure('po-token-blocked');
                                mobileState.blockedReason = 'po-token-blocked';
                            }
                            this._log('Mobile caption track failed:', error.message);
                        }
                        this._assertVideoCurrent(videoId, signal, allowOffPage);
                    }
                }

                if (!segments?.length) {
                    const nonBlockedFallback = fallbackReason === 'strict-track-unavailable'
                        || fallbackReason === 'refresh-expired-url'
                        || fallbackReason === 'refresh-captionless';
                    const fetchErrorStatus = fetchError ? getTranscriptHttpStatus(fetchError) : 0;
                    const fetchErrorBlocked = Boolean(fetchError) && (
                        CAPTION_BLOCKED_CODES.has(fetchError.code) || fetchErrorStatus === 403
                    );
                    let captionBlockedReason = '';
                    if (!nonBlockedFallback) {
                        if (fetchError) {
                            if (fetchErrorBlocked) {
                                captionBlockedReason = CAPTION_BLOCKED_CODES.has(fetchError.code)
                                    ? fetchError.code
                                    : (mobileState.blockedReason
                                        || (isPoTokenCaptionUrl(selectedTrack.baseUrl) ? 'po-token-blocked' : 'caption-blocked'));
                            }
                        } else if (mobileState.blockedReason) {
                            captionBlockedReason = mobileState.blockedReason;
                        } else if (mobileState.skippedByCooldown && (!staleReason || staleReason === 'http-403' || isPoTokenCaptionUrl(selectedTrack.baseUrl))) {
                            captionBlockedReason = mobileState.cooldownReason || 'po-token-blocked';
                        }
                    }
                    const panelStaleReason = captionBlockedReason || staleReason;
                    const panelResult = await tryRenderedPanel(
                        panelStaleReason ? `dom-after-${panelStaleReason}` : 'dom-after-empty',
                        trackData.videoTitle,
                        panelStaleReason
                    );
                    if (panelResult) return panelResult;
                    if (fetchError) {
                        if (fetchErrorBlocked && !fetchError.code) {
                            fetchError.code = captionBlockedReason || 'caption-blocked';
                        }
                        this._setTranscriptDiagnostic(videoId, 'error', {
                            source: trackData.source || 'none',
                            language: selectedTrack.languageCode || '',
                            fetchedAt: nowFn(),
                            expiresAt,
                            staleReason: panelStaleReason,
                            // Keep whatever the refresh attempt recorded
                            // ('refresh-discovery-failed', 'refresh-fetch-failed',
                            // 'refresh-expired-url'). Hardcoding the panel
                            // reason here overwrote exactly the case this
                            // provenance exists to explain — "we tried a
                            // refresh and it failed" never reached
                            // getDiagnostics() or DiagnosticLog.
                            fallbackReason: fallbackReason || (allowDomFallback ? 'panel-unavailable' : 'dom-disabled')
                        });
                        throw fetchError;
                    }
                    return this._finalizeTranscriptResult({
                        status: 'unavailable',
                        videoId,
                        title: trackData.videoTitle || '',
                        segments: []
                    }, {
                        source: trackData.source || 'none',
                        language: selectedTrack.languageCode || '',
                        fetchedAt: nowFn(),
                        expiresAt,
                        staleReason: panelStaleReason,
                        fallbackReason: fallbackReason
                            || captionBlockedReason
                            || (refreshable ? 'refresh-empty' : 'empty-caption-track')
                    });
                }

                return this._finalizeTranscriptResult({
                    status: 'ready',
                    videoId,
                    title: trackData.videoTitle || videoId,
                    segments,
                    track: this._sanitizeTrackMetadata(selectedTrack)
                }, {
                    source: trackData.source || 'none',
                    language: selectedTrack.languageCode || '',
                    fetchedAt: nowFn(),
                    expiresAt,
                    staleReason,
                    fallbackReason
                });
            },

            // Multi-method caption track retrieval with automatic failover
            async _getCaptionTracks(videoId, options = {}) {
                const signal = options.signal;
                const allowOffPage = options.allowOffPage === true;
                const mobileState = options._mobileState || null;
                const mobileCooldownActive = this._isMobileBlockCooldownActive();
                if (mobileCooldownActive && mobileState) {
                    mobileState.skippedByCooldown = true;
                    mobileState.cooldownReason = this._mobileBlockState.lastReason || 'po-token-blocked';
                }
                const mobileMethod = {
                    // i18n-static: diagnostic method identifier, not rendered copy.
                    name: 'Innertube mobile client',
                    source: MOBILE_CAPTION_SOURCE,
                    fn: () => this._method6_MobileClientPlayer(videoId, { signal })
                };
                const methods = options.mobileOnly === true ? [mobileMethod] : [
                    ...(options.forceFresh === true || allowOffPage ? [] : [{
                        // i18n-static: diagnostic method identifier, not rendered copy.
                        name: 'ytInitialPlayerResponse',
                        source: 'player-global',
                        fn: () => this._method1_WindowVariable(videoId)
                    }]),
                    // First of the network routes, since it's the only one whose
                    // URLs have been seen returning words rather than an empty 200.
                    // Skipped when repeated 403/empty responses opened cooldown.
                    ...(mobileCooldownActive ? [] : [mobileMethod]),
                    // i18n-static: diagnostic method identifier, not rendered copy.
                    { name: 'Innertube API', source: 'innertube-player', fn: () => this._method2_InnertubeAPI(videoId, { signal }) },
                    // i18n-static: diagnostic method identifier, not rendered copy.
                    { name: 'HTML Page Fetch', source: 'watch-page-player', fn: () => this._method3_HTMLPageFetch(videoId, { signal }) },
                    // i18n-static: diagnostic method identifier, not rendered copy.
                    { name: 'captionTracks Regex', source: 'watch-page-regex', fn: () => this._method4_CaptionTracksRegex(videoId, { signal }) },
                    ...(allowOffPage ? [] : [{
                        // i18n-static: diagnostic method identifier, not rendered copy.
                        name: 'DOM Panel Scrape', source: 'dom-panel-track', fn: () => this._method5_DOMPanelScrape(videoId, { signal })
                    }])
                ];

                let lastError = null;
                for (const method of methods) {
                    throwIfAborted(signal);
                    try {
                        this._log(`Trying method: ${method.name}`);
                        if (method.source === MOBILE_CAPTION_SOURCE && mobileState) {
                            mobileState.attempted = true;
                        }
                        const result = await method.fn();
                        throwIfAborted(signal);
                        if (result?.captionless === true || result?.tracks?.length > 0) {
                            this._log(`Success with method: ${method.name}`, result.tracks?.length || 0, 'tracks found');
                            return { ...result, videoId, source: method.source };
                        }
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        if (method.source === MOBILE_CAPTION_SOURCE && mobileState && CAPTION_BLOCKED_CODES.has(error?.code)) {
                            mobileState.blockedReason = error.code;
                        }
                        lastError = error;
                        this._log(`Method ${method.name} failed:`, error.message);
                    }
                }

                const discoveryError = new Error('Transcript discovery failed for this video');
                if (lastError) discoveryError.cause = lastError;
                if (CAPTION_BLOCKED_CODES.has(lastError?.code)) {
                    discoveryError.code = lastError.code;
                }
                throw discoveryError;
            },

            _assertVideoCurrent(videoId, signal, allowOffPage = false) {
                throwIfAborted(signal);
                if (allowOffPage) return;
                const currentVideoId = getVideoId();
                if (hasVideoIdResolver && currentVideoId !== videoId) throw createAbortError();
            },

            _selectTrackForFetch(tracks, options = {}) {
                const preferred = options.trackPreference || options.selectedTrack;
                if (preferred) {
                    const match = this._findMatchingTrack(tracks, preferred, options.strictTrack === true);
                    return match || (options.strictTrack === true ? null : this._selectBestTrack(tracks));
                }
                return this._selectBestTrack(tracks);
            },

            _selectRefreshedTrack(tracks, previousTrack, options = {}) {
                const match = this._findMatchingTrack(
                    tracks,
                    options.trackPreference || options.selectedTrack || previousTrack,
                    options.strictTrack === true
                );
                return match || (options.strictTrack === true ? null : this._selectBestTrack(tracks));
            },

            _findMatchingTrack(tracks, target, strict = false) {
                if (!Array.isArray(tracks) || !target) return null;
                const vssId = String(target.vssId || '');
                const language = String(target.languageCode || '');
                const kind = String(target.kind || '');
                return tracks.find((track) => vssId && String(track?.vssId || '') === vssId)
                    || tracks.find((track) => String(track?.languageCode || '') === language
                        && String(track?.kind || '') === kind)
                    || (!strict || !kind
                        ? tracks.find((track) => String(track?.languageCode || '') === language)
                        : null)
                    || null;
            },

            _sanitizeTrackMetadata(track) {
                if (!track) return null;
                return {
                    languageCode: String(track.languageCode || '').slice(0, 40),
                    name: String(track.name?.simpleText || track.name?.runs?.[0]?.text || track.name || '').slice(0, 120),
                    kind: track.kind === 'asr' ? 'asr' : 'manual',
                    vssId: String(track.vssId || '').slice(0, 160)
                };
            },

            _scrapeRenderedTranscript(videoId, options = {}) {
                if (options.allowOffPage === true) return null;
                this._assertVideoCurrent(videoId, options.signal);
                if (typeof document === 'undefined') return null;
                const panel = getTranscriptPanelElement(document, {
                    videoId,
                    isForVideo: isDomTranscriptForVideo
                });
                if (!panel) return null;
                const segments = panel.querySelectorAll?.(
                    'ytd-transcript-segment-renderer .segment-text, ' +
                    'ytd-transcript-segment-renderer yt-formatted-string, ' +
                    'transcript-segment-view-model [role="text"]'
                );
                if (!segments?.length) return null;
                const cues = [];
                for (const segment of segments) {
                    this._assertVideoCurrent(videoId, options.signal);
                    const text = String(segment.textContent || '').replace(/\s+/g, ' ').trim();
                    if (!text) continue;
                    const row = segment.closest?.('ytd-transcript-segment-renderer, transcript-segment-view-model');
                    // In the newer row the spoken form of the time sits next to
                    // the shown one, and only the shown one is aria-hidden.
                    const stamp = row?.querySelector?.('.segment-timestamp, .ytd-transcript-segment-renderer[class*="timestamp"], transcript-segment-view-model > [aria-hidden="true"]')
                        ?.textContent?.trim() || '';
                    // YouTube renders this timestamp with the viewer's own
                    // numerals, and `Number('٠:٠٧')` is NaN, so every cue in an
                    // ar/fa/hi/th session landed at 00:00. The same table
                    // core/text-metrics.js uses for view counts fixes it.
                    const normalizeDigits = globalThis.YTKitCore?.normalizeDigits;
                    const stampDigits = typeof normalizeDigits === 'function' ? normalizeDigits(stamp) : stamp;
                    const parts = stampDigits.split(':').map((part) => Number(part.trim()));
                    // `filter(Number.isFinite)` was worse than dropping the
                    // cue: it changed the array LENGTH, so a 3-part stamp with
                    // one unreadable component became a 2-part one and the
                    // hours field was read as minutes. Require every component.
                    let startSeconds = 0;
                    if (parts.every(Number.isFinite)) {
                        if (parts.length === 2) startSeconds = parts[0] * 60 + parts[1];
                        else if (parts.length === 3) startSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
                    }
                    cues.push({ startMs: startSeconds * 1000, endMs: startSeconds * 1000, text });
                }
                return cues.length ? cues : null;
            },

            // The last route: YouTube's own panel, which the page fills for itself
            // whatever has happened to the routes above. It's on screen for a
            // moment, so it goes back the way it was found.
            async _openRenderedTranscript(videoId, options = {}) {
                if (typeof document === 'undefined') return null;
                const button = document.querySelector?.(TRANSCRIPT_OPEN_BUTTON);
                const isOpen = () => !!getTranscriptPanelElement(document, { open: true });
                if (!button && !isOpen()) return null;
                let openedHere = false;
                try {
                    for (let attempt = 0; attempt < RENDERED_PANEL_POLLS; attempt += 1) {
                        // A second reader can find the panel a first one is
                        // about to close, so this is asked every time.
                        if (!openedHere && button && !isOpen()) {
                            button.click();
                            openedHere = true;
                        }
                        await new Promise((resolve) => { setTimeout(resolve, RENDERED_PANEL_POLL_MS); });
                        const cues = this._scrapeRenderedTranscript(videoId, options);
                        if (cues?.length) return cues;
                    }
                    return null;
                } finally {
                    if (openedHere) {
                        getTranscriptPanelElement(document, { open: true })
                            ?.querySelector?.(TRANSCRIPT_CLOSE_BUTTON)?.click?.();
                    }
                }
            },

            _setTranscriptDiagnostic(videoId, status, provenance) {
                const detail = { videoId, status, provenance: sanitizeTranscriptProvenance(provenance) };
                this.lastResultMetadata = detail;
                try { recordDiagnostic(detail); } catch (_) {
                    // reason: diagnostics are best effort and must never fail transcript retrieval
                }
            },

            _finalizeTranscriptResult(result, provenance) {
                const clean = sanitizeTranscriptProvenance({ ...provenance, language: provenance.language || result.language });
                const next = { ...result, language: result.language || clean.language, provenance: clean };
                this._setTranscriptDiagnostic(result.videoId, result.status, clean);
                return next;
            },

            getDiagnostics() {
                const detail = this.lastResultMetadata;
                return detail ? {
                    videoId: String(detail.videoId || '').slice(0, 11),
                    status: detail.status === 'ready' || detail.status === 'captionless'
                        || detail.status === 'unavailable' || detail.status === 'error'
                        ? detail.status
                        : 'error',
                    provenance: sanitizeTranscriptProvenance(detail.provenance)
                } : null;
            },

            lastResultMetadata: null,

            _mobileBlockState: {
                consecutiveFailures: 0,
                blockedUntil: 0,
                lastReason: ''
            },

            _isMobileBlockCooldownActive() {
                const state = this._mobileBlockState;
                if (!state || !state.blockedUntil) return false;
                if (nowFn() >= state.blockedUntil) {
                    state.blockedUntil = 0;
                    state.consecutiveFailures = 0;
                    state.lastReason = '';
                    return false;
                }
                return true;
            },

            _recordMobileBlockFailure(reason = 'po-token-blocked', weight = 1) {
                const state = this._mobileBlockState;
                state.consecutiveFailures += Math.max(1, Number(weight) || 1);
                state.lastReason = reason;
                if (state.consecutiveFailures >= MOBILE_BLOCK_FAILURE_THRESHOLD) {
                    state.blockedUntil = nowFn() + MOBILE_BLOCK_COOLDOWN_MS;
                }
            },

            _resetMobileBlockState() {
                this._mobileBlockState.consecutiveFailures = 0;
                this._mobileBlockState.blockedUntil = 0;
                this._mobileBlockState.lastReason = '';
            },

            // Method 1: window.ytInitialPlayerResponse (fastest for fresh page loads)
            _method1_WindowVariable(videoId) {
                const playerResponse = getPlayerResponseGlobal();

                if (!playerResponse?.videoDetails?.videoId) {
                    throw new Error('ytInitialPlayerResponse not available');
                }

                if (playerResponse.videoDetails.videoId !== videoId) {
                    throw new Error('ytInitialPlayerResponse is stale (different video)');
                }

                return this._extractFromPlayerResponse(playerResponse);
            },

            // Method 2: Innertube API (most reliable for SPA navigation)
            async _method2_InnertubeAPI(videoId, options = {}) {
                const apiKey = this._getInnertubeApiKey();
                if (!apiKey) {
                    throw new Error('Innertube API key unavailable');
                }
                // Fallback version is only used if script-tag parsing fails.
                // YouTube rotates client versions roughly weekly.
                const clientVersion = this._getClientVersion() || INNERTUBE_CLIENT_VERSION_FALLBACK;

                if (!/^[a-zA-Z0-9_-]{10,}$/.test(apiKey)) {
                    throw new Error('Innertube API key has unexpected format');
                }
                const { response, data } = await extensionFetchJson({
                    url: `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(apiKey)}`,
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    data: JSON.stringify({
                        context: {
                            client: {
                                clientName: 'WEB',
                                clientVersion: clientVersion
                            }
                        },
                        videoId: videoId
                    }),
                    signal: options.signal
                });
                throwIfAborted(options.signal);

                if (!response || response.status < 200 || response.status >= 300) {
                    throw new Error(`Innertube API returned ${response?.status}`);
                }
                if (data?.videoDetails?.videoId !== videoId) {
                    throw new Error('Innertube player response is for a different video');
                }
                return this._extractFromPlayerResponse(data);
            },

            // Method 3: Fetch HTML and extract ytInitialPlayerResponse
            async _method3_HTMLPageFetch(videoId, options = {}) {
                const { text: html } = await extensionFetchText({
                    url: `https://www.youtube.com/watch?v=${videoId}`,
                    signal: options.signal
                });
                throwIfAborted(options.signal);

                const patterns = [
                    /ytInitialPlayerResponse\s*=\s*({.+?});\s*(?:var\s|const\s|let\s|<\/script>)/s,
                    /ytInitialPlayerResponse\s*=\s*({.+?});/s,
                    /var\s+ytInitialPlayerResponse\s*=\s*({.+?});/s
                ];

                for (const pattern of patterns) {
                    const match = html.match(pattern);
                    if (match && match[1]) {
                        try {
                            const playerResponse = JSON.parse(match[1]);
                            if (playerResponse?.videoDetails?.videoId !== videoId) {
                                throw new Error('Watch-page player response is for a different video');
                            }
                            return this._extractFromPlayerResponse(playerResponse);
                        } catch (_parseError) {
                            this._log('JSON parse failed for pattern, trying next');
                        }
                    }
                }

                throw new Error('Could not extract ytInitialPlayerResponse from HTML');
            },

            // Method 4: Direct captionTracks regex extraction
            async _method4_CaptionTracksRegex(videoId, options = {}) {
                const { text: html } = await extensionFetchText({
                    url: `https://www.youtube.com/watch?v=${videoId}`,
                    signal: options.signal
                });
                throwIfAborted(options.signal);

                const keyIdx = html.indexOf('"captionTracks":');
                if (keyIdx === -1) throw new Error('captionTracks not found in page');
                const arrStart = html.indexOf('[', keyIdx);
                if (arrStart === -1) throw new Error('captionTracks not found in page');
                let depth = 0, inStr = false, esc = false, arrEnd = -1;
                for (let i = arrStart; i < html.length; i++) {
                    const c = html[i];
                    if (esc) { esc = false; continue; }
                    if (c === '\\') { esc = true; continue; }
                    if (c === '"') { inStr = !inStr; continue; }
                    if (inStr) continue;
                    if (c === '[') depth++;
                    else if (c === ']') { depth--; if (depth === 0) { arrEnd = i; break; } }
                }
                if (arrEnd === -1) throw new Error('captionTracks not found in page');
                const captionJson = html.slice(arrStart, arrEnd + 1).replace(/\\u0026/g, '&');
                const tracks = JSON.parse(captionJson);

                let videoTitle = videoId;
                // Anchor on videoDetails: the first "title" key in a watch
                // page is usually an unrelated config or accessibility field,
                // so the bare match named the download after the wrong string.
                const detailsAt = html.indexOf('"videoDetails"');
                const detailsText = detailsAt === -1 ? html : html.slice(detailsAt);
                const pageVideoId = detailsText.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1] || '';
                if (pageVideoId && pageVideoId !== videoId) {
                    throw new Error('Watch-page caption data is for a different video');
                }
                const titleMatch = detailsText.match(/"title":"([^"]+)"/);
                if (titleMatch && titleMatch[1]) {
                    videoTitle = titleMatch[1]
                        .replace(/\\u0026/g, '&')
                        .replace(/\\"/g, '"')
                        .replace(/\\\//g, '/');
                }

                const matchingTracks = tracks.filter((track) => {
                    const trackVideoId = getCaptionTrackVideoId(track?.baseUrl || '');
                    return !trackVideoId || trackVideoId === videoId;
                });
                if (tracks.length > 0 && matchingTracks.length === 0) {
                    throw new Error('Watch-page caption tracks are for a different video');
                }

                return {
                    tracks: matchingTracks.map(t => ({
                        baseUrl: t.baseUrl?.replace(/\\u0026/g, '&'),
                        languageCode: t.languageCode,
                        name: t.name?.simpleText || t.name?.runs?.[0]?.text || t.languageCode,
                        kind: t.kind || (t.vssId?.startsWith('a.') ? 'asr' : 'manual'),
                        vssId: t.vssId
                    })),
                    videoTitle: videoTitle
                };
            },

            // Method 5: DOM panel scraping (final fallback)
            async _method5_DOMPanelScrape(videoId, options = {}) {
                throwIfAborted(options.signal);
                if (typeof document === 'undefined') {
                    throw new Error('document not available');
                }
                const panel = getTranscriptPanelElement(document, {
                    videoId,
                    isForVideo: isDomTranscriptForVideo
                });
                if (!panel) {
                    throw new Error('Transcript panel is stale (different video)');
                }
                const nestedRenderer = panel?.querySelector?.('ytd-transcript-renderer');
                const transcriptRenderer = nestedRenderer || (
                    panel?.data?.content?.transcriptSearchPanelRenderer ||
                    panel?.__data?.data?.content?.transcriptSearchPanelRenderer
                        ? panel
                        : null
                );
                if (!transcriptRenderer) throw new Error('Transcript panel not found in DOM');

                const data = transcriptRenderer.__data?.data || transcriptRenderer.data;
                if (!data) throw new Error('No data in transcript renderer');

                const footer = data.content?.transcriptSearchPanelRenderer?.footer?.transcriptFooterRenderer;
                const languageMenu = footer?.languageMenu?.sortFilterSubMenuRenderer?.subMenuItems;

                if (!languageMenu || languageMenu.length === 0) {
                    throw new Error('No language menu found in panel data');
                }

                // The language menu carries Innertube continuation TOKENS, not
                // timedtext URLs — a token can never be fetched as a transcript
                // (token + '&fmt=json3' always fails), which used to convert
                // "no transcript" into a misleading network error. Only surface
                // a track when the scraped item genuinely holds a fetchable
                // timedtext URL; otherwise report no tracks so _getCaptionTracks
                // falls through honestly. The panel is also never validated
                // against the current video id, so a stale SPA panel must not
                // fabricate tracks for the wrong video.
                const tracks = languageMenu
                    .filter(item => typeof item.baseUrl === 'string' && item.baseUrl.includes('/api/timedtext'))
                    .filter(item => {
                        const trackVideoId = getCaptionTrackVideoId(item.baseUrl);
                        return !trackVideoId || trackVideoId === videoId;
                    })
                    .map(item => ({
                        baseUrl: item.baseUrl,
                        languageCode: item.languageCode || 'unknown',
                        name: item.title || 'Unknown',
                        kind: item.title?.toLowerCase().includes('auto') ? 'asr' : 'manual'
                    }));

                if (tracks.length === 0) {
                    throw new Error('Transcript panel has no fetchable caption URLs (continuation tokens only)');
                }

                const videoTitle = document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent || videoId;

                return { tracks, videoTitle };
            },

            // Method 6: the player API as a mobile client. Anonymous, so a video
            // that needs an account gets no tracks here and the caller's other
            // routes decide. No tracks from this route never means "no captions":
            // a client refused or an age gate look exactly the same.
            async _method6_MobileClientPlayer(videoId, options = {}) {
                if (this._isMobileBlockCooldownActive()) {
                    const cooldownError = new Error('Mobile caption clients skipped during PO-token cooldown');
                    cooldownError.code = this._mobileBlockState.lastReason || 'po-token-blocked';
                    throw cooldownError;
                }
                let lastError = null;
                let http403Count = 0;
                let poTokenBlockCount = 0;
                let blockSignalCount = 0;
                let emptyTrackCount = 0;
                for (const client of MOBILE_CAPTION_CLIENTS) {
                    throwIfAborted(options.signal);
                    try {
                        const { response, data } = await extensionFetchJson({
                            url: 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'omit',
                            // The next client is the retry.
                            retry: false,
                            data: JSON.stringify({
                                context: { client: { ...client, hl: getPageLanguage() } },
                                videoId
                            }),
                            signal: options.signal
                        });
                        throwIfAborted(options.signal);
                        if (response && (response.status < 200 || response.status >= 300)) {
                            const statusError = new Error(`${client.clientName} player call returned HTTP ${response.status}`);
                            statusError.status = response.status;
                            statusError.response = response;
                            throw statusError;
                        }
                        if (isPoTokenPlayabilityBlock(data)) {
                            const blockError = new Error(`${client.clientName} player call blocked by PO-token check`);
                            blockError.code = 'po-token-blocked';
                            throw blockError;
                        }
                        if (data?.videoDetails?.videoId !== videoId) {
                            throw new Error(`${client.clientName} player response is for a different video`);
                        }
                        const { tracks, videoTitle } = this._extractFromPlayerResponse(data);
                        if (tracks.some((track) => track.baseUrl)) return { tracks, videoTitle };
                        const playability = data?.playabilityStatus?.status;
                        if (!playability || playability === 'OK') {
                            emptyTrackCount += 1;
                        }
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        const is403 = getTranscriptHttpStatus(error) === 403;
                        const isPoTokenCode = CAPTION_BLOCKED_CODES.has(error?.code);
                        if (is403) http403Count += 1;
                        if (isPoTokenCode) poTokenBlockCount += 1;
                        if (is403 || isPoTokenCode) blockSignalCount += 1;
                        lastError = error;
                        this._log(`${client.clientName} player call failed:`, error.message);
                        // Repeated HTTP 403 or explicit PO-token refusals across
                        // mobile clients indicate enforcement rather than a single
                        // stale client; stop probing and fall through to the
                        // rendered transcript panel immediately.
                        if (blockSignalCount >= MOBILE_BLOCK_FAILURE_THRESHOLD) {
                            this._recordMobileBlockFailure('po-token-blocked', MOBILE_BLOCK_FAILURE_THRESHOLD);
                            const blockedError = new Error('Mobile caption clients rejected with PO-token/HTTP 403');
                            blockedError.code = 'po-token-blocked';
                            if (http403Count > 0) blockedError.status = 403;
                            blockedError.cause = error;
                            throw blockedError;
                        }
                    }
                }
                if (poTokenBlockCount >= 1 || (http403Count >= 1 && emptyTrackCount >= 1)) {
                    this._recordMobileBlockFailure('po-token-blocked');
                    const blockedError = new Error('Mobile caption clients blocked from returning caption tracks');
                    blockedError.code = 'po-token-blocked';
                    if (http403Count > 0) blockedError.status = 403;
                    if (lastError) blockedError.cause = lastError;
                    throw blockedError;
                }
                throw lastError || new Error('No mobile client returned caption tracks');
            },

            _extractFromPlayerResponse(playerResponse) {
                if (!playerResponse || typeof playerResponse !== 'object') {
                    throw new Error('Invalid player response');
                }
                const rawTracks = playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
                const captionTracks = Array.isArray(rawTracks) ? rawTracks : [];
                const videoTitle = playerResponse.videoDetails?.title || '';
                // A player that wouldn't play the video lists no tracks either,
                // whether or not it has captions, so only its OK says "none".
                const playability = playerResponse.playabilityStatus?.status;

                return {
                    tracks: captionTracks.map(t => ({
                        baseUrl: t.baseUrl,
                        languageCode: t.languageCode,
                        name: t.name?.simpleText || t.name?.runs?.[0]?.text || t.languageCode,
                        kind: t.kind || (t.vssId?.startsWith('a.') ? 'asr' : 'manual'),
                        vssId: t.vssId
                    })),
                    videoTitle: videoTitle,
                    captionless: captionTracks.length === 0 && (!playability || playability === 'OK')
                };
            },

            _selectBestTrack(tracks) {
                if (!Array.isArray(tracks) || tracks.length === 0) return null;
                if (tracks.length === 1) return tracks[0];

                const { preferredLanguages, preferManualCaptions } = this.config;
                const rawPreferred = Array.isArray(preferredLanguages)
                    ? preferredLanguages.flatMap((entry) => String(entry || '').split(','))
                    : String(preferredLanguages || '').split(',');
                const normalizedPrefs = [];
                const seenPrefs = new Set();
                for (const item of rawPreferred) {
                    const code = String(item || '').trim().replace(/_/g, '-').toLowerCase();
                    if (!code || code === 'auto' || seenPrefs.has(code)) continue;
                    seenPrefs.add(code);
                    normalizedPrefs.push(code);
                }

                const normalizeCode = (code) => String(code || '').trim().replace(/_/g, '-').toLowerCase();
                const isAsrTrack = (track) => {
                    if (!track || typeof track !== 'object') return false;
                    if (String(track.kind || '').trim().toLowerCase() === 'asr') return true;
                    const vssId = String(track.vssId || track.vss_id || '').trim().toLowerCase();
                    return vssId.startsWith('a.');
                };
                const pickFromPool = (pool) => {
                    if (pool.length === 0) return null;
                    for (let i = 0; i < normalizedPrefs.length; i += 1) {
                        const pref = normalizedPrefs[i];
                        const exact = pool.find((track) => normalizeCode(track?.languageCode) === pref);
                        if (exact) return exact;

                        const prefBase = pref.split('-')[0];
                        if (!prefBase) continue;

                        for (let j = i + 1; j < normalizedPrefs.length; j += 1) {
                            const candidate = normalizedPrefs[j];
                            if (candidate.split('-')[0] !== prefBase) continue;
                            const laterExact = pool.find((track) => normalizeCode(track?.languageCode) === candidate);
                            if (laterExact) return laterExact;
                        }

                        const baseMatch = pool.find((track) => {
                            const code = normalizeCode(track?.languageCode);
                            const base = code.split('-')[0];
                            return Boolean(base) && base === prefBase;
                        });
                        if (baseMatch) return baseMatch;
                    }
                    return null;
                };

                const available = tracks.filter((track) => track && typeof track === 'object');
                const manualTracks = available.filter((track) => !isAsrTrack(track));
                const asrTracks = available.filter((track) => isAsrTrack(track));
                const orderedPools = preferManualCaptions
                    ? [manualTracks, asrTracks]
                    : [asrTracks, manualTracks];

                for (const pool of orderedPools) {
                    const match = pickFromPool(pool);
                    if (match) return match;
                }

                return orderedPools[0][0] || orderedPools[1][0] || tracks[0];
            },

            async _fetchTranscriptContent(baseUrl, options = {}) {
                if (!baseUrl) throw new Error('No baseUrl provided for transcript');

                const formats = ['json3', 'xml'];
                const trackUrl = stripCaptionFormat(baseUrl);

                // A format can parse successfully yet yield zero segments
                // (e.g. a valid-but-empty json3 body). Only short-circuit on a
                // non-empty result; otherwise keep trying the remaining
                // formats and only hand back the empty parse after every
                // format has had its chance.
                let emptyResult = null;
                let terminalHttpError = null;
                for (const fmt of formats) {
                    throwIfAborted(options.signal);
                    try {
                        const url = fmt === 'xml'
                            ? trackUrl
                            : `${trackUrl}${trackUrl.includes('?') ? '&' : '?'}fmt=${fmt}`;
                        const { text: content } = await extensionFetchText({
                            url,
                            signal: options.signal,
                            ...(options.credentials ? { credentials: options.credentials } : {})
                        });
                        throwIfAborted(options.signal);

                        const segments = fmt === 'json3'
                            ? this._parseJSON3(content)
                            : this._parseXML(content);
                        if (segments && segments.length > 0) {
                            return segments;
                        }
                        emptyResult = segments || [];
                        this._log(`Format ${fmt} parsed but produced no segments, trying next format`);
                    } catch (e) {
                        if (e?.name === 'AbortError') throw e;
                        const status = getTranscriptHttpStatus(e);
                        if (status === 403 || status === 404) {
                            terminalHttpError = e;
                            // Every format hits the same base URL with a
                            // different fmt param, so a 403/404 is the URL
                            // being revoked rather than the format being
                            // unsupported. Trying the next one is a second
                            // wasted round trip before the same throw.
                            this._log(`Format ${fmt} rejected with ${status}; track URL is dead, skipping remaining formats`);
                            break;
                        }
                        this._log(`Format ${fmt} failed:`, e.message);
                    }
                }

                if (terminalHttpError) throw terminalHttpError;
                if (emptyResult) return emptyResult;
                throw new Error('Failed to fetch transcript in any format');
            },

            _parseJSON3(content) {
                const data = JSON.parse(content);
                const segments = [];

                if (!data.events) throw new Error('No events in JSON3 response');

                for (const event of data.events) {
                    if (!event.segs) continue;

                    const text = event.segs
                        .map(seg => seg.utf8 || '')
                        .join('')
                        .replace(/\n/g, ' ')
                        .trim();

                    if (text) {
                        const seg = {
                            startMs: event.tStartMs || 0,
                            endMs: (event.tStartMs || 0) + (event.dDurationMs || 0),
                            text: text
                        };
                        // Preserve word-level timing from tOffsetMs
                        if (event.segs.length > 1 && event.segs.some(s => s.tOffsetMs !== undefined)) {
                            const evtStart = (event.tStartMs || 0) / 1000;
                            const evtEnd = ((event.tStartMs || 0) + (event.dDurationMs || 0)) / 1000;
                            seg.words = [];
                            for (let i = 0; i < event.segs.length; i++) {
                                const w = (event.segs[i].utf8 || '').replace(/\n/g, ' ').trim();
                                if (!w) continue;
                                const wStart = evtStart + (event.segs[i].tOffsetMs || 0) / 1000;
                                const nextOffset = (i < event.segs.length - 1 && event.segs[i+1].tOffsetMs !== undefined)
                                    ? evtStart + event.segs[i+1].tOffsetMs / 1000 : evtEnd;
                                seg.words.push({ text: w, start: wStart, end: nextOffset });
                            }
                        }
                        segments.push(seg);
                    }
                }

                return segments;
            },

            _parseXML(content) {
                const segments = [];
                const textRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;

                let match;
                while ((match = textRegex.exec(content)) !== null) {
                    const attrs = match[1];
                    const startSeconds = parseFloat((attrs.match(/\bstart="([^"]*)"/) || [])[1]) || 0;
                    const duration = parseFloat((attrs.match(/\bdur="([^"]*)"/) || [])[1]) || 0;
                    const text = this._decodeHTMLEntities(this._stripXmlTags(match[2]))
                        .trim();

                    if (text) {
                        segments.push({
                            startMs: Math.round(startSeconds * 1000),
                            endMs: Math.round((startSeconds + duration) * 1000),
                            text: text
                        });
                    }
                }

                return segments;
            },

            _stripXmlTags(value) {
                let out = '';
                let inTag = false;
                for (const ch of String(value || '')) {
                    if (ch === '<') {
                        inTag = true;
                        continue;
                    }
                    if (inTag) {
                        if (ch === '>') inTag = false;
                        continue;
                    }
                    out += ch;
                }
                return out;
            },

            _formatTranscript(segments) {
                return segments.map(s => {
                    if (this.config.includeTimestamps) {
                        const timestamp = this._formatTimestamp(s.startMs);
                        return `[${timestamp}] ${s.text}`;
                    }
                    return s.text;
                }).join('\n');
            },

            formatTranscript(segments) {
                return this._formatTranscript(Array.isArray(segments) ? segments : []);
            },

            _formatTimestamp(ms) {
                const totalSeconds = Math.floor(ms / 1000);
                const hours = Math.floor(totalSeconds / 3600);
                const minutes = Math.floor((totalSeconds % 3600) / 60);
                const seconds = totalSeconds % 60;

                if (hours > 0) {
                    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                }
                return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            },

            normalizeSegments(segments, options = {}) {
                return normalizeTranscriptSegments(segments, options);
            },

            _cachedApiKey: null,
            _cachedApiKeyAt: 0,
            _CACHE_TTL_MS: 10 * 60 * 1000,
            _getInnertubeApiKey() {
                const now = Date.now();
                if (this._cachedApiKey && (now - this._cachedApiKeyAt) < this._CACHE_TTL_MS) return this._cachedApiKey;
                if (typeof document === 'undefined') return this._cachedApiKey || null;
                const scripts = document.querySelectorAll('script');
                for (const s of scripts) {
                    const m = s.textContent.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
                    if (m) { this._cachedApiKey = m[1]; this._cachedApiKeyAt = now; return m[1]; }
                }
                return this._cachedApiKey || null;
            },

            _cachedClientVersion: null,
            _cachedClientVersionAt: 0,
            _getClientVersion() {
                const now = Date.now();
                if (this._cachedClientVersion && (now - this._cachedClientVersionAt) < this._CACHE_TTL_MS) return this._cachedClientVersion;
                if (typeof document === 'undefined') return this._cachedClientVersion || null;
                try {
                    const scripts = document.querySelectorAll('script');
                    for (const s of scripts) {
                        const text = s.textContent;
                        if (!text || !text.includes('INNERTUBE_CLIENT_VERSION')) continue;
                        const m = text.match(/"INNERTUBE_CLIENT_VERSION"\s*:\s*"(\d{1,2}\.\d{6,10}\.\d{1,2}\.\d{1,2})"/);
                        if (m) { this._cachedClientVersion = m[1]; this._cachedClientVersionAt = now; return m[1]; }
                    }
                } catch (_) {
                    // reason: script may be CSP-protected or not yet loaded; caller falls back to default
                }
                return this._cachedClientVersion || null;
            },

            _decodeHTMLEntities(text) {
                return text
                    .replace(/&#x([a-fA-F0-9]+);/g, (m, hex) => {
                        const cp = parseInt(hex, 16);
                        return Number.isInteger(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : m;
                    })
                    .replace(/&#(\d+);/g, (m, num) => {
                        const cp = Number(num);
                        return Number.isInteger(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : m;
                    })
                    .replace(/&#39;/g, "'")
                    .replace(/&apos;/g, "'")
                    .replace(/&quot;/g, '"')
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>')
                    .replace(/&amp;/g, '&');
            },

            _sanitizeFilename(name) {
                return name
                    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
                    .replace(/\s+/g, '_')
                    .replace(/^\.+/, '')
                    .substring(0, 120)
                    || 'untitled';
            },

            _downloadFile(content, filename) {
                if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof document === 'undefined') {
                    return; // unit-test context — caller handles
                }
                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                (document.body || document.documentElement).appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            },

            _log(...args) {
                if (this.config.debug && typeof console !== 'undefined') {
                    console.log('[YTKit TranscriptService]', ...args);
                }
            }
        };

        return service;
    }

    Object.assign(core, {
        CAPTION_BLOCKED_CODES,
        CAPTION_TRACK_EXPIRY_SKEW_MS,
        INNERTUBE_CLIENT_VERSION_FALLBACK,
        MOBILE_BLOCK_COOLDOWN_MS,
        MOBILE_CAPTION_CLIENTS,
        createTranscriptService,
        getTranscriptPanelElement,
        isCaptionBlockedProvenance,
        TRANSCRIPT_CLOSE_BUTTON,
        TRANSCRIPT_OPEN_BUTTON,
        normalizeTranscriptSegments,
        parseCaptionTrackExpiresAt,
        sanitizeTranscriptProvenance,
        TRANSCRIPT_PANEL_SELECTORS
    });
})();
