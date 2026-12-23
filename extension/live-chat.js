(() => {
    'use strict';

    const factory = globalThis.YTKitFeatures?.liveChat?.createLiveChatRuntime;
    const core = globalThis.YTKitCore;
    const api = globalThis.YTKitBrowser;
    const browser = api?.ns;
    if (typeof factory !== 'function' || !core?.isLiveChatFrame?.() || !browser) return;

    // The language picked in the popup. This frame doesn't load the page's
    // t(), so it reads the pick itself before anything is drawn.
    let picked = null;
    const t = (key) => picked?.[key] || browser.i18n?.getMessage?.(key) || '';

    async function readPickedLanguage() {
        try {
            const stored = (await browser.storage?.local?.get?.('_localeOverride'))?._localeOverride;
            const locale = typeof stored === 'string' ? stored.trim() : '';
            if (api.isBundledLocale(locale)) picked = await api.readLocaleMessages(locale);
        } catch (error) {
            console.warn('[Astra Deck] Live chat could not load the picked language:', error);
        }
    }

    const runtime = factory({ browser, core, t });
    globalThis.__YTKIT_LIVE_CHAT_RUNTIME__?.destroy?.();
    globalThis.__YTKIT_LIVE_CHAT_RUNTIME__ = runtime;
    void readPickedLanguage().then(() => runtime.start()).catch((error) => {
        console.warn('[Astra Deck] Live-chat runtime failed to start:', error);
        runtime.destroy();
    });
})();
