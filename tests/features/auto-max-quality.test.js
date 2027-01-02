'use strict';

// Always Best Quality and YouTube's AI-upscaled "Super resolution" tiers.
// The fixture is a signed-out probe of two videos on 2027-01-01: one whose
// quality list labels the upscaled tiers and whose formats carry the sr=1
// xtag, and one where only the formats carry it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..', '..');
const mainWorldSource = fs.readFileSync(path.join(repoRoot, 'extension', 'ytkit-main.js'), 'utf8');
const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'quality-super-resolution.json'), 'utf8'));
const schema = require('../../extension/core/settings-schema.js');
const defaults = JSON.parse(fs.readFileSync(path.join(repoRoot, 'extension', 'default-settings.json'), 'utf8'));
const { createAutoMaxQualityFeatures, SKIP_UPSCALED_ATTR } = require('../../extension/features/auto-max-quality/index.js');

// Lift getVideoId through apply() out of the quality forcer's IIFE.
function qualityForcer({ href, bridge = {} }) {
    const start = mainWorldSource.indexOf('    function getVideoId() {');
    const end = mainWorldSource.indexOf('    function cancelTask(', start);
    assert.ok(start > -1 && end > start, 'the quality forcer must exist');
    const sandbox = { URL, atob, location: { href }, player: null };
    return vm.runInNewContext(`
        var ON = true;
        var lastApplied = '';
        function log() {}
        function _bridgeGet(name) { return ${JSON.stringify(bridge)}[name] || null; }
        function getPlayer() { return player; }
        ${mainWorldSource.slice(start, end)}
        ({
            apply: apply,
            xtagPairs: xtagPairs,
            setSkip: function (on) { SKIP_UPSCALED = on; },
            setPlayer: function (p) { player = p; lastApplied = ''; }
        })`, sandbox);
}

function video(id) {
    const entry = fixture.videos.find((v) => v.videoId === id);
    assert.ok(entry, `fixture video ${id}`);
    return entry;
}

function fakePlayer({ quality, formats, responseVideoId, levelsOnly = false }) {
    const calls = [];
    return {
        calls,
        getAvailableQualityData: () => (levelsOnly ? [] : quality),
        getAvailableQualityLevels: () => quality.map((q) => q.quality).concat('auto'),
        getPlayerResponse: () => ({
            videoDetails: { videoId: responseVideoId },
            streamingData: { adaptiveFormats: formats }
        }),
        setPlaybackQualityRange: (a, b) => calls.push([a, b]),
        setPlaybackQuality() {}
    };
}

function pick(id, { skip = true, responseVideoId = id, levelsOnly = false, formats } = {}) {
    const entry = video(id);
    const forcer = qualityForcer({ href: `https://www.youtube.com/watch?v=${id}` });
    forcer.setSkip(skip);
    const player = fakePlayer({ quality: entry.quality, formats: formats || entry.formats, responseVideoId, levelsOnly });
    forcer.setPlayer(player);
    assert.equal(forcer.apply({ reason: 'navigate' }), true);
    return player.calls.at(-1)[0];
}

test('the sr xtag decodes from the format and other tags do not count', () => {
    const { xtagPairs } = qualityForcer({ href: 'https://www.youtube.com/watch?v=x' });
    assert.deepEqual(JSON.parse(JSON.stringify(xtagPairs('CgcKAnNyEgEx'))), [['sr', '1']]);
    // A dubbed audio track's tag has the same shape with other words in it.
    const dub = Buffer.from([0x0a, 0x0f, 0x0a, 0x05, ...Buffer.from('acont'), 0x12, 0x06, ...Buffer.from('dubbed')])
        .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    assert.deepEqual(JSON.parse(JSON.stringify(xtagPairs(dub))), [['acont', 'dubbed']]);
    for (const junk of ['', '!!!', 'AAAA', null, 'x'.repeat(2000)]) {
        assert.doesNotThrow(() => xtagPairs(junk));
    }
});

test('a labelled upscale settles on the real upload, and the switch off keeps the old pick', () => {
    assert.equal(pick('0N1_0SUGlDQ'), 'large', '480p is the upload; 1080p and 720p are upscaled');
    assert.equal(pick('0N1_0SUGlDQ', { skip: false }), 'hd1080');
});

