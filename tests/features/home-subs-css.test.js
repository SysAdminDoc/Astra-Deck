'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

test('Home/Subs CSS peeled module exports builder functions', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'home-subs-css', 'index.js'), 'utf8');
    assert.match(modSrc, /YTKitFeatures/,
        'Module must register on the YTKitFeatures namespace');
    assert.match(modSrc, /homeSubsCss|buildHide/i,
        'Module must export CSS builder functions for home/subs features');
});

test('Home/Subs CSS module covers expected feature IDs', () => {
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'home-subs-css', 'index.js'), 'utf8');
    // These are the features documented as bundled in the home-subs-css peel
    const expectedIds = ['hideCreateButton', 'hideVoiceSearch', 'widenSearchBar',
        'disablePlayOnHover', 'fullWidthSubscriptions', 'hideSubscriptionOptions',
        'listFeedLayout'];
    let found = 0;
    for (const id of expectedIds) {
        if (modSrc.includes(id)) found++;
    }
    assert.ok(found >= 3,
        `Module should reference at least 3 of the 7 bundled home/subs features (found ${found})`);
});

test('listFeedLayout covers the three feed surfaces and modern card metadata', () => {
    const mod = require('../../extension/features/home-subs-css/index.js');
    const css = mod.buildListFeedLayoutCss();
    for (const marker of [
        'page-subtype="home"',
        'page-subtype="subscriptions"',
        'page-subtype="search"',
        'grid-template-columns',
        'yt-lockup-view-model',
        'yt-lockup-metadata-view-model',
        '#details'
    ]) {
        assert.ok(css.includes(marker), `listFeedLayout CSS must contain ${marker}`);
    }
});

/** Rules as { selectors, body, media }. The sheet ends in one @media block. */
function cssRules(css) {
    const at = css.indexOf('@media');
    const chunks = at === -1
        ? [[css, '']]
        : [[css.slice(0, at), ''], [css.slice(css.indexOf('{', at) + 1), css.slice(at, css.indexOf('{', at)).trim()]];
    const rules = [];
    for (const [chunk, media] of chunks) {
        for (const match of chunk.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            rules.push({
                // Commas inside :not(...)/:has(...) don't separate selectors.
                selectors: match[1].split(/,(?![^(]*\))/).map((part) => part.trim().replace(/\s+/g, ' ')),
                body: match[2].replace(/\s+/g, ' ').trim(),
                media
            });
        }
    }
    return rules;
}

