'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const persisted = require('../extension/core/persisted-domains');

function fixture(version) {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', `backup-v${version}.json`), 'utf8'));
}

test('durable-domain registry explicitly classifies every known storage boundary', () => {
    const ids = new Set(persisted.DURABLE_DOMAIN_REGISTRY.map((entry) => entry.id));
    for (const required of [
        'settings', 'hiddenVideos', 'allowedVideos', 'markedWatchedVideos', 'blockedChannels', 'allowedChannels', 'videoFilterListSubscription', 'bookmarks',
        'watchProgress', 'watchTime', 'channelSpeeds', 'resumePositions', 'playlistResume',
        'persistentQueue', 'reactionSpammerState', 'watchLaterRemovalLog',
        'recommendationScrubSessions', 'subscriptionUnsubscribeSessions', 'localeOverride', 'debugPreference',
        'playerControlDismissals', 'theaterSplitRatio', 'transcriptIndex', 'credentialVault',
        'deArrowCache', 'sponsorBlockCache', 'returnDislikeCache', 'pageCrashGuard', 'updateRecovery',
        'stickyChatLayout', 'elementZapperRules'
    ]) assert.ok(ids.has(required), `registry must classify ${required}`);
    assert.equal(ids.size, persisted.DURABLE_DOMAIN_REGISTRY.length, 'domain ids must be unique');
    for (const domain of persisted.DURABLE_DOMAIN_REGISTRY) {
        assert.ok(['include', 'exclude'].includes(domain.backup), `${domain.id} needs an explicit backup policy`);
        assert.ok(domain.credentialScrub, `${domain.id} needs an explicit credential-scrub policy`);
        assert.ok(domain.migration, `${domain.id} needs an explicit migration policy`);
        if (domain.backup === 'exclude') assert.ok(domain.reason, `${domain.id} exclusion needs a reason`);
    }
});

test('versioned Video Hider filter lists round-trip with bounded URL and rule sanitization', () => {
    assert.equal(persisted.normalizeFilterListUrl('https://example.com/rules.json'), 'https://example.com/rules.json');
    assert.equal(persisted.normalizeFilterListUrl('http://example.com/rules.json'), '');
    assert.equal(persisted.normalizeFilterListUrl('https://user:pass@example.com/rules.json'), '');
    assert.equal(persisted.normalizeFilterListUrl('https://example.com/rules.json#fragment'), '');

    const payload = persisted.createVideoFilterList({
        keywordFilter: `  ${'keyword,'.repeat(10000)}  `,
        predicateEnabled: true,
        predicateCode: 'return true;',
        hiddenVideos: ['abcdefghijk', 'abcdefghijk', 'not-valid'],
        allowedVideos: ['lmnopqrstuv'],
        blockedChannels: [{ id: 'UC1234567890', name: 'Blocked' }],
        allowedChannels: [{ id: 'UC0987654321', name: 'Allowed' }]
    });
    const parsed = persisted.parseVideoFilterList(payload);
    assert.equal(parsed.version, persisted.FILTER_LIST_VERSION);
    assert.equal(parsed.kind, persisted.FILTER_LIST_KIND);
    assert.deepEqual(parsed.rules.hiddenVideos, ['abcdefghijk']);
    assert.deepEqual(parsed.rules.allowedVideos, ['lmnopqrstuv']);
    assert.equal(parsed.rules.blockedChannels[0].id, 'UC1234567890');
    assert.equal(parsed.rules.allowedChannels[0].id, 'UC0987654321');
    assert.ok(parsed.rules.keywordFilter.length <= 20000);

    const remoteParsed = persisted.parseRemoteVideoFilterList(payload);
    assert.equal(remoteParsed.rules.predicateEnabled, false);
    assert.equal(remoteParsed.rules.predicateCode, '');
    assert.throws(
        () => persisted.parseRemoteVideoFilterList({ ...payload, unexpected: true }),
        /Unsupported or invalid/
    );
    assert.throws(
        () => persisted.parseRemoteVideoFilterList({ ...payload, filterListVersion: '1' }),
        /Unsupported or invalid/,
        'remote schema versions must not be accepted through type coercion'
    );
    assert.throws(
        () => persisted.parseRemoteVideoFilterList({
            ...payload,
            rules: { ...payload.rules, hiddenVideos: ['abcdefghijk'], unexpected: true }
        }),
        /Unsupported or invalid/
    );
    assert.throws(
        () => persisted.parseRemoteVideoFilterList({
            ...payload,
            rules: { ...payload.rules, keywordFilter: 'x'.repeat(20001) }
        }),
        /Unsupported or invalid/
    );

    assert.throws(
        () => persisted.parseVideoFilterList({ ...payload, filterListVersion: persisted.FILTER_LIST_VERSION + 1 }),
        /Unsupported or invalid/
    );
    assert.throws(
        () => persisted.parseVideoFilterList({ ...payload, rules: null }),
        /Unsupported or invalid/
    );
});

