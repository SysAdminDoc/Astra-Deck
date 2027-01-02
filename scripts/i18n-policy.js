'use strict';

const DO_NOT_TRANSLATE_TERMS = Object.freeze([
    'Astra Deck',
    'Astra Downloader',
    'DeArrow',
    'SponsorBlock',
    'YouTube',
    'MP4',
    'M4A',
    'VP9',
    'AV1',
    'H.264',
    'TrustedTypes'
]);

const REVIEWED_EXACT_MESSAGES = Object.freeze([
    ...DO_NOT_TRANSLATE_TERMS,
    'ETA',
    'Super Chats',
    'CPU Tamer',
    'Picture-in-Picture',
    'Return YouTube Dislike',
    'Theater Split',
    // Typographic classifications that are the same word in several
    // target languages. Counting them as untranslated would push the
    // placeholder ratchet up for a translation that is already correct.
    'Serif',
    'Monospace',
    // Product feature names, same in every catalogue (cf. 'Theater Split').
    'Video Hider',
    'Astra Look',
    // Example URL in the filter-list field placeholder. Translating a URL
    // would make the field demonstrate an address that does not exist.
    'https://example.com/astra-deck-rules.json',
    // Settings-tree section headings that are the same word in at least one
    // Latin-script target language and are translated normally in the rest:
    // "Audio" in de/es/fr/it, "Navigation" in de/fr, "Timing" in de, and
    // "Diagnostics"/"Formats"/"Messages"/"Notifications"/"Session"/"Surfaces"
    // in fr. Counting these as untranslated would push the ratchet up for
    // copy that is already right. Verified per locale on 2026-08-20; every
    // other catalogue does translate them, so a real miss still shows up.
    'Audio',
    'Navigation',
    'Timing',
    'Diagnostics',
    'Formats',
    'Messages',
    'Notifications',
    'Session',
    'Surfaces',
    // Two brand names joined by an ampersand. German keeps the ampersand;
    // the other catalogues use their own conjunction.
    'SponsorBlock & DeArrow',
    // The comment creator badge: "OP" is the same internet abbreviation in
    // de/es/fr/it/pt_BR, and ru/ja/ko/ar/zh_CN translate it.
    'OP',
    // A transcript batch row's source: "Playlist" is the same word in
    // de/fr/it/pt_BR, and the other catalogues translate it.
    'Playlist',
    // The downloader failure toast: the brand name, a colon and two
    // translated sentences. Dashes, semicolons and a second full stop between
    // the sentences read wrong once both halves were translated, so most
    // catalogues use this exact shape.
    'Astra Downloader: {error} {advice}',
    // YouTube's own product names, which YouTube leaves in English in every
    // language this extension ships (Japanese included, for Shorts).
    'YouTube Kids',
    'YouTube Labs',
    'YouTube Music',
    'YouTube Premium',
    'YouTube Studio',
    'YouTube TV',
    'Shorts',
    // The build name on the welcome screen, a brand and a colon, file format
    // acronyms, the version prefix, and the millisecond symbol.
    'GitHub-Full',
    'DeArrow: {mode}',
    'API',
    'CSV',
    'OPML',
    'v',
    '{feature}: {ms}ms'
]);

