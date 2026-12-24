'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
// v4.31.0: selector-packs/*.js MUST load before selectors.js so the
// pack registry is populated when SurfaceSelectorMap is built. Mirrors
// the manifest content_scripts order.
const selectorPackFiles = [
    'selector-packs/appShell.js',
    'selector-packs/nav.js',
    'selector-packs/search.js',
    'selector-packs/leftNav.js',
    'selector-packs/feed.js',
    'selector-packs/feedCard.js',
    'selector-packs/feedExperimentChips.js',
    'selector-packs/feedPlayables.js',
    'selector-packs/feedPrompt.js',
    'selector-packs/feedSponsored.js',
    'selector-packs/thumbnail.js',
    'selector-packs/shortsShelf.js',
    'selector-packs/watch.js',
    'selector-packs/relatedSidebar.js',
    'selector-packs/player.js',
    'selector-packs/mainVideo.js',
    'selector-packs/playerChrome.js',
    'selector-packs/playerSettings.js',
    'selector-packs/sidebar.js',
    'selector-packs/modals.js',
    'selector-packs/comments.js',
    'selector-packs/commentComposer.js',
    'selector-packs/engagementPanels.js',
    'selector-packs/settingsOverlay.js',
    'selector-packs/profile.js',
    'selector-packs/notifications.js',
    'selector-packs/media.js',
    'selector-packs/liveChatFrame.js',
    'selector-packs/liveChat.js',
    'selector-packs/liveChatPlaceholder.js'
];
const coreSources = [
    'env.js',
    'registry.js',
    ...selectorPackFiles,
    'selectors.js',
    'trusted-html.js',
    'diagnostic-log.js',
    'external-api-health.js',
    // regex-safety.js first: predicate-sandbox.js reads the shared guard from
    // it and treats an absent guard as unsafe, so without it every regex
    // predicate refuses to compile.
    'regex-safety.js',
    'predicate-sandbox.js',
    'video-type.js',
    'playability.js'
].map((fileName) => ({
    fileName,
    source: fs.readFileSync(path.join(repoRoot, 'extension', 'core', fileName), 'utf8')
}));

class TestCustomEvent {
    constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
    }
}

function loadFoundation(extra = {}) {
    const context = {
        console,
        Date,
        Math,
        Promise,
        setTimeout,
        clearTimeout,
        CustomEvent: TestCustomEvent,
        globalThis: null,
        ...extra
    };
    context.globalThis = context;
    vm.createContext(context);
    for (const { fileName, source } of coreSources) {
        vm.runInContext(source, context, { filename: `extension/core/${fileName}` });
    }
    const core = context.globalThis.YTKitCore;
    // The diagnostics go out on core/env.js's in-world bus now, not as window
    // events. A test that passes `dispatchEvent` still hears them, as
    // `{ type, detail }`.
    if (typeof extra.dispatchEvent === 'function') {
        for (const type of ['ytkit-selector-miss', 'ytkit-selector-shape-drift', 'ytkit-mutation-rule-circuit-open']) {
            core.onIsolatedEvent(type, extra.dispatchEvent);
        }
    }
    return core;
}

function createSanitizingTestParser() {
    return class TestDOMParser {
        parseFromString(value) {
            const raw = String(value ?? '');
            const image = {
                nodeType: 1,
                tagName: 'IMG',
                attributes: raw.includes('onerror')
                    ? [{ name: 'onerror', value: 'alert(1)' }]
                    : [],
                removeAttribute(name) {
                    this.attributes = this.attributes.filter((attr) => attr.name !== name);
                }
            };
            return {
                body: {
                    querySelectorAll() {
                        return image.attributes.length ? [image] : [];
                    },
                    get innerHTML() {
                        return raw.includes('onerror')
                            ? (image.attributes.length ? raw : '<img>')
                            : raw;
                    }
                }
            };
        }
    };
}

test('feature registry registers, tracks health, and runs cleanup in reverse order', () => {
    const core = loadFoundation();
    const calls = [];
    const registry = core.createFeatureRegistry({
        now: () => 1234,
        logger: { error() {} }
    });
    const feature = {
        id: 'demo-feature',
        category: 'tests',
        destroy() {
            calls.push('destroy');
        }
    };

    registry.register(feature);
    registry.addCleanup('demo-feature', () => calls.push('cleanup-a'));
    registry.addCleanup('demo-feature', () => calls.push('cleanup-b'));
    registry.setHealth('demo-feature', { status: 'ready' });

    assert.equal(registry.get('demo-feature'), feature);
    assert.equal(registry.getHealth('demo-feature').status, 'ready');
    assert.equal(registry.destroy('demo-feature'), true);
    assert.deepEqual(calls, ['destroy', 'cleanup-b', 'cleanup-a']);
    assert.equal(registry.getHealth('demo-feature').status, 'destroyed');
});

test('feature registry generates a settings schema from registered metadata and defaults', () => {
    const core = loadFoundation();
    const registry = core.createFeatureRegistry();
    registry.register({
        id: 'qualityMode',
        name: 'Quality Mode',
        description: 'Choose the default quality mode',
        nameKey: 'feature_qualityMode_name',
        descriptionKey: 'feature_qualityMode_desc',
        category: 'Player',
        type: 'select',
        settingKey: 'qualityMode',
        pages: ['watch'],
        dependsOn: 'playerTools',
        source: 'ytkit'
    });

    const schema = registry.createSettingsSchema({
        qualityMode: 'best',
        diagnosticLog: false,
        _errors: []
    }, { settingsVersion: 7 });

    assert.equal(schema.settingsVersion, 7);
    assert.equal(schema.featureCount, 1);
    assert.equal(schema.entryCount, 3);
    const qualityEntry = JSON.parse(JSON.stringify(schema.entries.find((entry) => entry.key === 'qualityMode')));
    assert.deepEqual(qualityEntry, {
        key: 'qualityMode',
        featureId: 'qualityMode',
        name: 'Quality Mode',
        description: 'Choose the default quality mode',
        nameKey: 'feature_qualityMode_name',
        descriptionKey: 'feature_qualityMode_desc',
        category: 'Player',
        control: 'select',
        valueType: 'string',
        defaultValue: 'best',
        hasDefault: true,
        pages: ['watch'],
        dependsOn: 'playerTools',
        parentId: null,
        isSubFeature: false,
        source: 'ytkit'
    });
    assert.equal(schema.entries.find((entry) => entry.key === 'diagnosticLog').control, 'toggle');
    assert.equal(schema.entries.find((entry) => entry.key === '_errors').category, 'Internal');
});

