# Astra Deck, Chrome Web Store Submission Checklist

> CWS reviews ran ~weeks-long in April 2026 and Google's privacy-policy
> review process for extensions using `downloads`, `cookies`, `tabs`, or
> `webRequest` permissions now requires a standardized vocabulary in
> the developer's privacy policy. Astra Deck self-distributes (CRX +
> ZIP) and is not listed on CWS today; this checklist captures what
> would be required if the maintainer ever decides to submit.

The public-store artifact is `chromium-store`: it keeps the YouTube
enhancement surface but removes the `downloads`, `cookies`, and
`nativeMessaging` permissions, all loopback origins, the user-selected HTTPS
capability (including self-hosted Cobalt), and the
downloader runtime module. The companion-capable `store-safe` artifact remains
available for self-hosted installs and any store submission whose policy
allows the optional local handoff.

---

## 1. Manifest preflight

Run before the first submission AND before every subsequent update.

- [ ] `manifest_version: 3`, CWS no longer accepts MV2.
- [ ] `permissions` array contains ONLY what's actually used. Audit
      with `node -e 'console.log(require("./extension/manifest.json").permissions)'`
      and grep for each in `extension/ytkit.js` + `extension/background.js`.
- [ ] `host_permissions` and `optional_host_permissions` arrays follow the same
      audit, every entry must appear in a content-script match, an optional
      runtime-grant map, or a `fetch` call site.
- [ ] `content_scripts` `matches` patterns are bounded, no `<all_urls>`.
- [ ] `default_locale` set (`"en"`); `_locales/<lang>/messages.json`
      present for every locale referenced in
      `__MSG_<key>__` strings.
- [ ] `content_security_policy.extension_pages` has no unsafe-inline,
      unsafe-eval, or wildcard sources. Astra Deck ships
      `script-src 'self'; object-src 'self'; connect-src <explicit list>`
      per H20 / NX11.
- [ ] The generated `web_accessible_resources` inventory below matches the
      staged `chromium-store` manifest submitted for review.

<!-- BEGIN GENERATED REVIEWER RESOURCE INVENTORY -->
### Generated web-accessible resource inventory

This block is generated from temporary package stages for every build profile and browser target. Run `node scripts/generate-reviewer-resource-docs.js --write` after changing the manifest or runtime graph.

The runtime loader and its packaged JavaScript modules are web-accessible because the isolated content runtime imports them through `runtime.getURL()`. They remain local extension code under `script-src 'self'`; no remote code is loaded. Chromium assigns per-session resource aliases through `use_dynamic_url: true`. Firefox omits that Chromium-only key and serves the same reviewed paths from its randomized extension origin.

| Build profile | Browser target | Exact resource set | Paths | `use_dynamic_url` |
| --- | --- | --- | ---: | --- |
| `store-safe` | chromium | A | 132 | `true` on every entry |
| `store-safe` | firefox | A | 132 | omitted |
| `chromium-store` | chromium | B | 131 | `true` on every entry |
| `chromium-store` | firefox | B | 131 | omitted |
| `github-full` | chromium | A | 132 | `true` on every entry |
| `github-full` | firefox | A | 132 | omitted |

#### Resource set A

Used by: `store-safe` chromium, `store-safe` firefox, `github-full` chromium, `github-full` firefox.

Entry 1 match patterns:

- `https://www.youtube.com/*`
- `https://youtube.com/*`
- `https://*.youtube-nocookie.com/*`
- `https://youtu.be/*`

Entry 1 resource paths:

- `icons/32.png`
- `assets/cat.gif`

Entry 2 match patterns:

- `https://www.youtube.com/*`
- `https://youtube.com/*`
- `https://*.youtube-nocookie.com/*`
- `https://youtu.be/*`

Entry 2 resource paths:

- `runtime-core-loader.mjs`
- `core/browser-api.js`
- `core/injection-guard.js`
- `core/bridge-channel.js`
- `core/env.js`
- `core/storage.js`
- `core/styles.js`
- `core/settings-visual-system.js`
- `core/registry.js`
- `core/runtime-flags.js`
- `core/local-ai.js`
- `core/capability-probe.js`
- `core/selector-packs.bundle.js`
- `core/selectors.js`
- `core/trusted-html.js`
- `core/diagnostic-log.js`
- `core/external-api-health.js`
- `core/regex-safety.js`
- `core/chat-rules.js`
- `core/predicate-sandbox.js`
- `core/video-type.js`
- `core/playability.js`
- `core/transcript-service.js`
- `core/innertube-session.js`
- `core/transcript-index.js`
- `core/ai-summary-artifacts.js`
- `core/remote-list-scope.js`
- `core/persisted-domains.js`
- `core/settings-import-transaction.js`
- `core/storage-manager.js`
- `core/icons.js`
- `core/url.js`
- `core/text-metrics.js`
- `core/date-time.js`
- `core/failure-copy.js`
- `core/page.js`
- `core/navigation.js`
- `core/player.js`
- `core/settings-schema.js`
- `core/feature-lifecycle.js`
- `core/policy-profile.js`
- `core/settings-controller.js`
- `core/selector-health.js`
- `core/feature-health.js`
- `core/feature-disable-feed.js`
- `core/feature-bisect.js`
- `core/chapters.js`
- `core/csv.js`
- `core/dialog-guard.js`
- `core/zero-ad-dom.js`
- `core/element-zapper.js`
- `core/hide-attribution.js`
- `core/heatmap.js`
- `core/youtube-thumbnails.js`
- `core/original-titles.js`
- `core/feed-prefilter.js`
- `core/credential-vault.js`
- `core/feature-schedule.js`
- `core/companion-ports.js`
- `core/cookie-handoff.js`
- `core/data-flow.js`
- `core/toast.js`
- `core/toast-dom.js`
- `core/lifecycle-route-bridge.js`
- `features/element-zapper/index.js`
- `features/subtitles/index.js`
- `features/video-filters/index.js`
- `features/blue-light-filter/index.js`
- `features/theme-css/index.js`
- `features/wave-8-css/index.js`
- `features/home-subs-css/index.js`
- `features/chat-style-comments/index.js`
- `features/comment-author-block/index.js`
- `features/sticky-video-styles/index.js`
- `features/sticky-video-autoscroll/index.js`
- `features/sticky-video-chat/index.js`
- `features/sticky-video-header/index.js`
- `features/sticky-video/index.js`
- `features/sticky-chat/index.js`
- `features/look-presets/index.js`
- `features/classic-watch-layout/index.js`
- `features/hide-auto-chapters/index.js`
- `features/auto-max-quality/index.js`
- `features/youtube-keys/index.js`
- `features/study-cards/index.js`
- `features/chat-filter/index.js`
- `features/shorts-controls/index.js`
- `features/channel-length-sort/index.js`
- `features/anti-translate/index.js`
- `features/video-hider/index.js`
- `features/video-notes/index.js`
- `features/replay-chat-density/index.js`
- `features/subscription-view/index.js`
- `features/subscription-groups/index.js`
- `features/digital-wellbeing/index.js`
- `features/settings-panel/index.js`
- `features/foreign-settings-import/index.js`
- `features/player-dock/index.js`
- `features/search-hygiene/index.js`
- `features/search-while-watching/index.js`
- `features/video-insights/index.js`
- `features/return-dislike/index.js`
- `features/sponsorblock/index.js`
- `features/dearrow/index.js`
- `features/filmot-title-restore/index.js`
- `features/watch-later/index.js`
- `features/local-summary/index.js`
- `features/frame-describe/index.js`
- `features/caption-words/index.js`
- `features/local-playlists/index.js`
- `features/watch-page-tabs/index.js`
- `features/comment-draft/index.js`
- `features/comment-summary/index.js`
- `features/channel-intro-outro/index.js`
- `features/home-feed/index.js`
- `features/sidebar-order/index.js`
- `features/profile-switch/index.js`
- `features/caption-timing/index.js`
- `features/passed-over/index.js`
- `features/followed-channels/index.js`
- `features/channel-play-all/index.js`
- `features/comment-danmaku/index.js`
- `features/other-copies/index.js`
- `features/watch-page-restyle/index.js`
- `features/transcript-viewer/index.js`
- `features/reaction-spammer/index.js`
- `features/spaced-review/index.js`
- `features/download-ui/index.js`
- `features/watched-titles/index.js`
- `ytkit.js`

#### Resource set B

Used by: `chromium-store` chromium, `chromium-store` firefox.

