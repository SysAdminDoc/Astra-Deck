# Research: Astra Deck
Date: 2027-01-01 (replaces all prior research).

Labels: **Verified** (source opened, code read, or run on 2027-01-01), **Likely**, **Assumption**, **Needs live validation**. Dates are US Eastern.

## Executive Summary

Astra Deck `v4.120.1` (released 2027-01-01) is a local-first YouTube extension for Chrome and Firefox, plus a generated userscript, with 545 settings in 18 categories, 11 languages, no account and no telemetry. Every opening from the 2026-12-31 pass shipped in 4.117.0 through 4.120.1 or waits on the maintainer in `Roadmap_Blocked.md`. So this pass went looking in places the last three didn't: live chat tools, playlist and history managers, language-learning and study tools, paid AI summarizers and focus apps, store reviews of rival extensions, and the platform and dependency changes of the last eight weeks. The mainstream feed-and-player space is well covered. The real gaps are elsewhere. Study tools (Language Reactor, asbplayer, Migaku) sell or give away caption-level controls Astra doesn't have. Playlist tools actually save a sorted order back to YouTube, and chat tools filter by role and highlight mentions. One player bug came out of the platform research. Since late 2025 YouTube has served AI-upscaled "Super resolution" streams, and Astra's max-quality pick chooses them over the original resolution.

Top opportunities, in order:

1. Stop Auto Max Quality from picking YouTube's AI-upscaled "Super resolution" tier over the original upload (P1, M, Verified live).
2. Read Firefox's optional data grant before the downloader sends format and quality to Astra Downloader (P2, M).
3. Leave creator-styled captions alone when Subtitle Styling is on (P2, S).
4. A caption study mode: pause after each line, replay the line, and opt-in selectable captions for popup dictionaries (P2, M).
5. Sort a playlist you own and save the order to YouTube, with undo, plus a duplicate finder (P2, L, after the signed-in checks).
6. Live chat rules by role and regex, a members-only view, and highlighted mentions (P2, M).
7. Turn off YouTube's own keyboard shortcuts one key at a time (P2, S).
8. Fit on-device AI to the model: size summaries to `inputQuota` (M), constrain the video chat's JSON (S), and say when Edge watermarks a drafted comment (S), all P2.
9. Watch history cleanup buttons and a local search of past titles (P2, M).

Fixed during this pass: the `minimatch` 11.0.33 and `brace-expansion` 5.1.6 advisories (`56180394`), a Chrome Web Store checklist line that told the submitter to declare cookies the store build can't read (`22c75b16`), two settings descriptions that left out half of what they do (`230a2a70`), and the Tampermonkey version that actually enforces library hashes (`25408cab`). The outside review turned up two more, fixed in the same run: Watch Page Tabs labels that never left English and didn't tell a screen reader which view was showing (`afc3b5de`), and a live chat filter that kept an old verdict when a recycled row's new message differed only past its first 120 characters (`3fef3001`).

## Product Map

- **Core workflows**: hide or filter feeds (Video Hider, Shorts, subscription groups, AI-label lookups); control playback (speed memory, quality, audio chain, SponsorBlock, DeArrow, dislike counts); study a video (transcripts, dual subtitles, notes, chapters, on-device or own-key AI); look after attention (Digital Wellbeing caps with a hard mode since 4.119.0, breaks, schedules); hand downloads to the local Astra Downloader app.
- **Personas**: people who want a calmer YouTube, heavy subscribers, students and language learners, viewers fighting automatic translation and dubbing, live stream regulars, and self-hosted archivists.
- **Platforms**: Chrome 120+ and other Chromium browsers, Firefox 153+, Tampermonkey and Violentmonkey. Desktop `youtube.com` only (every content script excludes `m.youtube.com`). Build profiles: `store-safe`, `chromium-store`, `github-full`.
- **Distribution**: GitHub Releases. `v4.120.1` is Latest, with CRX, ZIP, XPI, SBOM and `SHA256SUMS`, and the selector and known-breakage feeds are signed. Three things lag: every channel in `release-channels.json` still serves 4.82.0 until the screen reader pass, `allowed-signers` holds no key yet, so `SHA256SUMS` can't be verified, and the XPI is unsigned (`Roadmap_Blocked.md`). ZIP installs hear about new releases through the known-breakage feed (4.118.0).
- **Data flows**: `extension/core/data-flow.js` lists every outside origin. AI calls go from the browser to the provider the user picked, or stay on the device with Chrome's built-in models. The known-breakage feed comes from `raw.githubusercontent.com` at most every six hours while Known-Breakage Notices is on.

