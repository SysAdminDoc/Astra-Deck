'use strict';

// Classic Sidebar and Sidebar Channels A to Z. The page-world half runs through
// ytkit-main.js on the data captured from a signed-in sidebar; YouTube's own
// row building was checked live. The other half is features/sidebar-order.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { installBridgeChannel } = require('../helpers/main-bridge');

const read = (relative) => fs.readFileSync(path.join(__dirname, '..', '..', relative), 'utf8');
const mainSource = read('extension/ytkit-main.js');
const guardSource = read('extension/core/injection-guard.js');
const fixture = read('tests/fixtures/sidebar-menus-2026-12.json');
const { createClassicSidebarFeature, createSidebarChannelsByNameFeature } = require('../../extension/features/sidebar-order/index.js');

const ATTR = 'data-ytkit-sidebar';
const MENU = 'guideCollapsibleSectionEntryRenderer';
const MORE = 'guideCollapsibleEntryRenderer';
const sidebar = () => ({ items: JSON.parse(fixture).items });

/** The section element: `data` is a property, and each write is a redraw. */
function section(data) {
    const element = { writes: 0, get data() { return data; }, set data(next) { data = next; element.writes += 1; } };
    return element;
}

function page(sections, lang = 'en') {
    const attributes = new Map();
    const observers = [];
    const notify = (name) => observers.forEach((callback) => callback([{ type: 'attributes', attributeName: name }]));
    const documentElement = {
        lang,
        getAttribute: (name) => (attributes.has(name) ? attributes.get(name) : null),
        setAttribute(name, value) { attributes.set(name, String(value)); notify(name); },
        removeAttribute(name) { attributes.delete(name); notify(name); },
        classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
        style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
    };
    const core = {};
    const channel = installBridgeChannel(documentElement, core, {});
    const document = {
        documentElement,
        addEventListener() {},
        removeEventListener() {},
        createElement: () => ({ style: {}, setAttribute() {}, remove() {}, appendChild() {} }),
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: (selector) => (selector === 'ytd-guide-section-renderer' ? sections : []),
    };
    const context = {
        console, document, YTKitCore: core, URL, Intl,
        location: new URL('https://www.youtube.com/'),
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        performance: { now: () => 0 },
        MutationObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() { if (!observers.includes(this.callback)) observers.push(this.callback); }
            disconnect() {}
        },
        addEventListener() {}, removeEventListener() {},
        setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
        requestAnimationFrame: () => 0, cancelAnimationFrame() {},
        fetch: async () => ({}), XMLHttpRequest: class {}, Request: class {}, Response: class {},
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(guardSource, context, { filename: 'injection-guard.js' });
    vm.runInContext(mainSource, context, { filename: 'ytkit-main.js' });
    let looks = 0;
    return {
        /** What the isolated half publishes while `switches` are on. */
        show(...switches) { channel.publish(ATTR, `${switches.join('+')}:${++looks}`); },
        off() { channel.clear(ATTR); },
    };
}

const title = (item) => {
    const text = item.guideEntryRenderer?.formattedTitle;
    return text?.runs ? text.runs.map((run) => run.text).join('') : text?.simpleText;
};
/** Every row's name in the order it's drawn, menus and "Show more" flattened. */
function rows(items) {
    return [...items].flatMap((item) => {
        if (item[MENU]) return [`[${title(item[MENU].headerEntry)}]`, ...rows(item[MENU].sectionItems)];
        if (item[MORE]) return ['(more)', ...rows(item[MORE].expandableItems)];
        return [title(item) ?? 'Downloads'];
    });
}
const menu = (data, name) => data.items.find((item) => item[MENU] && title(item[MENU].headerEntry) === name)[MENU];
const channels = (data) => rows([data.items.find((item) => item[MENU]?.handlerDatas)]).slice(1);

