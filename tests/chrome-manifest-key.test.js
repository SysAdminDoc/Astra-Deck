'use strict';

// The GitHub Chrome zips carry the published extension ID through a manifest
// `key`; the Chrome Web Store upload and every Firefox build never do.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const builder = require('../build-extension.js');
const { patchManifestForFirefox } = require('../scripts/manifest-patch');

const REPO_ROOT = path.join(__dirname, '..');
const PUBLISHED_ID = 'lgbiefafhjdbplelniclnflbbilennlg';

function sourceManifest() {
    return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'extension', 'manifest.json'), 'utf8'));
}

test('the embedded public key derives the published extension ID', () => {
    const der = Buffer.from(builder.CHROME_MANIFEST_PUBLIC_KEY, 'base64');
    const publicKey = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
    assert.equal(publicKey.asymmetricKeyType, 'rsa');
    assert.equal(publicKey.type, 'public', 'only the public half is embedded');
    const digest = crypto.createHash('sha256').update(der).digest('hex').slice(0, 32);
    const id = [...digest].map((digit) => 'abcdefghijklmnop'[parseInt(digit, 16)]).join('');
    assert.equal(id, PUBLISHED_ID);
    assert.equal(builder.chromeExtensionIdFromPublicKey(builder.CHROME_MANIFEST_PUBLIC_KEY), PUBLISHED_ID);
    assert.equal(builder.CHROME_PUBLISHED_EXTENSION_ID, PUBLISHED_ID);
});

test('the build refuses a key that derives any other ID', () => {
    const { publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
    const otherKey = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    assert.throws(() => builder.applyChromeManifestKey({}, 'github-full', otherKey),
        new RegExp(`not the published ID ${PUBLISHED_ID}`));
    assert.throws(() => builder.applyChromeManifestKey({}, 'store-safe', 'not a key'));
});

test('staged Chrome manifests carry the key except the store upload, and Firefox never does', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-manifest-key-'));
    try {
        const seen = {};
        for (const profile of builder.BUILD_PROFILE_IDS) {
            for (const browser of ['chrome', 'firefox']) {
                const stageDir = path.join(root, `${profile}-${browser}`);
                fs.mkdirSync(stageDir);
                fs.writeFileSync(path.join(stageDir, 'manifest.json'), JSON.stringify(sourceManifest()));
                builder.patchStagedManifest(stageDir, profile, browser);
                const staged = JSON.parse(fs.readFileSync(path.join(stageDir, 'manifest.json'), 'utf8'));
                seen[`${profile}/${browser}`] = staged.key || null;
            }
        }
        assert.deepEqual(seen, {
            'store-safe/chrome': builder.CHROME_MANIFEST_PUBLIC_KEY,
            'store-safe/firefox': null,
            'chromium-store/chrome': null,
            'chromium-store/firefox': null,
            'github-full/chrome': builder.CHROME_MANIFEST_PUBLIC_KEY,
            'github-full/firefox': null
        });
        assert.deepEqual([...builder.CHROME_MANIFEST_KEY_PROFILES].sort(), ['github-full', 'store-safe']);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('the store upload drops a key even if the source manifest ever gains one', () => {
    const manifest = { ...sourceManifest(), key: builder.CHROME_MANIFEST_PUBLIC_KEY };
    builder.applyChromeManifestKey(manifest, 'chromium-store');
    assert.equal(Object.hasOwn(manifest, 'key'), false);
});

test('the Firefox patch strips a Chrome key', () => {
    const manifest = { ...sourceManifest(), key: builder.CHROME_MANIFEST_PUBLIC_KEY };
    for (const profile of builder.BUILD_PROFILE_IDS) {
        const patched = patchManifestForFirefox(structuredClone(manifest), profile);
        assert.equal(Object.hasOwn(patched, 'key'), false, profile);
    }
});

test('smoke stages keep a throwaway ID: the profile patch alone adds no key', () => {
    for (const profile of builder.BUILD_PROFILE_IDS) {
        const patched = builder.patchManifestForBuildProfile(sourceManifest(), profile);
        assert.equal(Object.hasOwn(patched, 'key'), false, profile);
    }
    assert.equal(Object.hasOwn(sourceManifest(), 'key'), false, 'extension/manifest.json itself stays keyless');
});
