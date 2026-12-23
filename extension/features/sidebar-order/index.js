(() => {
    'use strict';

    // extension/features/sidebar-order/index.js
    //
    // Classic Sidebar and Sidebar Channels A to Z. The rearranging happens in
    // ytkit-main.js, which can reach the data YouTube draws its sidebar from.
    // This half says which of the two are on, and asks for another look when a
    // section or a row arrives (the sidebar is built late, or only once it's
    // opened) and after each navigation.
    //
    // The idea comes from Control Panel for YouTube, whose issue 386 also names
    // the links the new You menu leaves out, and YouTubeTweak. No code is theirs.

    const ATTR = 'data-ytkit-sidebar';
    const RULE = 'sidebarOrder';
    const ROWS = [
        'ytd-guide-section-renderer',
        'ytd-guide-section-renderer > #items > ytd-guide-entry-renderer',
        '#section-items > ytd-guide-entry-renderer'
    ].join(', ');

    // A heading that leads nowhere (Explore) keeps its text and loses the arrow
    // and the Tab stop YouTube gives every heading.
    const STYLES = `
        ytd-guide-collapsible-section-entry-renderer:not([is-collapsible]) #header-entry:not(:has(a[href])) tp-yt-paper-item{visibility:hidden;}
        ytd-guide-collapsible-section-entry-renderer:not([is-collapsible]) #header-entry:not(:has(a[href])) .title{visibility:visible;cursor:default;}
    `;

    // Shared by the two switches: they rearrange the same sidebar.
    const running = new Set();
    let looks = 0;

    function createSwitch(word, deps, feature) {
        const {
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            addScopedMutationRule = () => {},
            removeScopedMutationRule = () => {},
            publishBridgeAttribute = () => {},
            clearBridgeAttribute = () => {}
        } = deps;
        const look = () => {
            looks += 1;
            publishBridgeAttribute(ATTR, `${[...running].join('+')}:${looks}`);
        };

        return {
            ...feature,

            init() {
                running.add(word);
                if (word === 'classic') this._styleElement = injectStyle(STYLES, 'classic-sidebar', true);
                // Each rule runs once right away.
                addScopedMutationRule(RULE, ROWS, look);
                addNavigateRule(RULE, look);
            },

            destroy() {
                running.delete(word);
                this._styleElement?.remove?.();
                this._styleElement = null;
                if (running.size) {
                    look();
                    return;
                }
                removeScopedMutationRule(RULE);
                removeNavigateRule(RULE);
                clearBridgeAttribute(ATTR);
            }
        };
    }

    function createClassicSidebarFeature(deps = {}) {
        const { t = (_key, fallback) => fallback } = deps;
        return createSwitch('classic', deps, {
            id: 'classicSidebar',
            name: t('feature_classicSidebar_name', 'Classic Sidebar'),
            description: t('feature_classicSidebar_desc', 'Keeps the menus in the left sidebar open under their old headings. Subscriptions goes back under Shorts, and You shows all its links.'),
            group: 'Home / Subscriptions',
            icon: 'sidebar'
        });
    }

    function createSidebarChannelsByNameFeature(deps = {}) {
        const { t = (_key, fallback) => fallback } = deps;
        return createSwitch('names', deps, {
            id: 'sidebarChannelsByName',
            name: t('feature_sidebarChannelsByName_name', 'Sidebar Channels A to Z'),
            description: t('feature_sidebarChannelsByName_desc', 'Lists your subscriptions in the left sidebar by name, including the ones behind Show more'),
            group: 'Home / Subscriptions',
            icon: 'list'
        });
    }

    const surface = Object.freeze({ createClassicSidebarFeature, createSidebarChannelsByNameFeature });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.sidebarOrder = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
