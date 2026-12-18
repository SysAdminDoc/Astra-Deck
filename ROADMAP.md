# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P1)

### Next (P2)

- [ ] P2 Make Disable Hover Preview stop the preview, not just hide it. Signed in, YouTube still loads and plays the hovered video (muted) inside the hidden `ytd-video-preview-loader` for as long as the pointer rests on the thumbnail, so the feature costs bandwidth and decoding while showing nothing. A capture-phase `play` listener that pauses any video inside `#video-preview` stopped it in a signed-in probe on 2026-12-10, and thumbnail clicks still opened. What that probe couldn't show is whether the watch page then plays: headless Camoufox left the watch player without a source even with no CSS at all. Check that in a signed-in Chromium with the extension loaded before shipping it, since a watch page that opens paused is the exact complaint this feature just had.

- [ ] P2 Give the settings sidebar tools a place in narrow windows. Under 901px the panel turns the categories into one row of tabs and hides the sidebar footer, so the GitHub link, Diagnostics, the downloader page and the version number can't be reached until the window is wider.
- [ ] P2 Earn back the startup debt. `scripts/startup-performance-baseline.json` carries 15 ms of `acceptedRegression` on first feature paint, because the core loader and feature module stages grew from 53 and 6 ms to about 78 and 15 ms as modules went from 9 to 32. Try not loading modules for features a default profile leaves off, then lower the debt to zero and delete it.
- [ ] P2 Translate the downloader failure copy. `DOWNLOADER_FAILURE_COPY` in `extension/features/download-ui/index.js` is English in every locale, and so are the repair prompt's pairing-closed description and its Check again note, which read from it. Give each entry a message key and an advice key in all 11 locales.
- [ ] P2 Name the stage on the download progress card. It says Finishing for merging, extracting audio, trimming and transcribing alike, and a download you cancel in Astra Downloader reads Failed and Needs Attention. Add a label per stage and a Cancelled state, which needs new keys in all 11 locales.
- [ ] P2 Fit Theater Split's owner actions on one row. Like, Download, Add to Watch Feed and the two tool buttons need about 480 px and the column opens at 392 to 464 px, so they wrap. Showing Add to Watch Feed as its icon at that width would do it, and the zero-ads smoke's owner card and metadata limits can go back to 110 and 235 px.
- [ ] P2 Bring the thumbnail menu actions to the current feed cards. Home, Subscriptions and channel grids draw each video as a `yt-lockup-view-model`, which has no `ytd-thumbnail`, `a#thumbnail`, `ytd-menu-renderer` or `ytd-menu-service-item-renderer`. "Not Interested" on Thumbnails and Watch Later Quick Button look for those and never show up there. Bulk Select's Not interested and Don't recommend channel find no menu either, so every pick ends up hidden locally only. Writing the selectors needs a signed-in capture of the lockup's three-dot menu (the button, the sheet and its items). While in there, clear the inline `display: none` the Not Interested button leaves on a slot YouTube reuses.
- [ ] P2 Bring the thumbnail styling features to the current feed cards. Resolution Badge on Thumbnails, Large Thumbnail Previews, Grayscale Thumbnails and Anti-Translate Thumbnails only match `ytd-thumbnail`, `#thumbnail` or `yt-image`. The lockup cards use `a.ytLockupViewModelContentImage > yt-thumbnail-view-model`. Add those selectors and check each feature in a browser, because the badge position and the size rule depend on how the new thumbnail lays out. Anti-Translate's restore can also put the last video's image back on a reused card.
- [ ] P2 Make the hide X and mark-watched buttons reachable with a screen reader. Video Hider adds them inside the thumbnail link, and on the current cards YouTube marks that link `aria-hidden` with `tabindex="-1"`, so assistive tech skips everything in it. A visually hidden button next to the link, outside it, would give the same actions a name and a tab stop.
- [ ] P2 Translate the plain hide button label. `'Hide this video'` is a bare English string in three places in `extension/features/video-hider/index.js` (the title when channel blocking is off). Give it a message key in all 11 locales.
- [ ] P2 Show the NEW and quiet-channel badges on the current feed cards. Subscription Groups appends its NEW, STALE and staged badges to `#metadata-line`, `ytd-video-meta-block` or `#meta`, and a `yt-lockup-view-model` card has none of them, so the badges never appear on Subscriptions today. The card still gets its `ytkit-sub-dead-card` class. The date span inside `yt-content-metadata-view-model` is the likely home, and it needs a look on a signed-in feed to place it without wrapping the row.

### Later (P3)

- [ ] P3 Check the Default order after a redraw while sorted. `_applySort` in Subscription Groups stamps a reused slot as if it arrived with a continuation, at the end of the native order. A chip switch or redraw reuses slots in place, so going back to Default afterwards may not match a fresh load. Sort by another mode, force a redraw, switch back and compare on a signed-in feed.
- [ ] P3 Recognize channel handles outside plain ASCII in subscription groups. `_extractChannelIdFromCard` reads `[A-Za-z0-9._-]+` after `/@`, so a percent-encoded handle reads as nothing, or as only its leading ASCII part. A card with no channel id is hidden by every group. Reading the whole handle changes the ids already saved in groups, so it needs a one-time rewrite of the saved ones.
