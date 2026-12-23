'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { sources } = require('../helpers/source');

/** Every declaration block of the feature's stylesheet, keyed by its selector list. */
function rules() {
    const at = sources.ytkit.indexOf("cssFeature('hideChannelWatermark'");
    assert.notEqual(at, -1);
    const from = sources.ytkit.indexOf('`', at) + 1;
    const css = sources.ytkit.slice(from, sources.ytkit.indexOf('`', from));
    return Object.fromEntries([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, head, body]) => [head.trim(), body.trim()]));
}

test('Hide Channel Watermark makes the logo invisible but keeps its box, so captions have nothing to react to', () => {
    const logo = rules()['.iv-branding, .iv-branding *'];
    assert.match(logo, /visibility: hidden !important/);
    assert.match(logo, /pointer-events: none !important/);
    assert.equal(/display|position|width|height/.test(JSON.stringify(rules())), false);
});

test('a click where the logo was reaches the video, and the buttons beside it still work', () => {
    const all = rules();
    assert.match(all['.ytp-overlay-inline-container:has(> .iv-branding)'], /pointer-events: none !important/);
    assert.match(all['.ytp-overlay-inline-container > :not(.iv-branding)'], /pointer-events: auto/);
});
