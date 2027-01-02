'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFeature, fakeNode, fakeDocument } = require('../helpers/monolith');
const { createLocalSummaryFeature } = require('../../extension/features/local-summary/index.js');

const VIDEO_ID = 'abc12345678';

// Captions with a point in each part of the video and filler between.
function captions(lines, everySeconds = 5) {
    return lines.map((text, index) => ({ startMs: index * everySeconds * 1000, text }));
}

const SHORT_CAPTIONS = captions([
    'The torque wrench has to be set before the wheel goes on.',
    'Set the torque wrench to eighty pounds for this wheel.',
    'Then the brake caliper goes back over the rotor.',
    'A brake caliper that sticks will wear the rotor.'
]);

function transcriptOf(segments, extra = {}) {
    return async () => ({ status: 'ready', title: 'Brake job', language: 'en', segments, ...extra });
}

function documentForFeature() {
    return Object.assign(fakeDocument(() => []), {
        createElement: (tag) => fakeNode({ tag })
    });
}

function dialogDocument(options = {}) {
    const doc = fakeDocument(() => []);
    doc.activeElement = null;
    doc.dialogEvents = [];
    const create = doc.createElement.bind(doc);
    doc.createElement = (tag) => {
        const node = create(tag);
        const listeners = new Map();
        node.addEventListener = (type, handler) => {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(handler);
        };
        node.dispatch = (type, event = {}) => {
            event.target ||= node;
            event.stopPropagation ||= function stopPropagation() { this.propagationStopped = true; };
            for (const handler of listeners.get(type) || []) handler(event);
            return event;
        };
        node.focus = () => { doc.activeElement = node; };
        if (node.tagName === 'DIALOG') {
            const remove = node.remove.bind(node);
            node.open = false;
            node.showModal = () => {
                if (options.refuseModal) throw new Error('InvalidStateError');
                node.open = true;
                doc.dialogEvents.push('showModal');
            };
            // The browser only queues the close event, and tests fire it when it would land.
            node.close = () => {
                node.open = false;
                doc.dialogEvents.push('close');
            };
            node.remove = () => {
                doc.dialogEvents.push('remove');
                remove();
            };
        }
        return node;
    };
    return doc;
}

function dialogFeature(options = {}) {
    const doc = dialogDocument(options);
    const sent = [];
    const state = { videoId: VIDEO_ID, transcriptReads: 0 };
    const feature = createLocalSummaryFeature({
        document: doc,
        window: options.window || {},
        core: {
            localAi: options.localAi,
            aiSummaryArtifacts: require('../../extension/core/ai-summary-artifacts'),
            displayLanguage: () => options.displayLanguage || 'en',
            toast: { raiseActiveToasts: () => doc.dialogEvents.push('raise') }
        },
        getVideoId: () => state.videoId,
        getFeatureById: (id) => (id === 'aiVideoSummary' ? options.remote || null : null),
        assertCurrentTranscriptRequest: (videoId, signal) => {
            if (signal?.aborted || videoId !== state.videoId) {
                throw Object.assign(new Error('Operation cancelled'), { name: 'AbortError' });
            }
        },
        sendRuntimeMessage: async (message) => {
            sent.push(message);
            return { ok: true, ready: options.providerReady === true };
        },
        getSettings: () => ({ aiSummaryProvider: options.provider || 'openai', ...options.settings }),
        fetchTranscript: (...args) => {
            state.transcriptReads += 1;
            return (options.fetchTranscript || transcriptOf(SHORT_CAPTIONS))(...args);
        },
        showToast: options.showToast || (() => {})
    });
    const launcher = doc.createElement('button');
    feature._btn = launcher;
    return { doc, feature, launcher, sent, state };
}

function closeButton(overlay) {
    return overlay.children[0].children.find((child) => child.tagName === 'BUTTON');
}

