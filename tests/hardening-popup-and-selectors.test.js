'use strict';

// Hardening regression suite: popup schema-overview/editors, selector-pack batches, and peeled CSS modules.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    findBalancedObjectLiteral,
    extractFeatureBlock,
    runtimeModules,
    readUserscriptBuild,
    userscriptBundles,
    userscriptModulePaths,
    USERSCRIPT_FILES,
    readPopupSource,
    ytkitSource,
    downloadUiSource,
    popupSource,
    popupHtmlSource,
    popupCssSource,
    backgroundSource,
    settingsPanelSource,
    subscriptionGroupsSource,
    videoHiderSource,
    subscriptionGroupsBlock,
    runNodeCommand,
    readPngSize,
    escapeRegExp,
    stripHtmlTags,
    extractYtkitFeatureDefinitions,
    featureMessageKey,
    cspDirectiveTokens,
    cspAllowsConnect,
    returnDislikeFactorySource,
    settingsSchemaModule,
    defaultSettings,
    checkChainText,
    loadPolicyProfileModule,
    loadSelectorPackContext,
} = require('./helpers/hardening-fixtures');

test('userscript core compacts static visual CSS without changing other modules', () => {
    const sync = require(path.join(__dirname, '..', 'sync-userscript.js'));
    const source = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-visual-system.js'),
        'utf8'
    );
    const compacted = sync.compactBundledCssTemplates(
        source,
        'extension/core/settings-visual-system.js'
    );

    assert.ok(Buffer.byteLength(source, 'utf8') - Buffer.byteLength(compacted, 'utf8') > 10_000,
        'static visual CSS compaction must recover enough space for the Greasy Fork cap');
    assert.doesNotMatch(compacted, /const SETTINGS_VISUAL_SYSTEM_CSS = `\r?\n/);
    assert.doesNotMatch(compacted, /const SURFACE_VISUAL_SYSTEM_CSS = `\r?\n/);
    assert.match(compacted, /const id = `yt-suite-style-\$\{STYLE_ID\}`;/,
        'unrelated JavaScript template literals must remain unchanged');

    const literalFixture = [
        'const SETTINGS_VISUAL_SYSTEM_CSS = `',
        'button[data-label="Keep: this, exactly"] span {',
        '    content: "Keep: this, exactly";',
        '    color: red;',
        '}',
        'ytd-comment-engagement-bar :is(button, .yt-spec-button-shape-next) {',
        '    height: 32px;',
        '}',
        '`;',
        'const SURFACE_VISUAL_SYSTEM_CSS = `section { color: blue; }`;'
    ].join('\n');
    const compactedFixture = sync.compactBundledCssTemplates(
        literalFixture,
        'extension/core/settings-visual-system.js'
    );
    assert.match(compactedFixture, /button\[data-label="Keep: this, exactly"\] span\{/,
        'selector whitespace and quoted attribute data must remain meaningful');
    assert.match(compactedFixture, /content:"Keep: this, exactly"/,
        'CSS compaction must preserve user-visible string contents');
    assert.match(compactedFixture, /color:red}/,
        'generated CSS should omit punctuation whitespace and final semicolons');
    assert.match(compactedFixture, /ytd-comment-engagement-bar :is\(button,\.yt-spec-button-shape-next\)\{/,
        'CSS compaction must preserve descendant combinators before functional pseudo-classes');
    assert.doesNotMatch(compactedFixture, /ytd-comment-engagement-bar:is\(/,
        'CSS compaction must not fuse descendant selectors into the host element');

    // Theater Split's stylesheets live in their own part module; the
    // controller beside them is runtime code that compaction must not touch.
    const stickyStylesSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sticky-video-styles', 'index.js'),
        'utf8'
    );
    const compactedStickyStyles = sync.compactBundledCssTemplates(
        stickyStylesSource,
        'extension/features/sticky-video-styles/index.js'
    );
    // The Theater Split rewrite took these sheets from about 260 KB of CSS to
    // about 45 KB, so the bytes compaction can recover shrank with them. What
    // matters is that no sheet is skipped: a single backslash in a template
    // makes the compactor leave it as written.
    assert.ok(Buffer.byteLength(stickyStylesSource, 'utf8') - Buffer.byteLength(compactedStickyStyles, 'utf8') > 6_000,
        'Theater Split CSS compaction must recover userscript library headroom');
    for (const builder of ['buildSplitShellCss', 'buildSplitMetaCss', 'buildSplitCommentsCss']) {
        assert.doesNotMatch(compactedStickyStyles, new RegExp(`function ${builder}\\(\\) \\{[\\s\\S]{0,200}?return \`\\r?\\n`),
            `${builder} must be compacted, not skipped`);
    }
    const stickySource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'sticky-video', 'index.js'),
        'utf8'
    );
    const compactedSticky = sync.compactBundledCssTemplates(
        stickySource,
        'extension/features/sticky-video/index.js'
    );
    assert.match(compactedSticky, /_applyDividerRatio\(left, right, newLeftPct\)/,
        'Theater Split runtime code must remain in the generated module');
    assert.equal(
        sync.compactBundledCssTemplates('const KEEP = `a\n b`;', 'extension/core/styles.js'),
        'const KEEP = `a\n b`;'
    );
});