## Competitive Landscape

The 2026-12-31 pass covered Control Panel for YouTube, Rein, YouTweak, FilterTube, Better Subscriptions, yt-anti-translate, Return YouTube Dislike, YouTube Enhancer, MRFDEV Enhancer, UnTrap, Intentional YT, the uBlock Origin filter community, Improve YouTube, PocketTube, FreeTube and Unhook. Their lessons shipped. This pass read the classes below. Prices were read on 2027-01-01 unless a date is given.

| Project | Does well | Learn | Avoid |
| --- | --- | --- | --- |
| Language Reactor (Chrome Web Store, Pro $5.95 a month or $39.95 a year per Lingosive, 2026-12-06) | Free dual subtitles, a hover dictionary and auto-pause after each subtitle. Pro adds saved words, Anki export and Netflix machine translation | Auto-pause and line replay are free even there, so Astra should give them away too | Tying saved words to an account |
| asbplayer (1,582 stars) | "Auto-pause: Automatically pause at the beginning or end of every subtitle", sentence mining to Anki, a JSON-RPC API for other extensions | Pausing per line and exporting a line with its time stamp both fit Astra's caption pipeline | AnkiConnect needs a desktop app running, so CSV export should come first |
| Migaku ($10 a month, per Lingosive 2026-11-04) | One click makes a card "with a screenshot of the show and an audio snippet" | A frame grab is already in Astra (screenshot feature) | A subscription for what is mostly local work |
| Subadub, Kitsumi, easysubs | Captions as selectable text so Yomitan and other popup dictionaries work, word-status coloring | Astra's dual subtitle layer sets `pointer-events: none; user-select: none` (`features/subtitles/index.js:624`), which blocks exactly that | Replacing YouTube's caption renderer wholesale |
| Eightify (Pro $9.99 a month), Glasp, NoteGPT, TubeOnAI, Recall | Summary length, format and focus choices; a Top Comments overview; channel digests metered by channel count | Presets for the summary Astra already makes, and an AI read of the comments | Sign-ups, daily caps and the emails a Glasp reviewer complained about (2026-12-12) |
| HARPA AI | Free when you bring your own ChatGPT, Claude or Gemini login or key | The same model as Astra's, and proof users accept it | n/a |
| YtcFilter, LiveTL, HyperChat | Chat rules by role, message type and regex, presets that switch on per channel, an exportable archive of matches, a translator lane, lower CPU and memory | Astra's chat filter is a comma list of words (`features/live-chat/index.js:270-289`) | HyperChat replaces YouTube's renderer, which is a lot to keep working |
| BetterTTV | Highlighted keywords, users and badges, split lines, deleted messages kept visible | 7TV's listing now names only Twitch and Kick (AMO, 2026-10-28), so BetterTTV is the one emote provider left on YouTube | Third-party emote APIs |
| YTSort, Playlist Multiselect, plsort, Playlist Deduper, Playlist Organizer | Save a sorted order back to YouTube with a dry-run preview, a read-back check and undo; range select; duplicate removal | Astra's Playlist Enhancer only reorders the panel on screen (`ytkit.js:22792`, `_applyEntryOrder`) | Silent bulk writes to someone's account |
| AlgoDetox, YouTube History Quick Delete | A delete button on every history item, delete by channel, purge Shorts by date | Astra has Takeout import and watch-time charts but no history cleanup | Sweeping deletes with no undo |
| Cold Turkey, Freedom (Premium $3.33 a month billed yearly) | Locks that make turning a limit off take effort, rolling allowances | Astra has a hard daily cap (`dwDailyCapMode`, 4.119.0) but nothing that slows down switching it off | Locks so strict people uninstall |
| Greasy Fork top 100 for youtube.com | Most of it Astra already has (CPU Tamer, DVR rewind, age bypass, rotation, handle reveal) | YouTube + (10,277 installs, updated 2027-01-01) puts info, comments, related and chat in sidebar tabs; Youtube Keystrokes Blocker turns off YouTube's hotkeys one at a time | Scripts that bundle a downloader service |
| Grayjay, SmartTube, NewPipe, LibreTube, Invidious | Local playlists with no account, grouping one creator's channels (Grayjay #244, 22 reactions), creator-styled captions (SmartTube #4625, 15 reactions) | Named local playlists beside the one Watch Feed queue | Rebuilding a whole client |

