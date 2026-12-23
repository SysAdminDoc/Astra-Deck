'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const coreFiles = [
    'diagnostic-log.js',
    'navigation.js'
];

function createLongSessionHarness({ navigationApi = false, deferViewTransitions = false, watchFlexy = false } = {}) {
    const documentListeners = new Map();
    const windowListeners = new Map();
    const navigationListeners = new Map();
    const observers = [];
    const rafQueue = [];
    const pendingTransitions = [];
    const timers = new Map();
    const watchFlexyNode = { nodeType: 1, nodeName: 'YTD-WATCH-FLEXY' };
    let nextTimerId = 1;
    let viewTransitions = 0;
    let viewTransitionThrows = false;
    let reducedMotion = false;

    function addListener(map, type, callback) {
        if (!map.has(type)) map.set(type, new Set());
        map.get(type).add(callback);
    }

    function removeListener(map, type, callback) {
        map.get(type)?.delete(callback);
    }

    function dispatch(map, type, detail) {
        const listeners = Array.from(map.get(type) || []);
        for (const callback of listeners) callback({ type, ...detail });
    }

    // Shaped like the real API: `navigatesuccess` carries no useful payload,
    // while `navigate` (which we deliberately do NOT listen to) carries the
    // hashChange / downloadRequest / canIntercept flags that make it fire for
    // navigations that never commit.
    const navigation = navigationApi ? {
        addEventListener(type, callback) { addListener(navigationListeners, type, callback); },
        removeEventListener(type, callback) { removeListener(navigationListeners, type, callback); },
        dispatchNavigate() { dispatch(navigationListeners, 'navigatesuccess'); },
        dispatchPreCommitNavigate(detail = {}) {
            dispatch(navigationListeners, 'navigate', {
                hashChange: false,
                downloadRequest: null,
                canIntercept: true,
                ...detail
            });
        }
    } : undefined;

    const body = { nodeType: 1, nodeName: 'BODY' };
    const documentElement = { nodeType: 1, nodeName: 'HTML' };
    const document = {
        body,
        documentElement,
        querySelector(selector) {
            return watchFlexy && selector === 'ytd-watch-flexy' ? watchFlexyNode : null;
        },
        contains(node) { return watchFlexy && node === watchFlexyNode; },
        addEventListener(type, callback) { addListener(documentListeners, type, callback); },
        removeEventListener(type, callback) { removeListener(documentListeners, type, callback); },
        dispatchEvent(event) {
            dispatch(documentListeners, event.type);
            return true;
        },
        startViewTransition(callback) {
            viewTransitions += 1;
            if (viewTransitionThrows) throw new Error('transition already active');
            // The real API runs the update callback asynchronously, after the
            // old-state snapshot; deferring it lets a test act in that gap.
            if (deferViewTransitions) pendingTransitions.push(callback);
            else callback();
            return { finished: Promise.resolve() };
        }
    };

    class FakeMutationObserver {
        constructor(callback) {
            this.callback = callback;
            this.connected = false;
            this.targets = [];
            observers.push(this);
        }

        observe(target, options) {
            this.connected = true;
            this.targets.push({ target, options });
        }

        disconnect() {
            this.connected = false;
            this.targets = [];
        }

        emit(records) {
            this.callback(records);
        }
    }

    const context = {
        console,
        Date,
        Math,
        Promise,
        Set,
        Map,
        MutationObserver: FakeMutationObserver,
        document,
        location: { pathname: '/watch', href: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' },
        requestAnimationFrame(callback) {
            rafQueue.push(callback);
            return rafQueue.length;
        },
        setTimeout(callback) {
            const id = nextTimerId++;
            timers.set(id, callback);
            return id;
        },
        clearTimeout(id) {
            timers.delete(id);
        },
        matchMedia(query) {
            return { matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion };
        },
        addEventListener(type, callback) { addListener(windowListeners, type, callback); },
        removeEventListener(type, callback) { removeListener(windowListeners, type, callback); },
        navigation,
        globalThis: null,
        window: null
    };
    context.globalThis = context;
    context.window = context;

    vm.createContext(context);
    for (const fileName of coreFiles) {
        const source = fs.readFileSync(path.join(repoRoot, 'extension', 'core', fileName), 'utf8');
        vm.runInContext(source, context, { filename: `extension/core/${fileName}` });
    }

    function flushTimers(limit = 10000) {
        let rounds = 0;
        while (timers.size) {
            const callbacks = Array.from(timers.values());
            timers.clear();
            for (const callback of callbacks) callback();
            rounds += 1;
            if (rounds > limit) throw new Error('timer queue did not drain');
        }
    }

    function flushRaf() {
        const callbacks = rafQueue.splice(0, rafQueue.length);
        for (const callback of callbacks) callback(Date.now());
    }

    function activeObservers() {
        return observers.filter((observer) => observer.connected);
    }

    function sharedMutationObserver() {
        return activeObservers().find((observer) => (
            observer.targets.some((entry) => entry.target === documentElement)
        ));
    }

    function listenerCount(scope, type) {
        const map = scope === 'window' ? windowListeners : documentListeners;
        return (map.get(type) || new Set()).size;
    }

    return {
        core: context.globalThis.YTKitCore,
        document,
        flushRaf,
        flushTimers,
        flushViewTransitions() {
            for (const callback of pendingTransitions.splice(0, pendingTransitions.length)) callback();
        },
        isWatchFlexyObserved() {
            return activeObservers().some((observer) => (
                observer.targets.some((entry) => entry.target === watchFlexyNode)
            ));
        },
        activeObservers,
        sharedMutationObserver,
        listenerCount,
        navigationListenerCount(type) { return (navigationListeners.get(type) || new Set()).size; },
        dispatchNavigation() { navigation?.dispatchNavigate(); },
        dispatchPreCommitNavigation(detail) { navigation?.dispatchPreCommitNavigate(detail); },
        location: context.location,
        viewTransitionCount: () => viewTransitions,
        setViewTransitionThrows(value) { viewTransitionThrows = !!value; },
        setReducedMotion(value) { reducedMotion = !!value; }
    };
}

function addedNode(matchesCard) {
    return {
        nodeType: 1,
        matches(selector) {
            return matchesCard && selector === 'ytd-rich-item-renderer';
        },
        querySelector() {
            return null;
        }
    };
}

test('navigation transitions only run for URL changes and respect reduced motion', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });
    let navRuns = 0;
    core.addNavigateRule('transition-policy', () => { navRuns += 1; });

    harness.document.dispatchEvent({ type: 'yt-page-data-updated' });
    harness.flushTimers();
    assert.equal(navRuns, 2, 'same-URL page updates must still run functional navigation rules');
    assert.equal(harness.viewTransitionCount(), 0,
        'same-URL feed updates must not snapshot and cross-fade the document');

    harness.location.href = 'https://www.youtube.com/watch?v=bbbbbbbbbbb';
    harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
    harness.flushTimers();
    assert.equal(navRuns, 3);
    assert.equal(harness.viewTransitionCount(), 1, 'real URL changes may use the cosmetic transition');

    harness.setReducedMotion(true);
    harness.location.href = 'https://www.youtube.com/watch?v=ccccccccccc';
    harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
    harness.flushTimers();
    assert.equal(navRuns, 4, 'reduced motion must not suppress navigation behavior');
    assert.equal(harness.viewTransitionCount(), 1, 'reduced motion must suppress the transition');

    harness.setReducedMotion(false);
    harness.setViewTransitionThrows(true);
    harness.location.href = 'https://www.youtube.com/watch?v=ddddddddddd';
    harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
    harness.flushTimers();
    assert.equal(navRuns, 5, 'a rejected cosmetic transition must fall back to navigation rules');
    assert.equal(harness.viewTransitionCount(), 2, 'the rejected transition should be attempted once');
});

