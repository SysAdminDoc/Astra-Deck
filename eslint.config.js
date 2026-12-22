'use strict';

// Flat config — requires eslint ≥ 10 (pinned in package.json).
//
// Two custom rules are enforced here:
//   • no-post-await-addlistener — chrome.*.addListener() must run at the
//     top level of the SW, not inside async / .then() callbacks. Only
//     applies to background.js (the MV3 service worker entry point).
//   • require-catch-reason (v4.47.0) — empty catch blocks must carry a
//     `// reason:` comment, pinning the v3.14.0 hardening invariant.
//     Enforced on background.js, popup.js, extension/core/*.js, and
//     ytkit.js after per-file audits confirmed full compliance.
// Every block also runs ESLint's correctness rules (`correctnessRules`).

const noPostAwaitAddListener = require('./scripts/eslint-rules/no-post-await-addlistener.js');
const requireCatchReason = require('./scripts/eslint-rules/require-catch-reason.js');

const sharedBrowserGlobals = {
    chrome: 'readonly',
    self: 'readonly',
    window: 'readonly',
    document: 'readonly',
    fetch: 'readonly',
    Request: 'readonly',
    Response: 'readonly',
    Headers: 'readonly',
    AbortController: 'readonly',
    TextDecoder: 'readonly',
    URL: 'readonly',
    Blob: 'readonly',
    FileReader: 'readonly',
    console: 'readonly',
    setTimeout: 'readonly',
    clearTimeout: 'readonly',
    setInterval: 'readonly',
    clearInterval: 'readonly',
    requestAnimationFrame: 'readonly',
    cancelAnimationFrame: 'readonly',
    navigator: 'readonly',
    HTMLElement: 'readonly',
    customElements: 'readonly',
    crypto: 'readonly',
    Promise: 'readonly',
    Error: 'readonly',
    Uint8Array: 'readonly',
    btoa: 'readonly',
    atob: 'readonly',
    globalThis: 'readonly',
    structuredClone: 'readonly',
};

// The tooling tier runs under Node, not a browser. It is the highest-leverage
// code in the repository -- 28 gate scripts, the build script and the
// userscript sync script enforce every invariant the extension relies on --
// and until v4.70.0 it was the only JavaScript here that was never linted.
const sharedNodeGlobals = {
    require: 'readonly',
    module: 'writable',
    exports: 'writable',
    process: 'readonly',
    console: 'readonly',
    Buffer: 'readonly',
    __dirname: 'readonly',
    __filename: 'readonly',
    URL: 'readonly',
    TextEncoder: 'readonly',
    TextDecoder: 'readonly',
    setTimeout: 'readonly',
    clearTimeout: 'readonly',
    setInterval: 'readonly',
    clearInterval: 'readonly',
    globalThis: 'readonly',
    structuredClone: 'readonly',
    fetch: 'readonly',
    AbortController: 'readonly',
};

const localPlugin = {
    rules: {
        'no-post-await-addlistener': noPostAwaitAddListener,
        'require-catch-reason': requireCatchReason,
    },
};

const sharedLanguageOptions = {
    ecmaVersion: 2022,
    sourceType: 'script',
    globals: sharedBrowserGlobals,
};

// ESLint's correctness rules: each one flags code that is wrong whatever the
// style (a duplicate key, a case that falls through, a finally that swallows a
// return, NaN compared with ===, a regex that can't match). All of them were
// clean or fixed when they went on (2026-12-18), so any new finding is a bug.
// Left off globally: no-undef and no-unused-vars on legacy monolith files
// (enabled below on extension/core/*.js and extension/features/**/*.js),
// no-control-regex (every match strips control characters on purpose) and
// no-promise-executor-return (the sleep idiom).
const correctnessRules = {
    'local/require-catch-reason': 'error',
    'no-constant-binary-expression': ['error', { checkRelationalComparisons: true }],
    'array-callback-return': 'error',
    'for-direction': 'error',
    'getter-return': 'error',
    'no-async-promise-executor': 'error',
    'no-case-declarations': 'error',
    'no-class-assign': 'error',
    'no-compare-neg-zero': 'error',
    'no-cond-assign': 'error',
    'no-const-assign': 'error',
    'no-constant-condition': 'error',
    'no-debugger': 'error',
    'no-dupe-args': 'error',
    'no-dupe-class-members': 'error',
    'no-dupe-else-if': 'error',
    'no-dupe-keys': 'error',
    'no-duplicate-case': 'error',
    'no-empty-character-class': 'error',
    'no-empty-pattern': 'error',
    'no-ex-assign': 'error',
    'no-fallthrough': 'error',
    'no-func-assign': 'error',
    'no-global-assign': 'error',
    'no-import-assign': 'error',
    'no-invalid-regexp': 'error',
    'no-irregular-whitespace': ['error', { skipStrings: true, skipComments: true, skipRegExps: false, skipTemplates: true }],
    'no-loss-of-precision': 'error',
    'no-misleading-character-class': 'error',
    'no-nonoctal-decimal-escape': 'error',
    'no-obj-calls': 'error',
    'no-octal': 'error',
    'no-redeclare': 'error',
    'no-self-assign': 'error',
    'no-self-compare': 'error',
    'no-setter-return': 'error',
    'no-shadow-restricted-names': 'error',
    'no-sparse-arrays': 'error',
    'no-unmodified-loop-condition': 'error',
    'no-unreachable': 'error',
    'no-unsafe-finally': 'error',
    'no-unsafe-negation': 'error',
    'no-unsafe-optional-chaining': 'error',
    'no-unused-labels': 'error',
    'no-unused-private-class-members': 'error',
    'no-useless-backreference': 'error',
    'no-useless-catch': 'error',
    'no-with': 'error',
    'require-yield': 'error',
    'use-isnan': 'error',
    'valid-typeof': 'error',
};

