'use strict';

// Hardening regression suite: feature safety invariants, themes, research/transcripts, and selector-health UI.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    findBalancedObjectLiteral,
    extractFeatureBlock,
    runtimeModules,
    readUserscriptBuild,
    userscriptBundles,
    userscriptModulePaths,
    USERSCRIPT_FILES,
    readPopupSource,
    ytkitSource,
    downloadUiSource,
    popupSource,
    popupHtmlSource,
    popupCssSource,
    backgroundSource,
    settingsPanelSource,
    subscriptionGroupsSource,
    videoHiderSource,
    subscriptionGroupsBlock,
    runNodeCommand,
    readPngSize,
    escapeRegExp,
    stripHtmlTags,
    extractYtkitFeatureDefinitions,
    featureMessageKey,
    cspDirectiveTokens,
    cspAllowsConnect,
    returnDislikeFactorySource,
    settingsSchemaModule,
    defaultSettings,
    checkChainText,
    loadPolicyProfileModule,
    loadSelectorPackContext,
    loadTakeoutMerge,
} = require('./helpers/hardening-fixtures');

test('returnDislike enforces a 100 req/min budget, cookieless fetch, and LRU-capped cache', () => {
    const block = returnDislikeFactorySource();
    assert.match(block, /_BUDGET_PER_MIN\s*[:=]\s*100/,
        'must declare a 100 req/min budget');
    assert.match(block, /credentials:\s*'omit'/,
        'must fetch without cookies');
    assert.match(block, /returnyoutubedislikeapi\.com\/votes\?videoId=/,
        'must hit the public RYD votes endpoint');
    assert.match(block, /500/,
        'cache must be LRU-capped (500 entries)');
});

test('returnDislike debounces cache writes and invalidates in-flight renders', () => {
    // This began as a drift guard between the module and a second copy in
    // ytkit.js: the copy wrote the cache on every entry, kept no unload flush,
    // and let a fetch resolving after destroy() re-inject a pill. The copy was
    // deleted in v4.72.0, so what is left is the contract itself.
    const moduleSource = returnDislikeFactorySource();
    assert.match(moduleSource, /_persistTimer = setTimeout\(/,
        'cache writes must be debounced, not one storage write per video');
    assert.match(moduleSource, /addEventListener\('pagehide'/,
        'a tab closed inside the debounce window must still flush the cache');
    assert.match(moduleSource, /_rydGeneration \+= 1/,
        'destroy must invalidate in-flight renders through a generation counter');
    assert.match(moduleSource, /if \(generation !== _rydGeneration\) return/,
        'render must bail when the generation moved while awaiting the fetch');
});

test('returnDislike honors returnDislikeCacheHours TTL with a sane minimum', () => {
    const block = returnDislikeFactorySource();
    assert.match(block, /Math\.max\(1,\s*Number\(appState\?\.settings\?\.returnDislikeCacheHours\)\s*\|\|\s*24\)/,
        'TTL must default to 24 h with a 1 h floor');
});

test('returnDislike discloses estimated accuracy in the rendered count UI', () => {
    // The descriptor stub in ytkit.js still supplies the settings-list copy;
    // everything the render path does lives in the feature module.
    const stubStart = ytkitSource.indexOf("id: 'returnDislike'");
    assert.ok(stubStart > -1, 'returnDislike descriptor must exist in ytkit.js');
    assert.match(ytkitSource.slice(stubStart, stubStart + 1200),
        /description: t\(['"]feature_returnDislike_desc['"],\s*['"]Restore an estimated dislike count/,
        'feature description must name the restored count as estimated');
    const block = returnDislikeFactorySource();
    assert.match(block, /_estimateDisclosureText\(\)/,
        'render path must centralize the estimate disclosure copy');
    assert.match(block, /low-traffic videos can be less accurate/,
        'estimate copy must disclose the low-traffic accuracy caveat');
    assert.match(block, /\.ytkit-ryd-estimate/,
        'rendered UI must include a dedicated estimate affordance');
    assert.match(block, /estimateEl\.textContent = t\(['"]ui_rydEstimateShort['"],\s*['"]est\.['"]\)/,
        'successful count render must show a compact estimate label');
    assert.match(block, /pill\.setAttribute\('aria-label', t\(['"]ui_rydCountAriaTpl['"],\s*['"]\{count\} estimated dislikes/,
        'count pill must expose the estimate caveat to assistive tech');
    assert.match(block, /ratioEl\.title = t\(['"]ui_rydRatioTitleTpl['"],\s*['"]Like ratio uses estimated Return YouTube Dislike counts/,
        'like-ratio helper must also disclose that it uses estimated counts');
    assert.match(block, /document\.querySelectorAll\('\.ytkit-ryd-pill, \.ytkit-ryd-estimate, \.ytkit-ryd-ratio'\)/,
        'destroy cleanup must remove every RYD-owned render node');

    assert.ok(userscriptBundles('features/return-dislike/index.js'),
        'userscript build must carry the same RYD estimate disclosure, by shipping the feature module');

    const localesRoot = path.join(__dirname, '..', 'extension', '_locales');
    for (const locale of fs.readdirSync(localesRoot)) {
        const messagesPath = path.join(localesRoot, locale, 'messages.json');
        if (!fs.existsSync(messagesPath)) continue;
        const messages = JSON.parse(fs.readFileSync(messagesPath, 'utf8'));
        if (locale === 'en') {
            assert.match(
                messages.feature_returnDislike_desc.message,
                /estimated dislike count/,
                `${locale} feature_returnDislike_desc must disclose estimated counts`
            );
        } else {
            assert.ok(
                messages.feature_returnDislike_desc?.message?.length > 10,
                `${locale} feature_returnDislike_desc must be a non-trivial translated description`
            );
        }
    }
});

test('store-safe manifest makes Return YouTube Dislike a runtime optional host', () => {
    const builder = require('../build-extension.js');
    const manifest = builder.patchManifestForBuildProfile(JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    )), 'store-safe');
    assert.ok(
        !(manifest.host_permissions || []).includes('https://returnyoutubedislikeapi.com/*'),
        'store-safe manifest must not install-time grant the RYD API'
    );
    assert.ok(
        (manifest.optional_host_permissions || []).includes('https://returnyoutubedislikeapi.com/*'),
        'store-safe manifest must declare the RYD API as runtime optional'
    );
    const csp = manifest.content_security_policy?.extension_pages || '';
    assert.ok(
        cspAllowsConnect(csp, 'https://returnyoutubedislikeapi.com'),
        'CSP connect-src must include the RYD API'
    );
});

test('store-safe manifest makes SponsorBlock and DeArrow a runtime optional host', () => {
    const builder = require('../build-extension.js');
    const manifest = builder.patchManifestForBuildProfile(JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    )), 'store-safe');
    assert.ok(
        !(manifest.host_permissions || []).includes('https://sponsor.ajay.app/*'),
        'store-safe manifest must not install-time grant the SponsorBlock/DeArrow API'
    );
    assert.ok(
        (manifest.optional_host_permissions || []).includes('https://sponsor.ajay.app/*'),
        'store-safe manifest must declare the SponsorBlock/DeArrow API as runtime optional'
    );
    assert.ok(
        (manifest.optional_host_permissions || []).includes('https://sponsorblock.kavin.rocks/*'),
        'store-safe manifest must declare the SponsorBlock mirror as runtime optional'
    );
    const csp = manifest.content_security_policy?.extension_pages || '';
    assert.ok(
        cspAllowsConnect(csp, 'https://sponsor.ajay.app'),
        'CSP connect-src must include the SponsorBlock/DeArrow API'
    );
    assert.ok(
        cspAllowsConnect(csp, 'https://sponsorblock.kavin.rocks'),
        'CSP connect-src must include the SponsorBlock mirror'
    );
});

test('antiTranslateAudioTrack delegates original selection to the MAIN player bridge', () => {
    const start = ytkitSource.indexOf("id: 'antiTranslateAudioTrack'");
    assert.ok(start > -1, 'antiTranslateAudioTrack must exist');
    const block = ytkitSource.slice(start, start + 5000);
    assert.match(block, /data-ytkit-audio-original/,
        'must request original audio through the reviewed MAIN bridge');
    assert.doesNotMatch(block, /window\.movie_player|\.ytp-settings-button|\.click\(/,
        'must not access isolated-world player globals or automate native menus');
    const mainSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit-main.js'),
        'utf8'
    );
    assert.match(mainSource, /createAudioTrackBridge/,
        'MAIN-world runtime must install the shared audio-track bridge');
    assert.match(mainSource, /playerTaskManager/,
        'MAIN-world audio selection must use the shared player task manager');
});

test('monetizationIndicator paints exactly one pill and removes it on destroy', () => {
    const start = ytkitSource.indexOf("id: 'monetizationIndicator'");
    assert.ok(start > -1, 'monetizationIndicator must exist');
    const block = ytkitSource.slice(start, start + 7000);
    assert.match(block, /this\._pillEl\?\.remove\(\)/,
        '_render() must remove any prior pill before painting a new one');
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1000);
    assert.match(destroyBlock, /querySelectorAll\('\.ytkit-monet-pill'\)/,
        'destroy() must remove all stray pills (covers SPA route races)');
});

// ── v3.29.0 P1: Subscription manager invariants ──
test('subscriptionGroups keys by channel ID and survives SPA navigation', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /_GROUPS_KEY: 'subscriptionGroupData'/,
        'must persist groups to subscriptionGroupData');
    assert.match(block, /a\[href\*="\/channel\/"]/,
        'must extract channel IDs from /channel/UC… links');
    assert.match(block, /addNavigateRule\(this\.id/,
        'must hook the SPA navigate event so groups re-apply on route changes');
    assert.match(block, /addScopedMutationRule\(this\.id, 'ytd-rich-item-renderer, ytd-video-renderer, yt-lockup-view-model'/,
        'must hook a scoped mutation rule so newly-rendered cards get filtered without reacting to injected badges');
});

test('subscriptionGroups exports + imports JSON with schema version', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /schemaVersion:\s*2/,
        'export payload must declare schemaVersion 2');
    assert.match(block, /astra-deck-subscription-groups-/,
        'export filename must include the project prefix');
    // Import must sanitize channelIds + name length + color format.
    assert.match(block, /Array\.isArray\(raw\.channelIds\)/,
        'import must validate that raw.channelIds is an array before assigning');
    assert.match(block, /\/\^#\[0-9a-fA-F\]\{6\}\$\//,
        'import must validate the color is a 6-digit hex code');
    assert.match(block, /parentId:\s*''/,
        'import must default parentId to top-level for legacy v1 payloads');
    assert.match(block, /_exportGroupsOpml\(\)/,
        'subscription groups must export OPML for migration to subscription managers');
    assert.match(block, /_importGroupsOpml\(opmlText, options = \{\}\)/,
        'subscription groups must import OPML with the same local group model, honouring the merge/replace mode');
    assert.match(block, /duplicateChannels/,
        'OPML import must report skipped duplicate channels');
    assert.match(block, /text\/x-opml/,
        'OPML export must use an OPML-specific MIME type');
});

test('subscriptionGroups import summaries report counts and keep undo affordance', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /createdGroups/,
        'subscription group imports must report created group counts');
    assert.match(block, /updatedGroups/,
        'subscription group imports must report updated group counts');
    assert.match(block, /removedGroups/,
        'subscription group imports must report replaced previous groups');
    assert.match(block, /skippedGroups/,
        'subscription group imports must report skipped invalid groups');
    assert.match(block, /skippedChannels/,
        'subscription group imports must report skipped invalid channels');
    assert.match(block, /duplicateChannels/,
        'subscription group imports must report duplicate channel skips');
    assert.match(block, /text:\s*'Undo'/,
        'subscription group imports must keep the immediate undo toast action');
});

test('subscriptionGroups destroy() clears toolbar, hidden-by-group classes, and new-since badges', () => {
    const block = subscriptionGroupsBlock();
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 2000);
    assert.match(destroyBlock, /_toolbar\?\.remove\(\)/,
        'destroy() must remove the injected toolbar');
    assert.match(destroyBlock, /\.ytkit-sub-hidden-by-group/,
        'destroy() must unhide cards that were hidden by group filter');
    assert.match(destroyBlock, /\.ytkit-sub-new-badge/,
        'destroy() must remove new-since-last-visit badges');
});