test('listFeedLayout puts the 2026-09 lockup in a row on Home and channel video grids', () => {
    // The 2026-09 lockup nests the thumbnail link and the metadata inside
    // .ytLockupViewModelHost, so the rules on yt-lockup-view-model's direct
    // children never matched and each card sat in the narrow thumbnail column.
    const html = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'feed-card-layouts-2026-10.html'), 'utf8');
    const channelCard = html.split('<!-- lockup: channel videos grid -->')[1].split('<!--')[0];
    assert.match(channelCard, /<yt-lockup-view-model[^>]*><div class="ytLockupViewModelHost[^"]*"><a [^>]*class="ytLockupViewModelContentImage"/,
        'the captured lockup still nests its thumbnail link inside the host');
    assert.match(channelCard, /<\/a><div class="ytLockupViewModelMetadata">/, 'with the metadata as the next sibling');

    delete require.cache[require.resolve('../../extension/features/home-subs-css/index.js')];
    const mod = require('../../extension/features/home-subs-css/index.js');
    const rules = cssRules(mod.buildListFeedLayoutCss());
    const declarations = (selector, media = '') => rules
        .filter((rule) => rule.media === media && rule.selectors.includes(selector))
        .map((rule) => rule.body)
        .join(' ');

    const GRID = '#contents.ytd-rich-grid-renderer';
    const channelGrid = 'ytd-browse[page-subtype="channels"] ytd-rich-grid-renderer:not(:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2)) > ' + GRID;
    for (const item of [
        `ytd-browse[page-subtype="home"] ${GRID} > ytd-rich-item-renderer`,
        `ytd-browse[page-subtype="subscriptions"]:not([data-ytkit-subscription-view]) ${GRID} > ytd-rich-item-renderer`,
        `${channelGrid} > ytd-rich-item-renderer`
    ]) {
        assert.match(declarations(`${item} .ytLockupViewModelHost`), /display: grid !important; grid-template-columns: minmax\(180px/, `${item}: the host is the row grid`);
        assert.match(declarations(`${item} yt-lockup-view-model > .ytLockupViewModelHost`), /grid-column: 1 \/ -1 !important/, `${item}: the host spans its lockup's grid`);
        assert.match(declarations(`${item} .ytLockupViewModelHost > .ytLockupViewModelContentImage`), /grid-column: 1 !important/, `${item}: thumbnail on the left`);
        assert.match(declarations(`${item} .ytLockupViewModelHost > .ytLockupViewModelMetadata`), /grid-column: 2 !important/, `${item}: details on the right`);
        assert.match(declarations(`${item} .ytLockupViewModelHost`, '@media (max-width: 700px)'), /grid-template-columns: minmax\(128px, 38vw\)/, `${item}: narrow column below 700px`);
    }
    assert.match(declarations(channelGrid), /flex-direction: column !important/, 'a channel video grid becomes one column');
    assert.ok(!rules.some((rule) => rule.selectors.some((selector) => selector.startsWith('ytd-browse[page-subtype="channels"]')
        && !selector.startsWith(channelGrid))), 'channel rules reach grid items only, never Home-tab shelves or the Shorts grid');
    assert.match(declarations('ytd-search[page-subtype="search"] ytd-video-renderer #dismissible > .text-wrapper'), /grid-column: 2 !important/,
        'a search result keeps its text beside the thumbnail');

    const spec = mod.LIFECYCLE_SPECS.find((entry) => entry.id === 'listFeedLayout');
    assert.deepEqual([...spec.pageScopes], ['home', 'subscriptions', 'search', 'channel']);
});

test('listFeedLayout steps aside on Subscriptions once the View switcher is mounted', () => {
    // Subscription View Controls stamps data-ytkit-subscription-view on the
    // page. With List Feed Layout on too, the switcher read Grid over a list
    // and its Grid button did nothing.
    delete require.cache[require.resolve('../../extension/features/home-subs-css/index.js')];
    const mod = require('../../extension/features/home-subs-css/index.js');
    const layout = cssRules(mod.buildListFeedLayoutCss())
        .filter((rule) => !/-webkit-line-clamp/.test(rule.body));
    const subsSelectors = layout.flatMap((rule) => rule.selectors)
        .filter((selector) => selector.includes('page-subtype="subscriptions"'));
    assert.ok(subsSelectors.length > 0);
    for (const selector of subsSelectors) {
        assert.ok(selector.includes(':not([data-ytkit-subscription-view])'), `${selector} must yield to the switcher`);
    }
    const grid = mod.buildFeedGridCss('subscriptions');
    assert.match(grid, /:is\(body:not\(\.ytkit-listFeedLayout\) \*, \[data-ytkit-subscription-view="grid"\]\) #contents\.ytd-rich-grid-renderer/,
        'the switcher set to Grid keeps the workspace grid even with List Feed Layout on');
    assert.match(mod.buildFeedGridCss('home'), /body:not\(\.ytkit-listFeedLayout\) ytd-browse\[page-subtype="home"\]/, 'Home is unchanged');
});

test('listFeedLayout never shows a card Video Hider hid', () => {
    // The list rule's display: block !important on each card out-specified
    // the hider's .ytkit-video-hidden { display: none !important }, so every
    // hidden or filtered card came back once list mode was on.
    delete require.cache[require.resolve('../../extension/features/home-subs-css/index.js')];
    const mod = require('../../extension/features/home-subs-css/index.js');
    const cardEnd = /(?:ytd-rich-item-renderer|ytd-video-renderer|yt-lockup-view-model)(?::not\([^)]*\))*$/;
    const cardRules = cssRules(mod.buildListFeedLayoutCss())
        .filter((rule) => /\bdisplay:/.test(rule.body))
        .flatMap((rule) => rule.selectors.filter((selector) => cardEnd.test(selector)));
    assert.ok(cardRules.length >= 7, 'Home, Subscriptions and channel items plus search cards are styled');
    for (const selector of cardRules) {
        assert.ok(selector.endsWith(':not(.ytkit-video-hidden)'), `${selector} must leave hidden cards hidden`);
    }
});

