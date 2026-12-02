'use strict';

// A saved channel is the same channel on every page. The record rules used to
// resolve a bare channel id or handle as a link relative to the open page, so
// on /@NASA/videos a blocked channel's id became /@NASA/UC..., the record took
// NASA's handle, and the list was saved that way. NASA's videos then opened
// paused behind the "Blocked channel" screen and left the feeds.
// These run the real rules out of ytkit.js with the page address they see.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDeclarations } = require('../helpers/monolith');

const BLOCKED_ID = 'UCSKahHRdCJatNTZpBFh2Ibw';
const BLOCKED_HANDLE = '@JimBreuer';
const PAGE_CHANNEL_ID = 'UCLA_DiR1FfKNvjuUpBHmylQ';
const OTHER_ID = 'UC4QobU6STFB0P71PMvOGN5A';

const PAGES = Object.freeze({
    subscriptions: 'https://www.youtube.com/feed/subscriptions',
    watch: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    home: 'https://www.youtube.com/',
    search: 'https://www.youtube.com/results?search_query=space',
    handleTab: 'https://www.youtube.com/@NASA/videos',
    channelTab: `https://www.youtube.com/channel/${PAGE_CHANNEL_ID}/videos`,
    customTab: 'https://www.youtube.com/c/SomeName/videos'
});

function rulesOn(href) {
    return loadDeclarations([
        'isPlainObject', 'IMPORT_LIMITS', 'YOUTUBE_CHANNEL_ID_PATTERN', 'YOUTUBE_CHANNEL_HANDLE_PATTERN',
        'isYouTubeHostname', 'normalizeChannelUrlCandidate', 'decodeChannelPathSegment',
        'getChannelIdentityFromValue', 'normalizeBlockedChannelRecord', 'getBlockedChannelIdentityKeys',
        'getBlockedChannelDedupeKey', 'sanitizeImportedBlockedChannels'
    ], { URL, window: { location: { href } } });
}

const stored = () => ({
    id: BLOCKED_ID,
    name: "Jim Breuer's Breuniverse",
    channelId: BLOCKED_ID,
    handle: BLOCKED_HANDLE,
    blockedAt: 1764643474000,
    source: 'dom'
});

test('a saved channel reads the same on every page', () => {
    const seen = new Map();
    for (const [page, href] of Object.entries(PAGES)) {
        const record = rulesOn(href).normalizeBlockedChannelRecord(stored());
        assert.equal(record.channelId, BLOCKED_ID, `${page}: the channel id is the saved one`);
        assert.equal(record.handle, BLOCKED_HANDLE, `${page}: the handle is the saved one`);
        seen.set(page, JSON.stringify(record));
    }
    const forms = new Set(seen.values());
    assert.equal(forms.size, 1, `one saved form for every page, got ${[...forms].join(' | ')}`);
});

test('a record known only by its handle keeps that handle on a channel page', () => {
    for (const page of ['handleTab', 'channelTab', 'customTab']) {
        const record = rulesOn(PAGES[page]).normalizeBlockedChannelRecord({ id: BLOCKED_HANDLE, handle: BLOCKED_HANDLE, name: 'Jim' });
        assert.equal(record.handle, BLOCKED_HANDLE, page);
        assert.equal(record.id, BLOCKED_HANDLE, page);
        assert.equal(record.channelId, undefined, `${page}: no channel id comes from the page`);
        assert.equal(record.vanity, undefined, `${page}: no custom name comes from the page`);
    }
});

test('one blocked channel does not make every card on a channel page look blocked', () => {
    for (const page of ['handleTab', 'channelTab', 'customTab']) {
        const rules = rulesOn(PAGES[page]);
        const blockedKeys = new Set(rules.getBlockedChannelIdentityKeys(stored()));
        // What a card on that page gives: the lockup's own channel id and handle.
        const cardKeys = rules.getBlockedChannelIdentityKeys({ id: OTHER_ID, channelId: OTHER_ID, handle: '@jawed', name: 'jawed', source: 'lockup' });
        const shared = [...cardKeys].filter((key) => blockedKeys.has(key));
        assert.equal(shared.join(' '), '', `${page}: another channel's card shares no key with the block`);
        const ownKeys = rules.getBlockedChannelIdentityKeys({ id: BLOCKED_ID, channelId: BLOCKED_ID, name: 'x', source: 'lockup' });
        assert.ok(ownKeys.some((key) => blockedKeys.has(key)), `${page}: the blocked channel's own card still matches`);
    }
});