test('an unlabelled upscale is caught by the formats alone', () => {
    // No "Super resolution" label anywhere in this quality list.
    assert.ok(video('TMO4NH8HAHQ').quality.every((q) => !q.paygatedQualityDetails));
    assert.equal(pick('TMO4NH8HAHQ'), 'medium', '480p, 720p and 1080p all carry sr=1, so 360p is the upload');
});

test('formats that name their quality and mime type are read the same way', () => {
    const entry = video('0N1_0SUGlDQ');
    const byLabel = Object.fromEntries(entry.quality.map((q) => [q.qualityLabel, q.quality]));
    const formats = entry.formats.map((f) => ({ ...f, quality: byLabel[f.qualityLabel], mimeType: 'video/webm; codecs="vp9"' }))
        .concat({ itag: 251, mimeType: 'audio/webm; codecs="opus"', quality: 'tiny', xtags: '' });
    assert.equal(pick('0N1_0SUGlDQ', { formats }), 'large');
    // The levels-only fallback never reaches pickBest, and skips the same tiers.
    assert.equal(pick('0N1_0SUGlDQ', { formats, levelsOnly: true }), 'large');
});

test('formats from the previous video leave the label to decide', () => {
    // A Watch to Shorts switch can hand over the old video's response first.
    assert.equal(pick('0N1_0SUGlDQ', { responseVideoId: 'someOtherId' }), 'large', 'the label still marks 1080p and 720p');
    assert.equal(pick('TMO4NH8HAHQ', { responseVideoId: 'someOtherId' }), 'hd1080', 'with no label and no formats, nothing is skipped');
});

test('on a Short the quality goes to the Shorts player, not the watch player YouTube keeps beside it', () => {
    // A signed-out probe on 2027-01-01 opened a Short directly and found both
    // #movie_player and #shorts-player on the page.
    const start = mainWorldSource.indexOf('    function isShortsPath() {');
    const end = mainWorldSource.indexOf('    function getVideoId() {', start);
    assert.ok(start > -1 && end > start, 'the player lookup must exist');
    const players = { movie_player: { id: 'movie_player' }, 'shorts-player': { id: 'shorts-player' } };
    const lookup = (pathname) => vm.runInNewContext(`${mainWorldSource.slice(start, end)} getPlayer().id`, {
        location: { pathname },
        document: { getElementById: (id) => players[id] || null, querySelector: () => null },
    });
    assert.equal(lookup('/shorts/cx_R8_5d94M'), 'shorts-player');
    assert.equal(lookup('/watch'), 'movie_player');
});

test('a quality picked for a context stays as chosen', () => {
    const forcer = qualityForcer({ href: 'https://www.youtube.com/watch?v=0N1_0SUGlDQ', bridge: { 'data-ytkit-quality-target': 'hd1080' } });
    forcer.setSkip(true);
    const player = fakePlayer({ quality: video('0N1_0SUGlDQ').quality, formats: video('0N1_0SUGlDQ').formats, responseVideoId: '0N1_0SUGlDQ' });
    forcer.setPlayer(player);
    assert.equal(forcer.apply({ reason: 'navigate' }), true);
    assert.deepEqual(player.calls, [], 'the per-context path applies the target, not the best-tier picker');
});

test('the skip is a sub-switch of Always Best Quality, on by default, that publishes its own attribute', () => {
    const entry = schema.SETTINGS_SCHEMA.find((e) => e.key === 'autoMaxSkipUpscaled');
    assert.ok(entry, 'autoMaxSkipUpscaled must be in the schema');
    assert.equal(entry.defaultValue, true);
    assert.equal(defaults.autoMaxSkipUpscaled, true);

    const published = new Map();
    const [best, skip] = createAutoMaxQualityFeatures({
        publishBridgeAttribute: (name, value) => published.set(name, value),
        clearBridgeAttribute: (name) => published.delete(name)
    });
    assert.equal(best.id, 'autoMaxResolution');
    assert.equal(skip.parentId, 'autoMaxResolution');
    assert.equal(skip.isSubFeature, true);
    best.init();
    skip.init();
    assert.equal(published.get('data-ytkit-quality'), 'on');
    assert.equal(published.get(SKIP_UPSCALED_ATTR), 'on');
    skip.destroy();
    assert.equal(published.has(SKIP_UPSCALED_ATTR), false);
    assert.match(mainWorldSource, /_obsRegister\(\['data-ytkit-quality-skip-upscaled'\], syncSkipUpscaled\)/);
});
