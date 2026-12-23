'use strict';

// YouTube stopped defining --yt-spec-* and paints from compiled names such as
// --tffc2fd3a644f6275. A theme that only set the old names recolored nothing
// but the few surfaces it named by selector.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const { followYouTubeColors } = require('../extension/core/styles.js');
const TEXT = '--tffc2fd3a644f6275';
const PAGE = '--t3e41d7b17b187f69';

function values(css, name) {
    return [...css.matchAll(new RegExp(`${name}\\s*:\\s*([^;}]+)`, 'g'))].map((match) => match[1].trim());
}

function withDocument(run) {
    const previous = globalThis.document;
    const styles = [];
    globalThis.document = {
        createElement: () => ({ id: '', textContent: '', remove() {} }),
        getElementById: () => null,
        head: { appendChild: (style) => styles.push(style) }
    };
    try {
        run(styles);
    } finally {
        globalThis.document = previous;
    }
}

test('an override of an old color name also sets the names YouTube reads', () => {
    const css = followYouTubeColors('html[dark] { --yt-spec-text-primary: #cdd6f4 !important; }');
    assert.deepEqual(values(css, '--yt-spec-text-primary'), ['#cdd6f4 !important']);
    assert.deepEqual(values(css, '--yt-sys-color-baseline--text-primary'), ['#cdd6f4 !important']);
    assert.deepEqual(values(css, TEXT), ['#cdd6f4 !important']);
});

test('names YouTube changed on the way still arrive', () => {
    const css = followYouTubeColors('x{--yt-spec-10-percent-layer:red;--yt-spec-badge-chip-background:blue}');
    assert.deepEqual(values(css, '--tf3fc855af2285f5f'), ['red'], 'lines and borders');
    assert.deepEqual(values(css, '--t7f4f2c6d54836ce0'), ['blue'], 'chip and description grounds');
});

test('the current readable name reaches the compiled one, and is not written twice', () => {
    const css = followYouTubeColors('html[dark]{--yt-sys-color-baseline--base-background: #000 !important;}');
    assert.deepEqual(values(css, '--yt-sys-color-baseline--base-background'), ['#000 !important']);
    assert.deepEqual(values(css, PAGE), ['#000 !important']);
});

test('reading a color is left alone, and an alias never points at itself', () => {
    const reads = 'a { color: var(--yt-spec-text-primary, #fff); border: 1px solid var(--yt-sys-color-baseline--outline, red); }';
    assert.equal(followYouTubeColors(reads), reads);
    const alias = 'html { --yt-spec-text-primary: var(--yt-sys-color-baseline--text-primary, #f1f1f1); }';
    assert.equal(followYouTubeColors(alias), alias);
    assert.equal(followYouTubeColors(''), '');
});

test('a whole sheet passed without the raw flag is still a sheet', () => {
    withDocument((styles) => {
        const { injectStyle } = require('../extension/core/styles.js');
        injectStyle('html[dark] { --yt-spec-base-background: #000 !important; }', 'oled-theme');
        injectStyle('#masthead-ad, .promo', 'hide-ads');
        assert.deepEqual(values(styles[0].textContent, PAGE), ['#000 !important']);
        assert.ok(!styles[0].textContent.includes('display: none'), 'no stray hide rule after the sheet');
        assert.equal(styles[1].textContent, '#masthead-ad, .promo { display: none !important; }');
    });
});

test('early.css lends the old names a dark value without outranking a theme', () => {
    const early = fs.readFileSync(path.join(ROOT, 'extension', 'early.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = early.match(/:where\(html\[dark\]\)\s*\{([^}]*)\}/);
    assert.ok(block, 'zero specificity, so a theme and a page still on the old names win');
    const lent = new Set([...block[1].matchAll(/(--yt-spec-[\w-]+)\s*:/g)].map((match) => match[1]));
    const setElsewhere = new Set(['--yt-spec-static-black', '--yt-spec-static-brand-black', '--yt-spec-font-family']);
    const missing = new Set();
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const file = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(file);
            else if (/\.(js|css)$/.test(entry.name)) {
                for (const [, name] of fs.readFileSync(file, 'utf8').matchAll(/var\((--yt-spec-[\w-]+)/g)) {
                    if (!lent.has(name) && !setElsewhere.has(name)) missing.add(name);
                }
            }
        }
    }(path.join(ROOT, 'extension')));
    assert.deepEqual([...missing], []);
});
