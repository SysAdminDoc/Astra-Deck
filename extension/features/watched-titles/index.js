/**
 * Astra Deck: Remember Watched Titles
 *
 * Once a video has played for 10 seconds, its title, its channel and when it
 * was watched go into `ytkit-watched-titles`. core/persisted-domains.js
 * registers the store, so backup, restore and Clear data cover it and a
 * private window keeps it in memory, and it caps it at the newest 2,000
 * videos. The dashboard side panel loads this file too and searches the store
 * with searchWatched(). Nothing is sent anywhere.
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'ytkit-watched-titles';
    const FEATURE_ID = 'watchedTitleSearch';
    const WATCHED_SECONDS = 10;
    const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
    // The checks and the cap live in core/persisted-domains.js, which the
    // popup and background load too, so an imported backup gets them.
    const persisted = () => globalThis.YTKitCore?.persistedDomains || {};
    const sanitize = (value) => {
        if (typeof persisted().sanitizeWatchedTitles === 'function') return persisted().sanitizeWatchedTitles(value);
        return value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {};
    };

    function foldText(value) {
        return String(value ?? '').normalize('NFKC').toLowerCase();
    }

    // Intl.Segmenter finds the words in Japanese or Chinese, which have no
    // spaces, so a query typed without them still splits into its words.
    function wordsOf(text, locale = 'en') {
        const folded = foldText(text);
        if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
            try {
                return [...new Intl.Segmenter(locale || 'en', { granularity: 'word' }).segment(folded)]
                    .filter((part) => part.isWordLike)
                    .map((part) => part.segment);
            } catch (_) {
                // reason: a locale tag the browser refuses falls back to splitting on spaces
            }
        }
        return folded.split(/[\s\p{P}\p{S}]+/u).filter(Boolean);
    }

    // Every word of the query has to appear in the title or the channel, in
    // any order. An empty query lists the most recent videos.
    function searchWatched(store, query = '', { locale = 'en', limit = 50 } = {}) {
        const words = [...new Set(wordsOf(query, locale))];
        const rows = [];
        const entries = store && typeof store === 'object' && !Array.isArray(store) ? Object.entries(store) : [];
        for (const [videoId, entry] of entries) {
            if (!VIDEO_ID.test(videoId) || typeof entry?.title !== 'string' || !entry.title) continue;
            const channel = typeof entry.channel === 'string' ? entry.channel : '';
            if (words.length) {
                const haystack = foldText(`${entry.title} ${channel}`);
                if (!words.every((word) => haystack.includes(word))) continue;
            }
            const last = Number(entry.last) || 0;
            rows.push({ videoId, title: entry.title, channel, first: Number(entry.first) || last, last });
        }
        rows.sort((a, b) => b.last - a.last);
        return rows.slice(0, Math.max(1, Number(limit) || 50));
    }

    function recordWatched(store, { videoId, title, channel } = {}, now = Date.now()) {
        const next = sanitize(store);
        if (!VIDEO_ID.test(String(videoId || '')) || !String(title || '').trim()) return next;
        next[videoId] = { title, channel: channel || '', first: next[videoId]?.first || now, last: now };
        return sanitize(next);
    }

    function createWatchedTitlesFeature(deps = {}) {
        const {
            t = (_key, fallback) => fallback,
            PageTypes = { WATCH: 'watch' },
            getVideoId = () => null,
            getMainVideoElement = () => null,
            readPage = () => ({ videoId: '', title: '', channel: '' }),
            getStore = () => ({}),
            setStore = () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            // The search is in the side panel, which the userscript doesn't have.
            isExtension = true,
            now = () => Date.now()
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);

        return {
            id: 'watchedTitleSearch',
            name: t('feature_watchedTitleSearch_name', 'Remember Watched Titles'),
            description: t('feature_watchedTitleSearch_desc', 'Keeps the title, channel and date of each video you watch for 10 seconds or more, so you can search them from the dashboard side panel. It stays in this browser, holds up to 2,000 videos, and nothing is sent anywhere.'),
            group: 'Content',
            icon: 'history',
            pages: [PageTypes.WATCH],
            _recorded: '',
            _onTime: null,

            _maybeRecord(event) {
                const video = getMainVideoElement();
                if (!video || (event && event.target !== video)) return;
                const videoId = getVideoId();
                if (!videoId || videoId === this._recorded) return;
                const duration = Number(video.duration) || 0;
                const enough = duration > 0 ? Math.min(WATCHED_SECONDS, duration / 2) : WATCHED_SECONDS;
                if (!(Number(video.currentTime) >= enough)) return;
                const page = readPage();
                // For a moment after a click the page still shows the last video's title.
                if (page.videoId !== videoId || !page.title) return;
                this._recorded = videoId;
                setStore(recordWatched(getStore(), { videoId, title: page.title, channel: page.channel }, now()));
            },

            init() {
                this._recorded = '';
                if (!isExtension) return;
                this._onTime = (event) => this._maybeRecord(event);
                doc?.addEventListener?.('timeupdate', this._onTime, true);
                // Coming back to a video later counts as watching it again.
                addNavigateRule(FEATURE_ID, () => { this._recorded = ''; });
            },

            destroy() {
                if (this._onTime) doc?.removeEventListener?.('timeupdate', this._onTime, true);
                this._onTime = null;
                removeNavigateRule(FEATURE_ID);
                this._recorded = '';
            }
        };
    }

    const api = Object.freeze({ STORAGE_KEY, createWatchedTitlesFeature, recordWatched, searchWatched, wordsOf });
    const ns = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    ns.watchedTitles = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
