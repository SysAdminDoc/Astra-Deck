# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P1)

- [ ] P1: Fix Auto-Dubbing original audio track detection and Shorts player selection
  Why: `isOriginalTrack()` currently matches `isDefault === true` without rejecting `isAutoDubbed === true`, and `getPlayer()` checks `#movie_player` before `#shorts-player`, leaving auto-dubbed desktop Shorts and default-dubbed videos on the AI track.
  Evidence: `extension/core/audio-track.js:69,127-135,218-222`, `r/youtube` desktop Shorts auto-dubbing reports.
  Touches: `extension/core/audio-track.js`, `extension/ytkit-main.js`, `tests/audio-track.test.js`.
  Acceptance: `isOriginalTrack()` rejects tracks where `getLanguageInfo().isAutoDubbed === true` and prioritizes explicit original markers (`isOriginal`, `.4` track id, original label) ahead of `isDefault`; on `/shorts/` routes `getPlayer()` targets the active `#shorts-player` before `#movie_player`; unit tests cover auto-dubbed default tracks and Shorts routing.
  Complexity: S

- [ ] P1: Detect cross-device divergence and 3-way merge settings and blocklists in `settings-sync.js`
  Why: `syncNowInternal()` ignores `SYNC_LAST_META_KEY` when pushing and `applyRemotePayload()` replaces non-truncated blocklists wholesale, silently overwriting edits made on another device before pulling.
  Evidence: `extension/core/settings-sync.js:762-780,823-869`, contrasted with `v4.113.0` local 3-way merge in `extension/core/storage-manager.js`.
  Touches: `extension/core/settings-sync.js`, `tests/settings-sync.test.js`.
  Acceptance: `settings-sync.js` persists a bounded base snapshot for the last synced revision, detects when `remoteMeta` diverged from `SYNC_LAST_META_KEY`, performs a field-level 3-way merge for settings and set-based 3-way merge for blocklists before pushing, and passes concurrent two-device conflict tests without losing either device's edits.
  Complexity: M

- [ ] P1: Sync `docs/privacy-policy.md` and `docs/architecture.md` with `v4.113.0` origins and enforce origin-disclosure parity
  Why: `docs/privacy-policy.md` omits `apiv1.filmot.com` and `sponsorblock.kavin.rocks` declared in `extension/core/data-flow.js`, and `docs/architecture.md` still lists stale feature-module counts (`6 modules, 21 ids`) while omitting `core/selector-packs.bundle.js` and lazy settings-panel loading.
  Evidence: `docs/privacy-policy.md:57-83`, `extension/core/data-flow.js:166-173,245-253`, `docs/architecture.md:132`, Chrome Web Store Limited Use policy, Firefox built-in data consent docs.
  Touches: `docs/privacy-policy.md`, `docs/architecture.md`, `tests/semantic-doc-claims.test.js`.
  Acceptance: `docs/privacy-policy.md` discloses `apiv1.filmot.com` and `sponsorblock.kavin.rocks` with `Last updated` bumped, `docs/architecture.md` reflects the current bundle and lazy-loader graph, and `tests/semantic-doc-claims.test.js` fails if any fixed origin in `ORIGIN_CATALOGUE` is absent from `docs/privacy-policy.md`.
  Complexity: S

### Next (P2)

- [ ] P2 Earn back the startup debt. `scripts/startup-performance-baseline.json` carries 15 ms of `acceptedRegression` on first feature paint, because the core loader and feature module stages grew from 53 and 6 ms to about 78 and 15 ms as modules went from 9 to 32. v4.113.0 took the first bite: the settings panel (about 300 KB) loads on first open and the 33 selector packs load as one file. Two steps remain. First, bench 7f69780d against v4.113.0 in one sitting on an idle machine (no emulators or Gradle daemons; loaded runs here swung 225 to 1077 ms per sample) and lower the debt by what that shows. Second, skip more feature modules whose features a default profile leaves off. `FEATURE_SETTINGS` in `scripts/generate-runtime-bootstrap.js` can only list modules with an inline fallback in ytkit.js, because the monolith builds its feature array at load. Every other module needs an off-to-on path that calls `YTKitCore.ensureFeatureModule()` and swaps in the real feature before init, the same way the settings panel loads. Then take the debt to zero and delete it. (2026-12-21 research note: top lazy-load candidates are `features/download-ui/index.js` at ~255 KB, still loaded eagerly inside `FOUNDATION_MODULES` in `extension/runtime-core-loader.mjs:70`, and the five default-off `features/sticky-video*` modules at ~233 KB combined.)

