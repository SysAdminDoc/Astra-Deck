# Astra Deck, Architecture Map

This document orients a new contributor to the moving parts. It describes the v4.131.0 tree and does not prescribe the next direction. Product-version sources (`package.json`, `package-lock.json`, `extension/manifest.json`, `extension/ytkit.js`, `YTKit.user.js` and its three library records) currently agree at v4.131.0. For what comes next, see [ROADMAP.md](../ROADMAP.md) for the active backlog and [RESEARCH.md](../RESEARCH.md) for the supporting research. Legacy v5/v6 labels in older docs are internal planning-track names, not shipped release versions.

<!-- BEGIN GENERATED PROJECT FACTS -->
### Source-derived project facts

| Fact | Current source value |
| --- | --- |
| Release | `v4.131.0` |
| Runtime floors | Node `>=24`; Chrome 120+ / equivalent Chromium release; Firefox 153+ |
| Extension locales | `11`: `ar`, `de`, `en`, `es`, `fr`, `it`, `ja`, `ko`, `pt_BR`, `ru`, `zh_CN` |
| Settings schema | `582` entries across `18` categories |
| Runtime graph | `159` modules, including `64` peeled feature modules and `375` declared feature IDs |
| Selector surfaces | `35` shipped surfaces from `33` selector packs (`2` aliases) |
| Build profiles | `store-safe`, `chromium-store`, `github-full`; github-full adds 7 full-only origins |
| Themes | `7` named color themes plus `oledTheme`, `denseMode`, `tokenThemeBridge` controls |
| Compatibility modes | Desktop YouTube extension; YouTube Music excluded; bounded /embed/:id player mode; mobile browsers and YouTube Studio; userscript follows the host desktop browser |
<!-- END GENERATED PROJECT FACTS -->

## The moving parts

