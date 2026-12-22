'use strict';

// Shared fixtures and source helpers extracted from the former 742 KB
// tests/hardening.test.js monolith so domain-scoped hardening suites stay thin.

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { findBalancedObjectLiteral } = require('../../scripts/catalog-utils');
const {
    extractFeatureBlock,
    runtimeModules,
    readUserscriptBuild,
    userscriptBundles,
    userscriptModulePaths,
    USERSCRIPT_FILES,
    readPopupSource,
} = require('./source');

const ytkitSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'ytkit.js'),
    'utf8'
);

const downloadUiSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'download-ui', 'index.js'),
    'utf8'
);

// v3.19.0: options.html / options.js removed. The toolbar popup
// now hosts all data management (export/import/reset/stats) plus
// the quick-toggle list. Tests that touched the options page
// source have been retired in this release.

const popupSource = readPopupSource();

const popupHtmlSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'popup.html'),
    'utf8'
);

const popupCssSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'popup.css'),
    'utf8'
);

const backgroundSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'background.js'),
    'utf8'
);

const settingsPanelSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'settings-panel', 'index.js'),
    'utf8'
);

const subscriptionGroupsSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'subscription-groups', 'index.js'),
    'utf8'
);

const videoHiderSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'extension', 'features', 'video-hider', 'index.js'),
    'utf8'
);

function subscriptionGroupsBlock() {
    return subscriptionGroupsSource;
}

function runNodeCommand(args, options = {}) {
    const { spawnSync } = require('child_process');
    return spawnSync(process.execPath, args, {
        stdio: 'pipe',
        cwd: path.join(__dirname, '..', '..'),
        env: options.env ? { ...process.env, ...options.env } : process.env
    });
}

function readPngSize(filePath) {
    const buf = fs.readFileSync(filePath);
    assert.equal(buf.toString('ascii', 1, 4), 'PNG', `${filePath} must be a PNG`);
    return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20)
    };
}

function literalString(node) {
    return node && node.type === 'Literal' && typeof node.value === 'string'
        ? node.value
        : null;
}

function objectPropertyMap(node) {
    const entries = [];
    for (const prop of node.properties || []) {
        if (prop.type !== 'Property') continue;
        const key = prop.key.type === 'Identifier' ? prop.key.name : prop.key.value;
        entries.push([key, prop.value]);
    }
    return new Map(entries);
}

function evaluateStringExpression(node, scope = Object.create(null)) {
    if (!node) return null;
    if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
    if (node.type === 'Identifier' && typeof scope[node.name] === 'string') return scope[node.name];
    if (node.type === 'CallExpression' && node.callee?.type === 'Identifier' && node.callee.name === 't' && node.arguments.length >= 2) {
        return evaluateStringExpression(node.arguments[1], scope);
    }
    if (node.type === 'BinaryExpression' && node.operator === '+') {
        const left = evaluateStringExpression(node.left, scope);
        const right = evaluateStringExpression(node.right, scope);
        return left !== null && right !== null ? left + right : null;
    }
    return null;
}

function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripHtmlTags(value) {
    let out = '';
    let inTag = false;
    for (const ch of String(value || '')) {
        if (ch === '<') {
            inTag = true;
            continue;
        }
        if (inTag) {
            if (ch === '>') inTag = false;
            continue;
        }
        out += ch;
    }
    return out;
}

function extractObjectFeatureDefinition(node, scope = Object.create(null)) {
    if (!node || node.type !== 'ObjectExpression') return null;
    const props = objectPropertyMap(node);
    const id = evaluateStringExpression(props.get('id'), scope);
    const name = evaluateStringExpression(props.get('name'), scope);
    const desc = evaluateStringExpression(props.get('description'), scope);
    return id && name && desc ? { id, name, desc } : null;
}

