(() => {
    'use strict';

    // extension/features/shorts-controls/index.js
    //
    // Peeled Shorts playback & commerce controls:
    //   - stopShortsLooping: pauses an active Short at its final frame instead
    //     of looping, without breaking manual replay or shortsAutoAdvance.
    //   - hideShortsShopStickers: hides Shorts Shop overlay stickers and
    //     Shorts shopping/product cards using capture-backed selectors.

    const TRACK_LABEL = 'ytkit-stop-shorts-looping';
    const MEDIA_EVENTS = Object.freeze([
        'play',
        'playing',
        'pause',
        'seeking',
        'seeked',
        'timeupdate',
        'durationchange',
        'ratechange',
        'loadedmetadata',
        'emptied'
    ]);

    const SHORTS_SHOP_STICKER_SELECTORS = Object.freeze([
        '.ytReelMetapanelViewModelMetapanelItem:has(> :is(yt-overlay-product-sticker, yt-shorts-disclosures-view-model))',
        'ytd-shorts yt-overlay-product-sticker',
        'ytd-reel-video-renderer yt-overlay-product-sticker',
        'ytd-shorts yt-shopping-description-shelf-view-model',
        'ytd-reel-video-renderer yt-shopping-description-shelf-view-model',
        'ytd-reel-video-renderer ytd-merch-shelf-renderer',
        'ytd-reel-video-renderer ytd-product-details-renderer',
        'ytd-reel-video-renderer yt-product-card-view-model'
    ]);

    const SHORTS_ACTIVE_VIDEO_SELECTORS = Object.freeze([
        'ytd-reel-video-renderer[is-active] video',
        '#shorts-player video'
    ]);

    function readHookSelectors(hookName, fallback) {
        const entry = globalThis.YTKitCore?.getSurfaceHookSelectorEntry?.('shortsShelf', hookName);
        if (entry) {
            const combined = [
                ...(Array.isArray(entry.stable) ? entry.stable : []),
                ...(Array.isArray(entry.fallback) ? entry.fallback : [])
            ].filter(Boolean);
            if (combined.length) return combined;
        }
        return fallback;
    }

    function buildHideShortsShopStickersCss() {
        const selectors = readHookSelectors('shorts.shopStickers', SHORTS_SHOP_STICKER_SELECTORS);
        return `${selectors.join(', ')} { display: none !important; }`;
    }

    function findActiveShortsVideo(doc) {
        if (!doc?.querySelector) return null;
        const selectors = readHookSelectors('shorts.activeVideo', SHORTS_ACTIVE_VIDEO_SELECTORS);
        for (const selector of selectors) {
            const video = doc.querySelector(selector);
            if (video) return video;
        }
        return null;
    }

    function computeFinalFrameStopTime(duration, playbackRate) {
        const dur = Number(duration);
        if (!Number.isFinite(dur) || dur <= 0) return null;
        const rate = Number.isFinite(Number(playbackRate)) && Number(playbackRate) > 0
            ? Number(playbackRate)
            : 1;
        const margin = Math.min(0.1 * rate, dur / 2);
        return Math.max(0, dur - margin);
    }

    function computeReplayThreshold(duration, playbackRate, endTime) {
        const dur = Number(duration);
        if (!Number.isFinite(dur) || dur <= 0 || endTime === null) return 0;
        const rate = Number.isFinite(Number(playbackRate)) && Number(playbackRate) > 0
            ? Number(playbackRate)
            : 1;
        const stopMargin = Math.min(0.1 * rate, dur / 2);
        return Math.max(0, Math.min(endTime - 0.05, dur - Math.max(0.25, stopMargin)));
    }

    function clearTrackCues(targetTrack) {
        if (!targetTrack || typeof targetTrack.removeCue !== 'function') return;
        const existing = Array.from(targetTrack.cues || []);
        for (const existingCue of existing) {
            try { targetTrack.removeCue(existingCue); } catch (_) {
                // reason: cue may already have been detached on media reset
            }
        }
    }

    function createShortsPlaybackController(deps = {}) {
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const getPathname = typeof deps.getPathname === 'function'
            ? deps.getPathname
            : () => (typeof location !== 'undefined' ? String(location.pathname || '') : '');
        const isAutoAdvanceEnabled = typeof deps.isAutoAdvanceEnabled === 'function'
            ? deps.isAutoAdvanceEnabled
            : () => false;
        const VTTCueCtor = deps.VTTCue !== undefined
            ? deps.VTTCue
            : (typeof globalThis.VTTCue === 'function' ? globalThis.VTTCue : null);

        let active = true;
        let video = null;
        let track = null;
        let cue = null;
        let pausedAtEnd = false;

        function removeCue() {
            if (track) {
                if (cue && typeof track.removeCue === 'function') {
                    try { track.removeCue(cue); } catch (_) {
                        // reason: cue may already have been detached on media reset
                    }
                }
                clearTrackCues(track);
                track.mode = 'disabled';
            }
            track = null;
            cue = null;
        }

        function detachVideo() {
            if (video && typeof video.removeEventListener === 'function') {
                for (const type of MEDIA_EVENTS) {
                    video.removeEventListener(type, onMediaEvent);
                }
            }
            removeCue();
            video = null;
            pausedAtEnd = false;
        }

        function sync() {
            if (!active) return;
            if (!getPathname().startsWith('/shorts/') || isAutoAdvanceEnabled()) {
                detachVideo();
                return;
            }
            const currentVideo = findActiveShortsVideo(doc);
            if (currentVideo !== video) {
                detachVideo();
                video = currentVideo;
                if (video && typeof video.addEventListener === 'function') {
                    for (const type of MEDIA_EVENTS) {
                        video.addEventListener(type, onMediaEvent);
                    }
                }
            }
            if (!video) return;

            const dur = Number(video.duration);
            const rate = Number.isFinite(Number(video.playbackRate)) && Number(video.playbackRate) > 0
                ? Number(video.playbackRate)
                : 1;
            const endTime = computeFinalFrameStopTime(dur, rate);
            const replayThreshold = computeReplayThreshold(dur, rate, endTime);

            if (pausedAtEnd && !video.paused) {
                pausedAtEnd = false;
                if (endTime !== null && Number(video.currentTime) >= replayThreshold) {
                    video.currentTime = 0;
                }
            }

            if (endTime === null) {
                pausedAtEnd = false;
                removeCue();
                return;
            }

            if (typeof VTTCueCtor === 'function' && typeof video.addTextTrack === 'function') {
                if (!track) {
                    const existing = Array.from(video.textTracks || []).find((entry) => entry?.label === TRACK_LABEL);
                    track = existing || video.addTextTrack('metadata', TRACK_LABEL);
                    if (track) clearTrackCues(track);
                }
                if (track) {
                    if (track.mode !== 'hidden') track.mode = 'hidden';
                    const cueList = track.cues ? Array.from(track.cues) : null;
                    const cueAttached = Boolean(cue) && (!cueList || cueList.includes(cue));
                    if (!cueAttached) {
                        clearTrackCues(track);
                        cue = new VTTCueCtor(0, endTime, '');
                        cue.pauseOnExit = true;
                        track.addCue?.(cue);
                    } else {
                        if (cue.endTime !== endTime) cue.endTime = endTime;
                        cue.pauseOnExit = true;
                    }
                }
            }
        }

        function onMediaEvent(event) {
            if (!active || !video || (event?.target && event.target !== video)) return;
            if (!getPathname().startsWith('/shorts/') || isAutoAdvanceEnabled()) {
                detachVideo();
                return;
            }
            if (event.type === 'emptied' || event.type === 'loadedmetadata') {
                pausedAtEnd = false;
                sync();
                return;
            }
            const dur = Number(video.duration);
            const endTime = computeFinalFrameStopTime(dur, video.playbackRate);
            const replayThreshold = computeReplayThreshold(dur, video.playbackRate, endTime);

            if (event.type === 'seeking' && endTime !== null && Number(video.currentTime) < replayThreshold) {
                pausedAtEnd = false;
            } else if (event.type === 'pause' && endTime !== null && Number(video.currentTime) >= endTime - 0.05) {
                pausedAtEnd = true;
            } else if (event.type === 'timeupdate' && endTime !== null && !video.paused && !pausedAtEnd
                && Number(video.currentTime) >= endTime) {
                pausedAtEnd = true;
                video.pause?.();
                return;
            }
            sync();
        }

        return {
            sync,
            isPausedAtEnd() { return pausedAtEnd; },
            getVideo() { return video; },
            disconnect() {
                active = false;
                detachVideo();
            }
        };
    }

    function createStopShortsLoopingFeature(deps = {}) {
        const {
            PageTypes = { SHORTS: 'shorts' },
            appState = { settings: {} },
            addMutationRule = () => {},
            removeMutationRule = () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            setTimeoutFn = (fn, ms) => setTimeout(fn, ms),
            clearTimeoutFn = (id) => clearTimeout(id),
            t = (_key, fallback) => fallback
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);

        return {
            id: 'stopShortsLooping',
            name: t('feature_stopShortsLooping_name', 'Stop Shorts Looping'),
            description: t('feature_stopShortsLooping_desc', 'Pause Shorts on their final frame instead of looping, while keeping manual replay and Shorts Auto-Advance working.'),
            group: 'Content',
            icon: 'pause-circle',
            pages: [PageTypes.SHORTS],
            _controller: null,
            _syncTimer: null,
            _settingsHandler: null,

            _scheduleSync(delay = 250) {
                if (this._syncTimer) clearTimeoutFn(this._syncTimer);
                this._syncTimer = setTimeoutFn(() => {
                    this._syncTimer = null;
                    this._controller?.sync();
                }, delay);
            },

            init() {
                this.destroy();
                this._controller = createShortsPlaybackController({
                    document: deps.document,
                    getPathname: deps.getPathname,
                    VTTCue: deps.VTTCue,
                    isAutoAdvanceEnabled: () => Boolean(appState?.settings?.shortsAutoAdvance)
                });
                this._controller.sync();
                this._settingsHandler = () => this._controller?.sync();
                doc?.addEventListener?.('ytkit-settings-changed', this._settingsHandler);
                addMutationRule(this.id, () => this._scheduleSync(250));
                addNavigateRule(this.id, () => this._scheduleSync(400));
            },

            destroy() {
                if (this._syncTimer) {
                    clearTimeoutFn(this._syncTimer);
                    this._syncTimer = null;
                }
                if (this._settingsHandler) {
                    doc?.removeEventListener?.('ytkit-settings-changed', this._settingsHandler);
                    this._settingsHandler = null;
                }
                this._controller?.disconnect();
                this._controller = null;
                removeMutationRule(this.id);
                removeNavigateRule(this.id);
            }
        };
    }

    function createHideShortsShopStickersFeature(deps = {}) {
        const {
            PageTypes = { SHORTS: 'shorts' },
            injectStyle = () => ({ remove() {} }),
            t = (_key, fallback) => fallback
        } = deps;

        return {
            id: 'hideShortsShopStickers',
            name: t('feature_hideShortsShopStickers_name', 'Hide Shorts Shop Stickers'),
            description: t('feature_hideShortsShopStickers_desc', 'Hide Shop stickers, disclosure tags, and product cards overlaid on YouTube Shorts.'),
            group: 'Content',
            icon: 'eye-off',
            pages: [PageTypes.SHORTS],
            _styleElement: null,

            init() {
                this._styleElement = injectStyle(buildHideShortsShopStickersCss(), this.id, true);
            },

            destroy() {
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const api = Object.freeze({
        TRACK_LABEL,
        SHORTS_SHOP_STICKER_SELECTORS,
        SHORTS_ACTIVE_VIDEO_SELECTORS,
        buildHideShortsShopStickersCss,
        computeFinalFrameStopTime,
        createShortsPlaybackController,
        createStopShortsLoopingFeature,
        createHideShortsShopStickersFeature
    });

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.shortsControls = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
