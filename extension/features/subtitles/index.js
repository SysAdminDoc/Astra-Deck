(() => {
    'use strict';

    // extension/features/subtitles/index.js
    //
    // v4.13.0 first feature peel from the 43k-line ytkit.js monolith.
    // Owns the YouTube caption-styling override layer and the optional
    // second-track renderer driven by these settings-schema keys (category
    // `subtitles` in the v4.6.0 schema):
    //
    //   subtitleStyling          (boolean)  master toggle
    //   subStyleFontSize         (number)   50-300 %
    //   subStyleFontFamily       (string)   default | sans | serif | mono | YouTube Sans
    //   subStyleColor            (string)   #rrggbb foreground
    //   subStyleBgOpacity        (number)   0-100 %
    //   subStyleBgColor          (string)   #rrggbb background
    //   subStyleBottomOffset     (number)   % from viewport bottom
    //   subStyleTextShadow       (boolean)  drop shadow on/off
    //   dualLanguageSubtitles    (boolean)  second caption track toggle
    //   dualSubtitleLanguage     (string)   second caption language
    //
    // The styling helper remains byte-identical to the existing inline
    // implementation, while the dual-language runtime owns timed-text
    // fetching, cue timing, and player overlay cleanup for both vehicles.

    const FONT_FAMILY_MAP = Object.freeze({
        default: '',
        sans:    'Roboto, sans-serif',
        serif:   'Georgia, serif',
        mono:    'Menlo, Consolas, monospace',
        'YouTube Sans': '"YouTube Sans", Roboto, sans-serif'
    });

    function clamp(value, min, max) {
        const n = Number(value);
        if (!Number.isFinite(n)) return min;
        return Math.max(min, Math.min(max, n));
    }

    function normaliseHex(input, fallback) {
        if (typeof input !== 'string') return fallback;
        const trimmed = input.trim();
        // Accept #RGB / #RRGGBB; reject anything else (defensive — the
        // popup picker only emits #RRGGBB but a corrupted import could
        // ship a malformed value through chrome.storage).
        if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
        if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
            const r = trimmed[1];
            const g = trimmed[2];
            const b = trimmed[3];
            return ('#' + r + r + g + g + b + b).toLowerCase();
        }
        return fallback;
    }

    function hexToRgb(hex) {
        const safe = normaliseHex(hex, '#000000');
        return {
            r: parseInt(safe.slice(1, 3), 16),
            g: parseInt(safe.slice(3, 5), 16),
            b: parseInt(safe.slice(5, 7), 16)
        };
    }

    // Pure: same input → same CSS string. The CSS shape is preserved
    // byte-for-byte against the previous inline ytkit.js implementation
    // so existing visual regressions stay quiet.
    function buildSubtitleCss(settings) {
        const s = settings || {};
        const sizePct = clamp(s.subStyleFontSize || 100, 50, 300);
        const familyKey = s.subStyleFontFamily;
        const fam = FONT_FAMILY_MAP[familyKey] || '';
        const bgOpacity = clamp(s.subStyleBgOpacity ?? 75, 0, 100) / 100;
        const bgRgb = hexToRgb(s.subStyleBgColor || '#000000');
        const bgRgba = 'rgba(' + bgRgb.r + ', ' + bgRgb.g + ', ' + bgRgb.b + ', ' + bgOpacity + ')';
        const bottom = clamp(s.subStyleBottomOffset ?? 10, 0, 90);
        const shadow = s.subStyleTextShadow !== false
            ? '2px 2px 4px rgba(0,0,0,0.9)'
            : 'none';
        const colorHex = normaliseHex(s.subStyleColor, '#ffffff') || '#ffffff';
        // A track whose creator set its own colors or placement keeps them.
        // CREATOR_CAPTIONS_ATTR is on <html> while one is showing.
        const keep = s.subStyleKeepCreatorStyles !== false ? `html:not([${CREATOR_CAPTIONS_ATTR}]) ` : '';
        return `
                    .ytp-caption-segment {
                        font-size: ${sizePct}% !important;
                        ${fam ? `font-family: ${fam} !important;` : ''}
                        padding: 2px 6px !important;
                    }
                    ${keep}.ytp-caption-segment {
                        color: ${colorHex} !important;
                        background: ${bgRgba} !important;
                        text-shadow: ${shadow} !important;
                    }
                    ${keep}.caption-window, ${keep}.ytp-caption-window-container {
                        bottom: ${bottom}% !important;
                    }
                `;
    }

    const WATCH_CAPTION_STYLES_ATTR = 'data-ytkit-watch-caption-styles';
    const CAPTION_STYLED_ATTR = 'data-ytkit-caption-styled';
    const CREATOR_CAPTIONS_ATTR = 'data-ytkit-creator-captions';

    // ytkit-main.js reads YouTube's own caption download and publishes
    // `videoId|yes` when it carries the creator's colors or placement. This
    // puts CREATOR_CAPTIONS_ATTR on <html> while that's true of the open video.
    function createCreatorCaptionWatcher(options = {}) {
        const doc = options.document || (typeof document !== 'undefined' ? document : null);
        const getVideoId = typeof options.getVideoId === 'function' ? options.getVideoId : () => '';
        const publish = typeof options.publishBridgeAttribute === 'function' ? options.publishBridgeAttribute : () => {};
        const clear = typeof options.clearBridgeAttribute === 'function' ? options.clearBridgeAttribute : () => {};
        const addNavigateRule = typeof options.addNavigateRule === 'function' ? options.addNavigateRule : () => {};
        const removeNavigateRule = typeof options.removeNavigateRule === 'function' ? options.removeNavigateRule : () => {};
        const Observer = options.MutationObserver
            || (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
        let observer = null;
        let running = false;
        const root = () => doc?.documentElement || null;
        const update = () => {
            const html = root();
            if (!running || !html) return;
            const videoId = String(getVideoId() || '');
            const styled = Boolean(videoId) && html.getAttribute?.(CAPTION_STYLED_ATTR) === `${videoId}|yes`;
            if (styled) html.setAttribute?.(CREATOR_CAPTIONS_ATTR, '');
            else html.removeAttribute?.(CREATOR_CAPTIONS_ATTR);
        };
        return {
            start() {
                if (running || !root()) return;
                running = true;
                if (Observer) {
                    observer = new Observer(update);
                    observer.observe(root(), { attributes: true, attributeFilter: [CAPTION_STYLED_ATTR] });
                }
                addNavigateRule('subtitleStylingCreatorCaptions', update);
                publish(WATCH_CAPTION_STYLES_ATTR, 'on');
                update();
            },
            update,
            stop() {
                if (!running) return;
                running = false;
                observer?.disconnect?.();
                observer = null;
                removeNavigateRule('subtitleStylingCreatorCaptions');
                clear(WATCH_CAPTION_STYLES_ATTR);
                root()?.removeAttribute?.(CREATOR_CAPTIONS_ATTR);
            }
        };
    }

    function normaliseLanguageCode(value) {
        return String(value || '')
            .trim()
            .replace(/_/g, '-')
            .toLowerCase();
    }

    function getCaptionTrackLanguage(track) {
        return normaliseLanguageCode(track?.languageCode || '');
    }

    function languageCodesMatch(left, right) {
        const a = normaliseLanguageCode(left);
        const b = normaliseLanguageCode(right);
        if (!a || !b) return false;
        if (a === b) return true;
        const baseA = a.split('-')[0];
        const baseB = b.split('-')[0];
        return Boolean(baseA) && baseA === baseB;
    }

    function parsePreferredLanguageList(preferredLanguage = '') {
        const rawItems = Array.isArray(preferredLanguage)
            ? preferredLanguage.flatMap((entry) => String(entry || '').split(','))
            : String(preferredLanguage || '').split(',');
        const seen = new Set();
        const languages = [];
        for (const item of rawItems) {
            const code = normaliseLanguageCode(item);
            if (!code || code === 'auto' || seen.has(code)) continue;
            seen.add(code);
            languages.push(code);
        }
        return languages;
    }

    function isAutoGeneratedCaptionTrack(track) {
        if (!track || typeof track !== 'object') return false;
        if (track.isAutoGenerated === true) return true;
        const kind = String(track.kind || '').trim().toLowerCase();
        if (kind === 'asr') return true;
        const vssId = String(track.vssId || track.vss_id || '').trim().toLowerCase();
        return vssId.startsWith('a.');
    }

    function isSameCaptionTrack(left, right) {
        if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
        if (left === right) return true;
        const leftVss = String(left.vssId || left.vss_id || '').trim().toLowerCase();
        const rightVss = String(right.vssId || right.vss_id || '').trim().toLowerCase();
        if (leftVss && rightVss) return leftVss === rightVss;
        const leftLang = getCaptionTrackLanguage(left);
        const rightLang = getCaptionTrackLanguage(right);
        return Boolean(leftLang)
            && leftLang === rightLang
            && isAutoGeneratedCaptionTrack(left) === isAutoGeneratedCaptionTrack(right);
    }

    function pickTrackFromPool(pool, preferredList) {
        if (pool.length === 0) return null;
        for (let i = 0; i < preferredList.length; i += 1) {
            const preferred = preferredList[i];
            const exact = pool.find((track) => getCaptionTrackLanguage(track) === preferred);
            if (exact) return exact;

            const base = preferred.split('-')[0];
            if (!base) continue;

            // Before falling back to an arbitrary regional variant of the same
            // primary subtag, check whether a later preference explicitly names
            // an available variant sharing that primary subtag (e.g. zh-TW, zh-HK).
            for (let j = i + 1; j < preferredList.length; j += 1) {
                const candidate = preferredList[j];
                if (candidate.split('-')[0] !== base) continue;
                const laterExact = pool.find((track) => getCaptionTrackLanguage(track) === candidate);
                if (laterExact) return laterExact;
            }

            const baseMatch = pool.find((track) => languageCodesMatch(getCaptionTrackLanguage(track), preferred));
            if (baseMatch) return baseMatch;
        }
        return null;
    }

    function pickPreferredCaptionTrack(tracks, preferredLanguage = '') {
        if (!Array.isArray(tracks) || tracks.length === 0) return null;
        const preferredList = parsePreferredLanguageList(preferredLanguage);
        if (preferredList.length === 0) return null;
        const available = tracks.filter((track) => track && typeof track === 'object');
        if (available.length === 0) return null;

        const manualTracks = available.filter((track) => !isAutoGeneratedCaptionTrack(track));
        const manualMatch = pickTrackFromPool(manualTracks, preferredList);
        if (manualMatch) return manualMatch;

        const asrTracks = available.filter((track) => isAutoGeneratedCaptionTrack(track));
        return pickTrackFromPool(asrTracks, preferredList);
    }

    function pickSecondaryCaptionTrack(tracks, preferredLanguage = 'auto', primaryLanguage = '') {
        if (!Array.isArray(tracks) || tracks.length === 0) return null;
        const available = tracks.filter((track) => track && typeof track === 'object');
        if (available.length === 0) return null;

        const preferred = normaliseLanguageCode(preferredLanguage);
        if (preferred && preferred !== 'auto') {
            return available.find((track) => getCaptionTrackLanguage(track) === preferred)
                || available.find((track) => languageCodesMatch(getCaptionTrackLanguage(track), preferred))
                || null;
        }

        const primary = normaliseLanguageCode(primaryLanguage);
        return available.find((track) => {
            const language = getCaptionTrackLanguage(track);
            return language && (!primary || !languageCodesMatch(language, primary));
        }) || null;
    }

    function appendTimedTextFormat(baseUrl, format = 'json3') {
        const source = String(baseUrl || '').trim();
        if (!source) return '';
        if (/[?&]fmt=/.test(source)) return source.replace(/([?&]fmt=)[^&]*/i, `$1${format}`);
        return source + (source.includes('?') ? '&' : '?') + `fmt=${format}`;
    }

    function parseJson3Cues(payload) {
        const events = Array.isArray(payload?.events) ? payload.events : [];
        const cues = [];
        for (const event of events) {
            if (!event || !Array.isArray(event.segs)) continue;
            const text = event.segs
                .map((segment) => String(segment?.utf8 ?? ''))
                .join('')
                .replace(/\r\n?/g, '\n')
                .trim();
            if (!text) continue;

            const startMs = Number(event.tStartMs ?? 0);
            if (!Number.isFinite(startMs) || startMs < 0) continue;
            const durationMs = Number(event.dDurationMs);
            const endMs = Number.isFinite(durationMs) && durationMs >= 0
                ? startMs + durationMs
                : null;
            cues.push({
                start: startMs / 1000,
                end: endMs == null ? null : endMs / 1000,
                text
            });
        }
        return cues.sort((left, right) => left.start - right.start);
    }

    function findActiveCaptionCue(cues, currentTime) {
        if (!Array.isArray(cues) || cues.length === 0) return null;
        const time = Number(currentTime);
        if (!Number.isFinite(time) || time < 0) return null;

        let low = 0;
        let high = cues.length - 1;
        let candidate = -1;
        while (low <= high) {
            const middle = Math.floor((low + high) / 2);
            if (Number(cues[middle]?.start) <= time) {
                candidate = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }
        if (candidate < 0) return null;

        const cue = cues[candidate];
        const nextStart = Number(cues[candidate + 1]?.start);
        const end = Number(cue.end);
        const effectiveEnd = Number.isFinite(end) && end > cue.start
            ? end
            : (Number.isFinite(nextStart) && nextStart > cue.start ? nextStart : Infinity);
        return time < effectiveEnd ? cue : null;
    }

    function getCaptionTrackLabel(track) {
        const label = track?.name?.simpleText
            || track?.name?.runs?.map((run) => run?.text || '').join('')
            || track?.languageName?.simpleText
            || track?.languageCode;
        return String(label || '').trim();
    }

    // Asked of, and answered by, the caption bridge in ytkit-main.js.
    const WANT_CAPTION_TRACK_ATTR = 'data-ytkit-want-caption-track';
    const CAPTION_TRACK_ATTR = 'data-ytkit-caption-track';
    // Set on <html> while Selectable Second Subtitles is on.
    const DUAL_SELECTABLE_ATTR = 'data-ytkit-dual-selectable';

    // Dual Subtitles and Caption Study Mode both ask for the on-screen track,
    // so the request stays up until the last of them stops.
    const captionTrackWanters = new Set();
    function wantCaptionTrack(owner, publish) {
        captionTrackWanters.add(owner);
        publish(WANT_CAPTION_TRACK_ATTR, 'on');
    }
    function releaseCaptionTrack(owner, clear) {
        captionTrackWanters.delete(owner);
        if (captionTrackWanters.size === 0) clear(WANT_CAPTION_TRACK_ATTR);
    }

    // `videoId|language` from ytkit-main.js, for the video on screen only.
    function publishedCaptionLanguage(doc, videoId) {
        const published = String(doc?.documentElement?.getAttribute?.(CAPTION_TRACK_ATTR) || '');
        const split = published.indexOf('|');
        const current = String(videoId || '');
        return split > 0 && current && published.slice(0, split) === current ? published.slice(split + 1) : '';
    }

    function createDualLanguageSubtitlesRuntime(options = {}) {
        const doc = options.document || (typeof document !== 'undefined' ? document : null);
        const win = options.window || (typeof window !== 'undefined' ? window : null);
        const appState = options.appState || { settings: {} };
        const addNavigateRule = typeof options.addNavigateRule === 'function'
            ? options.addNavigateRule
            : () => {};
        const removeNavigateRule = typeof options.removeNavigateRule === 'function'
            ? options.removeNavigateRule
            : () => {};
        const injectStyle = typeof options.injectStyle === 'function'
            ? options.injectStyle
            : () => ({ remove() {} });
        const getVideoId = typeof options.getVideoId === 'function'
            ? options.getVideoId
            : () => '';
        const getMainVideoElement = typeof options.getMainVideoElement === 'function'
            ? options.getMainVideoElement
            : () => doc?.querySelector?.('#movie_player video, video') || null;
        // Seconds the viewer moved the captions, later is positive.
        const getCaptionOffset = typeof options.getCaptionOffset === 'function'
            ? options.getCaptionOffset
            : () => 0;
        const getPlayerResponseGlobal = typeof options.getPlayerResponseGlobal === 'function'
            ? options.getPlayerResponseGlobal
            : () => null;
        // The page's own data describes only the video the tab first loaded,
        // so a video reached by clicking gets its tracks from here.
        const getCaptionTracks = typeof options.getCaptionTracks === 'function'
            ? options.getCaptionTracks
            : null;
        const publishBridgeAttribute = typeof options.publishBridgeAttribute === 'function'
            ? options.publishBridgeAttribute
            : () => {};
        const clearBridgeAttribute = typeof options.clearBridgeAttribute === 'function'
            ? options.clearBridgeAttribute
            : () => {};
        const extensionFetchJson = typeof options.extensionFetchJson === 'function'
            ? options.extensionFetchJson
            : null;
        const fetchCaptionTrack = typeof options.fetchCaptionTrack === 'function'
            ? options.fetchCaptionTrack
            : async (track, _tracks, fetchOptions = {}) => {
                if (!extensionFetchJson || !track?.baseUrl) return { cues: null, track };
                const result = await extensionFetchJson({
                    url: appendTimedTextFormat(track.baseUrl, 'json3'),
                    signal: fetchOptions.signal
                });
                return {
                    cues: parseJson3Cues(result?.data),
                    source: 'api',
                    track
                };
            };
        const translate = typeof options.t === 'function' ? options.t : null;
        const t = (key, fallback) => {
            try {
                const translated = translate?.(key, fallback);
                return translated || fallback || key;
            } catch (_) {
                // reason: accessibility copy must never prevent subtitle render
                return fallback || key;
            }
        };
        const setTimer = typeof options.setTimeout === 'function'
            ? options.setTimeout
            : (fn, delay) => setTimeout(fn, delay);
        const clearTimer = typeof options.clearTimeout === 'function'
            ? options.clearTimeout
            : (timer) => clearTimeout(timer);

        return {
            id: 'dualLanguageSubtitles',
            _started: false,
            _styleEl: null,
            _overlay: null,
            _textEl: null,
            _video: null,
            _timeHandler: null,
            _resizeHandler: null,
            _loadTimer: null,
            _loadController: null,
            _loadToken: 0,
            _retryCount: 0,
            _loadedPrimary: '',
            _cues: [],
            _lastCueKey: '',
            _navRule: null,

            _settings() {
                return appState?.settings && typeof appState.settings === 'object'
                    ? appState.settings
                    : {};
            },

            // The language the viewer is ALREADY reading on screen. "Auto"
            // secondary selection has to avoid that track, and comparing the
            // browser locale instead let the overlay duplicate the native
            // captions whenever the two differed.
            _activeCaptionLanguage() {
                try {
                    const player = doc?.querySelector?.('#movie_player');
                    const option = player?.getOption?.('captions', 'track');
                    const code = option?.languageCode || option?.vss_id || '';
                    if (code) return String(code).replace(/^\.?a?\./, '');
                } catch (_) {
                    // reason: the captions module is absent until the player loads
                }
                // An extension can't see the player's methods, so ytkit-main.js
                // publishes `videoId|language` for the video it's showing.
                return publishedCaptionLanguage(doc, getVideoId?.());
            },

            // What's on screen comes first: a preferred transcript language
            // checked before it made "auto" avoid that language instead and
            // show the on-screen track a second time.
            _primaryLanguage() {
                const active = this._activeCaptionLanguage();
                if (active) return active;
                const preferred = this._settings().transcriptPreferredLanguage;
                if (preferred && preferred !== 'auto') return parsePreferredLanguageList(preferred)[0] || '';
                return win?.navigator?.language
                    || (typeof navigator !== 'undefined' ? navigator.language : '');
            },

            // The viewer picked another caption track, or the page published
            // it after the first load: "auto" picks its second track again.
            _checkPrimaryLanguage() {
                if (this._loadTimer || this._loadController) return;
                if ((this._settings().dualSubtitleLanguage || 'auto') !== 'auto') return;
                const active = normaliseLanguageCode(this._activeCaptionLanguage());
                if (!active || active === this._loadedPrimary) return;
                this._loadToken += 1;
                this._retryCount = 0;
                this._loadedPrimary = active;
                this._cues = [];
                this._removeOverlay();
                // The video stays attached: a reload that finds no second
                // track still has to notice the viewer's next switch.
                this._scheduleLoad(450);
            },

            _playerResponse() {
                // Off a watch route there is no current video id, so the
                // id-mismatch guard below could not fire and the PREVIOUS watch
                // page's response was accepted — one wasted timed-text fetch and
                // an invisible overlay mount per navigation.
                if (!String(getVideoId?.() || '')) return null;
                const pageData = doc?.querySelector?.('ytd-watch-flexy');
                const pageResponse = pageData?.__data?.playerResponse || pageData?.playerResponse;
                const currentVideoId = String(getVideoId?.() || '');
                const pageVideoId = String(pageResponse?.videoDetails?.videoId || '');
                if (pageResponse && pageVideoId === currentVideoId) return pageResponse;
                const globalResponse = getPlayerResponseGlobal();
                const responseVideoId = String(globalResponse?.videoDetails?.videoId || '');
                return globalResponse && responseVideoId === currentVideoId
                    ? globalResponse
                    : null;
            },

            _captionTracks() {
                return this._playerResponse()?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
            },

            _scheduleLoad(delay = 500) {
                if (!this._started) return;
                if (this._loadTimer) clearTimer(this._loadTimer);
                this._loadTimer = setTimer(() => {
                    this._loadTimer = null;
                    this._load();
                }, delay);
            },

            _removeOverlay() {
                this._overlay?.remove?.();
                this._overlay = null;
                this._textEl = null;
                this._lastCueKey = '';
            },

            _detachVideo() {
                if (this._video && this._timeHandler) {
                    this._video.removeEventListener?.('timeupdate', this._timeHandler);
                    this._video.removeEventListener?.('seeking', this._timeHandler);
                    this._video.removeEventListener?.('seeked', this._timeHandler);
                    this._video.removeEventListener?.('loadedmetadata', this._timeHandler);
                    this._video.removeEventListener?.('durationchange', this._timeHandler);
                }
                if (this._resizeHandler && win?.removeEventListener) {
                    win.removeEventListener('resize', this._resizeHandler);
                }
                this._video = null;
                this._timeHandler = null;
                this._resizeHandler = null;
            },

            _attachVideo() {
                let video = null;
                try { video = getMainVideoElement(); } catch (_) { video = null; }
                if (!video?.addEventListener) return false;
                if (this._video === video) return true;
                this._detachVideo();
                this._video = video;
                this._timeHandler = () => {
                    this._checkPrimaryLanguage();
                    if (this._video) this._renderCue();
                };
                for (const eventName of ['timeupdate', 'seeking', 'seeked', 'loadedmetadata', 'durationchange']) {
                    video.addEventListener(eventName, this._timeHandler);
                }
                this._resizeHandler = () => this._positionOverlay();
                win?.addEventListener?.('resize', this._resizeHandler);
                return true;
            },

            _positionOverlay() {
                const overlay = this._overlay;
                const player = doc?.querySelector?.('#movie_player');
                if (!overlay || !player?.getBoundingClientRect) return;
                let playerRect;
                try { playerRect = player.getBoundingClientRect(); } catch (_) { return; }
                const native = player.querySelector?.(
                    '.ytp-caption-window-container, .caption-window, .ytp-caption-window'
                );
                let nativeRect = null;
                try {
                    nativeRect = native?.getBoundingClientRect?.() || null;
                } catch (_) { nativeRect = null; }
                const nativeVisible = !!nativeRect
                    && nativeRect.width > 0
                    && nativeRect.height > 0
                    && native?.getAttribute?.('aria-hidden') !== 'true';
                if (nativeVisible) {
                    const top = Math.max(0, Math.round(nativeRect.bottom - playerRect.top + 8));
                    overlay.style.top = `${top}px`;
                    overlay.style.bottom = 'auto';
                    overlay.dataset.position = 'below-native';
                } else {
                    overlay.style.top = 'auto';
                    overlay.style.bottom = '8%';
                    overlay.dataset.position = 'player-bottom-fallback';
                }
            },

            _renderCue() {
                if (!this._overlay || !this._video) return;
                const cue = findActiveCaptionCue(this._cues, this._video.currentTime - getCaptionOffset());
                const cueKey = cue ? `${cue.start}|${cue.end}|${cue.text}` : '';
                if (cueKey !== this._lastCueKey) {
                    this._lastCueKey = cueKey;
                    // Only a new line replaces the text, so a selection
                    // survives while the same line is up.
                    (this._textEl || this._overlay).textContent = cue?.text || '';
                    this._overlay.hidden = !cue;
                }
                if (cue) this._positionOverlay();
            },

            _mountOverlay(track) {
                const player = doc?.querySelector?.('#movie_player');
                if (!player || !doc?.createElement) return false;
                this._removeOverlay();
                const overlay = doc.createElement('div');
                overlay.className = 'ytkit-dual-subtitles-layer';
                overlay.hidden = true;
                overlay.setAttribute('role', 'status');
                overlay.setAttribute('aria-live', 'off');
                overlay.setAttribute('aria-atomic', 'true');
                overlay.setAttribute('aria-label', t('dualSubtitleTrackAria', 'Secondary subtitles'));
                const language = getCaptionTrackLanguage(track);
                if (language) overlay.dataset.language = language;
                // The text sits in its own inline span, so with Selectable
                // Second Subtitles on only the words take the pointer and the
                // rest of the box still lets clicks through to the player.
                const text = doc.createElement('span');
                text.className = 'ytkit-dual-subtitles-text';
                const keepFromPlayer = (event) => {
                    if (doc.documentElement?.hasAttribute?.(DUAL_SELECTABLE_ATTR)) event.stopPropagation?.();
                };
                for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick']) {
                    text.addEventListener?.(type, keepFromPlayer);
                }
                overlay.appendChild(text);
                player.appendChild(overlay);
                this._overlay = overlay;
                this._textEl = text;
                this._positionOverlay();
                return true;
            },

            async _load() {
                if (!this._started) return;
                this._loadController?.abort();
                const controller = new AbortController();
                this._loadController = controller;
                const token = ++this._loadToken;
                const videoId = String(getVideoId?.() || '');
                let tracks = this._captionTracks();
                // A list that came back, even an empty one, is the answer; asking
                // again would only fetch it again.
                let listed = false;
                if ((!Array.isArray(tracks) || tracks.length === 0) && getCaptionTracks && videoId) {
                    try {
                        tracks = await getCaptionTracks(videoId, { signal: controller.signal });
                        listed = Array.isArray(tracks);
                    } catch (_) {
                        // reason: no track list is the same as a video without captions
                        tracks = [];
                    }
                    if (!this._started || token !== this._loadToken || controller.signal.aborted
                        || String(getVideoId?.() || '') !== videoId) {
                        if (this._loadController === controller) this._loadController = null;
                        return;
                    }
                }
                if (!Array.isArray(tracks) || tracks.length === 0) {
                    if (this._loadController === controller) this._loadController = null;
                    this._removeOverlay();
                    if (!listed && this._retryCount < 6) {
                        this._retryCount += 1;
                        this._scheduleLoad(700);
                    }
                    return;
                }

                const settings = this._settings();
                this._loadedPrimary = normaliseLanguageCode(this._activeCaptionLanguage());
                const track = pickSecondaryCaptionTrack(
                    tracks,
                    settings.dualSubtitleLanguage || 'auto',
                    this._primaryLanguage()
                );
                if (!track) {
                    if (this._loadController === controller) this._loadController = null;
                    this._removeOverlay();
                    return;
                }

                let result;
                try {
                    result = await fetchCaptionTrack(track, tracks, { signal: controller.signal });
                } catch (_) {
                    // reason: a missing/expired timed-text track is a normal
                    // unavailable-caption state, not a feature crash.
                    result = null;
                }
                if (!this._started || token !== this._loadToken || controller.signal.aborted
                    || String(getVideoId?.() || '') !== videoId) {
                    if (this._loadController === controller) this._loadController = null;
                    return;
                }
                const cues = Array.isArray(result?.cues)
                    ? result.cues.filter((cue) => cue && typeof cue.text === 'string' && cue.text.trim())
                    : [];
                if (cues.length === 0) {
                    if (this._loadController === controller) this._loadController = null;
                    this._removeOverlay();
                    return;
                }

                this._cues = cues;
                // Mount/attach failures used to re-schedule WITHOUT incrementing
                // the retry count, so a page that resolved tracks but never
                // produced a player node looped every 700ms forever. Only a
                // fully successful render clears the budget.
                if (!this._mountOverlay(result?.track || track) || !this._attachVideo()) {
                    if (this._loadController === controller) this._loadController = null;
                    this._removeOverlay();
                    if (this._retryCount < 6) {
                        this._retryCount += 1;
                        this._scheduleLoad(700);
                    }
                    return;
                }
                this._retryCount = 0;
                this._renderCue();
                if (this._loadController === controller) this._loadController = null;
            },

            _resetForNavigation() {
                this._loadController?.abort();
                this._loadController = null;
                this._loadToken += 1;
                this._retryCount = 0;
                this._loadedPrimary = '';
                this._cues = [];
                this._removeOverlay();
                this._detachVideo();
                this._scheduleLoad(450);
            },

            reload() {
                if (this._started) this._resetForNavigation();
            },

            _ensureStyles() {
                if (this._styleEl || typeof injectStyle !== 'function') return;
                this._styleEl = injectStyle(`
                    #movie_player .ytkit-dual-subtitles-layer {
                        position: absolute;
                        left: 50%;
                        bottom: 8%;
                        z-index: 4;
                        width: min(90%, 960px);
                        box-sizing: border-box;
                        padding: 4px 12px;
                        transform: translateX(-50%);
                        color: #f8fafc;
                        background: rgba(0, 0, 0, .72);
                        border-radius: 4px;
                        font: 600 clamp(14px, 2.1vw, 26px)/1.28 Roboto, Arial, sans-serif;
                        text-align: center;
                        text-shadow: 0 1px 3px rgba(0, 0, 0, .95);
                        unicode-bidi: plaintext;
                        pointer-events: none;
                        user-select: none;
                    }
                    #movie_player .ytkit-dual-subtitles-layer[hidden] { display: none !important; }
                    html[${DUAL_SELECTABLE_ATTR}] #movie_player .ytkit-dual-subtitles-text {
                        pointer-events: auto;
                        -webkit-user-select: text;
                        user-select: text;
                        cursor: text;
                    }
                    html:not([dark]) #movie_player .ytkit-dual-subtitles-layer {
                        color: #111827;
                        background: rgba(255, 255, 255, .88);
                        text-shadow: 0 1px 2px rgba(255, 255, 255, .85);
                    }
                    @media (forced-colors: active) {
                        #movie_player .ytkit-dual-subtitles-layer {
                            color: CanvasText;
                            background: Canvas;
                            border: 1px solid CanvasText;
                            text-shadow: none;
                        }
                    }
                `, 'dualLanguageSubtitles', true);
            },

            init() {
                if (this._started || !doc) return;
                this._started = true;
                this._ensureStyles();
                wantCaptionTrack(this.id, publishBridgeAttribute);
                this._navRule = () => this._resetForNavigation();
                addNavigateRule(this.id, this._navRule);
                // Core navigation invokes a newly registered rule once. The
                // guard also keeps the factory usable with a minimal test or
                // userscript navigation shim that only stores the callback.
                if (!this._loadTimer) this._resetForNavigation();
            },

            destroy() {
                this._started = false;
                this._loadController?.abort();
                this._loadController = null;
                this._loadToken += 1;
                if (this._loadTimer) clearTimer(this._loadTimer);
                this._loadTimer = null;
                removeNavigateRule(this.id);
                this._navRule = null;
                releaseCaptionTrack(this.id, clearBridgeAttribute);
                this._removeOverlay();
                this._detachVideo();
                this._cues = [];
                this._loadedPrimary = '';
                this._styleEl?.remove?.();
                this._styleEl = null;
            }
        };
    }

    // ── Caption Study Mode ──
    // The idea comes from asbplayer by killergerbah (https://github.com/killergerbah/asbplayer) and Language Reactor.
    // Pauses at the end of each caption line. Lines come from the track on
    // screen: written tracks by their cue times, auto-generated ones from
    // their word timings, since an auto-generated cue stays up for two or
    // three lines and its end says nothing about when the speech stopped.
    const STUDY_PHRASE_GAP = 0.9;   // seconds between two word starts that end a phrase
    const STUDY_LONG_PHRASE = 8;    // past this, a shorter gap ends the phrase
    const STUDY_SHORT_GAP = 0.45;
    const STUDY_TAIL = 1.2;         // the most a pause waits after the last word starts
    const STUDY_LEAD = 0.15;        // and it comes this long before the next phrase
    const STUDY_MIN_LINE = 0.5;     // a shorter line joins the one after it
    const STUDY_EARLY = 0.03;       // this close to the pause point counts as there
    const STUDY_LATE = 0.35;        // a pause missed by more than this is skipped, not made late
    const STUDY_EVENTS = Object.freeze(['play', 'playing', 'pause', 'waiting', 'seeking', 'seeked',
        'ratechange', 'timeupdate', 'emptied', 'ended', 'loadedmetadata']);

    // [Music], (applause) and lines of only notes or punctuation.
    function isNonSpeechCue(text) {
        const value = String(text || '').trim();
        if (!value) return true;
        if (/^[[(][^\])]*[\])]$/.test(value)) return true;
        return !/[\p{L}\p{N}]/u.test(value);
    }

    function studyLinesFromWords(cues) {
        const words = [];
        for (const cue of cues) {
            const own = Array.isArray(cue.words) ? cue.words : null;
            if (own && own.length) {
                for (const word of own) {
                    const start = Number(word?.start);
                    const text = String(word?.text || '').trim();
                    if (Number.isFinite(start) && text) words.push({ start, text });
                }
            } else {
                // A one-word event carries no word list.
                words.push({ start: Number(cue.start), text: String(cue.text).trim() });
            }
        }
        words.sort((left, right) => left.start - right.start);
        const lines = [];
        let first = 0;
        for (let index = 0; index < words.length; index += 1) {
            const next = words[index + 1];
            const gap = next ? next.start - words[index].start : Infinity;
            const long = next && next.start - words[first].start >= STUDY_LONG_PHRASE;
            if (gap < STUDY_PHRASE_GAP && !(long && gap >= STUDY_SHORT_GAP)) continue;
            const lastStart = words[index].start;
            lines.push({
                start: words[first].start,
                pauseAt: next ? Math.min(next.start - STUDY_LEAD, lastStart + STUDY_TAIL) : lastStart + STUDY_TAIL,
                text: words.slice(first, index + 1).map((word) => word.text).join(' ')
            });
            first = index + 1;
        }
        return lines;
    }

    function studyLinesFromCues(cues) {
        const lines = [];
        for (let index = 0; index < cues.length; index += 1) {
            const cue = cues[index];
            const start = Number(cue.start);
            const end = cue.end == null ? NaN : Number(cue.end);
            const nextStart = Number(cues[index + 1]?.start);
            let pauseAt = Number.isFinite(end) && end > start ? end : NaN;
            // Overlapping cues pause where the next one starts.
            if (Number.isFinite(nextStart) && nextStart > start && !(pauseAt <= nextStart)) pauseAt = nextStart;
            if (!Number.isFinite(pauseAt)) continue;
            lines.push({ start, pauseAt, text: String(cue.text).trim() });
        }
        const merged = [];
        for (const line of lines) {
            const last = merged[merged.length - 1];
            const together = last && line.start <= last.start + 0.01;
            const tooShort = last && last.pauseAt - last.start < STUDY_MIN_LINE && line.start - last.pauseAt < 0.3;
            if (together || tooShort) {
                last.pauseAt = Math.max(last.pauseAt, line.pauseAt);
                last.text = `${last.text} ${line.text}`;
            } else {
                merged.push({ ...line });
            }
        }
        return merged;
    }

    // Cues in, study lines out: { start, pauseAt, text }, sorted, one pause each.
    function buildStudyLines(cues) {
        const list = (Array.isArray(cues) ? cues : [])
            .filter((cue) => cue && Number.isFinite(Number(cue.start)) && !isNonSpeechCue(cue.text))
            .sort((left, right) => Number(left.start) - Number(right.start));
        if (list.length === 0) return [];
        const timed = list.some((cue) => Array.isArray(cue.words) && cue.words.length > 0);
        return (timed ? studyLinesFromWords(list) : studyLinesFromCues(list))
            .filter((line) => line.pauseAt > line.start);
    }

    // The pause clock, with no DOM in it. `media` is { time(), rate(),
    // paused(), pause(), play(), seek(seconds) }. A cursor says which line
    // pauses next: a pause moves it on, so pressing play never pauses the
    // same line again, a seek puts it back by the new time, and Replay points
    // it at the line it replays. It never pauses twice to catch up and never
    // fights a play it didn't start.
    function createCaptionStudyController(port = {}) {
        const media = port.media;
        const setTimer = typeof port.setTimeout === 'function' ? port.setTimeout : (fn, ms) => setTimeout(fn, ms);
        const clearTimer = typeof port.clearTimeout === 'function' ? port.clearTimeout : (id) => clearTimeout(id);
        const isSuspended = typeof port.isSuspended === 'function' ? port.isSuspended : () => false;
        const getOffset = typeof port.getOffset === 'function' ? port.getOffset : () => 0;
        let lines = [];
        let next = 0;
        let last = -1;
        let replaying = -1;
        let timer = null;
        let generation = 0;
        let wasSuspended = false;

        const offset = () => Number(getOffset()) || 0;
        const now = () => Number(media.time()) - offset();
        function cancel() {
            generation += 1;
            if (timer != null) clearTimer(timer);
            timer = null;
        }
        // The first line whose pause is still ahead of `time`.
        function firstAfter(time) {
            let low = 0;
            let high = lines.length;
            while (low < high) {
                const middle = (low + high) >> 1;
                if (lines[middle].pauseAt > time + STUDY_EARLY) high = middle;
                else low = middle + 1;
            }
            return low;
        }
        function rebase() { next = firstAfter(now()); }
        function arm() {
            cancel();
            if (lines.length === 0) return;
            if (isSuspended()) { wasSuspended = true; return; }
            if (wasSuspended) { wasSuspended = false; rebase(); }
            if (media.paused()) return;
            const rate = Number(media.rate());
            if (!(rate > 0)) return;
            const line = lines[next];
            if (!line) return;
            const remaining = line.pauseAt - now();
            if (remaining <= STUDY_EARLY) {
                if (remaining < -STUDY_LATE) {
                    rebase();
                    arm();
                    return;
                }
                last = next;
                next += 1;
                media.pause();
                return;
            }
            // Wake a little early and look again, so a stall or a rate
            // change in between can't make the pause land early.
            const ms = (remaining * 1000) / rate;
            const mine = generation;
            timer = setTimer(() => {
                if (mine !== generation) return;
                timer = null;
                arm();
            }, ms > 120 ? ms - 60 : Math.max(8, ms));
        }

        return {
            setLines(value) {
                lines = Array.isArray(value) ? value : [];
                last = -1;
                replaying = -1;
                rebase();
                arm();
            },
            handle(type) {
                if (type === 'pause' || type === 'waiting' || type === 'seeking' || type === 'emptied' || type === 'ended') {
                    cancel();
                    return;
                }
                if (type === 'seeked') {
                    rebase();
                    const target = lines[replaying];
                    if (target && Math.abs(now() - target.start) < 0.5) next = replaying;
                    replaying = -1;
                }
                arm();
            },
            // The line the last study pause ended, else the line playing now,
            // else the one that just finished.
            replay() {
                if (lines.length === 0) return false;
                const time = now();
                let index = -1;
                const paused = lines[last];
                if (paused && media.paused() && time >= paused.start && time <= paused.pauseAt + 1) {
                    index = last;
                } else {
                    const upcoming = firstAfter(time);
                    index = lines[upcoming] && lines[upcoming].start <= time ? upcoming : upcoming - 1;
                }
                if (index < 0) return false;
                cancel();
                next = index;
                replaying = index;
                media.seek(Math.max(0, lines[index].start + offset()));
                media.play();
                return true;
            },
            state() { return { next, last, lines: lines.length, armed: timer != null }; },
            destroy() {
                cancel();
                lines = [];
                next = 0;
                last = -1;
            }
        };
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function createCaptionStudyRuntime(options = {}) {
        const doc = options.document || (typeof document !== 'undefined' ? document : null);
        const win = options.window || (typeof window !== 'undefined' ? window : null);
        const appState = options.appState || { settings: {} };
        const noop = () => {};
        const addNavigateRule = typeof options.addNavigateRule === 'function' ? options.addNavigateRule : noop;
        const removeNavigateRule = typeof options.removeNavigateRule === 'function' ? options.removeNavigateRule : noop;
        const getVideoId = typeof options.getVideoId === 'function' ? options.getVideoId : () => '';
        const getMainVideoElement = typeof options.getMainVideoElement === 'function'
            ? options.getMainVideoElement
            : () => doc?.querySelector?.('#movie_player video') || null;
        const getCaptionOffset = typeof options.getCaptionOffset === 'function' ? options.getCaptionOffset : () => 0;
        const getCaptionTracks = typeof options.getCaptionTracks === 'function' ? options.getCaptionTracks : async () => [];
        const fetchCaptionTrack = typeof options.fetchCaptionTrack === 'function' ? options.fetchCaptionTrack : async () => null;
        const publishBridgeAttribute = typeof options.publishBridgeAttribute === 'function' ? options.publishBridgeAttribute : noop;
        const clearBridgeAttribute = typeof options.clearBridgeAttribute === 'function' ? options.clearBridgeAttribute : noop;
        const setTimer = typeof options.setTimeout === 'function' ? options.setTimeout : (fn, delay) => setTimeout(fn, delay);
        const clearTimer = typeof options.clearTimeout === 'function' ? options.clearTimeout : (id) => clearTimeout(id);
        const t = (key, fallback) => {
            try {
                return (typeof options.t === 'function' && options.t(key, fallback)) || fallback;
            } catch (_) {
                // reason: a missing catalogue must not stop the player button
                return fallback;
            }
        };

        const runtime = {
            id: 'captionStudyMode',
            _started: false,
            _video: null,
            _handler: null,
            _controller: null,
            _loadController: null,
            _loadToken: 0,
            _language: '',
            _button: null,
            _injectTimer: null,
            _injectTries: 0,
            _loadTimer: null,
            _attachTries: 0,

            _player() { return doc?.querySelector?.('#movie_player') || null; },

            // Ads play in the same video element, and a live stream has no
            // fixed line times to pause on.
            _suspended() {
                const player = this._player();
                if (player?.classList?.contains?.('ad-showing') || player?.classList?.contains?.('ad-interrupting')) return true;
                return this._video?.duration === Infinity;
            },

            _attach() {
                let video = null;
                try { video = getMainVideoElement(); } catch (_) { video = null; }
                if (!video?.addEventListener) return false;
                if (video === this._video) return true;
                this._detach();
                this._video = video;
                this._handler = (event) => {
                    if (event?.type === 'play') this._checkLanguage();
                    this._controller?.handle(event?.type);
                };
                for (const type of STUDY_EVENTS) video.addEventListener(type, this._handler);
                return true;
            },

            _detach() {
                if (this._video && this._handler) {
                    for (const type of STUDY_EVENTS) this._video.removeEventListener?.(type, this._handler);
                }
                this._video = null;
                this._handler = null;
            },

            // The viewer switched caption language: study the new one.
            _checkLanguage() {
                const language = publishedCaptionLanguage(doc, getVideoId());
                if (language && this._language && !languageCodesMatch(language, this._language)) this._load();
            },

            _pickTrack(tracks) {
                const preferred = appState?.settings?.transcriptPreferredLanguage;
                const language = publishedCaptionLanguage(doc, getVideoId())
                    || (preferred && preferred !== 'auto' ? preferred : '')
                    || win?.navigator?.language
                    || '';
                const track = pickPreferredCaptionTrack(tracks, language)
                    || tracks.find((item) => item && !isAutoGeneratedCaptionTrack(item))
                    || tracks[0]
                    || null;
                return { track, language: getCaptionTrackLanguage(track) || language };
            },

            async _load() {
                if (!this._started) return;
                this._loadController?.abort();
                const controller = new AbortController();
                this._loadController = controller;
                const token = ++this._loadToken;
                const videoId = String(getVideoId() || '');
                const stale = () => !this._started || token !== this._loadToken || controller.signal.aborted
                    || String(getVideoId() || '') !== videoId;
                this._controller?.setLines([]);
                if (!videoId) {
                    // Off a watch page the miniplayer keeps the control bar;
                    // a Replay line button there would replay nothing.
                    this._removeButton();
                    return;
                }
                if (!this._attach()) {
                    // The player can mount its video after the page moves.
                    if (this._attachTries < 5 && !this._loadTimer) {
                        this._attachTries += 1;
                        this._loadTimer = setTimer(() => {
                            this._loadTimer = null;
                            this._load();
                        }, 1000);
                    }
                    return;
                }
                this._attachTries = 0;
                let lines = [];
                try {
                    const tracks = await getCaptionTracks(videoId, { signal: controller.signal });
                    if (stale()) return;
                    const { track, language } = this._pickTrack(Array.isArray(tracks) ? tracks : []);
                    if (track) {
                        const result = await fetchCaptionTrack(track, tracks, { signal: controller.signal });
                        if (stale()) return;
                        lines = buildStudyLines(result?.cues);
                        this._language = language;
                    }
                } catch (_) {
                    // reason: a video without captions has nothing to pause on
                    lines = [];
                }
                if (stale()) return;
                if (this._loadController === controller) this._loadController = null;
                this._attach();
                this._controller?.setLines(lines);
                // No lines, nothing to replay: the button goes until a video has some.
                if (lines.length) this._injectButton();
                else this._removeButton();
            },

            _removeButton() {
                if (this._injectTimer) clearTimer(this._injectTimer);
                this._injectTimer = null;
                this._injectTries = 0;
                this._button?.remove?.();
                this._button = null;
            },

            _injectButton() {
                if (!this._started || !doc?.createElement) return;
                const raw = doc.querySelector?.('#movie_player .ytp-right-controls');
                const controls = raw && !raw.closest?.('ytd-video-preview, #inline-preview-player') ? raw : null;
                if (!controls) {
                    // The control bar draws after the video; look again a few times.
                    if (this._injectTries < 5 && !this._injectTimer) {
                        this._injectTries += 1;
                        this._injectTimer = setTimer(() => {
                            this._injectTimer = null;
                            this._injectButton();
                        }, 1000);
                    }
                    return;
                }
                this._injectTries = 0;
                if (this._button && controls.contains?.(this._button)) return;
                this._button?.remove?.();
                const button = doc.createElement('button');
                button.type = 'button';
                button.className = 'ytp-button ytkit-player-btn ytkit-study-replay';
                const label = t('captionStudyReplay', 'Replay line');
                button.title = label;
                button.setAttribute('aria-label', label);
                if (typeof doc.createElementNS === 'function') {
                    const svg = doc.createElementNS(SVG_NS, 'svg');
                    svg.setAttribute('viewBox', '0 0 24 24');
                    svg.setAttribute('width', '20');
                    svg.setAttribute('height', '20');
                    svg.setAttribute('aria-hidden', 'true');
                    const path = doc.createElementNS(SVG_NS, 'path');
                    path.setAttribute('fill', 'currentColor');
                    path.setAttribute('d', 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z');
                    svg.appendChild(path);
                    button.appendChild(svg);
                }
                button.addEventListener('click', (event) => {
                    this._controller?.replay();
                    // A mouse click leaves focus here, and the next Space would
                    // replay again instead of pausing.
                    if (event?.detail > 0) button.blur?.();
                });
                button.addEventListener('keydown', (event) => {
                    if (event?.key === ' ' || event?.key === 'Enter') event.stopPropagation?.();
                });
                controls.insertBefore(button, controls.firstChild);
                this._button = button;
            },

            _reset() {
                this._loadController?.abort();
                this._loadController = null;
                this._loadToken += 1;
                if (this._loadTimer) clearTimer(this._loadTimer);
                this._loadTimer = null;
                this._attachTries = 0;
                this._language = '';
                this._controller?.setLines([]);
                this._detach();
                this._load();
            },

            init() {
                if (this._started || !doc) return;
                this._started = true;
                this._controller = createCaptionStudyController({
                    media: {
                        time: () => Number(this._video?.currentTime) || 0,
                        rate: () => Number(this._video?.playbackRate) || 0,
                        paused: () => this._video?.paused !== false,
                        pause: () => this._video?.pause?.(),
                        play: () => {
                            const started = this._video?.play?.();
                            // reason: a refused play (autoplay rules) leaves the video paused, which is fine
                            started?.catch?.(() => {});
                        },
                        seek: (seconds) => { if (this._video) this._video.currentTime = seconds; }
                    },
                    isSuspended: () => this._suspended(),
                    getOffset: getCaptionOffset,
                    setTimeout: setTimer,
                    clearTimeout: clearTimer
                });
                wantCaptionTrack(this.id, publishBridgeAttribute);
                addNavigateRule(this.id, () => this._reset());
                this._reset();
            },

            destroy() {
                this._started = false;
                this._loadController?.abort();
                this._loadController = null;
                this._loadToken += 1;
                if (this._loadTimer) clearTimer(this._loadTimer);
                this._loadTimer = null;
                removeNavigateRule(this.id);
                releaseCaptionTrack(this.id, clearBridgeAttribute);
                this._controller?.destroy();
                this._controller = null;
                this._detach();
                this._removeButton();
            }
        };
        return runtime;
    }

    // Caption Study Mode and Selectable Second Subtitles, spread into the
    // settings list right after the Dual Subtitles rows.
    // ── Sound cue highlights ──
    //
    // Non-speech cues in YouTube's captions, found by their brackets and by
    // music notes rather than by English words, so every caption language
    // works. A line with a note is a music line as a whole. Otherwise each
    // bracketed run of up to 60 characters, full-width brackets included, is a
    // cue. A line with neither is left exactly as YouTube drew it.
    const SOUND_CUE_RE = /\[[^[\]\n]{1,60}\]|\([^()\n]{1,60}\)|［[^［］\n]{1,60}］|（[^（）\n]{1,60}）|【[^【】\n]{1,60}】|〔[^〔〕\n]{1,60}〕/g;
    const MUSIC_NOTE_RE = /[♪♫♬♩]/;
    const SOUND_CUE_CLASS = 'ytkit-sound-cue';
    const CUE_BRACKETS_ATTR = 'data-ytkit-cue-brackets';
    const CUE_MUSIC_ATTR = 'data-ytkit-cue-music';

    // One caption line's parts, [{ text, cue }], cue being '', 'bracket' or 'music'.
    function splitSoundCues(text) {
        const value = String(text || '');
        if (!value) return [];
        if (MUSIC_NOTE_RE.test(value)) return [{ text: value, cue: 'music' }];
        const parts = [];
        let last = 0;
        for (const match of value.matchAll(SOUND_CUE_RE)) {
            if (match.index > last) parts.push({ text: value.slice(last, match.index), cue: '' });
            parts.push({ text: match[0], cue: 'bracket' });
            last = match.index + match[0].length;
        }
        if (last < value.length) parts.push({ text: value.slice(last), cue: '' });
        return parts;
    }

    // Wraps the cues of every caption line in a span. Only the look changes:
    // the text, and so whatever reads captions, stays the same.
    function createSoundCueRuntime(options = {}) {
        const doc = options.document || (typeof document !== 'undefined' ? document : null);
        const Observer = options.MutationObserver
            || (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
        const every = options.setInterval || ((fn, ms) => setInterval(fn, ms));
        const stopEvery = options.clearInterval || ((id) => clearInterval(id));
        const plain = new WeakMap();    // caption line -> text already known to have no cue
        const watched = new Map();      // caption container -> its observer
        let poll = null;

        function shape(segment) {
            const text = segment.textContent || '';
            if (plain.get(segment) === text) return;
            // Shaped already, unless YouTube redrew the line with the same words.
            if (segment.querySelector?.(`.${SOUND_CUE_CLASS}`)) return;
            const parts = splitSoundCues(text);
            if (!parts.some(part => part.cue)) {
                plain.set(segment, text);
                return;
            }
            // Plain text only: anything else YouTube put in the line stays put.
            const foreign = Array.from(segment.childNodes || [])
                .some(node => node.nodeType !== 3 && !node.classList?.contains?.(SOUND_CUE_CLASS));
            if (foreign) {
                plain.set(segment, text);
                return;
            }
            const nodes = parts.map((part) => {
                if (!part.cue) return doc.createTextNode(part.text);
                const span = doc.createElement('span');
                span.className = SOUND_CUE_CLASS;
                span.dataset.cue = part.cue;
                span.textContent = part.text;
                return span;
            });
            segment.replaceChildren(...nodes);
        }

        function scan(container) {
            container.querySelectorAll('.ytp-caption-segment').forEach(shape);
        }

        function attach() {
            if (!doc || !Observer) return;
            for (const [container, observer] of watched) {
                if (container.isConnected) continue;
                observer.disconnect();
                watched.delete(container);
            }
            for (const container of doc.querySelectorAll('.ytp-caption-window-container')) {
                if (watched.has(container)) continue;
                const observer = new Observer(() => scan(container));
                observer.observe(container, { childList: true, subtree: true, characterData: true });
                watched.set(container, observer);
                scan(container);
            }
        }

        return {
            start() {
                if (poll !== null) return;
                attach();
                // The player, and its caption container, can come later.
                poll = every(() => {
                    if (!watched.size || Array.from(watched.keys()).some(container => !container.isConnected)) attach();
                }, 2000);
            },
            stop() {
                if (poll !== null) stopEvery(poll);
                poll = null;
                for (const observer of watched.values()) observer.disconnect();
                watched.clear();
                const parents = new Set();
                doc?.querySelectorAll(`.${SOUND_CUE_CLASS}`).forEach((span) => {
                    if (span.parentNode) parents.add(span.parentNode);
                    span.replaceWith(doc.createTextNode(span.textContent));
                });
                parents.forEach(parent => parent.normalize?.());
            },
            attach,
            shape
        };
    }

    function createSoundCueFeatures(deps = {}) {
        const t = typeof deps.t === 'function' ? deps.t : (_key, fallback) => fallback;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const settings = () => deps.appState?.settings || {};
        const injectStyle = typeof deps.injectStyle === 'function' ? deps.injectStyle : () => ({ remove() {} });
        const getFeatureById = typeof deps.getFeatureById === 'function' ? deps.getFeatureById : () => null;
        const reapply = () => {
            const parent = getFeatureById('captionSoundCues');
            if (parent?._runtime) parent._apply();
        };
        return [
            {
                id: 'captionSoundCues',
                name: t('feature_captionSoundCues_name', 'Highlight Sound Cues in Captions'),
                description: t('feature_captionSoundCues_desc', 'Shows sound cues in brackets, like [Music] or (laughing), and lines with a music note in their own color and a smaller size, so they stand apart from speech. It goes by the brackets and notes, so it works in any caption language.'),
                group: 'Video Player',
                icon: 'subtitles',
                _runtime: null,
                _styleEl: null,
                // A creator-styled track keeps its own colors.
                _apply() {
                    const html = doc?.documentElement;
                    if (!html) return;
                    const on = (key, attr) => {
                        if (settings()[key] !== false) html.setAttribute(attr, '');
                        else html.removeAttribute(attr);
                    };
                    on('captionSoundCueBrackets', CUE_BRACKETS_ATTR);
                    on('captionSoundCueMusic', CUE_MUSIC_ATTR);
                },
                init() {
                    this._styleEl = injectStyle(`
                        html[${CUE_BRACKETS_ATTR}]:not([data-ytkit-creator-captions]) .${SOUND_CUE_CLASS}[data-cue="bracket"] {
                            color: #fcd34d !important;
                            font-size: 0.85em;
                            font-style: italic;
                        }
                        html[${CUE_MUSIC_ATTR}]:not([data-ytkit-creator-captions]) .${SOUND_CUE_CLASS}[data-cue="music"] {
                            color: #c4b5fd !important;
                            font-size: 0.9em;
                            font-style: italic;
                        }
                    `, this.id, true);
                    this._apply();
                    this._runtime = createSoundCueRuntime({ document: doc });
                    this._runtime.start();
                },
                destroy() {
                    this._runtime?.stop();
                    this._runtime = null;
                    this._styleEl?.remove?.();
                    this._styleEl = null;
                    doc?.documentElement?.removeAttribute?.(CUE_BRACKETS_ATTR);
                    doc?.documentElement?.removeAttribute?.(CUE_MUSIC_ATTR);
                }
            },
            {
                id: 'captionSoundCueBrackets',
                name: t('feature_captionSoundCueBrackets_name', 'Bracketed Cues'),
                description: t('feature_captionSoundCueBrackets_desc', 'Highlight cues in brackets, like [Applause] or (door slams).'),
                group: 'Video Player',
                icon: 'subtitles',
                isSubFeature: true,
                parentId: 'captionSoundCues',
                init: reapply,
                destroy: reapply
            },
            {
                id: 'captionSoundCueMusic',
                name: t('feature_captionSoundCueMusic_name', 'Music Lines'),
                description: t('feature_captionSoundCueMusic_desc', 'Highlight lines marked with a music note, like sung lyrics.'),
                group: 'Video Player',
                icon: 'music',
                isSubFeature: true,
                parentId: 'captionSoundCues',
                init: reapply,
                destroy: reapply
            }
        ];
    }

    function createCaptionStudyFeatures(deps = {}) {
        const t = typeof deps.t === 'function' ? deps.t : (_key, fallback) => fallback;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        return [
            {
                id: 'dualSubtitleSelectable',
                name: t('feature_dualSubtitleSelectable_name', 'Selectable Second Subtitles'),
                description: t('feature_dualSubtitleSelectable_desc', 'Lets you select the second subtitle line, so a popup dictionary like Yomitan can read it. Clicks anywhere else on the video still reach the player.'),
                group: 'Video Player',
                icon: 'type',
                isSubFeature: true,
                parentId: 'dualLanguageSubtitles',
                init() { doc?.documentElement?.setAttribute?.(DUAL_SELECTABLE_ATTR, ''); },
                destroy() { doc?.documentElement?.removeAttribute?.(DUAL_SELECTABLE_ATTR); }
            },
            {
                id: 'captionStudyMode',
                name: t('feature_captionStudyMode_name', 'Caption Study Mode'),
                description: t('feature_captionStudyMode_desc', 'Pauses the video at the end of each caption line so you can read it or say it back, and adds a Replay line button to the player controls. It follows the captions on screen, or your transcript language when captions are off.'),
                group: 'Video Player',
                icon: 'graduation-cap',
                pages: deps.pages,
                _runtime: null,
                init() {
                    this._runtime = createCaptionStudyRuntime({ ...deps, t });
                    this._runtime.init();
                },
                destroy() {
                    this._runtime?.destroy();
                    this._runtime = null;
                }
            }
        ];
    }

    // Lifecycle-ready spec. The buildSubtitleCss helper lives in this
    // peel module; the actual DOM mount/teardown still runs in the
    // monolith's inline subtitleStyling block. v4.47.0 NF5 wave 1
    // registers the spec with the v4.7.0 lifecycle module so the
    // contract is exercised + the future adoption wave can flip to
    // delegating init/destroy here without changing the surface.
    const featureSpec = Object.freeze({
        id: 'subtitleStyling',
        category: 'subtitles',
        pageScopes: Object.freeze(['watch', 'shorts', 'embed']),
        buildCss: buildSubtitleCss,
        // The subtitle-styling CSS remains on the existing monolith
        // lifecycle; the dual-language runtime above owns its own
        // timed-text fetch, cue clock, and player overlay lifecycle.
        init() { /* reason: wave-1 register-only; inline ytkit.js owns init */ },
        destroy() { /* reason: wave-1 register-only; inline ytkit.js owns destroy */ }
    });

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.subtitles = Object.freeze({
        buildSubtitleCss,
        featureSpec,
        FONT_FAMILY_MAP,
        appendTimedTextFormat,
        findActiveCaptionCue,
        getCaptionTrackLabel,
        getCaptionTrackLanguage,
        isAutoGeneratedCaptionTrack,
        isSameCaptionTrack,
        parseJson3Cues,
        parsePreferredLanguageList,
        pickPreferredCaptionTrack,
        pickSecondaryCaptionTrack,
        createDualLanguageSubtitlesRuntime,
        createCreatorCaptionWatcher,
        buildStudyLines,
        createCaptionStudyController,
        createCaptionStudyRuntime,
        createCaptionStudyFeatures,
        isNonSpeechCue,
        splitSoundCues,
        createSoundCueRuntime,
        createSoundCueFeatures
    });

    // v4.47.0 NF5 wave 1: register with the v4.7.0 lifecycle module so
    // snapshot() can see this feature. Defensive — the lifecycle module
    // is loaded before the peels in manifest content_scripts, but the
    // userscript build path may inline things differently, so we check
    // for the global first and silently skip if absent.
    try {
        if (globalThis.YTKitCore && typeof globalThis.YTKitCore.getLifecycle === 'function') {
            globalThis.YTKitCore.getLifecycle().defineFeature(featureSpec);
        }
    } catch (_) {
        // reason: defineFeature throws on duplicate id; multiple loads of this
        // IIFE (extension + userscript context) must not break boot.
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            buildSubtitleCss,
            featureSpec,
            FONT_FAMILY_MAP,
            appendTimedTextFormat,
            findActiveCaptionCue,
            getCaptionTrackLabel,
            getCaptionTrackLanguage,
            isAutoGeneratedCaptionTrack,
            isSameCaptionTrack,
            parseJson3Cues,
            parsePreferredLanguageList,
            pickPreferredCaptionTrack,
            pickSecondaryCaptionTrack,
            createDualLanguageSubtitlesRuntime,
            createCreatorCaptionWatcher,
            buildStudyLines,
            createCaptionStudyController,
            createCaptionStudyRuntime,
            createCaptionStudyFeatures,
            isNonSpeechCue,
            splitSoundCues,
            createSoundCueRuntime,
            createSoundCueFeatures
        };
    }
})();