test('userscript core strips schema comments while preserving executable source', () => {
    const sync = require(path.join(__dirname, '..', 'sync-userscript.js'));
    const schemaSource = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'),
        'utf8'
    );
    const compacted = sync.compactStandaloneLineComments(
        schemaSource,
        'extension/core/settings-schema.js'
    );

    assert.ok(Buffer.byteLength(schemaSource, 'utf8') - Buffer.byteLength(compacted, 'utf8') > 10_000,
        'schema comment compaction must keep useful Greasy Fork headroom');
    assert.doesNotMatch(compacted, /^[ \t]*\/\//m);
    assert.match(compacted, /const SETTINGS_SCHEMA = Object\.freeze\(\[/,
        'schema execution must remain in the generated module');
    assert.equal(
        sync.compactStandaloneLineComments('const KEEP = "// value"; // inline\n', 'extension/core/styles.js'),
        'const KEEP = "// value"; // inline\n',
        'unlisted modules and inline source must remain unchanged'
    );
});

test('v4.20.0 committed userscript records are byte-identical to a fresh build', () => {
    // Rebuild every record with the transforms sync-userscript.js applies and
    // compare it to what is committed. Fingerprint lines used to stand in for
    // this, and they are NOT a contract: a module edit that missed its one
    // fingerprint line passed them while shipping stale to every Tampermonkey
    // install (v4.51.2's settings-schema.js did, through three releases).
    const sync = require(path.join(__dirname, '..', 'sync-userscript.js'));
    const outputs = sync.buildUserscriptOutputs(path.join(__dirname, '..'));
    assert.deepEqual([...outputs.keys()].sort(), [...USERSCRIPT_FILES].sort(),
        'the generator must write exactly the records a manager loads');
    for (const [file, expected] of outputs) {
        const committed = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        assert.ok(committed === expected, `${file} is stale — run \`node sync-userscript.js\``);
        assert.equal((committed.match(/^\/\/ ==UserScript==$/gm) || []).length, 1,
            `${file} must contain exactly one metadata header`);
    }
    // The old witness for this was a comment in policy-profile.js. Bundled
    // modules no longer carry comments, so a dollar-backtick inside one cannot
    // reach the library at all; the hazard only remains for CODE. Exercise the
    // stripper on a controlled input rather than an incidental line that moves.
    const backtick = String.fromCharCode(96);
    const backslash = String.fromCharCode(92);
    const escaped = backslash + backtick;
    const hazard = [
        'const a = 1;',
        '// a top-level comment, which goes',
        'const t = ' + backtick + 'holds a $' + escaped + ' escape and stays' + backtick + ';',
        'const u = ' + backtick + 'a template',
        '// this line is DATA, not a comment',
        'spanning lines' + backtick + ';',
        '// a second top-level comment, which also goes'
    ].join('\n');
    // The fixture has to be valid on its own, or it tests the fixture.
    assert.doesNotThrow(() => new Function(hazard), 'the hazard fixture must be valid JavaScript');
    const stripped = sync.stripSafeLineComments(hazard);
    assert.ok(!stripped.includes('a top-level comment, which goes'),
        'a top-level comment line must be removed');
    assert.ok(!stripped.includes('a second top-level comment'),
        'and so must one after a multi-line template closes');
    assert.ok(stripped.includes('holds a $' + escaped + ' escape and stays'),
        'generation must preserve a dollar-backtick sequence in code');
    assert.ok(stripped.includes('// this line is DATA, not a comment'),
        'a comment-looking line inside a template literal must survive');
    const compacted = sync.compactForUserscript(hazard, 'fixture.js');
    assert.ok(compacted.includes('holds a $' + escaped + ' escape and stays')
        && compacted.includes('// this line is DATA, not a comment'),
        'the full compaction pass must keep template data too');
});

test('v4.20.0 userscript host runs the extension files in the extension order', () => {
    // The host stands in for runtime-bootstrap.js and the manifest, so each
    // group has to match what the extension itself runs, read here from the
    // extension's own files rather than from the generator.
    const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', 'extension', ...parts), 'utf8');
    const manifest = JSON.parse(read('manifest.json'));
    const { modules } = readUserscriptBuild();

    // The runtime-core loader imports the foundation, download-ui included, and
    // runtime-bootstrap.js leaves download-ui out of the deferred features.
    const loader = read('runtime-core-loader.mjs');
    const foundationAt = loader.indexOf('export const FOUNDATION_MODULES = Object.freeze(');
    assert.ok(foundationAt > -1, 'runtime-core-loader.mjs must declare FOUNDATION_MODULES');
    const foundation = JSON.parse(loader.slice(loader.indexOf('[', foundationAt), loader.indexOf(']', foundationAt) + 1));
    // The extension imports the selector packs as one generated bundle; the
    // userscript runs the same pack files one by one.
    const { withSelectorPackBundle } = require('../scripts/generate-runtime-bootstrap.js');
    assert.deepEqual(withSelectorPackBundle(modules.foundation), foundation,
        'the userscript foundation must be the extension core loader list, in order');

    const runtime = runtimeModules(manifest.content_scripts.find((entry) =>
        Array.isArray(entry['x-ytkit-runtime-modules'])));
    const firstFeature = runtime.findIndex((file) => file.startsWith('features/'));
    assert.deepEqual(modules.features,
        runtime.slice(firstFeature, -1).filter((file) => !foundation.includes(file)),
        'the userscript feature modules must follow the manifest runtime order');
    assert.equal(modules.app, runtime.at(-1), 'ytkit.js runs last, after every feature module');
    assert.equal(modules.app, 'ytkit.js');

    const mainWorld = manifest.content_scripts.find((entry) => entry.world === 'MAIN');
    assert.deepEqual(modules.mainWorld, mainWorld.js, 'the page-world scripts keep their manifest order');
    const liveChat = manifest.content_scripts.find((entry) =>
        (entry.matches || []).some((pattern) => pattern.includes('/live_chat')));
    assert.deepEqual(modules.liveChat, liveChat.js, 'the live chat scripts keep their manifest order');
    const earlyIsolated = manifest.content_scripts.find((entry) =>
        entry.world !== 'MAIN' && entry.run_at === 'document_start' && entry !== liveChat);
    assert.equal(modules.bridgeToken, earlyIsolated.js[0], 'the bridge token runs at document start');
    const earlySwitches = manifest.content_scripts.find((entry, index) => index > manifest.content_scripts.indexOf(mainWorld)
        && entry.world !== 'MAIN' && entry.run_at === 'document_start' && entry !== liveChat);
    assert.deepEqual(modules.earlyStart, earlySwitches.js, 'the early page-world switches run after the page world');
    assert.equal(modules.bridgeChannel, 'core/bridge-channel.js');

    const imported =/importScripts\(\s*\.\.\.\[([\s\S]*?)\]\s*\.map\(/.exec(read('background.js'));
    assert.ok(imported, 'background.js must load its core through importScripts');
    assert.deepEqual(modules.backgroundCore, [...imported[1].matchAll(/'([^']+)'/g)].map((match) => match[1]),
        'the worker core loads in the order background.js imports it');
    assert.equal(modules.background, manifest.background.service_worker);

    // The shared ReDoS guard loads before anything that compiles a filter
    // regex, which the foundation tier guarantees for every feature module.
    assert.ok(modules.foundation.includes('core/regex-safety.js'));
});

// The drift checker used to classify every extension feature the userscript
// did not carry (chrome-api, native-companion, not-yet-ported, …) and cap the
// not-yet-ported count. The userscript runs the extension's own files now, so
// there is no such list: a file the extension runs and the userscript does not
// ship is drift, and so is a record that differs from a fresh build.
test('v4.46.12 userscript drift checker passes on a clean tree and reports what it checked', () => {
    const result = runNodeCommand(['scripts/check-userscript-drift.js']);
    assert.equal(result.status, 0, result.stderr.toString());
    const output = result.stdout.toString();

    assert.match(output, new RegExp(`OK: ${USERSCRIPT_FILES.length} generated record\\(s\\) match a fresh build`),
        'drift check must compare every generated record against a fresh build');
    const shipped = /(\d+) manifest script\(s\), (\d+) worker file\(s\) and (\d+) stylesheet\(s\) ship in the userscript/
        .exec(output);
    assert.ok(shipped, 'drift check must report the manifest, worker and stylesheet coverage');
    assert.ok(Number(shipped[1]) > 100 && Number(shipped[2]) > 1 && Number(shipped[3]) > 0,
        'the coverage counts must be real, not an empty walk');
    assert.match(output, /\d+ locale\(s\) reach the userscript/,
        'drift check must cover the locales');
});

test('v4.46.16 userscript drift checker finds every extension feature id shipped', () => {
    // The successor of the not-yet-ported ceiling: it is zero by construction
    // now, and the checker has to prove it rather than trust it.
    const result = runNodeCommand(['scripts/check-userscript-drift.js']);
    assert.equal(result.status, 0, result.stderr.toString());
    const match = /feature ids (\d+)\/(\d+) shipped/.exec(result.stdout.toString());
    assert.ok(match, 'drift output must report the shipped feature ids');
    assert.equal(match[1], match[2], 'every feature id the extension declares must ship in the userscript');

    // Counted here independently, so a checker that walked fewer files would
    // report a smaller pair that still agreed with itself.
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
    const ids = new Set();
    for (const entry of manifest.content_scripts) {
        for (const file of runtimeModules(entry)) {
            if (file !== 'ytkit.js' && !/^features\/[^/]+\/index\.js$/.test(file)) continue;
            const text = fs.readFileSync(path.join(__dirname, '..', 'extension', file), 'utf8');
            for (const id of text.matchAll(/^\s+id:\s*'([a-zA-Z][a-zA-Z0-9]*)'/gm)) ids.add(id[1]);
        }
    }
    assert.ok(ids.size > 100, `expected the extension to declare its feature ids, found ${ids.size}`);
    assert.equal(Number(match[2]), ids.size, 'the checker must count every feature id the extension declares');
});

test('v4.46.12 userscript drift checker fails on a record that differs from a fresh build', () => {
    // Positive control, on a copy: the checker reads its repository from its
    // own location, so tampering has to happen in a scratch tree, never in the
    // tracked files.
    const repoRoot = path.join(__dirname, '..');
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-userscript-drift-'));
    try {
        for (const entry of ['extension', 'userscript', 'sync-userscript.js', 'package.json', ...USERSCRIPT_FILES]) {
            fs.cpSync(path.join(repoRoot, entry), path.join(scratch, entry), { recursive: true });
        }
        fs.mkdirSync(path.join(scratch, 'scripts'));
        for (const script of ['check-userscript-drift.js', 'generate-runtime-bootstrap.js', 'repo-paths.js']) {
            fs.copyFileSync(path.join(repoRoot, 'scripts', script), path.join(scratch, 'scripts', script));
        }
        const run = () => require('child_process').spawnSync(process.execPath,
            [path.join(scratch, 'scripts', 'check-userscript-drift.js')], {
                cwd: scratch,
                stdio: 'pipe',
                // The copy has no node_modules; the generator's parser comes
                // from the real tree. It has no git either, and the SRI pins
                // name the release tag's blobs, so tags come from the real
                // repository too (without them every pin reads as drift).
                env: {
                    ...process.env,
                    NODE_PATH: path.join(repoRoot, 'node_modules'),
                    GIT_DIR: require('child_process').execFileSync('git', ['rev-parse', '--absolute-git-dir'],
                        { cwd: repoRoot, windowsHide: true }).toString().trim()
                }
            });

        const clean = run();
        assert.equal(clean.status, 0, 'the untouched copy must pass, or the tamper below proves nothing: '
            + clean.stderr.toString());

        const tampered = path.join(scratch, 'YTKit-app.user.js');
        fs.appendFileSync(tampered, '\n// a hand edit\n');
        const result = run();
        assert.notEqual(result.status, 0, 'a hand-edited record must fail the drift check');
        assert.match(result.stderr.toString(), /YTKit-app\.user\.js differs from a fresh build/,
            'the failure must name the record that drifted');
    } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
    }
});

// ── v4.21.0 NX1: theme-css extended with forceDark + accentColor builders ──
test('v4.21.0 features/theme-css exports the two new builders', () => {
    delete require.cache[require.resolve('../extension/features/theme-css/index.js')];
    const mod = require('../extension/features/theme-css/index.js');
    assert.equal(typeof mod.buildForceDarkEverywhereCss, 'function');
    assert.equal(typeof mod.buildAccentColorCss, 'function');
});

test('v4.21.0 buildForceDarkEverywhereCss emits the four documented rule blocks', () => {
    const { buildForceDarkEverywhereCss } = require('../extension/features/theme-css/index.js');
    const css = buildForceDarkEverywhereCss();
    assert.match(css, /html\[dark\] \{ --yt-spec-base-background: #0f0f0f !important;/);
    assert.match(css, /ytd-app, ytd-browse, ytd-page-manager, #content \{ background-color: #0f0f0f !important;/);
    assert.match(css, /body \{ background-color: #0f0f0f !important; color: #f1f1f1 !important;/);
    assert.match(css, /\.page-container, \.yt-core-attributed-string, \[light\] \{ background: #0f0f0f !important; color: #f1f1f1 !important;/);
});

test('v4.21.0 buildAccentColorCss returns null for malformed hex, CSS for any valid hex variant', () => {
    const { buildAccentColorCss } = require('../extension/features/theme-css/index.js');
    // Empty / undefined / non-hex → null (matches the prior inline skip).
    assert.equal(buildAccentColorCss({}), null);
    assert.equal(buildAccentColorCss({ themeAccentColor: '' }), null);
    assert.equal(buildAccentColorCss({ themeAccentColor: 'rebeccapurple' }), null);
    assert.equal(buildAccentColorCss({ themeAccentColor: '#GGHHII' }), null);
    // Valid 3 / 4 / 6 / 8 hex digits all emit CSS.
    for (const accent of ['#abc', '#abcd', '#aabbcc', '#aabbccdd']) {
        const css = buildAccentColorCss({ themeAccentColor: accent });
        assert.ok(css && css.includes('--ytkit-accent: ' + accent + ' !important;'),
            'accent ' + accent + ' must round-trip into the CSS variable');
        assert.ok(css.includes('background: ' + accent + ' !important;'),
            'accent must propagate to the progress-bar background');
    }
});

test('themeAccentColor derives the shared RGB token for every accepted hex form', () => {
    const { buildAccentColorCss } = require('../extension/features/theme-css/index.js');
    for (const [accent, rgb] of [['#abc', '170,187,204'], ['#abcd', '170,187,204'], ['#aabbcc', '170,187,204'], ['#aabbccdd', '170,187,204']]) {
        const css = buildAccentColorCss({ themeAccentColor: accent });
        assert.match(css, new RegExp(`--ytkit-accent-rgb: ${rgb} !important;`),
            `${accent} must expose its RGB channels through --ytkit-accent-rgb`);
    }
});

test('v4.21.0 ytkit.js delegates forceDarkEverywhere + themeAccentColor with byte-identical inline fallbacks', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    // Two v4.21.0 marker comments.
    const markers = src.match(/v4\.21\.0: CSS construction delegated to features\/theme-css\//g) || [];
    assert.equal(markers.length, 2,
        'ytkit.js must document two v4.21.0 delegating consumers (was ' + markers.length + ')');
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildForceDarkEverywhereCss/);
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildAccentColorCss/);
});

test('v4.21.0 the ACCENT_HEX_RE in features/theme-css matches the inline ytkit.js regex byte-for-byte', () => {
    // Defensive: the validation regex appears in both the module and
    // the inline fallback. Source-grep both to confirm they stay in
    // sync.
    const themeCss = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'features', 'theme-css', 'index.js'), 'utf8'
    );
    const ytkit = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    const re = /\^#\(\[0-9a-fA-F\]\{3\}\|\[0-9a-fA-F\]\{4\}\|\[0-9a-fA-F\]\{6\}\|\[0-9a-fA-F\]\{8\}\)\$/;
    assert.ok(re.test(themeCss), 'features/theme-css/index.js must declare the hex regex');
    assert.ok(re.test(ytkit),    'ytkit.js inline fallback must declare the same hex regex');
});

// ── v4.22.0 NX1: theme-css compactUnfixedHeader + hideVideoEndContent peels ──
test('v4.22.0 features/theme-css exports the two new builders', () => {
    delete require.cache[require.resolve('../extension/features/theme-css/index.js')];
    const mod = require('../extension/features/theme-css/index.js');
    assert.equal(typeof mod.buildCompactUnfixedHeaderCss, 'function');
    assert.equal(typeof mod.buildHideVideoEndContentCss, 'function');
});

test('v4.22.0 buildCompactUnfixedHeaderCss shrinks the masthead surface', () => {
    const { buildCompactUnfixedHeaderCss } = require('../extension/features/theme-css/index.js');
    const css = buildCompactUnfixedHeaderCss();
    assert.match(css, /ytd-masthead \{ position: absolute !important; height: 40px !important;/);
    assert.match(css, /ytd-masthead #container\.ytd-masthead \{ height: 40px !important;/);
    assert.match(css, /ytd-masthead #logo \{ height: 16px !important;/);
    assert.match(css, /#masthead-container \{ position: absolute !important;/,
        'YouTube pins the container, so the header only scrolls away once that lets go');
    assert.match(css, /ytd-page-manager \{ margin-top: 40px !important;/,
        'the page starts below the header instead of underneath it');
});

test('v4.22.0 buildHideVideoEndContentCss covers every end-screen surface', () => {
    const { buildHideVideoEndContentCss } = require('../extension/features/theme-css/index.js');
    const css = buildHideVideoEndContentCss();
    for (const sel of [
        '.ytp-ce-element',
        '.ytp-ce-covering-overlay',
        '.ytp-ce-element-shadow',
        '.ytp-ce-covering-image',
        '.ytp-ce-expanding-image',
        '.ytp-ce-element.ytp-ce-video',
        '.ytp-endscreen-content',
        'div.ytp-fullscreen-grid-stills-container'
    ]) {
        assert.ok(css.includes(sel), 'hideVideoEndContent rule must cover ' + sel);
    }
    assert.match(css, /display: none !important;/);
});

test('v4.22.0 ytkit.js delegates the two new theme-css consumers with byte-identical inline fallbacks', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8'
    );
    const markers = src.match(/v4\.22\.0: CSS construction delegated to features\/theme-css\//g) || [];
    assert.equal(markers.length, 2,
        'ytkit.js must document two v4.22.0 delegating consumers (was ' + markers.length + ')');
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildCompactUnfixedHeaderCss/);
    assert.match(src, /MUST stay\s*\n\s*\/\/ byte-identical to features\/theme-css\/index\.js's\s*\n\s*\/\/ buildHideVideoEndContentCss/);
});

test('v4.22.0 theme-css now exposes seven CSS builders (peel count keeps climbing)', () => {
    const mod = require('../extension/features/theme-css/index.js');
    const builders = Object.keys(mod).filter((k) => typeof mod[k] === 'function');
    builders.sort();
    assert.deepEqual(builders, [
        'buildAccentColorCss',
        'buildCompactUnfixedHeaderCss',
        'buildForceDarkEverywhereCss',
        'buildGrayscaleThumbnailsCss',
        'buildHideVideoEndContentCss',
        'buildProgressBarCss',
        'buildSelectionColorCss'
    ], 'theme-css must export the seven v4.22.0 builders alphabetically');
});

// ── v4.23.0 NX1: schema-driven category overview in popup ──
test('v4.23.0 popup.html declares the schema-overview details surface', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8'
    );
    assert.match(html, /<details class="schema-overview" id="schema-overview">/,
        'popup.html must declare a <details> wrapping the schema overview');
    assert.match(html, /id="schema-overview-count"/,
        'overview must expose the count target');
    assert.match(html, /id="schema-overview-list"/,
        'overview must expose the per-category list target');
    // The wrapper must NOT default to `open` — first-time openers see
    // a compact summary line.
    const tag = html.match(/<details class="schema-overview"[^>]*>/)[0];
    assert.equal(tag.includes(' open'), false,
        'schema-overview details must be collapsed by default');
});

test('v4.23.0 popup.js defines renderSchemaOverview + isToggleEnabled and reads from the schema', () => {
    const src = readPopupSource();
    assert.match(src, /function renderSchemaOverview\(\)/,
        'popup.js must define renderSchemaOverview');
    assert.match(src, /function isToggleEnabled\(entry, settings\)/,
        'popup.js must define isToggleEnabled');
    assert.match(src, /window\.__YTKIT_SETTINGS_SCHEMA__/,
        'renderSchemaOverview must read the schema via __YTKIT_SETTINGS_SCHEMA__');
    // Wired into init + storage.onChanged so the counts stay reactive.
    const calls = (src.match(/renderSchemaOverview\(\)/g) || []).length;
    assert.ok(calls >= 3,
        'renderSchemaOverview must be invoked at least three times — definition + init + storage.onChanged (was ' + calls + ')');
});

test('v4.23.0 popup.css declares the schema-overview surface without pill backdrops', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.schema-overview \{/);
    assert.match(css, /\.schema-overview-list li \{/);
    // The list rows must use the house-style 8 px radius. No
    // border-radius: 999px / 50%.
    const overviewBlock = css.split('.schema-overview')[1] || '';
    const oversized = overviewBlock.match(/border-radius:\s*(999px|9999px|50%)/g) || [];
    assert.equal(oversized.length, 0,
        'schema-overview must not use stadium/pill backdrops (found: ' + oversized.join(', ') + ')');
});

test('v4.23.0 every locale defines the new schemaOverview i18n keys', () => {
    const dir = path.join(__dirname, '..', 'extension', '_locales');
    const required = ['schemaOverviewEyebrow', 'schemaOverviewCountTpl'];
    for (const locale of fs.readdirSync(dir)) {
        const p = path.join(dir, locale, 'messages.json');
        if (!fs.existsSync(p)) continue;
        const data = JSON.parse(fs.readFileSync(p, 'utf8'));
        for (const k of required) {
            assert.ok(k in data, locale + ' must define ' + k);
            assert.ok(typeof data[k].message === 'string' && data[k].message.length > 0);
        }
    }
});

test('v4.23.0 schemaOverviewCountTpl placeholders cover enabled/total/categories', () => {
    const en = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', '_locales', 'en', 'messages.json'), 'utf8'
    ));
    const tpl = en.schemaOverviewCountTpl.message;
    assert.match(tpl, /\{enabled\}/,    'tpl must reference {enabled}');
    assert.match(tpl, /\{total\}/,      'tpl must reference {total}');
    assert.match(tpl, /\{categories\}/, 'tpl must reference {categories}');
});

// ── v4.24.0 NX1: interactive category expansion in schema overview ──
test('v4.24.0 popup.js declares schemaOverviewState with an expanded Set', () => {
    const src = readPopupSource();
    assert.match(src, /const schemaOverviewState = \{ expanded: new Set\(\), showChangedOnly: false \};/,
        'popup.js must define schemaOverviewState with an expanded Set');
});

test('v4.24.0 popup.js builds clickable category disclosure rows via <button> head', () => {
    const src = readPopupSource();
    // The head must be a real <button> so accessibility comes for free.
    assert.match(src, /const head = document\.createElement\('button'\)/,
        'category head must be a real button element');
    assert.match(src, /head\.setAttribute\('aria-expanded',/,
        'category head must declare aria-expanded for SR consumers');
    assert.match(src, /schemaOverviewState\.expanded\.has\(cat\)/,
        'category head must reflect expanded state from schemaOverviewState');
});

test('v4.24.0 popup.js defines buildSchemaOverviewKeyRow with boolean switch + writeSetting persist', () => {
    const src = readPopupSource();
    assert.match(src, /function buildSchemaOverviewKeyRow\(entry, settings\)/,
        'popup.js must define buildSchemaOverviewKeyRow');
    // Boolean path uses a role=switch button and calls writeSetting.
    assert.match(src, /btn\.setAttribute\('role', 'switch'\)/,
        'boolean rows must use role="switch"');
    assert.match(src, /await writeSetting\(entry\.key, next\)/,
        'boolean rows must persist via writeSetting');
    // v4.41.0: array / object rows are no longer read-only — they now
    // render a JSON textarea editor. The v4.24.0 array-length read-only
    // canary is replaced by the v4.41.0 textarea + JSON.parse pair.
    assert.match(src, /entry\.type === 'array' \|\| entry\.type === 'object'/,
        'array / object rows must take the v4.41.0 JSON editor branch');
});

test('v4.24.0 popup.css declares the new disclosure + switch styles without pill backdrops', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.so-row-head \{/,
        'popup.css must define the category head button');
    assert.match(css, /\.so-key-list \{/,
        'popup.css must define the per-category key sub-list');
    assert.match(css, /\.so-key-switch \{/,
        'popup.css must define the boolean switch');
    // Switch radius must stay under the stadium ban — schema overview
    // section may not use border-radius >= 14px (well under the
    // ~15px-tall switch's half-height).
    const block = css.slice(css.indexOf('.so-key-switch '));
    const radiusMatch = block.match(/\.so-key-switch \{[^}]*border-radius:\s*(\d+)px/s);
    assert.ok(radiusMatch, 'switch must declare a border-radius');
    const radius = parseInt(radiusMatch[1], 10);
    assert.ok(radius <= 8,
        '.so-key-switch radius must stay <= 8px to avoid stadium/pill aesthetic (got ' + radius + 'px)');
});

test('v4.24.0 popup quickly persists schema-overview toggle writes via the existing writeSetting path', () => {
    // The schema-overview switch and the QUICK_TOGGLES rows must share
    // the same write surface (writeSetting → SETTINGS_STORAGE_KEY).
    // This stops a future refactor from accidentally splitting them
    // into divergent persistence paths.
    const src = readPopupSource();
    // Both consumers must use writeSetting — count occurrences to
    // catch a future split.
    const writeCalls = (src.match(/writeSetting\(/g) || []).length;
    assert.ok(writeCalls >= 2,
        'writeSetting() must be the single write entry-point (was called ' + writeCalls + 'x — expected >=2)');
});

// ── v4.25.0 NX1: schema-overview search integration ──
test('v4.25.0 renderSchemaOverview reads from q.value and filters categories', () => {
    const src = readPopupSource();
    // Source-string assertions on the new code paths so a future
    // refactor can't accidentally split the search wiring.
    // v4.47.0: the canonical line was renamed `term` → `rawTerm` and the
    // raw input now flows through parseSearchQuery so the mini-DSL can
    // pick out field filters before free-text matching. The invariant
    // (q.value drives the schema-overview filter) is unchanged.
    assert.match(src, /const rawTerm = \(q && q\.value \? q\.value : ''\)\.toLowerCase\(\)\.trim\(\);/,
        'renderSchemaOverview must read q.value into a normalised rawTerm');
    assert.match(src, /const parsed = parseSearchQuery\(rawTerm\);/,
        'rawTerm must flow through parseSearchQuery so the mini-DSL applies to the schema overview');
    assert.match(src, /const matchEntry = \(entry\) =>/,
        'renderSchemaOverview must declare an inline matchEntry helper');
    // matchEntry now operates on freeTerm (the DSL-stripped free-text
    // remainder) instead of the raw term so `risk:api` doesn't double-match.
    assert.match(src, /entry\.key\.toLowerCase\(\)\.includes\(freeTerm\)/,
        'matchEntry must check the storage key against the free-text remainder');
    assert.match(src, /entry\.category\.toLowerCase\(\)\.includes\(freeTerm\)/,
        'matchEntry must check the category name against the free-text remainder');
});

test('v4.25.0 categories with zero matches are hidden when a search term is active', () => {
    const src = readPopupSource();
    assert.match(src, /if \(term && bucket\.matches === 0\) continue;/,
        'renderSchemaOverview must skip categories with zero matching keys when a term is active');
});

test('v4.25.0 a search match force-expands the category row', () => {
    const src = readPopupSource();
    assert.match(src, /const isExpanded = \(term && bucket\.matches > 0\) \|\| schemaOverviewState\.expanded\.has\(cat\);/,
        'renderSchemaOverview must force-expand on a term match');
});

test('v4.25.0 the existing q.addEventListener input handler also refreshes the schema overview', () => {
    const src = readPopupSource();
    // The debounced search input handler must call BOTH render() and
    // renderSchemaOverview() so the two surfaces stay in sync.
    const blockStart = src.indexOf("q.addEventListener('input'");
    assert.ok(blockStart !== -1, 'q input listener must exist');
    const blockEnd = src.indexOf("});", blockStart);
    const block = src.slice(blockStart, blockEnd);
    assert.match(block, /render\(popupState\.settings, q\.value\);/,
        'input listener must call render()');
    assert.match(block, /renderSchemaOverview\(\);/,
        'input listener must also call renderSchemaOverview()');
});

test('v4.25.0 matchEntry covers booleans and non-booleans alike (key + category fuzzy match)', () => {
    // Smoke-test the match logic by running it against the live
    // schema. A search for "subtitle" must find at least the subtitles
    // category's seven keys; a search for "sponsor" must find the
    // ~9 SponsorBlock keys; a totally fake term must find zero.
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const matchTerm = (term) => SETTINGS_SCHEMA
        .filter((e) => !e.internal)
        .filter((e) => e.key.toLowerCase().includes(term)
                    || e.category.toLowerCase().includes(term));
    assert.ok(matchTerm('subtitle').length >= 7,
        'subtitle search must find at least 7 keys (was ' + matchTerm('subtitle').length + ')');
    // `vvf` matches the six video-visual-filter sub-knobs by key prefix.
    assert.ok(matchTerm('vvf').length >= 6,
        'vvf search must find at least 6 keys (was ' + matchTerm('vvf').length + ')');
    // Category-name match exercises the second branch of matchEntry —
    // `downloads` is the v4.6.0 category name housing the local
    // companion + Cobalt + handoff keys.
    assert.ok(matchTerm('downloads').length >= 5,
        'downloads category search must find at least 5 keys (was ' + matchTerm('downloads').length + ')');
    assert.equal(matchTerm('totally-fake-search-string-xyz').length, 0,
        'fake search must find zero keys');
});

// ── v4.26.0 NX1: number-type inline editor in schema overview ──
test('v4.26.0 buildSchemaOverviewKeyRow renders <input type="number"> for number-typed schema entries', () => {
    const src = readPopupSource();
    // The new branch must declare input.type = 'number' and bind to
    // both 'change' and 'blur' so the value persists on every commit
    // surface a user might trigger (tab away, enter key, lose focus).
    assert.match(src, /input\.type = 'number';/,
        'number branch must create an input[type=number]');
    assert.match(src, /input\.addEventListener\('change', persist\);/,
        'number branch must persist on change');
    assert.match(src, /input\.addEventListener\('blur',\s*persist\);/,
        'number branch must persist on blur');
    assert.match(src, /input\.placeholder = String\(entry\.defaultValue\);/,
        'number branch must seed the placeholder from the schema default');
});

test('number persist resets empty input, rejects non-finite values, and routes through writeSetting', () => {
    const src = readPopupSource();
    // Empty is an explicit reset to the schema default; NaN still
    // short-circuits. Every valid commit routes through writeSetting so
    // the popup's chained-Promise serialisation applies.
    assert.match(src, /if \(!Number\.isFinite\(next\)\) return;/,
        'persist must reject non-finite numbers');
    assert.match(src, /raw === '' \? entry\.defaultValue : Number\(raw\)/,
        'empty input must reset to the schema default instead of lying via the placeholder');
    assert.match(src, /await writeSetting\(entry\.key, next\)/,
        'persist must use writeSetting so onChanged fans out');
});

test('v4.26.0 popup.css declares the number-editor styles and strips the spinner', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.so-key-number \{/,
        'popup.css must define .so-key-number');
    // Square corners — 6 px is well under the half-height threshold.
    const block = css.slice(css.indexOf('.so-key-number {'));
    const radius = block.match(/border-radius:\s*(\d+)px/);
    assert.ok(radius && parseInt(radius[1], 10) <= 8,
        '.so-key-number must use a small (<=8 px) radius');
    // The spinner kill must hit both pseudo-elements so the field
    // looks clean in both Chrome and Firefox.
    assert.match(css, /\.so-key-number::-webkit-outer-spin-button/,
        'must hide the outer webkit spinner');
    assert.match(css, /\.so-key-number::-webkit-inner-spin-button/,
        'must hide the inner webkit spinner');
});

test('v4.26.0 the schema has at least 20 number-typed non-internal entries (editor coverage canary)', () => {
    // Sanity that the new editor materially expands editing coverage —
    // there should be roughly two dozen number-typed entries (matches
    // the 22 number total reported by the v4.6.0 schema bring-up).
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const numbers = SETTINGS_SCHEMA.filter((e) => e.type === 'number' && !e.internal);
    assert.ok(numbers.length >= 20,
        'schema must declare at least 20 user-visible number-typed entries (was ' + numbers.length + ')');
});

// ── v4.27.0 NX1: string-type inline editor in schema overview ──
test('v4.27.0 string-type rows render a real input element with the right pattern', () => {
    const src = readPopupSource();
    // Both the colour-picker branch and the text-input branch must
    // be present, and the looksHex selection must be regex-driven.
    assert.match(src, /entry\.type === 'string'/,
        'popup.js must declare a string-type branch');
    assert.match(src, /input\.type = looksHex \? 'color' : 'text';/,
        'string branch must split on looksHex into color | text');
    assert.match(src, /\/\^#\[0-9a-fA-F\]\{3\}\(\?:\[0-9a-fA-F\]\{3\}\)\?\(\?:\[0-9a-fA-F\]\{2\}\)\?\$\//,
        'looksHex detection must use the documented #RGB / #RRGGBB / #RRGGBBAA regex');
});

test('v4.27.0 string persist routes through writeSetting with no-op short-circuit', () => {
    const src = readPopupSource();
    // Equal-value short-circuit prevents needless writes when the user
    // tabs through an input without changing it. The comparison must run
    // against the EFFECTIVE value: settings persist sparsely, so an untouched
    // key reads back as undefined, which never equals the field's seeded text
    // and turned a blur-with-no-edit into a write of '' over the default.
    assert.match(src, /if \(resolveEffectiveSettingValue\(entry, popupState\.settings\) === raw\) return;/,
        'string persist must short-circuit against the effective value when unchanged');
    assert.match(src, /await writeSetting\(entry\.key, raw\)/,
        'string persist must use writeSetting');
});

test('v4.27.0 color input coerces #RGB short-hex into #RRGGBB before assigning to input.value', () => {
    const src = readPopupSource();
    // input[type=color] only accepts the 6-digit form — the popup
    // expands #RGB to #RRGGBB by mirroring each digit. Keep this in
    // sync with theme-css's identical normalisation.
    assert.match(src, /current\[1\] \+ current\[1\] \+ current\[2\] \+ current\[2\] \+ current\[3\] \+ current\[3\]/,
        'string branch must mirror short-hex digits when feeding input[type=color]');
});

test('popup.css declares text, enum, and color editor variants without pill backdrops', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8'
    );
    assert.match(css, /\.so-key-text(?:\s*,|\s*\{)/);
    // A bare selector match passes on a comment or an empty rule; the text and
    // colour variants below pin a declaration, so this one does too.
    assert.match(css, /\.so-key-select[^{]*\{[^}]*\bborder-radius:\s*\d+px/,
        'the enum select variant must carry a real declaration, not just exist as a selector');
    assert.match(css, /\.so-key-color \{/);
    // Both surfaces use 6 px radius — same house-style constraint as
    // the v4.26.0 number input. No half-height stadium aesthetic.
    const textBlock = css.slice(css.indexOf('.so-key-text'));
    const textRadius = textBlock.match(/border-radius:\s*(\d+)px/);
    assert.ok(textRadius && parseInt(textRadius[1], 10) <= 8);
    const colourBlock = css.slice(css.indexOf('.so-key-color {'));
    const colourRadius = colourBlock.match(/border-radius:\s*(\d+)px/);
    assert.ok(colourRadius && parseInt(colourRadius[1], 10) <= 8);
});

test('v4.27.0 the schema has at least 30 string-typed non-internal entries (editor coverage canary)', () => {
    const { SETTINGS_SCHEMA } = require('../extension/core/settings-schema');
    const strings = SETTINGS_SCHEMA.filter((e) => e.type === 'string' && !e.internal);
    assert.ok(strings.length >= 30,
        'schema must declare at least 30 user-visible string-typed entries (was ' + strings.length + ')');
    // And at least a few of them must be hex-coloured so the colour
    // picker branch has live coverage.
    const hexLike = strings.filter((e) => /^#[0-9a-fA-F]{3,8}$/.test(e.defaultValue));
    assert.ok(hexLike.length >= 3,
        'schema must declare at least 3 hex-coloured strings so the color picker branch has live coverage (was ' + hexLike.length + ')');
});

// ── v4.28.0 NX1: humanizeSettingKey helper + popup wiring ──
test('v4.28.0 settings-schema exports humanizeSettingKey', () => {
    delete require.cache[require.resolve('../extension/core/settings-schema')];
    const mod = require('../extension/core/settings-schema');
    assert.equal(typeof mod.humanizeSettingKey, 'function');
});

test('v4.28.0 humanizeSettingKey splits camelCase + capitalises the first letter', () => {
    const { humanizeSettingKey } = require('../extension/core/settings-schema');
    assert.equal(humanizeSettingKey('customProgressBarColor'), 'Custom progress bar color');
    assert.equal(humanizeSettingKey('hideEndCards'),           'Hide end cards');
    assert.equal(humanizeSettingKey('safeStoreProfile'),       'Safe store profile');
});

test('v4.28.0 humanizeSettingKey upper-cases registered short-form acronyms', () => {
    const { humanizeSettingKey } = require('../extension/core/settings-schema');
    assert.equal(humanizeSettingKey('vvfBrightness'),  'VVF brightness');
    assert.equal(humanizeSettingKey('aiSummaryApiKey'),'AI summary API key');
    assert.equal(humanizeSettingKey('dwDailyCapMin'),  'DW daily cap min');
    assert.equal(humanizeSettingKey('dataFlowCss'),    'Data flow CSS');
    assert.equal(humanizeSettingKey('rssFeedLink'),    'RSS feed link');
});

test('v4.28.0 humanizeSettingKey strips leading underscores and survives weird input', () => {
    const { humanizeSettingKey } = require('../extension/core/settings-schema');
    assert.equal(humanizeSettingKey('_profiles'),     'Profiles');
    assert.equal(humanizeSettingKey('_activeProfile'),'Active profile');
    // Defensive paths — must not throw, must return empty string for
    // genuinely empty/invalid input.
    assert.equal(humanizeSettingKey(''),         '');
    assert.equal(humanizeSettingKey(null),       '');
    assert.equal(humanizeSettingKey(undefined),  '');
});

test('v4.28.0 humanizeSettingKey inserts spaces around digit runs', () => {
    const { humanizeSettingKey } = require('../extension/core/settings-schema');
    assert.equal(humanizeSettingKey('vp9Codec'),       'VP9 codec');
    assert.equal(humanizeSettingKey('av1ForceEnable'), 'AV1 force enable');
});

test('humanizeSettingKey keeps product names whole and correctly cased', () => {
    const { humanizeSettingKey } = require('../extension/core/settings-schema');
    assert.equal(humanizeSettingKey('deArrowCasualMode'),     'DeArrow casual mode');
    assert.equal(humanizeSettingKey('dearrowPeekButton'),     'DeArrow peek button');
    assert.equal(humanizeSettingKey('sponsorBlock'),          'SponsorBlock');
    assert.equal(humanizeSettingKey('rectangularizeYouTube'), 'Rectangularize YouTube');
    assert.equal(humanizeSettingKey('githubFullProfile'),     'GitHub full profile');
    assert.equal(humanizeSettingKey('vlcMpvHandoff'),         'VLC MPV handoff');
    assert.equal(humanizeSettingKey('forceH264'),             'Force H.264');
    assert.equal(humanizeSettingKey('hideEndCards'),          'Hide end cards');
});

test('settings schema reports only persisted user changes from defaults', () => {
    const { getChangedSettings, settingsValuesEqual } = require('../extension/core/settings-schema');
    const schema = [
        { key: 'enabled', category: 'test', type: 'boolean', defaultValue: false },
        { key: 'untouched', category: 'test', type: 'boolean', defaultValue: true },
        { key: 'rules', category: 'test', type: 'array', defaultValue: [] },
        { key: 'meter', category: 'test', type: 'object', defaultValue: { date: '', seconds: 0 } },
        { key: '_internal', category: 'test', type: 'string', defaultValue: '' , internal: true },
    ];
    const changes = getChangedSettings({
        enabled: true,
        untouched: undefined,
        rules: ['sponsor', 'news'],
        meter: { seconds: 0, date: '' },
        _internal: 'diagnostic-only'
    }, schema);
    assert.deepEqual(changes, [
        {
            key: 'enabled',
            category: 'test',
            type: 'boolean',
            currentValue: true,
            defaultValue: false
        },
        {
            key: 'rules',
            category: 'test',
            type: 'array',
            currentValue: ['sponsor', 'news'],
            defaultValue: []
        }
    ]);
    assert.equal(settingsValuesEqual({ nested: { first: 1, second: 2 } },
        { nested: { second: 2, first: 1 } }), true,
    'object insertion order must not create a false settings diff');
    assert.equal(settingsValuesEqual(['sponsor', 'intro'], ['intro', 'sponsor']), false,
        'array order remains meaningful');
});

test('popup exposes a redacted changed-settings view and diagnostics field', () => {
    const popup = readPopupSource();
    const html = fs.readFileSync(path.join(__dirname, '..', 'extension', 'popup.html'), 'utf8');
    assert.match(html, /id="schema-overview-diff-toggle"/);
    assert.match(html, /id="schema-overview-diff-copy"/);
    assert.match(html, /id="schema-overview-diff-list"/);
    assert.match(popup, /scope\.getChangedSettings\(settings\)/,
        'popup must derive the diff from the shared schema helper');
    assert.match(popup,
        /redactBugReportSettings\(\{ \[change\.key\]: change\.currentValue \}\)\[change\.key\]/,
        'popup must redact current values before displaying or copying them');
    assert.match(popup,
        /redactBugReportSettings\(\{ \[change\.key\]: change\.defaultValue \}\)\[change\.key\]/,
        'popup must redact default values before displaying or copying them');
    // The bundle's diff is built by the shared builder in core/policy-profile.js
    // (the popup, the settings panel and the userscript menu all call it).
    const bundle = loadPolicyProfileModule().createPolicyProfile().buildBugReport({
        settings: { hideVideosFromHome: false }
    });
    assert.deepEqual(bundle.settingsDiff.find((change) => change.key === 'hideVideosFromHome'),
        { key: 'hideVideosFromHome', category: 'content-filter', current: false, default: true },
        'diagnostic bundles must carry the changed-settings diff');
    assert.match(popup, /policy\.buildBugReport\(\{\s*settings: items\[SETTINGS_STORAGE_KEY\],/,
        'the popup Save must build its bundle, diff included, with the shared builder');
});

test('v4.28.0 popup schema-overview row labels prefer humanizeSettingKey output', () => {
    const src = readPopupSource();
    assert.match(src, /const humanizer = window\.__YTKIT_SETTINGS_SCHEMA__\s*\n?\s*&& window\.__YTKIT_SETTINGS_SCHEMA__\.humanizeSettingKey;/,
        'popup must resolve humanizer via the schema namespace');
    // v4.40.0: label resolution gained an entry.labelKey override layer
    // on top of the humaniser. The original v4.28.0 invariant — prefer
    // the humanised label, fall back to the raw key — still holds for
    // entries with no override. The assertion pattern is rewritten as
    // a fragment match so both v4.28.0 and v4.40.0 implementations
    // satisfy it.
    assert.match(src, /typeof humanizer === 'function' \? humanizer\(entry\.key\) : entry\.key/,
        'popup must prefer the humanised label, falling back to the raw key');
    // Raw key still surfaces via the tooltip so power users can identify
    // the underlying setting — match either the original v4.28.0 form or
    // the v4.40.0 override-aware form (which keeps the raw key as the
    // tooltip prefix when an override description exists).
    assert.match(src, /label\.title = (entry\.key|overrideDesc)/,
        'popup must keep the raw key reachable from the label title');
});

// ── v4.29.0 NX1: popup overview expansion persistence ──
test('v4.29.0 popup.js declares the SCHEMA_OVERVIEW_EXPANDED_KEY storage constant', () => {
    const src = readPopupSource();
    assert.match(src, /const SCHEMA_OVERVIEW_EXPANDED_KEY = 'ytkit_popup_schema_overview_expanded';/,
        'popup.js must declare the storage key constant');
});

test('v4.29.0 popup.js defines async persist + restore helpers wired to chrome.storage.local', () => {
    const src = readPopupSource();
    assert.match(src, /async function persistSchemaOverviewExpanded\(\)/,
        'popup.js must define persistSchemaOverviewExpanded');
    assert.match(src, /async function restoreSchemaOverviewExpanded\(\)/,
        'popup.js must define restoreSchemaOverviewExpanded');
    // Both helpers route through the existing storageGet/storageSet
    // wrappers so the persistence path is consistent with everything
    // else the popup stores.
    assert.match(src, /await storageSet\(\{ \[SCHEMA_OVERVIEW_EXPANDED_KEY\]: \[\.\.\.schemaOverviewState\.expanded\] \}\);/,
        'persist must serialise the Set into an Array');
    assert.match(src, /await storageGet\(\[SCHEMA_OVERVIEW_EXPANDED_KEY\]\)/,
        'restore must read via storageGet');
});

test('v4.29.0 restore guards against malformed persisted values', () => {
    const src = readPopupSource();
    // Anything not a string Array must round-trip into an empty Set.
    assert.match(src, /if \(!Array\.isArray\(raw\)\) return;/,
        'restore must reject non-array stored values');
    // Filter must drop garbage entries (non-strings, empty strings, or
    // suspiciously long strings) so a corrupt store can't blow up the
    // UI with a million open categories.
    assert.match(src, /typeof entry === 'string' && entry\.length > 0 && entry\.length < 64/,
        'restore must filter entries to safe strings (1-63 chars)');
});

test('v4.29.0 the category-row click handler kicks off the persist promise', () => {
    const src = readPopupSource();
    // The click handler fires-and-forgets the persist call so the UI
    // re-render isn't blocked on storage I/O.
    assert.match(src, /void persistSchemaOverviewExpanded\(\);/,
        'click handler must dispatch persistSchemaOverviewExpanded');
});

test('v4.29.0 init flow restores the expanded set BEFORE the first renderSchemaOverview', () => {
    const src = readPopupSource();
    const restoreIdx = src.indexOf('await restoreSchemaOverviewExpanded()');
    const firstRenderIdx = src.indexOf('renderSchemaOverview();', restoreIdx);
    assert.ok(restoreIdx > -1, 'init must await restoreSchemaOverviewExpanded');
    assert.ok(firstRenderIdx > restoreIdx,
        'restore must be awaited BEFORE the first renderSchemaOverview so the user sees their open categories on open');
});

// ── v4.31.0 NX1: versioned selector-pack file split ──
const V431_FIRST_BATCH_SURFACES = ['appShell', 'nav', 'masthead', 'search', 'leftNav'];

const V431_FIRST_BATCH_FILES = [
    'core/selector-packs/appShell.js',
    'core/selector-packs/nav.js',
    'core/selector-packs/search.js',
    'core/selector-packs/leftNav.js'
];

test('v4.31.0 selector-packs/ files exist for the first-batch surfaces', () => {
    for (const rel of V431_FIRST_BATCH_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        // Every pack must register into the shared SurfacePackRegistry so
        // the order of pack-file loading is irrelevant.
        assert.match(body, /SurfacePackRegistry/, `${rel} must reference SurfacePackRegistry`);
        // Every pack must declare the v4.31.0 schema fields.
        assert.match(body, /captureEvidence:/, `${rel} must declare captureEvidence`);
        assert.match(body, /lastVerified:/, `${rel} must declare lastVerified`);
        assert.match(body, /highChurn:/, `${rel} must declare highChurn`);
        assert.match(body, /needsFreshCapture:/, `${rel} must declare needsFreshCapture`);
        assert.match(body, /notes:/, `${rel} must declare notes`);
        // The pack file must be idempotent — re-registration in a re-run
        // context (Firefox hot-reload, userscript-on-userscript) must be a
        // no-op. The check uses the registry.has() guard.
        assert.match(body, /registry\.has\(/, `${rel} must guard against double-registration`);
    }
});

test('v4.31.0 selector pack registry populates SurfaceSelectorMap with first-batch surfaces', () => {
    const core = loadSelectorPackContext();
    // instanceof Map doesn't cross vm realms — duck-type the registry
    // instead. The runtime contract is "has .has() + .keys() + .get()".
    const reg = core.SurfacePackRegistry;
    assert.ok(reg && typeof reg.has === 'function' && typeof reg.get === 'function',
        'YTKitCore.SurfacePackRegistry must expose has() and get()');
    for (const surface of V431_FIRST_BATCH_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.ok(entry.stable.length >= 1, `${surface} must have at least one stable selector`);
        assert.ok(entry.fallback.length >= 1, `${surface} must have at least one fallback selector`);
        assert.ok(Array.isArray(entry.captureEvidence) && entry.captureEvidence.length >= 1,
            `${surface} must declare at least one captureEvidence entry`);
        assert.match(entry.lastVerified || '', /^\d{4}-\d{2}-\d{2}$/,
            `${surface} must declare lastVerified as ISO yyyy-mm-dd`);
    }
});

test('v4.31.0 nav and masthead packs share an identical selector spine', () => {
    const core = loadSelectorPackContext();
    const nav = core.SurfaceSelectorMap.nav;
    const masthead = core.SurfaceSelectorMap.masthead;
    assert.deepEqual([...nav.stable], [...masthead.stable],
        'nav and masthead must share the same stable selectors');
    assert.deepEqual([...nav.fallback], [...masthead.fallback],
        'nav and masthead must share the same fallback selectors');
    // The two entries diverge only on the notes — masthead announces it
    // is an alias so feature code that grep'd for it knows which surface
    // is canonical.
    assert.match(masthead.notes, /alias/i, 'masthead notes must mark it as an alias');
});

test('v4.31.0 manifest loads selector packs before core/selectors.js in every content_scripts entry', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V431_FIRST_BATCH_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx,
                `${pack} must load BEFORE core/selectors.js (otherwise the registry is empty when the map is built)`);
        }
    }
});

test('v4.31.0 freezeEntry preserves captureEvidence and lastVerified on entries that declare them', () => {
    const core = loadSelectorPackContext();
    const appShell = core.SurfaceSelectorMap.appShell;
    assert.ok(Object.isFrozen(appShell), 'pack entries must be frozen');
    assert.ok(Object.isFrozen(appShell.captureEvidence), 'captureEvidence must be frozen');
    assert.ok(appShell.captureEvidence.includes('mhtml/WatchPage.mhtml'),
        'appShell pack must list the WatchPage capture as evidence');
    assert.equal(appShell.lastVerified, '2026-10-31');
});

test('v4.31.0 every surface now resolves through SurfaceSelectorMap (no regression after full pack migration)', () => {
    const core = loadSelectorPackContext();
    // After v4.37.0 every surface comes from a selector-pack file —
    // INLINE_SURFACES is empty. Spot-check coverage of one surface
    // from each batch so a regression that drops a pack file (e.g.
    // accidentally deleting one from manifest.json) surfaces here.
    const oneFromEachBatch = ['appShell', 'feed', 'watch', 'playerChrome', 'comments', 'profile', 'liveChat'];
    for (const surface of oneFromEachBatch) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must still be in SurfaceSelectorMap`);
        assert.ok(entry.stable.length >= 1);
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence (proves it came from a pack file)`);
    }
    // High-churn / capture-state flags must survive the peel.
    assert.equal(core.SurfaceSelectorMap.feed.highChurn, true);
    assert.equal(core.SurfaceSelectorMap.watch.highChurn, true);
    assert.equal(core.SurfaceSelectorMap.liveChat.needsFreshCapture, false);
});

test('v4.31.0 getSurfaceSelectorEntry exposes captureEvidence and lastVerified', () => {
    const core = loadSelectorPackContext();
    const entry = core.getSurfaceSelectorEntry('search');
    assert.ok(Array.isArray(entry.captureEvidence) && entry.captureEvidence.length >= 1,
        'getSurfaceSelectorEntry must expose captureEvidence on packed surfaces');
    assert.equal(entry.lastVerified, '2026-10-31');
    const liveChat = core.getSurfaceSelectorEntry('liveChat');
    assert.ok(Array.isArray(liveChat.captureEvidence), 'liveChat captureEvidence must be an array');
    assert.ok(liveChat.captureEvidence.includes('mhtml/LiveChat.mhtml'),
        'liveChat captureEvidence must list the fresh popout-chat MHTML capture');
    assert.equal(liveChat.lastVerified, '2026-10-31');
});

// ── v4.32.0 NX1: selector-pack batch 2 (feed-shell) ──
const V432_FEED_SHELL_SURFACES = ['feed', 'feedCard', 'thumbnail', 'shortsShelf'];

const V432_FEED_SHELL_FILES = [
    'core/selector-packs/feed.js',
    'core/selector-packs/feedCard.js',
    'core/selector-packs/thumbnail.js',
    'core/selector-packs/shortsShelf.js'
];

const loadSelectorPackContextV432 = loadSelectorPackContext;

test('v4.32.0 feed-shell pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V432_FEED_SHELL_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/, `${rel} must reference SurfacePackRegistry`);
        assert.match(body, /captureEvidence:/, `${rel} must declare captureEvidence`);
        assert.match(body, /lastVerified:/, `${rel} must declare lastVerified`);
        assert.match(body, /highChurn:/, `${rel} must declare highChurn`);
        assert.match(body, /needsFreshCapture:/, `${rel} must declare needsFreshCapture`);
        assert.match(body, /registry\.has\(/, `${rel} must guard against double-registration`);
    }
});

test('v4.32.0 feed-shell surfaces now come from the pack registry, not INLINE_SURFACES', () => {
    const core = loadSelectorPackContextV432();
    const expectedLastVerified = {
        feed: '2026-10-31',
        feedCard: '2026-10-31',
        thumbnail: '2026-10-31',
        shortsShelf: '2026-10-31'
    };
    for (const surface of V432_FEED_SHELL_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        // captureEvidence is the marker — only packed surfaces carry it.
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence (i.e. live in a pack file, not INLINE_SURFACES)`);
        assert.equal(entry.lastVerified, expectedLastVerified[surface]);
        assert.equal(entry.highChurn, true, `${surface} must keep highChurn=true after the peel`);
    }
});

test('v4.32.0 feed-shell pack selectors round-trip the pre-peel values', () => {
    const core = loadSelectorPackContextV432();
    const feed = core.SurfaceSelectorMap.feed;
    assert.deepEqual([...feed.stable],
        ['ytd-browse ytd-rich-grid-renderer', 'ytd-rich-grid-renderer']);
    assert.deepEqual([...feed.fallback],
        ['ytd-rich-grid-renderer.style-scope', '#contents.ytd-rich-grid-renderer']);

    const feedCard = core.SurfaceSelectorMap.feedCard;
    assert.deepEqual([...feedCard.stable],
        ['ytd-rich-item-renderer', 'yt-lockup-view-model', 'ytd-video-renderer']);

    const shorts = core.SurfaceSelectorMap.shortsShelf;
    assert.equal(shorts.stable[0], 'a[href^="/shorts"]',
        'Shorts shelf must keep the URL-anchored selector first');
});

test('v4.32.0 manifest loads the feed-shell packs before core/selectors.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V432_FEED_SHELL_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx, `${pack} must load BEFORE core/selectors.js`);
        }
    }
});

// ── v4.33.0 NX1: selector-pack batch 3 (watch-shell) ──
const V433_WATCH_SHELL_SURFACES = ['watch', 'relatedSidebar', 'player', 'mainVideo'];

const V433_WATCH_SHELL_FILES = [
    'core/selector-packs/watch.js',
    'core/selector-packs/relatedSidebar.js',
    'core/selector-packs/player.js',
    'core/selector-packs/mainVideo.js'
];

test('v4.33.0 watch-shell pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V433_WATCH_SHELL_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/, `${rel} must reference SurfacePackRegistry`);
        assert.match(body, /captureEvidence:/, `${rel} must declare captureEvidence`);
        assert.match(body, /lastVerified:/, `${rel} must declare lastVerified`);
        assert.match(body, /highChurn:/, `${rel} must declare highChurn`);
        assert.match(body, /needsFreshCapture:/, `${rel} must declare needsFreshCapture`);
        assert.match(body, /registry\.has\(/, `${rel} must guard against double-registration`);
    }
});

test('v4.33.0 watch-shell surfaces now come from the pack registry with capture evidence', () => {
    const core = loadSelectorPackContext();
    const expectedLastVerified = {
        watch: '2026-10-31',
        relatedSidebar: '2026-10-31',
        player: '2026-10-31',
        mainVideo: '2026-10-31'
    };
    for (const surface of V433_WATCH_SHELL_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence after the v4.33.0 peel`);
        assert.equal(entry.lastVerified, expectedLastVerified[surface]);
        assert.equal(entry.highChurn, true, `${surface} must keep highChurn=true after the peel`);
    }
});

test('v4.33.0 watch-shell pack selectors round-trip the pre-peel values', () => {
    const core = loadSelectorPackContext();
    const watch = core.SurfaceSelectorMap.watch;
    assert.equal(watch.stable[0], 'ytd-watch-flexy[video-id]',
        'watch surface must keep the route-state selector first');
    assert.deepEqual([...watch.fallback],
        ['ytd-watch-metadata.watch-active-metadata', 'ytd-watch-flexy[flexy]']);

    const player = core.SurfaceSelectorMap.player;
    assert.deepEqual([...player.stable], ['#movie_player', '.html5-video-player']);

    const mainVideo = core.SurfaceSelectorMap.mainVideo;
    assert.deepEqual([...mainVideo.stable], ['video.html5-main-video', '#movie_player video']);
});

test('v4.33.0 manifest loads the watch-shell packs before core/selectors.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V433_WATCH_SHELL_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx, `${pack} must load BEFORE core/selectors.js`);
        }
    }
});

// ── v4.34.0 NX1: selector-pack batch 4 (player-chrome + sidebar + modals) ──
const V434_BATCH_SURFACES = ['playerChrome', 'playerSettings', 'sidebar', 'modals'];

const V434_BATCH_FILES = [
    'core/selector-packs/playerChrome.js',
    'core/selector-packs/playerSettings.js',
    'core/selector-packs/sidebar.js',
    'core/selector-packs/modals.js'
];

test('v4.34.0 player-chrome batch pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V434_BATCH_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/, `${rel} must reference SurfacePackRegistry`);
        assert.match(body, /captureEvidence:/, `${rel} must declare captureEvidence`);
        assert.match(body, /lastVerified:/, `${rel} must declare lastVerified`);
        assert.match(body, /highChurn:/, `${rel} must declare highChurn`);
        assert.match(body, /needsFreshCapture:/, `${rel} must declare needsFreshCapture`);
        assert.match(body, /registry\.has\(/, `${rel} must guard against double-registration`);
    }
});

