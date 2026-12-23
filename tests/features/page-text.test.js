'use strict';

// Features that change words YouTube drew itself. YouTube keeps the text nodes
// it made and writes the next video's words into them, so a feature that swaps
// them out leaves the old title on the page, or gets the new one added behind it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { loadFeature, fakeNode, fakeTreeDocument, pageText } = require('../helpers/monolith');

const { writePageText } = pageText;

const text = (data) => ({ nodeType: 3, data });

// An element with real text nodes, which the shared fakeNode doesn't have.
function el(tag, attributes, ...parts) {
    const node = fakeNode({ tag, attributes });
    node.nodeType = 1;
    node.childNodes = parts;
    parts.forEach((part) => { part.parentElement = node; });
    node.contains = (other) => {
        for (let at = other; at; at = at.parentElement) if (at === node) return true;
        return false;
    };
    node.querySelector = (selector) => {
        for (const child of node.childNodes.filter((part) => part.nodeType === 1)) {
            const found = child.matches(selector) ? child : child.querySelector(selector);
            if (found) return found;
        }
        return null;
    };
    Object.defineProperty(node, 'textContent', {
        get: () => node.childNodes.map((part) => (part.nodeType === 3 ? part.data : part.textContent)).join(''),
        set: (value) => { node.childNodes = [text(String(value))]; }
    });
    return node;
}

test('new words go into the text node YouTube made, and come back out', () => {
    const run = text('Un titulo');
    const title = el('yt-formatted-string', {}, run);
    const undo = writePageText(title, 'A title');
    assert.equal(title.childNodes[0] === run, true);
    assert.equal(run.data, 'A title');
    undo();
    assert.equal(run.data, 'Un titulo');

    const undoLate = writePageText(title, 'A title');
    run.data = 'The next video';
    undoLate();
    assert.equal(run.data, 'The next video', 'YouTube wrote here since, so there is nothing to put back');
});

test('a hashtag link in a title stays a link', () => {
    const link = el('a', { href: '/hashtag/big' }, text('#BIG'));
    const title = el('yt-formatted-string', {}, link, text(' DAY OUT'));

    const undo = writePageText(title, '#Big Day Out');
    assert.equal(link.textContent, '#Big');
    assert.equal(title.childNodes[1].data, ' Day Out');
    undo();
    assert.equal(title.textContent, '#BIG DAY OUT');

    writePageText(title, 'Un gran dia fuera #grande');
    assert.equal(link.textContent, '', 'a title of another length has no part that belongs to the link');
    assert.equal(title.childNodes[1].data, 'Un gran dia fuera #grande');
});

// ── Normalize Clickbait Titles ──────────────────────────────────────────────

const card = (words, attributes = {}) => {
    const run = text(words);
    return { run, link: el('a', { class: 'ytLockupMetadataViewModelTitle', ...attributes }, el('span', { class: 'ytAttributedStringHost' }, run)) };
};

function normalizer(...titles) {
    const documentRef = fakeTreeDocument(() => null);
    documentRef.querySelectorAll = (selector) => titles.filter((node) => String(selector).split(', ').some((part) => {
        const compounds = part.replace(/:not\([^)]*\)/g, '').split(' ');
        return node.matches(compounds.at(-1)) && !node.matches('.daCustomTitle');
    }));
    const feature = loadFeature('titleNormalization', { document: documentRef });
    feature.init();
    return feature;
}

test('a shouted title on a current video card is calmed down, and comes back when the switch goes off', () => {
    const shouted = card('I SURVIVED 50 HOURS IN PRISON', { title: 'from YouTube' });
    const calm = card('How to build a chair');
    const crowd = card('A DEARROW TITLE', { class: 'ytLockupMetadataViewModelTitle daCustomTitle' });
    const feature = normalizer(shouted.link, calm.link, crowd.link);

    assert.equal(shouted.run.data, 'I Survived 50 Hours In Prison');
    assert.equal(shouted.link.title, 'I SURVIVED 50 HOURS IN PRISON', 'the hover shows the title as written');
    assert.equal(calm.run.data, 'How to build a chair');
    assert.equal(calm.link.hasAttribute('title'), false);
    assert.equal(crowd.run.data, 'A DEARROW TITLE');

    feature.destroy();
    assert.equal(shouted.run.data, 'I SURVIVED 50 HOURS IN PRISON');
    assert.equal(shouted.link.title, 'from YouTube');
});

