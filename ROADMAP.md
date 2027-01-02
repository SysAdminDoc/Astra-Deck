# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Research-Driven Additions

From the 2027-01-01 research pass (`RESEARCH.md`). Items that need a signed-in YouTube account for their last check still land here, and that check joins the throwaway-account sitting in `Roadmap_Blocked.md`.

Three rules hold for every item below, so the items don't repeat them. New text goes into all 11 `extension/_locales/*/messages.json` catalogues. A new store is registered in `extension/core/persisted-domains.js` with `privateContext: 'memory'`, a size cap, and backup, restore and Clear data coverage, and an old key it replaces is migrated on update and still imports from an old backup. New controls work by click and by keyboard (Tab, Enter, Space, Escape), have names a screen reader reads, and pass the existing focus, contrast and forced-color tests.

### P2

- [ ] P2: Move the Violentmonkey smoke fixture to 2.50.0
  Why: the userscript manager smoke installs Violentmonkey 2.47.0, three releases behind what AMO serves.
  Evidence: `scripts/userscript-manager-fixtures.json:8`; AMO's version list (2.50.0, 2026-10-26); the 2.50.7 beta (2026-12-20) scopes `GM_cookie` to the script's domains.
  Touches: `scripts/userscript-manager-fixtures.json`.
  Acceptance: the fixture pins 2.50.0 with its SHA-256 and size, and `scripts/smoke-userscript-managers.js` passes on it. Repeat when 2.50.7 reaches AMO.
  Complexity: S

### P3

- [ ] P3: Let Watch Page Tabs sit in the right column, with related, playlist and chat tabs
  Why: a top Greasy Fork script puts info, comments, related videos, the playlist and chat in tabs beside the player. Astra's Watch Page Tabs (since 0.1.0) already tabs the description, comments, chapters and transcript, but only below the player.
  Evidence: YouTube + (10,277 installs, code updated 2027-01-01); `watchPageTabs` in `extension/ytkit.js` (`:30139`).
  Touches: Watch Page Tabs in `extension/ytkit.js`, its render tests, and how it meets Theater Split and Classic Watch Layout.
  Acceptance: a placement option puts the bar in the right column and adds related, playlist and chat. The chosen tab holds across videos. Theater Split and the classic layout either work with it or send the bar back below the player. Turning it off restores YouTube's layout.
  Complexity: M

- [ ] P3: Live chat extras: keep deleted messages visible, alternate row shading, a pinned Super Chat bar
  Why: BetterTTV and HyperChat users lean on these, and Astra can only hide Super Chats.
  Evidence: BetterTTV's listing ("Split chat lines for easy reading • See deleted links and messages"), HyperChat's settings ("The superchat bar will appear upon reload or when the next superchat arrives").
  Touches: `extension/live-chat.js`, `extension/live-chat.css`, settings, locales.
  Acceptance: each is its own switch, deleted messages show struck through instead of vanishing, and the Super Chat bar lists the last few with their amounts.
  Complexity: M

- [ ] P3: Try the userscript in ScriptCat 1.6.0
  Why: ScriptCat's 1.6.0 beta moves GM APIs out of the page's reach, and the smoke covers only Tampermonkey and Violentmonkey.
  Evidence: ScriptCat's v1.6.0-beta release (2026-12-28); `scripts/smoke-userscript-managers.js:151-155` refuses other managers.
  Touches: `scripts/userscript-manager-fixtures.json`, `scripts/smoke-userscript-managers.js`, `INSTALL.md`.
  Acceptance: once 1.6.0 is stable, the userscript installs and runs in ScriptCat, and ScriptCat becomes an optional third fixture.
  Complexity: M

- [ ] P3: Probe Lighter Live Chat on a two-hour stream
  Why: Lighter Live Chat (`lightLiveChat`) shipped with unit tests against a stand-in for YouTube's chat list, but nobody has watched the real chat frame with it on.
  Evidence: `core/live-chat-light.js` wraps `flushActiveItems_` on the list's `polymerController` (read from YouTube's live_chat_base script on 2027-01-01; the server sends `maxItemsToDisplay: 250`).
  Touches: a probe script under `scripts/` that loads the extension headless on a busy 24/7 stream's `/live_chat?is_popout=1&v=<id>` and samples CDP `Performance.getMetrics` (JSHeapUsedSize, Nodes) plus the `#items` row count every minute.
  Acceptance: with the switch on, the frame keeps at most 100 rows, new rows land about twice a second, and heap and node counts stay flat across two hours. With it off, the same probe shows YouTube's 250-row behavior.
  Complexity: S
