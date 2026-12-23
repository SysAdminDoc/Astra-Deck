'use strict';

// Per-area test bed for the Theater Split (`stickyVideo`) feature +
// its standalone userscript companion `theater-split.user.js`.
//
// NX12 modularization seed (v3.23.0). Future theater-split regressions
// land here; existing tests in `tests/hardening.test.js` migrate
// incrementally.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { sources, config, extractFeatureBlock, readTheaterSplitSource, userscriptBundles } = require('../helpers/source');
const { fakeTreeDocument } = require('../helpers/monolith');

const MODULE_PATH = '../../extension/features/sticky-video/index.js';
const STYLES_PATH = '../../extension/features/sticky-video-styles/index.js';

// The behaviour used to exist twice: once in the feature module and once as an
// inline fallback inside ytkit.js that every page load parsed and discarded.
// The fallback is a descriptor stub now, so the module IS the implementation
// and these assertions read it directly.
const MODULE_SOURCE = readTheaterSplitSource();

function loadModule() {
    const originalFeatures = globalThis.YTKitFeatures;
    delete require.cache[require.resolve(MODULE_PATH)];
    delete require.cache[require.resolve(STYLES_PATH)];
    globalThis.YTKitFeatures = {};
    const styles = require(STYLES_PATH);
    const mod = require(MODULE_PATH);
    const exported = globalThis.YTKitFeatures.stickyVideo;
    const exportedStyles = globalThis.YTKitFeatures.stickyVideoStyles;
    globalThis.YTKitFeatures = originalFeatures;
    return { mod, exported, styles, exportedStyles };
}

function extractTemplate(block, name) {
    const tick = String.fromCharCode(96);
    const needle = 'const ' + name + ' = ';
    const start = block.indexOf(needle);
    assert.ok(start > -1, 'stickyVideo block must declare ' + name);
    const open = block.indexOf(tick, start + needle.length);
    assert.ok(open > -1, name + ' must be a template literal fallback');
    for (let i = open + 1; i < block.length; i++) {
        if (block[i] === tick && block[i - 1] !== '\\') return block.slice(open + 1, i);
    }
    throw new Error('unterminated template literal: ' + name);
}

test('Theater Split userscript companion is present at v1.0.7 or later', () => {
    // The v3.20.3 H8 hardening pass closed a divider-drag SPA-nav
    // memory leak in v1.0.7. Make sure the shipped userscript hasn't
    // regressed to a pre-fix version.
    const userscriptPath = path.join(config.repoRoot, 'theater-split.user.js');
    const source = fs.readFileSync(userscriptPath, 'utf8');
    const versionMatch = source.match(/^\/\/\s*@version\s+(\S+)/m);
    assert.ok(versionMatch, 'theater-split.user.js must declare @version in its header');
    const [major, minor, patch] = versionMatch[1].split('.').map(Number);
    assert.ok(
        major > 1 || (major === 1 && (minor > 0 || (minor === 0 && patch >= 7))),
        `theater-split.user.js version ${versionMatch[1]} is below the v1.0.7 floor (H8 fix)`,
    );
});

test('stickyVideo + scoped CSS rules exist in the extension build', () => {
    // The extension build also ships theater-split functionality inline
    // (the userscript companion is the standalone artifact). Sanity
    // check that the inline path is still wired.
    assert.match(sources.ytkit, /stickyVideo/,
        'stickyVideo feature flag must exist in ytkit.js');
});

test('the Theater Split modules export the style builders and the factory', () => {
    const { mod, exported, styles, exportedStyles } = loadModule();
    assert.equal(typeof styles.buildSplitShellCss, 'function');
    assert.equal(typeof styles.buildSplitMetaCss, 'function');
    assert.equal(typeof styles.buildSplitCommentsCss, 'function');
    assert.equal(typeof mod.createStickyVideoFeature, 'function');
    assert.deepEqual(styles.STYLE_IDS, {
        shell: 'stickyVideo',
        meta: 'stickyVideo-meta-layout',
        comments: 'stickyVideo-comments'
    });
    assert.equal(typeof exportedStyles.buildSplitShellCss, 'function');
    assert.equal(typeof exported.createStickyVideoFeature, 'function');
});

test('Theater Split renders its divider and close action into the overlay it owns', () => {
    const { mod } = loadModule();
    const documentRef = fakeTreeDocument();
    const wrongTarget = documentRef.createElement('aside');
    const player = documentRef.createElement('div');
    player.id = 'player-container';
    const below = documentRef.createElement('div');
    below.id = 'below';
    documentRef.body.append(wrongTarget, player, below);
    const writes = [];
    const originalDocument = globalThis.document;
    const originalWindow = globalThis.window;
    const originalResizeObserver = globalThis.ResizeObserver;
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    globalThis.document = documentRef;
    globalThis.window = {
        innerWidth: 1440,
        addEventListener() {},
        removeEventListener() {},
        scrollTo() {}
    };
    globalThis.ResizeObserver = class {
        observe() {}
        disconnect() {}
    };
    globalThis.requestAnimationFrame = (callback) => {
        callback();
        return 1;
    };
    try {
        const feature = mod.createStickyVideoFeature({
            storageWrite: (key, value) => writes.push([key, value])
        });
        feature._triggerPlayerResize = () => {};
        feature._getPlayer = () => player;
        feature._getBelow = () => below;
        feature._getChatEl = () => null;
        feature._videoType = 'live';
        feature._mountOverlay();
        const overlay = feature._splitWrapper;

        assert.equal(overlay.parentElement, documentRef.body,
            'the production mount path must attach the overlay to the page body');
        assert.equal(documentRef.contains(overlay), true,
            'the overlay must exist in the connected page tree');
        assert.equal(wrongTarget.children.length, 0,
            'the placement oracle must reject a render redirected to a sibling');
        assert.deepEqual(overlay.children.map((child) => child.id), [
            'ytkit-split-left', 'ytkit-split-divider', 'ytkit-split-right'
        ]);

        const divider = overlay.querySelector('#ytkit-split-divider');
        assert.equal(divider.getAttribute('role'), 'separator');
        assert.equal(divider.getAttribute('aria-orientation'), 'vertical');
        assert.equal(divider.getAttribute('aria-valuemin'), '25');
        assert.equal(divider.getAttribute('aria-valuemax'), '100');
        assert.equal(divider.getAttribute('aria-valuenow'), '100');
        assert.equal(divider.getAttribute('aria-expanded'), 'false');
        assert.equal(divider.getAttribute('aria-hidden'), 'true');
        assert.equal(divider.tabIndex, -1);
        assert.equal(divider.querySelector('.ytkit-divider-pip').children.length, 3);

        feature._isSplit = true;
        feature._setDividerPanelState(divider, true, 68, true);
        divider.dispatchEvent({ type: 'keydown', key: 'ArrowLeft', preventDefault() {} });
        assert.equal(divider.getAttribute('aria-valuenow'), '66',
            'ArrowLeft must shrink the left pane through the live divider handler');
        assert.deepEqual(writes.at(-1), ['ytkit_split_ratio', 66]);

        const chat = documentRef.createElement('div');
        let resizedRightPct = null;
        feature._splitLiveHeader = documentRef.createElement('section');
        feature._ensureSplitLiveHeader = (rightPct) => {
            resizedRightPct = rightPct;
            return 196;
        };
        feature._getChatEl = () => chat;
        divider.dispatchEvent({ type: 'keydown', key: 'ArrowRight', preventDefault() {} });
        assert.equal(resizedRightPct, 32,
            'resizing a live split must remeasure the header at the new panel width');
        assert.equal(chat.style.getPropertyValue('top'), '196px',
            'resizing a live split must move chat below the remeasured header');
        assert.equal(chat.style.getPropertyValue('height'), 'calc(100vh - 196px)',
            'resizing a live split must preserve a non-overlapping chat height');
        feature._splitLiveHeader = null;
        feature._getChatEl = () => null;

        divider.dispatchEvent({ type: 'keydown', key: 'Enter', preventDefault() {} });
        assert.equal(feature._isSplit, false, 'Enter must collapse the comments pane');
        assert.equal(divider.getAttribute('aria-expanded'), 'false');
        assert.equal(divider.getAttribute('aria-hidden'), null);
        assert.equal(divider.dataset.ytkitPanelState, 'closed');
        assert.equal(divider.style.width, '20px', 'a click-collapse must keep the divider available');

        let reopened = 0;
        feature._expandSplit = () => {
            reopened += 1;
            feature._isSplit = true;
            feature._setDividerPanelState(divider, true, 66, true);
        };
        divider.dispatchEvent({ type: 'click', detail: 0, preventDefault() {} });
        assert.equal(reopened, 1, 'a synthetic accessible click must reopen comments');
        assert.equal(divider.getAttribute('aria-expanded'), 'true');

        const close = overlay.querySelector('#ytkit-split-close');
        assert.equal(close.tagName, 'BUTTON');
        assert.equal(close.getAttribute('aria-label'), 'Close side panel');
        let dismissed = null;
        feature._collapseSplit = (value) => { dismissed = value; };
        close.onclick();
        assert.equal(dismissed, true, 'the rendered close button must dismiss the split');

        feature._unmount();
        assert.equal(documentRef.contains(overlay), false,
            'the production teardown path must leave no overlay chrome behind');
    } finally {
        globalThis.document = originalDocument;
        globalThis.window = originalWindow;
        globalThis.ResizeObserver = originalResizeObserver;
        globalThis.requestAnimationFrame = originalRequestAnimationFrame;
    }
});

