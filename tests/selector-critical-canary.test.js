'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { loadFeature } = require('./helpers/monolith.js');

const fixture = JSON.parse(fs.readFileSync(
    path.join(__dirname, 'fixtures', 'critical-selector-canary.json'),
    'utf8'
));

function loadModule() {
    const previous = global.YTKitCore;
    global.YTKitCore = {};
    delete require.cache[require.resolve('../extension/core/selector-health.js')];
    const api = require('../extension/core/selector-health.js');
    global.YTKitCore = previous;
    return api;
}

function loadRuntimeSelectorCore() {
    const previous = global.YTKitCore;
    global.YTKitCore = {};
    const files = [
        'extension/core/registry.js',
        ...fs.readdirSync(path.join(__dirname, '..', 'extension', 'core', 'selector-packs'))
            .filter((file) => file.endsWith('.js'))
            .sort()
            .map((file) => `extension/core/selector-packs/${file}`),
        'extension/core/selectors.js',
        'extension/core/selector-health.js'
    ];
    for (const relative of files) {
        const resolved = require.resolve(path.join(__dirname, '..', relative));
        delete require.cache[resolved];
        require(resolved);
    }
    const core = global.YTKitCore;
    global.YTKitCore = previous;
    return core;
}

function buildFixtureRoot(scenario, scripts = []) {
    const nodes = new Map();
    for (const spec of scenario.nodes) {
        const attributes = new Map(Object.entries(spec.attributes || {}));
        nodes.set(spec.id, {
            id: spec.id,
            tagName: spec.tagName,
            isConnected: spec.isConnected !== false,
            hidden: spec.hidden === true,
            inert: spec.inert === true,
            style: { ...(spec.style || {}) },
            classList: new Set(spec.classes || []),
            selectors: new Set(spec.selectors || []),
            parentElement: null,
            parentNode: null,
            hasAttribute(name) { return attributes.has(name); },
            getAttribute(name) { return attributes.get(name) ?? null; }
        });
    }
    for (const spec of scenario.nodes) {
        const node = nodes.get(spec.id);
        const parent = spec.parentId ? nodes.get(spec.parentId) : null;
        node.parentElement = parent;
        node.parentNode = parent;
    }
    return {
        nodes,
        querySelectorAll(selector) {
            if (selector === 'script') return scripts.map((textContent) => ({ textContent }));
            return Array.from(nodes.values()).filter((node) => node.selectors.has(selector));
        }
    };
}

test('critical canary ignores a hidden prior route and selects stamped current content', () => {
    const api = loadModule();
    const scenario = fixture.scenarios.watch;
    const root = buildFixtureRoot(scenario);
    const match = api.findActiveSelectorMatch(root, scenario.rules[0].selectors);

    assert.equal(match.node.id, 'template-stamped-watch');
    assert.equal(match.node.getAttribute('data-template-stamped'), 'true');

    const report = api.probeCriticalSelectorSurfaces({
        root,
        route: scenario.route,
        rules: scenario.rules,
        clientVersion: fixture.youtubeClientVersion,
        resolveFeatureName: (id) => ({
            stickyVideo: 'Theater Split',
            returnDislike: 'Return YouTube Dislike',
            sponsorBlock: 'SponsorBlock'
        })[id] || id,
        now: 1234
    });
    assert.equal(report.status, 'healthy');
    assert.equal(report.youtubeClientVersion, fixture.youtubeClientVersion);
    assert.equal(report.checkedAt, 1234);
    assert.equal(report.failedSurfaces.length, 0);
});

test('critical canary filters inactive matches before applying its bounded scan cap', () => {
    const api = loadModule();
    const hidden = Array.from({ length: 16 }, (_, index) => ({
        id: `hidden-${index}`,
        isConnected: true,
        hidden: false,
        inert: false,
        style: { display: 'none' },
        parentElement: null,
        parentNode: null,
        hasAttribute: () => false,
        getAttribute: () => null
    }));
    const active = {
        id: 'active-after-hidden-rollout-copies',
        isConnected: true,
        hidden: false,
        inert: false,
        style: {},
        parentElement: null,
        parentNode: null,
        hasAttribute: () => false,
        getAttribute: () => null
    };
    const root = { querySelectorAll: () => [...hidden, active] };

    assert.equal(api.findActiveSelectorMatch(root, ['.surface'])?.node, active,
        'sixteen hidden rollout copies must not hide the next live match');
});

