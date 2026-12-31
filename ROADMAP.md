# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

### Now (P1)

- [ ] P1: Tell the user when youtube.com access is withheld
  Why: a user who sets Astra's site access to "On click" or "On specific sites" gets an extension that does nothing on YouTube and never says why. Chrome is weighing On-Click as the default host access for new installs (chromestatus 5107498989256704, status Proposed, no milestone yet: newly installed extensions would default to "On-Click" unless the user picks all sites), which would make this the normal first run for every store install.
  Evidence: https://chromestatus.com/api/v0/features/5107498989256704; https://developer.chrome.com/docs/extensions/reference/api/permissions (`permissions.request` "can also be used to request required permissions that were withheld by the user", and `permissions.addHostAccessRequest` from Chrome 133). In the code, `popup.js` reads `host_permissions` only to refuse revoking them (`getManifestRequiredHostPermissions`, used at `popup.js:1633`), and the only `permissions.contains` calls (`background.js:1858`, `core/optional-host-permissions.js:144`) cover optional AI and list origins.
  Touches: `extension/background.js` (check `https://*.youtube.com/*` with `permissions.contains` at startup and on `permissions.onAdded` and `onRemoved`, set a badge, call `addHostAccessRequest` where it exists), `extension/popup.html` and `popup.js` (a banner beside `#optional-host-banner` with a Grant button that calls `permissions.request` from the click), `_locales/*/messages.json` in all 11 languages, and a unit test with a stubbed `permissions` API.
  Recommend: put the check in the background worker and show it in two places, the toolbar badge and a popup banner, because the badge is the only thing a user sees before opening anything. Feature-detect `addHostAccessRequest` and fall back to the badge alone. Firefox users can revoke host access in the add-ons manager too, so run the check there as well.
  Acceptance: in Playwright Chromium with site access switched to "On click", the badge shows, the popup names the problem and its Grant button restores access, after which the badge clears and a YouTube reload gets Astra's panel back. With access granted, nothing changes.
  Complexity: M

### Next (P2)

