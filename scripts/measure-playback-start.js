#!/usr/bin/env node
'use strict';

// Times how long public YouTube videos take to show their first real frame
// with Astra's zero-ad ruleset on and off, and optionally with uBlock Origin
// Lite loaded beside Astra.
//
// Why: late in 2026 ad-blocker users reported stalls and "Something went
// wrong" on YouTube (uBlockOrigin/uAssets#30157), blamed on blocked ad beacons.
// zero-ads.json blocks api/stats/ads, ptracking and get_midroll_info on every
// YouTube page, so this measures whether that costs anything at startup.
//
// The clock runs from navigation start to the first requestVideoFrameCallback
// on the main video while #movie_player isn't .ad-showing. currentTime > 0
// would also count a resume seek or a pre-roll. The rules go off through the
// worker's own pause (pauseZeroAdRulesForSession), so reconcileZeroAdPause
// can't turn them back on mid-run, and each trial checks the ruleset state
// first. A signed-out run is a baseline, not proof for signed-in users.
//
// Outside `npm run check`: it needs the network and a Chromium build that
// takes --load-extension. Run it under cpu-capped.py --mb 3072.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const {
    browserCandidates,
    chromiumArgs,
    connectCdp,
    createChromiumStage,
    evaluate,
    fetchJsonFromDevTools,
    hasLoadExtensionPolicyBlock,
    killProcessTree,
    removeDirWithRetries,
    reserveLoopbackPort,
    sleep,
    waitForBackgroundTarget,
    waitForDevTools,
} = require('./smoke-chromium-optional-hosts');

const REPO_ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(REPO_ROOT, 'build', 'playback-start');
const RULESET_ID = 'astra_zero_ads';

// Long-lived public uploads, most of them music videos that usually carry
// a pre-roll, which is where blocked beacons would show up.
const DEFAULT_VIDEOS = Object.freeze([
    'jNQXAC9IVRw', 'dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk', 'JGwWNGJdvx8',
    'OPf0YbXqDm0', 'RgKAFK5djSk', 'fJ9rUzIMcZQ', 'hT_nvWreIhg', 'YQHsXMglC9A'
]);

function parseArgs(argv) {
    const options = { videos: [...DEFAULT_VIDEOS], runs: 3, timeoutMs: 30000, browser: '', ublock: '', out: '', offFirst: false };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = () => {
            const value = argv[i + 1];
            if (value === undefined) throw new Error(`${arg} needs a value`);
            i += 1;
            return value;
        };
        if (arg === '--videos') options.videos = next().split(',').map((id) => id.trim()).filter(Boolean);
        else if (arg === '--runs') options.runs = Number(next());
        else if (arg === '--timeout-ms') options.timeoutMs = Number(next());
        else if (arg === '--browser') options.browser = next();
        else if (arg === '--ublock') options.ublock = path.resolve(next());
        else if (arg === '--out') options.out = path.resolve(next());
        // The second watch page of a fresh profile is where YouTube tends to
        // show its first pre-roll, so flipping the order gives that slot to
        // the rules-off lane.
        else if (arg === '--off-first') options.offFirst = true;
        else throw new Error(`Unknown argument: ${arg}`);
    }
    if (!options.videos.length || options.videos.some((id) => !/^[A-Za-z0-9_-]{11}$/.test(id))) {
        throw new Error('--videos takes comma-separated 11-character video ids');
    }
    if (!Number.isInteger(options.runs) || options.runs < 1) throw new Error('--runs must be a whole number of at least 1');
    if (!Number.isFinite(options.timeoutMs) || options.timeoutMs < 1000) throw new Error('--timeout-ms must be at least 1000');
    if (options.ublock && !fs.existsSync(path.join(options.ublock, 'manifest.json'))) {
        throw new Error(`--ublock must be an unpacked extension folder: ${options.ublock}`);
    }
    return options;
}

