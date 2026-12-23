'use strict';

// YouTube fills the comment elements it already has with other comments when
// the sort changes. Nothing is added to the page then, so whatever Astra put on
// a comment stayed behind on someone else's.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { loadFeature, loadDeclarationsFrom, fakeTreeDocument } = require('../helpers/monolith');

const navigation = loadDeclarationsFrom(
    fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'core', 'navigation.js'), 'utf8'),
    ['changesNothing', 'collectAddedElements']);

function commentPage() {
    const documentRef = fakeTreeDocument();
    const el = (tag, id, parent, text = '') => {
        const node = documentRef.createElement(tag);
        if (id) node.id = id;
        if (text) node.textContent = text;
        parent?.appendChild(node);
        node.after = (next) => parent.insertBefore(next, node.nextSibling || null);
        return node;
    };
    const link = (node, href) => { node.setAttribute('href', href); };
    const owner = el('a', '', el('ytd-video-owner-renderer', '', documentRef.body));
    link(owner, '/@TheChannel');
    const comments = el('ytd-comments', 'comments', documentRef.body);

    function addComment(data) {
        const thread = el('ytd-comment-thread-renderer', '', comments);
        const comment = el('ytd-comment-view-model', 'comment', thread);
        const author = el('a', 'author-text', comment);
        const time = el('span', 'published-time-text', comment);
        const when = el('a', '', time);
        const text = el('yt-attributed-string', 'content-text', el('div', 'content', comment));
        const votes = el('span', 'vote-count-middle', comment);
        const slot = {
            thread, comment, author, when, text, votes,
            badge: null,
            /** What YouTube does to the same elements after a new sort. */
            show({ id, by, body = 'Une phrase assez longue.', likes = '3', badge = '' }) {
                link(author, by);
                link(when, `/watch?v=abc&lc=${id}`);
                // It leaves text alone once anything else has written there.
                if (text.textContent === (slot.body || '')) text.textContent = body;
                slot.body = body;
                votes.textContent = likes;
                slot.badge?.remove();
                slot.badge = badge ? el('ytd-author-comment-badge-renderer', '', comment) : null;
                if (badge === 'creator') slot.badge.setAttribute('creator', '');
            }
        };
        slot.show(data);
        return slot;
    }
    return { documentRef, addComment, owner };
}

function load(id, page, extra = {}) {
    let broad = null;
    let scoped = null;
    const feature = loadFeature(id, {
        document: page.documentRef,
        HTMLElement: Object,
        HTMLAnchorElement: Object,
        URL,
        location: { origin: 'https://www.youtube.com' },
        getComputedStyle: () => ({ color: 'rgb(1, 2, 3)', font: '14px Roboto', letterSpacing: 'normal', whiteSpace: 'pre-wrap' }),
        addMutationRule: (_id, fn) => { broad = fn; },
        removeMutationRule: () => { broad = null; },
        addScopedMutationRule: (_id, _selector, fn) => { scoped = fn; },
        removeScopedMutationRule: () => { scoped = null; },
        ...extra
    });
    return {
        feature,
        /** One observer batch for a comment whose link has changed. */
        resorted(...slots) {
            const added = navigation.collectAddedElements(slots.map((slot) => (
                { type: 'attributes', attributeName: 'href', target: slot.when })));
            broad?.(page.documentRef.body);
            scoped?.(page.documentRef.body, added);
        }
    };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a comment element that shows another comment counts as new, any other link does not', () => {
    const page = commentPage();
    const lead = page.addComment({ id: 'one', by: '/@first' });
    const reply = page.documentRef.createElement('ytd-comment-view-model');
    const time = page.documentRef.createElement('span');
    time.id = 'published-time-text';
    const when = page.documentRef.createElement('a');
    time.appendChild(when);
    reply.appendChild(time);
    lead.thread.appendChild(reply);

    const record = (target, oldValue) => ({ type: 'attributes', attributeName: 'href', target, oldValue });
    assert.equal(navigation.changesNothing(record(lead.when, '/watch?v=abc&lc=zero')), false);
    assert.equal(navigation.changesNothing(record(lead.when, '/watch?v=abc&lc=one')), true, 'the same link written again');
    assert.equal(navigation.changesNothing(record(lead.author, '/@zero')), true, 'links elsewhere must not wake the features');

    const added = navigation.collectAddedElements([record(lead.when), record(when)]);
    assert.deepEqual(Array.from(added, (node) => node === lead.thread ? 'thread' : node === reply ? 'reply' : 'other'),
        ['thread', 'reply'], 'a thread is judged by its first comment, a reply on its own');
});

