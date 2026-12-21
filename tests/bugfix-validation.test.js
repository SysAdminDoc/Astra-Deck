'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { findBalancedObjectLiteral } = require('../scripts/catalog-utils');
const { readTheaterSplitSource } = require('./helpers/source');

// The Theater Split sheets as the page receives them. The source builds them
// from scoped template fragments, so rule text is asserted on the output.
function splitSheets() {
    const stylesPath = require.resolve('../extension/features/sticky-video-styles/index.js');
    delete require.cache[stylesPath];
    const styles = require(stylesPath);
    return {
        shell: styles.buildSplitShellCss(),
        meta: styles.buildSplitMetaCss(),
        comments: styles.buildSplitCommentsCss()
    };
}

test('extension fetch rejects non-JSON-safe bodies before runtime messaging', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('function extensionRequest(details)');
    const end = source.indexOf('function extensionRequestAsync(details)');
    assert.ok(start > -1 && end > start, 'extensionRequest block should exist');

    const block = source.slice(start, end);
    const guardIndex = block.indexOf('if (unsupportedBody)');
    const dispatchIndex = block.indexOf('sendRuntimeMessage({');
    assert.ok(guardIndex > -1, 'extensionRequest should reject binary/form-data bodies');
    assert.ok(dispatchIndex > guardIndex, 'the body guard must run before chrome.runtime messaging');
    assert.match(block, /requestBody instanceof URLSearchParams\s*\? requestBody\.toString\(\)/,
        'URLSearchParams should be normalized to its JSON-safe string representation');
});

// ── searchFilterDefaults: sp values must be raw (not double-encoded) ──

test('searchFilterDefaults sp values are valid base64 sort parameters', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // Extract the spMap from the searchFilterDefaults feature
    const spMapMatch = source.match(/const spMap\s*=\s*\{([^}]+)\}/);
    assert.ok(spMapMatch, 'spMap should exist in source');

    const spMapStr = spMapMatch[1];
    // Values should NOT contain %25 (double-encoded percent signs)
    assert.ok(!spMapStr.includes('%25'), 'sp values must not be double-encoded (%25 found)');

    // Values should be raw base64: CAI=, CAM=, CAE=
    assert.ok(spMapStr.includes("'CAI='") || spMapStr.includes('"CAI="'), 'upload_date should map to CAI=');
    assert.ok(spMapStr.includes("'CAM='") || spMapStr.includes('"CAM="'), 'view_count should map to CAM=');
    assert.ok(spMapStr.includes("'CAE='") || spMapStr.includes('"CAE="'), 'rating should map to CAE=');
});

// ── _sanitizeFilename: must preserve Unicode characters ──

test('_sanitizeFilename preserves Unicode and produces valid filenames', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // Verify the sanitizer no longer strips non-ASCII
    assert.ok(!source.includes("[^\\x00-\\x7F]"), '_sanitizeFilename must not strip non-ASCII characters');
    // Verify it strips control characters
    assert.ok(source.includes("[\\x00-\\x1f]") || source.includes('\\x00-\\x1f'), '_sanitizeFilename should strip control characters');
});

test('copyVideoTitle uses a clipboard fallback path and clears reset timers', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'copyVideoTitle'");
    const end = source.indexOf("id: 'channelAgeDisplay'");
    assert.ok(start > -1 && end > start, 'copyVideoTitle block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("document.execCommand('copy')"), 'copyVideoTitle should fall back to document.execCommand(\'copy\')');
    assert.ok(block.includes('_resetTimer'), 'copyVideoTitle should keep a reset timer for transient button states');
    assert.ok(block.includes('this._clearResetTimer();'), 'copyVideoTitle should clear reset timers during lifecycle changes');
});

test('downloadThumbnail uses shared video id parsing and mutation retries', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'downloadThumbnail'");
    const end = source.indexOf("id: 'grayscaleThumbnails'");
    assert.ok(start > -1 && end > start, 'downloadThumbnail block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('const videoId = getVideoId();'), 'downloadThumbnail should use getVideoId() for the active video');
    assert.ok(block.includes("addMutationRule('downloadThumbnail'"), 'downloadThumbnail should retry when the watch action row hydrates late');
    assert.ok(block.includes('_sanitizeFilename('), 'downloadThumbnail should sanitize title-based filenames');
});

test('videoResolutionBadge supports SD and avoids direct thumbnail style mutation', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'videoResolutionBadge'");
    const end = source.indexOf("id: 'likeViewRatio'");
    assert.ok(start > -1 && end > start, 'videoResolutionBadge block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("label: 'SD'"), 'videoResolutionBadge should include an SD quality path');
    assert.ok(block.includes("thumb.classList.add('ytkit-res-host')"), 'videoResolutionBadge should use a host class for positioning');
    assert.ok(!block.includes("thumb.style.position = 'relative'"), 'videoResolutionBadge should not mutate thumbnail inline position styles');
});

test('playlistEnhancer restores duplicate hiding and copy fallback behavior', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'playlistEnhancer'");
    const end = source.indexOf("id: 'commentSearch'");
    assert.ok(start > -1 && end > start, 'playlistEnhancer block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('Hide Duplicates'), 'playlistEnhancer should expose a duplicate-hiding control');
    assert.ok(block.includes("document.execCommand('copy')"), 'playlistEnhancer should fall back to document.execCommand(\'copy\') for URL copy');
    assert.ok(block.includes("addMutationRule('playlistEnhancer'"), 'playlistEnhancer should resync when playlist panel content hydrates late');
});

test('customSpeedButtons rebinds to swapped videos and exposes pressed states', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'customSpeedButtons'");
    const end = source.indexOf("id: 'openInNewTab'");
    assert.ok(start > -1 && end > start, 'customSpeedButtons block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('_bindVideo(video)'), 'customSpeedButtons should rebind when the active video element changes');
    assert.ok(block.includes("addMutationRule('customSpeedButtons'"), 'customSpeedButtons should resync during late watch-page hydration');
    assert.ok(block.includes("button.setAttribute('aria-pressed'"), 'customSpeedButtons should expose active preset state via aria-pressed');
});

test('player quick links edit mode keeps delete buttons on the same row', () => {
    const fs = require('fs');
    const path = require('path');
    const { userscriptBundles } = require('./helpers/source');
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'player-dock', 'index.js'), 'utf8');

    const start = source.indexOf('#ytkit-po-drop .ytkit-ql-row');
    assert.ok(start > -1, 'player quick links row styles should exist');
    const block = source.slice(start, start + 2500);
    assert.match(block, /display:\s*flex\s*!important/, 'player quick links rows should use flex layout');
    assert.ok(!block.includes('display: block !important'), 'player quick links rows must not stack delete buttons as separate rows');
    assert.match(block, /#ytkit-po-drop\.ytkit-ql-editing \.ytkit-ql-del[\s\S]*?display:\s*inline-flex\s*!important/,
        'player quick links edit mode should show compact inline delete buttons');
    // The userscript kept its own copy of these rules. It runs the player
    // dock module now, so the rules above are the ones it injects.
    assert.ok(userscriptBundles('features/player-dock/index.js'),
        'the userscript must style its quick links from the player-dock module');
});

test('hidePinnedComments defaults on and targets modern pinned comment markup', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const coreStyles = fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'styles.js'), 'utf8');

    assert.equal(defaults.hidePinnedComments, true, 'pinned comments should be hidden by default');
    assert.match(source, /3:\s*\(s\)\s*=>\s*\{[\s\S]*?s\.hidePinnedComments\s*=\s*true;/,
        'settings migration should enable pinned comment hiding for existing profiles');

    const start = source.indexOf("id: 'hidePinnedComments'");
    assert.ok(start > -1, 'hidePinnedComments feature should exist');
    const end = source.indexOf("cssFeature('hideCommentDislikeButton'", start);
    assert.ok(end > start, 'hidePinnedComments feature should be before hideCommentDislikeButton');
    const block = source.slice(start, end);

    assert.ok(block.includes("'Comments'"), 'hidePinnedComments should appear in the Comments settings group');
    assert.ok(block.includes('ytd-comment-view-model[pinned]'), 'hidePinnedComments should target the modern pinned attribute');
    assert.ok(block.includes('#pinned-comment-badge:not(:empty)'), 'hidePinnedComments should target populated pinned badge containers');
    assert.ok(block.includes('ytd-pinned-comment-badge-renderer'), 'hidePinnedComments should target the pinned badge renderer');
    assert.ok(block.includes('data-ytkit-pinned-comment-hidden'), 'hidePinnedComments should add a durable hidden-thread marker');
    assert.ok(block.includes("thread.style.setProperty('display', 'none', 'important')"), 'hidePinnedComments should hide matched threads directly');
    assert.ok(block.includes('addScopedMutationRule('),
        'hidePinnedComments should process only newly inserted comment subtrees');
    assert.ok(block.includes('addedElements) => this._hidePinnedThreads(addedElements)'),
        'hidePinnedComments should pass the observer batch into its bounded subtree scan');
    assert.ok(!block.includes('addMutationRule(this.id, () => this._scheduleScan())'),
        'hidePinnedComments must not rescan every loaded thread after unrelated mutations');
    assert.ok(!coreStyles.includes("'hidePinnedComments'"), 'retired comment cleanup should not remove the active pinned comment style');
    assert.ok(!/\.style\.display = ''/.test(coreStyles),
        'no core sweep may unhide comment threads the active features hid');
});

test('no retired-comment sweep tears down comment features that are live again', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const retiredBlock = source.match(/const RETIRED_SETTING_KEYS = new Set\(\[([\s\S]*?)\]\);/)[1];
    const retired = new Set([...retiredBlock.matchAll(/^\s*'([A-Za-z]+)',/gm)].map((m) => m[1]));
    const live = new Set([
        ...[...source.matchAll(/\bid: '([A-Za-z]+)',/g)].map((m) => m[1]),
        ...[...source.matchAll(/cssFeature\('([A-Za-z]+)'/g)].map((m) => m[1])
    ].filter((id) => !retired.has(id)));
    const commentFeatures = ['chatStyleComments', 'commentEnhancements', 'commentNavigator', 'autoExpandComments',
        'hideCommentDislikeButton', 'hideCommentActionMenu', 'condenseComments', 'hideCommentTeaser',
        'commentSearch', 'commentFilterManager', 'watchPageRestyle'];
    for (const id of commentFeatures) assert.ok(live.has(id), `${id} is a live feature`);

    // Run any sweep core still exports over a page where every one of those
    // features is on: its styles in place, a search bar, marked comments and
    // a thread the comment filter hid.
    const styles = require('../extension/core/styles.js');
    const sweep = styles.cleanupRetiredCommentUi;
    if (typeof sweep !== 'function') return;
    const removed = [];
    const node = (label, extra = {}) => ({ label, dataset: {}, style: {}, classList: { remove() {} }, remove() { removed.push(label); }, ...extra });
    const thread = node('thread', { style: { display: 'none' }, dataset: { ytkitCommentFilterHidden: '1' } });
    const root = {
        querySelector: (selector) => {
            const id = selector.replace('#yt-suite-style-', '');
            return live.has(id.replace(/-.*$/, '')) ? node(`style ${id}`) : null;
        },
        querySelectorAll: (selector) => {
            if (selector.includes('.ytkit-comment-search')) return [node('comment search bar')];
            if (selector.includes('[data-ytkit-chat]')) return [node('comment', { dataset: { ytkitChat: '1', ytkitEnhanced: '1' } })];
            if (selector === 'ytd-comment-thread-renderer') return [thread];
            return [];
        }
    };
    const hadElement = 'HTMLElement' in globalThis;
    const previous = globalThis.HTMLElement;
    globalThis.HTMLElement = Object;
    try { sweep(root); } finally { if (hadElement) globalThis.HTMLElement = previous; else delete globalThis.HTMLElement; }
    assert.deepEqual(removed, [], 'nothing a live feature put on the page is removed');
    assert.equal(thread.style.display, 'none', 'the thread Comment Filter hid stays hidden');
});

test('commentSearch only restores threads it hid and respects pinned comment hiding', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'commentSearch'");
    const end = source.indexOf("id: 'videoZoom'", start);
    assert.ok(start > -1 && end > start, 'commentSearch block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('ytkitCommentSearchHidden'), 'commentSearch should track which threads it hid');
    assert.ok(block.includes('ytkitCommentSearchDisplay'), 'commentSearch should preserve prior inline display values');
    assert.ok(block.includes('_restoreSearchHiddenThread(thread)'), 'commentSearch should use a dedicated restore path');
    assert.ok(block.includes("thread.dataset.ytkitPinnedCommentHidden === '1'"),
        'commentSearch restore should leave pinned comments hidden');
    assert.ok(block.includes('ytd-comment-thread-renderer[data-ytkit-comment-search-hidden="1"]'),
        'commentSearch destroy should only restore threads hidden by the search feature');
    assert.ok(!block.includes('ytd-comment-thread-renderer[style*="display: none"]'),
        'commentSearch destroy should not blindly unhide every hidden comment thread');
});

