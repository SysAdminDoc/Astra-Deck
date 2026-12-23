# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P0)

- [ ] P0: Close the empty cells ads leave on YouTube's new feed grid
  Why: Zero-Ad hides the ad but not its card, so Home shows blank cells, often in the first spot.
  Evidence: Seen live on 2026-12-22 (four empty 390 by 297 cells). `extension/early.css:15` expects `#content`, which the new cards don't have. Every card on a signed-in Home and Subscriptions page used the new markup. `OsaSoft/youtube-better-subscriptions` PR 320 fixed the same change.
  Touches: `extension/early.css`, `extension/core/zero-ad-dom.js`, `extension/ytkit.js:35969` and `:35972` (bulk select outlines the nested card twice), a new fixture beside `tests/fixtures/feed-card-layouts-2026-10.html`, `YTKit.user.js` sync.
  Acceptance: With a real or injected ad slot as a direct child of `ytd-rich-item-renderer`, the card takes no space in both markups. Bulk select draws one outline per card. A test against the new fixture fails on today's rule and passes after.
  Complexity: S

- [ ] P0: Stop Redirect Shorts looping when YouTube sends the Short back
  Why: The switch is on by default, and a bounced Short reloads forever.
  Evidence: YouTube returned 13 of 129 `/watch` requests for Shorts to `/shorts/`. Forcing every request to bounce looped the page for a full 35-second test. `redirectShorts` at `extension/ytkit.js:12191-12225` keeps no memory. `lawrencehook/remove-youtube-suggestions` PR 284 solved it with a 10-second memory.
  Touches: `extension/ytkit.js`, a new redirect test, `YTKit.user.js` sync.
  Acceptance: A Short that comes back within 10 seconds of its redirect is retried once, then left to play in the Shorts player. Other Shorts still redirect. The forced-bounce run settles in two tries.
  Complexity: S

- [ ] P0: Replace dead AI defaults and send each provider its own model
  Why: Gemini can't work on defaults today, OpenAI's default stops on 2027-01-14, and picking Anthropic or Ollama sends them an OpenAI model name.
  Evidence: Google shut `gemini-2.0-flash` down on 2026-06-01 (replacement `gemini-3.6-flash`). OpenAI retires `gpt-4o-mini` in favor of `gpt-6-luna`, which refuses `max_tokens`. `extension/core/credential-vault.js:24`, `extension/ytkit.js:34129-34142` and `:34207-34247`.
  Touches: `extension/core/credential-vault.js`, `extension/ytkit.js`, `extension/background.js:503`, `extension/core/settings-schema.js:891`, `extension/default-settings.json:611`, settings migration, 11 locales, README reference, `tests/ai-credential-custody.test.js`, `tests/ai-summary-integration.test.js`.
  Acceptance: One table holds each provider's default model and known retirement date. Switching provider switches the model unless the user typed their own. Stored copies of the exact old defaults migrate, custom names don't. GPT-6 gets `max_completion_tokens`, Ollama keeps `max_tokens`. The first text block is read, wherever it sits. An empty or cut-off reply shows a failure with its cause, and an unknown model says so.
  Complexity: M

### Now (P1)

- [ ] P1: Replace the Reddit panel with a link that works
  Why: The panel shows "The credentials were rejected. Check the key in Settings" to everyone, for a feature with no key.
  Evidence: Reproduced in the running extension. Reddit's search endpoint returned 403 to the extension's signed-out request. `extension/ytkit.js:33040-33090`, `extension/core/failure-copy.js:112`.
  Touches: `extension/ytkit.js`, `extension/core/data-flow.js:217`, `extension/background.js:1156`, manifest host list, privacy and permission docs, 11 locales.
  Acceptance: The feature adds one link on the watch page that opens Reddit's search for the current video in a new tab. No request leaves the extension, and the Reddit host permission is gone from every build.
  Complexity: S

