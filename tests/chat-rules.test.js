'use strict';

// The live chat rules both builds judge rows with: the extension's chat frame
// (features/live-chat/index.js) and the userscript's chat pass (ytkit.js).

const test = require('node:test');
const assert = require('node:assert/strict');

require('../extension/core/regex-safety.js');
const rules = require('../extension/core/chat-rules.js');

function row({ tag = 'yt-live-chat-text-message-renderer', author = '@viewer', text = '', authorType = '', badges = [], nameClass = '' } = {}) {
    const name = { textContent: author, classList: { contains: (value) => nameClass.split(' ').includes(value) } };
    const message = { textContent: text };
    const badgeNodes = badges.map((type) => ({ getAttribute: (key) => (key === 'type' ? type : null) }));
    return {
        tagName: tag.toUpperCase(),
        getAttribute: (key) => (key === 'author-type' ? authorType : null),
        querySelector: (selector) => (selector === '#author-name' ? name : (selector === '#message' ? message : null)),
        querySelectorAll: (selector) => (selector.startsWith('yt-live-chat-author-badge-renderer') ? badgeNodes : []),
        set author(value) { name.textContent = value; },
        set text(value) { message.textContent = value; },
        set authorType(value) { authorType = value; },
        set messageNode(value) { Object.assign(message, value); }
    };
}

function verdict(settings, node) {
    const compiled = rules.compileSettings(settings);
    return rules.judgeRow(rules.readRow(node, compiled), compiled);
}

test('an old comma list of words still hides what it hid, and each entry kind parses', () => {
    const legacy = { chatKeywordFilter: 'spoiler, Leak ,!discord' };
    assert.equal(verdict(legacy, row({ text: 'no spoiler please' })), 'hide');
    assert.equal(verdict(legacy, row({ author: '@LeakHunter', text: 'hi' })), 'hide', 'a word still matches the name');
    assert.equal(verdict(legacy, row({ text: 'type !discord for the link' })), 'hide', '! is a plain character, not a keep rule');
    assert.equal(verdict(legacy, row({ text: 'nothing to see' })), '');

    assert.deepEqual(rules.splitEntries('a, b\n/x{1,3}y/i\n\n role:mod '), ['a', 'b', '/x{1,3}y/i', 'role:mod'],
        'a pattern on its own line keeps its commas');
    assert.deepEqual(rules.compileEntry('role:mod'), { kind: 'role', value: 'moderator' });
    assert.deepEqual(rules.compileEntry('TYPE: SuperChat'), { kind: 'type', value: 'superchat' });
    assert.deepEqual(rules.compileEntry('@@Someone'), { kind: 'person', value: 'someone' });
});

test('@name catches the person and mentions of them, but not a longer handle', () => {
    const settings = { chatHighlightRules: '@me' };
    assert.equal(verdict(settings, row({ text: 'hey @Me, look' })), 'highlight');
    assert.equal(verdict(settings, row({ author: '@me', text: 'hello' })), 'highlight', 'your own messages too');
    assert.equal(verdict(settings, row({ text: 'hey @meadow' })), '', 'a different handle that starts the same');
});

test('roles, message types and Members only, with hide first and highlight last', () => {
    const member = row({ author: '@fan', text: 'hello', authorType: 'member' });
    const modMember = row({ author: '@mod', text: 'hello', authorType: 'moderator', badges: ['moderator', 'member'] });
    const stranger = row({ author: '@new', text: 'hello @me' });
    const owner = row({ author: '@host', text: 'hi', nameClass: 'owner' });
    const paid = row({ tag: 'yt-live-chat-paid-message-renderer', author: '@rich', text: 'take my money' });

    assert.equal(verdict({ chatKeywordFilter: 'role:member' }, modMember), 'hide', 'the member badge counts next to author-type');
    assert.equal(verdict({ chatKeywordFilter: 'role:verified' }, member), '');
    assert.equal(verdict({ chatKeywordFilter: 'type:superchat' }, paid), 'hide');
    assert.equal(verdict({ chatKeywordFilter: 'type:superchat' }, member), '');

    const view = { chatMembersOnly: true, chatHighlightRules: '@me' };
    assert.equal(verdict(view, member), '');
    assert.equal(verdict(view, modMember), '');
    assert.equal(verdict(view, owner), '', 'the owner speaks in a members view');
    assert.equal(verdict(view, stranger), 'members', 'a highlight does not pull a non-member through');
    assert.equal(verdict(view, paid), '', 'Super Chats have their own switch');
    assert.equal(verdict({ ...view, chatKeywordFilter: 'hello' }, member), 'hide', 'a hide rule beats the view');
});

test('a reused row is judged again when its role or type changes, and a bad pattern is refused without throwing', () => {
    const compiled = rules.compileSettings({ chatMembersOnly: true });
    const node = row({ author: '@same', text: 'same words' });
    const before = rules.rowFingerprint(rules.readRow(node, compiled), compiled);
    node.authorType = 'member';
    const after = rules.rowFingerprint(rules.readRow(node, compiled), compiled);
    assert.notEqual(before, after, 'same words, new role: the cached verdict must not stand');

    const paid = row({ tag: 'yt-live-chat-paid-message-renderer', author: '@same', text: 'same words' });
    assert.notEqual(rules.rowFingerprint(rules.readRow(paid, compiled), compiled), before, 'same words, new kind of row');

    // Two emote-only messages hold no text at all. Their alt text tells them
    // apart and lets a rule name an emote.
    const emote = (alt) => ({ childNodes: [{ nodeType: 1, tagName: 'IMG', getAttribute: (key) => (key === 'alt' ? alt : null) }] });
    const wave = row({ author: '@same' });
    wave.messageNode = emote(':wave:');
    const clap = row({ author: '@same' });
    clap.messageNode = emote(':clap:');
    assert.equal(rules.readRow(wave, compiled).text, ':wave:');
    assert.notEqual(rules.rowFingerprint(rules.readRow(wave, compiled), compiled),
        rules.rowFingerprint(rules.readRow(clap, compiled), compiled));

    assert.deepEqual(rules.unusableEntries('ok\n/(a+)+$/\n/[/\n/no closing\nrole:boss\ntype:gift\n@'),
        ['/(a+)+$/', '/[/', '/no closing', 'role:boss', 'type:gift', '@']);
    const settings = { chatKeywordFilter: '/(a+)+$/\n/[/\nfine' };
    assert.doesNotThrow(() => verdict(settings, row({ text: 'a'.repeat(50) + '!' })));
    assert.equal(verdict(settings, row({ text: 'this is fine' })), 'hide', 'the good rule next to bad ones still works');
});