test('feature registry supports category cleanup and category health snapshots', () => {
    const core = loadFoundation();
    const registry = core.createFeatureRegistry({ logger: { error() {} } });
    const calls = [];

    registry.register({
        id: 'watchOne',
        name: 'Watch One',
        category: 'Watch',
        destroy() {
            calls.push('feature');
        }
    });
    registry.setHealth('watchOne', { status: 'initialized', initialized: true });
    registry.addCategoryCleanup('Watch', () => calls.push('category-b'));
    registry.addCategoryCleanup('Watch', () => calls.push('category-a'));

    const before = registry.getCategoryHealthSnapshot().find((entry) => entry.category === 'Watch');
    assert.equal(before.featureCount, 1);
    assert.equal(before.initializedCount, 1);
    assert.equal(before.cleanupCount, 2);
    assert.equal(before.statuses.initialized, 1);

    assert.deepEqual(JSON.parse(JSON.stringify(registry.destroyCategory('Watch'))), { ok: true, errors: [] });
    assert.deepEqual(calls, ['feature', 'category-a', 'category-b']);
    assert.equal(registry.getHealth('watchOne').status, 'destroyed');
});

test('surface selectors prefer stable selectors and emit first-miss diagnostics', () => {
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) {
            events.push(event);
        }
    });
    const player = { id: 'movie_player' };
    const queried = [];
    const root = {
        querySelector(selector) {
            queried.push(selector);
            if (selector === '#movie_player') return player;
            if (selector === 'bad[') throw new Error('invalid selector');
            return null;
        },
        querySelectorAll(selector) {
            if (selector === 'bad[') throw new Error('invalid selector');
            return [];
        }
    };

    assert.equal(core.findSurfaceElement('player', { root }), player);
    assert.deepEqual(queried, ['#movie_player']);
    assert.equal(core.findSurfaceElement(['bad[', '.missing'], { root }), null);
    assert.equal(events.length, 2);
    assert.deepEqual(events.map((event) => event.detail.selector), ['bad[', '.missing']);
});

test('surface selector map promotes roadmap surfaces with stable-first fallback chains', () => {
    const core = loadFoundation();
    const requiredSurfaces = [
        'appShell',
        'nav',
        'search',
        'leftNav',
        'feed',
        'feedCard',
        'thumbnail',
        'shortsShelf',
        'watch',
        'relatedSidebar',
        'player',
        'mainVideo',
        'playerChrome',
        'playerSettings',
        'comments',
        'commentComposer',
        'engagementPanels',
        'profile',
        'notifications',
        'liveChatFrame',
        'liveChat',
        'liveChatPlaceholder'
    ];

    for (const surface of requiredSurfaces) {
        const entry = core.getSurfaceSelectorEntry(surface);
        assert.ok(entry, `${surface} should have a promoted selector-map entry`);
        assert.ok(entry.stable.length >= 1, `${surface} should define at least one stable selector`);
        assert.ok(entry.fallback.length >= 1, `${surface} should define at least one fallback selector`);
        assert.deepEqual(
            entry.selectors.slice(0, entry.stable.length),
            entry.stable,
            `${surface} should try stable selectors before fallbacks`
        );
    }

    assert.ok(core.SurfaceSelectorMap.feed.highChurn, 'feed should be marked high churn');
    assert.equal(core.SurfaceSelectorMap.liveChat.needsFreshCapture, false,
        'live chat should be backed by the committed popout-chat token fixture');
    assert.ok(core.getSurfaceSelectorChain('playerChrome').includes('.ytp-delhi-modern'),
        'player chrome chain should include new-player transition selectors');
});

test('selector health snapshot tracks hits, misses, errors, and exports JSON', () => {
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) {
            events.push(event);
        }
    });
    const feed = { id: 'feed' };
    const root = {
        querySelector(selector) {
            if (selector === 'bad[') throw new Error('invalid selector');
            if (selector === 'ytd-browse ytd-rich-grid-renderer') return feed;
            return null;
        },
        querySelectorAll(selector) {
            if (selector === 'ytd-notification-topbar-button-renderer') return [{ id: 'bell' }];
            return [];
        }
    };

    assert.equal(core.findSurfaceElement('feed', { root }), feed);
    assert.equal(core.findSurfaceElement(['bad['], { root }), null);
    assert.equal(core.findSurfaceElements('notifications', { root }).length, 1);

    const snapshot = core.getSelectorHealthSnapshot();
    const feedHealth = snapshot.find((entry) => entry.surface === 'feed');
    const notificationHealth = snapshot.find((entry) => entry.surface === 'notifications');
    const customHealth = snapshot.find((entry) => entry.surface === 'custom');

    assert.equal(feedHealth.hitCount, 1);
    assert.equal(notificationHealth.hitCount, 1);
    assert.equal(customHealth, undefined, 'custom one-off selectors should not pollute surface-map reports');
    assert.equal(events.length, 1);
    assert.equal(events[0].detail.selector, 'bad[');
    // Schema v3 keeps the v2 shape-drift rows and adds YouTube build/canary
    // metadata at the top level.
    assert.equal(JSON.parse(core.exportSelectorHealth()).schemaVersion, 3);
});