**Demand signals (read from the threads on 2027-01-01).** The seek bubble that hides the time (old.reddit 1yr0e7d, 2026-12-22, 2,493 points) and share links that expose your name (1yi8871, 2026-12-11, 2,644) are both covered by Keep Time While Seeking and Clean Share URLs. "Searching your watch history is completely broken" (1yurz29, 2026-12-27, 1,007) is a gap. A Hacker News story on YouTube labeling AI videos (2026-05-27, 1,322 points) and a $1.99 Safari extension that only hides AI-labeled videos (2026-09-01) back Astra's existing AI-label filter, which is worth a line near the top of the README.

**Store reviews of rivals, read as bug reports for Astra.** A Shorts blocker caught in a redirect loop (AMO, 2026-12-07). A recommendations blocker that took the playlist Next and Replay buttons with it (2026-12-29). Forced quality that never applied on Shorts (2026-06-12). Forced volume and caption defaults that didn't stick (2026-12-14). A SponsorBlock user who lost hours of segments because they can't be kept locally (2026-06-05). Astra has the first four features, so each gets a check.

## Reported Issues

Tracker on 2027-01-01: 0 open issues, 0 open pull requests. Closed: #52 (calmer defaults and folding overlapping opinionated tweaks, closed 2026-11-23), #51 (account button invisible, closed 2026-10-08) and #1. Discussions: #53 (a shared keyless summary proxy, answered 2026-12-22 and still rejected below), #43 and #44 (the maintainer's pinned threads, no replies). With an empty tracker, the reports that count are rivals' trackers and store reviews, summarized above.

## Security, Privacy, and Reliability

**Broken or likely broken**

