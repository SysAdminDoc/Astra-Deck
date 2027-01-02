'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    STORAGE_KEYS,
    SYNC_QUOTA,
    assessSyncEligibility,
    buildAuditPayloads,
    formatReport,
    storageItemBytes
} = require('../scripts/audit-storage-size');

test('storage size audit uses Chrome sync byte accounting', () => {
    const value = { check: '✓', nested: ['Astra', 42] };
    const expected = Buffer.byteLength('sampleKey', 'utf8')
        + Buffer.byteLength(JSON.stringify(value), 'utf8');
    assert.equal(storageItemBytes('sampleKey', value), expected);
});

test('safe-store profile payload fits current storage.sync quotas', () => {
    const { safeStoreProfile } = buildAuditPayloads();
    const assessment = assessSyncEligibility(safeStoreProfile);

    // Channel allowlist mode adds the setting and its safe-sync allowlist
    // entry to the profile snapshot. List feed layout adds its setting and
    // allowlist entry for another 57 bytes. Buffer / preload adds its
    // extension-only toggle and allowlist entry for another 54 bytes.
    // Removing "captions" and "fullscreen" from the hiddenPlayerControls
    // default (closed captions never rendered on a fresh install) trims 24 bytes.
    // Hidden-card filter explanations add the setting and safe-sync allowlist
    // entry for another 93 bytes.
    // Configurable SponsorBlock primary + mirror hosts add 200 bytes across
    // the two bounded URL values and their safe-sync allowlist entries.
    // Live latency catch-up adds a toggle, two bounded controls, and their
    // safe-sync allowlist entries for another 220 bytes.
    // Local low-signal heuristics add three toggles, three bounded controls,
    // and six safe-sync allowlist entries for another 601 bytes.
    // Sponsored-content filtering adds one opt-in toggle and its safe-sync
    // allowlist entry for another 81 bytes in the profile snapshot.
    // Retiring Buffer / Preload drops its toggle, target and their two
    // allowlist entries: -126 bytes.
    // The opt-in look (#52) flips 18 defaults and adds two presets: +15 bytes.
    // Skip AI-Upscaled Tiers adds its toggle and two allowlist copies: +71.
    assert.equal(assessment.totalBytes, 7121);
    assert.equal(assessment.itemCount, 1);
    assert.equal(assessment.largestItem.key, STORAGE_KEYS.settings);
    assert.equal(assessment.largestItem.bytes, 7121);
    assert.ok(assessment.totalBytes < SYNC_QUOTA.totalBytes);
    assert.ok(assessment.largestItem.bytes < SYNC_QUOTA.bytesPerItem);
    assert.equal(assessment.ok, true);
});

