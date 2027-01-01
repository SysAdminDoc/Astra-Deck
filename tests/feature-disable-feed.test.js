'use strict';

// The remote broken-feature disable feed.
//
// The security property under test is one-directional: a feed row can stop a
// feature activating and it can do nothing else. Most of this file is the
// hostile-row battery that proves it, because the parser is the only thing
// standing between an editable file on GitHub and every install's runtime.
//
// The consumer half matters just as much and is asserted at the bottom against
// the real ytkit.js source: the gate has to sit AFTER the user's own setting
// in shouldFeatureBeActive, and nothing may write appState.settings from the
// feed path.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..');

function loadFeed() {
    const modulePath = path.join(REPO_ROOT, 'extension', 'core', 'feature-disable-feed.js');
    delete require.cache[require.resolve(modulePath)];
    const previous = globalThis.YTKitCore;
    globalThis.YTKitCore = {};
    try {
        return require(modulePath);
    } finally {
        globalThis.YTKitCore = previous;
    }
}

const KNOWN = new Set(['returnDislike', 'sponsorblock', 'dearrow', 'stickyVideo']);

function parse(text, overrides = {}) {
    const feed = loadFeed();
    return feed.parseFeatureDisableFeed(text, {
        version: '4.84.0',
        knownIds: KNOWN,
        ...overrides
    });
}

test('a well-formed row disables exactly the feature it names', () => {
    const result = parse([
        'feature,issue,broken-from,fixed-in',
        'returnDislike,412,4.80.0,'
    ].join('\n'));

    assert.deepEqual([...result.disabled], ['returnDislike']);
    assert.equal(result.entries.length, 1);
    assert.equal(result.entries[0].issue, 412);
    assert.equal(result.entries[0].issueUrl, 'https://github.com/SysAdminDoc/Astra-Deck/issues/412');
    assert.deepEqual(result.rejected, []);
});

test('the parser has no shape that can enable, set, or change anything', () => {
    const result = parse('returnDislike,412,4.80.0,');
    // The whole output surface: a Set, a frozen entry list, and rejections.
    assert.deepEqual(Object.keys(result).sort(), ['disabled', 'entries', 'rejected']);
    assert.ok(result.disabled instanceof Set);
    const entry = result.entries[0];
    assert.ok(Object.isFrozen(entry));
    assert.deepEqual(Object.keys(entry).sort(),
        ['brokenFrom', 'featureId', 'fixedIn', 'issue', 'issueUrl']);
    // Nothing that could be read as a value to write, a target to enable, or
    // copy to render.
    for (const forbidden of ['enabled', 'enable', 'value', 'settings', 'message', 'html', 'url', 'script']) {
        assert.equal(Object.prototype.hasOwnProperty.call(entry, forbidden), false,
            `entry must not carry a "${forbidden}" field`);
    }
});

test('hostile rows are rejected one at a time and never poison the file', () => {
    const hostile = [
        // Naming a setting the schema does not ship.
        'aiSummaryApiKey,1,4.0.0,',
        'notAFeature,1,4.0.0,',
        // Prototype pollution attempts through the feature column.
        '__proto__,1,4.0.0,',
        'constructor,1,4.0.0,',
        // Injection attempts through the columns that reach the UI.
        'returnDislike,<script>alert(1)</script>,4.0.0,',
        'returnDislike,https://evil.example/steal,4.0.0,',
        'dearrow,0,4.0.0,',
        'dearrow,-5,4.0.0,',
        'dearrow,1e9,4.0.0,',
        // Version columns that would widen a row to everything.
        'sponsorblock,1,,',
        'sponsorblock,1,*,',
        'sponsorblock,1,0.0.0,999999999.0.0',
        'sponsorblock,1,4.90.0,4.80.0',
        // Structural attacks.
        'returnDislike,1,4.0.0,,extra',
        'returnDislike,1,4.0.0',
        '"returnDislike",1,4.0.0,',
        'returnDislike,1,4.0.0, ; DROP TABLE'
    ].join('\n');

    const result = parse(hostile);
    assert.deepEqual([...result.disabled], [], 'no hostile row may disable anything');
    assert.equal(result.entries.length, 0);
    assert.equal(result.rejected.length, 17);
    // A rejected row must not have reached the output object under any name.
    assert.equal(Object.prototype.hasOwnProperty.call(result.disabled, '__proto__'), false);
    assert.equal(({}).polluted, undefined);
});

