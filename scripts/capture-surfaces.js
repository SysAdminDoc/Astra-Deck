#!/usr/bin/env node
'use strict';

// Captures four of Astra's own surfaces on live YouTube in light and dark
// and measures them: live chat, the Subscription Groups manager, the
// SponsorBlock UI and the Digital Wellbeing prompts.
//
//   node scripts/capture-surfaces.js [--surface livechat|subgroups|sponsorblock|wellbeing|all]
//                                    [--theme light|dark|both] [--out <dir>] [--browser <path>]
//
// Each state (default, hover, focus, disabled, empty, error, where the
// surface has one) gets a clipped PNG at 1280x800 and a contrast sweep. The
// sweep reads every visible text node in the surface and composites its
// color and every background behind it, through each ancestor's opacity,
// down to the page, then flags text under 4.5:1 (3:1 at 24px, or 18.66px
// bold). Focus rings (outline and box-shadow rings) and control borders are
// checked at 3:1 against what's behind the control. Hover and focus are
// forced over CDP (CSS.forcePseudoState), so nothing depends on where the
// mouse is. Every read waits for a frame, the page's fonts and its finite
// animations first; a read mid-transition reports good colors as failures.
//
// Signed out, against the staged extension (store-safe profile, with its
// optional API hosts granted the way the popup's Grant button would), so the
// Reaction sender and anything signed-in only can't show. Where a state
// has no practical real trigger (the anti-adblock card's error line, the
// health scan's error box) the report says which DOM was added by hand.
//
// Outside `npm run check`: it needs the network and a Chromium build that
// takes --load-extension. Run it under cpu-capped.py --mb 3072.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const {
    browserCandidates,
    chromiumArgs,
    connectCdp,
    createChromiumStage,
    evaluate,
    fetchJsonFromDevTools,
    hasLoadExtensionPolicyBlock,
    killProcessTree,
    removeDirWithRetries,
    reserveLoopbackPort,
    sleep,
    waitForBackgroundTarget,
    waitForDevTools,
} = require('./smoke-chromium-optional-hosts');

const REPO_ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(REPO_ROOT, 'build', 'surface-captures');
const VIEWPORT = Object.freeze({ width: 1280, height: 800 });
const SURFACES = Object.freeze(['livechat', 'subgroups', 'sponsorblock', 'wellbeing']);
const THEMES = Object.freeze(['dark', 'light']);
// YouTube takes its theme from the PREF cookie, not prefers-color-scheme.
const THEME_COOKIES = Object.freeze({ dark: 'f6=400', light: 'f6=80000' });
const CDP_CALL_MS = 10000;
const LIVE_CHAT_URL = 'https://www.youtube.com/live_chat?is_popout=1&v=jfKfPfyJRdk';
// Search with the Live filter, for when that stream has its chat off.
const LIVE_SEARCH_URL = 'https://www.youtube.com/results?search_query=live&sp=EgJAAQ%253D%253D';
// From a skipSegments/a1b2 answer on 2026-12-31: each has a sponsor segment
// wide enough to hover, and the first a few categories besides.
const SPONSORBLOCK_VIDEOS = Object.freeze(['LxxMUbp9Tp0', 'XkELKJA4qpA', 'ctQyj5GuXSs']);
// Long enough for a one-minute break prompt.
const WELLBEING_VIDEO = 'dQw4w9WgXcQ';

function parseArgs(argv) {
    const options = { surfaces: [...SURFACES], themes: [...THEMES], out: OUT_DIR, browser: '', surfaceArg: 'all', themeArg: 'both' };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = () => {
            const value = argv[i + 1];
            if (value === undefined) throw new Error(`${arg} needs a value`);
            i += 1;
            return value;
        };
        if (arg === '--surface') {
            options.surfaceArg = next();
            if (options.surfaceArg !== 'all' && !SURFACES.includes(options.surfaceArg)) {
                throw new Error(`--surface takes ${SURFACES.join(', ')} or all`);
            }
            options.surfaces = options.surfaceArg === 'all' ? [...SURFACES] : [options.surfaceArg];
        } else if (arg === '--theme') {
            options.themeArg = next();
            if (!['light', 'dark', 'both'].includes(options.themeArg)) throw new Error('--theme takes light, dark or both');
            options.themes = options.themeArg === 'both' ? [...THEMES] : [options.themeArg];
        } else if (arg === '--out') options.out = path.resolve(next());
        else if (arg === '--browser') options.browser = next();
        else throw new Error(`Unknown argument: ${arg}`);
    }
    return options;
}

// One frame so transitions start, then the fonts and every finite animation.
// The shared SETTLE_ANIMATIONS_EXPRESSION in smoke-settings-overlay.js takes
// one pass and never waits for fonts, and YouTube starts new animations as
// old ones end, so this loops until a pass finds nothing running.
const SETTLE_EXPRESSION = `(async () => {
    const frame = () => new Promise((resolve) => {
        requestAnimationFrame(() => resolve());
        setTimeout(resolve, 100);
    });
    const running = () => document.getAnimations().filter((animation) => {
        if (animation.playState !== 'running') return false;
        const timing = animation.effect?.getComputedTiming?.();
        return Boolean(timing) && Number.isFinite(timing.endTime);
    });
    void getComputedStyle(document.documentElement).color;
    await frame();
    const started = performance.now();
    while (performance.now() - started < 10000) {
        const animations = running();
        if (document.fonts.status === 'loaded' && !animations.length) {
            return { settled: true, ms: Math.round(performance.now() - started) };
        }
        await Promise.race([
            Promise.allSettled([document.fonts.ready, ...animations.map((animation) => animation.finished)]),
            new Promise((resolve) => setTimeout(resolve, 1000))
        ]);
        await frame();
    }
    return {
        settled: false,
        ms: Math.round(performance.now() - started),
        fonts: document.fonts.status,
        running: running().slice(0, 5).map((animation) => ({
            name: animation.animationName || animation.transitionProperty || '',
            target: animation.effect?.target?.tagName?.toLowerCase() || ''
        }))
    };
})()`;

// ---------------------------------------------------------------------------
// In-page code. Each function runs in the page's main world through
// Runtime.evaluate, so it must not close over anything in this file.

