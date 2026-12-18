'use strict';

// The keyboard contracts the four overlays declared and did not implement.
//
// The gate beside this checks that each overlay CALLS the shared helper. It
// cannot press a key, which is the whole question: does an arrow move the
// selection, does Escape close, does focus come back to whatever opened it.
// The helpers are lifted out of the monolith and run against a fake DOM.

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const repoRoot = path.join(__dirname, '..');
const { sources } = require('./helpers/source');

// The page menu, opened by the monolith's own code on a fake tree.
function openPageMenu({ refuseModal = false } = {}) {
    const { loadDeclarations, fakeTreeDocument, fakeNode } = require('./helpers/monolith');
    const documentRef = fakeTreeDocument();
    const create = documentRef.createElement.bind(documentRef);
    const calls = [];
    documentRef.createElement = (tag) => {
        const node = create(tag);
        if (tag === 'dialog') {
            node.isDialog = true;
            node.open = false;
            node.showModal = () => {
                if (refuseModal) throw new Error('refused');
                calls.push('showModal');
                node.open = true;
            };
            node.close = () => {
                calls.push('close');
                node.open = false;
            };
            node.getBoundingClientRect = () => ({ left: 100, top: 60, right: 400, bottom: 500 });
        }
        return node;
    };
    const holder = {};
    const features = [{ id: 'stickyVideo', name: 'Theater Split', init() {}, destroy() {} }];
    holder.api = loadDeclarations([
        'clearPendingPageModalRemoval', 'closePageModal', 'openPageModal'
    ], {
        document: documentRef,
        features,
        appState: { settings: { stickyVideo: false } },
        _pageModalOpen: false,
        _pageModalEl: null,
        _pageModalOverlay: null,
        _pageModalLastFocus: null,
        _pageModalRemovalTimer: null,
        _pageModalPendingRemoval: [],
        _pageModalNavCleanup: null,
        YTKitCore: {
            toast: {
                raiseActiveToasts() {
                    // Hosting asks which modal is open, so ours has to be gone by now.
                    calls.push(holder.api?.globalThis._pageModalEl ? 'raise while held' : 'raise');
                }
            }
        },
        getCurrentPage: () => 'watch',
        getFeatureById: (id) => features.find((entry) => entry.id === id) || null,
        getFeatureName: (entry) => entry?.name || '',
        getFeatureDescription: () => '',
        getFocusableUiElements: () => [],
        setSettingsPanelOpen() {},
        HTMLElement: class {},
        BRAND: { name: 'Astra Deck' },
        PAGE_MODAL_PAGE_MAP: { watch: 'watch' },
        PAGE_MODAL_CONFIG: { watch: [{ id: 'stickyVideo', label: 'Theater Split' }] },
        PAGE_MODAL_SECTIONS: {},
        PAGE_MODAL_PAGE_NAMES: { watch: ['', 'Watch page'] },
        ICONS: new Proxy({}, { get: () => () => fakeNode() }),
        requestAnimationFrame: (fn) => fn(),
        setTimeout: () => 0,
        clearTimeout() {},
        settingsManager: { save: () => ({ ok: true }) },
        applyExternalSettingsUpdate() {},
        showToast() {},
        t: (key, fallback) => fallback,
        DebugManager: { log() {} }
    });
    const state = holder.api.globalThis;
    holder.api.openPageModal();
    return { api: holder.api, state, calls, modal: state._pageModalEl, overlay: state._pageModalOverlay };
}

test('the page menu opens as a modal dialog and brings a waiting toast in', () => {
    const { calls, modal, state } = openPageMenu();
    assert.equal(modal.isDialog, true);
    assert.deepEqual(calls, ['showModal', 'raise while held'],
        'the toast has to move after the menu is modal, or it is hosted on the page and goes inert');
    assert.equal(modal.getAttribute('role'), null, 'a dialog element already says it is one');
    assert.equal(modal.getAttribute('aria-modal'), null);
    assert.equal(modal.getAttribute('aria-labelledby'), 'ytkit-pm-title');
    assert.equal(modal.classList.contains('ytkit-pm-visible'), true);
    assert.equal(state._pageModalOpen, true);
});