test('recordSelectorShape silently captures the first shape, emits on drift, no-ops on repeats', () => {
    // v4.5+: drift signal mirrors the iSponsorBlockTV story —
    // YouTube changed a paired-device screen-id from 26 chars to 64 hex
    // digits without changing the selector that targets it. The selector
    // keeps hitting but the matched node's identifier shape silently
    // changes; that is the failure mode this API surfaces.
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) { events.push(event); }
    });

    // First observation — captures, no event. Use a real selector from the
    // watch surface so the health snapshot row is reachable below.
    const SEL = 'ytd-watch-flexy[video-id]';
    const first = core.recordSelectorShape('watch', SEL, 'attr-len:11');
    assert.equal(first.drifted, false);
    assert.equal(events.length, 0);

    // Repeat observation — no event, no drift.
    const second = core.recordSelectorShape('watch', SEL, 'attr-len:11');
    assert.equal(second.drifted, false);
    assert.equal(events.length, 0);

    // Actual drift — captures, emits one event with previous + current.
    const drifted = core.recordSelectorShape('watch', SEL, 'attr-len:32');
    assert.equal(drifted.drifted, true);
    assert.equal(drifted.previousShape, 'attr-len:11');
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'ytkit-selector-shape-drift');
    assert.equal(events[0].detail.surface, 'watch');
    assert.equal(events[0].detail.selector, SEL);
    assert.equal(events[0].detail.previousShape, 'attr-len:11');
    assert.equal(events[0].detail.currentShape, 'attr-len:32');
    assert.equal(events[0].detail.drifts, 1);
    assert.equal(events[0].detail.firstShape, 'attr-len:11');

    // Snapshot row still carries the v2 shape fields under the v3 envelope.
    const snap = JSON.parse(core.exportSelectorHealth());
    assert.equal(snap.schemaVersion, 3);
    const watchRow = snap.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === SEL);
    assert.equal(watchRow.hasShapeSample, true);
    assert.equal(watchRow.firstShape, 'attr-len:11');
    assert.equal(watchRow.lastShape, 'attr-len:32');
    assert.equal(watchRow.shapeDrifts, 1);
    // Other watch selectors haven't been observed for shape — must report
    // hasShapeSample:false so pollers can distinguish "healthy" from
    // "never sampled" (the L3 audit's E-WARN about shapeDrifts:0 ambiguity).
    const otherRow = snap.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === 'ytd-watch-flexy');
    assert.equal(otherRow.hasShapeSample, false);
    assert.equal(otherRow.firstShape, null);
    assert.equal(otherRow.shapeDrifts, 0);

    // Defensive: missing / non-string / huge shapes don't blow up the
    // selector pipeline. Empty + non-string returns null without
    // mutating the stat.
    assert.equal(core.recordSelectorShape('watch', SEL, null), null);
    assert.equal(core.recordSelectorShape('watch', SEL, ''), null);
    assert.equal(core.recordSelectorShape('watch', SEL, 12345), null);
    // Huge shape gets clamped to 120 chars — still records.
    const huge = 'x'.repeat(500);
    const clampResult = core.recordSelectorShape('watch', SEL, huge);
    assert.equal(clampResult.drifted, true);
    assert.equal(clampResult.previousShape, 'attr-len:32');
    // The recorded lastShape should be clamped to 120 chars.
    const snap2 = JSON.parse(core.exportSelectorHealth());
    const row2 = snap2.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === SEL);
    assert.equal(row2.lastShape.length, 120);
});

test('recordSelectorShape suppresses event storms via per-(surface,selector) cooldown', () => {
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) { events.push(event); }
    });
    const SEL = 'ytd-watch-flexy[video-id]';
    // First sample — silent.
    core.recordSelectorShape('watch', SEL, 'a');
    assert.equal(events.length, 0);
    // Real drift — emits.
    const r1 = core.recordSelectorShape('watch', SEL, 'b');
    assert.equal(r1.drifted, true);
    assert.equal(events.length, 1);
    // Immediate alternation within cooldown — drift count still increments
    // but event NOT emitted (suppression flagged in return).
    const r2 = core.recordSelectorShape('watch', SEL, 'c');
    assert.equal(r2.drifted, true);
    assert.equal(r2.suppressed, 'cooldown');
    assert.equal(events.length, 1, 'cooldown must suppress in-window events');
    // Snapshot still reflects the suppressed drift count.
    const snap = JSON.parse(core.exportSelectorHealth());
    const row = snap.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === SEL);
    assert.equal(row.shapeDrifts, 2, 'cooldown does not hide saturation');
});

test('recordSelectorShape does not recurse when a listener calls back synchronously', () => {
    // A listener for ytkit-selector-shape-drift that synchronously invokes
    // recordSelectorShape() must not cause stack-exhaustion recursion.
    let inListener = false;
    let maxDepth = 0;
    let depth = 0;
    const core = loadFoundation({
        dispatchEvent(event) {
            if (event.type !== 'ytkit-selector-shape-drift') return;
            // Simulate a listener that re-enters with an alternating shape.
            inListener = true;
            depth += 1;
            if (depth > maxDepth) maxDepth = depth;
            try {
                if (depth < 100) {
                    // Recursive call with a NEW shape would otherwise cause
                    // infinite recursion. The re-entry guard must catch it.
                    core.recordSelectorShape('watch', 'ytd-watch-flexy[video-id]', 'rec-' + depth);
                }
            } finally {
                depth -= 1;
                inListener = false;
            }
        }
    });

    core.recordSelectorShape('watch', 'ytd-watch-flexy[video-id]', 'a');
    core.recordSelectorShape('watch', 'ytd-watch-flexy[video-id]', 'b');
    // Without the guard, maxDepth would have spiked to ~100. With the
    // guard, the nested call returns early and never re-enters dispatch.
    assert.ok(maxDepth <= 1, `re-entry guard failed; depth went to ${maxDepth}`);
});

test('findSurfaceElement wires hits into recordSelectorShape with a default signature', () => {
    // L3 audit's F-FAIL: the recordSelectorShape API existed but no live
    // resolver path invoked it. Verify the wiring is now real — a hit on
    // a real surface selector produces a shape sample without the caller
    // having to manually call recordSelectorShape.
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) { events.push(event); }
    });
    const fakeWatchFlexy = {
        nodeType: 1,
        tagName: 'YTD-WATCH-FLEXY',
        getAttribute(name) { return name === 'video-id' ? 'aaaaaaaaaaa' : null; },
        attributes: { length: 4 },
        childElementCount: 3
    };
    const root = {
        querySelector(sel) {
            if (sel === 'ytd-watch-flexy[video-id]') return fakeWatchFlexy;
            return null;
        }
    };

    // First hit captures the shape — no drift event yet.
    const hit1 = core.findSurfaceElement('watch', { root });
    assert.equal(hit1, fakeWatchFlexy);
    assert.equal(events.length, 0, 'first-shape observation is silent');
    let snap = JSON.parse(core.exportSelectorHealth());
    let row = snap.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === 'ytd-watch-flexy[video-id]');
    assert.equal(row.hasShapeSample, true);
    assert.match(row.firstShape, /vid-len:11/);

    // Mutate the node so the next resolver hit derives a different signature
    // — this is the iSponsorBlockTV class of drift (id length changed).
    fakeWatchFlexy.getAttribute = (name) => (
        name === 'video-id' ? 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' : null
    );
    const hit2 = core.findSurfaceElement('watch', { root });
    assert.equal(hit2, fakeWatchFlexy);
    // Now we should have a drift event.
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'ytkit-selector-shape-drift');
    assert.match(events[0].detail.currentShape, /vid-len:64/);
    assert.match(events[0].detail.previousShape, /vid-len:11/);

    snap = JSON.parse(core.exportSelectorHealth());
    row = snap.surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === 'ytd-watch-flexy[video-id]');
    assert.equal(row.shapeDrifts, 1);
});