test('hideMembersOnly defaults on and detects modern lockup badges', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.equal(defaults.hideMembersOnly, true, 'members-only feed filtering should be enabled by default');

    const start = source.indexOf("id: 'hideMembersOnly'");
    const end = source.indexOf("id: 'hideNewsHome'", start);
    assert.ok(start > -1 && end > start, 'hideMembersOnly block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('pages: [PageTypes.HOME, PageTypes.SUBSCRIPTIONS]'),
        'hideMembersOnly should only run on Home and Subscriptions');
    assert.ok(block.includes("_cardSelector: 'ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer'"),
        'hideMembersOnly should scan modern feed card renderers');
    assert.ok(block.includes("'badge-shape .ytBadgeShapeText'"),
        'hideMembersOnly should inspect modern badge text nodes');
    assert.ok(block.includes("'.ytContentMetadataViewModelBadge'"),
        'hideMembersOnly should inspect metadata badge wrappers used by new lockups');
    assert.ok(block.includes("includes('members only')"),
        'hideMembersOnly should match the visible members-only badge text');
    assert.ok(block.includes('addScopedMutationRule(this.id, `${this._cardSelector}, '),
        'hideMembersOnly should react to newly inserted feed cards efficiently');
    assert.ok(block.includes("card.style.display = 'none'"),
        'hideMembersOnly should hide matched feed cards directly');
    assert.ok(!block.includes('[aria-label*="Members only"] { display: none !important; }'),
        'hideMembersOnly should no longer rely on the outdated aria-label-only CSS rule');
});

test('hideJumpAheadButton defaults on and targets player jump-ahead overlays safely', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.equal(defaults.hideJumpAheadButton, true, 'jump-ahead hiding should be enabled by default');
    assert.match(source, /hideJumpAheadButton:\s*true/, 'settings defaults should enable jump-ahead hiding');

    const start = source.indexOf("id: 'hideJumpAheadButton'");
    const end = source.indexOf("cssFeature('hideFundraiser'", start);
    assert.ok(start > -1 && end > start, 'hideJumpAheadButton block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("pages: [PageTypes.WATCH]"),
        'hideJumpAheadButton should only run on watch pages');
    assert.ok(block.includes("_hiddenAttr: 'data-ytkit-jump-ahead-hidden'"),
        'hideJumpAheadButton should mark hidden nodes for safe cleanup');
    assert.ok(block.includes("'jump ahead'"),
        'hideJumpAheadButton should look for the visible Jump Ahead label');
    assert.ok(block.includes("'jumping over commonly skipped section'"),
        'hideJumpAheadButton should also cover the follow-up overlay copy');
    assert.ok(block.includes("'#movie_player, .html5-video-player'"),
        'hideJumpAheadButton should stay scoped to the actual player surface');
    assert.ok(block.includes('.ytp-jump-ahead-button') && block.includes('[title*="Jump ahead" i]'),
        'hideJumpAheadButton should include structural and attribute-based CSS fallbacks without English aria-label selectors');
    assert.ok(block.includes("style.setProperty('display', 'none', 'important');"),
        'hideJumpAheadButton should hide matched controls directly');
    assert.ok(block.includes('addMutationRule(this.id'),
        'hideJumpAheadButton should react to overlays appearing during playback');
    assert.ok(block.includes('addNavigateRule(this.id'),
        'hideJumpAheadButton should rescan on SPA watch navigation');
    assert.ok(!block.includes('ytSpecTouchFeedbackShapeOverlayTouchResponseInverse { display: none !important; }'),
        'hideJumpAheadButton should not hide the generic touch-feedback class globally');
});

test('hideLiveChatEngagement also suppresses the subscriber-visibility live chat tooltip', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.equal(defaults.hideLiveChatEngagement, true, 'live chat engagement cleanup should stay enabled by default');

    const start = source.indexOf("id: 'hideLiveChatEngagement'");
    const end = source.indexOf("id: 'premiumLiveChat'", start);
    assert.ok(start > -1 && end > start, 'hideLiveChatEngagement block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('yt-live-chat-viewer-engagement-message-renderer, yt-live-chat-toast-renderer'),
        'hideLiveChatEngagement should still hide the broad live chat engagement surfaces');
    assert.ok(block.includes('people will be able to see that you subscribe to this channel'),
        'hideLiveChatEngagement should target the subscriber-visibility tooltip copy');
    assert.ok(block.includes("tooltip.closest('tp-yt-iron-dropdown')"),
        'hideLiveChatEngagement should hide the live chat tooltip container, not just the tooltip node');
    assert.ok(block.includes('addMutationRule(this.id'),
        'hideLiveChatEngagement should rescan for tooltip popups that appear on hover');
});

test('premium live chat keeps space between the author chip and message text', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'premiumLiveChat'");
    const end = source.indexOf("cssFeature('hidePaidPromotionWatch'", start);
    assert.ok(start > -1 && end > start, 'premiumLiveChat block should exist');

    const block = source.slice(start, end);
    assert.match(
        block,
        /yt-live-chat-author-chip\.yt-live-chat-text-message-renderer\s*\{[\s\S]*?margin:\s*1px 8px 0 0 !important;/,
        'premium live chat should reserve visible space after the author chip before message text'
    );
});

test('reaction spammer restores styled live chat reactions and ports the userscript loop', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // v3.23.0 N3: reaction spammer is opt-in only (default OFF). Brand-new
    // feature whose runtime risks YouTube account flagging; we require an
    // explicit user toggle. The previous assertion is inverted to pin the
    // new default.
    assert.equal(defaults.reactionSpammer, false, 'reaction spammer must default to OFF (N3)');
    assert.ok(!defaults.hiddenChatElements.includes('reactions'),
        'default live chat cleanup should not hide the native reactions control');

    const start = source.indexOf("id: 'reactionSpammer'");
    const end = source.indexOf("id: 'chatKeywordFilter'", start);
    assert.ok(start > -1 && end > start, 'reactionSpammer block should exist before the chat keyword filter');

    const block = source.slice(start, end);
    assert.ok(block.includes('_restoreReactionButton()'),
        'reaction spammer should actively restore the native reaction control');
    assert.ok(block.includes('_restoreReactionPopup()'),
        'reaction spammer should recover the expanded reaction popup when it is hidden');
    assert.match(block, /yt-reaction-control-panel-overlay-view-model[\s\S]*?yt-reaction-control-panel-view-model/,
        'reaction spammer should target both current reaction panel host variants');
    assert.ok(block.includes('yt-reaction-control-panel-view-model #expanded-buttons'),
        'reaction spammer should explicitly recover the expanded reaction buttons container');
    assert.ok(block.includes('yt-reaction-control-panel-view-model #collapsed-button yt-reaction-control-panel-button-view-model'),
        'reaction spammer should explicitly recover the native collapsed reaction button');
    assert.ok(block.includes("_pinVisibleAll('yt-reaction-control-panel-view-model #collapsed-button', 'flex')"),
        'reaction spammer should restore the collapsed reaction button with flex layout');
    assert.ok(block.includes("`, 'inline-flex');"),
        'reaction spammer should restore native reaction button internals without forcing them to block layout');
    assert.ok(block.includes('yt-reaction-control-panel-overlay-view-model #emoji-fountain'),
        'reaction spammer should keep the reaction fountain container visible');
    assert.ok(block.includes('_buildLauncher()'),
        'reaction spammer should expose a visible launcher button instead of requiring settings navigation');
    assert.ok(block.includes('ytkit-reaction-spammer-launcher'),
        'reaction spammer should render a live chat activation button');
    assert.ok(block.includes("storageWriteJSON(this._storageKey"),
        'reaction spammer should persist panel state in extension storage');
    assert.ok(block.includes('_fireTap(entry.button)'),
        'reaction spammer should use the userscript tap simulation path for reaction buttons');
    assert.ok(block.includes('Math.random()'),
        'reaction spammer should choose selected reactions in a randomized sequence');
    assert.match(source, /CHAT_FEATURE_IDS[\s\S]*?'reactionSpammer'/,
        'reaction spammer must initialize in the dedicated live_chat frame bootstrap path');
    assert.match(source, /merged\.hiddenChatElements\s*=\s*merged\.hiddenChatElements\.filter\(key\s*=>\s*key\s*!==\s*'reactions'\)/,
        'settings load should remove stale hidden reaction-panel defaults when reactionSpammer is enabled');
    assert.ok(source.includes("_reactionSpammerControlKeys: new Set(['reactions', 'support', 'emoji'])"),
        'hiddenChatElementsManager should keep composer controls visible while reactionSpammer is enabled');
    assert.match(source, /keepReactionControls\s*&&\s*this\._reactionSpammerControlKeys\.has\(key\)/,
        'hiddenChatElementsManager should not hide reaction-dependent live chat controls while reactionSpammer is enabled');
});

test('autoExpandComments defaults on and expands existing comment truncation immediately', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.equal(defaults.autoExpandComments, true, 'comment auto-expansion should be enabled by default');
    assert.match(source, /4:\s*\(s\)\s*=>\s*\{[\s\S]*?s\.autoExpandComments\s*=\s*true;/,
        'settings migration should enable comment auto-expansion for existing profiles');

    const start = source.indexOf("id: 'autoExpandComments'");
    const end = source.indexOf("id: 'commentEnhancements'", start);
    assert.ok(start > -1 && end > start, 'autoExpandComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("const moreBtn = exp.querySelector('#more, [slot=\"more\"], tp-yt-paper-button#more');")
        || block.includes("const moreBtn = exp.querySelector('#more, [slot=\"more\"], tp-yt-paper-button#more')"),
        'autoExpandComments should still click Read more when present');
    assert.ok(block.includes('tp-yt-paper-button#less'),
        'autoExpandComments should explicitly target Show less button variants');
    assert.ok(!block.includes('control.hidden = true') && !block.includes("control.setAttribute('hidden', '')"),
        'autoExpandComments must not rewrite watched hidden attributes and self-trigger the shared observer');
    assert.ok(block.includes('expandComments();'),
        'autoExpandComments should expand already-rendered comments immediately on init');
    assert.ok(block.includes('addScopedMutationRule(')
        && block.includes('(_target, addedElements) => expandComments(addedElements)'),
        'autoExpandComments should expand only newly loaded comment subtrees');
    assert.ok(block.includes('const expanders = new Set();'),
        'autoExpandComments should deduplicate nested insertion roots before processing');
});