1. **MV3 extension**, Chrome / Edge / Brave / Firefox 153+, lives in `extension/`.
2. **Userscript**, `YTKit.user.js` at the repo root, Tampermonkey / Violentmonkey targets. It runs the extension's own files. `sync-userscript.js` registers every file the manifest and the service worker load in three `@require` libraries (`YTKit-core`, `YTKit-features`, `YTKit-app`, pinned to the release tag), and `YTKit.user.js` is the host from `userscript/host.js`: it builds a `chrome.*` adapter on the manager's `GM_*` grants, runs the background worker in the same sandbox, injects the MAIN-world bundle with `GM_addElement`, and loads the ISOLATED files in manifest order. `scripts/check-userscript-drift.js` fails when a file the extension runs doesn't ship, and `scripts/check-userscript-symbols.js` fails when shipped code calls an extension API the adapter doesn't provide.
3. **Astra Downloader**, a separate product in its own repository (https://github.com/SysAdminDoc/AstraDownloader). Flask + PyQt6 + yt-dlp + ffmpeg, packaged as `AstraDownloader.exe`. It is not built, tested, or released from this repository; only the HTTP contract below crosses the boundary.
4. **Toolbar popup**, `extension/popup.html` + `popup.js` + `popup.css`, one of three surfaces that manage settings, alongside the in-page settings panel (`extension/features/settings-panel/index.js`) and the side panel (`extension/sidepanel.html`). The standalone options page was retired in v3.19.0; the popup is the only one that is always reachable, since the other two need a YouTube tab. Settings have addresses across that split: the panel accepts a key on the fragment (`#ytkit-setting=<key>`) and on the `YTKIT_OPEN_PANEL` message, so the popup's surface chip lands on the row rather than on whatever category was last shown. The key is shape checked on both sides and matched against the card's `data-setting-key`, never interpolated into a selector.

These pieces communicate exclusively through three trust boundaries:

- **Content script ↔ background service worker**, `chrome.runtime.sendMessage`. The worker handles 28 typed messages, all behind a `sender.id === runtime.id` check: `DOWNLOAD_FILE`, `EXT_COOKIE_LIST`, `EXT_FETCH`, `GET_SW_LIFECYCLE`, `NATIVE_MSG_GET_TOKEN`, `OPEN_URL`, `YTKIT_AI_CREDENTIAL_DELETE`, `YTKIT_AI_CREDENTIAL_SET`, `YTKIT_AI_CREDENTIAL_STATUS`, `YTKIT_AI_PROVIDER_READY`, `YTKIT_AI_SUMMARY_REQUEST`, `YTKIT_COBALT_REQUEST`, `YTKIT_COOKIE_HANDOFF`, `YTKIT_DOWNLOAD_CHOICES_GRANT`, `YTKIT_FETCH_FEATURE_DISABLE_FEED`, `YTKIT_FETCH_SELECTOR_ASSET`, `YTKIT_FILMOT_LOOKUP`, `YTKIT_GET_LOCALE_MESSAGES`, `YTKIT_MUTATE_SETTING`, `YTKIT_MUTATE_SETTINGS`, `YTKIT_OPEN_KEY_FORM`, `YTKIT_REPLACE_SETTINGS`, `YTKIT_REQUEST_OPTIONAL_HOSTS`, `YTKIT_SYNC_STATUS`, `YTKIT_SYNC_UNDO`, `YTKIT_ZERO_AD_PAUSE_SESSION`, `YTKIT_ZERO_AD_RESUME_SESSION`, `YTKIT_ZERO_AD_STATUS`. `npm run check` fails if this list drifts from `extension/background.js`. Messages travelling the other way (`chrome.tabs.sendMessage` to a content script, e.g. `YTKIT_GET_SELECTOR_HEALTH`, `YTKIT_OPEN_PANEL`, `YTKIT_SETTING_CHANGED`, `YTKIT_SETTINGS_REPLACED`) are listed further down; they were previously mixed into this list, which made the worker's real surface look four names smaller than it is.
- **Extension ↔ Astra Downloader**, HTTP on `127.0.0.1:9751` (with five fallback ports 9761/9771/9781/9791/9851), bearer-token authenticated via `X-Auth-Token`, DNS-rebinding-defended via a Host header allowlist.
- **Extension ↔ YouTube DOM**, selector packs in `extension/core/selector-packs/` (source-derived surface and alias counts below, capture-provenanced from `mhtml/*.mhtml`).

## End-to-end data flow

### Page load on a YouTube watch page

```
document_start
    early.css                Anti-FOUC CSS (scoped to body classes)
    ytkit-main.js            MAIN-world bridge, patches canPlayType for
                             codec/format filtering. Sole MAIN-world reach
                             into ytcfg / ytInitialPlayerResponse.

document_idle (ISOLATED world)
    core/*.js                Shared utilities, env, storage, styles,
                             registry, selector-packs.bundle.js (generated
                             from 33 selector-packs/* files), settings-schema,
                             feature-lifecycle, policy-profile, data-flow,
                             selector-health, toast, lifecycle-route-bridge.
    features/*/index.js      Peeled feature modules (37 modules;
                             features/settings-panel/index.js loads lazily on
                             first open via YTKitCore.ensureFeatureModule()).
    ytkit.js                 Runtime composition, feature registry,
                             descriptor stubs, init/destroy lifecycle,
                             conflict map, and downloader integration.

background.js (MV3 service worker)
    Fetch proxy              EXT_FETCH messages with origin allowlist.
    Download bridge          DOWNLOAD_FILE → chrome.downloads.download.
    Reveal pruner            chrome.downloads.onChanged / onErased, surfaces "Show in folder" exactly when
                             state=complete, mirrors pending ids into
                             chrome.storage.session for SW-restart survival.

Toolbar popup (on demand)
    popup.html               Hero card + storage stats + data-flow panel
                             + selector-health dashboard + quick toggles
                             + schema overview (all source-derived schema keys editable).
    Bundles                  18 core modules, listed in popup.html
                             Communicates with content scripts via
                             chrome.tabs.sendMessage.
```

### A download request

```
User: right-click video → "Download" in YTKit Downloads context menu.
ytkit.js: ytKitDownload(url, audioOnly) →
  MediaDLManager.check()  ─── HTTP GET http://127.0.0.1:9751/health (X-MDL-Client: MediaDL)
                              Validates {service, api, token} response shape.
                              Caches result for 30s. Falls back through 5 ports.
  native cookie proof       registered API v2 host → random 20s one-use grant
                              bound to top-level YouTube tab/document → exact
                              `.youtube.com` four-name cookie filter.
  POST /download                 with X-Auth-Token bearer + {url, audio_only,
                              fmt, quality, output_dir, cookies}.
astra_downloader.py:
  Flask before_request           Host header allowlist (DNS-rebinding defense)
  /download handler              Rate-limit (30/min sliding window) →
                              path-confined output_dir → cookie jar at
                              .cookies.{dl_id}.txt (mode 0o600) →
                              DownloadManager.start_download.
  DownloadManager.start_download   spawn threading.Thread(_run_download).
  _run_download (thread)         build yt-dlp argv with format + quality +
                              JavaScript runtime + ffmpeg
                              location → subprocess.Popen → parse
                              MDLP_JSON / MDLP / [download] progress lines
                              from stdout → mark complete or failed →
                              cleanup cookie jar → write history entry.
ytkit.js (polling): GET /status/{dl_id} every 1s while progress<100.
ytkit.js: showDownloadProgress panel, pill with bar, speed, ETA.
```

### A selector miss

```
ytkit.js feature attempts findSurfaceElement('feedCard', root):
  → core/selectors.js + core/selector-packs/feedCard.js
  → returns null (selector pack stable[] + fallback[] all missed)
  → increments core/selectors.js missCount for that surface
  → bounded diagnostic ring buffer (core/diagnostic-log.js)
User opens the popup:
  → renderSelectorHealthDashboard() → chrome.tabs.sendMessage(YTKIT_GET_SELECTOR_HEALTH)
  → ytkit.js content-script handler reads getSelectorHealthSnapshot()
  → problem surfaces render in the popup from `summarizeSelectorHealth`
    (`rankSelectorProblems` is exported for report tooling, not this path)
  → user clicks "Copy report" (v4.47.0)
  → copySelectorHealthReport() runs the same round-trip + bundles
     productVersion + browserUA + activeTab + ctx counts via the
     bundled core/selector-health.js formatSelectorCopyReport(),
     then navigator.clipboard.writeText().
```

## Where things live

| Concern | Lives in | Why |
|---------|----------|-----|
| Feature settings (default values) | `extension/core/settings-schema.js` + `extension/default-settings.json` (mirror, parity-gated by `scripts/check-settings.js`) | Single source of truth for the generated schema count + metadata |
| Feature definitions | `extension/ytkit.js` `features` array (generated feature-ID count below) | Each has `{id, name, description, group, icon, init, destroy, pages?, dependsOn?}` |
| Peeled feature modules | `extension/features/*/index.js` (generated feature-module count above) | Feature runtimes and pure CSS helpers peeled out of `ytkit.js`; `features/settings-panel/index.js` loads lazily on first open through `YTKitCore.ensureFeatureModule()`. |
| MAIN-world bridge | `extension/ytkit-main.js` | `canPlayType` patching for codec/format filtering; the only MAIN-world reach. Talks to ISOLATED via `data-ytkit-codec` attribute. |
| Background service worker | `extension/background.js` + `extension/core/cookie-handoff.js` | Cross-origin fetch proxy (SSRF-defended allowlist); chrome.downloads bridge; native-proofed, one-use, tab/document-bound minimum-cookie handoff; explicit error on unknown message type. |
| Toolbar popup UI | `extension/popup.html` + `popup.js` + `popup.css` | Hero card, storage stats, data-flow panel, selector-health dashboard + Copy report button, quick toggles, and schema overview editing. |
| Selector resolution | `extension/core/selectors.js` + `extension/core/selector-packs/*.js` (bundled as `extension/core/selector-packs.bundle.js`) | Generated surface and alias counts above; each entry has `stable[]` + `fallback[]` + `captureEvidence[]` + `lastVerified` + `highChurn` flag. |
| Lifecycle contract | `extension/core/feature-lifecycle.js` | `createLifecycle()` + `defineFeature` + `start` + `apply` + `destroy` + AbortController + monotonic route token. Singleton via `getLifecycle()`. |
| Policy profile (store-safe vs github-full) | `extension/core/policy-profile.js` | `createPolicyProfile()` resolves the effective profile, partitions schema entries, scrubs api-key-shaped values for export. |
| Predicate sandbox (BlockTube-DSL parity) | `extension/core/predicate-sandbox.js` | Option-C AST evaluator, no eval / Function / with / arbitrary method calls. ReDoS-guarded. |
| Transcript resolution | `extension/core/transcript-service.js` | 5-method failover: page player response → Innertube → watch HTML → caption regex → DOM panel scrape. |
| Storage layer | `extension/core/storage.js` (write debounce + beforeunload auto-flush) + `extension/core/storage-manager.js` (LRU caches for resumePlayback, perChannelSpeed, deArrowCache, etc.) | Sits on `chrome.storage.local`. Popup writes directly via `chrome.storage.local.set` (synchronous IPC); content script uses the debounced layer. |
| Diagnostic log | `extension/core/diagnostic-log.js` | Bounded ring buffer (500 entries). Hooks console.error + window.onerror for ytkit-tagged messages. Saves itself a couple of seconds after an entry (at most ten seconds, six writes a minute), pauses five minutes after a failed save, and never saves from a private window. `window.__ytkitDiagnostics.download()` exports JSON. |
| Runtime flags (internal) | `extension/core/runtime-flags.js` | Typed accessors for the three internal coordination primitives: `__ytkit_videoPopped` (popOutPlayer ↔ pipButton ↔ fullscreenOnDoubleClick), `__ytkit_cpu_tamer` (CPU Tamer re-entry guard), `__ytkit_debug` (Debug Mode marker). Storage stays on `window.__ytkit_*` for back-compat; the module owns the canonical read/write contract. `tests/hardening.test.js#NF12` pins that ytkit.js never writes the primitives directly. |
| Build pipeline | `build-extension.js` + `sync-userscript.js` + `scripts/manifest-patch.js` | Emits Chrome ZIP + CRX3, Firefox ZIP + XPI, userscript copy. Release CRX3 signing requires `ASTRA_CRX_KEY_PATH` / the default local key store outside the repo; validation builds use ephemeral CRX signing without retaining key material. The XPI is a renamed ZIP and is **not** signed, there is no AMO signing step in the build, so it installs permanently only on Firefox Developer Edition / Nightly / ESR with `xpinstall.signatures.required=false`, and temporarily anywhere via `about:debugging`. Firefox manifest auto-patched. |
| Astra Downloader companion | Separate repository: https://github.com/SysAdminDoc/AstraDownloader | Flask API + PyQt6 GUI + yt-dlp + ffmpeg. Single-file PyInstaller .exe at `%LOCALAPPDATA%\AstraDownloader\`. Reached only over the loopback HTTP contract. |
| Test suites | `tests/*.test.js` + `tests/features/*.test.js` (5057 JS tests, `node --test`) | Hardening regressions, parity gates, selector regression, settings migration round-trip. The companion's Python suite runs in its own repository. |
| Local release gates | `package.json` scripts + `build-extension.js` + release scripts | `npm test` -> `npm run check` -> `ASTRA_CRX_KEY_MODE=ephemeral node build-extension.js --bump patch --with-userscript` for validation artifacts -> optional maintainer-key rebuild for public CRX artifacts -> `npm sbom`, `npm run release:manifest`, and `npm run release:readiness`. GitHub Actions workflows are intentionally absent; public release publication stays maintainer-local per [signing-keys.md](signing-keys.md). |

## How the page loads and stays alive

- **Small start.** YouTube pages get only the bootstrap (`runtime-bootstrap.js`, under 150 KB). `runtime-core-loader.mjs` loads the module graph after the bootstrap turn, through a per-session dynamic URL.
- **Settings gate.** A deferred feature module is skipped only when every feature it owns is switched off. Route gating is deliberately absent. A module is never held back because of the page you're on, since an in-page navigation would then have to fetch it mid-flight. Inline fallbacks keep startup and the userscript the same.
- **In-page navigation.** The core listens for `navigatesuccess` where the browser has the Navigation API and `yt-navigate-finish` where it doesn't, plus `yt-page-data-updated` and `popstate`.
- **Start order.** Critical features start synchronously, normal ones in `requestAnimationFrame`, lazy ones in `requestIdleCallback`.
- **Crash recovery.** A feature that crashes three times is switched off with a console warning.
- **Conflicts.** Conflicting pairs are enforced when a setting is switched and again at startup.
- **Safe mode.** `?ytkit=safe` on any YouTube address loads with every feature off.

## Trust boundaries (and what each is allowed to touch)

1. **MAIN world** (`ytkit-main.js`), sees page globals (`movie_player`, `ytcfg`, `ytInitialPlayerResponse`). Cannot use `chrome.*` APIs. Communicates with ISOLATED via DOM attributes (`data-ytkit-codec`) and CustomEvent.
2. **ISOLATED world** (`ytkit.js` + `core/*.js` + `features/*/index.js`), sees `chrome.*` APIs. Cannot reach page globals directly (uses regex scrape + Innertube fallback). DOM manipulation only via TrustedTypes wrappers in `core/trusted-html.js`.
3. **Service worker** (`background.js`), does the cross-origin fetches the content script can't (due to YouTube's strict CSP). EXT_FETCH origin allowlist; request credentials only for YouTube-family + 127.0.0.1 origins; Authorization only to OpenAI/Anthropic/Ollama/127.0.0.1 origins. Authenticated-download cookies use a separate one-use capability after exact native API proof and are reduced to the versioned four-name `.youtube.com` contract before crossing the message boundary.
4. **Popup**, `chrome.storage.local` direct read/write; communicates with content scripts via `chrome.tabs.sendMessage`; never fetches external origins (SponsorBlock / AI / etc. all route through background proxy). Bundles `core/settings-schema.js`, `core/policy-profile.js`, `core/data-flow.js`, `core/selector-health.js`.
5. **Astra Downloader**, `127.0.0.1` loopback only (literal IP, not `localhost`, DNS rebinding defense). Bearer-token auth (X-Auth-Token). Path-confined output directories (allowlist via DownloadPath / AudioDownloadPath / ExtraOutputRoots). Cookie jar files are per-download, mode 0o600, deleted on download exit. Request body ≤1 MB; response body ≤10 MB.