// The contrast sweep. roots: selectors for the surface. textScope: only text
// inside this selector counts (so YouTube's own labels near a surface don't).
// rings: controls whose focus indicator is measured. fills: elements whose
// own fill is measured against what's behind them (non-text, 3:1).
function pageSweep(options) {
    const { roots: rootSelectors, textScope = '', rings: ringSelector = '', fills: fillSelector = '' } = options;
    const ctx = document.createElement('canvas').getContext('2d');
    const WHITE = { r: 255, g: 255, b: 255, a: 1 };

    function parse(value) {
        if (!value || value === 'transparent' || value === 'none') return { r: 0, g: 0, b: 0, a: 0 };
        ctx.fillStyle = '#000000';
        ctx.fillStyle = value;
        const out = String(ctx.fillStyle);
        if (out.startsWith('#')) {
            return { r: parseInt(out.slice(1, 3), 16), g: parseInt(out.slice(3, 5), 16), b: parseInt(out.slice(5, 7), 16), a: 1 };
        }
        let match = /^rgba?\(([^)]+)\)$/.exec(out);
        if (match) {
            const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
            return { r, g, b, a };
        }
        match = /^color\(srgb ([^)]+)\)$/.exec(out);
        if (match) {
            const [r, g, b, a = 1] = match[1].split(/[\s/]+/).filter(Boolean).map(Number);
            return { r: r * 255, g: g * 255, b: b * 255, a };
        }
        return null;
    }
    const withAlpha = (color, factor) => (color ? { ...color, a: color.a * factor } : color);
    const over = (top, bottom) => ({
        r: top.r * top.a + bottom.r * (1 - top.a),
        g: top.g * top.a + bottom.g * (1 - top.a),
        b: top.b * top.a + bottom.b * (1 - top.a),
        a: 1
    });
    const channel = (value) => {
        const v = value / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (c) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
    const ratio = (a, b) => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    };
    const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
    const round = (value) => Math.round(value * 100) / 100;

    function renderParent(el) {
        if (el.assignedSlot) return el.assignedSlot;
        if (el.parentElement) return el.parentElement;
        const root = el.getRootNode?.();
        return root && root.host ? root.host : null;
    }
    function chainOf(el) {
        const chain = [];
        for (let node = el; node; node = renderParent(node)) chain.push(node);
        return chain;
    }
    const opacityCache = new Map();
    function opacityUp(el) {
        if (!el) return 1;
        if (opacityCache.has(el)) return opacityCache.get(el);
        const value = (parseFloat(getComputedStyle(el).opacity) || 0) * opacityUp(renderParent(el));
        opacityCache.set(el, value);
        return value;
    }
    function splitList(value) {
        const parts = [];
        let depth = 0;
        let current = '';
        for (const char of value) {
            if (char === '(') depth += 1;
            if (char === ')') depth -= 1;
            if (char === ',' && depth === 0) { parts.push(current.trim()); current = ''; } else current += char;
        }
        if (current.trim()) parts.push(current.trim());
        return parts;
    }
    const COLOR_TOKEN = /(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}\b|transparent)/gi;

    // One element's paint, bottom to top: its background color, then its
    // background images (gradient stops as the colors they can show).
    function layersOf(el, flags) {
        const style = getComputedStyle(el);
        const opacity = opacityUp(el);
        const layers = [];
        const color = parse(style.backgroundColor);
        if (color && color.a > 0) layers.push([withAlpha(color, opacity)]);
        if (style.backgroundImage && style.backgroundImage !== 'none') {
            for (const image of splitList(style.backgroundImage).reverse()) {
                if (/url\(/.test(image)) { flags.media = true; continue; }
                const stops = (image.match(COLOR_TOKEN) || []).map(parse).filter(Boolean).map((stop) => withAlpha(stop, opacity));
                if (stops.length) { layers.push(stops); flags.gradient = true; }
            }
        }
        if (style.filter && style.filter !== 'none') flags.filter = true;
        if (style.mixBlendMode && style.mixBlendMode !== 'normal') flags.blend = true;
        if (/^(VIDEO|CANVAS|IMG|IFRAME)$/.test(el.tagName)) flags.media = true;
        return layers;
    }
    function composite(elements, flags) {
        let candidates = [WHITE];
        for (const el of elements) {
            for (const stops of layersOf(el, flags)) {
                const next = [];
                for (const base of candidates) for (const stop of stops) next.push(over(stop, base));
                const seen = new Map(next.map((c) => [hex(c), c]));
                candidates = [...seen.values()].sort((a, b) => luminance(a) - luminance(b));
                if (candidates.length > 12) {
                    const keep = [0, 3, 6, 9, candidates.length - 1].map((i) => candidates[Math.min(i, candidates.length - 1)]);
                    candidates = [...new Map(keep.map((c) => [hex(c), c])).values()];
                }
            }
            if (el.tagName === 'VIDEO') candidates = [{ r: 0, g: 0, b: 0, a: 1 }];
        }
        return candidates;
    }
    // What paints behind el, outermost first, el included. When the
    // ancestors leave it see-through, the topmost other element under the
    // point (a positioned sibling, the video) fills in behind them.
    function backdropElements(el, point, flags) {
        const chain = chainOf(el);
        const inChain = new Set(chain);
        const solid = chain.some((node) => node !== document.documentElement && node !== document.body
            && layersOf(node, {}).some((stops) => stops.every((stop) => stop.a >= 0.98)));
        if (solid || !point) return chain.reverse();
        const stack = document.elementsFromPoint(point.x, point.y);
        const start = Math.max(0, stack.findIndex((node) => inChain.has(node) && node !== document.documentElement && node !== document.body));
        const foreign = stack.slice(start).find((node) => !inChain.has(node) && !el.contains(node));
        if (!foreign) return chain.reverse();
        flags.behind = describe(foreign);
        const foreignChain = chainOf(foreign);
        const common = foreignChain.find((node) => inChain.has(node));
        const below = foreignChain.slice(0, foreignChain.indexOf(common)).reverse();
        const outer = chain.slice(chain.indexOf(common)).reverse();
        const inner = chain.slice(0, chain.indexOf(common)).reverse();
        return [...outer, ...below, ...inner];
    }
    function describe(el) {
        const part = (node) => node.tagName.toLowerCase() + (node.id ? '#' + node.id : '')
            + [...node.classList].slice(0, 3).map((name) => '.' + name).join('');
        const own = part(el);
        if (el.id || [...el.classList].some((name) => name.startsWith('ytkit-'))) return own;
        const anchor = el.parentElement?.closest('[id], [class*="ytkit-"]');
        return anchor ? `${part(anchor)} ${own}` : own;
    }
    function visible(el) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && opacityUp(el) > 0.02;
    }
    const inViewport = (r) => r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;

    const roots = [];
    const rootsFound = {};
    for (const selector of rootSelectors) {
        const found = [...document.querySelectorAll(selector)].filter(visible);
        rootsFound[selector] = found.length;
        roots.push(...found);
    }
    let clip = null;
    for (const root of roots) {
        const r = root.getBoundingClientRect();
        clip = clip
            ? { left: Math.min(clip.left, r.left), top: Math.min(clip.top, r.top), right: Math.max(clip.right, r.right), bottom: Math.max(clip.bottom, r.bottom) }
            : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (clip) {
        const pad = 12;
        const left = Math.max(0, Math.floor(clip.left - pad));
        const top = Math.max(0, Math.floor(clip.top - pad));
        const right = Math.min(innerWidth, Math.ceil(clip.right + pad));
        const bottom = Math.min(innerHeight, Math.ceil(clip.bottom + pad));
        clip = right > left && bottom > top
            ? { x: left + scrollX, y: top + scrollY, width: right - left, height: bottom - top }
            : null;
    }

    const texts = new Map();
    const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\s|\u200d|\ufe0f)+$/u;
    let walked = 0;
    for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node && walked < 600; node = walker.nextNode()) {
            const raw = node.textContent.replace(/\s+/g, ' ').trim();
            if (!raw || EMOJI_ONLY.test(raw)) continue;
            const el = node.parentElement;
            if (!el || (textScope && !el.closest(textScope)) || !visible(el)) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const rect = [...range.getClientRects()].find((r) => r.width >= 1 && r.height >= 1 && inViewport(r));
            if (!rect) continue;
            walked += 1;
            const style = getComputedStyle(el);
            const flags = {};
            const point = { x: Math.min(innerWidth - 1, rect.left + rect.width / 2), y: Math.min(innerHeight - 1, rect.top + rect.height / 2) };
            const backs = composite(backdropElements(el, point, flags), flags);
            const color = parse(style.color);
            if (!color) continue;
            const fg = withAlpha(color, opacityUp(el));
            let worst = null;
            let best = null;
            for (const bg of backs) {
                const shown = over(fg, bg);
                const value = ratio(shown, bg);
                if (!worst || value < worst.value) worst = { value, fg: shown, bg };
                if (!best || value > best.value) best = { value };
            }
            const size = parseFloat(style.fontSize) || 0;
            const weight = parseInt(style.fontWeight, 10) || 400;
            const large = size >= 24 || (size >= 18.66 && weight >= 700);
            const required = large ? 3 : 4.5;
            const disabled = Boolean(el.closest(':disabled, [aria-disabled="true"]'));
            const key = `${describe(el)}|${hex(worst.fg)}|${hex(worst.bg)}|${size}`;
            const entry = texts.get(key) || {
                path: describe(el),
                sample: raw.slice(0, 70),
                count: 0,
                color: style.color,
                fg: hex(worst.fg),
                bg: hex(worst.bg),
                ratio: round(worst.value),
                bestRatio: round(best.value),
                fontSize: size,
                fontWeight: weight,
                large,
                required,
                pass: worst.value >= required,
                disabled,
                textShadow: style.textShadow !== 'none',
                ...flags
            };
            entry.count += 1;
            texts.set(key, entry);
        }
    }

    // Rings and borders are measured against the backdrop just outside the
    // control, which is what those pixels showed before it had focus.
    function outsideBackdrop(el) {
        const r = el.getBoundingClientRect();
        const flags = {};
        const parent = renderParent(el);
        const point = { x: Math.max(0, r.left - 3), y: Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2)) };
        const backs = parent ? composite(backdropElements(parent, point, flags), flags) : [WHITE];
        return { backs, flags };
    }
    function worstAgainst(color, backs) {
        let worst = null;
        for (const bg of backs) {
            const shown = over(color, bg);
            const value = ratio(shown, bg);
            if (!worst || value < worst.value) worst = { value, fg: shown, bg };
        }
        return worst;
    }
    const rings = [];
    const controls = ringSelector ? [...document.querySelectorAll(ringSelector)].filter(visible) : [];
    for (const el of controls) {
        const style = getComputedStyle(el);
        const { backs, flags } = outsideBackdrop(el);
        const opacity = opacityUp(el);
        const parts = [];
        const outlineWidth = parseFloat(style.outlineWidth) || 0;
        if (style.outlineStyle !== 'none' && outlineWidth > 0) {
            const inside = (parseFloat(style.outlineOffset) || 0) < 0;
            const against = inside ? composite(backdropElements(el, null, {}), {}) : backs;
            const worst = worstAgainst(withAlpha(parse(style.outlineColor), opacity), against);
            parts.push({ kind: 'outline', width: outlineWidth, color: style.outlineColor, fg: hex(worst.fg), bg: hex(worst.bg), ratio: round(worst.value) });
        }
        if (style.boxShadow && style.boxShadow !== 'none') {
            const shadows = splitList(style.boxShadow).map((shadow) => {
                const colorText = (shadow.match(COLOR_TOKEN) || [])[0] || style.color;
                const lengths = shadow.replace(COLOR_TOKEN, '').replace('inset', '').trim().split(/\s+/).map(parseFloat);
                return { inset: /\binset\b/.test(shadow), color: parse(colorText), colorText, x: lengths[0] || 0, y: lengths[1] || 0, blur: lengths[2] || 0, spread: lengths[3] || 0 };
            }).filter((shadow) => !shadow.inset && shadow.blur === 0 && shadow.spread > 0 && shadow.x === 0 && shadow.y === 0);
            // Painted first-on-top: a smaller ring drawn over a larger one
            // leaves a band of the larger one showing outside it.
            shadows.sort((a, b) => a.spread - b.spread);
            let inner = 0;
            for (const shadow of shadows) {
                if (!shadow.color) continue;
                const worst = worstAgainst(withAlpha(shadow.color, opacity), backs);
                parts.push({ kind: 'box-shadow', width: round(shadow.spread - inner), color: shadow.colorText, fg: hex(worst.fg), bg: hex(worst.bg), ratio: round(worst.value) });
                inner = shadow.spread;
            }
        }
        const indicator = parts.filter((part) => part.width >= 1);
        rings.push({
            path: describe(el),
            label: (el.getAttribute('aria-label') || el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 50),
            parts,
            bestRatio: indicator.length ? Math.max(...indicator.map((part) => part.ratio)) : 0,
            pass: indicator.some((part) => part.ratio >= 3),
            none: !indicator.length,
            ...flags
        });
    }

    const fills = [];
    const fillEls = fillSelector ? [...document.querySelectorAll(fillSelector)].filter(visible) : [];
    for (const el of fillEls.slice(0, 20)) {
        const style = getComputedStyle(el);
        const { backs, flags } = outsideBackdrop(el);
        // The control's own paint over each backdrop it can sit on, against
        // that backdrop. No fill of its own reads 1:1.
        const own = layersOf(el, {});
        let worst = null;
        for (const bg of backs) {
            let shades = [bg];
            for (const stops of own) shades = shades.flatMap((shade) => stops.map((stop) => over(stop, shade)));
            for (const shade of shades) {
                const value = ratio(shade, bg);
                if (!worst || value < worst.value) worst = { value, fg: shade, bg };
            }
        }
        const border = parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none'
            ? worstAgainst(withAlpha(parse(style.borderTopColor), opacityUp(el)), backs)
            : null;
        const r = el.getBoundingClientRect();
        fills.push({
            path: describe(el),
            label: (el.dataset.category || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
            rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
            fill: hex(worst.fg),
            bg: hex(worst.bg),
            ratio: round(worst.value),
            border: border ? { color: style.borderTopColor, fg: hex(border.fg), ratio: round(border.value) } : null,
            pass: worst.value >= 3 || Boolean(border && border.value >= 3),
            ...flags
        });
    }

    return {
        dark: document.documentElement.hasAttribute('dark'),
        rootsFound,
        clip,
        texts: [...texts.values()],
        rings,
        fills
    };
}