- [ ] P2: Add `https://api.sponsor.ajay.app` to the SponsorBlock and DeArrow origin allowlist and failover chain
  Why: `sponsor.ajay.app` periodically encounters Cloudflare rate limits or 503s for third-party clients, while `api.sponsor.ajay.app` provides the official direct API route alongside `sponsorblock.kavin.rocks`.
  Evidence: `extension/core/data-flow.js:44-59`, `extension/features/sponsorblock/index.js:10-13`, SponsorBlock API documentation and mirror reports.
  Touches: `extension/core/data-flow.js`, `extension/features/sponsorblock/index.js`, `extension/manifest.json`, `docs/privacy-policy.md`, `tests/features/sponsorblock.test.js`, `tests/capability-matrix.test.js`.
  Acceptance: `SPONSORBLOCK_ALLOWED_ORIGINS` and runtime-optional host grants include `https://api.sponsor.ajay.app`, failover tries configured primary then allowed fallbacks without opening arbitrary origins, and `npm run check && npm test` passes.
  Complexity: S

- [ ] P2: Refresh Innertube caption fallback clients and surface PO-token diagnostics in `transcript-service.js`
  Why: Hardcoded `2.20260401.00.00` web fallback and older mobile client versions (`ANDROID 20.10.38`, `IOS 20.10.4`, `ANDROID_VR 1.60.19`) risk HTTP 403 or empty caption responses under YouTube's expanding SABR and PO-token enforcement.
  Evidence: `extension/core/transcript-service.js:31,37-56`, `yt-dlp` PO-Token Guide, FreeTube `v0.26.1 Beta` release notes.
  Touches: `extension/core/transcript-service.js`, `extension/core/failure-copy.js`, `tests/core-transcript-service.test.js`.
  Acceptance: Fallback client versions are updated to current verified versions, repeated mobile 403/empty responses short-circuit rapidly to `_openRenderedTranscript` (`PAmodern_transcript_view`), structured diagnostic codes distinguish PO-token/caption-blocked failures from missing captions, and unit tests verify the fast-fallback path.
  Complexity: M

- [ ] P2: Surface Chrome Built-in AI model download progress via `create({ monitor })` in `local-ai.js`
  Why: First-time use of Chrome's on-device `Summarizer`, `Translator`, or `LanguageModel` APIs triggers a multi-GB Gemini Nano download with no progress indicator in Astra's current wrapper.
  Evidence: `extension/core/local-ai.js:67-73`, Chrome Built-in AI Summarizer API documentation (`downloadprogress` event).
  Touches: `extension/core/local-ai.js`, `extension/ytkit.js`, `tests/local-ai.test.js`.
  Acceptance: `localAi.create()` supports an `onDownloadProgress` callback wired through `options.monitor` (`downloadprogress` listener), summary and transcript-Q&A panels render percentage progress in an accessible live region while downloading, and unit tests verify progress callbacks and fallback when `total` is 0 or absent.
  Complexity: S

- [ ] P2: Replace the remaining 15 English-only `aria-label` selectors in `localized-selector-baseline.json`
  Why: Video Hider filters, Subscription Groups filters, and Watch controls break on non-English YouTube interfaces whenever they depend on English `aria-label` substrings, and two `"members only"` entries are already obsolete after `v4.113.0` badge-style matching.
  Evidence: `scripts/localized-selector-baseline.json:4-18`.
  Touches: `extension/ytkit.js`, `extension/features/video-hider/index.js`, `extension/features/subscription-groups/index.js`, `scripts/localized-selector-baseline.json`, `tests/selector-localization.test.js`, `tests/features/video-hider.test.js`.
  Acceptance: All 15 entries are replaced with structural selectors, icon/badge attributes, or model data (removing obsolete `"members only"` selectors), `scripts/localized-selector-baseline.json` drops to `0` findings, and unit tests pass on non-English DOM fixtures.
  Complexity: M