function median(values) {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Medians per lane, with timeouts counted apart so a stalled video can't
// drag a median that it never contributed a number to.
function summarize(trials) {
    const lanes = {};
    for (const trial of trials) {
        const lane = lanes[trial.lane] || (lanes[trial.lane] = { trials: 0, timeouts: 0, adsSeen: 0, times: [] });
        lane.trials += 1;
        if (trial.timedOut) lane.timeouts += 1;
        else lane.times.push(trial.firstFrameMs);
        if (trial.adSeen) lane.adsSeen += 1;
    }
    const out = {};
    for (const [name, lane] of Object.entries(lanes)) {
        out[name] = {
            trials: lane.trials,
            timeouts: lane.timeouts,
            adsSeen: lane.adsSeen,
            medianMs: median(lane.times) === null ? null : Math.round(median(lane.times))
        };
    }
    const cost = (onLane, offLane) => {
        const on = out[onLane]?.medianMs;
        const off = out[offLane]?.medianMs;
        return Number.isFinite(on) && Number.isFinite(off) ? on - off : null;
    };
    return {
        lanes: out,
        rulesCostMs: cost('rules-on', 'rules-off'),
        rulesCostWithUblockMs: cost('rules-on-with-ublock', 'rules-off-with-ublock')
    };
}

// Main world, before YouTube's own scripts. Records the first frame the main
// video paints while no ad is showing, and whether an ad showed first.
// While an ad shows it keeps the first and latest ad frame's clock and media
// time, so a report can say whether the ad played at normal speed or crawled.
// It follows the element too: with uBlock Origin Lite loaded, YouTube can
// swap in a new video element, and a callback left on the old one never fires
// while the new one plays.
const FIRST_FRAME_SCRIPT = `(() => {
    window.__astraFirstFrameMs = null;
    window.__astraAdSeen = false;
    window.__astraAdFrames = null;
    let watched = null;
    const watch = (video) => {
        const onFrame = (now, metadata) => {
            if (document.querySelector('#movie_player.ad-showing')) {
                window.__astraAdSeen = true;
                const frame = { ms: now, media: metadata.mediaTime };
                const frames = window.__astraAdFrames || (window.__astraAdFrames = { first: frame });
                frames.last = frame;
                frames.duration = video.duration;
                video.requestVideoFrameCallback(onFrame);
                return;
            }
            if (window.__astraFirstFrameMs === null) window.__astraFirstFrameMs = performance.now();
        };
        video.requestVideoFrameCallback(onFrame);
    };
    const tick = () => {
        if (window.__astraFirstFrameMs !== null) return;
        const video = document.querySelector('#movie_player video.html5-main-video');
        if (video && video !== watched && typeof video.requestVideoFrameCallback === 'function') {
            watched = video;
            watch(video);
        }
        setTimeout(tick, 25);
    };
    tick();
})();`;

// Why a trial never saw a frame: the page, the player's own state and error
// screen, and the video element, so a report full of timeouts says whether
// YouTube refused playback or the clock missed it.
const STALL_SCRIPT = `(() => {
    const player = document.querySelector('#movie_player');
    const video = document.querySelector('#movie_player video.html5-main-video') || document.querySelector('video');
    const text = (selector) => (document.querySelector(selector)?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 160);
    return {
        href: location.href,
        title: document.title.slice(0, 80),
        playerState: typeof player?.getPlayerState === 'function' ? player.getPlayerState() : null,
        playerClasses: player ? [...player.classList].filter((name) => /mode|showing|error|ended|paused|playing|buffering/.test(name)) : null,
        video: video ? { paused: video.paused, currentTime: video.currentTime, readyState: video.readyState, error: video.error?.code ?? null, src: Boolean(video.currentSrc) } : null,
        error: text('.ytp-error') || text('yt-playability-error-supported-renderers'),
        firstFrameWatcher: typeof window.__astraFirstFrameMs !== 'undefined'
    };
})()`;

async function setRules(backgroundClient, enabled) {
    const call = enabled ? 'resumeZeroAdRulesForSession()' : 'pauseZeroAdRulesForSession()';
    const rulesets = await evaluate(backgroundClient,
        `${call}.then(() => chrome.declarativeNetRequest.getEnabledRulesets())`);
    const on = Array.isArray(rulesets) && rulesets.includes(RULESET_ID);
    if (on !== enabled) throw new Error(`the ruleset is ${on ? 'on' : 'off'} after ${call}: ${JSON.stringify(rulesets)}`);
}

// One CDP call on a trial's tab. A tab that stops answering costs a recorded
// timeout, not the run.
const CDP_CALL_MS = 10000;

// Each trial gets a new tab, closed after, so twenty-odd watch pages can't
// pile up in one renderer. On 2026-12-31 one tab grew the browser past the
// 3 GB job cap by trial 22 and the run hung there.
async function openTrialTab(browserClient, port) {
    const { targetId } = await browserClient.send('Target.createTarget', { url: 'about:blank' }, CDP_CALL_MS);
    const client = await connectCdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
    for (const method of ['Inspector.enable', 'Page.enable', 'Runtime.enable', 'Network.enable']) {
        await client.send(method, {}, CDP_CALL_MS);
    }
    await client.send('Page.addScriptToEvaluateOnNewDocument', { source: FIRST_FRAME_SCRIPT }, CDP_CALL_MS);
    return {
        client,
        async close() {
            client.close();
            await browserClient.send('Target.closeTarget', { targetId }, CDP_CALL_MS).catch(() => {});
        }
    };
}

function stallError(client, error) {
    return {
        error: String(error?.message || error),
        crashed: client.events.some((event) => event.method === 'Inspector.targetCrashed')
    };
}

// Seconds of ad played per second of clock between the first and latest ad
// frame. About 1 is a normal ad; well under 1 is an ad that keeps buffering.
function adPlayback(frames) {
    if (!frames?.first || !frames.last) return null;
    const wallSeconds = (frames.last.ms - frames.first.ms) / 1000;
    const mediaSeconds = frames.last.media - frames.first.media;
    return {
        wallSeconds: Math.round(wallSeconds * 10) / 10,
        mediaSeconds: Math.round(mediaSeconds * 10) / 10,
        rate: wallSeconds > 1 ? Math.round((mediaSeconds / wallSeconds) * 100) / 100 : null,
        duration: Number.isFinite(frames.duration) ? Math.round(frames.duration * 10) / 10 : null
    };
}

async function timeTrial(client, videoId, timeoutMs) {
    try {
        await client.send('Network.clearBrowserCache', {}, CDP_CALL_MS);
        await client.send('Page.navigate', { url: `https://www.youtube.com/watch?v=${videoId}` }, CDP_CALL_MS);
    } catch (error) {
        return { firstFrameMs: null, adSeen: false, timedOut: true, stall: stallError(client, error) };
    }
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const state = await evaluate(client,
            '({ ms: window.__astraFirstFrameMs, ad: window.__astraAdSeen === true, frames: window.__astraAdFrames, href: location.href })',
            CDP_CALL_MS).catch(() => null);
        if (state?.href?.includes(videoId) && Number.isFinite(state.ms)) {
            return { firstFrameMs: Math.round(state.ms), adSeen: state.ad, adPlayback: adPlayback(state.frames), timedOut: false };
        }
        await sleep(100);
    }
    const ad = await evaluate(client, '({ seen: window.__astraAdSeen === true, frames: window.__astraAdFrames })', CDP_CALL_MS).catch(() => null);
    const stall = await evaluate(client, STALL_SCRIPT, CDP_CALL_MS).catch((error) => stallError(client, error));
    return { firstFrameMs: null, adSeen: ad?.seen === true, adPlayback: adPlayback(ad?.frames), timedOut: true, stall };
}