test('a page menu the browser refuses to make modal still opens', () => {
    const { calls, modal, state } = openPageMenu({ refuseModal: true });
    assert.deepEqual(calls, []);
    assert.equal(modal.classList.contains('ytkit-pm-visible'), true);
    assert.equal(state._pageModalOpen, true);
});

test('a close from the browser, like Escape, runs the whole page menu close', () => {
    const { calls, modal, overlay, state } = openPageMenu();
    calls.length = 0;
    modal.open = false;
    modal.dispatchEvent({ type: 'close' });
    assert.equal(state._pageModalOpen, false);
    assert.equal(state._pageModalEl === null, true);
    assert.equal(modal.classList.contains('ytkit-pm-visible'), false);
    assert.equal(overlay.classList.contains('ytkit-pm-ov-visible'), false);
    assert.deepEqual(calls, ['raise'], 'the toast moves back out, and an already closed dialog is not closed again');
});

test('closing the page menu lets go first, so its queued close event does nothing', () => {
    const { api, calls, modal, state } = openPageMenu();
    calls.length = 0;
    api.closePageModal();
    assert.equal(modal.open, false);
    assert.deepEqual(calls, ['close', 'raise'], 'the toast must leave after the menu stops being modal');

    api.openPageModal();
    const reopened = state._pageModalEl;
    assert.equal(reopened === modal, false);
    calls.length = 0;
    // Arrives after the reopen: close is queued, and it belongs to the old menu.
    modal.dispatchEvent({ type: 'close' });
    assert.equal(state._pageModalOpen, true, 'the old menu closing must not shut the new one');
    assert.equal(state._pageModalEl === reopened, true);
    assert.deepEqual(calls, []);
});

test('a backdrop click closes the page menu and a click on the menu does not', () => {
    const { modal, state } = openPageMenu();
    let stopped = 0;
    const click = (target, clientX, clientY) => {
        modal.dispatchEvent({ type: 'pointerdown', target, clientX, clientY });
        modal.dispatchEvent({
            type: 'click', target, clientX, clientY, stopPropagation() { stopped += 1; }
        });
    };
    click({ inner: true }, 40, 40);
    assert.equal(state._pageModalOpen, true, 'a control inside is not the backdrop, wherever the event says it was');
    click(modal, 100, 60);
    click(modal, 400, 500);
    assert.equal(state._pageModalOpen, true, 'the dialog\'s own edge is still the menu');
    assert.equal(stopped, 3, 'clicks inside the menu must not reach the page');
    click(modal, 99, 400);
    assert.equal(state._pageModalOpen, false);

    for (const [x, y] of [[401, 300], [200, 59], [200, 501]]) {
        const again = openPageMenu();
        again.modal.dispatchEvent({ type: 'pointerdown', target: again.modal, clientX: x, clientY: y });
        again.modal.dispatchEvent({ type: 'click', target: again.modal, clientX: x, clientY: y, stopPropagation() {} });
        assert.equal(again.state._pageModalOpen, false, `at ${x},${y}`);
    }
});

test('a drag between the page menu and the backdrop leaves the menu open', () => {
    const { modal, state } = openPageMenu();
    const drag = (pressTarget, pressX, pressY, target, clientX, clientY) => {
        modal.dispatchEvent({ type: 'pointerdown', target: pressTarget, clientX: pressX, clientY: pressY });
        modal.dispatchEvent({ type: 'click', target, clientX, clientY, stopPropagation() {} });
    };
    // Either way the click lands on the dialog, the one thing both ends share.
    drag({ inner: true }, 200, 200, modal, 99, 400);
    assert.equal(state._pageModalOpen, true, 'pressed on a control, let go on the backdrop');
    drag(modal, 99, 400, modal, 200, 200);
    assert.equal(state._pageModalOpen, true, 'pressed on the backdrop, let go on the menu');
    drag(modal, 200, 200, modal, 99, 400);
    assert.equal(state._pageModalOpen, true, 'pressed on the menu\'s own edge, let go on the backdrop');
});

test('no hand-made Tab or Escape handling is left behind the page menu', () => {
    for (const relative of ['extension/ytkit.js', 'extension/features/settings-panel/index.js', 'extension/core/toast-dom.js']) {
        const source = fs.readFileSync(path.join(repoRoot, relative), 'utf8');
        assert.doesNotMatch(source, /trapFocusWithin|getPageModalOpen|data-ytkit-focus-portal|_escInstalled/, relative);
    }
});

