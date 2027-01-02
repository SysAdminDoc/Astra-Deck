'use strict';

// Remember Watched Titles keeps what someone watched in this browser so the
// side panel can find a past video by words from its title or channel.

const test = require('node:test');
const assert = require('node:assert/strict');

const domains = require('../../extension/core/persisted-domains');
const { createWatchedTitlesFeature, recordWatched, searchWatched, wordsOf } = require('../../extension/features/watched-titles');

const id = (n) => `vid${String(n).padStart(8, '0')}`;

function player({ videoId = 'abcdefghijk', title = 'Fixing a bike chain', channel = 'Park Tool', duration = 600 } = {}) {
    const listeners = new Map();
    const video = { currentTime: 0, duration };
    const state = { store: {}, page: { videoId, title, channel }, videoId };
    const feature = createWatchedTitlesFeature({
        document: {
            addEventListener: (type, fn) => listeners.set(type, fn),
            removeEventListener: (type) => listeners.delete(type),
        },
        getVideoId: () => state.videoId,
        getMainVideoElement: () => video,
        readPage: () => state.page,
        getStore: () => state.store,
        setStore: (next) => { state.store = next; },
        now: () => 1_700_000_000_000,
    });
    feature.init();
    const play = (seconds) => {
        video.currentTime = seconds;
        listeners.get('timeupdate')?.({ target: video });
    };
    return { feature, state, play };
}

test('a video is kept once it has played 10 seconds and the page shows its own title', () => {
    const { state, play } = player();
    play(4);
    assert.deepEqual(state.store, {});

    // Right after a click the heading can still belong to the last video.
    state.page = { videoId: 'zzzzzzzzzzz', title: 'Old video', channel: '' };
    play(12);
    assert.deepEqual(state.store, {});

    state.page = { videoId: 'abcdefghijk', title: 'Fixing a bike chain', channel: 'Park Tool' };
    play(13);
    assert.deepEqual(state.store.abcdefghijk, { title: 'Fixing a bike chain', channel: 'Park Tool', first: 1_700_000_000_000, last: 1_700_000_000_000 });
});

test('the userscript build records nothing, since it has no side panel to search from', () => {
    const listeners = new Map();
    const feature = createWatchedTitlesFeature({
        isExtension: false,
        document: { addEventListener: (type, fn) => listeners.set(type, fn) },
    });
    feature.init();
    assert.equal(listeners.size, 0);
});

test('search matches words from the title or channel in any order, newest first', () => {
    let store = {};
    store = recordWatched(store, { videoId: id(1), title: 'Fixing a bike chain at home', channel: 'Park Tool' }, 1000);
    store = recordWatched(store, { videoId: id(2), title: 'Sourdough bread for beginners', channel: 'Bake With Jack' }, 2000);
    store = recordWatched(store, { videoId: id(3), title: 'Chain lube, does it matter?', channel: 'GCN' }, 3000);

    assert.deepEqual(searchWatched(store, 'chain').map((row) => row.videoId), [id(3), id(1)]);
    assert.deepEqual(searchWatched(store, 'HOME bike').map((row) => row.videoId), [id(1)]);
    assert.deepEqual(searchWatched(store, 'jack').map((row) => row.videoId), [id(2)]);
    assert.deepEqual(searchWatched(store, 'chain bread'), []);
    assert.deepEqual(searchWatched(store, '').map((row) => row.videoId), [id(3), id(2), id(1)]);
});

test('a Japanese or Chinese query typed without spaces still finds the title', () => {
    let store = {};
    store = recordWatched(store, { videoId: id(1), title: '東京の夜景を撮影する方法', channel: 'カメラ日記' }, 1000);
    store = recordWatched(store, { videoId: id(2), title: '北京烤鸭的做法', channel: '美食频道' }, 2000);

    assert.ok(wordsOf('東京の夜景', 'ja').length > 1);
    assert.deepEqual(searchWatched(store, '夜景 東京', { locale: 'ja' }).map((row) => row.videoId), [id(1)]);
    assert.deepEqual(searchWatched(store, '東京の夜景', { locale: 'ja' }).map((row) => row.videoId), [id(1)]);
    assert.deepEqual(searchWatched(store, '烤鸭做法', { locale: 'zh-CN' }).map((row) => row.videoId), [id(2)]);
});

test('watching a video again keeps when it was first watched', () => {
    let store = recordWatched({}, { videoId: id(1), title: 'Chain lube', channel: 'GCN' }, 1000);
    store = recordWatched(store, { videoId: id(1), title: 'Chain lube', channel: 'GCN' }, 5000);
    assert.deepEqual(store[id(1)], { title: 'Chain lube', channel: 'GCN', first: 1000, last: 5000 });
});

test('the index keeps the newest 2,000 videos and stays under 2 MB of storage', () => {
    assert.equal(domains.WATCHED_TITLE_LIMITS.maxVideos, 2000);
    // Worst case: every title and channel at full length in three-byte characters.
    const raw = {};
    for (let n = 0; n < 2500; n += 1) {
        raw[id(n)] = { title: '夜'.repeat(500), channel: '景'.repeat(300), first: 1_700_000_000_000 + n, last: 1_700_000_000_000 + n };
    }
    const kept = domains.sanitizeDomainValue('watchedTitles', raw);
    const ids = Object.keys(kept);
    assert.equal(ids.length, 2000);
    assert.equal(ids[0], id(500));
    assert.equal(kept[id(2499)].title.length, domains.WATCHED_TITLE_LIMITS.maxTitle);
    assert.ok(Buffer.byteLength(JSON.stringify(kept), 'utf8') < 2_000_000);
});
