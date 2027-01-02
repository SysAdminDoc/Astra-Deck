'use strict';

// Behaviour tests for the second-largest feature module (3,419 lines), and the
// one where all five broken userscript calls originated.
//
// settings-panel had no test file of its own. It was covered only indirectly
// via next-monolith-peel.test.js, which pins source text — and a source pin
// cannot tell a working handler from a broken one. These drive the real runtime
// through the factory's own dependency injection.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readUserscriptBuild, userscriptBundles } = require('../helpers/source');

const MODULE_PATH = '../../extension/features/settings-panel/index.js';
const PANEL_OPEN_CLASS = 'ytkit-panel-open';

function loadModule() {
    const originalFeatures = globalThis.YTKitFeatures;
    delete require.cache[require.resolve(MODULE_PATH)];
    globalThis.YTKitFeatures = {};
    const mod = require(MODULE_PATH);
    globalThis.YTKitFeatures = originalFeatures;
    return mod;
}

/** A body element whose class list is observable by the tests. */
function fakeBody() {
    const classes = new Set();
    return {
        classes,
        classList: {
            add: (name) => classes.add(name),
            remove: (name) => classes.delete(name),
            contains: (name) => classes.has(name),
            toggle: (name, force) => (force ? classes.add(name) : classes.delete(name))
        },
        contains: () => false,
        appendChild() {},
        querySelector: () => null,
        querySelectorAll: () => []
    };
}

/**
 * Run a test body with the runtime constructed and a fake document installed.
 * The document has to stay installed for the DURATION of the assertions —
 * isSettingsPanelOpen() reads document.body on every call, not at build time.
 */
function withRuntime(overrides, fn) {
    const body = fakeBody();
    const appState = overrides.appState || { settings: {} };
    const deps = {
        PANEL_OPEN_CLASS,
        appState,
        DebugManager: { log() {} },
        StorageManager: { get: (_k, d) => d, set() {}, setSync: async () => ({ ok: true }) },
        shouldBuildPrimaryUI: () => true,
        buildSettingsPanel: () => null,
        createToast() {},
        injectStyle: () => ({ remove() {} }),
        // Injected, not defined in the module: the runtime cannot classify a
        // feature on its own.
        isBooleanFeature: (feature) => feature?.type === 'checkbox',
        ...overrides
    };
    const originalDocument = globalThis.document;
    globalThis.document = {
        body,
        documentElement: { classList: body.classList, style: {} },
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {},
        removeEventListener() {},
        activeElement: null
    };
    try {
        fn({ api: loadModule().createSettingsPanelRuntime(deps), body, appState });
    } finally {
        globalThis.document = originalDocument;
    }
}

// ── Panel open/close state ──

test('settingsPanel reads open state from the body class, not an internal flag', () => {
    withRuntime({}, ({ api, body }) => {
        assert.equal(api.isSettingsPanelOpen(), false, 'a fresh page has no panel');

        body.classList.add(PANEL_OPEN_CLASS);
        assert.equal(api.isSettingsPanelOpen(), true,
            'open state must be derived from the DOM, so an external close cannot desync it');

        body.classList.remove(PANEL_OPEN_CLASS);
        assert.equal(api.isSettingsPanelOpen(), false);
    });
});

test('settingsPanel uses the injected open class rather than a hardcoded one', () => {
    withRuntime({ PANEL_OPEN_CLASS: 'custom-open-token' }, ({ api, body }) => {
        body.classList.add('custom-open-token');
        assert.equal(api.isSettingsPanelOpen(), true,
            'the class name is a dependency; hardcoding it would desync the runtime from its host');
    });
});

// ── Enabled-feature counting ──
//
// This drives the sidebar counts. It must count only boolean toggles that are
// actually enabled — a settings-bag miss must not read as "on".

test('settingsPanel counts only enabled boolean features', () => {
    withRuntime({ appState: { settings: { alpha: true, beta: false, gamma: true } } }, ({ api }) => {
        const features = [
            { id: 'alpha', type: 'checkbox' },
            { id: 'beta', type: 'checkbox' },
            { id: 'gamma', type: 'checkbox' },
            { id: 'alpha', type: 'range' }
        ];
        assert.equal(api.countEnabledToggleFeatures(features), 2,
            'exactly the two enabled BOOLEAN features count — the range must not');
    });
});

test('settingsPanel counting tolerates an empty or missing feature list', () => {
    withRuntime({}, ({ api }) => {
        assert.equal(api.countEnabledToggleFeatures([]), 0);
        assert.equal(api.countEnabledToggleFeatures(null), 0,
            'a missing list must count zero rather than throw');
        assert.equal(api.countEnabledToggleFeatures(undefined), 0);
    });
});

test('settingsPanel promotes every actionable Shorts control into Content without mutating features', () => {
    const {
        groupFeaturesBySettingsPresentation,
        resolveSettingsPresentationCategory
    } = loadModule();
    const { SHORTS_PANEL_SETTING_KEYS } = require('../../extension/core/settings-visual-system');
    const features = SHORTS_PANEL_SETTING_KEYS.map((id) => ({
        id,
        group: id === 'disablePlayOnHover'
            ? 'Home / Subscriptions'
            : id.startsWith('shortsDailyLimit') ? 'Advanced' : 'Content',
        isSubFeature: id.startsWith('shortsDailyLimit'),
        parentId: id.startsWith('shortsDailyLimit') ? 'digitalWellbeing' : undefined
    }));
    const originalGroups = features.map((feature) => feature.group);
    const grouped = groupFeaturesBySettingsPresentation(
        features,
        ['Content', 'Home / Subscriptions', 'Advanced'],
        SHORTS_PANEL_SETTING_KEYS
    );

    assert.deepEqual(grouped.Content.map((feature) => feature.id), SHORTS_PANEL_SETTING_KEYS);
    assert.deepEqual(grouped['Home / Subscriptions'], []);
    assert.deepEqual(grouped.Advanced, []);
    assert.deepEqual(features.map((feature) => feature.group), originalGroups,
        'presentation grouping must not rewrite the runtime feature metadata');
    for (const feature of features) {
        assert.equal(resolveSettingsPresentationCategory(feature, SHORTS_PANEL_SETTING_KEYS), 'Content');
    }
});

// The grouping keeps a feature only when its group resolves to one of the
// panel's categories. Seven groups didn't, and the 22 features in them,
// Return YouTube Dislike among them, had no card and no search hit.
test('every group a feature declares lands in a panel category', () => {
    const { resolveSettingsPresentationCategory } = loadModule();
    const extensionRoot = path.join(__dirname, '..', '..', 'extension');
    const panelSource = fs.readFileSync(path.join(extensionRoot, 'features', 'settings-panel', 'index.js'), 'utf8');
    const categoryOrder = JSON.parse(panelSource.match(/const categoryOrder = (\[[^\]]+\]);/)[1].replace(/'/g, '"'));
    const sources = [path.join(extensionRoot, 'ytkit.js'),
        ...fs.readdirSync(path.join(extensionRoot, 'features'))
            .map((dir) => path.join(extensionRoot, 'features', dir, 'index.js'))
            .filter((file) => fs.existsSync(file))];
    const groups = new Set();
    // cssFeature(id, name, description, group, ...) takes its group as an
    // argument. Scanning only the object-literal form missed the notification
    // bell's 'Interface', so that card stayed missing with this test green.
    const textArgument = String.raw`(?:'(?:[^'\\]|\\.)*'|t\(\s*'[^']*',\s*'(?:[^'\\]|\\.)*'\s*\))`;
    const cssFeatureGroup = new RegExp(String.raw`cssFeature\(\s*'[^']+',\s*${textArgument},\s*${textArgument},\s*'([^']+)'`, 'g');
    let cssFeatureCalls = 0;
    let cssFeatureGroups = 0;
    for (const file of sources) {
        const source = fs.readFileSync(file, 'utf8');
        for (const [, group] of source.matchAll(/group:\s*'([^']+)'/g)) groups.add(group);
        cssFeatureCalls += (source.match(/\bcssFeature\(\s*'/g) || []).length;
        for (const [, group] of source.matchAll(cssFeatureGroup)) {
            groups.add(group);
            cssFeatureGroups += 1;
        }
    }
    assert.ok(cssFeatureCalls >= 40, `the scan has to see the cssFeature calls, saw ${cssFeatureCalls}`);
    assert.equal(cssFeatureGroups, cssFeatureCalls, 'every cssFeature call has to yield its group, or one can hide here');
    assert.ok(groups.has('Ratings') && groups.has('Interface') && groups.size >= 18,
        'the scan has to see the groups this test was written for');
    const lost = [...groups].filter((group) => !categoryOrder.includes(resolveSettingsPresentationCategory({ group }, [])));
    assert.deepEqual(lost, [], 'give each a category in PANEL_CATEGORY_FOR_GROUP');
});

test('a sub-feature stays under its parent when their group moves to another category', () => {
    const { groupFeaturesBySettingsPresentation } = loadModule();
    const grouped = groupFeaturesBySettingsPresentation([
        { id: 'returnDislike', group: 'Ratings' },
        { id: 'returnDislikeOnCards', group: 'Ratings', isSubFeature: true, parentId: 'returnDislike' }
    ], ['Watch Page'], []);
    assert.deepEqual(grouped['Watch Page'].map((feature) => feature.id), ['returnDislike', 'returnDislikeOnCards']);
});

test('a sub-feature whose own group lands elsewhere goes where its parent goes', () => {
    // Hide End Screen Cards is in Watch Page and its parent in Video Player.
    // A sub-card is only drawn under its parent, so neither page drew it.
    const { groupFeaturesBySettingsPresentation } = loadModule();
    const grouped = groupFeaturesBySettingsPresentation([
        { id: 'hideVideoEndContent', group: 'Video Player' },
        { id: 'hideEndCards', group: 'Watch Page', isSubFeature: true, parentId: 'hideVideoEndContent' },
        { id: 'shortsDailyLimit', group: 'Video Player', isSubFeature: true, parentId: 'hideVideoEndContent' }
    ], ['Video Player', 'Watch Page', 'Content'], ['shortsDailyLimit']);
    assert.deepEqual(grouped['Video Player'].map((feature) => feature.id), ['hideVideoEndContent', 'hideEndCards']);
    assert.deepEqual(grouped['Watch Page'], []);
    assert.deepEqual(grouped.Content.map((feature) => feature.id), ['shortsDailyLimit'],
        'a key the Shorts rule moves still moves');
});

// The real panel build, on the fake tree document from tests/helpers. The
// tests above call the grouping helper; this is the code that draws from it.
// `act` runs against the built panel while its document is still installed;
// when it returns a promise the globals stay installed until it settles.
// `deps` overrides runtime dependencies after the defaults.
function buildRealPanel(features, settings = {}, { shortsKeys, act, core, deps = {}, storage, storageKeys = {}, userscriptHost, version = '0.0.0' } = {}) {
    const { fakeTreeDocument } = require('../helpers/monolith');
    const doc = fakeTreeDocument();
    // A real <dialog> needs showModal to open at all, so a harness without it
    // would pass over the one call the panel rests on.
    const realCreateElement = doc.createElement.bind(doc);
    doc.createElement = (tag) => {
        const node = realCreateElement(tag);
        if (tag === 'dialog') {
            node.open = false;
            node.modalOpens = 0;
            node.closes = 0;
            node.showModal = () => { node.open = true; node.modalOpens += 1; };
            node.close = () => { node.open = false; node.closes += 1; };
        }
        return node;
    };
    const saved = {
        document: globalThis.document, chrome: globalThis.chrome, YTKitCore: globalThis.YTKitCore, CSS: globalThis.CSS,
        host: globalThis.__astraDeckUserscript
    };
    globalThis.document = doc;
    globalThis.chrome = { i18n: { getUILanguage: () => 'en-US', getMessage: () => '' } };
    globalThis.CSS = { escape: (value) => String(value) };
    // A core another test loaded adds the Shorts ledger card to the build.
    delete globalThis.YTKitCore;
    if (shortsKeys) globalThis.YTKitCore = { SHORTS_PANEL_SETTING_KEYS: shortsKeys };
    if (core) globalThis.YTKitCore = { ...(globalThis.YTKitCore || {}), ...core };
    if (userscriptHost) globalThis.__astraDeckUserscript = userscriptHost;
    else delete globalThis.__astraDeckUserscript;
    const restore = () => {
        globalThis.document = saved.document;
        globalThis.chrome = saved.chrome;
        globalThis.CSS = saved.CSS;
        if (saved.host === undefined) delete globalThis.__astraDeckUserscript;
        else globalThis.__astraDeckUserscript = saved.host;
        if (saved.YTKitCore === undefined) delete globalThis.YTKitCore;
        else globalThis.YTKitCore = saved.YTKitCore;
    };
    let deferred = false;
    try {
        const byId = new Map(features.map((feature) => [feature.id, feature]));
        const noop = () => {};
        const runtime = loadModule().createSettingsPanelRuntime({
            PANEL_OPEN_CLASS,
            BRAND: { name: 'Astra Deck' },
            CATEGORY_CONFIG: {},
            CATEGORY_META: {},
            CONFLICT_MAP: {},
            FEATURE_PREVIEWS: {},
            ICONS: new Proxy({}, { get: () => () => doc.createElement('svg') }),
            LEGACY_STORAGE_KEYS: {},
            STORAGE_KEYS: storageKeys,
            YTKIT_VERSION: version,
            _i18n: { overrideLocale: '', locale: 'en', availableLocales: ['en'], messages: {} },
            MediaDLManager: {},
            appState: { settings },
            DebugManager: { log: noop },
            StorageManager: { get: (_key, fallback) => fallback, set: noop, setSync: async () => ({ ok: true }) },
            shouldBuildPrimaryUI: () => true,
            createToast: noop,
            createBrandImage: () => doc.createElement('img'),
            injectStyle: () => ({ remove: noop }),
            ensurePanelStyles: noop,
            isBooleanFeature: (feature) => feature?.type === 'checkbox',
            getFeatureById: (id) => byId.get(id) || null,
            getFeatureName: (feature) => feature?.name || '',
            getFeatureDescription: () => '',
            getFocusableUiElements: () => [],
            formatPageLabel: (page) => String(page),
            liveFeatureList: features,
            normalizeSelectOptions: (options) => options || [],
            settingsManager: { defaults: {}, save: async () => ({ ok: true }) },
            showToast: noop,
            t: (_key, fallback) => fallback,
            storageRead: storage ? (key, fallback) => (key in storage ? storage[key] : fallback) : () => null,
            storageReadJSON: () => null,
            storageWrite: storage ? (key, value) => { storage[key] = value; } : noop,
            ...deps
        });
        runtime.buildSettingsPanel();
        const placed = {};
        for (const card of doc.querySelectorAll('.ytkit-feature-card')) {
            const where = { pane: null, under: null, promoted: false };
            for (let node = card.parentElement; node; node = node.parentElement) {
                if (node.classList?.contains('ytkit-sub-features') && where.under === null) {
                    where.under = node.dataset.parentId;
                    where.promoted = node.classList.contains('ytkit-promoted-sub-features');
                }
                if (node.classList?.contains('ytkit-pane')) {
                    where.pane = node.dataset.category;
                    break;
                }
            }
            (placed[card.dataset.featureId] ||= []).push(where);
        }
        const pending = act?.(doc, runtime);
        if (pending && typeof pending.then === 'function') {
            deferred = true;
            return Promise.resolve(pending).then(() => placed).finally(restore);
        }
        return placed;
    } finally {
        if (!deferred) restore();
    }
}

// The panel is a modal dialog. The browser does the trapping, the inert page and
// Escape, so what's left to test is what this code does around them.
function withOpenablePanel(t, act, { raised = { count: 0 } } = {}) {
    const previous = { frame: globalThis.requestAnimationFrame, element: globalThis.HTMLElement };
    globalThis.requestAnimationFrame = () => 0;
    globalThis.HTMLElement = class {};
    t.after(() => {
        globalThis.requestAnimationFrame = previous.frame;
        if (previous.element === undefined) delete globalThis.HTMLElement;
        else globalThis.HTMLElement = previous.element;
    });
    buildRealPanel([], {}, {
        core: { toast: { raiseActiveToasts() { raised.count += 1; } } },
        act: (doc, runtime) => {
            const panel = doc.getElementById('ytkit-settings-panel');
            panel.getBoundingClientRect = () => ({ left: 100, right: 900, top: 100, bottom: 700 });
            act({ doc, panel, runtime, isOpen: () => doc.body.classList.contains(PANEL_OPEN_CLASS) });
        }
    });
}

test('the panel opens as a real modal and takes a waiting toast with it', (t) => {
    const raised = { count: 0 };
    withOpenablePanel(t, ({ panel, runtime, isOpen }) => {
        assert.equal(panel.tagName, 'DIALOG');
        assert.equal(panel.getAttribute('role'), null, 'a dialog already says this');
        assert.equal(panel.getAttribute('aria-modal'), null, 'and showModal says this one');
        assert.equal(panel.getAttribute('popover'), null, 'a popover opened modally throws');
        assert.equal(panel.inert, true, 'it stays rendered while closed so it can fade, out of the tab order');

        runtime.setSettingsPanelOpen(true);
        assert.equal(panel.modalOpens, 1, 'show() would leave the page live behind it');
        assert.equal(panel.inert, false, 'an inert dialog could not take focus');
        assert.equal(raised.count, 1, 'a toast already up has to move inside or its Undo goes dead');
        assert.ok(isOpen());

        runtime.setSettingsPanelOpen(true);
        assert.equal(panel.modalOpens, 1, 'showModal on an open dialog throws');

        runtime.setSettingsPanelOpen(false);
        assert.equal(panel.closes, 1);
        assert.equal(panel.inert, true);
        assert.equal(raised.count, 2, 'and back out, a closed panel would hide it');
        assert.ok(!isOpen());
    }, { raised });
});

test('a close the browser made runs the panel\'s whole close', (t) => {
    withOpenablePanel(t, ({ panel, runtime, isOpen }) => {
        runtime.setSettingsPanelOpen(true);
        // Escape, with the browser having closed the dialog already.
        panel.open = false;
        panel.dispatchEvent({ type: 'close' });
        assert.ok(!isOpen(), 'the page would stay dimmed behind a panel that had gone');
        assert.equal(panel.inert, true);
    });
});

test('a close event left over from before does not shut a reopened panel', (t) => {
    withOpenablePanel(t, ({ panel, runtime, isOpen }) => {
        runtime.setSettingsPanelOpen(true);
        runtime.setSettingsPanelOpen(false);
        runtime.setSettingsPanelOpen(true);
        // `close` is queued, so it lands after the reopen.
        panel.dispatchEvent({ type: 'close' });
        assert.ok(isOpen());
        assert.equal(panel.modalOpens, 2);
    });
});

test('a click on the backdrop closes the panel, one on its own edge does not', (t) => {
    withOpenablePanel(t, ({ panel, runtime, isOpen }) => {
        runtime.setSettingsPanelOpen(true);
        const click = (clientX, clientY, target = panel) => {
            panel.dispatchEvent({ type: 'pointerdown', target, clientX, clientY });
            panel.dispatchEvent({ type: 'click', target, clientX, clientY });
        };

        click(500, 400);
        assert.ok(isOpen(), 'inside the box, the edge of the dialog itself');
        click(5, 400, { tagName: 'BUTTON' });
        assert.ok(isOpen(), 'a control in the panel');
        click(100, 100);
        assert.ok(isOpen(), 'exactly on the corner is still the panel');
        click(5, 400);
        assert.ok(!isOpen(), 'left of it');

        for (const [x, y] of [[950, 400], [500, 50], [500, 750]]) {
            runtime.setSettingsPanelOpen(true);
            click(x, y);
            assert.ok(!isOpen(), `at ${x},${y}`);
        }
    });
});

test('a drag between the panel and the backdrop leaves the panel open', (t) => {
    withOpenablePanel(t, ({ panel, runtime, isOpen }) => {
        runtime.setSettingsPanelOpen(true);
        // Either way the click lands on the dialog, the one thing both ends share.
        panel.dispatchEvent({ type: 'pointerdown', target: { tagName: 'INPUT' }, clientX: 500, clientY: 400 });
        panel.dispatchEvent({ type: 'click', target: panel, clientX: 5, clientY: 400 });
        assert.ok(isOpen(), 'selecting text in the search box past the edge');

        panel.dispatchEvent({ type: 'pointerdown', target: panel, clientX: 5, clientY: 400 });
        panel.dispatchEvent({ type: 'click', target: panel, clientX: 500, clientY: 400 });
        assert.ok(isOpen(), 'pressed on the backdrop, let go on the panel');

        panel.dispatchEvent({ type: 'pointerdown', target: panel, clientX: 500, clientY: 400 });
        panel.dispatchEvent({ type: 'click', target: panel, clientX: 5, clientY: 400 });
        assert.ok(isOpen(), 'pressed on the panel\'s own edge, let go on the backdrop');
    });
});

/** Where a built panel stands: selected tab, the readout of it, and focus. */
function panelState(doc) {
    return {
        tab: doc.querySelector('.ytkit-nav-btn.active')?.dataset.tab,
        readout: doc.getElementById('ytkit-insight-active-section')?.textContent,
        focus: doc.activeElement?.closest?.('.ytkit-feature-card')?.dataset.featureId
    };
}

test('page names are shown in the reader\'s language, while the page keeps its id', () => {
    const CATEGORY_META = { 'Video Player': { name: 'Videoplayer' }, 'Watch Page': { name: 'Wiedergabeseite' } };
    buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' },
        { id: 'returnDislike', name: 'Return YouTube Dislike', group: 'Ratings', type: 'checkbox' }
    ], {}, {
        deps: { CATEGORY_META },
        act: (doc) => {
            for (const [tab, name] of [['Video-Player', 'Videoplayer'], ['Watch-Page', 'Wiedergabeseite']]) {
                const nav = doc.querySelectorAll('.ytkit-nav-btn').find((node) => node.dataset.tab === tab);
                assert.ok(nav, `the page keeps its id ${tab}`);
                assert.equal(nav.querySelector('.ytkit-nav-label').textContent, name);
                assert.ok(nav.getAttribute('aria-label').startsWith(name), nav.getAttribute('aria-label'));
                const pane = doc.getElementById(`ytkit-pane-${tab}`);
                assert.equal(pane.querySelector('h2').textContent, name);
            }
        }
    });
});

test('a card can be found by its page name in the reader\'s language', () => {
    const card = buildCardWith(null, [], {
        feature: { id: 'returnDislike', name: 'Return Dislike', description: 'Show dislike counts.', icon: 'settings', group: 'Ratings' }
    });
    assert.match(card.dataset.searchText, /\bbewertungen\b/);
    assert.match(card.dataset.searchText, /\bratings\b/, 'the English name still finds it');
});

test('a deep link selects its page the way a tab click does', () => {
    // The link selected the page alone, so the panel's Active section readout
    // still named the page it was on before.
    let before = null;
    let state = null;
    buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' },
        { id: 'returnDislike', name: 'Return YouTube Dislike', group: 'Ratings', type: 'checkbox' }
    ], {}, {
        act: (doc, runtime) => {
            before = panelState(doc);
            assert.equal(runtime.requestSettingFocus('returnDislike'), true);
            state = panelState(doc);
            state.label = doc.querySelector('.ytkit-nav-btn.active .ytkit-nav-label')?.textContent;
        }
    });
    assert.notEqual(before.tab, 'Watch-Page', `the link has to move the panel, it started on ${before.tab}`);
    assert.equal(state.tab, 'Watch-Page');
    assert.ok(state.label, 'the tab has a label to read out');
    assert.equal(state.readout, state.label);
    assert.equal(state.focus, 'returnDislike');
});