test('findSurfaceElement default signature detects class and attribute churn (EI-NEW6)', () => {
    const events = [];
    const core = loadFoundation({
        dispatchEvent(event) { events.push(event); }
    });
    let videoId = 'aaaaaaaaaaa';
    let attrNames = ['video-id', 'data-watch-context'];
    let classNames = ['ytp-delhi-modern'];
    const fakeWatchFlexy = {
        nodeType: 1,
        tagName: 'YTD-WATCH-FLEXY',
        getAttribute(name) { return name === 'video-id' ? videoId : null; },
        get attributes() { return attrNames.map(name => ({ name })); },
        get classList() { return classNames; },
        childElementCount: 3
    };
    const root = {
        querySelector(sel) {
            if (sel === 'ytd-watch-flexy[video-id]') return fakeWatchFlexy;
            return null;
        }
    };

    core.findSurfaceElement('watch', { root });
    let row = JSON.parse(core.exportSelectorHealth()).surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === 'ytd-watch-flexy[video-id]');
    assert.match(row.firstShape, /attr-sig:/,
        'default shape signature should include a hashed attribute-name signature');
    assert.match(row.firstShape, /class-count:1/,
        'default shape signature should include class count');
    assert.match(row.firstShape, /class-sig:/,
        'default shape signature should include a hashed class-list signature');
    assert.ok(!row.firstShape.includes('ytp-delhi-modern')
            && !row.firstShape.includes('data-watch-context'),
        'default shape signature must not expose raw class or attribute names');

    attrNames = ['video-id', 'data-watch-context', 'data-player-state'];
    classNames = ['ytp-delhi-modern', 'ytp-liquid-glass'];
    videoId = 'aaaaaaaaaaa';
    core.findSurfaceElement('watch', { root });

    assert.equal(events.length, 1, 'class/attribute churn should emit one shape-drift event');
    assert.match(events[0].detail.previousShape, /class-count:1/);
    assert.match(events[0].detail.currentShape, /class-count:2/);
    row = JSON.parse(core.exportSelectorHealth()).surfaces
        .find((s) => s.surface === 'watch')
        .selectors.find((r) => r.selector === 'ytd-watch-flexy[video-id]');
    assert.equal(row.shapeDrifts, 1);
});

test('trusted html helper centralizes TrustedTypes policy creation', () => {
    const createdPolicies = [];
    const core = loadFoundation({
        trustedTypes: {
            createPolicy(name, rules) {
                createdPolicies.push(name);
                return {
                    createHTML(value) {
                        return {
                            policy: name,
                            value: rules.createHTML(value)
                        };
                    }
                };
            }
        },
        DOMParser: createSanitizingTestParser()
    });

    assert.deepEqual(core.toTrustedHTML('<b>Astra</b>'), {
        policy: 'astraDeck',
        value: '<b>Astra</b>'
    });
    assert.deepEqual(createdPolicies, ['astraDeck']);
});

test('toTrustedHTML sanitizes markup before a direct TrustedHTML sink', () => {
    const core = loadFoundation({
        trustedTypes: {
            createPolicy(_name, rules) {
                return { createHTML: (value) => rules.createHTML(value) };
            }
        },
        DOMParser: createSanitizingTestParser()
    });
    let assigned = null;
    const element = {};
    Object.defineProperty(element, 'innerHTML', {
        set(value) {
            assigned = String(value);
        }
    });

    element.innerHTML = core.toTrustedHTML('<img onerror=\"alert(1)\">');

    assert.equal(assigned, '<img>');
    assert.doesNotMatch(assigned, /onerror/i);
});

// Top-level elements only, each ending at the LAST matching close tag, which is
// how a scripting-disabled DOMParser treats <noscript>: its body is markup, so
// a `</noscript>` inside an attribute value never closes it.
function createTopLevelTestParser() {
    return class TestDOMParser {
        parseFromString(value) {
            const raw = String(value ?? '');
            const children = [];
            let at = 0;
            while (at < raw.length) {
                const open = /^<([a-z]+)\b[^>]*>/i.exec(raw.slice(at));
                if (!open) throw new Error(`test parser expects top-level elements: ${raw.slice(at)}`);
                const tag = open[1].toLowerCase();
                const close = `</${tag}>`;
                const end = raw.lastIndexOf(close);
                if (end < at) throw new Error(`test parser found no ${close}`);
                const el = {
                    nodeType: 1,
                    tagName: tag.toUpperCase(),
                    attributes: [],
                    outerHTML: raw.slice(at, end + close.length),
                    remove() { children.splice(children.indexOf(el), 1); }
                };
                children.push(el);
                at = end + close.length;
            }
            return {
                body: {
                    querySelectorAll() { return children.slice(); },
                    get innerHTML() { return children.map((el) => el.outerHTML).join(''); }
                }
            };
        }
    };
}

test('trusted html sanitizer drops noscript and template wrappers', () => {
    const core = loadFoundation({ DOMParser: createTopLevelTestParser() });
    // A live element re-parses noscript content as raw text, so the attribute
    // below closes the noscript and the img becomes real markup (mXSS).
    const noscript = '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></p></noscript>';
    assert.equal(core.toTrustedHTML(`${noscript}<b>ok</b>`), '<b>ok</b>');
    const template = '<template><img src=x onerror=alert(1)></template>';
    assert.equal(core.toTrustedHTML(`${template}<b>ok</b>`), '<b>ok</b>');
});

