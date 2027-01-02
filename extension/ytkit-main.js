// Astra Deck - MAIN World Bridge
// Handles canPlayType + MediaSource.isTypeSupported patching for codec filtering
// Runs in world: "MAIN" at document_start
// Communicates with ISOLATED world via data attributes on <html>

// shared <html> attribute observer.
// Previously three separate MutationObservers all watched
// `document.documentElement` for `data-ytkit-codec`,
// `data-ytkit-quality`, and `data-ytkit-quality-target` /
// `data-ytkit-quality-context`. Every documentElement attribute mutation
// fired three observers' engine paths in parallel. Consolidated into one
// observer with a combined attributeFilter; handlers self-read the
// attribute they care about (matches the original semantics where each
// handler ignored the records parameter and re-read the attribute
// directly via getAttribute).
//
// Wrap the entire MAIN-world bridge in an outer IIFE so the registry
// closure stays private to this file — does NOT pollute window.
(function() {
    'use strict';

    // ──────────────────────────────────────────────────────────────────
    // Natives, taken at document_start
    // ──────────────────────────────────────────────────────────────────
    // This file shares a realm with YouTube's scripts and with anything
    // injected beside them. Every DOM and JSON entry point it uses later can
    // be replaced by page script — and page script cannot run before
    // document_start, so taking references here is the one moment when what
    // we capture is guaranteed to be the real thing.
    var _NATIVE = (function() {
        var docEl = document.documentElement;
        return {
            getAttribute: docEl && docEl.getAttribute.bind(docEl),
            setAttribute: docEl && docEl.setAttribute.bind(docEl),
            removeAttribute: docEl && docEl.removeAttribute.bind(docEl),
            MutationObserver: globalThis.MutationObserver,
            jsonParse: JSON.parse,
            jsonStringify: JSON.stringify,
            addEventListener: globalThis.addEventListener &&
                globalThis.addEventListener.bind(globalThis),
            docAddEventListener: document.addEventListener.bind(document),
            now: Date.now,
            mediaSrc: (function() {
                var proto = globalThis.HTMLMediaElement && globalThis.HTMLMediaElement.prototype;
                var desc = proto && Object.getOwnPropertyDescriptor(proto, 'currentSrc');
                return desc && desc.get
                    ? Function.prototype.call.bind(desc.get)
                    : function(media) { return media ? media.currentSrc : undefined; };
            })()
        };
    })();

    // ──────────────────────────────────────────────────────────────────
    // The sealed channel
    // ──────────────────────────────────────────────────────────────────
    // The bridge used to read `<html data-ytkit-*>` directly, which made every
    // one of those attributes an input any page script could drive. It now
    // reads only what the isolated world sealed with the per-page token, and
    // the token is off the page before YouTube's first script runs.
    //
    // No token means no channel and no reads: the features stay off rather
    // than run on unverified input.
    var _bridgeReader = (globalThis.YTKitCore && globalThis.YTKitCore.createBridgeReader)
        ? globalThis.YTKitCore.createBridgeReader({
            documentElement: document.documentElement,
            getAttribute: _NATIVE.getAttribute,
            parse: _NATIVE.jsonParse
        })
        : null;

    // The reader stays in this closure. It used to be published as
    // `YTKitCore.mainBridgeReader` for `core/audio-track.js`, but YTKitCore in
    // this world is a property of the page's own window: a page script could
    // read the token off it or swap in a reader of its own. The audio-track
    // bridge is handed `_bridgeGet` directly instead.

    /** The isolated world's value for `name`, or null. */
    function _bridgeGet(name) {
        return _bridgeReader ? _bridgeReader.get(name) : null;
    }

    var STATE_ATTR = (globalThis.YTKitCore && globalThis.YTKitCore.bridgeChannel)
        ? globalThis.YTKitCore.bridgeChannel.STATE_ATTR
        : null;

    var NAVIGATE_EVENT = (globalThis.YTKitCore && globalThis.YTKitCore.bridgeChannel)
        ? globalThis.YTKitCore.bridgeChannel.NAVIGATE_EVENT
        : 'ytkit-bridge-navigate';

    /** True only for a navigate this channel's token sealed. */
    function _isOwnNavigate(event) {
        return Boolean(_bridgeReader && _bridgeReader.isOwnNavigate(event));
    }

    function _getAdmittedNavigateReason(event) {
        if (_bridgeReader && typeof _bridgeReader.getAdmittedNavigateReason === 'function') {
            return _bridgeReader.getAdmittedNavigateReason(event);
        }
        return event && event.detail && typeof event.detail.reason === 'string' ? event.detail.reason : '';
    }

    var _audioTrackSelection = (globalThis.YTKitCore && globalThis.YTKitCore.audioTrackSelection) || null;

    // MAIN-world classic scripts are re-evaluated by some extension update
    // paths even though the document and its prior bridge remain alive. Claim
    // this world before installing a patch or observer; a duplicate attempt
    // is recorded by the guard instead of silently stacking listeners.
    var _createInjectionGuard = globalThis.YTKitCore &&
        globalThis.YTKitCore.createInjectionGuard;
    var _mainRuntimeGuard = typeof _createInjectionGuard === 'function'
        ? _createInjectionGuard({ key: '__ytkitMainRuntime', owner: 'main-world-bridge' })
        : null;
    if (_mainRuntimeGuard && !_mainRuntimeGuard.claimed) return;

    // The first listener every navigate reaches: capture on window, registered
    // at document_start, ahead of anything a page script can add. It judges
    // each dispatch once, so an event object the page re-dispatches is refused
    // here before the listeners below ask `_isOwnNavigate` about it.
    // The count of admitted navigates goes on the guard's page-visible state:
    // a number, never which event, and the page sees every navigate anyway.
    // The live bridge smoke reads it to prove a real in-app navigation got in.
    var _navigatesAdmitted = 0;
    if (_bridgeReader && typeof _NATIVE.addEventListener === 'function') {
        _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
            if (_bridgeReader.admitNavigate(event) && _mainRuntimeGuard) {
                _navigatesAdmitted += 1;
                _mainRuntimeGuard.update({ navigatesAdmitted: _navigatesAdmitted });
            }
        }, true);
    }

    // Player tasks get a manager of their own. The shared one in
    // core/player.js listens to yt-navigate-start, and a page script that
    // dispatched it cancelled every task pending here, the flash guard's
    // start among them. It also sits on YTKitCore, which a page can swap.
    // This one hears navigation only from the sealed navigate.
    var _createTaskManager = globalThis.YTKitCore && globalThis.YTKitCore.createPlayerTaskManager;
    var _ownTasks = Boolean(_bridgeReader) && typeof _createTaskManager === 'function';
    var _mainTasks = _ownTasks
        ? _createTaskManager({ youtubeNavigation: false })
        : (globalThis.YTKitCore && globalThis.YTKitCore.playerTaskManager) || null;
    if (_ownTasks) {
        _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
            if (!_isOwnNavigate(event)) return;
            var verifiedReason = typeof _bridgeReader.getAdmittedNavigateReason === 'function'
                ? _bridgeReader.getAdmittedNavigateReason(event)
                : (event && event.detail && typeof event.detail.reason === 'string' ? event.detail.reason : '');
            if (verifiedReason === 'page-data') _mainTasks.notify('page-data');
            else _mainTasks.bumpRoute('navigate');
        });
    }

    var _ObsHandlers = [];
    var _ObsAttrs = new Set();
    var _ObsInstance = null;
    function _reobserve() {
        if (!document || !document.documentElement) return;
        if (_ObsInstance) _ObsInstance.disconnect();
        _ObsInstance = new _NATIVE.MutationObserver(function(records) {
            // Pull the sealed payload first, before anything is read off the
            // records: MutationRecord's getters sit on a prototype the page
            // shares with this world, and a page that blanked attributeName
            // would otherwise stop every sealed update from landing. A page
            // script writing a plain `data-ytkit-*` attribute still wakes this
            // observer — it cannot be stopped from doing that — but there is
            // no new sealed state behind the write, so every handler below
            // reads what the isolated world last published and the forged
            // value is simply not there.
            //
            // A change to the payload itself carries no attribute name a
            // handler is registered for, and any value in it may have moved,
            // so that wakes all of them.
            var stateChanged = _bridgeReader ? _bridgeReader.sync() : false;
            // Dedup attribute hits across the batch so each handler fires
            // at most once per tick (matches the prior per-observer
            // single-fire semantics — each old observer's callback was
            // invoked once per batch regardless of record count).
            var touched = new Set();
            try {
                for (var i = 0; i < records.length; i++) {
                    var rec = records[i];
                    if (rec.type !== 'attributes' || !rec.attributeName) continue;
                    touched.add(rec.attributeName);
                }
            } catch (e) {
                // reason: a getter the page made throw says nothing about
                // which attribute moved; wake every handler, which only
                // re-reads sealed state.
                stateChanged = true;
            }
            if (_bridgeReader && STATE_ATTR && touched.has(STATE_ATTR)) stateChanged = true;
            if (!stateChanged && !touched.size) return;
            for (var j = 0; j < _ObsHandlers.length; j++) {
                var h = _ObsHandlers[j];
                if (stateChanged) {
                    try { h.fn(); } catch (e) { /* reason: one handler must not poison another */ }
                    continue;
                }
                for (var k = 0; k < h.attrs.length; k++) {
                    if (touched.has(h.attrs[k])) {
                        try { h.fn(); } catch (e) {
                            // reason: never let one feature's handler poison another
                        }
                        break;
                    }
                }
            }
        });
        _ObsInstance.observe(document.documentElement, {
            attributes: true,
            attributeFilter: Array.from(_ObsAttrs)
        });
    }
    function _obsRegister(attrs, fn) {
        if (!attrs || !attrs.length || typeof fn !== 'function') return;
        for (var i = 0; i < attrs.length; i++) _ObsAttrs.add(attrs[i]);
        // The sealed payload is where the values actually live now, so a
        // change to it is what a handler needs to hear about.
        if (STATE_ATTR) _ObsAttrs.add(STATE_ATTR);
        _ObsHandlers.push({ attrs: attrs.slice(), fn: fn });
        _mainRuntimeGuard && _mainRuntimeGuard.update({
            observerHandlers: _ObsHandlers.length,
            observerAttributes: _ObsAttrs.size
        });
        _reobserve();
    }

    // ──────────────────────────────────────────────────────────────────
    // Background resource release (data-ytkit-resource-unlock)
    // ──────────────────────────────────────────────────────────────────
    // Install from document_start so YouTube cannot cache the native methods
    // first. The ISOLATED-world CPU Tamer controls the opt-in through an html
    // attribute; no extension APIs or settings cross into MAIN world.
    var _resourceUnlock = null;
    var _createResourceUnlockBridge = globalThis.YTKitCore &&
        globalThis.YTKitCore.createResourceUnlockBridge;
    if (typeof _createResourceUnlockBridge === 'function') {
        _resourceUnlock = _createResourceUnlockBridge({
            root: window,
            document: document,
            onStatus: function(stats) {
                try {
                    document.documentElement.setAttribute(
                        'data-ytkit-resource-lock-stats',
                        JSON.stringify(stats)
                    );
                } catch (e) {
                    // reason: diagnostics must not affect page resource handling
                }
            }
        });
        _resourceUnlock.install();
    }

    function _syncResourceUnlock() {
        if (!_resourceUnlock) return;
        var enabled = _bridgeGet('data-ytkit-resource-unlock') === 'on';
        _resourceUnlock.setEnabled(enabled);
    }
    _obsRegister(['data-ytkit-resource-unlock'], _syncResourceUnlock);
    _syncResourceUnlock();

    // The clip track's preview. The isolated world can only read the inline player
    // response, which describes the tab's first video, so it asks the player here.
    var _storyboardWant = '';
    _obsRegister(['data-ytkit-storyboard-want'], function() {
        var want = _bridgeGet('data-ytkit-storyboard-want');
        if (!want || want === _storyboardWant) return;
        _storyboardWant = want;
        var videoId = String(want).split(':')[0];
        var player = document.getElementById('movie_player');
        var response = player && typeof player.getPlayerResponse === 'function' ? player.getPlayerResponse() : null;
        if (!response || !response.videoDetails || response.videoDetails.videoId !== videoId) return;
        var renderer = response.storyboards && response.storyboards.playerStoryboardSpecRenderer;
        if (renderer && typeof renderer.spec === 'string') {
            document.documentElement.setAttribute('data-ytkit-storyboard', JSON.stringify({ id: videoId, spec: renderer.spec }));
        }
    });

    // Whose video this is, for the blocked-channel check. After an in-app move the
    // player knows long before the page's owner link does, and it names the channel
    // both ways, by id and by handle. A block can be recorded under either.
    var _watchChannelWant = '';
    _obsRegister(['data-ytkit-watch-channel-want'], function() {
        var want = _bridgeGet('data-ytkit-watch-channel-want');
        if (!want || want === _watchChannelWant) return;
        _watchChannelWant = want;
        var videoId = String(want).split(':')[0];
        var player = document.getElementById('movie_player');
        var response = player && typeof player.getPlayerResponse === 'function' ? player.getPlayerResponse() : null;
        var details = response && response.videoDetails;
        if (!details || details.videoId !== videoId || !details.channelId) return;
        var microformat = response.microformat && response.microformat.playerMicroformatRenderer;
        document.documentElement.setAttribute('data-ytkit-watch-channel', JSON.stringify({
            id: videoId,
            channelId: details.channelId,
            name: details.author || '',
            url: (microformat && microformat.ownerProfileUrl) || ''
        }));
    });

    // Whether the creator declared a paid promotion, for the monetization pill.
    // The page's own label only carries that while it's on screen.
    var _paidPromotionWant = '';
    _obsRegister(['data-ytkit-paid-promotion-want'], function() {
        var want = _bridgeGet('data-ytkit-paid-promotion-want');
        if (!want || want === _paidPromotionWant) return;
        _paidPromotionWant = want;
        var videoId = String(want).split(':')[0];
        var player = document.getElementById('movie_player');
        var response = player && typeof player.getPlayerResponse === 'function' ? player.getPlayerResponse() : null;
        if (!response || !response.videoDetails || response.videoDetails.videoId !== videoId) return;
        document.documentElement.setAttribute('data-ytkit-paid-promotion', JSON.stringify({
            id: videoId,
            paid: !!response.paidContentOverlay
        }));
    });

    // Redirect Shorts asks for the watch page here, because YouTube's router
    // only takes a navigate event from its own world. The Short then opens in
    // the normal player without a page load, so YouTube's 303 from /watch back
    // to /shorts/ never happens. The want is `<seq>|/watch?v=<id>...` and comes
    // only through the sealed channel; the address is checked again here.
    function _shortsStartSeconds(raw) {
        var text = String(raw || '').trim();
        if (/^\d+s?$/i.test(text)) return parseInt(text, 10);
        var parts = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(text);
        if (!parts || !(parts[1] || parts[2] || parts[3])) return 0;
        return (Number(parts[1] || 0) * 3600) + (Number(parts[2] || 0) * 60) + Number(parts[3] || 0);
    }
    function _shortsWatchEndpoint(path) {
        if (typeof path !== 'string' || path.indexOf('/watch?') !== 0) return null;
        var params = new URLSearchParams(path.slice(7));
        var videoId = params.get('v') || '';
        if (!/^[\w-]{11}$/.test(videoId)) return null;
        var watch = { videoId: videoId };
        var list = params.get('list');
        if (list && /^[\w-]+$/.test(list)) watch.playlistId = list;
        var start = _shortsStartSeconds(params.get('t') || params.get('start'));
        if (start > 0) watch.startTimeSeconds = start;
        return {
            commandMetadata: { webCommandMetadata: { url: path, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 } },
            watchEndpoint: watch
        };
    }
    var _shortsWatchWant = '';
    _obsRegister(['data-ytkit-shorts-watch-want'], function() {
        var want = _bridgeGet('data-ytkit-shorts-watch-want');
        if (!want || want === _shortsWatchWant) return;
        _shortsWatchWant = want;
        var text = String(want);
        var endpoint = _shortsWatchEndpoint(text.slice(text.indexOf('|') + 1));
        var app = document.querySelector('ytd-app');
        if (!endpoint || !app) return;
        // The Short keeps playing under the new page until YouTube tears it
        // down, so it stops first.
        try {
            var reel = document.getElementById('shorts-player');
            if (reel && typeof reel.pauseVideo === 'function') reel.pauseVideo();
            var reels = document.querySelectorAll('ytd-shorts video');
            for (var i = 0; i < reels.length; i++) reels[i].pause();
        } catch (e) {
            // reason: a Short that won't pause still gives way to the watch page
        }
        app.dispatchEvent(new CustomEvent('yt-navigate', {
            bubbles: true,
            composed: true,
            detail: { endpoint: endpoint }
        }));
    });

    // ──────────────────────────────────────────────────────────────────
    // Feature: pre-render feed filter (data-ytkit-feed-prefilter)
    // ──────────────────────────────────────────────────────────────────
    // Post-render CSS hiding leaves a blocked card in the response, in the
    // layout and in every count YouTube derives from it - which is how
    // hideCollaborations hid a third of a feed for months with no symptom.
    // This drops blocked entries out of the browse payload before Polymer
    // builds a card from it.
    //
    // The decision half is core/feed-prefilter.js, loaded into this world by
    // the manifest, so the rules are exercised against captured payloads with
    // no page involved. This wrapper owns only the hook and the bridge.
    //
    // The post-render path is NOT removed. Shapes this does not recognise
    // still reach the DOM filter exactly as before.
    (function installFeedPrefilter() {
        if (typeof document === 'undefined' || !document.documentElement
            || typeof JSON === 'undefined') return;

        var filterBrowseResponse = globalThis.YTKitCore
            && globalThis.YTKitCore.filterBrowseResponse;
        if (typeof filterBrowseResponse !== 'function') return;

        var root = document.documentElement;
        var ENABLE_ATTR = 'data-ytkit-feed-prefilter';
        var IDS_ATTR = 'data-ytkit-feed-prefilter-ids';
        var STATUS_ATTR = 'data-ytkit-feed-prefilter-status';
        var enabled = false;
        var blocklist = null;
        var hookInstalled = false;
        var originalParse = null;
        var removedTotal = 0;
        var refusedTotal = 0;

        function writeStatus() {
            var status = !enabled
                ? 'off'
                : (blocklist && blocklist.size ? 'on' : 'idle');
            var payload = status + ';removed=' + removedTotal + ';refused=' + refusedTotal;
            if (root.getAttribute(STATUS_ATTR) !== payload) {
                root.setAttribute(STATUS_ATTR, payload);
            }
        }

        function readBlocklist() {
            var raw = _bridgeGet(IDS_ATTR);
            if (!raw) return null;
            var parsed;
            try {
                // The parse taken at document_start, not the hooked one and not
                // whatever the page has put on JSON since: this is our own
                // bridge payload and must never re-enter the filter.
                parsed = _NATIVE.jsonParse(raw);
            } catch (error) {
                return null;
            }
            if (!Array.isArray(parsed) || parsed.length === 0) return null;
            var set = new Set();
            for (var i = 0; i < parsed.length; i++) {
                if (typeof parsed[i] === 'string' && parsed[i]) set.add(parsed[i]);
            }
            return set.size ? set : null;
        }

        function applyResponse(value) {
            if (!enabled || !blocklist || !blocklist.size) return;
            try {
                var report = filterBrowseResponse(value, { blocklist: blocklist });
                if (report.removed > 0 || report.refusedItems > 0) {
                    removedTotal += report.removed;
                    refusedTotal += report.refusedItems;
                    writeStatus();
                }
            } catch (error) {
                // A filter error must never break the page's own parse.
                if (root.getAttribute(STATUS_ATTR) !== 'degraded') {
                    root.setAttribute(STATUS_ATTR, 'degraded');
                }
            }
        }

        function installParseHook() {
            if (hookInstalled) return;
            var jsonObject = (typeof window !== 'undefined' && window.JSON) || JSON;
            if (!jsonObject || typeof jsonObject.parse !== 'function') return;
            originalParse = jsonObject.parse;
            try {
                jsonObject.parse = function() {
                    var parsed = originalParse.apply(this, arguments);
                    if (enabled) applyResponse(parsed);
                    return parsed;
                };
                hookInstalled = true;
            } catch (error) {
                originalParse = null;
            }
        }

        function sync() {
            enabled = _bridgeGet(ENABLE_ATTR) === 'on';
            blocklist = enabled ? readBlocklist() : null;
            if (enabled && blocklist) installParseHook();
            writeStatus();
        }

        _obsRegister([ENABLE_ATTR, IDS_ATTR], sync);
        sync();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Feature: lockup channel tags (data-ytkit-lockup-channels)
    // ──────────────────────────────────────────────────────────────────
    // Watch-sidebar lockups carry no channel link, so the video hider could
    // not tell whose video one was and a blocked channel showed under every
    // video. The card's own view model names the channel; only this world
    // can read it. Each video lockup gets "videoId;UC…@handle" written on it
    // (core/feed-prefilter.js describes the shape), and the hider ignores a
    // tag whose video is not the card's. A page script can write the same
    // attribute, which can only hide or show a card it could remove anyway.
    //
    // On only while the hider has channel rules to apply, or Anti-Translate
    // has channel exceptions to check (its own switch, so neither turns the
    // other's off).
    (function installLockupChannelTags() {
        var describe = globalThis.YTKitCore && globalThis.YTKitCore.describeLockupChannels;
        if (typeof describe !== 'function' || typeof document === 'undefined') return;

        var ENABLE_ATTR = 'data-ytkit-lockup-channels-on';
        var TITLES_ENABLE_ATTR = 'data-ytkit-lockup-channels-titles';
        var TAG_ATTR = 'data-ytkit-lockup-channels';
        var observer = null;
        // What was last written on each card, so an unchanged one isn't
        // rewritten. Every write wakes the hider's re-check of that card.
        var written = new WeakMap();

        function tag(lockup) {
            var value = '';
            try {
                var data = lockup.componentProps && lockup.componentProps.data;
                value = describe(typeof data === 'function' ? data() : null);
            } catch (error) {
                return;
            }
            if (!value || written.get(lockup) === value) return;
            written.set(lockup, value);
            lockup.setAttribute(TAG_ATTR, value);
        }

        // A card YouTube reuses for another video re-renders its insides, so
        // an element added inside a lockup re-tags the lockup around it.
        function scan(node, seen) {
            if (!node || node.nodeType !== 1) return;
            var host = node.closest ? node.closest('yt-lockup-view-model') : null;
            if (host && !seen.has(host)) { seen.add(host); tag(host); }
            var inner = node.querySelectorAll ? node.querySelectorAll('yt-lockup-view-model') : [];
            for (var i = 0; i < inner.length; i++) {
                if (!seen.has(inner[i])) { seen.add(inner[i]); tag(inner[i]); }
            }
        }

        function sync() {
            var on = _bridgeGet(ENABLE_ATTR) === 'on' || _bridgeGet(TITLES_ENABLE_ATTR) === 'on';
            if (on && !observer) {
                observer = new _NATIVE.MutationObserver(function(records) {
                    var seen = new Set();
                    for (var i = 0; i < records.length; i++) {
                        var added = records[i].addedNodes;
                        for (var j = 0; j < added.length; j++) scan(added[j], seen);
                    }
                });
                observer.observe(document.documentElement, { childList: true, subtree: true });
                scan(document.documentElement, new Set());
            } else if (!on && observer) {
                observer.disconnect();
                observer = null;
            }
        }

        _obsRegister([ENABLE_ATTR, TITLES_ENABLE_ATTR], sync);
        sync();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Feature: Force DVR (data-ytkit-force-dvr)
    // ──────────────────────────────────────────────────────────────────
    // YouTube decides whether a live seekbar can rewind from the player
    // response, before the HTML5 player exposes a useful control surface.
    // This bridge stays off unless the isolated-world feature explicitly
    // sets the opt-in attribute. It patches both the initial global response
    // and SPA JSON.parse results, while leaving unrelated JSON untouched.
    (function() {
        'use strict';
        if (typeof document === 'undefined' || !document.documentElement
            || typeof JSON === 'undefined') return;

        var root = document.documentElement;
        var ENABLE_ATTR = 'data-ytkit-force-dvr';
        var STATUS_ATTR = 'data-ytkit-force-dvr-status';
        var REASON_ATTR = 'data-ytkit-force-dvr-reason';
        var enabled = false;
        var jsonParseInstalled = false;
        var responseHookInstalled = false;
        var originalJsonParse = null;

        function writeStatus(status, reason) {
            var next = String(status || 'off');
            if (root.getAttribute(STATUS_ATTR) !== next) {
                root.setAttribute(STATUS_ATTR, next);
            }
            if (reason) {
                if (root.getAttribute(REASON_ATTR) !== String(reason)) {
                    root.setAttribute(REASON_ATTR, String(reason));
                }
            } else {
                root.removeAttribute(REASON_ATTR);
            }
        }

        function findPlayerResponse(value) {
            if (!value || typeof value !== 'object') return null;
            if (value.videoDetails && typeof value.videoDetails === 'object') {
                return value;
            }
            if (value.playerResponse && typeof value.playerResponse === 'object'
                && value.playerResponse.videoDetails
                && typeof value.playerResponse.videoDetails === 'object') {
                return value.playerResponse;
            }
            return null;
        }

        function hasOwn(object, key) {
            return Object.prototype.hasOwnProperty.call(object, key);
        }

        function patchResponse(value) {
            var response = findPlayerResponse(value);
            if (!response) return 'ignored';

            var details = response.videoDetails;
            var isLive = details.isLive === true || details.isLive === 'true'
                || details.isLiveContent === true || details.isLiveContent === 'true'
                || details.isLivePlayback === true || details.isLivePlayback === 'true';
            if (!isLive) return 'not-live';

            // This boolean is the stable contract that makes the seekbar
            // scrubable. If YouTube removes or renames it, fail closed and
            // surface the drift instead of guessing at a new response shape.
            if (typeof details.isLiveDvrEnabled !== 'boolean') {
                return 'shape-drift';
            }

            details.isLiveDvrEnabled = true;

            var playerConfig = response.playerConfig;
            if (playerConfig && typeof playerConfig === 'object') {
                var mediaCommon = playerConfig.mediaCommonConfig;
                if (mediaCommon && typeof mediaCommon === 'object'
                    && hasOwn(mediaCommon, 'useServerDrivenAbr')) {
                    mediaCommon.useServerDrivenAbr = false;
                }
                var startConfig = playerConfig.serverPlaybackStartConfig;
                if (!startConfig && mediaCommon && typeof mediaCommon === 'object') {
                    startConfig = mediaCommon.serverPlaybackStartConfig;
                }
                if (startConfig && typeof startConfig === 'object'
                    && hasOwn(startConfig, 'enable')) {
                    startConfig.enable = false;
                }
            }

            // A server-driven ABR manifest can keep the player on a path that
            // ignores the DVR flag. Remove it only when a normal HLS/DASH
            // manifest is present, preserving malformed/incomplete payloads.
            var streamingData = response.streamingData;
            if (streamingData && typeof streamingData === 'object') {
                var hasManifest = (typeof streamingData.hlsManifestUrl === 'string'
                    && streamingData.hlsManifestUrl.length > 0)
                    || (typeof streamingData.dashManifestUrl === 'string'
                        && streamingData.dashManifestUrl.length > 0);
                if (hasManifest && hasOwn(streamingData, 'serverAbrStreamingUrl')) {
                    delete streamingData.serverAbrStreamingUrl;
                }
            }
            return 'applied';
        }

        function applyResponse(value) {
            if (!enabled) return;
            var result = 'ignored';
            try {
                result = patchResponse(value);
            } catch (error) {
                writeStatus('degraded', 'runtime-error');
                return;
            }
            if (result === 'applied') {
                writeStatus('applied', 'dvr-enabled');
            } else if (result === 'shape-drift') {
                writeStatus('degraded', 'response-shape-drift');
            } else if (result === 'not-live') {
                writeStatus('skipped', 'not-live');
            }
        }

        function installJsonParseHook() {
            if (jsonParseInstalled) return;
            var jsonObject = (typeof window !== 'undefined' && window.JSON) || JSON;
            if (!jsonObject || typeof jsonObject.parse !== 'function') return;
            originalJsonParse = jsonObject.parse;
            try {
                jsonObject.parse = function() {
                    var parsed = originalJsonParse.apply(this, arguments);
                    if (enabled) applyResponse(parsed);
                    return parsed;
                };
                jsonParseInstalled = true;
            } catch (error) {
                originalJsonParse = null;
            }
        }

        function installInitialResponseHook() {
            if (responseHookInstalled || typeof window === 'undefined') return;
            var descriptor = null;
            var current;
            try {
                descriptor = Object.getOwnPropertyDescriptor(window, 'ytInitialPlayerResponse');
                current = descriptor && hasOwn(descriptor, 'value')
                    ? descriptor.value : window.ytInitialPlayerResponse;
            } catch (error) {
                current = undefined;
            }

            try {
                Object.defineProperty(window, 'ytInitialPlayerResponse', {
                    configurable: descriptor ? descriptor.configurable : true,
                    enumerable: descriptor ? descriptor.enumerable : true,
                    get: function() {
                        if (descriptor && typeof descriptor.get === 'function') {
                            try {
                                return descriptor.get.call(this);
                            } catch (error) {
                                // reason: a page getter can throw during teardown; retain the cached response.
                            }
                        }
                        return current;
                    },
                    set: function(value) {
                        if (descriptor && typeof descriptor.set === 'function') {
                            try { descriptor.set.call(this, value); } catch (error) { current = value; }
                            try {
                                current = typeof descriptor.get === 'function'
                                    ? descriptor.get.call(this) : value;
                            } catch (error) { current = value; }
                        } else {
                            current = value;
                        }
                        if (enabled) applyResponse(value);
                    }
                });
                responseHookInstalled = true;
            } catch (error) {
                // reason: a non-configurable page property cannot be wrapped;
                // JSON.parse remains active and syncFromAttributes still
                // patches a current response when the user enables the feature.
            }
        }

        function syncFromAttributes() {
            var next = _bridgeGet(ENABLE_ATTR) === 'on';
            if (!next) {
                enabled = false;
                writeStatus('off');
                return;
            }
            enabled = true;
            var initial = null;
            try { initial = window.ytInitialPlayerResponse; } catch (error) { initial = null; }
            if (initial && typeof initial === 'object') {
                applyResponse(initial);
            } else {
                writeStatus('waiting', 'player-response');
            }
        }

        installJsonParseHook();
        installInitialResponseHook();
        _obsRegister([ENABLE_ATTR], syncFromAttributes);
        syncFromAttributes();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Feature: classic watch layout (data-ytkit-classic-watch-layout)
    // ──────────────────────────────────────────────────────────────────
    // YouTube's 2026-10 side-panel watch page is decided by ytcfg experiment
    // flags the page reads in this world. The rules live in
    // core/classic-watch-layout.js, loaded ahead of this file by the
    // manifest; this wrapper only hands it the bridge. It hooks nothing until
    // the isolated world publishes 'on'.
    (function installClassicWatchLayout() {
        var factory = globalThis.YTKitCore && globalThis.YTKitCore.createClassicWatchLayout;
        if (typeof factory !== 'function' || typeof document === 'undefined'
            || !document.documentElement) return;

        var ENABLE_ATTR = 'data-ytkit-classic-watch-layout';
        var FLAGS_ATTR = 'data-ytkit-classic-watch-layout-flags';
        var STATUS_ATTR = 'data-ytkit-classic-watch-layout-status';

        var layout = factory({
            root: window,
            document: document,
            MutationObserver: _NATIVE.MutationObserver,
            onStatus: function(state) {
                try {
                    _NATIVE.setAttribute(STATUS_ATTR, String(state));
                } catch (error) {
                    // reason: diagnostics must not affect the layout fix
                }
            }
        });

        function syncFromAttributes() {
            layout.setEnabled(_bridgeGet(ENABLE_ATTR) === 'on', _bridgeGet(FLAGS_ATTR) || '');
        }

        _obsRegister([ENABLE_ATTR, FLAGS_ATTR], syncFromAttributes);
        syncFromAttributes();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Feature: hide AI chapters (data-ytkit-hide-auto-chapters)
    // ──────────────────────────────────────────────────────────────────
    // YouTube's auto-generated chapters ride in the watch response: a
    // markersMap entry, an engagement panel, a chip and a description card.
    // core/auto-chapters.js decides what goes; this wrapper owns the
    // JSON.parse hook and the bridge, and installs nothing until the
    // isolated world publishes 'on'.
    //
    // On a hard load core/early-switches.js publishes the switch as soon as
    // storage answers, usually before YouTube assigns its inline
    // ytInitialData. That assignment is then caught by a one-shot setter and
    // cleaned before the app reads it. A switch that lands after the
    // assignment cleans the object in place instead. Every navigation after
    // that comes through the JSON.parse hook.
    (function installAutoChapterFilter() {
        var removeAutoChapters = globalThis.YTKitCore && globalThis.YTKitCore.removeAutoChapters;
        if (typeof removeAutoChapters !== 'function' || typeof document === 'undefined'
            || !document.documentElement || typeof JSON === 'undefined') return;

        var ENABLE_ATTR = 'data-ytkit-hide-auto-chapters';
        var STATUS_ATTR = 'data-ytkit-hide-auto-chapters-status';
        var enabled = false;
        var hookInstalled = false;
        var originalParse = null;
        var cleanedTotal = 0;
        var degraded = false;

        // 'degraded' describes a filter that's running; off reads off.
        function writeStatus() {
            var payload = !enabled ? 'off'
                : (degraded ? 'degraded' : 'on;cleaned=' + cleanedTotal);
            try {
                if (_NATIVE.getAttribute(STATUS_ATTR) !== payload) _NATIVE.setAttribute(STATUS_ATTR, payload);
            } catch (error) {
                // reason: diagnostics must not affect the response filter
            }
        }

        function applyResponse(value) {
            if (!enabled || !value || typeof value !== 'object') return;
            try {
                if (removeAutoChapters(value).changed) {
                    cleanedTotal += 1;
                    writeStatus();
                }
            } catch (error) {
                // A filter error must never break the page's own parse.
                degraded = true;
                writeStatus();
            }
        }

        function installParseHook() {
            if (hookInstalled) return;
            var jsonObject = (typeof window !== 'undefined' && window.JSON) || JSON;
            if (!jsonObject || typeof jsonObject.parse !== 'function') return;
            originalParse = jsonObject.parse;
            try {
                jsonObject.parse = function() {
                    var parsed = originalParse.apply(this, arguments);
                    if (enabled) applyResponse(parsed);
                    return parsed;
                };
                hookInstalled = true;
            } catch (error) {
                originalParse = null;
            }
        }

        // Only while the page hasn't assigned ytInitialData yet. A `var`
        // assignment in an inline script goes through an own accessor on
        // window, which hands the property back as plain data on first use,
        // so the page owns it from then on. Anything already there, including
        // another script's accessor, is left alone and read again at
        // DOMContentLoaded instead.
        var initialSetterInstalled = false;
        // When the setter can't go in (another script's accessor got there
        // first), the inline assignment still lands before DOMContentLoaded,
        // so look once more then and clean the value in place.
        var lateLookArmed = false;
        function cleanInitialDataAtDomReady() {
            if (lateLookArmed || typeof document === 'undefined' || document.readyState !== 'loading') return;
            lateLookArmed = true;
            try {
                document.addEventListener('DOMContentLoaded', function() {
                    lateLookArmed = false;
                    if (!enabled) return;
                    var data = null;
                    try { data = window.ytInitialData; } catch (error) { data = null; }
                    if (data && typeof data === 'object') applyResponse(data);
                }, { once: true });
            } catch (error) {
                lateLookArmed = false;
            }
        }

        function installInitialDataSetter() {
            if (initialSetterInstalled || typeof window === 'undefined') return;
            var descriptor;
            try {
                descriptor = Object.getOwnPropertyDescriptor(window, 'ytInitialData');
            } catch (error) {
                cleanInitialDataAtDomReady();
                return;
            }
            if (descriptor) {
                cleanInitialDataAtDomReady();
                return;
            }
            try {
                Object.defineProperty(window, 'ytInitialData', {
                    configurable: true,
                    enumerable: true,
                    get: function() { return undefined; },
                    set: function(value) {
                        try {
                            Object.defineProperty(window, 'ytInitialData', {
                                configurable: true,
                                enumerable: true,
                                writable: true,
                                value: value
                            });
                        } catch (error) {
                            // reason: the cleanup below still runs on the value itself
                        }
                        if (enabled) applyResponse(value);
                    }
                });
                initialSetterInstalled = true;
            } catch (error) {
                // reason: the JSON.parse hook still applies, and the look at
                // DOMContentLoaded cleans the first response in place
                cleanInitialDataAtDomReady();
            }
        }

        function syncFromAttributes() {
            var wasEnabled = enabled;
            enabled = _bridgeGet(ENABLE_ATTR) === 'on';
            if (enabled && !wasEnabled) {
                degraded = false;
                installParseHook();
                // The page keeps its first response for back navigation, so
                // clean that one too, whether or not it has rendered yet.
                var initial = null;
                try { initial = window.ytInitialData; } catch (error) { initial = null; }
                if (initial && typeof initial === 'object') applyResponse(initial);
                else installInitialDataSetter();
            }
            writeStatus();
        }

        _obsRegister([ENABLE_ATTR], syncFromAttributes);
        syncFromAttributes();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Anti-Translate Transcript (data-ytkit-original-transcript)
    // ──────────────────────────────────────────────────────────────────
    // YouTube picks the transcript's language on its server, from the page
    // language. The panel's own language menu asks for another one by naming a
    // caption track in the request, so this names the original track the first
    // time the panel loads. Only that one request is touched: a language picked
    // from the menu and a search in the transcript carry a continuation
    // instead of these params and go out as they are.
    (function installOriginalTranscript() {
        var select = globalThis.YTKitCore && globalThis.YTKitCore.audioTrackSelection;
        if (!select || typeof document === 'undefined' || !document.documentElement
            || typeof globalThis.fetch !== 'function') return;

        var ENABLE_ATTR = 'data-ytkit-original-transcript';
        var PANEL_ID = 'PAmodern_transcript_view';
        var enabled = false;
        var original = null;

        // The params are a small protobuf message: field 149 holding the video
        // id (1), a view flag (3) and, once a language is picked, the caption
        // track (6). Anything that doesn't read exactly like that is left alone.
        function withCaptionTrack(params, videoId, trackId) {
            var raw = atob(decodeURIComponent(params).replace(/-/g, '+').replace(/_/g, '/'));
            if (raw.charCodeAt(0) !== 0xaa || raw.charCodeAt(1) !== 0x09
                || raw.charCodeAt(2) !== raw.length - 3) return '';
            var inner = raw.slice(3);
            if (inner !== '\x0a\x0b' + videoId + '\x18' + inner.slice(-1) || inner.length !== 15) return '';
            var next = inner + '\x32' + String.fromCharCode(trackId.length) + trackId;
            if (next.length > 127) return '';
            return encodeURIComponent(btoa(raw.slice(0, 2) + String.fromCharCode(next.length) + next));
        }

        function originalTrackId(videoId) {
            var player = document.getElementById('movie_player');
            var response = player && typeof player.getPlayerResponse === 'function' ? player.getPlayerResponse() : null;
            if (!response || !response.videoDetails || response.videoDetails.videoId !== videoId) return '';
            var track = select.selectOriginalCaptionTrack(response);
            var id = track ? track.vssId : '';
            return /^[\x21-\x7e]{2,80}$/.test(id) ? id : '';
        }

        async function readBody(request) {
            var bytes = new Uint8Array(await request.arrayBuffer());
            var zipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
            if (!zipped) return new TextDecoder().decode(bytes);
            return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
        }

        // The request to send instead, or null to send YouTube's own.
        async function rewrite(request) {
            var body = _NATIVE.jsonParse(await readBody(request.clone()));
            if (!body || body.panelId !== PANEL_ID || typeof body.params !== 'string' || body.continuation) return null;
            var videoId = (/[?&]v=([\w-]{11})/.exec(location.search) || [])[1]
                || (/^\/live\/([\w-]{11})/.exec(location.pathname) || [])[1];
            var trackId = videoId ? originalTrackId(videoId) : '';
            var params = trackId ? withCaptionTrack(body.params, videoId, trackId) : '';
            if (!params) return null;
            body.params = params;
            var headers = new Headers(request.headers);
            headers.delete('content-encoding');
            return new Request(request.clone(), { body: _NATIVE.jsonStringify(body), headers: headers });
        }

        function patchedFetch(input, init) {
            var self = this;
            if (!enabled || init !== undefined || !(input instanceof Request)
                || input.url.indexOf('/youtubei/v1/get_panel') === -1) return original.apply(self, arguments);
            return rewrite(input).catch(function() {
                // reason: a request that can't be read goes out as YouTube made it
                return null;
            }).then(function(next) { return original.call(self, next || input); });
        }

        function syncFromAttributes() {
            enabled = _bridgeGet(ENABLE_ATTR) === 'on';
            if (enabled && !original) {
                original = globalThis.fetch;
                globalThis.fetch = patchedFetch;
            } else if (!enabled && original && globalThis.fetch === patchedFetch) {
                // Something that wrapped fetch after us still calls this one, so
                // it is only taken off when it is the outermost.
                globalThis.fetch = original;
                original = null;
            }
        }

        _obsRegister([ENABLE_ATTR], syncFromAttributes);
        syncFromAttributes();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Sort by Length on a channel's Videos tab. The grid's data and its
    // continuation pages are only reachable from this world, so
    // core/channel-length-sort.js runs here; this wrapper hands it the page
    // objects and the browse request, and switches it from the bridge.
    (function installChannelLengthSort() {
        var lengthSort = globalThis.YTKitCore && globalThis.YTKitCore.channelLengthSort;
        if (!lengthSort || typeof lengthSort.createChannelLengthSort !== 'function'
            || typeof document === 'undefined' || !document.documentElement) return;

        var ENABLE_ATTR = 'data-ytkit-channel-length-sort';
        var LABEL_ATTR = 'data-ytkit-channel-length-sort-label';
        var STATUS_ATTR = 'data-ytkit-channel-length-sort-status';
        var nativeFetch = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;

        function innertubeContext() {
            try {
                var ytcfg = window.ytcfg;
                var context = ytcfg && typeof ytcfg.get === 'function' ? ytcfg.get('INNERTUBE_CONTEXT') : null;
                return context || (ytcfg && ytcfg.data_ && ytcfg.data_.INNERTUBE_CONTEXT) || null;
            } catch (error) {
                return null;
            }
        }

        // Signed-in pages send cookies; a request YouTube refuses that way is
        // tried once more without them, since channel uploads are public.
        function fetchPage(token) {
            var context = innertubeContext();
            if (!nativeFetch || !context) return Promise.reject(new Error('no innertube context'));
            var body = _NATIVE.jsonStringify({ context: context, continuation: token });
            function send(credentials) {
                return nativeFetch('/youtubei/v1/browse?prettyPrint=false', {
                    method: 'POST',
                    credentials: credentials,
                    headers: { 'content-type': 'application/json' },
                    body: body
                }).then(function(response) {
                    if (!response.ok) throw new Error('browse ' + response.status);
                    return response.text();
                }).then(function(text) { return _NATIVE.jsonParse(text); });
            }
            return send('same-origin').catch(function() { return send('omit'); });
        }

        var controller = lengthSort.createChannelLengthSort({
            document: document,
            window: window,
            fetchPage: fetchPage,
            setTimeout: function(fn, ms) { return setTimeout(fn, ms); },
            clearTimeout: function(id) { clearTimeout(id); },
            onStatus: function(status) {
                try {
                    if (_NATIVE.getAttribute(STATUS_ATTR) !== status) _NATIVE.setAttribute(STATUS_ATTR, status);
                } catch (error) {
                    // reason: diagnostics must not affect the sort
                }
            }
        });

        function syncFromAttributes() {
            controller.setLabel(_bridgeGet(LABEL_ATTR));
            var enabled = _bridgeGet(ENABLE_ATTR) === 'on';
            if (enabled !== controller.isEnabled()) controller.setEnabled(enabled);
        }

        _obsRegister([ENABLE_ATTR, LABEL_ATTR], syncFromAttributes);
        syncFromAttributes();
    })();

    // ──────────────────────────────────────────────────────────────────
    // Feature 1: codec blocker (data-ytkit-codec, data-ytkit-max-fps)
    // ──────────────────────────────────────────────────────────────────
(function() {
    'use strict';

    if (typeof HTMLVideoElement === 'undefined') return;

    var _origCanPlay = HTMLVideoElement.prototype.canPlayType;
    var _origIsTypeSupported = typeof MediaSource !== 'undefined' && MediaSource && MediaSource.isTypeSupported
        ? MediaSource.isTypeSupported.bind(MediaSource) : null;
    var _origDecodingInfo = (typeof MediaCapabilities !== 'undefined' && MediaCapabilities.prototype.decodingInfo)
        ? MediaCapabilities.prototype.decodingInfo : null;
    var _codec = 'auto';
    // The codec family actually enforced. With the 'efficient' mode this is
    // resolved asynchronously from MediaCapabilities and can stay 'auto'.
    var _effective = 'auto';
    // Force Standard Frame Rate: the fastest frame rate YouTube may pick, or
    // 0 for no limit. YouTube first asks about an impossible frame rate
    // (framerate=9999) to learn whether the browser reads that part at all, so
    // refusing it here is also what makes YouTube ask per format.
    var _maxFps = 0;
    var _patched = false;
    var _efficientProbe = null;

    // Ordered cheapest-decode first: when several candidates come back equally
    // smooth and power efficient the first one wins.
    var EFFICIENT_CANDIDATES = [
        { family: 'h264', contentType: 'video/mp4; codecs="avc1.640028"' },
        { family: 'vp9', contentType: 'video/webm; codecs="vp09.00.10.08"' },
        { family: 'av1', contentType: 'video/mp4; codecs="av01.0.08M.08"' }
    ];

    function probeEfficientCodec() {
        if (_efficientProbe) return _efficientProbe;
        var capabilities = (typeof navigator !== 'undefined') ? navigator.mediaCapabilities : null;
        if (!capabilities || !_origDecodingInfo) {
            // No API to ask — behave exactly like 'auto'.
            _efficientProbe = Promise.resolve(null);
            return _efficientProbe;
        }
        _efficientProbe = Promise.all(EFFICIENT_CANDIDATES.map(function(candidate) {
            var query = {
                type: 'media-source',
                video: {
                    contentType: candidate.contentType,
                    width: 1920,
                    height: 1080,
                    bitrate: 4000000,
                    framerate: 30
                }
            };
            try {
                return _origDecodingInfo.call(capabilities, query).then(function(info) {
                    return {
                        family: candidate.family,
                        supported: !!(info && info.supported),
                        efficient: !!(info && info.supported && info.smooth && info.powerEfficient)
                    };
                }, function() {
                    return { family: candidate.family, supported: false, efficient: false };
                });
            } catch (e) {
                return Promise.resolve({ family: candidate.family, supported: false, efficient: false });
            }
        })).then(function(results) {
            var efficient = results.filter(function(r) { return r.efficient; });
            var supported = results.filter(function(r) { return r.supported; });
            // Nothing to choose from, or the device reports every supported
            // candidate as equally efficient: the answer carries no signal, so
            // leave YouTube's own selection alone.
            if (!efficient.length || efficient.length === supported.length) return null;
            return efficient[0].family;
        }, function() {
            return null;
        });
        return _efficientProbe;
    }

    function isTooFast(framerate) {
        return _maxFps > 0 && Number(framerate) > _maxFps;
    }

    function shouldBlock(type) {
        if (_maxFps > 0) {
            var framerate = /framerate\s*=\s*"?(\d+(?:\.\d+)?)/i.exec(type);
            if (framerate && isTooFast(framerate[1])) return true;
        }
        if (_effective === 'h264' && /vp0?9|av01/i.test(type)) return true;
        if (_effective === 'vp9') {
            if (/av01/i.test(type)) return true;
            if (/avc1/i.test(type) && !/vp0?9/i.test(type)) return true;
        }
        if (_effective === 'av1') {
            if ((/vp0?9|avc1/i.test(type)) && !/av01/i.test(type)) return true;
        }
        return false;
    }

    function sync() {
        if (_codec === 'efficient') {
            // No codec is refused until the device answers; a rejected or
            // absent API resolves to null and keeps current behavior. The
            // frame rate limit needs no answer, so it doesn't wait.
            if (_maxFps) applyPatch();
            probeEfficientCodec().then(function(family) {
                if (_codec !== 'efficient') return;
                _effective = family || 'auto';
                applyPatch();
            });
            return;
        }
        _effective = _codec;
        applyPatch();
    }

    function applyPatch() {
        if (_effective === 'auto' && !_maxFps) {
            if (_patched) {
                HTMLVideoElement.prototype.canPlayType = _origCanPlay;
                if (_origIsTypeSupported) MediaSource.isTypeSupported = _origIsTypeSupported;
                if (_origDecodingInfo) MediaCapabilities.prototype.decodingInfo = _origDecodingInfo;
                _patched = false;
            }
            return;
        }
        HTMLVideoElement.prototype.canPlayType = function(type) {
            if (shouldBlock(type)) return '';
            return _origCanPlay.call(this, type);
        };
        if (_origIsTypeSupported) {
            MediaSource.isTypeSupported = function(type) {
                if (shouldBlock(type)) return false;
                return _origIsTypeSupported(type);
            };
        }
        // YouTube also queries MediaCapabilities.decodingInfo to select codecs.
        // Without this override, YouTube can bypass canPlayType/isTypeSupported.
        if (_origDecodingInfo) {
            MediaCapabilities.prototype.decodingInfo = function(config) {
                var video = config && config.video;
                var contentType = video && video.contentType;
                if (contentType && (shouldBlock(contentType) || isTooFast(video.framerate))) {
                    return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
                }
                return _origDecodingInfo.call(this, config);
            };
        }
        _patched = true;
    }

    function readMaxFps() {
        var limit = Number(_bridgeGet('data-ytkit-max-fps'));
        return limit > 0 ? limit : 0;
    }

    _obsRegister(['data-ytkit-codec', 'data-ytkit-max-fps'], function() {
        // A cleared switch reads as null, which is "auto" and "no limit":
        // core/early-switches.js takes one back when its feature didn't start.
        var codec = _bridgeGet('data-ytkit-codec') || 'auto';
        var maxFps = readMaxFps();
        if (codec === _codec && maxFps === _maxFps) return;
        _codec = codec;
        _maxFps = maxFps;
        sync();
    });

    // Exposed for the codec-bridge tests; the page never calls these.
    // MAIN-world scripts share the PAGE's global scope. `typeof module`
    // is only a Node/CommonJS signal here; a page that defined its own
    // CommonJS shim would have had it overwritten with bridge internals.
    // Gate on the Node runtime itself, which a page can never fake.
    const inNodeTests = typeof process !== 'undefined'
        && !!process.versions
        && typeof process.versions.node === 'string';
    if (inNodeTests && typeof module !== 'undefined' && module.exports) {
        module.exports = { probeEfficientCodec: probeEfficientCodec, EFFICIENT_CANDIDATES: EFFICIENT_CANDIDATES };
    }

    var initial = _bridgeGet('data-ytkit-codec');
    _maxFps = readMaxFps();
    if (initial) _codec = initial;
    if (initial || _maxFps) sync();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 2: Quality forcer
    // ──────────────────────────────────────────────────────────────────
    // Premium-aware, no-UI. Calls movie_player.setPlaybackQualityRange
    // directly (the same API used by Auto-HD-FPS, Iridium, Enhancer for
    // YouTube, and the popular YouTube HD Premium userscript). Never
    // opens the gear menu. ISOLATED world toggles this by setting
    // <html data-ytkit-quality="on">.
(function() {
    'use strict';
    if (typeof document === 'undefined') return;

    var ON = false;
    var lastApplied = '';     // `${videoId}:${quality}` to avoid re-applying needlessly
    var pendingTimer = null;
    var pendingContextTimer = null;
    var DEBUG = false;
    var PlayerTaskManager = _mainTasks;
    var TASK_EVENTS = ['loadstart', 'loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data'];
    var RETRY_DELAYS = [0, 150, 400, 1000, 1800, 3000];

    function log() {
        if (!DEBUG) return;
        try { console.log.apply(console, ['[Astra Deck quality]'].concat([].slice.call(arguments))); } catch (e) { /* reason: debug logging is best-effort */ }
    }

    function isShortsPath() {
        try {
            return typeof location !== 'undefined' && typeof location.pathname === 'string'
                && location.pathname.indexOf('/shorts/') === 0;
        } catch (e) {
            return false;
        }
    }

    function getPlayer() {
        // On Shorts, YouTube keeps the hidden watch #movie_player in DOM after a
        // Watch -> Shorts SPA transition; prefer #shorts-player on Shorts routes.
        if (isShortsPath()) {
            return document.getElementById('shorts-player') ||
                   document.querySelector('ytd-reel-video-renderer[is-active] .html5-video-player') ||
                   document.getElementById('movie_player') ||
                   document.querySelector('.html5-video-player');
        }
        return document.getElementById('movie_player') ||
               document.querySelector('.html5-video-player');
    }

    function getVideoId() {
        try {
            var u = new URL(location.href);
            var fromQuery = u.searchParams.get('v');
            if (fromQuery) return fromQuery;
            var segs = u.pathname.split('/');
            if ((segs[1] === 'shorts' || segs[1] === 'embed' || segs[1] === 'live') && segs[2]) {
                return segs[2];
            }
            return '';
        } catch (e) { return ''; }
    }

    // YouTube's AI-upscaled "Super resolution" tiers (since late 2025). Each
    // adaptive format carries `xtags`, a base64url protobuf of key/value pairs,
    // and sr=1 marks an upscale (yt-dlp keys on the same pair). The quality
    // list's "Super resolution" label is display text and missing on some
    // videos, so it only decides when this video's formats can't be read.
    var SKIP_UPSCALED = false;

    function xtagPairs(xtags) {
        var pairs = [];
        if (typeof xtags !== 'string' || !xtags || xtags.length > 1024) return pairs;
        var raw;
        try {
            var b64 = xtags.replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            raw = atob(b64);
        } catch (e) { return pairs; } // reason: not base64, so there are no tags to read
        // One length-delimited field at i: [field number, bytes, next index].
        function field(s, i) {
            var tag = s.charCodeAt(i);
            if ((tag & 0x80) || (tag & 7) !== 2) return null;
            var len = 0, shift = 0, j = i + 1, b;
            do {
                if (j >= s.length || shift > 14) return null;
                b = s.charCodeAt(j++);
                len |= (b & 0x7f) << shift;
                shift += 7;
            } while (b & 0x80);
            return j + len > s.length ? null : [tag >> 3, s.slice(j, j + len), j + len];
        }
        for (var i = 0; i < raw.length;) {
            var entry = field(raw, i);
            if (!entry) break;
            i = entry[2];
            if (entry[0] !== 1) continue;
            var key = '', value = '';
            for (var k = 0; k < entry[1].length;) {
                var part = field(entry[1], k);
                if (!part) break;
                k = part[2];
                if (part[0] === 1) key = part[1];
                else if (part[0] === 2) value = part[1];
            }
            pairs.push([key, value]);
        }
        return pairs;
    }

    function isUpscaledFormat(format) {
        var xtags = format && format.xtags;
        if (!xtags && format && typeof format.url === 'string') {
            var m = /[?&]xtags=([^&]*)/.exec(format.url);
            try { xtags = m ? decodeURIComponent(m[1]) : ''; } catch (e) { xtags = ''; } // reason: a malformed escape means no readable tag
        }
        var pairs = xtagPairs(xtags);
        for (var i = 0; i < pairs.length; i++) {
            if (pairs[i][0] === 'sr' && pairs[i][1] === '1') return true;
        }
        return false;
    }

    // The qualities whose every video format is an upscale, or null while the
    // player's formats belong to another video (a Watch to Shorts switch hands
    // them over late).
    function upscaledFromFormats(p, data) {
        var response = null;
        try { response = p && typeof p.getPlayerResponse === 'function' ? p.getPlayerResponse() : null; }
        catch (e) { response = null; } // reason: partially initialized player can throw on its response
        var videoId = getVideoId();
        if (!response || !response.videoDetails || !videoId || response.videoDetails.videoId !== videoId) return null;
        var formats = response.streamingData && response.streamingData.adaptiveFormats;
        if (!formats || !formats.length) return null;
        var byHeight = {};
        var levels = data || [];
        for (var d = 0; d < levels.length; d++) {
            var h = levels[d] && parseInt(levels[d].qualityLabel, 10);
            if (h && levels[d].quality && !byHeight[h]) byHeight[h] = levels[d].quality;
        }
        var tagged = {}, plain = {};
        for (var i = 0; i < formats.length; i++) {
            var f = formats[i];
            if (!f || (f.mimeType ? !/^video\//.test(f.mimeType) : !f.qualityLabel)) continue;
            var q = f.quality || byHeight[parseInt(f.qualityLabel, 10) || f.height];
            if (!q) continue;
            if (isUpscaledFormat(f)) tagged[q] = true;
            else plain[q] = true;
        }
        var out = {};
        for (var key in tagged) if (!plain[key]) out[key] = true;
        return out;
    }

    function upscaledQualities(p, data) {
        if (!SKIP_UPSCALED) return null;
        var fromFormats = upscaledFromFormats(p, data);
        if (fromFormats) return fromFormats;
        var out = {};
        var levels = data || [];
        for (var i = 0; i < levels.length; i++) {
            var details = levels[i] && levels[i].paygatedQualityDetails;
            if (details && /super\s*resolution/i.test(details.paygatedIndicatorText || '')) out[levels[i].quality] = true;
        }
        return out;
    }

    // Premium-aware best pick. data is highest-first per YouTube convention.
    // `skip` holds qualities to pass over (the upscaled tiers); when it would
    // leave nothing, the full list decides as before.
    function pickBest(data, skip) {
        if (!data || !data.length) return null;
        var real = [];
        for (var i = 0; i < data.length; i++) {
            if (data[i] && data[i].quality && data[i].quality !== 'auto' && !(skip && skip[data[i].quality])) real.push(data[i]);
        }
        if (!real.length) return skip ? pickBest(data, null) : null;
        var topQ = real[0].quality;
        var topTier = [];
        for (var j = 0; j < real.length; j++) {
            if (real[j].quality === topQ) topTier.push(real[j]);
        }
        // Premium label patterns: "1080p Premium", "1080p60 Premium", etc.
        for (var k = 0; k < topTier.length; k++) {
            var label = topTier[k].qualityLabel || '';
            if (/premium/i.test(label)) return topTier[k];
        }
        return topTier[0];
    }

    function apply(ctx) {
        if (!ON) return;
        // A per-context choice wins. Both ran on the same player events, so
        // the best tier went straight back over it.
        if (_bridgeGet('data-ytkit-quality-target')) { lastApplied = ''; return true; }
        if (ctx && (ctx.reason === 'loadstart' || ctx.reason === 'navigate' || ctx.reason === 'page-data')) {
            lastApplied = '';
        }
        var p = getPlayer();
        if (!p || typeof p.setPlaybackQualityRange !== 'function') return false;

        var data = null;
        if (typeof p.getAvailableQualityData === 'function') {
            try { data = p.getAvailableQualityData(); } catch (e) {
                // reason: partially initialized player can throw on quality APIs
                data = null;
            }
        }

        var target = null;
        var skip = upscaledQualities(p, data);
        if (data && data.length) {
            target = pickBest(data, skip);
        } else if (typeof p.getAvailableQualityLevels === 'function') {
            // Legacy fallback — no Premium awareness possible without labels
            var levels = null;
            try { levels = p.getAvailableQualityLevels(); } catch (e) {
                // reason: partially initialized player can throw on quality APIs
                levels = null;
            }
            if (levels && levels.length) {
                for (var pass = skip ? 0 : 1; pass < 2 && !target; pass++) {
                    for (var i = 0; i < levels.length; i++) {
                        if (!levels[i] || levels[i] === 'auto' || (pass === 0 && skip[levels[i]])) continue;
                        target = { quality: levels[i] };
                        break;
                    }
                }
            }
        }

        if (!target) return false;
        var key = getVideoId() + ':' + target.quality + ':' + (target.qualityLabel || '');
        if (key === lastApplied) return true;

        try {
            p.setPlaybackQualityRange(target.quality, target.quality);
            if (typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(target.quality);
            lastApplied = key;
            log('applied', target.quality, target.qualityLabel || '');
            return true;
        } catch (e) { log('apply failed', e && e.message); return false; }
    }

    function cancelTask(id, timerName) {
        if (PlayerTaskManager && typeof PlayerTaskManager.cancel === 'function') PlayerTaskManager.cancel(id);
        if (timerName === 'quality' && pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
        if (timerName === 'context' && pendingContextTimer) { clearTimeout(pendingContextTimer); pendingContextTimer = null; }
    }

    function schedule(delay, reason) {
        if (PlayerTaskManager && typeof PlayerTaskManager.schedule === 'function') {
            PlayerTaskManager.schedule('ytkit-main:autoMaxResolution', apply, {
                owner: 'ytkit-main',
                reason: reason || 'manual',
                delay: delay || 0,
                needsVideo: true,
                needsPlayer: true,
                maxAttempts: RETRY_DELAYS.length,
                retryDelays: RETRY_DELAYS,
                events: TASK_EVENTS
            });
            return;
        }
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(function() { pendingTimer = null; apply(); }, delay || 0);
    }

    function reset(reason) { lastApplied = ''; schedule(0, reason || 'reset'); }

    // Trigger sources — the player rebuilds quality data shortly after each of these.
    if (!PlayerTaskManager) {
        document.addEventListener('loadstart', function(e) {
            if (!ON) return;
            if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) reset('loadstart');
        }, true);
        document.addEventListener('loadedmetadata', function(e) {
            if (!ON) return;
            if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) schedule(150, 'loadedmetadata');
        }, true);
        document.addEventListener('canplay', function(e) {
            if (!ON) return;
            if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) schedule(0, 'canplay');
        }, true);
        // SPA navigation, from the isolated world.
        //
        // `yt-navigate-finish` and `yt-page-data-updated` are CustomEvents
        // YouTube dispatches, which makes them indistinguishable from ones a
        // page script dispatches — same type, same isTrusted, same everything.
        // The isolated world re-dispatches its own with a sealed sequence
        // number, so a forged navigate is just an event with the wrong detail
        // on it.
        _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
            if (!ON || !_isOwnNavigate(event)) return;
            if (event.detail.reason === 'page-data') schedule(200, 'page-data');
            else reset('navigate');
        });
    }

    function syncFromAttr() {
        var v = _bridgeGet('data-ytkit-quality');
        var next = (v === 'on');
        if (next === ON) return;
        ON = next;
        if (ON) reset('attribute');
        else { lastApplied = ''; cancelTask('ytkit-main:autoMaxResolution', 'quality'); }
    }

    function syncSkipUpscaled() {
        var next = _bridgeGet('data-ytkit-quality-skip-upscaled') === 'on';
        if (next === SKIP_UPSCALED) return;
        SKIP_UPSCALED = next;
        if (ON) reset('attribute');
    }

    _obsRegister(['data-ytkit-quality-skip-upscaled'], syncSkipUpscaled);
    _obsRegister(['data-ytkit-quality'], syncFromAttr);

    // Initial state — read what ISOLATED may have already set before document_idle.
    syncSkipUpscaled();
    syncFromAttr();

    // ── v4.1.0: per-context quality target ──
    // data-ytkit-quality-target carries an explicit quality string written by
    // qualityProfileMatrix (ISOLATED world). When present, it overrides the
    // best-quality picker above; when removed, the picker resumes, or the
    // quality the player had before the first override comes back.
    var _ctxLastApplied = '';
    var _ctxBefore = null;

    // The player saves every quality it's given as the viewer's own choice for
    // all videos. A hidden tab's 144p would then greet the next video, so the
    // saved choice is put back as it was.
    var QUALITY_CHOICE_KEY = 'yt-player-quality';
    function setQualityUnsaved(p, quality) {
        var saved;
        try { saved = localStorage.getItem(QUALITY_CHOICE_KEY); } catch (e) { /* reason: storage can be blocked; the quality still applies */ }
        p.setPlaybackQualityRange(quality, quality);
        if (quality !== 'auto' && typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(quality);
        if (saved === undefined) return;
        try {
            if (saved === null) localStorage.removeItem(QUALITY_CHOICE_KEY);
            else localStorage.setItem(QUALITY_CHOICE_KEY, saved);
        } catch (e) { /* reason: a full or blocked store only loses the tidy-up */ }
    }
    function clearContextQuality() {
        _ctxLastApplied = '';
        if (_ctxBefore === null) return true;
        if (ON) { _ctxBefore = null; reset('context-cleared'); return true; }
        var p = getPlayer();
        if (!p || typeof p.setPlaybackQualityRange !== 'function') return false;
        try { setQualityUnsaved(p, _ctxBefore); _ctxBefore = null; return true; }
        catch (e) { log('per-context restore failed', e && e.message); return false; }
    }
    function applyContextQuality(ctx) {
        if (ctx && (ctx.reason === 'loadedmetadata' || ctx.reason === 'navigate' || ctx.reason === 'page-data' || ctx.reason === 'player-state')) {
            _ctxLastApplied = '';
        }
        var target = _bridgeGet('data-ytkit-quality-target');
        if (!target) return clearContextQuality();
        var p = getPlayer();
        if (!p || typeof p.setPlaybackQualityRange !== 'function') return false;
        var vid = getVideoId();
        var key = vid + ':ctx:' + target;
        // The player drops an unsaved choice when it loads the next video, so
        // ask it rather than trust the last call.
        var preferred = (typeof p.getPreferredQuality === 'function' && p.getPreferredQuality()) || '';
        if (key === _ctxLastApplied && (!preferred || preferred === target)) return true;
        try {
            if (_ctxBefore === null) _ctxBefore = preferred || 'auto';
            setQualityUnsaved(p, target);
            _ctxLastApplied = key;
            log('per-context quality applied', target);
            return true;
        } catch (e) { log('per-context apply failed', e && e.message); return false; }
    }
    function scheduleContextQuality(reason, delay) {
        if (PlayerTaskManager && typeof PlayerTaskManager.schedule === 'function') {
            PlayerTaskManager.schedule('ytkit-main:contextQuality', applyContextQuality, {
                owner: 'ytkit-main',
                reason: reason || 'manual',
                delay: delay || 0,
                needsVideo: true,
                needsPlayer: true,
                maxAttempts: RETRY_DELAYS.length,
                retryDelays: RETRY_DELAYS,
                events: ['loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data']
            });
            return;
        }
        if (pendingContextTimer) clearTimeout(pendingContextTimer);
        pendingContextTimer = setTimeout(function() {
            pendingContextTimer = null;
            applyContextQuality();
        }, delay || 0);
    }
    _obsRegister(['data-ytkit-quality-target', 'data-ytkit-quality-context'], function() {
        _ctxLastApplied = '';
        scheduleContextQuality('attribute', 0);
    });
    if (!PlayerTaskManager) {
        document.addEventListener('loadedmetadata', function(e) {
            if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) {
                _ctxLastApplied = '';
                scheduleContextQuality('loadedmetadata', 0);
            }
        }, true);
        _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
            if (!_isOwnNavigate(event)) return;
            _ctxLastApplied = '';
            scheduleContextQuality('navigate', 0);
        });
    }
    scheduleContextQuality('init', 0);
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 3: Audio-track preference bridge
    // ──────────────────────────────────────────────────────────────────
    // Audio-track APIs are page-owned and are not reliably visible from an
    // MV3 content script's ISOLATED world. The content runtime writes only
    // reviewed, bounded attributes; this MAIN-world bridge performs the
    // player call through the same route-aware retry manager as quality.
(function() {
    'use strict';
    var selection = globalThis.YTKitCore && globalThis.YTKitCore.audioTrackSelection;
    if (!selection || typeof selection.createAudioTrackBridge !== 'function') return;

    var bridge = selection.createAudioTrackBridge({
        document: document,
        location: location,
        taskManager: _mainTasks,
        read: function(_documentRef, name) { return _bridgeGet(name); }
    });
    var attrs = selection.ATTRS;
    _obsRegister([attrs.language, attrs.descriptive, attrs.original], function() {
        bridge.sync('attribute');
    });
    bridge.sync('init');
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 3.1: Auto-Subtitles caption-track bridge
    // ──────────────────────────────────────────────────────────────────
    // `#movie_player.getOption`/`setOption` live on the page-world player
    // object and are inaccessible from Chromium's ISOLATED content script.
    // The isolated feature publishes `data-ytkit-auto-subtitles` and
    // `data-ytkit-auto-subtitle-lang`; this bridge applies the preferred
    // BCP-47 language list (preferring manual tracks over ASR) in MAIN world.
(function() {
    'use strict';
    if (typeof document === 'undefined' || !document.documentElement) return;

    var ENABLE_ATTR = 'data-ytkit-auto-subtitles';
    var LANG_ATTR = 'data-ytkit-auto-subtitle-lang';
    var TASK_ID = 'ytkit-main:autoSubtitles';
    var TASK_EVENTS = ['loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data'];
    var RETRY_DELAYS = [0, 250, 600, 1400, 2600];
    var enabled = false;
    var lastEnabled = null;
    var lastLang = null;
    var lastUrlVideoId = '';
    var appliedKey = '';

    function normalizeLang(value) {
        return String(value || '').trim().replace(/_/g, '-').toLowerCase();
    }

    function parsePreferredList(raw) {
        var parts = String(raw || '').split(',');
        var out = [];
        for (var i = 0; i < parts.length; i++) {
            var code = normalizeLang(parts[i]);
            if (!code || code === 'auto') continue;
            if (out.indexOf(code) === -1) out.push(code);
        }
        return out;
    }

    function langMatches(left, right, exactOnly) {
        var a = normalizeLang(left);
        var b = normalizeLang(right);
        if (!a || !b) return false;
        if (a === b) return true;
        if (exactOnly) return false;
        return a.split('-')[0] === b.split('-')[0];
    }

    function isAsrTrack(track) {
        if (!track || typeof track !== 'object') return false;
        if (track.isAutoGenerated === true) return true;
        if (String(track.kind || '').trim().toLowerCase() === 'asr') return true;
        var vssId = String(track.vssId || track.vss_id || '').trim().toLowerCase();
        return vssId.indexOf('a.') === 0;
    }

    function pickTrackFromPool(pool, preferredList) {
        if (!pool.length) return null;
        for (var i = 0; i < preferredList.length; i++) {
            var target = preferredList[i];
            for (var j = 0; j < pool.length; j++) {
                if (langMatches(pool[j].languageCode, target, true)) return pool[j];
            }
            var base = target.split('-')[0];
            if (!base) continue;
            for (var k = i + 1; k < preferredList.length; k++) {
                var candidate = preferredList[k];
                if (candidate.split('-')[0] !== base) continue;
                for (var m = 0; m < pool.length; m++) {
                    if (langMatches(pool[m].languageCode, candidate, true)) return pool[m];
                }
            }
            for (var n = 0; n < pool.length; n++) {
                if (langMatches(pool[n].languageCode, target, false)) return pool[n];
            }
        }
        return null;
    }

    function pickCaptionTrack(tracks, preferredList) {
        if (!Array.isArray(tracks) || tracks.length === 0 || preferredList.length === 0) return null;
        var manualTracks = [];
        var asrTracks = [];
        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i];
            if (!tr || typeof tr !== 'object') continue;
            if (isAsrTrack(tr)) asrTracks.push(tr);
            else manualTracks.push(tr);
        }
        return pickTrackFromPool(manualTracks, preferredList) || pickTrackFromPool(asrTracks, preferredList);
    }

    function isSameCaptionTrack(a, b) {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
        var aVss = String(a.vssId || a.vss_id || '').trim().toLowerCase();
        var bVss = String(b.vssId || b.vss_id || '').trim().toLowerCase();
        if (aVss && bVss) return aVss === bVss;
        var aLang = normalizeLang(a.languageCode);
        var bLang = normalizeLang(b.languageCode);
        return Boolean(aLang) && aLang === bLang && isAsrTrack(a) === isAsrTrack(b);
    }

    function hasActiveCaptionTrack(track) {
        if (!track || typeof track !== 'object') return false;
        return Boolean(
            normalizeLang(track.languageCode)
            || String(track.vssId || track.vss_id || '').trim()
        );
    }

    function getActivePlayer() {
        var path = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '';
        if (path.indexOf('/shorts/') === 0) {
            return document.getElementById('shorts-player') || document.getElementById('movie_player');
        }
        return document.getElementById('movie_player');
    }

    function getUrlVideoId() {
        try {
            var params = new URLSearchParams(location.search || '');
            var v = params.get('v');
            if (v) return v;
            var m = String(location.pathname || '').match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
            return m ? m[1] : '';
        } catch (_) {
            return '';
        }
    }

    function getPlayerVideoId(player) {
        try {
            var data = player && typeof player.getVideoData === 'function' ? player.getVideoData() : null;
            return (data && data.video_id) ? String(data.video_id) : '';
        } catch (_) {
            return '';
        }
    }

    function pickFallbackTrack(tracks) {
        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i];
            if (tr && typeof tr === 'object' && !isAsrTrack(tr)) return tr;
        }
        for (var j = 0; j < tracks.length; j++) {
            if (tracks[j] && typeof tracks[j] === 'object') return tracks[j];
        }
        return null;
    }

    function applySubtitles() {
        if (!enabled) return true;
        var rawLang = _bridgeGet(LANG_ATTR) || '';
        var preferredList = parsePreferredList(rawLang);
        var player = getActivePlayer();
        if (!player || typeof player.getOption !== 'function' || typeof player.setOption !== 'function') {
            return false;
        }
        var urlVideoId = getUrlVideoId();
        var playerVideoId = getPlayerVideoId(player);
        // Wait for the player to catch up across SPA navigations rather than
        // settling against the outgoing video's tracks.
        if (urlVideoId && playerVideoId && urlVideoId !== playerVideoId) {
            return false;
        }
        var videoId = urlVideoId || playerVideoId;
        var key = videoId + '|' + (preferredList.length ? preferredList.join(',') : 'auto');
        if (videoId && appliedKey === key) return true;
        try {
            var tracks = player.getOption('captions', 'tracklist');
            if (!Array.isArray(tracks) || tracks.length === 0) {
                if (typeof player.loadModule === 'function') {
                    try { player.loadModule('captions'); } catch (_) { /* reason: optional captions module loader */ }
                }
                return false;
            }
            var active = player.getOption('captions', 'track');
            var chosen = preferredList.length ? pickCaptionTrack(tracks, preferredList) : null;
            if (!chosen) {
                // When set to auto or preferred languages are absent, turn captions
                // on cleanly if none are currently active (important on Shorts where
                // no .ytp-subtitles-button exists in the isolated DOM).
                if (!hasActiveCaptionTrack(active)) {
                    chosen = pickFallbackTrack(tracks);
                }
            }
            if (chosen && !isSameCaptionTrack(active, chosen)) {
                player.setOption('captions', 'track', chosen);
            }
            if (videoId) {
                appliedKey = key;
                lastUrlVideoId = videoId;
            }
            return true;
        } catch (_) {
            return false;
        }
    }

    function schedule(reason) {
        if (!enabled) return;
        if (_mainTasks) {
            _mainTasks.schedule(TASK_ID, applySubtitles, {
                reason: reason || 'sync',
                delay: 0,
                needsVideo: true,
                events: TASK_EVENTS,
                retryDelays: RETRY_DELAYS,
                maxAttempts: RETRY_DELAYS.length
            });
        } else {
            applySubtitles();
        }
    }

    function sync() {
        var nextEnabled = _bridgeGet(ENABLE_ATTR) === 'on';
        var nextLang = String(_bridgeGet(LANG_ATTR) || '');
        if (nextEnabled === lastEnabled && nextLang === lastLang) return;
        lastEnabled = nextEnabled;
        lastLang = nextLang;
        enabled = nextEnabled;
        appliedKey = '';
        if (!enabled) {
            if (_mainTasks) _mainTasks.cancel(TASK_ID);
            return;
        }
        schedule('attribute');
    }

    // ── Skip Auto-Generated Captions, and Caption Timing ──
    // Both need the page's own player. The first turns auto-generated captions
    // back off when they come on without the viewer asking. The second edits
    // the timings in YouTube's own caption download and has the player load it
    // again, so YouTube still does the drawing.
    var SKIP_ATTR = 'data-ytkit-skip-auto-captions';
    var TIMING_ATTR = 'data-ytkit-caption-timing';
    var CAPTION_STATE_ATTR = 'data-ytkit-caption-state';
    var CAPTION_TASK_ID = 'ytkit-main:captionRules';
    // Dual Subtitles asks for this to learn which language is already on
    // screen, which its own world can't read off the player.
    var WANT_TRACK_ATTR = 'data-ytkit-want-caption-track';
    var TRACK_ATTR = 'data-ytkit-caption-track';
    // Subtitle Styling asks whether the captions the player just downloaded
    // came with their creator's own colors or placement.
    var WATCH_STYLES_ATTR = 'data-ytkit-watch-caption-styles';
    var STYLED_ATTR = 'data-ytkit-caption-styled';
    // Pens that set any of these are a creator's look; YouTube's default pen is {}.
    var PEN_STYLE_KEYS = ['fcForeColor', 'foForeAlpha', 'bcBackColor', 'boBackAlpha', 'etEdgeType'];
    // Auto-generated tracks sit at 100, so only a window this high counts as placed.
    var PLACED_ABOVE = 75;
    // Where YouTube remembers whether captions were on.
    var CAPTION_CHOICE_KEY = 'yt-player-caption-persistence';
    var CAPTION_CONTROLS = '.ytp-subtitles-button, .ytp-settings-menu, .ytkit-po-cc';
    var MAX_CAPTION_SHIFT_MS = 10000;
    var skipAuto = false;
    var timing = false;
    var watchTrack = false;
    var watchStyles = false;
    var shift = { videoId: '', ms: 0 };
    var lastTiming = '';
    var allowedVideoId = '';
    var listeningForChoice = false;
    var requestsPatched = false;
    var captionPlayers = new WeakSet();

    // Runs a caption call that would also change what YouTube remembers, and
    // puts the viewer's own choice back.
    function keepCaptionChoice(run) {
        var kept = null;
        var readable = false;
        try { kept = localStorage.getItem(CAPTION_CHOICE_KEY); readable = true; } catch (_) { /* reason: storage can be blocked */ }
        run();
        if (!readable) return;
        try {
            if (kept === null) localStorage.removeItem(CAPTION_CHOICE_KEY);
            else localStorage.setItem(CAPTION_CHOICE_KEY, kept);
        } catch (_) { /* reason: storage can be blocked */ }
    }

    function dropAutoCaptions(player) {
        if (!skipAuto || player !== getActivePlayer()) return;
        // An ad brings its own captions, and the video's come after it.
        if (player.classList && player.classList.contains('ad-showing')) return;
        var videoId = getPlayerVideoId(player);
        if (videoId && videoId === allowedVideoId) return;
        try {
            var active = player.getOption('captions', 'track');
            if (!hasActiveCaptionTrack(active) || !isAsrTrack(active)) return;
            var tracks = player.getOption('captions', 'tracklist');
            var written = (Array.isArray(tracks) ? tracks : []).filter(function(track) {
                return track && !isAsrTrack(track);
            });
            var better = pickTrackFromPool(written, [normalizeLang(active.languageCode)]);
            keepCaptionChoice(function() {
                if (better) player.setOption('captions', 'track', better);
                else if (player.isSubtitlesOn()) player.toggleSubtitles();
            });
        } catch (_) { /* reason: the captions module comes and goes with the video */ }
    }

    function noteCaptionChoice(event) {
        if (!skipAuto || !event.isTrusted) return;
        var target = event.target;
        if (event.type === 'keydown') {
            if (String(event.key).toLowerCase() !== 'c' || event.ctrlKey || event.metaKey || event.altKey) return;
            if (target && (target.isContentEditable || /^(?:input|textarea|select)$/i.test(target.tagName || ''))) return;
        } else if (!target || typeof target.closest !== 'function'
            || !(target.closest(CAPTION_CONTROLS)
                || (/^\/shorts\//.test(location.pathname) && target.closest('ytd-menu-popup-renderer')))) {
            return;
        }
        // The address first: during an ad the player answers with the ad's ID.
        allowedVideoId = getUrlVideoId() || getPlayerVideoId(getActivePlayer());
    }

    function shiftCaptionText(text, ms) {
        var data;
        try { data = _NATIVE.jsonParse(text); } catch (_) { return text; }
        if (!data || !Array.isArray(data.events)) return text;
        data.events = data.events.filter(function(event) {
            var start = Number(event && event.tStartMs);
            if (!Number.isFinite(start)) return true;
            var timed = Number.isFinite(Number(event.dDurationMs));
            // No words: this one opens the caption window the others write into.
            if (!event.segs) {
                if (timed && ms > 0) event.dDurationMs += ms;
                return true;
            }
            var moved = start + ms;
            if (moved < 0) {
                if (timed) {
                    event.dDurationMs += moved;
                    if (event.dDurationMs <= 0) return false;
                }
                moved = 0;
            }
            event.tStartMs = moved;
            return true;
        });
        return _NATIVE.jsonStringify(data);
    }

    function captionRequestVideoId(url) {
        try {
            var parsed = new URL(String(url), location.href);
            return /\/api\/timedtext$/.test(parsed.pathname) ? parsed.searchParams.get('v') || '' : '';
        } catch (_) {
            return '';
        }
    }

    function captionTextIsStyled(text) {
        var data;
        try { data = JSON.parse(text); } catch (_) { return false; }
        var pens = data && Array.isArray(data.pens) ? data.pens : [];
        for (var i = 0; i < pens.length; i++) {
            for (var k = 0; k < PEN_STYLE_KEYS.length; k++) {
                if (pens[i] && pens[i][PEN_STYLE_KEYS[k]] !== undefined) return true;
            }
        }
        var spots = data && Array.isArray(data.wpWinPositions) ? data.wpWinPositions : [];
        for (var j = 0; j < spots.length; j++) {
            if (spots[j] && typeof spots[j].avVerPos === 'number' && spots[j].avVerPos < PLACED_ABOVE) return true;
        }
        return false;
    }

    // Installed the first time somebody moves captions, or Subtitle Styling
    // asks about a creator's own styles, never before.
    function patchCaptionRequests() {
        if (requestsPatched || typeof window.XMLHttpRequest !== 'function') return;
        requestsPatched = true;
        var proto = window.XMLHttpRequest.prototype;
        var open = proto.open;
        var requests = new WeakMap();
        function mirror(xhr, name) {
            var native = Object.getOwnPropertyDescriptor(proto, name);
            if (!native || !native.get) return;
            Object.defineProperty(xhr, name, {
                configurable: true,
                enumerable: true,
                get: function() {
                    var value = native.get.call(xhr);
                    var request = requests.get(xhr);
                    if (!request || typeof value !== 'string' || xhr.readyState !== 4) return value;
                    if (watchStyles && request.styled === undefined) {
                        request.styled = captionTextIsStyled(value);
                        _NATIVE.setAttribute(STYLED_ATTR, request.videoId + '|' + (request.styled ? 'yes' : 'no'));
                    }
                    if (!shift.ms || request.videoId !== shift.videoId) return value;
                    if (request.source !== value || request.ms !== shift.ms) {
                        request.source = value;
                        request.ms = shift.ms;
                        request.shifted = shiftCaptionText(value, shift.ms);
                    }
                    return request.shifted;
                }
            });
        }
        proto.open = function(method, url) {
            var videoId = captionRequestVideoId(url);
            if (videoId) {
                if (!requests.has(this)) {
                    mirror(this, 'responseText');
                    mirror(this, 'response');
                }
                requests.set(this, { videoId: videoId });
            } else {
                requests.delete(this);
            }
            return open.apply(this, arguments);
        };
    }

    function reloadCaptions() {
        var player = getActivePlayer();
        try {
            if (!player || !player.isSubtitlesOn()) return;
            keepCaptionChoice(function() { player.setOption('captions', 'reload', true); });
        } catch (_) { /* reason: the next caption load picks the timing up */ }
    }

    // `videoId|language`, with no language while captions are off.
    function publishActiveTrack(player) {
        if (!watchTrack || player !== getActivePlayer()) return;
        var active = null;
        try { active = player.getOption('captions', 'track'); } catch (_) { /* reason: the captions module comes and goes with the video */ }
        var language = hasActiveCaptionTrack(active) ? normalizeLang(active.languageCode) : '';
        _NATIVE.setAttribute(TRACK_ATTR, getPlayerVideoId(player) + '|' + language);
    }

    function applyCaptionRules() {
        if (!skipAuto && !timing && !watchTrack) return true;
        var player = getActivePlayer();
        if (!player || typeof player.getOption !== 'function' || typeof player.addEventListener !== 'function') return false;
        if (!captionPlayers.has(player)) {
            captionPlayers.add(player);
            // After YouTube has finished its own switch, before it's painted.
            player.addEventListener('captionschanged', function() {
                Promise.resolve().then(function() {
                    dropAutoCaptions(player);
                    publishActiveTrack(player);
                });
            });
        }
        dropAutoCaptions(player);
        publishActiveTrack(player);
        // Until the player has moved on to the video in the address bar.
        if (!timing) return !watchTrack || getPlayerVideoId(player) === getUrlVideoId();
        var videoId = getUrlVideoId();
        if (!videoId || getPlayerVideoId(player) !== videoId || typeof player.getPlayerResponse !== 'function') return false;
        var response = player.getPlayerResponse();
        var details = (response && response.videoDetails) || {};
        if (details.videoId && details.videoId !== videoId) return false;
        var list = response && response.captions && response.captions.playerCaptionsTracklistRenderer;
        var has = Boolean(list && list.captionTracks && list.captionTracks.length && !details.isLive);
        _NATIVE.setAttribute(CAPTION_STATE_ATTR, videoId + '|' + (has ? 'yes' : 'no'));
        return true;
    }

    function scheduleCaptionRules(reason) {
        if (!skipAuto && !timing && !watchTrack) return;
        if (!_mainTasks) {
            applyCaptionRules();
            return;
        }
        _mainTasks.schedule(CAPTION_TASK_ID, applyCaptionRules, {
            reason: reason,
            delay: 0,
            needsVideo: true,
            events: TASK_EVENTS,
            retryDelays: RETRY_DELAYS,
            maxAttempts: RETRY_DELAYS.length
        });
    }

    function syncCaptionRules() {
        var nextSkip = _bridgeGet(SKIP_ATTR) === 'on';
        var nextTiming = String(_bridgeGet(TIMING_ATTR) || '');
        var nextWatch = _bridgeGet(WANT_TRACK_ATTR) === 'on';
        var nextStyles = _bridgeGet(WATCH_STYLES_ATTR) === 'on';
        if (nextSkip === skipAuto && nextTiming === lastTiming && nextWatch === watchTrack
            && nextStyles === watchStyles) return;
        var started = (nextSkip && !skipAuto) || (Boolean(nextTiming) && !timing) || (nextWatch && !watchTrack);
        if (nextWatch !== watchTrack) {
            watchTrack = nextWatch;
            if (!watchTrack) _NATIVE.removeAttribute(TRACK_ATTR);
        }
        if (nextStyles !== watchStyles) {
            watchStyles = nextStyles;
            if (watchStyles) {
                patchCaptionRequests();
                // What the player downloaded before the hook went in goes unread.
                reloadCaptions();
            } else {
                _NATIVE.removeAttribute(STYLED_ATTR);
            }
        }
        skipAuto = nextSkip;
        if (skipAuto && !listeningForChoice) {
            listeningForChoice = true;
            _NATIVE.addEventListener('click', noteCaptionChoice, true);
            _NATIVE.addEventListener('keydown', noteCaptionChoice, true);
        }
        if (nextTiming !== lastTiming) {
            lastTiming = nextTiming;
            timing = Boolean(nextTiming);
            var parts = nextTiming.split('|');
            var ms = parts.length === 2 ? Math.round(Number(parts[1])) : 0;
            var before = shift;
            shift = Number.isFinite(ms) && ms
                ? { videoId: parts[0], ms: Math.max(-MAX_CAPTION_SHIFT_MS, Math.min(MAX_CAPTION_SHIFT_MS, ms)) }
                : { videoId: '', ms: 0 };
            if (shift.ms) patchCaptionRequests();
            var open = getUrlVideoId();
            if ((before.ms && before.videoId === open) || (shift.ms && shift.videoId === open)) reloadCaptions();
            if (!timing) _NATIVE.removeAttribute(CAPTION_STATE_ATTR);
        }
        if (started) scheduleCaptionRules('attribute');
        else if (!skipAuto && !timing && !watchTrack && _mainTasks) _mainTasks.cancel(CAPTION_TASK_ID);
    }

    _obsRegister([SKIP_ATTR, TIMING_ATTR, WANT_TRACK_ATTR, WATCH_STYLES_ATTR], syncCaptionRules);
    _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
        if ((!skipAuto && !timing && !watchTrack) || !_isOwnNavigate(event)) return;
        if (allowedVideoId && allowedVideoId !== getUrlVideoId()) allowedVideoId = '';
        scheduleCaptionRules('navigate');
    });
    syncCaptionRules();

    _obsRegister([ENABLE_ATTR, LANG_ATTR], sync);
    _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
        if (!enabled || !_isOwnNavigate(event)) return;
        var reason = _getAdmittedNavigateReason(event);
        var urlId = getUrlVideoId();
        if (reason === 'page-data' && urlId && urlId === lastUrlVideoId) return;
        lastUrlVideoId = urlId;
        appliedKey = '';
        schedule('navigate');
    });
    sync();
})();

    // ──────────────────────────────────────────────────────────────────
    // Turn Off YouTube's Keys
    // ──────────────────────────────────────────────────────────────────
    // features/youtube-keys/index.js publishes the rows that are off. This
    // listener goes on window in the capture phase at document start, so it
    // runs before every key listener YouTube adds, and stops a keydown (and
    // its keyup) for a row that's off. Nothing typed into a field, nothing with
    // Ctrl, Alt or Meta, no Space on a focused control, and no arrow, Home or
    // End inside a menu, tab list, listbox or slider is touched.
(function() {
    'use strict';
    if (typeof window === 'undefined' || typeof document === 'undefined' || !document.documentElement) return;

    var KEYS_ATTR = 'data-ytkit-youtube-keys-off';
    // Space presses these itself, so a Space there is the control's, not YouTube's.
    var PRESSABLE = 'button, a[href], summary, [role="button"], [role="link"], [role="menuitem"], '
        + '[role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="switch"], '
        + '[role="tab"], [role="option"], [role="radio"]';
    // Arrows, Home and End move focus or a value inside these, so a press there
    // is the widget's: YouTube's settings menu and Astra's own menus and tabs.
    var NAVIGABLE = '[role="menu"], [role="menubar"], [role="menuitem"], [role="menuitemcheckbox"], '
        + '[role="menuitemradio"], [role="listbox"], [role="option"], [role="tablist"], [role="tab"], '
        + '[role="radiogroup"], [role="radio"], [role="tree"], [role="treeitem"], [role="grid"], '
        + '[role="gridcell"], [role="slider"], [role="spinbutton"], [role="scrollbar"]';
    var NAVIGATION_ROWS = { seekArrows: true, volumeArrows: true, homeEnd: true };
    // The player's own seek and volume bars are sliders too, and focus stays
    // on the seek bar after a click on it. A blocked key stays off there.
    var PLAYER_SLIDERS = '.ytp-progress-bar, .ytp-volume-panel';
    var off = {};
    var anyOff = false;

    function keyRow(event) {
        var key = String(event.key || '');
        if (key === ' ' || event.code === 'Space') return 'space';
        if (key === 'ArrowLeft' || key === 'ArrowRight') return 'seekArrows';
        if (key === 'ArrowUp' || key === 'ArrowDown') return 'volumeArrows';
        if (key === 'Home' || key === 'End') return 'homeEnd';
        if (/^[0-9]$/.test(key)) return 'digits';
        if (key === ',' || key === '.') return 'frames';
        if (key === '<' || key === '>') return 'speed';
        if (key === '/') return 'slash';
        var letter = key.length === 1 ? key.toLowerCase() : '';
        if (event.shiftKey) return letter === 'n' || letter === 'p' ? 'nextPrevious' : '';
        return /^[kjlmftic]$/.test(letter) ? letter : '';
    }

    function typedInto(target) {
        if (!target) return false;
        if (target.isContentEditable) return true;
        return /^(INPUT|TEXTAREA|SELECT)$/.test(String(target.tagName || '').toUpperCase());
    }

    function stopYouTubeKey(event) {
        if (!anyOff || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        var row = keyRow(event);
        if (!row || !off[row]) return;
        var path = typeof event.composedPath === 'function' ? event.composedPath() : null;
        var target = (path && path[0]) || event.target;
        if (typedInto(target)) return;
        var canClose = target && typeof target.closest === 'function';
        if (row === 'space' && canClose && target.closest(PRESSABLE)) return;
        if (NAVIGATION_ROWS[row] && canClose && target.closest(NAVIGABLE) && !target.closest(PLAYER_SLIDERS)) return;
        event.stopImmediatePropagation();
    }

    function sync() {
        var next = {};
        var any = false;
        var rows = String(_bridgeGet(KEYS_ATTR) || '').split(',');
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i].trim();
            if (row) { next[row] = true; any = true; }
        }
        off = next;
        anyOff = any;
    }

    window.addEventListener('keydown', stopYouTubeKey, true);
    window.addEventListener('keyup', stopYouTubeKey, true);
    _obsRegister([KEYS_ATTR], sync);
    sync();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 3.2: Auto-Dubbed Audio detection bridge
    // ──────────────────────────────────────────────────────────────────
    // `player.getAudioTrack()` is page-world only in MV3 Chromium. When the
    // isolated `notifyAutoDubbedAudio` feature is enabled, inspect the active
    // audio track in MAIN world and publish bounded detection metadata to
    // `<html data-ytkit-autodub-info="...">` so the content script can toast.
(function() {
    'use strict';
    if (typeof document === 'undefined' || !document.documentElement) return;

    var ENABLE_ATTR = 'data-ytkit-notify-autodub';
    var INFO_ATTR = 'data-ytkit-autodub-info';
    var TASK_ID = 'ytkit-main:notifyAutoDubbed';
    var TASK_EVENTS = ['loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data'];
    var RETRY_DELAYS = [300, 1000, 2200, 4000];
    var enabled = false;
    var lastEnabled = null;
    var lastUrlVideoId = '';
    var reportedKey = '';

    function getActivePlayer() {
        var path = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '';
        if (path.indexOf('/shorts/') === 0) {
            return document.getElementById('shorts-player') || document.getElementById('movie_player');
        }
        return document.getElementById('movie_player');
    }

    function getUrlVideoId() {
        try {
            var params = new URLSearchParams(location.search || '');
            var v = params.get('v');
            if (v) return v;
            var m = String(location.pathname || '').match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
            return m ? m[1] : '';
        } catch (_) {
            return '';
        }
    }

    function getPlayerVideoId(player) {
        try {
            var data = player && typeof player.getVideoData === 'function' ? player.getVideoData() : null;
            return (data && data.video_id) ? String(data.video_id) : '';
        } catch (_) {
            return '';
        }
    }

    function clearInfo() {
        try {
            if (_NATIVE.removeAttribute) _NATIVE.removeAttribute(INFO_ATTR);
        } catch (_) { /* reason: best-effort cleanup */ }
    }

    function readTrackId(sel, track) {
        if (sel && typeof sel.getTrackId === 'function') return sel.getTrackId(track);
        try {
            var info = typeof track.getLanguageInfo === 'function' ? track.getLanguageInfo() : null;
            if (info && typeof info.id === 'string' && info.id) return info.id;
        } catch (_) { /* reason: player track accessor may throw */ }
        return String(track.id || track.audioTrackId || track.key || '');
    }

    function readTrackLabel(sel, track) {
        if (sel && typeof sel.getTrackLabel === 'function') return sel.getTrackLabel(track);
        try {
            var info = typeof track.getLanguageInfo === 'function' ? track.getLanguageInfo() : null;
            if (info && typeof info.name === 'string' && info.name) return info.name;
        } catch (_) { /* reason: player track accessor may throw */ }
        return String(track.name || track.displayName || '');
    }

    function isExplicitOriginal(sel, track, id, name) {
        if (sel && typeof sel.isExplicitOriginalTrack === 'function') {
            return sel.isExplicitOriginalTrack(track);
        }
        try {
            var info = typeof track.getLanguageInfo === 'function' ? track.getLanguageInfo() : null;
            if (info && info.isOriginal === true) return true;
        } catch (_) { /* reason: player track accessor may throw */ }
        return track.isOriginal === true
            || /\.4(?=\.|$)/.test(id)
            || /(?:^|\W)original(?:\W|$)/i.test(name);
    }

    function inspectAudioTrack() {
        if (!enabled) return true;
        var player = getActivePlayer();
        if (!player || typeof player.getAudioTrack !== 'function') return false;
        var urlVideoId = getUrlVideoId();
        var playerVideoId = getPlayerVideoId(player);
        if (urlVideoId && playerVideoId && urlVideoId !== playerVideoId) {
            return false;
        }
        var videoId = urlVideoId || playerVideoId;
        if (!videoId) return false;
        try {
            var track = player.getAudioTrack();
            if (!track || typeof track !== 'object') return false;
            var sel = _audioTrackSelection;
            var id = readTrackId(sel, track);
            var name = readTrackLabel(sel, track);
            var autoDubbedFlag = sel && typeof sel.isAutoDubbedTrack === 'function'
                ? sel.isAutoDubbedTrack(track)
                : Boolean(track.isAutoDubbed);
            var availableTracks = [];
            if (typeof player.getAvailableAudioTracks === 'function') {
                try {
                    var list = player.getAvailableAudioTracks();
                    if (Array.isArray(list)) availableTracks = list;
                } catch (_) { /* reason: optional player method */ }
            }
            var isDubbedSignal = autoDubbedFlag
                || /\.3(?=\.|$)/.test(id)
                || /dubbed|auto.?dub|\bAI\b/i.test(name);
            var explicitOriginal = !isDubbedSignal && isExplicitOriginal(sel, track, id, name);
            // Uninitialized placeholder `{}` before tracks populate: retry later.
            if (!id && !name && !autoDubbedFlag && !explicitOriginal && availableTracks.length === 0) {
                return false;
            }
            var otherExplicitOriginal = false;
            if (!explicitOriginal && availableTracks.length > 1) {
                for (var i = 0; i < availableTracks.length; i++) {
                    var cand = availableTracks[i];
                    if (!cand || cand === track || typeof cand !== 'object') continue;
                    var candId = readTrackId(sel, cand);
                    var candName = readTrackLabel(sel, cand);
                    if (candId && id && candId === id) continue;
                    if (isExplicitOriginal(sel, cand, candId, candName)) {
                        otherExplicitOriginal = true;
                        break;
                    }
                }
            }
            var autoDubbed = autoDubbedFlag
                || (!explicitOriginal && (isDubbedSignal || otherExplicitOriginal));
            var isOriginal = explicitOriginal || !autoDubbed;
            var key = videoId + '|' + id + '|' + (autoDubbed ? '1' : '0');
            if (reportedKey === key) return true;
            reportedKey = key;
            lastUrlVideoId = videoId;
            var payload = _NATIVE.jsonStringify({
                videoId: videoId,
                id: String(id || '').slice(0, 64),
                name: String(name || '').slice(0, 120),
                isOriginal: Boolean(isOriginal),
                autoDubbed: Boolean(autoDubbed)
            });
            if (_NATIVE.setAttribute) _NATIVE.setAttribute(INFO_ATTR, payload);
            return true;
        } catch (_) {
            return false;
        }
    }

    function schedule(reason) {
        if (!enabled) return;
        if (_mainTasks) {
            _mainTasks.schedule(TASK_ID, inspectAudioTrack, {
                reason: reason || 'sync',
                delay: 0,
                needsVideo: true,
                events: TASK_EVENTS,
                retryDelays: RETRY_DELAYS,
                maxAttempts: RETRY_DELAYS.length
            });
        } else {
            inspectAudioTrack();
        }
    }

    function sync() {
        var nextEnabled = _bridgeGet(ENABLE_ATTR) === 'on';
        if (nextEnabled === lastEnabled) return;
        lastEnabled = nextEnabled;
        enabled = nextEnabled;
        reportedKey = '';
        if (!enabled) {
            if (_mainTasks) _mainTasks.cancel(TASK_ID);
            clearInfo();
            return;
        }
        schedule('attribute');
    }

    _obsRegister([ENABLE_ATTR], sync);
    _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
        if (!enabled || !_isOwnNavigate(event)) return;
        var reason = _getAdmittedNavigateReason(event);
        var urlId = getUrlVideoId();
        if (reason === 'page-data' && urlId && urlId === lastUrlVideoId) return;
        lastUrlVideoId = urlId;
        reportedKey = '';
        clearInfo();
        schedule('navigate');
    });
    sync();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 3.6: Audio-only / bandwidth saver
    // ──────────────────────────────────────────────────────────────────
    // Capability-gated. YouTube's page-owned movie_player does NOT expose
    // an audio-only itag through any public or semi-public method, so this
    // never claims to deliver an
    // audio-only stream: it probes for one, and when the player has none it
    // pins the lowest available quality and publishes `lowest-quality` as the
    // reason so the ISOLATED surface can say what actually happened. Never
    // emulate it by muting, seeking, or detaching the media element.
(function() {
    'use strict';
    if (typeof document === 'undefined' || !document.documentElement) return;

    var ENABLE_ATTR = 'data-ytkit-audio-only';
    var STATUS_ATTR = 'data-ytkit-audio-only-status';
    var REASON_ATTR = 'data-ytkit-audio-only-reason';
    var ON = false;
    var appliedKey = '';
    var restoreQuality = null;
    var pendingTimer = null;
    var PlayerTaskManager = _mainTasks;
    var TASK_ID = 'ytkit-main:audioOnly';
    var TASK_EVENTS = ['loadstart', 'loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data'];
    var RETRY_DELAYS = [0, 150, 400, 1000, 1800, 3000];

    function writeStatus(status, reason) {
        var root = document.documentElement;
        var nextStatus = String(status || 'off');
        var nextReason = reason ? String(reason).slice(0, 240) : '';
        if (root.getAttribute(STATUS_ATTR) !== nextStatus) root.setAttribute(STATUS_ATTR, nextStatus);
        if (nextReason) {
            if (root.getAttribute(REASON_ATTR) !== nextReason) root.setAttribute(REASON_ATTR, nextReason);
        } else {
            root.removeAttribute(REASON_ATTR);
        }
    }

    function onShorts() {
        return typeof location !== 'undefined' && String(location.pathname || '').indexOf('/shorts/') === 0;
    }

    function player() {
        if (onShorts()) {
            return document.getElementById('shorts-player')
                || document.querySelector('ytd-reel-video-renderer[is-active] .html5-video-player')
                || document.getElementById('movie_player') || document.querySelector('.html5-video-player');
        }
        return document.getElementById('movie_player') || document.querySelector('.html5-video-player');
    }

    function mainVideo() {
        if (onShorts()) {
            return document.querySelector('ytd-reel-video-renderer[is-active] video.html5-main-video')
                || document.querySelector('#shorts-player video.html5-main-video')
                || document.querySelector('.html5-main-video');
        }
        return document.querySelector('.html5-main-video');
    }

    // Live streams are NOT excluded. Pinning a quality has no live-latency
    // hazard — YouTube offers quality selection on live streams itself —
    // and a multi-hour stream is the longest, most expensive session a
    // viewer has, which is exactly where this mode earns its keep.

    // Ordered worst-to-best. The player reports availability per video, so the
    // first entry it actually offers is the cheapest stream we can pin.
    var LADDER = ['tiny', 'small', 'medium', 'large', 'hd720'];

    function cheapestQuality(p) {
        var available = [];
        try {
            if (typeof p.getAvailableQualityLevels === 'function') {
                available = p.getAvailableQualityLevels() || [];
            }
        } catch (_) {
            // reason: the quality API is not part of the public IFrame surface
        }
        if (!available.length) return 'tiny';
        for (var i = 0; i < LADDER.length; i++) {
            if (available.indexOf(LADDER[i]) !== -1) return LADDER[i];
        }
        return available[available.length - 1];
    }

    // Probe for a genuine audio-only entry. No shipping player build exposes
    // one today; this exists so the feature upgrades itself for free if one
    // ever appears, rather than silently continuing to under-deliver.
    function audioOnlyQuality(p) {
        try {
            if (typeof p.getAvailableQualityData !== 'function') return null;
            var data = p.getAvailableQualityData() || [];
            for (var i = 0; i < data.length; i++) {
                var entry = data[i] || {};
                var label = String(entry.qualityLabel || '');
                if (entry.isAudioOnly === true || /audio\s*only/i.test(label)) {
                    return entry.quality || null;
                }
            }
        } catch (_) {
            // reason: quality metadata shape is undocumented and build-specific
        }
        return null;
    }

    function apply(ctx) {
        if (!ON) { release(); return true; }
        if (ctx && (ctx.reason === 'loadstart' || ctx.reason === 'navigate' || ctx.reason === 'page-data')) {
            appliedKey = '';
        }
        var p = player();
        var video = mainVideo();
        if (!p || !video) return false;

        if (typeof p.setPlaybackQualityRange !== 'function') {
            writeStatus('degraded', 'player-api-missing');
            return true;
        }

        var audioQuality = audioOnlyQuality(p);
        var target = audioQuality || cheapestQuality(p);
        var key = target + ':' + (audioQuality ? 'audio' : 'video');
        if (key === appliedKey) return true;

        if (restoreQuality === null) {
            try {
                restoreQuality = (typeof p.getPlaybackQuality === 'function' && p.getPlaybackQuality()) || '';
            } catch (_) {
                restoreQuality = '';
            }
        }
        try {
            p.setPlaybackQualityRange(target, target);
            if (typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(target);
            appliedKey = key;
            // The reason is the honest part: `audio-stream` only when the
            // player really offered one, `lowest-quality` otherwise.
            writeStatus('applied', (audioQuality ? 'audio-stream:' : 'lowest-quality:') + target);
            return true;
        } catch (_) {
            writeStatus('degraded', 'player-api-error');
            return true;
        }
    }

    function release() {
        appliedKey = '';
        var p = player();
        if (!p || typeof p.setPlaybackQualityRange !== 'function' || !restoreQuality) {
            restoreQuality = null;
            writeStatus('off');
            return;
        }
        try {
            // Hand the pin back rather than leaving the player stuck at 144p
            // after the feature is switched off.
            p.setPlaybackQualityRange(restoreQuality, restoreQuality);
            writeStatus('off', 'restored:' + restoreQuality);
        } catch (_) {
            writeStatus('off', 'restore-failed');
        }
        restoreQuality = null;
    }

    function cancelTask() {
        if (PlayerTaskManager && typeof PlayerTaskManager.cancel === 'function') {
            PlayerTaskManager.cancel(TASK_ID);
        }
        if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
    }

    function schedule(delay, reason) {
        if (PlayerTaskManager && typeof PlayerTaskManager.schedule === 'function') {
            PlayerTaskManager.schedule(TASK_ID, apply, {
                owner: 'ytkit-main',
                reason: reason || 'manual',
                delay: delay || 0,
                needsVideo: true,
                needsPlayer: true,
                maxAttempts: RETRY_DELAYS.length,
                retryDelays: RETRY_DELAYS,
                events: TASK_EVENTS
            });
            return;
        }
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(function() {
            pendingTimer = null;
            apply({ reason: reason || 'manual' });
        }, delay || 0);
    }

    function syncFromAttr() {
        var next = _bridgeGet(ENABLE_ATTR) === 'on';
        if (next === ON) {
            if (ON) schedule(0, 'attribute');
            return;
        }
        ON = next;
        appliedKey = '';
        cancelTask();
        if (ON) {
            writeStatus('retry', 'waiting-for-player');
            schedule(0, 'attribute');
        } else {
            release();
        }
    }

    if (!PlayerTaskManager) {
        document.addEventListener('loadstart', function(e) {
            if (ON && e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) {
                appliedKey = '';
                schedule(0, 'loadstart');
            }
        }, true);
        _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
            if (!ON || !_isOwnNavigate(event)) return;
            appliedKey = '';
            schedule(0, 'navigate');
        });
    }

    _obsRegister([ENABLE_ATTR], syncFromAttr);
    syncFromAttr();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 4+5: Shared audio processing graph
    // ──────────────────────────────────────────────────────────────────
    // Single AudioContext for ALL audio features (mono-to-stereo,
    // volume boost, audio normalization, auto-gain, high-pass, and sync offset). createMediaElementSource is
    // one-shot per element — multiple AudioContexts competing for the
    // same <video> would throw InvalidStateError. The shared graph is:
    //   source → [vocal remover] → monoMerge → compressor → highPass → [3-band EQ] → analyser → autoGain → pan → boostGain → delay → destination
    // Each node passes through when its feature is disabled. Speed Through
    // Silence adds no node: it reads the analyser and sets the video's rate.
(function() {
    'use strict';
    var AC = typeof AudioContext !== 'undefined' ? AudioContext
           : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null;
    if (!AC) return;

    var _monoEnabled = false;
    var _boostGain = 1.0;
    var _normalizeEnabled = false;
    var _autoGainEnabled = false;
    var _highPassEnabled = false;
    var _audioEqEnabled = false;
    var _audioEqLowDb = 0;
    var _audioEqMidDb = 0;
    var _audioEqHighDb = 0;
    var _panValue = 0;
    var _audioSyncOffsetMs = 0;
    var _delayNode = null;
    var _autoGainMeter = null;
    var _autoGainSamples = null;
    var AUTO_GAIN_TARGET_RMS = 0.14;
    var AUTO_GAIN_MIN = 1.0;
    var AUTO_GAIN_MAX = 3.0;
    var AUTO_GAIN_INTERVAL_MS = 250;
    var HIGH_PASS_CUTOFF_HZ = 80;
    var HIGH_PASS_BYPASS_HZ = 10;
    var HIGH_PASS_Q = 0.707;
    var EQ_LOW_FREQUENCY_HZ = 120;
    var EQ_MID_FREQUENCY_HZ = 1000;
    var EQ_HIGH_FREQUENCY_HZ = 8000;
    var EQ_Q = 1;
    var AUDIO_EQ_GAIN_LIMIT_DB = 12;
    // Vocal Remover. After Youtube HTML5 Karaoke by heyqule (greasyfork
    // 423603, GPL, idea only). Lead vocals sit dead center in most stereo
    // mixes, so left minus right cancels them. The kick and bass sit there
    // too, so the lows of the untouched mix go back in.
    var _vocalRemoverEnabled = false;
    var VOCAL_BASS_KEEP_HZ = 120;
    var _vocalSplitter = null;
    var _vocalInvert = null;
    var _vocalSum = null;
    var _vocalBass = null;
    var _vocalOut = null;
    // Speed Through Silence. After YouTubeTempo by Hasan Beder (greasyfork
    // 542866, GPL, idea only). Quiet for a quarter second doubles the rate
    // (4x at most) and the first sound puts the user's rate back. The level
    // is divided by the player volume so a quiet slider isn't read as silence.
    var _silenceEnabled = false;
    var _silenceTimer = null;
    var _silenceSamples = null;
    var _silenceQuietMs = 0;
    var _silenceVideo = null;
    var _silenceBaseRate = null;
    var _silenceAppliedRate = null;
    var SILENCE_INTERVAL_MS = 100;
    var SILENCE_ENTER_MS = 250;
    var SILENCE_QUIET_LEVEL = 0.008;
    var SILENCE_LOUD_LEVEL = 0.012;
    var SILENCE_MAX_RATE = 4;
    var SILENCE_RATE_ATTR = 'data-ytkit-silence-rate';
    var _audioSyncAttr = 'data-ytkit-audio-sync-offset';
    var _audioAutoGainAttr = 'data-ytkit-audio-auto-gain';
    var _audioHighPassAttr = 'data-ytkit-audio-high-pass';
    var _audioEqAttr = 'data-ytkit-audio-eq';
    var _audioEqLowAttr = 'data-ytkit-audio-eq-low';
    var _audioEqMidAttr = 'data-ytkit-audio-eq-mid';
    var _audioEqHighAttr = 'data-ytkit-audio-eq-high';
    var _audioTrackSelection = globalThis.YTKitCore && globalThis.YTKitCore.audioTrackSelection;
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.syncOffset) {
        _audioSyncAttr = _audioTrackSelection.ATTRS.syncOffset;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.autoGain) {
        _audioAutoGainAttr = _audioTrackSelection.ATTRS.autoGain;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.highPass) {
        _audioHighPassAttr = _audioTrackSelection.ATTRS.highPass;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.equalizer) {
        _audioEqAttr = _audioTrackSelection.ATTRS.equalizer;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.eqLow) {
        _audioEqLowAttr = _audioTrackSelection.ATTRS.eqLow;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.eqMid) {
        _audioEqMidAttr = _audioTrackSelection.ATTRS.eqMid;
    }
    if (_audioTrackSelection && _audioTrackSelection.ATTRS
        && _audioTrackSelection.ATTRS.eqHigh) {
        _audioEqHighAttr = _audioTrackSelection.ATTRS.eqHigh;
    }
    var _normalizeAudioSyncOffset = _audioTrackSelection
        && typeof _audioTrackSelection.normalizeAudioSyncOffset === 'function'
        ? _audioTrackSelection.normalizeAudioSyncOffset
        : function(value) {
            var parsed = Number(value);
            if (!isFinite(parsed)) return 0;
            return Math.max(-500, Math.min(500, Math.round(parsed)));
        };
    var _normalizeAudioEqGain = _audioTrackSelection
        && typeof _audioTrackSelection.normalizeAudioEqGain === 'function'
        ? _audioTrackSelection.normalizeAudioEqGain
        : function(value) {
            var parsed = Number(value);
            if (!isFinite(parsed)) return 0;
            return Math.max(-AUDIO_EQ_GAIN_LIMIT_DB, Math.min(AUDIO_EQ_GAIN_LIMIT_DB, Math.round(parsed)));
        };
    // Chrome permanently binds a MediaElement to its first
    // MediaElementAudioSourceNode. Closing the AudioContext and recreating
    // the source on the same <video> throws InvalidStateError — so the
    // context is kept alive and source nodes are cached per element.
    var _ctx = null;
    var _sourceCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    var _source = null;
    var _monoMerge = null;
    var _compressor = null;
    var _highPassNode = null;
    var _eqLowNode = null;
    var _eqMidNode = null;
    var _eqHighNode = null;
    var _autoGainAnalyser = null;
    var _autoGainNode = null;
    var _panNode = null;
    var _gainNode = null;
    var _connectedVideo = null;

    function getVideo() {
        if (typeof location !== 'undefined' && typeof location.pathname === 'string' && location.pathname.indexOf('/shorts/') === 0) {
            return document.querySelector('ytd-reel-video-renderer[is-active] video.html5-main-video')
                || document.querySelector('#shorts-player video.html5-main-video')
                || document.querySelector('.html5-main-video');
        }
        return document.querySelector('.html5-main-video');
    }

    function isActive() {
        return _monoEnabled || _boostGain > 1.001 || _normalizeEnabled
            || _autoGainEnabled || _highPassEnabled
            || _audioEqEnabled || _vocalRemoverEnabled || _silenceEnabled
            || Math.abs(_panValue) > 0.001 || _audioSyncOffsetMs > 0;
    }

    var _resumeHooked = false;
    function _resumeOnGesture(ctx) {
        if (_resumeHooked) return;
        _resumeHooked = true;
        var kick = function () {
            document.removeEventListener('pointerdown', kick, true);
            document.removeEventListener('keydown', kick, true);
            _resumeHooked = false;
            try { ctx.resume()['catch'](function () {}); } catch (e) { /* reason: context may be closed */ }
        };
        document.addEventListener('pointerdown', kick, true);
        document.addEventListener('keydown', kick, true);
    }

    function ensureContext() {
        if (!_ctx || _ctx.state === 'closed') _ctx = new AC();
        if (_ctx.state === 'suspended') {
            // The attribute-observer path runs without a user gesture; a
            // suspended context mutes the captured element entirely. Try an
            // immediate resume, then fall back to the next real interaction.
            try { _ctx.resume()['catch'](function () {}); } catch (e) { /* reason: resume may throw pre-gesture */ }
            _resumeOnGesture(_ctx);
        }
        return _ctx;
    }

    function getOrCreateSource(video) {
        if (_sourceCache && _sourceCache.has(video)) return _sourceCache.get(video);
        var ctx = ensureContext();
        var src = ctx.createMediaElementSource(video);
        if (_sourceCache) _sourceCache.set(video, src);
        return src;
    }

    function connect() {
        var video = getVideo();
        if (!video) return;
        if (_connectedVideo === video && _source) {
            syncGraph();
            return;
        }
        disconnectProcessing();
        try {
            var ctx = ensureContext();
            _source = getOrCreateSource(video);
            // Drop the dry source->destination passthrough that
            // disconnectProcessing() left on this cached node: connect() is
            // additive, so without this the destination sums the dry and
            // processed paths after every disable->re-enable cycle.
            try { _source.disconnect(); } catch (e) { /* reason: nothing connected yet */ }
            _monoMerge = ctx.createGain();
            _compressor = ctx.createDynamicsCompressor();
            _compressor.threshold.value = -24;
            _compressor.knee.value = 30;
            _compressor.ratio.value = 12;
            _compressor.attack.value = 0.003;
            _compressor.release.value = 0.25;
            _highPassNode = typeof ctx.createBiquadFilter === 'function'
                ? ctx.createBiquadFilter()
                : null;
            _eqLowNode = typeof ctx.createBiquadFilter === 'function'
                ? ctx.createBiquadFilter()
                : null;
            _eqMidNode = typeof ctx.createBiquadFilter === 'function'
                ? ctx.createBiquadFilter()
                : null;
            _eqHighNode = typeof ctx.createBiquadFilter === 'function'
                ? ctx.createBiquadFilter()
                : null;
            _autoGainAnalyser = typeof ctx.createAnalyser === 'function'
                ? ctx.createAnalyser()
                : null;
            if (_autoGainAnalyser) {
                try {
                    _autoGainAnalyser.fftSize = 2048;
                    _autoGainAnalyser.smoothingTimeConstant = 0.8;
                } catch (e) { /* reason: analyser tuning is best-effort */ }
            }
            _autoGainNode = ctx.createGain();
            _panNode = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
            _gainNode = ctx.createGain();
            _monoMerge.connect(_compressor);
            _delayNode = typeof ctx.createDelay === 'function'
                ? ctx.createDelay(0.5)
                : null;
            syncGraph();
            _connectedVideo = video;
        } catch (e) {
            disconnectProcessing();
        }
    }

    function disconnectNode(node) {
        if (!node) return;
        try { node.disconnect(); } catch (e) { /* reason: node may already be disconnected */ }
    }

    // Built the first time the Vocal Remover is on, so a graph without it
    // carries no extra nodes.
    function ensureVocalNodes() {
        if (_vocalSplitter || !_ctx || typeof _ctx.createChannelSplitter !== 'function') return;
        _vocalSplitter = _ctx.createChannelSplitter(2);
        _vocalInvert = _ctx.createGain();
        _vocalInvert.gain.value = -1;
        // Half of left minus right: the sides come out at their own level
        // rather than doubled.
        _vocalSum = _ctx.createGain();
        _vocalSum.gain.value = 0.5;
        _vocalOut = _ctx.createGain();
        _vocalBass = typeof _ctx.createBiquadFilter === 'function'
            ? _ctx.createBiquadFilter()
            : null;
        if (_vocalBass) {
            _vocalBass.type = 'lowpass';
            _vocalBass.frequency.value = VOCAL_BASS_KEEP_HZ;
        }
    }

    function routeInput() {
        if (!_source || !_monoMerge) return;
        if (_vocalRemoverEnabled) ensureVocalNodes();
        disconnectNode(_source);
        disconnectNode(_vocalSplitter);
        disconnectNode(_vocalInvert);
        disconnectNode(_vocalSum);
        disconnectNode(_vocalBass);
        disconnectNode(_vocalOut);
        if (_vocalRemoverEnabled && _vocalSplitter && _vocalInvert && _vocalSum && _vocalOut) {
            // left - right, on both channels once it meets the stereo lows.
            _source.connect(_vocalSplitter);
            _vocalSplitter.connect(_vocalSum, 0);
            _vocalSplitter.connect(_vocalInvert, 1);
            _vocalInvert.connect(_vocalSum);
            _vocalSum.connect(_vocalOut);
            if (_vocalBass) {
                _source.connect(_vocalBass);
                _vocalBass.connect(_vocalOut);
            }
            _vocalOut.connect(_monoMerge);
            return;
        }
        _source.connect(_monoMerge);
    }

    function routeGraph() {
        if (!_compressor || !_autoGainNode || !_gainNode) return;
        routeInput();

        // Rebuild only the in-context connections. The media source and
        // AudioContext stay cached, so live toggles cannot create duplicate
        // branches or trigger the one-source-per-element restriction.
        disconnectNode(_compressor);
        disconnectNode(_highPassNode);
        disconnectNode(_eqLowNode);
        disconnectNode(_eqMidNode);
        disconnectNode(_eqHighNode);
        disconnectNode(_autoGainAnalyser);
        disconnectNode(_autoGainNode);
        disconnectNode(_panNode);
        disconnectNode(_gainNode);
        disconnectNode(_delayNode);

        var tail = _compressor;
        if (_highPassNode) {
            tail.connect(_highPassNode);
            tail = _highPassNode;
        }
        var eqAvailable = _eqLowNode && _eqMidNode && _eqHighNode;
        if (_audioEqEnabled && eqAvailable) {
            tail.connect(_eqLowNode);
            _eqLowNode.connect(_eqMidNode);
            _eqMidNode.connect(_eqHighNode);
            tail = _eqHighNode;
        }
        if (_autoGainAnalyser) {
            tail.connect(_autoGainAnalyser);
            tail = _autoGainAnalyser;
        }
        tail.connect(_autoGainNode);
        tail = _autoGainNode;
        if (_panNode) {
            tail.connect(_panNode);
            _panNode.connect(_gainNode);
        } else {
            tail.connect(_gainNode);
        }
        if (_delayNode && _ctx) {
            _gainNode.connect(_delayNode);
            _delayNode.connect(_ctx.destination);
        } else if (_ctx) {
            _gainNode.connect(_ctx.destination);
        }
    }

    function syncGraph() {
        if (_monoMerge) {
            if (_monoEnabled) {
                _monoMerge.channelCount = 1;
                _monoMerge.channelCountMode = 'explicit';
                _monoMerge.channelInterpretation = 'speakers';
            } else {
                _monoMerge.channelCount = 2;
                _monoMerge.channelCountMode = 'max';
                _monoMerge.channelInterpretation = 'speakers';
            }
        }
        if (_panNode) _panNode.pan.value = _panValue;
        if (_gainNode) _gainNode.gain.value = _boostGain;
        if (_highPassNode) {
            _highPassNode.type = 'highpass';
            _highPassNode.frequency.value = _highPassEnabled
                ? HIGH_PASS_CUTOFF_HZ
                : HIGH_PASS_BYPASS_HZ;
            if (_highPassNode.Q) _highPassNode.Q.value = HIGH_PASS_Q;
        }
        if (_eqLowNode) {
            _eqLowNode.type = 'lowshelf';
            _eqLowNode.frequency.value = EQ_LOW_FREQUENCY_HZ;
            _eqLowNode.gain.value = _audioEqLowDb;
        }
        if (_eqMidNode) {
            _eqMidNode.type = 'peaking';
            _eqMidNode.frequency.value = EQ_MID_FREQUENCY_HZ;
            _eqMidNode.gain.value = _audioEqMidDb;
            if (_eqMidNode.Q) _eqMidNode.Q.value = EQ_Q;
        }
        if (_eqHighNode) {
            _eqHighNode.type = 'highshelf';
            _eqHighNode.frequency.value = EQ_HIGH_FREQUENCY_HZ;
            _eqHighNode.gain.value = _audioEqHighDb;
        }
        if (_autoGainNode && !_autoGainEnabled) _autoGainNode.gain.value = 1;
        if (_delayNode && _delayNode.delayTime) {
            // Web Audio is causal: positive values delay the audio path. A
            // negative request cannot be rendered as negative latency, so it
            // remains an explicit zero-latency request at the graph boundary.
            _delayNode.delayTime.value = Math.max(0, _audioSyncOffsetMs) / 1000;
        }
        if (_compressor) {
            if (_normalizeEnabled) {
                _compressor.threshold.value = -24;
                _compressor.ratio.value = 12;
            } else {
                _compressor.threshold.value = 0;
                _compressor.ratio.value = 1;
            }
        }
        routeGraph();
        syncAutoGainMeter();
        syncSilenceMeter();
    }

    // While the rate is raised the video carries the raised rate here, so
    // Per-Channel Speed Memory in the isolated world doesn't save it as the
    // user's speed and then put it back once the sound returns.
    function markSilenceRate(video, rate) {
        if (!video || typeof video.setAttribute !== 'function') return;
        try {
            if (rate) video.setAttribute(SILENCE_RATE_ATTR, String(rate));
            else video.removeAttribute(SILENCE_RATE_ATTR);
        } catch (e) { /* reason: the element may be gone */ }
    }

    function restoreSilenceRate() {
        var video = _silenceVideo;
        var base = _silenceBaseRate;
        var applied = _silenceAppliedRate;
        _silenceBaseRate = null;
        _silenceAppliedRate = null;
        _silenceQuietMs = 0;
        markSilenceRate(video, null);
        // Only a rate this feature set goes back; one somebody else set since
        // is theirs.
        if (video && base !== null && video.playbackRate === applied) {
            try { video.playbackRate = base; } catch (e) { /* reason: the element may be gone */ }
        }
    }

    function onSilenceRateChange() {
        if (_silenceBaseRate === null || !_silenceVideo) return;
        // The speed menu or another feature changed the rate while sped up.
        if (_silenceVideo.playbackRate !== _silenceAppliedRate) {
            markSilenceRate(_silenceVideo, null);
            _silenceBaseRate = null;
            _silenceAppliedRate = null;
            _silenceQuietMs = 0;
        }
    }

    function bindSilenceVideo(video) {
        if (video === _silenceVideo) return;
        restoreSilenceRate();
        if (_silenceVideo) _silenceVideo.removeEventListener('ratechange', onSilenceRateChange);
        _silenceVideo = video || null;
        if (_silenceVideo) _silenceVideo.addEventListener('ratechange', onSilenceRateChange);
    }

    function silenceTick() {
        var video = _connectedVideo;
        bindSilenceVideo(video);
        if (!_silenceEnabled || !video || !_autoGainAnalyser
            || typeof _autoGainAnalyser.getFloatTimeDomainData !== 'function'
            || typeof Float32Array === 'undefined') return;
        var player = document.querySelector('#movie_player');
        var adShowing = !!(player && player.classList && player.classList.contains('ad-showing'));
        // Live streams can't run ahead, and a paused, muted or seeking video
        // has nothing to measure.
        // A context that hasn't been allowed to start yet reads as silence
        // and would run the whole video fast.
        if (video.paused || video.muted || !(video.volume > 0) || video.seeking
            || !isFinite(video.duration) || adShowing || !_ctx || _ctx.state !== 'running') {
            if (_silenceBaseRate !== null) restoreSilenceRate();
            _silenceQuietMs = 0;
            return;
        }
        var sampleCount = Number(_autoGainAnalyser.fftSize) || 2048;
        if (!_silenceSamples || _silenceSamples.length !== sampleCount) {
            _silenceSamples = new Float32Array(sampleCount);
        }
        try {
            _autoGainAnalyser.getFloatTimeDomainData(_silenceSamples);
        } catch (e) {
            return; // reason: a browser can invalidate the analyser during teardown
        }
        var sum = 0;
        for (var i = 0; i < _silenceSamples.length; i++) {
            var sample = _silenceSamples[i] || 0;
            sum += sample * sample;
        }
        var level = Math.sqrt(sum / _silenceSamples.length) / Math.max(video.volume, 0.05);
        if (!isFinite(level)) return;
        if (_silenceBaseRate !== null) {
            if (level >= SILENCE_LOUD_LEVEL) restoreSilenceRate();
            return;
        }
        if (level >= SILENCE_QUIET_LEVEL) {
            _silenceQuietMs = 0;
            return;
        }
        _silenceQuietMs += SILENCE_INTERVAL_MS;
        if (_silenceQuietMs < SILENCE_ENTER_MS) return;
        var base = Number(video.playbackRate) || 1;
        var fast = Math.min(SILENCE_MAX_RATE, base * 2);
        if (!(fast > base)) return;
        _silenceBaseRate = base;
        _silenceAppliedRate = fast;
        // Marked first: the ratechange event reaches the isolated world later.
        markSilenceRate(video, fast);
        try {
            video.playbackRate = fast;
        } catch (e) {
            markSilenceRate(video, null);
            _silenceBaseRate = null;
            _silenceAppliedRate = null;
        }
    }

    function stopSilenceMeter() {
        if (_silenceTimer !== null && typeof clearInterval === 'function') clearInterval(_silenceTimer);
        _silenceTimer = null;
        bindSilenceVideo(null);
        _silenceSamples = null;
    }

    function syncSilenceMeter() {
        if (!_silenceEnabled || !_autoGainAnalyser) {
            stopSilenceMeter();
            return;
        }
        if (_silenceTimer === null && typeof setInterval === 'function' && typeof clearInterval === 'function') {
            _silenceTimer = setInterval(silenceTick, SILENCE_INTERVAL_MS);
        }
    }

    function stopAutoGainMeter() {
        if (_autoGainMeter !== null && typeof clearInterval === 'function') {
            clearInterval(_autoGainMeter);
        }
        _autoGainMeter = null;
        _autoGainSamples = null;
    }

    function updateAutoGain() {
        if (!_autoGainEnabled || !_autoGainNode || !_autoGainAnalyser
            || typeof _autoGainAnalyser.getFloatTimeDomainData !== 'function'
            || typeof Float32Array === 'undefined') return;
        var sampleCount = Number(_autoGainAnalyser.fftSize) || 2048;
        if (!_autoGainSamples || _autoGainSamples.length !== sampleCount) {
            _autoGainSamples = new Float32Array(sampleCount);
        }
        try {
            _autoGainAnalyser.getFloatTimeDomainData(_autoGainSamples);
        } catch (e) {
            return; // reason: a browser can invalidate the analyser during teardown
        }
        var sum = 0;
        for (var i = 0; i < _autoGainSamples.length; i++) {
            var sample = _autoGainSamples[i] || 0;
            sum += sample * sample;
        }
        var rms = Math.sqrt(sum / _autoGainSamples.length);
        if (!isFinite(rms) || rms < 0.0001) return;
        var desired = Math.max(AUTO_GAIN_MIN, Math.min(AUTO_GAIN_MAX, AUTO_GAIN_TARGET_RMS / rms));
        var current = Number(_autoGainNode.gain.value);
        if (!isFinite(current)) current = 1;
        var smoothing = desired >= current ? 0.35 : 0.12;
        _autoGainNode.gain.value = current + ((desired - current) * smoothing);
    }

    function syncAutoGainMeter() {
        if (!_autoGainEnabled) {
            stopAutoGainMeter();
            return;
        }
        updateAutoGain();
        if (_autoGainMeter === null && _autoGainAnalyser
            && typeof setInterval === 'function' && typeof clearInterval === 'function') {
            _autoGainMeter = setInterval(updateAutoGain, AUTO_GAIN_INTERVAL_MS);
        }
    }

    function disconnectProcessing() {
        // Disconnect the processing chain but keep the source node and context
        // alive — Chrome binds media elements to their first source forever.
        // Route source → destination as passthrough so audio is never muted.
        stopAutoGainMeter();
        stopSilenceMeter();
        if (_source) { try { _source.disconnect(); } catch (e) { /* reason: already disconnected */ } }
        disconnectNode(_vocalSplitter);
        disconnectNode(_vocalInvert);
        disconnectNode(_vocalSum);
        disconnectNode(_vocalBass);
        disconnectNode(_vocalOut);
        _vocalSplitter = null;
        _vocalInvert = null;
        _vocalSum = null;
        _vocalBass = null;
        _vocalOut = null;
        if (_monoMerge) { try { _monoMerge.disconnect(); } catch (e) { /* reason: already disconnected */ } _monoMerge = null; }
        if (_compressor) { try { _compressor.disconnect(); } catch (e) { /* reason: already disconnected */ } _compressor = null; }
        if (_highPassNode) { try { _highPassNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _highPassNode = null; }
        if (_eqLowNode) { try { _eqLowNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _eqLowNode = null; }
        if (_eqMidNode) { try { _eqMidNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _eqMidNode = null; }
        if (_eqHighNode) { try { _eqHighNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _eqHighNode = null; }
        if (_autoGainAnalyser) { try { _autoGainAnalyser.disconnect(); } catch (e) { /* reason: already disconnected */ } _autoGainAnalyser = null; }
        if (_autoGainNode) { try { _autoGainNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _autoGainNode = null; }
        if (_panNode) { try { _panNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _panNode = null; }
        if (_gainNode) { try { _gainNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _gainNode = null; }
        if (_delayNode) { try { _delayNode.disconnect(); } catch (e) { /* reason: already disconnected */ } _delayNode = null; }
        if (_source && _ctx) {
            try { _source.connect(_ctx.destination); } catch (e) { /* reason: context may be suspended */ }
        }
        _connectedVideo = null;
    }

    _obsRegister(['data-ytkit-mono-to-stereo'], function() {
        var val = _bridgeGet('data-ytkit-mono-to-stereo');
        var next = val === '1';
        if (next === _monoEnabled) return;
        _monoEnabled = next;
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister(['data-ytkit-volume-boost'], function() {
        var val = _bridgeGet('data-ytkit-volume-boost');
        var next = parseFloat(val) || 1.0;
        if (next < 1) next = 1;
        if (next > 10) next = 10;
        _boostGain = next;
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister(['data-ytkit-audio-normalize'], function() {
        var val = _bridgeGet('data-ytkit-audio-normalize');
        _normalizeEnabled = val === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioAutoGainAttr], function() {
        var val = _bridgeGet(_audioAutoGainAttr);
        _autoGainEnabled = val === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioHighPassAttr], function() {
        var val = _bridgeGet(_audioHighPassAttr);
        _highPassEnabled = val === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioEqAttr], function() {
        var val = _bridgeGet(_audioEqAttr);
        _audioEqEnabled = val === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister(['data-ytkit-audio-vocal-remover'], function() {
        _vocalRemoverEnabled = _bridgeGet('data-ytkit-audio-vocal-remover') === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister(['data-ytkit-audio-silence-speed'], function() {
        _silenceEnabled = _bridgeGet('data-ytkit-audio-silence-speed') === '1';
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioEqLowAttr], function() {
        _audioEqLowDb = _normalizeAudioEqGain(
            _bridgeGet(_audioEqLowAttr)
        );
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioEqMidAttr], function() {
        _audioEqMidDb = _normalizeAudioEqGain(
            _bridgeGet(_audioEqMidAttr)
        );
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioEqHighAttr], function() {
        _audioEqHighDb = _normalizeAudioEqGain(
            _bridgeGet(_audioEqHighAttr)
        );
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister(['data-ytkit-audio-pan'], function() {
        var val = parseFloat(_bridgeGet('data-ytkit-audio-pan')) || 0;
        if (val < -1) val = -1;
        if (val > 1) val = 1;
        _panValue = val;
        if (isActive()) connect();
        else disconnectProcessing();
    });

    _obsRegister([_audioSyncAttr], function() {
        var val = _bridgeGet(_audioSyncAttr);
        _audioSyncOffsetMs = _normalizeAudioSyncOffset(val);
        if (isActive()) connect();
        else disconnectProcessing();
    });

    document.addEventListener('loadstart', function(e) {
        if (!isActive()) return;
        if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) {
            _connectedVideo = null;
            connect();
        }
    }, true);

    _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
        if (!isActive() || !_isOwnNavigate(event)) return;
        _connectedVideo = null;
        setTimeout(connect, 500);
    });
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 6.4: Stable Volume off for Keep Volume At Full
    // ──────────────────────────────────────────────────────────────────
    // The player's own switch, as read on a live page: getDrcUserPreference
    // is 1 with Stable Volume on and anything else is off, so `true` reads
    // as off and a restore has to write 1. The player keeps the value in
    // localStorage across pages. If those methods go away the gear menu item
    // still does the job. Its class is the same in every locale and its label
    // isn't, so it's never matched by text.
(function() {
    'use strict';
    if (typeof document === 'undefined') return;

    var ATTR = 'data-ytkit-stable-volume';
    var RESTORE_KEY = 'ytkit-stable-volume-restore';
    var menuTried = false;

    // Only what this feature switched off gets switched back on, including
    // when the feature was turned off with no player on screen.
    function readRestore() {
        try { return localStorage.getItem(RESTORE_KEY) === '1'; } catch (e) { return false; }
    }
    function writeRestore(value) {
        try {
            if (value) localStorage.setItem(RESTORE_KEY, '1');
            else localStorage.removeItem(RESTORE_KEY);
        } catch (e) { /* reason: storage refused, so a later restore just doesn't happen */ }
    }

    function driveMenu(player) {
        if (menuTried) return;
        var button = player.querySelector('.ytp-settings-button');
        var menu = player.querySelector('.ytp-settings-menu');
        if (!button || !menu || button.getAttribute('aria-expanded') === 'true') return;
        menuTried = true;
        menu.style.visibility = 'hidden';
        button.click();
        setTimeout(function() {
            var item = menu.querySelector('.ytp-drc-menu-item');
            if (item && item.getAttribute('aria-checked') === 'true') item.click();
            button.click();
            menu.style.visibility = '';
        }, 0);
    }

    function apply() {
        var player = document.getElementById('movie_player');
        if (!player) return;
        var wantOff = _bridgeGet(ATTR) === 'off';
        if (typeof player.getDrcUserPreference !== 'function' || typeof player.setDrcUserPreference !== 'function') {
            if (wantOff) driveMenu(player);
            return;
        }
        try {
            var on = player.getDrcUserPreference() === 1;
            if (wantOff) {
                if (on) {
                    player.setDrcUserPreference(0);
                    writeRestore(true);
                }
                return;
            }
            if (readRestore()) {
                if (!on) player.setDrcUserPreference(1);
                writeRestore(false);
            }
        } catch (e) {
            // reason: partially initialized player can throw on DRC APIs
        }
    }

    _obsRegister([ATTR], apply);

    document.addEventListener('loadstart', function(e) {
        if (e && e.target && e.target.classList && e.target.classList.contains('html5-main-video')) apply();
    }, true);
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 6.5: live-edge state for Live Latency Catch-up
    // ──────────────────────────────────────────────────────────────────
    // The isolated feature can't call the player's methods, and the <video>
    // it can see reports a seekable range a day past the edge. While the
    // feature is on, this reads the player's progress state on the main
    // video's timeupdate, at most once a second, and publishes it as plain
    // numbers (core/player.js formats and parses it). A page can write that
    // attribute too, so the isolated side bounds every value and drops a
    // state for another video or an old one. The worst a forged one can do is
    // what the feature does anyway: a playback rate inside its own cap.
(function() {
    'use strict';
    if (typeof document === 'undefined' || !document.documentElement) return;
    var core = globalThis.YTKitCore;
    var readState = core && core.readLiveEdgeState;
    var formatState = core && core.formatLiveEdgeState;
    if (typeof readState !== 'function' || typeof formatState !== 'function') return;
    if (typeof _NATIVE.docAddEventListener !== 'function') return;

    var ENABLE_ATTR = 'data-ytkit-live-edge';
    var STATE_ATTR = 'data-ytkit-live-edge-state';
    var PUBLISH_EVERY_MS = 1000;
    var enabled = false;
    var lastAt = -Infinity;

    function publish(force) {
        var now = _NATIVE.now();
        if (!force && now - lastAt < PUBLISH_EVERY_MS) return;
        lastAt = now;
        var text = formatState(readState(document.getElementById('movie_player'), now / 1000), now);
        if (text) _NATIVE.setAttribute(STATE_ATTR, text);
        else _NATIVE.removeAttribute(STATE_ATTR);
    }

    // Media events don't bubble, but a capturing listener on the document
    // hears them, and it runs before the isolated feature's own listener on
    // the video, so that one reads this tick's state.
    _NATIVE.docAddEventListener('timeupdate', function(event) {
        if (!enabled) return;
        var target = event && event.target;
        if (!target || !target.classList || !target.classList.contains('html5-main-video')) return;
        publish(false);
    }, true);

    function sync() {
        var next = _bridgeGet(ENABLE_ATTR) === 'on';
        if (next === enabled) return;
        enabled = next;
        if (enabled) publish(true);
        else _NATIVE.removeAttribute(STATE_ATTR);
    }

    _obsRegister([ENABLE_ATTR], sync);
    sync();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 6.6: Classic Sidebar, Sidebar Channels A to Z, and the list of
    // channels you're subscribed to
    // ──────────────────────────────────────────────────────────────────
    // YouTube's sidebar draws itself from the `data` object on its section
    // element. Handing that element a rearranged copy leaves the drawing to
    // YouTube, so links, unread dots, "Show more" and the Tab order all follow.
    // A menu whose two arrow icons are missing is one YouTube never folds, and
    // it gets the old heading and divider. YouTube's own object is kept and
    // goes back when both switches are off. Subscribing and unsubscribing edit
    // the lists in place, so such an edit is carried to the kept object first.
    // The value is the switches that are on plus a counter, which makes "look
    // again" a change of its own.
(function() {
    'use strict';
    if (typeof document === 'undefined' || typeof WeakMap !== 'function') return;

    var ATTR = 'data-ytkit-sidebar';
    var MENU = 'guideCollapsibleSectionEntryRenderer';
    var MORE = 'guideCollapsibleEntryRenderer';
    var HOLDS_SUBSCRIPTIONS = 'GUIDE_ACTION_ADD_TO_SUBSCRIPTIONS';
    var arranged = new WeakMap();
    var subscriptionEntries = new WeakMap();

    function copyWith(object, changes) {
        return Object.assign({}, object, changes);
    }

    function wrap(key, value) {
        var item = {};
        item[key] = value;
        return item;
    }

    function entryOf(item) {
        return (item && item.guideEntryRenderer) || null;
    }

    function browseIdOf(item) {
        var entry = entryOf(item);
        var endpoint = entry && entry.navigationEndpoint && entry.navigationEndpoint.browseEndpoint;
        return (endpoint && endpoint.browseId) || '';
    }

    // Only a subscription carries its channel's id as the entry's own id. The
    // topic channels under Explore (Music, Live) don't.
    function isSubscription(item) {
        var entry = entryOf(item);
        var own = entry && entry.entryData && entry.entryData.guideEntryData;
        return Boolean(own && /^UC/.test(own.guideEntryId || ''));
    }

    function nameOf(item) {
        var title = entryOf(item).formattedTitle || {};
        if (typeof title.simpleText === 'string') return title.simpleText;
        return Array.isArray(title.runs) ? title.runs.map(function(run) { return run.text; }).join('') : '';
    }

    function hiddenRows(item) {
        var more = item && item[MORE];
        return more && Array.isArray(more.expandableItems) ? more.expandableItems : null;
    }

    function subscriptionsIn(list) {
        return list.reduce(function(all, item) {
            return all.concat((hiddenRows(item) || [item]).filter(isSubscription));
        }, []);
    }

    /** `list` with `change` applied to it and to the rows behind "Show more". */
    function changeRows(list, change) {
        return change(list).map(function(item) {
            var hidden = hiddenRows(item);
            return hidden ? wrap(MORE, copyWith(item[MORE], { expandableItems: change(hidden) })) : item;
        });
    }

    function holdsSubscriptions(holder) {
        return Array.isArray(holder.handlerDatas) && holder.handlerDatas.indexOf(HOLDS_SUBSCRIPTIONS) > -1;
    }

    // The channels are in a menu of their own on the current sidebar and in a
    // whole section on the one before it.
    function subscriptionMenu(data) {
        return data.items.find(function(item) {
            var menu = item && item[MENU];
            return menu && holdsSubscriptions(menu) && Array.isArray(menu.sectionItems);
        }) || null;
    }

    function subscriptionList(data) {
        var item = subscriptionMenu(data);
        if (item) return item[MENU].sectionItems;
        return holdsSubscriptions(data) ? data.items : null;
    }

    function withSubscriptionList(data, list) {
        var from = subscriptionMenu(data);
        if (!from) return copyWith(data, { items: list });
        return copyWith(data, {
            items: data.items.map(function(item) {
                return item === from ? wrap(MENU, copyWith(item[MENU], { sectionItems: list })) : item;
            })
        });
    }

    function byName(list) {
        var collator = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true, sensitivity: 'base' });
        var sorted = subscriptionsIn(list).sort(function(a, b) {
            return collator.compare(nameOf(a), nameOf(b));
        });
        // Rows that aren't channels keep their place.
        return changeRows(list, function(rows) {
            return rows.map(function(item) { return isSubscription(item) ? sorted.shift() : item; });
        });
    }

    // The old sidebar had a Subscriptions link of its own under Shorts, and the
    // heading above the channels opened the list of all of them.
    function splitSubscriptionsEntry(header) {
        var known = subscriptionEntries.get(header);
        if (known) return known;
        var entry = header.guideEntryRenderer;
        var endpoint = entry.navigationEndpoint;
        var metadata = endpoint.commandMetadata || {};
        known = {
            link: wrap('guideEntryRenderer', copyWith(entry, { entryData: undefined })),
            heading: wrap('guideEntryRenderer', copyWith(entry, {
                navigationEndpoint: copyWith(endpoint, {
                    commandMetadata: copyWith(metadata, {
                        webCommandMetadata: copyWith(metadata.webCommandMetadata, { url: '/feed/channels' })
                    }),
                    browseEndpoint: { browseId: 'FEchannels' }
                })
            }))
        };
        subscriptionEntries.set(header, known);
        return known;
    }

    function classicOrder(items) {
        var top = [], you = [], subscriptions = [], rest = [];
        items.forEach(function(item) {
            var menu = item && item[MENU];
            if (!menu) {
                (you.length || subscriptions.length || rest.length ? rest : top).push(item);
                return;
            }
            var id = browseIdOf(menu.headerEntry);
            var open = copyWith(menu, { isCollapsed: false, expanderIcon: undefined, collapserIcon: undefined });
            if (id === 'FEsubscriptions' && !items.some(function(other) { return browseIdOf(other) === id; })) {
                var split = splitSubscriptionsEntry(menu.headerEntry);
                top.push(split.link);
                open.headerEntry = split.heading;
            }
            (id === 'FElibrary' ? you : id === 'FEsubscriptions' ? subscriptions : rest).push(wrap(MENU, open));
        });
        return top.concat(you, subscriptions, rest);
    }

    function arrange(data, classic, sorted) {
        var list = sorted && subscriptionList(data);
        var next = list ? withSubscriptionList(data, byName(list)) : data;
        if (!classic || !next.items.some(function(item) { return item && item[MENU]; })) return next;
        return copyWith(next, { items: classicOrder(next.items) });
    }

    /** What YouTube added to or took from the arranged list, done to its own. */
    function carryOver(record) {
        var list = subscriptionList(record.shown);
        var before = new Set(record.subscriptions);
        var now = new Set(list ? subscriptionsIn(list) : []);
        var added = Array.from(now).filter(function(item) { return !before.has(item); });
        var gone = new Set(record.subscriptions.filter(function(item) { return !now.has(item); }));
        if (!added.length && !gone.size) return false;
        record.own = withSubscriptionList(record.own, added.concat(changeRows(subscriptionList(record.own), function(rows) {
            return rows.filter(function(item) { return !gone.has(item); });
        })));
        return true;
    }

    function sync() {
        var wanted = String(_bridgeGet(ATTR) || '').split(':')[0];
        var classic = wanted.indexOf('classic') > -1;
        var sorted = wanted.indexOf('names') > -1;
        document.querySelectorAll('ytd-guide-section-renderer').forEach(function(section) {
            var data = section.data;
            if (!data || !Array.isArray(data.items)) return;
            // Any object but ours is a fresh one from YouTube.
            var record = arranged.get(section);
            if (record && record.shown !== data) record = null;
            if (record && !carryOver(record) && record.wanted === wanted) return;
            var own = record ? record.own : data;
            var shown = arrange(own, classic, sorted);
            if (shown === own) arranged.delete(section);
            else {
                var list = subscriptionList(shown);
                arranged.set(section, { own: own, shown: shown, wanted: wanted, subscriptions: list ? subscriptionsIn(list) : [] });
            }
            if (shown !== data) section.data = shown;
        });
    }

    // Hide Subscribed Channels on Home asks which channels those are. YouTube
    // adds and removes rows in a drawn sidebar's own data, so that is asked
    // first. A narrow window draws none, and then the list is with the element
    // that fetched it.
    var FOLLOWED_ATTR = 'data-ytkit-followed';
    var FOLLOWED_LIST_ATTR = 'data-ytkit-followed-list';
    var FOLLOWED_TASK_ID = 'sidebar:followed-channels';
    var FOLLOWED_RETRY_DELAYS = [250, 500, 1000, 2000, 4000, 8000];
    var MOST_CHANNELS = 5000;
    var lookedFor = null;
    var told = null;

    /** Every section behind the sidebar, or null while YouTube still fetches them. */
    function sidebarSections() {
        var usable = function(data) { return data && Array.isArray(data.items); };
        var drawn = Array.from(document.querySelectorAll('ytd-guide-section-renderer'), function(section) {
            return section.data;
        }).filter(usable);
        if (drawn.some(subscriptionList)) return drawn;
        var manager = document.querySelector('yt-guide-manager');
        var guide = manager && (manager.polymerController || manager).data;
        if (!usable(guide)) return drawn.length ? drawn : null;
        return guide.items.map(function(item) { return item && item.guideSectionRenderer; }).filter(usable);
    }

    function tellFollowed() {
        if (!lookedFor) return true;
        var sections = sidebarSections();
        if (!sections) return false;
        var list = _NATIVE.jsonStringify(sections.reduce(function(all, data) {
            return all.concat(subscriptionsIn(subscriptionList(data) || []));
        }, []).slice(0, MOST_CHANNELS).map(function(item) {
            var entry = entryOf(item);
            var endpoint = entry.navigationEndpoint && entry.navigationEndpoint.browseEndpoint;
            return [entry.entryData.guideEntryData.guideEntryId, (endpoint && endpoint.canonicalBaseUrl) || ''];
        }));
        if (list !== told) {
            told = list;
            _NATIVE.setAttribute(FOLLOWED_LIST_ATTR, list);
        }
        return true;
    }

    function syncFollowed() {
        var wanted = _bridgeGet(FOLLOWED_ATTR) || null;
        if (wanted === lookedFor) return;
        lookedFor = wanted;
        if (!wanted) {
            told = null;
            if (_mainTasks) _mainTasks.cancel(FOLLOWED_TASK_ID);
            return;
        }
        if (tellFollowed() || !_mainTasks) return;
        _mainTasks.schedule(FOLLOWED_TASK_ID, tellFollowed, {
            reason: 'sync',
            delay: FOLLOWED_RETRY_DELAYS[0],
            needsVideo: false,
            events: ['navigate', 'page-data'],
            retryDelays: FOLLOWED_RETRY_DELAYS,
            maxAttempts: FOLLOWED_RETRY_DELAYS.length
        });
    }

    _obsRegister([ATTR], sync);
    _obsRegister([FOLLOWED_ATTR], syncFollowed);
    sync();
    syncFollowed();
})();

    // ──────────────────────────────────────────────────────────────────
    // Feature 7: local photosensitive flash protection
    // ──────────────────────────────────────────────────────────────────
    // The isolated feature owns the warning surface and settings. This
    // MAIN-world half owns only the frame sampler, where YouTube's live
    // HTMLVideoElement is available. It reads a 2x2 copy of a presented frame
    // (requestVideoFrameCallback, at most every 25 ms) through the core
    // sampler and reader, which own the frame budget: one tiny readback per
    // sample, and no network or crowd-sourced classification.
(function() {
    'use strict';
    if (typeof document === 'undefined' || !document.documentElement) return;

    var root = document.documentElement;
    var ENABLE_ATTR = 'data-ytkit-photosensitive';
    var THRESHOLD_ATTR = 'data-ytkit-photosensitive-threshold';
    var EVENT_ATTR = 'data-ytkit-photosensitive-event';
    var STATUS_ATTR = 'data-ytkit-photosensitive-status';
    var FAILURE_ATTR = 'data-ytkit-photosensitive-failure';
    var TASK_ID = 'ytkit-main:photosensitiveFlashProtection';
    var TASK_EVENTS = ['loadedmetadata', 'canplay', 'playing', 'player-state', 'navigate', 'page-data'];
    var RETRY_DELAYS = [0, 150, 400, 1000, 1800, 3000];
    var FLASH_COOLDOWN_MS = 250;
    var ALERT_STATUS_MS = 900;
    var MAX_LUMINANCE_DELTA = 0.8;
    var PlayerTaskManager = _mainTasks;
    var createSampler = globalThis.YTKitCore && globalThis.YTKitCore.createVideoFrameSampler;
    var createReader = globalThis.YTKitCore && globalThis.YTKitCore.createFrameLuminanceReader;
    var sampler = null;
    var reader = null;
    var enabled = false;
    var previousLuminance = null;
    var previousSrc = null;
    var lastEventAt = -Infinity;
    var eventSequence = 0;
    var statusTimer = null;

    function numberAttr(name, fallback, min, max) {
        var value = parseFloat(_bridgeGet(name));
        if (!isFinite(value)) value = fallback;
        return Math.max(min, Math.min(max, value));
    }

    function writeStatus(value) {
        var next = String(value || 'off');
        if (root.getAttribute(STATUS_ATTR) !== next) root.setAttribute(STATUS_ATTR, next);
    }

    function resetFrameState() {
        if (reader) reader.reset();
        previousLuminance = null;
        lastEventAt = -Infinity;
        if (statusTimer !== null) {
            clearTimeout(statusTimer);
            statusTimer = null;
        }
    }

    function stopSampler() {
        if (sampler && typeof sampler.stop === 'function') sampler.stop();
        sampler = null;
        resetFrameState();
        if (PlayerTaskManager && typeof PlayerTaskManager.cancel === 'function') {
            PlayerTaskManager.cancel(TASK_ID);
        }
    }

    function failClosed(kind, error) {
        stopSampler();
        writeStatus('disabled');
        var detail = error && error.message ? String(error.message).slice(0, 120) : String(kind || 'runtime');
        root.setAttribute(FAILURE_ATTR, String(kind || 'runtime') + ':' + Date.now() + ':' + detail);
    }

    function getVideo(ctx) {
        return (ctx && ctx.video)
            || document.querySelector('video.html5-main-video')
            || document.querySelector('#movie_player video')
            || null;
    }

    function signalFlash(delta) {
        var now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
        if (now - lastEventAt < FLASH_COOLDOWN_MS) return;
        lastEventAt = now;
        eventSequence += 1;
        root.setAttribute(EVENT_ATTR, String(eventSequence) + ':' + String(Math.round(delta * 1000) / 1000));
        writeStatus('alert');
        if (statusTimer !== null) clearTimeout(statusTimer);
        statusTimer = setTimeout(function() {
            statusTimer = null;
            if (enabled && sampler && sampler.isRunning && sampler.isRunning()) writeStatus('monitoring');
        }, ALERT_STATUS_MS);
    }

    function handleFrame(video) {
        // A new source is a new video, and the jump from the old one's last
        // frame is a cut, not a flash. Told by the element, not by YouTube's
        // yt-navigate-start: any page script can dispatch that, and stopping
        // the sampler on it let a page keep the guard off. The reader runs one
        // sample behind, so its pending copy of the old source goes too.
        var src = _NATIVE.mediaSrc(video);
        if (src !== previousSrc) {
            previousSrc = src;
            reader.reset();
            previousLuminance = null;
        }
        var luminance = reader.read(video);
        if (luminance === null || !isFinite(luminance)) return;
        if (previousLuminance !== null) {
            var delta = Math.abs(luminance - previousLuminance);
            var threshold = numberAttr(THRESHOLD_ATTR, 0.2, 0.05, MAX_LUMINANCE_DELTA);
            if (delta >= threshold) signalFlash(delta);
        }
        previousLuminance = luminance;
    }

    function startSampler(video) {
        if (!enabled) return true;
        if (typeof createSampler !== 'function' || typeof createReader !== 'function') {
            writeStatus('unsupported');
            return true;
        }
        if (!reader) {
            reader = createReader({ onError: function(error) { failClosed('sample', error); } });
        }
        if (sampler && sampler.isRunning && sampler.isRunning() && sampler.getVideo() === video) return true;
        if (sampler && typeof sampler.stop === 'function') sampler.stop();
        resetFrameState();
        sampler = createSampler({
            getVideo: function() { return getVideo(); },
            onFrame: function(frameVideo) { handleFrame(frameVideo); },
            onUnsupported: function() { writeStatus('unsupported'); },
            onError: function(error) { failClosed('sample', error); },
            onBudgetExceeded: function(duration) { failClosed('budget', new Error('frame samples averaged ' + duration.toFixed(2) + 'ms')); }
        });
        if (!sampler.start(video)) {
            writeStatus('unsupported');
            return true;
        }
        writeStatus('monitoring');
        return true;
    }

    function scheduleSampler(reason) {
        if (!enabled) return;
        if (PlayerTaskManager && typeof PlayerTaskManager.schedule === 'function') {
            PlayerTaskManager.schedule(TASK_ID, function(ctx) {
                return startSampler(getVideo(ctx));
            }, {
                owner: 'ytkit-main',
                reason: reason || 'manual',
                delay: 0,
                needsVideo: true,
                events: TASK_EVENTS,
                retryDelays: RETRY_DELAYS,
                maxAttempts: RETRY_DELAYS.length
            });
            return;
        }
        setTimeout(function() {
            if (enabled) startSampler(getVideo());
        }, 0);
    }

    function syncFromAttributes() {
        var next = _bridgeGet(ENABLE_ATTR) === 'on';
        if (next === enabled) {
            if (enabled) scheduleSampler('attribute-refresh');
            return;
        }
        enabled = next;
        if (!enabled) {
            stopSampler();
            writeStatus('off');
            return;
        }
        scheduleSampler('attribute');
    }

    _obsRegister([ENABLE_ATTR, THRESHOLD_ATTR], syncFromAttributes);
    syncFromAttributes();

    _mainRuntimeGuard && _mainRuntimeGuard.markReady({
        observerHandlers: _ObsHandlers.length,
        observerAttributes: _ObsAttrs.size,
        observerActive: Boolean(_ObsInstance)
    });

    _NATIVE.addEventListener(NAVIGATE_EVENT, function(event) {
        if (enabled && _isOwnNavigate(event)) scheduleSampler('navigate');
    });
})();

})();  // outer N9 IIFE closes here