test('the Digital Wellbeing shortcut opens the page its card is on', () => {
    // It worked the page out from Digital Wellbeing's raw group, which names a
    // page only while that group has one of its own. Research maps to Watch
    // Page, so a raw-group lookup finds no tab here.
    let before = null;
    let state = null;
    buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' },
        { id: 'digitalWellbeing', name: 'Digital Wellbeing', group: 'Research', type: 'checkbox' },
        { id: 'shortsDailyLimit', name: 'Daily Shorts limit', group: 'Advanced', type: 'checkbox', isSubFeature: true, parentId: 'digitalWellbeing' }
    ], {}, {
        shortsKeys: ['shortsDailyLimit'],
        act: (doc) => {
            before = panelState(doc);
            const shortcut = doc.querySelector('.ytkit-shorts-dependency')?.querySelector('button');
            assert.ok(shortcut, 'the promoted Shorts card carries the shortcut');
            shortcut.dispatchEvent({ type: 'click' });
            state = panelState(doc);
        }
    });
    assert.notEqual(before.tab, 'Watch-Page', `the shortcut has to move the panel, it started on ${before.tab}`);
    assert.equal(state.tab, 'Watch-Page');
    assert.equal(state.focus, 'digitalWellbeing');
    assert.ok(state.readout && state.readout !== 'Video Player', `the readout follows the page, read ${state.readout}`);
});

test('Import History sits beside the other file actions, not in the rail the stylesheet hides', () => {
    buildRealPanel([], {}, {
        act: (doc) => {
            const parentsOf = (node) => {
                const classes = [];
                for (let at = node?.parentElement; at; at = at.parentElement) classes.push(at.className);
                return classes;
            };
            const history = doc.getElementById('ytkit-import-history');
            assert.ok(history, 'the button is built');
            assert.ok(parentsOf(history).some((name) => /ytkit-footer-actions/.test(name)), 'it sits in the footer');

            const footer = [...history.parentElement.children].map((node) => node.id);
            assert.equal(footer.indexOf('ytkit-import-history'), footer.indexOf('ytkit-import') + 1, 'right after Import');
            assert.equal(history.getAttribute('title'), 'Import YouTube Takeout watch history', 'hovering says what history means');
        }
    });
    // The rail is display: none, so whatever a person has to press can't live in it.
    assert.match(fs.readFileSync(path.join(__dirname, '../../extension/core/settings-visual-system.js'), 'utf8'),
        /#ytkit-settings-panel \.ytkit-insights \{\s*display: none !important;/, 'this test is here because the rail is hidden');
    const source = fs.readFileSync(path.join(__dirname, '../../extension/features/settings-panel/index.js'), 'utf8');
    const railStart = source.indexOf('function buildPanelInsightsRail()');
    const railEnd = source.indexOf('const insights = buildPanelInsightsRail();', railStart);
    assert.ok(railStart > -1 && railEnd > railStart, 'the rail builder is found');
    assert.doesNotMatch(source.slice(railStart, railEnd), /createPanelActionButton\(|createElement\('(button|input|select|a)'\)/);
});

test('the active preset is named in the reader\'s language', () => {
    require('../../extension/core/settings-schema');
    const words = { feature_presetFocus_name: 'Fokus-Voreinstellung', settingsInsightsProfileCustom: 'Eigene' };
    for (const [settings, name] of [[{ presetFocus: true }, 'Fokus-Voreinstellung'], [{}, 'Eigene']]) {
        buildRealPanel([{ id: 'returnDislike', name: 'Return YouTube Dislike', group: 'Ratings', type: 'checkbox' }], settings, {
            deps: { t: (key, fallback) => words[key] || fallback },
            act: (doc) => assert.equal(doc.getElementById('ytkit-insight-profile-name').textContent, name)
        });
    }
});

test('the built panel draws every feature once, sub-cards under their parent', () => {
    const placed = buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' },
        { id: 'hideEndCards', name: 'Hide End Screen Cards', group: 'Watch Page', type: 'checkbox', isSubFeature: true, parentId: 'hideVideoEndContent' },
        { id: 'hideNotificationButton', name: 'Hide Notification Bell', group: 'Interface', type: 'checkbox' },
        { id: 'returnDislike', name: 'Return YouTube Dislike', group: 'Ratings', type: 'checkbox' },
        { id: 'returnDislikeOnCards', name: 'Dislikes on thumbnails', group: 'Ratings', type: 'checkbox', isSubFeature: true, parentId: 'returnDislike' }
    ]);
    assert.deepEqual(placed.hideEndCards, [{ pane: 'Video-Player', under: 'hideVideoEndContent', promoted: false }]);
    assert.deepEqual(placed.hideNotificationButton, [{ pane: 'Home-Subscriptions', under: null, promoted: false }]);
    // Ratings maps to Watch Page. A parent check against the raw group instead
    // of the page would read this sub-card as one the Shorts rule moved and
    // draw it apart from its parent.
    assert.deepEqual(placed.returnDislikeOnCards, [{ pane: 'Watch-Page', under: 'returnDislike', promoted: false }]);
    assert.equal(Object.keys(placed).length, 5, 'one card per feature, none dropped');
    for (const [id, spots] of Object.entries(placed)) assert.equal(spots.length, 1, `${id} is drawn once`);
});

test('settingsPanel does not count a feature whose setting is absent from the sparse bag', () => {
    // Only changed keys are persisted, so an untouched default is `undefined`
    // in appState.settings. Counting it as enabled would overstate every
    // category badge on a fresh install.
    withRuntime({ appState: { settings: {} } }, ({ api }) => {
        const features = [{ id: 'neverTouched', type: 'checkbox' }];
        assert.equal(api.countEnabledToggleFeatures(features), 0);
    });
});

// ── The runtime contract itself ──

test('settingsPanel exposes the handlers ytkit.js and the userscript bundle call', () => {
    withRuntime({}, ({ api }) => {
        // The monolith and the bundled userscript both consume this surface. A
        // missing export here is precisely the class of defect that shipped
        // five dead controls to every Tampermonkey user.
        for (const name of [
            'isSettingsPanelOpen',
            'setSettingsPanelOpen',
            'toggleSettingsPanel',
            'countEnabledToggleFeatures',
            'buildSettingsPanel',
            'buildFeatureCard',
            'updateAllToggleStates',
            'attachUIEventListeners'
        ]) {
            assert.equal(typeof api[name], 'function', `${name} must be exported from the runtime`);
        }
    });
});

