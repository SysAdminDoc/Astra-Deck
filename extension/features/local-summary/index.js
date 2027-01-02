(() => {
    'use strict';

    // extension/features/local-summary/index.js
    //
    // Peeled from extension/ytkit.js: the Local Summary player button.
    //
    // Three lanes, in this order:
    //   1. Chrome's on-device Summarizer, when the browser has it.
    //   2. The provider the user set up in AI Video Summary, when it can run.
    //   3. Key lines: caption lines picked on this device, word for word. No
    //      model, no key and no request beyond the captions themselves.
    // Lane 3 is what a fresh install, Firefox and most userscript installs get.

    const MODEL_INPUT_CHARS = 4000;
    const MIN_TRANSCRIPT_CHARS = 50;
    // A transcript past the model's input quota is summarized in parts, then the
    // parts together. More parts than this and it's sampled down to fit them.
    const MAX_SUMMARY_PARTS = 6;
    // measureInputUsage is exact for the text it's given, but a part is cut by a
    // characters-per-unit estimate, so each one keeps some room.
    const QUOTA_MARGIN = 0.9;
    const PARTS_CONTEXT = 'These are summaries of consecutive parts of one video, in order.';

    const MIN_KEY_LINES = 3;
    const MAX_KEY_LINES = 8;
    const SECONDS_PER_KEY_LINE = 150;
    const MAX_LINE_CHARS = 260;
    const WINDOW_SECONDS = 14;
    const WINDOW_CHARS = 180;
    // A word in more than this share of the passages is grammar or the topic
    // itself, so it says nothing about which passage stands out. That stands in
    // for a stop-word list per language.
    const COMMON_WORD_SHARE = 0.3;
    const DUPLICATE_OVERLAP = 0.6;
    const STRETCHES = 8;
    // A stretch with nothing near the strongest line gives none, rather than filler.
    const WEAKEST_SHARE = 0.2;
    // Past this many uses a word is a habit, and more of it adds nothing.
    const COUNT_CAP = 6;

    const SENTENCE_END = /[.!?\u2026\u3002\uff01\uff1f\u061f\u0964]["'\u201d\u2019)\]]*$/;
    // Captions write sounds and speakers as [Music], (applause), >> and notes.
    const NOISE = /\[[^\]]{0,40}\]|\([^)]{0,24}\)|>>+|[\u266a\u266b]+/g;
    const DENSE_SCRIPT = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/;

    function cleanCueText(value) {
        return String(value ?? '').replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
    }

    function readCues(segments) {
        const cues = [];
        for (const segment of Array.isArray(segments) ? segments : []) {
            const text = cleanCueText(segment?.text);
            if (!text) continue;
            const seconds = Number.isFinite(Number(segment.startMs))
                ? Number(segment.startMs) / 1000
                : Number(segment.startSeconds ?? segment.start ?? 0);
            cues.push({ startSeconds: Math.max(0, Number.isFinite(seconds) ? seconds : 0), text });
        }
        return cues;
    }

    // Written captions carry punctuation, so passages are sentences. Automatic
    // captions carry none, so passages are short stretches of time.
    function buildPassages(segments) {
        const cues = readCues(segments);
        if (!cues.length) return [];
        const ends = cues.filter((cue) => SENTENCE_END.test(cue.text)).length;
        const punctuated = ends / cues.length >= 0.12;
        const passages = [];
        let open = null;
        const flush = () => {
            if (open) passages.push(open);
            open = null;
        };
        for (const cue of cues) {
            if (open && !punctuated && cue.startSeconds - open.startSeconds >= WINDOW_SECONDS) flush();
            if (!open) open = { startSeconds: cue.startSeconds, text: cue.text };
            else open.text += ` ${cue.text}`;
            const full = open.text.length >= (punctuated ? MAX_LINE_CHARS : WINDOW_CHARS);
            if (full || (punctuated && SENTENCE_END.test(cue.text))) flush();
        }
        flush();
        return passages;
    }

    function createWordReader(locale) {
        let segmenter = null;
        try {
            segmenter = typeof Intl?.Segmenter === 'function'
                ? new Intl.Segmenter(locale || undefined, { granularity: 'word' })
                : null;
        } catch (_) {
            // reason: an unknown caption language still splits on letters below.
        }
        return (text) => {
            const lower = String(text ?? '').toLowerCase();
            const words = segmenter
                ? Array.from(segmenter.segment(lower)).filter((part) => part.isWordLike).map((part) => part.segment)
                : lower.match(/[\p{L}\p{N}]+/gu) || [];
            // Two letters carry meaning in Japanese or Chinese and almost none in English.
            return words.filter((word) => word.length >= (DENSE_SCRIPT.test(word) ? 2 : 4));
        };
    }

    function stretchReader(passages, stretches) {
        const first = passages[0].startSeconds;
        const span = Math.max(1, passages.at(-1).startSeconds - first);
        return (passage) => Math.min(stretches - 1,
            Math.floor(((passage.startSeconds - first) / span) * stretches));
    }

    function countIn(map, key) {
        map.set(key, (map.get(key) || 0) + 1);
    }

    // A point is made in one part of the video and leans on words that part
    // shares. Filler turns up everywhere, and catchphrases come back unchanged.
    function scorePassages(passages, options = {}) {
        if (!passages.length) return [];
        const readWords = createWordReader(options.locale);
        const stretchOf = stretchReader(passages, STRETCHES);
        const seenIn = new Map();
        const counts = new Map();
        const spread = new Map();
        const repeats = new Map();
        const wordSets = passages.map((passage) => {
            const words = readWords(passage.text);
            for (const word of words) countIn(counts, word);
            const unique = new Set(words);
            for (const word of unique) {
                countIn(seenIn, word);
                if (!spread.has(word)) spread.set(word, new Set());
                spread.get(word).add(stretchOf(passage));
            }
            countIn(repeats, passage.text.toLowerCase());
            return unique;
        });
        const commonAbove = Math.max(3, passages.length * COMMON_WORD_SHARE);
        const titleWords = new Set(readWords(options.title));
        return passages.map((passage, index) => {
            const words = wordSets[index];
            let weight = 0;
            for (const word of words) {
                const found = seenIn.get(word);
                // Said once is as likely a slip as a point; said everywhere is filler.
                if (found > commonAbove || counts.get(word) < 2) continue;
                const rarity = Math.log(1 + passages.length / found) * Math.log(1 + STRETCHES / spread.get(word).size);
                weight += Math.log(1 + Math.min(COUNT_CAP, counts.get(word))) * rarity * (titleWords.has(word) ? 1.5 : 1);
            }
            const said = repeats.get(passage.text.toLowerCase());
            return { ...passage, index, words, score: words.size ? weight / Math.sqrt(words.size + 4) / said : 0 };
        });
    }

    function overlap(left, right) {
        const [small, large] = left.size <= right.size ? [left, right] : [right, left];
        if (!small.size) return 0;
        let shared = 0;
        for (const word of small) if (large.has(word)) shared += 1;
        return shared / small.size;
    }

    function shorten(text) {
        if (text.length <= MAX_LINE_CHARS) return text;
        const cut = text.slice(0, MAX_LINE_CHARS);
        const space = cut.lastIndexOf(' ');
        return `${(space > MAX_LINE_CHARS / 2 ? cut.slice(0, space) : cut).trimEnd()}\u2026`;
    }

    // One line from each equal stretch of the video, so the end counts as much
    // as the opening.
    function pickKeyLines(segments, options = {}) {
        const scored = scorePassages(buildPassages(segments), options);
        if (!scored.length) return [];
        const span = scored.at(-1).startSeconds - scored[0].startSeconds;
        const wanted = Math.min(scored.length, Math.max(MIN_KEY_LINES,
            Math.min(MAX_KEY_LINES, Math.round(span / SECONDS_PER_KEY_LINE))));
        const stretches = Array.from({ length: wanted }, () => []);
        const stretchOf = stretchReader(scored, wanted);
        for (const passage of scored) stretches[stretchOf(passage)].push(passage);
        const floor = scored.reduce((top, passage) => Math.max(top, passage.score), 0) * WEAKEST_SHARE;
        const picked = [];
        for (const stretch of stretches) {
            const best = stretch.sort((a, b) => b.score - a.score || a.index - b.index)
                .find((passage) => passage.score > 0 && passage.score >= floor
                    && !picked.some((other) => overlap(other.words, passage.words) >= DUPLICATE_OVERLAP));
            if (best) picked.push(best);
        }
        return picked.map(({ startSeconds, text }) => ({
            startSeconds: Math.floor(startSeconds),
            text: shorten(text)
        }));
    }

    // The on-device model reads a few thousand characters. A longer transcript is
    // cut down to its strongest passages from start to finish, not to its opening.
    function condenseTranscript(segments, options = {}) {
        const limit = Math.max(200, Number(options.maxChars) || MODEL_INPUT_CHARS);
        const passages = buildPassages(segments);
        const whole = passages.map((passage) => passage.text).join(' ');
        if (whole.length <= limit) return whole;
        const kept = keptPassages(passages, limit, options);
        if (!kept.length) return whole.slice(0, limit);
        return kept.map((passage) => passage.text).join(' ');
    }

    // The strongest passages that fit in limit characters, in their own order.
    function keptPassages(passages, limit, options = {}) {
        const scored = scorePassages(passages, options);
        const share = limit / STRETCHES;
        const stretchOf = stretchReader(scored, STRETCHES);
        const used = new Array(STRETCHES).fill(0);
        const kept = new Set();
        const said = new Set();
        let total = 0;
        const take = (passage) => {
            const cost = passage.text.length + 1;
            if (total + cost > limit || said.has(passage.text)) return;
            kept.add(passage.index);
            said.add(passage.text);
            used[stretchOf(passage)] += cost;
            total += cost;
        };
        const ranked = [...scored].sort((a, b) => b.score - a.score || a.index - b.index);
        for (const passage of ranked) {
            if (used[stretchOf(passage)] + passage.text.length + 1 <= share) take(passage);
        }
        // Whatever a quiet stretch left over goes to the next strongest passages.
        for (const passage of ranked) if (!kept.has(passage.index)) take(passage);
        return passages.filter((_passage, index) => kept.has(index));
    }

    // What the summarizer holds, or 0 when this browser doesn't say.
    function readQuota(summarizer) {
        const quota = Number(summarizer?.inputQuota);
        if (typeof summarizer?.measureInputUsage !== 'function') return 0;
        return Number.isFinite(quota) && quota > 0 ? quota : 0;
    }

    // Runs of whole passages, each at most maxChars.
    function splitPassages(passages, maxChars) {
        const parts = [];
        let current = [];
        let size = 0;
        for (const passage of passages) {
            const text = passage.text.slice(0, maxChars);
            if (current.length && size + text.length + 1 > maxChars) {
                parts.push(current.join(' '));
                current = [];
                size = 0;
            }
            current.push(text);
            size += text.length + 1;
        }
        if (current.length) parts.push(current.join(' '));
        return parts;
    }

    // The texts to summarize, in order: the whole transcript when it fits, or up
    // to MAX_SUMMARY_PARTS parts of it. Null when the quota can't be read.
    async function planSummaryParts(summarizer, segments, options = {}) {
        const quota = readQuota(summarizer);
        if (!quota) return null;
        const passages = buildPassages(segments);
        const whole = passages.map((passage) => passage.text).join(' ');
        const usage = Number(await summarizer.measureInputUsage(whole, { signal: options.signal }));
        if (!Number.isFinite(usage) || usage <= 0) return null;
        if (usage <= quota) return [whole];
        const partChars = Math.floor(quota * (whole.length / usage) * QUOTA_MARGIN);
        const longest = passages.reduce((most, passage) => Math.max(most, passage.text.length), 0);
        // Every part but the last is filled to within one passage of partChars.
        const room = partChars - longest - 1;
        if (room < 200) return [condenseTranscript(segments, { ...options, maxChars: Math.max(200, partChars) })];
        const pool = whole.length > room * MAX_SUMMARY_PARTS
            ? keptPassages(passages, room * MAX_SUMMARY_PARTS, options)
            : passages;
        return splitPassages(pool, partChars).slice(0, MAX_SUMMARY_PARTS);
    }

    // Cuts text at a word until the summarizer says it fits.
    async function fitToQuota(summarizer, text, quota, options = {}) {
        let fitted = text;
        for (let tries = 0; tries < 3; tries += 1) {
            const usage = Number(await summarizer.measureInputUsage(fitted, options));
            if (!Number.isFinite(usage) || usage <= quota) return fitted;
            const cut = Math.floor(fitted.length * (quota / usage) * QUOTA_MARGIN);
            const space = fitted.lastIndexOf(' ', cut);
            fitted = fitted.slice(0, space > cut / 2 ? space : cut);
        }
        return fitted;
    }

    function formatTimestamp(totalSeconds) {
        const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const pad = (value) => String(value).padStart(2, '0');
        return hours ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
    }

    function createLocalSummaryFeature(deps = {}) {
        const {
            PageTypes = { WATCH: 'watch' },
            t = (_key, fallback) => fallback,
            injectStyle = () => null,
            addNavigateRule = () => {},
            removeNavigateRule = () => {},
            addMutationRule = () => {},
            removeMutationRule = () => {},
            getFeatureById = () => null,
            getVideoId = () => null,
            isWatchPagePath = () => false,
            assertCurrentTranscriptRequest = () => {},
            sendRuntimeMessage = async () => null,
            getSettings = () => ({}),
            fetchTranscript = async () => null,
            showToast = null,
            debugLog = () => {}
        } = deps;
        const doc = deps.document || (typeof document !== 'undefined' ? document : null);
        const win = deps.window || (typeof window !== 'undefined' ? window : globalThis);
        const readCore = () => deps.core || globalThis.YTKitCore || {};
        const schedule = deps.setTimeout || ((fn, ms) => setTimeout(fn, ms));
        const cancel = deps.clearTimeout || ((handle) => clearTimeout(handle));

        return {
            id: 'localAiSummary',
            name: t('feature_localAiSummary_name', 'Local AI Summary (Browser Built-In)'),
            description: t('feature_localAiSummary_desc', 'Summarizes the video with Chrome\u2019s built-in model. Without it, Astra uses the AI provider you set up, or picks key lines from the captions on your device if you haven\u2019t set one up.'),
            group: 'Research',
            icon: 'sparkles',
            pages: [PageTypes.WATCH],
            _styleElement: null,
            _btn: null,
            _attachTimer: null,
            _navRule: null,
            _runController: null,
            _modal: null,
            _modalTitle: null,
            _modalText: null,
            _modalLines: null,

            _ensureStyles() {
                if (this._styleElement) return;
                this._styleElement = injectStyle(`
                    .ytkit-local-ai-modal{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;width:auto;height:auto;max-width:none;max-height:none;margin:0;border:0;padding:16px;box-sizing:border-box;z-index:9100;background:rgba(0,0,0,0.5);}.ytkit-local-ai-modal::backdrop{background:transparent;}
                    .ytkit-local-ai-modal__body{display:flex;flex-direction:column;box-sizing:border-box;width:min(640px,100%);max-height:80vh;padding:18px;border-radius:12px;background:#0f0f10;color:#e5e7eb;border:1px solid #3f3f46;}
                    .ytkit-local-ai-modal__body h4{margin:0 0 12px;font:600 16px/1.3 system-ui;}
                    .ytkit-local-ai-modal__body pre{min-height:0;margin:0;overflow:auto;white-space:pre-wrap;font:13px/1.5 system-ui;}
                    .ytkit-local-ai-modal__body:has(.ytkit-local-ai-lines) pre{flex:none;}
                    .ytkit-local-ai-lines{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;min-height:0;margin:10px -4px 0;padding:4px;overflow:auto;list-style:none;font:14px/1.5 system-ui;}
                    .ytkit-local-ai-lines li{display:grid;grid-column:1/-1;grid-template-columns:subgrid;align-items:start;}
                    .ytkit-local-ai-line-text{overflow-wrap:anywhere;}
                    .ytkit-local-ai-time{display:inline-flex;align-items:center;justify-content:center;min-height:24px;padding:0 8px;border:1px solid #52525b;border-radius:6px;color:#93c5fd;text-decoration:none;font:700 12px/1.2 system-ui;font-variant-numeric:tabular-nums;}
                    .ytkit-local-ai-time:hover{background:rgba(147,197,253,0.14);}
                    .ytkit-local-ai-modal__close{flex:none;align-self:flex-start;min-height:36px;margin-top:14px;padding:6px 14px;border-radius:6px;border:1px solid #52525b;background:#27272a;color:#e5e7eb;cursor:pointer;}
                    .ytkit-local-ai-modal__close:hover{background:#3f3f46;}
                    .ytkit-local-ai-time:focus-visible,.ytkit-local-ai-modal__close:focus-visible{outline:2px solid #60a5fa;outline-offset:2px;}
                    html:not([dark]) .ytkit-local-ai-modal__body{background:#fff;color:#0f172a;border-color:#cbd5e1;}
                    html:not([dark]) .ytkit-local-ai-modal__close{background:#f1f5f9;color:#0f172a;border-color:#cbd5e1;}
                    html:not([dark]) .ytkit-local-ai-modal__close:hover{background:#e2e8f0;}
                    html:not([dark]) .ytkit-local-ai-time{color:#1d4ed8;border-color:#94a3b8;}
                    html:not([dark]) .ytkit-local-ai-time:hover{background:#eff6ff;}
                    html:not([dark]) .ytkit-local-ai-time:focus-visible,html:not([dark]) .ytkit-local-ai-modal__close:focus-visible{outline-color:#1d4ed8;}
                    @media (forced-colors: active){.ytkit-local-ai-modal__body{border:1px solid CanvasText;}.ytkit-local-ai-time,.ytkit-local-ai-modal__close{border-color:ButtonText;}}
                `, 'local-ai');
            },

            _hasApi() {
                // https://developer.chrome.com/docs/ai/summarizer-api
                return Boolean(readCore().localAi?.has?.('summarizer', win))
                    || typeof win?.Summarizer !== 'undefined'
                    || typeof win?.ai?.summarizer !== 'undefined';
            },

            async _providerReady(remote) {
                if (typeof remote?._run !== 'function') return false;
                try {
                    // Throws when this build or the privacy profile rules the provider out.
                    remote._resolveByoHosts?.();
                    const response = await sendRuntimeMessage({
                        type: 'YTKIT_AI_PROVIDER_READY',
                        provider: getSettings()?.aiSummaryProvider || 'openai'
                    });
                    return response?.ok === true && response.ready === true;
                } catch (error) {
                    debugLog('LocalAI', `Provider check failed: ${error?.message}`);
                    return false;
                }
            },

            async _runWithoutModel(run) {
                const remote = getFeatureById('aiVideoSummary');
                const ready = await this._providerReady(remote);
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                if (ready) {
                    const message = t('aiSummaryByoFallbackNotice', 'Using your configured BYO-key provider instead.');
                    // The loading box would otherwise sit over the panel and make it inert.
                    this._closeModal();
                    if (typeof showToast === 'function') showToast(message, '#f59e0b', { tone: 'warning' });
                    await remote._run({ laneNotice: message });
                    return;
                }
                const transcript = await this._loadTranscript(run);
                if (!transcript) return;
                const lines = pickKeyLines(transcript.segments, {
                    title: transcript.title,
                    locale: transcript.language
                });
                if (!lines.length) {
                    this._renderModal(this._title(), t('localSummaryTooShort', 'The captions are too short to pick key lines from.'));
                    return;
                }
                this._renderKeyLines(lines, run.videoId, run.tooLong
                    ? t('localSummaryKeyLinesTooLongNote', 'The on-device AI model couldn\u2019t hold this video\u2019s captions, so Astra picked the lines that stand out instead. They\u2019re word for word, and the captions weren\u2019t sent anywhere.')
                    : '');
            },

            _title() {
                return t('localSummaryButton', 'Local Summary');
            },

            async _loadTranscript(run) {
                if (run.transcript) return run.transcript;
                const result = await fetchTranscript(run.videoId, { signal: run.signal });
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                const segments = result?.status === 'ready' && Array.isArray(result.segments) ? result.segments : [];
                const length = segments.reduce((total, segment) => total + String(segment?.text || '').length, 0);
                if (length < MIN_TRANSCRIPT_CHARS) {
                    this._renderModal(this._title(), t('transcriptQaNoTranscript', 'No transcript is available for this video.'));
                    return null;
                }
                run.transcript = { segments, title: result.title || '', language: result.language || '' };
                return run.transcript;
            },

            async _summarize() {
                this._runController?.abort();
                const controller = new AbortController();
                const run = { videoId: getVideoId(), signal: controller.signal, transcript: null };
                this._runController = controller;
                this._renderModal(this._title(), t('localSummaryLoading', 'Reading the captions\u2026'));
                try {
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    if (!await this._summarizeOnDevice(run)) await this._runWithoutModel(run);
                } catch (error) {
                    if (error?.name === 'AbortError') return;
                    debugLog('LocalAI', `Local summary failed: ${error?.message}`);
                    const describe = readCore().describeFailure;
                    this._renderModal(this._title(), typeof describe === 'function'
                        ? describe(error, t)
                        : t('aiSummaryFailed', 'Summary failed'));
                } finally {
                    if (this._runController === controller) this._runController = null;
                }
            },

            // The summary presets the own-key summary reads too.
            _preset() {
                const settings = getSettings() || {};
                const raw = { length: settings.aiSummaryLength, format: settings.aiSummaryFormat, focus: settings.aiSummaryFocus };
                return readCore().aiSummaryArtifacts?.normalizeSummaryPreset?.(raw)
                    || { length: 'medium', format: 'bullets', focus: 'key-points' };
            },

            _showAnswer(text, notes) {
                this._renderModal(this._title(), [text, ...notes.filter(Boolean)].join('\n\n'));
            },

            _otherLanguageNote(languages) {
                return languages?.fellBack
                    ? t('localAiOtherLanguage', 'The on-device AI model can\u2019t write in your language yet, so this is in the video\u2019s language or English.')
                    : '';
            },

            // https://developer.chrome.com/docs/ai/prompt-api: the Summarizer
            // has no type for Q&A or a focus, so Chrome's Prompt API writes those.
            async _promptOnDevice(run, transcript, preset) {
                const core = readCore();
                const localAi = core.localAi;
                const instructions = core.aiSummaryArtifacts?.buildOnDeviceSummaryPrompt?.(preset);
                if (!instructions || typeof localAi?.create !== 'function') return false;
                const languages = await localAi.pickLanguages?.('prompt', {
                    input: transcript.language,
                    output: core.displayLanguage?.()
                }, win);
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                if (!languages || ['unavailable', 'language'].includes(languages.availability)) return false;
                let session = null;
                try {
                    session = await localAi.create('prompt', {
                        ...languages.options,
                        initialPrompts: [{ role: 'system', content: instructions }],
                        signal: run.signal,
                        onDownloadProgress: (progress) => {
                            if (run.signal.aborted) return;
                            const label = t('localAiModelDownloading', 'Downloading on-device AI model');
                            this._renderModal(this._title(), localAi.formatDownloadProgress?.(progress, label) || `${label}\u2026`);
                        }
                    }, win);
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    const captions = condenseTranscript(transcript.segments, {
                        title: transcript.title,
                        locale: transcript.language,
                        maxChars: MODEL_INPUT_CHARS
                    });
                    const text = String(await session?.prompt?.(`Title: ${transcript.title || '(video)'}\n\nCaptions:\n${captions}`, { signal: run.signal }) || '').trim();
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    if (!text) return false;
                    this._showAnswer(text, [this._otherLanguageNote(languages)]);
                    return true;
                } catch (error) {
                    if (error?.name === 'AbortError' && run.signal.aborted) throw error;
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    debugLog('LocalAI', `On-device prompt failed: ${error?.message}`);
                    return false;
                } finally {
                    session?.destroy?.();
                }
            },

            // True once the model has answered or there is nothing to answer about;
            // false sends the run to the next lane.
            async _summarizeOnDevice(run) {
                const preset = this._preset();
                const needsPrompt = preset.format === 'qa' || preset.focus !== 'key-points';
                if (needsPrompt && readCore().localAi?.has?.('prompt', win)) {
                    const transcript = await this._loadTranscript(run);
                    if (!transcript) return true;
                    if (await this._promptOnDevice(run, transcript, preset)) return true;
                }
                if (!this._hasApi()) return false;
                const localAi = readCore().localAi;
                const availability = localAi?.availability
                    ? await localAi.availability('summarizer', {}, win)
                    : 'unknown';
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                if (availability === 'unavailable') return false;
                const transcript = await this._loadTranscript(run);
                if (!transcript) return true;
                const languages = await localAi?.pickLanguages?.('summarizer', {
                    input: transcript.language,
                    output: readCore().displayLanguage?.()
                }, win);
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                // It runs here but can't read this video, so the next lane gets it.
                if (['unavailable', 'language'].includes(languages?.availability)) return false;
                let summarizer = null;
                try {
                    const options = {
                        // The Summarizer's own types: key points for bullets, a TL;DR for a paragraph.
                        type: preset.format === 'paragraph' ? 'tldr' : 'key-points',
                        length: preset.length,
                        format: 'plain-text',
                        ...languages?.options,
                        signal: run.signal
                    };
                    summarizer = localAi?.create
                        ? await localAi.create('summarizer', {
                            ...options,
                            onDownloadProgress: (progress) => {
                                if (run.signal.aborted) return;
                                const label = t('localAiModelDownloading', 'Downloading on-device AI model');
                                this._renderModal(this._title(), localAi.formatDownloadProgress?.(progress, label) || `${label}\u2026`);
                            }
                        }, win)
                        : await (win.Summarizer || win.ai?.summarizer)?.create?.(options);
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    if (!summarizer) throw new Error('Summarizer factory returned no instance');
                    const result = await this._summarizeParts(summarizer, transcript, run);
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    const text = String(result || '').trim();
                    if (!text) throw new Error('Summarizer returned no text');
                    this._showAnswer(text, [
                        this._otherLanguageNote(languages),
                        needsPrompt ? t('localSummaryPresetFallback', 'Q&A and the focus choices need Chrome\u2019s on-device Prompt API, which isn\u2019t ready here, so this is a plain summary.') : ''
                    ]);
                    return true;
                } catch (error) {
                    if (error?.name === 'AbortError' && run.signal.aborted) throw error;
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    debugLog('LocalAI', `On-device summarizer failed: ${error?.message}`);
                    // Key lines then say why the model didn't write the summary.
                    if (error?.name === 'QuotaExceededError') run.tooLong = true;
                    return false;
                } finally {
                    summarizer?.destroy?.();
                }
            },

            // https://developer.chrome.com/docs/ai/summarizer-api: a browser that
            // reports inputQuota gets the whole transcript, in parts when it's
            // longer than that. One that doesn't gets the 4,000-character sample.
            async _summarizeParts(summarizer, transcript, run) {
                const options = { title: transcript.title, locale: transcript.language, signal: run.signal };
                const parts = await planSummaryParts(summarizer, transcript.segments, options);
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                if (!parts) {
                    return summarizer.summarize(condenseTranscript(transcript.segments, {
                        ...options,
                        maxChars: MODEL_INPUT_CHARS
                    }), { signal: run.signal });
                }
                if (parts.length === 1) return summarizer.summarize(parts[0], { signal: run.signal });
                const quota = readQuota(summarizer);
                const summaries = [];
                for (let index = 0; index < parts.length; index += 1) {
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    this._renderModal(this._title(), t('localSummaryPartProgressTpl', 'Summarizing part {current} of {total}\u2026')
                        .replace('{current}', String(index + 1))
                        .replace('{total}', String(parts.length)));
                    const part = await fitToQuota(summarizer, parts[index], quota, { signal: run.signal });
                    assertCurrentTranscriptRequest(run.videoId, run.signal);
                    const summary = String(await summarizer.summarize(part, { signal: run.signal }) || '').trim();
                    if (summary) summaries.push(summary);
                }
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                if (!summaries.length) return '';
                const joined = await fitToQuota(summarizer, summaries.join('\n\n'), quota, {
                    context: PARTS_CONTEXT,
                    signal: run.signal
                });
                assertCurrentTranscriptRequest(run.videoId, run.signal);
                return summarizer.summarize(joined, { context: PARTS_CONTEXT, signal: run.signal });
            },

            _closeModal({ restoreFocus = true } = {}) {
                const overlay = this._modal;
                this._modal = null;
                this._modalTitle = null;
                this._modalText = null;
                this._modalLines = null;
                // A run left going would come back and open the dialog again with its answer.
                this._runController?.abort();
                this._runController = null;
                if (!overlay) return;
                if (overlay.open) overlay.close();
                // Before it leaves the document, or a toast hosted inside goes with it.
                readCore().toast?.raiseActiveToasts?.();
                overlay.remove();
                if (restoreFocus && this._btn?.isConnected !== false) {
                    this._btn?.focus?.({ preventScroll: true });
                }
            },

            _renderKeyLines(lines, videoId, note = '') {
                this._renderModal(
                    t('localSummaryKeyLinesTitle', 'Key lines'),
                    note || t('localSummaryKeyLinesNote', 'No AI model could write a summary here, so Astra picked the lines that stand out in the captions. They\u2019re word for word, and the captions weren\u2019t sent anywhere.')
                );
                const list = doc.createElement('ol');
                list.className = 'ytkit-local-ai-lines';
                for (const line of lines) {
                    const item = doc.createElement('li');
                    const link = doc.createElement('a');
                    link.className = 'ytkit-local-ai-time';
                    link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${line.startSeconds}s`;
                    link.textContent = formatTimestamp(line.startSeconds);
                    link.addEventListener('click', (event) => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || getVideoId() !== videoId) return;
                        const video = doc.querySelector('#movie_player video');
                        if (!video) return;
                        event.preventDefault();
                        video.currentTime = line.startSeconds;
                    });
                    const text = doc.createElement('span');
                    text.className = 'ytkit-local-ai-line-text';
                    text.dir = 'auto';
                    text.textContent = line.text;
                    item.appendChild(link);
                    item.appendChild(text);
                    list.appendChild(item);
                }
                const card = this._modal.firstElementChild;
                card.insertBefore(list, card.lastElementChild);
                this._modalLines = list;
            },

            // A run renders several times, and each one replaces the words in the open dialog.
            _renderModal(title, body) {
                this._modalLines?.remove();
                this._modalLines = null;
                if (this._modal) {
                    this._modalTitle.textContent = title;
                    this._modalText.textContent = body;
                    return;
                }
                const overlay = doc.createElement('dialog');
                overlay.className = 'ytkit-local-ai-modal';
                overlay.setAttribute('aria-labelledby', 'ytkit-local-ai-title');
                overlay.setAttribute('aria-describedby', 'ytkit-local-ai-text');
                const inner = doc.createElement('div');
                inner.className = 'ytkit-local-ai-modal__body';
                const h = doc.createElement('h4');
                h.id = 'ytkit-local-ai-title';
                h.textContent = title;
                inner.appendChild(h);
                const pre = doc.createElement('pre');
                pre.id = 'ytkit-local-ai-text';
                pre.setAttribute('aria-live', 'polite');
                pre.textContent = body;
                inner.appendChild(pre);
                const close = doc.createElement('button');
                close.className = 'ytkit-local-ai-modal__close';
                close.type = 'button';
                close.textContent = t('commonClose', 'Close');
                close.addEventListener('click', () => this._closeModal());
                inner.appendChild(close);
                overlay.appendChild(inner);
                // A drag that began inside and ended out here lands on the dialog too.
                let pressedHere = false;
                overlay.addEventListener('pointerdown', (e) => { pressedHere = e.target === overlay; });
                overlay.addEventListener('click', (e) => { if (pressedHere && e.target === overlay) this._closeModal(); });
                // `close` is queued, so a late one mustn't shut a newer dialog.
                overlay.addEventListener('close', () => { if (this._modal === overlay) this._closeModal(); });
                // The browser closes on Escape. The page's own key handlers still don't get it.
                overlay.addEventListener('keydown', (event) => { if (event.key === 'Escape') event.stopPropagation(); });
                doc.body.appendChild(overlay);
                this._modal = overlay;
                this._modalTitle = h;
                this._modalText = pre;
                try {
                    overlay.showModal();
                    // A toast shown before the dialog is now inert outside it, Undo included.
                    readCore().toast?.raiseActiveToasts?.();
                } catch (_) {
                    // reason: the dialog still paints by its z-index if the browser refuses.
                }
                close.focus();
            },

            _scheduleAttach() {
                // The page mutates constantly while it loads, so a running timer is left alone.
                if (this._attachTimer) return;
                this._attachTimer = schedule(() => {
                    this._attachTimer = null;
                    this._attach();
                }, 400);
            },

            _attach() {
                if (!isWatchPagePath()) return;
                const rawControls = doc.querySelector('#movie_player .ytp-right-controls') || doc.querySelector('.ytp-right-controls');
                const controls = rawControls && !rawControls.closest?.('ytd-video-preview, #inline-preview-player') ? rawControls : null;
                if (!controls || controls.querySelector('.ytkit-local-ai-launcher')) return;
                this._btn = doc.createElement('button');
                this._btn.type = 'button';
                this._btn.className = 'ytp-button ytkit-player-btn ytkit-player-btn--text ytkit-local-ai-launcher';
                this._btn.textContent = this._title();
                this._btn.title = t('localSummaryButtonHint', 'Summarize this video from its captions');
                this._btn.addEventListener('click', (event) => {
                    event.stopPropagation();
                    this._summarize();
                });
                controls.insertBefore(this._btn, controls.firstChild);
            },

            init() {
                this._ensureStyles();
                this._navRule = () => {
                    this._closeModal({ restoreFocus: false });
                    this._scheduleAttach();
                };
                addNavigateRule(this.id, this._navRule);
                addMutationRule(this.id, () => {
                    if (isWatchPagePath() && !doc.querySelector('.ytkit-local-ai-launcher')) this._scheduleAttach();
                });
                this._navRule();
            },

            destroy() {
                removeNavigateRule(this.id);
                removeMutationRule(this.id);
                cancel(this._attachTimer);
                this._attachTimer = null;
                this._navRule = null;
                this._closeModal({ restoreFocus: false });
                this._btn?.remove();
                this._btn = null;
                doc.querySelectorAll('.ytkit-local-ai-modal, .ytkit-local-ai-launcher').forEach((el) => el.remove());
                this._styleElement?.remove();
                this._styleElement = null;
            }
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.localSummary = Object.freeze({
        buildPassages,
        condenseTranscript,
        createLocalSummaryFeature,
        pickKeyLines,
        planSummaryParts
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            buildPassages,
            condenseTranscript,
            createLocalSummaryFeature,
            pickKeyLines,
            planSummaryParts
        };
    }
})();