test('video hider exposes split hide-all and restore-page controls', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'features', 'video-hider', 'index.js'), 'utf8');
    const panelSource = fs.readFileSync(path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'), 'utf8');

    const start = source.indexOf("id: 'hideVideosFromHome'");
    assert.ok(start > -1, 'video hider module should exist');

    const block = source.slice(start);
    assert.equal(defaults.hideVideosRemoveHiddenCards, false,
        'video hider should preserve CSS hiding by default');
    assert.equal(defaults.hideVideosShowFilterReason, false,
        'video hider should keep hidden-card explanations opt-in by default');
    assert.equal(defaults.hideVideosShowQuickHideButton, true,
        'video hider should keep quick hide controls enabled by default');
    assert.equal(defaults.hideVideosAllowChannelBlock, true,
        'video hider should keep right-click channel blocking enabled by default');
    assert.equal(defaults.hideVideosRememberRestoredVideos, true,
        'video hider should remember restored videos by default');
    assert.equal(defaults.hideVideosScopeHome, true,
        'video hider should run on Home by default');
    assert.equal(defaults.hideVideosScopeSubscriptions, true,
        'video hider should run on Subscriptions by default');
    assert.equal(defaults.hideVideosLowViewFilter, false,
        'video hider should leave low-view filtering opt-in by default');
    assert.equal(defaults.hideVideosLowViewThreshold, 1000,
        'video hider should ship a conservative low-view default threshold');
    assert.equal(defaults.hideVideosHideLive, false,
        'video hider should leave live-stream filtering opt-in by default');
    assert.equal(defaults.hideVideosHideUpcoming, false,
        'video hider should leave upcoming-premiere filtering opt-in by default');
    assert.equal(defaults.hideVideosHideMixes, false,
        'video hider should leave mix filtering opt-in by default');
    assert.equal(defaults.hideVideosHidePlaylists, false,
        'video hider should leave playlist filtering opt-in by default');
    assert.equal(defaults.hideVideosHideMovies, false,
        'video hider should leave movie filtering opt-in by default');
    assert.equal(defaults.hideVideosHideAutoDubbed, false,
        'video hider should leave auto-dubbed filtering opt-in by default');
    assert.equal(defaults.hideVideosWatchedRatio, 0,
        'video hider should leave watched-ratio filtering disabled by default');
    assert.ok(block.includes('_restoreHiddenVideosOnPage()'),
        'video hider should include a restore-on-page action');
    assert.ok(block.includes('_removeHiddenVideosOnPage()'),
        'video hider should include a remove-hidden-on-page action');
    assert.ok(block.includes('_getAllowedVideos()'),
        'video hider should keep a manual allowed-video list');
    assert.ok(block.includes('_addHiddenVideos(videoIds)') && block.includes('_removeHiddenVideos(videoIds)'),
        'video hider should support explicit hidden-list add/remove operations');
    assert.ok(block.includes('_normalizeVideoIdInput(value)'),
        'video hider should accept pasted video URLs or IDs in management controls');
    assert.ok(block.includes('_isVideoAllowed(videoId)'),
        'video hider should check manual allow rules before hiding');
    assert.ok(block.includes('if (videoId && this._isVideoAllowed(videoId)) return false;'),
        'video hider should let manual restores override automatic rules');
    assert.ok(block.includes('_getRestorableVideoIdsOnPage()'),
        'video hider should restore videos hidden by automatic rules on the current page');
    assert.ok(block.includes('_applyVideoHiddenState'),
        'video hider should centralize hide-versus-remove behavior');
    assert.ok(block.includes('_isScopeEnabledForPath'),
        'video hider should support per-surface scope controls');
    assert.ok(block.includes('_normalizeBlockedChannels(channels)')
        && block.includes('_isChannelBlocked(channelInfo)')
        && block.includes('_addBlockedChannel(channelInfo)')
        && block.includes('getBlockedChannelIdentityKeys(channelInfo)'),
        'video hider should normalize channel block records and match ID-first with fallbacks');
    assert.ok(block.includes('_extractVideoMetadata(element)')
        && block.includes('_matchesMetadataFilters(element')
        && block.includes('hideVideosLowViewFilter')
        && block.includes('hideVideosWatchedRatio'),
        'video hider should expose metadata-based content filters');
    assert.ok(block.includes('hideVideosRemoveHiddenCards'),
        'video hider should expose the remove-hidden-cards setting');
    assert.ok(block.includes('hideVideosShowFilterReason'),
        'video hider should expose the hidden-card explanation setting');
    assert.ok(block.includes('hideVideosShowQuickHideButton'),
        'video hider should expose the quick-hide button setting');
    assert.ok(block.includes('hideVideosAllowChannelBlock'),
        'video hider should expose the channel-block gesture setting');
    assert.ok(block.includes('hideVideosRememberRestoredVideos'),
        'video hider should expose restored-video memory control');
    assert.ok(block.includes('ytkit-hide-all-group'),
        'video hider should build a grouped hide/restore control');
    assert.ok(block.includes('ytkit-hide-all-remove-btn'),
        'video hider should build a remove-hidden quick action');
    assert.ok(block.includes('Restore hidden videos on this page'),
        'video hider should label the restore action clearly');
    assert.ok(block.includes('Remove Hidden Videos On This Page'),
        'video hider should label the remove action clearly');
    assert.ok(block.includes("document.querySelectorAll('.ytkit-hide-all-restore-btn')"),
        'video hider should keep restore controls in sync with page state');
    assert.ok(block.includes("document.querySelectorAll('.ytkit-hide-all-remove-btn')"),
        'video hider should keep remove controls in sync with page state');
    assert.ok(panelSource.includes('Allowed Videos')
        && panelSource.includes('Add Hidden Video')
        && panelSource.includes('Add Allowed Video')
        && panelSource.includes('Remove From List')
        && panelSource.includes('Clear Hidden List Only')
        && panelSource.includes('Restore & Allow')
        && panelSource.includes('Hidden Card Behavior')
        && panelSource.includes('Thumbnail Controls')
        && panelSource.includes('Run On')
        && panelSource.includes('Content Type Filters')
        && panelSource.includes('Low-View Threshold')
        && panelSource.includes('Hide Watched Ratio'),
        'video hider settings should expose manual list editing, allowlist, behavior, controls, scope, and content-type sections');
});

test('studio comments preserve native text selection on watch pages', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'removeAllShorts'", start);
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('_commentSelectionSelectStartHandler'),
        'studio comments should track a watch-page comment selection selectstart guard');
    assert.ok(block.includes('_isCommentTextSelectionTarget(target)'),
        'studio comments should detect when the user is targeting selectable comment text');
    assert.ok(block.includes('.thread-hitbox.style-scope.ytd-comment-thread-renderer'),
        'studio comments should disable the invisible comment hitbox overlay');
    assert.ok(block.includes('yt-core-attributed-string'),
        'studio comments should explicitly cover the newer attributed-string host');
    assert.ok(block.includes('-webkit-user-select: text !important;'),
        'studio comments should explicitly re-enable text selection');
    assert.ok(block.includes('cursor: text !important;'),
        'studio comments should use a text cursor for comment content');
    assert.ok(block.includes('#published-time-text a'),
        'studio comments should keep timestamp links in the interactive foreground');
    assert.ok(block.includes("setManagedStyle(hitbox, 'display', 'none')"),
        'studio comments should inline-hide legacy comment hitboxes when they appear');
    assert.ok(block.includes("window.addEventListener('selectstart', this._commentSelectionSelectStartHandler, true);"),
        'studio comments should protect selection before downstream handlers can cancel it');
    assert.ok(!block.includes("window.addEventListener('mousedown', this._commentSelectionMouseDownHandler, true);"),
        'studio comments should avoid a global mousedown capture guard that starves native text and link interactions');
    assert.ok(block.includes("window.removeEventListener('selectstart', this._commentSelectionSelectStartHandler, true);"),
        'studio comments should clean up the watch-page selection guard on destroy');
});

test('global comment text selection support covers community posts and comment surfaces', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('const commentTextSelectionSupport = {');
    const end = source.indexOf('//  SECTION 4: PREMIUM UI', start);
    assert.ok(start > -1 && end > start, 'global comment selection support block should exist');
    const block = source.slice(start, end);

    assert.ok(source.includes('const COMMENT_TEXT_SELECTION_ROOT_SELECTORS = ['),
        'global comment selection support should define comment/post root selectors');
    assert.ok(source.includes("'ytd-backstage-comment-renderer'"),
        'global comment selection support should cover backstage comment renderers');
    assert.ok(source.includes("'ytd-post-renderer'"),
        'global comment selection support should cover post renderers');
    assert.ok(source.includes("'ytd-backstage-post-thread-renderer'"),
        'global comment selection support should cover backstage post thread renderers');
    assert.ok(source.includes("'#home-content-text'"),
        'global comment selection support should cover compact post text');
    assert.ok(source.includes("'#post-text'"),
        'global comment selection support should cover full post text');
    assert.ok(source.includes('const commentTextSelectionSupport = {'),
        'global comment selection support should be centralized in a singleton helper');
    assert.ok(block.includes("_styleElement = injectStyle(css, 'ytkit-comment-text-selection', true);"),
        'global comment selection support should inject a dedicated style block');
    assert.ok(block.includes('if (!addedElements.length) return;'),
        'scoped-rule registration should not defeat idle stylesheet injection');
    assert.ok(block.includes('#published-time-text a'),
        'global comment selection support should preserve timestamp link interactivity');
    assert.ok(block.includes('_normalizeCommentSurface(root)'),
        'global comment selection support should normalize comment interaction surfaces');
    assert.ok(block.includes('new MutationObserver((records) => {'),
        'global comment selection support should re-apply safeguards as YouTube lazily renders new comments');
    assert.ok(block.includes("window.addEventListener('selectstart', this._selectStartHandler, true);"),
        'global comment selection support should guard selectstart in the capture phase');
    assert.ok(!block.includes("window.addEventListener('mousedown', this._mouseDownHandler, true);"),
        'global comment selection support should avoid a mousedown capture guard that blocks native text and link behavior');
    assert.ok(source.includes('COMMENT_TEXT_SELECTION_INTERACTIVE_SELECTORS'),
        'global comment selection support should exclude interactive targets');
    assert.ok(!source.includes("const COMMENT_TEXT_SELECTION_INTERACTIVE_SELECTORS = [\r\n        'a[href]'")
        && !source.includes("const COMMENT_TEXT_SELECTION_INTERACTIVE_SELECTORS = [\n        'a[href]'"),
        'global comment selection support should allow selection to begin inside linked text');
});

test('split comment replies keep nested cards readable', () => {
    const fs = require('fs');
    const path = require('path');
    const source = readTheaterSplitSource();
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');

    const comments = splitSheets().comments;
    assert.ok(comments.includes('ytd-comment-replies-renderer ytd-comment-replies-renderer { margin-inline-start: 32px !important; }'),
        'extension split replies should handle nested reply indentation separately');
    assert.match(comments, /ytd-comment-replies-renderer :is\(ytd-comment-view-model, ytd-comment-renderer\) > #body \{ grid-template-columns: 24px /,
        'extension split replies should use smaller avatars to preserve text width');
    assert.ok(comments.includes('-webkit-user-select: text !important;'),
        'extension split comments should allow selecting comment text');
    assert.ok(comments.includes('yt-core-attributed-string'),
        'extension split comments should cover the newer attributed-string host');
    assert.ok(comments.includes('cursor: text !important;'),
        'extension split comment text should use a text cursor');
    assert.ok(comments.includes('.thread-hitbox.style-scope.ytd-comment-thread-renderer { display: none !important; pointer-events: none !important; }'),
        'extension split comments should disable the invisible thread hitbox overlay');
    assert.ok(comments.includes('pointer-events: auto !important;'),
        'extension split comments should force pointer events onto the actual text containers');
    assert.ok(source.includes('_isSplitCommentTextTarget(target)'),
        'extension split should detect selectable comment-text targets explicitly');
    assert.ok(source.includes("window.addEventListener('selectstart', this._commentSelectionSelectStartHandler, true);"),
        'extension split should protect comment selection before downstream handlers can cancel it');
    assert.match(comments, /#more-replies-sub-thread[\s\S]{0,200}\{[\s\S]{0,400}height: 32px !important;[\s\S]{0,300}color: var\(--ytkit-split-accent-ink\) !important;[\s\S]{0,200}font-weight: 600 !important;/,
        'extension split replies toggle should be a quiet accent control on the 32px row');

    assert.ok(theaterSplit.includes('ytd-comment-replies-renderer ytd-comment-replies-renderer { margin-inline-start: 32px !important; }'),
        'standalone split replies should handle nested reply indentation separately');
    assert.ok(theaterSplit.includes('-webkit-user-select: text !important;'),
        'standalone split comments should allow selecting comment text');
    assert.ok(theaterSplit.includes('yt-core-attributed-string'),
        'standalone split comments should cover the newer attributed-string host');
    assert.ok(theaterSplit.includes('cursor: text !important;'),
        'standalone split comment text should use a text cursor');
    assert.ok(theaterSplit.includes('.thread-hitbox.style-scope.ytd-comment-thread-renderer'),
        'standalone split comments should disable the invisible thread hitbox overlay');
    assert.ok(theaterSplit.includes('pointer-events: auto !important;'),
        'standalone split comments should force pointer events onto the actual text containers');
    assert.ok(theaterSplit.includes('function isSplitCommentTextTarget(target)'),
        'standalone split should detect selectable comment-text targets explicitly');
    assert.ok(theaterSplit.includes("window.addEventListener('selectstart', commentSelectionSelectStartHandler, true);"),
        'standalone split should protect comment selection before downstream handlers can cancel it');
    assert.match(theaterSplit, /#more-replies-sub-thread[\s\S]{0,200}\{[\s\S]{0,400}height: 32px !important;[\s\S]{0,300}color: var\(--ts-accent-ink\) !important;[\s\S]{0,200}font-weight: 600 !important;/,
        'standalone split replies toggle should be the same quiet accent control');
});