// The smallest DOM these helpers touch: querySelectorAll, contains, focus,
// tabIndex, getAttribute, and one keydown listener.
function makeDom() {
    const doc = { body: null, activeElement: null };

    function el(role, { disabled = false, checked = null, ariaHidden = null } = {}) {
        return {
            role,
            disabled,
            tabIndex: 0,
            parent: null,
            children: [],
            listeners: {},
            attrs: {},
            focused: 0,
            getAttribute(name) {
                if (name === 'aria-checked') return checked === null ? null : String(checked);
                if (name === 'aria-hidden') return ariaHidden;
                return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null;
            },
            setAttribute(name, value) { this.attrs[name] = String(value); },
            hasAttribute(name) { return Object.hasOwn(this.attrs, name); },
            focus() { this.focused += 1; doc.activeElement = this; },
            addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
            removeEventListener(type, fn) {
                this.listeners[type] = (this.listeners[type] || []).filter((entry) => entry !== fn);
            },
            append(...kids) {
                for (const kid of kids) { kid.parent = this; this.children.push(kid); }
            },
            contains(other) {
                let node = other;
                while (node) { if (node === this) return true; node = node.parent; }
                return false;
            },
            // Enough of a selector engine for the two selectors the helpers use:
            // a comma-separated list of [role="..."] and of bare tag names.
            querySelectorAll(selector) {
                const wanted = selector.split(',').map((part) => part.trim());
                const out = [];
                (function walk(root) {
                    for (const kid of root.children) {
                        const byRole = wanted.some((part) => part === `[role="${kid.role}"]`);
                        const byTag = wanted.some((part) => part.split(':')[0].split('[')[0] === kid.role);
                        if (byRole || byTag) out.push(kid);
                        walk(kid);
                    }
                }(this));
                return out;
            },
            press(key, shiftKey = false) {
                let prevented = false;
                this.reachedPage = true;
                const node = this;
                const event = {
                    key,
                    shiftKey,
                    preventDefault() { prevented = true; },
                    stopPropagation() { node.reachedPage = false; }
                };
                for (const fn of (this.listeners.keydown || []).slice()) fn(event);
                return prevented;
            },
            release(key) {
                let prevented = false;
                this.reachedPage = true;
                const node = this;
                const event = {
                    key,
                    preventDefault() { prevented = true; },
                    stopPropagation() { node.reachedPage = false; }
                };
                for (const fn of (this.listeners.keyup || []).slice()) fn(event);
                return prevented;
            }
        };
    }

    doc.body = el('body');
    doc.isConnectedDefault = true;
    return { doc, el };
}

// Load the real helpers with our fake document bound as their global.
function loadHelpers(doc) {
    const source = sources.ytkit;
    const start = source.indexOf('    const MENU_ITEM_SELECTOR =');
    const end = source.indexOf('    function showSpeedPopup(anchorEl, onChange) {', start);
    assert.ok(start > -1 && end > start, 'the overlay helpers must still be in the monolith');
    const body = source.slice(start, end);

    const sandbox = { console, document: doc };
    sandbox.globalThis = sandbox;
    return vm.runInNewContext(
        '(() => {' + body
        + 'return { installMenuKeyboardModel, installDialogFocusContract };})()',
        sandbox
    );
}

function menuFixture(checkedIndex = -1) {
    const { doc, el } = makeDom();
    const menu = el('menu');
    doc.body.append(menu);
    const items = [0, 1, 2, 3].map((index) =>
        el('menuitemradio', { checked: index === checkedIndex }));
    menu.append(...items);
    const trigger = el('button');
    trigger.isConnected = true;
    doc.body.append(trigger);
    trigger.focus();
    return { doc, menu, items, trigger, helpers: loadHelpers(doc) };
}

// ── menus ──

// WHEN a menu opens, focus SHALL move into it, onto the checked item where
// there is one. A radio menu that opens on its first entry hides which option
// is currently in force.
test('a menu takes focus, on the checked item when there is one', () => {
    const { doc, menu, items, helpers } = menuFixture(2);
    helpers.installMenuKeyboardModel(menu, {});
    assert.equal(doc.activeElement, items[2], 'focus opens on the checked option');
    assert.deepEqual(items.map((item) => item.tabIndex), [-1, -1, 0, -1],
        'a menu is ONE tab stop: exactly one item is tabbable');
});

