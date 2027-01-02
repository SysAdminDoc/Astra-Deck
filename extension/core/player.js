(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.__playerCoreVersion >= 6) return;

    const DEFAULT_RETRY_DELAYS = Object.freeze([0, 150, 400, 1000, 1800, 3000]);
    const DEFAULT_EVENTS = Object.freeze(['loadedmetadata', 'canplay', 'player-state', 'navigate', 'page-data']);
    // Photosensitive Flash Protection is the sampler's user, and this is the
    // only copy of its budget: the mean cost of a sample, in ms. Measured
    // 2026-10-06 on an RTX 4070 SUPER (D3D11, headless Chromium): drawing a
    // hardware-decoded frame straight into a 2x2 canvas blocked 13 ms at
    // 1080p and 45 ms at 4K, because the whole frame is converted first. A
    // 2x2 createImageBitmap brings a sample to 3.5 ms median, but p90 is
    // 9.5 ms on 4K60 and three slow samples in a row happen within a minute
    // on both, so the budget is held over a window, not per sample. The
    // worst 20-sample mean in those runs was 7.0 ms (4K60) and 5.2 ms (1080p).
    const DEFAULT_VIDEO_FRAME_BUDGET_MS = 8;
    // The sampler switches off once the last this-many samples together cost
    // more than this-many budgets. The old 45 ms path trips after six samples.
    const VIDEO_FRAME_BUDGET_WINDOW = 30;
    // Samples land at least this far apart: every frame of 24 to 30 fps
    // video, every other frame at 50 or 60 fps. That halves the readback
    // cost on high frame rate video and still sees a 15 Hz flash.
    const MIN_VIDEO_FRAME_SAMPLE_INTERVAL_MS = 25;

    function getDefaultDocument() {
        return typeof document !== 'undefined' ? document : null;
    }

    function getDefaultWindow() {
        return typeof window !== 'undefined' ? window : globalThis;
    }

    function getMoviePlayerElement(root = getDefaultDocument()) {
        if (!root) return null;
        if (typeof root.getElementById === 'function') {
            const byId = root.getElementById('movie_player');
            if (byId) return byId;
        }
        return root.querySelector?.('#movie_player') || null;
    }

    // A Short opened from a watch page without a reload sits after the watch
    // player YouTube keeps, so on a Shorts route the first main video is the
    // hidden one. There the reel on screen comes first.
    function isShortsRoute(root) {
        const loc = root.location || (typeof location !== 'undefined' ? location : null);
        return typeof loc?.pathname === 'string' && loc.pathname.startsWith('/shorts/');
    }

    function getMainVideoElement(root = getDefaultDocument()) {
        if (!root?.querySelector) return null;
        if (isShortsRoute(root)) {
            const reel = root.querySelector('ytd-reel-video-renderer[is-active] video')
                || root.querySelector('#shorts-player video');
            if (reel) return reel;
        }
        return root.querySelector('video.html5-main-video')
            || root.querySelector('#movie_player video')
            || null;
    }

    function getPlayerProgressBar(root = getDefaultDocument()) {
        if (!root?.querySelector) return null;
        const paddedBar = root.querySelector('.ytp-progress-bar-padding .ytp-progress-bar');
        return paddedBar || root.querySelector('.ytp-progress-bar') || null;
    }

    // The native YouTube volume slider is linear in amplitude, which makes
    // most of its travel feel compressed near the quiet end. Keep the curve
    // in the shared player core so the extension and userscript use the same
    // mapping and the persisted value remains the user-facing slider position.
    const VOLUME_CURVE_MIN_DB = -40;
    const VOLUME_CURVE_DB_RANGE = 0 - VOLUME_CURVE_MIN_DB;
    // YouTube's player API reports integer percentages. This tolerance lets
    // the controller recognise the rounded echo of its own write without
    // swallowing a nearby user slider movement.
    const VOLUME_CURVE_INTERNAL_EPSILON = 0.012;

    function clampVolumeUnit(value, fallback = 0) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) return Math.min(1, Math.max(0, Number(fallback) || 0));
        return Math.min(1, Math.max(0, numeric));
    }

    function sliderToVolumeGain(position) {
        const normalized = clampVolumeUnit(position);
        if (normalized <= 0) return 0;
        const db = VOLUME_CURVE_MIN_DB + normalized * VOLUME_CURVE_DB_RANGE;
        return Math.pow(10, db / 20);
    }

    function volumeGainToSlider(gain) {
        const normalized = clampVolumeUnit(gain);
        if (normalized <= 0) return 0;
        const db = 20 * Math.log10(normalized);
        return clampVolumeUnit((db - VOLUME_CURVE_MIN_DB) / VOLUME_CURVE_DB_RANGE);
    }

    function readVideoVolume(video, fallback = 1) {
        return clampVolumeUnit(video?.volume, clampVolumeUnit(fallback, 1));
    }

    function createVolumeCurveController(options = {}) {
        const root = options.document || getDefaultDocument();
        const getVideo = options.getVideo || (() => getMainVideoElement(root));
        const getPlayer = options.getPlayer || (() => getMoviePlayerElement(root));
        const states = new WeakMap();
        let enabled = Boolean(options.enabled);

        function getState(video) {
            if (!video) return null;
            let state = states.get(video);
            if (!state) {
                state = { logical: 1, gain: 1, hasWrite: false };
                states.set(video, state);
            }
            return state;
        }

        function isOwnWrite(video, observedGain) {
            const state = video ? states.get(video) : null;
            return !!state?.hasWrite
                && Math.abs(observedGain - state.gain) <= VOLUME_CURVE_INTERNAL_EPSILON;
        }

        function setLogicalVolume(video = getVideo(), position = 1, writeOptions = {}) {
            if (!video) return { ok: false, logical: clampVolumeUnit(position, 1), gain: null };
            const logical = clampVolumeUnit(position, 1);
            const gain = enabled ? sliderToVolumeGain(logical) : logical;
            const state = getState(video);
            state.logical = logical;
            state.gain = gain;
            state.hasWrite = true;

            const player = writeOptions.player || getPlayer();
            try {
                if (typeof player?.setVolume === 'function') {
                    player.setVolume(Math.round(gain * 100));
                }
            } catch (_) {
                // reason: the optional player API may not be available yet
            }
            try {
                video.volume = gain;
            } catch (_) {
                // reason: a replaced media element can reject a late write
            }
            if (writeOptions.unmute && logical > 0) {
                try { player?.unMute?.(); } catch (_) { /* reason: optional player API can reject before initialization */ }
                try { if (video.muted) video.muted = false; } catch (_) { /* reason: replaced video can reject a late mute write */ }
            }

            const appliedGain = readVideoVolume(video, gain);
            state.gain = appliedGain;
            return { ok: true, logical, gain, appliedGain };
        }

        function readLogicalVolume(video = getVideo(), fallback = 1) {
            if (!video) return clampVolumeUnit(fallback, 1);
            const observedGain = readVideoVolume(video, fallback);
            const state = states.get(video);
            if (isOwnWrite(video, observedGain)) return state.logical;
            return observedGain;
        }

        function handleVolumeChange(video = getVideo(), changeOptions = {}) {
            if (!video) return { ok: false, logical: 1, gain: null };
            const observedGain = readVideoVolume(video);
            const state = states.get(video);
            if (isOwnWrite(video, observedGain)) {
                return { ok: true, internal: true, logical: state.logical, gain: observedGain };
            }

            // A native slider change is a logical position. Re-map that raw
            // position once; never pass the already-remapped gain back through
            // volumeBoost, which lives in the separate Web Audio graph.
            const logical = observedGain;
            if (!enabled) {
                const nextState = getState(video);
                nextState.logical = logical;
                nextState.gain = observedGain;
                nextState.hasWrite = false;
                return { ok: true, internal: false, logical, gain: observedGain };
            }
            return {
                ...setLogicalVolume(video, logical, changeOptions),
                internal: false,
                remapped: true
            };
        }

        function sync(video = getVideo(), syncOptions = {}) {
            if (!video) return { ok: false, logical: 1, gain: null };
            const observedGain = readVideoVolume(video);
            const state = states.get(video);
            const logical = isOwnWrite(video, observedGain)
                ? state.logical
                : observedGain;
            return setLogicalVolume(video, logical, syncOptions);
        }

        function setEnabled(nextValue, enableOptions = {}) {
            const nextEnabled = Boolean(nextValue);
            if (nextEnabled === enabled) return { changed: false, enabled };

            const video = getVideo();
            let logical = null;
            if (video) {
                const observedGain = readVideoVolume(video);
                const state = states.get(video);
                if (isOwnWrite(video, observedGain)) {
                    logical = state.logical;
                } else {
                    // Enabling interprets the existing linear slider position
                    // as logical. Disabling converts the current curved gain
                    // back to the equivalent linear slider position.
                    logical = nextEnabled ? observedGain : volumeGainToSlider(observedGain);
                }
            }

            enabled = nextEnabled;
            if (video && logical !== null) {
                return {
                    changed: true,
                    enabled,
                    ...setLogicalVolume(video, logical, enableOptions)
                };
            }
            return { changed: true, enabled };
        }

        return {
            isEnabled: () => enabled,
            setEnabled,
            setLogicalVolume,
            readLogicalVolume,
            handleVolumeChange,
            sync,
            sliderToGain: sliderToVolumeGain,
            gainToSlider: volumeGainToSlider
        };
    }

    function isMainVideoTarget(target, root = getDefaultDocument()) {
        const video = getMainVideoElement(root);
        if (video && target === video) return true;
        if (!target) return false;
        return !!target.classList?.contains?.('html5-main-video');
    }

    function getBufferedAhead(video, currentTime) {
        const ranges = video?.buffered;
        if (!ranges || !Number.isFinite(currentTime)) return null;
        try {
            for (let index = 0; index < ranges.length; index += 1) {
                const start = Number(ranges.start(index));
                const end = Number(ranges.end(index));
                if (Number.isFinite(start) && Number.isFinite(end)
                    && currentTime >= start - 0.25 && currentTime <= end) {
                    return Math.max(0, end - currentTime);
                }
            }
        } catch (_) {
            return null;
        }
        return null;
    }

    function getLivePlaybackMetrics(video) {
        if (!video) return null;
        const currentTime = Number(video.currentTime);
        if (!Number.isFinite(currentTime)) return null;
        let latencySeconds = null;
        try {
            const seekable = video.seekable;
            if (seekable && seekable.length > 0) {
                const liveEdge = Number(seekable.end(seekable.length - 1));
                if (Number.isFinite(liveEdge)) latencySeconds = Math.max(0, liveEdge - currentTime);
            }
        } catch (_) {
            latencySeconds = null;
        }
        const bufferSeconds = getBufferedAhead(video, currentTime);
        if (latencySeconds === null && bufferSeconds === null) return null;
        return Object.freeze({ latencySeconds, bufferSeconds });
    }

    // The watch player's own view of the live edge, checked on a live stream
    // 2026-10-26. getProgressState() carries isAtLiveHead, seekableEnd (the
    // newest segment the player knows of: equal to current at the head, a
    // segment or two short of the real edge while behind it) and ingestionTime
    // (the wall-clock second the frame on screen was captured). The <video>
    // is no help here: its seekable range ends at the media source's duration,
    // about a day past the edge. The player's methods only exist in the MAIN
    // world, so ytkit-main.js reads this and publishes it as text.
    const LIVE_EDGE_FORMAT = 'v1';
    const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;
    const MAX_LIVE_EDGE_SECONDS = 86400;
    const LIVE_EDGE_SECONDS_PATTERN = /^\d{1,5}(\.\d{1,2})?$/;

    function readLiveEdgeState(player, nowSeconds) {
        if (!player || typeof player.getProgressState !== 'function') return null;
        let data = null;
        let progress = null;
        try {
            data = typeof player.getVideoData === 'function' ? player.getVideoData() : null;
            progress = player.getProgressState();
        } catch (_) {
            return null;
        }
        if (!data || data.isLive !== true || !progress) return null;
        const current = Number(progress.current);
        const edge = Number(progress.seekableEnd);
        if (!Number.isFinite(current) || !Number.isFinite(edge)) return null;
        const ingestion = Number(progress.ingestionTime);
        const latency = ingestion > 0 && Number.isFinite(Number(nowSeconds)) ? Number(nowSeconds) - ingestion : NaN;
        return Object.freeze({
            videoId: typeof data.video_id === 'string' ? data.video_id : '',
            atHead: progress.isAtLiveHead === true,
            behindSeconds: Math.min(MAX_LIVE_EDGE_SECONDS, Math.max(0, edge - current)),
            latencySeconds: latency >= 0 && latency < MAX_LIVE_EDGE_SECONDS ? latency : null
        });
    }

    function formatLiveEdgeState(state, atMs) {
        if (!state || !VIDEO_ID_PATTERN.test(state.videoId) || !Number.isFinite(atMs)) return '';
        const latency = state.latencySeconds == null ? '' : state.latencySeconds.toFixed(2);
        return [LIVE_EDGE_FORMAT, state.videoId, state.atHead ? '1' : '0',
            state.behindSeconds.toFixed(2), latency, String(Math.round(atMs))].join('|');
    }

    /**
     * The published state for `videoId`, or null. A page script can write the
     * attribute as easily as the MAIN world can, so everything is bounded, and
     * a state for another video or older than `maxAgeMs` doesn't count.
     * `freshForMs` says how long until it stops counting.
     */
    function parseLiveEdgeState(text, { videoId, nowMs, maxAgeMs = 3000 } = {}) {
        const parts = typeof text === 'string' && text.length <= 128 ? text.split('|') : [];
        if (parts.length !== 6 || parts[0] !== LIVE_EDGE_FORMAT) return null;
        const [, id, head, behindText, latencyText, atText] = parts;
        if (!VIDEO_ID_PATTERN.test(id) || id !== videoId || (head !== '0' && head !== '1')) return null;
        if (!LIVE_EDGE_SECONDS_PATTERN.test(behindText) || !/^\d{1,16}$/.test(atText)) return null;
        if (latencyText !== '' && !LIVE_EDGE_SECONDS_PATTERN.test(latencyText)) return null;
        const behind = Number(behindText);
        const latency = latencyText === '' ? null : Number(latencyText);
        const at = Number(atText);
        if (!(behind >= 0 && behind <= MAX_LIVE_EDGE_SECONDS)) return null;
        if (latency !== null && !(latency >= 0 && latency <= MAX_LIVE_EDGE_SECONDS)) return null;
        if (!Number.isFinite(at) || !Number.isFinite(nowMs) || Math.abs(nowMs - at) > maxAgeMs) return null;
        return Object.freeze({
            videoId: id, atHead: head === '1', behindSeconds: behind, latencySeconds: latency,
            freshForMs: Math.max(0, maxAgeMs - Math.abs(nowMs - at))
        });
    }

    function toEventSet(events) {
        const list = Array.isArray(events) && events.length ? events : DEFAULT_EVENTS;
        return new Set(list);
    }

    function computeFrameLuminance(pixels) {
        if (!pixels || typeof pixels.length !== 'number' || pixels.length < 4) return null;
        let total = 0;
        let count = 0;
        for (let index = 0; index + 2 < pixels.length; index += 4) {
            total += (0.2126 * Number(pixels[index])
                + 0.7152 * Number(pixels[index + 1])
                + 0.0722 * Number(pixels[index + 2])) / 255;
            count += 1;
        }
        return count > 0 && Number.isFinite(total) ? total / count : null;
    }

    function createVideoFrameSampler(options = {}) {
        const getVideo = options.getVideo || (() => getMainVideoElement(options.document || getDefaultDocument()));
        const onFrame = typeof options.onFrame === 'function' ? options.onFrame : () => {};
        const onError = typeof options.onError === 'function' ? options.onError : () => {};
        const onUnsupported = typeof options.onUnsupported === 'function' ? options.onUnsupported : () => {};
        const onBudgetExceeded = typeof options.onBudgetExceeded === 'function' ? options.onBudgetExceeded : () => {};
        const readNow = typeof options.now === 'function'
            ? options.now
            : () => (typeof performance !== 'undefined' && typeof performance.now === 'function'
                ? performance.now()
                : Date.now());
        const budgetMs = Number.isFinite(Number(options.budgetMs))
            ? Math.max(0, Number(options.budgetMs))
            : DEFAULT_VIDEO_FRAME_BUDGET_MS;
        let active = false;
        let currentVideo = null;
        let callbackId = null;
        let generation = 0;
        let lastSampleMs = 0;
        let lastSampledAt = null;
        let recentSamples = [];
        let recentTotalMs = 0;

        function cancelPending() {
            if (callbackId === null || callbackId === undefined) return;
            try { currentVideo?.cancelVideoFrameCallback?.(callbackId); }
            catch (_) { /* reason: a replaced video may no longer own the callback */ }
            callbackId = null;
        }

        function stop() {
            active = false;
            generation += 1;
            cancelPending();
            currentVideo = null;
            lastSampleMs = 0;
            lastSampledAt = null;
            recentSamples = [];
            recentTotalMs = 0;
        }

        function requestNext(token) {
            if (!active || !currentVideo || token !== generation) return false;
            if (typeof currentVideo.requestVideoFrameCallback !== 'function') {
                active = false;
                onUnsupported(currentVideo);
                return false;
            }
            const video = currentVideo;
            try {
                callbackId = video.requestVideoFrameCallback((metadataNow, metadata) => {
                    callbackId = null;
                    if (!active || currentVideo !== video || token !== generation) return;
                    const startedAt = readNow();
                    // A skipped frame isn't a sample, so it can't water down
                    // the window's cost.
                    if (lastSampledAt !== null
                        && Number(startedAt) - lastSampledAt < MIN_VIDEO_FRAME_SAMPLE_INTERVAL_MS) {
                        requestNext(token);
                        return;
                    }
                    lastSampledAt = Number(startedAt);
                    try {
                        onFrame(video, metadataNow, metadata);
                    } catch (error) {
                        stop();
                        onError(error, video);
                        return;
                    }
                    lastSampleMs = Math.max(0, Number(readNow()) - Number(startedAt));
                    recentSamples.push(lastSampleMs);
                    recentTotalMs += lastSampleMs;
                    if (recentSamples.length > VIDEO_FRAME_BUDGET_WINDOW) recentTotalMs -= recentSamples.shift();
                    if (recentTotalMs > budgetMs * VIDEO_FRAME_BUDGET_WINDOW) {
                        // stop() clears the window, so take the mean first.
                        const meanMs = recentTotalMs / recentSamples.length;
                        stop();
                        onBudgetExceeded(meanMs, video);
                        return;
                    }
                    requestNext(token);
                });
                return true;
            } catch (error) {
                stop();
                onError(error, video);
                return false;
            }
        }

        function start(video = null) {
            stop();
            currentVideo = video || getVideo();
            if (!currentVideo) return false;
            active = true;
            return requestNext(generation);
        }

        function sync() {
            if (!active) return start();
            const nextVideo = getVideo();
            if (nextVideo !== currentVideo) return start(nextVideo);
            return true;
        }

        return {
            start,
            stop,
            sync,
            isRunning: () => active,
            getVideo: () => currentVideo,
            getLastSampleMs: () => lastSampleMs,
            getRecentSampleCount: () => recentSamples.length,
            budgetMs
        };
    }

    // Mean luminance of a video frame, read from a 2x2 copy. createImageBitmap
    // does the scaling on the GPU, and the bitmap asked for on one sample is
    // read on the next, so read() returns the previous sample's luminance
    // (null until there is one) and only one bitmap is ever in flight.
    // Without createImageBitmap it draws the video itself, the slow path the
    // sampler's budget then catches.
    function createFrameLuminanceReader(options = {}) {
        const doc = options.document || getDefaultDocument();
        const win = options.window || getDefaultWindow();
        const onError = typeof options.onError === 'function' ? options.onError : () => {};
        let context = null;
        let generation = 0;
        let pending = false;
        let ready = null;

        function readPixels(source) {
            if (!context) {
                const canvas = doc?.createElement?.('canvas');
                if (canvas) {
                    canvas.width = 2;
                    canvas.height = 2;
                    context = canvas.getContext('2d', { willReadFrequently: true });
                }
                if (!context) throw new Error('frame luminance canvas unavailable');
            }
            context.drawImage(source, 0, 0, 2, 2);
            return computeFrameLuminance(context.getImageData(0, 0, 2, 2).data);
        }

        function read(video) {
            if (!video) return null;
            if (typeof win?.createImageBitmap !== 'function') return readPixels(video);
            let luminance = null;
            if (ready) {
                const bitmap = ready;
                ready = null;
                try {
                    luminance = readPixels(bitmap);
                } finally {
                    bitmap.close?.();
                }
            }
            if (!pending) {
                const token = generation;
                pending = true;
                win.createImageBitmap(video, { resizeWidth: 2, resizeHeight: 2, resizeQuality: 'low' }).then((bitmap) => {
                    if (token !== generation) {
                        bitmap.close?.();
                        return;
                    }
                    pending = false;
                    ready = bitmap;
                }, (error) => {
                    if (token !== generation) return;
                    pending = false;
                    // The frame went away before the copy (a source swap);
                    // the next sample asks again.
                    if (error?.name === 'InvalidStateError') return;
                    onError(error);
                });
            }
            return luminance;
        }

        function reset() {
            generation += 1;
            pending = false;
            ready?.close?.();
            ready = null;
        }

        return { read, reset };
    }

    function createPlayerTaskManager(options = {}) {
        const root = options.document || getDefaultDocument();
        const win = options.window || getDefaultWindow();
        const setTimer = options.setTimeout || globalThis.setTimeout?.bind(globalThis);
        const clearTimer = options.clearTimeout || globalThis.clearTimeout?.bind(globalThis);
        const getVideo = options.getVideo || (() => getMainVideoElement(root));
        const getPlayer = options.getPlayer || (() => getMoviePlayerElement(root));
        // false: leave yt-navigate-* and yt-page-data-updated alone and let the
        // caller drive bumpRoute/notify. Any page script can dispatch those, and
        // one forged yt-navigate-start cancels every pending task; the MAIN
        // world hears navigation from the sealed bridge instead.
        const youtubeNavigation = options.youtubeNavigation !== false;
        const tasks = new Map();
        let routeToken = 0;
        let installed = false;

        function canUseTimers() {
            return typeof setTimer === 'function' && typeof clearTimer === 'function';
        }

        function cancelTimer(task) {
            if (task.timer === null || task.timer === undefined) return;
            clearTimer(task.timer);
            task.timer = null;
        }

        function nextDelay(task) {
            const delays = task.retryDelays.length ? task.retryDelays : DEFAULT_RETRY_DELAYS;
            return delays[Math.min(task.attempt, delays.length - 1)];
        }

        function shouldAutoRun(task, reason) {
            return task.events.has('*') || task.events.has(reason);
        }

        function retry(task, reason, token) {
            // An async task can reject after a route bump or destroy().
            if (token !== routeToken || task.cancelled) return;
            if (task.attempt >= task.maxAttempts) return;
            task.attempt += 1;
            const delay = nextDelay(task);
            scheduleInternal(task, reason, delay, token);
        }

        function settle(task, result, reason, token) {
            if (token !== routeToken || task.cancelled) return;
            if (result === false || result === 'retry') {
                retry(task, reason, token);
            }
        }

        function runTask(task, reason, token) {
            task.timer = null;
            if (token !== routeToken || task.cancelled) return;

            const video = getVideo();
            const player = getPlayer();
            if ((task.needsVideo && !video) || (task.needsPlayer && !player)) {
                retry(task, reason, token);
                return;
            }

            let result;
            try {
                result = task.callback({
                    id: task.id,
                    owner: task.owner,
                    reason,
                    attempt: task.attempt,
                    routeToken: token,
                    video,
                    player,
                    stale: () => token !== routeToken || task.cancelled
                });
            } catch (error) {
                task.lastError = error;
                retry(task, reason, token);
                return;
            }

            if (result && typeof result.then === 'function') {
                result.then(value => settle(task, value, reason, token))
                    .catch((error) => {
                        task.lastError = error;
                        retry(task, reason, token);
                    });
            } else {
                settle(task, result, reason, token);
            }
        }

        function scheduleInternal(task, reason, delay, token = routeToken) {
            if (!canUseTimers()) return;
            cancelTimer(task);
            const wait = Number.isFinite(Number(delay)) ? Math.max(0, Number(delay)) : 0;
            task.timer = setTimer(() => runTask(task, reason, token), wait);
        }

        function schedule(id, callback, taskOptions = {}) {
            if (!id || typeof callback !== 'function') return null;
            let task = tasks.get(id);
            if (!task) {
                task = {
                    id,
                    owner: taskOptions.owner || id,
                    callback,
                    events: toEventSet(taskOptions.events),
                    retryDelays: Array.isArray(taskOptions.retryDelays) ? taskOptions.retryDelays.slice() : DEFAULT_RETRY_DELAYS.slice(),
                    maxAttempts: Number.isFinite(Number(taskOptions.maxAttempts)) ? Math.max(1, Number(taskOptions.maxAttempts)) : DEFAULT_RETRY_DELAYS.length,
                    needsVideo: taskOptions.needsVideo !== false,
                    needsPlayer: taskOptions.needsPlayer === true,
                    timer: null,
                    attempt: 0,
                    cancelled: false,
                    lastError: null
                };
                tasks.set(id, task);
            } else {
                task.callback = callback;
                task.owner = taskOptions.owner || task.owner || id;
                task.events = toEventSet(taskOptions.events || [...task.events]);
                task.retryDelays = Array.isArray(taskOptions.retryDelays) ? taskOptions.retryDelays.slice() : task.retryDelays;
                task.maxAttempts = Number.isFinite(Number(taskOptions.maxAttempts)) ? Math.max(1, Number(taskOptions.maxAttempts)) : task.maxAttempts;
                task.needsVideo = taskOptions.needsVideo !== undefined ? taskOptions.needsVideo !== false : task.needsVideo;
                task.needsPlayer = taskOptions.needsPlayer !== undefined ? taskOptions.needsPlayer === true : task.needsPlayer;
                task.cancelled = false;
            }
            task.attempt = 0;
            scheduleInternal(task, taskOptions.reason || 'manual', taskOptions.delay || 0);
            return task;
        }

        function cancel(id) {
            const task = tasks.get(id);
            if (!task) return false;
            task.cancelled = true;
            cancelTimer(task);
            tasks.delete(id);
            return true;
        }

        function cancelOwner(owner) {
            for (const [id, task] of tasks) {
                if (task.owner === owner) cancel(id);
            }
        }

        function notify(reason = 'manual') {
            for (const task of tasks.values()) {
                if (!shouldAutoRun(task, reason)) continue;
                task.cancelled = false;
                task.attempt = 0;
                scheduleInternal(task, reason, 0);
            }
        }

        function bumpRoute(reason = 'navigate') {
            routeToken += 1;
            for (const task of tasks.values()) {
                cancelTimer(task);
                task.attempt = 0;
            }
            notify(reason);
        }

        function onMediaEvent(event) {
            if (!isMainVideoTarget(event?.target, root)) return;
            notify(event.type);
        }

        function onNavigateStart() {
            routeToken += 1;
            for (const task of tasks.values()) {
                cancelTimer(task);
                task.attempt = 0;
            }
        }

        function onVisibilityChange() {
            notify('visibility');
        }

        // Named handlers (not inline arrows) so destroy() can actually remove
        // them — otherwise each manager instance leaks these four window
        // listeners and a destroy/install cycle stacks duplicate notify pumps.
        function onNavigateFinish() { bumpRoute('navigate'); }
        function onPageDataUpdated() { notify('page-data'); }
        function onPlayerUpdated() { notify('player-state'); }
        function onPlayerStateChange() { notify('player-state'); }

        function install() {
            if (installed || !root?.addEventListener || !win?.addEventListener) return;
            installed = true;
            root.addEventListener('loadstart', onMediaEvent, true);
            root.addEventListener('loadedmetadata', onMediaEvent, true);
            root.addEventListener('canplay', onMediaEvent, true);
            root.addEventListener('playing', onMediaEvent, true);
            root.addEventListener('visibilitychange', onVisibilityChange, true);
            if (youtubeNavigation) {
                win.addEventListener('yt-navigate-start', onNavigateStart);
                win.addEventListener('yt-navigate-finish', onNavigateFinish);
                win.addEventListener('yt-page-data-updated', onPageDataUpdated);
            }
            win.addEventListener('yt-player-updated', onPlayerUpdated);
            win.addEventListener('yt-player-state-change', onPlayerStateChange);
        }

        function destroy() {
            // Cancel and bump the token too: a task still in flight holds its
            // own reference and settles through the same stale guard.
            routeToken += 1;
            for (const task of tasks.values()) {
                task.cancelled = true;
                cancelTimer(task);
            }
            tasks.clear();
            if (!installed || !root?.removeEventListener || !win?.removeEventListener) return;
            root.removeEventListener('loadstart', onMediaEvent, true);
            root.removeEventListener('loadedmetadata', onMediaEvent, true);
            root.removeEventListener('canplay', onMediaEvent, true);
            root.removeEventListener('playing', onMediaEvent, true);
            root.removeEventListener('visibilitychange', onVisibilityChange, true);
            win.removeEventListener('yt-navigate-start', onNavigateStart);
            win.removeEventListener('yt-navigate-finish', onNavigateFinish);
            win.removeEventListener('yt-page-data-updated', onPageDataUpdated);
            win.removeEventListener('yt-player-updated', onPlayerUpdated);
            win.removeEventListener('yt-player-state-change', onPlayerStateChange);
            installed = false;
        }

        function snapshot() {
            return {
                routeToken,
                tasks: [...tasks.values()].map(task => ({
                    id: task.id,
                    owner: task.owner,
                    attempt: task.attempt,
                    hasTimer: task.timer !== null && task.timer !== undefined,
                    events: [...task.events]
                }))
            };
        }

        install();
        return { schedule, cancel, cancelOwner, notify, bumpRoute, destroy, snapshot };
    }

    const volumeCurveController = core.volumeCurveController || createVolumeCurveController();
    const playerTaskManager = core.playerTaskManager || createPlayerTaskManager();

    Object.assign(core, {
        __playerCoreVersion: 6,
        createPlayerTaskManager,
        createVideoFrameSampler,
        createFrameLuminanceReader,
        videoFrameBudgetMs: DEFAULT_VIDEO_FRAME_BUDGET_MS,
        computeFrameLuminance,
        createVolumeCurveController,
        getLivePlaybackMetrics,
        readLiveEdgeState,
        formatLiveEdgeState,
        parseLiveEdgeState,
        getMainVideoElement,
        getMoviePlayerElement,
        getPlayerProgressBar,
        isMainVideoTarget,
        playerTaskManager,
        schedulePlayerTask: playerTaskManager.schedule,
        cancelPlayerTask: playerTaskManager.cancel,
        cancelPlayerTasksByOwner: playerTaskManager.cancelOwner,
        volumeCurveController,
        sliderToVolumeGain,
        volumeCurve: Object.freeze({
            minDb: VOLUME_CURVE_MIN_DB,
            sliderToGain: sliderToVolumeGain,
            gainToSlider: volumeGainToSlider,
            createController: createVolumeCurveController,
            controller: volumeCurveController
        })
    });
})();
