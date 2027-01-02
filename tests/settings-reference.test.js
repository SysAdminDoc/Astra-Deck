'use strict';

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

const schema = require('../extension/core/settings-schema');
const {
    BEGIN_MARKER,
    END_MARKER,
    collectReferenceEntries,
    renderEntry,
    renderSettingsReference,
    replaceReference
} = require('../scripts/generate-settings-reference');
const { SHORTS_SETTING_KEYS } = require('../extension/core/settings-visual-system');

const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');

test('settings reference covers every user-facing schema entry with audited purpose copy', () => {
    const entries = collectReferenceEntries();
    const expectedKeys = schema.SETTINGS_SCHEMA.filter((entry) => !entry.internal).map((entry) => entry.key);
    // 483 since Hide Thumbnail Badges joined the Content group.
    // 485 since Made With AI Label and Look Up AI Labels joined it.
    // 487 since Classic Watch Layout and Extra Layout Flags joined Watch.
    // 488 since Hide AI Chapters joined it, 489 with Views on Their Own Line.
    // 488 again since DeArrow Voting was retired, 489 with Covers Without a Submission.
    // 490 since Sort by Length joined Home / Subscriptions.
    // 500 with the ten DeArrow options ported from upstream.
    // 501 with Anti-Translate's Keep Translated Titles For.
    // 503 with the Astra Look and Classic YouTube presets.
    // 504 with Restore Deleted Video Titles.
    // 506 with Stop Shorts Looping and Hide Shorts Shop Stickers.
    // 507 with Hide Recommendation "New" Badges, 508 with Comment Draft, 509 with Hide Home Feed,
    // 510 with Hide "Most Relevant" in Subscriptions,
    // 511 with Hide Seek Chip, 512 with Keep Time While Seeking,
    // 513 with Title Font,
    // 514 with Hide Videos You Pass Over, 515 with Visits Before Hiding,
    // 516 with Hide Shorts on Home, 517 with Hide Shorts in Subscriptions, 518 with Hide Shorts in Search, 519 with Hide Shorts Beside Videos, 520 with Hide Shorts on Channel Pages,
    // 521 with Play Segments You Rewind Into, 522 with Resume a Moment Early,
    // 523 with Classic Sidebar, 524 with Sidebar Channels A to Z,
    // 525 with Profile Switch in the Top Bar,
    // 526 with Dim YouTube Before a Reminder,
    // 527 with Skip Auto-Generated Captions, 528 with Caption Timing,
    // 529 with the channel watermark switch,
    // 530 with pitch that follows speed,
    // 531 with Hide Subscribed Channels on Home,
    // 532 with Play All on Channel Tabs,
    // 533 with Comment Timestamps on the Progress Bar,
    // 534 with Open Streams on Live Chat,
    // 536 with Vocal Remover and Speed Through Silence,
    // 537 with Hide Shorts Remix,
    // 539 with the ZIP update notice,
    // 540 with Hide Comment GIFs and Images,
    // 541 with Daily Limit Action,
    // 543 with Comment Danmaku and its opacity,
    // 544 with Blur Instead of Hide,
    // 545 with Hide Channel Banner and Backdrop,
    // 547 with Keep Creator Caption Styles,
    // 549 with Turn Off YouTube's Keys and its list,
    // 551 with Selectable Second Subtitles and Caption Study Mode,
    // 553 with Study Cards and its stills,
    // 555 with Chat Highlight Rules and Members Only Chat,
    // 556 with Black Screen Before a Reminder,
    // 559 with Highlight Sound Cues and its two kinds,
    // 562 with Weekly Watch Limit, Lock My Limits and the week's total,
    // 564 with the two "ends at" switches,
    // 565 with Keep First Titles and Thumbnails,
    // 567 with Summaries in the Group Digest and its cap, 570 with summary length, format and focus, 571 with Skip Ranges of Your Own, 572 with Remember Watched Titles, 573 with Sum Up the Comments, 574 with Describe the Paused Frame, 575 with Look Up Caption Words, 576 with Local Playlists, 577 with Lighter Live Chat, 580 with the three live chat extras, 581 with Tab Bar Position.
    assert.equal(entries.length, 581);
    assert.deepEqual(entries.map((entry) => entry.key), expectedKeys);
    for (const entry of entries) {
        assert.ok(entry.title.length >= 2, `${entry.key} needs a readable title`);
        assert.ok(entry.purpose.length >= 12, `${entry.key} needs a specific purpose`);
        assert.ok(['runtime', 'schema', 'override'].includes(entry.purposeSource),
            `${entry.key} must identify its purpose-copy source`);
    }
});

