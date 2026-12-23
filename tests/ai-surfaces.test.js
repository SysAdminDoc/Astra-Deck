'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const REPO_ROOT = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(REPO_ROOT, ...parts), 'utf8');
const ytkitSource = read('extension', 'ytkit.js');
const earlyCss = read('extension', 'early.css');
const watchPackSource = read('extension', 'core', 'selector-packs', 'watch.js');
const engagementPackSource = read('extension', 'core', 'selector-packs', 'engagementPanels.js');
const defaultSettings = JSON.parse(read('extension', 'default-settings.json'));
const settingsSchema = require(path.join(REPO_ROOT, 'extension', 'core', 'settings-schema.js'));

const captureTokenSources = [
    read('tests', 'fixtures', 'yt-watch.tokens.txt'),
    read('tests', 'fixtures', 'yt-home.tokens.txt'),
    read('tests', 'fixtures', 'yt-subscriptions.tokens.txt')
].join('\n');

function featureBlock(id) {
    const start = ytkitSource.indexOf(`cssFeature('${id}'`);
    assert.ok(start >= 0, `cssFeature(${id}) must exist`);
    const next = ytkitSource.indexOf('\n        cssFeature(', start + 1);
    return ytkitSource.slice(start, next >= 0 ? next : undefined);
}

function loadSelectorPacks() {
    const context = { console, globalThis: null };
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(watchPackSource, context, { filename: 'watch.js' });
    vm.runInContext(engagementPackSource, context, { filename: 'engagementPanels.js' });
    return context.YTKitCore.SurfacePackRegistry;
}

test('AI surface controls have independent schema defaults and localized feature copy', () => {
    const expectedKeys = [
        'hideAskAi',
        'hideGeminiButtons',
        'hideAiSummary',
        'hideAiContextPanels'
    ];
    const schemaByKey = new Map(settingsSchema.SETTINGS_SCHEMA.map((entry) => [entry.key, entry]));

    for (const key of expectedKeys) {
        assert.equal(defaultSettings[key], true, `${key} should preserve the legacy enabled default`);
        const entry = schemaByKey.get(key);
        assert.ok(entry, `${key} must be present in the settings schema`);
        assert.equal(entry.category, 'watch-player', `${key} belongs with watch-page controls`);
        assert.equal(entry.scope, 'watch', `${key} must be watch-scoped`);
        assert.equal(entry.destroyRequired, true, `${key} must tear down its injected CSS`);
        assert.match(featureBlock(key), new RegExp(`t\\('feature_${key}_(?:name|desc)'`),
            `${key} must resolve its visible copy through i18n`);
    }
});

test('combined AI CSS is split without cross-hiding the independent surfaces', () => {
    const ask = featureBlock('hideAskAi');
    const gemini = featureBlock('hideGeminiButtons');
    const summary = featureBlock('hideAiSummary');
    const context = featureBlock('hideAiContextPanels');

    assert.match(ask, /conversational-ui-watch-metadata-button-view-model/);
    assert.match(ask, /ytd-reel-shelf-renderer:has\(\[is-ask-ai\]\)/);
    assert.doesNotMatch(ask, /target-id\*="summary"|info_outline|ytd-factoid-renderer/);

    assert.match(gemini, /data-action="gemini"/);
    assert.match(gemini, /target-id\*="gemini"/);
    assert.doesNotMatch(gemini, /target-id\*="summary"|info_outline|ytd-factoid-renderer/);

    assert.match(summary, /target-id\*="ai-summary"/);
    assert.match(summary, /target-id\*="summary"/);
    assert.doesNotMatch(summary, /conversational-ui-watch-metadata-button-view-model|is-ask-ai|info_outline|ytd-factoid-renderer/);

    assert.match(context, /ytd-info-panel-content-renderer:has\(\[icon="info_outline"\]\)/);
    assert.match(context, /ytd-factoid-renderer/);
    assert.doesNotMatch(context, /conversational-ui-watch-metadata-button-view-model|is-ask-ai|target-id\*="summary"/);
});

test('Hide Ask AI reaches every place the watch page puts it, by names that are not words', () => {
    // Read signed in with a Japanese page, 2026-12-22.
    for (const surface of [
        'ytd-watch-metadata #flexible-item-buttons > yt-button-view-model:has(.you-chat-entrypoint-button)',
        'yt-player-quick-action-buttons > .you-chat-entrypoint-button',
        'yt-video-description-youchat-section-view-model',
        'ytd-engagement-panel-section-list-renderer[target-id="PAyouchat"]',
        // On a narrow window the button moves into the "..." menu, where only its icon names it.
        'ytd-popup-container ytd-menu-service-item-renderer:has(path[d^="M12 2a1 1 0 00-1 1 8 8 0 01-8 8 1 1 0 000 2 8 8 0 018 8"])'
    ]) {
        assert.ok(featureBlock('hideAskAi').includes(surface), surface);
        assert.ok(earlyCss.includes(`body.ytkit-hideAskAi ${surface}`), surface);
    }
    const ask = loadSelectorPacks().get('watch').hooks;
    assert.match(ask['element.askButton'].stable[0], /\.you-chat-entrypoint-button button$/);
    assert.match(ask['action.ask'].stable[0], /you-chat-entrypoint-button/);
});

