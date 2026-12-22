(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.parseCompactCount && core.escapeRegExp && core.isUpcomingCardText && core.cardTextWithoutByline && core.isWatchedCard && core.readWatchedPercent && core.readClockText && core.readDurationText) return;

    function hex(value, width = 2) {
        return value.toString(16).padStart(width, '0');
    }

    // RegExp.escape() is the platform path. The fallback follows the
    // standard's important edge cases: a leading ASCII letter/digit is
    // hex-escaped so it cannot merge with a preceding escape, and punctuators
    // such as '-' use \x escapes because `\\-` is invalid in a Unicode regex.
    function escapeRegExp(value) {
        const text = String(value ?? '');
        const nativeEscape = globalThis.RegExp?.escape;
        if (typeof nativeEscape === 'function') return nativeEscape(text);

        const syntax = new Set(['^', '$', '\\', '.', '*', '+', '?', '(', ')', '[', ']', '{', '}', '|', '/']);
        const punctuators = new Set([',', '-', '=', '<', '>', '#', '&', '!', '%', ':', ';', '@', '~', "'", '`', '"']);
        let output = '';
        for (let index = 0; index < text.length; index += 1) {
            const char = text[index];
            const code = text.charCodeAt(index);
            if (index === 0 && /[A-Za-z0-9]/.test(char)) {
                output += `\\x${hex(code)}`;
            } else if (syntax.has(char)) {
                output += `\\${char}`;
            } else if (punctuators.has(char)) {
                output += `\\x${hex(code)}`;
            } else if (char === '\f') {
                output += '\\f';
            } else if (char === '\n') {
                output += '\\n';
            } else if (char === '\r') {
                output += '\\r';
            } else if (char === '\t') {
                output += '\\t';
            } else if (char === '\v') {
                output += '\\v';
            } else if (char === ' ') {
                output += '\\x20';
            } else if (code === 0x2028 || code === 0x2029) {
                output += `\\u${hex(code, 4)}`;
            } else if (code >= 0xd800 && code <= 0xdbff
                && index + 1 < text.length
                && text.charCodeAt(index + 1) >= 0xdc00
                && text.charCodeAt(index + 1) <= 0xdfff) {
                output += char + text[index + 1];
                index += 1;
            } else if (code >= 0xd800 && code <= 0xdfff) {
                output += `\\u${hex(code, 4)}`;
            } else {
                output += char;
            }
        }
        return output;
    }

    // YouTube localizes the words around a count, and may also localize the
    // compact suffix (for example "1,2 Mio. Aufrufe" or "12.3万 回視聴").
    // Keep the parser structural: find a numeric token adjacent to a known
    // count label, then normalize its locale-specific separators/suffix.
    const VIEW_COUNT_LABELS = /(?:views?|watching|aufrufe?|ansichten?|visualizaciones?|vues?|visualizações?|visualizzazioni?|просмотр(?:а|ов|ы)?|回視聴|視聴回数|조회수|观看次数?|播放次数?|المشاهدات?|مشاهدة)/i;
    const DEFAULT_NO_COUNT = /(?:\bno\s+views?\b|\bkeine[nr]?\s+aufrufe?\b|\bkeine\s+ansichten?\b|\bkeine\s+visualisierungen\b|нет\s+просмотров|視聴回数\s*(?:なし|ありません)|조회수\s*없음|(?:没有|暂无)观看次数|(?:لا\s+)?مشاهدات)/i;
    const SUFFIX_SOURCE = '(k|m|b|tsd\\.?|mio\\.?|mrd\\.?|md|mln\\.?|mld\\.?|tys\\.?|rb|jt|тыс\\.?|млн\\.?|млрд\\.?|mil|mille|thousand|million(?:s|en)?|billion(?:s)?|milliard(?:s|en)?|千|万|億|亿|천|만|억|ألف|مليون|مليار)';
    const TOKEN_SOURCE = `(\\d[\\d\\s.,]*)(?:\\s*${SUFFIX_SOURCE})?`;
    const DIGIT_RANGES = Object.freeze([
        [0x0660, 0x0669], // Arabic-Indic
        [0x06f0, 0x06f9], // Eastern Arabic-Indic
        [0x0966, 0x096f], // Devanagari
        [0x09e6, 0x09ef], // Bengali
        [0x0e50, 0x0e59], // Thai
        [0xff10, 0xff19]  // Fullwidth
    ]);

    function normalizeDigits(value) {
        return Array.from(String(value), char => {
            const code = char.codePointAt(0);
            for (const [start, end] of DIGIT_RANGES) {
                if (code >= start && code <= end) return String(code - start);
            }
            return char;
        }).join('');
    }

    function cloneRegex(pattern) {
        if (!pattern || typeof pattern.source !== 'string' || typeof pattern.flags !== 'string') return null;
        return new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ''));
    }

    function matchCountLabel(raw, labels) {
        const regex = cloneRegex(labels);
        return regex ? raw.match(regex) : null;
    }

    function parseSuffix(value) {
        const key = String(value || '').toLowerCase().replace(/\./g, '');
        return {
            k: 1e3,
            m: 1e6,
            b: 1e9,
            tsd: 1e3,
            mio: 1e6,
            mrd: 1e9,
            md: 1e9,
            mln: 1e6,
            mld: 1e9,
            tys: 1e3,
            rb: 1e3,
            jt: 1e6,
            'тыс': 1e3,
            'млн': 1e6,
            'млрд': 1e9,
            mil: 1e3,
            mille: 1e3,
            // Spelled out in the aria-label of YouTube's 2026-09 cards
            // ("186 thousand views"), where the visible text is just "186K".
            thousand: 1e3,
            million: 1e6,
            millions: 1e6,
            billion: 1e9,
            billions: 1e9,
            millionen: 1e6,
            milliard: 1e9,
            milliards: 1e9,
            milliarden: 1e9,
            '千': 1e3,
            '万': 1e4,
            '億': 1e8,
            '亿': 1e8,
            '천': 1e3,
            '만': 1e4,
            '억': 1e8,
            'ألف': 1e3,
            'مليون': 1e6,
            'مليار': 1e9
        }[key] || 1;
    }

    function normalizeNumber(value, hasSuffix) {
        let numeric = String(value || '').replace(/[\s\u00a0\u202f]/g, '');
        const comma = numeric.lastIndexOf(',');
        const dot = numeric.lastIndexOf('.');

        if (comma > -1 && dot > -1) {
            const decimal = comma > dot ? ',' : '.';
            const grouping = decimal === ',' ? /\./g : /,/g;
            numeric = numeric.replace(grouping, '');
            if (decimal === ',') numeric = numeric.replace(',', '.');
        } else if (comma > -1) {
            const groups = numeric.split(',');
            const groupedInteger = groups.length > 1
                && groups.slice(1).every(group => group.length === 3);
            numeric = groupedInteger ? groups.join('') : numeric.replace(/,/g, '.');
        } else if (dot > -1 && !hasSuffix) {
            const groups = numeric.split('.');
            const groupedInteger = groups.length > 1
                && groups.slice(1).every(group => group.length === 3);
            if (groupedInteger) numeric = groups.join('');
        }
        return numeric;
    }

    function readToken(text, anchored = false, endOnly = false) {
        const regex = new RegExp(`${anchored ? '^' : ''}${TOKEN_SOURCE}\\s*${anchored || endOnly ? '$' : ''}`, 'i');
        const match = String(text || '').match(regex);
        if (!match) return null;
        const suffix = match[2] || '';
        const numeric = normalizeNumber(match[1], !!suffix);
        const number = Number.parseFloat(numeric);
        if (!Number.isFinite(number)) return null;
        return { number, suffix };
    }

    function findToken(raw, labels, allowBare) {
        const label = matchCountLabel(raw, labels);
        if (label) {
            const before = readToken(raw.slice(0, label.index), false, true);
            if (before) return before;
            const after = readToken(raw.slice(label.index + label[0].length).trimStart(), false);
            if (after) return after;
        }

        // A bare numeric token is accepted only when the caller explicitly
        // opts in and the whole candidate is the token. This keeps a title
        // such as "Top 5 videos" from becoming a view count.
        if (allowBare) return readToken(raw.trim(), true);
        return null;
    }

    // Canonical parser for YouTube compact view / watcher counts.
    //
    // Handles comma-grouped integers ("1,234 views" -> 1234), K/M/B and
    // localized suffixes ("1,2 Mio. Aufrufe", "12.3万 回視聴"), "No views"
    // and live "watching" counts. Returns `missingValue` (default null) when
    // the text carries no parseable count, so callers can distinguish "no
    // data" from "0 views". `options.labels` can be supplied for another
    // count type, such as localized subscriber metadata.
    function parseCompactCount(text, missingValue = null, options = {}) {
        const raw = normalizeDigits(String(text || '')
            .replace(/[\u00a0\u202f]/g, ' ')
            .replace(/\u066c/g, ',')
            .replace(/\u066b/g, '.')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase());
        // Empty/whitespace input is "no data", not "0 views". A card read
        // before Polymer hydrates renders no metadata text at all, and the
        // consumers guard on `!== null` precisely so a pre-hydration card is
        // not mistaken for a zero-view one.
        if (!raw) return missingValue;

        const labels = options.labels || VIEW_COUNT_LABELS;
        const zeroPattern = options.zeroPattern === undefined ? DEFAULT_NO_COUNT : options.zeroPattern;
        if (zeroPattern && cloneRegex(zeroPattern)?.test(raw)) return 0;

        const token = findToken(raw, labels, options.allowBare === true);
        if (!token) return missingValue;
        return Math.round(token.number * parseSuffix(token.suffix));
    }

    // NFD splits accents off Latin and Cyrillic letters so \p{M} can drop
    // them. It also splits Hangul into Jamo, which are letters, so NFC puts
    // the syllables back. Kana voicing marks (U+3099, U+309A) are kept and
    // recompose: dropping them turned ライブ (live) into ライフ (life). Arabic
    // hamza and Cyrillic й still fold, which is why the pattern below is
    // folded the same way.
    const FOLDED_MARK = /(?![゙゚])\p{M}/gu;
    function foldCardText(text) {
        return String(text || '').normalize('NFD').replace(FOLDED_MARK, '').normalize('NFC');
    }

    // The words a card uses for a premiere or a scheduled stream. A 2026-09
    // lockup carries no structural marker for either: an "Upcoming" badge and
    // a "Scheduled for" or "Premieres" row are all there is, so Video Hider,
    // Watch Feed and Hide Planned Livestreams all read the words. Every term
    // is future-anchored, because a match hides the card: a bare "premiere"
    // also reads "Premiered 7 hours ago" and a channel called "Premiere Gal",
    // and the bare premiere word in Spanish, Russian, Japanese, Chinese and
    // Arabic names a finished premiere as well, so those languages rely on
    // their upcoming badge and scheduled row instead. A Latin-script "starts
    // in" phrase needs its number and the Arabic badge word must stand alone,
    // because channel names like "Life Starts In Kitchen" and "الجيل القادم"
    // carry them. The readers also leave the byline out (below).
    const UPCOMING_CARD_PATTERN = new RegExp(foldCardText(String.raw`(?:\b(?:upcoming|scheduled for|premieres|set reminder|starts in \d+|waiting for|live in \d+|próximamente|programad[ao] para|em breve|establecer recordatorio|comienza en \d+|à venir|programmé pour|planifié pour|prévue? pour|définir un rappel|commence dans \d+|in programma|programmat[oa] per|imposta promemoria|inizia tra \d+|bevorstehend|anstehend|geplant für|erinnerung festlegen|beginnt in \d+)\b|запланир|планируемая дата|(?<![а-я])скоро(?![а-я])|состоится|напомнить|начнётся через|近日公開|配信予定|公開予定|リマインダー|開始まで|예정|예약됨|알림 설정|\d+\s*(?:초|분|시간|일)\s*후 시작|即将|预定|设置提醒|开始于|(?<![؀-ۿ])قادمة?(?![؀-ۿ])|الفيديوهات القادمة|سيتم بثه مباشرة|مجدول|تعيين تذكير|يبدأ خلال)`), 'i');

    function isUpcomingCardText(text) {
        return UPCOMING_CARD_PATTERN.test(foldCardText(text));
    }

    // A channel name is not metadata, so the readers above skip the byline:
    // "Le meilleur est à venir" names a channel, not a schedule. A meta block
    // holds it in ytd-channel-name. A lockup prints it as an unlabelled first
    // row (the views and date text spans carry spelled-out aria-labels; a
    // verified badge's label doesn't count), and channel pages print none.
    // Video Hider drops row 0 by the same rule.
    // Returns the node's text with the byline cut, or '' for a node inside it.
    const BYLINE_SELECTOR = 'ytd-channel-name, #byline-container';
    const LOCKUP_MODEL_SELECTOR = 'yt-content-metadata-view-model';
    const LOCKUP_ROW_SELECTOR = '.ytContentMetadataViewModelMetadataRow, .yt-content-metadata-view-model__metadata-row';
    const LOCKUP_LABELLED_TEXT_SELECTOR = '.ytContentMetadataViewModelMetadataText[aria-label], .yt-content-metadata-view-model__metadata-text[aria-label]';
    function lockupBylineRow(model) {
        const rows = Array.from(model?.querySelectorAll?.(LOCKUP_ROW_SELECTOR) || []);
        return rows.length > 1 && !rows[0].querySelector?.(LOCKUP_LABELLED_TEXT_SELECTOR) ? rows[0] : null;
    }
    function cardTextWithoutByline(node) {
        if (!node || node.closest?.(BYLINE_SELECTOR)) return '';
        let text = String(node.textContent || '');
        const byline = lockupBylineRow(node.closest?.(LOCKUP_MODEL_SELECTOR));
        if (byline) {
            if (node.closest?.(LOCKUP_ROW_SELECTOR) === byline) return '';
            if (Array.from(node.querySelectorAll?.(LOCKUP_ROW_SELECTOR) || []).includes(byline)) {
                text = text.replace(byline.textContent || '', ' ');
            }
        }
        for (const cut of node.querySelectorAll?.(BYLINE_SELECTOR) || []) text = text.replace(cut.textContent || '', ' ');
        return text;
    }

    // A card's watched bar, which YouTube draws differently by card: a lockup's
    // segment on the home feed and watch sidebar, and a resume overlay on search
    // results that went from ytd- to ytw- and lost its #progress on the way. Older
    // renderers keep #progress. Every one carries the percent as a CSS width.
    const WATCHED_BAR_SELECTOR = [
        '.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment',
        '.ytwThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress',
        '#progress',
        'ytd-thumbnail-overlay-resume-playback-renderer [style*="width"]'
    ].join(', ');
    // The bar's host appears before the bar has a width, and already means watched.
    const WATCHED_CARD_SELECTOR = [
        WATCHED_BAR_SELECTOR,
        '.ytThumbnailOverlayProgressBarHostWatchedProgressBar',
        'ytw-thumbnail-overlay-resume-playback-renderer',
        'ytd-thumbnail-overlay-resume-playback-renderer'
    ].join(', ');

    function isWatchedCard(card) {
        return !!card?.querySelector?.(WATCHED_CARD_SELECTOR);
    }

    function readWatchedPercent(card) {
        const bar = card?.querySelector?.(WATCHED_BAR_SELECTOR);
        if (!bar) return 0;
        const ariaNow = Number(bar.getAttribute?.('aria-valuenow'));
        if (Number.isFinite(ariaNow) && ariaNow > 0) return Math.min(100, ariaNow);
        // Only a percent counts: a width of "120px" says nothing about how much was watched.
        const width = bar.style?.width || '';
        const percent = /(\d+(?:\.\d+)?)\s*%/.exec(String(width));
        return percent ? Math.min(100, Number(percent[1])) : 0;
    }

    // A time YouTube drew: "8:24", "1:02:03", or with dots in Danish, Finnish and
    // Indonesian ("8.24"). An old-style thumbnail badge holds the same time
    // twice, so its text runs together as "8:248:24". Returns it with colons, or
    // '' for anything that isn't only a time.
    const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
    const CLOCK_TEXT = /^\d{1,3}(?:[:.]\d{2}){1,2}$/;
    function readClockText(value) {
        const parts = new Set(normalizeDigits(value ?? '').replace(BIDI_MARKS, '').split(/\s+/).filter(Boolean));
        if (parts.size !== 1) return '';
        let [text] = parts;
        const half = text.slice(0, text.length / 2);
        if (text === half + half) text = half;
        return CLOCK_TEXT.test(text) ? text.replaceAll('.', ':') : '';
    }

    function readClockSeconds(value) {
        const text = readClockText(value);
        return text ? text.split(':').reduce((total, part) => total * 60 + Number(part), 0) : null;
    }

    // A card's running time. The badge class also carries "LIVE", "4K" and "CC",
    // so every match is read until one is a time. A label is the last resort.
    const DURATION_SELECTORS = Object.freeze([
        '.ytBadgeShapeText',
        '.badge-shape-wiz__text',
        '.badge-shape__text',
        '.yt-badge-shape__text',
        '#length',
        'ytd-thumbnail-overlay-time-status-renderer #text',
        'ytd-thumbnail-overlay-time-status-renderer',
        '.ytd-thumbnail-overlay-time-status-renderer',
        'yt-thumbnail-badge-view-model',
        'yt-thumbnail-badge-view-model badge-shape',
        'yt-thumbnail-overlay-badge-view-model badge-shape',
        '.ytBadgeShapeThumbnailOverlay',
        'ytd-thumbnail [aria-label]',
        'yt-thumbnail-view-model [aria-label]',
        'badge-shape[aria-label]'
    ]);
    function readDurationText(card) {
        for (const selector of DURATION_SELECTORS) {
            for (const node of card?.querySelectorAll?.(selector) || []) {
                const text = readClockText(node.textContent) || readClockText(node.getAttribute?.('aria-label'));
                if (text) return text;
            }
        }
        return '';
    }

    function readDurationSeconds(card) {
        return readClockSeconds(readDurationText(card));
    }

    // normalizeDigits is shared: the transcript scraper needs the same
    // Arabic-Indic / Devanagari / Thai / fullwidth table when it reads a
    // rendered timestamp out of YouTube's own DOM.
    Object.assign(core, { escapeRegExp, parseCompactCount, normalizeDigits, isUpcomingCardText, cardTextWithoutByline, isWatchedCard, readWatchedPercent, readClockText, readClockSeconds, readDurationText, readDurationSeconds });
})();