test('settingsPanel refuses to open when the host says this is not the primary UI frame', () => {
    // live_chat and other subframes load the same bundle; building the panel
    // there would inject a second copy into the page.
    withRuntime({ shouldBuildPrimaryUI: () => false }, ({ api, body }) => {
        assert.equal(api.setSettingsPanelOpen(true), false,
            'a non-primary frame must refuse rather than build a duplicate panel');
        assert.equal(body.classes.has(PANEL_OPEN_CLASS), false, 'and must not mark the body open');
    });
});

test('Video Hider pane uses its own toggle and shared settings reconciliation', () => {
    const moduleSource = fs.readFileSync(
        require.resolve(MODULE_PATH), 'utf8');
    // The userscript used to carry a third copy of this pane, and ytkit.js a
    // second one. Both now run the settings-panel module, the only copy.
    assert.ok(userscriptBundles('features/settings-panel/index.js'),
        'the userscript must ship the settings-panel module');
    for (const [label, source] of [
        ['settings-panel module', moduleSource]
    ]) {
        assert.match(source, /ytkit-video-hider-enabled/,
            `${label} must give the dedicated Video Hider toggle a unique id`);
        assert.match(source, /const nextSettings = \{[\s\S]{0,180}hideVideosFromHome: toggleInput\.checked/,
            `${label} must build a replacement settings object for Video Hider`);
        assert.match(source, /applyExternalSettingsUpdate/,
            `${label} must use the shared settings reconciler when available`);
        assert.match(source, /useSharedVideoHiderReconciliation/,
            `${label} must reconcile the generic Video Hider card toggle too`);
        assert.match(source, /_ytkitSyncVideoHiderToggle/,
            `${label} must keep the dedicated toggle synchronized after storage reconciliation`);
    }
});

// A saved profile with every hider gate off used to leave the descriptor in
// place of Video Hider, and opening settings threw on _getHiddenVideos.
test('settings open with saved hidden lists when the Video Hider module is missing', () => {
    const storage = {
        'ytkit-hidden-videos': ['aaaaaaaaaaa', 'bbbbbbbbbbb'],
        'ytkit-video-hider-allowed-videos': ['ccccccccccc']
    };
    const before = JSON.stringify(storage);
    let stats = null;
    let rows = 0;
    let clearStates = [];
    let rowStates = [];
    buildRealPanel([
        { id: 'hideVideosFromHome', name: 'Video Hider', group: 'Playlists', type: 'checkbox', init() {}, destroy() {} },
        { id: 'hideNotificationButton', name: 'Hide Notification Bell', group: 'Interface', type: 'checkbox' }
    ], { hideVideosFromHome: false }, {
        storage,
        storageKeys: { hiddenVideos: 'ytkit-hidden-videos', allowedVideos: 'ytkit-video-hider-allowed-videos' },
        act(doc) {
            assert.ok(doc.getElementById('ytkit-pane-Video-Hider'), 'the Video Hider pane still builds');
            stats = [...doc.querySelectorAll('.ytkit-vh-summary-card__value')].map((node) => node.textContent);
            rows = doc.querySelectorAll('.ytkit-vh-card--video').length;
            clearStates = [...doc.querySelectorAll('.ytkit-vh-clear-btn')].map((node) => node.disabled === true);
            const rowButtons = [...doc.querySelectorAll('.ytkit-vh-card--video .ytkit-vh-list-btn')]
                .filter((node) => node.tagName === 'BUTTON');
            rowStates = rowButtons.map((node) => node.disabled === true);
            for (const button of rowButtons) assert.doesNotThrow(() => button.onclick?.(), 'a row action never throws');
        }
    });
    assert.deepEqual(stats?.slice(0, 2), ['2', '1'], 'counts come from storage, not a fabricated zero');
    assert.equal(rows, 2, 'the hidden list is listed from storage');
    assert.ok(clearStates.length > 0 && clearStates.every(Boolean), 'clear actions are off without the module');
    assert.ok(rowStates.length >= 4 && rowStates.every(Boolean), 'each row\'s restore and remove are off too');
    assert.equal(JSON.stringify(storage), before, 'opening the pane writes nothing');
});

test('Video Hider channels tab follows Channel Allowlist mode', () => {
    // The peeled pane always listed, counted and cleared the blocklist, so
    // in allowlist mode it managed the wrong channels, had no paste-a-channel
    // form, and its summary cards read "0 videos hidden" over "Hidden Videos".
    const channelsTab = (source) => source.slice(
        source.indexOf("} else if (tab === 'channels') {"),
        source.indexOf("} else if (tab === 'keywords') {")
    );
    for (const [label, source] of [
        ['settings-panel module', fs.readFileSync(require.resolve(MODULE_PATH), 'utf8')]
    ]) {
        assert.match(source, /const isChannelAllowlistMode = \(\) => appState\.settings\.hideVideosChannelAllowlist === true;/,
            `${label} must read Channel Allowlist mode`);
        assert.match(source, /function createChannelEntryForm\(\)/,
            `${label} must offer the paste-a-channel form`);
        assert.match(source, /paneChannelsLabel\.textContent = /,
            `${label} must relabel the channels summary card for the active mode`);
        const tab = channelsTab(source);
        assert.ok(tab.length > 500, `${label} channels tab must be present`);
        assert.match(tab, /getManagedChannels\(\)/, `${label} channels tab must list the managed channels`);
        assert.match(tab, /removeManagedChannel\(ch\)/, `${label} channels tab must remove from the managed list`);
        assert.match(tab, /setManagedChannels\(\[\]\)/, `${label} channels tab must clear the managed list`);
        assert.doesNotMatch(tab, /_getBlockedChannels|_setBlockedChannels|_removeBlockedChannel/,
            `${label} channels tab must not reach for the blocklist directly`);
        assert.doesNotMatch(source, /videoHiderHiddenCountTpl|videoHiderAllowedCountTpl|videoHiderBlockedCountTpl/,
            `${label} summary cards must show bare counts under their labels`);
    }
});

// A BlockTube or ChannelSieve import stored per-field rules that Video Hider
// applied, but no panel listed them; Undo Import or an older backup were the
// only ways to drop one.
test('imported title and channel rules are listed, removed one at a time, and cleared with an undo', async () => {
    const KEY = 'ytkit-imported-filter-rules';
    const store = {
        [KEY]: [
            { field: 'title', kind: 'keyword', pattern: 'reaction', source: 'blocktube' },
            { field: 'channel', kind: 'regex', pattern: '^Spam', flags: 'i', source: 'channelsieve' },
            { field: 'description', kind: 'keyword', pattern: 'junk' }
        ]
    };
    // `store` is StorageManager's cache and `disk` what was really written.
    // Like the real setSync, the mock updates the cache before the write.
    const disk = { [KEY]: store[KEY] };
    const echoes = [];
    const pushed = [];
    const toasts = [];
    let restored = 0;
    let failNextSave = false;
    const hider = {
        id: 'hideVideosFromHome', name: 'Video Hider', group: 'Playlists', type: 'checkbox',
        init() {}, destroy() {},
        _restoreRemovedVideoNodes() { restored += 1; }
    };
    const rows = (doc) => [...doc.querySelectorAll('.ytkit-vh-card--rule')].map((card) => [
        card.querySelector('.ytkit-vh-item-label')?.textContent,
        card.querySelector('.ytkit-vh-item-title')?.textContent,
        card.querySelector('.ytkit-vh-item-meta')?.textContent
    ].join(' | '));
    const clearButton = (doc) => doc.querySelector('.ytkit-vh-imported-rules .ytkit-vh-clear-btn');
    await buildRealPanel([hider], { hideVideosFromHome: true }, {
        storageKeys: { importedFilterRules: KEY },
        core: { persistedDomains: require('../../extension/core/persisted-domains.js') },
        deps: {
            StorageManager: {
                get: (key, fallback) => (key in store ? store[key] : fallback),
                set() {},
                setSync: async (key, value) => {
                    store[key] = value;
                    echoes.push(JSON.stringify(value));
                    if (failNextSave) { failNextSave = false; return { ok: false, error: 'quota' }; }
                    disk[key] = value;
                    return { ok: true };
                },
                syncFromExternal: (key, value) => { store[key] = value; },
                consumeLocalEcho: (_key, value) => {
                    const at = echoes.indexOf(JSON.stringify(value));
                    if (at >= 0) echoes.splice(at, 1);
                    return at >= 0;
                }
            },
            handleExternalStorageChanges: (changes, source, options) => {
                pushed.push({ rules: (changes[KEY]?.newValue || []).map((rule) => rule.pattern), source, force: options?.forceApplyLocal === true });
            },
            showToast: (message, _color, options) => toasts.push({ message, undo: options?.action?.onClick || null })
        },
        async act(doc) {
            doc.getElementById('ytkit-vh-tab-keywords').onclick();
            assert.deepEqual(rows(doc), [
                'Title rule | reaction | Keyword / BlockTube',
                'Channel rule | /^Spam/i | Regex / ChannelSieve'
            ], 'each sanitized rule shows its field, pattern, kind and source');
            assert.equal(doc.getElementById('ytkit-vh-tab-keywords').querySelector('.ytkit-vh-tab__badge')?.textContent, 'Live',
                'imported rules alone make the keyword tab live');
            assert.equal(clearButton(doc)?.textContent, 'Clear Imported Rules (2)');

            const firstRemove = doc.querySelector('.ytkit-vh-card--rule .ytkit-vh-list-btn');
            assert.equal(firstRemove?.getAttribute('aria-label'), 'Remove rule reaction');
            await firstRemove.onclick();
            assert.deepEqual(store[KEY].map((rule) => rule.pattern), ['^Spam'], 'only the clicked rule is gone');
            assert.deepEqual(pushed.at(-1), { rules: ['^Spam'], source: 'video-hider-imported-rules', force: true },
                'Video Hider is handed the new list through the live storage path');
            assert.equal(restored, 1, 'cards removed from the feed come back before refiltering');
            assert.deepEqual(rows(doc), ['Channel rule | /^Spam/i | Regex / ChannelSieve'], 'the list redraws');

            echoes.length = 0;
            failNextSave = true;
            await doc.querySelector('.ytkit-vh-card--rule .ytkit-vh-list-btn').onclick();
            assert.deepEqual(store[KEY].map((rule) => rule.pattern), ['^Spam'], 'a failed save puts the cached list back');
            assert.deepEqual(disk[KEY].map((rule) => rule.pattern), ['^Spam']);
            assert.deepEqual(echoes, [], 'and forgets the echo of the write that never landed');
            assert.equal(pushed.length, 1, 'a failed save is not pushed to Video Hider');
            assert.match(toasts.at(-1)?.message || '', /wasn't saved/);
            assert.deepEqual(rows(doc), ['Channel rule | /^Spam/i | Regex / ChannelSieve'], 'the row is still listed');

            // A failed Clear followed by a retry must still clear, and its
            // Undo must still have the rules to put back.
            failNextSave = true;
            await clearButton(doc).onclick();
            assert.deepEqual(store[KEY].map((rule) => rule.pattern), ['^Spam'], 'a failed clear keeps the rules');
            assert.equal(rows(doc).length, 1);

            await clearButton(doc).onclick();
            assert.deepEqual(store[KEY], [], 'clear all empties the store');
            assert.deepEqual(pushed.at(-1)?.rules, []);
            assert.equal(toasts.at(-1)?.message, 'Cleared imported rules (1)');
            assert.equal(doc.querySelectorAll('.ytkit-vh-card--rule').length, 0);
            assert.ok(!clearButton(doc), 'no clear button on an empty list');
            assert.match(doc.querySelector('.ytkit-vh-imported-rules .ytkit-vh-section-copy')?.textContent || '', /show up here/);

            await toasts.at(-1).undo();
            assert.deepEqual(store[KEY].map((rule) => rule.pattern), ['^Spam'], 'undo puts the cleared rules back');
            assert.deepEqual(pushed.at(-1)?.rules, ['^Spam']);
            assert.equal(toasts.at(-1)?.message, 'Imported rules restored');
            assert.equal(rows(doc).length, 1);
        }
    });
});

test('page quick controls reconcile feature settings without in-place mutation', () => {
    // The userscript runs this same ytkit.js rather than a copy of its own.
    assert.equal(readUserscriptBuild().modules.app, 'ytkit.js',
        'the userscript must run the same page quick-controls runtime');
    for (const [label, source] of [
        ['extension runtime', fs.readFileSync(
            require.resolve('../../extension/ytkit.js'), 'utf8')]
    ]) {
        const start = source.indexOf('const PAGE_MODAL_CONFIG =');
        const end = source.indexOf('function injectPageModalButton', start);
        assert.ok(start > -1 && end > start, `${label} must contain the page quick-controls runtime`);
        const block = source.slice(start, end);
        assert.match(block, /card\.addEventListener\('click', async \(\) =>/,
            `${label} quick controls must await their settings write`);
        assert.match(block, /const previousSettings = \{ \.\.\.appState\.settings \};/,
            `${label} quick controls must snapshot settings before toggling`);
        assert.match(block, /const nextSettings = \{[\s\S]{0,120}\[fid\]: !previousSettings\[fid\]/,
            `${label} quick controls must build a replacement settings object`);
        // Either rollback shape is accepted; tests/guarded-name-binding.test.js
        // drives the rollback for real.
        assert.match(block, /quick-settings-rollback|reconcile\(result\.settings \|\| previousSettings\)/,
            `${label} quick controls must restore the prior setting after a failed write`);
        assert.doesNotMatch(block, /appState\.settings\[fid\] = newVal/,
            `${label} quick controls must not mutate the live settings object in place`);
    }
});

test('Video Hider toggle rolls back the optimistic state after a rejected save', async () => {
    const events = new Map();
    const classes = new Set(['ytkit-panel-open']);
    const appState = { settings: { hideVideosFromHome: false } };
    const calls = [];
    const input = {
        checked: true,
        disabled: false,
        setAttribute() {},
        removeAttribute() {},
        matches: (selector) => selector === '.ytkit-feature-cb',
        closest: (selector) => {
            if (selector === '[data-feature-id]') return card;
            if (selector === '.ytkit-switch') return switchEl;
            return null;
        }
    };
    const card = {
        dataset: { featureId: 'hideVideosFromHome' },
        classList: {
            toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
            contains: (name) => classes.has(name),
            add() {},
            remove() {}
        },
        querySelector: () => null
    };
    const switchEl = {
        classList: { toggle() {}, add() {}, remove() {} }
    };
    const panel = { contains: () => true };
    const documentStub = {
        body: { classList: { contains: (name) => classes.has(name), toggle() {} } },
        documentElement: { classList: { toggle() {} }, style: {} },
        activeElement: input,
        getElementById: (id) => id === 'ytkit-settings-panel' ? panel : null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener(type, handler) { events.set(type, handler); },
        removeEventListener() {}
    };
    const originalDocument = globalThis.document;
    globalThis.document = documentStub;
    try {
        const api = loadModule().createSettingsPanelRuntime({
            PANEL_OPEN_CLASS,
            CONFLICT_MAP: {},
            appState,
            DebugManager: { log() {} },
            StorageManager: { get: (_key, fallback) => fallback, set() {}, setSync: async () => ({ ok: true }) },
            shouldBuildPrimaryUI: () => true,
            buildSettingsPanel: () => panel,
            createToast() {},
            injectStyle: () => ({ remove() {} }),
            isBooleanFeature: (feature) => feature?.type === 'checkbox',
            getFeatureById: (id) => ({ id, type: 'checkbox', name: 'Video Hider' }),
            getFeatureName: (feature) => feature?.name || feature?.id,
            getFeatureDescription: () => '',
            getFocusableUiElements: () => [],
            liveFeatureList: [],
            requestFeatureOptionalHosts: async () => true,
            applyExternalSettingsUpdate({ nextSettings }) {
                appState.settings = { ...nextSettings };
            },
            safeInitFeature() {},
            safeDestroyFeature() {},
            settingsManager: {
                save(nextSettings) {
                    calls.push({ ...nextSettings });
                    return Promise.resolve({ ok: false, settings: { hideVideosFromHome: false } });
                }
            },
            showToast() {},
            t: (_key, fallback) => fallback
        });
        api.attachUIEventListeners();
        const change = events.get('change');
        assert.equal(typeof change, 'function', 'settings panel must register its delegated change handler');

        await change({ target: input });

        assert.deepEqual(calls, [
            { hideVideosFromHome: true }
        ], 'the save must receive the optimistic replacement object');
        assert.equal(appState.settings.hideVideosFromHome, false,
            'a rejected save must restore the previous setting');
        assert.equal(input.checked, false,
            'the dedicated Video Hider checkbox must mirror the rolled-back setting');
    } finally {
        globalThis.document = originalDocument;
    }
});

// ── Known-breakage notices on the card ──
//
// The feed never writes the user's setting, so a paused feature's toggle still
// reads ON. Without this notice the card would say the feature is enabled while
// nothing happened on the page, which is exactly the silent-failure shape the
// feed exists to remove. Rendered from the built tree, not from source text.

const { fakeNode, fakeDocument, fakeTreeDocument } = require('../helpers/monolith');

function buildCardWith(notice, health = [], { feature = null, feedStatus = null, page = fakeDocument(() => []) } = {}) {
    const originalDocument = globalThis.document;
    globalThis.document = page;
    globalThis.document.body = fakeNode({ tag: 'body' });
    try {
        const api = loadModule().createSettingsPanelRuntime({
            PANEL_OPEN_CLASS,
            appState: { settings: { returnDislike: true } },
            DebugManager: { log() {} },
            StorageManager: { get: (_k, d) => d, set() {} },
            ICONS: new Proxy({}, { get: () => () => fakeNode({ tag: 'svg' }) }),
            FEATURE_PREVIEWS: {},
            CATEGORY_META: { Ratings: { name: 'Bewertungen' } },
            shouldBuildPrimaryUI: () => true,
            isBooleanFeature: (feature) => feature?.type === 'checkbox',
            getFeatureName: (feature) => feature.name,
            getFeatureDescription: (feature) => feature.description,
            getFeatureDisableNotice: () => notice,
            getFeatureDisableFeedStatus: () => feedStatus,
            getFeatureHealthSnapshot: () => health,
            formatPageLabel: (page) => page,
            normalizeSelectOptions: (options) => options,
            t: (_key, fallback) => fallback,
            injectStyle: () => ({ remove() {} })
        });
        return api.buildFeatureCard(
            feature || { id: 'returnDislike', name: 'Return Dislike', description: 'Show dislike counts.', icon: 'settings' },
            '#ff4e45'
        );
    } finally {
        globalThis.document = originalDocument;
    }
}

function findByClass(node, className, out = []) {
    for (const child of node.children || []) {
        if (child.classList?.contains?.(className)) out.push(child);
        findByClass(child, className, out);
    }
    return out;
}

test('a feature under a known-breakage notice explains itself and links the issue', () => {
    const card = buildCardWith({
        featureId: 'returnDislike',
        issue: 412,
        issueUrl: 'https://github.com/SysAdminDoc/Astra-Deck/issues/412'
    });

    assert.equal(card.classList.contains('ytkit-feature-known-broken'), true,
        'the card must be marked so the notice can be styled and found');

    const notes = findByClass(card, 'ytkit-feature-broken-note');
    assert.equal(notes.length, 1, 'exactly one notice must be rendered');
    assert.match(notes[0].textContent, /Paused/,
        'the notice must say the feature is paused, in the extension\'s own words');

    const links = findByClass(card, 'ytkit-feature-broken-link');
    assert.equal(links.length, 1);
    assert.equal(links[0].getAttribute('href'), 'https://github.com/SysAdminDoc/Astra-Deck/issues/412');
    assert.equal(links[0].getAttribute('rel'), 'noopener noreferrer');
    assert.equal(links[0].textContent, 'Issue #412');
});

test('a feature with no notice renders no notice and no marker class', () => {
    const card = buildCardWith(null);
    assert.equal(card.classList.contains('ytkit-feature-known-broken'), false);
    assert.equal(findByClass(card, 'ytkit-feature-broken-note').length, 0);
});

test('a row says when another extension does the same job, with a button either way', () => {
    const originalFeatures = globalThis.YTKitFeatures;
    let found = true;
    let standingBy = true;
    const chosen = [];
    globalThis.YTKitFeatures = {
        ...originalFeatures,
        otherCopies: {
            current: {
                nameOf: (id) => (id === 'returnDislike' ? 'Return YouTube Dislike' : ''),
                isFound: () => found,
                isStandingBy: () => standingBy,
                useAstra: (ids, on) => { chosen.push([ids, on]); standingBy = !on; }
            }
        }
    };
    try {
        const [note] = findByClass(buildCardWith(null, [], { page: fakeTreeDocument() }), 'ytkit-other-copy-note');
        const [button] = findByClass(note, 'ytkit-feature-note-action');
        const text = () => note.children[0].textContent;
        assert.equal(note.hidden, false);
        assert.equal(text(), 'Return YouTube Dislike is also installed, so Astra\'s version is standing by.');
        assert.equal(button.textContent, 'Use Astra\'s anyway');

        button.dispatchEvent({ type: 'click' });
        note._ytkitRefresh();
        assert.equal(text(), 'Return YouTube Dislike is also installed, and both are running.');
        assert.equal(button.textContent, 'Leave it to Return YouTube Dislike');

        button.dispatchEvent({ type: 'click' });
        assert.deepEqual(chosen, [[['returnDislike'], true], [['returnDislike'], false]]);

        found = false;
        assert.equal(findByClass(buildCardWith(null), 'ytkit-other-copy-note')[0].hidden, true, 'nothing to say without the other extension');
        const other = { id: 'hideShorts', name: 'Hide Shorts', description: 'x.', icon: 'settings' };
        assert.equal(findByClass(buildCardWith(null, [], { feature: other }), 'ytkit-other-copy-note').length, 0);
    } finally {
        globalThis.YTKitFeatures = originalFeatures;
    }
});

test('the notice-list card says when it is working from an older signed copy', () => {
    const feature = { id: 'featureDisableFeed', name: 'Known-breakage notices', description: 'Pause broken features.', icon: 'settings' };
    const stale = { state: 'stale', checkedAt: Date.UTC(2026, 9, 20, 12), expiresAt: Date.UTC(2026, 11, 26, 12) };
    const notes = findByClass(buildCardWith(null, [], { feature, feedStatus: stale }), 'ytkit-feature-feed-stale');
    assert.equal(notes.length, 1, 'a stale copy is shown once on the card that controls the list');
    assert.match(notes[0].textContent, /Couldn't refresh the notice list/);
    assert.doesNotMatch(notes[0].textContent, /\{(checked|expires)\}/, 'both dates are filled in');

    assert.equal(findByClass(buildCardWith(null, [], { feature }), 'ytkit-feature-feed-stale').length, 0,
        'a fresh list shows nothing');
    assert.equal(findByClass(buildCardWith(null, [], { feedStatus: stale }), 'ytkit-feature-feed-stale').length, 0,
        'other cards never show the list state');
});

test('a degraded feature renders one accessible health badge in the canonical settings card', () => {
    // `lastError` is `String(error.message)` from the registry. It used to be
    // the tooltip AND the whole aria-label, so the badge announced an
    // untranslated exception and never announced its own visible label.
    const raw = 'TypeError: Cannot read properties of undefined (reading \'payload\')';
    const card = buildCardWith(null, [{ id: 'returnDislike', status: 'degraded', lastError: raw }]);

    assert.equal(card.classList.contains('ytkit-feature-card--degraded'), true);
    const badges = findByClass(card, 'ytkit-feature-badge');
    assert.equal(badges.length, 1, 'one warning is attached to the card metadata');
    assert.equal(badges[0].textContent, 'Needs attention');
    assert.equal(badges[0].dataset.tone, 'warning');
    assert.equal(badges[0].isConnected, true);

    const label = badges[0].getAttribute('aria-label');
    assert.ok(label.startsWith('Needs attention'),
        'the accessible name must lead with the visible label (WCAG 2.5.3)');
    assert.ok(label.includes('Return Dislike'), 'the name must say which feature is degraded');
    assert.ok(!label.includes(raw), 'the raw throw must not reach a reader');
    assert.ok(!badges[0].title.includes(raw), 'the raw throw must not reach the tooltip');
    assert.ok(badges[0].title.startsWith('Return Dislike: '),
        'the tooltip names the feature, then the cause');
});

test('the health badge states the classified cause, not the thrown text', () => {
    // With the real failure-copy core present the badge must name an
    // actionable cause. Without it the module still falls back to the closed
    // unknown-cause sentence rather than to the throw.
    const failureCopy = path.join(__dirname, '..', '..', 'extension', 'core', 'failure-copy.js');
    const previousCore = globalThis.YTKitCore;
    delete globalThis.YTKitCore;
    try {
        new Function(fs.readFileSync(failureCopy, 'utf8')).call(globalThis);
        const card = buildCardWith(null, [{
            id: 'returnDislike',
            status: 'degraded',
            lastError: 'Failed to fetch'
        }]);
        const badge = findByClass(card, 'ytkit-feature-badge')[0];
        assert.equal(badge.title,
            'Return Dislike: The service could not be reached. Check your connection, then try again.');
    } finally {
        if (previousCore === undefined) delete globalThis.YTKitCore;
        else globalThis.YTKitCore = previousCore;
    }
});

test('the settings search count announces itself', () => {
    // The count is the only feedback that filtering happened. Without a live
    // region a screen-reader user types and hears nothing while the list
    // visibly shrinks. The comment search already did this correctly.
    const documentRef = fakeTreeDocument();
    const expectedHost = documentRef.createElement('div');
    const wrongTarget = documentRef.createElement('div');
    documentRef.body.append(expectedHost, wrongTarget);
    const searchActions = documentRef.createElement('div');
    expectedHost.appendChild(searchActions);

    const searchMeta = loadModule().appendSettingsSearchStatus(
        documentRef,
        searchActions,
        (key, fallback) => key === 'commonAll' ? 'Everything' : fallback
    );

    assert.equal(searchActions.children.length, 1);
    assert.equal(searchActions.children[0], searchMeta,
        'the live count must attach to the search action group that owns it');
    assert.equal(wrongTarget.children.length, 0,
        'the placement oracle must reject a count redirected to a sibling');
    assert.equal(searchMeta.id, 'ytkit-search-count');
    assert.equal(searchMeta.className, 'ytkit-search-meta');
    assert.equal(searchMeta.getAttribute('aria-live'), 'polite');
    assert.equal(searchMeta.getAttribute('aria-atomic'), 'true');
    assert.equal(searchMeta.textContent, 'Everything',
        'the initial count must use the active locale function');
});

// The panel's live status line announced every change in English: "X enabled.",
// "X saved.", "X changed to Y.". It reads the active catalogue now; this flips
// a feature on through the real delegated change handler with the shipped
// German one and reads the status region back.
test('the live status line reports a toggle in the active locale', async () => {
    const catalogue = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', '_locales', 'de', 'messages.json'), 'utf8'));
    const events = new Map();
    const appState = { settings: { returnDislike: false } };
    const status = { textContent: '', dataset: {} };
    const input = {
        checked: true,
        disabled: false,
        setAttribute() {},
        removeAttribute() {},
        matches: (selector) => selector === '.ytkit-feature-cb',
        closest: (selector) => (selector === '[data-feature-id]' ? card : selector === '.ytkit-switch' ? switchEl : null)
    };
    const card = {
        dataset: { featureId: 'returnDislike' },
        classList: { toggle() {}, contains: () => false, add() {}, remove() {} },
        querySelector: () => null
    };
    const switchEl = { classList: { toggle() {}, add() {}, remove() {} } };
    const panel = { contains: () => true };
    const originalDocument = globalThis.document;
    globalThis.document = {
        body: { classList: { contains: (name) => name === 'ytkit-panel-open', toggle() {} } },
        documentElement: { classList: { toggle() {} }, style: {} },
        activeElement: input,
        getElementById: (id) => (id === 'ytkit-settings-panel' ? panel : id === 'ytkit-panel-status' ? status : null),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener(type, handler) { events.set(type, handler); },
        removeEventListener() {}
    };
    try {
        const api = loadModule().createSettingsPanelRuntime({
            PANEL_OPEN_CLASS,
            CONFLICT_MAP: {},
            appState,
            DebugManager: { log() {} },
            StorageManager: { get: (_key, fallback) => fallback, set() {}, setSync: async () => ({ ok: true }) },
            shouldBuildPrimaryUI: () => true,
            buildSettingsPanel: () => panel,
            createToast() {},
            injectStyle: () => ({ remove() {} }),
            isBooleanFeature: (feature) => feature?.type === 'checkbox',
            getFeatureById: (id) => ({ id, type: 'checkbox', name: 'Return YouTube Dislike' }),
            getFeatureName: (feature) => feature?.name || feature?.id,
            getFeatureDescription: () => '',
            getFocusableUiElements: () => [],
            liveFeatureList: [],
            requestFeatureOptionalHosts: async () => true,
            safeInitFeature() {},
            safeDestroyFeature() {},
            initFeatureLifecycle() {},
            destroyFeatureLifecycle() {},
            settingsManager: {
                save(nextSettings) {
                    return Promise.resolve({ ok: true, settings: { ...nextSettings } });
                }
            },
            showToast() {},
            t: (key, fallback) => catalogue[key]?.message ?? fallback
        });
        api.attachUIEventListeners();
        await events.get('change')({ target: input });
        assert.equal(status.textContent, 'Return YouTube Dislike aktiviert');
        assert.equal(status.dataset.tone, 'success');
    } finally {
        globalThis.document = originalDocument;
    }
});

// Option values are strings. The panel stored them as-is, so picking 1.5x in
// Persistent Speed wrote "1.5" into a number setting; the schema refused it,
// export quietly reset it to 1, and the popup listed it as "Unrecognized".
test('a choice for a number setting is saved as a number', async () => {
    const events = new Map();
    const appState = { settings: {} };
    const saved = [];
    const features = {
        persistentSpeed: { id: 'persistentSpeed', type: 'select', settingKey: 'persistentSpeedValue', name: 'Speed' },
        playerTheme: { id: 'playerTheme', type: 'select', name: 'Theme' }
    };
    const selectFor = (featureId, value) => {
        const card = { dataset: { featureId } };
        return {
            value,
            selectedIndex: 0,
            options: [{ text: String(value) }],
            matches: (selector) => selector === '.ytkit-select',
            closest: (selector) => (selector === '[data-feature-id]' ? card : null)
        };
    };
    const panel = { contains: () => true };
    const originalDocument = globalThis.document;
    globalThis.document = {
        body: { classList: { contains: () => true, toggle() {} } },
        documentElement: { classList: { toggle() {} }, style: {} },
        activeElement: null,
        getElementById: (id) => (id === 'ytkit-settings-panel' ? panel : null),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener(type, handler) { events.set(type, handler); },
        removeEventListener() {}
    };
    try {
        const api = loadModule().createSettingsPanelRuntime({
            PANEL_OPEN_CLASS,
            CONFLICT_MAP: {},
            appState,
            DebugManager: { log() {} },
            StorageManager: { get: (_key, fallback) => fallback, set() {}, setSync: async () => ({ ok: true }) },
            shouldBuildPrimaryUI: () => true,
            buildSettingsPanel: () => panel,
            createToast() {},
            injectStyle: () => ({ remove() {} }),
            isBooleanFeature: () => false,
            getFeatureById: (id) => features[id],
            getFeatureName: (feature) => feature?.name,
            getFeatureDescription: () => '',
            getFocusableUiElements: () => [],
            liveFeatureList: [],
            requestFeatureOptionalHosts: async () => true,
            safeInitFeature() {},
            safeDestroyFeature() {},
            initFeatureLifecycle() {},
            destroyFeatureLifecycle() {},
            settingsManager: {
                defaults: { persistentSpeedValue: 1, playerTheme: 'dark' },
                save(nextSettings) {
                    saved.push({ ...nextSettings });
                    return Promise.resolve({ ok: true, settings: { ...nextSettings } });
                }
            },
            showToast() {},
            t: (_key, fallback) => fallback
        });
        api.attachUIEventListeners();
        await events.get('input')({ target: selectFor('persistentSpeed', '1.5') });
        assert.strictEqual(appState.settings.persistentSpeedValue, 1.5);
        assert.strictEqual(saved.at(-1).persistentSpeedValue, 1.5);
        await events.get('input')({ target: selectFor('playerTheme', 'light') });
        assert.strictEqual(appState.settings.playerTheme, 'light', 'a text choice stays text');
        await events.get('input')({ target: selectFor('playerTheme', '2') });
        assert.strictEqual(appState.settings.playerTheme, '2', 'even one that looks like a number');
    } finally {
        globalThis.document = originalDocument;
    }
});

// Force H.264 and the codec selector are a conflict pair, but the selector is
// a string setting. The panel switched it "off" by writing false, which the
// worker rejected, so the whole save rolled back behind an error. And picking
// a codec while Force H.264 was on changed nothing: H.264 kept playing.
function codecPanelHarness(settings) {
    const { SETTING_CONFLICTS } = require('../../extension/core/settings-schema');
    const events = new Map();
    const appState = { settings: { ...settings } };
    const saved = [];
    const toasts = [];
    const destroyed = [];
    const features = {
        forceH264: { id: 'forceH264', name: 'Force H.264 Codec', _initialized: settings.forceH264 === true },
        codecSelector: { id: 'codecSelector', type: 'select', name: 'Codec Selector', _initialized: true }
    };
    const panel = { contains: () => true };
    const originalDocument = globalThis.document;
    globalThis.document = {
        body: { classList: { contains: () => true, toggle() {} } },
        documentElement: { classList: { toggle() {} }, style: {} },
        activeElement: null,
        getElementById: (id) => (id === 'ytkit-settings-panel' ? panel : null),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener(type, handler) { events.set(type, handler); },
        removeEventListener() {}
    };
    const api = loadModule().createSettingsPanelRuntime({
        PANEL_OPEN_CLASS,
        CONFLICT_MAP: SETTING_CONFLICTS,
        appState,
        DebugManager: { log() {} },
        StorageManager: { get: (_key, fallback) => fallback, set() {}, setSync: async () => ({ ok: true }) },
        shouldBuildPrimaryUI: () => true,
        buildSettingsPanel: () => panel,
        createToast() {},
        injectStyle: () => ({ remove() {} }),
        isBooleanFeature: (feature) => feature?.id === 'forceH264',
        getFeatureById: (id) => features[id],
        getFeatureName: (feature) => feature?.name,
        getFeatureDescription: () => '',
        getFocusableUiElements: () => [],
        liveFeatureList: [],
        requestFeatureOptionalHosts: async () => true,
        safeInitFeature() {},
        safeDestroyFeature() {},
        initFeatureLifecycle(feature) { feature._initialized = true; },
        destroyFeatureLifecycle(feature) { destroyed.push(feature.id); feature._initialized = false; },
        settingsManager: {
            defaults: { forceH264: false, codecSelector: 'auto' },
            save(nextSettings) {
                saved.push({ ...nextSettings });
                return Promise.resolve({ ok: true, settings: { ...nextSettings } });
            }
        },
        showToast: (message) => toasts.push(message),
        t: (_key, fallback) => fallback
    });
    api.attachUIEventListeners();
    const restore = () => { globalThis.document = originalDocument; };
    return { events, appState, saved, toasts, destroyed, restore };
}

test('naming a codec while Force H.264 is on switches Force H.264 off and says so', async () => {
    const h = codecPanelHarness({ forceH264: true, codecSelector: 'auto' });
    try {
        const card = { dataset: { featureId: 'codecSelector' } };
        await h.events.get('input')({ target: {
            value: 'av1',
            selectedIndex: 0,
            options: [{ text: 'Force AV1' }],
            matches: (selector) => selector === '.ytkit-select',
            closest: (selector) => (selector === '[data-feature-id]' ? card : null)
        } });
        assert.equal(h.appState.settings.codecSelector, 'av1');
        assert.equal(h.appState.settings.forceH264, false);
        assert.deepEqual({ codec: h.saved.at(-1).codecSelector, h264: h.saved.at(-1).forceH264 }, { codec: 'av1', h264: false });
        assert.ok(h.destroyed.includes('forceH264'));
        assert.match(h.toasts.join('\n'), /Auto-disabled Force H\.264 Codec/);
    } finally {
        h.restore();
    }
});

test('turning Force H.264 on sends a chosen codec back to auto, never to false', async () => {
    for (const [codec, expected, toasted] of [['av1', 'auto', true], ['auto', 'auto', false]]) {
        const h = codecPanelHarness({ forceH264: false, codecSelector: codec });
        try {
            const card = {
                dataset: { featureId: 'forceH264' },
                classList: { toggle() {}, contains: () => false, add() {}, remove() {} },
                querySelector: () => null
            };
            const switchEl = { classList: { toggle() {}, add() {}, remove() {} } };
            await h.events.get('change')({ target: {
                checked: true,
                disabled: false,
                setAttribute() {},
                removeAttribute() {},
                matches: (selector) => selector === '.ytkit-feature-cb',
                closest: (selector) => (selector === '[data-feature-id]' ? card : selector === '.ytkit-switch' ? switchEl : null)
            } });
            assert.equal(h.appState.settings.forceH264, true, codec);
            assert.equal(h.appState.settings.codecSelector, expected, codec);
            assert.ok(h.saved.every((entry) => typeof entry.codecSelector === 'string'), `${codec}: a string setting is never saved as false`);
            assert.equal(/Auto-disabled/.test(h.toasts.join('\n')), toasted, `${codec}: toast only when a codec was switched back`);
        } finally {
            h.restore();
        }
    }
});

test('a card Reset chip anchors to the text column so it cannot sit on the switch', () => {
    const source = fs.readFileSync(require.resolve(MODULE_PATH), 'utf8');
    const rule = source.match(/#ytkit-settings-panel \.ytkit-card-reset \{([^}]*)\}/);
    assert.ok(rule, 'the chip rule exists');
    // `grid-column: 1` alone ends at the padding edge for an absolute box, which
    // puts the chip back over the control column. It has to be a closed 1 / 2 area.
    assert.match(rule[1], /grid-column:\s*1 \/ 2;/);
    assert.match(rule[1], /grid-row:\s*1 \/ 2;/);
    assert.match(rule[1], /justify-self:\s*end;/);
    assert.match(source, /\.ytkit-feature-card\[data-changed="1"\] > \.ytkit-feature-main \{ padding-inline-end: \d+px; \}/);
});

// ── New since you last looked ──

// Three real settings: one that has been there for years and two that arrived
// in 4.115.0, one of them under a feature that is off.
function newSettingsPanel(storage, act, { version = '4.115.0', lang } = {}) {
    require('../../extension/core/settings-schema.js');
    return buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' },
        { id: 'hideSeekChip', name: 'Hide Seek Chip', group: 'Video Player', type: 'checkbox' },
        { id: 'commentEnhancements', name: 'Comment Enhancements', group: 'Comments', type: 'checkbox' },
        { id: 'commentDraft', name: 'Comment Draft', group: 'Comments', type: 'checkbox', isSubFeature: true, parentId: 'commentEnhancements' }
    ], { hideVideoEndContent: true, hideSeekChip: false, commentEnhancements: false, commentDraft: false }, {
        core: { persistedDomains: require('../../extension/core/persisted-domains.js') },
        storage,
        version,
        deps: { settingsManager: { defaults: { hideVideoEndContent: false, hideSeekChip: false, commentEnhancements: false, commentDraft: false }, save: async () => ({ ok: true }) } },
        act: (doc, runtime) => {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            return act({
                doc,
                runtime,
                button: doc.getElementById('ytkit-search-new'),
                press: (id) => doc.getElementById(id).dispatchEvent({ type: 'click' }),
                shown: () => doc.querySelectorAll('.ytkit-feature-card').filter((card) => !card.hidden)
                    .map((card) => card.dataset.featureId)
            });
        }
    });
}

test('after an update the panel counts the new settings, and looking at them clears the count', () => {
    const storage = { ytkit_settings_seen_version: '4.114.0' };
    newSettingsPanel(storage, ({ button, press, shown, doc }) => {
        assert.equal(button.hidden, false);
        assert.equal(button.textContent, 'New 2');
        assert.equal(button.getAttribute('aria-pressed'), 'false');
        assert.equal(storage.ytkit_settings_seen_version, '4.114.0', 'opening the panel is not looking at them');

        press('ytkit-search-new');
        assert.deepEqual(shown(), ['hideSeekChip', 'commentEnhancements', 'commentDraft'],
            'an option under a feature that is off comes with that feature');
        assert.equal(doc.getElementById('ytkit-search-count').textContent, '2 new');
        assert.equal(button.textContent, 'New', 'the count is gone');
        assert.equal(button.getAttribute('aria-pressed'), 'true');
        assert.equal(storage.ytkit_settings_seen_version, '4.115.0');

        press('ytkit-search-new');
        assert.equal(shown().length, 4, 'pressed again, everything is back');
        assert.equal(button.hidden, false, 'and the list can be opened again on this page');
    });
    newSettingsPanel(storage, ({ button }) => {
        assert.equal(button.hidden, true, 'the next page has nothing new to say');
    });
});

test('a new install sees no new settings, and an older one is measured from its last known version', () => {
    const fresh = {};
    newSettingsPanel(fresh, ({ button }) => assert.equal(button.hidden, true));
    assert.equal(fresh.ytkit_settings_seen_version, '4.115.0', 'the next update has something to count from');

    const older = { ytkit_last_seen_version: '4.110.1' };
    newSettingsPanel(older, ({ button }) => assert.equal(button.textContent, 'New 2'));

    const ahead = { ytkit_settings_seen_version: '4.110.1' };
    newSettingsPanel(ahead, ({ button }) => {
        assert.equal(button.hidden, true, 'settings meant for the next version are not announced early');
    }, { version: '4.114.0' });
});

test('New and Changed take turns, and both narrow a search', async () => {
    const storage = { ytkit_settings_seen_version: '4.114.0' };
    await newSettingsPanel(storage, async ({ doc, runtime, button, press, shown }) => {
        const changed = doc.getElementById('ytkit-search-changed');
        press('ytkit-search-changed');
        assert.deepEqual(shown(), ['hideVideoEndContent']);
        press('ytkit-search-new');
        assert.equal(changed.getAttribute('aria-pressed'), 'false');
        assert.equal(shown().includes('hideVideoEndContent'), false);

        const box = doc.getElementById('ytkit-search');
        box.value = 'hide';
        for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: box });
        await new Promise((resolve) => setTimeout(resolve, 260));
        assert.deepEqual(shown(), ['hideSeekChip'], 'the older "hide" setting stays out while New is on');

        press('ytkit-search-changed');
        assert.equal(button.getAttribute('aria-pressed'), 'false');
        assert.deepEqual(shown(), ['hideVideoEndContent']);

        press('ytkit-search-new');
        button.click = () => press('ytkit-search-new');
        assert.equal(runtime.requestSettingFocus('hideVideoEndContent'), true);
        assert.equal(button.getAttribute('aria-pressed'), 'false', 'a link to an older setting turns the filter off');
        assert.equal(shown().length, 4);
    });
});

// ── What's New for userscript installs ──
// The userscript has no popup, so its "Updated to vX" note sits under the
// panel header. It shares the popup's rule from core/persisted-domains.js.

function buildReleaseNotePanel({ storage, userscript = true, version = '4.97.0', press = 'dismiss', event = { type: 'click' } }) {
    const persistedDomains = require('../../extension/core/persisted-domains.js');
    let note = null;
    let afterDismiss = null;
    let hiddenAfterPress = null;
    let focusedAfterPress = null;
    let builtDoc = null;
    buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' }
    ], {}, {
        core: { persistedDomains },
        storage,
        version,
        userscriptHost: userscript ? { version, manager: 'Tampermonkey 5.3', errors: [] } : null,
        act: (doc) => {
            const found = doc.querySelector('.ytkit-release-note');
            if (!found) return;
            note = {
                text: found.textContent,
                href: found.querySelector('.ytkit-release-note-open')?.href,
                beforeBody: found.parentElement?.children?.indexOf?.(found)
                    < found.parentElement?.children?.indexOf?.(doc.querySelector('.ytkit-body'))
            };
            builtDoc = doc;
            found.querySelector(`.ytkit-release-note-${press}`).dispatchEvent({ ...event });
            afterDismiss = !!doc.querySelector('.ytkit-release-note');
            hiddenAfterPress = found.hidden === true;
            focusedAfterPress = doc.activeElement?.id || null;
        }
    });
    return { note, afterDismiss, hiddenAfterPress, focusedAfterPress, stillThere: () => !!builtDoc?.querySelector('.ytkit-release-note') };
}

