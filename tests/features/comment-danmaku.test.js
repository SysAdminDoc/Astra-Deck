'use strict';

// Comment Danmaku: the line around each timestamp link in the top comments
// flies across the top of the picture at its moment.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createCommentDanmakuFeature, stampsBetween, prepareStamps } = require('../../extension/features/comment-danmaku');
const { fakeTreeDocument } = require('../helpers/monolith');

const VIDEO = 'abc12345678';
const settle = () => new Promise(resolve => setImmediate(resolve));

function build(stamps, { videoId = VIDEO } = {}) {
    const document = fakeTreeDocument();
    const player = document.createElement('div');
    player.className = 'html5-video-player';
    document.body.append(player);
    const video = document.createElement('video');
    video.currentTime = 0;
    video.paused = false;
    video.playbackRate = 1;
    video.closest = (selector) => (selector === '.html5-video-player' ? player : null);
    player.append(video);
    const animations = [];
    const realCreate = document.createElement.bind(document);
    document.createElement = (tag) => {
        const node = realCreate(tag);
        node.animate = (keyframes, options) => {
            const animation = { keyframes, options, state: 'running', onfinish: null,
                pause() { this.state = 'paused'; }, play() { this.state = 'running'; }, cancel() { this.state = 'cancelled'; } };
            animations.push(animation);
            return animation;
        };
        return node;
    };
    const previous = global.document;
    global.document = document;
    let rule = null;
    const state = { videoId };
    const feature = createCommentDanmakuFeature({
        appState: { settings: { commentDanmakuOpacity: 60 } },
        getStamps: async () => stamps,
        getMainVideoElement: () => video,
        getVideoId: () => state.videoId,
        isWatchPagePath: () => true,
        addNavigateRule: (_id, fn) => { rule = fn; fn(); },
        injectStyle: () => ({ remove() {} })
    });
    const play = (to) => {
        video.currentTime = to;
        video.dispatchEvent({ type: 'timeupdate' });
    };
    const items = () => player.querySelectorAll('.ytkit-danmaku-item');
    return {
        feature, video, player, animations, state, play, items,
        rerun: () => rule?.(),
        restore: () => { feature.destroy(); global.document = previous; }
    };
}

test('a comment line flies at its time, and only lines with words fly', async (t) => {
    const env = build([
        { seconds: 5, label: 'the drop' },
        { seconds: 3, label: '' },
        { seconds: 12, label: 'best part' }
    ]);
    t.after(env.restore);
    env.feature.init();
    await settle();

    env.play(1); env.play(2); env.play(4);
    assert.equal(env.items().length, 0, 'a stamp with no words around it stays off screen');
    env.play(5);
    assert.deepEqual(env.items().map(node => node.textContent), ['the drop']);
    assert.equal(env.items()[0].style.opacity, '0.6', 'the opacity setting reaches the line');
    assert.equal(env.player.querySelector('.ytkit-danmaku-layer').getAttribute('aria-hidden'), 'true');

    env.video.dispatchEvent({ type: 'pause' });
    assert.equal(env.animations[0].state, 'paused', 'pausing the video holds the line where it is');
    env.video.dispatchEvent({ type: 'play' });
    assert.equal(env.animations[0].state, 'running');

    // A jump forward is a seek: everything clears and the skipped line stays unshown.
    env.video.currentTime = 30;
    env.video.dispatchEvent({ type: 'seeking' });
    env.video.dispatchEvent({ type: 'seeked' });
    assert.equal(env.items().length, 0, 'a seek clears the screen');
    env.play(31);
    assert.equal(env.items().length, 0, '12 s was jumped over, not played');
});

test('four lanes and twelve lines at most, and a new video starts clean', async (t) => {
    const many = Array.from({ length: 20 }, (_, i) => ({ seconds: 10 + i * 0.01, label: `line ${i}` }));
    const env = build(many);
    t.after(env.restore);
    env.feature.init();
    await settle();

    env.play(9.5);
    env.play(10.5);
    const tops = new Set(env.items().map(node => node.style.top));
    assert.equal(env.items().length, 4, 'one line per free lane, the rest dropped');
    assert.equal(tops.size, 4);

    env.state.videoId = 'zzzzzzzzzzz';
    env.rerun();
    assert.equal(env.items().length, 0, 'a new video clears the old lines');
});

test('the due lines are the ones played past, never a jump', () => {
    const stamps = prepareStamps([{ seconds: 2, label: ' a ' }, { seconds: 1, label: 'b' }, { seconds: 'x', label: 'c' }]);
    assert.deepEqual(stamps, [{ seconds: 1, label: 'b' }, { seconds: 2, label: 'a' }]);
    assert.deepEqual(stampsBetween(stamps, 0.5, 1.5).map(s => s.label), ['b']);
    assert.deepEqual(stampsBetween(stamps, 0, 5), [], 'a five second jump is a seek');
    assert.deepEqual(stampsBetween(stamps, 2, 1), [], 'and going back shows nothing');
});
