'use strict';

// core/live-chat-light.js, the page-world half of Lighter Live Chat, against
// a stand-in for YouTube's chat list: flushActiveItems_ moves the queue into
// the list and trims the oldest rows to data.maxItemsToDisplay, as
// yt-live-chat-item-list-renderer does.

const test = require('node:test');
const assert = require('node:assert/strict');
const { ATTRIBUTE, BATCH_MS, KEPT_ROWS, createLiveChatLight } = require('../extension/core/live-chat-light.js');

function chatList() {
    class ChatListController {
        constructor() {
            this.data = { maxItemsToDisplay: 250 };
            this.visibleItems = [];
            this.activeItems_ = [];
            this.hostElement = { isConnected: true };
        }

        flushActiveItems_() {
            this.visibleItems.push(...this.activeItems_);
            this.activeItems_ = [];
            const extra = this.visibleItems.length - this.data.maxItemsToDisplay;
            if (extra > 0) this.visibleItems.splice(0, extra);
        }
    }
    const controller = new ChatListController();
    const attributes = new Set();
    const doc = {
        documentElement: { hasAttribute: (name) => attributes.has(name) },
        querySelector: (selector) => (selector === 'yt-live-chat-item-list-renderer' ? { polymerController: controller } : null)
    };
    let clock = 10000;
    const timers = [];
    const light = createLiveChatLight({
        document: doc,
        now: () => clock,
        setTimeout: (fn, ms) => timers.push({ fn, ms }),
        MutationObserver: class { observe() {} disconnect() {} }
    });
    const add = (count) => {
        for (let index = 0; index < count; index += 1) controller.activeItems_.push({ index });
    };
    return { add, attributes, controller, light, timers, advance: (ms) => { clock += ms; } };
}

test('with the switch on, the chat list keeps 100 rows and takes new messages in batches', () => {
    const chat = chatList();
    chat.attributes.add(ATTRIBUTE);
    chat.light.sync();

    chat.add(300);
    chat.controller.flushActiveItems_();
    assert.equal(chat.controller.visibleItems.length, KEPT_ROWS);
    assert.equal(chat.controller.data.maxItemsToDisplay, 250, 'YouTube keeps its own cap between flushes');

    // Messages inside the batch window wait in YouTube's own queue, and one
    // deferred flush takes them all.
    chat.advance(100);
    chat.add(1);
    chat.controller.flushActiveItems_();
    chat.advance(100);
    chat.add(1);
    chat.controller.flushActiveItems_();
    assert.equal(chat.controller.activeItems_.length, 2);
    assert.equal(chat.timers.length, 1);
    assert.equal(chat.timers[0].ms, BATCH_MS - 100, 'timed from the last flush that went through');

    chat.advance(chat.timers[0].ms);
    chat.timers[0].fn();
    assert.equal(chat.controller.activeItems_.length, 0);
    assert.equal(chat.controller.visibleItems.length, KEPT_ROWS);
});

test('with the switch off, the patched list flushes the way YouTube wrote it', () => {
    const chat = chatList();
    chat.attributes.add(ATTRIBUTE);
    chat.light.sync();
    chat.attributes.delete(ATTRIBUTE);

    chat.add(300);
    chat.controller.flushActiveItems_();
    chat.add(1);
    chat.controller.flushActiveItems_();
    assert.equal(chat.controller.visibleItems.length, 250);
    assert.equal(chat.controller.activeItems_.length, 0);
    assert.equal(chat.timers.length, 0, 'nothing is held back');
});