test('a userscript update shows the release note once, and dismissing it records the version', () => {
    const storage = { ytkit_last_seen_version: '4.96.0' };
    const { note, afterDismiss, focusedAfterPress } = buildReleaseNotePanel({ storage });
    assert.ok(note, 'the panel must carry the note after an update');
    assert.match(note.text, /Updated to v4\.97\.0 \(from v4\.96\.0\)\. See what changed\./);
    assert.match(note.text, /^Updated to v4/, 'the note says "Updated" once, not "Updated Updated to"');
    assert.equal(note.href, 'https://github.com/SysAdminDoc/Astra-Deck/blob/main/CHANGELOG.md');
    assert.equal(note.beforeBody, true, 'the note sits between the header and the body');
    assert.equal(afterDismiss, false, 'dismissing removes it');
    assert.equal(focusedAfterPress, 'ytkit-search', 'keyboard focus stays in the panel when the button goes');
    assert.equal(storage.ytkit_last_seen_version, '4.97.0');

    const again = buildReleaseNotePanel({ storage });
    assert.equal(again.note, null, 'a dismissed note never comes back for the same version');
});

test('the changelog link stays in the page until its click is done, and a middle-click counts', async () => {
    for (const event of [{ type: 'click' }, { type: 'auxclick', button: 1 }]) {
        const storage = { ytkit_last_seen_version: '4.96.0' };
        const pressed = buildReleaseNotePanel({ storage, press: 'open', event });
        assert.ok(pressed.note, event.type);
        assert.equal(pressed.afterDismiss, true, `${event.type}: removing the link mid-click can cancel the navigation`);
        assert.equal(pressed.hiddenAfterPress, true, `${event.type}: the note is hidden at once`);
        assert.equal(storage.ytkit_last_seen_version, '4.97.0', `${event.type}: the version is recorded`);
        await new Promise((resolve) => setTimeout(resolve, 0));
        assert.equal(pressed.stillThere(), false, `${event.type}: then the note is removed`);
    }

    const storage = { ytkit_last_seen_version: '4.96.0' };
    const rightClick = buildReleaseNotePanel({ storage, press: 'open', event: { type: 'auxclick', button: 2 } });
    assert.equal(rightClick.hiddenAfterPress, false, 'a right-click opens a menu, not the changelog');
    assert.equal(storage.ytkit_last_seen_version, '4.96.0');
});

