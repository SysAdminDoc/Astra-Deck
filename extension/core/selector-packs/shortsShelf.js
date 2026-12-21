(() => {
    'use strict';

    // extension/core/selector-packs/shortsShelf.js
    //
    // Shorts shelf + player action bar. URL path (`/shorts`) is the most
    // stable signal for the shelf — the wrapper class churns constantly and
    // `ytd-reel-shelf-renderer` keeps re-appearing under different names.
    // The player hook is kept here because Shorts uses the same route-owned
    // surface while recycling reel renderers during vertical navigation.

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    const registry = core.SurfacePackRegistry || (core.SurfacePackRegistry = new Map());
    if (registry.has('shortsShelf')) return;

    const hooks = Object.freeze({
        'action.dislike': Object.freeze({
            stable: Object.freeze([
                'ytd-reel-video-renderer[is-active] reel-action-bar-view-model dislike-button-view-model',
                'ytd-reel-video-renderer reel-action-bar-view-model dislike-button-view-model'
            ]),
            fallback: Object.freeze([
                'ytd-reel-video-renderer dislike-button-view-model',
                'reel-action-bar-view-model dislike-button-view-model'
            ])
        }),
        'shorts.activeVideo': Object.freeze({
            stable: Object.freeze([
                'ytd-reel-video-renderer[is-active] video',
                '#shorts-player video'
            ]),
            fallback: Object.freeze([])
        }),
        'shorts.shopStickers': Object.freeze({
            stable: Object.freeze([
                '.ytReelMetapanelViewModelMetapanelItem:has(> :is(yt-overlay-product-sticker, yt-shorts-disclosures-view-model))',
                'ytd-shorts yt-overlay-product-sticker',
                'ytd-reel-video-renderer yt-overlay-product-sticker',
                'ytd-shorts yt-shopping-description-shelf-view-model',
                'ytd-reel-video-renderer yt-shopping-description-shelf-view-model'
            ]),
            fallback: Object.freeze([
                'ytd-reel-video-renderer ytd-merch-shelf-renderer',
                'ytd-reel-video-renderer ytd-product-details-renderer',
                'ytd-reel-video-renderer yt-product-card-view-model'
            ])
        })
    });

    registry.set('shortsShelf', Object.freeze({
        surface: 'shortsShelf',
        stable: Object.freeze(['a[href^="/shorts"]', 'ytd-rich-shelf-renderer']),
        // grid-shelf-view-model is the 2026-10 Shorts shelf (seen live in
        // search results on 2026-10-10); the mhtml corpus predates it.
        fallback: Object.freeze(['yt-thumbnail-overlay-badge-view-model', 'ytd-reel-shelf-renderer', 'grid-shelf-view-model.ytGridShelfViewModelHost']),
        captureEvidence: Object.freeze([
            'docs/selector-fixture-workflow.md#rendered-surface-probe',
            'mhtml/YouTube.mhtml',
            'Subscriptions - YouTube.mhtml',
            'mhtml/Shorts.mhtml'
        ]),
        lastVerified: '2026-10-31',
        highChurn: true,
        needsFreshCapture: false,
        canary: Object.freeze({
            routes: Object.freeze(['shorts']),
            featureIds: Object.freeze(['removeAllShorts', 'returnDislike'])
        }),
        hooks,
        notes: 'URL path is more stable than shelf wrapper names; action.dislike targets the current Shorts reel action bar.'
    }));
})();
