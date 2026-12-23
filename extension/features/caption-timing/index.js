(() => {
    'use strict';

    // extension/features/caption-timing/index.js
    //
    // Two caption switches whose work happens in the page's own world, next to
    // the caption-language bridge in ytkit-main.js:
    //
    //   skipAutoCaptions  keeps auto-generated captions from coming on alone
    //   captionTiming     a player button that moves captions earlier or later
    //
    // The offset belongs to one video. It lives in this tab only and is back at
    // zero on the next one.

    const SKIP_ATTR = 'data-ytkit-skip-auto-captions';
    const TIMING_ATTR = 'data-ytkit-caption-timing';
    // Written by the page side: `<video id>|yes` once it knows the video has
    // captions with timings of their own (a live stream's have none).
    const STATE_ATTR = 'data-ytkit-caption-state';
    const LIMIT = 10;
    // Every change makes YouTube fetch the captions again, so a drag waits.
    const APPLY_DELAY = 300;

    const STYLES = `
        .ytkit-caption-timing{position:absolute;right:12px;bottom:72px;z-index:71;box-sizing:border-box;width:min(300px,calc(100% - 24px));padding:12px;border:1px solid rgba(255,255,255,0.14);border-radius:12px;background:#202226;color:#f1f1f3;box-shadow:0 14px 40px rgba(0,0,0,0.5);font:400 13px/18px Roboto,Arial,sans-serif;text-align:start;cursor:default;}
        .ytkit-caption-timing__head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;}
        .ytkit-caption-timing__title{font-weight:500;}
        .ytkit-caption-timing output{color:#b0b3bc;font-variant-numeric:tabular-nums;}
        .ytkit-caption-timing__row{display:flex;align-items:center;gap:8px;margin:10px 0 2px;direction:ltr;}
        .ytkit-caption-timing input{flex:1;min-width:0;height:32px;margin:0;accent-color:#ff6259;cursor:pointer;}
        .ytkit-caption-timing button{box-sizing:border-box;min-width:32px;height:32px;padding:0 10px;border:1px solid #41444c;border-radius:8px;background:#2b2d33;color:#f1f1f3;font:500 13px/18px Roboto,Arial,sans-serif;cursor:pointer;}
        .ytkit-caption-timing button:hover:not([aria-disabled="true"]){background:#363940;}
        .ytkit-caption-timing button[aria-disabled="true"]{color:#8d919b;cursor:default;}
        .ytkit-caption-timing :is(button,input):focus-visible{outline:2px solid #3ea6ff;outline-offset:2px;}
        .ytkit-caption-timing__foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px;}
        .ytkit-caption-timing__note{margin:0;color:#b0b3bc;font-size:12px;line-height:16px;}
        .ytkit-caption-timing__foot button{margin-inline-start:auto;}
        @media (forced-colors:active){.ytkit-caption-timing,.ytkit-caption-timing button{border-color:ButtonText;}}
    `;

    let running = null;

    const toTenths = (value) => {
        const number = Math.round(Number(value) * 10) / 10;
        return Number.isFinite(number) ? Math.max(-LIMIT, Math.min(LIMIT, number)) + 0 : 0;
    };

    function createSkipAutoCaptionsFeature(deps = {}) {
        const {
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {},
            t = (_key, fallback) => fallback
        } = deps;
        return {
            id: 'skipAutoCaptions',
            name: t('feature_skipAutoCaptions_name', 'Skip Auto-Generated Captions'),
            description: t('feature_skipAutoCaptions_desc', 'Keeps auto-generated captions from coming on by themselves, so you get captions somebody wrote or none. The CC button still turns them on for the video you\'re watching.'),
            group: 'Playback',
            icon: 'subtitles',
            init() { publishBridgeAttribute(SKIP_ATTR, 'on'); },
            destroy() { clearBridgeAttribute(SKIP_ATTR); }
        };
    }

    function createCaptionTimingFeature(deps = {}) {
        const {
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            injectStyle = () => ({ remove() {} }),
            getVideoId = () => '',
            onShift = () => {},
            formatLocale = () => globalThis.YTKitCore?.formatLocale?.(),
            t = (_key, fallback) => fallback
        } = deps;

        const el = (tag, className, text) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (text) node.textContent = text;
            return node;
        };

        return {
            id: 'captionTiming',
            name: t('feature_captionTiming_name', 'Caption Timing'),
            description: t('feature_captionTiming_desc', 'Adds a player button that moves captions up to 10 seconds earlier or later when they don\'t match the sound. Every video starts back at zero.'),
            group: 'Playback',
            icon: 'subtitles',
            _styleEl: null,
            _button: null,
            _popover: null,
            _observer: null,
            _applyTimer: null,
            _outside: null,
            _videoId: '',
            _seconds: 0,

            // Seconds the captions of the open video are moved, later is positive.
            offsetSeconds() {
                return this._videoId && this._videoId === getVideoId() ? this._seconds : 0;
            },

            _words() {
                const seconds = this._seconds;
                if (!seconds) return t('captionTimingInSync', 'In sync');
                const time = new Intl.NumberFormat(formatLocale(), {
                    style: 'unit', unit: 'second', unitDisplay: 'short',
                    minimumFractionDigits: 1, maximumFractionDigits: 1
                }).format(Math.abs(seconds));
                return (seconds > 0
                    ? t('captionTimingLaterTpl', '{time} later')
                    : t('captionTimingEarlierTpl', '{time} earlier')).replace('{time}', () => time);
            },

            _set(value) {
                this._videoId = getVideoId() || '';
                this._seconds = this._videoId ? toTenths(value) : 0;
                this._paint();
                onShift();
                clearTimeout(this._applyTimer);
                this._applyTimer = setTimeout(() => this._publish(), APPLY_DELAY);
            },

            _publish() {
                clearTimeout(this._applyTimer);
                this._applyTimer = null;
                publishBridgeAttribute(TIMING_ATTR, this._seconds
                    ? `${this._videoId}|${Math.round(this._seconds * 1000)}`
                    : 'on');
            },

            _paint() {
                const words = this._words();
                const title = t('captionTimingTitle', 'Caption timing');
                if (this._button) {
                    this._button.classList.toggle('ytkit-player-btn--active', this._seconds !== 0);
                    this._button.title = this._seconds ? `${title}: ${words}` : title;
                    this._button.setAttribute('aria-label', this._button.title);
                }
                const parts = this._popover?._ytkitParts;
                if (!parts) return;
                parts.output.textContent = words;
                parts.slider.value = String(this._seconds);
                parts.slider.setAttribute('aria-valuetext', words);
                // aria-disabled, not disabled: a disabled button drops focus.
                parts.earlier.setAttribute('aria-disabled', String(this._seconds <= -LIMIT));
                parts.later.setAttribute('aria-disabled', String(this._seconds >= LIMIT));
                parts.reset.setAttribute('aria-disabled', String(this._seconds === 0));
            },

            _captionsOn() {
                return document.querySelector('#movie_player .ytp-subtitles-button')?.getAttribute('aria-pressed') !== 'false';
            },

            _close(returnFocus = false) {
                if (!this._popover) return;
                this._popover.remove();
                this._popover = null;
                document.removeEventListener('pointerdown', this._outside, true);
                this._outside = null;
                this._button?.setAttribute('aria-expanded', 'false');
                if (returnFocus) this._button?.focus({ preventScroll: true });
            },

            _open() {
                const player = this._button?.closest('.html5-video-player');
                if (!player) return;
                const box = el('div', 'ytkit-caption-timing');
                box.setAttribute('role', 'dialog');
                const head = el('div', 'ytkit-caption-timing__head');
                const title = el('span', 'ytkit-caption-timing__title', t('captionTimingTitle', 'Caption timing'));
                title.id = 'ytkit-caption-timing-title';
                box.setAttribute('aria-labelledby', title.id);
                const output = el('output');
                head.append(title, output);

                const slider = el('input');
                slider.type = 'range';
                slider.min = String(-LIMIT);
                slider.max = String(LIMIT);
                slider.step = '0.1';
                slider.setAttribute('aria-labelledby', title.id);
                slider.addEventListener('input', () => this._set(slider.value));
                const step = (sign, by, label) => {
                    const button = el('button', '', sign);
                    button.type = 'button';
                    button.title = label;
                    button.setAttribute('aria-label', label);
                    button.addEventListener('click', () => this._set(this._seconds + by));
                    return button;
                };
                // i18n-static: minus and plus signs
                const earlier = step('\u2212', -0.1, t('captionTimingEarlierButton', 'A little earlier'));
                const later = step('+', 0.1, t('captionTimingLaterButton', 'A little later'));
                const row = el('div', 'ytkit-caption-timing__row');
                row.append(earlier, slider, later);

                const foot = el('div', 'ytkit-caption-timing__foot');
                if (!this._captionsOn()) {
                    foot.append(el('p', 'ytkit-caption-timing__note', t('captionTimingOffNote', 'Turn captions on to see the change.')));
                }
                const reset = el('button', '', t('commonReset', 'Reset'));
                reset.type = 'button';
                reset.addEventListener('click', () => this._set(0));
                foot.append(reset);
                box.append(head, row, foot);
                box._ytkitParts = { output, slider, earlier, later, reset };

                // The player reads arrows as seeking and a click as pause.
                for (const type of ['click', 'dblclick', 'mousedown', 'keyup']) {
                    box.addEventListener(type, (event) => event.stopPropagation());
                }
                box.addEventListener('keydown', (event) => {
                    event.stopPropagation();
                    if (event.key !== 'Escape') return;
                    event.preventDefault();
                    this._close(true);
                });
                this._outside = (event) => {
                    if (box.contains(event.target) || this._button?.contains(event.target)) return;
                    this._close();
                };
                document.addEventListener('pointerdown', this._outside, true);
                player.append(box);
                this._popover = box;
                this._button.setAttribute('aria-expanded', 'true');
                this._paint();
                slider.focus({ preventScroll: true });
            },

            // The button is there only while the open video has captions to move.
            _place() {
                const videoId = getVideoId() || '';
                const ready = Boolean(videoId)
                    && document.documentElement.getAttribute(STATE_ATTR) === `${videoId}|yes`;
                if (!ready) {
                    this._close();
                    this._button?.remove();
                    this._button = null;
                    return;
                }
                const controls = document.querySelector('#movie_player .ytp-right-controls');
                if (!controls || (this._button && controls.contains(this._button))) return;
                this._button?.remove();
                const button = el('button', 'ytp-button ytkit-player-btn ytkit-caption-timing-btn');
                button.type = 'button';
                button.setAttribute('aria-haspopup', 'dialog');
                button.setAttribute('aria-expanded', 'false');
                const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.setAttribute('aria-hidden', 'true');
                svg.dataset.stroke = '';
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('d', 'M5 4h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9h3M14 9h3M7 17l-2.5 2.5L7 22M17 17l2.5 2.5L17 22M5 19.5h14');
                svg.append(path);
                button.append(svg);
                button.addEventListener('click', (event) => {
                    event.stopPropagation();
                    if (this._popover) this._close(true);
                    else this._open();
                });
                controls.insertBefore(button, controls.firstChild);
                this._button = button;
                this._paint();
            },

            init() {
                running = this;
                this._styleEl = injectStyle(STYLES, this.id, true);
                this._publish();
                this._observer = new MutationObserver(() => this._place());
                this._observer.observe(document.documentElement, { attributes: true, attributeFilter: [STATE_ATTR] });
                addNavigateRule(this.id, () => {
                    if (this._videoId && this._videoId !== getVideoId()) {
                        this._videoId = '';
                        this._seconds = 0;
                        this._close();
                        this._paint();
                        this._publish();
                    }
                    this._place();
                });
            },

            destroy() {
                if (running === this) running = null;
                removeNavigateRule(this.id);
                clearTimeout(this._applyTimer);
                this._applyTimer = null;
                this._observer?.disconnect();
                this._observer = null;
                this._close();
                this._button?.remove();
                this._button = null;
                this._videoId = '';
                this._seconds = 0;
                clearBridgeAttribute(TIMING_ATTR);
                onShift();
                this._styleEl?.remove();
                this._styleEl = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.captionTiming = Object.freeze({
        createSkipAutoCaptionsFeature,
        createCaptionTimingFeature,
        offsetSeconds: () => running?.offsetSeconds() || 0
    });

    if (typeof module !== 'undefined' && module.exports) module.exports = features.captionTiming;
})();
