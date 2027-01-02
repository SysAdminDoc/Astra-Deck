'use strict';

// YouTube keeps a grid slot's ytd-rich-item-renderer when a feed redraws (a
// chip switch, a re-sort, coming back to the page) and puts a different
// lockup in it. The X button was the first feature caught treating the slot
// as the video that used to be there. These are the others: three hiders that
// judged a slot once, or only heard about new slots, and the bulk actions,
// which remembered a slot per picked video and acted on whatever it held by
// the time a button was pressed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { loadFeature, loadDeclarations, loadDeclarationsFrom } = require('../helpers/monolith');
const { FakeElement, slot, recycle, feedDocument } = require('../helpers/feed-dom');

const A = 'AAAAAAAAAAA';
const B = 'BBBBBBBBBBB';
const C = 'CCCCCCCCCCC';

// The real gate from core/navigation.js: a scoped rule runs only when an
// added element matches its selector or holds a match.
const { collectAddedElements, anyAddedMatchesSelector } = loadDeclarationsFrom(
    fs.readFileSync(path.join(__dirname, '..', '..', 'extension', 'core', 'navigation.js'), 'utf8'),
    ['collectAddedElements', 'anyAddedMatchesSelector']);

function mutationRules() {
    const scoped = new Map();
    const broad = new Map();
    return {
        globals: {
            addScopedMutationRule: (id, selector, fn) => scoped.set(id, { selector, fn }),
            removeScopedMutationRule: (id) => scoped.delete(id),
            addMutationRule: (id, fn) => broad.set(id, fn),
            removeMutationRule: (id) => broad.delete(id)
        },
        /** One observer tick: every broad rule, then the scoped rules the gate lets through. */
        deliver(body, records = []) {
            for (const fn of [...broad.values()]) fn(body);
            const added = collectAddedElements(records);
            for (const { selector, fn } of [...scoped.values()]) {
                if (anyAddedMatchesSelector(added, selector)) fn(body, added);
            }
        }
    };
}

function timers() {
    const pending = [];
    return {
        globals: {
            setTimeout: (fn) => { pending.push(fn); return pending.length; },
            clearTimeout: (id) => { if (id) pending[id - 1] = null; }
        },
        run() {
            const due = pending.splice(0);
            for (const fn of due) fn?.();
        }
    };
}

const shown = (card) => card.style.display !== 'none';

// ── Hide Members Only ───────────────────────────────────────────────────

function membersOnlyFeed() {
    const page = feedDocument();
    const observer = mutationRules();
    const feature = loadFeature('hideMembersOnly', { document: page.document, Element: FakeElement, ...observer.globals });
    return { ...page, observer, feature };
}

test('a slot hidden for a members-only video shows the next video put in it', () => {
    const { feature, observer, body, grid } = membersOnlyFeed();
    const first = grid.appendChild(slot('MMMMMMMMMMM', { membersOnly: true }));
    const second = grid.appendChild(slot(A));
    feature.init();
    assert.equal(shown(first), false, 'the members-only video starts hidden');
    assert.equal(shown(second), true);

    // A chip switch: both slots stay and are dealt new videos.
    observer.deliver(body, [recycle(first, B), recycle(second, 'NNNNNNNNNNN', { membersOnly: true })]);
    assert.equal(shown(first), true, 'the ordinary video now in that slot is not left as a gap');
    assert.equal(shown(second), false, 'a members-only video dealt into a reused slot is hidden');
});

test('a members-only badge that arrives after its card still hides the card', () => {
    const { feature, observer, body, grid } = membersOnlyFeed();
    const late = grid.appendChild(slot(A));
    feature.init();
    assert.equal(shown(late), true);

    const badge = new FakeElement('yt-badge-view-model');
    badge.textContent = 'Members only';
    const inner = late.querySelector('.ytLockupViewModelHost');
    inner.appendChild(badge);
    observer.deliver(body, [{ type: 'childList', target: inner, addedNodes: [badge] }]);
    assert.equal(shown(late), false);
});

