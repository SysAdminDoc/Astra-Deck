# Roadmap Blocked Items

Items moved here from ROADMAP.md because they cannot be completed programmatically and require manual/external actions.

> **Companion-scoped items:** paths beginning `astra_downloader/` and the
> `scripts/*companion*` helpers left this repository in `a6bb685f`. The
> downloader now lives in **SysAdminDoc/AstraDownloader**. Items below that
> name those paths are implemented THERE, against that repo's tree; the paths
> are kept verbatim because they still resolve inside the companion repo.

## P2: Needs a signed-in YouTube session (2026-10-31, merged 2026-12-24)

- [ ] P2: Run every signed-in check on a throwaway account in one sitting
  Why: these features are proven signed out (and read only, signed in, on 2026-12-18), but each has a part only a signed-in page shows, and some of them change an account when pressed. Merged on 2026-12-24 from four entries that all waited on the same sign-in.
  Checks, all on the throwaway account:
  - Lockup card menus (`CardMenus` in `extension/ytkit.js`): the X on a Home card hides it, toasts Dismissed and stays gone after a reload; the Watch Later clock adds the video; Bulk Select's Not interested and Don't recommend channel do the same for a picked set. Also open a profile whose Subscription Groups were saved before 4.113.0 and confirm the one-time handle rewrite keeps every channel in its group.
  - Owner-only playlist features: on a playlist the account owns, and on Watch Later, Quick Remove removes one row, Remove Watched removes only rows past its threshold, and the Workbench scan lists real titles and progress. What signed out can't show: the header buttons `_isOwnedPlaylist` looks for (`button[aria-label*="Edit"]`, `[aria-label*="Remove videos"]`), the "Remove from" item in the `yt-list-item-view-model` menu (matched by `/remove from/i`, English only; replace it with a structural hook if one shows), and the watched-progress overlay.
  - Selector surfaces still on `scripts/selector-evidence-exceptions.json`: `commentComposer`, `notifications`, `subscriptions`, `feedExperimentChips`, `feedPrompt` and `feedSponsored` (that one also needs a served ad). Capture the home feed, Subscriptions, the comment box and the notifications menu with `scripts/capture-watch-mhtml.js`, re-date each surface or move its dead names to fallback, and refresh `mhtml/YouTube.mhtml` (still the April capture). Names no reachable surface shows yet: `ytd-channel-avatar-editor`, `ytd-feedback-option-renderer`, `ytd-feedback-question-renderer`, `ytd-feedback-survey-renderer`, `ytd-movie-offer-module-renderer`.
  - `hideVideosSubscribedOnHome` (`a853b1bf`), seen so far only signed out with a stand-in subscription list: on a real signed-in Home it hides cards from subscribed channels, follows a real subscribe and unsubscribe, and handles collab cards.
  - Watch Later restore: remove a video in the Playlist Workbench, press Undo, and confirm it's back in Watch Later after a reload, on a primary channel and on a brand channel (which sends `X-Goog-PageId`). `_editWatchLater` (`extension/features/watch-later/index.js`) now signs the write with yt-dlp's `SAPISIDHASH` header from the page (`extension/core/innertube-session.js`, shared with Bulk Save) and sends `ACTION_ADD_VIDEO`, the name YouTube's own Watch Later toggle uses (it sent a bare `ACTION_ADD` until 2026-12-31), so this tests both 2026-12-31 changes. Run it in Firefox too: MDN says a Firefox MV3 content-script `fetch` sends no `Origin` header, so the write there leans on `X-Origin` alone. If Firefox gets a 401 or 403 while Chrome works, move the write into `ytkit-main.js`, which can already POST Innertube as the page (`installChannelLengthSort`).
  - Bulk Save to playlist (`bulkCardActions` in `extension/ytkit.js`, signed through `extension/core/innertube-session.js`): pick 5 cards on Home, press Save to playlist, pick an existing playlist, and confirm the playlist shows all 5 after a reload; signed out, the button doesn't show. The picker reads `playlistAddToOptionRenderer` rows from `playlist/get_add_to_playlist`, a shape taken from YouTube.js and not yet seen live, so if it toasts that no playlists were listed, capture that response and fix `readSaveTargets`. Repeat on a brand channel, and once in Firefox for the same `Origin` question as the restore.
  - Other signed-in surfaces: the account switcher, History, Studio links and Membership/Super Chat badges render in both themes without avatar or badge hiding they shouldn't do.
  - Surface states the 2027-01-01 capture pass couldn't reach signed out, with `node scripts/capture-surfaces.js` (under `cpu-capped.py --mb 3072`) pointed at the signed-in profile: the Subscription Groups channel health rows and member picker (their buttons and checkboxes take the surface system's focus ring and light colors, but nobody has seen them with real channels), and the live chat composer, send button and its empty and error states.
  Acceptance: every check above passes or its fix is committed, and the exceptions list is empty or down to what needs a served ad.
  Blocker: `.auth/` holds no account, and the hard rule keeps account-changing clicks off Matt's own profile. Retested 2026-12-24: `.auth/Default/Network/Cookies` has 0 rows. Signing a throwaway in is something the agent can do from the stored logins, but credential reads were locked for this session by the prompt-injection guard.
  Recommendation: the next clean session signs a throwaway Google account from the Bitwarden store into `.auth/` (2FA from Ente Auth) and runs all four checks in one go, because one sign-in clears this whole entry with no risk to Matt's recommendations. Risk: Google may want a phone check on a fresh account. Fallback: Matt approves that one prompt, or the read-only proof from 2026-12-18 stands until a user report says otherwise.

