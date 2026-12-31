'use strict';

// These were two regex scans asking whether the module file contains the words
// "YTKitFeatures" and "accent". The builders are pure functions, so they are
// now called and their CSS read back.

const test = require('node:test');
const assert = require('node:assert/strict');

const themeCss = require('../../extension/features/theme-css');
const { loadFeature } = require('../helpers/monolith');

test('the progress-bar builder stays silent unless the user picked a colour', () => {
    // Emitting a rule for YouTube's own red would override nothing and add a
    // stylesheet for no reason.
    assert.equal(themeCss.buildProgressBarCss({}), null, 'no colour, no rule');
    assert.equal(themeCss.buildProgressBarCss({ customProgressBarColor: '#ff0000' }), null,
        "YouTube's own red is not a customisation");
    assert.equal(themeCss.buildProgressBarCss({ customProgressBarColor: '#FF0000' }), null,
        'and case must not smuggle it past that check');
    assert.equal(themeCss.buildProgressBarCss({ customProgressBarColor: 'red' }), null,
        'a non-hex value is refused rather than interpolated into CSS');
    assert.equal(themeCss.buildProgressBarCss({ customProgressBarColor: '#00ff00; } body { display:none' }), null,
        'and so is anything that would break out of the declaration');

    const css = themeCss.buildProgressBarCss({ customProgressBarColor: '#00ff88' });
    assert.match(css, /\.ytp-play-progress[^{]*\{[^}]*background: #00ff88 !important/);
    assert.match(css, /\.ytp-volume-slider-foreground::after[^{]*\{[^}]*background: #00ff88 !important/,
        'the volume slider follows the same accent, or the player looks half-themed');
});

test('the accent builder publishes both the hex and the rgb triple', () => {
    const css = themeCss.buildAccentColorCss({ themeAccentColor: '#ff0000' });
    assert.match(css, /--ytkit-accent: #ff0000 !important/);
    assert.match(css, /--ytkit-accent-rgb: 255,0,0 !important/,
        'rgba() consumers need the triple, and deriving it in CSS is not possible');

    const other = themeCss.buildAccentColorCss({ themeAccentColor: '#0080ff' });
    assert.match(other, /--ytkit-accent-rgb: 0,128,255 !important/,
        'the triple must be derived from the hex, not hardcoded');
});

test('the accent builder colors the watched bar under every name YouTube gives it', () => {
    const css = themeCss.buildAccentColorCss({ themeAccentColor: '#00ff66' });
    for (const selector of [
        '.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment',
        '.ytwThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress',
    ]) {
        assert.ok(css.includes(selector), `accent must name ${selector}`);
    }
});

test('the compact header shrinks the search box YouTube draws today', () => {
    const css = themeCss.buildCompactUnfixedHeaderCss();
    assert.match(css, /ytd-masthead \.ytSearchboxComponentInputBox[^{]*\{ height: 32px !important/);
    assert.match(css, /ytd-masthead \.ytSearchboxComponentSearchButton[^{]*\{ height: 32px !important/);
});

test('the compact header scrolls away and the page starts below it', () => {
    const css = themeCss.buildCompactUnfixedHeaderCss();
    assert.match(css, /#masthead-container \{ position: absolute !important;/,
        'an absolute masthead inside a fixed container stays on screen');
    assert.match(css, /ytd-page-manager \{ margin-top: 40px !important;/,
        'with no room left for it the header covers the top of the video');
});

test('the selection builder always emits a rule, so the caller owns the toggle', () => {
    const css = themeCss.buildSelectionColorCss({ selectionColor: '#0000ff' });
    assert.match(css, /::selection \{ background: #0000ff !important/);
    assert.match(css, /::-moz-selection \{ background: #0000ff !important/,
        'Firefox needs its own prefixed rule or selection stays default there');

    const fallback = themeCss.buildSelectionColorCss({});
    assert.match(fallback, /#2dd36f/, 'an unset colour falls back to the schema default');
});

test('Title Font reaches every kind of title and leaves the rest of the page alone', () => {
    assert.equal(themeCss.buildTitleFontCss({}), null);
    assert.equal(themeCss.buildTitleFontCss({ titleFontFamily: 'default' }), null);
    assert.equal(themeCss.buildTitleFontCss({ titleFontFamily: 'x; } body { display: none' }), null, 'only the listed fonts');
    const css = themeCss.buildTitleFontCss({ titleFontFamily: 'roboto' });
    assert.match(css, /font-family: Roboto, Arial, sans-serif !important/);
    const titles = css.match(/^html :is\(([^)]*)\)/)[1].split(', ');
    for (const wanted of ['#video-title', '.ytLockupMetadataViewModelTitle', '.shortsLockupViewModelHostMetadataTitle',
        'ytd-watch-metadata #title h1', '.ytPlayerOverlayVideoDetailsRendererTitle', '.daCustomTitle']) {
        assert.ok(titles.includes(wanted), wanted);
    }
    // UI Font's rule is important too, and names the same text by class.
    assert.ok(titles.some((one) => one.startsWith('#')), 'an id in the list outranks it');
    for (const [font, first] of [['system', 'system-ui'], ['readable', '"Atkinson Hyperlegible"']]) {
        assert.ok(themeCss.buildTitleFontCss({ titleFontFamily: font }).includes(`font-family: ${first}`), font);
    }
});

test('Title Font swaps its one style when the choice changes and takes it off with the default', () => {
    const sheets = new Set();
    const settings = { titleFontFamily: 'roboto' };
    const feature = themeCss.createTitleFontFeature({
        appState: { settings },
        injectStyle: (css) => {
            const sheet = { css, remove: () => sheets.delete(sheet) };
            sheets.add(sheet);
            return sheet;
        },
        t: (_key, fallback) => fallback
    });
    const schema = require('../../extension/core/settings-schema').SETTINGS_SCHEMA;
    assert.deepEqual(Object.keys(feature.options), [...schema.find((entry) => entry.key === 'titleFontFamily').enum]);
    feature.init();
    settings.titleFontFamily = 'system';
    feature.init();
    assert.equal(sheets.size, 1);
    assert.match([...sheets][0].css, /system-ui/);
    settings.titleFontFamily = 'default';
    feature.init();
    assert.equal(sheets.size, 0);
});

test('UI Font covers the page without naming YouTube\'s text classes, and skips the player', () => {
    let css = null;
    const feature = loadFeature('uiFontFamily', {
        getSetting: () => 'serif',
        injectStyle: (rule) => { css = rule; return { remove() {} }; }
    });
    feature.init();
    assert.match(css, /^ytd-app, ytd-app :not\(ytd-player, ytd-player \*\), /);
    assert.match(css, /font-family: Georgia/);
});

test('Theater Split\'s own title styling follows Title Font, then UI Font', () => {
    // Its rules outrank both, so the split title kept YouTube's font.
    const split = require('../../extension/features/sticky-video-styles');
    const meta = split.buildSplitMetaCss('#root');
    const own = meta.match(/#title h1,[^{]*\{([^}]*)\}/)[1].match(/font-family: ([^;]*) !important/)[1];
    assert.equal(own, 'var(--ytkit-title-font, var(--ytkit-ui-font, "YouTube Sans", Roboto, Arial, sans-serif))');

    let ui = null;
    loadFeature('uiFontFamily', {
        getSetting: () => 'serif',
        injectStyle: (rule) => { ui = rule; return { remove() {} }; }
    }).init();
    assert.match(ui, /html \{ --ytkit-ui-font: Georgia, [^}]*\}/);
    assert.match(themeCss.buildTitleFontCss({ titleFontFamily: 'system' }), /html \{ --ytkit-title-font: system-ui, [^}]*\}/);

    const css = [split.buildSplitShellCss('#root'), meta, split.buildSplitCommentsCss('#root')].join('\n');
    const fixed = [...css.matchAll(/\bfont(?:-family)?: ([^;]*(?:Roboto|YouTube Sans)[^;]*);/g)].filter(([, value]) => !value.includes('var(--ytkit-ui-font'));
    assert.deepEqual(fixed.map(([rule]) => rule), [], 'no other text in the split is stuck on one font');
});

test('every lifecycle spec names a feature and builds CSS for it', () => {
    assert.ok(Array.isArray(themeCss.LIFECYCLE_SPECS) && themeCss.LIFECYCLE_SPECS.length > 0);
    for (const spec of themeCss.LIFECYCLE_SPECS) {
        assert.ok(spec.id, 'a spec with no id cannot be toggled');
        assert.equal(typeof spec.buildCss, 'function', `${spec.id} must build its own CSS`);
        const css = spec.buildCss({});
        assert.ok(css === null || typeof css === 'string',
            `${spec.id} must return CSS or an explicit null, never undefined`);
    }
});

test('the accent reaches the selected chip under both chip names, above Styled Filter Chips', () => {
    const css = themeCss.buildAccentColorCss({ themeAccentColor: '#00ff66' });
    const rule = css.match(/([^{}]*)\{\s*background-color: #00ff66 !important;\s*\}/);
    assert.ok(rule, 'one rule paints the selected chip');
    const selectors = rule[1].split(',').map((part) => part.trim());
    assert.deepEqual(selectors, [':root yt-chip-cloud-chip-renderer[selected]', ':root .ytChipShapeActive']);
});
