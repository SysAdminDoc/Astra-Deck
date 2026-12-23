'use strict';

// The toast's label and the userscript's site-access question picked their
// text by keys that no language file had, so both were English everywhere.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LOCALES = fs.readdirSync(path.join(ROOT, 'extension', '_locales'));
const catalog = (locale) => JSON.parse(
    fs.readFileSync(path.join(ROOT, 'extension', '_locales', locale, 'messages.json'), 'utf8'));

function node(tag) {
    return {
        tagName: tag, className: '', textContent: '', dataset: {}, children: [], isConnected: true,
        style: { setProperty() {} },
        classList: { add() {}, remove() {}, contains: () => false },
        setAttribute() {}, removeAttribute() {}, addEventListener() {}, removeEventListener() {},
        append(...items) { this.children.push(...items); },
        appendChild(item) { this.children.push(item); return item; },
        querySelector: () => null, remove() {}
    };
}

function toastLabel(locale, tone) {
    const saved = { core: global.YTKitCore, document: global.document, frame: global.requestAnimationFrame, timer: global.setTimeout };
    const messages = catalog(locale);
    const body = node('body');
    try {
        global.YTKitCore = {};
        global.document = {
            body, documentElement: node('html'), createElement: node,
            querySelector: () => null, addEventListener() {}, removeEventListener() {}
        };
        global.requestAnimationFrame = () => 0;
        global.setTimeout = () => 0;
        for (const file of ['toast.js', 'toast-dom.js']) {
            const full = require.resolve('../extension/core/' + file);
            delete require.cache[full];
            require(full);
        }
        const core = global.YTKitCore;
        core.toastDom.createToastSystem({
            ...core.toast,
            t: (key, fallback) => messages[key]?.message || fallback
        }).showToast('x', '#22c55e', { tone });
        const find = (item) => item.className === 'ytkit-toast-badge' ? item
            : item.children.map(find).find(Boolean);
        return find(body)?.textContent;
    } finally {
        global.YTKitCore = saved.core;
        global.document = saved.document;
        global.requestAnimationFrame = saved.frame;
        global.setTimeout = saved.timer;
    }
}

test('the label on a toast is in the reader\'s language', () => {
    assert.equal(toastLabel('en', 'success'), 'Done');
    for (const tone of ['success', 'error', 'warning', 'info', 'neutral']) {
        const english = toastLabel('en', tone);
        for (const locale of LOCALES.filter((name) => name !== 'en')) {
            const label = toastLabel(locale, tone);
            assert.ok(label && label !== english, `${locale} ${tone}: ${label}`);
        }
    }
});
