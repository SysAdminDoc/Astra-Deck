(() => {
    'use strict';

    // extension/features/watch-later/index.js
    //
    // Peeled from extension/ytkit.js: owns the two Watch Later playlist tools:
    //   - watchLaterCleanup: one-click "Remove Watched" header action on /playlist?list=WL
    //   - watchLaterWorkbench: filter, sort, export CSV/JSON, bounded removal, and
    //     session-level Undo recovery panel for /playlist?list=WL.

    const DEFAULT_PLAYLIST_ROW_SELECTOR = 'ytd-playlist-video-renderer, ytd-browse[page-subtype="playlist"] yt-lockup-view-model';
    const DEFAULT_ROW_MENU_BUTTON_SELECTOR = '#menu button, ytd-menu-renderer button, .ytLockupMetadataViewModelMenuButton button, button-view-model button';
    const DEFAULT_MENU_ITEM_SELECTOR = 'ytd-menu-service-item-renderer, tp-yt-paper-item, yt-list-item-view-model';

    function defaultT(_key, fallback) {
        return fallback;
    }

    function defaultTCount(count, _key, one, other) {
        return Number(count) === 1 ? one : other;
    }

    function createWatchLaterCleanupFeature(deps = {}) {
        const {
            PageTypes = { PLAYLIST: 'playlist' },
            PLAYLIST_PAGE_ROW_SELECTOR = DEFAULT_PLAYLIST_ROW_SELECTOR,
            PLAYLIST_ROW_MENU_BUTTON_SELECTOR = DEFAULT_ROW_MENU_BUTTON_SELECTOR,
            PLAYLIST_MENU_ITEM_SELECTOR = DEFAULT_MENU_ITEM_SELECTOR,
            readPlaylistPageRow = () => ({ watchedPct: 0 }),
            findPlaylistPageActionsHost = () => null,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            showToast = null,
            t = defaultT,
            tCount = defaultTCount
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const win = deps.window || (typeof window !== 'undefined' ? window : globalThis);

        return {
            id: 'watchLaterCleanup',
            name: t('feature_watchLaterCleanup_name', 'Watch Later Cleanup Button'),
            description: t('feature_watchLaterCleanup_desc', 'Adds a "Remove Watched" button to the Watch Later playlist header for batch cleanup'),
            group: 'Playlists',
            icon: 'broom',
            pages: [PageTypes.PLAYLIST],
            _navRule: null,
            _btn: null,
            _styleEl: null,
            _isWatchLater() {
                // /playlist?list=WL — only place we want this to appear.
                try {
                    const params = new URLSearchParams(win?.location?.search || '');
                    return params.get('list') === 'WL';
                } catch (_) {
                    return false;
                }
            },
            _injectButton() {
                if (!this._isWatchLater() || !doc) return;
                if (doc.getElementById('ytkit-wl-cleanup')) return;
                const host = findPlaylistPageActionsHost();
                if (!host) return;
                const btn = doc.createElement('button');
                btn.id = 'ytkit-wl-cleanup';
                btn.type = 'button';
                btn.className = 'ytkit-wl-cleanup';
                btn.textContent = t('watchLaterRemoveWatched', 'Remove Watched');
                btn.setAttribute('aria-label', t('watchLaterRemoveWatchedAria', 'Remove all watched videos from Watch Later'));
                btn.addEventListener('click', () => this._removeWatched(btn));
                host.appendChild(btn);
                this._btn = btn;
            },
            async _removeWatched(btn) {
                if (!doc) return;
                btn.disabled = true;
                btn.setAttribute?.('aria-busy', 'true');
                btn.textContent = t('watchLaterScanning', 'Scanning…');
                let resetDelay = 3000;
                try {
                    // Threshold: treat ≥90% watched as "watched" for cleanup.
                    const THRESHOLD = 0.9;
                    const targets = [];
                    doc.querySelectorAll(PLAYLIST_PAGE_ROW_SELECTOR).forEach((row) => {
                        if (readPlaylistPageRow(row).watchedPct / 100 >= THRESHOLD) targets.push(row);
                    });
                    if (!targets.length) {
                        btn.textContent = t('watchLaterNothingToRemove', 'Nothing to remove');
                        resetDelay = 2500;
                        return;
                    }
                    let removed = 0;
                    const startedOnWatchLater = this._isWatchLater();
                    for (let i = 0; i < targets.length; i++) {
                        if (this._destroyed || (startedOnWatchLater && !this._isWatchLater())) break;
                        btn.textContent = t('watchLaterRemovingProgress', 'Removing {current} / {total}…')
                            .replace('{current}', String(i + 1))
                            .replace('{total}', String(targets.length));
                        const row = targets[i];
                        if (row?.isConnected === false) continue;
                        const menuBtn = row.querySelector(PLAYLIST_ROW_MENU_BUTTON_SELECTOR);
                        if (!menuBtn) continue;
                        menuBtn.click();
                        await new Promise(r => setTimeout(r, 120));
                        if (this._destroyed || (startedOnWatchLater && !this._isWatchLater())) break;
                        // Structural playlistEditEndpoint match first — the
                        // "remove from" text test is English-only and silently
                        // removed nothing on the 10 non-EN locales while still
                        // reporting success.
                        const items = [...doc.querySelectorAll(PLAYLIST_MENU_ITEM_SELECTOR)];
                        const removeItem = items.find(n => {
                            const host = n.matches?.('ytd-menu-service-item-renderer') ? n : n.closest?.('ytd-menu-service-item-renderer');
                            const actions = host?.data?.serviceEndpoint?.playlistEditEndpoint?.actions;
                            return Array.isArray(actions) && actions.some(a => String(a?.action || '').startsWith('ACTION_REMOVE'));
                        }) || items.find(n => /remove from/i.test(n.textContent || ''));
                        if (removeItem) {
                            removeItem.click();
                            removed++;
                        } else {
                            // Close the orphaned menu so the page isn't left with a
                            // dangling dropdown.
                            doc.body.click();
                        }
                        // Small gap so YouTube's Polymer can process each mutation
                        // before we dispatch the next click. Empirically 350ms
                        // avoids the "ghost row" flicker without being sluggish.
                        await new Promise(r => setTimeout(r, 350));
                    }
                    if (!this._destroyed) {
                        btn.textContent = removed === targets.length
                            ? t('watchLaterRemovedAll', 'Removed {count} ✓').replace('{count}', String(removed))
                            : t('watchLaterRemovedPartial', 'Removed {removed} of {total}')
                                .replace('{removed}', String(removed))
                                .replace('{total}', String(targets.length));
                        if (removed < targets.length && typeof showToast === 'function') {
                            showToast(tCount(targets.length - removed, 'watchLaterRemoveFailed',
                                'Couldn\'t remove {count} video. YouTube\'s menu item wasn\'t found.',
                                'Couldn\'t remove {count} videos. YouTube\'s menu item wasn\'t found.')
                                .replace('{count}', String(targets.length - removed)), '#f59e0b', { duration: 5 });
                        }
                    }
                } finally {
                    btn.removeAttribute?.('aria-busy');
                    if (this._resetTimer) clearTimeout(this._resetTimer);
                    this._resetTimer = setTimeout(() => {
                        this._resetTimer = null;
                        if (this._destroyed) return;
                        btn.textContent = t('watchLaterRemoveWatched', 'Remove Watched');
                        btn.disabled = false;
                    }, resetDelay);
                }
            },
            init() {
                this._destroyed = false;
                const css = `.ytkit-wl-cleanup{margin-inline-start:8px;padding:8px 14px;background:#7f1d1d;color:#fecaca;border:1px solid #991b1b;border-radius:6px;font:600 13px/1 Roboto,Arial,sans-serif;cursor:pointer}.ytkit-wl-cleanup:hover{background:#991b1b;color:#fff}.ytkit-wl-cleanup:disabled{opacity:.7;cursor:progress}.ytkit-wl-cleanup:focus-visible{outline:2px solid var(--yt-spec-call-to-action,#3ea6ff);outline-offset:2px}html:not([dark]) .ytkit-wl-cleanup{background:#fee2e2;color:#991b1b;border-color:rgba(153,27,27,0.4)}html:not([dark]) .ytkit-wl-cleanup:hover{background:#fecaca;color:#7f1d1d}`;
                this._styleEl = injectStyle(css, this.id, true);
                this._navRule = () => {
                    if (this._navTimer) clearTimeout(this._navTimer);
                    this._navTimer = setTimeout(() => {
                        this._navTimer = null;
                        if (this._destroyed) return;
                        this._injectButton();
                    }, 1500);
                };
                addNavigateRule('watchLaterCleanup', this._navRule);
                this._navRule();
            },
            destroy() {
                this._destroyed = true;
                if (this._navTimer) { clearTimeout(this._navTimer); this._navTimer = null; }
                if (this._resetTimer) { clearTimeout(this._resetTimer); this._resetTimer = null; }
                removeNavigateRule('watchLaterCleanup');
                this._btn?.remove(); this._btn = null;
                this._styleEl?.remove(); this._styleEl = null;
                this._navRule = null;
            }
        };
    }

    function createWatchLaterWorkbenchFeature(deps = {}) {
        const {
            PageTypes = { PLAYLIST: 'playlist' },
            PLAYLIST_PAGE_ROW_SELECTOR = DEFAULT_PLAYLIST_ROW_SELECTOR,
            PLAYLIST_ROW_MENU_BUTTON_SELECTOR = DEFAULT_ROW_MENU_BUTTON_SELECTOR,
            PLAYLIST_MENU_ITEM_SELECTOR = DEFAULT_MENU_ITEM_SELECTOR,
            readPlaylistPageRow = () => ({ videoId: '', title: '', channel: '', durationText: '', watchedPct: 0 }),
            findPlaylistPageActionsHost = () => null,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            showToast = () => {},
            storageReadJSON = (_key, fallback) => fallback,
            storageWriteJSON = () => {},
            hasExtensionContext = () => false,
            extensionFetchText = null,
            extensionFetchJson = null,
            TranscriptService = null,
            formatDuration = (seconds) => `${Math.max(0, Math.floor(Number(seconds) || 0))}s`,
            csvCell = null,
            describeFailureCause = (error) => String(error?.message || 'Restore failed'),
            t = defaultT,
            tCount = defaultTCount
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const win = deps.window || (typeof window !== 'undefined' ? window : globalThis);

        return {
            id: 'watchLaterWorkbench',
            name: t('feature_watchLaterWorkbench_name', 'Watch Later Workbench'),
            description: t('feature_watchLaterWorkbench_desc', 'Bulk tools for the Watch Later playlist: filter by age, duration, watched state, channel, or title, preview and sort matches, export CSV/JSON, and remove in bounded recoverable sessions'),
            group: 'Playlists',
            icon: 'check-square',
            pages: [PageTypes.PLAYLIST],
            _LOG_KEY: 'ytkit-wl-removal-log',
            _BATCH_LIMIT: 25,
            _PACE_MS: 400,
            _btn: null,
            _panel: null,
            _styleEl: null,
            _navRule: null,
            _injectTimer: null,
            _matched: null,
            _running: false,
            _undoRunning: false,
            _lastSessionId: null,
            _sessionSequence: 0,
            _undoAllBtn: null,
            _UNDO_BATCH_LIMIT: 25,
            _AGE_FETCH_LIMIT: 25,
            _AGE_PACE_MS: 100,
            _ageCache: null,
            _ageHydrating: false,
            _ageHydrationToken: 0,

            _isWatchLater() {
                try {
                    const params = new URLSearchParams(win?.location?.search || '');
                    return params.get('list') === 'WL';
                } catch (_) {
                    return false;
                }
            },

            _parseDuration(text) {
                const parts = String(text || '').trim().split(':').map(n => parseInt(n, 10));
                if (parts.some(n => !Number.isFinite(n))) return 0;
                return parts.reduce((acc, n) => acc * 60 + n, 0);
            },

            _textFromData(value) {
                if (typeof value === 'string') return value;
                if (!value || typeof value !== 'object') return '';
                if (typeof value.simpleText === 'string') return value.simpleText;
                if (Array.isArray(value.runs)) return value.runs.map(run => run?.text || '').join('');
                return '';
            },

            _publishedValue(row) {
                const data = row?.data || {};
                const nodes = [...(row?.querySelectorAll?.(
                    'meta[itemprop="datePublished"], time[datetime], #metadata-line span, ' +
                    'ytd-video-meta-block #metadata-line span'
                ) || [])];
                // A lockup abbreviates its age ("13y ago") and spells it out in the label.
                const lockupAges = [...(row?.querySelectorAll?.('yt-content-metadata-view-model [aria-label]') || [])]
                    .map(node => node.getAttribute('aria-label'));
                const attributeValue = row?.getAttribute?.('data-published-at')
                    || row?.getAttribute?.('data-upload-date')
                    || row?.dataset?.publishedAt
                    || row?.dataset?.uploadDate;
                const dataValue = data.publishedAt || data.publishDate || data.uploadDate
                    || data.publishedTimeText || data.videoDetails?.publishDate
                    || data.videoDetails?.publishDateText;
                const candidates = [
                    attributeValue,
                    this._textFromData(dataValue),
                    ...lockupAges,
                    ...nodes.flatMap(node => [
                        node?.getAttribute?.('content'),
                        node?.getAttribute?.('datetime'),
                        node?.textContent?.trim()
                    ])
                ].filter(Boolean);
                return candidates.find(candidate => (
                    this._parsePublishedAt(candidate) !== null || this._parseAgeDays(candidate) !== null
                )) || '';
            },

            _parsePublishedAt(value) {
                const raw = String(value || '').trim();
                if (!raw) return null;
                const timestamp = Date.parse(raw);
                if (Number.isFinite(timestamp) && timestamp > 0) return new Date(timestamp).toISOString();
                return null;
            },

            _parseAgeDays(value, now = Date.now()) {
                const raw = String(value || '').trim();
                if (!raw) return null;
                const timestamp = Date.parse(raw);
                if (Number.isFinite(timestamp) && timestamp > 0) {
                    return Math.max(0, (now - timestamp) / 86400000);
                }
                const normalized = raw.toLowerCase().replace(/[,،]/g, ' ');
                const match = normalized.match(/(\d+(?:[.,]\d+)?)\s*(seconds?|secs?|segundos?|secondes?|sekunden?|секунд(?:а|ы)?|秒|초|ثواني?|minutes?|mins?|minutos?|minuten?|минут(?:а|ы)?|分|분|دقائق?|hours?|hrs?|horas?|heures?|stunden?|час(?:а|ов)?|時間|시간|ساعات?|days?|días?|dias?|jours?|tag(?:en|e)?|дн(?:ей|я|и)?|日|일|أيام?|weeks?|semanas?|semaines?|wochen?|недел(?:я|и|ь)?|週間|주|أسابيع?|months?|meses?|mois|monate?n?|месяц(?:а|ев)?|か月|개월|أشهر?|years?|años?|anos?|ans?|jahre?n?|год(?:а|ов)?|лет|年|년|سنوات?)/i);
                if (!match) return null;
                const amount = parseFloat(match[1].replace(',', '.'));
                if (!Number.isFinite(amount)) return null;
                const unit = match[2].toLowerCase();
                if (/year|año|ano|\bans?\b|jahr|год|лет|年|년|سنوات/.test(unit)) return amount * 365;
                if (/second|sec|segundo|seconde|sekund|секунд|秒|초|ثوان/.test(unit)) return amount / 86400;
                if (/minute|minuto|\bmins?\b|минут|分|분|دقائق/.test(unit)) return amount / 1440;
                if (/hour|hr|hora|heure|stunde|час|時間|시간|ساع/.test(unit)) return amount / 24;
                if (/day|día|dia|jour|tag|дн|日|일|أيام/.test(unit)) return amount;
                if (/week|semana|semaine|woche|недел|週間|주|أسابيع/.test(unit)) return amount * 7;
                if (/month|mes|mois|monat|месяц|か月|개월|أشهر/.test(unit)) return amount * 30;
                return null;
            },

            _watchedState(watchedPct) {
                if (watchedPct >= 90) return 'watched';
                if (watchedPct > 0) return 'in-progress';
                return 'unwatched';
            },

            _ageCacheFor(videoId) {
                if (!this._ageCache) this._ageCache = new Map();
                return this._ageCache.get(videoId);
            },

            async _fetchPublishedAt(videoId) {
                const url = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
                let html = '';
                if (typeof extensionFetchText === 'function'
                    && typeof hasExtensionContext === 'function'
                    && hasExtensionContext()) {
                    ({ text: html } = await extensionFetchText({ method: 'GET', url, timeout: 10000 }));
                } else if (typeof fetch === 'function') {
                    const response = await fetch(url, { credentials: 'include' });
                    if (!response.ok) throw new Error(`YouTube returned HTTP ${response.status}`);
                    html = await response.text();
                } else {
                    throw new Error('Upload-date lookup is unavailable in this browser context');
                }
                const escaped = String(html || '').match(/(?:"publishDate"|"datePublished"|"uploadDate")\s*:\s*"([^"\\]+)"/);
                if (!escaped) return null;
                const candidate = escaped[1].replace(/\\u002D/gi, '-');
                return this._parsePublishedAt(candidate);
            },

            _hydrateAges(entries) {
                if (this._ageHydrating) return;
                if (!this._ageCache) this._ageCache = new Map();
                const candidates = entries
                    .filter(entry => !entry.publishedAt && !this._ageCache.has(entry.videoId))
                    .slice(0, this._AGE_FETCH_LIMIT);
                if (!candidates.length) return;
                this._ageHydrating = true;
                const token = ++this._ageHydrationToken;
                (async () => {
                    try {
                        for (const entry of candidates) {
                            if (token !== this._ageHydrationToken) break;
                            try {
                                const publishedAt = await this._fetchPublishedAt(entry.videoId);
                                if (token !== this._ageHydrationToken) break;
                                this._ageCache.set(entry.videoId, publishedAt ? { publishedAt } : null);
                            } catch (_) {
                                // Unknown age is a safe exclusion when an age
                                // filter is active; do not retry every preview.
                                if (token !== this._ageHydrationToken) break;
                                this._ageCache.set(entry.videoId, null);
                            }
                            if (this._AGE_PACE_MS > 0) await new Promise(resolve => setTimeout(resolve, this._AGE_PACE_MS));
                        }
                    } finally {
                        if (token === this._ageHydrationToken) {
                            this._ageHydrating = false;
                            if (this._panel) this._refreshPreview();
                        }
                    }
                })();
            },

            _scanRows() {
                if (!doc) return [];
                const rows = [];
                doc.querySelectorAll(PLAYLIST_PAGE_ROW_SELECTOR).forEach((row) => {
                    const { videoId, title, channel, durationText, watchedPct } = readPlaylistPageRow(row);
                    const publishedValue = this._publishedValue(row);
                    const publishedAt = this._parsePublishedAt(publishedValue) || this._ageCacheFor(videoId)?.publishedAt || null;
                    const ageDays = publishedAt
                        ? this._parseAgeDays(publishedAt)
                        : this._parseAgeDays(publishedValue);
                    if (!videoId) return;
                    rows.push({
                        row,
                        videoId,
                        title,
                        channel,
                        durationSec: this._parseDuration(durationText),
                        durationKnown: /^\d+(?::\d{1,2}){1,2}$/.test(durationText),
                        watchedPct,
                        watchedState: this._watchedState(watchedPct),
                        publishedAt,
                        ageDays
                    });
                });
                return rows;
            },

            _matches(entry, filters) {
                if (filters.watched != null && entry.watchedPct < filters.watched) return false;
                if (filters.watchedState && filters.watchedState !== 'any' && entry.watchedState !== filters.watchedState) return false;
                if (filters.ageDays != null && (entry.ageDays == null || entry.ageDays < filters.ageDays)) return false;
                if (filters.durationMin != null && (!entry.durationKnown || entry.durationSec < filters.durationMin)) return false;
                if (filters.durationMax != null && (!entry.durationKnown || entry.durationSec > filters.durationMax)) return false;
                if (filters.channel && !entry.channel.toLowerCase().includes(filters.channel)) return false;
                if (filters.title && !entry.title.toLowerCase().includes(filters.title)) return false;
                return true;
            },

            _readFilters() {
                const watchedRaw = this._panel?.querySelector('.ytkit-wlwb-watched')?.value ?? '';
                const watched = watchedRaw === '' ? null : Math.max(0, Math.min(100, parseFloat(watchedRaw)));
                const ageRaw = this._panel?.querySelector('.ytkit-wlwb-age')?.value ?? '';
                const durationMinRaw = this._panel?.querySelector('.ytkit-wlwb-duration-min')?.value ?? '';
                const durationMaxRaw = this._panel?.querySelector('.ytkit-wlwb-duration-max')?.value ?? '';
                const ageDays = ageRaw === '' ? null : Math.max(0, parseFloat(ageRaw));
                const durationMin = durationMinRaw === '' ? null : Math.max(0, parseFloat(durationMinRaw) * 60);
                const durationMax = durationMaxRaw === '' ? null : Math.max(0, parseFloat(durationMaxRaw) * 60);
                return {
                    watched: Number.isFinite(watched) ? watched : null,
                    watchedState: this._panel?.querySelector('.ytkit-wlwb-watched-state')?.value || 'any',
                    ageDays: Number.isFinite(ageDays) ? ageDays : null,
                    durationMin: Number.isFinite(durationMin) ? durationMin : null,
                    durationMax: Number.isFinite(durationMax) ? durationMax : null,
                    channel: (this._panel?.querySelector('.ytkit-wlwb-channel')?.value || '').trim().toLowerCase(),
                    title: (this._panel?.querySelector('.ytkit-wlwb-title')?.value || '').trim().toLowerCase()
                };
            },

            _refreshPreview() {
                if (!this._panel || !doc) return;
                const filters = this._readFilters();
                const sortMode = this._panel.querySelector('.ytkit-wlwb-sort')?.value || 'playlist';
                const loadedEntries = this._scanRows();
                const entries = loadedEntries.filter(e => this._matches(e, filters));
                if (sortMode === 'duration-asc') entries.sort((a, b) => a.durationSec - b.durationSec);
                else if (sortMode === 'duration-desc') entries.sort((a, b) => b.durationSec - a.durationSec);
                else if (sortMode === 'title') entries.sort((a, b) => a.title.localeCompare(b.title));
                const list = this._panel.querySelector('.ytkit-wlwb-list');
                list.replaceChildren();
                if (!entries.length) {
                    const empty = doc.createElement('div');
                    empty.className = 'ytkit-wlwb-empty';
                    empty.setAttribute('role', 'status');
                    empty.setAttribute('aria-labelledby', 'ytkit-wlwb-empty-title');
                    const title = doc.createElement('strong');
                    title.id = 'ytkit-wlwb-empty-title';
                    title.textContent = t('wlwbEmptyTitle', 'No videos in this view');
                    const copy = doc.createElement('span');
                    copy.textContent = t('wlwbEmptyCopy', 'Clear a filter or scroll Watch Later to load more videos.');
                    empty.append(title, copy);
                    list.appendChild(empty);
                }
                entries.forEach((e) => {
                    const rowEl = doc.createElement('div');
                    rowEl.className = 'ytkit-wlwb-row';
                    const label = doc.createElement('span');
                    label.textContent = e.title;
                    // One pass with a function replacement: a title holding
                    // "$&" or "{channel}" is inserted as written.
                    const rowValues = { title: e.title, channel: e.channel, percent: e.watchedPct.toFixed(0) };
                    label.title = t('wlwbRowTitleTpl', '{title} by {channel} ({percent}% watched)')
                        .replace(/\{(title|channel|percent)\}/g, (_match, key) => String(rowValues[key]));
                    const meta = doc.createElement('span');
                    meta.className = 'ytkit-wlwb-meta';
                    const duration = e.durationKnown ? this._formatDuration(e.durationSec) : t('wlwbUnknownDuration', 'duration ?');
                    const age = e.ageDays == null
                        ? t('wlwbUnknownAge', 'age ?')
                        : t('wlwbAgeDaysTpl', '{days}d').replace('{days}', String(Math.floor(e.ageDays)));
                    meta.textContent = t('wlwbRowMetaTpl', '{percent}% · {duration} · {age}')
                        .replace('{percent}', e.watchedPct.toFixed(0))
                        .replace('{duration}', duration)
                        .replace('{age}', age);
                    rowEl.appendChild(label);
                    rowEl.appendChild(meta);
                    list.appendChild(rowEl);
                });
                const status = this._panel.querySelector('.ytkit-wlwb-status');
                const unknownAge = filters.ageDays != null
                    ? loadedEntries.filter(e => e.ageDays == null).length
                    : 0;
                if (filters.ageDays != null) this._hydrateAges(loadedEntries);
                const unknownAgeNote = unknownAge > 0
                    ? ` ${tCount(unknownAge, 'wlwbAgeUnavailableTpl',
                        '{count} loaded row has no readable upload age and is excluded from age filtering.',
                        '{count} loaded rows have no readable upload age and are excluded from age filtering.')
                        .replace('{count}', String(unknownAge))}`
                    : '';
                const ageLoadingNote = filters.ageDays != null && this._ageHydrating
                    ? ` ${t('wlwbAgeLoading', 'Loading upload dates…')}`
                    : '';
                status.textContent = t('wlwbStatusTpl', `${entries.length} of ${loadedEntries.length} loaded videos match. Scroll the playlist to load more rows before running.`)
                    .replace('{matched}', String(entries.length))
                    .replace('{loaded}', String(loadedEntries.length)) + unknownAgeNote + ageLoadingNote;
                this._matched = entries;
                this._renderRecovery();
            },

            _formatDuration(seconds) {
                return formatDuration(seconds, { style: 'digital' });
            },

            _download(name, text, mime) {
                if (!doc) return;
                const blob = new Blob([text], { type: mime });
                const url = URL.createObjectURL(blob);
                const a = doc.createElement('a');
                a.href = url;
                a.download = name;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
            },
            _csvEscape(value) {
                // Shared writer — see core/csv.js. Quoting alone does NOT stop
                // a spreadsheet evaluating a leading `=`/`+`/`-`/`@`.
                if (typeof csvCell === 'function') return csvCell(value);
                const s = String(value ?? '');
                const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
                return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
            },
            _exportScan(format) {
                const entries = this._scanRows().map(({ videoId, title, channel, durationSec, watchedPct, watchedState, ageDays, publishedAt }) => (
                    { videoId, title, channel, durationSec, watchedPct, watchedState, ageDays, publishedAt, url: `https://www.youtube.com/watch?v=${videoId}` }
                ));
                const stamp = new Date().toISOString().slice(0, 10);
                if (format === 'csv') {
                    const head = 'videoId,title,channel,durationSec,watchedPct,watchedState,ageDays,publishedAt,url';
                    const body = entries.map(e => [e.videoId, e.title, e.channel, e.durationSec, e.watchedPct, e.watchedState, e.ageDays == null ? '' : e.ageDays.toFixed(1), e.publishedAt || '', e.url].map(v => this._csvEscape(v)).join(','));
                    this._download(`watch-later-${stamp}.csv`, [head, ...body].join('\n'), 'text/csv');
                } else {
                    this._download(`watch-later-${stamp}.json`, JSON.stringify({ exportVersion: 2, exportedAt: Date.now(), entries }, null, 2), 'application/json');
                }
                showToast(t('wlwbExportedToastTpl', `Exported ${entries.length} loaded Watch Later entries`)
                    .replace('{count}', String(entries.length)), '#22c55e', { duration: 3 });
            },
            _exportRemovalLog() {
                const log = storageReadJSON(this._LOG_KEY, []);
                if (!log.length) { showToast(t('wlwbLogEmpty', 'Removal log is empty'), '#f59e0b', { duration: 3, tone: 'warning' }); return; }
                this._download(`watch-later-removed-${new Date().toISOString().slice(0, 10)}.json`,
                    JSON.stringify({ exportVersion: 1, entries: log }, null, 2), 'application/json');
            },
            _appendLog(entries) {
                if (!entries.length) return null;
                const log = storageReadJSON(this._LOG_KEY, []);
                const current = Array.isArray(log) ? log : [];
                const sessionId = `${Date.now()}-${++this._sessionSequence}`;
                const removedAt = Date.now();
                const records = entries.map(({ videoId, title, channel }, index) => ({
                    id: `${sessionId}-${index + 1}`,
                    sessionId,
                    videoId,
                    title,
                    channel,
                    removedAt,
                    restoredAt: null,
                    url: `https://www.youtube.com/watch?v=${videoId}`
                }));
                storageWriteJSON(this._LOG_KEY, [...current, ...records].slice(-500));
                this._lastSessionId = sessionId;
                return sessionId;
            },

            _readRemovalLog() {
                const log = storageReadJSON(this._LOG_KEY, []);
                return Array.isArray(log) ? log : [];
            },

            _recoverableLog() {
                return this._readRemovalLog()
                    .filter(entry => entry?.videoId && !entry.restoredAt)
                    .sort((a, b) => (Number(b.removedAt) || 0) - (Number(a.removedAt) || 0));
            },

            _latestSessionId() {
                return this._recoverableLog().find(entry => entry.sessionId)?.sessionId || null;
            },

            _updateRemovalLogEntry(entry, update) {
                const log = this._readRemovalLog();
                const index = log.findIndex(candidate => (
                    (entry.id && candidate.id === entry.id)
                    || (candidate.videoId === entry.videoId && candidate.removedAt === entry.removedAt)
                ));
                if (index < 0) return false;
                log[index] = { ...log[index], ...update };
                storageWriteJSON(this._LOG_KEY, log.slice(-500));
                return true;
            },

            _renderRecovery() {
                if (!this._panel || !doc) return;
                const status = this._panel.querySelector('.ytkit-wlwb-recovery-status');
                const list = this._panel.querySelector('.ytkit-wlwb-recovery-list');
                if (!status || !list) return;
                const entries = this._recoverableLog().slice(0, this._UNDO_BATCH_LIMIT);
                status.textContent = entries.length
                    ? tCount(entries.length, 'wlwbRecoveryStatusTpl',
                        '{count} removed video is available to restore.',
                        '{count} removed videos are available to restore.')
                        .replace('{count}', String(entries.length))
                    : t('wlwbRecoveryEmpty', 'No removed videos are waiting for recovery.');
                if (this._undoAllBtn) {
                    this._undoAllBtn.disabled = !entries.length || this._undoRunning;
                    this._undoAllBtn.textContent = t('wlwbUndoAll', 'Undo all');
                }
                list.replaceChildren();
                entries.forEach((entry) => {
                    const row = doc.createElement('div');
                    row.className = 'ytkit-wlwb-recovery-row';
                    const label = doc.createElement('span');
                    label.textContent = entry.title || entry.videoId;
                    label.title = entry.channel ? `${entry.title || entry.videoId} by ${entry.channel}` : entry.videoId;
                    const undo = doc.createElement('button');
                    undo.type = 'button';
                    undo.textContent = t('wlwbUndoItem', 'Undo');
                    undo.addEventListener('click', async () => {
                        undo.disabled = true;
                        await this._restoreEntry(entry);
                        this._renderRecovery();
                    });
                    row.appendChild(label);
                    row.appendChild(undo);
                    list.appendChild(row);
                });
            },

            _openDropdown() {
                if (!doc) return null;
                const dropdown = doc.querySelector('ytd-popup-container tp-yt-iron-dropdown');
                if (!dropdown) return null;
                const hidden = dropdown.getAttribute('aria-hidden') === 'true'
                    || dropdown.style.display === 'none'
                    || !dropdown.getClientRects().length;
                return hidden ? null : dropdown;
            },
            async _waitFor(predicate, timeoutMs, stepMs = 40) {
                const deadline = Date.now() + timeoutMs;
                for (;;) {
                    let ok = false;
                    try { ok = !!predicate(); } catch (_) {
                        // reason: DOM can be swapped mid-poll; retry until the deadline
                    }
                    if (ok) return true;
                    if (Date.now() >= deadline) return false;
                    await new Promise(r => setTimeout(r, stepMs));
                }
            },
            // Returns true when the item demonstrably removes THIS row's video,
            // false when it demonstrably removes another one, and null when the
            // endpoint is unreadable (the isolated world usually cannot read
            // Polymer .data, which is why the text fallback exists at all).
            _menuItemOwnership(node, videoId) {
                const host = node.matches?.('ytd-menu-service-item-renderer') ? node : node.closest?.('ytd-menu-service-item-renderer');
                const actions = host?.data?.serviceEndpoint?.playlistEditEndpoint?.actions;
                if (!Array.isArray(actions)) return null;
                const removal = actions.find(a => String(a?.action || '').startsWith('ACTION_REMOVE'));
                if (!removal) return null;
                const target = removal.removedVideoId || removal.setVideoId || '';
                if (!target) return null;
                return target === videoId;
            },

            _innertubeConfig() {
                const apiKey = TranscriptService?._getInnertubeApiKey?.() || '';
                const clientVersion = TranscriptService?._getClientVersion?.() || '2.20260401.00.00';
                if (!/^[a-zA-Z0-9_-]{10,}$/.test(apiKey)) throw new Error('YouTube session configuration is unavailable');
                return { apiKey, clientVersion };
            },

            async _editWatchLater(videoId, action = 'ACTION_ADD') {
                if (!/^[a-zA-Z0-9_-]{6,}$/.test(String(videoId || ''))) throw new Error('Invalid video id');
                if (action !== 'ACTION_ADD' && action !== 'ACTION_REMOVE') throw new Error('Unsupported Watch Later action');
                const { apiKey, clientVersion } = this._innertubeConfig();
                const endpointAction = action === 'ACTION_ADD'
                    ? { action, addedVideoId: videoId }
                    : { action, removedVideoId: videoId };
                const body = JSON.stringify({
                    context: { client: { clientName: 'WEB', clientVersion } },
                    playlistId: 'WL',
                    actions: [endpointAction]
                });
                const url = 'https://www.youtube.com/youtubei/v1/browse/edit_playlist' + '?'
                    + 'key=' + encodeURIComponent(apiKey);
                if (typeof extensionFetchJson === 'function'
                    && typeof hasExtensionContext === 'function'
                    && hasExtensionContext()) {
                    const { data } = await extensionFetchJson({
                        method: 'POST',
                        url,
                        headers: { 'Content-Type': 'application/json' },
                        data: body,
                        timeout: 10000
                    });
                    return data;
                }
                if (typeof fetch !== 'function') throw new Error('Watch Later restore is unavailable in this browser context');
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body
                });
                if (!response.ok) throw new Error(`YouTube returned HTTP ${response.status}`);
                return response.json();
            },

            async _restoreEntry(entry, { silent = false } = {}) {
                if (!entry?.videoId || entry.restoredAt) return false;
                try {
                    await this._editWatchLater(entry.videoId, 'ACTION_ADD');
                    this._updateRemovalLogEntry(entry, { restoredAt: Date.now(), restoreError: null });
                    if (!silent) {
                        showToast(t('wlwbRestoredItemTpl', 'Restored {title} to Watch Later')
                            .replace('{title}', () => entry.title || entry.videoId), '#22c55e', { duration: 4 });
                    }
                    return true;
                } catch (error) {
                    this._updateRemovalLogEntry(entry, {
                        restoreError: String(error?.message || 'Restore failed').slice(0, 180)
                    });
                    if (!silent) {
                        showToast(t('wlwbRestoreFailedTpl', 'Could not restore {title}: {error}')
                            .replace('{error}', () => describeFailureCause(error))
                            .replace('{title}', () => entry.title || entry.videoId), '#f59e0b', {
                                duration: 6,
                                tone: 'warning'
                            });
                    }
                    return false;
                }
            },

            async _undoSession(sessionId = null) {
                if (this._undoRunning) return 0;
                const targetSession = sessionId || this._lastSessionId || this._latestSessionId();
                const entries = this._recoverableLog()
                    .filter(entry => !targetSession || entry.sessionId === targetSession)
                    .slice(0, this._UNDO_BATCH_LIMIT);
                if (!entries.length) {
                    showToast(t('wlwbNothingToUndo', 'No removed Watch Later videos are waiting for Undo.'), '#f59e0b', {
                        duration: 3,
                        tone: 'warning'
                    });
                    return 0;
                }
                this._undoRunning = true;
                let restored = 0;
                try {
                    for (const entry of entries) {
                        if (await this._restoreEntry(entry, { silent: true })) restored++;
                    }
                } finally {
                    this._undoRunning = false;
                }
                this._renderRecovery();
                showToast(tCount(entries.length, 'wlwbRestoredBatchTpl',
                    'Restored {restored} of {total} removed video to Watch Later.',
                    'Restored {restored} of {total} removed videos to Watch Later.')
                    .replace('{restored}', String(restored))
                    .replace('{total}', String(entries.length)), restored === entries.length ? '#22c55e' : '#f59e0b', {
                        duration: 6,
                        tone: restored === entries.length ? 'success' : 'warning'
                    });
                return restored;
            },

            async _removeRow(entry) {
                if (!doc) return false;
                const menuBtn = entry.row.querySelector(PLAYLIST_ROW_MENU_BUTTON_SELECTOR);
                if (!menuBtn) return false;
                // One shared dropdown serves every row. Close whatever is open
                // before asking for this row's menu, then wait for it to
                // actually appear instead of guessing at a fixed delay.
                if (this._openDropdown()) {
                    doc.body.click();
                    await this._waitFor(() => !this._openDropdown(), 800);
                }
                menuBtn.click();
                const opened = await this._waitFor(
                    () => this._openDropdown()?.querySelector(PLAYLIST_MENU_ITEM_SELECTOR),
                    1500
                );
                if (!opened) { doc.body.click(); return false; }
                const dropdown = this._openDropdown();
                const items = [...(dropdown?.querySelectorAll(PLAYLIST_MENU_ITEM_SELECTOR) || [])];
                // Prefer the structural playlistEditEndpoint match — the
                // "Remove from" text test is English-only and made removal a
                // silent no-op on the 10 non-English locales.
                const owned = items.find(n => this._menuItemOwnership(n, entry.videoId) === true);
                const structural = owned || items.find(n => {
                    const host = n.matches?.('ytd-menu-service-item-renderer') ? n : n.closest?.('ytd-menu-service-item-renderer');
                    const actions = host?.data?.serviceEndpoint?.playlistEditEndpoint?.actions;
                    return Array.isArray(actions) && actions.some(a => String(a?.action || '').startsWith('ACTION_REMOVE'));
                });
                // A readable endpoint that names a different video means the
                // dropdown still holds the previous row: bail rather than
                // remove someone else's entry and count it as a success.
                if (structural && !owned && this._menuItemOwnership(structural, entry.videoId) === false) {
                    doc.body.click();
                    return false;
                }
                const removeItem = structural || items.find(n => /remove from/i.test(n.textContent || ''));
                if (!removeItem) { doc.body.click(); return false; }
                removeItem.click();
                await new Promise(r => setTimeout(r, this._PACE_MS));
                return true;
            },
            async _runRemoval(runBtn) {
                if (this._running) return;
                const matched = this._matched || [];
                if (!matched.length) { showToast(t('wlwbNoMatches', 'No matching rows to remove'), '#f59e0b', { duration: 3, tone: 'warning' }); return; }
                const batch = matched.slice(0, this._BATCH_LIMIT);
                this._running = true;
                runBtn.disabled = true;
                const removed = [];
                let sessionId = null;
                try {
                    for (let i = 0; i < batch.length; i++) {
                        if (!this._isWatchLater() || !this._panel?.isConnected) break;
                        runBtn.textContent = t('wlwbRemovingTpl', `Removing ${i + 1} / ${batch.length}…`)
                            .replace('{current}', String(i + 1))
                            .replace('{total}', String(batch.length));
                        if (!batch[i].row.isConnected) continue;
                        const ok = await this._removeRow(batch[i]);
                        if (ok) removed.push(batch[i]);
                    }
                } finally {
                    sessionId = this._appendLog(removed);
                    // A throw mid-run must not strand the button disabled for
                    // the rest of the session.
                    this._running = false;
                    runBtn.disabled = false;
                    runBtn.textContent = t('wlwbRemoveMatchedTpl', `Remove matched (max ${this._BATCH_LIMIT}/run)`)
                        .replace('{limit}', String(this._BATCH_LIMIT));
                }
                const remaining = matched.length - batch.length;
                const remainingNote = remaining > 0
                    ? ` ${t('wlwbRemovedRemainingTpl', `${remaining} still match, so run it again`).replace('{count}', String(remaining))}`
                    : '';
                const toastOptions = { duration: 8 };
                if (sessionId) {
                    toastOptions.action = {
                        text: removed.length === 1 ? t('wlwbUndoItem', 'Undo') : t('wlwbUndoAll', 'Undo all'),
                        onClick: () => this._undoSession(sessionId)
                    };
                }
                showToast(tCount(removed.length, 'wlwbRemovedToastTpl',
                    'Removed {count} video{remaining}. Recovery list is in the removal log.',
                    'Removed {count} videos{remaining}. Recovery list is in the removal log.')
                    .replace('{count}', String(removed.length))
                    .replace('{remaining}', remainingNote), '#22c55e', toastOptions);
                this._refreshPreview();
            },

            _togglePanel() {
                if (!doc) return;
                if (this._panel) {
                    this._panel.remove();
                    this._panel = null;
                    this._undoAllBtn = null;
                    return;
                }
                const panel = doc.createElement('div');
                panel.className = 'ytkit-wlwb-panel';
                panel.setAttribute('role', 'dialog');
                panel.setAttribute('aria-label', t('wlwbPanelAria', 'Watch Later workbench'));

                const header = doc.createElement('div');
                header.className = 'ytkit-wlwb-header';
                const heading = doc.createElement('span');
                heading.textContent = t('feature_watchLaterWorkbench_name', 'Watch Later Workbench');
                const close = doc.createElement('button');
                close.type = 'button';
                close.textContent = '✕';
                close.setAttribute('aria-label', t('wlwbCloseAria', 'Close workbench'));
                close.addEventListener('click', () => this._togglePanel());
                header.appendChild(heading);
                header.appendChild(close);

                const controls = doc.createElement('div');
                controls.className = 'ytkit-wlwb-controls';
                const mkInput = (cls, type, placeholder, aria, value = '') => {
                    const input = doc.createElement('input');
                    input.className = cls;
                    input.type = type;
                    input.placeholder = placeholder;
                    input.setAttribute('aria-label', aria);
                    input.value = value;
                    input.addEventListener('input', () => this._refreshPreview());
                    controls.appendChild(input);
                    return input;
                };
                mkInput('ytkit-wlwb-watched', 'number', t('wlwbWatchedPlaceholder', 'Watched ≥ % (e.g. 90)'), t('wlwbWatchedAria', 'Minimum watched percent filter'));
                const watchedState = doc.createElement('select');
                watchedState.className = 'ytkit-wlwb-watched-state';
                watchedState.setAttribute('aria-label', t('wlwbWatchedStateAria', 'Watched state filter'));
                [
                    ['any', t('wlwbStateAny', 'Any watched state')],
                    ['unwatched', t('wlwbStateUnwatched', 'Unwatched')],
                    ['in-progress', t('wlwbStateInProgress', 'In progress')],
                    ['watched', t('wlwbStateWatched', 'Watched (90%+)')]
                ].forEach(([value, label]) => {
                    const option = doc.createElement('option');
                    option.value = value;
                    option.textContent = label;
                    watchedState.appendChild(option);
                });
                watchedState.addEventListener('change', () => this._refreshPreview());
                controls.appendChild(watchedState);
                mkInput('ytkit-wlwb-age', 'number', t('wlwbAgePlaceholder', 'Older than days…'), t('wlwbAgeAria', 'Minimum video age in days'));
                mkInput('ytkit-wlwb-duration-min', 'number', t('wlwbDurationMinPlaceholder', 'Duration ≥ minutes…'), t('wlwbDurationMinAria', 'Minimum duration in minutes'));
                mkInput('ytkit-wlwb-duration-max', 'number', t('wlwbDurationMaxPlaceholder', 'Duration ≤ minutes…'), t('wlwbDurationMaxAria', 'Maximum duration in minutes'));
                mkInput('ytkit-wlwb-channel', 'text', t('wlwbChannelPlaceholder', 'Channel contains…'), t('wlwbChannelAria', 'Channel name filter'));
                mkInput('ytkit-wlwb-title', 'text', t('wlwbTitlePlaceholder', 'Title contains…'), t('wlwbTitleAria', 'Title filter'));
                const sort = doc.createElement('select');
                sort.className = 'ytkit-wlwb-sort';
                sort.setAttribute('aria-label', t('wlwbSortAria', 'Preview sort order'));
                [['playlist', t('wlwbSortPlaylist', 'Playlist order')], ['duration-asc', t('wlwbSortShortest', 'Shortest first')], ['duration-desc', t('wlwbSortLongest', 'Longest first')], ['title', t('wlwbSortTitle', 'Title A to Z')]]
                    .forEach(([value, label]) => {
                        const opt = doc.createElement('option');
                        opt.value = value; opt.textContent = label;
                        sort.appendChild(opt);
                    });
                sort.addEventListener('change', () => this._refreshPreview());
                controls.appendChild(sort);

                const status = doc.createElement('div');
                status.className = 'ytkit-wlwb-status';
                status.setAttribute('role', 'status');
                status.setAttribute('aria-live', 'polite');
                const list = doc.createElement('div');
                list.className = 'ytkit-wlwb-list';

                const actions = doc.createElement('div');
                actions.className = 'ytkit-wlwb-actions';
                const mkAction = (label, onClick) => {
                    const b = doc.createElement('button');
                    b.type = 'button';
                    b.textContent = label;
                    b.addEventListener('click', onClick);
                    actions.appendChild(b);
                    return b;
                };
                const runBtn = mkAction(
                    t('wlwbRemoveMatchedTpl', `Remove matched (max ${this._BATCH_LIMIT}/run)`)
                        .replace('{limit}', String(this._BATCH_LIMIT)),
                    () => this._runRemoval(runBtn)
                );
                mkAction(t('wlwbExportCsv', 'Export CSV'), () => this._exportScan('csv'));
                mkAction(t('wlwbExportJson', 'Export JSON'), () => this._exportScan('json'));
                mkAction(t('wlwbRemovalLogBtn', 'Removal log'), () => this._exportRemovalLog());

                panel.appendChild(header);
                panel.appendChild(controls);
                panel.appendChild(status);
                panel.appendChild(list);

                const recovery = doc.createElement('div');
                recovery.className = 'ytkit-wlwb-recovery';
                const recoveryHeader = doc.createElement('div');
                recoveryHeader.className = 'ytkit-wlwb-recovery-header';
                const recoveryTitle = doc.createElement('span');
                recoveryTitle.textContent = t('wlwbRecoveryTitle', 'Undo recovery');
                const recoveryStatus = doc.createElement('span');
                recoveryStatus.className = 'ytkit-wlwb-recovery-status';
                recoveryHeader.appendChild(recoveryTitle);
                recoveryHeader.appendChild(recoveryStatus);
                const recoveryList = doc.createElement('div');
                recoveryList.className = 'ytkit-wlwb-recovery-list';
                recovery.appendChild(recoveryHeader);
                recovery.appendChild(recoveryList);

                panel.appendChild(actions);
                panel.appendChild(recovery);
                panel.addEventListener('keydown', (event) => {
                    if (event.key === 'Escape') {
                        event.stopPropagation();
                        this._togglePanel();
                        this._btn?.focus?.({ preventScroll: true });
                    }
                });
                doc.body.appendChild(panel);
                this._panel = panel;
                this._undoAllBtn = mkAction(t('wlwbUndoAll', 'Undo all'), () => this._undoSession());
                this._undoAllBtn.classList.add('ytkit-wlwb-undo-all');
                close.focus({ preventScroll: true });
                this._refreshPreview();
            },

            _injectButton() {
                if (!this._isWatchLater() || !doc) return;
                if (doc.getElementById('ytkit-wl-workbench')) return;
                const host = findPlaylistPageActionsHost();
                if (!host) return;
                const btn = doc.createElement('button');
                btn.id = 'ytkit-wl-workbench';
                btn.type = 'button';
                btn.className = 'ytkit-wlwb-open';
                btn.textContent = t('wlwbOpenBtn', 'Workbench');
                btn.setAttribute('aria-label', t('wlwbOpenAria', 'Open the Watch Later workbench'));
                btn.addEventListener('click', () => this._togglePanel());
                host.appendChild(btn);
                this._btn = btn;
            },

            init() {
                // Theme-var driven (dark fallbacks) so the workbench follows
                // light YouTube like the native playlist controls beside it,
                // with logical inline properties for RTL locales.
                this._styleEl = injectStyle(`
                    .ytkit-wlwb-open { margin-inline-start: 8px; padding: 8px 14px; background: var(--yt-spec-badge-chip-background, #1f2430); color: var(--yt-spec-text-primary, #dbeafe); border: 1px solid var(--yt-spec-10-percent-layer, #334155); border-radius: 6px; font: 600 13px/1 system-ui; cursor: pointer; }
                    .ytkit-wlwb-open:hover { background: var(--yt-spec-10-percent-layer, #334155); color: var(--yt-spec-text-primary, #fff); }
                    .ytkit-wlwb-panel { position: fixed; inset-inline-end: 18px; bottom: 18px; z-index: 9999; width: min(400px, calc(100vw - 32px)); max-height: 70vh; display: flex; flex-direction: column; border: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.14)); border-radius: 12px; background: var(--yt-spec-menu-background, rgba(18, 18, 22, 0.97)); color: var(--yt-spec-text-primary, #fff); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); overflow: hidden; box-sizing: border-box; }
                    .ytkit-wlwb-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1)); font-size: 13px; font-weight: 600; }
                    .ytkit-wlwb-header button { border: none; background: transparent; color: var(--yt-spec-text-secondary, rgba(255, 255, 255, 0.7)); cursor: pointer; font-size: 14px; }
                    .ytkit-wlwb-controls { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 10px 12px; }
                    .ytkit-wlwb-controls input, .ytkit-wlwb-controls select { padding: 6px 8px; border: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16)); border-radius: 6px; background: var(--yt-spec-badge-chip-background, rgba(255, 255, 255, 0.06)); color: var(--yt-spec-text-primary, #fff); font-size: 12px; }
                    .ytkit-wlwb-status { padding: 0 12px 6px; font-size: 11.5px; color: var(--yt-spec-text-secondary, rgba(255, 255, 255, 0.65)); }
                    .ytkit-wlwb-list { flex: 1; overflow-y: auto; padding: 4px 0; min-height: 60px; }
                    .ytkit-wlwb-empty { display: flex; flex-direction: column; gap: 4px; margin: 6px 12px 10px; padding: 12px; border: 1px dashed var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16)); border-radius: 8px; background: var(--yt-spec-badge-chip-background, rgba(255, 255, 255, 0.04)); }
                    .ytkit-wlwb-empty strong { color: var(--yt-spec-text-primary, #fff); font-size: 12.5px; }
                    .ytkit-wlwb-empty span { color: var(--yt-spec-text-secondary, rgba(255, 255, 255, 0.65)); font-size: 11.5px; line-height: 1.4; }
                    .ytkit-wlwb-row { display: flex; justify-content: space-between; gap: 8px; padding: 4px 12px; font-size: 12px; }
                    .ytkit-wlwb-row span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                    .ytkit-wlwb-meta { color: var(--yt-spec-text-secondary, rgba(255, 255, 255, 0.55)); }
                    .ytkit-wlwb-recovery { border-top: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1)); max-height: 180px; overflow-y: auto; padding: 8px 12px; }
                    .ytkit-wlwb-recovery-header { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; font-size: 11px; font-weight: 600; }
                    .ytkit-wlwb-recovery-status { color: var(--yt-spec-text-secondary, rgba(255, 255, 255, 0.58)); font-weight: 400; text-align: end; }
                    .ytkit-wlwb-recovery-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 3px 0; font-size: 11.5px; }
                    .ytkit-wlwb-recovery-row span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                    .ytkit-wlwb-recovery-row button { flex: none; border: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16)); border-radius: 6px; background: transparent; color: var(--yt-spec-text-primary, #fff); font-size: 11px; padding: 3px 7px; cursor: pointer; }
                    .ytkit-wlwb-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 12px; border-top: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1)); }
                    .ytkit-wlwb-actions button { border: 1px solid var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16)); border-radius: 6px; background: transparent; color: var(--yt-spec-text-primary, #fff); font-size: 11.5px; padding: 5px 9px; cursor: pointer; }
                    .ytkit-wlwb-actions button:hover:not(:disabled) { border-color: rgba(255, 143, 64, 0.7); }
                    .ytkit-wlwb-actions button:disabled { opacity: 0.6; cursor: progress; }
                    .ytkit-wlwb-panel button:focus-visible, .ytkit-wlwb-panel input:focus-visible, .ytkit-wlwb-panel select:focus-visible, .ytkit-wlwb-open:focus-visible { outline: 2px solid var(--yt-spec-call-to-action, #ff8f40); outline-offset: 2px; }
                    html:not([dark]) .ytkit-wlwb-recovery-row { color: var(--yt-spec-text-primary, #1f2937); }
                    html:not([dark]) .ytkit-wlwb-recovery-status { color: var(--yt-spec-text-secondary, #4b5563); }
                    html:not([dark]) .ytkit-wlwb-recovery-row button { color: var(--yt-spec-text-primary, #1f2937); }
                    @media (forced-colors: active) { .ytkit-wlwb-panel, .ytkit-wlwb-open { border: 1px solid ButtonText; } }
                `, this.id, true);
                this._navRule = () => {
                    clearTimeout(this._injectTimer);
                    this._injectTimer = setTimeout(() => { this._injectTimer = null; this._injectButton(); }, 1500);
                };
                addNavigateRule('watchLaterWorkbench', this._navRule);
                this._navRule();
            },
            destroy() {
                clearTimeout(this._injectTimer); this._injectTimer = null;
                removeNavigateRule('watchLaterWorkbench');
                this._btn?.remove(); this._btn = null;
                this._panel?.remove(); this._panel = null;
                this._styleEl?.remove(); this._styleEl = null;
                this._navRule = null;
                this._matched = null;
                this._undoAllBtn = null;
                this._lastSessionId = null;
                this._ageHydrationToken++;
                this._ageHydrating = false;
                this._ageCache = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.watchLater = Object.freeze({
        createWatchLaterCleanupFeature,
        createWatchLaterWorkbenchFeature
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            createWatchLaterCleanupFeature,
            createWatchLaterWorkbenchFeature
        };
    }
})();
