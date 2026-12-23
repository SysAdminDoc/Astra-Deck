'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeature } = require('../helpers/monolith');

// A color, a size or a text box always counts as a switched-on row, so the page
// starts each of these whether or not the feature it belongs to is on.
const ROWS = [
    'subStyleFontSize', 'subStyleFontFamily', 'subStyleColor', 'subStyleBgOpacity', 'subStyleBgColor',
    'subStyleBottomOffset', 'titleCaseMode', 'selectionColor', 'customCssCode'
];

for (const id of ROWS) {
    test(`${id} redraws the feature it belongs to, and never switches it on`, () => {
        let applied = 0;
        const parent = { _initialized: false, _apply: () => { applied += 1; } };
        const row = loadFeature(id, { getFeatureById: (wanted) => (wanted === row.parentId ? parent : null) });
        row.init();
        assert.equal(applied, 0, 'the feature is off');
        parent._initialized = true;
        row.init();
        assert.equal(applied, 1);
    });
}

function logoPage({ entry = true } = {}) {
    const listeners = new Map();
    const went = [];
    const link = { href: '/' };
    const guide = { click: () => went.push('guide') };
    const feature = loadFeature('logoToSubscriptions', {
        addNavigateRule: (_id, fn) => fn(),
        removeNavigateRule: () => {},
        window: { location: { assign: (url) => went.push(url) } },
        document: {
            addEventListener: (type, fn, capture) => listeners.set(`${type}:${capture}`, fn),
            removeEventListener: (type, fn, capture) => {
                if (listeners.get(`${type}:${capture}`) === fn) listeners.delete(`${type}:${capture}`);
            },
            querySelector: (selector) => {
                if (selector.includes('guide-entry')) return entry ? guide : null;
                return selector.includes('a#logo') ? link : { querySelector: () => link };
            }
        }
    });
    const click = ({ onLogo = true, ...event } = {}) => {
        let stopped = 0;
        listeners.get('click:true')?.({
            button: 0,
            target: { closest: (selector) => (onLogo && selector.includes('a#logo') ? link : null) },
            preventDefault() { stopped += 1; },
            stopImmediatePropagation() { stopped += 1; },
            ...event
        });
        return stopped === 2;
    };
    return { feature, link, went, click, listeners };
}

test('a click on the logo opens Subscriptions before YouTube can send it Home', () => {
    const page = logoPage();
    page.feature.init();
    assert.equal(page.link.href, '/feed/subscriptions');
    assert.equal(page.click(), true);
    assert.deepEqual(page.went, ['guide'], 'through YouTube\'s own entry, without a page load');

    assert.equal(page.click({ ctrlKey: true }), false, 'a new tab follows the address');
    assert.equal(page.click({ button: 1 }), false);
    assert.equal(page.click({ onLogo: false }), false);
    assert.equal(page.went.length, 1);

    page.feature.destroy();
    assert.equal(page.listeners.size, 0);
    assert.equal(page.link.href, '/');
});

test('with no Subscriptions entry on the page the logo loads the address itself', () => {
    const page = logoPage({ entry: false });
    page.feature.init();
    assert.equal(page.click(), true);
    assert.deepEqual(page.went, ['/feed/subscriptions']);
});
