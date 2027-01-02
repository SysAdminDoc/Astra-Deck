(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.chatRules) return;

    // Live chat rules: which chat rows to hide and which to highlight. The
    // chat frame's runtime (features/live-chat/index.js, extension) and the
    // monolith's chat pass (ytkit.js, userscript) both judge rows through this
    // file, so the two builds can't disagree about a row.
    //
    // Entries are split on new lines and commas, except a line that starts
    // with /, which is one pattern and may hold commas of its own.
    //   word or phrase   the message or the name contains it
    //   @name            written by that person, or mentioning them
    //   /pattern/i       a regular expression, through core/regex-safety.js
    //   role:member      also moderator (mod), owner, verified
    //   type:superchat   also sticker, membership
    // The old keyword filter held a comma list of words matched in the message
    // or the name, and those parse to the same word rules here. There is no !
    // for "always keep" like the comment filter's: chat commands such as
    // !discord are common in hide lists, and ! would turn them inside out.
    //
    // Rules by role, message type and pattern follow YtcFilter
    // (https://github.com/LiveTL/LiveTL, apps/YtcFilter) by the LiveTL team.
    // Highlighting instead of hiding follows BetterTTV's highlighted keywords
    // and users (https://betterttv.com).

    const ROLE_NAMES = Object.freeze(['member', 'moderator', 'owner', 'verified']);
    const ROLE_ALIASES = Object.freeze({ mod: 'moderator' });
    const TYPE_NAMES = Object.freeze(['superchat', 'sticker', 'membership']);
    const ROW_TYPES = Object.freeze({
        'yt-live-chat-text-message-renderer': 'text',
        'yt-live-chat-paid-message-renderer': 'superchat',
        'yt-live-chat-paid-sticker-renderer': 'sticker',
        'yt-live-chat-membership-item-renderer': 'membership',
        'ytd-sponsorships-live-chat-gift-purchase-announcement-renderer': 'membership',
        'ytd-sponsorships-live-chat-gift-redemption-announcement-renderer': 'membership'
    });
    const ROW_SELECTOR = Object.keys(ROW_TYPES).join(', ');
    const BADGE_SELECTOR = 'yt-live-chat-author-badge-renderer[type]';
    const NAME_ROLE_CLASSES = Object.freeze(['member', 'moderator', 'owner']);
    const HIGHLIGHT_ATTRIBUTE = 'data-ytkit-chat-highlight';
    // A chat message is at most 200 characters. The caps bound what a pattern
    // reads when a markup change hands it something that isn't one.
    const MAX_TEXT = 300;
    const MAX_AUTHOR = 120;
    const HANDLE_CHAR = /[\p{L}\p{N}_.\-]/u;
    const REGEX_ENTRY = /^\/(.+)\/([gimsuy]*)$/;

    // Tinted with the accent and marked on the reading edge, so it shows on the
    // dark chat style, YouTube's light chat and in forced colors.
    const HIGHLIGHT_CSS = `
        [${HIGHLIGHT_ATTRIBUTE}] {
            background-color: rgba(var(--ytkit-accent-rgb, 167, 139, 250), 0.18) !important;
            box-shadow: inset 3px 0 0 var(--ytkit-accent, #a78bfa) !important;
        }
        html[dir="rtl"] [${HIGHLIGHT_ATTRIBUTE}] {
            box-shadow: inset -3px 0 0 var(--ytkit-accent, #a78bfa) !important;
        }
        @media (forced-colors: active) {
            [${HIGHLIGHT_ATTRIBUTE}] { outline: 2px solid Highlight; outline-offset: -2px; box-shadow: none !important; }
        }
    `;

    function splitEntries(text) {
        const entries = [];
        for (const rawLine of String(text ?? '').split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line) continue;
            if (line.startsWith('/')) {
                entries.push(line);
                continue;
            }
            for (const part of line.split(',')) {
                const entry = part.trim();
                if (entry) entries.push(entry);
            }
        }
        return entries;
    }

    function compileRegex(entry) {
        const match = entry.match(REGEX_ENTRY);
        if (!match) return null;
        // Fail closed: without the shared guard a pattern can't be called safe.
        const unsafe = globalThis.YTKitCore?.hasUnsafeRegexQuantifiers;
        if (typeof unsafe !== 'function' || unsafe(match[1])) return null;
        // Global and sticky flags would carry lastIndex from one row to the next.
        try { return new RegExp(match[1], match[2].replace(/[gy]/g, '')); } catch (_) { return null; }
    }

    // One entry as a rule, or null when it can't be used.
    function compileEntry(entry) {
        const text = String(entry || '').trim();
        if (!text) return null;
        if (text.startsWith('/')) {
            const regex = compileRegex(text);
            return regex ? { kind: 'regex', regex } : null;
        }
        const prefixed = text.match(/^(role|type)\s*:\s*(.*)$/i);
        if (prefixed) {
            const name = prefixed[2].trim().toLowerCase();
            if (prefixed[1].toLowerCase() === 'role') {
                const role = ROLE_ALIASES[name] || name;
                return ROLE_NAMES.includes(role) ? { kind: 'role', value: role } : null;
            }
            return TYPE_NAMES.includes(name) ? { kind: 'type', value: name } : null;
        }
        if (text.startsWith('@')) {
            const handle = text.replace(/^@+/, '').trim().toLowerCase();
            return handle ? { kind: 'person', value: handle } : null;
        }
        return { kind: 'word', value: text.toLowerCase() };
    }

    function compileList(text) {
        const rules = [];
        const unusable = [];
        for (const entry of splitEntries(text)) {
            const rule = compileEntry(entry);
            if (rule) rules.push(rule); else unusable.push(entry);
        }
        return { rules, unusable };
    }

    // The entries the settings panel refuses. Both lists share the grammar.
    function unusableEntries(text) {
        return compileList(text).unusable;
    }

    function hashText(text) {
        let hash = 5381;
        for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
        return hash;
    }

    const compiledCache = { source: null, value: null };

    function compileSettings(settings = {}) {
        const hideSource = String(settings?.chatKeywordFilter ?? '');
        const highlightSource = String(settings?.chatHighlightRules ?? '');
        const membersOnly = settings?.chatMembersOnly === true;
        const source = [membersOnly ? 1 : 0, hideSource, highlightSource].join('\u0000');
        if (compiledCache.source === source) return compiledCache.value;
        const hide = compileList(hideSource).rules;
        const highlight = compileList(highlightSource).rules;
        const value = Object.freeze({
            hide,
            highlight,
            membersOnly,
            needsRoles: membersOnly || [...hide, ...highlight].some((rule) => rule.kind === 'role'),
            active: membersOnly || hide.length > 0 || highlight.length > 0,
            key: String(hashText(source))
        });
        compiledCache.source = source;
        compiledCache.value = value;
        return value;
    }

    function tagOf(row) {
        return String(row?.tagName || row?.localName || '').toLowerCase();
    }

    function rowType(row) {
        return ROW_TYPES[tagOf(row)] || 'text';
    }

    // The author's roles from every mark YouTube leaves: author-type names one
    // (owner, moderator or member), the name's class repeats it, and the badges
    // name the rest. A moderator who is also a member shows as a moderator in
    // author-type and as a member only through the badge.
    function readRoles(row) {
        const roles = new Set();
        const authorType = String(row?.getAttribute?.('author-type') || '').trim().toLowerCase();
        if (ROLE_NAMES.includes(authorType)) roles.add(authorType);
        const name = row?.querySelector?.('#author-name');
        for (const role of NAME_ROLE_CLASSES) {
            if (name?.classList?.contains?.(role)) roles.add(role);
        }
        for (const badge of row?.querySelectorAll?.(BADGE_SELECTOR) || []) {
            const type = String(badge?.getAttribute?.('type') || '').trim().toLowerCase();
            if (ROLE_NAMES.includes(type)) roles.add(type);
        }
        // A new member or milestone announcement is the member's own row.
        if (tagOf(row) === 'yt-live-chat-membership-item-renderer') roles.add('member');
        return [...roles].sort();
    }

    // Message text with each emoji and channel emote as its alt text, so a
    // rule can name an emote and two emote-only messages don't look alike.
    function readMessage(element, depth = 0) {
        if (!element) return '';
        // Most messages hold no image, and their text is all there is.
        if (typeof element.querySelector === 'function' && !element.querySelector('img')) {
            return String(element.textContent || '');
        }
        const nodes = element.childNodes;
        if (!nodes || typeof nodes.length !== 'number' || depth > 6) return String(element.textContent || '');
        let text = '';
        for (const node of nodes) {
            if (node.nodeType === 3) text += node.nodeValue ?? node.textContent ?? '';
            else if (tagOf(node) === 'img') text += ` ${node.getAttribute?.('alt') || ''} `;
            else if (node.nodeType === 1) text += readMessage(node, depth + 1);
        }
        return text;
    }

    function readText(row) {
        const subtext = rowType(row) === 'membership'
            ? readMessage(row?.querySelector?.('#header-subtext'))
            : '';
        const message = readMessage(row?.querySelector?.('#message'));
        return `${subtext} ${message}`.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT).toLowerCase();
    }

    // What a row holds right now. Chat reuses its row elements, so this is read
    // again on every pass. Roles are read only when a rule needs them.
    function readRow(row, compiled = null) {
        const author = String(row?.querySelector?.('#author-name')?.textContent || '')
            .replace(/\s+/g, ' ').trim().slice(0, MAX_AUTHOR).toLowerCase();
        return {
            type: rowType(row),
            author,
            handle: author.replace(/^@+/, ''),
            text: readText(row),
            roles: compiled && !compiled.needsRoles ? [] : readRoles(row)
        };
    }

    // The verdict cache key for a row. Type and roles are in it, so a reused
    // row is judged again when either changes, not only when its words do.
    function rowFingerprint(info, compiled) {
        return String(hashText([
            compiled?.key || '', info.type, info.roles.join(','), info.author, info.text
        ].join('\u0000')));
    }

    // Word boundary or name suffix: a bare "bot" substring test hid people
    // like Abbott or Botany.
    function isLikelyBotName(author) {
        return /\bbot\b|bot$/.test(String(author || '').toLowerCase());
    }

    function mentions(text, handle) {
        const needle = `@${handle}`;
        let from = 0;
        for (;;) {
            const at = text.indexOf(needle, from);
            if (at < 0) return false;
            const next = text[at + needle.length];
            if (next === undefined || !HANDLE_CHAR.test(next)) return true;
            from = at + 1;
        }
    }

    function ruleMatches(rule, info) {
        switch (rule?.kind) {
            case 'word': return info.text.includes(rule.value) || info.author.includes(rule.value);
            case 'person': return info.handle === rule.value || mentions(info.text, rule.value);
            case 'role': return info.roles.includes(rule.value);
            case 'type': return info.type === rule.value;
            case 'regex':
                try { return rule.regex.test(info.text) || rule.regex.test(info.author); } catch (_) { return false; }
            default: return false;
        }
    }

    // Members only reads chat messages. Super Chats, stickers and membership
    // news stay, since nothing in a captured paid row shows whether its sender
    // is a member, and each already has its own switch and type: rule.
    function inMemberView(info) {
        if (info.type !== 'text') return true;
        return info.roles.some((role) => role === 'member' || role === 'moderator' || role === 'owner');
    }

    // 'hide', 'members' (left out by Members only), 'highlight' or ''. A hide
    // rule is the most specific thing the user wrote, so it wins. Members only
    // is a view, and a highlight only marks rows that view already shows: a
    // spammer who mentions you doesn't get past either.
    function judgeRow(info, compiled) {
        if (!compiled?.active) return '';
        if (compiled.hide.some((rule) => ruleMatches(rule, info))) return 'hide';
        if (compiled.membersOnly && !inMemberView(info)) return 'members';
        return compiled.highlight.some((rule) => ruleMatches(rule, info)) ? 'highlight' : '';
    }

    const chatRules = Object.freeze({
        HIGHLIGHT_ATTRIBUTE,
        HIGHLIGHT_CSS,
        ROLE_NAMES,
        ROW_SELECTOR,
        ROW_TYPES,
        TYPE_NAMES,
        compileEntry,
        compileSettings,
        isLikelyBotName,
        judgeRow,
        readRow,
        rowFingerprint,
        ruleMatches,
        splitEntries,
        unusableEntries
    });

    Object.assign(core, { chatRules });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = chatRules;
    }
})();