test('Theater Split width buttons resize by single clicks inside the divider bounds', () => {
    // WCAG 2.5.7: dragging the divider was the only pointer way to resize.
    const { mod, styles } = loadModule();
    const documentRef = fakeTreeDocument();
    const player = documentRef.createElement('div');
    const below = documentRef.createElement('div');
    documentRef.body.append(player, below);
    const writes = [];
    const saved = {
        document: globalThis.document,
        window: globalThis.window,
        ResizeObserver: globalThis.ResizeObserver,
        requestAnimationFrame: globalThis.requestAnimationFrame
    };
    globalThis.document = documentRef;
    globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {}, scrollTo() {} };
    globalThis.ResizeObserver = class { observe() {} disconnect() {} };
    globalThis.requestAnimationFrame = (callback) => { callback(); return 1; };
    try {
        const feature = mod.createStickyVideoFeature({ storageWrite: (key, value) => writes.push([key, value]) });
        let resizes = 0;
        feature._triggerPlayerResize = () => { resizes += 1; };
        feature._getPlayer = () => player;
        feature._getBelow = () => below;
        feature._getChatEl = () => null;
        feature._videoType = 'live';
        feature._mountOverlay();
        const overlay = feature._splitWrapper;
        const divider = overlay.querySelector('#ytkit-split-divider');
        const group = overlay.querySelector('#ytkit-split-width');
        assert.ok(group, 'the width controls render into the overlay');
        assert.equal(group.getAttribute('role'), 'group');
        assert.equal(group.getAttribute('aria-label'), 'Side panel width');
        const [wider, narrower] = group.querySelectorAll('.ytkit-split-width-btn');
        assert.equal(wider.tagName, 'BUTTON');
        assert.equal(wider.getAttribute('aria-label'), 'Wider side panel');
        assert.equal(narrower.getAttribute('aria-label'), 'Narrower side panel');
        const click = (btn) => btn.dispatchEvent({ type: 'click', detail: 1 });

        feature._isSplit = true;
        feature._setDividerPanelState(divider, true, 68, true);
        assert.equal(wider.disabled, false);
        assert.equal(narrower.disabled, false);
        click(wider);
        assert.equal(divider.getAttribute('aria-valuenow'), '63', 'one click widens the side panel by a step');
        assert.deepEqual(writes.at(-1), ['ytkit_split_ratio', 63], 'the new width persists');
        assert.equal(resizes, 1, 'the player is told to resize');
        click(narrower);
        click(narrower);
        assert.equal(divider.getAttribute('aria-valuenow'), '73');

        feature._setDividerPanelState(divider, true, 27, true);
        click(wider);
        assert.equal(divider.getAttribute('aria-valuenow'), '25', 'the step clamps to the 25% bound');
        assert.equal(wider.disabled, true, 'a button at its bound is disabled');
        const atBound = writes.length;
        click(wider);
        assert.equal(writes.length, atBound, 'pressing past the bound writes nothing');

        feature._setDividerPanelState(divider, true, 83, true);
        click(narrower);
        assert.equal(divider.getAttribute('aria-valuenow'), '85', 'the step clamps to the 85% bound');
        assert.equal(narrower.disabled, true);
        assert.equal(wider.disabled, false);

        feature._isSplit = false;
        feature._setDividerPanelState(divider, false, 100, true);
        assert.equal(wider.disabled, true, 'a collapsed split has no width to change');
        const collapsed = writes.length;
        click(narrower);
        assert.equal(writes.length, collapsed);

        const css = styles.buildSplitShellCss();
        assert.match(css, /html\.ytkit-split-active #ytkit-split-width \{[^}]*display: none !important;/,
            'the controls stay out of the way while the split is closed');
        assert.match(css, /html\.ytkit-split-active\.ytkit-split-open #ytkit-split-width \{ display: flex !important; \}/);
        assert.match(css, /\.ytkit-split-width-btn:focus-visible \{[^}]*outline: 2px solid/);

        feature._unmount();
        assert.equal(documentRef.contains(group), false, 'teardown takes the width controls with the overlay');
    } finally {
        globalThis.document = saved.document;
        globalThis.window = saved.window;
        globalThis.ResizeObserver = saved.ResizeObserver;
        globalThis.requestAnimationFrame = saved.requestAnimationFrame;
    }
});

