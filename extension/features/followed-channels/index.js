(() => {
    'use strict';

    // extension/features/followed-channels/index.js
    //
    // Home mixes channels you already follow with ones you don't. This knows
    // the ones you follow, and Video Hider asks it about each card on Home.
    // ytkit-main.js reads the list from the data behind YouTube's sidebar. That
    // arrives after the first cards, so the last list is kept on this device
    // and a feed is already sorted out when it is first drawn.
    const STORAGE_KEY = 'ytkit-followed-channels';
    const SWITCH_ATTR = 'data-ytkit-followed';
    const LIST_ATTR = 'data-ytkit-followed-list';
    const RULE = 'hideVideosSubscribedOnHome';
    // The sidebar arrives late, or only once it's opened, and a subscribe adds
    // a row to it.
    const ROWS = [
        'yt-guide-manager',
        'ytd-guide-section-renderer',
        'ytd-guide-section-renderer > #items > ytd-guide-entry-renderer',
        '#section-items > ytd-guide-entry-renderer'
    ].join(', ');
    const MAX_CHANNELS = 5000;
    const CHANNEL_ID = /^UC[\w-]{10,}$/;
    const CHANNEL_PATH = /^\/\S{1,200}$/;

    let current = null;
    let looks = 0;

    const cleanList = (value) => (Array.isArray(value) ? value : [])
        .slice(0, MAX_CHANNELS)
        .filter((entry) => Array.isArray(entry) && CHANNEL_ID.test(entry[0]))
        .map(([id, path]) => [id, CHANNEL_PATH.test(path) ? path : '']);

    function createFollowedChannelsFeature({
        appState = { settings: {} },
        storageReadJSON = (_key, fallback) => fallback,
        storageWriteJSON = () => {},
        getFeatureById = () => null,
        addNavigateRule = () => {},
        removeNavigateRule = () => {},
        addScopedMutationRule = () => {},
        removeScopedMutationRule = () => {},
        publishBridgeAttribute = () => {},
        clearBridgeAttribute = () => {},
        getChannelIdentityKeys = () => [],
        getPath = () => globalThis.location?.pathname || '',
        t = (_key, fallback) => fallback
    } = {}) {
        let lastRaw = null;
        let keys = new Set();

        // Worked out again only after somebody stored a new list, this tab or
        // another.
        function followed() {
            const raw = storageReadJSON(STORAGE_KEY, null);
            if (raw === lastRaw) return keys;
            lastRaw = raw;
            keys = new Set(cleanList(raw).flatMap(([channelId, path]) => getChannelIdentityKeys({
                channelId,
                url: path && `https://www.youtube.com${path}`
            })));
            return keys;
        }

        // Video Hider can be running before this module has loaded.
        const refilter = () => getFeatureById('hideVideosFromHome')?._refilterSoon?.();

        const verdicts = Object.freeze({
            hides(channels) {
                if (getPath() !== '/') return false;
                const known = followed();
                return known.size > 0
                    && channels.some((channel) => getChannelIdentityKeys(channel).some((key) => known.has(key)));
            }
        });

        return {
            id: 'hideVideosSubscribedOnHome',
            name: t('feature_hideVideosSubscribedOnHome_name', 'Hide Subscribed Channels on Home'),
            description: t('feature_hideVideosSubscribedOnHome_desc', 'Keeps videos from channels you\'re subscribed to off Home, so it has room for new ones. They stay in Subscriptions, in search and beside videos. The list of your channels comes from YouTube\'s sidebar and stays on this device.'),
            nameKey: 'feature_hideVideosSubscribedOnHome_name',
            descriptionKey: 'feature_hideVideosSubscribedOnHome_desc',
            group: 'Content',
            icon: 'eye-off',
            isSubFeature: true,
            parentId: 'hideVideosFromHome',
            _observer: null,

            _look() {
                looks += 1;
                publishBridgeAttribute(SWITCH_ATTR, `on:${looks}`);
            },

            _takeList() {
                const root = document.documentElement;
                const text = root.getAttribute(LIST_ATTR);
                if (text === null) return;
                root.removeAttribute(LIST_ATTR);
                let list;
                try {
                    list = cleanList(JSON.parse(text));
                } catch {
                    return; // reason: not a list the page world wrote; the last good one stays
                }
                if (JSON.stringify(list) === JSON.stringify(storageReadJSON(STORAGE_KEY, []))) return;
                storageWriteJSON(STORAGE_KEY, list);
                refilter();
            },

            init() {
                current = verdicts;
                this._observer = new MutationObserver(() => this._takeList());
                this._observer.observe(document.documentElement, { attributes: true, attributeFilter: [LIST_ATTR] });
                // Each rule runs once right away.
                addScopedMutationRule(RULE, ROWS, () => this._look());
                addNavigateRule(RULE, () => this._look());
                refilter();
            },

            destroy() {
                if (current === verdicts) current = null;
                removeScopedMutationRule(RULE);
                removeNavigateRule(RULE);
                clearBridgeAttribute(SWITCH_ATTR);
                this._observer?.disconnect();
                this._observer = null;
                document.documentElement.removeAttribute(LIST_ATTR);
                if (appState.settings.hideVideosSubscribedOnHome !== true && storageReadJSON(STORAGE_KEY, []).length) {
                    storageWriteJSON(STORAGE_KEY, []);
                }
                refilter();
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.followedChannels = Object.freeze({
        createFollowedChannelsFeature,
        get current() { return current; }
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createFollowedChannelsFeature };
    }
})();