test('a members-only card is hidden whatever language its badge is written in', () => {
    const { feature, grid } = membersOnlyFeed();
    const german = grid.appendChild(slot('MMMMMMMMMMM', { membersOnly: 'Nur für Kanalmitglieder' }));
    const japanese = grid.appendChild(slot('JJJJJJJJJJJ', { membersOnly: 'メンバー限定' }));
    const ordinary = grid.appendChild(slot(A));
    // A plain badge on an ordinary video ("Neu") is not the commerce style.
    ordinary.querySelector('.ytLockupViewModelHost')
        .appendChild(new FakeElement('yt-badge-view-model', { class: 'ytBadgeViewModelHost' }))
        .appendChild(new FakeElement('badge-shape', { class: 'ytBadgeShapeHost ytBadgeShapeDefault' }))
        .textContent = 'Neu';
    feature.init();
    assert.equal(shown(german), false, 'the German members-only badge hides its card');
    assert.equal(shown(japanese), false, 'so does the Japanese one');
    assert.equal(shown(ordinary), true, 'an ordinary badge leaves the card alone');
});

// ── Remove Shorts ───────────────────────────────────────────────────────

test('a slot hidden as a Short shows the regular video that replaces it, without a navigation', () => {
    const { document, body, grid } = feedDocument();
    const observer = mutationRules();
    const { findShortsHideTarget } = loadDeclarations(['SHORTS_SECTION_CONTAINERS', 'findShortsHideTarget']);
    const feature = loadFeature('removeAllShorts', {
        document,
        HTMLElement: FakeElement,
        window: { location: { pathname: '/' } },
        findShortsHideTarget,
        isWatchPagePath: () => false,
        ...observer.globals
    });
    const reused = grid.appendChild(new FakeElement('ytd-rich-item-renderer'));
    reused.appendChild(new FakeElement('ytm-shorts-lockup-view-model'))
        .appendChild(new FakeElement('a', { href: '/shorts/SSSSSSSSSSS' }));
    const regular = grid.appendChild(slot(A));
    feature.init();
    assert.equal(shown(reused), false, 'the Short starts hidden');
    assert.equal(shown(regular), true);

    observer.deliver(body, [recycle(reused, B)]);
    assert.equal(shown(reused), true, 'a regular video dealt into the slot must not stay invisible');
    assert.equal(reused.dataset.ytkitShortsHidden, undefined);
    assert.ok(feature._testHideAttributionCalls.some((call) => call.element === reused && call.hidden === false),
        'and the slot stops counting as hidden by this feature');
});

// ── Hide Collaborations ─────────────────────────────────────────────────

function collaborationFeed(count) {
    const page = feedDocument();
    const observer = mutationRules();
    const clock = timers();
    const feature = loadFeature('hideCollaborations', {
        document: page.document,
        window: { location: { pathname: '/feed/subscriptions' } },
        DiagnosticLog: { record() {} },
        ...clock.globals,
        ...observer.globals
    });
    for (let index = 0; index < count; index += 1) page.grid.appendChild(slot(`plain${String(index).padStart(6, '0')}`));
    const hidden = (card) => card.classList.contains(feature._HIDDEN_CLASS);
    return { ...page, observer, clock, feature, hidden };
}

test('a collaboration that loads as you scroll the Subscriptions grid is hidden', () => {
    // The grid is a ytd-rich-grid-renderer. The feature watched a section
    // list for new cards, which the grid layout doesn't have, so it only ever
    // judged the cards that were there when the page opened.
    const { feature, observer, clock, body, grid, hidden } = collaborationFeed(8);
    feature.init();

    const batch = [slot('nextplain01'), slot('collab00001', { collaboration: true }), slot('nextplain02')];
    batch.forEach((card) => grid.appendChild(card));
    observer.deliver(body, [{ type: 'childList', target: grid, addedNodes: batch }]);
    clock.run();
    assert.deepEqual(batch.map(hidden), [false, true, false]);
});

test('a reused Subscriptions slot is judged for the video now in it', () => {
    const { feature, observer, clock, body, grid, hidden } = collaborationFeed(8);
    const reused = grid.appendChild(slot('collab00001', { collaboration: true }));
    const plain = grid.children[0];
    feature.init();
    assert.equal(hidden(reused), true);

    observer.deliver(body, [recycle(reused, A), recycle(plain, 'collab00002', { collaboration: true })]);
    clock.run();
    assert.equal(hidden(reused), false, 'an ordinary upload dealt into the slot is shown');
    assert.equal(hidden(plain), true, 'a collaboration dealt into a reused slot is hidden');

    // The stacked avatars can also land after the card they belong to.
    const late = grid.children[1];
    const avatars = new FakeElement('yt-avatar-stack-view-model');
    late.querySelector('.ytLockupViewModelHost').appendChild(avatars);
    observer.deliver(body, [{ type: 'childList', target: late, addedNodes: [avatars] }]);
    clock.run();
    assert.equal(hidden(late), true);
});

