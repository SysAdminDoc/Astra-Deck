# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

### Now (P1)

- [ ] P1: Tell the user when youtube.com access is withheld
  Why: a user who sets Astra's site access to "On click" or "On specific sites" gets an extension that does nothing on YouTube and never says why. Chrome is weighing On-Click as the default for every newly installed extension that asks for host access (chromestatus 5107498989256704, status Proposed, no milestone yet), which would make this the first run for every new Chrome install. Firefox users can already withhold or revoke host access in the add-ons manager.
  Evidence: https://chromestatus.com/api/v0/features/5107498989256704 ("newly installed extensions requesting host permissions will default to Only when you click the extension"); https://developer.chrome.com/docs/extensions/reference/api/permissions (`permissions.request` "can also be used to request required permissions that were withheld by the user", and `permissions.addHostAccessRequest` from Chrome 133, which takes a `tabId` or `documentId`). In the code, `popup.js` reads `host_permissions` only to refuse revoking them (`getManifestRequiredHostPermissions`, used at `popup.js:1633`), and the only `permissions.contains` calls (`background.js:1858`, `core/optional-host-permissions.js:144`) cover optional AI and list origins.
  Touches: `extension/background.js` (check `https://*.youtube.com/*` with `permissions.contains` at startup and on `permissions.onAdded` and `onRemoved`; on `tabs.onUpdated`, while access is withheld, call `addHostAccessRequest({ tabId, pattern: 'https://*.youtube.com/*' })` where it exists, since the manifest has no `tabs` permission and `tab.url` stays hidden), the first-run badge in `_handleFirstInstall` (`background.js:1114`) and `clearFirstRunPending` (`popup.js:3369`), which both write the same badge, `extension/popup.html` and `popup.js` (a banner beside `#optional-host-banner` with a Grant button that calls `permissions.request` from the click), `_locales/*/messages.json` in all 11 languages, and a unit test with stubbed `permissions`, `tabs` and `action` APIs.
  Recommend: put the check in the background worker and give one function ownership of the badge, with withheld access ranked above the first-run dot, because opening the popup clears the first-run badge today and would wipe the warning with it. Show the same state as a popup banner. Feature-detect `addHostAccessRequest` and fall back to the badge alone. Run the check in Firefox too.
  Acceptance: the unit test covers withheld at startup, granted later, revoked later, and the popup opened and closed without granting (the badge stays). Live, in Playwright's full Chromium with site access set to "On click" on `chrome://extensions`, the badge shows on a YouTube tab and the popup names the problem; setting access back to all sites clears the badge and a reload gets Astra's panel back. Chrome's own grant dialog can't be clicked from Playwright, so the Grant button's `permissions.request` call is covered by the unit test.
  Complexity: M

### Next (P2)

- [ ] P2: Tell ZIP installs when a newer release is out
  Why: GitHub ZIP installs have no `update_url` and nothing in the extension reads `release-channels.json`, so they learn about a release only by visiting GitHub. Today that leaves them on whatever they installed, including 4.115.0's broken popup. Firefox XPIs aren't affected, since they update through `updates.json`.
  Evidence: `extension/manifest.json` has no `update_url`. `background.js:1437` fetches the signed known-breakage feed (`feature-disable-feed.csv`) at most every 6 hours while Known-Breakage Notices is on, which is the default and is disclosed in `docs/privacy-policy.md`. The selector list is not a fit: selector auto-refresh is off by default (`selectorAutoRefresh: false`, `extension/ytkit.js:5222`).
  Touches: `feature-disable-feed.csv` and `scripts/sign-remote-feeds.js` (a `# astra-latest: <version>` line written at GitHub release time, inside the signed body), `extension/core/feature-disable-feed.js` (read that line), `extension/background.js` (compare it with `runtime.getManifest().version`), `popup.html` and `popup.js` (a dismissible notice linking the release page), settings schema and locales (its own switch, on by default), `docs/privacy-policy.md` (one sentence that the existing feed also carries the newest version).
  Recommend: put the version on a comment line of the known-breakage feed, because it adds no request and no new origin, and older installs already skip `#` lines (`feature-disable-feed.js:157`). Don't add it to the `# astra-feed:` envelope line: its pattern is anchored (`feature-disable-feed.js:256`), so an extra key would make older installs reject the whole feed. Show the notice only when `management.getSelf()` reports `installType` "development" or "sideload" (no permission needed), since store copies update themselves. No separate GitHub API check.
  Acceptance: an unpacked install whose version is behind the feed's latest line shows the notice once per version, the switch turns it off, turning Known-Breakage Notices off stops it too, a store-type install never shows it, a feed without the line still parses on the old and new code, and the unit test covers older, equal, newer and malformed versions.
  Complexity: M

