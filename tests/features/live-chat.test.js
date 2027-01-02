'use strict';

// Per-area test bed for the live-chat feature module.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

require('../../extension/core/regex-safety.js');
require('../../extension/core/chat-rules.js');

// Both tables, evaluated as written. The monolith's runs in the page and the
// module's in the chat frame, so a selector fixed in only one looks fine in the
// other's tests.
function readChatSelectorTables() {
    const moduleSource = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'live-chat', 'index.js'), 'utf8');
    const moduleBlock = moduleSource.slice(
        moduleSource.indexOf('const CHAT_ELEMENT_SELECTORS'),
        moduleSource.indexOf('const REACTION_DEPENDENT_CONTROLS'));
    const monolithSource = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const featureStart = monolithSource.indexOf("id: 'hiddenChatElementsManager'");
    const tableStart = monolithSource.indexOf('_selectors: {', featureStart);
    const tableEnd = monolithSource.indexOf('_reactionSpammerControlKeys', tableStart);
    return {
        module: new Function(moduleBlock.replace('const CHAT_ELEMENT_SELECTORS =', 'return'))(),
        monolith: new Function(`return {${monolithSource.slice(tableStart, tableEnd).trim().replace(/,$/, '')}}`)()._selectors
    };
}

for (const key of ['module', 'monolith']) {
    test(`the ${key} selectors reach the chat header YouTube serves today`, () => {
        const table = readChatSelectorTables()[key];
        assert.doesNotMatch(table.popout, /aria-label/,
            'the popout hide must not depend on an English label');
        assert.match(table.popout, /tp-yt-iron-dropdown\.yt-live-chat-app ytd-menu-service-item-renderer:has\(path\[d\^="M19 5H8a1 1 0 000 2h7\.586L5\.293 17\.293"\]\)/,
            'the glyph live chat uses today must be matched');
        assert.match(table.popout, /:has\(path\[d\^="M21,21H3V3h9v1H4v16h16v-8h1V21z"\]\)/,
            'the previous glyph revision stays for accounts that still get it');
        assert.match(table.popout, /:has\(path\[d\^="M19 19H5V5h7V3H5c-1\.11"\]\)/,
            'the oldest glyph revision stays too');
        assert.match(table.menu, /yt-live-chat-header-renderer #live-chat-header-context-menu/,
            'the three-dot button is no longer #overflow');
        assert.match(table.leaderboard, /yt-live-chat-header-renderer #viewer-leaderboard-entry-point/,
            'the leaderboard button sits in the header now');
        assert.equal(table.timestamps, 'yt-live-chat-text-message-renderer #timestamp',
            'the Timestamps hide must name message times, never the Show chat toggle');
    });
}

test('the module and the monolith agree on every chat element selector they share', () => {
    const tables = readChatSelectorTables();
    assert.deepEqual(Object.keys(tables.monolith).sort(), Object.keys(tables.module).sort());
    for (const key of Object.keys(tables.module)) {
        assert.equal(tables.monolith[key], tables.module[key], `${key} must match in both tables`);
    }
});

