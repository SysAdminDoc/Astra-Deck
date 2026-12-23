'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vault = require('../extension/core/credential-vault');
const { loadDeclarationsFrom } = require('./helpers/monolith');
const { sources } = require('./helpers/source');

const { resolveAiModel, resolveAiEndpoint, buildAiPayload, readAiAnswer, retireDefaultAiModel } = vault;

const OPENAI = 'https://api.openai.com/v1/chat/completions';
const ANTHROPIC = 'https://api.anthropic.com/v1/messages';

test('an empty model box means the chosen provider\'s own model', () => {
    const picked = ['openai', 'anthropic', 'gemini'].map((provider) => resolveAiModel(provider, ''));
    assert.equal(new Set(picked).size, 3, 'no two providers share a model');
    assert.ok(picked.every(Boolean));
    assert.match(picked[1], /^claude-/);
    assert.match(picked[2], /^gemini-/);
    assert.equal(resolveAiModel('ollama', '  '), '', 'only the machine knows what is installed');
    assert.equal(resolveAiModel('anthropic', ' claude-opus-5-6 '), 'claude-opus-5-6');
});

test('an address nobody typed follows the provider, and Gemini\'s follows the model', () => {
    assert.equal(resolveAiEndpoint('anthropic', OPENAI, 'claude-haiku-5-5'), ANTHROPIC);
    assert.equal(resolveAiEndpoint('openai', '', 'gpt-6-luna'), OPENAI);
    const retired = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
    for (const typed of ['', OPENAI, retired]) {
        assert.equal(resolveAiEndpoint('gemini', typed, 'gemini-2.5-pro'),
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent');
    }
    const own = 'https://generativelanguage.googleapis.com/v1/models/my-tuned:generateContent';
    assert.equal(resolveAiEndpoint('gemini', own, 'gemini-2.5-pro'), own, 'a typed address is left alone');
    assert.ok(!resolveAiEndpoint('gemini', '', '../../../v1/secrets').includes('/../'));
});

test('each provider gets the fields it accepts', () => {
    const openai = buildAiPayload('openai', resolveAiModel('openai', ''), 'hi');
    assert.ok(openai.max_completion_tokens > 1500);
    assert.ok(!('max_tokens' in openai), 'the GPT-6 models refuse max_tokens');
    assert.equal(openai.reasoning_effort, 'none');
    const typed = buildAiPayload('openai', 'gpt-6-sol', 'hi');
    assert.ok(!('reasoning_effort' in typed), 'some models refuse none');
    assert.ok(typed.max_completion_tokens > openai.max_completion_tokens, 'thinking spends the same limit');

    assert.deepEqual(buildAiPayload('anthropic', resolveAiModel('anthropic', ''), 'hi').thinking, { type: 'disabled' });
    assert.ok(!('thinking' in buildAiPayload('anthropic', 'claude-opus-5-6', 'hi')));

    const ollama = buildAiPayload('ollama', '', 'hi');
    assert.ok(ollama.max_tokens && !('max_completion_tokens' in ollama));
    assert.deepEqual(buildAiPayload('gemini', 'gemini-2.5-pro', 'hi'), { contents: [{ parts: [{ text: 'hi' }] }] });
});

test('the answer is found by its type, past any thinking that comes first', () => {
    assert.equal(readAiAnswer('anthropic', {
        stop_reason: 'end_turn',
        content: [{ type: 'thinking', thinking: 'hmm' }, { type: 'text', text: '{"a":1}' }]
    }), '{"a":1}');
    assert.equal(readAiAnswer('gemini', {
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'hmm', thought: true }, { text: 'yes' }] } }]
    }), 'yes');
    assert.equal(readAiAnswer('openai', { choices: [{ finish_reason: 'stop', message: { content: 'yes' } }] }), 'yes');
});

test('a missing answer says why', () => {
    const codeOf = (provider, data) => {
        try { readAiAnswer(provider, data); return 'answered'; } catch (error) { return error.code; }
    };
    const chat = (finish_reason, message) => ({ choices: [{ finish_reason, message }] });
    assert.equal(codeOf('openai', chat('length', { content: '' })), 'AI_ANSWER_CUT_OFF');
    assert.equal(codeOf('ollama', chat('length', { content: '{"summary":"half' })), 'AI_ANSWER_CUT_OFF');
    assert.equal(codeOf('openai', chat('stop', { content: null, refusal: 'No.' })), 'AI_ANSWER_REFUSED');
    assert.equal(codeOf('anthropic', { stop_reason: 'refusal', content: [] }), 'AI_ANSWER_REFUSED');
    assert.equal(codeOf('anthropic', { stop_reason: 'max_tokens', content: [{ type: 'thinking' }] }), 'AI_ANSWER_CUT_OFF');
    assert.equal(codeOf('gemini', { promptFeedback: { blockReason: 'OTHER' } }), 'AI_ANSWER_REFUSED');
    for (const provider of ['openai', 'anthropic', 'gemini', 'ollama']) {
        assert.equal(codeOf(provider, null), 'AI_ANSWER_EMPTY');
        assert.equal(codeOf(provider, {}), 'AI_ANSWER_EMPTY');
    }
});