test('split title header and comment composer stay visually compact', () => {
    const fs = require('fs');
    const path = require('path');
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');

    const { meta, comments } = splitSheets();
    assert.ok(meta.includes('text-wrap: pretty !important;'),
        'extension split title should wrap long titles without orphans');
    assert.match(comments, /#placeholder-area \{[\s\S]{0,200}min-height: 44px !important;/,
        'extension split composer placeholder should match the 44px input height');
    assert.ok(comments.includes('ytd-comment-simplebox-renderer:has(> #comment-dialog:not([hidden])) > :is(#author-thumbnail, #placeholder-area, #attachments, #thumbnail-input-row) { display: none !important; }'),
        'extension expanded split composer should hide the stale placeholder');
    assert.match(comments, /ytd-comment-simplebox-renderer:has\(> #comment-dialog:not\(\[hidden\]\)\) \{\n    display: grid !important;\n    grid-template-columns: minmax\(0, 1fr\) !important;/,
        'extension expanded split composer should let the editor take the full width');

    assert.ok(theaterSplit.includes('text-wrap: pretty !important;'),
        'standalone split title should wrap the same way');
    assert.match(theaterSplit, /#placeholder-area \{[\s\S]{0,200}min-height: 44px !important;/,
        'standalone split composer placeholder should match the input height');
    assert.ok(theaterSplit.includes('ytd-comment-simplebox-renderer:has(> #comment-dialog:not([hidden])) > :is(#author-thumbnail, #placeholder-area, #attachments, #thumbnail-input-row)'),
        'standalone expanded split composer should hide the stale placeholder');
    assert.ok(theaterSplit.includes('grid-template-columns: minmax(0, 1fr) !important;'),
        'standalone expanded split composer should let the editor take the full width');
});

test('split title header shows upload date and docks quick links beside YouTube logo', () => {
    const fs = require('fs');
    const path = require('path');
    const source = readTheaterSplitSource();
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');

    assert.ok(source.includes('_dockSplitHeader()'),
        'extension split should have a title-header docking routine');
    assert.ok(source.includes('ytkit-split-youtube-link'),
        'extension split should inject a YouTube subscriptions link beside the title');
    assert.ok(source.includes("homeLink.href = 'https://www.youtube.com/feed/subscriptions';"),
        'extension split YouTube logo should navigate to subscriptions');
    assert.ok(source.includes('ytkit-split-upload-date'),
        'extension split should render an upload-date chip in the header');
    assert.ok(source.includes('ytkit-split-upload-meta')
        && source.includes('ytkit-split-view-count'),
        'extension split should stack upload date and view count in the header metadata badge');
    assert.ok(source.includes('_getSplitViewCountText()')
        && source.includes('videoDetails?.viewCount')
        && source.includes('new Intl.NumberFormat(globalThis.YTKitCore?.formatLocale?.()).format(Math.floor(count))'),
        'extension split should format the current video view count from playerResponse');
    const { meta } = splitSheets();
    assert.ok(meta.includes('grid-template-columns: minmax(0, 1fr) auto auto !important;')
        && meta.includes('grid-template-areas: "date home actions" !important;'),
        'extension split title header should keep utilities on one compact row beneath the title');
    // The title sits in normal flow above the owner row now, so nothing can
    // overlap it and it shows in full instead of clamping at three lines.
    assert.ok(meta.includes('-webkit-line-clamp: unset !important;'),
        'extension split title should show in full');
    assert.ok(meta.includes('overflow-wrap: anywhere !important;'),
        'extension split title should protect the side rail from very long title tokens');
    assert.ok(source.includes("microformat?.publishDate"),
        'extension split upload date should prefer YouTube microformat publishDate');
    assert.ok(source.includes("actions.appendChild(logoWrap);"),
        'extension split should move the player quick-link launcher into the title header');
    const playerDock = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'player-dock', 'index.js'), 'utf8');
    assert.ok(playerDock.includes("getFeatureById('stickyVideo')?._dockSplitHeader?.();"),
        'player quick-link injection should hand off to the split title when split is open');
    assert.ok(playerDock.includes("logoWrap?.remove();"),
        'floating launcher cleanup should remove a title-docked launcher when disabled');

    assert.ok(theaterSplit.includes('function dockSplitHeader()'),
        'standalone split should mirror the title-header docking routine');
    assert.ok(theaterSplit.includes('ytkit-split-youtube-link'),
        'standalone split should inject a YouTube subscriptions link beside the title');
    assert.ok(theaterSplit.includes("homeLink.href = 'https://www.youtube.com/feed/subscriptions';"),
        'standalone split YouTube logo should navigate to subscriptions');
    assert.ok(theaterSplit.includes('ytkit-split-upload-date'),
        'standalone split should render the upload-date chip styling');
    assert.ok(theaterSplit.includes('ytkit-split-upload-meta')
        && theaterSplit.includes('ytkit-split-view-count'),
        'standalone split should stack upload date and view count in the header metadata badge');
    assert.ok(theaterSplit.includes('function getSplitViewCountText()')
        && theaterSplit.includes('videoDetails?.viewCount')
        && theaterSplit.includes('new Intl.NumberFormat().format(Math.floor(count))'),
        'standalone split should format the current video view count from playerResponse');
    assert.ok(theaterSplit.includes('grid-template-columns: auto auto minmax(0, 1fr) !important;')
        && theaterSplit.includes('"date date date" "home actions space" !important;'),
        'standalone split title header should put utilities below the upload details');
    assert.ok(theaterSplit.includes('-webkit-line-clamp: unset !important;'),
        'standalone split title should show in full');
    assert.ok(theaterSplit.includes('overflow-wrap: anywhere !important;'),
        'standalone split title should protect the side rail from very long title tokens');
    assert.ok(theaterSplit.includes("actions.appendChild(logoWrap);"),
        'standalone split should move an existing player quick-link launcher if present');
});

test('split live chat gets a video info header and premium divider treatment', () => {
    const fs = require('fs');
    const path = require('path');
    const source = readTheaterSplitSource();
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');
    // VideoTypeDetector moved to core/video-type.js
    // so the live-override invariant is asserted against the new source location.
    const videoTypeSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'video-type.js'),
        'utf8'
    );

    assert.ok(source.includes('_ensureSplitLiveHeader(rightPct)'),
        'extension split should create a live video info header');
    assert.ok(videoTypeSource.includes("const type = domType === 'live' ? 'live' : (responseType || domType || 'standard');"),
        'extension video type detection should let hydrated DOM live signals override stale playerResponse VOD');
    assert.match(source, /const detectedType = chatEl \? VideoTypeDetector\.refresh\(\) : this\._videoType;\s*this\._videoType = this\._resolveSplitPanelType\(detectedType, chatEl, below\);/,
        'extension split should re-detect chat video type at expand time and resolve visible chat separately from hidden premiered-video placeholders');
    assert.ok(source.includes("classList.toggle('ytkit-split-live', type === 'live')"),
        'extension split should mark live splits distinctly for cleanup and styling');
    assert.ok(source.includes('ytkit-split-live-header'),
        'extension live header should use a durable class for cleanup');
    assert.ok(source.includes("actions.className = 'ytkit-split-live-actions';"),
        'extension live header should include an actions dock');
    assert.ok(source.includes('ytkit-split-live-view-count')
        && source.includes('_getSplitLiveViewCountText()')
        && source.includes('_formatSplitLiveViewText(text)')
        && source.includes('this._formatSplitWatchingCount(playerResponse?.videoDetails?.viewCount)')
        && !source.includes("replace(/\\s+views$/i, ' watching now')"),
        'extension live header should extract current live viewers before falling back to total views, labelled through a locale key rather than an English suffix');
    assert.ok(source.includes('_formatSplitLiveInfoText(text, viewText = \'\')')
        && source.includes('_getSplitLiveInfoText(viewText = \'\')')
        && source.includes('const dateInfo = supplementalInfo || dateText;')
        && source.includes('const fullDateInfo = [supplementalInfo, dateText].filter(Boolean).join(\' | \');'),
        'extension live header should prioritize stream status while preserving the full date detail for hover');
    assert.ok(source.includes('_liveHeaderHeight: 154'),
        'extension live header should reserve space for channel, live metadata, and title');
    assert.ok(source.includes("channel.className = 'ytkit-split-live-channel';")
        && source.includes("date.className = 'ytkit-split-live-date';")
        && source.includes("videoDetails?.author"),
        'extension live header should show the posting profile with player-response fallback metadata');
    assert.ok(source.includes('_formatSplitLiveTitleText(title)')
        && source.includes('const title = this._formatSplitLiveTitleText(this._getSplitVideoTitleText());'),
        'extension live header should remove duplicated live markers from the visible title');
    assert.ok(source.includes('grid-template-areas:"channel actions" "title title" "meta meta"')
        && source.includes('const compact = headerWidth > 0 && headerWidth < 760')
        && source.includes('const narrow = headerWidth > 0 && headerWidth < 420')
        && source.includes("titleEl.style.setProperty('-webkit-line-clamp', '2')")
        && source.includes('maxHeaderHeight = Math.max(baseHeaderHeight, Math.min(260, Math.round(window.innerHeight * 0.42)))')
        && source.includes('const measuredCardHeight = Math.max(card?.scrollHeight || 0, card?.getBoundingClientRect?.().height || 0);')
        && source.includes('const measuredHeaderHeight = Math.ceil((measuredCardHeight || baseHeaderHeight - outerVerticalPadding) + outerVerticalPadding);'),
        'extension live header should clamp titles and switch to a bounded narrow layout');
    assert.ok(source.includes('grid-area:actions;display:flex;align-items:center;align-self:center;justify-content:flex-end;gap:8px;height:42px;min-height:42px')
        && source.includes('min-width:0;width:100%;max-width:100%;contain:inline-size;overflow:hidden;'),
        'extension live header should give pinned native actions a contained top-row grid measurement box');
    assert.ok(source.includes('const naturalWidth = Math.max(32, Math.ceil(rect.width || control.offsetWidth || 96));')
        && source.includes('const controlWidth = Math.max(32, Math.floor((availableWidth - gapWidth) / naturalMetrics.length));')
        && source.includes('width: Math.min(item.naturalWidth, controlWidth)')
        && source.includes("actions.style.width = '100%'")
        && source.includes("control.style.setProperty('max-width', `${width}px`, 'important');"),
        'extension live header should fit pinned controls inside the measured action row');
    assert.ok(source.includes('_findSplitSubscribeControl()'),
        'extension live header should locate the native subscribe/unsubscribe control');
    assert.ok(source.includes('_pinSplitLiveHeaderActions(controls, actions)'),
        'extension live header should visually pin native live actions without moving them from YouTube metadata');
    assert.ok(source.includes("control.dataset.ytkitSplitLivePinned = '1';"),
        'extension live header should tag pinned native controls for restoration');
    assert.ok(source.includes("control.style.setProperty('position', 'fixed', 'important');"),
        'extension live header should place native controls with fixed positioning so native menus keep working');
    assert.ok(source.includes('calc(100vh - ${liveHeaderTop}px)'),
        'extension live chat should be offset below the live header');
    assert.ok(source.includes('const liveHeaderTop = this._ensureSplitLiveHeader(newRightPct);')
        && source.includes("chatEl.style.setProperty('top', `${liveHeaderTop}px`, 'important');")
        && source.includes("chatEl.style.setProperty('height', `calc(100vh - ${liveHeaderTop}px)`, 'important');"),
        'extension divider resizing should keep the live header and chat geometry synchronized');
    const { shell } = splitSheets();
    assert.match(shell, /#ytkit-split-divider \{[\s\S]{0,200}background: var\(--ytkit-split-canvas\) !important;/,
        'extension divider base should use the opaque active-theme canvas');
    assert.match(shell, /#ytkit-split-divider:hover,\n[^{]*:focus-visible \{ background: color-mix\(in srgb, var\(--ytkit-split-accent\) 10%, var\(--ytkit-split-canvas\)\) !important; \}/,
        'extension divider hover should use a restrained tint of the active accent');
    assert.match(shell, /\.ytkit-divider-pip \{[\s\S]{0,700}color: var\(--ytkit-split-muted\) !important;/,
        'extension divider grip should use the active-theme neutral');
    assert.ok(!source.includes('rgba(59,130,246,0.22)') && !shell.includes('rgba(59,130,246,0.22)'),
        'extension divider hover should not use the old blue-purple color');

    assert.ok(theaterSplit.includes('function ensureSplitLiveHeader(rightPct)'),
        'standalone split should mirror the live video info header');
    assert.ok(theaterSplit.includes('const liveBadgeActive = liveBadge'),
        'standalone split should prefer hydrated live badge signals before treating chat as VOD');
    assert.ok(theaterSplit.includes("document.body.classList.toggle('ts-live', type === 'live')"),
        'standalone split should mark live splits distinctly for cleanup and styling');
    assert.ok(theaterSplit.includes('ytkit-split-live-header'),
        'standalone live header should use the same durable class');
    assert.ok(theaterSplit.includes("actions.className = 'ytkit-split-live-actions';"),
        'standalone live header should include an actions dock');
    assert.ok(theaterSplit.includes('ytkit-split-live-view-count')
        && theaterSplit.includes('function getSplitLiveViewCountText()')
        && theaterSplit.includes('function formatSplitLiveViewText(text)')
        && theaterSplit.includes("replace(/\\s+views$/i, ' watching now')"),
        'standalone live header should extract current live viewers before falling back to total views');
    assert.ok(theaterSplit.includes('function formatSplitLiveInfoText(text, viewText = \'\')')
        && theaterSplit.includes('function getSplitLiveInfoText(viewText = \'\')')
        && theaterSplit.includes('const dateInfo = supplementalInfo || dateText;')
        && theaterSplit.includes('const fullDateInfo = [supplementalInfo, dateText].filter(Boolean).join(\' | \');'),
        'standalone live header should prioritize stream status while preserving the full date detail for hover');
    assert.ok(theaterSplit.includes('const LIVE_HEADER_HEIGHT = 154;'),
        'standalone live header should reserve space for channel, live metadata, and title');
    assert.ok(theaterSplit.includes("channel.className = 'ytkit-split-live-channel';")
        && theaterSplit.includes("date.className = 'ytkit-split-live-date';")
        && theaterSplit.includes("videoDetails?.author"),
        'standalone live header should show the posting profile with player-response fallback metadata');
    assert.ok(theaterSplit.includes('function formatSplitLiveTitleText(title)')
        && theaterSplit.includes('const title = formatSplitLiveTitleText(getSplitVideoTitleText());'),
        'standalone live header should remove duplicated live markers from the visible title');
    assert.ok(theaterSplit.includes('grid-template-areas:"channel actions" "title title" "meta meta"')
        && theaterSplit.includes('const compact = headerWidth > 0 && headerWidth < 760')
        && theaterSplit.includes('const narrow = headerWidth > 0 && headerWidth < 420')
        && theaterSplit.includes("titleEl.style.setProperty('-webkit-line-clamp', '2')")
        && theaterSplit.includes('maxHeaderHeight = Math.max(baseHeaderHeight, Math.min(260, Math.round(window.innerHeight * 0.42)))')
        && theaterSplit.includes('const measuredCardHeight = Math.max(card?.scrollHeight || 0, card?.getBoundingClientRect?.().height || 0);')
        && theaterSplit.includes('const measuredHeaderHeight = Math.ceil((measuredCardHeight || baseHeaderHeight - outerVerticalPadding) + outerVerticalPadding);'),
        'standalone live header should clamp titles and switch to a bounded narrow layout');
    assert.ok(theaterSplit.includes('grid-area:actions;display:flex;align-items:center;align-self:center;justify-content:flex-end;gap:8px;height:42px;min-height:42px')
        && theaterSplit.includes('min-width:0;width:100%;max-width:100%;contain:inline-size;overflow:hidden;'),
        'standalone live header should give pinned native actions a contained top-row grid measurement box');
    assert.ok(theaterSplit.includes('const naturalWidth = Math.max(32, Math.ceil(rect.width || control.offsetWidth || 96));')
        && theaterSplit.includes('const controlWidth = Math.max(32, Math.floor((availableWidth - gapWidth) / naturalMetrics.length));')
        && theaterSplit.includes('width: Math.min(item.naturalWidth, controlWidth)')
        && theaterSplit.includes("actions.style.width = '100%'")
        && theaterSplit.includes("control.style.setProperty('max-width', `${width}px`, 'important');"),
        'standalone live header should fit pinned controls inside the measured action row');
    assert.ok(theaterSplit.includes('function findSubscribeControl()'),
        'standalone live header should locate the native subscribe/unsubscribe control');
    assert.ok(theaterSplit.includes('function pinLiveHeaderActions(controls, actions)'),
        'standalone live header should visually pin native live actions without moving them from YouTube metadata');
    assert.ok(theaterSplit.includes("control.dataset.ytkitSplitLivePinned = '1';"),
        'standalone live header should tag pinned native controls for restoration');
    assert.ok(theaterSplit.includes("control.style.setProperty('position', 'fixed', 'important');"),
        'standalone live header should place native controls with fixed positioning so native menus keep working');
    assert.ok(theaterSplit.includes('calc(100vh - ${liveHeaderTop}px)'),
        'standalone live chat should be offset below the live header');
    assert.ok(theaterSplit.includes('const liveHeaderTop = ensureSplitLiveHeader(rightPct);')
        && theaterSplit.includes("chatEl.style.setProperty('top', `${liveHeaderTop}px`, 'important');")
        && theaterSplit.includes("chatEl.style.setProperty('height', `calc(100vh - ${liveHeaderTop}px)`, 'important');"),
        'standalone divider resizing should keep the live header and chat geometry synchronized');
    assert.match(theaterSplit, /#ts-divider \{[\s\S]{0,200}background: var\(--ts-canvas\) !important;/,
        'standalone divider base should use the opaque active-theme canvas');
    assert.match(theaterSplit, /#ts-divider:hover,\n[^{]*:focus-visible \{ background: color-mix\(in srgb, var\(--ts-accent\) 10%, var\(--ts-canvas\)\) !important; \}/,
        'standalone divider hover should use a restrained tint of the accent');
    assert.match(theaterSplit, /\.ts-divider-pip \{[\s\S]{0,700}color: var\(--ts-muted\) !important;/,
        'standalone divider grip should use the active-theme neutral');
    assert.ok(!theaterSplit.includes('rgba(59,130,246,0.22)'),
        'standalone divider hover should not use the old blue-purple color');

    const extensionRestoreStart = source.indexOf('_restoreSplitActionDock()');
    const extensionRestore = source.slice(extensionRestoreStart, source.indexOf('// Bulk set/remove style properties', extensionRestoreStart));
    // Each anchor is asserted present first: indexOf returns -1 for a deleted
    // line, and -1 < anyPositiveIndex, so a bare ordering pin passes exactly
    // when the code it guards has been removed.
    for (const anchor of [
        'this._splitActionDockMoved = null;',
        'this._restoreSplitLiveHeaderActionPins();',
        'this._removeSplitLiveHeader();'
    ]) {
        assert.ok(extensionRestore.indexOf(anchor) > -1, `extension restore must still contain ${anchor}`);
    }
    assert.ok(extensionRestore.indexOf('this._splitActionDockMoved = null;') < extensionRestore.indexOf('this._removeSplitLiveHeader();'),
        'extension should restore moved native controls before removing the live header');
    assert.ok(extensionRestore.indexOf('this._restoreSplitLiveHeaderActionPins();') < extensionRestore.indexOf('this._removeSplitLiveHeader();'),
        'extension should restore visually pinned native controls before removing the live header');

    const standaloneRestoreStart = theaterSplit.indexOf('function restoreActionDock()');
    const standaloneRestore = theaterSplit.slice(standaloneRestoreStart, theaterSplit.indexOf('// ── Chat helpers', standaloneRestoreStart));
    for (const anchor of [
        'actionDockMoved = null;',
        'restoreLiveHeaderActionPins();',
        'removeSplitLiveHeader();'
    ]) {
        assert.ok(standaloneRestore.indexOf(anchor) > -1, `standalone restore must still contain ${anchor}`);
    }
    assert.ok(standaloneRestore.indexOf('actionDockMoved = null;') < standaloneRestore.indexOf('removeSplitLiveHeader();'),
        'standalone should restore moved native controls before removing the live header');
    assert.ok(standaloneRestore.indexOf('restoreLiveHeaderActionPins();') < standaloneRestore.indexOf('removeSplitLiveHeader();'),
        'standalone should restore visually pinned native controls before removing the live header');
});