test('trusted-html.js feature-detects Sanitizer API setHTML when available', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'trusted-html.js'), 'utf8'
    );
    assert.match(src, /Element\.prototype\.setHTML/,
        'trusted-html.js must feature-detect Element.prototype.setHTML');
    assert.match(src, /_hasSetHTML/,
        'trusted-html.js must cache the setHTML detection result');
    assert.match(src, /element\.setHTML\(/,
        'setTrustedHTML must call element.setHTML() when available');
    // Defense-in-depth: the DOMParser fallback (used on engines lacking the
    // Sanitizer API, i.e. most stable browsers today) must strip event-handler
    // attributes and javascript:/data:/vbscript: URLs so a future untrusted
    // caller can't smuggle an XSS sink past the text/html parse.
    assert.match(src, /_sanitizeParsedTree\(parsed\.body\)/,
        'parseTrustedHTML must sanitize the DOMParser fragment before insertion');
    assert.match(src, /removeAttribute\(name\)/,
        'sanitizer must strip on*/dangerous-URL attributes');
    assert.match(src, /javascript\|data\|vbscript/,
        'sanitizer must reject javascript:/data:/vbscript: URLs');
    assert.match(src, /_BLOCKED_TAGS/,
        'sanitizer must remove executable and embedded element types');
    assert.match(src, /iframe.*object.*script.*style/s,
        'sanitizer blocked-tag list must cover iframe/object/script/style');
    // Bypass regression pins (2026-07-23 audit): template content lives in a
    // separate fragment querySelectorAll never visits; control characters
    // inside a scheme defeat a plain regex; srcdoc is an inline document.
    assert.match(src, /_sanitizeParsedTree\(node\.content\)/,
        'sanitizer must recurse into template.content fragments');
    assert.match(src, /\\u0000-\\u0020/,
        'dangerous-URL test must strip ASCII control characters first');
    assert.match(src, /srcdoc/,
        'sanitizer must strip srcdoc inline documents');
    assert.match(src, /'formaction', 'data'/,
        'object data attribute must be URL-filtered');
});

test('createDiagnosticLog records, counts per-ctx, and respects the diagnosticLog gate', () => {
    const core = loadFoundation();
    const settings = { diagnosticLog: true, _errors: [] };
    const saved = [];
    const log = core.createDiagnosticLog({
        getSettings: () => settings,
        saveSettings: (s) => saved.push(s),
        getVersion: () => '4.4.0',
        cap: 4
    });

    // Disabled-by-default in-memory flag — relies on the
    // diagnosticLog settings gate.
    log.record('tt', 'first');
    log.record('selectors', 'second');
    log.record('tt', 'third');
    assert.equal(settings._errors.length, 3);
    // countsByCtx() returns a VM-context object; JSON-normalize so
    // deepStrictEqual's prototype check passes across realms.
    assert.deepEqual(
        JSON.parse(JSON.stringify(log.countsByCtx())),
        { tt: 2, selectors: 1 }
    );

    // Cap-bounded ring with counter decrement.
    log.record('storage-corruption', 'fourth');  // size = 4 (at cap)
    log.record('window', 'fifth');               // shifts out 'tt:first'
    assert.equal(settings._errors.length, 4);
    assert.deepEqual(
        JSON.parse(JSON.stringify(log.countsByCtx())),
        { tt: 1, selectors: 1, 'storage-corruption': 1, window: 1 }
    );

    // clear() resets both the ring AND the in-memory counter map.
    log.clear();
    assert.deepEqual(JSON.parse(JSON.stringify(log.countsByCtx())), {});
    // settings._errors was replaced inside the VM (clear() assigns []),
    // so normalize across realms before comparing.
    assert.deepEqual(JSON.parse(JSON.stringify(settings._errors)), []);
    assert.equal(saved.length, 1);  // clear triggered one save

    // Settings gate: diagnosticLog=false silences record() unless
    // enable() has been called.
    settings.diagnosticLog = false;
    log.record('tt', 'after-gate-off');
    assert.equal(settings._errors.length, 0);
    log.enable();
    log.record('tt', 'after-enable');
    assert.equal(settings._errors.length, 1);
});

test('createDiagnosticLog resyncs counters from a pre-populated ring', () => {
    // Cross-session entries loaded from chrome.storage at startup must
    // be reflected in countsByCtx() without requiring a record() call.
    const core = loadFoundation();
    const settings = {
        diagnosticLog: true,
        _errors: [
            { ts: 1, ctx: 'tt', msg: 'prior session a' },
            { ts: 2, ctx: 'tt', msg: 'prior session b' },
            { ts: 3, ctx: 'selectors', msg: 'prior session c' }
        ]
    };
    const log = core.createDiagnosticLog({ getSettings: () => settings });
    assert.deepEqual(
        JSON.parse(JSON.stringify(log.countsByCtx())),
        { tt: 2, selectors: 1 }
    );
});

// ── ExternalApiHealth factory ──

test('createExternalApiHealth records success, fallback, and request budget state', () => {
    const core = loadFoundation();
    const logEntries = [];
    const health = core.createExternalApiHealth({
        now: () => 1000,
        DiagnosticLog: { record: (ctx, msg) => logEntries.push([ctx, msg]) }
    });

    health.recordSuccess('returnDislike', {
        source: 'network',
        cacheState: 'refreshed',
        requestBudget: { used: 12, limit: 100, resetMs: 32000 }
    });
    health.recordCacheFallback('sponsorBlock', new Error('network offline'), {
        cacheState: 'stale',
        fallbackState: 'stale-cache'
    });

    const snapshot = JSON.parse(JSON.stringify(health.snapshot()));
    const ryd = snapshot.find((entry) => entry.id === 'returnDislike');
    const sb = snapshot.find((entry) => entry.id === 'sponsorBlock');

    assert.equal(ryd.state, 'ok');
    assert.equal(ryd.lastSuccessTs, 1000);
    assert.deepEqual(ryd.requestBudget, { used: 12, limit: 100, resetMs: 32000 });
    assert.equal(sb.state, 'degraded');
    assert.equal(sb.cacheState, 'stale');
    assert.equal(sb.fallbackState, 'stale-cache');
    assert.equal(sb.lastErrorClass, 'network-error');
    assert.equal(logEntries[0][0], 'external-api-health');
});

test('createExternalApiHealth classifies 429, 5xx, network, and invalid payload failures', () => {
    const core = loadFoundation();
    const health = core.createExternalApiHealth({ now: () => 2000 });

    const rateLimited = new Error('HTTP 429');
    rateLimited.response = { status: 429 };
    const serverError = new Error('HTTP 503');
    serverError.response = { status: 503 };
    const networkError = new Error('fetch failed');
    const invalidPayload = new Error('Invalid JSON response from API');

    health.recordFailure('returnDislike', rateLimited, { requestBudget: { used: 100, limit: 100, resetMs: 50000 } });
    health.recordFailure('sponsorBlock', serverError);
    health.recordFailure('deArrow', networkError);
    health.recordFailure('deArrow', invalidPayload);

    const snapshot = JSON.parse(JSON.stringify(health.snapshot()));
    const ryd = snapshot.find((entry) => entry.id === 'returnDislike');
    const sb = snapshot.find((entry) => entry.id === 'sponsorBlock');
    const da = snapshot.find((entry) => entry.id === 'deArrow');

    assert.equal(ryd.state, 'rate-limited');
    assert.equal(ryd.lastErrorClass, 'rate-limited');
    assert.equal(sb.lastErrorClass, 'server-error');
    assert.equal(health.classifyFailure(networkError), 'network-error');
    assert.equal(da.lastErrorClass, 'invalid-payload');
});