test('filter-list subscription v2 migrates legacy cache into bounded last-known-good state', () => {
    const subscription = persisted.sanitizeVideoFilterListSubscription({
        url: 'https://example.com/rules.json',
        attemptedAt: 1234.9,
        fetchedAt: 2345.8,
        rules: { hiddenVideos: ['abcdefghijk'], predicateEnabled: true, predicateCode: 'return true;' },
        error: 'x'.repeat(500)
    });
    assert.equal(subscription.schemaVersion, 2);
    assert.equal(subscription.sourceUrl, 'https://example.com/rules.json');
    assert.equal(subscription.attemptedAt, 1234);
    assert.equal(subscription.httpStatus, 0);
    assert.equal(subscription.state, 'stale');
    assert.equal(subscription.staleEnabled, true);
    assert.equal(subscription.refreshMode, 'daily');
    assert.equal(subscription.errorCode, 'unknown');
    assert.deepEqual(subscription.lastKnownGood, {
        filterListVersion: 1,
        fetchedAt: 2345,
        validatedAt: 2345,
        httpStatus: 200,
        contentSha256: '',
        etag: '',
        lastModified: '',
        rules: {
            keywordFilter: '',
            predicateEnabled: false,
            predicateCode: '',
            hiddenVideos: ['abcdefghijk'],
            allowedVideos: [],
            blockedChannels: [],
            allowedChannels: []
        }
    });
    assert.equal(persisted.sanitizeDomainValue('videoFilterListSubscription', null).schemaVersion, 2);
});

test('filter-list state resolver makes expired last-known-good rules explicitly disableable', () => {
    const sourceUrl = 'https://example.com/rules.json';
    const week = persisted.FILTER_LIST_STALE_MS;
    const base = persisted.sanitizeVideoFilterListSubscription({
        sourceUrl,
        attemptedAt: 1000,
        state: 'active',
        staleEnabled: true,
        lastKnownGood: {
            filterListVersion: 1,
            fetchedAt: 1000,
            validatedAt: 1000,
            httpStatus: 200,
            contentSha256: 'a'.repeat(64),
            rules: { hiddenVideos: ['abcdefghijk'], predicateCode: 'return true;', predicateEnabled: true }
        }
    });
    const stale = persisted.resolveVideoFilterListSubscriptionState(base, 1000 + week + 1);
    assert.equal(stale.state, 'stale');
    assert.equal(stale.reasonCode, 'expired');
    assert.equal(stale.rulesActive, true);

    const paused = persisted.resolveVideoFilterListSubscriptionState({ ...base, staleEnabled: false }, 1000 + week + 1);
    assert.equal(paused.rulesActive, false);
    const metadata = persisted.buildVideoFilterListSubscriptionMetadata(base, { now: 1000 + week + 1 });
    assert.equal(metadata.lastKnownGood.contentSha256, 'a'.repeat(64));
    assert.equal(metadata.lastKnownGood.ruleCounts.hiddenVideos, 1);
    assert.equal(JSON.stringify(metadata).includes('predicateCode'), false);
    assert.equal(JSON.stringify(metadata).includes('return true'), false);
});