test('the name beside a handle leaves with the commenter it belongs to', async () => {
    const page = commentPage();
    const slot = page.addComment({ id: 'one', by: '/@first' });
    const requests = [];
    const { feature, resorted } = load('enableHandleRevealer', page, {
        waitForElement: () => () => {},
        AbortController,
        setTimeout: () => 1,
        clearTimeout: () => {},
        fetch: (url) => new Promise((resolve) => requests.push({
            url, answer: (name) => resolve({ ok: true, text: async () => `<meta property="og:title" content="${name}">` })
        }))
    });
    const manager = page.documentRef.createElement('div');
    manager.id = 'page-manager';
    manager.appendChild(page.documentRef.querySelector('ytd-comments'));
    page.documentRef.body.appendChild(manager);
    const names = () => slot.author.querySelectorAll('span').map((span) => span.textContent);

    feature.init();
    requests[0].answer('First Person');
    await settle();
    assert.deepEqual(names(), ['( First Person )']);

    slot.show({ id: 'two', by: '/@second' });
    resorted(slot);
    assert.deepEqual(names(), [], 'the first commenter\'s name must not stand beside the second\'s handle');

    slot.show({ id: 'three', by: '/@third' });
    resorted(slot);
    requests[1].answer('Second Person');
    await settle();
    assert.deepEqual(names(), [], 'an answer that comes late belongs to nobody here');
    requests[2].answer('Third Person');
    await settle();
    assert.deepEqual(names(), ['( Third Person )']);

    slot.show({ id: 'one', by: '/@first' });
    resorted(slot);
    assert.deepEqual(names(), ['( First Person )'], 'a name already known comes back at once');
    assert.equal(requests.length, 3);
});

test('a translation never touches YouTube\'s own text and leaves with its comment', async () => {
    const page = commentPage();
    const slot = page.addComment({ id: 'one', by: '/@first', body: 'Ceci est un commentaire.' });
    const { feature, resorted } = load('commentTranslate', page, {
        appState: { settings: { commentTranslateTarget: 'en' } },
        getFeatureById: () => null
    });
    feature._hasTranslatorApi = () => true;
    let release = null;
    feature._translator_ = async () => ({ translate: (text) => new Promise((resolve) => { release = () => resolve(`EN(${text})`); }) });
    const button = () => slot.comment.querySelector('.ytkit-ct-btn');
    const press = () => { button().dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} }); return settle(); };
    const translations = () => slot.comment.querySelectorAll('.ytkit-ct-text').filter((view) => !view.hidden).map((view) => view.textContent);

    feature.init();
    await press();
    release();
    await settle();
    assert.deepEqual(translations(), ['EN(Ceci est un commentaire.)']);
    assert.equal(slot.text.textContent, 'Ceci est un commentaire.');
    assert.equal(slot.text.hasAttribute('data-ytkit-ct-off'), true, 'one of the two texts shows at a time');

    slot.show({ id: 'two', by: '/@second', body: 'Une autre phrase, plus longue.' });
    resorted(slot);
    assert.deepEqual(translations(), []);
    assert.equal(slot.text.textContent, 'Une autre phrase, plus longue.');
    assert.equal(slot.text.hasAttribute('data-ytkit-ct-off'), false);
    assert.equal(slot.comment.querySelectorAll('.ytkit-ct-btn').length, 1);
    assert.equal(button().textContent, 'Translate');

    await press();
    slot.show({ id: 'three', by: '/@third', body: 'Et encore une troisième.' });
    release();
    await settle();
    assert.deepEqual(translations(), [], 'a translation that comes late belongs to nobody here');
    resorted(slot);
    assert.equal(button().textContent, 'Translate');

    await press();
    feature.destroy();
    release();
    await settle();
    assert.deepEqual(translations(), []);
    assert.equal(button(), null);
    assert.equal(slot.text.hasAttribute('data-ytkit-ct-off'), false);
});