### Rules the code enforces

- The ad rules use static MV3 `declarativeNetRequest`. They apply only to requests YouTube starts, to known ad endpoints, and they never read a request's contents.
- When YouTube shows its ad blocker notice, Astra reports what it saw and leaves the dialog alone. Pausing Astra's own rules takes a click, shows a 15 minute deadline, and a browser alarm restores them even after the page closes.
- `EXT_FETCH` answers only listed origins and blocks private networks. It strips `Cookie` and `Set-Cookie` from every request, caps a response at 10 MB and a request at 60 seconds, and accepts only `http` and `https` addresses.
- Quick Links refuses `javascript:`, `data:` and `vbscript:` addresses and takes only YouTube's own pages.
- Extension pages run with `script-src 'self'; object-src 'self'` and a `connect-src` list. GitHub-full also needs `https://*` there, because the list can't know a host you'll type in later. The browser still asks for each host separately.
- A Video Hider filter list you subscribe to (GitHub-full only) is fetched anonymously, capped at 1 MiB and read as data. Unknown fields and malformed files are rejected and code in it is thrown away. The last good copy stays in use, with its SHA-256 and age shown in the popup, and you can have it pause when a refresh fails or the copy is more than seven days old.
- The known-breakage feed can name a shipped feature, an issue and a version range. It can't switch anything on, change a setting, or carry text, code or links.
- Updates to yt-dlp and Astra Downloader from the popup keep one checked earlier copy and go back to it when the new one fails its check.