Entry 1 match patterns:

- `https://www.youtube.com/*`
- `https://youtube.com/*`
- `https://*.youtube-nocookie.com/*`
- `https://youtu.be/*`

Entry 1 resource paths:

- `icons/32.png`
- `assets/cat.gif`

Entry 2 match patterns:

- `https://www.youtube.com/*`
- `https://youtube.com/*`
- `https://*.youtube-nocookie.com/*`
- `https://youtu.be/*`

Entry 2 resource paths:

- `runtime-core-loader.mjs`
- `core/browser-api.js`
- `core/injection-guard.js`
- `core/bridge-channel.js`
- `core/env.js`
- `core/storage.js`
- `core/styles.js`
- `core/settings-visual-system.js`
- `core/registry.js`
- `core/runtime-flags.js`
- `core/local-ai.js`
- `core/capability-probe.js`
- `core/selector-packs.bundle.js`
- `core/selectors.js`
- `core/trusted-html.js`
- `core/diagnostic-log.js`
- `core/external-api-health.js`
- `core/regex-safety.js`
- `core/chat-rules.js`
- `core/predicate-sandbox.js`
- `core/video-type.js`
- `core/playability.js`
- `core/transcript-service.js`
- `core/innertube-session.js`
- `core/transcript-index.js`
- `core/ai-summary-artifacts.js`
- `core/remote-list-scope.js`
- `core/persisted-domains.js`
- `core/settings-import-transaction.js`
- `core/storage-manager.js`
- `core/icons.js`
- `core/url.js`
- `core/text-metrics.js`
- `core/date-time.js`
- `core/failure-copy.js`
- `core/page.js`
- `core/navigation.js`
- `core/player.js`
- `core/settings-schema.js`
- `core/feature-lifecycle.js`
- `core/policy-profile.js`
- `core/settings-controller.js`
- `core/selector-health.js`
- `core/feature-health.js`
- `core/feature-disable-feed.js`
- `core/feature-bisect.js`
- `core/chapters.js`
- `core/csv.js`
- `core/dialog-guard.js`
- `core/zero-ad-dom.js`
- `core/element-zapper.js`
- `core/hide-attribution.js`
- `core/heatmap.js`
- `core/youtube-thumbnails.js`
- `core/original-titles.js`
- `core/feed-prefilter.js`
- `core/credential-vault.js`
- `core/feature-schedule.js`
- `core/companion-ports.js`
- `core/cookie-handoff.js`
- `core/data-flow.js`
- `core/toast.js`
- `core/toast-dom.js`
- `core/lifecycle-route-bridge.js`
- `features/element-zapper/index.js`
- `features/subtitles/index.js`
- `features/video-filters/index.js`
- `features/blue-light-filter/index.js`
- `features/theme-css/index.js`
- `features/wave-8-css/index.js`
- `features/home-subs-css/index.js`
- `features/chat-style-comments/index.js`
- `features/comment-author-block/index.js`
- `features/sticky-video-styles/index.js`
- `features/sticky-video-autoscroll/index.js`
- `features/sticky-video-chat/index.js`
- `features/sticky-video-header/index.js`
- `features/sticky-video/index.js`
- `features/sticky-chat/index.js`
- `features/look-presets/index.js`
- `features/classic-watch-layout/index.js`
- `features/hide-auto-chapters/index.js`
- `features/auto-max-quality/index.js`
- `features/youtube-keys/index.js`
- `features/study-cards/index.js`
- `features/chat-filter/index.js`
- `features/shorts-controls/index.js`
- `features/channel-length-sort/index.js`
- `features/anti-translate/index.js`
- `features/video-hider/index.js`
- `features/video-notes/index.js`
- `features/replay-chat-density/index.js`
- `features/subscription-view/index.js`
- `features/subscription-groups/index.js`
- `features/digital-wellbeing/index.js`
- `features/settings-panel/index.js`
- `features/foreign-settings-import/index.js`
- `features/player-dock/index.js`
- `features/search-hygiene/index.js`
- `features/search-while-watching/index.js`
- `features/video-insights/index.js`
- `features/return-dislike/index.js`
- `features/sponsorblock/index.js`
- `features/dearrow/index.js`
- `features/filmot-title-restore/index.js`
- `features/watch-later/index.js`
- `features/local-summary/index.js`
- `features/frame-describe/index.js`
- `features/caption-words/index.js`
- `features/local-playlists/index.js`
- `features/watch-page-tabs/index.js`
- `features/comment-draft/index.js`
- `features/comment-summary/index.js`
- `features/channel-intro-outro/index.js`
- `features/home-feed/index.js`
- `features/sidebar-order/index.js`
- `features/profile-switch/index.js`
- `features/caption-timing/index.js`
- `features/passed-over/index.js`
- `features/followed-channels/index.js`
- `features/channel-play-all/index.js`
- `features/comment-danmaku/index.js`
- `features/other-copies/index.js`
- `features/watch-page-restyle/index.js`
- `features/transcript-viewer/index.js`
- `features/reaction-spammer/index.js`
- `features/spaced-review/index.js`
- `features/watched-titles/index.js`
- `ytkit.js`