test('a menu with nothing checked opens on its first item', () => {
    const { doc, menu, items, helpers } = menuFixture();
    helpers.installMenuKeyboardModel(menu, {});
    assert.equal(doc.activeElement, items[0]);
});

// WHEN an arrow key is pressed in a menu, the selection SHALL move and wrap,
// and the roving tabindex SHALL follow it. This is what role="menu" promises
// and what 18 menuitemradio children were doing none of.
test('arrow keys move through a menu and wrap at both ends', () => {
    const { doc, menu, items, helpers } = menuFixture(0);
    helpers.installMenuKeyboardModel(menu, {});

    assert.ok(menu.press('ArrowDown'), 'the menu handles the key rather than letting the page scroll');
    assert.equal(doc.activeElement, items[1]);
    menu.press('ArrowDown');
    assert.equal(doc.activeElement, items[2]);
    menu.press('ArrowUp');
    assert.equal(doc.activeElement, items[1]);

    menu.press('End');
    assert.equal(doc.activeElement, items[3], 'End jumps to the last item');
    menu.press('ArrowDown');
    assert.equal(doc.activeElement, items[0], 'and wraps round to the first');
    menu.press('ArrowUp');
    assert.equal(doc.activeElement, items[3], 'wrapping works backwards too');
    menu.press('Home');
    assert.equal(doc.activeElement, items[0]);

    assert.deepEqual(items.map((item) => item.tabIndex), [0, -1, -1, -1],
        'the tab stop follows the selection');
});

// WHEN Enter or Space is pressed on a row, the press SHALL stay with the row.
// YouTube's hotkeys listen further up the page. Measured on a real watch page:
// its Space handler runs on keyup at the document, starts the video and cancels
// the button's click, so the row was never pressed.
test('Enter and Space press the focused row and never reach the page', () => {
    const { menu, helpers } = menuFixture();
    const dispose = helpers.installMenuKeyboardModel(menu, {});
    for (const key of [' ', 'Enter']) {
        assert.equal(menu.press(key), false,
            `"${key}": the browser still has to turn the key into the button's own click`);
        assert.equal(menu.reachedPage, false, `"${key}": the page's hotkeys must not see it go down`);
        assert.equal(menu.release(key), false,
            `"${key}": cancelling the release cancels the click`);
        assert.equal(menu.reachedPage, false, `"${key}": the page's hotkeys must not see it come up`);
    }
    menu.press('k');
    assert.equal(menu.reachedPage, true, 'a key the menu has no use for is left alone');
    menu.release('k');
    assert.equal(menu.reachedPage, true, 'going up as well as down');

    dispose();
    menu.release(' ');
    assert.equal(menu.reachedPage, true, 'a closed menu holds nothing back');
});

// WHEN Escape is pressed, the menu SHALL close. The Astra context menu had no
// keydown handler at all, so anyone who opened it from the keyboard was stuck
// with it.
test('Escape closes a menu', () => {
    const { menu, helpers } = menuFixture();
    let closed = 0;
    helpers.installMenuKeyboardModel(menu, { onClose: () => { closed += 1; } });
    assert.ok(menu.press('Escape'));
    assert.equal(closed, 1);
});

// WHEN Tab is pressed, the menu SHALL close rather than moving focus to
// something behind an overlay that is still on screen.
test('Tab leaves a menu instead of walking behind it', () => {
    const { menu, helpers } = menuFixture();
    let closed = 0;
    helpers.installMenuKeyboardModel(menu, { onClose: () => { closed += 1; } });
    menu.press('Tab');
    assert.equal(closed, 1);
});