- [ ] P2: Sort a playlist you own and save the order to YouTube, and find duplicates
  Why: five projects save a real sort and PocketTube keeps it for patrons, while Astra's Playlist Enhancer only reorders the panel on screen.
  Evidence: YTSort, Playlist Multiselect, plsort and YouTube Playlist Deduper READMEs; `extension/ytkit.js:22792` (`_applyEntryOrder`) touches only the DOM, and the code has no `ACTION_MOVE_VIDEO_AFTER`. The Watch Later writer (`extension/features/watch-later/index.js:654-657`) removes by `removedVideoId`, which can't tell two copies of one video apart; YouTube.js removes and moves playlist entries by their set video ID, and `playlistMenuItemOwnership` (`extension/ytkit.js:4341`) already reads `setVideoId`.
  Touches: `extension/ytkit.js` (Playlist Enhancer, `_getPlaylistEntries` at `:22682`, `_isOwnedPlaylist`), `extension/core/innertube-session.js`, the transport Watch Later Undo uses, `external-api-health`, tests.
  Acceptance: the playlist is read in full across pages, and every move and removal names the entry's `setVideoId`. Save order applies at once and shows Undo, which restores the order from the snapshot taken before the first move. The writer stops when the playlist changed since the read, reports which moves landed, and sends failures to `external-api-health`. Find duplicates lists repeated entries and removes the copies the user picks, each by its own `setVideoId`. Ownership is checked without English labels. The move list has unit tests, including two copies of one video on different pages. Build it after the throwaway-account sitting confirms the Watch Later write on Chrome and Firefox.
  Complexity: L
  Blocker: every move and removal is an Innertube write on the account, and the Watch Later write it builds on hasn't been seen landing signed in yet (the sitting above). Moved from ROADMAP.md on 2027-01-01.
  Recommendation: build it in the same session as the throwaway sitting, right after the Watch Later restore check passes on Chrome and Firefox, because that check proves the signed transport these writes reuse. Fallback: ship the read-only half first (read the whole playlist and list duplicates), which needs no write.

- [ ] P2: Remove buttons on watch history items, and remove by channel
  Why: five projects add quick history deletes, and Astra has nothing for the history page.
  Evidence: yt-algo-detox ("a visible delete button on every video and short") and youtube-history-quick-delete READMEs; nothing in the code removes history items.
  Touches: a new `extension/features/history-cleanup/` module, `extension/core/innertube-session.js`, `extension/core/settings-schema.js`, `external-api-health`, its lifecycle tests.
  Acceptance: on `youtube.com/feed/history` each item gets a remove button that uses the item's own feedback token. Remove by channel takes every item from that channel on the page. Each removal waits five seconds before it's sent, since YouTube can't put a history item back, and that wait shows on the item itself with its own Undo. A toast can't carry it: with Action Notices off (the default) a toast with Undo isn't drawn (`isQuietToast`, `extension/ytkit.js:3496`), and Compact Clean UI hides every toast (`extension/early.css:206`). Leaving the page in those five seconds cancels what wasn't sent. Failures go to `external-api-health`. Build it after the throwaway-account sitting confirms the Innertube writes.
  Complexity: M
  Blocker: a history removal can't be undone by YouTube, and the feedback-token write hasn't been tried on a signed-in page. It needs the throwaway account from the sitting above. Moved from ROADMAP.md on 2027-01-01.
  Recommendation: build it in that same sitting and try each removal on the throwaway's own history first, because a wrong token shape would remove the wrong item with no way back. Fallback: there isn't a safe one, so it waits for the sign-in.

