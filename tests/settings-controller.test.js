'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createDeferred } = require('./helpers/async');

const { createSettingsMutationController } = require('../extension/core/settings-controller');

const schema = new Map([
    ['safeStoreProfile', {
        key: 'safeStoreProfile', type: 'boolean', defaultValue: true, profile: 'both'
    }],
    ['githubFullProfile', {
        key: 'githubFullProfile', type: 'boolean', defaultValue: false, profile: 'both'
    }],
    ['ordinaryToggle', {
        key: 'ordinaryToggle', type: 'boolean', defaultValue: false, profile: 'both'
    }],
    ['githubToggle', {
        key: 'githubToggle', type: 'boolean', defaultValue: false, profile: 'github-full'
    }],
    ['boundedNumber', {
        key: 'boundedNumber', type: 'number', defaultValue: 5, min: 1, max: 10, profile: 'both'
    }]
]);

function createHarness(initial = {}, options = {}) {
    let settings = { safeStoreProfile: true, githubFullProfile: false, ...initial };
    const writes = [];
    const controller = createSettingsMutationController({
        local: true,
        source: 'test',
        findSettingEntry: (key) => schema.get(key) || null,
        readSettings: async () => settings,
        writeSettings: async (next) => {
            if (options.writeSettings) await options.writeSettings(next, writes.length);
            settings = next;
            writes.push(next);
        }
    });
    return { controller, get settings() { return settings; }, writes };
}

test('settings controller validates and clamps through one stable result contract', async () => {
    const harness = createHarness({ boundedNumber: 5 });
    const clamped = await harness.controller.mutate('boundedNumber', 99);
    const invalid = await harness.controller.mutate('boundedNumber', '99');

    assert.deepEqual({
        ok: clamped.ok,
        persisted: clamped.persisted,
        previous: clamped.previous,
        value: clamped.value
    }, { ok: true, persisted: true, previous: 5, value: 10 });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.persisted, false);
    assert.equal(invalid.error.code, 'INVALID_SETTING_VALUE');
    assert.equal(invalid.previous, 10);
    assert.equal(harness.writes.length, 1);
});

test('settings controller enforces profile gates and canonical profile flags', async () => {
    const harness = createHarness();
    const blocked = await harness.controller.mutate('githubToggle', true);
    const enabledProfile = await harness.controller.mutate('githubFullProfile', true);
    const allowed = await harness.controller.mutate('githubToggle', true);
    const restoredSafe = await harness.controller.mutate('safeStoreProfile', true);

    assert.equal(blocked.error.code, 'PROFILE_BLOCKED');
    assert.equal(enabledProfile.settings.githubFullProfile, true);
    assert.equal(enabledProfile.settings.safeStoreProfile, false);
    assert.equal(allowed.ok, true);
    assert.equal(restoredSafe.settings.safeStoreProfile, true);
    assert.equal(restoredSafe.settings.githubFullProfile, false);
});

test('settings controller serializes concurrent mutations without losing either write', async () => {
    const firstWriteStarted = createDeferred();
    const firstWriteMayFinish = createDeferred();
    const harness = createHarness({}, {
        writeSettings: async (_next, writeIndex) => {
            if (writeIndex === 0) {
                firstWriteStarted.resolve();
                await firstWriteMayFinish.promise;
            }
        }
    });

    const first = harness.controller.mutate('ordinaryToggle', true);
    await firstWriteStarted.promise;
    const second = harness.controller.mutate('boundedNumber', 8);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(harness.writes.length, 0, 'the second write must wait for the first transaction');

    firstWriteMayFinish.resolve();
    const [firstResult, secondResult] = await Promise.all([first, second]);
    assert.equal(firstResult.ok, true);
    assert.equal(secondResult.ok, true);
    assert.equal(harness.settings.ordinaryToggle, true);
    assert.equal(harness.settings.boundedNumber, 8);
    assert.equal(harness.writes.length, 2);
});

