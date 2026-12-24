# Research: Astra Deck
Date: 2026-12-22 (replaces all prior research).

Labels: **Verified** (source opened, code read, or seen running on 2026-12-22), **Likely**, **Assumption**, **Needs live validation**. Dates are US Eastern.

## Executive Summary

Astra Deck (source `v4.114.0`, 2026-12-21) is a local-first extension for Chrome and Firefox, plus a generated userscript, that reshapes desktop YouTube. It has 513 settings in 18 categories, 134 modules and 11 languages, with no account, no servers and no telemetry. Its strongest shape is the engineering underneath: three build profiles, signed remote lists that fail closed, a registry of every outside request, and selectors backed by captured pages. The weak spot is the last few feet between that engine and the person using it. YouTube rolled out new feed cards, a new sidebar and a new title font in December 2026, and Astra leaves holes in the feed where ads were. Three settings promise controls that don't exist, one integration has been refused by its host, and the default AI model for one provider was shut down in June. The best direction for the next cycle is to fix what's visibly broken, finish what's half connected, then make 513 settings findable. New features come after that.

Top opportunities, in order:

1. Close the empty cells ads leave on YouTube's new grid (P0, S, Verified on live Home).
2. Stop Redirect Shorts looping when YouTube sends the Short back (P0, S, Verified by forcing it; about 1 in 10 `/watch` requests for a Short bounced).
3. Replace dead and dying AI defaults, and send each provider its own model (P0, M, Verified against the providers' own pages).
4. Replace the Reddit panel, which gets a 403 for everyone, with a link that works (P1, S, Verified).
5. Move SponsorBlock and DeArrow failover off a mirror that no longer answers (P1, S, Verified on one day).
6. Give Settings Profiles, Watch Time and Per-Channel Intro/Outro the controls their descriptions promise (P1, S to M, Verified in code).
7. Hide the AI entry points the two default-on AI switches miss: search box, live chat, Shorts player (P1, M).
8. Add a "hide the Home feed" switch, the first option in the most installed rival (P1, S, Verified absent).
9. Let panel search match separate words, synonyms and English names (P1, M, Verified).
10. Put "Report this" and "Check for a fix" on the row that says a feature is broken (P1, M, Verified absent).

Status on 2026-12-24: all ten are on main under `## [Unreleased]` in `CHANGELOG.md`, waiting for the next release.

## Product Map

- **Core workflows**: hide or filter feeds (Video Hider, Shorts, subscription groups, ad cleanup); control playback (speed, quality, audio chain, SponsorBlock, DeArrow, dislike counts); study a video (transcript, notes, bookmarks, on-device or own-key AI); hand a download to a local companion app.
- **Personas**: people who want a calmer YouTube, heavy subscribers, students and researchers, viewers fighting automatic translation, and self-hosted archivists.
- **Platforms**: Chrome 120+ and other Chromium browsers, Firefox 153+, Tampermonkey and Violentmonkey. Desktop `youtube.com` only. Builds come in three profiles: `chromium-store`, `store-safe`, `github-full`.
- **Distribution**: GitHub Releases only. Latest is `v4.110.1` (2026-11-23), nine source versions behind. No store listing yet (`Roadmap_Blocked.md`).
- **Data flows**: `extension/core/data-flow.js` lists every outside origin. Settings sync uses the browser's own storage. AI calls go straight from the browser to the provider the user picked.

## Competitive Landscape

Stars and releases read from GitHub on 2026-12-22.

| Project | Does well | Learn | Avoid |
| --- | --- | --- | --- |
| Control Panel for YouTube (477 stars, v1.43.0, 2026-12-22) | Ships within days of a YouTube change: five releases from 2026-12-14 to 2026-12-22 cover the new cards, sidebar and title font | Speed of response, and naming the exact change in the release note | Its watermark switch took fullscreen captions with it (#382). GitHub reports no license, so take ideas and no code |
| YouTubeTweak (430, v3.2.1, 2026-12-22, GPL-3.0) | v3.2.0 restores the sidebar from before the December 20 rollout and adds pitch that follows speed | "Classic layout" is the first line of its pitch, in users' own words | YouTube Music and Safari builds widen the surface |
| ImprovedTube (4,733, v4.2400, 2026-10-26) | Largest open tracker in this group, so breakage shows up there early | Its pull request 4580 re-checks the autoplay switch after each click | Two months without a release while the grid broke (#4573) |
| YouTube-Enhancer (415, v1.37.1, 2026-12-05, MIT) | Closed its videos-per-row report the day it was filed (#1530) | Ranked audio languages | n/a. Astra's own Videos Per Row still works on the new grid |
| RYS, Remove YouTube Suggestions (595, v4.7.4, 2026-12-09, MPL-2.0) | Fixed the Shorts loop with a 10-second memory of the last redirect (#284) | The same guard, written fresh | n/a |
| Better Subscriptions for YouTube (147, v0.31.1, 2026-12-17, GPL-3.0) | Caught the new card markup with a saved page fixture (#320) | Keep a fixture per card layout | n/a |
| SponsorBlock (14,409) and DeArrow (2,407) | The data source and the reference behavior | Skip once (+13) and a landing buffer (+12) are old, popular, unbuilt requests | Two copies acting on one page when a user runs both |
| Unhook (1 million Chrome users, 4.9 stars) | One short list. "Hide Homepage Feed" is first | A first choice anyone understands | n/a |
| UnTrap (closed source) | Wide feature list | 32 of the 50 newest low-star Firefox reviews mention paying. Those users are looking for a new home | Moving existing features behind a price |
| Obsidian Web Clipper (5,940, 1.8.6, MIT) | Its transcript view follows playback and offers a way back after you scroll | Same behavior in the transcript panel | n/a |
| uBlock Origin (70,463, 1.78.0) and Refined GitHub (32,678, 26.12.12) | Prefilled reports. uBlock updates its lists before letting you file one | Check for a fix first, then report | n/a |
| FrankerFaceZ (964) | Marks settings you haven't seen since the last update | Astra already stores a `since` version on every setting and shows it nowhere | n/a |

**Demand signals.** Two r/youtube threads about Home repeating the same videos drew 2,082 and 733 points. The new watch layout thread drew 908, and one of its top comments complains that the description left its place under the video. Classic Watch Layout is built to undo that. It hasn't been confirmed on an account that has the new layout, and YouTube didn't serve it signed out on 2026-12-22 (`Roadmap_Blocked.md`).

## Reported Issues

Tracker on 2026-12-22: 0 open issues, 0 open pull requests, 3 closed issues (#1, #51, #52), 3 discussions.

- Discussion #53 proposed a shared keyless proxy for transcript summaries. Answered 2026-12-22. See Rejected Ideas.
- Discussions #43 and #44 are the maintainer's own pinned threads, with no replies.

A near-empty tracker with this many live breakages is itself a finding. Nothing in the extension links to a report form, and the feature bisect ends with "Nothing was sent anywhere."

## Security, Privacy, and Reliability

**Broken now**

- `extension/early.css:14-15` hides the ad slot but matches its card only through `#content`. YouTube's new cards have no `#content`, so four ads on a signed-out Home left four empty 390 by 297 pixel cells, the first card included. Signed in, all 31 Home cards and all 107 Subscriptions cards used the new markup. **Verified**.
- `redirectShorts` (`extension/ytkit.js:12191-12225`, on by default) replaces the address with no memory of the last redirect. YouTube answered 13 of 129 signed-out `/watch` requests for Shorts with a 303 back to `/shorts/`. With every request forced to bounce, the page looped for the full 35-second test. **Verified**.
- `extension/core/credential-vault.js:24` points Gemini at `gemini-2.0-flash`, shut down 2026-06-01. `gpt-4o-mini`, the default model name, shuts down 2027-01-14. `_callLLM` (`extension/ytkit.js:34207-34247`) sends that name to Anthropic and Ollama too, sends a token field GPT-6 refuses, and reads only the first content block, which on current Claude models can be a thinking block. **Verified** in code and provider docs. No call was made with a real key, so the exact error text **needs live validation**.
- `redditComments` (`extension/ytkit.js:33040-33090`) fetches a Reddit endpoint that returns 403 to signed-out requests, the only kind the extension sends. `extension/core/failure-copy.js:112` then tells the user to check a key the feature doesn't have. **Verified** in the running extension.
- `https://sponsorblock.kavin.rocks`, the old failover host, timed out on 2026-12-22, 2026-12-23 and 2026-12-24 while `api.sponsor.ajay.app` answered each time. It's now gone from the host choices, the manifest and the CSP. **Verified** on three days.

**Promised but not connected** (all **Verified** in code)

- `settingsProfiles` (`extension/ytkit.js:30945`) publishes an object and draws nothing.
- `watchTimeTracker` builds its totals in `getStatsHtml()` (`extension/ytkit.js:20626`), which nothing calls.
- `perChannelIntroOutro` (`extension/ytkit.js:36978`) has no control that sets an offset.
- First run offers "GitHub-Full" in builds where it can't change anything, then says it's enabled (`extension/core/policy-profile.js:104-111`).

**Supply chain**

- Six `domutils` advisories were published on 2026-12-22, two of them high (GHSA-67qx-9g9r-35qr, GHSA-42h4-gpjh-8xhf), all fixed in 4.1.0. It arrives through `web-ext` and never ships to users, but it will stop the release gate.
- Two local stand-ins had outlived their reason: `node-forge` 1.4.1 fixed the forgery behind the `adbkit` stub, and the `deepmerge` advisory was withdrawn 2026-11-16. Both were retired in `c161d221`, the same commit that cleared the `domutils` advisories.

**Guards that hold.** The signed selector list failed closed in the field on 2026-12-22, when an unsigned copy was live for about 45 minutes and installed copies refused it. The page bridge is sealed, there's no `externally_connectable`, and injected modules use dynamic URLs. No action needed.

**Privacy.** Any extension that draws on a page can be recognized by that page. `docs/privacy-policy.md` could say so in one line. Since 2026-08-01 the Chrome Web Store requires telling users when data handling changes after install, which matters once there's a listing.

## Architecture Assessment

- **Weight.** Features that are off by default make up 1,500,822 of the 2,588,236 bytes in `extension/ytkit.js` (58%), parsed on every YouTube page. The largest are chat comment styling (134 KB), the watch page restyle (63 KB) and the transcript viewer (50 KB). 275 features still live only in that file. Peeling the largest default-off ones is the one performance job with a clear return.
- **Selector reach.** About 12 call sites read the signed selector packs. Another 1,603 lines of code hold YouTube selectors directly, so most breakages need a release, not a list update.
- **Findability.** Panel search (`extension/features/settings-panel/index.js:6235`) is one substring test. The popup already splits words. Panel text boxes also skip the pattern check that `isSettingValueValid` (`extension/core/policy-profile.js:258`) provides.
- **Tests.** No fixture carries the new grid's card markup, which is why the ad rule went stale unnoticed. Since 2026-12-24 the manager smoke test also drives Tampermonkey in Chrome for Testing and Edge, with the Allow User Scripts switch turned on the way a user does. It showed the userscript hiding ad slots only after its own setup, which is fixed. Tampermonkey still starts the script about 400 ms after navigation on a small page.
- **Documentation.** `README.md` is 1,514 lines, 662 of them generated settings tables. The userscript steps now include Chrome's "Allow User Scripts" switch, with a screenshot. `docs/platform-api-adoption.md` moved to the 153 floor on 2026-12-24: `documentId` is required, and the two deferred Firefox APIs stay deferred for the userscript's sake and Firefox 154.
- **Accessibility.** The panel, popup and overlays have focus, contrast and forced-color coverage. Screen reader evidence still needs a person (`Roadmap_Blocked.md`). New gaps: no caption timing offset and no way to refuse auto-generated captions.
- **Languages.** Coverage is complete across 11 locales. Two errors remain: the "Live" sidebar entry is translated as "Active" in several, and preset names show in English. On-device AI never declares its input or output language.
- **Upgrade path.** Firefox's current long-term release is 153, so the 142 floor protected no supported desktop version. The floor moved to 153 on 2026-12-24, and the cookie handoff now requires `documentId`. Chrome's 120 floor costs little and has no reported harm, so leave it.
- **Offline and resilience.** Local data has backup, restore and recovery. The one network gap, the dead failover mirror above, was removed on 2026-12-24.
- **Observability.** Health checks, bisect and a known-breakage list exist. None of them offers a next step on the row that reports the problem.

## Rejected Ideas

- **Shared keyless AI proxy** (discussion #53): sends transcripts through a third party and adds an identity layer, against the local-first promise.
- **Accounts, cloud sync, shared workspaces**: needs servers. Browser sync and file backup cover one person on several machines. Multi-user use is out for the same reason.
- **Mobile YouTube, Safari, TV apps, YouTube Music**: desktop YouTube is the stated boundary.
- **Keyboard shortcuts**: removed on purpose in v4.5.3.
- **Remote plugins or a marketplace**: conflicts with extension store rules and the audited single-bundle model.
- **Signing in to Reddit to keep the comments panel**: asks for credentials to restore a side feature. A link does the job.
- **Exact upload date in the watch header**: already ships (`_renderExactUploadDate`, `extension/ytkit.js:18130`).
- **Fixing Videos Per Row and Hide Guide Elements for the new layouts**: both were tested live and still work.
- **Selling Focus mode as a way to watch less**: a three-week study of 46 people (SwitchTube) found the switch raised satisfaction and control but Focus mode didn't cut time. Build the switch, skip the claim.
- **Comment dislikes and "engaged views"**: no public data source.
- **YouTube's own topic feeds**: no complaint found, and it's YouTube's surface to manage.

**Under consideration, not on the roadmap**

- Signed CSS fixes, as Refined GitHub ships: would repair breakages without a release, but adds a remote style channel that needs its own threat model first.
- Hiding "YouTube featured", Hype, "In this video", the "Experiencing interruptions?" popup and important notifications: each needs a capture of the real element before a selector can be written.
- A fallback anchor for the dislike count if YouTube moves the button: only one disputed report so far.
- Browser-policy settings for schools: worth doing after a store listing exists.
- Saved A-B loops, comment timestamps on the seek bar, note export templates, profiles that switch by channel, vocabulary export, translation files volunteers can edit: real gaps, thin demand.
- Whether Astra blocks the back/forward cache, holds memory over long Firefox sessions, or mishandles rate-limited captions: no evidence either way yet.

## Sources

**Provider and platform**
- https://ai.google.dev/gemini-api/docs/deprecations.md.txt
- https://developers.openai.com/api/docs/deprecations
- https://developers.openai.com/api/docs/models/gpt-6-luna.md
- https://github.com/jeremychone/rust-genai/pull/331
- https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration.md
- https://github.com/ollama/ollama/blob/main/envconfig/config.go
- https://developer.chrome.com/docs/ai/prompt-api
- https://developer.chrome.com/blog/cws-updates-dec-2026
- https://developer.chrome.com/blog/cws-policy-updates-2026
- https://extensionworkshop.com/documentation/publish/add-on-policies/
- https://product-details.mozilla.org/1.0/firefox_versions.json
- https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/153
- https://www.tampermonkey.net/faq.php?locale=en&q=Q209

**Competitors and adjacent projects**
- https://github.com/insin/control-panel-for-youtube/releases
- https://github.com/insin/control-panel-for-youtube/issues/187
- https://github.com/insin/control-panel-for-youtube/issues/351
- https://github.com/insin/control-panel-for-youtube/issues/369
- https://github.com/insin/control-panel-for-youtube/issues/382
- https://github.com/insin/control-panel-for-youtube/issues/386
- https://github.com/insin/control-panel-for-youtube/issues/392
- https://github.com/insin/control-panel-for-youtube/issues/394
- https://github.com/xlch88/YouTubeTweak/releases/tag/v3.2.0
- https://github.com/code-charity/youtube/pull/4580
- https://github.com/code-charity/youtube/issues/3658
- https://github.com/code-charity/youtube/issues/3668
- https://github.com/code-charity/youtube/issues/4557
- https://github.com/YouTube-Enhancer/extension/issues/1530
- https://github.com/lawrencehook/remove-youtube-suggestions/pull/284
- https://github.com/OsaSoft/youtube-better-subscriptions/pull/320
- https://github.com/ajayyy/SponsorBlock/issues/1997
- https://github.com/ajayyy/SponsorBlock/issues/543
- https://github.com/WesselKroos/youtube-ambilight/issues/387
- https://github.com/RobertWesner/YouTube-Play-All
- https://chromewebstore.google.com/detail/unhook-remove-youtube-rec/khncfooichmfjbepaaaebmommgaepoid
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=untrap-for-youtube&score=1,2,3
- https://github.com/obsidianmd/obsidian-clipper/blob/main/src/utils/reader-transcript.ts
- https://github.com/gorhill/uBlock/blob/master/src/js/support.js
- https://github.com/refined-github/refined-github/blob/main/source/helpers/hotfix.tsx
- https://github.com/FrankerFaceZ/FrankerFaceZ/blob/master/src/modules/main_menu/index.js
- https://github.com/darkreader/darkreader/blob/main/src/inject/dynamic-theme/index.ts
- https://github.com/FreeTubeApp/FreeTube/issues/4726

**Community**
- https://old.reddit.com/r/youtube/comments/1yka3tj/
- https://old.reddit.com/r/youtube/comments/1ygkj0p/
- https://old.reddit.com/r/youtube/comments/1yotu2b/
- https://old.reddit.com/r/youtube/comments/1ynlbkj/
- https://www.windowsdigitals.com/youtube-subscriptions-not-alphabetical/

**Security**
- https://github.com/advisories/GHSA-67qx-9g9r-35qr
- https://github.com/advisories/GHSA-42h4-gpjh-8xhf
- https://github.com/advisories/GHSA-2g46-22mc-6gwp
- https://github.com/advisories/GHSA-gcqx-w48m-w2h4

**Research and performance**
- https://arxiv.org/abs/2610.22947
- https://arxiv.org/abs/2607.15818
- https://www.debugbear.com/blog/chrome-extensions-website-performance
- https://github.com/yt-dlp/yt-dlp/issues/17799

## Open Questions

None block prioritization. Decisions that wait on the maintainer (releases, store listings, signing keys, DeArrow permission) are in `Roadmap_Blocked.md`.