## Conventions a contributor should know

1. **No keyboard shortcuts.** The entire `commands` manifest block was retired in v4.5.3. Competitor shortcut features become visible buttons, wheel gestures, pointer modifiers, command-palette actions, or context menu items.
2. **No confirmation dialogs.** Destructive actions either apply immediately when reversible, or use undo toasts / soft-delete staging (see Reset → Undo Reset). The Reset and Import undo points are durable: the payload lives in extension IndexedDB and the pointer in `storage.local`, bounded by a 7-day retention window, so the undo is still offered after a browser restart.
3. **Dark by default, with a real light lane.** The named `colorTheme` palettes are all dark and `oledTheme` deepens them, but every injected surface also carries an `html:not([dark])` lane for YouTube's light theme. Two gates enforce it: `scripts/check-light-theme-lane.js` fails a surface that paints text with no light rule, and `scripts/probe-light-surfaces.js` renders the real stylesheets in Chromium and measures the composited contrast in both themes. popup.css and ytkit.js style injectors must honour `prefers-reduced-motion: reduce` (popup.css ships a universal `* { animation: none; transition: none; }` guard).
4. **Every feature has `init()` + `destroy()`.** `destroy()` must fully remove DOM, observers, listeners, timers, pending async work, body/html classes, injected styles, and storage listeners.
5. **TrustedTypes-safe DOM injection.** All `innerHTML`-shaped writes go through `core/trusted-html.js#setTrustedHTML` or DOM API construction. `el.innerHTML = ''` is also forbidden, use `el.textContent = ''`.
6. **Selector preference.** Stable selectors only: custom elements, IDs, roles, `aria-*`, `href`, structural CSS. Obfuscated / generated classes are `fallback[]` only. New feature code calls `findSurfaceElement(surface, root)`, never raw document-wide selectors.
7. **Catch blocks need `// reason:`.** Every empty `catch (_) {}` body must explain itself with a `// reason:` comment OR contain at least one executable statement (logger, return, anything). Enforced by `scripts/eslint-rules/require-catch-reason.js`.
8. **Schema parity.** Adding a new setting requires touching BOTH `core/settings-schema.js` (the truth) AND `default-settings.json` (the mirror). `scripts/check-settings.js` enforces parity on every `npm run check`. Tests in `tests/settings-migration-roundtrip.test.js` enforce that prior-schema-version exports round-trip cleanly into the current schema.
9. **The settings panel is painted by `extension/core/settings-visual-system.js`, but it is not styled there alone.** The visual system is the SSOT *for the surfaces it covers*: it prefixes every selector with `#ytkit-settings-panel`, marks every declaration `!important`, and wins on those. It covers backgrounds, borders, shadows, and accent surfaces. It does **not** cover most of the panel's structure. Older panel stylesheets still do: a base layer of two sheets that `buildSettingsPanelSheets()` in `extension/features/settings-panel/index.js` returns (it loads with the panel, and `ytkit.js`'s `injectPanelStyles()` appends both once with its z-index table), and a large "command center v2" correction layer that sits inside the eager stylesheet in `ytkit.js` beginning with `.ytkit-pm-overlay`. `npm run probe:panel-colors --legacy-audit` measures exactly how live they are: **199 rules carrying 1,488 declarations across 3 legacy sheets set properties the visual system sets on no element they match** (measured 2026-12-18). Those declarations are the panel's typography, spacing, flex layout, badges, search states, nav metadata and feature-card structure. Deleting the legacy sheets without porting them would strip all of it. An earlier revision of this section said editing them "changes nothing you can see"; that is true only of background and border painting on the surfaces the visual system already claims, and it is why a roadmap item once proposed deleting them outright. Cascade order is also not source order: `injectPanelStyles()` is lazy, it runs on first panel build, so the base layer is appended *after* the eager sheet that holds the correction layer. Do not reason about panel CSS by reading it. Run `npm run probe:panel-colors`, which opens the real panel headless and reports the computed value of each surface plus the sheet that supplied it; add `--inventory` to identify each sheet, `--legacy-audit` to list what a deletion would have to port.
10. **Version drift.** `scripts/check-versions.js` enforces that every product version source (`package.json`, `package-lock.json`, `extension/manifest.json`, `extension/ytkit.js#YTKIT_VERSION`, the `@version` and `@name` of `YTKit.user.js`, and the `@version` of its three libraries) carries the same version, and that the `@require` URLs point at that version's tag. Bumping is one command: `node build-extension.js --bump patch|minor|major`.

