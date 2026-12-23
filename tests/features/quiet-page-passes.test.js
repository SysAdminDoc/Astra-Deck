'use strict';

// Features run again after every page change. One that redraws something that
// was already right makes a page change of its own, so it never stops, and each
// round runs every other feature too.

const assert = require('node:assert/strict');
const test = require('node:test');
const { loadFeature, fakeTreeDocument } = require('../helpers/monolith');

function harness(id, documentRef, extra = {}) {
    let rule = null;
    let timers = [];
    const feature = loadFeature(id, {
        document: documentRef,
        isWatchPagePath: () => true,
        addMutationRule: (_id, fn) => { rule = fn; fn(); },
        removeMutationRule: () => { rule = null; },
        addNavigateRule: () => {},
        removeNavigateRule: () => {},
        setTimeout: (fn) => { const timer = { fn }; timers.push(timer); return timer; },
        clearTimeout: (timer) => { timers = timers.filter((entry) => entry !== timer); },
        ...extra
    });
    return {
        feature,
        pageChange: () => rule?.(),
        settle() { const due = timers; timers = []; due.forEach((timer) => timer.fn()); return due.length; }
    };
}

function ownerRow(documentRef, count) {
    const name = documentRef.createElement('ytd-channel-name');
    name.id = 'channel-name';
    const link = documentRef.createElement('a');
    name.appendChild(link);
    link.closest = () => name;
    const subs = documentRef.createElement('span');
    subs.id = 'owner-sub-count';
    subs.textContent = count;
    return { name, link, subs };
}

test('the subscriber count badge stays put until the count or the channel changes', () => {
    let row;
    const documentRef = fakeTreeDocument((selector) => {
        if (selector.startsWith('#owner #channel-name a')) return row.link;
        if (selector.startsWith('#owner #owner-sub-count')) return row.subs;
        return null;
    });
    row = ownerRow(documentRef, '6.2M subscribers');
    documentRef.body.append(row.name, row.subs);
    const { feature, pageChange, settle } = harness('channelSubCount', documentRef);
    const badges = () => row.name.querySelectorAll('.ytkit-sub-count-badge');

    feature.init();
    settle();
    assert.equal(badges().length, 1);
    const first = badges()[0];
    assert.equal(first.textContent, '6.2M subscribers');

    pageChange();
    settle();
    assert.equal(badges().length, 1);
    assert.ok(badges()[0] === first, 'a page change elsewhere must not redraw the badge');

    row.subs.textContent = '6.3M subscribers';
    pageChange();
    settle();
    assert.deepEqual(badges().map((badge) => badge.textContent), ['6.3M subscribers']);

    const old = row;
    row = ownerRow(documentRef, '6.3M subscribers');
    documentRef.body.append(row.name, row.subs);
    pageChange();
    settle();
    assert.equal(badges().length, 1, 'a new channel row gets the badge even when the count reads the same');
    assert.equal(old.name.querySelectorAll('.ytkit-sub-count-badge').length, 0);

    row.subs.textContent = '';
    pageChange();
    settle();
    assert.equal(badges().length, 0, 'no count means no badge');
});

test('Adaptive Live Layout reads the live badge once for a burst of page changes', () => {
    let badge = null;
    let styleReads = 0;
    let shown = 'inline-block';
    const documentRef = fakeTreeDocument((selector) => (selector === '.ytp-live-badge' ? badge : null));
    const { feature, pageChange, settle } = harness('adaptiveLiveLayout', documentRef, {
        window: { getComputedStyle: () => { styleReads += 1; return { display: shown }; } }
    });
    const live = () => documentRef.body.classList.contains('ytkit-adaptive-live');

    feature.init();
    settle();
    assert.equal(live(), false, 'no badge, not live');

    badge = documentRef.createElement('span');
    for (let i = 0; i < 40; i += 1) pageChange();
    assert.equal(styleReads, 0, 'nothing is read while the page is still changing');
    assert.equal(settle(), 1);
    assert.equal(styleReads, 1);
    assert.equal(live(), true);

    shown = 'none';
    pageChange();
    settle();
    assert.equal(live(), false, 'YouTube hides the badge once the stream is over');

    shown = 'inline-block';
    pageChange();
    feature.destroy();
    assert.equal(settle(), 0, 'a check still waiting must go when the feature is switched off');
    assert.equal(live(), false);
});