async function findPage(port, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const targets = await fetchJsonFromDevTools(port, '/json/list').catch(() => []);
        const page = targets.find((target) => target.type === 'page');
        if (page) return page;
        await sleep(200);
    }
    throw new Error('no page target appeared');
}

async function runBrowser(candidate, extensionDirs, options, lanes) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-playback-start-'));
    const port = await reserveLoopbackPort();
    const args = chromiumArgs(profile, extensionDirs[0], { headed: false }, port)
        .map((arg) => (arg.startsWith('--load-extension=') ? `--load-extension=${extensionDirs.join(',')}` : arg));
    args.splice(args.length - 1, 0, '--autoplay-policy=no-user-gesture-required', '--mute-audio');
    const proc = spawn(candidate.path, args, { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    let client = null;
    let backgroundClient = null;
    let browserClient = null;
    const trials = [];
    try {
        await waitForDevTools(port, options.timeoutMs);
        const background = await waitForBackgroundTarget(port, options.timeoutMs);
        backgroundClient = await connectCdp(background.webSocketDebuggerUrl);
        await backgroundClient.send('Runtime.enable');
        browserClient = await connectCdp((await fetchJsonFromDevTools(port, '/json/version')).webSocketDebuggerUrl);
        client = await connectCdp((await findPage(port, options.timeoutMs)).webSocketDebuggerUrl);
        await client.send('Page.enable');
        // A first visit sets the consent and visitor cookies, so trial one
        // isn't the only one paying for them. The tab then goes blank and
        // stays out of the way.
        await client.send('Page.navigate', { url: 'https://www.youtube.com/' });
        await sleep(4000);
        await client.send('Page.navigate', { url: 'about:blank' });
        for (let run = 0; run < options.runs; run += 1) {
            // Alternate which lane goes first, so a warming network or cache
            // on the far end doesn't always favor the same one.
            const order = (run + (options.offFirst ? 1 : 0)) % 2 ? [...lanes].reverse() : lanes;
            for (const lane of order) {
                await setRules(backgroundClient, lane.rules);
                for (const videoId of options.videos) {
                    const tab = await openTrialTab(browserClient, port);
                    const result = await timeTrial(tab.client, videoId, options.timeoutMs).finally(() => tab.close());
                    trials.push({ lane: lane.name, run, videoId, ...result });
                    const shown = result.timedOut ? `timeout ${JSON.stringify(result.stall)}` : `${result.firstFrameMs} ms`;
                    const ad = result.adSeen ? ` (ad first ${JSON.stringify(result.adPlayback)})` : '';
                    console.log(`[playback-start] ${lane.name} run ${run + 1} ${videoId}: ${shown}${ad}`);
                }
            }
        }
        await setRules(backgroundClient, true);
        return trials;
    } catch (error) {
        if (hasLoadExtensionPolicyBlock(stderr)) error.code = 'LOAD_EXTENSION_BLOCKED';
        throw error;
    } finally {
        client?.close();
        backgroundClient?.close();
        browserClient?.close();
        killProcessTree(proc);
        await removeDirWithRetries(profile);
    }
}

async function main(argv = process.argv.slice(2)) {
    const options = parseArgs(argv);
    const candidates = browserCandidates(options.browser);
    if (!candidates.length) throw new Error('No Chromium-family browser is available');
    const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astra-playback-stage-'));
    const { stageDir } = createChromiumStage(stageRoot);
    try {
        let lastError = null;
        for (const candidate of candidates) {
            try {
                const trials = await runBrowser(candidate, [stageDir], options, [
                    { name: 'rules-on', rules: true },
                    { name: 'rules-off', rules: false }
                ]);
                if (options.ublock) {
                    // Both lanes, so what uBlock costs on its own stays apart
                    // from anything Astra's rules add beside it.
                    trials.push(...await runBrowser(candidate, [stageDir, options.ublock], options, [
                        { name: 'rules-on-with-ublock', rules: true },
                        { name: 'rules-off-with-ublock', rules: false }
                    ]));
                }
                const summary = summarize(trials);
                const report = { measuredAt: new Date().toISOString(), browser: candidate.label, signedIn: false, options: {
                    videos: options.videos, runs: options.runs, timeoutMs: options.timeoutMs, ublock: Boolean(options.ublock), offFirst: options.offFirst
                }, summary, trials };
                fs.mkdirSync(OUT_DIR, { recursive: true });
                const out = options.out || path.join(OUT_DIR, `playback-start-${report.measuredAt.replace(/[:.]/g, '-')}.json`);
                fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
                console.log(`[playback-start] ${JSON.stringify(summary)}`);
                console.log(`[playback-start] report: ${out}`);
                return report;
            } catch (error) {
                lastError = error;
                if (error.code === 'LOAD_EXTENSION_BLOCKED') continue;
                throw error;
            }
        }
        throw lastError || new Error('Every Chromium candidate rejected --load-extension');
    } finally {
        await removeDirWithRetries(stageRoot);
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error('[playback-start]', error.message || error);
        process.exitCode = 1;
    });
}

module.exports = { DEFAULT_VIDEOS, FIRST_FRAME_SCRIPT, adPlayback, median, parseArgs, summarize };