test('only the video\'s channel is marked as the creator', () => {
    const page = commentPage();
    const slots = {
        verified: page.addComment({ id: '1', by: '/@SomeoneVerified', badge: 'verified' }),
        creator: page.addComment({ id: '2', by: '/@TheChannel', badge: 'creator' }),
        unbadged: page.addComment({ id: '3', by: '/@thechannel' }),
        lookalike: page.addComment({ id: '4', by: '/@Channel' }),
        fan: page.addComment({ id: '5', by: '/@TheChannelFan' })
    };
    const { feature } = load('commentEnhancements', page);
    feature.init();
    const marked = Object.keys(slots).filter((name) => slots[name].comment.dataset.ytkitCreator === '1');
    assert.deepEqual(marked, ['creator', 'unbadged']);
    const labelled = Object.keys(slots).filter((name) => slots[name].comment.querySelector('.ytkit-comment-role-badge'));
    assert.deepEqual(labelled, ['unbadged'], 'YouTube\'s own badge already says it on the other one');
});

test('creator marks and highlighted likes follow the comment, not its place in the list', () => {
    const page = commentPage();
    const slot = page.addComment({ id: 'one', by: '/@TheChannel', likes: '208K' });
    const { feature, resorted } = load('commentEnhancements', page);
    const heat = () => slot.comment.querySelectorAll('.ytkit-heat-indicator').map((mark) => mark.textContent);
    const labels = () => slot.comment.querySelectorAll('.ytkit-comment-role-badge').length;
    feature.init();
    assert.deepEqual(heat(), ['208K']);
    assert.equal(labels(), 1);
    const before = slot.comment.querySelector('.ytkit-heat-indicator');
    resorted();
    assert.ok(slot.comment.querySelector('.ytkit-heat-indicator') === before, 'nothing changed, so nothing is redrawn');

    slot.show({ id: 'two', by: '/@second', likes: '1' });
    resorted(slot);
    assert.deepEqual(heat(), []);
    assert.equal(labels(), 0);
    assert.equal(slot.comment.dataset.ytkitCreator, undefined);

    slot.show({ id: 'three', by: '/@third', likes: '1.2K' });
    resorted(slot);
    assert.deepEqual(heat(), ['1.2K']);

    feature.destroy();
    assert.deepEqual(heat(), []);
    assert.equal(slot.comment.dataset.ytkitEnhanced, undefined);
});

test('a comment search after a new sort reads the comments that are there now', () => {
    const page = commentPage();
    const slot = page.addComment({ id: 'one', by: '/@first', body: 'all about apples' });
    const { feature } = load('commentSearch', page, { isWatchPagePath: () => true });
    feature._input = page.documentRef.createElement('input');
    feature._getThreads = () => [slot.thread];
    slot.thread.textContent = 'all about apples';
    const search = (query) => { feature._input.value = query; feature._applyFilter(); return slot.thread.dataset.ytkitCommentSearchHidden !== '1'; };

    assert.equal(search('apples'), true);
    assert.equal(search(''), true);
    slot.thread.textContent = 'all about pears';
    assert.equal(search('pears'), true);
    assert.equal(search('apples'), false);
});
