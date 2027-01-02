'use strict';

// Study Cards from Captions: what Save line keeps, the Anki CSV, the ZIP of
// stills, and the store's checks in core/persisted-domains.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const persisted = require('../../extension/core/persisted-domains.js');
const cards = require('../../extension/features/study-cards/index.js');

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

function node(className, text = '', children = []) {
    return {
        className, textContent: text, children, hidden: false,
        querySelectorAll(selector) {
            const names = selector.split(',').map((part) => part.trim().replace(/^\./, ''));
            const found = [];
            const walk = (item) => {
                for (const child of item.children) {
                    if (names.includes(child.className)) found.push(child);
                    walk(child);
                }
            };
            walk(this);
            return found;
        },
        querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    };
}

test('the caption on screen is read once per line, even though each line holds its segments', () => {
    const player = node('player', '', [node('caption-window', '', [
        node('caption-visual-line', 'Hola, ¿qué tal?', [node('ytp-caption-segment', 'Hola, ¿qué tal?')]),
        node('caption-visual-line', 'Muy bien.', [node('ytp-caption-segment', 'Muy bien.')])
    ])]);
    assert.equal(cards.readCaptionText(player), 'Hola, ¿qué tal? Muy bien.');
    const segmentsOnly = node('player', '', [node('ytp-caption-segment', 'Only segments')]);
    assert.equal(cards.readCaptionText(segmentsOnly), 'Only segments');
});

test('the CSV has Anki\'s headers, escapes HTML and quotes, and keeps a formula from running in a spreadsheet', () => {
    const csv = cards.buildAnkiCsv([
        { id: 'abc123', videoId: 'vid12345678', time: 75, title: 'Lesson "one"', front: '=1+1 <b>x</b> & y', back: 'Hello, world', image: JPEG }
    ]);
    const lines = csv.split('\r\n');
    assert.deepEqual(lines.slice(0, 4), ['#separator:Comma', '#html:true', '#columns:Front,Back,Tags', '#tags column:3']);
    assert.equal(lines[4].split(',')[0], '&#61;1+1 &lt;b&gt;x&lt;/b&gt; &amp; y');
    assert.match(lines[4], /^[^,]+,"Hello, world<br><a href=""https:\/\/www\.youtube\.com\/watch\?v=vid12345678&amp;t=75s"">Lesson ""one"" 1:15<\/a><br><img src=""astra-card-abc123\.jpg"">",astra-deck yt-vid12345678$/);
    assert.doesNotMatch(cards.buildAnkiCsv([{ id: 'abc123', videoId: 'vid12345678', time: 0, title: '', front: 'x', back: '', image: JPEG }], { images: false }), /<img/);
});

test('the ZIP of stills is a stored archive any unzip reads: names, sizes and CRC-32 line up', () => {
    const data = new TextEncoder().encode('123456789');
    assert.equal(cards.crc32(data), 0xcbf43926, 'the standard CRC-32 check value');
    const zip = cards.createStoredZip([
        { name: 'astra-card-a.jpg', bytes: data },
        { name: 'astra-card-b.jpg', bytes: new Uint8Array([1, 2, 3]) }
    ], new Date(2027, 0, 1, 12, 0, 0));
    const view = new DataView(zip.buffer);
    const end = zip.length - 22;
    assert.equal(view.getUint32(end, true), 0x06054b50);
    assert.equal(view.getUint16(end + 10, true), 2);
    let at = view.getUint32(end + 16, true);
    const names = [];
    for (let i = 0; i < 2; i += 1) {
        assert.equal(view.getUint32(at, true), 0x02014b50);
        const size = view.getUint32(at + 20, true);
        const nameLength = view.getUint16(at + 28, true);
        const localAt = view.getUint32(at + 42, true);
        names.push(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)));
        assert.equal(view.getUint32(localAt, true), 0x04034b50);
        const localNameLength = view.getUint16(localAt + 26, true);
        const body = zip.subarray(localAt + 30 + localNameLength, localAt + 30 + localNameLength + size);
        assert.equal(cards.crc32(body), view.getUint32(at + 16, true));
        at += 46 + nameLength;
    }
    assert.deepEqual(names, ['astra-card-a.jpg', 'astra-card-b.jpg']);
});