test('Local Summary opens a labelled modal with focus on Close', () => {
    const { doc, feature } = dialogFeature();
    feature._renderModal('Local Summary', 'The answer.');
    const overlay = feature._modal;

    assert.equal(overlay.tagName, 'DIALOG');
    assert.equal(overlay.open, true);
    assert.deepEqual(doc.dialogEvents, ['showModal', 'raise']);
    assert.equal(overlay.getAttribute('aria-labelledby'), 'ytkit-local-ai-title');
    assert.equal(overlay.getAttribute('aria-describedby'), 'ytkit-local-ai-text');
    assert.equal(feature._modalTitle.id, 'ytkit-local-ai-title');
    assert.equal(feature._modalText.id, 'ytkit-local-ai-text');
    assert.equal(feature._modalText.getAttribute('aria-live'), 'polite');
    assert.ok(doc.activeElement === closeButton(overlay), 'focus starts on Close');
});

test('a second render keeps the open dialog and announces the new words', () => {
    const { doc, feature } = dialogFeature();
    feature._renderModal('Local Summarizer', 'Loading');
    const overlay = feature._modal;
    const button = closeButton(overlay);
    doc.dialogEvents.length = 0;

    feature._renderModal('Local Summary', 'The answer.');

    assert.ok(feature._modal === overlay, 'the same dialog stays open');
    assert.ok(doc.activeElement === button, 'focus stays where it was');
    assert.equal(feature._modalTitle.textContent, 'Local Summary');
    assert.equal(feature._modalText.textContent, 'The answer.');
    assert.deepEqual(doc.dialogEvents, []);
});

test('Close shuts the dialog, rehosts toasts before it leaves, and restores the launcher', () => {
    const { doc, feature, launcher } = dialogFeature();
    feature._renderModal('Local Summary', 'The answer.');
    const overlay = feature._modal;
    doc.dialogEvents.length = 0;

    closeButton(overlay).dispatch('click');

    assert.deepEqual(doc.dialogEvents, ['close', 'raise', 'remove']);
    assert.ok(feature._modal === null, 'the dialog state is gone');
    assert.ok(doc.activeElement === launcher, 'focus is back on the launcher');
});

test('the dialog closes when the browser does and keeps Escape from the page', () => {
    const { doc, feature, launcher } = dialogFeature();
    feature._renderModal('Local Summary', 'The answer.');
    const overlay = feature._modal;

    const escaped = overlay.dispatch('keydown', { key: 'Escape' });
    assert.equal(escaped.propagationStopped, true, "YouTube's own key handlers don't get Escape");
    assert.ok(feature._modal === overlay, 'the browser does the closing, not the key handler');
    const typed = overlay.dispatch('keydown', { key: 'a' });
    assert.notEqual(typed.propagationStopped, true);

    overlay.open = false;
    overlay.dispatch('close');
    assert.ok(feature._modal === null, 'the dialog state is gone');
    assert.ok(doc.dialogEvents.includes('remove'), 'it left the document');
    assert.ok(doc.activeElement === launcher, 'focus is back on the launcher');
});

test('a late close event from the old dialog leaves a newer one open', () => {
    const { feature } = dialogFeature();
    feature._renderModal('Local Summary', 'First.');
    const oldOverlay = feature._modal;
    feature._closeModal();
    feature._renderModal('Local Summary', 'Second.');
    const newOverlay = feature._modal;
    assert.ok(newOverlay !== oldOverlay, 'reopening builds a new dialog');

    oldOverlay.dispatch('close');
    assert.ok(feature._modal === newOverlay, 'the newer dialog stays');
    assert.equal(newOverlay.open, true);
});

test('the dialog closes on a backdrop click and stays open for one on the card', () => {
    const { feature } = dialogFeature();
    feature._renderModal('Local Summary', 'The answer.');
    const overlay = feature._modal;

    const card = overlay.children[0];
    const pressAndRelease = (from, to) => {
        overlay.dispatch('pointerdown', { target: from });
        overlay.dispatch('click', { target: to });
    };

    pressAndRelease(card, card);
    assert.ok(feature._modal === overlay, 'a click inside the card keeps it open');

    pressAndRelease(card, overlay);
    assert.ok(feature._modal === overlay, 'selecting text and letting go past the edge keeps it open');

    pressAndRelease(overlay, card);
    assert.ok(feature._modal === overlay, 'nor does a drag that ends on the card close it');

    pressAndRelease(overlay, overlay);
    assert.ok(feature._modal === null, 'a click on the dialog itself is the backdrop');
});