test('navigation rules hear whether the page is new or only grew', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });
    const heard = [];
    core.addNavigateRule('page-kind', (_body, _isWatch, isNewPage) => heard.push(isNewPage));
    const after = (type) => {
        harness.document.dispatchEvent({ type });
        harness.flushTimers();
        return heard.at(-1);
    };

    assert.deepEqual(heard, [undefined], 'the first call is about the page as it is');
    assert.equal(after('yt-page-data-updated'), false, 'a feed grew');
    assert.equal(after('yt-navigate-finish'), true, 'the logo reloads Home at the same address');
    assert.equal(after('yt-page-data-updated'), false);

    harness.location.href = 'https://www.youtube.com/watch?v=bbbbbbbbbbb';
    assert.equal(after('yt-page-data-updated'), true, 'the address changed');
    harness.setReducedMotion(true);
    harness.location.href = 'https://www.youtube.com/watch?v=ccccccccccc';
    assert.equal(after('yt-page-data-updated'), true);
    harness.setReducedMotion(false);
    harness.setViewTransitionThrows(true);
    harness.location.href = 'https://www.youtube.com/watch?v=ddddddddddd';
    assert.equal(after('yt-page-data-updated'), true);
});

test('long-session route/mutation stress keeps observers and diagnostics bounded', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    const settings = { diagnosticLog: true, _errors: [] };
    // This harness runs every queued timer at once whatever its due time, so
    // the log's save watchdog and failure pause would re-arm forever. The
    // test is about ring bounds; saving is covered in diagnostic-journal.
    const log = core.createDiagnosticLog({
        getSettings: () => settings,
        setTimer: () => 0,
        clearTimer: () => {},
        cap: 64
    });

    let navRuns = 0;
    let broadRuns = 0;
    let scopedRuns = 0;

    core.addNavigateRule('long-session-nav', () => { navRuns += 1; });
    core.addMutationRule('long-session-broad', () => { broadRuns += 1; });
    core.addScopedMutationRule('long-session-scoped', 'ytd-rich-item-renderer', (_target, added) => {
        scopedRuns += added.length;
    });

    assert.equal(harness.listenerCount('document', 'yt-navigate-finish'), 1);
    assert.equal(harness.listenerCount('document', 'yt-page-data-updated'), 1);
    assert.equal(harness.listenerCount('window', 'popstate'), 1);
    assert.equal(harness.activeObservers().length, 1,
        'one shared mutation observer should fan out all mutation rules');

    const initialBroadRuns = broadRuns;
    const routeChanges = 1000;
    for (let i = 0; i < routeChanges; i++) {
        harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
        harness.flushTimers();

        log.record('long-session', `route ${i}`);

        const observer = harness.sharedMutationObserver();
        assert.ok(observer, 'shared mutation observer must stay connected during stress loop');
        observer.emit([{
            type: 'childList',
            addedNodes: [addedNode(i % 25 === 0)]
        }]);
        harness.flushRaf();
    }

    assert.equal(navRuns, routeChanges + 1,
        'navigation rule should run once at registration plus once per route event');
    assert.equal(broadRuns, initialBroadRuns + routeChanges,
        'broad mutation rule should run once per animation-frame drain, not multiply');
    assert.equal(scopedRuns, 40,
        'scoped mutation rule should run only for matching added card nodes');
    assert.equal(harness.activeObservers().length, 1,
        'observer count must stay flat after a long session');
    assert.equal(settings._errors.length, 64,
        'diagnostic ring must stay capped after many route records');
    assert.deepEqual(
        JSON.parse(JSON.stringify(log.countsByCtx())),
        { 'long-session': 64 },
        'diagnostic context counter map must reflect the capped ring, not total history'
    );

    core.removeMutationRule('long-session-broad');
    assert.equal(harness.activeObservers().length, 1,
        'shared observer stays alive while a scoped rule remains');
    core.removeScopedMutationRule('long-session-scoped');
    assert.equal(harness.activeObservers().length, 0,
        'removing the last mutation rule disconnects the shared observer');

    core.removeNavigateRule('long-session-nav');
    assert.equal(harness.listenerCount('document', 'yt-navigate-finish'), 0);
    assert.equal(harness.listenerCount('document', 'yt-page-data-updated'), 0);
    assert.equal(harness.listenerCount('window', 'popstate'), 0);
});