test('a card note follows its setting when the change comes from outside the panel', () => {
    // The popup, another tab, an import or an undo reach the panel through
    // updateAllToggleStates, never through the panel's own change handler.
    const settings = { hideVideoEndContent: true, floatingLogoOnWatch: true };
    const seen = [];
    buildRealPanel([
        { id: 'hideVideoEndContent', name: 'Hide Video End Content', group: 'Video Player', type: 'checkbox' }
    ], settings, {
        act: (doc, runtime) => {
            const note = doc.createElement('p');
            note.dataset.followsSetting = 'floatingLogoOnWatch';
            doc.querySelector('.ytkit-feature-card').appendChild(note);
            settings.floatingLogoOnWatch = false;
            runtime.updateAllToggleStates();
            seen.push(note.hidden);
            settings.floatingLogoOnWatch = true;
            runtime.updateAllToggleStates();
            seen.push(note.hidden);
        }
    });
    assert.deepEqual(seen, [true, false]);
});

test('a userscript install with no last-seen version stamps it silently', () => {
    const storage = {};
    const { note } = buildReleaseNotePanel({ storage });
    assert.equal(note, null, 'a first sight is not an update');
    assert.equal(storage.ytkit_last_seen_version, '4.97.0');
});

test('the extension leaves the release note to its popup', () => {
    const storage = { ytkit_last_seen_version: '4.96.0' };
    const { note } = buildReleaseNotePanel({ storage, userscript: false });
    assert.equal(note, null);
    assert.equal(storage.ytkit_last_seen_version, '4.96.0', 'the popup owns this key in the extension');
});

