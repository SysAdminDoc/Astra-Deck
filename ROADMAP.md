# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Later (P3)

- [ ] P3: Capture the surfaces the 2026-09-28 polish pass didn't reach
  Why: the light-theme and hover work for these shipped in 4.113.0 (`a079a6a7`), but nobody has looked at them since in both themes and every state.
  Where: live chat enhancements (`extension/live-chat.js`, `live-chat.css`), the AI Summary and Transcript Q&A dialogs (`aiVideoSummary` in `extension/ytkit.js`), the Subscription Groups manager, the player right-click menu, the SponsorBlock segment UI, the Digital Wellbeing prompts, and the userscript panel's release note (`.ytkit-release-note` in `core/settings-visual-system.js`).
  Acceptance: each surface captured headless in light and dark (default, hover, focus, disabled, empty, error), with what's wrong fixed. `scripts/probe-light-surfaces.js` already reads hovered rows in both themes.
  Complexity: M

- [ ] P3: Read UnTrap, ImprovedTube and Control Panel exports in the in-page settings panel too
  Why: the popup reads them since 2026-12-24 (`extension/popup/foreign-settings-import.js`), but userscript installs have no popup, so those users still rebuild by hand. INSTALL.md says the panel doesn't read them yet.
  Touches: `importAllSettingsDetailed` in `extension/ytkit.js:6100`, which already branches for BlockTube files. Load the same mapping module there (it's popup-only today) and reuse its preview text, then the panel's existing undo.
  Acceptance: the three fixtures in `tests/fixtures/foreign-exports/` import from the in-page panel in Tampermonkey with the same carried and unmatched lists as the popup, and undo restores the old settings.
  Complexity: M