## How to add a CSS-only feature (worked example)

The cheapest feature to add is a CSS-only one, no JS observers, just a `<style>` element scoped to a body class that ytkit.js applies when the feature is enabled. Walkthrough using a hypothetical `hideSponsorReplyTag`:

1. **Schema entry**, add to `extension/core/settings-schema.js`:
   ```js
   Object.freeze({ key: "hideSponsorReplyTag", category: "comments", type: "boolean", defaultValue: false, risk: "safe", profile: "both", scope: "comments", vehicle: 'both', immediateApply: true, destroyRequired: true, internal: false, since: "4.47.0" }),
   ```
2. **Mirror in defaults**, add `"hideSponsorReplyTag": false` at the matching position in `extension/default-settings.json`. Order matters, `scripts/check-settings.js` enforces insertion order parity.
3. **Feature definition**, add a `cssFeature(...)` entry to the `features` array in `extension/ytkit.js`:
   ```js
   cssFeature('hideSponsorReplyTag', 'Hide "Sponsor" reply tag', 'Removes the “Sponsor” badge on comment replies', 'Comments', 'tag',
       'ytd-comment-replies-renderer ytd-comment-view-model[author-is-sponsor] #author-text { display: none !important; }'),
   ```
4. **(Optional) Peel**, for reuse / testability, move the CSS into `extension/features/comments-css/index.js` exporting `buildHideSponsorReplyTagCss()`, then have ytkit.js delegate via the byte-identical fallback pattern.
5. **Hardening test**, add a regression to `tests/hardening.test.js` if the feature has a non-trivial selector or guard. For pure CSS strings, the existing parity tests cover it.
6. **Verify**, `npm test && npm run check && npm run build`, all green. Commit.

