'use strict';

// Every feature that reads YouTube's chapter list, driven against the rows the
// page draws (captured live 2026-12-22): the title is an h3, the time has no
// class of its own, and the link names the video and the start second.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDeclarations, loadFeature, fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/text-metrics.js');
require('../../extension/core/chapters.js');

const { YTKitCore } = globalThis;
const VIDEO = 'aircAruvnKk';
const getVideoId = (href) => (href === undefined ? VIDEO : /[?&]v=([\w-]{11})/.exec(href)?.[1] || null);

function chapterRow(document, { title, time, seconds, videoId = VIDEO }) {
    const make = (tag, props = {}, children = []) => {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) node[key] = value;
        if (children.length) node.append(...children);
        return node;
    };
    const twin = make('h3', { className: 'problem-walkthroughs', textContent: title });
    twin.setAttribute('hidden', '');
    const link = make('a', { id: 'endpoint' }, [
        make('div', { id: 'details' }, [
            make('h3', { className: 'macro-markers', textContent: title }),
            twin,
            make('div', { id: 'time', textContent: time })
        ])
    ]);
    link.href = `https://www.youtube.com/watch?v=${videoId}${seconds ? `&t=${seconds}s` : ''}`;
    link.setAttribute('href', link.href);
    return make('ytd-macro-markers-list-item-renderer', {}, [link]);
}

const CHAPTERS = [
    { title: 'Intro', time: '0.00', seconds: 0 },
    { title: 'What are neurons?', time: '1.07', seconds: 67 },
    { title: 'Recap', time: '15.17', seconds: 917 },
    { title: 'Some final words', time: '1.02.03', seconds: 3723 }
];

function page({ strip = 2, chapters = CHAPTERS, drawn = chapters.length } = {}) {
    const document = fakeTreeDocument();
    const video = { currentTime: 0, duration: 4000, paused: false };
    // The description's strip stops early, and the panel has them all.
    const rows = [...chapters.slice(0, strip), ...chapters];
    document.body.append(...rows.map((chapter) => chapterRow(document, chapter)));
    document.body.append(chapterRow(document, { title: 'Sponsor', time: '0:30', seconds: 30, videoId: 'dQw4w9WgXcQ' }));
    const inTree = document.querySelectorAll.bind(document);
    document.querySelectorAll = (selector) => (selector.includes('.ytp-chapter-hover-container')
        ? Array.from({ length: drawn }, () => ({}))
        : inTree(selector));
    document.querySelector = (selector) => (selector.startsWith('video') ? video : null);
    const records = [];
    const globals = { document, getVideoId, YTKitCore, DiagnosticLog: { record: (...entry) => records.push(entry) } };
    const { globalThis: _sandbox, ...declared } = loadDeclarations(['readChapterRows', 'chapterMissLogged', 'readChapters'], globals);
    return { document, video, records, globals: { ...globals, ...declared } };
}

const plain = (chapters) => Array.from(chapters, ({ title, startSeconds }) => [title, startSeconds]);

test('chapters come out once each, in order, for the video being watched', () => {
    const { globals, records } = page();
    assert.deepEqual(plain(globals.readChapters()),
        [['Intro', 0], ['What are neurons?', 67], ['Recap', 917], ['Some final words', 3723]]);
    assert.equal(records.length, 0);
});

test('a row with no start in its link is read from its time, in any language', () => {
    const chapters = CHAPTERS.map((chapter) => ({ ...chapter, seconds: 0 }));
    assert.deepEqual(plain(page({ chapters }).globals.readChapters()).map(([, start]) => start), [0, 67, 917, 3723]);
});

test('chapters the page stopped listing are noted once, and a video without any is not', () => {
    const lost = page({ chapters: [], drawn: 6 });
    lost.globals.readChapters();
    lost.globals.readChapters();
    assert.equal(lost.records.length, 1);
    const none = page({ chapters: [], drawn: 1 });
    none.globals.readChapters();
    assert.equal(none.records.length, 0);
});

function autoSkip(world, patterns, ad = false) {
    let clock = 0;
    const feature = loadFeature('autoSkipChapters', {
        ...world.globals,
        performance: { now: () => (clock += 1000) },
        isAdShowingIn: () => ad,
        appState: { settings: { autoSkipChapterPatterns: patterns } }
    });
    return () => { feature._check(); return world.video.currentTime; };
}

test('Auto-Skip Chapters jumps over a matching chapter and leaves the rest', () => {
    const world = page();
    const check = autoSkip(world, 'intro,recap,sponsor');
    assert.equal(check(), 67);
    assert.equal(check(), 67);
    world.video.currentTime = 920;
    assert.equal(check(), 3723);
    world.video.currentTime = 70;
    assert.equal(check(), 70, 'the last video\'s Sponsor row is not this one\'s');
});

test('Auto-Skip Chapters waits out an ad, and a list still filling in', () => {
    const ad = page();
    assert.equal(autoSkip(ad, 'intro', true)(), 0);
    // Three of four listed: the last one would seem to run to the end of the video.
    const partial = page({ chapters: CHAPTERS.slice(0, 3), drawn: 4 });
    partial.video.currentTime = 920;
    assert.equal(autoSkip(partial, 'recap')(), 920);
});

test('both sets of chapter buttons move to the next and previous chapter', () => {
    for (const [id, next, previous] of [
        ['chapterNavButtons', (f) => f._navigate('next'), (f) => f._navigate('prev')],
        ['chapterJumpButtons', (f) => f._jump(1), (f) => f._jump(-1)]
    ]) {
        const world = page();
        const feature = loadFeature(id, world.globals);
        next(feature);
        assert.equal(world.video.currentTime, 67, id);
        next(feature);
        assert.equal(world.video.currentTime, 917, id);
        previous(feature);
        assert.equal(world.video.currentTime, 67, id);
    }
});