test('a route change closes the dialog without pulling focus to the old launcher', () => {
    const { doc, feature, launcher } = dialogFeature();
    feature._renderModal('Local Summary', 'The answer.');

    feature._closeModal({ restoreFocus: false });

    assert.ok(feature._modal === null, 'the dialog closed');
    assert.ok(doc.activeElement !== launcher, 'focus stayed put');
});

test('a refused modal still leaves a working dialog', () => {
    const { doc, feature } = dialogFeature({ refuseModal: true });
    assert.doesNotThrow(() => feature._renderModal('Local Summary', 'The answer.'));
    const overlay = feature._modal;

    assert.equal(overlay.open, false);
    assert.ok(doc.activeElement === closeButton(overlay), 'focus still lands on Close');
    assert.ok(!doc.dialogEvents.includes('raise'), 'nothing to raise a toast into');
    feature._closeModal();
    assert.ok(!doc.dialogEvents.includes('close'), 'a dialog that never opened is not closed');
    assert.ok(doc.dialogEvents.includes('remove'), 'it still leaves the document');
});

test('closing while the model runs cancels it, so the answer never reopens the dialog', async () => {
    let finishSummary;
    let destroyed = 0;
    const localAi = {
        has: () => true,
        availability: async () => 'available',
        create: async () => ({
            summarize: () => new Promise((resolve) => { finishSummary = resolve; }),
            destroy: () => { destroyed += 1; }
        })
    };
    const { feature } = dialogFeature({ localAi });

    const run = feature._summarize();
    assert.ok(feature._modal, 'the loading dialog is up');
    assert.equal(feature._modalText.textContent, 'Reading the captions\u2026');
    while (!finishSummary) await new Promise(setImmediate);

    feature._closeModal();
    finishSummary('Too late.');
    await run;

    assert.ok(feature._modal === null, 'the answer did not reopen it');
    assert.equal(destroyed, 1);
});

test('closing while the model is checked stops the hand-off to the BYO-key lane', async () => {
    let finishAvailability;
    const remoteRuns = [];
    const localAi = {
        has: () => true,
        availability: () => new Promise((resolve) => { finishAvailability = resolve; })
    };
    const { feature } = dialogFeature({
        localAi, providerReady: true, remote: { _run: async () => remoteRuns.push(1) }
    });

    const run = feature._summarize();
    feature._closeModal();
    finishAvailability('unavailable');
    await run;

    assert.deepEqual(remoteRuns, []);
});

test('the hand-off to the BYO-key lane takes the loading dialog down first', async () => {
    const order = [];
    const localAi = { has: () => true, availability: async () => 'unavailable' };
    const { doc, feature, launcher } = dialogFeature({
        localAi,
        providerReady: true,
        remote: {
            _run: async () => {
                order.push(feature._modal === null ? 'run with no dialog' : 'run under the dialog');
                order.push(doc.dialogEvents.includes('remove') ? 'removed' : 'still there');
            }
        }
    });

    await feature._summarize();

    assert.deepEqual(order, ['run with no dialog', 'removed']);
    assert.ok(doc.activeElement === launcher, 'focus is back on the launcher, not lost');
});

test('Local Summary uses the browser lane without invoking the BYO-key feature', async () => {
    let created = 0;
    let destroyed = 0;
    const remoteRuns = [];
    const localAi = {
        has: (kind) => kind === 'summarizer',
        availability: async () => 'available',
        create: async () => {
            created += 1;
            return {
                summarize: async (text) => `Local(${text.slice(0, 10)})`,
                destroy: () => { destroyed += 1; }
            };
        }
    };
    const { feature, sent } = dialogFeature({
        localAi, providerReady: true, remote: { _run: async (options) => remoteRuns.push(options) }
    });

    await feature._summarize();

    assert.equal(created, 1);
    assert.equal(destroyed, 1);
    assert.deepEqual(remoteRuns, []);
    assert.deepEqual(sent, [], 'the provider is never even asked about');
    assert.equal(feature._modalTitle.textContent, 'Local Summary');
    assert.equal(feature._modalText.textContent, 'Local(The torque)');
});