- [ ] P2: Add Stop Shorts Looping and Hide Shorts Shop/Product Stickers toggles
  Why: Users who watch Shorts without hiding all of them face looping playback and overlaid commerce stickers, two high-demand 2026 YouTube Shorts controls shipped by competitors.
  Evidence: `insin/control-panel-for-youtube` `v1.40.0` (`2026-12-16`), `YouTube-Enhancer/extension#1471`, `extension/default-settings.json:175-176` (neither setting exists in `v4.113.0` as of `2026-12-21`).
  Touches: `extension/core/settings-schema.js`, `extension/default-settings.json`, `extension/core/selector-packs/`, new peeled feature module under `extension/features/`, `extension/_locales/*/messages.json`, `tests/features/shorts-controls.test.js`.
  Acceptance: Two opt-in (`false` by default) settings pause a Short at its final frame when enabled (without breaking manual replay or `shortsAutoAdvance`) and hide Shorts Shop stickers and product cards via capture-backed selectors; both ship in a peeled module with full locale strings and unit tests.
  Complexity: S

- [ ] P2: Add CSS-only toggles to hide recommendation "New" badges and desktop Shorts Ambient Mode variant
  Why: Provides low-risk distraction controls validated by competitor trackers and `2026-12` YouTube DOM updates without runtime observer overhead when disabled.
  Evidence: `YouTube-Enhancer/extension#1462` (strip "New" badges on watch recommendations), `insin/control-panel-for-youtube` `v1.40.0` (`2026-12-16`, new desktop Shorts Ambient Mode variant), `extension/default-settings.json:16,295` (absent in `v4.113.0` as of `2026-12-21`).
  Touches: `extension/core/settings-schema.js`, `extension/default-settings.json`, `extension/features/wave-8-css/index.js`, `extension/_locales/*/messages.json`, `tests/features/wave-8-css.test.js`.
  Acceptance: An opt-in (`false` by default) toggle hides recommendation "New" badges using locale-independent selectors, `noAmbientMode` covers YouTube's desktop Shorts Ambient Mode variant, `npm run check:settings && npm run i18n:coverage:gate && npm test` passes, and zero startup work runs when off.
  Complexity: S

- [ ] P2: Accept Unicode `@handles` in `feed-prefilter.js` lockup channel tags and blocklist normalization
  Why: `LOCKUP_CHANNEL` and `normalizeChannelId()` in `extension/core/feed-prefilter.js` still restrict handles to `[A-Za-z0-9._-]`, so watch-sidebar lockup tags and prefilter handle matching drop non-ASCII channel handles.
  Evidence: `extension/core/feed-prefilter.js:86,252,262` (discovered while fixing `extension/core/original-titles.js` on `2026-12-21`).
  Touches: `extension/core/feed-prefilter.js`, `tests/feed-prefilter.test.js`, `tests/lockup-channel-tags.test.js`.
  Acceptance: `normalizeChannelId()`, `describeLockupChannels()`, and `parseLockupChannels()` accept percent-encoded and NFC Unicode `@handles` (rejecting `;` and control/whitespace characters), and unit tests cover non-ASCII lockup tags and prefilter blocklist matches.
  Complexity: S

### Later (P3)

