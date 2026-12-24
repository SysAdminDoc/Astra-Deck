# Platform API Adoption Policy

Astra Deck supports Chrome 120 and Firefox 153. A newer browser API earns a
runtime path only when its capability probe lets the project remove more code
than the probe and fallback add. Browser novelty by itself isn't enough.

The executable record lives in
`extension/core/capability-probe.js` under `platformApiPolicy`. The generated
`build/browser-capability-matrix.json` carries the same decisions into release
diagnostics.

## August 2026 decisions

| Candidate | Decision | Probe | Supported-floor behavior |
|---|---|---|---|
| `runtime.getContexts()` | Defer | Check for `runtime.getContexts` | The API is asynchronous and lists extension contexts. It can't reject a second script execution inside the same world, so the synchronous world-local injection guard remains the only path. |
| Native `browser` namespace | Retain | Require `browser.runtime` | Call sites use the standards-track namespace when present. The resolver falls back to `chrome` and normalizes callback and Promise signatures for Chrome 120. |
| Media-state pseudo-classes | Defer | `CSS.supports('selector(video:playing)')` | `:playing` has limited browser availability and can only select state. Media events plus YouTube navigation and player events remain necessary for task callbacks. |
| `documentId` | Retain | Require a string on `MessageSender` | Cookie handoff requires `documentId`, which both floors send, plus the top-level tab, frame, document URL and cookie store. A sender without it gets no handoff. |
| Content-script `adoptedStyleSheets` | Defer | Check the document array and `CSSStyleSheet` constructor | Firefox content scripts gain direct document access in Firefox 153, the project floor, but userscripts still need style elements. Owned style elements remain the single lifecycle path for extensions and userscripts. |
| Firefox `sandbox` manifest key | Defer | Require a Firefox 154 or newer build target | Firefox 153 and the other vehicles still need the allowlisted predicate interpreter. A sandbox page would add an iframe and message lifecycle without deleting that interpreter. |

No new runtime branch was added in this pass. The retained paths were already
paying for themselves and now have explicit policy coverage. The four deferred
paths stay absent from startup code and the Firefox manifest.

## Optional capabilities and their fallbacks

Astra checks for an optional API before using it. The diagnostics file includes the same generated table the runtime uses (`build/browser-capability-matrix.json`), so a bug report shows what the browser had and what Astra did instead.

| Capability | Chromium | Firefox | Fallback when absent |
|------------|----------|---------|----------------------|
| Built-in Summarizer | Chrome 138+ when the local model is exposed | Not exposed | Local Summary uses the AI provider you set up, or picks key lines from the captions on your device |
| Built-in Translator | Chrome 138+ when the requested language pack is exposed | Not exposed | Transcript translation says so and uses the configured BYO-key lane |
| Astra Downloader | Companion health endpoint reachable | Same companion contract | User-authorized self-hosted Cobalt path after an exact host grant; companion-only panels stay unavailable |
| Ollama | Local server at `127.0.0.1:11434` | Same loopback contract | Selected remote/BYO provider, never an implicit provider switch |
| Document PiP | Chrome 116+ | Firefox 151+ | Standard video PiP |
| Language Detector | Chrome 138+ when the local model is exposed | Not exposed | Conservative text comparison |
| Prompt API | Chrome 138+ when Gemini Nano is ready, in English, German, Spanish, French and Japanese | Not exposed | Transcript viewing/export remain available; no implicit remote Q&A |

## Local Network Access, measured 2026-10-31

On Chromium 156 the service worker's fetch to the companion on `127.0.0.1` got a 200 with no prompt, while a page on `https://example.com` was blocked with the same request. The `host_permissions` exemption holds, so there's no native-messaging fallback for download commands: the companion's native host still serves only ping and get-token. Build that fallback if a real user ever hits an LNA failure. The popup can't fetch loopback itself (its CSP doesn't allow it), which is why those calls go through the background.

## Media keys and the audio graph, measured 2026-11-23

Six audio features route YouTube's `<video>` through `createMediaElementSource`, and Astra has no Media Session code of its own, so the question was whether that graph stops hardware media keys and the OS media panel from reaching the player. It doesn't, in either browser. `npm run probe:media-session` plays a tone with a media session on a local page and asks each browser's own controller, not the page, before the graph, with it attached, and after the re-route that turning the last audio feature off does (Astra never closes its AudioContext).

| Browser | Before the graph | Graph attached | Graph re-routed |
|---|---|---|---|
| Chromium 159.0.8154.6 (`chrome://media-internals`, Audio Focus) | Active, Playing, Controllable | Active, Playing, Controllable | Active, Playing, Controllable |
| Firefox 160.0.1 (`MediaControlService` play/pause key) | handler ran | handler ran | handler ran |

The Chromium row is the session the Windows media flyout and the hardware keys follow. In Firefox the key goes down the same controller path a hardware key takes and reached the page's `pause` handler every time. What this can't show is Windows itself drawing the flyout: a hidden desktop never gets an SMTC session, with or without the graph. The probe exits 1 if a later browser starts dropping the session, so rerun it after any change to the audio graph.

## Primary references

- [Chrome `runtime.getContexts`](https://developer.chrome.com/docs/extensions/reference/api/runtime#method-getContexts)
- [Chrome `browser` namespace](https://developer.chrome.com/docs/extensions/develop/concepts/browser-namespace)
- [Chrome `MessageSender.documentId`](https://developer.chrome.com/docs/extensions/reference/api/runtime#property-MessageSender-documentId)
- [Mozilla `runtime.getContexts`](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/runtime/getContexts)
- [Mozilla `documentId` guide](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Work_with_documentId)
- [Firefox 153 platform notes](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/153)
- [Firefox 154 platform notes](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/154)
- [Mozilla WebExtension `sandbox` key](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/sandbox)
- [Mozilla `adoptedStyleSheets`](https://developer.mozilla.org/en-US/docs/Web/API/Document/adoptedStyleSheets)
- [Mozilla `:playing`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:playing)
