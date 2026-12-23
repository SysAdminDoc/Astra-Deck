(() => {
    'use strict';

    // extension/features/profile-switch/index.js
    //
    // Two of your saved profiles side by side in YouTube's top bar, the one in
    // use filled in. Settings Profiles does the switching and picks the two;
    // this draws them and follows along when a profile is applied, renamed or
    // deleted anywhere else. The idea comes from SwitchTube (Lukoff et al., CHI
    // 2023, doi.org/10.1145/3544548.3580703), an app whose Focus and Explore
    // switch was always in view.

    const ID = 'ytkit-profile-switch';

    const STYLES = `
        .ytkit-profile-switch{display:inline-flex;flex:none;order:-1;gap:2px;margin:0 8px;padding:2px;border-radius:10px;background:rgba(255,255,255,0.1);}
        .ytkit-profile-switch button{max-width:clamp(56px,9vw,120px);height:28px;padding:0 10px;overflow:hidden;border:0;border-radius:8px;background:transparent;color:#f1f1f1;font:500 12px/28px Roboto,Arial,sans-serif;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;}
        .ytkit-profile-switch button:hover{background:rgba(255,255,255,0.12);}
        .ytkit-profile-switch button[aria-pressed="true"]{background:#f1f1f1;color:#0f0f0f;cursor:default;}
        .ytkit-profile-switch button:focus-visible{outline:2px solid #3ea6ff;outline-offset:1px;}
        html:not([dark]) .ytkit-profile-switch{background:rgba(0,0,0,0.06);}
        html:not([dark]) .ytkit-profile-switch button{color:#0f0f0f;}
        html:not([dark]) .ytkit-profile-switch button:hover{background:rgba(0,0,0,0.08);}
        html:not([dark]) .ytkit-profile-switch button[aria-pressed="true"]{background:#0f0f0f;color:#fff;}
        html:not([dark]) .ytkit-profile-switch button:focus-visible{outline-color:#065fd4;}
        @media (max-width:760px){
            .ytkit-profile-switch{margin:0 2px;}
            .ytkit-profile-switch button{padding:0 7px;}
        }
        @media (forced-colors:active){
            .ytkit-profile-switch{border:1px solid ButtonText;}
            .ytkit-profile-switch button[aria-pressed="true"]{background:Highlight;color:HighlightText;forced-color-adjust:none;}
        }
    `;

    let running = null;

    function createProfileSwitchFeature(deps = {}) {
        const {
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            waitForElement = () => () => {},
            getProfiles = () => null
        } = deps;

        return {
            id: 'profileSwitchButton',
            name: t('feature_profileSwitchButton_name', 'Profile Switch in the Top Bar'),
            description: t('feature_profileSwitchButton_desc', 'Shows two of your profiles in YouTube\'s top bar with the one in use filled in, so you can change over with one click. Needs two saved profiles.'),
            group: 'Advanced',
            icon: 'repeat',
            isSubFeature: true,
            parentId: 'settingsProfiles',

            _attach(bar) {
                if (this._box?.parentElement !== bar) {
                    this._box?.remove();
                    const box = document.createElement('div');
                    box.id = ID;
                    box.className = ID;
                    box.setAttribute('role', 'group');
                    box.setAttribute('aria-label', t('profileSwitchGroup', 'Settings profile'));
                    this._sides = [0, 1].map(() => {
                        const side = document.createElement('button');
                        side.type = 'button';
                        side.addEventListener('click', () => this._pick(side.dataset.profile));
                        box.append(side);
                        return side;
                    });
                    bar.prepend(box);
                    this._box = box;
                }
                this.refresh();
            },

            async _pick(name) {
                const profiles = getProfiles();
                if (!profiles || this._busy || profiles._activeName() === name) return;
                this._busy = true;
                try {
                    await profiles.load(name);
                } finally {
                    this._busy = false;
                    this.refresh();
                }
            },

            refresh() {
                if (!this._box) return;
                const profiles = getProfiles();
                const pair = profiles?.switchPair?.() || null;
                this._box.hidden = !pair;
                // An id rule on YouTube's bar would beat the hidden attribute.
                this._box.style.display = pair ? '' : 'none';
                if (!pair) return;
                const active = profiles._activeName();
                pair.forEach((name, index) => {
                    const side = this._sides[index];
                    const pressed = String(name === active);
                    if (side.dataset.profile !== name) {
                        side.dataset.profile = name;
                        side.textContent = name;
                    }
                    if (side.getAttribute('aria-pressed') !== pressed) side.setAttribute('aria-pressed', pressed);
                    side.title = name === active
                        ? name
                        : t('profileSwitchToTpl', 'Switch to {name}').replace('{name}', () => name);
                });
            },

            init() {
                running = this;
                this._styleElement = injectStyle(STYLES, 'profile-switch', true);
                this._onSettings = () => this.refresh();
                document.addEventListener('ytkit-settings-changed', this._onSettings);
                addNavigateRule('profileSwitchButton', () => {
                    this._cancelWait?.();
                    this._cancelWait = waitForElement('ytd-masthead #end', (bar) => this._attach(bar), 15000);
                });
            },

            destroy() {
                if (running === this) running = null;
                removeNavigateRule('profileSwitchButton');
                document.removeEventListener('ytkit-settings-changed', this._onSettings);
                this._cancelWait?.();
                this._cancelWait = null;
                this._box?.remove();
                this._box = null;
                this._sides = null;
                this._styleElement?.remove?.();
                this._styleElement = null;
            }
        };
    }

    const surface = Object.freeze({
        createProfileSwitchFeature,
        // Settings Profiles calls this when it starts or stops.
        refresh: () => running?.refresh()
    });
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.profileSwitch = surface;
    if (typeof module !== 'undefined' && module.exports) module.exports = surface;
})();