- [ ] P3: Continue peeling `ytkit.js` inline-only features (278 remaining) and split `extension/popup.js` (375 KB) and `tests/hardening.test.js` (742 KB)
  Why: Reduces monolith coupling, unblocks additional lazy feature loading, keeps `YTKit-app.user.js` safely below Greasy Fork's 2 MiB per-record limit, and makes popup UI and hardening tests maintainable.
  Evidence: `scripts/monolith-peel-baseline.json:5`, `scripts/check-userscript-size.js:4-7`, Greasy Fork code rules.
  Touches: `extension/ytkit.js`, `extension/features/*/index.js`, `extension/popup.js`, `tests/hardening.test.js`, `scripts/monolith-peel-baseline.json`.
  Acceptance: At least one high-size feature cluster per wave moves into peeled modules with `scripts/monolith-peel-baseline.json` ratcheted downward, `popup.js` panels extract into cohesive sub-modules, and `tests/hardening.test.js` splits by security/invariant domain with unchanged test coverage floors.
  Complexity: L

- [ ] P3: Localize the 581 legacy UI strings remaining in `extension/ytkit.js`
  Why: Eliminates untranslated English labels inside legacy monolith panels across the 10 non-English locales now that placeholder-baseline errors are at zero.
  Evidence: `scripts/i18n-ui-copy-baseline.json:4-6`, `docs/architecture.md:12`.
  Touches: `extension/ytkit.js`, `extension/_locales/*/messages.json`, `scripts/i18n-ui-copy-baseline.json`.
  Acceptance: Legacy UI literals are migrated to `t()` keys in batches with translations in all 11 locale files, ratcheting `scripts/i18n-ui-copy-baseline.json` count down toward `0` while keeping `npm run i18n:coverage:gate && npm run i18n:copy:gate` green.
  Complexity: L

- [ ] P3: Reclaim jsDelivr tracked-tree headroom by pruning or archiving legacy `archive/` scripts (7.40 MB)
  Why: Keeps tracked repository size safely under the 45 MB budget required for jsDelivr's 50 MB package ceiling on userscript `@require` installs.
  Evidence: `tests/userscript-cdn-package-size.test.js:3-19`, `archive/` directory holding superseded `v0.1` to `v2.1` scripts already preserved in Git history.
  Touches: `archive/`, `tests/userscript-cdn-package-size.test.js`.
  Acceptance: Legacy `v0.1` to `v2.1` scripts in `archive/` are removed from the tracked working tree (referencing their final Git commit in docs if needed), freeing ~7.4 MB of tracked-tree headroom with `npm test` passing.
  Complexity: S

- [ ] P3: Upgrade ESLint to `^10.17.0` and enable `no-undef` and `no-unused-vars` on peeled `core/` and `features/` modules
  Why: Catches undeclared-identifier typos, dead variables, and `__proto__` destructuring hazards (`no-proto` in ESLint `10.17.0`) in modern modular code without tripping over legacy monolith globals.
  Evidence: `eslint.config.js:95-97`, `package.json:126`, ESLint `v10.15.0` through `v10.17.0` release notes.
  Touches: `package.json`, `package-lock.json`, `eslint.config.js`, `extension/core/*.js`, `extension/features/**/*.js`.
  Acceptance: `eslint` upgrades to `^10.17.0`, `no-undef`, `no-unused-vars`, and `no-proto` run cleanly with zero errors across `extension/core/*.js` and `extension/features/**/*.js`, and `npm run lint` passes.
  Complexity: M

- [ ] P3: Support ordered multi-language fallback lists in `autoSubtitles`
  Why: Multilingual viewers currently must pick a single `autoSubtitleLang` value instead of an ordered preference list (for example `ja, en`) before falling back to auto-generated captions.
  Evidence: `extension/default-settings.json:260-261`, `YouTube-Enhancer/extension#1526` and `#1527`.
  Touches: `extension/core/settings-schema.js`, `extension/default-settings.json`, `extension/features/subtitles/index.js`, `extension/core/transcript-service.js`, `tests/features/subtitles.test.js`.
  Acceptance: `autoSubtitleLang` accepts a comma-separated ordered list of BCP-47 tags (preserving single-tag compatibility), selects the first available manual track in preference order before auto-generated tracks, and passes unit tests covering single-tag migration and multi-language fallback.
  Complexity: S

