'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { sources } = require('../helpers/source');
const { selectorMatches } = require('../helpers/monolith');

// The player as YouTube marks it during an arrow-key skip, and every part its
// stylesheet fades for that time. Read on a watch page on 2026-12-23.
const PLAYER = {
    tag: 'div', id: 'movie_player',
    className: 'html5-video-player ytp-unified-seek-active ytp-unified-seek-hide-controls ytp-unified-seek-revealed'
};
const FADED = [
    'ytp-cards-button', 'ytp-chrome-controls', 'ytp-chrome-top', 'ytp-chrome-top-buttons', 'ytp-fullscreen-metadata',
    'ytp-fullscreen-quick-actions', 'ytp-gradient-top', 'ytp-playlist-menu-button'
];

/** The rules of one `cssFeature(...)` entry as [selector list, declarations], with `:is()` written out. */
function rulesOf(id) {
    const at = sources.ytkit.indexOf(`cssFeature('${id}'`);
    assert.notEqual(at, -1, id);
    const from = sources.ytkit.indexOf('`', at) + 1;
    const css = sources.ytkit.slice(from, sources.ytkit.indexOf('`', from));
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, head, body]) => {
        const list = head.trim().match(/^(.*):is\(([^()]*)\)$/);
        return [list ? list[2].split(',').map((one) => list[1] + one.trim()).join(', ') : head.trim(), body.trim()];
    });
}

const styleOn = (id, className, player = PLAYER) => rulesOf(id)
    .filter(([selector]) => selectorMatches(selector, { tag: 'div', className, ancestors: [player] }))
    .map(([, body]) => body).join(' ');

test('Keep Time While Seeking brings back every part YouTube fades, in both views', () => {
    for (const name of FADED) {
        const style = styleOn('keepControlsWhileSeeking', name);
        assert.match(style, /opacity: 1 !important/, name);
        // The shade behind the title takes no clicks on YouTube either; making
        // it take them would cover the picture.
        assert.equal(/pointer-events: auto/.test(style), name !== 'ytp-gradient-top', name);
    }
});

test('Keep Time While Seeking leaves the player alone outside a skip, so it still hides when idle', () => {
    const idle = { ...PLAYER, className: 'html5-video-player ytp-autohide' };
    for (const name of FADED) assert.equal(styleOn('keepControlsWhileSeeking', name, idle), '', name);
});

test('Hide Seek Chip takes the bubble away and gives the round handle back', () => {
    assert.match(styleOn('hideSeekChip', 'ytp-unified-seek-wrapper'), /display: none !important/);
    const handle = rulesOf('hideSeekChip').find(([selector]) => selector.includes('.ytp-scrubber-button'));
    // YouTube clears the handle with up to six classes, so only an id outranks it.
    assert.match(handle[0], /^#movie_player\.ytp-unified-seek-active /);
    assert.match(handle[1], /^background-color: /);
    assert.equal(handle[1].includes('!important'), false, 'a picked player color still wins');
});