test('critical canary rejects nodes hidden only by computed style', () => {
    const api = loadModule();
    const documentRef = {
        defaultView: {
            getComputedStyle: (node) => node.computedStyle
        }
    };
    const computedHidden = {
        id: 'computed-hidden',
        isConnected: true,
        hidden: false,
        inert: false,
        style: {},
        computedStyle: { display: 'none', visibility: 'visible', contentVisibility: 'visible' },
        ownerDocument: documentRef,
        parentElement: null,
        parentNode: null,
        hasAttribute: () => false,
        getAttribute: () => null
    };
    const active = {
        ...computedHidden,
        id: 'computed-visible',
        computedStyle: { display: 'block', visibility: 'visible', contentVisibility: 'visible' }
    };

    assert.equal(api.findActiveSelectorMatch({
        querySelectorAll: () => [computedHidden, active]
    }, ['.surface'])?.node, active);
});

test('selector packs declare a bounded route-specific critical surface set', () => {
    const core = loadRuntimeSelectorCore();
    const watchRules = core.getCriticalSelectorCanaryRules('watch');
    const surfaces = watchRules.map((rule) => rule.surface);
    assert.deepEqual(surfaces, ['appShell', 'mainVideo', 'player', 'watch']);
    assert.ok(watchRules.length <= 8);
    assert.ok(watchRules.every((rule) => rule.selectors.length > 0 && rule.selectors.length <= 8));
    assert.ok(watchRules.find((rule) => rule.surface === 'player').featureIds.includes('sponsorBlock'));
    assert.deepEqual(core.getCriticalSelectorCanaryRules('other'), []);
    assert.deepEqual(core.getCriticalSelectorCanaryRules('live_chat'), [],
        'the dedicated live-chat bundle has no selector-health runtime, so it must not advertise an unrun canary');
});

test('critical canary accepts a camelCase view-model host among mixed feed children', () => {
    const api = loadModule();
    const scenario = fixture.scenarios.feed;
    const root = buildFixtureRoot(scenario);
    const match = api.findActiveSelectorMatch(root, scenario.rules[1].selectors);

    assert.equal(match.node.id, 'camel-case-view-model-card');
    assert.equal(match.node.classList.has('ytLockupViewModelHost'), true);
    assert.equal(match.node.parentElement.id, 'active-feed');
    assert.deepEqual(
        scenario.nodes.filter((node) => node.parentId === 'active-feed').map((node) => node.id),
        ['mixed-filter-chip', 'camel-case-view-model-card', 'mixed-continuation']
    );

    const report = api.probeCriticalSelectorSurfaces({
        root,
        route: scenario.route,
        rules: scenario.rules,
        clientVersion: fixture.youtubeClientVersion
    });
    assert.equal(report.status, 'healthy');
});

test('critical canary collapses repeated surface failures into unique affected features', () => {
    const api = loadModule();
    const scenario = fixture.scenarios.watch;
    const root = buildFixtureRoot({
        ...scenario,
        nodes: scenario.nodes.filter((node) => !['current-player', 'current-video'].includes(node.id))
    });
    const report = api.probeCriticalSelectorSurfaces({
        root,
        route: scenario.route,
        rules: scenario.rules,
        clientVersion: fixture.youtubeClientVersion,
        resolveFeatureName: (id) => id === 'stickyVideo' ? 'Theater Split' : id
    });

    assert.equal(report.status, 'degraded');
    assert.deepEqual(report.failedSurfaces.map((row) => row.surface), ['player', 'mainVideo']);
    assert.equal(report.affectedFeatures.filter((feature) => feature.id === 'stickyVideo').length, 1);
    assert.equal(report.affectedFeatures.find((feature) => feature.id === 'stickyVideo').name, 'Theater Split');
    assert.match(report.fingerprint, /watch\|2\.20260820\.01\.00\|mainVideo,player/);
});

test('critical canary skips surfaces owned only by disabled features', () => {
    const api = loadModule();
    const report = api.probeCriticalSelectorSurfaces({
        root: buildFixtureRoot({ nodes: [] }),
        route: 'watch',
        rules: [{
            surface: 'mainVideo',
            selectors: ['video.html5-main-video'],
            featureIds: ['stickyVideo']
        }],
        includeFeature: () => false,
        clientVersion: fixture.youtubeClientVersion
    });
    assert.equal(report.status, 'healthy');
    assert.deepEqual(report.checked, []);
    assert.deepEqual(report.failedSurfaces, []);
    assert.deepEqual(report.affectedFeatures, []);
});

