(() => {
    'use strict';

    // Always Best Quality, isolated-world half.
    //
    // The work happens in the page world: ytkit-main.js reads these two
    // switches through the sealed bridge and calls the player's
    // setPlaybackQualityRange directly, with no gear-menu clicks. The sub-switch
    // leaves out the tiers YouTube upscales with AI ("Super resolution"), which
    // it marks with an `sr=1` xtag on their adaptive formats.

    const QUALITY_ATTR = 'data-ytkit-quality';
    const SKIP_UPSCALED_ATTR = 'data-ytkit-quality-skip-upscaled';

    function createAutoMaxQualityFeatures(deps = {}) {
        const {
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {},
            watchPages = [],
            t = (_key, fallback) => fallback
        } = deps;

        const bestQuality = {
            id: 'autoMaxResolution',
            name: t('feature_autoMaxResolution_name', 'Always Best Quality'),
            description: t('feature_autoMaxResolution_desc', 'Force the highest available stream on every video (1080p Premium when offered)'),
            group: 'Video Player',
            icon: 'sparkles',
            pages: watchPages,
            init() {
                publishBridgeAttribute(QUALITY_ATTR, 'on');
            },
            destroy() {
                clearBridgeAttribute(QUALITY_ATTR);
            }
        };

        const skipUpscaled = {
            id: 'autoMaxSkipUpscaled',
            name: t('feature_autoMaxSkipUpscaled_name', 'Skip AI-Upscaled Tiers'),
            description: t('feature_autoMaxSkipUpscaled_desc', 'Leaves out the tiers YouTube makes by upscaling a lower-resolution upload with AI (marked Super resolution), so the best quality is the real upload'),
            group: 'Video Player',
            icon: 'sparkles',
            isSubFeature: true,
            parentId: 'autoMaxResolution',
            pages: watchPages,
            init() {
                publishBridgeAttribute(SKIP_UPSCALED_ATTR, 'on');
            },
            destroy() {
                clearBridgeAttribute(SKIP_UPSCALED_ATTR);
            }
        };

        return [bestQuality, skipUpscaled];
    }

    const api = Object.freeze({
        createAutoMaxQualityFeatures,
        QUALITY_ATTR,
        SKIP_UPSCALED_ATTR
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.autoMaxQuality = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