// Marks the visible matches of a selector (or only the first) so CDP can
// find them, and brings the first into view.
function pageMark({ selector, token, all }) {
    document.querySelectorAll(`[data-astra-capture="${token}"]`).forEach((el) => el.removeAttribute('data-astra-capture'));
    const shown = [...document.querySelectorAll(selector)].filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    });
    const picked = all ? shown : shown.slice(0, 1);
    picked.forEach((el) => el.setAttribute('data-astra-capture', token));
    const rect = picked[0]?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > innerHeight)) picked[0].scrollIntoView({ block: 'center' });
    return picked.length;
}

function pageClick({ selector }) {
    const el = [...document.querySelectorAll(selector)].find((node) => node.getBoundingClientRect().width > 0);
    if (!el) return false;
    el.click();
    return true;
}

// The hover preview above the progress bar, as the player builds it today.
function pageTooltip() {
    const player = document.querySelector('#movie_player');
    const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
    };
    const dump = (el, depth) => ({
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        classes: String(el.className?.baseVal ?? el.className ?? '').trim() || undefined,
        text: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').slice(0, 40) || undefined,
        display: getComputedStyle(el).display,
        rect: box(el),
        children: depth > 0 ? [...el.children].slice(0, 10).map((child) => dump(child, depth - 1)) : el.children.length
    });
    const tooltips = player ? [...player.querySelectorAll('[class*="tooltip"]')]
        .filter((el) => !el.parentElement?.closest('[class*="tooltip"]')) : [];
    const label = document.querySelector('.ytkit-sb-tooltip-label');
    const wrapper = player?.querySelector('.ytp-tooltip-text-wrapper') || null;
    const labelStyle = label ? getComputedStyle(label) : null;
    const swatch = label ? getComputedStyle(label, '::before') : null;
    const time = wrapper?.querySelector('.ytp-tooltip-text') || null;
    return {
        wrapperFound: Boolean(wrapper),
        wrapperBox: box(wrapper),
        timeBox: box(time),
        timeText: time?.textContent?.trim() || '',
        label: label ? {
            text: label.textContent,
            hidden: label.hidden,
            inWrapper: label.parentElement === wrapper,
            box: box(label),
            color: labelStyle.color,
            fontSize: labelStyle.fontSize,
            display: labelStyle.display,
            swatch: swatch.content !== 'none' ? { background: swatch.backgroundColor, width: swatch.width, height: swatch.height } : null
        } : null,
        tooltips: tooltips.map((el) => dump(el, 4))
    };
}

// ---------------------------------------------------------------------------
// Node side.

function todayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

async function patchSettings(backgroundClient, patch) {
    await evaluate(backgroundClient, `new Promise((resolve, reject) => chrome.storage.local.get('ytSuiteSettings', (result) => {
        const next = { ...(result.ytSuiteSettings || {}), ...${JSON.stringify(patch)} };
        chrome.storage.local.set({ ytSuiteSettings: next }, () => chrome.runtime.lastError
            ? reject(new Error(chrome.runtime.lastError.message)) : resolve(true));
    }))`, CDP_CALL_MS);
}