test('a profile holding a default Astra has retired goes back to the current one', () => {
    assert.equal(retireDefaultAiModel({ aiSummaryModel: 'gpt-4o-mini' }).aiSummaryModel, '');
    assert.equal(retireDefaultAiModel({ aiSummaryModel: 'llama3.2:3b' }).aiSummaryModel, 'llama3.2:3b');
});

function worker(fetchStub, origin = 'chrome-extension://abcdefghijklmnop') {
    return loadDeclarationsFrom(sources.background,
        ['ollamaOriginValue', 'ollamaRefusal', 'firstOllamaModel', 'performAiSummaryRequest'], {
            ext: { runtime: { getURL: () => `${origin}/` } },
            YTKitCore: { validateAiProviderEndpoint: vault.validateProviderEndpoint },
            _credentialVault: { get: async () => '' },
            MAX_AI_REQUEST_BYTES: 1e6,
            MAX_AI_RESPONSE_BYTES: 1e6,
            MAX_FETCH_TIMEOUT_MS: 1000,
            TextEncoder, AbortController, URL, setTimeout, clearTimeout,
            requireRuntimeOptionalHostGrant: async () => {},
            readTextBounded: async (response) => ({ text: await response.text() }),
            fetch: fetchStub
        });
}

const ask = (api, model = '') => api.performAiSummaryRequest({
    provider: 'ollama',
    endpoint: 'http://127.0.0.1:11434/v1/chat/completions',
    payload: buildAiPayload('ollama', model, 'hi')
});

test('Ollama answers with the first installed chat model when none is named', async () => {
    const sent = [];
    const api = worker(async (url, init = {}) => {
        if (url.endsWith('/api/tags')) {
            return Response.json({ models: [{ name: 'nomic-embed-text' }, { name: 'qwen3:8b' }, { name: 'llama3' }] });
        }
        sent.push(JSON.parse(init.body));
        return Response.json({ model: 'qwen3:8b' });
    });
    await ask(api);
    await ask(api, 'llama3');
    assert.deepEqual(sent.map((body) => body.model), ['qwen3:8b', 'llama3']);
});

test('Ollama with nothing installed says so instead of asking for a model that is not there', async () => {
    const api = worker(async () => Response.json({ models: [] }));
    await assert.rejects(ask(api), { code: 'AI_NO_LOCAL_MODEL' });
});

test('an Ollama refusal names the address to allow, whichever call it refuses', async () => {
    const refused = async () => new Response('', { status: 403 });
    for (const model of ['', 'llama3']) {
        await assert.rejects(ask(worker(refused), model), {
            code: 'AI_ORIGIN_REFUSED',
            detail: 'chrome-extension://abcdefghijklmnop'
        });
    }
    // The userscript has no address of its own to name.
    await assert.rejects(ask(worker(refused, 'https://www.youtube.com'), 'llama3'), {
        code: 'AI_ORIGIN_REFUSED',
        detail: 'chrome-extension://*,moz-extension://*'
    });
});

function fixButton(error, { reply = { ok: true }, clipboard = async () => {} } = {}) {
    const log = { sent: [], toasts: [], copied: [] };
    const { aiFailureAction } = loadDeclarationsFrom(sources.ytkit, ['aiFailureAction'], {
        document: { createElement: () => ({ addEventListener(_type, run) { this.click = run; } }) },
        navigator: { clipboard: { writeText: async (text) => { log.copied.push(text); await clipboard(); } } },
        sendRuntimeMessage: async (message) => { log.sent.push(message.type); return reply; },
        showToast: (message, _color, options = {}) => log.toasts.push([message, options.tone]),
        announceA11y: () => {},
        DiagnosticLog: { record() {} },
        t: (_key, fallback) => fallback
    });
    return { button: aiFailureAction(error), log };
}

test('only a failure the reader can fix from here gets a button', () => {
    for (const code of ['AI_KEY_REJECTED', 'AI_RATE_LIMITED', undefined]) {
        assert.ok(!fixButton({ code }).button, String(code));
    }
    assert.ok(!fixButton(null).button);
});

test('the Ollama button copies the exact setting and says so where it was pressed', async () => {
    const { button, log } = fixButton({ code: 'AI_ORIGIN_REFUSED', detail: 'moz-extension://a-b' });
    await button.click();
    assert.deepEqual(log.copied, ['OLLAMA_ORIGINS=moz-extension://a-b']);
    assert.match(button.textContent, /^Copied/);
});

test('the missing-key button opens the key box, or says where it is in a notice that shows', async () => {
    const opened = fixButton({ code: 'CREDENTIAL_MISSING' });
    await opened.button.click();
    assert.deepEqual(opened.log.sent, ['YTKIT_OPEN_KEY_FORM']);
    assert.equal(opened.log.toasts.length, 0);

    const refused = fixButton({ code: 'CREDENTIAL_MISSING' }, { reply: { ok: false } });
    await refused.button.click();
    assert.equal(refused.log.toasts[0]?.[1], 'warning', 'quieter tones are off by default');
});
