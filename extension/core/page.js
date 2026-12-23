(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.PageTypes) return;

    const PageTypes = Object.freeze({
        HOME: 'home',
        WATCH: 'watch',
        SEARCH: 'search',
        CHANNEL: 'channel',
        SUBSCRIPTIONS: 'subscriptions',
        PLAYLIST: 'playlist',
        SHORTS: 'shorts',
        HISTORY: 'history',
        LIBRARY: 'library',
        // Audit pass — surface YouTube Music and Embed routes so features can
        // gate cleanly without re-deriving the host/path classification.
        MUSIC: 'music',
        EMBED: 'embed',
        LIVE_CHAT: 'live_chat',
        OTHER: 'other'
    });

    const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

    function normalizePath(path = window.location.pathname) {
        if (typeof path !== 'string') return '/';
        return path || '/';
    }

    function normalizeHost(host = window.location.hostname) {
        return typeof host === 'string' ? host.toLowerCase() : '';
    }

    function isYoutuBeHost(host = window.location.hostname) {
        const currentHost = normalizeHost(host);
        return currentHost === 'youtu.be' || currentHost === 'www.youtu.be';
    }

    function isMusicHost(host = window.location.hostname) {
        return normalizeHost(host) === 'music.youtube.com';
    }

    function isEmbedPath(path = window.location.pathname) {
        return normalizePath(path).startsWith('/embed/');
    }

    function isLiveChatPath(path = window.location.pathname) {
        return normalizePath(path).startsWith('/live_chat');
    }

    function isWatchPagePath(path = window.location.pathname, host = window.location.hostname) {
        const currentPath = normalizePath(path);
        if (currentPath.startsWith('/watch')) return true;
        // youtube.com/live/<id> renders the watch page under its own path.
        // /@channel/live and /live_chat are not watch pages.
        const live = /^\/live\/([^/?#]+)\/?$/.exec(currentPath);
        if (live) return VIDEO_ID_PATTERN.test(live[1]);
        if (!isYoutuBeHost(host)) return false;
        const candidate = currentPath.replace(/^\/+/, '').split(/[/?#]/, 1)[0];
        return VIDEO_ID_PATTERN.test(candidate);
    }

    function isSearchPagePath(path = window.location.pathname) {
        return normalizePath(path).startsWith('/results');
    }

    function isShortsPagePath(path = window.location.pathname) {
        return normalizePath(path).startsWith('/shorts');
    }

    function isChannelPagePath(path = window.location.pathname) {
        const currentPath = normalizePath(path);
        return currentPath.startsWith('/@')
            || currentPath.startsWith('/channel')
            || currentPath.startsWith('/c/')
            || currentPath.startsWith('/user/');
    }

    function getCurrentPage(path = window.location.pathname, host = window.location.hostname) {
        const currentPath = normalizePath(path);
        // Host-scoped checks first — music.youtube.com keeps its own routes
        // and live_chat lives in an iframe whose path is /live_chat*.
        if (isMusicHost(host)) return PageTypes.MUSIC;
        if (isLiveChatPath(currentPath)) return PageTypes.LIVE_CHAT;
        if (isEmbedPath(currentPath)) return PageTypes.EMBED;
        if (isWatchPagePath(currentPath, host)) return PageTypes.WATCH;
        if (currentPath === '/' || currentPath === '/feed/trending') return PageTypes.HOME;
        if (isSearchPagePath(currentPath)) return PageTypes.SEARCH;
        if (isShortsPagePath(currentPath)) return PageTypes.SHORTS;
        if (currentPath.startsWith('/feed/subscriptions')) return PageTypes.SUBSCRIPTIONS;
        if (currentPath.startsWith('/feed/history')) return PageTypes.HISTORY;
        if (currentPath.startsWith('/feed/library') || currentPath.startsWith('/feed/you')) return PageTypes.LIBRARY;
        if (currentPath.startsWith('/playlist')) return PageTypes.PLAYLIST;
        if (isChannelPagePath(currentPath)) return PageTypes.CHANNEL;
        return PageTypes.OTHER;
    }

    // Every text node under an element, in reading order.
    function pageTextNodes(element, found = []) {
        for (const child of element?.childNodes || []) {
            if (child.nodeType === 3) {
                if (child.data) found.push(child);
            } else pageTextNodes(child, found);
        }
        return found;
    }

    // The latest write to each text node. Two features can change the same
    // words, one on top of the other, and either can be switched off first.
    const latestWrite = new WeakMap();

    // Changes what one of YouTube's own text elements says. YouTube goes on
    // writing to the text nodes it made, so they stay: swapping them out
    // through textContent leaves the old words on the next video, or puts the
    // new ones behind them. Text of the same length goes back into the same
    // runs, which keeps a link in the middle a link. Returns a function that
    // puts the old text back, unless YouTube has written there since. Whatever
    // was written on top comes off with it, for its feature to look at again.
    function writePageText(element, text) {
        const value = String(text);
        const nodes = pageTextNodes(element);
        if (!nodes.length) {
            const before = element.textContent;
            element.textContent = value;
            return () => { if (element.textContent === value) element.textContent = before; };
        }
        const before = nodes.map((node) => node.data);
        let written;
        if (before.join('').length === value.length) {
            let at = 0;
            written = before.map((run) => value.slice(at, at += run.length));
        } else {
            const readable = nodes.filter((node) => node.data.trim());
            const main = readable.find((node) => {
                const link = node.parentElement?.closest?.('a');
                return !link || link === element || !element.contains(link);
            }) || readable[0] || nodes[0];
            written = nodes.map((node) => (node === main ? value : ''));
        }
        const write = {
            above: null,
            shown: () => nodes.every((node, index) => node.data === written[index]),
            undo() {
                write.above?.undo();
                if (write.shown()) nodes.forEach((node, index) => { node.data = before[index]; });
            }
        };
        const below = latestWrite.get(nodes[0]);
        if (below?.shown()) below.above = write;
        latestWrite.set(nodes[0], write);
        nodes.forEach((node, index) => { if (node.data !== written[index]) node.data = written[index]; });
        return write.undo;
    }

    Object.assign(core, {
        PageTypes,
        getCurrentPage,
        isChannelPagePath,
        isEmbedPath,
        isLiveChatPath,
        isMusicHost,
        isSearchPagePath,
        isShortsPagePath,
        isWatchPagePath,
        writePageText
    });
})();