## P2: Needs a YouTube session enrolled in the side-panel test (2026-10-27)

- [ ] P2: Confirm the comment features on an enrolled (not forced) side-panel watch page
  Why: comment features follow comments into the side-panel page's engagement panel. The live check proves it only with the experiment flags forced through a `ytcfg.set` trap (`scripts/smoke-experience-live.js`, "comment features follow comments into the side-panel page": 20 panel threads styled, one search bar, the filter hides a matching thread, panel on screen at x=980 with Hide Related Videos on). A real enrolled session may differ in layout or in which flags ride along.
  Acceptance: on an account YouTube put in the test, with Classic Watch Layout and Theater Split off and Hide Related Videos on, the comments panel is on screen, styled by Studio Comments, and Comment Search and the Comment Filter hide threads in it.
  Blocker: no account here is enrolled, and enrollment is YouTube's call. Retested 2026-12-24: `.auth/` has 0 cookies, so there's no account to check.
  Recommendation: look for the side rail during the throwaway-account sitting above, because that costs nothing extra. If no account is enrolled by the first release after 2027-02-01, close this entry on the forced-flag proof, since that run exercises the same code path.

## P0: Channel promotion needs a human at a screen reader (verified 2026-09-14, again 2026-09-28 and 2026-09-29)

- [ ] P0: Make release currency a blocking gate and promote the current release
  Why: every active channel in `release-channels.json` still serves 4.82.0 while GitHub's Latest is v4.120.1. `npm run check` reports the lag as a notice rather than a failure.
  Touches: `scripts/run-checks.js`, `release-channels.json`, `CHANGELOG.md`.
  Acceptance: `npm run check` fails while any channel trails the newest tag; the GitHub-full and userscript channels are promoted to the current version with digests verified by `npm run release:channels`. Store channels stay governed by the submission items below.
  Complexity: M
  History: v4.89.0 (2026-09-14), v4.92.1, v4.93.0, v4.94.0, v4.96.0, the v4.110.x line, v4.115.0 and v4.120.1 were all published with every digest matching, and each time `release:readiness` failed only on `screen-reader-evidence`. Userscript installs update through `@updateURL` on main regardless, so the lag only affects the channel feeds.
  Blocker: `scripts/release-channels.js promote` refuses while `promotionEligible` is false, and the chain is `release:health` -> `artifact-readiness` -> `release:readiness` -> `screen-reader-evidence` FAIL because `docs/screen-reader-evidence.json` doesn't exist. Making the gate blocking before that would turn `npm run check` permanently red. Retested 2027-01-01 at the v4.120.1 release: the evidence file still doesn't exist, every channel is on 4.82.0, and readiness and health failed only on `screen-reader-evidence`.
  Order once the evidence exists: `npm run release:prepare:no-crx`, `npm run release:health`, `npm run release:promote`, then add `--require-release-current` to the `versions` gate in `scripts/run-checks.js` and confirm `npm run check` is green.
  Recommendation: Matt runs the NVDA checklist once before the next release (the screen-reader entry below), because that single record unblocks this entry and that one together. Fallback: keep releasing as now. Users still get updates through `@updateURL`, and only the channel feeds lag.

## P2: Needs a human at a screen reader (2026-08-25, merged 2026-12-24)