test('README generated reference is current and anchors every setting exactly once', () => {
    const entries = collectReferenceEntries();
    const block = renderSettingsReference(entries);
    assert.equal(block.startsWith(BEGIN_MARKER), true);
    assert.equal(block.endsWith(END_MARKER), true);
    assert.equal(replaceReference(readme, block), readme,
        'README settings reference is stale; run npm run generate:settings-reference');
    for (const entry of entries) {
        const anchor = `id="setting-${entry.key}"`;
        assert.equal(readme.split(anchor).length - 1, 1,
            `${entry.key} must have exactly one knowledgebase anchor`);
    }
});

test('README reference groups every canonical category in schema order', () => {
    let previous = -1;
    for (const category of schema.CATEGORIES) {
        const firstEntry = schema.SETTINGS_SCHEMA.find((entry) => entry.category === category && !entry.internal);
        assert.ok(firstEntry, `${category} needs at least one user-facing setting`);
        const index = readme.indexOf(`id="setting-${firstEntry.key}"`);
        assert.ok(index > previous, `${category} must follow canonical schema category order`);
        previous = index;
    }
});

test('README reference collects every Shorts setting in one named section', () => {
    const block = renderSettingsReference(collectReferenceEntries());
    const start = block.indexOf('<details data-settings-section="shorts-controls">');
    const end = block.indexOf('</details>', start);
    assert.ok(start > -1 && end > start, 'the generated reference needs a named Shorts section');
    const shortsSection = block.slice(start, end);
    assert.match(shortsSection, /<strong>Shorts controls<\/strong>: 17 settings/);
    for (const key of SHORTS_SETTING_KEYS) {
        assert.match(shortsSection, new RegExp(`id="setting-${key}"`),
            `${key} must be inside the Shorts controls section`);
        assert.equal(block.split(`id="setting-${key}"`).length - 1, 1,
            `${key} must not remain duplicated under its schema category`);
    }
});

test('a pipe anywhere in an entry is escaped, not just in the purpose column', () => {
    // Latent when this was written: no shipped value contains a pipe. It stays
    // latent only by luck, and the --check gate cannot catch it — the generator
    // and README would agree on the same truncated table.
    const entry = {
        key: 'pipeFixture',
        title: 'Title | with pipe',
        purpose: 'Purpose | with pipe',
        category: 'general',
        type: 'string',
        defaultValue: 'a|b',
        knownValues: ['left|right', 'plain'],
        risk: 'safe',
        profile: 'both',
        scope: 'global',
        vehicle: 'both',
        immediateApply: true,
        destroyRequired: false,
        internal: false,
        since: '4.72.0'
    };

    const row = renderEntry(entry);
    const cells = row.split(/(?<!\\)\|/).slice(1, -1);
    assert.equal(cells.length, 4,
        `a pipe in any cell must not split the row into extra columns, got ${cells.length}`);
    assert.match(row, /Title \\\| with pipe/, 'the title pipe must be escaped');
    assert.match(row, /Purpose \\\| with pipe/, 'the purpose pipe must be escaped');
    assert.doesNotMatch(row.replace(/\\\|/g, ''), /a\|b|left\|right/,
        'no unescaped pipe may survive from a default or an enum value');
});
