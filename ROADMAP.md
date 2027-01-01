# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

From the 2027-01-01 research pass (`RESEARCH.md`). Items that need a signed-in YouTube account for their last check still land here, and that check joins the throwaway-account sitting in `Roadmap_Blocked.md`.

### P1

- [ ] P1: Keep Auto Max Quality off YouTube's AI-upscaled "Super resolution" tiers
  Why: since late 2025 YouTube upscales uploads below 1080p, and Astra's best-tier pick chooses the upscaled stream over the real upload.
  Evidence: YouTube's blog (2025-10-29) says upscaled tiers are labeled "super resolution" in settings. A live probe on 2027-01-01 of `0N1_0SUGlDQ` found `paygatedQualityDetails.paygatedIndicatorText: "Super resolution"` on 1080p and 720p, with `xtags` `CgcKAnNyEgEx` (`sr=1`) on their formats, while 480p is the upload. On `TMO4NH8HAHQ` the formats carry the tag but the quality list has no label. yt-dlp detects the tag (PR 15050), and its maintainer reopened issue 15433 to track ranking those formats last by default. `pickBest` in `extension/ytkit-main.js:1367` takes the top entry.
  Touches: `extension/ytkit-main.js` (`pickBest`, the per-context target around `:2393-2417`, the Shorts player path), `extension/core/settings-schema.js`, `extension/default-settings.json`, `extension/_locales/*`, the quality tests.
  Acceptance: with Auto Max Quality on, `0N1_0SUGlDQ` settles on 480p and `TMO4NH8HAHQ` on its highest format without the `sr` tag (read from the player response when the quality list is silent). Turning the new switch off brings back today's pick. A unit test feeds the probe's recorded quality list and formats.
  Complexity: M
  Recommend: skip upscaled tiers by default, because yt-dlp's maintainers want the same default for the same reason and "max quality" users want the real upload. The risk is a user who likes the upscale; they get one switch in the quality section. If the default should stay as it is, ship the switch off by default instead.

- [ ] P1: Make the Firefox data declaration match what the downloader sends
  Why: Firefox builds declare the download format and quality as optional `technicalAndInteraction` data, which Firefox doesn't grant by default, and nothing checks the grant before sending them to Astra Downloader.
  Evidence: Mozilla's built-in consent page (updated 2026-10-18) counts anything "handled outside the add-on or the local browser" as transmission, and lists "actions, such as saving and downloading" under `websiteActivity`. `extension/core/data-flow.js:148-157` declares the category, `extension/features/download-ui/index.js:2716-2720` builds the payload, and no file reads `permissions.getAll().data_collection`.
  Touches: `extension/core/data-flow.js`, `scripts/manifest-patch.js` output, `extension/features/download-ui/index.js` (if gated), the Firefox category test in `tests/hardening-security-and-runtime.test.js`, `docs/privacy-policy.md`, `docs/store-permission-rationale.md`.
  Acceptance: the store-safe and github-full Firefox manifests declare the category the code relies on. If the send is gated instead, a download with the grant off omits format and quality, and the download button's click asks through `permissions.request({ data_collection: [...] })`. `check:firefox` still reports 0 errors.
  Complexity: M
  Recommend: declare it as required `websiteActivity` in profiles that ship the downloader, because Mozilla's own definition names downloading and the data only moves when the user presses download. If that's not wanted, keep it optional and gate the send on the grant.

### P2

- [ ] P2: Leave creator-styled caption tracks alone when Subtitle Styling is on
  Why: Subtitle Styling forces color, background and position on every caption with `!important`, so a creator's colored or placed captions lose their layout.
  Evidence: `extension/features/subtitles/index.js:82-93`; SmartTube #4625 (15 reactions) asks for exactly these tracks to keep their styles.
  Touches: `extension/features/subtitles/index.js`, its tests.
  Acceptance: on a track whose segments carry their own inline color, or whose caption windows YouTube places away from the bottom, styling leaves color and position alone (a "Keep creator caption styles" switch, on by default). Plain tracks are styled as today. A fixture with a styled segment covers both.
  Complexity: S