test('hideCreateButton does not depend on the English aria-label alone', () => {
    // The label is English-only, so the toggle silently did nothing on the ten
    // other shipped locales. The "+" glyph path is identical in every language
    // (captured in mhtml/YouTube.mhtml) and is scoped to the masthead button
    // row so the signed-out Sign in button is not caught by it.
    const modSrc = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'home-subs-css', 'index.js'), 'utf8');
    const start = modSrc.indexOf('function buildHideCreateButtonCss');
    assert.ok(start > -1, 'the create-button rule builder must exist');
    const css = modSrc.slice(start, start + 900);
    assert.doesNotMatch(css, /button\[aria-label="Create"\]/,
        'the module must not depend on the English label');
    assert.match(css, /ytd-masthead #buttons ytd-button-renderer:has\(path\[d\^="M12 3a1 1 0 00-1 1v7H4"\]\)/,
        'a language-independent glyph anchor must exist');
});

// ── Views on Their Own Line ─────────────────────────────────────────

const VIEWS_ROW_SCOPE = 'ytd-browse:is([page-subtype="home"], [page-subtype="subscriptions"]) ytd-rich-item-renderer';
const VIEWS_ROW = `${VIEWS_ROW_SCOPE} .ytContentMetadataViewModelMetadataRow:has(> .ytContentMetadataViewModelDelimiter + .ytContentMetadataViewModelLeadingIcon)`;

/** The class lists of each metadata row's direct children, in order. */
function metadataRows(html) {
    const rows = [];
    const tagRe = /<(\/?)([a-z][\w-]*)([^>]*)>/g;
    let current = null;
    let depth = 0;
    for (const match of html.matchAll(tagRe)) {
        const [, closing, , attrs] = match;
        const classes = (/class="([^"]*)"/.exec(attrs)?.[1] || '').split(/\s+/).filter(Boolean);
        if (!current) {
            if (!closing && classes.includes('ytContentMetadataViewModelMetadataRow')) {
                current = [];
                depth = 0;
            }
            continue;
        }
        if (closing) {
            if (depth === 0) {
                rows.push(current);
                current = null;
            } else {
                depth -= 1;
            }
            continue;
        }
        if (depth === 0) current.push(classes);
        depth += 1;
    }
    return rows;
}

// What `:has(> .Delimiter + .LeadingIcon)` asks of a row.
const breaksBeforeEye = (children) => children.some((classes, index) =>
    classes.includes('ytContentMetadataViewModelDelimiter')
    && (children[index + 1] || []).includes('ytContentMetadataViewModelLeadingIcon'));

test('views on their own line breaks only the one-row card, at the delimiter in front of the eye icon', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'feed-views-row-2026-10.html'), 'utf8');
    const [oneRowHtml, twoRowHtml] = html.split('<!-- two rows -->');
    const oneRow = metadataRows(oneRowHtml.split('<!-- one row -->')[1]);
    assert.equal(oneRow.length, 1);
    assert.equal(breaksBeforeEye(oneRow[0]), true);
    assert.ok(oneRow[0][0].includes('ytContentMetadataViewModelMetadataText'), 'the channel name is the first child the ellipsis rule takes');
    assert.ok(oneRow[0][1].includes('ytContentMetadataViewModelIcon'), 'and the badge stays beside it');

    const twoRows = metadataRows(twoRowHtml);
    assert.ok(twoRows.length >= 2);
    assert.deepEqual(twoRows.filter(breaksBeforeEye), [], 'a card that already prints views on a row of its own is left alone');
    assert.ok(twoRows[1][0].includes('ytContentMetadataViewModelLeadingIcon'), 'there the eye icon starts its own row');
});