- [ ] P1: Move SponsorBlock and DeArrow failover to a host that answers
  Why: When the main host fails, the second try waits out a full timeout and fails too.
  Evidence: `https://sponsorblock.kavin.rocks` timed out on every try on 2026-12-22, `https://api.sponsor.ajay.app` answered every time. `extension/core/settings-schema.js:634`, `extension/features/sponsorblock/index.js:13`, `extension/features/dearrow/index.js:13`.
  Touches: those files, `extension/default-settings.json:344`, `extension/ytkit.js:4907`, `extension/core/data-flow.js:56`, settings migration, locales, README reference, `docs/privacy-policy.md`.
  Acceptance: `api.sponsor.ajay.app` is the default second host, stored copies of the old default migrate, and a test with the main host down gets segments from the new one. Retest the old mirror on three separate days. Drop its host permission if it stays down.
  Complexity: S

- [ ] P1: Say what a 403 means when there's no key, starting with Ollama
  Why: The free, private AI option looks broken on first use because Ollama refuses browser extensions until one variable is set.
  Evidence: `AllowedOrigins()` in Ollama's `envconfig/config.go` lists no extension origin. `OLLAMA_ORIGINS` appears nowhere in this repo. `extension/core/failure-copy.js:112` turns every 401 and 403 into "check the key".
  Touches: `extension/core/failure-copy.js`, `extension/ytkit.js`, `extension/popup.html` provider form, 11 locales, `README.md`.
  Acceptance: A 403 from the local provider names `OLLAMA_ORIGINS` and the exact value for this browser, with a copy button. Features without a key never mention one. A missing key links to the form that sets it.
  Complexity: S

- [ ] P1: Give Settings Profiles the controls its description promises
  Why: Turning it on does nothing a user can see.
  Evidence: `extension/ytkit.js:30945-31100` publishes an object and draws no controls. README repeats the promise.
  Touches: `extension/features/settings-panel/index.js`, `extension/ytkit.js`, 11 locales, a new panel test.
  Acceptance: With the setting on, the panel shows a profile picker with save, apply, rename and delete. Applying one updates live settings, offers undo, and survives a reload.
  Complexity: M

- [ ] P1: Show the Watch Time totals
  Why: The tracker records time and never displays it.
  Evidence: `getStatsHtml()` at `extension/ytkit.js:20626` has no caller.
  Touches: `extension/ytkit.js`, `extension/features/settings-panel/index.js`, 11 locales, a new test.
  Acceptance: The setting's panel row shows today, the last 7 days and all time, updates while a video plays, and has a reset with undo.
  Complexity: S

- [ ] P1: Let people set Per-Channel Intro/Outro times on the watch page
  Why: The feature skips saved times, but nothing can save one.
  Evidence: `_setOffsets` at `extension/ytkit.js:36978-37070` has no caller, and the description names a menu that doesn't exist.
  Touches: `extension/features/channel-intro-outro/index.js` (new), `extension/ytkit.js`, module registration, 11 locales, a new test.
  Acceptance: A button by the channel name opens a small form with intro and outro times, each with "use current time" and clear. Saved times skip on that channel's next video and nowhere else.
  Complexity: S

- [ ] P1: Cover the AI entry points the two AI switches miss
  Why: Hide Ask AI and Hide AI Summary are on by default, so anything they miss reads as broken.
  Evidence: `extension/ytkit.js:12770-12793` covers only the watch page and search summary rows. Control Panel issues 369 and 394 report the live chat summary and the new search entry.
  Touches: `extension/ytkit.js`, `extension/features/live-chat/index.js`, `extension/core/selectors.js`, `tests/ai-surfaces.test.js`.
  Acceptance: The search box entry, its suggestion rows, the live chat summary banner, the Shorts player's Ask button and the description summary are hidden. Pinned chat messages, past searches and normal suggestions stay. Each selector comes from a captured page.
  Complexity: M

- [ ] P1: Add "Hide Home Feed"
  Why: It's the first option in Unhook (1 million Chrome users), and Astra has no equivalent.
  Evidence: No setting among the 513 blanks Home. Redirect Home to Subscriptions is the nearest. Control Panel issue 351 asks for the same.
  Touches: `extension/ytkit.js`, `extension/core/settings-schema.js`, `extension/default-settings.json`, 11 locales, README reference.
  Acceptance: Off by default. When on, Home shows the search bar, the sidebar and one line with a "Show feed this time" button. Nothing flashes before it hides. Other pages are unchanged.
  Complexity: S