test('YouTube client version detection is bounded and prefers ytcfg', () => {
    const api = loadModule();
    const scenario = fixture.scenarios.watch;
    const root = buildFixtureRoot(scenario, [
        'window.ytcfg = {};',
        `{"INNERTUBE_CLIENT_VERSION":"${fixture.youtubeClientVersion}"}`
    ]);
    assert.equal(api.getActiveYouTubeClientVersion({ document: root }), fixture.youtubeClientVersion);
    assert.equal(api.getActiveYouTubeClientVersion({
        document: root,
        ytcfg: { get: () => '2.20260821.02.00' }
    }), '2.20260821.02.00');
});

test('critical canary snapshots are defensive copies', () => {
    const api = loadModule();
    const report = api.probeCriticalSelectorSurfaces({
        root: buildFixtureRoot(fixture.scenarios.feed),
        route: 'home',
        rules: fixture.scenarios.feed.rules,
        clientVersion: fixture.youtubeClientVersion
    });
    api.setCriticalSelectorCanarySnapshot(report);
    const first = api.getCriticalSelectorCanarySnapshot();
    first.checked[0].featureIds.push('mutated');
    if (first.checked[0].selectors) first.checked[0].selectors.push('.mutated');
    first.checked.length = 0;
    first.affectedFeatures.push({ id: 'mutated', name: 'mutated' });
    const second = api.getCriticalSelectorCanarySnapshot();
    assert.equal(second.checked.length, 2);
    assert.equal(second.checked[0].featureIds.includes('mutated'), false);
    assert.equal(second.checked[0].selectors?.includes('.mutated') || false, false);
    assert.equal(second.affectedFeatures.some((feature) => feature.id === 'mutated'), false);
});

test('a page with no videos to list is not a changed page', () => {
    const { probeCriticalSelectorSurfaces } = loadRuntimeSelectorCore();
    const thumbnail = 'ytd-page-manager > :not([hidden]) a[href^="/watch"]:has(img)';
    const probe = (nodes) => probeCriticalSelectorSurfaces({
        root: buildFixtureRoot({ nodes }),
        route: 'home',
        rules: [
            { surface: 'feed', selectors: ['ytd-rich-grid-renderer'], featureIds: ['cleanUiPreset'] },
            { surface: 'feedCard', selectors: ['ytd-rich-item-renderer'], featureIds: ['hideVideosFromHome'] },
            { surface: 'masthead', selectors: ['#masthead'], featureIds: ['cleanUiPreset'] }
        ]
    });
    const masthead = { id: 'masthead', tagName: 'DIV', selectors: ['#masthead'] };

    const empty = probe([masthead]);
    assert.equal(empty.status, 'healthy', 'an empty history or a channel\'s Posts tab');
    assert.deepEqual(empty.checked.map((row) => row.surface), ['masthead']);

    const hiddenFeed = probe([masthead,
        { id: 'feed', tagName: 'YTD-RICH-GRID-RENDERER', style: { display: 'none' }, selectors: ['ytd-rich-grid-renderer'] },
        { id: 'card', tagName: 'YTD-RICH-ITEM-RENDERER', parentId: 'feed', selectors: ['ytd-rich-item-renderer'] },
        { id: 'link', tagName: 'A', parentId: 'card', selectors: [thumbnail] }
    ]);
    assert.equal(hiddenFeed.status, 'healthy', 'the feed Astra hides itself');

    const renamed = probe([masthead, { id: 'link', tagName: 'A', selectors: [thumbnail] }]);
    assert.deepEqual(renamed.failedSurfaces.map((row) => row.surface), ['feed', 'feedCard'],
        'videos on the page that no rule knows are a real change');
    assert.equal(probe([]).status, 'degraded', 'other surfaces still count on an empty page');
});

test('the Shorts player with every Shorts link hidden is not a changed page', () => {
    const core = loadRuntimeSelectorCore();
    const report = core.probeCriticalSelectorSurfaces({
        root: buildFixtureRoot({ nodes: [
            { id: 'guide-entry', tagName: 'A', style: { display: 'none' }, selectors: ['a[href^="/shorts"]'] }
        ] }),
        route: 'shorts',
        includeFeature: (id) => id === 'removeAllShorts'
    });
    assert.deepEqual([report.status, report.affectedFeatures.length], ['healthy', 0]);
});