test('views on their own line wraps the row, caps the channel name and turns the delimiter into the line break', () => {
    const mod = require('../../extension/features/home-subs-css/index.js');
    const css = mod.buildViewsOnSeparateLineCss();
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((match) => ({
        selector: match[1].trim().replace(/\s+/g, ' '),
        body: match[2].replace(/\s+/g, ' ').trim()
    }));
    assert.deepEqual(rules.map((rule) => rule.selector), [
        VIEWS_ROW,
        `${VIEWS_ROW} > .ytContentMetadataViewModelMetadataText:first-child`,
        `${VIEWS_ROW} > .ytContentMetadataViewModelDelimiter:has(+ .ytContentMetadataViewModelLeadingIcon)`
    ]);
    assert.match(rules[0].body, /flex-wrap: wrap !important/);
    assert.match(rules[1].body, /max-width: calc\(100% - 20px\) !important/);
    assert.match(rules[1].body, /text-overflow: ellipsis !important/);
    assert.match(rules[2].body, /flex-basis: 100% !important/);
    assert.match(rules[2].body, /height: 0 !important/);
    assert.doesNotMatch(css, /display: none/, 'the verified badge and the eye icon both stay');

    const spec = mod.LIFECYCLE_SPECS.find((entry) => entry.id === 'viewsOnSeparateLine');
    assert.deepEqual([...spec.pageScopes], ['home', 'subscriptions']);
});

test('views on their own line ships off, and the monolith fallback carries the same rules', () => {
    const schema = require('../../extension/core/settings-schema.js');
    const entry = schema.SETTINGS_SCHEMA.find((setting) => setting.key === 'viewsOnSeparateLine');
    assert.equal(entry.defaultValue, false);
    assert.equal(entry.category, 'feed');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'default-settings.json'), 'utf8'));
    assert.equal(defaults.viewsOnSeparateLine, false);

    // The runtime skips this module when none of its gating settings is on,
    // and the feature array fixes its CSS when it is built.
    const ytkit = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const fallback = /buildViewsOnSeparateLineCss\?\.\(\)\s*\|\|\s*`([^`]+)`/.exec(ytkit);
    assert.ok(fallback, 'ytkit.js must carry a fallback for viewsOnSeparateLine');
    const normalize = (text) => text.replace(/\s+/g, ' ').trim();
    const mod = require('../../extension/features/home-subs-css/index.js');
    assert.equal(normalize(fallback[1]), normalize(mod.buildViewsOnSeparateLineCss()));
});

test('Disable Hover Preview leaves nothing of the signed-in preview over the thumbnail', () => {
    // Captured signed in on Subscriptions and Home, 2026-12-10: while a thumbnail
    // is hovered, ytd-app > div#video-preview > ytd-video-preview-loader holds an
    // empty div.ytdVideoPreviewLoaderVideoPreviewContainer laid over that
    // thumbnail, beside ytd-video-preview (the player). With only
    // ytd-video-preview hidden, elementFromPoint at the thumbnail's center was the
    // container, not the thumbnail link, and 0 of 3 clicks opened the video.
    const hiddenBy = (css) => new Set(cssRules(css)
        .filter((rule) => /display: none !important/.test(rule.body))
        .flatMap((rule) => rule.selectors));
    delete require.cache[require.resolve('../../extension/features/home-subs-css/index.js')];
    const mod = require('../../extension/features/home-subs-css/index.js');
    const hidden = hiddenBy(mod.buildDisablePlayOnHoverCss());
    assert.ok(hidden.has('ytd-video-preview-loader'),
        'the loader host (and so the container over the thumbnail) is hidden');
    assert.ok(hidden.has('ytd-video-preview'), 'the preview player stays hidden for layouts without the loader');

    // The feature array keeps its own copy of the CSS for when the module is missing.
    const ytkit = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const fallback = /buildDisablePlayOnHoverCss\(\)\)\s*\|\|\s*`([^`]+)`/.exec(ytkit);
    assert.ok(fallback, 'ytkit.js must carry a fallback for disablePlayOnHover');
    assert.deepEqual([...hiddenBy(fallback[1])].sort(), [...hidden].sort());
});

