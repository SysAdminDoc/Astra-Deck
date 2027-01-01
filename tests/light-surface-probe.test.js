'use strict';

// The browser probe itself needs pinning. It is the only check that can answer
// what colour the engine actually paints for these surfaces, and the source
// gate beside it cannot: `check-light-theme-lane.js` reads text and was green
// while the Digital Wellbeing card rendered at about 1.05:1.
//
// These are fast assertions about the probe's shape and reach. The probe's own
// verdict comes from `npm run smoke:light-surfaces`, which needs Chromium and
// runs in the release smoke chain.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const probe = require('../scripts/probe-light-surfaces.js');

test('the probe covers a child of every family the surface system repaints', () => {
    const visual = require('../extension/core/settings-visual-system.js');
    const css = visual.SURFACE_VISUAL_SYSTEM_CSS;

    const forced = new Set();
    for (const block of css.matchAll(/:is\(([^)]*)\)\s*\{[^}]*background:\s*var\(--ytkit-premium-panel\)\s*!important/g)) {
        for (const raw of block[1].split(',')) {
            const selector = raw.trim();
            if (selector.startsWith('.ytkit-')) forced.add(selector.slice(1));
        }
    }
    assert.ok(forced.size > 20, 'the forced-surface families must still be readable');

    // A family is covered when the probe renders something inside it. Not every
    // forced surface has relit children, so the floor is the families that do.
    const probed = new Set(probe.allCases().map(([panel]) => panel));
    const covered = [...probed].filter((panel) => forced.has(panel));
    assert.ok(covered.length >= 10,
        `the probe must reach at least ten forced families, reaches ${covered.length}`);
});

test('every probed child is a real class the extension renders', () => {
    const files = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { if (entry.name !== '_locales') walk(full); }
            else if (/\.(js|html)$/.test(full)) files.push(full);
        }
    }(path.join(repoRoot, 'extension')));
    const authored = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

    for (const [, child, label] of probe.allCases()) {
        // A row can add a state class after the name, such as "is-active".
        const [name] = child.split(' ');
        assert.ok(authored.includes(name),
            `${label}: .${name} must exist in the extension, or the probe measures nothing`);
    }
});