test('standalone split title and owner rows keep a title-first hierarchy and working native menus', () => {
    const fs = require('fs');
    const path = require('path');
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');

    // The standalone stylesheet is generated from the extension sheets, so the
    // layout is pinned by the extension test; this covers what the standalone
    // adds and the stacking fixes it must not lose.
    assert.match(theaterSplit, /#title h1,\n[^{]*h1\.ytd-watch-metadata \{\n\s*order: 1 !important/,
        'standalone title leads the reading order');
    assert.ok(theaterSplit.includes('grid-template-areas: "owner sub" "actions actions" !important;'));
    assert.ok(theaterSplit.includes('#owner:not(:has(#subscribe-button *)) { grid-template-areas: "owner owner" "actions actions" !important; }'));
    assert.ok(theaterSplit.includes('function findNotificationControl()')
        && theaterSplit.includes('dockControl(findNotificationControl(), dock);'),
        'standalone split should dock subscribed-state notification controls into the aligned action row');
    assert.ok(theaterSplit.includes('function findPageControl()')
        && theaterSplit.includes('dockControl(findPageControl(), dock);'),
        'standalone split should dock page tools into the aligned action row');

    assert.match(theaterSplit, /#owner :is\(#subscribe-button, #notification-preference-button, #notification-preference-button \*\) \{\n\s*overflow: visible !important;\n\s*pointer-events: auto !important;/,
        'standalone notification controls should not clip or deactivate the bell dropdown');
    assert.ok(theaterSplit.includes('#owner #notification-preference-button { position: relative !important; z-index: 40 !important; }'),
        'the standalone bell sits above the owner action dock');
    assert.ok(theaterSplit.includes('body.ts-active :is(ytd-popup-container, tp-yt-iron-dropdown, ytd-menu-popup-renderer, ytd-multi-page-menu-renderer) { z-index: 2147483647 !important; }'),
        'standalone split should raise YouTube popups above the split player');
    assert.ok(theaterSplit.includes('#title #ytkit-po-logo-wrap.ytkit-ql-open { z-index: 2147483647 !important; }'));
    assert.ok(theaterSplit.includes('#title:has(#ytkit-po-logo-wrap.ytkit-ql-open) { z-index: 2147483646 !important; }'));
    assert.match(theaterSplit, /#title #ytkit-po-logo-wrap \.ytkit-ql-drop \{[\s\S]{0,120}right: 0 !important;[\s\S]{0,60}left: auto !important;[\s\S]{0,60}z-index: 2147483647 !important;/,
        'the launcher dropdown opens into the pane above the player');
});