test('Copy Chapters writes one line per chapter with its own title and start', () => {
    let copied = '';
    const world = page();
    const feature = loadFeature('copyChapterMarkdown', {
        ...world.globals,
        VIDEO_ID_PATTERN: /^[\w-]{11}$/,
        navigator: { clipboard: { writeText: async (text) => { copied = text; } } },
        copyTextToClipboard: async (text) => { copied = text; return true; }
    });
    assert.deepEqual(Array.from(feature._extract(), ({ time, title }) => [time, title]), [
        ['0:00', 'Intro'], ['1:07', 'What are neurons?'], ['15:17', 'Recap'], ['1:02:03', 'Some final words']
    ]);
    feature._copy();
    assert.match(copied, /^- \[1:07\]\(https:\/\/youtu\.be\/aircAruvnKk\?t=67\) What are neurons\?$/m);
    assert.match(copied, /^- \[1:02:03\]\(https:\/\/youtu\.be\/aircAruvnKk\?t=3723\)/m);
});

test('Anti-Translate Chapters restores the list and the player label, in the text YouTube wrote', () => {
    const translated = [
        { title: 'Einleitung', time: '0:00', seconds: 0 },
        { title: 'Mitte', time: '1:00', seconds: 60 },
        { title: 'Ende', time: '2:00', seconds: 120 }
    ];
    const world = page({ chapters: translated });
    const label = { textContent: 'Mitte' };
    const lookup = world.document.querySelectorAll;
    world.document.querySelectorAll = (selector) => (selector.includes('ytp-chapter-title-content') ? [label] : lookup(selector));
    const feature = loadFeature('antiTranslateChapters', {
        ...world.globals,
        ...YTKitCore,
        _rw: { ytInitialPlayerResponse: { videoDetails: { shortDescription: '0:00 Intro\n1:00 Middle\n2:00 End' } } }
    });
    feature._process();
    assert.deepEqual(plain(world.globals.readChapters()), [['Intro', 0], ['Middle', 60], ['End', 120]]);
    assert.equal(label.textContent, 'Middle');

    // A replaced text node would leave this title on the next video's row.
    const node = { nodeType: 3, data: 'Mitte' };
    const heading = { childNodes: [node], hasAttribute: () => true, setAttribute(name, value) { this[name] = value; } };
    feature._setTitle(heading, 'Middle');
    assert.equal(node.data, 'Middle');
    assert.equal(heading.title, 'Middle');
    assert.equal(heading.textContent, undefined);
});

test('Anti-Translate Chapters keeps working after moving to another video in the same tab', () => {
    const translated = [
        { title: 'Einleitung', time: '0:00', seconds: 0 },
        { title: 'Mitte', time: '1:00', seconds: 60 },
        { title: 'Ende', time: '2:00', seconds: 120 }
    ];
    const world = page({ chapters: translated });
    let block = '';
    const asked = [];
    let parsed = 0;
    const feature = loadFeature('antiTranslateChapters', {
        ...world.globals,
        ...YTKitCore,
        parseDescriptionChapters: (text) => { parsed += 1; return YTKitCore.parseDescriptionChapters(text); },
        YTKitCore: { ...YTKitCore, readWatchDescription: (_document, id) => { asked.push(id); return block; } },
        // What the page's inline player response answers after an in-app move.
        _rw: { ytInitialPlayerResponse: null }
    });
    feature._process();
    assert.deepEqual(plain(world.globals.readChapters()), [['Einleitung', 0], ['Mitte', 60], ['Ende', 120]],
        'the data block still names the last video');
    block = '0:00 Intro\n1:00 Middle\n2:00 End';
    feature._process();
    assert.deepEqual(plain(world.globals.readChapters()), [['Intro', 0], ['Middle', 60], ['End', 120]]);
    assert.deepEqual([...new Set(asked)], ['aircAruvnKk']);

    parsed = 0;
    feature._process();
    assert.equal(parsed, 0, 'one description is parsed once');
});

test('a chapter row YouTube reuses late for the next video is put right again', () => {
    const translated = [
        { title: 'Einleitung', time: '0:00', seconds: 0 },
        { title: 'Mitte', time: '1:00', seconds: 60 },
        { title: 'Ende', time: '2:00', seconds: 120 }
    ];
    const world = page({ chapters: translated });
    let planned = 0;
    const feature = loadFeature('antiTranslateChapters', {
        ...world.globals,
        ...YTKitCore,
        planChapterRestore: (rows, chapters) => { planned += rows.length; return YTKitCore.planChapterRestore(rows, chapters); },
        _rw: { ytInitialPlayerResponse: { videoDetails: { shortDescription: '0:00 Intro\n1:00 Middle\n2:00 End' } } }
    });
    feature._process();
    planned = 0;
    feature._process();
    assert.equal(planned, 0, 'rows that read right are left alone');

    world.globals.readChapterRows()[1].titleEl.textContent = 'Mitte';
    feature._process();
    assert.deepEqual(plain(world.globals.readChapters()), [['Intro', 0], ['Middle', 60], ['End', 120]]);
});

test('a video without chapters is not parsed again on every page change', () => {
    let parsed = 0;
    const feature = loadFeature('antiTranslateChapters', {
        ...page().globals,
        ...YTKitCore,
        parseDescriptionChapters: () => { parsed += 1; return []; },
        _rw: { ytInitialPlayerResponse: { videoDetails: { shortDescription: 'No times in here' } } }
    });
    assert.equal(feature._readOriginalChapters(), null);
    assert.equal(feature._readOriginalChapters(), null);
    assert.equal(parsed, 1);
});