- [ ] P2: Record dated NVDA evidence for the UI-changing release line
  Why: static a11y gates can't prove announcement order, focus restoration, or Blink versus Gecko behavior. Everything but the evidence is built and on main: `scripts/screen-reader-evidence.js` (schema, validator, verdict), the `screen-reader-evidence` readiness check that fails on a missing, incomplete, failing or stale record, section 0 of `docs/screen-reader-smoke.md`, `npm run a11y:evidence` and `npm run a11y:evidence:template`, and `tests/screen-reader-evidence.test.js`. Merged on 2026-12-24 with the NVDA half of the 2026-12-22 signed-in and NVDA entry.
  To finish: `npm run a11y:evidence:template > docs/screen-reader-evidence.json`, fill in the rows during a real NVDA session on Chrome and Firefox (popup, settings panel, Theater Split, Transcript Q&A, one provider degradation), then `npm run a11y:evidence`. JAWS and VoiceOver may be recorded as `not-applicable` with a reason. NVDA may not. Also record Video Hider's stand-in buttons on Subscriptions, which should read "Hide video: <title>, button" and "Mark as watched: <title>, button" (the DOM side is proven: 214 stand-ins on 102 cards, none inside the `aria-hidden` thumbnail link). Also record Describe the Paused Frame (`describePausedFrame`, 4.130.0): with the player focused, Tab to Describe, press it, and note that NVDA reads the description once without focus moving, then that the one follow-up answer is read the same way. Run it once more on Edge 158 with its built-in model: the description keeps Edge's AI mark (U+200B U+034F U+2060 U+200B) as the chat's prose does, so note whether NVDA or Narrator speaks anything for it. If one does, strip the mark in `extension/features/frame-describe/index.js` `cleanAnswer` and say so in the panel.
  Acceptance: `docs/screen-reader-evidence.json` exists and `npm run release:readiness` passes `screen-reader-evidence`.
  Blocker: an observation nobody made isn't evidence, and NVDA needs an interactive desktop, while every UI check on this machine has to stay off Matt's screen. Retested 2026-12-24: no evidence file.
  Recommendation: Matt does one 30 minute NVDA pass with the template open, because nothing else can produce this record and it also unblocks channel promotion above. Fallback: keep the gate failing honestly. Don't fake or skip it.

## P2: Needs Edge's on-device model downloaded (2027-01-01)

- [ ] P2: Record what Edge 158's AI mark looks like in a Comment Draft and a chat answer
  Why: Comment Draft's notice and the chat's mark handling were built from Microsoft's description of the mark (U+200B U+034F U+2060 U+200B) and tested against that sequence. Nobody has seen where Edge actually puts it in a real answer.
  Touches: nothing unless the run disagrees. `extension/features/comment-draft/index.js` (`EDGE_AI_MARK`) and `extension/core/ai-summary-artifacts.js` (`dropAiMarkBetweenTokens`, `cueIdFrom`) if it does.
  Acceptance: on Edge 158 with the built-in model ready, one Comment Draft and one on-device chat question are run. The inserted comment text is read back code point by code point, and the note records where the mark sat, that the draft's status named it, and that the chat's schema answer came back without it.
  Blocker: this PC's Edge has never downloaded its on-device model, which is a download of several GB plus GPU inference, and the 2027-01-01 memory budget was 4.3 GB with the guard reading low.
  Recommendation: run it the next time the machine has 8 GB free, in a throwaway Edge profile driven by Playwright's msedge channel, because the model download and inference stay on this PC and nothing gets posted. Fallback: the tests cover the documented sequence, and a mark elsewhere would only leave the Comment Draft notice unshown.

## P1: Release signing, awaiting the maintainer's key (2026-08-21)

- [ ] P1: Publish the release signing key so `SHA256SUMS` carries a verifiable signature
  Why: releases are built locally with no CI, so `SHA256SUMS` and the artifacts share one origin. The machinery is built and tested: `scripts/release-signature.js` signs `build/SHA256SUMS` with `ssh-keygen -Y sign` under the `astra-deck-release` namespace, `npm run release:sign` runs inside `build:userscript`, readiness carries a `release-signature` check, and `tests/release-signature.test.js` proves the path against a throwaway key.
  Do this: follow `docs/signing-keys.md` §9. Run `ssh-keygen -t ed25519 -C 'Astra Deck release signing' -f "$KEY"` with a passphrase, back the private half up per §7, append `releases@astra-deck ssh-ed25519 AAAA...` to `allowed-signers`, and commit. Then update the README paragraph and the `allowed-signers` note that say no key is published yet.
  Acceptance: `allowed-signers` names a real key; `npm run release:sign` produces `build/SHA256SUMS.sig`; `npm run release:verify-signature` reports `verified`; readiness reports `release-signature` as pass.
  Complexity: S
  Blocker: a key made unattended would be an unpassphrased secret with no offline backup, published as the project's identity, which is a provenance claim the project couldn't back. Retested 2026-12-24: `allowed-signers` names no key.
  Recommendation: Matt generates the key on his own machine with a passphrase and an offline backup, because that's the only version of this that means anything. It's about five minutes with §9 open. Fallback: keep shipping unsigned. The README already says so plainly.