// ── Bulk Card Actions ───────────────────────────────────────────────────

function bulkFeed(extraGlobals = {}) {
    const page = feedDocument();
    const observer = mutationRules();
    const hiddenCalls = [];
    const menuOpenedOn = [];
    const feedbackSent = [];
    const videoHider = {
        _addHiddenVideos: (ids) => hiddenCalls.push([...ids]),
        _removeHiddenVideos() {},
        _addAllowedVideos() {},
        _processAllVideos() {}
    };
    const feature = loadFeature('bulkCardActions', {
        document: page.document,
        Element: FakeElement,
        URL,
        location: { href: 'https://www.youtube.com/' },
        navigator: {},
        getFeatureById: () => videoHider,
        registerCornerStackElement: () => () => {},
        _refreshCornerStack() {},
        storageReadJSON: (_key, fallback) => fallback,
        storageWriteJSON() {},
        setTimeout: (fn) => { fn(); return 0; },
        ...observer.globals,
        ...extraGlobals
    });
    const shownVideo = (card) => new URL(card.querySelector('a').href).searchParams.get('v');
    // YouTube's shared popup, open while a card's menu is showing.
    const dropdown = page.body.appendChild(new FakeElement('tp-yt-iron-dropdown'));
    let menuOpen = false;
    dropdown.getBoundingClientRect = () => (menuOpen ? { width: 230, height: 336 } : { width: 0, height: 0 });
    page.body.addEventListener('click', () => { menuOpen = false; });
    /** The card's three-dot button. Opening it is the first step of native feedback. */
    const giveMenu = (card) => {
        const button = card.children[0].appendChild(new FakeElement('ytd-menu-renderer'))
            .appendChild(new FakeElement('button'));
        button.addEventListener('click', () => {
            menuOpenedOn.push(shownVideo(card));
            menuOpen = true;
        });
        return card;
    };
    // YouTube's "Not interested" item in the open menu.
    const item = dropdown.appendChild(new FakeElement('ytd-menu-service-item-renderer'));
    item.data = { icon: { iconType: 'NOT_INTERESTED' } };
    item.addEventListener('click', () => {
        feedbackSent.push(menuOpenedOn.at(-1));
        menuOpen = false;
    });

    const first = giveMenu(page.grid.appendChild(slot(A)));
    const second = giveMenu(page.grid.appendChild(slot(B)));
    feature.init();
    feature._toggleBtn.click();
    const pick = (card) => page.document.fire('click', {
        target: card.querySelector('a'), preventDefault() {}, stopPropagation() {}
    });
    const press = (label) => feature._actionBar.children.find((button) => button.textContent === label).click();
    const count = () => feature._actionBar.querySelector('[data-role="count"]').textContent;
    const settle = () => new Promise((resolve) => setImmediate(resolve));
    return { ...page, observer, feature, first, second, hiddenCalls, menuOpenedOn, feedbackSent, giveMenu, item, pick, press, count, settle };
}

test('Hide acts on the picked videos still on screen, not on what replaced one of them', () => {
    const h = bulkFeed();
    h.pick(h.first);
    h.pick(h.second);
    assert.equal(h.count(), '2 selected');

    recycle(h.second, C);
    h.press('Hide');
    assert.deepEqual(h.hiddenCalls, [[A]]);
    assert.equal(h.second.classList.contains('ytkit-video-hidden'), false, 'the video that took the slot stays');
    assert.equal(h.second.dataset.ytkitBulkSelected, undefined);
});

test('a slot loses its selected outline when its video changes', () => {
    const h = bulkFeed();
    h.pick(h.second);
    recycle(h.second, C);
    h.observer.deliver(h.body, []);
    assert.equal(h.second.dataset.ytkitBulkSelected, undefined, 'nobody picked the video now in that slot');
    assert.equal(h.count(), '0 selected');

    h.pick(h.second);
    h.press('Hide');
    assert.deepEqual(h.hiddenCalls, [[C]], 'picking it again picks the video that is there');
});

