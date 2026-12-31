'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(
    path.join(__dirname, '..', 'extension', 'core', 'local-ai.js'), 'utf8');

function loadIsolated(globals = {}) {
    const sandbox = {
        setTimeout,
        clearTimeout,
        ...globals,
        module: { exports: {} }
    };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(source, sandbox, { filename: 'local-ai.js' });
    return sandbox.module.exports;
}

test('local AI adapter recognizes current factories and reports active lanes', async () => {
    const summarizer = {
        availability: async () => 'available',
        create: async () => ({ summarize() {} })
    };
    const translator = {
        availability: async () => 'downloadable',
        create: async () => ({ translate() {} })
    };
    const localAi = loadIsolated({ Summarizer: summarizer, Translator: translator });
    assert.equal(localAi.has('summarizer'), true);
    assert.equal(localAi.has('translator'), true);
    assert.equal(localAi.getFactory('summarizer'), summarizer);
    assert.equal(localAi.normalizeAvailability('DOWNLOADABLE'), 'downloadable');
    assert.equal(localAi.normalizeAvailability('future-state'), 'unknown');

    const status = localAi.getLaneStatus();
    assert.equal(status.summary.activeLane, 'local');
    assert.equal(status.transcriptTranslation.activeLane, 'local');
    const resolved = await localAi.resolveLaneStatus();
    assert.equal(resolved.summary.availability, 'available');
    assert.equal(resolved.transcriptTranslation.availability, 'downloadable');
    assert.equal(resolved.transcriptTranslation.activeLane, 'local');
});

test('local AI adapter recognizes legacy window.ai factories and explicit fallbacks', async () => {
    const localAi = loadIsolated({ ai: {
        summarizer: { availability: async () => 'unavailable' },
        translator: {}
    } });
    assert.equal(localAi.has('summarizer'), true);
    assert.equal(localAi.has('translator'), true);
    const resolved = await localAi.resolveLaneStatus();
    assert.equal(resolved.summary.activeLane, 'byo-key');
    assert.equal(resolved.transcriptTranslation.activeLane, 'local');
    assert.equal(resolved.summary.availability, 'unavailable');
});

function fakeTimers() {
    const timers = { delays: [], cleared: 0, fire: null };
    timers.setTimeout = (fn, delay) => { timers.delays.push(delay); timers.fire = fn; return 7; };
    timers.clearTimeout = (id) => { if (id === 7) timers.cleared += 1; };
    return timers;
}

test('a browser that never answers the availability question reads as unavailable after a limit', async () => {
    const timers = fakeTimers();
    const localAi = loadIsolated({
        setTimeout: timers.setTimeout,
        clearTimeout: timers.clearTimeout,
        Summarizer: { availability: () => new Promise(() => {}) }
    });
    const answer = localAi.availability('summarizer');
    await Promise.resolve();
    assert.deepEqual([...timers.delays], [5000]);
    timers.fire();
    assert.equal(await answer, 'unavailable');
});

test('the lanes move to their fallback when the question goes unanswered', async () => {
    const pending = () => new Promise(() => {});
    const started = [];
    const localAi = loadIsolated({
        setTimeout: (fn, delay) => { started.push(delay); fn(); return 1; },
        clearTimeout: () => {},
        Summarizer: { availability: pending },
        Translator: { availability: async () => 'available' },
        LanguageModel: { availability: pending }
    });
    const resolved = await localAi.resolveLaneStatus();
    assert.equal(resolved.summary.availability, 'unavailable');
    assert.equal(resolved.summary.activeLane, 'byo-key');
    assert.equal(resolved.transcriptQa.availability, 'unavailable');
    assert.equal(started.length, 3);
});

test('an answer in time wins and takes its timer with it', async () => {
    const timers = fakeTimers();
    const localAi = loadIsolated({
        setTimeout: timers.setTimeout,
        clearTimeout: timers.clearTimeout,
        Summarizer: { availability: async () => 'available' }
    });
    assert.equal(await localAi.availability('summarizer'), 'available');
    assert.equal(timers.cleared, 1);
    assert.equal(timers.delays.length, 1);
});

test('a factory that throws still reads as unavailable and leaves no timer behind', async () => {
    const timers = fakeTimers();
    const localAi = loadIsolated({
        setTimeout: timers.setTimeout,
        clearTimeout: timers.clearTimeout,
        Summarizer: { availability: async () => { throw new Error('no model'); } }
    });
    assert.equal(await localAi.availability('summarizer'), 'unavailable');
    assert.equal(timers.cleared, 1);
});