// WHEN a menu closes, focus SHALL return to whatever opened it — but only if
// focus is still inside the menu. Yanking it back from wherever the user has
// clicked is its own bug.
test('closing a menu returns focus to its trigger, and only then', () => {
    const { doc, menu, trigger, helpers } = menuFixture();
    const dispose = helpers.installMenuKeyboardModel(menu, { returnFocus: trigger });
    const before = trigger.focused;
    dispose();
    assert.equal(trigger.focused, before + 1, 'focus goes back to the trigger');
    assert.equal(doc.activeElement, trigger);

    const second = menuFixture();
    const disposeSecond = second.helpers.installMenuKeyboardModel(second.menu, {
        returnFocus: second.trigger
    });
    // A real element outside the menu. document.body does NOT work as the
    // stand-in here: the helper deliberately treats body as ours, because that
    // is where focus lands when an overlay is removed from under it.
    const elsewhere = second.trigger;
    second.doc.activeElement = { parent: null };
    const triggerFocuses = second.trigger.focused;
    disposeSecond();
    assert.equal(second.trigger.focused, triggerFocuses,
        'focus that has moved elsewhere is left where the user put it');
});

test('a disabled item is skipped and a menu with no items is left alone', () => {
    const { doc, el } = makeDom();
    const helpers = loadHelpers(doc);
    const empty = el('menu');
    doc.body.append(empty);
    const dispose = helpers.installMenuKeyboardModel(empty, {});
    assert.equal(typeof dispose, 'function', 'an empty menu still returns a usable dispose');

    const menu = el('menu');
    doc.body.append(menu);
    const items = [
        el('menuitem'),
        el('menuitem', { disabled: true }),
        el('menuitem')
    ];
    menu.append(...items);
    helpers.installMenuKeyboardModel(menu, {});
    assert.equal(doc.activeElement, items[0]);
    menu.press('ArrowDown');
    assert.equal(doc.activeElement, items[2], 'a disabled item is not a stop');
});

// ── dialogs ──

function dialogFixture() {
    const { doc, el } = makeDom();
    const dialog = el('dialog');
    doc.body.append(dialog);
    const controls = ['button', 'button', 'button'].map(() => el('button'));
    dialog.append(...controls);
    const trigger = el('button');
    trigger.isConnected = true;
    doc.body.append(trigger);
    trigger.focus();
    return { doc, dialog, controls, trigger, helpers: loadHelpers(doc) };
}

// WHEN a dialog opens, focus SHALL move into it. Both of these were appended to
// <body> with no focus call, so a screen-reader user was told a dialog had
// appeared somewhere in the page with no way to reach it.
test('a dialog takes focus on open', () => {
    const { doc, dialog, controls, helpers } = dialogFixture();
    helpers.installDialogFocusContract(dialog, {});
    assert.equal(doc.activeElement, controls[0], 'the first control receives focus');

    const second = dialogFixture();
    second.helpers.installDialogFocusContract(second.dialog, { initialFocus: second.controls[2] });
    assert.equal(second.doc.activeElement, second.controls[2], 'an explicit target wins');
});

test('a dialog with nothing focusable still receives focus itself', () => {
    const { doc, el } = makeDom();
    const helpers = loadHelpers(doc);
    const dialog = el('dialog');
    doc.body.append(dialog);
    helpers.installDialogFocusContract(dialog, {});
    assert.equal(doc.activeElement, dialog);
    assert.equal(dialog.tabIndex, -1, 'and is made programmatically focusable to do it');
});

test('Escape closes a dialog and focus returns to its trigger', () => {
    const { dialog, trigger, helpers } = dialogFixture();
    let closed = 0;
    const dispose = helpers.installDialogFocusContract(dialog, {
        onClose: () => { closed += 1; },
        returnFocus: trigger
    });
    assert.ok(dialog.press('Escape'));
    assert.equal(closed, 1);

    const before = trigger.focused;
    dispose();
    assert.equal(trigger.focused, before + 1);
});

test('disposing a dialog stops it handling keys', () => {
    const { dialog, helpers } = dialogFixture();
    let closed = 0;
    const dispose = helpers.installDialogFocusContract(dialog, { onClose: () => { closed += 1; } });
    dispose();
    dialog.press('Escape');
    assert.equal(closed, 0, 'a removed overlay must not keep answering keys');
});

// ── every path that removes a panel has to dispose its focus contract ──

// WHEN a panel is removed by ANY path, the dialog contract SHALL be disposed,
// so focus goes back to whatever opened it rather than being stranded on
// <body>. The AI Summary panel had four removal paths and only one of them
// disposed: the toggle, the navigate rule and destroy each called .remove()
// directly. The navigate rule fires on every YouTube navigation, so that was
// the common case. The queue had two: emptying the queue removed the panel from
// under the user — open it from the keyboard, press Clear — and destroy.
function panelTeardownPaths(source, featureId, nextId) {
    const start = source.indexOf(`id: '${featureId}'`);
    assert.ok(start > -1, `${featureId} must exist`);
    const end = source.indexOf(`id: '${nextId}'`, start);
    assert.ok(end > start, `${featureId} must still be followed by ${nextId}`);
    return source.slice(start, end);
}

