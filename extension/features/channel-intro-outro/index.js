(() => {
    'use strict';

    // extension/features/channel-intro-outro/index.js
    //
    // Skips the first and last seconds of every video on a channel. A button
    // beside the channel name holds the two numbers, because that is where the
    // viewer is when they notice the same intro again.

    const FEATURE_ID = 'perChannelIntroOutro';
    const DATA_KEY = 'perChannelIntroOutroData';
    const MAX_CHANNELS = 500;
    const MAX_SECONDS = 3600;
    // YouTube keeps earlier pages in the document, hidden, and their channel
    // names come first.
    const WATCH_METADATA = 'ytd-watch-flexy ytd-watch-metadata';
    const OWNER_HOST = 'ytd-video-owner-renderer #upload-info, ytd-video-owner-renderer #container, ytd-channel-name';
    const ATTACH_DELAY_MS = 1200;
    const ATTACH_TRIES = 8;

    const STYLES = `
        .ytkit-io-chip{display:inline-flex;align-items:center;align-self:flex-start;margin:2px 0 0;padding:3px 8px;border-radius:6px;background:rgba(62,166,255,0.14);color:#bfdbfe;border:1px solid rgba(62,166,255,0.34);font:600 11px/1 system-ui;letter-spacing:.02em;cursor:pointer;}
        ytd-channel-name > .ytkit-io-chip{align-self:center;margin:0;margin-inline-start:8px;}
        .ytkit-io-chip:hover{background:rgba(62,166,255,0.24);}
        .ytkit-io-chip[data-set="true"]{background:rgba(251,146,60,0.14);color:#fed7aa;border-color:rgba(251,146,60,0.36);}
        .ytkit-io-panel{position:absolute;z-index:2000;box-sizing:border-box;width:320px;max-width:calc(100vw - 16px);padding:12px;border-radius:10px;background:#0d1119;border:1px solid rgba(255,255,255,0.12);box-shadow:0 12px 32px rgba(0,0,0,0.5);font:12px/1.4 system-ui;color:#e5e7eb;}
        .ytkit-io-title{font:600 13px/1.3 system-ui;margin:0 0 8px;}
        .ytkit-io-field{display:block;}
        .ytkit-io-field + .ytkit-io-field{margin-top:12px;}
        .ytkit-io-label{display:block;margin:0 0 4px;color:#cbd5e1;}
        .ytkit-io-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
        .ytkit-io-input{box-sizing:border-box;width:84px;min-height:32px;padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.06);color:inherit;font:13px/1.2 system-ui;}
        .ytkit-io-button{min-height:32px;padding:4px 10px;border-radius:6px;border:1px solid rgba(255,255,255,0.24);background:transparent;color:inherit;font:12px/1.2 system-ui;cursor:pointer;}
        .ytkit-io-button:hover{background:rgba(255,255,255,0.08);}
        .ytkit-io-button[hidden]{display:none;}
        .ytkit-io-button:disabled{opacity:.5;cursor:default;}
        .ytkit-io-chip:focus-visible,.ytkit-io-input:focus-visible,.ytkit-io-button:focus-visible{outline:2px solid #3ea6ff;outline-offset:1px;}
        html:not([dark]) .ytkit-io-chip{background:#eff6ff;color:#1e40af;border-color:#bfdbfe;}
        html:not([dark]) .ytkit-io-chip[data-set="true"]{background:#fff7ed;color:#9a3412;border-color:#fed7aa;}
        html:not([dark]) .ytkit-io-panel{background:#fff;border-color:rgba(0,0,0,0.14);box-shadow:0 12px 32px rgba(15,23,42,0.2);color:#0f172a;}
        html:not([dark]) .ytkit-io-label{color:#475569;}
        html:not([dark]) .ytkit-io-input{background:#fff;border-color:rgba(0,0,0,0.3);}
        html:not([dark]) .ytkit-io-button{border-color:rgba(0,0,0,0.24);}
        html:not([dark]) .ytkit-io-button:hover{background:rgba(15,23,42,0.06);}
        @media(forced-colors:active){.ytkit-io-chip,.ytkit-io-panel,.ytkit-io-input,.ytkit-io-button{border:1px solid ButtonText;}}
    `;

    function clampSeconds(value) {
        const seconds = Math.floor(Number(value));
        return Number.isFinite(seconds) ? Math.min(MAX_SECONDS, Math.max(0, seconds)) : 0;
    }

    /** Where to move the video now, or null to leave it alone. */
    function nextSkip({ time, duration, intro, outro, introDone, outroDone }) {
        // A live stream has no end to count back from and its start is long gone.
        if (!Number.isFinite(duration) || duration <= 0) return null;
        // On a video shorter than the two together, skipping would eat it whole.
        if (intro + outro >= duration) return null;
        if (intro > 0 && !introDone && time < intro) return { part: 'intro', to: intro };
        if (outro > 0 && !outroDone && time >= duration - outro) return { part: 'outro', to: duration };
        return null;
    }

    function createChannelIntroOutroFeature(deps = {}) {
        const {
            PageTypes = { WATCH: 'watch' },
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            isWatchPagePath = () => false,
            getVideoId = () => '',
            getMainVideoElement = () => null,
            channelSettingsKey = () => '',
            getSettings = () => ({}),
            saveSettings = () => {}
        } = deps;

        return {
            id: 'perChannelIntroOutro',
            name: t('feature_perChannelIntroOutro_name', 'Per-Channel Intro/Outro Skip'),
            description: t('feature_perChannelIntroOutro_desc', 'Skips the start and end of every video on the channels you choose. Set the seconds with the button beside the channel name.'),
            group: 'Video Player',
            icon: 'skip-forward',
            pages: [PageTypes.WATCH],

            _readOffsets(channel) {
                const entry = getSettings()?.[DATA_KEY]?.[channel];
                return {
                    intro: clampSeconds(entry?.introSec),
                    outro: clampSeconds(entry?.outroSec)
                };
            },

            _writeOffsets(channel, intro, outro) {
                if (!channel) return;
                const settings = getSettings();
                const data = { ...(settings[DATA_KEY] || {}) };
                if (intro || outro) data[channel] = { introSec: intro, outroSec: outro, updatedAt: Date.now() };
                else delete data[channel];
                const entries = Object.entries(data);
                if (entries.length > MAX_CHANNELS) {
                    entries.sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0));
                    for (const [key] of entries.slice(MAX_CHANNELS)) delete data[key];
                }
                settings[DATA_KEY] = data;
                saveSettings(settings);
            },

            _currentChannel() {
                const metadata = document.querySelector(WATCH_METADATA);
                for (const selector of [
                    'ytd-video-owner-renderer a[href*="/channel/"], #channel-name a[href*="/channel/"]',
                    'ytd-video-owner-renderer a[href^="/@"], #channel-name a[href^="/@"]'
                ]) {
                    const key = channelSettingsKey(metadata?.querySelector(selector)?.getAttribute('href'));
                    if (key) return key;
                }
                return '';
            },

            _onTimeUpdate() {
                const video = this._video;
                const ad = this._syncAd();
                // Autoplay swaps the next video into the same element before
                // the page moves on, and these are the last one's times.
                if (!video || ad || getVideoId() !== this._videoId) return;
                const { intro, outro } = this._readOffsets(this._channel);
                const time = video.currentTime;
                // Back at the very start after its end was skipped: a looped
                // video, so both ends are due again.
                if (this._outroDone && time < 1 && video.duration === this._outroDuration) {
                    this._introDone = false;
                    this._outroDone = false;
                }
                const skip = nextSkip({
                    time, duration: video.duration, intro, outro,
                    introDone: this._introDone, outroDone: this._outroDone
                });
                // Once past the intro it's done, so rewinding into it plays it.
                if (intro > 0 && time >= intro) this._introDone = true;
                if (!skip) return;
                if (skip.part === 'intro') this._introDone = true;
                else { this._outroDone = true; this._outroDuration = video.duration; }
                try { video.currentTime = skip.to; } catch (_) { /* reason: a source that is still loading refuses a seek */ }
            },

            // An ad plays in the same element, and its time isn't the video's.
            _syncAd() {
                const ad = Boolean(this._video?.closest?.('.ad-showing'));
                for (const use of this._useButtons || []) use.disabled = ad;
                return ad;
            },

            _attach(tries = ATTACH_TRIES) {
                this._attachTimer = null;
                if (!isWatchPagePath()) return;
                const videoId = getVideoId();
                const shown = document.querySelector(WATCH_METADATA)?.getAttribute('video-id');
                // Until the page catches up, the owner row still names the
                // last video's channel, and its times aren't for this one.
                this._channel = shown && shown !== videoId ? '' : this._currentChannel();
                const video = getMainVideoElement();
                if (!this._channel || !video) {
                    if (tries > 1) this._attachTimer = setTimeout(() => this._attach(tries - 1), 1000);
                    return;
                }
                if (videoId !== this._videoId) {
                    this._videoId = videoId;
                    this._outroDone = false;
                    // A link to a moment inside the intro means that moment.
                    this._introDone = /[?&#](?:t|start)=/.test(window.location?.href || '');
                }
                if (video !== this._video) {
                    this._video?.removeEventListener('timeupdate', this._timeListener);
                    this._video = video;
                    video.addEventListener('timeupdate', this._timeListener);
                }
                this._renderChip();
            },

            _detachVideo() {
                this._video?.removeEventListener('timeupdate', this._timeListener);
                this._video = null;
                this._channel = '';
            },

            _chipText({ intro, outro }) {
                if (intro && outro) {
                    return t('introOutroChipBothTpl', 'Skips first {intro} s, last {outro} s')
                        .replace('{intro}', String(intro)).replace('{outro}', String(outro));
                }
                if (intro) return t('introOutroChipIntroTpl', 'Skips first {intro} s').replace('{intro}', String(intro));
                if (outro) return t('introOutroChipOutroTpl', 'Skips last {outro} s').replace('{outro}', String(outro));
                return t('introOutroChipEmpty', 'Skip intro/outro');
            },

            _renderChip() {
                if (!this._chip?.isConnected) {
                    this._chip?.remove?.();
                    const host = document.querySelector(WATCH_METADATA)?.querySelector(OWNER_HOST);
                    if (!host) return;
                    const chip = document.createElement('button');
                    chip.type = 'button';
                    chip.className = 'ytkit-io-chip';
                    chip.title = t('introOutroChipTitle', 'Skip the start or end of every video on this channel');
                    chip.setAttribute('aria-haspopup', 'dialog');
                    chip.setAttribute('aria-expanded', 'false');
                    chip.addEventListener('click', (event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (this._panel) this._closePanel();
                        else this._openPanel();
                    });
                    host.appendChild(chip);
                    this._chip = chip;
                }
                const offsets = this._readOffsets(this._channel);
                this._chip.textContent = this._chipText(offsets);
                this._chip.dataset.set = String(Boolean(offsets.intro || offsets.outro));
            },

            _field(part, label, useLabel) {
                const field = document.createElement('div');
                field.className = 'ytkit-io-field';
                const text = document.createElement('span');
                text.className = 'ytkit-io-label';
                text.textContent = label;
                const row = document.createElement('span');
                row.className = 'ytkit-io-row';
                const input = document.createElement('input');
                input.type = 'number';
                input.min = '0';
                input.max = String(MAX_SECONDS);
                input.step = '1';
                input.inputMode = 'numeric';
                input.className = 'ytkit-io-input';
                input.dataset.part = part;
                input.setAttribute('aria-label', label);
                const use = document.createElement('button');
                use.type = 'button';
                use.className = 'ytkit-io-button';
                use.textContent = useLabel;
                const clear = document.createElement('button');
                clear.type = 'button';
                clear.className = 'ytkit-io-button';
                clear.textContent = t('commonClear', 'Clear');
                clear.setAttribute('aria-label', `${clear.textContent}: ${label}`);
                row.append(input, use, clear);
                field.append(text, row);
                return { field, input, use, clear };
            },

            // It hangs off the page, not the button: YouTube clips the owner row.
            _openPanel() {
                const channel = this._channel;
                if (!channel || !this._chip) return;
                const panel = document.createElement('div');
                panel.className = 'ytkit-io-panel';
                panel.setAttribute('role', 'dialog');
                panel.setAttribute('aria-label', t('introOutroPanelTitle', 'Skip on this channel'));
                const title = document.createElement('div');
                title.className = 'ytkit-io-title';
                title.textContent = t('introOutroPanelTitle', 'Skip on this channel');
                const start = this._field('intro', t('introOutroStartLabel', 'Seconds to skip at the start'), t('introOutroUseStart', 'Skip up to here'));
                const end = this._field('outro', t('introOutroEndLabel', 'Seconds to skip at the end'), t('introOutroUseEnd', 'Skip from here on'));

                const saved = this._readOffsets(channel);
                start.input.value = saved.intro ? String(saved.intro) : '';
                end.input.value = saved.outro ? String(saved.outro) : '';
                start.clear.hidden = !saved.intro;
                end.clear.hidden = !saved.outro;
                const save = () => {
                    const intro = clampSeconds(start.input.value);
                    const outro = clampSeconds(end.input.value);
                    // Setting a number while you watch isn't a request to jump.
                    this._introDone = true;
                    this._outroDone = true;
                    this._outroDuration = this._video?.duration;
                    this._writeOffsets(channel, intro, outro);
                    start.clear.hidden = !intro;
                    end.clear.hidden = !outro;
                    this._renderChip();
                };
                start.input.addEventListener('input', save);
                end.input.addEventListener('input', save);
                start.use.addEventListener('click', (event) => {
                    event.preventDefault();
                    if (this._syncAd()) return;
                    start.input.value = String(clampSeconds(this._video?.currentTime));
                    save();
                });
                end.use.addEventListener('click', (event) => {
                    event.preventDefault();
                    if (this._syncAd()) return;
                    const video = this._video;
                    end.input.value = String(clampSeconds(Math.ceil((video?.duration || 0) - (video?.currentTime || 0))));
                    save();
                });
                for (const { input, clear } of [start, end]) {
                    clear.addEventListener('click', () => {
                        input.value = '';
                        save();
                        input.focus?.({ preventScroll: true });
                    });
                }
                panel.append(title, start.field, end.field);
                document.body.appendChild(panel);
                this._panel = panel;
                this._useButtons = [start.use, end.use];
                this._syncAd();
                this._placePanel();
                this._chip.setAttribute('aria-expanded', 'true');
                start.input.focus?.({ preventScroll: true });

                this._outsideListener = (event) => {
                    if (!panel.contains(event.target) && !this._chip?.contains(event.target)) this._closePanel();
                };
                this._keyListener = (event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        this._closePanel(true);
                        return;
                    }
                    // YouTube's player listens for digits and seeks on them.
                    if (panel.contains(event.target)) event.stopPropagation();
                };
                document.addEventListener('click', this._outsideListener, true);
                document.addEventListener('keydown', this._keyListener, true);
            },

            _closePanel(returnFocus = false) {
                if (this._outsideListener) document.removeEventListener('click', this._outsideListener, true);
                if (this._keyListener) document.removeEventListener('keydown', this._keyListener, true);
                this._outsideListener = null;
                this._keyListener = null;
                this._panel?.remove();
                this._panel = null;
                this._useButtons = null;
                this._chip?.setAttribute?.('aria-expanded', 'false');
                if (returnFocus) this._chip?.focus?.({ preventScroll: true });
            },

            // Page coordinates, so the panel scrolls along with its button.
            _placePanel() {
                const chip = this._chip.getBoundingClientRect();
                const box = this._panel.getBoundingClientRect();
                const gap = 6;
                const fitsBelow = chip.bottom + gap + box.height <= window.innerHeight;
                const top = fitsBelow || chip.top < box.height + gap ? chip.bottom + gap : chip.top - gap - box.height;
                const left = Math.max(8, Math.min(chip.left, window.innerWidth - box.width - 8));
                this._panel.style.top = `${Math.round(top + window.scrollY)}px`;
                this._panel.style.left = `${Math.round(left + window.scrollX)}px`;
            },

            init() {
                this._video = null;
                this._channel = '';
                this._videoId = '';
                this._introDone = false;
                this._outroDone = false;
                this._timeListener = () => this._onTimeUpdate();
                this._styleElement = injectStyle(STYLES, 'channel-intro-outro', true);
                addNavigateRule(FEATURE_ID, () => {
                    // YouTube also refreshes a page in place, which must not
                    // close the form someone is typing in.
                    if (this._channel && this._chip?.isConnected && getVideoId() === this._videoId
                        && getMainVideoElement() === this._video) return;
                    this._closePanel();
                    this._detachVideo();
                    // It names the last channel's times until the new one is known.
                    this._chip?.remove?.();
                    this._chip = null;
                    if (this._attachTimer) clearTimeout(this._attachTimer);
                    this._attachTimer = setTimeout(() => this._attach(), ATTACH_DELAY_MS);
                });
            },

            destroy() {
                removeNavigateRule(FEATURE_ID);
                if (this._attachTimer) clearTimeout(this._attachTimer);
                this._attachTimer = null;
                this._closePanel();
                this._detachVideo();
                this._chip?.remove?.();
                this._chip = null;
                this._timeListener = null;
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const surface = Object.freeze({ createChannelIntroOutroFeature, nextSkip });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.channelIntroOutro = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