// One tab per surface and theme, closed after, so a run's worth of YouTube
// pages never piles up in one renderer.
async function openTab(browserClient, port, theme, outDir, prefix, userAgent) {
    const { targetId } = await browserClient.send('Target.createTarget', { url: 'about:blank' }, CDP_CALL_MS);
    const client = await connectCdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
    for (const method of ['Page.enable', 'Runtime.enable', 'Network.enable', 'DOM.enable']) {
        await client.send(method, {}, CDP_CALL_MS);
    }
    await client.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, deviceScaleFactor: 1, mobile: false }, CDP_CALL_MS);
    // Headless tabs don't hold focus, and :focus-visible and the page's own
    // focus handling want a focused page.
    await client.send('Emulation.setFocusEmulationEnabled', { enabled: true }, CDP_CALL_MS);
    if (userAgent) await client.send('Network.setUserAgentOverride', { userAgent }, CDP_CALL_MS);
    await client.send('Network.setCookie', {
        name: 'PREF', value: THEME_COOKIES[theme], domain: '.youtube.com', path: '/', secure: true
    }, CDP_CALL_MS);
    let cssEnabled = false;
    let forced = [];
    const tab = {
        client,
        theme,
        run(fn, arg, timeoutMs = CDP_CALL_MS) {
            return evaluate(client, `(${fn.toString()})(${JSON.stringify(arg ?? null)})`, timeoutMs);
        },
        read(expression, timeoutMs = CDP_CALL_MS) {
            return evaluate(client, expression, timeoutMs);
        },
        async navigate(url) {
            await client.send('Page.navigate', { url }, CDP_CALL_MS);
            await tab.waitFor('document.readyState === "complete"', `load ${url}`, 30000);
        },
        async waitFor(expression, label, timeoutMs) {
            const deadline = Date.now() + timeoutMs;
            let last = null;
            while (Date.now() < deadline) {
                last = await evaluate(client, expression, CDP_CALL_MS).catch((error) => ({ error: error.message }));
                if (last && !last.error) return last;
                await sleep(250);
            }
            throw new Error(`Timed out waiting for ${label}${last?.error ? ` (${last.error})` : ''}`);
        },
        settle() {
            return evaluate(client, SETTLE_EXPRESSION, 15000);
        },
        mark(selector, token, all = false) {
            return tab.run(pageMark, { selector, token, all });
        },
        click(selector) {
            return tab.run(pageClick, { selector });
        },
        async force(token, classes) {
            if (!cssEnabled) {
                await client.send('CSS.enable', {}, 30000);
                cssEnabled = true;
            }
            const { root } = await client.send('DOM.getDocument', { depth: 0 }, CDP_CALL_MS);
            const { nodeIds } = await client.send('DOM.querySelectorAll', {
                nodeId: root.nodeId, selector: `[data-astra-capture="${token}"]`
            }, CDP_CALL_MS);
            for (const nodeId of nodeIds) {
                await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: classes }, CDP_CALL_MS);
            }
            forced.push(...nodeIds);
            return nodeIds.length;
        },
        async unforce() {
            for (const nodeId of forced) {
                await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] }, CDP_CALL_MS)
                    .catch(() => { /* reason: the node may have left the page */ });
            }
            forced = [];
            await tab.read(`document.querySelectorAll('[data-astra-capture]').forEach((el) => el.removeAttribute('data-astra-capture'))`);
        },
        async mouse(x, y) {
            await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, CDP_CALL_MS);
        },
        async screenshot(name, clip) {
            const params = { format: 'png', captureBeyondViewport: false };
            if (clip) params.clip = { ...clip, scale: 1 };
            const { data } = await client.send('Page.captureScreenshot', params, 20000);
            const file = `${prefix}-${name}.png`;
            fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64'));
            return file;
        },
        async close() {
            client.close();
            await browserClient.send('Target.closeTarget', { targetId }, CDP_CALL_MS)
                .catch(() => { /* reason: the tab may already be gone */ });
        }
    };
    return tab;
}

// One captured state: force the pseudo classes, settle, sweep, photograph,
// and put the page back.
async function captureState(tab, surface, state) {
    const record = { state: state.name, note: state.note || undefined };
    try {
        if (state.hover) record.hoverTargets = await tab.mark(state.hover, 'hover', state.all) && await tab.force('hover', ['hover']);
        if (state.focus) record.focusTargets = await tab.mark(state.focus, 'focus', state.all) && await tab.force('focus', ['focus', 'focus-visible']);
        record.settle = await tab.settle();
        const sweep = await tab.run(pageSweep, {
            roots: state.roots,
            textScope: state.textScope || '',
            rings: state.focus ? '[data-astra-capture="focus"]' : '',
            fills: state.fills || ''
        }, 20000);
        Object.assign(record, sweep);
        record.png = await tab.screenshot(state.name, sweep.clip);
        if (!sweep.clip) record.missing = true;
    } catch (error) {
        record.error = String(error.message || error);
    } finally {
        await tab.unforce().catch(() => { /* reason: a closed page has nothing to put back */ });
    }
    const failing = (record.texts || []).filter((t) => !t.pass && !t.disabled).length
        + (record.rings || []).filter((r) => !r.pass).length
        + (record.fills || []).filter((f) => !f.pass).length;
    console.log(`[capture-surfaces] ${surface.name} ${tab.theme} ${state.name}: ${record.error ? `error ${record.error}` : `${failing} below the floor, ${record.png}`}`);
    surface.states.push(record);
    return record;
}

// ---------------------------------------------------------------------------
// Surfaces. Each gets a fresh tab and writes its own settings first.

const LIVE_CHAT_SETTINGS = Object.freeze({
    premiumLiveChat: true,
    hideLiveChatEngagement: true,
    hiddenChatElementsManager: true,
    hiddenChatElements: ['header', 'menu', 'popout', 'timestamps', 'polls', 'ticker', 'leaderboard', 'support',
        'banner', 'emoji', 'topFan', 'superChats', 'levelUp', 'bots', 'modeNotices']
});

async function liveStreamsFromSearch(tab) {
    await tab.navigate(LIVE_SEARCH_URL);
    return tab.waitFor(`(() => {
        const ids = [...document.querySelectorAll('ytd-search a[href*="/watch?v="]')]
            .map((a) => new URL(a.href).searchParams.get('v')).filter(Boolean);
        return ids.length ? [...new Set(ids)].slice(0, 6) : false;
    })()`, 'live search results', 20000).catch(() => []);
}

// Opens the first popout chat that has enhanced messages: the brief's stream,
// then live streams from search, since a stream can turn its chat off.
async function openLiveChat(tab, surface) {
    surface.attempts = [];
    let candidates = [LIVE_CHAT_URL];
    for (let round = 0; round < 2; round += 1) {
        for (const url of candidates) {
            await tab.navigate(url);
            const outcome = await tab.waitFor(`(() => {
                if (document.documentElement.hasAttribute('data-ytkit-livechat-premium')
                    && document.querySelectorAll('yt-live-chat-text-message-renderer[data-ytkit-livechat-enhanced="1"]').length >= 3) return 'ready';
                return /chat is disabled|chat is unavailable|comments are turned off/i.test(document.body?.innerText || '') ? 'chat off' : false;
            })()`, 'enhanced chat messages', 45000).catch(() => 'timed out');
            if (outcome === 'ready') {
                surface.url = url;
                return;
            }
            surface.attempts.push({ url, outcome, page: await tab.read(`({
                title: document.title,
                runtime: document.documentElement.getAttribute('data-ytkit-live-chat-runtime'),
                premium: document.documentElement.hasAttribute('data-ytkit-livechat-premium'),
                messages: document.querySelectorAll('yt-live-chat-text-message-renderer').length,
                enhanced: document.querySelectorAll('[data-ytkit-livechat-enhanced="1"]').length,
                text: (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 200)
            })`).catch(() => null) });
        }
        if (round === 0) {
            candidates = (await liveStreamsFromSearch(tab)).map((id) => `https://www.youtube.com/live_chat?is_popout=1&v=${id}`);
        }
    }
    throw new Error('no live stream showed enhanced chat messages');
}