test('turning off the lower of two rewrites hands the words back for the upper one to look at', () => {
    const run = text('Un titulo');
    const title = el('yt-formatted-string', {}, run);
    const undoOriginal = writePageText(title, 'THE TITLE');
    const undoCalm = writePageText(title, 'The Title');
    undoOriginal();
    assert.equal(run.data, 'Un titulo', 'the shouted title it was made from is gone too');
    undoCalm();
    assert.equal(run.data, 'Un titulo');

    const undoFirst = writePageText(title, 'THE TITLE');
    writePageText(title, 'The Title')();
    assert.equal(run.data, 'THE TITLE', 'the upper one off leaves the lower one alone');
    undoFirst();
    assert.equal(run.data, 'Un titulo');
});

test('a reused row keeps the hover text YouTube gave its new video', () => {
    const { run, link } = card('INSANE CAR CRASH', { title: 'INSANE CAR CRASH' });
    const feature = normalizer(link);
    run.data = 'How to bake bread';
    link.setAttribute('title', 'How to bake bread');
    feature._processAll();
    assert.equal(link.getAttribute('title'), 'How to bake bread');
    feature.destroy();
    assert.equal(link.getAttribute('title'), 'How to bake bread');
});

test('a card reused for another video drops the first one\'s title', () => {
    const { run, link } = card('THE FIRST VIDEO');
    const feature = normalizer(link);
    assert.equal(run.data, 'The First Video');

    run.data = 'A quiet second video';
    feature._processAll();
    assert.equal(run.data, 'A quiet second video');
    assert.equal(link.hasAttribute('title'), false, 'the hover was the first video\'s');

    run.data = 'THE THIRD VIDEO';
    feature._processAll();
    assert.equal(run.data, 'The Third Video');
    feature.destroy();
    assert.equal(run.data, 'THE THIRD VIDEO');
});

test('title case keeps acronyms, numerals and mixed-case words, and nothing else', () => {
    const feature = loadFeature('titleNormalization', { document: fakeTreeDocument(() => null) });
    for (const [shouted, calm] of [
        ['THIS IS THE BEST DAY OF MY LIFE!', 'This Is The Best Day Of My Life!'],
        ['DON\'T DO THIS AT HOME', 'Don\'t Do This At Home'],
        ['NASA\'S NEW ROCKET BEATS THE USA', 'NASA\'s New Rocket Beats The USA'],
        ['MY TV EXPLODED IN ROCKY IV', 'My TV Exploded In Rocky IV'],
        ['MR. BEAN BUILT AN iPhone FACTORY', 'Mr. Bean Built An iPhone Factory'],
        ['ÉTÉ À PARIS EN 4K', 'Été À Paris En 4K'],
        ['ПРИВЕТ МИР', 'ПРИВЕТ МИР'],
        ['A Normal Title With NASA', 'A Normal Title With NASA']
    ]) assert.equal(feature._toTitleCase(shouted), calm);
});

// ── Precise View Counts ─────────────────────────────────────────────────────

const VIDEO = 'dQw4w9WgXcQ';
const NEXT = 'aaaaaaaaaaa';

