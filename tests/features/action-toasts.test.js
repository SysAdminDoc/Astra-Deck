'use strict';

// Action notices (actionToasts) are off by default: confirmation toasts stay
// quiet, warnings and errors still show, the open settings panel keeps its
// feedback, and screen readers hear what was suppressed. These run the real
// isQuietToast/showToast out of ytkit.js against fakes.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadDeclarations } = require('../helpers/monolith');
const { SETTINGS_SCHEMA } = require('../../extension/core/settings-schema');

const TONE_OF = {
    '#ef4444': 'error',
    '#f59e0b': 'warning',
    '#f97316': 'warning',
    '#3b82f6': 'info',
    '#6b7280': 'neutral',
    '#22c55e': 'success',
};

function harness({ actionToasts, panelOpen = false, onScreen = null, screenReaderNotices, cleanUi = false } = {}) {
    const shown = [];
    const drawnWith = [];
    const announced = [];
    const dismissed = [];
    const settings = actionToasts === undefined ? {} : { actionToasts };
    if (screenReaderNotices !== undefined) settings.globalAriaLiveRegion = screenReaderNotices;
    const api = loadDeclarations(['isQuietToast', 'showQuietToast', 'announceToast', 'showToast'], {
        appState: { settings },
        document: {
            body: { classList: { contains: (name) => panelOpen && name === 'ytkit-panel-open' } },
            documentElement: { classList: { contains: (name) => cleanUi && name === 'ytkit-clean-ui' } },
            querySelector: (selector) => (selector === '.ytkit-global-toast' ? onScreen : null),
        },
        inferToastTone: (color) => TONE_OF[String(color).toLowerCase()] || 'neutral',
        normalizeToastTone: (tone) => tone || 'neutral',
        announceA11y: (message) => announced.push(message),
        _getToastSystem: () => ({
            showToast(message, _color, options) {
                shown.push(message);
                drawnWith.push(options);
                return { message };
            },
        }),
        dismissToast: (toast, immediate) => { dismissed.push([toast, immediate]); },
    });
    return { showToast: api.showToast, shown, announced, dismissed, drawnWith };
}

test('action notices default to off in the schema and the shipped defaults', () => {
    const entry = SETTINGS_SCHEMA.find((e) => e.key === 'actionToasts');
    assert.ok(entry, 'actionToasts must be a schema key');
    assert.equal(entry.defaultValue, false);
    assert.equal(entry.vehicle, 'both', 'the userscript must get the same quiet default');
    const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, '../../extension/default-settings.json'), 'utf8'));
    assert.equal(defaults.actionToasts, false);
});

test('with notices off, confirmations are announced but never drawn', () => {
    const h = harness({ actionToasts: false });
    assert.equal(h.showToast('Video hidden', '#6b7280', { actions: [{ text: 'Undo', onClick() {} }] }), null);
    assert.equal(h.showToast('Marked as watched', '#22c55e'), null);
    assert.equal(h.showToast('Copied link', '#3b82f6'), null);
    assert.equal(h.showToast('Skipped: "Intro"', '#7c3aed'), null, 'an unmapped color is neutral, so it stays quiet');
    assert.deepEqual(h.shown, []);
    assert.deepEqual(h.announced, ['Video hidden', 'Marked as watched', 'Copied link', 'Skipped: "Intro"']);
});

test('a settings object without the key behaves like the default', () => {
    const h = harness();
    h.showToast('Repeat on', '#22c55e');
    assert.deepEqual(h.shown, []);
    assert.deepEqual(h.announced, ['Repeat on']);
});

test('warnings and errors still show with notices off', () => {
    const h = harness({ actionToasts: false });
    h.showToast('No chapters found', '#f59e0b');
    h.showToast('Download failed', '#ef4444');
    h.showToast('Saved', '#22c55e', { tone: 'error' });
    assert.deepEqual(h.shown, ['No chapters found', 'Download failed', 'Saved']);
    assert.deepEqual(h.announced, []);
});

test('the open settings panel keeps its confirmations', () => {
    const h = harness({ actionToasts: false, panelOpen: true });
    h.showToast('Settings exported', '#22c55e');
    assert.deepEqual(h.shown, ['Settings exported']);
});

test('turning notices on restores every toast', () => {
    const h = harness({ actionToasts: true });
    h.showToast('Video hidden', '#6b7280');
    h.showToast('Marked as watched', '#22c55e');
    assert.deepEqual(h.shown, ['Video hidden', 'Marked as watched']);
    assert.deepEqual(h.announced, []);
});

test('a quiet notice still clears the toast it would have replaced', () => {
    const warning = { text: 'Astra Downloader is not paired yet' };
    const h = harness({ actionToasts: false, onScreen: warning });
    h.showToast('Astra Downloader connected', '#22c55e');
    assert.deepEqual(h.shown, []);
    assert.deepEqual(h.dismissed, [[warning, true]], 'removed at once, the way a new toast replaces it');

    const empty = harness({ actionToasts: false });
    empty.showToast('Video hidden', '#6b7280');
    assert.deepEqual(empty.dismissed, [], 'nothing on screen, nothing to clear');
});