async function captureLiveChat(tab, ctx, surface) {
    await patchSettings(ctx.background, LIVE_CHAT_SETTINGS);
    await openLiveChat(tab, surface);
    // New messages keep arriving and animating in, so nothing would ever
    // settle. Stopping the chat's polling freezes it where it is.
    await tab.client.send('Network.setBlockedURLs', { urls: ['*live_chat/get_live_chat*'] }, CDP_CALL_MS);
    const roots = ['yt-live-chat-app'];
    const row = 'yt-live-chat-text-message-renderer[data-ytkit-livechat-enhanced="1"]';
    const controls = '#input-panel a, #input-panel button, yt-live-chat-message-renderer a, yt-live-chat-message-renderer button';
    await captureState(tab, surface, { name: 'default', roots, fills: controls });
    await captureState(tab, surface, { name: 'hover-message', roots, hover: row });
    await captureState(tab, surface, { name: 'focus-sign-in', roots, focus: controls });
    surface.notes.push('No disabled, empty or error state signed out: the composer (and its send button) only exists signed in, and a live stream always has messages.');
    await patchSettings(ctx.background, { hiddenChatElementsManager: false });
    await tab.waitFor(`(() => { const h = document.querySelector('yt-live-chat-header-renderer'); return h && getComputedStyle(h).display !== 'none'; })()`,
        'the chat header', 15000);
    const header = 'yt-live-chat-header-renderer tp-yt-paper-button#label, yt-live-chat-header-renderer #live-chat-header-context-menu button, yt-live-chat-header-renderer #action-buttons button, yt-live-chat-header-renderer #close-button button';
    await captureState(tab, surface, { name: 'nothing-hidden', roots, fills: header, note: 'Hidden chat elements manager off, so the restyled header shows.' });
    await captureState(tab, surface, { name: 'nothing-hidden-hover-header', roots: ['yt-live-chat-header-renderer'], hover: header, all: true });
    await captureState(tab, surface, { name: 'nothing-hidden-focus-header', roots: ['yt-live-chat-header-renderer'], focus: header, all: true });
}

async function captureSubscriptionGroups(tab, ctx, surface) {
    await patchSettings(ctx.background, { subscriptionGroups: true, subscriptionGroupData: {} });
    await tab.navigate('https://www.youtube.com/feed/subscriptions');
    try {
        await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-toolbar'))`, 'the Subscription Groups toolbar', 30000);
    } catch (error) {
        surface.pageState = await tab.read(`({
            browse: [...document.querySelectorAll('ytd-browse')].map((el) => el.getAttribute('page-subtype')),
            grid: Boolean(document.querySelector('ytd-browse[page-subtype="subscriptions"] ytd-rich-grid-renderer')),
            sections: Boolean(document.querySelector('ytd-browse[page-subtype="subscriptions"] ytd-section-list-renderer')),
            styles: document.querySelectorAll('style[id^="yt-suite-style-"]').length
        })`).catch(() => null);
        throw error;
    }
    const toolbar = ['.ytkit-sub-toolbar'];
    const toolbarControls = '.ytkit-sub-toolbar button, .ytkit-sub-toolbar select';
    await captureState(tab, surface, { name: 'empty', roots: toolbar, fills: toolbarControls, note: 'No groups yet.' });
    await captureState(tab, surface, { name: 'hover-buttons', roots: toolbar, hover: '.ytkit-sub-toolbar button', all: true });
    await captureState(tab, surface, { name: 'focus-controls', roots: toolbar, focus: toolbarControls, all: true,
        note: 'Focus forced on every toolbar control at once, so each ring is measured in place.' });

    if (!await tab.click('.ytkit-sub-toolbar button:not([data-action]):not(.ytkit-sub-group-chip)')) throw new Error('no + Group button');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-group-dialog[open] .ytkit-sub-group-dialog__input'))`, 'the new group dialog', 10000);
    const dialog = ['.ytkit-sub-group-dialog__card'];
    await captureState(tab, surface, { name: 'new-group-dialog', roots: dialog, fills: '.ytkit-sub-group-dialog__card button, .ytkit-sub-group-dialog__input' });
    await captureState(tab, surface, { name: 'new-group-dialog-hover', roots: dialog, hover: '.ytkit-sub-group-dialog__card button', all: true });
    await captureState(tab, surface, { name: 'new-group-dialog-focus', roots: dialog, focus: '.ytkit-sub-group-dialog__card button, .ytkit-sub-group-dialog__input', all: true });
    await tab.read(`(() => { const input = document.querySelector('.ytkit-sub-group-dialog__input'); input.value = 'Tech'; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await tab.click('.ytkit-sub-group-dialog__button--primary');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-group-chip[data-group-id]'))`, 'the new group chip', 10000);
    await captureState(tab, surface, { name: 'with-group', roots: toolbar, fills: '.ytkit-sub-group-chip', note: 'One group, not selected.' });

    await tab.click('.ytkit-sub-group-chip[data-group-id]');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-group-chip[data-group-id][data-active="1"]'))`, 'the group selected', 10000);
    await captureState(tab, surface, { name: 'group-selected', roots: [...toolbar, '.ytkit-sub-group-empty'], fills: '.ytkit-sub-group-chip',
        note: 'The group has no channels, so the empty-group notice shows.' });
    await captureState(tab, surface, { name: 'group-selected-focus', roots: toolbar, focus: '.ytkit-sub-group-chip, .ytkit-sub-toolbar button[data-action]', all: true });

    await tab.click('.ytkit-sub-toolbar button[data-action="edit-channels"]');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-members-panel'))`, 'the Edit Channels panel', 10000);
    const members = ['.ytkit-sub-members-panel'];
    await captureState(tab, surface, { name: 'members-panel', roots: members, fills: '.ytkit-sub-members-panel button' });
    await captureState(tab, surface, { name: 'members-panel-hover', roots: members, hover: '.ytkit-sub-members-panel button', all: true });
    await captureState(tab, surface, { name: 'members-panel-focus', roots: members, focus: '.ytkit-sub-members-panel button, .ytkit-sub-members-row input', all: true });
    await tab.click('.ytkit-sub-members-close');

    await tab.click('.ytkit-sub-toolbar button[data-action="health"]');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-digest-panel .ytkit-sub-health-section, .ytkit-sub-digest-panel .ytkit-sub-health-error'))`, 'the health panel', 10000);
    const health = ['.ytkit-sub-digest-panel'];
    await captureState(tab, surface, { name: 'health-panel', roots: health, fills: '.ytkit-sub-digest-panel button',
        note: '"Mark all read" is disabled here (nothing new signed out).' });
    await captureState(tab, surface, { name: 'health-panel-hover', roots: health, hover: '.ytkit-sub-digest-panel button:not([disabled])', all: true });
    await captureState(tab, surface, { name: 'health-panel-focus', roots: health, focus: '.ytkit-sub-digest-panel button', all: true });
    // A real health-scan failure needs the feed to throw mid-scan. The box
    // below is the same element and copy the catch block builds.
    await tab.read(`(() => {
        const panel = document.querySelector('.ytkit-sub-digest-panel');
        const box = document.createElement('div');
        box.className = 'ytkit-sub-health-error';
        box.textContent = 'Health scan failed: Something unexpected went wrong. The diagnostic log has the details. The feed may still be loading, so Rescan may help.';
        panel.appendChild(box);
        return true;
    })()`);
    await captureState(tab, surface, { name: 'health-error', roots: ['.ytkit-sub-health-error'],
        note: 'Error box added by hand with the catch block\'s class and copy (index.js ~1597).' });
    await tab.click('.ytkit-sub-toolbar button[data-action="health"]');

    await tab.click('.ytkit-sub-toolbar button[data-action="digest"]');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sub-digest-panel .ytkit-sub-digest-list'))`, 'the digest panel', 10000);
    await captureState(tab, surface, { name: 'digest-panel', roots: ['.ytkit-sub-digest-panel'], fills: '.ytkit-sub-digest-panel button' });
    await captureState(tab, surface, { name: 'digest-panel-focus', roots: ['.ytkit-sub-digest-panel'], focus: '.ytkit-sub-digest-panel button', all: true });
}

