(() => {
    'use strict';

    // Anti-Translate titles and descriptions.
    //
    // YouTube translates a title in the card text AND in the card's title
    // attribute, so the original has to come from something that names it:
    // the legacy title attribute where an older renderer left it alone, the
    // watch page's own player response for that video, and otherwise one
    // bounded lookup per video through core/original-titles.js. Channel
    // exceptions are canonical UC ids only, read from what the page already
    // holds (lockup tags, /channel/ links) or from the lookup record, never
    // from a request of their own.
    //
    // DeArrow draws its crowd title as a copy in front of the real one. That
    // copy is never rewritten here. What changes is the original behind it:
    // the hidden backing title, the original its hover offers, and the
    // attributes its tab-title sync reads.

    const LOCKUP_TAGS_ATTR = 'data-ytkit-lockup-channels-titles';

    // The addresses and times YouTube turns into links in a description.
    const DESCRIPTION_LINKS = /https?:\/\/[^\s<>"]+|(?<![\w:.])(?:\d{1,2}:)?\d{1,2}:[0-5]\d(?![\w:])/g;
    const DESCRIPTION_STYLE = `
        [ytkit-antitranslate="1"] > yt-attributed-string { display: none !important; }
        .ytkit-original-description { white-space: pre-wrap; overflow-wrap: anywhere; }
        ytd-text-inline-expander:not([is-expanded]) #expanded .ytkit-original-description { display: none; }
        .ytkit-original-description a { color: var(--yt-spec-call-to-action, #3ea6ff); text-decoration: none; }
        .ytkit-original-description a:hover { text-decoration: underline; }
    `;

    function createAntiTranslateFeatures(deps = {}) {
        const core = globalThis.YTKitCore || {};
        const {
            documentRef = globalThis.document,
            readSetting = () => undefined,
            getVideoId = () => null,
            isWatchPage = () => false,
            getPlayerResponse = () => null,
            getClientVersion = () => '',
            getApiKey = () => '',
            fetchImpl = (url, init) => globalThis.fetch(url, init),
            publishBridgeAttribute = () => {},
            addMutationRule = () => {},
            removeMutationRule = () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            log = () => {},
            setTimeoutFn = (callback, delay) => globalThis.setTimeout(callback, delay),
            clearTimeoutFn = (handle) => globalThis.clearTimeout(handle),
            injectStyle = () => null,
            readWatchDescription = core.readWatchDescription,
            writePageText = core.writePageText,
            createOriginalTitleResolver = core.createOriginalTitleResolver,
            parseChannelExceptions = core.parseChannelExceptions,
            parseLockupChannels = core.parseLockupChannels,
            titlesDiffer = core.titlesDiffer,
            t = (_key, fallback) => fallback
        } = deps;

        const titlesFeature = {
            id: 'antiTranslate',
            name: t('feature_antiTranslate_name', 'Anti-Translate (Original Titles + Descriptions)'),
            description: t('feature_antiTranslate_desc', 'Shows video titles and descriptions in the language they were written in, on video cards and on the watch page.'),
            group: 'Content',
            icon: 'languages',
            _processTimer: null,
            // Card titles: older renderers' #video-title and the 2026 lockup
            // title anchor. DeArrow's crowd title carries the same classes
            // and is never ours to rewrite.
            _CARD_TITLE_SELECTOR: [
                '#video-title:not(.daCustomTitle):not([data-ytkit-dearrow-title])',
                'a.ytLockupMetadataViewModelTitle:not(.daCustomTitle):not([data-ytkit-dearrow-title])',
                'a.yt-lockup-metadata-view-model__title:not(.daCustomTitle):not([data-ytkit-dearrow-title])'
            ].join(', '),
            _CARD_HOST_SELECTOR: 'yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer',
            _PLAYLIST_ROW_SELECTOR: 'ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer',
            _WATCH_TITLE_SELECTOR: 'ytd-watch-metadata h1 yt-formatted-string:not(.daCustomTitle):not([data-ytkit-dearrow-title])',
            // A renderer that keeps putting the translation back would turn
            // every write into a mutation, a pass and another write.
            _MAX_WRITES_PER_TITLE: 3,
            // New lookups one pass may start. The resolver's own queue is the
            // hard bound; this keeps one long feed tick from filling it.
            _MAX_LOOKUPS_PER_PASS: 24,
            _MAX_LEARNED_HANDLES: 2000,
            // The box under the title, folded and open, and the panel beside
            // the player.
            _DESCRIPTION_SELECTOR: [
                '#description-inline-expander yt-attributed-string',
                'ytd-expandable-video-description-body-renderer yt-attributed-string'
            ].join(', '),
            _resolver: null,
            _written: null,
            _styleElement: null,
            _generation: 0,
            _exceptionsRaw: null,
            _exceptions: null,
            _handles: null,

            // No on-device language model here on purpose. This feature
            // compares the rendered title against a named source (the title
            // attribute, the player response, oEmbed), which is a string
            // comparison. A detector session used to be created from every
            // pass, so concurrent creates orphaned sessions that destroy()
            // never released, and its only consumer had no callers. See
            // tests/teardown-and-leaks.test.js.

            // Once per pending pass, not once per mutation: a busy page would
            // otherwise push the pass back forever.
            _scheduleProcess(delay = 1500) {
                if (this._processTimer) return;
                this._processTimer = setTimeoutFn(() => {
                    this._processTimer = null;
                    this._process();
                }, delay);
            },

            _videoIdFromHref(href) {
                const value = String(href || '');
                const match = /[?&]v=([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(value)
                    || /\/shorts\/([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(value);
                return match ? match[1] : null;
            },

            _cardVideoId(el) {
                const anchor = el.matches?.('a[href]') ? el : el.closest?.('a[href]');
                const href = anchor?.getAttribute?.('href') || '';
                // A Mix or playlist card links to its first video, whose title
                // isn't the card's. A row inside the playlist is that video.
                if (/[?&]list=/.test(href) && !el.closest?.(this._PLAYLIST_ROW_SELECTOR)) return null;
                return this._videoIdFromHref(href);
            },

            // A lockup title keeps its typography on one inner span.
            _textTarget(el) {
                const only = el.children?.length === 1 ? el.children[0] : null;
                return only?.tagName === 'SPAN' ? only : el;
            },

            _dearrowCopy(el) {
                const prior = el.previousElementSibling;
                return prior?.getAttribute?.('data-ytkit-dearrow-title') === '1' ? prior : null;
            },

            _syncExceptions() {
                const raw = String(readSetting('antiTranslateChannelExceptions') || '');
                if (raw === this._exceptionsRaw) return;
                this._exceptionsRaw = raw;
                this._exceptions = new Set(parseChannelExceptions?.(raw) || []);
                // Lockups name their channel only in their view model. The
                // MAIN world writes it on the card while someone needs it.
                try {
                    publishBridgeAttribute(LOCKUP_TAGS_ATTR, this._exceptions.size ? 'on' : 'off');
                } catch (error) {
                    log(`Lockup channel tags not published: ${error?.message || error}`);
                }
            },

            _learnHandle(handle, channelId) {
                if (!handle || !channelId) return;
                const key = String(handle).normalize('NFC').toLowerCase();
                if (this._handles.has(key)) return;
                if (this._handles.size >= this._MAX_LEARNED_HANDLES) this._handles.delete(this._handles.keys().next().value);
                this._handles.set(key, channelId);
            },

            // The card's canonical channel ids (a collab card names several)
            // from what the page already holds, then from the lookup record.
            // Never a request of its own.
            _channelsFor(el, videoId, record) {
                const host = el.closest?.(this._CARD_HOST_SELECTOR) || null;
                const lockup = host?.matches?.('yt-lockup-view-model')
                    ? host
                    : host?.querySelector?.('yt-lockup-view-model[data-ytkit-lockup-channels]');
                const tagged = parseLockupChannels?.(lockup?.getAttribute?.('data-ytkit-lockup-channels'));
                if (tagged && tagged.videoId === videoId) {
                    for (const channel of tagged.channels) this._learnHandle(channel.handle, channel.channelId);
                    return tagged.channels.map((channel) => channel.channelId);
                }
                const linked = [];
                for (const link of host?.querySelectorAll?.('a[href*="/channel/UC"]') || []) {
                    const id = /\/channel\/(UC[A-Za-z0-9_-]{22})(?![A-Za-z0-9_-])/.exec(link.getAttribute?.('href') || '')?.[1];
                    if (id) linked.push(id);
                }
                if (linked.length) return linked;
                if (record?.channelId) return [record.channelId];
                const learned = record?.handle ? this._handles.get(record.handle) : null;
                return learned ? [learned] : [];
            },

            _isExcepted(channelIds) {
                const ids = Array.isArray(channelIds) ? channelIds : [channelIds];
                return ids.some((channelId) => Boolean(channelId && this._exceptions?.has(channelId)));
            },

            // DeArrow copies whatever the heading shows when it draws, and
            // swaps its copy on a re-render. Every pass points the live copy
            // at both titles, so its hover and the tab-title sync stay right
            // whichever feature got there first.
            _syncDearrowCopy(el, state) {
                const copy = this._dearrowCopy(el);
                if (copy) {
                    copy.setAttribute('data-ytkit-orig-title', state.original);
                    copy.setAttribute('data-ytkit-rendered-title', state.translated);
                    if (copy.title === state.translated) copy.title = state.original;
                }
                state.dearrow = copy;
            },

            // Puts back what YouTube rendered, on teardown or when a channel
            // becomes an exception.
            _restoreTitle(el) {
                const state = this._written?.get(el);
                if (!state) return;
                this._written.delete(el);
                el.removeAttribute('ytkit-antitranslate');
                state.undo();
                for (const [node, name, value] of state.attributes) node.setAttribute(name, value);
                // The live copy, in case DeArrow swapped it since the last pass.
                const copy = this._dearrowCopy(el) || state.dearrow;
                if (copy) {
                    copy.setAttribute('data-ytkit-orig-title', state.translated);
                    copy.removeAttribute('data-ytkit-rendered-title');
                    if (copy.title === state.original) copy.title = state.translated;
                }
            },

            _writeTitle(el, videoId, original) {
                const target = this._textTarget(el);
                const displayed = String(target.textContent || '').trim();
                const prior = this._written.get(el);
                const same = prior && prior.videoId === videoId ? prior : null;
                if (!titlesDiffer?.(displayed, original)) {
                    if (same) this._syncDearrowCopy(el, same);
                    return false;
                }
                const count = same ? same.count : 0;
                if (count >= this._MAX_WRITES_PER_TITLE) return false;
                const attributes = [];
                const swap = (node, name) => {
                    const value = node?.getAttribute?.(name);
                    if (typeof value !== 'string' || !value.includes(displayed)) return;
                    attributes.push([node, name, value]);
                    node.setAttribute(name, value.replace(displayed, () => original));
                };
                swap(el, 'title');
                swap(el, 'aria-label');
                swap(el.closest?.('h3[title]'), 'title');
                const undo = writePageText(target, original);
                el.setAttribute('ytkit-antitranslate', videoId);
                const state = {
                    videoId,
                    undo,
                    original,
                    translated: displayed,
                    attributes: same ? same.attributes.concat(attributes) : attributes,
                    dearrow: null,
                    count: count + 1
                };
                this._syncDearrowCopy(el, state);
                this._written.set(el, state);
                return true;
            },

            _applyRecord(el, videoId, record) {
                if (!record?.title) return;
                if (this._isExcepted(this._channelsFor(el, videoId, record))) return;
                this._writeTitle(el, videoId, record.title);
            },

            _lookup(el, videoId, budget) {
                if (budget.left <= 0) return;
                budget.left -= 1;
                const generation = this._generation;
                this._resolver.request(videoId).then((record) => {
                    // Teardown, a navigation, or YouTube reusing the card for
                    // another video since: this answer is for nobody.
                    if (!this._resolver || generation !== this._generation) return;
                    if (el.isConnected === false || this._cardVideoId(el) !== videoId) return;
                    this._applyRecord(el, videoId, record);
                }, (error) => {
                    log(`title lookup rejected: ${error?.message || error}`);
                });
            },

            _processCard(el, budget) {
                const videoId = this._cardVideoId(el);
                if (!videoId) return;
                const state = this._written.get(el);
                if (state && state.videoId !== videoId) {
                    // Renderer reuse: the old video's original has nothing to
                    // do with what the card shows now.
                    this._written.delete(el);
                    el.removeAttribute('ytkit-antitranslate');
                }
                const cached = this._resolver.peek(videoId);
                // The cached record counts too: an oEmbed answer may be the
                // only thing that named this card's channel.
                if (this._isExcepted(this._channelsFor(el, videoId, cached || null))) {
                    this._restoreTitle(el);
                    return;
                }
                const current = this._written.get(el);
                if (current) {
                    // Already restored. Only YouTube putting the translation
                    // back needs anything, and the original is known.
                    this._writeTitle(el, videoId, current.original);
                    return;
                }
                // Older cards keep the original in the title attribute. That
                // is free, so it goes first.
                const target = this._textTarget(el);
                const displayed = String(target.textContent || '').trim();
                // Normalize Clickbait Titles keeps the shouted title there,
                // which can still be the last video's on a reused row.
                const attribute = el.hasAttribute?.('data-ytkit-normalized') ? '' : el.getAttribute?.('title') || '';
                if (attribute && titlesDiffer?.(displayed, attribute)) {
                    this._writeTitle(el, videoId, attribute);
                    return;
                }
                if (cached === undefined) this._lookup(el, videoId, budget);
                else if (cached) this._applyRecord(el, videoId, cached);
            },

            _playerDetails() {
                try {
                    return getPlayerResponse()?.videoDetails || null;
                } catch {
                    // reason: the page global can be unreadable; oEmbed covers it
                    return null;
                }
            },

            _processWatchTitle(budget) {
                const el = documentRef.querySelector(this._WATCH_TITLE_SELECTOR);
                const videoId = getVideoId();
                if (!el || !videoId) return;
                const state = this._written.get(el);
                if (state && state.videoId !== videoId) {
                    this._written.delete(el);
                    el.removeAttribute('ytkit-antitranslate');
                }
                // After an in-app navigation the global still describes the
                // first video, so it only counts for this one.
                const details = this._playerDetails();
                if (details?.videoId === videoId && typeof details.title === 'string' && details.title.trim()) {
                    if (this._isExcepted(details.channelId)) {
                        this._restoreTitle(el);
                        return;
                    }
                    this._writeTitle(el, videoId, details.title.trim());
                    return;
                }
                const cached = this._resolver.peek(videoId);
                if (cached === undefined) {
                    if (budget.left <= 0) return;
                    budget.left -= 1;
                    const generation = this._generation;
                    this._resolver.request(videoId).then((record) => {
                        if (!this._resolver || generation !== this._generation || getVideoId() !== videoId) return;
                        if (!record?.title || el.isConnected === false) return;
                        if (this._isExcepted(record.channelId || this._handles.get(record.handle))) return;
                        this._writeTitle(el, videoId, record.title);
                    }, (error) => {
                        log(`watch title lookup rejected: ${error?.message || error}`);
                    });
                } else if (cached?.title && !this._isExcepted(cached.channelId || this._handles.get(cached.handle))) {
                    this._writeTitle(el, videoId, cached.title);
                }
            },

            // The original comes from the player response, and after an in-app
            // navigation from the page's own data block for this video.
            // Channel exceptions are for titles only.
            _processDescription() {
                const videoId = getVideoId();
                if (!videoId) return;
                const shown = Array.from(documentRef.querySelectorAll(this._DESCRIPTION_SELECTOR))
                    .filter((el) => !el.parentElement.hasAttribute('ytkit-antitranslate'));
                if (!shown.length) return;
                const details = this._playerDetails();
                const original = (details?.videoId === videoId && details.shortDescription)
                    || readWatchDescription?.(documentRef, videoId)
                    || '';
                // A short one says too little to tell a translation by.
                if (original.trim().length <= 40) return;
                if (shown.every((el) => this._readsLikeOriginal(el, original))) return;
                // The open box stays empty until the viewer opens it. Filling
                // it now means the translation never flashes up there.
                shown.filter((el) => el.textContent.trim() || el.parentElement.getAttribute('id') === 'expanded')
                    .forEach((el) => this._showOriginalDescription(el.parentElement, original, videoId));
            },

            // Links don't count. YouTube shortens long addresses and puts a
            // video's title where its link was, translated or not. The folded
            // box holds the first lines only.
            _readsLikeOriginal(el, original) {
                const plain = (value) => value.normalize('NFC').replace(/\s+/g, ' ').trim();
                const source = plain(original);
                let all = 0;
                let found = 0;
                const read = (node) => {
                    if (node.nodeType !== 3) {
                        if (node.tagName !== 'A') Array.from(node.childNodes || []).forEach(read);
                        return;
                    }
                    for (const line of node.data.split('\n')) {
                        const text = plain(line).replace(/(?:…|\.{3})$/, '');
                        if (!/\p{L}/u.test(text)) continue;
                        all += text.length;
                        if (source.includes(text)) found += text.length;
                    }
                };
                read(el);
                return found >= all * 0.8;
            },

            // YouTube's own element is hidden and never written to: it keeps
            // updating what it drew, so text put in there would still be
            // showing on the next video. It also draws a new one each time the
            // description opens, so the box around it carries the mark.
            _showOriginalDescription(el, original, videoId) {
                const own = documentRef.createElement('span');
                own.className = 'ytkit-original-description';
                let at = 0;
                for (const match of original.matchAll(DESCRIPTION_LINKS)) {
                    const link = this._descriptionLink(match[0], videoId);
                    if (!link) continue;
                    own.append(original.slice(at, match.index), link);
                    at = match.index + link.textContent.length;
                }
                own.append(original.slice(at));
                el.prepend(own);
                el.setAttribute('ytkit-antitranslate', '1');
            },

            _descriptionLink(text, videoId) {
                const link = documentRef.createElement('a');
                if (/^\d/.test(text)) {
                    const seconds = text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
                    link.textContent = text;
                    link.href = `/watch?v=${videoId}&t=${seconds}s`;
                    link.addEventListener('click', (event) => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                        const player = documentRef.querySelector('#movie_player');
                        const video = player?.querySelector('video');
                        if (!video || player.classList.contains('ad-showing')) return;
                        event.preventDefault();
                        video.currentTime = seconds;
                        player.scrollIntoView({ block: 'nearest' });
                    });
                    return link;
                }
                // The sentence's own punctuation isn't part of the address.
                const address = text.replace(/[.,;:!?'’”]+$/, '').replace(/^([^(]*)\)+$/, '$1');
                try {
                    link.href = new URL(address).href;
                } catch {
                    // reason: not an address after all; it stays plain text
                    return null;
                }
                link.textContent = address;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                return link;
            },

            _removeOriginalDescriptions() {
                documentRef.querySelectorAll('.ytkit-original-description').forEach((own) => own.remove());
                documentRef.querySelectorAll('[ytkit-antitranslate="1"]').forEach((el) => el.removeAttribute('ytkit-antitranslate'));
            },

            _process() {
                if (!this._resolver) return;
                this._syncExceptions();
                const budget = { left: this._MAX_LOOKUPS_PER_PASS };
                // The watch title first: it's the one the viewer is reading.
                if (isWatchPage()) this._processWatchTitle(budget);
                documentRef.querySelectorAll(this._CARD_TITLE_SELECTOR).forEach((el) => this._processCard(el, budget));
                this._processDescription();
            },

            // oEmbed answers 401 when embedding is off. The player fallback
            // uses the client version this page is running, and none at all
            // when that can't be read.
            _buildPlayerRequest(videoId) {
                const clientVersion = getClientVersion() || '';
                if (!clientVersion) return null;
                const apiKey = getApiKey() || '';
                const query = /^[A-Za-z0-9_-]{10,}$/.test(apiKey) ? `?key=${encodeURIComponent(apiKey)}&prettyPrint=false` : '?prettyPrint=false';
                return {
                    url: `https://www.youtube.com/youtubei/v1/player${query}`,
                    init: {
                        method: 'POST',
                        credentials: 'omit',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion } }, videoId })
                    }
                };
            },

            init() {
                this._written = new WeakMap();
                this._styleElement = injectStyle(DESCRIPTION_STYLE, this.id, true);
                this._handles = new Map();
                this._exceptionsRaw = null;
                this._generation += 1;
                this._resolver = createOriginalTitleResolver?.({
                    fetch: fetchImpl,
                    buildPlayerRequest: (videoId) => this._buildPlayerRequest(videoId),
                    log
                }) || null;
                this._scheduleProcess(1500);
                addMutationRule(this.id, () => this._scheduleProcess(400));
                addNavigateRule('antiTranslate', () => {
                    // What was queued for the last page is for nobody now.
                    this._generation += 1;
                    this._resolver?.cancelPending();
                    // Descriptions are re-checked against the new video. Titles
                    // carry their video id, so a reused one is caught anyway.
                    this._removeOriginalDescriptions();
                    if (this._processTimer) clearTimeoutFn(this._processTimer);
                    this._processTimer = null;
                    this._scheduleProcess(2000);
                });
            },

            destroy() {
                if (this._processTimer) clearTimeoutFn(this._processTimer);
                this._processTimer = null;
                removeMutationRule(this.id);
                removeNavigateRule('antiTranslate');
                this._generation += 1;
                this._resolver?.close();
                this._resolver = null;
                this._removeOriginalDescriptions();
                documentRef.querySelectorAll('[ytkit-antitranslate]').forEach((el) => {
                    this._restoreTitle(el);
                    el.removeAttribute('ytkit-antitranslate');
                });
                this._styleElement?.remove?.();
                this._styleElement = null;
                try {
                    publishBridgeAttribute(LOCKUP_TAGS_ATTR, 'off');
                } catch (_) { /* reason: teardown must finish even if the bridge is gone */ }
                this._written = null;
                this._handles = null;
                this._exceptions = null;
                this._exceptionsRaw = null;
            }
        };

        const exceptionsFeature = {
            id: 'antiTranslateChannelExceptions',
            name: t('feature_antiTranslateChannelExceptions_name', 'Keep Translated Titles For'),
            description: t('feature_antiTranslateChannelExceptions_desc', 'Channels whose titles stay the way YouTube shows them. Put one channel ID (UC...) or /channel/ link on each line, not a @name, since those can change owners.'),
            group: 'Content',
            icon: 'languages',
            isSubFeature: true,
            parentId: 'antiTranslate',
            type: 'textarea',
            // i18n-static: an example channel id, not prose
            placeholder: 'UCxxxxxxxxxxxxxxxxxxxxxx',
            settingKey: 'antiTranslateChannelExceptions',
            textFormat: t('antiTranslateChannelExceptionsTextFormat', 'Use a channel ID that starts with UC, or a /channel/ link.'),
            unusableEntries: (text) => text.split(/[\n,]+/).map((entry) => entry.trim())
                .filter((entry) => entry && parseChannelExceptions && !parseChannelExceptions(entry).length),
            dependsOn: 'antiTranslate',
            init() { /* the parent reads the list on every pass */ },
            destroy() { /* textarea, no runtime side effects of its own */ }
        };

        return [titlesFeature, exceptionsFeature];
    }

    // Keep First Titles and Thumbnails. YouTube's Test & compare shows one
    // video under several titles and thumbnails, and creators rename videos
    // after they publish. The first title and thumbnail a card showed are
    // kept (in memory only in a private window) and put back when a later
    // card shows another.
    //
    // A thumbnail is only swapped for one of the same size and format. Cards
    // load hq720, hqdefault, mqdefault or Shorts art, and only a _custom_N
    // twin of the same size is another version of the same picture. Only
    // addresses YouTube itself served are ever shown.
    //
    // DeArrow and Anti-Translate change titles on purpose, so while either
    // is on the titles are theirs. Thumbnails likewise belong to DeArrow's
    // thumbnail swap and to Anti-Translate Thumbnails while those are on.
    const FIRST_SEEN_KEY = 'ytkit-first-seen';
    const FIRST_SEEN_MAX_VIDEOS = 2000;
    const FIRST_SEEN_MAX_SIZES = 4;
    const FIRST_SEEN_MAX_TITLE = 300;
    const FIRST_SEEN_ATTR = 'data-ytkit-first-seen';
    const FIRST_SEEN_CARD_TITLES = [
        '#video-title:not(.daCustomTitle):not([data-ytkit-dearrow-title])',
        'a.ytLockupMetadataViewModelTitle:not(.daCustomTitle):not([data-ytkit-dearrow-title])',
        'a.yt-lockup-metadata-view-model__title:not(.daCustomTitle):not([data-ytkit-dearrow-title])'
    ].join(', ');
    const FIRST_SEEN_CARD_HOSTS = 'yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer';
    const FIRST_SEEN_THUMBS = 'yt-thumbnail-view-model img, ytd-thumbnail img, #thumbnail img';

    function createFirstSeenFeature(deps = {}) {
        const core = globalThis.YTKitCore || {};
        const {
            documentRef = globalThis.document,
            readSetting = () => undefined,
            storageReadJSON = (_key, fallback) => fallback,
            storageWriteJSON = () => {},
            addMutationRule = () => {},
            removeMutationRule = () => {},
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            setTimeoutFn = (callback, delay) => globalThis.setTimeout(callback, delay),
            clearTimeoutFn = (handle) => globalThis.clearTimeout(handle),
            writePageText = core.writePageText,
            titlesDiffer = core.titlesDiffer,
            parseThumbnailUrl = core.parseThumbnailUrl,
            log = () => {},
            t = (_key, fallback) => fallback
        } = deps;

        // Size and format name the picture slot, the _custom_N suffix names
        // which version of it.
        const thumbParts = (url) => {
            const parsed = parseThumbnailUrl?.(url);
            if (!parsed) return null;
            const variant = /_custom_\d+$/.exec(parsed.quality)?.[0] || '';
            const size = `${parsed.webp ? 'vi_webp' : 'vi'}/${parsed.quality.slice(0, parsed.quality.length - variant.length)}`;
            return { videoId: parsed.videoId, size, variant };
        };

        const cardVideoId = (el) => {
            const anchor = el.matches?.('a[href]') ? el : el.closest?.('a[href]');
            const href = String(anchor?.getAttribute?.('href') || '');
            // A Mix or playlist card links to its first video, whose title
            // isn't the card's. A row inside the playlist is that video.
            if (/[?&]list=/.test(href) && !el.closest?.('ytd-playlist-video-renderer, ytd-playlist-panel-video-renderer')) return null;
            const match = /[?&]v=([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(href)
                || /\/shorts\/([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(href);
            return match ? match[1] : null;
        };

        // A lockup title keeps its typography on one inner span.
        const textTarget = (el) => {
            const only = el.children?.length === 1 ? el.children[0] : null;
            return only?.tagName === 'SPAN' ? only : el;
        };

        return {
            id: 'keepFirstSeenTitles',
            name: t('feature_keepFirstSeenTitles_name', 'Keep First Titles and Thumbnails'),
            description: t('feature_keepFirstSeenTitles_desc', 'Keeps showing the first title and thumbnail you saw for each video when YouTube tests others or the creator changes them. It remembers up to 2,000 videos on this device. DeArrow and Anti-Translate come first while they\'re on.'),
            group: 'Content',
            icon: 'history',
            _MAX_WRITES_PER_TITLE: 3,
            _timer: null,
            _saveTimer: null,
            _store: null,
            _titles: null,
            _thumbs: null,
            _onThumbError: null,

            _schedule(delay = 400) {
                if (this._timer) return;
                this._timer = setTimeoutFn(() => {
                    this._timer = null;
                    this._process();
                }, delay);
            },

            _read() {
                const raw = storageReadJSON(FIRST_SEEN_KEY, null);
                const store = new Map();
                if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return store;
                for (const [videoId, entry] of Object.entries(raw)) {
                    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !entry || typeof entry !== 'object') continue;
                    const thumbs = {};
                    for (const [size, url] of Object.entries(entry.i || {})) {
                        if (typeof url === 'string' && thumbParts(url)?.videoId === videoId) thumbs[size] = url;
                    }
                    store.set(videoId, { t: typeof entry.t === 'string' ? entry.t.slice(0, FIRST_SEEN_MAX_TITLE) : '', i: thumbs });
                }
                while (store.size > FIRST_SEEN_MAX_VIDEOS) store.delete(store.keys().next().value);
                return store;
            },

            // Another tab may have recorded videos since this one loaded.
            // What it saw first stays first. Videos only it knows go in
            // front, so the cap drops those (and any this tab let go of)
            // before this tab's own.
            _save() {
                if (!this._store) return;
                const merged = new Map();
                for (const [videoId, theirs] of this._read()) {
                    const mine = this._store.get(videoId);
                    if (!mine) {
                        merged.set(videoId, theirs);
                        continue;
                    }
                    if (theirs.t) mine.t = theirs.t;
                    Object.assign(mine.i, theirs.i);
                }
                for (const [videoId, entry] of this._store) merged.set(videoId, entry);
                while (merged.size > FIRST_SEEN_MAX_VIDEOS) merged.delete(merged.keys().next().value);
                this._store = merged;
                const kept = [...this._store].filter(([, entry]) => entry.t || Object.keys(entry.i).length);
                try {
                    storageWriteJSON(FIRST_SEEN_KEY, Object.fromEntries(kept));
                } catch (error) {
                    log(`first titles not saved: ${error?.message || error}`);
                }
            },

            _changed() {
                if (this._saveTimer) return;
                this._saveTimer = setTimeoutFn(() => {
                    this._saveTimer = null;
                    this._save();
                }, 2000);
            },

            // Oldest first out once the store is full.
            _remember(videoId) {
                let entry = this._store.get(videoId);
                if (entry) return entry;
                if (this._store.size >= FIRST_SEEN_MAX_VIDEOS) this._store.delete(this._store.keys().next().value);
                entry = { t: '', i: {} };
                this._store.set(videoId, entry);
                return entry;
            },

            _titlesTaken() {
                return readSetting('antiTranslate') === true || readSetting('deArrow') === true;
            },

            _thumbsTaken() {
                return (readSetting('deArrow') === true && readSetting('daReplaceThumbs') === true)
                    || readSetting('antiTranslateThumbnails') === true;
            },

            _process() {
                if (!this._store) return;
                const titles = !this._titlesTaken();
                const thumbs = !this._thumbsTaken();
                documentRef.querySelectorAll(FIRST_SEEN_CARD_TITLES).forEach((el) => this._processCard(el, titles, thumbs));
            },

            _processCard(el, titles, thumbs) {
                const videoId = cardVideoId(el);
                const written = this._titles.get(el);
                if (written && (written.videoId !== videoId || !titles)) this._restoreTitle(el);
                if (!videoId) return;
                const host = el.closest?.(FIRST_SEEN_CARD_HOSTS) || null;
                // The DeArrow extension's own crowd branding is on this card.
                if (host?.querySelector?.('.cbCustomTitle, .cbCustomThumbnailCanvas')) return;
                if (titles && !el.hasAttribute?.('data-ytkit-normalized') && !el.hasAttribute?.('ytkit-antitranslate')) {
                    this._keepTitle(el, videoId);
                }
                const img = thumbs ? host?.querySelector?.(FIRST_SEEN_THUMBS) : null;
                if (img) this._keepThumb(img, videoId);
            },

            _keepTitle(el, videoId) {
                const target = textTarget(el);
                const shown = String(target.textContent || '').trim();
                if (!shown) return;
                const prior = this._titles.get(el);
                const entry = this._store.get(videoId);
                if (!entry?.t) {
                    // Never record what this feature wrote itself.
                    if (prior) return;
                    this._remember(videoId).t = shown.slice(0, FIRST_SEEN_MAX_TITLE);
                    this._changed();
                    return;
                }
                if (!titlesDiffer?.(shown, entry.t)) return;
                // A renderer that keeps putting its title back gets three
                // writes, not a loop.
                const count = prior ? prior.count : 0;
                if (count >= this._MAX_WRITES_PER_TITLE) return;
                const attributes = prior ? prior.attributes : [];
                const swap = (node, name) => {
                    const value = node?.getAttribute?.(name);
                    if (typeof value !== 'string' || !value.includes(shown)) return;
                    attributes.push([node, name, value]);
                    node.setAttribute(name, value.replace(shown, () => entry.t));
                };
                swap(el, 'title');
                swap(el, 'aria-label');
                swap(el.closest?.('h3[title]'), 'title');
                const undo = writePageText(target, entry.t);
                el.setAttribute(FIRST_SEEN_ATTR, videoId);
                this._titles.set(el, { videoId, undo, attributes, count: count + 1 });
            },

            _restoreTitle(el) {
                const state = this._titles?.get(el);
                el.removeAttribute?.(FIRST_SEEN_ATTR);
                if (!state) return;
                this._titles.delete(el);
                state.undo?.();
                for (const [node, name, value] of state.attributes) node.setAttribute(name, value);
            },

            _keepThumb(img, videoId) {
                if (img.classList?.contains?.('da-replaced-thumb') || img.hasAttribute?.('data-ytkit-original-thumbnail')) return;
                // A srcset would win over the src written here.
                if (img.hasAttribute?.('srcset')) return;
                const src = img.getAttribute?.('src') || '';
                const state = this._thumbs.get(img);
                if (state && src === state.shown) return;
                if (state) {
                    // YouTube drew something newer into this image.
                    this._thumbs.delete(img);
                    img.removeAttribute?.(FIRST_SEEN_ATTR);
                }
                const parts = thumbParts(src);
                if (!parts || parts.videoId !== videoId) return;
                const entry = this._remember(videoId);
                const kept = entry.i[parts.size];
                if (!kept) {
                    if (Object.keys(entry.i).length < FIRST_SEEN_MAX_SIZES) {
                        entry.i[parts.size] = src;
                        this._changed();
                    }
                    return;
                }
                // The same picture under another query string stays as it is.
                if (kept === src || thumbParts(kept)?.variant === parts.variant) return;
                this._thumbs.set(img, { videoId, size: parts.size, shown: kept, rendered: src });
                img.setAttribute(FIRST_SEEN_ATTR, videoId);
                img.addEventListener?.('error', this._onThumbError);
                img.setAttribute('src', kept);
            },

            // The kept version is gone from YouTube's servers, so what YouTube
            // shows now becomes the one to keep.
            _thumbFailed(img) {
                const state = this._thumbs?.get(img);
                if (!state || img.getAttribute?.('src') !== state.shown) return;
                this._restoreThumb(img);
                const entry = this._store?.get(state.videoId);
                if (entry?.i[state.size] === state.shown) {
                    entry.i[state.size] = state.rendered;
                    this._changed();
                }
            },

            _restoreThumb(img) {
                const state = this._thumbs?.get(img);
                img.removeAttribute?.(FIRST_SEEN_ATTR);
                img.removeEventListener?.('error', this._onThumbError);
                if (!state) return;
                this._thumbs.delete(img);
                if (img.getAttribute?.('src') === state.shown) img.setAttribute('src', state.rendered);
            },

            init() {
                this._store = this._read();
                this._titles = new WeakMap();
                this._thumbs = new WeakMap();
                this._onThumbError = (event) => this._thumbFailed(event?.currentTarget || event?.target);
                this._schedule(1000);
                addMutationRule(this.id, () => this._schedule(400));
                // Cards carry their video id, so a new page needs only a pass.
                addNavigateRule(this.id, () => this._schedule(1200));
            },

            destroy() {
                if (this._timer) clearTimeoutFn(this._timer);
                this._timer = null;
                removeMutationRule(this.id);
                removeNavigateRule(this.id);
                if (this._saveTimer) {
                    clearTimeoutFn(this._saveTimer);
                    this._saveTimer = null;
                    this._save();
                }
                documentRef.querySelectorAll(`[${FIRST_SEEN_ATTR}]`).forEach((el) => {
                    if (el.tagName === 'IMG') this._restoreThumb(el);
                    else this._restoreTitle(el);
                });
                this._store = null;
                this._titles = null;
                this._thumbs = null;
                this._onThumbError = null;
            }
        };
    }

    const api = Object.freeze({
        createAntiTranslateFeatures,
        createFirstSeenFeature,
        FIRST_SEEN_KEY,
        LOCKUP_TAGS_ATTR
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.antiTranslate = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