<!-- END GENERATED REVIEWER RESOURCE INVENTORY -->

---

## 2. Privacy policy

Chrome is changing the dashboard's Privacy section in January 2027
([announcement, 2026-12-16](https://developer.chrome.com/blog/cws-updates-dec-2026)).
After a four-week transition, every new item and every update needs a
privacy policy URL, even one that collects nothing. Every update also has to
tick either "I do not collect any user data" or at least one data category.
Google emails the exact dates to developers who'd be blocked.

- [ ] Privacy policy hosted at a stable URL (CWS will reject if the
      URL returns 404 during review). It's required on every update now,
      not just when a sensitive permission is listed.
- [ ] Leave "I do not collect any user data" unticked. Astra Deck declares the
      categories below.
- [ ] Use the new "Other user data" category only if a feature sends
      something off the device that none of the categories covers. Say what
      in its box and in [docs/privacy-policy.md](privacy-policy.md) at the
      same time.
- [ ] Tracked source for that policy is
      [docs/privacy-policy.md](privacy-policy.md); publish that content at the
      project homepage or another maintainer-controlled stable URL before
      filling the CWS/AMO listing fields.
- [ ] Copy the current single-purpose statement, data-handling statement, and
      third-party data attribution plus permission/host justifications from
      [store-permission-rationale.md](store-permission-rationale.md).
- [ ] Detailed CWS and AMO listing descriptions include the SponsorBlock
      API/database attribution and CC BY-NC-SA 4.0 licence link verbatim from
      [store-permission-rationale.md](store-permission-rationale.md).
- [ ] Declares EACH category Astra Deck uses against the [Chrome
      Web Store Permissions Justification template](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy):
  - **Authentication info**, N/A for the `chromium-store` artifact: it has no
    `cookies` or `nativeMessaging` permission and no downloader module
    (`scripts/check-chromium-store-profile.js` refuses a stage that does).
    Only a companion-capable `store-safe` submission declares it: four
    allowlisted secure `.youtube.com` sign-in cookie names via
    `chrome.cookies`, passed to local Astra Downloader only for a
    user-started authenticated download after native-host proof.
  - **Personal communications**, N/A.
  - **Financial info**, N/A.
  - **Health info**, N/A.
  - **Location**, N/A.
  - **Web history**, YouTube watch history mirror in
    `chrome.storage.local` for the watch-history-tracking feature, and the
    video IDs SponsorBlock, DeArrow and Return YouTube Dislike look up
    (sent to those services, as the privacy policy says).
  - **User activity**, Watch time tracker, resume playback, hidden
    videos / blocked channels lists. All local-only.
  - **Website content**, Comment text for the comment-search and
    comment-handle-revealer features; video transcripts for the
    transcript viewer + AI summary.
- [ ] Single-purpose statement matches the listing description.
- [ ] Data-handling disclosure: explicitly states data is local-only
      (no telemetry, no remote storage) for everything except
      user-initiated BYO-key AI summary calls.
- [ ] Limited Use disclosure: explicitly states Astra Deck's use and transfer of
      information received from Google APIs adheres to the Chrome Web Store User
      Data Policy, including Limited Use requirements.

---

## 3. Submission preflight

- [ ] Build clean via `node build-extension.js --profile chromium-store`, the CWS/Edge ZIP contains no downloader module, Cobalt host, loopback
      origin, or download-related manifest permission.
- [ ] Build the companion-capable profiles separately when required via
      `node build-extension.js --profile store-safe` or
      `node build-extension.js --profile github-full`.
- [ ] Release package built locally with the external CRX key path
      (`ASTRA_CRX_KEY_PATH` or the default
      `%LOCALAPPDATA%\Astra-Deck\keys\ytkit.pem`) via
      `npm run build:userscript`; CI build artifacts use
      `ASTRA_CRX_KEY_MODE=ephemeral` for provenance evidence, not the public
      CRX signing source.
- [ ] Release SBOM and checksums generated with
      `npm sbom --omit=dev --sbom-format cyclonedx > build/astra-deck-npm-sbom.cdx.json`
      and `npm run release:manifest`.
- [ ] `npm run check` passes (syntax / versions / i18n / lint /
      a11y / contrast).
- [ ] `npm test` passes (all `tests/*.test.js` + `tests/features/*.test.js`).
- [ ] `npm audit --omit=dev` clean.
- [ ] Python dependency auditing is green in https://github.com/SysAdminDoc/AstraDownloader;
      attach or link `build/astra-downloader-pip-audit.json` for release review.
- [ ] CHANGELOG entry for the new version.
- [ ] Screenshots captured at the current popup dimensions (system DPI
      must be 100 % for CWS, they reject scaled captures).
- [ ] Listing description references no other brand names (no
      "YouTube extension", "for YouTube" is fine; "YouTube" as a
      noun in the first word is fine; using YouTube's logo is not).

---

## 4. CWS-specific permissions justifications

Each permission needs a one-paragraph justification in the CWS dashboard. The
copy-paste source of truth is
[store-permission-rationale.md](store-permission-rationale.md), which is pinned
by `tests/hardening.test.js` against the live manifest and build-profile host
grants. Submit the `chromium-store` package to Chrome Web Store or Edge; use
`store-safe` only where the companion handoff is allowed, and reserve
`github-full` for GitHub/self-hosted installs.

| Permission | Justification |
|---|---|
| `storage` | Settings persistence and per-feature local caches (DeArrow branding, SponsorBlock segments, video / channel hide lists, transcript cache). All local. |
| `alarms` | Restores the static `astra_zero_ads` ruleset after the user explicitly pauses it for 15 minutes from an anti-adblock recovery card. The alarm contains only a fixed internal name and deadline. Detection itself never changes policy. |
| `unlimitedStorage` | Long-term users accumulate DeArrow + SponsorBlock caches past Chrome's 10 MB `chrome.storage.local` default. The LRU cleanup task trims hot caches every 5 min; the cap exists only to prevent silent quota errors on a busy account. |
| `cookies` | For a user-started authenticated download, the extension uses a 20-second, one-use, tab/document-bound capability after native API v2 proof, queries only `.youtube.com`, and forwards only `LOGIN_INFO` plus available `SAPISID`/`__Secure-1PAPISID`/`__Secure-3PAPISID` values that satisfy the secure root-path and 4 KiB limits. Incomplete sets fail closed. Sent only to Astra Downloader on the documented `127.0.0.1` ports and never off-machine. |
| `downloads` | Triggering thumbnail + transcript exports + diagnostic-log save from the popup to the user's Downloads folder. |
| `host_permissions: youtube.com / youtu.be / youtube-nocookie.com` | Core content script attachment, YouTube page reads, and short-link/embed support. |
| `host_permissions: raw.githubusercontent.com` | Every profile. Anonymous, signed, data-only repair files from the project's own repository: the known-breakage list (checked at most every six hours while Known-Breakage Notices is on, which is the default, and when the user presses Check for a fix on a broken feature) and the selector packs (when the user runs a selector refresh or presses Check for a fix, or about once a day while selector auto-refresh is on, which is off by default). No cookies, page data or settings are sent. |
| `optional_host_permissions: sponsor.ajay.app / i.ytimg.com / returnyoutubedislikeapi.com` | SponsorBlock/DeArrow, thumbnail upgrade/download, and estimated Return YouTube Dislike counts. Requested from the popup when the user enables a matching feature, or through the Grant access banner when an already-enabled feature such as default-on SponsorBlock needs the runtime grant; the background proxy checks the current grant before fetching. No cookies are sent. |
| `optional_host_permissions: api.openai.com / api.anthropic.com / generativelanguage.googleapis.com` | GitHub-full only. BYO-key AI summary, transcript Q&A, comment drafts, and transcript-translation fallback; the selected provider is requested at the user gesture, while Chrome's built-in AI lane uses no host permission or key. |
| `optional_host_permissions: apiv1.filmot.com` | GitHub-full only. Restore Deleted Video Titles looks up unavailable playlist videos with the user's own Filmot API key. Absent from the store builds. |
| `optional_host_permissions: https://*/*` | GitHub-full only and never requested as a whole. Supports one exact user-selected Video Hider list or authorized self-hosted Cobalt origin; the public Cobalt service is rejected. |
| `host_permissions: 127.0.0.1:9751-9851` | `store-safe` and `github-full`; absent from `chromium-store`. Astra Downloader local probe and explicit download handoff across six fallback ports. |
| `host_permissions: 127.0.0.1:11434` | GitHub-full only. Optional local Ollama for AI summary. |

For the `chromium-store` package, the `cookies`, `downloads`, and
`nativeMessaging` rows above are absent rather than merely optional. The
package also has no broad user-selected HTTPS capability, public Cobalt host,
or `127.0.0.1` host/CSP entries, and its
staged runtime graph does not contain `features/download-ui/index.js`.

---

## 5. Post-submission

- [ ] Uploads go through the dashboard by hand; nothing in this repo calls
      the Chrome Web Store API. A script that does must use API v2. API v1
      needs an `acknowledgeDeprecation` parameter from 2027-04-06 and shuts
      down on 2027-06-30
      ([migration guide](https://developer.chrome.com/docs/webstore/api/migration)).
- [ ] Track review status weekly. CWS doesn't notify on hold; the only
      signal is the dashboard.
- [ ] If rejected: read the rejection email carefully, the specific
      policy clause matters; reply with a remediation plan attached
      to the same item.
- [ ] If accepted: pin a comment on the GH release noting the CWS
      listing went live, and update README install instructions to
      list CWS first.

---

## 6. Things that will ALWAYS get rejected

- **Code obfuscation.** Minification is fine; obfuscation that hides
  intent (uglify with `mangle: true`, hex-encoded strings) is not.
  Astra Deck ships unminified by design.
- **"YouTube" as the listing name.** Use "Astra Deck" or "Astra Deck
  for YouTube."
- **Use of YouTube's official logo** in screenshots / icons.
- **Auto-downloading anything without user action.** The CWS/Edge
  `chromium-store` package contains no downloader runtime or download
  permission. Companion-capable profiles keep the auto-download-on-visit
  feature opt-in default-OFF and are not the public-store artifact.
- **Remote code execution.** The bundled `chrome.userScripts` API
  (we don't use it today; UC10 contemplates it) would require an
  additional dedicated justification.

---

## 7. AMO submission delta

The Mozilla AMO listing path (NX4) is similar but has these
differences:

- AMO accepts ZIP, not CRX. The XPI is a renamed ZIP, Firefox's
  native extension package.
- AMO has TWO review modes: "listed" (public store) and "unlisted"
  (signed, but private). Astra Deck targets unlisted (NX4) so the
  XPI auto-updates without going through public review.
- AMO's policy update June 2025 explicitly allows self-hosted
  privacy policies (CWS requires AMO-hosted text in some flows).
- AMO requires source code submission for any minified / obfuscated
  asset. Astra Deck ships readable so this is a no-op.
- Firefox artifacts require Firefox 153+ and use the built-in data collection
  consent prompt. `scripts/manifest-patch.js` derives
  `browser_specific_settings.gecko.data_collection_permissions` from each
  build profile's data-flow capabilities. All profiles require
  `browsingActivity`, `websiteContent`, and `websiteActivity`; only the
  companion-capable profiles also require `authenticationInfo` and optionally
  declare `technicalAndInteraction`. The download-free `chromium-store`
  artifact declares neither companion-only category.
- AMO reviewer notes should point at [privacy-policy.md](privacy-policy.md) and
  the Firefox Data Consent section of
  [store-permission-rationale.md](store-permission-rationale.md).
- AMO unlisted reviews land in 2-4 weeks at the time of writing.
