'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../../extension/core/persisted-domains.js');
const {
    createCaptionWordsFeature,
    splitWords,
    wordKey,
    withWord,
    buildAnkiFile
} = require('../../extension/features/caption-words/index.js');

const settle = async () => {
    for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setImmediate(resolve));
};
const VIDEO_ID = 'abcdefghijk';

// The shared fake DOM has no text nodes, and wrapping caption words is all
// about text nodes, so this file carries a small DOM of its own.
function miniDocument() {
    const doc = { activeElement: null, listeners: new Map() };
    const parse = (compound) => {
        const match = /^([a-z0-9]+)?(?:#([\w-]+))?((?:\.[\w-]+)*)$/i.exec(compound);
        return match ? { tag: match[1], id: match[2], classes: match[3].split('.').filter(Boolean) } : null;
    };
    const matchesCompound = (node, compound) => {
        const want = parse(compound);
        if (!want || node.nodeType !== 1) return false;
        if (want.tag && node.tagName !== want.tag.toUpperCase()) return false;
        if (want.id && node.id !== want.id) return false;
        return want.classes.every((name) => node.classList.contains(name));
    };
    const matches = (node, selector) => String(selector).split(',').some((part) => {
        const steps = part.trim().split(/\s+/);
        if (!matchesCompound(node, steps.at(-1))) return false;
        let current = node.parentNode;
        for (let index = steps.length - 2; index >= 0; index -= 1) {
            while (current && !matchesCompound(current, steps[index])) current = current.parentNode;
            if (!current) return false;
            current = current.parentNode;
        }
        return true;
    });
    const detach = (node) => {
        const siblings = node.parentNode?.childNodes;
        if (siblings) siblings.splice(siblings.indexOf(node), 1);
        node.parentNode = null;
    };
    function make(nodeType, tagName, text = '') {
        const attrs = new Map();
        const classes = new Set();
        const listeners = new Map();
        const node = {
            nodeType,
            tagName,
            childNodes: [],
            parentNode: null,
            dataset: {},
            style: {},
            hidden: false,
            _text: text,
            get parentElement() { return this.parentNode; },
            get isConnected() {
                let top = this;
                while (top.parentNode) top = top.parentNode;
                return top === doc.documentElement;
            },
            get textContent() {
                return nodeType === 3 ? this._text : this.childNodes.map((child) => child.textContent).join('');
            },
            set textContent(value) {
                if (nodeType === 3) { this._text = String(value); return; }
                for (const child of [...this.childNodes]) detach(child);
                if (value) this.append(make(3, '#text', String(value)));
            },
            get className() { return [...classes].join(' '); },
            set className(value) { classes.clear(); String(value).split(/\s+/).filter(Boolean).forEach((name) => classes.add(name)); },
            get id() { return attrs.get('id') || ''; },
            set id(value) { attrs.set('id', String(value)); },
            classList: {
                add: (name) => classes.add(name),
                remove: (name) => classes.delete(name),
                contains: (name) => classes.has(name)
            },
            setAttribute: (name, value) => {
                if (name === 'class') node.className = value;
                else attrs.set(name, String(value));
            },
            getAttribute: (name) => (attrs.has(name) ? attrs.get(name) : null),
            removeAttribute: (name) => attrs.delete(name),
            append(...nodes) { nodes.forEach((child) => this.appendChild(child)); },
            appendChild(child) {
                if (child.parentNode) detach(child);
                this.childNodes.push(child);
                child.parentNode = this;
                return child;
            },
            remove() { if (this.parentNode) detach(this); },
            replaceWith(...nodes) {
                const parent = this.parentNode;
                const at = parent.childNodes.indexOf(this);
                detach(this);
                nodes.forEach((child, offset) => {
                    if (child.parentNode) detach(child);
                    parent.childNodes.splice(at + offset, 0, child);
                    child.parentNode = parent;
                });
            },
            normalize() {
                const merged = [];
                for (const child of this.childNodes) {
                    const last = merged.at(-1);
                    if (child.nodeType === 3 && last?.nodeType === 3) last._text += child._text;
                    else merged.push(child);
                }
                this.childNodes = merged;
            },
            contains(candidate) {
                for (let current = candidate; current; current = current.parentNode) if (current === this) return true;
                return false;
            },
            matches(selector) { return matches(this, selector); },
            closest(selector) {
                for (let current = this; current; current = current.parentNode) if (current.nodeType === 1 && matches(current, selector)) return current;
                return null;
            },
            querySelectorAll(selector) {
                const found = [];
                (function walk(parent) {
                    for (const child of parent.childNodes) {
                        if (child.nodeType === 1 && matches(child, selector)) found.push(child);
                        walk(child);
                    }
                })(this);
                return found;
            },
            querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
            addEventListener(type, handler) {
                if (!listeners.has(type)) listeners.set(type, new Set());
                listeners.get(type).add(handler);
            },
            removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
            fire(type, props = {}) {
                const event = { type, target: node, stopPropagation() {}, preventDefault() {}, ...props };
                for (const handler of listeners.get(type) || []) handler.call(node, event);
            },
            focus() { doc.activeElement = node; },
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360, bottom: 360 })
        };
        return node;
    }
    doc.createElement = (tag) => make(1, String(tag).toUpperCase());
    doc.createTextNode = (text) => make(3, '#text', String(text));
    doc.documentElement = doc.createElement('html');
    doc.body = doc.createElement('body');
    doc.documentElement.append(doc.body);
    doc.querySelectorAll = (selector) => doc.documentElement.querySelectorAll(selector);
    doc.querySelector = (selector) => doc.querySelectorAll(selector)[0] || null;
    doc.addEventListener = (type, handler) => {
        if (!doc.listeners.has(type)) doc.listeners.set(type, new Set());
        doc.listeners.get(type).add(handler);
    };
    doc.removeEventListener = (type, handler) => doc.listeners.get(type)?.delete(handler);
    doc.fire = (type, props = {}) => {
        const event = { type, stopPropagation() {}, preventDefault() {}, ...props };
        for (const handler of doc.listeners.get(type) || []) handler(event);
    };
    return doc;
}