test('a failed transaction does not stall the ones queued behind it', async () => {
    // The queue chains each transaction onto the last. A storage error has to
    // come back as an ok:false result, never a rejection, and the transactions
    // queued behind it still run, or one failed write would freeze settings
    // until the page reloads.
    let attempts = 0;
    const harness = createHarness({ ordinaryToggle: false, boundedNumber: 5 }, {
        writeSettings: async () => {
            attempts += 1;
            if (attempts === 1) throw new Error('quota exceeded');
        }
    });

    const [first, second, third] = await Promise.all([
        harness.controller.mutate('ordinaryToggle', true),
        harness.controller.mutate('boundedNumber', 8),
        harness.controller.mutateMany({ ordinaryToggle: true })
    ]);
    assert.equal(first.ok, false, 'the first write fails');
    assert.equal(first.previous, false, 'and hands back the value to roll the UI back to');
    assert.equal(second.ok, true, 'the next transaction still runs');
    assert.equal(third.ok, true);
    assert.equal(harness.settings.boundedNumber, 8);
    assert.equal(harness.settings.ordinaryToggle, true, 'a later retry of the failed key lands');
    assert.equal(attempts, 3);
});

test('patch mutations merge against the latest serialized state', async () => {
    const harness = createHarness({ ordinaryToggle: false, boundedNumber: 5 });

    const [first, second] = await Promise.all([
        harness.controller.mutate('ordinaryToggle', true),
        harness.controller.mutateMany({ boundedNumber: 8 })
    ]);

    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(harness.settings.ordinaryToggle, true);
    assert.equal(harness.settings.boundedNumber, 8);
});

test('failed writes return the exact previous state needed for UI rollback', async () => {
    const harness = createHarness({ ordinaryToggle: false }, {
        writeSettings: async () => { throw new Error('quota exceeded'); }
    });
    const result = await harness.controller.mutate('ordinaryToggle', true);

    assert.equal(result.ok, false);
    assert.equal(result.persisted, false);
    assert.equal(result.error.code, 'STORAGE_WRITE_FAILED');
    assert.equal(result.previous, false);
    assert.equal(result.value, false);
    assert.equal(result.settings.ordinaryToggle, false);
    assert.equal(harness.settings.ordinaryToggle, false);
});

test('replacement rejects new unknown keys but preserves unchanged future-version data', async () => {
    const harness = createHarness({ futureSetting: { retained: true }, ordinaryToggle: false });
    const preserved = await harness.controller.replace({
        safeStoreProfile: true,
        githubFullProfile: false,
        futureSetting: { retained: true },
        ordinaryToggle: true,
        _settingsVersion: 9
    });
    const rejected = await harness.controller.replace({
        ...harness.settings,
        inventedSetting: true
    });

    assert.equal(preserved.ok, true);
    assert.deepEqual(preserved.settings.futureSetting, { retained: true });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.error.code, 'UNKNOWN_SETTING');
});

test('a stored value the schema now refuses does not block saving other settings', async () => {
    // mutateMany and replace re-check the whole bag. One stale value an older
    // build stored (here a number left as null) failed every in-page save,
    // so the panel rolled back each toggle the user flipped.
    const harness = createHarness({ boundedNumber: null, ordinaryToggle: false });
    const saved = await harness.controller.mutateMany({ ordinaryToggle: true });
    assert.equal(saved.ok, true, 'an unrelated change saves');
    assert.equal(harness.settings.ordinaryToggle, true);
    assert.equal(harness.settings.boundedNumber, null, 'the untouched value is left as it was');

    const refused = await harness.controller.mutateMany({ boundedNumber: 'eleven' });
    assert.equal(refused.ok, false, 'a new invalid value is still refused');
    assert.equal(refused.error.code, 'INVALID_SETTING_VALUE');
});

test('client controller forwards the same contract through runtime messaging', async () => {
    const messages = [];
    const client = createSettingsMutationController({
        source: 'popup',
        runtime: {
            async sendMessage(message) {
                messages.push(message);
                return {
                    ok: true,
                    persisted: true,
                    key: message.key,
                    previous: false,
                    value: message.value,
                    settings: { ordinaryToggle: message.value }
                };
            }
        }
    });

    const result = await client.mutate('ordinaryToggle', true);
    assert.equal(result.ok, true);
    assert.deepEqual(messages, [{
        type: 'YTKIT_MUTATE_SETTING',
        key: 'ordinaryToggle',
        value: true,
        source: 'popup'
    }]);

    await client.mutateMany({ boundedNumber: 7 });
    assert.deepEqual(messages[1], {
        type: 'YTKIT_MUTATE_SETTINGS',
        changes: { boundedNumber: 7 },
        source: 'popup'
    });
});
