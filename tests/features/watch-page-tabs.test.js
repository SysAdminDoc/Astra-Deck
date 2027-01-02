'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeTreeDocument } = require('../helpers/monolith');
const { createWatchPageTabsFeature } = require('../../extension/features/watch-page-tabs/index.js');

const CHAPTERS_PANEL = 'engagement-panel-macro-markers-description-chapters';
const EXPANDED = 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';

function node(doc, tag, { id, className, attrs = {} } = {}, ...children) {
    const el = doc.createElement(tag);
    if (id) el.setAttribute('id', id);
    if (className) el.className = className;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.append(...children);
    return el;
}

// A classic two-column watch page: the description and comments under the
// video, YouTube's panels, chat, playlist and related videos on the right.
function watchPage({ placement = 'below', playlist = false, chat = false } = {}) {
    const doc = fakeTreeDocument();
    const state = { transcriptOpen: false, transcriptOpens: 0, transcriptCloses: 0, chapterOpens: 0 };
    const settings = { watchPageTabsPlacement: placement };

    const transcriptButton = node(doc, 'button');
    transcriptButton.click = () => { state.transcriptOpen = true; state.transcriptOpens += 1; };
    const chaptersButton = node(doc, 'button');
    const metadata = node(doc, 'ytd-watch-metadata', {},
        node(doc, 'ytd-video-description-transcript-section-renderer', {}, transcriptButton),
        node(doc, 'ytd-video-description-chapters-section-renderer', {}, chaptersButton));
    const comments = node(doc, 'ytd-comments', { id: 'comments' });
    const below = node(doc, 'div', { id: 'below', className: 'ytd-watch-flexy' }, metadata, comments);

    const chapterClose = node(doc, 'button');
    const chaptersPanel = node(doc, 'ytd-engagement-panel-section-list-renderer', {
        attrs: { 'target-id': CHAPTERS_PANEL, visibility: 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN' }
    }, node(doc, 'div', { id: 'visibility-button' }, chapterClose));
    chaptersButton.click = () => { chaptersPanel.setAttribute('visibility', EXPANDED); state.chapterOpens += 1; };
    chapterClose.click = () => chaptersPanel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN');
    const frame = node(doc, 'ytd-live-chat-frame', { id: 'chat' });
    if (!chat) frame.setAttribute('hidden', '');
    const chatContainer = node(doc, 'div', { id: 'chat-container' }, frame);
    const playlistPanel = node(doc, 'ytd-playlist-panel-renderer', { id: 'playlist' });
    if (!playlist) playlistPanel.setAttribute('hidden', '');
    const related = node(doc, 'div', { id: 'related' });
    const column = node(doc, 'div', { id: 'secondary-inner' },
        node(doc, 'div', { id: 'panels' }, chaptersPanel), chatContainer, playlistPanel, related);

    const flexy = node(doc, 'ytd-watch-flexy', { attrs: { 'is-two-columns_': '' } }, below, column);
    doc.body.appendChild(flexy);

    const transcriptPanel = { querySelector: () => ({ click() { state.transcriptOpen = false; state.transcriptCloses += 1; } }) };
    const observers = [];
    class FakeObserver {
        constructor(callback) { this.callback = callback; this.off = false; observers.push(this); }
        observe() {}
        disconnect() { this.off = true; }
    }
    let navigate = null;
    const feature = createWatchPageTabsFeature({
        document: doc,
        MutationObserver: FakeObserver,
        core: {
            TRANSCRIPT_OPEN_BUTTON: 'ytd-video-description-transcript-section-renderer button',
            TRANSCRIPT_CLOSE_BUTTON: '#visibility-button button',
            getTranscriptPanelElement: (_root, { open } = {}) => (open && !state.transcriptOpen ? null : transcriptPanel)
        },
        readSetting: (key) => settings[key],
        injectStyle: () => ({ remove() {} }),
        addNavigateRule: (_id, rule) => { navigate = rule; },
        removeNavigateRule: () => { navigate = null; },
        setTimer: (fn) => { fn(); return 1; },
        clearTimer() {}
    });
    return {
        doc, feature, state, settings, flexy, below, column, metadata, comments,
        related, playlistPanel, chatContainer, chaptersPanel,
        bars: () => doc.querySelectorAll('.ytkit-wtabs'),
        tabs: () => doc.querySelectorAll('.ytkit-wtab'),
        keys: () => Array.from(doc.querySelectorAll('.ytkit-wtab'), (tab) => tab.dataset.wtab),
        tab: (key) => doc.querySelectorAll('.ytkit-wtab').find((tab) => tab.dataset.wtab === key),
        active: () => doc.querySelectorAll('.ytkit-wtab--active').map((tab) => tab.dataset.wtab),
        layoutChanged: () => observers.filter((o) => !o.off).forEach((o) => o.callback([])),
        settingsChanged: (keys) => doc.listeners.get('ytkit-settings-changed')?.forEach((h) => h({ detail: { keys } })),
        nextVideo: () => navigate?.()
    };
}

test('Watch Page Tabs builds one tab bar under the video and opens on the description', () => {
    const page = watchPage();
    page.feature.init();
    page.feature._inject();

    const bars = page.bars();
    assert.equal(bars.length, 1, 'the bar is injected once per watch page');
    assert.ok(page.below.children[0] === bars[0], 'the bar goes above the panels it switches');
    assert.equal(bars[0].getAttribute('role'), 'group');
    assert.equal(bars[0].getAttribute('aria-label'), 'Watch page views');
    assert.deepEqual(Array.from(page.tabs(), (tab) => tab.textContent),
        ['Description', 'Comments', 'Chapters', 'Transcript']);
    assert.deepEqual(page.active(), ['desc']);
    assert.equal(page.metadata.style.display, '');
    assert.equal(page.comments.style.display, 'none');
    assert.ok(page.comments.parentElement === page.below, 'under the video, the comments stay put');
});

test('under the video each tab shows one panel, and the transcript goes through YouTube\'s buttons', () => {
    const page = watchPage();
    page.feature.init();

    page.tab('comments').onclick();
    assert.deepEqual([page.metadata.style.display, page.comments.style.display, page.chaptersPanel.style.display],
        ['none', '', 'none']);
    assert.deepEqual(Array.from(page.tabs(), (tab) => tab.getAttribute('aria-pressed')),
        ['false', 'true', 'false', 'false'], 'a screen reader hears which view is showing');

    page.tab('transcript').onclick();
    assert.equal(page.state.transcriptOpen, true, 'the Transcript tab opens the panel with YouTube\'s button');
    assert.deepEqual([page.metadata.style.display, page.comments.style.display], ['none', 'none']);

    page.tab('desc').onclick();
    assert.equal(page.state.transcriptOpen, false, 'leaving the Transcript tab closes the panel with YouTube\'s button');
    assert.equal(page.metadata.style.display, '');
    page.tab('comments').onclick();
    assert.equal(page.state.transcriptCloses, 1, 'moving between other tabs clicks nothing of YouTube\'s');
    assert.equal(page.state.transcriptOpens, 1);
});

test('in the right column the bar adds Related and Playlist, takes the comments along and keeps the chosen tab', () => {
    const page = watchPage({ placement: 'sidebar', playlist: true });
    page.feature.init();

    const [bar] = page.bars();
    assert.equal(page.bars().length, 1);
    assert.ok(page.column.children[0] === bar, 'the bar sits at the top of the right column');
    assert.ok(bar.classList.contains('ytkit-wtabs--side'));
    assert.deepEqual(page.keys(), ['related', 'playlist', 'comments', 'chapters', 'transcript'],
        'no Chat tab on a video with no chat');
    assert.deepEqual(page.active(), ['playlist'], 'a playlist being played is what the column opens on');
    assert.deepEqual([page.playlistPanel.style.display, page.related.style.display], ['', 'none']);
    assert.ok(page.comments.parentElement === page.column, 'the comments move into the column');
    assert.ok(bar.nextElementSibling === page.comments, 'right under the bar');
    assert.equal(page.comments.style.display, 'none');
    assert.equal(page.below.querySelectorAll('.ytkit-wtabs-slot').length, 1, 'their place under the video is held');

    page.tab('chapters').onclick();
    assert.equal(page.chaptersPanel.getAttribute('visibility'), EXPANDED, 'Chapters opens YouTube\'s chapters panel');
    assert.deepEqual([page.related.style.display, page.playlistPanel.style.display], ['none', 'none']);

    page.tab('comments').onclick();
    assert.notEqual(page.chaptersPanel.getAttribute('visibility'), EXPANDED, 'leaving Chapters closes that panel');
    assert.equal(page.comments.style.display, '');

    // The next video isn't in a playlist.
    page.playlistPanel.setAttribute('hidden', '');
    page.nextVideo();
    assert.equal(page.bars().length, 1);
    assert.deepEqual(page.keys(), ['related', 'comments', 'chapters', 'transcript']);
    assert.deepEqual(page.active(), ['comments'], 'the chosen tab holds across videos');
    assert.ok(page.comments.parentElement === page.column);
    assert.equal(page.below.querySelectorAll('.ytkit-wtabs-slot').length, 1);
});

test('live chat gets its own tab and opens first', () => {
    const page = watchPage({ placement: 'sidebar', chat: true });
    page.feature.init();
    assert.deepEqual(page.keys(), ['related', 'chat', 'comments', 'chapters', 'transcript']);
    assert.deepEqual(page.active(), ['chat']);
    assert.deepEqual([page.chatContainer.style.display, page.related.style.display], ['', 'none']);
});

test('Theater Split, Hide Related Videos and one column send the bar under the video, and off puts everything back', () => {
    const page = watchPage({ placement: 'sidebar' });
    page.feature.init();
    page.tab('comments').onclick();
    const home = () => page.comments.parentElement === page.below
        && page.below.children.indexOf(page.comments) === page.below.children.indexOf(page.metadata) + 1;

    page.doc.documentElement.classList.add('ytkit-split-active');
    page.layoutChanged();
    assert.ok(page.below.children[0] === page.bars()[0], 'Theater Split puts the bar back under the video');
    assert.equal(page.bars().length, 1);
    assert.ok(home(), 'and the comments back where YouTube had them');
    assert.equal(page.doc.querySelectorAll('.ytkit-wtabs-slot').length, 0);
    assert.equal(page.related.style.display, '', 'the related videos are shown again');

    page.doc.documentElement.classList.remove('ytkit-split-active');
    page.layoutChanged();
    assert.ok(page.column.children[0] === page.bars()[0]);
    assert.deepEqual(page.active(), ['comments'], 'coming back keeps the right column\'s choice');

    page.settings.hideRelatedVideos = true;
    page.settingsChanged(['hideRelatedVideos']);
    assert.ok(page.below.children[0] === page.bars()[0], 'Hide Related Videos takes the column away');
    page.settings.hideRelatedVideos = false;
    page.settingsChanged(['hideRelatedVideos']);
    assert.ok(page.column.children[0] === page.bars()[0]);

    page.flexy.removeAttribute('is-two-columns_');
    page.layoutChanged();
    assert.ok(page.below.children[0] === page.bars()[0], 'a one-column page keeps the bar under the video');
    page.flexy.setAttribute('is-two-columns_', '');
    page.layoutChanged();

    page.settings.watchPageTabsPlacement = 'below';
    page.settingsChanged(['watchPageTabsPlacement']);
    assert.ok(page.below.children[0] === page.bars()[0], 'the setting moves it right away');
    assert.ok(home());

    page.settings.watchPageTabsPlacement = 'sidebar';
    page.settingsChanged(['watchPageTabsPlacement']);
    page.feature.destroy();
    assert.equal(page.bars().length, 0);
    assert.ok(home(), 'turning the feature off puts the comments home');
    assert.equal(page.doc.querySelectorAll('.ytkit-wtabs-slot').length, 0);
    assert.deepEqual([page.related.style.display, page.comments.style.display, page.metadata.style.display], ['', '', '']);
});