test('runtime schedules one silent aggregate canary after route settlement', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('const CriticalSelectorCanary = (function ()');
    const end = source.indexOf('function registerRuntimeFeature', start);
    assert.ok(start > -1 && end > start);
    const block = source.slice(start, end);

    assert.match(block, /SETTLE_DELAY_MS\s*=\s*1400/);
    assert.match(block, /addNavigateRule\(RULE_ID, schedule\)/);
    assert.match(block, /report\.status === 'degraded' && attempt === 0/);
    assert.match(block, /lastFailureFingerprint === report\.fingerprint/);
    assert.match(block, /setCriticalSelectorCanarySnapshot\(report\)/,
        'the aggregate must remain available to manual diagnostics');
    assert.match(block, /DiagnosticLog\.record\(/,
        'the aggregate must remain in the diagnostic log');
    assert.doesNotMatch(block, /ServiceStateStrip|createToast|ytkit-service-state/,
        'selector drift must never create an unsolicited page overlay');
    assert.match(block, /shouldFeatureBeActive\(feature, appState\.settings \|\| \{\}, route\)/,
        'canary ownership must use the same route, dependency, and remote-disable predicate as feature init');
    assert.doesNotMatch(block, /isFeatureEnabledInSettings\(feature/,
        'settings alone are not enough to make a feature active on this route');
    assert.doesNotMatch(block, /findSurfaceElement|ytkit-selector-miss/,
        'the canary must not emit normal per-selector telemetry');

    const panelStart = source.indexOf('function createSelectorHealthPanel()');
    const panelEnd = source.indexOf('function buildFeatureCard', panelStart);
    const panel = source.slice(panelStart, panelEnd);
    assert.match(panel, /criticalCanary/);
    assert.match(panel, /selectorCanaryNoticeTpl/,
        'the selector-health panel must retain the detailed drift message');
    assert.match(panel, /new Set\(/, 'affected feature names must be deduplicated');
});

// A real page ends in a document, and getComputedStyle throws on anything that
// isn't an element. The fixtures above stop at <html>, which is how a check
// that called every element on every page hidden went unnoticed.
function pageNode(id, parent, extra = {}) {
    return {
        id,
        nodeType: 1,
        isConnected: true,
        hidden: false,
        inert: false,
        style: {},
        computedStyle: { display: 'block', visibility: 'visible', contentVisibility: 'visible' },
        ownerDocument: { defaultView: { getComputedStyle: elementsOnly } },
        parentElement: parent?.nodeType === 1 ? parent : null,
        parentNode: parent || null,
        hasAttribute: () => false,
        getAttribute: () => null,
        ...extra
    };
}

function elementsOnly(node) {
    if (node.nodeType !== 1) throw new TypeError('parameter 1 is not of type \'Element\'.');
    return node.computedStyle;
}

test('an element on a real page counts as visible, up to and past the document', (t) => {
    const api = loadModule();
    // The document has no ownerDocument, so the check falls back to the page's
    // own getComputedStyle, as it does in a browser.
    const had = globalThis.getComputedStyle;
    globalThis.getComputedStyle = elementsOnly;
    t.after(() => { if (had) globalThis.getComputedStyle = had; else delete globalThis.getComputedStyle; });
    const page = { nodeName: '#document', nodeType: 9, ownerDocument: null, parentNode: null };
    const html = pageNode('html', page);
    const app = pageNode('app', html);
    assert.equal(api.findActiveSelectorMatch({ querySelectorAll: () => [app] }, ['ytd-app'])?.node?.id, 'app');

    const hiddenApp = pageNode('hidden-app', html, { computedStyle: { display: 'none', visibility: 'visible' } });
    const inHidden = pageNode('player', hiddenApp);
    assert.ok(!api.findActiveSelectorMatch({ querySelectorAll: () => [inHidden] }, ['#movie_player']),
        'an element inside a hidden one is still hidden');
});

test('an element in a shadow root takes its visibility from the element that hosts it', () => {
    const api = loadModule();
    const page = { nodeName: '#document', nodeType: 9, ownerDocument: null, parentNode: null };
    const inShadowOf = (host) => pageNode('inside', { nodeName: '#document-fragment', nodeType: 11, parentNode: null, host });
    const shown = inShadowOf(pageNode('host', page));
    const hidden = inShadowOf(pageNode('host', page, { hidden: true }));
    assert.equal(api.findActiveSelectorMatch({ querySelectorAll: () => [shown] }, ['.x'])?.node?.id, 'inside');
    assert.ok(!api.findActiveSelectorMatch({ querySelectorAll: () => [hidden] }, ['.x']));
});

function loadCanary(outcomes) {
    const timers = [];
    let snapshot = null;
    let probes = 0;
    const source = fs.readFileSync(path.join(__dirname, '..', 'extension', 'ytkit.js'), 'utf8');
    const start = source.indexOf('const CriticalSelectorCanary = (function ()');
    const block = source.slice(start, source.indexOf('function registerRuntimeFeature', start));
    const canary = vm.runInNewContext(`(() => { ${block}; return CriticalSelectorCanary; })()`, {
        document: {},
        appState: { settings: {} },
        getCurrentPage: () => 'watch',
        getActiveYouTubeClientVersion: () => null,
        TranscriptService: null,
        getFeatureById: () => null,
        probeCriticalSelectorSurfaces: () => {
            const status = outcomes[Math.min(probes, outcomes.length - 1)];
            probes += 1;
            return { status, route: 'watch', fingerprint: status, failedSurfaces: [], affectedFeatures: [] };
        },
        setCriticalSelectorCanarySnapshot: (report) => { snapshot = report; },
        YTKitCore: { getCriticalSelectorCanarySnapshot: () => snapshot },
        DiagnosticLog: { record() {} },
        addNavigateRule: (_id, fn) => fn(),
        removeNavigateRule() {},
        setTimeout: (fn) => timers.push(fn),
        clearTimeout() {}
    });
    return {
        canary,
        settle() { while (timers.length) timers.shift()(); },
        get snapshot() { return snapshot; },
        get probes() { return probes; }
    };
}

test('a page that was still loading is looked at again before it is reported as changed', () => {
    const slow = loadCanary(['degraded', 'degraded', 'healthy']);
    slow.canary.start();
    slow.settle();
    assert.equal(slow.snapshot.status, 'degraded');
    slow.canary.recheck();
    assert.equal(slow.snapshot.status, 'healthy');

    const probes = slow.probes;
    slow.canary.recheck();
    assert.equal(slow.probes, probes, 'a healthy page is not probed again');

    const broken = loadCanary(['degraded']);
    broken.canary.start();
    broken.settle();
    broken.canary.recheck();
    assert.equal(broken.snapshot.status, 'degraded', 'a real change stays reported');

    const off = loadCanary(['degraded']);
    off.canary.recheck();
    assert.equal(off.probes, 0, 'nothing runs before the check has started');
});

test('hiding a button that this video does not have is not a broken feature', () => {
    const core = loadRuntimeSelectorCore();
    const empty = { querySelector: () => null, querySelectorAll: () => [] };
    // YouTube adds a button's label before its icon, so an early look only
    // matches the backup rule that reads the label.
    const labelOnly = {
        querySelector: () => null,
        querySelectorAll: (selector) => (/aria-label="Save to playlist"/.test(selector) ? [{ nodeName: 'BUTTON', closest: () => null }] : [])
    };
    const run = (id, settings, page) => {
        const feature = loadFeature(id, {
            YTKitCore: core,
            appState: { settings },
            document: { ...page, querySelector: (selector) => (selector === 'ytd-watch-metadata' ? page : null) },
            injectStyle: () => ({ remove() {} }),
            addMutationRule() {},
            removeMutationRule() {}
        });
        core.withSelectorAttribution(id, () => feature.init());
        return core.getSelectorAttributionSnapshot().find((row) => row.featureId === id);
    };
    for (const page of [empty, labelOnly]) {
        for (const [id, settings] of [
            ['hiddenActionButtonsManager', { hiddenActionButtons: ['ask', 'clip', 'thanks', 'save'] }],
            ['hiddenWatchElementsManager', { hiddenWatchElements: ['askButton', 'saveButton'] }]
        ]) {
            const bad = (run(id, settings, page)?.surfaces || [])
                .filter((row) => row.lastOutcome === 'miss' || row.lastTier === 'fallback');
            assert.deepEqual(bad.map((row) => row.surface), [], `${id} reported a missing button as broken`);
        }
    }
    assert.ok(core.getSelectorHealthSnapshot().find((row) => row.surface === 'watch.action.clip')?.missCount > 0,
        'the selectors themselves still count their misses');

    core.withSelectorAttribution('needsIt', () => core.findSurfaceHookElements('watch', 'action.clip', { root: empty }));
    assert.ok(core.getSelectorAttributionSnapshot().find((row) => row.featureId === 'needsIt'),
        'a lookup that needs its element still reports the miss');
});