function extractSpreadFeatureDefinitions(node) {
    const call = node?.argument;
    if (call?.type !== 'CallExpression') return [];
    if (call.callee?.type !== 'MemberExpression') return [];
    const property = call.callee.property;
    const propertyName = property?.type === 'Identifier' ? property.name : property?.value;
    if (propertyName !== 'map') return [];
    const sourceArray = call.callee.object;
    const callback = call.arguments[0];
    if (sourceArray?.type !== 'ArrayExpression' || callback?.type !== 'ArrowFunctionExpression') return [];
    const pattern = callback.params[0];
    if (pattern?.type !== 'ArrayPattern') return [];
    const body = callback.body?.type === 'ObjectExpression'
        ? callback.body
        : callback.body?.type === 'BlockStatement'
            ? callback.body.body.find((stmt) => stmt.type === 'ReturnStatement')?.argument
            : null;
    if (!body || body.type !== 'ObjectExpression') return [];
    const rows = [];
    for (const tuple of sourceArray.elements || []) {
        if (tuple?.type !== 'ArrayExpression') continue;
        const scope = Object.create(null);
        pattern.elements.forEach((param, index) => {
            if (param?.type !== 'Identifier') return;
            const value = literalString(tuple.elements[index]);
            if (value !== null) scope[param.name] = value;
        });
        const row = extractObjectFeatureDefinition(body, scope);
        if (row) rows.push(row);
    }
    return rows;
}

let ytkitFeatureDefinitionCache = null;
function extractYtkitFeatureDefinitions() {
    if (ytkitFeatureDefinitionCache) return ytkitFeatureDefinitionCache;
    const espree = require('espree');
    const ast = espree.parse(ytkitSource, {
        ecmaVersion: 'latest',
        sourceType: 'script',
        range: true
    });
    let featuresArray = null;
    const walk = (node) => {
        if (!node || featuresArray) return;
        if (Array.isArray(node)) {
            node.forEach(walk);
            return;
        }
        if (node.type === 'VariableDeclarator' && node.id?.name === 'features') {
            featuresArray = node.init;
            return;
        }
        for (const value of Object.values(node)) {
            if (value && typeof value === 'object') walk(value);
        }
    };
    walk(ast);
    assert.equal(featuresArray?.type, 'ArrayExpression',
        'ytkit.js must expose the canonical features array');
    const downloadFeatureIds = new Set([
        'downloadHealthPanel',
        'downloadStreamLinksPanel',
        'downloadCobaltFallback',
        'downloadHistoryPanel',
    ]);
    const downloadDefinitions = new Map();
    const downloadAst = espree.parse(downloadUiSource, {
        ecmaVersion: 'latest',
        sourceType: 'script',
    });
    const collectDownloadDefinitions = (node) => {
        if (!node) return;
        if (Array.isArray(node)) {
            node.forEach(collectDownloadDefinitions);
            return;
        }
        if (node.type === 'VariableDeclarator' &&
            downloadFeatureIds.has(node.id?.name) &&
            node.init?.type === 'ObjectExpression') {
            const row = extractObjectFeatureDefinition(node.init);
            if (row) downloadDefinitions.set(node.id.name, row);
        }
        for (const value of Object.values(node)) {
            if (value && typeof value === 'object') collectDownloadDefinitions(value);
        }
    };
    collectDownloadDefinitions(downloadAst);
    const definitions = [];
    for (const element of featuresArray.elements || []) {
        if (!element) continue;
        if (element.type === 'ObjectExpression') {
            const row = extractObjectFeatureDefinition(element);
            if (row) definitions.push(row);
            continue;
        }
        if (element.type === 'CallExpression' && element.callee?.name === 'cssFeature') {
            const id = literalString(element.arguments[0]);
            const name = literalString(element.arguments[1]);
            const desc = literalString(element.arguments[2]);
            if (id && name && desc) definitions.push({ id, name, desc });
            continue;
        }
        if (element.type === 'SpreadElement') {
            definitions.push(...extractSpreadFeatureDefinitions(element));
            continue;
        }
        if (element.type === 'LogicalExpression') {
            const row = extractObjectFeatureDefinition(element.right);
            if (row) definitions.push(row);
            continue;
        }
        if (element.type === 'MemberExpression' &&
            element.object?.name === '_downloadUI' &&
            element.property?.type === 'Identifier') {
            const row = downloadDefinitions.get(element.property.name);
            if (row) definitions.push(row);
        }
    }
    ytkitFeatureDefinitionCache = definitions;
    return definitions;
}

function featureMessageKey(id, suffix) {
    return `feature_${String(id).trim().replace(/[^A-Za-z0-9]/g, '_')}_${suffix}`;
}

function cspDirectiveTokens(csp, directiveName) {
    const directive = String(csp || '')
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(directiveName + ' '));
    return directive ? directive.split(/\s+/).slice(1) : [];
}

function cspAllowsConnect(csp, origin) {
    return cspDirectiveTokens(csp, 'connect-src').includes(origin);
}