// A hover rule isn't there at rest. .ytkit-copy-title-btn went white on white under
// the pointer, and the thumbnail buttons went white on a pale wash, with every row in
// this probe passing.
test('the probe reads every row hovered as well as at rest, in both themes', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'scripts', 'probe-light-surfaces.js'), 'utf8');
    assert.match(source, /CSS\.forcePseudoState/, 'hover has to be forced, the probe has no pointer');
    assert.match(source, /report\.hover\[theme\] = await client\.evaluate\(READ_ROWS\)/,
        'each theme has to read the rows again under hover');
    assert.match(source, /failures\.push\(`\$\{label\} hovered/, 'a low hover reading has to fail the run');
});

test('the probe reads real stylesheets, not an empty page', () => {
    // The first version concatenated every extracted chunk into one <style>.
    // A single unbalanced brace in 816 KB of template literals made the browser
    // discard the rest, so every row reported the page default and the probe
    // passed while measuring nothing.
    for (const relative of ['extension/features/digital-wellbeing/index.js']) {
        const chunks = probe.extractCss(relative, null);
        assert.ok(Array.isArray(chunks), 'extractCss must return chunks, not a blob');
        assert.ok(chunks.length > 0, `${relative} must yield at least one CSS chunk`);
        assert.ok(chunks.some((chunk) => chunk.includes('ytkit-wellbeing-title')),
            `${relative} must yield the rules the probe measures`);
        for (const chunk of chunks) {
            const opens = (chunk.match(/\{/g) || []).length;
            const closes = (chunk.match(/\}/g) || []).length;
            assert.equal(opens, closes, 'an unbalanced chunk would poison the sheet it lands in');
        }
    }
});

// ytkit.js has `${origin}/*` and '*://*/*' in plain code. Read as comment openers
// they ran on to the next real comment and took about 205 KB of the file with
// them, AI Summary's whole sheet included, and every row under those rules still
// passed, reading the panel's own color.
test('a path in a JS string can\'t swallow the rules after it', () => {
    const rules = probe.extractCss('extension/ytkit.js', null).join('\n');
    for (const selector of ['.ytkit-aisum-citation', '.ytkit-aisum-head h3', 'html:not([dark]) .ytkit-aisum-library']) {
        assert.ok(rules.includes(selector), `${selector} has to reach the probe page`);
    }
});

// parentEl.querySelector('.ytkit-ql-toggle')?.focus({ preventScroll: true }) looks like
// selector{body} to the matcher. Its open paren made the parser swallow the rest of that
// <style>: 174 rules, Quick Links and the queue button among them.
test('a JS call that looks like a rule never reaches the page', () => {
    const rules = probe.extractCss('extension/ytkit.js', null).join('\n');
    assert.ok(!rules.includes('querySelector('), 'a JS call was taken for a selector');
    for (const selector of ['.ytkit-queue-btn', '#ytkit-ql-wrap', '.ytkit-ql-drop']) {
        assert.ok(rules.includes(selector), `${selector} has to reach the probe page`);
    }
    for (const [, prelude] of rules.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
        assert.ok(probe.isBalancedPrelude(prelude), `this would swallow what follows it: ${prelude.trim().slice(0, 120)}`);
    }
});

// injectStyle(['a{}', 'b{}'].join('')) puts the string joint "', '" in front of every
// rule after the first. Chromium drops those as bad selectors, four of them in the
// local captions block.
test('a CSS array joined in JS reaches the page without its string joints', () => {
    const page = probe.extractCss('extension/ytkit.js', null).join('\n');
    assert.ok(/(^|\n)\.ytkit-localsub-text\{/.test(page), 'the local captions text rule has to reach the probe page');
    const joint = page.match(/(^|\n)['"]\s*,\s*['"][^{\n]{0,60}/);
    assert.equal(joint && joint[0].trim(), null, 'a rule kept a JS string joint');
});

test('a selector counts as balanced only when everything in it closes', () => {
    for (const good of [
        '.ytkit-a',
        'html:not([dark]) .ytkit-a:is(:hover, :focus-visible)',
        '.ytkit-a[title="a (b"]',
        ".ytkit-a[title='a]']"
    ]) {
        assert.ok(probe.isBalancedPrelude(good), good);
    }
    for (const bad of [
        "parentEl.querySelector('.ytkit-ql-toggle')?.focus(",
        "injectStyle('.ytkit-planned-livestream-hidden",
        '.ytkit-a)(',
        '.ytkit-a[(])'
    ]) {
        assert.ok(!probe.isBalancedPrelude(bad), bad);
    }
});

test('a sheet the parser gave up on fails the run', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'scripts', 'probe-light-surfaces.js'), 'utf8');
    assert.match(source, /document\.styleSheets\]\.map\(\(sheet\) => sheet\.cssRules\.length\)/,
        'the count has to come from what the browser parsed');
    assert.match(source, /failures\.push\(`sheet \$\{index\} kept only/, 'a lost sheet has to fail the run');
});

// Runs the page script against a small fake page, so the arithmetic can be read on its own.
function readRow(layers, pageGround = 'rgb(15, 15, 15)') {
    const style = (backgroundColor, backgroundImage = 'none') => ({ color: 'rgb(255, 255, 255)', backgroundColor, backgroundImage });
    const body = { style: style(pageGround), parentElement: null, appendChild() {} };
    let node = body;
    for (const [color, image] of [...layers].reverse()) {
        node = { style: style(color, image), parentElement: node, dataset: {} };
    }
    node.dataset.probe = '0';
    const document = {
        body,
        querySelectorAll: () => [node],
        createElement: () => ({ style: style('rgba(0, 0, 0, 0)'), parentElement: body, remove() {} })
    };
    const [row] = vm.runInNewContext(probe.READ_ROWS, { document, getComputedStyle: (el) => el.style });
    return row;
}

test('two translucent washes stack on what is under them, not on white', () => {
    const row = readRow([['rgba(255, 255, 255, 0.07)'], ['rgba(255, 255, 255, 0.05)']]);
    assert.equal(row.ground, 'rgb(43, 43, 43)');
    assert.ok(row.ratio > 10, `read ${row.ratio}:1`);
});

test('a single opaque ground stops the walk where it is', () => {
    assert.equal(readRow([['rgb(0, 128, 0)'], ['rgb(255, 0, 0)']]).ground, 'rgb(0, 128, 0)');
});

test('a gradient paints over its own element\'s color, not under it', () => {
    const row = readRow([['rgb(0, 0, 0)', 'linear-gradient(rgb(255, 255, 255), rgb(240, 240, 240))']]);
    assert.ok(row.ratio < 1.2, `read ${row.ratio}:1 on ${row.ground}`);
});

test('a theme setting that is off by default never reaches the probe page', () => {
    const page = probe.extractCss('extension/ytkit.js', null).join('\n');
    assert.doesNotMatch(page, /html:not\(\[light\]\)/);
    assert.match(page, /\.ytkit-trigger-btn/);
});

test('the probe page carries the settings panel\'s tokens', () => {
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-probe-settings-'));
    try {
        const page = fs.readFileSync(probe.buildPage(stage), 'utf8');
        assert.match(page, /#ytkit-settings-panel\s*\{[^{}]*--ytkit-v3-muted\s*:/,
            'without these, every row in the panel reads a fallback color');
    } finally {
        fs.rmSync(stage, { recursive: true, force: true });
    }
});

test('a real CSS comment still goes, and takes nothing else', () => {
    const written = path.join(os.tmpdir(), `astra-probe-comments-${process.pid}.js`);
    fs.writeFileSync(written, [
        "const glob = '*://*/*';",
        "const own = `${origin}/*`;",
        "const sheet = `.ytkit-kept-one { color: red; } /* gone { color: blue; } */ .ytkit-kept-two { color: green; }`;"
    ].join('\n'));
    try {
        const rules = probe.extractCss(path.relative(repoRoot, written), null).join('\n');
        assert.ok(rules.includes('.ytkit-kept-one'), 'the rule before the comment stays');
        assert.ok(rules.includes('.ytkit-kept-two'), 'the rule after the comment stays');
        assert.ok(!rules.includes('blue'), 'the comment goes');
    } finally {
        fs.rmSync(written, { force: true });
    }
});

test('the release smoke chain runs the probe', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['smoke:light-surfaces'], 'node scripts/probe-light-surfaces.js');
    assert.match(pkg.scripts['release:browser-smokes'], /npm run smoke:light-surfaces/,
        'a release must not ship without the computed-contrast proof');
});

test('the release smoke chain visually checks the reported dark-theme controls', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    const source = fs.readFileSync(
        path.join(repoRoot, 'scripts', 'probe-theme-control-regressions.js'), 'utf8');
    assert.equal(pkg.scripts['smoke:theme-controls'], 'node scripts/probe-theme-control-regressions.js');
    assert.match(pkg.scripts['release:browser-smokes'], /npm run smoke:theme-controls/);
    assert.match(source, /YTKitCore\.ICONS\[button\.dataset\.icon\]\(\)/,
        'the visual fixture must render the shipped shared icons');
    assert.match(source, /after: describePseudo\('::after'\)/,
        'the probe must inspect the native count decoration that drew the white bar');
    assert.match(source, /Page\.captureScreenshot/,
        'the probe must leave visual evidence, not only computed-style output');
});

// WHEN a class under a repainted surface sets its own text colour, the probe
// SHALL measure it without anyone remembering to add it.
//
// The hand-written list was picked twice and missed siblings both times: the
// subs banner got its button relit and not its stat rows, the context menu got
// its items and not its header. Enumerating from the source found seven more
// on the first run.
test('the probe derives its cases instead of relying on the hand-written list', () => {
    const visual = require('../extension/core/settings-visual-system.js');
    const styleSources = [
        'extension/ytkit.js',
        'extension/features/download-ui/index.js',
        'extension/features/video-hider/index.js'
    ]
        .map((rel) => path.join(repoRoot, rel))
        .filter((abs) => fs.existsSync(abs))
        .map((abs) => fs.readFileSync(abs, 'utf8'));

    const derived = probe.derivedCases(visual.SURFACE_VISUAL_SYSTEM_CSS, styleSources);
    assert.ok(derived.length >= 20,
        `derivation found only ${derived.length} descendants; it is meant to be the coverage, not a garnish`);

    // And the full set is strictly larger than the list somebody typed.
    assert.ok(probe.allCases().length > probe.CASES.length,
        'allCases must fold the derived set in, or the derivation is decorative');

    // Every derived pair is prefix-contained: the root's own name, then a BEM
    // separator. A pair that fails this is measuring an unrelated element.
    for (const [root, child] of derived) {
        assert.ok(child.startsWith(root + '-') || child.startsWith(root + '__'),
            `${child} is not a descendant of ${root}`);
    }
});

test('the derived cases reach the families the hand-written list kept missing', () => {
    const covered = new Set(probe.allCases().map(([panel, child]) => panel + '>' + child));
    // Each of these shipped below AA in light theme while the probe was green,
    // because nobody had listed it.
    for (const pair of [
        'ytkit-subs-load-banner>ytkit-subs-load-banner__stat-value',
        'ytkit-context-menu>ytkit-context-menu-header',
        'ytkit-dl-history-panel>ytkit-dl-history-panel__empty',
        'ytkit-speed-presets>ytkit-speed-presets__status',
        'ytkit-mediadl-banner>ytkit-mediadl-banner__title'
    ]) {
        assert.ok(covered.has(pair), `${pair} must be in the probe's coverage`);
    }
});