test('Navigation API is the primary route signal and remains bounded over 1000 cycles', () => {
    const harness = createLongSessionHarness({ navigationApi: true });
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let navRuns = 0;
    core.addNavigateRule('navigation-api-primary', () => { navRuns += 1; });
    core.addScopedMutationRule('navigation-api-scoped', 'ytd-rich-item-renderer', () => {});

    assert.equal(harness.navigationListenerCount('navigatesuccess'), 1,
        'Navigation API should own route dispatch when available');
    assert.equal(harness.navigationListenerCount('navigate'), 0,
        'the pre-commit navigate event must not drive route dispatch');
    assert.equal(harness.listenerCount('document', 'yt-navigate-finish'), 0,
        'YouTube route events should remain dormant on the API path');
    assert.equal(harness.listenerCount('window', 'popstate'), 0,
        'popstate should remain dormant on the API path');
    assert.equal(harness.activeObservers().length, 1);

    for (let i = 0; i < 1000; i++) {
        harness.location.href = `https://www.youtube.com/watch?v=api-${i}`;
        harness.dispatchNavigation();
        harness.flushTimers();
        const observer = harness.sharedMutationObserver();
        assert.ok(observer, 'shared mutation observer must stay connected on API routes');
        observer.emit([{ type: 'childList', addedNodes: [] }]);
        harness.flushRaf();
    }

    assert.equal(navRuns, 1001,
        'Navigation API route dispatch should run once per cycle plus registration');
    assert.equal(harness.activeObservers().length, 1,
        'Navigation API cycles must not multiply observers');

    core.removeScopedMutationRule('navigation-api-scoped');
    core.removeNavigateRule('navigation-api-primary');
    assert.equal(harness.navigationListenerCount('navigatesuccess'), 0,
        'Navigation API listener must be removed after the last rule');
    assert.equal(harness.activeObservers().length, 0);
});