test('a long hidden list renders newest first, a page at a time', () => {
    // The hidden list holds up to 50,000 ids and each row is a thumbnail
    // card; the pane built every one of them on open.
    const hidden = Array.from({ length: 130 }, (_, index) => ('hid' + String(index).padStart(8, '0')));
    const storage = { 'ytkit-hidden-videos': hidden.slice(), 'ytkit-video-hider-allowed-videos': [] };
    const pages = [];
    let moreLeftAtEnd = null;
    buildRealPanel([
        { id: 'hideVideosFromHome', name: 'Video Hider', group: 'Playlists', type: 'checkbox', init() {}, destroy() {} }
    ], { hideVideosFromHome: false }, {
        storage,
        storageKeys: { hiddenVideos: 'ytkit-hidden-videos', allowedVideos: 'ytkit-video-hider-allowed-videos' },
        act(doc) {
            const shownIds = () => [...doc.querySelectorAll('.ytkit-vh-card--video .ytkit-vh-item-title--code')]
                .map((node) => node.textContent);
            const more = () => doc.querySelector('.ytkit-vh-more-btn');
            pages.push(shownIds());
            more()?.onclick();
            pages.push(shownIds());
            more()?.onclick();
            pages.push(shownIds());
            moreLeftAtEnd = !!more();
        }
    });
    assert.equal(pages[0].length, 60, 'the first page is 60 cards');
    assert.equal(pages[0][0], hidden[129], 'the newest hide comes first');
    assert.equal(pages[1].length, 120);
    assert.deepEqual(pages[2], hidden.slice().reverse(), 'Show More reaches every entry, newest to oldest');
    assert.equal(moreLeftAtEnd, false, 'the button goes once everything is shown');
});

test('an import and its Undo hand every imported list to the page, marked-watched included', async () => {
    // The import's own storage echoes are skipped, so a list left out of the
    // reload stayed stale in the tab and the next mark or unmark saved the
    // old copy over the imported one.
    const keys = {
        settings: 'k-settings', hiddenVideos: 'k-hidden', allowedVideos: 'k-allowed',
        markedWatchedVideos: 'k-watched', blockedChannels: 'k-blocked', allowedChannels: 'k-allowed-channels',
        importedFilterRules: 'k-rules', bookmarks: 'k-bookmarks'
    };
    const store = { 'k-watched': ['aaaaaaaaaaa'] };
    const pushed = [];
    const toasts = [];
    await buildRealPanel([], {}, {
        storageKeys: keys,
        deps: {
            StorageManager: { get: (key, fallback) => (key in store ? store[key] : fallback), set() {}, setSync: async () => ({ ok: true }) },
            settingsManager: {
                defaults: {},
                save: async () => ({ ok: true }),
                importAllSettingsDetailed: async () => {
                    store['k-watched'] = ['bbbbbbbbbbb', 'ccccccccccc'];
                    return { ok: true, message: 'Imported' };
                },
                undoLastSettingsImport: async () => {
                    store['k-watched'] = ['aaaaaaaaaaa'];
                    return { ok: true, message: 'Import undone' };
                }
            },
            handleFileImport: (callback) => callback('{}'),
            handleExternalStorageChanges: (changes, source, options) => pushed.push({ changes, source, force: options?.forceApplyLocal === true }),
            showToast: (message, _color, options) => toasts.push({ message, undo: options?.action?.onClick || null })
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            const importButton = doc.getElementById('ytkit-import');
            assert.ok(importButton, 'the panel has an Import button');
            for (const handler of doc.listeners.get('click') || []) handler({ target: importButton, preventDefault() {}, stopPropagation() {} });
            await new Promise((resolve) => setImmediate(resolve));

            assert.equal(pushed.length, 1, 'the import reloads the page once');
            assert.equal(pushed[0].source, 'import');
            assert.equal(pushed[0].force, true);
            assert.deepEqual(Object.keys(pushed[0].changes).sort(), Object.values(keys).sort(),
                'every list an import can rewrite is reloaded');
            assert.deepEqual(pushed[0].changes['k-watched'].newValue, ['bbbbbbbbbbb', 'ccccccccccc']);

            await toasts.at(-1).undo();
            assert.equal(pushed.length, 2);
            assert.equal(pushed[1].source, 'import-undo');
            assert.deepEqual(pushed[1].changes['k-watched'].newValue, ['aaaaaaaaaaa'], 'Undo puts the old list back in the tab too');
        }
    });
});

test('an import that restores watch time hands it to the page, and one that doesn\'t leaves it be', async () => {
    const keys = { settings: 'k-settings', watchTime: 'k-time' };
    const store = { 'k-time': { days: {}, total: 60 } };
    const pushed = [];
    let carriesWatchTime = true;
    await buildRealPanel([], {}, {
        storageKeys: keys,
        deps: {
            StorageManager: { get: (key, fallback) => (key in store ? store[key] : fallback), set() {}, setSync: async () => ({ ok: true }) },
            settingsManager: {
                defaults: {},
                save: async () => ({ ok: true }),
                importAllSettingsDetailed: async () => {
                    if (carriesWatchTime) store['k-time'] = { days: {}, total: 3600 };
                    // The tracker saving mid-import is not the import's doing.
                    else store['k-time'] = { days: {}, total: 3605 };
                    return { ok: true, message: 'Imported', replacedKeys: carriesWatchTime ? ['k-time'] : [] };
                }
            },
            handleFileImport: (callback) => callback('{}'),
            handleExternalStorageChanges: (changes, source) => pushed.push({ changes, source }),
            showToast() {}
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            const importButton = doc.getElementById('ytkit-import');
            const click = () => {
                for (const handler of doc.listeners.get('click') || []) handler({ target: importButton, preventDefault() {}, stopPropagation() {} });
            };
            click();
            await new Promise((resolve) => setImmediate(resolve));
            assert.equal(pushed[0].changes['k-time']?.newValue?.total, 3600,
                'the tracker drops its cached ledger instead of saving it back');
            carriesWatchTime = false;
            click();
            await new Promise((resolve) => setImmediate(resolve));
            assert.equal('k-time' in pushed[1].changes, false, 'an import without watch time keeps this tab\'s unsaved seconds');
        }
    });
});

test('Watch Time Tracker shows its totals in its own card, live, with a reset that can be undone', async (t) => {
    const settings = { watchTimeTracker: true };
    let counted = { today: 60, week: 600, total: 6000 };
    const tracker = {
        id: 'watchTimeTracker', name: 'Watch Time Tracker', group: 'Watch Page', type: 'checkbox',
        totals: () => counted,
        _formatDuration: (seconds) => `${seconds / 60}m`,
        async reset() {
            const before = counted;
            counted = { today: 0, week: 0, total: 0 };
            this._onTotals();
            return () => { counted = before; this._onTotals(); };
        }
    };
    const toasts = [];
    const element = globalThis.Element;
    globalThis.Element = class { static [Symbol.hasInstance](value) { return !!value?.tagName; } };
    t.after(() => { if (element === undefined) delete globalThis.Element; else globalThis.Element = element; });
    await buildRealPanel([tracker], settings, {
        deps: { showToast: (text, _color, options) => toasts.push({ text, options }) },
        async act(doc, runtime) {
            const box = doc.querySelectorAll('.ytkit-feature-custom').find((node) => node.dataset.followsSetting === 'watchTimeTracker');
            const shown = () => box.querySelectorAll('strong').map((node) => node.textContent);
            assert.deepEqual(shown(), ['1m', '10m', '100m']);
            assert.deepEqual(box.querySelectorAll('span').map((node) => node.textContent), ['Today', 'Last 7 days', 'All time']);

            counted = { today: 120, week: 660, total: 6060 };
            tracker._onTotals();
            assert.deepEqual(shown(), ['2m', '11m', '101m'], 'a tick moves the open card');

            await box.querySelectorAll('button').find((node) => node.textContent === 'Reset totals').onclick();
            assert.deepEqual(shown(), ['0m', '0m', '0m']);
            assert.equal(toasts.at(-1).text, 'Watch time reset');
            toasts.at(-1).options.action.onClick();
            assert.deepEqual(shown(), ['2m', '11m', '101m']);

            settings.watchTimeTracker = false;
            runtime.updateAllToggleStates();
            assert.equal(box.hidden, true);
        }
    });
});