## How to add a feature that needs DOM observation

Same as the CSS-only path through step 2, then:

3. **Feature definition with init/destroy**, add a `{ id, name, description, group, icon, _styleElement: null, _observer: null, init() { ... }, destroy() { ... } }` entry. `init()` calls `addNavigateRule(...)` and `addMutationRule(...)` from the core helpers; stores observer/timer handles on `this._*`. `destroy()` calls `removeNavigateRule(...)`, `removeMutationRule(...)`, disconnects observers, clears timers.
4. **Selector pack**, if the feature targets a new surface, add a per-surface file under `extension/core/selector-packs/<surface>.js` with `stable[]`, `fallback[]`, `captureEvidence[]`, `lastVerified`. Register in `manifest.json` content_scripts (both ISOLATED + live_chat all_frames groups).
5. **Conflict map**, if the feature is mutually exclusive with another, add the pair to `CONFLICT_MAP` (`ytkit.js` ~line 4967). Symmetric pairs need both directions. See the cooperative-pair comment block below the map for examples of pairs that *look* like conflicts but were intentionally decoupled, don't re-add those.
6. **Hardening test**, pin the new selectors, observer setup, and destroy invariants in `tests/hardening.test.js`.

## Debugging primer

- **DevTools console (any YouTube tab):**
  - `ytkit.unsafe()`, exit safe mode (if you got there via `?ytkit=safe`).
  - `window.__ytkitDiagnostics.download()`, emit a JSON bug report with the diagnostic ring buffer, selector-health snapshot, and active feature list.
  - `window.__ytkitProfiles.exportJson()`, export saved profiles to JSON.
  - `window.__ytkitSearchTranscripts("query")`, search the local IndexedDB transcript index (requires `researchTranscriptIndex` setting).
  - The other console entry points:

    | Entry point | What it does |
    |-------------|--------------|
    | `?ytkit=safe` URL parameter | Append to any YouTube URL to load with all features disabled (recovery mode). |
    | `ytkit.unsafe()` | Exit safe mode from the DevTools console. |
    | `window.__ytkitOpenAnalytics()` | Open the Watch History Analytics modal (30-day bar chart of `watchTimeTracker` data). |
    | `window.__ytkitSearchTranscripts(query)` | Full-text search over the local IndexedDB transcript index (`researchTranscriptIndex` setting). Returns up to 200 hits. |
    | `window.__ytkitClearTranscriptIndex()` | Wipe the local transcript index. |
    | `window.__ytkitDiagnostics.download()` | Download a JSON bug report containing the diagnostic log ring buffer, selector-health snapshot, and active feature list. |
    | `window.__ytkitProfiles` | Settings profile manager, `.save(name)`, `.load(name)`, `.rename(from, to)`, `.delete(name)`, `.exportJson()`, `.importJson(text)`. |
    | `window.__ytkitAnnounce(message)` | Push a string into the polite screen-reader live region (requires `globalAriaLiveRegion`). |

- **Service worker DevTools (`chrome://extensions` → Astra Deck → "service worker"):**
  - All EXT_FETCH proxy calls log here. Sender validation rejections log explicitly.
- **Popup DevTools:**
  - Right-click the toolbar icon → Inspect popup. Live storage stats card; `chrome.storage.onChanged` listener active.
- **Astra Downloader logs:**
  - `%LOCALAPPDATA%\AstraDownloader\downloader.log` (rotates per launch).
  - `/health` endpoint returns yt-dlp version, ffmpeg version and the JavaScript runtime in use.
- **MHTML capture refresh** when YouTube DOM drifts:
  - Follow [docs/selector-fixture-workflow.md](selector-fixture-workflow.md), capture new MHTML, run `npm run build:fixtures`, update selector-packs.

## Where to push next

See [ROADMAP.md](../ROADMAP.md) for the active backlog. The current residue is mostly browser-bounded capture expansion for authenticated history, Watch Later, and open-notifications menu state, hosted security-policy mutations that must follow [docs/hosted-policy-closure.md](hosted-policy-closure.md), per-category lifecycle adoption, and the Subscription Manager v2 / Astra Downloader signing larger bets.