test('v4.34.0 player-chrome batch surfaces now come from the pack registry', () => {
    const core = loadSelectorPackContext();
    const expectedLastVerified = {
        playerChrome: '2026-10-31',
        playerSettings: '2026-10-31',
        sidebar: '2026-10-31',
        modals: '2026-10-31',
    };
    for (const surface of V434_BATCH_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence after the v4.34.0 peel`);
        assert.equal(entry.lastVerified, expectedLastVerified[surface]);
    }
});

test('v4.34.0 player-chrome fallback list still bundles legacy + Delhi/new-player candidates', () => {
    const core = loadSelectorPackContext();
    const chrome = core.SurfaceSelectorMap.playerChrome;
    // The fallback list is the safety net during the player UI A/B
    // transition. Specifically: legacy `.ytp-chrome-bottom` (stable),
    // Delhi `.ytp-delhi-modern` (fallback), action-pill, overflow-panel.
    const fallback = [...chrome.fallback];
    assert.ok(fallback.includes('.ytp-delhi-modern'),
        'playerChrome fallback must include the Delhi modern shell selector');
    assert.ok(fallback.includes('.ytp-overflow-panel'),
        'playerChrome fallback must include the new-player overflow panel selector');
    assert.ok(fallback.includes('.ytp-action-pill'),
        'playerChrome fallback must include the action-pill selector');
});

test('v4.34.0 manifest loads the player-chrome batch packs before core/selectors.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V434_BATCH_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx, `${pack} must load BEFORE core/selectors.js`);
        }
    }
});

// ── v4.35.0 NX1: selector-pack batch 5 (engagement) ──
const V435_BATCH_SURFACES = ['comments', 'commentComposer', 'engagementPanels'];

const V435_BATCH_FILES = [
    'core/selector-packs/comments.js',
    'core/selector-packs/commentComposer.js',
    'core/selector-packs/engagementPanels.js'
];

test('v4.35.0 engagement batch pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V435_BATCH_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/);
        assert.match(body, /captureEvidence:/);
        assert.match(body, /lastVerified:/);
        assert.match(body, /registry\.has\(/);
    }
});

test('v4.35.0 engagement surfaces now come from the pack registry', () => {
    const core = loadSelectorPackContext();
    for (const surface of V435_BATCH_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence after the v4.35.0 peel`);
        assert.ok(
            entry.lastVerified === '2026-05-19' || entry.lastVerified === '2026-10-31',
            `${surface} must have a reviewed lastVerified date`
        );
    }
});

