(() => {
    'use strict';

    // extension/features/comment-danmaku/index.js
    //
    // Comment Danmaku: the line around each timestamp link in the top
    // comments flies across the top of the picture at its moment, the way
    // Niconico and Bilibili show comments. After YouTube Danmaku
    // (greasyfork 599648, MIT; idea only, no code). The comments come from
    // the lookup Comment Timestamps on the Progress Bar already makes, so
    // turning both on costs one set of requests.

    const LANES = 4;
    const MAX_ON_SCREEN = 12;
    const LANE_HEIGHT = 28;
    const FLY_MS = 8000;
    const STILL_MS = 4000;
    // Space after a line before the next one may enter its lane.
    const GAP_PX = 48;
    // A jump bigger than this between two timeupdate events is a seek or a
    // scrub, not playback, so the lines it skipped over stay unshown.
    const MAX_STEP_S = 1.5;
    const DEFAULT_OPACITY = 80;

    function prepareStamps(stamps) {
        if (!Array.isArray(stamps)) return [];
        return stamps
            .filter((stamp) => Number.isFinite(Number(stamp?.seconds)) && Number(stamp.seconds) >= 0
                && typeof stamp.label === 'string' && stamp.label.trim())
            .map((stamp) => ({ seconds: Number(stamp.seconds), label: stamp.label.trim() }))
            .sort((a, b) => a.seconds - b.seconds);
    }

    // The lines due between two playback positions, last exclusive.
    function stampsBetween(stamps, last, now) {
        if (!(now > last) || now - last > MAX_STEP_S) return [];
        const due = [];
        for (const stamp of stamps) {
            if (stamp.seconds > now) break;
            if (stamp.seconds > last) due.push(stamp);
        }
        return due;
    }

    function readOpacity(settings) {
        const value = Number(settings?.commentDanmakuOpacity);
        if (!Number.isFinite(value)) return DEFAULT_OPACITY / 100;
        return Math.min(100, Math.max(20, value)) / 100;
    }

    function createCommentDanmakuFeature(deps = {}) {
        const {
            appState = { settings: {} },
            getStamps = () => Promise.resolve([]),
            getMainVideoElement = () => null,
            getVideoId = () => null,
            isWatchPagePath = () => false,
            isAdShowingIn = () => false,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            injectStyle = () => ({ remove() {} }),
            DebugManager = { log() {} },
            pages,
            t = (_key, fallback) => fallback
        } = deps;

        return {
            id: 'commentDanmaku',
            name: t('feature_commentDanmaku_name', 'Comment Danmaku'),
            description: t('feature_commentDanmaku_desc', 'Flies what people wrote next to each timestamp in the top comments across the top of the video at that moment. At most four rows and twelve lines at once, and it never covers the player controls.'),
            group: 'Video Player',
            icon: 'message-square',
            ...(pages ? { pages } : {}),
            _videoId: null,
            _stamps: [],
            _seq: 0,
            _video: null,
            _listeners: null,
            _layer: null,
            _items: null,
            // Video time at which each lane can take its next line.
            _lanes: null,
            _lastTime: 0,
            _navRule: null,
            _styleElement: null,
            _destroyed: false,

            _attach(video) {
                if (video === this._video) return;
                this._detach();
                this._video = video || null;
                if (!this._video) return;
                const listeners = {
                    timeupdate: () => this._onTime(),
                    seeking: () => this._clearItems(),
                    seeked: () => { this._lastTime = Number(this._video?.currentTime) || 0; },
                    pause: () => this._eachItem((item) => item.animation?.pause?.()),
                    play: () => this._eachItem((item) => item.animation?.play?.()),
                    emptied: () => this._clearItems()
                };
                for (const [type, handler] of Object.entries(listeners)) this._video.addEventListener(type, handler);
                this._listeners = listeners;
            },

            _detach() {
                if (this._video && this._listeners) {
                    for (const [type, handler] of Object.entries(this._listeners)) this._video.removeEventListener(type, handler);
                }
                this._video = null;
                this._listeners = null;
            },

            _eachItem(fn) {
                for (const item of this._items || []) fn(item);
            },

            _clearItems() {
                this._eachItem((item) => {
                    try { item.animation?.cancel?.(); } catch (_) { /* reason: a finished animation can refuse cancel */ }
                    item.el.remove();
                });
                this._items?.clear();
                this._lanes = new Array(LANES).fill(-Infinity);
                this._lastTime = Number(this._video?.currentTime) || 0;
            },

            _ensureLayer() {
                const video = this._video;
                const host = video?.closest?.('.html5-video-player') || video?.parentElement;
                if (!host) return null;
                if (this._layer?.isConnected && this._layer.parentElement === host) return this._layer;
                this._layer?.remove();
                const layer = document.createElement('div');
                layer.className = 'ytkit-danmaku-layer';
                // The same words are in the comments below, so a screen
                // reader has nothing to gain from lines flying past.
                layer.setAttribute('aria-hidden', 'true');
                host.appendChild(layer);
                this._layer = layer;
                return layer;
            },

            _onTime() {
                const video = this._video;
                if (!video || this._destroyed) return;
                const now = Number(video.currentTime) || 0;
                const last = this._lastTime;
                this._lastTime = now;
                if (!this._stamps.length || getVideoId() !== this._videoId || video.paused || isAdShowingIn(video)) return;
                for (const stamp of stampsBetween(this._stamps, last, now)) this._fly(stamp.label, now);
            },

            _fly(label, now) {
                if (this._items.size >= MAX_ON_SCREEN) return;
                const lane = this._lanes.findIndex((free) => free <= now);
                if (lane < 0) return;
                const layer = this._ensureLayer();
                if (!layer) return;
                const el = document.createElement('div');
                el.className = 'ytkit-danmaku-item';
                el.textContent = label;
                el.style.top = `${lane * LANE_HEIGHT}px`;
                layer.appendChild(el);
                if (typeof el.animate !== 'function') {
                    el.remove();
                    return;
                }
                const opacity = readOpacity(appState.settings);
                const rate = Number(this._video?.playbackRate) || 1;
                const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
                let animation;
                if (still) {
                    el.dataset.still = 'true';
                    animation = el.animate([
                        { opacity: 0 },
                        { opacity, offset: 0.1 },
                        { opacity, offset: 0.85 },
                        { opacity: 0 }
                    ], { duration: STILL_MS, fill: 'forwards' });
                    this._lanes[lane] = now + (STILL_MS / 1000) * rate;
                } else {
                    el.style.opacity = String(opacity);
                    const width = Number(layer.clientWidth) || 640;
                    const itemWidth = Number(el.offsetWidth) || label.length * 9;
                    const distance = width + itemWidth;
                    animation = el.animate([
                        { transform: 'translateX(0)' },
                        { transform: `translateX(${-distance}px)` }
                    ], { duration: FLY_MS, easing: 'linear', fill: 'forwards' });
                    this._lanes[lane] = now + (FLY_MS / 1000) * rate * Math.min(1, (itemWidth + GAP_PX) / distance);
                }
                const item = { el, animation };
                this._items.add(item);
                const done = () => {
                    el.remove();
                    this._items?.delete(item);
                };
                if (animation && 'onfinish' in animation) animation.onfinish = done;
                else done();
            },

            _sync() {
                if (this._destroyed) return;
                const videoId = isWatchPagePath() ? getVideoId() : null;
                this._attach(getMainVideoElement());
                if (videoId === this._videoId) return;
                this._videoId = videoId;
                this._stamps = [];
                this._clearItems();
                const seq = ++this._seq;
                if (!videoId) return;
                Promise.resolve()
                    .then(() => getStamps(videoId))
                    .then((stamps) => {
                        if (this._destroyed || seq !== this._seq) return;
                        this._stamps = prepareStamps(stamps);
                        this._lastTime = Number(this._video?.currentTime) || 0;
                    })
                    .catch((error) => {
                        if (this._destroyed || seq !== this._seq) return;
                        DebugManager.log('CommentDanmaku', `Comment lookup failed (${error?.response?.status || 'network'})`);
                    });
            },

            init() {
                this._destroyed = false;
                this._items = new Set();
                this._lanes = new Array(LANES).fill(-Infinity);
                this._styleElement = injectStyle(`
                    .ytkit-danmaku-layer { position: absolute; top: 12px; left: 0; right: 0; height: ${LANES * LANE_HEIGHT}px; max-height: calc(100% - 84px); overflow: hidden; pointer-events: none; z-index: 35; contain: layout paint; }
                    .ytkit-danmaku-item { position: absolute; left: 100%; white-space: nowrap; font: 600 18px/${LANE_HEIGHT}px Roboto, Arial, sans-serif; color: #fff; text-shadow: 0 0 3px #000, 0 1px 2px #000; will-change: transform; }
                    .ytkit-danmaku-item[data-still="true"] { left: 50%; transform: translateX(-50%); will-change: opacity; }
                `, this.id, true);
                this._navRule = () => this._sync();
                addNavigateRule(this.id, this._navRule);
            },

            destroy() {
                this._destroyed = true;
                this._seq += 1;
                removeNavigateRule(this.id);
                this._navRule = null;
                this._clearItems();
                this._detach();
                this._layer?.remove();
                this._layer = null;
                this._styleElement?.remove();
                this._styleElement = null;
                this._stamps = [];
                this._videoId = null;
                this._items = null;
                this._lanes = null;
            }
        };
    }

    // The danmaku's opacity, a sub-setting read as each line starts.
    function createCommentDanmakuOpacitySetting({ t = (_key, fallback) => fallback } = {}) {
        return {
            id: 'commentDanmakuOpacity',
            name: t('feature_commentDanmakuOpacity_name', 'Danmaku Opacity'),
            description: t('feature_commentDanmakuOpacity_desc', 'How solid the flying comment lines look. Lower lets more of the video show through.'),
            group: 'Video Player',
            icon: 'message-square',
            isSubFeature: true,
            parentId: 'commentDanmaku',
            type: 'range',
            min: 20,
            max: 100,
            step: 10,
            formatValue: (value) => `${value}%`,
            init() {},
            destroy() {}
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.commentDanmaku = Object.freeze({
        createCommentDanmakuFeature,
        createCommentDanmakuOpacitySetting
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            createCommentDanmakuFeature,
            createCommentDanmakuOpacitySetting,
            prepareStamps,
            stampsBetween
        };
    }
})();
