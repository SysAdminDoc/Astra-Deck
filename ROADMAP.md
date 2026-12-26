# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

### Later (P3)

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
  Where: card selectors in the selector packs; Innertube `browse/edit_playlist` with the page's own signed-in session (the same-origin request carries the cookies, so no token handling in the extension).
  Recommend: build it as a select mode toggled from a small button on feed pages, saving through `edit_playlist` with `addedVideoId` actions in one request, because one request per batch is faster and kinder to rate limits than replaying the Save dialog per card. It needs a signed-in check, so test with one of the test Google accounts in the store. Fallback: open the native Save dialog for each selected video in turn.
  Acceptance: signed in, pick 5 cards on Home, save them to an existing playlist, and the playlist shows all 5; signed out the button doesn't appear.
  Complexity: L