// Extension code never builds source text, so a `${...}` inside a plain
// string there is a template literal written with the wrong quotes. The gate
// scripts search source text for template literals on purpose.
const extensionRules = {
    ...correctnessRules,
    'no-template-curly-in-string': 'error',
};

module.exports = [
    {
        files: ['extension/background.js'],
        plugins: { local: localPlugin },
        rules: {
            'local/no-post-await-addlistener': 'error',
            ...extensionRules,
        },
        languageOptions: sharedLanguageOptions,
    },
    {
        files: [
            'extension/popup.js',
            'extension/popup/*.js',
            'extension/runtime-bootstrap.js',
            'extension/core/*.js',
            'extension/core/selector-packs/*.js',
            'extension/features/**/*.js',
            'extension/live-chat.js',
            'extension/sidepanel.js',
            'extension/ytkit.js',
            'extension/ytkit-main.js',
        ],
        plugins: { local: localPlugin },
        rules: {
            ...extensionRules,
        },
        languageOptions: sharedLanguageOptions,
    },
    {
        files: [
            'extension/core/*.js',
            'extension/features/**/*.js',
        ],
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
                caughtErrorsIgnorePattern: '^_',
            }],
            'no-proto': 'error',
        },
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script',
            globals: {
                ...sharedBrowserGlobals,
                // Standard Web / DOM / WebExtension globals used by peeled modules.
                // Intentionally excludes legacy ytkit.js monolith globals so
                // undeclared cross-module references fail lint immediately.
                browser: 'readonly',
                CSS: 'readonly',
                CustomEvent: 'readonly',
                DOMException: 'readonly',
                DOMParser: 'readonly',
                Element: 'readonly',
                Event: 'readonly',
                HTMLButtonElement: 'readonly',
                MutationObserver: 'readonly',
                ResizeObserver: 'readonly',
                TextEncoder: 'readonly',
                URLSearchParams: 'readonly',
                VTTCue: 'readonly',
                cancelIdleCallback: 'readonly',
                location: 'readonly',
                performance: 'readonly',
                prompt: 'readonly',
                queueMicrotask: 'readonly',
                requestIdleCallback: 'readonly',
                trustedTypes: 'readonly',
                // Dual-mode Node/CommonJS test export guards (`typeof module !== 'undefined'`).
                module: 'writable',
                exports: 'writable',
                require: 'readonly',
                process: 'readonly',
            },
        },
    },
    {
        // The gates, the build, and the userscript sync. `require-catch-reason`
        // applies here too: a silently swallowed error in a gate script is how
        // a gate starts passing without checking anything.
        files: [
            'scripts/**/*.js',
            'build-extension.js',
            'sync-userscript.js',
        ],
        plugins: { local: localPlugin },
        rules: {
            ...correctnessRules,
        },
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: sharedNodeGlobals,
        },
    },
    {
        // The userscript host: the body of YTKit.user.js after its generated
        // build data. It stands in for chrome.* with the manager's GM_* grants.
        files: ['userscript/host.js'],
        plugins: { local: localPlugin },
        rules: {
            ...extensionRules,
        },
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script',
            globals: {
                ...sharedBrowserGlobals,
                ASTRA_DECK_BUILD: 'readonly',
                GM_info: 'readonly',
                GM_getValue: 'readonly',
                GM_setValue: 'readonly',
                GM_deleteValue: 'readonly',
                GM_listValues: 'readonly',
                GM_addValueChangeListener: 'readonly',
                GM_addStyle: 'readonly',
                GM_addElement: 'readonly',
                GM_xmlhttpRequest: 'readonly',
                GM_download: 'readonly',
                GM_openInTab: 'readonly',
                GM_registerMenuCommand: 'readonly',
                GM_getResourceText: 'readonly',
                GM_cookie: 'readonly',
                unsafeWindow: 'readonly',
                cloneInto: 'readonly',
            },
        },
    },
    {
        // ESM: the runtime core loader is a module, not a script.
        files: ['extension/runtime-core-loader.mjs'],
        plugins: { local: localPlugin },
        rules: {
            ...extensionRules,
        },
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: sharedBrowserGlobals,
        },
    },
    {
        // ESM: stock multimatch is a module, and web-ext imports it as one.
        files: ['scripts/npm-stubs/multimatch/index.js'],
        languageOptions: { sourceType: 'module' },
    },
];