test('Theater Split keeps the Watch Feed button reachable on VOD and live pages', () => {
    // The split hides #actions once it docks the owner controls, which took the
    // Watch Feed button, mounted in #top-level-buttons-computed, along with it.
    delete require.cache[require.resolve('../../extension/features/sticky-video-header/index.js')];
    const { createStickyVideoHeaderMethods } = require('../../extension/features/sticky-video-header/index.js');
    const styles = loadModule().styles;
    const documentRef = fakeTreeDocument();
    const make = (tag, attrs = {}, parent = null) => {
        const node = documentRef.createElement(tag);
        for (const [name, value] of Object.entries(attrs)) {
            if (name === 'class') node.className = value;
            else node.setAttribute(name, value);
        }
        node.getBoundingClientRect = () => ({ left: 0, top: 0, right: 120, bottom: 36, width: 120, height: 36 });
        if (parent) parent.appendChild(node);
        return node;
    };
    const below = make('div', { id: 'below' }, documentRef.body);
    const metadata = make('ytd-watch-metadata', {}, below);
    const topRow = make('div', { id: 'top-row' }, metadata);
    const owner = make('div', { id: 'owner' }, topRow);
    make('div', { id: 'subscribe-button' }, owner);
    const actions = make('div', { id: 'actions' }, topRow);
    const buttons = make('div', { id: 'top-level-buttons-computed' }, actions);
    const watchFeed = make('button', { class: 'ytkit-watch-feed-btn', 'aria-pressed': 'false' }, buttons);
    let toggles = 0;
    const onClick = () => { toggles += 1; };
    watchFeed.addEventListener('click', onClick);

    const savedDocument = globalThis.document;
    globalThis.document = documentRef;
    try {
        const feature = Object.assign(
            { _isActive: true, _isSplit: true, _videoType: 'vod', _getBelow: () => below },
            createStickyVideoHeaderMethods({ t: (_key, fallback) => fallback, getFeatureById: () => null })
        );
        feature._dockSplitHeader = () => {};

        feature._dockSplitActions();
        const dock = owner.querySelector('.ytkit-split-owner-actions');
        assert.ok(dock, 'the owner dock exists');
        assert.ok(watchFeed.parentElement === dock, 'the Watch Feed button moves into the visible owner dock');
        assert.equal(dock.hidden, false);
        assert.equal(topRow.dataset.ytkitSplitActionsDocked, '1', 'hiding #actions is safe once the button is out of it');
        assert.equal(watchFeed.getAttribute('aria-pressed'), 'false', 'docking keeps its pressed state');
        watchFeed.dispatchEvent({ type: 'click' });
        assert.equal(toggles, 1, 'the original listener answers a click in the dock exactly once');

        feature._dockSplitActions();
        assert.ok(watchFeed.parentElement === dock);
        assert.ok(feature._splitActionDockMoved.get(watchFeed).parent === buttons,
            'a second dock pass keeps the native row as the place to restore it');

        feature._restoreSplitActionDock();
        assert.ok(watchFeed.parentElement === buttons, 'closing the split puts it back in the action row');
        assert.ok(!watchFeed.dataset.ytkitSplitDocked);

        feature._videoType = 'live';
        feature._splitLiveHeader = make('div', { class: 'ytkit-split-live-header' }, documentRef.body);
        const liveCard = make('div', { class: 'ytkit-split-live-card' }, feature._splitLiveHeader);
        const liveMeta = make('div', { class: 'ytkit-split-live-meta' }, liveCard);
        make('div', { class: 'ytkit-split-live-actions' }, feature._splitLiveHeader);
        // The header was measured before the button mounted; the move must re-fit it.
        feature._splitLiveHeaderFit = { narrow: false, baseHeaderHeight: 132, maxHeaderHeight: 260 };
        feature._splitLiveHeader.style.height = '132px';
        liveCard.scrollHeight = 180;
        feature._dockSplitLiveHeaderActions();
        assert.ok(watchFeed.parentElement === liveMeta, 'live pages move it into the LIVE badge row');
        assert.ok(!watchFeed.dataset.ytkitSplitLivePinned, 'it stays out of the narrow pinned action row');
        assert.equal(feature._splitLiveHeader.style.height, '200px', 'a late mount grows the clipped header to fit the button');
        feature._dockSplitLiveHeaderActions();
        assert.ok(watchFeed.parentElement === liveMeta);
        assert.ok(feature._splitActionDockMoved.get(watchFeed).parent === buttons,
            'a header refresh keeps the native row as the place to restore it');
        watchFeed.dispatchEvent({ type: 'click' });
        assert.equal(toggles, 2, 'the moved button keeps its listener');
        feature._restoreSplitActionDock();
        assert.ok(watchFeed.parentElement === buttons, 'closing a live split puts it back in the action row');
        assert.ok(!feature._splitLiveHeader, 'and removes the live header without taking the button along');
    } finally {
        globalThis.document = savedDocument;
    }

    const css = styles.buildSplitShellCss() + styles.buildSplitMetaCss() + styles.buildSplitCommentsCss();
    assert.match(css, /#owner :is\(\.ytkit-local-dl-btn, \.ytkit-watch-feed-btn, \.ytkit-trigger-btn\) \{/,
        'the docked button takes the split control look');
    assert.match(css, /#owner \.ytkit-watch-feed-btn\[aria-pressed="true"\] \{/, 'its added state still shows');
    assert.match(css, /#owner :is\(\.ytkit-local-dl-btn \.ytkit-watch-action-btn__label, \.ytkit-watch-feed-btn > span\) \{/,
        'narrow panes fold it to an icon');
    assert.match(css, /\.ytkit-split-live-meta > \.ytkit-watch-feed-btn \{[^}]*height: 26px !important;/, 'it sits as a pill in the live meta row');
    assert.match(css, /\.ytkit-split-live-meta > \.ytkit-watch-feed-btn\[aria-pressed="true"\] \{/);
});

test('Theater Split folds owner action labels only as far as one row needs', () => {
    // The labeled row needs about 480 px and the column opens at 392 to 464 px,
    // so the actions wrapped to a second row. Watch Feed folds first, Download
    // only when the column is narrower still, and a wider column brings the
    // labels back.
    delete require.cache[require.resolve('../../extension/features/sticky-video-header/index.js')];
    const { createStickyVideoHeaderMethods } = require('../../extension/features/sticky-video-header/index.js');
    const documentRef = fakeTreeDocument();
    const make = (tag, attrs = {}, parent = null) => {
        const node = documentRef.createElement(tag);
        for (const [name, value] of Object.entries(attrs)) {
            if (name === 'class') node.className = value;
            else node.setAttribute(name, value);
        }
        if (parent) parent.appendChild(node);
        return node;
    };
    const below = make('div', { id: 'below' }, documentRef.body);
    const metadata = make('ytd-watch-metadata', {}, below);
    const topRow = make('div', { id: 'top-row' }, metadata);
    const owner = make('div', { id: 'owner' }, topRow);
    make('div', { id: 'subscribe-button' }, owner);
    const buttons = make('div', { id: 'top-level-buttons-computed' }, make('div', { id: 'actions' }, topRow));

    // A flex-wrap row with an 8 px gap (4 px at the tightest level), measured
    // from the widths each control has at the dock's current fit level.
    let rowWidth = 402;
    const level = (dock) => Number(dock?.dataset?.ytkitFit || 0);
    const control = (tag, attrs, widthAt) => {
        const node = make(tag, attrs, buttons);
        node.widthAt = widthAt;
        node.getBoundingClientRect = () => {
            const dock = node.parentElement;
            const gap = level(dock) >= 3 ? 4 : 8;
            let x = 0;
            let y = 0;
            for (const child of dock.children) {
                const width = child.widthAt(level(dock));
                if (x > 0 && x + width > rowWidth) { x = 0; y += 44; }
                if (child === node) return { left: x, top: y, right: x + width, bottom: y + 36, width, height: 36 };
                x += width + gap;
            }
            return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        };
        return node;
    };
    // The like pill at the tightest level loses 4 + 4 px of padding and 6 px
    // off the dislike half.
    const like = control('segmented-like-dislike-button-view-model', {}, (fit) => (fit >= 3 ? 101 : 115));
    const download = control('button', { class: 'ytkit-local-dl-btn' }, (fit) => (fit >= 2 ? 36 : 104));
    const watchFeed = control('button', { class: 'ytkit-watch-feed-btn' }, (fit) => (fit >= 1 ? 36 : 155));
    const bell = control('div', { id: 'notification-preference-button' }, () => 36);
    const page = control('button', { id: 'ytkit-page-btn-watch' }, () => 36);

    const observed = [];
    const savedDocument = globalThis.document;
    const savedResizeObserver = globalThis.ResizeObserver;
    globalThis.document = documentRef;
    globalThis.ResizeObserver = class {
        constructor(callback) { this.callback = callback; this.targets = []; observed.push(this); }
        observe(target) { this.targets.push(target); }
        disconnect() { this.targets = []; this.disconnected = true; }
    };
    try {
        const feature = Object.assign(
            { _isActive: true, _isSplit: true, _videoType: 'vod', _getBelow: () => below },
            createStickyVideoHeaderMethods({ t: (_key, fallback) => fallback, getFeatureById: () => null })
        );
        feature._dockSplitHeader = () => {};
        feature._findSplitNotificationControl = () => bell;
        feature._findSplitPageControl = () => page;
        feature._findSplitLikeControl = () => like;
        feature._findSplitDownloadControl = () => download;
        feature._findSplitWatchFeedControl = () => watchFeed;
        const rows = (dock) => new Set(Array.from(dock.children).map(child => child.getBoundingClientRect().top)).size;

        feature._dockSplitActions();
        const dock = owner.querySelector('.ytkit-split-owner-actions');
        assert.ok(watchFeed.parentElement === dock && download.parentElement === dock);
        assert.equal(dock.dataset.ytkitFit, '1', 'a 402 px row folds only Watch Feed');
        assert.equal(rows(dock), 1, 'and the actions sit on one row');

        const observer = observed[0];
        assert.ok(observer?.targets[0] === below, 'the column is watched, not the owner card the fit resizes');
        feature._dockSplitActions();
        assert.equal(observed.length, 1, 'a second dock pass keeps the one observer');

        rowWidth = 340;
        observer.callback([{ contentRect: { width: 340 } }]);
        assert.equal(dock.dataset.ytkitFit, '2', 'a narrower column folds Download too');
        assert.equal(rows(dock), 1);

        rowWidth = 555;
        observer.callback([{ contentRect: { width: 555 } }]);
        assert.ok(!dock.dataset.ytkitFit, 'a column that fits every label shows them all');
        assert.equal(rows(dock), 1);

        // Both labels folded still needs 291 px at 8 px gaps; the tight level
        // needs 261 px, which is the German row at 1024 px wide.
        rowWidth = 280;
        observer.callback([{ contentRect: { width: 280 } }]);
        assert.equal(dock.dataset.ytkitFit, '3', 'a column too narrow for both folds tightens the row');
        assert.equal(rows(dock), 1);

        rowWidth = 200;
        observer.callback([{ contentRect: { width: 200 } }]);
        assert.equal(dock.dataset.ytkitFit, '3', 'when nothing fits one row it keeps the most compact level');

        feature._restoreSplitActionDock();
        assert.ok(observer.disconnected, 'closing the split stops watching the column');
        assert.ok(watchFeed.parentElement === buttons && download.parentElement === buttons);
        assert.ok(!owner.querySelector('.ytkit-split-owner-actions'), 'and removes the dock with its fit level');
    } finally {
        globalThis.document = savedDocument;
        if (savedResizeObserver === undefined) delete globalThis.ResizeObserver;
        else globalThis.ResizeObserver = savedResizeObserver;
    }

    const { styles } = loadModule();
    const css = styles.buildSplitShellCss() + styles.buildSplitMetaCss() + styles.buildSplitCommentsCss();
    assert.match(css, /\.ytkit-split-owner-actions\[data-ytkit-fit="1"\] \.ytkit-watch-feed-btn > span,/,
        'the first fit level hides only the Watch Feed label');
    assert.match(css, /\.ytkit-split-owner-actions:is\(\[data-ytkit-fit="2"\], \[data-ytkit-fit="3"\]\) :is\(\.ytkit-local-dl-btn \.ytkit-watch-action-btn__label, \.ytkit-watch-feed-btn > span\) \{[^}]*clip-path: inset\(50%\)/,
        'the second and third also hide Download, visually only');
    assert.match(css, /\.ytkit-split-owner-actions\[data-ytkit-fit="3"\] \{ gap: 4px !important; \}/,
        'the third tightens the gaps');
    assert.match(css, /\.ytkit-split-owner-actions\[data-ytkit-fit="3"\] :is\(like-button-view-model, #segmented-like-button\) [^{]+\{ padding-inline: 8px 10px !important; \}/,
        'and the like pill');
});

test('Theater Split divider separates a click toggle from a drag resize', () => {
    const { mod } = loadModule();
    const documentRef = fakeTreeDocument();
    const player = documentRef.createElement('div');
    player.id = 'player-container';
    const below = documentRef.createElement('div');
    below.id = 'below';
    documentRef.body.append(player, below);

    const windowListeners = new Map();
    const windowRef = {
        innerWidth: 1000,
        addEventListener(type, handler) {
            if (!windowListeners.has(type)) windowListeners.set(type, new Set());
            windowListeners.get(type).add(handler);
        },
        removeEventListener(type, handler) {
            windowListeners.get(type)?.delete(handler);
        },
        dispatch(type, event = {}) {
            for (const handler of [...(windowListeners.get(type) || [])]) handler(event);
        },
        scrollTo() {}
    };
    const originalDocument = globalThis.document;
    const originalWindow = globalThis.window;
    const originalResizeObserver = globalThis.ResizeObserver;
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
    globalThis.document = documentRef;
    globalThis.window = windowRef;
    globalThis.ResizeObserver = class {
        observe() {}
        disconnect() {}
    };
    const pendingFrames = new Map();
    let nextFrame = 0;
    globalThis.requestAnimationFrame = (callback) => {
        const id = ++nextFrame;
        pendingFrames.set(id, callback);
        return id;
    };
    globalThis.cancelAnimationFrame = (id) => pendingFrames.delete(id);

    try {
        const writes = [];
        const feature = mod.createStickyVideoFeature({
            storageWrite: (key, value) => writes.push([key, value])
        });
        feature._triggerPlayerResize = () => {};
        feature._getPlayer = () => player;
        feature._getBelow = () => below;
        feature._getChatEl = () => null;
        feature._videoType = 'live';
        feature._mountOverlay();

        const wrapper = feature._splitWrapper;
        const divider = wrapper.querySelector('#ytkit-split-divider');
        const left = wrapper.querySelector('#ytkit-split-left');
        wrapper.getBoundingClientRect = () => ({ width: 1000 });
        left.getBoundingClientRect = () => ({ width: 660 });
        divider.getBoundingClientRect = () => ({ width: 20 });

        feature._isSplit = true;
        feature._setDividerPanelState(divider, true, 68, true);
        pendingFrames.clear();
        let toggles = 0;
        feature._toggleSplitFromDivider = () => { toggles += 1; };

        divider.dispatchEvent({
            type: 'mousedown', button: 0, detail: 1, clientX: 680,
            preventDefault() {}
        });
        windowRef.dispatch('mouseup');
        assert.equal(toggles, 1, 'press and release without movement must toggle the pane');

        divider.dispatchEvent({
            type: 'mousedown', button: 0, detail: 1, clientX: 680,
            preventDefault() {}
        });
        windowRef.dispatch('mousemove', { clientX: 730 });
        assert.equal(writes.length, 0, 'the move is still waiting for its animation frame');
        windowRef.dispatch('mouseup');
        assert.equal(toggles, 1, 'a drag must not also toggle the pane on release');
        assert.equal(Math.round(writes.at(-1)[1]), 73,
            'releasing before the next frame must flush the final ratio');
        assert.equal(pendingFrames.size, 0, 'release must leave no queued drag frame');

        feature._isSplit = false;
        let expansions = 0;
        feature._expandSplit = () => {
            expansions += 1;
            feature._isSplit = true;
        };
        divider.dispatchEvent({
            type: 'mousedown', button: 0, detail: 1, clientX: 992,
            preventDefault() {}
        });
        windowRef.dispatch('mousemove', { clientX: 900 });
        windowRef.dispatch('mouseup');
        assert.equal(expansions, 1, 'dragging the closed divider must reopen comments');
        assert.equal(Math.round(writes.at(-1)[1]), 85,
            'a closed-panel drag must open at the bounded pointer position');
        assert.equal(toggles, 1, 'drag-open must not fire the click toggle afterward');

        feature._unmount();
    } finally {
        globalThis.document = originalDocument;
        globalThis.window = originalWindow;
        globalThis.ResizeObserver = originalResizeObserver;
        globalThis.requestAnimationFrame = originalRequestAnimationFrame;
        globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
    }
});

// ── The standalone userscript: its own design, pinned as it ships ──

test('the standalone Theater Split keeps its divider contract and follows the YouTube theme', () => {
    const standalone = fs.readFileSync(path.join(config.repoRoot, 'theater-split.user.js'), 'utf8');

    assert.match(standalone, /setAttribute\('role', 'separator'\)/,
        'the standalone userscript must expose the resize divider as a separator');
    assert.match(standalone, /setAttribute\('aria-orientation', 'vertical'\)/);
    assert.match(standalone, /setAttribute\('aria-valuenow'/);
    assert.match(standalone, /e\.key === 'ArrowLeft'/);
    assert.match(standalone, /DIVIDER_DRAG_THRESHOLD_PX = 4/);
    assert.match(standalone, /collapseSplit\(false, \{ keepDivider: true \}\)/);
    assert.match(standalone, /setAttribute\('aria-expanded', String\(open\)\)/);
    assert.match(standalone, /data-panel-state="closed"/);
    assert.match(standalone, /setAttribute\('aria-label', 'Close side panel'\)/,
        'the standalone userscript close button must keep its accessible name');

    assert.match(standalone, /--ts-panel: var\(--yt-sys-color-baseline--base-background, var\(--yt-spec-base-background,/,
        'the standalone pane takes its surface from the YouTube theme');
    assert.match(standalone, /--ts-accent: var\(--yt-sys-color-baseline--call-to-action, var\(--yt-spec-call-to-action,/,
        'without Astra Deck there is no user accent, so YouTube\'s own link color is used');
    assert.match(standalone, /html:not\(\[dark\]\) body\.ts-active \{/,
        'the standalone split must define a light token lane');
    assert.match(standalone, /background: 'var\(--ts-panel\)'/,
        'standalone positioned surfaces must consume the shared panel token');
    assert.match(standalone, /#ts-divider:focus-visible/);
    assert.doesNotMatch(standalone, /background: '#0b1624'/,
        'standalone positioned surfaces must not bypass theme tokens');
    assert.doesNotMatch(standalone, /background:#07101b|background:#02060b/,
        'the overlay surfaces come from the stylesheet, not fixed navy');
    assert.doesNotMatch(standalone, /addEventListener\('mouseenter'/,
        'divider hover lives in CSS, where it follows the theme');
    assert.match(standalone, /for \(let i = 0; i < 3; i\+\+\) pip\.appendChild\(document\.createElement\('div'\)\);/,
        'the standalone grip carries the same three dots as the extension');
});

test('the standalone stylesheet is generated from the extension sheets', () => {
    const generator = require('../../scripts/generate-theater-split-css.js');
    const standalone = fs.readFileSync(path.join(config.repoRoot, 'theater-split.user.js'), 'utf8');
    assert.equal(generator.spliceInto(standalone, generator.generateCss()), standalone,
        'theater-split.user.js is stale; run npm run generate:theater-split-css');

    const css = generator.generateCss();
    assert.doesNotMatch(css, /ytkit-split-active|--ytkit-split-|#ytkit-split-/,
        'no extension scope may leak into the standalone');
    assert.doesNotMatch(css, /#movie_player|video\.html5-main-video/,
        'the standalone reparents its player, so the extension\'s player geometry stays out');
    assert.match(css, /body\.ts-active #ts-left \{ background: var\(--ts-player\) !important; \}/,
        'letterboxing behind the video stays black');
    assert.match(css, /grid-template-areas: "date date date" "home actions space" !important/);
    assert.match(css, /grid-template-areas: "owner sub" "actions actions" !important/);
    assert.match(css, /#ts-divider\[data-panel-state="closed"\]/);
    assert.match(css, /@container ts-owner \(max-width: 360px\)/);
});

test('the standalone keeps quiet, compact and stateful comment controls', () => {
    const css = fs.readFileSync(path.join(config.repoRoot, 'theater-split.user.js'), 'utf8');
    const visualSystem = fs.readFileSync(
        path.join(config.repoRoot, 'extension', 'core', 'settings-visual-system.js'), 'utf8');
    const wrapperStart = css.indexOf('#toolbar#toolbar > :is(');
    const wrapperRules = wrapperStart >= 0 ? css.slice(wrapperStart, wrapperStart + 900) : '';
    assert.ok(wrapperRules.includes('#like-button,') && wrapperRules.includes('#reply-button-end,')
        && wrapperRules.includes('height: 32px !important;'));
    assert.ok(wrapperRules.includes('> :is(yt-button-shape, ytd-button-renderer, yt-icon-button)'));
    assert.match(css, /#vote-count-middle \{[\s\S]{0,900}font-variant-numeric: tabular-nums !important;/);
    assert.match(css, /\[aria-pressed="true"\] \{ background: var\(--ts-accent-soft\) !important;/);
    assert.match(css, /\[aria-disabled="true"\]\) \{ opacity: 0\.45 !important;/);
    assert.match(css, /@media \(forced-colors: active\)[\s\S]*ButtonFace/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);

    assert.match(visualSystem, /--ytkit-premium-control: #222429/,
        'the shared visual system must own the dark control surface');
    assert.match(visualSystem, /html:not\(\[dark\]\)[\s\S]*--ytkit-premium-control: #f7f9fb/,
        'the shared visual system must own the light control surface');
});

// ── The extension split: one token set, one flat pane ──

function extensionSheets() {
    const { styles } = loadModule();
    return {
        shell: styles.buildSplitShellCss(),
        meta: styles.buildSplitMetaCss(),
        comments: styles.buildSplitCommentsCss()
    };
}

// Literal colors the split may still name: things that look the same in
// every theme (YouTube's red glyph, the LIVE badge, the creator heart, the
// white play mark) and the close button, which always sits over video.
const THEME_INDEPENDENT_COLORS = new Set([
    '#ff0033', '#ffffff', '#cc0000', '#ff4e45',
    'rgba(8, 8, 10, 0.74)', 'rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.3)',
    'rgba(24, 24, 28, 0.86)', 'rgba(0, 0, 0, 0.32)'
]);

test('the extension split derives every color from the page theme and the Astra accent', () => {
    const { shell, meta, comments } = extensionSheets();
    const all = [shell, meta, comments].join('\n');

    // YouTube's own tokens are what the OLED theme and the color themes
    // override, so deriving from them is what makes the split follow those.
    assert.match(shell, /--ytkit-split-text: var\(--yt-sys-color-baseline--text-primary, var\(--yt-spec-text-primary,/);
    assert.match(shell, /--ytkit-split-panel: var\(--yt-sys-color-baseline--base-background, var\(--yt-spec-base-background,/);
    assert.match(shell, /--ytkit-split-accent: var\(--ytkit-split-theme-accent,/,
        'a chosen accent can override the default coral');
    assert.match(shell, /html:not\(\[dark\]\)\.ytkit-split-active \{/,
        'the split must follow YouTube light mode');
    assert.match(shell, /--yt-spec-base-background: var\(--ytkit-split-panel\);/,
        'native fades inside the pane must paint the pane color, not an ancestor scope');
    assert.match(shell, /color-scheme: inherit !important/,
        'the positioned comments surface must inherit the active theme');
    assert.match(shell, /html:not\(\[dark\]\)\.ytkit-split-active \{[\s\S]{0,200}--ytkit-split-text: var\(--ytkit-premium-text,/,
        'light surfaces use light text even when a dark palette is saved');

    const withoutFallbacks = all.replace(/var\(--[\w-]+,\s*[^()]*(?:\([^()]*\))?[^()]*\)/g, 'var()');
    const literals = withoutFallbacks.match(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b/g) || [];
    const unexpected = [...new Set(literals)].filter((color) => !THEME_INDEPENDENT_COLORS.has(color));
    assert.deepEqual(unexpected, [], 'every other color must come from a token');

    assert.match(MODULE_SOURCE, /background:'var\(--ytkit-split-panel\)'/);
    assert.doesNotMatch(MODULE_SOURCE, /background:'#0b1624'/,
        'positioned split surfaces must not bypass theme tokens');
    assert.doesNotMatch(MODULE_SOURCE, /2px solid rgba\(255,255,255,0\.1\)/,
        'the VOD chat divider must use the hairline token');
    assert.doesNotMatch(all, /border-radius:\s*(?:50%|9{3,}px)/, 'no pill or circle backdrops');
});

test('the extension split keeps shell and metadata sheets safe to strip', () => {
    const { shell, meta } = extensionSheets();
    const { stripCommentRestyleCss } = require('../../extension/core/styles.js');
    for (const [name, css] of [['shell', shell], ['meta', meta]]) {
        // The controller passes these two through stripCommentRestyleCss,
        // which splits on "}": an at-rule block would be cut in half and a
        // comment rule would silently vanish.
        assert.doesNotMatch(css, /@(?:media|container|supports)\b/, `${name} must hold no at-rule blocks`);
        const rules = (css.match(/\}/g) || []).length;
        const kept = (stripCommentRestyleCss(css).match(/\}/g) || []).length;
        assert.equal(kept, rules, `${name} must hold no comment rules the strip would drop`);
    }
});

test('the extension divider and close button carry every interactive state', () => {
    const { shell, comments } = extensionSheets();
    assert.match(shell, /#ytkit-split-divider:hover/);
    assert.match(shell, /#ytkit-split-divider:focus-visible \.ytkit-divider-pip \{[\s\S]{0,120}outline: 2px solid var\(--ytkit-split-accent\)/,
        'keyboard focus on the divider must show a ring');
    assert.match(shell, /#ytkit-split-divider\[data-ytkit-panel-state="closed"\]/,
        'a click-collapsed divider must read as a handle to reopen');
    assert.match(shell, /#ytkit-split-divider\[data-ytkit-panel-state="hidden"\]/);
    assert.match(shell, /#ytkit-split-divider::after \{[\s\S]{0,120}inset: 0 0 0 -8px/,
        'the divider needs a hit area wider than its 8px strip');
    assert.match(shell, /#ytkit-split-close:focus-visible/);
    assert.match(shell, /#ytkit-split-close:active \{ transform: translateY\(0\) scale\(0\.96\)/);
    assert.doesNotMatch(MODULE_SOURCE, /addEventListener\('mouseenter'/,
        'divider hover lives in CSS, where it follows the theme');
    assert.match(comments, /@media \(prefers-reduced-motion: reduce\)[\s\S]*#ytkit-split-divider/);
    assert.match(comments, /@media \(forced-colors: active\)[\s\S]*#ytkit-split-divider[\s\S]*ButtonFace/);
});

test('the extension split lays metadata out title first in one flat section', () => {
    const { meta, comments } = extensionSheets();
    assert.match(meta, /#title h1,\n[^{]*h1\.ytd-watch-metadata \{\n    order: 1 !important/,
        'the video title leads the reading order');
    assert.match(meta, /\.ytkit-split-title-bar \{\n    order: 2 !important[\s\S]{0,400}grid-template-areas: "date home actions" !important/,
        'upload details and utilities share one compact row below the title');
    assert.match(meta, /ytd-watch-metadata \{\n    display: block !important;[\s\S]{0,400}border: 0 !important;\n    border-bottom: 1px solid var\(--ytkit-split-hairline\) !important;\n    border-radius: 0 !important;\n    background: none !important;/,
        'the watch restyle card is flattened to one section with a hairline under it');
    assert.match(meta, /grid-template-areas: "owner sub" "actions actions" !important/,
        'channel identity and Subscribe share a row');
    assert.match(meta, /#owner:not\(:has\(#subscribe-button \*\)\) \{ grid-template-areas: "owner owner" "actions actions" !important; \}/,
        'a subscribed channel gives the empty slot back');
    assert.match(meta, /height: var\(--ytkit-split-control-h\) !important/);
    assert.match(meta, /\.ytkit-split-upload-date:not\(\[hidden\]\):not\(:empty\) ~ \.ytkit-split-view-count/,
        'date and view count read as one line with a separator');
    assert.match(meta, /#description-inline-expander\) \{\n    margin: 0 !important;\n    padding: 0 !important;\n    border: 0 !important;\n    background: none !important;/,
        'the description is one box, not a box in a box');
    assert.match(comments, /@container ytkit-split-owner \(max-width: 360px\)[\s\S]{0,600}ytkit-watch-action-btn__label[\s\S]{0,200}clip-path: inset\(50%\)/,
        'a narrow pane keeps the action row on one line and Download named for screen readers');
    // Found on live YouTube: before you subscribe, the bell is laid out but
    // invisible, and in the dock it held an empty 150px slot.
    assert.ok(meta.includes('#owner #notification-preference-button[invisible] { display: none !important; }'),
        'an invisible bell must not reserve space in the action dock');
});

test('the extension split keeps comment controls quiet, compact and stateful', () => {
    const { comments } = extensionSheets();
    assert.match(comments, /ytd-comments-header-renderer \{\n    display: flex !important;\n    flex-direction: column !important;\n    align-items: stretch !important;\n    gap: 0 !important;/,
        'the header must not turn its empty children into gapped rows');
    assert.match(comments, /ytd-comments-header-renderer #simple-box \{ margin-top: 16px !important; \}/);
    assert.match(comments, /ytd-comment-engagement-bar #toolbar \{[\s\S]{0,200}gap: 8px !important/);
    const wrapperStart = comments.indexOf('#toolbar#toolbar > :is(');
    const wrapperRules = wrapperStart >= 0 ? comments.slice(wrapperStart, wrapperStart + 900) : '';
    assert.ok(wrapperRules.includes('#like-button,') && wrapperRules.includes('#reply-button-end,')
        && wrapperRules.includes('height: 32px !important;'),
    'YouTube\'s outer action wrappers are held to the 32px row');
    assert.ok(wrapperRules.includes('> :is(yt-button-shape, ytd-button-renderer, yt-icon-button)'),
        'and so are their first-level wrappers');
    assert.match(comments, /#toolbar#toolbar :is\(\.yt-spec-button-shape-next, \.ytSpecButtonShapeNextHost\),[\s\S]{0,700}background: transparent !important;/,
        'comment actions are ghost buttons until hovered');
    assert.match(comments, /:hover \{ background: var\(--ytkit-split-control-hover\) !important;/);
    assert.match(comments, /:active \{ background: var\(--ytkit-split-control-active\) !important; transform: scale\(0\.96\)/);
    assert.match(comments, /\[aria-pressed="true"\] \{ background: var\(--ytkit-split-accent-soft\) !important; color: var\(--ytkit-split-accent-ink\)/,
        'a liked comment reads as selected in the accent');
    assert.match(comments, /\[aria-disabled="true"\]\) \{ opacity: 0\.45 !important;/);
    assert.match(comments, /:focus-visible \{ outline: 2px solid var\(--ytkit-split-accent\) !important;/);
    const countStart = comments.indexOf('ytd-comment-engagement-bar #vote-count-middle {');
    const countRules = countStart >= 0 ? comments.slice(countStart, countStart + 1100) : '';
    assert.ok(/border: 0 !important;[\s\S]*background: transparent !important;[\s\S]*font-variant-numeric: tabular-nums !important;/.test(countRules),
        'like counts are stable inline metadata');
    assert.ok(/#vote-count-middle::after \{\n    content: none !important;\n    display: none !important;/.test(comments),
        'the native separator after the count is gone');
    assert.ok(countRules.includes('pointer-events: none !important;'),
        'the count tucked under Like never takes its clicks');
    assert.match(comments, /#like-button:hover \+ #vote-count-middle \{ color: var\(--ytkit-split-text\)/,
        'the count brightens with its Like button');
    assert.match(comments, /#like-button:has\([^)]*\)\[aria-pressed="true"\]\) \+ #vote-count-middle \{ color: var\(--ytkit-split-accent-ink\)/,
        'a liked comment\'s count takes the selected ink');
    // An id inside :is() outranked every state rule, so Like never showed
    // hover, selected or disabled. The base selector must not carry ids.
    assert.ok(comments.includes(':where(#like-button, #dislike-button) button {'),
        'the Like/Dislike base selector adds no id specificity');
    assert.ok(!/:is\(#like-button, #dislike-button\) button \{/.test(comments),
        'no id-weighted base rule can shadow the Like states');
    assert.match(comments, /#more-replies-sub-thread[\s\S]{0,400}\{[\s\S]{0,700}background: transparent !important;\n    color: var\(--ytkit-split-accent-ink\) !important;/,
        'reply expanders are quiet accent text, not pills');
    assert.match(comments, /#action-menu \{[\s\S]{0,160}opacity: 0 !important;[\s\S]{0,400}:is\(:hover, :focus-within\) > #body > #action-menu/,
        'the overflow menu appears with the comment it belongs to');
    assert.match(comments, /content-visibility: auto !important;/);
    // Found on live YouTube: the creator chip's native text color is paired
    // with its native background, so the split sets both, and a broader
    // badge rule must not outrank the pair.
    assert.match(comments, /ytd-author-comment-badge-renderer\[creator\] \{\n    background: var\(--ytkit-split-text\) !important;\n    color: var\(--ytkit-split-panel\) !important;/,
        'the creator chip inverts the pane colors');
    assert.ok(comments.includes('ytd-author-comment-badge-renderer *:not(tp-yt-paper-tooltip, tp-yt-paper-tooltip *) { color: inherit !important;'),
        'everything inside the chip takes the chip color');
    assert.doesNotMatch(comments, /#author-comment-badge\) :is\([^)]*ytd-author-comment-badge-renderer/,
        'no id-weighted badge rule may repaint the chip');
});

test('the extension split opens the comment composer as one field', () => {
    const { comments } = extensionSheets();
    // YouTube opens the composer by setting [hidden] on the simplebox's own
    // avatar, placeholder and attachment row (live markup, 2026-10). The pane
    // forces the placeholder to display:flex, which outranked that, so the
    // placeholder stayed up as a dead box above the open editor.
    assert.match(comments, /ytd-comment-simplebox-renderer #placeholder-area \{\n    display: flex !important;/,
        'the closed placeholder is still drawn as a field');
    assert.ok(comments.includes('ytd-comment-simplebox-renderer > :is(#author-thumbnail, #placeholder-area, #attachments, #thumbnail-input-row)[hidden],'),
        'a [hidden] placeholder, avatar or attachment row is hidden');
    assert.ok(comments.includes(':has(> #comment-dialog:not([hidden])) > :is(#author-thumbnail, #placeholder-area, #attachments, #thumbnail-input-row) { display: none !important; }'),
        'and so is everything the open dialog replaces');
    // Inside the editor, the input container, its underline and the watch
    // restyle's textarea frame each drew another box.
    assert.match(comments, /ytd-commentbox #creation-box \{[\s\S]{0,200}background: var\(--ytkit-split-raised\) !important;/,
        'the editor field matches the placeholder it replaced');
    assert.match(comments, /ytd-commentbox :is\(#input-container, #contenteditable-textarea\) \{[\s\S]{0,160}border: 0 !important;[\s\S]{0,80}background: transparent !important;/,
        'nothing inside the field draws a second frame');
    assert.ok(comments.includes('ytd-commentbox #input-container :is(.unfocused-line, .focused-line) { display: none !important; }'),
        'the input underline is gone');
});

test('the extension split drops the thread connectors its reply indent breaks', () => {
    const { comments } = extensionSheets();
    // Replies sit under the comment text, so the avatar's threadline drew
    // 0px tall and every "N replies" row kept a floating elbow.
    assert.ok(comments.includes('#author-thumbnail .threadline { display: none !important; }'));
    assert.ok(comments.includes('ytd-comment-replies-renderer :is(.ytSubThreadThreadline, .ytSubThreadShadow) { display: none !important; }'));
    assert.ok(comments.includes('ytd-comment-replies-renderer .ytSubThreadSubThreadContent { margin: 0 !important; }'),
        'the reply row starts right under the comment, with no gap left for the elbow');
});

test('stickyVideo factory returns the full Theater Split runtime surface', () => {
    const { mod } = loadModule();
    const feature = mod.createStickyVideoFeature();

    assert.equal(feature.id, 'stickyVideo');
    assert.equal(feature.name, 'Theater Split');
    assert.deepEqual(feature.pages, ['watch']);
    for (const method of [
        'init',
        'destroy',
        '_activate',
        '_mountOverlay',
        '_expandSplit',
        '_collapseSplit',
        '_unmount',
        '_dockSplitHeader',
        '_resolveSplitPanelType'
    ]) {
        assert.equal(typeof feature[method], 'function', 'factory feature must expose ' + method);
    }
    assert.equal(feature._isActive, false);
    assert.equal(feature._isSplit, false);
});

test('stickyVideo resolves premiered-video chat placeholders back to comments', () => {
    const { mod } = loadModule();
    const feature = mod.createStickyVideoFeature();
    const makeChat = (attrs = [], extra = {}) => ({
        hidden: false,
        hasAttribute: (name) => attrs.includes(name),
        getAttribute: (name) => (name === 'aria-hidden' && attrs.includes('aria-hidden')) ? 'true' : null,
        ...extra
    });
    const visibleChat = makeChat();
    const hiddenChat = makeChat(['hidden']);
    const collapsedChat = makeChat(['collapsed']);
    const belowWithComments = { querySelector: () => ({}) };
    const belowWithoutComments = { querySelector: () => null };

    assert.equal(feature._isSplitChatCandidate(hiddenChat), false,
        'hidden chat placeholders must not be treated as usable split chat');
    assert.equal(feature._resolveSplitPanelType('vod', hiddenChat, belowWithComments), 'standard',
        'past live/premiere pages with hidden chat should show comments full-height');
    assert.equal(feature._resolveSplitPanelType('vod', collapsedChat, belowWithComments), 'standard',
        'collapsed replay shells on comments pages should not reserve a blank chat band');
    assert.equal(feature._resolveSplitPanelType('vod', visibleChat, belowWithComments), 'vod',
        'real VOD chat replay remains a split chat plus comments surface');
    assert.equal(feature._resolveSplitPanelType('standard', visibleChat, belowWithComments), 'standard',
        'stale chat nodes on ordinary comment pages must not steal the right panel');
    assert.equal(feature._resolveSplitPanelType('standard', visibleChat, belowWithoutComments), 'live',
        'late visible chat without a comments surface still reclassifies as live');
    assert.equal(feature._resolveSplitPanelType('premiere', visibleChat, belowWithComments), 'standard',
        'premiered videos with a comments surface prefer comments over chat chrome');
});


test('stickyVideo keeps comment scrolling native and bounds offscreen rendering', () => {
    const { styles } = loadModule();
    const moduleSource = readTheaterSplitSource();
    const userscriptSource = fs.readFileSync(path.join(config.repoRoot, 'theater-split.user.js'), 'utf8');
    const commentsCss = styles.buildSplitCommentsCss();

    for (const [contents, label] of [
        [moduleSource, 'extension module'],
        [userscriptSource, 'standalone userscript'],
    ]) {
        const nativeScrollGateCount = (
            contents.match(/if \(isInRightContent\(e\.target\)\) return;/g) || []
        ).length + (
            contents.match(/if \(isSplit && !isInRightContent\(e\.target\)\)/g) || []
        ).length;
        assert.ok(nativeScrollGateCount >= 2,
            `${label} must leave right-panel wheel and touch gestures on the native scroller`);
        assert.ok(contents.includes("'overscroll-behavior-y'"),
            `${label} must contain split-panel scroll chaining`);
        assert.ok(contents.includes("classList.add('ytkit-split-scroll-surface')")
            && contents.includes("classList.remove('ytkit-split-scroll-surface')"),
            `${label} must add and clean up the stable split-surface class`);
        assert.ok(!contents.includes('#below[style*="position"]')
            && !contents.includes('#below[style*="position:fixed"]'),
            `${label} must not use expensive inline-style substring selectors for the split surface`);
    }

    assert.ok(commentsCss.includes('content-visibility: auto !important;'),
        'split comments should skip layout and paint for offscreen threads');
    assert.ok(commentsCss.includes('contain-intrinsic-size: auto 180px !important;'),
        'offscreen threads should reserve a stable learned scroll size');
    assert.ok(commentsCss.includes('#below.ytkit-split-scroll-surface'),
        'split comments CSS should use the stable surface class');
});

test('stickyVideo clamps live titles and keeps responsive header geometry bounded', () => {
    const { styles } = loadModule();
    const css = styles.buildSplitMetaCss();
    const userscriptPath = path.join(config.repoRoot, 'theater-split.user.js');
    const theaterSplit = fs.readFileSync(userscriptPath, 'utf8');

    for (const [contents, label] of [[css, 'extension metadata CSS']]) {
        assert.ok(contents.includes('white-space: normal !important;'),
            `${label} must override YouTube title nowrap/truncation in the split pane`);
        assert.ok(contents.includes('overflow-wrap: anywhere !important;'),
            `${label} must keep long title tokens inside the right pane`);
        assert.ok(contents.includes('max-inline-size: 100% !important;'),
            `${label} must constrain modern YouTube title hosts to the pane inline size`);
        assert.ok(contents.includes('yt-core-attributed-string--white-space-pre-wrap'),
            `${label} must cover YouTube attributed-string title children`);
        assert.ok(contents.includes('-webkit-line-clamp: unset !important;'),
            `${label} must remove native watch-title clamping in the split pane`);
    }

    for (const [contents, label] of [
        [MODULE_SOURCE, 'extension live header'],
        [theaterSplit, 'standalone live header'],
    ]) {
        assert.ok(contents.includes('const narrow = headerWidth > 0 && headerWidth < 420')
            && contents.includes('baseHeaderHeight = narrow ? 190 : (compact ? 164'),
            `${label} must switch to a dedicated narrow live-header layout`);
        assert.ok(contents.includes('grid-template-columns:minmax(0,1fr) minmax(0,min(330px,42%))'),
            `${label} must bound the native action column so the title cannot measure wider than the pane`);
        assert.ok(contents.includes("card.style.gridTemplateAreas = narrow")
            && contents.includes('\'"channel" "actions" "title" "meta"\''),
            `${label} must give narrow headers full-width rows for actions and title metadata`);
        assert.ok(contents.includes("'overflow:hidden'"),
            `${label} must contain live-header content while its width changes`);
        assert.ok(contents.includes('min-width:0;width:100%;max-width:100%;contain:inline-size;overflow:hidden;'),
            `${label} must contain the action dock instead of letting native controls force hidden overflow`);
        assert.ok(contents.includes('const naturalWidth = Math.max(32, Math.ceil(rect.width || control.offsetWidth || 96));')
            && contents.includes('const controlWidth = Math.max(32, Math.floor((availableWidth - gapWidth) / naturalMetrics.length));')
            && contents.includes('width: Math.min(item.naturalWidth, controlWidth)')
            && contents.includes("actions.style.width = '100%'")
            && contents.includes("control.style.setProperty('max-width', `${width}px`, 'important');"),
            `${label} must fit every pinned live action inside the measured row`);
        assert.ok(contents.includes("'width:100%'"),
            `${label} must stretch the live title within the bounded card`);
        assert.ok(contents.includes("'display:-webkit-box'") && contents.includes("'-webkit-line-clamp:2'"),
            `${label} must clamp long live titles to two readable lines`);
        assert.ok(contents.includes('maxHeaderHeight = Math.max(baseHeaderHeight, Math.min(260, Math.round(window.innerHeight * 0.42)))'),
            `${label} must cap header growth so chat remains useful`);
        assert.ok(contents.includes("titleEl.style.setProperty('-webkit-line-clamp', '2')"),
            `${label} must preserve the live-title clamp after metadata refreshes`);
        assert.ok(contents.includes("titleEl.style.setProperty('white-space', 'normal')")
            && contents.includes("titleEl.style.setProperty('overflow-wrap', 'anywhere')")
            && contents.includes("titleEl.style.setProperty('word-break', 'normal')"),
            `${label} must reapply live-title wrapping after each metadata refresh`);
        assert.ok(contents.includes('const measuredCardHeight = Math.max(card?.scrollHeight || 0, card?.getBoundingClientRect?.().height || 0);')
            && contents.includes('const measuredHeaderHeight = Math.ceil((measuredCardHeight || baseHeaderHeight - outerVerticalPadding) + outerVerticalPadding);'),
            `${label} must measure the clamped card with its responsive outer padding`);
        assert.ok(contents.includes('const dateInfo = supplementalInfo || dateText;'),
            `${label} must avoid repeating upload dates while a live start status is available`);
        assert.ok(contents.includes("replace(/\\swatching$/i, ' watching now')"),
            `${label} must label live audience counts read from the page clearly`);
        // A count the header formats itself goes through a locale key in the
        // extension, and must not depend on rewriting an English "views"
        // suffix, which no other locale has. The standalone userscript ships
        // English only.
        assert.ok(label.startsWith('extension')
            ? contents.includes("t('stickyVideoWatchingNowTpl', '{count} watching now')")
                && contents.includes('this._formatSplitWatchingCount(playerResponse?.videoDetails?.viewCount)')
                && !contents.includes("replace(/\\s+views$/i, ' watching now')")
            : contents.includes("replace(/\\s+views$/i, ' watching now')"),
            `${label} must label fallback live audience counts clearly`);
        assert.ok(contents.includes('const liveHeaderTop =')
            && contents.includes("chatEl.style.setProperty('top', `${liveHeaderTop}px`, 'important')")
            && contents.includes("chatEl.style.setProperty('height', `calc(100vh - ${liveHeaderTop}px)`, 'important')"),
            `${label} must remeasure and reposition chat during divider resizing`);
        assert.ok(contents.includes('return liveHeaderHeight;'),
            `${label} must return the measured height so live chat starts below the title area`);
        assert.ok(contents.includes('.ytkit-split-live-card')
            && contents.includes('background: var(--')
            && contents.includes('-raised) !important;'),
            `${label} must theme the live card through the active split palette`);
        assert.ok(contents.includes('[data-ytkit-split-live-pinned="1"] *')
            && contents.includes('background: var(--')
            && contents.includes('-control) !important;')
            && contents.includes('-webkit-text-fill-color: var(--'),
            `${label} must keep pinned live actions legible in dark and light themes`);
        assert.ok(!contents.includes("button.style.setProperty('border-radius', '999px', 'important')"),
            `${label} must not turn pinned live actions into oversized pills`);
    }
});


test('stickyVideo monolith prefers the module runtime factory before inline fallback', () => {
    const factoryNeedle = 'globalThis.YTKitFeatures?.stickyVideo?.createStickyVideoFeature?.({';
    const factoryIndex = sources.ytkit.indexOf(factoryNeedle);
    assert.ok(factoryIndex > -1, 'ytkit.js must construct stickyVideo through the module factory');
    const fallbackIndex = sources.ytkit.indexOf("id: 'stickyVideo'", factoryIndex);
    assert.ok(fallbackIndex > factoryIndex, 'ytkit.js must retain the inline stickyVideo fallback after the factory call');
    const factoryWindow = sources.ytkit.slice(factoryIndex, fallbackIndex);
    assert.ok(factoryWindow.includes('}) || {') || factoryWindow.includes('}), {'),
        'module factory path must fall back to the inert or lazy feature descriptor');

    for (const dep of [
        'PageTypes',
        'VideoTypeDetector',
        'getVideoId',
        '_rw',
        'getFeatureById',
        'storageRead',
        'storageWrite',
        'DebugManager',
        'checkAllButtons',
        'waitForElement',
        'injectStyle',
        'stripCommentRestyleCss',
        'addNavigateRule',
        'removeNavigateRule'
    ]) {
        assert.ok(
            sources.ytkit.slice(factoryIndex, fallbackIndex).includes(dep),
            'ytkit.js factory dependency bag must include ' + dep
        );
    }
});

test('stickyVideo module loads before ytkit.js in content scripts', () => {
    for (const scriptGroup of config.manifest.content_scripts) {
        const scripts = scriptGroup.js || [];
        const ytkitIndex = scripts.indexOf('ytkit.js');
        if (ytkitIndex === -1) continue;
        const moduleIndex = scripts.indexOf('features/sticky-video/index.js');
        assert.ok(moduleIndex > -1, 'manifest content script must include sticky-video module');
        assert.ok(moduleIndex < ytkitIndex, 'sticky-video module must load before ytkit.js');
    }
});

test('stickyVideo chat observer lifecycle uses one teardown path (NF32)', () => {
    const block = MODULE_SOURCE;

    assert.doesNotMatch(block, /_pendingChatObs|_chatSafetyTimeout|_chatWatcherObs|_chatWatcherStopTimer/,
        'stickyVideo must not reintroduce separate pending-chat and late-chat observer state');
    assert.match(block, /_chatObserver:\s*null/,
        'stickyVideo must declare the single chat observer slot');
    assert.match(block, /_chatObserverTimer:\s*null/,
        'stickyVideo must declare the single chat observer safety timer');
    assert.match(block, /_stopChatObserver\(\)\s*\{[\s\S]*this\._chatObserver\?\.disconnect\(\)[\s\S]*this\._chatObserver\s*=\s*null/,
        'stickyVideo must have one idempotent observer cleanup helper');
    assert.match(block, /_watchForChat\(options = \{\}\)\s*\{[\s\S]*this\._stopChatObserver\(\)[\s\S]*new MutationObserver[\s\S]*this\._chatObserver\.observe\(document\.body,\s*\{ childList: true, subtree: true \}\)[\s\S]*setTimeout\(\(\) => this\._stopChatObserver\(\), options\.timeoutMs \|\| 10000\)/,
        'stickyVideo must route all chat watches through _watchForChat');
    assert.match(block, /_waitForChat\(rightPct, topOffset, heightStr\)\s*\{[\s\S]*this\._watchForChat\(\{[\s\S]*position: true[\s\S]*timeoutMs: 10000[\s\S]*\}\)/,
        '_waitForChat must use the shared observer lifecycle for split-open positioning');
    assert.match(block, /this\._watchForChat\(\{ position: false, timeoutMs: 15000 \}\)/,
        'standard-page late-chat reclassification must use the shared observer lifecycle');
    assert.match(block, /_unmount\(keepClass\)\s*\{[\s\S]*this\._stopChatObserver\(\)/,
        '_unmount must stop the shared chat observer');
    assert.match(block, /destroy\(\)\s*\{[\s\S]*this\._stopChatObserver\(\)/,
        'destroy must stop the shared chat observer even when no overlay is active');
});

test('stickyVideo keeps the comments-first panel resolver', () => {
    const block = MODULE_SOURCE;

    assert.match(block, /_resolveSplitPanelType\(rawType, chatEl, below\)/,
        'the module must keep the split panel type resolver');
    assert.match(block, /_isSplitChatCandidate\(chatEl\)/,
        'the module must filter hidden chat placeholders');
    assert.match(block, /Late chat ignored, using \$\{resolvedType\} comments panel/,
        'late stale chat frames must be ignored in favor of the comments panel');
});

test('abortDividerDrag exists in the userscript companion (H8)', () => {
    // The H8 fix introduced an idempotent abortDividerDrag() called
    // from teardown() to prevent orphaned mousemove listeners after
    // an SPA nav mid-drag. Pin its presence so the fix can't regress.
    const userscriptPath = path.join(config.repoRoot, 'theater-split.user.js');
    const source = fs.readFileSync(userscriptPath, 'utf8');
    assert.match(source, /abortDividerDrag/,
        'theater-split.user.js must keep the abortDividerDrag helper');
});

test('fullscreen exit only pins a px player width while the resize observer is attached', () => {
    // The resize observer is disconnected while the split is collapsed, so a
    // px width written on fullscreen exit survived every later window resize
    // until the next expand. Collapsed state must stay fluid.
    const moduleSource = fs.readFileSync(path.join(__dirname, MODULE_PATH), 'utf8');
    for (const [label, source] of [['sticky-video module', moduleSource]]) {
        const start = source.indexOf('const leftW = this._isSplit');
        assert.ok(start > -1, `${label} must compute a restore width on fullscreen exit`);
        const block = source.slice(start, start + 700);
        assert.match(block, /:\s*0;/,
            `${label} must not fall back to a window.innerWidth px snapshot when collapsed`);
        assert.match(block, /width: leftW > 0 \? leftW \+ 'px' : '100%'/,
            `${label} must restore a fluid width unless the split pane measured one`);
        assert.doesNotMatch(block, /:\s*window\.innerWidth;/,
            `${label} collapsed branch must not pin the viewport width in pixels`);
    }
});

const STICKY_MODULE_SOURCE = readTheaterSplitSource();

// ── Collapse belongs to the comments pane, not the video ───────────────
// Scrolling up while the pointer rested over the player used to throw the
// split away on a 3-tick guard. Collapse is now owned solely by the comments
// column reaching its top and being pushed past it.
test('scrolling over the video never collapses the split', () => {
    for (const [label, source] of [['module', STICKY_MODULE_SOURCE]]) {
        const start = source.indexOf('this._wheelHandler = (e) => {');
        assert.ok(start > -1, `${label} must define the document wheel handler`);
        const handler = source.slice(start, start + 2600);

        assert.ok(!/isOverPlayer\(e\.target\) && e\.deltaY < 0[\s\S]{0,400}_collapseSplit/.test(handler),
            `${label}: an up-scroll over the player must not reach _collapseSplit`);
        assert.ok(!handler.includes('_playerCollapseCount'),
            `${label}: the player-side collapse counter must be gone entirely`);

        // It still proxies the gesture, in both directions, because the page
        // scroller is disabled while the split is open.
        assert.match(handler, /scrollEl\.scrollTop \+= e\.deltaY;/,
            `${label}: wheel over the player must still scroll the comments pane`);

        // Same rule for touch: no pull-down-on-video collapse.
        const touchStart = source.indexOf('this._touchMoveHandler = (e) => {');
        const touchHandler = source.slice(touchStart, touchStart + 1800);
        assert.ok(!/isOverPlayer\(e\.target\) && delta < -40[\s\S]{0,200}_collapseSplit/.test(touchHandler),
            `${label}: a swipe over the player must not collapse the split`);
        assert.ok(!/delta < -40 && scrollEl\.scrollTop <= 0/.test(touchHandler),
            `${label}: the forwarded-touch path must not collapse either`);
    }
});

test('the comments pane collapses only after being pushed past its top', () => {
    for (const [label, source] of [['module', STICKY_MODULE_SOURCE]]) {
        const start = source.indexOf('this._rightWheelHandler = (e) => {');
        assert.ok(start > -1, `${label} must define the comments-pane wheel handler`);
        const handler = source.slice(start, start + 900);

        // Reaching the top is not enough — that is what "past the title" means.
        // The surface is the one the handler sits on: a past live stream moves
        // it between the chat replay and the comments.
        assert.match(handler, /\(e\.currentTarget \|\| scrollEl\)\.scrollTop <= 0 && e\.deltaY < 0/,
            `${label}: collapse must require being at the top AND still scrolling up`);
        assert.match(handler, /_collapseScrollCount >= 3/,
            `${label}: landing on the top edge must not collapse on its own`);
        assert.match(handler, /_collapseScrollCount = 0;\s*\n\s*\}\s*\n\s*\};/,
            `${label}: any downward scroll must reset the counter`);
    }
});

test('a burst of player resize nudges fires one resize within a few frames', (t) => {
    const { mod } = loadModule();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const originalWindow = globalThis.window;
    const fired = [];
    globalThis.window = { dispatchEvent: (event) => fired.push(event.type) };
    try {
        const feature = mod.createStickyVideoFeature({});
        feature._triggerPlayerResize();
        t.mock.timers.tick(10);
        feature._triggerPlayerResize();
        feature._triggerPlayerResize();
        t.mock.timers.tick(40);
        assert.deepEqual(fired, ['resize'],
            'the controls follow the new player width within 50ms, once per burst');
    } finally {
        globalThis.window = originalWindow;
    }
});

test('a window resize gets one player nudge, and the nudge never answers itself', (t) => {
    // Live probe 2026-10-13: the split's window-resize listener answered
    // its own synthetic resize 32 ms later, forever (about 20 a second).
    // Each one resized YouTube's player, and a player resize between
    // mousedown and click tells YouTube's click handler the click was a
    // scrub, so a single click on the video never paused it.
    const { mod } = loadModule();
    const documentRef = fakeTreeDocument();
    const player = documentRef.createElement('div');
    player.id = 'player-container';
    const below = documentRef.createElement('div');
    below.id = 'below';
    documentRef.body.append(player, below);
    const listeners = new Map();
    let nudges = 0;
    const saved = {
        document: globalThis.document,
        window: globalThis.window,
        ResizeObserver: globalThis.ResizeObserver,
        MutationObserver: globalThis.MutationObserver,
        requestAnimationFrame: globalThis.requestAnimationFrame
    };
    t.mock.timers.enable({ apis: ['setTimeout'] });
    globalThis.document = documentRef;
    globalThis.window = {
        innerWidth: 1440,
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
        dispatchEvent(event) {
            if (event.type === 'resize') nudges++;
            for (const fn of [...(listeners.get(event.type) || [])]) fn(event);
            return true;
        },
        scrollTo() {}
    };
    globalThis.ResizeObserver = class { observe() {} disconnect() {} };
    globalThis.MutationObserver = class { observe() {} disconnect() {} takeRecords() { return []; } };
    globalThis.requestAnimationFrame = (callback) => { callback(); return 1; };
    try {
        const feature = mod.createStickyVideoFeature({});
        feature._getPlayer = () => player;
        feature._getBelow = () => below;
        feature._getChatEl = () => null;
        feature._layoutSplitLiveHeaderActions = () => {};
        feature._videoType = 'standard';
        // A timer scheduled inside a tick waits for the next one, so time
        // moves in frame-sized steps, the way the loop actually ran.
        const runFor = (ms) => { for (let at = 0; at < ms; at += 16) t.mock.timers.tick(16); };
        feature._mountOverlay();
        runFor(2000);
        const settled = nudges;
        assert.ok(settled <= 1, `mounting nudges the player once at most (saw ${settled})`);

        // The user resizes the browser window.
        for (const fn of [...(listeners.get('resize') || [])]) fn({ type: 'resize', isTrusted: true });
        runFor(2000);
        assert.equal(nudges - settled, 1, 'one real resize, one nudge, then quiet');
    } finally {
        Object.assign(globalThis, saved);
    }
});

test('opening the split resizes the player before its panel transition ends', () => {
    const start = STICKY_MODULE_SOURCE.indexOf('_expandSplit() {');
    const expand = STICKY_MODULE_SOURCE.slice(start, STICKY_MODULE_SOURCE.indexOf('_collapseSplit(dismissed', start));
    const widthSet = expand.indexOf("player.style.setProperty('width', leftPct + '%', 'important');");
    const nudge = expand.indexOf('this._triggerPlayerResize();', widthSet);
    assert.ok(widthSet > -1 && nudge > widthSet && nudge < expand.indexOf("addEventListener('transitionend'"),
        'the player narrows and YouTube relays its controls right away, not after the slide');
    const scrollReset = expand.indexOf('below.scrollTop = 0');
    assert.ok(scrollReset > -1 && scrollReset < expand.indexOf('const onExpanded = () => {'),
        'the pane opens on the title up front, so an early scroll is never yanked back');
    assert.match(expand, /if \(this\._entering\) onExpanded\(\);\n\s*\}, 300\);/,
        'the fallback matches the shorter transition');
});

// ── Quick Links dropdown footer ────────────────────────────────────────
// The Edit and Settings controls are icon-only, but the footer was a
// 2-column 1fr/1fr grid with align-items: stretch AND the buttons carry
// .ytkit-ql-item (flex: 1 1 auto) — so each was drawn as a half-width,
// 34px-tall slab holding a 12px glyph.
test('the Quick Links footer renders compact icon buttons, not half-width slabs', () => {
    const playerDock = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'player-dock', 'index.js'), 'utf8');
    // The userscript runs this same module, so its footer is this footer.
    assert.ok(userscriptBundles('features/player-dock/index.js'),
        'the userscript must ship the Player Dock module that owns the footer styles');
    const iconLibrary = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'core', 'icons.js'), 'utf8');

    const footerBuildStart = sources.ytkit.indexOf('// Bottom row: Edit + Settings');
    const footerBuildEnd = sources.ytkit.indexOf('menu.appendChild(bottomRow);', footerBuildStart);
    const footerBuild = footerBuildStart >= 0
        ? sources.ytkit.slice(footerBuildStart, footerBuildEnd + 260)
        : '';
    assert.match(iconLibrary, /\bedit:\s*\(\)\s*=>\s*createSVG/,
        'the shared icon library must own the Edit glyph');
    assert.match(iconLibrary, /function hardenOutlineIcon\(svg\)[\s\S]{0,900}style\.setProperty\('fill', 'none', 'important'\)[\s\S]{0,360}style\.setProperty\('stroke', 'currentColor', 'important'\)/,
        'the shared icon library must offer host-proof outline paint');
    assert.match(footerBuild, /ICONS\.edit\(\)/,
        'the Edit control must use the shared icon library');
    assert.match(footerBuild, /ICONS\.settings\(\)/,
        'the Settings control must use the shared icon library');
    assert.match(footerBuild, /style\.setProperty\([\s\S]{0,180}light-dark\(#334155, rgba\(226, 232, 240, 0\.86\)\)[\s\S]{0,180}'important'/,
        'footer controls must pin their theme foreground above YouTube button rules');
    assert.match(footerBuild, /hardenOutlineIcon\?\.\(icon\)/,
        'footer glyphs must use the shared host-proof outline helper');
    assert.doesNotMatch(footerBuild, /TrustedHTML\.setHTML\((?:editBtn|gear)/,
        'footer controls must not carry handwritten inline SVG markup');

    // Every lookup below is written against `selector{...}` with optional
    // spacing rather than the source formatting. Splitting on a literal
    // "selector {" once silently found nothing after a whitespace change, and a
    // loop over zero blocks asserts nothing at all, hence the >= 1 checks.
    const declarationsFor = (source, selector) => {
        const literal = selector.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
        const pattern = new RegExp(`${literal}${String.raw`\s*\{([^}]*)\}`}`, 'g');
        return [...source.matchAll(pattern)].map(match => match[1]);
    };

    for (const [label, source] of [['player-dock', playerDock]]) {
        // No footer row may still be a stretched two-column grid.
        const rows = declarationsFor(source, '.ytkit-ql-bottom');
        assert.ok(rows.length >= 1, `${label}: stylesheet must define the footer row`);
        for (const decl of rows) {
            assert.ok(!/grid-template-columns:\s*repeat\(2/.test(decl),
                `${label}: the footer must not lay two icon buttons out as equal columns`);
            assert.ok(!/align-items:\s*stretch/.test(decl),
                `${label}: stretching is what made them full-height slabs`);
        }
    }

    // And the buttons must opt out of the .ytkit-ql-item flex grow they inherit.
    for (const [label, source] of [['player-dock', playerDock]]) {
        const btnBlocks = declarationsFor(source, '.ytkit-ql-bottom-btn');
        assert.ok(btnBlocks.length >= 1, `${label}: stylesheet must define the button`);
        for (const decl of btnBlocks) {
            assert.match(decl, /flex:\s*0 0 auto/,
                `${label}: without this the .ytkit-ql-item flex grow stretches the button again`);
            // 28px in the base sheets, 26px in the denser po-drop override.
            assert.match(decl, /width:\s*2[0-9]px/, `${label}: the control should be a square, sized to its glyph`);
            assert.match(decl, /height:\s*2[0-9]px/);
        }

        const poBlocks = declarationsFor(source, '#ytkit-po-drop .ytkit-ql-bottom-btn');
        assert.ok(poBlocks.length >= 1, `${label}: stylesheet must define the compact override`);
        for (const decl of poBlocks) {
            assert.match(decl, /flex:\s*0 0 auto\s*!important/,
                `${label}: the compact override must not reintroduce the stretch`);
        }
    }

    assert.match(sources.ytkit,
        /html body \.ytkit-ql-drop \.ytkit-ql-bottom-btn \.ytkit-ql-icon[\s\S]{0,320}fill: none !important[\s\S]{0,160}stroke: currentColor !important/,
        'the footer icon root must resist YouTube dark-theme SVG paint rules');
    assert.match(sources.ytkit,
        /html body \.ytkit-ql-drop \.ytkit-ql-bottom-btn \.ytkit-ql-icon :is\(path, circle, rect, line, polyline, polygon\)[\s\S]{0,320}fill: none !important[\s\S]{0,160}stroke: currentColor !important/,
        'every outline glyph part must inherit the visible footer foreground');
    assert.match(sources.ytkit,
        /:is\(#ytkit-ql-menu, #ytkit-po-drop\) \.ytkit-ql-bottom-btn \.ytkit-ql-icon[\s\S]{0,420}fill: none !important[\s\S]{0,160}stroke: currentColor !important/,
        'real menu ids must outrank late YouTube SVG paint rules');
    assert.match(sources.ytkit,
        /html\[dark\] body \.ytkit-ql-drop \.ytkit-ql-bottom-btn[\s\S]{0,160}color: rgba\(226, 232, 240, 0\.86\) !important/,
        'dark YouTube button rules must not be able to repaint footer icons black');
    assert.match(sources.ytkit,
        /html:not\(\[dark\]\) body \.ytkit-ql-drop \.ytkit-ql-bottom-btn[\s\S]{0,160}color: #334155 !important/,
        'light mode must retain its own footer icon foreground');
});

test('the monolith carries only a descriptor stub for stickyVideo', () => {
    // What this replaces: ytkit.js used to hold a second, hand-synchronised
    // copy of this entire feature - 316,911 bytes and 133 behaviour
    // properties, parsed on every page load and then discarded by the `||`.
    // Keeping the two in step was manual, and a fix applied to one and not the
    // other diverged silently until a module failed to load and the stale copy
    // took over.
    const [fallback] = extractFeatureBlock(sources.ytkit, 'stickyVideo');
    assert.ok(fallback.length < 2000,
        `the stickyVideo fallback grew back to ${fallback.length} bytes; it must stay a descriptor stub`);
    for (const key of ['id', 'name', 'description', 'group', 'icon', 'pages']) {
        assert.match(fallback, new RegExp('\\b' + key + ':'), `the stub still needs ${key} for the settings list`);
    }
    assert.doesNotMatch(fallback, /_resolveSplitPanelType|buildSplitShellCss|_dockSplitHeader/,
        'behaviour belongs in the module, not in a second copy');
    assert.match(sources.ytkit, /YTKitFeatures\?\.stickyVideo\?\.createStickyVideoFeature/,
        'ytkit.js must still call the module factory');
});

test('Escape closes an open YouTube menu without collapsing the split', () => {
    const { escapeTargetsYouTubePopup } = require('../../extension/features/sticky-video/index.js');
    const popup = (attrs = {}, style = {}) => ({ hidden: false, style, getAttribute: (name) => attrs[name] ?? null });
    const doc = (popups) => ({ querySelectorAll: () => popups });
    const outside = { target: { closest: () => null } };
    const insideMenu = { target: { closest: (selector) => (selector.includes('tp-yt-iron-dropdown') ? {} : null) } };

    assert.equal(escapeTargetsYouTubePopup(insideMenu, doc([])), true, 'a key event from inside the menu belongs to the menu');
    assert.equal(escapeTargetsYouTubePopup(outside, doc([popup()])), true, 'an open dropdown takes Escape first');
    assert.equal(escapeTargetsYouTubePopup(outside, doc([popup({ 'aria-hidden': 'true' }, { display: 'none' })])), false,
        'a closed dropdown leaves Escape to the split');
    assert.equal(escapeTargetsYouTubePopup(outside, doc([])), false);

    const source = fs.readFileSync(path.join(__dirname, '../../extension/features/sticky-video/index.js'), 'utf8');
    const handler = source.slice(source.indexOf('this._keyHandler = (e) => {'), source.indexOf("document.addEventListener('keydown', this._keyHandler, true);"));
    assert.ok(handler.indexOf('escapeTargetsYouTubePopup(e, document)') > -1 && handler.indexOf('escapeTargetsYouTubePopup') < handler.indexOf('_collapseSplit'),
        'the split key handler checks for an open popup before collapsing');
});