- [ ] P2: Sign the Watch Later write with the page's SAPISIDHASH
  Why: `_editWatchLater` (`extension/features/watch-later/index.js:636`, behind the Workbench's Undo) posts Innertube `browse/edit_playlist` with cookies but no `Authorization` header. Signed-in Innertube writes normally carry one, which yt-dlp builds in `_get_sid_authorization_header`. It's the only Innertube write in the code, so it's probably failing quietly for signed-in users.
  Evidence: https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/youtube/_base.py (`_get_sid_authorization_header`, lines 826-843: one `SAPISIDHASH`, `SAPISID1PHASH` and `SAPISID3PHASH` part per cookie present, each the SHA-1 of the time, the cookie and the origin, with a `u` part added when a user session ID is known; lines 918-924 split `DATASYNC_ID` into the delegated and user session IDs, and lines 993-1002 send `X-Goog-PageId`, `X-Goog-AuthUser` and `X-Origin`). `watch-later/index.js:628-668` (`_innertubeConfig`, `_editWatchLater`). The background proxy forwards `Authorization` only to AI and local origins, so the header has to be added in the page.
  Touches: `extension/features/watch-later/index.js`, a small shared helper that mirrors yt-dlp (the three cookie hashes through `crypto.subtle`, the user session part from `ytcfg` `DATASYNC_ID`, plus `X-Origin`, `X-Goog-AuthUser` and, for a brand account, `X-Goog-PageId` from the delegated session ID), and a unit test with a fixed clock and cookies.
  Recommend: send the write as a same-origin page fetch with the header, not through `EXT_FETCH`, because the cookies and `ytcfg` are already on the page and the proxy would need a YouTube exception. The bulk-save P3 below reuses it. The live check is already on the signed-in sitting in `Roadmap_Blocked.md`, so this entry is done when the code and unit test land.
  Acceptance: the unit test matches yt-dlp's header for the same inputs (with and without a user session ID, with one, two and three cookies), and `_editWatchLater` sends it.
  Complexity: M

- [ ] P2: Measure whether the built-in ad rules slow playback start
  Why: from 2026-12-28 to 2026-12-31, ad-blocker users reported stalls and "Something went wrong" on YouTube (uBlockOrigin/uAssets #30157), and a Hacker News reply blames blocked ad beacons for tripping YouTube's buffering. `extension/rules/zero-ads.json` blocks `youtube.com/api/stats/ads`, `youtube.com/ptracking`, `get_midroll_info` and five ad domains on every YouTube page, and many users run Astra beside uBlock Origin or Brave Shields. No report names Astra yet.
  Evidence: https://github.com/uBlockOrigin/uAssets/issues/30157; https://hn.algolia.com/api/v1/items/50925327.
  Touches: `extension/rules/zero-ads.json`, the pause and restore path in `extension/background.js` (`reconcileZeroAdPause`, around line 298, which turns the ruleset back on when no pause record exists), a new `scripts/measure-playback-start.js` on the Playwright Chromium the other smokes use.
  Recommend: time from navigation to the first `requestVideoFrameCallback` on the main video while `.ad-showing` is absent (the way `core/player.js:414` waits for a frame), not `currentTime > 0`, which a resume seek or a pre-roll can satisfy. Turn the rules off through the existing pause so the worker doesn't re-enable them mid-run, and confirm the ruleset state before each trial. Run ten public videos, three times each, with the rules on and off, plus one run with uBlock Origin loaded beside Astra, and log timeouts separately. A signed-out result is a baseline, not proof for signed-in users. If the ruleset adds more than a second at the median, drop the two beacon rules first, since they hide no visible ad.
  Acceptance: a dated result in this entry's place in `CHANGELOG.md` and, if needed, a rules change with the before and after numbers.
  Complexity: M

- [ ] P2: Show Return YouTube Dislike's archived counts
  Why: RYD's API now returns `archivedLikes` and `archivedDislikes`, the last real counts it recorded from YouTube in early 2022, and RYD's own extension started showing them in PR #1441 (merged 2026-12-26). Astra keeps likes, dislikes, views and rating and drops the new fields.
  Evidence: https://github.com/Anarios/return-youtube-dislike/pull/1441; https://returnyoutubedislike.com/docs/fetching ("The last like and dislike counts recorded from YouTube in early 2022. Both fields are left out when there are none"); https://returnyoutubedislikeapi.com/votes?videoId=kxOuG8jMIgI (both fields present, read 2026-12-31).
  Touches: `extension/features/return-dislike/index.js:209-216` (keep the two fields in the record and its cache), the dislike tooltip, `_locales/*/messages.json` (one string), the return-dislike unit test.
  Recommend: add one tooltip line, "Recorded in early 2022: X likes, Y dislikes", shown only when both fields are numbers, because that's when the counts were taken and a tooltip line costs no space on the bar.
  Acceptance: with both fields the tooltip shows the line, with either one missing, non-numeric or absent from a cached record it doesn't, zero counts show as zero, and nothing else in the tooltip changes.
  Complexity: S

- [ ] P2: Hide comment GIFs and image attachments
  Why: YouTube comments can now carry GIFs and images, and Rein v4.7.8 added "Hide comment GIFs and memes". Astra's comment controls don't touch attachments.
  Evidence: https://github.com/lawrencehook/remove-youtube-suggestions/releases/tag/v4.7.8; Rein's `src/content-script/main.css:143-146` targets `ytw-comment-image-attachment-view-model` and `.ytwCommentImageAttachmentViewModelHost`. No shipped string mentions GIFs or comment images.
  Touches: a new hook in `extension/core/selector-packs/comments.js` with both names (then regenerate `selector-packs.json` through `scripts/build-selector-asset.js`, never by hand), the comment feature group in `extension/ytkit.js` (a switch whose rule is built from `getSurfaceHookSelectorChain`, `core/selectors.js:1220`, so a refreshed selector list can repair a rename), `extension/core/settings-schema.js`, `_locales/*/messages.json`.
  Recommend: one switch that hides the attachment and leaves the comment text, because the text is usually the point and a collapsed gap reads better than a hidden comment.
  Acceptance: on a video whose comments carry a GIF, the switch hides the attachment, the text stays, turning it off brings the image back without a reload, and a selector asset with a renamed hook hides the renamed fixture without a code change.
  Complexity: S

- [ ] P2: Treat a null from `GM_addElement` as a failed page-world injection
  Why: `injectMainWorld` (`userscript/host.js:1538-1545`) sets `data-astra-deck-userscript` whatever `GM_addElement` returns. Tampermonkey's changelog says `GM_addElement` now returns null on failure, so a blocked injection (a strict page CSP, a manager setting) looks like success and the page-world features just don't run.
  Evidence: https://www.tampermonkey.net/changelog.php ("Reworked GM_addElement to always return the created element and null in case of failure").
  Touches: `userscript/host.js` (check the return, set the marker only after the page-world code reports in, record the failure for Copy diagnostics), then `npm run refresh:extension` to regenerate the four records, plus one unit test.
  Recommend: report the failure once in the diagnostics bundle and a single notice instead of retrying with a plain inline `script` element, because YouTube's CSP and Trusted Types would block that too when `GM_addElement`, the manager's own way around the page CSP, has already failed.
  Acceptance: the unit test with a stub that returns null leaves the marker unset and puts the failure in diagnostics, and the manager smoke still passes.
  Complexity: S

### Later (P3)

- [ ] P3: Run the manager smoke against Tampermonkey 5.6's inline install
  Why: Tampermonkey's 5.6 beta adds an "inline" install method and makes it the default "(Chrome 152+ no longer handles .user.js URLs)". 5.5.1 stable still installs from the `.user.js` link (the smoke passed that way on Chromium 161 on 2026-12-24), but the smoke finds the install page by its `/ask.html` address, which inline mode may change, and `INSTALL.md:17-19` and `README.md:72` tell users to click that link.
  Evidence: https://www.tampermonkey.net/changelog.php?show=gcal.
  Touches: `scripts/userscript-manager-fixtures.json` (a beta entry in `chromiumManagers` with its own id, version, size and SHA-256 pins), `readManagerFixtures` in `scripts/smoke-userscript-managers.js` (lines 165-167 accept exactly one Chromium manager, id `tampermonkey`, so it has to allow a named stable and beta pair), `installUserscriptChromium` and `installUrlPattern` there, the fixture tests in `tests/zero-ad.test.js` (the count at line 262 and the rejection cases at lines 278-292), and the install steps in `INSTALL.md` and `README.md` if the route changes.
  Recommend: add the beta as a second, named Chromium fixture now, because finding out before 5.6 reaches stable leaves time to rewrite the install steps. If inline mode needs a different click, document Tampermonkey's install-from-URL box as the fallback.
  Acceptance: the smoke installs and runs the userscript under both 5.5.1 and the 5.6 beta, the fixture tests still reject a bad pin, or the install docs and the smoke are updated to the route that works.
  Complexity: S

- [ ] P3: Pass `samplingMode` to the on-device Prompt API
  Why: Chrome 160 (stable 2027-01-05) lets the Prompt API set output variety, and transcript Q&A wants the most predictable answers it can get.
  Evidence: https://chromestatus.com/api/v0/features/6325545693478912 ("configure language model output variety and creativity in the Prompt API").
  Touches: `extension/core/local-ai.js` (`create`, lines 141-168), the transcript Q&A caller, and its unit test.
  Recommend: ask for the most predictable mode only when the browser reports the option, and change nothing elsewhere, because older Chrome may reject an option it doesn't know.
  Acceptance: on Chrome 160 the session is created with the option, on Chrome 159 it's created without it, and both answer.
  Complexity: S

- [ ] P3: Give the custom accent color to the new `chip-shape` chips
  Why: YouTube is moving feed and search chips to `chip-shape` inside `chip-bar-view-model`. The dark theme already colors them by class (`html[dark] .ytChipShapeActive`, `extension/ytkit.js:9595`), but the custom accent rule only names the old chip, `yt-chip-cloud-chip-renderer[selected]` (`buildAccentColorCss` in `extension/features/theme-css/index.js:71-82` and its fallback at `ytkit.js:26468`), so a selected new chip doesn't take the user's accent.
  Touches: `features/theme-css/index.js`, the `ytkit.js` fallback, `tests/features/theme-css.test.js`, and `features/home-subs-css/index.js:384-385`, which may need the same check.
  Recommend: add `.ytChipShapeActive` beside the old selector in both accent rules instead of replacing it, because both chip types are live and YouTube rolls these out unevenly. Confirm on a live page that the selected `chip-shape` carries that class first.
  Acceptance: with a custom accent on, the selected chip takes the accent on both chip types, in light and dark.
  Complexity: S

- [ ] P3: Hide the channel banner and the new channel video backdrop
  Why: Control Panel for YouTube has a Hide channel banners switch, and its v1.44.0 made it cover the channel page's new video backdrops too. Astra has neither.
  Evidence: https://github.com/insin/control-panel-for-youtube/releases/tag/v1.44.0; its `page.js` at that tag hides `#page-header-banner`, `.ytPageHeaderViewModelBackground` and `.ytPageHeaderViewModelVideoBannerSpacer` on `ytd-browse[page-subtype="channels"]` (https://raw.githubusercontent.com/insin/control-panel-for-youtube/v1.44.0/page.js). Control Panel has no license on GitHub, so take the element names as leads and write Astra's own rules. No shipped string mentions a channel banner, header art or backdrop.
  Touches: a new hook in `extension/core/selector-packs/profile.js` (regenerated into `selector-packs.json`), the channel page group in `extension/ytkit.js` (a rule built from that hook), `core/settings-schema.js`, `_locales/*/messages.json`, and a capture of a channel that serves the backdrop.
  Recommend: one "Hide channel banner and backdrop" switch, with the element names checked against a live capture first, because the backdrop is new and Control Panel also restores the header spacing it changes.
  Acceptance: on a channel with a banner and one with a backdrop, the switch hides both and leaves the name, handle, subscribe button and tabs where they were.
  Complexity: S

- [ ] P3: Hard mode for the Daily Watch Limit
  Why: the Shorts limit can block outright or allow snoozes (`shortsDailyLimitMode`), but the overall Daily Watch Limit (`dwDailyCapMin`) only shows an overlay you can snooze or dismiss until tomorrow. Intentional YT advertises "enforce-able daily watch limits", and a dismiss button defeats the point for people who asked for a limit.
  Evidence: https://github.com/manasdotio/intentional-yt; `extension/features/digital-wellbeing/index.js` (the cap overlay at lines 494-498 offers "Dismiss Until Tomorrow" and a snooze, Escape dismisses any unlocked overlay at line 369, and the midnight rollover at line 455 clears only the Shorts overlay).
  Touches: `features/digital-wellbeing/index.js`, `core/settings-schema.js`, `_locales/*/messages.json` (reuse the Shorts mode strings where they fit), the wellbeing unit test.
  Recommend: copy the Shorts design, a mode setting with "Block" and "Allow snoozes", defaulting to snoozes, because users already know it from the Shorts limit and existing installs keep today's behavior. In Block mode, show the overlay locked, ignore an earlier dismissal or snooze from the same day, and clear it at the rollover.
  Acceptance: in Block mode, reaching the cap pauses the video, and Dismiss, Escape, a reload, a new video and switching modes after an earlier dismissal all leave it blocked until local midnight, when it clears. The snooze mode behaves as it does today.
  Complexity: M

- [ ] P3: Capture the four surfaces the 2026-12-24 polish pass didn't reach
  Why: the light-theme and hover work for these shipped in 4.113.0 (`a079a6a7`). On 2026-12-24 the release note, both context menus and the AI Summary and Q&A dialogs were captured in both themes, and their three focus and field-edge failures were fixed for 4.115.0. These four weren't reached.
  Where: live chat enhancements (`extension/live-chat.js`, `live-chat.css`; the popout `/live_chat?is_popout=1&v=jfKfPfyJRdk` works signed out), the Subscription Groups manager, the SponsorBlock UI (it has no skip notice on purpose, `features/sponsorblock/index.js:557`; pick a video from a `skipSegments/<4-hex prefix>` answer), and the Digital Wellbeing prompts (cap overlay: `dwWatchTimeToday` set to today with 600 s and `dwDailyCapMin: 1`; break: `dwBreakIntervalMin: 1` and 60 s of play).
  Leads from source, not yet rendered: the default `.ytkit-sb-channel-chip` (`extension/ytkit.js:26748`) is `#a7f3d0` on a 14% green wash with no light rule, probably near 1.2:1. SponsorBlock segments set `pointer-events: none` (`features/sponsorblock/index.js:779`), so their `title` tooltip never shows. Subscription Groups' light focus ring `rgba(124,58,237,.42)` works out near 1.96:1 and Wellbeing's dark one `rgba(137,180,250,.2)` near 1.6:1, unless the surface system overrides them.
  Acceptance: each surface captured headless in light and dark (default, hover, focus, disabled, empty, error), with what's wrong fixed. The 2026-12-24 harness (contrast through every ancestor's opacity, forced pseudo states over CDP, a text sweep) is worth rebuilding in `scripts/` if this comes up again.
  Complexity: M

- [ ] P3: Comment Danmaku, timestamped comments scrolling across the video
  Why: from the 2026-12-26 Greasy Fork survey. [YouTube Danmaku](https://greasyfork.org/scripts/599648) (MIT) flies comments across the picture like Niconico or Bilibili. Astra Deck has nothing like it.
  Where: Comment Timestamps on the Progress Bar (`commentTimestampMarkers` in `extension/ytkit.js`) already reads the top comments and every timestamp link in them. The lines around each link (`_lineAround`) are the danmaku text, so this is an overlay on top of data the extension already fetches.
  Recommend: build it as a separate switch, off by default, that reuses `_fetchStamps` and flies each linked line right to left at its time, capped at about 4 lanes and 12 on screen. Reusing the fetch keeps it to one extra overlay and no new requests. The risk is clutter over the picture, so the cap and an opacity setting matter more than speed. Fallback: show the lines as a short fade-in caption at the top of the player instead of scrolling them.
  Acceptance: on a video with timestamp comments, lines appear at their times, pause with the video, clear on seek and on a new video, and never cover the control bar.
  Complexity: M

- [ ] P3: Spoiler Shield, blur titles and thumbnails that match your words
  Why: from the 2026-12-26 Greasy Fork survey. [YouTube Spoiler Blocker](https://greasyfork.org/scripts/609347) (MIT) and [script 606203](https://greasyfork.org/scripts/606203) blur cards whose title matches a list of words (a show, a team, a game) until you hover them. Astra Deck's keyword filters hide cards outright, which loses the video when you only wanted to avoid the title.
  Where: the keyword filter path that already matches card titles in `extension/ytkit.js` (search for the feed keyword filter and `markCardHidden`). A blur is a second outcome for the same match.
  Recommend: add a "Blur instead of hide" list beside the existing keyword filter rather than a new matcher, because the title matching, card selectors and selector-pack upkeep are already there. Blur the thumbnail and title with CSS, reveal on hover or focus, and also blur the watch page title when the current video matches. Fallback if sharing the matcher gets tangled: a standalone list using the same card selectors.
  Acceptance: a word on the list blurs matching cards on Home, Search, the watch sidebar and Shorts shelves, hover or Tab focus shows them, and nothing else is touched.
  Complexity: M

- [ ] P3: Save several videos to a playlist at once
  Why: from the 2026-12-26 Greasy Fork survey. Several recent scripts add checkboxes to cards and a "Save selected" button. YouTube only saves one video at a time.
  Where: card selectors in the selector packs; Innertube `browse/edit_playlist` from the page, with the body `_editWatchLater` already builds (`extension/features/watch-later/index.js:636`) and the `SAPISIDHASH` header from the P2 above, since cookies alone likely aren't enough for a signed-in write. YouTweak v3.2.0 went the other way, saving one video to several playlists from one Save dialog (https://github.com/dark495x/YouTweak/releases/tag/v3.2.0).
  Recommend: add a "Save to playlist" action to the existing Bulk Card Actions picker (`bulkCardActions`, `extension/ytkit.js:33030`) instead of a second select mode, saving through `edit_playlist` with `addedVideoId` actions in one request, because the picking already exists and one request per batch is kinder to rate limits than replaying the Save dialog per card. PocketTube sells multiselect save-to-playlist on playlist pages to its patrons only (https://addons.mozilla.org/api/v5/addons/addon/pockettube-youtube-playlist/). Do it after the SAPISIDHASH item, which it depends on. It needs a signed-in check, so test with one of the test Google accounts in the store. Fallback: open the native Save dialog for each selected video in turn.
  Acceptance: signed in, pick 5 cards on Home, save them to an existing playlist, and the playlist shows all 5; signed out the button doesn't appear.
  Complexity: L