test('a hostile row does not stop the valid rows around it being read', () => {
    const result = parse([
        'notAFeature,1,4.0.0,',
        'returnDislike,412,4.80.0,',
        '"quoted",2,4.0.0,',
        'dearrow,413,4.84.0,4.90.0'
    ].join('\n'));

    assert.deepEqual([...result.disabled].sort(), ['dearrow', 'returnDislike']);
    assert.equal(result.rejected.length, 2);
});

test('a row outside the running version range does not apply', () => {
    // Already fixed in the running build.
    assert.deepEqual([...parse('returnDislike,1,4.70.0,4.84.0').disabled], []);
    // Not broken yet in the running build.
    assert.deepEqual([...parse('returnDislike,1,4.90.0,').disabled], []);
    // fixed-in is exclusive, broken-from is inclusive.
    assert.deepEqual([...parse('returnDislike,1,4.84.0,4.85.0').disabled], ['returnDislike']);
    assert.deepEqual([...parse('returnDislike,1,4.84.0,4.84.0').disabled], []);
});

test('an unparseable running version disables nothing at all', () => {
    const result = parse('returnDislike,1,4.0.0,', { version: 'not-a-version' });
    assert.deepEqual([...result.disabled], []);
    assert.equal(result.rejected[0].reason, 'unknown-running-version');
});

test('feed IDs resolve through the same alias table stored settings use', () => {
    const result = parse('legacyDislikeKey,1,4.0.0,', {
        resolveId: (id) => (id === 'legacyDislikeKey' ? 'returnDislike' : id)
    });
    assert.deepEqual([...result.disabled], ['returnDislike']);
});

test('an oversized feed is discarded whole rather than read in part', () => {
    const feed = loadFeed();
    const body = 'returnDislike,1,4.0.0,\n' + 'x'.repeat(feed.FEATURE_DISABLE_FEED_MAX_BYTES);
    const result = parse(body);
    assert.deepEqual([...result.disabled], []);
    assert.equal(result.rejected[0].reason, 'feed-too-large');
});

test('the row cap stops reading rather than truncating silently', () => {
    const rows = Array.from({ length: 250 }, () => 'returnDislike,1,4.0.0,');
    const result = parse(rows.join('\n'));
    assert.ok(result.rejected.some((row) => row.reason === 'too-many-rows'));
});

test('a duplicated feature keeps the first row and reports the rest', () => {
    const result = parse([
        'returnDislike,412,4.80.0,',
        'returnDislike,999,4.80.0,'
    ].join('\n'));
    assert.equal(result.entries.length, 1);
    assert.equal(result.entries[0].issue, 412);
    assert.equal(result.rejected[0].reason, 'duplicate-feature-id');
});

test('comments and blank lines are ignored', () => {
    const result = parse([
        '# broken by the 2026-08-13 watch-page change',
        '',
        '   ',
        'returnDislike,412,4.80.0,'
    ].join('\n'));
    assert.deepEqual([...result.disabled], ['returnDislike']);
    assert.deepEqual(result.rejected, []);
});

test('cache freshness distinguishes usable, refreshable, and expired', () => {
    const feed = loadFeed();
    const now = 1_000_000_000_000;
    const classify = feed.classifyFeatureDisableFeedCache;
    assert.equal(classify(now - 60_000, now), 'fresh');
    assert.equal(classify(now - feed.FEATURE_DISABLE_FEED_MAX_AGE_MS - 1, now), 'stale');
    assert.equal(classify(now - feed.FEATURE_DISABLE_FEED_STALE_MS - 1, now), 'expired');
    assert.equal(classify(0, now), 'expired');
    assert.equal(classify(NaN, now), 'expired');
    // A cache stamped ahead of now is a clock change, not a fresh read.
    assert.equal(classify(now + 60_000, now), 'expired');
});