test('every AI Summary removal path goes through one teardown', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    const block = panelTeardownPaths(source, 'aiVideoSummary', 'copyChapterMarkdown');

    assert.match(block, /_closeSummaryPanel\(\) \{/, 'the single teardown must exist');
    assert.match(block, /this\._aisumDialogDispose\?\.\(\);/,
        'and it is the thing that disposes the contract');

    // Nothing else may remove the panel behind its back.
    const strays = [...block.matchAll(/this\._panel\??\.remove\(\)/g)];
    assert.equal(strays.length, 1,
        `${strays.length} direct panel removals; only _closeSummaryPanel may remove it`);
    const teardownAt = block.indexOf('_closeSummaryPanel() {');
    const strayAt = block.indexOf('this._panel?.remove()');
    assert.ok(strayAt > teardownAt && strayAt < teardownAt + 700,
        'the one removal must be the one inside the teardown');

    for (const caller of ['_navRule', 'destroy()', 'if (this._panel) {']) {
        assert.ok(block.includes(caller), `${caller} must still be here`);
    }
    const disposeCalls = [...block.matchAll(/this\._closeSummaryPanel\(\)/g)].length;
    assert.ok(disposeCalls >= 4,
        `only ${disposeCalls} paths route through the teardown; the toggle, the navigate rule, destroy and the close button all must`);
});

test('every persistent queue removal path goes through one teardown', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    const block = panelTeardownPaths(source, 'persistentQueue', 'playlistEnhancer');

    assert.match(block, /_closeQueuePanel\(\) \{/);
    assert.match(block, /this\._queueDialogDispose\?\.\(\);/);

    const strays = [...block.matchAll(/this\._panel\??\.remove\(\)/g)];
    assert.equal(strays.length, 1,
        `${strays.length} direct panel removals; only _closeQueuePanel may remove it`);

    const closes = [...block.matchAll(/this\._closeQueuePanel\(\)/g)].length;
    assert.ok(closes >= 3,
        `only ${closes} paths route through the teardown; the toggle, the empty-queue render and destroy all must`);
});

// WHEN a dialog is not modal, it SHALL NOT trap Tab and SHALL NOT claim to be
// modal. Both of these are corner and side panels with no backdrop, the video
// keeps playing behind them, and nothing outside is inert — so a trap means a
// keyboard user who opens the queue cannot reach the player again, and
// aria-modal tells assistive technology something untrue.
test('the two non-modal panels neither trap nor claim modality', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    for (const className of ['ytkit-queue-panel', 'ytkit-aisum-panel']) {
        const at = source.indexOf(`panel.className = '${className}'`);
        assert.ok(at > -1, `${className} must still be built here`);
        const build = source.slice(at, at + 900);
        assert.ok(!/aria-modal/.test(build), `${className} must not claim modality`);
    }
});

// Tab SHALL leave one of these dialogs. They're a corner widget and a side
// panel, and trapping it there would mean a keyboard user can't get back to
// the page behind them.
test('Tab leaves a dialog that is not modal', () => {
    const { doc, dialog, controls, helpers } = dialogFixture();
    helpers.installDialogFocusContract(dialog, {});

    controls[2].focus();
    assert.equal(dialog.press('Tab'), false,
        'the last control must let the browser move focus out of a non-modal dialog');
    assert.equal(doc.activeElement, controls[2], 'and the trap must not have moved it');

    controls[0].focus();
    assert.equal(dialog.press('Tab', true), false);

    // Everything else the contract promises still holds.
    let closed = 0;
    const second = dialogFixture();
    second.helpers.installDialogFocusContract(second.dialog, {
        onClose: () => { closed += 1; },
        returnFocus: second.trigger
    });
    assert.equal(second.doc.activeElement, second.controls[0], 'focus still goes in');
    assert.ok(second.dialog.press('Escape'));
    assert.equal(closed, 1, 'Escape still closes');
});