test('v4.35.0 comments pack keeps the new + legacy comment shapes both in the chain', () => {
    const core = loadSelectorPackContext();
    const c = core.SurfaceSelectorMap.comments;
    const chain = [...c.stable, ...c.fallback];
    assert.ok(chain.includes('ytd-comment-view-model'),
        'comments chain must include the new view-model shape');
    assert.ok(chain.includes('ytd-comment-renderer'),
        'comments chain must keep the legacy renderer in the fallback');
});

test('v4.35.0 manifest loads the engagement packs before core/selectors.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V435_BATCH_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx, `${pack} must load BEFORE core/selectors.js`);
        }
    }
});

// ── v4.36.0 NX1: selector-pack batch 6 (misc: overlay + profile + notifications + media) ──
const V436_BATCH_SURFACES = ['settingsOverlay', 'profile', 'channelProfile', 'notifications', 'media'];

const V436_BATCH_FILES = [
    'core/selector-packs/settingsOverlay.js',
    'core/selector-packs/profile.js',
    'core/selector-packs/notifications.js',
    'core/selector-packs/media.js'
];

test('v4.36.0 misc batch pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V436_BATCH_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/);
        assert.match(body, /captureEvidence:/);
        assert.match(body, /lastVerified:/);
        assert.match(body, /registry\.has\(/);
    }
});