test('pre-commit navigate events never drive route dispatch, whatever they carry', () => {
    const harness = createLongSessionHarness({ navigationApi: true });
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let navRuns = 0;
    core.addNavigateRule('navigate-shapes', () => { navRuns += 1; });
    assert.equal(navRuns, 1, 'registration runs the rule once');

    // Every shape of the pre-commit event fires for navigations that may never
    // commit. Listening to it was what made downloads and cancelled clicks look
    // like route changes.
    harness.location.href = 'https://www.youtube.com/watch?v=nav-shapes';
    harness.dispatchPreCommitNavigation({ hashChange: true });
    harness.dispatchPreCommitNavigation({ downloadRequest: 'clip.mp4' });
    harness.dispatchPreCommitNavigation({ canIntercept: false });
    harness.flushTimers();
    assert.equal(navRuns, 1, 'no pre-commit shape may dispatch a route change');

    // The post-commit signal does.
    harness.dispatchNavigation();
    harness.flushTimers();
    assert.equal(navRuns, 2);

    // A same-document hash change still commits, so it still signals — and it
    // must not be counted twice or leak an observer.
    harness.location.href = 'https://www.youtube.com/watch?v=nav-shapes#t=42';
    harness.dispatchNavigation();
    harness.flushTimers();
    assert.equal(navRuns, 3, 'a committed hash change is a real route event');
    assert.equal(harness.navigationListenerCount('navigatesuccess'), 1,
        'repeated dispatch must not stack listeners');

    core.removeNavigateRule('navigate-shapes');
    assert.equal(harness.navigationListenerCount('navigatesuccess'), 0);
});

test('mutation-rule circuit isolates a self-triggering rule and resets on navigation or retry', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({
        navDebounce: 0,
        mutationRuleMaxInvocations: 3,
        mutationRuleMaxDurationMs: 1000,
        mutationRuleMaxSingleDurationMs: 1000
    });

    let selfRuns = 0;
    let unrelatedRuns = 0;
    core.addScopedMutationRule('self-trigger', 'self-node', () => { selfRuns += 1; });
    core.addScopedMutationRule('unrelated', 'other-node', () => { unrelatedRuns += 1; });

    const emitMatching = (selector) => {
        harness.sharedMutationObserver().emit([{
            type: 'childList',
            addedNodes: [{
                nodeType: 1,
                matches(candidate) { return candidate === selector; },
                querySelector() { return null; }
            }]
        }]);
        harness.flushRaf();
    };

    emitMatching('self-node');
    emitMatching('self-node');
    let health = core.getMutationRuleHealthSnapshot();
    assert.equal(health.find(rule => rule.featureId === 'self-trigger').circuitOpen, true);
    assert.equal(health.find(rule => rule.featureId === 'unrelated').circuitOpen, false);
    assert.equal(core.getMutationRuleDiagnostics().length, 1,
        'opening one circuit must record exactly one bounded local diagnostic');

    const runsAtOpen = selfRuns;
    emitMatching('self-node');
    assert.equal(selfRuns, runsAtOpen, 'an open circuit must suppress only its owning rule');
    emitMatching('other-node');
    assert.equal(unrelatedRuns, 2, 'unrelated matching rules must keep running');

    harness.location.href = 'https://www.youtube.com/watch?v=route-reset';
    harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
    harness.flushTimers();
    health = core.getMutationRuleHealthSnapshot();
    assert.equal(health.find(rule => rule.featureId === 'self-trigger').circuitOpen, false,
        'SPA navigation must reset route-scoped mutation circuits');
    emitMatching('self-node');
    assert.equal(selfRuns, runsAtOpen + 1);

    emitMatching('self-node');
    emitMatching('self-node');
    assert.equal(
        core.getMutationRuleHealthSnapshot().find(rule => rule.featureId === 'self-trigger').circuitOpen,
        true
    );
    assert.equal(core.retryMutationRule('self-trigger'), true);
    assert.equal(
        core.getMutationRuleHealthSnapshot().find(rule => rule.featureId === 'self-trigger').circuitOpen,
        false,
        'explicit retry must reset the selected rule without touching peers'
    );
});