// ── PredicateSandbox factory ──

test('createPredicateSandbox parses and evaluates ctx-bound expressions', () => {
    const core = loadFoundation();
    const debugCalls = [];
    const sandbox = core.createPredicateSandbox({
        debugLog: (category, message) => debugCalls.push([category, message])
    });

    // Happy-path compile + evaluate. The evaluator must freeze the ctx
    // it's handed; the call site freezes upstream too as a belt-and-braces.
    const compiled = sandbox.compile('ctx.title.includes("review") && ctx.duration > 60');
    assert.equal(compiled.ok, true);
    assert.equal(typeof compiled.evaluator, 'function');
    assert.equal(compiled.evaluator({ title: 'movie review', duration: 120 }), true);
    assert.equal(compiled.evaluator({ title: 'unboxing', duration: 120 }), false);
    assert.equal(compiled.evaluator({ title: 'movie review', duration: 30 }), false);

    // Parse failures surface a PredicateError-shaped { error, position }.
    const bad = sandbox.compile('ctx. ');
    assert.equal(bad.ok, false);
    assert.equal(typeof bad.error, 'string');
    assert.ok(bad.position >= 0);

    // ReDoS guard rejects nested-quantifier regex patterns at parse time.
    const reDoS = sandbox.compile('ctx.title.test("(a+)+")');
    assert.equal(reDoS.ok, false);
    assert.match(reDoS.error, /nested quantifiers/);

    // Deeply-nested catastrophic forms that the flat [^()] heuristics miss must
    // also be rejected by the nesting-aware scan.
    for (const evil of ['((ab)*)*', '((a|b)+)+', '((x+))+', '(([0-9]+)*)+']) {
        const r = sandbox.compile(`ctx.title.test("${evil}")`);
        assert.equal(r.ok, false, `pattern ${evil} must be rejected as ReDoS-risky`);
        assert.match(r.error, /nested quantifiers/);
    }

    // Sequential quantified GROUPS drive polynomial O(n^k) backtracking even
    // though no single group is nested — the nesting-aware scan misses these,
    // so the global open-ended-quantifier count must reject them. (Measured:
    // (a+)(a+)(a+)(a+)(a+)b freezes for ~68s on a 200-char all-'a' title.)
    for (const evil of ['(a+)(a+)(a+)(a+)(a+)b', '(.*)(.*)(.*)(.*)(.*)x', '.*.*.*.*.*']) {
        const r = sandbox.compile(`ctx.title.match("${evil}")`);
        assert.equal(r.ok, false, `sequential-quantifier pattern ${evil} must be rejected as ReDoS-risky`);
    }

    // Over-long regex sources are rejected outright.
    const longPattern = 'a'.repeat(201);
    const tooLong = sandbox.compile(`ctx.title.test("${longPattern}")`);
    assert.equal(tooLong.ok, false);

    // Up to four open-ended quantifiers (real-world URL/title filters) still
    // compile — the guard must not over-reject common patterns.
    const okQuad = sandbox.compile('ctx.title.match("https?://.*/watch.*v=.*")');
    assert.equal(okQuad.ok, true);

    // Benign patterns (grouping without nested repetition) still compile.
    const ok1 = sandbox.compile('ctx.title.test("(cat|dog) video")');
    assert.equal(ok1.ok, true);
    assert.equal(ok1.evaluator({ title: 'cute dog video' }), true);
    const ok2 = sandbox.compile('ctx.title.test("https?://example")');
    assert.equal(ok2.ok, true);

    // Identifiers other than `ctx` are rejected (no globals reachable).
    const escape = sandbox.compile('window.location.href.includes("evil")');
    assert.equal(escape.ok, false);
});

// ── VideoTypeDetector factory ──

test('createVideoTypeDetector classifies from player response and caches by video id', () => {
    const core = loadFoundation();

    // Stub the document so _fromDOM finds no live signals — exercise
    // the player-response branch in isolation. We don't go through vm's
    // document/window because the detector is now decoupled enough that
    // a minimal stub on globalThis works.
    let currentVid = 'abc11111111';
    let playerResponse = {
        videoDetails: { videoId: 'abc11111111', isLive: true }
    };
    const debugCalls = [];

    const detector = core.createVideoTypeDetector({
        getPlayerResponse: () => playerResponse,
        getVideoId: () => currentVid,
        getMainVideoElement: () => null,
        debugLog: (category, message) => debugCalls.push([category, message])
    });

    assert.equal(detector.getType(), 'live');
    assert.equal(detector.isLive(), true);
    assert.equal(detector.hasChat(), true);
    assert.equal(detector.hasComments(), false);

    // Cache: same videoId must not re-run detection (no new debug log).
    debugCalls.length = 0;
    detector.getType();
    detector.getType();
    assert.equal(debugCalls.length, 0, 'cache hit must not re-emit debug telemetry');

    // Video id change forces re-detection.
    currentVid = 'def22222222';
    playerResponse = {
        videoDetails: { videoId: 'def22222222', isUpcoming: true }
    };
    assert.equal(detector.getType(), 'premiere');
    assert.equal(detector.isPremiere(), true);

    // Stale player response (videoId mismatch) falls back to DOM (which
    // we've stubbed to nothing) → returns 'standard'.
    currentVid = 'ghi33333333';
    playerResponse = {
        videoDetails: { videoId: 'stale-id-mismatch', isLive: true }
    };
    assert.equal(detector.refresh(), 'standard');
});

test('classifyAgeRestriction pins the AGE_VERIFICATION_REQUIRED player-response boundary', () => {
    const core = loadFoundation();
    const fixture = JSON.parse(fs.readFileSync(
        path.join(repoRoot, 'tests', 'fixtures', 'player-response-age-verification-required.json'),
        'utf8'
    ));
    const classification = core.classifyAgeRestriction(fixture, 'a1B2c3D4e5F');
    assert.equal(classification.blocked, true);
    assert.equal(classification.drifted, false);
    assert.equal(classification.status, 'AGE_VERIFICATION_REQUIRED');
    assert.equal(classification.code, 'age-restricted');
    assert.match(classification.reason, /confirm your age/i);
});

