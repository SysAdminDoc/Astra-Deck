/**
 * Astra Deck: Lighter Live Chat, the page-world half
 *
 * Runs in the live chat frame's page world, where YouTube's chat list keeps
 * its state. features/live-chat/index.js sets html[data-ytkit-chat-light]
 * while the switch is on, and then the list keeps fewer rows and takes new
 * messages in batches.
 *
 * YouTube's list (yt-live-chat-item-list-renderer) keeps at most
 * data.maxItemsToDisplay rows, 250 as the server sends it, and its
 * flushActiveItems_ moves queued messages into the list after every batch of
 * chat actions and every scroll, trimming the oldest rows to that cap. While
 * the viewer is scrolled up it already leaves messages in that queue, so a
 * flush held back here takes the same path YouTube uses itself.
 *
 * The idea of slowing what YouTube redraws follows YouTube Live CPU Tamer by
 * knoa (https://greasyfork.org/scripts/396532), and a lighter chat for long
 * streams follows HyperChat by the LiveTL team (https://livetl.app/hyperchat).
 */
(() => {
    'use strict';

    const ATTRIBUTE = 'data-ytkit-chat-light';
    const LIST_TAG = 'yt-live-chat-item-list-renderer';
    const METHOD = 'flushActiveItems_';
    const KEPT_ROWS = 100;
    const BATCH_MS = 500;

    function createLiveChatLight(options = {}) {
        const doc = options.document || globalThis.document;
        const schedule = options.setTimeout || globalThis.setTimeout.bind(globalThis);
        const now = options.now || (() => Date.now());
        const Observer = options.MutationObserver || globalThis.MutationObserver;
        const patched = new WeakSet();
        const lastFlush = new WeakMap();
        const waiting = new WeakSet();
        let listObserver = null;

        function enabled() {
            return Boolean(doc.documentElement?.hasAttribute?.(ATTRIBUTE));
        }

        // Newer YouTube components keep their logic on polymerController and
        // older ones on the element itself.
        function controllerOf(element) {
            for (const candidate of [element?.polymerController, element?.inst, element]) {
                if (candidate && typeof candidate[METHOD] === 'function') return candidate;
            }
            return null;
        }

        function methodOwner(controller) {
            let owner = controller;
            while (owner && !Object.prototype.hasOwnProperty.call(owner, METHOD)) owner = Object.getPrototypeOf(owner);
            return owner || null;
        }

        function connected(controller) {
            const host = controller.hostElement || controller;
            return host.isConnected !== false;
        }

        function flushCapped(controller, original, args) {
            lastFlush.set(controller, now());
            const data = controller.data;
            if (!data || typeof data !== 'object') return original.apply(controller, args);
            const had = Object.prototype.hasOwnProperty.call(data, 'maxItemsToDisplay');
            const limit = data.maxItemsToDisplay;
            data.maxItemsToDisplay = Number.isFinite(limit) && limit > 0 ? Math.min(limit, KEPT_ROWS) : KEPT_ROWS;
            try {
                return original.apply(controller, args);
            } finally {
                if (had) data.maxItemsToDisplay = limit;
                else delete data.maxItemsToDisplay;
            }
        }

        function patch(owner) {
            if (!owner || patched.has(owner)) return;
            const original = owner[METHOD];
            patched.add(owner);
            owner[METHOD] = function flushActiveItems_(...args) {
                if (!enabled()) return original.apply(this, args);
                const wait = BATCH_MS - (now() - (lastFlush.get(this) || 0));
                if (wait <= 0) return flushCapped(this, original, args);
                if (!waiting.has(this)) {
                    waiting.add(this);
                    schedule(() => {
                        waiting.delete(this);
                        if (connected(this)) this[METHOD]();
                    }, wait);
                }
                return undefined;
            };
        }

        function install() {
            const controller = controllerOf(doc.querySelector?.(LIST_TAG));
            if (!controller) return false;
            patch(methodOwner(controller));
            return true;
        }

        function stopWatchingForList() {
            listObserver?.disconnect();
            listObserver = null;
        }

        // The list draws after this script runs, so it is looked for until it
        // shows, and only while the switch is on.
        function sync() {
            if (!enabled()) {
                stopWatchingForList();
                return;
            }
            if (install()) {
                stopWatchingForList();
                return;
            }
            if (listObserver || typeof Observer !== 'function') return;
            listObserver = new Observer(() => {
                if (install()) stopWatchingForList();
            });
            listObserver.observe(doc.documentElement, { childList: true, subtree: true });
        }

        function start() {
            if (typeof Observer === 'function' && doc.documentElement) {
                new Observer(sync).observe(doc.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE] });
            }
            sync();
        }

        return Object.freeze({ install, start, sync });
    }

    const api = Object.freeze({ ATTRIBUTE, BATCH_MS, KEPT_ROWS, createLiveChatLight });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else if (String(globalThis.location?.pathname || '').startsWith('/live_chat')) {
        createLiveChatLight().start();
    }
})();
