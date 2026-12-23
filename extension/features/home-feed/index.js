(() => {
    'use strict';

    // extension/features/home-feed/index.js
    //
    // Hide Home Feed. early.css does the hiding off a class on <html>, and
    // core/early-switches.js adds that class at document_start, so the feed
    // never paints first. This module keeps the class from there on, and puts
    // one line on the empty page with a button that brings the feed back until
    // you leave Home.

    const HIDE_CLASS = 'ytkit-hide-home-feed';
    const SHOW_CLASS = 'ytkit-show-home-feed';
    const HOME = 'ytd-browse[page-subtype="home"]';

    const STYLES = `
        .ytkit-home-note{display:none;}
        html.ytkit-hide-home-feed:not(.ytkit-show-home-feed) ytd-browse[page-subtype="home"] > .ytkit-home-note{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:64px 24px;font:400 14px/20px Roboto,Arial,sans-serif;color:#aaa;}
        .ytkit-home-note button{min-height:36px;padding:0 16px;border:0;border-radius:12px;background:rgba(255,255,255,0.1);color:#f1f1f1;font:500 14px/20px Roboto,Arial,sans-serif;cursor:pointer;}
        .ytkit-home-note button:hover{background:rgba(255,255,255,0.2);}
        .ytkit-home-note button:focus-visible{outline:2px solid #3ea6ff;outline-offset:2px;}
        html.ytkit-hide-home-feed:not([dark]) ytd-browse > .ytkit-home-note{color:#606060;}
        html:not([dark]) .ytkit-home-note button{background:rgba(0,0,0,0.05);color:#0f0f0f;}
        html:not([dark]) .ytkit-home-note button:hover{background:rgba(0,0,0,0.1);}
        html:not([dark]) .ytkit-home-note button:focus-visible{outline-color:#065fd4;}
        @media (forced-colors:active){.ytkit-home-note button{border:1px solid ButtonText;}}
    `;

    function createHideHomeFeedFeature(deps = {}) {
        const {
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            waitForElement = () => () => {}
        } = deps;

        return {
            id: 'hideHomeFeed',
            name: t('feature_hideHomeFeed_name', 'Hide Home Feed'),
            description: t('feature_hideHomeFeed_desc', 'Leaves Home empty except for the search bar and the sidebar. A button brings the feed back until you leave the page.'),
            group: 'Home / Subscriptions',
            icon: 'eye-off',

            _onNavigate() {
                this._cancelWait?.();
                this._cancelWait = null;
                if (window.location.pathname !== '/') {
                    // "This time" ends here, so Home is empty again next time.
                    document.documentElement.classList.remove(SHOW_CLASS);
                    return;
                }
                this._cancelWait = waitForElement(HOME, (home) => this._attach(home), 15000);
            },

            _attach(home) {
                if (this._note?.parentElement === home) return;
                this._note?.remove();
                const note = document.createElement('div');
                note.className = 'ytkit-home-note';
                const text = document.createElement('span');
                text.textContent = t('homeFeedHiddenNote', 'Your Home feed is hidden.');
                const show = document.createElement('button');
                show.type = 'button';
                show.textContent = t('homeFeedShowOnce', 'Show feed this time');
                show.addEventListener('click', () => {
                    document.documentElement.classList.add(SHOW_CLASS);
                    // The button is gone now; carry on from the first video.
                    home.querySelector('ytd-rich-item-renderer a[href]')?.focus?.({ preventScroll: true });
                });
                note.append(text, show);
                home.prepend(note);
                this._note = note;
            },

            init() {
                this._note = null;
                this._styleElement = injectStyle(STYLES, 'home-feed', true);
                document.documentElement.classList.add(HIDE_CLASS);
                // Runs once right away, then on every navigation.
                addNavigateRule('hideHomeFeed', () => this._onNavigate());
            },

            destroy() {
                removeNavigateRule('hideHomeFeed');
                this._cancelWait?.();
                this._cancelWait = null;
                document.documentElement.classList.remove(HIDE_CLASS, SHOW_CLASS);
                this._note?.remove();
                this._note = null;
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const surface = Object.freeze({ createHideHomeFeedFeature });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.homeFeed = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