// What the worker sent to the SponsorBlock API, what the page's console
// said, and the diagnostic log's SponsorBlock lines, for a run with no
// markers.
async function sponsorBlockDiagnostics(tab, ctx) {
    const requests = new Map();
    for (const event of ctx.background.events) {
        const params = event.params || {};
        if (event.method === 'Network.requestWillBeSent' && /ajay\.app/.test(params.request?.url || '')) {
            requests.set(params.requestId, { url: params.request.url.slice(0, 160) });
        } else if (requests.has(params.requestId)) {
            const entry = requests.get(params.requestId);
            if (event.method === 'Network.responseReceived') entry.status = params.response?.status;
            if (event.method === 'Network.loadingFailed') entry.failed = params.errorText;
        }
    }
    const consoleLines = tab.client.events
        .filter((event) => event.method === 'Runtime.exceptionThrown'
            || (event.method === 'Runtime.consoleAPICalled' && /error|warning/.test(event.params?.type || '')))
        .map((event) => event.method === 'Runtime.exceptionThrown'
            ? (event.params.exceptionDetails?.exception?.description || event.params.exceptionDetails?.text || '')
            : (event.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' '))
        .filter((line) => /ytkit|astra|sponsor/i.test(line))
        .slice(-8)
        .map((line) => String(line).slice(0, 240));
    const logged = await evaluate(ctx.background, `new Promise((resolve) => chrome.storage.local.get('ytSuiteSettings', (result) => {
        const entries = (result.ytSuiteSettings || {})._errors || [];
        resolve(entries.map((entry) => JSON.stringify(entry)).filter((line) => /sponsor/i.test(line)).slice(-8));
    }))`, CDP_CALL_MS).catch((error) => [error.message]);
    return { requests: [...requests.values()], console: consoleLines, diagnosticLog: logged };
}

async function openSponsorBlockVideo(tab, ctx, surface) {
    for (const videoId of SPONSORBLOCK_VIDEOS) {
        await tab.navigate(`https://www.youtube.com/watch?v=${videoId}`);
        const ready = await tab.waitFor(`(() => {
            const player = document.querySelector('#movie_player');
            if (!player || player.classList.contains('ad-showing')) return false;
            return document.querySelectorAll('.ytkit-sb-segment').length > 0;
        })()`, 'SponsorBlock segment markers', 40000).catch(() => false);
        if (ready) {
            surface.video = videoId;
            return videoId;
        }
        const state = await tab.read(`(() => {
            const player = document.querySelector('#movie_player');
            const video = document.querySelector('video.html5-main-video');
            return {
                title: document.title.slice(0, 80),
                playerClasses: player ? [...player.classList].filter((name) => /ad-|mode|error|unstarted|playing|paused/.test(name)) : null,
                duration: video ? video.duration : null,
                currentTime: video ? video.currentTime : null,
                progressBar: Boolean(document.querySelector('.ytp-progress-bar')),
                sbStyle: Boolean(document.getElementById('yt-suite-style-sponsorBlock')),
                error: (document.querySelector('.ytp-error, yt-playability-error-supported-renderers')?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 120)
            };
        })()`).catch((error) => ({ error: error.message }));
        surface.notes.push(`${videoId}: no segment markers within 40 s. ${JSON.stringify(state)}`);
    }
    surface.diagnostics = await sponsorBlockDiagnostics(tab, ctx);
    throw new Error('none of the SponsorBlock videos showed segment markers');
}

// A pod's second ad can start right after the markers paint, so this wants a
// few quiet seconds with no ad, pressing Skip when YouTube offers it.
async function waitForNoAd(tab, timeoutMs = 180000) {
    const deadline = Date.now() + timeoutMs;
    let quietSince = 0;
    while (Date.now() < deadline) {
        const ad = await tab.read(`(() => {
            const player = document.querySelector('#movie_player');
            document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button')?.click();
            return Boolean(player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')));
        })()`).catch(() => true);
        if (ad) quietSince = 0;
        else if (!quietSince) quietSince = Date.now();
        else if (Date.now() - quietSince >= 4000) return;
        await sleep(500);
    }
    throw new Error('an ad was still playing after 3 minutes');
}

async function captureSponsorBlock(tab, ctx, surface) {
    await patchSettings(ctx.background, { sponsorBlock: true, sbPerChannelProfiles: true, sbPerChannelProfilesData: {}, diagnosticLog: true });
    await ctx.background.send('Network.enable', {}, CDP_CALL_MS).catch(() => null);
    // Whether the worker can reach the API at all, so a run with no markers
    // says if that's the network or the page.
    surface.apiProbe = await evaluate(ctx.background, `fetch('https://sponsor.ajay.app/api/skipSegments/a1b2?categories=%5B%22sponsor%22%5D')
        .then((response) => ({ status: response.status }), (error) => ({ error: String(error) }))`, CDP_CALL_MS).catch((error) => ({ error: error.message }));
    await openSponsorBlockVideo(tab, ctx, surface);
    await waitForNoAd(tab);
    await tab.waitFor(`document.querySelectorAll('.ytkit-sb-segment').length > 0`, 'the markers after the ads', 15000);
    await tab.read(`document.querySelector('video.html5-main-video')?.pause()`);
    const bar = await tab.read(`(() => {
        const bar = document.querySelector('#movie_player .ytp-progress-bar');
        const r = bar.getBoundingClientRect();
        const markers = [...document.querySelectorAll('.ytkit-sb-segment')].map((el) => {
            const m = el.getBoundingClientRect();
            return { category: el.dataset.category, point: el.classList.contains('ytkit-sb-point'), x: m.left, width: m.width, y: m.top, height: m.height };
        });
        return { x: r.left, y: r.top, width: r.width, height: r.height, markers };
    })()`);
    surface.markers = bar.markers.map((m) => ({ ...m, x: Math.round(m.x), width: Math.round(m.width) }));
    // Over the player so its controls show, away from the bar itself.
    await tab.mouse(VIEWPORT.width / 3, bar.y - 120);
    await captureState(tab, surface, { name: 'markers', roots: ['#movie_player .ytp-chrome-bottom'], textScope: '[class*="ytkit-"]', fills: '.ytkit-sb-segment' });

    const target = bar.markers.filter((m) => !m.point).sort((a, b) => b.width - a.width)[0];
    if (target) {
        // The controls may have faded while the markers state was read, and
        // the first move only brings them back, so come in from above the
        // bar and try a few times.
        let shown = false;
        for (let attempt = 0; attempt < 3 && !shown; attempt += 1) {
            await tab.mouse(target.x + target.width / 2, target.y - 40);
            await tab.mouse(target.x + target.width / 2 - 2, target.y + target.height / 2);
            await tab.mouse(target.x + target.width / 2, target.y + target.height / 2);
            shown = await tab.waitFor(`Boolean(document.querySelector('.ytkit-sb-tooltip-label:not([hidden])'))`, 'the segment hover label', 3000)
                .catch(() => false);
        }
        surface.tooltip = await tab.run(pageTooltip);
        surface.tooltip.labelShown = Boolean(shown);
        surface.tooltip.hoveredCategory = target.category;
        await captureState(tab, surface, {
            name: 'hover-segment',
            roots: ['#movie_player .ytp-chrome-bottom', '#movie_player .ytp-tooltip', '.ytkit-sb-tooltip-label'],
            textScope: '.ytkit-sb-tooltip-label, .ytp-tooltip'
        });
        await tab.mouse(VIEWPORT.width / 3, bar.y - 120);
    } else {
        surface.notes.push('Only point markers on this video, so there was no segment to hover.');
    }

    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sb-channel-chip'))`, 'the SponsorBlock channel chip', 15000);
    const chip = ['.ytkit-sb-channel-chip'];
    await tab.mark('.ytkit-sb-channel-chip', 'scroll');
    await captureState(tab, surface, { name: 'chip', roots: chip, fills: '.ytkit-sb-channel-chip' });
    await captureState(tab, surface, { name: 'chip-hover', roots: chip, hover: '.ytkit-sb-channel-chip', fills: '.ytkit-sb-channel-chip' });
    await captureState(tab, surface, { name: 'chip-focus', roots: chip, focus: '.ytkit-sb-channel-chip' });
    await tab.click('.ytkit-sb-channel-chip');
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-sb-profile-panel'))`, 'the per-channel panel', 10000);
    const panel = ['.ytkit-sb-profile-panel'];
    await captureState(tab, surface, { name: 'channel-panel', roots: panel });
    await captureState(tab, surface, { name: 'channel-panel-hover', roots: panel, hover: '.ytkit-sb-profile-row' });
    await captureState(tab, surface, { name: 'channel-panel-focus', roots: panel, focus: '.ytkit-sb-profile-row' });
    await tab.click('.ytkit-sb-profile-row');
    await tab.waitFor(`document.querySelector('.ytkit-sb-channel-chip')?.dataset.hasOverride === 'true'`, 'a channel override', 10000);
    await captureState(tab, surface, { name: 'channel-override', roots: [...chip, ...panel], fills: '.ytkit-sb-channel-chip',
        note: 'One category switched for this channel from the panel, so the chip shows its override colors and Reset appears.' });
    await captureState(tab, surface, { name: 'channel-override-focus', roots: [...chip, ...panel], focus: '.ytkit-sb-channel-chip, .ytkit-sb-profile-reset', all: true });
    await tab.click('.ytkit-sb-channel-chip');

    await captureAntiAdblock(tab, surface);
}

