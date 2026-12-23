(() => {
    'use strict';

    // extension/features/other-copies/index.js
    //
    // Three of Astra's features have a well-known extension of their own. With
    // both running, a segment is skipped twice, a title is rewritten twice and
    // the dislike count is drawn twice, and nobody was told why. Each of the
    // three leaves something in the page while it works. When that shows up,
    // Astra's version stands by until the page is reloaded, unless the user
    // asked for both.
    //
    // `mark` names what the other extension puts in the page while it runs:
    // SponsorBlock's category colors and progress-bar list, the style sheet
    // DeArrow keeps only while it is switched on and the titles and thumbnails
    // it draws, and Return YouTube Dislike's ratio bar.
    const COPIES = Object.freeze({
        sponsorBlock: Object.freeze({ name: 'SponsorBlock', mark: '#sbCategoryColorStyle, #previewbar' }),
        deArrow: Object.freeze({ name: 'DeArrow', mark: 'style.cb-css, .cbCustomTitle, .cbCustomThumbnailCanvas' }),
        returnDislike: Object.freeze({ name: 'Return YouTube Dislike', mark: '#ryd-bar-container, #return-youtube-dislike-bar-container' })
    });
    const STORAGE_KEY = 'ytkit_other_copies';
    const IDS = Object.freeze(Object.keys(COPIES));

    // `read` and `write` are the page's storage, `onFound` hears about copies
    // that just turned up, `onChange` about those the user decided on.
    function createOtherCopies({ read = () => null, write = () => {}, onFound = () => {}, onChange = () => {}, defer = (run) => setTimeout(run, 0) } = {}) {
        const known = (value) => (Array.isArray(value) ? IDS.filter((id) => value.includes(id)) : []);
        const stored = read(STORAGE_KEY, null);
        let keep = known(stored?.keep);
        let told = known(stored?.told);
        const found = new Set();
        let waiting = [];

        const save = () => write(STORAGE_KEY, { keep, told });

        // Looked up on demand, so a feature that is about to start asks the
        // page itself and never starts next to a copy that is already there.
        function isFound(id) {
            if (!Object.hasOwn(COPIES, id)) return false;
            if (!found.has(id) && document.querySelector(COPIES[id].mark)) {
                found.add(id);
                waiting.push(id);
                if (waiting.length === 1) {
                    defer(() => {
                        const ids = waiting;
                        waiting = [];
                        onFound(ids);
                    });
                }
            }
            return found.has(id);
        }

        return Object.freeze({
            selector: IDS.map((id) => COPIES[id].mark).join(', '),
            nameOf: (id) => (Object.hasOwn(COPIES, id) ? COPIES[id].name : ''),
            isFound,
            isStandingBy: (id) => isFound(id) && !keep.includes(id),
            look: () => { IDS.forEach(isFound); },
            useAstra(ids, on) {
                const wanted = known(ids);
                keep = IDS.filter((id) => (wanted.includes(id) ? on : keep.includes(id)));
                save();
                onChange(wanted);
            },
            // The ids nobody has been told about yet. Each is reported once,
            // ever: the settings row keeps saying it.
            takeUntold(ids) {
                const fresh = known(ids).filter((id) => !told.includes(id));
                if (fresh.length) {
                    told = [...told, ...fresh];
                    save();
                }
                return fresh;
            }
        });
    }

    // The one the page runs with. Nothing stands by before it starts.
    let current = null;
    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.otherCopies = Object.freeze({
        createOtherCopies,
        start(options) { return (current = createOtherCopies(options)); },
        get current() { return current; }
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { createOtherCopies, OTHER_COPIES_STORAGE_KEY: STORAGE_KEY };
    }
})();