- [ ] P2: Tell ZIP installs when a newer release is out
  Why: GitHub ZIP installs have no `update_url` and nothing in the extension reads `release-channels.json`, so they learn about a release only by visiting GitHub. Today that leaves them on whatever they installed, including 4.115.0's broken popup.
  Evidence: `extension/manifest.json` has no `update_url`. `background.js:1423` already fetches `selector-packs.json` from `raw.githubusercontent.com` at most every 6 hours.
  Touches: `selector-packs.json` and the script that writes its `assetVersion` (add a `latestRelease` field, filled at GitHub release time), `extension/background.js` (compare it with `runtime.getManifest().version`), `popup.html` and `popup.js` (a dismissible notice linking the release page), settings schema and locales (a switch, on by default, named in the README's privacy section), `docs/privacy-policy.md`.
  Recommend: carry the version in the signed selector list the extension already fetches, because it adds no request and no new origin, so the no-tracking promise holds as written. Show it only when `management.getSelf()` reports `installType` "development" or "sideload", since store copies update themselves. Fallback: a disclosed daily `api.github.com/repos/SysAdminDoc/Astra-Deck/releases/latest` check behind the same switch.
  Acceptance: an unpacked install whose version is behind the feed's `latestRelease` shows the notice once per version, the switch turns it off, a store-type install never shows it, and the unit test covers older, equal, newer and malformed versions.
  Complexity: M

- [ ] P2: Sign the Watch Later write with the page's SAPISIDHASH
  Why: `_editWatchLater` (`extension/features/watch-later/index.js:636`, behind the Workbench's Undo) posts Innertube `browse/edit_playlist` with cookies but no `Authorization` header. Signed-in Innertube writes normally carry `SAPISIDHASH`, which yt-dlp builds in `_get_sid_authorization_header`. It's the only Innertube write in the code, so it's probably failing quietly for signed-in users.
  Evidence: https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/youtube/_base.py; `watch-later/index.js:628-668` (`_innertubeConfig`, `_editWatchLater`). The background proxy forwards `Authorization` only to AI and local origins, so the header has to be added in the page.
  Touches: `extension/features/watch-later/index.js`, a small shared helper (SHA-1 of `<unix seconds> <SAPISID> https://www.youtube.com` through `crypto.subtle`, also sending `X-Origin` and `X-Goog-AuthUser` from `ytcfg`), and a unit test with a fixed clock and cookie.
  Recommend: send the write as a same-origin page fetch with the header, not through `EXT_FETCH`, because the cookie and `ytcfg` are already on the page and the proxy would need a YouTube exception. The bulk-save P3 below can reuse it. Check the result in the signed-in sitting (`Roadmap_Blocked.md`).
  Acceptance: the unit test matches yt-dlp's hash for the same inputs, and signed in, Workbench Undo puts a removed video back in Watch Later.
  Complexity: M

- [ ] P2: Measure whether the built-in ad rules slow playback start
  Why: from 2026-12-28 to 2026-12-31, ad-blocker users reported stalls and "Something went wrong" on YouTube (uBlockOrigin/uAssets #30157), and a Hacker News reply blames blocked ad beacons for tripping YouTube's buffering. `extension/rules/zero-ads.json` blocks `youtube.com/api/stats/ads`, `youtube.com/ptracking`, `get_midroll_info` and five ad domains on every YouTube page. No report names Astra yet.
  Evidence: https://github.com/uBlockOrigin/uAssets/issues/30157; https://hn.algolia.com/api/v1/items/50925327.
  Touches: `extension/rules/zero-ads.json`, `extension/manifest.json` (`declarative_net_request`), a new `scripts/measure-playback-start.js` on the Playwright Chromium the other smokes use.
  Recommend: time first frame (`video.currentTime > 0` after navigation) on ten public videos with the ruleset on and off, three runs each, signed out, because that settles it in about an hour and either result is useful. If the ruleset adds more than a second at the median, drop the two beacon rules first, since they hide no visible ad.
  Acceptance: a dated result in this entry's place in `CHANGELOG.md` and, if needed, a rules change with the before and after numbers.
  Complexity: M

- [ ] P2: Show Return YouTube Dislike's archived counts
  Why: RYD's API now returns `archivedLikes` and `archivedDislikes`, the real counts from before YouTube hid dislikes in late 2021, and RYD's own extension started showing them in PR #1441 (merged 2026-12-26). Astra keeps likes, dislikes, views and rating and drops the new fields.
  Evidence: https://github.com/Anarios/return-youtube-dislike/pull/1441; https://returnyoutubedislikeapi.com/votes?videoId=kxOuG8jMIgI (both fields present, read 2026-12-31).
  Touches: `extension/features/return-dislike/index.js:209-216` (keep the two fields), the dislike tooltip, `_locales/*/messages.json` (one string), the return-dislike unit test.
  Recommend: add one tooltip line, "Before December 2021: X likes, Y dislikes", shown only when both fields are numbers, because the counts are only meaningful for older videos and a tooltip line costs no space on the bar.
  Acceptance: on a pre-2022 video the tooltip shows the archived line, on a newer one it doesn't, and a missing or non-numeric field changes nothing.
  Complexity: S

- [ ] P2: Hide comment GIFs and image attachments
  Why: YouTube comments can now carry GIFs and images, and Rein v4.7.8 added "Hide comment GIFs and memes". Astra's comment controls don't touch attachments.
  Evidence: https://github.com/lawrencehook/remove-youtube-suggestions/releases/tag/v4.7.8; Rein's `src/content-script/main.css:143-146` targets `ytw-comment-image-attachment-view-model` and `.ytwCommentImageAttachmentViewModelHost`. No shipped string mentions GIFs or comment images.
  Touches: the comment feature group in `extension/ytkit.js` (a CSS switch beside the other comment hides), `extension/core/settings-schema.js`, `selector-packs.json` (both names, so a rename can be fixed from the feed), `_locales/*/messages.json`.
  Recommend: one switch that hides the attachment and leaves the comment text, because the text is usually the point and a collapsed gap reads better than a hidden comment.
  Acceptance: on a video whose comments carry a GIF, the switch hides the attachment, the text stays, and turning it off brings the image back without a reload.
  Complexity: S

- [ ] P2: Treat a null from `GM_addElement` as a failed page-world injection
  Why: `injectMainWorld` (`userscript/host.js:1538-1545`) sets `data-astra-deck-userscript` whatever `GM_addElement` returns. Tampermonkey 5.5.1 returns null when the element can't be added, so a blocked injection (a strict page CSP, a manager setting) looks like success and the page-world features just don't run.
  Touches: `userscript/host.js` (check the return, fall back to a `script` element with `textContent`, and record the failure for Copy diagnostics), then `npm run refresh:extension` to regenerate the four records, plus one unit test.
  Recommend: fall back once and report through the existing diagnostics bundle, because a silent failure here sends users to the issue tracker with nothing to go on.
  Acceptance: the unit test with a stub that returns null sees the fallback run and the failure in diagnostics, and the manager smoke still passes.
  Complexity: S

### Later (P3)

- [ ] P3: Run the manager smoke against Tampermonkey 5.6's inline install
  Why: Tampermonkey's 5.6 beta adds an "inline" install method and makes it the default "(Chrome 152+ no longer handles .user.js URLs)". 5.5.1 stable still installs from the `.user.js` link (the smoke passed that way on Chromium 161 on 2026-12-24), but the smoke finds the install page by its `/ask.html` address, which inline mode may change, and `INSTALL.md:17-19` and `README.md:72` tell users to click that link.
  Evidence: https://www.tampermonkey.net/changelog.php?show=gcal.
  Touches: `scripts/userscript-manager-fixtures.json` (a beta entry in `chromiumManagers` with its own id, version, size and SHA-256 pins), `scripts/smoke-userscript-managers.js` (`installUserscriptChromium`, `installUrlPattern`), and the install steps in `INSTALL.md` and `README.md` if the route changes.
  Recommend: add the beta as a second Chromium fixture now, because finding out before 5.6 reaches stable leaves time to rewrite the install steps. If inline mode needs a different click, document Tampermonkey's install-from-URL box as the fallback.
  Acceptance: the smoke installs and runs the userscript under the 5.6 beta, or the install docs and the smoke are updated to the route that works.
  Complexity: S

- [ ] P3: Pass `samplingMode` to the on-device Prompt API
  Why: Chrome 160 (stable 2027-01-05) lets the Prompt API set output variety, and transcript Q&A wants the most predictable answers it can get.
  Evidence: https://chromestatus.com/api/v0/features/6325545693478912 ("configure language model output variety and creativity in the Prompt API").
  Touches: `extension/core/local-ai.js` (`create`, lines 141-168), the transcript Q&A caller, and its unit test.
  Recommend: ask for the most predictable mode only when the browser reports the option, and change nothing elsewhere, because older Chrome may reject an option it doesn't know.
  Acceptance: on Chrome 160 the session is created with the option, on Chrome 159 it's created without it, and both answer.
  Complexity: S

- [ ] P3: Theme the selected state of the new `chip-shape` chips
  Why: YouTube is moving feed and search chips to `chip-shape` inside `chip-bar-view-model`. Astra's theme rules for the selected chip (`extension/ytkit.js:9596`, `9617`, `26468`) only target `yt-chip-cloud-chip-renderer[selected]`, so the new chips keep YouTube's colors under Astra's themes. Video Hider already handles `chip-shape` (`features/video-hider/index.js:4143`).
  Touches: those three rule blocks, plus a light and dark capture of a page that serves the new chips.
  Recommend: add the `chip-shape` selected selector beside each old one instead of replacing it, because both chip types are live and YouTube rolls these out unevenly.
  Acceptance: with a theme on, the selected chip matches the theme on both chip types in light and dark.
  Complexity: S

- [ ] P3: Hide the channel banner and the new channel video backdrop
  Why: Control Panel for YouTube has a Hide channel banners switch, and its v1.44.0 made it cover the channel page's new video backdrops too. Astra has neither.
  Evidence: https://github.com/insin/control-panel-for-youtube/releases/tag/v1.44.0. No shipped string mentions a channel banner, header art or backdrop.
  Touches: the channel page group in `extension/ytkit.js`, `core/settings-schema.js`, `selector-packs.json`, `_locales/*/messages.json`, and a capture of a channel that serves the backdrop (the selector isn't known yet).
  Recommend: one "Hide channel banner and backdrop" switch, capture first, because the backdrop is new and its element name has to come from a live page.
  Acceptance: on a channel with a banner and one with a backdrop, the switch hides both and leaves the name, handle, subscribe button and tabs where they were.
  Complexity: S

- [ ] P3: Hard mode for the Daily Watch Limit
  Why: the Shorts limit can block outright or allow snoozes (`shortsDailyLimitMode`), but the overall Daily Watch Limit (`dwDailyCapMin`) only shows an overlay with a snooze. Intentional YT advertises "enforce-able daily watch limits", and a snooze defeats the point for people who asked for a limit.
  Evidence: https://github.com/manasdotio/intentional-yt; `extension/features/digital-wellbeing/index.js`.
  Touches: `features/digital-wellbeing/index.js`, `core/settings-schema.js`, `_locales/*/messages.json` (reuse the Shorts mode strings where they fit), the wellbeing unit test.
  Recommend: copy the Shorts design, a mode setting with "Block" and "Allow snoozes", defaulting to snoozes, because users already know it from the Shorts limit and existing installs keep today's behavior.
  Acceptance: in Block mode, reaching the cap pauses the video and the overlay has no snooze until midnight, and the snooze mode behaves as it does today.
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
  Recommend: build it as a select mode toggled from a small button on feed pages, saving through `edit_playlist` with `addedVideoId` actions in one request, because one request per batch is faster and kinder to rate limits than replaying the Save dialog per card. Do it after the SAPISIDHASH item, which it depends on. It needs a signed-in check, so test with one of the test Google accounts in the store. Fallback: open the native Save dialog for each selected video in turn.
  Acceptance: signed in, pick 5 cards on Home, save them to an existing playlist, and the playlist shows all 5; signed out the button doesn't appear.
  Complexity: L