test('persisted-domain service loads before every consumer surface', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
    for (const entry of manifest.content_scripts.filter((item) => Array.isArray(item.js) && item.js.includes('ytkit.js'))) {
        assert.ok(entry.js.indexOf('core/persisted-domains.js') > -1);
        assert.ok(entry.js.indexOf('core/persisted-domains.js') < entry.js.indexOf('ytkit.js'));
    }
    const popup = fs.readFileSync(path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8');
    // The script tags themselves: a comment in popup.html mentions popup.js
    // long before its tag.
    const serviceTag = popup.indexOf('<script src="core/persisted-domains.js"></script>');
    const popupTag = popup.indexOf('<script src="popup.js"></script>');
    assert.notEqual(serviceTag, -1, 'anchor: the popup.html script tag must exist');
    assert.notEqual(popupTag, -1, 'anchor: the popup.js script tag must exist');
    assert.ok(serviceTag < popupTag);
});

test('legacy backup fixtures v1-v4 migrate deterministically', () => {
    for (let version = 1; version <= 4; version += 1) {
        const first = persisted.migrateBackup(fixture(version));
        const second = persisted.migrateBackup(fixture(version));
        assert.deepEqual(first, second, `v${version} migration must be deterministic`);
        assert.equal(first.sourceVersion, version);
        assert.ok(first.domains.settings);
    }
    assert.deepEqual(persisted.migrateBackup(fixture(2)).domains.hiddenVideos, ['abcdefghijk']);
    assert.deepEqual(persisted.migrateBackup(fixture(3)).domains.allowedVideos, ['lmnopqrstuv']);
    assert.equal(persisted.migrateBackup(fixture(4)).settingsSchemaVersion, 7);
});

test('AI summaries migrate from both v4 backup shapes into the aiSummaries domain', () => {
    const artifact = {
        artifactId: 'abcdefghijk_1720972800000',
        videoId: 'abcdefghijk',
        summary: 'A validated summary.',
        bullets: [{ text: 'point', citations: ['C1'] }],
        citations: { C1: { timestamp: '0:01', startSeconds: 1 } },
        generatedAt: '2026-07-14T00:00:00.000Z'
    };
    // Pre-4.49.7 backups embedded the store inside the settings bag.
    const legacyShape = persisted.migrateBackup({
        exportVersion: 4,
        backupSchemaVersion: 1,
        settings: { hideHomeFeed: true, aiSummaryArtifactsData: { [artifact.artifactId]: artifact } }
    });
    assert.ok(legacyShape.domains.aiSummaries, 'legacy in-settings store must reach the aiSummaries domain');
    assert.deepEqual(Object.keys(legacyShape.domains.aiSummaries), [artifact.artifactId]);
    // 4.49.7+ v4 backups export the store as a top-level field.
    const topLevelShape = persisted.migrateBackup({
        exportVersion: 4,
        backupSchemaVersion: 1,
        settings: { hideHomeFeed: true },
        aiSummaries: { [artifact.artifactId]: artifact }
    });
    assert.deepEqual(Object.keys(topLevelShape.domains.aiSummaries), [artifact.artifactId]);
    // The registry classifies the new top-level key as an included domain.
    const domain = persisted.DURABLE_DOMAIN_REGISTRY.find((entry) => entry.id === 'aiSummaries');
    assert.equal(domain?.key, 'ytkit-ai-summaries');
    assert.equal(domain?.backup, 'include');
});

test('legacy filtered-video alias and allowed-video exceptions migrate through the public boundary', () => {
    const migratedAlias = persisted.migrateBackup({
        exportVersion: 2,
        settings: { hideHomeFeed: true },
        filteredVideoPosts: ['abcdefghijk']
    });
    assert.deepEqual(migratedAlias.domains.hiddenVideos, ['abcdefghijk']);

    const hiddenVideosTakePrecedence = persisted.migrateBackup({
        exportVersion: 3,
        settings: {},
        hiddenVideos: ['lmnopqrstuv'],
        filteredVideoPosts: ['abcdefghijk'],
        allowedVideos: ['zyxwvutsrqp']
    });
    assert.deepEqual(hiddenVideosTakePrecedence.domains.hiddenVideos, ['lmnopqrstuv']);
    assert.deepEqual(hiddenVideosTakePrecedence.domains.allowedVideos, ['zyxwvutsrqp']);
});