test('Classic Sidebar opens every menu and brings back the old order', () => {
    const own = sidebar();
    const before = JSON.stringify(own);
    const guide = section(own);
    const live = page([guide]);
    live.show('classic');

    assert.deepEqual([...guide.data.items].map((item) => title(item) ?? `[${title(item[MENU].headerEntry)}]`),
        ['Home', 'Shorts', 'Subscriptions', '[You]', '[Subscriptions]', '[More]']);
    for (const item of guide.data.items.slice(3)) {
        // YouTube draws a menu with either icon missing as an open section.
        assert.equal(Boolean(item[MENU].expanderIcon || item[MENU].collapserIcon), false);
        assert.equal(item[MENU].isCollapsed, false);
    }
    const url = (entry) => entry.guideEntryRenderer.navigationEndpoint.commandMetadata.webCommandMetadata.url;
    assert.equal(url(guide.data.items[2]), '/feed/subscriptions');
    assert.equal(url(menu(guide.data, 'Subscriptions').headerEntry), '/feed/channels');
    assert.equal(menu(guide.data, 'Subscriptions').headerEntry.guideEntryRenderer.navigationEndpoint.browseEndpoint.browseId, 'FEchannels');
    assert.deepEqual(channels(guide.data), ['Quiet Woodshop', 'Channel 10', '(more)', 'élan Cycling', 'Channel 9', 'aquarium diaries'],
        'the channels keep YouTube’s order without the other switch');
    assert.equal(JSON.stringify(own), before, 'YouTube’s own object is untouched');

    live.off();
    assert.equal(guide.data === own, true, 'and it goes back');
});