test('Emoji and Super Chat each name their own control, and neither takes the reactions', () => {
    for (const [key, table] of Object.entries(readChatSelectorTables())) {
        // Signed in, 2026-12-22: #product-picker is the Super Chat button and
        // #jewels-gifts-button the gifts one. The old Emoji rule hid Super Chat.
        assert.match(table.support, /#product-picker/, key);
        assert.match(table.support, /#jewels-gifts-button/, key);
        assert.match(table.emoji, /#emoji-picker-button/, key);
        assert.doesNotMatch(table.emoji, /product-picker|jewels/, key);
        assert.doesNotMatch(`${table.support} ${table.emoji}`, /#picker-buttons|#reaction-control-panel/, key);
    }
});

test('recycled chat renderers re-evaluate instead of keeping the previous message verdict', () => {
    const source = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'live-chat', 'index.js'), 'utf8');

    // The message filter's recycling is checked by driving the runtime in the
    // two tests below. This one keeps the premium scan's author check.
    const premiumStart = source.indexOf('function scanPremiumMessages()');
    const premiumBody = source.slice(premiumStart, source.indexOf('function scanMessageFilters'));
    assert.doesNotMatch(premiumBody, /renderer:not\(\[data-ytkit-livechat-enhanced\]\)/,
        'skipping every marked node leaves a recycled node showing the previous author initial');
    assert.match(premiumBody, /ytkitLivechatAuthor === author/,
        'the premium scan must re-derive when the author changes');
});


test('a recycled chat renderer is filtered again when only the end of its message changes', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const lead = 'a'.repeat(130);
    const author = fakeNode({ tag: 'span' });
    author.textContent = 'viewer';
    const body = fakeNode({ tag: 'span' });
    body.textContent = `${lead} hello`;
    const message = fakeNode({ tag: 'yt-live-chat-text-message-renderer' });
    message.querySelector = (selector) => (selector === '#author-name' ? author : (selector === '#message' ? body : null));
    const doc = fakeTreeDocument((selector) => (String(selector).includes('yt-live-chat-text-message-renderer') ? [message] : null));
    let onMutation = null;
    const win = {
        location: { pathname: '/live_chat' },
        MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => fn(),
        addEventListener() {},
        removeEventListener() {}
    };
    const runtime = createLiveChatRuntime({
        document: doc,
        window: win,
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { chatKeywordFilter: 'spoil' } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: () => fakeNode()
    });
    await runtime.start();
    onMutation();
    assert.notEqual(message.dataset.ytkitChatFiltered, '1', 'nothing to filter in the first message');

    // Same author, same length, same first 130 characters; only the end differs.
    body.textContent = `${lead} spoil`;
    onMutation();
    assert.equal(message.dataset.ytkitChatFiltered, '1', 'the keyword at the end of the new message is caught');
    runtime.destroy();
});

test('a reused chat row is judged again when its author becomes a member, and a highlight only marks it', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const author = fakeNode({ tag: 'span' });
    author.textContent = '@newcomer';
    const body = fakeNode({ tag: 'span' });
    body.textContent = 'hello @me';
    const message = fakeNode({ tag: 'yt-live-chat-text-message-renderer' });
    message.querySelector = (selector) => (selector === '#author-name' ? author : (selector === '#message' ? body : null));
    // The row query and teardown's query for marked rows both find the one row.
    const doc = fakeTreeDocument((selector) => (/yt-live-chat-text-message-renderer|data-ytkit-chat/.test(String(selector)) ? [message] : null));
    let onMutation = null;
    const styles = [];
    const runtime = createLiveChatRuntime({
        document: doc,
        window: {
            location: { pathname: '/live_chat' },
            MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
            requestAnimationFrame: (fn) => fn(),
            addEventListener() {},
            removeEventListener() {}
        },
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { chatMembersOnly: true, chatHighlightRules: '@me' } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: (_css, id) => { styles.push(id); return fakeNode(); }
    });
    await runtime.start();
    onMutation();
    assert.equal(message.dataset.ytkitChatFiltered, '1', 'Members only leaves out a non-member, mention or not');
    assert.equal(message.dataset.ytkitChatFilterReason, 'members');
    assert.equal(message.hasAttribute('data-ytkit-chat-highlight'), false, 'a hidden row is never marked');
    assert.ok(styles.includes('chatHighlightRules'), 'the highlight style is there while a highlight rule is');

    // Same words in the same node, but the author is a member now.
    message.setAttribute('author-type', 'member');
    onMutation();
    assert.notEqual(message.dataset.ytkitChatFiltered, '1', 'the role changed, so the old verdict must not stand');
    assert.equal(message.hasAttribute('data-ytkit-chat-highlight'), true, 'the mention of @me is marked');
    runtime.destroy();
    assert.equal(message.hasAttribute('data-ytkit-chat-highlight'), false, 'teardown takes the mark off');
});