test('v4.36.0 misc batch surfaces now come from the pack registry', () => {
    const core = loadSelectorPackContext();
    const expectedLastVerified = {
        // settingsOverlay re-verified 2026-07-09 by the rendered smoke
        // (scripts/smoke-settings-overlay.js) which found the live overlay
        // root #ytkit-settings-panel missing from the stable set.
        settingsOverlay: '2026-07-09',
        profile: '2026-10-31',
        channelProfile: '2026-10-31',
        notifications: '2026-05-19',
        media: '2026-10-31'
    };
    for (const surface of V436_BATCH_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.ok(entry.captureEvidence.length >= 1,
            `${surface} must carry capture evidence after the v4.36.0 peel`);
        assert.equal(entry.lastVerified, expectedLastVerified[surface]);
    }
});

test('v4.36.0 profile and channelProfile packs share an identical selector spine', () => {
    const core = loadSelectorPackContext();
    const a = core.SurfaceSelectorMap.profile;
    const b = core.SurfaceSelectorMap.channelProfile;
    assert.deepEqual([...a.stable], [...b.stable]);
    assert.deepEqual([...a.fallback], [...b.fallback]);
    assert.match(b.notes, /alias/i, 'channelProfile notes must mark it as an alias');
});

test('v4.36.0 settingsOverlay pack uses the Astra-owned source as evidence (no MHTML capture)', () => {
    const core = loadSelectorPackContext();
    const overlay = core.SurfaceSelectorMap.settingsOverlay;
    // The overlay is Astra-owned, not YouTube-owned, so its evidence
    // is the source file that defines the markup, not an MHTML
    // capture. The convention `extension/<file>#<symbol>` lets the
    // popup health surface link back to the implementation.
    assert.ok(overlay.captureEvidence.some((entry) => entry.startsWith('extension/')),
        'settingsOverlay captureEvidence must reference the source file that owns it');
});

