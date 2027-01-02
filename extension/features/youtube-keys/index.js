/**
 * Astra Deck: Turn Off YouTube's Keys
 *
 * YouTube's player answers a bare key press anywhere on the page: a stray
 * number jumps the video, K or Space pauses it, M mutes it. This lets each of
 * those keys be switched off on its own. It adds no shortcut of its own.
 *
 * The filter itself is in ytkit-main.js, registered on window in the capture
 * phase at document start so it runs before every listener YouTube adds. This
 * module only publishes which rows are off, as a comma list in
 * data-ytkit-youtube-keys-off. Keys typed into a field, any key held with
 * Ctrl, Alt or Meta, Space on a focused button or link, and arrows, Home
 * and End inside a menu, tab list, listbox or slider go through as before.
 *
 * The idea comes from Youtube Keystrokes Blocker by Life Experimentalist
 * (https://github.com/Life-Experimentalist/Youtube-Keystrokes-Blocker).
 */
(function () {
    'use strict';

    const FEATURE_ID = 'youtubeKeysOff';
    const LIST_KEY = 'youtubeKeysOffList';
    const BRIDGE_ATTR = 'data-ytkit-youtube-keys-off';
    // Row ids, in the order the settings list shows them. ytkit-main.js maps a
    // keydown to one of these.
    const KEY_ROWS = Object.freeze([
        'space', 'k', 'j', 'l', 'seekArrows', 'volumeArrows', 'm', 'f', 't', 'i', 'c',
        'digits', 'homeEnd', 'frames', 'speed', 'nextPrevious', 'slash'
    ]);

    function offRows(value) {
        return Array.isArray(value) ? KEY_ROWS.filter((id) => value.includes(id)) : [];
    }

    function createYouTubeKeysFeatures(deps = {}) {
        const {
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {},
            getSettings = () => ({}),
            t = (_key, fallback) => fallback
        } = deps;
        // Literal keys, so the locale checks can see each one.
        const labels = {
            space: t('feature_ytKey_space_name', 'Space: play and pause'),
            k: t('feature_ytKey_k_name', 'K: play and pause'),
            j: t('feature_ytKey_j_name', 'J: back 10 seconds'),
            l: t('feature_ytKey_l_name', 'L: forward 10 seconds'),
            seekArrows: t('feature_ytKey_seekArrows_name', 'Left and right arrows: back and forward 5 seconds'),
            volumeArrows: t('feature_ytKey_volumeArrows_name', 'Up and down arrows: volume'),
            m: t('feature_ytKey_m_name', 'M: mute'),
            f: t('feature_ytKey_f_name', 'F: full screen'),
            t: t('feature_ytKey_t_name', 'T: theater mode'),
            i: t('feature_ytKey_i_name', 'I: miniplayer'),
            c: t('feature_ytKey_c_name', 'C: captions'),
            digits: t('feature_ytKey_digits_name', '0 to 9: jump to a point in the video'),
            homeEnd: t('feature_ytKey_homeEnd_name', 'Home and End: start and end of the video'),
            frames: t('feature_ytKey_frames_name', 'Comma and period: one frame back or forward'),
            speed: t('feature_ytKey_speed_name', '< and >: slower and faster'),
            nextPrevious: t('feature_ytKey_nextPrevious_name', 'Shift+N and Shift+P: next and previous video'),
            slash: t('feature_ytKey_slash_name', '/: jump to the search box')
        };
        const parent = {
            // A literal id, so the settings reference can find this copy.
            id: 'youtubeKeysOff',
            name: t('feature_youtubeKeysOff_name', 'Turn Off YouTube\u2019s Keys'),
            description: t('feature_youtubeKeysOff_desc', 'Pick which of YouTube\u2019s own player keys do nothing, so a stray key press can\u2019t pause, mute or skip the video. Typing in search, comments and chat works as before.'),
            group: 'Video Player',
            icon: 'sliders',
            _publish() {
                const rows = offRows(getSettings()?.[LIST_KEY]);
                if (rows.length) publishBridgeAttribute(BRIDGE_ATTR, rows.join(','));
                else clearBridgeAttribute(BRIDGE_ATTR);
            },
            init() { this._publish(); },
            destroy() { clearBridgeAttribute(BRIDGE_ATTR); }
        };
        const rows = KEY_ROWS.map((value) => ({
            id: `ytKey_${value}`,
            name: labels[value],
            group: 'Video Player',
            icon: 'x-circle',
            isSubFeature: true,
            parentId: FEATURE_ID,
            _arrayKey: LIST_KEY,
            _arrayValue: value,
            init() {},
            destroy() {}
        }));
        return [parent, ...rows];
    }

    // The list setting and the row tokens the in-page panel offers, for
    // scripts/check-settings.js to hold against the popup's knownValues.
    const ARRAY_MODELS = Object.freeze([Object.freeze({ key: LIST_KEY, values: KEY_ROWS })]);
    const surface = Object.freeze({ ARRAY_MODELS, BRIDGE_ATTR, KEY_ROWS, LIST_KEY, createYouTubeKeysFeatures, offRows });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.youtubeKeys = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