// ── Disable Hover Preview: pausing the hidden preview ───────────────

const { FakeElement } = require('../helpers/feed-dom');

/** A video element that records pause() calls and fires nothing on its own. */
function fakeVideo() {
    const video = new FakeElement('video', { class: 'video-stream html5-main-video' });
    video.paused = true;
    video.pauseCalls = 0;
    video.pause = () => { video.pauseCalls += 1; video.paused = true; };
    return video;
}

/**
 * The signed-in page as captured 2026-12-18: ytd-app holds the hover preview
 * (#video-preview > ytd-video-preview-loader > ytd-video-preview > player) and
 * the watch page's ytd-watch-flexy (#movie_player) side by side, plus a feed
 * card whose thumbnail the pointer rests on.
 */
function hoverPage(pathname = '/feed/subscriptions') {
    const body = new FakeElement('body');
    const app = body.appendChild(new FakeElement('ytd-app'));
    const preview = fakeVideo();
    app.appendChild(new FakeElement('div', { id: 'video-preview' }))
        .appendChild(new FakeElement('ytd-video-preview-loader', { class: 'ytdVideoPreviewLoaderHost' }))
        .appendChild(new FakeElement('ytd-video-preview', { class: 'ytdVideoPreviewHost' }))
        .appendChild(new FakeElement('div', { class: 'ytdVideoPreviewPlayerContainer' }))
        .appendChild(new FakeElement('div', { id: 'inline-preview-player', class: 'html5-video-player' }))
        .appendChild(preview);
    const watch = fakeVideo();
    app.appendChild(new FakeElement('ytd-page-manager', { id: 'page-manager' }))
        .appendChild(new FakeElement('ytd-watch-flexy'))
        .appendChild(new FakeElement('ytd-player', { id: 'ytd-player' }))
        .appendChild(new FakeElement('div', { id: 'movie_player', class: 'html5-video-player' }))
        .appendChild(watch);
    const mini = fakeVideo();
    app.appendChild(new FakeElement('ytd-miniplayer')).appendChild(mini);
    const loose = fakeVideo();
    body.appendChild(new FakeElement('div', { id: 'some-other-player' })).appendChild(loose);
    const grid = body.appendChild(new FakeElement('ytd-rich-grid-renderer'));
    const cardA = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    const thumbA = cardA.appendChild(new FakeElement('yt-lockup-view-model'))
        .appendChild(new FakeElement('a', { class: 'ytLockupViewModelContentImage', href: '/watch?v=aaaaaaaaaaa' }));
    const cardB = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    const thumbB = cardB.appendChild(new FakeElement('yt-lockup-view-model'))
        .appendChild(new FakeElement('a', { class: 'ytLockupViewModelContentImage', href: '/watch?v=bbbbbbbbbbb' }));
    const masthead = body.appendChild(new FakeElement('ytd-masthead'));

    const listeners = new Map();
    const document = {
        body,
        querySelectorAll: (selector) => body.querySelectorAll(selector),
        addEventListener(type, handler, options) {
            if (!listeners.has(type)) listeners.set(type, new Map());
            listeners.get(type).set(handler, options);
        },
        removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
        fire(type, target) {
            for (const handler of [...(listeners.get(type)?.keys() || [])]) handler({ type, target });
        },
        listenerCount: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
        optionsFor: (type) => [...(listeners.get(type)?.values() || [])]
    };
    const env = { document, location: { pathname } };
    /** What the browser does when a video starts: paused flips, then play fires. */
    const play = (video) => {
        video.paused = false;
        document.fire('play', video);
        return video.paused;
    };
    return { env, document, preview, watch, mini, loose, thumbA, thumbB, masthead, play };
}

function freshHomeSubsModule() {
    delete require.cache[require.resolve('../../extension/features/home-subs-css/index.js')];
    return require('../../extension/features/home-subs-css/index.js');
}