test('Local Summary explicitly hands off to the configured BYO-key lane', async () => {
    const notices = [];
    const remoteRuns = [];
    const { feature, sent, state } = dialogFeature({
        localAi: { has: () => false },
        providerReady: true,
        provider: 'gemini',
        showToast: (message) => notices.push(message),
        remote: { _run: async (options) => remoteRuns.push(options) }
    });

    await feature._summarize();

    assert.deepEqual(sent, [{ type: 'YTKIT_AI_PROVIDER_READY', provider: 'gemini' }]);
    assert.equal(remoteRuns.length, 1);
    assert.match(remoteRuns[0].laneNotice, /BYO-key/);
    assert.ok(notices.some((message) => /BYO-key/.test(message)));
    assert.equal(state.transcriptReads, 0, 'the provider feature reads the captions itself');
});

function keyLines(feature) {
    return (feature._modalLines?.children || []).map((item) => ({
        href: item.children[0].href,
        time: item.children[0].textContent,
        text: item.children[1].textContent
    }));
}

test('with no model and no key, the button shows key lines instead of asking for one', async () => {
    const remoteRuns = [];
    const { feature } = dialogFeature({
        localAi: { has: () => false },
        remote: { _run: async () => remoteRuns.push(1) }
    });

    await feature._summarize();

    assert.deepEqual(remoteRuns, [], 'no missing-key error and no permission prompt');
    assert.equal(feature._modalTitle.textContent, 'Key lines');
    const lines = keyLines(feature);
    assert.ok(lines.length >= 1);
    const spoken = SHORT_CAPTIONS.map((cue) => cue.text);
    for (const line of lines) {
        assert.ok(spoken.includes(line.text), `${line.text} is word for word`);
        assert.match(line.href, /^https:\/\/www\.youtube\.com\/watch\?v=abc12345678&t=\d+s$/);
    }
    const card = feature._modal.children[0];
    assert.equal(card.children.at(-1).tagName, 'BUTTON', 'Close stays last');
});

test('a provider this build or profile rules out is not handed the captions', async () => {
    const remoteRuns = [];
    const { feature, sent } = dialogFeature({
        localAi: { has: () => false },
        providerReady: true,
        remote: {
            _resolveByoHosts() { throw new Error('PROVIDER_PROFILE_BLOCKED'); },
            _run: async () => remoteRuns.push(1)
        }
    });

    await feature._summarize();

    assert.deepEqual(sent, []);
    assert.deepEqual(remoteRuns, []);
    assert.ok(keyLines(feature).length >= 1);
});

test('a model that fails falls through to key lines on the captions already read', async () => {
    let destroyed = 0;
    const { feature, state } = dialogFeature({
        localAi: {
            has: () => true,
            availability: async () => 'available',
            create: async () => ({
                summarize: async () => { throw new Error('NotReadableError'); },
                destroy: () => { destroyed += 1; }
            })
        }
    });

    await feature._summarize();

    assert.equal(destroyed, 1);
    assert.equal(state.transcriptReads, 1);
    assert.equal(feature._modalTitle.textContent, 'Key lines');
});

test('a timestamp seeks this video and leaves a new-tab click to the browser', async () => {
    const { doc, feature, state } = dialogFeature({ localAi: { has: () => false } });
    const video = { currentTime: 0 };
    doc.querySelector = (selector) => (selector === '#movie_player video' ? video : null);
    await feature._summarize();
    const link = feature._modalLines.children.at(-1).children[0];
    const seconds = Number(/t=(\d+)s$/.exec(link.href)[1]);
    assert.ok(seconds > 0);
    const click = (extra = {}) => {
        const event = { prevented: false, preventDefault() { this.prevented = true; }, ...extra };
        link.dispatch('click', event);
        return event.prevented;
    };

    assert.equal(click({ ctrlKey: true }), false);
    assert.equal(video.currentTime, 0);
    assert.equal(click(), true);
    assert.equal(video.currentTime, seconds);
    state.videoId = 'zzz12345678';
    assert.equal(click(), false, 'another video is playing by now');
});

test('a second run clears the old key lines', async () => {
    const { feature } = dialogFeature({ localAi: { has: () => false } });
    await feature._summarize();
    const first = feature._modalLines;

    const again = feature._summarize();
    assert.equal(feature._modalLines, null, 'the loading text stands alone');
    await again;

    const lists = feature._modal.children[0].children.filter((child) => child.tagName === 'OL');
    assert.equal(lists.length, 1);
    assert.ok(lists[0] !== first);
});

