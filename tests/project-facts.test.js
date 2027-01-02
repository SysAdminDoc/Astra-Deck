'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    BEGIN_MARKER,
    END_MARKER,
    collectProjectFacts,
    renderProjectFactsBlock,
    validateDocument
} = require('../scripts/project-facts');

test('project facts are collected from the shipped source surfaces', () => {
    const facts = collectProjectFacts();

    assert.equal(facts.version, '4.135.0');
    assert.equal(facts.nodeFloor, '>=24');
    assert.deepEqual(facts.firefoxFloor, 'Firefox 153+');
    assert.equal(facts.locales.length, 11);
    // Buffer / Preload retired its toggle and slider (489 → 487, 305 → 303 ids).
    // Hide Thumbnail Badges added one toggle (488), the Made With AI pair two (490),
    // Classic Watch Layout and its flag list two (492), Hide AI Chapters one (493),
    // Views on Their Own Line one (494). Retiring DeArrow Voting leaves 493,
    // and Covers Without a Submission makes it 494. Sort by Length makes it 495.
    // The ten DeArrow options ported from upstream make it 505, and the
    // Anti-Translate channel exception list 506, the two look presets 508,
    // and Restore Deleted Video Titles 509, Stop Shorts Looping + Hide Shorts
    // Shop Stickers 511, Hide Recommendation "New" Badges 512, Comment Draft 513, Hide Home Feed 514,
    // and Hide "Most Relevant" in Subscriptions 515,
    // Hide Seek Chip 516, Keep Time While Seeking 517,
    // Title Font 518,
    // Hide Videos You Pass Over 519, Visits Before Hiding 520,
    // Hide Shorts on Home 521, Hide Shorts in Subscriptions 522, Hide Shorts in Search 523, Hide Shorts Beside Videos 524, Hide Shorts on Channel Pages 525,
    // Play Segments You Rewind Into 526, Resume a Moment Early 527,
    // Classic Sidebar 528, Sidebar Channels A to Z 529,
    // Profile Switch in the Top Bar 530, the pair it shows 531,
    // Dim YouTube Before a Reminder 532,
    // Skip Auto-Generated Captions 533, Caption Timing 534,
    // the channel watermark switch 535,
    // pitch that follows speed 536,
    // Hide Subscribed Channels on Home 537,
    // Play All on Channel Tabs 538,
    // Comment Timestamps on the Progress Bar 539, Open Streams on Live Chat 540,
    // Vocal Remover 541, Speed Through Silence 542, Hide Shorts Remix 543,
    // Update Notice for ZIP Installs 544, Hide Comment GIFs and Images 545,
    // Daily Limit Action 546, Comment Danmaku and its opacity 548,
    // Blur Instead of Hide 549, Hide Channel Banner and Backdrop 550,
    // Skip AI-Upscaled Tiers 552, Keep Creator Caption Styles 553,
    // Turn Off YouTube's Keys and its list 555, Selectable Second
    // Subtitles and Caption Study Mode 557, Study Cards and its stills 559,
    // Chat Highlight Rules and Members Only Chat 561,
    // Black Screen Before a Reminder 562, Highlight Sound Cues and its
    // two kinds 565, Weekly Watch Limit, Lock My Limits and their two
    // records 569, the two "ends at" switches 571, Keep First Titles
    // and Thumbnails 572, Summaries in the Group Digest and its cap 574, summary length, format and focus 577, Skip Ranges of Your Own 578, Remember Watched Titles 579, Sum Up the Comments 580, Describe the Paused Frame 581, Look Up Caption Words 582, Local Playlists 583, Lighter Live Chat 584, the three live chat extras 587, Tab Bar Position 588.
    assert.equal(facts.schemaEntries, 588);
    assert.equal(facts.schemaCategories, 18);
    // The runtime graph includes the semantic zero-ad fallback beside the
    // selector-backed document-start shell layer. core/feed-prefilter.js is
    // also counted because the normal-page runtime loads its isolated module.
    // Block Comment Authors adds one module that declares two feature ids, and
    // so does Classic Watch Layout. Hide AI Chapters adds one module (125, 33),
    // and so does Sort by Length (126, 34). Anti-Translate adds its module and
    // the original-title lookup in core/ (128, 35), and the look presets one
    // module (129, 36), Restore Deleted Video Titles one (130, 37), and
    // shorts-controls one (131, 38), watch-later one (132, 39),
    // local-summary one (133, 40), comment-draft one (134, 41),
    // channel-intro-outro one (135, 42) and the home-feed one (136, 43). Watch
    // Page Restyle, the transcript sidebar, the reaction sender and the study
    // export moved out of ytkit.js into their own four, and the check for other installed copies is one more (141, 48).
    // The one that counts passed-over videos makes 142, 49, sidebar-order 143, 50,
    // profile-switch 144, 51, caption-timing 145, 52, followed-channels 146, 53,
    // channel-play-all 147, 54, and the on-demand foreign settings importer
    // 148, 55, and Comment Danmaku 149, 56. The shared Innertube signer
    // (core/innertube-session.js) makes 150, and auto-max-quality 151, 57,
    // youtube-keys 152, 58, study-cards 153, 59, and the chat rules core
    // (core/chat-rules.js) 154 with chat-filter 155, 60, watched-titles 156, 61, comment-summary 157, 62, frame-describe 158, 63, caption-words 159, 64, local-playlists 160, 65, watch-page-tabs 161, 66.
    assert.equal(facts.runtimeModules, 161);
    assert.equal(facts.featureModules.length, 66);
    // The Made With AI pair adds two (305), Classic Watch Layout two more (307),
    // Hide AI Chapters one (308). Retiring DeArrow Voting leaves 307, and
    // Sort by Length makes it 308, the channel exception list 309, and the two
    // look presets 311, Restore Deleted Video Titles 312, shorts-controls 314,
    // Comment Draft 315, Hide Home Feed 316, and the 13 rows for settings
    // only the popup used to show 329, Title Font 330,
    // and Hide Videos You Pass Over with its Visits Before Hiding 332,
    // the five places under Remove Shorts 337, the two sidebar switches 339,
    // the profile switch 340, the dimming before a reminder 341,
    // skipping auto-generated captions 342, caption timing 343, and the
    // audio language list 344, pitch that follows speed 345, subscribed
    // channels off Home 346, Play All on channel tabs 347, and comment
    // timestamps on the progress bar 348, Open Streams on Live Chat 349,
    // Vocal Remover 350 and Speed Through Silence 351, Load Subtitle File 352,
    // Daily Limit Action 353, Comment Danmaku and its opacity 355,
    // Skip AI-Upscaled Tiers 356, Keep Creator Caption Styles 357,
    // Turn Off YouTube's Keys 358 (its key rows build their ids at runtime),
    // Selectable Second Subtitles and Caption Study Mode 360, Study Cards
    // and its stills 362, Chat Highlight Rules and Members Only Chat 364,
    // Black Screen Before a Reminder 365, Highlight Sound Cues and its
    // two kinds 368, Weekly Watch Limit and Lock My Limits 370, Keep First
    // Titles and Thumbnails 371, Remember Watched Titles 372, Sum Up the Comments 373, Describe the Paused Frame 374, Look Up Caption Words 375, Local Playlists 376, Lighter Live Chat 377, the three live chat extras 380, Tab Bar Position 381.
    assert.equal(facts.featureIds.length, 381);
    assert.equal(facts.selectorPackFiles.length, 33);
    assert.equal(facts.selectorSurfaces.length, 35);
    assert.deepEqual(facts.selectorAliases, ['channelProfile', 'masthead']);
    assert.deepEqual(facts.buildProfiles, ['store-safe', 'chromium-store', 'github-full']);
    // 6 since the user-configured filter-list origin pattern is github-full only,
    // 7 with Filmot's API.
    assert.equal(facts.fullOnlyOrigins.length, 7);
    assert.equal(facts.colorThemes.length, 7);
    assert.deepEqual(facts.themeControls, ['oledTheme', 'denseMode', 'tokenThemeBridge']);
    assert.match(facts.compatibility.music, /YouTube Music excluded/);
    assert.match(facts.compatibility.embed, /bounded \/embed/);
});

test('project-facts validation rejects missing and stale rendered blocks', () => {
    const facts = collectProjectFacts();
    const block = renderProjectFactsBlock(facts);

    assert.deepEqual(validateDocument(`intro\n${block}\n`, facts), []);
    assert.match(
        validateDocument(`intro\n${block.replace('`588` entries', '`511` entries')}\n`, facts)[0],
        /stale/
    );
    assert.match(validateDocument('intro\n', facts)[0], /exactly one/);
    assert.equal(block.startsWith(BEGIN_MARKER), true);
    assert.equal(block.endsWith(END_MARKER), true);
});