test('Disable Hover Preview pauses a video that starts playing in the hidden preview, and nothing else', () => {
    const mod = freshHomeSubsModule();
    const page = hoverPage('/feed/subscriptions');
    const pause = mod.createHoverPreviewPause(page.env);
    assert.equal(pause.start(), true);
    // Media events do not bubble, so only a capture listener on the document sees them.
    for (const type of ['play', 'playing']) {
        const options = page.document.optionsFor(type);
        assert.equal(options.length, 1, `one ${type} listener`);
        assert.equal(options[0].capture, true, `the ${type} listener captures`);
    }

    assert.equal(page.play(page.preview), true, 'the hovered preview is paused as it starts');
    assert.equal(page.preview.pauseCalls, 1);
    // YouTube can leave the element unpaused and swap in the next preview's
    // source: that preview starts with playing alone.
    page.preview.paused = false;
    page.document.fire('playing', page.preview);
    assert.equal(page.preview.paused, true, 'a preview that starts with only a playing event is paused too');
    assert.equal(page.preview.pauseCalls, 2);
    page.watch.paused = false;
    page.document.fire('playing', page.watch);
    assert.equal(page.watch.paused, false);
    page.watch.paused = true;
    assert.equal(page.play(page.watch), false, 'the watch player (#movie_player) keeps playing');
    assert.equal(page.play(page.mini), false, 'the miniplayer keeps playing');
    assert.equal(page.play(page.loose), false, 'a video outside the preview host keeps playing');
    assert.equal(page.watch.pauseCalls + page.mini.pauseCalls + page.loose.pauseCalls, 0);

    // A player under the preview host that is also a watch player is never touched.
    assert.equal(mod.isHoverPreviewVideo(page.preview), true);
    assert.equal(mod.isHoverPreviewVideo(page.watch), false);
    const handedOver = new FakeElement('div', { id: 'video-preview' });
    const moved = handedOver.appendChild(new FakeElement('div', { id: 'movie_player' })).appendChild(fakeVideo());
    assert.equal(mod.isHoverPreviewVideo(moved), false);
    assert.equal(mod.isHoverPreviewVideo(new FakeElement('div', { id: 'video-preview' })), false, 'only a video element');
    pause.stop();
});

test('Disable Hover Preview never pauses anything on a watch, Shorts, live or embed page', () => {
    const mod = freshHomeSubsModule();
    for (const pathname of ['/watch', '/shorts/abc', '/live/abc', '/embed/abc']) {
        const page = hoverPage(pathname);
        const pause = mod.createHoverPreviewPause(page.env);
        pause.start();
        assert.equal(page.play(page.preview), false, `${pathname}: a preview playing there is left alone`);
        assert.equal(page.preview.pauseCalls, 0);
        pause.stop();
    }
});

test('Disable Hover Preview stands down from a press until the next page or another card', () => {
    const mod = freshHomeSubsModule();
    const page = hoverPage('/');
    const pause = mod.createHoverPreviewPause(page.env);
    pause.start();

    // The press that opens the video: whatever YouTube carries from the
    // preview into the watch page must not be paused on the way.
    page.document.fire('pointerdown', page.thumbA);
    assert.equal(pause.isStandingDown(), true);
    assert.equal(page.play(page.preview), false, 'a preview the user pressed on plays');
    page.document.fire('click', page.thumbA);
    page.document.fire('yt-navigate-start', page.thumbA);
    page.document.fire('pointerover', page.masthead);
    assert.equal(pause.isStandingDown(), true, 'moving the pointer mid-navigation does not bring it back');
    page.preview.paused = true;
    assert.equal(page.play(page.preview), false);
    page.env.location.pathname = '/watch';
    page.document.fire('yt-navigate-finish', page.document.body);
    assert.equal(pause.isStandingDown(), false);
    assert.equal(page.preview.pauseCalls, 0, 'landing on the watch page pauses nothing');
    page.preview.paused = true;
    assert.equal(page.play(page.preview), false, 'nor does a preview that starts there');

    // Back on a feed, a middle or Ctrl click leaves the page where it was.
    page.env.location.pathname = '/';
    page.document.fire('yt-navigate-finish', page.document.body);
    page.preview.paused = true;
    assert.equal(page.play(page.preview), true);
    page.document.fire('pointerdown', page.thumbA);
    page.preview.paused = true;
    assert.equal(page.play(page.preview), false);
    page.document.fire('pointerover', page.thumbA);
    assert.equal(pause.isStandingDown(), true, 'still over the pressed card');
    page.document.fire('pointerover', page.thumbB);
    assert.equal(pause.isStandingDown(), false, 'another card brings it back');
    assert.equal(page.preview.paused, true, 'and the preview still playing from the press is paused then');
    page.preview.paused = true;
    assert.equal(page.play(page.preview), true);
    pause.stop();
});