test('classifyAgeRestriction rejects stale responses and flags unknown blocked shapes', () => {
    const core = loadFoundation();
    const stale = core.classifyAgeRestriction({
        videoDetails: { videoId: 'stale000001' },
        playabilityStatus: { status: 'AGE_VERIFICATION_REQUIRED', reason: 'Confirm your age' }
    }, 'current00001');
    assert.equal(stale.blocked, false);
    assert.equal(stale.code, 'stale-response');

    const drift = core.classifyAgeRestriction({
        videoDetails: { videoId: 'current00001' },
        playabilityStatus: { status: 'AGE_GATE_V2', reason: 'This content is unavailable' }
    }, 'current00001');
    assert.equal(drift.blocked, false);
    assert.equal(drift.drifted, true);
    assert.equal(drift.code, 'unknown-blocked-status');

    const loginGate = core.classifyAgeRestriction({
        playabilityStatus: { status: 'LOGIN_REQUIRED', reason: 'Sign in to verify your age' }
    });
    assert.equal(loginGate.blocked, true);
});

test('createPredicateSandbox opens the circuit after consecutive evaluator errors', () => {
    const core = loadFoundation();
    const debugCalls = [];
    const sandbox = core.createPredicateSandbox({
        debugLog: (category, message) => debugCalls.push([category, message])
    });

    // ctx access on a field that isn't an own property throws inside
    // evaluate() — caught by compile()'s evaluator wrapper. 10 in a row
    // must open the circuit and freeze all subsequent calls to false.
    const compiled = sandbox.compile('ctx.unknown === "x"');
    assert.equal(compiled.ok, true);
    for (let i = 0; i < 10; i++) {
        assert.equal(compiled.evaluator({ other: 'y' }), false);
    }
    // 11th call should be short-circuited regardless of ctx shape.
    assert.equal(compiled.evaluator({ unknown: 'x' }), false);
    // Telemetry must surface the circuit-open event.
    const circuitMsg = debugCalls.find(([, msg]) => /Circuit opened/.test(msg));
    assert.ok(circuitMsg, 'debugLog must record the circuit-open telemetry');

    // reset() unlocks the evaluator without recompilation.
    compiled.evaluator.reset();
    assert.equal(compiled.evaluator({ unknown: 'x' }), true);
});

test('a predicate reaches only ctx and its own fields, never globals, prototypes or constructors', () => {
    // The sandbox's promise is that a user-written predicate can read the
    // card's fields and nothing else. These are the ways out a script would try.
    const core = loadFoundation();
    const debugCalls = [];
    const { compile } = core.createPredicateSandbox({
        debugLog: (category, message) => debugCalls.push([category, message])
    });

    for (const source of ['window.alert', 'globalThis.chrome', 'this.title', 'document.cookie', 'Function("return 1")']) {
        const result = compile(source);
        assert.equal(result.ok, false, `${source} must not compile`);
        assert.match(result.error, /Only "ctx" is allowed/, `${source}: ${result.error}`);
    }
    for (const source of ['ctx.title.constructor("return 1")', 'ctx.title.toString()', 'ctx.title.replace("a", "b")']) {
        const result = compile(source);
        assert.equal(result.ok, false, `${source} must not compile`);
        assert.match(result.error, /not allowed/, `${source}: ${result.error}`);
    }
    for (const source of ['ctx.title = "x"', 'ctx.title; ctx.page', '`${ctx.title}`', 'ctx["title"]']) {
        assert.equal(compile(source).ok, false, `${source} must not compile`);
    }

    // Property reads stop at the context's own fields: inherited members and
    // a string's prototype read as "not a known field", so the card doesn't match.
    const card = Object.create({ secret: 'inherited' });
    card.title = 'a review';
    for (const source of ['ctx.secret === "inherited"', 'ctx.constructor !== null', 'ctx.title.constructor !== null', 'ctx.__proto__ !== null']) {
        const result = compile(source);
        assert.equal(result.ok, true, `${source} parses`);
        assert.equal(result.evaluator(card), false, `${source} must not see past the card's own fields`);
    }
    assert.ok(debugCalls.some(([, message]) => /is not a known field/.test(message)),
        'a blocked read is recorded, not thrown at the caller');

    // The evaluator freezes its own copy, never the object the feature passed in.
    const matches = compile('ctx.title.includes("review")');
    const input = { title: 'a review' };
    assert.equal(matches.evaluator(input), true);
    assert.equal(Object.isFrozen(input), false, 'the caller keeps its own object unfrozen');
});

test('a predicate that runs past its 5 ms budget switches itself off until reset', () => {
    // The evaluator reads the clock before and after each run. Exactly 5 ms is
    // within budget; anything over turns the predicate off for the route, so a
    // slow rule can't stall every card on a feed.
    let clock = 0;
    const readings = [];
    const performance = { now: () => clock };
    const core = loadFoundation({ performance });
    const debugCalls = [];
    const sandbox = core.createPredicateSandbox({
        debugLog: (category, message) => debugCalls.push([category, message])
    });
    const compiled = sandbox.compile('ctx.title.includes("review")');
    assert.equal(compiled.ok, true);
    const timed = (elapsed, ctx) => {
        const original = performance.now;
        let first = true;
        performance.now = () => {
            const value = first ? clock : clock + elapsed;
            first = false;
            readings.push(value);
            return value;
        };
        try { return compiled.evaluator(ctx); } finally { performance.now = original; clock += 100; }
    };

    assert.equal(timed(5, { title: 'a review' }), true, 'exactly 5 ms is within budget');
    assert.equal(timed(5.01, { title: 'a review' }), false, 'over budget, the matching card reads false');
    assert.ok(debugCalls.some(([, message]) => /exceeded 5ms budget/.test(message)), 'the cutoff is recorded');

    const before = readings.length;
    assert.equal(timed(0, { title: 'a review' }), false, 'switched off, it answers false without running');
    assert.equal(readings.length, before, 'and without reading the clock');

    compiled.evaluator.reset();
    assert.equal(timed(1, { title: 'a review' }), true, 'reset() turns it back on');
});

