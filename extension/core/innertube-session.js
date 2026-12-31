(() => {
    'use strict';

    // extension/core/innertube-session.js
    //
    // Signed Innertube requests from the content script, for the writes that
    // act on the signed-in account (Watch Later restore, Bulk Card Actions'
    // Save to playlist). Cookies alone don't authorize a write: YouTube's own
    // page signs each one with a SAPISIDHASH built from the SAPISID cookies,
    // and so do these.

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.InnertubeSession) {
        if (typeof module !== 'undefined' && module.exports) module.exports = core.InnertubeSession;
        return;
    }

    const YOUTUBE_ORIGIN = 'https://www.youtube.com';
    const API_KEY_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;
    const ENDPOINT_PATTERN = /^[a-z_]+(?:\/[a-z_]+)*$/;
    const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
    const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{2,64}$/;

    // Content scripts can't read the page's window.ytcfg. Its fields may
    // be spread across several inline ytcfg.set() scripts; other inline
    // scripts are skipped so page data can't pose as a session field.
    function readSession(doc) {
        let dataSyncId, delegatedId, userId, sessionIndex;
        for (const script of doc?.querySelectorAll?.('script') || []) {
            const text = script.textContent || '';
            if (!text.includes('ytcfg.set')) continue;
            dataSyncId ||= text.match(/"DATASYNC_ID"\s*:\s*"([^"]+)"/)?.[1];
            delegatedId ||= text.match(/"DELEGATED_SESSION_ID"\s*:\s*"([\w-]+)"/)?.[1];
            userId ||= text.match(/"USER_SESSION_ID"\s*:\s*"([\w-]+)"/)?.[1];
            sessionIndex ||= text.match(/"SESSION_INDEX"\s*:\s*"?(\d+)/)?.[1];
        }
        // Primary channels use "user||", secondary channels use "page||user".
        const [first, second] = (dataSyncId || '').split('||');
        return {
            userId: userId || second || first,
            pageId: delegatedId || (second ? first : ''),
            sessionIndex
        };
    }

    function sessionCookies(doc) {
        const cookies = {};
        for (const pair of (doc?.cookie || '').split(';')) {
            const match = pair.trim().match(/^(SAPISID|__Secure-[13]PAPISID)=(.+)$/);
            if (match) cookies[match[1]] = match[2];
        }
        return cookies;
    }

    // The SAPISID cookies are only set for a signed-in Google account, so
    // their absence means a write would be refused.
    function hasSignedInCookies(doc) {
        return Object.keys(sessionCookies(doc)).length > 0;
    }

    async function authHeaders(doc) {
        const cookies = sessionCookies(doc);
        const thirdParty = cookies['__Secure-3PAPISID'];
        const schemes = [
            ['SAPISIDHASH', cookies.SAPISID || thirdParty],
            ['SAPISID1PHASH', cookies['__Secure-1PAPISID']],
            ['SAPISID3PHASH', thirdParty]
        ].filter(([, sid]) => sid);
        if (!schemes.length) return {};

        const { userId, pageId, sessionIndex } = readSession(doc);
        const now = Date.now();
        // Match Python's round(time.time()), including half seconds rounding to even.
        const timestamp = now % 2000 === 500 ? Math.floor(now / 1000) : Math.round(now / 1000);
        const encoder = new TextEncoder();
        const parts = await Promise.all(schemes.map(async ([scheme, sid]) => {
            const input = `${userId ? userId + ' ' : ''}${timestamp} ${sid} ${YOUTUBE_ORIGIN}`;
            const digest = await crypto.subtle.digest('SHA-1', encoder.encode(input));
            const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
            return `${scheme} ${timestamp}_${hex}${userId ? '_u' : ''}`;
        }));
        const headers = { Authorization: parts.join(' '), 'X-Origin': YOUTUBE_ORIGIN };
        if (pageId) headers['X-Goog-PageId'] = pageId;
        if (pageId || sessionIndex) headers['X-Goog-AuthUser'] = sessionIndex || '0';
        return headers;
    }

    // One signed POST to /youtubei/v1/<endpoint>. The request goes from the
    // page's origin (the background proxy strips Authorization for YouTube).
    async function post(endpoint, payload, options = {}) {
        const {
            doc = globalThis.document,
            apiKey = '',
            clientVersion = '2.20260401.00.00',
            fetchImpl = globalThis.fetch,
            timeoutMs = 10000
        } = options;
        if (!ENDPOINT_PATTERN.test(String(endpoint || ''))) throw new Error('Unsupported YouTube endpoint');
        if (!API_KEY_PATTERN.test(String(apiKey || ''))) throw new Error('YouTube session configuration is unavailable');
        if (typeof fetchImpl !== 'function') throw new Error('YouTube requests are unavailable in this browser context');
        const response = await fetchImpl(`${YOUTUBE_ORIGIN}/youtubei/v1/${endpoint}?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...await authHeaders(doc)
            },
            credentials: 'include',
            signal: globalThis.AbortSignal?.timeout?.(timeoutMs),
            body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion } }, ...payload })
        });
        if (!response.ok) throw new Error(`YouTube returned HTTP ${response.status}`);
        return response.json();
    }

    function readText(value) {
        if (typeof value === 'string') return value;
        if (typeof value?.simpleText === 'string') return value.simpleText;
        if (Array.isArray(value?.runs)) return value.runs.map(run => String(run?.text || '')).join('');
        if (typeof value?.content === 'string') return value.content;
        return '';
    }

    // The playlists playlist/get_add_to_playlist offers, in YouTube's order:
    // addToPlaylistRenderer.playlists[].playlistAddToOptionRenderer. The walk
    // is bounded so an unexpected response shape can't run away.
    function readSaveTargets(response) {
        const targets = [];
        const seen = new Set();
        const stack = [response];
        let visited = 0;
        while (stack.length && visited < 20000) {
            const node = stack.pop();
            visited += 1;
            if (!node || typeof node !== 'object') continue;
            const option = node.playlistAddToOptionRenderer;
            if (option && typeof option === 'object') {
                const playlistId = String(option.playlistId || '');
                const title = readText(option.title).trim();
                if (PLAYLIST_ID_PATTERN.test(playlistId) && title && !seen.has(playlistId)) {
                    seen.add(playlistId);
                    targets.push({
                        playlistId,
                        title: title.slice(0, 150),
                        hasAll: option.containsSelectedVideos === 'ALL'
                    });
                }
                continue;
            }
            const children = Array.isArray(node) ? node : Object.values(node);
            for (let i = children.length - 1; i >= 0; i -= 1) {
                if (children[i] && typeof children[i] === 'object') stack.push(children[i]);
            }
        }
        return targets;
    }

    function listSaveTargets(videoIds, options = {}) {
        const ids = (Array.isArray(videoIds) ? videoIds : []).filter(id => VIDEO_ID_PATTERN.test(String(id || '')));
        if (!ids.length) return Promise.reject(new Error('Invalid video id'));
        return post('playlist/get_add_to_playlist', { videoIds: ids, excludeWatchLater: false }, options)
            .then(readSaveTargets);
    }

    // One browse/edit_playlist request for the whole batch, with the action
    // names YouTube's own Save dialog uses.
    async function addVideos(playlistId, videoIds, options = {}) {
        if (!PLAYLIST_ID_PATTERN.test(String(playlistId || ''))) throw new Error('Invalid playlist id');
        const ids = [...new Set((Array.isArray(videoIds) ? videoIds : []).filter(id => VIDEO_ID_PATTERN.test(String(id || ''))))];
        if (!ids.length) throw new Error('Invalid video id');
        const response = await post('browse/edit_playlist', {
            playlistId,
            actions: ids.map(id => ({ action: 'ACTION_ADD_VIDEO', addedVideoId: id }))
        }, options);
        if (!String(response?.status || '').includes('SUCCEEDED')) {
            throw new Error('YouTube did not save the videos');
        }
        return ids.length;
    }

    const api = Object.freeze({
        YOUTUBE_ORIGIN,
        readSession,
        hasSignedInCookies,
        authHeaders,
        post,
        readSaveTargets,
        listSaveTargets,
        addVideos
    });
    core.InnertubeSession = api;

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
