(() => {
    'use strict';

    // extension/features/local-playlists/index.js
    //
    // Local Playlists: named lists of videos kept in this browser, with no
    // YouTube account. A button on each thumbnail and one under the video
    // open a small picker that saves the video to any list, or to a new one.
    // The settings card creates, renames and deletes lists, imports a YouTube
    // playlist into a new list, and plays a list in order.
    //
    // Playing uses YouTube's own account-free playlist link
    // (`/watch_videos?video_ids=`, up to 50 videos), so YouTube's playlist
    // player does the ordering and the Watch Feed's auto-advance stays out of
    // it. Lists live in `ytkit-local-playlists`, registered in
    // core/persisted-domains.js so backup, restore and Clear data cover them.
    //
    // Importing reads the playlist through InnerTube `browse` ("VL" + id), the
    // same request YouTube's playlist page makes. Checked on 2027-01-01: the
    // videos are `lockupViewModel`s with contentType
    // LOCKUP_CONTENT_TYPE_VIDEO, 100 to a page, and the next page's token sits
    // in a `continuationItemViewModel`. A related-playlists shelf
    // (`horizontalShelfViewModel`) has a token too, which is why a page that
    // brings no new video ends that branch.

    const FEATURE_ID = 'localPlaylists';
    const STORAGE_KEY = 'ytkit-local-playlists';
    const PLAY_CHUNK = 50;
    const MAX_IMPORT_PAGES = 12;
    const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
    const PLAYLIST_ID_PATTERN = /^(?:WL|LL|[A-Za-z0-9_-]{10,64})$/;
    const LIST_ID_PATTERN = /^l[a-z0-9]{6,24}$/;
    const BUTTON_CLASS = 'ytkit-list-btn';
    const HOST_CLASS = 'ytkit-list-host';
    const WATCH_BUTTON_CLASS = 'ytkit-list-watch-btn';
    const WATCH_BUTTON_ID = 'localPlaylistsWatchButton';
    const SKIPPED_SUBTREES = Object.freeze(['horizontalShelfViewModel', 'reelShelfRenderer', 'richShelfRenderer', 'shelfRenderer']);
    const CARD_SELECTOR = [
        'ytd-rich-item-renderer',
        'ytd-video-renderer',
        'ytd-grid-video-renderer',
        'ytd-compact-video-renderer',
        'ytd-playlist-video-renderer',
        'ytd-playlist-panel-video-renderer',
        'ytd-reel-item-renderer',
        'yt-lockup-view-model'
    ].join(', ');

    const persisted = () => globalThis.YTKitCore?.persistedDomains || {};
    const limits = () => persisted().LOCAL_PLAYLIST_LIMITS || { maxLists: 50, maxItems: 500, maxName: 80, maxTitle: 200, maxChannel: 120 };
    const cleanText = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
    const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => (
        Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
    ));

    // { v: 1, lists: [{ id, name, created, items: [{ id, title, channel, addedAt }] }] }
    function sanitizeStore(value) {
        const sanitize = persisted().sanitizeLocalPlaylists;
        if (typeof sanitize === 'function') return sanitize(value);
        const lists = Array.isArray(value?.lists) ? value.lists : [];
        return { v: 1, lists: lists.map((list) => ({ ...list, items: Array.isArray(list?.items) ? [...list.items] : [] })) };
    }

    function newListId(random = Math.random) {
        let id = 'l';
        while (id.length < 13) id += Math.floor(random() * 36).toString(36);
        return id;
    }

    function copyStore(store) {
        const clean = sanitizeStore(store);
        return { v: 1, lists: clean.lists.map((list) => ({ ...list, items: list.items.map((item) => ({ ...item })) })) };
    }

    function cleanVideo(video, now) {
        const { maxTitle, maxChannel } = limits();
        const id = String(video?.id || '');
        if (!VIDEO_ID_PATTERN.test(id)) return null;
        return {
            id,
            title: cleanText(video.title, maxTitle) || id,
            channel: cleanText(video.channel, maxChannel),
            addedAt: Number(video.addedAt) > 0 ? Number(video.addedAt) : now
        };
    }

    // Returns { store, list } with list null when the name is empty or the
    // store already holds the most lists it can.
    function createList(store, name, options = {}) {
        const next = copyStore(store);
        const clean = cleanText(name, limits().maxName);
        if (!clean || next.lists.length >= limits().maxLists) return { store: next, list: null, full: Boolean(clean) };
        const now = Number(options.now) || Date.now();
        const list = { id: options.id && LIST_ID_PATTERN.test(options.id) ? options.id : newListId(options.random), name: clean, created: now, items: [] };
        for (const video of options.videos || []) {
            if (list.items.length >= limits().maxItems) break;
            const item = cleanVideo(video, now);
            if (item && !list.items.some((row) => row.id === item.id)) list.items.push(item);
        }
        next.lists.push(list);
        return { store: next, list, full: false };
    }

    function renameList(store, listId, name) {
        const next = copyStore(store);
        const clean = cleanText(name, limits().maxName);
        const list = next.lists.find((row) => row.id === listId);
        if (list && clean) list.name = clean;
        return next;
    }

    function deleteList(store, listId) {
        const next = copyStore(store);
        const index = next.lists.findIndex((row) => row.id === listId);
        const [removed] = index >= 0 ? next.lists.splice(index, 1) : [null];
        return { store: next, removed: removed || null, index };
    }

    // Undo puts a deleted list back where it was.
    function restoreList(store, list, index) {
        const next = copyStore(store);
        if (!list || next.lists.some((row) => row.id === list.id) || next.lists.length >= limits().maxLists) return next;
        next.lists.splice(Math.max(0, Math.min(Number(index) || 0, next.lists.length)), 0, list);
        return sanitizeStore(next);
    }

    // Adds the video to the end of the list, or takes it out if it's there.
    function toggleVideo(store, listId, video, now = Date.now()) {
        const next = copyStore(store);
        const list = next.lists.find((row) => row.id === listId);
        const item = cleanVideo(video, now);
        if (!list || !item) return { store: next, added: false, removed: false, full: false };
        const at = list.items.findIndex((row) => row.id === item.id);
        if (at >= 0) {
            list.items.splice(at, 1);
            return { store: next, added: false, removed: true, full: false };
        }
        if (list.items.length >= limits().maxItems) return { store: next, added: false, removed: false, full: true };
        list.items.push(item);
        return { store: next, added: true, removed: false, full: false };
    }

    function removeVideo(store, listId, videoId) {
        const next = copyStore(store);
        const list = next.lists.find((row) => row.id === listId);
        if (list) list.items = list.items.filter((row) => row.id !== videoId);
        return next;
    }

    function listsWith(store, videoId) {
        return sanitizeStore(store).lists.filter((list) => list.items.some((row) => row.id === videoId));
    }

    // YouTube's account-free playlist link plays up to 50 videos in order.
    function playUrl(list, start = 0) {
        const from = Math.max(0, Math.floor(Number(start) || 0));
        const ids = (list?.items || []).slice(from, from + PLAY_CHUNK).map((row) => row.id).filter((id) => VIDEO_ID_PATTERN.test(id));
        return ids.length ? `https://www.youtube.com/watch_videos?video_ids=${ids.join(',')}` : '';
    }

    // A playlist link (watch or playlist page, any YouTube host) or a bare id.
    function parsePlaylistId(input) {
        const text = String(input ?? '').trim();
        if (!text) return '';
        if (PLAYLIST_ID_PATTERN.test(text)) return text;
        try {
            const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
            if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(url.hostname)) return '';
            const list = url.searchParams.get('list') || '';
            return PLAYLIST_ID_PATTERN.test(list) ? list : '';
        } catch (_) {
            return '';
        }
    }

    function readText(value) {
        if (typeof value === 'string') return value;
        if (typeof value?.content === 'string') return value.content;
        if (typeof value?.simpleText === 'string') return value.simpleText;
        if (Array.isArray(value?.runs)) return value.runs.map((run) => String(run?.text || '')).join('');
        return '';
    }

    function findToken(node, depth = 0) {
        if (!node || typeof node !== 'object' || depth > 8) return '';
        if (typeof node.continuationCommand?.token === 'string') return node.continuationCommand.token;
        for (const value of Object.values(node)) {
            const token = findToken(value, depth + 1);
            if (token) return token;
        }
        return '';
    }

    // One browse response: its title, the videos in it (not the ones on
    // shelves of other playlists) and any continuation tokens, in page order.
    function readPlaylistPage(response) {
        const videos = [];
        const tokens = [];
        const seen = new Set();
        const stack = [response];
        let visited = 0;
        while (stack.length && visited < 50000) {
            const node = stack.pop();
            visited += 1;
            if (!node || typeof node !== 'object') continue;
            if (Array.isArray(node)) {
                for (let i = node.length - 1; i >= 0; i -= 1) stack.push(node[i]);
                continue;
            }
            if (SKIPPED_SUBTREES.some((key) => key in node)) continue;
            const lockup = node.lockupViewModel;
            if (lockup && typeof lockup === 'object') {
                const id = String(lockup.contentId || '');
                if (lockup.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && VIDEO_ID_PATTERN.test(id) && !seen.has(id)) {
                    seen.add(id);
                    const meta = lockup.metadata?.lockupMetadataViewModel || {};
                    const firstRow = meta.metadata?.contentMetadataViewModel?.metadataRows?.[0];
                    videos.push({ id, title: readText(meta.title), channel: readText(firstRow?.metadataParts?.[0]?.text) });
                }
                continue;
            }
            const legacy = node.playlistVideoRenderer;
            if (legacy && typeof legacy === 'object') {
                const id = String(legacy.videoId || '');
                if (VIDEO_ID_PATTERN.test(id) && !seen.has(id) && legacy.isPlayable !== false) {
                    seen.add(id);
                    videos.push({ id, title: readText(legacy.title), channel: readText(legacy.shortBylineText) });
                }
                continue;
            }
            const continuation = node.continuationItemViewModel || node.continuationItemRenderer;
            if (continuation && typeof continuation === 'object') {
                const token = findToken(continuation);
                if (token) tokens.push(token);
                continue;
            }
            const values = Object.values(node);
            for (let i = values.length - 1; i >= 0; i -= 1) stack.push(values[i]);
        }
        const title = readText(response?.metadata?.playlistMetadataRenderer?.title)
            || readText(response?.header?.pageHeaderRenderer?.pageTitle);
        return { title: cleanText(title, limits().maxName), videos, tokens };
    }

    async function fetchPlaylist(browse, playlistId, options = {}) {
        const max = Math.max(1, Number(options.maxItems) || limits().maxItems);
        const first = readPlaylistPage(await browse({ browseId: `VL${playlistId}` }));
        const videos = [];
        const seen = new Set();
        const take = (page) => {
            let added = 0;
            for (const video of page.videos) {
                if (videos.length >= max || seen.has(video.id)) continue;
                seen.add(video.id);
                videos.push(video);
                added += 1;
            }
            return added;
        };
        take(first);
        options.onProgress?.(videos.length);
        const queue = [...first.tokens];
        let pages = 1;
        while (queue.length && videos.length < max && pages < MAX_IMPORT_PAGES) {
            if (options.isCancelled?.()) break;
            const page = readPlaylistPage(await browse({ continuation: queue.shift() }));
            pages += 1;
            if (take(page)) queue.unshift(...page.tokens);
            options.onProgress?.(videos.length);
        }
        return { title: first.title, videos, truncated: videos.length >= max && queue.length > 0 };
    }

    function createLocalPlaylistsFeature(deps = {}) {
        const {
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            showToast = () => {},
            getStore = () => ({ v: 1, lists: [] }),
            setStore = () => true,
            onStorageChanged = () => () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            addScopedMutationRule = () => {},
            removeScopedMutationRule = () => {},
            registerPersistentButton = () => {},
            unregisterPersistentButton = () => {},
            installDialogFocusContract = () => () => {},
            readCard = () => null,
            findThumbnail = () => null,
            currentVideo = () => null,
            browse = null,
            navigate = (url) => { globalThis.location.href = url; },
            debugLog = () => {}
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const later = deps.setTimeout || ((fn, ms) => setTimeout(fn, ms));
        const cancel = deps.clearTimeout || ((id) => clearTimeout(id));
        const readCore = () => deps.core || globalThis.YTKitCore || {};

        const icon = (saved) => {
            const made = readCore().ICONS?.[saved ? 'check' : 'list-plus']?.();
            if (made) {
                made.setAttribute?.('aria-hidden', 'true');
                return made;
            }
            const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '2');
            svg.setAttribute('stroke-linecap', 'round');
            const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', saved ? 'M4 6h11M4 12h11M4 18h7m7-1 2 2 4-4' : 'M4 6h11M4 12h11M4 18h7m9-3v6m-3-3h6');
            svg.appendChild(path);
            return svg;
        };

        return {
            id: 'localPlaylists',
            name: t('feature_localPlaylists_name', 'Local Playlists'),
            description: t('feature_localPlaylists_desc', 'Keep your own named playlists in this browser, with no YouTube account. Save a video to one from any thumbnail or under the video, import a YouTube playlist, and play a list in order. This card creates, renames and deletes them, and they go along with backups.'),
            group: 'Content',
            icon: 'folder-video',
            _styleElement: null,
            _timer: null,
            _stopWatch: null,
            _picker: null,
            _pickerDispose: null,
            _pickerVideo: null,
            _onOutside: null,
            _managers: null,
            _expanded: null,
            _renaming: '',
            _importing: false,
            _alive: false,

            _store() { return sanitizeStore(getStore()); },

            _save(next) {
                if (setStore(sanitizeStore(next)) === false) return false;
                this._refresh();
                return true;
            },

            _refresh() {
                this._syncButtons();
                this._renderPicker();
                for (const root of this._managers || []) {
                    if (root.isConnected) this._renderManager(root);
                    else this._managers.delete(root);
                }
            },

            _ensureStyles() {
                if (this._styleElement) return;
                this._styleElement = injectStyle(`
                    .${HOST_CLASS}{position:relative !important;}
                    .${BUTTON_CLASS}{position:absolute;top:56px;inset-inline-start:8px;z-index:52;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:1px solid rgba(255,255,255,.24);border-radius:8px;background:rgba(10,12,18,.94);color:#fff;cursor:pointer;opacity:0;box-shadow:0 4px 14px rgba(0,0,0,.42);transition:opacity .16s ease,background .16s ease;}
                    .${BUTTON_CLASS} svg{width:18px;height:18px;pointer-events:none;}
                    :is(${CARD_SELECTOR}):hover .${BUTTON_CLASS},.${HOST_CLASS}:focus-within .${BUTTON_CLASS},.${BUTTON_CLASS}[data-saved="true"]{opacity:.96;}
                    .${BUTTON_CLASS}[data-saved="true"]{background:rgba(21,128,61,.96);border-color:rgba(220,252,231,.7);}
                    .${BUTTON_CLASS}:hover{background:color-mix(in srgb,rgb(var(--ytkit-accent-rgb,167,139,250)) 62%,#000);}
                    .${BUTTON_CLASS}:focus-visible,.${WATCH_BUTTON_CLASS}:focus-visible{outline:3px solid var(--yt-spec-call-to-action,#3ea6ff);outline-offset:2px;opacity:1;}
                    .${WATCH_BUTTON_CLASS}{box-sizing:border-box;min-height:36px;padding:0 14px;display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(var(--ytkit-accent-rgb,167,139,250),.42);border-radius:8px;background:rgba(var(--ytkit-accent-rgb,167,139,250),.14);color:var(--yt-spec-text-primary,#fff);font:600 13px/1 Roboto,Arial,sans-serif;white-space:nowrap;cursor:pointer;margin-inline-start:8px;}
                    .${WATCH_BUTTON_CLASS} svg{width:18px;height:18px;pointer-events:none;}
                    .ytkit-list-picker{position:fixed;z-index:10002;box-sizing:border-box;width:min(300px,calc(100vw - 16px));max-height:min(70vh,520px);overflow:auto;padding:12px;border:1px solid var(--ytkit-overlay-border,rgba(255,255,255,.2));border-radius:12px;background:var(--ytkit-overlay-bg,#171b23);color:var(--ytkit-overlay-text,#e8ecf4);font:400 13px/1.4 Roboto,Arial,sans-serif;box-shadow:0 14px 38px rgba(0,0,0,.55);}
                    .ytkit-list-picker__head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
                    .ytkit-list-picker__head h2{margin:0;font-size:15px;font-weight:700;}
                    .ytkit-list-picker__video{margin:4px 0 8px;color:var(--ytkit-overlay-text-secondary,#a0acbf);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
                    .ytkit-list-picker ul{list-style:none;margin:0;padding:0;display:grid;gap:2px;}
                    .ytkit-list-picker label{display:flex;align-items:center;gap:8px;min-height:32px;padding:0 6px;border-radius:8px;cursor:pointer;}
                    .ytkit-list-picker label:hover{background:var(--ytkit-overlay-hover,rgba(255,255,255,.1));}
                    .ytkit-list-picker__count{margin-inline-start:auto;color:var(--ytkit-overlay-text-secondary,#a0acbf);font-size:11px;}
                    .ytkit-list-picker__new{display:flex;gap:6px;margin-top:10px;}
                    .ytkit-list-picker input[type="text"],.ytkit-lists-manager input[type="text"]{flex:1;min-width:0;min-height:32px;box-sizing:border-box;padding:0 8px;border:1px solid var(--ytkit-overlay-border,rgba(255,255,255,.2));border-radius:8px;background:transparent;color:inherit;font:inherit;}
                    .ytkit-list-picker button,.ytkit-lists-manager button{min-height:32px;padding:0 10px;border:1px solid var(--ytkit-overlay-border,rgba(255,255,255,.2));border-radius:8px;background:transparent;color:inherit;font:600 12px/1 Roboto,Arial,sans-serif;cursor:pointer;}
                    .ytkit-list-picker button:hover,.ytkit-lists-manager button:hover{border-color:rgba(var(--ytkit-accent-rgb,167,139,250),.78);}
                    .ytkit-list-picker :focus-visible,.ytkit-lists-manager :focus-visible{outline:2px solid var(--yt-spec-call-to-action,#3ea6ff);outline-offset:2px;}
                    .ytkit-list-picker__status{margin:8px 0 0;font-size:12px;color:var(--ytkit-overlay-text-secondary,#a0acbf);}
                    .ytkit-list-picker__status:empty{display:none;}
                    .ytkit-lists-manager{display:grid;gap:10px;margin-top:10px;}
                    .ytkit-lists-manager form{display:flex;gap:6px;}
                    .ytkit-lists-manager__status{margin:0;font-size:12px;}
                    .ytkit-lists-manager__status:empty{display:none;}
                    .ytkit-lists-manager__status[data-tone="error"]{color:#ff8a80;}
                    .ytkit-lists-manager ul,.ytkit-lists-manager ol{list-style:none;margin:0;padding:0;display:grid;gap:6px;}
                    .ytkit-lists-manager__list{padding:8px;border:1px solid var(--ytkit-overlay-border,rgba(255,255,255,.14));border-radius:10px;}
                    .ytkit-lists-manager__row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
                    .ytkit-lists-manager__name{flex:1;min-width:120px;font-weight:700;overflow-wrap:anywhere;}
                    .ytkit-lists-manager__count{color:var(--ytkit-overlay-text-secondary,#a0acbf);font-size:12px;}
                    .ytkit-lists-manager__videos{margin-top:8px !important;}
                    .ytkit-lists-manager__video{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
                    .ytkit-lists-manager__video a{flex:1;min-width:140px;color:inherit;overflow-wrap:anywhere;}
                    .ytkit-lists-manager__channel{color:var(--ytkit-overlay-text-secondary,#a0acbf);font-size:11px;}
                    .ytkit-lists-manager__empty{margin:0;color:var(--ytkit-overlay-text-secondary,#a0acbf);}
                    html:not([dark]) .ytkit-list-picker{color:#0f0f0f;}
                    html:not([dark]) .${WATCH_BUTTON_CLASS}{color:var(--yt-spec-text-primary,#0f0f0f);}
                    @media (pointer:coarse){.${BUTTON_CLASS}{opacity:.96;width:40px;height:40px;}}
                    @media (prefers-reduced-motion:reduce){.${BUTTON_CLASS}{transition:none;}}
                    @media (forced-colors:active){.${BUTTON_CLASS},.ytkit-list-picker,.ytkit-lists-manager__list{border:1px solid CanvasText;}.ytkit-list-picker :focus-visible,.ytkit-lists-manager :focus-visible,.${BUTTON_CLASS}:focus-visible,.${WATCH_BUTTON_CLASS}:focus-visible{outline-color:Highlight;}}
                `, FEATURE_ID, true);
            },

            // ── Buttons ──

            _label(video, lists) {
                const title = cleanText(video?.title, 120) || video?.id || '';
                return lists.length
                    ? fill(t('localListsSavedInTpl', 'Change lists for {title}, saved in {count} now'), { title, count: lists.length })
                    : fill(t('localListsSaveTpl', 'Save {title} to a list'), { title });
            },

            _setButton(button, video, store) {
                const lists = listsWith(store, video.id);
                const saved = lists.length > 0;
                button.dataset.videoId = video.id;
                button.dataset.videoTitle = video.title || '';
                button.dataset.videoChannel = video.channel || '';
                button.dataset.saved = saved ? 'true' : 'false';
                button.setAttribute('aria-label', this._label(video, lists));
                button.title = button.getAttribute('aria-label');
                button.replaceChildren(icon(saved));
                if (button.classList.contains(WATCH_BUTTON_CLASS)) {
                    const copy = doc.createElement('span');
                    copy.textContent = saved ? t('localListsInListButton', 'In a list') : t('localListsSaveButton', 'Save to list');
                    button.appendChild(copy);
                }
            },

            _videoOf(button) {
                const id = button?.dataset?.videoId || '';
                return VIDEO_ID_PATTERN.test(id)
                    ? { id, title: button.dataset.videoTitle || id, channel: button.dataset.videoChannel || '' }
                    : null;
            },

            _makeButton(className) {
                const button = doc.createElement('button');
                button.type = 'button';
                button.className = className;
                button.setAttribute('translate', 'no');
                button.setAttribute('aria-haspopup', 'dialog');
                button.setAttribute('aria-expanded', 'false');
                button.addEventListener('click', (event) => {
                    event?.preventDefault?.();
                    event?.stopPropagation?.();
                    const video = this._videoOf(button);
                    if (video) this._openPicker(video, button);
                });
                return button;
            },

            _addButtons() {
                if (!doc || !this._alive) return;
                const store = this._store();
                const done = new Set();
                doc.querySelectorAll(CARD_SELECTOR).forEach((card) => {
                    const data = readCard(card);
                    if (!data?.id) {
                        // YouTube reuses cards, so one that shows a Mix now can
                        // still hold the button from the video it showed.
                        card.querySelectorAll?.(`.${BUTTON_CLASS}`)?.forEach((button) => button.remove());
                        return;
                    }
                    const thumbnail = findThumbnail(card, data.link);
                    if (!thumbnail || done.has(thumbnail)) return;
                    done.add(thumbnail);
                    thumbnail.classList.add(HOST_CLASS);
                    let button = thumbnail.querySelector?.(`.${BUTTON_CLASS}`);
                    if (!button) {
                        button = this._makeButton(BUTTON_CLASS);
                        (thumbnail.querySelector?.('#overlays') || thumbnail).appendChild(button);
                    }
                    this._setButton(button, data, store);
                });
            },

            _syncButtons() {
                if (!doc) return;
                const store = this._store();
                doc.querySelectorAll(`.${BUTTON_CLASS}, .${WATCH_BUTTON_CLASS}`).forEach((button) => {
                    const video = this._videoOf(button);
                    if (video) this._setButton(button, video, store);
                });
            },

            _schedule(delay = 1200) {
                cancel(this._timer);
                this._timer = later(() => {
                    this._timer = null;
                    this._addButtons();
                    this._syncWatchButton();
                }, delay);
            },

            _syncWatchButton() {
                const button = doc?.querySelector?.(`.${WATCH_BUTTON_CLASS}`);
                if (!button) return;
                const video = currentVideo();
                button.disabled = !video?.id;
                if (video?.id) this._setButton(button, video, this._store());
            },

            _mountWatchButton(target) {
                if (!target || doc.querySelector(`.${WATCH_BUTTON_CLASS}`)) {
                    this._syncWatchButton();
                    return;
                }
                target.appendChild(this._makeButton(WATCH_BUTTON_CLASS));
                this._syncWatchButton();
            },

            // ── The picker ──

            _openPicker(video, anchor) {
                if (this._picker && this._pickerVideo?.id === video.id && this._picker.anchor === anchor) {
                    this._closePicker();
                    return;
                }
                this._closePicker({ restoreFocus: false });
                const root = doc.createElement('div');
                root.className = 'ytkit-list-picker';
                root.setAttribute('role', 'dialog');
                root.setAttribute('aria-labelledby', 'ytkit-list-picker-title');
                for (const type of ['click', 'mousedown', 'pointerdown']) root.addEventListener(type, (event) => event?.stopPropagation?.());
                doc.body.appendChild(root);
                this._picker = { root, anchor };
                this._pickerVideo = video;
                anchor.setAttribute('aria-expanded', 'true');
                this._renderPicker();
                this._place(root, anchor);
                this._onOutside = (event) => {
                    const target = event?.target;
                    if (!this._picker || this._picker.root.contains?.(target) || anchor.contains?.(target)) return;
                    this._closePicker({ restoreFocus: false });
                };
                doc.addEventListener('pointerdown', this._onOutside, true);
                this._pickerDispose = installDialogFocusContract(root, {
                    onClose: () => this._closePicker(),
                    initialFocus: root.querySelector('input'),
                    returnFocus: anchor
                });
            },

            _place(root, anchor) {
                const at = anchor.getBoundingClientRect?.();
                const view = doc.defaultView || globalThis;
                if (!at) return;
                const width = Math.min(300, (view.innerWidth || 1024) - 16);
                const left = Math.max(8, Math.min((view.innerWidth || 1024) - width - 8, at.left));
                const below = at.bottom + 6;
                const height = root.offsetHeight || 260;
                const top = below + height > (view.innerHeight || 768) - 8 ? Math.max(8, at.top - height - 6) : below;
                root.style.left = `${Math.round(left)}px`;
                root.style.top = `${Math.round(top)}px`;
            },

            _closePicker({ restoreFocus = true } = {}) {
                if (this._onOutside) doc?.removeEventListener('pointerdown', this._onOutside, true);
                this._onOutside = null;
                const picker = this._picker;
                this._picker = null;
                this._pickerVideo = null;
                if (!picker) return;
                picker.anchor.setAttribute?.('aria-expanded', 'false');
                const dispose = this._pickerDispose;
                this._pickerDispose = null;
                picker.root.remove();
                if (restoreFocus) dispose?.();
            },

            _renderPicker(message = null) {
                const picker = this._picker;
                const video = this._pickerVideo;
                if (!picker || !video) return;
                const root = picker.root;
                const focusKey = root.contains?.(doc.activeElement) ? doc.activeElement?.dataset?.focusKey : '';
                const status = message ?? root.querySelector('.ytkit-list-picker__status')?.textContent ?? '';
                root.replaceChildren();
                const head = doc.createElement('div');
                head.className = 'ytkit-list-picker__head';
                const title = doc.createElement('h2');
                title.id = 'ytkit-list-picker-title';
                title.textContent = t('localListsPickerTitle', 'Save to a list');
                const close = doc.createElement('button');
                close.type = 'button';
                close.dataset.focusKey = 'close';
                close.textContent = t('localListsClose', 'Close');
                close.addEventListener('click', () => this._closePicker());
                head.append(title, close);
                const what = doc.createElement('p');
                what.className = 'ytkit-list-picker__video';
                what.dir = 'auto';
                what.textContent = video.title || video.id;
                root.append(head, what);

                const store = this._store();
                if (store.lists.length) {
                    const list = doc.createElement('ul');
                    list.setAttribute('aria-label', t('localListsYourLists', 'Your lists'));
                    for (const row of store.lists) {
                        const item = doc.createElement('li');
                        const label = doc.createElement('label');
                        const box = doc.createElement('input');
                        box.type = 'checkbox';
                        box.checked = row.items.some((entry) => entry.id === video.id);
                        box.dataset.focusKey = `list:${row.id}`;
                        box.addEventListener('change', () => this._toggleInList(row.id));
                        const name = doc.createElement('span');
                        name.dir = 'auto';
                        name.textContent = row.name;
                        const count = doc.createElement('span');
                        count.className = 'ytkit-list-picker__count';
                        count.textContent = String(row.items.length);
                        label.append(box, name, count);
                        item.appendChild(label);
                        list.appendChild(item);
                    }
                    root.appendChild(list);
                } else {
                    const none = doc.createElement('p');
                    none.className = 'ytkit-lists-manager__empty';
                    none.textContent = t('localListsPickerEmpty', 'No lists yet. Name one below and the video goes in it.');
                    root.appendChild(none);
                }

                const form = doc.createElement('form');
                form.className = 'ytkit-list-picker__new';
                const input = doc.createElement('input');
                input.type = 'text';
                input.maxLength = limits().maxName;
                input.dataset.focusKey = 'new';
                input.setAttribute('aria-label', t('localListsNewName', 'New list name'));
                input.placeholder = t('localListsNewName', 'New list name');
                const create = doc.createElement('button');
                create.type = 'submit';
                create.dataset.focusKey = 'create';
                create.textContent = t('localListsCreate', 'Create');
                form.append(input, create);
                form.addEventListener('submit', (event) => {
                    event?.preventDefault?.();
                    this._createFromPicker(input.value);
                });
                root.appendChild(form);

                const live = doc.createElement('p');
                live.className = 'ytkit-list-picker__status';
                live.setAttribute('role', 'status');
                live.textContent = status;
                root.appendChild(live);
                if (focusKey) root.querySelector(`[data-focus-key="${focusKey}"]`)?.focus?.();
            },

            _toggleInList(listId) {
                const video = this._pickerVideo;
                if (!video) return;
                const store = this._store();
                const list = store.lists.find((row) => row.id === listId);
                const result = toggleVideo(store, listId, video);
                if (result.full) {
                    this._renderPicker(fill(t('localListsFullTpl', '{name} is full ({count} videos).'), { name: list?.name || '', count: limits().maxItems }));
                    return;
                }
                if (!this._save(result.store)) return;
                this._renderPicker(fill(result.added
                    ? t('localListsAddedTpl', 'Saved to {name}.')
                    : t('localListsRemovedTpl', 'Taken out of {name}.'), { name: list?.name || '' }));
            },

            _createFromPicker(name) {
                const video = this._pickerVideo;
                const made = createList(this._store(), name, { videos: video ? [video] : [] });
                if (!made.list) {
                    if (made.full) this._renderPicker(fill(t('localListsTooManyTpl', 'You have {count} lists, the most this keeps. Delete one first.'), { count: limits().maxLists }));
                    return;
                }
                if (!this._save(made.store)) return;
                this._renderPicker(fill(t('localListsCreatedTpl', 'Made {name} and saved the video to it.'), { name: made.list.name }));
            },

            // ── The settings card ──

            render() {
                if (!doc) return null;
                this._ensureStyles();
                const root = doc.createElement('div');
                root.className = 'ytkit-lists-manager';
                (this._managers || (this._managers = new Set())).add(root);
                if (!this._expanded) this._expanded = new Set();
                this._renderManager(root);
                return root;
            },

            _button(label, focusKey, onClick, extra = {}) {
                const button = doc.createElement('button');
                button.type = 'button';
                button.textContent = label;
                button.dataset.focusKey = focusKey;
                if (extra.ariaLabel) button.setAttribute('aria-label', extra.ariaLabel);
                button.addEventListener('click', onClick);
                return button;
            },

            _say(root, message, tone = '') {
                const status = root?.querySelector?.('.ytkit-lists-manager__status');
                if (!status) return;
                status.textContent = message;
                if (tone) status.dataset.tone = tone;
                else delete status.dataset.tone;
            },

            _renderManager(root) {
                const active = doc.activeElement;
                const focusKey = root.contains?.(active) ? active?.dataset?.focusKey : '';
                const oldStatus = root.querySelector('.ytkit-lists-manager__status');
                const status = { text: oldStatus?.textContent || '', tone: oldStatus?.dataset?.tone || '' };
                const drafts = {};
                root.querySelectorAll('input[type="text"]').forEach((input) => { drafts[input.dataset.focusKey] = input.value; });
                root.replaceChildren();
                const store = this._store();

                const createForm = doc.createElement('form');
                const createInput = doc.createElement('input');
                createInput.type = 'text';
                createInput.maxLength = limits().maxName;
                createInput.dataset.focusKey = 'new';
                createInput.value = drafts.new || '';
                createInput.setAttribute('aria-label', t('localListsNewName', 'New list name'));
                createInput.placeholder = t('localListsNewName', 'New list name');
                const createButton = doc.createElement('button');
                createButton.type = 'submit';
                createButton.dataset.focusKey = 'create';
                createButton.textContent = t('localListsCreateList', 'Create list');
                createForm.append(createInput, createButton);
                createForm.addEventListener('submit', (event) => {
                    event?.preventDefault?.();
                    const made = createList(this._store(), createInput.value);
                    if (!made.list) {
                        if (made.full) this._say(root, fill(t('localListsTooManyTpl', 'You have {count} lists, the most this keeps. Delete one first.'), { count: limits().maxLists }), 'error');
                        return;
                    }
                    createInput.value = '';
                    if (this._save(made.store)) this._say(root, fill(t('localListsMadeTpl', 'Made {name}.'), { name: made.list.name }));
                });

                const importForm = doc.createElement('form');
                const importInput = doc.createElement('input');
                importInput.type = 'text';
                importInput.dataset.focusKey = 'import';
                importInput.value = drafts.import || '';
                importInput.setAttribute('aria-label', t('localListsImportLabel', 'YouTube playlist link or ID'));
                importInput.placeholder = t('localListsImportLabel', 'YouTube playlist link or ID');
                const importButton = doc.createElement('button');
                importButton.type = 'submit';
                importButton.dataset.focusKey = 'import-go';
                importButton.textContent = this._importing ? t('localListsImporting', 'Importing…') : t('localListsImport', 'Import');
                importButton.setAttribute('aria-disabled', this._importing ? 'true' : 'false');
                importForm.append(importInput, importButton);
                importForm.addEventListener('submit', (event) => {
                    event?.preventDefault?.();
                    void this._import(importInput.value, root);
                });

                const live = doc.createElement('p');
                live.className = 'ytkit-lists-manager__status';
                live.setAttribute('role', 'status');
                live.textContent = status.text;
                if (status.tone) live.dataset.tone = status.tone;
                root.append(createForm, importForm, live);

                if (!store.lists.length) {
                    const none = doc.createElement('p');
                    none.className = 'ytkit-lists-manager__empty';
                    none.textContent = t('localListsEmpty', 'No lists yet. Make one here, or use the list button on any thumbnail.');
                    root.appendChild(none);
                } else {
                    const all = doc.createElement('ul');
                    all.setAttribute('aria-label', t('localListsYourLists', 'Your lists'));
                    store.lists.forEach((list, index) => all.appendChild(this._renderList(root, list, index, drafts)));
                    root.appendChild(all);
                }
                if (focusKey) root.querySelector(`[data-focus-key="${focusKey}"]`)?.focus?.();
            },

            _renderList(root, list, index, drafts) {
                const item = doc.createElement('li');
                item.className = 'ytkit-lists-manager__list';
                const row = doc.createElement('div');
                row.className = 'ytkit-lists-manager__row';
                if (this._renaming === list.id) {
                    const form = doc.createElement('form');
                    form.className = 'ytkit-lists-manager__name';
                    const input = doc.createElement('input');
                    input.type = 'text';
                    input.maxLength = limits().maxName;
                    input.dataset.focusKey = `rename-input:${list.id}`;
                    input.value = drafts[input.dataset.focusKey] ?? list.name;
                    input.setAttribute('aria-label', fill(t('localListsRenameLabelTpl', 'New name for {name}'), { name: list.name }));
                    input.addEventListener('keydown', (event) => {
                        if (event?.key !== 'Escape') return;
                        event.preventDefault?.();
                        event.stopPropagation?.();
                        this._renaming = '';
                        this._renderManager(root);
                        root.querySelector(`[data-focus-key="rename:${list.id}"]`)?.focus?.();
                    });
                    const save = doc.createElement('button');
                    save.type = 'submit';
                    save.dataset.focusKey = `rename-save:${list.id}`;
                    save.textContent = t('localListsSaveName', 'Save name');
                    form.append(input, save);
                    form.addEventListener('submit', (event) => {
                        event?.preventDefault?.();
                        this._renaming = '';
                        if (this._save(renameList(this._store(), list.id, input.value))) this._say(root, t('localListsRenamed', 'Renamed.'));
                        root.querySelector(`[data-focus-key="rename:${list.id}"]`)?.focus?.();
                    });
                    row.appendChild(form);
                    // Rendered before the input exists in the page, so focus after.
                    later(() => { if (input.isConnected && !root.contains?.(doc.activeElement)) input.focus?.(); }, 0);
                } else {
                    const name = doc.createElement('span');
                    name.className = 'ytkit-lists-manager__name';
                    name.dir = 'auto';
                    name.textContent = list.name;
                    row.appendChild(name);
                }
                const count = doc.createElement('span');
                count.className = 'ytkit-lists-manager__count';
                count.textContent = fill(t('localListsCountTpl', 'Videos: {count}'), { count: list.items.length });
                row.appendChild(count);
                const open = this._expanded.has(list.id);
                const show = this._button(open ? t('localListsHideVideos', 'Hide videos') : t('localListsShowVideos', 'Show videos'), `show:${list.id}`, () => {
                    if (this._expanded.has(list.id)) this._expanded.delete(list.id);
                    else this._expanded.add(list.id);
                    this._renderManager(root);
                });
                show.setAttribute('aria-expanded', open ? 'true' : 'false');
                show.setAttribute('aria-controls', `ytkit-lists-videos-${list.id}`);
                row.append(
                    this._button(t('localListsPlay', 'Play'), `play:${list.id}`, () => this._play(list, 0, root), {
                        ariaLabel: fill(t('localListsPlayTpl', 'Play {name}'), { name: list.name })
                    }),
                    show,
                    this._button(t('localListsRename', 'Rename'), `rename:${list.id}`, () => {
                        this._renaming = list.id;
                        this._renderManager(root);
                    }, { ariaLabel: fill(t('localListsRenameTpl', 'Rename {name}'), { name: list.name }) }),
                    this._button(t('localListsDelete', 'Delete'), `delete:${list.id}`, () => this._delete(list.id, index, root), {
                        ariaLabel: fill(t('localListsDeleteTpl', 'Delete {name}'), { name: list.name })
                    })
                );
                item.appendChild(row);
                if (open) {
                    const videos = doc.createElement('ol');
                    videos.className = 'ytkit-lists-manager__videos';
                    videos.id = `ytkit-lists-videos-${list.id}`;
                    list.items.forEach((video, at) => {
                        const line = doc.createElement('li');
                        line.className = 'ytkit-lists-manager__video';
                        const link = doc.createElement('a');
                        link.href = `https://www.youtube.com/watch?v=${video.id}`;
                        link.dir = 'auto';
                        link.textContent = video.title;
                        line.appendChild(link);
                        if (video.channel) {
                            const channel = doc.createElement('span');
                            channel.className = 'ytkit-lists-manager__channel';
                            channel.dir = 'auto';
                            channel.textContent = video.channel;
                            line.appendChild(channel);
                        }
                        line.append(
                            this._button(t('localListsPlayFromHere', 'Play from here'), `from:${list.id}:${video.id}`, () => this._play(list, at, root), {
                                ariaLabel: fill(t('localListsPlayFromTpl', 'Play {name} from {title}'), { name: list.name, title: video.title })
                            }),
                            this._button(t('localListsRemove', 'Remove'), `remove:${list.id}:${video.id}`, () => {
                                const next = list.items[at + 1] || list.items[at - 1];
                                if (!this._save(removeVideo(this._store(), list.id, video.id))) return;
                                const target = next ? `remove:${list.id}:${next.id}` : `show:${list.id}`;
                                root.querySelector(`[data-focus-key="${target}"]`)?.focus?.();
                            }, { ariaLabel: fill(t('localListsRemoveTpl', 'Remove {title} from {name}'), { title: video.title, name: list.name }) })
                        );
                        videos.appendChild(line);
                    });
                    if (!list.items.length) {
                        const none = doc.createElement('li');
                        none.className = 'ytkit-lists-manager__empty';
                        none.textContent = t('localListsNoVideos', 'Nothing in this list yet.');
                        videos.appendChild(none);
                    }
                    item.appendChild(videos);
                }
                return item;
            },

            _play(list, start, root) {
                const url = playUrl(list, start);
                if (!url) {
                    this._say(root, t('localListsNothingToPlay', 'This list has no videos to play yet.'), 'error');
                    return;
                }
                if (list.items.length - start > PLAY_CHUNK) {
                    showToast(fill(t('localListsPlayChunkTpl', 'Playing {count} videos in order. Use Play from here for the rest.'), { count: PLAY_CHUNK }), '#3b82f6', { duration: 4 });
                }
                navigate(url);
            },

            _delete(listId, index, root) {
                const { store, removed } = deleteList(this._store(), listId);
                if (!removed || !this._save(store)) return;
                this._expanded.delete(listId);
                const next = this._store().lists[Math.min(index, this._store().lists.length - 1)];
                (next ? root.querySelector(`[data-focus-key="delete:${next.id}"]`) : root.querySelector('[data-focus-key="new"]'))?.focus?.();
                showToast(fill(t('localListsDeletedTpl', 'Deleted {name}'), { name: removed.name }), '#6b7280', {
                    duration: 6,
                    tone: 'neutral',
                    action: {
                        text: t('toastActionUndo', 'Undo'),
                        onClick: () => { this._save(restoreList(this._store(), removed, index)); }
                    }
                });
            },

            async _import(input, root) {
                if (this._importing) return;
                const playlistId = parsePlaylistId(input);
                if (!playlistId) {
                    this._say(root, t('localListsImportBadLink', 'That doesn\u2019t look like a YouTube playlist link or ID.'), 'error');
                    return;
                }
                if (typeof browse !== 'function') {
                    this._say(root, t('localListsImportUnavailable', 'Importing needs a YouTube page. Open this panel on YouTube and try again.'), 'error');
                    return;
                }
                if (this._store().lists.length >= limits().maxLists) {
                    this._say(root, fill(t('localListsTooManyTpl', 'You have {count} lists, the most this keeps. Delete one first.'), { count: limits().maxLists }), 'error');
                    return;
                }
                this._importing = true;
                const life = this._alive;
                this._say(root, t('localListsImporting', 'Importing…'));
                this._refresh();
                try {
                    const result = await fetchPlaylist(browse, playlistId, {
                        maxItems: limits().maxItems,
                        isCancelled: () => !this._alive,
                        onProgress: (count) => this._say(root, fill(t('localListsImportProgressTpl', 'Importing… {count} so far'), { count }))
                    });
                    if (!life || !this._alive) return;
                    if (!result.videos.length) {
                        this._say(root, t('localListsImportNone', 'No videos came back. The playlist may be private or empty.'), 'error');
                        return;
                    }
                    const name = result.title || fill(t('localListsImportedNameTpl', 'Imported playlist {id}'), { id: playlistId });
                    const made = createList(this._store(), name, { videos: result.videos });
                    if (!made.list || !this._save(made.store)) return;
                    this._expanded.add(made.list.id);
                    this._say(root, fill(result.truncated
                        ? t('localListsImportedCappedTpl', 'Made {name} with the first {count} videos, the most a list holds.')
                        : t('localListsImportedTpl', 'Made {name}. Videos: {count}.'), { name: made.list.name, count: made.list.items.length }));
                    const input = root.querySelector('[data-focus-key="import"]');
                    if (input) input.value = '';
                } catch (error) {
                    debugLog('LocalPlaylists', `Import failed: ${error?.message}`);
                    const cause = readCore().describeFailure?.(error, t) || '';
                    this._say(root, [t('localListsImportFailed', 'The playlist couldn\u2019t be imported.'), cause].filter(Boolean).join(' '), 'error');
                } finally {
                    this._importing = false;
                    this._refresh();
                }
            },

            // ── Lifecycle ──

            init() {
                if (!doc) return;
                this._alive = true;
                if (!this._managers) this._managers = new Set();
                if (!this._expanded) this._expanded = new Set();
                this._ensureStyles();
                this._stopWatch = onStorageChanged(({ changes } = {}) => {
                    if (changes && STORAGE_KEY in changes) this._refresh();
                });
                registerPersistentButton(WATCH_BUTTON_ID, '#top-level-buttons-computed', `.${WATCH_BUTTON_CLASS}`, (target) => this._mountWatchButton(target));
                addNavigateRule(FEATURE_ID, () => {
                    this._closePicker({ restoreFocus: false });
                    this._schedule(1200);
                });
                addScopedMutationRule(FEATURE_ID, `${CARD_SELECTOR}, #top-level-buttons-computed`, () => this._schedule(800));
                this._schedule(1200);
            },

            destroy() {
                this._alive = false;
                cancel(this._timer);
                this._timer = null;
                removeNavigateRule(FEATURE_ID);
                removeScopedMutationRule(FEATURE_ID);
                unregisterPersistentButton(WATCH_BUTTON_ID);
                this._stopWatch?.();
                this._stopWatch = null;
                this._closePicker({ restoreFocus: false });
                doc?.querySelectorAll(`.${BUTTON_CLASS}, .${WATCH_BUTTON_CLASS}`).forEach((button) => button.remove());
                doc?.querySelectorAll(`.${HOST_CLASS}`).forEach((host) => host.classList.remove(HOST_CLASS));
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const surface = Object.freeze({
        STORAGE_KEY,
        PLAY_CHUNK,
        createLocalPlaylistsFeature,
        createList,
        renameList,
        deleteList,
        restoreList,
        toggleVideo,
        removeVideo,
        listsWith,
        playUrl,
        parsePlaylistId,
        readPlaylistPage,
        fetchPlaylist
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.localPlaylists = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