- [ ] P1: Hide the "Most relevant" shelf in Subscriptions
  Why: It pushes the newest uploads down a feed people open for newest first.
  Evidence: Seen on a signed-in page. ImprovedTube issues 3658 (+12) and 3668 (+9). `extension/features/home-subs-css/index.js:206-208` doesn't match it.
  Touches: `extension/features/home-subs-css/index.js`, `extension/core/settings-schema.js`, 11 locales, a fixture.
  Acceptance: A named, off-by-default switch removes the shelf by its position and shape, not its English title. The Shorts shelf and date groups stay.
  Complexity: S

- [ ] P1: Add switches for the new sidebar's missing entries
  Why: Seven entries can't be hidden: YouTube TV, YouTube Music, YouTube Kids, YouTube Labs, Podcasts, Playables and Memberships.
  Evidence: Compared live with the list at `extension/ytkit.js:8719`. All existing entries still work on the new sidebar.
  Touches: `extension/ytkit.js:8673-8719`, `extension/core/settings-schema.js`, 11 locales, a sidebar fixture.
  Acceptance: Each entry hides on both sidebars, matched by link and not by label. An entry YouTube no longer shows is marked as such in the panel.
  Complexity: S

- [ ] P1: Make first run and presets say what they change
  Why: New users pick between two build names, one of which may do nothing, and 89 settings are already on without a word.
  Evidence: `extension/popup.js:3204-3440`, `extension/popup.html:41-105`, `extension/core/policy-profile.js:104-111`.
  Touches: those files, `extension/ytkit.js` preset apply, 11 locales.
  Acceptance: First run lists what's already on in plain words, then offers presets. A build choice appears only where it changes something. Skipping one step doesn't skip the rest. Every preset lists the settings it flips on its own card, applies at once, and can be undone.
  Complexity: M

- [ ] P1: Let panel search understand how people ask
  Why: With 513 settings, search is the main way in. "hide home shorts" finds nothing unless that exact run of text exists.
  Evidence: One substring test at `extension/features/settings-panel/index.js:6235`. The popup already splits words (`extension/popup.js:97-129`). A 908-point thread complains about the layout Classic Watch Layout undoes, in words its name doesn't contain.
  Touches: `extension/features/settings-panel/index.js`, a synonym list in the schema, 11 locales, a new test.
  Acceptance: Words match in any order. English names match in every language. "old layout", "right sidebar", "autoplay", "sidebar font" and "1080p" each find the right setting in the first five results.
  Complexity: M

- [ ] P1: Make panel text boxes refuse bad values out loud
  Why: A mistyped value is saved and then silently ignored.
  Evidence: `extension/features/settings-panel/index.js:5614-5640` skips `isSettingValueValid` (`extension/core/policy-profile.js:258`).
  Touches: `extension/features/settings-panel/index.js`, 11 locales, a new test.
  Acceptance: A bad value isn't saved, the box is marked invalid for screen readers with a hint that shows the expected format, and leaving the box restores the last good value.
  Complexity: S

- [ ] P1: Keep the transcript on the line being spoken
  Why: The highlight walks off the bottom of the panel on any video longer than a screenful.
  Evidence: `_syncActiveCue` at `extension/ytkit.js:21788-21832` highlights and never scrolls. Obsidian Web Clipper follows playback and shows a way back after you scroll.
  Touches: `extension/ytkit.js`, 11 locales, `tests/transcript-panel.test.js`.
  Acceptance: The active line stays in view. Scrolling by hand pauses following and shows "Back to current line". Reduced motion jumps instead of gliding.
  Complexity: S

- [ ] P1: Put "Check for a fix" and "Report this" on the broken row
  Why: Astra knows when a feature broke and leaves the user there. The tracker has 0 open issues while several features are broken.
  Evidence: `extension/popup/diagnostics-health.js:636-670` has no action. Bisect ends with "Nothing was sent anywhere" (`extension/popup/data-flow-bisect.js:640-656`). No report link exists in `extension/`. uBlock Origin checks for updated lists before letting a user file a report.
  Touches: those files, `.github/ISSUE_TEMPLATE/`, 11 locales.
  Acceptance: A broken row offers a one-time signed list refresh, then opens a GitHub form with the feature, version and browser filled in. The user sees all of it first and nothing is sent by the extension. Private settings and video IDs never appear.
  Complexity: M