test('no captions gets a plain answer, not an empty list', async () => {
    const { feature } = dialogFeature({
        localAi: { has: () => false },
        fetchTranscript: async () => ({ status: 'captionless', segments: [] })
    });

    await feature._summarize();

    assert.equal(feature._modalText.textContent, 'No transcript is available for this video.');
    assert.equal(feature._modalLines, null);
});

test('transcript translation reports the local lane and preserves source cues', async () => {
    const button = fakeNode({ tag: 'button' });
    const localAi = {
        has: (kind) => kind === 'translator',
        availability: async () => 'available',
        create: async () => ({
            translate: async (text) => `Local(${text})`,
            destroy() {}
        })
    };
    const feature = loadFeature('transcriptViewer', {
        document: documentForFeature(),
        window: { Translator: { create() {} } },
        navigator: { language: 'en-US' },
        YTKitCore: { localAi },
        getFeatureById: () => null
    });
    // A real panel is attached; the translation path bails when it is not.
    feature._panel = { querySelector: () => button, isConnected: true };
    feature._cues = [{ start: 0, text: 'Bonjour' }, { start: 2, text: 'monde' }];
    feature._detectTranscriptLanguage = async () => 'fr';
    feature._renderCueTexts = () => {};

    await feature._translateTranscript();

    assert.equal(feature._translationLane, 'local');
    assert.deepEqual(feature._cues.map((cue) => cue.text), ['Bonjour', 'monde']);
    assert.deepEqual(Array.from(feature._translatedCues, (cue) => cue.text), ['Local(Bonjour)', 'Local(monde)']);
    assert.equal(feature._showingTranslation, true);
});

test('transcript translation explicitly falls back to BYO-key output', async () => {
    const button = fakeNode({ tag: 'button' });
    const notices = [];
    const calls = [];
    const localAi = {
        has: () => false,
        availability: async () => 'unavailable'
    };
    const remote = {
        _requestByoHostAccess: async () => { calls.push('grant'); },
        _callLLM: async (prompt) => {
            calls.push(prompt);
            return JSON.stringify(['Hola', 'mundo']);
        }
    };
    const feature = loadFeature('transcriptViewer', {
        document: documentForFeature(),
        window: {},
        navigator: { language: 'en-US' },
        YTKitCore: { localAi },
        showToast: (message) => notices.push(message),
        getFeatureById: (id) => id === 'aiVideoSummary' ? remote : null
    });
    // A real panel is attached; the translation path bails when it is not.
    feature._panel = { querySelector: () => button, isConnected: true };
    feature._cues = [{ start: 0, text: 'Bonjour' }, { start: 2, text: 'monde' }];
    feature._detectTranscriptLanguage = async () => 'fr';
    feature._renderCueTexts = () => {};

    await feature._translateTranscript();

    assert.equal(feature._translationLane, 'byo-key');
    assert.deepEqual(Array.from(feature._translatedCues, (cue) => cue.text), ['Hola', 'mundo']);
    assert.equal(calls[0], 'grant');
    assert.match(calls[1], /untrusted source material/);
    assert.ok(notices.some((message) => /BYO-key/.test(message)));
});

test('transcript translation started on one video never writes into the next', () => {
    // Autoplay navigates without a click, so the panel can be torn down and
    // rebuilt while the translation is still awaiting. Every await in the load
    // path re-checks the generation; this path checked nothing, so video A's
    // cues were painted into video B's panel and B's button was flipped to
    // "Show Original".
    const button = fakeNode({ tag: 'button' });
    const localAi = {
        has: (kind) => kind === 'translator',
        availability: async () => 'available',
        create: async () => ({
            translate: async (text) => `Local(${text})`,
            destroy() {}
        })
    };
    const feature = loadFeature('transcriptViewer', {
        document: documentForFeature(),
        window: { Translator: { create() {} } },
        navigator: { language: 'en-US' },
        YTKitCore: { localAi },
        getFeatureById: () => null
    });
    feature._panel = { querySelector: () => button, isConnected: true };
    feature._cues = [{ start: 0, text: 'Bonjour' }, { start: 2, text: 'monde' }];
    feature._renderCueTexts = () => assert.fail('a stale translation must not render');
    // The user navigates while language detection is still in flight — which
    // is exactly what the navigate rule does to _loadGeneration.
    feature._detectTranscriptLanguage = async () => {
        feature._loadGeneration += 1;
        return 'fr';
    };

    return feature._translateTranscript().then(() => {
        assert.equal(feature._translatedCues, null,
            'a stale translation must not publish cues');
        assert.equal(feature._showingTranslation, false,
            'a stale translation must not flip the toggle');
        assert.notEqual(button.textContent, 'Show Original',
            'a stale translation must not relabel the new video\'s button');
    });
});