test('writing back what was already there does not count as a page change', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    let runs = 0;
    core.addMutationRule('label-writer', () => { runs += 1; });
    const observer = harness.sharedMutationObserver();
    const text = (data) => ({ nodeType: 3, data });
    const button = { nodeType: 1, getAttribute: (name) => (name === 'hidden' ? '' : null) };
    const pass = (record) => {
        const before = runs;
        observer.emit([record]);
        harness.flushRaf();
        return runs - before;
    };
    const atStart = runs;

    assert.equal(pass({ type: 'attributes', target: button, attributeName: 'hidden', oldValue: '' }), 0,
        'hiding a hidden element');
    assert.equal(pass({ type: 'childList', target: button, addedNodes: [text('20')], removedNodes: [text('20')] }), 0,
        'setting the same text');
    assert.equal(runs, atStart);

    assert.equal(pass({ type: 'attributes', target: button, attributeName: 'hidden', oldValue: null }), 1,
        'hiding a visible element');
    assert.equal(pass({ type: 'attributes', target: button, attributeName: 'theater', oldValue: '' }), 1,
        'dropping an attribute');
    assert.equal(pass({ type: 'childList', target: button, addedNodes: [text('21')], removedNodes: [text('20')] }), 1,
        'a new count');
    assert.equal(pass({ type: 'childList', target: button, addedNodes: [text('20')], removedNodes: [] }), 1,
        'text in an empty element');
    assert.equal(pass({ type: 'childList', target: button, addedNodes: [], removedNodes: [text('20')] }), 1,
        'emptying an element');
    assert.equal(pass({ type: 'childList', target: button, addedNodes: [button], removedNodes: [button] }), 1,
        'swapping elements');
});

test('a storm pauses the broad rule that feeds it, not one that changed the page once', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({
        mutationRuleMaxInvocations: 20,
        mutationRuleMaxDurationMs: 1000,
        mutationRuleMaxSingleDurationMs: 1000
    });
    const node = () => ({ type: 'childList', addedNodes: [{ nodeType: 1 }], removedNodes: [] });
    const queue = [];
    let once = 0;
    let loops = 0;
    core.addMutationRule('adds-one-button', () => { once += 1; if (once === 2) queue.push(node()); });
    core.addMutationRule('redraws-every-pass', () => { loops += 1; queue.push(node()); });
    const shared = harness.sharedMutationObserver();
    shared.takeRecords = () => queue.splice(0);

    for (let i = 0; i < 40; i += 1) {
        shared.emit([node()]);
        harness.flushRaf();
    }
    const open = () => core.getMutationRuleHealthSnapshot().filter((rule) => rule.circuitOpen).map((rule) => rule.featureId);
    assert.deepEqual(Array.from(open()), ['redraws-every-pass']);
    const paused = loops;
    const seen = once;
    shared.emit([node()]);
    harness.flushRaf();
    assert.equal(loops, paused, 'the paused rule must stay quiet');
    assert.ok(once > seen, 'the other one must keep running');
});