- [ ] P1: Clear the 2026-12-22 `domutils` advisories and retire two old stand-ins
  Why: Two high advisories will stop the release gate, and two local stubs answer problems that no longer exist.
  Evidence: `npm audit` reports 7 high on 2026-12-22, all in the `web-ext` chain, from GHSA-67qx-9g9r-35qr and GHSA-42h4-gpjh-8xhf (fixed in 4.1.0). `node-forge` 1.4.1 fixed the advisory behind the `adbkit` stub. The `deepmerge` advisory was withdrawn 2026-11-16.
  Touches: `package.json`, `package-lock.json`, `scripts/dependency-overrides.json`, `scripts/npm-stubs/`, `tests/dependency-review-policy.test.js`.
  Acceptance: `npm audit` reports 0 high, `npm run check:firefox` gives the same result as before, and both stubs are removed or carry a current reason.
  Complexity: S

- [ ] P1: Tell userscript users about the browser's own permission switch
  Why: On current Chrome, Edge and Brave a userscript silently does nothing until it's on.
  Evidence: Tampermonkey's FAQ Q209. `README.md:125-142` doesn't mention it.
  Touches: `README.md`, `docs/`.
  Acceptance: The install steps name the "Allow User Scripts" toggle, where it is, and what it looks like when it's off, with one picture.
  Complexity: S

### Next (P2)

- [ ] P2: Offer the classic sidebar and an A to Z channel list
  Why: The December sidebar folds everything into menus, and people with hundreds of channels can't find one.
  Evidence: r/youtube thread 1ynlbkj. YouTubeTweak v3.2.0 ships the old sidebar. Control Panel issue 386.
  Touches: a new `extension/features/` module, `extension/core/settings-schema.js`, 11 locales, a sidebar fixture.
  Acceptance: Two off-by-default switches. One keeps sections open in the old order, one sorts subscribed channels by name. Both work after navigation and leave keyboard focus order intact.
  Complexity: M

- [ ] P2: Put video titles back in Roboto
  Why: YouTube's condensed Marquee title font is hard for some people to read, and Astra's font setting changes the whole site or nothing.
  Evidence: `"YouTube Marquee", Roboto` seen live. `uiFontFamily` at `extension/ytkit.js:8784`. `WesselKroos/youtube-ambilight` issue 387.
  Touches: `extension/ytkit.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: A title-only font choice with Roboto, system and the existing readable stack, applied to feed cards, the watch title and the sidebar.
  Complexity: S

- [ ] P2: Hide the seek chip and keep the time visible while seeking
  Why: The new chip covers the picture, and the clock disappears just when it's needed.
  Evidence: `.ytp-unified-seek-wrapper` was on every watch page checked. Control Panel issue 392.
  Touches: `extension/ytkit.js`, `extension/core/settings-schema.js`, 11 locales, a player fixture.
  Acceptance: One switch hides the chip, one keeps the time and title on screen during a seek. Both work in fullscreen.
  Complexity: S

- [ ] P2: Put popup-only settings in the panel
  Why: Twelve settings have no row in the main panel.
  Evidence: The four Per-Context Quality values, the Wellbeing break and daily cap, `wheelSeekStepSec`, `alternativeFrontendInstance`, `autoSubtitleLang`, `channelLandingTab`, `openThumbnailButton` and `subscriptionAiTags` have no entry in `extension/ytkit.js`.
  Touches: `extension/ytkit.js`, `extension/features/settings-panel/index.js`, 11 locales.
  Acceptance: Each shows under its parent feature with the right control and range, uses the validation item above, and search finds it.
  Complexity: M

- [ ] P2: Fix the popup's "settings on" count and clipped language picker
  Why: The popup claims 171 of 490 settings are on when 89 are.
  Evidence: `isToggleEnabled` at `extension/popup/schema-overview.js:993-1007` counts any non-empty value. `#languageSelect` is 138 pixels wide with 196 pixels of text.
  Touches: `extension/popup/schema-overview.js`, `extension/popup.css`.
  Acceptance: Only switches are counted, a fresh profile shows the real number, and the longest language name fits in all 11 locales.
  Complexity: S