// The recovery card shows when YouTube's enforcement dialog does. A small
// visible stand-in for that dialog and a pause event are the feature's own
// trigger; everything after is the real card.
async function captureAntiAdblock(tab, surface) {
    await tab.read(`(() => {
        const fake = document.createElement('ytd-enforcement-message-view-model');
        fake.id = 'astra-capture-enforcement';
        fake.style.cssText = 'display:block;position:fixed;left:0;top:0;width:4px;height:4px;';
        document.body.appendChild(fake);
        const video = document.querySelector('video.html5-main-video');
        return video.play().catch(() => null).then(() => new Promise((resolve) => setTimeout(resolve, 300))).then(() => { video.pause(); return true; });
    })()`, 15000);
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-anti-adblock-recovery .ytkit-anti-adblock-action'))`, 'the anti-adblock card', 15000);
    const card = ['.ytkit-anti-adblock-recovery'];
    const action = '.ytkit-anti-adblock-action';
    const note = 'Triggered by a 4px stand-in ytd-enforcement-message-view-model and a pause event.';
    await captureState(tab, surface, { name: 'anti-adblock', roots: card, fills: action, note });
    await captureState(tab, surface, { name: 'anti-adblock-hover', roots: card, hover: action, fills: action });
    await captureState(tab, surface, { name: 'anti-adblock-focus', roots: card, focus: action });
    await tab.read(`document.querySelector('.ytkit-anti-adblock-action').disabled = true`);
    await captureState(tab, surface, { name: 'anti-adblock-disabled', roots: card, fills: action,
        note: 'disabled set by hand, the same state the card renders while a pause or resume is in flight.' });
    await tab.read(`(() => {
        const card = document.querySelector('.ytkit-anti-adblock-recovery');
        // A failed pause hands the button back, so the error shows beside
        // an enabled one.
        card.querySelector('.ytkit-anti-adblock-action').disabled = false;
        const error = document.createElement('p');
        error.className = 'ytkit-anti-adblock-error';
        error.setAttribute('role', 'alert');
        error.textContent = 'Astra ad blocking could not be paused.';
        card.insertBefore(error, card.querySelector('.ytkit-anti-adblock-actions'));
        return true;
    })()`);
    await captureState(tab, surface, { name: 'anti-adblock-error', roots: card,
        note: 'Error line added by hand with the class and fallback copy _pauseZeroAdRules renders on failure.' });
    // The real pause: the worker pauses the ruleset for 15 minutes and the
    // card shows the deadline and a Resume button.
    await tab.read(`(() => {
        document.querySelector('.ytkit-anti-adblock-error')?.remove();
        const button = document.querySelector('.ytkit-anti-adblock-action');
        button.disabled = false;
        button.click();
        return true;
    })()`);
    await tab.waitFor(`Boolean(document.querySelector('.ytkit-anti-adblock-deadline'))`, 'the paused card', 15000);
    await captureState(tab, surface, { name: 'anti-adblock-paused', roots: card, fills: action });
    await tab.click('.ytkit-anti-adblock-action');
    await tab.read(`document.getElementById('astra-capture-enforcement')?.remove()`);
}

// Keeps the video playing until the prompt shows. On a timeout the error
// says what the page looked like and how much time the feature had saved.
async function waitForWellbeingPrompt(tab, ctx, kind, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let last = null;
    let playingSamples = 0;
    while (Date.now() < deadline) {
        last = await tab.read(`(() => {
            if (document.querySelector('.ytkit-wellbeing-overlay[data-kind="${kind}"]')) return { shown: true };
            const video = document.querySelector('video.html5-main-video');
            if (video && video.paused && !document.querySelector('.ytkit-wellbeing-overlay')) video.play().catch(() => null);
            const player = document.querySelector('#movie_player');
            return {
                shown: false,
                hidden: document.hidden,
                video: video ? { paused: video.paused, ended: video.ended, currentTime: Math.round(video.currentTime), readyState: video.readyState } : null,
                ad: Boolean(player?.classList.contains('ad-showing')),
                overlay: document.querySelector('.ytkit-wellbeing-overlay')?.dataset.kind || ''
            };
        })()`).catch((error) => ({ shown: false, error: error.message }));
        if (last.shown) return;
        if (last.video && !last.video.paused) playingSamples += 1;
        await sleep(1000);
    }
    const stored = await evaluate(ctx.background, `chrome.storage.local.get('ytSuiteSettings').then((r) => ({
        digitalWellbeing: r.ytSuiteSettings?.digitalWellbeing, dwBreakIntervalMin: r.ytSuiteSettings?.dwBreakIntervalMin,
        dwDailyCapMin: r.ytSuiteSettings?.dwDailyCapMin, dwWatchTimeToday: r.ytSuiteSettings?.dwWatchTimeToday }))`, CDP_CALL_MS)
        .catch((error) => ({ error: error.message }));
    throw new Error(`the ${kind} prompt did not show in ${Math.round(timeoutMs / 1000)} s (playing in ${playingSamples} samples; last ${JSON.stringify(last)}; stored ${JSON.stringify(stored)})`);
}

// The watch page saves the whole settings object when it's left (it flushes
// counted seconds on pagehide), which can land on top of a patch written
// while it's still open. Leave it first.
async function reopenWatch(tab, ctx, patch) {
    await tab.navigate('about:blank');
    // Leaving isn't always enough: the old page's last save can still land a
    // moment after it's gone (the break pass once reopened on the hard-mode
    // cap). Write until a read a moment later still shows the patch.
    for (let attempt = 0; attempt < 5; attempt += 1) {
        await patchSettings(ctx.background, patch);
        await sleep(750);
        if (await settingsMatch(ctx.background, patch)) break;
    }
    await tab.navigate(`https://www.youtube.com/watch?v=${WELLBEING_VIDEO}`);
}

async function settingsMatch(backgroundClient, patch) {
    return evaluate(backgroundClient, `chrome.storage.local.get('ytSuiteSettings').then((result) => {
        const stored = result.ytSuiteSettings || {};
        const patch = ${JSON.stringify(patch)};
        return Object.keys(patch).every((key) => JSON.stringify(stored[key]) === JSON.stringify(patch[key]));
    })`, CDP_CALL_MS).catch(() => false);
}

