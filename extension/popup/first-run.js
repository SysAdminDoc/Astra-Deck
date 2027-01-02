'use strict';

// extension/popup/first-run.js
// What the welcome card says: the settings a new install starts with, in plain
// words, and what each preset changes. Loaded as a classic popup script before
// popup.js, which shows the steps and writes the picks.

// Each line is one thing someone would notice on YouTube, with the settings
// behind it.
const STARTING_SETTINGS = Object.freeze([
    ['welcomeOnSkips', 'Skips sponsors, intros and other filler that viewers have marked in a video.', [
        'sponsorBlock', 'sbCat_sponsor', 'sbCat_selfpromo', 'sbCat_interaction', 'sbCat_intro', 'sbCat_outro',
        'sbCat_preview', 'sbCat_filler', 'sbCat_music_offtopic']],
    ['welcomeOnTitles', 'Swaps clickbait titles and thumbnails for ones viewers wrote.', [
        'deArrow', 'daReplaceTitles', 'daReplaceThumbs', 'daShowOriginalHover']],
    ['welcomeOnShorts', 'Hides Shorts, and opens Shorts links in the normal player.', [
        'removeAllShorts', 'redirectShorts']],
    ['welcomeOnAi', "Hides YouTube's AI buttons, summaries and panels.", [
        'hideAiSummary', 'hideAskAi', 'hideGeminiButtons', 'hideAiContextPanels']],
    ['welcomeOnFeeds', 'Keeps games, news, playlists, shops and members-only videos out of your feeds.', [
        'hidePlayables', 'hideNewsHome', 'hidePlaylistsHome', 'hideMerchShelf', 'hideMembersOnly',
        'hidePlannedLivestreams', 'hideCollaborations', 'disablePlayOnHover']],
    ['welcomeOnWatch', 'Clears promotions, end screens, hashtags and spare buttons off the watch page.', [
        'hidePaidContentOverlay', 'hidePaidPromotionWatch', 'hideVideoEndContent', 'hideJumpAheadButton', 'hideInfoPanels',
        'hideDescriptionExtras', 'hideHashtags', 'hideFundraiser', 'hideChannelJoinButton', 'hiddenActionButtonsManager',
        'hiddenPlayerControlsManager', 'hiddenWatchElementsManager', 'noAmbientMode']],
    ['welcomeOnComments', 'Opens long comments, hides pinned ones and tidies live chat.', [
        'autoExpandComments', 'hidePinnedComments', 'commentAuthorBlock', 'premiumLiveChat', 'hideLiveChatEngagement',
        'hiddenChatElementsManager']],
    ['welcomeOnQuality', 'Plays every video at its best quality.', ['autoMaxResolution']],
    ['welcomeOnTools', 'Adds ways to hide a video or channel, queue videos and sort a channel by length.', [
        'hideVideosFromHome', 'persistentQueue', 'persistentQueueAutoAdvance', 'channelLengthSort', 'quickLinkMenu']],
    ['welcomeOnDownloads', 'Adds a download button and a right-click download menu.', [
        'showLocalDownloadButton', 'videoContextMenu']],
    ['welcomeOnLayout', 'Tidies the layout: channels open on Videos, titles show in full, and shared links lose their tracking.', [
        'redirectToVideosTab', 'fullTitles', 'cleanShareUrls', 'thinScrollbar', 'hideCreateButton', 'hideVoiceSearch',
        'hideSubscriptionOptions']],
    ['welcomeOnFixes', 'Checks a list on GitHub for features a YouTube change has broken, and pauses them.', ['featureDisableFeed']]
]);

// On from the start, but nothing to point at: how one of the settings above
// behaves, part of a feature that starts off, or housekeeping.
const STARTING_DETAILS = Object.freeze([
    'daSurfaceWatch', 'daSurfaceRelated', 'daSurfaceHome', 'daSurfaceSearch', 'daSurfaceSubscriptions', 'daSurfacePlaylist',
    'daHideWhileFetching', 'daCleanEmojis', 'daCasualFormat', 'daFallbackFormat',
    'hideVideosSubsLoadLimit', 'hideVideosShowQuickHideButton', 'hideVideosAllowChannelBlock', 'hideVideosRememberRestoredVideos',
    'hideVideosScopeHome', 'hideVideosScopeSubscriptions', 'hideVideosScopeSearch', 'hideVideosScopeWatch',
    'hideVideosScopeChannels', 'hideVideosScopeOther',
    'hideShortsOnHome', 'hideShortsInSubscriptions', 'hideShortsBesideVideos', 'hideShortsOnChannels',
    'returnDislikeShowRatio', 'subStyleTextShadow', 'subStyleKeepCreatorStyles', 'captionStudyCardFrames', 'subscriptionShowNewSinceLastVisit',
    'autoMaxSkipUpscaled', 'captionSoundCueBrackets', 'captionSoundCueMusic',
    'restoreNativeYouTubeUi', 'safeStoreProfile', 'syncSafePrefs', 'apiRetryBackoff', 'releaseUpdateNotice'
]);

function welcomeDetails(summary, lines) {
    const box = document.createElement('details');
    box.className = 'welcome-details';
    const head = document.createElement('summary');
    head.textContent = summary;
    box.append(head, ...lines.map((text) => {
        const line = document.createElement('p');
        line.textContent = text;
        return line;
    }));
    return box;
}

// `offers(key)` is false for a setting this build leaves out.
function renderStartingSettings(host, { t, locale = '', offers = () => true, settings = {} } = {}) {
    if (!host) return;
    const schema = globalThis.__YTKIT_SETTINGS_SCHEMA__;
    host.replaceChildren();
    for (const [key, fallback, keys] of STARTING_SETTINGS) {
        const on = keys.filter((setting) => offers(setting) && settings[setting] !== false);
        if (!on.length) continue;
        const item = document.createElement('li');
        item.append(welcomeDetails(t(key, fallback),
            [schema.joinNames(on.map((setting) => schema.settingDisplayLabel(setting, t)), locale)]));
        host.append(item);
    }
}

function renderPresetChanges(buttons, { t, locale = '' } = {}) {
    for (const button of buttons) {
        const changes = globalThis.__YTKIT_SETTINGS_SCHEMA__?.describePresetChanges?.(button.dataset.preset, t, locale);
        const wrapper = button.parentElement;
        wrapper.querySelector('.welcome-details')?.remove();
        if (changes) wrapper.append(welcomeDetails(changes.summary, changes.lines));
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { STARTING_SETTINGS, STARTING_DETAILS, renderStartingSettings, renderPresetChanges };
}
