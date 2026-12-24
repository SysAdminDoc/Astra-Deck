# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Later (P3)

- [ ] P3: Capture the four surfaces the 2026-12-24 polish pass didn't reach
  Why: the light-theme and hover work for these shipped in 4.113.0 (`a079a6a7`). On 2026-12-24 the release note, both context menus and the AI Summary and Q&A dialogs were captured in both themes, and their three focus and field-edge failures were fixed for 4.115.0. These four weren't reached.
  Where: live chat enhancements (`extension/live-chat.js`, `live-chat.css`; the popout `/live_chat?is_popout=1&v=jfKfPfyJRdk` works signed out), the Subscription Groups manager, the SponsorBlock UI (it has no skip notice on purpose, `features/sponsorblock/index.js:557`; pick a video from a `skipSegments/<4-hex prefix>` answer), and the Digital Wellbeing prompts (cap overlay: `dwWatchTimeToday` set to today with 600 s and `dwDailyCapMin: 1`; break: `dwBreakIntervalMin: 1` and 60 s of play).
  Leads from source, not yet rendered: the default `.ytkit-sb-channel-chip` (`extension/ytkit.js:26748`) is `#a7f3d0` on a 14% green wash with no light rule, probably near 1.2:1. SponsorBlock segments set `pointer-events: none` (`features/sponsorblock/index.js:779`), so their `title` tooltip never shows. Subscription Groups' light focus ring `rgba(124,58,237,.42)` works out near 1.96:1 and Wellbeing's dark one `rgba(137,180,250,.2)` near 1.6:1, unless the surface system overrides them.
  Acceptance: each surface captured headless in light and dark (default, hover, focus, disabled, empty, error), with what's wrong fixed. The 2026-12-24 harness (contrast through every ancestor's opacity, forced pseudo states over CDP, a text sweep) is worth rebuilding in `scripts/` if this comes up again.
  Complexity: M

- [ ] P3: Read UnTrap, ImprovedTube and Control Panel exports in the in-page settings panel too
  Why: the popup reads them since 2026-12-24 (`extension/popup/foreign-settings-import.js`), but userscript installs have no popup, so those users still rebuild by hand. INSTALL.md says the panel doesn't read them yet.
  Touches: `importAllSettingsDetailed` in `extension/ytkit.js:6100`, which already branches for BlockTube files. Load the same mapping module there (it's popup-only today) and reuse its preview text, then the panel's existing undo.
  Acceptance: the three fixtures in `tests/fixtures/foreign-exports/` import from the in-page panel in Tampermonkey with the same carried and unmatched lists as the popup, and undo restores the old settings.
  Complexity: M