test('extension split title and owner rows keep a title-first hierarchy and working native menus', () => {
    const source = readTheaterSplitSource();
    const { shell, meta } = splitSheets();
    const rule = (css, selectorTail) => {
        const at = css.indexOf(`${selectorTail} {`);
        assert.ok(at > -1, `${selectorTail} rule should exist`);
        return css.slice(at, css.indexOf('}', at));
    };

    const topRow = rule(meta, 'ytd-watch-metadata #top-row');
    for (const declaration of ['display: grid !important;', 'width: 100% !important;', 'min-width: 0 !important;', 'margin: 0 !important;', 'padding: 0 !important;']) {
        assert.ok(topRow.includes(declaration), `the top row should hold ${declaration}`);
    }
    const title = rule(meta, 'ytd-watch-metadata #title');
    assert.ok(title.includes('display: grid !important;') && title.includes('row-gap: 10px !important;')
        && title.includes('margin: 0 !important;') && title.includes('border: 0 !important;'),
        'the title is one plain grid, not a card');

    const owner = rule(meta, 'ytd-watch-metadata #owner');
    assert.ok(owner.includes('grid-template-columns: minmax(0, 1fr) auto !important;')
        && owner.includes('grid-template-areas: "owner sub" "actions actions" !important;'),
        'identity and Subscribe share a row above one action row');
    assert.ok(meta.includes('#owner:not(:has(#subscribe-button *)) { grid-template-areas: "owner owner" "actions actions" !important; }'),
        'a subscribed channel lets identity span the first row');
    assert.match(meta, /#owner #subscribe-button \{ grid-area: sub !important;/);
    assert.match(meta, /#owner \.ytkit-split-owner-actions \{\n    grid-area: actions !important;/);
    const orderOf = (selector) => {
        const match = meta.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{]*\\{ order: (\\d) !important; \\}`));
        assert.ok(match, `${selector} should have an order`);
        return Number(match[1]);
    };
    const like = orderOf('.ytkit-split-owner-actions > :is(segmented-like-dislike-button-view-model');
    const download = orderOf('.ytkit-split-owner-actions > .ytkit-local-dl-btn');
    const bell = orderOf('.ytkit-split-owner-actions > #notification-preference-button');
    const tools = orderOf('.ytkit-split-owner-actions > :is(#ytkit-page-btn-watch, #ytkit-watch-btn)');
    assert.ok(like < download && download < bell && bell < tools,
        'the dock reads Like, Download, the bell, then Astra tools');

    assert.ok(source.includes('_findSplitNotificationControl()')
        && source.includes('this._dockSplitControl(this._findSplitNotificationControl(), dock);'),
        'extension split should dock subscribed-state notification controls into the aligned action row');
    assert.ok(source.includes('_findSplitPageControl()')
        && source.includes('this._dockSplitControl(this._findSplitPageControl(), dock);'),
        'extension split should dock page tools into the aligned action row');

    const bellRule = rule(meta, '#owner :is(#subscribe-button, #notification-preference-button, #notification-preference-button *)');
    assert.ok(bellRule.includes('overflow: visible !important;') && bellRule.includes('pointer-events: auto !important;'),
        'extension notification controls should not clip or deactivate the bell dropdown');
    assert.ok(meta.includes('#owner #notification-preference-button { position: relative !important; z-index: 40 !important; }'),
        'the bell sits above the owner action dock');

    assert.ok(shell.includes(':is(ytd-popup-container, tp-yt-iron-dropdown, ytd-menu-popup-renderer, ytd-multi-page-menu-renderer) { z-index: 2147483647 !important; }'),
        'extension split should raise YouTube popups above the split player');

    assert.ok(meta.includes('#title #ytkit-po-logo-wrap.ytkit-ql-open { z-index: 2147483647 !important; }'),
        'the open launcher sits above everything');
    assert.ok(meta.includes('#title:has(#ytkit-po-logo-wrap.ytkit-ql-open) { z-index: 2147483646 !important; }'),
        'the title stack rises above sibling controls while the launcher is open');
    const drop = rule(meta, '#title #ytkit-po-logo-wrap .ytkit-ql-drop');
    for (const declaration of ['right: 0 !important;', 'left: auto !important;', 'z-index: 2147483647 !important;', 'max-height: min(440px, calc(100vh - 92px)) !important;']) {
        assert.ok(drop.includes(declaration), `the quick links dropdown should hold ${declaration}`);
    }
});

test('split theater supports middle-mouse autoscroll in the right column', () => {
    const fs = require('fs');
    const path = require('path');
    const source = readTheaterSplitSource();
    const theaterSplit = fs.readFileSync(path.join(__dirname, '..', 'theater-split.user.js'), 'utf8');

    assert.ok(source.includes('_middleMouseHandler'),
        'extension split should keep a removable middle-mouse listener');
    assert.ok(source.includes('_startSplitAutoscroll(e)'),
        'extension split should start a custom autoscroll loop');
    assert.ok(source.includes('e.button !== 1'),
        'extension autoscroll should only arm from the middle mouse button');
    assert.ok(source.includes('_shouldIgnoreSplitAutoscroll(e.target)'),
        'extension autoscroll should skip links and native YouTube controls');
    assert.ok(source.includes("'a[href]'"),
        'extension autoscroll ignore list should preserve middle-click-open-new-tab');
    assert.ok(source.includes('state.scrollEl.scrollTop += velocity * dt'),
        'extension autoscroll should scroll at a cursor-distance-controlled rate');
    assert.ok(source.includes('requestAnimationFrame(tick)'),
        'extension autoscroll should use animation frames instead of timers');
    assert.ok(source.includes("document.addEventListener('mouseup', state.upHandler, true);"),
        'extension autoscroll should only run while the middle mouse button is held');
    assert.ok(source.includes("document.removeEventListener('mouseup', state.upHandler, true);"),
        'extension autoscroll should clean up the hold-to-scroll mouseup listener');
    assert.ok(!source.includes('ytkit-split-autoscroll-marker'),
        'extension autoscroll should not show a custom on-screen marker');
    assert.ok(source.includes("document.addEventListener('mousedown', this._middleMouseHandler, true);"),
        'extension split should listen on document capture for fixed-position comment panes');
    assert.ok(source.includes("document.removeEventListener('mousedown', this._middleMouseHandler, true);"),
        'extension split should remove the middle-mouse listener on teardown');
    assert.ok(source.includes('this._stopSplitAutoscroll();'),
        'extension split should stop autoscroll during collapse and teardown');

    assert.ok(theaterSplit.includes('middleMouseHandler = startSplitAutoscroll;'),
        'standalone split should keep a removable middle-mouse listener');
    assert.ok(theaterSplit.includes('function startSplitAutoscroll(e)'),
        'standalone split should start a custom autoscroll loop');
    assert.ok(theaterSplit.includes('e.button !== 1'),
        'standalone autoscroll should only arm from the middle mouse button');
    assert.ok(theaterSplit.includes('shouldIgnoreSplitAutoscroll(e.target)'),
        'standalone autoscroll should skip links and native YouTube controls');
    assert.ok(theaterSplit.includes('state.scrollEl.scrollTop += velocity * dt'),
        'standalone autoscroll should scroll at a cursor-distance-controlled rate');
    assert.ok(theaterSplit.includes('requestAnimationFrame(tick)'),
        'standalone autoscroll should use animation frames instead of timers');
    assert.ok(theaterSplit.includes("document.addEventListener('mouseup', state.upHandler, true);"),
        'standalone autoscroll should only run while the middle mouse button is held');
    assert.ok(theaterSplit.includes("document.removeEventListener('mouseup', state.upHandler, true);"),
        'standalone autoscroll should clean up the hold-to-scroll mouseup listener');
    assert.ok(!theaterSplit.includes('ts-autoscroll-marker'),
        'standalone autoscroll should not show a custom on-screen marker');
    assert.ok(theaterSplit.includes("document.addEventListener('mousedown', middleMouseHandler, true);"),
        'standalone split should listen on document capture for fixed-position comment panes');
    assert.ok(theaterSplit.includes("document.removeEventListener('mousedown', middleMouseHandler, true);"),
        'standalone split should remove the middle-mouse listener on teardown');
    assert.ok(theaterSplit.includes('stopSplitAutoscroll();'),
        'standalone split should stop autoscroll during collapse and teardown');
});

test('watchPageRestyle gives native service popups the premium comment-card treatment', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'watchPageRestyle'");
    const end = source.indexOf("id: 'chatStyleComments'");
    assert.ok(start > -1 && end > start, 'watchPageRestyle block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("document.documentElement.classList.add('ytkit-watch-restyle')"),
        'watchPageRestyle should arm the shared normal YouTube surface theme');
    assert.ok(block.includes("document.documentElement.classList.remove('ytkit-watch-restyle')"),
        'watchPageRestyle should remove the shared theme marker on teardown');
    assert.ok(block.includes('const popupCss = `'), 'watchPageRestyle should define a dedicated native popup restyle');
    assert.ok(block.includes('_popupStyleElement'), 'watchPageRestyle should manage native popup styles separately from the core watch-page CSS');
    assert.ok(block.includes(':is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer)'),
        'watchPageRestyle should cover both service and navigation-style native popups');
    assert.ok(block.includes(':is(ytd-popup-container tp-yt-iron-dropdown, tp-yt-iron-dropdown.yt-live-chat-app)'),
        'watchPageRestyle should target both standard and live-chat native popup hosts');
    assert.ok(block.includes('#contentWrapper:has(ytd-menu-popup-renderer :is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer))'),
        'watchPageRestyle should target native YouTube service and navigation popup wrappers');
    assert.ok(block.includes('border-radius: 8px !important;'),
        'watchPageRestyle should give native service popups a refined rectangular premium surface');
    assert.ok(block.includes('--ytkit-native-menu-panel: #0d1928;')
        && block.includes('--ytkit-native-menu-panel: #ffffff;'),
    'watchPageRestyle should use explicit readable popup surfaces in both page themes');
    assert.ok(block.includes('--ytkit-native-menu-text: #f5f7fb;')
        && block.includes('--ytkit-native-menu-text: #172335;'),
    'watchPageRestyle should keep popup labels legible in dark and light themes');
    assert.ok(block.includes('backdrop-filter: none;'),
        'watchPageRestyle should avoid blur-heavy injected popup compositing');
    assert.ok(block.includes(':is(ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer).iron-selected'),
        'watchPageRestyle should style the active popup row state');
    assert.ok(block.includes('margin-right: 10px !important;'),
        'watchPageRestyle should preserve a readable icon-to-label gap for native popup rows');
    assert.ok(block.includes('ytd-menu-navigation-item-renderer > a'),
        'watchPageRestyle should stretch navigation popup anchors across the full menu width');
    assert.ok(block.includes('width: 100% !important;'),
        'watchPageRestyle should stretch native popup rows to the full menu width');
    assert.ok(block.includes('tp-yt-paper-listbox.yt-dropdown-menu'),
        'watchPageRestyle should also cover YouTube two-line dropdown menus');
    assert.ok(block.includes('#subtitle.style-scope.yt-dropdown-menu'),
        'watchPageRestyle should style two-line dropdown subtitles to match the premium popup treatment');
    assert.ok(block.includes('Normal watch comments stay themed even when Studio Comments is disabled.'),
        'watchPageRestyle should own a readable normal-comment fallback independently of Studio Comments');
    assert.match(block, /ytd-author-comment-badge-renderer\[creator\] \{\s*--ytd-author-comment-badge-background-color: var\(--ytkit-watch-raised\) !important;/,
        'watchPageRestyle should give the channel owner chip its own surface, or the inherited fill paints the name in the chip color');
    assert.ok(block.includes('body ytd-comment-view-model #author-text#author-text')
        && block.includes('body ytd-comment-renderer #content-text#content-text'),
        'watchPageRestyle should override YouTube late comment text rules in both renderer generations');
    assert.ok(block.includes('body ytd-comment-engagement-bar :is(svg, path)')
        && block.includes('background: transparent !important;'),
        'watchPageRestyle should keep nested comment action chrome flat instead of rendering white blocks');
    assert.ok(block.includes('border: 0 !important;')
        && block.includes('outline: 0 !important;'),
        'watchPageRestyle should clear YouTube nested button frames in dark mode');
    assert.ok(block.includes('.ytSubThreadConnection,')
        && block.includes('.ytSubThreadContinuation,')
        && block.includes('.ytSubThreadShadow')
        && block.includes('content: none !important;')
        && block.includes('border-inline-start-width: 0 !important;')
        && block.includes(') .continuation {'),
        'watchPageRestyle should remove native L-shaped reply connectors and their pseudo-elements');
    assert.ok(block.includes('ytd-watch-metadata #subscribe-button :is(')
        && block.includes('background: var(--ytkit-premium-accent-fill) !important;')
        && block.includes('border-color: transparent !important;'),
        'watchPageRestyle should preserve one flat primary subscribe action across both themes');
});

test('chatStyleComments gives creator hearts a dedicated compact badge treatment', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'"); 
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('ytd-comment-engagement-bar #creator-heart-button #hearted-thumbnail'),
        'chatStyleComments should hide the creator avatar thumbnail inside the compact heart control');
    assert.ok(block.includes('ytd-comment-engagement-bar #creator-heart-button #hearted-border'),
        'chatStyleComments should remove the oversized native heart border layer');
    assert.ok(block.includes('ytd-comment-engagement-bar #creator-heart-button #hearted'),
        'chatStyleComments should keep a dedicated heart glyph visible');
    assert.ok(block.includes('radial-gradient(circle at 30% 30%'),
        'chatStyleComments should give creator hearts a purpose-built compact badge surface');
});

test('chatStyleComments styles creator-heart tooltips to match the premium comment UI', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('tp-yt-paper-tooltip.ytd-creator-heart-renderer #tooltip'),
        'chatStyleComments should target the creator-heart tooltip body');
    assert.ok(block.includes('backdrop-filter: none;'),
        'chatStyleComments should keep creator-heart tooltips premium without blur-heavy compositing');
    assert.ok(block.includes('rgba(255, 228, 232, 0.96)'),
        'chatStyleComments should tint the creator-heart tooltip copy to match the heart accent');
});

test('live split engagement smoke scopes creator-heart checks to the active toolbar', () => {
    const fs = require('fs');
    const path = require('path');
    const smokeSource = fs.readFileSync(
        path.join(__dirname, '..', 'scripts', 'smoke-zero-ads-live.js'),
        'utf8'
    );

    assert.match(
        smokeSource,
        /const heart = toolbar[\s\S]*toolbar\.querySelectorAll\(/,
        'creator-heart geometry must come from the engagement toolbar being exercised'
    );
    assert.doesNotMatch(
        smokeSource,
        /const heart = pick\(\$\{JSON\.stringify\(SPLIT_ENGAGEMENT_HEART_SELECTOR\)\}\)/,
        'a document-wide creator-heart lookup can select a different offscreen comment'
    );
});

test('chatStyleComments removes reply-composer underline chrome', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('#reply-dialog ytd-commentbox tp-yt-paper-input-container[use-v2-underline]::before'),
        'chatStyleComments should disable the reply composer underline pseudo-element');
    assert.ok(block.includes('#reply-dialog ytd-commentbox .add-on-content'),
        'chatStyleComments should also hide reply composer add-on chrome below the field');
    assert.ok(block.includes('#reply-dialog ytd-commentbox #creation-box'),
        'chatStyleComments should clear reply composer box borders');
});

test('chatStyleComments fences :has reply-dialog selector with fallback CSS (EI-NEW1)', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('@supports selector(:has(*))'),
        'chatStyleComments should fence the :has reply-dialog selector behind @supports selector');
    assert.ok(block.includes('#reply-dialog:not(:has(ytd-commentbox:not([hidden])))'),
        'chatStyleComments should keep the precise :has selector for capable browsers');
    assert.ok(block.includes('@supports not selector(:has(*))'),
        'chatStyleComments should provide a no-:has fallback branch');
    assert.ok(block.includes('#comments .ytkit-replying ytd-comment-engagement-bar #reply-dialog'),
        'chatStyleComments fallback should reopen reply dialogs via the existing .ytkit-replying class');
});

test('chatStyleComments keeps comment action controls on a single row', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('flex-wrap: nowrap !important;'),
        'chatStyleComments should keep comment action rows from wrapping onto a second line');
    assert.ok(block.includes('#comments ytd-comment-engagement-bar #toolbar > *'),
        'chatStyleComments should lock every comment action item to its own non-stretching flex slot');
    assert.ok(block.includes('#comments ytd-comment-engagement-bar #reply-button-end .yt-spec-button-shape-next'),
        'chatStyleComments should keep the Reply control inline with the rest of the action row');
});

test('chatStyleComments hides dislike buttons in compact comment actions', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('#comments ytd-comment-engagement-bar #dislike-button'),
        'chatStyleComments should target the comment dislike control directly');
    assert.ok(block.includes('display: none !important;'),
        'chatStyleComments should hide the comment dislike control to preserve action-row space');
});