test('the store keeps well-formed cards only, and a backup that is too big loses stills before cards', () => {
    const clean = persisted.sanitizeStudyCards([
        { id: 'abc123', videoId: 'vid12345678', front: 'ok', image: JPEG },
        { id: 'abc123', videoId: 'vid12345678', front: 'duplicate id' },
        { id: 'bad id!', videoId: 'vid12345678', front: 'bad id' },
        { id: 'def456', videoId: 'short', front: 'bad video' },
        { id: 'ghi789', videoId: 'vid12345678', front: 'script image', image: 'javascript:alert(1)' },
        { id: 'jkl012', videoId: 'vid12345678', front: '' }
    ]);
    assert.deepEqual(clean.map((card) => [card.id, card.image]), [['abc123', JPEG], ['ghi789', '']]);
    assert.deepEqual(persisted.sanitizeDomainValue('studyCards', 'nonsense'), []);

    const big = 'data:image/jpeg;base64,' + 'A'.repeat(299 * 1024);
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `card${String(i).padStart(4, '0')}`, videoId: 'vid12345678', front: `line ${i}`, image: big }));
    const capped = persisted.sanitizeStudyCards(many);
    assert.equal(capped.length, 60, 'every card stays');
    assert.equal(capped[0].image, '', 'the oldest stills go first');
    assert.equal(capped.at(-1).image, big);
    const total = capped.reduce((sum, card) => sum + card.image.length + card.front.length, 0);
    assert.ok(total <= persisted.STUDY_CARD_LIMITS.maxTotalChars);
    assert.ok(persisted.DURABLE_DOMAIN_REGISTRY.some((entry) => entry.id === 'studyCards' && entry.backup === 'include' && entry.privateContext === 'memory'));
});

function page({ isExtension = true, frames = true } = {}) {
    let stored = [];
    const toasts = [];
    const files = [];
    const line = node('caption-visual-line', 'Buenos días');
    const captions = node('caption-window', '', [line]);
    const second = node('ytkit-dual-subtitles-layer', 'Good morning');
    const player = node('player', '', [captions, second]);
    const controls = {
        children: [],
        insertBefore(child) { this.children.unshift(child); child.parentNode = this; },
        contains(child) { return this.children.includes(child); },
        closest: () => null
    };
    const video = {
        currentTime: 12.4, videoWidth: 1280, videoHeight: 720, listeners: {},
        addEventListener(type, fn) { this.listeners[type] = fn; },
        removeEventListener(type) { delete this.listeners[type]; }
    };
    const element = (tag) => ({
        tagName: tag.toUpperCase(), listeners: {}, attributes: {}, children: [], hidden: false,
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name]; },
        addEventListener(type, fn) { this.listeners[type] = fn; },
        appendChild(child) { this.children.push(child); },
        remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this); },
        getContext: () => ({ drawImage() {} }),
        toDataURL: () => JPEG
    });
    const doc = {
        createElement: element,
        createElementNS: (_ns, tag) => element(tag),
        querySelector: (selector) => (selector === '#movie_player' ? player
            : selector === '#movie_player .ytp-right-controls' ? controls : null)
    };
    const [feature, framesRow] = cards.createStudyCardsFeatures({
        document: doc,
        getVideoId: () => 'vid12345678',
        getVideoTitle: () => 'Spanish lesson',
        getMainVideoElement: () => video,
        getSettings: () => ({ captionStudyCardFrames: frames }),
        getCards: () => stored,
        setCards: (next) => { stored = next; return true; },
        exportFile: (name, content, type) => files.push({ name, content, type }),
        showToast: (message, color, options) => toasts.push({ message, options }),
        isExtension,
        now: () => new Date('2027-01-01T12:00:00Z'),
        setTimeout: () => 0,
        clearTimeout() {}
    });
    return { feature, framesRow, player, line, second, controls, video, toasts, files, stored: () => stored, setStored: (next) => { stored = next; } };
}

test('Save line keeps the line on screen, the second line, the moment it started and a still', () => {
    const p = page();
    p.feature.init();
    assert.equal(p.controls.children.length, 2, 'Save line and Export');
    assert.equal(p.controls.children[0].getAttribute('aria-label'), 'Save line as a study card');
    assert.equal(p.controls.children[1].hidden, true, 'Export stays hidden with no cards');
    p.video.listeners.timeupdate();
    p.video.currentTime = 14;
    // Caption Study Mode paused right as the line ended.
    p.line.textContent = '';
    p.controls.children[0].listeners.click({ detail: 0 });
    const [card] = p.stored();
    assert.equal(card.front, 'Buenos días');
    assert.equal(card.back, 'Good morning');
    assert.equal(card.time, 12, 'the link points to where the line began');
    assert.equal(card.image, JPEG);
    assert.equal(p.controls.children[1].hidden, false);
    assert.match(p.toasts.at(-1).message, /Line saved\. 1 study cards\./);
    p.toasts.at(-1).options.action.onClick();
    assert.equal(p.stored().length, 0, 'Undo takes it back');
    p.feature.destroy();
    assert.equal(p.controls.children.length, 0);
});