test('Disable Hover Preview pauses a preview already playing when it starts, and stop() lets go of everything', () => {
    const mod = freshHomeSubsModule();
    const page = hoverPage('/results');
    page.preview.paused = false;
    page.watch.paused = false;
    const pause = mod.createHoverPreviewPause(page.env);
    pause.start();
    assert.equal(page.preview.paused, true, 'a preview playing when the feature turns on is paused');
    assert.equal(page.watch.paused, false);
    assert.equal(pause.start(), false, 'a second start adds nothing');
    assert.equal(page.document.listenerCount(), 7);

    pause.stop();
    assert.equal(pause.isRunning(), false);
    assert.equal(page.document.listenerCount(), 0, 'every listener is removed');
    page.preview.paused = true;
    assert.equal(page.play(page.preview), false, 'after stop a preview plays');
    assert.equal(mod.createHoverPreviewPause({}).start(), false, 'no document, nothing to do');
});

test('Disable Hover Preview runs the pause with its CSS and tears both down together', () => {
    const mod = freshHomeSubsModule();
    const entry = mod.LIFECYCLE_SPECS.find((spec) => spec.id === 'disablePlayOnHover');
    assert.deepEqual([...entry.pageScopes], ['home', 'subscriptions', 'search', 'channel']);
    assert.equal(typeof entry.getHoverPreviewPause, 'function', 'the registered spec carries the pause');

    const calls = [];
    const cssSpec = {
        id: 'disablePlayOnHover',
        pageScopes: Object.freeze(['home', 'subscriptions']),
        init: (ctx) => calls.push(['init', ctx.currentPage]),
        destroy: () => calls.push(['destroy'])
    };
    const page = hoverPage('/');
    const spec = mod.withHoverPreviewPause(cssSpec, page.env);
    spec.init({ currentPage: 'home' });
    assert.equal(spec.getHoverPreviewPause().isRunning(), true);
    assert.equal(page.play(page.preview), true);
    spec.init({ currentPage: 'subscriptions' });
    assert.equal(page.document.listenerCount(), 7, 'a second init replaces the first pause, never stacks one');
    spec.destroy({});
    assert.equal(spec.getHoverPreviewPause(), null);
    assert.equal(page.document.listenerCount(), 0);
    page.preview.paused = true;
    assert.equal(page.play(page.preview), false, 'turned off, the preview plays again');
    spec.init({ currentPage: 'watch' });
    assert.equal(spec.getHoverPreviewPause(), null, 'out of scope (the watch page) the pause never starts');
    assert.equal(page.document.listenerCount(), 0);
    assert.deepEqual(calls, [['init', 'home'], ['init', 'subscriptions'], ['destroy'], ['init', 'watch']],
        'the CSS spec still runs underneath');

    // The registered entry reads the page's own document.
    const saved = { document: globalThis.document, location: globalThis.location };
    const live = hoverPage('/feed/subscriptions');
    globalThis.document = live.document;
    globalThis.location = live.env.location;
    try {
        entry.init({ currentPage: 'subscriptions' });
        assert.equal(live.play(live.preview), true);
        entry.destroy({ currentPage: 'subscriptions' });
        assert.equal(live.document.listenerCount(), 0);
    } finally {
        if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
        if (saved.location === undefined) delete globalThis.location; else globalThis.location = saved.location;
    }
});