test('the runtime gate sits after the user setting and never writes settings', () => {
    const source = fs.readFileSync(path.join(REPO_ROOT, 'extension', 'ytkit.js'), 'utf8');

    const sliceFunction = (name) => {
        const start = source.indexOf(name);
        assert.ok(start > -1, name + ' must be findable');
        const end = source.indexOf('\n    }', start);
        assert.ok(end > start, name + ' must have a findable end');
        return source.slice(start, end);
    };

    const body = sliceFunction('function shouldFeatureBeActive(');
    const settingsCheck = body.indexOf('isFeatureEnabledInSettings');
    const noticeCheck = body.indexOf('getFeatureDisableNotice');
    assert.ok(settingsCheck > -1 && noticeCheck > -1);
    assert.ok(noticeCheck > settingsCheck,
        'the feed must only ever be consulted after the user\'s own setting');

    const refresh = sliceFunction('async function refreshFeatureDisableNotices(');
    assert.equal(/appState\.settings\s*\[/.test(refresh), false,
        'the feed path must never write into appState.settings');
    assert.equal(/settingsManager\.save/.test(refresh), false,
        'the feed path must never persist a setting');
});

test('the feed is fetched through its own message, not the general fetch proxy', () => {
    const background = fs.readFileSync(path.join(REPO_ROOT, 'extension', 'background.js'), 'utf8');
    assert.ok(background.includes("msg.type === 'YTKIT_FETCH_FEATURE_DISABLE_FEED'"));
    // The URL is a fixed literal the caller cannot influence.
    assert.ok(/const FEATURE_DISABLE_FEED_URL = 'https:\/\/raw\.githubusercontent\.com\//.test(background));
    const handler = background.slice(background.indexOf('function fetchFeatureDisableFeed'));
    assert.ok(handler.includes("credentials: 'omit'"));
    assert.ok(handler.includes("redirect: 'error'"));
    assert.ok(handler.includes('readTextBounded'));
});

// ── Regressions found by adversarial review of the shipping commit ──

test('a feature broken twice gets disabled by its second row', () => {
    // The expected shape for a DOM-coupled feature YouTube breaks more than
    // once: one closed range for the first outage, one open range for the
    // current one. Claiming the ID on the closed row made the open row read as
    // a duplicate, so the kill switch silently failed to fire.
    const result = parse([
        'returnDislike,412,4.70.0,4.75.0',
        'returnDislike,415,4.83.0,'
    ].join('\n'));

    assert.deepEqual([...result.disabled], ['returnDislike']);
    assert.equal(result.entries[0].issue, 415);
    assert.deepEqual(result.rejected, []);
});

test('a duplicate is still rejected when both rows apply', () => {
    const result = parse([
        'returnDislike,412,4.80.0,',
        'returnDislike,415,4.82.0,'
    ].join('\n'));
    assert.equal(result.entries.length, 1);
    assert.equal(result.entries[0].issue, 412, 'the first applicable row wins');
    assert.equal(result.rejected[0].reason, 'duplicate-feature-id');
});

test('a four-part or prerelease build version does not switch the feed off', () => {
    // The running version is the one input whose rejection disables the whole
    // mechanism, and Chrome accepts four-part versions.
    for (const version of ['4.84.0', '4.84.0.1', '4.84.0-rc1', '4.84.0+build7']) {
        const result = parse('returnDislike,1,4.80.0,', { version });
        assert.deepEqual([...result.disabled], ['returnDislike'], `version ${version}`);
    }
    // Something genuinely unorderable is still a refusal rather than a guess.
    assert.equal(parse('returnDislike,1,4.80.0,', { version: '4.84' }).rejected[0].reason,
        'unknown-running-version');
});

test('the page keeps no second cache under the worker\'s storage key', () => {
    const source = fs.readFileSync(path.join(REPO_ROOT, 'extension', 'ytkit.js'), 'utf8');
    const background = fs.readFileSync(path.join(REPO_ROOT, 'extension', 'background.js'), 'utf8');
    const cacheKey = /FEATURE_DISABLE_FEED_CACHE_KEY = '([^']+)'/.exec(background);
    assert.ok(cacheKey, 'the worker must name its cache key');
    // The page wrote a bare string over the worker's {text, cachedAt} record
    // under this key, which the worker then read as a miss — turning one fetch
    // per six hours into one fetch per pageview.
    assert.equal(source.includes(cacheKey[1]), false,
        'extension/ytkit.js must not touch the worker-owned feed cache key');
});