test('Screen Reader Notices reads a drawn notice through the standing region, once', () => {
    const h = harness({ actionToasts: true, screenReaderNotices: true });
    const undo = { text: 'Undo', onClick() {} };
    h.showToast('Video hidden', '#6b7280', { action: undo, duration: 5 });
    h.showToast('No chapters found', '#f59e0b');
    assert.deepEqual(h.shown, ['Video hidden', 'No chapters found']);
    assert.deepEqual(h.announced, ['Video hidden', 'No chapters found']);
    for (const options of h.drawnWith) {
        assert.equal(options.ariaLive, 'off', 'the pop-up itself is no longer read');
        assert.equal(options.role, 'group');
    }
    assert.equal(h.drawnWith[0].action, undo, 'the rest of the options go through');
    assert.equal(h.drawnWith[0].duration, 5);

    h.showToast('Download failed', '#ef4444');
    assert.equal(h.announced.length, 2, 'an error stays an alert, which screen readers do read');
    assert.equal(h.drawnWith[2].role, undefined);

    const off = harness({ actionToasts: true, screenReaderNotices: false });
    off.showToast('Video hidden', '#6b7280');
    assert.deepEqual(off.announced, []);
    assert.equal(off.drawnWith[0].ariaLive, undefined);
});

test('a pop-up Compact Clean UI hides is still read out, errors too', () => {
    const h = harness({ actionToasts: true, cleanUi: true });
    h.showToast('Video hidden', '#6b7280');
    h.showToast('Download failed', '#ef4444');
    assert.deepEqual(h.announced, ['Video hidden', 'Download failed']);
    assert.deepEqual(h.drawnWith.map((options) => options.ariaLive), ['off', 'off']);
});

test('an announcement made over an open modal goes inside it', () => {
    const container = () => ({
        nodes: [],
        contains(node) { return this.nodes.includes(node); },
        appendChild(node) { this.nodes.push(node); node.remove = () => { this.nodes = this.nodes.filter((kid) => kid !== node); }; }
    });
    const body = container();
    const panel = container();
    const over = container();
    const open = [];
    const standing = { id: 'ytkit-aria-live', textContent: '' };
    body.nodes.push(standing);
    const { announceA11y } = loadDeclarations(['_a11yLiveRegion', '_a11yClearTimer', 'announceA11y'], {
        setTimeout: (fn) => { fn(); return 1; },
        clearTimeout: () => {},
        document: {
            createElement: () => ({ style: {}, setAttribute() {}, textContent: '' }),
            getElementById: () => standing,
            querySelectorAll: (selector) => (selector === 'dialog:modal' ? open : []),
            body
        },
        DebugManager: { log() {} }
    });
    open.push(panel, over);
    announceA11y('Settings copied');
    assert.equal(over.nodes[0]?.textContent, 'Settings copied', 'the one on top');
    assert.equal(standing.textContent, '');

    open.pop();
    announceA11y('Settings pasted');
    assert.equal(panel.nodes[0]?.textContent, 'Settings pasted');
    assert.equal(over.nodes.length, 0);

    open.pop();
    announceA11y('Panel closed');
    assert.equal(standing.textContent, 'Panel closed');
    assert.equal(panel.nodes.length, 0);
});

test('announcements are read again after the settings panel closes', () => {
    // The closed panel stays in the page, hidden from screen readers.
    const box = () => ({
        kids: [],
        contains(node) { return this.kids.some((kid) => kid === node || kid.contains?.(node)); },
        appendChild(node) {
            this.kids.push(node);
            node.parentNode = this;
            node.remove = () => { this.kids = this.kids.filter((kid) => kid !== node); node.parentNode = null; };
        }
    });
    const body = box();
    const panel = box();
    body.appendChild(panel);
    const open = [panel];
    const { announceA11y } = loadDeclarations(['_a11yLiveRegion', '_a11yClearTimer', 'announceA11y'], {
        setTimeout: (fn) => { fn(); return 1; },
        clearTimeout: () => {},
        document: {
            createElement: () => ({ style: {}, setAttribute() {}, textContent: '' }),
            getElementById: () => null,
            querySelectorAll: (selector) => (selector === 'dialog:modal' ? open : []),
            body
        },
        DebugManager: { log() {} }
    });
    announceA11y('Settings saved');
    assert.deepEqual(panel.kids.map((kid) => kid.textContent), ['Settings saved']);

    open.pop();
    announceA11y('Skipped sponsor');
    announceA11y('Skipped intro');
    assert.equal(panel.kids.length, 0);
    assert.deepEqual(body.kids.slice(1).map((kid) => kid.textContent), ['Skipped intro'], 'one region, on the page');
});

test('announcements use the standing region while Screen Reader Notices has one on the page', async () => {
    const page = [];
    const make = () => ({ style: {}, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, textContent: '' });
    const { announceA11y } = loadDeclarations(['_a11yLiveRegion', '_a11yClearTimer', 'announceA11y'], {
        setTimeout: (fn) => { fn(); return 1; },
        clearTimeout: () => {},
        document: {
            createElement: make,
            getElementById: (id) => page.find((node) => node.id === id) || null,
            body: { contains: (node) => page.includes(node), appendChild: (node) => { page.push(node); } },
        },
        DebugManager: { log() {} },
    });
    const standing = Object.assign(make(), { id: 'ytkit-aria-live' });
    page.push(standing);
    announceA11y('Filter applied');
    assert.equal(standing.textContent, 'Filter applied');
    assert.equal(page.length, 1, 'no second region');

    page.length = 0;
    announceA11y('Speed 1.5x');
    assert.equal(page.length, 1, 'with the feature off again it makes its own');
    assert.equal(page[0].textContent, 'Speed 1.5x');
    assert.equal(page[0].attributes['aria-live'], 'polite');
});