async function captureWellbeing(tab, ctx, surface) {
    const card = ['.ytkit-wellbeing-card'];
    const buttons = '.ytkit-wellbeing-btn';
    const base = { digitalWellbeing: true, dwDimPage: false, shortsDailyLimitMin: 0 };
    await reopenWatch(tab, ctx, { ...base, dwDailyCapMin: 1, dwBreakIntervalMin: 0, dwDailyCapMode: 'snooze',
        dwWatchTimeToday: { date: todayKey(), seconds: 600 } });
    await waitForWellbeingPrompt(tab, ctx, 'cap', 60000);
    await captureState(tab, surface, { name: 'cap', roots: card, fills: buttons, note: 'Snooze mode, 10 min watched against a 1 min cap.' });
    await captureState(tab, surface, { name: 'cap-hover', roots: card, hover: buttons, all: true, fills: buttons });
    await captureState(tab, surface, { name: 'cap-focus', roots: card, focus: buttons, all: true });

    await reopenWatch(tab, ctx, { ...base, dwDailyCapMin: 1, dwBreakIntervalMin: 0, dwDailyCapMode: 'hard',
        dwWatchTimeToday: { date: todayKey(), seconds: 600 } });
    await waitForWellbeingPrompt(tab, ctx, 'cap', 60000);
    await captureState(tab, surface, { name: 'cap-hard', roots: card, fills: buttons, note: 'Hard mode: locked until midnight.' });
    await captureState(tab, surface, { name: 'cap-hard-focus', roots: card, focus: buttons });

    await reopenWatch(tab, ctx, { ...base, dwDailyCapMin: 0, dwBreakIntervalMin: 1,
        dwWatchTimeToday: { date: todayKey(), seconds: 0 } });
    await waitForWellbeingPrompt(tab, ctx, 'break', 150000);
    await captureState(tab, surface, { name: 'break', roots: card, fills: buttons, note: 'One-minute break interval after about a minute of play.' });
    await captureState(tab, surface, { name: 'break-hover', roots: card, hover: buttons, fills: buttons });
    await captureState(tab, surface, { name: 'break-focus', roots: card, focus: buttons });
    surface.notes.push('No disabled, empty or error state: each prompt is one card with one or two buttons.');
    await tab.navigate('about:blank');
    await patchSettings(ctx.background, { digitalWellbeing: false, dwDailyCapMin: 0, dwBreakIntervalMin: 30 });
}

const CAPTURES = Object.freeze({
    livechat: captureLiveChat,
    subgroups: captureSubscriptionGroups,
    sponsorblock: captureSponsorBlock,
    wellbeing: captureWellbeing
});

// Everything below the floor, in one list, so the report opens with it.
function collectFailures(report) {
    const failures = [];
    for (const [name, themes] of Object.entries(report.surfaces)) {
        for (const [theme, surface] of Object.entries(themes)) {
            for (const state of surface.states || []) {
                const where = { surface: name, theme, state: state.state, png: state.png };
                for (const text of state.texts || []) {
                    if (!text.pass && !text.disabled) failures.push({ ...where, kind: 'text', path: text.path, sample: text.sample, fg: text.fg, bg: text.bg, ratio: text.ratio, required: text.required });
                }
                for (const ring of state.rings || []) {
                    if (!ring.pass) failures.push({ ...where, kind: ring.none ? 'no-focus-indicator' : 'focus-ring', path: ring.path, label: ring.label, parts: ring.parts, required: 3 });
                }
                for (const fill of state.fills || []) {
                    if (!fill.pass) failures.push({ ...where, kind: 'fill', path: fill.path, label: fill.label, fg: fill.fill, bg: fill.bg, ratio: fill.ratio, border: fill.border, required: 3 });
                }
            }
        }
    }
    return failures;
}

async function runBrowser(candidate, stageDir, options) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-surface-capture-'));
    const port = await reserveLoopbackPort();
    const args = chromiumArgs(profile, stageDir, { headed: false }, port);
    args.splice(args.length - 1, 0, '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--hide-scrollbars',
        `--window-size=${VIEWPORT.width},${VIEWPORT.height}`);
    const proc = spawn(candidate.path, args, { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    let background = null;
    let browserClient = null;
    const report = { capturedAt: new Date().toISOString(), browser: candidate.label, viewport: VIEWPORT, signedIn: false, surfaces: {} };
    try {
        await waitForDevTools(port, 30000);
        const worker = await waitForBackgroundTarget(port, 30000);
        background = await connectCdp(worker.webSocketDebuggerUrl);
        await background.send('Runtime.enable', {}, CDP_CALL_MS);
        const version = await fetchJsonFromDevTools(port, '/json/version');
        browserClient = await connectCdp(version.webSocketDebuggerUrl);
        // YouTube answers a headless user agent on /live_chat with an "Oh no!"
        // update-your-browser page instead of the chat.
        const userAgent = String(version['User-Agent'] || '').replace(/Headless/g, '');
        report.extensionVersion = await evaluate(background, 'chrome.runtime.getManifest().version', CDP_CALL_MS);
        // A first visit sets the consent and visitor cookies.
        const warm = await openTab(browserClient, port, 'dark', options.out, 'warmup', userAgent);
        await warm.navigate('https://www.youtube.com/').catch(() => { /* reason: only the cookies matter */ });
        await warm.close();
        const ctx = { background };
        for (const theme of options.themes) {
            for (const name of options.surfaces) {
                const surface = { name, states: [], notes: [] };
                (report.surfaces[name] ||= {})[theme] = surface;
                const tab = await openTab(browserClient, port, theme, options.out, `${name}-${theme}`, userAgent);
                try {
                    await CAPTURES[name](tab, ctx, surface);
                } catch (error) {
                    surface.error = String(error.message || error);
                    console.log(`[capture-surfaces] ${name} ${theme}: ${surface.error}`);
                } finally {
                    // From the states when there are any: a surface can end
                    // on about:blank, which never has the dark attribute.
                    surface.themeApplied = surface.states.length
                        ? surface.states.every((state) => state.dark === (theme === 'dark'))
                        : await tab.read(`document.documentElement.hasAttribute('dark') === ${theme === 'dark'}`).catch(() => null);
                    await tab.close();
                }
            }
        }
        return report;
    } catch (error) {
        if (hasLoadExtensionPolicyBlock(stderr)) error.code = 'LOAD_EXTENSION_BLOCKED';
        throw error;
    } finally {
        background?.close();
        browserClient?.close();
        killProcessTree(proc);
        await removeDirWithRetries(profile);
    }
}

async function main(argv = process.argv.slice(2)) {
    const options = parseArgs(argv);
    const candidates = browserCandidates(options.browser);
    if (!candidates.length) throw new Error('No Chromium-family browser is available');
    fs.mkdirSync(options.out, { recursive: true });
    const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-surface-stage-'));
    const { stageDir, manifest } = createChromiumStage(stageRoot);
    // The store-safe profile asks for the API hosts (SponsorBlock among them)
    // at runtime, and nothing can click the popup's Grant button in a fresh
    // headless profile, so the stage's copy starts with them granted, as if
    // the user had.
    const granted = manifest.optional_host_permissions || [];
    manifest.host_permissions = [...new Set([...(manifest.host_permissions || []), ...granted])];
    delete manifest.optional_host_permissions;
    fs.writeFileSync(path.join(stageDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    try {
        let lastError = null;
        for (const candidate of candidates) {
            try {
                const report = await runBrowser(candidate, stageDir, options);
                report.failures = collectFailures(report);
                const out = path.join(options.out, `report-${options.surfaceArg}-${options.themeArg}.json`);
                fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
                console.log(`[capture-surfaces] ${report.failures.length} below the floor; report: ${out}`);
                if (Object.values(report.surfaces).some((themes) => Object.values(themes).some((s) => s.error))) process.exitCode = 1;
                return report;
            } catch (error) {
                lastError = error;
                if (error.code === 'LOAD_EXTENSION_BLOCKED') continue;
                throw error;
            }
        }
        throw lastError || new Error('Every Chromium candidate rejected --load-extension');
    } finally {
        await removeDirWithRetries(stageRoot);
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error('[capture-surfaces]', error.message || error);
        process.exitCode = 1;
    });
}

module.exports = { SETTLE_EXPRESSION, collectFailures, pageSweep, parseArgs };
