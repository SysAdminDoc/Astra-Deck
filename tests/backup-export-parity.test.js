'use strict';

// The popup's backup and the in-page Export (settings panel) must carry the
// same data. The in-page one built its own list and left watch progress, watch
// time, resume positions and per-channel speeds out, so a backup made from the
// settings panel lost them on restore.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { findBalancedObjectLiteral } = require('../scripts/catalog-utils');
const persisted = require('../extension/core/persisted-domains');

const repoRoot = path.join(__dirname, '..');
const ytkitSource = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
const popupSource = fs.readFileSync(path.join(repoRoot, 'extension', 'popup.js'), 'utf8');

const STORAGE_KEYS = {
    settings: 'ytSuiteSettings',
    hiddenVideos: 'ytkit-hidden-videos',
    allowedVideos: 'ytkit-video-hider-allowed-videos',
    markedWatchedVideos: 'ytkit-marked-watched-videos',
    blockedChannels: 'ytkit-blocked-channels',
    allowedChannels: 'ytkit-allowed-channels',
    bookmarks: 'ytkit-bookmarks',
    aiSummaries: 'ytkit-ai-summaries',
    importedFilterRules: persisted.IMPORTED_FILTER_RULES_KEY
};

const today = new Date().toISOString().slice(0, 10);
const STORED = {
    ytSuiteSettings: { hideCreateButton: true },
    'ytkit-hidden-videos': ['dQw4w9WgXcQ'],
    'ytkit-watch-progress': { dQw4w9WgXcQ: { p: 42, t: Date.now() } },
    'ytkit-watch-time': { days: { [today]: 120 }, total: 120 },
    ytkit_resume_positions: { dQw4w9WgXcQ: { time: 61, duration: 212, ts: Date.now() } },
    'ytkit-channel-speeds': { UCuAXFkgsw1L7xaCfnd5JJOw: 1.5 },
    ytkit_pc_loop: true
};

function functionSource(source, name) {
    const start = source.indexOf(`function ${name}(`);
    assert.ok(start > -1, `${name} must be extractable`);
    let depth = 0;
    for (let index = source.indexOf('{', start); index < source.length; index += 1) {
        if (source[index] === '{') depth += 1;
        else if (source[index] === '}' && --depth === 0) return source.slice(start, index + 1);
    }
    throw new Error(`${name} is not balanced`);
}

function popupExport(storage) {
    const buildExportData = Function(
        'persistedDomains', 'STORAGE_KEYS', 'mergeLegacySettings', 'getLegacySidebarOrder',
        'buildSchemaValidatedExportSettings', 'SETTINGS_VERSION_FALLBACK', 'manifestVersion',
        `"use strict"; return (${functionSource(popupSource, 'buildExportData')});`
    )(
        persisted, STORAGE_KEYS, (settings) => settings, () => null,
        (settings) => ({ settings, effectiveProfile: 'custom', scrubbedKeys: [], defaultedKeys: [] }), 1, '0.0.0'
    );
    // No transcript records: the page didn't answer, the same as in-page.
    return buildExportData(JSON.parse(JSON.stringify(storage)), undefined);
}

