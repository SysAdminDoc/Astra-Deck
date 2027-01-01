(() => {
    'use strict';

    // extension/features/channel-play-all/index.js
    //
    // YouTube took Play All off channel pages, but every channel still has one
    // list per tab: UULF for its videos, UUSH for its Shorts and UULV for its
    // live streams, each followed by the channel ID without its "UC". This
    // puts a link to the open tab's list at the end of the sort chips. The ID
    // comes from the page's identifier tag, which YouTube changes on every
    // move inside the app. The canonical link turns into the handle address
    // after a move, so it can't be used.
    const LIST_PREFIX = Object.freeze({ videos: 'UULF', shorts: 'UUSH', streams: 'UULV' });
    const TAB_PATH = /^\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)\/(videos|shorts|streams)\/?$/;
    const CHANNEL_ID = /^UC([\w-]{22})$/;
    const RULE = 'channelPlayAll';
    const BUTTON_CLASS = 'ytkit-play-all';
    const HOST_CLASS = 'ytkit-play-all-host';
    const ROW_CLASS = 'ytkit-play-all-row';
    const GRIDS = 'ytd-browse:not([hidden]) ytd-rich-grid-renderer';
    // Cards arrive after the grid, and a tab switch swaps the chips.
    const WATCHED = 'ytd-rich-grid-renderer, ytd-rich-item-renderer, chip-bar-view-model';
    const SVG_NS = 'http://www.w3.org/2000/svg';
    // Puts back per page, so a redraw that never settles can't loop with it.
    const MAX_RESTORES = 20;

    // YouTube only defines the --yt-sys-color-baseline names now, and early.css
    // maps the old --yt-spec names in dark theme only. An Astra theme still sets
    // the old names, so they come first, and light theme falls through to the new.
    const STYLES = `
.${HOST_CLASS} { position: relative !important; }
.${BUTTON_CLASS} {
    display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box;
    height: 32px; padding: 0 12px; border-radius: 8px;
    background: var(--yt-spec-badge-chip-background, var(--yt-sys-color-baseline--additive-background, rgba(255, 255, 255, 0.1)));
    color: var(--yt-spec-text-primary, var(--yt-sys-color-baseline--text-primary, #f1f1f1));
    font: 500 14px/20px Roboto, Arial, sans-serif; white-space: nowrap; text-decoration: none;
}
.${BUTTON_CLASS}:hover { background: var(--yt-spec-button-chip-background-hover, var(--yt-sys-color-baseline--button-chip-background-hover, rgba(255, 255, 255, 0.2))); }
.${BUTTON_CLASS}:focus-visible { outline: 2px solid var(--yt-spec-call-to-action, var(--yt-sys-color-baseline--call-to-action, #3ea6ff)); outline-offset: 2px; }
.${BUTTON_CLASS} svg { width: 20px; height: 20px; fill: currentColor; flex: none; }
.${HOST_CLASS} > .${BUTTON_CLASS} { position: absolute; inset-inline-end: 0; inset-block-end: 0; }
.${ROW_CLASS} { display: flex; justify-content: flex-end; margin: 16px 0 8px; }
`;

    /** The open tab's list, or null when this isn't a tab with one. */
    function playAllListId(path, channelId) {
        const tab = TAB_PATH.exec(path || '')?.[1];
        const id = CHANNEL_ID.exec(channelId || '')?.[1];
        return tab && id ? LIST_PREFIX[tab] + id : null;
    }

    function playAllHref(listId) {
        return `/playlist?list=${listId}&playnext=1`;
    }

    // RSS Feed Link's two feeds. The feed endpoint also takes a playlist_id,
    // and the channel's UULF list is its uploads without Shorts (checked live
    // on 2027-01-01: 11 of the channel feed's 15 entries were Shorts, none of
    // the UULF feed's 15).
    function channelFeedUrls(channelId) {
        const id = CHANNEL_ID.exec(channelId || '')?.[1];
        if (!id) return null;
        const base = 'https://www.youtube.com/feeds/videos.xml';
        return {
            all: `${base}?channel_id=UC${id}`,
            noShorts: `${base}?playlist_id=${LIST_PREFIX.videos}${id}`
        };
    }

    function createChannelPlayAllFeature({
        PageTypes = { CHANNEL: 'channel' },
        injectStyle = () => null,
        addNavigateRule = () => {},
        removeNavigateRule = () => {},
        addScopedMutationRule = () => {},
        removeScopedMutationRule = () => {},
        getPath = () => globalThis.location?.pathname || '',
        getChannelId = () => document.querySelector('meta[itemprop="identifier"]')?.content || '',
        t = (_key, fallback) => fallback
    } = {}) {
        // A grid YouTube keeps for a tab that isn't open has no size.
        const shownGrid = () => Array.from(document.querySelectorAll(GRIDS))
            .find((grid) => grid.getClientRects().length > 0 && grid.querySelector('ytd-rich-item-renderer'));

        function makeButton() {
            const link = document.createElement('a');
            link.className = BUTTON_CLASS;
            const icon = document.createElementNS(SVG_NS, 'svg');
            icon.setAttribute('viewBox', '0 0 24 24');
            icon.setAttribute('aria-hidden', 'true');
            const shape = document.createElementNS(SVG_NS, 'path');
            shape.setAttribute('d', 'M8 5v14l11-7z');
            icon.append(shape);
            const label = document.createElement('span');
            label.textContent = t('channelPlayAllButton', 'Play all');
            link.append(icon, label);
            return link;
        }

        return {
            id: 'channelPlayAll',
            name: t('feature_channelPlayAll_name', 'Play All on Channel Tabs'),
            description: t('feature_channelPlayAll_desc', 'Adds a Play all button to a channel\'s Videos, Shorts and Live tabs. It plays that tab as a playlist, newest first.'),
            nameKey: 'feature_channelPlayAll_name',
            descriptionKey: 'feature_channelPlayAll_desc',
            group: 'Home / Subscriptions',
            icon: 'play',
            pages: [PageTypes.CHANNEL],
            _styleElement: null,
            _button: null,
            _observer: null,
            _watched: null,
            _restores: 0,

            // A tab switch redraws the chip row, and YouTube drops what it
            // didn't draw a moment after. Nothing it adds then is a card or a
            // chip bar, so the host itself is watched for the link going.
            _watch(host) {
                if (this._watched === host) return;
                this._observer?.disconnect();
                this._watched = host;
                this._observer = new MutationObserver(() => {
                    if (!this._button || this._button.isConnected || this._restores >= MAX_RESTORES) return;
                    this._restores += 1;
                    this._place();
                });
                this._observer.observe(host, { childList: true });
            },

            _clear() {
                const host = this._button?.parentElement;
                host?.classList.remove(HOST_CLASS);
                if (host?.classList.contains(ROW_CLASS)) host.remove();
                this._button?.remove();
                this._button = null;
            },

            _place() {
                const listId = playAllListId(getPath(), getChannelId());
                const grid = listId && shownGrid();
                if (!grid) {
                    this._clear();
                    return;
                }
                // YouTube hides the chips when a channel has only a few videos.
                const own = Array.from(grid.children);
                const header = own.find((child) => child.id === 'header');
                const chipsShown = !!header?.querySelector('chip-bar-view-model') && header.getClientRects().length > 0;
                let host = chipsShown ? header : own.find((child) => child.classList.contains(ROW_CLASS));
                if (!host) {
                    host = document.createElement('div');
                    host.className = ROW_CLASS;
                    if (header) header.after(host);
                    else grid.prepend(host);
                }
                if (this._button?.parentElement !== host) {
                    this._clear();
                    this._button = makeButton();
                    if (chipsShown) host.classList.add(HOST_CLASS);
                    host.append(this._button);
                }
                const href = playAllHref(listId);
                if (this._button.getAttribute('href') !== href) this._button.setAttribute('href', href);
                this._watch(host);
            },

            init() {
                this._styleElement = injectStyle(STYLES, this.id, true);
                // Each rule runs once right away.
                addNavigateRule(RULE, () => {
                    this._restores = 0;
                    this._place();
                });
                addScopedMutationRule(RULE, WATCHED, () => this._place());
            },

            destroy() {
                removeNavigateRule(RULE);
                removeScopedMutationRule(RULE);
                this._observer?.disconnect();
                this._observer = null;
                this._watched = null;
                this._clear();
                document.querySelectorAll(`.${ROW_CLASS}`).forEach((row) => row.remove());
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.channelPlayAll = Object.freeze({ createChannelPlayAllFeature, playAllListId, channelFeedUrls });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createChannelPlayAllFeature, playAllListId, playAllHref, channelFeedUrls };
    }
})();