test('chatStyleComments lets comment text use nearly the full card width', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'chatStyleComments'");
    const end = source.indexOf("id: 'sponsorBlock'");
    assert.ok(start > -1 && end > start, 'chatStyleComments block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes('padding: 6px 6px 6px !important;'),
        'chatStyleComments should slim the comment card padding so text can use more of the card width');
    assert.ok(block.includes('gap: 6px !important;'),
        'chatStyleComments should reduce the avatar-to-text gutter');
    assert.ok(block.includes('padding-right: 6px !important;'),
        'chatStyleComments should reduce the reserved right-side gutter on comment content');
    assert.ok(block.includes("--ytd-comment-thumb-dimension', '24px'"),
        'chatStyleComments should tighten the renderer thumb dimension so the avatar lane stops wasting comment width');
    assert.ok(block.includes('max-width: none !important;'),
        'chatStyleComments should remove remaining content-width caps from comment text wrappers');
    assert.ok(block.includes("removeAttribute('optimal-reading-width-comments')"),
        'chatStyleComments should neutralize YouTube optimal-reading-width comment mode when it constrains the compact layout');
});

test('videoScreenshot exposes capture states and mutation-driven reinjection', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf("id: 'videoScreenshot'");
    const end = source.indexOf("id: 'perChannelSpeed'");
    assert.ok(start > -1 && end > start, 'videoScreenshot block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("_setState('capturing')"), 'videoScreenshot should expose an explicit capturing state');
    assert.ok(/\b_copyBlobToClipboard\(blob(?:,\s*mime)?\)/.test(block), 'videoScreenshot should report clipboard-copy outcomes instead of silently ignoring them');
    assert.ok(block.includes("addMutationRule('videoScreenshot'"), 'videoScreenshot should recover when player controls hydrate late');
    assert.ok(block.includes("btn.addEventListener('click'"), 'videoScreenshot should use an event listener rather than relying on btn.onclick');
});

// ── textarea input handler: must be debounced ──

test('textarea input handler uses debounce for feature reinit', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'), 'utf8');

    // Find the textarea input handler section
    const idx = source.indexOf('_textareaReinitTimer');
    assert.ok(idx > -1, 'textarea reinit should use a debounce timer (_textareaReinitTimer)');

    // Should not have direct destroy/init in the input handler without debounce
    const handlerSection = source.substring(
        source.indexOf("// Textarea input"),
        source.indexOf("// Select dropdown")
    );
    assert.ok(handlerSection.includes('setTimeout'), 'textarea handler should use setTimeout for debounce');
});

// ── textarea value: must use nullish coalescing ──

test('textarea value uses nullish coalescing to preserve falsy values', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'), 'utf8');

    // The textarea value assignment should use ?? not ||
    const textareaValueMatch = source.match(/textarea\.value\s*=\s*appState\.settings\[f\.settingKey \|\| f\.id\]\s*\?\?/);
    assert.ok(textareaValueMatch, 'textarea value should use ?? operator, not ||');
});

// ── guard block: all destructured functions must be checked ──

test('guard block checks all destructured core functions', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // Key functions that must be in the guard block
    const mustGuard = [
        'flushPendingStorageWrites',
        'shouldBuildPrimaryUI',
        'isTopLevelFrame',
        'isLiveChatFrame',
        'storageReadJSON',
        'storageWriteJSON',
        'registerFeature',
        'setFeatureHealth',
        'getFeatureHealthSnapshot',
        'getCategoryHealthSnapshot',
        'generateSettingsSchema',
    ];

    const guardBlock = source.substring(
        source.indexOf('if (\n        !addMutationRule'),
        source.indexOf("console.error('[YTKit] Core helpers missing")
    );

    for (const fn of mustGuard) {
        assert.ok(guardBlock.includes(`!${fn}`), `guard block must check for ${fn}`);
    }
});

test('ytkit feature lifecycle is bridged through the core registry', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.ok(source.includes('function registerRuntimeFeature(feature)'),
        'ytkit.js should register live features with the core feature registry');
    assert.ok(source.includes('registerRuntimeFeatures();'),
        'runtime features should be registered before bootstrap initializes them');
    assert.ok(source.includes("init: () => initFeatureLifecycle(feature, 'registry')"),
        'registry entries should wrap feature init through the shared lifecycle helper');
    assert.ok(source.includes("destroy: () => destroyFeatureLifecycle(feature, 'registry')"),
        'registry entries should wrap feature destroy through the shared lifecycle helper');
    assert.ok(source.includes('function initFeatureLifecycle(feature, source ='),
        'feature init should have one shared lifecycle path');
    assert.ok(source.includes('function destroyFeatureLifecycle(feature, source ='),
        'feature destroy should have one shared lifecycle path');
    assert.ok(source.includes('setFeatureHealth(feature.id'),
        'lifecycle changes should update registry feature health');
    assert.ok(source.includes('performance.now()') && source.includes('initMs'),
        'feature lifecycle should capture init/destroy timing via performance.now()');
    assert.ok(source.includes("featureHealth() { return getFeatureHealthSnapshot(); }"),
        'debug API should expose registry health snapshots');
    assert.ok(source.includes("categoryHealth() { return getCategoryHealthSnapshot(); }"),
        'debug API should expose category health snapshots');
    assert.ok(source.includes('settingsSchema() {'),
        'debug API should expose the registry-generated settings schema');
    assert.ok(source.includes('return generateSettingsSchema(settingsManager.defaults'),
        'settings schema should be generated from registry metadata plus defaults');

    const directLifecycleSnippets = [
        'feat.init?.(); feat._initialized = true',
        'feat.destroy?.(); feat._initialized = false',
        'f.init?.(); f._initialized = true',
        'f.destroy?.(); f._initialized = false',
        'feature.init?.(); feature._initialized = true',
        'feature.destroy?.(); feature._initialized = false',
        'parentFeature.init?.(); parentFeature._initialized = true',
        'parentFeature.destroy?.(); parentFeature._initialized = false'
    ];
    for (const snippet of directLifecycleSnippets) {
        assert.ok(!source.includes(snippet), `direct feature lifecycle snippet should use registry helpers: ${snippet}`);
    }
});

test('settings profiles expose safe store and full GitHub profile models', () => {
    const fs = require('fs');
    const path = require('path');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'default-settings.json'), 'utf8'));
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.equal(defaults.safeStoreProfile, true, 'safe store profile mode should default on');
    assert.equal(defaults.githubFullProfile, false, 'full GitHub profile mode should be opt-in');
    assert.equal(defaults.syncSafePrefs, true, 'safe preference sync should default on');
    assert.ok(Array.isArray(defaults.syncSafePrefsAllowlist) && defaults.syncSafePrefsAllowlist.includes('colorTheme'),
        'safe profile allowlist should include shareable visual preferences');
    assert.equal(defaults.advancedLocalPredicate, false, 'advanced local predicates must default off');
    assert.equal(defaults.advancedLocalPredicateCode, '', 'advanced local predicate code must default empty');

    assert.ok(source.includes('function createSettingsProfileSnapshot('),
        'profile snapshot creation should be centralized');
    assert.ok(!Object.hasOwn(defaults, 'aiSummaryApiKey'),
        'API keys must stay outside ordinary profile settings');
    assert.match(source, /RETIRED_SETTING_KEYS[\s\S]*?'aiSummaryApiKey'/,
        'legacy API-key settings must be retired during profile import');
    assert.ok(source.includes("'advancedLocalPredicateCode'"),
        'advanced local code should be explicitly modeled as unsafe for store profiles');
    assert.ok(source.includes('exportSafeStoreJson()'),
        'settingsProfiles should expose an explicit safe-store export');
    assert.ok(source.includes('exportGithubFullJson()'),
        'settingsProfiles should expose an explicit full GitHub export');
    assert.ok(source.includes('profileMode: resolvedMode'),
        'profile export payload should declare which profile model produced it');
});

test('selector health panel exposes refresh and JSON export controls', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    assert.ok(source.includes('function createSelectorHealthPanel()'),
        'selector health panel should have a dedicated renderer');
    assert.ok(source.includes("id: 'selectorHealthPanel'"),
        'selector health panel should be visible in the Advanced settings category');
    assert.ok(source.includes("handleFileExport('astra_deck_selector_health.json', exportSelectorHealthReport())"),
        'selector health panel should export the runtime selector report as JSON');
    assert.ok(source.includes("createToast('Selector health refreshed', 'success')"),
        'selector health panel should provide immediate refresh feedback');
    assert.ok(source.includes("selectorHealth() { return getSelectorHealthSnapshot(); }"),
        'window.ytkit should expose selectorHealth for runtime inspection');
});

test('MediaDL probe rejects legacy localhost services without Astra health identity', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );

    const start = source.indexOf('const MediaDLManager = {');
    const end = source.indexOf('showInstallPrompt(mode)', start);
    assert.ok(start > -1 && end > start, 'MediaDLManager block should exist');

    const block = source.slice(start, end);
    assert.ok(block.includes("_SERVICE_ID: 'astra-downloader'"), 'MediaDLManager should define the expected service id');
    assert.ok(block.includes('data.service === this._SERVICE_ID'), 'MediaDLManager should prefer explicit Astra health identity');
    assert.ok(block.includes('data.token_required === true && Number.isInteger(data.port)'), 'MediaDLManager should only accept legacy health responses with the Astra schema');
    assert.ok(block.includes('is occupied by a non-Astra downloader'), 'MediaDLManager should log ignored localhost impostor responses');
    assert.ok(block.includes('foreignServer = { port'), 'MediaDLManager should record the shadowing server so the repair prompt can name it');
});

// ── findBalancedObjectLiteral: edge cases ──

test('findBalancedObjectLiteral handles nested braces in strings', () => {
    const source = `
        defaults: {
            key: "value with { braces }",
            nested: { a: 1 }
        }
    `;
    const result = findBalancedObjectLiteral(source, 'defaults:');
    assert.ok(result, 'should find the object literal');
    assert.ok(result.startsWith('{'), 'should start with {');
    assert.ok(result.endsWith('}'), 'should end with }');
});

test('findBalancedObjectLiteral handles template literals', () => {
    const source = "defaults: { key: `template with { braces }`, b: 2 }";
    const result = findBalancedObjectLiteral(source, 'defaults:');
    assert.ok(result, 'should handle template literals');
    assert.ok(result.includes('b: 2'), 'should include full object');
});

test('findBalancedObjectLiteral handles comments with braces', () => {
    const source = `
        defaults: {
            // this { brace should be ignored
            key: true,
            /* also { this one } */
            other: false
        }
    `;
    const result = findBalancedObjectLiteral(source, 'defaults:');
    assert.ok(result, 'should handle comments');
    assert.ok(result.includes('other: false'), 'should include full object after comments');
});

test('findBalancedObjectLiteral returns null for missing token', () => {
    assert.equal(findBalancedObjectLiteral('no match here', 'defaults:'), null);
});

// ── Hardening pass: ensure previously-dead unsafe innerHTML assignments stayed removed ──

test('ytkit.js has no unsafe innerHTML reset on freshly created elements', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // Pattern: assign innerHTML to empty string on a variable that was just
    // created via document.createElement. Such assignments are dead code and
    // also trigger Trusted Types violations on strict YouTube pages.
    const badPattern = /document\.createElement\([^)]+\)[\s\S]{0,200}?\.innerHTML\s*=\s*['"]['"]\s*;/;
    assert.ok(!badPattern.test(source), 'freshly created DOM elements must not be reset via innerHTML = ""');
});

test('ytkit.js Reddit discussion links validate permalink via URL constructor', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // The hardened flow replaces raw concatenation with a URL constructor
    // guard that also requires the result to stay on reddit.com.
    assert.ok(source.includes("new URL(String(d.permalink || ''), 'https://www.reddit.com')"),
        'Reddit permalink should be normalised through the URL constructor');
    assert.ok(/reddit discussion|ytkit-rc-row[\s\S]*?rel = 'noopener noreferrer'/i.test(source)
        || source.includes("row.rel = 'noopener noreferrer';"),
        'Reddit discussion rows should set rel="noopener noreferrer"');
});

test('subtitle download no longer carries the unused unsafe _decode helper', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    // Dead code that violated Trusted Types has been removed.
    assert.ok(!/_decode\s*\(\s*s\s*\)\s*\{[\s\S]{0,100}?t\.innerHTML\s*=\s*s/.test(source),
        'subtitle _decode(s) with innerHTML=s must stay removed');
});

test('blocked channel avatar initial survives surrogate-pair names', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'features', 'settings-panel', 'index.js'), 'utf8');

    // Array.from() iterates by code point so emoji/CJK-only channel names
    // no longer render half of a surrogate pair in the avatar bubble.
    assert.ok(source.includes("Array.from(ch.name || ch.id || '?')[0]"),
        'blocked channel avatar initial should iterate by code point, not UTF-16 unit');
});

