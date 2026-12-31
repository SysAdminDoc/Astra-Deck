# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

### Next (P2)

- [ ] P2: Measure whether the built-in ad rules slow playback start
  Why: from 2026-12-28 to 2026-12-31, ad-blocker users reported stalls and "Something went wrong" on YouTube (uBlockOrigin/uAssets #30157), and a Hacker News reply blames blocked ad beacons for tripping YouTube's buffering. `extension/rules/zero-ads.json` blocks `youtube.com/api/stats/ads`, `youtube.com/ptracking`, `get_midroll_info` and five ad domains on every YouTube page, and many users run Astra beside uBlock Origin or Brave Shields. No report names Astra yet.
  Evidence: https://github.com/uBlockOrigin/uAssets/issues/30157; https://hn.algolia.com/api/v1/items/50925327.
  Touches: `extension/rules/zero-ads.json`, the pause and restore path in `extension/background.js` (`reconcileZeroAdPause`, around line 298, which turns the ruleset back on when no pause record exists), a new `scripts/measure-playback-start.js` on the Playwright Chromium the other smokes use.
  Recommend: time from navigation to the first `requestVideoFrameCallback` on the main video while `.ad-showing` is absent (the way `core/player.js:414` waits for a frame), not `currentTime > 0`, which a resume seek or a pre-roll can satisfy. Turn the rules off through the existing pause so the worker doesn't re-enable them mid-run, and confirm the ruleset state before each trial. Run ten public videos, three times each, with the rules on and off, plus one run with uBlock Origin loaded beside Astra, and log timeouts separately. A signed-out result is a baseline, not proof for signed-in users. If the ruleset adds more than a second at the median, drop the two beacon rules first, since they hide no visible ad.
  Acceptance: a dated result in this entry's place in `CHANGELOG.md` and, if needed, a rules change with the before and after numbers.
  Complexity: M

### Later (P3)

- [ ] P3: Capture the four surfaces the 2026-12-24 polish pass didn't reach
  Why: the light-theme and hover work for these shipped in 4.113.0 (`a079a6a7`). On 2026-12-24 the release note, both context menus and the AI Summary and Q&A dialogs were captured in both themes, and their three focus and field-edge failures were fixed for 4.115.0. These four weren't reached.
  Where: live chat enhancements (`extension/live-chat.js`, `live-chat.css`; the popout `/live_chat?is_popout=1&v=jfKfPfyJRdk` works signed out), the Subscription Groups manager, the SponsorBlock UI (it has no skip notice on purpose, `features/sponsorblock/index.js:557`; pick a video from a `skipSegments/<4-hex prefix>` answer), and the Digital Wellbeing prompts (cap overlay: `dwWatchTimeToday` set to today with 600 s and `dwDailyCapMin: 1`; break: `dwBreakIntervalMin: 1` and 60 s of play).
  Fixed from source on 2026-12-31, still to confirm in the captures: the SponsorBlock channel chip's light rule (`#065f46` on `#ecfdf5`, it had none and worked out near 1.1:1), and solid outer focus rings in Subscription Groups (`#a78bfa` dark, `#6d28d9` light) and Digital Wellbeing (`#89b4fa`, `#fbbf24` on the cap card), which were 20 to 42% translucent and under 3:1. Still open: SponsorBlock segments set `pointer-events: none` (`features/sponsorblock/index.js:779`), so their `title` tooltip never shows; decide in the capture whether the label belongs on the progress bar's own hover preview instead.
  Acceptance: each surface captured headless in light and dark (default, hover, focus, disabled, empty, error), with what's wrong fixed. The 2026-12-24 harness (contrast through every ancestor's opacity, forced pseudo states over CDP, a text sweep) is worth rebuilding in `scripts/` if this comes up again.
  Complexity: M

