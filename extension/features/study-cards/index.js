/**
 * Astra Deck: Study Cards from Captions
 *
 * Save line keeps the caption line on screen, the second subtitle line when
 * Dual Subtitles shows one, a link to that moment and, if wanted, a still of
 * the frame. Export writes a CSV that Anki 2.1.54+ imports as is (Front,
 * Back, Tags) and, beside it, a ZIP of the stills to copy into Anki's
 * collection.media folder. Cards stay in this browser: they live in
 * `ytkit-study-cards` (core/persisted-domains.js registers it, so backup,
 * restore and Clear data cover it) and nothing is sent anywhere. The
 * userscript saves text only and exports the CSV.
 *
 * The idea comes from youtube2Anki by dobladov (https://github.com/dobladov/youtube2Anki) and asbplayer
 * by killergerbah (https://github.com/killergerbah/asbplayer).
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'ytkit-study-cards';
    const FRAME_WIDTH = 480;
    // A line that left the screen this recently is still the one meant.
    const RECENT_LINE_SECONDS = 4;
    const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
    // The checks and caps live in core/persisted-domains.js, which the
    // popup and background load too, so an imported backup gets them.
    const persisted = () => globalThis.YTKitCore?.persistedDomains || {};
    const LIMITS = () => persisted().STUDY_CARD_LIMITS || { maxCards: 500, maxTotalChars: 16 * 1024 * 1024, maxImageChars: 300 * 1024, imagePrefix: 'data:image/jpeg;base64,' };
    const sanitizeStudyCards = (value) => (typeof persisted().sanitizeStudyCards === 'function'
        ? persisted().sanitizeStudyCards(value)
        : []);
    const cleanText = (value, max = 500) => String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

    function cardsSize(cards) {
        return cards.reduce((sum, card) => sum + card.front.length + card.back.length + card.title.length + card.image.length, 0);
    }

    // YouTube draws a caption as .caption-visual-line spans holding
    // .ytp-caption-segment spans; reading both would say every line twice.
    function readCaptionText(root) {
        if (!root?.querySelectorAll) return '';
        let parts = Array.from(root.querySelectorAll('.caption-visual-line'));
        if (parts.length === 0) parts = Array.from(root.querySelectorAll('.ytp-caption-segment'));
        return cleanText(parts.map((part) => part.textContent || '').join(' '));
    }

    function readSecondLine(root) {
        const layer = root?.querySelector?.('.ytkit-dual-subtitles-layer');
        if (!layer || layer.hidden) return '';
        return cleanText(layer.textContent);
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // The file is HTML to Anki, so a leading = + - @ can be written as an
    // entity: Anki shows the character, and a spreadsheet opening the same
    // file sees text instead of a formula.
    function ankiField(html) {
        const guarded = String(html).replace(/^[=+\-@\t\r]/, (character) => `&#${character.charCodeAt(0)};`);
        return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
    }

    function formatClock(seconds) {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const rest = String(total % 60).padStart(2, '0');
        return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
    }

    function cardLink(card) {
        return `https://www.youtube.com/watch?v=${card.videoId}&t=${card.time}s`;
    }

    function imageName(card) {
        return `astra-card-${card.id}.jpg`;
    }

    function buildAnkiCsv(cards, options = {}) {
        const withImages = options.images !== false;
        const lines = ['#separator:Comma', '#html:true', '#columns:Front,Back,Tags', '#tags column:3'];
        for (const card of cards) {
            const back = [];
            if (card.back) back.push(escapeHtml(card.back));
            const label = `${card.title || card.videoId} ${formatClock(card.time)}`;
            back.push(`<a href="${escapeHtml(cardLink(card))}">${escapeHtml(label)}</a>`);
            if (withImages && card.image) back.push(`<img src="${imageName(card)}">`);
            lines.push([
                ankiField(escapeHtml(card.front)),
                ankiField(back.join('<br>')),
                ankiField(`astra-deck yt-${card.videoId}`)
            ].join(','));
        }
        return `${lines.join('\r\n')}\r\n`;
    }

    // ── A ZIP with stored (uncompressed) entries: JPEGs don't shrink anyway.
    const CRC_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n += 1) {
            let c = n;
            for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xffffffff;
        for (let index = 0; index < bytes.length; index += 1) crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
        return (crc ^ 0xffffffff) >>> 0;
    }

    function dosDateTime(date) {
        const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
        const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
        return { time, day };
    }

    function createStoredZip(files, date = new Date()) {
        const encoder = new TextEncoder();
        const { time, day } = dosDateTime(date);
        const locals = [];
        const centrals = [];
        let offset = 0;
        for (const file of files) {
            const name = encoder.encode(file.name);
            const data = file.bytes;
            const crc = crc32(data);
            const local = new Uint8Array(30 + name.length);
            const view = new DataView(local.buffer);
            view.setUint32(0, 0x04034b50, true);
            view.setUint16(4, 20, true);
            view.setUint16(6, 0x0800, true); // UTF-8 names
            view.setUint16(8, 0, true);      // stored
            view.setUint16(10, time, true);
            view.setUint16(12, day, true);
            view.setUint32(14, crc, true);
            view.setUint32(18, data.length, true);
            view.setUint32(22, data.length, true);
            view.setUint16(26, name.length, true);
            local.set(name, 30);
            const central = new Uint8Array(46 + name.length);
            const cview = new DataView(central.buffer);
            cview.setUint32(0, 0x02014b50, true);
            cview.setUint16(4, 20, true);
            cview.setUint16(6, 20, true);
            cview.setUint16(8, 0x0800, true);
            cview.setUint16(10, 0, true);
            cview.setUint16(12, time, true);
            cview.setUint16(14, day, true);
            cview.setUint32(16, crc, true);
            cview.setUint32(20, data.length, true);
            cview.setUint32(24, data.length, true);
            cview.setUint16(28, name.length, true);
            cview.setUint32(42, offset, true);
            central.set(name, 46);
            locals.push(local, data);
            centrals.push(central);
            offset += local.length + data.length;
        }
        const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
        const end = new Uint8Array(22);
        const eview = new DataView(end.buffer);
        eview.setUint32(0, 0x06054b50, true);
        eview.setUint16(8, files.length, true);
        eview.setUint16(10, files.length, true);
        eview.setUint32(12, centralSize, true);
        eview.setUint32(16, offset, true);
        const out = new Uint8Array(offset + centralSize + end.length);
        let at = 0;
        for (const part of [...locals, ...centrals, end]) {
            out.set(part, at);
            at += part.length;
        }
        return out;
    }

    function dataUrlToBytes(dataUrl) {
        const base64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1);
        const binary = typeof atob === 'function' ? atob(base64) : Buffer.from(base64, 'base64').toString('binary');
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
        return bytes;
    }

    function newCardId() {
        const random = new Uint32Array(2);
        if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(random);
        else { random[0] = Math.floor(Math.random() * 0xffffffff); random[1] = Math.floor(Math.random() * 0xffffffff); }
        return `${Date.now().toString(36)}${random[0].toString(36)}`.slice(0, 20);
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICONS = Object.freeze({
        save: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1zm5 4v3H8v2h3v3h2v-3h3v-2h-3V7z',
        export: 'M5 20h14v-2H5v2zm7-3 5-5h-3V4h-4v8H7l5 5z'
    });

    function createStudyCardsFeatures(deps = {}) {
        const t = typeof deps.t === 'function' ? deps.t : (_key, fallback) => fallback;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const getCards = typeof deps.getCards === 'function' ? deps.getCards : () => [];
        const setCards = typeof deps.setCards === 'function' ? deps.setCards : () => true;
        const getVideoId = typeof deps.getVideoId === 'function' ? deps.getVideoId : () => '';
        const getVideoTitle = typeof deps.getVideoTitle === 'function' ? deps.getVideoTitle : () => '';
        const getMainVideoElement = typeof deps.getMainVideoElement === 'function'
            ? deps.getMainVideoElement
            : () => doc?.querySelector?.('#movie_player video') || null;
        const getSettings = typeof deps.getSettings === 'function' ? deps.getSettings : () => ({});
        const exportFile = typeof deps.exportFile === 'function' ? deps.exportFile : () => {};
        const toast = typeof deps.showToast === 'function' ? deps.showToast : () => {};
        const addNavigateRule = typeof deps.addNavigateRule === 'function' ? deps.addNavigateRule : () => {};
        const removeNavigateRule = typeof deps.removeNavigateRule === 'function' ? deps.removeNavigateRule : () => {};
        const setTimer = typeof deps.setTimeout === 'function' ? deps.setTimeout : (fn, ms) => setTimeout(fn, ms);
        const clearTimer = typeof deps.clearTimeout === 'function' ? deps.clearTimeout : (id) => clearTimeout(id);
        const isExtension = deps.isExtension !== false;
        const now = typeof deps.now === 'function' ? deps.now : () => new Date();
        const readCards = () => sanitizeStudyCards(getCards());

        const parent = {
            id: 'captionStudyCards',
            name: t('feature_captionStudyCards_name', 'Study Cards from Captions'),
            description: t('feature_captionStudyCards_desc', 'Adds Save line and Export buttons to the player controls. Save line keeps the caption line on screen, the second subtitle line when Dual Subtitles shows one, a link to that moment and a still of the frame. Export writes a CSV that Anki imports, with the stills in a ZIP to copy into Anki\u2019s collection.media folder. Nothing leaves your browser.'),
            group: 'Video Player',
            icon: 'book-open',
            pages: deps.pages,
            _video: null,
            _onTime: null,
            _last: null,
            _saveButton: null,
            _exportButton: null,
            _injectTimer: null,
            _injectTries: 0,

            _player() { return doc?.querySelector?.('#movie_player') || null; },

            // Remembers the last line shown, so Save line still works a moment
            // after it's gone (Caption Study Mode pauses right as it ends).
            _sample() {
                const player = this._player();
                const text = readCaptionText(player);
                const time = Number(this._video?.currentTime) || 0;
                if (!text) return;
                if (!this._last || this._last.text !== text || this._last.videoId !== getVideoId()) {
                    this._last = { text, since: time, seen: time, second: readSecondLine(player), videoId: getVideoId() };
                } else if (time < this._last.since || time - this._last.seen > RECENT_LINE_SECONDS) {
                    // Seeking back into the line (Replay line does), or meeting
                    // the same words later on, shows it again from here. The
                    // second line is read fresh, since the same words later can
                    // carry another translation; the next sample fills it in.
                    this._last = { ...this._last, since: time, seen: time, second: readSecondLine(player) };
                } else {
                    this._last.seen = time;
                    this._last.second = readSecondLine(player) || this._last.second;
                }
            },

            _attachVideo() {
                let video = null;
                try { video = getMainVideoElement(); } catch (_) { video = null; }
                if (video === this._video) return;
                if (this._video && this._onTime) this._video.removeEventListener?.('timeupdate', this._onTime);
                this._video = video || null;
                this._onTime = video ? () => this._sample() : null;
                if (video && this._onTime) video.addEventListener?.('timeupdate', this._onTime);
            },

            _frame() {
                const video = this._video;
                if (!isExtension || getSettings()?.captionStudyCardFrames === false) return '';
                if (!video?.videoWidth || !video?.videoHeight || !doc?.createElement) return '';
                try {
                    const canvas = doc.createElement('canvas');
                    canvas.width = Math.min(FRAME_WIDTH, video.videoWidth);
                    canvas.height = Math.round(canvas.width * (video.videoHeight / video.videoWidth));
                    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
                    const image = canvas.toDataURL('image/jpeg', 0.8);
                    return image.startsWith(LIMITS().imagePrefix) && image.length <= LIMITS().maxImageChars ? image : '';
                } catch (_) {
                    // reason: a frame the browser won't read back just means a card without a still
                    return '';
                }
            },

            save() {
                const videoId = String(getVideoId() || '');
                if (!VIDEO_ID.test(videoId)) return null;
                this._attachVideo();
                this._sample();
                const time = Number(this._video?.currentTime) || 0;
                const last = this._last;
                const recent = last && last.videoId === videoId && time - last.seen <= RECENT_LINE_SECONDS && time >= last.since - 1;
                if (!recent) {
                    toast(t('studyCardNoLine', 'There\u2019s no caption line to save. Turn captions on and try again.'), '#f59e0b');
                    return null;
                }
                const cards = readCards();
                const card = {
                    id: newCardId(),
                    videoId,
                    time: Math.floor(last.since),
                    title: cleanText(getVideoTitle(), 200),
                    front: last.text,
                    back: last.second || '',
                    image: this._frame(),
                    savedAt: now().toISOString()
                };
                if (cards.length >= LIMITS().maxCards || cardsSize(cards) + cardsSize([card]) > LIMITS().maxTotalChars) {
                    toast(t('studyCardFull', 'Study cards are full. Export them and delete the saved ones to save more.'), '#ef4444', {
                        action: { text: t('studyCardExport', 'Export cards'), onClick: () => this.exportCards() }
                    });
                    return null;
                }
                const next = [...cards, card];
                if (setCards(next) === false) {
                    toast(t('studyCardSaveFailed', 'The card couldn\u2019t be saved. Browser storage may be full.'), '#ef4444');
                    return null;
                }
                this._updateExportButton(next.length);
                toast(t('studyCardSaved', 'Line saved. {count} study cards.').replace('{count}', () => String(next.length)), '#22c55e', {
                    action: {
                        text: t('undo', 'Undo'),
                        onClick: () => {
                            const kept = readCards().filter((item) => item.id !== card.id);
                            setCards(kept);
                            this._updateExportButton(kept.length);
                        }
                    }
                });
                return card;
            },

            exportCards() {
                const cards = readCards();
                if (cards.length === 0) {
                    toast(t('studyCardNone', 'No study cards saved yet.'), '#f59e0b');
                    return null;
                }
                const stamp = now().toISOString().slice(0, 10);
                const withImages = isExtension && cards.some((card) => card.image);
                exportFile(`astra-deck-study-cards-${stamp}.csv`, buildAnkiCsv(cards, { images: withImages }), 'text/csv;charset=utf-8');
                if (withImages) {
                    const files = cards.filter((card) => card.image).map((card) => ({ name: imageName(card), bytes: dataUrlToBytes(card.image) }));
                    exportFile(`astra-deck-study-cards-${stamp}-pictures.zip`, createStoredZip(files, now()), 'application/zip');
                }
                const message = withImages
                    ? t('studyCardExportedPictures', 'Exported {count} study cards. Copy the pictures from the ZIP into Anki\u2019s collection.media folder, then import the CSV.')
                    : t('studyCardExported', 'Exported {count} study cards. Import the CSV in Anki.');
                toast(message.replace('{count}', () => String(cards.length)), '#22c55e', {
                    action: {
                        text: t('studyCardDeleteSaved', 'Delete saved cards'),
                        // Only the exported cards go, and Undo merges them back
                        // into the store as it is then: a card saved in the
                        // meantime, here or in another tab, stays either way.
                        onClick: () => {
                            const exported = new Set(cards.map((card) => card.id));
                            const current = readCards();
                            const removed = current.filter((card) => exported.has(card.id));
                            const kept = current.filter((card) => !exported.has(card.id));
                            if (setCards(kept) === false) {
                                toast(t('studyCardSaveFailed', 'The card couldn\u2019t be saved. Browser storage may be full.'), '#ef4444');
                                return;
                            }
                            this._updateExportButton(kept.length);
                            toast(t('studyCardDeleted', 'Saved study cards deleted.'), '#22c55e', {
                                action: {
                                    text: t('undo', 'Undo'),
                                    onClick: () => {
                                        const latest = readCards();
                                        const present = new Set(latest.map((card) => card.id));
                                        const merged = [...removed.filter((card) => !present.has(card.id)), ...latest];
                                        // Cards saved since can fill the store; the limits
                                        // hold for Undo as they do for Save line.
                                        if (merged.length > LIMITS().maxCards || cardsSize(merged) > LIMITS().maxTotalChars) {
                                            toast(t('studyCardFull', 'Study cards are full. Export them and delete the saved ones to save more.'), '#ef4444');
                                            return;
                                        }
                                        if (setCards(merged) === false) {
                                            toast(t('studyCardSaveFailed', 'The card couldn\u2019t be saved. Browser storage may be full.'), '#ef4444');
                                            return;
                                        }
                                        this._updateExportButton(merged.length);
                                    }
                                }
                            });
                        }
                    }
                });
                return { cards: cards.length, pictures: withImages };
            },

            _button(kind, label, onClick) {
                const button = doc.createElement('button');
                button.type = 'button';
                button.className = `ytp-button ytkit-player-btn ytkit-study-card-${kind}`;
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
                    path.setAttribute('d', ICONS[kind]);
                    svg.appendChild(path);
                    button.appendChild(svg);
                }
                button.addEventListener('click', (event) => {
                    onClick();
                    // A mouse click leaves focus here, and the next Space would
                    // press this button again instead of pausing.
                    if (event?.detail > 0) button.blur?.();
                });
                button.addEventListener('keydown', (event) => {
                    if (event?.key === ' ' || event?.key === 'Enter') event.stopPropagation?.();
                });
                return button;
            },

            _updateExportButton(count = readCards().length) {
                const button = this._exportButton;
                if (!button) return;
                const label = t('studyCardExportCount', 'Export {count} study cards').replace('{count}', () => String(count));
                button.title = label;
                button.setAttribute('aria-label', label);
                button.hidden = count === 0;
            },

            _inject() {
                if (!doc?.createElement) return;
                const raw = doc.querySelector?.('#movie_player .ytp-right-controls');
                const controls = raw && !raw.closest?.('ytd-video-preview, #inline-preview-player') ? raw : null;
                if (!controls) {
                    if (this._injectTries < 5 && !this._injectTimer) {
                        this._injectTries += 1;
                        this._injectTimer = setTimer(() => {
                            this._injectTimer = null;
                            this._inject();
                        }, 1000);
                    }
                    return;
                }
                this._injectTries = 0;
                this._attachVideo();
                if (this._saveButton && controls.contains?.(this._saveButton)) return;
                this._removeButtons();
                this._saveButton = this._button('save', t('studyCardSave', 'Save line as a study card'), () => this.save());
                this._exportButton = this._button('export', t('studyCardExport', 'Export cards'), () => this.exportCards());
                controls.insertBefore(this._exportButton, controls.firstChild);
                controls.insertBefore(this._saveButton, controls.firstChild);
                this._updateExportButton();
            },

            _removeButtons() {
                this._saveButton?.remove?.();
                this._exportButton?.remove?.();
                this._saveButton = null;
                this._exportButton = null;
            },

            init() {
                addNavigateRule(this.id, () => {
                    this._last = null;
                    this._injectTries = 0;
                    this._inject();
                });
                this._inject();
            },

            destroy() {
                removeNavigateRule(this.id);
                if (this._injectTimer) clearTimer(this._injectTimer);
                this._injectTimer = null;
                if (this._video && this._onTime) this._video.removeEventListener?.('timeupdate', this._onTime);
                this._video = null;
                this._onTime = null;
                this._last = null;
                this._removeButtons();
            }
        };

        const frames = {
            id: 'captionStudyCardFrames',
            name: t('feature_captionStudyCardFrames_name', 'Save a Still with Each Card'),
            description: t('feature_captionStudyCardFrames_desc', 'Keeps a small picture of the video frame with each study card. The userscript saves text only.'),
            group: 'Video Player',
            icon: 'image',
            isSubFeature: true,
            parentId: 'captionStudyCards',
            init() {},
            destroy() {}
        };
        return [parent, frames];
    }

    const surface = Object.freeze({
        STORAGE_KEY,
        buildAnkiCsv,
        createStoredZip,
        createStudyCardsFeatures,
        crc32,
        dataUrlToBytes,
        readCaptionText
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.studyCards = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