- [ ] P2: Rewrite the developer-worded descriptions
  Why: About 55 descriptions name internals (APIs, selectors, storage) instead of what the user gets.
  Evidence: Read across `extension/_locales/en/messages.json` on 2026-12-22, for example `disableSpaNavigation`, `tokenThemeBridge`, `storageQuotaLRU`, `selectorHealthPanel` and `audioHighPass`.
  Touches: `extension/ytkit.js` fallbacks, 11 locales, `scripts/generate-locales.js`, README reference.
  Acceptance: Each says what changes on screen and when to use it, in two sentences or fewer, in every language. Descriptions of the three half-connected features match what ships.
  Complexity: M

- [ ] P2: Correct the "Live" label and translate preset names
  Why: The sidebar's Live entry reads "Active" in Spanish, French, Italian, Japanese and others.
  Evidence: `feature_guideHide_live_name` in those locale files. `getActiveSettingsProfileLabel()` near `extension/features/settings-panel/index.js:1927` returns English.
  Touches: 11 locales, `scripts/generate-locales.js`, `extension/features/settings-panel/index.js`.
  Acceptance: Live uses YouTube's own word in each language, and preset names follow the display language.
  Complexity: S

- [ ] P2: Add a "New since your last version" filter
  Why: Updates add settings nobody hears about.
  Evidence: All 513 settings carry a `since` version that no screen reads. FrankerFaceZ marks unseen settings the same way.
  Touches: `extension/features/settings-panel/index.js`, `extension/core/persisted-domains.js`, 11 locales.
  Acceptance: After an update the panel shows a count and a filter for settings newer than the last version seen. Opening the filter clears the count. New installs see none.
  Complexity: S

- [ ] P2: Re-check the autoplay switch after turning it off
  Why: One click two seconds after load is never verified.
  Evidence: `extension/ytkit.js:28281-28308`. ImprovedTube PR 4580 reports YouTube ignoring early clicks. It worked in the one live run here, so this is Likely, not reproduced.
  Touches: `extension/ytkit.js`, a new test.
  Acceptance: The switch is read back after each click and retried for up to 10 seconds. A user who turns autoplay back on by hand isn't overruled on that video.
  Complexity: S

- [ ] P2: Notice when SponsorBlock, DeArrow or Return YouTube Dislike is also installed
  Why: Two copies skip, retitle and count on the same page, and nobody is told.
  Evidence: No detection exists in `extension/features/sponsorblock/`, `dearrow/` or `return-dislike/`. Dark Reader marks the page and checks for another copy's mark before it starts (`src/inject/dynamic-theme/index.ts`).
  Touches: those three modules, `extension/features/settings-panel/index.js`, 11 locales.
  Acceptance: When the other extension's page elements appear, Astra's version steps aside for that page and its row says why, with a button to use Astra's anyway.
  Complexity: M

- [ ] P2: Hide recommendations you've already passed over
  Why: Home repeating the same videos drew 2,082 and 733 points in two December threads.
  Evidence: r/youtube threads 1yka3tj and 1ygkj0p. No code counts how often a card was shown.
  Touches: `extension/features/video-hider/index.js`, `extension/core/storage.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: Off by default. A video on screen in a set number of separate visits without a click is hidden from Home. Counts stay local, expire, are capped, and can be cleared. Subscriptions and search aren't touched.
  Complexity: M

- [ ] P2: Choose where Shorts are hidden
  Why: One switch covers feeds and always exempts search, channels and playlists.
  Evidence: `removeAllShorts` at `extension/ytkit.js:12085`. Control Panel issue 187 (+4).
  Touches: `extension/ytkit.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: Separate choices for Home, Subscriptions, search, related videos and channel pages. Current behavior is the default for existing users.
  Complexity: M