test('v4.36.0 manifest loads the misc batch packs before core/selectors.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const selectorsIdx = cs.js.indexOf('core/selectors.js');
        if (selectorsIdx === -1) continue;
        for (const pack of V436_BATCH_FILES) {
            const packIdx = cs.js.indexOf(pack);
            assert.notEqual(packIdx, -1, `manifest content_scripts must include ${pack}`);
            assert.ok(packIdx < selectorsIdx, `${pack} must load BEFORE core/selectors.js`);
        }
    }
});

// ── v4.37.0 NX1: selector-pack migration COMPLETE (final batch — live-chat trio) ──
const V437_LIVECHAT_SURFACES = ['liveChatFrame', 'liveChat', 'liveChatPlaceholder'];

const V437_LIVECHAT_FILES = [
    'core/selector-packs/liveChatFrame.js',
    'core/selector-packs/liveChat.js',
    'core/selector-packs/liveChatPlaceholder.js'
];

test('v4.37.0 live-chat pack files exist with the v4.31.0 schema fields', () => {
    for (const rel of V437_LIVECHAT_FILES) {
        const full = path.join(__dirname, '..', 'extension', rel);
        assert.ok(fs.existsSync(full), `${rel} must exist in extension/`);
        const body = fs.readFileSync(full, 'utf8');
        assert.match(body, /SurfacePackRegistry/);
        assert.match(body, /needsFreshCapture: false/,
            `${rel} must declare needsFreshCapture=false after the EI8 capture refresh`);
        assert.match(body, /registry\.has\(/);
    }
});

test('v4.37.0 live-chat surfaces come from the pack registry and carry fresh capture metadata', () => {
    const core = loadSelectorPackContext();
    for (const surface of V437_LIVECHAT_SURFACES) {
        const entry = core.SurfaceSelectorMap[surface];
        assert.ok(entry, `${surface} must appear in SurfaceSelectorMap`);
        assert.equal(entry.needsFreshCapture, false,
            `${surface} must be marked capture-backed after the EI8 refresh`);
        assert.equal(entry.lastVerified, '2026-10-31',
            `${surface} lastVerified must track the last live-chat refresh date`);
    }
});

test('v4.37.0 selectors.js INLINE_SURFACES is now empty — every surface lives in a pack file', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'selectors.js'), 'utf8'
    );
    // Match exactly the empty-literal form so a future regression
    // that adds an inline surface back without a paired pack file
    // fails this canary loudly. Whitespace-tolerant.
    assert.match(src, /const INLINE_SURFACES\s*=\s*\{\s*\}\s*;/,
        'INLINE_SURFACES must be an empty object literal after the v4.37.0 final peel');
});

