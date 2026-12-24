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

- [ ] P3: Import settings from other YouTube extensions
  Why: UnTrap users are leaving over price and rebuild everything by hand.
  Evidence: 32 of its 50 newest low-star Firefox reviews mention paying. Astra reads only its own, BlockTube and ChannelSieve files. Export formats of the others haven't been checked.
  Touches: `extension/popup.js:4173`, a new mapping module, fixtures made from real exports, 11 locales.
  Acceptance: Export files made with real installs of Unhook, UnTrap, ImprovedTube and Control Panel are the fixtures. Each supported file shows a preview of what maps and what doesn't, then applies with undo. A tool with no export is named in the docs.
  Complexity: L

- [ ] P3: Run the userscript smoke test in a Chromium browser too
  Why: Chromium has its own permission switch and load timing for userscripts, and the smoke test never runs there.
  Evidence: `README.md:129`. `scripts/userscript-manager-fixtures.json:8,21` pins older managers than users run.
  Touches: `scripts/smoke-userscript-managers.js`, `scripts/userscript-manager-fixtures.json`, `README.md`.
  Acceptance: The script installs and starts in Tampermonkey on Chromium with the switch on, both managers are on current stable versions, and "Tested with" matches.
  Complexity: M