test('Not interested is never sent for a video that replaced a picked one', async () => {
    const h = bulkFeed();
    h.pick(h.first);
    h.pick(h.second);
    // YouTube redraws the row while the first card's feedback is going out.
    h.item.addEventListener('click', () => {
        if (h.feedbackSent.length !== 1) return;
        recycle(h.second, C);
        h.giveMenu(h.second);
    });

    h.press('Not interested');
    await h.settle();
    assert.deepEqual(h.menuOpenedOn, [A], 'the menu of the video that took the slot is never opened');
    assert.deepEqual(h.feedbackSent, [A]);
    assert.deepEqual(h.hiddenCalls, [[A, B]], 'both picks are still hidden here, by their own ids');
    assert.equal(h.second.classList.contains('ytkit-video-hidden'), false);
});

test('Save to playlist appears only signed in and saves the picks in one request', async () => {
    const calls = [];
    const toasts = [];
    const session = {
        signedIn: false,
        hasSignedInCookies() { return this.signedIn; },
        async listSaveTargets(ids) {
            calls.push(['list', ids]);
            return [
                { playlistId: 'PLfull', title: 'Full', hasAll: true },
                { playlistId: 'PLmine', title: 'Mine', hasAll: false }
            ];
        },
        async addVideos(playlistId, ids) {
            calls.push(['add', playlistId, ids]);
            return ids.length;
        }
    };
    const h = bulkFeed({
        YTKitCore: { InnertubeSession: session },
        TranscriptService: { _getInnertubeApiKey: () => '0123456789abcdefghij' },
        describeFailureCause: (error) => error.message,
        showToast: (message) => toasts.push(message)
    });
    const save = () => h.feature._actionBar.children.find((button) => button.textContent === 'Save to playlist');
    h.pick(h.first);
    assert.equal(save().hidden, true, 'signed out, the button stays hidden');

    session.signedIn = true;
    h.pick(h.second);
    assert.equal(save().hidden, false);
    save().click();
    await h.settle();
    const items = h.feature._playlistMenu.children;
    assert.deepEqual(items.map((item) => [item.textContent, item.disabled]),
        [['Full (has them all)', true], ['Mine', false]]);
    items[1].click();
    await h.settle();

    // The id arrays are built inside the feature's sandbox realm.
    assert.deepEqual(JSON.parse(JSON.stringify(calls)), [['list', [A, B]], ['add', 'PLmine', [A, B]]]);
    assert.equal(h.feature._playlistMenu, null);
    assert.equal(h.count(), '0 selected');
    assert.equal(toasts.at(-1), 'Videos saved to Mine: 2');
});

test('Save to playlist never saves a video unpicked while the playlists loaded', async () => {
    const calls = [];
    let listed;
    const session = {
        hasSignedInCookies: () => true,
        listSaveTargets: (ids) => new Promise((resolve) => {
            calls.push(['list', ids]);
            listed = () => resolve([{ playlistId: 'PLmine', title: 'Mine', hasAll: false }]);
        }),
        async addVideos(playlistId, ids) {
            calls.push(['add', playlistId, ids]);
            return ids.length;
        }
    };
    const h = bulkFeed({
        YTKitCore: { InnertubeSession: session },
        TranscriptService: { _getInnertubeApiKey: () => '0123456789abcdefghij' },
        describeFailureCause: (error) => error.message,
        showToast() {}
    });
    h.pick(h.first);
    h.feature._actionBar.children.find((button) => button.textContent === 'Save to playlist').click();
    await h.settle();
    h.pick(h.first);
    h.pick(h.second);
    listed();
    await h.settle();
    assert.ok(h.feature._playlistMenu, 'the playlists are listed');
    h.feature._playlistMenu.children[0].click();
    await h.settle();
    assert.deepEqual(JSON.parse(JSON.stringify(calls)).filter(([kind]) => kind === 'add'), [],
        'A was unpicked before the playlist was chosen');
    assert.equal(h.count(), '1 selected', 'B stays picked');
});