test('mutation-rule circuit diagnostics stay capped across repeated degraded routes', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({
        mutationRuleMaxInvocations: 1,
        mutationRuleMaxDurationMs: 1000,
        mutationRuleMaxSingleDurationMs: 1000
    });
    for (let index = 0; index < 25; index += 1) {
        core.addScopedMutationRule(`noisy-${index}`, `.noisy-${index}`, () => {});
    }
    const diagnostics = core.getMutationRuleDiagnostics();
    assert.equal(diagnostics.length, 20);
    assert.equal(diagnostics[0].featureId, 'noisy-5');
    assert.equal(diagnostics.at(-1).featureId, 'noisy-24');
});

test('the pre-commit navigate event does not dispatch route rules', () => {
    // `navigate` fires before the navigation commits, and also for downloads,
    // cancelled navigations, replaceState and cross-document link clicks. The
    // previous implementation dispatched from it and tried to await
    // `event.committed` — a property NavigateEvent does not have ({committed,
    // finished} is the result of navigation.navigate()), so the guard was dead
    // in every browser and only this harness could enter it. Route rules must
    // run on the platform's post-commit signal instead.
    const harness = createLongSessionHarness({ navigationApi: true });
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let navRuns = 0;
    core.addNavigateRule('post-commit-only', () => { navRuns += 1; });
    const atRegistration = navRuns;

    harness.location.href = 'https://www.youtube.com/watch?v=precommit';
    harness.dispatchPreCommitNavigation();
    harness.flushTimers();
    assert.equal(navRuns, atRegistration,
        'a pre-commit navigate event must not run route rules');

    harness.dispatchNavigation();
    harness.flushTimers();
    assert.equal(navRuns, atRegistration + 1,
        'the post-commit signal must run route rules exactly once');

    core.removeNavigateRule('post-commit-only');
});

test('a view transition that fires after the listener stops does not revive the watch-flexy observer', () => {
    const harness = createLongSessionHarness({ deferViewTransitions: true, watchFlexy: true });
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let navRuns = 0;
    core.addNavigateRule('late-transition', () => { navRuns += 1; });
    assert.equal(harness.isWatchFlexyObserved(), true, 'attaching observes ytd-watch-flexy');

    harness.location.href = 'https://www.youtube.com/watch?v=late-transition';
    harness.document.dispatchEvent({ type: 'yt-navigate-finish' });
    harness.flushTimers();
    assert.equal(harness.viewTransitionCount(), 1, 'the route change queued a transition');

    core.removeNavigateRule('late-transition');
    assert.equal(harness.activeObservers().length, 0, 'stopping disconnects every observer');
    const runsAtStop = navRuns;

    harness.flushViewTransitions();
    assert.equal(harness.activeObservers().length, 0,
        'a transition callback landing after stop must not reconnect an observer nothing will disconnect');
    assert.equal(navRuns, runsAtStop, 'and must not run rules for a stopped listener');
});

test('a throwing first navigate run still leaves the listener state stoppable', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let bridgeThrows = true;
    core.notifyBridgeNavigate = () => {
        if (bridgeThrows) throw new Error('bridge not ready');
    };
    assert.throws(() => core.addNavigateRule('throws-first', () => {}), /bridge not ready/);
    bridgeThrows = false;
    assert.equal(harness.listenerCount('document', 'yt-page-data-updated'), 1);

    core.removeNavigateRule('throws-first');
    assert.equal(harness.listenerCount('document', 'yt-page-data-updated'), 0,
        'listeners attached before the throw must be removed by stop');
    assert.equal(harness.listenerCount('document', 'yt-navigate-finish'), 0);
    assert.equal(harness.listenerCount('window', 'popstate'), 0);
});

test('a navigate rule registered during the first run does not re-run the attach path', () => {
    const harness = createLongSessionHarness();
    const { core } = harness;
    core.configureNavigationRuntime({ navDebounce: 0 });

    let bridgeNotifies = 0;
    let nested = false;
    core.notifyBridgeNavigate = () => {
        bridgeNotifies += 1;
        if (!nested) {
            nested = true;
            core.addNavigateRule('nested', () => {});
        }
    };
    core.addNavigateRule('outer', () => {});
    assert.equal(bridgeNotifies, 1, 'the nested registration must see the listener as attached');

    core.removeNavigateRule('outer');
    core.removeNavigateRule('nested');
    assert.equal(harness.listenerCount('document', 'yt-page-data-updated'), 0);
});