## P2: Research-driven, externally gated (2026-08-19)

- [ ] P2: Get upstream's permission for DeArrow before any store submission
  Why: the API docs open with "The DeArrow API is free to use for all non browser-extensions", and Astra is a browser extension. The data is CC BY-NC-SA 4.0 "unless you have explicit permission" (Astra already attributes it). The store-safe profile ships the feature, so a store listing would put that on the record. There's no license key to send: read calls answer anonymously, and the official extension only sends its key once to `/api/verifyToken` (confirmed 2026-10-12).
  Evidence: https://wiki.sponsor.ajay.app/w/API_Docs/DeArrow; https://dearrow.ajay.app/payment; DeArrow `src/license/license.ts`.
  Load note for the ask: since v4.99.0 the default cover for an unsubmitted video is `getThumbnail?videoID=&redirectUrl=` with no `time`, which only reads the cache. Submitted frames still send `time`.
  Acceptance: written permission from upstream (dev@ajay.app, or an issue on ajayyy/DeArrow, which the wiki invites), noted here and in docs/privacy-policy.md, or the feature leaves the store-safe profile.
  Complexity: S
  Blocker: asking upstream, and deciding what to do with the answer, is the maintainer's call. Retested 2026-12-24: nothing has been sent, so there's no answer on record.
  Recommendation: Matt sends one short email to dev@ajay.app before the store submission, saying how Astra uses the API (cache-only covers, attribution, no key), because a store listing is public and the ask costs one email. Fallback: drop DeArrow from the store-safe profile only and keep it in github-full.

## P1: Store and listing submissions (merged 2026-12-24)