test('Hide AI Summary reaches the Summary row on search results and leaves chapter rows', () => {
    // Captured live 2026-10-31, signed out: both rows are this tag, only the AI
    // one carries the attribute, and it doesn't depend on the page's language.
    const row = 'ytd-expandable-metadata-renderer[has-video-summary]';
    assert.ok(featureBlock('hideAiSummary').includes(row));
    assert.ok(earlyCss.includes(`body.ytkit-hideAiSummary ${row}`));

    for (const source of [featureBlock('hideAiSummary'), earlyCss]) {
        for (const match of source.matchAll(/ytd-expandable-metadata-renderer(.?)/g)) {
            assert.equal(match[1], '[', 'a bare tag selector would hide chapter rows too');
        }
    }
});

test('Hide Ask AI reaches the search box and Shorts, and only by what marks a row as Ask', () => {
    // From YouTube's own component templates, 2026-12-23. The Search button
    // beside the Ask one shares its class, and ordinary rows share theirs, so
    // each rule names the button's own id or the spark icon.
    for (const surface of [
        'yt-searchbox [client-ve-type="307188"]',
        'yt-searchbox .ytSearchboxComponentAddMultimodalContextButtonContainer',
        'yt-searchbox .ytSearchboxComponentAiSuggestionsContainer',
        'yt-searchbox div:has(> .ytSearchboxComponentSuggestionsHeader)',
        'yt-searchbox .ytSuggestionComponentSuggestion:has(path[d^="M19 0a5 5 0 01-5 5"])',
        'yt-searchbox .ytSuggestionComponentSuggestion:has(.ytSuggestionComponentAskHistorySubtitle)',
        'ytd-shorts button-view-model:has(path[d^="M12 2a1 1 0 00-1 1 8 8 0 01-8 8 1 1 0 000 2 8 8 0 018 8"])'
    ]) {
        assert.ok(featureBlock('hideAskAi').includes(surface), surface);
        assert.ok(earlyCss.includes(`body.ytkit-hideAskAi ${surface}`), surface);
    }
    for (const source of [featureBlock('hideAskAi'), earlyCss]) {
        assert.doesNotMatch(source, /ytSearchboxComponentActionsButton(?!Multimodal)/, 'the Search button shares this class');
        assert.doesNotMatch(source, /ytSuggestionComponentSuggestion(?!:has\()/, 'every suggestion row has this class');
    }
});

test('Hide AI Summary reaches the description and the live chat banner, never the pinned message', () => {
    for (const surface of [
        'ytd-structured-description-content-renderer > #video-summary',
        'yt-live-chat-banner-renderer:has(yt-live-chat-banner-chat-summary-renderer)'
    ]) {
        assert.ok(featureBlock('hideAiSummary').includes(surface), surface);
        assert.ok(earlyCss.includes(`body.ytkit-hideAiSummary ${surface}`), surface);
    }
    for (const source of [featureBlock('hideAiSummary'), earlyCss]) {
        assert.doesNotMatch(source, /yt-live-chat-banner-renderer(?!:has\()/, 'a pinned message uses the same banner');
    }
});

test('AI early-hide rules are body-scoped for every independent toggle', () => {
    for (const id of ['hideAskAi', 'hideGeminiButtons', 'hideAiSummary', 'hideAiContextPanels']) {
        assert.match(
            earlyCss,
            new RegExp(`body\\.ytkit-${id}[^\\{]+\\{`),
            `early.css must gate ${id} behind its runtime body class`
        );
    }
});

test('AI surface selector packs expose frozen hook chains', () => {
    const registry = loadSelectorPacks();
    const watch = registry.get('watch');
    const panels = registry.get('engagementPanels');
    assert.ok(watch?.hooks?.['element.askAiSurface']);
    assert.ok(panels?.hooks?.['panel.aiSummary']);
    assert.ok(panels?.hooks?.['panel.aiContext']);
    assert.ok(panels?.hooks?.['panel.gemini']);

    for (const entry of [
        watch.hooks['element.askAiSurface'],
        panels.hooks['panel.aiSummary'],
        panels.hooks['panel.aiContext'],
        panels.hooks['panel.gemini']
    ]) {
        assert.ok(Object.isFrozen(entry));
        assert.ok(Object.isFrozen(entry.stable));
        assert.ok(Object.isFrozen(entry.fallback));
        assert.ok(entry.stable.length > 0);
        assert.ok(entry.fallback.length > 0);
    }
});

test('AI selector canaries retain capture-backed structural hosts', () => {
    const canaries = {
        ask: ['ytd-watch-metadata', 'ytd-reel-shelf-renderer'],
        gemini: ['ytd-watch-metadata', 'ytd-engagement-panel-section-list-renderer'],
        summary: ['ytd-engagement-panel-section-list-renderer'],
        context: ['ytd-info-panel-content-renderer', 'ytd-factoid-renderer']
    };
    const runtimeSources = [ytkitSource, earlyCss, watchPackSource, engagementPackSource];

    for (const [surface, tokens] of Object.entries(canaries)) {
        for (const token of tokens) {
            assert.match(captureTokenSources, new RegExp(`^${token}$`, 'm'),
                `${surface} canary ${token} must remain present in a captured fixture`);
            assert.ok(runtimeSources.some((source) => source.includes(token)),
                `${surface} runtime selectors must retain ${token}`);
        }
    }
});