- [ ] P2: SponsorBlock: skip once, and land a moment early
  Why: Rewinding into a segment throws you out again, and the first word after a skip gets cut.
  Evidence: `ajayyy/SponsorBlock` issues 1997 (+13) and 543 (+12), both open. Neither exists in `extension/features/sponsorblock/index.js`.
  Touches: `extension/features/sponsorblock/index.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: A segment skipped once plays if the user seeks back into it. A buffer from 0 to 3 seconds moves the landing point. Defaults keep today's behavior.
  Complexity: M

- [ ] P2: On-device Q&A: notice a full context, stop on close, answer in the user's language
  Why: Long chats lose earlier answers without notice, a closed panel keeps the model running, and a German user can get English.
  Evidence: `extension/ytkit.js:38200-38242` and `:38375`, `extension/features/local-summary/index.js:391`, Chrome's Prompt API page.
  Touches: those files, `extension/core/local-ai.js`, `extension/core/failure-copy.js`, 11 locales.
  Acceptance: Overflow shows a note and offers a fresh chat. Closing the panel aborts the prompt. Input and output languages are declared, with a plain message when the model doesn't support one.
  Complexity: M

- [ ] P2: Stop loading code for features that are off
  Why: Every YouTube page parses 1.5 MB of features that are off by default.
  Evidence: Default-off features are 1,500,822 of 2,588,236 bytes in `extension/ytkit.js`. 275 features are still inline (`scripts/monolith-peel-baseline.json`).
  Touches: `extension/ytkit.js`, new `extension/features/*/index.js` modules, `scripts/generate-runtime-bootstrap.js`, manifest lists, `YTKit.user.js` sync.
  Acceptance: Chat comment styling, the watch page restyle, the transcript viewer, Reaction Sender and Spaced Review load only when on. `ytkit.js` drops by at least 300 KB and the startup benchmark's parse time doesn't rise.
  Complexity: L

- [ ] P2: Cut the README down to what a visitor needs
  Why: Install steps sit inside 1,514 lines, 662 of them generated settings tables.
  Evidence: `README.md:484-1145`.
  Touches: `README.md`, `scripts/generate-settings-reference.js`, links that point at README anchors.
  Acceptance: What a visitor needs fits in the first 250 lines, which say plainly that Astra is free, has no account and collects nothing. The settings reference is generated into collapsed sections at the end, and every in-app link still lands on the right setting.
  Complexity: S

### Later (P3)

- [ ] P3: Add a Focus and Explore switch to the page
  Why: Presets buried in settings get set once and forgotten.
  Evidence: In a three-week study of 46 people (SwitchTube), being able to switch scored highest for control and satisfaction. It didn't cut viewing time, so don't claim that.
  Touches: `extension/ytkit.js`, Settings Profiles, 11 locales.
  Acceptance: Needs Settings Profiles and Hide Home Feed first. An optional top-bar button flips between two saved profiles without a reload and shows which one is active.
  Complexity: M

- [ ] P3: Add a Wellbeing reminder that builds up slowly
  Why: Pop-ups lose their effect quickly.
  Evidence: The "Can't Stop" study (104 people, 7 days) found gradual visual friction held its ratings longest. `extension/features/digital-wellbeing/index.js:395-432` has pop-ups only.
  Touches: `extension/features/digital-wellbeing/index.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: An optional style dims the page in steps as the break or daily cap nears, never below readable contrast. The daily cap gains a short snooze.
  Complexity: M

- [ ] P3: Captions: skip auto-generated ones, and shift late ones
  Why: Some viewers want real captions or none, and badly timed ones can't be fixed.
  Evidence: Auto-generated detection already exists (`extension/features/subtitles/index.js:132`). No timing offset exists.
  Touches: `extension/features/subtitles/index.js`, `extension/ytkit-main.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: One switch leaves captions off when the only track is auto-generated. A per-video offset moves captions up to 10 seconds either way in tenths and resets on the next video.
  Complexity: M

- [ ] P3: Accept a ranked list of audio languages
  Why: Caption language takes an ordered list, audio takes one.
  Evidence: `preferredAudioLang` at `extension/core/settings-schema.js:922`.
  Touches: `extension/core/settings-schema.js`, `extension/core/audio-track.js`, 11 locales.
  Acceptance: `ja, en` picks the first available track in order. A single stored code works as before.
  Complexity: S

- [ ] P3: Hide the channel watermark without losing captions
  Why: The logo sits over the picture for the whole video.
  Evidence: No code targets `.iv-branding`. Control Panel issue 382 shows that removing the element also removes fullscreen captions.
  Touches: `extension/ytkit.js`, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: The logo is invisible and can't be clicked, and captions stay put in fullscreen.
  Complexity: S

- [ ] P3: Let pitch follow playback speed
  Why: Musicians and some listeners dislike stretched audio.
  Evidence: `preservesPitch` appears nowhere in `extension/`. YouTubeTweak v3.2.0 ships it.
  Touches: `extension/ytkit.js` speed features, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: One switch, applied to every video element including after navigation, off by default.
  Complexity: S

- [ ] P3: Keep channels you already follow off Home
  Why: Home then becomes a place to find something new.
  Evidence: No setting does this. Subscription Groups already reads the channel list.
  Touches: `extension/features/video-hider/index.js`, `extension/features/subscription-groups/index.js`, 11 locales.
  Acceptance: Off by default, Home only, and the hide reason names the rule.
  Complexity: S

- [ ] P3: Add Play All to a channel's Videos, Shorts and Live tabs
  Why: YouTube removed the easy way to play a channel through.
  Evidence: `RobertWesner/YouTube-Play-All` exists for this alone. Astra has Play All only for groups (`extension/features/subscription-groups/index.js:2699`).
  Touches: `extension/ytkit.js` or a new module, `extension/core/settings-schema.js`, 11 locales.
  Acceptance: One button per tab opens that tab's uploads as a playlist. It's hidden when the channel has none.
  Complexity: S

- [ ] P3: Import settings from other YouTube extensions
  Why: UnTrap users are leaving over price and rebuild everything by hand.
  Evidence: 32 of its 50 newest low-star Firefox reviews mention paying. Astra reads only its own, BlockTube and ChannelSieve files. Export formats of the others haven't been checked.
  Touches: `extension/popup.js:4173`, a new mapping module, fixtures made from real exports, 11 locales.
  Acceptance: Export files made with real installs of Unhook, UnTrap, ImprovedTube and Control Panel are the fixtures. Each supported file shows a preview of what maps and what doesn't, then applies with undo. A tool with no export is named in the docs.
  Complexity: L

- [ ] P3: Raise the Firefox floor to 153
  Why: It drops two workarounds and no supported desktop version.
  Evidence: Mozilla's version list shows release 162.0.2 and ESR 153.9.0. `scripts/manifest-patch.js:11` says 142. `docs/platform-api-adoption.md:18-20`.
  Touches: `scripts/manifest-patch.js`, `extension/background.js:674-693`, `docs/platform-api-adoption.md`, `README.md`.
  Acceptance: Cookie handoff binds to `documentId` on both browsers, the old fallback is gone, and `npm run check:firefox` passes.
  Complexity: M

- [ ] P3: Run the userscript smoke test in a Chromium browser too
  Why: Chromium has its own permission switch and load timing for userscripts, and the smoke test never runs there.
  Evidence: `README.md:129`. `scripts/userscript-manager-fixtures.json:8,21` pins older managers than users run.
  Touches: `scripts/smoke-userscript-managers.js`, `scripts/userscript-manager-fixtures.json`, `README.md`.
  Acceptance: The script installs and starts in Tampermonkey on Chromium with the switch on, both managers are on current stable versions, and "Tested with" matches.
  Complexity: M

- [ ] P3: Delete eight helpers nothing calls
  Why: They read like working features to anyone tracing the code.
  Evidence: In `extension/ytkit.js`: `_evictOldest`, `_downloadVideo`, `_findWatchLaterMenuItem`, `_hasNext`, `importAllSettings`, `getFirstRunStatus` with `setFirstRunStatus`, and `disableAll`.
  Touches: `extension/ytkit.js`, tests that name them, `YTKit.user.js` sync.
  Acceptance: Each is confirmed unused across `extension/`, `userscript/` and `tests/`, then removed.
  Complexity: S

- [ ] P3: Update the store checklist and the Deno steps
  Why: Both will be wrong within a year.
  Evidence: Chrome's 2026-12-16 post changes the Privacy form and ends API v1 on 2027-06-30 (`docs/cws-submission-checklist.md:321-351`). `yt-dlp` issue 17799 tracks Deno's end, and `README.md:360-376` gives two different Node versions.
  Touches: `docs/cws-submission-checklist.md`, `README.md`, the companion's runtime text.
  Acceptance: The checklist covers the new categories, the required policy URL and API v2. The README names one Node version and says which runtimes stay supported.
  Complexity: S
