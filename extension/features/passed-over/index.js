(() => {
    'use strict';

    // extension/features/passed-over/index.js
    //
    // Home keeps offering the same videos. This counts, on this device only, in
    // how many separate visits a video was on screen without being opened.
    // Video Hider asks for the verdict and hides the card, on Home and nowhere
    // else.
    const STORAGE_KEY = 'ytkit-passed-over';
    const MAX_VIDEOS = 3000;
    const KEEP_MINUTES = 30 * 24 * 60;
    // Two looks closer together than this are one visit.
    const VISIT_GAP_MINUTES = 30;
    const LOOK_MS = 1000;
    const VIDEO_ID = /^[\w-]{11}$/;

    let current = null;

    function createPassedOverFeature({
        appState = { settings: {} },
        storageReadJSON = (_key, fallback) => fallback,
        storageWriteJSON = () => {},
        getFeatureById = () => null,
        addNavigateRule = () => {},
        removeNavigateRule = () => {},
        getVideoId = () => null,
        getPath = () => globalThis.location?.pathname || '',
        now = () => Date.now(),
        isPageVisible = () => document.visibilityState === 'visible',
        IntersectionObserverCtor = globalThis.IntersectionObserver,
        t = (_key, fallback) => fallback
    } = {}) {
        const minuteNow = () => Math.floor(now() / 60000);
        let lastRaw = null;
        let counts = new Map();
        let onHome = false;
        // What was already looked at since this page opened. It isn't counted
        // twice, and it doesn't disappear while the page stays open.
        let seen = new Set();
        let cards = new WeakMap();
        let observer = null;

        // The stored object is read again only after somebody wrote a new one,
        // this tab or another.
        function read() {
            const raw = storageReadJSON(STORAGE_KEY, null);
            if (raw === lastRaw) return counts;
            lastRaw = raw;
            const oldest = minuteNow() - KEEP_MINUTES;
            counts = new Map(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {})
                .filter(([id, entry]) => VIDEO_ID.test(id) && Array.isArray(entry)
                    && Number.isInteger(entry[0]) && entry[0] > 0
                    && Number.isInteger(entry[1]) && entry[1] >= oldest));
            return counts;
        }

        function write() {
            if (counts.size > MAX_VIDEOS) {
                counts = new Map([...counts].sort((a, b) => b[1][1] - a[1][1]).slice(0, MAX_VIDEOS));
            }
            lastRaw = Object.fromEntries(counts);
            storageWriteJSON(STORAGE_KEY, lastRaw);
        }

        function noteLook(id) {
            if (seen.has(id)) return;
            seen.add(id);
            const entry = read().get(id);
            const minute = minuteNow();
            if (entry && minute - entry[1] < VISIT_GAP_MINUTES) return;
            counts.set(id, [(entry?.[0] || 0) + 1, minute]);
            write();
        }

        function noteOpened(id) {
            if (read().delete(id)) write();
        }

        function onLook(entries) {
            for (const { target, isIntersecting } of entries) {
                const card = cards.get(target);
                if (!card) continue;
                clearTimeout(card.timer);
                if (!isIntersecting) continue;
                card.timer = setTimeout(() => {
                    if (onHome && cards.get(target) === card && isPageVisible()) noteLook(card.id);
                }, LOOK_MS);
            }
        }

        function stopLooking() {
            observer?.disconnect();
            observer = null;
            cards = new WeakMap();
        }

        // YouTube also reports a feed that grew as it was scrolled. That is
        // still the same visit.
        function onNavigate(_body, _isWatch, isNewPage) {
            const opened = getVideoId();
            if (opened) noteOpened(opened);
            const home = getPath() === '/';
            if (isNewPage === false && home === onHome) return;
            onHome = home;
            seen = new Set();
            stopLooking();
            if (onHome && typeof IntersectionObserverCtor === 'function') {
                // delay spaces out the reports for a card flicking in and out of
                // view while scrolling (Firefox 163+ and Chrome; others ignore it).
                observer = new IntersectionObserverCtor(onLook, { threshold: 0.5, delay: 100 });
            }
        }

        // Video Hider can be running before this module has loaded.
        const refilter = () => getFeatureById('hideVideosFromHome')?._refilterSoon?.();

        // YouTube draws the next page before its navigation event, so a card
        // can be judged first.
        function catchUp() {
            if ((getPath() === '/') !== onHome) onNavigate();
        }

        const verdicts = Object.freeze({
            refilter,
            hides(id) {
                catchUp();
                if (!onHome || !id || seen.has(id)) return false;
                const entry = read().get(id);
                // Going back to Home a moment later is still the same visit,
                // so what was just there is there again.
                return !!entry && entry[0] >= Math.max(2, Number(appState.settings.hideVideosPassedOverVisits) || 5)
                    && minuteNow() - entry[1] >= VISIT_GAP_MINUTES;
            },
            // Video Hider hands over every card it judges on Home. A slot
            // YouTube reuses for another video starts over. A mix or a
            // playlist has no video to open, so it is never counted.
            watch(element, contentId) {
                catchUp();
                if (!observer) return;
                const id = VIDEO_ID.test(contentId || '') ? contentId : '';
                const card = cards.get(element);
                if ((card?.id || '') === id) return;
                if (card) {
                    clearTimeout(card.timer);
                    observer.unobserve(element);
                    cards.delete(element);
                }
                if (!id) return;
                cards.set(element, { id, timer: null });
                observer.observe(element);
            }
        });

        return {
            id: 'hideVideosPassedOver',
            name: t('feature_hideVideosPassedOver_name', 'Hide Videos You Pass Over'),
            description: t('feature_hideVideosPassedOver_desc', 'Hides a video from Home once you\'ve passed it over in several separate visits. Opening it starts the count again. The counts stay on this device for 30 days. Subscriptions and search aren\'t touched.'),
            nameKey: 'feature_hideVideosPassedOver_name',
            descriptionKey: 'feature_hideVideosPassedOver_desc',
            group: 'Content',
            icon: 'eye-off',
            isSubFeature: true,
            parentId: 'hideVideosFromHome',
            init() {
                current = verdicts;
                onHome = false;
                read();
                if (lastRaw && counts.size < Object.keys(lastRaw).length) write();
                addNavigateRule('hideVideosPassedOver', onNavigate);
                refilter();
            },
            destroy() {
                if (current === verdicts) current = null;
                removeNavigateRule('hideVideosPassedOver');
                stopLooking();
                onHome = false;
                refilter();
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.passedOver = Object.freeze({
        createPassedOverFeature,
        get current() { return current; }
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createPassedOverFeature };
    }
})();