test('future backup version is rejected before a caller can stage mutations', () => {
    let stagedMutation = false;
    const importBoundary = (raw) => {
        const migrated = persisted.migrateBackup(raw);
        stagedMutation = true;
        return migrated;
    };
    assert.throws(
        () => importBoundary({ exportVersion: persisted.BACKUP_EXPORT_VERSION + 1, domains: {} }),
        /newer than this Astra Deck build supports/
    );
    assert.equal(stagedMutation, false);
});

test('current backup payload represents every included domain and scrubs credentials', () => {
    const allStorage = {
        ytSuiteSettings: { hideHomeFeed: true, aiSummaryApiKey: 'secret', _errors: [{ message: 'local diagnostic' }] },
        'ytkit-hidden-videos': ['abcdefghijk'],
        'ytkit-video-hider-allowed-videos': ['lmnopqrstuv'],
        'ytkit-blocked-channels': [{ id: 'UCfixture', name: 'Fixture' }],
        'ytkit-allowed-channels': [{ id: 'UCallowed', name: 'Allowed' }],
        'ytkit-bookmarks': { abcdefghijk: [{ t: 12, n: 'note', d: 1700000000000 }] }
    };
    const domains = persisted.buildIncludedDomainPayload(allStorage);
    domains.transcriptIndex = [];
    for (const domain of persisted.INCLUDED_DOMAINS) {
        assert.ok(Object.hasOwn(domains, domain.id), `current backup must represent ${domain.id}`);
    }
    assert.equal(domains.settings.aiSummaryApiKey, undefined);
    assert.equal(domains.settings._errors, undefined);

    const migrated = persisted.migrateBackup({
        exportVersion: persisted.BACKUP_EXPORT_VERSION,
        backupSchemaVersion: persisted.BACKUP_SCHEMA_VERSION,
        settingsSchemaVersion: 8,
        domains
    });
    const sanitized = persisted.sanitizeMigratedDomains(migrated, (settings) => persisted.sanitizeDomainValue('settings', settings));
    assert.deepEqual(persisted.domainsToExtensionWrites(sanitized.domains)['ytkit-hidden-videos'], ['abcdefghijk']);
    assert.equal(sanitized.domains.settings.aiSummaryApiKey, undefined);
});

test('highlight exports use the current backup schema and round-trip through the import boundary', () => {
    const raw = persisted.createHighlightExport({
        settings: { hideHomeFeed: true, apiKey: 'must not travel' },
        bookmarks: { abcdefghijk: [{ t: 42, n: 'chapter', d: 1700000000000 }] },
        aiSummaries: {}
    }, {
        kind: persisted.HIGHLIGHT_EXPORT_KIND,
        video: { videoId: 'abcdefghijk', title: 'Fixture' }
    }, { settingsSchemaVersion: 9, ytkitVersion: '4.59.1' });

    assert.equal(raw.exportVersion, persisted.BACKUP_EXPORT_VERSION);
    assert.equal(raw.backupSchemaVersion, persisted.BACKUP_SCHEMA_VERSION);
    assert.equal(raw.highlightExportKind, persisted.HIGHLIGHT_EXPORT_KIND);
    assert.equal(raw.domains.settings.apiKey, undefined);
    assert.deepEqual(persisted.migrateBackup(raw).domains.bookmarks, raw.domains.bookmarks);
    const parsed = persisted.parseHighlightExport(raw);
    assert.equal(parsed.highlightExportVersion, persisted.HIGHLIGHT_EXPORT_VERSION);
    assert.deepEqual(parsed.domains.settings, raw.domains.settings);
    assert.deepEqual(parsed.highlightBundle.video, { videoId: 'abcdefghijk', title: 'Fixture' });
    assert.throws(
        () => persisted.parseHighlightExport({ ...raw, highlightExportVersion: persisted.HIGHLIGHT_EXPORT_VERSION + 1 }),
        /Unsupported or invalid Astra Deck highlight export/
    );
});