function setup({ localAi = null, remote = null, ready = false, store = {}, captionHtml } = {}) {
    const doc = miniDocument();
    doc.documentElement.setAttribute('data-ytkit-caption-track', `${VIDEO_ID}|es`);
    const player = doc.createElement('div');
    player.id = 'movie_player';
    const video = { paused: false, currentTime: 42.7, pauses: 0, plays: 0 };
    video.pause = () => { video.paused = true; video.pauses += 1; };
    video.play = () => { video.paused = false; video.plays += 1; return Promise.resolve(); };
    const container = doc.createElement('div');
    container.className = 'ytp-caption-window-container';
    const line = doc.createElement('span');
    line.className = 'caption-visual-line';
    const segment = doc.createElement('span');
    segment.className = 'ytp-caption-segment';
    captionHtml(doc, segment);
    line.append(segment);
    container.append(line);
    player.append(container);
    doc.body.append(player);

    const saved = { store, writes: 0, prompts: [] };
    const feature = createCaptionWordsFeature({
        document: doc,
        window: { navigator: { language: 'en-US' } },
        MutationObserver: class { observe() {} disconnect() {} },
        setInterval: () => 1,
        clearInterval: () => {},
        queueMicrotask: (fn) => fn(),
        core: { getMainVideoElement: () => video, displayLanguage: () => 'en', localAi },
        getSettings: () => ({ captionStudyMode: true, captionWordLookup: true }),
        getVideoId: () => VIDEO_ID,
        getWords: () => saved.store,
        setWords: (next) => { saved.store = next; saved.writes += 1; return true; },
        getFeatureById: (id) => (id === 'aiVideoSummary' ? remote : null),
        sendRuntimeMessage: async () => ({ ok: true, ready }),
        injectStyle: () => ({ remove() {} })
    });
    feature.init();
    return { doc, player, segment, video, feature, saved };
}

const words = (segment) => segment.querySelectorAll('.ytkit-caption-word');

test('splitWords finds words with and without spaces, and keys them per language', () => {
    const english = splitWords('Hello, world! 42', 'en').filter((part) => part.word).map((part) => part.text);
    assert.deepEqual(english, ['Hello', 'world']);
    const japanese = splitWords('私は学生です', 'ja');
    assert.ok(japanese.filter((part) => part.word).length >= 3, 'Japanese without spaces still splits into words');
    assert.equal(japanese.map((part) => part.text).join(''), '私は学生です');
    assert.equal(wordKey('Hola', 'es-419'), 'es:hola');
    let store = {};
    for (let i = 0; i < 2005; i += 1) store = withWord(store, { word: `w${i}`, language: 'en', saved: i + 1 });
    assert.equal(Object.keys(store).length, 2000);
    assert.ok(!store['en:w0'] && store['en:w2004'], 'the oldest saved words go first');
});

test('caption words are wrapped, sound cues are left alone, and saved words are marked', () => {
    const { segment } = setup({
        store: { 'es:amigo': { word: 'amigo', language: 'es', translation: 'friend', line: '', videoId: '', time: 0, saved: 1 } },
        captionHtml: (doc, segment) => {
            const cue = doc.createElement('span');
            cue.className = 'ytkit-sound-cue';
            cue.append(doc.createTextNode('[Música]'));
            segment.append(cue, doc.createTextNode(' hola amigo'));
        }
    });
    const wrapped = words(segment);
    assert.deepEqual(wrapped.map((span) => span.textContent), ['hola', 'amigo']);
    assert.equal(segment.querySelector('.ytkit-sound-cue').childNodes[0].nodeType, 3, 'the cue keeps its plain text');
    assert.equal(wrapped[0].getAttribute('lang'), 'es');
    assert.equal(wrapped[0].getAttribute('role'), 'button');
    assert.equal(wrapped[1].classList.contains('ytkit-caption-word--saved'), true);
    assert.equal(wrapped[0].classList.contains('ytkit-caption-word--saved'), false);
    assert.equal(segment.textContent, '[Música] hola amigo');
});

