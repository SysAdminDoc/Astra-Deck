(() => {
    'use strict';

    // extension/features/spaced-review/index.js
    //
    // Study / Work Export: bookmarks and watch time as Markdown or CSV, and the
    // transcripts of up to 20 videos on the page.

    function createSpacedReviewFeature({
        t, tCount, PageTypes, appState, isWatchPagePath, getVideoId, VIDEO_ID_PATTERN,
        PLAYLIST_PAGE_ROW_SELECTOR, StorageManager, storageReadJSON, TranscriptService, csvCell,
        formatDuration, handleFileExport, addNavigateRule, removeNavigateRule, showToast,
        DebugManager
    }) {
        return {
            id: 'researchSpacedReview',
            name: t('feature_researchSpacedReview_name', 'Study / Work Export'),
            description: t('feature_researchSpacedReview_desc', 'Exports your timestamp bookmarks and watch time as Markdown or CSV. It can also collect the transcripts of up to 20 videos on the page.'),
            group: 'Research',
            icon: 'graduation-cap',
            pages: [PageTypes.WATCH, PageTypes.PLAYLIST, PageTypes.CHANNEL],
            _btn: null,
            _navRule: null,
            _styleEl: null,
            _batchPanel: null,
            _batchRunning: false,
            _batchController: null,
            _BATCH_MAX: 20,
            _BATCH_RETRY_LIMIT: 0,

            _isSupportedPage() {
                const path = window.location?.pathname || '';
                return isWatchPagePath()
                    || path.startsWith('/playlist')
                    || /^\/(@|channel\/|c\/|user\/)/.test(path);
            },

            _ensureStyles() {
                if (this._styleEl || !document.head) return;
                this._styleEl = document.createElement('style');
                this._styleEl.textContent = `
                    .ytkit-local-ai-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;margin-left:6px;border-radius:8px;border:1px solid rgba(124,58,237,0.32);background:rgba(124,58,237,0.12);color:#e9d5ff;font:600 12px/1 'YouTube Sans',system-ui;cursor:pointer;}
                    .ytkit-local-ai-btn:hover{background:rgba(124,58,237,0.22);}
                    html:not([dark]) .ytkit-local-ai-btn{background:rgba(0,0,0,0.05);color:var(--yt-spec-text-primary,#0f0f0f);border-color:rgba(0,0,0,0.12);}
                    html:not([dark]) .ytkit-local-ai-btn:hover{background:rgba(0,0,0,0.1);}
                    .ytkit-study-work-export {
                        display: inline-flex !important;
                        gap: 6px !important;
                        margin-left: 8px !important;
                        vertical-align: middle !important;
                        flex-wrap: wrap !important;
                        align-items: center !important;
                    }
                    .ytkit-transcript-batch-panel {
                        margin: 10px 0 !important;
                        padding: 10px !important;
                        border: 1px solid rgba(255,255,255,0.14) !important;
                        border-radius: 6px !important;
                        background: rgba(15,23,42,0.82) !important;
                        color: rgba(255,255,255,0.92) !important;
                        font: 12px/1.45 Roboto, Arial, sans-serif !important;
                        max-width: 760px !important;
                    }
                    .ytkit-transcript-batch-panel[hidden] { display: none !important; }
                    .ytkit-transcript-batch-head {
                        display: flex !important;
                        justify-content: space-between !important;
                        gap: 12px !important;
                        margin-bottom: 8px !important;
                    }
                    .ytkit-transcript-batch-title { font-weight: 700 !important; }
                    .ytkit-transcript-batch-summary { opacity: 0.76 !important; text-align: right !important; }
                    .ytkit-transcript-batch-list {
                        list-style: none !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        display: grid !important;
                        gap: 6px !important;
                        max-height: 300px !important;
                        overflow: auto !important;
                    }
                    .ytkit-transcript-batch-row {
                        display: grid !important;
                        grid-template-columns: minmax(0, 1fr) auto !important;
                        gap: 8px !important;
                        align-items: start !important;
                        padding: 6px 0 !important;
                        border-top: 1px solid rgba(255,255,255,0.08) !important;
                    }
                    .ytkit-transcript-batch-row:first-child { border-top: 0 !important; }
                    .ytkit-transcript-batch-video { min-width: 0 !important; }
                    .ytkit-transcript-batch-name {
                        display: block !important;
                        white-space: nowrap !important;
                        overflow: hidden !important;
                        text-overflow: ellipsis !important;
                        color: rgba(255,255,255,0.94) !important;
                    }
                    .ytkit-transcript-batch-meta { display: block !important; color: rgba(255,255,255,0.58) !important; }
                    .ytkit-transcript-batch-status {
                        min-width: 68px !important;
                        text-align: right !important;
                        font-weight: 700 !important;
                    }
                    .ytkit-transcript-batch-status[data-state="success"] { color: #22c55e !important; }
                    .ytkit-transcript-batch-status[data-state="failed"] { color: #f87171 !important; }
                    .ytkit-transcript-batch-status[data-state="running"] { color: #60a5fa !important; }
                    /* Light YouTube: the panel turns light too, or the darker status colors below sat on the dark panel. */
                    html:not([dark]) .ytkit-transcript-batch-panel {
                        background: #f8fafc !important;
                        color: #0f172a !important;
                        border-color: rgba(15,23,42,0.14) !important;
                    }
                    html:not([dark]) .ytkit-transcript-batch-row { border-top-color: rgba(15,23,42,0.08) !important; }
                    html:not([dark]) .ytkit-transcript-batch-name { color: #0f172a !important; }
                    html:not([dark]) .ytkit-transcript-batch-meta { color: #475569 !important; }
                    html:not([dark]) .ytkit-transcript-batch-status[data-state="success"] { color: #166534 !important; }
                    html:not([dark]) .ytkit-transcript-batch-status[data-state="failed"] { color: #b3261e !important; }
                    html:not([dark]) .ytkit-transcript-batch-status[data-state="running"] { color: #1d4ed8 !important; }
                `;
                document.head.appendChild(this._styleEl);
            },

            _readBookmarks() {
                try {
                    return StorageManager?.get?.('ytkit-bookmarks', {}) || storageReadJSON?.('ytkit-bookmarks', {}) || {};
                } catch (e) {
                    DebugManager.log('StudyWorkExport', `Bookmark read failed: ${e.message}`);
                    return {};
                }
            },

            _readWatchStats() {
                try {
                    return StorageManager?.get?.('ytkit-watch-time', { days: {}, total: 0 }) || { days: {}, total: 0 };
                } catch (e) {
                    DebugManager.log('StudyWorkExport', `Watch-time read failed: ${e.message}`);
                    return { days: {}, total: 0 };
                }
            },

            _csvEscape(value) {
                // Shared writer - see core/csv.js. Quoting alone does NOT
                // stop a spreadsheet evaluating a leading =, +, - or @.
                if (typeof csvCell === 'function') return csvCell(value);
                const s = String(value == null ? '' : value);
                const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
                if (/[",\r\n]/.test(safe)) return '"' + safe.replace(/"/g, '""') + '"';
                return safe;
            },

            _todayKey() {
                const now = new Date();
                return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            },

            _lastSevenDayKeys() {
                const keys = [];
                for (let i = 0; i < 7; i++) {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                }
                return keys;
            },

            _formatDuration(seconds) {
                return formatDuration(seconds, { style: 'narrow' });
            },

            _formatSavedAt(value) {
                const ms = Number(value) || 0;
                if (!ms || !Number.isFinite(ms)) return '';
                const d = new Date(ms);
                return Number.isNaN(d.getTime()) ? '' : d.toISOString();
            },

            _currentVideoTitle(videoId) {
                if (videoId && videoId === getVideoId()) {
                    const text = (
                        document.querySelector('ytd-watch-metadata h1, ytd-watch-metadata #title, h1.ytd-watch-metadata')?.textContent ||
                        document.title ||
                        ''
                    ).replace(/\s+-\s+YouTube\s*$/i, '').trim();
                    if (text) return text.slice(0, 180);
                }
                return '';
            },

            _collectBookmarkRows(bookmarkMap = this._readBookmarks()) {
                const rows = [];
                for (const [videoId, entries] of Object.entries(bookmarkMap || {})) {
                    if (!Array.isArray(entries) || !VIDEO_ID_PATTERN.test(videoId)) continue;
                    for (const entry of entries) {
                        const seconds = Math.max(0, Math.floor(Number(entry?.t ?? entry?.time ?? entry?.seconds) || 0));
                        const note = String(entry?.n ?? entry?.note ?? entry?.text ?? '').trim();
                        const title = String(entry?.title || entry?.videoTitle || this._currentVideoTitle(videoId) || '').trim();
                        rows.push({
                            videoId,
                            title,
                            seconds,
                            timeLabel: this._formatTime(seconds),
                            note,
                            savedAt: this._formatSavedAt(entry?.d ?? entry?.savedAt ?? entry?.createdAt),
                            link: `https://youtu.be/${videoId}?t=${seconds}`
                        });
                    }
                }
                return rows.sort((a, b) => (a.videoId.localeCompare(b.videoId) || a.seconds - b.seconds));
            },

            _collectStudyWorkData() {
                const stats = this._readWatchStats();
                const days = (stats.days && typeof stats.days === 'object') ? stats.days : {};
                const todayKey = this._todayKey();
                const wellbeingToday = appState?.settings?.dwWatchTimeToday;
                const wellbeingTodaySeconds = wellbeingToday?.date === todayKey ? Number(wellbeingToday.seconds) || 0 : 0;
                const todaySeconds = Math.max(Number(days[todayKey]) || 0, wellbeingTodaySeconds);
                const weekSeconds = this._lastSevenDayKeys().reduce((sum, key) => sum + (Number(days[key]) || 0), 0);
                const bookmarks = this._collectBookmarkRows();
                return {
                    exportedAt: new Date().toISOString(),
                    todayKey,
                    todaySeconds,
                    weekSeconds,
                    totalSeconds: Number(stats.total) || 0,
                    focusedMode: !!appState?.settings?.focusedMode,
                    digitalWellbeing: !!appState?.settings?.digitalWellbeing,
                    bookmarkCount: bookmarks.length,
                    videoCount: new Set(bookmarks.map(row => row.videoId)).size,
                    bookmarks
                };
            },

            _buildStudyMarkdown(data = this._collectStudyWorkData()) {
                const lines = [
                    '# Astra Deck Study / Work Export',
                    '',
                    `Generated: ${data.exportedAt}`,
                    '',
                    '## Summary',
                    `- Today (${data.todayKey}): ${this._formatDuration(data.todaySeconds)} (${Math.floor(data.todaySeconds)} seconds)`,
                    `- Last 7 days: ${this._formatDuration(data.weekSeconds)} (${Math.floor(data.weekSeconds)} seconds)`,
                    `- All time: ${this._formatDuration(data.totalSeconds)} (${Math.floor(data.totalSeconds)} seconds)`,
                    `- Focused Mode: ${data.focusedMode ? 'enabled' : 'disabled'}`,
                    `- Digital Wellbeing: ${data.digitalWellbeing ? 'enabled' : 'disabled'}`,
                    `- Timestamp bookmarks: ${data.bookmarkCount} across ${data.videoCount} videos`,
                    '',
                    '## Timestamp Bookmarks'
                ];
                if (!data.bookmarks.length) {
                    lines.push('', 'No timestamp bookmarks were saved at export time.');
                    return lines.join('\n');
                }
                const escMd = (s) => String(s || '')
                    .replace(/[\r\n]+/g, ' ')
                    .replace(/([\\`*_{}[\]()#+\-.!|<>])/g, '\\$1');
                let currentVideo = '';
                for (const row of data.bookmarks) {
                    if (row.videoId !== currentVideo) {
                        currentVideo = row.videoId;
                        lines.push('', `### ${row.title ? `${escMd(row.title)} (${row.videoId})` : row.videoId}`);
                    }
                    const suffix = row.savedAt ? ` - saved ${escMd(row.savedAt)}` : '';
                    lines.push(`- [${row.timeLabel}](${row.link}) - ${row.note ? escMd(row.note) : 'Saved moment'}${suffix}`);
                }
                return lines.join('\n');
            },

            _buildStudyCsv(data = this._collectStudyWorkData()) {
                const rows = [[
                    'row_type', 'exported_at', 'date', 'video_id', 'video_title',
                    'time_seconds', 'time_label', 'note', 'link', 'today_seconds',
                    'week_seconds', 'total_seconds', 'focused_mode', 'digital_wellbeing'
                ]];
                rows.push([
                    'summary', data.exportedAt, data.todayKey, '', '', '', '', '', '',
                    Math.floor(data.todaySeconds), Math.floor(data.weekSeconds), Math.floor(data.totalSeconds),
                    data.focusedMode ? 'enabled' : 'disabled',
                    data.digitalWellbeing ? 'enabled' : 'disabled'
                ]);
                for (const row of data.bookmarks) {
                    rows.push([
                        'bookmark', data.exportedAt, row.savedAt, row.videoId, row.title,
                        row.seconds, row.timeLabel, row.note, row.link, '', '', '',
                        data.focusedMode ? 'enabled' : 'disabled',
                        data.digitalWellbeing ? 'enabled' : 'disabled'
                    ]);
                }
                return rows.map(row => row.map(value => this._csvEscape(value)).join(',')).join('\r\n');
            },

            _extractVideoIdFromUrl(value) {
                const raw = String(value || '').trim();
                if (!raw) return '';
                try {
                    const url = new URL(raw, window.location.origin);
                    if (url.hostname === 'youtu.be' || url.hostname === 'www.youtu.be') {
                        const id = url.pathname.split('/').filter(Boolean)[0] || '';
                        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
                    }
                    const id = url.searchParams.get('v') || '';
                    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
                } catch (_) {
                    const match = raw.match(/[?&]v=([a-zA-Z0-9_-]{11})|youtu\.be\/([a-zA-Z0-9_-]{11})/);
                    return match ? (match[1] || match[2] || '') : '';
                }
            },

            _titleFromVideoLink(link, videoId) {
                const card = link?.closest?.('ytd-playlist-panel-video-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer');
                const candidates = [
                    card?.querySelector?.('#video-title'),
                    card?.querySelector?.('a#video-title'),
                    card?.querySelector?.('yt-formatted-string#video-title'),
                    card?.querySelector?.('h3'),
                    link
                ];
                for (const el of candidates) {
                    const text = (el?.getAttribute?.('title') || el?.getAttribute?.('aria-label') || el?.textContent || '').trim();
                    if (text) return text.replace(/\s+/g, ' ').slice(0, 180);
                }
                return this._currentVideoTitle(videoId) || videoId;
            },

            _contextFromVideoLink(link) {
                if (link?.closest?.(`ytd-playlist-panel-video-renderer, ${PLAYLIST_PAGE_ROW_SELECTOR}`)) return 'playlist';
                if (link?.closest?.('ytd-rich-grid-renderer, ytd-browse, ytd-grid-renderer')) return 'channel';
                if (link?.closest?.('ytd-compact-video-renderer')) return 'related';
                return isWatchPagePath() ? 'watch' : 'visible';
            },

            _isVisibleBatchLink(link) {
                const rect = link?.getBoundingClientRect?.();
                if (!rect) return true;
                const viewportH = window.innerHeight || document.documentElement?.clientHeight || 0;
                const viewportW = window.innerWidth || document.documentElement?.clientWidth || 0;
                return rect.width > 0
                    && rect.height > 0
                    && rect.bottom >= -160
                    && rect.right >= -80
                    && rect.top <= viewportH + 600
                    && rect.left <= viewportW + 160;
            },

            _collectVisibleTranscriptBatchItems() {
                const items = [];
                const seen = new Set();
                const addItem = (videoId, title, url, source) => {
                    if (!videoId || seen.has(videoId) || items.length >= this._BATCH_MAX) return;
                    seen.add(videoId);
                    items.push({
                        videoId,
                        title: String(title || videoId).trim().slice(0, 180) || videoId,
                        url: url || `https://www.youtube.com/watch?v=${videoId}`,
                        source: source || 'visible'
                    });
                };

                const currentVideoId = isWatchPagePath() ? getVideoId() : '';
                if (currentVideoId) {
                    addItem(
                        currentVideoId,
                        this._currentVideoTitle(currentVideoId) || document.title.replace(/\s+-\s+YouTube\s*$/i, ''),
                        `https://www.youtube.com/watch?v=${currentVideoId}`,
                        'current'
                    );
                }

                const links = Array.from(document.querySelectorAll('a[href*="/watch"], a[href*="youtu.be/"]'));
                for (const link of links) {
                    if (items.length >= this._BATCH_MAX) break;
                    if (!this._isVisibleBatchLink(link)) continue;
                    const href = link.href || link.getAttribute('href') || '';
                    const videoId = this._extractVideoIdFromUrl(href);
                    if (!videoId) continue;
                    addItem(
                        videoId,
                        this._titleFromVideoLink(link, videoId),
                        `https://www.youtube.com/watch?v=${videoId}`,
                        this._contextFromVideoLink(link)
                    );
                }

                return items;
            },

            _ensureBatchPanel(anchor) {
                if (this._batchPanel?.isConnected) return this._batchPanel;
                const panel = document.createElement('section');
                panel.className = 'ytkit-transcript-batch-panel';
                panel.hidden = true;
                panel.setAttribute('aria-live', 'polite');

                const head = document.createElement('div');
                head.className = 'ytkit-transcript-batch-head';
                const title = document.createElement('div');
                title.className = 'ytkit-transcript-batch-title';
                title.textContent = t('transcriptBatchTitle', 'Transcript study pack');
                const summary = document.createElement('div');
                summary.className = 'ytkit-transcript-batch-summary';
                summary.textContent = t('transcriptBatchQueueCapTpl', 'Queue cap {count}, one recovery pass per video')
                    .replace('{count}', String(this._BATCH_MAX));
                head.append(title, summary);

                const list = document.createElement('ol');
                list.className = 'ytkit-transcript-batch-list';
                panel.append(head, list);

                const host = isWatchPagePath()
                    ? document.querySelector('ytd-watch-metadata')
                    : anchor?.closest?.('ytd-browse, ytd-playlist-header-renderer, ytd-page-header-renderer') || anchor?.parentElement;
                (host || anchor?.parentElement || document.body).appendChild(panel);
                this._batchPanel = panel;
                return panel;
            },

            _setBatchSummary(text) {
                const summary = this._batchPanel?.querySelector?.('.ytkit-transcript-batch-summary');
                if (summary) summary.textContent = text;
            },

            _renderBatchQueue(items, anchor) {
                const panel = this._ensureBatchPanel(anchor);
                const list = panel.querySelector('.ytkit-transcript-batch-list');
                list.replaceChildren();
                for (const item of items) {
                    const row = document.createElement('li');
                    row.className = 'ytkit-transcript-batch-row';
                    row.dataset.videoId = item.videoId;

                    const video = document.createElement('div');
                    video.className = 'ytkit-transcript-batch-video';
                    const name = document.createElement('span');
                    name.className = 'ytkit-transcript-batch-name';
                    name.textContent = item.title || item.videoId;
                    const meta = document.createElement('span');
                    meta.className = 'ytkit-transcript-batch-meta';
                    // i18n-static: a localized source label and a video id
                    meta.textContent = `${this._batchSourceLabel(item.source)} - ${item.videoId}`;
                    video.append(name, meta);

                    const status = document.createElement('span');
                    status.className = 'ytkit-transcript-batch-status';
                    status.dataset.state = 'pending';
                    status.textContent = this._batchStateLabel('pending');
                    row.append(video, status);
                    list.appendChild(row);
                }
                panel.hidden = false;
                this._setBatchSummary(t('transcriptBatchQueuedTpl', '{count}/{max} queued; one recovery pass per video')
                    .replace('{count}', () => String(items.length)).replace('{max}', () => String(this._BATCH_MAX)));
            },

            // The row shows these words; `state` and `source` stay ids in the data.
            _batchStateLabel(state) {
                switch (state) {
                    case 'pending': return t('transcriptBatchStatePending', 'pending');
                    case 'running': return t('transcriptBatchStateRunning', 'running');
                    case 'success': return t('transcriptBatchStateSuccess', 'done');
                    case 'failed': return t('transcriptBatchStateFailed', 'failed');
                    default: return String(state || '');
                }
            },

            _batchSourceLabel(source) {
                switch (source) {
                    case 'current': return t('transcriptBatchSourceCurrent', 'Now playing');
                    case 'playlist': return t('transcriptBatchSourcePlaylist', 'Playlist');
                    case 'channel': return t('transcriptBatchSourceChannel', 'Channel');
                    case 'related': return t('transcriptBatchSourceRelated', 'Related');
                    case 'watch': return t('transcriptBatchSourceWatch', 'Watch page');
                    default: return t('transcriptBatchSourceVisible', 'On screen');
                }
            },

            _setBatchRow(videoId, state, detail = '') {
                const rows = Array.from(this._batchPanel?.querySelectorAll?.('.ytkit-transcript-batch-row') || []);
                const row = rows.find(el => el.dataset.videoId === videoId);
                const status = row?.querySelector?.('.ytkit-transcript-batch-status');
                if (!status) return;
                status.dataset.state = state;
                const label = this._batchStateLabel(state);
                status.textContent = detail ? `${label}: ${detail}` : label;
                status.title = detail || label;
            },

            _getTrackName(track) {
                const name = track?.name?.simpleText || track?.name?.runs?.[0]?.text || track?.name || '';
                return String(name || track?.languageCode || '').trim();
            },

            _formatTranscriptCue(segment) {
                const startMs = Math.max(0, Math.floor(Number(segment?.startMs) || 0));
                const endMs = Math.max(startMs, Math.floor(Number(segment?.endMs) || startMs));
                const startSeconds = Math.floor(startMs / 1000);
                return {
                    startMs,
                    endMs,
                    time: this._formatTime(startSeconds),
                    seconds: startSeconds,
                    text: String(segment?.text || '').replace(/\s+/g, ' ').trim()
                };
            },

            async _fetchTranscriptForBatchItem(item, signal) {
                let lastError = 'Unknown transcript error';
                for (let attempt = 0; attempt <= this._BATCH_RETRY_LIMIT; attempt++) {
                    try {
                        const fetched = await TranscriptService.fetchTranscript(item.videoId, {
                            allowOffPage: true,
                            signal
                        });
                        if (fetched?.status !== 'ready' || !fetched.segments?.length) throw new Error('No captions available');
                        const segments = fetched.segments;
                        const track = fetched.track || {};
                        if (!Array.isArray(segments) || !segments.length) throw new Error('Transcript parsed with no segments');
                        return {
                            status: 'success',
                            attempts: attempt + 1,
                            videoId: item.videoId,
                            title: fetched.title || item.title || item.videoId,
                            url: item.url,
                            source: item.source,
                            language: track.languageCode || '',
                            trackName: this._getTrackName(track),
                            autoGenerated: track.kind === 'asr',
                            transcriptProvenance: fetched.provenance,
                            segmentCount: segments.length,
                            transcript: segments.map(segment => this._formatTranscriptCue(segment)).filter(cue => cue.text)
                        };
                    } catch (error) {
                        if (error?.name === 'AbortError') throw error;
                        lastError = error?.message || String(error);
                        DebugManager.log('StudyWorkExport', `Transcript batch ${item.videoId} attempt ${attempt + 1} failed: ${lastError}`);
                    }
                }
                return {
                    status: 'failed',
                    attempts: this._BATCH_RETRY_LIMIT + 1,
                    videoId: item.videoId,
                    title: item.title || item.videoId,
                    url: item.url,
                    source: item.source,
                    language: '',
                    trackName: '',
                    autoGenerated: false,
                    segmentCount: 0,
                    failureReason: lastError,
                    transcript: []
                };
            },

            _buildTranscriptBatchMarkdown(results, exportedAt) {
                const successCount = results.filter(row => row.status === 'success').length;
                const failedCount = results.length - successCount;
                const lines = [
                    '# Astra Deck Transcript Study Pack',
                    '',
                    `Generated: ${exportedAt}`,
                    `Queue size: ${results.length} (cap ${this._BATCH_MAX})`,
                    'Recovery: one bounded refresh per video',
                    `Succeeded: ${successCount}`,
                    `Failed: ${failedCount}`,
                    '',
                    '## Videos'
                ];

                const escMd = (s) => String(s || '')
                    .replace(/[\r\n]+/g, ' ')
                    .replace(/([\\`*_{}[\]()#+\-.!|<>])/g, '\\$1');
                for (const row of results) {
                    const safeVideoId = VIDEO_ID_PATTERN.test(row.videoId) ? row.videoId : '';
                    const safeUrl = safeVideoId ? `https://www.youtube.com/watch?v=${safeVideoId}` : '';
                    lines.push('', `### ${escMd(row.title || row.videoId)}`);
                    lines.push(`- Video ID: ${escMd(row.videoId)}`);
                    lines.push(`- URL: ${safeUrl || escMd(row.url || '')}`);
                    lines.push(`- Source: ${escMd(row.source || 'visible')}`);
                    lines.push(`- Status: ${escMd(row.status)}`);
                    lines.push(`- Attempts: ${row.attempts}`);
                    if (row.status !== 'success') {
                        lines.push(`- Failure reason: ${escMd(row.failureReason || 'Unknown failure')}`);
                        continue;
                    }
                    lines.push(`- Transcript language: ${escMd(row.language || 'unknown')}`);
                    lines.push(`- Track: ${escMd(row.trackName || 'unknown')}${row.autoGenerated ? ' (auto-generated)' : ''}`);
                    lines.push(`- Transcript source: ${escMd(row.transcriptProvenance?.source || 'unknown')}`);
                    lines.push(`- Transcript fetched: ${row.transcriptProvenance?.fetchedAt
                        ? new Date(row.transcriptProvenance.fetchedAt).toISOString()
                        : 'unknown'}`);
                    if (row.transcriptProvenance?.expiresAt) {
                        lines.push(`- Caption URL expires: ${new Date(row.transcriptProvenance.expiresAt).toISOString()}`);
                    }
                    if (row.transcriptProvenance?.staleReason) {
                        lines.push(`- Refreshed because: ${escMd(row.transcriptProvenance.staleReason)}`);
                    }
                    if (row.transcriptProvenance?.fallbackReason) {
                        lines.push(`- Fallback: ${escMd(row.transcriptProvenance.fallbackReason)}`);
                    }
                    lines.push(`- Segments: ${row.segmentCount}`);
                    lines.push('', '#### Transcript');
                    for (const cue of row.transcript) {
                        const cueText = escMd(cue.text);
                        if (safeUrl) {
                            const link = `${safeUrl}&t=${cue.seconds}`;
                            lines.push(`- [${cue.time}](${link}) ${cueText}`);
                        } else {
                            lines.push(`- ${cue.time} ${cueText}`);
                        }
                    }
                }

                return lines.join('\n');
            },

            _buildTranscriptBatchJsonl(results, exportedAt) {
                return results.map(row => JSON.stringify({
                    exportedAt,
                    videoId: row.videoId,
                    title: row.title,
                    url: row.url || `https://www.youtube.com/watch?v=${row.videoId}`,
                    source: row.source || 'visible',
                    status: row.status,
                    attempts: row.attempts,
                    failureReason: row.failureReason || '',
                    language: row.language || '',
                    trackName: row.trackName || '',
                    autoGenerated: !!row.autoGenerated,
                    transcriptProvenance: row.transcriptProvenance || null,
                    segmentCount: row.segmentCount || 0,
                    transcript: row.transcript || []
                })).join('\n') + '\n';
            },

            async _exportTranscriptStudyBatch(anchor = this._btn) {
                if (this._batchRunning) {
                    showToast?.(t('transcriptBatchAlreadyRunning', 'Transcript batch already running'), '#f59e0b', { duration: 3 });
                    return;
                }
                const items = this._collectVisibleTranscriptBatchItems();
                if (!items.length) {
                    showToast?.(t('transcriptBatchNoVideos', 'No visible videos found for transcript batch'), '#ef4444', { duration: 4 });
                    return;
                }

                this._batchRunning = true;
                const controller = new AbortController();
                this._batchController = controller;
                this._renderBatchQueue(items, anchor);
                const results = [];
                try {
                    for (let i = 0; i < items.length; i++) {
                        const item = items[i];
                        this._setBatchSummary(t('transcriptBatchFetchingTpl', 'Fetching {current}/{total}; one recovery pass per video')
                            .replace('{current}', () => String(i + 1)).replace('{total}', () => String(items.length)));
                        this._setBatchRow(item.videoId, 'running');
                        const result = await this._fetchTranscriptForBatchItem(item, controller.signal);
                        results.push(result);
                        if (result.status === 'success') {
                            this._setBatchRow(item.videoId, 'success', tCount(result.segmentCount, 'transcriptBatchCuesTpl', '{count} cue', '{count} cues')
                                .replace('{count}', () => String(result.segmentCount)));
                        } else {
                            this._setBatchRow(item.videoId, 'failed', result.failureReason);
                        }
                    }

                    const exportedAt = new Date().toISOString();
                    const stamp = exportedAt.slice(0, 19).replace(/[:T]/g, '-');
                    handleFileExport(
                        `astra-deck-transcript-study-pack-${stamp}.md`,
                        this._buildTranscriptBatchMarkdown(results, exportedAt),
                        'text/markdown;charset=utf-8'
                    );
                    handleFileExport(
                        `astra-deck-transcript-study-pack-${stamp}.jsonl`,
                        this._buildTranscriptBatchJsonl(results, exportedAt),
                        'application/x-ndjson;charset=utf-8'
                    );
                    const successCount = results.filter(row => row.status === 'success').length;
                    this._setBatchSummary(t('transcriptBatchExportedTpl',
                        'Exported {done}/{total}; failures are included in JSONL')
                        .replace('{done}', String(successCount))
                        .replace('{total}', String(results.length)));
                    showToast?.(t('transcriptBatchExportedToastTpl',
                        'Exported transcript study pack ({done}/{total} succeeded)')
                        .replace('{done}', String(successCount))
                        .replace('{total}', String(results.length)), '#22c55e', { duration: 4 });
                } catch (error) {
                    if (error?.name === 'AbortError') {
                        this._setBatchSummary(t('transcriptBatchCancelled',
                            'Transcript batch cancelled after navigation'));
                        return;
                    }
                    throw error;
                } finally {
                    if (this._batchController === controller) this._batchController = null;
                    this._batchRunning = false;
                }
            },

            _exportStudyWork(format = 'markdown') {
                const data = this._collectStudyWorkData();
                const today = new Date().toISOString().slice(0, 10);
                const isCsv = format === 'csv';
                const content = isCsv ? this._buildStudyCsv(data) : this._buildStudyMarkdown(data);
                handleFileExport(
                    `astra-deck-study-work-${today}.${isCsv ? 'csv' : 'md'}`,
                    content,
                    isCsv ? 'text/csv;charset=utf-8' : 'text/markdown;charset=utf-8'
                );
                if (typeof showToast === 'function') {
                    showToast(tCount(data.bookmarkCount, 'toastStudyExport', 'Exported {format} with {count} bookmark', 'Exported {format} with {count} bookmarks').replace('{format}', () => (isCsv ? 'CSV' : 'Markdown')).replace('{count}', () => String(data.bookmarkCount)), '#22c55e');
                }
            },

            _formatTime(s) {
                const total = Math.max(0, Math.floor(Number(s) || 0));
                const h = Math.floor(total / 3600);
                const m = Math.floor((total % 3600) / 60);
                const sec = total % 60;
                return (h ? `${h}:` : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
            },

            _attach() {
                if (!this._isSupportedPage()) return;
                this._ensureStyles();
                const anchor = document.querySelector(
                    'ytd-watch-metadata #title, ytd-watch-metadata h1, ytd-playlist-header-renderer #title, ytd-page-header-renderer, ytd-browse #header'
                );
                if (!anchor || document.querySelector('.ytkit-study-work-export')) {
                    if (anchor && this._batchPanel && !this._batchPanel.isConnected) this._ensureBatchPanel(anchor);
                    return;
                }
                this._btn = document.createElement('span');
                this._btn.className = 'ytkit-study-work-export';
                const makeButton = (label, format) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'ytkit-spaced-export-btn ytkit-local-ai-btn';
                    btn.textContent = label;
                    if (format === 'transcript-batch') {
                        btn.addEventListener('click', () => this._exportTranscriptStudyBatch(anchor));
                    } else {
                        btn.addEventListener('click', () => this._exportStudyWork(format));
                    }
                    return btn;
                };
                this._btn.append(
                    makeButton(t('studyExportMarkdown', 'Export study MD'), 'markdown'),
                    makeButton(t('studyExportCsv', 'Export study CSV'), 'csv'),
                    makeButton(t('studyTranscriptPack', 'Transcript pack'), 'transcript-batch')
                );
                anchor.appendChild(this._btn);
                this._ensureBatchPanel(anchor);
            },

            init() {
                this._ensureStyles();
                this._navRule = () => {
                    this._batchController?.abort();
                    this._batchController = null;
                    setTimeout(() => this._attach(), 1800);
                };
                addNavigateRule(this.id, this._navRule);
                this._navRule();
            },

            destroy() {
                removeNavigateRule(this.id);
                this._navRule = null;
                this._batchController?.abort();
                this._batchController = null;
                this._btn?.remove();
                this._btn = null;
                this._batchPanel?.remove();
                this._batchPanel = null;
                this._styleEl?.remove();
                this._styleEl = null;
                this._batchRunning = false;
                document.querySelectorAll('.ytkit-study-work-export, .ytkit-spaced-export-btn, .ytkit-transcript-batch-panel').forEach(el => el.remove());
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.spacedReview = Object.freeze({ createSpacedReviewFeature });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createSpacedReviewFeature };
    }
})();