- **Auto Max Quality picks AI-upscaled streams.** YouTube announced on 2025-10-29 that it upscales videos uploaded below 1080p and labels them "super resolution" in the quality menu. A live probe on 2027-01-01 (signed out, Chrome 159) read `getAvailableQualityData()` on `0N1_0SUGlDQ`. The 1080p and 720p entries carry `paygatedQualityDetails: { paygatedIndicatorText: "Super resolution" }`, and their adaptive formats carry `xtags` `CgcKAnNyEgEx`, a protobuf holding `sr=1`, the marker yt-dlp keys on (PR 15050, merged 2025-11-16). 480p is the real upload. `pickBest` in `extension/ytkit-main.js:1367` takes the top entry, so it forces the upscaled 1080p. On `TMO4NH8HAHQ` the formats carry the same tag but the quality list has no label at all, so a fix can't rely on the label alone. **Verified.**
- **Firefox data consent for the downloader.** Every artifact already requires `browsingActivity`, `websiteContent` and `websiteActivity` (`extension/core/data-flow.js:177-181`), and the downloader's entry requires `authenticationInfo` (`:154-157`), so the video URL, title and cookies are declared. The download format and quality are declared as optional `technicalAndInteraction` data (`:154-157`), which Mozilla's table describes as "extension usage and settings data". Mozilla says transmission means anything "handled outside the add-on or the local browser" and that optional data isn't granted by default. No code reads `permissions.getAll().data_collection`, so a Firefox build sends the two settings whether or not they were granted, and Auto Download on Visit (`ytkit.js:27046`) does it with no click. **Verified** in code. How AMO review treats it **needs** a submission.
- **Subtitle Styling flattens styled captions.** `extension/features/subtitles/index.js:82-93` forces color and background on every `.ytp-caption-segment` and moves every caption window with `!important`, so a creator's colored or positioned track loses its layout. **Verified** in code. Which videos use styled tracks **needs live validation**.
- **Edge watermarks Prompt API text.** Microsoft's Prompt API page (2026-11-23) says Edge 158 adds an invisible watermark to generated text. The comment drafter types that text straight into YouTube's comment box (`features/comment-draft/index.js:180` and `:122`), and the video chat's `parseQaResponse` only trims cue IDs (`core/ai-summary-artifacts.js:493`), which leaves the watermark's four code points (U+200B U+034F U+2060 U+200B, per Microsoft's watermark page) in place. Edge skips the mark on answers made with `responseConstraint`. **Verified** in code. Whether the mark lands inside an ID **needs** a run on Edge 158.

**Risks to measure**

- `extension/sidepanel.js:548` reads the whole of `storage.local` and serializes it to count keys and bytes, and the side panel does that again on every local storage write while it's open (`:1000`). With `unlimitedStorage`, bookmarks, notes and history, that grows without a cap. Chrome has `getBytesInUse()` and Chrome 130+ has `getKeys()`. **Likely** to matter only on large profiles, so measure first.
- The on-device summary caps its input at 4,000 characters (`features/local-summary/index.js:15`) whatever the model allows. It samples passages from the whole transcript (`condenseTranscript`, `:197-218`), so long videos are covered but thinly. Chrome's guidance (2026-11-27) says to check `inputQuota` and `measureInputUsage()` instead. **Verified** in code.
- The userscript's library pins are only as strong as the manager. Tampermonkey fixed its `@require` hash enforcement in 5.5.1 (2026-10-01) and Violentmonkey doesn't check at all. `INSTALL.md` now names 5.5.1.

**Supply chain**

- Fixed today: `minimatch` 11.0.31 fell inside GHSA-58cg-cf7x-xrp8 (published 2026-12-31, fixed in 11.0.33), and `brace-expansion` 5.0.12 inside GHSA-6jwq-xf8q-xcwh (2026-11-11, high, fixed in 5.0.13). Both were posted on the projects' own advisory pages, and the override record for `brace-expansion` had last been checked on 2026-10-05. Development tooling only.
- The `ws` advisories of 2026-12-09 and 2026-12-18 are fixed in the pinned 8.23.4. Every transitive parser with an advisory list (undici, node-forge, js-yaml, semver, adm-zip, cross-spawn) sits at or past its fix.
- `web-ext` 10.10.0 pulls `addons-linter` 10.17.0, which pins ESLint 9.39.4. ESLint 9 reached end of life on 2026-08-06, and `addons-linter` 10.18.0 (2026-12-10) still pins it. Nothing to do until Mozilla moves.
- Node 24.24.0 (2026-12-07) fixed four high CVEs in http2, TLS and crypto, and Node 26 before 26.15.1 has a critical `JSON.parse` bug (2026-12-17). `package.json` asks only for `>=24`.

**Guards that hold.** Subscribed filter lists can't carry predicate code (`core/persisted-domains.js:287-295`), which is what the Chrome Web Store's remote-interpreter rule forbids. The GitHub release notice shows only for development and sideload installs (`popup.js:3622`), as Edge's store policy requires. The site access notice and request from 4.117.0 matches Chrome's new toolbar menu (chromestatus 5168812180766720, 2026-12-03). Chrome 145's `sidePanel.close()` change and Firefox 152's end of script injection into extension pages don't touch Astra's calls.

## Architecture Assessment

- **Quality paths.** Auto Max Quality's `apply` (`ytkit-main.js:1387-1412`) has two branches: the quality list through `pickBest`, and a `getAvailableQualityLevels()` fallback (`:1409`) that never reaches `pickBest`. A per-context choice the user made goes through `applyContextQuality` (`:1541`) and should stay as chosen, and Audio Only (`:2391-2423`) picks the cheapest tier on purpose. The upscaled-tier filter belongs in one helper both Auto Max branches call, keyed on the player response's `adaptiveFormats[].xtags`, with the label as a fallback.
- **Caption layer.** Dual subtitles, styling, local subtitle files and the transcript viewer each read cues separately. A study mode (pause per line, replay, selectable text, CSV export) wants one cue timeline the player can be driven from. `core/transcript-service.js` and `core/transcript-index.js` already hold the cues.
- **Playlist writes.** Astra already posts Innertube `browse/edit_playlist` for Watch Later Undo with the sign-in proof header (4.117.0), but it names videos by `removedVideoId`, which can't tell two copies of one video apart. Sorting and dedupe should share its transport and tests and address entries by `setVideoId`, which `playlistMenuItemOwnership` (`ytkit.js:4341`) already reads. That write path hasn't run signed in yet, so these wait on the throwaway-account sitting.
- **On-device AI.** `core/local-ai.js` wraps `LanguageModel`. Chrome's Prompt API now takes image and audio input and `responseConstraint` JSON schemas (chromestatus 5134603979063296). The video chat describes its JSON shape in prose (`core/ai-summary-artifacts.js:463`), so a malformed answer costs the user a reply.
- **Small platform wins.** `scheduler.yield()` (Chrome 129+, Firefox 142+) can replace the two `setTimeout(0)` yields in `core/transcript-index.js:222` and `ytkit.js:36638`, with the timeout kept for Chrome 120 to 128. Firefox 163 (2027-01-12) adds an IntersectionObserver `delay` option, which the passed-over observer (`features/passed-over/index.js:109`) could use.
- **Tests.** The userscript manager smoke pinned Violentmonkey 2.47.0 (`scripts/userscript-manager-fixtures.json:8`, moved to 2.50.0 on 2027-01-02). AMO's stable is 2.50.0 (2026-10-26), and the 2.50.7 beta (2026-12-20) scopes `GM_cookie` to the script's own domains, so the smoke tests a manager people no longer get. ScriptCat 1.6.0 beta (2026-12-28) isolates GM APIs from the page and isn't covered at all.
- **Accessibility, languages, offline.** Unchanged since 2026-12-22: focus, contrast and forced-color coverage pass, 11 complete locales, local backup and restore. Screen reader evidence still needs a person (`Roadmap_Blocked.md`). New text from the items below needs all 11 catalogues. Two papers point at accessible features Astra could build on its own parts: ViDscribe (arXiv 2603.14662) for described frames on demand, and cue-aware captions for deaf, hard-of-hearing and ADHD learners (arXiv 2603.15977).
- **The other categories.** Observability stays local by design. The popup's health card copies or saves a diagnostic log (`popup.html:374-375`), and the side-panel stats item below makes it cheaper to read. Migration needs no new machinery for these items: the settings load merges new defaults into an existing bag (`ytkit.js:5334-5340`), so an on-by-default switch like the Super Resolution skip reaches current users on update, which is why that item carries a Recommend line. Distribution still waits on the store entries in `Roadmap_Blocked.md`, with the AMO note updated this pass. Docs follow from the generated settings reference. Mobile and multi-user are outside the boundaries (see Rejected Ideas).
- **Upgrade path.** Chrome 159 is stable (2026-12-17 security update) and 160 is in early rollout. Firefox 163 ships 2027-01-12. Firefox removed the `trial.ml` API on 2026-12-14, which Astra never used, so local AI on Firefox stays out.

## Rejected Ideas

- **Shared keyless AI proxy** (discussion #53): sends transcripts through a third party, against the local-first promise.
- **Analytics, even opt-in**: breaks the no-tracking promise.
- **Accounts, cloud sync, mobile YouTube, YouTube Music, keyboard shortcuts of Astra's own, remote plugins**: outside the stated boundaries, unchanged. Firefox for Android background play (HN, 2026-01-31) falls here too, since every content script excludes `m.youtube.com`.
- **Deleting comments, chat messages and likes on myactivity.google.com** (Erasure, YouTube Activity Cleaner): a new host permission on Google account pages, and writes to the account outside YouTube.
- **Phone pairing with "link with TV code"** (SmartTube): an XL rebuild of the TV receiver for a desktop extension.
- **Whisper transcription for uncaptioned videos** (Trancy's paid tier, Transformers.js): a large model download, tab audio capture, and YouTube already captions nearly everything.
- **Firefox `browser.trial.ml`**: removed from Firefox on 2026-12-14.
- **Edge Decisions API for clickbait scores**: Canary only, behind a flag.
- **Structured clone messaging** (Chrome 148): opt-in, older Chrome ignores it, and nothing in Astra fights JSON today. Native messaging stays JSON either way.
- **A mind map view of summaries** (NoteGPT): a second rendering of the same summary for little gain.
- **Third-party emotes** (BetterTTV, 7TV): a new outside API for one community's taste, and 7TV dropped YouTube.

**Under consideration, not on the roadmap**

- Multiview for several live streams (stream-multiview, Holodex): L, and it needs several players on one page.
- Lyrics beside music videos (Genius userscript, 7,345 installs): needs a new host, and LRCLIB would be the one to ask.
- An API other extensions can call, like asbplayer's JSON-RPC: no one has asked.
- Chapters in the browser's media controls through `MediaMetadata.chapterInfo`: experimental, Chrome only, and YouTube sets its own metadata.
- `topDomains` dynamic ad rules on Chrome 145+: only worth it if a nested-frame ad request is seen slipping past `initiatorDomains`.
- A local activity log for parents: only useful with a settings lock, and Astra isn't a parental control.
- PocketTube's multi-column deck: a second home page, not a setting.

**Outside review (2027-01-01).** Two reviewers from other model families read the drafts blind, one with the code and one with the documents only. Each claim was checked against the code or the source before anything changed. These held and changed the plan:

- The Firefox item had the wrong premise. The three core data categories were already required, so the real gap is the optional settings data and the automatic download path.
- Playlist writes have to address entries by `setVideoId`, and the quality fallback at `ytkit-main.js:1409` skips `pickBest`.
- Edge's watermark is four code points, and Edge leaves constrained answers unmarked.
- The summary sampler already covers the whole transcript, and the Summarizer's types can't express Q&A.
- A toast can't carry the history Undo, and the chat frame loads no regex guard.
- Watch Page Tabs already covers half the sidebar idea.
- Locales, private-window stores and keyboard access were missing from most items. The rules now sit once at the top of the roadmap section.

Two fixes landed from it (see the summary). Two objections didn't hold. A required data category wouldn't add a new consent prompt, because the install prompt already lists required categories in every build. And the update feeds are signed (the selector and known-breakage feeds). What lags is the release channels, which the product map now says.

## Sources

**Platform and policy**
- https://blog.youtube/news-and-events/new-features-to-help-creators/
- https://developer.chrome.com/docs/extensions/whats-new
- https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
- https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- https://developer.chrome.com/docs/extensions/reference/api/userScripts
- https://developer.chrome.com/docs/modern-web-guidance/guides/built-in-ai/summarizer
- https://developer.chrome.com/docs/ai/writer-api
- https://developer.chrome.com/docs/ai/proofreader-api
- https://chromestatus.com/api/v0/features/5134603979063296
- https://chromestatus.com/api/v0/features/5168812180766720
- https://developer.chrome.com/blog/cws-policy-updates-2026
- https://developer.chrome.com/docs/webstore/program-policies/policies
- https://developer.chrome.com/blog/structured-clone-messaging
- https://chromereleases.googleblog.com/2026/12/stable-channel-update-for-desktop_01147941507.html
- https://learn.microsoft.com/en-us/microsoft-edge/web-ai/prompt-api
- https://learn.microsoft.com/en-us/microsoft-edge/web-ai/decisions-api
- https://learn.microsoft.com/en-us/legal/microsoft-edge/extensions/developer-policies
- https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- https://extensionworkshop.com/documentation/publish/distribute-manifest-versions/
- https://blog.mozilla.org/addons/2026/04/23/webextensions-api-changes-firefox-149-152/
- https://blog.mozilla.org/addons/2026/07/23/firefox-153-webextensions-api-updates/
- https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/163
- https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
- https://developer.mozilla.org/en-US/docs/Web/API/MediaMetadata/chapterInfo
- https://github.com/mozilla-firefox/firefox/commit/705c285b61b42c2757289757b3dee17a0a7b0d06
- https://www.tampermonkey.net/changelog.php?show=dhdg
- https://github.com/violentmonkey/violentmonkey/releases/tag/v2.50.7
- https://addons.mozilla.org/api/v5/addons/addon/violentmonkey/versions/?page_size=5
- https://github.com/scriptscat/scriptcat/releases/tag/v1.6.0-beta
- https://github.com/yt-dlp/yt-dlp/issues/14923
- https://github.com/yt-dlp/yt-dlp/pull/15050
- https://github.com/yt-dlp/yt-dlp/issues/15433
- https://github.com/yt-dlp/yt-dlp/issues/18197
- https://learn.microsoft.com/en-us/windows/ai/apis/text-watermarking
- https://developer.chrome.com/docs/ai/summarizer-api
- https://raw.githubusercontent.com/LuanRT/YouTube.js/main/src/core/managers/PlaylistManager.ts

**Competitors and adjacent projects**
- https://chromewebstore.google.com/detail/hoombieeljmmljlkjmnheibnpciblicm
- https://www.lingosive.com/en/blog/language-reactor-pricing
- https://www.lingosive.com/en/blog/migaku-pricing
- https://www.trancy.org/pricing
- https://raw.githubusercontent.com/asbplayer/asbplayer/HEAD/README.md
- https://raw.githubusercontent.com/rsimmons/subadub/HEAD/README.md
- https://raw.githubusercontent.com/Nitrino/easysubs/HEAD/README.md
- https://raw.githubusercontent.com/Olexify/Kitsumi/HEAD/README.md
- https://raw.githubusercontent.com/dobladov/youtube2Anki/HEAD/README.md
- https://chromewebstore.google.com/detail/cdcpabkolgalpgeingbdcebojebfelgb
- https://glasp.co/pricing
- https://notegpt.io/pricing
- https://tubeonai.com/best-ai-youtube-summarizers/
- https://harpa.ai/pricing
- https://www.recall.it/pricing
- https://docs.readwise.io/reader/docs/faqs/videos
- https://chromewebstore.google.com/detail/ytcfilter/mnldnbhgfocmkehnlkeanlhfmopepnko
- https://livetl.app/hyperchat
- https://livetl.app/livetl/about
- https://raw.githubusercontent.com/LiveTL/LiveTL/main/apps/YtcFilter/src/ts/ytcf-logic.ts
- https://chromewebstore.google.com/detail/betterttv/ajopnjidmegmdimjlfnijceegpefgped?hl=en
- https://addons.mozilla.org/api/v5/addons/addon/7tv-extension/?lang=en-US
- https://raw.githubusercontent.com/daichan132/Youtube-Live-Chat-Fullscreen/HEAD/README.md
- https://raw.githubusercontent.com/LunarWerxs/YTSort/HEAD/README.md
- https://raw.githubusercontent.com/mustafacicek-eee/youtube-playlist-multiselect/HEAD/README.md
- https://raw.githubusercontent.com/cfgerr/plsort/HEAD/README.md
- https://raw.githubusercontent.com/PoomGamerE/YouTube-Playlist-Deduper/HEAD/README.md
- https://raw.githubusercontent.com/dancormier/Youtube-Playlist-Organizer/HEAD/README.md
- https://raw.githubusercontent.com/elmusleh/independent-youtube-playlist-manager/HEAD/README.md
- https://raw.githubusercontent.com/vickmu/yt-algo-detox/HEAD/README.md
- https://raw.githubusercontent.com/sayzard/youtube-history-quick-delete/HEAD/README.md
- https://raw.githubusercontent.com/Life-Experimentalist/Youtube-Keystrokes-Blocker/HEAD/README.md
- https://raw.githubusercontent.com/Arzuparreta/remove-multi-titles-yt/HEAD/README.md
- https://raw.githubusercontent.com/CPT-Dawn/Chrono/HEAD/README.md
- https://raw.githubusercontent.com/awesome-scripts/awesome-userscripts/HEAD/README.md
- https://api.greasyfork.org/en/scripts/by-site/youtube.com.json?per_page=100&sort=total_installs
- https://api.greasyfork.org/en/scripts/537017.json
- https://getcoldturkey.com/features/
- https://freedom.to/premium
- https://github.com/futo-org/grayjay-android/issues/244
- https://github.com/yuliskov/SmartTube/issues/4625
- https://raw.githubusercontent.com/TeamNewPipe/NewPipe/HEAD/doc/README.md

**Community and reviews**
- https://old.reddit.com/comments/1yr0e7d/
- https://old.reddit.com/comments/1yi8871/
- https://old.reddit.com/comments/1yurz29/
- https://hn.algolia.com/api/v1/items/48299753
- https://hn.algolia.com/api/v1/items/49528895
- https://hn.algolia.com/api/v1/items/47655392
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=youtube-shorts-block&score=1&page_size=50&lang=en-US
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=youtube-recommended-videos&score=3&page_size=50&lang=en-US
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=youtube-high-definition&score=1&page_size=50&lang=en-US
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=youtube-addon&score=1&page_size=50&lang=en-US
- https://addons.mozilla.org/api/v5/ratings/rating/?addon=sponsorblock&score=1&page_size=50&lang=en-US
- https://chromewebstore.google.com/detail/nmmicjeknamkfloonkhhcjmomieiodli/reviews

**Security**
- https://github.com/isaacs/minimatch/security/advisories/GHSA-58cg-cf7x-xrp8
- https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-6jwq-xf8q-xcwh
- https://github.com/websockets/ws/security/advisories/GHSA-8862-65x6-997w
- https://nodejs.org/en/blog/release/v24.24.0
- https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability
- https://eslint.org/version-support/
- https://github.com/mozilla/web-ext/releases/tag/10.10.0

**Research**
- https://arxiv.org/abs/2603.14662
- https://arxiv.org/abs/2603.15977
- https://arxiv.org/abs/2604.19424
- https://arxiv.org/abs/2606.14780
- https://arxiv.org/abs/2612.32483
- https://arxiv.org/abs/2504.09835

## Open Questions

None block prioritization. Two defaults need the maintainer's eye before they ship: whether Auto Max Quality should skip upscaled tiers by default (the roadmap item recommends yes), and whether a Firefox download without the optional data grant should go out with the companion's own format and quality (recommended) or ask first. The signed-in checks, store listings and release signing wait on the maintainer in `Roadmap_Blocked.md`.
