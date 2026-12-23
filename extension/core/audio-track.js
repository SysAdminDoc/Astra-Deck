(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.audioTrackSelection) return;

    const ATTRS = Object.freeze({
        language: 'data-ytkit-audio-language',
        descriptive: 'data-ytkit-audio-description',
        original: 'data-ytkit-audio-original',
        status: 'data-ytkit-audio-track-status',
        syncOffset: 'data-ytkit-audio-sync-offset',
        autoGain: 'data-ytkit-audio-auto-gain',
        highPass: 'data-ytkit-audio-high-pass',
        equalizer: 'data-ytkit-audio-eq',
        eqLow: 'data-ytkit-audio-eq-low',
        eqMid: 'data-ytkit-audio-eq-mid',
        eqHigh: 'data-ytkit-audio-eq-high'
    });
    const AUDIO_SYNC_OFFSET_LIMIT_MS = 500;
    const AUDIO_EQ_GAIN_LIMIT_DB = 12;
    const TASK_ID = 'ytkit-main:audioTrack';
    const RETRY_DELAYS = Object.freeze([0, 150, 400, 1000, 1800, 3000]);
    const TASK_EVENTS = Object.freeze([
        'loadedmetadata',
        'canplay',
        'playing',
        'player-state',
        'navigate',
        'page-data'
    ]);

    function normalizeLanguageTag(value) {
        const raw = String(value || '').trim().replace(/_/g, '-');
        if (!raw || !/^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/i.test(raw)) return '';
        return raw.toLowerCase();
    }

    function normalizeAudioSyncOffset(value) {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return 0;
        return Math.max(
            -AUDIO_SYNC_OFFSET_LIMIT_MS,
            Math.min(AUDIO_SYNC_OFFSET_LIMIT_MS, Math.round(parsed))
        );
    }

    function normalizeAudioEqGain(value) {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return 0;
        return Math.max(
            -AUDIO_EQ_GAIN_LIMIT_DB,
            Math.min(AUDIO_EQ_GAIN_LIMIT_DB, Math.round(parsed))
        );
    }

    function getText(value) {
        if (typeof value === 'string') return value;
        if (!value || typeof value !== 'object') return '';
        if (typeof value.simpleText === 'string') return value.simpleText;
        if (Array.isArray(value.runs)) {
            return value.runs.map(run => String(run?.text || '')).join('');
        }
        return '';
    }

    // YouTube's player hands out track objects with minified fields and one
    // readable accessor, getLanguageInfo(), which returns
    // { name, id: 'es.3', isDefault, isAutoDubbed }. Read that when it's
    // there; the plain fields stay for older player builds and fixtures.
    function getTrackInfo(track) {
        if (!track || typeof track.getLanguageInfo !== 'function') return null;
        try {
            const info = track.getLanguageInfo();
            return info && typeof info === 'object' ? info : null;
        } catch (_) {
            return null;
        }
    }

    function getTrackLabel(track) {
        return getText(track?.displayName)
            || getText(track?.name)
            || getText(track?.label)
            || getText(getTrackInfo(track)?.name)
            || '';
    }

    function getTrackId(track) {
        // The info id ('es.3') goes first: the object's own `id` on a live
        // player is an itag plus an encoded tag blob ('251;Cg8K...').
        const info = getTrackInfo(track);
        if (info && typeof info.id === 'string' && info.id) return info.id;
        return String(track?.id || track?.audioTrackId || track?.key || '');
    }

    function getTrackLanguage(track) {
        const info = getTrackInfo(track);
        const direct = normalizeLanguageTag(
            track?.languageCode
            || track?.langCode
            || track?.language
            || track?.languageTag
            || info?.languageCode
            || ''
        );
        if (direct) return direct;
        // The id is '<language>.<kind>': 'es.3' for a dub, 'en-US.4' for the
        // original.
        const idMatch = /^([a-z]{2,3}(?:-[a-z0-9]{1,8})*)\.\d+$/i.exec(getTrackId(track));
        return idMatch ? normalizeLanguageTag(idMatch[1]) : '';
    }

    function isDescriptiveTrack(track) {
        if (!track || typeof track !== 'object') return false;
        if (track.isDescriptive === true
            || track.isAudioDescription === true
            || track.audioDescription === true) return true;
        const traits = Array.isArray(track.characteristics)
            ? track.characteristics.join(' ')
            : String(track.characteristics || '');
        return /describes-video|audio.?description|descriptive/i.test(
            `${traits} ${getTrackLabel(track)}`
        );
    }

    function isAutoDubbedTrack(track) {
        if (!track || typeof track !== 'object') return false;
        const info = getTrackInfo(track);
        if (info?.isAutoDubbed === true || track.isAutoDubbed === true) return true;
        if (typeof track.isAutoDubbed === 'function') {
            try {
                if (track.isAutoDubbed() === true) return true;
            } catch (_) {
                // reason: player track accessors can throw on uninitialized objects
            }
        }
        return false;
    }

    function isExplicitOriginalTrack(track) {
        if (!track || typeof track !== 'object') return false;
        if (track.isOriginal === true || getTrackInfo(track)?.isOriginal === true) {
            return true;
        }
        return /(?:^|\W)original(?:\W|$)/i.test(getTrackLabel(track))
            || /\.4(?=\.|$)/.test(getTrackId(track));
    }

    function isDefaultTrack(track) {
        if (!track || typeof track !== 'object') return false;
        return track.isDefault === true
            || track.audioIsDefault === true
            || getTrackInfo(track)?.isDefault === true;
    }

    function isOriginalTrack(track) {
        if (!track || typeof track !== 'object' || isAutoDubbedTrack(track)) return false;
        return isExplicitOriginalTrack(track) || isDefaultTrack(track);
    }

    function firstMatching(tracks, predicate) {
        for (const track of tracks) {
            if (track && predicate(track)) return track;
        }
        return null;
    }

    function selectLanguageTrack(tracks, language, preferDescriptive = false) {
        const target = normalizeLanguageTag(language);
        if (!target || !Array.isArray(tracks) || tracks.length === 0) return null;
        const primary = target.split('-')[0];
        const exact = track => getTrackLanguage(track) === target;
        const primaryMatch = track => getTrackLanguage(track).split('-')[0] === primary;
        const described = track => isDescriptiveTrack(track);
        const standard = track => !isDescriptiveTrack(track);

        const passes = preferDescriptive
            ? [
                track => exact(track) && described(track),
                track => primaryMatch(track) && described(track),
                track => exact(track) && standard(track),
                track => primaryMatch(track) && standard(track)
            ]
            : [
                track => exact(track) && standard(track),
                track => primaryMatch(track) && standard(track),
                exact,
                primaryMatch
            ];
        for (const predicate of passes) {
            const match = firstMatching(tracks, predicate);
            if (match) return match;
        }
        return null;
    }

    function selectOriginalTrack(tracks) {
        if (!Array.isArray(tracks) || tracks.length === 0) return null;
        return firstMatching(tracks, track => !isAutoDubbedTrack(track) && isExplicitOriginalTrack(track))
            || firstMatching(tracks, track => !isAutoDubbedTrack(track) && isDefaultTrack(track));
    }

    /**
     * The caption track in the language the video is spoken in, preferring one
     * a person wrote over the automatic one. The language comes from the audio
     * track marked as the original, else from the automatic captions, which
     * YouTube makes from the sound. Null when neither says.
     */
    function selectOriginalCaptionTrack(response) {
        const renderer = response?.captions?.playerCaptionsTracklistRenderer;
        const tracks = (Array.isArray(renderer?.captionTracks) ? renderer.captionTracks : [])
            .filter(track => track && typeof track.vssId === 'string' && track.vssId);
        if (!tracks.length) return null;
        const formats = Array.isArray(response.streamingData?.adaptiveFormats)
            ? response.streamingData.adaptiveFormats.map(format => format?.audioTrack) : [];
        const listed = Array.isArray(renderer.audioTracks)
            ? renderer.audioTracks.map(track => ({ id: track?.audioTrackId || '' })) : [];
        const audio = firstMatching(formats.concat(listed),
            track => !isAutoDubbedTrack(track) && isExplicitOriginalTrack(track));
        const automatic = tracks.filter(track => track.kind === 'asr');
        const spoken = new Set(automatic.map(track => normalizeLanguageTag(track.languageCode)));
        const language = getTrackLanguage(audio) || (spoken.size === 1 ? [...spoken][0] : '');
        if (!language) return null;
        const written = tracks.filter(track => track.kind !== 'asr');
        return selectLanguageTrack(written, language) || selectLanguageTrack(automatic, language);
    }

    function sameTrack(left, right) {
        if (!left || !right) return false;
        if (left === right) return true;
        const leftId = getTrackId(left);
        const rightId = getTrackId(right);
        return !!leftId && leftId === rightId;
    }

    // This module runs in the MAIN world, which shares a realm and a DOM with
    // YouTube's own scripts. Reading these three preferences straight off
    // `<html>` meant one `setAttribute` from any page script could pick the
    // audio track the player switched to. They come from the sealed channel
    // now, the same as every other bridge input. The bridge hands its reader
    // in as `options.read`; it is no longer looked up on YTKitCore, which in
    // this world a page script can read and overwrite.
    function bridgeRead(documentRef, name) {
        // No channel means no trusted input. Failing closed is the point: the
        // feature stays off rather than run on whatever the page put there.
        void documentRef;
        void name;
        return null;
    }

    function readPreference(documentRef, read = bridgeRead) {
        if (read(documentRef, ATTRS.original) === 'on') {
            return { mode: 'original', languages: [], preferDescriptive: false };
        }
        const languages = String(read(documentRef, ATTRS.language) || '')
            .split(',').map(normalizeLanguageTag).filter(Boolean);
        if (!languages.length) return null;
        return {
            mode: 'language',
            languages,
            preferDescriptive: read(documentRef, ATTRS.descriptive) === 'on'
        };
    }

    function isShortsRoute(documentRef, locationRef = globalThis.location) {
        const pathname = String(
            documentRef?.location?.pathname
            || locationRef?.pathname
            || ''
        );
        return pathname === '/shorts' || pathname.startsWith('/shorts/');
    }

    function createAudioTrackBridge(options = {}) {
        const documentRef = options.document || globalThis.document;
        const locationRef = options.location || globalThis.location;
        const taskManager = options.taskManager || core.playerTaskManager;
        const read = typeof options.read === 'function' ? options.read : bridgeRead;
        const hasCustomGetPlayer = typeof options.getPlayer === 'function';
        const getPlayer = hasCustomGetPlayer ? options.getPlayer : (() => {
            if (isShortsRoute(documentRef, locationRef)) {
                return documentRef?.getElementById?.('shorts-player')
                    || documentRef?.querySelector?.('#shorts-player')
                    || documentRef?.getElementById?.('movie_player')
                    || documentRef?.querySelector?.('.html5-video-player')
                    || null;
            }
            return documentRef?.getElementById?.('movie_player')
                || documentRef?.querySelector?.('.html5-video-player')
                || null;
        });

        function writeBridgeStatus(status, detail = '') {
            try {
                documentRef?.documentElement?.setAttribute?.(
                    ATTRS.status,
                    detail ? `${status}:${detail}` : status
                );
            } catch (_) {
                // reason: status is diagnostic only; selection must remain best-effort
            }
        }

        function apply(context = {}) {
            const preference = readPreference(documentRef, read);
            if (!preference) return true;
            const player = (!hasCustomGetPlayer && isShortsRoute(documentRef, locationRef))
                ? (getPlayer() || context.player)
                : (context.player || getPlayer());
            if (!player || typeof player.getAvailableAudioTracks !== 'function'
                || typeof player.setAudioTrack !== 'function') return false;

            let tracks;
            try {
                tracks = player.getAvailableAudioTracks();
            } catch (_) {
                return false;
            }
            if (!Array.isArray(tracks)) return false;
            if (tracks.length === 0) {
                // Clear the last video's "selected:<id>" after an in-app move.
                // Once the video has metadata the player knows its formats, so
                // an empty list means this video has one audio track: settle
                // instead of running the whole retry ladder on every player
                // event. Before that it is still loading, so retry.
                writeBridgeStatus('no-tracks');
                return Number(context.video?.readyState) >= 1;
            }

            const target = preference.mode === 'original'
                ? selectOriginalTrack(tracks)
                // The first language in the list that the video has.
                : preference.languages.reduce((found, language) => found
                    || selectLanguageTrack(tracks, language, preference.preferDescriptive), null);
            if (!target) {
                writeBridgeStatus('no-match', preference.mode === 'original' ? 'original' : preference.languages.join(','));
                return true;
            }

            const current = typeof player.getAudioTrack === 'function'
                ? player.getAudioTrack()
                : null;
            if (sameTrack(current, target)) {
                writeBridgeStatus('selected', getTrackId(target) || getTrackLanguage(target));
                return true;
            }

            try {
                player.setAudioTrack(target);
                writeBridgeStatus('selected', getTrackId(target) || getTrackLanguage(target));
                return true;
            } catch (_) {
                writeBridgeStatus('retry');
                return false;
            }
        }

        function sync(reason = 'attribute') {
            const preference = readPreference(documentRef, read);
            if (!preference) {
                taskManager?.cancel?.(TASK_ID);
                writeBridgeStatus('off');
                return false;
            }
            if (!taskManager?.schedule) return apply();
            taskManager.schedule(TASK_ID, apply, {
                owner: 'ytkit-main',
                reason,
                delay: 0,
                needsVideo: true,
                needsPlayer: false,
                maxAttempts: RETRY_DELAYS.length,
                retryDelays: RETRY_DELAYS,
                events: TASK_EVENTS
            });
            return true;
        }

        function destroy() {
            taskManager?.cancel?.(TASK_ID);
        }

        return { apply, sync, destroy, readPreference: () => readPreference(documentRef, read) };
    }

    const audioTrackSelection = Object.freeze({
        ATTRS,
        AUDIO_SYNC_OFFSET_LIMIT_MS,
        AUDIO_EQ_GAIN_LIMIT_DB,
        TASK_ID,
        normalizeLanguageTag,
        normalizeAudioSyncOffset,
        normalizeAudioEqGain,
        getTrackId,
        getTrackLabel,
        getTrackLanguage,
        isAutoDubbedTrack,
        isDescriptiveTrack,
        isExplicitOriginalTrack,
        isOriginalTrack,
        isShortsRoute,
        selectLanguageTrack,
        selectOriginalTrack,
        selectOriginalCaptionTrack,
        sameTrack,
        readPreference,
        createAudioTrackBridge
    });
    core.audioTrackSelection = audioTrackSelection;

    // MAIN-world scripts share the PAGE's global scope. `typeof module`
    // is only a Node/CommonJS signal here; a page that defined its own
    // CommonJS shim would have had it overwritten with bridge internals.
    // Gate on the Node runtime itself, which a page can never fake.
    const inNodeTests = typeof process !== 'undefined'
        && !!process.versions
        && typeof process.versions.node === 'string';
    if (inNodeTests && typeof module !== 'undefined' && module.exports) {
        module.exports = audioTrackSelection;
    }
})();