function loadCore() {
    const context = { Intl };
    context.globalThis = context;
    vm.createContext(context);
    for (const file of ['text-metrics.js', 'date-time.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'core', file), 'utf8'), context);
    }
    return { ...context.YTKitCore, formatLocale: () => 'en-US' };
}

const dataBlock = (id, views) => ({
    textContent: JSON.stringify({
        '@type': 'VideoObject',
        embedUrl: `https://www.youtube.com/embed/${id}`,
        interactionStatistic: [
            { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: '7' },
            { '@type': 'InteractionCounter', interactionType: 'https://schema.org/WatchAction', userInteractionCount: String(views) }
        ]
    })
});

// The line under today's watch title, with the player response still
// describing the first video the tab opened.
function watchPage(shown, views) {
    const run = text(shown);
    const line = el('yt-formatted-string', { id: 'info' }, el('span', {}, run), el('span', {}, text('5 years ago')));
    const page = { run, line, videoId: VIDEO, blocks: [], rules: new Map() };
    const documentRef = fakeTreeDocument(() => null);
    documentRef.querySelector = (selector) => (selector === 'ytd-watch-metadata yt-formatted-string#info' ? line : null);
    documentRef.querySelectorAll = (selector) => {
        if (selector.includes('ld+json')) return page.blocks;
        const count = line.querySelector('span');
        return selector === '[data-ytkit-precise]' && count.hasAttribute('data-ytkit-precise') ? [count] : [];
    };
    page.timers = [];
    page.feature = loadFeature('preciseViewCounts', {
        document: documentRef,
        _rw: { ytInitialPlayerResponse: { videoDetails: { videoId: VIDEO, viewCount: String(views) } } },
        getVideoId: () => page.videoId,
        addMutationRule: (id, rule) => page.rules.set(`change:${id}`, rule),
        addNavigateRule: (id, rule) => page.rules.set(`navigate:${id}`, rule),
        setTimeout: (callback) => page.timers.push(callback),
        clearTimeout: () => { page.timers.length = 0; },
        YTKitCore: loadCore()
    });
    page.feature._renderExactUploadDate = () => {};
    page.settle = () => { while (page.timers.length) page.timers.shift()(); };
    page.feature.init();
    page.settle();
    return page;
}

test('the full view count replaces the short one in YouTube\'s own line', () => {
    const page = watchPage('1.2M views', 1234567);
    assert.equal(page.run.data, '1,234,567 views');
    assert.equal(page.line.textContent, '1,234,567 views5 years ago', 'the date beside it is untouched');
    page.feature.destroy();
    assert.equal(page.run.data, '1.2M views');
});

test('folding the description brings the full count back, and an open one is left alone', () => {
    const page = watchPage('1.2M views', 1234567);
    page.run.data = '1,234,601 views';
    page.rules.get('change:preciseViews')();
    page.settle();
    assert.equal(page.run.data, '1,234,601 views', 'YouTube\'s own full count can be newer');

    page.run.data = '1.2M views';
    page.rules.get('change:preciseViews')();
    page.settle();
    assert.equal(page.run.data, '1,234,567 views');
    page.rules.get('change:preciseViews')();
    assert.equal(page.timers.length, 0, 'a finished line asks for no more work');
});

test('the next video in the tab gets its own count, not the first one\'s', () => {
    const page = watchPage('1.2M views', 1234567);
    page.videoId = NEXT;
    page.rules.get('navigate:preciseViews')();
    page.run.data = '1.1M views';
    page.settle();
    assert.equal(page.run.data, '1.1M views', 'nothing on the page names this video\'s count yet');

    page.blocks = [dataBlock(VIDEO, 1234567), dataBlock(NEXT, 1100042)];
    page.run.data = '1.1M views ';
    page.rules.get('change:preciseViews')();
    page.settle();
    assert.equal(page.run.data, '1,100,042 views');
});

test('a count that lands after the line does is still picked up, and a missing one isn\'t chased for good', () => {
    const page = watchPage('1.2M views', 1234567);
    page.videoId = NEXT;
    page.rules.get('navigate:preciseViews')();
    page.run.data = '1.1M views';
    page.timers.shift()();
    assert.equal(page.run.data, '1.1M views');
    page.blocks = [dataBlock(NEXT, 1100042)];
    page.settle();
    assert.equal(page.run.data, '1,100,042 views');

    page.videoId = 'bbbbbbbbbbb';
    page.rules.get('navigate:preciseViews')();
    page.run.data = '3K views';
    let looks = 0;
    while (page.timers.length && looks < 50) { page.timers.shift()(); looks += 1; }
    assert.equal(looks <= 6, true, `${looks} looks`);
});

test('a stream\'s watching count is not replaced by its total views', () => {
    const page = watchPage('1.2K watching now', 1234567);
    assert.equal(page.run.data, '1.2K watching now');
});