function returnDislikeFactorySource() {
    const src = fs.readFileSync(
        path.join(__dirname, '..', '..', 'extension', 'features', 'return-dislike', 'index.js'), 'utf8');
    const start = src.indexOf('function createReturnDislikeFeature');
    assert.ok(start > -1, 'return-dislike module must export createReturnDislikeFeature');
    const end = src.indexOf('\n    function ', start + 1);
    assert.ok(end > start, 'createReturnDislikeFeature must be followed by another top-level function');
    return src.slice(start, end);
}

const settingsSchemaModule = require('../../extension/core/settings-schema.js');

const defaultSettings = require('../../extension/default-settings.json');

const { checkChainText } = require('./check-chain');

function loadPolicyProfileModule() {
    const stub = {};
    const prev = global.YTKitCore;
    global.YTKitCore = stub;
    delete require.cache[require.resolve('../../extension/core/policy-profile.js')];
    require('../../extension/core/policy-profile.js');
    global.YTKitCore = prev;
    return stub;
}

function loadSelectorPackContext() {
    // Mirror manifest load order: registry.js + every selector-packs/*.js
    // then selectors.js. The selector packs register themselves into
    // YTKitCore.SurfacePackRegistry which selectors.js consumes when it
    // builds SurfaceSelectorMap. The helper discovers pack files from
    // disk so a new batch (v4.32.0+) doesn't require updating this
    // setup block.
    const vm = require('node:vm');
    const ctx = {
        console,
        Date,
        Math,
        globalThis: null,
        dispatchEvent() {}
    };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    const packsDir = path.join(__dirname, '..', '..', 'extension', 'core', 'selector-packs');
    const packFiles = fs.existsSync(packsDir)
        ? fs.readdirSync(packsDir).filter((f) => f.endsWith('.js')).sort()
        : [];
    const files = [
        'extension/core/registry.js',
        ...packFiles.map((f) => `extension/core/selector-packs/${f}`),
        'extension/core/selectors.js'
    ];
    for (const rel of files) {
        const src = fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
        vm.runInContext(src, ctx, { filename: rel });
    }
    return ctx.globalThis.YTKitCore;
}

function loadTakeoutMerge() {
    const begin = ytkitSource.indexOf('    function formatLocalDateKey(date) {');
    const end = ytkitSource.indexOf('    function estimateSerializedBytes(value) {');
    assert.ok(begin > -1 && end > begin, 'Takeout helper region must be extractable');
    const capsBegin = ytkitSource.indexOf('    const UNSAFE_OBJECT_KEYS =');
    assert.ok(capsBegin > -1 && capsBegin < begin, 'shared constants must precede the Takeout helpers');
    // The region from the shared constants through the Takeout helpers is
    // contiguous and carries no side-effecting top-level initializers, so it
    // can be evaluated wholesale rather than stitched together per helper.
    const source = ytkitSource.slice(capsBegin, end)
        + '\n; ({ mergeTakeoutWatchHistoryIntoStats, sanitizeWatchTimeStats, normalizeTakeoutWatchTitle, extractTakeoutVideoId })';
    // URL is a host global, not a language one: without it extractTakeoutVideoId
    // silently drops to its regex fallback.
    return require('node:vm').runInNewContext(source, { console, URL });
}

module.exports = {
    findBalancedObjectLiteral,
    extractFeatureBlock,
    runtimeModules,
    readUserscriptBuild,
    userscriptBundles,
    userscriptModulePaths,
    USERSCRIPT_FILES,
    readPopupSource,
    ytkitSource,
    downloadUiSource,
    popupSource,
    popupHtmlSource,
    popupCssSource,
    backgroundSource,
    settingsPanelSource,
    subscriptionGroupsSource,
    videoHiderSource,
    subscriptionGroupsBlock,
    runNodeCommand,
    readPngSize,
    literalString,
    objectPropertyMap,
    evaluateStringExpression,
    escapeRegExp,
    stripHtmlTags,
    extractObjectFeatureDefinition,
    extractSpreadFeatureDefinitions,
    extractYtkitFeatureDefinitions,
    featureMessageKey,
    cspDirectiveTokens,
    cspAllowsConnect,
    returnDislikeFactorySource,
    settingsSchemaModule,
    defaultSettings,
    checkChainText,
    loadPolicyProfileModule,
    loadSelectorPackContext,
    loadTakeoutMerge,
};