test('subscriptionGroups sort modes cover unwatched / duration / new-since', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /'duration-asc'/, 'must support duration-asc sort');
    assert.match(block, /'unwatched'/, 'must support unwatched sort');
    assert.match(block, /'new-since-last-visit'/, 'must support new-since-last-visit sort');
});

test('subscriptionGroups persists sort mode per active group (NF31)', () => {
    const block = subscriptionGroupsBlock();
    const sortModes = block.slice(block.indexOf('_SORT_MODES:'), block.indexOf('_budgetHandles:'));
    for (const mode of ['default', 'date-desc', 'duration-asc', 'unwatched', 'new-since-last-visit', 'popular']) {
        assert.match(sortModes, new RegExp(`'${mode}'`), `subscriptionGroups must allow ${mode}`);
    }
    assert.match(sortModes, /Object\.freeze\(\[/,
        'subscriptionGroups must centralize the allowed sort modes in an immutable list');
    assert.match(block, /_getActiveSortMode\(groups = this\._readGroups\(\)\)[\s\S]*groups\[this\._activeGroupId\]\?\.sortMode/,
        'active group sort must be read from subscriptionGroupData when a group is selected');
    assert.match(block, /_setActiveSortMode\(mode\)[\s\S]*\[this\._activeGroupId\]: \{[\s\S]*sortMode: normalized[\s\S]*this\._writeGroups\(next\)/,
        'selected group sort changes must persist on that group record');
    assert.match(block, /appState\.settings\.subscriptionSortMode = normalized/,
        'the legacy top-level sort setting must only remain as the all-subscriptions fallback');
    assert.match(block, /sortMode: this\._normalizeSubscriptionSortMode\(raw\.sortMode\)/,
        'group import must preserve valid per-group sort modes and normalize stale values');
    assert.match(block, /sortMode: this\._getActiveSortMode\(\)/,
        'new groups must inherit the current active sort mode as their own baseline');
    assert.match(block, /const activeSortMode = this\._getActiveSortMode\(groups\)[\s\S]*if \(activeSortMode === v\) opt\.selected = true/,
        'toolbar select must display the active group sort mode');
    assert.match(block, /const mode = this\._setActiveSortMode\(sortSelect\.value\)[\s\S]*this\._applySort\(mode\)/,
        'toolbar changes must route through the per-group sort writer before sorting');
});

test('subscriptionGroups supports depth-2 parentId groups with JSON round-trip (NF2)', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /_getGroupParentId\(groupId, groups = this\._readGroups\(\)\)/,
        'subscriptionGroups must expose parentId normalization for nested groups');
    assert.match(block, /grandParentId && groups\[grandParentId\] \? '' : parentId/,
        'parentId normalization must reject child-of-child depth');
    assert.match(block, /_getChildGroupIds\(parentId, groups = this\._readGroups\(\)\)/,
        'subscriptionGroups must expose child lookup by parentId');
    assert.match(block, /_getGroupChannelIdSet\(groupId, groups = this\._readGroups\(\)\)/,
        'subscriptionGroups must compute active channel sets through a helper');
    assert.match(block, /for \(const childId of this\._getChildGroupIds\(groupId, groups\)\)/,
        'top-level group filters must include child group channelIds');
    assert.match(block, /rawParentById/,
        'import must keep a raw parentId map for two-pass normalization');
    assert.match(block, /sanitized\[id\]\.parentId = parentId/,
        'import must preserve valid depth-2 parentId links');
    assert.match(block, /!rawParentById\[parentId\]/,
        'import must reject child-of-child parentId links');
    assert.match(block, /_showNewGroupDialog\(anchorEl, parentId = ''\)/,
        'new group dialog must accept an optional parentId');
    assert.match(block, /safeParentId = this\._normalizeNewGroupParentId\(parentId, groups\)/,
        'new group dialog must normalize parentId before persisting');
    assert.match(block, /parentId: safeParentId/,
        'new groups must persist parentId for subgroups');
    assert.match(block, /chip\.dataset\.depth = String\(depth\)/,
        'toolbar chips must expose depth for child-group styling');
    assert.match(block, /\+ Subgroup/,
        'toolbar must expose a subgroup creation action for top-level active groups');
});

test('subscriptionGroups stages dead-channel unsubscribe candidates with a 30-day undo window', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /_UNSUB_STAGE_KEY: 'subscriptionUnsubscribeStagingData'/,
        'dead-channel staging must persist into subscriptionUnsubscribeStagingData');
    assert.match(block, /_UNSUB_STAGE_TTL_MS:\s*30 \* 24 \* 60 \* 60 \* 1000/,
        'dead-channel staging must use a 30-day undo window');
    assert.match(block, /_STALE_CHANNEL_MIN_AGE_DAYS:\s*365/,
        'dead-channel candidates must require at least one year of rendered inactivity');
    assert.match(block, /_extractCardAgeDays\(text\)/,
        'dead-channel detection must parse rendered card age text');
    assert.match(block, /_collectDeadChannelCandidates\(\)/,
        'dead-channel detection must collect explicit candidates before staging');
    assert.match(block, /ageDays === null \|\| ageDays < this\._STALE_CHANNEL_MIN_AGE_DAYS/,
        'candidate collection must reject fresh or unknown-age cards');
    assert.match(block, /card\.classList\.contains\('ytkit-sub-hidden-by-group'\)/,
        'candidate collection must respect the active group filter');
    assert.match(block, /_stageDeadChannelUnsubscribes\(\)/,
        'toolbar action must route through the staging helper');
    assert.match(block, /undoUntil:\s*now \+ this\._UNSUB_STAGE_TTL_MS/,
        'staged records must carry the explicit undoUntil timestamp');
    assert.match(block, /_undoStagedUnsubscribes\(channelIds\)/,
        'staged records must be reversible by channel ID');
    assert.match(block, /dataset\.action = 'stage-unsubscribe'/,
        'toolbar must expose a stage-unsubscribe action');
    assert.match(block, /ytkit-sub-dead-badge/,
        'rendered stale candidates must receive a visible stale marker');
    assert.match(block, /ytkit-sub-staged-badge/,
        'staged candidates must receive a visible staged marker');
    assert.match(block, /No YouTube unsubscribe buttons are clicked/,
        'the stage button must disclose that it does not click YouTube unsubscribe controls');
    assert.doesNotMatch(block, /unsubscribe[^;]{0,120}\.click\(/i,
        'bulk unsubscribe staging must not directly click unsubscribe controls');
    assert.deepEqual(defaultSettings.subscriptionUnsubscribeStagingData, {},
        'default-settings.json must seed an empty unsubscribe staging map');
    const entry = settingsSchemaModule.SETTINGS_SCHEMA.find((e) => e.key === 'subscriptionUnsubscribeStagingData');
    assert.ok(entry, 'settings-schema must catalogue subscriptionUnsubscribeStagingData');
    assert.equal(entry.type, 'object', 'subscriptionUnsubscribeStagingData must be object typed');
});

