(() => {
    'use strict';

    // Watch Page Tabs: one bar of view tabs on the watch page.
    //
    // Under the video (the default) it switches between the description,
    // comments, chapters and YouTube's transcript panel. In the right column
    // it sits above YouTube's own panels and switches between the related
    // videos, the playlist being played, live chat, the comments (moved into
    // the column while the bar is there) and the chapters and transcript
    // panels. The column only works while YouTube shows two columns and
    // nothing else has claimed it: Theater Split, Hide Related Videos and
    // Focused Mode all send the bar back under the video.
    //
    // The tabbed right column follows the userscript YouTube + on Greasy
    // Fork; no code is taken from it.

    const BAR_CLASS = 'ytkit-wtabs';
    const SIDE_CLASS = 'ytkit-wtabs--side';
    const TAB_CLASS = 'ytkit-wtab';
    const ACTIVE_CLASS = 'ytkit-wtab--active';
    const SLOT_CLASS = 'ytkit-wtabs-slot';
    const PLACEMENT_KEY = 'watchPageTabsPlacement';
    const PLACEMENTS = Object.freeze(['below', 'sidebar']);
    // Settings that take the right column away from the bar.
    const COLUMN_RIVALS = Object.freeze(['hideRelatedVideos', 'focusedMode']);
    const SPLIT_CLASSES = Object.freeze(['ytkit-split-active', 'ytkit-split-open']);

    const BELOW_SELECTOR = '#below.ytd-watch-flexy';
    const COLUMN_SELECTOR = '#secondary-inner';
    const DESC_SELECTOR = 'ytd-watch-metadata, #description-inline-expander, ytd-text-inline-expander';
    const COMMENTS_SELECTOR = 'ytd-comments#comments';
    const CHAPTERS_SELECTOR = 'ytd-macro-markers-list-renderer, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-description-chapters"]';
    const CHAPTERS_OPEN_BUTTON = 'ytd-video-description-chapters-section-renderer button';
    const CHAPTERS_PANEL_OPEN = 'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-description-chapters"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]';
    const PANEL_CLOSE_BUTTON = '#visibility-button button';
    const RELATED_SELECTOR = '#related';
    const PLAYLIST_SELECTOR = 'ytd-playlist-panel-renderer#playlist';
    const PLAYLIST_SHOWN = 'ytd-playlist-panel-renderer#playlist:not([hidden])';
    const CHAT_SELECTOR = '#chat-container';
    const CHAT_SHOWN = '#chat-container ytd-live-chat-frame:not([hidden])';

    const TAB_ORDER = Object.freeze({
        below: Object.freeze(['desc', 'comments', 'chapters', 'transcript']),
        sidebar: Object.freeze(['related', 'playlist', 'chat', 'comments', 'chapters', 'transcript'])
    });

    const CSS = `
        .ytkit-wtabs {
            display: flex; gap: 6px; padding: 8px 0; margin: 4px 0 12px;
            border-bottom: 1px solid var(--yt-spec-10-percent-layer, #303030);
        }
        .ytkit-wtabs--side { flex-wrap: wrap; gap: 4px; margin: 0 0 12px; padding-top: 0; }
        .ytkit-wtab {
            background: transparent; color: var(--yt-spec-text-primary, #f1f1f1);
            border: 1px solid transparent; border-radius: 10px;
            padding: 6px 14px; font: 500 13px Roboto, system-ui, sans-serif;
            cursor: pointer;
        }
        .ytkit-wtabs--side .ytkit-wtab { padding: 6px 10px; }
        .ytkit-wtab:hover { background: var(--yt-spec-badge-chip-background, #272727); }
        .ytkit-wtab:focus-visible { outline: 2px solid #89b4fa; outline-offset: 2px; }
        .ytkit-wtab--active { background: #89b4fa; color: #1e1e2e; }
        .ytkit-wtabs-slot { display: none !important; }
        @media (forced-colors: active) {
            .ytkit-wtab { border-color: ButtonText; }
            .ytkit-wtab--active { background: Highlight; color: HighlightText; }
        }
    `;

    function normalizePlacement(value) {
        return PLACEMENTS.includes(value) ? value : 'below';
    }

    function createWatchPageTabsFeature(deps = {}) {
        const {
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            readSetting = () => undefined,
            watchPage = 'watch',
            setTimer = (fn, ms) => setTimeout(fn, ms),
            clearTimer = (id) => clearTimeout(id)
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const Observer = deps.MutationObserver
            || (typeof MutationObserver === 'function' ? MutationObserver : null);
        const core = () => deps.core || globalThis.YTKitCore || null;

        const LABELS = {
            desc: () => t('watchPageTabDescription', 'Description'),
            comments: () => t('watchPageTabComments', 'Comments'),
            chapters: () => t('watchPageTabChapters', 'Chapters'),
            transcript: () => t('watchPageTabTranscript', 'Transcript'),
            related: () => t('watchPageTabRelated', 'Related'),
            playlist: () => t('watchPageTabPlaylist', 'Playlist'),
            chat: () => t('watchPageTabChat', 'Chat')
        };

        return {
            id: 'watchPageTabs',
            name: t('feature_watchPageTabs_name', 'Watch Page Tabs'),
            description: t('feature_watchPageTabs_desc', 'Horizontal tab bar above the comments/description area to quickly switch views on the watch page'),
            group: 'Watch Page',
            icon: 'layout',
            pages: [watchPage],
            _tabsEl: null,
            _styleEl: null,
            _navRule: null,
            _injectTimer: null,
            _observer: null,
            _settingsHandler: null,
            _placement: null,
            _active: null,
            // What the viewer last picked in each place, kept across videos.
            _chosen: { below: null, sidebar: null },
            _hidden: new Set(),
            _commentsSlot: null,
            _movedComments: null,

            _scheduleInject(delay = 1500) {
                if (this._injectTimer) clearTimer(this._injectTimer);
                this._injectTimer = setTimer(() => {
                    this._injectTimer = null;
                    this._inject();
                }, delay);
            },

            _below() { return doc?.querySelector(BELOW_SELECTOR) || null; },

            _flexy(below = this._below()) {
                return below?.closest?.('ytd-watch-flexy') || doc?.querySelector('ytd-watch-flexy') || null;
            },

            _column() { return this._flexy()?.querySelector(COLUMN_SELECTOR) || null; },

            // Where the bar can go right now. null when there's no watch page.
            _effectivePlacement() {
                const below = this._below();
                if (!below) return null;
                if (normalizePlacement(readSetting(PLACEMENT_KEY)) !== 'sidebar') return 'below';
                if (COLUMN_RIVALS.some((key) => readSetting(key) === true)) return 'below';
                const root = doc?.documentElement;
                if (SPLIT_CLASSES.some((name) => root?.classList?.contains(name))) return 'below';
                // One column (a narrow window, or YouTube's side-panel page)
                // puts the column's contents under the video.
                const flexy = this._flexy(below);
                if (!flexy?.hasAttribute?.('is-two-columns_')) return 'below';
                if (!flexy.querySelector(COLUMN_SELECTOR)) return 'below';
                return 'sidebar';
            },

            _targets(placement) {
                const comments = doc?.querySelector(COMMENTS_SELECTOR) || null;
                if (placement === 'sidebar') {
                    const column = this._column();
                    return {
                        related: column?.querySelector(RELATED_SELECTOR) || null,
                        playlist: column?.querySelector(PLAYLIST_SELECTOR) || null,
                        chat: column?.querySelector(CHAT_SELECTOR) || null,
                        comments
                    };
                }
                return {
                    desc: this._below()?.querySelector(DESC_SELECTOR) || null,
                    comments,
                    chapters: doc?.querySelector(CHAPTERS_SELECTOR) || null
                };
            },

            _availableTabs(placement) {
                const column = placement === 'sidebar' ? this._column() : null;
                return TAB_ORDER[placement].filter((key) => {
                    if (key === 'playlist') return !!column?.querySelector(PLAYLIST_SHOWN);
                    if (key === 'chat') return !!column?.querySelector(CHAT_SHOWN);
                    return true;
                });
            },

            // The first tab a page opens on, before the viewer has picked one.
            _defaultTab(placement, keys) {
                if (placement === 'sidebar') {
                    if (keys.includes('chat')) return 'chat';
                    if (keys.includes('playlist')) return 'playlist';
                    return 'related';
                }
                return 'desc';
            },

            // YouTube's panels open and close through YouTube's own buttons.
            // An inline display would outlive the page's next open of them.
            _isPanelTab(key) {
                return key === 'transcript' || (key === 'chapters' && this._placement === 'sidebar');
            },

            _openPanel(key) {
                if (key === 'transcript') {
                    const c = core();
                    if (c?.TRANSCRIPT_OPEN_BUTTON) doc?.querySelector(c.TRANSCRIPT_OPEN_BUTTON)?.click();
                    return;
                }
                if (!doc?.querySelector(CHAPTERS_PANEL_OPEN)) doc?.querySelector(CHAPTERS_OPEN_BUTTON)?.click();
            },

            _closePanel(key) {
                if (key === 'transcript') {
                    const c = core();
                    c?.getTranscriptPanelElement?.(doc, { open: true })
                        ?.querySelector(c.TRANSCRIPT_CLOSE_BUTTON)?.click();
                    return;
                }
                doc?.querySelector(CHAPTERS_PANEL_OPEN)?.querySelector(PANEL_CLOSE_BUTTON)?.click();
            },

            _setShown(el, shown) {
                if (!el) return;
                if (shown) {
                    el.style.display = '';
                    this._hidden.delete(el);
                } else {
                    el.style.display = 'none';
                    this._hidden.add(el);
                }
            },

            _activate(which, { chosen = false } = {}) {
                const placement = this._placement;
                if (!placement) return;
                const previous = this._active;
                for (const [key, el] of Object.entries(this._targets(placement))) {
                    this._setShown(el, key === which);
                }
                if (previous && previous !== which && this._isPanelTab(previous)) this._closePanel(previous);
                this._active = which;
                if (this._isPanelTab(which) && previous !== which) this._openPanel(which);
                if (chosen) this._chosen[placement] = which;
                this._tabsEl?.querySelectorAll(`.${TAB_CLASS}`).forEach((button) => {
                    const on = button.dataset.wtab === which;
                    button.classList.toggle(ACTIVE_CLASS, on);
                    button.setAttribute('aria-pressed', String(on));
                });
            },

            _buildBar(placement, keys) {
                const bar = doc.createElement('div');
                bar.className = placement === 'sidebar' ? `${BAR_CLASS} ${SIDE_CLASS}` : BAR_CLASS;
                bar.setAttribute('role', 'group');
                bar.setAttribute('aria-label', t('watchPageTabsLabel', 'Watch page views'));
                for (const key of keys) {
                    const button = doc.createElement('button');
                    button.type = 'button';
                    button.className = TAB_CLASS;
                    button.dataset.wtab = key;
                    button.textContent = LABELS[key]();
                    button.onclick = () => this._activate(key, { chosen: true });
                    bar.appendChild(button);
                }
                return bar;
            },

            _moveCommentsInto(column, bar) {
                const comments = doc.querySelector(COMMENTS_SELECTOR);
                if (!comments) return;
                if (comments.parentElement !== column) {
                    const slot = doc.createElement('span');
                    slot.className = SLOT_CLASS;
                    slot.hidden = true;
                    comments.parentElement?.insertBefore(slot, comments);
                    this._commentsSlot = slot;
                    this._movedComments = comments;
                }
                if (bar.nextElementSibling !== comments) column.insertBefore(comments, bar.nextElementSibling);
            },

            _restoreComments() {
                const comments = this._movedComments;
                const slot = this._commentsSlot;
                this._movedComments = null;
                this._commentsSlot = null;
                if (!comments) { slot?.remove(); return; }
                const home = slot?.parentElement;
                if (home) home.insertBefore(comments, slot);
                else this._below()?.appendChild(comments);
                slot?.remove();
            },

            // Put the page back the way YouTube left it.
            _unplace() {
                if (this._active && this._isPanelTab(this._active)) this._closePanel(this._active);
                for (const el of this._hidden) el.style.display = '';
                this._hidden.clear();
                this._restoreComments();
                doc?.querySelectorAll(`.${BAR_CLASS}`).forEach((bar) => bar.remove());
                this._tabsEl = null;
                this._placement = null;
                this._active = null;
            },

            _inject() {
                const placement = this._effectivePlacement();
                if (!placement) return;
                if (this._placement && this._placement !== placement) this._unplace();
                // A new video can bring or drop the playlist and chat, so the
                // bar is rebuilt each time. The comments stay where they are.
                doc.querySelectorAll(`.${BAR_CLASS}`).forEach((bar) => bar.remove());
                this._placement = placement;
                this._active = null;
                const keys = this._availableTabs(placement);
                const bar = this._buildBar(placement, keys);
                const host = placement === 'sidebar' ? this._column() : this._below();
                host.prepend(bar);
                this._tabsEl = bar;
                if (placement === 'sidebar') this._moveCommentsInto(host, bar);
                const picked = this._chosen[placement];
                this._activate(keys.includes(picked) ? picked : this._defaultTab(placement, keys));
                this._watchLayout();
            },

            _watchLayout() {
                this._observer?.disconnect();
                this._observer = null;
                if (!Observer) return;
                const flexy = this._flexy();
                this._observer = new Observer(() => {
                    const wanted = this._effectivePlacement();
                    if (wanted && wanted !== this._placement) this._inject();
                });
                if (flexy) this._observer.observe(flexy, { attributes: true, attributeFilter: ['is-two-columns_'] });
                if (doc.documentElement) this._observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] });
            },

            init() {
                this._styleEl = injectStyle(CSS, this.id, true);
                this._navRule = () => {
                    this._scheduleInject(1200);
                };
                this._settingsHandler = (event) => {
                    const keys = Array.isArray(event?.detail?.keys) ? event.detail.keys : [event?.detail?.key];
                    if (!keys.some((key) => key === PLACEMENT_KEY || COLUMN_RIVALS.includes(key))) return;
                    if (this._placement) this._inject();
                };
                doc?.addEventListener?.('ytkit-settings-changed', this._settingsHandler);
                this._scheduleInject(1500);
                addNavigateRule('watchPageTabs', this._navRule);
            },

            destroy() {
                if (this._injectTimer) clearTimer(this._injectTimer);
                this._injectTimer = null;
                removeNavigateRule('watchPageTabs');
                this._navRule = null;
                if (this._settingsHandler) doc?.removeEventListener?.('ytkit-settings-changed', this._settingsHandler);
                this._settingsHandler = null;
                this._observer?.disconnect();
                this._observer = null;
                this._unplace();
                this._styleEl?.remove?.();
                this._styleEl = null;
            }
        };
    }

    function createWatchPageTabsPlacementFeature(deps = {}) {
        const { t = (_key, fallback) => fallback } = deps;
        return {
            id: 'watchPageTabsPlacement',
            name: t('feature_watchPageTabsPlacement_name', 'Tab Bar Position'),
            description: t('feature_watchPageTabsPlacement_desc', 'Keep the tabs under the video, or put them at the top of the right column with Related, Playlist and Chat tabs added. The comments move into the right column there. Theater Split, Hide Related Videos, Focused Mode and narrow windows keep the bar under the video.'),
            group: 'Watch Page',
            icon: 'panel-right',
            isSubFeature: true,
            parentId: 'watchPageTabs',
            type: 'select',
            options: [
                { value: 'below', label: t('watchPageTabsPlacementBelow', 'Under the video') },
                { value: 'sidebar', label: t('watchPageTabsPlacementSidebar', 'Right column') }
            ],
            init() { /* the tab bar follows this setting on its own */ },
            destroy() { /* a choice, no runtime side effects of its own */ }
        };
    }

    const api = Object.freeze({
        createWatchPageTabsFeature,
        createWatchPageTabsPlacementFeature,
        normalizePlacement,
        PLACEMENT_KEY,
        TAB_ORDER
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.watchPageTabs = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
