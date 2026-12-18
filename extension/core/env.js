(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.isTopLevelFrame) return;

    function isTopLevelFrame() {
        try {
            return window.top === window;
        } catch (_) {
            return false;
        }
    }

    function isLiveChatPath(path = window.location.pathname) {
        return String(path).startsWith('/live_chat');
    }

    function isLiveChatFrame() {
        return isLiveChatPath();
    }

    function shouldBuildPrimaryUI() {
        return isTopLevelFrame() && !isLiveChatFrame();
    }

    function hasExtensionContext() {
        try {
            return !!chrome.runtime?.id;
        } catch (_) {
            return false;
        }
    }

    // 'private', 'regular' or 'unknown'. Content code reads the browser's own
    // extension.inIncognitoContext (the userscript adapter fills it from the
    // manager's GM_info.isIncognito). Anything that isn't a boolean is
    // unknown, and unknown is treated like private: automatic records stay in
    // memory rather than risk landing in regular storage.
    function privateContextState() {
        try {
            const flag = chrome.extension?.inIncognitoContext;
            if (typeof flag === 'boolean') return flag ? 'private' : 'regular';
        } catch (_) {
            // reason: an invalidated context reads as unknown
        }
        return 'unknown';
    }

    // Events between Astra's own scripts in this world. They were DOM events
    // on window or document, which page script shares with content scripts:
    // it could read every one off `detail`, and dispatch its own to write a
    // fake selector miss or circuit break into the diagnostic log, or hand the
    // comment filter a state of its choosing. Listeners registered here can
    // only be reached from this world. A listener gets `{ type, detail }`, the
    // two fields the DOM handlers read, so a handler moves over unchanged.
    const isolatedEventListeners = new Map();

    function onIsolatedEvent(type, listener) {
        if (typeof type !== 'string' || !type || typeof listener !== 'function') return () => {};
        let listeners = isolatedEventListeners.get(type);
        if (!listeners) {
            listeners = new Set();
            isolatedEventListeners.set(type, listeners);
        }
        listeners.add(listener);
        return () => offIsolatedEvent(type, listener);
    }

    function offIsolatedEvent(type, listener) {
        const listeners = isolatedEventListeners.get(type);
        if (!listeners) return;
        listeners.delete(listener);
        if (listeners.size === 0) isolatedEventListeners.delete(type);
    }

    function emitIsolatedEvent(type, detail = null) {
        const listeners = isolatedEventListeners.get(type);
        if (!listeners) return;
        const event = Object.freeze({ type, detail });
        for (const listener of [...listeners]) {
            try {
                listener(event);
            } catch (error) {
                console.warn(`[YTKit] ${type} listener failed:`, error);
            }
        }
    }

    Object.assign(core, {
        emitIsolatedEvent,
        hasExtensionContext,
        offIsolatedEvent,
        onIsolatedEvent,
        privateContextState,
        isLiveChatFrame,
        isLiveChatPath,
        isTopLevelFrame,
        shouldBuildPrimaryUI
    });
})();
