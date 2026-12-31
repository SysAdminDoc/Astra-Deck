# Research: Astra Deck
Date: 2026-12-31 (replaces all prior research).

Labels: **Verified** (source opened, code read, or run on 2026-12-31), **Likely**, **Assumption**, **Needs live validation**. Dates are US Eastern.

## Executive Summary

Astra Deck (source `v4.116.0`, tagged 2026-12-26) is a local-first extension for Chrome and Firefox, plus a generated userscript, that reshapes desktop YouTube: 544 settings in 18 categories, 148 runtime modules, 11 languages, no account and no telemetry. All ten openings from the 2026-12-22 research shipped in 4.115.0 and 4.116.0. A live probe of today's signed-out YouTube matched every stable selector in 29 of 35 surfaces, and the six it couldn't reach need a sign-in, a live stream or the extension's own panel. Rivals spent the last two weeks of December patching the same wave of YouTube changes (new feed cards, new sidebar, Ask buttons, a seek indicator, the Marquee title font), and Astra's code already handles most of what broke for them. Where Astra is weak now is the path from a GitHub release to a person's browser, not features. The Latest GitHub Release ships a popup that opens as a 25-pixel speck on current Chrome and Brave, ZIP installs never hear about a newer version, and nothing tells a user when youtube.com access has been withheld. Fix the delivery path first, then the small gaps rivals closed this month.

Top opportunities, in order:

1. Publish a GitHub Release past 4.115.0, whose popup is broken on current Chrome and Brave (blocked on the maintainer's word, `Roadmap_Blocked.md`).
2. Tell the user when youtube.com access is withheld, before Chrome's proposed On-Click default makes it the normal state for new store installs (P1, M).
3. Give ZIP installs an update notice that rides on the known-breakage feed they already fetch (P2, M).
4. Send YouTube's sign-in proof with the one Innertube write the extension makes, Watch Later restore (P2, M, Likely broken signed in).
5. Measure whether the built-in ad rules slow playback start before a user reports it (P2, M).
6. Show Return YouTube Dislike's early-2022 real counts, which its API started returning this week (P2, S).
7. Hide comment GIFs and image attachments (P2, S).
8. Stop the userscript host claiming success when `GM_addElement` returns null (P2, S).
9. Run the manager smoke against Tampermonkey 5.6's new inline install before it reaches stable (P3, S).

The tooling advisories this pass found (minimatch, adm-zip, node-forge, adbkit, acorn) were fixed on 2026-12-31 in `83dac70b`.

## Product Map

- **Core workflows**: hide or filter feeds (Video Hider, Shorts, subscription groups, ad cleanup, AI-label lookups); control playback (speed memory, quality, audio chain, SponsorBlock, DeArrow, dislike counts); study a video (transcripts, notes, chapters, on-device or own-key AI); look after attention (Digital Wellbeing caps, breaks, schedules, Focus preset); hand downloads to a local companion app.
- **Personas**: people who want a calmer YouTube, heavy subscribers, students and researchers, viewers fighting automatic translation, and self-hosted archivists.
- **Platforms**: Chrome 120+ and other Chromium browsers, Firefox 153+, Tampermonkey and Violentmonkey. Desktop `youtube.com` only. Profiles: `store-safe`, `chromium-store`, `github-full`.
- **Distribution**: GitHub Releases only. Latest is `v4.115.0`, published 2026-12-24. Tags `v4.115.1` through `v4.116.0` (2026-12-26) have no release. The manifest has no `update_url`, and nothing in the extension reads `release-channels.json`, so ZIP installs only learn about an update by visiting GitHub. Userscript installs update from `main` through `@updateURL`.
- **Data flows**: `extension/core/data-flow.js` lists every outside origin. Settings sync through the browser. AI calls go from the browser to the provider the user picked. The signed known-breakage feed comes from `raw.githubusercontent.com` at most every six hours while Known-Breakage Notices is on (the default). The signed selector list is fetched only on a manual refresh, or daily if selector auto-refresh is turned on (it's off by default).

## Competitive Landscape

Release dates read from GitHub on 2026-12-31 and converted to Eastern.

| Project | Does well | Learn | Avoid |
| --- | --- | --- | --- |
| Control Panel for YouTube (483 stars; v1.40.0 2026-12-16 to v1.44.0 2026-12-30) | Five releases in two weeks for the new grid, sidebar, Ask buttons, Marquee font and seek indicator | v1.44.0 hides the new video backdrops on channel pages, which Astra has no switch for | GitHub reports no license, so ideas only. Its #382 (watermark hiding took fullscreen captions) is a bug Astra already avoids (`extension/ytkit.js:9122`) |
| Rein, formerly Remove YouTube Suggestions (595; v4.7.5 to v4.7.8, 2026-12-23 to 2026-12-27) | Fixed the compact sidebar within days, added "Hide comment GIFs and memes" and Members-only hiding | The comment attachment element is `ytw-comment-image-attachment-view-model` (`src/content-script/main.css:143`) | v4.7.6 replaced its bundled Mixpanel SDK with GA4 analytics, and premium picks need a sign-in |
| YouTweak (444; v3.2.0 2026-12-21, v3.3.0 2026-12-28) | Classic sidebar from before the 2026-12-20 rollout, speed memory that follows YouTube's own menu, several playlists from one Save dialog | Multi-playlist save is adjacent to Astra's bulk-save roadmap item | Opt-in usage statistics since v3.2.1 |
| FilterTube (118; v3.7.0 2026-12-27) | Notes that save the frame, the time and the words spoken; a switch that skips AI-labelled videos; limits by minutes or by opens | A hard daily limit. Astra's Daily Watch Limit only tells you | Astra's AI-label lookups already hide labelled videos before they're opened, which uBO's team said a filter list can't do |
| Better Subscriptions (PR #320) | Documented the new card internals: no Polymer element, empty `.data`, data from `componentProps.data()` | Astra already reads `componentProps.data()` (`extension/ytkit-main.js:510`) | n/a |
| yt-anti-translate (1.20.6, 2026-12-30) | Fixed description restore by leaving YouTube's own nodes in place | Astra shipped the same fix on 2026-12-23 | n/a |
| Return YouTube Dislike (PR #1441, merged 2026-12-26) | The API now returns `archivedLikes` and `archivedDislikes`, the real counts from early 2022 | Show them as a second line beside the estimate | Its v4.1.4 added paid extras (a sign-in card, Premium Insights) while "Dislike counts stay free for everyone". Read only the free fields |
| YouTube Enhancer (v1.38.0, 2026-12-28) | Original audio ahead of auto-dubs, a tooltip saying why a setting is disabled | Astra's audio language list already covers the first | n/a |
| MRFDEV Enhancer for YouTube (2.0.136.1, 2026-12-23) | "Fixed videos/shorts per row" for the new grid | Astra's Videos Per Row was tested live on the new grid on 2026-12-22 and works | n/a |
| UnTrap (commercial) | Pro sells 200+ controls, schedules ("Hide recommendations from 9 AM to 6 PM on weekdays") and AI summaries; a Firefox review quotes $4 a month or $35 a year | Astra gives schedules, unlimited rules and presets away and already imports UnTrap settings. December's 1-star reviews are about the paywall | Moving features behind a price |
| Intentional YT (3 stars, pushed 2026-12-31) | "Enforce-able daily watch limits" and a capped Home feed | A hard mode for the overall daily limit | n/a |
| uBlock Origin community (uAssets #30157, r/uBlockOrigin) | Fast filters for each new YouTube widget | The Ask button filter targets `.you-chat-entrypoint-button`, which Astra's watch pack already names | A filter list can't see a watch-page label from the feed, which is where Astra's lookups win |

**Also read, no new opening.** Improve YouTube (code-charity/youtube) users report the new layout broke description and sidebar moves (#4589, #4606), which Astra's Classic Watch Layout targets. PocketTube sells multiselect save-to-playlist and playlist sorting to patrons only, which backs the bulk-save item. FreeTube's open issues (a real thumbnail flashing before the DeArrow one, #10310) are client-side and don't carry over. Unhook's page still pitches blocking suggestion feeds and comments, which Astra already does.

**Demand signals (read from the threads on 2026-12-31).** "STOP CHANGING THE UI" (r/youtube, 2026-12-21, 9,247 points) objects to description and comments in a sidebar and to losing the time while seeking. Astra has Classic Watch Layout (signed-in check pending) and Keep Time While Seeking. "Sick to death of seeing the same 40 videos" (2026-12-13, 2,098 points) matches Astra's passed-over Home filter. "Dislike Button Has Been OFFICIALLY Removed (PC)" (2026-12-02, 14,360 points) turns out, in its own comments, to be about a creator's own videos, where Promote took the Dislike slot.

## Reported Issues

Tracker on 2026-12-31: 0 open issues, 0 open pull requests, 3 closed issues (#1, #51, #52), 3 discussions. Discussion #53 (a shared keyless summary proxy) was answered on 2026-12-22 and stays rejected below. #43 and #44 are the maintainer's own pinned threads with no replies. With an empty tracker, the reports that count are other projects' trackers, which this pass read for every breakage that could also reach Astra.

## Security, Privacy, and Reliability

**Broken or likely broken**

- The Latest GitHub Release (`v4.115.0`) opens its popup as an empty speck about 25 pixels across on current Chrome and Brave. 4.115.1 fixed it on 2026-12-26 (`CHANGELOG.md`), but no release carries the fix. **Verified** from the changelog and `gh release list`.
- `extension/features/watch-later/index.js:636` (`_editWatchLater`, used by the Workbench's Undo) posts Innertube `browse/edit_playlist` with cookies and no `Authorization: SAPISIDHASH` header, through the background proxy that only forwards `Authorization` to AI and local origins. yt-dlp builds that header for authenticated Innertube requests (`_get_sid_authorization_header`). It's the only Innertube write in the code. **Likely** to fail signed in, **needs live validation**.
- `userscript/host.js:1538` (`injectMainWorld`) sets `data-astra-deck-userscript` whatever `GM_addElement` returns. Tampermonkey's changelog says it now returns null on failure, so a failed page-world injection would look like a success. **Verified** in code.
- Nothing notices withheld host access. A user who sets youtube.com to "On click" today gets an extension that does nothing and says nothing. Chrome's proposal 5107498989256704 (status Proposed, no milestone) would make On-Click the install default for user-installed store extensions. `chrome.permissions.request` covers "required permissions that were withheld by the user", and Chrome 133+ adds `permissions.addHostAccessRequest`. **Verified** absent (`grep` finds no `permissions.contains` for YouTube origins).
- Tampermonkey's beta changelog adds an "inline" install method, now its default, "(Chrome 152+ no longer handles .user.js URLs)". `INSTALL.md:17` and `README.md:72` still send users to the `.user.js` link. The stable route works: on 2026-12-24 `scripts/smoke-userscript-managers.js` opened the `.user.js` URL in Chromium 161.0.8219.4 and Tampermonkey 5.5.1 showed its install page (sometimes on the second try, while its worker starts). What 5.6 changes is the install page itself, which the smoke waits for by its `/ask.html` address. **Verified** for 5.5.1, **needs live validation** on the 5.6 beta.

**Risks to measure**

- One Hacker News reply under "Why is YouTube buffering on my 2 Gbps fiber?" (2026-12-16) blames DNS-blocked Google ad beacons for tripping YouTube's SABR buffering. Astra's `extension/rules/zero-ads.json` blocks `youtube.com/api/stats/ads`, `youtube.com/ptracking`, `get_midroll_info` and five ad domains for every YouTube page. uAssets #30157 shows ad-blocker users hitting "Something went wrong" stalls from 2026-12-28 to 2026-12-31. **Assumption** until measured.
- Store review: a suite this broad on the Chrome Web Store has to state one purpose. Enhancer, Improve YouTube and Unhook are all listed there as broad YouTube suites, so this is **Likely** fine. `docs/cws-submission-checklist.md` covers the January 2027 privacy form.
- Brave with shields up blocks page-world `visibilitychange` listeners (youtube-ambilight #394, 2026-12-26). Astra's listeners in `core/player.js:752` and `core/resource-unlock.js:219` run in the isolated world, which Brave's scriptlets don't patch. **Likely** unaffected.
- Violentmonkey 2.50.0 drops a first `GM_setValue` after a back/forward cache restore (#2790, fixed in source 2026-12-23, stable not yet released). Astra writes settings on its first run, so few installs hit the "never stored a value" case. **Likely** minor.

**Supply chain (fixed 2026-12-31, `83dac70b`)**

- `npm audit` reported the dev tree clean while these sat in it: minimatch 11.0.10 (three advisories 2026-12-24 to 2026-12-29, the last only on minimatch's repository), adm-zip 0.6.1 (fourteen advisories 2026-12-28, five high, all only on its repository), node-forge 1.4.5 (advisories 2026-12-26 to 2026-12-30, two high) and @devicefarmer/adbkit 4.2.1 (three high 2026-12-29, only on its repository). Overrides now pin minimatch ^11.0.31, adm-zip ^0.6.3, node-forge ^1.7.0 and adbkit 4.3.1, and acorn moved to 8.19.2. None of it ships to users. The lesson for the next refresh: read each project's own advisory list, since the global database lags by weeks.
- Node's 2026-12-09 security release fixed 17 CVEs in 24.24.0. `engines` asks for `>=24`, so CI and contributors can still build on an unpatched 24.

**AI providers (Verified on the providers' pages, no change needed)**

- `gpt-6-luna` has no shutdown date, and the `gpt-4o-mini` migration (shutdown 2027-01-14) is already in `credential-vault.js:55`.
- `claude-haiku-5-5` retires "not sooner than October 7, 2027", and its thinking table lists `"disabled"` as "Off, at `high` or lower", which is what Astra sends.
- `gemini-3.6-flash` has no shutdown date, but Google now calls it the previous generation, and its paid price doubles on 2027-01-01 ($0.75 to $1.50 per million input tokens, $3.75 to $7.50 output). The free tier stays free. Astra shows no prices, so nothing it says goes stale.
- Chrome 160 (stable 2027-01-05) turns on Prompt API `samplingMode` presets. Chrome's model page says a deleted Gemini Nano model is not re-downloaded until the next `create()`.

**Guards that hold.** Native host replies are length and type checked (`background.js:3125`). The signed selector asset and breakage feed carry `assetVersion 4.116.0.selector.1` and sequence 37. SponsorBlock reports 100% uptime and its segment and branding routes are unchanged.

**Privacy.** Rein and YouTweak both added analytics this month. Astra's "no telemetry" line is now a difference worth keeping in the README's first screen.

## Architecture Assessment

- **Delivery path.** Releases are cut by hand and only some tags get one, so Latest can sit on a known-bad build. A notice inside the extension costs no new request if the known-breakage feed, which is on by default, carries the newest release on a comment line (its envelope line is pattern-anchored, so a new key there would break older installs), and `chrome.management.getSelf().installType` tells a ZIP install from a store one without a new permission.
- **Selector reach.** The live probe found the feed chips only as `chip-shape` and `chip-bar-view-model` on channel tabs. Astra's own channel features know them (`features/channel-play-all`, `core/channel-length-sort.js`), and the dark theme colors them by class (`.ytChipShapeActive`, `extension/ytkit.js:9595`). Only the custom accent rule still names just `yt-chip-cloud-chip-renderer[selected]` (`features/theme-css/index.js:82` and its fallback at `ytkit.js:26468`).
- **Userscript size.** `YTKit-features.user.js` is now the tight record at 1,784,846 bytes (about 305 KiB under Greasy Fork's 2 MiB cap) after the December peels moved code out of `YTKit-app.user.js`. `tests/bundle-headroom.test.js` guards a 50 KB floor on every record.
- **Tests.** The manager smoke installs the userscript the way `INSTALL.md` says, by opening the `.user.js` URL, but only against Tampermonkey 5.5.1, so the 5.6 inline default isn't covered yet. No test covers the Innertube write path with an auth header.
- **Observability.** Copy diagnostics (extension and userscript) and `external-api-health` already report provider and service failures without telemetry. The two silent states this pass found, withheld host access and a null `GM_addElement`, are the gaps, and both items report through what's there.
- **Accessibility, languages, offline.** Unchanged since 2026-12-22: focus, contrast and forced-color coverage pass, 11 complete locales, local backup and restore. Screen reader evidence still needs a person (`Roadmap_Blocked.md`). New text from the items below needs all 11 catalogues.
- **Upgrade path.** Chrome 160 lands 2027-01-05 and 161 on 2027-01-19. Firefox stable is 162 and ESR 153, which is Astra's floor. Neither has an announced extension API removal that touches Astra.

## Rejected Ideas

- **Shared keyless AI proxy** (discussion #53): sends transcripts through a third party, against the local-first promise.
- **Auto "Not interested" on every hidden Home card** (Control Panel #399, a request): sends account signals the user never chose, at volume.
- **Analytics, even opt-in** (Rein v4.7.6, YouTweak v3.2.1): breaks the no-tracking promise.
- **Undoing YouTube's buffering throttle** (Control Panel's playback controller): rewrites player behavior around YouTube's anti-ad-block enforcement, which changes week to week. Hiding the notice is under consideration instead.
- **Accounts, cloud sync, mobile YouTube, YouTube Music, keyboard shortcuts, remote plugins**: outside the stated boundaries, unchanged from 2026-12-22.
- **Fixing Videos Per Row, the watermark switch, the seek chip or description restore for the December layouts**: each was checked in code or live and already handles the new markup.
- **Gemini default switch for price alone**: the free tier is unchanged and the user picks the model. Revisit only if `gemini-3.6-flash` gets a shutdown date.
- **Firefox `browser.trial.ml` as a local AI path**: extension-only and flag-gated, and the userscript couldn't follow.

**Under consideration, not on the roadmap**

- Hiding the "Experiencing interruptions?" notice. Control Panel matches its text in a snackbar in dozens of languages; reproducing it on demand needs a throttled session.
- Hiding the new Shop button on watch pages (r/uBlockOrigin, 2026-12-22). The thread has no selector and the button only shows on some videos; capture it first.
- Removing auto-generated chapters while keeping a creator's own, and an "intent" prompt before Home. Several rivals mention both, but no fetched page quoted the behavior.
- A hard mode for Daily Watch Limit beyond the snooze it has now. On the roadmap as P3.

## Sources

**Platform and providers**
- https://chromestatus.com/api/v0/features/5107498989256704
- https://chromestatus.com/api/v0/features/6325545693478912
- https://chromiumdash.appspot.com/fetch_milestone_schedule?offset=-1&n=2
- https://developer.chrome.com/docs/extensions/reference/api/permissions
- https://developer.chrome.com/docs/extensions/whats-new
- https://developer.chrome.com/docs/ai/understand-built-in-model-management
- https://developer.chrome.com/docs/ai/built-in-apis
- https://product-details.mozilla.org/1.0/firefox_versions.json
- https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/162
- https://www.tampermonkey.net/changelog.php?show=gcal
- https://github.com/violentmonkey/violentmonkey/issues/2790
- https://github.com/violentmonkey/violentmonkey/issues/2814
- https://ai.google.dev/gemini-api/docs/pricing.md.txt
- https://ai.google.dev/gemini-api/docs/deprecations.md.txt
- https://developers.openai.com/api/docs/deprecations
- https://platform.claude.com/docs/en/about-claude/model-deprecations
- https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration.md
- https://returnyoutubedislike.com/docs/fetching
- https://github.com/Anarios/return-youtube-dislike/pull/1441
- https://status.sponsor.ajay.app/

**Competitors and adjacent projects**
- https://github.com/insin/control-panel-for-youtube/releases/tag/v1.44.0
- https://github.com/insin/control-panel-for-youtube/releases/tag/v1.43.0
- https://github.com/insin/control-panel-for-youtube/releases/tag/v1.40.0
- https://github.com/insin/control-panel-for-youtube/issues/382
- https://github.com/insin/control-panel-for-youtube/issues/392
- https://github.com/insin/control-panel-for-youtube/issues/399
- https://github.com/lawrencehook/remove-youtube-suggestions/releases/tag/v4.7.8
- https://github.com/lawrencehook/remove-youtube-suggestions/releases/tag/v4.7.6
- https://github.com/lawrencehook/remove-youtube-suggestions/blob/main/src/content-script/main.css
- https://github.com/dark495x/YouTweak/releases/tag/v3.2.0
- https://github.com/dark495x/YouTweak/releases/tag/v3.3.0
- https://github.com/varshneydevansh/FilterTube/releases/tag/v3.7.0
- https://github.com/OsaSoft/youtube-better-subscriptions/pull/320
- https://github.com/zpix1/yt-anti-translate/issues/203
- https://github.com/YouTube-Enhancer/extension/releases/tag/v1.38.0
- https://github.com/YouTube-Enhancer/extension/issues/1536
- https://github.com/WesselKroos/youtube-ambilight/issues/394
- https://github.com/ajayyy/DeArrow/releases/tag/2.3.13
- https://addons.mozilla.org/api/v5/addons/addon/enhancer-for-youtube/
- https://untrap.app/offer/
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=untrap-for-youtube&page_size=12
- https://lawrencehook.com/rein/premium/
- https://github.com/manasdotio/intentional-yt
- https://github.com/uBlockOrigin/uAssets/issues/30157
- https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/youtube/_base.py
- https://github.com/LuanRT/YouTube.js/pull/1336
- https://raw.githubusercontent.com/insin/control-panel-for-youtube/v1.44.0/page.js
- https://github.com/Anarios/return-youtube-dislike/releases/tag/v4.1.4
- https://github.com/code-charity/youtube/issues/4589
- https://github.com/code-charity/youtube/issues/4606
- https://addons.mozilla.org/api/v5/addons/addon/pockettube-youtube-playlist/
- https://github.com/FreeTubeApp/FreeTube/issues/10310
- https://unhook.app/

**Community**
- https://old.reddit.com/comments/1yqji20/
- https://old.reddit.com/comments/1yka3tj/
- https://old.reddit.com/comments/1ybdtdl/
- https://old.reddit.com/comments/1yn159b/
- https://old.reddit.com/comments/1yqolni/
- https://old.reddit.com/comments/1yuufk7/
- https://hn.algolia.com/api/v1/items/50925327

**Security**
- https://github.com/isaacs/minimatch/security/advisories/GHSA-j45f-28x4-x885
- https://github.com/isaacs/minimatch/security/advisories/GHSA-69rp-mmxg-f33g
- https://github.com/cthackers/adm-zip/security/advisories/GHSA-6jqc-qc69-x7x8
- https://github.com/cthackers/adm-zip/security/advisories/GHSA-qgv3-gq6p-rjv5
- https://github.com/DeviceFarmer/adbkit/security/advisories/GHSA-jmjx-ppr7-hhrg
- https://github.com/advisories/GHSA-wh4r-fjr5-fj52
- https://nodejs.org/en/blog/vulnerability/december-2026-security-releases
- https://chromereleases.googleblog.com/2026/12/stable-channel-update-for-desktop.html
- https://www.mozilla.org/en-US/security/advisories/mfsa2026-136/

**Research**
- https://arxiv.org/abs/2610.22947
- https://arxiv.org/abs/2608.04274
- https://arxiv.org/abs/2611.04291
- https://arxiv.org/abs/2607.01460

## Open Questions

None block prioritization. The release, the signed-in checks and the store listings wait on the maintainer and are tracked in `Roadmap_Blocked.md`.
