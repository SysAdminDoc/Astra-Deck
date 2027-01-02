'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/persisted-domains.js');
const {
    createLocalPlaylistsFeature,
    createList,
    renameList,
    deleteList,
    restoreList,
    toggleVideo,
    playUrl,
    parsePlaylistId,
    readPlaylistPage,
    fetchPlaylist
} = require('../../extension/features/local-playlists/index.js');

const settle = async () => {
    for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setImmediate(resolve));
};
const id = (n) => `vid${String(n).padStart(8, '0')}`;

// Shaped like InnerTube browse on 2027-01-01: videos are lockupViewModels,
// the list's next page hides in a continuationItemViewModel, and a shelf of
// other playlists carries a token of its own.
const lockup = (videoId, title, channel) => ({
    lockupViewModel: {
        contentId: videoId,
        contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
        metadata: { lockupMetadataViewModel: {
            title: { content: title },
            metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: channel } }] }] } }
        } }
    }
});
const token = (value) => ({ continuationItemViewModel: { continuationCommand: { innertubeCommand: { continuationCommand: { token: value } } } } });
const firstPage = {
    metadata: { playlistMetadataRenderer: { title: 'Road trip' } },
    contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [
        { itemSectionRenderer: { contents: [lockup(id(1), 'One', 'Chan A'), lockup(id(2), 'Two', 'Chan B'), token('list-2')] } },
        { itemSectionRenderer: { contents: [{ horizontalShelfViewModel: { items: [{ lockupViewModel: { contentId: 'PLother', contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST' } }] } }] } },
        token('shelf')
    ] } } } }] } }
};
const pages = {
    'list-2': { onResponseReceivedActions: [{ appendContinuationItemsAction: { continuationItems: [lockup(id(3), 'Three', 'Chan A'), lockup(id(1), 'One again', 'Chan A')] } }] },
    shelf: { onResponseReceivedActions: [{ appendContinuationItemsAction: { continuationItems: [{ itemSectionRenderer: { contents: [{ horizontalShelfViewModel: { items: [] } }] } }] } }] }
};

test('lists are made, renamed, deleted, restored and capped, and play 50 at a time', () => {
    let { store, list } = createList({}, '  Road   trip ', { id: 'labc1234', now: 5 });
    assert.equal(list.name, 'Road trip');
    assert.equal(createList(store, '   ').list, null, 'a blank name makes nothing');
    store = renameList(store, 'labc1234', 'Drive');
    assert.equal(store.lists[0].name, 'Drive');
    let toggled = toggleVideo(store, 'labc1234', { id: id(1), title: 'One' });
    assert.equal(toggled.added, true);
    toggled = toggleVideo(toggled.store, 'labc1234', { id: id(1), title: 'One' });
    assert.equal(toggled.removed, true);
    assert.equal(toggled.store.lists[0].items.length, 0);

    const many = Array.from({ length: 520 }, (_, n) => ({ id: id(n), title: `#${n}` }));
    const big = createList({}, 'Big', { id: 'lbig12345', videos: many }).list;
    assert.equal(big.items.length, 500, 'a list holds 500 videos');
    assert.equal(toggleVideo({ v: 1, lists: [big] }, 'lbig12345', { id: 'zzzzzzzzzzz' }).full, true);
    const url = new URL(playUrl(big, 60));
    assert.equal(url.pathname, '/watch_videos');
    const ids = url.searchParams.get('video_ids').split(',');
    assert.equal(ids.length, 50);
    assert.equal(ids[0], id(60));

    let full = { v: 1, lists: [] };
    for (let n = 0; n < 51; n += 1) full = createList(full, `L${n}`).store;
    assert.equal(full.lists.length, 50);
    assert.equal(createList(full, 'One more').full, true);

    const { store: without, removed, index } = deleteList(store, 'labc1234');
    assert.equal(without.lists.length, 0);
    assert.equal(restoreList(without, removed, index).lists[0].id, 'labc1234');
});

test('playlist links and ids are read, and import follows the list past shelves', async () => {
    assert.equal(parsePlaylistId('https://www.youtube.com/playlist?list=PLt7bG0K25iXj2h1eql20RZIPB_2CtK659'), 'PLt7bG0K25iXj2h1eql20RZIPB_2CtK659');
    assert.equal(parsePlaylistId('youtube.com/watch?v=dQw4w9WgXcQ&list=PLabcdefghij'), 'PLabcdefghij');
    assert.equal(parsePlaylistId('WL'), 'WL');
    assert.equal(parsePlaylistId('https://example.com/?list=PLabcdefghij'), '');
    assert.equal(parsePlaylistId('not a list'), '');

    const page = readPlaylistPage(firstPage);
    assert.equal(page.title, 'Road trip');
    assert.deepEqual(page.videos.map((video) => video.id), [id(1), id(2)]);
    assert.equal(page.videos[1].channel, 'Chan B');
    assert.deepEqual(page.tokens, ['list-2', 'shelf']);

    const asked = [];
    const browse = async (payload) => {
        asked.push(payload.browseId || payload.continuation);
        return payload.browseId ? firstPage : pages[payload.continuation];
    };
    const result = await fetchPlaylist(browse, 'PLroadtrip01');
    assert.deepEqual(asked, ['VLPLroadtrip01', 'list-2', 'shelf']);
    assert.deepEqual(result.videos.map((video) => video.id), [id(1), id(2), id(3)]);
    assert.equal(result.title, 'Road trip');
});

function setup({ browse = null } = {}) {
    const doc = fakeTreeDocument();
    const state = { store: { v: 1, lists: [] }, toasts: [], navigated: [], closers: [] };
    const card = doc.createElement('ytd-rich-item-renderer');
    const thumbnail = doc.createElement('ytd-thumbnail');
    card.appendChild(thumbnail);
    doc.body.appendChild(card);
    const feature = createLocalPlaylistsFeature({
        document: doc,
        setTimeout: (fn) => { fn(); return 0; },
        clearTimeout: () => {},
        getStore: () => state.store,
        setStore: (next) => { state.store = next; return true; },
        showToast: (message, _color, options) => state.toasts.push({ message, options }),
        navigate: (url) => state.navigated.push(url),
        installDialogFocusContract: (_root, { onClose }) => { state.closers.push(onClose); return () => {}; },
        readCard: (node) => (node === card ? { id: id(7), title: 'Seven', channel: 'Chan C', link: null } : null),
        findThumbnail: () => thumbnail,
        browse,
        core: {}
    });
    feature.init();
    return { doc, state, feature, card };
}

const submit = (form) => form.dispatchEvent({ type: 'submit', preventDefault() {} });
const click = (node) => node.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });

test('the card button opens a picker that makes a list and saves the video to it', () => {
    const { doc, state, feature, card } = setup();
    feature._addButtons();
    const button = card.querySelector('.ytkit-list-btn');
    assert.ok(button, 'the card gets a list button');
    assert.equal(button.getAttribute('aria-haspopup'), 'dialog');
    assert.match(button.getAttribute('aria-label'), /Save Seven to a list/);
    click(button);
    const picker = doc.body.querySelector('.ytkit-list-picker');
    assert.ok(picker, 'the picker opens');
    assert.equal(picker.getAttribute('role'), 'dialog');
    assert.equal(button.getAttribute('aria-expanded'), 'true');

    const input = picker.querySelector('.ytkit-list-picker__new input');
    input.value = 'Later';
    submit(picker.querySelector('.ytkit-list-picker__new'));
    assert.equal(state.store.lists.length, 1);
    assert.deepEqual(state.store.lists[0].items.map((item) => item.id), [id(7)]);
    const status = doc.body.querySelector('.ytkit-list-picker__status');
    assert.equal(status.getAttribute('role'), 'status');
    assert.match(status.textContent, /Made Later/);
    assert.equal(button.dataset.saved, 'true', 'the card button shows it is saved');

    // The fake DOM doesn't reflect input.type, so find the box by its row.
    const box = doc.body.querySelector('.ytkit-list-picker li input');
    assert.equal(box.checked, true);
    box.dispatchEvent({ type: 'change' });
    assert.equal(state.store.lists[0].items.length, 0, 'unticking takes it out');

    state.closers.at(-1)();
    assert.ok(!doc.body.querySelector('.ytkit-list-picker'), 'Escape closes the picker');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    feature.destroy();
    assert.ok(!card.querySelector('.ytkit-list-btn'), 'turning it off takes the buttons away');
});

test('the settings card creates, renames, plays, imports and deletes lists with undo', async () => {
    const browse = async (payload) => (payload.browseId ? firstPage : pages[payload.continuation]);
    const { state, feature } = setup({ browse });
    const root = feature.render();
    const [createForm, importForm] = root.querySelectorAll('form');
    createForm.querySelector('input').value = 'Mornings';
    submit(createForm);
    assert.equal(state.store.lists[0].name, 'Mornings');
    assert.match(root.querySelector('.ytkit-lists-manager__status').textContent, /Made Mornings/);

    const listId = state.store.lists[0].id;
    click(root.querySelector(`[data-focus-key="rename:${listId}"]`));
    const renameForm = root.querySelector('form.ytkit-lists-manager__name');
    renameForm.querySelector('input').value = 'Early';
    submit(renameForm);
    assert.equal(state.store.lists[0].name, 'Early');

    click(root.querySelector(`[data-focus-key="play:${listId}"]`));
    assert.equal(state.navigated.length, 0, 'an empty list does not navigate');
    assert.match(root.querySelector('.ytkit-lists-manager__status').textContent, /no videos to play/);

    importForm.querySelector('input').value = 'https://www.youtube.com/playlist?list=PLroadtrip01';
    submit(importForm);
    await settle();
    const imported = state.store.lists[1];
    assert.equal(imported.name, 'Road trip');
    assert.deepEqual(imported.items.map((item) => item.id), [id(1), id(2), id(3)]);
    click(root.querySelector(`[data-focus-key="play:${imported.id}"]`));
    assert.equal(state.navigated[0], `https://www.youtube.com/watch_videos?video_ids=${id(1)},${id(2)},${id(3)}`);
    assert.equal(root.querySelectorAll('.ytkit-lists-manager__video').length, 3, 'an imported list opens with its videos showing');
    const show = root.querySelector(`[data-focus-key="show:${imported.id}"]`);
    assert.equal(show.getAttribute('aria-expanded'), 'true');
    click(show);
    assert.equal(root.querySelectorAll('.ytkit-lists-manager__video').length, 0);

    click(root.querySelector(`[data-focus-key="delete:${listId}"]`));
    assert.deepEqual(state.store.lists.map((list) => list.name), ['Road trip']);
    const toast = state.toasts.at(-1);
    assert.match(toast.message, /Deleted Early/);
    toast.options.action.onClick();
    assert.deepEqual(state.store.lists.map((list) => list.name), ['Early', 'Road trip'], 'Undo puts it back in place');
    feature.destroy();
});