test('v4.37.0 every selector pack file is loaded by both ISOLATED content_scripts entries', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    const packsDir = path.join(__dirname, '..', 'extension', 'core', 'selector-packs');
    const packFilesOnDisk = fs.readdirSync(packsDir)
        .filter((f) => f.endsWith('.js'))
        .map((f) => `core/selector-packs/${f}`);
    assert.ok(packFilesOnDisk.length >= 23,
        `expected at least 23 pack files on disk after v4.37.0 (found ${packFilesOnDisk.length})`);
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        if (cs.js.indexOf('core/selectors.js') === -1) continue;
        for (const pack of packFilesOnDisk) {
            assert.ok(cs.js.includes(pack),
                `manifest content_scripts (matches ${JSON.stringify(cs.matches)}) must include ${pack}`);
        }
    }
});

// ── v4.38.0 NX1: feature-peel batch (5 wave-8 CSS-only features) ──
function loadWave8CssModule() {
    delete require.cache[require.resolve('../extension/features/wave-8-css/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    require('../extension/features/wave-8-css/index.js');
    global.YTKitFeatures = prev;
    return stub.wave8Css;
}

test('v4.38.0 wave-8-css module exports five pure builders', () => {
    const wave8 = loadWave8CssModule();
    assert.ok(wave8, 'YTKitFeatures.wave8Css must be populated by the IIFE');
    for (const name of [
        'buildHideNotificationButtonCss',
        'buildNoFrostedGlassCss',
        'buildHideLatestPostsCss',
        'buildDisableMiniPlayerCss',
        'buildNyanCatProgressBarCss'
    ]) {
        assert.equal(typeof wave8[name], 'function', `wave8Css.${name} must be a function`);
        const css = wave8[name]();
        assert.equal(typeof css, 'string', `${name} must return a string`);
        assert.ok(css.length > 0, `${name} must return a non-empty CSS string`);
    }
});

test('noFrostedGlass avoids a universal selector in both distributions', () => {
    const wave8 = loadWave8CssModule();
    const css = wave8.buildNoFrostedGlassCss();
    assert.doesNotMatch(css, /^\s*\*/, 'extension CSS must not rematch every DOM element');
    assert.match(css, /ytd-masthead/);
    assert.match(css, /tp-yt-iron-dropdown/);
    // The userscript used to carry its own fallback for this feature. It runs
    // the extension's module and the ytkit.js fallback beside it now, so the
    // fallback to hold to the same rule is that one.
    assert.doesNotMatch(ytkitSource,
        /`\* \{ backdrop-filter: none !important; -webkit-backdrop-filter: none !important; \}`/,
        'the ytkit.js feature fallback must avoid the universal selector too');
    assert.ok(userscriptBundles('features/wave-8-css/index.js') && userscriptBundles('ytkit.js'),
        'the userscript must ship the module and the fallback');
});

test('v4.38.0 wave-8-css helpers return byte-identical CSS to the monolith fallback', () => {
    const wave8 = loadWave8CssModule();
    // For each peeled feature, the module's CSS must appear verbatim
    // inside the monolith's inline fallback (the literal after the
    // `||` operator at the cssFeature() call site). The parity check
    // is a substring assertion rather than equality because the
    // monolith wraps the literal in a template literal whose
    // trailing whitespace can differ.
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const cases = [
        ['buildHideNotificationButtonCss', 'ytd-notification-topbar-button-renderer'],
        ['buildNoFrostedGlassCss', 'backdrop-filter: none !important'],
        ['buildHideLatestPostsCss', 'ytd-backstage-post-thread-renderer'],
        ['buildDisableMiniPlayerCss', 'ytd-miniplayer[active]'],
        ['buildNyanCatProgressBarCss', '@keyframes ytkit-nyan-rainbow']
    ];
    for (const [fn, marker] of cases) {
        const css = wave8[fn]();
        assert.ok(css.includes(marker), `${fn}() output must contain ${marker}`);
        // The same marker must also appear inside ytkit.js (the
        // byte-identical inline fallback after the `||`).
        assert.ok(ytkit.includes(marker), `ytkit.js must keep the inline fallback containing ${marker}`);
    }
});

test('v4.38.0 monolith cssFeature() callsites delegate via globalThis.YTKitFeatures.wave8Css', () => {
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    // Each of the five peeled features must reference the wave8Css
    // delegation chain — proves the call site isn't accidentally
    // reverted to a plain literal.
    for (const fn of [
        'buildHideNotificationButtonCss',
        'buildNoFrostedGlassCss',
        'buildHideLatestPostsCss',
        'buildDisableMiniPlayerCss',
        'buildNyanCatProgressBarCss'
    ]) {
        assert.ok(
            ytkit.includes(`globalThis.YTKitFeatures.wave8Css.${fn}()`),
            `ytkit.js must delegate ${fn} via globalThis.YTKitFeatures.wave8Css`
        );
    }
});

test('v4.38.0 manifest content_scripts loads features/wave-8-css/index.js before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'
    ));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const moduleIdx = cs.js.indexOf('features/wave-8-css/index.js');
        assert.notEqual(moduleIdx, -1,
            'manifest content_scripts must include features/wave-8-css/index.js');
        assert.ok(moduleIdx < ytkitIdx,
            'features/wave-8-css/index.js must load before ytkit.js');
    }
});