test('Classic Sidebar puts You above Subscriptions when YouTube has them the other way round', () => {
    const own = sidebar();
    [own.items[2], own.items[3]] = [own.items[3], own.items[2]];
    const guide = section(own);
    page([guide]).show('classic');
    assert.deepEqual(rows(guide.data.items).filter((name) => /^\[/.test(name)), ['[You]', '[Subscriptions]', '[More]']);
});

test('a sidebar that still has its Subscriptions link does not get a second one', () => {
    const own = sidebar();
    own.items.splice(2, 0, own.items[3][MENU].headerEntry);
    const guide = section(own);
    page([guide]).show('classic');
    assert.deepEqual(rows(guide.data.items).filter((name) => name === 'Subscriptions').length, 1);
    assert.equal(menu(guide.data, 'Subscriptions').headerEntry === own.items[4][MENU].headerEntry, true);
});

test('Sidebar Channels A to Z sorts across Show more and nothing else', () => {
    const own = sidebar();
    const guide = section(own);
    const live = page([guide]);
    live.show('names');
    assert.deepEqual(channels(guide.data), ['aquarium diaries', 'Channel 9', '(more)', 'Channel 10', 'élan Cycling', 'Quiet Woodshop']);
    assert.deepEqual(rows([guide.data.items[4]]), ['[More]', 'YouTube Music', 'Music', 'Live'], 'the topic channels stay put');
    assert.equal(guide.data.items[3][MENU].isCollapsed, true, 'folding is the other switch');

    live.show('classic', 'names');
    assert.equal(title(guide.data.items[2]), 'Subscriptions');
    assert.equal(channels(guide.data)[0], 'aquarium diaries');
    live.show('classic');
    assert.equal(channels(guide.data)[0], 'Quiet Woodshop');
    live.off();
    assert.equal(guide.data === own, true);
});

test('names sort by the page’s language', () => {
    const own = sidebar();
    const list = own.items[3][MENU].sectionItems;
    list[0].guideEntryRenderer.formattedTitle = { simpleText: 'Örebro' };
    list[1].guideEntryRenderer.formattedTitle = { runs: [{ text: 'Z' }, { text: 'ebra' }] };
    const names = (lang) => {
        const guide = section(JSON.parse(JSON.stringify(own)));
        page([guide], lang).show('names');
        return channels(guide.data);
    };
    assert.deepEqual(names('de').slice(-2), ['Örebro', 'Zebra']);
    assert.deepEqual(names('sv').slice(-2), ['Zebra', 'Örebro']);
});

test('looking again changes nothing until YouTube brings a new sidebar', () => {
    const guide = section(sidebar());
    const live = page([guide]);
    live.show('classic', 'names');
    live.show('classic', 'names');
    live.show('classic', 'names');
    assert.equal(guide.writes, 1);

    const fresh = sidebar();
    fresh.items[3][MENU].sectionItems[0].guideEntryRenderer.formattedTitle.simpleText = 'Zinc Works';
    guide.data = fresh;
    live.show('classic', 'names');
    assert.equal(channels(guide.data).at(-1), 'Zinc Works');
    live.off();
    assert.equal(guide.data === fresh, true);
});

test('a channel subscribed to or dropped meanwhile lands in its place, and stays when the switch goes off', () => {
    const own = sidebar();
    const guide = section(own);
    const live = page([guide]);
    live.show('names');
    // What YouTube's handlers do: splice the lists of the object on the element.
    const list = guide.data.items[3][MENU].sectionItems;
    list.splice(0, 0, { guideEntryRenderer: { formattedTitle: { simpleText: 'Birdsong' }, entryData: { guideEntryData: { guideEntryId: 'UC0000000000000000000009' } } } });
    const hidden = list.find((item) => item[MORE])[MORE].expandableItems;
    hidden.splice(hidden.findIndex((item) => title(item) === 'Channel 10'), 1);
    live.show('names');
    assert.deepEqual(channels(guide.data).filter((name) => name !== '(more)'),
        ['aquarium diaries', 'Birdsong', 'Channel 9', 'élan Cycling', 'Quiet Woodshop']);
    live.off();
    assert.deepEqual(channels(guide.data).filter((name) => name !== '(more)'),
        ['Birdsong', 'Quiet Woodshop', 'élan Cycling', 'Channel 9', 'aquarium diaries']);
});

test('the sidebar before this one, with a section per heading, is sorted too', () => {
    const menus = sidebar().items;
    const top = section({ items: menus.slice(0, 2) });
    const subscriptions = section({ formattedTitle: { simpleText: 'Subscriptions' }, handlerDatas: menus[3][MENU].handlerDatas, items: menus[3][MENU].sectionItems });
    const explore = section({ formattedTitle: { simpleText: 'Explore' }, items: menus[4][MENU].sectionItems });
    const unfilled = section(undefined);
    const live = page([top, subscriptions, explore, unfilled]);
    live.show('classic', 'names');
    assert.deepEqual(rows(subscriptions.data.items), ['aquarium diaries', 'Channel 9', '(more)', 'Channel 10', 'élan Cycling', 'Quiet Woodshop']);
    assert.deepEqual([top.writes, subscriptions.writes, explore.writes, unfilled.writes], [0, 1, 0, 0]);
    live.show('classic');
    assert.deepEqual(rows(subscriptions.data.items)[0], 'Quiet Woodshop');
});

test('the switches share one request, asked again for new rows and new pages', () => {
    const published = [];
    const rules = new Map();
    const deps = {
        injectStyle: () => ({ remove: () => published.push('style gone') }),
        addNavigateRule: (id, run) => { rules.set(`nav ${id}`, run); run(); },
        removeNavigateRule: (id) => rules.delete(`nav ${id}`),
        addScopedMutationRule: (id, selector, run) => { rules.set(`rows ${id}`, run); run(); },
        removeScopedMutationRule: (id) => rules.delete(`rows ${id}`),
        publishBridgeAttribute: (name, value) => published.push(`${name}=${value.split(':')[0]}`),
        clearBridgeAttribute: (name) => published.push(`${name} cleared`),
    };
    const classic = createClassicSidebarFeature(deps);
    const names = createSidebarChannelsByNameFeature(deps);
    classic.init();
    names.init();
    assert.equal(published.at(-1), `${ATTR}=classic+names`);
    const values = new Set();
    for (const run of rules.values()) {
        published.length = 0;
        run();
        values.add(published.join());
    }
    assert.deepEqual([...values], [`${ATTR}=classic+names`]);
    assert.equal(rules.size, 2);

    published.length = 0;
    classic.destroy();
    assert.deepEqual(published, ['style gone', `${ATTR}=names`]);
    assert.equal(rules.size, 2);
    names.destroy();
    assert.equal(published.at(-1), `${ATTR} cleared`);
    assert.equal(rules.size, 0);
});