// English text that is also the right word in one target language, checked
// per locale. Keyed by locale so a real miss in any other catalogue still
// counts: "Home" is what Italian YouTube says, but Spanish has to translate it.
// Reviewed 2026-12-18 against each catalogue's other copy and YouTube's own
// wording in that language.
const REVIEWED_IDENTICAL_BY_LOCALE = Object.freeze({
    de: Object.freeze([
        'Original', 'Feed', 'Global', 'Downloader', 'offline', 'Video', 'Gaming', 'Player',
        'Format', 'Community', 'Status', 'Downloads', 'Auth', 'live', 'Live', 'LIVE',
        'Start · 0:00', 'Dashboard', 'Astra Deck: Dashboard', 'System',
        'Playlists', 'Charts', 'Playables', 'Podcasts', '1x (Normal)', 'Videos', 'Browser'
    ]),
    // Spanish keeps "Watch Feed" as the feature's name in every string that
    // mentions it ("Agregar al Watch Feed").
    es: Object.freeze([
        'Original', 'Feed', 'Global', 'Local', 'Video', 'Gaming', 'intro', 'host {host}',
        'est.', 'Sub', 'control', 'Error', 'General', '{count} videos',
        'Watch Feed', 'Watch Feed · {count}', 'Sans serif', '1x (Normal)', '{count} min', 'Videos'
    ]),
    fr: Object.freeze([
        'Original', 'Global', 'Local', 'intro', 'outro', 'sponsor', 'est.', 'Format',
        'Playlists', 'budget {used}/{limit}', '{count} services', 'Maintenance',
        'Interaction', 'Extension', 'Sections', 'Note', 'Question', 'minutes', 'Sans serif', 'Charts',
        'Podcasts', '{count} notification', '{count} notifications', '{count} min', 'surfaces', 'Standard',
        'Posts', 'Description'
    ]),
    it: Object.freeze([
        'Feed', 'Downloader', 'offline', 'Video', 'Gaming', 'Player', 'Community', 'intro', 'outro',
        'sponsor', 'host {host}', 'budget {used}/{limit}', 'cache {state}', 'driver',
        'legacy', 'Home', 'Privacy', '{count} err',
        'Sans serif', '{count} min', 'Standard', 'Live', 'Browser',
        // YouTube's own name for the player in Italian and Portuguese.
        'I: miniplayer'
    ]),
    pt_BR: Object.freeze([
        'Original', 'Feed', 'Global', 'Local', 'Downloader', 'offline', 'Player',
        'host {host}', 'est.', 'Playlists', 'Status', 'Sub', 'Downloads', 'cache {state}',
        '{count} item', 'Podcasts', '1x (Normal)', '{count} min', 'Posts', 'I: miniplayer'
    ]),
    ja: Object.freeze(['Q&A']),
    ko: Object.freeze(['Q&A'])
});

const DO_NOT_TRANSLATE_MESSAGES = new Set(REVIEWED_EXACT_MESSAGES);
const REVIEWED_BY_LOCALE = new Map(Object.entries(REVIEWED_IDENTICAL_BY_LOCALE)
    .map(([locale, messages]) => [locale, new Set(messages)]));
const FEATURE_MESSAGE_RE = /^feature_[A-Za-z0-9_]+_(name|desc)$/;

function messageText(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function isFeatureMessageKey(key) {
    return FEATURE_MESSAGE_RE.test(key);
}

// A template made only of placeholders and punctuation ("{enabled}/{total}",
// "{quality} · {size}") has no words to translate, so it reads the same in
// every catalogue.
function isPlaceholderOnlyMessage(message) {
    const text = messageText(message);
    return /\{[^}]+\}/.test(text) && !/\p{L}/u.test(text.replace(/\{[^}]*\}/g, ''));
}

// Without a locale, only the rules that hold in every catalogue apply.
function isIntentionallyIdenticalMessage(message, locale = '') {
    const text = messageText(message);
    return DO_NOT_TRANSLATE_MESSAGES.has(text)
        || isPlaceholderOnlyMessage(text)
        || Boolean(locale && REVIEWED_BY_LOCALE.get(locale)?.has(text));
}

function missingProtectedTerms(sourceMessage, translatedMessage) {
    const source = messageText(sourceMessage);
    const translated = messageText(translatedMessage);
    return DO_NOT_TRANSLATE_TERMS.filter((term) => (
        source === term && translated !== term
    ));
}

module.exports = {
    DO_NOT_TRANSLATE_TERMS,
    REVIEWED_EXACT_MESSAGES,
    REVIEWED_IDENTICAL_BY_LOCALE,
    isFeatureMessageKey,
    isIntentionallyIdenticalMessage,
    isPlaceholderOnlyMessage,
    missingProtectedTerms
};
