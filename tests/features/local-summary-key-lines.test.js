'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    buildPassages,
    condenseTranscript,
    pickKeyLines
} = require('../../extension/features/local-summary/index.js');

// A forty minute talk with one point per eight minutes, buried in chatter.
const POINTS = [
    'Sourdough starter needs feeding twice a day while the kitchen stays warm.',
    'Bulk fermentation ends when the dough has grown by half, not doubled.',
    'Shaping builds tension, and tension keeps the loaf tall in the oven.',
    'Steam in the first ten minutes lets the crust stretch before it sets.',
    'Cooling for two hours finishes the crumb, so leave the knife alone.'
];
const ECHOES = [
    'My sourdough starter was slow until feeding it warm water.',
    'I check fermentation by looking at the dough, never the clock.',
    'Watch how the tension changes as I keep shaping.',
    'You can see the steam and the crust working together.',
    'The crumb keeps cooling and cooling on the rack.'
];
const CHATTER = ['Okay so anyway.', 'Yeah, right there.', 'Hang on a second.', 'All good.', 'So, um, moving on.'];

function talk() {
    const cues = [];
    for (let second = 0; second < 2400; second += 8) {
        const part = Math.floor(second / 480);
        const inside = second % 480;
        const text = inside === 240 ? POINTS[part]
            : inside === 320 ? ECHOES[part]
                : CHATTER[(second / 8) % CHATTER.length];
        cues.push({ startMs: second * 1000, text });
    }
    return cues;
}

test('key lines come from the whole video, in order, word for word', () => {
    const lines = pickKeyLines(talk(), { locale: 'en', title: 'Sourdough from start to finish' });

    assert.ok(lines.length >= 3 && lines.length <= 8);
    const spoken = new Set(talk().map((cue) => cue.text));
    for (const line of lines) assert.ok(spoken.has(line.text), line.text);
    const times = lines.map((line) => line.startSeconds);
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    assert.ok(times[0] < 480, 'the opening is covered');
    assert.ok(times.at(-1) >= 1920, 'so is the end');
    assert.ok(lines.every((line) => !CHATTER.includes(line.text)), 'and none of it is chatter');
});

test('automatic captions with no punctuation are read in short stretches', () => {
    const cues = [];
    for (let index = 0; index < 60; index += 1) {
        cues.push({ startMs: index * 4000, text: `solar panel wiring step ${index} goes here` });
    }
    const passages = buildPassages(cues);
    assert.ok(passages.length >= 12 && passages.length <= 20, String(passages.length));
    assert.ok(passages.every((passage) => passage.text.length <= 260));
    assert.equal(passages[0].startSeconds, 0);
});

test('sound labels and speaker marks are left out', () => {
    const passages = buildPassages([
        { startMs: 0, text: '[Music]' },
        { startMs: 1000, text: '>> Welcome back to the shop.' },
        { startMs: 4000, text: '\u266a (applause) Today we fix a lathe.' }
    ]);
    assert.deepEqual(passages, [
        { startSeconds: 1, text: 'Welcome back to the shop.' },
        { startSeconds: 4, text: 'Today we fix a lathe.' }
    ]);
});

test('the same line said over and over is picked once', () => {
    const cues = [];
    for (let index = 0; index < 90; index += 1) {
        cues.push({ startMs: index * 10000, text: index % 9 === 0
            ? 'Subscribe for more engine rebuild videos every weekend.'
            : `Cylinder ${index} gets measured with gauge number ${index % 7}.` });
    }
    const lines = pickKeyLines(cues, { locale: 'en' });
    const repeats = lines.filter((line) => line.text.startsWith('Subscribe'));
    assert.ok(repeats.length <= 1, JSON.stringify(lines));
});

test('Japanese captions, which have no spaces, still give key lines', () => {
    const lines = pickKeyLines([
        { startMs: 0, text: '今日は味噌汁の作り方を紹介します。' },
        { startMs: 20000, text: 'まず出汁を取ります。' },
        { startMs: 60000, text: '出汁に味噌を入れるときは火を止めます。' },
        { startMs: 100000, text: '味噌汁は沸騰させないでください。' }
    ], { locale: 'ja' });
    assert.ok(lines.length >= 1);
});

test('empty, noise-only and malformed captions give no lines and no error', () => {
    for (const input of [null, undefined, [], [{}], [{ startMs: 0, text: '[Music]' }], [{ startMs: 'x', text: '' }]]) {
        assert.deepEqual(pickKeyLines(input), []);
        assert.equal(condenseTranscript(input), '');
    }
});

test('an unknown caption language still works', () => {
    assert.ok(pickKeyLines(talk(), { locale: 'not a locale' }).length >= 3);
});

test('a short transcript reaches the model whole', () => {
    const cues = [{ startMs: 0, text: 'First point.' }, { startMs: 5000, text: 'Second point.' }];
    assert.equal(condenseTranscript(cues), 'First point. Second point.');
});

test('a long transcript reaches the model as passages from start to finish', () => {
    const text = condenseTranscript(talk(), { maxChars: 1200, locale: 'en' });
    assert.ok(text.length <= 1200, String(text.length));
    for (const point of POINTS) assert.ok(text.includes(point), point);
    const order = POINTS.map((point) => text.indexOf(point));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'still in the order it was said');
});
