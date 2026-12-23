'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..');
const pageSource = fs.readFileSync(path.join(repoRoot, 'extension', 'core', 'page.js'), 'utf8');
const urlSource = fs.readFileSync(path.join(repoRoot, 'extension', 'core', 'url.js'), 'utf8');

function loadCoreAtUrl(href, loadedFrom = href) {
    const parsed = new URL(href);
    const location = {
        href: parsed.href,
        origin: parsed.origin,
        host: parsed.host,
        hostname: parsed.hostname,
        pathname: parsed.pathname,
        search: parsed.search
    };
    const context = {
        URL,
        URLSearchParams,
        globalThis: null,
        location,
        window: {
            location,
            performance: { getEntriesByType: (type) => (type === 'navigation' && loadedFrom ? [{ name: loadedFrom }] : []) }
        }
    };
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(pageSource, context, { filename: 'extension/core/page.js' });
    vm.runInContext(urlSource, context, { filename: 'extension/core/url.js' });
    return context.globalThis.YTKitCore;
}

test('core page helpers classify library and playlist routes correctly', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/feed/you');
    assert.equal(core.getCurrentPage('/feed/you'), core.PageTypes.LIBRARY);
    assert.equal(core.getCurrentPage('/playlist'), core.PageTypes.PLAYLIST);
    assert.equal(core.getCurrentPage('/watch'), core.PageTypes.WATCH);
});

test('core video id helper supports watch query routes', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(core.getVideoId(), 'dQw4w9WgXcQ');
    assert.equal(core.extractVideoIdFromUrl('https://www.youtube.com/watch?v=9bZkp7q19f0&list=PL123'), '9bZkp7q19f0');
});

test('core video id helper supports shorts, live, and embed routes', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ');
    assert.equal(core.getVideoId(), 'dQw4w9WgXcQ');
    assert.equal(core.extractVideoIdFromUrl('https://www.youtube.com/live/9bZkp7q19f0'), '9bZkp7q19f0');
    assert.equal(core.extractVideoIdFromUrl('https://www.youtube.com/embed/M7lc1UVf-VE?start=30'), 'M7lc1UVf-VE');
});

test('core helpers treat youtube.com/live/<id> as a watch page', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/live/dQw4w9WgXcQ?si=abc');
    assert.equal(core.getCurrentPage(), core.PageTypes.WATCH);
    assert.equal(core.isWatchPagePath(), true);
    assert.equal(core.getVideoId(), 'dQw4w9WgXcQ');
    assert.equal(core.getCurrentPage('/live/dQw4w9WgXcQ/'), core.PageTypes.WATCH);
    // A channel's live tab and the chat iframe are not watch pages.
    assert.equal(core.getCurrentPage('/@LofiGirl/live'), core.PageTypes.CHANNEL);
    assert.equal(core.getCurrentPage('/live_chat'), core.PageTypes.LIVE_CHAT);
    assert.equal(core.isWatchPagePath('/live/abc123'), false);
    assert.equal(core.isWatchPagePath('/live/dQw4w9WgXcQ/extra'), false);
});

test('core helpers treat youtu.be short links as watch pages', () => {
    const core = loadCoreAtUrl('https://youtu.be/dQw4w9WgXcQ?t=43');
    assert.equal(core.getCurrentPage(), core.PageTypes.WATCH);
    assert.equal(core.getCurrentPage('/dQw4w9WgXcQ', 'youtu.be'), core.PageTypes.WATCH);
    assert.equal(core.getVideoId(), 'dQw4w9WgXcQ');
    assert.equal(core.extractVideoIdFromUrl('https://youtu.be/9bZkp7q19f0?si=abc123'), '9bZkp7q19f0');
});

test('core video id helper rejects invalid path segments and invalid urls', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/shorts/not-a-real-video-id');
    assert.equal(core.getVideoId(), null);
    assert.equal(core.extractVideoIdFromUrl('https://www.youtube.com/embed/not-real'), null);
    assert.equal(core.extractVideoIdFromUrl('not a valid url'), null);
});

test('cleanYouTubeShareUrl strips trackers while preserving playback state', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(
        core.cleanYouTubeShareUrl('https://www.youtube.com/watch?v=9bZkp7q19f0&si=share-id&pp=tracking&t=43#details'),
        'https://youtu.be/9bZkp7q19f0?t=43#details'
    );
    assert.equal(
        core.cleanYouTubeShareUrl(
            'https://www.youtube.com/watch?v=9bZkp7q19f0&feature=shared&t=43',
            { shortenWatch: false }
        ),
        'https://www.youtube.com/watch?v=9bZkp7q19f0&t=43'
    );
    assert.equal(
        core.cleanYouTubeShareUrl('https://example.com/watch?si=must-stay'),
        'https://example.com/watch?si=must-stay'
    );
});

test('the safe mode link still counts after YouTube cleans the address bar', () => {
    // Seen live 2026-12-23: by document_idle /watch?v=...&ytkit=safe reads
    // /watch?v=..., and every feature started as usual.
    const watch = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    assert.equal(loadCoreAtUrl(watch, `${watch}&ytkit=safe`).getLoadUrlParam('ytkit'), 'safe');
    assert.equal(loadCoreAtUrl('https://www.youtube.com/', 'https://www.youtube.com/?ytkit=safe').getLoadUrlParam('ytkit'), 'safe');
    assert.equal(loadCoreAtUrl(`${watch}&ytkit=safe`).getLoadUrlParam('ytkit'), 'safe');
    assert.equal(loadCoreAtUrl(watch).getLoadUrlParam('ytkit'), null, 'a reload loads the cleaned address');
    assert.equal(loadCoreAtUrl(watch, '').getLoadUrlParam('ytkit'), null, 'no navigation entry');
    assert.equal(loadCoreAtUrl(watch, 'not a url').getLoadUrlParam('ytkit'), null);

    const ytkit = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit.js'), 'utf8');
    const start = ytkit.indexOf('const isSafeMode = ');
    assert.match(ytkit.slice(start, start + 220), /getLoadUrlParam\('ytkit'\) === 'safe'/);
});

test('unwrapYouTubeRedirectUrl accepts only HTTP(S) targets from YouTube wrappers', () => {
    const core = loadCoreAtUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    const target = 'https://example.com/article?ref=author#section';
    assert.equal(
        core.unwrapYouTubeRedirectUrl(`https://www.youtube.com/redirect?q=${encodeURIComponent(target)}&event=video_description`),
        target
    );
    assert.equal(
        core.unwrapYouTubeRedirectUrl(`https://www.youtube.com/redirect?url=${encodeURIComponent(target)}`),
        target
    );
    const unsafe = 'https://www.youtube.com/redirect?q=javascript%3Aalert%281%29';
    assert.equal(core.unwrapYouTubeRedirectUrl(unsafe), unsafe);
    const foreign = `https://attacker.example/redirect?q=${encodeURIComponent(target)}`;
    assert.equal(core.unwrapYouTubeRedirectUrl(foreign), foreign);
});