test('create() wires monitor downloadprogress events, composes existing monitor, and handles zero or missing total', async () => {
    let seenOptions = null;
    let customMonitorCalls = 0;
    const listeners = [];
    const localAi = loadIsolated({
        Summarizer: {
            create: async (opts) => {
                seenOptions = opts;
                opts.monitor({
                    addEventListener(type, fn) {
                        if (type === 'downloadprogress') listeners.push(fn);
                    }
                });
                for (const fn of listeners) {
                    fn({ loaded: 250, total: 1000 });
                    fn({ loaded: 1200, total: 1000 });
                    fn({ loaded: 50, total: 0 });
                    fn({ loaded: 50 });
                    fn({ loaded: Number.NaN, total: Number.NaN });
                }
                return { summarize: async () => 'ok' };
            }
        }
    });

    const events = [];
    const instance = await localAi.create('summarizer', {
        type: 'tldr',
        monitor() { customMonitorCalls += 1; },
        onDownloadProgress(progress) {
            events.push(progress);
            if (events.length === 1) throw new Error('UI callback error must not break create');
        }
    });

    assert.equal(typeof instance.summarize, 'function');
    assert.equal(customMonitorCalls, 1);
    assert.equal(Object.hasOwn(seenOptions, 'onDownloadProgress'), false,
        'adapter-only callback must not leak into browser factory options');
    assert.equal(seenOptions.type, 'tldr');
    assert.deepEqual(events.map((item) => ({ ...item })), [
        { loaded: 250, total: 1000, percent: 25, indeterminate: false },
        { loaded: 1200, total: 1000, percent: 100, indeterminate: false },
        { loaded: 50, total: 0, percent: null, indeterminate: true },
        { loaded: 50, total: 0, percent: null, indeterminate: true },
        { loaded: 0, total: 0, percent: null, indeterminate: true }
    ]);
    assert.equal(localAi.formatDownloadProgress(events[0]), 'Downloading on-device AI model (25%)…');
    assert.equal(localAi.formatDownloadProgress(events[2]), 'Downloading on-device AI model…');
});

test('picking languages tries the reader\'s, then the video\'s, then English', async () => {
    const pick = (languages, wanted) => {
        const localAi = loadIsolated({
            Summarizer: {
                availability: async (options) => (
                    [...options.expectedInputLanguages || [], options.outputLanguage || 'en'].every((tag) => languages.includes(tag))
                        ? 'downloadable' : 'unavailable')
            }
        });
        return localAi.pickLanguages('summarizer', wanted).then(({ availability, output, fellBack }) => (
            { availability, output, fellBack }));
    };
    assert.deepEqual(await pick(['en', 'de', 'fr'], { input: 'fr-CA', output: 'de_AT' }),
        { availability: 'downloadable', output: 'de', fellBack: false });
    assert.deepEqual(await pick(['en', 'fr'], { input: 'fr', output: 'it' }),
        { availability: 'downloadable', output: 'fr', fellBack: true });
    assert.deepEqual(await pick(['en'], { input: 'en', output: 'it' }),
        { availability: 'downloadable', output: 'en', fellBack: true });
    assert.deepEqual(await pick(['en'], { input: 'ko', output: 'en' }),
        { availability: 'language', output: '', fellBack: false });
    assert.deepEqual(await pick([], { input: 'en', output: 'en' }),
        { availability: 'unavailable', output: '', fellBack: false });
    assert.deepEqual(await pick(['en'], { input: 'und', output: 'not a tag' }),
        { availability: 'downloadable', output: 'en', fellBack: false },
        'a language nobody can name is left for the model to work out');
});

test('create() keeps samplingMode for a browser that knows it and drops it for one that does not', async () => {
    const seen = [];
    class LanguageModel {
        get samplingMode() { return 'balanced'; }
        static async create(options) { seen.push(['160', options]); return { prompt: async () => 'yes' }; }
    }
    const current = loadIsolated({ LanguageModel });
    assert.equal(current.supportsSamplingMode(LanguageModel), true);
    const fresh = await current.create('prompt', { samplingMode: 'most-predictable', initialPrompts: [] });
    assert.equal(await fresh.prompt(), 'yes');

    const older = {
        async create(options) { seen.push(['159', options]); return { prompt: async () => 'yes' }; }
    };
    const legacy = loadIsolated({ LanguageModel: older });
    assert.equal(legacy.supportsSamplingMode(older), false);
    const progress = [];
    const old = await legacy.create('prompt', {
        samplingMode: 'most-predictable',
        initialPrompts: [],
        onDownloadProgress: (value) => progress.push(value)
    });
    assert.equal(await old.prompt(), 'yes');

    assert.equal(seen[0][0], '160');
    assert.equal(seen[0][1].samplingMode, 'most-predictable');
    assert.equal(seen[1][0], '159');
    assert.equal('samplingMode' in seen[1][1], false);
    assert.equal(typeof seen[1][1].monitor, 'function');
});