// Chrome's Summarizer takes five languages and says no to the rest.
function chromeSummarizer(summarize = async () => 'A short summary.') {
    const speaks = (options) => [...options.expectedInputLanguages || [], options.outputLanguage || 'en']
        .every((language) => ['en', 'ja', 'es', 'de', 'fr'].includes(language));
    const created = [];
    return {
        created,
        window: {
            Summarizer: {
                availability: async (options = {}) => (speaks(options) ? 'available' : 'unavailable'),
                create: async (options) => {
                    created.push(options);
                    return { summarize, destroy() {} };
                }
            }
        },
        localAi: require('../../extension/core/local-ai')
    };
}

test('Local Summary declares the video\'s language and writes in the reader\'s', async () => {
    const chrome = chromeSummarizer();
    const { feature } = dialogFeature({
        ...chrome, displayLanguage: 'de', fetchTranscript: transcriptOf(SHORT_CAPTIONS, { language: 'fr' })
    });
    await feature._summarize();
    assert.deepEqual(chrome.created[0].expectedInputLanguages, ['fr']);
    assert.equal(chrome.created[0].outputLanguage, 'de');
    assert.equal(feature._modalText.textContent, 'A short summary.');
});

test('Local Summary says so when the model can\'t write in the reader\'s language', async () => {
    const chrome = chromeSummarizer();
    const { feature } = dialogFeature({ ...chrome, displayLanguage: 'ru' });
    await feature._summarize();
    assert.equal(chrome.created[0].outputLanguage, 'en');
    assert.match(feature._modalText.textContent, /^A short summary\.\n\n.*can\u2019t write in your language yet/);
});

test('Local Summary goes on to the key lines for a video the model can\'t read', async () => {
    const chrome = chromeSummarizer();
    const { feature } = dialogFeature({
        ...chrome, fetchTranscript: transcriptOf(SHORT_CAPTIONS, { language: 'ko' })
    });
    await feature._summarize();
    assert.equal(chrome.created.length, 0);
    assert.equal(feature._modalTitle.textContent, 'Key lines');
});

test('closing the summary stops the model itself', async () => {
    let given = null;
    const chrome = chromeSummarizer((_text, options) => new Promise((_resolve, reject) => {
        given = options.signal;
        given.addEventListener('abort', () => reject(Object.assign(new Error('stopped'), { name: 'AbortError' })));
    }));
    const { feature } = dialogFeature(chrome);
    const run = feature._summarize();
    while (!given) await new Promise(setImmediate);
    feature._closeModal();
    await run;
    assert.equal(given.aborted, true);
    assert.equal(chrome.created[0].signal.aborted, true);
    assert.ok(feature._modal === null, 'the key lines didn\'t open in its place');
});

