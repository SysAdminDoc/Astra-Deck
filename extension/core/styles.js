(() => {
    'use strict';

    const core = globalThis.YTKitCore || (globalThis.YTKitCore = {});
    if (core.appendStyleSheet) return;

    function supportsCssScope() {
        if (typeof globalThis === 'undefined') return false;
        if (typeof globalThis.CSSScopeRule === 'function') return true;
        if (typeof globalThis.CSSRule?.SCOPE_RULE === 'number') return true;
        try {
            return globalThis.CSS?.supports?.('@scope (.ytkit-scope-probe) {}') === true;
        } catch (_) {
            return false;
        }
    }

    function canScopeCss(css) {
        const text = String(css || '').trim();
        if (!text || /@(?:font-face|(?:-webkit-)?keyframes|property|import|namespace|counter-style)\b/i.test(text)) {
            return false;
        }
        // Document-root selectors must stay global. Wrapping one of these in
        // a body-owned scope would silently turn a page-wide rule into a
        // descendant rule, so the compatibility path keeps that stylesheet
        // unwrapped instead.
        return !/(?:^|[,{])\s*(?:html|body|:root)\b/i.test(text);
    }

    function scopeCss(css, options = {}) {
        const text = String(css || '');
        const root = String(options.scopeRoot || '').trim();
        if (options.scope !== true || !root || !supportsCssScope() || !canScopeCss(text)) return text;
        return `@scope (${root}) {\n${text}\n}`;
    }

    function supportsCustomHighlight() {
        if (typeof globalThis === 'undefined') return false;
        return typeof globalThis.Highlight === 'function'
            && typeof globalThis.CSS?.highlights?.set === 'function'
            && typeof globalThis.CSS?.highlights?.delete === 'function';
    }

    function setCustomHighlight(name, ranges = []) {
        if (!supportsCustomHighlight() || !name) return false;
        try {
            if (!Array.isArray(ranges) || ranges.length === 0) {
                globalThis.CSS.highlights.delete(name);
                return true;
            }
            const highlight = new globalThis.Highlight(...ranges);
            globalThis.CSS.highlights.set(String(name), highlight);
            return true;
        } catch (_) {
            // reason: a host may expose the registry but reject a Range from a
            // detached or cross-document node; callers keep their DOM fallback.
            try {
                globalThis.CSS.highlights.delete(String(name));
            } catch (_) {
                // reason: cleanup of a failed highlight registration is best effort.
            }
            return false;
        }
    }

    function clearCustomHighlight(name) {
        if (!name || typeof globalThis === 'undefined') return false;
        try {
            return globalThis.CSS?.highlights?.delete?.(String(name)) === true;
        } catch (_) {
            return false;
        }
    }

    // YouTube paints from compiled color names now. The readable --yt-spec-*
    // set is gone, --yt-sys-color-baseline--* is still defined but hardly
    // read, and about 5,000 of its rules use the names below. They are the
    // same in this repo's page captures from April to December 2026.
    // call-to-action-inverse (tb628117fc164ad87) is left out on purpose: it is
    // text on the light inverted ground, where a theme's accent can't be read.
    const YOUTUBE_COLOR_NAMES = Object.freeze({
        'base-background': 't3e41d7b17b187f69',
        'raised-background': 't518e925f61bdcb91',
        'menu-background': 't08a7c6c176cbc5c2',
        'surface-container': 'tbdeaf5bc17152abc',
        'inverted-background': 't1405e70a39276293',
        'additive-background': 't7f4f2c6d54836ce0',
        'tonal-background': 'tc87f6a7f05e65fc4',
        outline: 'tf3fc855af2285f5f',
        'outline-opaque': 'td8562cdc203bc683',
        'text-primary': 'tffc2fd3a644f6275',
        'text-secondary': 't4a6da19e16bf221a',
        'text-disabled': 't7e34d5baa4ea6277',
        'text-primary-inverse': 't6216186c28b3834b',
        'call-to-action': 't2d807bb79e75606d',
        'call-to-action-hover': 't617db776af0de196',
        'button-chip-background-hover': 't20480717de80f555',
        'mono-tonal-hover': 't416e5931fc464589',
        'mono-filled-hover': 't8cdc9846a76caf1f',
        'error-indicator': 'td545df04e2c659d7',
        'themed-green': 't904a88c623ca27ab',
        'suggested-action': 'tfa3475c508f5dfef',
        'suggested-action-hover': 't9bc0b740242da017',
        'frosted-glass-desktop': 'ta889dfda9605a358',
        'wordmark-text': 't7f9b7e1603e20b94'
    });
    const RENAMED_COLORS = Object.freeze({
        '10-percent-layer': 'outline',
        'badge-chip-background': 'additive-background',
        'general-background-a': 'surface-container'
    });
    // A comment, a quoted string or url(...) is one unit, so a color named in
    // a comment stays a comment and a data address keeps its semicolons.
    const CSS_UNIT = String.raw`\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)"']*\)`;
    const COLOR_OVERRIDE = new RegExp(
        `${CSS_UNIT}|--yt-(spec-|sys-color-baseline--)([\\w-]+)\\s*:((?:${CSS_UNIT}|[^;{}"'/]|\\/(?!\\*))+)(?=[;}])`,
        'g'
    );

    // Every color override a sheet makes is repeated under the names YouTube
    // reads, so a theme writes --yt-spec-* and native surfaces follow it. The
    // player still reads its reds by the readable name, which has no compiled
    // twin, so that one is written for every color.
    function followYouTubeColors(css) {
        const text = String(css || '');
        if (!text.includes('--yt-spec-') && !text.includes('--yt-sys-color-baseline--')) return text;
        return text.replace(COLOR_OVERRIDE, (declaration, family, name, value) => {
            if (!family) return declaration;
            const token = family === 'spec-' ? (RENAMED_COLORS[name] || name) : name;
            const compiled = YOUTUBE_COLOR_NAMES[token];
            // A value that reads YouTube's own token would point at itself.
            if (value.includes('--yt-sys-color-baseline--')) return declaration;
            const readable = family === 'spec-' ? `;--yt-sys-color-baseline--${token}:${value}` : '';
            return `${declaration}${readable}${compiled ? `;--${compiled}:${value}` : ''}`;
        });
    }

    function appendStyleSheet(css) {
        const style = document.createElement('style');
        style.textContent = followYouTubeColors(css);
        (document.head || document.documentElement).appendChild(style);
        return style;
    }

    function injectStyle(selector, featureId, isRawCss = false, options = {}) {
        const id = `yt-suite-style-${featureId}`;
        document.getElementById(id)?.remove();
        const style = document.createElement('style');
        style.id = id;
        // About twenty callers pass a whole sheet without the flag.
        style.textContent = isRawCss || String(selector).includes('{')
            ? scopeCss(followYouTubeColors(selector), options)
            : `${selector} { display: none !important; }`;
        (document.head || document.documentElement).appendChild(style);
        return style;
    }

    const lifecycleStyleRecords = new Map();

    function createCssLifecycleSpec(options = {}) {
        const {
            id,
            category,
            buildCss,
            isRawCss,
            bodyClass = `ytkit-${id}`,
            scope = true,
            pageScopes = ['all']
        } = options;

        const normalizedPageScopes = Object.freeze(
            [...new Set((Array.isArray(pageScopes) ? pageScopes : [pageScopes])
                .map((scope) => String(scope || '').trim().toLowerCase())
                .filter(Boolean))]
        );
        const resolvedPageScopes = normalizedPageScopes.length
            ? normalizedPageScopes
            : Object.freeze(['all']);
        const matchesPage = (page) => resolvedPageScopes.includes('all')
            || resolvedPageScopes.includes(String(page || '').trim().toLowerCase());

        function removeRecord() {
            const record = lifecycleStyleRecords.get(id);
            if (!record) return false;
            record.style?.remove();
            if (record.bodyClass && document.body) {
                document.body.classList.remove(record.bodyClass);
            }
            lifecycleStyleRecords.delete(id);
            return true;
        }

        return {
            id,
            category,
            buildCss,
            pageScopes: resolvedPageScopes,
            init(ctx = {}) {
                if (!matchesPage(ctx.currentPage)) return;
                const settings = ctx.settings || {};
                const css = typeof buildCss === 'function'
                    ? buildCss(settings, ctx)
                    : ctx.css;
                if (!css) return;
                const raw = typeof isRawCss === 'boolean'
                    ? isRawCss
                    : String(css).includes('{');
                const className = ctx.bodyClass || bodyClass;
                if (className && document.body) document.body.classList.add(className);
                const style = injectStyle(css, id, raw, {
                    scope: scope && raw,
                    scopeRoot: className ? `.${className}` : ''
                });
                lifecycleStyleRecords.set(id, {
                    style,
                    bodyClass: className,
                    scope: scope && raw,
                    scopeRoot: className ? `.${className}` : '',
                    raw
                });
            },
            apply(ctx = {}) {
                if (!matchesPage(ctx.currentPage)) {
                    removeRecord();
                    return;
                }
                if (typeof buildCss !== 'function') return;
                const record = lifecycleStyleRecords.get(id);
                const css = buildCss(ctx.settings || {}, ctx);
                const raw = typeof isRawCss === 'boolean'
                    ? isRawCss
                    : String(css).includes('{');
                if (!record) {
                    // init() skips creating a record when the initial CSS is
                    // falsy (e.g. a default color that yields no override). If
                    // the user later picks a non-default value, apply() must be
                    // able to inject it — otherwise the style is never applied.
                    if (!css) return;
                    const className = ctx.bodyClass || bodyClass;
                    if (className && document.body) document.body.classList.add(className);
                    const style = injectStyle(css, id, raw, {
                        scope: scope && raw,
                        scopeRoot: className ? `.${className}` : ''
                    });
                    lifecycleStyleRecords.set(id, {
                        style,
                        bodyClass: className,
                        scope: scope && raw,
                        scopeRoot: className ? `.${className}` : '',
                        raw
                    });
                    return;
                }
                if (!css) {
                    record.style?.remove();
                    lifecycleStyleRecords.delete(id);
                    return;
                }
                record.style.textContent = raw
                    ? scopeCss(followYouTubeColors(css), { scope: record.scope, scopeRoot: record.scopeRoot })
                    : `${css} { display: none !important; }`;
                record.raw = raw;
            },
            destroy(ctx = {}) {
                if (removeRecord()) return;
                const className = ctx.bodyClass || bodyClass;
                document.getElementById(`yt-suite-style-${id}`)?.remove();
                if (className && document.body) document.body.classList.remove(className);
            }
        };
    }

    function stripCommentRestyleCss(css = '') {
        if (!css) return css;
        const commentPattern = /(#comments\b|#simple-box\b|#placeholder-area\b|#action-buttons\b|#vote-count-middle\b|#reply-button-end\b|#header-author\b|#author-thumbnail\b|#contenteditable-textarea\b|#contenteditable-root\b|ytd-comments\b|ytd-comments-header-renderer\b|ytd-comment(?:-[a-z-]+)?\b|ytd-commentbox\b|ytd-comment-engagement-bar\b|ytd-comment-replies-renderer\b|yt-user-mention-autosuggest-input\b|ytkit-comment-|ytSubThread|thread-hitbox\.style-scope\.ytd-comment-thread-renderer|#author-text\b|#published-time-text\b|#content-text\b|#action-menu\.ytd-comment|\[data-ytkit-comment-current)/i;
        return css
            .split('}')
            .map((chunk) => chunk.trim())
            .filter(Boolean)
            .filter((chunk) => !commentPattern.test(chunk))
            .map((chunk) => `${chunk}}`)
            .join('');
    }

    // YouTube's 2026-10 side-panel watch page hides ytd-comments#comments
    // under the video and renders comments in an engagement panel, in a
    // ytd-comments with no id. scopeCommentsCss turns every comments-root
    // token (#comments, ytd-comments#comments, ytd-comments#comments#comments)
    // into :is(<token>, <panel root>). :is() takes its most specific
    // argument, and the panel argument has no id, so each rule keeps its
    // exact specificity and the classic page cascades as before. Rules
    // that also need #below or another classic-only ancestor still miss
    // the panel, which is what Theater Split's pane rules want.
    const COMMENTS_PANEL_ROOT = '[target-id="engagement-panel-comments-section"] ytd-comments';
    const COMMENTS_ROOT_TOKEN = /(?<![\w#-]|:is\()(?:ytd-comments)?(?:#comments)+(?![\w-])/g;

    function scopeCommentsCss(css = '') {
        if (!css) return css;
        return css.replace(COMMENTS_ROOT_TOKEN, (token) => `:is(${token},${COMMENTS_PANEL_ROOT})`);
    }

    // The comments root the page is using: the one holding threads, else
    // the panel when YouTube has hidden the classic root.
    function findCommentsRoot(doc = document) {
        const classic = doc?.querySelector?.('ytd-comments#comments') || null;
        const panel = doc?.querySelector?.(COMMENTS_PANEL_ROOT) || null;
        if (!panel || !classic) return classic || panel;
        if (classic.querySelector('ytd-comment-thread-renderer')) return classic;
        if (panel.querySelector('ytd-comment-thread-renderer') || classic.hasAttribute('hidden')) return panel;
        return classic;
    }

    // Which comment an element is showing. YouTube puts other comments in the
    // same elements when the sort changes, so whatever Astra marks belongs to
    // this and not to the element.
    function shownCommentKey(comment) {
        const hrefOf = (selector) => comment?.querySelector?.(selector)?.getAttribute?.('href') || '';
        return hrefOf('#published-time-text a') || hrefOf('#author-text') || '-';
    }

    Object.assign(core, {
        appendStyleSheet,
        canScopeCss,
        COMMENTS_PANEL_ROOT,
        createCssLifecycleSpec,
        findCommentsRoot,
        followYouTubeColors,
        injectStyle,
        clearCustomHighlight,
        scopeCommentsCss,
        scopeCss,
        setCustomHighlight,
        shownCommentKey,
        stripCommentRestyleCss,
        supportsCustomHighlight,
        supportsCssScope
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            appendStyleSheet,
            canScopeCss,
            COMMENTS_PANEL_ROOT,
            createCssLifecycleSpec,
            findCommentsRoot,
            followYouTubeColors,
            injectStyle,
            clearCustomHighlight,
            scopeCommentsCss,
            scopeCss,
            setCustomHighlight,
            shownCommentKey,
            stripCommentRestyleCss,
            supportsCustomHighlight,
            supportsCssScope
        };
    }
})();