test('a fetch that returns without awaiting cannot strand the in-flight flag', () => {
    const background = fs.readFileSync(path.join(REPO_ROOT, 'extension', 'background.js'), 'utf8');
    const fn = background.slice(background.indexOf('function fetchFeatureDisableFeed'));
    // Comments describe the bug this guards against, so strip them before
    // matching or the description reads as the defect.
    const body = fn.slice(0, fn.indexOf('\n}')).replace(/\/\/[^\n]*/g, '');
    // Written as `flag = (async () => { ... finally { flag = null } })()` the
    // body runs before the assignment, so a synchronous return clears a flag
    // that is then set to an already-resolved promise and never cleared again.
    assert.equal(/_featureDisableFeedInflight\s*=\s*\(async/.test(body), false,
        'the in-flight promise must be assigned before anything can clear it');
    const assignAt = body.indexOf('_featureDisableFeedInflight = run;');
    const clearAt = body.indexOf('run.then(clear, clear)');
    assert.ok(assignAt > -1 && clearAt > assignAt,
        'the clear must be attached after the assignment');
});

// --- Signed envelope -----------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const ENVELOPE = { sequence: 4, issuedAt: Date.parse('2026-10-01T00:00:00Z'), expiresAt: Date.parse('2026-11-30T00:00:00Z') };

test('a stamped envelope reads back exactly and leaves the body alone', () => {
    const feed = loadFeed();
    const body = '# comment\nfeature,issue,broken-from,fixed-in\nreturnDislike,412,4.80.0,\n';
    const text = feed.stampFeedEnvelope(body, ENVELOPE);
    assert.equal(text.split('\n')[0], '# astra-feed: sequence=4 issued=2026-10-01T00:00:00Z expires=2026-11-30T00:00:00Z');
    assert.deepEqual(feed.readFeedEnvelope(text), ENVELOPE);
    assert.equal(feed.stampFeedEnvelope(text, { ...ENVELOPE, sequence: 5 }).split('\n').length,
        text.split('\n').length, 're-stamping replaces the line rather than adding a second one');
    assert.equal(parse(text).disabled.size, 1, 'the envelope is a comment to the row parser');
});

test('an envelope that is not the first line, repeated, or out of bounds is not an envelope', () => {
    const feed = loadFeed();
    const line = feed.stampFeedEnvelope('', ENVELOPE).split('\n')[0];
    assert.equal(feed.readFeedEnvelope(`# comment\n${line}\n`), null, 'only the first line counts');
    assert.equal(feed.readFeedEnvelope(`${line}\n${line}\n`), null, 'a second envelope line is refused');
    assert.equal(feed.readFeedEnvelope(line.replace('sequence=4', 'sequence=0')), null, 'sequence starts at 1');
    assert.equal(feed.readFeedEnvelope(line.replace('2026-11-30', '2026-02-31')), null, 'a date that rolls over');
    assert.equal(feed.readFeedEnvelope(line.replace('2026-11-30', '2026-09-30')), null, 'expiry before issue');
    assert.equal(feed.readFeedEnvelope(line.replace('2026-11-30', '2027-01-30')), null, 'longer than 90 days');
    assert.equal(feed.readFeedEnvelope('feature,issue,broken-from,fixed-in\n'), null);
});

test('re-stamping a feed saved with a byte-order mark leaves one envelope', () => {
    const feed = loadFeed();
    const signed = feed.stampFeedEnvelope('feature,issue,broken-from,fixed-in\n', ENVELOPE);
    const restamped = feed.stampFeedEnvelope(String.fromCharCode(0xFEFF) + signed, { ...ENVELOPE, sequence: 5 });
    assert.equal(feed.readFeedEnvelope(restamped)?.sequence, 5);
    assert.equal(restamped.charCodeAt(0), '#'.charCodeAt(0));
});

test('envelope checks cover expiry and a bounded clock skew', () => {
    const feed = loadFeed();
    assert.equal(feed.checkFeedEnvelope(null, ENVELOPE.issuedAt), 'missing-envelope');
    assert.equal(feed.checkFeedEnvelope(ENVELOPE, ENVELOPE.issuedAt + DAY_MS), null);
    assert.equal(feed.checkFeedEnvelope(ENVELOPE, ENVELOPE.expiresAt), 'expired', 'the expiry instant is already expired');
    assert.equal(feed.checkFeedEnvelope(ENVELOPE, ENVELOPE.issuedAt - DAY_MS + 1000), null, 'inside the skew allowance');
    assert.equal(feed.checkFeedEnvelope(ENVELOPE, ENVELOPE.issuedAt - 2 * DAY_MS), 'issued-in-future');
});

// --- Latest-release line (ZIP update notice) ------------------------------

test('the latest-release line rides under the envelope without changing what the feed pauses', () => {
    const feed = loadFeed();
    const body = feed.stampFeedEnvelope('# comment\nfeature,issue,broken-from,fixed-in\nreturnDislike,412,4.80.0,\n', ENVELOPE);
    const stamped = feed.stampFeedLatestVersion(body, '4.118.0');
    assert.equal(stamped.split('\n')[1], '# astra-latest: 4.118.0');
    assert.deepEqual(feed.readFeedEnvelope(stamped), ENVELOPE, 'the anchored envelope line older builds read is untouched');
    assert.deepEqual([...parse(stamped).disabled], [...parse(body).disabled]);
    assert.equal(parse(stamped).rejected.length, 0, 'older builds read the line as a comment');
    assert.equal(feed.stampFeedLatestVersion(stamped, '4.119.0').split('\n').filter((line) => line.startsWith('# astra-latest:')).length, 1,
        're-stamping replaces the line');
    assert.throws(() => feed.stampFeedLatestVersion(body, 'v4.118'), /release version/);
});

test('the update notice names a release only when it is newer than the running build', () => {
    const feed = loadFeed();
    const text = (latest) => `# astra-feed: sequence=4 issued=2026-10-01T00:00:00Z expires=2026-11-30T00:00:00Z\n${latest}\nfeature,issue,broken-from,fixed-in\n`;
    assert.equal(feed.newerReleaseVersion(text('# astra-latest: 4.118.0'), '4.117.0'), '4.118.0', 'older build');
    assert.equal(feed.newerReleaseVersion(text('# astra-latest: 4.118.0'), '4.118.0'), null, 'equal build');
    assert.equal(feed.newerReleaseVersion(text('# astra-latest: 4.118.0'), '4.119.2'), null, 'newer build');
    assert.equal(feed.newerReleaseVersion(text('# astra-latest: 4.118.0'), '4.117.9.1'), '4.118.0', 'four-part running version');
    for (const malformed of ['# astra-latest: 4.118', '# astra-latest: v4.118.0', '# astra-latest: 4.118.0-beta', '# astra-latest:4.118.0']) {
        assert.equal(feed.newerReleaseVersion(text(malformed), '1.0.0'), null, malformed);
    }
    assert.equal(feed.newerReleaseVersion(text('# just a comment'), '1.0.0'), null, 'a feed without the line');
    assert.equal(feed.newerReleaseVersion(null, '1.0.0'), null);
    assert.equal(feed.newerReleaseVersion(text('# astra-latest: 4.118.0'), 'garbage'), null);

    const newer = text('# astra-latest: 4.118.0');
    assert.equal(feed.releaseNoticeTarget({}, newer, '4.117.0'), '4.118.0', 'both switches at their default');
    assert.equal(feed.releaseNoticeTarget({ releaseUpdateNotice: false }, newer, '4.117.0'), null, 'notice off');
    assert.equal(feed.releaseNoticeTarget({ featureDisableFeed: false }, newer, '4.117.0'), null, 'feed off');
});