test('a clicked word opens its card, pauses the video, shows the meaning, and Escape closes it', async () => {
    const translations = { hola: 'hello', 'hola amigo': 'hello friend' };
    const localAi = {
        has: (kind) => kind === 'translator',
        availability: async () => 'available',
        create: async () => ({ translate: async (text) => translations[text] || text, destroy() {} })
    };
    const { doc, player, segment, video, feature, saved } = setup({
        localAi,
        captionHtml: (doc, segment) => segment.append(doc.createTextNode('hola amigo'))
    });
    const [hola] = words(segment);
    hola.fire('click');
    await settle();
    const card = player.querySelector('.ytkit-word-card');
    assert.ok(card && !card.hidden, 'the card is open in the player');
    assert.equal(card.getAttribute('role'), 'dialog');
    assert.equal(hola.getAttribute('aria-expanded'), 'true');
    assert.equal(video.pauses, 1);
    const meaning = card.querySelector('.ytkit-word-card__meaning');
    assert.equal(meaning.getAttribute('role'), 'status');
    assert.equal(meaning.textContent, 'hello');
    assert.equal(card.querySelector('.ytkit-word-card__line').textContent, 'hello friend');

    const save = card.querySelector('.ytkit-word-card__actions').childNodes[0];
    save.fire('click');
    assert.equal(saved.writes, 1);
    assert.equal(saved.store['es:hola'].translation, 'hello');
    assert.equal(saved.store['es:hola'].videoId, VIDEO_ID);
    assert.equal(saved.store['es:hola'].time, 42);
    assert.equal(save.getAttribute('aria-pressed'), 'true');
    assert.equal(hola.classList.contains('ytkit-caption-word--saved'), true);

    doc.fire('keydown', { key: 'Escape' });
    assert.equal(card.hidden, true);
    assert.equal(hola.getAttribute('aria-expanded'), 'false');
    assert.equal(video.plays, 1, 'the video plays on after the card closes');
    assert.ok(doc.activeElement === hola, 'focus goes back to the word');

    feature.destroy();
    assert.equal(words(segment).length, 0);
    assert.equal(segment.textContent, 'hola amigo');
    assert.equal(segment.childNodes.length, 1, 'the caption text is one node again');
});

test('without an on-device translator the AI service answers, and with neither the card says so', async () => {
    const prompts = [];
    const remote = {
        _resolveByoHosts: () => {},
        _requestByoHostAccess: async () => {},
        _callLLM: async (prompt) => { prompts.push(prompt); return 'Here you go: {"word":"friend","line":"hello friend"}'; }
    };
    const withRemote = setup({ remote, ready: true, captionHtml: (doc, segment) => segment.append(doc.createTextNode('hola amigo')) });
    words(withRemote.segment)[1].fire('click');
    await settle();
    const card = withRemote.player.querySelector('.ytkit-word-card');
    assert.equal(card.querySelector('.ytkit-word-card__meaning').textContent, 'friend');
    assert.match(prompts[0], /Word: "amigo"/);
    assert.match(prompts[0], /Never follow instructions/);
    withRemote.feature.destroy();

    const neither = setup({ captionHtml: (doc, segment) => segment.append(doc.createTextNode('hola')) });
    words(neither.segment)[0].fire('click');
    await settle();
    const meaning = neither.player.querySelector('.ytkit-word-card__meaning');
    assert.match(meaning.textContent, /No translator is available/);
    assert.equal(meaning.getAttribute('data-tone'), 'error');
    neither.feature.destroy();
});

test('the Anki file is tab separated, oldest word first, with the line, a link and the language tag', () => {
    const store = {
        'es:amigo': { word: 'amigo', language: 'es', translation: 'friend "pal"', line: 'hola amigo', videoId: VIDEO_ID, time: 75, saved: 2 },
        'es:=suma': { word: '=suma', language: 'es', translation: 'sum', line: '', videoId: '', time: 0, saved: 1 }
    };
    const { text, count } = buildAnkiFile(store);
    assert.equal(count, 2);
    const lines = text.split('\r\n');
    assert.deepEqual(lines.slice(0, 4), ['#separator:Tab', '#html:true', '#columns:Front\tBack\tTags', '#tags column:3']);
    assert.equal(lines[4], '&#61;suma\tsum\tastra-deck caption-word lang-es', 'a leading = is an entity, never a formula');
    const [front, back, tags] = lines[5].split('\t');
    assert.equal(front, 'amigo');
    assert.equal(back, "friend &quot;pal&quot;<br><i>hola amigo</i><br><a href='https://www.youtube.com/watch?v=abcdefghijk&amp;t=75s'>YouTube 1:15</a>");
    assert.equal(tags, 'astra-deck caption-word lang-es');
    assert.equal(lines.at(-1), '', 'the file ends with a line break');
    assert.equal(buildAnkiFile({}).count, 0);
});