- [ ] P2: Caption study mode: pause after each line, replay the line, and opt-in selectable captions
  Why: Language Reactor gives per-line pausing away free and asbplayer is built around it, while Astra's dual subtitle layer can't even be selected by a popup dictionary.
  Evidence: asbplayer README ("Automatically pause at the beginning or end of every subtitle"), Lingosive's Language Reactor page (2026-12-06), Subadub README; `extension/features/subtitles/index.js:624` sets `pointer-events: none; user-select: none`; the only auto-pause setting is `autoPauseOnSwitch`.
  Touches: `extension/features/subtitles/index.js`, `extension/core/transcript-service.js`, `extension/core/player.js`, `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: with the mode on, playback pauses at the end of each caption cue. A Replay line control seeks to the cue's start. With selectable captions on, the dual layer's text can be selected and Yomitan reads it, and clicks outside the text still reach the player. Cue timing has tests.
  Complexity: M

- [ ] P2: Save caption lines as study cards and export them as CSV
  Why: Migaku and Language Reactor Pro sell one-click cards, five open projects build them, and Astra already has the cue text, the second track and a frame grab.
  Evidence: Lingosive's Migaku page (2026-11-04), youtube2Anki and asbplayer READMEs; `anki` has 0 hits in the code; the frame grab is at `extension/ytkit.js:15567`.
  Touches: `extension/features/subtitles/index.js`, the screenshot path in `extension/ytkit.js`, the export helpers Spaced Review uses.
  Acceptance: Save line stores the sentence, the second-language line when dual subtitles are on, a link with `t=`, and an optional frame image. Export writes a CSV that Anki imports (front, back, tags), with the images in a ZIP beside it. Nothing leaves the browser.
  Complexity: M

- [ ] P2: Sort a playlist you own and save the order to YouTube, and find duplicates
  Why: five projects save a real sort and PocketTube keeps it for patrons, while Astra's Playlist Enhancer only reorders the panel on screen.
  Evidence: YTSort, Playlist Multiselect, plsort and YouTube Playlist Deduper READMEs; `extension/ytkit.js:22792` (`_applyEntryOrder`) touches only the DOM, and the code has no `ACTION_MOVE_VIDEO_AFTER`.
  Touches: `extension/ytkit.js` (Playlist Enhancer), `extension/core/innertube-session.js`, the `browse/edit_playlist` writer Watch Later Undo uses, tests.
  Acceptance: Save order on an owned playlist lists the planned moves first, sends them in batches with the sign-in proof, reads the playlist back to confirm, and Undo restores the old order. Find duplicates lists repeated videos and removes the copies the user picks. The move list has unit tests. The signed-in run joins the throwaway-account sitting.
  Complexity: M

- [ ] P2: Live chat rules by role, type and regex, a members-only view, and highlighted mentions
  Why: Astra's chat filter matches a comma list of words, while YtcFilter, HyperChat and BetterTTV filter by who's speaking and highlight what matters instead of only hiding it.
  Evidence: YtcFilter's store listing and `ytcf-logic.ts`, livetl.app/hyperchat, BetterTTV's listing ("Custom keywords targeting phrases, words, users, and chat badges"); `extension/features/live-chat/index.js:270-272`.
  Touches: `extension/features/live-chat/index.js`, `extension/live-chat.js`, `extension/live-chat.css`, `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: a rule can match author role (member, moderator, owner, verified), message type (Super Chat, membership) or a regex. A Members only switch shows only member messages. Keywords and the user's own handle can highlight a row instead of hiding it. A bad regex shows an error and doesn't throw. Rule matching has tests.
  Complexity: M