test('marked-watched domain keeps the newest valid IDs and migrates legacy exports', () => {
    const ids = Array.from({ length: 5002 }, (_, index) => String(index).padStart(11, '0'));
    const payload = persisted.buildIncludedDomainPayload({
        'ytkit-marked-watched-videos': ['not-a-video-id', ...ids]
    });

    assert.equal(payload.markedWatchedVideos.length, 5000);
    assert.equal(payload.markedWatchedVideos[0], ids[2]);
    assert.equal(payload.markedWatchedVideos.at(-1), ids.at(-1));

    const migrated = persisted.sanitizeMigratedDomains(persisted.migrateBackup({
        exportVersion: 4,
        backupSchemaVersion: 1,
        settings: {},
        markedWatchedVideos: [ids[0], ids[1]]
    }));
    assert.deepEqual(migrated.domains.markedWatchedVideos, [ids[0], ids[1]]);
});

test('portable domain scrubbing rejects common credential-key variants at any depth', () => {
    const sanitized = persisted.sanitizeDomainValue('usageStats', {
        safe: 1,
        nested: {
            accessToken: 'secret',
            OPENAI_API_KEY: 'secret',
            password_hash: 'secret',
            harmlessTokenCount: 3
        }
    });
    assert.deepEqual(sanitized, {
        safe: 1,
        nested: { harmlessTokenCount: 3 }
    });
});

test('current imports remove stale dynamic-domain keys that are absent from the backup', () => {
    const domains = { playerControlDismissals: { ytkit_pc_keep: true } };
    const current = { ytkit_pc_keep: false, ytkit_pc_stale: true, unrelated: true };
    assert.deepEqual(persisted.extensionKeysToRemove(domains, current), ['ytkit_pc_stale']);
    assert.deepEqual(persisted.domainsToExtensionWrites(domains), { ytkit_pc_keep: true });
});

test('worst-case transcript domain round-trips its current 1000 by 200000 cap', () => {
    const text = 'x'.repeat(200000);
    const records = Array.from({ length: 1000 }, (_, index) => ({
        videoId: `A${String(index).padStart(10, '0')}`,
        title: `Video ${index}`,
        text,
        indexedAt: index + 1
    }));
    const raw = {
        exportVersion: persisted.BACKUP_EXPORT_VERSION,
        backupSchemaVersion: persisted.BACKUP_SCHEMA_VERSION,
        settingsSchemaVersion: 8,
        domains: { transcriptIndex: records }
    };
    const migrated = persisted.migrateBackup(raw);
    const { domains, droppedByDomain } = persisted.sanitizeMigratedDomains(migrated);
    assert.equal(domains.transcriptIndex.length, 1000);
    assert.equal(domains.transcriptIndex[0].text.length, 200000);
    assert.equal(domains.transcriptIndex[999].videoId, 'A0000000999');
    assert.equal(droppedByDomain.transcriptIndex, 0);
});

test('import preview reports replace, merge, drop, and intentional exclusions', () => {
    const preview = persisted.buildImportPreview({
        settings: { hideHomeFeed: true, customCss: false },
        hiddenVideos: ['abcdefghijk'],
        transcriptIndex: [{ videoId: 'abcdefghijk', text: 'caption' }]
    }, { hiddenVideos: 2 });
    assert.deepEqual({ replace: preview.replace, merge: preview.merge, drop: preview.drop }, { replace: 2, merge: 2, drop: 2 });
    assert.ok(preview.exclusions.some((entry) => entry.id === 'credentialVault'));
    assert.match(persisted.formatImportPreview(preview), /2 items replace, 2 settings merge, 2 items dropped/);
});