test('with no caption line, or one long gone, nothing is saved and the toast says why', () => {
    const p = page();
    p.line.textContent = '';
    p.feature.init();
    assert.equal(p.feature.save(), null);
    assert.match(p.toasts.at(-1).message, /no caption line to save/);
    p.line.textContent = 'Old line';
    p.video.listeners.timeupdate();
    p.line.textContent = '';
    p.video.currentTime = 40;
    assert.equal(p.feature.save(), null, 'a line from half a minute ago is not the one meant');
    p.feature.destroy();
});

test('a line seeked back into, as Replay line does, is saved from where it shows again', () => {
    const p = page();
    p.feature.init();
    p.video.currentTime = 11.5;
    p.video.listeners.timeupdate();
    p.video.currentTime = 10;
    const card = p.feature.save();
    assert.ok(card, 'the line on screen is saved');
    assert.equal(card.front, 'Buenos días');
    assert.equal(card.time, 10);
    p.feature.destroy();
});

test('Export writes the CSV and the ZIP, and Delete saved cards can be undone', () => {
    const p = page();
    p.feature.init();
    p.video.listeners.timeupdate();
    p.feature.save();
    p.feature.exportCards();
    assert.deepEqual(p.files.map((file) => [file.name, file.type]), [
        ['astra-deck-study-cards-2027-01-01.csv', 'text/csv;charset=utf-8'],
        ['astra-deck-study-cards-2027-01-01-pictures.zip', 'application/zip']
    ]);
    assert.match(p.files[0].content, /<img src=""astra-card-[a-z0-9]+\.jpg"">/);
    assert.ok(p.files[1].content instanceof Uint8Array);
    assert.match(p.toasts.at(-1).message, /collection\.media/);
    p.toasts.at(-1).options.action.onClick();
    assert.equal(p.stored().length, 0);
    p.toasts.at(-1).options.action.onClick();
    assert.equal(p.stored().length, 1, 'Undo brings the cards back');
    p.feature.destroy();
});

test('Delete saved cards takes only the exported ones, and its Undo keeps cards saved since', () => {
    const p = page();
    p.feature.init();
    const saveLine = (text, time) => {
        p.line.textContent = text;
        p.video.currentTime = time;
        p.video.listeners.timeupdate();
        return p.feature.save();
    };
    saveLine('Uno', 10);
    p.feature.exportCards();
    const deleteSaved = p.toasts.at(-1).options.action.onClick;
    saveLine('Dos', 20);
    deleteSaved();
    assert.deepEqual(p.stored().map((card) => card.front), ['Dos'], 'a card saved after the export stays');
    const undo = p.toasts.at(-1).options.action.onClick;
    saveLine('Tres', 30);
    undo();
    assert.deepEqual(p.stored().map((card) => card.front), ['Uno', 'Dos', 'Tres']);
    p.feature.destroy();
});

test('Undo of Delete saved cards stops at the card limit instead of overfilling the store', () => {
    const p = page();
    p.feature.init();
    p.video.listeners.timeupdate();
    const saved = p.feature.save();
    p.feature.exportCards();
    p.toasts.at(-1).options.action.onClick();
    const undo = p.toasts.at(-1).options.action.onClick;
    const full = Array.from({ length: persisted.STUDY_CARD_LIMITS.maxCards }, (_, i) => ({ ...saved, id: `${saved.id}${i}`, image: '' }));
    p.setStored(full);
    undo();
    assert.equal(p.stored().length, full.length, 'the store stays at the limit');
    assert.match(p.toasts.at(-1).message, /Study cards are full/);
    p.feature.destroy();
});

test('the userscript saves text only and exports the CSV alone', () => {
    const p = page({ isExtension: false });
    p.feature.init();
    p.video.listeners.timeupdate();
    p.feature.save();
    assert.equal(p.stored()[0].image, '');
    p.feature.exportCards();
    assert.deepEqual(p.files.map((file) => file.name), ['astra-deck-study-cards-2027-01-01.csv']);
    assert.doesNotMatch(p.files[0].content, /<img/);
    p.feature.destroy();
});
