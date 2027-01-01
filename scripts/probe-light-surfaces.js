#!/usr/bin/env node
'use strict';

// Computed-contrast proof for the surfaces the shared surface system repaints.
//
// `scripts/check-light-theme-lane.js` reads source text. It cannot resolve a
// cascade, so it cannot answer the only question that matters here: with every
// shipped stylesheet loaded and `html` in light theme, what colour does the
// browser actually paint, and against what. That gap is what let the Digital
// Wellbeing card ship at about 1.05:1 while the gate was green.
//
// This renders the real stylesheets in Chromium, builds one element per relit
// selector inside the surface that owns it, and reads getComputedStyle for
// both the foreground and the composited background, in dark AND light. Every
// row has to clear the WCAG AA floor for its size class in both themes.
//
// Usage: node scripts/probe-light-surfaces.js [--json]

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const {
    DevtoolsClient, findBrowser, PROFILE_RM_OPTIONS, SETTLE_ANIMATIONS_EXPRESSION, sleep, stopBrowser,
    sweepStaleProfiles, waitFor
} = require('./smoke-settings-overlay.js');

const REPO_ROOT = path.join(__dirname, '..');
const AA_NORMAL = 4.5;
const AA_LARGE = 3.0;

// [panel selector, child selector, label, isLargeText, tag]
// A panel starting with # is an id. isLargeText is also how an icon-only control
// gets its 3:1 floor. tag defaults to div, and a rule written for button needs one.
// The panel is the element the surface system forces its background onto; the
// child is what the relight had to fix. Rendering the child INSIDE the panel is
// the point: the bug was the pairing, not either rule alone.
const CASES = [
    // The way into Settings. It sits on the page itself, so the "panel" here is
    // a class nothing styles: white on white went unseen until this row existed.
    ['ytkit-probe-page-ground', 'ytkit-trigger-btn', 'Settings button on the page', false],
    // AI Summary's pieces don't start with the panel's name, so the derived rows
    // below never see them. Its citations read 2.11:1 on white until these existed.
    ['ytkit-aisum-panel', 'ytkit-aisum-citation', 'AI Summary citation', false],
    ['ytkit-aisum-panel', 'ytkit-aisum-meta', 'AI Summary details line', false],
    ['ytkit-aisum-panel', 'ytkit-aisum-status', 'AI Summary status', false],
    ['ytkit-aisum-panel', 'ytkit-aisum-status--error', 'AI Summary error', false],
    ['ytkit-aisum-panel', 'ytkit-aisum-empty', 'AI Summary empty search', false],
    // All of these read near 1:1 on real YouTube until they were named here. Their
    // names don't start with a panel's, or they sit on the page with no panel at all.
    ['ytkit-speed-presets', 'ytkit-speed-btn', 'Speed Presets button', false],
    ['ytkit-speed-presets', 'ytkit-speed-btn-active', 'Speed Presets current speed', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmarks-empty-copy', 'Bookmarks empty line', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmark-jump-label', 'Saved bookmark name', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmark-jump-meta', 'Saved bookmark details', false],
    ['ytkit-playlist-enhance', 'ytkit-playlist-action', 'Playlist tools button', false],
    ['ytkit-probe-page-ground', 'ytkit-reverse-btn', 'Reverse button', false],
    ['ytkit-probe-page-ground', 'ytkit-load-more-btn', 'Load More button', false],
    ['ytkit-probe-page-ground', 'ytkit-rss-btn', 'RSS button', false],
    ['ytkit-probe-page-ground', 'ytkit-playlist-duration', 'Playlist duration', false],
    ['ytkit-probe-page-ground', 'ytkit-channel-vid-count', 'Channel video count', false],
    ['ytkit-probe-page-ground', 'ytkit-age-badge', 'Video age badge', false],
    ['ytkit-probe-page-ground', 'ytkit-heat-hot', 'Comment heat count', false],
    ['ytkit-probe-page-ground', 'ytkit-heat-fire', 'Comment heat count, higher', false],
    ['ytkit-search-state', 'ytkit-search-state-title', 'Settings search, nothing found', false],
    ['ytkit-search-state', 'ytkit-search-state-copy', 'Settings search, nothing found copy', false],
    ['ytkit-search-state', 'ytkit-search-state-badge', 'Settings search, nothing found badge', false],
    // The accent as text. It read about 2.5:1 on its own pale wash.
    ['ytkit-ai-qa-modal__body', 'ytkit-ai-qa-status ytkit-ai-qa-status--busy', 'Q&A busy status', false],
    ['ytkit-ai-qa-modal__body', 'ytkit-ai-qa-citation', 'Q&A citation', false],
    ['ytkit-transcript-line is-active', 'ytkit-transcript-line__ts', 'Transcript current line time', false],
    ['ytkit-transcript-line is-active', 'ytkit-transcript-line__text', 'Transcript current line', false],
    ['ytkit-dl-popup', 'ytkit-dl-popup__tab is-active', 'Download popup current tab', false],
    ['ytkit-dl-popup', 'ytkit-dl-popup__chip is-active', 'Download popup current format', false],
    // Only an icon until it's hovered, so no sweep of text ever read its color.
    ['ytkit-probe-page-ground', 'ytkit-copy-title-btn', 'Copy title button', false],
    // Each of these has a hover rule that turns its text white or near it.
    ['ytkit-pm', 'ytkit-pm-close', 'Quick settings close', false, 'button'],
    ['ytkit-pm', 'ytkit-pm-full-settings', 'Quick settings, full settings', false, 'button'],
    ['#ytkit-settings-panel', 'ytkit-search-clear', 'Settings search clear', false, 'button'],
    ['#ytkit-settings-panel', 'ytkit-hide-all-btn', 'Hide Videos, hide all', false, 'button'],
    ['#ytkit-settings-panel', 'ytkit-hide-all-btn ytkit-hide-all-restore-btn', 'Hide Videos, restore', false, 'button'],
    ['#ytkit-settings-panel', 'ytkit-hide-all-btn ytkit-hide-all-remove-btn', 'Hide Videos, remove', false, 'button'],
    ['#ytkit-settings-panel', 'ytkit-vh-clear-btn ytkit-vh-clear-btn--danger', 'Video Hider, clear', false, 'button'],
    ['#ytkit-comment-nav', 'ytkit-comment-nav-btn', 'Comment navigator button', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-comment-replies-toggle', 'Comment replies toggle', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-comment-replies-toggle-meta', 'Comment replies count', false],
    ['#ytkit-mediadl-install-prompt', 'ytkit-install-prompt__btn ytkit-install-prompt__btn--primary', 'Install prompt, main button', false, 'button'],
    ['#ytkit-mediadl-install-prompt', 'ytkit-install-prompt__btn ytkit-install-prompt__btn--ghost', 'Install prompt, plain button', false, 'button'],
    ['#ytkit-mediadl-install-prompt', 'ytkit-install-prompt__btn ytkit-install-prompt__btn--quiet', 'Install prompt, quiet button', false, 'button'],
    ['#ytkit-mediadl-install-prompt', 'ytkit-install-prompt__btn-meta', 'Install prompt, button detail', false],
    // Quick Links' whole sheet was among what the parser lost.
    ['ytkit-ql-drop', 'ytkit-ql-item', 'Quick Links row', false],
    ['ytkit-ql-drop', 'ytkit-ql-empty-title', 'Quick Links empty title', false],
    ['ytkit-ql-drop', 'ytkit-ql-empty-copy', 'Quick Links empty line', false],
    ['ytkit-ql-drop', 'ytkit-ql-form-note', 'Quick Links form note', false],
    ['ytkit-ql-drop', 'ytkit-ql-input', 'Quick Links field', false],
    ['ytkit-ql-drop', 'ytkit-ql-add-btn', 'Quick Links, add', false, 'button'],
    ['ytkit-ql-drop', 'ytkit-ql-bottom-btn', 'Quick Links, bottom button', true, 'button'],
    ['ytkit-ql-drop', 'ytkit-ql-del', 'Quick Links, delete', true, 'button'],
    // Over a thumbnail, so these need a ground of their own: a thin wash lets a bright
    // picture show through under the white icon. Icons only, so the 3:1 floor.
    ['ytkit-probe-page-ground', 'ytkit-video-hide-btn', 'Thumbnail, hide video', true, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-not-interested-btn', 'Thumbnail, not interested', true, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-wl-btn', 'Thumbnail, Watch Later', true, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-queue-btn', 'Thumbnail, add to queue', true, 'button'],
    ['ytkit-pc-wrap', 'ytkit-pc-x', 'Feed card, remove', true, 'button'],
    // These read var(--yt-spec-*, <a dark theme value>). YouTube no longer defines those
    // tokens anywhere on the page, so each falls back to its dark value on a light page.
    ['ytkit-video-notes-container', 'ytkit-video-notes-eyebrow', 'Video Notes eyebrow', false],
    ['ytkit-video-notes-container', 'ytkit-video-notes-name', 'Video Notes name', false],
    ['ytkit-video-notes-container', 'ytkit-video-notes-status', 'Video Notes status', false],
    ['ytkit-video-notes-container', 'ytkit-video-notes-input', 'Video Notes field', false],
    ['ytkit-video-notes-container', 'ytkit-video-notes-footer', 'Video Notes footer', false],
    ['ytkit-video-notes-container ytkit-video-notes-empty', '', 'Video Notes empty title', false, 'strong'],
    ['ytkit-video-notes-container ytkit-video-notes-empty', '', 'Video Notes empty line', false, 'span'],
    ['ytkit-video-notes-container ytkit-video-notes-actions', '', 'Video Notes button', false, 'button'],
    ['ytkit-dl-history-panel', '', 'Download History title', false, 'h4'],
    ['ytkit-dl-history-panel', '', 'Download History field', false, 'input'],
    ['ytkit-dl-history-panel', 'meta', 'Download History details', false],
    ['ytkit-probe-page-ground', 'ytkit-dl-history-btn', 'Download History button', false, 'button'],
    ['ytkit-stream-links-panel', '', 'Stream links title', false, 'h4'],
    ['ytkit-stream-links-panel', '', 'Stream links row', false, 'li'],
    ['ytkit-probe-page-ground', 'ytkit-stream-links-btn', 'Stream links button', false, 'button'],
    ['ytkit-search-watch-panel', 'ytkit-search-watch-hint', 'Search While Watching hint', false],
    ['ytkit-search-watch-panel', 'ytkit-search-watch-status', 'Search While Watching status', false],
    ['ytkit-search-watch-panel', 'ytkit-search-watch-meta', 'Search While Watching details', false],
    ['ytkit-search-watch-panel', 'ytkit-search-watch-close', 'Search While Watching close', false, 'button'],
    ['ytkit-search-watch-panel', 'ytkit-search-watch-link', 'Search While Watching result', false, 'a'],
    ['ytkit-search-watch-panel ytkit-search-watch-form', '', 'Search While Watching field', false, 'input'],
    ['ytkit-search-watch-panel ytkit-search-watch-form', '', 'Search While Watching button', false, 'button'],
    ['ytkit-video-insights', 'ytkit-video-insights__title', 'Video Insights title', false],
    ['ytkit-video-insights', 'ytkit-video-insights__source', 'Video Insights source', false],
    ['ytkit-video-insights', 'ytkit-video-insights__tag', 'Video Insights tag', false],
    ['ytkit-video-insights', '', 'Video Insights label', false, 'dt'],
    ['ytkit-video-insights', '', 'Video Insights value', false, 'dd'],
    ['ytkit-video-insights', '', 'Video Insights link', false, 'a'],
    ['ytkit-sub-group-dialog__card', 'ytkit-sub-group-dialog__title', 'Subscription Groups dialog title', false],
    ['ytkit-sub-group-dialog__card', 'ytkit-sub-group-dialog__input', 'Subscription Groups dialog field', false],
    ['ytkit-sub-group-dialog__card', 'ytkit-sub-group-dialog__button', 'Subscription Groups dialog button', false, 'button'],
    ['ytkit-sub-view-toolbar', 'ytkit-sub-view-label', 'Subscriptions toolbar label', false],
    ['ytkit-sub-view-toolbar', 'ytkit-sub-view-hint', 'Subscriptions toolbar hint', false],
    ['ytkit-sub-view-toolbar ytkit-sub-view-controls', '', 'Subscriptions toolbar button', false, 'button'],
    ['ytkit-wlwb-panel', 'ytkit-wlwb-status', 'Watch Later workbench status', false],
    ['ytkit-wlwb-panel', 'ytkit-wlwb-meta', 'Watch Later workbench details', false],
    ['ytkit-wlwb-panel', 'ytkit-wlwb-recovery-status', 'Watch Later workbench recovery status', false],
    ['ytkit-wlwb-panel ytkit-wlwb-header', '', 'Watch Later workbench header button', false, 'button'],
    ['ytkit-wlwb-panel ytkit-wlwb-controls', '', 'Watch Later workbench field', false, 'input'],
    ['ytkit-wlwb-panel ytkit-wlwb-actions', '', 'Watch Later workbench button', false, 'button'],
    ['ytkit-wlwb-panel ytkit-wlwb-recovery-row', '', 'Watch Later workbench restore', false, 'button'],
    ['ytkit-wlwb-panel ytkit-wlwb-empty', '', 'Watch Later workbench empty title', false, 'strong'],
    ['ytkit-wlwb-panel ytkit-wlwb-empty', '', 'Watch Later workbench empty line', false, 'span'],
    ['ytkit-probe-page-ground', 'ytkit-wlwb-open', 'Watch Later workbench opener', false, 'button'],
    ['ytkit-bulk-bar', '', 'Bulk actions button', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-bulk-toggle', 'Bulk actions toggle', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-ct-btn', 'Comment tools button', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-wtab', 'Watch Page Tab', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-watch-feed-btn', 'Watch Feed button', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-exact-upload-date', 'Exact upload date', false],
    ['ytkit-probe-page-ground', 'ytkit-download-health__pill', 'Download health pill', false],
    ['ytkit-sub-members-panel', 'ytkit-sub-members-title', 'Channel group members title', false],
    ['ytkit-sub-members-panel', 'ytkit-sub-members-meta', 'Channel group members details', false],
    ['ytkit-sub-members-panel', 'ytkit-sub-members-action', 'Channel group members action', false, 'button'],
    // Named by the static scan, and no sweep has opened them.
    ['ytkit-aisum-panel ytkit-aisum-actions', 'ytkit-aisum-delete', 'AI Summary delete', false, 'button'],
    ['ytkit-wha-card', 'ytkit-wha-stat-l', 'Watch Stats stat label', false],
    ['ytkit-transcript-batch-panel', 'ytkit-transcript-batch-meta', 'Transcript batch details', false],
    ['ytkit-pm', 'ytkit-pm-empty-title', 'Quick settings empty title', false],
    ['ytkit-pm', 'ytkit-pm-empty-copy', 'Quick settings empty line', false],
    ['ytkit-probe-page-ground', 'ytkit-sub-count-badge', 'Channel subscriber count', false],
    ['ytkit-probe-page-ground', 'ytkit-sb-channel-chip', 'SponsorBlock channel chip', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-rs-button ytkit-rs-button-primary', 'Reaction spammer, start', false, 'button'],
    ['ytkit-probe-page-ground', 'ytkit-rs-button ytkit-rs-button-primary ytkit-rs-running', 'Reaction spammer, stop', false, 'button'],
    ['ytkit-anti-adblock-recovery', 'ytkit-anti-adblock-action', 'Anti-adblock recovery button', false, 'button'],
    // These sat in inline styles that a stylesheet row can't read, until they became classes.
    ['ytkit-caption-timing', 'ytkit-caption-timing__title', 'Caption timing title', false],
    ['ytkit-caption-timing', 'ytkit-caption-timing__note', 'Caption timing note', false],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__title', 'Sleep timer title', false],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__hint', 'Sleep timer hint', false],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__label', 'Sleep timer field label', false],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__input', 'Sleep timer field', false, 'input'],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__error', 'Sleep timer error', false],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__preset', 'Sleep timer preset', false, 'button'],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__cancel', 'Sleep timer cancel', false, 'button'],
    ['ytkit-sleep-popover', 'ytkit-sleep-popover__start', 'Sleep timer start', false, 'button'],
    ['ytkit-playlist-search-bar', 'ytkit-playlist-search-count', 'Playlist search count', false],
    // The panel paints its ground, and these keep their dark colors.
    ['ytkit-vvf-panel', 'ytkit-vvf-title', 'Visual Filters title', false],
    ['ytkit-vvf-panel ytkit-vvf-row', '', 'Visual Filters label', false, 'label'],
    ['ytkit-vvf-panel', 'ytkit-vvf-reset', 'Visual Filters reset', false, 'button'],
    ['ytkit-transcript-search-panel', '', 'Transcript search field', false, 'input'],
    ['ytkit-transcript-search-panel', 'state', 'Transcript search hint', false],
    ['ytkit-transcript-search-panel', 'ytkit-transcript-search-panel__usage', 'Transcript search storage line', false],
    ['ytkit-transcript-search-panel ytkit-transcript-search-panel__footer', '', 'Transcript search footer button', false, 'button'],
    ['ytkit-local-ai-modal__body', 'ytkit-local-ai-modal__close', 'Local Summary close', false, 'button'],
    ['ytkit-local-ai-modal__body', 'ytkit-local-ai-time', 'Local Summary timestamp', false, 'a'],
    ['ytkit-local-ai-modal__body', 'ytkit-local-ai-line-text', 'Local Summary key line', false],
    ['#ytkit-settings-panel', 'ytkit-mediadl-banner__btn ytkit-mediadl-banner__btn--accent', 'Downloads setup button', false, 'button'],
    ['ytkit-wellbeing-card', 'ytkit-wellbeing-title', 'Wellbeing title', true],
    ['ytkit-wellbeing-card', 'ytkit-wellbeing-msg', 'Wellbeing message', false],
    ['ytkit-wellbeing-card', 'ytkit-wellbeing-hint', 'Wellbeing hint', false],
    ['ytkit-wellbeing-card', 'ytkit-wellbeing-eyebrow', 'Wellbeing eyebrow', false],
    ['ytkit-wellbeing-card', 'ytkit-wellbeing-badge', 'Wellbeing badge', false],
    ['ytkit-transcript-search-panel', 'ytkit-transcript-search-panel__footer', 'Transcript search footer', false],
    ['ytkit-stream-links-panel', 'ytkit-stream-links-panel__warn', 'Stream links warning', false],
    ['ytkit-dl-popup', 'ytkit-dl-progress__title', 'Download progress title', false],
    ['ytkit-dl-popup', 'ytkit-dl-progress__stat', 'Download progress stat', false],
    ['ytkit-dl-popup', 'ytkit-dl-progress__status-copy', 'Download progress status', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmarks-title', 'Bookmarks title', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmarks-status', 'Bookmarks status', false],
    ['ytkit-bookmarks-container', 'ytkit-bookmark-note-label', 'Bookmark note label', false],
    ['ytkit-vvf-panel', 'ytkit-vvf-val', 'Video filter value', false],
    ['ytkit-wha-card', 'ytkit-wha-lbl', 'Watch history label', false],
    ['ytkit-speed-popup', 'ytkit-speed-popup__header', 'Speed popup header', false],
    ['ytkit-speed-popup', 'ytkit-speed-popup__item', 'Speed popup item', false],
    ['ytkit-speed-popup', 'ytkit-speed-popup__sub', 'Speed popup sub', false],
    ['ytkit-blocked-watch-dialog', 'ytkit-blocked-watch-channel', 'Blocked watch channel', false],
    ['ytkit-transcript-batch-panel', 'ytkit-transcript-batch-meta', 'Transcript batch meta', false],
    ['ytkit-sub-group-dialog__card', 'ytkit-subs-load-banner__eyebrow', 'Subs banner eyebrow', false],
    // The quick-link menu. It joined the repainted panel list without any of
    // its own children being relit, and it ships on by default, so a light
    // theme user opening it saw #f1f1f1 items on a white panel.
    ['ytkit-ql-drop', 'ytkit-ql-item', 'Quick link item', false],
    ['ytkit-ql-drop', 'ytkit-ql-empty-title', 'Quick link empty title', false],
    ['ytkit-ql-drop', 'ytkit-ql-empty-copy', 'Quick link empty copy', false],
    ['ytkit-ql-drop', 'ytkit-ql-form-note', 'Quick link form note', false],
    ['ytkit-ql-drop', 'ytkit-ql-bottom-btn', 'Quick link bottom button', false],
    // Descendants of surfaces the system has been repainting all along. The
    // acceptance for the relight was "each surface the system repaints gets a
    // light lane for its own descendants", and these were missed.
    ['ytkit-context-menu', 'ytkit-context-menu-item', 'Context menu item', false, 'button'],
    ['ytkit-bookmarks-container', 'ytkit-bookmarks-empty-title', 'Bookmarks empty title', false],
    ['ytkit-search-container', 'ytkit-search-hint', 'Search hint', false],
    ['ytkit-subs-load-banner', 'ytkit-subs-load-banner__btn', 'Subs banner button', false],
    ['ytkit-mediadl-banner', 'ytkit-mediadl-banner__status', 'Media banner status', false],
    // Siblings of surfaces the previous pass fixed. It relit
    // .ytkit-subs-load-banner__btn and left the three beside it white on white;
    // it relit .ytkit-context-menu-item and left the header above it at 3.5:1.
    // Picking ten cases is not the same as covering the acceptance.
    ['ytkit-subs-load-banner', 'ytkit-subs-load-banner__stat-value', 'Subs banner stat value', false],
    ['ytkit-subs-load-banner', 'ytkit-subs-load-banner__stat-label', 'Subs banner stat label', false],
    ['ytkit-subs-load-banner', 'ytkit-subs-load-banner__btn--quiet', 'Subs banner quiet button', false],
    ['ytkit-context-menu', 'ytkit-context-menu-header', 'Context menu header', false],
    ['ytkit-dl-history-panel', 'ytkit-dl-history-panel__empty', 'DL history empty', false],
    ['ytkit-dl-history-panel', 'ytkit-dl-history-panel__count', 'DL history count', false],
    ['ytkit-speed-presets', 'ytkit-speed-presets__status', 'Speed presets status', false],
    // Activated this pass: they were named as classes in the surface system
    // but only ever exist as ids, so they received none of its treatment.
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__title', 'Install prompt title', false],
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__desc', 'Install prompt desc', false],
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__steps', 'Install prompt steps', false],
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__note', 'Install prompt note', false],
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__eyebrow', 'Install prompt eyebrow', false],
    ['ytkit-mediadl-install-prompt', 'ytkit-install-prompt__close', 'Install prompt close', false]
];

// Every descendant that sets its own colour, discovered rather than listed.
//
// The list above was hand-picked, twice, and both times the pass that wrote it
// relit some children of a panel and left their siblings white on white: the
// subs banner got its button and not its stat rows, the context menu got its
// items and not its header. Picking ten cases is not the same as covering the
// stated acceptance, which is that EVERY surface the system repaints gets a
// light lane for its own descendants.
//
// So the roots come from the surface system's own chrome blocks, and the
// children come from any rule in extension/ that sets a colour on a class
// starting with that root's name. Naming here is consistently BEM-ish, so the
// prefix is a usable stand-in for containment — the same assumption
// scripts/check-light-theme-lane.js already makes.
const NOT_RENDERED_INSIDE = new Set([
    // Trigger buttons that live in the page chrome, not in the panel they open.
    'ytkit-dl-history-btn',
    'ytkit-queue-pill',
    'ytkit-aisum-btn',
    // The panel roots themselves; they are the ground, not a descendant.
    'ytkit-dl-progress__announcer'
]);

function derivedCases(css, sources) {
    const roots = new Set();
    for (const block of css.matchAll(/html :is\(([^)]*)\)\s*\{[^}]*background:\s*var\(--ytkit-premium-panel\)\s*!important/g)) {
        for (const raw of block[1].split(',')) {
            const selector = raw.trim();
            if (/^[.#]ytkit-[\w-]+$/.test(selector)) roots.add(selector.slice(1));
        }
    }
    if (!roots.size) return [];

    // Which classes set a colour anywhere under extension/.
    const coloured = new Map();
    for (const text of sources) {
        const withoutComments = stripCssComments(text);
        const RULE = /([^{}`;]{3,2000})\{([^{}`]{0,4000})\}/g;
        let match;
        while ((match = RULE.exec(withoutComments)) !== null) {
            const selector = match[1].trim().replace(/\s+/g, ' ');
            const body = match[2];
            if (!/(^|[^-])color\s*:/.test(body)) continue;
            if (/=>|function|return |if \(|for \(|catch|typeof |await /.test(selector)) continue;
            // Only a bare class chain; a descendant or state selector is a
            // variation of something we already cover.
            for (const name of selector.matchAll(/(?:^|[\s,])\.(ytkit-[\w-]+)(?=[\s,:{]|$)/g)) {
                if (!coloured.has(name[1])) coloured.set(name[1], true);
            }
        }
    }

    const cases = [];
    const seen = new Set();
    for (const root of [...roots].sort()) {
        for (const child of [...coloured.keys()].sort()) {
            if (child === root) continue;
            if (NOT_RENDERED_INSIDE.has(child)) continue;
            if (!child.startsWith(root + '-') && !child.startsWith(root + '__')) continue;
            const key = root + '>' + child;
            if (seen.has(key)) continue;
            seen.add(key);
            cases.push([root, child, child.replace(/^ytkit-/, ''), false]);
        }
    }
    return cases;
}

// Every stylesheet that contributes to these surfaces, in the order the
// extension actually loads them.
//
// This list used to run the other way, on the assumption that the surface
// system loads last. It does not. RUNTIME_MODULES in extension/runtime-bootstrap.js
// puts core/settings-visual-system.js at index 5 and it injects its <style> at
// module evaluation, while the feature modules come later and ytkit.js is
// awaited last of all. So every feature sheet is AFTER the surface sheet at
// runtime, and where both sides carry !important at the same specificity the
// feature wins. Modelling it backwards made the probe report the surface
// system winning grounds it never wins, which is how a relight that left the
// speed popup at 1.02:1 read as 12.75:1 here.
const STYLE_SOURCES = [
    ['extension/core/settings-visual-system.js', 'SURFACE_VISUAL_SYSTEM_CSS'],
    ['extension/features/video-filters/index.js', null],
    ['extension/features/video-hider/index.js', null],
    ['extension/features/digital-wellbeing/index.js', null],
    ['extension/features/download-ui/index.js', null],
    ['extension/features/video-notes/index.js', null],
    ['extension/features/search-while-watching/index.js', null],
    ['extension/features/video-insights/index.js', null],
    ['extension/features/subscription-groups/index.js', null],
    ['extension/features/subscription-view/index.js', null],
    ['extension/features/filmot-title-restore/index.js', null],
    ['extension/features/watch-later/index.js', null],
    ['extension/features/local-summary/index.js', null],
    ['extension/features/comment-draft/index.js', null],
    ['extension/features/channel-intro-outro/index.js', null],
    ['extension/features/home-feed/index.js', null],
    ['extension/features/sidebar-order/index.js', null],
    ['extension/features/profile-switch/index.js', null],
    ['extension/features/caption-timing/index.js', null],
    ['extension/features/passed-over/index.js', null],
    ['extension/features/followed-channels/index.js', null],
    ['extension/features/channel-play-all/index.js', null],
    ['extension/features/other-copies/index.js', null],
    ['extension/features/watch-page-restyle/index.js', null],
    ['extension/features/transcript-viewer/index.js', null],
    ['extension/features/reaction-spammer/index.js', null],
    ['extension/features/spaced-review/index.js', null],
    ['extension/features/sponsorblock/index.js', null],
    ['extension/ytkit.js', null],
    // The panel's own sheets load with its module on first open and go in just
    // before the panel's visual system.
    ['extension/features/settings-panel/index.js', null],
    // Only injected when the panel is first built, so after everything above. Without
    // it the panel's --ytkit-v3-* tokens don't exist here, and its rows read fallbacks.
    ['extension/core/settings-visual-system.js', 'SETTINGS_VISUAL_SYSTEM_CSS']
];

function httpGetJson(url) {
    return new Promise((resolve, reject) => {
        const req = http.get(url, { timeout: 3000 }, (res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => { try { resolve(JSON.parse(body)); } catch (error) { reject(error); } });
        });
        req.on('timeout', () => req.destroy(new Error('timeout')));
        req.on('error', reject);
    });
}

// A CSS comment and nothing else.
//
// These files also carry `/*` in plain JS: `${origin}/*`, '*://*/*', features/*/index.js.
// A plain non-greedy regex took those for openers and ran on to the next real
// comment, so about 205 KB of ytkit.js never reached the page with no failure
// anywhere. A comment inside a template can't hold a backtick, and one that comes
// straight after a path character or a quote isn't a comment. (scripts/check-settings.js
// has a scanner for the same trap, but it keeps template contents, and those are
// the comments that have to go here.)
function stripCssComments(source) {
    return source.replace(/(?<![\w/*'"])\/\*[^`]*?\*\//g, '');
}

// Collect CSS rules out of a runtime module by matching the rules themselves.
//
// Parsing template-literal boundaries was the wrong tool: ytkit.js nests
// templates and interpolations, so a backtick scan dropped 85 of 129 candidate
// chunks including every install-prompt rule. Missing rules do not fail loudly
// here; the child simply inherits the panel colour and the row reads as a pass.
// A rule is self-delimiting, so nesting elsewhere cannot corrupt it. Same
// approach scripts/check-light-theme-lane.js uses.
// Remove at-rule blocks whole, condition and body together.
//
// The rule matcher below takes any prelude{body} pair with no nested braces,
// which means the INNER rules of an at-rule survive while the condition that
// gates them is discarded. ytkit.js ships a @media (forced-colors: active)
// block that repaints .ytkit-speed-popup, .ytkit-stream-links-panel and
// .ytkit-dl-history-panel with Canvas/CanvasText, so hoisting it applied the
// forced-colors palette to every render in the probe page and the measured
// grounds were not the shipped ones at all.
//
// Dropping these blocks means the probe does not cover them. That is the
// honest default: it models a normal render, and a surface whose only lane is
// inside a media query has no lane in a normal render either.
function stripAtRuleBlocks(source) {
    const AT = /@(?:media|supports|keyframes|-webkit-keyframes|container|layer|scope)\b[^{;]{0,300}\{/g;
    const cuts = [];
    let match;
    while ((match = AT.exec(source)) !== null) {
        let depth = 0;
        let index = match.index + match[0].length - 1;
        const limit = Math.min(source.length, index + 60000);
        for (; index < limit; index += 1) {
            const ch = source[index];
            if (ch === '{') depth += 1;
            else if (ch === '}') {
                depth -= 1;
                if (depth === 0) break;
            }
        }
        // Unbalanced inside the window means this was not an at-rule after all
        // (a stray @ in JS, an interpolation). Leave it to the rule matcher.
        if (depth !== 0) continue;
        cuts.push([match.index, index + 1]);
        AT.lastIndex = index + 1;
    }
    if (!cuts.length) return source;
    let out = '';
    let cursor = 0;
    for (const [start, end] of cuts) {
        out += source.slice(cursor, start);
        cursor = end;
    }
    return out + source.slice(cursor);
}

// Every paren, bracket and quote in a selector closes inside it.
function isBalancedPrelude(prelude) {
    const expected = [];
    let quote = null;
    for (let index = 0; index < prelude.length; index += 1) {
        const ch = prelude[index];
        if (quote) {
            if (ch === '\\') index += 1;
            else if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '(') expected.push(')');
        else if (ch === '[') expected.push(']');
        else if ((ch === ')' || ch === ']') && expected.pop() !== ch) return false;
    }
    return !quote && expected.length === 0;
}

function extractCss(relative, exportName) {
    const abs = path.join(REPO_ROOT, relative);
    if (!fs.existsSync(abs)) return [];
    const source = exportName
        ? (delete require.cache[require.resolve(abs)], String(require(abs)[exportName] || ''))
        : fs.readFileSync(abs, 'utf8');

    // Comments first. A comment body is not brace-delimited, so the rule
    // matcher below happily reads its tail as a selector prelude and emits an
    // invalid rule. CSS error recovery then skips to the next `}` and eats the
    // real rule that followed, which is how the primary-text lane went missing
    // while the muted and subtle lanes survived.
    const withoutComments = stripAtRuleBlocks(stripCssComments(source));

    const rules = [];
    // <prelude>{<body>} with no nested braces and no backtick or semicolon in
    // the prelude, which excludes JS statements by shape.
    const RULE = /([^{}`;]{3,2000})\{([^{}`]{0,4000})\}/g;
    let match;
    while ((match = RULE.exec(withoutComments)) !== null) {
        // injectStyle(['a{..}', 'b{..}'].join('')) leaves the string joint "', '" in front
        // of every rule after the first, and Chromium drops each one as a bad selector.
        const selector = match[1].trim().replace(/^(['"])\s*,\s*\1/, '').trim().replace(/\s+/g, ' ');
        const body = match[2];
        // Keep the token-definition blocks too. They are `:root {` and
        // `html:not([dark]) {`, which name no ytkit class, so a selector-only
        // filter dropped them and every `var(--ytkit-premium-*)` in the page
        // resolved to nothing. The declaration then falls back to the inherited
        // page colour, which is exactly what a missing lane looks like.
        const definesTokens = /--ytkit-[a-z0-9-]+\s*:/i.test(body);
        if (!/[.#]ytkit-/.test(selector) && !definesTokens) continue;
        if (/=>|function|return |if \(|for \(|catch|typeof |await /.test(selector)) continue;
        // parentEl.querySelector('.x')?.focus({ preventScroll: true }) has the shape of a
        // rule too. The parser reads its open paren as running on, and takes the rest of
        // that <style> with it.
        if (!isBalancedPrelude(selector)) continue;
        // The OLED and accent themes, settings that are off by default. They name
        // html:not([light]), which this page always matches, and they'd paint YouTube's
        // tokens near black under every surface in a light render.
        if (selector.includes('html:not([light])')) continue;
        // A declaration block has at least one property.
        if (!/[a-z-]+\s*:/i.test(body)) continue;
        rules.push(selector.replace(/\$\{[^}]*\}/g, '0')
            + '{' + body.replace(/\$\{[^}]*\}/g, '0') + '}');
    }
    // One <style> per rule would be thousands of elements; batch them, and a
    // batch is safe because each rule is already balanced.
    const batches = [];
    for (let i = 0; i < rules.length; i += 200) batches.push(rules.slice(i, i + 200).join('\n'));
    return batches;
}

function allCases() {
    const surfaceCss = String(require(path.join(REPO_ROOT, 'extension/core/settings-visual-system.js'))
        .SURFACE_VISUAL_SYSTEM_CSS || '');
    const sources = STYLE_SOURCES
        .filter(([, name]) => !name)
        .map(([rel]) => path.join(REPO_ROOT, rel))
        .filter((abs) => fs.existsSync(abs))
        .map((abs) => fs.readFileSync(abs, 'utf8'));
    const listed = new Set(CASES.map(([panel, child]) => panel + '>' + child));
    const extra = derivedCases(surfaceCss, sources)
        .filter(([panel, child]) => !listed.has(panel + '>' + child));
    return [...CASES, ...extra];
}

function buildPage(stageDir) {
    fs.mkdirSync(stageDir, { recursive: true });
    const sheets = STYLE_SOURCES
        .flatMap(([rel, name]) => extractCss(rel, name))
        .map((chunk) => `<style>${chunk}</style>`)
        .join('\n');
    const markup = allCases().map(([panel, child, , , tag = 'div'], index) =>
        `<div ${panel.startsWith('#') ? `id="${panel.slice(1)}"`
            : panel.startsWith('ytkit-mediadl-install-prompt') || panel.startsWith('ytkit-reaction-spammer-panel')
                ? `id="${panel}"` : `class="${panel}"`} data-probe-panel="${index}">`
        + `<${tag} class="${child}" data-probe="${index}">Sample text 123</${tag}>`
        + `</div>`
    ).join('\n');
    const html = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:#fff;color:#0f0f0f}
html[dark],html[dark] body{background:#0f0f0f;color:#fff}
[data-probe-panel]{display:block;margin:8px;padding:12px}</style>
${sheets}
</head><body>${markup}</body></html>`;
    const file = path.join(stageDir, 'light-surface-probe.html');
    fs.writeFileSync(file, html);
    return file;
}

const READ_ROWS = `(() => {
    const parse = (value) => {
        // What a color-mix() computes to.
        const mixed = String(value).match(/color\\(srgb ([\\d.e-]+) ([\\d.e-]+) ([\\d.e-]+)(?: \\/ ([\\d.e-]+))?\\)/);
        if (mixed) {
            return { r: mixed[1] * 255, g: mixed[2] * 255, b: mixed[3] * 255, a: mixed[4] === undefined ? 1 : Number(mixed[4]) };
        }
        const m = String(value).match(/rgba?\\(([^)]+)\\)/);
        if (!m) return null;
        const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    };
    // Real source-over. Two washes stacked are still translucent, so the walk has to go on.
    const over = (fg, bg) => {
        const a = fg.a + bg.a * (1 - fg.a);
        if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
        const mix = (top, under) => (top * fg.a + under * bg.a * (1 - fg.a)) / a;
        return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b), a };
    };
    const lum = (c) => {
        const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    };
    // Every colour a gradient paints, so the worst one can be measured.
    //
    // A gradient ground reports backgroundColor as rgba(0,0,0,0). Reading only
    // backgroundColor therefore walked straight past it to whatever opaque
    // colour sat behind, which is how .ytkit-speed-popup measured 15.81:1 for
    // text that actually sits on a near-black gradient at 1.02:1.
    const stopsOf = (node) => {
        const image = getComputedStyle(node).backgroundImage;
        if (!image || image === 'none') return [];
        const out = [];
        // Escaped twice: this block is a template literal that becomes page
        // script. A single backslash is eaten here and the regex degrades to
        // rgba?(([^)]+)) — which captures "(20, 24, 32, 0.96" and parses the
        // red channel as NaN.
        const RGB = /rgba?\\(([^)]+)\\)/g;
        let m;
        while ((m = RGB.exec(image)) !== null) {
            const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
            out.push({ r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 });
        }
        return out;
    };
    // Walk up compositing every translucent background until an opaque one is
    // reached, which is what the browser paints against. Returns every ground
    // the element can sit on: one per gradient stop where a gradient is
    // involved, otherwise a single colour.
    const groundsOf = (el) => {
        let node = el;
        let accs = [null];
        while (node) {
            const stops = stopsOf(node);
            const bg = parse(getComputedStyle(node).backgroundColor);
            const colored = bg && bg.a > 0;
            // The image paints over this element's own colour, and both sit under whatever
            // has been collected so far. Fan out: one branch per stop.
            const paints = stops.length
                ? stops.map((stop) => (colored ? over(stop, bg) : stop))
                : colored ? [bg] : [];
            if (paints.length) {
                accs = accs.flatMap((acc) => paints.map((paint) => (acc ? over(acc, paint) : paint)));
            }
            if (accs.every((acc) => acc && acc.a >= 0.999)) return accs;
            node = node.parentElement;
        }
        const page = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
        return accs.map((acc) => (acc ? over(acc, page) : page));
    };
    const rows = [];
    for (const el of document.querySelectorAll('[data-probe]')) {
        const fg = parse(getComputedStyle(el).color);
        const grounds = groundsOf(el);
        if (!fg || !grounds.length) { rows.push({ index: Number(el.dataset.probe), error: 'unreadable' }); continue; }
        // The worst stop is the one a reader has to cope with.
        let ground = grounds[0];
        let worst = ratio(over(fg, ground), ground);
        for (const candidate of grounds) {
            const value = ratio(over(fg, candidate), candidate);
            if (value < worst) { worst = value; ground = candidate; }
        }
        // Did any stylesheet actually reach this element? A probe that loads
        // no rules still computes a perfectly comfortable ratio against the
        // page defaults, which is how three separate extraction bugs in this
        // script read as passes. Compare against a bare sibling with the same
        // theme: identical colour AND identical ground means nothing matched.
        const bare = document.createElement('div');
        bare.textContent = 'x';
        document.body.appendChild(bare);
        const bareColor = getComputedStyle(bare).color;
        const bareGround = groundsOf(bare)[0];
        bare.remove();
        const sameColor = getComputedStyle(el).color === bareColor;
        const sameGround = Math.round(ground.r) === Math.round(bareGround.r)
            && Math.round(ground.g) === Math.round(bareGround.g)
            && Math.round(ground.b) === Math.round(bareGround.b);
        rows.push({
            index: Number(el.dataset.probe),
            color: getComputedStyle(el).color,
            ground: 'rgb(' + Math.round(ground.r) + ', ' + Math.round(ground.g) + ', ' + Math.round(ground.b) + ')',
            ratio: Number(worst.toFixed(2)),
            unstyled: sameColor && sameGround
        });
    }
    return rows;
})()`;

// How many rules a sheet may lose to the CSS parser before the run fails. Chromium drops
// ::-moz-range-thumb, which costs one. Something that isn't CSS costs everything after it.
const SHEET_LOSS_LIMIT = 1;

async function main() {
    const wantJson = process.argv.includes('--json');
    const browserPath = findBrowser('');
    if (!browserPath) {
        console.error('[light-surface-probe] no Chromium-family browser found');
        process.exit(2);
    }

    const stageDir = path.join(REPO_ROOT, 'build', 'light-surface-probe');
    fs.rmSync(stageDir, { recursive: true, force: true });
    const pagePath = buildPage(stageDir);
    sweepStaleProfiles();
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-light-probe-'));

    const browser = spawn(browserPath, [
        '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`,
        '--no-first-run', '--no-default-browser-check', '--disable-gpu',
        '--window-size=1280,900', `file://${pagePath.replace(/\\/g, '/')}`
    ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });

    let stderrBuf = '';
    const devtoolsUrl = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no DevTools endpoint')), 45000);
        browser.stderr.on('data', (chunk) => {
            stderrBuf += chunk;
            const found = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
            if (found) { clearTimeout(timer); resolve(found[1]); }
        });
        browser.on('exit', (code) => { clearTimeout(timer); reject(new Error(`browser exited (${code})`)); });
    });

    const failures = [];
    const report = { dark: [], light: [], hover: { dark: [], light: [] } };
    try {
        const port = new URL(devtoolsUrl).port;
        const page = await waitFor(async () => {
            const list = await httpGetJson(`http://127.0.0.1:${port}/json/list`).catch(() => []);
            return list.find((entry) => entry.type === 'page'
                && String(entry.url || '').includes('light-surface-probe.html')) || null;
        }, 45000, 'the probe page');

        const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
        await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
        const client = new DevtoolsClient(ws);
        await client.send('Page.enable');
        await client.send('Runtime.enable');
        await client.send('DOM.enable');
        await client.send('CSS.enable');
        await sleep(400);

        // Nothing here fails loudly. A sheet the parser gave up on leaves its rows reading
        // the browser's defaults, and they pass: 174 rules went missing that way, with
        // every surface reported clear of AA.
        const written = [...fs.readFileSync(pagePath, 'utf8').matchAll(/<style>([\s\S]*?)<\/style>/g)]
            .map((sheet) => (sheet[1].match(/\{/g) || []).length);
        const kept = await client.evaluate('[...document.styleSheets].map((sheet) => sheet.cssRules.length)');
        written.forEach((count, index) => {
            if (count - kept[index] <= SHEET_LOSS_LIMIT) return;
            failures.push(`sheet ${index} kept only ${kept[index]} of ${count} rules; something in it isn't CSS`);
        });

        // A row and the panel around it both count as hovered, as they do under a
        // real pointer. A rule that only matches a real <button> can't fire on these
        // <div>s, so this covers hover rules written on a class.
        const { root } = await client.send('DOM.getDocument', { depth: 0 });
        const { nodeIds } = await client.send('DOM.querySelectorAll', {
            nodeId: root.nodeId,
            selector: '[data-probe], [data-probe-panel]'
        });
        const forceState = (forcedPseudoClasses) => Promise.all(nodeIds.map((nodeId) =>
            client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })));

        for (const theme of ['dark', 'light']) {
            await client.evaluate(theme === 'dark'
                ? `document.documentElement.setAttribute('dark', ''); true`
                : `document.documentElement.removeAttribute('dark'); true`);
            await client.evaluate(SETTLE_ANIMATIONS_EXPRESSION);
            report[theme] = await client.evaluate(READ_ROWS);
            await forceState(['hover']);
            // The hover rules declare transitions too; read once they finish.
            await client.evaluate(SETTLE_ANIMATIONS_EXPRESSION);
            report.hover[theme] = await client.evaluate(READ_ROWS);
            await forceState([]);
            await client.evaluate(SETTLE_ANIMATIONS_EXPRESSION);
        }
        ws.close();
    } finally {
        const browserExited = await stopBrowser(browser);
        try {
            fs.rmSync(profileDir, PROFILE_RM_OPTIONS);
        } catch (error) {
            console.warn(`[probe-light-surfaces] could not remove ${profileDir}: ${error.code || error.message}`
                + (browserExited ? '' : ' (the browser was still running)'));
        }
    }

    const lines = [];
    const cases = allCases();
    for (let index = 0; index < cases.length; index += 1) {
        const [, , label, large] = cases[index];
        const floor = large ? AA_LARGE : AA_NORMAL;
        for (const theme of ['dark', 'light']) {
            const row = report[theme].find((entry) => entry.index === index);
            if (!row || row.error) { failures.push(`${label} [${theme}] unreadable`); continue; }
            if (row.unstyled) {
                failures.push(`${label} [${theme}] matched no rule; the probe is measuring the page, not the surface`);
                lines.push(`  DEAD ${label.padEnd(28)} ${theme.padEnd(6)}` + '   no rule matched');
                continue;
            }
            const ok = row.ratio >= floor;
            if (!ok) failures.push(`${label} [${theme}] ${row.ratio}:1 on ${row.ground} (floor ${floor}:1)`);
            lines.push(`  ${ok ? 'OK  ' : 'FAIL'} ${label.padEnd(28)} ${theme.padEnd(6)}`
                + `${String(row.ratio).padStart(6)}:1   ${row.color} on ${row.ground}`);
            const hovered = report.hover[theme].find((entry) => entry.index === index);
            if (!hovered || hovered.error) { failures.push(`${label} hovered [${theme}] unreadable`); continue; }
            if (hovered.ratio >= floor) continue;
            failures.push(`${label} hovered [${theme}] ${hovered.ratio}:1 on ${hovered.ground} (floor ${floor}:1)`);
            lines.push(`  FAIL ${(label + ', hovered').padEnd(28)} ${theme.padEnd(6)}`
                + `${String(hovered.ratio).padStart(6)}:1   ${hovered.color} on ${hovered.ground}`);
        }
    }

    if (wantJson) console.log(JSON.stringify(report, null, 2));
    else lines.forEach((line) => console.log(line));

    if (failures.length) {
        console.error(`\n[light-surface-probe] FAIL — ${failures.length} surface(s) below the floor, or a sheet lost:`);
        failures.forEach((entry) => console.error('  ' + entry));
        process.exit(1);
    }
    console.log(`\n[light-surface-probe] PASS — ${allCases().length} surface(s) clear AA in dark and light`);
}

if (require.main === module) {
    main().catch((error) => {
        console.error('[light-surface-probe] ' + (error && error.message ? error.message : error));
        process.exit(2);
    });
}

module.exports = { CASES, allCases, derivedCases, extractCss, isBalancedPrelude, buildPage, READ_ROWS };