test('Widen Search Bar grows the search area in the module and the inline fallback alike', () => {
    const mod = require('../../extension/features/home-subs-css/index.js');
    const css = mod.buildWidenSearchBarCss();
    const center = cssRules(css).find((rule) => rule.selectors.includes('ytd-masthead #center'));
    assert.ok(center, 'the search area itself must grow, YouTube caps it at 732px');
    // YouTube's own rules use classes, so a plain element selector never wins.
    assert.match(center.body, /^flex: 1 1 \d+px !important;$/);
    // Negative margins pull the box under the logo and the header buttons.
    assert.doesNotMatch(css, /margin[^;]*-\d/);

    const ytkit = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    assert.ok(ytkit.includes(`|| \`${css}\``), 'the inline fallback must be the same rule');
});

/** Rules inside every `@media (max-width: Npx)` block that applies at `width`. */
function narrowRules(css, width) {
    const out = [];
    for (const match of css.matchAll(/@media \(max-width: (\d+)px\) \{\n([\s\S]*?)\n {8}\}/g)) {
        if (width <= Number(match[1])) out.push(...cssRules(match[2]));
    }
    return out;
}

test('header buttons fold on narrow windows so YouTube keeps its search box', () => {
    const ytkit = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const folded = (width) => narrowRules(ytkit, width)
        .filter((rule) => rule.body.includes('display: none !important'))
        .flatMap((rule) => rule.selectors)
        .filter((selector) => selector.includes('.ytkit-hide-all-group'));
    const label = '.ytkit-hide-all-group .ytkit-watch-action-btn__label';
    const idle = '.ytkit-hide-all-group .ytkit-watch-action-btn:disabled';
    const launcher = 'ytd-masthead:has(.ytkit-hide-all-group) .ytkit-ql-launcher';
    const restore = '.ytkit-hide-all-group .ytkit-hide-all-restore-btn';

    assert.deepEqual(folded(1100), []);
    assert.deepEqual(folded(1000), [label]);
    assert.deepEqual(folded(840), [label, idle]);
    // The YouTube logo beside the launcher opens the same page.
    assert.deepEqual(folded(760), [label, idle, launcher]);
    assert.ok(folded(720).includes(restore));
    // Hide All itself never goes away.
    assert.ok(!folded(400).some((selector) => /ytkit-hide-all-btn$/.test(selector)));
});

test('Hide "Most Relevant" takes the first plain video shelf and leaves the heading, Shorts and later shelves', () => {
    const { buildHideSubscriptionsRelevantShelfCss, LIFECYCLE_SPECS } = require('../../extension/features/home-subs-css/index.js');
    const shelf = '> #content > ytd-rich-shelf-renderer:not([is-shorts])';
    const rule = 'ytd-browse[page-subtype="subscriptions"] ytd-rich-grid-renderer > #contents > '
        + `ytd-rich-section-renderer:has(${shelf} #rich-shelf-header #icon[hidden])`
        + `:not(ytd-rich-section-renderer:has(${shelf}) ~ *)`;
    assert.equal(buildHideSubscriptionsRelevantShelfCss(), rule);
    assert.ok(LIFECYCLE_SPECS.some((spec) => spec.id === 'hideSubscriptionsRelevantShelf'));
    const ytkit = fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    assert.ok(ytkit.includes(`|| '${rule}'`), 'the inline fallback must be the same rule');

    // What the rule asks of each section, put to the captured feed.
    const html = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'subs-feed-sections-2026-12.html'), 'utf8');
    const sections = [...html.matchAll(/<ytd-rich-section-renderer data-t="(\w+)"[\s\S]*?<\/ytd-rich-section-renderer>/g)]
        .map(([markup, name]) => {
            const open = markup.match(/<div id="content"><ytd-rich-shelf-renderer([^>]*)>/);
            const plain = !!open && !/\bis-shorts\b/.test(open[1]);
            return { name, plain, emptyIcon: /<div id="rich-shelf-header">.*?<yt-icon id="icon" hidden/.test(markup) };
        });
    assert.deepEqual(sections.map((section) => section.name), ['heading', 'relevant', 'shorts', 'later']);
    const hidden = sections.filter((section, at) =>
        section.plain && section.emptyIcon && !sections.slice(0, at).some((earlier) => earlier.plain));
    assert.deepEqual(hidden.map((section) => section.name), ['relevant']);
});