test('the chat mode-notice toggle hides the renderer and ships on by default', () => {
    // "Slow mode is on" (and the members-only / subscribers-only notices that
    // share the renderer) is a chat message YouTube injects on its own. The
    // visible copy is translated, so the renderer tag is the only handle that
    // works outside English — the same lesson the popout selector above
    // records.
    const moduleSource = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'live-chat', 'index.js'), 'utf8');
    const monolith = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'ytkit.js'), 'utf8');
    const schema = require('../../extension/core/settings-schema.js');
    const defaults = JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'default-settings.json'), 'utf8'));

    for (const [label, source] of [['module', moduleSource], ['ytkit.js', monolith]]) {
        assert.match(source, /modeNotices: 'yt-live-chat-mode-change-message-renderer'/,
            `${label} must hide the mode-change renderer by tag, not by its translated text`);
    }
    // Scoped to the selector value itself: prose above it may quote the English
    // notice while explaining why the selector must not match on it.
    const selectorLine = moduleSource.match(/modeNotices: '[^']*'/)[0];
    assert.doesNotMatch(selectorLine, /:contains|aria-label=|Slow mode/,
        'matching the translated notice copy would no-op in every locale but English');

    const entry = (schema.SETTINGS_SCHEMA || schema.settingsSchema || [])
        .find((item) => item.key === 'hiddenChatElements');
    assert.ok(entry, 'hiddenChatElements must exist in the schema');
    assert.ok(entry.knownValues.includes('modeNotices'),
        'modeNotices must be a known value or the settings UI cannot offer it');
    assert.ok(entry.defaultValue.includes('modeNotices'),
        'the toggle ships enabled: the notice is noise for most viewers');
    assert.ok(defaults.hiddenChatElements.includes('modeNotices'),
        'default-settings.json must agree with the schema default');

    assert.match(monolith, /\['modeNotices','Mode Notices',/,
        'the sub-feature row must exist so the toggle is reachable in settings');
});

function startLiveChatFrame({ stored, answer }) {
    const calls = { sent: [], warnings: [] };
    const sandbox = {
        console: { warn: (...args) => calls.warnings.push(args.join(' ')) },
        chrome: {
            i18n: { getMessage: (key) => (key === 'reactionSenderTitle' ? 'Reaction sender' : '') },
            storage: { local: { get: async () => ({ _localeOverride: stored }) } },
            runtime: {
                sendMessage(message, callback) {
                    calls.sent.push(message.locale);
                    setTimeout(() => callback(answer), 5);
                }
            }
        },
        setTimeout,
        YTKitCore: { isLiveChatFrame: () => true }
    };
    sandbox.globalThis = sandbox;
    const started = new Promise((resolve) => {
        sandbox.YTKitFeatures = {
            liveChat: {
                createLiveChatRuntime: ({ t = () => 'no language passed' }) => ({
                    destroy() {},
                    async start() { resolve(t('reactionSenderTitle')); }
                })
            }
        };
    });
    vm.createContext(sandbox);
    for (const file of ['core/browser-api.js', 'live-chat.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'extension', file), 'utf8'), sandbox);
    }
    return started.then((title) => ({ title, ...calls }));
}

test('live chat speaks the language picked in the popup from its first draw', async () => {
    const german = { ok: true, messages: { reactionSenderTitle: 'Reaktionssender' } };
    assert.deepEqual(await startLiveChatFrame({ stored: 'de', answer: german }),
        { title: 'Reaktionssender', sent: ['de'], warnings: [] });

    // No pick, and a value a hand-edited backup could hold: the browser's own
    // language, and nothing asked.
    for (const stored of [undefined, 'auto', '../../manifest']) {
        assert.deepEqual(await startLiveChatFrame({ stored, answer: german }),
            { title: 'Reaction sender', sent: [], warnings: [] });
    }

    // Chat still starts when the file can't be read.
    const failed = await startLiveChatFrame({ stored: 'de', answer: { ok: false, error: 'HTTP 404' } });
    assert.equal(failed.title, 'Reaction sender');
    assert.match(failed.warnings[0], /HTTP 404/);
});

// Open Streams on Live Chat: the chat frame picks the menu's second entry once
// per load, whatever language the labels are in, and leaves a later manual
// switch alone.
test('the chat frame switches a stream from Top chat to Live chat once per load', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const clicks = [];
    const entry = (name, selected) => {
        const item = fakeNode({ tag: 'tp-yt-paper-item' });
        item.click = () => clicks.push(name);
        const anchor = fakeNode({ tag: 'a' });
        if (selected) anchor.classList.add('iron-selected');
        anchor.querySelector = (selector) => (selector === 'tp-yt-paper-item' ? item : null);
        return anchor;
    };
    let items = [];
    const doc = fakeTreeDocument((selector) => (selector === '#live-chat-view-selector-sub-menu tp-yt-paper-listbox > a.yt-simple-endpoint' ? items : null));
    let onMutation = null;
    const win = {
        location: { pathname: '/live_chat' },
        MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => fn(),
        addEventListener() {},
        removeEventListener() {}
    };
    const runtime = createLiveChatRuntime({
        document: doc,
        window: win,
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { defaultToLiveChat: true } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: () => fakeNode()
    });
    await runtime.start();
    assert.deepEqual(clicks, [], 'nothing to pick before the menu draws');

    items = [entry('top', true), entry('live', false)];
    onMutation();
    assert.deepEqual(clicks, ['live']);

    // The user goes back to Top chat; the next redraw leaves it there.
    items = [entry('top', true), entry('live', false)];
    onMutation();
    assert.deepEqual(clicks, ['live']);
    runtime.destroy();
});

