'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeTreeDocument } = require('../helpers/monolith');
require('../../extension/core/failure-copy.js');
const {
    createFrameDescribeFeature,
    cleanAnswer,
    buildPrompt,
    frameTime
} = require('../../extension/features/frame-describe/index.js');

const settle = () => new Promise((resolve) => setImmediate(resolve));

function el(doc, tag, { id = '', className = '' } = {}, ...children) {
    const node = doc.createElement(tag);
    if (id) node.id = id;
    if (className) node.className = className;
    node.append(...children);
    return node;
}

function onDeviceModel({ image = 'available', answers = [], seen }) {
    return {
        has: (kind) => kind === 'prompt',
        availability: async (_kind, options = {}) => {
            const wantsImage = (options.expectedInputs || []).some((input) => input.type === 'image');
            seen.checks.push(wantsImage ? 'image' : 'text');
            return wantsImage ? image : 'available';
        },
        pickLanguages: async () => ({
            availability: 'available',
            output: 'en',
            fellBack: false,
            options: {
                expectedInputs: [{ type: 'text', languages: ['en'] }],
                expectedOutputs: [{ type: 'text', languages: ['en'] }]
            }
        }),
        formatDownloadProgress: (_progress, label) => label,
        create: async (_kind, options) => {
            seen.options = options;
            return {
                prompt: async (input) => {
                    seen.prompts.push(input);
                    const next = answers.shift();
                    if (next instanceof Error) throw next;
                    return next;
                },
                destroy() { seen.destroyed += 1; }
            };
        }
    };
}

async function setup(options = {}) {
    const doc = fakeTreeDocument();
    const canvases = [];
    const create = doc.createElement.bind(doc);
    doc.createElement = (tag) => {
        const node = create(tag);
        if (tag === 'canvas') {
            node.draws = 0;
            node.getContext = () => ({ drawImage: () => { node.draws += 1; } });
            canvases.push(node);
        }
        return node;
    };
    const controls = el(doc, 'div', { className: 'ytp-right-controls' });
    const player = el(doc, 'div', { id: 'movie_player' }, controls);
    const heading = el(doc, 'h1');
    heading.textContent = 'Rebuilding a carburetor';
    const below = el(doc, 'div', { id: 'below' }, el(doc, 'ytd-watch-metadata', {}, heading));
    doc.body.append(el(doc, 'ytd-watch-flexy', {}, player, below));
    const video = {
        paused: false,
        currentTime: 83.4,
        videoWidth: 1920,
        videoHeight: 1080,
        pause() { this.paused = true; }
    };
    const seen = { checks: [], prompts: [], destroyed: 0 };
    const rules = {};
    const feature = createFrameDescribeFeature({
        document: doc,
        window: {},
        core: {
            ...globalThis.YTKitCore,
            localAi: onDeviceModel({ ...options, seen }),
            getMainVideoElement: () => video
        },
        addScopedMutationRule: (_id, selector, fn) => { rules.selector = selector; rules.mutation = fn; },
        addNavigateRule: (_id, fn) => { rules.navigate = fn; }
    });
    await feature.init();
    return { doc, feature, controls, below, video, seen, rules, canvases };
}

async function press(node, type = 'click') {
    for (const handler of node.listeners.get(type) || []) handler({ target: node, preventDefault() {} });
    for (let i = 0; i < 10; i += 1) await settle();
}

test('the Describe button only shows where the model takes pictures', async () => {
    const none = await setup({ image: 'unavailable' });
    assert.deepEqual(none.seen.checks, ['image']);
    assert.ok(!none.controls.querySelector('.ytkit-frame-describe-btn'), 'no button without image input');

    const page = await setup();
    assert.equal(page.rules.selector, '.ytp-right-controls');
    const button = page.controls.querySelector('.ytkit-frame-describe-btn');
    assert.ok(button && page.controls.children[0] === button, 'the button leads the right-hand controls');
    assert.equal(button.textContent, 'Describe');
});

test('a press pauses the video, sends the frame with the words, and the description lands in a polite live region', async () => {
    const page = await setup({ answers: ['**A man** turns a screwdriver on a carburetor. The label reads "JET 42".'] });
    await press(page.feature._button);
    assert.ok(page.video.paused, 'the video pauses first');
    assert.deepEqual(page.seen.options.expectedInputs.map((input) => input.type), ['text', 'image']);
    const [message] = page.seen.prompts[0];
    assert.equal(message.role, 'user');
    assert.deepEqual(message.content.map((part) => part.type), ['text', 'image']);
    assert.match(message.content[0].value, /^Video title: "Rebuilding a carburetor"\nPaused at 1:23\. Describe this frame\.$/);
    const [canvas] = page.canvases;
    assert.ok(message.content[1].value === canvas, 'the frame goes as a canvas');
    assert.deepEqual([canvas.width, canvas.height, canvas.draws], [1024, 576, 1]);

    const ui = page.feature._ui;
    assert.ok(page.below.children[0] === ui.panel, 'the panel sits right under the player');
    assert.ok(!ui.panel.hidden);
    assert.equal(ui.heading.textContent, 'Frame at 1:23');
    assert.equal(ui.text.getAttribute('role'), 'status');
    assert.equal(ui.text.textContent, 'A man turns a screwdriver on a carburetor. The label reads "JET 42".');
    assert.ok(!ui.form.hidden, 'a question can follow');
    assert.equal(page.feature._button.textContent, 'Describe');
});

test('one follow-up question is answered, then the field stays read-only', async () => {
    const page = await setup({ answers: ['A kitchen with a red kettle.', 'The kettle is red with a black handle.', 'unused'] });
    await press(page.feature._button);
    const ui = page.feature._ui;
    ui.input.value = '  What color is the kettle?  ';
    await press(ui.form, 'submit');
    assert.match(page.seen.prompts[1], /"What color is the kettle\?"/);
    assert.equal(ui.question.textContent, 'What color is the kettle?');
    assert.equal(ui.reply.textContent, 'The kettle is red with a black handle.');
    assert.equal(ui.reply.getAttribute('role'), 'status');
    ui.input.value = 'And the handle?';
    await press(ui.form, 'submit');
    assert.equal(page.seen.prompts.length, 2, 'a second question is not sent');
    assert.ok(ui.input.readOnly);
    assert.equal(ui.ask.getAttribute('aria-disabled'), 'true');

    ui.close.listeners.get('click').forEach((handler) => handler({}));
    assert.ok(ui.panel.hidden);
    assert.equal(page.seen.destroyed, 1, 'closing frees the session');
});

test('a frame the browser won\'t read says so, and the helpers tidy what comes back', async () => {
    const blocked = Object.assign(new Error('tainted'), { name: 'SecurityError' });
    const page = await setup({ answers: [blocked] });
    await press(page.feature._button);
    const ui = page.feature._ui;
    assert.equal(ui.text.textContent, 'This video\u2019s picture can\u2019t be read, so it can\u2019t be described.');
    assert.equal(ui.text.getAttribute('data-tone'), 'error');
    assert.ok(ui.form.hidden, 'no question without a description');

    assert.equal(cleanAnswer('# Scene\n- **Two** dogs\n\n\n\nrun.'), 'Scene\nTwo dogs\n\nrun.');
    assert.equal(frameTime(3725), '1:02:05');
    assert.match(buildPrompt({ videoTitle: 'x', time: '0:05', output: 'ja' }), /Write in the language with the code "ja"\.$/);
});
