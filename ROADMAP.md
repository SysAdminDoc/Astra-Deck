# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

- [ ] Rebuild and sign `selector-packs.json` for 4.115.0
  Why: v4.115.0 shipped with the remote selector file still at its signed 4.114.0 bytes, because the build that cut it couldn't use the feed key. 4.115.0 installs refuse that file as older than the packs they ship and keep their built-in selectors, so nothing breaks, but "Check for a fix" and the background selector refresh have nothing newer to offer until it's rebuilt. `npm run check` reports `selector-asset` stale until then.
  Where: `npm run generate:selector-asset`, then `npm run sign:feeds` (key at `%LOCALAPPDATA%\Astra-Deck\keys\feed-signing.pem`), commit `selector-packs.json` and `selector-packs.json.sig` together, push main. No release needed, the file is fetched from main.
  Acceptance: `npm run check` passes `selector-asset` and `feed-signatures`, and the raw file on main reads `"assetVersion": "4.115.0.selector.1"` with a signature that verifies.
  Recommend: do it in the next session before any other change to `extension/` selectors, because a second selector edit on top would widen the gap the signed file has to cover.
  Complexity: S

## Research-Driven Additions

### Later (P3)

- [ ] P3: Capture the four surfaces the 2026-12-24 polish pass didn't reach
  Why: the light-theme and hover work for these shipped in 4.113.0 (`a079a6a7`). On 2026-12-24 the release note, both context menus and the AI Summary and Q&A dialogs were captured in both themes, and their three focus and field-edge failures were fixed for 4.115.0. These four weren't reached.
  Where: live chat enhancements (`extension/live-chat.js`, `live-chat.css`; the popout `/live_chat?is_popout=1&v=jfKfPfyJRdk` works signed out), the Subscription Groups manager, the SponsorBlock UI (it has no skip notice on purpose, `features/sponsorblock/index.js:557`; pick a video from a `skipSegments/<4-hex prefix>` answer), and the Digital Wellbeing prompts (cap overlay: `dwWatchTimeToday` set to today with 600 s and `dwDailyCapMin: 1`; break: `dwBreakIntervalMin: 1` and 60 s of play).
  Leads from source, not yet rendered: the default `.ytkit-sb-channel-chip` (`extension/ytkit.js:26748`) is `#a7f3d0` on a 14% green wash with no light rule, probably near 1.2:1. SponsorBlock segments set `pointer-events: none` (`features/sponsorblock/index.js:779`), so their `title` tooltip never shows. Subscription Groups' light focus ring `rgba(124,58,237,.42)` works out near 1.96:1 and Wellbeing's dark one `rgba(137,180,250,.2)` near 1.6:1, unless the surface system overrides them.
  Acceptance: each surface captured headless in light and dark (default, hover, focus, disabled, empty, error), with what's wrong fixed. The 2026-12-24 harness (contrast through every ancestor's opacity, forced pseudo states over CDP, a text sweep) is worth rebuilding in `scripts/` if this comes up again.
  Complexity: M