test('the saved list settles: reading it again on another page changes nothing', () => {
    const list = [stored(), { id: OTHER_ID, channelId: OTHER_ID, name: 'Other' }, { id: '@handleonly', handle: '@handleonly', name: 'Handle only' }];
    const first = JSON.stringify(rulesOn(PAGES.subscriptions).sanitizeImportedBlockedChannels(list));
    for (const [page, href] of Object.entries(PAGES)) {
        const again = JSON.stringify(rulesOn(href).sanitizeImportedBlockedChannels(JSON.parse(first)));
        assert.equal(again, first, `${page}: the list would be written again`);
    }
});

test('an address the old rules made up is dropped and names nobody', () => {
    const rules = rulesOn(PAGES.watch);
    // Each of these was saved by a version that resolved the bare id or handle
    // against the page it was on.
    const madeUp = [
        `https://www.youtube.com/${BLOCKED_ID}`,
        `https://www.youtube.com/feed/${BLOCKED_ID}`,
        `https://www.youtube.com/hashtag/${BLOCKED_ID}`,
        `https://www.youtube.com/@PoliceActivity/${BLOCKED_ID}`,
        `https://www.youtube.com/channel/${PAGE_CHANNEL_ID}/${BLOCKED_ID}`,
        `https://www.youtube.com/c/SomeName/${BLOCKED_ID}`
    ];
    for (const url of madeUp) {
        const record = rules.normalizeBlockedChannelRecord({ id: BLOCKED_ID, channelId: BLOCKED_ID, name: 'x', url });
        assert.equal(record.url, undefined, `${url} is not the channel's address`);
        assert.equal(record.handle, undefined, `${url} lends no handle`);
        assert.equal(record.vanity, undefined, `${url} lends no custom name`);
        assert.equal(record.channelId, BLOCKED_ID, `${url} leaves the channel id alone`);
    }
    const byHandle = rules.normalizeBlockedChannelRecord({ id: BLOCKED_HANDLE, handle: BLOCKED_HANDLE, name: 'x', url: `https://www.youtube.com/feed/${BLOCKED_HANDLE}` });
    assert.equal(byHandle.url, undefined);
    assert.equal(byHandle.handle, BLOCKED_HANDLE);
    // The address alone still says which channel it was.
    assert.equal(rules.normalizeBlockedChannelRecord(`https://www.youtube.com/@PoliceActivity/${BLOCKED_ID}`).channelId, BLOCKED_ID);
    assert.equal(rules.normalizeBlockedChannelRecord(`https://www.youtube.com/@PoliceActivity/${BLOCKED_ID}`).handle, undefined);
});

test('a real channel address is still read, from any page', () => {
    for (const [page, href] of Object.entries(PAGES)) {
        const rules = rulesOn(href);
        const normalize = rules.normalizeBlockedChannelRecord;

        const cardLink = normalize({ id: '/@jawed', url: '/@jawed', name: 'jawed', source: 'dom' });
        assert.equal(cardLink.handle, '@jawed', page);
        assert.equal(cardLink.url, 'https://www.youtube.com/@jawed', page);

        const tab = normalize({ id: `https://www.youtube.com/channel/${OTHER_ID}/videos`, name: 'x' });
        assert.equal(tab.channelId, OTHER_ID, page);
        assert.equal(tab.url, `https://www.youtube.com/channel/${OTHER_ID}/videos`, page);

        const plain = normalize({ id: `https://www.youtube.com/channel/${OTHER_ID}`, name: 'x' });
        assert.equal(plain.channelId, OTHER_ID, page);
        assert.equal(plain.url, `https://www.youtube.com/channel/${OTHER_ID}`, page);

        assert.equal(normalize({ id: '//www.youtube.com/c/OldName', name: 'x' }).vanity, 'OldName', page);
        assert.equal(normalize({ id: '/user/OldUser/videos', name: 'x' }).vanity, 'OldUser', page);

        // A watch page names the id, and the handle only inside the owner's profile address.
        const owner = normalize({ id: OTHER_ID, channelId: OTHER_ID, name: 'jawed', url: 'http://www.youtube.com/@jawed', source: 'player-response' });
        assert.equal(owner.channelId, OTHER_ID, page);
        assert.equal(owner.handle, '@jawed', page);
        assert.equal(owner.url, 'http://www.youtube.com/@jawed', page);

        const elsewhere = normalize({ id: OTHER_ID, channelId: OTHER_ID, name: 'x', url: 'https://example.com/@jawed' });
        assert.equal(elsewhere.url, undefined, `${page}: another site's address is not kept`);
    }
});