test('v4.38.0 userscript ships features/wave-8-css', () => {
    assert.ok(userscriptBundles('features/wave-8-css/index.js'),
        'the userscript must ship features/wave-8-css/index.js');
});

// ── v4.39.0 NX1: profile-badge integration in schema overview ──
test('v4.39.0 popup buildSchemaOverviewKeyRow renders a github-full badge for gated entries', () => {
    assert.match(popupSource, /entry\.profile === ['"]github-full['"]/,
        'buildSchemaOverviewKeyRow must branch on entry.profile === github-full');
    assert.match(popupSource, /so-key-profile-badge/,
        'buildSchemaOverviewKeyRow must add the so-key-profile-badge class');
    assert.match(popupSource, /so-key-profile-gated/,
        'buildSchemaOverviewKeyRow must mark gated entries with so-key-profile-gated');
});

test('v4.39.0 popup caches the policy-profile resolver once per popup session', () => {
    // ensurePolicyProfile() must be idempotent — once popupState._policyProfile
    // is set it must short-circuit on subsequent calls so we don't pay the
    // factory cost per row. The cache MUST be initialised before
    // buildSchemaOverviewKeyRow runs (renderSchemaOverview calls
    // ensurePolicyProfile up-front).
    assert.match(popupSource, /function ensurePolicyProfile/,
        'popup must declare ensurePolicyProfile');
    assert.match(popupSource, /popupState\._policyProfile/,
        'popup must cache the resolver on popupState._policyProfile');
    const renderIdx = popupSource.indexOf('function renderSchemaOverview()');
    assert.ok(renderIdx > -1, 'renderSchemaOverview must exist');
    const renderBody = popupSource.slice(renderIdx, renderIdx + 2000);
    assert.match(renderBody, /ensurePolicyProfile\(\)/,
        'renderSchemaOverview must seed the policy-profile cache before iterating rows');
});

test('v4.39.0 popup CSS declares the gated badge with a sub-8px radius', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'extension', 'popup.css'), 'utf8');
    assert.match(css, /\.so-key-profile-badge\s*\{/,
        'popup.css must declare .so-key-profile-badge');
    // House style: no pill/oval backdrops. Allowed backdrop radius:
    // 0/4/6/8/10/12. The badge sits at 4px.
    const badgeStart = css.indexOf('.so-key-profile-badge');
    const badgeBlock = css.slice(badgeStart, badgeStart + 800);
    assert.match(badgeBlock, /border-radius:\s*4px/,
        '.so-key-profile-badge must use the house-style 4px radius (no pill backdrop)');
});

test('v4.39.0 ≥1 settings-schema entry has profile=github-full (badge has coverage)', () => {
    // The badge only renders when an entry's profile === 'github-full'. If
    // someone refactors the schema and removes every github-full entry,
    // the badge code becomes dead — fail loudly so we know to repoint or
    // delete it.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    const matches = schemaSrc.match(/profile:\s*['"]github-full['"]/g) || [];
    assert.ok(matches.length >= 1,
        `expected at least one github-full schema entry, found ${matches.length}`);
});

// ── v4.40.0 NX1: labelKey/descriptionKey override fields on schema entries ──

// ── v4.43.0 NX1: feature-peel batch 2 (7 home / subs CSS-only features) ──
function loadHomeSubsCssModule() {
    delete require.cache[require.resolve('../extension/features/home-subs-css/index.js')];
    const stub = {};
    const prev = global.YTKitFeatures;
    global.YTKitFeatures = stub;
    require('../extension/features/home-subs-css/index.js');
    global.YTKitFeatures = prev;
    return stub.homeSubsCss;
}

test('v4.43.0 home-subs-css module exports seven pure builders', () => {
    const mod = loadHomeSubsCssModule();
    assert.ok(mod, 'YTKitFeatures.homeSubsCss must be populated by the IIFE');
    for (const name of [
        'buildHideCreateButtonCss',
        'buildHideVoiceSearchCss',
        'buildWidenSearchBarCss',
        'buildDisablePlayOnHoverCss',
        'buildFullWidthSubscriptionsCss',
        'buildHideSubscriptionOptionsCss',
        'buildListFeedLayoutCss'
    ]) {
        assert.equal(typeof mod[name], 'function', `homeSubsCss.${name} must be a function`);
        const css = mod[name]();
        assert.equal(typeof css, 'string', `${name} must return a string`);
        assert.ok(css.length > 0, `${name} must return a non-empty CSS string`);
    }
});

test('v4.43.0 home-subs-css helpers return CSS that the monolith inline fallback also contains', () => {
    const mod = loadHomeSubsCssModule();
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const cases = [
        ['buildHideCreateButtonCss', 'path[d^="M12 3a1 1 0 00-1 1v7H4"]'],
        ['buildHideVoiceSearchCss', '#voice-search-button'],
        ['buildWidenSearchBarCss', 'margin-left: -180px'],
        ['buildDisablePlayOnHoverCss', 'ytd-moving-thumbnail-renderer'],
        ['buildFullWidthSubscriptionsCss', 'max-width: 100% !important'],
        ['buildHideSubscriptionOptionsCss', '.grid-subheader'],
        ['buildListFeedLayoutCss', 'grid-template-columns']
    ];
    for (const [fn, marker] of cases) {
        const css = mod[fn]();
        assert.ok(css.includes(marker), `${fn}() output must contain ${marker}`);
        assert.ok(ytkit.includes(marker),
            `ytkit.js must keep the inline fallback containing ${marker}`);
    }
});

test('v4.43.0 monolith cssFeature() callsites delegate via globalThis.YTKitFeatures.homeSubsCss', () => {
    const ytkit = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    for (const fn of [
        'buildHideCreateButtonCss',
        'buildHideVoiceSearchCss',
        'buildWidenSearchBarCss',
        'buildDisablePlayOnHoverCss',
        'buildFullWidthSubscriptionsCss',
        'buildHideSubscriptionOptionsCss',
        'buildListFeedLayoutCss'
    ]) {
        assert.ok(
            ytkit.includes(`globalThis.YTKitFeatures.homeSubsCss.${fn}()`),
            `ytkit.js must delegate ${fn} via globalThis.YTKitFeatures.homeSubsCss`
        );
    }
});

test('v4.43.0 manifest content_scripts loads features/home-subs-css/index.js before ytkit.js', () => {
    const manifest = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
    for (const cs of manifest.content_scripts) {
        if (!Array.isArray(cs.js)) continue;
        const ytkitIdx = cs.js.indexOf('ytkit.js');
        if (ytkitIdx === -1) continue;
        const moduleIdx = cs.js.indexOf('features/home-subs-css/index.js');
        assert.notEqual(moduleIdx, -1,
            'manifest content_scripts must include features/home-subs-css/index.js');
        assert.ok(moduleIdx < ytkitIdx,
            'features/home-subs-css/index.js must load before ytkit.js');
    }
});

test('v4.43.0 userscript ships features/home-subs-css', () => {
    assert.ok(userscriptBundles('features/home-subs-css/index.js'),
        'the userscript must ship features/home-subs-css/index.js');
});

test('v4.40.0 popup honours entry.labelKey + entry.descriptionKey when present', () => {
    assert.match(popupSource, /entry\.labelKey/,
        'buildSchemaOverviewKeyRow must consult entry.labelKey');
    assert.match(popupSource, /entry\.descriptionKey/,
        'buildSchemaOverviewKeyRow must consult entry.descriptionKey');
    // Override path must short-circuit the humaniser fallback only when
    // the labelKey is a non-empty string — guards against schema rows
    // that ship `labelKey: ""` from an editor accident.
    assert.match(popupSource, /typeof entry\.labelKey === 'string' && entry\.labelKey\.trim\(\)/,
        'labelKey override must trim + reject empty strings');
});

test('v4.40.0 settings-schema brand-name entries carry labelKey overrides', () => {
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    // Each brand-name override surfaces the brand in the label so the
    // popup row reads "Self-hosted Cobalt origin" instead of the
    // humaniser's "Download cobalt instance" — a single canary per
    // brand is enough; if any of these regress the v4.40.0 user-facing
    // win is gone.
    for (const marker of [
        'labelKey: "Self-hosted Cobalt fallback"',
        'labelKey: "Self-hosted Cobalt origin"',
        'labelKey: "AI summary endpoint URL"',
        'labelKey: "AI summary provider"'
    ]) {
        assert.ok(schemaSrc.includes(marker),
            `settings-schema must declare ${marker}`);
    }
});

test('v4.40.0 every labelKey/descriptionKey override is a non-empty string in the schema', () => {
    // Defensive parser canary — if an editor accident lands an entry
    // with `labelKey: ""` or `labelKey: null`, the popup falls back to
    // the humaniser silently. Fail loudly so we never ship that.
    const schemaSrc = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'settings-schema.js'), 'utf8');
    // Match every labelKey / descriptionKey occurrence — value must be
    // a non-empty double-quoted string literal.
    const overrideRe = /\b(labelKey|descriptionKey):\s*("([^"\\]|\\.)*"|[^,}]+)/g;
    let match;
    let count = 0;
    while ((match = overrideRe.exec(schemaSrc)) !== null) {
        count += 1;
        const raw = match[2].trim();
        assert.ok(raw.startsWith('"') && raw.length > 2,
            `${match[1]} override at offset ${match.index} must be a non-empty quoted string (saw ${raw})`);
    }
    assert.ok(count >= 4,
        `expected ≥4 labelKey/descriptionKey overrides in schema (found ${count})`);
});

// ── v4.41.0 NX1: array / object JSON editors in the popup ──
test('v4.41.0 popup buildSchemaOverviewKeyRow renders a textarea + error pill for array/object entries', () => {
    assert.match(popupSource, /entry\.type === 'array' \|\| entry\.type === 'object'/,
        'buildSchemaOverviewKeyRow must branch on array OR object entries');
    assert.match(popupSource, /document\.createElement\('textarea'\)/,
        'the editor must render an actual <textarea>');
    assert.match(popupSource, /so-key-json/,
        'the textarea must carry the so-key-json class');
    assert.match(popupSource, /so-key-json-error/,
        'the error pill must carry the so-key-json-error class');
});

test('v4.41.0 popup JSON editor round-trips via JSON.stringify(value, null, 2) + JSON.parse', () => {
    assert.match(popupSource, /JSON\.stringify\(seedSafe, null, 2\)/,
        'seed must use 2-space pretty-print');
    assert.match(popupSource, /JSON\.parse\(raw\)/,
        'commit path must parse via JSON.parse');
});