test('download progress panel close button stops the poll loop immediately', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );

    // The close handler synchronously flips `stopped` and clears the pending
    // setTimeout (via stopPolling()) so we don't keep hitting the local
    // downloader for a panel the user dismissed. The switch from setInterval
    // to a self-scheduling setTimeout chain (audit pass) also prevents two
    // polls from overlapping when the downloader is slow.
    const start = source.indexOf('function showDownloadProgress');
    assert.ok(start > -1, 'showDownloadProgress should exist');
    const block = source.slice(start, start + 16000);
    assert.ok(/closeBtn\.addEventListener\('click'[\s\S]*?stopPolling\(\)[\s\S]*?panel\.remove\(\)/.test(block),
        'close button should call stopPolling() before removing the panel');
    assert.ok(/const\s+stopPolling\s*=\s*\(\s*\)\s*=>\s*\{[\s\S]*?stopped\s*=\s*true[\s\S]*?clearTimeout\(pollTimer\)/.test(block),
        'stopPolling must flip the stopped flag and clear any pending setTimeout');
});

test('download progress reports durable queue and authentication recovery states', () => {
    const fs = require('fs');
    const path = require('path');
    const sources = [
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
    ];

    for (const sourcePath of sources) {
        const source = fs.readFileSync(sourcePath, 'utf8');
        const start = source.indexOf('function showDownloadProgress');
        assert.ok(start > -1, `showDownloadProgress should exist in ${sourcePath}`);
        const block = source.slice(start, start + 18000);
        assert.ok(block.includes("['pending', 'queued', 'paused', 'needs-auth']"),
            `queue states must be handled in ${sourcePath}`);
        assert.match(block, /data\.status === 'needs-auth'[\s\S]*?dlProgressStateNeedsAttention/,
            `authentication recovery must be actionable in ${sourcePath}`);
        assert.match(block, /pendingStatus[\s\S]*?dlProgressQueue/,
            `pending work must be labelled as queued in ${sourcePath}`);
    }

    // The userscript's own progress panel is gone. It runs this module, so
    // the queue and sign-in states above are the ones its users see.
    const { userscriptBundles } = require('./helpers/source');
    assert.ok(userscriptBundles('features/download-ui/index.js'),
        'the userscript must report download progress through the download-ui module');
});

test('handleFileImport guards against oversized files and FileReader errors', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');

    const start = source.indexOf('function handleFileImport');
    assert.ok(start > -1, 'handleFileImport should exist');
    const block = source.slice(start, start + 1500);
    assert.ok(block.includes('IMPORT_MAX_BYTES'), 'handleFileImport should enforce an import size cap');
    assert.ok(block.includes('reader.onerror'), 'handleFileImport should surface FileReader errors');
});

test('core storage retry rebuild uses a prototype-less merge target', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'core', 'storage.js'), 'utf8');

    // Regression check: before this fix, a retry would replace the no-prototype
    // pendingStorageWrites with a regular object literal, reintroducing a
    // proto-pollution footgun on a hot storage path.
    assert.ok(!/pendingStorageWrites\s*=\s*\{\s*\.\.\.writes/.test(source),
        'storage retry must not rebuild pendingStorageWrites with an object literal');
    assert.ok(source.includes('Object.create(null)'),
        'storage module should keep using Object.create(null) for pending writes');
});

test('compact layout preserves YouTube playlist and show sidebar offsets', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf("cssFeature('compactLayout'");
    const end = source.indexOf("cssFeature('thinScrollbar'", start);
    assert.ok(start > -1 && end > start, 'compactLayout feature should exist');

    const block = source.slice(start, end);
    assert.match(
        block,
        /ytd-two-column-browse-results-renderer:not\(\[page-subtype="playlist"\]\):not\(\[page-subtype="show"\]\)\s*\{\s*padding:\s*8px !important;/,
        'compact spacing must not override YouTube sidebar offsets on playlist or show pages'
    );
    assert.doesNotMatch(
        block,
        /(?:^|[\s`])ytd-two-column-browse-results-renderer\s*\{\s*padding:\s*8px !important;/,
        'a bare padding shorthand would move playlist rows underneath the fixed sidebar'
    );
});

test('hidden guide re-anchors fixed playlist and show headers to the full-width page', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf("id: 'hideSidebar'");
    const end = source.indexOf("id: 'uiStyleManager'", start);
    assert.ok(start > -1 && end > start, 'hideSidebar feature should exist');

    const block = source.slice(start, end);
    assert.match(
        block,
        /ytd-browse\[page-subtype="playlist"\]\s+yt-page-header-renderer\.page-header-sidebar,\s*ytd-browse\[page-subtype="show"\]\s+yt-page-header-renderer\.page-header-sidebar\s*\{\s*left:\s*0 !important;/,
        'fixed playlist/show headers must move with the full-width page manager when the guide is hidden'
    );
});

test('info-panel cleanup hides age-warning endpoints without hiding generic watch links', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf("cssFeature('hideInfoPanels'");
    const end = source.indexOf("id: 'redirectToVideosTab'", start);
    assert.ok(start > -1 && end > start, 'hideInfoPanels feature should exist');

    const block = source.slice(start, end);
    const endpoint = '.yt-formatted-string.style-scope.yt-simple-endpoint';
    assert.ok(
        block.includes(`ytd-watch-flexy ytd-player-error-message-renderer ${endpoint}`),
        'player error age-warning endpoints should be hidden'
    );
    assert.ok(
        block.includes(`ytd-watch-flexy ytd-watch-metadata .ytd-watch-metadata.style-scope > ${endpoint}`),
        'watch metadata age-warning endpoints should be hidden'
    );
    assert.doesNotMatch(
        block,
        new RegExp(`(?:^|[,\\n]\\s*)${endpoint.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,\\{]`),
        'the generic endpoint selector must stay context-scoped so channel and product links remain visible'
    );
});

// ── `skipped` outcome copy: companion v1.8.0 gave the status the opposite
// meaning of the retired download-archive feature it was invented for ──

test('the skipped download branch describes a non-download, never "Already Downloaded"', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'),
        'utf8'
    );

    const start = source.indexOf("if (data.status === 'skipped') {");
    assert.ok(start > -1, 'the skipped status branch should exist');
    const end = source.indexOf("if (data.status === 'error'", start);
    assert.ok(end > start, 'the skipped branch should be followed by the failure branch');
    const block = source.slice(start, end);

    assert.ok(block.includes('dlProgressStateNothingDownloaded'),
        'the skipped state pill should use the nothing-downloaded key');
    // Strip comments: the claim is about rendered copy, and the block
    // deliberately explains the retired archive semantics in prose.
    const rendered = block.replace(/\/\/[^\n]*/g, '');
    assert.ok(!/Already/i.test(rendered),
        'skipped now means nothing was written — the copy must not claim the file was already downloaded');
    assert.ok(block.includes("fill.style.width = '0%'"),
        'a run that wrote no file must not render a full progress bar');
    assert.ok(block.includes('data.error ||'),
        'the server-supplied reason should win over the generic fallback');
});

test('every locale defines the nothing-downloaded state and drops the retired key', () => {
    const fs = require('fs');
    const path = require('path');
    const localesDir = path.join(__dirname, '..', 'extension', '_locales');
    const locales = fs.readdirSync(localesDir);
    assert.ok(locales.length >= 11, 'the locale set should be intact');

    for (const locale of locales) {
        const messages = JSON.parse(
            fs.readFileSync(path.join(localesDir, locale, 'messages.json'), 'utf8')
        );
        assert.ok(messages.dlProgressStateNothingDownloaded?.message,
            `${locale} should define dlProgressStateNothingDownloaded`);
        assert.equal(messages.dlProgressStateAlreadyDownloaded, undefined,
            `${locale} should not keep the retired dlProgressStateAlreadyDownloaded key`);
        assert.doesNotMatch(messages.dlProgressSkippedDefault?.message ?? '', /Already/i,
            `${locale} skip fallback should not claim the file was already downloaded`);
    }
});

test('the userscript download poller terminates on a skipped result', async () => {
    // The hand-written userscript's poller once spun forever on `skipped`. It
    // runs the extension's download UI now, so that poller is driven here:
    // every re-poll timer fires at once, which turns a missed stop into a
    // second status request instead of a slow test.
    const fs = require('fs');
    const path = require('path');
    const { userscriptBundles } = require('./helpers/source');
    const { fakeTreeDocument } = require('./helpers/monolith');
    const { createDownloadUIFeature } = require('../extension/features/download-ui');
    assert.ok(userscriptBundles('features/download-ui/index.js'),
        'the userscript must poll downloads through the download-ui module');

    const statusRequests = [];
    const originalDocument = globalThis.document;
    const realTimeout = globalThis.setTimeout;
    globalThis.document = fakeTreeDocument(() => null);
    try {
        const feature = createDownloadUIFeature({
            getVideoId: () => 'dQw4w9WgXcQ',
            isWatchPagePath: () => true,
            supportsPopover: () => false,
            showToast() {},
            extensionFetchJson: async (request) => {
                statusRequests.push(request.url);
                return { data: { status: 'skipped', error: 'Every format was over the size limit.' } };
            },
            t: (_key, fallback) => fallback
        });
        globalThis.setTimeout = (fn) => { queueMicrotask(fn); return 0; };
        feature.showDownloadProgress('job1', 'tok', false);
        for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
    } finally {
        globalThis.setTimeout = realTimeout;
        globalThis.document = originalDocument;
    }
    assert.equal(statusRequests.length, 1, 'a skipped job must be the last status request');
    assert.match(statusRequests[0], /\/status\/job1$/);

    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'download-ui', 'index.js'), 'utf8');
    assert.ok(!source.includes("resp.message === 'Already downloaded'"),
        'the retired download-archive response check should be gone');
});

test('comment action menu stays clickable above the raised text layer', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('const commentTextSelectionSupport = {');
    const block = source.slice(start, source.indexOf('//  SECTION 4: PREMIUM UI', start));
    // The text layer lifts #main and #header to z-index 1. YouTube positions
    // the action menu absolutely over the header row, so it must sit higher.
    assert.match(block, /ytd-comment-view-model > #body > #action-menu,[\s\S]*?\{\s*z-index: 3 !important;\s*\}/,
        'the action menu must be raised above the z-index 1 text layer');
    assert.match(block, /#main, #header[^']*'\)\.forEach\(\(node\) => \{\s*setImportantDeclarations\(node, \[\['position', 'relative'\], \['z-index', '1'\]/,
        'the header layer stays at z-index 1, below the menu');
});

test('comment surface normalizing skips elements whose style property a page component replaced', () => {
    const fs = require('fs');
    const path = require('path');
    const vm = require('vm');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('function setImportantDeclarations(node, declarations) {');
    const end = source.indexOf('\n    }\n', start) + 6;
    assert.ok(start > -1 && end > start, 'the guarded style writer should exist');
    const setImportantDeclarations = vm.runInNewContext(`(${source.slice(start, end)})`);

    // YouTube's yt-attributed-string exposes its own style enum here when a
    // script shares the page's JS world.
    const shadowed = { style: Symbol('yt-attributed-string style') };
    assert.doesNotThrow(() => setImportantDeclarations(shadowed, [['z-index', '1']]));
    assert.doesNotThrow(() => setImportantDeclarations({}, [['z-index', '1']]));

    const calls = [];
    setImportantDeclarations({ style: { setProperty: (...args) => calls.push(args) } }, [['position', 'relative'], ['z-index', '1']]);
    assert.deepEqual(calls, [['position', 'relative', 'important'], ['z-index', '1', 'important']]);

    const normalize = source.slice(source.indexOf('_normalizeCommentSurface(root) {'), source.indexOf('_scheduleNormalize(root = document) {'));
    assert.ok(!/\bnode\.style\.setProperty\(|\bhitbox\.style\.setProperty\(/.test(normalize),
        'normalizing must go through the guarded writer, never style.setProperty directly');
});

test('a settings update that changes nothing does not restart running features', () => {
    const fs = require('fs');
    const path = require('path');
    const vm = require('vm');
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('function hasRelevantSettingsChange(feature, changedKeysSet) {');
    const end = source.indexOf('\n    }\n', start) + 6;
    assert.ok(start > -1 && end > start);
    const hasRelevantSettingsChange = vm.runInNewContext(`
        const getFeatureSettingKey = (feature) => feature.settingKey || feature.id;
        const arraySettingKeysByParentId = new Map([['hiddenChatElementsManager', ['hiddenChatElements']]]);
        (${source.slice(start, end)})`);
    const splitFeature = { id: 'stickyVideo' };
    assert.equal(hasRelevantSettingsChange(splitFeature, new Set()), false,
        'an empty diff must leave Theater Split (and every other feature) running as is');
    assert.equal(hasRelevantSettingsChange(splitFeature, null), true, 'an unknown diff still re-applies');
    assert.equal(hasRelevantSettingsChange(splitFeature, new Set(['commentBlockedAuthors'])), false);
    assert.equal(hasRelevantSettingsChange(splitFeature, new Set(['stickyVideo'])), true);
    assert.equal(hasRelevantSettingsChange({ id: 'commentBlockedAuthors', parentId: 'commentAuthorBlock' }, new Set(['commentAuthorBlock'])), true);
    assert.equal(hasRelevantSettingsChange({ id: 'hiddenChatElementsManager' }, new Set(['hiddenChatElements'])), true);
});
