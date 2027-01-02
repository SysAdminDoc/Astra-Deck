'use strict';

// Highlight Sound Cues in Captions: which parts of a caption line count as
// a cue, and the runtime that wraps them without changing the text.

const test = require('node:test');
const assert = require('node:assert/strict');
const { splitSoundCues, createSoundCueRuntime, createSoundCueFeatures } = require('../../extension/features/subtitles/index.js');

test('brackets in any script are cues, and a line with a music note is a music line', () => {
    assert.deepEqual(splitSoundCues('[Music] so today (laughs) we start'), [
        { text: '[Music]', cue: 'bracket' },
        { text: ' so today ', cue: '' },
        { text: '(laughs)', cue: 'bracket' },
        { text: ' we start', cue: '' }
    ]);
    assert.deepEqual(splitSoundCues('［拍手］ありがとう'), [
        { text: '［拍手］', cue: 'bracket' },
        { text: 'ありがとう', cue: '' }
    ]);
    assert.deepEqual(splitSoundCues('♪ la la la ♪'), [{ text: '♪ la la la ♪', cue: 'music' }]);
    assert.deepEqual(splitSoundCues('just speech'), [{ text: 'just speech', cue: '' }]);
    const long = `(${'a'.repeat(61)})`;
    assert.deepEqual(splitSoundCues(long), [{ text: long, cue: '' }], 'a long aside is speech');
});

// Just enough DOM for the runtime: text nodes, spans, and caption lines.
function fakeDom() {
    class Node {
        constructor(type) { this.nodeType = type; this.parentNode = null; this.childNodes = []; }
        get textContent() { return this.nodeType === 3 ? this.data : this.childNodes.map(n => n.textContent).join(''); }
        set textContent(value) {
            if (this.nodeType === 3) { this.data = String(value); return; }
            this.replaceChildren(new Text(value));
        }
        replaceChildren(...nodes) {
            this.childNodes.forEach((n) => { n.parentNode = null; });
            this.childNodes = [];
            nodes.forEach(n => this.appendChild(n));
        }
        appendChild(node) { node.parentNode = this; this.childNodes.push(node); return node; }
        replaceWith(node) {
            const list = this.parentNode.childNodes;
            node.parentNode = this.parentNode;
            list[list.indexOf(this)] = node;
            this.parentNode = null;
        }
        normalize() {
            const merged = [];
            for (const n of this.childNodes) {
                const prev = merged[merged.length - 1];
                if (n.nodeType === 3 && prev?.nodeType === 3) prev.data += n.data;
                else merged.push(n);
            }
            this.childNodes = merged;
        }
        all() { return this.childNodes.flatMap(n => (n.nodeType === 1 ? [n, ...n.all()] : [])); }
        querySelectorAll(sel) {
            const cls = sel.slice(1);
            return this.all().filter(n => n.classList.contains(cls));
        }
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    }
    class Text extends Node { constructor(data) { super(3); this.data = String(data); } }
    class Element extends Node {
        constructor(tag) {
            super(1);
            this.tagName = tag;
            this.className = '';
            this.dataset = {};
            this.isConnected = true;
            this.classList = { contains: cls => this.className.split(' ').includes(cls) };
        }
    }
    const root = new Element('html');
    const doc = {
        documentElement: root,
        createTextNode: data => new Text(data),
        createElement: tag => new Element(tag),
        querySelectorAll: sel => root.querySelectorAll(sel)
    };
    const observers = [];
    class MutationObserver {
        constructor(fn) { this.fn = fn; this.on = false; observers.push(this); }
        observe() { this.on = true; }
        disconnect() { this.on = false; }
    }
    function line(text) {
        const container = new Element('div');
        container.className = 'ytp-caption-window-container';
        const segment = new Element('span');
        segment.className = 'ytp-caption-segment';
        segment.textContent = text;
        container.appendChild(segment);
        root.appendChild(container);
        return segment;
    }
    const mutate = () => observers.filter(o => o.on).forEach(o => o.fn());
    return { doc, MutationObserver, line, mutate, observers };
}

test('the runtime wraps cues, keeps the text, follows new lines, and stop puts the line back', () => {
    const dom = fakeDom();
    const segment = dom.line('[Music] hello there');
    const runtime = createSoundCueRuntime({
        document: dom.doc,
        MutationObserver: dom.MutationObserver,
        setInterval: () => 1,
        clearInterval: () => {}
    });
    runtime.start();
    assert.equal(segment.textContent, '[Music] hello there');
    const spans = segment.querySelectorAll('.ytkit-sound-cue');
    assert.deepEqual(spans.map(s => [s.textContent, s.dataset.cue]), [['[Music]', 'bracket']]);

    // YouTube redraws the same words as plain text: the highlight comes back.
    segment.textContent = '[Music] hello there';
    dom.mutate();
    assert.equal(segment.querySelectorAll('.ytkit-sound-cue').length, 1);

    segment.textContent = '♪ and we sing ♪';
    dom.mutate();
    assert.deepEqual(segment.querySelectorAll('.ytkit-sound-cue').map(s => s.dataset.cue), ['music']);

    runtime.stop();
    assert.equal(segment.querySelectorAll('.ytkit-sound-cue').length, 0);
    assert.equal(segment.childNodes.length, 1, 'the text is one node again');
    assert.equal(segment.textContent, '♪ and we sing ♪');
    assert.ok(dom.observers.every(o => !o.on));
});

test('a line holding anything but text is left alone', () => {
    const dom = fakeDom();
    const segment = dom.line('');
    const icon = dom.doc.createElement('img');
    segment.replaceChildren(dom.doc.createTextNode('[Applause] '), icon);
    createSoundCueRuntime({ document: dom.doc, MutationObserver: dom.MutationObserver, setInterval: () => 1, clearInterval: () => {} }).start();
    assert.equal(segment.querySelectorAll('.ytkit-sound-cue').length, 0);
    assert.equal(segment.childNodes[1], icon);
});

test('the two kinds switch their highlight on the page, and turning the feature off clears both', () => {
    const dom = fakeDom();
    const attrs = new Set();
    Object.assign(dom.doc.documentElement, {
        setAttribute: name => attrs.add(name),
        removeAttribute: name => attrs.delete(name)
    });
    const appState = { settings: { captionSoundCues: true, captionSoundCueBrackets: true, captionSoundCueMusic: true } };
    const features = createSoundCueFeatures({ appState, document: dom.doc, getFeatureById: id => features.find(f => f.id === id) });
    const [master, brackets] = features;
    master.init();
    try {
        assert.deepEqual([...attrs].sort(), ['data-ytkit-cue-brackets', 'data-ytkit-cue-music']);
        appState.settings.captionSoundCueBrackets = false;
        brackets.destroy();
        assert.deepEqual([...attrs], ['data-ytkit-cue-music']);
    } finally {
        master.destroy();
    }
    assert.equal(attrs.size, 0);
});