test('Hide Videos You Pass Over shows its counts in its own card and clears them with an undo', async (t) => {
    const settings = { hideVideosPassedOver: true, hideVideosPassedOverVisits: 5 };
    let stored = { aaaaaaaaaaa: [7, 1], bbbbbbbbbbb: [5, 1], ccccccccccc: [4, 1] };
    const kept = stored;
    let saves = true;
    let refilters = 0;
    const toasts = [];
    const element = globalThis.Element;
    const loaded = globalThis.YTKitFeatures;
    globalThis.Element = class { static [Symbol.hasInstance](value) { return !!value?.tagName; } };
    globalThis.YTKitFeatures = { ...loaded, passedOver: { current: { refilter: () => { refilters += 1; } } } };
    t.after(() => {
        if (element === undefined) delete globalThis.Element; else globalThis.Element = element;
        if (loaded === undefined) delete globalThis.YTKitFeatures; else globalThis.YTKitFeatures = loaded;
    });
    const row = { id: 'hideVideosPassedOver', name: 'Hide Videos You Pass Over', group: 'Content', type: 'checkbox' };
    await buildRealPanel([row], settings, {
        deps: {
            showToast: (text, _color, options) => toasts.push({ text, options }),
            storageReadJSON: (key, fallback) => (key === 'ytkit-passed-over' ? stored : fallback),
            storageWrite: async (key, value) => {
                if (key === 'ytkit-passed-over' && saves) stored = value;
                return { ok: saves };
            }
        },
        async act(doc, runtime) {
            const box = doc.querySelectorAll('.ytkit-feature-custom')[0];
            const shown = () => box.querySelectorAll('strong').map((node) => node.textContent);
            const clear = box.querySelectorAll('button').find((node) => node.textContent === 'Forget counts');
            assert.deepEqual(shown(), ['3', '2']);

            settings.hideVideosPassedOverVisits = 4;
            runtime.updateAllToggleStates();
            assert.deepEqual(shown(), ['3', '3'], 'the slider moves the second number');

            settings.hideVideosPassedOver = false;
            runtime.updateAllToggleStates();
            assert.equal(box.hidden, false, 'counts left behind can still be cleared');
            assert.deepEqual(shown(), ['3', '0'], 'nothing is kept off Home while it is off');

            saves = false;
            await clear.onclick();
            assert.deepEqual(shown(), ['3', '0']);
            assert.match(toasts.at(-1).text, /wasn't saved/);
            saves = true;

            await clear.onclick();
            assert.deepEqual(stored, {});
            assert.equal(box.hidden, true);
            assert.equal(toasts.at(-1).text, 'Counts cleared');
            assert.ok(refilters > 0, 'the open feed shows those videos again');

            settings.hideVideosPassedOver = true;
            await toasts.at(-1).options.action.onClick();
            assert.equal(stored === kept, true);
            assert.deepEqual(shown(), ['3', '3']);
            assert.equal(clear.disabled, false);
        }
    });
});

test('Settings Profiles draws its picker in its own card and keeps a refused name in the box', async (t) => {
    const settings = { settingsProfiles: true };
    const saved = new Map();
    const calls = [];
    let active = 'default';
    let pair = ['Music', 'Work'];
    const profiles = {
        id: 'settingsProfiles', name: 'Settings Profiles', group: 'Advanced', type: 'checkbox',
        names: () => [...saved.keys()].sort(),
        _activeName: () => active,
        isChanged: () => settings.touched === true,
        nameProblem: (name, renaming) => (/[<>]/.test(name) ? 'invalid' : renaming !== null && saved.has(name) && name !== renaming ? 'taken' : null),
        switchPair: () => pair,
        setSwitchSide: async (index, name) => { calls.push(['side', index, name]); pair = [name, pair[0]]; return true; },
        save: async (name) => { calls.push(['save', name]); saved.set(name, 1); active = name; return true; },
        load: async (name) => { calls.push(['load', name]); active = name; return true; },
        rename: async (from, to) => { calls.push(['rename', from, to]); saved.delete(from); saved.set(to, 1); active = to; return true; },
        delete: async (name) => { calls.push(['delete', name]); saved.delete(name); active = 'default'; return true; }
    };
    const element = globalThis.Element;
    globalThis.Element = class { static [Symbol.hasInstance](value) { return !!value?.tagName; } };
    t.after(() => { if (element === undefined) delete globalThis.Element; else globalThis.Element = element; });
    await buildRealPanel([profiles], settings, {
        async act(doc, runtime) {
            const box = doc.querySelector('.ytkit-profiles');
            assert.ok(box, 'the card holds the controls its description names');
            const [form] = box.querySelectorAll('form');
            const [input] = box.querySelectorAll('input');
            input.select = () => {};
            const [select] = box.querySelectorAll('select');
            const hint = box.querySelector('.ytkit-profiles__hint');
            const status = box.querySelector('.ytkit-profiles__status');
            const press = (label) => {
                const button = box.querySelectorAll('button').find((node) => node.textContent === label && node.type === 'button');
                return button.onclick();
            };
            const submit = async (value) => {
                input.value = value;
                for (const handler of form.listeners.get('submit')) await handler({ preventDefault() {} });
            };

            assert.match(status.textContent, /No profiles yet/);
            await submit('a<b');
            assert.equal(calls.length, 0);
            assert.equal(input.value, 'a<b');
            assert.equal(hint.hidden, false);
            assert.match(hint.textContent, /64 characters/);

            await submit('Work');
            await submit('Music');
            assert.equal(input.value, '');
            assert.equal(hint.hidden, true);
            assert.deepEqual(select.children.map((option) => option.value), ['Music', 'Work']);
            assert.equal(status.textContent, 'Using Music.');

            select.value = 'Work';
            await press('Apply');
            assert.deepEqual(calls.at(-1), ['load', 'Work']);
            assert.equal(status.textContent, 'Using Work.');

            // A switch flipped elsewhere in the panel reaches the picker.
            settings.touched = true;
            runtime.updateAllToggleStates();
            assert.equal(status.textContent, 'Using Work, with changes not saved to it.');
            settings.touched = false;

            // Which two the top bar switch shows is only a question from
            // three profiles up, and only while the switch is on.
            const [, first, second] = box.querySelectorAll('select');
            const row = first.parentElement;
            settings.profileSwitchButton = true;
            runtime.updateAllToggleStates();
            assert.equal(row.hidden, true);
            saved.set('Bedtime', 1);
            runtime.updateAllToggleStates();
            assert.equal(row.hidden, false);
            assert.deepEqual([first.value, second.value], ['Music', 'Work']);
            second.value = 'Bedtime';
            for (const handler of second.listeners.get('change')) await handler();
            assert.deepEqual(calls.at(-1), ['side', 1, 'Bedtime']);
            assert.deepEqual([first.value, second.value], ['Bedtime', 'Music']);
            settings.profileSwitchButton = false;
            runtime.updateAllToggleStates();
            assert.equal(row.hidden, true);
            saved.delete('Bedtime');
            runtime.updateAllToggleStates();

            press('Rename');
            await submit('Music');
            assert.match(hint.textContent, /already have a profile/);
            // Escape backs out of the rename. Unclaimed, the browser would
            // take the same key as "close the panel".
            const cancel = box.querySelectorAll('button').find((node) => node.textContent === 'Cancel');
            cancel.click = () => cancel.onclick();
            const claimed = [];
            const escape = () => input.dispatchEvent({
                type: 'keydown', key: 'Escape',
                preventDefault: () => claimed.push('default'), stopPropagation: () => claimed.push('spread')
            });
            escape();
            assert.deepEqual(claimed.sort(), ['default', 'spread']);
            assert.equal(input.value, '');
            escape();
            assert.equal(claimed.length, 2, 'with nothing to back out of, the key is the panel\'s');

            press('Rename');
            await submit('Desk');
            assert.deepEqual(calls.at(-1), ['rename', 'Work', 'Desk']);
            await press('Delete');
            assert.deepEqual(calls.at(-1), ['delete', 'Desk']);
            assert.deepEqual(select.children.map((option) => option.value), ['Music']);

            settings.settingsProfiles = false;
            runtime.updateAllToggleStates();
            assert.equal(box.hidden, true, 'turning the setting off puts the controls away');
        }
    });
});

test('a preset names every setting it flips on its own card', async (t) => {
    const schema = require('../../extension/core/settings-schema.js');
    const element = globalThis.Element;
    globalThis.Element = class { static [Symbol.hasInstance](value) { return !!value?.tagName; } };
    t.after(() => { if (element === undefined) delete globalThis.Element; else globalThis.Element = element; });
    const cards = [
        { id: 'presetFocus', name: 'Focus Preset', group: 'Advanced', type: 'checkbox', _RECIPE: schema.PRESET_RECIPES.presetFocus },
        { id: 'abLoop', name: 'A-B Loop', group: 'Advanced', type: 'checkbox' }
    ];
    await buildRealPanel(cards, { presetFocus: false, abLoop: false }, {
        act(doc) {
            const lists = doc.querySelectorAll('.ytkit-preset-changes');
            assert.equal(lists.length, 1, 'only a preset has one');
            assert.equal(lists[0].querySelector('summary').textContent, 'What it changes (12)');
            for (const key of Object.keys(schema.PRESET_RECIPES.presetFocus)) {
                assert.ok(lists[0].textContent.includes(schema.settingDisplayLabel(key, (_key, fallback) => fallback)), key);
            }
        }
    });
});

// Results stay in their categories, so with many of them the likeliest five
// are named above the list and take you there.
test('a text box refuses what its setting would ignore, says why, and puts the last good text back', async () => {
    require('../../extension/core/settings-schema');
    const { createPolicyProfile } = require('../../extension/core/policy-profile');
    const words = (text) => text.split(',').map((part) => part.trim()).filter(Boolean);
    const feature = {
        id: 'spokenIn', name: 'Spoken In', description: '', group: 'Comments', type: 'textarea',
        settingKey: 'commentLanguageAllowlist', textFormat: 'Use codes like en.',
        unusableEntries: (text) => words(text).filter((word) => word.length !== 2)
    };
    const settings = { commentLanguageAllowlist: 'en, old' };
    const saves = [];
    await buildRealPanel([feature], settings, {
        core: { createPolicyProfile },
        deps: { settingsManager: { defaults: {}, save: async (next) => { saves.push(next.commentLanguageAllowlist); return { ok: true }; } } },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            doc.dispatchEvent = () => true;
            const box = doc.getElementById('ytkit-input-spokenIn');
            const hint = doc.getElementById('ytkit-input-hint-spokenIn');
            assert.equal(box.getAttribute('aria-describedby'), hint.id);
            const type = (value) => {
                box.value = value;
                for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: box });
            };
            const wait = () => new Promise((resolve) => setTimeout(resolve, 760));

            type('en, old, es');
            assert.equal(settings.commentLanguageAllowlist, 'en, old, es', 'a bad entry saved long ago doesn\'t block a new good one');

            type('en, es, spanish');
            assert.equal(settings.commentLanguageAllowlist, 'en, old, es', 'the bad text isn\'t saved');
            assert.equal(hint.hidden, true, 'not called wrong in the middle of a word');
            await wait();
            assert.equal(box.getAttribute('aria-invalid'), 'true');
            assert.equal(hint.textContent, '“spanish” won\'t work here. Use codes like en.');
            assert.equal(hint.getAttribute('role'), 'alert');

            type('en, es');
            assert.equal(settings.commentLanguageAllowlist, 'en, es');
            assert.deepEqual([box.getAttribute('aria-invalid'), hint.hidden], [null, true]);

            for (const text of ['en, es, ', 'en, es, sp', 'en, es, spa']) type(text);
            assert.equal(settings.commentLanguageAllowlist, 'en, es, sp', 'half an entry can pass on the way');
            // Another tab or window takes the page's focus and leaves the box's.
            box.focus();
            box.dispatchEvent({ type: 'blur' });
            assert.equal(box.value, 'en, es, spa', 'looking something up elsewhere keeps the half-typed entry');
            doc.activeElement = null;
            box.dispatchEvent({ type: 'blur' });
            assert.equal(box.value, 'en, es, ', 'leaving goes back to before that entry was begun');
            assert.equal(settings.commentLanguageAllowlist, 'en, es, ');
            assert.deepEqual([box.getAttribute('aria-invalid'), hint.hidden, hint.textContent],
                [null, false, '“spa” wasn\'t saved. Use codes like en.']);
            await wait();
            assert.equal(box.getAttribute('aria-invalid'), null, 'the pending mark went with the bad text');

            // The schema's own format counts too, with no help from the feature.
            feature.unusableEntries = undefined;
            type('en; es');
            box.dispatchEvent({ type: 'blur' });
            assert.deepEqual([box.value, settings.commentLanguageAllowlist], ['en, es, ', 'en, es, ']);
            assert.ok(saves.every((value) => !/spa|;/.test(value)));

            // Changing a finished line: the line as it was comes back, with the
            // lines added before it.
            feature.unusableEntries = (text) => text.split('\n').filter((line) => line.includes('!'));
            for (const text of ['en', 'en\n', 'en\nes', 'en\nes\nfr', 'en\nes!\nfr']) type(text);
            box.dispatchEvent({ type: 'blur' });
            assert.equal(box.value, 'en\nes\nfr');
        }
    });
});

// Settings only the popup could change, each now under the feature that reads it.
const POPUP_ONLY_ROWS = {
    qualityDefaultNormal: 'qualityProfileMatrix',
    qualityDefaultTheater: 'qualityProfileMatrix',
    qualityDefaultFullscreen: 'qualityProfileMatrix',
    qualityDefaultBackground: 'qualityProfileMatrix',
    qualityDefaultEmbed: 'qualityProfileMatrix',
    dwBreakIntervalMin: 'digitalWellbeing',
    dwDailyCapMin: 'digitalWellbeing',
    wheelSeekStepSec: 'wheelSeek',
    alternativeFrontendInstance: 'openInAlternativeFrontend',
    autoSubtitleLang: 'autoSubtitles',
    channelLandingTab: 'redirectToVideosTab',
    openThumbnailButton: 'downloadThumbnail',
    subscriptionAiTags: 'subscriptionGroups'
};

function popupOnlyRows(globals = {}) {
    const { loadFeature, loadDeclarations } = require('../helpers/monolith');
    const { qualityProfileChoices } = loadDeclarations(['qualityProfileChoices'], { t: (_key, fallback) => fallback });
    return Object.keys(POPUP_ONLY_ROWS).map((id) => loadFeature(id, { qualityProfileChoices, getFeatureById: () => null, ...globals }));
}

test('each setting that was popup only has its row, control and limits under its feature', async () => {
    const { findSettingEntry } = require('../../extension/core/settings-schema');
    const { createPolicyProfile } = require('../../extension/core/policy-profile');
    const messages = require('../../extension/_locales/en/messages.json');
    const rows = popupOnlyRows();
    const parents = [...new Set(Object.values(POPUP_ONLY_ROWS))]
        .map((id) => ({ id, name: id, description: '', group: rows.find((row) => row.parentId === id).group, type: 'checkbox' }));
    const settings = { ...require('../../extension/default-settings.json') };
    for (const { id } of parents) settings[id] = true;
    const defaults = { ...settings };
    const placed = await buildRealPanel([...parents, ...rows], settings, {
        core: { createPolicyProfile },
        deps: {
            _i18n: { overrideLocale: 'de' },
            getFeatureDescription: (feature) => feature?.description || '',
            settingsManager: { defaults, save: async () => ({ ok: true }) }
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            doc.dispatchEvent = () => true;
            const card = (id) => doc.querySelectorAll('.ytkit-feature-card').find((node) => node.dataset.featureId === id);
            for (const row of rows) {
                const entry = findSettingEntry(row.id);
                assert.equal(row.name, messages[`feature_${row.id}_name`].message, row.id);
                assert.equal(row.description, messages[`feature_${row.id}_desc`].message, row.id);
                if (entry.enum) {
                    const select = card(row.id).querySelector('.ytkit-select');
                    assert.deepEqual(select.children.map((option) => option.value).sort(), [...entry.enum].sort(), row.id);
                } else if (entry.type === 'number') {
                    const slider = card(row.id).querySelector('.ytkit-range');
                    assert.ok(slider.min >= entry.min && slider.max <= entry.max, `${row.id} stays inside what the setting takes`);
                    assert.ok(slider.value >= slider.min && slider.value <= slider.max);
                    assert.equal((slider.value - slider.min) % slider.step, 0, `${row.id} can be put back on its default`);
                } else if (entry.type === 'boolean') {
                    assert.ok(card(row.id).querySelector('.ytkit-feature-cb'), row.id);
                } else {
                    const box = card(row.id).querySelector('.ytkit-input');
                    assert.equal(box.value, entry.defaultValue);
                    assert.equal(box.maxLength, entry.maxLength);
                }
            }

            const type = (id, value) => {
                const box = doc.getElementById(`ytkit-input-${id}`);
                box.value = value;
                for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: box });
                return box;
            };
            const leave = (box) => {
                doc.activeElement = null;
                box.dispatchEvent({ type: 'blur' });
                return doc.getElementById(box.getAttribute('aria-describedby')).textContent;
            };
            type('autoSubtitleLang', 'es, pt-BR');
            assert.equal(settings.autoSubtitleLang, 'es, pt-BR');
            assert.equal(leave(type('autoSubtitleLang', 'es, pt-BR, my language')),
                '“my language” wasn\'t saved. Use language codes like en, es or pt-BR.');
            assert.equal(settings.autoSubtitleLang, 'es, pt-BR');
            assert.equal(leave(type('alternativeFrontendInstance', 'https://invidious.example')), '');
            for (const bad of ['http://invidious.example', 'javascript:alert(1)', 'https://a.example\nhttps://b.example']) {
                assert.match(leave(type('alternativeFrontendInstance', bad)), /wasn't saved\. Use one full address/);
                assert.equal(settings.alternativeFrontendInstance, 'https://invidious.example');
            }
            // A stray space or line break comes along with a paste or an Enter.
            for (const pasted of [' https://a.example', 'https://b.example ', 'https://c.example\n']) {
                const box = type('alternativeFrontendInstance', pasted);
                assert.equal(settings.alternativeFrontendInstance, pasted.trim());
                assert.deepEqual([leave(box), box.value], ['', pasted.trim()]);
            }
            // Leaving after a comma or an Enter keeps the languages already typed.
            for (const typed of ['es,', 'es, ', 'es\n', 'es, fr,']) {
                settings.autoSubtitleLang = 'en';
                const box = type('autoSubtitleLang', typed);
                assert.equal(leave(box), '', JSON.stringify(typed));
                assert.equal(settings.autoSubtitleLang, typed.replace(/[,\s]+$/, ''));
            }

            const search = async (value) => {
                const box = doc.getElementById('ytkit-search');
                box.value = value;
                for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: box });
                await new Promise((resolve) => setTimeout(resolve, 260));
                return doc.querySelectorAll('.ytkit-feature-card').filter((node) => !node.hidden).map((node) => node.dataset.featureId);
            };
            for (const row of rows) assert.ok((await search(row.name)).includes(row.id), `"${row.name}" finds its row`);
        }
    });
    for (const [id, parent] of Object.entries(POPUP_ONLY_ROWS)) {
        assert.equal(placed[id]?.length, 1, id);
        assert.equal(placed[id][0].under, parent, id);
    }
});