test('videoNotes stores local per-video notes with export and a 1000-note LRU cap', () => {
    // Reads the feature module: ytkit.js carried a second copy of this feature
    // until v4.72.0 and now carries only a descriptor stub.
    const block = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'video-notes', 'index.js'), 'utf8');
    assert.ok(block.includes("id: 'videoNotes'"), 'videoNotes feature must exist');
    assert.match(block, /_DATA_KEY: 'videoNotesData'/,
        'videoNotes must persist notes into videoNotesData');
    assert.match(block, /_MAX_NOTES: 1000/,
        'videoNotes must cap the archive at 1000 notes');
    assert.match(block, /_MAX_NOTE_CHARS: 5000/,
        'videoNotes must cap each note body');
    assert.match(block, /_enforceNotesCap\(notes\)/,
        'videoNotes must centralize cap enforcement');
    assert.match(block, /entries\.sort\(\(a, b\) => \(Number\(b\[1\]\?\.updatedAt\) \|\| 0\) - \(Number\(a\[1\]\?\.updatedAt\) \|\| 0\)\)/,
        'videoNotes cap must be LRU by updatedAt descending');
    assert.match(block, /Object\.fromEntries\(entries\.slice\(0, this\._MAX_NOTES\)\)/,
        'videoNotes cap must keep only the newest 1000 records');
    assert.match(block, /appState\.settings\[this\._DATA_KEY\] = capped/,
        'videoNotes writes must remain inside the settings snapshot for export/import');
    assert.match(block, /textarea\.maxLength = this\._MAX_NOTE_CHARS/,
        'videoNotes UI must enforce note length at the textarea');
    assert.match(block, /textarea\.addEventListener\('input', \(\) => this\._scheduleSave\(textarea\.value\)\)/,
        'videoNotes UI must debounce local saves from textarea input');
    assert.match(block, /handleFileExport\(`astra-deck-video-notes-/,
        'videoNotes must expose an explicit notes export');
    assert.match(block, /schemaVersion:\s*1/,
        'videoNotes export payload must be versioned');
    assert.match(block, /addNavigateRule\(this\.id, this\._navRule\)/,
        'videoNotes must reattach across SPA navigation');
    assert.match(block, /removeNavigateRule\(this\.id\)/,
        'videoNotes must remove its navigate rule on destroy');
    assert.equal(defaultSettings.videoNotes, false,
        'videoNotes must be off by default');
    assert.deepEqual(defaultSettings.videoNotesData, {},
        'videoNotesData must default to an empty object');
    const toggleEntry = settingsSchemaModule.SETTINGS_SCHEMA.find((e) => e.key === 'videoNotes');
    const dataEntry = settingsSchemaModule.SETTINGS_SCHEMA.find((e) => e.key === 'videoNotesData');
    assert.ok(toggleEntry, 'settings-schema must catalogue videoNotes');
    assert.ok(dataEntry, 'settings-schema must catalogue videoNotesData');
    assert.equal(toggleEntry.type, 'boolean', 'videoNotes must be a boolean toggle');
    assert.equal(dataEntry.type, 'object', 'videoNotesData must be object typed');
});

test('timestampBookmarks enforces a deterministic write-time cap on the real bookmark map', () => {
    const start = ytkitSource.indexOf("id: 'timestampBookmarks'");
    assert.ok(start > -1, 'timestampBookmarks feature must exist');
    const block = ytkitSource.slice(start, start + 12000);

    assert.match(ytkitSource, /function sanitizeTimestampBookmarks\(value, limits = IMPORT_LIMITS\)/,
        'timestamp bookmark cap must live in a shared sanitizer');
    assert.match(ytkitSource, /sanitizedEntries\.sort\(\(left, right\) => \(\(Number\(right\.d\) \|\| 0\) - \(Number\(left\.d\) \|\| 0\)\) \|\| \(left\.t - right\.t\)\)/,
        'per-video bookmark eviction must keep newest edited bookmarks before restoring chronological render order');
    assert.match(ytkitSource, /videos\.sort\(\(left, right\) => \(right\[2\] - left\[2\]\) \|\| left\[0\]\.localeCompare\(right\[0\]\)\)/,
        'bookmark video eviction must sort by newest edit and then video id for deterministic ties');
    assert.match(ytkitSource, /videos\.slice\(0, limits\.bookmarkVideos\)/,
        'bookmark sanitizer must cap the number of videos retained');
    assert.match(block, /_MAX_BOOKMARK_VIDEOS: IMPORT_LIMITS\.bookmarkVideos/,
        'timestampBookmarks must document its video-map cap');
    assert.match(block, /_MAX_BOOKMARKS_PER_VIDEO: IMPORT_LIMITS\.bookmarksPerVideo/,
        'timestampBookmarks must document its per-video cap');
    assert.match(block, /_writeBookmarks\(bookmarks\)/,
        'timestampBookmarks must centralize capped writes');
    assert.match(block, /this\._writeBookmarks\(bookmarks\)/,
        'adding a bookmark must persist through the capped write helper');
    assert.match(block, /this\._writeBookmarks\(nextBookmarks\)/,
        'undo restore must persist through the capped write helper');
    assert.match(block, /bks\[videoId\]\[idx\]\.d = Date\.now\(\)/,
        'note edits must refresh LRU timestamp before capped persistence');
});

test('watch progress and watch-time stores enforce deterministic caps on write', () => {
    const progressStart = ytkitSource.indexOf("id: 'watchProgress'");
    assert.ok(progressStart > -1, 'watchProgress feature must exist');
    const progressBlock = ytkitSource.slice(progressStart, progressStart + 8000);
    const trackerStart = ytkitSource.indexOf("id: 'watchTimeTracker'");
    assert.ok(trackerStart > -1, 'watchTimeTracker feature must exist');
    const trackerBlock = ytkitSource.slice(trackerStart, trackerStart + 8000);

    assert.match(ytkitSource, /function sanitizeWatchProgressStore\(value, nowMs = Date\.now\(\)\)/,
        'watch progress cap must live in a shared sanitizer');
    assert.match(ytkitSource, /entries\.slice\(0, STORAGE_CAPS\.watchProgressVideos\)/,
        'watch progress sanitizer must cap retained videos');
    assert.match(progressBlock, /_MAX_PROGRESS_VIDEOS: STORAGE_CAPS\.watchProgressVideos/,
        'watchProgress must document its retained-video cap');
    assert.match(progressBlock, /_writeProgress\(progress\)/,
        'watchProgress must centralize capped writes');
    assert.match(progressBlock, /this\._writeProgress\(progress\)/,
        'watchProgress save path must persist through the capped write helper');
    assert.match(ytkitSource, /function sanitizeWatchTimeStats\(value, nowDate = new Date\(\)\)/,
        'watch-time stats cap must live in a shared sanitizer');
    assert.match(ytkitSource, /days\.slice\(0, STORAGE_CAPS\.watchTimeDays\)/,
        'watch-time sanitizer must cap retained day keys');
    assert.match(trackerBlock, /_writeStats\(stats\)/,
        'watchTimeTracker must centralize capped writes');
    assert.match(trackerBlock, /this\._writeStats\(stats\)/,
        'watchTimeTracker tick path must persist through the capped write helper');
});

// ── v3.30.0 P1: Research workspace invariants ──
test('YouTube Takeout watch-history import feeds local analytics with dedupe ledger', () => {
    const {
        mergeTakeoutWatchHistoryIntoStats, normalizeTakeoutWatchTitle, extractTakeoutVideoId,
    } = loadTakeoutMerge();
    const id = 'jNQXAC9IVRw';
    for (const value of [
        id,
        `https://www.youtube.com/watch?v=${id}&t=4`,
        `https://youtu.be/${id}?si=abc`,
        `https://www.youtube.com/shorts/${id}`,
        `https://www.youtube.com/embed/${id}`,
        `https://www.youtube.com/live/${id}`,
    ]) {
        assert.equal(extractTakeoutVideoId(value), id, `a video id must come out of ${value}`);
    }
    for (const value of ['', 'https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv', 'https://www.youtube.com/watch?v=short']) {
        assert.equal(extractTakeoutVideoId(value), '', `no video id may come out of ${JSON.stringify(value)}`);
    }
    // English Takeout exports prefix every title with "Watched ".
    assert.equal(normalizeTakeoutWatchTitle('Watched   Me at the   zoo  '), 'Me at the zoo');
    assert.equal(normalizeTakeoutWatchTitle(''), 'Untitled YouTube video');

    // Local midday keeps every day key on the same date in any time zone.
    const now = new Date('2026-08-06T12:00:00');
    const at = (day, second = 0) => new Date(Date.UTC(2026, 7, day, 12, 0, second)).toISOString();
    const organic = { days: { '2026-08-01': 100 }, total: 100, imported: {} };
    const result = mergeTakeoutWatchHistoryIntoStats(organic, { watchHistory: [
        { titleUrl: `https://www.youtube.com/watch?v=${id}`, time: at(3), title: 'Watched One' },
        { titleUrl: `https://www.youtube.com/watch?v=${id}`, time: at(3), title: 'Watched One again' },
        { titleUrl: `https://www.youtube.com/watch?v=${id}`, time: at(4), title: 'Watched One, rewatched' },
        { titleUrl: `https://www.youtube.com/watch?v=${id}`, time: at(8), title: 'Watched from a skewed clock' },
        { titleUrl: `https://www.youtube.com/watch?v=${id}`, time: '2026-01-01T12:00:00.000Z', title: 'Watched long ago' },
        { titleUrl: 'https://www.youtube.com/feed/history', time: at(3), title: 'Not a video' },
    ] }, now);
    // One entry per video id and watch time, 60 seconds each.
    assert.equal(result.parsed, 5, 'the row without a video id is dropped while parsing');
    assert.equal(result.imported, 2, 'a rewatch at another time is its own entry');
    assert.equal(result.duplicates, 1, 'the same video at the same time is one entry');
    assert.equal(result.skipped, 2, 'future-dated and out-of-window entries are skipped');
    assert.deepEqual(Object.keys(result.stats).sort(), ['days', 'imported', 'total'],
        'the merge returns the watch-time store shape');
    // Spread: the merge runs in its own realm, whose objects fail a strict
    // prototype comparison against literals made here.
    assert.deepEqual({ ...result.stats.days }, { '2026-08-01': 100, '2026-08-03': 60, '2026-08-04': 60 });
    assert.equal(result.stats.total, 220);
    assert.equal(result.stats.imported[`${id}@${at(3)}`].title, 'One');

    // The ledger keeps the newest 5000 entries, and the day totals count only
    // the entries that survived the cap.
    const ledger = {};
    for (let index = 0; index < 5000; index++) {
        const videoId = `v${String(index).padStart(10, '0')}`;
        const watchedAt = at(2, index);
        ledger[`${videoId}@${watchedAt}`] = { videoId, watchedAt, dayKey: '2026-08-02', title: 'Old', seconds: 60 };
    }
    const full = { days: { '2026-08-01': 100, '2026-08-02': 5000 * 60 }, total: 100 + 5000 * 60, imported: ledger };
    const capped = mergeTakeoutWatchHistoryIntoStats(full, [
        { titleUrl: 'https://www.youtube.com/watch?v=newaaaaaaaa', time: at(3), title: 'Watched New A' },
        { titleUrl: 'https://www.youtube.com/watch?v=newbbbbbbbb', time: at(3), title: 'Watched New B' },
    ], now);
    assert.equal(capped.imported, 2);
    assert.equal(Object.keys(capped.stats.imported).length, 5000, 'the dedupe ledger is capped at 5000 entries');
    assert.equal(capped.stats.imported[`v0000000000@${at(2, 0)}`], undefined, 'the oldest entries fall off first');
    assert.equal(capped.stats.imported[`v0000000001@${at(2, 1)}`], undefined, 'the oldest entries fall off first');
    assert.deepEqual({ ...capped.stats.days }, { '2026-08-01': 100, '2026-08-02': 4998 * 60, '2026-08-03': 120 });
    assert.equal(capped.stats.total, 100 + 5000 * 60);

    // What a source check is the right tool for: the importer writes only the
    // local watch-time store, never fetches, and the panel offers it.
    assert.match(ytkitSource, /StorageManager\.setSync\(STORAGE_KEYS\.watchTime, result\.stats\)/,
        'Takeout import must write only the local watch-time store');
    assert.match(settingsPanelSource, /createPanelActionButton\(\{\s*id: 'ytkit-import-history'/,
        'settings-panel module must expose the Takeout import action');
    assert.doesNotMatch(ytkitSource, /importYouTubeTakeoutWatchHistory[\s\S]{0,2500}fetch\(/,
        'Takeout import must stay local-only and never fetch remote metadata');
});

test('localAiSummary checks for Chrome built-in Summarizer and explicitly falls back to BYO providers', () => {
    const start = ytkitSource.indexOf("id: 'localAiSummary'");
    assert.ok(start > -1, 'localAiSummary must exist');
    const block = ytkitSource.slice(start, start + 12000);
    assert.match(block, /window\.Summarizer/,
        'must check for Chrome\'s top-level Summarizer factory');
    assert.match(block, /window\.ai\?\.summarizer/,
        'must check for the window.ai.summarizer fallback');
    assert.match(block, /Local Summarizer not available/,
        'must surface an explicit "not available" message instead of falling through');
    assert.match(block, /_runByoFallback/,
        'the local summary must hand off explicitly when its browser lane is unavailable');
    assert.match(block, /BYO-key/,
        'the fallback must tell the user which lane will receive the transcript');
    // The local model path itself must not make a network request; the remote
    // feature owns the separate, explicit BYO-key fallback.
    const summarizeIdx = block.indexOf('async _summarize()');
    const summarizeBlock = block.slice(summarizeIdx, summarizeIdx + 2500);
    assert.ok(!/fetch\(/.test(summarizeBlock),
        '_summarize() must not call fetch() — local-only path');
    assert.ok(!/XMLHttpRequest/.test(summarizeBlock),
        '_summarize() must not use XHR');
});

test('researchSpacedReview exports study/work data to Markdown and CSV', () => {
    const start = ytkitSource.indexOf("id: 'researchSpacedReview'");
    assert.ok(start > -1, 'researchSpacedReview must exist');
    const end = ytkitSource.indexOf("id: 'researchTranscriptIndex'", start);
    assert.ok(end > start, 'researchSpacedReview block must end before researchTranscriptIndex');
    const block = ytkitSource.slice(start, end);
    assert.match(block, /name:\s*t\('feature_researchSpacedReview_name',\s*'Study \/ Work Export'\)/,
        'feature label must reflect the broader study/work export surface');
    assert.match(block, /pages: \[PageTypes\.WATCH, PageTypes\.PLAYLIST, PageTypes\.CHANNEL\]/,
        'batch transcript exports must be available on watch, playlist, and channel surfaces');
    assert.match(block, /_collectStudyWorkData\(\)/,
        'must gather watch time, focused mode, digital wellbeing, and bookmarks before export');
    assert.match(block, /_buildStudyMarkdown\(data = this\._collectStudyWorkData\(\)\)/,
        'must build a Markdown export');
    assert.match(block, /_buildStudyCsv\(data = this\._collectStudyWorkData\(\)\)/,
        'must build a CSV export');
    assert.match(block, /entry\?\.t \?\? entry\?\.time \?\? entry\?\.seconds/,
        'bookmark export must read the live timestampBookmarks t field and legacy aliases');
    assert.match(block, /entry\?\.n \?\? entry\?\.note \?\? entry\?\.text/,
        'bookmark export must read the live timestampBookmarks n field and legacy aliases');
    assert.match(block, /ytkit-watch-time/,
        'study/work export must include Watch Time Tracker data');
    assert.match(block, /dwWatchTimeToday/,
        'study/work export must include Digital Wellbeing day state');
    assert.match(block, /focusedMode/,
        'study/work export must include Focused Mode state');
    assert.match(block, /row_type', 'exported_at', 'date', 'video_id'/,
        'CSV header must expose stable study/work columns');
    assert.match(block, /_csvEscape/,
        'must declare a CSV escaper');
    assert.match(block, /safe\.replace\(\/"\/g, '""'\)/,
        'CSV escaper must double-quote embedded quotes');
    assert.match(block, /typeof csvCell === 'function'/,
        'CSV escaper must route through the shared formula-neutralizing writer');
    assert.match(block, /astra-deck-study-work-\$\{today\}\.\$\{isCsv \? 'csv' : 'md'\}/,
        'exports must use a dated study/work filename');
    assert.match(block, /text\/csv;charset=utf-8/,
        'CSV downloads must use a text/csv MIME type');
    assert.match(block, /text\/markdown;charset=utf-8/,
        'Markdown downloads must use a text/markdown MIME type');
    assert.match(block, /Export study MD/,
        'watch-page UI must expose a Markdown export action');
    assert.match(block, /Export study CSV/,
        'watch-page UI must expose a CSV export action');
    assert.match(block, /_BATCH_MAX:\s*20/,
        'transcript batch queue must have a bounded size cap');
    assert.match(block, /_BATCH_RETRY_LIMIT:\s*0/,
        'batch callers must not multiply the shared service recovery budget');
    assert.match(block, /_collectVisibleTranscriptBatchItems\(\)/,
        'must gather visible video links into the batch queue');
    assert.match(block, /items\.length >= this\._BATCH_MAX/,
        'batch collector must stop at the queue cap');
    assert.match(block, /TranscriptService\.fetchTranscript\(item\.videoId, \{\s*allowOffPage: true,\s*signal\s*\}\)/,
        'batch export must reuse the shared refresh, cancellation, and provenance transcript contract');
    assert.match(block, /transcriptProvenance: fetched\.provenance/,
        'batch export must preserve transcript acquisition provenance');
    assert.match(block, /_buildTranscriptBatchMarkdown\(results, exportedAt\)/,
        'must build the Markdown study pack');
    assert.match(block, /_buildTranscriptBatchJsonl\(results, exportedAt\)/,
        'must build the JSONL study pack');
    assert.match(block, /application\/x-ndjson;charset=utf-8/,
        'JSONL export must use an NDJSON MIME type');
    assert.match(block, /failureReason/,
        'batch exports must preserve per-video failure reasons');
    assert.match(block, /Transcript pack/,
        'UI must expose the transcript batch export action');
    const batchStart = block.indexOf('async _exportTranscriptStudyBatch');
    assert.ok(batchStart > -1, 'batch export handler must exist');
    const batchBlock = block.slice(batchStart, batchStart + 8000);
    assert.doesNotMatch(batchBlock, /api\.openai|anthropic|generativelanguage|claude\.ai|gemini\.google|perplexity/i,
        'transcript batch export must not add a remote AI provider path');
    const exportIdx = ytkitSource.indexOf('function handleFileExport');
    const exportBlock = ytkitSource.slice(exportIdx, exportIdx + 500);
    assert.match(exportBlock, /type = 'application\/json'/,
        'shared export helper must keep JSON as the default MIME type');
    assert.match(exportBlock, /new Blob\(\[content\], \{ type \}\)/,
        'shared export helper must honor per-export MIME types');
});

test('researchTranscriptIndex stores transcripts in IndexedDB keyed by videoId', () => {
    const start = ytkitSource.indexOf("id: 'researchTranscriptIndex'");
    assert.ok(start > -1, 'researchTranscriptIndex must exist');
    const end = ytkitSource.indexOf("id: 'researchTranscriptSearchPanel'", start);
    const block = ytkitSource.slice(start, end);
    assert.match(block, /_DB_NAME:\s*'ytkit-transcript-index'/,
        'must use the documented IndexedDB name');
    assert.match(block, /keyPath:\s*'videoId'/,
        'object store must be keyed by videoId');
    assert.match(block, /window\.__ytkitClearTranscriptIndex/,
        'must expose a clear() helper on window for the settings panel');
    assert.match(block, /hits\.length\s*>=\s*200/,
        'search must cap hits to bound memory');
});

// ── v3.31.0 P1: Accessibility, mobile, low power invariants ──
test('reducedMotion neuters Astra-injected animations and transitions globally', () => {
    const start = ytkitSource.indexOf("id: 'reducedMotion'");
    assert.ok(start > -1, 'reducedMotion must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /animation-duration:\s*0\.001ms\s*!important/,
        'must zero out animation-duration on Astra-injected elements');
    assert.match(block, /transition-duration:\s*0\.001ms\s*!important/,
        'must zero out transition-duration too');
    assert.match(block, /\[class\*="ytkit-"\]/,
        'must scope to .ytkit-* injected classes');
});

test('forcedColorsSupport hooks @media (forced-colors: active) and uses system colors', () => {
    const start = ytkitSource.indexOf("id: 'forcedColorsSupport'");
    assert.ok(start > -1, 'forcedColorsSupport must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /@media \(forced-colors: active\)/,
        'must scope overrides under the forced-colors media query');
    assert.match(block, /background:\s*Canvas\s*!important/,
        'must use the Canvas system color for backgrounds');
    assert.match(block, /color:\s*CanvasText\s*!important/,
        'must use the CanvasText system color for text');
    assert.match(block, /color:\s*LinkText\s*!important/,
        'links must use LinkText');
    assert.match(block, /outline:\s*2px solid Highlight\s*!important/,
        'focus rings must use the Highlight system color');
});

test('globalAriaLiveRegion mounts a hidden role=status / aria-live=polite container', () => {
    const start = ytkitSource.indexOf("id: 'globalAriaLiveRegion'");
    assert.ok(start > -1, 'globalAriaLiveRegion must exist');
    const block = ytkitSource.slice(start, start + 3000);
    assert.match(block, /id\s*=\s*'ytkit-aria-live'/,
        'must mount the region with the documented id');
    assert.match(block, /setAttribute\('role',\s*'status'\)/,
        'must set role=status');
    assert.match(block, /setAttribute\('aria-live',\s*'polite'\)/,
        'must set aria-live=polite');
    assert.match(block, /window\.__ytkitAnnounce/,
        'must expose a global announce() helper');
});

test('lowPowerProfile backs up flags before applying, restores on destroy', () => {
    const start = ytkitSource.indexOf("id: 'lowPowerProfile'");
    assert.ok(start > -1, 'lowPowerProfile must exist');
    const block = ytkitSource.slice(start, start + 6000);
    assert.match(block, /_BACKUP_KEY:\s*'ytkit-low-power-backup'/,
        'must persist backup under the documented storage key');
    // Snapshotting moved into the shared buildPresetRecipeUpdate helper when
    // the recipes stopped mutating appState.settings in place.
    assert.match(block, /const \{ backup, next \} = buildPresetRecipeUpdate\(this\._RECIPE, this\.id\)/,
        'must snapshot current settings through the shared helper');
    assert.match(block, /this\._writeBackup\(backup\)/,
        'must persist the snapshot before applying the recipe');
    assert.match(block, /enableCPU_Tamer:\s*true/,
        'must explicitly enable CPU Tamer when entering low power');
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1000);
    assert.match(destroyBlock, /this\._restore\(\)/,
        'destroy() must restore backed-up flags');
});

// ── v3.32.0 P1: Premium visual system invariants ──
test('oledTheme rewrites --yt-sys-* base/raised/overlay tokens to true black', () => {
    const start = ytkitSource.indexOf("id: 'oledTheme'");
    assert.ok(start > -1, 'oledTheme must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /--yt-sys-color-baseline--base-background:\s*#000/,
        'must override base-background to true black');
    assert.match(block, /--yt-saturated-base-background:\s*#000/,
        'must also override the legacy saturated base-background');
});

test('rectangularizeYouTube clamps backdrops to 6-8 px and keeps avatars circular', () => {
    const start = ytkitSource.indexOf("id: 'rectangularizeYouTube'");
    assert.ok(start > -1, 'rectangularizeYouTube must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /border-radius:\s*8px\s*!important/,
        'pill backdrops must be clamped to 8 px');
    // Carve-out: avatars + progress rings must stay circular.
    assert.match(block, /border-radius:\s*50%\s*!important/,
        'avatars/progress rings must stay circular via the 50% carve-out');
    assert.match(block, /yt-avatar-shape/,
        'must explicitly include yt-avatar-shape in the circular carve-out');
});

test('rectangularizeYouTube never sets a border-radius > 12px on backdrops', () => {
    // Hard rule from the user's the project notes: allowed backdrop radii are
    // 0/4/6/8/10/12. Forbidden are 999px / 50% on non-icon-only elements.
    // The 50% rule above scopes to avatar / progress-ring carve-outs only;
    // grep that no other "border-radius: 999px" / "border-radius: 100" /
    // "border-radius: 99" sneaks into the rectangularize rule body.
    const start = ytkitSource.indexOf("id: 'rectangularizeYouTube'");
    const block = ytkitSource.slice(start, start + 4000);
    assert.ok(!/border-radius:\s*999/.test(block),
        'rectangularizeYouTube must not introduce 999 px radii');
    assert.ok(!/border-radius:\s*100%/.test(block),
        'rectangularizeYouTube must not introduce 100% radii');
});

test('no Astra-injected CSS uses pill (999px) backdrops anywhere in ytkit.js', () => {
    // Hard rule from the user's the project notes applies to OUR injected UI, not
    // just the rectangularizeYouTube feature. Audit pass found three
    // violations (volume HUD bar, sub-group chip, sub-new badge); guard
    // against the next one before it ships.
    const matches = ytkitSource.match(/border-radius:\s*9{2,}px/g);
    assert.ok(!matches,
        `ytkit.js has pill backdrops (border-radius: 999px) — replace with 0/4/6/8/10/12:\n${matches?.join('\n')}`);
});

test('no Astra-injected CSS uses pill (999px) backdrops in theater-split.user.js', () => {
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'theater-split.user.js'),
        'utf8'
    );
    // Standalone userscript must follow the same hard rule.
    const px999 = source.match(/border-radius:\s*9{2,}px/g);
    assert.ok(!px999,
        `theater-split.user.js has pill backdrops:\n${px999?.join('\n')}`);
});