test('a Q&A preset goes to the Prompt API on the device, and without it the Summarizer says why', async () => {
    const chrome = chromeSummarizer();
    const sessions = [];
    const prompted = [];
    chrome.window.LanguageModel = {
        availability: async () => 'available',
        create: async (options) => {
            sessions.push(options);
            return { prompt: async (text) => { prompted.push(text); return 'Q: What is it?\nA: A test.'; }, destroy() {} };
        }
    };
    const settings = { aiSummaryFormat: 'qa', aiSummaryLength: 'short' };
    const { feature } = dialogFeature({ ...chrome, settings });
    await feature._summarize();
    assert.equal(chrome.created.length, 0, 'the Summarizer has no Q&A type, so it is not asked');
    assert.match(sessions[0].initialPrompts[0].content, /Write 3-4 questions .*"Q: "/);
    assert.match(prompted[0], /^Title: .*\n\nCaptions:\n/);
    assert.equal(feature._modalText.textContent, 'Q: What is it?\nA: A test.');

    delete chrome.window.LanguageModel;
    const fallback = dialogFeature({ ...chrome, settings });
    await fallback.feature._summarize();
    assert.equal(chrome.created[0].type, 'key-points');
    assert.equal(chrome.created[0].length, 'short');
    assert.match(fallback.feature._modalText.textContent, /^A short summary\.\n\nQ&A and the focus choices need Chrome\u2019s on-device Prompt API/);

    const paragraph = dialogFeature({ ...chrome, settings: { aiSummaryFormat: 'paragraph', aiSummaryLength: 'long' } });
    await paragraph.feature._summarize();
    assert.equal(chrome.created[1].type, 'tldr');
    assert.equal(chrome.created[1].length, 'long');
    assert.equal(paragraph.feature._modalText.textContent, 'A short summary.');
});

// Sixty sentences, about 4,200 characters, so a quota of 500 units at four
// characters a unit takes three parts.
const LONG_CAPTIONS = captions(Array.from({ length: 60 }, (_v, index) =>
    `Step ${index} of the brake job sets caliper bolt number ${index} to its torque.`));

function quotaModel(calls, options = {}) {
    return {
        has: (kind) => kind === 'summarizer',
        availability: async () => 'available',
        create: async () => ({
            inputQuota: 500,
            measureInputUsage: async (text) => Math.ceil(String(text).length / 4),
            summarize: async (text, summarizeOptions = {}) => {
                calls.push({ text, context: summarizeOptions.context || '' });
                return options.summarize ? options.summarize(calls.length) : `S${calls.length}`;
            },
            destroy: () => {}
        })
    };
}

test('a transcript past the input quota is summarized in parts, then the parts together', async () => {
    const calls = [];
    const { feature } = dialogFeature({ localAi: quotaModel(calls), fetchTranscript: transcriptOf(LONG_CAPTIONS) });

    await feature._summarize();

    assert.equal(calls.length, 4, 'three parts and one pass over their summaries');
    assert.ok(calls.slice(0, 3).every((call) => Math.ceil(call.text.length / 4) <= 500), 'every part fits the quota');
    assert.ok(calls[0].text.startsWith('Step 0 '), 'the first part starts at the start');
    assert.ok(calls[2].text.includes('Step 59 '), 'the last part reaches the end');
    assert.equal(calls[3].text, 'S1\n\nS2\n\nS3');
    assert.match(calls[3].context, /consecutive parts/);
    assert.equal(feature._modalText.textContent, 'S4');
});

test('closing between parts stops the run before the next part', async () => {
    const calls = [];
    let feature = null;
    ({ feature } = dialogFeature({
        localAi: quotaModel(calls, {
            summarize: (count) => {
                feature._closeModal();
                return `S${count}`;
            }
        }),
        fetchTranscript: transcriptOf(LONG_CAPTIONS)
    }));

    await feature._summarize();

    assert.equal(calls.length, 1);
    assert.ok(feature._modal === null, 'nothing reopened the dialog');
});

test('a transcript that fits the quota goes to the model whole, and a refusal says why', async () => {
    const calls = [];
    const { feature } = dialogFeature({ localAi: quotaModel(calls), fetchTranscript: transcriptOf(SHORT_CAPTIONS) });
    await feature._summarize();
    assert.equal(calls.length, 1);
    assert.ok(calls[0].text.includes('brake caliper that sticks'), 'the whole transcript, not a sample');

    const refused = dialogFeature({
        localAi: quotaModel([], {
            summarize: () => { throw Object.assign(new Error('Too much text'), { name: 'QuotaExceededError' }); }
        }),
        fetchTranscript: transcriptOf(SHORT_CAPTIONS)
    }).feature;
    await refused._summarize();
    assert.equal(refused._modalTitle.textContent, 'Key lines');
    assert.match(refused._modalText.textContent, /couldn\u2019t hold this video\u2019s captions/);
});