test('typical local payload is not storage.sync eligible', () => {
    const { typicalLocal } = buildAuditPayloads();
    const assessment = assessSyncEligibility(typicalLocal);

    // v4.47.0 NF29: adding `transcriptPreferredLanguage: "auto"` to the
    // settings catalogue bumped this baseline by 37 bytes.
    // v4.47.0 NF33: adding `hideVideosSubsLoadHiddenRatio: 0.8` added
    // another 36 bytes.
    // v4.47.0 EI-NEW3: adding `reactionSpammerMinIntervalMs: 500`
    // added another 35 bytes.
    // v4.47.0 NF9: adding `wheelSeek: false` + `wheelSeekStepSec: 5`
    // added another 39 bytes.
    // Dead-channel unsubscribe staging adds `subscriptionUnsubscribeStagingData`
    // to the settings catalogue, adding another 40 bytes.
    // NF1 videoNotes adds `videoNotes` + `videoNotesData`, adding another
    // 39 bytes to the empty settings payload.
    // cleanUiPreset (Compact Clean UI opt-in) adds another 22 bytes.
    // zenMode adds 16 bytes, playlistSearch 23 bytes, classicPlayerChrome 28 bytes.
    // SponsorBlock per-channel profiles add a boolean toggle, local data object,
    // and one safe-sync allowlist entry.
    // Preset profiles (Privacy, Researcher, PowerUser) add 3 booleans.
    // Video flip adds boolean toggle + string mode key.
    // Subscription content-type filter adds 2 booleans.
    // Mono-to-stereo adds 1 boolean.
    // Auto-dismiss content warning adds 1 boolean (default true).
    // Volume boost adds boolean + number level. Audio normalization adds boolean.
    // Remaining-time compact + hide-in-fullscreen add 2 booleans (65 bytes).
    // Auto-exit fullscreen adds 1 boolean (27 bytes).
    // Playback-error auto-recovery adds 1 boolean (30 bytes).
    // Persistent queue toggle + auto-advance add 2 booleans (58 bytes).
    // Shorts speed control + auto-advance add 2 booleans (53 bytes).
    // Scroll-in-fullscreen adds 1 boolean (25 bytes).
    // Watch Later workbench adds 1 boolean (28 bytes).
    // Muted/rewind caption triggers + live-edge speed reset add 3 booleans (80 bytes).
    // v4.49.0 Wave 11 userscript ingestion adds the Guide-element manager (bool +
    // empty array) + 6 CSS-toggle booleans + uiFontSize number (232 bytes).
    // The background-owned AI credential vault removes the 21-byte empty
    // aiSummaryApiKey field from ordinary settings.
    // GitHub-full videoInsights adds a 22-byte false-by-default preference.
    // Search-while-watching adds a 28-byte false-by-default preference.
    // Subscription list/compact view and loaded-only ordering add 3 preferences (96 bytes).
    // v4.49.7 moved the AI summary archive to the top-level
    // ytkit-ai-summaries key (-28 bytes from the settings bag).
    // v4.50.8 descriptive-audio preference adds 31 bytes.
    // v4.51.1 audio sync offset adds 22 bytes.
    // Audio auto-gain + high-pass add 44 bytes to the local settings payload.
    // Client-side mark-as-watched adds 46 bytes to this local fixture.
    // Dual-language subtitles add the master toggle and language selector,
    // adding 60 bytes to the local settings payload.
    // Channel allowlist mode adds 64 bytes to the local settings payload.
    // The separate allowed-channel list adds a bounded 80-channel local
    // fixture alongside the existing blocklist.
    // The Shorts daily limit adds 117 bytes for its limit, action, and ledger.
    // Independent AI surface controls add 69 bytes for three booleans.
    // Notification count and read-state controls add 54 bytes. Comment
    // language and duplicate policies add another 63 bytes.
    // Playlist auto-skip adds 32 bytes for its persisted preference.
    // Parametric EQ adds four bounded preferences for 90 bytes. List feed
    // layout adds one boolean preference for 40 bytes. Buffer / preload adds
    // one extension-only boolean preference for another 38 bytes.
    // Same default trim as above, less the extension-only keys: -23 bytes.
    // Hidden-card filter explanations add another 64 bytes to this local
    // settings payload.
    // The two SponsorBlock host values add 154 bytes to the typical fixture.
    // Photosensitive protection adds 103 bytes for its toggle and two bounded
    // local controls.
    // Live latency catch-up adds 151 bytes to the local settings payload.
    // Force DVR adds one extension-only false-by-default preference (17 bytes).
    // Replay chat density adds one extension-only false-by-default preference
    // (26 bytes).
    // Local low-signal heuristics add 410 bytes to the typical settings payload.
    // The extension-only filter-list URL adds one empty string setting (29 B).
    // Browser-account sync adds one extension-only false-by-default boolean
    // (21 B) while remaining opt-in and local by default.
    // The logarithmic volume curve adds one opt-in false-by-default boolean
    // (26 B) while keeping the persisted volume value logical.
    // Sponsored-content filtering adds another 56 bytes to the local settings
    // fixture.
    // Removing the shipped public Cobalt URL trims 32 bytes from the default
    // settings payload while leaving the opt-in field available.
    // Retiring the unused lowPowerProfileBackup schema placeholder trims a
    // further 29 bytes; the real backup remains in its dedicated local key.
    // The two heatmap toggles plus their cold-rate number add 85 bytes.
    // antiTranslateThumbnails adds a further 32, and the focus-hours
    // schedule map plus its device-local restore ledger add 44.
    // feedPrefilter adds a further 22.
    // antiTranslateChapters adds a further 30.
    // The modeNotices chat-hide entry adds a further 14.
    // The known-breakage feed toggle adds a further 26.
    // transcriptQaLane adds 31 bytes for the explicit local/remote choice.
    // Six DeArrow surface masks add 145 bytes and remain enabled by default.
    // Enabling Watch Feed trims one byte because JSON `true` is shorter than
    // `false`. Enabling fullTitles trims another for the same reason.
    // Retiring the YouTube Music toggle trims another 27 bytes.
    // Block Comment Authors adds 53: its toggle and the empty author list.
    // Action Notices adds 21 for its toggle, off by default.
    // Retiring Buffer / Preload trims 87: its toggle and target.
    // Hide Thumbnail Badges adds 28, and the Made With AI pair 71.
    // Classic Watch Layout adds 64: its toggle and the empty flag list.
    // Hide AI Chapters adds 25 for its toggle, off by default.
    // Views on Their Own Line adds 28 for its toggle, off by default.
    // Retiring DeArrow Voting trims 22: its toggle.
    // Sort by Length adds 25 for its toggle, on by default.
    // The ten DeArrow options ported from upstream add 224.
    // Anti-Translate's empty channel exception list adds 36.
    // The opt-in look (#52) flips 18 defaults and adds two presets: +66 bytes.
    // Restore Deleted Video Titles adds 27 for its toggle, off by default.
    // Stop Shorts Looping, Hide Shorts Shop Stickers, and Hide Recommendation
    // "New" Badges add 89 bytes for their three default-off toggles.
    // Hide Comment GIFs, the Daily Limit Action, Comment Danmaku, Blur Instead
    // of Hide with its keyword list, the banner and backdrop toggles and the
    // release update notice add 188 between them.
    // Skip AI-Upscaled Tiers adds 49 (its default plus its sync-list entry).
    // Keep Creator Caption Styles adds 33 for its default-on toggle.
    // Turn Off YouTube's Keys adds 47 for its toggle and its empty list.
    // Selectable Second Subtitles and Caption Study Mode add 56 for two toggles.
    // Study Cards and its stills toggle add 56 more.
    // Chat Highlight Rules and Members Only Chat add 48.
    // Black Screen Before a Reminder adds 27 for its toggle.
    // Highlight Sound Cues adds 84 for its three toggles.
    // Weekly Watch Limit and Lock My Limits add 96 with the week total and the lock record.
    // The two "ends at" switches add 59.
    // Keep First Titles and Thumbnails adds 28.
    // Summaries in the Group Digest and its cap add 69.
    // Remember Watched Titles adds 27.
    // Sum Up the Comments adds 25.
    // Describe the Paused Frame adds 28.
    // Look Up Caption Words adds 26.
    // Local Playlists adds 23.
    // Lighter Live Chat adds 22.
    // Keep Deleted Chat Messages, Shade Alternate Chat Rows and Super Chat Bar add 75.
    // Tab Bar Position adds 33.
    assert.equal(assessment.totalBytes, 189126);
    assert.equal(assessment.ok, false);
    assert.equal(assessment.totalOk, false);
    assert.equal(assessment.perItemOk, false);
    assert.deepEqual(
        assessment.overSyncItemLimit.map((item) => item.key),
        [
            STORAGE_KEYS.deArrowCache,
            STORAGE_KEYS.sponsorBlockCache,
            STORAGE_KEYS.watchProgress,
            STORAGE_KEYS.settings,
            STORAGE_KEYS.resumePositions,
            STORAGE_KEYS.bookmarks
        ]
    );
});

test('storage audit report handles arbitrary --file payloads without the built-in decision inputs', () => {
    const report = formatReport({ filePayload: { [STORAGE_KEYS.settings]: { theme: 'dark' } } });

    assert.match(report, /Astra Deck storage size audit/);
    assert.match(report, /filePayload: \d+ B across 1 items/);
    assert.doesNotMatch(report, /Decision:/);
});

test('storage audit report records the sync decision', () => {
    const report = formatReport(buildAuditPayloads());

    assert.match(report, /Safe-store profile sync candidate: viable \(7\.\d KB/);
    assert.match(report, /Full UI preferences payload: not viable for sync \(17\.\d KB/);
    assert.match(report, /Whole chrome\.storage\.local payload: not viable for sync \(18[0-9]\.\d KB/);
    assert.match(report, /Keep histories, caches, diagnostics, watch progress, and downloaded-state data local-only/);
});