// A browser holds a slider between its ends, and the popup can save more.
function clampSlider(slider) {
    let shown = slider.value;
    const set = (next) => { shown = String(Math.min(Number(slider.max), Math.max(Number(slider.min), Number(next)))); };
    Object.defineProperty(slider, 'value', { configurable: true, get: () => shown, set });
    set(shown);
}

test('undoing a reset brings back a number past the end of its slider, and says it', async () => {
    const saved = { dwBreakIntervalMin: 300, dwDailyCapMin: 1000 };
    const rows = popupOnlyRows().filter((row) => row.id in saved);
    const parent = { id: 'digitalWellbeing', name: 'Digital Wellbeing', description: '', group: rows[0].group, type: 'checkbox' };
    const defaults = { ...require('../../extension/default-settings.json'), digitalWellbeing: true };
    const settings = { ...defaults, ...saved };
    const toasts = [];
    await buildRealPanel([parent, ...rows], settings, {
        deps: {
            settingsManager: { defaults, save: async () => ({ ok: true }) },
            showToast: (_message, _color, options) => toasts.push(options)
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            const card = (id) => doc.querySelectorAll('.ytkit-feature-card').find((node) => node.dataset.featureId === id);
            const label = (id) => card(id).querySelector('.ytkit-range-value').textContent;
            const row = (id) => rows.find((entry) => entry.id === id);
            const states = () => Object.keys(saved).map((id) => [settings[id], label(id)]);
            const want = (values) => Object.keys(saved).map((id) => [values[id], row(id).formatValue(values[id])]);
            for (const id of Object.keys(saved)) {
                const slider = card(id).querySelector('.ytkit-range');
                clampSlider(slider);
                slider.dispatchEvent = (event) => {
                    slider.oninput?.(event);
                    for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: slider });
                    return true;
                };
            }

            for (const id of Object.keys(saved)) {
                const chip = card(id).querySelector('.ytkit-card-reset');
                for (const handler of doc.getElementById('ytkit-settings-panel').listeners.get('click')) {
                    handler({ type: 'click', target: chip, preventDefault() {}, stopPropagation() {} });
                }
                assert.equal(settings[id], defaults[id], id);
                await new Promise((resolve) => setTimeout(resolve));
                toasts.at(-1).action.onClick();
            }
            assert.deepEqual(states(), want(saved), 'one setting');

            card('dwDailyCapMin').closest('.ytkit-pane').querySelector('.ytkit-reset-group-btn').onclick();
            assert.deepEqual(states(), want(defaults));
            await toasts.at(-1).action.onClick();
            assert.deepEqual(states(), want(saved), 'a whole category');
        }
    });
});

// A real dropdown holds only values it has an entry for, and goes blank on others.
function realSelect(select) {
    let shown = String(select.children.find((option) => option.selected)?.value ?? select.value ?? '');
    const has = (value) => select.children.some((option) => option.value === value);
    Object.defineProperty(select, 'value', {
        configurable: true, get: () => (has(shown) ? shown : ''), set: (next) => { shown = String(next); if (!has(shown)) shown = '\0'; }
    });
    Object.defineProperty(select, 'options', { configurable: true, get: () => select.children });
    Object.defineProperty(select, 'selectedIndex', {
        configurable: true, get: () => select.children.findIndex((option) => option.value === shown)
    });
}

test('undoing a reset brings back a dropdown value that is not in its list', async () => {
    const { loadFeature, loadDeclarations } = require('../helpers/monolith');
    const { normalizeSelectOptions } = loadDeclarations(['normalizeSelectOptions'], {});
    const speed = loadFeature('persistentSpeed');
    const perRow = loadFeature('videosPerRow');
    for (const feature of [speed, perRow]) { feature.init = () => {}; feature.destroy = () => {}; }
    const saved = { persistentSpeed: true, persistentSpeedValue: 1.35, videosPerRow: 2 };
    const defaults = { ...require('../../extension/default-settings.json') };
    const settings = { ...defaults, ...saved };
    const toasts = [];
    await buildRealPanel([speed, perRow], settings, {
        deps: {
            normalizeSelectOptions,
            settingsManager: { defaults, save: async () => ({ ok: true }) },
            showToast: (_message, _color, options) => toasts.push(options)
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            const card = (id) => doc.querySelectorAll('.ytkit-feature-card').find((node) => node.dataset.featureId === id);
            for (const [id, key] of [['persistentSpeed', 'persistentSpeedValue'], ['videosPerRow', 'videosPerRow']]) {
                const select = card(id).querySelector('.ytkit-select');
                realSelect(select);
                select.dispatchEvent = (event) => {
                    for (const handler of doc.listeners.get('input')) handler({ type: event.type, target: select });
                    return true;
                };
                runtime.showSelectValue(select, saved[key]);
                assert.equal(select.value, String(saved[key]), `${key} shows what is saved`);

                const chip = card(id).querySelector('.ytkit-card-reset');
                for (const handler of doc.getElementById('ytkit-settings-panel').listeners.get('click')) {
                    handler({ type: 'click', target: chip, preventDefault() {}, stopPropagation() {} });
                }
                assert.equal(settings[key], defaults[key], key);
                await new Promise((resolve) => setTimeout(resolve));
                // A panel opened after the reset has no entry for the old value.
                const own = select.children.findIndex((option) => option.value === String(saved[key]));
                select.children.splice(own, 1);
                toasts.at(-1).action.onClick();
                assert.strictEqual(settings[key], saved[key], `${key} comes back as the number it was`);
                assert.equal(select.value, String(saved[key]));
                const entries = select.children.length;
                runtime.showSelectValue(select, saved[key]);
                assert.equal(select.children.length, entries, 'the extra entry is added once');
            }
        }
    });
});

// These dropdowns ran with their own on/off setting off, and had no choice for off.
test('a dropdown with its own on/off setting shows Off, and picking a value switches it on', async () => {
    const { loadFeature, loadDeclarations } = require('../helpers/monolith');
    const { normalizeSelectOptions } = loadDeclarations(['normalizeSelectOptions'], {});
    const ran = [];
    const rows = ['hideWatchedVideos', 'persistentSpeed'].map((id) => {
        const feature = loadFeature(id);
        feature.init = () => ran.push(`+${id}`);
        feature.destroy = () => ran.push(`-${id}`);
        return feature;
    });
    const defaults = { ...require('../../extension/default-settings.json') };
    const settings = { ...defaults };
    const toasts = [];
    await buildRealPanel(rows, settings, {
        deps: {
            normalizeSelectOptions,
            settingsManager: { defaults, save: async () => ({ ok: true }) },
            initFeatureLifecycle: (feature) => feature.init(),
            destroyFeatureLifecycle: (feature) => feature.destroy(),
            showToast: (_message, _color, options) => toasts.push(options)
        },
        async act(doc, runtime) {
            runtime.attachUIEventListeners();
            doc.body.classList.add(PANEL_OPEN_CLASS);
            const card = (id) => doc.querySelectorAll('.ytkit-feature-card').find((node) => node.dataset.featureId === id);
            const select = (id) => card(id).querySelector('.ytkit-select');
            for (const { id } of rows) {
                realSelect(select(id));
                select(id).dispatchEvent = (event) => {
                    for (const handler of doc.listeners.get('input')) handler({ type: event.type, target: select(id) });
                    return true;
                };
            }
            const pick = (id, value) => {
                ran.length = 0;
                select(id).value = value;
                select(id).dispatchEvent({ type: 'input' });
            };
            const mark = (id) => { runtime.updateAllToggleStates(); return card(id).dataset.changed; };

            assert.equal(select('hideWatchedVideos').value, 'off', 'a fresh install');
            assert.equal(select('persistentSpeed').value, '1');
            assert.equal(mark('hideWatchedVideos'), '');

            pick('hideWatchedVideos', 'hide');
            assert.equal(settings.hideWatchedVideos, true);
            assert.equal(settings.hideWatchedMode, 'hide');
            assert.deepEqual(ran, ['-hideWatchedVideos', '+hideWatchedVideos']);
            assert.equal(mark('hideWatchedVideos'), '1');

            pick('hideWatchedVideos', 'off');
            assert.equal(settings.hideWatchedVideos, false);
            assert.equal(settings.hideWatchedMode, 'hide', 'kept for the next time it is switched on');
            assert.deepEqual(ran, ['-hideWatchedVideos']);
            assert.equal(mark('hideWatchedVideos'), '');

            pick('persistentSpeed', '1.5');
            assert.equal(settings.persistentSpeed, true);
            assert.strictEqual(settings.persistentSpeedValue, 1.5);
            pick('persistentSpeed', '1');
            assert.equal(settings.persistentSpeed, false, '1x is this row\'s off');

            // The single reset, the group reset and both of their undos.
            pick('hideWatchedVideos', 'hide');
            const chip = card('hideWatchedVideos').querySelector('.ytkit-card-reset');
            for (const handler of doc.getElementById('ytkit-settings-panel').listeners.get('click')) {
                handler({ type: 'click', target: chip, preventDefault() {}, stopPropagation() {} });
            }
            await new Promise((resolve) => setTimeout(resolve));
            assert.deepEqual([settings.hideWatchedVideos, settings.hideWatchedMode], [false, 'dim']);
            assert.equal(select('hideWatchedVideos').value, 'off');
            toasts.at(-1).action.onClick();
            assert.deepEqual([settings.hideWatchedVideos, settings.hideWatchedMode], [true, 'hide']);

            ran.length = 0;
            card('hideWatchedVideos').closest('.ytkit-pane').querySelector('.ytkit-reset-group-btn').onclick();
            assert.deepEqual([settings.hideWatchedVideos, settings.hideWatchedMode], [false, 'dim']);
            assert.equal(select('hideWatchedVideos').value, 'off');
            assert.ok(!ran.includes('+hideWatchedVideos'), 'a reset to off starts nothing');
            await toasts.at(-1).action.onClick();
            assert.deepEqual([settings.hideWatchedVideos, settings.hideWatchedMode], [true, 'hide']);
            assert.equal(select('hideWatchedVideos').value, 'hide');
            assert.equal(ran.at(-1), '+hideWatchedVideos');
        }
    });
});

test('changing one of those rows reaches a feature that is already running', () => {
    const calls = [];
    const parents = {
        qualityProfileMatrix: { _initialized: true, _publishContext: () => calls.push('quality') },
        downloadThumbnail: { _initialized: true, _syncOpenButton: () => calls.push('thumbnail') },
        openInAlternativeFrontend: { _initialized: true, _refreshButton: () => calls.push('frontend') },
        subscriptionGroups: { _initialized: true, _toolbar: { isConnected: true }, _renderToolbar: () => calls.push('groups') }
    };
    const rows = popupOnlyRows({ getFeatureById: (id) => parents[id] || null });
    const row = (id) => rows.find((entry) => entry.id === id);
    row('qualityDefaultNormal').init();
    // A switch is told both ways, a choice only when it's set. An emptied
    // address counts as switched off, and the button still has to say so.
    for (const id of ['alternativeFrontendInstance', 'openThumbnailButton', 'subscriptionAiTags']) { row(id).init(); row(id).destroy(); }
    assert.deepEqual(calls, ['quality', 'frontend', 'frontend', 'thumbnail', 'thumbnail', 'groups', 'groups']);

    calls.length = 0;
    for (const parent of Object.values(parents)) { parent._initialized = false; delete parent._toolbar; }
    for (const entry of rows) { entry.init(); entry.destroy(); }
    assert.deepEqual(calls, [], 'a feature that is off stays off');
});

test('a wide search names its best matches, and each one leads to its card', async () => {
    require('../../extension/core/settings-schema');
    const features = Array.from({ length: 7 }, (_unused, index) => ({
        id: `sound${index}`, name: `Sound Option ${index}`, description: '', group: 'Video Player', type: 'checkbox'
    }));
    features.push({ id: 'theVolume', name: 'Lautstärke', description: '', group: 'Video Player', type: 'checkbox' });
    const english = { feature_theVolume_name: 'Volume', feature_theVolume_search: 'loudness' };
    const savedBrowser = globalThis.YTKitBrowser;
    let asked = 0;
    globalThis.YTKitBrowser = { readLocaleMessages: async (locale) => { asked += 1; assert.equal(locale, 'en'); return english; } };
    try {
        await buildRealPanel(features, { sound1: true, sound2: false }, {
            deps: {
                _i18n: { overrideLocale: 'de' },
                settingsManager: { defaults: { sound1: false, sound2: false }, save: async () => ({ ok: true }) }
            },
            async act(doc, runtime) {
                runtime.attachUIEventListeners();
                doc.body.classList.add(PANEL_OPEN_CLASS);
                const box = doc.getElementById('ytkit-search');
                const best = doc.getElementById('ytkit-search-best');
                const cards = () => doc.querySelectorAll('.ytkit-feature-card').filter((card) => !card.hidden)
                    .map((card) => card.dataset.featureId);
                const type = async (value) => {
                    box.value = value;
                    for (const handler of doc.listeners.get('input')) handler({ type: 'input', target: box });
                    await new Promise((resolve) => setTimeout(resolve, 260));
                };

                await type('option sound');
                assert.equal(cards().length, 7);
                assert.equal(best.hidden, false);
                const names = best.querySelectorAll('button').map((button) => button.textContent);
                assert.equal(names.length, 5);
                best.querySelectorAll('button')[2].dispatchEvent({ type: 'click' });
                const landed = doc.querySelectorAll('.ytkit-deep-linked').map((card) => card.dataset.featureId);
                assert.deepEqual(landed, [`sound${names[2].slice(-1)}`]);
                const home = doc.activeElement.closest('.ytkit-feature-card');
                assert.equal(home?.dataset.featureId, landed[0], 'focus is on that card\'s switch');

                await type('loudness');
                assert.deepEqual(cards(), ['theVolume'], 'an English word finds the German card');
                assert.equal(best.hidden, true, 'a short list needs no summary');
                await type('thevolume');
                assert.deepEqual(cards(), ['theVolume'], 'the setting id is searched, not just what the card shows');
                await type('');
                assert.equal(cards().length, 8);

                doc.getElementById('ytkit-search-changed').dispatchEvent({ type: 'click' });
                await type('sound');
                assert.deepEqual(cards(), ['sound1'], 'with Changed on, a result has to be changed too');
                doc.getElementById('ytkit-search-changed').dispatchEvent({ type: 'click' });
                await type('');
                assert.equal(best.querySelectorAll('button').length, 0);
            }
        });
        assert.equal(asked, 1, 'the English names are read once');
    } finally {
        if (savedBrowser === undefined) delete globalThis.YTKitBrowser;
        else globalThis.YTKitBrowser = savedBrowser;
    }
});