- [ ] P2: Turn off YouTube's own keyboard shortcuts one key at a time
  Why: number keys, space, M, K, J, L and F skip, mute or pause the video by accident, and Astra has no way to stop them.
  Evidence: Youtube Keystrokes Blocker README ("Disable YouTube keyboard shortcuts one by one"), the awesome-userscripts entry for Disable YouTube Hotkeys; no setting names a hotkey or shortcut.
  Touches: a new `extension/features/hotkey-blocker/` module, `extension/ytkit-main.js` if the capture has to run in the page world, `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: a list of YouTube's player shortcuts with a switch each. A blocked key does nothing on the player, and typing in search, comments and chat works as before. A test dispatches keydown events at the player and at an input.
  Complexity: S

- [ ] P2: Size on-device summaries to the model's input quota and summarize long transcripts in parts
  Why: the local summary cuts every transcript to 4,000 characters, so a long video is summarized from its first few minutes.
  Evidence: `extension/features/local-summary/index.js:15` (`MODEL_INPUT_CHARS`); Chrome's Summarizer guidance (updated 2026-11-27) says to check `inputQuota` and `measureInputUsage()`.
  Touches: `extension/features/local-summary/index.js`, `extension/core/local-ai.js`, the local summary tests.
  Acceptance: input is measured against `inputQuota`. A transcript that doesn't fit is split, each part summarized, then the parts summarized together. `QuotaExceededError` shows a plain message. A test with a stubbed quota covers the split.
  Complexity: S

- [ ] P2: Constrain the on-device video chat's JSON and strip zero-width characters from cue IDs
  Why: the chat describes its JSON shape in prose, so a malformed answer costs a reply, and Edge 158's watermark can land inside a cue ID that `trim()` keeps.
  Evidence: chromestatus 5134603979063296 (response constraints with JSON schema); Microsoft's Prompt API page (2026-11-23) on the Edge 158 watermark; `extension/core/ai-summary-artifacts.js:463` and `:131-140`.
  Touches: `extension/core/ai-summary-artifacts.js`, the chat call in `extension/ytkit.js` around `:35881`, `extension/core/local-ai.js`, tests.
  Acceptance: on the on-device path the QA schema goes in as `responseConstraint` where supported, with the current parser as the fallback. `citationsFor` drops U+200B to U+200D, U+2060 and U+FEFF before matching. A test feeds an ID with a zero-width character in it.
  Complexity: S

- [ ] P2: Tell Edge users that Comment Draft's text carries Edge's AI mark
  Why: Edge 158 adds an invisible watermark to Prompt API text, and Comment Draft types that text into a public comment.
  Evidence: Microsoft's Prompt API page (2026-11-23); `extension/features/comment-draft/index.js:180` and `:122`.
  Touches: `extension/features/comment-draft/index.js`, `extension/_locales/*`.
  Acceptance: on Edge the draft's status line says Edge marks the text as AI-written, and the mark is left in place. A run on Edge 158 records what the inserted text holds.
  Complexity: S

- [ ] P2: Remove buttons on watch history items, and remove by channel
  Why: five projects add quick history deletes, and Astra has nothing for the history page.
  Evidence: yt-algo-detox ("a visible delete button on every video and short") and youtube-history-quick-delete READMEs; nothing in the code removes history items.
  Touches: a new `extension/features/history-cleanup/` module, `extension/core/innertube-session.js`, `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: on `youtube.com/feed/history` each item gets a remove button that uses the item's own feedback token. Remove by channel takes every item from that channel on the page. Each removal waits five seconds behind an Undo toast before it's sent, since YouTube can't put a history item back. The signed-in run joins the throwaway-account sitting.
  Complexity: M

- [ ] P2: Search the titles of videos you've watched, locally
  Why: "searching your watch history is completely broken" drew 1,007 points on r/youtube, and Astra keeps watch progress but no title index.
  Evidence: old.reddit 1yurz29 (2026-12-27); Watch Progress and the Takeout importer store ids and times, not searchable titles.
  Touches: the watch progress store in `extension/ytkit.js`, an index like `extension/core/transcript-index.js`, a search box in the side panel.
  Acceptance: opt-in. Watched titles, channels and dates go into a capped local index that backup, export and Clear data include. A search finds a past video by words from its title. A storage size test pins the cap.
  Complexity: M

- [ ] P2: Check four breakages rivals shipped against Astra's versions of the same features
  Why: 2026 store reviews report these broken in rival extensions, and Astra ships all four features.
  Evidence: AMO reviews of a Shorts blocker stuck in a redirect loop (2026-12-07), a recommendations blocker that took the playlist Next and Replay buttons (2026-12-29), forced quality that never reached Shorts (2026-06-12), and volume and caption defaults that didn't stick (2026-12-14).
  Touches: a probe in `scripts/`, plus whichever of Redirect Shorts, the related-video hiders, the quality forcer or Remember Volume turns out broken.
  Acceptance: a probe run shows no loop when YouTube sends `/watch` back to `/shorts`, Next and Replay stay in a playlist with related videos and the end screen hidden, forced quality applies on `#shorts-player`, and volume and caption defaults hold across two navigations. Anything broken gets fixed in the same pass.
  Complexity: S

- [ ] P2: Skip ranges of your own, kept on this device
  Why: a SponsorBlock reviewer lost hours of marks on a 4-hour video because they can't be kept locally, and Astra has A-B Loop and SponsorBlock but no private ranges.
  Evidence: AMO SponsorBlock review (2026-06-05); no custom or local segment code. Different from the held SponsorBlock submission item in `Roadmap_Blocked.md`, since nothing is sent.
  Touches: the skip engine in `extension/features/sponsorblock/`, storage, the progress bar markers.
  Acceptance: mark a start and end on the player. Ranges persist per video, skip like SponsorBlock segments, show on the progress bar, and travel with backup and restore. Nothing is sent anywhere.
  Complexity: M

- [ ] P2: Summary presets for length, format and focus
  Why: Eightify and Recall sell these choices, and Astra's summary settings cover only the provider, model and endpoint.
  Evidence: Eightify's store listing ("Customize focus (insightful, actionable, controversial, funny), format (list or Q&A), length"), Recall's pricing page; no summary length or style setting.
  Touches: AI Video Summary in `extension/ytkit.js`, `extension/features/local-summary/index.js` (Summarizer `type` and `length`), `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: short, medium or long; bullets, paragraph or Q&A; and a focus (key points, actionable, questions) change the prompt for own-key providers and the Summarizer options on the device. The prompt builder has tests.
  Complexity: S

- [ ] P2: RSS Feed Link offers the channel's no-Shorts feed too
  Why: people mark Shorts as read by hand in their feed readers, and Astra already knows the list prefix for a channel's videos without Shorts.
  Evidence: Hacker News 48030964 (2026-05-06, 340 points); `extension/ytkit.js:15116` builds only the `channel_id` feed; `extension/features/channel-play-all/index.js:13` has the `UULF` prefix.
  Touches: RSS Feed Link in `extension/ytkit.js`, `extension/_locales/*`.
  Acceptance: on a channel page the control offers the channel feed and `feeds/videos.xml?playlist_id=UULF<id>`. A live fetch of the second returns entries with no Shorts. A test builds both URLs.
  Complexity: S

- [ ] P2: Move the Violentmonkey smoke fixture to 2.50.0
  Why: the userscript manager smoke installs Violentmonkey 2.47.0, three releases behind what AMO serves.
  Evidence: `scripts/userscript-manager-fixtures.json:8`; AMO's version list (2.50.0, 2026-10-26); the 2.50.7 beta (2026-12-20) scopes `GM_cookie` to the script's domains.
  Touches: `scripts/userscript-manager-fixtures.json`.
  Acceptance: the fixture pins 2.50.0 with its SHA-256 and size, and `scripts/smoke-userscript-managers.js` passes on it. Repeat when 2.50.7 reaches AMO.
  Complexity: S

- [ ] P2: Side panel storage stats without reading the whole database
  Why: while the side panel is open, every local storage write re-reads and serializes all of storage to count keys and bytes.
  Evidence: `extension/sidepanel.js:548` (`storage.local.get(null)`) called from the change listener at `:1000`; Chrome's StorageArea page lists `getKeys()` from Chrome 130.
  Touches: `extension/sidepanel.js`, its tests.
  Acceptance: stats come from `getBytesInUse()` and `getKeys()` where they exist, read only the settings and hidden-video keys, and redraw at most once a second on changes. Chrome 120 to 129 and Firefox keep the current fallback. A test with stubbed storage counts the calls.
  Complexity: S

### P3

- [ ] P3: A commitment lock for the hard daily cap, and weekly allowances
  Why: Cold Turkey and Freedom charge for locks and rolling allowances; Astra's hard cap (4.119.0) can be switched off in one click.
  Evidence: Cold Turkey's features page ("Allowances ... can be set for a rolling window of time or for every scheduled block, day, week or month"), Freedom's Premium page; `dwDailyCapMode` has `hard` and `snooze` only.
  Touches: `extension/features/digital-wellbeing/index.js`, `extension/core/settings-schema.js`, `extension/_locales/*`.
  Acceptance: an optional lock makes turning off the cap wait a set delay or take a typed phrase, and the cap can count per week. Tests cover the delay and the weekly reset.
  Complexity: M

- [ ] P3: A dim-to-black moment before the break reminder
  Why: a 2026 study found a plain black screen was the cue people most wanted to use against mindless scrolling.
  Evidence: arXiv 2604.19424 ("the black screen, intended as a control, elicited the greatest intention to use the app"); the break reminders are text overlays (`extension/features/digital-wellbeing/index.js`).
  Touches: `extension/features/digital-wellbeing/index.js`, settings, locales.
  Acceptance: a style option fades the player to black for two seconds before the reminder text, and honors Reduced Motion.
  Complexity: S

- [ ] P3: Keep the first title and thumbnail you saw for each video
  Why: creators rotate titles and thumbnails in A/B tests and rename videos after publishing, and one extension exists only to stop that.
  Evidence: remove-multi-titles-yt README ("remembers the first title and thumbnail you see for each video and keeps showing exactly those").
  Touches: the title pipeline shared with DeArrow and anti-translate, a capped local store.
  Acceptance: with the switch on, a video's card shows the first title and thumbnail recorded for it, DeArrow and anti-translate still win when they're on, and the store is capped and cleared with local data.
  Complexity: M

- [ ] P3: Tabbed watch sidebar
  Why: a top Greasy Fork script puts info, comments, related videos, the playlist and chat in tabs beside the player.
  Evidence: YouTube + (10,277 installs, code updated 2027-01-01).
  Touches: a new watch-page layout module beside Theater Split.
  Acceptance: the right column shows tabs for description, comments, related, playlist and chat, keeps the chosen tab across videos, and turns off cleanly.
  Complexity: M

- [ ] P3: Live chat extras: keep deleted messages visible, alternate row shading, a pinned Super Chat bar
  Why: BetterTTV and HyperChat users lean on these, and Astra can only hide Super Chats.
  Evidence: BetterTTV's listing ("Split chat lines for easy reading • See deleted links and messages"), HyperChat's settings ("The superchat bar will appear upon reload or when the next superchat arrives").
  Touches: `extension/live-chat.js`, `extension/live-chat.css`, settings, locales.
  Acceptance: each is its own switch, deleted messages show struck through instead of vanishing, and the Super Chat bar lists the last few with their amounts.
  Complexity: M

- [ ] P3: Named local playlists with no account
  Why: NewPipe, LibreTube and Invidious keep playlists on the device, and Astra has one local queue.
  Evidence: independent-youtube-playlist-manager README ("saving and organizing YouTube playlists without signing in"), NewPipe README, Invidious #1150.
  Touches: the Watch Feed store, a playlist picker, backup and restore.
  Acceptance: create, rename and delete named lists, add from any card, import a YouTube playlist into one, and play a list in order. Lists travel with backups.
  Complexity: M

- [ ] P3: An AI summary of the comments
  Why: Eightify sells a Top Comments overview in Pro.
  Evidence: Eightify's store listing.
  Touches: AI Video Summary, the comment readers in `extension/ytkit.js`.
  Acceptance: a button groups the loaded top comments into themes (praise, corrections, questions) with the user's provider or the on-device model, and says how many comments it read.
  Complexity: M

- [ ] P3: A digest of new uploads from one subscription group
  Why: TubeOnAI, Glasp and NoteGPT all meter channel digests by channel count.
  Evidence: TubeOnAI's comparison (2026-12-17), Glasp and NoteGPT pricing pages.
  Touches: `extension/features/subscription-groups/index.js`, the RSS reader, AI Video Summary.
  Acceptance: pick a group, and a digest page lists its new uploads since the last visit with a summary each, on the user's own key or the on-device model, with a per-run cap.
  Complexity: L

- [ ] P3: Describe the paused frame for blind and low-vision viewers
  Why: ViDscribe shows on-demand description and questions about a frame help these viewers, and Chrome's Prompt API now takes image input.
  Evidence: arXiv 2603.14662; chromestatus 5134603979063296; the frame grab at `extension/ytkit.js:15567`.
  Touches: `extension/core/local-ai.js`, a new control on the player, a live region.
  Acceptance: on pause, Describe sends the frame to the on-device model, reads the answer through a polite live region, and accepts one follow-up question. It's off where image input isn't available.
  Complexity: M

- [ ] P3: Highlight sound cues in captions
  Why: captions that mark non-speech cues lowered cognitive load for deaf, hard-of-hearing and ADHD learners in a 2026 study.
  Evidence: arXiv 2603.15977.
  Touches: `extension/features/subtitles/index.js`.
  Acceptance: bracketed cues such as [music] and [laughs] get their own color and size, each cue type can be turned off, and plain text is unchanged.
  Complexity: S

- [ ] P3: Show the clock time a video or playlist finishes at the current speed
  Why: Chrono does it and Astra's remaining-time display stops at a duration.
  Evidence: Chrono README ("give it a time to finish by, or the minutes you have, and it tells you the speed you need").
  Touches: Remaining Time and Playlist Duration in `extension/ytkit.js`.
  Acceptance: an option adds "ends at" in the user's locale and clock format, updated when speed changes.
  Complexity: S

- [ ] P3: Say when Age Restriction Bypass hits a stricter tier
  Why: yt-dlp's maintainers say the embed route only gets past the lowest tier.
  Evidence: yt-dlp #18197 (2026-12-06); `extension/ytkit.js:18897` uses the embed route.
  Touches: Age Restriction Bypass in `extension/ytkit.js`, locales.
  Acceptance: when the embed route fails, the notice says this video uses a stricter age tier the bypass can't open.
  Complexity: S

- [ ] P3: Yield with `scheduler.yield()` and space out the passed-over observer
  Why: the two long loops yield through `setTimeout(0)`, and the passed-over observer fires on every scroll crossing.
  Evidence: MDN `Scheduler.yield()` (Chrome 129+, Firefox 142+); Firefox 163 adds the IntersectionObserver `delay` option; `extension/core/transcript-index.js:222`, `extension/ytkit.js:36638`, `extension/features/passed-over/index.js:109`.
  Touches: those three files.
  Acceptance: both loops use `scheduler.yield()` when it exists and `setTimeout` otherwise, and the observer passes `delay: 100`. Existing tests pass.
  Complexity: S

- [ ] P3: Try the userscript in ScriptCat 1.6.0
  Why: ScriptCat's 1.6.0 beta moves GM APIs out of the page's reach, and the smoke covers only Tampermonkey and Violentmonkey.
  Evidence: ScriptCat's v1.6.0-beta release (2026-12-28); `scripts/smoke-userscript-managers.js:151-155` refuses other managers.
  Touches: `scripts/userscript-manager-fixtures.json`, `scripts/smoke-userscript-managers.js`, `INSTALL.md`.
  Acceptance: once 1.6.0 is stable, the userscript installs and runs in ScriptCat, and ScriptCat becomes an optional third fixture.
  Complexity: M

- [ ] P3: Group one creator's channels
  Why: Grayjay users asked to see a creator's main, clips and VOD channels as one (22 reactions).
  Evidence: Grayjay #244.
  Touches: `extension/features/subscription-groups/index.js`.
  Acceptance: a group can be marked as one creator, and its channels show under one name in the group's feed and digest.
  Complexity: S

- [ ] P3: Hover a caption word for its meaning and keep a word list
  Why: Language Reactor, easysubs and Kitsumi all do it, and Language Reactor charges for the saved list.
  Evidence: Language Reactor's store listing, easysubs and Kitsumi READMEs.
  Touches: the caption study mode above, `extension/core/local-ai.js` (Translator), local storage.
  Acceptance: with study mode on, hovering a word shows its translation in context from the on-device Translator or the user's key, the video pauses while it's open, and saved words are marked in later captions. Depends on the caption study mode item.
  Complexity: L

- [ ] P3: A lighter live chat for long streams
  Why: HyperChat and two chat CPU scripts (35,000 installs between them) exist because YouTube's chat gets heavy over hours.
  Evidence: livetl.app/hyperchat/about ("reduces the CPU and memory usage of the default YouTube live chat significantly"), Greasy Fork 396532.
  Touches: `extension/live-chat.js`.
  Acceptance: a switch caps the chat's kept rows and batches new ones. A two-hour stream's chat frame holds steady memory in a probe.
  Complexity: M