test('predicate ! binds tighter than a comparison, exactly as in JavaScript', () => {
    // `!ctx.a === true` used to parse as `!(ctx.a === true)` — the opposite
    // result for a predicate that deliberately looks like JavaScript.
    // A frozen clock keeps the 5 ms budget out of it: on a loaded machine a
    // cold first run can pass 5 ms and read false for reasons of timing alone.
    const core = loadFoundation({ performance: { now: () => 0 } });
    const sandbox = core.createPredicateSandbox();
    const cases = [
        ['!ctx.a === true', { a: false }],
        ['!ctx.a === true', { a: true }],
        ['!ctx.a !== true', { a: true }],
        ['!!ctx.a === true', { a: 1 }],
        ['!ctx.a && ctx.b > 1', { a: false, b: 2 }],
        ['!(ctx.a === true)', { a: false }],
        ['ctx.b > 1 && !ctx.a', { a: false, b: 2 }],
    ];
    for (const [source, ctx] of cases) {
        const compiled = sandbox.compile(source);
        assert.equal(compiled.ok, true, `${source} must compile`);
        // The reference is real JavaScript evaluating the same expression.
        const expected = !!Function('ctx', `return ${source}`)(ctx);
        assert.equal(compiled.evaluator(ctx), expected,
            `${source} with ${JSON.stringify(ctx)} must match JavaScript`);
    }
});


// ── Auxiliary-write failure signalling ──────────────────────────────────
//
// Settings save() surfaces its own failures and the flush retries with
// backoff, but fire-and-forget auxiliary writes — watch progress, sticky-chat
// layout, the low-power backup — never observed {ok:false}. On a persistently
// failing store their data was lost at tab close behind a console.warn.

function loadStorageModule({ setImpl }) {
    const vm = require('node:vm');
    const src = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'core', 'storage.js'), 'utf8');
    const timers = [];
    const sandbox = {
        console: { warn() {}, error() {} },
        chrome: {
            storage: {
                local: { set: setImpl, get: async () => ({}) },
                onChanged: { addListener() {} }
            },
            runtime: { id: 'test' }
        },
        window: { addEventListener() {} },
        document: { addEventListener() {}, visibilityState: 'visible' },
        setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
        clearTimeout: () => {},
        Promise, Object, Array, Error, Math, JSON, Number, Date, String
    };
    // storage.js reads these off the shared core namespace rather than
    // defining them, so seed the namespace before the module installs onto it.
    // A regular window: without env.js the private-window fence reads the
    // context as unknown and holds every write in memory.
    sandbox.YTKitCore = { hasExtensionContext: () => true, privateContextState: () => 'regular' };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox);
    return { core: sandbox.YTKitCore, timers };
}

test('a persistently failing store reports the episode once, not once per retry', async () => {
    const quota = new Error('QUOTA_BYTES quota exceeded');
    const { core } = loadStorageModule({ setImpl: async () => { throw quota; } });
    assert.equal(typeof core.setStoragePersistentFailureHandler, 'function',
        'storage.js must expose the failure-handler hook');

    const reports = [];
    core.setStoragePersistentFailureHandler((report) => reports.push(report));

    // Below the threshold: retries are normal, staying quiet is correct.
    await core.storageWrite('ytkit-watch-progress', { a: 1 }, { immediate: true });
    await core.storageWrite('ytkit-watch-progress', { a: 2 }, { immediate: true });
    assert.deepEqual(reports, [],
        'a transient failure must not shout at the user on the first retry');

    await core.storageWrite('ytkit-watch-progress', { a: 3 }, { immediate: true });
    assert.equal(reports.length, 1, 'a persistent failure must be reported');
    assert.equal(reports[0].error, quota, 'the report must carry the underlying error');
    assert.ok(reports[0].failureCount >= 3, 'the report must say how many flushes failed');
    assert.ok(reports[0].keys.includes('ytkit-watch-progress'),
        'the report must name the keys whose data is being lost');

    // A full disk fails every retry; one toast is a signal, ten is a bug.
    await core.storageWrite('ytkit-watch-progress', { a: 4 }, { immediate: true });
    await core.storageWrite('ytkit-watch-progress', { a: 5 }, { immediate: true });
    assert.equal(reports.length, 1, 'the episode must be reported once, not once per failed flush');
});

test('a recovered store can report a later failure episode again', async () => {
    let failing = true;
    const { core } = loadStorageModule({
        setImpl: async () => { if (failing) throw new Error('QUOTA_BYTES quota exceeded'); }
    });
    const reports = [];
    core.setStoragePersistentFailureHandler((report) => reports.push(report));

    for (let i = 0; i < 3; i += 1) {
        await core.storageWrite('ytkit-sticky-chat', { i }, { immediate: true });
    }
    assert.equal(reports.length, 1);

    failing = false;
    await core.storageWrite('ytkit-sticky-chat', { ok: true }, { immediate: true });

    failing = true;
    for (let i = 0; i < 3; i += 1) {
        await core.storageWrite('ytkit-sticky-chat', { i }, { immediate: true });
    }
    assert.equal(reports.length, 2,
        'a success clears the episode, so a later outage is reported rather than swallowed');
});

test('a throwing failure handler cannot take the storage layer down', async () => {
    const { core } = loadStorageModule({
        setImpl: async () => { throw new Error('QUOTA_BYTES quota exceeded'); }
    });
    core.setStoragePersistentFailureHandler(() => { throw new Error('reporting surface exploded'); });
    for (let i = 0; i < 3; i += 1) {
        const result = await core.storageWrite('ytkit-low-power-backup', { i }, { immediate: true });
        assert.equal(result.ok, false, 'the write result must still be reported to callers that check');
    }
});

test('the content script routes the failure into a toast and the diagnostic ring', () => {
    const ytkit = fs.readFileSync(
        path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = ytkit.indexOf('setStoragePersistentFailureHandler?.(');
    assert.ok(start > -1, 'ytkit.js must register a persistent-failure handler');
    const block = ytkit.slice(start, start + 900);
    assert.match(block, /DiagnosticLog\.record\(\s*\n?\s*'storage-write-failure'/,
        'the failure must reach the diagnostic ring the popup surfaces');
    assert.match(block, /showToast\(/, 'the user must get a visible signal, not just a console warning');
    assert.match(block, /toastStorageWriteFailed/,
        'the toast copy must be localised like every other user-facing string');
    assert.match(block, /role: 'alert'/,
        'losing data is an assertive announcement, not a polite one');
});