test('Lighter Live Chat marks the frame for the page world and repaints the ticker once a second', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const bar = fakeNode({ tag: 'div' });
    bar.style.setProperty('background', 'linear-gradient(90deg, red, red 40%, blue 40%, blue)');
    const item = fakeNode({ tag: 'yt-live-chat-ticker-paid-message-item-renderer' });
    item.querySelector = (selector) => (selector === '#container' ? bar : null);
    const doc = fakeTreeDocument((selector) => (selector === 'yt-live-chat-ticker-renderer #items > *' ? [item] : null));
    const intervals = [];
    let onMutation = null;
    const win = {
        location: { pathname: '/live_chat' },
        MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => fn(),
        setInterval: (fn, ms) => intervals.push({ fn, ms, cleared: false }),
        clearInterval: (id) => { intervals[id - 1].cleared = true; },
        addEventListener() {},
        removeEventListener() {}
    };
    const styles = new Map();
    const runtime = createLiveChatRuntime({
        document: doc,
        window: win,
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { lightLiveChat: true } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: (css, id) => { styles.set(id, css); return fakeNode(); }
    });
    await runtime.start();
    assert.equal(doc.documentElement.hasAttribute('data-ytkit-chat-light'), true, 'core/live-chat-light.js reads this in the page world');
    assert.match(styles.get('lightLiveChat') || '', /content-visibility: auto/);
    assert.match(styles.get('lightLiveChat') || '', /#container \{\s*background: var\(--ytkit-ticker-bg, none\) !important/);
    assert.equal(item.style.getPropertyValue('--ytkit-ticker-bg'), 'linear-gradient(90deg, red, red 40%, blue 40%, blue)');

    // YouTube redraws the bar every frame. The item keeps the color it has
    // through chat scans and picks up the new one on the once-a-second pass.
    bar.style.setProperty('background', 'linear-gradient(90deg, red, red 30%, blue 30%, blue)');
    onMutation();
    assert.equal(item.style.getPropertyValue('--ytkit-ticker-bg'), 'linear-gradient(90deg, red, red 40%, blue 40%, blue)');
    assert.equal(intervals.length, 1);
    assert.equal(intervals[0].ms, 1000);
    intervals[0].fn();
    assert.equal(item.style.getPropertyValue('--ytkit-ticker-bg'), 'linear-gradient(90deg, red, red 30%, blue 30%, blue)');

    runtime.destroy();
    assert.equal(doc.documentElement.hasAttribute('data-ytkit-chat-light'), false);
    assert.equal(item.style.getPropertyValue('--ytkit-ticker-bg'), '');
    assert.equal(intervals[0].cleared, true);
});