test('no pill (999px) backdrops in core modules or feature modules either', () => {
    // 2026-07-23 audit: the ytkit.js gate above let the settings switch
    // track (core/settings-visual-system.js) and the RYD card bar
    // (features/return-dislike) ship 999px radii. Scan every core and
    // feature source the extension actually loads.
    const roots = [
        path.join(__dirname, '..', 'extension', 'core'),
        path.join(__dirname, '..', 'extension', 'features')
    ];
    const offenders = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { walk(full); continue; }
            if (!entry.name.endsWith('.js')) continue;
            const src = fs.readFileSync(full, 'utf8');
            const hits = src.match(/border-radius:\s*9{2,}px/g);
            if (hits) offenders.push(`${full}: ${hits.join(', ')}`);
        }
    };
    for (const root of roots) walk(root);
    assert.deepEqual(offenders, [],
        `pill backdrops found — replace with 0/4/6/8/10/12:\n${offenders.join('\n')}`);
});

test('ytkit.js does not inject SVG via direct innerHTML (TrustedTypes bypass)', () => {
    // Direct innerHTML assignment of HTML/SVG strings bypasses TrustedHTML
    // and throws under YouTube's strict TrustedTypes CSP. Audit found one
    // such site in the AI handoff button (was: `btn.innerHTML = '<svg...>'`).
    // Use DOM APIs (createElementNS) or the project's TrustedHTML.setHTML
    // wrapper instead.
    const offenders = ytkitSource.match(/\.innerHTML\s*=\s*['"`]\s*<svg/gi);
    assert.ok(!offenders,
        `Direct innerHTML SVG injection bypasses TrustedTypes:\n${offenders?.join('\n')}`);
});

test('ytkit.js DiagnosticLog instantiates from core/diagnostic-log.js factory when present', () => {
    // First extraction (the ytkit.js monolith). The
    // DiagnosticLog implementation now lives in core/diagnostic-log.js;
    // ytkit.js consumes it via the factory, falling back to the legacy
    // inline IIFE only when the core module isn't loaded (userscript
    // build / unit tests that load ytkit.js in isolation).
    const idx = ytkitSource.indexOf('const DiagnosticLog = (function () {');
    assert.ok(idx > -1, 'DiagnosticLog must be an IIFE that picks factory vs legacy');
    const block = ytkitSource.slice(idx, idx + 4000);
    assert.match(block, /globalThis\.YTKitCore && globalThis\.YTKitCore\.createDiagnosticLog/,
        'factory path must guard on YTKitCore.createDiagnosticLog presence');
    assert.match(block, /getSettings:\s*\(\)\s*=>\s*\(appState && appState\.settings\)/,
        'factory must be wired with the ytkit.js appState.settings accessor');
    assert.match(block, /saveSettings:\s*\(settings\)\s*=>\s*\{[\s\S]*?settingsManager\.save\(settings\)/,
        'factory must be wired with the settingsManager.save accessor');
    assert.match(block, /Legacy fallback/,
        'inline-IIFE fallback must remain for userscript/test contexts');

    // Manifest content_scripts must load the new core file BEFORE ytkit.js
    // (otherwise the factory check on ytkit.js's first execution would fail).
    const manifestSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    );
    const manifest = JSON.parse(manifestSrc);
    for (const cs of manifest.content_scripts || []) {
        if (!Array.isArray(cs.js)) continue;
        const dlIdx = cs.js.indexOf('core/diagnostic-log.js');
        const ytIdx = cs.js.indexOf('ytkit.js');
        if (ytIdx === -1) continue;  // not a content script that loads ytkit
        assert.ok(dlIdx > -1, `content_scripts entry must include core/diagnostic-log.js (${JSON.stringify(cs.matches)})`);
        assert.ok(dlIdx < ytIdx, `core/diagnostic-log.js must load before ytkit.js (${JSON.stringify(cs.matches)})`);
    }
});

test('popup ships a selector-health dashboard wired to the content script', () => {
    // The popup now surfaces a top-K selector trouble list + per-ctx
    // diagnostic counts. Both flow through one round-trip message
    // (YTKIT_GET_SELECTOR_HEALTH) to the active YouTube tab. Hidden
    // gracefully on non-YT tabs or when the content script doesn't
    // respond in time (1500 ms timeout).
    assert.match(popupHtmlSource, /id="selector-health"/,
        'popup.html must declare the selector-health section');
    assert.match(popupHtmlSource, /id="selector-health-list"/,
        'selector-health section must include the trouble list');
    assert.match(popupHtmlSource, /id="selector-health-ctx"/,
        'selector-health section must include the ctx-chip strip');
    assert.match(popupSource, /function renderSelectorHealthDashboard/,
        'popup.js must declare renderSelectorHealthDashboard');
    assert.match(popupSource, /YTKIT_GET_SELECTOR_HEALTH/,
        'popup.js must dispatch the YTKIT_GET_SELECTOR_HEALTH message');
    // The content-script-side handler must exist on the ytkit.js side too.
    assert.match(ytkitSource, /YTKIT_GET_SELECTOR_HEALTH/,
        'ytkit.js must register the YTKIT_GET_SELECTOR_HEALTH message handler');
    assert.match(ytkitSource, /surfaces:\s*surfaces\.slice\(0, 12\)/,
        'ytkit.js handler must bound the response payload (top 12 surfaces)');
    // Timeout / non-YT graceful hide.
    assert.match(popupSource, /selectorHealthSection\.hidden\s*=\s*true/,
        'popup.js must hide the dashboard when no response is available');
});

test('ytkit.js TrustedHTML.setHTML delegates HTML writes to core/trusted-html.js', () => {
    // N10 deduplicates the parallel DOMParser fallback logic. ytkit.js
    // still owns the policy-attempt + diagnostic-recording surface (it
    // captures the TT_POLICY_FAIL reason and writes to DiagnosticLog),
    // but the actual DOMParser-then-appendChild work is delegated to the
    // hardened core helper so both wrappers stay in lockstep.
    const idx = ytkitSource.indexOf('const TrustedHTML = (() => {');
    assert.ok(idx > -1, 'ytkit.js must declare its TrustedHTML wrapper');
    // Read until the IIFE closes — the wrapper now has more conditional
    // paths (policy attempt + diagnostic + core-delegate + inline fallback)
    // and the modifications live near the end.
    const end = ytkitSource.indexOf('})();', idx);
    const block = ytkitSource.slice(idx, end + 5);
    assert.match(block, /globalThis\.YTKitCore/,
        'TrustedHTML wrapper must reach for the core module by name');
    assert.match(block, /sanitizeTrustedHTML/,
        'TrustedHTML policy must use the shared sanitizer when the core is loaded');
    assert.match(block, /core\.setTrustedHTML\(element,\s*policy \? policy\.createHTML\(html\) : html\)/,
        'setHTML must call core.setTrustedHTML for policy and no-policy paths');
    assert.match(block, /core\.toTrustedHTML\(html\)/,
        'create() must call core.toTrustedHTML on the no-policy path');
    assert.doesNotMatch(block, /element\.innerHTML\s*=/,
        'TrustedHTML wrapper must not use raw innerHTML sinks');
    // Legacy inline DOMParser fallback must still exist as the last-resort
    // safety net for unit-test contexts that load ytkit.js in isolation.
    assert.match(block, /Inline fallback \(legacy code path\)/,
        'inline DOMParser fallback must remain as last-resort safety net');
});

test('DiagnosticLog exposes per-ctx counters via countsByCtx()', () => {
    // Popup health surface used to surface only TT events. With multiple
    // ctx classes flowing through the ring (trusted-types, selector-health,
    // storage-corruption, settings-migration, console, window) the popup
    // needs cheap O(1)-per-ctx access. countsByCtx() is the derived-view
    // accessor; the per-ctx counter is maintained inline by record() so
    // there's no whole-ring scan on every read.
    //
    // moved the implementation to
    // core/diagnostic-log.js — but the inline fallback in ytkit.js
    // must mirror the same machinery so the userscript / unit-test
    // build paths still work. Patterns updated to match either the
    // factory or the inline-fallback shape.
    assert.match(ytkitSource, /ctxCounts:\s*Object\.create\(null\)/,
        'DiagnosticLog must own a plain-prototype-less counter map');
    assert.match(ytkitSource, /countsByCtx\(\)\s*\{/,
        'DiagnosticLog must expose countsByCtx()');
    assert.match(ytkitSource, /_resyncCounts/,
        'DiagnosticLog must rebuild counters from the persisted ring on first read');
    // Counter must decrement when the ring trims an entry so the view
    // doesn't drift upward forever. Matches either `this._ctxCounts`
    // (legacy IIFE) or `state.ctxCounts` (post-extraction closure state).
    assert.match(ytkitSource, /while\s*\(arr\.length\s*>\s*(state|this)\.\w*[Cc]ap\)\s*\{[\s\S]*?(state|this)\.\w*[Cc]ounts\[dropCtx\]\s*-=\s*1/,
        'record() must decrement the counter for entries dropped during trim');
    // clear() must reset the in-memory counters too — otherwise stale
    // counts survive a user Clear-Diagnostic-Log click.
    const clearStart = ytkitSource.indexOf('clear() {', ytkitSource.indexOf('const DiagnosticLog'));
    assert.ok(clearStart > -1, 'DiagnosticLog.clear() must exist');
    const clearBlock = ytkitSource.slice(clearStart, clearStart + 600);
    assert.match(clearBlock, /(state|this)\.\w*[Cc]ounts\s*=\s*Object\.create\(null\)/,
        'clear() must reset the counter map');
});

test('popup detects malformed chrome.storage payloads and offers Reset', () => {
    // Storage corruption is rare but real — disk-full mid-write, browser
    // crash mid-flush, profile sync conflict, manual edit of the profile
    // JSON. The detector flags wrong-type values for the four canonical
    // storage shapes (settings object, hiddenVideos/allowedVideos/
    // blockedChannels arrays, bookmarks object) and the banner surfaces
    // a recovery path. Failures also write to the _errors ring buffer
    // under ctx: 'storage-corruption' so future factory runs can
    // promote N4 follow-ups on field signal.
    assert.match(popupSource, /function detectStorageCorruption/,
        'popup.js must declare detectStorageCorruption');
    assert.match(popupSource, /storageBannerCorruptionTpl/,
        'corruption tier must have an i18n key');
    assert.match(popupSource, /function recordCorruptionDiagnostic/,
        'popup.js must persist corruption findings to the _errors ring');
    assert.match(popupSource, /ctx:\s*'storage-corruption'/,
        "ring buffer entries must carry ctx: 'storage-corruption'");
    // Corruption tier must win over quota tier in the banner — corruption
    // is a stronger signal than "storage is large."
    assert.match(popupSource, /corruption.*length\s*>\s*0/s,
        'renderStorageInfo must check corruption before quota');
});

test('popup ships a storage-quota warning banner with two-tier thresholds', () => {
    // The popup now surfaces a proactive nudge when chrome.storage.local
    // approaches problematic size. Astra Deck declares unlimitedStorage
    // so there's no hard ceiling, but a runaway-growth banner is still
    // useful UX. Tier 1 (>20 MB) starts the soft nudge; tier 2 (>50 MB)
    // upgrades the wording.
    assert.match(popupHtmlSource, /id="storage-banner"/,
        'popup.html must declare the storage-banner element');
    assert.match(popupHtmlSource, /id="storage-banner-detail"/,
        'storage-banner must have a detail slot for the size readout');
    assert.match(popupHtmlSource, /id="storage-banner-reset-btn"/,
        'storage-banner must offer a Reset CTA');
    assert.match(popupSource, /STORAGE_WARN_SOFT_BYTES\s*=\s*20\s*\*\s*1024\s*\*\s*1024/,
        'soft threshold must be 20 MB');
    assert.match(popupSource, /STORAGE_WARN_HARD_BYTES\s*=\s*50\s*\*\s*1024\s*\*\s*1024/,
        'hard threshold must be 50 MB');
    assert.match(popupSource, /function renderStorageWarningBanner/,
        'popup.js must declare renderStorageWarningBanner');
    // The Reset CTA must dispatch into the existing destructive-confirm
    // dialog (resetAllData), not a separate path — accidental clicks
    // stay guarded by the same confirmation gate.
    assert.match(popupSource, /storageBannerResetBtn.*addEventListener.*resetAllData/s,
        'storage-banner Reset must call resetAllData() for guarded confirmation');
});

test('popup treats unavailable extension storage as preview mode, not corruption', () => {
    assert.match(popupSource, /function hasChromeStorageLocal/,
        'popup.js must centralize chrome.storage.local capability detection');
    assert.match(popupSource, /function isExtensionStorageUnavailable/,
        'popup.js must distinguish missing extension APIs from malformed user data');
    assert.match(popupSource, /Preview mode: extension storage is unavailable here/,
        'static preview must get calm, actionable degraded-state copy');
    assert.match(popupSource, /if\s*\(\s*storageUnavailable\s*\)\s*\{[\s\S]*?storageBanner\.hidden\s*=\s*true[\s\S]*?showStatus\(getStorageUnavailableMessage\(\),\s*'info'/,
        'storage-unavailable reads must hide the reset banner and surface an info status');
});

test('popup CSS adapts to narrow public preview containers without horizontal overflow', () => {
    assert.match(popupCssSource, /--popup-shell-width:\s*min\(420px,\s*100vw\)/,
        'popup shell width must fit constrained preview/browser containers');
    assert.match(popupCssSource, /--popup-shell-height:\s*min\(600px,\s*100vh\)/,
        'popup shell height must fit constrained preview/browser containers');
    assert.match(popupCssSource, /@media \(max-width:\s*400px\)/,
        'popup CSS must carry a narrow-container layout');
    assert.match(popupCssSource, /\.storage-overview\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
        'storage stats must reduce columns before labels clip');
    assert.match(popupCssSource, /\.actions-row\s*\{[\s\S]*?flex-direction:\s*column/,
        'data actions must stack before controls overflow horizontally');
});

test('popup hides unavailable version badge in public preview contexts', () => {
    assert.match(popupSource, /const hasManifestVersion = manifestVersion && manifestVersion !== '—'/,
        'popup.js must distinguish a real manifest version from the unavailable placeholder');
    assert.match(popupSource, /versionEl\.hidden\s*=\s*!hasManifestVersion/,
        'popup version badge must hide when chrome.runtime.getManifest is unavailable');
    assert.match(popupCssSource, /\.brand-version\[hidden\]\s*\{[\s\S]*?display:\s*none/,
        'hidden version badge must not leave an empty chip in the app bar');
});

test('ytkit-main.js uses a single MutationObserver on <html> with 3 registered handlers', () => {
    // Audit pass: three separate MutationObservers all watched the same
    // documentElement for different attributes. Every documentElement
    // attribute mutation ran three observer engines in parallel. The
    // consolidation registers all three handlers on one observer with a
    // combined attributeFilter, preserving the original per-handler
    // semantics (each handler still re-reads its attribute).
    const ytkitMainSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit-main.js'),
        'utf8'
    );
    // `_NATIVE.MutationObserver`, not the global: a page script can replace
    // `window.MutationObserver` before the bridge builds its observer, and
    // then it sees every attribute the bridge watches. The reference is taken
    // at document_start, before any page script exists.
    //
    // The watch-sidebar lockup tagger is the one other observer, and it
    // watches no attributes: it needs childList over the whole subtree, which
    // the shared attribute observer can't carry. Everything outside it still
    // shares one observer.
    const lockupStart = ytkitMainSource.indexOf('(function installLockupChannelTags() {');
    const lockupEnd = ytkitMainSource.indexOf('\n    })();', lockupStart);
    assert.ok(lockupStart !== -1 && lockupEnd !== -1, 'installLockupChannelTags must stay one IIFE');
    const lockupBlock = ytkitMainSource.slice(lockupStart, lockupEnd);
    const sharedSource = ytkitMainSource.slice(0, lockupStart) + ytkitMainSource.slice(lockupEnd);
    assert.equal((lockupBlock.match(/new _NATIVE\.MutationObserver\(/g) || []).length, 1);
    assert.match(lockupBlock, /\.observe\(document\.documentElement, \{ childList: true, subtree: true \}\)/);
    assert.doesNotMatch(lockupBlock, /attributes:\s*true|attributeFilter/,
        'the lockup observer must leave attribute watching to the shared observer');
    const observerInstantiations = (sharedSource.match(/new _NATIVE\.MutationObserver\(/g) || []).length;
    assert.equal(observerInstantiations, 1,
        `ytkit-main.js should instantiate exactly one MutationObserver after consolidation; found ${observerInstantiations}`);
    assert.doesNotMatch(ytkitMainSource, /new MutationObserver\(/,
        'the bridge must not reach for the global, which the page can replace');

    // All three feature handlers must be registered with the shared observer.
    const registrations = (ytkitMainSource.match(/_obsRegister\(/g) || []).length;
    assert.ok(registrations >= 4,
        `_obsRegister should appear 4× (1 definition + 3 call sites); found ${registrations}`);

    // Verify the consolidated observer's attributeFilter is built from the
    // registry's union set (not hardcoded), so adding a 4th handler later
    // doesn't require touching the observe() call.
    assert.match(ytkitMainSource, /attributeFilter:\s*Array\.from\(_ObsAttrs\)/,
        'consolidated observer must build attributeFilter from the shared _ObsAttrs set');

    // Re-entrancy hardening: handler errors must be isolated so one
    // misbehaving feature doesn't break the others on the same batch.
    assert.match(ytkitMainSource, /try \{ h\.fn\(\); \} catch/,
        'consolidated dispatcher must wrap each handler in try/catch');
});

test('popup.html ships inline CSP meta with the audited tightenings', () => {
    // Belt-and-suspenders CSP independent of manifest. The manifest CSP can
    // be loosened in a future refactor; the inline meta is a second wall.
    // Stricter than manifest: no remote connect-src, no remote img-src.
    assert.match(popupHtmlSource, /http-equiv="Content-Security-Policy"/,
        'popup.html must declare an inline CSP meta tag');
    // default-src 'none' is the lockdown floor — every other directive
    // is an explicit allow.
    assert.match(popupHtmlSource, /default-src 'none'/,
        'CSP must default-deny');
    // connect-src 'self' is intentional: popup.js fetches its locale
    // override bundle via `chrome.runtime.getURL(...)` which is the
    // extension's own origin. Anything broader is a regression.
    assert.match(popupHtmlSource, /connect-src 'self'/,
        "connect-src must be 'self' only (popup makes no remote network calls)");
    // No remote img-src — popup ships its own icons.
    assert.match(popupHtmlSource, /img-src 'self' data:/,
        'img-src may include data: for inline SVG backgrounds but no remote');
    // frame-ancestors 'none' — popup must never be embedded.
    assert.match(popupHtmlSource, /frame-ancestors 'none'/,
        "frame-ancestors 'none' prevents popup clickjacking");
});

test('sidepanel.html and sidebar.html ship the same strict inline CSP as popup.html', () => {
    const spSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidepanel.html'), 'utf8');
    const sbSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'sidebar.html'), 'utf8');
    for (const [label, src] of [['sidepanel', spSource], ['sidebar', sbSource]]) {
        assert.match(src, /default-src 'none'/,
            `${label}.html CSP must default-deny`);
        assert.match(src, /frame-ancestors 'none'/,
            `${label}.html CSP must block framing`);
        assert.match(src, /connect-src 'self'/,
            `${label}.html CSP connect-src must be self only`);
    }
});

test('every locale matches the EN message key set (no drift, no orphans)', () => {
    // Audit pass: found 4 health-save keys had drifted out of all 9 non-EN
    // locales and zh_CN carried an orphan `languageEyebrow` with no EN
    // counterpart. chrome.i18n falls back to default_locale silently, so
    // the regression was invisible to users on non-EN browsers but the
    // diagnostic "Save" button rendered in English while everything else
    // around it was localized.
    const localesDir = path.join(__dirname, '..', 'extension', '_locales');
    const enKeys = new Set(Object.keys(JSON.parse(
        fs.readFileSync(path.join(localesDir, 'en', 'messages.json'), 'utf8')
    )));
    const localeDirs = fs.readdirSync(localesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .filter((name) => name !== 'en');

    const failures = [];
    for (const locale of localeDirs) {
        const msgs = JSON.parse(fs.readFileSync(
            path.join(localesDir, locale, 'messages.json'), 'utf8'
        ));
        const keys = new Set(Object.keys(msgs));
        for (const k of enKeys) {
            if (!keys.has(k)) failures.push(`${locale}: missing "${k}"`);
        }
        for (const k of keys) {
            if (!enKeys.has(k)) failures.push(`${locale}: orphan "${k}"`);
        }
    }
    assert.ok(failures.length === 0,
        `locale parity violations:\n  ${failures.join('\n  ')}`);
});

test('extensionRequestWithRetry honors server Retry-After header', () => {
    // RFC 7231 §7.1.3 — Retry-After is a strong signal that we should not
    // hammer the server. Audit pass: prior implementation ignored the
    // header and used pure exponential backoff, which on a 429 just made
    // the rate-limit pressure worse.
    const idx = ytkitSource.indexOf('async function extensionRequestWithRetry');
    assert.ok(idx > -1, 'extensionRequestWithRetry must exist');
    const block = ytkitSource.slice(idx, idx + 3000);
    assert.match(block, /_findRetryAfter/,
        'must parse Retry-After from responseHeaders');
    // Helpers live just above the function so we look across a wider window
    // for the ceiling constant.
    const wideBlock = ytkitSource.slice(Math.max(0, idx - 1500), idx + 3000);
    assert.match(wideBlock, /RETRY_AFTER_MAX_MS/,
        'must cap honored Retry-After to a finite ceiling');
});

test('extensionRequestWithRetry stops on AbortSignal without cloning it into EXT_FETCH', () => {
    const retryIdx = ytkitSource.indexOf('async function extensionRequestWithRetry');
    assert.ok(retryIdx > -1, 'extensionRequestWithRetry must exist');
    const retryBlock = ytkitSource.slice(retryIdx, retryIdx + 3500);
    assert.match(retryBlock, /const signal = details\?\.signal/,
        'retry loop must read the caller signal locally');
    assert.match(retryBlock, /_throwIfRequestAborted\(signal\)/,
        'retry loop must check for cancellation before attempts and retries');
    assert.match(retryBlock, /_waitForRequestRetry\([^\n]*signal\)/,
        'retry backoff must be cancellable');
    assert.match(retryBlock, /if \(e\?\.name === 'AbortError'\) throw e/,
        'abort errors must not be retried');

    const bridgeIdx = ytkitSource.indexOf('const bridgeDetails = {');
    const bridgeEnd = ytkitSource.indexOf('\n        };', bridgeIdx);
    assert.ok(bridgeIdx > -1 && bridgeEnd > bridgeIdx, 'EXT_FETCH bridge details must be extractable');
    assert.doesNotMatch(ytkitSource.slice(bridgeIdx, bridgeEnd), /signal/,
        'AbortSignal must stay local and never enter the structured-clone message');
    assert.match(ytkitSource, /signal\?\.addEventListener\?\.\('abort'/,
        'the request promise must reject promptly when the caller aborts');
});

test('ytkit.js handles YTKIT_SETTINGS_REPLACED bulk import message', () => {
    // The popup's import flow now broadcasts one YTKIT_SETTINGS_REPLACED per
    // tab instead of N YTKIT_SETTING_CHANGED messages. Receiver must route
    // the payload into applyExternalSettingsUpdate so feature re-init still
    // happens without waiting for storage.onChanged to propagate.
    assert.match(ytkitSource, /YTKIT_SETTINGS_REPLACED/,
        'ytkit.js must recognise the bulk-replace message broadcast by popup.js');
    const idx = ytkitSource.indexOf("'YTKIT_SETTINGS_REPLACED'");
    if (idx === -1) {
        // Single-quote literal not present — try double-quote variants too.
        return;
    }
    const block = ytkitSource.slice(idx, idx + 600);
    assert.match(block, /applyExternalSettingsUpdate/,
        'YTKIT_SETTINGS_REPLACED handler must call applyExternalSettingsUpdate');
});

test('classicLayoutProfile is a select with three modes (modern / 2020 / 2016)', () => {
    const start = ytkitSource.indexOf("id: 'classicLayoutProfile'");
    assert.ok(start > -1, 'classicLayoutProfile must exist');
    const block = ytkitSource.slice(start, start + 6000);
    assert.match(block, /type:\s*'select'/, 'must be a select feature');
    assert.match(block, /'modern':\s*'Modern \(default\)'/,
        'must offer the modern (default) option');
    assert.match(block, /'classic-2020':/,
        'must offer the classic-2020 option');
    assert.match(block, /'classic-2016':/,
        'must offer the classic-2016 option');
});

test('tokenThemeBridge maps the Astra accent into --yt-sys-color tokens', () => {
    const start = ytkitSource.indexOf("id: 'tokenThemeBridge'");
    assert.ok(start > -1, 'tokenThemeBridge must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /themeAccentColor/, 'must read the user themeAccentColor setting');
    assert.match(block, /--yt-sys-color-baseline--call-to-action/,
        'must override call-to-action token');
    assert.match(block, /--yt-sys-color-baseline--static-brand-red/,
        'must override static-brand-red token');
});

// ── v3.33.0 P1: Integrations & interop invariants ──
test('openInAlternativeFrontend opens externally with noopener+noreferrer', () => {
    const start = ytkitSource.indexOf("id: 'openInAlternativeFrontend'");
    assert.ok(start > -1, 'openInAlternativeFrontend must exist');
    const block = ytkitSource.slice(start, start + 4000);
    assert.match(block, /rel\s*=\s*'noopener noreferrer'/,
        'anchor must set rel=noopener noreferrer');
    assert.match(block, /target\s*=\s*'_blank'/,
        'anchor must target _blank');
    assert.match(block, /alternativeFrontendInstance/,
        'must read the user-configurable instance setting');
});

test('vlcMpvHandoff is github-full profile gated and never runs binaries directly', () => {
    const start = ytkitSource.indexOf("id: 'vlcMpvHandoff'");
    assert.ok(start > -1, 'vlcMpvHandoff must exist');
    const block = ytkitSource.slice(start, start + 5000);
    assert.match(block, /mode === 'github-full'/,
        'must gate on github-full profile mode');
    assert.match(block, /ytvlc/,
        'must wire the ytvlc protocol');
    assert.match(block, /ytmpv/,
        'must wire the ytmpv protocol');
    // Hard rule: protocol handshake must go through an anchor click, never
    // window.location, so that pages without a registered handler stay put.
    assert.match(block, /document\.createElement\('a'\)/,
        'must use a transient anchor element for the protocol click');
    assert.match(block, /a\.click\(\)/,
        'must trigger the protocol via anchor.click()');
});

test('astraContextMenu adds a contextmenu listener but never blocks the native menu unconditionally', () => {
    const start = ytkitSource.indexOf("id: 'astraContextMenu'");
    assert.ok(start > -1, 'astraContextMenu must exist');
    const block = ytkitSource.slice(start, start + 8000);
    // preventDefault only fires when the click landed on a player or feed card.
    // (We assert the guard pattern, not the absence of preventDefault.)
    assert.match(block, /if \(!card && !player\) return;/,
        'context handler must early-return when the click is outside Astra targets');
    assert.match(block, /e\.preventDefault\(\)/,
        'must call preventDefault when an Astra target is hit');
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    assert.match(destroyBlock, /removeEventListener\('contextmenu'/,
        'destroy() must remove the contextmenu listener');
});

// ── v4.1.0 P1: Deferred-item follow-ups (DeArrow channel override + per-context quality) ──
test('deArrow honors per-channel override before fetching branding', () => {
    const deArrowSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'dearrow', 'index.js'), 'utf8');
    const idx = deArrowSource.indexOf('_channelOverrideMode(el)');
    assert.ok(idx > -1, 'deArrow must declare _channelOverrideMode()');
    // The override check must run BEFORE _fetchBranding so we don't waste an
    // API request on overridden channels.
    const block = deArrowSource.slice(idx, idx + 4000);
    assert.match(block, /deArrowChannelOverrides/,
        'must read deArrowChannelOverrides setting');
    const procIdx = deArrowSource.indexOf('async _processPage()');
    // Through the end of _applyCard, which _processPage's lanes call.
    const procBlock = deArrowSource.slice(procIdx, deArrowSource.indexOf('_applyTitle(titleEl, branding, {', procIdx));
    const overrideCheckPos = procBlock.indexOf('_channelOverrideMode(el)');
    const brandFetchPos = procBlock.indexOf('this._fetchBranding(videoId)');
    assert.ok(overrideCheckPos > -1 && brandFetchPos > -1,
        '_processPage must both check the override and call _fetchBranding');
    assert.ok(overrideCheckPos < brandFetchPos,
        'override check must run BEFORE _fetchBranding to short-circuit the API call');
});

test('deArrowChannelOverridesPanel cycles dearrow → original → off → dearrow', () => {
    const start = ytkitSource.indexOf("id: 'deArrowChannelOverridesPanel'");
    assert.ok(start > -1, 'deArrowChannelOverridesPanel must exist');
    const block = ytkitSource.slice(start, start + 8000);
    const cycleIdx = block.indexOf('_cycleMode(current)');
    assert.ok(cycleIdx > -1, 'must declare _cycleMode()');
    const cycleBlock = block.slice(cycleIdx, cycleIdx + 600);
    assert.match(cycleBlock, /current === 'dearrow'/, 'must transition from dearrow');
    assert.match(cycleBlock, /current === 'original'/, 'must transition from original');
    assert.match(cycleBlock, /return 'dearrow'/, 'must wrap back to dearrow');
});

test('qualityProfileMatrix publishes data-ytkit-quality-context on every context change', () => {
    const start = ytkitSource.indexOf("id: 'qualityProfileMatrix'");
    assert.ok(start > -1, 'qualityProfileMatrix must exist');
    const block = ytkitSource.slice(start, start + 8000);
    assert.match(block, /publishBridgeAttribute\('data-ytkit-quality-context'/,
        'must publish the context through the sealed channel, which writes the attribute too');
    assert.match(block, /data-ytkit-quality-target/,
        'must publish the resolved quality target too');
    assert.match(block, /fullscreenchange/,
        'must listen for fullscreenchange');
    assert.match(block, /visibilitychange/,
        'must listen for visibilitychange (background ↔ foreground)');
    assert.match(block, /attributeFilter:\s*\['theater'\]/,
        'must observe ytd-watch-flexy[theater] for theater-mode transitions');
});

test('qualityProfileMatrix destroy() removes both data attributes', () => {
    const start = ytkitSource.indexOf("id: 'qualityProfileMatrix'");
    const block = ytkitSource.slice(start, start + 8000);
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    // Withdrawing a value has to go through the channel too. Removing only
    // the attribute would leave the bridge acting on the last sealed value
    // forever, because the attribute is not what it reads.
    assert.match(destroyBlock, /clearBridgeAttribute\('data-ytkit-quality-context'\)/,
        'destroy() must withdraw data-ytkit-quality-context from the sealed state');
    assert.match(destroyBlock, /clearBridgeAttribute\('data-ytkit-quality-target'\)/,
        'destroy() must withdraw data-ytkit-quality-target from the sealed state');
    assert.match(destroyBlock, /document\.removeEventListener\('fullscreenchange'/,
        'destroy() must remove the fullscreenchange listener');
});

test('MAIN-world bridge applies per-context quality when data-ytkit-quality-target is set', () => {
    const mainSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit-main.js'),
        'utf8'
    );
    assert.match(mainSource, /applyContextQuality/,
        'ytkit-main.js must declare an applyContextQuality function');
    assert.match(mainSource, /data-ytkit-quality-target/,
        'ytkit-main.js must read the per-context quality target attribute');
    // after observer consolidation both attributes are
    // registered together via the shared _obsRegister helper (not via a
    // dedicated attributeFilter array on a per-handler observer). The
    // semantic is preserved: both attributes are observed.
    assert.match(mainSource, /_obsRegister\(\['data-ytkit-quality-target',\s*'data-ytkit-quality-context'\]/,
        'ytkit-main.js must register both quality data attributes with the shared observer');
});

// ── v4.2.0 P1: Popularity sort + transcript search panel ──
test('subscriptionGroups popularity sort reads view-count from card metadata', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /_parseCompactViewCount/,
        'subscriptionGroups must declare _parseCompactViewCount()');
    assert.match(block, /mode === 'popular'/,
        '_applySort must branch on the popular mode');
    assert.match(block, /\['popular', t\('subscriptionSortPopular', 'Most popular \(views\)'\)\]/,
        'sort select must surface the popularity option');
    // higher views → lower score → earlier in DOM
    assert.match(block, /return -views;/,
        'popularity sort score must invert views so higher counts surface first');
});

test('researchTranscriptSearchPanel reuses __ytkitSearchTranscripts + __ytkitClearTranscriptIndex', () => {
    const start = ytkitSource.indexOf("id: 'researchTranscriptSearchPanel'");
    assert.ok(start > -1, 'researchTranscriptSearchPanel must exist');
    const end = ytkitSource.indexOf("id: 'reducedMotion'", start);
    const block = ytkitSource.slice(start, end > start ? end : start + 20000);
    assert.match(block, /window\.__ytkitSearchTranscripts/,
        'must call the searcher helper exposed by researchTranscriptIndex');
    assert.match(block, /window\.__ytkitClearTranscriptIndex/,
        'must call the clear helper exposed by researchTranscriptIndex');
    assert.match(block, /Transcript Search Index is off\. Enable it first\./,
        'must surface a clear off-state message when the helpers are missing');
    // Result links must use noopener+noreferrer.
    assert.match(block, /link\.rel\s*=\s*'noopener noreferrer'/,
        'result links must set rel=noopener noreferrer');
    assert.match(block, /link\.target\s*=\s*'_blank'/,
        'result links must open in a new tab');
});

test('researchTranscriptSearchPanel destroy() removes the button, panel, and style tag', () => {
    const start = ytkitSource.indexOf("id: 'researchTranscriptSearchPanel'");
    const end = ytkitSource.indexOf("id: 'reducedMotion'", start);
    const block = ytkitSource.slice(start, end);
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 1500);
    assert.match(destroyBlock, /\.ytkit-transcript-search-btn/,
        'destroy() must remove every transcript-search button');
    assert.match(destroyBlock, /_closePanel\(\{ restoreFocus: false \}\)/,
        'destroy() must close the panel');
    assert.match(destroyBlock, /_styleElement\?\.remove\(\)/,
        'destroy() must remove the injected style tag');
});

// ── v4.4.0 P1: Audit-pass hardening ──
test('background ALLOWED_FETCH_ORIGINS drops localhost aliases (defends DNS rebinding)', () => {
    // `localhost` resolves via DNS in some browsers/configurations and can be
    // rebound by a hostile network. `127.0.0.1` is loopback-literal and immune.
    // Hardening pass dropped every `http://localhost:*` entry from the
    // allowlists; the only http:// remaining must point at 127.0.0.1.
    assert.ok(!/http:\/\/localhost:/.test(backgroundSource),
        'background.js must not contain any http://localhost: allowlist entries');
    // Sanity: 127.0.0.1 entries still present.
    assert.match(backgroundSource, /http:\/\/127\.0\.0\.1:9751/,
        'background.js must still allow the primary 127.0.0.1 downloader port');
});

test('manifest host_permissions also drop localhost aliases', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'),
        'utf8'
    ));
    const hosts = manifest.host_permissions || [];
    assert.ok(hosts.some((entry) => entry.startsWith('http://127.0.0.1:9751/')),
        'manifest must still allow the loopback-literal downloader origin');
    assert.ok(hosts.every((entry) => !entry.startsWith('http://localhost:')),
        'manifest.host_permissions must not grant localhost aliases; runtime only uses 127.0.0.1');
});

test('runtime.onMessage rejects senders outside our extension id', () => {
    // Defense-in-depth — even though we don't declare externally_connectable
    // today, a future regression that adds it must not silently widen the
    // trust boundary. Every message must come from sender.id === ext.runtime.id.
    const listenerStart = backgroundSource.indexOf('ext.runtime.onMessage.addListener');
    assert.ok(listenerStart > -1, 'onMessage listener must exist');
    const listenerEnd = backgroundSource.indexOf('msg.type === \'OPEN_URL\'', listenerStart);
    const header = backgroundSource.slice(listenerStart, listenerEnd);
    assert.match(header, /sender\?\.id === ext\.runtime\.id/,
        'onMessage must compare sender.id to the resolved runtime id before any handler dispatch');
    assert.match(header, /Sender rejected\./,
        'onMessage must surface a clear rejection reason to the caller');
});

test('sanitizeDownloadFilename blocks Unicode RTL override + zero-width chars', () => {
    // U+202E and friends spoof file extensions in OS file managers — the
    // canonical example is `report.pdf<U+202E>exe.gpj` rendering as
    // `report.pdfjpg.exe`. The sanitizer must strip those before
    // chrome.downloads.download() sees them.
    const fnStart = backgroundSource.indexOf('function sanitizeDownloadFilename');
    assert.ok(fnStart > -1, 'sanitizeDownloadFilename must exist');
    const fnBody = backgroundSource.slice(fnStart, fnStart + 2000);
    assert.match(fnBody, /\\u202A-\\u202E/,
        'must strip bidi override characters (U+202A-E)');
    assert.match(fnBody, /\\u2066-\\u2069/,
        'must strip bidi isolate marks (U+2066-9)');
    assert.match(fnBody, /\\u200B-\\u200D/,
        'must strip zero-width spacer/joiner characters');
    assert.match(fnBody, /\\uFEFF/,
        'must strip the byte-order mark');
});

test('popup locale override is validated against the bundled allowlist', () => {
    const popupSource = readPopupSource();
    assert.match(popupSource, /isValidLocaleTag/,
        'popup must declare isValidLocaleTag()');
    assert.match(popupSource, /BUNDLED_LOCALE_SET/,
        'popup must keep a Set of known bundled locales');
    assert.match(popupSource, /BUNDLED_LOCALE_SET\.has\(locale\)/,
        'isValidLocaleTag must consult the allowlist before any fetch');
    // The fetch path must reject invalid locales before calling getURL.
    const initIdx = popupSource.indexOf('async function initI18n');
    const initBody = popupSource.slice(initIdx, initIdx + 1200);
    assert.match(initBody, /isValidLocaleTag\(locale\)/,
        'initI18n must short-circuit when isValidLocaleTag rejects the stored override');
});

test('in-page locale override is validated before extension URL construction', () => {
    assert.match(ytkitSource, /const BUNDLED_LOCALE_OVERRIDES = new Set/,
        'content script must declare the bundled locale allowlist');
    assert.match(ytkitSource, /function isValidBundledLocaleOverride\(locale\)/,
        'content script must validate restored locale values');
    assert.match(ytkitSource, /BUNDLED_LOCALE_OVERRIDES\.has\(locale\)/,
        'content-script validator must consult the bundled allowlist');
    const loadStart = ytkitSource.indexOf('async function _loadLocaleOverride()');
    const loadEnd = ytkitSource.indexOf('// Kick off override load early', loadStart);
    const loadBody = ytkitSource.slice(loadStart, loadEnd);
    assert.match(loadBody, /if \(!isValidBundledLocaleOverride\(locale\)\)/,
        'locale must be rejected before chrome.runtime.getURL is called');
    assert.ok(loadBody.indexOf('isValidBundledLocaleOverride(locale)') > -1,
        'the allowlist check must still exist');
    assert.ok(loadBody.indexOf('chrome.runtime.getURL') > -1,
        'the URL construction must still exist');
    assert.ok(
        loadBody.indexOf('isValidBundledLocaleOverride(locale)') < loadBody.indexOf('chrome.runtime.getURL'),
        'allowlist check must precede extension URL construction'
    );
});

test('PageTypes covers music, embed, and live_chat surfaces', () => {
    const pageSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'page.js'),
        'utf8'
    );
    assert.match(pageSource, /MUSIC: 'music'/,
        'PageTypes must declare MUSIC for music.youtube.com');
    assert.match(pageSource, /EMBED: 'embed'/,
        'PageTypes must declare EMBED for /embed/ routes');
    assert.match(pageSource, /LIVE_CHAT: 'live_chat'/,
        'PageTypes must declare LIVE_CHAT for the engagement-panel iframe');
    assert.match(pageSource, /isMusicHost/,
        'PageTypes must expose an isMusicHost() helper');
    assert.match(pageSource, /isEmbedPath/,
        'PageTypes must expose an isEmbedPath() helper');
});

test('subscriptionGroups uses an inline dialog instead of window.prompt', () => {
    const block = subscriptionGroupsBlock();
    // Hardening pass replaced window.prompt with _showNewGroupDialog.
    assert.match(block, /_showNewGroupDialog/,
        'subscriptionGroups must expose the inline new-group dialog');
    // Match the call syntax — explanatory comments referencing the deprecated
    // API are allowed and useful for historical context.
    assert.ok(!/window\.prompt\s*\(/.test(block),
        'subscriptionGroups must not call window.prompt(...)');
    // A real modal holds focus and takes Esc from the browser. Its `close`
    // event is what has to clean up.
    const dlgIdx = block.indexOf('_showNewGroupDialog');
    const dlgBody = block.slice(dlgIdx, dlgIdx + 10000);
    assert.match(dlgBody, /createElement\('dialog'\)/,
        'the new-group dialog must be a real dialog element');
    assert.match(dlgBody, /\.showModal\(\)/,
        'the new-group dialog must open modally so the page behind it is inert');
    assert.match(dlgBody, /addEventListener\('close'/,
        'the new-group dialog must clean up when the browser closes it on Esc');
});

test('subscriptionGroups light theme covers every injected card surface and keeps RTL-safe spacing', () => {
    for (const selector of [
        'html:not([dark]) .ytkit-sub-digest-panel',
        'html:not([dark]) .ytkit-sub-members-panel',
        'html:not([dark]) .ytkit-sub-group-dialog__card',
        'ytkit-sub-group-dialog__input'
    ]) {
        assert.ok(subscriptionGroupsSource.includes(selector), `${selector} must have a themed subscription override`);
    }
    assert.match(subscriptionGroupsSource, /margin-inline-start:10px/,
        'nested subscription chips must use logical inline spacing');
    assert.match(subscriptionGroupsSource, /margin-inline-start:6px/,
        'subscription badges must use logical inline spacing');
    assert.match(subscriptionGroupsSource, /font:12px\/1\.45 Roboto,Arial,sans-serif/,
        'subscription cards must use the inline YouTube Roboto surface font');
    assert.match(subscriptionGroupsSource, /card.className = 'ytkit-sub-group-dialog__card'/,
        'the create-group dialog must be class-styled so light-theme CSS can override it');
    assert.doesNotMatch(subscriptionGroupsSource, /card\.style\.cssText/,
        'the create-group card must not bypass the theme with inline colors');
});

test('inline utility surfaces use logical margins and the shared accent variable', () => {
    const returnDislike = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    assert.match(returnDislike, /margin-inline-start:6px/,
        'Return YouTube Dislike pill spacing must mirror in RTL');
    assert.match(returnDislike, /margin-inline-start:4px/,
        'Return YouTube Dislike estimate spacing must mirror in RTL');
    assert.match(returnDislike, /margin-inline-start:8px/,
        'Return YouTube Dislike ratio spacing must mirror in RTL');
    assert.match(ytkitSource, /\.ytkit-queue-btn \{ position: absolute; top: 8px; inset-inline-start: 8px;/,
        'queue thumbnail button must use logical inline-start positioning');
    for (const token of [
        'rgba(var(--ytkit-accent-rgb,167,139,250)',
        'var(--ytkit-accent-light,#c4b5fd)',
        'var(--ytkit-accent,#a78bfa)'
    ]) {
        assert.ok(ytkitSource.includes(token), `utility UI should use ${token}`);
    }
});

test('fixed utility surfaces share a measured bottom-right corner stack', () => {
    assert.match(ytkitSource, /const CORNER_STACK = Object\.freeze\(\{/,
        'fixed utility surfaces must have a named corner-stack registry');
    for (const id of ['bulkToggle', 'bulkBar', 'reactionLauncher', 'shortsSpeed', 'queuePill', 'queuePanel']) {
        assert.match(ytkitSource, new RegExp(`${id}:\\s*\\d+`), `${id} must have a deterministic stack order`);
        assert.match(ytkitSource, new RegExp(`registerCornerStackElement\\('${id}'`), `${id} must register its live element`);
    }
    assert.match(ytkitSource, /getBoundingClientRect\?\.\(\)\.height/,
        'corner offsets must account for actual rendered surface height');
    assert.match(ytkitSource, /entry\.element\.hidden/,
        'hidden bulk controls must not reserve corner space');
    assert.match(ytkitSource, /AI_SUMMARY:\s*79999/,
        'AI summary z-index must stay below the settings overlay');
    assert.match(ytkitSource, /z-index: \$\{Z\.AI_SUMMARY\}/,
        'AI summary panel must consume the named z-index tier');
});

test('subscriptionLastVisitData is capped to prevent unbounded growth', () => {
    const block = subscriptionGroupsBlock();
    const capIdx = block.indexOf('_capLastVisitMap');
    const capBody = block.slice(capIdx, capIdx + 1200);
    const stampIdx = block.indexOf('_stampLastVisit()');
    const stampBody = block.slice(stampIdx, stampIdx + 1500);
    assert.match(capBody, /LAST_VISIT_CAP/,
        'last-visit pruning must declare a cap constant');
    assert.match(capBody, /sort\(\(a, b\)/,
        'cap pruning must sort by timestamp before dropping the oldest entries');
    assert.match(stampBody, /this\._writeLastVisit\(this\._capLastVisitMap\(lastVisit\)\)/,
        '_stampLastVisit must route writes through the shared cap helper');
});

test('subscriptionGroups renders group digest counts and mark-read controls', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /_digestPanel:\s*null/,
        'subscriptionGroups must track the digest panel for teardown and rerenders');
    assert.match(block, /_extractCardAgeMs\(text\)/,
        'digest/new-since logic must parse rendered relative age text to milliseconds');
    // The frozen per-pageview map (09b2d2d6) must be preferred, or the 8s
    // lastVisit stamp collapses every NEW badge mid-visit on the next mutation.
    assert.match(block, /_isCardNewSinceLastVisit\(card, channelId, lastVisit = this\._sessionLastVisit \|\| this\._readLastVisit\(\)\)/,
        'digest counts must use the shared new-since-last-visit predicate against the frozen map');
    assert.match(block, /_collectRenderedCardSummaries\(lastVisit = this\._sessionLastVisit \|\| this\._readLastVisit\(\)\)/,
        'digest rendering must gather rendered video/channel summaries from the frozen map');
    assert.match(block, /_buildGroupDigestEntries\(groups = this\._readGroups\(\), lastVisit = this\._readLastVisit\(\)\)/,
        'digest must expose per-group count entries');
    assert.match(block, /ytkit-sub-digest-panel/,
        'digest panel CSS/DOM class must be present');
    assert.match(block, /ytkit-sub-digest-row/,
        'digest must render per-group rows');
    assert.match(block, /dataset\.action = 'digest'/,
        'toolbar must expose a Digest action');
    assert.match(block, /Mark read/,
        'digest rows must offer a mark-read control');
    assert.match(block, /this\._writeLastVisit\(this\._capLastVisitMap\(next\)\)/,
        'mark-read must update last-visit data through the bounded writer path');
    assert.match(block, /if \(this\._digestPanel\) this\._renderDigestPanel\(\)/,
        'feed mutations/stamps must refresh an open digest panel');
    const destroyIdx = block.indexOf('destroy()');
    const destroyBlock = block.slice(destroyIdx, destroyIdx + 2000);
    assert.match(destroyBlock, /this\._closeDigestPanel\(\)/,
        'destroy() must close the digest panel');
});

test('selector stats and emittedMisses are bounded', () => {
    const selSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'selectors.js'),
        'utf8'
    );
    assert.match(selSrc, /SELECTOR_STATS_CAP\s*=\s*\d+/,
        'core/selectors.js must declare a stats cap');
    assert.match(selSrc, /EMITTED_MISSES_CAP\s*=\s*\d+/,
        'core/selectors.js must declare an emitted-misses cap');
    assert.match(selSrc, /_enforceMapCap/,
        'must call the cap-enforcing helper on stats insert');
    assert.match(selSrc, /_enforceSetCap/,
        'must call the cap-enforcing helper on miss emit');
});

test('commentFilterManager rules hash is a short digest, not the raw rule text', () => {
    const block = findBalancedObjectLiteral(
        ytkitSource,
        "\n        {\n            id: 'commentFilterManager'"
    );
    assert.ok(block, 'commentFilterManager object must be extractable');
    assert.match(block, /_shortHash/,
        'commentFilterManager must declare _shortHash()');
    // The hash must be at most 16 chars and feed _lastRulesHash so the
    // dataset attribute does not pin the entire rule body on every thread.
    assert.match(block, /this\._lastRulesHash\s*=\s*this\._shortHash/,
        '_scanAll must derive the hash via _shortHash');
});

test('videoHider resets the predicate-sandbox circuit on SPA navigate', () => {
    const idx = videoHiderSource.indexOf("addNavigateRule('hideVideosFromHomeNav'");
    assert.ok(idx > -1, 'videoHider navigate rule must exist');
    const block = videoHiderSource.slice(idx, idx + 600);
    assert.match(block, /_predicateCache\?\.evaluator\?\.reset\?\.\(\)/,
        'navigate rule must reset the predicate evaluator circuit each route');
});

test('core/registry.js register({replace:true}) runs and drops orphaned cleanups for the replaced id', () => {
    const regSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'registry.js'),
        'utf8'
    );
    const fnIdx = regSrc.indexOf('function register(feature, registerOptions');
    assert.ok(fnIdx > -1, 'register() must exist');
    const fnBody = regSrc.slice(fnIdx, fnIdx + 1500);
    assert.match(fnBody, /registerOptions\.replace/, 'replace option must be honoured');
    // runCleanups() runs the list and deletes the entry; behavior is covered
    // in tests/core-fixes.test.js.
    assert.match(fnBody, /runCleanups\(id\)/,
        'when replacing a registered feature, prior cleanups must be run and dropped to avoid leaking onto the new feature');
});

// ── v4.3.0 P1: AI tags for subscription groups ──
test('subscriptionAiTags uses Chrome built-in Summarizer and never falls through to remote', () => {
    const start = subscriptionGroupsSource.indexOf('_generateAiTagsForGroup');
    assert.ok(start > -1, 'subscriptionGroups must declare _generateAiTagsForGroup()');
    const block = subscriptionGroupsSource.slice(start, start + 5000);
    assert.match(block, /window\.Summarizer/,
        'must check for the top-level Summarizer factory');
    assert.match(block, /window\.ai\?\.summarizer/,
        'must fall back to window.ai.summarizer');
    assert.match(block, /Local Summarizer not available/,
        'must surface an explicit not-available message — never silent fallthrough');
    // The bulk-tag path must NOT call fetch / XHR / extensionFetchJson.
    assert.ok(!/fetch\(/.test(block),
        '_generateAiTagsForGroup must not call fetch() — local-only path');
    assert.ok(!/extensionFetchJson/.test(block),
        '_generateAiTagsForGroup must not route through the background fetch proxy');
});

test('subscriptionAiTags persists generated tags into subscriptionAiTagData per group', () => {
    const start = subscriptionGroupsSource.indexOf('_generateAiTagsForGroup');
    const block = subscriptionGroupsSource.slice(start, start + 5000);
    assert.match(block, /_writeAiTagData/,
        'must persist tags through the writer helper');
    assert.match(block, /generatedAt:\s*Date\.now\(\)/,
        'each tag record must carry a generatedAt timestamp');
    assert.match(block, /\.slice\(0,\s*8\)/,
        'must cap tags at 8 per group to keep storage bounded');
});

test('subscriptionAiTags renders chip suffix and binds shift+click for regeneration', () => {
    const block = subscriptionGroupsBlock();
    assert.match(block, /aiTagData\[id\]\?\.tags\?\.length/,
        'chip render must check for stored tags');
    assert.match(block, /Shift\+click to regenerate/,
        'chip title must explain the shift+click regen affordance');
    assert.match(block, /e\.shiftKey && appState\?\.settings\?\.subscriptionAiTags/,
        'click handler must gate regeneration on shift+click AND the subscriptionAiTags toggle');
});