function createSettingsManager(storage) {
    const literal = findBalancedObjectLiteral(ytkitSource, 'const settingsManager =');
    assert.ok(literal, 'settingsManager must be extractable from ytkit.js');
    const writes = [];
    const StorageManager = {
        get: (key, fallback = null) => (Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : fallback),
        setSync: (key, value) => { writes.push([key, value]); storage[key] = value; return Promise.resolve({ ok: true }); }
    };
    const identity = (value) => value;
    const manager = Function(
        'isPlainObject', 'isSafeObjectKey', 'RETIRED_SETTING_KEYS', 'DiagnosticLog', 'DebugManager',
        'StorageManager', 'STORAGE_KEYS', 'IMPORT_LIMITS', 'YTKIT_VERSION',
        'sanitizeImportedHiddenVideos', 'sanitizeImportedVideoIdList', 'sanitizeImportedMarkedWatchedVideos',
        'sanitizeImportedBlockedChannels', 'sanitizeImportedAllowedChannels', 'sanitizeImportedBookmarks',
        `"use strict"; return (${literal});`
    )(
        (value) => !!value && typeof value === 'object' && !Array.isArray(value),
        (key) => key !== '__proto__' && key !== 'prototype' && key !== 'constructor',
        new Set(), { record() {} }, { log() {} },
        StorageManager, STORAGE_KEYS, { allowedVideos: 50000 }, '0.0.0',
        (list) => list || [], (list) => list || [], (list) => list || [],
        (list) => list || [], (list) => list || [], identity
    );
    manager.load = () => storage.ytSuiteSettings;
    manager._buildSchemaValidatedExportSettings = (settings) => ({
        settings, effectiveProfile: 'custom', scrubbedKeys: [], defaultedKeys: []
    });
    return { manager, writes };
}

function withCore(storage, run) {
    const previous = globalThis.YTKitCore;
    globalThis.YTKitCore = {
        persistedDomains: persisted,
        storageReadPrefix: (prefix) => Object.fromEntries(Object.entries(storage).filter(([key]) => key.startsWith(prefix)))
    };
    try {
        return run();
    } finally {
        globalThis.YTKitCore = previous;
    }
}

test('the in-page export and the popup export carry the same domains', () => {
    const storage = JSON.parse(JSON.stringify(STORED));
    const popup = popupExport(storage);
    const page = withCore(storage, () => JSON.parse(createSettingsManager(storage).manager.exportAllSettings()));

    assert.deepEqual(Object.keys(page.domains).sort(), Object.keys(popup.domains).sort());
    assert.deepEqual(page.unavailableDomains, popup.unavailableDomains);
    assert.equal(page.exportVersion, popup.exportVersion);
    assert.equal(page.backupSchemaVersion, popup.backupSchemaVersion);
    assert.deepEqual(page.exclusions, popup.exclusions);
    for (const id of ['watchProgress', 'watchTime', 'resumePositions', 'channelSpeeds', 'playerControlDismissals']) {
        assert.deepEqual(page.domains[id], popup.domains[id], `${id} must match`);
        assert.ok(Object.keys(page.domains[id]).length > 0, `${id} must hold the stored data`);
    }
    // The legacy mirrors stay, so an older Astra can still read the file.
    assert.deepEqual(page.hiddenVideos, ['dQw4w9WgXcQ']);
    assert.equal(page.settings.hideCreateButton, true);
});

test('the in-page import restores the domains its lists do not cover, and Undo puts them back', async () => {
    const storage = JSON.parse(JSON.stringify(STORED));
    const backup = withCore(storage, () => JSON.parse(createSettingsManager(storage).manager.exportAllSettings()));

    const target = { ytSuiteSettings: {} };
    const { manager } = createSettingsManager(target);
    withCore(target, () => {
        const writes = manager._extraDomainWrites(backup);
        assert.deepEqual(writes['ytkit-watch-progress'], backup.domains.watchProgress);
        assert.deepEqual(writes['ytkit-channel-speeds'], backup.domains.channelSpeeds);
        assert.deepEqual(writes.ytkit_resume_positions, backup.domains.resumePositions);
        assert.equal(writes['ytkit-watch-time'].total, 120);
        assert.equal(writes.ytkit_pc_loop, true);
        assert.ok(!('ytkit-hidden-videos' in writes) && !('ytSuiteSettings' in writes),
            'the lists and settings keep their own import path');

        const undo = manager._snapshotDomainWrites(writes);
        assert.deepEqual(undo['ytkit-watch-progress'], {}, 'a key that was not there comes back empty');
        assert.equal(undo.ytkit_pc_loop, null);

        const newer = { ...backup, backupSchemaVersion: persisted.BACKUP_SCHEMA_VERSION + 1 };
        assert.deepEqual(manager._extraDomainWrites(newer), {}, 'a newer schema is not half-read');
    });
});
