// Astra Deck - early page-world switches (ISOLATED world, document_start)
//
// The isolated runtime publishes its bridge switches from ytkit.js at
// document_idle. On a hard load that is after YouTube's inline ytInitialData,
// ytInitialPlayerResponse and ytcfg have been read, so three page-world
// features lost the first page: Hide AI Chapters (the AI markers stayed on
// the bar), Force DVR (the first live stream got no DVR) and Classic Watch
// Layout (the experiment flags were already read). The player has also asked
// the browser which formats it can play by then, so Codec Selector, Force
// H.264 Codec and Force Standard Frame Rate lost the first video. This script
// publishes those switches as soon as storage answers, through the same
// sealed channel, so ytkit-main.js has them before the page data lands.
//
// It runs in its own content_scripts entry after the MAIN one. The token
// entry stays the token file alone (tests/build-fixes.test.js), and nothing
// here waits on anything early.css or the token needs. The channel module
// comes in through import(), the same URL the runtime loader imports later,
// so both share one module record, one writer and one state map: nothing the
// runtime publishes can drop a switch this published.
//
// What it publishes is provisional. ytkit.js calls settle() once its first
// init pass is done, and every switch whose feature didn't start (safe mode,
// a conflict, a crash count, a remote disable) is cleared then.

(function () {
    'use strict';

    var root = typeof globalThis !== 'undefined' ? globalThis : this;
    var core = root.YTKitCore || (root.YTKitCore = {});
    if (core.earlyBridgeSwitches) return;

    var SETTINGS_KEY = 'ytSuiteSettings';
    var SAFE_MODE_KEY = 'ytkit_safe_mode';
    var CHANNEL_MODULE = 'core/bridge-channel.js';
    // settings-schema.js watchLayoutFlagOverrides: same pattern and cap, so a
    // stored value always passes. Text that doesn't is dropped here, where
    // features/classic-watch-layout would cut it to the cap; its publish at
    // init replaces whatever this wrote either way.
    var FLAG_PATTERN = /^[A-Za-z0-9_,\s-]*$/;
    var MAX_FLAG_TEXT = 4000;

    // Codec Selector's choices, minus "auto", which is its off.
    var CODECS = Object.freeze(['efficient', 'h264', 'vp9', 'av1']);

    // Exactly what each feature publishes from its init(), in that order.
    var SWITCHES = Object.freeze([
        Object.freeze({ featureId: 'forceDvr', attribute: 'data-ytkit-force-dvr' }),
        Object.freeze({ featureId: 'hideAutoChapters', attribute: 'data-ytkit-hide-auto-chapters' }),
        Object.freeze({
            featureId: 'restoreClassicWatchLayout',
            attribute: 'data-ytkit-classic-watch-layout',
            flagsKey: 'watchLayoutFlagOverrides',
            flagsAttribute: 'data-ytkit-classic-watch-layout-flags'
        }),
        // Theater Split holds the same switch (ytkit.js
        // syncTheaterSplitLayoutHold): its pane is #below, which the
        // side-panel page empties.
        Object.freeze({
            featureId: 'stickyVideo',
            attribute: 'data-ytkit-classic-watch-layout'
        }),
        // Every page, not just the watch page: Shorts, embeds and the feed
        // previews have a player too. Force H.264 wins over the selector
        // (ytkit.js _syncMainWorldCodec), and with both on they share a value.
        Object.freeze({
            featureId: 'forceH264',
            attribute: 'data-ytkit-codec',
            everyPage: true,
            value: 'h264'
        }),
        Object.freeze({
            featureId: 'codecSelector',
            attribute: 'data-ytkit-codec',
            everyPage: true,
            valueFrom: function (settings) {
                if (CODECS.indexOf(settings.codecSelector) === -1) return '';
                return settings.forceH264 === true ? 'h264' : settings.codecSelector;
            }
        }),
        Object.freeze({
            featureId: 'forceStandardFps',
            attribute: 'data-ytkit-max-fps',
            everyPage: true,
            value: '30'
        })
    ]);

    // early.css hides avatars and home feed shelves until this class is on
    // <html>. restoreNativeYouTubeUi adds it at document_idle, which on its own
    // would leave them hidden for the first moments of every page now that the
    // setting is on by default (#52), so it goes on here as soon as storage
    // answers. A stored profile from before schema v12 that doesn't hold the key
    // had it off.
    var NATIVE_UI_CLASS = 'ytkit-restore-native-ui';
    var NATIVE_UI_KEY = 'restoreNativeYouTubeUi';
    var NATIVE_UI_DEFAULT_SINCE = 12;

    // Hide Home Feed. early.css blanks Home off this class, and
    // features/home-feed adds it at document_idle, a second or more after the
    // first videos paint. It's a hide, so safe mode keeps it off and settle()
    // takes it back when the feature didn't start.
    var HOME_FEED_CLASS = 'ytkit-hide-home-feed';
    var HOME_FEED_KEY = 'hideHomeFeed';

    // Only a watch page carries the inline data the layout, chapter and DVR
    // switches act on. This matches core/page.js, which decides whether the features start at all:
    // /watch, and /live/<id>, which renders the watch page under its own path.
    function isWatchPath(pathname) {
        var path = String(pathname || '');
        return path === '/watch' || /^\/live\/[A-Za-z0-9_-]{11}\/?$/.test(path);
    }

    function isSafeModeUrl(search) {
        return /[?&]ytkit=safe(?:&|$)/.test(String(search || ''));
    }

    function normalizeFlagText(value) {
        if (typeof value !== 'string' || value.length > MAX_FLAG_TEXT || !FLAG_PATTERN.test(value)) return '';
        return value.trim();
    }

    /**
     * The {name, value, featureId} writes for a stored settings object, in
     * publish order. Every switch is off by default, so only a stored `true`
     * (or a codec the selector offers) counts: anything else is not the user
     * turning it on. Off a watch page only the player's own switches go out.
     */
    function planEarlySwitches(settings, onWatchPage) {
        var plan = [];
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return plan;
        for (var i = 0; i < SWITCHES.length; i += 1) {
            var entry = SWITCHES[i];
            if (onWatchPage === false && !entry.everyPage) continue;
            if (!entry.valueFrom && settings[entry.featureId] !== true) continue;
            if (entry.flagsAttribute) {
                // The list goes first so the page world's first look at the
                // switch already has it (same order as the feature's init).
                var text = normalizeFlagText(settings[entry.flagsKey]);
                if (text) plan.push({ name: entry.flagsAttribute, value: text, featureId: entry.featureId });
            }
            var value = entry.valueFrom ? entry.valueFrom(settings) : (entry.value || 'on');
            if (value) plan.push({ name: entry.attribute, value: value, featureId: entry.featureId });
        }
        return plan;
    }

    function wantsNativeUi(settings) {
        // Nothing stored yet is a fresh install: every default applies.
        if (settings === undefined) return true;
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return false;
        var stored = settings[NATIVE_UI_KEY];
        if (typeof stored === 'boolean') return stored;
        var version = Number(settings._settingsVersion);
        return !(version >= 1 && version < NATIVE_UI_DEFAULT_SINCE);
    }

    function wantsHomeHidden(stored, search) {
        var settings = stored[SETTINGS_KEY];
        return stored[SAFE_MODE_KEY] !== true && !isSafeModeUrl(search)
            && !!settings && typeof settings === 'object' && settings[HOME_FEED_KEY] === true;
    }

    var published = [];
    var settled = false;
    var homeHidden = false;

    function publish(plan) {
        if (settled || !plan.length || typeof core.publishBridgeAttribute !== 'function') return 0;
        // No token means the page-world bridge reads nothing; a plain
        // attribute alone would only be something for settle() to undo.
        if (typeof core.getBridgeWriter !== 'function' || !core.getBridgeWriter()) return 0;
        var written = {};
        var count = 0;
        for (var i = 0; i < plan.length; i += 1) {
            // A switch two features share goes out once; both own it.
            var key = plan[i].name + '=' + plan[i].value;
            if (!written[key]) {
                core.publishBridgeAttribute(plan[i].name, plan[i].value);
                count += 1;
            }
            written[key] = true;
            published.push({ name: plan[i].name, featureId: plan[i].featureId });
        }
        return count;
    }

    /**
     * Called by ytkit.js after its first init pass. A switch stays only when
     * isActive(featureId) says one of the features that published it started;
     * that feature has published the same value itself by then.
     */
    function settle(isActive) {
        if (settled) return 0;
        settled = true;
        function started(featureId) {
            try {
                return typeof isActive === 'function' && isActive(featureId) === true;
            } catch (_error) {
                return false;
            }
        }
        if (homeHidden && !started(HOME_FEED_KEY)) root.document.documentElement.classList.remove(HOME_FEED_CLASS);
        homeHidden = false;
        var kept = {};
        var i;
        for (i = 0; i < published.length; i += 1) {
            if (started(published[i].featureId)) kept[published[i].name] = true;
        }
        var cleared = 0;
        var done = {};
        for (i = 0; i < published.length; i += 1) {
            var name = published[i].name;
            if (kept[name] || done[name] || typeof core.clearBridgeAttribute !== 'function') continue;
            done[name] = true;
            core.clearBridgeAttribute(name);
            cleared += 1;
        }
        published = [];
        return cleared;
    }

    function loadChannel(api) {
        if (typeof core.publishBridgeAttribute === 'function') return Promise.resolve();
        var getURL = api && api.runtime && api.runtime.getURL;
        if (typeof getURL !== 'function') return Promise.reject(new Error('no runtime.getURL'));
        return import(getURL.call(api.runtime, CHANNEL_MODULE));
    }

    /** Read storage and publish. Resolves to the number of switches written. */
    function start(options) {
        var opts = options || {};
        var location = opts.location || root.location;
        var api = opts.api || root.chrome || root.browser;
        var storage = api && api.storage && api.storage.local;
        if (!storage || typeof storage.get !== 'function') return Promise.resolve(0);
        var read;
        try {
            read = Promise.resolve(storage.get([SETTINGS_KEY, SAFE_MODE_KEY]));
        } catch (_error) {
            return Promise.resolve(0);
        }
        // Every page gets this one, and safe mode too: the class only turns
        // hides off, so it can't be what safe mode is there to rule out.
        var nativeUi = read.then(function (stored) {
            var html = root.document && root.document.documentElement;
            if (!html) return;
            var bag = stored || {};
            if (wantsNativeUi(bag[SETTINGS_KEY])) html.classList.add(NATIVE_UI_CLASS);
            if (!settled && wantsHomeHidden(bag, location && location.search)) {
                html.classList.add(HOME_FEED_CLASS);
                homeHidden = true;
            }
        }).catch(function () {
            // reason: both features still add their class at document_idle
        });
        if (!location || isSafeModeUrl(location.search)) {
            return nativeUi.then(function () { return 0; });
        }
        var onWatchPage = isWatchPath(location.pathname);
        // A watch page needs its switches before the inline data, so the
        // channel loads beside the storage read. Elsewhere it loads only for
        // someone with a player switch on.
        var channel = onWatchPage ? loadChannel(api) : null;
        return Promise.all([read, channel, nativeUi]).then(function (results) {
            var stored = results[0] || {};
            if (stored[SAFE_MODE_KEY] === true) return 0;
            var plan = planEarlySwitches(stored[SETTINGS_KEY], onWatchPage);
            if (!plan.length) return 0;
            return (channel || loadChannel(api)).then(function () {
                // Once the runtime has started it owns every switch;
                // publishing from here could only race it.
                if (settled || root.__ytkitRuntimeBootstrap) return 0;
                return publish(plan);
            });
        }).catch(function () {
            // reason: the runtime still publishes every switch at document_idle,
            // which is how a hard load behaved before this script existed
            return 0;
        });
    }

    var ready = start();

    core.earlyBridgeSwitches = {
        SWITCHES: SWITCHES,
        planEarlySwitches: planEarlySwitches,
        wantsNativeUi: wantsNativeUi,
        isWatchPath: isWatchPath,
        settle: settle,
        start: start,
        ready: ready,
        get published() {
            return published.map(function (entry) { return { name: entry.name, featureId: entry.featureId }; });
        },
        get settled() { return settled; }
    };

    // Node-only export, behind the same gate the page-world modules use.
    var inNodeTests = typeof process !== 'undefined'
        && !!process.versions
        && typeof process.versions.node === 'string';
    if (inNodeTests && typeof module !== 'undefined' && module.exports) {
        module.exports = core.earlyBridgeSwitches;
    }
})();