test('deleted messages stay struck through, and each message keeps its row shade as the chat trims', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const row = (id) => {
        const node = fakeNode({ tag: 'yt-live-chat-text-message-renderer' });
        node.id = id;
        return node;
    };
    let rows = [row('a'), row('b'), row('c')];
    const doc = fakeTreeDocument((selector) => (selector === 'yt-live-chat-item-list-renderer #items > *' ? rows : null));
    let onMutation = null;
    const win = {
        location: { pathname: '/live_chat' },
        MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => fn(),
        addEventListener() {},
        removeEventListener() {}
    };
    const styles = new Map();
    const runtime = createLiveChatRuntime({
        document: doc,
        window: win,
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { chatKeepDeleted: true, chatAlternateRows: true } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: (css, id) => { styles.set(id, css); return fakeNode(); }
    });
    await runtime.start();
    const deleted = styles.get('chatKeepDeleted') || '';
    assert.match(deleted, /yt-live-chat-text-message-renderer\[is-deleted\]:not\(\[in-banner\]\) \{\s*display: flex !important/,
        'a row the chat menu hides as moderation activity comes back');
    assert.match(deleted, /\[is-deleted\] #message \{\s*display: inline !important;\s*text-decoration: line-through/);
    assert.match(styles.get('chatAlternateRows') || '', /\[data-ytkit-chat-stripe="1"\]/);

    const shades = () => rows.map((node) => `${node.id}:${node.getAttribute('data-ytkit-chat-stripe')}`);
    assert.deepEqual(shades(), ['a:0', 'b:1', 'c:0']);
    // YouTube drops the oldest row and adds one. Shading by position would
    // flip every row here.
    rows = [rows[1], rows[2], row('d')];
    onMutation();
    assert.deepEqual(shades(), ['b:1', 'c:0', 'd:1']);
    // A recycled renderer holding a new message takes the next shade.
    rows[0].id = 'e';
    onMutation();
    assert.deepEqual(shades(), ['e:0', 'c:0', 'd:1']);

    runtime.destroy();
    assert.deepEqual(rows.map((node) => node.getAttribute('data-ytkit-chat-stripe')), [null, null, null]);
});

test('the Super Chat bar lists the last five with their amounts and opens a message on demand', async () => {
    const { fakeTreeDocument, fakeNode } = require('../helpers/monolith');
    const { createLiveChatRuntime } = require('../../extension/features/live-chat/index.js');
    const text = (value) => {
        const node = fakeNode({ tag: 'span' });
        node.textContent = value;
        return node;
    };
    const paid = (id, author, amount, message) => {
        const node = fakeNode({ tag: message == null ? 'yt-live-chat-paid-sticker-renderer' : 'yt-live-chat-paid-message-renderer' });
        node.id = id;
        const parts = {
            '#author-name': text(author),
            '#purchase-amount': message == null ? null : text(amount),
            '#purchase-amount-chip': message == null ? text(amount) : null,
            '#message': message == null ? null : text(message)
        };
        node.querySelector = (selector) => parts[selector] || null;
        return node;
    };
    let rows = [paid('p1', 'Ana', '$5.00', 'hello'), paid('p2', 'Ben', '$2.00', null)];
    const doc = fakeTreeDocument((selector) => (
        selector === 'yt-live-chat-paid-message-renderer, yt-live-chat-paid-sticker-renderer' ? rows : null));
    const list = doc.createElement('yt-live-chat-item-list-renderer');
    doc.body.append(list);
    let onMutation = null;
    const win = {
        location: { pathname: '/live_chat' },
        MutationObserver: class { constructor(fn) { onMutation = fn; } observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => fn(),
        addEventListener() {},
        removeEventListener() {}
    };
    const runtime = createLiveChatRuntime({
        document: doc,
        window: win,
        browser: { storage: { local: { get: async () => ({ ytSuiteSettings: { chatSuperChatBar: true } }) }, onChanged: { addListener() {}, removeListener() {} } } },
        core: {},
        schemaApi: {},
        injectStyle: () => fakeNode()
    });
    await runtime.start();
    const bar = doc.querySelector('#ytkit-superchat-bar');
    assert.ok(bar, 'the bar is placed once a Super Chat shows');
    assert.ok(doc.body.children.indexOf(bar) === doc.body.children.indexOf(list) - 1, 'it sits just above the chat list');
    const chips = () => bar.querySelectorAll('button').map((button) => button.textContent);
    assert.deepEqual(chips(), ['$2.00Ben', '$5.00Ana'], 'newest first');

    rows = [...rows, paid('p3', 'Cy', '$1.00', 'a'), paid('p4', 'Di', '$1.00', 'b'), paid('p5', 'Ed', '$1.00', 'c'), paid('p6', 'Flo', '$20.00', '')];
    onMutation();
    assert.deepEqual(chips(), ['$20.00Flo', '$1.00Ed', '$1.00Di', '$1.00Cy', '$2.00Ben']);

    const detail = bar.querySelector('#ytkit-scb-detail');
    const [flo, , , , ben] = bar.querySelectorAll('button');
    flo.dispatchEvent({ type: 'click' });
    assert.equal(flo.getAttribute('aria-expanded'), 'true');
    assert.equal(detail.textContent, 'FloThis Super Chat has no message.');
    ben.dispatchEvent({ type: 'click' });
    assert.equal(flo.getAttribute('aria-expanded'), 'false');
    assert.equal(detail.textContent, 'BenA Super Sticker, with no message');
    ben.dispatchEvent({ type: 'click' });
    assert.equal(detail.hidden, true);

    runtime.destroy();
    assert.ok(!doc.querySelector('#ytkit-superchat-bar'), 'destroy takes the bar away');
});