- [ ] P1: Chrome Web Store and Edge submission (store-safe profile)
  Why: the release already emits `astra-deck-chromium-store-chrome-v*.zip` (no downloader module, no `downloads` or companion permissions, no Cobalt or loopback origins), and the store-profile gates pass. Every major competitor (Enhancer, ImprovedTube, Tweaks, Unhook) is on the Chrome Web Store, and side-loading needs developer mode.
  Touches: Chrome Web Store and Edge dashboards, `docs/cws-submission-checklist.md` (updated 2026-12-24 for Chrome's January 2027 privacy form: a privacy policy URL and a data answer on every update), listing assets.
  Acceptance: the `chromium-store` ZIP submitted to both stores with the privacy and permission forms filled from the checklist and `docs/store-permission-rationale.md`, and the listing URLs or review feedback recorded.
  Complexity: M
  Blocker: the maintainer's store accounts and submission authority (Edge also wants government ID), and the DeArrow permission entry above. Retested 2026-12-24: no store account on this machine.
  Recommendation: submit to the Chrome Web Store first, right after the DeArrow answer, because that's where users look and the checklist is current. Edge second, since its ID check takes longer. Fallback: keep GitHub ZIPs as the only Chromium route.

- [ ] P1: Firefox AMO listing and the self-update channel (store-safe profile)
  Why: Firefox won't install or auto-update the unsigned XPI from a GitHub release for good. The pipeline already emits `updates.json` with a SHA-256-pinned store-safe XPI link, and the Firefox manifest points at it. Merged on 2026-12-24 with the 2026-08-11 self-distribution signing entry, since a listed or unlisted signing pass settles both.
  Touches: AMO developer dashboard, `scripts/manifest-patch.js` output (Firefox 153+ since 2026-12-24), listing assets, the signed XPI and `updates.json` release assets.
  Acceptance: the store-safe XPI is signed by Mozilla, either listed on AMO or unlisted with the signed XPI and `updates.json` published, and an installed signed copy picks up a later release.
  Complexity: M
  Blocker: the maintainer's AMO account and the listed or unlisted choice. Retested 2026-12-24: no AMO account on this machine.
  Recommendation: go listed on AMO, because it signs the XPI, handles updates and brings discovery in one step. Enhancer for YouTube is listed there (2.0.136.1, reviewed 2026-12-23), so a listing is also what users comparing the two expect. Fallback: unlisted signing, which makes the existing `updates.json` channel work without a listing review.
  Research note (2027-01-01): the two routes need different manifests. `scripts/manifest-patch.js:51` always adds the GitHub `update_url` to store-safe, and Mozilla's guide says to upload the listed version "without the update_url", since its absence is what makes Firefox take updates from AMO. Both prerequisites are done (the data grant in 4.121.0, the build flag after it): `npm run build` with `ASTRA_AMO_LISTED=1` (or `node build-extension.js --amo-listed`) adds `build/astra-deck-store-safe-firefox-amo-v<version>.zip` with no `update_url`, which is the file to upload as the listed version, and downloads read the optional data grant before sending format and quality.

- [ ] P2: Publish the YTKit userscript on Greasy Fork
  Why: the repo side is done. `YTKit.user.js` and its libraries stay under Greasy Fork's 2 MiB limit, and every `@require` and `@resource` comes from jsDelivr's GitHub mirror at a pinned commit with a `#sha256=` hash, which is on Greasy Fork's CDN list.
  Acceptance: the script is live on Greasy Fork after a release whose records name its commit, and its auto-update path is verified.
  Blocker: publishing is an outward release channel, so it waits for Matt's word, and it needs his Greasy Fork account. Retested 2026-12-24: not published.
  Recommendation: yes, publish right after the next GitHub release, because Greasy Fork is where userscript users search and it can sync from the raw URL on its own. Risk: a reviewer may question the library size. Fallback: stay GitHub only.

- [ ] P3: Open the awesome-userscripts pull request
  Why: users browse awesome-scripts/awesome-userscripts for scripts, and Astra isn't on it. Its CONTRIBUTING.md asks for the script to be confirmed working on a current browser and manager, with the pair named in the pull request.
  Ready to send: fork, add the entry first in the YouTube section (alphabetical, ahead of "Disable YouTube Hotkeys…"), run `npm ci --ignore-scripts` and `npm run lint` there, and open the PR naming the browser, Tampermonkey and the versions that passed. Entry, in their markup: `<details> <!-- Astra Deck -->` / `<summary><a href="https://github.com/SysAdminDoc/Astra-Deck">Astra Deck</a>, a settings panel with about 480 YouTube options, including feed and channel filters, player controls, themes and SponsorBlock.</summary><br>` / a screenshot blockquote (the README's settings panel capture) / `💾 Install` (https://raw.githubusercontent.com/SysAdminDoc/Astra-Deck/main/YTKit.user.js) / `📖 Readme` / `🐛 Report bug` (issues).
  Acceptance: a pull request following that CONTRIBUTING.md is open.
  Blocker: opening a pull request on someone else's repo is an outward write, so it waits for Matt's word. Retested 2026-12-24: the manager smoke passes with Tampermonkey 5.5.1 on Firefox, Chrome for Testing 161 and Edge 158, the Chromium two with Allow User Scripts turned on.
  Recommendation: yes, open it naming Tampermonkey 5.5.1 on Edge 158 (or Firefox), because it's a free listing where userscript users look and the pair passed today. Name Tampermonkey only, since that's the one manager the project tests.

- [ ] P3: Submit Astra Deck to Lissy93/awesome-privacy's Browser Extensions section
  Why: that list carries SponsorBlock and DeArrow side by side, accepts own-project submissions, and Astra meets its bar (open source, no telemetry, past the four-month rule, a stable release line).
  Ready for the owner: fork, add an entry at the bottom of Browser Extensions in `awesome-privacy.yml`, run `make validate`, fill in their PR template, and say the project is yours.
  Acceptance: the owner's pull request is open.
  Blocker: the list's CONTRIBUTING.md says AI must not write the text or open the PR, and asks submitters to declare affiliation, so the entry has to be Matt's own words. Retested 2026-12-24: unchanged.
  Recommendation: Matt writes the two-sentence entry himself (no telemetry, settings stay in the browser), because the list is a strong fit and their rule is explicit. Fallback: skip this list.

- [ ] P3: Set the repository social-preview image
  Why: it's the one discovery field still unset, and it's what renders when the repo is linked anywhere outside GitHub. Description, homepage and topics are already set and recorded in `docs/repo-settings.md`.
  Where: repository Settings, General, Social preview.
  Acceptance: an image is set and `docs/repo-settings.md` records what it is.
  Complexity: S
  Blocker: GitHub has no API for this image, so it needs a signed-in browser on the Settings page. Retested 2026-12-24: credential reads were locked for this session, so the agent couldn't sign in.
  Recommendation: the next clean session signs in to GitHub in a headless browser and uploads a 1280 by 640 crop of the README's settings panel capture, because the agent can do this itself and it takes a minute. Fallback: Matt drags the image into Settings once.

## P0: Legal / Distribution Decision (2026-07-14)

- [ ] P0: Select and record the PyQt6/Qt companion redistribution route
  Why: the license inventory and readiness gate name the exact embedded and runtime components, but binary release stays blocked until a route is chosen: GPL-compatible distribution with corresponding source, or a recorded Riverbank commercial entitlement plus the Qt notice and source duties.
  Where: `astra_downloader/license-policy.json`, the companion repo's license inventory, release SBOM and readiness output.
  Acceptance: the `pyqt6` and `pyqt6-qt6` policy entries hold the chosen license expressions, approval evidence, exact notice and source routes, and approved decisions; the companion license readiness check passes without suppressions.
  Complexity: S
  Blocker: legal and commercial judgment is the maintainer's. Retested 2026-12-24: no route recorded. SysAdminDoc/AstraDownloader is public.
  Recommendation: take the GPL route, because the companion's source is already public on GitHub, so meeting the source duty costs nothing, while a commercial license is a recurring fee. Risk: GPL covers the companion binary only, not the MIT extension, so keep the two licenses stated separately. Fallback: buy the commercial license if the companion ever goes closed.

## P2/P3: Product Decisions

- [ ] P3: SponsorBlock segment submission and voting (2026-07-12 audit)
  Why: Astra reads the SponsorBlock commons (`skipSegments` GET only) with no way to contribute, and reviewers of competing tools keep asking for a local correction path when a segment is wrong. DeArrow Voting was retired in v4.98.0 because its write path never worked.
  Touches: `extension/features/sponsorblock/index.js`, `extension/core/credential-vault.js` or a new durable domain for the private user ID, `extension/core/data-flow.js`, settings schema and locales.
  Acceptance: off by default and github-full only; a locally generated private user ID in a backup-excluded, scrub-covered domain; voting works before submission is enabled; every write is rate-budgeted and reports failures through `external-api-health`.
  Complexity: L
  Blocker: whether Astra should carry submission at all, or voting only, or neither, is a product and liability call that changes the identity and storage design. Retested 2026-12-24: no decision recorded.
  Recommendation: voting only, because it needs just the private user ID and one endpoint, while submission brings moderation questions and more ways to get a user banned from SponsorBlock. Fallback: neither, and stay read only.

- [ ] P1: Retire the inert panel stylesheets from `ytkit.js` (premise disproven 2026-09-05)
  Why: `docs/architecture.md` §9 used to say the legacy panel sheets were overridden almost everywhere. Measured with `node scripts/probe-panel-colors.js --legacy-audit`, that's false: 206 rules carrying 1,544 declarations across 3 legacy sheets set structure the visual system never sets (`min-height`, gaps, margins, padding, font sizes, line clamps, positioning) on `.ytkit-badge`, `.ytkit-search-*`, `.ytkit-nav-meta`, `.ytkit-feature-meta`, `.ytkit-feature-badge` and the brand header. Legacy `sheet#56` is still the only source of `.ytkit-nav-btn.active`'s background. §9 was corrected in place.
  What's possible: a port, not a deletion. Move the declarations into `core/settings-visual-system.js` in batches, each re-checked with `--legacy-audit` plus the contrast, light-theme and theme-control lanes, until the audit reports zero.
  Complexity: L
  Blocker: whether a panel-CSS port of that size is worth the regression risk is a product call. Retested 2026-12-24: the measurement still stands, and no decision is recorded.
  Recommendation: don't port, and close this entry, because moving 1,544 working declarations changes nothing a user can see and only adds regression risk. Fallback: port the one sheet involved if a real panel bug ever traces back to a legacy rule.
