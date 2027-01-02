# Changelog

All notable changes to Astra Deck are documented here. Versions are listed newest-first.

---

## [Unreleased]

### Tests

- The userscript manager smoke installs Violentmonkey 2.50.0, the version AMO serves now, in place of 2.47.0. It passes there with the same results, and a tampered library still runs because Violentmonkey doesn't check `@require` hashes.

## [4.136.0] (2027-01-02)

### Added

- Watch Page Tabs has a new Tab Bar Position setting. Pick Right column and the bar moves to the top of the right column, where it adds Related, Playlist and Chat tabs next to Comments, Chapters and Transcript, and the comments move over with it. A live stream opens on Chat and a playlist on Playlist, and whichever tab you pick stays picked on the next video. Theater Split, Hide Related Videos, Focused Mode and narrow windows put the bar back under the video, and turning the feature off puts the comments back where YouTube had them.

### Fixed

- Watch Page Tabs lost track of its bar after you moved to another video without reloading, so the highlighted tab stopped following your clicks and leaving the Transcript tab no longer closed the transcript.

## [4.135.0] (2027-01-02)

### Added

- Keep Deleted Chat Messages is a new Live Chat switch. A message YouTube marks as deleted stays where it was, struck through, with YouTube's deleted label after it, and it stays even when you've hidden moderation activity from the chat menu.
- Shade Alternate Chat Rows shades every other chat message so a busy chat is easier to follow. Each message keeps its shade while the chat scrolls, so the stripes don't flicker as old messages drop off the top. It works with Astra's dark chat style too.
- Super Chat Bar pins a row above the chat with the last 5 Super Chats and Super Stickers and their amounts, newest first. Select one to read its message underneath, and Escape closes it. The bar shows up with the first one it sees and keeps working when Super Chats are hidden from the chat itself.

### Fixed

- In German, Spanish and Italian, Lighter Live Chat's description now calls the Super Chat ticker a ticker, so it doesn't share a name with the new Super Chat Bar.

## [4.134.0] (2027-01-02)

### Added

- Lighter Live Chat is a new Live Chat switch for long streams. With it on, the chat keeps its newest 100 messages instead of YouTube's 250 and adds new messages in batches twice a second rather than one at a time. Messages out of view skip layout and paint. The Super Chat ticker also stops repainting its color bar on every frame and updates it once a second, the fix YouTube Live CPU Tamer by knoa made popular. It works in the chat under a video and in the pop-out chat, in the extension and the userscript, and it's off until you turn it on.

## [4.133.0] (2027-01-01)

### Added

- Local Playlists lets you keep named playlists in this browser without a YouTube account. A small list button on each thumbnail, and a Save to list button under the video, open a picker where you tick the lists a video belongs in or name a new one. The setting's card in Astra Deck's settings is where you create, rename and delete lists (Delete has an Undo), see what's in each one and take videos out. Paste a YouTube playlist link there to import it as a new list of up to 500 videos. Play hands the list to YouTube's own playlist player, 50 videos at a time, and Play from here starts partway down. Lists go along with backups, and in a private window they're kept in memory only. It's off until you turn it on.

## [4.132.0] (2027-01-01)

### Added

- The side panel's Saved words list has an Export for Anki button. It downloads a text file that Anki 2.1.54 or newer imports as is, with the word on the front and its meaning, the caption line and a link back to that moment on the back. Each card is tagged with the word's language. The file is made in your browser and nothing is sent anywhere.

## [4.131.0] (2027-01-01)

### Added

- Look Up Caption Words works alongside Caption Study Mode. Hover, click or Tab to any word in YouTube's captions and a small card shows what it means in that line, with the whole line translated under it. The meaning comes from Chrome's built-in translator when it knows your language pair, or from the AI service you set up for summaries. The video pauses while the card is open and plays on when you close it (Escape works too). Japanese and Chinese captions, which have no spaces, split into words as well. Press Save word to keep one, and saved words get a dotted underline in later captions. The side panel lists them with the line they came from and a link back to that moment, and you can remove any of them there. Saved words stay in this browser and are included in backups. It's off until you turn it on.

## [4.130.0] (2027-01-01)

### Added

- Describe the Paused Frame adds a Describe button to the player for viewers who are blind or have low vision. Press it and the video pauses, then Chrome's built-in AI describes what's on screen (people, what's happening, the setting and any text, quoted). The description shows under the player and your screen reader reads it out without moving focus. You can ask one question about the same frame, and pressing Describe again starts fresh. The frame never leaves your computer, and the button only shows up where the browser's built-in AI can take pictures. It's off until you turn it on.

### Fixed

- Sum Up the Comments now works with Edge's built-in AI. Edge tucks an invisible AI mark into what its model writes, and where that mark landed the themes couldn't be read, so the summary failed. The built-in model is now asked for the answer in a fixed shape, which Edge leaves unmarked, and any mark that still turns up between the pieces of the answer is skipped.
- The Sum up and Close buttons of Sum Up the Comments have the same rounded corners as the rest of Astra Deck's buttons instead of full pills.

## [4.129.0] (2027-01-01)

### Added

- Sum Up the Comments puts a Sum up button next to the comment sort menu. Press it and the comments already loaded on the page get grouped into a few themes (praise, corrections, questions and the rest), each with a short summary and how many comments it covers. It uses Chrome's built-in AI when the browser has it, or the AI service you set up for video summaries, and it says how many comments it read so you know to scroll for more. Replies and repeated comments are left out, and it's off until you turn it on.

## [4.128.0] (2027-01-01)

### Added

- You can search the videos you've watched. Turn on Remember Watched Titles and every video you watch for 10 seconds or more (or half of a short one) gets its title, channel and date saved. The dashboard side panel then has a Watched videos box where a few words from a title or channel, in any order, find it again. Japanese and Chinese titles match too, even when you type the words without spaces. The list keeps your newest 2,000 videos, stays in this browser (only in memory in a private window), goes with your backups and empties with Clear data. It's in the extension only, since the userscript has no side panel.

### Fixed

- Redirect Shorts can no longer bounce a Short back and forth forever. When YouTube's own page sends the watch page straight back to the Short without reloading, that now counts as a bounce too. Astra tries once more, then lets the Short play where it is, with or without session storage.
- Hide Related Videos and Focused Mode no longer hide the playlist you're watching. Both fold away the right column when nothing in it is worth keeping, and the playlist panel, with its list and its loop and shuffle buttons, now counts as worth keeping. Without a playlist the column still folds away.
- Remember Volume now works on a Short you open from a watch page. YouTube keeps the watch player hidden on the page there, and Astra set that player's volume and saved its changes instead of the Short's. It now follows the video on screen, and only a change you make to that video is saved. Other features that act on the playing video get the same fix on Shorts.

## [4.127.0] (2027-01-01)

### Added

- AI Video Summary has three new choices. Summary Length picks short, medium or long, Summary Format picks bullets, one paragraph or Q&A, and Summary Focus picks key points, what to do, or the questions the video raises. Every format keeps its timestamp links, in the panel and in the copied Markdown. Local AI Summary follows the same choices. On your device, bullets and a paragraph use Chrome's Summarizer at the length you picked, and Q&A or a focus goes to Chrome's Prompt API. When that isn't ready, you get a plain summary with a note saying so. Local AI Summary now writes key points by default instead of a one-paragraph TL;DR.
- SponsorBlock can skip parts you mark yourself. Turn on Skip Ranges of Your Own and a [ ] button joins the player. Press it where the part starts and again where it ends, and that video skips it from then on, the same way it skips a sponsor. Your ranges show on the progress bar in pink, stay in this browser and go with your backups. Nothing about them is sent to SponsorBlock or anywhere else. To remove one, click it on the progress bar so it plays, then press the button.

## [4.126.0] (2027-01-01)

### Added

- The Group Digest can summarize a group's new uploads. Turn on Summaries in the Group Digest, then press Summaries on a group to get a short summary of each new video since your last visit. Chrome's built-in AI writes them on your device when it can, and otherwise the AI provider you set up with your own key does, from each video's captions. Summaries per Run sets how many one press covers (5 to start, up to 20), and the rest are listed without one.

## [4.125.0] (2027-01-01)

### Added

- Remaining Time Display can show the clock time the video ends at your current speed, like "ends 9:42 PM", with Show When It Ends. Show Playlist Duration has the same option for a whole playlist, and on a video in the playlist it counts from where you are. Both use your own 12- or 24-hour clock, and name the day once it's past midnight. The idea comes from Chrono.
- Age Restriction Bypass says so when a video uses a stricter age check than it can get past, and puts YouTube's own prompt back in place of an embed that only shows an error. A video whose owner turned off playback on other sites gets its own notice, and the bypass leaves it alone.
- Keep First Titles and Thumbnails keeps showing the first title and thumbnail you saw for each video, so a video YouTube is testing under other titles or a creator renamed later looks the way it did the first time. A thumbnail only changes back when YouTube serves another version at the same size. It remembers up to 2,000 videos on this device (in memory only in a private window), stays out of backups, and Reset all data clears it. DeArrow and Anti-Translate come first while they're on. The idea comes from remove-multi-titles-yt.

### Fixed

- Show Playlist Duration kept its speed-adjusted total at the old speed until more rows loaded. It updates when you change the speed now.
- The first-run card left Skip Upscaled Tiers and the two sound cue kinds off its list of what starts on. It names them now.

## [4.124.0] (2027-01-01)

### Added

- Chat Filter Rules take more than words now. `@name` catches messages from someone or mentioning them, `role:member`, `role:moderator`, `role:owner` and `role:verified` pick people by role, `type:superchat`, `type:sticker` and `type:membership` pick kinds of message, and `/pattern/i` on its own line is a regular expression. An old comma list of words works the way it did. The settings panel refuses a rule it can't use and says why. Rules by role and kind of message come from YtcFilter by the LiveTL team.
- Chat Highlight Rules mark matching chat messages instead of hiding them. Put your own @handle there to spot replies to you. The idea comes from BetterTTV's highlighted keywords.
- Members Only Chat shows only chat messages from channel members, moderators and the owner.
- Local Summary reads as much of a long video as Chrome's on-device model can hold. When the captions are longer than that, it summarizes them in up to six parts and then sums up the parts, showing which part it's on. Closing the dialog stops it between parts. Browsers that don't report how much the model holds keep the 4,000-character sample from before.
- When the on-device model still turns the captions down as too long, the key lines you get say so.
- Black Screen Before a Reminder, under Digital Wellbeing, fades the screen to black for two seconds before a break or limit reminder shows its text. With Reduced Motion on it cuts straight to black. The idea comes from a 2026 study where a plain black screen was the cue people most wanted to keep using.
- A subscription group can be marked as one creator in its Edit Channels panel, for someone with a main channel, a clips channel and a VOD channel. Its videos then show the group's name in place of each channel's own, and the Group Digest counts the group as one creator. The link still opens the channel the video came from. The mark travels with JSON and OPML exports. Grayjay users asked for this.
- Highlight Sound Cues in Captions shows cues like [Music] or (laughing) and lines with a music note in their own color and a little smaller, so they're easy to tell from speech. It goes by brackets (full-width ones too) and music notes, so it works in any caption language. Bracketed Cues and Music Lines switch each kind on or off, and a creator-styled track keeps its own colors. The idea comes from a 2026 study where marked sound cues made captions easier to follow for deaf, hard-of-hearing and ADHD viewers.
- Digital Wellbeing has a Weekly Watch Limit beside the daily one. It uses the same Hard block or Snooze action, and weeks start on Sunday or Monday the way your browser's language has it.
- Lock My Limits makes a looser change to your limits wait up to a week before it applies. With a lock set, raising or removing a limit, picking Snooze over Hard block, shortening the lock or switching Digital Wellbeing off takes effect only once the lock's hours have passed since that change, and a notice says when. A stricter change applies right away. The idea comes from Cold Turkey's locks and allowances.

### Fixed

- Digital Wellbeing saved the time you watched in a private window to the regular profile's settings, so it showed up in backups. In a private window that time now stays in the tab, and the daily and Shorts limits still count it.
- In the userscript, the chat bot filter hid anyone whose name merely contained "bot", Abbott included. It goes by the same whole-word check as the extension now.
- With Turn Off YouTube's Keys set to block the arrow keys or Home and End, those keys stopped working inside YouTube's player settings menu and in other menus, tab lists and sliders on the page. They move through those again, and stay off on the player itself.
- With Speed Through Silence and Per-Channel Speed Memory both on, the doubled speed of a quiet stretch was saved as the channel's speed and came back once the sound did, so videos got stuck fast. That speed isn't remembered now.
- Undo in the Watch Later Workbench said a video was back even when YouTube had turned the edit down, and dropped it from the recovery list. It says the restore failed now and keeps the video listed so you can try again.
- The Workbench's Undo all did nothing once the latest run was restored, even with older removals still listed. It restores everything the panel lists, and the button shows it's busy while it works.
- Export CSV and Export JSON in the Workbench wrote every loaded row, not the matches the filters and sort showed. They export the matches now.
- Going from Watch Later to another playlist left the Workbench open, scanning and exporting that playlist's rows. The Remove Watched button could stay behind too, and pressing it there removed watched videos from the other playlist. Both go away when you leave Watch Later.
- Remove matched in the Workbench skipped videos whose rows YouTube redrew during the run, and showed a green toast even when some couldn't be removed. It finds those rows again, and the toast says how many failed.
- Dual Subtitles on Auto could show the same language as the captions on screen when a preferred transcript language was set. It picks one that isn't on screen now, and follows along when you switch YouTube's captions mid-video.
- Caption Study Mode didn't start on a video whose player loaded late, and its Replay line button stayed on videos with no captions, where it did nothing. It waits for the player, and the button shows only when there's a line to replay.
- Save line in Study Cards turned down the line on screen after you seeked back into it, Replay line included. It saves it now, linked to the point you went back to.
- Importing a Highlight Pack from the in-page settings panel emptied your hidden videos, allowed videos, marked-watched videos and blocked and allowed channels, since the pack doesn't carry those lists. Lists a file doesn't have are left as they are now.
- After importing a backup in the in-page panel, Watch Time Tracker went on saving its old totals over the restored ones. It picks up the imported totals, and the same goes for Undo.
- In the popup, if Undo Import or Undo Reset failed partway, your current data was already cleared and the Undo button was gone. It writes the old data first now, so a failed Undo leaves everything in place to try again.
- Bulk Save to playlist could save a video you'd unpicked while your playlists were loading. It saves only what's still picked when you choose the playlist.
- Closing Transcript Q&A while the browser asked for access to your AI provider didn't stop the question. Once you allowed access, the question and the transcript went out anyway. They don't now.
- Delete saved cards, after a Study Cards export, also removed cards saved after the export, and its Undo then wrote over cards saved later still. It removes only the exported cards now, and Undo puts them back beside the newer ones.
- On light YouTube, the Local Summary dialog stayed dark while its timestamps switched to dark blue, so they were hard to read. The dialog is light there now, and its timestamps and Close button show a focus ring.
- On light YouTube, the transcript batch panel stayed dark while its done, failed and running labels switched to dark colors. The panel turns light with them now.
- A regex filter that repeats a backreference, like `(.+)\1+$`, could spend half a second on one long comment or chat message. Filters shaped like that are refused when you enter them, and a backreference counts toward the existing limit on open-ended repeats.

### Changed

- Searching saved transcripts and upgrading the transcript index hand the page back between chunks with `scheduler.yield()` where the browser has it, so the rest of YouTube's work doesn't wait behind them. Hide Videos You Pass Over hears about a card at most every 100 ms while you scroll, in browsers that support that.

## [4.123.0] (2027-01-01)

### Added
- Study Cards from Captions, in Subtitle settings, adds Save line and Export buttons to the player controls. Save line keeps the caption line on screen (or the one that just ended), the second line when Dual Subtitles shows one, a link to the moment the line started and a small still of the frame. Export writes a CSV that Anki imports as it is, with the stills in a ZIP to copy into Anki's collection.media folder, and then offers to delete the saved cards, with Undo. Up to 500 cards stay in this browser and go into your backups. The userscript saves text only and exports just the CSV. The idea comes from [youtube2Anki](https://github.com/dobladov/youtube2Anki) by dobladov and [asbplayer](https://github.com/killergerbah/asbplayer).
- Caption Study Mode, in Subtitle settings, pauses the video at the end of each caption line so you can read it or say it back. A Replay line button in the player controls plays the line again and pauses at its end. It follows the captions on screen, or your transcript language when captions are off. Auto-generated captions pause in the gaps between phrases, worked out from their word timings, and lines like [Music] don't pause at all. Nothing pauses during ads or live streams. The idea comes from [asbplayer](https://github.com/killergerbah/asbplayer) by killergerbah and from Language Reactor.
- Dual Subtitles has a new switch, Selectable Second Subtitles. Turn it on and you can select the second line's words, and a popup dictionary like Yomitan can read them. Clicks anywhere else on the video still reach the player.
- Turn Off YouTube's Keys, in Video Player settings, lets you switch off YouTube's own player keys one at a time: Space, K, J, L, the arrows, M, F, T, I, C, the number keys, Home and End, comma and period, < and >, Shift+N and Shift+P, and /. A key you switch off does nothing on the player, so a stray press won't pause, mute or skip the video. Typing in search, comments and chat works as before, and Space still presses a focused button. The idea comes from [Youtube Keystrokes Blocker](https://github.com/Life-Experimentalist/Youtube-Keystrokes-Blocker) by Life Experimentalist.
- Subtitle Styling has a new switch, Keep Creator Caption Styles, on by default. When a video's captions come with their creator's own colors or placement, like color-coded speakers or lines moved up out of the way of on-screen text, your color, background, shadow and position settings step aside for that track. Your font and size still apply, and plain tracks look the way you set them.

### Fixed
- Screenshots with subtitles painted each caption line twice. They paint it once now.
- Turning Caption Text Shadow on or off changes the captions right away instead of after a reload.
- Dual Subtitles works on videos you reach by clicking around YouTube, not only the one the tab first opened. Its Auto language also stops picking the language YouTube's own captions are already showing. The extension couldn't read YouTube's player, so after an in-page navigation it found no tracks, and it compared against your browser's language instead of the captions on screen.

## [4.122.0] (2027-01-01)

### Added
- RSS Feed Link now puts a second link next to the first, RSS, no Shorts, which subscribes to the channel's videos without its Shorts. Your feed reader won't fill up with Shorts you'd have to mark as read by hand.
- Comment Draft tells you when Edge has marked the draft as AI-written. Edge hides a string of invisible characters in text from its built-in model, and that mark goes into the comment with the draft, so the status line now says so when the draft carries it.

### Fixed
- The side panel's storage card no longer reads and measures everything you have stored each time something saves while the panel is open. Browsers that can count keys and bytes on their own (Chrome 130 and later) now read just the settings and hidden-video lists it shows, and a burst of saves redraws the card once a second at most.
- The on-device video chat now asks the built-in model for its answer in a fixed JSON shape, so it comes back usable instead of costing you the question. Edge also leaves its invisible AI mark off answers made this way. When the mark does turn up, in a browser that can't hold to the shape or in a summary, it no longer breaks the answer or the timestamps it links to.

### Changed
- The build can now make the Firefox package for a listed addons.mozilla.org upload. Run it with `--amo-listed` (or `ASTRA_AMO_LISTED=1`) and it adds `astra-deck-store-safe-firefox-amo-v*.zip`, which leaves out the self-hosted update URL as Mozilla asks. Builds without the flag don't change.

## [4.121.0] (2027-01-01)

### Added
- Always Best Quality now passes over the tiers YouTube makes by upscaling a lower-resolution upload with AI (the ones marked Super resolution in the quality menu), so you get the real upload. It reads YouTube's own tag on each stream, which also catches videos where the menu shows no label. A quality you set in Per-Context Quality is left as you chose it. To get the upscaled tiers back, turn off Skip AI-Upscaled Tiers under Always Best Quality.

### Changed
- On Firefox, your saved download format and quality now go to Astra Downloader only after you allow it. Firefox counts them as settings data, which it asks about separately, so the toolbar popup has a new Send download settings switch that shows Firefox's prompt. Until you turn it on, downloads (Auto Download on Visit included) use MP4 or MP3 at the best quality, and the first one that skips a setting you changed tells you why. A menu item that names its format, like Download Audio (MP3), still gets that format. Chrome and Edge work as before.

### Fixed
- Watch Page Tabs now shows its Description, Comments, Chapters and Transcript labels in your language instead of always in English. Screen readers also hear which view is showing, since each button says whether it's pressed and the bar has a name.
- The live chat keyword filter no longer misses a word near the end of a long message. When YouTube reused a chat row for a new message from the same person, with the same length and the same opening, the filter kept its old verdict.

## [4.120.2] (2027-01-01)

### Fixed
- The Sticky Live Chat and Clean Share Menu descriptions now say everything the two settings do. Sticky Live Chat also floats chat over the video in fullscreen, where you can drag it and change its opacity. Clean Share Menu also sends links in descriptions and comments straight to their site, skipping YouTube's redirect page. Neither description mentioned it before, in settings or in the README.

### Changed
- The build tools move to `minimatch` 11.0.33 and `brace-expansion` 5.1.6. Both older releases had advisories posted on their own project pages (2026-12-31 and 2026-11-11), which `npm audit` doesn't show. Neither package ships inside the extension or the userscript.

## [4.120.1] (2027-01-01)

### Fixed
- The SponsorBlock channel chip under a video's channel name now darkens when you hover it in YouTube's light theme. Its light colors used to hide the hover.
- The SponsorBlock channel chip, its skip profile menu and the button on the ad-blocker warning card had pale blue focus outlines in light theme that barely showed against white. They're a darker blue now.
- The Snooze button on the Digital Wellbeing daily limit card was white on white in YouTube's light theme. You can read it now.
- Subscription Groups chips had lost their purple and blue tints to the toolbar's plain button style, and in light theme the selected chip went white on light grey when you hovered it. Chips keep their colors now and darken a little on hover.
- In live chat with YouTube's light theme, the "Top chat" menu label was dark text on the chat's dark header. The header buttons also showed no outline when you tabbed to them. Both are fixed, and message timestamps are a little easier to read.
- Hide Voice Search and Vocal Remover now show a crossed-out microphone in settings. The icon they named didn't exist, so both fell back to their section's icon.
- The popup scrolled sideways at 200% zoom or in a narrow window, because the fix that got the toolbar popup opening again only let it shrink down to 320 pixels wide. It follows the window down to 200 pixels now.
- The download size next to each quality now gets its "~" when Astra Downloader says the size is only an estimate. Sizes the Downloader estimated used to look exact.
- Turning the built-in ad rules back on from the ad-blocker warning card could fail if another YouTube tab loaded at the same moment. The rules stayed off until the next page load. Pausing them had the same problem the other way around.
- Hovering a SponsorBlock segment on the progress bar now shows its category, with a color swatch, in YouTube's own preview above the bar. Cached segments say when they were cached, and the label sits on a dark pill so it stays readable over bright frames. The old hover text never appeared because the markers let the mouse pass through to the bar.

## [4.120.0] (2026-12-31)

### Added
- Bulk Card Actions can save the videos you picked to one of your playlists. Press Save to playlist, pick a playlist from the list YouTube offers in its own Save dialog, and up to 50 go in with one request. Playlists that already hold every pick are greyed out. The button only shows while you're signed in.
- Hide Channel Banner and Backdrop hides the banner art at the top of a channel page, and the video some channels now play behind their name. It's off by default and doesn't touch the name, subscribe button or tabs.

### Fixed
- Undo in the Watch Later Workbench sends the action name YouTube's own Watch Later button uses. It sent a shortened name YouTube doesn't accept, so restoring a removed video could fail.

## [4.119.0] (2026-12-31)

### Added
- The Daily Watch Limit has a hard mode. Set Daily Limit Action to Hard block and reaching your limit pauses the video behind a prompt with no dismiss or snooze. Escape, a reload, a new video and an earlier dismissal all leave it blocked until local midnight. Snooze or dismiss stays the default, so nothing changes unless you pick it.
- New Comment Danmaku switch under Video Player, off by default. What people wrote next to a timestamp in the top comments flies across the top of the video at that moment, the way Niconico and Bilibili show comments. It keeps to four rows and twelve lines, pauses with the video, clears when you seek, and has its own opacity slider. With Comment Timestamps on the Progress Bar also on, the two share one comment lookup.
- Video Hider has a Blur instead of hide box beside the keyword filter. Words you put there (a show, a team, a game) blur the thumbnail and title of matching videos on Home, Search, the watch sidebar and Shorts shelves, and the title of a matching video you're watching. Hover or Tab to a card to see it. It takes the same words, `!exceptions` and `/patterns/` as the keyword filter.

### Fixed
- Hide Comment GIFs and Images now reads its selector from the extension's selector list, which 4.118.0 shipped without it. It worked on its built-in fallback until now.
- A custom accent color now reaches the newer style of feed and search chips, and it shows on the selected chip with Styled Filter Chips on as well.

### Changed
- Transcript Q&A asks Chrome's on-device model for its most predictable answers on Chrome 160 and later, so the same question gets the same answer more often. Older Chrome keeps working as before.

## [4.118.0] (2026-12-31)

### Added
- If you installed Astra Deck from a ZIP, the popup now tells you when a newer release is on GitHub, with a button that opens its download page. It reads the known-breakage list Astra already downloads, so it makes no new request. Store installs never see it, dismissing it keeps it quiet until the next release, and there's a switch for it under Diagnostics.
- New Hide Comment GIFs and Images switch under Comments. It hides the GIFs and pictures people attach to comments and keeps the comment text. If YouTube renames the attachment, a selector list refresh can fix it without waiting for a release.
- The Return YouTube Dislike count's tooltip now adds the last real like and dislike counts RYD recorded from YouTube in early 2022, when it has them.

### Fixed
- In the userscript, when Tampermonkey can't add the page-world scripts (a strict page policy or a manager setting), Copy diagnostics now says so. The userscript used to report them as loaded, and the features that need them just didn't run.

## [4.117.0] (2026-12-31)

### Added
- If you set Astra Deck's site access to "On click", or to a site list that leaves out YouTube, the toolbar icon now shows a "!" and the popup says why nothing is happening. Its Allow button asks the browser for access again. On Chrome 133 and later, YouTube tabs also offer Chrome's own access prompt. Nothing changes if YouTube access is already allowed.

### Fixed
- Undo in the Watch Later Workbench now signs its request the way YouTube's own signed-in pages do, so putting a removed video back should work on signed-in accounts, brand channels included. It used to send cookies only, which YouTube likely refused without saying so.
- The build tools no longer pull in `minimatch`, `adm-zip`, `node-forge` or `adbkit` releases with known advisories. Most of the 2026-12-24 to 2026-12-30 advisories were posted only on each project's own page, so `npm audit` didn't list them. None of these packages ship inside the extension or the userscript.

## [4.116.0] (2026-12-26)

### Added
- Comment Timestamps on the Progress Bar reads a video's top comments and puts a dot above the progress bar wherever people link to a moment. Hover a dot for the time, how many comments mention it and what they say, or click it to jump there. Since it reads the timestamp links YouTube already makes, comments in any language work. It's off by default. Based on [YouTube Comment Timestamps](https://greasyfork.org/scripts/613069) by shuriken48 and Ricardo Moura's [comment markers on the progress bar](https://greasyfork.org/scripts/611911).
- Open Streams on Live Chat switches a stream's chat from Top chat to Live chat every time it loads. Top chat hides whatever YouTube guesses is spam, and Live chat shows everything. Switch back by hand and that sticks for the chat. Off by default, and the idea is EndzE's [YouTube - Default To Live Chat](https://greasyfork.org/scripts/604260).
- New switch, off by default: Speed Through Silence plays the quiet stretches of a video at twice your speed (up to 4x) and drops back the moment someone talks. Pick a speed yourself while it's sped up and yours wins. Live streams, ads and paused or muted videos are left alone. It can't run alongside Heatmap Smart Speed, since both set the speed. From Hasan Beder's [YouTubeTempo](https://greasyfork.org/scripts/542866).
- Vocal Remover (off by default) pulls the lead vocal out of most stereo songs for karaoke by cancelling what sits in the middle of the mix. The bass stays. Thanks to heyqule's [Youtube HTML5 Karaoke](https://greasyfork.org/scripts/423603) for the idea.
- Hide Shorts Remix Button takes Remix out of the buttons beside a Short. It goes by the icon, so YouTube's language doesn't matter. Off unless you turn it on. Idea from Ricardo Moura's [YouTube Hide Shorts Remix](https://greasyfork.org/scripts/612798).
- Load Subtitle File (off by default) adds a player button for opening an .srt or .vtt file from your computer. The captions keep time through seeks and speed changes, move up when the player controls show, and clear when you leave for another video. Click the button again to take them off. Based on FaQxD's [YouTube Local Subtitles](https://greasyfork.org/scripts/579408).

## [4.115.2] (2026-12-26)

### Changed
- Redirect Shorts switches to the normal player without reloading the page. Clicking a Short opens it in the watch player straight away, a Short you land on from a link changes over in place, and Back from it returns to the page you came from instead of bouncing back to the video. It also sidesteps YouTube sending some Shorts back to the Shorts player. The idea comes from [YouTube Shorts to Watch](https://greasyfork.org/scripts/610137) by csjune and [Redirect YouTube Shorts](https://greasyfork.org/scripts/538083).

### Fixed
- The Live diagnostics side panel can be closed again. Brave's sidebar can show it without a close button of its own, so once it was open it stayed open. The panel now has its own close button in the top corner, and the popup's Dashboard button turns into Close dashboard while the panel is open.

## [4.115.1] (2026-12-26)

### Fixed
- Clicking the toolbar icon opens the popup again. On current Chrome and Brave it came up as an empty speck about 25 pixels across, because its size was worked out from a window that hadn't grown yet. It now opens at its full 420 by 600.
- Shorts open in the normal video player again with Remove Shorts on. Saving Remove Shorts used to switch Redirect Shorts off, though the two work together (one hides Shorts shelves, the other handles a Short you open anyway). Your next YouTube visit turns Redirect Shorts back on if that's what switched it off.
- "Check for a fix" and the background page-rule refresh have current rules to offer again. The signed rules file on GitHub had stayed at 4.114.0, which 4.115.0 refused as older than its own.

### Docs
- The README's settings and Theater Split screenshots show 4.115.0. The Theater Split pair now has Like, Download and the tool buttons on one row at 1440px.

## [4.115.0] (2026-12-24)

### Added
- Import now reads settings exported by UnTrap, ImprovedTube and Control Panel for YouTube, in the toolbar popup and in the settings panel on YouTube (so userscript installs get it too). It names what carries over and what has no match, and Undo puts your old settings back. Unhook has no export, so INSTALL.md lists the closest Astra settings instead.
- Local Summary now works with no AI model and no API key. When Chrome's built-in model isn't there and you haven't set up a provider, it picks key lines from the captions on your device, word for word, with timestamps you can click to jump to that moment. That covers Firefox and most userscript installs, where the button used to end in a missing key error.
- Comment Draft Button. Type a few words in YouTube's comment or reply box, press Draft, and they come back written up as a comment you can edit or undo. It uses Chrome's built-in model on your device, or the AI provider you set up when there isn't one. It never presses Comment for you. Off by default, under Comments.
- Settings Profiles has its controls now. Turn it on and its card lets you save your settings under a name, switch between saved ones, rename or delete them, and undo any of that. Switching takes effect right away with no reload. The description used to promise all this and there was nothing to click.
- Watch Time Tracker shows what it counts. Its card in the settings panel lists today, the last 7 days and all time, moves while a video plays, and has a Reset you can undo. Until now it kept count and never showed you the number.
- Per-Channel Intro/Outro Skip can be set now. A button beside the channel name opens a small form for the seconds to skip at the start and the end, typed in or taken from where the video is. It skips on that channel's videos and leaves ads and live streams alone. Until now there was no way to save a time.
- Hide Home Feed leaves Home empty except for the search bar and the sidebar. A "Show feed this time" button brings the feed back until you leave the page. It is off by default.
- Hide "Most Relevant" in Subscriptions, off by default. It removes the shelf YouTube puts above your newest uploads and leaves Shorts and everything else.
- Hide Guide Elements can now hide YouTube TV, YouTube Music, YouTube Kids, YouTube Labs, Podcasts, Playables, Memberships and Charts. Entries YouTube has dropped from the sidebar say so in the panel.
- Settings search understands how people ask. Type "old layout", "right sidebar" or "how do I turn off autoplay" and the right setting comes up, with the closest five as buttons at the top. Words can be in any order, English names work in every language, and the popup finds the same settings.
- The Transcript Sidebar follows the video. The line being spoken stays in view, a seek moves the list right away, and scrolling the list yourself stops it until you press "Back to current line". With reduced motion it jumps instead of gliding.
- A feature marked Failed or Degraded in Feature Health now has a "Check for a fix" button. It fetches the latest signed page rules once. If the feature is still broken, "Report this" shows you everything a bug report would say (the feature, what went wrong, the kind of page, your Astra Deck version and your browser) and then opens the GitHub form with it filled in. Nothing is sent for you, and video links, channel names and private settings are never part of it. The feature bisect offers the same report for the feature it blames.
- Settings that only the popup could change now have rows in the settings panel, each under the feature it belongs to: the five Per-Context Quality values, the break interval and daily limit, the wheel seek step, the alternative frontend address, your caption languages, the tab channels open on, the open thumbnail button and AI tags for subscription groups.
- Two switches for skipping with the keyboard. Hide Seek Chip removes the small "+5" bubble from the progress bar, and Keep Time While Seeking keeps the time, the buttons and the full-screen title on the player, which YouTube now fades until you stop.
- Title Font changes the font of video titles and nothing else. Pick Roboto to get YouTube's older title font back, or your system's font, or an easy-to-read one.
- After an update, the settings panel shows a "New" button beside "Changed" with the number of settings you have not seen yet. Press it to list them. The number goes away once you have looked, and a new install never sees it.
- If SponsorBlock, DeArrow or Return YouTube Dislike is installed as its own extension, Astra's version now steps aside on that page instead of doing the same job twice. The setting's row says so, with a button to use Astra's anyway.
- Hide Videos You Pass Over, under Video Hider, keeps a video off Home once you've passed it over in several separate visits. You pick how many visits it gets, from 2 to 20. Opening the video starts its count again. The counts stay on your device, drop off after 30 days, and Forget counts clears them. It's off by default, and it leaves Subscriptions and search alone.
- Remove Shorts has a switch for each place: Home, Subscriptions, search, beside videos and channel pages. They start out the way it worked before, so search still shows Shorts until you turn that one on.
- SponsorBlock can play a skipped segment when you rewind into it (Play Segments You Rewind Into). Playing up to it from earlier still skips it.
- SponsorBlock can stop a skip up to 3 seconds early, so the first word after a segment isn't cut off (Resume a Moment Early).
- Classic Sidebar keeps the menus in YouTube's new left sidebar open under their old headings, puts the Subscriptions link back under Shorts, and shows the links the new You menu leaves out, such as Liked videos. Sidebar Channels A to Z lists your subscriptions there by name, including the ones behind Show more. Both are off by default. The idea comes from Control Panel for YouTube and YouTubeTweak.
- Profile Switch in the Top Bar puts two of your saved profiles in YouTube's top bar with the one in use filled in, so one click changes over without a reload. It's under Settings Profiles and needs two saved profiles. If a switch drops changes you hadn't saved in any profile, a notice says so and has an Undo. The idea comes from the SwitchTube study by Kai Lukoff and colleagues.
- Digital Wellbeing can now build up to a reminder instead of springing it on you. Turn on Dim YouTube Before a Reminder and the video, the thumbnails and the page darken in five small steps over the last five minutes before a break or a limit. Text stays easy to read. The daily limit also has a Snooze 5 Minutes button. The slow build-up follows a study called "Can't Stop", where it held up better than pop-ups.
- Skip Auto-Generated Captions keeps machine-made captions from coming on by themselves. You get captions somebody wrote, or none. The CC button, the `c` key and the player's settings menu still turn them on for the video you're watching, and YouTube keeps remembering that you like captions.
- Caption Timing adds a player button that moves captions up to 10 seconds earlier or later, a tenth of a second at a time, for videos where they don't match the sound. The second subtitle line moves along, and the next video starts back at zero.
- Preferred Audio Track Language takes a list. Type `ja, en` in the new Audio Languages box and the first one the video has is played.
- Hide Channel Watermark takes the channel's logo off the corner of the video. Captions stay where they are, and a click on that spot goes to the video.
- Let Pitch Follow Speed makes the sound higher when you speed a video up and lower when you slow it down, like a record player.
- Hide Subscribed Channels on Home, under Video Hider, keeps channels you already follow off Home so it has room for new ones. They stay in Subscriptions, in search and beside videos. The list of your channels is read from YouTube's sidebar, stays on your device and goes away when you switch it off.
- Play All on Channel Tabs (off by default). It puts a Play all button beside the sort chips on a channel's Videos, Shorts and Live tabs, and plays that tab from the newest video. It's left off tabs with nothing to play, and when YouTube hides the chips on a small channel it sits just above the videos. You can also switch it from the channel page's quick controls.

### Fixed
- On YouTube's light theme you can see where the keyboard is. The focus ring on Astra's menus, close buttons and AI dialogs was a faint red that measured 2.4:1, and the AI Summary library rows had a pale blue outline. The AI Summary search box and the Transcript Q&A question box also get an edge you can see, in both themes.
- The userscript hides ad slots the moment it starts. It used to set up its settings bridge and background work first, so an ad box the page added in that time showed for a moment.
- In a small window, or on a laptop zoomed to 200%, the settings panel gives descriptions the full width again. They were squeezed into a narrow strip beside the switch.
- Undoing a reset brings back a number set beyond the end of its slider, such as a 300 minute break interval, instead of the slider's highest value.
- "Find the feature that broke it" gives the real number of features in every language. All but English still said 291.
- The language you pick in the popup now reaches YouTube itself. In Chrome it only changed the popup, and every button and panel Astra adds to the page stayed in the browser's language. Live chat follows it too.
- AI Summary and Transcript Q&A say what went wrong. A rejected key, a model name the service doesn't know, an answer that couldn't be used and a video with no captions each get their own message with the next step. Most of them used to end in the same generic failure.
- Saved summaries always show their date. A long video title used to push it off the end of the row.
- Digital Wellbeing's break, daily limit and Shorts cards are fully translated. Parts of them were still in English.
- Reaction Spammer follows YouTube's light and dark chat again, its reactions are big enough to tell apart, and the buttons no longer touch.
- SponsorBlock's per-channel panel opens in full and stays open while you choose. YouTube's channel row was cutting it down to a sliver, and each choice closed it. The button beside the channel name is in your language too.
- SponsorBlock marks stay on the progress bar when a video was trimmed after someone submitted them.
- Subscription Groups' Health panel keeps its count of new videos. It dropped to zero a few seconds after the page opened, while Digest still listed them. Marking everything read from Health also stays in Health now.
- Digest counts every channel a group is showing. After you marked a group read it said "3 shown / 0 channels".
- In Subscription Groups, a group's channel count updates as you check channels on or off, Escape closes Health and Digest, and the keyboard keeps its place when the toolbar redraws. One of something reads as one ("1 channel") in every language that has a singular.
- When YouTube shows a plain notice where live chat should be (like "please update your browser"), you can read it. Astra's dark chat background used to hide the text.
- Transcript Q&A gives Chrome's built-in model its ground rules again (answer only from the transcript, and say where). Chrome had stopped reading them from where Astra put them.
- Hide Ask AI works again. YouTube rebuilt the Ask button and its panel, and the setting missed all of it. It now covers the button under the video and in the player, the card in the description, the panel itself, and the row that shows up in the "..." menu on a narrow window.
- In Hide Chat Elements, Emoji Button took the Super Chat button with it, and Support Buttons took the emoji button and the reactions down with it. Each one hides only its own buttons now. If you had Support Buttons on and miss the old look, Reactions has its own checkbox.
- Hide Chat Engagement now hides live chat's popup tips in every language. It only recognized one English sentence before.
- Video lengths are read correctly again. Search results draw the time twice ("7:037:03"), and Danish, Finnish and Indonesian pages write it with dots ("1.04.42"), so the length filter in Video Hider skipped those videos and shortest-first sorting put them last. This also fixes Show Playlist Duration, Playlist Enhancer sorting, DeArrow's cover fallback and the times in the transcript viewer.
- Show Playlist Duration no longer adds up a playlist left over from the page before, and the total grows as more videos load.
- Playlist Quick-Remove, Remove Watched and Watch Later Workbench check that the open menu belongs to the video you picked before they remove anything. YouTube reuses rows after a removal, so a slow menu could belong to the next video. Quick-Remove also stopped showing its button on playlists that aren't yours.
- Auto-Skip Chapters, Chapter Navigation and Anti-Translate Chapters work again. YouTube changed how it draws its chapter list and all three had stopped doing anything. Auto-Skip also waits for ads to finish now, and never acts on the last video's chapters.
- Chapter Jump Buttons and Copy Chapters as Markdown list each chapter once, with the right start time in every language.
- Anti-Translate Chapters also restores the chapter name shown in the player.
- Local Summary only read the first few minutes of a long video, because the text it gave Chrome's model was cut at 4,000 characters. It now sends the strongest passages from the whole video.
- Local Summary no longer hands off to an AI provider that has no key saved, or one your privacy profile blocks.
- The Study / Work Export buttons keep their pill style when Local Summary is turned off.
- Local Summary's messages and the model download progress are translated in all 11 languages.
- Auto-Enable Subtitles and Notify on AI-Dubbed Audio work on watch pages and Shorts. They asked the player for its caption and audio tracks from a place it doesn't answer, so they often did nothing.
- The userscript asks before it uses another site. A dialog lists exactly which sites a feature wants, and nothing is saved unless you allow it.
- Studio Comments has a full light theme. Comment cards, replies, sort buttons, badges, the comment search bar and the reply box are light and easy to read on light YouTube, also with Watch Page Restyle off. The icons keep their outline look.
- Player Dock no longer hides Astra's other player buttons. Sleep Timer, Screenshot, A-B Loop, Pop-out, AI Summary and the rest stay lined up beside the dock (only the extra Loop button steps aside while the dock's Repeat is on), and they go on the main player instead of the hover preview on Home.
- Renaming a subscription group opens Astra's own dialog instead of the browser's prompt. It follows the light or dark look, Enter saves, Escape cancels, a blank name isn't taken, and the keyboard goes back where it was.
- YouTube's search box stays usable in a narrow window. On Home and Subscriptions, Astra's header buttons squeezed it shut below about 820 pixels and then sat on top of the search button. Now the spare buttons fold away first.
- Widen Search Bar works again. The box fills the free space between the logo and the header buttons.
- Search While Watching works with the "Search or ask" box YouTube is trying on some accounts. Pressing Enter to pick a word in Japanese, Korean or Chinese no longer starts the search early.
- The userscript's menu in Tampermonkey is in your browser's language. It was always English.
- The buttons at the bottom of the settings panel keep their spacing in a narrow window, and dismissing the userscript's update note leaves the keyboard in the panel.
- Settings page names, dropdown choices, player button labels and most pop-up messages now follow your language. About a hundred of them stayed in English whatever you picked, and searching the settings for a page by its translated name found nothing.
- Monetization Indicator tells sponsored videos apart from the rest. It called every video a paid promotion, because YouTube keeps an empty label in every player. It also held on to the last video's answer when you moved to a new one, and never noticed SponsorBlock segments.
- The service health line in the toolbar popup no longer says "ago" twice outside English.
- Per-Context Quality holds now. With Always Best Quality on, the top quality came straight back over the one you'd picked for theater, full screen or a hidden tab. Leaving that view brings your earlier quality back, a new choice applies right away, and YouTube no longer remembers a hidden tab's low quality for every other video.
- Home no longer shows blank spaces where ads were. YouTube's new feed cards changed shape, so the ad was hidden but its empty cell stayed. Bulk Select also draws one outline per card again.
- Redirect Shorts can't get stuck reloading anymore. YouTube sometimes sends a Short straight back to the Shorts player. Astra now tries once more, then lets it play there.
- AI summaries, transcript answers and comment drafts work again with Gemini, whose old default model Google shut down in June. Each provider now gets its own current model when the model box is empty, and Ollama uses the first one you've installed. If you typed a model yourself, it stays. An empty, cut-off or declined answer says which it was, and so does a model name the provider doesn't know.
- When Ollama refuses the browser, the message names the setting that fixes it (`OLLAMA_ORIGINS`) with the exact value for your browser and a button to copy it. A missing key gets an Add a key button that opens the right box, and services that don't use a key no longer tell you to check one.
- Reddit Search Link (it was Reddit Comments) works. Reddit stopped answering the panel's requests, so everyone saw a message about a rejected key. It's now one button above the comments that opens Reddit's search for the video in a new tab. Astra no longer asks for access to Reddit.
- Color themes and OLED Black reach the whole page again: the background, video titles, descriptions, links and buttons. YouTube renamed its colors, so a theme only reached the masthead and sidebar.
- Astra's text on YouTube's dark pages is light again where that same rename had turned it nearly black, such as the live delay readout and channel handles.
- SponsorBlock and DeArrow recover when their main server is down. The backup they tried had stopped answering, so skips and titles waited out a second timeout for nothing. The backup is now SponsorBlock's own second server, and saved settings that named the old one switch over.
- A length of zero reads as 0m or 0s again. On current Chrome it came out as an empty space.
- Per-channel settings work on channels whose handle isn't written in Latin letters. Speed Memory, SponsorBlock's channel choices, DeArrow's and the rest couldn't tell which channel you were on, so nothing saved.
- Color themes and OLED Black color the restyled watch page too: the video details, buttons, description and comment box. With no theme picked, the frame around live chat is YouTube's own dark gray instead of a bluish black.
- With Watch Page Restyle on, the "...more" under a description is easy to read. It was a faint purple.
- The `?ytkit=safe` link turns every feature off again on a watch page. YouTube was removing it from the address before Astra started.
- Hide Ask AI now also removes the Ask button, image button, and Ask suggestions in the search box, and the Ask button on Shorts. Your past searches and normal suggestions stay.
- Hide AI Summary now also removes the AI summary in the description and the chat summary at the top of live chat. Pinned messages stay.
- On the welcome card, the Recommended badge no longer covers the title in German, and Arabic text lines up on the right.
- The popup and side panel show settings by the same translated names as the main panel. They used to make a name up from the English storage key.
- In a narrow window, the settings search box no longer covers the panel's title, and sidebar names no longer split in the middle of a word.
- Text boxes in the settings panel (quick links, comment filter rules, comment languages, channel lists and the watch page layout list) used to accept a line they couldn't use, say it was saved, and then ignore it. Now the box turns red, says what it expects, and goes back to your last good text when you leave it.
- The Transcript Sidebar's status line is no longer cut off, and it doesn't mention link expiry dates any more.
- Feature Health marked DeArrow, SponsorBlock and other working features as Degraded on every page, because the check for missing page elements always came back empty. Switches that hide a button are no longer called broken on videos that never had that button.
- The Firefox lint used by the build no longer pulls in a `domutils` release with known advisories. None of it ships inside the extension or the userscript.
- The popup said 171 of 492 settings were on in a fresh install, because every size and list with a value counted. It now counts switches only, which is 89 of 373.
- The language picker in the popup cut off every name at its real width. It has a full row to itself now, and the note about how much of a language is translated is itself translated.
- The sidebar switch for YouTube's Live page was labeled "Active" in nine languages. It now uses the word YouTube itself uses there.
- Disable Autoplay Next Video could leave autoplay on. YouTube ignores its own switch for the first moments of a page, and the one click could fall in that window. The switch is now checked for ten seconds after it appears, and turning autoplay back on yourself holds for that video.
- Hiding the player's autoplay switch left an empty spot beside the gear that still turned autoplay on when clicked.
- Transcript Q&A tells you when a chat has grown too long for the on-device AI model and offers a fresh one. Answers now come in your language, or say why they can't, and closing the panel stops the model.
- Transcript Q&A no longer blames storage space when a long video is too much for the on-device model. It asks again with fewer passages, and Local Summary moves on to key lines for a video whose language the model can't read.
- The quality you pick for embedded players under Per-Context Quality is applied now. The feature only ran on watch pages, so that choice never did anything.
- Thirteen rows in the settings panel, most of them under SponsorBlock and DeArrow, showed the same gear because their icon didn't exist. Each has its own icon now.
- A slider in the settings panel shows the number that's saved, also when you set a higher one in the popup than the slider reaches.
- The Reset button on a changed setting no longer covers the end of its description in German, French, Spanish and Russian.
- German messages now say "du" everywhere instead of switching to "Sie" in 187 places, Italian words got their missing accents back, and Chinese uses one form of address. Long dashes are gone from the ten translations.
- Studio Comments no longer redraws every like button about 28 times a second. That kept the browser working for as long as comments were on the page, and the keyboard lost its place on the button.
- With a lot of features on, a few that kept redrawing themselves could get a dozen others paused until you opened another video. Live Latency Catch-up, Comment Navigator, Playlist Enhancer and Enhanced Channel Info now leave the page alone when nothing changed, and only the feature causing the trouble gets paused.
- After sorting the comments differently, Comment Handle Revealer no longer leaves the previous commenter's name beside someone else's handle. YouTube reuses the same places in the list for other comments, and Astra now notices.
- Translated comments keep their links and emoji when you go back to the original, and a translation no longer stays on another person's comment after a new sort.
- Comment Enhancements marks only the video's own channel as the creator. It used to mark every verified commenter, and also anyone whose handle was part of the channel's name.
- Highlighted like counts in Comment Enhancements follow their comment when the sort changes.
- Comment Search no longer searches the comments that were there before a new sort.
- Disable Autoplay Next Video keeps trying to switch autoplay off in a tab you opened in the background, even after a long while there.
- Undoing a reset brings back a dropdown value that isn't in its list, instead of leaving the dropdown empty.
- A setting you change in the toolbar popup is no longer replaced by older text still sitting in the settings panel.
- Anti-Translate no longer writes the whole description over the views and date line. The original description now sits where the translated one was, with its web addresses and times as links, and a description that was never translated is left alone.
- Anti-Translate also restores the description of every video you click to afterwards. It only worked on the first one you opened.
- Precise View Counts works again. YouTube had moved the count and it changed nothing. The exact upload date shows beside it, and the full number stays when you fold the description.
- Normalize Clickbait Titles works on the video cards YouTube shows today, including the ones beside the player and on channel pages.
- Normalize Clickbait Titles changes every shouted word. Short ones such as "THIS" and "BEST" used to stay in capitals, "DON'T" became "DON't", and mixed-case names such as "iPhone" lost their capitals.
- A title changed by Anti-Translate or Normalize Clickbait Titles no longer stays on the page after you move to another video.
- Clicking into Quick Links, Custom CSS or a filter list in the popup's settings list and out again no longer joins all its lines into one and saves that. Settings with several lines now get a box that shows them.
- Codec Selector and Force H.264 Codec apply to the first video you open in a tab. They only took effect from the second one on.
- Force Standard Frame Rate now really keeps videos at 30 frames per second. It used to gray out the 60 fps choices in the quality menu and leave the video at 60.
- Live Catch-up Max Rate goes as high as you set it. It stopped at 1.5x even with 2x picked, and it still slows down near the live edge.
- With Screen Reader Notices on, Astra's pop-up notices are read out from one fixed place on the page, which more screen readers pick up.
- Anti-Translate Chapters and the chapter list in a transcript export keep working after you click through to another video.
- More than 20 settings say what they do more accurately, in all 11 languages. Among them are UI Font Size (YouTube's own size is 10), Layout Profile, Comment Enhancements and the ones that ask YouTube for extra data.
- A space typed before or after a value in the popup's settings list is dropped when it's saved.
- Anti-Translate Transcript works again. YouTube's new transcript panel ignored it and showed a translation. It now opens in the video's own language, and a language you pick in the panel's menu still wins.
- Selected text is no longer green with black letters, and YouTube's captions keep their own look, unless you turn on Custom Text Selection Color or Subtitle Styling. The colors and sizes under those switches were used even with the switch off. Custom CSS had the same fault and kept restyling the page after you turned it off.
- With Logo Click → Subscriptions on, clicking the YouTube logo opens Subscriptions. The address was right but the click still went to Home.
- Filter Feeds Before Render also removes a blocked channel's videos beside the player and in YouTube's newer feed cards. Mixes, playlists and courses stay.
- Screen readers hear Astra's notices while the settings panel or another Astra window is open, and with Compact Clean UI on, which hides the pop-ups themselves.
- The privacy policy and the popup's list of outside services now name `dearrow-thumb.ajay.app`, the host DeArrow's cover images come from.
- UI Font changes all the text on the page again. YouTube renamed most of its text elements, so on a watch page only a few lines still followed your choice.
- Long text in the settings search box no longer runs underneath the filter buttons.
- Hide Watched Ratio keeps its percentage when you import a backup or switch settings profiles. A saved 80% came back as 1% and hid nearly everything you'd started.
- Moving Video Hider's view, age or upload sliders goes over the open feed right away. Before, the new number only counted from the next page on.
- In the light theme, the number tiles and buttons inside a settings card have visible edges again.
- With Remove Shorts on, a video whose description links to a Short no longer loses its whole description.
- Remove Shorts keeps the Shorts link out of the sidebar on every page. It used to come back on search and channel pages.
- Download errors give steps that work. A PO token error used to tell you to start a separate program that Astra Downloader never uses, and the downloader's status row warned that it wasn't running. A missing JavaScript runtime now points to the setting in Astra Downloader that fetches one for you.
- Four settings ran for everybody even though they start switched off. Search results came sorted by upload date (Search Filter Defaults), watched videos were dimmed (Hide Watched Videos), every player had an AI handoff button, and English audio was picked whenever a video offered it (Preferred Audio Track Language). They now stay off until you switch them on, and the three dropdowns have an Off choice. If you had picked something other than the preset choice, it stays on. If you liked how it was, pick your choice in the dropdown again, or turn on the audio language switch.
- The playback speed switch in the popup and side panel works again. It did nothing, because the speed set in the panel counted as on either way.
- The small label on a message (Done, Heads Up, Issue) follows your language, and so does the userscript's question about access to another site. Both were English whatever you picked.
- With Explain hidden cards on, the "Hidden by Video Hider" notes on Home take exactly one card's place. Longer ones used to push the other videos out of line.

### Changed

- The welcome card starts with what's already on, in plain words. Presets come next, and skipping a step no longer skips the rest.
- The build choice on the welcome card shows up only in the version that has extra tools to turn on.
- Every preset lists the settings it changes, on the welcome card and on its own card in Settings. Pressing it again, or Undo, puts your settings back.
- About 130 setting descriptions now say what you'll see and when to use them, in two sentences or fewer and in all 11 languages. A few settings got plainer names to match: Full Page Loads, Screen Reader Notices and Accent Color on YouTube. The VLC, MPV and Cobalt settings say they need GitHub-Full Profile switched on in the toolbar popup first, and Storage Quota Management lists everything it clears.
- The messages from the bulk selection bar say in plain words what YouTube was told and what Astra hid.
- Studio Comments, Watch Page Restyle, the Transcript Sidebar, Reaction Spammer and Study / Work Export load only when you turn them on. YouTube pages no longer read 335 KB of code for features you don't use.
- The README covers installing and using Astra in about 250 lines, with the settings reference at the end. Build and release notes are in CONTRIBUTING.md, and the userscript's differences are in INSTALL.md.
- The SponsorBlock mirror (sponsorblock.kavin.rocks) is gone from the host lists, since it stopped answering. If your settings still named it, SponsorBlock and DeArrow use the official hosts instead, and the extension no longer asks for access to that site.
- Firefox builds now need Firefox 153 or newer, the current ESR (it was 142). That lets the cookie handoff to Astra Downloader always check which page asked for it.

### Tests
- The a11y smoke's page fixture answers the language-file request the page now sends to the background worker. It answered with nothing, so the locale lanes measured English everywhere they draw into YouTube.
- The live MAIN-bridge smoke waits for YouTube to finish drawing the watch page before it navigates. On a busy machine it navigated too early and timed out, and a timeout now says which page was on screen.
- The predicate precedence test runs on a frozen clock, so a slow first run can't trip the 5 ms budget and fail it on timing.

## [4.114.0] (2026-12-21)

### Fixed
- Saved AI keys and Astra's internal permission records stay private in the userscript, even from a script that lists or clears all of its storage. A save that writes several things at once is undone completely if one part fails, Filmot keys work in the userscript too, and Astra fetches only its own files from GitHub's raw file host. A download named like `CON.tar.gz` gets a name Windows accepts.
- Player features hold up better. A very large update between Astra's two halves is undone instead of freezing the player features after it, and page scripts can't change why Astra thinks the page changed. Quality, Audio-only and the shared audio features follow you onto Shorts and read /embed/ and /live/ links, and Markdown exports escape titles, chapters, notes and captions that come from uploaders.
- Backups and sync put things back properly when something fails. The settings panel turns down a backup from a newer Astra Deck instead of dropping the parts it doesn't know, a filter list import keeps its Undo even if putting things back fails, sync no longer calls a half-finished rollback repaired, and the saved AI key comes back if the browser won't hold it for the session.
- Features clean up when you move between videos. Timers and late answers from the last page no longer act on the next one in SponsorBlock, DeArrow, Watch Later, Subscription Groups, Digital Wellbeing, live chat, the transcript viewer and a dozen others. SponsorBlock ignores players other than the main one, DeArrow isn't fooled by hidden leftover pages, Watch Later reads Spanish "semanas" and short minute labels, Subscription Groups keeps infinite scroll working after a sort and reads OPML files safely, and Sticky Video Header puts the dislike styles back cleanly.
- Keyboard and focus fixes across Settings, the popup, the side panel and several tools. Starting Element Zapper from Settings closes Settings first and brings focus back when you cancel. The Changed filter hides empty sections and says when nothing changed. Escape in a search or text box clears it instead of closing the whole window. Download Health, Sleep Timer and Video Notes stop repeating the same screen reader announcement every few seconds or on every key, and the last YTKit tooltips now say Astra Deck.
- OLED and color themes stay on dark YouTube and no longer black out the light theme. Player readouts (seek, volume, speed, live delay, time left) and the quick links menu stay light on dark in light mode, and more than a dozen panels got readable light colors, among them Watch History Analytics, the blocked channel dialog, the Reddit panel, the bulk selection bar and Download History. Windows High Contrast shows checked switches and focus rings, floating panels fit a phone-width window, and the Nyan progress bar respects reduced motion.
- Anti-Translate restores original titles for channels whose handle or address isn't in plain Latin letters, such as Japanese, Korean, Cyrillic or accented handles. Their answers used to be dropped.
- Original Audio Track skips AI-dubbed tracks that YouTube marks as the default, picks the real original first, and works on Shorts.
- Settings sync merges changes made on two devices at the same time, settings and block lists both, instead of keeping only one side.
- Transcripts load more often. When YouTube blocks the usual routes, Astra goes straight to YouTube's own transcript panel instead of retrying, and a blocked transcript says so instead of claiming the video has no captions or that your key was rejected.
- Video Hider, Subscription Groups, Sort Comments, Auto-Like, Hide Jump Ahead, Hide Members Only and Playlist Quick Remove work when YouTube isn't in English. They looked for English button labels.
- Video Hider's guard against rules that would hide too much works again. It was failing without a word.
- The last English text in Astra's page features is translated into all 11 languages.

### Added
- SponsorBlock and DeArrow can use `api.sponsor.ajay.app` as their main or backup server.
- Local Summary and Transcript Q&A show how far Chrome's on-device model has downloaded.
- Stop Shorts Looping pauses a Short on its last frame instead of starting it over (replay and Shorts Auto-Advance still work), and Hide Shorts Shop Stickers hides shopping stickers, tags and product cards on Shorts. Both are off by default.
- Hide Recommendation "New" Badges, off by default, takes the New badge off videos beside the player and keeps LIVE and Members badges. Disable Ambient Mode covers Shorts on desktop too.
- Auto-Enable Subtitles takes a list such as `ja, en`, prefers captions a person wrote over automatic ones, and applies a change right away.

### Performance
- YouTube pages start faster. Thirteen features that are off by default (about 615 KB, among them Sticky Video, Subscription Groups and Return YouTube Dislike) load only when you turn them on, and the first feature now paints in about 97 ms.
- Peeled `watchLaterCleanup` and `watchLaterWorkbench` (-914 lines from `extension/ytkit.js`, reclaiming 42.6 KB in `YTKit-app.user.js` and ratcheting `scripts/monolith-peel-baseline.json` from 278 to 276) into a lazy-loaded `extension/features/watch-later/index.js` module, split `extension/popup.js` into 3 cohesive panel sub-modules (`extension/popup/diagnostics-health.js`, `data-flow-bisect.js`, and `schema-overview.js`), and split `tests/hardening.test.js` (742 KB, 526 tests) into 5 domain-scoped test suites.
- Subscription View sorts faster, and Video Hider stops rebuilding its patterns on every scan.

### Removed
- Removed 15 superseded legacy `v0.1.0` to `v2.1.0` userscript snapshots from `archive/` (preserved in Git history through commit `46c0929e`), reclaiming 7.40 MB of tracked-tree headroom (39.44 MB to 32.04 MB) under jsDelivr's 50 MB package limit.

## [4.113.0] (2026-12-18)

### Fixed
- Astra's buttons and panels read properly on YouTube's light theme. The Settings and quick-control buttons, the Player Download Menu, Speed Presets, the playlist tools, Copy title, the install prompt, the sleep timer, transcript search and batch, AI Summary and its citations, the settings search and the release note link all had colors written only for a dark page, so several showed white on white or dropped under the contrast floor when you pointed at them. Each one has its own light colors now, hover and pressed states included.
- Buttons inside Astra's panels keep the size and weight their feature gave them. A shared rule used to force every control to inherit its panel's font, which turned the mini player's play button and the blocked screen's main action into 10px text. Panels now pick only the typeface.
- Premium live chat gives YouTube's sign-in prompt and its link-styled buttons their own colors, so on a light page the prompt no longer sits white inside the dark chat.
- A missing AI provider key says so and tells you where to add one. AI Summary and Transcript Q&A used to call it an unexpected error or a rejected key. Other refusals (a provider the profile rules out, a rate limit) now show their own reason too.
- The video right-click menu behaves like a real menu now. It takes focus when it opens, arrow keys move through it, Enter and Space press a row without reaching the page, and Escape hands focus back where it was. It also keeps YouTube's own menu from opening under it on the player, and Show transcript goes through YouTube's own button.
- The anti-adblock and SponsorBlock buttons darken under the pointer instead of brightening, which lifted their white text below the contrast floor.
- Two YouTube tabs no longer undo each other's edits. Hiding a video, marking one watched, or blocking or allowing a channel in one tab while another tab saved its own change a moment earlier used to keep only the later save, so the first tab's hide came back. Both edits are kept now, and a video one tab unhid stays unhidden.
- Watch Time Tracker counts every tab's time. With two tabs playing at once, each tab's save could replace the other's, and seconds went missing from the day's total.
- Disable Hover Preview now stops the hidden preview from playing, so resting the pointer on a thumbnail no longer streams the video in the background. Clicking the thumbnail still opens the video and it plays as usual.
- In a window 900px wide or less, the settings panel keeps the GitHub link, Copy diagnostics, the downloader page and the version number in its footer. They used to vanish with the sidebar until the window got wider. The category tabs also stay one line each on a phone-sized window instead of stacking their icon over a clipped label.
- Theater Split keeps Like, Download, Add to Watch Feed and its two tool buttons on one row. On windows around 1366 to 1440px wide they wrapped onto a second line and pushed the comments down. Now Add to Watch Feed shows just its icon when the row is short on room, then Download does too if needed, and both labels come back when the column is wide enough. It's measured, so a longer label in another language folds the same way. In a narrow column the row also tightens its spacing and the like button's padding, since YouTube writes the like count longer in some languages ("20 Mio." in German).
- Hide Members Only works when YouTube isn't in English. It looked for the words "Members only", so a German "Nur für Kanalmitglieder" badge (or any other language's) left the card in the feed. It now goes by the badge's style, which is the same in every language. Video Hider's members-only rule reads it the same way.
- Dates and numbers follow the language you pick in Astra's popup, in the panels, the popup and the Theater Split header. With German picked in an English browser, the split used to say "Hochgeladen am Apr 23, 2005 · 451,747,188 Aufrufe". It now says "23. Apr. 2005" and "451.747.188". With no language picked they still follow the browser.
- Downloader failure messages and their advice now appear in your language in the toast, on the failed download card, and in the reconnect prompt with its Check again note. When the advice sends you to a button in Astra Downloader, it uses the name Astra Downloader shows in your language.
- The download card names what Astra Downloader is doing (merging, extracting audio, embedding metadata, trimming or generating subtitles) instead of saying Finishing for all of them. A download you cancel in Astra Downloader now reads Cancelled, not Failed with a repair prompt.
- The Export button in the settings panel saves the same backup as the toolbar popup. It used to leave out watch progress, watch time, resume positions and per-channel speeds, and its Import now restores them too (Undo included).
- Not interested on Thumbnails, the Watch Later quick button, and Bulk Select's Not interested and Don't recommend channel work again on YouTube's current feed cards, in any language. That covers Home, Subscriptions, channel grids and the watch page sidebar.
- Clicking the X or the Watch Later clock on a search result no longer opens the video as well. The two buttons also stopped sitting under Watch Feed's and Video Hider's buttons.
- A dismissed card's spot in the grid doesn't stay blank anymore after YouTube puts another video in it.
- Resolution Badge, Large Thumbnail Previews, Grayscale Thumbnails and Anti-Translate Thumbnails work on the current feed cards. Grayscale covers the Shorts shelf too, and Large Thumbnail Previews enlarges the hover preview again.
- Anti-Translate Thumbnails no longer puts an earlier video's picture back on a card YouTube reused. On the watch page it also stopped giving every sidebar thumbnail the picture of the video you're watching.
- Subscription Groups works on the Subscriptions page you're looking at. After a visit to Home it used to sort, filter and mark the hidden Home page instead.
- Subscription Groups' NEW, STALE and STAGED badges show on the current Subscriptions cards again, right after the upload time. A long channel name gets shortened so the line stays on one row.
- Switching a sorted Subscriptions feed back to Default after YouTube refreshes the grid puts the videos back in YouTube's order. Videos that load as you scroll after a sort land at the end instead of the top.
- Subscription Groups recognizes channel handles in any script, like @東京03第2チャンネル. Saved groups are updated once without losing anything, and channels saved under a shortened handle keep showing in their group. OPML and CSV exports now link handle channels to their real pages.
- You can reach Video Hider's hide and mark-watched buttons with Tab, and screen readers announce them with the video's title. The X's tooltip is also in your language now when channel blocking is off.
- Closing the quick links launcher turns off Edit links in every language. With the browser set to anything but English, the button stayed announced as pressed after the menu left edit mode.
- Edit links in the quick links launcher turns blue while you're editing, on light and dark YouTube. It looked the same pressed or not, because the launcher's theme colors overrode the pressed one.
- A lot more of Astra shows up in your language. With the browser set to anything but English, button labels, tooltips and status text in about 40 features stayed in English. That included the per-channel SponsorBlock categories, chapter buttons, the playlist tools, Speed Presets, Copy title, the Watch Later and screenshot buttons, the Reddit panel and the hit and miss counts in Diagnostics. The transcript batch queue now says where each video came from in words (Playlist, On screen) instead of an internal name.
- In German, Spanish, French, Italian and Brazilian Portuguese, 11 feature descriptions in the settings panel were an old English line rather than a translation. Remove Shorts, Clean Share URLs, Comment Search and Digital Wellbeing were among them. All 11 are translated now.
- The example in Video Hider's channel fields is in your language, and the Arabic and Chinese language pickers write each language's name the way the other languages do.

### Changed
- YouTube pages have less to load before Astra starts. The settings panel's code (about 300 KB, the biggest piece of the extension) now loads the first time you open the panel instead of on every page, and so do the panel's own 33 KB of styles. The 33 small selector files load as one. Opening the panel from the popup still lands on the setting you asked for.
- The store-safe and github-full Chrome zips now load with the published extension ID, so Astra Downloader 2.18.1 and older pair them without a trip to Allow extension pairing. The Chrome Web Store zip is unchanged.
- When a card's menu has no Not interested (most search results), the X brings the card back with a notice instead of hiding it until you reload. Dismissed shows only once YouTube has taken the feedback.
- The X no longer appears on channel pages, playlists, history or Shorts shelf cards, since YouTube never offers Not interested there.

### Security
- Other scripts running on YouTube can't pause your video in other tabs or take picture-in-picture away from a tab anymore. Pause Other Tabs and the picture-in-picture handoff used a channel any script on youtube.com could join, and the selector-miss and slow-rule diagnostics could be faked the same way. Tabs now signal each other through the extension's own storage, the diagnostics use an event bus page scripts can't reach, and a private window and a regular one no longer pause each other.

## [4.112.0] (2026-12-14)

### Added
- An Open folder button on a finished download, and on each file in Recent Downloads. It opens File Explorer with the file selected, or opens its folder if you've moved the file since. This needs the next Astra Downloader release. With an older one, the button stays Copy path.

### Security
- `css-what` moves to 8.1.0, the release that stops re-emitting raw CSS delimiters from a parsed selector. It only reaches the Firefox lint tooling, never the extension, and the lint results are the same as before.

## [4.111.0] (2026-12-14)

### Added
- Finished downloads tell you where they went. Astra Downloader saves into its own folder (your Videos folder unless you picked another), so the files never show up in the browser's download list. The progress panel used to say the download had finished and close four seconds later. Now it shows the saved file's full path with a Copy path button and stays open until you close it. Recent Downloads lists the path under each file it saved too.

### Fixed
- The Save to line in the download options follows the tab you're on. On the Audio tab it showed the video folder, even when audio downloads go to a separate audio folder.
- Copy URL in the stream links list says the copy failed when the browser won't allow it. Before, nothing happened at all.
- A finished or failed download no longer leaves an empty box in the row under its progress bar. The speed and time left are cleared when a download stops, and their boxes stayed behind with nothing in them.

## [4.110.6] (2026-12-10)

### Fixed
- Clicking a thumbnail opens the video again when Disable Hover Preview is on. Signed in, YouTube now wraps its hover preview in an extra layer that sits right over the thumbnail you're pointing at. Astra hid the preview inside it but left that empty layer in place, so it caught the click and nothing opened. Only clicking the title worked. The whole layer is hidden now, so the thumbnail takes the click like it should.

## [4.110.5] (2026-12-02)

### Fixed
- Blocking a channel doesn't spill onto other channels anymore. Video Hider read a blocked channel's saved ID as though it were a link on the page you had open. On another channel's Videos tab that turned the block into one for the channel you were visiting, and it was saved that way, so that channel's videos opened paused behind the Blocked channel screen. A block now means the same channel on every page, and so does an entry in the allowed-channels list. The saved list also stops being rewritten each time you move between a feed, a video and a channel page.

### Security
- `minimatch` moves to 11.0.10, `ws` to 8.23.1 and `cross-spawn` to 7.1.2, all patched releases of build and test tooling. None of them ships inside the extension, and the development dependency audit is clean again.

### Tests
- The Firefox startup test deletes every temporary profile it makes. It used to leave two folders behind in the temp directory on each run of the suite.

## [4.110.4] (2026-12-02)

### Fixed
- Clicking the X on a thumbnail hides that video again after YouTube redraws a feed. YouTube reuses a grid's card slots when you switch a chip, re-sort or come back to a page, and Video Hider kept treating a reused slot as the video that used to be in it. The new video showed up with no X, or the X saved the old video's ID and the one you clicked stayed put. A hidden video's leftover state could also hide whatever landed in its slot next.
- A collaboration video from a blocked channel gets hidden in feeds even when YouTube fills in the second channel late. The recheck that handles that was being skipped on feed cards.
- Videos you hid a while ago stop coming back. The hidden list held 5,000 videos and dropped the oldest one for every new hide once it was full, without saying anything. Hide All on Subscriptions fills that quickly. The list now holds 50,000, and a notice tells you if you ever fill it. The allowed list went up to match.
- Settings sync doesn't cut a long hidden list down anymore. A pull from another device trimmed the list to its newest 5,000 hides even when both devices held more.
- The Hidden Videos and Allowed Videos tabs in settings open quickly with a long list. They show your newest 60 entries first with a Show More button, instead of building a thumbnail card for every entry at once.
- Hiding several videos one after another keeps all of them hidden. If you clicked the next X before the last hide had finished saving, the older copy of the list came back for a moment. The newer video reappeared, and one more click in that moment dropped it from the list for good.
- Importing a backup from the settings panel refreshes the marked-watched list in the open tab. The tab kept its old list in memory, and the next video you marked or unmarked there saved that old list over the imported one. Undoing an import had the same gap.
- Closing a tab keeps the last stretch of watch time and the latest resume position. Both are saved as the page goes away, and that save sat behind a short timer that never got to run.
- With YouTube open in two tabs, each tab keeps the other's resume positions. A tab used to save its own copy of the list over whatever the other tab had saved since, so a video you paused in one tab could start from the beginning the next time you opened it.
- Hide Members Only doesn't leave gaps in a feed anymore. When YouTube reused a hidden members-only slot for an ordinary video (switching a chip does it), that video stayed invisible until the next page load. A members-only video dealt into a reused slot, or one whose badge showed up late, slipped through too.
- Remove Shorts gives a slot back as soon as a regular video replaces the Short in it. Before, the slot stayed empty until you went to another page.
- Hide Collaborations works on videos that load as you scroll Subscriptions. It only judged the cards that were there when the page opened.
- Bulk Select acts on the videos you picked. If the feed redrew after you selected cards, Hide and Allow landed on whatever video had taken those slots, and Not interested or Don't recommend channel could go to YouTube for a video you never chose. A pick now drops out when its card changes, and the outline comes off with it.
- Watch Progress Indicators shows its bars on Home, Subscriptions, channel pages and the watch sidebar again. It was still looking for the old thumbnail markup, which those pages stopped using. A reused search result also drops the last video's bar now.
- Video Age Color Coding works on Home, Subscriptions and channel pages again. Those cards print the age as "6d ago" in a different spot, and the feature only read the old "6 days ago" line. A reused slot takes the color of the video that's in it now.
- DeArrow replaces titles and covers on cards YouTube reuses. After a chip switch or a re-sort, the videos dealt into existing slots kept their original titles and thumbnails until the next page load.
- Thumbnail Like-Ratio Bars shows the ratio of the video that's in the card. When YouTube reused a card, a late answer could paint the previous video's ratio on it.
- A subscription group keeps filtering after the feed redraws. Videos swapped into existing slots weren't checked against the active group, so channels outside it could slip through.
- AI tags for a subscription group read video titles from the current Subscriptions cards again. They were looking for the old title element and found nothing to tag.
- Feed titles and thumbnails don't go blank for seven seconds when the browser hasn't been given access to the DeArrow server. Each refused lookup was retried while its card stayed hidden, on every page. DeArrow stops asking after the first refusal now, and refused SponsorBlock and Return YouTube Dislike lookups aren't retried either.
- Video Age Color Coding no longer hides a card's age from the other features that read it. It prints the upload date over the card's "6d ago", and that was the only place Video Hider's age rules, the Subscriptions sort and the subscription group checks for new and streamed videos could read it. They get the original text back now.
- A subscription group still recognizes a channel when its link on the card is a full URL instead of `/@handle`. A card whose channel couldn't be read was hidden by every group.

### Security
- A script running on the YouTube page can no longer read or fake the extension's storage updates. They went out as a page event that carried each changed value, your settings and watch history included, and a faked one could empty the hidden list or flip settings in that tab. Updates now stay inside the extension's own script.

## [4.110.3] (2026-11-25)

### Fixed
- With Theater Split on, the Comment Filter hides comments that match a keyword again. It marked them hidden, but the split pane's comment styling put them right back on screen, so only blocked authors went away. Comment Search, the comment language allowlist and Hide Pinned Comments had the same problem in the pane and work there now too.
- Collapse Similar Comments folds its duplicates inside the Theater Split pane as well. The pane used to show them anyway.

### Tests
- `npm run smoke:companion:live` checks the extension against the Astra Downloader installed on your machine. It loads the refreshed unpacked copy in a hidden Chromium, opens a watch page, presses Download on a 19 second video and follows it to Complete, then checks the native token and the pairing. `--no-download` stops once the popup has read the format list. It's the one smoke that's meant to reach the real downloader, so it leaves a history row behind and deletes the test file.

## [4.110.2] (2026-11-24)

### Fixed
- Downloads send your YouTube sign-in cookies to Astra Downloader again, so videos that need you to be signed in download instead of failing. The extension was dropping the check that proves it's talking to your own Astra Downloader, and without it the cookies were always held back.
- The download history panel lists your downloads again. It sent its sign-in token in a form Astra Downloader 2.18.1 and older don't read, so the panel always came back empty. The health pills send the token the same way now.
- The health pills stop calling a current Astra Downloader "newer than this extension" and stop asking you to update Astra Deck. A newer downloader is fine as long as it still accepts this version, and the pill only warns when the downloader says it needs a newer Astra Deck.
- When Astra Downloader isn't running, the download button starts it once before deciding it isn't installed. A copy of Astra Deck that hasn't paired with the downloader yet used to say "Install Astra Downloader" even when it was installed and just stopped.
- When Astra Downloader is running but hasn't been told to accept your copy of Astra Deck, the download button says so and names the button that fixes it (Allow extension pairing, on the downloader's Browser extension page). It used to tell you to update a downloader that was already current. You'll mostly see this with a copy loaded unpacked against Astra Downloader 2.18.1 or older.
- The download progress card says Finishing while Astra Downloader merges, extracts audio, trims a clip or transcribes, instead of Downloading. It also keeps following a transcription to the end. It used to give up after a few seconds and say it had lost track of the download.

### Tests
- The live browser smokes can't reach an Astra Downloader installed on the machine running them anymore. Each run loads a fresh copy of the extension, and opening the Downloads settings used to pair that copy with the real downloader, which left one stale browser pairing behind per run. The browsers they launch now can't resolve the downloader's ports. The experience smoke also blocks them over DevTools and won't open a mediadl:// link, and the smokes that open the settings panel stop before loading YouTube if a port still answers.
- `npm run capture:theater-split` turns Theater Split on before it takes the README screenshots. The split has been opt-in since 4.106.0, so the script was waiting for a split that never opened.
- The settings overlay smoke holds setting names to 15px and descriptions to 13px, the sizes 4.110.0's redesign picked. It still asked for the old 16px and 14px.

### Docs
- The README's settings and Theater Split screenshots show 4.110.1. The settings one was still the 4.99.1 panel.

## [4.110.1] (2026-11-23)

### Fixed
- The settings search box draws its keyboard focus ring on the field itself again. 4.110.0 moved the ring to the box around the field, which looked the same, but the field reported no focus indicator of its own to anything that checks the focused control.

### Tests
- `npm run probe:media-session` checks that media keys still reach the video while the audio features' Web Audio graph is attached. Chromium 159 and Firefox 160 both keep the media session through it, so Volume Boost and the other audio features leave your play/pause key working. The details are in docs/platform-api-adoption.md.
- The download popup's tests check it as the modal dialog it became in 4.108.0, and a cleanup test no longer fails when the checkout sits inside the temp folder.
- The live zero-ads smoke lets a split comment row sit at the split's own 36px row height, which keeps rows with and without a creator heart lined up. It only passed before when the test comment happened to have a heart. Like and Reply are still held to YouTube's 32px, and a failure now names the row's tallest children and its box.
- The accessibility smoke's narrow-screen check treats a row that scrolls sideways, like the settings tab strip since 4.110.0, as one control. The row itself still has to fit the screen, while tabs scrolled out of view inside it no longer count as spilling.

## [4.110.0] (2026-11-23)

### Changed
- The settings panel had a design pass. Rows are 64px with a 15px name over a 13px description, so a long category shows about seven settings a screen where it used to show five. The header reads Astra Deck | Settings, and live apply is a status dot now instead of a switch that looked clickable and did nothing. Category chips say "4 on" and "64 items".
- On light YouTube the panel's gray text all meets the 4.5:1 contrast minimum. The placeholder and version number were at 3.4:1 and the search match counts at 4.2:1. The footer's secondary buttons sit on white there too.
- Search results tint the matched words with the same soft red as the match counts in the sidebar. They used to get the browser's bright yellow highlight.
- In a narrow window the categories become one scrolling row of tabs. At phone width Export, Import and Import History fit on one row with Done below them.
- The reorder arrows at the top of the sidebar stay faint until you point at them.

### Fixed
- Searching the settings now hides the ones that don't match. The search counted its hits and said "13 matching settings", but every setting stayed on screen below that, so you still had to scroll through all of them.
- In a window between about 560 and 1240 pixels wide, switches and dropdowns sat below their descriptions and left the right half of each row empty. They're back beside the text.
- Under 900 pixels wide the category tabs broke their names one letter per line. Each tab is as wide as its name now.

## [4.109.0] (2026-11-23)

### Changed
- The page Quick Controls (the sliders button next to the gear) are a plain list of switches now. Each row has the feature's icon and name with a square switch like the settings panel's, under short headings such as Layout and Hide from feed. The counters, the On/Off tags and the cut-off descriptions are gone, and hovering a row shows its full description. The panel follows YouTube's light and dark themes, and on a short window only the list scrolls, so All settings stays in reach.

### Fixed
- On YouTube's light theme the quick controls button and the gear next to it were white icons on a white background, so they looked like empty boxes. They're dark there now, in the top bar and under the video.
- A Quick Controls switch whose change couldn't be saved used to flip back without a word. Now you're told the change didn't stick. A switch also keeps keyboard focus while it saves, where it used to drop it.

## [4.108.0] (2026-11-23)

### Added
- The Subscriptions Quick Controls (the sliders button next to the gear) have four more switches. DeArrow turns the replaced titles and thumbnails on or off, Hide Scheduled Lives lets you bring back the upcoming streams and premieres it hides by default, and Hide Shorts and Hide Watched Videos are there too.

### Fixed
- Videos Per Row in the Home Quick Controls is a dropdown now. It used to act like an on/off switch on a number, so a click threw away the count you'd picked and saved a value the settings import refuses.
- Shorts Auto-Advance moves on again. When a Short ended it clicked the box around YouTube's next button rather than the button, so nothing happened.
- With Shorts Player Controls on, pressing the video or YouTube's play button works again, and you can press the native bar too. YouTube's newer overlay covers the whole video and an old rule made all of it catch the pointer.
- Shorts Player Controls stays on for every Short. YouTube keeps one player across Shorts and resets its controls and looping for each new one and after a seek, so the controls only held on the first Short.
- Redirect Shorts keeps a series in order. An episode opened from its series page plays in the regular player with the series list, so the next episode comes next.
- Remove Shorts leaves a Shorts series, a playlist and a channel opened at its /channel/ address alone. It used to empty a series page down to its sidebar and take a playlist's header with its rows.
- Import History is back. The button that imports your YouTube Takeout watch history has been out of reach since the July settings redesign, hidden along with the old side rail. It now sits in the settings footer right after Import.
- In Tampermonkey, Download setup told you "Setup downloaded" when nothing had downloaded, because Tampermonkey refuses .exe files by default and the userscript never heard about it. It now notices the refusal and opens the setup file in a tab instead, which the browser downloads normally, and the message says so.
- Dragging from inside a dialog and letting go on the dim behind it no longer closes the dialog. Selecting text a bit too far used to shut Watch Stats, Local Summary, the page menu, Settings, Subscription Groups and the Wellbeing prompts, and in Transcript Q&A it took your typed question with it.
- The download options popup is a real modal dialog now. Tab can't wander off into YouTube behind it, it stays above the player in fullscreen, and Escape closes it the way it closes any other dialog. A drag that starts in a clip field and ends outside the box no longer closes it either.
- Local Summary and Transcript Q&A could sit on their loading state forever in a browser that never says whether its built-in AI is there. They now wait 5 seconds and move on. Local Summary falls back to your own AI provider, and Q&A shows a message saying the on-device model isn't available.
- If every other route to a transcript fails, Astra Deck now reads YouTube's own transcript panel. It opens for a moment, gets read and closes again, and one you already had open stays open. Auto-Open Transcript works again too. YouTube keeps the panel hidden in the page from the start, so the feature always thought it was already open. Watch Page Tabs' Transcript tab now opens YouTube's panel and closes it when you move to another tab.
- Transcripts work again after being down everywhere. The Transcript Sidebar, Transcript Q&A, Local Summary, dual subtitles and everything else that reads captions came back empty or with an error. YouTube stopped serving words from the caption links on the page, and it turns away requests sent from an extension's background. Captions now come from the links YouTube gives its mobile apps, requested from the page itself. The same refusal had been stopping the Made with AI lookups and Video Insights' YouTube details, so those are back too.
- Local Summary opens as a real dialog too, so Tab stays inside it and Escape closes it. Closing it now cancels the summary instead of letting the answer pop the box back open a moment later, and the Loading box gets out of the way when a run hands off to your own AI provider, so you can use that panel straight away. The heading no longer renders smaller than the text under it.
- Transcript Q&A is a real dialog now. Keyboard and screen reader users stay inside it while it's open, instead of tabbing off into the page behind, and Escape closes it reliably. A toast with an Undo button that was already on screen stays clickable above it.

## [4.107.0] (2026-11-01)

### Added
- The download popup's clip timeline shows a video frame as you hover over it or drag a handle, so you can find the right spot without guessing at timestamps. It uses the same preview images YouTube shows on its own progress bar, and if a video doesn't have them the timeline works the way it always did.
- Restore Deleted Video Titles, off by default and only in the GitHub builds. Turn on Show unavailable videos in a playlist's menu and each deleted or private row gets its old title, channel and upload date from [Filmot](https://filmot.com), using your own API key saved in the toolbar popup. Without a key, the row links to Filmot's page for that video, and no video IDs get sent anywhere. The userscript always uses the link.
- SponsorBlock: click a segment on the progress bar to watch it. Its marker dims and it won't get skipped again until you leave the video. Dragging across the bar still skips as before, and there's still no toast over the video.
- Development: `npm run visual:popup` screenshots the whole popup in Chromium and Firefox (dark, light, German and Arabic) and fails when the picture changes, with a diff image. `npm run visual:popup:update` writes new baselines.

### Changed
- Selector evidence is current again. 23 of the 29 surfaces waiting on a fresh capture now have one, or a rendered check through the new `npm run probe:selector-surfaces`. The six still owed say what they need, which comes down to a signed-in account or a served ad. Selectors YouTube no longer draws (the old search box ids, `ytd-page-header-renderer`, `yt-app-drawer` and a few more) moved to the fallback lists, so they still work if a page serves the older layout.
- Toasts and the page menu now start their fade from the stylesheet instead of waiting for the next animation frame. They look the same, and reduced motion still shows them at once.
- Dropdowns in the settings panel and the popup now open in the panel's own theme, dark or light, on Chrome and Edge 135 and newer. Escape closes just the list and leaves the panel open. Firefox and older browsers keep their native list.
- Like Rate grades again match what you see on the page. YouTube started counting a view from the first frame on August 24, 2026, and videos uploaded since then read about half the like rate of older ones, so most of them were landing on Quiet. Those uploads now grade at 6% Excellent, 2% Strong and 1% Steady. Older uploads keep 8%, 4% and 2%, since their numbers barely moved. The badge still shows the real like and view counts when you hover over it.
- Keep Volume At Full now turns off YouTube's Stable Volume too, in any language, and puts it back when you turn the feature off. On a loud test video the player's output went from 56% to 75%. YouTube still turns down loud videos, and the description now says so.

### Fixed
- With Watch Page Restyle on, a channel owner's name on their own comment was invisible, white on a white chip in dark mode and dark on a dark chip in light mode. The chip takes the look's own raised surface now.
- The Screenshot button's camera icon sits inside the button again. YouTube started padding icons in its player buttons, which pushed ours out past the bottom edge.
- The Q&A and Local Summary buttons now show up in the player. They tried once, before any player button they could sit beside existed, so a fresh page never had them, and without AI Summary turned on they never appeared at all. Turning Local Summary off also stopped taking the study export buttons with it.
- A blocked channel now gets its blocked screen however you reach its videos. A block saved by channel id used to miss when you clicked through inside YouTube, and a block saved by handle used to miss when you opened the link directly.
- Firefox: the first page after installing could fail to load one of the extension's modules and leave Astra Deck dead until a reload. Firefox now loads them a few at a time and retries a failed fetch with a growing pause. Chrome keeps loading them all at once, since the same limit made its startup about half again slower. A failed feature module now also gets those retries before it's reported by name.
- Restoring an older settings backup from the settings panel works again, in the extension and the userscript. A backup made before the last settings change was refused with `unknown setting "_settingsVersion"`, because the check ran after the import had stamped its own internal version onto the file. A backup holding a setting this build doesn't have was refused too. Now those settings are left out and counted in the summary, the way the popup's import already did it. A known setting with a bad value still refuses the file.
- Channel Landing Tab now works on every URL a channel has. Opening a channel at `/channel/UC...`, `/c/...`, `/user/...` or a handle in different capitals used to land on Videos no matter which tab you'd picked, since YouTube's tab list only names the channel's handle.
- Playlist pages: YouTube can now draw a playlist's rows and header in a newer layout, and Show Playlist Duration, Quick Remove, Remove Watched and the Watch Later Workbench found nothing on it. They read both layouts now, and the duration shows up in the header you can see.
- HD Thumbnails skipped the newer thumbnail element, which is most of what YouTube draws today. It covers those now, and a video with no HD image keeps its normal thumbnail. YouTube answers those with a gray placeholder that the old fallback didn't notice.
- SponsorBlock no longer treats a playing ad as the video. On a real 183 second pre-roll it was jumping around inside the ad using the video's segments and drawing the markers far off the bar. It now waits for the ad to finish.
- Auto-Dismiss "Still Watching?" now answers the prompt through its own button. It used to press the player's Play first, which restarted the video and left the prompt sitting on top of it. If the answer doesn't restart the video, Astra Deck plays it.
- Video Hider's upcoming filter and Hide Planned Livestreams now catch scheduled streams in Russian and Arabic, where neither YouTube's date line nor its badge matched and the cards stayed up. They also know the real French date line and the German and Brazilian Portuguese badges now.
- Popup: the language picker was stuck with a dark background in the light theme, which made its text nearly unreadable. It follows the theme now. The AI provider fields in the same panel were also reading a color that didn't exist, so they showed no background at all.
- Precise View Counts, Video Age Display and the Theater Split header no longer show the date of the first video you opened on every video you click to after it. YouTube leaves that first video's tags on the page, so a date now only counts when its tag names the video on screen.
- Like Rate now shows up when Video Age Display is on too. The two badges kept rebuilding themselves and each other, which kept the like badge from ever drawing. Neither one touches the page now unless its numbers changed.
- Hide AI Summary now also removes the AI "Summary" row YouTube adds under some search results. Chapter rows look almost the same and stay. Its description in the 10 translated languages also still promised to hide the Ask AI buttons, which has been a separate setting for a while, so that's corrected too.
- RSS Feed Link shows up again. It was still looking for a channel header YouTube has retired, so the button never appeared. It now sits next to Subscribe and keeps pointing at the right channel when you move between channels without reloading.
- The download popup no longer says "Something unexpected went wrong" just because Astra Downloader isn't running. The format line now says that plainly and nothing goes in the diagnostic log.
- Live chat: the Chat Menu and Popout Button hides had stopped working in every language because YouTube renamed the three-dot button and changed the popout icon. Both work again, and Leaderboard now covers the button in the chat header too. Popout no longer relies on an English label. The Timestamps hide pointed at the watch page's Show chat button, so it now names the message times instead.
- Windows High Contrast: every control in the download progress bar, subscription toolbar, search box, playlist tools, speed presets and mini player now shows a focus ring when you Tab to it, and so do links in the other Astra Deck panels. The ring was drawn with a shadow, which high contrast mode doesn't paint.
- Hide Watched Videos, the Video Hider's watched filter, Unwatched first sorting, search hygiene and the accent color on the bar all stopped seeing watched videos, because YouTube renamed that bar. Search results draw it as `ytw-thumbnail-overlay-resume-playback-renderer` now, and home feed cards had already moved to a different bar back in April. They all read one shared reader that knows every version.
- Hide Pinned Comments and chat-style comments also recognize the pinned badge under its new `ytw-` name. Both still worked through the `[pinned]` attribute, so this one is insurance for when that goes too.
- Selector captures: `npm run build:fixtures` no longer stops when you don't have a Subscriptions capture, and token lists now include `ytw-` names, which is why the rename above went unnoticed. The watch capture runs headless and muted, loads comments and opens the settings menu before saving, and keeps the page's stylesheets when it has to rebuild from the rendered page.
- Search While Watching: clicking the magnifier took you off the video to the results page, and only Enter opened the panel. YouTube's rebuilt search box starts with a hidden image picker and its button has no `type` anymore, so the feature read the wrong field and never recognized the button.
- Square Search Bar did nothing after that same rebuild, because it named parts of the old box. It works again, so anyone who kept the old look through the last defaults change gets the square bar back.
- Compact / Unfixed Header sizes the new search box too, and keeps it centered in the 40 pixel header.
- Compact / Unfixed Header now scrolls away like it says. YouTube's fixed container held it on screen, and the page started at the very top, so the header sat over the top of the video and the first sidebar row.
- The Video Hider's blocked-channel screen now opens as a modal dialog. Escape also works after you've clicked on it, where it used to do nothing.
- Tab and screen readers stay inside the Subscription Groups name box until you close it, since it's a modal dialog now.
- Neither Tab nor a screen reader can wander off behind the Watch Stats dashboard anymore. It's a modal dialog too.
- The page behind the quick controls menu can't be reached until the menu closes. A toast that was already up when you open it moves inside, so its Undo button keeps working.
- The settings panel is a modal dialog now, so nothing behind it can be reached by mouse, keyboard or a screen reader. Escape, an open dropdown and the backdrop follow the browser's own rules for a dialog. The closed panel also used to stay in the page's tab order, where Tab could wander through controls you couldn't see.
- Digital Wellbeing's prompts now keep the mouse, the keyboard and screen readers away from the page behind them. On the hard Shorts block, Enter and Space also work on Leave Shorts again. Every key but Tab was being cancelled, so anyone on a keyboard had no way out of it.
- Userscript: when a library doesn't load, the console message now says to check `cdn.jsdelivr.net`, which is where the libraries come from. It was still naming raw GitHub.

## [4.106.0] (2026-10-31)

### Changed

- A new install now looks like YouTube. The left sidebar, avatars, rounded corners, related videos, the description and YouTube's own home and watch layouts all stay put, and the clean-up stays on (Shorts, AI panels, merch, paid overlays and the rest). The square styling, denser grids, watch page restyle, Player Dock and Theater Split are all opt-in now.
- If you already use Astra Deck, nothing moves. Your profile keeps the look it had, including settings you never touched, and importing an older backup keeps the look it was exported with.
- Restore Native YouTube UI is now called Show Avatars and Feed Shelves, since that's what it does. It's on by default, and your existing choice carries over.
- Settings sync moved to a new snapshot format, because a synced "use the default" means something different now that the defaults changed. A device on an older version won't pick up changes from an updated one until it updates too.

### Added

- Two one-click looks in a new Starting look section under Theme. Astra Look turns on everything a new install used to start with, and Classic YouTube gives an older profile the new defaults without hunting through 18 switches. Turning either one off puts back what you had. The welcome screen offers Astra Look too.
- A Corners section under Theme that pulls UI style, Square Avatars and Square Search Bar together.
- INSTALL.md now has a guide for moving over from BlockTube, Iridium or Enhancer for YouTube, with each one's settings matched to the Astra Deck setting that does the same job.
- SECURITY.md now lists what you can check about a release yourself and what you can't, including that releases aren't signed yet.

### Fixed

- A selector surface could go missing on a random page load. The tab loads its core modules at the same time, so the selector map was sometimes built before its last pack had arrived, and the settings policy never saw the settings list at all. Modules that others read while loading now finish first.
- Store-safe and download-free builds no longer show or run features they don't ship, such as Custom CSS. GitHub builds and the userscript keep the whole list whichever profile the popup is set to.
- Rebuilding the locale files no longer overwrites translations that were proofed by hand. It had been undoing 83 of them across 10 languages, some back to English, and a new check now fails if a rebuild would change a shipped string.
- The development dependency audit is clean again. `minimatch` moves to 11, and `deepmerge` and `multimatch` run as small patched copies in `scripts/npm-stubs`, since `deepmerge` has no fixed release yet and stock `multimatch` 8 would have emptied web-ext's ignore list on Windows. None of this ships in the extension.

## [4.105.1] (2026-10-27)

### Fixed

- Element Zapper's settings list no longer wipes your saved rules. With the feature off in that tab, the list showed "No rules yet", and picking a new element saved it over every rule you had. Edits now start from what's saved, so a rule added in another tab sticks around too.
- Turning off the live chat reaction sender while it was still loading could leave its button in the chat with nothing to remove it. It's gone for good now.
- The SponsorBlock ad-block recovery card could pop up right after you turned SponsorBlock off, if a status check was still on its way back. Late answers are ignored now.
- Sticky chat kept its floating position and opacity on the chat frame after it stopped floating. It now puts the frame back the way YouTube had it.
- A toast that showed up while the settings panel was open stayed on screen forever after you closed the panel. It times out normally now.
- Removing an AI provider key while it was being read could bring it right back, and a key save that failed because browser storage was full still looked like it worked. Removal sticks now, and a failed save shows as an error.
- If an older settings import failed after a newer one had already finished, its rollback wiped out the newer import. A rollback that's been overtaken now leaves things alone.

### Security

- The HTML sanitizer now strips `noscript` and `template` elements too. Neither one reaches it from outside text today, but both are well known ways to sneak markup past a sanitizer.

## [4.105.0] (2026-10-27)

### Added

- List view now works on channel Videos tabs, and it handles YouTube's new card layout on Home, search and channels. You get one video per row with the thumbnail on the left and the title and details beside it. Shorts shelves keep their grid. On Subscriptions the View switcher takes over when it's showing, so the two don't fight.

### Fixed

- List view no longer brings back videos Video Hider hid. Its layout rule was stronger than the hide rule, so filtered cards could pop back into the list.
- Changing a Video Hider keyword or filter from the popup, the side panel or another tab now re-filters the feed you already have open. Before, the old filters stuck around until you went to another page.

## [4.104.0] (2026-10-27)

### Added

- Video Hider's Keyword Rules tab now lists the title and channel rules a BlockTube or ChannelSieve import brought in. Each row shows whether it checks the title or the channel name, whether it's a keyword or a regex, and which tool it came from. Remove drops one rule, and Clear Imported Rules drops them all with an Undo in the toast. The feed refilters right away. Before this, Undo Import or an older backup were the only ways to get rid of one.

## [4.103.0] (2026-10-27)

### Added

- Anti-Translate brings back original titles on the cards YouTube shows today. Those cards translate the title in both the text and the hover title, so Astra now asks YouTube's own oEmbed page for the original (once per video, without your cookies) and, on the watch page, reads the title YouTube already sent for that video. The hover title and what a screen reader hears change with it. New setting `Keep Translated Titles For` takes channel IDs (UC...) or /channel/ links, one per line, and leaves those channels' titles translated. It never makes an extra request just to work out a card's channel. Lookups are capped per page and in flight, a failed lookup is retried once at most, and turning the feature off puts every translated title back. With DeArrow on, its crowd title stays and its "show original" hover now offers the real original.

## [4.102.1] (2026-10-27)

### Fixed

- The userscript loads again on a fresh install. jsDelivr, which serves its three library files, stopped serving the repository once it grew past 50 MB, and old settings mockups made up most of that. They're gone (git history still has them) and a test now keeps the repository well under the limit.

## [4.102.0] (2026-10-27)

### Added

- Import a BlockTube or ChannelSieve backup straight from Import, in the popup or the settings panel. Blocked channel IDs and video IDs go into your Video Hider lists, and title and channel-name rules keep working the way they did in BlockTube. Each rule checks only its own field, with BlockTube's whole-word matching, and regex rules pass the same safety check as your own filters. Comment rules, the duration range and the JavaScript filter don't have an Astra equivalent, so they're counted and left behind. Imported code is never run or stored, and neither is BlockTube's password. You get a count of what was added, what was already there and what was skipped, and one Undo Import puts everything back. Nothing you already have gets pushed out to make room.

## [4.101.3] (2026-10-27)

### Fixed

- Opening YouTube in a private window no longer leaves a trace in your regular storage. Every page load stamps a small crash-loop guard, and a private window used to write that stamp to the same storage your normal windows use. It now stays in the private tab and goes away with it.

### Added

- `npm run smoke:private-window` opens real private windows in Chrome for Testing and Firefox, plays a video, adds it to Watch Feed and bookmarks it, then checks that regular storage didn't change by a single byte and that a fresh private window starts clean. It also seeds different sign-in cookies in the regular and private windows to show the downloader handoff only gets the private ones, and that a private transcript request goes out with no cookies at all. The storage half runs again under Violentmonkey and Tampermonkey (`--browser managers`).

## [4.101.2] (2026-10-27)

### Fixed

- Theater Split now shows comments on YouTube's newer watch page, where comments open in a panel beside the video. Its comment pane used to come up empty there. While Theater Split is on it keeps that page on the classic layout, so the comments, description and live chat stay under the video where the split can show them. With both on, turning one off no longer drops the layout the other one needs.

## [4.101.1] (2026-10-27)

### Fixed

- On YouTube's newer watch page, where comments open in a panel beside the video, Studio Comments, Comment Search and the Comment Filter now work inside that panel. They used to look only under the video, where that page hides the comments.
- Studio Comments, Comment Enhancements, Comment Navigator and the comment hiding toggles lost their styling after every settings change or page change. An old cleanup for comment options that were retired long ago (and later brought back) kept tearing them down, and it also un-hid threads the Comment Filter or Comment Search had hidden. It's gone now.
- Comment Search could stop filtering on pages that never sit still, because every page change pushed the search back again. It now runs a moment after you type whatever the page is doing.

## [4.101.0] (2026-10-27)

### Added

- DeArrow picks up ten options from the upstream extension. Cards hide their title and cover while the lookup runs, so the clickbait version never flashes (it's on by default and gives up after 7 seconds). A new slider fades covers toward grayscale, and emoji and fancy Unicode letters get stripped from titles unless you turn that off.
- Title formatting now follows DeArrow's own rules. Short acronyms like TV, 4K or PSG and words like iPhone keep their caps, shouting titles get calmed down, and a trailing row of exclamation marks goes away.
- Casual mode has a vote threshold per category (funny, creative, clever, descriptive, other), can still format the original title, and can keep the original cover when it accepts the original title.
- The watch page title is looked up by a short hash of the video ID instead of the ID itself, the same privacy lookup DeArrow uses.

### Fixed

- The Sleep Timer's countdown chip and popover now show up in your language. The chip label, the +5 and Cancel buttons, the Minutes field, its error and the screen-reader announcements were still English.

## [4.100.8] (2026-10-26)

### Fixed

- Live Latency Catch-up works on today's watch player again. It couldn't tell it was on a live stream anymore, and the delay it read came from a range that ends about a day past the edge. Now it asks the player itself how far behind the live edge you are. At the edge the readout says 0s and the speed is left alone. When you've fallen behind (after a pause, say) it speeds up within your limit and goes back to normal speed once you're within your target of the edge. The readout also hides, and the speed goes back to normal, when the stream pauses or stalls.

## [4.100.7] (2026-10-26)

### Fixed

- The Transcript Sidebar shows up again while Theater Split is open. It used to stay in YouTube's sidebar, which the split hides, so the panel was there but you couldn't see it. Now it sits in the side panel right under the video title, and it goes back to the sidebar when you collapse or close the split.
- Links in the youtube.com/live/<id> form (what the share button gives you for a stream) now count as watch pages. Before, Theater Split, the Player Dock, Force DVR and the rest of the watch-page features stayed off until you opened the same stream through a /watch link.

## [4.100.6] (2026-10-26)

### Added

- Theater Split has Wider and Narrower buttons next to the close button, so you can resize the side panel with a click or a tap instead of dragging the divider. Each click moves it 5%, the size sticks for next time, and the buttons grey out at the smallest and largest widths. They're only there while the panel is open.
- The Add to Watch Feed button no longer disappears when Theater Split opens. On regular videos it sits next to Like and Download in the side panel. On live streams it moves into the LIVE row, because the pinned row up top only has room for Like and Subscribe. Closing the split puts it back where YouTube had it.

## [4.100.5] (2026-10-26)

### Added

- When a transcript fails to load, the panel now has a Retry button. It asks YouTube again right there, so you don't have to reload the page and lose your spot. A video that simply has no captions doesn't get one, since asking again won't change that. Pressing Retry twice still starts only one request, and collapsing the panel, leaving the video or turning the feature off cancels it. If the retry fails too, focus lands back on the new Retry button.

### Fixed

- The transcript's export buttons no longer show up when there's nothing to export. A failed or empty load used to leave Copy Text and the download buttons on screen. Blank caption lines are dropped before they reach the panel, and the export buttons check for lines themselves.
- With the Diagnostic Error Log on, an error is now saved within a few seconds of happening, and right away when the page closes. It used to wait for the next time you changed a setting, so a reload could lose it. A burst of errors still keeps the log to its 500-entry cap and saves at most six times a minute. These saves write only the log, so they never carry along a setting you're halfway through changing. If the browser refuses one, Astra stops trying for five minutes. There's no "settings could not be saved" toast, and the failure isn't added to the log itself. Private windows still keep the log in memory only.

### Documentation

- The privacy policy now lists the automatic check of the project's signed known-breakage list on GitHub (at most every six hours while Known-Breakage Notices is on, which it is by default) and the selector packs, which download when you run a selector refresh or about once a day if you turn on selector auto-refresh (off by default). It also says plainly that the store-safe and GitHub-full builds both talk to Astra Downloader, and that SponsorBlock and DeArrow are on by default. The store checklist and permission notes got the same corrections.
- INSTALL.md now covers the Allow User Scripts switch that Chrome 138 and newer need before a userscript manager runs anything.
- The feature request and pull request templates match how things work now: API features aren't all off by default, the companion isn't GitHub-full only, and PRs link issues with "Refs #n" because an issue stays open until its reporter confirms the fix.

## [4.100.4] (2026-10-26)

### Fixed

- The known-breakage list can't be replayed any more. Its signed first line now carries a sequence number and an expiry date. Astra remembers the newest list it has accepted, even after its cached copy is cleared, and refuses an older one, a changed list reusing the same number, or one that's past its date. Getting the same list again no longer makes an old copy look new, and a cached copy from an older build without these dates is fetched again rather than trusted.
- When the list can't be refreshed and Astra is using its older copy, the Known-Breakage Notices card in Settings says so and shows when that copy was checked and how long it's good for.

### Security

- Build tooling now pins undici 7.30.1 and fast-uri 3.1.9, which close five advisories in packages web-ext pulls in. Neither ships inside the extension or the userscript.

## [4.100.3] (2026-10-26)

### Fixed

- Private windows no longer write to your regular profile. Watch progress, watch time, resume points, the Watch Feed, bookmarks, usage stats, the SponsorBlock, DeArrow, RYD and AI caches, and diagnostic entries made in a private window stay in that tab and are gone when you close it, so your normal history and backups don't change. Settings you change there still save, and Copy, Export and Download still work. A one-time notice says so, and an import in a private window tells you which parts won't outlast it. When Astra can't tell what kind of window it's in, it plays it safe the same way.
- Background requests from a private tab never carry your regular account's cookies, and the authenticated download handoff now reads only the cookie store that belongs to the tab asking. If it can't work out which store that is, the handoff stops instead of guessing.
- The userscript now reads the manager's private-window flag, so it follows the same rules.
- The release SBOM lists the real packages a production install pulls in. It used to show the adbkit link stub twice, once under a made-up nested name, and could mix up nested copies of the same package. It now follows npm links to their targets, keeps two versions of a package apart, stops with an error on a broken link, and says plainly that it covers build tooling, not anything inside the extension.

## [4.100.2] (2026-10-26)

### Fixed

- A feature that takes a moment to start now shows as starting in diagnostics until it's actually running. If it fails partway, it's reported as failed, cleans up what it had set up and counts toward the crash limit, instead of showing healthy while doing nothing. Switching a feature off and on quickly can no longer let the earlier attempt's late result overwrite the new one.
- Presets that share settings no longer undo each other. With Privacy and Focus both on, turning Privacy off used to bring Shorts back even though Focus still hides them, and turning the last one off could restore the other preset's values or undo a change you'd made yourself. Each setting now goes back to what you had before any preset only when no other active preset needs it, and anything you changed by hand stays.

## [4.100.1] (2026-10-26)

### Fixed

- Turning on DeArrow, SponsorBlock, Sticky Video, Digital Wellbeing, Video Notes, Return YouTube Dislike, dual-language subtitles or a handful of other features now works right away. If a page loaded while one of them was switched off, switching it back on used to do nothing until you reloaded the tab.
- Settings open again when the Video Hider module failed to load or started switched off. Your hidden and allowed video lists still show with their real counts, and the clear buttons stay greyed out until the module is back.
- Resume Playback no longer jumps the next video to the previous one's saved spot when you click away before the player finishes loading. Turning it off and on quickly also stops leaving an extra save handler behind.
- DeArrow no longer paints an old video's title or thumbnail onto a card YouTube reused for another video, or onto one it already removed.

## [4.100.0] (2026-10-26)

### Added

- A channel's Videos tab gets a Length choice in its sort menu, next to Latest, Popular and Oldest. Picking it loads every video the channel has and lists the longest first. The chip shows a running count while pages load, which takes about 25 seconds for a channel with 3,000 uploads. If YouTube stops answering partway, you get the videos that did load, sorted, and the chip ends in a "+". Picking a native choice afterwards puts the grid back to normal. It's on by default and lives under Home / Subscriptions as Sort Channel Videos by Length.

## [4.99.3] (2026-10-13)

### Changed

- Home and Subscriptions share a charcoal workspace with clearer video titles, consistent grid spacing and readable filters in both themes. Saved list layouts and column counts still apply.
- Theater Split has a wider collapse rail with a directional handle, a clearer video heading and more room around comments. Metadata stacks in narrow panes, and the close button stays at the top left of the video.

### Fixed

- Quick divider drags keep their final position. Small drags move by the distance you drag, and rapid collapse cycles cancel the previous expansion callback.
- DeArrow no longer shows the original watch title underneath its replacement in Theater Split. Clicking a replaced feed title now uses YouTube's navigation without reloading the page.
- Subscription View Controls can switch on without a reload. Their layout and toolbar attach to the visible subscriptions feed after navigation.
- Hidden ad shells no longer leave empty cells in the feed grid. A saved dark palette also keeps readable text when YouTube switches to light mode.

## [4.99.2] (2026-10-13)

### Fixed

- **Theater Split**: one click on the video pauses it again. The split kept resizing the player about 20 times a second, and YouTube took every click during a resize for a seek drag, so it never paused. The page is idle again too. The standalone Theater Split userscript (1.0.24) had the same loop and gets the same fix.

### Removed

- **DeArrow** no longer puts a "SponsorBlock data" badge under every card it changes. The credit for DeArrow's data (CC BY-NC-SA 4.0) is still in the DeArrow setting's description and in the README.

## [4.99.1] (2026-10-12)

### Changed

- **Settings** has a new charcoal workspace across all eleven pages. Simpler headings, larger text and unboxed icons make the controls easier to scan. Video Hider uses a quieter summary row and a clearer empty state.
- DeArrow's cover choices now use the selected language in all eleven locales.
- **Theater Split** follows the same design, with a larger video title, upload details on their own line and more room around comments. Reply links use coral by default, and custom themes and accent colors still apply. The Download label stays visible until the pane needs the space.

## [4.99.0] (2026-10-12)

### Changed

- **DeArrow** is on from the start, with both its title and its cover replacement. It used to ship switched off. That only reaches new installs: an existing install keeps the setting it had saved, so turn DeArrow on in Settings if it was off.

### Added

- **DeArrow** now changes the cover of a video nobody has submitted a thumbnail for, the way DeArrow itself does. A new setting, **Covers Without a Submission**, picks what goes there: a random frame from DeArrow's thumbnail cache (the default, and DeArrow's own default), one of the stills YouTube takes near the start, middle or end of every upload, or the original cover. Astra only reads DeArrow's cache for the random frame. When the cache has nothing for a video, YouTube's still from near the start shows instead, so DeArrow's server is never asked to render a frame. Live streams, premieres and upcoming videos keep their covers.
- **DeArrow** puts the new title in the browser tab on a watch page, and puts it back if YouTube rewrites the tab title.

### Fixed

- **DeArrow** now works on the cards YouTube uses today. Home, Subscriptions, channel pages, search and the recommendations beside a video moved to a newer card that DeArrow didn't recognize, so on most pages it changed no titles and no covers. Playlists and mixes are left alone, because their link points at just one of their videos.
- **DeArrow** looks up six cards at a time instead of one by one, so a page fills in within seconds rather than a few cards at a time.
- The DeArrow title on a watch page is no longer skipped when YouTube draws the heading late, and recommendations that load after the page opens get picked up too.
- A DeArrow title now reads the new title to screen readers instead of the clickbait one.
- The DeArrow title on a watch page used to render as a blank heading, because the element YouTube draws it with renders itself empty when copied. The new title is drawn as plain text under the heading, the way DeArrow does it.

## [4.98.2] (2026-10-12)

### Fixed

- **DeArrow** no longer swaps a creator's thumbnail for the video's first frame (usually black) when voters picked "keep the original thumbnail". It also skips a top thumbnail with a negative score that nobody locked, as DeArrow's API docs ask.
- **DeArrow** titles now honor the ">" marker DeArrow puts before a word whose casing must stay as is ("How >NASA builds rockets"). Only a marker at the very start was handled before, so a marked word later in the title showed the ">" and got lowercased anyway.

## [4.98.1] (2026-10-12)

### Changed

- **Theater Split** opens faster. The panel slides in about twice as quickly, and YouTube's player controls fit the narrower video right away instead of running under the comments for a moment. The pane also opens on the video title up front, so scrolling straight away no longer gets pulled back to the top.
- **Theater Split** reply rows are tidier. "N replies" now lines up under the comment text, and the broken thread connector that floated beside it is gone.

### Fixed

- Clicking "Add a comment" in **Theater Split** or with **Chat Style Comments** on left the "Add a comment..." box sitting above the editor that opened, a second box that did nothing. Now the box itself turns into the editor, and in Theater Split the editor is a single field without an extra frame and underline inside it.

## [4.98.0] (2026-10-12)

### Added

- **Classic Watch Layout** (Watch Page, off by default) undoes the watch page YouTube started testing in October 2026, the one with comments and the description in a panel on the right, recommendations in a grid under the player and no theater button. Turn it on and comments go back under the video, recommendations go back to the right and the theater button returns. It switches off the experiment flags behind that page before YouTube reads them, even on a fresh page load, and fixes up a page that's already open, so you don't need to reload. On that page a panel on the right only closes once its section is back under the video, so you never end up with neither. YouTube keeps renaming these flags, so **Extra Layout Flags** under it takes more flag names, one per line, and a line starting with a minus sign leaves one of Astra's alone. Turning it off gives YouTube its own values back.

- **Hide AI Chapters** (Watch Page, off by default) takes out the chapters YouTube now generates on its own. They're gone from the progress bar, the chapters panel, the chip that switches to them and the chapters card in the description. Chapters the creator wrote in the description stay, and so does the most-replayed heatmap. It works on the data YouTube sends before the page is built, so the first video on a fresh page load usually comes up clean too. If your settings are slow to load, that first video still has the chapters panel hidden but can keep the AI chapter marks on its progress bar.

- **Views on Their Own Line** (Home / Subscriptions, off by default) puts the views and the upload age back under the channel name. Since late September YouTube has printed all three on one row, so a long channel name pushed the numbers out of the card. With this on, a long name ends in an ellipsis instead and the verified badge stays right next to it.

- **Subscription Groups** import reads the subscriptions other apps export. Pick Google Takeout's `subscriptions.csv` (the header can be in any language), Takeout's older `subscriptions.json` or a NewPipe export, and every channel lands in the group you have open, or in a new group named after the app if none is. Duplicates and NewPipe's SoundCloud or PeerTube entries are skipped and counted in the summary, the usual Undo is there, and a file that can't be read leaves your groups alone and says so. Shift+click still replaces all groups.

- The userscript now tells you when it's updated. The next time you open its settings panel after an update, a short note under the header says which version you're on and links the changelog. Dismiss it or open the changelog and it won't show again until the next update. Nothing is fetched to show it, and there's no pop-up on page load. The extension keeps its banner in the toolbar popup.

### Removed

- DeArrow Voting is gone from the settings for now. Its thumbs up and down buttons sent votes to an address DeArrow's server doesn't have, so every vote failed and nothing you voted on was ever counted. A version built on DeArrow's real submission route needs testing against the live service before it ships. If you had it on, the old value is dropped and nothing else changes. DeArrow's title and thumbnail replacement isn't affected.

### Changed

- Every language besides English is now fully translated. About a quarter of the interface, roughly 900 strings per language, still showed in English: Watch Feed, the blocked-channel page, bulk actions, AI summaries and many feature descriptions. Spanish even called Watch Feed by its old name, Persistent Queue. German, Spanish, French, Italian, Brazilian Portuguese, Russian, Japanese, Korean, Chinese and Arabic now read in their own language apart from brand names, and theater mode uses YouTube's own word for it in each one. The userscript picks up the same translations.

- The userscript now loads its three libraries and its translations from jsDelivr, pinned to the exact commit of the release, instead of from raw GitHub at the release tag. A commit can't be moved after the fact the way a tag can, every file still carries its `#sha256=` check, and it's the form Greasy Fork accepts, so the userscript can be listed there later. Nothing changes for you: the files are byte for byte the same.

- **Hide All** on Subscriptions keeps going as YouTube loads more. One press hides what's on screen, then each page as it arrives, until it reaches videos you'd already hidden last time (or 20 pages). Then loading pauses, with a Resume button on the banner. Home still hides just what's on screen and keeps loading forever.

- Videos you hide from your feeds, with the X or **Hide All**, now still show on the channel's own page, so you can always see everything a channel has posted. Your keyword and channel rules still apply there. The X doesn't appear on channel pages anymore, since a hide made there wouldn't stick.

- The GitHub page now has a Sponsor button. It opens the same Ko-fi page as the button in the README.

- The install guide now explains all three builds, including the download-free `chromium-store` one, and the contributor guide walks through adding a setting the way the code works today. A few other developer docs had drifted too (an old Node version, a release from June called the latest), and the version check now reads those files so they can't drift quietly again.

- The `ws` package the browser smoke tests use to drive Chromium moves to 8.22.0.

- **Theater Split** on a past live stream used to stack the chat replay over the comments, each squeezed into half the pane. Now the pane shows one of them at full height, with a bar at the top to switch between **Comments** and **Live chat replay**. Comments come first on every video. The chat replay keeps running while it's hidden, so it's still in step with the video when you switch over, and pulling up on the bar closes the pane. The standalone Theater Split userscript gets the same change as 1.0.21.

### Fixed

- **Persistent Speed** and **Per-Channel Speed** no longer carry your saved speed onto a live stream. A live stream plays at its live edge, so a remembered 2x ran straight into it and the stream kept stalling and reloading. Live streams now start at 1x, and you can still speed one up yourself. Your speed comes back on the next regular video, past live streams included. Per-Channel Speed also deleted a channel's saved speed when you left one of its live streams, because it saved the stream's 1x on the way out. It keeps it now.

- **Live Catch-Up Speed Reset** never noticed a sped-up live stream reaching the live edge, so it didn't set the speed back to 1x. YouTube changed how the player reports where the edge is, and the reset now reads the player's own live-edge marker.

- **Force DVR** missed the first live stream on a fresh page load and only worked on streams you opened after it. Astra now hands its page-level switches over as soon as your settings load, before YouTube reads the page's built-in data, so the first stream gets DVR too. Safe mode, or a feature that doesn't start for any other reason, takes the switch back once Astra has finished starting on that page. In a tab opened in the background, that's when you first switch to it.

- A fresh install of the userscript from the main branch didn't run at all. Between releases that file can be newer than the release code it loads, and it stopped as soon as it asked for a feature the release didn't have yet. Now it loads everything the release has and skips the rest, the way the extension skips a feature that fails to load.

- The **Subscription Groups** import summary counted every group you had, not the ones in the file. Merging a one-group file into twenty groups said it imported twenty. It now counts what the file brought in.

- **Remove Shorts**, which is on by default, missed the Shorts shelf YouTube started showing in October 2026, a grid of Shorts under its own header. It's hidden now wherever the older shelves were, and search results still show Shorts as before. A grid of regular videos is left alone. Remove Shorts could also hide far more than a Short: when a Short sat directly in a list of results, it hid the whole list. Now only that Short, or its shelf, goes.

- **Hide Related Videos**, which is on by default, only hid recommendations in the right-hand column. On the side-panel watch page YouTube started testing in October 2026, and in the one-column layout of a narrow window, they sit under the video and stayed visible. They're hidden wherever they show up now. It also used to hide the whole right-hand column even while YouTube had a panel open in it, which took away comments on the new page and YouTube's own transcript panel everywhere. An open panel keeps the column now (YouTube's ad panel doesn't count), and **Focused Mode** keeps the comments panel the same way.

- The Subscriptions pause for a feed full of hidden videos never kicked in on YouTube's current card layout, so a cleared feed kept loading in the background. It now pauses after about three hidden pages, even when YouTube fetches them back to back.

- Pausing Subscriptions didn't stop YouTube from fetching more pages behind the banner. It holds now.

- **Hide Planned Livestreams**, Video Hider and Watch Feed now read the same "upcoming" wording, so a scheduled stream in Japanese, Korean, Chinese or Italian is upcoming to all three. A premiere that has already aired is no longer taken for an upcoming one, and Japanese and Arabic words with voicing or hamza marks match again. Channel names don't count either, so a video from "Premiere Gal" or "Le meilleur est à venir" stays in your feed.

- Video Hider's live, playlist, movie and dubbed filters missed some Japanese and Russian cards. "ライブ", "плейлист", "бесплатно с рекламой" and "広告付きで無料" never matched, and the Russian live words ("сейчас смотрят", "в эфире") couldn't match at all. They all do now, and a "ライフスタイル" (lifestyle) card isn't taken for "ライブ" (live).

- **Auto-Dismiss "Still Watching?"** could click Play when you paused and opened Save or Share, any time after it had answered a prompt earlier. YouTube closes the prompt without removing it, and the old one kept the gate open. Only a prompt that's actually on screen counts now.

- After moving from a video with several audio languages to one with a single track, the audio track status kept naming the old video's track, and the new video retried the track switch on every player event. It reports "no-tracks" and stops once the video has loaded.

- **Channels → Videos Tab** with a landing tab other than Videos (Live, Podcasts, Shorts and so on) only worked when a channel page was loaded fresh. Opening a channel from inside YouTube always landed on Videos, because the redirect ran before YouTube had sent the new channel's tab list. It now waits for that list, up to three seconds, then lands on the tab you picked if the channel has it.

- An empty Watch Feed had no way to import a backup, because Import lived in the feed's panel and the panel only opens from the pill, which goes away when the feed is empty. The **Watch Feed** card in settings now has an Import button too. A file imported while Watch Feed is off is kept and shows up when you turn it on.

- The popup's Settings Overview headed each group with an internal name like "playback-audio" or "a11y-perf", in every language. Each group now has a translated name, and searching for that name finds its settings. The side panel showed half-English names for eight of the same groups ("A11y Perf", "Quality Codec"), and those are translated now too.

- About 75 messages showed in English whatever language you picked, because they were put together in code before reaching the screen. They're translated in all 11 languages now: Quick Links' added, removed, limit and bad-address messages, its Edit, Add and Remove buttons and the field hints, the sleep timer's spoken updates and preset labels, the watch-time stats line, the chapter "Skipped", "No chapters found" and "Last chapter" toasts, the playlist search and comment search counters, the comment navigator's title, Previous and Next buttons and status lines, the settings button's tooltip, settings profile messages, the dubbed-audio notice, the DeArrow channel chip, transcript batch progress and search, the VLC/MPV handoff note, the page menu's counts, settings import errors, Video Hider's review and exception headers and its "in Your List" channel count, the downloader's runtime status, and "Clipboard write failed". Counts also read as proper plurals instead of "profile(s)", "1 activées" or a translated word with an English "s" stuck on. The Import button is translated in Chinese and Arabic too.

- **Settings Sync** could stop pushing for people with long hide and block lists. Astra measured the synced data before the browser escapes it, so a payload that looked like it fit went over the browser's sync limit once stored, and every push after that failed. It's measured the way the browser counts it now, and the longest lists get trimmed first when it doesn't fit. Each stored piece is cut to that size too, so text full of quotes can't push one piece past the browser's per-item limit.

- Turning on **Video Loop Button** showed nothing while **Astra Player Dock** was on, because the dock hides the player's other buttons. Its settings card now says so and points to the dock's own Repeat button, which does the same thing. With the dock off, the loop button works as before.

- **Astra Player Dock** could end up in the hover preview instead of the video. If you hovered a thumbnail on Home and then opened a video, the dock attached to the hidden preview player, and because the dock hides the player's own buttons, the real player had no fullscreen or settings button until you reloaded. It always goes in the video's player now, and a dock that landed anywhere else is moved back.

- **DeArrow** could show two or three replacement titles on one card, and on every card below it, when a slow title lookup overlapped the next pass over the page. Each card gets one title now. The note screen readers hear when DeArrow replaces a watch page title was in English for every language. It's translated in all 11.

- **DeArrow** redid the whole feed each time YouTube loaded more of it, so while you scrolled every title flipped back to the original for a moment. Cards it already finished stay finished now. A card YouTube reuses for a different video gets that video's title and thumbnail instead of keeping the old ones.

- **Return YouTube Dislike** kept the previous video's dislike count on the button for a second or two after you moved to another video, because YouTube can keep the same button. The old count goes as soon as the video changes. Turning thumbnail ratios off and back on quickly could also run twice as many lookups as allowed and fetch a video twice, and it can't anymore.

- **Settings Sync** in the Chrome extension pushed your lists but none of your settings, and a pull then reset every synced setting on the other device to its default. The extension's background worker couldn't see which settings to sync. It can now.

- **Settings Sync** could drop your oldest hidden videos and blocked channels. Once a list grows past what sync can carry, only its newest entries travel, and a device pulling them swapped its own longer list for the short one. A device with 3,000 hidden videos lost the oldest 500, and Undo couldn't bring them back. A pull now keeps the local entries the sync data doesn't carry, and Undo keeps the full lists.

- 46 pop-up messages were still English in every language, among them "Playlist reversed", the sleep timer and A-B loop notices, Picture-in-Picture and pop-out, the screenshot and SRT download notes, DeArrow votes, Feed Triage, the transcript index and safe mode. They're translated in all 11 languages now, and the translation check fails on any new English one. The age-restriction bypass warning also stopped pasting internal English error text. It says the bypass couldn't handle the video and points to the diagnostic log.

- Toggles in the in-page settings panel could flip back right after you changed them. One saved value from an older version that the current one no longer accepts made every save fail, even saves that didn't touch it. A stored value a save leaves alone is kept as it is now, and a new invalid value is still refused.

- Turning on **Diagnostic Error Log** told you to run a command in the browser console to save the log. Now it points you to the bug button under the settings panel's sidebar, which copies the log for a bug report (or saves it as a file if copying isn't allowed). Every language gets the new wording.

## [4.97.0] (2026-10-07)

### Added

- The popup and side panel now follow your system's light or dark setting, so they no longer stay dark when everything else is light. Faded rows in the popup's data-flow list are readable again in dark mode too.

- **Made With AI Label** (Video Hider, off by default) hides videos YouTube itself labels "Made with AI". YouTube only shows that label on the watch page, so Astra remembers it when you open a labeled video and hides that video's cards everywhere after, with the reason in the hide note. It sends nothing. Turn on **Look Up AI Labels** too and Astra asks YouTube about each card before you open it, four small requests at a time and without your cookies, then caches the answer (labels for 180 days, clean videos for 30).

- **Hide Thumbnail Badges** (Content page, off by default) hides the "New", "4K" and "CC" badges YouTube stamps on video cards in search, the sidebar, channel pages and Shorts. The duration and the watched bar stay, so you'll still see how long a video is.

- Each userscript `@require` and translation `@resource` now ends in the SHA-256 of the exact file it should load. If a release tag were ever moved or re-pushed, Tampermonkey refuses the changed file instead of running it. Violentmonkey doesn't check these hashes yet.

### Fixed

- Selector updates are checked harder before they're used. A saved update is now tied to the version that downloaded it, so after an upgrade the extension starts from its own built-in selectors instead of replaying an older saved set. Updates older than the ones a release shipped with are refused, and so is any update that would step back from the one already in use. Each selector also has to parse in your browser and can't contain braces or `url(`, so a bad one can't spill into the page's styles. When several YouTube tabs ask for an update at once they now share a single download, and a download that stalls gives up after 20 seconds.

- An upcoming premiere or scheduled stream in the watch sidebar isn't mistaken for a Mix anymore. Hide Mixes leaves it alone, and it keeps its Watch Feed button. YouTube's newer cards only say "Upcoming" in words, which both features now read in every supported language.

- If the settings panel's code fails to load, opening the panel now tells you to reload the page. Before, it quietly showed an older built-in copy that had fallen behind: some cards were missing (Return YouTube Dislike and the notification bell among them) and a few messages stayed in English. That copy, about 3,900 lines, is gone, and the build checks keep it from coming back.

- Theater Split's comments count lines up with the header text again, and the collapsed edge now says "Show comments" when you hover or tab to it. The standalone Theater Split userscript gets the same fix as 1.0.20.

- Block Comment Authors works signed out and with Studio Comments now. YouTube renders the comment menu empty when you're signed out, so there was nowhere to choose Block. A comment whose menu can't be opened gets its own Block button in its toolbar, which you can reach with Tab.

- Digital Wellbeing's reminders, the Subscription Groups and settings import summaries, and a few other messages showed in English whatever language Astra Deck was in. They're translated into all 11 languages now, with real singular and plural forms instead of "(s)".

- In the popup's Settings Overview, the chips on feature schedules and the sync allowlist used to open the in-page panel on nothing. They now point you to the backup file, which is where those two get changed.

- The Reset chip on a changed setting card doesn't cover its switch or dropdown anymore. It sits beside the title now.

- When a core module fails to load, the log names the module and its error instead of "undefined". A load that fails with no error at all gets one retry.

- Jump to Most Replayed clicked during an ad used to end the ad and start the video at 0:00. Now it waits for the video and then jumps to the peak. Heatmap Smart Speed also stopped steering ads by the video's curve, so an ad plays at your own speed.

- Blocked channels hide in the watch page sidebar now. Those cards don't link their channel, so the blocklist couldn't tell whose video they were and showed them anyway. Astra reads the channel from YouTube's own card data instead, by channel ID, so two channels with the same name can't be mixed up. A channel you blocked from a feed card is matched there too once Astra has seen it on any card, and the allowlist judges sidebar cards the same way.

- 22 features were missing from the settings panel entirely, with no switch and no search result: Return YouTube Dislike and dislikes on thumbnails, the monetization indicator, the local AI summary and transcript questions, transcript search and the research tools, Subscription Groups and its view controls, the accessibility options (reduced motion, forced colors, the screen reader announcer, low power mode), the Watch Later and playlist tools, the right-click menu, Open in alternative frontend, VLC/mpv handoff, and Bypass playlist mode. Their groups had no page in the panel. They now sit on Watch Page, Home / Subscriptions, Theme, Content and Playback. The toolbar popup's Subscription Groups links land on its card now too.

- Hide Notification Bell and Hide End Screen Cards had no card in the settings panel either. The bell's group never got a page. End Screen Cards is drawn under Hide Video End Content, but it was filed on Watch Page while its parent sits on Video Player, so neither page drew it. The bell is on Home / Subscriptions now, and End Screen Cards shows under its parent.

- The settings links in the toolbar popup land on the setting now. Its "in-page panel" buttons for lists and saved data (hidden Guide, chat, player and watch page items, video notes, per-channel SponsorBlock and intro/outro skips, DeArrow channel overrides, watch time) matched no row, so the panel opened on whatever page it showed last. It now opens on the right page with that setting's switch focused, clears a search that would hide it, and keeps focus there instead of jumping to the search box. A link that opens a new YouTube tab opens the panel too; before, it waited for you to open the panel yourself.

- A settings link that lands on a card with nothing to switch, like a watch-time readout, or on a setting that's greyed out until its main switch is on, now leaves the focus on that card instead of the search box. The panel's Active section readout follows the link to its page too.

- Jump to Most Replayed and Heatmap Smart Speed work again after you click from one video to another. Once they stopped trusting a curve that names a different video, the only curves they could read came from the page you first opened. So after a click the button vanished and the speed didn't change until you reloaded. They now take the curve YouTube sends with each navigation, in Chrome and Firefox.

- A card's Reset button could switch a hide on. On a Guide, chat or player list you'd never changed, turning an item on and off again made Reset turn it back on, because the switch had quietly moved the default too. Undo on the Reset toast works after you've closed the panel now, and a Reset that needs host access waits for your answer before it says anything was reset.

### Release checks

- The live bridge smoke now fails when YouTube's own in-app navigation isn't admitted, or when the bridge token is still on the page as its first script runs. It also scans `window` for anything shaped like a bridge reader.

- eslint is on 10.12 and acorn on 8.19.

- When Firefox took too long to start and its profile then wouldn't delete, the WebDriver helper crashed with "Cannot set property message" and the startup error was lost. It reports both now.

## [4.96.0] (2026-10-06)

### Added

- Userscript users can now send a diagnostics bundle with a bug report. Pick **Copy Astra Deck diagnostics** in your Tampermonkey or Violentmonkey menu, or click the new bug button at the bottom of the settings sidebar, and paste what it copies into the issue. It's the same bundle the extension's popup saves, with API keys, tokens, custom CSS, your own filter code and endpoint URLs redacted the same way, and it also says which userscript manager ran it. Copying it from a YouTube page doesn't try to reach Astra Downloader or Ollama on your computer, so it won't set off a local network prompt. Those two show as unchecked there, and the popup's Save still checks them. The bug button works in the extension too. If the clipboard won't take it, the bundle downloads as a file instead.

### Removed

- Buffer / Preload and its Buffer Target slider are gone. YouTube's player no longer lets an extension set how far ahead it buffers. It decides that itself, with YouTube's servers pacing the download, so the setting had stopped doing anything. If you had it on, your other settings carry over untouched and the old value is simply dropped.

### Fixed

- A setting's own Reset button in the settings panel now does what changing it by hand does. It used to save the default but leave the switch or text box showing the old value (leaving a text box then saved the old text back), and it didn't apply the change, so Custom CSS stayed on the page. The roughly 45 Guide, watch page, chat and player "hide" switches now count as changed and get a Reset button too, a select, slider, color or text edit back to the default drops the button, and focus stays on the setting. Clear on a color setting goes back to "no color" instead of saving blue, and an empty color no longer shows as a black swatch.
- Turning a setting on from the toolbar popup or the side panel now switches off the one it can't run alongside, the way the settings panel always has, and tells you which. Turning on Audio-Only from the popup used to leave Always Best Quality running too, and the next page load quietly switched Audio-Only back off.
- Force H.264 and the codec picker get along again. Turning Force H.264 on in the settings panel came back with a "could not be saved" error, and every page load with it on retried a save that couldn't succeed. Picking a codec while Force H.264 is on now switches Force H.264 off and says so, where before H.264 kept playing anyway.
- Features no longer flick on and back off when Astra saves two settings changes close together. A YouTube tab couldn't recognize its own saves coming back from storage, so an older save that landed late briefly undid the newer one. With Audio-Only and Always Best Quality both on, every page load dropped the video to 144p for a moment before Audio-Only shut off again.
- AI Summary works in the extension again, and so does translating a transcript with your own AI key. Since v4.89.0 both stopped with "AI provider policy is unavailable. Reload Astra Deck." before sending anything, because the YouTube tab never loaded the provider rules it checks your endpoint against. The userscript wasn't affected.
- Feed Prefilter drops blocked channels' videos out of what YouTube sends again. Since v4.89.0 your block list never reached the part of Astra that reads those responses, so it filtered against an empty list. Videos that load as you scroll are filtered now. The first screenful arrives with the page itself and is still hidden the usual way once it draws.
- A script on a YouTube page can no longer switch Photosensitive Flash Protection off. Firing YouTube's "navigation started" signal stopped the guard until the next real page change. It now tells one video from the next by looking at the video itself, so the cut between two videos still isn't counted as a flash.
- A script on the page also can't stop Astra's changes from reaching the codec filter, Force DVR, the flash guard and Feed Prefilter by tampering with how the browser reports page changes.
- Firing that same "navigation started" signal could also cancel the flash guard's first start, or Always Best Quality and the audio track choice waiting on a slow player, until the video loaded more. Those page-side tasks now listen only to Astra's own signed page-change notice.
- The Subscriptions page's live and "Streamed" filters hide those videos again. YouTube's newer cards dropped the markers both filters looked for, so neither hid anything, and the live one could catch a normal video with "LIVE" in capitals in its title. On older-style cards the "Streamed" one read the title and channel name too, so a video called "Streamed highlights" got hidden.
- Disable Infinite Scroll actually stops the endless loading now. On search it kept pulling in the next page as you scrolled, with the Load More button sitting there doing nothing useful. Scrolling to the bottom now stops at the button, and each click loads one more page.
- You can scroll through all of a channel's videos again. On a channel's Videos tab the grid stopped after the first 30 and never loaded more. Astra hides YouTube's loading spinner at the bottom of video grids by default, and it did that by removing the spinner's slot entirely, which is also what YouTube watches to know you've reached the bottom. The spinner now stays invisible but keeps its place, so the next batch loads as you scroll. The same grid runs Home and Subscriptions, so they get the fix too.
- Photosensitive Flash Protection no longer switches itself off a moment after it starts on computers that decode video on the graphics card. Reading each frame used to take 13 ms at 1080p and 45 ms at 4K, far past its 1 ms allowance, so the guard shut down within a few frames. It now asks the graphics card for a tiny copy of the frame, which takes about 3 ms, looks at no more than 40 frames a second, and only turns off when it stays slow on average, not after a brief hitch. Checked for a full minute of 4K 60 fps and 1080p playback.
- Your account picture shows in the top right corner again when you're signed in. Astra hides channel and comment pictures by default, and that rule also caught the account button, which left an empty outlined square where your picture belongs. It happened in the extension and the userscript alike. Hide Own Avatar still removes the button if you'd rather not see it. The same rule blanked every product picture in a video's Products panel, and in the merch shelf when you'd turned Hide Merch Shelf off. Those show again too.
- Hide Mixes no longer empties the sidebar next to a music video. YouTube links most of the songs there into a radio, and Astra took that link to mean a Mix, so ordinary music videos disappeared with the real Mixes. A card now counts as a Mix only when it has no running time, which every Mix lacks and every video shows. The same mix-up kept the Watch Feed button off those songs, and it's back.
- Title keywords in Hide Videos work on Home, Subscriptions, channel pages and the watch sidebar, Home's Shorts shelf included. YouTube's newer cards there have no element Astra recognized as the title, so a keyword only ever matched search results.
- Hide Live, Hide Mixes, Hide Movies and the other video type filters stop judging a video by its title or its channel's name. A search result called "How to mix audio" counted as a Mix, "Billie Jean (Live)" or anything uploaded by Jimmy Kimmel Live counted as a live stream, and a channel named Film Theory made every one of its videos a movie. They now go by YouTube's own badges and the views and date line.
- The low-view, low-signal and minimum-length video filters work again on YouTube's new cards. Since late September YouTube prints "1.1M" next to an eye icon instead of "1.1M views", writes "6d ago" for "6 days ago" and draws the length in a new badge, so Astra couldn't read any of them and those filters quietly let every video through. They now read the current cards on Home, Subscriptions, search, channel pages and the watch sidebar, and still read the older ones. The Subscriptions page's "Newest first (loaded only)" order reads the new ages too. If a filter can't find the number it needs on a whole page of cards, the feature's health status now says so instead of looking fine. Cards that never print the number, like a channel's live streams or a playlist, don't count against it.

## [4.95.0] (2026-10-06)

### Changed

- Astra no longer pops up a notice after everyday actions. Hiding a video, marking one as watched, toggling Repeat or skipping a chapter now just happens, with no "Video hidden" box in the corner. Warnings and errors still show, because they're how you find out a click didn't work. The settings panel keeps its confirmations too, and screen readers still hear every notice. If you liked the popups, turn on Action Notices in Advanced settings.
- The research notes and roadmap were refreshed on 2026-10-05. That pass also compared the most-installed YouTube userscripts on Greasy Fork with Astra's settings, and none of them does anything Astra can't already do.

### Fixed

- The userscript can download through Astra Downloader again. A userscript manager has no native messaging and sends no extension origin, so the companion never gave it a token, and every download ended with advice to update. Now you pair them once. In Astra Downloader 2.16.0 or newer, open Browser extension and choose Pair userscript, then press a download button on YouTube within two minutes. The userscript keeps the token in your manager's storage, and regenerating the token in Astra Downloader unpairs it.
- Before pairing, the download panel tells you to pair within a few seconds. It used to try every companion port first, which took about twenty.
- The userscript gives Astra Downloader up to five seconds to answer. When the YouTube tab is in the background, Tampermonkey can add a second or two to each request, and that was enough to make a running companion look offline.
- The download progress panel shows the video's title instead of "Unknown".
- A quiet confirmation now clears a warning that's still on screen. Before, the "isn't paired yet" notice stayed up after pairing had worked.

### Security

- The development dependency audit is clean again. None of this ships in the extension or the userscript; it's the Firefox lint toolchain. `shell-quote` moves to 1.12.0 and `source-map-js` to 1.2.2. web-ext's Android device bridge is replaced with a small local stand-in, because it pulled in `node-forge`, and no `node-forge` release fixes GHSA-86w9-cpqp-85rv yet. web-ext only loads that bridge for Firefox for Android, which this project never targets.

## [4.94.0] (2026-10-05)

### Added

- The Player Dock has a Repeat button next to CC. Click it and the video starts over when it ends instead of stopping or playing the next one. It stays on for the videos you open in that tab until you click it again, and a reload starts with it off. Ads never loop. Repeat steps aside while one plays and comes back after.

### Fixed

- On light YouTube, the Player Dock's CC button looked the same with captions on or off. It gets the blue "on" fill again, matching Repeat.

## [4.93.0] (2026-09-29)

### Changed

- The userscript is built from the extension now. It runs the extension's own files, so it has the same features, settings panel, themes and Theater Split, and the two can't drift apart again. `YTKit.user.js` is a small host that maps the extension's browser APIs onto your userscript manager. It loads three libraries (`YTKit-core`, `YTKit-features` and `YTKit-app`) pinned to the matching release tag.
- 53 settings that used to be extension-only work in the userscript too. That includes the audio tools (volume boost, EQ, normalization, mono to stereo), Video Insights, Zen mode, Comment Translate, Buffer / Preload and forced DVR. Settings Sync is the one setting that still needs the extension.
- The userscript's connection list covers every site the extension can reach, plus `*` for sites you add yourself, like your own Cobalt instance or a filter list. Your manager asks the first time a feature reaches a new site, the way the extension asks for an optional permission.
- Settings saved by the old userscript carry over the first time the new one runs. Return YouTube Dislike comes along too, even though the old userscript stored it under a different name.

### Removed

- The old userscript's own download buttons (MP3, VLC, MPV and the Cobalt web page) are gone. The userscript uses the extension's download panel now, which saves audio or video through Astra Downloader and has VLC / MPV handoff as a setting.
- The userscript no longer hands your YouTube sign-in to Astra Downloader. The extension only does that after the companion proves itself through native messaging, which a userscript can't do, so members-only and age-restricted downloads need the extension.
- The old userscript's separate AI Summary panel and its right-click key dialog are gone too. The userscript opens the same summary panel as the extension, and you set the provider key from the userscript manager's menu. Keys you saved before are still there, since the manager storage keeps them under the same names.

### Fixed

- Theater Split in the userscript works and looks the same as in the extension, in light and dark.
- Userscript theme colors match the extension, including OLED, Catppuccin and Nyan Cat.
- Toasts are readable on light YouTube. The message and buttons were white text on the white card.
- Quick Settings switches off the other side of a conflicting pair when you turn a feature on, flips that card to Off, and says which one it turned off, the same as the settings panel. It used to leave both running.
- Userscript: AI provider keys are kept in your userscript manager's storage, not in storage YouTube's scripts can read, and keys saved by the old userscript still work. You set them from the manager's menu (**AI provider key**), since a userscript has no toolbar popup.
- The AI Summary button's tooltip tells you where to set the provider key in both builds.
- Firefox: the page side of Astra Deck couldn't read the navigation notice the content side sent it, so every in-app navigation logged a permission error there. The notice is cloned into the page first now.
- The userscript runs under Tampermonkey on Firefox, whose sandbox window has no `dispatchEvent`.

### Release checks

- `check-userscript-drift` fails when a file the extension runs doesn't ship in the userscript, or when the generated files don't match a fresh build.
- `check-userscript-symbols` runs the userscript host and fails when shipped code calls a browser API the host doesn't provide.
- `build-extension --bump` rebuilds all four userscript files, so their versions and tag links move together.
- Release readiness, the size check and the no-eval scan cover all four userscript files, and lint covers `userscript/host.js`.

## [4.92.1] (2026-09-28)

### Fixed

- Theater Split: Like and Dislike on comments show their hover, liked and disabled states again. One of the base button rules outweighed all three, so a comment you'd liked looked exactly like one you hadn't. The like count next to the button now brightens with it, takes the liked color, and no longer catches clicks meant for the button.

### Release checks

- The live desktop smoke checks the redesigned Theater Split comment actions (flat 32px buttons, no card behind a comment) instead of the older boxed design, and it now fails when Like has no hover or liked state.
- The theme-control probe loads the Theater Split stylesheets through their own builders. Since the redesign it had been testing without them.
- The live chat smoke passes again. YouTube's chat frame now turns away a headless browser with "Please update it to use live chat", so the smoke presents the same build as regular Chrome, and a missing chat app now reports what the frame showed instead.
- The social preview image shows the current Command Deck and Theater Split.

## [4.92.0] (2026-09-28)

### Changed

- A visual pass over the settings panel, popup, side panel and the in-page panels, in light and dark.
- Each setting in the panel shows its own icon. Most rows used to draw the same gear, because 95 of the icon names the features asked for were never in the icon set. A test now fails when a feature names an icon that doesn't exist.
- Light mode controls are easier to see. Select boxes, the search field and other control borders were barely darker than the page. Switches that are off now have a visible track and outline in both themes, and the thumb reads clearly against it.
- The settings search draws one focus ring, and the thin second line under the box is gone.
- Corners follow one scale (4, 6, 8, 10 or 12px) across the extension. About 60 odd 3, 5, 7, 9 and 11px corners were snapped to it.
- Small Clear buttons in the side panel search and the color settings read at 11px in sentence case instead of 9px capitals.
- Toasts are sized to their message (344px to 620px) instead of always 620px wide, so "@name blocked" no longer stretches across the page and into cards pinned to the corner.
- The download panel shows each quality as just "1080p" until Astra Downloader reports a size. It used to say "Size unavailable" on all six before anything had been checked. The button that asks is now "Check what's available", and statuses like "Downloader not running" no longer use the monospace font meant for folder paths.
- The Downloads header card says "Quality", to match "Video" and "Audio" next to it.
- The popup's settings diff names each setting the way the panel does and shows values as on, off or Empty instead of `true`, `false`, `""` or `[]`.
- Setting names built from their keys spell brands right: YouTube, DeArrow, SponsorBlock, GitHub, Gemini, VLC, MPV and H.264.
- The side panel's empty states use a calmer tone, and their buttons aren't tiny capitals any more.
- An empty Video Hider pane uses a dashed outline instead of looking like a populated card, and its tabs share one row.

### Fixed

- Features that run inside YouTube's own page did nothing from 4.89.0 on. That's Force H.264 Codec, Codec Selector, Always Best Quality, Preferred Audio Track Language, Audio-Only Mode, Volume Boost, Mono to Stereo, Audio Normalization, Audio Pan and the other audio effects, Buffer / Preload, Force DVR for Live Streams, Filter Feeds Before Render, CPU Tamer and Photosensitive Flash Protection. Chrome loads a script file only once per page, even when two content script entries list it, and the file these features need was listed twice. So it only ever loaded on the extension's side, and the page side never received a single setting. They work again. With Force H.264 on, YouTube is now actually refused VP9 and AV1.
- Release checks now include a live browser check, `npm run smoke:main-bridge:live`. It opens real YouTube with the extension loaded and fails if page-side features stop getting their settings. The unit tests couldn't catch the outage above because they load both sides by hand.
- Preferred Audio Track Language picks the track you asked for. YouTube's player keeps each track's language behind an accessor now, so every track read as having no language and a video with 24 dubs reported no match. On a dubbed upload, Spanish now switches to the Spanish track.
- Buffer / Preload no longer treats every video as a live stream. YouTube's player carries a hidden live badge on uploads too, and the check only looked for the badge being there. It also stopped trusting the first video's page data after you click to another one.
- When Photosensitive Flash Protection switches itself off because frame sampling is too slow, the notice now says how long the sample took. It always said 0.00ms.
- The browser smoke scripts attach to Astra Deck's own background worker. Current Chromium builds ship a built-in extension whose worker has the same file name, and the smokes could pick that one instead.
- Watch Feed no longer replays a video that finishes in the miniplayer. On the home, search and channel pages the URL names no video, so the finished entry was never removed and auto-advance started it again. It's now found through the player, and the next entry plays.
- Mix and playlist cards don't get a Watch Feed button any more. It queued only the first video, under the list's name ("Mix - Some Artist"). Rows on a playlist page still get one.
- An import that runs into Watch Feed's 200-entry limit now says how many entries were left out. It used to count them as added.
- Titles with dollar signs ("Top $$ tips") read correctly in Watch Feed labels, and the row tooltip is translated.
- Move up, Move down and Remove in the Watch Feed panel keep keyboard focus in the list. Clear now has Undo.
- Jump to Most Replayed and Heatmap Smart Speed work. Both looked for the heatmap through a helper that was never connected, so turning them on did nothing, even on videos where YouTube sends the curve. The userscript's Jump to Most Replayed had the same problem.
- Jump to Most Replayed skips the spike at 0:00 that nearly every video's curve opens with, since that's just where everyone starts. On Gangnam Style it now goes to 1:11 instead of the start.
- After you click from one video to another, features that read YouTube's page data no longer pick up the first video's copy. That affected the original-language description and chapter titles, chapter export, the Theater Split title and channel fallbacks, and the heatmap. The heatmap features now only run on the video you opened directly, until YouTube gives them fresh data.
- The feature timing list in the popup and side panel shows timings again, with readable feature names. It was reading from a source that was never connected.
- The userscript's Anti-Translate Chapters restores original chapter titles. Its helpers were never connected either.
- Channel names, video titles, group names, tags, error text and search text that contain dollar signs show up as written in notices and labels. A name like "Cash $$ Club" used to lose a character, and "$&" repeated the whole message. This covered 116 places, including blocking and allowing channels, Subscription Groups (renaming a group to "$$ Money" was enough), Comment Search, the Watch Later cleanup, the skipped-settings notice after importing a backup and several popup and side panel messages.
- The Undo button on four settings panel notices was English in every language. It's translated now.
- Turning Video Hider off while it was still downloading a subscribed filter list no longer brings it back. When the download finished, it hid cards and put its buttons back on a feature you'd just switched off.
- The Thumbnail and View buttons under a video each keep their own labels now. After a View click, View announced itself as "Download thumbnail" and stopped the Download button from resetting. The Download button's labels and error notice are translated, a slow download no longer flips back to "Thumbnail" halfway through, and turning View on or off takes effect right away instead of on the next video.
- In the userscript, the Thumbnail button follows you to the next video. After you clicked from one video to another it kept downloading the first video's thumbnail.
- Userscript Quick Settings turns Fit Player to Window off when you turn Theater Split on, the same as the full settings panel. Both used to run at once.
- With Channel Allowlist on, the Video Hider channels tab shows and edits the allowlist. It kept showing the blocklist and a Block form, so the list the feature was actually using couldn't be managed there. The tab and summary card are labeled to match the mode.
- Three Video Hider notices (channel blocked, channel allowed, allowlist cleared) were English in every language, because their messages were never added to the translations. They're in all 11 now. In right-to-left languages a channel handle in those notices keeps its @ in front.
- The popup no longer shows "Skip to settings" over the logo every time it opens. It's still the first stop when you press Shift+Tab.
- The transcript panel's error and empty messages no longer split their title and text about 40px apart.
- The category reorder arrows grey out correctly at the top and bottom after you pick a different category.
- In the popup, the transcript store line spans the full width under the stats, and the feature bisect answers stay hidden until a bisect is running.

### Security and privacy

- A script on the YouTube page can no longer read the key the extension uses to sign its settings for the page side. It used to be reachable two ways: on a reader object left on the page's `YTKitCore`, and inside every in-app navigation event, which any page listener can read. Navigation events now carry a signed sequence number instead, and a replayed, renumbered or relabelled one is refused.
- The page side's signature check no longer uses built-ins a page script could replace after load (`charCodeAt`, `Math.imul`, number formatting, `Function.prototype.call`, `JSON.parse`, `getAttribute`). They're captured before YouTube's first script runs.
- A planted counter at the top of the number range can't freeze the settings channel any more.
- Filter Feeds Before Render, Force DVR for Live Streams and Photosensitive Flash Protection took their on switch (and the blocked channel list and flash threshold) from plain page attributes, which any script on the page can write. A page could turn Force DVR on or hand the feed filter its own blocklist. They read only the signed copy now, like the other page-side features. Audio track choice no longer looks up a reader on the page's `YTKitCore`, where a page script could plant its own.

## [4.91.0] (2026-09-28)

### Added

- Block Comment Authors. The ⋮ menu on every comment now has a "Block @handle" item. Pick it and that person's comments and replies disappear on every video, with Undo right there in the notice. Blocked authors live in Settings under Comments, one per line, and deleting a line unblocks them. You can also paste a channel link or channel ID there. It's on by default, works in Theater Split, and ships in the userscript too.

### Fixed

- The ⋮ menu on comments couldn't be clicked on a normal watch page. The layer that keeps comment text selectable was sitting on top of it.
- Pressing Escape to close a YouTube menu while Theater Split was open also collapsed the split. An open menu or dialog now gets Escape first.
- Saving a setting that was already in effect could restart every running feature, which closed an open Theater Split among other things. Features now restart only when a setting they use actually changes.
- Comment text handling stopped partway down the comment list whenever another script shared the page's context, because YouTube swaps out the style property on some of its text elements. Those elements are skipped now.
- The signing-keys guide showed the feed key path as `keys` followed by a stray page-break character. It now reads `keys\feed-signing.pem`.

## [4.90.3] (2026-09-28)

### Changed

- **Theater Split has a new look that follows your theme.** The comments pane
  takes its colors from the page now. It goes black with the OLED theme, picks
  up Catppuccin, Nord and the other palettes, and uses your accent color. It
  used to paint its own navy panel no matter which theme was on.
- Cards inside cards are gone. The title, channel, actions and description sit
  in one flat section, and comments read as a clean list whose buttons stay
  quiet until you point at them.
- Every button in the pane shares one height and one corner size, and each
  shows hover, pressed, selected, disabled and keyboard focus states.
- The divider is easier to find and grab. It has a wider hit area and a
  visible grip, and it lights up in your accent color on hover and focus.
- The close button reads clearly over any video, and a narrow pane keeps the
  action row on one line.
- The Theater Split stylesheet is about 200 KB smaller, which also gives the
  userscript build more room.
- The standalone Theater Split userscript (1.0.19) gets the same look. Without
  Astra Deck it has no accent setting, so it uses YouTube's own link color.
  Its stylesheet is now generated from the extension's, so the two can't
  drift apart again.

### Fixed

- The Theater Split header shows the view count again. After moving between
  videos it read "views" with no number, because YouTube now draws the count
  as a rolling animation.
- Comments and the description no longer sit on a navy band with the OLED
  theme or a color theme. A page-wide rule painted the canvas color behind
  them.
- The upload date line in the Theater Split header is translated.
- On a channel you haven't subscribed to, the Theater Split action row no
  longer leaves an empty gap where the hidden notification bell sits, so it
  stays on one line.
- The video creator's name chip in the comments is readable in every theme.

## [4.90.2] (2026-09-25)

### Changed

- **YouTube Music is left untouched.** Astra Deck no longer injects scripts or
  styles on `music.youtube.com`, messages its tabs, exposes extension resources
  there, proxies its requests, or applies ad-filter rules to its traffic.

### Removed

- Removed the old YouTube Music Compatibility toggle and runtime module. Saved
  values for the retired toggle are discarded safely during settings cleanup.

### Fixed

- **Importing the wrong file no longer resets your settings.** The popup's
  Import accepted any JSON file as an old-style backup: a Watch Feed export,
  a package.json, even `{}`. It then put every setting back to its default
  and said "Backup imported". It now checks that the file really holds
  Astra Deck settings, and says so plainly when it doesn't. A backup from a
  newer Astra Deck gets its own message too, instead of "something
  unexpected went wrong".
- Import and filter-list errors show the reason Astra Deck actually knows
  ("that file is not valid JSON", "could not save an undo point") again.
  Those messages were being swapped for a generic one that pointed at a
  diagnostic log with nothing useful in it.
- **Export and clear keeps your transcripts until the file is saved.** The
  transcript store recovery cleared the store as soon as the download
  started, so a download that failed (a full disk, say) lost the only copy.
  It now waits for the browser to report the file written. Where the browser
  can't report that, the store is left alone and the button changes to
  "Clear the store" for you to press once you've seen the file.
- The side panel no longer steals focus from the setting you're on when a
  YouTube tab loads in the background or you switch tabs in another window.
- Picking a speed, a rotation or a videos-per-row count in the settings panel
  saves a number again. It was saved as text, which the settings check
  refuses, so the next export quietly put it back to the default and the
  popup listed it as "Unrecognized".

- **The settings panel confirms your changes in your language.** Every toggle,
  text box, slider, colour and choice wrote its confirmation into the panel's
  status line (the one screen readers announce) in English: "X enabled.",
  "X saved.", "X changed to Y." They come from the translation files now, and
  so do the export toast, the host-access message and the Export and Import
  button labels.

- **One click on Download queues one download.** When Astra Downloader took
  longer than five seconds to answer (it checks the video's size before it
  replies), the extension sent the request again, up to seven more times, and
  every copy became its own download. A late answer is now treated as "this
  may already be queued" instead of "the service stopped", and the request
  gets 30 seconds.
- When Astra Downloader is not running, Start service and Check again now
  answer in seconds. They used to spin for several minutes, retrying each of
  its six ports with growing waits.
- A download the companion refuses (a missing runtime, a full disk, a busy
  queue) now says why, instead of claiming Astra Deck cannot reach the
  downloader and restarting it. Failed downloads only offer the repair prompt
  when a repair is what they need.
- The clip timeline fixes: it now shows where you are in the video and uses
  the video's real length after you move between videos; a clip of the
  minimum 0.1 seconds is accepted; a time like 12.97 s reads 0:13 instead of
  0:12; each clip mistake gets its own message; and a range covering the whole
  video downloads the video instead of re-encoding it as a "clip".
- SponsorBlock tells screen readers what it skipped in your language now,
  category names included. It used to say "Skipped sponsor segment." in
  English whatever language you ran.

## [4.90.1] (2026-09-23)

### Fixed

- **Userscript installs now load the core library that matches them.** The
  v4.90.0 userscript still pointed its `@require` at the v4.89.0 core, so
  everyone on the userscript got a 4.90.0 header running 4.89.0 code, without
  the full-titles fix or the restored settings panel rules. The link now names
  the version it ships with, and both v4.90.0 and v4.90.1 are tagged. Anyone on
  4.90.0 picks up the right core with this update. The version check also fails
  from now on if the two ever disagree again.

- **View counts are in your language now.** Theater Split's header wrote
  "1,234,567 views" in every language, and for live streams it made "watching
  now" by rewriting that English word, so no other language ever got it
  either. The Like/View Ratio badge did the same in its tooltip, its screen
  reader label and the "Like Rate" label beside the number. All of them come
  from the translation files now, in all 11 languages.

- Three more bits of English are translated: the reply count on comment
  threads ("1 reply", "3 replies", now a proper singular and plural in every
  language), the tooltip on the comment heat marker, and the subreddit line
  and "(untitled)" fallback in Reddit Comments. A new check makes sure every
  singular and plural message pair exists in all 11 languages.

### Maintenance

- **The development dependency audit is clean again, with no exception left
  open.** web-ext 10.7.0 pulls addons-linter 10.13.0, which finally takes the
  patched image-size 2.0.4, so the two infinite-loop advisories that had been
  carried as a reviewed exception since August are gone. The exception record
  and the code that accepted it are deleted rather than kept around, and the
  `deps` gate now fails on any development finding at all. The override notes
  moved to `scripts/dependency-overrides.json`. None of this ships to users;
  web-ext only lints the Firefox build.

- **Every stylesheet in the userscript core is compacted now, not just the
  ones on a list.** The build used to find CSS three different ways, and a
  module that grew a new stylesheet stayed indented until someone remembered
  to add it. It now parses each bundled module and compacts every template
  literal shaped like CSS, wherever it lives. A parser matters here because a
  backtick inside a regex can make a character scan pair up the wrong
  backticks and treat ordinary code as a stylesheet. After compacting, the
  build checks that every selector and `property: value` pair from the source
  is still there, and it stops rather than ship a file that lost one. That
  check would have caught the v4.90.0 bug that silently dropped 183 settings
  panel declarations. The core library comes out about 2 KB smaller.

- **Theater Split is five modules now instead of one 6,200-line file.** The
  stylesheets, the header and action dock, live chat placement and
  middle-button autoscroll each moved into a module of their own, and what
  stays behind is the part that mounts, resizes and collapses the split.
  Nothing about how it looks or behaves changes. Each piece has its own
  tests, which drive the real handlers rather than checking source text. If
  one of the pieces ever fails to load, Theater Split turns itself off
  instead of half working.

## [4.90.0] (2026-09-14)

### Full video titles

- **Show Full Video Titles now works, and it is on by default.** YouTube caps
  every feed title at two lines and cuts the rest off with an ellipsis. The
  setting meant to undo that had been pointing at `ytd-rich-grid-media` and
  `#video-title`, page furniture YouTube retired when it rebuilt the feed on
  `yt-lockup-view-model`. On a captured Subscriptions page that is 96 title
  elements the old rules did not match and 0 that they did, so turning the
  toggle on changed nothing at all. The rules now name what the page actually
  renders, on Home, Subscriptions, Search, channel pages, playlists, the watch
  sidebar and Shorts lockups. Existing installs get it switched on once; it is
  still one click to switch back off.

- Transform Video Title Case had gone stale in the same place and now reaches
  the same surfaces.

### Fixed

- **The userscript build was dropping stylesheet rules.** An apostrophe inside
  a CSS comment (`the layer's job`) was read as the start of a string, so the
  comment stripper ran past the end of the comment and deleted real rules on
  its way to the next apostrophe. 183 of the 700 declarations in the settings
  visual system never reached the shipped userscript, which is why its settings
  panel sized and positioned itself differently from the extension. All 183 are
  back.

- Stylesheets written inline at the call site are now whitespace-compacted for
  the userscript build like the named ones already were. That covers eleven
  more modules and reclaims about 25 KB against the 2 MiB host cap, which is
  what makes room for the restored rules.


## [4.89.0] (2026-09-14)

This is the first public extension release since v4.84.3. It rolls up every
change recorded in the v4.85.0 through v4.88.5 development entries below.

### Watch Feed

- Watch Feed puts a large add button on video thumbnails across Home,
  Subscriptions, Search, channel pages, related videos, Shorts and playlists.
  A matching action appears on every watch page. Each button changes to a check
  when the video is queued, so removing an accidental pick takes one click.

- The Watch Feed panel shows thumbnails, channel names and a clear marker for
  the video that is playing. Larger controls make reordering and removing items
  easier. **Start watching** begins the lineup for hands-off viewing on another
  monitor.

- Starting the feed no longer removes a video before it plays. Astra keeps the
  current entry until playback ends, clears it at the handoff, then opens the
  next video. The final video empties the feed. Failed navigation and competing
  tabs do not discard unwatched entries.

- Watch Feed is on for new installs. Existing profiles keep their saved choice.
  Turning off auto-advance still clears a queued video after it finishes.

### Settings and customization

- The settings panel can show only changed values, reset one setting at a time
  with undo, and open a setting directly from the popup or a diagnostic link.
  Channel redirects can target Videos, Shorts, Live, Podcasts, Playlists or
  Posts, with a safe fallback when that tab does not exist.

- The thumbnail tools gained an optional full-size **View** action. Subtitle
  styling gained controls for font, colors, opacity, offset and shadow. DeArrow
  can now be enabled separately for six YouTube surfaces.

- The popup reports transcript storage and damaged records accurately. Export
  remains available when one saved setting needs repair, while imports reject
  invalid text, unsafe URLs and dangerous regular expressions at the boundary.

### Playback, comments and downloads

- Theater Split gained a click-to-collapse divider, drag-to-reopen behavior and
  a compact live-stream header. Normal watch pages, native Theater mode and
  Theater Split now share one dark and light metadata treatment without leaking
  player sizing between layouts.

- Comment actions, owner controls, popups and sort menus were rebuilt around
  compact readable controls. Automatic comment sorting now handles both current
  YouTube menu layouts and leaves user-opened popups alone.

- The download picker gained a keyboard-operable clip timeline. Companion
  pairing now rechecks health immediately, signed-in downloads use an endpoint
  challenge before any cookie handoff, and recovery screens provide direct
  setup and retry actions. Firefox background startup and loopback access were
  repaired for current releases.

### Accessibility, themes and language

- Settings, transcripts, Q&A, downloads, service notices, Video Hider, Comment
  Search and the side panel now use one compact visual system. Dark and light
  themes were checked across injected panels, native controls, narrow layouts,
  forced colors and Theater Split states.

- Keyboard access now covers Element Zapper targeting, settings category
  ordering, floating chat movement, playback menus, AI Summary and Watch Feed.
  Focus restoration, live-region timing and download progress announcements
  were repaired so panels and status updates do not strand or overwhelm screen
  reader users.

- All eleven locale choices now show their actual translation coverage. Every
  settings category has localized descriptive copy, plural text is grammatical,
  and several popup and recovery fallbacks now match their translated messages.

### Security and privacy

- The MAIN-world bridge now uses a sealed per-page channel instead of writable
  page attributes and forgeable navigation events. Privileged background
  messages verify both the extension sender and the YouTube page origin.

- Selector and feature-disable feeds now carry detached signatures. The
  userscript pins its shared code to an immutable release tag, extension pages
  enforce Trusted Types, and the dependency audit enforces install-script
  refusal plus patched development parser versions.

- Browser sync withdrawal takes effect immediately and clears the account copy.
  Cookie handoff is bound to the intended downloader endpoint and document.
  Shared guards now stop unsafe filter patterns, malformed settings and
  untrusted external destinations before they reach runtime features.

### Reliability and release engineering

- Selector updates can run daily when enabled, ship new canaries safely and
  report which YouTube player rollout matched. Stable-selector erosion and
  stale capture evidence now appear in feature health before a fallback fails.

- Captured fixtures refuse to overwrite good evidence when Chrome omits inline
  page data. Startup and idle-cost budgets now run during release preparation,
  with self-tests that prove the leak gates can fail.

- Executable UI coverage, package checks, translation coverage, architecture
  drift checks and test coverage floors now guard the shipped browser and
  userscript surfaces. The detailed fixes and measurements for each development
  line remain in the chronological entries below.

- The automated v4.89.0 release run passes 3,085 tests, all 38 repository gates,
  captured startup and idle budgets, and isolated browser smokes for Chromium,
  Firefox, live chat, zero-ad behavior and both supported userscript managers.

### Documentation

- The README now leads with current product captures and direct install routes,
  explains classic YouTube layout controls, and links to project support. The
  repository description and topics match the features that ship.

## [4.88.5] (2026-09-05)

### Marketing

- The README now opens with a clear product promise, direct install routes,
  and a composite built from the real Command Deck and Theater Split. Fresh
  dark and light captures replace the older test-heavy images, and the
  repository description and topics now match what Astra actually does.

- The existing Astra glyph remains unchanged. It stays legible at 16 pixels,
  matches every shipped browser icon, and was stronger than a cosmetic
  rebrand.

### Added

- The settings overlay can answer "what did I actually change". A Changed
  button beside the search box narrows the panel to settings that no longer
  match their shipped default, with a live count, and it composes with whatever
  you have typed rather than fighting it.

- Every setting card now has its own reset. Resetting used to be category-wide,
  so undoing one accidental toggle meant reverting everything next to it. The
  same undo toast the category reset offers restores the value you had, not the
  default again.

- Settings have addresses. Opening the panel at `#ytkit-setting=<key>` scrolls
  to that setting and highlights it, so the popup and any failure message can
  link straight to the control they are talking about. The key is matched
  against the card's own data attribute, never spliced into a query.

- The popup's "in-page panel" chip uses that. It used to open the panel on
  whatever category happened to be showing and leave you to find the row again;
  now it lands on the setting, whether the panel is already open or a new
  YouTube tab has to be opened for it.

- A View button beside the thumbnail download button opens the full-size
  thumbnail in a new tab. It shares the download resolver, so a video with no
  max-res thumbnail opens the best one it has rather than a broken image. Off by
  default.

- You can pick which channel tab "Channels to Videos Tab" opens. It always went
  to Videos; now Shorts, Live, Podcasts, Playlists and Posts are options too. Not
  every channel has every tab, so Astra checks the channel first and stays on
  Videos when the one you picked is not there, rather than bouncing you back to
  the Home tab you were trying to skip.

- The language menu now says how much of each language is actually
  translated. Astra ships eleven locales, which reads as eleven translations,
  and about thirty percent of every non-English catalogue is still English text.
  The figure comes from the same coverage report the build checks, so what you
  see and what the build enforces cannot drift apart.

- Seven groups in the settings panel had no description at all, and the ten that
  did were English no matter which language you picked. All seventeen have copy
  now, and it goes through the translation layer like everything else.

- The download popup's clip range now has a timeline. Drag the handles to mark
  where a clip starts and ends instead of typing two timestamps, and a marker
  shows where you are in the video so "from here" is a glance. The handles are
  keyboard operable (arrows for a second, shift for ten, Home and End for the
  ends), the text fields still take an exact timestamp and stay in step with
  the handles, and a video whose length is not known yet keeps the fields on
  their own.

### Security

- The MAIN-world bridge no longer takes instructions from the page. It read
  playback settings off `<html data-ytkit-*>` attributes and took its timing
  from YouTube's own navigation events, and anything running on the page could
  write those attributes or dispatch those events. It now reads a sealed copy
  the extension publishes under a per-page token, and listens for a navigation
  signal only the extension can send. Writing the attribute still changes the
  attribute; it no longer changes anything the player does.

  The bridge also takes the DOM and JSON functions it depends on when the page
  loads, before any page script has run, so replacing them later has no effect.

  What was reachable through this was limited to playback quality and codec
  selection, and no data was exposed. Nothing about how you use the extension
  changes.

- Audio track selection was reading its preferences off the page as well, so a
  page script could switch which audio track the player used. It reads the same
  sealed channel as everything else now.

### Changed

- The synthetic-content filter now reads YouTube's own altered-or-synthetic
  disclosure from the player response instead of guessing from the title. It
  caught nothing when a labelled video had an ordinary title, and it hid
  ordinary videos whose titles happened to say "AI generated". The title
  patterns stay as the fallback for anything the disclosure does not cover,
  and hides from the new signal are reported separately so you can tell which
  one fired. The filter is still off unless you turn it on.

### Added

- A rule update can now start watching a surface that has newly broken, not just
  repair one that is already known about. Astra keeps a small set of canary
  rules that notice when a part of the page has stopped resolving, but only nine
  of thirty-three rule packs had one, and a hot update could not add any: it
  replaced the selectors and left the canaries alone. It can add them now,
  through the same signature check and rollback. A malformed canary is refused
  outright and the shipped rules are left exactly as they were, and an update
  that says nothing about a surface puts that surface back to what the build
  shipped rather than leaving an old rule behind.

- The README now says that Astra can put the old YouTube layout and the old
  player back. It has been able to do that for a long time through three
  settings, and the README described neither, which is a strange thing to hide
  when it is the single most asked-for thing about YouTube right now. There is
  also a short note on the two things comparable tools charge for and Astra
  does not.

- Astra can now check for updated page-matching rules on its own, once a day,
  instead of only when you press Refresh. That matters because the refresh
  existed to fix an install YouTube had broken, and it only ever helped people
  who had already worked out that was the problem. It is off by default and
  makes no request at all while it is off, it uses the same signature check and
  rollback the button uses, and the popup says when it last looked and when it
  last found something new. A check that fails is still recorded, so a bad
  network does not mean a request on every page you open.

### Changed

- A bug report now says which YouTube player the reporter is actually looking
  at. The 2026 player refresh is served per account and per device, so two
  people on the same version can be seeing different pages, and until now
  "the selector broke" and "this user is on the other rollout" looked identical
  in a report. They need different fixes. The answer is read from the selector
  that already matched, so it costs no extra work on the page, and a page it
  does not recognise says so instead of guessing.

- The migration that moves features out of `extension/ytkit.js` into their own
  modules now has a finish line. A new check counts the features still
  implemented inside the monolith, records that number, and fails if it goes up,
  naming the feature that came back. It is 279 today, against 27 modules already
  peeled out. Adding a feature inline is still allowed, it just has to be a
  decision someone made on purpose and re-recorded in the same commit, the same
  way removing a check already works.

- Release preparation now measures what the extension costs while you are not
  touching the page. The steady-state lane existed but nothing ever ran it, so a
  feature whose teardown left a listener or an interval behind could ship
  unnoticed. `release:prepare` now runs it against the recorded budget, and runs
  a self-test that plants a deliberate leak and requires the budget to catch it,
  so the check cannot quietly become decorative. Idle CPU budgets are scaled by
  the same machine-load probe the startup budgets already use; the byte and
  count budgets are not, because machine load does not change them.

### Fixed

- The Jump to Most Replayed button now finds the curve in both places
  YouTube puts it. The code offered the parser two sources and one of them was
  always empty, so on the half of page loads that carry the curve elsewhere the
  button simply never appeared.

- Refreshing a page fixture no longer throws away half of it. Chrome stopped
  putting inline scripts into the snapshots this project captures, so a fresh
  capture came back with the page structure and none of the data underneath it,
  and reported success. Captures are now checked for that data before they are
  written, recovered from the live page when the snapshot has lost it, and
  refused outright when neither has it.

- The live Theater Split check now looks for a creator heart inside the comment
  toolbar it is testing. Its old document-wide lookup could select a disabled
  heart from a different offscreen comment and fail a healthy browser run.

- The userscript-manager harness now gives geckodriver the trusted system
  access flag required by Firefox 155. Real Tampermonkey and Violentmonkey
  install checks can reach their confirmation pages again instead of timing
  out before the test. Firefox no longer allows WebDriver pointer commands on
  those privileged extension pages, so each page invokes its own install
  handler before the runtime proof runs in a fresh document.

- The Stream Links, Recent Downloads and Cobalt fallback buttons could not find
  the download button they mount beside, so none of the three ever appeared.

- Two strings in the popup showed different text when the translation
  catalogue was unavailable: the "Copied." confirmation lost the line telling
  you where to paste, and a clipboard failure sent you to the browser console
  instead of suggesting you select the text yourself.

- The idle heap measurement in the startup benchmark reported allocation rather
  than retention. It read the heap without collecting first, so the number it
  produced depended on whether a garbage collection happened to land inside the
  ten-second window. On a busy machine it reported 6.85 MB per minute of idle
  "growth" twice in a row, reproducible to within 0.04%, for code that actually
  retains about 220 KB per minute. The sampler now collects before each reading,
  and disables the heap profiler again straight after, because leaving it on
  charged its own cost to the idle CPU figure the same lane reports.


## [4.88.4] (2026-08-28)

### Fixed

- Opening any YouTube popup no longer closes it again. With Auto-Dismiss
  "Still Watching?" enabled, the subscribe menu, the unsubscribe confirmation
  and the channel links dialog all appeared and vanished within about 200ms.
  The dismisser watched `ytd-popup-container` and, on every mutation, clicked
  the player's Play button before checking whether the inactivity prompt was
  even on screen. YouTube keeps the player in the DOM after you navigate off a
  watch page, so on a channel or search page that leftover control was always
  there and always paused, and the click it received bubbled up as a click
  outside the popup you had just opened. Dismissal is now gated on the prompt
  actually being up, and a player control is only clicked while it is really
  laid out.
- An unsubscribe confirmation is no longer answered for you. The same feature's
  locale fallback accepted any `yt-confirm-dialog-renderer` while a video was
  paused, and unsubscribe, delete playlist and clear watch history all render
  that element. Reached from a watch page, where the parked player is always
  paused, every one of them qualified. The fallback now requires a dialog that
  offers no way out and a player that is still on screen, so it recognises the
  inactivity prompt in locales the text match misses without answering
  anything else.
- A card naming several channels now says which one is blocked. Blocking has
  always matched any channel named on a card, so collaborator uploads were
  already hidden, but the reason read only "a blocked channel rule". With two names on the card
  there was no way to tell which rule fired or which channel to unblock. The hidden-card notice now names it, and an allowlist miss names
  what was on the card.

## [4.88.3] (2026-08-27)

### Security

- Privileged page-only messages now check the sender's origin. The background
  worker authenticated the extension (`sender.id === runtime.id`) and nothing
  authenticated the page, while the GitHub-full profile can hold a runtime host
  grant for an arbitrary user-typed HTTPS origin. Requests for the native
  token, the cookie handoff, and optional host permissions are refused unless
  they come from a YouTube page. The three other privileged handlers were
  checked against their real senders rather than assumed: the AI credential
  pair comes from the popup and already refuses any sender carrying a tab, and
  `YTKIT_REPLACE_SETTINGS` legitimately arrives from both contexts.

- The userscript's `@require` is pinned to an immutable release tag. It pointed
  at the `main` branch, so every install re-fetched 1.9 MB of executable code
  from a mutable pointer. The same script also grants `GM_xmlhttpRequest` to
  three AI providers and loopback. Anything able to move `main` moved every
  install at once, with no version to notice it by. The size gate now rejects a
  branch ref outright.

- `npm run check` enforces the install-script refusal that `.npmrc` only
  documented. Deleting the file, or one `npm i --ignore-scripts=false`, was
  invisible to every gate; the audit now fails if `ignore-scripts=true` is gone
  or if any lockfile entry declares an install script.

- Extension pages now enforce Trusted Types. `core/trusted-html.js` sanitizes,
  but it is a content-script module that the popup and side panel never load,
  so a raw `innerHTML` assignment on either page had nothing standing in front
  of it. Enforcement makes one throw. The extension-pages CSP now carries
  `require-trusted-types-for 'script'` with an allowlist naming only the two
  policies this project creates, and `npm run check` fails on any
  `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write` sink outside the
  sanitizer.

- The feature-disable feed cache key moved to `ytkit-feature-disable-feed-v2`.
  A cache entry is served for up to 30 days without refetching, so reusing the
  old key would have kept serving a payload cached by a build that did not
  verify signatures. That includes a payload substituted while the feed was
  unauthenticated, right through the upgrade meant to start checking it.
  Entries under the old key are dropped once a verified feed replaces them.

- Both remote feeds now carry a detached signature. `selector-packs.json` and
  `feature-disable-feed.csv` are fetched at runtime and can change shipped
  behavior without a release, and neither proved where it came from: the feed
  had no authenticity check at all, and the selector asset verified a digest
  carried inside the asset it vouches for, which catches truncation but not
  substitution. Each now ships a `.sig` file signed with ECDSA P-256 and
  verified in the service worker against a public key inside the package,
  before the body is cached or parsed. Anything unsigned, malformed, or
  substituted is refused and the last-known-good copy is kept.

### Added

- `npm test` now measures coverage and fails below a recorded floor (64% lines,
  66% branches, 64% functions, just under the measured 65.2/67.2/65.8). Two
  fifths of the suite's assertions pin source text rather than executing it;
  converting them is slow, and this stops the number sliding while that
  happens. `npm run test:fast` keeps a coverage-free lane for quick runs.

- Releases measure startup against the real page captures. `npm run check` runs
  the benchmark with `--allow-synthetic`, which is right for a contributor
  without the gitignored MHTML files, but it silently measures a different
  fixture against a different baseline. `release:prepare` now runs the captured
  lane before it packages anything.

- The offline notice is a top-level banner. The first cut drew it into the two
  health sections, both of which ship hidden, and the external-health section
  is unhidden only once a live content script answers. A dropped connection
  prevents that answer. The notice was invisible in the case it
  exists for.

- The popup and side panel now watch connectivity. Nothing in the extension
  observed it before: `navigator.onLine` was read in exactly one place, to pick
  a cause sentence after a request had already failed, and no file registered
  an `online` or `offline` listener. A dropped connection produced a generic
  failure with no cause, and reconnecting changed nothing until you reopened
  the surface. Going offline now names connectivity as the reason on both
  health panels, and reconnecting re-checks provider health on its own.

- `docs/architecture.md` is now gated against source. Its trust-boundary
  section named eight content-to-background message types while the worker
  handled twenty-three, omitting the native token, the AI credential channel
  and the cookie handoff in the section written for reviewers. The test count
  and the popup's core-module count were similarly stale. All three are now
  recomputed by `npm run check`, which fails on drift.

- Feature health now reports stable-chain erosion. The resolver walks a
  surface's stable selectors then its fallbacks and returns the first match,
  and it only ever recorded that *something* matched. A surface whose
  stable chain had already broken looked perfectly healthy right up until the
  fallback broke too. Health rows now carry which tier resolved, and a feature
  living on a backup rule is reported as degraded with the surface named.

- Selector evidence has a freshness gate. Every pack has always declared
  `lastVerified`, `highChurn`, and `needsFreshCapture`, but nothing read them:
  all 35 surfaces claimed fresh evidence while carrying dates up to 100 days
  old, and the only assertion checked the date's format. `npm run check` now
  fails when a high-churn surface passes 60 days or predates the YouTube build
  the canary last saw, unless it carries a dated exception. Generated token
  fixtures also record the capture's `INNERTUBE_CLIENT_VERSION` and the date it
  implies, so a fixture regenerated from a months-old capture no longer looks
  identical to one taken today.

### Fixed

- README no longer claims a signed release manifest. It promised "a signed
  release manifest over the built artifacts" two lines after an honest
  paragraph saying releases ship unsigned, and no signing key is published, so
  no `SHA256SUMS.sig` exists on any release. It now describes what releases
  actually carry: an SBOM, `release-manifest.json` and `SHA256SUMS`. These
  prove a download is intact but not who built it. `npm run check` fails
  if the signed claim reappears before a key does.

- Selector token fixtures were rebuilt from the captures currently on disk.
  They had drifted: regenerating produced a 2,900-line change in the watch
  fixture alone, meaning the committed fixtures no longer matched their own
  sources and the drift was invisible.

- `npm run release:prepare` now runs the test suite. No npm script, git hook, or
  CI job ran it before, so the whole suite enforced nothing unless someone typed
  the command. It runs after the static gates and before the browser smokes, so
  a unit regression fails in seconds rather than after a full smoke pass.

## [4.88.2] (2026-08-27)

### Changed

- The SponsorBlock "SponsorBlock data" badge no longer sits in the player
  control row next to the captions and download buttons. Timeline segment
  markers are unchanged, and the CC BY-NC-SA 4.0 credit for SponsorBlock's API
  and database stays on the feature's settings entry and on the DeArrow title
  credit.

## [4.88.1] (2026-08-27)

### Fixed

- Opening the YouTube download picker no longer closes it during the navigation
  rule's registration callback. The picker stays open while the same video is
  active and still closes when YouTube advances to another video.

- A missing Astra Downloader executable now reaches the setup panel even when
  the native messaging callback never returns. Companion discovery has its own
  deadline, and a confirmed missing host goes straight to the install choices
  without attempting a protocol launch that cannot work.

- Firefox packages now load the shared background dependencies before the
  event-page entry point. The companion port catalogue and guarded fetch proxy
  are available when `background.js` starts, so native bootstrap can continue
  into real loopback health checks and downloads.

- Firefox 152 through 154 can reach Astra Downloader despite its broken
  port-qualified host-permission matching. Firefox packages request the
  loopback host once, while the content security policy and background proxy
  still restrict requests to Astra's six reviewed ports.

## [4.88.0] (2026-08-26)

### Added

- The downloader banner in Settings now keeps a **Get setup file** button even
  while the service is healthy. The installer used to appear only when the
  companion was missing, so anyone running an older build had nowhere in
  Settings to fetch the current one. Cookie support needs companion 2.13.0, so
  the setup file is one click away either way.

### Fixed

- Clicking download while the companion is running but cannot share its token
  now opens the recovery panel instead of a toast you can't act on. The old
  copy said to "verify the native host registration", which named the mechanism
  and told the reader nothing to do. The panel explains that the installed
  downloader is too old to hand its token to the browser, and puts Download
  setup, Start service and Check again under that sentence.

- `showInstallPrompt` no longer throws when it is reached from somewhere with
  no document. It is pure UI, so there is nothing to render in that case, and
  the throw used to take the caller's failure path down with it.

## [4.87.0] (2026-08-26)

### Fixed

- The downloader panel no longer reports "Astra Downloader is not running" while
  the companion is open and answering. The extension pairs itself with the
  companion over loopback, and pairing is what authorizes it to read the bearer
  token every later request needs. It just never went back to ask. After a
  successful pair it retried only the native-messaging channel, and on a fresh
  Chrome or Edge install that channel isn't registered yet, so the retry failed
  and the token it had just earned went unread until the next 30 second check.
  The panel now re-reads the companion's health right after pairing, so the
  first download works instead of the one you try a minute later.

### Changed

- Companion 2.13.0 answers the endpoint challenge this extension has always
  sent, so signed-in downloads can carry their YouTube cookies again. The check
  proves the program holding the companion port is the one that issued the
  token, and older companions that can't answer keep downloading without a
  session rather than failing.

## [4.86.7] (2026-08-26)

### Changed

- Clicking the Theater Split divider now hides the comments pane while keeping
  a slim reopening rail on the right edge. Clicking it again restores the last
  saved split ratio.

- Pressing and moving the divider more than 4 pixels keeps the resize behavior
  and never triggers the click toggle on release. A closed rail can also be
  dragged left to open comments directly at the chosen width.

- The separator reports its open state, controls relationship, and current
  width to assistive technology. Enter and Space mirror pointer clicks.

- Live streams now use a compact header that keeps the channel and actions on
  clear rows, limits long titles to two lines, and shows the current audience
  with the stream start status. The same card follows the dark and light split
  palettes.

### Fixed

- Resizing a live split now remeasures the header and moves chat to its new
  lower edge. Narrow panes no longer let a wrapped title spill over chat.

- Pinned Like and notification actions now keep readable icons, text, borders,
  and surfaces in both themes. Narrow action rows fit every control instead of
  clipping the last one.

### Tests

- The rendered feature test exercises click-close, click-reopen, open-pane
  resizing, and drag-to-open behavior. The isolated live browser lane performs
  the same pointer sequence and captures both the closed rail and resized pane.

- The standalone Theater Split userscript is now v1.0.17 with matching divider
  and live-header behavior.

- The supplied live-stream page was exercised in Chrome at 1920 by 889 in
  wide and narrow splits. Dark and light captures confirm bounded titles,
  contained actions, zero header overflow, and chat starting below the card.

## [4.86.6] (2026-08-26)

### Changed

- Quick Links now builds its Edit and Settings controls from the shared outline
  icon library. Their labels remain available through each button's accessible
  name without leaking into the icon-only footer.

### Fixed

- Late YouTube dark-theme button and SVG rules can no longer repaint the Quick
  Links footer glyphs black. The controls pin their foreground and outline paint
  while retaining separate dark and light colors.

- Normal watch pages, Theater Split, and the standalone Theater Split userscript
  now remove both native pseudo-elements from the inline Like count. The white
  separator at the count's right edge is gone.

### Tests

- A focused Google Chrome fixture loads the shipped CSS and shared icons beneath
  deliberately hostile late host rules. It captures both controls in dark and
  light mode, checks icon contrast and hidden labels, and rejects any painted
  count pseudo-element.

- The full suite passes 2,800 tests with one environment-only skip, and all 34
  local validation gates pass.

- All 12 browser packages and the userscript were rebuilt as v4.86.6 validation
  artifacts with one-run CRX signing. The standalone Theater Split userscript is
  v1.0.16.

## [4.86.5] (2026-08-26)

### Changed

- Theater Split comment actions now use compact 30 px tonal controls with 6 px
  corners. Like counts sit beside the icon as plain metadata instead of sharing
  a boxed segment.

- The title and channel cards use a tighter vertical rhythm. The complete live
  metadata stack is 206 px in dark and light themes, with Comments beginning
  10 px below it.

- Normal YouTube and native Theater mode now share the same flat Subscribe and
  comment-action treatment as Theater Split.

### Fixed

- YouTube's nested button decoration can no longer draw bright rectangular
  frames around dark-mode Like and Reply controls.

- The native comment sort menu now has explicit dark and light surfaces, ink,
  selected rows, and borders. Its labels remain readable when YouTube changes
  the surrounding page theme.

- Current comment view models no longer draw L-shaped reply connectors through
  Astra's compact reply controls. The live check names the exact connector
  element if YouTube brings it back.

- Owner action counts remain readable in both Theater Split themes. The broad
  opacity rule that faded current YouTube label wrappers has been replaced with
  selectors for the decorative layers only.

### Tests

- The isolated watch verifier now captures default, hover, focus, pressed,
  selected, and disabled comment actions in both themes. It also checks the
  popup contrast, compact metadata budget, owner labels, and reply connectors.

- Exact Google Chrome rendered all 485 settings controls in dark, light, RTL,
  and wide layouts. The full accessibility lane also passed normal rendering,
  200 percent reflow, narrow translated layouts, and forced colors.

- Verification passes 2,798 tests with one expected Windows filesystem skip
  and all 34 repository gates. All 12 browser packages and the userscript were
  rebuilt as v4.86.5 validation artifacts.

## [4.86.4] (2026-08-26)

### Changed

- Theater Split now presents Like and its count as one compact, two-segment
  control. The 32 px icon segment and count segment share the same surface,
  border rhythm, elevation, and interaction state.

- Reply and creator-heart controls now use the same 32 px geometry. Dedicated
  dark and light tokens keep their borders restrained even when another Astra
  stylesheet loads later.

### Fixed

- Current YouTube action wrappers can no longer retain their native 44 px
  sizing around smaller inner buttons. Theater Split constrains both the direct
  toolbar hosts and the first native wrapper layer.

- The standalone userscript CSS compactor now preserves descendant combinators
  before functional pseudo-classes. Selectors such as `.toolbar :is(button)` no
  longer collapse into a different selector during packaging.

### Tests

- The isolated YouTube run now measures the outer hosts as well as the inner
  buttons. It rejects wrapper inflation, a detached Like count, mismatched
  segment alignment, incorrect surfaces, and missing interaction feedback.

- The live run pins its watch fixture to a long-lived public video with an
  active comment surface. A newly uploaded zero-comment search result can no
  longer make the toolbar check fail before it reaches Astra's controls.

- In the live dark and light captures, Like is 32 by 32 px, the count is 32 px
  tall with a zero-pixel seam, and Reply is 56.75 by 32 px. Hover and selected
  states update both Like segments together.

## [4.86.3] (2026-08-26)

### Changed

- Theater Split now presents watch metadata in a title-first hierarchy. The
  home control, title actions, and upload details share one compact row below
  the heading instead of occupying separate vertical bands.

- Channel identity and subscription details stay together on the first owner
  row. The channel actions sit directly beneath them in one full-width band,
  including narrow right panes where Download previously wrapped by itself.

- Tighter card padding, metadata dividers, and Comments spacing remove the
  large empty areas without shrinking controls below their accessible target
  size.

### Tests

- The isolated live YouTube check now measures the Theater Split metadata
  hierarchy in dark and light themes. It rejects incorrect ordering, wrapped
  utility rows, excess card height, trailing whitespace, and horizontal
  overflow.

- On the current live fixture, the complete metadata stack measures 244 px,
  compared with roughly 433 px in the reported layout. The owner card is 106 px
  tall, its action gap is 8 px, and Comments begins 10 px after metadata.

- Verification passes 2,797 tests with one expected Windows filesystem skip,
  all 34 repository gates, and the final isolated Edge run with 29 ad requests
  blocked. The live run preserves normal YouTube and native Theater mode while
  recapturing the Theater Split metadata in both themes.

## [4.86.2] (2026-08-26)

### Changed

- Theater Split comment actions now use a compact premium control system. Like,
  creator-heart, and Reply controls share 34 px geometry, 8 px corners, balanced
  spacing, restrained depth, and stable number alignment.

- Dark and light themes now include distinct hover, keyboard focus, pressed,
  selected, and disabled treatments for the native YouTube comment controls.

### Fixed

- Theater Split controls no longer collapse into transparent raw outlines when
  the shared visual stylesheet arrives late. Local dark and light fallbacks keep
  every surface, border, shadow, and text color valid regardless of load order.

- Comment-row hover feedback now follows the active Theater Split theme instead
  of leaking a hardcoded dark surface into light mode.

### Tests

- The isolated live YouTube check now exercises and captures every comment-action
  state in both themes. It also verifies geometry, color, shadow, focus, count
  alignment, creator-heart treatment, and row-hover behavior.

## [4.86.1] (2026-08-26)

### Fixed

- YouTube comment-sort dropdowns now stay open when the user opens them. Astra
  recognizes YouTube's current marker-free popup state and leaves any visible
  native dropdown alone during delayed comment updates.

- Automatic newest-first sorting supports both YouTube sorter layouts: the
  two-item Top and Newest menu and the three-item Latest, Popular, and Oldest
  menu. Astra verifies the renderer's localized labels before selecting an
  endpoint, counts nested menu items once, and completes its own open-and-select
  transaction without leaving a popup on screen.

- Mutation bursts no longer postpone comment sorting forever. The earliest
  pending sorter run is preserved instead of being reset by every YouTube DOM
  update.

### Tests

- Extension and userscript regression coverage exercises both sorter layouts,
  non-English labels, unrelated same-size menus, marker-free visible popups,
  nested option markup, and mutation timer bursts.

- The isolated live YouTube check opens the native comment sorter, enables the
  Astra feature while it is open, forces a comment mutation, waits beyond both
  sorter delays, and captures the menu still visible.

## [4.86.0] (2026-08-26)

### Added

- The settings smoke now opens and captures every visual control in both dark
  and light themes. Sixty controls produce 120 named screenshots, with a
  coverage gate that rejects missing or duplicate cards.

- The related-video rail has a bounded semantic fallback for sponsored cards
  that escape YouTube's known ad renderers. It requires an exact localized
  Sponsored label plus link, domain, or renderer evidence, and it refuses to
  hide an ordinary recommendation or the whole rail.

- Subtitle styling now exposes font size, font family, foreground and
  background colors, background opacity, bottom offset, and text shadow. The
  controls are available in both the extension and userscript.

### Changed

- Custom CSS, title case, and selection color now use a clear parent switch
  with a dependent editor. Theme controls no longer disappear into obsolete
  Appearance or Theming sections, and Element Zapper stays inside Content.

- All twenty new control labels and descriptions have native translations in
  the ten supported non-English catalogs.

### Fixed

- Selector drift and service health changes are now quiet on YouTube. They
  remain recorded in the health panels and diagnostic exports, but no longer
  create unsolicited overlays during playback.

- Theater Split's disabled actions remain readable in YouTube's light theme.
  Full-screen scrims no longer use expensive backdrop blur, and oversized
  radii on chat, SponsorBlock, Video Hider, Comment Search, and Transcript Q&A
  now follow Astra's compact surface system.

- Feature crash accounting now remains available after runtime modules are
  peeled from the monolith, preventing a settings toggle from throwing a
  reference error.

- The live settings capture waits for animated panes to finish instead of
  recording a dim intermediate frame.

- Firefox's live watch-route proof now activates the visible result title with
  a trusted browser pointer action. YouTube can ignore a script-generated
  click even when the link is valid, which made the release smoke time out on
  the search page. The same lane now waits for the home runtime to settle again
  after its blocked-request probe, instead of sampling during a YouTube repaint.
  Probe insertion also retries a transient Firefox BiDi document handoff rather
  than dereferencing an empty result. Trusted pointer input now retries after a
  target handoff, refuses covered coordinates, and follows a new top-level watch
  context if YouTube opens the result there. If Firefox accepts the pointer
  action without activating the link, the smoke tries a trusted Enter action on
  the same visible title before failing.

### Tests

- The full suite passes 2,782 tests with one expected Windows filesystem skip.
  All 34 repository checks pass, including localization, dependency, startup,
  userscript parity, Firefox packaging, and generated-file drift gates.

- Rendered verification covers 67 accessibility states, 870 focus visits,
  compact translated layouts, forced colors, all 120 visual-setting captures,
  and live YouTube in normal, native Theater, and Theater Split layouts. The
  live lane also rejects any automatic selector or service-health overlay.

## [4.85.2] (2026-08-25)

### Changed

- Settings, Transcript, Transcript Q&A, downloads, service notices, the side
  panel, Comment Search, and Video Hider now use one dark and light visual
  system. Headings have a clearer order, statuses sit in bounded surfaces, and
  related controls keep the same spacing and interaction treatment.

- The normal watch page, YouTube's Theater mode, and Theater Split now share
  the same metadata and action-control treatment. The player stays black while
  the surrounding page follows Astra's selected light or dark theme.

- Compact layouts now reserve enough height for translated and pseudo-localized
  labels. The settings overlay, side panel, sidebar, and Comment Search remain
  readable at 320 pixels instead of letting headings, summaries, and controls
  overlap.

### Fixed

- Theater Split's metadata icons and action controls stay visible on the light
  theme. Their resolved color and opacity are now checked in the live watch-page
  smoke test.

- The userscript's light download banner no longer keeps its dark surface, and
  Video Hider now shows a clear tab strip and a bounded empty state after its
  panel transition finishes.

- Transcript errors, Q&A citations, disabled actions, download paths, and local
  service failures now keep readable hierarchy without clipped copy or raw
  browser-default presentation.

### Tests

- Browser checks now measure compact-layout typography, userscript theme-token
  parity, Video Hider legibility, the light download banner, and Theater Split
  icon visibility. The screenshots are captured only after animated panels have
  settled.

## [4.85.1] (2026-08-25)

### Security

- Your YouTube sign-in cookies are no longer handed to whatever program happens
  to be listening on the downloader's port. The extension already required proof
  that Astra Downloader was installed, but nothing tied that to the thing it was
  actually talking to, so another local program that grabbed the port first
  would have received them. The downloader now has to answer a one-time question
  only it can answer before any cookie is read. Anything that can't is refused,
  and downloads without a signed-in session keep working as before.

### Added

- A visible YouTube ad-block warning now gets a plain playback check instead of
  disappearing into the diagnostic log. Astra ignores hidden template copies,
  waits for repeat playback samples, and reports the selector plus advancing,
  stalled, blocked, or unknown state in the page and feature health panel. If
  the evidence is uncertain, it stays unknown. The recovery button can pause
  Astra's own static ad rules for 15 minutes. It shows the restoration time,
  never dismisses YouTube's dialog, and a browser alarm restores the rules even
  if the page or background worker closes. Detection never changes policy.

- Selector canaries now scan past hidden rollout copies, honor computed
  visibility, and use the same route, dependency, artifact, and remote-disable
  checks as feature startup. The live-chat pack no longer advertises a canary
  that its dedicated bundle cannot run. Theater Split also restores the exact
  inline values and priorities that YouTube owned on comments and chat
  surfaces. Render contracts now prove the inventoried test reaches its live
  runtime through the helper chain it actually calls.

- DeArrow can now be switched on or off separately for the watch page, related
  videos, Home, Search, Subscriptions and playlists. All six stay on after an
  upgrade, preserving the old behaviour. An excluded feed no longer attaches
  DeArrow's page observer or makes branding requests, and channel overrides
  still take precedence when that feed is enabled.

- The popup now shows what the saved transcripts are costing you, under the
  storage numbers. That store lives with YouTube's own data rather than the
  extension's, so the figures above it could never see it, and a store with
  damaged entries in it looked exactly like a large one. If any entries are
  unreadable it says how many and offers to save the rest to a file and start
  over, and nothing is deleted unless that file actually gets written.

### Changed

- The browser capability matrix now records a code-cost decision for
  `runtime.getContexts`, the native `browser` namespace, media-state selectors,
  `documentId`, content-script constructed stylesheets, and Firefox sandbox
  pages. The existing `browser` and `documentId` probes stay in place. The
  other four remain on their single Chrome 120 and Firefox 142 fallback paths
  because adding them would not remove the old lifecycle code.

- Selector diagnostics now record the active YouTube client build. After each
  route settles, one bounded canary checks the current critical page surfaces
  and groups failures by affected feature. Hidden trees from the previous route
  are ignored, and the single warning opens the full selector diagnostics.

- YouTube's own Theater button now has the same dark and light watch-page
  treatment as the normal page and Theater Split. Full-bleed player containers
  keep a black video canvas while metadata, comments, and current related-card
  layouts follow the page theme. The isolated live check now toggles all three
  modes repeatedly and measures scrolling, readable surfaces, player overlap,
  and cleanup after each transition.

- UI tests now build the controls they inspect instead of searching the source
  for code that looks right. The connected fixtures cover 44 UI builders and
  fail when a renderer uses the wrong parent, stacks children, loses state, or
  leaves owned nodes behind. The inventory is executable, so a source-only
  replacement cannot quietly remove that coverage later.

### Fixed

- The Firefox 142 cookie-handoff fallback now includes the watch query string
  in its short-lived document binding. Two different videos at `/watch` can no
  longer look like the same document when the browser does not supply
  `documentId`.

- The popup's storage cards no longer create a hidden horizontal scroll lane
  when the Bookmarks label sits in the compact five-column row.

- Leaving Theater Split restores the inline player sizes that YouTube owned
  before Astra changed them. Its fixed-width video and inner-container styles
  no longer leak into normal or native Theater mode.

- The quick-link helper under the player stays readable when YouTube is light.
  The player keeps its own dark surface in that mode, but a broad light-theme
  rule was giving its popup text a color intended for white panels.

- "Copying isn't available" now tells you to select the text and copy it
  yourself, rather than to check the browser console. Two more messages that had
  been fixed in English were still showing the old wording in every other
  language, including one that named an internal function nobody outside the
  project can call.

- Typing a dollar sign into the settings search no longer garbles the "no
  results" message, and the same fix covers channel names in the subscriptions
  panel.

- The AI Summary panel and the queue panel give focus back when they close, on
  every route out of them rather than just the close button. Clearing the queue,
  or navigating to another video with the summary open, used to drop you at the
  top of the page. Neither panel traps the Tab key any more either: they sit
  beside the video rather than over it, so trapping meant a keyboard user who
  opened one couldn't get back to the player.

- Counts read properly instead of saying "3 video(s)". Eight messages used that
  shorthand, which isn't a plural in English and can't become one in any other
  language; each is now written both ways and the right one is picked. The
  feature bisect also stopped claiming it can narrow down 291 features when
  there are far more than that, twelve feature names picked up the capitalization
  the other 420 use, and the storage total is called the same thing in the popup
  and the side panel instead of "Storage" in one and "Size" in the other.

- Searching your saved transcripts finds text in long ones again. Only the
  first several thousand distinct words of a transcript go into the search
  index, so a phrase that appeared only near the end of a very long video came
  back with no results and no explanation. Those transcripts are now read in
  full when the index has nothing, and results found that way are marked. The
  transcript store also measures itself honestly: it was ignoring the search
  index when deciding how much disk it was using, which meant it cleaned up
  later than it was supposed to.

- Three things that needed a mouse don't any more. The Element Zapper's picker
  can be aimed with the arrow keys and confirmed with Enter, so choosing what to
  hide no longer depends on hovering it. The settings sidebar has move-up and
  move-down buttons, which means the category order is something everyone can
  change rather than only people who can drag. And the floating chat's move
  handle finally does something when you press it: arrow keys nudge the panel,
  Shift moves it further.

- Four overlays can be used from the keyboard. The playback speed popup, the
  Astra right-click menu, the AI Summary panel and the persistent queue all
  announced themselves as menus or dialogs and then behaved like neither: none
  of them took focus when they opened, the menus ignored the arrow keys, the
  right-click menu had no Escape at all, and closing any of them left you back
  at the top of the page. They now take focus on open, move through their items
  with the arrow keys, close on Escape and hand focus back to whatever you used
  to open them. The queue panel's label is translated instead of English-only,
  and the right-click menu has a name. Its description also stopped claiming it
  never replaces YouTube's own menu, which on the player and on feed cards is
  exactly what it does.

- Fourteen more light-theme surfaces are readable: the subscription banner's
  stat rows and buttons, the context menu heading, the download history panel's
  empty state and buttons, the speed presets title and status, and the
  downloader banner's title and buttons. Most were white text on a white panel,
  so they were not dim, they were invisible. The contrast probe used to check a
  list somebody typed out by hand, which is why two earlier passes fixed one
  child of a panel and left its neighbours broken. It now finds them itself.

- The userscript build no longer risks deleting real content from the code it
  ships. The comment stripper misread two ordinary JavaScript constructs and
  could remove a line from inside a string, which would have changed what the
  script does with no sign that anything was wrong. It reads them correctly now,
  and it refuses outright to touch any line that looks like it might hold data.
  Element Zapper rule labels also stopped mangling selectors containing a dollar
  sign.

- Turning browser sync off wipes your account again. A change made in the second
  after you switched it off could swallow the shutdown, so your settings and
  blocklists stayed on your Google account after you had asked for them to be
  removed. Withdrawing consent now takes effect immediately and cancels anything
  queued behind it. Two related repairs: a failed push can no longer delete a
  payload another device wrote, and when a push has to reset a setting that was
  too long or the wrong shape, the sync status now names it instead of quietly
  sharing the default.

- A download that fails after asking you to sign in is announced properly. Both
  states shared a heading, so once the sign-in warning had been read out, the
  actual failure never was, and the screen reader was still saying "Waiting"
  while the Repair button sat on screen. The opening line of a download was
  being missed for a different reason and now gets read too.

- Turning off Anti-Translate Thumbnails now actually stops its network lookups.
  They had no way to be cancelled and no time limit, so switching the feature
  off left requests running to the end, and a request that hung ran forever.
  Each lookup can be cancelled now and gives up after eight seconds, and a
  cancelled one is no longer remembered as a failure, which used to stop that
  thumbnail being restored for the rest of the page visit. The userscript build
  had the same problem and got the same fix.

- Two error messages stopped telling you to do things you can't do. Copying a
  selector-health report used to fail with "Open DevTools and call
  window.__ytkitDiagnostics.download()", which is not an instruction for anyone
  who isn't working on the extension. It now points at the Save button that's
  already on screen. And re-enabling downloader prompts said "Open
  chrome://extensions", which is wrong in Firefox, so it names your browser's
  extensions page instead. Both are translated in all ten languages now, along
  with a related message that had never been translated at all.

- The popup's five storage cards start at zero instead of five dashes, and when
  extension storage really isn't there they say "Unavailable" next to the
  message explaining what to do about it. Before, the empty state and the broken
  state looked identical.

- Light theme is readable again in the speed popup, the transcript batch panel
  and the quick-link menu. The recent relight repainted their text for a white
  panel that those three never actually got, so the text went dark on a dark
  ground. The quick-link menu had no light rules of its own at all, and its
  items sat at 1.13:1. The same pass picked up five more places that had been
  wrong all along: context menu items, the empty bookmarks message, the search
  hint, the subscriptions banner button and the downloader banner status.

- Backing up your settings works even when one of them is out of bounds. A long
  keyword list or a profile name with a space in it used to make the export fail
  outright, which is the worst possible moment to lose the ability to take a
  backup. The offending setting is reset to its default and named in the export
  summary instead, and importing a file still refuses bad values. Profile names
  with spaces, punctuation and non-Latin characters are accepted now, and
  clearing a language preference is allowed. Settings text boxes stop you at the
  limit rather than letting you type past it, and when a value is refused the
  message says whether it was too long or the wrong shape instead of always
  saying "invalid type".

- Browser sync no longer leaves your account holding a payload no device can
  read. A push writes the settings in pieces and the index for those pieces
  last, and if that final write was the one that failed, every other device
  reported the sync data as corrupt until something managed a clean push. A
  failed push now puts the account back the way the other devices already read
  it. Local changes are also collapsed into one push instead of one per change,
  so hiding a run of videos no longer runs into the browser's write limit.

- The download progress panel no longer reads itself aloud every 750 ms. The
  whole panel was a live region while the poll rewrote percent, speed and ETA on
  every tick, so a five-minute download queued hundreds of full-panel
  announcements and nothing else could be heard over it. One off-screen status
  line now speaks, only when the download actually changes state, and a stalled
  or blocked download interrupts instead of waiting its turn.

- Element Zapper's rule rows say which rule they belong to. The toggle and the
  Remove button sat in a plain row beside the selector text with nothing tying
  them to it, so a screen reader announced "checkbox, not checked" and "Remove"
  with no way to tell which of your rules was meant.

- The userscript core library has room to grow again. It was against Greasy
  Fork's 2 MiB limit, close enough that adding one theme lane pushed it over and
  the only way back under was deleting code comments. Whole-line comments are
  stripped from the bundled copy now, which recovered about 193 KB. The source
  keeps every comment, and any module that would not re-parse after stripping
  keeps its own.

- Free-form text settings are checked for shape and length when a backup is
  imported. Numbers were clamped and dropdowns coerced, but a string setting
  accepted whatever the file carried, which is how a catastrophic regex reached
  the Video Hider keyword filter and an arbitrary origin reached the "Open
  externally" link. Both were fixed where they were used; the check now lives at
  the boundary, so a backup that violates a setting's format or size is refused
  instead of stored. All 22 free-form settings carry a bound, and the ones that
  hold a URL, a colour, a language tag or a model id also carry a format.

- Three surfaces that were named in the shared design system but never actually
  received it now do: the Astra Downloader install prompt, the reaction sender
  panel, and the quick-link dropdown. All three were listed by a class name they
  do not carry (two exist only as ids, and the dropdown's styling lives on a
  different class), so they silently got none of the shared theming, radius,
  font or focus treatment. The playback-stats HUD stays out on purpose: it is
  drawn over the video on its own dark ground, and a premium panel there would
  put a white box over the picture.

- Injected panels are readable on light YouTube again. The shared surface system
  repaints ~35 surfaces with a token that is white in light theme, but each of
  those surfaces writes its own children against the dark ground it paints
  elsewhere, so in light theme the children sat near-white on white. The Digital
  Wellbeing card, which pauses playback to show a break reminder, measured about
  1.05:1. Fifty-odd descendants across sixteen families are relit from the same
  premium tokens the override paints with.

- Two palette tokens were wrong rather than missing. The light value for subtle
  text measured 4.25:1 on white, just under the AA floor, and warning and danger
  had no light value at all, so an amber pill on a white panel measured 1.76:1.

- The photosensitivity dim no longer has an opaque panel painted over it. It is
  a scrim across the player, drawn with position: absolute, and the surface
  system was forcing a solid background onto it: in dark theme that hid the
  video entirely, in light theme it covered it in white. The scrim check only
  looked for position: fixed, so it never saw this one.

### Changed

- New release gate: `npm run smoke:light-surfaces` renders these surfaces in
  Chromium and reads computed foreground against composited background in both
  themes. The source-level light-theme gate cannot resolve a cascade, which is
  why it stayed green while the card was unreadable; it now also models the
  !important override that removes a surface's ground.

## [4.85.0] (2026-08-25)

### Fixed

- Raw exception text no longer reaches four user-facing surfaces. The settings
  feature-card health badge put the registry's `lastError` in its tooltip and
  used it as the entire aria-label, so a screen reader announced an untranslated
  exception and never announced the badge's own visible label. The external API
  health pill showed the same raw text, and the popup's selector-asset row
  appended it to the status line. All four route through the shared failure copy
  now, and the external API error classes map onto causes explicitly instead of
  falling through prose matching, where `server-error` resolved to "unknown".

- Opening the AI Q&A modal, the local AI modal, the watch-history overlay, the
  subscription group dialog or the page quick-controls overlay no longer paints
  the whole viewport opaque. All five are backdrops, not panels, and they sat in
  the rule list that forces a solid background, a border and a 12px radius, in
  both themes. Seven more surfaces were painted white in light theme while
  keeping a dark `color-scheme`, so they rendered dark scrollbars and dark
  native form controls on white.

- The transcript viewer is readable by screen readers again. Each cue was a
  button whose aria-label replaced its contents, so the whole transcript
  announced as "Jump to 0:05, Jump to 0:12" with none of the words in it.

- Popup errors interrupt the screen reader as intended. The politeness was
  raised after the text was written, so every error announced politely and the
  upgrade landed on the following message instead.

- The settings search count announces when filtering happens. It had no live
  region at all, so typing filtered the list in silence.

- Blocklists no longer lose their newest entries. Every one of these lists is
  appended to and trimmed from the front by its writer, but eight truncations
  elsewhere kept the front and discarded the tail: both runtime sanitizers, so
  blocking a channel on a full list dropped the channel just blocked; the
  export sanitizers; the sync upload payload; the sync Undo snapshot, which
  meant undoing a sync restored the oldest entries and permanently lost
  everything hidden since; and the quota trim loop, which shrinks the largest
  list by ten percent per pass and runs on every sync once the payload passes
  92 KB, which the caps alone do. On an account over 2500 hidden videos the
  loss also propagated: every device replaced its list with the oldest 2500.

- A failed settings import no longer destroys the previous import's undo point.

- `formatDuration` pads minutes once an hours field is present. Chrome 120 to
  128 takes the fallback path, where an hour-long video read "1:2:03".

- Transcript timestamps parse under Arabic-Indic, Devanagari, Thai and fullwidth
  numerals; every cue used to land at 00:00 in those sessions. A stamp with one
  unreadable component no longer has its hours silently read as minutes.

- Six teardown leaks closed: hidden-card placeholders are held weakly instead of
  pinning every discarded feed card, Video Hider's filter-list refresh stops
  re-arming itself after the feature is switched off, a thumbnail lookup landing
  after teardown no longer throws an uncaught rejection, each feature's settings
  reinit is debounced separately, and sync suppression marks expire.

- Anti-Translate no longer downloads an on-device language model. It created one
  from a broad mutation rule, leaking a session per concurrent call and never
  releasing it, to serve a comparison function that had no callers anywhere.
  The feature does its actual work by comparing strings; the whole apparatus is
  gone.

- Dismissing a Digital Wellbeing break reminder returns focus to whatever opened
  it, instead of dropping it on the page body.

### Security

- Every filter regex goes through one ReDoS guard. Three separate copies existed,
  each a subset of the real one: Video Hider, the comment filter, and a third
  inlined in the installed userscript. All three let the polynomial shapes
  through. `.*.*.*.*.*.*z` measured 851 ms per test on an ordinary title, run
  once per feed card against the title and again against the channel name. The
  pattern reaches those keys through a settings backup or browser sync, neither
  of which needs a host permission. The guard now lives in one module shipped to
  every surface, and a check fails the build if a fourth copy appears anywhere.

- The alternative frontend instance is parsed and required to be https before it
  reaches a link. It was the only user-configurable URL setting with no
  validator, so a restored backup could repoint the "Open externally" button at
  any host. The control now names the host it will open.

### Changed

- English copy no longer uses em or en dashes, and two wrong-key reuses that
  put a feature description where an explanation belonged are fixed. A gate
  keeps both from coming back.

- Subscription Groups now has one runtime owner in
  `features/subscription-groups/index.js`. The monolith keeps a descriptor-only
  stub, the userscript bundle mirrors the canonical module, and UI, theme, and
  accessibility checks inspect the code that runs. Translated sort labels from
  the retired fallback were preserved during the reconciliation.

- Three alternating captured-page measurements against the pre-peel commit
  found no startup regression. Median parse and initialization improved from
  188.9 ms to 164.3 ms on watch pages and from 172.0 ms to 152.3 ms on feeds.
  Median first feature paint improved from 130.7 ms to 107.7 ms on watch pages
  and from 127.2 ms to 118.8 ms on feeds.

- Transcript Q&A now selects bounded cue chunks from the full transcript and
  displays only claims backed by validated, seekable timestamps. Exact
  video, language, provider, model, and prompt provenance controls saved
  history. Users can keep questions on-device or explicitly select their
  configured provider, with localized keyboard and status behavior throughout.

- Release tags no longer make the shipped-identity baseline stale when no
  setting key or feature ID changed. Tagged history and the current release
  candidate are still scanned, while the persisted contract contains only the
  identities that must keep resolving.

- Chrome and Firefox reviewer documents now list the exact web-accessible
  resources from all six staged profile targets. The generated inventory
  explains the packaged runtime module graph, Chromium dynamic resource URLs,
  and Firefox's randomized extension origin. A release gate rejects manifest
  or reviewer-copy drift.

### Fixed

- Subscription Groups CSV export now routes formula-leading cells through the
  shared spreadsheet-safe writer. The canonical module had retained the older
  quote-only fallback even though the retired monolith copy already neutralized
  formulas.

- Shipped-identity history now reads both legacy root userscripts and later
  schema-based releases. Settings retired before the schema existed remain
  recognized, while tags with no identity changes keep the baseline stable.

- Transcript Q&A no longer stops indexing after 5,000 cues or 500,000 source
  characters. Conversation keys preserve every provenance field without a
  short hash, case folding, or silent defaults.

- A previously granted provider host no longer bypasses the active privacy
  profile. Configured-provider questions fail closed when the current build or
  profile does not permit that endpoint.

- Busy Transcript Q&A controls stay in the modal focus order while duplicate
  requests remain blocked. The browser smoke now proves Tab containment,
  Escape close, and launcher focus restoration during a live busy transition.

- Reviewer-copy drift checks now reject false Chromium dynamic-resource and
  Firefox stable-origin claims, including nearby prose that contradicts the
  generated inventory.

## [4.84.3] (2026-08-22)

### Changed

- The normal watch page now uses one semantic dark and light theme across the
  masthead, search, metadata, actions, description, and comments. Hover,
  focus, active, disabled, and responsive states use the same tokens.

- Theater Split now follows the watch-page theme in dark and light mode. Its
  title bar, owner card, action strip, comments, divider, close control, and
  collapsed state no longer expose native black or white blocks.

- The toolbar popup and diagnostics dashboard now make the primary action and
  overview unmistakable while secondary cards stay quiet. Disabled controls
  remain readable, and dashboard labels use plain language.

- Browser proof now captures normal and split watch layouts in both themes and
  checks their resolved colors. Startup timing uses a Chrome 151 reference
  after a paired detached-commit comparison showed that this pass improved
  startup rather than regressing it.

- Capability and Watch Later fixtures are deterministic under the parallel
  test runner. Startup baseline refreshes now preserve history, machine notes,
  and the steady-state budget.

- Firefox browser proof now activates a visible search-result title instead of
  pointer hit-testing through a player overlay. The regression fixture proves
  that the selected link owns the watch route before the SPA assertion runs.

- Peeled the Video Hider runtime out of the always-parsed `ytkit.js` fallback.
  The extension now keeps a 469-byte descriptor stub while the preloaded
  `features/video-hider/index.js` module owns filter lists, feed guards, and
  direct-watch behavior. The removal cuts 128,204 bytes from the monolith,
  including the obsolete inline filter-list helpers. Version 4.84.2 carries
  rebuilt Chrome and Firefox packages plus the userscript artifact.

- Peeled the Astra Player Dock runtime out of the always-parsed `ytkit.js`
  fallback. The extension now keeps a small descriptor stub while the
  preloaded `features/player-dock/index.js` module owns the behavior. The
  change removes 31,242 bytes from the monolith and moves the extension and
  userscript-core assertions to the source that actually runs. Version 4.84.1
  carries the rebuilt Chrome and Firefox packages plus the userscript artifact.

- Completed the secondary-surface and packaging audit. Real browser evidence now
  covers extension side surfaces, Firefox zero-ad routes, both pinned userscript
  managers, live Chromium zero-ad fallback, optional-host discovery, live chat,
  and settings rendering. Static and contract checks cover specialist scripts,
  companion permissions and cookie handoff, while the staging test keeps
  repository-only `archive/` and `mhtml/` trees out of shipped packages. The
  companion limitation remains explicit because no healthy local `/health`
  service was available for a cookie-bearing live handoff.

- The live zero-ad Chromium smoke now skips a candidate that lacks the MV3
  declarativeNetRequest API and continues to the next installed browser. The
  default run therefore reaches Edge when local Chrome policy or API support
  prevents the first candidate from loading the contract.

- The pinned Firefox userscript-manager smoke now passes with both
  Violentmonkey 2.47.0 and Tampermonkey 5.5.0. Installation navigation no
  longer waits on an intercepted userscript document, while the follow-up
  fixture still proves shell collapse and parser-request evidence.

- Firefox live zero-ad smoke now records home, search, SPA-player, blocked
  probe, and collapsed ad-shell evidence. WebDriver sessions close before
  profile cleanup, and Chromium optional-host cleanup targets only the exact
  disposable profile path instead of broad browser termination.

- The light-theme ratchet now requires opaque grounds for direct exemptions,
  and detached host or panel class names no longer pass without a real lane.
  All compact page chips and command-deck controls have explicit light values.
  The userscript like-rate feature now renders the same value and label pair,
  and its generated lane is checked for parity. Rendered settings coverage now
  runs the page and host context checks in both desktop and mobile light states.

- The YouTube light-theme check now follows rendered shell context instead of
  treating every near-white selector as page text. Opaque overlays, the
  command-deck palette, and always-dark player chrome are covered by explicit
  context evidence. The like-rate badge now has a readable light lane, and a
  Chromium fixture checks its resolved contrast alongside settings, player,
  and quick-link surfaces. The ratchet is clear at 179 covered and zero legacy
  accepted surfaces.

- The popup and side panel no longer paint colours the palette does not own.
  Eighty-five hex literals in popup.css and twenty-two in sidepanel.css sat
  outside the token block, so a theme change quietly missed them. They are now
  a tint scale in surface-system.css, and every value a reader sees is the one
  it was before: the rungs took the colour the majority of sites already used,
  and the handful that moved shifted by less than a percent. Four stale
  fallback colours were also corrected to match the tokens they stand in for.

- Astra Downloader failures show the recovery copy for the code instead of the
  companion's own error line. That line was raw server text, English whatever
  locale you run, and it replaced the mapped copy rather than adding to it. The
  format probe, playlist preview, Deno provisioning and the Cobalt fallback now
  name a cause and a next action too, and the native-messaging token error goes
  to the log rather than onto the end of a toast.

- In-page failures now name a cause instead of pasting the exception. Thirteen
  surfaces in the settings panel, the AI summary, transcript translation and
  Q&A, subscription groups, the Reddit panel, subtitle download and the
  screenshot button used to append the thrown text. They now use the same
  fourteen localized causes the popup got, and the import parsers stamp a
  structural code so classification reads that instead of guessing from English
  prose. The OPML importer keeps its own label so you still know which import
  path failed.

- Popup failures now say what went wrong in your language and what to try next.
  Twenty-four surfaces used to paste the raw exception text or an HTTP status
  onto the end of their own label. That half was always English whatever locale
  you ran, it told you nothing you could act on, and on the AI credential paths
  a provider's response body could land on screen. Each one now maps the
  failure onto one of fourteen causes, each translated into all eleven locales
  and each naming a next action. The raw text still goes to the console
  diagnostic channel, where it belongs. The JSON entry editor keeps the
  parser's offset, since that is the one place where the position is the next
  action, but it renders through a localized template instead of the engine's
  English prose.

### Added

- Settings now keeps every Shorts control in one localized section. The ninth
  entry shows today's watch-time ledger as read-only status. Popup search and
  the generated reference use the same index, while daily limits still point
  back to Digital Wellbeing when its master control is off.

- Subscription Groups now points new users to + Group when nothing has been
  made yet. Watch Later Workbench and Video Notes also replace blank space with
  a labelled prompt that says what to do next.

- The accessibility smoke now loads the real popup and side panel from their
  temporary extension origin. It checks the browser-assigned extension ID,
  page script startup, extension storage, origin fetches, keyboard travel,
  200% zoom, and forced colors. Fixture pages remain for deterministic locale,
  permission, and recovery states.

- A live Chromium check now opens a current YouTube live-chat frame and proves
  Astra's dedicated frame runtime attached. Release browser checks run it with
  the existing zero-ad, Firefox, and userscript-manager lanes.

### Changed

- The injected light-theme gate now measures text against YouTube's white
  background instead of matching a hex prefix. Its near-invisible floor is
  below 2.00:1, separate from the 4.50:1 WCAG audit. Re-deriving the ratchet
  removed 16 false positives, added five pale neutral or translucent surfaces
  the regex missed, and recorded one newly covered surface. The corrected
  baseline has 45 accepted surfaces and 139 covered surfaces.

- Comment Search now resolves all 22 labels and state messages through the 11
  bundled locale catalogues. This pass reduced grandfathered interface copy
  from 936 literals to 913, including a 20-literal reduction at strict sinks.

- The build now requires Node 24. Node 22 went into maintenance in October 2025
  and receives critical fixes only, and Node 24 is what Mozilla's add-on
  reviewers build in. `ws` moves to 8.21.3.

- Every dependency pin now records which advisory it answers and when someone
  last looked at it, and a check fails if that record stops matching the pins.
  `package.json` cannot carry comments, and a pin that looks current is not
  evidence that it is.

- Deleting a subscription group no longer opens a browser confirmation box. It
  deletes right away and offers an undo for eight seconds, which restores the
  group with every channel and any subgroups that were nested under it. It was
  the last place in Astra Deck still asking a native confirm, and the only
  destructive action you could not take back once you had answered it.

### Fixed

- Manual language selection now reaches the injected YouTube interface after
  extension storage finishes loading. Comment Search also owns its component
  styles, so it remains usable without Chat Style Comments and has dedicated
  dark, light, Theater Split, narrow-window, and forced-color states. Expanded
  translated copy gets enough line spacing at 320 pixels to stay readable.

- The inline settings fallback now keeps the same Shorts grouping and Digital
  Wellbeing dependency link as the primary feature module. The read-only
  watch-time card also updates while Settings remains open.

- Chromium smoke runs now close through the debugging connection and terminate
  the Windows child tree before its parent PID disappears. Cleanup retries are
  bounded, guarded against broad paths, and fatal if a disposable directory is
  still present. A process that survives the bounded shutdown now fails the
  run too. Windows shutdown also checks the real PID, which avoids a false
  failure when Node reports a terminated child late. The live-chat lane uses
  the same shutdown path.

- Release browser checks now include the real popup and side-panel origin lane.
  Any uncaught page exception fails that lane even if a loading flag reaches its
  ready state.

- The live-chat smoke now sends YouTube's live-only search filter with one URL
  encoding pass and reports the loaded page state when external access fails.

- The first-run profile and preset choices now collapse to one column at 200%
  zoom. The real popup check found the old two-column layout spilling outside
  its card by 8 pixels, a state the pre-seeded fixture never displayed.

## [4.84.0] (2026-08-21)

### Added

- Known-Breakage Notices. When YouTube changes something and a feature stops
  working, the only fix used to be a new release, which means waiting on store
  review while the feature keeps not working in front of you. Astra Deck now
  reads a short list from its own repository, at most once every six hours, and
  pauses the features that list names for the versions they are broken in. The
  card in Settings says so and links the issue.

  The list can pause a feature and nothing else. It cannot switch anything on,
  cannot change or read a setting, carries no code and no links, and cannot
  name anything the extension does not already ship. Your own toggle is left
  exactly as you set it, so a fix simply restores the feature. It is on by
  default and lives in Settings under Advanced; turn it off and no request is
  made at all.

- Every release will carry a signature over its checksum file, and the README
  shows the two commands to check it. Astra Deck is built on one machine with
  no CI, so the files and the list of hashes come from the same place; anyone
  who could tamper with one could tamper with the other. A signature is what
  makes that list say who produced it. The signing key itself is not published
  yet, so today's releases are still unsigned and the release check says so out
  loud rather than passing quietly.

### Fixed

- Chrome now says "unsupported" instead of installing and then behaving oddly.
  The docs have said Chrome 120 or newer since forever, but the extension
  itself declared no minimum, so an older Chrome installed happily and then hit
  APIs that were not there. The manifest declares it, and a build check fails
  if the manifest and the compatibility docs ever disagree.

### Added

- A "Copy feature list" button in the popup, next to the changed-settings copy.
  It puts the names of every setting you have moved off its default on your
  clipboard, along with your Astra Deck and browser versions. Names only, never
  values, so a filter-list address, a channel you hid, a note, or an API key
  cannot ride along. Nothing is sent anywhere; you decide whether to paste it.
  It exists because the project collects no telemetry and still needs some way
  to learn which of 291 features people actually use.

- A bisect wizard in the popup, for when something breaks and you have no idea
  which feature did it. It switches your features off and back on in halves,
  asks after each reload whether the problem is still there, and narrows 291 of
  them down to one in about ten rounds. The last round turns only the accused
  back on to confirm it, so a run that cannot actually pin one down says "no
  single feature is responsible" instead of naming whoever was left standing.

  Your settings come back when it finishes, when you stop it, and on their own
  if you close the tab and never return. The result is a copyable block naming
  the feature, both versions, and the kind of page it happened on, and nothing
  else. Nothing is sent anywhere.

### Fixed

- When SponsorBlock or DeArrow goes down, the page now says so. Their failures
  only ever reached the diagnostic log, so an outage or a rate limit looked
  like Astra Deck breaking YouTube. A small dismissible note now names the
  service and says plainly that it is the service and not this extension.

  It waits for a pattern rather than reacting to one bad request, and a service
  answering "nothing for this video" no longer counts as a failure at all,
  which is the normal case for most videos on most of these APIs. Nothing
  blocks playback, there is no retry button, and turning the feature off turns
  the note off with it.

- The bisect wizard could leave a default install switched to the GitHub-Full
  profile, and an abandoned run could drop settings it never named. Both came
  from restoring feature by feature instead of restoring the settings the run
  started with. It now puts the whole thing back exactly, refuses to start at
  all if it cannot save its session, and tells you plainly if a restore fails
  instead of leaving a button that does nothing.

### Changed

- Packages are now byte-for-byte reproducible. `npm run build-for-amo` builds
  the Firefox artifact twice and fails if the two differ, which is what Mozilla
  reviewers do when they rebuild submitted source and compare it against the
  upload. `SOURCE-README.md` tells them how.

- Searching settings from the popup now finds the same things searching from
  the in-page panel does. Typing a page like "watch" or a control type like
  "boolean" used to return nothing. A search that matches nothing says so
  instead of showing an empty list, and every result now says whether you can
  change it right there or whether it lives in the panel on YouTube, with a
  button that opens it.

## [4.83.0] (2026-08-21)

### Added

- A rename of any setting or feature can no longer quietly reset it. Renaming a
  key used to leave the old value stranded in the browser while the code read
  the new name and fell back to the default, with nothing to say it had
  happened. There is now one table mapping old names to current ones, both
  settings loaders consult it before they read anything, and `npm run check`
  fails if a name that shipped in a release stops resolving. Checked against
  every tagged release back to v3.0.1: nothing has actually been renamed yet,
  so the table starts empty and the 26 identities that have left are recorded
  as removals.

### Fixed

- Download buttons now pair Chrome and Edge with Astra Downloader on first
  use. The companion no longer echoes its session token over `/health`, so
  Chromium needed a native-messaging host allowlist entry that nobody wrote
  unless you pasted the extension ID by hand. The extension now introduces
  its ID over loopback, retries native messaging, and sends `X-MDL-Api` on
  companion requests.
- Undo Reset and Undo Import now survive closing the browser. The data they
  restore from was always durable, in extension IndexedDB, but the small
  pointer to it sat in session storage, which the browser wipes on exit. Reset,
  quit, reopen, and there was no way back. The pointer is durable now and the
  undo stays on offer for 7 days, after which it expires and takes its stored
  payload with it rather than leaving it behind.
- The toolbar popup and the in-page runtime agree on which settings are
  retired. `lowPowerProfileBackup` was retired in the runtime in v4.62.0 and
  never removed from the popup's list, so the popup kept writing a key the
  runtime strips on every load.
- Importing a backup writes a copy of your previous data to a file before it
  overwrites anything, and the success message names that file. Undo Import
  still covers a mistake you spot straight away; the file covers everything
  else. If the file cannot be written the import goes ahead and says so.

### Removed

- `.github/codeql.yml` is gone. It was a CodeQL config file, which only does
  anything when a workflow points at it with `config-file:`, and the workflows
  were deleted back in June when builds moved local. So the repo carried a
  security control that had never run once. Static security coverage stays where
  it actually runs, in `npm run check`.

## [4.82.0] (2026-08-20)

### Changed

- The toolbar popup, side panels, Command Deck, transcript tools, downloader,
  AI dialogs, queues, notes, search, live chat, and recovery panels now share
  one flat navy surface system. Corners are tighter, borders are clearer, and
  coral is reserved for the controls that need attention.
- The normal YouTube watch page now carries the same theme without boxing in
  the video metadata. The action row, description, comment composer, and
  comment list follow the Astra palette while keeping YouTube's layout intact.
- Theater Split now opens at 68/32 with an eight-pixel divider, a calmer right
  pane, compact metadata cards, and flat comment rows. The divider is a real
  keyboard-accessible separator and reports its current ratio to assistive
  technology.
- Userscript builds now compact the large static visual-system templates before
  bundling them. This keeps the core record below Greasy Fork's size ceiling
  while preserving the source CSS byte for byte at runtime.

### Fixed

- Double-clicking the Theater Split divider now resets it reliably. The drag
  handler used to consume the click sequence before the reset handler could run.
- The refreshed theme now loads at page startup, so overlays and watch-page
  controls no longer wait for the settings panel to open before receiving their
  shared tokens.

## [4.81.0] (2026-08-20)

### Fixed

- Astra's colour palette only came into existence the first time you opened the
  settings panel. Until then every surface that asked for a palette colour drew
  a hardcoded one instead, so a colour theme you picked never reached eleven of
  them, and opening the settings panel once quietly restyled parts of the page
  around it. The palette now loads with the page.
- The hidden-video note and the hidden-video placeholder had light-theme
  colours written for them that could never apply, so on YouTube's light theme
  their text was close to unreadable against the page. Both follow the theme
  properly now.
- The "Allow once" button on the blocked-video dialog kept a fixed amber hover
  no matter which accent colour you had chosen. It now follows the accent.

## [4.80.0] (2026-08-20)

### Fixed

- The Create button in the subscription-group dialog was drawing white text on
  the orange accent, which is well under the readable minimum. It uses the dark
  text colour the rest of the extension already used on accent backgrounds, and
  a test now checks that pairing against every theme accent that ships.
- The preview tooltip in the settings panel has its shadow back. It asked for a
  shadow value that was never defined anywhere, and a missing value like that
  throws the whole declaration away, so the tooltip had been floating flat
  against the panel behind it.
- Six colours used by the video hider dialog, the element picker, and the
  floating chat were named in the stylesheets but never actually defined, so
  they fell back to whatever hex happened to be written beside them. They are
  real palette entries now, which means changing one changes every place that
  uses it. Nothing looks different today.

## [4.79.0] (2026-08-20)

### Changed

- The toolbar popup and side panel no longer carry sixty colour, radius, and
  focus definitions that never reached the screen. Both pages load the shared
  stylesheet last, so every one of those definitions was overridden before it
  painted, and every one of them held a different value from the one that
  actually shipped: the popup asked for a 12px corner radius and drew 10px, and
  a contrast fix written into a comment had been inert since the day it was
  made. Nothing looks different, which is the point. Editing a colour in those
  files now changes what you see, and a test fails if a duplicate creeps back.

## [4.78.0] (2026-08-20)

### Fixed

- The section headings in the settings panel are translated. All 43 of them,
  from "Playback & quality" to "Feed tools & automation", were showing English
  in every language: they were the one part of the settings tree that had never
  been given a translatable key, so the settings under a heading were in your
  language while the heading above them was not.

## [4.77.0] (2026-08-20)

### Added

- Copy AI Prompt now hands over a transcript someone else can trust. It carries
  the video's chapter list, taken from the original description so an
  auto-translated page cannot put translated headings in your export, and a line
  saying where the text came from and when, so a cached or fallback transcript
  stays labelled once it leaves the panel. The link it includes is the plain
  watch URL: playlist position, the timestamp you were paused at, and any
  tracking parameters from however you arrived no longer travel with it.

- YouTube's AI features now have their own section in settings. Hiding the Ask
  panel, the Gemini buttons, and the AI summary meant finding three switches
  scattered among the merch, hashtag, and info-card toggles. They sit together
  under Watch Page as "AI content" now, so turning the lot off is one visit.

- The estimated dislike count now says how much evidence is behind it. Return
  YouTube Dislike reports the votes it actually recorded alongside the figure it
  extrapolates from them, and those two numbers can be very far apart: one video
  checked while building this showed 6,267,301 estimated dislikes drawn from
  10,831 recorded votes. The tooltip now names the recorded number, and when it
  is small the "est." marker is coloured and underlined so a thin estimate looks
  different from a solid one. Counts cached before this update carry no recorded
  figure and are left unmarked rather than being treated as weak.

### Fixed

- The like-to-view percentage in the userscript no longer reports impossible
  numbers when YouTube shows the view count in short form. It read "1.2M views"
  as 12 views, so a video with fifty thousand likes came out at several hundred
  thousand percent. It now reads short and localized counts the same way the
  extension does.

### Changed

- The security policy now says which versions are actually supported. It named
  a floor of v4.46.x, which had drifted into meaning very little, and it treated
  signed CRX and XPI packages as the normal case when releases ship ZIPs and an
  unsigned XPI. Both now describe what really ships.
- `HARDENING.md` is marked as the closed archive it became. It stopped being
  updated at v4.46.0, thirty releases ago, and its "still open" lists were
  reporting work that has since shipped, been reconsidered, or moved out with
  the downloader companion. The header now points at the files that are current.

- The like rate's wording (excellent, strong, steady, quiet) is now recorded in
  the code as a dated calibration. On 2026-08-24 YouTube starts counting a view
  from the first frame, with no minimum watch time, so view numbers go up and
  like rates come down across the board. Until those bands are worked out again
  from real numbers they will grade more strictly than they used to, and the
  badge still shows the like and view counts it divided so you can read past the
  label.

  Your low-view and low-signal filter thresholds are left exactly as you set
  them. Nothing is rescaled behind your back, but a threshold you tuned before
  the change will catch fewer videos afterwards, so it is worth revisiting.

## [4.76.0] (2026-08-19)

Nothing in this release changes what Astra Deck does. It is a maintenance pass
on the checks that decide whether a release is fit to ship, plus the removal of
some code that had stopped doing anything.

### Changed

- The verification suite now runs every check and reports them together. It
  used to stop at the first failure, which meant a single problem could hide
  seventeen other checks that never ran.
- The accessibility test that renders each screen at phone width now also
  renders it with deliberately over-long text, so cramped layouts are caught
  before a translation finds them. That test also stopped failing at random,
  which had made a genuine failure easy to dismiss.
- Editing the extension's stylesheets no longer trips the translation check,
  which had been treating whole blocks of CSS as untranslated text.

## [4.75.0] (2026-08-19)

### Added

- Downloads started from the userscript now use the quality and the container
  format you picked. The video and audio format settings did not exist in the
  userscript at all, so it always used whatever the companion defaulted to.

### Fixed

- Clicking Download twice in the userscript no longer starts two downloads of
  the same video.
- Setting descriptions on narrow screens wrap properly. The third line used to
  be sliced through the middle of the letters and hidden behind the control
  next to it.
- "Saving", "Try again", and the on/off labels in the popup now appear in your
  language. They were drawn by the stylesheet, which the translation system
  cannot reach, so every language saw English.
- Open Full Settings shows that it is working, and clicking it repeatedly no
  longer opens several YouTube tabs.
- The popup uses the setting's readable name when it confirms a reset or
  reports a failure, instead of the internal name it stores it under.
- When a reset or import cannot be undone, the message says what actually went
  wrong. It used to blame the size of your data, which has not been the cause
  for some time.
- Both download buttons announce that they open a panel, and stop announcing an
  open state on the video player itself.
- The "Copied." confirmations in the diagnostics panels clear themselves rather
  than sitting there for the rest of the session.
- The filter-list panel no longer tells you to check the address when the
  address has nothing to do with the failure.

## [4.74.0] (2026-08-19)

### Added

- Subscription groups can be renamed and deleted from the Edit Channels panel.
  Until now the only way to get rid of a group was a replace-import, which took
  every other group with it.

### Fixed

- Unsubscribing through a group no longer records a channel as removed when it
  wasn't. On some versions of YouTube's confirmation dialog the extension was
  clicking Cancel and then logging the removal as done, which quietly threw away
  the 30-day record that lets you undo it.
- Adding a channel to a group that already holds 1000 now says so instead of
  claiming it worked. The channel was being added and immediately dropped, with
  a success message either way.
- Astra Deck tells you when it can't save. If the browser profile rejects
  writes, things like watch progress and chat layout were being lost when the
  tab closed with nothing on screen to say so.
- The What's New banner no longer appears the first time you open the popup
  after upgrading from an older install. The code meant to stamp that quietly
  was showing the banner it existed to suppress.
- Transcripts stop re-requesting a caption URL that has already been revoked,
  and a failed refresh now says what actually went wrong rather than blaming a
  missing panel.
- Large responses from the AI provider, the selector list, and a self-hosted
  Cobalt server are now cut off as they arrive rather than after the whole thing
  has been read into memory.

## [4.73.0] (2026-08-19)

### Added

- A toggle for the chat mode notices, on by default. Live chat posts a message
  into the stream when the host turns on slow mode, and it sits there for the
  rest of the stream repeating itself every time you scroll past. Settings ->
  Live Chat -> Hide Chat Elements -> Mode Notices now hides it, along with the
  members-only and subscribers-only notices that use the same renderer. Turn it
  off if you want those notices back.

### Fixed

- The AI summary panel and its credential card read correctly on YouTube's
  light theme. Both were painting light text on a dark panel that only ever
  looked right in dark mode.

- Refined Comments shows a like count again, and lets you like a comment. The
  restyle hides YouTube's own like button and replaces it with a compact badge
  next to the author name. That badge stopped being built when the feature was
  split into its own file, so for a while the styling and the teardown code
  were there but nothing ever created it, leaving no way to like a comment or
  see how many likes it had. The badge is back, and it now works from the
  keyboard and reads correctly to a screen reader.

- Per-Video Notes now reads correctly on YouTube's light theme. The note panel
  and its title were painting near-white text, which was fine on dark and close
  to unreadable on light. The light-theme styling for it had been written, but
  it only ever existed in a copy of the feature the extension doesn't run, so
  the check that's meant to catch exactly this found the rule and passed.

### Changed

- The main content script is 13% smaller. Eight features were carrying a second
  full copy of themselves inside it: once as the module that actually runs, and
  once as a leftover from before they were split out. Every page load parsed
  both and threw one away. Removing the leftovers takes about 420 KB out of the
  file, which shaves a few milliseconds off startup.

  The bigger reason to do it is that the two copies had to be edited together.
  Miss one and the extension keeps working, right up until the day it falls
  back to the stale copy. That's not hypothetical: the light-theme bug above is
  what it looks like in practice, and the two copies of Sticky Video and DeArrow
  had each drifted apart before.

## [4.71.0] (2026-08-19)

### Fixed

- A translation entry in the last build used a placeholder format Chrome does
  not accept, and Chrome's response to that is to refuse the whole extension.
  Fixed, and the release checks now catch this class of mistake before a build
  goes out.

- The remaining-time readout in the player no longer stacks up. Each time you
  moved to another video it added a fresh countdown and left the old one
  sitting there, still showing the previous video's number, so a long session
  ended with a row of dead timers.
- The settings popup no longer shows the wrong value for a handful of options.
  Two dozen settings became fixed-choice lists in an earlier release, and if
  yours still held an older free-form value the popup had nothing to show for
  it and quietly displayed the first choice instead. Your stored value was
  still the one in effect. It now says so, and picking any real choice
  replaces it.

- Four features stopped re-checking their own verdicts on reused elements.
  YouTube recycles DOM nodes hard: the metadata block above a video survives
  every navigation, feed cards get reused as you scroll, and live chat cycles
  a small pool of message rows through the whole stream. Each of these
  features marked an element as judged and never looked again, so the first
  verdict stuck to everything that came after it.

  In practice that meant bot messages slipping through because the row had
  once held a real one, ordinary messages staying invisible because it had
  once held a bot, a card that used to be a Short staying blank after it
  became a normal video, precise view counts going quiet after the first
  navigation, and "restore YouTube's order" in Subscription Groups restoring
  an order that no longer matched anything. All four now check what they are
  actually looking at.

- Unchecking every item in the download popup playlist preview now downloads
  the single video, matching the hint printed above the button. It previously
  hard-blocked, contradicting that copy and leaving no way out except closing
and reopening the popup. It was reachable with no effort at all when a
  playlist had no items or the current video sat outside the shown subset.

- The playback-speed popup now stays on screen in a short window and no longer
  leaks event listeners when reopened quickly. Both are guards the download
  popup already had: without the first, flipping the panel below its button
  could push it past the bottom edge with no way to scroll it back; without
  the second, a fast reopen left an orphaned handler that closed the next
  speed popup on its first click.

- Download UI correctness batch. The popup's edge clamp now nudges the panel
  back on screen for right-to-left languages, where it previously did nothing
  at all. Its height cap applies from the start, so a playlist preview loading
  after you open it can no longer push the toolbar off the top of the screen.
  The "provision Deno" action sends the auth header the companion actually
  expects instead of one used nowhere else, so it no longer always fails. The
  downloader health pills stop duplicating themselves when another download
  panel is open alongside them.

- The download popup can no longer download the wrong video. It captured
  formats, sizes, the playlist preview and the clip range for the video it was
  opened on, but the Download button re-read the current URL when clicked --
  and YouTube autoplay advances the page with no user gesture, so the popup
  never light-dismissed. It now downloads the video it was opened for, and
  closes on navigation.

- One unloadable feature module no longer takes the whole extension down with
  it. The peeled feature modules were imported with Promise.all, so a single
  rejected import meant the monolith never executed and the page got nothing.
  Failures are now reported by name to the console and the diagnostic ring and
  recorded on bootstrap state, while the rest of the runtime continues. The
  foundation tier still fails closed on purpose -- a missing guard module must
  never be softened into a partial load.

### Security

- The AI summary endpoint now proves the provider origin was granted before
  spending the stored credential, and enforces a per-tab in-flight cap and
  minimum interval. The key was never exfiltratable, but the spend was
  unbounded: a compromised content script could drive a paid provider key for
  arbitrary completions at any rate.
- The cookie-handoff capability binds the document URL alongside the document
  id. When a browser omits the document id, both sides held null and the
  advertised document binding quietly degraded to tab-plus-container.

## [4.70.0] (2026-08-19)

### Added

- Element Zapper. Turn it on, click "Pick an element to hide", then click a
  shelf, a promo, or an info panel and it goes away for good. The rule behind
  it is built from YouTube's own element names rather than the scrambled class
  names a hand-written filter has to guess at, so it keeps working after a
  redesign. Rules are listed in Settings under Content, can be switched off
  without deleting them, and travel with your backup.

  Some things it will not do, on purpose. It leaves the player alone, because
  hiding part of it breaks playback, and it leaves playlist entries alone,
  because hiding one renumbers the list. Click a single video and it says so
  and points you at Video Hider, which is the right tool for hiding videos and
  channels. Everything it hides is tagged the same way every other Astra hide
  is, so "which feature hid this?" still has an answer.

- **Anti-Translate Chapters** (opt-in). Chapter titles were the last gap in the
  anti-translation matrix: titles, descriptions, thumbnails, transcripts and
  audio tracks were already restored, but the chapter rail still showed
  whatever YouTube translated. The original titles come from the original
  description, which is where YouTube builds description chapters from in the
  first place, so no new network call or permission is involved. A description
  that merely mentions timestamps is not mistaken for a chapter list: the
  parser enforces YouTube own published rules for chapters.

### Security

- Importing a backup from a newer version now names the settings it had to
  skip. The validator always knew which keys it dropped; the popup discarded
  that list and showed only aggregate counts, which cannot tell you whether
  the one setting you cared about survived.
- The userscript no longer requests three outbound permissions it never used.
  `@connect localhost` was the important one: the companion is always reached
  by literal IP because Firefox resolves localhost through DNS, where a hostile
  resolver can rebind it to an internal address and probe the LAN -- the
  extension refuses that grant for the same reason. `returnyoutubedislikeapi.com`
  is reached by plain CORS-governed fetch and `raw.githubusercontent.com` only
  by the manager itself, so neither was ever `@connect`-governed.
- CSV exports no longer let a video title execute as a spreadsheet formula.
  Download history, Watch Later, Subscription Groups and the study/work export
  each had their own escaper; two quoted cells only, and a third detected a
  leading `=`, `+`, `-` or `@` but responded by quoting, which does not stop
  Excel, LibreOffice or Sheets evaluating it. All four now share one writer
  that neutralizes the formula lead before quoting. A truncated download-history
  export also says so instead of silently capping at 500 rows.
- Astra Deck will no longer click a button inside any YouTube dialog that
  identifies itself as an age, identity, consent, captcha, or sign-in surface,
  and will not auto-click anywhere else on the page while one of those is open.
  The "Still Watching?" dismisser previously treated "the video is paused" as
  enough evidence to press a confirm button, but a verification interstitial
  also pauses playback, so that fallback could answer one on the user's behalf.
  Answering a verification prompt is an account action, never a convenience.

## [4.69.0] (2026-08-19)

### Added

- **Anti-Translate Thumbnails** (opt-in). Anti-Translate restored the original
  title while the thumbnail beside it still showed text baked in your locale, so
  the card read in two languages at once. The image is now restored too, taken
  from the player response on a watch page and from YouTube's own oEmbed endpoint
  on feed cards. Both live on youtube.com, so the feature adds no new site
  access; if the original image will not load, the card goes straight back to
  what YouTube rendered.
- **Focus hours.** Any on/off feature can now carry an active window, for
  example, Focused Mode on weeknights from 22:00 to 06:00. Windows are read
  against your own clock, including ones that cross midnight, and leaving a
  window puts back the value you had before it opened rather than a default.
  It needs no new browser permission, and your schedules export and import with
  the rest of your settings.
- **Filter Feeds Before Render** (opt-in). Blocked channels are now removed
  from YouTube's feed data before the page builds a card from it, rather than
  being hidden afterwards, so a blocked video never occupies a slot, a count,
  or a row of the layout. Playlists and the video player are deliberately never
  touched, because their entry positions drive autoplay and "N of M". The
  existing hide-after-render path stays on as the fallback for anything the new
  path does not recognise.

## [4.68.0] (2026-08-18)

### Added

- **Feature health.** The popup now answers "which of my features are working
  right now?", every enabled feature is listed as working, degraded, or failed,
  with the page element or service that stopped answering and when. It opens
  automatically when something is wrong, and travels with the diagnostics
  bundle so a bug report says what broke instead of "it stopped working".
- **Every hidden card can now say who hid it.** "Explain hidden cards" used to
  annotate only Video Hider's matches; Hide Collaborations, Hide planned
  livestreams and Remove Shorts hid cards silently, which is why turning Video
  Hider off sometimes cleared nothing. All four now leave the same note naming
  the feature and the rule that matched, and the per-feature count of cards
  hidden on the current page travels with the diagnostics bundle.
- **Jump to Most Replayed.** A player control that seeks straight to the
  most-replayed moment, using heatmap data YouTube already sends with every
  video. It appears only on videos that actually have the data, so there is no
  dead button on the ones that do not.
- **Heatmap Smart Speed** (opt-in). Plays the stretches nobody rewatches at a
  faster rate and drops back to your own speed through the most-replayed
  moments. It never slows you down below the speed you chose, and it writes
  through the same guarded path as the other speed features so a saved
  per-channel or persistent speed is never overwritten.

## [4.67.0] (2026-08-18)

### Fixed

- The settings panel footer no longer pushes its Done button off the edge on a
  narrow window. It now wraps instead of overflowing.
- Accessibility checks now render every Astra Deck surface at a 320-pixel width
  in Arabic, German and Brazilian Portuguese, so clipped controls and sideways
  scrolling are caught before release rather than reported by users.

## [4.66.0] (2026-08-18)

### Fixed

- Idle cost is now measured and budgeted, not just startup. A new lane holds a
  captured page open untouched and records CPU time, layout churn and memory
  growth per minute with the default feature set, so a runaway timer cannot slip
  through unnoticed.
- The local transcript search index can no longer grow without limit. It kept a
  cap on the number of videos but none on their size, so in the worst case it
  could reach several hundred megabytes on your disk with nothing showing it and
  no way to see it. It now also has a size budget and removes the oldest entries
  first, and the search panel shows how much space it is using.

## [4.65.0] (2026-08-18)

### Changed

- Astra Deck starts noticeably faster. Its internal modules used to be loaded
  one after another; they now load together, which cuts the time before the
  first feature appears on the page by roughly a third and puts it back where it
  was in early August.

### Fixed

- Network requests that redirect are now refused with a clear message instead of
  failing obscurely. Astra Deck cannot verify where a redirect leads before
  following it, so it declines and tells you to use the final address directly.
  This is what already happened in the browser; the code and its tests just
  disagreed about it.
- Windows High Contrast users can see what is focused again. The shared focus
  ring was drawn with a shadow, which High Contrast mode does not paint, and its
  High Contrast fallback was drawn the same way -- so on every surface not
  individually listed there was no focus indicator at all. Live chat also gained
  proper High Contrast styling.
- Hidden notifications now actually disappear. Sort Notifications marked read or
  over-cap items as hidden but had no style rule to enforce it, so YouTube's own
  styling could keep them on screen.
- Fixed a silent failure that could stop Astra Deck noticing YouTube page
  changes. The component that tracks navigation installed itself early and gave
  up quietly if it ran before the pieces it needs, which would leave features
  acting on the previous video. It is now installed explicitly, and a failure is
  reported instead of ignored.

## [4.64.0] (2026-08-18)

### Fixed

- The Reaction Sender panel now closes with Escape and returns focus to the
  button that opened it.
- The popup has a "Skip to settings" link for keyboard users, matching the side
  panel. It stays visible in Windows High Contrast.
- Destructive actions now behave consistently. Removing a single video from the
  hidden list offers Undo, the same as the two bulk buttons beside it. Undoing a
  YouTube Takeout import works even on a first-ever import, which previously got
  no Undo at all. And deleting a stored AI key, the one action that really
  cannot be reversed, since the key is never shown again, now says so instead
  of reading like the reversible ones.
- Astra Deck now tells you when it could not read your saved settings. If the
  one-time settings read failed, the page quietly ran on factory defaults for
  the rest of the session while the popup kept showing your real values, with
  nothing to explain the disagreement. That failure now raises a notice on the
  page and is recorded in the diagnostic log.

### Changed

- The startup performance gate is measured rather than advisory. It now takes
  seven samples per surface and compares the fastest one, because a busy
  machine can only make a run slower, never faster. It also states which
  fixture it measured and refuses to quietly swap in a different budget when
  the reference captures are missing.

## [4.63.0] (2026-08-18)

### Security

- The userscript no longer sends your whole YouTube cookie jar to any local
  program that answers on a companion port. It attached every `.youtube.com`
  cookie, including the httpOnly sign-in cookies, to whichever local server
  responded to a health check in a shape it recognised, and one of those shapes
  proves nothing about who is listening. Cookies now require the companion to
  identify itself by exact service name, and only the four authentication
  cookies yt-dlp actually needs are sent, filtered through the same reviewed
  contract the extension uses.
- The userscript's Download Provider no longer offers y2mate, SaveFrom, or
  SSYouTube. Those are unaffiliated third parties that received the address of
  the video you were watching, they appear nowhere in the extension, and they
  bypassed the check every other download destination goes through. The
  remaining destination is the HTTPS page you configure yourself.

### Fixed

- Feature modules no longer load based on which page you happened to open
  first. YouTube is a single-page app, but the runtime bootstrap ran once on
  the landing URL and skipped every module whose route did not match, and
  because the monolith builds its feature list at load time, those modules
  could never take over later. A session that started on a watch page ran an
  older in-page copy of Video Hider and Subscription Groups for its entire
  life: Mark Watched did nothing at all, group imports were destructive, and a
  staged unsubscribe kept running after you navigated away. Channel URLs
  (`/@handle`) matched no route, so they lost Video Hider too. Measured
  startup is unchanged. Modules whose features are all switched off are still
  skipped.
- Per-Channel Speed Memory no longer erases itself. YouTube's player keeps its
  own playback rate and re-asserts it on a new stream or a quality change; that
  reset was recorded as if you had chosen 1x, deleting the channel's saved
  speed seconds after it was applied. A reset with no accompanying key, click,
  or scroll is now treated as the player's and the saved speed is re-applied.
  Applying it also retries as the page hydrates instead of making one attempt
  three seconds in, and handles containing a dot (`@some.name`) get their own
  entry rather than sharing one with every handle before the dot.
- The selector-refresh repair path is now disclosed like every other external
  origin. `raw.githubusercontent.com` was declared in the source manifest but
  missing from the origin catalogue, so built releases dropped the permission
  and the request worked only because GitHub sends a permissive CORS header, while the Data Flow panel never listed the host at all. It is now catalogued,
  disclosed, and documented in the store permission rationale.
- Finishing first-run setup now confirms which profile is active, instead of the
  welcome card silently disappearing. The two confirmation messages already
  existed and were translated into every language, but nothing could reach them.
- Popup status text now carries a colour that matches what it says. A rejected
  filter-list address, a storage-corruption warning, and a failing selector-rules
  asset all rendered in the same grey as their idle state, so a size nudge and
  malformed data looked identical. The wording still states the outcome on its
  own, the colour reinforces it rather than replacing it.
- Video Hider's safety net now covers scrolling, and can actually undo itself.
  The rule that refuses to hide more than a quarter of a feed only ran on
  navigation, so an over-matching keyword, duration, or predicate rule silently
  emptied every batch loaded by scrolling until you navigated away; it is now
  checked after each batch, and after a scan that was cut short. When "remove
  hidden cards from layout" is on it also puts the cards back, previously it
  announced that it had left them visible while the feed stayed empty.
- The filter-list address you are typing is no longer wiped by a background
  refresh. The field is only saved when you submit it, but any toggle, storage
  change, or permission check re-rendered the panel and restored the stored
  value mid-entry.
- The side panel now updates when you switch tabs or finish a YouTube
  navigation, instead of showing another tab's data under a "Live diagnostics
  updated" status. It also reports multi-gigabyte storage in GB rather than
  thousands of MB, distinguishes a declined site-access prompt from a failed
  save (refreshing the dashboard cannot fix a declined prompt), and no longer
  labels its count of customized settings "Settings" next to a different
  "Settings" number meaning the whole schema.
- Translating a transcript and then moving to another video no longer paints the
  first video's translation into the second one's panel. Translation spans
  several async steps and autoplay can navigate through any of them; the result
  is now discarded when the video changes, as the transcript loader already did.
- SponsorBlock per-channel category overrides now apply on channels whose byline
  link carries a suffix (`/@name/featured`, `?si=…`). The control that saves an
  override normalised the channel link, but the playback-time reader did not, so
  the stored override could never be found: skipping fell back to your global
  categories while the control still showed the override as active.
- Importing subscription groups now merges instead of silently replacing.
  Which copy of the feature runs depends on the page you land on, and the
  in-page copy still deleted every group missing from the imported file, the
  button's own tooltip promised a merge, and a six-second toast was the only
  recovery. Both copies now merge by default and replace only on the
  deliberate Shift+click the tooltip describes.
- Timestamp Bookmarks now rebinds its panel after every watch-page navigation.
  `#secondary-inner` survives SPA navigation, so the previous video's panel
  container stayed in the tree and made the injector give up: the panel kept
  listing the first video's bookmarks for the rest of the session, note edits
  typed into those stale rows were saved under the previous video's id, and the
  jump buttons seeked the current video to the previous video's timestamps.

### Changed

- `npm run check` can pass on a fresh clone. The capability-matrix gate treated
  a missing build artifact as drift, and the project-facts gate failed on stale
  untracked working notes that no other checkout can even see; both sit in a
  fail-fast chain, so either one hid every gate behind it. Genuine drift, and
  stale tracked documentation, still fail.
- The monolith feature test helper models the DOM instead of silently
  no-opping it: `appendChild`/`replaceChildren` now attach children, `remove()`
  and `insertBefore()` exist, `className` reflects into the class list,
  `isConnected` defaults to true, and `matches()` evaluates class, id, and
  attribute selectors, throwing on combinators it cannot honestly evaluate
  rather than reporting a false "no match". Feature UI built during a test is
  now observable, so render regressions can fail a test.

## [4.62.0] (2026-08-14)

### Added

- README now contains a generated, linkable knowledgebase entry for all 463
  user-facing settings, including purpose, default or allowed values, scope,
  build profile, storage vehicle, apply timing, capability, risk, and version.
  A drift check prevents undocumented settings from shipping.

### Fixed

- The first settings edit after a page load now persists. The mutable runtime
  state previously shared its object with the save-diff baseline, so the first
  scalar edit, and in-place array edits, could update the UI without emitting a
  storage mutation.
- Finite settings now expose only valid choices, numeric settings carry
  source-backed bounds, and validation rejects user-facing numbers without a
  constraint or array controls without a declared vocabulary.
- The toolbar popup no longer gains a horizontal scrollbar from Filter List
  controls at normal size or maintenance/update banners at 200% reflow. The
  rendered accessibility smoke now checks nested scroll containers too.
- The settings audit now proves every user-facing schema key has a runtime
  consumer and every hidden-element sub-toggle is exposed in the popup. It
  restores the missing auto-subtitle language selection, adds the Reactions,
  YouTube logo, and Player settings choices, aligns the UI-style fallback with
  its square default, and retires the inert low-power backup placeholder.
- Settings import and editing are safer and more predictable: newer schema
  stamps survive merge imports, unknown future keys are skipped without
  discarding valid settings, clearing a number restores its documented
  default, inline editors use readable accessible names, and late capability
  probes no longer replace the control currently being edited.

## [4.61.0] (2026-08-14)

### Fixed

- **Download options and playback-speed popups no longer open off-screen.** A defensive `inset` reset outranked both the JS and CSS-anchor positioning paths and pinned the panel to the viewport origin; positioning is now scoped, clamped on both axes, and mirrored for the no-anchor (Firefox) path.
- **The popup keeps Ctrl/Cmd+wheel zoom.** The wheel handler no longer cancels the browser zoom gesture over scrollable regions.
- **Data Flow loopback risk dots render their risk color**, the emitted `df-risk-local-companion` class had no matching rule, so companion and Ollama origins showed no risk color.
- **`audit-dependencies` runs standalone on Windows**, Node's CVE-2024-27980 hardening rejected the bare `npm.cmd` launcher (EINVAL); the launch is branched so the dependency-exception policy is exercisable outside `npm run`.

### Added

- **Transcript source provenance and expired-caption-track refresh.** On an expired/403/404 caption URL the transcript service performs one fresh track discovery for the same video, retries the selected track or an honest DOM fallback, and aborts on SPA video change so a stale response can never return another video's transcript; the transcript meta line shows source, age, language, and track-URL expiry. The transcript IndexedDB index gains record and byte budgets.
- The Firefox smoke is now a live desktop behavioral gate instead of a process-
  survival check. In a disposable WebDriver BiDi profile it installs the
  staged store-safe build, confirms the `astra_zero_ads` static ruleset through
  an extension-owned status handshake, observes a matching ad request abort
  without a response, verifies real YouTube ad shells are zero-height, and
  preserves home, search, SPA navigation, and the watch player.
- A real-manager userscript smoke downloads checksum-pinned public Firefox
  builds of Tampermonkey and Violentmonkey from AMO, installs the shipped split
  YTKit artifacts in isolated profiles, and proves initial plus SPA-reinserted
  ad-shell suppression. Its loopback fixture also observes an ordinary parser
  request reaching the server, explicitly preserving the honest
  `document-start-shells-only` contract instead of claiming request blocking.
  Release preparation now runs the Chromium, Firefox, Tampermonkey, and
  Violentmonkey desktop browser smokes before it builds publishable artifacts.
- Data Flow now lists each exact runtime-granted filter-list host, explains why
  it is available, and provides a localized Remove access action.
- Settings Overview now reports every persisted value that differs from its
  schema default, switches to a focused current-versus-default view, copies a
  redacted JSON report, and includes the same sanitized diff in diagnostics.
  The rendered popup smoke exercises the changed-only, redaction, and copy
  paths in Chromium.
- Optional remote Video Hider lists now use a versioned subscription record
  with SHA-256 provenance, HTTP validators, last-known-good rollback, explicit
  active/stale/error states, and daily, weekly, or manual refresh controls.
  Strict parsing rejects unknown or oversized data, remote predicate code is
  erased before persistence, diagnostics expose metadata and rule counts only,
  and users can pause stale cached rules instead of leaving them silently
  active.

### Fixed

- SponsorBlock segment markers and DeArrow title/thumbnail replacements now
  show a localized SponsorBlock data-source link. The settings descriptions,
  README, privacy policy, and CWS/AMO listing copy also identify the upstream
  API/database data, its CC BY-NC-SA 4.0 licence, and Astra Deck's presentation
  changes.
- Optional-host permission helpers now work with both Chromium callback APIs
  and Firefox-style Promise-only APIs, including permission enumeration.
- Changed-only mode now visibly hides the full settings list; the list's flex
  declaration previously overrode the browser's native `hidden` rendering.

### Security

- Authenticated downloads no longer expose a caller-selected YouTube cookie
  jar through the background worker. A fresh registered Astra Downloader API
  v2 proof now issues a 20-second, one-use grant bound to the requesting tab
  and document; the worker releases only `LOGIN_INFO` plus allowlisted SAPISID
  variants that pass exact domain, root-path, Secure, completeness, and 4 KiB
  value limits. Legacy health tokens cannot unlock cookies, diagnostics contain
  counts only, and the first cookie-bearing handoff is disclosed in all eleven
  locales.
- Cobalt fallback no longer grants or contacts `api.cobalt.tools`. GitHub-full
  users must configure a root HTTPS origin they operate or are authorized to
  use and approve that exact browser host grant. A dedicated worker contract
  derives the canonical YouTube watch URL from the sender tab, omits cookies
  and credentials, rejects redirects, and bounds response time and size; the
  standalone userscript's unaffiliated community-instance cascade and Cobalt
  `@connect` declarations were removed. Its optional external-page fallback is
  now unset by default, HTTPS-only, and opens only a user-configured URL.
- Runtime-selected HTTPS grants can no longer turn the generic fetch bridge
  into a POST proxy, and every dynamic GET redirect hop now requires its own
  exact grant before the worker follows it.
- Firefox data-consent declarations now follow each build profile's actual
  data-flow ceiling. The download-free Chromium-store Firefox artifact no
  longer claims authentication collection, while companion-capable artifacts
  declare interaction data only as optional.
- Changing, clearing, importing, or resetting a Video Hider filter-list URL now
  revokes the previous filter-list-only host grant. Wildcard host input is
  rejected, and required manifest hosts are excluded from the revocation UI.

## [4.60.1] (2026-08-13)

### Added

- The extension now enforces a built-in zero-ad desktop contract with a narrow
  static MV3 ruleset for known YouTube advertising endpoints and
  document-start shell collapse. A real-browser smoke proves cold home and SPA
  watch navigation block matching responses while preserving the masthead,
  search, player, and settings workspace.
- Eleven ImageGen-led Command Deck references now cover every settings
  destination, and the extension smoke renders each destination in dark,
  light, RTL, and wide desktop lanes.
- A manager-neutral userscript smoke executes the shipped split artifacts with
  GM API shims and verifies every settings destination at 1440×900 and
  1920×1080 in dark and light themes.

### Fixed

- The shipped userscript now defines its translation and JSON-storage bridges
  before feature factories initialize, restoring startup in real userscript
  environments instead of failing on undefined `t`, `storageReadJSON`, or
  `storageWriteJSON` bindings.
- Video Hider is reachable from the userscript settings navigation, mounts its
  dedicated pane, and reports live hidden-video, blocked-channel, and active-
  filter summaries. Object-shaped select choices now render their labels
  instead of `[object Object]`.

### Changed

- The in-page settings workspace now uses the selected v6 desktop Command Deck
  system: a stable 320 px navigation rail, clearer mission headers, larger
  context cards, full labels, and consistent dark/light treatment without
  mobile claims.

### Security

- **Video Hider filter lists can now actually be fetched, and only from a host
  the user granted.** The remote-list URL field and Refresh button shipped
  unable to succeed: `EXT_FETCH` validates every URL against a literal
  allowlist, so a user-typed host was always rejected, and the userscript's
  fixed `@connect` list blocked it too. A user-chosen destination cannot join
  that allowlist, so it is admitted through a narrower door: the github-full
  build declares the broad `https://*/*` optional host permission (store-safe
  strips it, so store artifacts have no such door), the browser prompts for one
  origin at a time, and `extension/core/remote-list-scope.js` rejects
  non-HTTPS URLs, embedded credentials, fragments, bare address literals,
  loopback/RFC1918/CGNAT/link-local/reserved ranges, and single-label plus
  `.local`/`.internal`/`.lan`/`.home.arpa` names before any prompt is shown.
  The background worker requires the exact origin grant for anything admitted
  this way, and refuses a request for `https://*/*` itself so a page cannot
  escalate one list into blanket web access. Statically allowlisted origins
  keep their previous path unchanged. Fetches stay anonymous (`credentials:
  'omit'`, no `Authorization`), `GET` only, 15 s timeout, 1 MiB cap, and a
  fetched list can only ever supply data, never executable predicate code.
- The persisted-domain sanitizer and both Video Hider fallback normalizers now
  delegate to the shared scope rules instead of restating weaker copies, so a
  settings import cannot persist a private-network filter-list URL.

### Fixed

- The local `npm run check` gates are now non-vacuous: capability-matrix
  validation uses `--check`, overlay audits run their mutation canaries, and
  popup focus-ring coverage is bait-tested against newly added
  outline-suppressing selectors.
- Peeled feature modules now register before `ytkit.js` constructs the
  extension feature array. The generated runtime loader keeps the monolith
  out of the foundation phase, and the bootstrap imports it only after the
  selected feature-module barrier resolves, so extension and userscript paths
  no longer silently choose different factories.
- Chromium web-accessible resource entries now use one per-session dynamic URL.
  The generated ESM loader resolves each foundation module through
  `runtime.getURL()`, preserving module loading while preventing YouTube pages
  from fingerprinting a stable extension-origin path.
- **The split userscript now has a usable core dependency by default.** The
  generated `@require` points at the published raw GitHub core until a
  numbered Greasy Fork record is configured; the userscript-size gate rejects
  placeholders and unknown dependency hosts instead of reporting them as OK.
- **Release channel health now checks published artifacts, not just filenames.**
  Validation dereferences every active, last-known-good, and rollback pointer
  and compares it with the release `SHA256SUMS`; the two unpublished
  Chromium-store pointers were removed from the channel ledger while their
  build profiles remain available.
- The filter-list status line now reports the stored subscription instead of
  the text the markup shipped with. A configured, successfully fetched list
  previously still read "No filter list is being followed." on every popup
  open; it now distinguishes not configured, never fetched, following, and
  last refresh failed, and reports only the host rather than echoing the
  stored URL.
- Filter-list refresh failures surfaced a generic message because the passed
  error was silently discarded (`t()` resolves the key and drops the
  fallback). Refresh now has its own message, and permission-needed and
  private-address outcomes read as themselves.
- **Focus rings are visible again in Windows High Contrast.** Every popup
  focus ring is `outline: none` plus a box-shadow, which forced-colors mode
  does not paint, and the forced-colors lane covered only toggles, switches,
  summaries, buttons and the search field. The Schema Overview number/text/
  colour editors, every textarea, the BYO-key credential fields, and the
  filter-list URL field had no focus indicator at all. `npm run audit:a11y`
  now derives the lane requirement from popup.css so a new outline-suppressing
  focus rule fails the gate instead of shipping.

### Changed

- The filter-list surface is fully localized in all ten non-English locales;
  it had shipped as English placeholders. Reviewer jargon is gone from the
  copy, the panel no longer offers to "refresh an optional HTTPS list through
  the reviewed extension network bridge".


- TrustedHTML conversion now sanitizes parsed markup before policy creation,
  strips executable/embed/style surfaces and dangerous URLs, and shares the
  hardened helper with the userscript core.
- EXT_FETCH now follows redirects through a bounded, manually validated loop,
  checking every target against the origin allowlist and re-scoping cookies
  and sensitive headers for each hop.
- The dependency gate now keeps the production audit strict while validating
  the one reviewed Firefox-tooling exception (`image-size` through
  `web-ext`/`addons-linter`) against a machine-readable, versioned policy. Any
  new package, advisory, version, or dependency path fails the gate.

### Changed

- The first English-copy debt burn-down pass routes Download UI and Video
  Notes sink copy through locale keys, adds translated downloader/format copy,
  and removes 34 grandfathered literals from the ratchet baseline.
- A settings-panel shell pass localizes the Video Hider pane navigation and
  status summary, removing 15 more grandfathered literals from the ratchet.
- The Video Hider list pass localizes hidden/allowed video forms, recovery
  actions, summaries, thumbnails, and accessible labels, removing 32 more
  grandfathered literals.
- Video Hider channel, keyword, threshold, duration, and subscription-loader
  controls now use locale keys, removing 25 more grandfathered literals.
- Video Hider scope and content-filter toggles now use translated titles and
  descriptions, removing 34 more grandfathered literals.
- Settings-panel footer, status, category, and recovery copy now use locale
  keys, removing the final 28 grandfathered rendered-sink literals in the
  module.
- Popup quick-toggle metadata, counts, schema reset/version copy, and
  bootstrap/help labels now use locale keys, removing 34 grandfathered
  literals from the ratchet.
- Transcript download feedback, userscript AI credential copy, and sidepanel
  diagnostic labels now use locale keys, removing 23 more grandfathered
  literals from the ratchet.
- DeArrow, Digital Wellbeing, Player Dock, Search While Watching,
  SponsorBlock, and YouTube Music feature metadata now resolve through locale
  keys, removing the remaining 14 literals in those extracted modules.
- Return YouTube Dislike status, estimate disclosure, cache/live titles, ratios,
  and feature metadata now use locale keys, removing 13 more grandfathered
  literals from the modular runtime and its mirrored fallback.
- Sticky Video navigation, live-header, action, close-panel, and fallback labels
  now use locale keys, removing its remaining rendered-sink literals from both
  runtime copies.
- The monolith Timestamp Bookmarks fallback now localizes bookmark actions,
  panel status, empty states, metadata, and accessible labels, removing 19
  grandfathered literals from the ratchet.
- The monolith Video Hider fallback now localizes video lists, channel actions,
  keyword rules, thresholds, duration controls, and subscription-load settings,
  removing 102 grandfathered literals from the ratchet.
- The monolith settings-panel fallback now localizes reset controls, downloader
  health/setup actions, selector-health controls, import recovery, and search
  state copy, removing 56 more grandfathered literals from the ratchet.
- Subscription-group badges, stale-channel dates, staged-unsubscribe labels,
  and persisted default group names now use locale keys, removing 9 more
  grandfathered literals.
- Subscription-group creation, chips, export labels, and channel-management
  accessibility names now use locale keys, removing 13 more literals.
- Subscription-group queue, export/import, digest, AI-tag, and recovery
  feedback now use locale keys; the module’s rendered-sink debt is now zero.
- The inline Subscription Groups fallback now mirrors localized health, digest,
  toolbar, AI-tag, and membership-editor copy, removing 114 grandfathered
  literals from the ratchet.
- Video Hider subscription-guard banners, page actions, quick-action labels,
  and feedback now use locale keys, removing 28 grandfathered literals from
  the ratchet baseline.
- Accessibility and contrast audits now resolve the popup/side-panel CSS token
  cascade and exercise real keyboard focus order, focus traps, forced colors,
  and narrow settings reflow in a headless DOM.
- English feature names and descriptions are resynced with the runtime
  definitions, and `check-i18n` now detects catalog drift or missing feature
  copy keys with a regression-tested bait case.
- External enrichment health now reports the answering source, refresh age,
  cache TTL/staleness, availability, cooldown, privacy contract, and local
  fallback in popup/side-panel diagnostics.
- Release channels now have checked-in active/last-known-good/rollback
  pointers. Promotion requires a manifest-bound health report covering
  version/digests, selector-pack integrity, the startup budget, and a real-DOM
  smoke fixture; rollback restores the recorded artifact without rebuilding it.
- Video Notes now uses the shared locale catalog in both the modular runtime and
  inline fallback, with translations across all supported locales.
- Transcript playback cues and local transcript-search excerpts now use named
  CSS Custom Highlights for range paint, with reversible line and mark
  fallbacks on older browsers.
- Feature-owned lifecycle styles now opportunistically use native CSS `@scope`
  containment, while document-root-sensitive rules retain the existing
  unwrapped fallback.
- Settings-panel literal filters now use `RegExp.escape()` when available,
  with a compatibility implementation that keeps punctuation and surrogate
  pairs literal on older browsers.
- Duration summaries now use `Intl.DurationFormat` across all 11 bundled
  locales, with a deterministic fallback for older browsers.
- Release builds now emit a Firefox `updates.json` feed with SHA-256-pinned
  `store-safe` XPI links, and the patched store-safe Firefox manifest points
  at the stable latest-release feed. The feed remains inert until the XPI is
  Mozilla-signed; other capability profiles do not cross-update into it.
- Added a `chromium-store` extension profile for Chrome Web Store and Edge
  submissions. It removes the downloader runtime, Cobalt and loopback access,
  and companion-only permissions while preserving the core YouTube features;
  `store-safe` and `github-full` remain the companion-capable profiles.
- The userscript distribution now keeps the main artifact and its generated
  Greasy Fork core library as separate records, leaving both below the 2 MiB
  per-record limit without minification. Metadata now declares the project
  homepage, support page, MIT license, icon, local companion disclosure, and
  the Greasy Fork dependency; source, size, symbol, and release-readiness gates
  verify the split.
- YouTube selector packs now have a generated, versioned JSON asset with a
  SHA-256 integrity record. The shipped selector packs remain the offline
  default; an explicit diagnostics refresh uses the fixed project endpoint,
  enforces a 256 KiB bound, promotes only verified data, persists it locally,
  and rolls back safely on malformed or mismatched updates.
- Watch Later Workbench now filters bulk cleanup by upload age, duration,
  watched state, channel, and title, with paced 25-item removal sessions,
  per-item recovery, and latest-session Undo-all restoration through YouTube's
  native playlist endpoint.
- Added an opt-in sponsored-content filter for watch-page comments and
  descriptions, with local sponsor/affiliate matching, visible reasons, and
  per-item restore controls.
- Return YouTube Dislike now restores estimated dislike counts on the Shorts
  action bar and follows counts across Shorts navigation.
- Added a source-derived project-facts renderer and `npm run check` drift gate
  covering release version, browser floors, locales, schema size, runtime and
  peeled modules, selector surfaces, build profiles, themes, and bounded
  YouTube Music/embed compatibility. README, CONTRIBUTING, and the architecture
  map now share the generated facts block.
- Optional browser APIs now share a frozen capability matrix with the runtime
  probes. It records browser availability, permissions, execution world,
  minimum browser, fallback, and user-visible degradation; the same contract
  is emitted as `build/browser-capability-matrix.json` and included in
  diagnostics.
- Runtime bootstrap, isolated-world startup, and the MAIN-world bridge now
  claim world-local injection guards, so repeated SPA/update injection keeps
  one active registry and reports duplicate attempts through diagnostics.
- Chrome's built-in Summarizer and Translator APIs now run the summary and
  transcript-translation lanes without provider keys or remote host access
  when available; unavailable models announce and hand off to the configured
  BYO-key lane, whose GitHub-full provider hosts are runtime-optional.
- Live streams can now opt into bounded latency catch-up with configurable
  target/max-rate controls and a player-chrome latency/buffer readout; the
  feature restores the user's saved playback rate when the target is reached.
- Video Hider now offers three independent local low-signal lanes: explicit
  synthetic-narration markers, aging low-view cards, and unusually high upload
  cadence. Each lane is opt-in, fails open without card metadata, exposes
  `syntheticNarration`, `descriptionText`, `channelText`, and
  `uploadCadencePerDay` to the predicate DSL, and records the matching reason.
- Video Hider rules can now be exported and imported as a versioned JSON file,
  with transactional Undo Import recovery, or refreshed from an optional HTTPS
  list through the bounded extension fetch bridge. Remote lists remain
  data-only and never execute predicate code.
- Timestamp Bookmarks now export a current video's transcript highlights,
  bookmarks, local note, and saved AI summary as both clickable Markdown and
  an import-compatible JSON highlight pack.
- Download quality chips and the playback stats overlay now share a bounded
  companion format probe, showing reported per-quality sizes and an explicit
  unavailable state when the companion cannot provide a trustworthy size.
- Profile-split artifacts now carry an immutable runtime ceiling; store-safe
  builds retain the authenticated Astra Downloader handoff while excluding
  GitHub-full AI, Ollama, and Cobalt capabilities, including on settings import.
- Added the opt-in Force DVR for Live Streams feature. Its MAIN-world bridge
  patches recognized live player responses from the initial page and SPA JSON
  paths, fails closed on response-shape drift, and records a degraded health
  status instead of guessing at a new YouTube contract.
- Added the opt-in Replay Chat Density chart for finite VODs with replay chat;
  its bounded sampler draws a seekable progress-bar sparkline and tears down
  iframe observers, timers, and chart state on SPA navigation.
- Added opt-in browser-account sync for schema-validated preferences and Video
  Hider blocklists. The diff-from-default payload is secret-scrubbed, chunked
  under storage.sync quotas, resolves newest-write-wins conflicts, and keeps a
  local Undo checkpoint; sync consent remains installation-local.
- Added an opt-in logarithmic volume curve shared by the extension and
  userscript. Native slider positions map through a bounded dB curve while
  Remember Volume stays in logical slider units and volumeBoost remains a
  separate Web Audio gain stage.

---

## [4.59.1] (2026-08-10)

### Changed

- The thumbnail hide control now sits on the **top-end** corner of the
  thumbnail (top-right in left-to-right languages) instead of the top-start
  corner, alongside the mark-watched control that shares its row. YouTube
  mounts its own Watch Later / Add to queue overlay in that corner on hover;
  enable **Hide Queue On Thumbnails** if you want the corner to itself.
  Measured on a real captured Subscriptions feed: 96 rendered cards, every
  control 8px from the thumbnail's end edge and 8px from its top, fully
  inside the thumbnail bounds.

---

## [4.59.0] (2026-08-10)

### Changed

- The thumbnail hide control now idles as a neutral dark circle on the
  inline-start corner and turns red on hover or focus. It stays mounted
  rather than waiting for a hover rule to match, but no longer paints a
  permanent red dot on every thumbnail nor shares the corner YouTube uses
  for its own Watch Later and queue controls.
- Mark-as-watched controls follow the same always-mounted model, which also
  removes an invisible but clickable control from playlist cards.

### Fixed

- Live chat no longer keeps a filtered message hidden after the chat reuses
  that row for a new message, and the fallback avatar letter follows the
  current author.
- Undoing an import while starting another one can no longer leave your
  settings at the pre-import state while reporting the new import succeeded.
- The storage notice now reports how much data Astra Deck is holding and
  suggests trimming the largest lists, instead of warning about a ceiling
  that does not exist and pointing at a full reset.
- Cap Infinite Scroll, Disable Autoplay, Auto Theater Mode and Diagnostic
  Logging now use one name each across the popup, side panel and settings.
- The companion download button names Astra Downloader rather than Astra
  Deck, and several small strings were clarified.
- Schema Overview switches announce their visible label to screen readers and
  voice control, and an invalid JSON edit is now announced rather than only
  shown.
- The companion and Ollama capability checks now require the service to
  identify itself instead of treating any answer on the port as proof it is
  there. A co-installed legacy server caused the same false positive before.
- Imported backups can no longer carry unbounded strings through sanitisation
  and push every later save into a long retry backoff.
- Reading a setting that has never been written no longer caches one call
  site's fallback value for every other reader.
- Transcript downloads take their filename from the video's own details
  rather than the first title-like field on the page.
- Diagnostics bundles record a fixed reason code when revealing a download
  fails, instead of copying the browser's raw error text.
- The update-recovery checkpoint is cleared once recovery completes rather
  than being kept forever.
- Video Hider's keyword, duration and predicate filters now refuse to hide
  more than a quarter of a feed. A rule that over-matches leaves the cards
  visible and says so instead of silently emptying the page. Hides you chose
  yourself, including single videos, blocked channels, watched markers, and
  allowlist mode, are never second-guessed.
- Release preparation now runs the full verification suite and re-derives the
  userscript bundle before certifying a release, so an unsynced module can no
  longer ship a stale bundle to userscript installs.
- Several verification gates could pass while silently covering less than they
  claimed: the companion-port load-order check accepted a deleted script tag,
  the userscript symbol check lost coverage if a definition was reformatted,
  the documentation version check stopped applying when a sentence was
  reworded, and the runtime module list never verified its setting keys exist.
- The eval scan now covers every shipped userscript, not just the main one.
- Syncing the userscript now fails loudly instead of reporting success when
  the bundle markers are missing.
- Building now refuses to emit artifacts if the companion origin is missing
  from the permission catalogue.
- The Video Notes save-failure message no longer prints raw escape codes
  instead of punctuation. It was double-escaped in every language.
- Resetting a single setting from the Schema Overview now names the setting
  in the confirmation instead of showing a generic message.
- Summaries and subscription tags no longer report themselves unavailable on
  browsers that support them; the capability check looked for an API shape
  neither the browser nor the features use.
- Translated the sixteen strings recent features shipped in English only
  across all ten translated languages.
- The settings panel's Done button is legible again in YouTube's light
  theme. A light-theme rule for secondary buttons also matched the primary
  one, painting white text on a near-white fill.
- The Video Hider settings page now follows the light theme instead of
  rendering its cards, tab strip and input as dark panels inside a light
  window.
- The settings panel now runs its own module instead of an inline copy of
  itself. The module registers after the main script loads, and the first
  lookup cached the not-yet-registered result for the rest of the session,
  so every panel came from a duplicate that had to be kept in sync by hand.
- Popup Schema Overview editors now read a setting's effective value rather
  than raw storage. Because only changed settings are stored, focusing and
  blurring a text or JSON field on an untouched setting could save an empty
  value over a non-empty default, and ticking one checkbox in a list could
  drop every default entry it did not tick.
- The first click on an untouched default-on switch in the Schema Overview
  now turns it off instead of silently rewriting the value it already had.
- The missing-permission banner now checks every feature in the schema, so a
  default-on feature that needs an optional host grant is no longer invisible
  to it.
- The captions mirror in the player dock now binds the watch player's
  subtitles button instead of whichever player appears first in the
  document, so it can no longer toggle captions on the inline preview player.
- The captions state observer no longer attaches on pages where no mirror
  button is mounted.
- Video Hider processes each card once instead of once per matching host
  element, halving the scan cost on feeds that nest a lockup inside a rich
  item renderer.
- A quick-settings toggle whose rollback throws no longer leaves its card
  permanently disabled.

---

## [4.58.6] (2026-08-10)

### Fixed

- Video Hider now renders an always-visible red hide button in the top-right
  corner of supported thumbnails instead of keeping the control transparent
  until a card-specific hover rule matches.
- Quick-hide discovery now also covers current rich-grid and playlist card
  hosts, and recognizes a thumbnail element when it is itself the scan target.

---

## [4.58.5] (2026-08-10)

### Fixed

- Video Hider thumbnail hide buttons now work with YouTube's modern
  `yt-lockup-view-model` cards, including hover visibility and thumbnail
  placement.

---

## [4.58.4] (2026-08-10)

### Fixed

- Video Hider quick controls now persist and remain enabled instead of reverting after the setting is applied.

---

## [4.58.3] (2026-08-10)

### Added

- Added a **CC** control to the video player menu for toggling closed captions.

### Fixed

- Video Hider can now be enabled and remains enabled after its settings are saved.

---

## [4.58.2] (2026-08-09)

### Fixed

- **"SponsorBlock: unexpected response" no longer appears over ordinary
  videos.** The hash-prefix `skipSegments` endpoint answers `404` for any
  prefix with no submissions, the normal result for most videos, not an
  error. It was treated as a failed request, so the lookup failed over to the
  mirror host, spent a second request, and surfaced the mirror's reply as an
  in-page degraded-state pill. A 404 is now answered as an empty segment list,
  cached, recorded as a success, and does not trigger failover. Genuine errors
  still fail over and still report.

### Changed

- **The in-page degraded-state strip only shows states you can act on.**
  A revoked host permission ("host access needed, re-enable in Settings")
  still surfaces immediately. Rate limits, transient server errors, stale-cache
  fallbacks and malformed payloads recover on their own, so pinning them to the
  corner of every watch page was noise, they now go to the diagnostic log and
  the popup's External API Health card only. Enabling **Debug Mode** restores
  the full strip for triage. `describeDegradation()` carries a new `actionable`
  flag so every surface makes the same call.

---

## [4.58.1] (2026-08-09)

### Fixed

- **Hide Collaborations no longer hides a third of the subscriptions feed.**
  The feature decided which cards were collaborations by scraping
  `youtube.com/feed/channels` for the subscription list and hiding every card
  whose byline was missing from it. It read only the first shelf of the first
  section of that page and never followed a continuation, so on any account
  with more subscriptions than the first batch the rest were treated as
  unsubscribed. On a real feed it hid **32 of 102 cards across 21 subscribed
  channels**, ordinary uploads, while leaving both genuine collaborations
  visible, because a collaboration byline ("X and 2 more") carries no `/@handle`
  link and so failed open. The feature defaults ON, is scoped to the
  subscriptions feed, and is independent of Video Hider, so turning Video Hider
  off did not stop it.

  The scrape is retired. Detection now keys on `yt-avatar-stack-view-model`, the stacked-avatar cluster YouTube puts on multi-creator uploads, which is
  structural, locale-free, local, and needs no network request. Verified
  against a captured feed: exactly the 2 collaboration cards hide, the other
  100 stay.

- **A misfiring feed filter can no longer hide the feed silently.** The
  collaboration pass now refuses to act when it would hide more than 25% of a
  feed of 8 or more cards, reveals everything it had hidden, and records the
  refusal to the diagnostic log. Failing open is the safe direction: at worst
  the feature does nothing. The absence of that guard is what let the previous
  implementation run at 31% of the feed with no visible symptom.

- The userscript copy of the feature called `cardNode.remove()`, destroying
  cards outright with no way to restore them. It now shares the extension's
  class-toggle behaviour and its whole-section (`ytd-item-section-renderer`)
  hide target is gone.

---

## [4.58.0] (2026-08-09)

### Fixed

- **The Video Hider list manager is reachable.** Settings now carries a Video
  Hider destination in the sidebar, next to Content, holding the pane that
  restores or deletes individual hidden videos, drops allowed-video exceptions,
  and unblocks channels, with per-entry and clear-all actions, each undoable
  from a toast. The pane itself has existed since v3.0.0 but was never mounted
  in either the peeled settings-panel module or the ytkit.js fallback, so the
  three stores it manages (`ytkit-hidden-videos`,
  `ytkit-video-hider-allowed-videos`, `ytkit-blocked-channels`) had no removal
  surface at all, and the Manage action on the hide/block toasts navigated to a
  tab that did not exist. Its sidebar count reflects stored entries rather than
  enabled toggles, and selecting it re-reads storage so the lists cannot show a
  snapshot from when the panel was built.
- **The settings-overlay smoke covers the list pane.** `CATEGORY_PARITY_CHECKS`
  measured every pane against the feature-grid contract, which a stored-list
  pane can never satisfy; it now applies a header/tablist/rendered-content
  contract to that pane instead of exempting it. Verified by baiting the pane
  to render nothing and confirming the gate fails.

### Performance

- **Normal YouTube pages now inject a thin runtime bootstrap.** The former
  document-idle content-script graph is loaded through a guarded dynamic module
  loader, with persisted-setting and route gates for deferred feature modules;
  live chat and the MAIN-world bridge keep their existing scoped bundles.
- **Startup budgets now exercise captured YouTube surfaces.** The headless
  benchmark prefers the local watch and feed MHTML captures, runs a bounded
  navigation/DOM session, and gates heap growth and mutation-observer time
  alongside parse and first-feature paint, with a deterministic fallback when
  ignored captures are unavailable.

### Features

- **Photosensitive Flash Protection can now dim flashing video locally.** An
  opt-in requestVideoFrameCallback sampler compares tiny frame-luminance
  readbacks against a bounded threshold, shows an in-player warning, and
  fails closed after repeated readback or CPU-budget failures.
- **Video Hider can explain hidden cards.** An opt-in setting leaves a localized
  placeholder beside each hidden card naming the local rule that matched, while
  preserving remove/restore behavior and userscript parity across all 11 locales.
- **SponsorBlock and DeArrow can fail over between approved API hosts.** The
  canonical HTTPS host and a bounded mirror are selectable in settings; one
  failed or malformed response triggers a single mirror attempt, and external
  API health now identifies the host that answered.
- **DeArrow can show both title sources.** An opt-in paired-title mode keeps
  the original title visible beneath the crowdsourced replacement on cards and
  watch pages, with teardown restoring YouTube's native title state.

### Changed

- **Full Settings now use the imagegen-guided Command Deck across all ten menu
  pages.** Each category opens with a mission card, enabled/item counts, and
  three live preference summaries; controls are organized into full-width
  semantic sections with visible enabled rails and nested dependency branches.
  The modular extension and userscript fallback share the same responsive,
  light-theme, and RTL visual contract.

## [4.57.0] (2026-08-06)

### Fixed

- **The watch-time dashboard explains itself when there is nothing to show.**
  With no tracked days it rendered 30 zero-height bars and four zeroes, a flat
  axis that reads as a broken chart rather than an empty one. It now says the
  tracker is off, points at the setting that turns it on, and notes the data
  never leaves the device, in all 11 locales.
- **Installing and never clicking the toolbar icon is no longer a silent
  no-op.** The whole onboarding flow ran only from the popup, so a user who
  installed Astra Deck and went straight to YouTube got nothing. A fresh
  install now stages an onboarding sentinel and badges the toolbar action, and
  opening the popup clears it. Updates, extension or browser, deliberately do
  not re-trigger it, and a reinstall over an already-onboarded profile is left
  alone.
- **A corrupt settings backup no longer reports the JSON parser's own error.**
  Picking the wrong file surfaced "Import failed: Unexpected token < in JSON at
  position 0", a byte offset, which tells you nothing about which file to
  choose, while every other import failure path in the popup had hand-written
  copy. It now says the file is not an Astra Deck backup and names the
  `exportVersion` field a real one carries, in all 11 locales. The raw parser
  error still goes to the console for diagnostics.

- **Five userscript controls no longer throw when clicked.** Import,
  import-Undo, YouTube Takeout import, companion install-assist and
  copy-install-command each called a method the userscript never defined, so
  every one of them raised `TypeError` for every Tampermonkey/Violentmonkey
  user from 2026-07-09 through the published v4.50.7. The bundled settings
  panel was faithful to its extension source; the surrounding hand-maintained
  monolith simply had no such methods. All five are now implemented against
  the userscript's own storage and download helpers.
- **Importing an empty or unrecognised backup no longer wipes your settings.**
  The guard meant to reject a settings-less legacy import tested
  `exportVersion < 2`, but a legacy export carries no `exportVersion` at all
  and `undefined < 2` is false, so `{}` sailed through, spread over the
  defaults, and reset every setting while reporting success.
- **Settings import in the userscript is now transactional.** It shares the
  extension's snapshot/rollback/undo engine rather than a second inline
  implementation, so a failed import restores the previous state and Undo
  works. Re-importing the same Takeout file no longer double-counts watch
  seconds.

- **README claims now resolve against the tree.** It said 10 bundled UI locales
  against 11 (and contradicted itself further down), cited a competitive matrix
  in `ROADMAP.md` that no longer exists, told readers to `pip install pip-audit`
  for a companion that moved to its own repository, referenced an
  `npm run audit:python` script that is not in `package.json`, promised an
  attached CRX the last two releases did not ship, and carried a `repositoryN`
  typo. The Languages section now also says what it never did: the 11 locales
  are extension-only, because the userscript bundles no locale catalogues.
- **The README no longer documents a Firefox install that cannot work.** It
  told every reader to use `about:addons` → "Install Add-on From File", which
  Firefox Release and Beta reject outright because the released XPI is
  unsigned, the build copies the Firefox ZIP to `.xpi` with no signing step,
  and the shipped v4.56.0 artifacts contain zero `META-INF/` entries. The
  Firefox section now names the three real options (userscript, temporary load
  via `about:debugging`, or a permanent install on Developer Edition / Nightly
  / ESR with `xpinstall.signatures.required=false`), and the compatibility
  table no longer calls this "Fully supported". `INSTALL.md` was already
  correct.

- **`npm audit` is clean at every severity again.** The one standing HIGH
  (`js-yaml` 4.3.0, CVE-2026-59870 quadratic CPU) reached the tree only through
  the lint toolchain, `web-ext` -> `addons-linter` -> `eslint`. Bumping
  `web-ext` 10.4.0 -> 10.6.0 resolves it to the patched 4.3.1; `ws` moves
  8.21.0 -> 8.21.2. The `brace-expansion` override also relaxes from an exact
  `5.0.9` to `^5.0.9`, matching its two sibling overrides: that package has
  taken six advisories in 14 months and an exact pin turns each new one into a
  manual edit rather than an install.
- **Video Hider's Movies and Auto-dubbed filters now work outside English.**
  `isMovie` and `isAutoDubbed` were the last two of the six type predicates
  still matching English metadata only, so both were permanently false on 10 of
  the 11 shipped locales, the toggles appeared to work and filtered nothing.
  Both now carry the same ES/DE/FR/IT/PT/RU/JA/KO/ZH/AR alternations their
  siblings have.
- **All six Video Hider type predicates were dead on Korean.** The metadata
  normaliser ran NFD and stripped combining marks so patterns could be written
  unaccented, but NFD also decomposes every Hangul syllable into conjoining
  Jamo, which are letters rather than marks, so `\p{M}` left them decomposed and
  no precomposed Korean literal could ever match. `isLive`, `isUpcoming`,
  `isMix` and `isPlaylist` had shipped this way since they were localised; the
  fixture test simply had no Korean row. The normaliser now re-composes, which
  cannot restore the stripped accents.
- **The store-safe build no longer asks for `cookies` or `nativeMessaging`.**
  The profile split rewrote host permissions, optional host permissions, CSP and
  web-accessible resources, but never `permissions`. So the store-safe artifact
  declared two of Chrome's most review-sensitive permissions while stripping
  every loopback origin that consumes them: it requested capability it could not
  exercise, and the store rationale document justified both to reviewers on that
  false premise. Both serve the local companion alone, whose origin is
  GitHub-full. store-safe now ships `storage`, `unlimitedStorage`, `downloads`,
  `sidePanel` and nothing else, pinned by a test; GitHub-full is unchanged.

### Added

- **`--no-crx`, cut a release without a CRX, and without the maintainer key.**
  A release build with no key aborted in `resolveCrxSigningConfig` before
  producing anything, which made the key look like it gated the whole release.
  It never did: self-hosted CRX installs are Linux-only on modern Chrome and
  the last two published releases shipped no CRX at all.
  `npm run release:prepare:no-crx` now builds ZIP / XPI / userscript / SBOM /
  manifest / `SHA256SUMS` and passes readiness in one command with no key
  present. The build records `crxSigningMode: "none"`, and the readiness gate
  confirms `build/` really contains no CRX rather than taking the flag's word
  for it.
- `npm run check:userscript-symbols`, a gate that resolves every
  `<singleton>.<method>()` call made from the userscript's bundled modules
  against the monolith that has to define it. The byte-for-byte bundle parity
  check could not catch the defect above, because the bundle was correct and
  its callees were missing. The singleton scope is derived from the monolith
  itself rather than hand-listed, so a new singleton is covered automatically.

## [4.56.0] (2026-08-06)

### Changed

- **The settings panel is no longer painted on near-black.** `--ytkit-v3-bg`
  was `#090e14`, and the panel shell, the nav rail, the header, the content
  column and the footer all used it. With no elevation anywhere and
  `rgba(220,230,242,0.10)` hairlines between rows, a 57-item category read as
  one undifferentiated slab. There are now three planes, the rail sits below
  the content, the settings table sits above it, and the borders came up to
  match, because a hairline tuned against black disappears against anything
  lighter. The light theme gained the same two planes.
- **An enabled setting looks enabled.** `.ytkit-card-enabled` was
  `background: transparent; box-shadow: none`, the state had no visual
  treatment at all, so in a 57-row category the only signal that a feature was
  on was its switch, at the far right of a 1300px row. Enabled rows now carry a
  tint and a leading accent rail, using the same idiom the active nav button
  already uses. The rail is a `::before` with `inset-inline-start`, so it flips
  in RTL, and it does not shift the row's contents.
- **Every category shows its enabled/total count**, not only the open one.
  The counts existed but were `display: none` on all but the active row, so
  finding which category held your settings meant clicking through all ten.
- Row hover went from `rgba(255,255,255,0.018)` to `0.045`, the old value was
  not perceptible on the surface it sat on.

### Added

- `npm run probe:panel-colors` reports the computed background of each panel
  surface from a real headless render, and which stylesheet supplied it. The
  panel's CSS is spread across five `appendStyleSheet()` layers, two injected
  lazily on first panel build, so source order in `ytkit.js` is not cascade
  order at runtime and reading the file tells you nothing about what wins.

### Fixed

- Two source pins in `settings-visual-system.test.js` were written as lazy
  `[\s\S]*?` scans over the whole file, so they matched text from unrelated
  rules and passed whatever the enabled-card rule actually said. Both are now
  bounded to their rule block, and both were verified to fail against the
  previous design before being kept.

## [4.55.0] (2026-08-06)

### Changed

- **Theater Split now collapses only from the comments column.** Scrolling up
  while the pointer happened to rest over the video threw the split away
  mid-read, it had its own 3-tick collapse trigger on the player. That
  trigger is gone, along with the equivalent swipe-down-on-video gesture and
  the collapse hidden in the forwarded-touch path. A wheel or swipe over the
  player still scrolls the comments column, in both directions; it just cannot
  dismiss the split any more. Collapse is owned solely by the comments pane:
  scroll it back to the top, past the title card, and keep pulling up.
- **Quick Links dropdown footer redesigned.** Edit and Settings are icon-only
  controls, but the footer was a two-column `1fr 1fr` grid with
  `align-items: stretch`, and both buttons also carry `.ytkit-ql-item`
  (`flex: 1 1 auto`), so each was drawn as a half-width, 34px-tall slab
  holding a 12px glyph. They are now 28px square icon buttons in a
  right-aligned cluster, with a hover surface and a light-theme lane.

## [4.54.1] (2026-08-06)

### Changed

- **Audio-only mode now works on live streams.** v4.54.0 excluded them, which
  was doctrine inherited from the buffer-target feature rather than a reason
  that applied here: that feature skips live because changing the buffering
  goal breaks live latency, while pinning a quality has no such hazard, YouTube offers quality selection on live streams itself. A multi-hour stream
  is the longest, most expensive session a viewer has, so it is exactly where
  a bandwidth saver earns its keep.

## [4.54.0] (2026-08-06)

Five new features, sourced by diffing the top-voted open feature requests of
ImprovedTube, Enhancer for YouTube and Control Panel for YouTube against
Astra's own settings. Astra already shipped roughly 90% of what their users
are still asking for; these are what survived that diff.

### Added

- **Configurable buffer target.** The Buffer / Preload toggle pinned the
  player to a hardcoded 20 seconds, which does not survive a tunnel or a rural
  uplink. It is now a slider from 5 seconds to 10 minutes. The most-upvoted
  open request on ImprovedTube (#581) asks to buffer the whole video; the same
  thread records browsers failing on the largest ones, so the ceiling is real
  rather than unbounded. Changing it applies to the video already playing.
- **Audio-only mode.** Collapses the video and asks the player for the
  cheapest stream it has, so a watch page costs roughly what a podcast does.
  YouTube exposes no true audio-only stream to extensions, so the pill states
  which you actually got, "Audio only" or "Audio mode · lowest quality", and the feature never claims one it did not get. Live streams are left
  alone, and disabling hands the quality pin back instead of leaving the
  player at 144p.
- **Comment translation.** A Translate link under comments that are not
  already in your language, built on Chrome's built-in on-device Translator.
  Nothing is sent to a server, no API key is needed, and the extension gains
  no host permission. The original text is stashed and restored verbatim, and
  a browser without the API says so on the link rather than failing quietly.
- **Cross-tab Picture-in-Picture handoff.** Popping out in a second tab left
  the first still playing into the same speakers. A tab claiming PiP now
  announces it and the previous holder pauses and clears its state. All three
  PiP entry points participate, and a browser that denies site-data APIs
  degrades to the previous behaviour.
- **UI font.** A curated typeface list including a high-legibility option, as
  a select rather than a free-text field, an arbitrary font-family is a CSS
  injection surface, and Custom CSS already exists for that. The player is
  deliberately untouched.

### Changed

- **"Disable Loudness Normalization" is now "Keep Volume At Full."** It never
  disabled loudness normalization and could not: the gain runs in a Web Audio
  node neither world can reach, and the MAIN-world bridge its comment pointed
  at was never built. What it does, stop the player volume drifting below
  100%, is now what it says.

### Notes

- Embedded YouTube players on third-party pages were evaluated and rejected;
  the reasoning is in RESEARCH.md. Driving YouTube's own Stable Volume toggle
  and the userscript-tier competitive survey are tracked in Roadmap_Blocked.md
  with the specific evidence each needs.

## [4.53.0] (2026-08-06)

Second half of the audit-backlog drain: every remaining P3 finding. ROADMAP.md
is now empty, what is left is operator-gated and tracked in Roadmap_Blocked.md.

### Fixed, features that were inert or wrong on 10 of 11 locales

- **Five features identified YouTube's own controls by matching English words.**
  Comment sort, auto-like, Watch Later quick-add, Not Interested and precise
  view counts were inert everywhere else, and comment sort was worse than
  inert, re-opening the sort dropdown every ~2 seconds for the whole session
  because nothing matched and nothing closed it. Each now reads the Polymer
  data YouTube exposes (iconType, playlistEditEndpoint, subscribed,
  subMenuItems), with the text test kept as a fallback. Not Interested also
  retries, because menu items render asynchronously and the old
  next-animation-frame lookup usually missed even in English while the card
  hid locally anyway.
- **Every Cyrillic comment was classified as Russian**, both arms of the
  language detector's ternary returned `'ru'`. Ukrainian, Serbian and
  Macedonian are now distinguished and anything else reports unknown, which
  the caller fails open on instead of hiding.
- **The whole "search" scope of the list feed layout was inert**: search
  results render under `ytd-search`, not `ytd-browse`.

### Fixed, Polymer node recycling

- Hide Watched Videos stamped a permanent marker, so a recycled card stayed
  dimmed or hidden over an unwatched video, and a card read before its resume
  overlay hydrated was never re-checked.
- The loudness clamp bound the first `<video>` element forever, so it stopped
  working after YouTube's first element swap and teardown detached from the
  wrong node.
- The comment filter's checked stamp carried only the rules hash, so a
  recycled thread kept the previous comment's verdict.

### Fixed, twenty-one small correctness defects

Channel-page redirects mangled `?bp=` query strings and reassigned the same
URL on every load; the settings-rollback toast asked for a colour named
"error" and rendered a neutral, polite Notice instead of an alert; disabling a
persistent control left its wrapper and a Restore chip behind; remaining-time
double-counted overlapping SponsorBlock segments and could render "(--0:05)";
the statistics dashboard credited a pinned background tab 24/7; per-channel
speed memory recorded rate changes made by other features, so the music lock's
forced 1× deleted the channel's saved speed; hovering a thumbnail paused
playback in other tabs; "Load More" cleared inline styles but not the
attribute that did the hiding; the buffering goal was never handed back on
disable; a storage preload resurrected keys deleted mid-flight; a transcript
snapshot restore could commit a wipe plus a partial restore; settings
broadcasts skipped youtube-nocookie.com and youtu.be tabs; a DeArrow channel
override was written under a key no feed card could match; the dislike pill
never re-armed on a cold load; the playlist enhancer read a CSS pixel width as
a watched percentage; the handle revealer fired one uncapped credentialed
fetch per commenter; and dual captions accepted the previous page's response,
looped forever on mount failure, and compared the browser locale instead of
the caption track on screen.

### Fixed, settings search

The search field's icon declared a left offset while statically positioned, so
it sat in flow beside an input that was never sized. The input stopped at its
intrinsic width while the container painted its background across the header,
and the placeholder read "Search settings, pages, co" in every rendered state.

### Added, gates that can fail

- **A light-theme lane for injected surfaces.** Every theming defect in this
  audit shared one root cause: nothing checked injected CSS against YouTube's
  light theme. `npm run check` now fails when a surface paints near-white text
  with no `html:not([dark])` rule, and when a surface that had one loses it.
- Release readiness cross-checks `release-manifest.json`'s own per-asset
  hashes against the files and `SHA256SUMS`.
- Five test pins asserted `indexOf(a) < indexOf(b)` without checking that `a`
  existed, so each passed exactly when the code it guarded was deleted.
- New coverage for the Navigation API's pre-commit event shapes and for the
  Shorts daily limit's local-midnight rollover.

### Changed

- MAIN-world scripts no longer assign `module.exports` in the page's global
  scope; the popup drives its companion-update buttons from one predicate
  instead of two; the side panel honours its own bare-`chrome` fallback; three
  `sidebar.html` i18n keys were realigned with their side-panel twin; and the
  storage manager's unload guard is module-scoped, which is what its comment
  always claimed.

## [4.52.0] (2026-08-06)

Audit-backlog drain: every P0/P1/P2 finding from the 2026-08-06 deep audit,
plus the quicker P3s. Behaviour fixes first, then the gates that let them ship.

### Fixed, features that were silently inert or wrong

- **Comment Filter never filtered lazily-loaded comments.** Its mutation rule
  was registered as a broad rule, whose dispatcher passes `document.body`, but
  the callback iterated its argument as MutationRecords, so it threw on every
  mutation batch, before the rescan, and flooded the diagnostics ring. Now a
  scoped rule, which is the one that receives the added elements.
- **Bulk unsubscribe could report success without unsubscribing**, then delete
  the channel's 30-day recovery record. Success now requires either a confirmed
  unsubscribe dialog or the control flipping away from its unsubscribe label;
  the confirm step no longer accepts YouTube's generic `#confirm-button`, which
  is shared with clear-watch-history and delete-playlist.
- **Hide Collaborations (default on) was inert after any SPA navigation**, it
  declared no page scope, so landing on Home and clicking Subscriptions left it
  dormant all session. It also removed cards outright, so a truncated
  subscription fetch destroyed real videos; hiding is now reversible.
- **SponsorBlock highlights never rendered.** `poi_highlight` is a zero-length
  point marker and was filtered out before reaching the progress bar.
- **Preset recipes did nothing in the tab that toggled them** (Low Power, Feed
  Triage, Privacy, Researcher, Power User, Focus): they mutated settings in
  place, which defeated every reconciliation path, so no feature started or
  stopped until a reload.
- **Volume wheel was pinned to 45-55%**, it read the volume from a MAIN-world
  player API invisible to the content script and fell back to a literal 50.
- **Repeat Takeout imports double-counted watch time**, compounding on each
  import.
- **Two auto-dismiss features clicked any open confirm dialog**, so a
  user-opened destructive confirmation could be auto-accepted.
- Quick Links deletion destroyed entries stored beyond the ten-item cap; the
  Video Hider interstitial's Unblock left the channel's cards hidden; the
  Reaction Spammer fallback ignored the configured interval floor; the
  subscription-groups fallback lost the frozen NEW-badge map and never
  content-type-filtered infinite-scroll cards.

### Fixed, accessibility, theming, and copy

- **Closed captions no longer ship hidden.** The default hidden-player-controls
  set included `captions`, which hides the subtitle text overlay itself, so CC
  did not render on a fresh install. `fullscreen` is out of the default set too,
  and content warnings are no longer auto-accepted.
- **Default-on injected chrome is legible on YouTube light theme**: the
  watch-page restyle, thin scrollbar, Download / Hide All buttons and the
  masthead quick-link launcher were white-on-white. Chat-style comments,
  video notes, the DeArrow chip, the AI buttons and early.css followed.
- **The watch-time dashboard is a real dialog**, role, modal, labelled close,
  Escape, focus restore, and no longer overflows below ~700px.
- Eleven template messages shipped a literal ellipsis where their substitution
  token belonged ("…% complete."); the flagship injected controls and preset
  toasts were English-only. All are catalogued and translated in ten locales.
- Toast dismissal fades again, and toasts re-enter the top layer above the
  settings panel; the install prompt and download progress card go with them.

### Fixed, gates that could not fail

- The shipped userscript bundled a stale core module through three releases;
  the "verbatim contents" test only checked one substring per module. Both the
  drift gate and that test now rebuild the bundle and compare byte for byte.
- `check-i18n` validates that every `{token}` a caller substitutes exists in
  every locale; `bench-startup --check` gates while a bare bench reports;
  `generate-release-manifest` rejects unknown flags; the data-flow origin match
  no longer succeeds by string coincidence.
- The release checklist, native-messaging doc, CODEOWNERS and the blocked
  tracker no longer point at files the companion split removed.

## [4.51.4] (2026-08-06)

### Changed

- **Astra Downloader moved to its own repository**
  ([SysAdminDoc/AstraDownloader](https://github.com/SysAdminDoc/AstraDownloader)).
  It was a Python desktop program living inside a browser-extension
  repository; it is now a product with its own releases, tests, and
  documentation. Its 204 commits of history moved with it. This repository
  keeps only the extension side of the contract.
- **The in-page install prompt no longer points at a pinned release tag.**
  It pointed at `Astra-Deck/releases/download/v4.50.7/AstraDownloader.exe`,
  because newer extension-only releases stopped carrying the executable and
  `releases/latest/download` could not resolve it. It now resolves through
  `AstraDownloader/releases/latest/download`, which cannot go stale. The
  userscript carried the same hardcoded URL and was fixed with it.
- The Astra Downloader companion setup section in the README is now a pointer
  to that repository rather than a second copy of its documentation.

### Added

- **Release gates that refuse to republish the companion.** Publishing a
  second, independently versioned `AstraDownloader.exe` behind one update
  check is how installs previously ended up four versions stale. The
  executable is no longer an expected release asset, so a staged copy is
  reported as unexpected, and `npm run release:readiness` fails if it appears
  in `build/` (`companion-not-republished`) or in the release manifest
  (`companion-not-manifested`).
- The port catalogue's shape, the ordered port list and the loopback host, is pinned here as well as in the companion repository. The two copies of
  `scripts/companion-port-catalogue.json` are the contract; a reordered list
  would otherwise satisfy every consumer assertion while breaking probe order.

### Removed

- `astra_downloader/`, `pytest.ini`, the Python dependency audit and
  catch-reason gates, the companion licence inventory and release staging
  scripts, the companion GUI and yt-dlp smoke scripts, the translation
  builder, and `docs/yt-dlp-cookie-threat-model.md`. Their tests moved to the
  companion repository rather than being deleted.
- Companion components from the release SBOM, which now describes the npm
  dependency graph only. The companion carries its own inventory.

## [4.51.3] (2026-08-05) (Astra Downloader v1.9.1)

Audit-driven pass over the v1.8.0 any-site download work and the v1.9.0
sign-in store.

### Fixed
- **A `skipped` download was invisible.** The companion bucketed "recent"
  against a hardcoded status tuple, so a download that wrote no file appeared
  in no section at all, the silent outcome the status exists to expose. It now
  reads `DOWNLOAD_TERMINAL_STATES`, offers a Retry, and notifies from the tray
  with the reason.
- **The extension called every skipped result "Already Downloaded"**, copy
  from the download-archive feature deleted in companion v1.3.0, which v1.8.0
  gave the opposite meaning. Retired across all 11 locales in favour of
  "Nothing Downloaded"; the progress bar no longer fills to 100% for a run that
  produced nothing.
- **The userscript poller never terminated on `skipped`** and polled forever.
- **Keyboard focus was invisible** on ghost buttons, the primary button, and
  every checkbox: Qt gives `QPushButton[class="…"]` the same specificity as
  `QPushButton:focus`, so the class rules silently won. Measured at zero pixel
  change before, visible after.
- **Remote video titles rendered as rich text.** Qt's default AutoText parsed
  metadata as HTML, so a title containing an `<img>` tag made the companion
  fetch a remote URL. All labels now pin PlainText.
- **The site-login index is written atomically** like every other companion
  store, and a failed index write no longer strands a jar holding a live
  session with no way to remove it.
- **Single videos no longer land in a folder named `NA`**, playlist markers
  match whole path segments, and the folder falls back through `playlist_id`.
- `check-versions` now enforces `docs/architecture.md`'s version claims, which
  it listed but never checked.
- Rejected links in a multi-link paste are described in plain language
  ("2 links rejected"), and two different causes are no longer reported as one.

### Added
- **Max file size** control in Settings. It gates every download and produced
  the most common `skipped` result, but had no UI, the only way to change it
  was editing `config.json`.
- **Add sign-in** action on a blocked non-YouTube download, opening the
  Sign-ins page with the site prefilled.

### Changed
- Dev-dependency advisories cleared (`brace-expansion` override 5.0.8 → 5.0.9
  plus lockfile-only bumps); `npm audit` reports 0 vulnerabilities and
  `npm run check` exits 0.
- A stored sign-in resolves in one index read per download instead of two.

### Astra Downloader v1.9.0, Site sign-ins for private and members-only video

Downloading from any site (v1.8.0) only gets you as far as what a signed-out
visitor can see. This adds a per-site session store so X, Instagram, Facebook,
members-only Vimeo, and paywalled video download too.

#### Added
- **Sign-ins page** in the companion. Enter the site address, then either
  **Import cookies.txt** (any browser's Netscape export) or **Read from
  browser**, which drives yt-dlp's own browser cookie reader. Stored sign-ins
  are listed with their cookie count, source, and expiry, and can be removed.
- **`SiteLoginStore`**, one protected Netscape jar per registrable domain
  under `%LOCALAPPDATA%\AstraDownloader\site-logins`, written with the same
  owner-only ACL as the transient YouTube jars.
- **`/site-logins` (GET / POST / DELETE)**, token-authenticated. POST accepts
  extension-shaped cookie records, raw `cookiesText`, or a `browser` to read
  from. GET returns metadata only.
- Downloads attach a stored sign-in automatically when one covers the target
  site; request-supplied cookies still take priority.

#### Security properties
- **One site per jar.** Cookies are filtered to the target registrable domain
  at import, at export, and at write time, importing a whole-browser export
  stores only the site being signed in to. Suffix matching is exact, so
  `notx.com` never matches `x.com`.
- **Write-only for secrets.** No API, GUI view, log line, or diagnostics bundle
  can read a cookie name or value back out.
- **Jars are scoped to their own site at spawn time.** `Download.cookies_scope`
  records which site a jar was built for, and `--cookies` is passed only when
  it matches the URL being fetched, so a request pairing one site's URL with
  another site's cookies sends nothing.
- **A per-download copy** reaches yt-dlp, never the stored file: `--cookies` is
  also a write path, so concurrent downloads for one site would otherwise race
  on it and a CDN redirect could append foreign domains.
- Expired sessions are not presented as live ones; browser profile names cannot
  smuggle yt-dlp's `:`/`+` separators; unknown browsers never spawn a process;
  and the staging jar holding the full browser cookie set is deleted in a
  `finally`, never outliving the import.
- Chrome/Edge/Brave 127+ app-bound encryption is reported as the specific,
  actionable failure it is (yt-dlp #10927) instead of a generic error.

### Astra Downloader v1.8.0, Downloads from any site, not just YouTube

The companion is now a general video downloader. Every site yt-dlp has an
extractor for works from the standalone Quick download box, the clipboard
grabber, and the HTTP API.

#### Added
- **Any public media URL is accepted.** `/download`, `/formats`, `/playlist`,
  and `DownloadManagerCore.start_download()` no longer require a YouTube host.
  Verified end to end against real downloads from Reddit, archive.org, a direct
  `.mp4` (generic extractor), and YouTube.
- **Multi-link paste.** The Quick download box splits a whitespace-separated
  paste into a batch, queues each link, and reports how many were queued and
  which were rejected. Clip ranges still require a single link.
- **`skipped` outcome for zero-exit runs that wrote no file.** yt-dlp exits 0
  when `--max-filesize` rejects every format (a 300 MB item under a 25 MB cap),
  which previously reported "Complete" with nothing on disk. The download now
  reports `skipped` and names the size limit. `skipped` joined
  `DOWNLOAD_TERMINAL_STATES`; the extension's download panel has rendered that
  status since v3.20.7.

#### Changed
- **SSRF control kept, allowlist replaced.** The YouTube-only host allowlist was
  the SSRF boundary, not a product decision, so it became an explicit
  private-network denylist (`media_url_block_reason()` in `config.py`):
  loopback, RFC1918, link-local (incl. `169.254.169.254`), reserved, multicast,
  single-label hosts, `.local` / `.internal` / `.lan` / `.home.arpa`,
  credential-bearing URLs, and non-public TLDs (`127.1`, `0x7f.0.0.1`,
  `2130706433`) are refused with a specific `code` and user-facing reason.
- **Cookies are YouTube-scoped.** `--cookies` is attached only for YouTube URLs.
  The jar was already YouTube-only by content, but `--cookies` is also a write
  path, yt-dlp would otherwise persist another site's session into it.
- **The JavaScript-runtime hard gate applies to YouTube only.** Deno solves
  YouTube's n/sig challenges; no other extractor needs it, so a missing runtime
  no longer blocks a Reddit or X download.
- **Non-YouTube single links download with `--no-playlist`,** so pasting a
  profile or channel link cannot queue a whole collection. YouTube keeps its
  historical `&list=` semantics unchanged. `is_playlist_url()` additionally
  recognises `/playlist`, `/sets/`, `/album/`, `/series/`, and `/collection/`
  paths so real non-YouTube playlists still download in full.
- **SponsorBlock is only requested for YouTube URLs** (its segment data is
  YouTube-only; elsewhere it added a warning line that competed with the real
  failure reason in the output tail).
- Recovered-queue restore no longer drops non-YouTube rows, and failure copy
  that named YouTube is now site-neutral. GUI copy, the clipboard-grabber
  setting, and `docs/yt-dlp-cookie-threat-model.md` were updated to match.

## [4.51.2] (2026-08-03)

### Added
- **Parametric EQ.** The shared MAIN-world audio graph now offers an
  off-by-default three-band low/mid/high EQ with bounded ±12 dB controls,
  live updates, SPA-safe reconnects, and true bypass when disabled.
- **Buffer / preload control.** Watch pages can now opt into a bounded
  20-second VOD buffer target when YouTube exposes the page-owned API, while
  live streams and unsupported player builds remain unchanged and report a
  diagnostic reason.
- **Navigation API routing.** Route dispatch now prefers the platform
  Navigation API when available, keeps YouTube events as a compatibility
  fallback, and remains observer-clean across long SPA sessions.
- **List feed layout.** Home, Subscriptions, and Search can now opt into
  thumbnail-left rows with metadata on the right, including modern lockup
  cards, responsive sizing, and mutual exclusion with Videos Per Row.
- **Multi-uploader filtering.** Video Hider now extracts every credited
  channel from collaboration cards and applies the existing blocked-channel
  key cache and allowlist semantics across the full participant set.
- **Playlist power pack.** Playlist panels now offer duration sorting with
  original-order restoration, bounded per-playlist last-video resume, and an
  explicit persisted auto-skip toggle for entries at least 90% watched.
- **Comment intelligence pack.** Comment filtering now includes localized
  language allowlisting with local fail-open detection, conservative duplicate
  collapse under accessible expanders, and localized author-rule controls.
- **Notification menu controls.** Chronological notifications now support an
  independent visible-count cap and an explicit hide-read policy, with
  loop-safe filtering, bounded settings metadata, and localized controls.
- **Independent AI surface controls.** Watch pages now expose separate Ask AI,
  Gemini, AI summary, and AI context-panel toggles with document-start hiding,
  localized labels, capture-backed selector hooks, and migration of the legacy
  combined setting's explicit opt-out.
- **Shorts daily limit.** Digital Wellbeing now tracks a separate local-day
  Shorts budget with a configurable hard block or five-minute snooze, an
  accessible route-out overlay, and midnight reset behavior.
- **Audio chain completion.** The shared MAIN-world audio graph now includes
  independently toggleable adaptive auto-gain and an 80 Hz high-pass filter,
  with bounded gain control, live updates, and SPA-safe teardown/reconnect.
- **Channel allowlist mode.** Video Hider can now apply channel filtering as an
  explicitly opt-in allowlist, with separate backupable channel storage,
  recoverable settings management, and an empty-list fail-open guard.
- **Client-side mark as watched.** Video Hider now offers an opt-in per-card
  control with capped LRU storage, export/import support, dim-or-remove feed
  behavior, and Undo toasts for both marking and unmarking.
- **Bounded inactive-channel unsubscribe.** Subscription Groups can now apply
  YouTube's unsubscribe action only to the staged stale-channel review list,
  in 25-item sessions paced at 400 ms, while retaining failed items, recording
  per-channel results locally, and exporting the capped session log as JSON.
- **Content-script startup budget.** A headless fixture benchmark now tracks
  parse-plus-init and first-feature-paint medians, and the repository check
  rejects regressions beyond the recorded tolerance.
- **Popover overlay top layer.** Settings, toasts, and download options now
  use feature-detected Popovers with CloseWatcher close handling while
  retaining the userscript and older-browser fallback path.
- **Dual-language subtitles.** Watch pages can now opt into a separately
  selected caption track rendered below native captions, with language
  selection, SPA-safe cue updates, and clean unavailable-track fallback in
  both the extension and userscript.

### Fixed
- **Audio sync offset.** The shared MAIN-world audio graph now exposes a
  bounded, off-by-default -500 ms to +500 ms control, applies positive delay
  changes live through a cached `DelayNode`, and returns to a dry source path
  at zero without rebuilding the media source across SPA navigation.
- **Selector localization hardening.** Watch action and masthead controls now
  resolve through structural selector-pack hooks before any English fallback;
  selector health records fallback misses, and the check suite blocks new
  aria-label selectors outside the pack layer.
- **Companion cold-start recovery.** Every normal and user-facing retry path
  now shares the documented 12-second auto-start poll budget, while the
  fast-fail path for a never-installed companion remains short.
- **UI-copy localization gate.** Watch Later cleanup labels, save guidance,
  channel-age tooltips, and their accessible names now resolve through locale
  keys; the copy gate also fingerprints new direct literals at text, title,
  aria-label, and toast sinks with reviewed brand/format exceptions.
- **Companion port catalogue.** One validated JSON catalogue now generates the
  Python fallback constants, extension probe lists, background allowlists,
  build-profile permissions/CSP, and manifest parity checks.

### Changed
- **Behavioral coverage.** Dedicated download-manager and subscription-group
  suites now pin companion fallback probing, repair guidance, cold-start retries,
  recovery-code copy, group editing, sorting, and import counters.

## [4.51.1] (2026-08-02) (companion v1.7.0)

### Added
- **Scheduled subscriptions.** Astra Downloader now stores channel and playlist
  schedules in a schema-checked `subscriptions.json`, scans on a bounded
  scheduler, and keeps a durable archive so new uploads are queued once across
  restarts. The GUI adds a Subscriptions page, authenticated CRUD/scan routes,
  and Subscription Groups can schedule their channel members from the extension.

### Fixed
- **Companion exception observability.** The release check now rejects
  pass-only Python exception handlers without an explicit reason, and process
  termination/watchdog failures are recorded at warning level.
- **Cookie-jar permissions.** Companion YouTube cookie jars now receive and
  verify an owner-only ACL before any cookie bytes are written; ACL failures
  abort the download with a retryable classified error.
- **Inline theme coherence.** Subscription cards and dialogs now render cleanly in YouTube light mode, shared accent RGB tokens drive utility surfaces, RTL-sensitive margins use logical properties, and bottom-right overlays stack from measured heights.
- **Companion naming.** Download progress, format probing, and full-profile
  welcome copy now consistently identify the helper as Astra Downloader.
- **Undo status copy.** Removed unreachable no-undo branches and their
  obsolete locale catalog entries; recoverable import/reset flows now expose
  only the statuses they can actually reach.
- **Build-tool cleanup.** Removed unused shell and companion-validator bindings
  from the local release tooling.
- **Userscript version integrity.** Release checks now validate the visible
  `YTKit.user.js` `@name` version suffix alongside `@version`.
- **Schema generator safety.** The legacy schema command now delegates to the
  canonical parity check and cannot overwrite the hand-maintained schema.
- **Companion translation freshness.** Release builds now fail closed when an
  unavailable Qt compiler would leave a stale `.qm` catalogue.
- **Firefox native messaging bootstrap.** Astra Downloader now recognizes
  Firefox's registered-host manifest path plus Gecko extension ID argv shape,
  validates it against the installed manifest, and enters the stdio token
  handshake before GUI or single-instance startup.
- **Resume Playback persistence.** Mid-video samples now queue durable storage
  writes on a bounded cadence and force a final flush on `pagehide` and feature
  teardown, so closing a tab no longer loses the saved position.
- **Video Hider type detection.** Live and upcoming checks now inspect only
  badge and metadata rows, so ordinary titles containing those words remain
  visible while genuine live/upcoming cards are still filtered.
- **Video Hider locale parsing.** View and subscriber counts now parse
  localized labels, compact suffixes, grouping separators, and non-Latin
  digits so low-view filters and subscriber predicates work across locales.
- **Video Hider localized card types.** Live, upcoming, Mix, and playlist
  predicates now prefer structural card markers and recognize localized
  metadata across Latin, CJK, Cyrillic, and RTL labels.
- **Video Hider predicate metadata.** Advanced local predicates now receive
  card-derived upload age, Shorts, and members-only values, using `null` when
  YouTube does not expose enough card evidence instead of false zeroes.
- **Transcript AI handoff teardown.** Delayed button injection timers now
  cancel on navigation rescheduling and feature teardown, preventing an
  orphaned handoff control after the feature is disabled.
- **Download filename bounds.** The background filename sanitizer now applies
  its 180-character cap after rebuilding long extension-like tails.
- **Transcript request cancellation.** Abort signals now reject in-flight
  extension requests promptly and cancel retry backoff without crossing the
  runtime message boundary.
- **Cold-start reveal persistence.** Completed downloads now wait for the
  session reveal mirror to hydrate before adding a new pending folder reveal.
- **Cobalt endpoint honesty.** The extension now rejects self-hosted Cobalt
  origins before the fetch bridge and explains that custom endpoints require
  the userscript vehicle.
- **Import recovery visibility.** Undo Import now reconciles its visibility
  from the finalizer even when coordinated rollback fails.
- **Live-chat gate coverage.** The dedicated live-chat loader now receives the
  same ESLint and no-eval enforcement as the other shipped top-level scripts,
  with inventory tests preventing future manifest drift.
- **Player-control SPA teardown.** A-B Loop, fine speed, PiP, loop, subtitle,
  visual-filter, and chapter controls now remove stale DOM elements during
  navigation and sweep orphaned controls during teardown.
- **Watch-time multi-tab merging.** Watch Time Tracker now keeps this tab's
  unflushed seconds as a delta and rebases them over external ledger updates;
  Takeout import and undo remain authoritative replacements.
- **Companion download input hardening.** Non-string format and quality values
  now return CORS-preserving 400 validation responses or restore to safe queue
  defaults instead of raising TypeError.
- **Cookie-less retry cancellation.** Cancelling during the live-stream retry
  spawn window now terminates the newly spawned yt-dlp process immediately.
- **Native-host config ownership.** Browser bootstrap now reads configuration
  without rewriting `config.json`, preventing native-host launches from
  racing GUI settings saves or rotating the active token.
- **History CSV safety.** Exported history cells now neutralize spreadsheet
  formula prefixes so untrusted video titles remain literal when opened.
- **Windows update probe timeout.** Detached companion health checks now have
  a 30-second bound and kill hung staged processes so rollback and relaunch can
  proceed.
- **Folder picker timeout cleanup.** Timed-out folder-picker requests are now
  cancelled and discarded by the GUI bridge instead of opening a later ghost
  dialog.
- **Non-blocking health probes.** Version, ffmpeg-capability, and
  JavaScript-runtime cache locks no longer cover their subprocess work, keeping
  concurrent health/readiness calls responsive during cold probes.
- **Stateless user regex filters.** Comment and video filters now ignore
  global/sticky flags that would otherwise make repeated `.test()` calls skip
  matches.
- **Transcript navigation reset.** Moving to a new video now clears the prior
  translation state so the first Translate action applies to the new transcript.
- **Digital Wellbeing resume.** The break reminder now resumes playback when it
  was the thing that paused an active video, while respecting an already-paused video.
- **Per-channel speed reset.** Returning a channel to the default 1× rate now
  removes its saved override, and SPA navigation saves the outgoing rate under
  the channel that owned the departing video.
- **Focused Mode page scope.** Focused Mode now activates only on watch pages,
  so its masthead and guide rules cannot hide navigation site-wide.
- **Bulk card action teardown.** Interrupted recommendation scrubs now stop
  cleanly and retain a partial local session record; Bulk Hide owns a fallback
  hidden-card rule when Video Hider storage is unavailable.
- **Video Hider quota sweep.** The five-minute quota guard now prunes the real
  top-level hidden-video and blocked-channel stores instead of dead settings
  keys, retaining their newest bounded entries.

## [4.51.0] (2026-08-02) (companion v1.6.0)

### Added
- **Native companion localization scaffold.** The Qt GUI now resolves system
  or user-selected language preferences across the same 11 locale IDs as the
  extension, routes shared labels and controls through Qt translation
  catalogues, and packages compiled `.qm` resources in the Windows executable.
  A deterministic German dashboard render pins the non-English build path.
- **Opt-in clipboard link staging.** Astra Downloader can watch clipboard
  changes for strict YouTube URLs, stage each unique match in Quick download,
  and prompt for review without ever starting a download automatically.
  Non-YouTube content is ignored and the privacy-sensitive watcher is off by
  default.
- **Bounded playlist previews and subset downloads.** Playlist-aware extension
  dialogs can preview up to 200 flat items, choose an explicit subset, and send
  only normalized item indexes to the authenticated companion. The durable
  queue preserves that selection and yt-dlp receives one reviewed
  `--playlist-items` value without exposing arbitrary client flags.
- **Frame-accurate clip downloads.** The extension download dialog and native
  companion now accept start/end timestamps, validate and persist the range,
  download the complete source through the existing safe yt-dlp path, and
  atomically replace it with an ffmpeg re-encode at the requested boundaries.
- **Download history is fully accessible.** The companion and in-page History
  surfaces now search title/filename, filter status/format/saved dates, sort
  newest or oldest, page through the retained 500-row store in bounded 50-row
  slices, show filtered and retained totals, and export all matching rows to
  CSV.
- **Deterministic companion operational-state visual QA.** The Qt smoke renderer
  now captures server startup/online/degraded states, the complete queue and
  recovery lifecycle, history clear/Undo, Settings dirty/error/busy states, and
  900x620 large-font reflow at 2× DPI. Every fixture uses the native whole-window
  backing store, including the real navigation rail.
- **Preferred, descriptive, and original audio now use one MAIN-world player
  bridge.** Language selection prefers an exact BCP-47 match, falls back to the
  primary language, can favor same-language audio description, and reapplies
  safely after YouTube SPA navigation without opening the native settings menu.
- **Mutation-rule health circuits.** Shared broad and selector-scoped mutation
  rules now track route-local invocation and runtime budgets, isolate noisy
  rules behind per-feature circuits, reset on SPA navigation or explicit retry,
  and surface degraded feature IDs in selector-health diagnostics.

### Added
- **Power-efficient codec mode.** A new Codec Selector option asks this device
  which codec it decodes both smoothly and power-efficiently, then prefers only
  that one. When the browser has no answer, rejects the query, or reports every
  supported codec as equally efficient, it changes nothing, YouTube's own
  selection stands.
- **The download dialog can ask what this video actually has.** A "Check
  available" control in the quality row calls the companion's format endpoint
  and strikes out every resolution the video cannot honor, asking for 4K on a
  720p upload, or 480p on a video whose lowest stream is 1080p, previously
  looked like it worked while yt-dlp quietly downloaded something else. A
  selection that stops being valid falls back to Best and says so.

### Removed
- **The unused API limiter no longer loads on every page.** It had no consumers
  since it shipped, and its queue could serialize work regardless of the
  configured capacity and stall permanently on a task that never settled.

### Changed
- **Microcopy pass.** One ellipsis and one dash convention across the interface,
  side-panel labels no longer borrow wording from unrelated surfaces, the
  disabled "Mark all read" control explains that nothing is new, and the
  companion's maintenance copy now describes what it actually does, yt-dlp is
  checked at most every twelve hours (at start and when the queue goes idle),
  and a refreshed ffmpeg replaces the installed copy only after it verifies.
- **Importing subscription groups merges instead of replacing.** An import used
  to delete every group missing from the file, recoverable only through a
  six-second toast. Imports now merge, existing groups and their channels
  survive, imported records win on name and color, and the destructive
  replace-everything path takes a deliberate Shift+click on Import.

### Security
- **The companion update check follows the published Release, not a branch.**
  Whether an update exists was decided by reading the version from `main`, so a
  premature or bad commit could drive update logic before any release existed.
  The version now comes from the newest published Release tag, draft and
  pre-release entries are ignored, the tag shape is validated before it reaches
  a URL, and no release means no update.

### Fixed
- **Failures a PO-token provider would fix now say so.** No token-free client
  covers the whole catalogue, so age-gated, members-only, and SABR-limited
  downloads fail with advice that never mentioned the one thing that fixes
  them. Those failures now name the provider when none is running, and stay
  quiet when one is. Bare `LOGIN_REQUIRED` / `UNPLAYABLE` playability statuses,
  previously unclassified, are recognised as sign-in failures.
- **The cookie-less retry for ended live streams shares one parser.** It ran a
  cloned copy of the progress parser with no test coverage, which had already
  drifted, a late output line could flip a cancelled download back to
  "merging". Both attempts now use the same code, covered by tests for cookie
  stripping, retry progress, and the cancelled guard.
- **Video Insights distinguishes "not looked up" from "not published".** A
  paused, blocked, or failed metadata lookup rendered exactly like a video that
  published no category or tags. The panel now says the lookup did not run and
  marks those fields as unchecked.
- **Custom filter predicates follow JavaScript's `!` precedence.** `!ctx.a ===
  true` was evaluated as `!(ctx.a === true)`, the opposite result for an
  expression written to look like JavaScript. Predicates that relied on the old
  grouping need explicit parentheses.
- **Chat-style comments stop restyling the whole thread on every change.** Each
  batch of new comments re-applied roughly thirty inline styles to every
  comment already on the page; comments that are still styled are now skipped,
  and one whose markup YouTube replaced is detected and restyled.
- **The subscriptions feed says who is ordering it.** With Subscription Groups
  active, the saved feed order stopped applying because the group toolbar's
  Sort owns ordering, with nothing on screen explaining the change. The view
  controls now say so.
- **Three toggles now work outside English.** Hide Create button, the live-chat
  popout entry, and the live-chat subscribe-privacy tooltip were matched by
  English label or sentence text, so they silently did nothing on the other ten
  shipped languages. They now match language-independent markup, keeping the
  English anchors as fallbacks.
- **Watch-time limits count every tab.** Each tab wrote its own absolute daily
  total, so two tabs playing at once overwrote each other and break reminders
  and the daily cap arrived late. Tabs now merge their own counted seconds into
  the shared total and flush them when the tab is hidden or closed instead of
  losing up to half a minute.
- **Watch Later bulk removal can no longer remove the wrong video.** YouTube
  serves every row menu from one shared dropdown; removal waited a fixed
  fraction of a second and clicked whatever it found, which on a slow rebind
  was still the previous row's entry. It now waits for the row's own menu and
  aborts if the menu names a different video.
- **The play queue stays consistent across tabs.** Queue rows now act on the
  video they were rendered for instead of a row position, so an edit made in
  another tab can no longer cause Remove to delete the wrong entry; the pill
  and panel follow other tabs' changes; and two tabs whose videos end together
  no longer both jump to the same next video.
- **Theater Split keeps the player full width after leaving fullscreen.**
  Exiting fullscreen with the split collapsed pinned the player to the pixel
  width the window happened to have, and nothing corrected it on a later
  resize until the split was expanded again.
- **A failed settings-import rollback no longer reports success.** Rollback and
  Undo waited for nothing, so the same storage failure that forced the rollback
  could silently fail the restore while the UI said the previous state was
  back. Both now confirm their writes, and a rejected restore keeps the undo
  checkpoint so recovery can be retried.
- **Settings search no longer makes unavailable sub-settings look available.**
  Searching cleared the dimming on sub-settings whose parent is off while
  leaving them inert, so a matching card looked enabled and ignored every
  click. They now stay dimmed and labelled unavailable while they match.
- **Section Reset and its Undo now cover every setting in the section.** Both
  keyed on the feature id, so features that store under a different key, playback speed, theme, custom CSS and about twenty more, were skipped
  entirely, and only checkboxes were refreshed, leaving dropdowns, sliders and
  color pickers displaying the value that had just been reset away.
- **Settings explains a session-only port fallback.** When the configured port
  is taken at startup the companion binds a fallback for that session; the
  Settings page now says so next to the port control instead of silently
  disagreeing with the dashboard, and the control itself always shows the
  configured port rather than echoing the fallback back into the saved config.
- **DeArrow voting and the peek overlay work again.** The shipping DeArrow
  module never wrote the `data-ytkit-dearrow-uuid` / `data-ytkit-orig-title`
  attributes those two features query, so voting found nothing to vote on and
  holding Alt revealed an empty overlay.
- **Monolith fallback copies match their peeled modules.** The DeArrow,
  SponsorBlock, and Return YouTube Dislike objects in `ytkit.js`, used when a
  feature content script fails to load, had drifted for months. They now carry
  the route-token and lazy-image guards, the self-disarming progress-bar
  observer, anti-adblock detection, skip-timing jitter, API health reporting,
  and the debounced cache persist with an unload flush and teardown guard.
- **Custom filename templates cannot overrun the maximum path length.** Free-text
  expansions (`%(title)s`, `%(uploader)s`, `%(channel)s`, playlist titles) are
  now length-bounded when the template is saved, with the byte budget split
  across the fields a template actually uses and over-generous explicit bounds
  clamped. Previously only the built-in templates were bounded, so a long title
  under a deep download folder failed with an opaque file error.
- **Companion status accessibility.** Sidebar, dashboard, readiness, setup,
  download-progress, settings, and log surfaces now expose descriptive
  accessible names and retain text alongside every color cue. Audited status
  colors meet WCAG AA, and page fades honor the Windows reduced-animation
  preference.
- **Download progress no longer rebuilds the queue UI.** The companion keys
  cards by download ID and patches volatile labels, progress, and recovery
  copy in place. Structural state changes replace only the affected card, so
  scrolling and keyboard focus survive the 500 ms refresh loop.
- **Side dashboard RTL and reflow.** Search controls, empty/timing metadata,
  list spacing, busy indicators, and switches now use logical geometry. The
  rendered accessibility smoke covers Arabic at 200% zoom in both Chromium
  sidepanel and Firefox sidebar shells.
- **Settings Undo is keyboard-reachable.** Actionable toasts join the open
  Settings dialog focus cycle, skip unrelated page controls between DOM roots,
  and remain available until the user activates or dismisses them.
- **Remaining named in-page English surfaces now use the locale catalog.**
  Subscription digest/health, video notes, downloader setup/health/history,
  Settings search/reset/insights, transcript export/translation, bulk actions,
  popup maintenance statuses, and toast chrome resolve through `t()`. Locale
  extraction now covers feature modules, gates missing English keys, and keeps
  Arabic and Simplified Chinese in generated-catalog parity.
- **Popup data recovery now works without an open YouTube tab.** Export writes
  a truthful extension-only backup that marks the transcript index unavailable;
  Import and Reset keep local rollback/Undo guarantees while leaving inaccessible
  YouTube-origin transcript data unchanged and reporting the partial result.
- **Companion first paint no longer waits on executable probes.** The Settings
  maintenance row now renders a checking state immediately and refreshes
  yt-dlp/ffmpeg versions through the existing worker-backed signal after
  `MainWindow` construction.

## [4.50.7] (2026-07-28)

Deep-audit release (companion v1.5.6). Four parallel auditors over the
v4.50.2-v4.50.6 wave; ~20 verified findings fixed across correctness,
security posture, UX, theming, i18n, and release distribution.

### Fixed
- **Session-only port fallback truly session-only.** The bind-conflict
  fallback wrote the fallback port into the shared config dict, and any later
  full-config save (yt-dlp update-check timestamp, ffmpeg setup stamp,
  settings save) persisted it, permanently rewriting the user's configured
  port, the exact bug the v4.50.6 fix set out to prevent. Config now has a
  session-override layer excluded from every save, and an unrelated settings
  save during a fallback session no longer surprise-restarts the server.
- **yt-dlp auto-update no longer races the download that triggered it.** The
  v1.5.4 download-initiated trigger fired before the download was enqueued,
  so the updater passed its idle gate and its binary swap collided with the
  yt-dlp.exe spawned milliseconds later (file-in-use failure + a wasted full
  release re-download). The race-free server-start and queue-idle hooks cover
  staleness on their own.
- **Invalid filename templates are flagged, not silently discarded.** A
  rejected template used to save "successfully" while sanitize blanked it to
  the default naming; the field now shows a clear validation error, and the
  validator additionally rejects broken printf syntax (unclosed `%(field`,
  stray `%`) that previously failed every download with an opaque yt-dlp
  startup error.
- **Completion toasts fire for a taskbar-minimized window**, matching the
  "while minimized" setting label (was hidden-to-tray only).
- **Settings pane header alignment.** The "Enable all" actions block floated
  into the middle column on panes without select-type features (Comments,
  Live Chat, Video Hider) and on every pane during search; it is now pinned
  to the header's end column.
- **Repair prompt stays truthful.** The port-squatter description re-renders
  on every retry/recheck instead of blaming a program the user already
  closed; first-time users see the install prompt again (the retry/install
  mode ternary was always retry on the download path); and with no native
  host and no responding port, the futile 12s "Starting…" poll is skipped.
- **Per-feature reinit debounce.** A range drag and a color input within
  300ms shared one debounce timer (module + monolith), cancelling the first
  feature's pending apply.
- **Monolith RYD fallback cache-clobber** ported from the module fix.
- **/formats concurrency bounded.** Concurrent yt-dlp probe processes are
  capped (2) with a 429 `formats-busy` + Retry-After response, saturating
  format lookups could occupy the whole HTTP worker pool for up to 60s and
  starve /health//status//download.
- **SABR pill via the async readiness probe.** No more cold 5s yt-dlp
  subprocess on the GUI thread during window construction; the pill also
  refreshes after setup installs or updates yt-dlp.
- **Post-save status clear is generation-guarded** so it can't wipe a newer
  "Unsaved changes" indicator written within 3.2s of a save.
- **Test isolation.** The companion suite no longer appends fabricated
  failure lines to the production `server.log`.

### Changed
- **Companion download links point at a release that carries the binary.**
  The v1.5.6 `AstraDownloader.exe` (+ SHA-256 sidecar) ships with this
  release, restoring the companion's `/update` self-update path (the
  `releases/latest` alias had 404'd since v4.47.0 because no newer release
  carried the exe) and retiring the v4.46.4-era pinned installer.
- **Userscript downloader parity.** Cold-start poll window widened to
  8 × 1.5s to match the extension, and port-squatter detection + the named
  repair message ported to the GM implementation.
- **i18n.** Sidebar nav-group labels and the pane-context ARIA label are now
  localized in all 11 locales (were English-only); the ARIA label uses a
  `{category}` placeholder template.
- **Theming.** Nine stale inline companion colors from the superseded
  premium palette snapped to the active quiet-desktop tokens; active
  stylesheet radii aligned to the sanctioned 4/6 scale.

## [4.50.6] (2026-07-27)

### Added
- **Configurable filename template.** A new "Filename template" setting (companion Storage settings) accepts a yt-dlp output template relative to the download folder (e.g. `%(uploader)s/%(title)s.%(ext)s`). Validated against a field allowlist with no path traversal and a required `%(ext)s`; blank uses the default.
- **Download-complete tray notification.** When a download finishes while the
  companion window is minimized to the tray, a one-shot notification is raised
  (toggle in Tray behavior settings, on by default).
- **Configurable simultaneous downloads and retries.** New "Simultaneous
  downloads" (1-10, default 3, previously a hardcoded limit) and "Download
  retries" (0-50, default 10) settings in the companion's Performance settings;
  retries map to yt-dlp `--retries`/`--fragment-retries`.
- **Per-URL format listing (`POST /formats`).** The companion can now report a
  video's real available formats (id, ext, resolution, codec, filesize, has
  audio/video) via yt-dlp `-J`, run under the same extractor + JS-runtime
  conditions as an actual download. Auth + rate-limited + YouTube-allowlisted
  exactly like `/download`; enables a real format picker instead of a static
  quality list.

### Fixed
- **Transient port conflicts no longer rewrite the configured server port.**
  When the primary port is briefly held (e.g. by a stale instance), the
  companion binds a fallback for that session only instead of permanently
  saving it, the user's chosen port is retried on the next start once the
  conflict clears.

### Security
- **`/shutdown` is now POST-only** (was a state-changing GET), aligning with
  safe-method semantics for the loopback API; GET returns 405.

### Changed
- **SABR support status reflects the real yt-dlp binary.** The `/health` `sabrSupport` field and the readiness pill are now derived from the installed yt-dlp's capability (`evaluate_sabr_support`) instead of a hardcoded "limited" string; flips to "supported" automatically once yt-dlp ships the native SABR downloader (PR #13515).
- **Companion tracks the yt-dlp nightly channel by default.** yt-dlp updates now
  run `--update-to <channel>@latest` instead of the channel-locked `-U`, and a
  new "yt-dlp update channel" setting (Nightly/Stable, default Nightly) is in
  the companion's Performance settings. Nightly ships same-day YouTube extractor
  fixes; the monthly stable channel lagged breakage by weeks. Rollback is
  unchanged.

## [4.50.5] (2026-07-27)

### Changed
- **Auto-start the companion on download with a cold-start-safe wait.**
  Initiating a download while Astra Downloader is stopped already fires the
  registered `mediadl://start` protocol to launch it, but the initial attempt
  used the shortest poll window (4 × 1.5s ≈ 6s), too tight for a cold start of
  the 40 MB one-file companion (self-unpack + Qt init + server bind can take
  8-10s). The initial auto-start now waits up to 8 × 1.5s ≈ 12s, so a download
  clicked against a stopped companion reliably starts it and proceeds instead of
  falling through to the install/repair prompt. (Requires the companion to have
  run once so the protocol is registered; the first protocol launch shows a
  one-time browser "Open Astra Downloader?" confirmation.)

## [4.50.4] (2026-07-27)

### Changed
- **yt-dlp now auto-updates from the download path, not just at startup.**
  YouTube regularly breaks older yt-dlp builds, so a companion that stayed
  running for days could go stale between the rare server restarts that were
  the only auto-update trigger. The companion (v1.5.4) now opens the throttled,
  race-safe yt-dlp update window when a download is **initiated** and again when
  the **queue drains to idle** (the race-free moment to swap the binary). The
  updater still stages a sibling copy, verifies `--version`, keeps a
  byte-verified rollback, and only replaces the live binary when no download is
  running, so in-flight downloads are never blocked or corrupted. Check
  throttle lowered 24h → 12h. This keeps yt-dlp current without shipping a new
  extension or companion build: fresh yt-dlp releases land automatically the
  next time the user downloads.

## [4.50.3] (2026-07-27)

### Fixed
- **Downloads silently routed to a stale/legacy companion.** The extension
  probes `127.0.0.1:9751` (the companion's primary port) first and adopted any
  server that answered `/health`. A leftover legacy downloader (e.g. an old
  "YTYT-Downloader" started from a Startup shortcut) could squat that port with
  a months-old bundled yt-dlp, so every download failed even though the real
  Astra Downloader was running fine on a fallback port. `MediaDLManager` now
  records the shadowing server it skips, and the repair prompt names the exact
  port + version and points at Startup apps instead of failing with a generic
  "not installed" message.
- **Companion surfaced benign warnings as the failure reason.** A failed
  download whose output contained only yt-dlp WARNING noise (most notoriously
  "Your yt-dlp version … is older than 90 days") reported that warning as the
  error, masking the true cause. The companion (v1.5.3) now filters benign
  warning/progress lines, falls back to a clear exit-code message, and attaches
  an actionable failure classification (advice + next action).

## [4.50.2] (2026-07-26)

### Changed

- Re-imagined the in-page Settings workspace as a premium control center:
  grouped category navigation, live category preference summaries, visible
  setting glyphs, a contained control canvas, clearer live-apply state, and
  stronger footer actions across desktop, mobile, light, dark, and RTL modes.

### Fixed

- Compact Layout no longer overrides YouTube's reserved playlist/show sidebar
  offset, preventing playlist rows from sliding underneath the fixed playlist
  card on the current `page-subtype="playlist"` layout. Hide Sidebar now also
  re-anchors that fixed card to the full-width page instead of leaving it at
  YouTube's removed 240px guide offset.
- Age-restriction/player-warning endpoints are hidden in their watch-page error
  and title-metadata contexts without globally suppressing the same generic
  endpoint class used by channel and product links.
- The local Firefox lint toolchain now resolves `brace-expansion` to the
  patched 5.0.8 release, clearing the current unbounded-expansion audit finding
  without downgrading `web-ext`.
- The Settings and recovery actions now download the real
  `AstraDownloader.exe` asset from GitHub release `v4.46.4`; the former
  `releases/latest/download` alias resolved against an extension-only release
  and returned an HTML/404 response instead of the executable.

## [4.50.1] (2026-07-23)

Deep engineering + product-quality audit: ~45 verified fixes across seven
commits. Highlights below; the full detail is in the individual commit
messages (6cb68b4, dc86508, 09b2d2d, ea74cd3, 9a9fe31, ef8a532).

### Fixed, correctness

- **hidePlannedLivestreams no longer hides finished premieres.** The
  scheduled-metadata fallback regex substring-matched "Premiered N hours
  ago" (and channel-name bylines via "live in"), permanently hiding
  published videos for every user of the new on-by-default feature. The
  regex is now future-anchored and pinned by regression tests.
- **Six download-adjacent features were dead since v4.49.x**, their anchor
  queries still targeted `.ytkit-download-btn`, a class the download-UI
  canonicalization stopped creating. Download-health pills, Stream Links,
  Cobalt fallback, History, transcript-search, and the VLC/MPV handoff
  buttons attach again.
- **Comment badge styling was inverted**: premium interaction CSS selected
  camelCase data attributes that dataset flags never create, so
  pinned/hearted/linked highlighting was dead and the `:not()` rules hid
  pinned/linked badges on every comment (module, monolith, and userscript).
- **Video Hider could hide the wrong video**: quick-hide buttons captured
  the video id at creation while YouTube re-binds recycled cards on chip
  clicks. Type filters (Mix/Movie/Playlist/Auto-dubbed) matched against
  titles, "How to mix audio" was hidden by Hide Mixes.
- **Theater Split**: hidden placeholder chat frames kept
  `pointer-events:none` after teardown (next live stream's chat
  unclickable); live/vod expand after a standard→live SPA nav left
  `#secondary` hidden (empty chat pane); chat-disabled live streams now
  fall back to comments; a CSSOM `'0'` vs `'0px'` comparison dead-ended
  late-chat repositioning.
- **Companion (Python)**: cancelling a download during the pre-spawn probe
  window let it run to completion unstoppable; benign PO-token WARNINGs in
  the output tail no longer shadow the real failure cause; BtbN
  `n8.x`-tagged ffmpeg builds are now compared against the 8.1.2 CVE floor;
  a stale bgutil provider routes to the token-exempt chain
  (`tv,web_embedded,android_vr`, bare `web` removed) instead of minting
  rejected tokens; the post-setup GUI freeze from on-thread version probes
  is gone.
- **Audio features**: disable→re-enable summed the dry passthrough with the
  rebuilt processing chain (~+6 dB, broken mono/pan); a suspended
  AudioContext could mute playback entirely with no resume path.
- **Return YouTube Dislike**: disabling the feature during an in-flight
  votes fetch overwrote the persisted 500-entry cache with a single entry.
- **DeArrow**: branding fetches pending across a navigation were never
  cached (every nav bumped the destroy generation), re-fetching the same
  videos against the API budget; lazy thumbnails no longer store an empty
  original-src that broke error/disable restores.
- **SponsorBlock**: the player observer now disarms on zero-segment videos
  (it churned on playback ticks all session) and re-renders segments after
  a player chrome rebuild.
- **Core**: three DOMParser-fallback sanitizer bypasses closed (template
  content, control-character schemes, srcdoc); stale-cache health events
  no longer double-notify with a transient error state; mutation-observer
  scheduling state resets on stop; a failed storage flush's backoff is no
  longer cancelled by queued flush callers; the settings color "Clear"
  button actually persists (dispatched `change` where persistence listens
  on `input`).
- **Sidepanel quick-settings** request runtime-optional host grants inside
  the click gesture, on store-safe builds SponsorBlock/DeArrow toggled
  "enabled" while every fetch was rejected for a missing grant.

### Fixed, UX / accessibility / theming

- Toasts stack above the settings panel (panel-fired Undo affordances were
  invisible behind the modal); scrub and Watch Later cleanup report
  honest results (no more green success on zero native removals, and the
  cleanup uses the locale-independent structural menu match); video-notes
  no longer claims "Saved locally." on a failed write.
- Light-theme ports for video-notes, download-health pills, Stream
  Links/History buttons, persistent queue, and the bulk-actions bar (all
  rendered white-on-white or as dark slabs on light YouTube); WL cleanup
  button gains a light variant.
- Keyboard: playlist quick-remove and queue controls gain focus-visible
  reveals/rings; bulk selection count and popup filter results are polite
  live regions.
- Pill-radius house rule enforced in core and feature modules (settings
  switch track, RYD card bar) with a widened hardening gate.

### Changed

- ROADMAP: token-exempt client chain P1 implemented and removed; 20
  verified-but-unfixed audit findings filed as a prioritized backlog.

## [4.50.0] (2026-07-23)

### Added

- **Hide planned livestreams on the Subscriptions page (on by default).** New
  `hidePlannedLivestreams` feature that hides scheduled livestreams and
  premieres, the entries that only show a "Notify me" (set reminder) button
  and "Scheduled for …" metadata instead of a view count. Detection keys on the
  card's "Notify me" action button (with a scheduled/upcoming metadata fallback
  scoped to the metadata rows and thumbnail badge, never the title, to avoid
  hiding a normal video whose title merely contains a word like "premiere").
  The card is hidden **only while it is not live**: once the stream goes live
  YouTube re-renders the card without the notify button, so a fresh feed scan
  reveals it automatically. Scoped to `/feed/subscriptions`, injected via a
  single `.ytkit-planned-livestream-hidden { display: none }` rule driven by a
  scoped mutation rule plus a navigation rule. Extension-only. Verified against
  a captured Subscriptions DOM: 5/5 planned-livestream cards hidden, 0 false
  positives across 104 normal cards, and confirmed the card reappears when the
  hide class is removed (live transition).

### Security

- **Cleared every dev-toolchain advisory without downgrading `web-ext`.** The
  Firefox build/lint tree pulled vulnerable `adm-zip` (<0.6.0), `shell-quote`
  (<=1.8.4), `brace-expansion`, and `js-yaml` transitively; the only
  `npm audit fix --force` route downgraded `web-ext` to `0.0.1`. Since even the
  newest `web-ext` (10.5.0) still ships the vulnerable `fx-runner`/
  `firefox-profile` deps, the fix pins patched `adm-zip@^0.6.0` and
  `shell-quote@^1.10.0` via `overrides` and bumps `brace-expansion`/`js-yaml`
  in place. `npm audit` now reports 0 vulnerabilities (production and dev),
  `web-ext` stays at 10.4.0, and `check:firefox` lints clean.

### Changed

- **Astra Downloader now uses a quieter four-page desktop system.** Dashboard,
  Downloads, History, and Settings follow the same imagegen-guided graphite
  layout with readable 12-14 px supporting type, a compact rail and headers,
  line icons, semantic state dots, and hairline grouping in place of stacked
  outlined cards and status pills.
- **Operational pages prioritize the next useful action.** Dashboard condenses
  service health into one control band, an inline readiness list, and a metric
  strip; Downloads and History use concise borderless empty states and History
  now exposes its future row columns before data arrives.
- **Companion empty-state glyphs rasterize at native size.** The Downloads and
  History "nothing here yet" icons were drawn on an 18 px grid and upscaled 2×,
  reading slightly soft; `make_line_icon` now accepts a target size and scales
  its geometry and stroke so the 36 px glyph renders crisply.
- **Companion Settings is a dense document form.** Section labels occupy a
  stable left column, helper copy is reduced to one useful line, and controls
  are grouped with separators instead of container boxes.

### Added

- **Downloads fall back to token-exempt YouTube clients when no proof-of-origin provider is running.** YouTube now requires PO tokens for the default `web`/`mweb` clients (SABR-only formats or HTTP 403 without them). When the bgutil PO-token provider probe is not reachable, the companion adds `youtube:player_client=tv,android_vr,web` so extraction degrades gracefully instead of failing outright; when the provider is live, the web client + PO tokens is used unchanged. The dashboard's "PO provider" readiness row now reads **Fallback** (with an explanatory tooltip) instead of "Optional" so the active client path is visible.

### Security

- **The companion flags a known-vulnerable ffmpeg against an exact version floor.** The ffmpeg capability probe compared only the major version (≥7), so a tagged 8.0.x on PATH, inside the RV60 out-of-bounds-read range and below the 8.1.2 MagicYUV-decoder RCE fix (CVE-2026-8461, CVSS 8.8), passed silently. The probe now enforces an exact `8.1.2` semver floor for tagged builds while leaving the bundled master build (which reports no numeric version and is always newer) unflagged; `/health` surfaces the below-floor state.

### Fixed

- **Pending downloads now read with the same amber state tone as their queue siblings.** A freshly queued `pending` job fell through to the neutral grey dot while its `paused` and `needs-sign-in` siblings (same pending set) and `queued` all showed amber, so the Downloads "Pending" section mixed grey and amber dots for equivalent waiting states. `pending` now maps to the warning tone.
- First-run ffmpeg setup now verifies the downloaded Windows archive against the upstream `checksums.sha256` manifest and its exact asset name; the retired per-archive `.zip.sha256` URL no longer blocks installation.

- **Companion visual smoke captures are reliable on scroll-backed pages.** The
  renderer now composites the tab surface and rail independently, preventing
  Qt's Windows offscreen viewport painting from obscuring page headers or rail
  destinations in Downloads and Settings screenshots.
- **Companion visual smoke no longer aborts on launch.** The rail-composition
  pass referenced `make_line_icon` through the top module, which never
  re-exported it; the offscreen renderer aborted with an unhandled slot
  exception (0xC0000409) and produced no screenshots. The helper is now
  re-exported and a contract test guards the renderer's `app_module` surface.
- **`AstraDownloader.exe --visual-smoke` no longer delegates to a live
  companion.** The throwaway UI-capture launch ran the single-instance guard
  first, so on a machine already running the companion it silently exited
  without rendering and forwarded a launch request to the running instance.
  The smoke path now skips the guard entirely, matching its side-effect-free
  intent.

## [4.49.10] (2026-07-15)

### Fixed

- **Subscription masthead actions now arrive as one stable group.** Removed the
  one-second deferred insertion that painted YouTube's native controls first
  and then shifted them when Astra's actions appeared. The subscription and
  Home action groups now synchronize immediately and whenever YouTube replaces
  its masthead controls, without polling every page mutation.

## [4.49.9] (2026-07-15)

### Fixed

- **Enabled settings toggles move their thumb again.** The v4 visual layer no
  longer lets a physical `left:auto` declaration cancel its logical active
  offset. Thumb motion now follows the inline direction in both LTR and RTL,
  with rendered geometry coverage for active and inactive states.

## [4.49.8] (2026-07-15)

### Changed

- **Settings now use a calmer, compact document layout.** The imagegen-guided
  v4 visual system removes the redundant status inspector, decorative dropdown
  boxes, card-like status chrome, and most full control outlines. Larger type,
  shorter section copy, 70px rows, a 64px header, and a 58px footer move useful
  controls substantially higher in the viewport without sacrificing focus
  visibility.
- **Settings adapt cleanly across every supported layout.** Desktop, light,
  RTL, tablet, and 390px mobile views share the same hierarchy; mobile keeps
  readable wrapping while desktop descriptions stay to one concise line.

### Fixed

- **Scrolled settings headers remain opaque in every submenu.** The compact
  sticky section header retains its solid theme surface and stacking contract,
  preventing controls from overlapping section titles while scrolling.
- **Settings feedback is quieter and clearer.** The idle status is now
  unboxed `Saved` text, the primary completion action reads `Done`, and full
  descriptions remain available through native title text when visually
  truncated.

## [4.49.7] (2026-07-15)

Roadmap drain: both remaining P2 engineering items and every actionable P3
localization/theming item.

### Changed

- **AI summaries moved out of the settings object.** The artifact store (up
  to 1.5 MB) now lives in its own `ytkit-ai-summaries` storage key, so
  settings saves and cross-tab broadcasts stop shipping it to every YouTube
  tab and the library search stops re-sanitizing it per keystroke. Existing
  stores migrate automatically on load; old backups that embedded the store
  inside settings import correctly, and new backups (popup and in-page)
  export it as a first-class data domain.
- **The settings panel's five stacked style layers are folded into one.**
  3,129 lines of superseded `!important` restyle passes were deleted; the v3
  visual system is now the single source of truth (it absorbed the two
  load-bearing declarations the old layers still provided, the mobile nav
  grid reset and the above-player z-index contract).

### Added

- **The side panel / Firefox sidebar is fully localized** (137 new keys in
  all 11 locales) with RTL document handling, matching the popup.
- **The popup's last hardcoded-English flows are localized**, AI credential
  section, credential statuses, import preview, Reset success copy, and
  schema-overview badges/tooltips (32 new keys, hand-translated).
- **The Watch Later Workbench and reaction sender are localized** (~58 call
  sites, 53 new keys); the live-chat module gained a proper i18n dependency.

### Fixed

- **Chat and workbench surfaces follow light YouTube.** The reaction sender
  (both copies), the Watch Later Workbench, and the parent-page live-chat
  shell now use YouTube theme variables instead of hardcoded dark colors,
  and use logical CSS properties so they mirror correctly in RTL locales.
  The premium live-chat iframe interior keeps its deliberate dark look.

### Blocked

- The live-chat popout/tooltip English-only structural fallbacks moved to
  Roadmap_Blocked.md, replacing them safely needs live-DOM verification on
  an actual live stream.

## [4.49.6] (2026-07-15)

Deep-audit backlog drain plus a fresh audit sweep over the companion app,
popup, and build tooling.

### Security

- **Anonymous fetches stay anonymous.** The extension fetch bridge now honors
  a downgrade-only `credentials: 'omit'`, so the video-insights InnerTube
  probe no longer sends YouTube session cookies. Callers can never upgrade a
  non-allowlisted origin to credentialed.
- **The userscript AI credential dialog renders inside a closed shadow root.**
  Page scripts on youtube.com could previously read the password input's
  value (or keylog it) while the dialog was open.

### Fixed

- **Settings imports confirm persistence before reporting success.** A real
  `chrome.storage` write failure now rolls the import back instead of
  returning a success summary while the rollback paths stayed unreachable.
- **YouTube state reset handles the bloated stores it exists for.** Values
  over the 128 KB backup limit (typically `yt.innertube::requests`) are now
  cleared without a snapshot and reported as not undoable instead of failing
  the whole reset with "too large to reset safely".
- **Popup quick toggles tell the truth on fresh installs.** Default-on
  features no longer render as Disabled (with a 0 enabled count) before their
  first explicit write, and the first click disables them instead of
  re-writing `true`. Diagnostic and legacy-migration writes now go through
  the serialized mutation controller, closing a lost-update race.
- **Companion race fixes.** `/update` re-checks in-flight downloads right
  before restarting (and pauses queue intake for the whole window) so the
  self-update can no longer orphan freshly spawned yt-dlp processes; a cancel
  can no longer be revived by a slow-starting worker; retry/resume return 409
  while the failing worker is still finalizing; and the folder picker can no
  longer stack a second native dialog.
- **Gemini honors the `aiSummaryModel` setting** by substituting a validated
  model into the request path instead of silently pinning the default.
- **Clean Share URLs copy interception works now.** The old handler read
  `clipboardData` during dispatch (always empty) and never fired; single-URL
  selection copies are now cleaned via the live selection.
- **Search filtering works beyond English.** Recommendation interleaves are
  detected by YouTube's structural `data-content-type` marker first, and the
  search-while-watching status line is a reorderable `{count}`/`{query}`
  template for RTL/CJK locales.
- **Settings panel mirrors correctly in RTL.** The v3 visual layer's nav
  accent bar, switch thumb, and sub-feature indents use logical inline
  properties; insight-rail visibility keys on stable data attributes instead
  of fragile nth-child positions.
- **Build tooling:** `audit-storage-size --file` no longer crashes before
  printing, and `i18n-coverage --check-report` no longer overwrites the
  report it is checking (a guaranteed-pass gate).

### Changed

- CPU Tamer's description now discloses its hidden-tab lock and database
  force-release behavior, its lock queue replaces the oldest entry instead of
  silently dropping new work, and the extension build no longer installs a
  redundant ISOLATED-world resource-unlock twin.
- Companion HTTP routes use real `DownloadManager` accessors
  (`exists`/`status_of`/`snapshot_of`) instead of reaching into the manager's
  private lock and map.

## [4.49.5] (2026-07-15)

### Fixed

- **DeArrow no longer reports ordinary database misses as rejected requests.**
  The DeArrow API returns HTTP 404 plus an empty branding payload when a video
  has no crowdsourced replacement. Astra Deck now treats and caches that as a
  healthy negative lookup, preserving fallback title formatting and avoiding
  repeated requests. Malformed video IDs are rejected locally.
- **Full Settings can safely enable store-safe API features.** Enabling DeArrow,
  SponsorBlock, or another runtime-host feature from the in-page panel now
  requests only the host patterns declared by the active build before saving
  the setting. Denied grants restore the toggle and provide recovery guidance;
  permission failures are identified separately from upstream HTTP errors.
- **Sticky-header coverage now spans every Settings category.** Both modular
  and fallback headless smoke lanes scroll and validate all ten category
  headers in dark and light themes, preventing a submenu-specific regression.

## [4.49.4] (2026-07-15)

### Fixed

- **Settings section headers remain readable while scrolling.** The active category header now owns an opaque, theme-aware sticky surface and explicit stacking context, preventing feature names, descriptions, and toggles from showing through the Playback/section title in dark or light mode. The headless settings smoke now scrolls the real panel and captures this state in both extension-module and userscript-fallback paths.

## [4.49.3] (2026-07-15)

### Fixed

- **Split Theater comment scrolling no longer degrades video playback over long sessions.** Auto-expand and pinned-comment handling now process only newly inserted comment subtrees instead of repeatedly rescanning the growing comments DOM; unchanged `hidden` writes can no longer feed back into the shared mutation observer. The split pane leaves in-panel wheel and touch gestures on the native scroller, contains overscroll, skips rendering offscreen comment threads, and uses a stable lifecycle class instead of hundreds of inline-style substring selectors. The standalone Theater Split userscript carries the same rendering and selector safeguards.

## [4.49.2] (2026-07-15)

Deep audit pass over the 2026-07-14/15 feature wave and companion refactor.

### Fixed

- **Companion folder picker worked again.** Every `/pick-folder` request
  returned HTTP 500: the nested `/queue` route handler was named `queue`,
  shadowing the stdlib `queue` module for every sibling closure in
  `create_api`. The extension popup's "Change folder" button was fully broken;
  a Flask-level round-trip test now pins the path.
- **Companion queue recovery is truthful.** A schema-incompatible pending
  queue now surfaces its real cause (with a distinct `queue-schema-incompatible`
  code and remediation) instead of generic disk-space advice; cookie-jar write
  failures regained their server-log diagnostics.
- **Cross-browser wrapper drift.** Successful `downloads.show` reveals were
  logged as `reveal-failed` in the service-worker lifecycle ring (the void
  no-callback API rejected in the retry path); popup preview mode crashed on
  its own degraded-path classifier; the What's New dismissal raced popup
  teardown so the banner could reappear forever; a slow-hydrating watch page
  could get a duplicate youtube.com tab from the panel-open ack timeout; and
  Firefox native-messaging disconnects lost their reason (`port.error`).
- **Feed features under mutation pressure.** Subscription View no longer
  self-triggers a ~10 Hz mutation loop, no longer sorts cards past the
  infinite-scroll continuation renderer (which pinned a permanently
  intersecting spinner at the top of the feed), skips off-page teardown churn,
  and keeps keyboard focus when switching Grid/List/Compact. Video Hider
  requeues the unprocessed tail of a cancelled mutation batch instead of
  leaving hidden videos visible. Search While Watching invalidates in-flight
  searches on cache hits, stops caching empty result sets, and offers retry in
  the empty state. Video Insights sweeps its attempt map and retries panel
  attachment on slow cold loads.
- **Live chat and floating chat.** Dragging the fullscreen floating chat no
  longer strands when the cursor enters the chat iframe (pointer capture +
  drag-state reset); the iframe reaction controller no longer wipes the
  top-frame panel's saved position; reaction discovery and Watch Later
  Workbench removal no longer depend on English YouTube strings (removal was
  a silent no-op on the 10 non-English locales); the default bot filter no
  longer hides users merely containing "bot" (Abbott, Botany); message entry
  animation respects reduced motion.
- **Data safety.** The YouTube state-reset undo snapshot survives
  transport-level failures (the channel can die after state was already
  cleared, deleting the snapshot destroyed the only recovery); overlapping
  storage flushes are serialized so a failed older write cannot resurrect
  stale values over newer persisted ones; AI summary artifact saves surface
  async persistence failures; Return YouTube Dislike session caches are
  evicted with card pruning; Clean Share URLs re-cleans in-place share-input
  updates.

### Accessibility

- **Settings toggles regained a visible keyboard focus ring**, the v3 visual
  system's box-shadow reset had silenced every focus cue on the panel's
  primary control in both themes.
- **AA contrast repaired**: filled coral controls (Save) moved from 3.08:1 to
  4.99:1 via a dedicated accent-fill token; light-theme subtle text raised
  from 3.36:1 to 4.6:1; the Subscription View active button is readable in
  the light theme. The Watch Later Workbench dialog gained Escape-to-close,
  initial focus, a live status region, and focus-visible rings.

### Localization

- The 10 YouTube state-reset status/toast strings and the artifact
  save-failure toast referenced locale keys that were never registered;
  keys now exist in all 11 locales with `{count}` templates for dynamic
  values.

## [4.49.1] (2026-07-15)

### Changed

- **Astra Downloader advances to v1.5.2.** The companion version shown in its
  dashboard, health API, Windows registration, update probes, and packaged
  metadata now identifies this hardened maintenance release.
- **Secondary download and transcript surfaces now share the full theme system.**
  The download chooser uses larger, calmer controls and clearer muted text,
  while both it and the transcript panel now have dedicated light-theme
  surfaces, borders, status colors, hover states, and focus rings. The isolated
  accessibility smoke retains dark/light screenshots for all rendered surfaces
  so visual regressions are reviewable after every run.
- **Settings now use a calmer, readable visual system.** The extension and
  userscript share an imagegen-led settings layout with larger type, continuous
  divided rows instead of boxed cards, quieter category and status chrome,
  simplified footer actions, consistent toggle geometry, and responsive
  dark/light/RTL/mobile treatment. The compact brand lockup now keeps the logo,
  product name, and Settings label aligned at intermediate window widths. The
  rendered smoke captures every settings category in both desktop themes plus
  a dedicated tablet-width state so secondary screens stay reviewed.

### Security

- **Helper installation now bounds every trust boundary.** Checksum and
  companion-version manifests stream under explicit size ceilings; verified
  Deno and FFmpeg archives must contain exactly one executable with the
  expected basename, and extraction is atomic with a hard expanded-size cap.
  First-run yt-dlp updates now use the staged health-check and rollback path
  instead of mutating the live binary directly.
- **Sensitive companion tokens now expire from the clipboard.** Copying the
  private local API token schedules a 60-second clear that only runs when the
  clipboard still contains that token, so newer clipboard content is never
  overwritten.
- **Companion API responses now minimize private local state.** Authenticated
  configuration requests expose only the download paths and supported format
  choices the extension consumes, while health and Deno provisioning omit local
  executable paths. Preflight responses now advertise every supported auth
  header, and indeterminate folder paths are no longer presented as trusted.
- **Uninstall no longer terminates unrelated media processes.** Removal first
  asks the running companion to close and cancel its own jobs, then limits the
  fallback process-tree cleanup to `AstraDownloader.exe`; unrelated yt-dlp and
  FFmpeg work owned by other applications is left untouched.
- **Companion diagnostics are redacted and reviewable before sharing.** The
  dashboard now builds a bounded, allowlisted JSON payload, removes local
  paths, URLs, tokens, cookie-shaped values, and opaque identifiers, and opens
  the exact payload in a review dialog before anything reaches the clipboard.
- **In-page locale overrides are constrained to bundled translations.** The
  content script now rejects malformed, stale, or manually restored locale
  values before constructing an extension resource URL, matching the popup's
  allowlist boundary.
- **Dependency gates now cover vulnerable floors and build tooling.** Requests
  now starts at 2.33.0 and Waitress at 3.0.2. The Python audit resolves both the
  declared ranges and their exact direct minima, while the default npm audit
  checks the production graph and the complete development/tooling graph.
- **Predicate-sandbox ReDoS gap closed.** The regex safety screen for
  user-authored filter predicates rejected nested catastrophic forms but let
  *sequential quantified groups* through, `(a+)(a+)(a+)(a+)(a+)b` and
  `(.*)(.*)(.*)(.*)(.*)x` passed as "safe" yet backtrack in O(n^k), freezing the
  tab for tens of seconds on an ordinary title. Open-ended quantifiers are now
  counted across the whole pattern (regardless of grouping) with the same
  4-quantifier ceiling, so these are rejected at compile time. Patterns with up
  to four quantifiers (real-world URL/title filters) still compile.
- **Trusted-HTML DOMParser fallback now sanitizes.** On engines without the
  Sanitizer API (`Element.setHTML`), most stable browsers today, the fallback
  parsed via `text/html` but did not strip `on*` event-handler attributes or
  `javascript:`/`data:`/`vbscript:` URLs. Every current caller passes static SVG
  literals, but the sink is now hardened so a future untrusted caller cannot
  smuggle an XSS payload past the parse.
- **Companion `/health` no longer leaks diagnostics to unauthenticated callers.**
  `recentErrors` (which can carry absolute paths, usernames, and exception text)
  is now gated behind the bearer token; an unauthenticated local caller receives
  an empty list.

### Fixed

- **Maintenance fails closed when local state is uncertain.** Automatic yt-dlp
  replacement defers when the active-download probe fails, while oversized
  local JSON state is quarantined before parsing so corrupted history or update
  metadata cannot exhaust startup memory.
- **Companion maintenance and validation states now recover cleanly.** Manual
  yt-dlp updates defer while downloads are active, marshal completion back to
  Qt's UI thread, restore the busy button on every outcome, and explain
  rollback results. Invalid settings expose accessible field descriptions and
  move focus to the first problem instead of showing only a generic footer.
- **Extension fetch requests now fail before allocating network work.** The
  service worker rejects unsupported HTTP methods instead of silently issuing
  a GET, caps serialized request bodies at 2 MiB, and reports serialization
  errors before creating a timeout or abort controller.
- **Downloader recovery and malformed-input paths now fail safely.** Durable
  queue restores re-check YouTube URLs and configured output roots, retain an
  explicitly paused empty queue across restarts, and reject fractional reorder
  positions. Non-object API bodies and malformed history limits return clear
  400 responses, while non-finite browser-cookie expiries degrade to session
  cookies instead of stranding a queued download before its worker starts.
- **The settings version no longer has a dismiss-only notification badge.**
  The footer version is passive text in the extension, fallback, and userscript;
  the separate popup release-notes surface is unchanged.
- **Toolbar popup smoke now handles Chromium's headless action gap.** When a
  headless browser omits `chrome.action.openPopup`, the smoke retries the same
  staged extension once in headed mode and still requires real toolbar
  activation; it never bypasses the action with direct popup navigation.
- **ffmpeg maintenance no longer deletes the working binary before refresh.**
  The companion downloads, verifies, and extracts a replacement beside the
  current executable, atomically swaps it only after validation, preserves the
  old copy on failure, defers refresh while downloads are active, and respects
  the user's automatic yt-dlp update preference during setup and repair.
- **Deno readiness now fails closed when the runtime cannot identify itself.**
  A present but broken or unparsable Deno executable is reported as unsupported
  with a repair action instead of being allowed through to an opaque yt-dlp
  format failure; provisioning also replaces unverifiable bundled runtimes.
- **Extension fetch bodies now fail closed instead of corrupting binary data.**
  The content bridge rejects ArrayBuffer, typed-array, Blob, and FormData bodies
  before Chrome's JSON-only runtime messaging can erase their contents, while
  URLSearchParams is normalized to a stable string and the background repeats
  the guard for non-Chrome callers.
- **RTL settings search controls no longer overlap.** The command search now
  mirrors its leading icon, trailing result/actions area, and input padding as
  a unit, with rendered desktop-RTL geometry coverage.
- **Reopening Astra Downloader no longer terminates the running service.** A
  second launch now asks the existing instance to show its window (or start the
  server for protocol launches) and exits cleanly, preserving active yt-dlp and
  FFmpeg jobs; mutex failures also fail safely instead of falling into a broad
  `taskkill` takeover path.
- **Comment input underlines no longer leak through restyled comment surfaces.**
  Studio Comments and the Nyan comment cleanup now hide YouTube's current
  `tp-yt-paper-input-container` underline node in both extension and userscript.
- **Firefox smoke now discovers non-stable Windows channels.** The default
  executable search includes Firefox Developer Edition and Nightly in both
  Program Files roots, so local AMO verification no longer needs `--firefox`
  on those installations.
- **Navigation effects no longer cross-fade infinite-scroll updates.** The
  document View Transition now runs only when the URL changes, is skipped for
  reduced-motion users, and falls back safely if the cosmetic API rejects while
  functional navigation rules continue.
- **Comment Handle Revealer no longer wedges on slow pages or early startup.**
  Author-page requests now time out after eight seconds, release their dedupe
  entry for a later retry, attach when YouTube renders `#page-manager` late,
  and abort every in-flight request on teardown in both extension and userscript.
- **Deferred comment-selection styles now stay off the first-paint path.** The
  shared observer's registration callback carries no added nodes; that bootstrap
  call is now ignored so the stylesheet loads at idle or when comments actually
  appear, as intended.

- **Companion empty states now lead somewhere useful.** Empty Downloads and
  History pages provide direct navigation to the dashboard or queue, History
  disables Clear when there is nothing to remove, and disabled primary,
  secondary, ghost, and destructive buttons now look visibly unavailable.
- **Lazy settings styles now load on the normal module path.** The optimized
  first-open stylesheet trigger only existed in the monolith fallback, so the
  production settings-panel module could render the dialog centered at the
  document origin and clip half the workspace. Both paths now ensure styles
  before building, with retry-safe injection and dark/light/RTL/mobile smoke
  coverage.
- **Companion downloads now close their subprocess pipes deterministically.**
  Completed, failed, cancelled, and cookie-less retry paths explicitly close
  the `yt-dlp` stdout stream instead of leaving Windows handles for garbage
  collection. The YouTube-host allowlist test is also hermetic and no longer
  launches real download workers during the unit suite.
- **Companion queue no longer locks permanently after 200 lifetime jobs.**
  Queue admission now reclaims the oldest completed, failed, or cancelled
  records only when capacity is needed, while preserving every active job and
  the existing 200-record bound.
- **Companion settings and history writes now fail truthfully.** Config updates
  publish to memory only after the atomic file replacement succeeds and roll
  back on disk errors. Settings remain dirty without restarting the server, and
  History Clear/Undo preserve their file and recovery snapshot instead of
  displaying false success.
- **Popup could clobber a concurrent sidepanel settings write.** `writeSetting`
  merged the toggled key onto the in-memory cache; with both surfaces open a
  stale cache could overwrite the sidepanel's write to a different key. It now
  re-reads live storage inside the serialized `_pendingWriteChain` (which
  already prevents the within-popup race), matching the sidepanel.
- **Companion download queue could exceed its hard cap.** The `MAX_QUEUED_TOTAL`
  check released the lock during URL/output normalization, so concurrent
  `/download` requests could all pass and push the queue past 200. The cap is
  now re-checked under the lock immediately before insertion.
- **Companion stall watchdog could spawn a duplicate on the live-stream retry.**
  The watchdog closures resolved the stop-event and process by name; the
  "live event has ended → retry without cookies" path rebound both, so a
  lingering original watchdog could poll the retry's process and cross-kill it.
  Each watchdog is now bound to its own event/process, and the original is
  joined before the retry starts.
- **Sidepanel toggle showed a false "save failed" when only the tab broadcast
  errored.** The setting was persisted, but a failure to notify open YouTube
  tabs returned `false` and snapped the toggle back. Persistence now determines
  success; the tab broadcast is best-effort (content scripts still pick up the
  change via `storage.onChanged`).
- **Popup search "clear" affordance stayed visible after Escape/clear.** The
  Escape-to-clear and clear-button paths re-rendered results but never refreshed
  the clear-button visibility; both now call `updateSearchState()`.
- **Popup JSON schema editor double-persisted on edit.** `change` and `blur`
  both fired the writer with no equality guard, issuing two identical storage
  writes + tab broadcasts + re-renders per edit. An unchanged-value check (like
  the number editor's) now short-circuits.
- **`capabilityProbe.probe()` mis-reported async capabilities.** For async
  probes it returned a raw promise, which is always truthy, `if (probe('mediaDL'))`
  read `true` unconditionally. It now uniformly resolves a real boolean.
- **Service-worker reveal hydration could stall on storage pressure.** The
  pending-reveals `storage.session.get` had no timeout; every awaiter (reveal
  handlers, the serialized SW-lifecycle chain) is now bounded by a 2s race that
  falls back to the in-memory set.
- **Return YouTube Dislike left a zombie render timer on teardown.** The
  navigate rule armed a 1.5s `setTimeout(_render)` that was never cancelled, so
  disabling the feature right after a navigation re-injected a stray pill ~1.5s
  later. The timer is now tracked and cleared in `destroy()` (both the peeled
  module and the monolith copy).
- **Return YouTube Dislike could show the wrong video's dislike count.**
  `_render` didn't re-check the active video after the RYD fetch await, so a
  navigation mid-fetch appended the previous video's count. It now bails if the
  video changed, matching the DeArrow/SponsorBlock route guards.
- **CSS lifecycle `apply()` could never inject a style that started at its
  default.** `init()` skips creating a record when the initial CSS is falsy, and
  `apply()` bailed with no record, so a color/accent spec left at its default
  value would never render once the user picked a non-default. `apply()` now
  injects when `buildCss` first returns truthy CSS.
- **SponsorBlock anti-adblock diagnostic logged `[object Object]`.**
  `DiagnosticLog.record` stringifies its message; the anti-adblock detection
  passed an object, losing the selector detail the diagnostic exists to capture.
  It now records a formatted string.
- **Chapter-markdown copy could emit `?t=NaN`.** The timestamp reduce lacked the
  NaN/undefined guard its sibling function has; `parseInt` is now radix-pinned
  with `|| 0` fallbacks.

### Performance

- **Disable Frosted Glass no longer installs a universal CSS selector.** Both
  extension and userscript now target YouTube's masthead, chip, menu, dialog,
  popup, and player-chrome surfaces instead of rematching every DOM element on
  each feed mutation.

## [4.49.0] (2026-07-11)

- **Wave 11, external-userscript feature ingestion (all off by default).** A
  first wave of features added after a competitive userscript review, chosen for
  being conflict-free and stable:
  - **Hide Guide Elements.** A granular left-navigation (Guide) hider that
    mirrors the Hide Chat Elements manager: a master toggle plus per-item
    checkboxes for Home, Subscriptions, History, Playlists, Your Videos, Watch
    Later, Liked Videos, Trending, Music, Movies & TV, Live, Gaming, News,
    Sports, Learning, YouTube Premium, YouTube Studio, Settings, Report History,
    Help, and the Guide footer. Row matching is `:has()`-based and href-anchored
    where stable so it survives locale changes. It auto-disables (and is
    auto-disabled by) **Hide Sidebar**, since hiding the whole rail makes
    per-item hiding moot.
  - **Stable CSS toggles:** Hide Own Avatar, Hide Search Sidebar, Hide Scrubber
    Handle, Soften Bottom Gradient, Hide Comment Composer, Hide Comment Reply
    Button.
  - **UI Font Size.** Optional base interface font-size override (0 = YouTube
    default, otherwise clamped 8-20px).
  - Schema grows 399 → 408 keys; feature copy is seeded across all 11 locales.

## [4.48.2] (2026-07-10)

- **Blue-light control clarity.** Blue Light Filter remains disabled on clean
  installs and now appears in the main settings overlay as an explicit master
  switch. Its 10-80% intensity slider is nested beneath that switch and stays
  non-interactive until the warm tint is enabled. Extension and userscript
  surfaces share the same hierarchy, with rendered module/fallback smoke
  coverage pinning the off-by-default state.

## [4.48.1] (2026-07-09)

- **Companion interaction finish.** The native companion now uses checkable,
  mutually-exclusive navigation with distinct keyboard focus, announces its
  page stack to assistive technology, surfaces unsaved settings immediately,
  and gives empty Downloads and History views an actionable starting point.
  Its offscreen visual smoke now rebuilds every page in a fresh window,
  verifies the active destination and full rail, and works around Qt viewport
  compositing so the four captured views are reliable review evidence.

- **Compact surface hierarchy.** The diagnostics side panel now hides routine
  safe/global/both metadata, removes duplicate Open YouTube calls to action,
  reserves stable skeletons while refreshing, balances External API Health
  across the wide grid, and no longer exposes mutually-exclusive profile flags
  as independent switches. The popup puts advanced filter grammar behind a
  disclosure, uses a calm search placeholder, removes hover affordance from
  read-only stats, and keeps the Bookmarks label readable at 420 px.

- **Settings command center v2 parity.** A second image-generated target now
  drives the in-page workspace: the desktop header uses a horizontal brand
  lockup and live-connection badge, the shell has a quieter frame and wider
  System Pulse rail, Recent Activity records export/import actions, and mobile
  category navigation no longer collapses to icon width. Module and monolith
  fallback now share the same header search, health rail, sidebar tools, and
  footer actions. Category tabs expose selected/tabpanel semantics with arrow
  navigation, disabled child settings are removed from keyboard interaction,
  and the rendered smoke rebuilds dark/light/RTL/mobile states while enforcing
  those parity and accessibility contracts.

## [4.48.0] (2026-07-09)

- **Contextual caption triggers.** Two new subtitle toggles: Subtitles While
  Muted turns captions on while the video is muted and restores the previous
  caption state on unmute; Subtitles on Rewind flashes captions for 10 seconds
  after a backwards seek so the missed line is readable. Both only ever undo
  caption state they set themselves.
- **Live Catch-Up Speed Reset.** When a live stream watched above 1x reaches
  the live edge, playback resets to 1x (with a toast); seeking back more than
  15 seconds behind the edge restores your previous speed.
- **Watch Later Workbench.** New bulk-management panel on the Watch Later
  playlist: filter loaded rows by watched %, channel, or title with a live
  preview (sortable by duration or title), export the scan as CSV/JSON, and
  remove matches through the native row menus in bounded sessions (25 per
  run, 400ms pacing). Every removal is appended to a capped local recovery
  log that exports as JSON. The status line discloses that only loaded rows
  are covered, scroll the playlist to extend coverage.
- **Scroll in Fullscreen.** New toggle that restores the removed native
  fullscreen-scroll layout: scroll down while fullscreen to read the
  description, comments, and related videos, scroll back up to return to the
  video. CSS-only, gated on the fullscreen attributes, verified against the
  live 2026-07 watch-page DOM.
- **Shorts Speed Control + Auto-Advance.** Two independent Shorts toggles:
  a click-to-cycle speed chip (0.5x-2x, seeded from Persistent Speed when
  enabled, re-applied per reel) and an auto-advance mode that stops Shorts
  from looping and scrolls to the next Short when one finishes. Together with
  the existing Shorts Player Controls (native seekbar/scrubbing) and Remember
  Volume (already applies on Shorts) this completes in-Shorts player control.
- **Persistent Queue.** Local play queue that survives tab close and browser
  restart. A hover button on every thumbnail adds videos; a floating
  `Queue · n` control opens a panel with reorder, remove, play-next, clear,
  and JSON export/import (dedup + id validation). Auto-advance plays the next
  entry when the current video ends (sub-toggle), and Auto-Exit Fullscreen
  treats a pending queue entry as up-next so fullscreen is preserved. Capped
  at 200 entries, all data local.
- **Playback Error Auto-Recovery.** New reliability toggle: when YouTube's
  player error screen appears, Astra reloads the page and restores the last
  known position and playback speed. Capped at 3 attempts per video with
  diagnostic log entries; the retry budget resets after 10 seconds of stable
  playback. Recovery state lives in per-tab sessionStorage and expires in 60s.
- **Auto-Exit Fullscreen at End.** New playback toggle that leaves fullscreen
  when a video finishes. Playlist-aware: when the playlist panel has a next
  entry queued, fullscreen is kept so continuous playback is not interrupted.
- **Remaining Time Display v2.** Two new sub-toggles: Compact Remaining Time
  renders the readout as minutes (`-1h24m` / `-23m` / `-45s`) instead of full
  `h:mm:ss`, and Hide in Fullscreen suppresses the readout while the player is
  fullscreen (re-shown on exit via a `fullscreenchange` rebind). The remaining
  math was already playback-speed- and SponsorBlock-aware.

## [4.47.1] (2026-07-09)

- **Style: premium extension command surfaces.** The toolbar popup and
  Chrome/Firefox diagnostics sidebars now share a single graphite/ember design
  token layer, stricter radius scale, stronger focus treatment, and quieter
  elevation. The popup uses one reliable scroll owner, collapses recovery and
  update tools under an accessible Maintenance disclosure, exposes truthful
  tab-context tones, and keeps compact data actions available at narrow widths.
  The diagnostics dashboard removes its nested settings scroller, adds explicit
  refresh/loading/saving/error states, preserves two-line setting names, and
  becomes a two-column command grid when the panel is wide enough.
- **Style: settings command center parity.** The in-page settings workspace now
  targets its real feature-grid and switch markup, uses tone-specific saved /
  warning / error feedback, restores readable light-mode inspector/footer
  colors, bounds the mobile navigation rail and keeps footer actions in a
  compact two-column layout. The rendered smoke now covers mobile light mode,
  explicit RTL direction, mobile occlusion limits, and a fallback-only runtime;
  the fallback also restores keyboard focus and a working Takeout-import Undo.
- **Style: premium companion command center.** Astra Downloader now uses the
  same graphite, coral, amber, and teal system as the extension, with a branded
  navigation rail, denser dashboard hierarchy, sharper control states, and a
  right-side System Pulse for local API, yt-dlp, FFmpeg, Deno, PO-provider, and
  SABR readiness. Toolchain probes run off the GUI thread, classified download
  failures surface recovery guidance inside their activity card, and
  `npm run smoke:companion-gui` renders all four native views offscreen for
  deterministic visual review.

## [4.47.0] (2026-07-09)

- **Feat: cross-browser extension API wrapper.** `core/browser-api.js`
  resolves the standards-track `browser.*` namespace (Firefox today,
  Chrome 148+) with a `chrome.*` fallback and exposes
  `globalThis.YTKitBrowser` plus a scope-injectable factory. It loads
  before every other ISOLATED-world script and on the popup, side panel,
  and sidebar pages. sidepanel.js is the first fully migrated batch, zero direct `chrome.*` API calls remain there; popup.js and
  background.js follow in later bounded batches (tracked on the
  roadmap).
- **Feat: rendered visual smoke for the in-page settings overlay.**
  `npm run smoke:settings-overlay` stages the real ISOLATED-world script
  stack onto a local fixture page with a chrome-API stub, opens the
  overlay through the real `YTKIT_OPEN_PANEL` message path in a headless
  Chromium, captures desktop/narrow screenshots for dark, light, and RTL
  states, and fails on blank render, horizontal overflow, a missing
  close/focus target, or primary-control contrast under 4.5:1. First run
  found the settingsOverlay selector pack's stable set missing the live
  overlay root `#ytkit-settings-panel`, now fixed and pinned.
- **Feat: recoverable recommendation scrub sessions.** Bulk Card Actions
  select-mode gains "Not interested" and "Don't recommend channel"
  actions that apply YouTube's own feedback menu item to up to 25
  selected cards per run (paced at 400 ms per card so a session never
  looks like burst automation), hide the cards locally with a one-click
  Undo that honestly notes native feedback stays applied, and record
  each session in a capped local log exportable as JSON, nothing
  leaves the device. Select-mode now also works on the watch page's
  related rail.
- **Feat: subscription health center.** The subscriptions toolbar gains a
  Health button (with staged-count badge) that opens one coherent panel:
  overview stats, stale-channel candidates with per-row Stage/Undo, staged
  unsubscribe recovery with per-row and bulk undo plus the 30-day undo
  deadline, new-since-last-visit summary with Open Digest / Mark all read,
  and JSON/CSV/OPML export actions. Every section has an explanatory empty
  state, the panel renders an error state instead of blanking, and staging
  remains review-only, no YouTube unsubscribe controls are ever clicked.
  Shipped in both the peeled module and the ytkit.js fallback copy.
- **Chore: lint ratchet + build-tool hardening.** ESLint upgraded to
  10.6 with `no-constant-binary-expression` (relational checks) enabled
  across all shipped extension JS, zero violations found.
  `sync-userscript.js` now refuses to bundle a module whose source
  contains a v5.0.0 bundle marker (which would corrupt the next sync
  run's regex region), and the `check-no-eval` scanner keeps template
  `${}` expression code visible while still stripping literal text, so
  eval-shaped code inside template expressions cannot hide from the
  comment-suppression pass.
- **Feat: in-page degraded-state pills for SponsorBlock, DeArrow, and
  Return YouTube Dislike.** The external-API health tracker now supports
  subscriptions and produces compact degradation copy (retry reason,
  request-budget reset, cache age). While a service is rate-limited,
  serving stale cache, or erroring, and the owning feature is enabled, a small bottom-left pill explains the state, then disappears on the
  next successful request (or after a 90-second quiet window). Pills are
  a polite ARIA live region, carry a light-theme override, and respect
  reduced motion.
- **Perf: watch time tracker persists once per minute.** The 10-second
  tick now accumulates in memory and writes to `chrome.storage.local` at
  most once per minute, flushing immediately on pause, teardown, and
  pagehide, the old cadence burned 6 of the shared ~120 writes/min
  budget on stats alone.
- **Perf: Reaction Spammer observer throttled.** The full-document
  MutationObserver now collapses each mutation burst into at most one
  restore/render pass per 250 ms window instead of running
  `querySelectorAll` synchronously on every live-chat mutation.
- **Perf: video hider retains fewer detached cards.** Removed-card undo
  records now cap at 200 (was 500) and hold the reinsertion anchor via
  `WeakRef`, so a later-detached sibling subtree can be garbage collected
  instead of being pinned as an ordering anchor.
- **Fix: install docs no longer hardcode stale latest-release claims.**
  README and the native-messaging bootstrap doc claimed "latest release
  v4.46.4 includes the EXE" while GitHub latest was v4.46.34 with no
  companion assets at all. The copy is now tag-agnostic (points at the live
  release page), and `check-versions.js` fails any active install doc that
  reintroduces a hardcoded "latest release vX.Y.Z" claim.
- **Fix: SemVer product-tag sanity gate.** `check-versions.js` (and with it
  `npm run check`), release readiness, and `release:verify-digests` now
  reject product-shaped git tags that version-sort ahead of the current
  package version, printing the offending tag with a delete remediation.
  The stray `v25.11` tag (no release attached) that outranked every
  `v4.46.x` tag in `git tag --sort=-version:refname` was deleted locally
  and on the remote.
- **Security: release readiness blocks validation-signed public CRX
  artifacts.** Every build now writes `build/crx-signing-provenance.json`
  recording whether CRX assets were signed with the external maintainer key
  or an ephemeral validation key. The release manifest folds that in as
  `crxSigningMode`, and `release:readiness --require-pass` fails
  ephemeral-signed builds unless the manifest was explicitly labeled with
  `--validation-build` / `ASTRA_VALIDATION_RELEASE=1`, a throwaway CRX key
  means a throwaway extension ID, so a validation-signed public upload would
  strand every existing install off the update path.

## [4.46.35] (2026-07-09)

- **Security: harden sidepanel/sidebar inline CSP.** Both extension
  side surfaces now match popup.html's strict `default-src 'none'`
  belt-and-suspenders CSP, closing a gap where the manifest CSP was
  the sole defense in detached or tear-off window contexts.
- **Security: close EXT_FETCH proxy port-matching bypass.** The
  `isUrlAllowed` check now requires portless allowlist entries (HTTPS
  default-port origins like SponsorBlock, DeArrow) to match only the
  default port, preventing non-standard-port requests from bypassing
  the fetch allowlist.
- **Fix: forward Gemini API key through EXT_FETCH proxy.** Added
  `generativelanguage.googleapis.com` to `AUTH_HEADER_ALLOWED_ORIGINS`
  so the `x-goog-api-key` header is no longer stripped on Gemini API
  requests, unblocking BYO-key Gemini AI summary.
- **Fix: clear fetch timeout on response body read error.** The
  background.js `readErr` catch path now clears the abort timer,
  matching every other terminal path and preventing the service worker
  from staying alive for up to 60 seconds after a read failure.
- **Fix: sidepanel dashboard on YouTube Music tabs.** Widened
  `isSupportedUrl` to match the same YouTube domain set as the popup
  (music.youtube.com, youtube-nocookie.com, youtu.be), so the
  dashboard no longer shows "Local only" for tabs the content script
  is actively running on.
- **Fix: Reaction Spammer 500 ms safety floor enforced everywhere.**
  The UI input handler and tick scheduler now both clamp to the
  documented 500 ms `_INTERVAL_MIN_MS_FLOOR` instead of allowing
  50 ms via the panel input, preventing intervals fast enough to
  trigger YouTube's automated-behavior detection.
- **Fix: Settings profile import strips internal/secret keys.** The
  `importJson` path now filters imported profiles against
  `getProfileInternalKeys()` and `getProfileSecretKeys()`, matching
  the export sanitizer and preventing crafted imports from overwriting
  `_profiles`, `_settingsVersion`, or `aiSummaryApiKey`.
- **Perf: debounce Return YouTube Dislike cache storage writes.** The
  RYD module now coalesces cache writes with a 2-second debounce timer
  instead of writing the full 500-entry cache on every API response,
  and flushes on feature teardown.
- **Perf: batch subscription sort DOM reflow.** `_applySort` now uses
  `DocumentFragment` to batch card re-appends, eliminating per-card
  layout reflows on the subscriptions feed.
- **Perf: O(n) undo-all for video hider.** `_undoHideAll` now uses a
  Set-based filter pass instead of per-video `indexOf` + `splice`,
  reducing algorithmic complexity from O(n²) to O(n) for large hidden
  lists.
- **Fix: build system validates version regex before writing files.**
  The `--bump` flag now checks the `YTKIT_VERSION` regex in ytkit.js
  before writing any version files, preventing a half-bumped state
  where manifest.json is updated but ytkit.js is left at the old
  version.
- **Security: build zip uses execFileSync on Unix.** Replaced the
  `execSync` shell-interpolated zip command with `execFileSync` and an
  args array, matching the Windows path and closing a theoretical
  shell-injection vector through crafted manifest versions.
- **Fix: Python companion ffmpeg cache thread safety.** Added
  `_FFMPEG_CAPABILITIES_LOCK` to guard `check_ffmpeg_capabilities()`
  and `reset_ffmpeg_capabilities_cache()`, matching the locking pattern
  of the PO-token, Deno, and version caches.
- **Fix: check-no-eval walk skips symlinks.** The eval scanner now
  uses `lstatSync` and skips symbolic links, preventing scan of
  unintended targets outside the repo tree.

## [4.46.34] (2026-07-09)

- **Polish: extension settings executive command deck.** Re-imagined the
  in-page extension settings overlay from a fresh imagegen mockup and pushed
  the extension implementation toward that design: red hairline modal shell,
  top command search, compact left navigation rail, denser premium setting
  rows, right-side operational status/profile/health inspector, and a persistent
  bottom saved/action bar with Export, Import, Reset, and Close.

## [4.46.33] (2026-07-09)

- **Fix: optional-host smoke timeout hardening.** The Chromium optional-host
  release smoke now bounds stalled DevTools HTTP requests, so a wedged
  browser endpoint fails fast instead of hanging local release verification.

## [4.46.32] (2026-07-09)

- **Fix: companion recent-download retention.** Astra Downloader now stamps
  terminal time on completed, failed, and cancelled downloads, so long-running
  items stay visible in Recent Activity for the intended five-minute window
  after they finish instead of being pruned by their start time.
- **Fix: README language inventory drift.** The language table now includes
  the shipped Arabic locale and an i18n regression test checks the README
  count/table against the live `extension/_locales` directories.
- **Fix: extension settings Takeout import recovery.** The modular extension
  settings overlay now matches the extension fallback for large YouTube Takeout
  imports: 500 MB cap, pre-import watch-time snapshot, immediate panel refresh,
  and an Undo action that restores the prior local watch-time store.
- **Security: companion `/health` token bootstrap hardening.** Astra Downloader
  now defaults legacy `/health` token echo off, reflects CORS only for configured
  legacy extension origins, and preserves native-messaging token callers without
  leaking bearer tokens to arbitrary installed extensions.
- **Fix: companion postprocessor failure status.** Non-zero `yt-dlp` exits now
  fail even after 99-100% progress, so late ffmpeg/postprocessor errors no
  longer create false-success history entries.
- **Security: extension artifact staging hardening.** Chrome/Firefox packaging
  and smoke-test staging now share one secret-deny and symlink-safe copier, so
  `.env`, key stores, token files, SSH keys, and symlink/reparse targets cannot
  leak into built extension artifacts.
- **Security: release readiness rejects unexpected assets.** Release manifest
  generation and readiness checks now treat the artifact list as a closed set,
  so debug ZIPs or other auxiliary build files cannot be blessed just by adding
  them to `release-manifest.json` and `SHA256SUMS`.
- **Fix: popup update tab selection.** Popup yt-dlp and Astra Downloader update
  actions now sort YouTube tab candidates and retry tabs with no content-script
  response, so a stale first tab no longer hides a working YouTube tab.
- **Fix: popup import recovery.** Popup backup imports now stage a
  session-scoped undo snapshot before applying settings and local-data writes,
  surface an Undo Import action after success, and restore the prior payload if
  applying the import fails.
- **Security: helper checksum fail-closed setup.** Astra Downloader first-run
  setup now refuses yt-dlp and ffmpeg helper downloads when their SHA-256
  sidecar is missing or malformed, and deletes the untrusted helper before
  retry.
- **Security: pinned source bootstrap dependencies.** Astra Downloader source
  runs now auto-install from `astra_downloader/requirements.txt` instead of
  unpinned package names, so a missing PyQt/Flask/requests/waitress import
  cannot pull an unreviewed major release.
- **Fix: companion non-blocking settings recovery.** Astra Downloader removed
  blocking message boxes from settings, server-start failure, and uninstall
  paths; history clearing now offers an inline Undo action, connection changes
  auto-restart the local server after Save, and helper/token maintenance reports
  through status text, tray notifications, and logs.
- **Fix: side-panel quick settings outage state.** The diagnostics side panel
  now treats failed settings storage reads as an explicit recovery state instead
  of rendering default-looking toggles, and the refresh banner no longer claims
  full success when quick settings could not load.
- **Fix: Firefox side-panel lint readiness.** The popup now feature-detects
  Chrome's side-panel API through guarded dynamic access, keeping the dashboard
  launcher functional on Chrome while removing Firefox AMO unsupported-API
  warnings from both build profiles.

- **Polish: v4.46.31 extension settings command center.** Re-imagined the
  in-page extension settings overlay from a fresh imagegen concept and pushed
  the implementation closer to that mockup: taller full-viewport shell,
  transparent Astra mark, compact command header, wider settings navigation
  rail with completion indicators, amber-accented setting rows, expanded
  status/profile/backup inspector, recent export/import rows, and a centered
  saved-state footer.

- **Fix: v4.46.29 roadmap drain, deep audit follow-through.**
  Implemented all programmatically fixable items from the v4.46.28 deep-audit
  backlog. MAIN-world audio graph: cached MediaElementSourceNode per video in
  a WeakMap and kept the AudioContext alive to prevent InvalidStateError on
  reconnect (audio passthrough when idle). theaterAutoScroll/autoTheaterMode:
  restricted to navigate events only (player-state was re-scrolling on every
  play/pause). video-hider mutation batching: accumulated cards across observer
  callbacks so cancelled batches no longer drop unprocessed items. Takeout
  import: fixed double-count on ledger overflow (recompute totals from
  surviving entries instead of accumulating before cap), raised file cap to
  500 MB, added undo toast. navigation.js: capped pendingMutationRecords at
  2000 with a 2s hidden-tab fallback drain. predicate-sandbox: added a
  top-level-quantifier cap to reject group-free polynomial backtracking.
  player task-manager: fixed retry delay off-by-one. OPML import: nodes with
  both a channel ID and children are now traversed as groups. Expanded eslint
  require-catch-reason to all shipped files. Popup: Reset PIN bypass fixed,
  Export no longer truncates to import caps, capability probe routes through
  background SW to bypass CSP. Side-panel: focus restored after toggles.
  watchTimeTracker: cached sanitized stats to avoid per-tick ledger rebuild.
  generate-locales: prefers mapped translations for current EN over stale
  existing translations. Added 8 i18n keys for import/Takeout surfaces
  across all 11 locales.
- **Fix: v4.46.28 deep audit pass, correctness, teardown, and security.**
  Multi-pass engineering + product audit. Repaired: Subscription Groups init/
  destroy crashing with a `ReferenceError` (the peeled factory never received
  the scoped mutation-rule helpers, so the feature silently never filtered the
  feed and left group-hidden cards stuck after disable); Subscription Groups
  CSV export emitting header-only rows (read `group.channels`, which is never
  populated, membership is stored as `channelIds`); the Digital Wellbeing
  watch-time counter freezing at 30s forever (the tick cache advanced only on
  the non-save branch, so break reminders and the daily cap could never fire and
  storage wrote every second); the budgeted feed-scan runner leaving its promise
  permanently unsettled when an item callback threw; the player task manager
  leaking four window listeners on destroy and double-firing on reinstall; the
  side-panel toggle path overwriting the entire settings object from an empty
  cache and ignoring the storage `areaName`; DeArrow never processing the
  clickbait-heavy watch-page related rail; DeArrow/SponsorBlock resurrecting
  their caches after teardown; the download-history button re-attaching after
  destroy; and the Takeout import accepting future-dated entries that evicted
  genuine recent days. Security: the EXT_FETCH proxy now treats BYO API-key
  headers (`x-api-key`, `x-goog-api-key`, `api-key`) as credentials, scoping
  them to the AI-provider origin allowlist and forcing manual redirects so a
  redirect from an allowlisted API host cannot leak the key; the companion
  `/provision-deno` endpoint now uses a constant-time token comparison. Tooling:
  `check-no-eval` now scans the side-panel/sidebar scripts it claimed to cover,
  and `check-contrast` now fails when its color constants drift from popup.css.
  Also refreshed the stale v3.x "What's New" changelog copy to be version-generic.
- **Feat: v4.46.27 local import summaries and undo.** Settings imports now
  report changed settings, restored local lists, skipped entries, and duplicate
  rows with an immediate Undo toast; Subscription Groups JSON/OPML imports now
  report created, updated, removed, skipped, duplicate, and channel counts while
  keeping the existing no-confirmation undo path.
- **Feat: v4.46.26 YouTube Takeout watch-history import.** Added a local-only
  settings-panel import action for Takeout `watch-history.json`, normalizing
  titles, deduping repeated imports by video ID and watched timestamp, and
  merging recent entries into the existing watch-time analytics store.
- **Fix: v4.46.25 injected-overlay keyboard paths.** Expanded the overlay
  accessibility audit with synthetic Tab/Shift-Tab, Enter/Space, Escape,
  tablist, native select/typeahead, and `aria-expanded` behavior coverage;
  added mutation canaries for settings-panel focus traps, download-popup
  expansion state, and subscription-group Enter submit handling.
- **Fix: v4.46.24 YouTube feed experiment canaries.** Added selector-pack
  coverage for category chips, sponsored feed variants, prompt/survey nudges,
  and Playables shelves, with generated home/search fixture evidence that
  separates DOM-match diagnostics from token-only drift canaries.
- **Fix: v4.46.23 web-accessible-resource review gate.** Build profiles now
  stamp an exact `icons/*` + `assets/*` web-accessible-resource allowlist,
  tests compare source, store-safe, GitHub-full, and reviewer docs, and store
  review copy now explains why bundled theme media is exposed without exposing
  source files.
- **Fix: v4.46.22 Python companion dependency audit gate.** `npm run check`
  now runs `pip-audit` against `astra_downloader/requirements.txt`, writes
  `build/astra-downloader-pip-audit.json` for release review, and fails
  moderate-or-unknown Python findings unless an advisory is explicitly
  reviewed in source.
- **Fix: v4.46.21 Deno runtime trust gate.** Astra Downloader now treats
  Deno below 2.3.0 as stale when current yt-dlp needs the external JavaScript
  runtime, blocks downloads with upgrade guidance, verifies Deno bootstrap ZIPs
  against upstream `.sha256sum` sidecars before extraction, and returns
  structured provisioning failure codes.
- **Polish: v4.46.20 premium settings and diagnostics pass.** Refined the
  in-page settings header/search states, side-panel quick-settings recovery,
  popup onboarding/diagnostics localization, and live Theater Split title
  wrapping; rebuilt the reloadable extension and userscript artifacts.
- **Fix: v4.46.19 i18n coverage freshness gate.** `npm run check` now fails
  stale `docs/i18n-coverage.md` output, the report is regenerated against the
  901-key locale catalog, feature-copy placeholders are zeroed via reviewed
  exact matches, and `generate-locales.js` preserves existing proofed strings.
- **Feat: v4.46.18 feed scan budgeting.** Large Video Hider and Subscription
  Groups feed passes now process cards in cancellable chunks, yield between
  batches, bundle the shared navigation helper into the userscript, and expose
  slow/cancelled scan timing in selector-health diagnostics.
- **Feat: v4.46.17 player-state retry manager.** Added a shared player task
  manager for readiness-aware retries, stale SPA-navigation cancellation, and
  media/player-state reapply events; quality forcing, per-context quality,
  persistent speed, auto theater, theater auto-scroll, and initial play/pause
  now schedule through that shared path.
- **Feat: v4.46.16 userscript parity reduction.** The standalone userscript
  now carries five safe DOM/CSS controls from the extension runtime, mirrors
  the guarded `pauseOtherTabs` BroadcastChannel degradation path, and the drift
  checker caps the remaining `not-yet-ported` parity backlog at 19 classified
  items.
- **Fix: v4.46.15 storage-denied hardening.** `pauseOtherTabs` now degrades
  cleanly when `BroadcastChannel` is blocked, and the crash-loop guard keeps
  a storage-backed or in-memory safe-mode path when browser privacy settings
  deny `localStorage`.
- **Chore: release readiness artifact build.** `npm run build:userscript`
  now emits the CycloneDX production SBOM, release manifest, and SHA256SUMS,
  and `npm run release:prepare` builds those artifacts before enforcing the
  local release-readiness gate.
- **Fix: v4.46.14 release-doc truth gate.** Active architecture, repo-settings,
  and signing-key docs now match the local-only build/release policy and current
  product version, and `check-versions` fails if active docs drift back to
  retired workflow paths, retired research-report links, or stale current-version
  claims.
- **Feat: v4.46.13 subscription OPML bridge.** Subscription Groups can export
  and import OPML with duplicate-channel handling, malformed-file recovery,
  capped group/channel rows, and Undo-backed import status while keeping
  JSON/CSV backups intact.
- **Chore: v4.46.12 userscript parity classification gate.** The userscript
  drift checker now classifies all extension-only feature IDs as chrome API,
  native companion, unsafe in userscript, intentional extension-only, or
  not-yet-ported; new unclassified IDs now fail local checks with the allowed
  class list.
- **Fix: v4.46.11 legacy health token echo switch.** Astra Downloader now has a
  `LegacyHealthTokenEcho` / `ASTRA_LEGACY_HEALTH_TOKEN_ECHO=0` cutover gate
  that suppresses `/health` token disclosure for non-native callers, and the
  extension reports a `native-channel-required` recovery path instead of a
  misleading install prompt.
- **Fix: v4.46.10 downloader failure recovery codes.** Astra Downloader now
  classifies PO-token, provider-staleness, SABR, Deno, sign-in, ffmpeg, and
  network failures with stable `error_code` values; the extension and
  userscript show matching recovery guidance and record the code in
  diagnostics.
- **Polish: v4.46.9 dashboard and popup degraded states.** Side-panel
  diagnostics now hide empty metric chips, render structured recovery states,
  and explain unavailable storage; the toolbar popup now treats missing
  extension storage as preview mode instead of corruption, adapts to narrow
  public preview containers, and hides unavailable version badges.
- **Fix: v4.46.8 live Theater Split title containment.** Live split headers now
  remove the title line clamp, grow to the full wrapped title height, and cap
  misreported native action-control widths so live titles no longer clip or
  trail off the right pane on narrow chat layouts.
- **Fix: v4.46.7 live Theater Split title wrapping.** Live split headers now
  bound the native action column, wrap long stream titles inside the right
  pane, grow the measured header height, and offset live chat below the title
  area in the Chrome extension and standalone Theater Split userscript.
- **Polish: v4.46.6 settings modal refresh.** Reworked the in-page settings
  shell with a dedicated PIN/header action group, tighter search/sidebar copy,
  bounded desktop layout, aligned feature rows, custom select chrome, stronger
  player-overlay z-index, and refreshed Chrome reload artifacts.
- **Release: v4.46.5 Chrome reload build.** Product version surfaces now
  agree at `4.46.5`, and fresh Chrome/Firefox validation artifacts plus the
  userscript copy were rebuilt from the polished settings/dashboard code.
- **Polish: settings and diagnostic dashboard experience.** Reworked the
  side-panel/sidebar dashboard into a premium grouped diagnostics surface,
  upgraded Quick Settings search/filter states, added visible status feedback
  to in-page settings save/import/export/reset flows, and tightened side-panel
  hidden/focus accessibility contracts.
- **Docs: companion release status sync.** `docs/native-messaging-token-bootstrap.md`
  reflects the implemented native-first token bootstrap with legacy `/health`
  fallback, and README / blocked-roadmap notes match the `v4.46.4`
  release state where `AstraDownloader.exe` is attached but its `.sha256`
  sidecar still needs maintainer upload.
- **Refactor: video notes monolith peel.** The per-video local notes runtime
  now lives in `extension/features/video-notes/index.js` with inline fallback,
  manifest/userscript bundle wiring, raw-CSS userscript parity, and focused
  peel coverage.
- **Feat: Firefox diagnostic sidebar fallback.** Firefox builds now get a
  `sidebar_action` entry pointing at a sidebar version of the existing
  diagnostic dashboard, while Chrome keeps the `side_panel` manifest path.
- **Refactor: settings panel monolith peel.** The in-page settings panel
  controller, renderer, search/filter state, delegated UI listeners, and toggle
  refresh path now live in `extension/features/settings-panel/index.js` with
  inline fallback, manifest/userscript bundle wiring, and focused peel coverage.
- **Refactor: digital wellbeing monolith peel.** The break-reminder,
  daily-cap, and day-rollover timer runtime now lives in
  `extension/features/digital-wellbeing/index.js` with inline fallback,
  manifest/userscript bundle wiring, and focused peel coverage.
- **Refactor: subscription groups monolith peel.** The subscription-groups
  runtime now lives in `extension/features/subscription-groups/index.js` with
  an inline `ytkit.js` fallback, manifest/userscript bundle wiring, and peel
  coverage for factory export, runtime surface, load order, and delegation.
- **Feat: transcript study batch export.** Study / Work Export can now queue
  visible watch, playlist, and channel videos for local transcript fetches,
  show per-video pending/success/failure state, and export paired Markdown
  plus JSONL study packs with capped queue size, capped retries, timestamps,
  language metadata, and failure reasons.
- **Feat: external API health dashboard.** SponsorBlock, DeArrow, and Return
  YouTube Dislike now report last success, error class, cache/fallback state,
  and request budget into popup/sidepanel diagnostics and saved bug-report
  bundles.
- **Security: native-messaging token bootstrap cutover.** Astra Downloader now
  registers Chrome/Firefox native host manifests for configured extension IDs,
  the extension prefers the browser-pinned native token before `/health`, and
  `/health` suppresses token echo once native bootstrap succeeds.
- **Feat: Audio pan control.** New `audioPan` range setting (-1.0 to 1.0)
  adds a `StereoPannerNode` to the SharedAudio MAIN world audio graph.
  Default 0 (center). Bridges to MAIN world via `data-ytkit-audio-pan`
  attribute. i18n keys added across all 11 locales.
- **Feat: Focus preset for onboarding wizard.** New `presetFocus` preset
  (4th option alongside Privacy, Researcher, Power User) enables distraction-
  removal features: hide Shorts, related videos, infinite scroll, notifications,
  autoplay + Zen Mode, Digital Wellbeing, Focused Mode, auto-close popups.
  Toggle off restores prior values. Onboarding wizard button added to popup.
  i18n keys added across all 11 locales.
- **Docs: Trust & Transparency section in README.** Added 8-point trust
  summary: open-source, no telemetry, SBOM/attestation, external CRX signing,
  credential scrub, profile-split permissions, 26+ hardening passes, privacy
  policy.
- **Security: Sanitizer API progressive adoption.** `setTrustedHTML()` in
  `core/trusted-html.js` now feature-detects `Element.prototype.setHTML`
  (Chrome 146+, Firefox 148+) and uses browser-native sanitization when
  available. Falls back to the existing DOMParser + TrustedTypes path on
  older browsers.
- **Feat: DeArrow Casual Mode.** New `deArrowCasualMode` setting (off by
  default). When enabled, keeps descriptive original titles unchanged and only
  replaces titles that have crowd-submitted DeArrow alternatives. Gates the
  local fallback formatting path so videos without community submissions show
  their original metadata. i18n keys added across all 11 locales.
- **i18n: complete Russian locale translation.** Translated 66 placeholder-
  identical keys to Russian. Coverage jumped from 92.2% to 98.9% (1 remaining
  placeholder-identical key). All 11 locales now above 97%.
- **Fix: userscript drift checker, exclude extension-only download-ui module.**
  Added `EXTENSION_ONLY_FEATURES` allowlist to `check-userscript-drift.js` so
  `features/download-ui/index.js` (which depends on chrome.downloads) is not
  flagged as a missing V5_BUNDLE_MODULES entry. Drift check now passes clean.
- **Security: SponsorBlock anti-detection monitoring.** Skip timing now includes
  50-200ms random jitter to reduce detection fingerprint (SponsorBlock #2290).
  Added periodic `_checkAntiAdblock` monitor that detects YouTube enforcement
  warning DOM elements and records to DiagnosticLog. Timer cleaned up on destroy.
- **A11y: Side Panel accessibility parity with popup.** Added landmark roles
  (`banner`, `main`, `contentinfo`), `aria-labelledby` on all sections,
  `aria-live="polite"` on dynamic counts, `role="status"` on empty states,
  `aria-controls` on the search input, `aria-label` on every setting toggle
  row and the refresh button, skip-link to settings, and `:focus-visible`
  styles on all interactive elements. Static ARIA attributes increased from
  8 to 21 (plus JS-generated per-row attributes). 3 new hardening tests pin
  the a11y surface.
- **Security: pin aria2c external-downloader ban (CVE-2026-50574).** Verified
  the companion never passes `--external-downloader aria2c` to yt-dlp. Added
  two source-analysis tests asserting the invariant: no `aria2` references and
  no `--external-downloader` flag in the download subprocess construction.
- **Fix: merge all MAIN world audio into single AudioContext.** Mono-to-stereo
  (Feature 3) and volume boost/normalization (Feature 4) each had independent
  AudioContexts calling `createMediaElementSource()` on the same video, a
  Web Audio API spec violation that causes `InvalidStateError`. Consolidated
  into a single shared graph: source -> monoMerge -> compressor -> gain ->
  destination. Each node passes through when its feature is disabled.
- **Fix: native messaging double-sendResponse race.** The `NATIVE_MSG_GET_TOKEN`
  handler's timeout, onMessage, and onDisconnect callbacks all called
  `sendResponse`. Added a `responded` guard so only the first path through
  delivers the response.
- **Fix: download-ui health panel `_poll()` undefined.** The Deno provisioning
  success callback called `this._poll()` which doesn't exist. Changed to
  `this._render()`. Also added `_destroyed` guard to the 30s poll interval.
- **Fix: download popup missing aria-expanded.** Speed popup correctly set
  `aria-expanded` on its anchor but download popup didn't. Added consistent
  aria-expanded management to the download popup.
- **Fix: sidepanel setting names.** Toggle labels now convert camelCase keys
  to human-readable form (`hideCreateButton` → `Hide Create Button`).
- **SharedAudio: volume boost + audio normalization.** New MAIN world audio
  features via `ytkit-main.js`: `volumeBoost` amplifies audio beyond 100%
  via a GainNode (1-10x, configurable via `volumeBoostLevel` range setting);
  `audioNormalization` compresses dynamic range via a DynamicsCompressorNode
  so quiet and loud passages play at similar volume. Both share a single
  AudioContext and audio graph (source -> compressor -> gain -> destination).
  Off by default; i18n keys added across all 11 locales.
- **Native messaging token bootstrap.** Extension-side `NATIVE_MSG_GET_TOKEN`
  handler in background.js uses `chrome.runtime.connectNative()` to request
  the companion token via a browser-pinned stdio pipe. Falls back to HTTP
  `/health` when native messaging is unavailable or the host manifest is
  not registered. `nativeMessaging` permission added to manifest; rationale
  doc updated. Companion-side handlers were already scaffolded.
- **Monolith decomposition: Download UI peel.** Extracted 1,626 lines of
  download UI code into `extension/features/download-ui/index.js`:
  MediaDLManager singleton, ytKitDownload orchestrator, showDownloadPopup,
  showDownloadProgress, downloadHealthPanel, downloadStreamLinksPanel,
  downloadCobaltFallback, downloadHistoryPanel. Monolith delegates through
  the factory with inline fallback. 826 tests pass (5 new).
- **Companion module split.** Split `astra_downloader.py` into focused
  re-export modules: `config.py`, `download.py`, `health.py`, `routes.py`,
  `gui.py`. Each module is independently importable for testing. The main
  entry point and test import path unchanged. All 146 Python tests pass.
- **Userscript: subscription groups.** Ported group CRUD, chip filtering,
  6 sort modes, digest panel, channel membership editor, CSV/JSON
  export/import, content-type filter, and new-since-last-visit markers
  to the userscript. Omits AI tags (Chrome API) and queue playback.
- **Chrome Side Panel: settings panel.** The Side Panel diagnostic dashboard
  now includes a full schema-driven settings panel with search filter,
  toggle switches, and live sync to YouTube tabs. Persists across SPA
  navigation (unlike the in-page panel). Loads `settings-schema.js` for
  the full 380-entry schema. Firefox falls back to the in-page panel.
- **Userscript: SponsorBlock integration.** The userscript now fetches
  crowdsourced skip segments via the SponsorBlock hash-prefix privacy API,
  auto-skips enabled categories during playback, and renders colored
  segment bars on the progress bar. Same 9 category toggles as the
  extension (sponsor, intro, outro, selfpromo, interaction, music_offtopic,
  preview, filler, poi_highlight). Uses GM_xmlhttpRequest for cross-origin
  API access. Cached locally with 12-hour TTL and 500-entry LRU cap.
- **Popover API adoption for player popup menus.** Speed popup and
  download popup now use `popover="auto"` with `showPopover()` /
  `hidePopover()` when the Popover API is available (Chrome 114+,
  Firefox 125+, Safari 17.4+). Provides native dismiss-on-outside-click
  and Escape handling via the platform. Manual click/keydown listener
  fallback retained for browsers without support.
- **i18n: batch-translate feature definitions across all 10 locales.**
  All `feature_*_name` and `feature_*_desc` keys translated from English
  to Arabic, German, Spanish, French, Italian, Japanese, Korean, Brazilian
  Portuguese, Russian, and Simplified Chinese. Coverage jumped from
  21-27% to 92-99% across all non-EN locales (889 EN keys). Unblocks
  credible CWS/AMO multi-language submission claims.
- **Security: cap regex input length for user-supplied filter patterns.**
  `hideVideosFromHome` regex tests now cap title at 500 chars, channel at 200.
  `commentFilterManager` regex tests cap body at 2,000 chars, author at 200.
  Bounds worst-case backtracking time regardless of pattern complexity.
- **Perf: popup toggle click delegation.** Replaced per-row
  `addEventListener('click')` in `render()` with a single delegated click
  handler on `#toggles`. Eliminates detached-DOM listener accumulation
  when the toggle list is rebuilt on every setting change.
- **Fix: DeArrow cache timestamp gate.** `_doFetch()` now checks whether
  the existing cache entry has a newer `_ts` before overwriting, preventing
  a staler concurrent response from replacing fresher data.
- **Security: companion subprocess env whitelist.** yt-dlp subprocesses now
  receive a minimal whitelisted environment (`PATH`, `SYSTEMROOT`, `TEMP`, etc.)
  instead of the full `os.environ.copy()`. Prevents a compromised `PYTHONPATH`
  or `LD_LIBRARY_PATH` from hijacking yt-dlp execution.
- **Security: companion download size cap.** New `MaxFileSizeMB` config key
  (default 0 = unlimited) passes `--max-filesize` to yt-dlp when set. Prevents
  disk exhaustion from queueing extremely large videos.
- **Security: companion queue size cap.** Download queue hard-capped at 200
  total entries (`MAX_QUEUED_TOTAL`). Prevents memory exhaustion from a
  compromised extension flooding `/download` with requests.
- **Security: fix double-sendResponse race in EXT_FETCH.** The `responded`
  guard was scoped inside `startFetch()` but the permission-check `.catch()`
  path was outside that scope. If `startFetch()` threw synchronously after
  the timeout timer was armed, both the `.catch()` and the timeout could
  call `sendResponse`. Hoisted `responded` to the outer scope and added
  a guard on the `.catch()` path.
- **Security: harden response header reconstruction.** Strip `\r\n` from
  response header values before joining into the CRLF-delimited string
  returned to the content script. The Fetch API normalizes headers in
  practice, but the explicit strip prevents injection via any edge case.
- **Security: add sandbox attribute to age-restriction bypass iframe.**
  The embedded YouTube player iframe now carries
  `sandbox="allow-scripts allow-same-origin allow-presentation"` and
  validates the videoId format before constructing the embed URL.
- **Security: reject unsafe object keys in subscription group imports.**
  `_importGroups()` now checks `isSafeObjectKey()` on both group IDs and
  parent IDs, preventing `__proto__`/`constructor` prototype pollution
  from malicious JSON payloads.
- **Security: validate Innertube API key format in transcript service.**
  `_method2_InnertubeAPI()` now validates the extracted API key matches
  `^[a-zA-Z0-9_-]{10,}$` and uses `encodeURIComponent()` in the URL,
  preventing parameter injection from a crafted page.
- **Security: add cookie domain allowlist to companion downloader.**
  `write_cookies_netscape()` now rejects cookies whose domain is not in
  `ALLOWED_COOKIE_DOMAINS` (YouTube, Google auth). Prevents a compromised
  extension from injecting cookies for arbitrary domains into the yt-dlp
  cookie jar.
- **Security: add X-Content-Type-Options and X-Frame-Options headers to
  companion Flask responses.** Defense-in-depth for the local REST API.
- **Fix: mono-to-stereo AudioContext leak on disable.** Disabling the
  feature previously called `syncMerge()` (adjusting channel count) but
  left the AudioContext, source node, and gain node alive. Now calls
  `cleanup()` to properly close the AudioContext and disconnect all nodes.
- **Fix: data-flow origin matching logic error.** `originMatchesManifest()`
  used a bidirectional `startsWith` check that incorrectly matched
  `https://youtube.com` against `https://www.youtube.com/*`. Replaced
  with proper URL parsing and hostname comparison.
- **Privacy: strip query/fragment from tab URL in selector-health reports.**
  The copy-to-clipboard and bug-report export now include only the origin
  and pathname, preventing accidental disclosure of private playlists or
  video IDs in pasted issue reports.
- **Chrome Side Panel dashboard:** new `sidepanel.html` provides a persistent,
  resizable diagnostic dashboard with feature init timing, selector health, and
  storage stats. Opens via the "Dashboard" button in the popup. Chrome-only
  progressive enhancement (Firefox hides the button; the `sidePanel` permission
  and `side_panel` manifest entry are stripped from Firefox builds by
  `manifest-patch.js`). The side panel runs in the extension context, no
  Trusted Types concerns. Permission rationale doc updated.
- **Mono-to-stereo audio conversion:** new `monoToStereo` feature uses the MAIN
  world Web Audio API bridge to force mono downmix via a channelCount=1 gain node,
  then the browser's built-in mono-to-stereo upmix centers the signal equally in
  both ears. Fixes one-sided recordings, lectures, and old content that sounds
  unbalanced on headphones. Off by default; the audio graph stays passthrough
  when disabled so stereo content is unaffected.
- **Onboarding wizard:** the first-run welcome card now has a second step after
  profile selection (Store-Safe / GitHub-Full). Step 2 offers three preset
  profiles, Privacy, Researcher, Power User, or a "Skip" option for manual
  configuration. Selecting a preset applies it via the existing recipe-toggle
  system with backup snapshots for safe toggle-off.
- **Structured companion error log:** `write_persistent_log` now records entries
  to a 20-entry in-memory ring buffer alongside the disk log. The `/health`
  endpoint includes a `recentErrors` array with the latest log entries, making
  companion-side diagnostics accessible from the extension's diagnostic download.
- **Crash-loop auto-recovery:** if the content script crashes 3+ times within
  30 seconds (tracked via localStorage timestamps), Astra Deck auto-enters safe
  mode and shows a 15-second toast explaining what happened. The counter is
  cleared on successful init. This protects against corrupted-settings crash
  loops that would otherwise require the user to know about `?ytkit=safe`.
- **Feature performance dashboard:** new popup section showing the slowest
  feature init times with visual bars. Queries the content script via
  `YTKIT_GET_FEATURE_PERF` for lifecycle timing data. Features > 50ms are
  flagged in red. Hidden when no YouTube tab is active.
- **Subscription content-type filter:** `subscriptionFilterLive` and
  `subscriptionFilterStreamed` toggles hide live/upcoming and previously-streamed
  cards from the subscription feed. Uses CSS class filtering alongside the
  existing group filter.
- **Video Flip:** new `videoFlip` feature with `videoFlipMode` select
  (none/horizontal/vertical/both). Mirrors the video via CSS `scale` property,
  composing cleanly with existing `videoRotation` transforms. Useful for mirrored
  dance tutorials, text readability, and flipped recordings.
- **Security: pin Werkzeug >= 3.1.6 and Jinja2 >= 3.1.6 in requirements.txt.**
  Flask 3.1.3 did not constrain these transitive dependencies. CVE-2026-21860
  and CVE-2026-27199 (Werkzeug path traversal via Windows device names in
  `safe_join()`) and CVE-2025-27516 (Jinja2 sandbox escape) are now floor-pinned
  so fresh installs and CI cannot resolve to vulnerable versions.
- **Feature module test coverage:** added dedicated test files for 9 peeled
  feature modules that lacked unit coverage: return-dislike, player-dock,
  youtube-music-compat, blue-light-filter, subtitles, home-subs-css,
  video-filters, wave-8-css, theme-css. All 14 peeled modules now have
  test files in `tests/features/`. Total test count: 821 (up from 800).
- **Reliability: companion Deno provisioning error logging + temp cleanup.**
  `provision_deno()` silently swallowed all exceptions via bare
  `except Exception: return None`. Now logs errors to the persistent log.
  Also cleans up partial `tmp_exe` extraction artifacts in the `finally`
  block to prevent orphaned temp files on permission errors.
- **Reliability: add catch handlers to SponsorBlock segment reload promises.**
  Three `_loadForVideo().then(...)` calls in the SponsorBlock peeled module
  and monolith fallback lacked `.catch()` handlers, risking unhandled
  promise rejections on network errors or unexpected runtime exceptions.
  Added `.catch(() => {})` with `reason:` comments.
- **Security: scrub DeArrow private userID from settings exports.**
  The `ytkit-da-user-id` storage key (locally generated DeArrow voting
  identity) was not covered by the `ALWAYS_SCRUB_KEY_PATTERNS` in
  `core/policy-profile.js`. Settings exports would include the raw user
  ID, allowing cross-device identity correlation. Fixed: added explicit
  pattern `^ytkit-da-user-id$` to the scrub list.
- **Audit: fix 4 bugs from PO Token resilience refactor:**
  - Transcript viewer: `trackLabel` variable was scoped inside an `else`
    block but referenced outside it, causing `undefined` in the metadata
    bar. Fixed: `trackLabel` now declared at correct scope.
  - Subtitle download: `track.languageCode` referenced an undeclared
    variable after refactor to `fetchTranscriptWithFallback`. Fixed: uses
    `result.track?.languageCode` now.
  - AI summary: redundant engagement-panel fallback after
    `fetchTranscriptWithFallback` already covers it. Fixed: removed dead
    code path.
  - Transcript fetch helper: added guard for missing/corrupt `baseUrl`
    on caption tracks to prevent fetching `undefined&fmt=json3`.
  - Fixed curly/smart apostrophes (`'`) in string literals that caused
    JavaScript syntax errors breaking the content script parser.
- **Transcript PO Token resilience:** all transcript fetch paths (transcript
  viewer, subtitle download, AI video summary, local AI summary, transcript
  Q&A, transcript index) now fall back to engagement-panel HTML scraping when
  YouTube's timedtext API returns empty or errors due to Proof-of-Origin
  Token requirements. Failures are logged to the diagnostic log under the
  `transcript-po-token` category. New shared `fetchTranscriptWithFallback()`
  and `_scrapeEngagementPanelTranscript()` helpers replace direct
  `captionTrack.baseUrl + '&fmt=json3'` fetches.
- **DeArrow voting:** new `deArrowVoting` feature adds thumbs up/down vote
  buttons on watch-page titles replaced by DeArrow. Votes use a locally
  generated private userID that never leaves DeArrow requests and is
  excluded from settings exports. The DeArrow `_processPage` now stamps
  replaced titles with `data-ytkit-dearrow-original` and
  `data-ytkit-dearrow-uuid` attributes. Off by default; extension-only.
- **Threaded comment DOM adaptation:** updated `core/selector-packs/comments.js`
  with threaded reply container selectors (`#more-replies-sub-thread`,
  `#expanded-threads`, `#expander-contents`) for YouTube's 3-level nested
  comment threading (Jan-March 2026 rollout). Verified that `commentSearch`,
  `commentNavigator`, `sortCommentsNewest`, and `commentEnhancements` all
  handle nested replies correctly through existing `textContent` and
  thread-level traversal patterns.
- **CSS Anchor Positioning for popups:** the speed popup and download popup
  now use CSS Anchor Positioning (Baseline 2026: Chrome 125+, Firefox 147+)
  when available. Popups are anchored to their trigger buttons with automatic
  flip-block fallback. JS `getBoundingClientRect` positioning is kept as a
  fallback for browsers that don't support `anchor-name`. No visual change
  on supported browsers, positioning is identical but now handled by CSS.
- **Transcript Q&A (Chrome Prompt API / Gemini Nano):** new
  `localAiTranscriptQa` feature adds a "Q&A" button next to the AI summary
  controls. When Chrome 138+'s Prompt API is available, users can ask
  questions about the current video's transcript and get on-device answers
  from Gemini Nano. No API keys needed; runs entirely locally. Graceful
  fallback when the API is unavailable. Off by default. Added `promptApi`
  capability probe to detect API availability.

- **DeArrow monolith peel:** the DeArrow feature (API fetch, branding cache,
  title formatting, thumbnail replacement) is now in
  `features/dearrow/index.js`. The monolith delegates to the factory via
  `YTKitFeatures.createDeArrowFeature(deps)` with the inline implementation
  as a compatibility fallback.
- **SponsorBlock monolith peel:** the ~480-line SponsorBlock feature
  (hash-prefix API fetch, segment cache, skip scheduling, progress bar
  painting) is now in `features/sponsorblock/index.js`. The monolith
  delegates to the factory via
  `YTKitFeatures.createSponsorBlockFeature(deps)` with the inline
  implementation as a compatibility fallback.
- **Chrome Language Detector API for antiTranslate:** when Chrome 138+
  Language Detector API is available, the antiTranslate feature uses it to
  detect whether a video title/description has been auto-translated by
  YouTube. Falls back to the existing text-comparison heuristic when the
  API is unavailable. Added `languageDetector` capability probe.
- **Return YouTube Dislike feature peel:** the ~200-line RYD feature
  (API fetch, cache, dislike pill, ratio badge) is now in
  `features/return-dislike/index.js`. The monolith delegates to the factory
  via `YTKitFeatures.createReturnDislikeFeature(deps)` with the inline
  implementation as a compatibility fallback.
- **Download outcome telemetry:** download completion, failure, skip, and
  cancellation now record entries in the diagnostic log under the
  `download-outcome` category. The diagnostic download JSON includes
  these entries for troubleshooting download complaints.
- **SponsorBlock-adjusted remaining time:** when both `remainingTimeDisplay`
  and `sponsorBlock` are enabled, the remaining time display now subtracts
  the total duration of auto-skip segments ahead of the current playback
  position. Matches the common adjusted-remaining-time behavior.
- **SABR download failure diagnostic:** when yt-dlp fails because all available
  formats were SABR-only, the download progress panel now shows a clear error
  message explaining the limitation instead of a generic failure. The download
  health panel surfaces a new "SABR: limited" warn pill so users understand why
  some videos may not download. Companion `/health` now includes `sabrSupport`
  field.
- **i18n coverage CI gate:** `scripts/i18n-coverage.js` gains `--fail-above <n>`
  flag that exits non-zero when any non-English locale exceeds n
  placeholder-identical keys. Wired into `npm run check` at threshold 670
  (just above the current worst-case locale, ratchets down as translations
  land). Prevents locale coverage regression.
- **View Transitions on SPA navigation:** `core/navigation.js` now wraps
  navigate-rule execution in `document.startViewTransition()` when available
  (Baseline 2025, all major browsers). Feature UI teardown/rebuild animates
  smoothly on YouTube SPA navigation. Falls back to direct execution on
  browsers without support.
- **Companion auto-provisions Deno:** when yt-dlp >= 2026.04 needs an
  external JS runtime and no Deno is found on PATH, the companion
  auto-downloads Deno into `%LOCALAPPDATA%\AstraDownloader\deno\` during
  setup. New `/provision-deno` POST endpoint lets the extension trigger
  on-demand provisioning. The health panel Deno pill is now clickable when
  Deno is missing, one click triggers auto-provision. `probe_deno_runtime`
  now returns a `source` field (`bundled` or `system`). The yt-dlp
  subprocess PATH is prepended with the bundled Deno directory when present.
- **Subscription group CSV export:** new CSV button alongside the existing
  JSON export on the subscription groups toolbar. RFC 4180 compliant with
  formula-injection neutralization. Columns: Group, Channel, Handle, URL.
- **Onboarding preset profiles:** three curated settings bundles, Privacy
  (clean URLs, no Shorts, no AI Summary), Researcher (transcript viewer,
  bookmarks, watch time, AI summary), and Power User (speed, stats, A-B
  loop, focused mode). Each follows the existing recipe-toggle pattern with
  backup snapshot for safe toggle-off. All off by default.
- **Settings PIN protection:** optional 4-6 digit PIN gates the in-page
  settings panel and popup management actions (export/import/reset). PIN
  stored as SHA-256 hash in `chrome.storage.local` (standalone key,
  separate from settings export). Set/change/clear via the PIN button in
  the settings panel header. "Forgot PIN?" recovery clears all settings.
  Credential scrub pattern added to `policy-profile.js`.
- **Document PiP cross-browser:** updated `popOutPlayer` for Firefox 151+
  stable Document PiP support (no about:config flag needed). Added
  `documentPip` capability probe so the popup can surface availability.
  Firefox fallback message now version-aware, 151+ gets a generic retry
  hint, older Firefox gets an upgrade suggestion.
- **Per-feature performance timing:** `initFeatureLifecycle` and
  `destroyFeatureLifecycle` now capture `performance.now()` elapsed time.
  `initMs`/`destroyMs` fields are stored in the registry health snapshot
  and the lifecycle snapshot, surfaced in the diagnostic download JSON.
- **yt-dlp pin bump 2026.3.17 → 2026.6.9:** closes three CVEs (cookie leak
  with curl, dangerous file type creation, aria2c manifest vulnerability) and
  picks up YouTube extractor improvements. The companion does not use `--exec`
  or aria2c, so the yt-dlp 2026.06.09 breaking changes are non-impacting.
- **SponsorBlock per-channel profiles:** added an opt-in watch-page channel
  chip for overriding SponsorBlock skip categories per channel, with profile
  data capped at 500 entries and wired through schema/defaults/export guards.
- **Theater Split premiered-video comments:** hidden/collapsed live-chat
  placeholders no longer switch the right panel into chat mode when the watch
  page has a normal comments surface. Premiered videos now keep comments
  visible instead of reserving a blank chat band in `#ytkit-split-right`.
- **Dependency review enforcement:** removed the `DEPENDENCY_REVIEW_REQUIRED`
  advisory gate; the dependency-review CI job now always fails the workflow run
  on moderate-or-higher vulnerabilities without `continue-on-error`.
- **Arabic locale + RTL support:** added `extension/_locales/ar/` with 865
  translated keys. Popup and settings panel dynamically set `dir="rtl"` for RTL
  locales (Arabic, Hebrew, Farsi, Urdu). RTL CSS overrides handle search icons,
  switch toggles, sidebar borders, and language selector layout.
- **Zen Mode:** new `zenMode` watch-page feature that dims the page around the
  video player using a static CSS `::before` overlay. It avoids
  `backdrop-filter` so the focus effect stays cheap on long YouTube sessions.
- **Sleep Timer polish:** replaced the blocking browser prompt with an inline
  player popover, quick minute presets, validation feedback, and cleanup on
  cancel/start/destroy. Settings copy now describes the workflow directly.
- **Userscript overlay hardening:** removed blur filters from injected chips,
  dropdowns, miniplayer chrome, and page-modal overlays so long sessions avoid
  expensive live backdrop effects.
- **Dependency hardening:** updated the Firefox tooling chain to `web-ext`
  10.4.0, clearing vulnerable dev transitive packages including `shell-quote`,
  `tmp`, and `undici`.
- **Play subscription group as queue:** "Play All" button on the subscription
  group toolbar collects visible video IDs and opens `/watch_videos` (capped at
  50 IDs) in a new tab.
- **Companion update TOCTOU fix:** the PowerShell/Python update helper now
  re-verifies the staged EXE's SHA-256 digest before `MoveFileEx`, closing the
  time-of-check-to-time-of-use window.
- **ESLint 10 config consolidation:** deduplicated four config blocks into two
  using shared plugin and languageOptions objects; confirmed no deprecation
  warnings on ESLint 10.2.1.
- **crx3 supply chain audit:** verified all 6 transitive deps are MIT/BSD,
  `protocol-buffers-schema` is post-advisory, `npm audit` clean.
- **Playlist search:** new `playlistSearch` feature adds a debounced search
  input above playlist panels; filters items by title with Escape-to-clear.
- **Chrome Translator API:** transcript viewer shows a "Translate" button when
  Chrome's built-in Translator API is available (138+). Translates cue text
  on-device with auto-detected source language; "Show Original" toggles back.
  Graceful degradation when API unavailable.
- **Classic Player Chrome:** new `classicPlayerChrome` toggle restores the
  pre-Delhi/Liquid Glass player look in one click, opaque square controls,
  solid red 3px progress bar, transparent time wrapper, no frosted glass on
  player overlays. CSS-only, no DOM rebuild.
- **Video age newest highlight:** `videoAgeColors` now highlights the freshest
  video on the subscriptions page with a stronger green glow and auto-scrolls
  to it on first load. Navigate resets the scroll target.
- **Userscript drift guard:** new `scripts/check-userscript-drift.js` (wired
  into `npm run check`) enforces the V5_BUNDLE_MODULES ↔ manifest feature
  module parity contract. New peeled features that land in the manifest without
  a matching bundle entry fail CI.

## [4.46.3] (2026-06-10)

Deep engineering + product-quality audit pass across the extension, userscript,
companion app, build system, and CI.

### Repo & CI baseline
- **Restored the public product-doc set** (changelogs, INSTALL, CONTRIBUTING,
  SECURITY, HARDENING, ROADMAP, docs/, GitHub issue/PR templates) that the
  markdown purge untracked: the validate suites read these files, so any fresh
  clone failed `npm test` and `pytest`, every docs link in the README 404'd,
  and the store-required privacy-policy URL was unreachable. True working
  notes stay local-only.
- **Added `.gitattributes` (eol=lf):** a `core.autocrlf=true` Windows checkout
  failed 8 tests that were green in CI because the suite slices sources with
  `\n`-anchored regexes. Checkouts now match the Linux runners on every
  platform.
- **Release attestation is now retryable:** the v4.46.2 release run failed on a
  transient sigstore/rekor timeout after a successful build. Attestation gets a
  second attempt before failing, and the build job has a timeout.

### Security & data integrity
- **Settings backups no longer re-enable features on import.** Schema-only
  exports stripped the internal version stamp, so every import re-ran the
  legacy migrations and force-flipped `hidePinnedComments` /
  `autoExpandComments` back on. Imports now seed from the backup's schema
  version, and the seeding migrations only apply when the key is absent
  (popup and in-page importers).
- **Mixed-version safety:** the storage-change relay and profile load no longer
  lower a newer settings-schema stamp written by a newer build (the same
  downgrade hazard 4.46.1 closed for `load()`).
- **Companion: crashed download loops no longer orphan yt-dlp.** The
  exception path now terminates the process tree before the in-use cookie
  jar is deleted.
- **Companion: self-update can no longer reinstall the same binary in a loop**
  when the main-branch version is bumped ahead of the published release, the downloaded artifact's digest is compared against the running binary
  and the last-installed digest.
- **Companion: bounded helper downloads** (yt-dlp/ffmpeg/update fetches now
  enforce a 500 MB ceiling while streaming) and the yt-dlp/ffmpeg version
  caches are lock-guarded like the other probe caches.
- **Build artifacts can no longer ship a stray key:** `.pem`/`.log` files
  inside `extension/` are excluded from staging, and the release-readiness
  gate scans the whole extension tree for keys instead of just the repo root.
- **Bug-report bundles** now redact via the same scrub patterns as settings
  exports, so the two redaction surfaces can't drift.

### Fixed, extension
- **Video Notes:** a note typed within the save-debounce window of a
  navigation was saved under the *next* video's id (and clearing a note could
  delete the next video's note). Pending saves are captured per-video and
  flushed before teardown.
- **Subscription Groups:** groups can finally be populated from the UI, an
  "Edit channels" panel adds/removes the channels rendered in the feed
  (the old description promised drag-in that never existed); selecting an
  empty group now shows an explanatory notice instead of a blank feed;
  "YouTube default" sort actually restores the original order instead of
  keeping the previous mode's ordering; the duration sort reads badges on
  the new lockup-view-model cards instead of mis-parsing title timestamps;
  the digest "Mark read" toast counts channels, not videos; staged
  unsubscribes past their 30-day undo window are now actually pruned; and
  toggling the feature on from a non-subscriptions page no longer leaves it
  inert until the second visit.
- **Stream Links panel:** no longer serves the cold-load video's expired
  stream URLs after SPA navigation, it reads the live player response,
  validates the video id, and closes on navigation.
- **Download health pill / Cobalt fallback:** untracked navigation timers
  could resurrect the UI (and fire health probes) after the feature was
  disabled; timers are tracked and cleared.
- **Theater Split:** disabling the feature while a watch page was still
  loading could mount a style-less zombie overlay with no teardown path, pending element-waits are now cancelled on destroy (module and fallback).
- **Transcripts:** the DOM-panel fallback emitted Innertube continuation
  tokens as fetch URLs (turning "no transcript" into a fake network error),
  and a valid-but-empty json3 response blocked the XML fallback.
- **Predicate filters:** malformed numbers (`1.2.3`) now fail at compile time
  with a position instead of silently compiling an always-false predicate.
- **Popup:** clearing the search via × or Escape now also resets the schema
  overview; inline number/string editors clamp through the same policy as
  imports; a storage-corruption warning no longer triggers an endless
  diagnostic write/render loop while the popup is open.

### Fixed, userscript & standalone scripts
- **The MediaDL install prompt pointed at a deleted PowerShell installer
  (HTTP 404) and asked users to `irm | iex` it.** All four install surfaces
  now download the signed-release `AstraDownloader.exe` directly.
- **Transcript fallback sent a poison placeholder API key** (guaranteed 400)
  when page extraction failed; the Innertube method now fails over cleanly.
- The `@description` no longer advertises SponsorBlock (extension-only);
  companion health checks are single-flight like the extension.
- **theater-split.user.js** (v1.0.8) stands down when YTKit's built-in
  Theater Split is active instead of fighting it for the same gesture;
  **YT_Reaction_Spammer.user.js** (v0.3.1) gained update/download URLs (it
  could never auto-update), a corrected namespace, and a stand-down guard
  against YTKit's integrated spammer.

### UX, accessibility & theming
- **Toasts, panel search, and category headers are no longer suppressed for
  every install.** The maintainer's personal Stylebot rules in `early.css`
  hid the global toast (the product's only feedback/Undo surface), the
  settings panel's search box, and the per-category Enable-all switches for
  all users. They now live behind a new off-by-default "Compact Clean UI"
  preset (`cleanUiPreset`).
- **Light-theme support for in-page widgets:** the RYD pill, subscription
  toolbar/chips, transcript search button, and monetization pill were
  white-on-white on YouTube's light theme (≈1:1 contrast); each family now
  carries light-mode overrides.
- **Focus visibility:** the settings panel's generic `:focus-visible` ring
  computed to 1.26:1, it now uses the strong focus-ring token; muted help
  text was bumped from 3.87:1 to ≥4.5:1 contrast.
- **Reduced motion** now covers the install-prompt/download-panel entrance
  animations and the What's New badge; **forced-colors (Windows High
  Contrast) CSS is always injected** instead of hiding behind a default-off
  toggle that high-contrast users couldn't comfortably reach.
- Feature-card preview tooltips show on keyboard focus and mirror into
  `aria-description`; the stats overlay drops the hacker-green styling and
  exposes `aria-pressed`; the popup search documents its `risk:`/`category:`
  mini-DSL in a visible hint instead of a hover-only tooltip; popup hit
  targets meet the 24 px minimum; `<html lang>` follows the chosen locale.
- **Microcopy:** the local companion is called "Astra Downloader" everywhere
  (was a mix of MediaDL / Local downloader / Companion); the clipboard
  failure message no longer tells users to open DevTools.

### Build & gates
- **Windows release ZIPs/XPIs are valid again:** PowerShell 5.1
  `Compress-Archive` wrote backslash entry paths (AMO rejects these and
  Linux unzip mangles them); packaging now uses the system bsdtar with
  forward-slash entries.
- **Ephemeral CRX signing actually works:** validation builds previously
  signed each profile with a different throwaway key and the advertised key
  cleanup was dead code; both profiles now share one generated key that is
  verifiably deleted after the build.
- Gate hardening: `check-no-eval` no longer skips lines where a URL precedes
  the match; `check-contrast` rejects non-hex colors instead of silently
  evaluating against black; `check-versions` fails on an empty `--tag`; a
  new parity test pins the two duplicated manifest `content_scripts` lists
  to each other.

## [4.46.2] (2026-06-08)

### Fixed
- **Downloads:** the Cobalt fallback and the folder picker sent empty request
  bodies (wrong payload field), so both silently failed; corrected.
- **SponsorBlock:** a fetch that resolved after navigating to a different video
  could paint the previous video's segment bars and auto-skip with the wrong
  timestamps; the result is now discarded on navigation.
- **Subscription Groups:** deferred refresh timers were not cleared on
  navigation, which could stamp "last visited" for unrelated channels on another
  page; timers are now tracked and cleared. "Shortest first" sort now compares
  `MM:SS` and `HH:MM:SS` runtimes on the same scale.
- **Transcript:** timestamps past one hour now render `1:02:40` instead of
  `62:40` (viewer and export).
- **Userscript:** the download companion is now discovered across its fallback
  ports (not just 9751) and validated by service identity; the CPU-saver
  teardown no longer risks leaving page timers throttled.

### Changed
- Popup error messages announce more assertively for screen readers, toggling a
  setting keeps keyboard focus on the row, the companion update buttons only show
  on the full profile, and storage sizes/counts use locale-aware formatting
  (GB/TB and grouping separators).

### Docs
- Added [INSTALL.md](INSTALL.md) with step-by-step install instructions for
  Chrome/Edge, Firefox, and the userscript.

## [4.46.1] (2026-06-08)

### Security & reliability
- **EXT_FETCH credential-redirect leak closed.** Requests carrying cookies or an
  `Authorization` header now use `redirect: 'manual'` and reject the
  opaqueredirect, so secrets can't be resent to a redirect hop before the
  allowlist check.
- **Predicate-sandbox ReDoS guard hardened** with nested-group detection and a
  200-char source cap (the flat heuristics missed `((ab)*)*`-style patterns).
- **Downloader: server-side YouTube-only allowlist on `/download`** (closes the
  SSRF + cookie-scope exposure that previously lived only in the extension),
  plus a stall watchdog that kills a wedged yt-dlp instead of leaking a worker.
- **Native-messaging token-bootstrap scaffolding** (framing + handler + manifest
  builder + argv gate, all unit-tested and gated) plus
  `docs/native-messaging-token-bootstrap.md`, toward replacing the HTTP
  `/health` token disclosure.

### Settings & correctness
- **Settings export/import no longer hard-fails** for users who customized
  `sidebarOrder`; nullable-complex settings accept their populated runtime shape.
- **Downgrade safety:** opening older code against newer data preserves the
  future schema stamp instead of re-arming forward migrations.
- **Schema range/enum constraints** (`min`/`max`/`enum`) with clamp/coerce on
  import, sanitizing corrupted/hostile values instead of rejecting the snapshot.
- **Compact view-count parsing corruption fixed** ("1,234 views" no longer reads
  as 1) and centralized in `core/text-metrics.js` with a regression guard.
- `rememberVolume` persists a muted/0 level; `chronologicalNotifications`
  re-sorts late-arriving items; `qualityProfileMatrix` timer/observer leaks
  fixed; the IndexedDB transcript index is now LRU-bounded.

### UX
- **Baked-in avatar / home-shelf hides are now opt-out** via the new "Restore
  Native YouTube UI" toggle (default off; zero FOUC by default).
- The popup Reset reports honestly when Undo is unavailable (older Firefox)
  instead of promising a non-existent Undo button.

### Tooling / CI
- Enabled the repository Dependency-graph prerequisite so the Dependency review
  check actually runs instead of erroring "not supported".
- CONTRIBUTING documents the Windows/UNC `npm run` (cmd.exe) limitation and
  workarounds.

- **Locale proofing CSV hardening.** `npm run i18n:proofing-export` now
  neutralizes formula-like CSV cells before escaping, so generated translator
  handoff files can be opened in spreadsheet tools without treating source text,
  current locale text, proposed translations, or notes as formulas.

- **Locale proofing export added.** `npm run i18n:proofing-export` now writes
  translator-ready per-locale CSV files plus `index.json` under ignored
  `build/i18n-proofing/`, carrying unresolved feature name/description
  placeholders with blank `proposed_translation` and `notes` columns for
  native-speaker review.

- **Locale proofing queue added.** `npm run i18n:coverage` now separates exact
  reviewed brand/technical matches from unresolved identical-to-EN
  placeholders, emits a per-locale feature name/description proofing queue with
  sample keys, and `npm run i18n:coverage:warn` warns if unresolved feature copy
  rises above the current 582-message baseline. `scripts/generate-locales.js`
  now shares the reviewed do-not-translate policy and preserves proofed feature
  overrides when rewriting locale files.

- **Release digest verifier added.** `npm run release:verify-digests` compares
  uploaded GitHub Release asset `sha256:` digests against local
  `build/SHA256SUMS`, including the checksum file's own digest, and fails on
  missing, extra, duplicate, or mismatched assets. The command supports live
  `gh release view` data and offline fixture JSON for tests.

- **Release readiness report added.** `npm run release:readiness` now generates
  machine-readable JSON and Markdown under `build/release-readiness/`, checking
  version sync, release-manifest and SHA256SUMS coverage, SBOM presence, root
  signing-key absence, expected artifact inventory, and companion EXE/sidecar
  truth. The Build & Release workflow runs it with `--require-pass` after
  `npm run release:manifest` and before artifact upload.

- **Branch-scoped CodeQL alert remediation expanded.** Exact YouTube hostname
  parsing now replaces URL substring checks in channel/share/navigation paths,
  Disable SPA Navigation rejects non-http(s) schemes, Resume Playback Position
  stores sanitized video IDs in a `Map`, Quick Links accepts only YouTube-owned
  destinations and rebuilds anchors from a fixed YouTube origin, Quick Links
  SVG/label rendering uses DOM-created nodes, the userscript no longer ships a
  local TrustedHTML parser helper, transcript XML parsing avoids
  double-unescaping, build version bumps avoid read races, popup/i18n audit
  helpers avoid flagged sanitizer patterns, and the folder picker returns a
  generic UI error while writing only a generic local failure marker. Hardening
  tests now pin the remediated shapes across extension, userscript, scripts,
  build, and companion code.

- **Selector fixture match matrix expanded.** `npm run build:fixtures` now emits
  DOM-subset match evidence for 15 capture-backed surfaces across the existing
  home, watch, and live-chat MHTML corpus, plus public Shorts, search-results,
  channel, and embed-player capture fixtures generated through the new
  `npm run capture:surface` profiles. The selector regression derives the
  expected capture list from the fixture builder, keeps stable/fallback arrays
  synced with live selector packs, and fails if any registered capture loses all
  stable selector matches or if a release-blocking required selector stops
  resolving. History, Watch Later, and the open notifications menu remain
  account/menu-state capture work.

- **Chromium optional-host prompt-readiness smoke added.** `npm run
  smoke:optional-hosts` stages the store-safe Chromium manifest, opens the real
  extension popup in a fresh Chromium-family profile, seeds enabled optional
  enrichment features, and verifies that the Grant access banner lists all five
  missing runtime optional origins before any grant is accepted. The smoke falls
  back to Edge when managed Google Chrome blocks `--load-extension`. Headed
  Chromium modes now also cover denied prompts and accepted-then-revoked grants:
  `--headed --expect-deny` requires the missing-grant banner and denial copy to
  remain visible, while `--headed --attempt-grant --revoke-after-grant` removes
  accepted origins through `chrome.permissions.remove()` and requires the popup
  to return to the permission-needed state. Firefox now has a headed manual
  prompt harness through `npm run smoke:firefox -- --headed
  --manual-optional-hosts`, which opens the staged popup at a stable
  `moz-extension://` URL and prints the optional-origin checklist for release
  operators.

- **Firefox MV3 release gate added.** `web-ext@10.3.0` is exact-pinned and
  `npm run check` now stages both store-safe and GitHub-full Firefox manifests
  for `web-ext lint --source-dir`, which passes with zero errors, warnings, or
  notices. The release workflow installs Firefox through a pinned
  `browser-actions/setup-firefox` action and runs `npm run smoke:firefox` after
  artifact generation, launching the store-safe staged manifest in a clean
  headless Firefox profile against a stable YouTube URL. AMO lint blockers found
  during the gate were fixed: manifest PNG icons are square, Firefox data
  consent now requires Firefox 142+, and remaining TrustedHTML writes avoid raw
  `innerHTML` sinks.

- **In-page overlay accessibility gate added.** `npm run check` now runs a new
  `npm run audit:overlays` static gate for runtime-generated overlays beyond
  the popup. The gate covers toast live-region semantics, downloader install /
  options / health / history surfaces, transcript viewer/search, video notes,
  and subscription group toolbar/digest/modal controls, with mutation canaries
  for unlabeled close buttons, missing `:focus-visible`, and sub-24px targets.
  Generated overlay controls gained missing region/dialog names, polite status
  labels, accessible action names, focus-visible rules, and explicit target
  size floors where needed.

- **Repo working notes reconciled.** The project notes now point first-read workers at
  tracked loop, planning, and audit files. They describe where to find protected-main
  and maintainer-local release policy, treat ignored working notes as optional local
  scratch, and remove the committed dependency on stale local-only notes.

- **CodeQL PR alerts resolved.** CSP hardening tests now parse exact
  `connect-src` directive tokens instead of checking URL substrings, and the
  companion release staging script validates and reads the EXE from the same
  opened descriptor before writing it into `build/`. The hardening suite now
  pins both the exact-token CSP behavior and the no-race companion staging
  shape.

- **Astra Downloader companion setup docs clarified.** README now separates
  browser extension install from Astra Downloader companion setup, states that
  latest release `v4.46.0` does not include `AstraDownloader.exe` or its
  `.sha256` sidecar, documents the current source-checkout launch path, and
  frames PO-token/Deno setup as companion prerequisites. Release-checklist docs
  now require README/release notes to keep that caveat until both companion
  assets are attached.

- **GitHub Actions workflow refs pinned to full SHAs.** Validation, release,
  yt-dlp smoke, and CodeQL workflows now reference external actions by
  full-length commit SHA with same-line version comments. The dependency-review
  job now pins the existing upstream `v5.0.0` release instead of the nonexistent
  `v5` tag, and hardening tests reject mutable tag/branch action refs.
  `npm run policy:actions` now emits the selected-actions hosted policy payload
  from the workflow inventory, with GitHub-owned actions allowed, verified
  creators disabled, and only the pinned `browser-actions/setup-firefox` ref in
  `patterns_allowed`. The repository-level selected-actions and required-SHA
  policy switch remains a post-merge maintainer settings step.

- **Dependency review made advisory until hosted graph setup is proven.** The
  PR-only `Validate / Dependency review` job now uses repository variable
  `DEPENDENCY_REVIEW_REQUIRED` as its enforcement switch. With the variable
  unset, dependency PRs do not fail solely because dependency graph is not yet
  enabled; setting it to `true` after hosted proof restores the existing
  `fail-on-severity: moderate` gate.

- **Store-safe enrichment hosts moved to runtime optional grants.** Store-safe
  generated manifests now keep only core YouTube hosts required while declaring
  SponsorBlock/DeArrow, thumbnail, Return YouTube Dislike, and Reddit hosts in
  `optional_host_permissions`. The popup requests declared optional hosts
  before enabling matching settings and now shows a top-level **Grant access**
  banner when already-enabled features, including default-on SponsorBlock, need
  a runtime host grant. The background `EXT_FETCH` proxy checks the current
  runtime host grant before fetching optional origins. Denied or revoked grants
  surface as permission chips in quick toggles, schema rows, and the data-flow
  panel, with exact permission-denied status copy instead of a generic write
  failure. Hardening and background tests pin the manifest split, helper
  behavior, granted/denied proxy paths, and revoked-state UI.

- **CODEOWNERS source policy added.** `.github/CODEOWNERS` now maps
  security-sensitive repository policy, release/signing tooling, dependency
  manifests, hardening gates, extension core/manifest/background code, and the
  Python companion to `@SysAdminDoc`, with a hardening regression that keeps the
  high-risk path set covered. Enforcing code-owner review on `main` remains a
  post-merge repository-protection step.

- **Astra Downloader self-update release contract hardened.** Release tooling
  now has a `release:stage-companion` path for staging `AstraDownloader.exe`
  into `build/`, `release:manifest -- --require-companion` requires the EXE and
  generated `.sha256` sidecar, and the companion updater now fails clearly when
  the sidecar is unavailable instead of scheduling a hash-unverified update.
  The public release upload/dry-run remains a maintainer release step.

- **CodeQL code scanning baseline enabled.** Added an advanced CodeQL workflow
  for JavaScript/TypeScript extension code and the Python companion using the
  `security-extended` suite, least-privilege code-scanning upload permission,
  generated-output path exclusions, and a hardening regression that keeps the
  language matrix and query suite from drifting. The first hosted push and PR
  baselines both completed with zero open code-scanning alerts.

- **Security disclosure policy published.** Root `SECURITY.md` now defines
  supported versions, private vulnerability reporting, response windows,
  sensitive-data boundaries, and high-priority vulnerability classes. README,
  CONTRIBUTING, the signing-key leak runbook, and repository-settings docs now
  route sensitive reports through private reporting/advisory flow instead of
  public issues.

- **Retired options-page runtime copy removed.** The AI summary missing-key
  error now points users to Astra Deck settings via the YouTube gear icon or the
  toolbar popup's **Open Full Settings** action instead of referencing the
  removed standalone options page. A hardening regression now fails if shipped
  runtime code reintroduces the stale `via options page` guidance.

- **Release-doc contract reconciled.** The architecture map now describes the
  actual split between CI-built workflow artifacts with tag-only build/SBOM
  attestations and maintainer-local public release publication for `ytkit.pem`
  signed CRX assets.

- **GitHub Actions Node 24 migration.** Validation, release, and yt-dlp smoke
  workflows now use Node 24-ready GitHub-owned action majors:
  `checkout@v6`, `setup-node@v6`, `setup-python@v6`, and
  `upload-artifact@v7`. A hardening regression keeps the old Node 20-era
  action majors from returning before the later SHA-pinning pass.

- **CRX signing-key custody moved out of the worktree.** Release CRX builds now
  require an external maintainer key path (`ASTRA_CRX_KEY_PATH`, `--crx-key`,
  or `%LOCALAPPDATA%\Astra-Deck\keys\ytkit.pem`) and reject repo-worktree key
  paths. Validation builds use an explicit ephemeral CRX key mode that deletes
  generated key material before build exit, and the current self-distributed
  CRX ID is recorded in the signing policy.

- **Secret-scanning alert triaged and resolved.** The open Google API-key alert
  was resolved as a false positive after redacted triage confirmed the value was
  a public YouTube/Innertube bootstrap fallback, not a private provider
  credential. Active source and tracked archive snapshots no longer ship Google
  API-key-shaped literals; transcript Innertube requests now require a
  page-derived key and fall through to other transcript methods when unavailable.

- **Python companion dependency audit gate.** The `Validate` workflow now runs
  `pip-audit` against `astra_downloader/requirements.txt`, uploads a JSON audit
  artifact for release review, and runs GitHub dependency review on pull
  requests so moderate-or-higher vulnerable dependency changes fail before
  merge.

- **Cross-store privacy and Firefox consent packet.** Added
  `docs/privacy-policy.md` as the stable policy source linked from README and
  store-submission docs. The policy covers local storage, third-party API calls,
  local companion handoff, YouTube cookie use, BYO-key provider behavior,
  retention/export/delete controls, no telemetry/ads/sale, and the Chrome
  Limited Use statement. Firefox artifacts now require Firefox 142+ and declare
  built-in `data_collection_permissions` for browsing activity, website
  content, website activity, and authentication information.

- **GitHub Validate Python job restored.** The `Validate` workflow now installs
  the Linux Qt runtime packages needed by PyQt6, runs downloader tests with
  `QT_QPA_PLATFORM=offscreen`, installs the pytest plugins that own the repo's
  `pytest.ini` keys, disables downloader runtime bootstrap in CI, and runs a
  PyQt preflight that emits a clear workflow error before pytest if the runner
  is missing `libEGL` or xcb support libraries.

- **Liquid-glass watch-page capture unblocked.** Added
  `scripts/capture-watch-mhtml.js` and `npm run capture:watch`, which launches
  Chrome Stable with a temporary profile, waits for `ytd-watch-flexy`,
  `#movie_player`, and `.ytp-delhi-modern`, stops page loading, then captures
  `mhtml/WatchPage.mhtml` with CDP. The refreshed ignored capture regenerated
  `yt-watch.tokens.txt` and `selector-surface-matches.json`, proving
  `ytp-delhi-modern`, `ytp-overflow-panel`, and `ytp-time-wrapper-delhi` from a
  current watch page.

- **Return YouTube Dislike estimate disclosure.** Successful RYD renders now
  show a compact `est.` affordance next to the restored count, with tooltip and
  `aria-label` copy explaining that counts are estimates after YouTube removed
  public dislike totals and low-traffic videos can be less accurate. The
  userscript RYD path, ratio labels, locale seed descriptions, README, data-flow
  review copy, and hardening tests now carry the same disclosure.

- **Schema-validated settings backups.** Popup and in-page backup exports now
  emit a scrubbed `exportVersion: 4` JSON payload with settings-schema version,
  active profile, scrubbed-key, and profile-defaulted-key metadata. Import now
  migrates first, then rejects unknown, unsafe, or shape-mismatched settings
  before writing storage. `policy-profile.js` owns the shared schema validator
  and schema-only export mode, and userscript output is synced to the same
  contract.

- **Version-surface docs clarified.** Active documentation now names v4.46.0 as
  the current shipped product line across the five checked product-version
  sources and labels legacy v5/v6 roadmap references as internal planning-track
  names, not released extension/userscript versions.

- **Store-review permission rationale.** Added
  `docs/store-permission-rationale.md` as the copy-paste source for the Chrome
  Web Store / AMO single-purpose, data-handling, manifest-permission, and
  host-permission review fields. The CWS checklist now points to it, and a
  hardening test checks the doc against live manifest permissions plus generated
  store-safe/GitHub-full host grants.

- **yt-dlp cookie threat model.** Added
  `docs/yt-dlp-cookie-threat-model.md` documenting the CVE-2023-35934 /
  GHSA-v8mc-9377-rwjj redirect-cookie leak class, Astra's YouTube-only cookie
  bridge, per-download Netscape cookie jars, `--cookies` invocation, jar cleanup
  and stale sweep, exact `yt-dlp==2026.3.17` pin, and residual local-machine
  risk. The downloader test suite now pins the doc against live mitigation
  names.

- **Settings migration full-profile fixture.** Added a pinned
  `SETTINGS_VERSION` v1 full-profile settings blob covering every current
  default key, migration override, future-default classification, and retired
  setting. The migration round-trip suite now proves the 362-key schema is
  preserved, defaulted, overridden, or intentionally stripped during forward
  import, so accidental key drops fail deterministically.

- **Long-session leak regression.** Added `tests/long-session.test.js`, a
  deterministic DOM/timer/RAF/MutationObserver harness that simulates 1000
  route changes and mutation batches against the real navigation and diagnostic
  modules. The test pins one shared mutation observer, scoped-rule early exits,
  capped DiagnosticLog ring/counters, and listener/observer cleanup.

- **Cobalt fallback diagnostics.** When Astra Downloader is offline and the
  GitHub-full Cobalt fallback request fails, Astra Deck now writes an actionable
  `DiagnosticLog` entry under `cobalt-fallback`. The message records only the
  configured instance origin, explains that the local downloader was offline,
  and points users to `downloadCobaltInstance` or starting Astra Downloader.

- **Policy-profile scrub coverage.** The export scrubber now catches
  separator-aware API-key names (`api_key`, `api-key`), password/credential
  fields, private/access/refresh/session/signing key aliases, cookie snapshots,
  bearer/secret/token/auth-shaped keys, and unknown secret-shaped forward-compat
  settings before passthrough. Schema-derived hardening tests now prove every
  GitHub-full key is defaulted out of store-safe exports unless scrubbed, and
  every credential-shaped schema key is absent from both store-safe and
  GitHub-full export snapshots.

- **Storage-growth caps for notes, bookmarks, and watch history.** Added shared
  deterministic sanitizers for `ytkit-bookmarks`, `ytkit-watch-progress`, and
  `ytkit-watch-time`, then routed extension and userscript write paths through
  them before persistence. `storageQuotaLRU` now sweeps the real top-level
  stores plus `videoNotesData`, not the stale `timestampBookmarks` toggle.

- **Downloader request-field allowlist.** The Flask `/download` boundary now
  accepts only reviewed extension wire fields before Deno checks, cookie writes,
  queueing, or subprocess setup. Client-supplied yt-dlp argv / flag fields and
  unknown fields return explicit 400 responses, with API tests proving an
  unexpected `ytDlpArgs` payload is rejected before any download is queued.

- **Firefox programmatic-injection pre-flight.** Added
  `scripts/check-firefox-injection.js` to `npm run check` so future
  `scripting.executeScript`, `tabs.executeScript`, or dynamic content-script
  registration call sites under `extension/` fail until audited for Firefox
  149/152 `moz-extension://` behavior. The audit note records the current
  zero-call-site inventory and the official Mozilla / MDN source behavior.

- **Selector fixture match harness.** `npm run build:fixtures` now writes
  `tests/fixtures/selector-surface-matches.json` alongside the token fixtures.
  The builder parses decoded MHTML markup with a dependency-free DOM subset
  matcher, then records which `playerChrome` and `liveChat` selector-pack
  entries resolve. Selector regression tests now fail if the match report drifts
  from the current packs or if critical live-chat / liquid-glass selectors stop
  matching their captured fixture.

- **Monthly yt-dlp smoke gate.** Downloader requirements now exact-pin
  `yt-dlp==2026.3.17` and `curl_cffi==0.15.0` so Dependabot opens reviewed
  extractor-bump PRs. A new `yt-dlp-smoke.yml` workflow runs monthly or on
  `workflow_dispatch`, installs those pins, and uses `scripts/yt-dlp-smoke.py`
  to perform a bounded real media download against a stable public YouTube
  fixture before a bump can be trusted.

- **Store-safe / GitHub-full artifact split.** `build-extension.js` now emits
  profile-named Chrome and Firefox packages from the same extension source:
  store-safe artifacts strip AI, Cobalt, and local-loopback host grants/CSP,
  while GitHub-full artifacts retain the full data-flow catalogue including
  Cobalt. The packager also accepts `--profile store-safe|github-full|both`,
  and the background proxy allowlist now includes Cobalt so the full-profile
  fallback can reach its default API instance.

- **Feature-definition i18n.** The full in-page settings panel now resolves
  feature names and descriptions through generated `feature_<id>_name` /
  `feature_<id>_desc` locale keys before falling back to inline English.
  Runtime feature registry entries carry `nameKey` / `descriptionKey`, page
  quick-control cards share the same resolver, and all 10 locale bundles now
  seed the 306 feature-definition name/description pairs with existing
  quick-toggle translations reused where available.

- **Study / Work export.** The `researchSpacedReview` watch-page action now
  exports a Study / Work report as Markdown or CSV, combining Watch Time Tracker
  totals, current Digital Wellbeing day state, Focused Mode state, and timestamp
  bookmarks with deep links. The bookmark reader now handles the live
  `timestampBookmarks` `t`/`n` fields, and the shared file-export helper accepts
  per-format MIME types.

- **Group notifications digest.** Subscription Groups now has a toolbar Digest
  panel with all-subscriptions and per-group new-video counts based on rendered
  relative age text versus `subscriptionLastVisitData`. The panel supports
  nested group rows, View shortcuts, and bounded Mark read updates that reuse the
  2000-channel last-visit cap.

- **NF1 per-video notes.** Added the `videoNotes` watch-page panel with
  debounced local saves into `videoNotesData`, delete/undo for the current
  video, and a versioned JSON export (`astra-deck-video-notes-YYYY-MM-DD.json`).
  Notes are sanitized on read/write and capped to the 1000 most recently edited
  videos by `updatedAt`.

- **Dead-channel unsubscribe staging.** Subscription Groups now flags rendered
  subscription-feed cards whose newest visible upload is at least 365 days old,
  stores staged review records in `subscriptionUnsubscribeStagingData` with a
  30-day `undoUntil` window, and adds Scan Stale / Stage Stale / Undo Staged
  toolbar actions. The staging path marks cards for review only; it does not
  click YouTube unsubscribe controls.

- **NF2 nested subscription groups.** Subscription group records now support a
  depth-2 `parentId` shape, export as schema v2, and import via a two-pass
  normalizer that preserves valid parent links while rejecting child-of-child
  depth. Selecting a parent group includes channels from its child groups, the
  toolbar renders child chips with depth styling, and a `+ Subgroup` action is
  available only when a top-level group is active.

- **NF6 Astra Downloader companion self-update.** Added a protected `/update`
  endpoint that compares companion `APP_VERSION`, blocks while downloads are
  active, downloads the latest GitHub Release `AstraDownloader.exe`, validates
  the binary, schedules an after-exit atomic replace/restart, and reports
  structured current/update/error states. The popup now exposes an **Update
  Companion** action that routes through the active YouTube content script so
  the local auth token stays in the page bridge. The existing installer action
  now targets the GitHub Release executable instead of a missing raw-root file;
  `APP_VERSION` remains `1.5.1` until the next matching companion binary release
  is produced.

- **Next-2 peel: player dock and YouTube Music compatibility.** Added
  `features/player-dock/index.js` and
  `features/youtube-music-compat/index.js`, wired both into MV3 and userscript
  load order, and made `ytkit.js` prefer the module-owned
  `floatingLogoOnWatch` / `youtubeMusicCompat` runtime objects while retaining
  inline object fallbacks.

- **Top-3 peel: hideVideosFromHome runtime.** Added
  `features/video-hider/index.js` with `createHideVideosFromHomeFeature(deps)`,
  wired it into MV3 and userscript load order, and made `ytkit.js` prefer the
  module-owned Video Hider runtime while retaining the inline object fallback.

- **Top-3 peel: stickyVideo runtime.** `features/sticky-video/index.js` now
  exports `createStickyVideoFeature(deps)` and owns the primary Theater Split
  runtime/state object; `ytkit.js` prefers that factory and keeps its inline
  object only as a compatibility fallback.

- **Top-3 peel seed: stickyVideo styles.** Added
  `features/sticky-video/index.js` with the Theater Split shell/meta/comments
  style builders, wired the module into MV3 and userscript load order, and made
  the monolith prefer the module while keeping inline fallback CSS byte-pinned.

- **Top-3 peel: chatStyleComments runtime.** The Studio Comments module now owns
  comment normalization, reply-dialog styling, selection guarding, mutation
  scheduling, and teardown; `ytkit.js` instantiates that runtime and keeps the
  old inline observer path only as fallback.

- **Top-3 peel seed: chatStyleComments styles.** Added
  `features/chat-style-comments/index.js` with the Studio Comments style
  builders, wired the module into MV3 and userscript load order, and made the
  monolith prefer the module while keeping inline fallback CSS byte-pinned.

- **NF5 Wave 3 lifecycle CSS delegation.** CSS peel modules now register real
  style lifecycle specs through `core/styles.js#createCssLifecycleSpec`, and
  `cssFeature` delegates registered features to lifecycle start/destroy with
  direct injection kept only as fallback. The userscript bundle now includes
  `core/styles.js` so the same helper is available outside MV3.

- **Monolith catch-reason lint coverage.** `extension/ytkit.js` now runs the
  custom `require-catch-reason` ESLint rule. The remaining intentional silent
  catches in the monolith carry explicit `reason:` comments, and the lint
  script plus hardening tests pin the widened scope.

- **Core catch-reason lint coverage.** `npm run lint` now applies the
  custom `require-catch-reason` rule to direct `extension/core/*.js` modules,
  with the remaining intentional silent catches annotated and the stale
  no-await disable removed from the capability probe.

- **EI-NEW6 selector-health attribute drift.** Default selector shape samples
  now include hashed attribute-name and class-list signatures, and
  selector-health summaries, rankings, and copy reports surface shape drift even
  when selectors still hit.

- **EI-NEW5 video hider channel-key cache.** Blocked-channel records now keep
  a precomputed identity-key `Set`, so per-card feed filtering checks direct
  key membership instead of rescanning every blocked channel record.

- **EI-NEW1 chatStyleComments selector fallback.** The reply-dialog
  `:has()` rule is now explicitly fenced with `@supports selector(:has(*))`,
  with a no-`:has()` fallback that uses the existing `.ytkit-replying` class to
  keep active reply composers visible while hiding closed dialog shells.

- **NF31 subscription group sort persistence.** Subscription sort mode now
  persists on the active group record, so Coding, Music, News, and the
  all-subscriptions view can each keep their own sort. The legacy
  `subscriptionSortMode` setting remains as the all-feed fallback, and imports
  normalize stale or missing group sort values.

- **NF32 stickyVideo chat observer lifecycle.** Theater Split now uses one
  `_chatObserver` + `_chatObserverTimer` path for both split-open chat
  positioning and standard-page late-chat reclassification. `_unmount()` and
  `destroy()` both route through `_stopChatObserver()`, preventing the previous
  duplicate watcher state from drifting across SPA navigation.

- **EI8 live-chat selector fixture refresh.** Captured a fresh popout
  live-chat MHTML from active video `c5iz06NyjIE`, added the committed
  `yt-live-chat.tokens.txt` canary, and marked the three live-chat selector
  packs verified on 2026-06-04. The watch-page wrapper selectors
  (`ytd-live-chat-frame#chat`, `iframe#chatframe`) were verified by rendered
  DOM probe because full watch-page MHTML snapshots time out under headless
  Chrome.

- **H21 liquid-glass selector canaries.** A 2026-06-04 headful Chrome DOM probe
  confirmed YouTube's current player root uses `ytp-delhi-modern`, with
  `ytp-overflow-panel` and `ytp-time-wrapper-delhi` present in the live DOM.
  Those three selectors are now release-blocking canaries. Follow-up work added
  the stopped-loading Chrome Stable MHTML capture helper and refreshed the
  committed watch fixture from the new chrome.

- **Deep audit hardening pass (H26).** Repo-wide principal-engineer audit
  across every surface, service worker, popup, core modules, the `ytkit.js`
  content script, the userscripts, and the Python downloader, verified
  adversarially before applying. 23 real fixes landed; 8 candidate findings
  were rejected as intentional design / false positives. 574 JS + 111 Python
  tests stay green; `npm run check` and the four-artifact build pass.
  - **High:** Reset now aborts (instead of silently wiping with no Undo) when
    the recovery snapshot can't be staged because storage exceeds the
    `storage.session` quota, while still allowing the intentional no-undo path
    on browsers without session storage. The predicate-sandbox / videoHider /
    commentFilter ReDoS guards now reject overlapping-alternation patterns
    (`(a|a|a)+`, `(a|aa)+`) that previously slipped past and could freeze the
    content-script main thread. The Python downloader now terminates in-flight
    `yt-dlp`/`ffmpeg` subprocesses on quit instead of orphaning them.
  - **Medium:** `EXT_FETCH` now keeps its timeout armed through the body-drain
    phase (a slow-trickle upstream could previously pin the service worker);
    Reset no longer re-triggers the first-run welcome card; the schema-overview
    no longer tears down a focused inline editor on an unrelated storage write;
    the XML transcript fallback now captures segment `dur`; the folder picker
    warns up-front when a chosen path is outside the allowed download roots;
    the first-run SetupWorker thread is awaited at shutdown; and the Windows
    process-tree kill reaps `ffmpeg` children even when `yt-dlp` exits fast.
  - **Low:** astral-plane HTML entities in transcripts, the captionTracks
    fallback regex truncating on `]`/`}` in a track name, a storage-preload
    clobber race, a shared-mutable cached `URLSearchParams`, a side-effecting
    `api-limiter.getState()`, a selector-health snapshot that mutated its own
    telemetry, an unbounded `error_lines` list, an unlocked `Config` across
    threads, `/pick-folder` rate-limiting/single-flight, a latent
    `commentTextSelectionSupport` teardown gap, a focus-trap visibility gap, a
    duplicate native search-clear button, and a dead capability-probe branch.

- **Planning docs consolidated.** Active backlog items now live at the top of
  `ROADMAP.md`, shipped roadmap arcs are summarized in `COMPLETED.md`, and
  research context is summarized in `RESEARCH_REPORT.md`. The previous
  root-level feature-plan files are archived under `docs/archive/research/`.

- **Premium-polish pass on the first-run + update surfaces.** Three
  small but real quality improvements to features from this arc:
  - **Welcome card: Store-Safe is now visibly the recommended
    default.** The two profile-picker buttons used to look identical
    despite representing very different choices (one ships on
    extension stores; the other unlocks the download companion,
    Cobalt fallback, custom CSS, BYO AI keys). The Store-Safe button
    now carries a small green `Recommended` pill in the top-right
    + a stronger accent border + brighter hover. The GitHub-Full
    button keeps a quieter palette so the contrast reads as
    intentional design rather than accidental drift. Both buttons
    remain keyboard-focusable with the same outline; the
    `aria-describedby` link from the safe button to the pill lets
    a screen reader voice "Store-Safe, Recommended" as the focus
    target.
  - **Microcopy normalization on the NF18 + NF21 dynamic status
    strings.** The previous strings mixed three formats:
    `"yt-dlp is already at v${after}."` (full sentence),
    `"yt-dlp updated v${before} → v${after}."` (arrow + period),
    `"Astra Deck updated from v${lastSeen} to v${manifestVersion}.
    See what changed."` (brand-prefixed). The `→` character
    translates poorly and screen readers either skip it or
    announce "right arrow" inconsistently. Polished forms:
    `yt-dlp already at v${after}` (no terminal period, outcome
    state, not a sentence); `yt-dlp updated to v${after} (from
    v${before})` (parenthetical for the prior version, easier to
    parse than an arrow); `Updated to v${manifestVersion} (from
    v${lastSeen}). See what changed.` (brand name removed, the
    popup header already carries it; redundant). All three were
    also incorrectly routed through `t(key, fallback)`, whose
    helper does NOT interpolate placeholders, so a translation
    key would have erased the version delta in any localized
    build. Dynamic-content strings now render directly with a
    comment explaining the deliberate t()-bypass, with the static
    label-only strings still going through t().
  - **Hardening test slice for the welcome-card flow extended.**
    The existing NF21 hardening test continues to pin the HTML
    element IDs + storage keys + boot wiring + mutual-exclusion
    gate; the polish pass adds no new tests but verifies the
    existing 574-JS-test suite still passes. `npm run check`
    clean (lint + syntax + version parity + schema + no-eval +
    a11y + contrast + audit:deps).

- **Quick Links menu caps at 10 slots.**
  Closes the P3/S backlog item. The launcher's add-form previously
  had no cap, so a stored `quickLinkItems` setting with 50 entries
  could overflow the dropdown. The fix introduces
  `_QL_MAX_ITEMS: 10` on the feature object:
  - **`_parseItems`** truncates the rendered list at the cap and
    slices defensively (`items.slice(0, this._QL_MAX_ITEMS)`).
    Excess entries are intentionally left in `quickLinkItems` so a
    future cap-bump can re-expose them without data loss.
  - **`validateForm`** computes the current count + `atCap` boolean
    on every input event and (a) disables the Add button when at
    cap, (b) surfaces `Limit reached (N/MAX). Remove an entry above
    to add a new one.` when at cap, (c) shows `(N/MAX used)` in
    the normal hint so the user always sees the budget. Re-evaluated
    on every keystroke so a delete-then-add flow re-enables
    cleanly.
  - **`addBtn.onclick`** has a defensive re-check at click time:
    rapid double-clicks that both passed `validateForm` before
    either persisted can no longer slip past the cap. The race
    path surfaces a toast pointing the user at the
    remove-to-add workflow.
  Pinned by a new `v4.47.0, Quick Links menu caps at 10 slots`
  hardening test asserting the constant value, the `_parseItems`
  truncate, the `validateForm` cap-gate + status copy, and the
  defensive click-time re-check + toast. 574/574 JS tests pass
  (+1 new); npm run check clean. Backlog item retired from the
  consolidated roadmap.

- **PyQt6 GUI smoke tests for the downloader (NF22).** Previously the
  GUI side had only source-shape pins (FolderPickerWatchdogTests), a regression in the dialog code-path would only surface via the
  user reports the watchdog was supposed to make easier to file. This
  adds a live `GuiSmokeTests` class that constructs a real
  `QApplication` and exercises the `FolderPickerService` timer-driven
  dispatch end-to-end. Six new tests:
  - `test_qapplication_constructs`, proves the QApplication
    singleton can be instantiated. Tests gracefully skip if Qt is
    unavailable (CI runner without a display server).
  - `test_folder_picker_service_constructs_and_starts_timer`, the
    QTimer that drives the dispatch loop is active and runs at the
    documented 150 ms cadence.
  - `test_folder_picker_tick_no_pending_request_is_noop`, empty
    queue must not raise.
  - `test_folder_picker_tick_returns_accepted_path`, mocks
    `QFileDialog.exec()` → `Accepted` + `selectedFiles()`,
    verifies the response queue carries the chosen path.
  - `test_folder_picker_tick_returns_cancelled_on_reject`, same
    path, `Rejected`, asserts `cancelled=True`.
  - `test_folder_picker_watchdog_fires_when_dialog_blocks_past_threshold`, uses `time.time()` mocking to simulate a `threshold + 5 s`
    dialog block; verifies the watchdog log line shape (NF35
    invariant). No new dependency added, pytest-qt was scoped in
    the backlog item but a hand-rolled `_get_qapp_or_skip` helper
    avoids the install-time cost while preserving CI-portable
    skip-on-no-display semantics. 111/111 Python tests pass
    (+6 new); 573/573 JS tests still pass.

- **On-demand yt-dlp self-update (NF18): `/update-ytdlp` endpoint +
  popup button.** When YouTube breaks the current yt-dlp build, the
  user previously had to wait up to 24 h for the auto-update throttle
  (NF26) or manually replace the binary. This adds a force-update
  path end-to-end:
  - **Server**: new `POST /update-ytdlp` route on the Astra
    Downloader. Gates: `401` without the per-install token; `503`
    when `yt-dlp.exe` is not present; `409` when
    `dl_manager.active_count() > 0` (the error message explains the
    atomic-replace race documented in NF26 so the user understands
    the gate); `200` with `ok:true` on a successful self-update,
    carrying `version_before -> version_after`; `500` with
    `ok:false` on non-zero exit / subprocess timeout. The subprocess
    runner was extracted into a shared `_run_ytdlp_self_update`
    helper so the manual endpoint and the background auto-update
    path (`maybe_auto_update_ytdlp`) emit identical persistent-log
    lines + invalidate the version cache + stamp the throttle marker
    on success.
  - **Content script**: new `MediaDLManager.updateYtdlp()` method
    runs a fresh `/health` probe to refresh the token + locate the
    correct port (yt-dlp self-update doesn't change either, but a
    cached token from 30 s ago may have rotated), then POSTs to
    `/update-ytdlp` with a 130 s timeout (server caps its own
    subprocess at 120 s, +10 s buffer for the round trip).
  - **Popup**: new "Update yt-dlp" button alongside the existing
    Reset / Enable Downloader Prompts row. Always-visible (yt-dlp
    breakage is unannounced so a deferred / dismissed surface
    wouldn't help). Click finds any active YouTube tab and sends a
    new `YTKIT_UPDATE_YTDLP` message; the content-script handler
    routes to `MediaDLManager.updateYtdlp()` and returns the
    structured response. Status string maps the server response
    verbatim: `yt-dlp updated v2026.04.01 → v2026.05.10` on success,
    `yt-dlp update failed: <stderr>` on failure, or "Open a YouTube
    tab first" when no tab is loaded. Button is disabled in-flight
    so a rapid second click can't fire a second update while the
    server is mid-replace.
  Pinned by a new `v4.47.0 NF18` hardening test asserting the
  content-script method (POST + token forwarding + 130 s timeout),
  the YTKIT_UPDATE_YTDLP listener (async return-true semantics),
  the popup button (always-visible, not hidden), the popup handler
  (YouTube-tab routing + version-delta status), and the server route
  (POST registration, shared runner, 409 gate with the
  atomically-replaces explanation). Six new Python tests cover the
  endpoint (401 reject, 503 when missing, 409 with the in-flight
  count, 200 with the version delta on success, 500 with stderr on
  non-zero exit, 500 with timeout-message on subprocess timeout,
  plus a shape pin on the shared runner). 573/573 JS + 105/105
  Python tests pass.

- **Wheel-seek on the progress bar (NF9).** Scroll the mouse wheel
  over the YouTube progress bar to seek forward/backward by
  `wheelSeekStepSec` seconds (default 5, matches YouTube's
  native arrow-key seek step). Hooks `wheel` events on
  `.ytp-progress-bar-container, .ytp-progress-bar` with
  `capture: true` + `passive: false` and calls
  `e.stopImmediatePropagation()` so the existing `volumeWheelMode`
  listener at the `.html5-video-player` root never co-fires, scrolling over the bar seeks, scrolling anywhere else over the
  player still drives Volume Wheel. HUD chip (`.ytkit-seek-hud`)
  surfaces the new playback position + direction arrow for 1.2 s
  using the same palette as the volume HUD so the two features
  feel like siblings. Defensive bounds:
  - `wheelSeekStepSec` is clamped at the call site to
    `(0 < x ≤ 300)` so a corrupted import can't seek by 1e9 s
    per tick.
  - Live streams (`video.duration === Infinity`) fall back to
    `Number.MAX_SAFE_INTEGER` as the upper bound so
    `currentTime` never becomes `NaN` / `Infinity`.
  - Per-navigation re-attach via the existing `addNavigateRule`
    hook handles YouTube's SPA re-renders that destroy + recreate
    the progress bar element.
  Two new settings: `wheelSeek: false` (master toggle, default
  off, store-safe profile) + `wheelSeekStepSec: 5` (step size).
  No keyboard shortcut added (house style). Schema-count pin
  bumped 357 → 359; storage-size baseline +39 bytes. Pinned by
  a new `v4.47.0 NF9, wheelSeek` hardening test asserting the
  progress-bar selector, the capture+passive:false registration,
  `stopImmediatePropagation` (prevents volumeWheelMode co-fire),
  `preventDefault` (suppresses page scroll), the step clamp,
  the live-stream Infinity guard, both schema entries, and
  the regenerated `default-settings.json` entries. 572/572 JS
  tests pass (+1 new).

- **CHANGELOG rotation (NEW-8): v3.33.0 and earlier moved to
  `CHANGELOG-v3-archive.md`.** Active CHANGELOG.md was approaching
  6000 lines and getting hard to scan in browser-rendered Markdown
  viewers. Split point is the major-version boundary at v3.33.0, the v4.0.0 "Beats Every Competitor" milestone stays in the active
  file as the historical anchor. Archive carries the full v3.x
  hardening-pass history, the v3.21.0 i18n foundation, the iter-N
  research-loop pre-cursor work, and the original YouTube-Kit-era
  entries before the Astra Deck rebrand. Active file gains a
  footer pointer so a reader can find older entries without
  grepping the repo. Pinned by a new `v4.47.0 NEW-8, CHANGELOG
  rotation` hardening test asserting (a) active file carries no
  v0/v1/v2/v3 release headings, (b) archive exists and starts at
  v3.33.0, (c) archive carries no v4.x headings, (d) active file
  links to the archive. Active CHANGELOG dropped from 6051 → 3686
  lines (-39%). 571/571 JS tests pass (+1 new).

- **Inline "local only" trust signal on credential-bearing schema-overview
  rows.** The privacy data-flow panel (v4.12.0) explained the
  storage-locality guarantee, but it ships off-by-default, a user
  pasting a BYO API key into the schema-overview editor had no visible
  reassurance about where the key lives. A small green `.so-key-trust-local`
  chip now surfaces on the `aiSummaryApiKey` + `aiSummaryEndpoint` rows
  (the AI endpoint URL can embed a key as a query param, so it gets the
  same treatment). Tooltip enumerates the guarantees:
  `chrome.storage.local` is origin-scoped and never synced to a Google
  account, never sent to Astra Deck servers, and the value is redacted
  from the bug-report bundle (Diagnostics → Save) via
  `BUG_REPORT_REDACTED_KEYS`. New `TRUST_SIGNAL_LOCAL_ONLY_KEYS` is a
  strict subset of `BUG_REPORT_REDACTED_KEYS` so the chip's "redacted
  from bundle" claim stays true; pinned at test time so adding a key
  to one set without the other fails CI. Public default URLs (Cobalt
  instance, alternative frontend, custom CSS) are redacted from
  bundles but don't get the chip, the "local only" reassurance is
  specifically about secrets. CSS adds the green-tone variant to the
  existing `.so-key-profile-badge` pattern (matches the v4.16.0 risk-
  badge palette: amber for gated, red for unavailable, green for
  trusted). Pinned by a new `v4.47.0, schema-overview rows for
  credential-bearing keys carry an inline "local only" trust signal`
  hardening test asserting the set declaration, the subset relationship
  with BUG_REPORT_REDACTED_KEYS, the well-known BYO-key entries, the
  row-builder hook, and the CSS variant. Existing NEW-1 test anchor
  hardened from `indexOf('BUG_REPORT_REDACTED_KEYS')` to a regex
  search so future comments referencing the symbol can't fool the
  slice window. 570/570 JS tests pass (+1 new).

- **Audit pass: three real bugs fixed in the just-shipped Pass-3 batch.**
  Deep audit of recent changes caught two real
  defects + one polish gap before they reached users:
  - **NF21 upgrade regression, existing users were going to see
    the welcome card on every popup open after upgrading.** The
    first-run detection was `firstRunSeen = items[FIRST_RUN_SEEN_KEY] === true`,
    and the sentinel only exists in builds that ship NF21, every
    pre-NF21 user had `firstRunSeen=false` after upgrading. Fix:
    `renderFirstRunSurfaces` now also reads `SETTINGS_STORAGE_KEY`,
    detects "at least one non-internal key" (anything not starting
    with `_`) as the upgrade signal, and silently stamps both
    `FIRST_RUN_SEEN_KEY=true` and `LAST_SEEN_VERSION_KEY=<current>`
    so neither surface fires for the upgraded user. They experience
    the popup as they always have, and the What's New banner fires
    correctly on their *next* version bump.
  - **NEW-7 read-modify-write race on `chrome.storage.session`.**
    Concurrent `_recordSwLifecycle` calls (e.g. `sw-start` firing
    alongside an immediate `reveal-failed` for a download that was
    in flight when the SW restarted) could lose entries via
    interleaved `get` → `set` sequences. The SW is single-threaded
    JS but the `await` between get and set creates the window.
    Fix: serialize lifecycle writes through a new `_swLifecycleChain`
    promise (same pattern popup.js uses for `_pendingWriteChain`).
    Catch-rethrow-undefined keeps the chain alive across rejections.
    `_recordSwLifecycle` is now a sync entry that schedules onto
    the chain; the async work happens inside the chained `.then`.
  - **Welcome profile pick double-click defense.** On a fresh
    install a rapid double-tap on the Store-Safe / GitHub-Full
    button could fire two writeSetting + storageSet pairs in
    flight. New `_welcomePickInFlight` guard disables both
    profile buttons + the dismiss link for the duration of the
    pick; on success the welcome card hides and the guards
    release naturally with the surface; on failure the buttons
    re-enable so the user can retry.
  Test updates: existing NF21 hardening test extended with a 6b
  block asserting the upgrade guard (reads SETTINGS_STORAGE_KEY,
  computes `looksLikeExistingInstall`, excludes `_`-prefixed
  keys, stamps the sentinel); existing NEW-7 test relaxed to
  accept the now-sync `_recordSwLifecycle` signature and gains a
  new pin on `let _swLifecycleChain = Promise.resolve()` so a
  future refactor can't quietly drop the serialization. 569/569
  JS tests pass; `npm run check` clean.

- **chrome.downloads.show reveal failures now log + record into the
  SW lifecycle ring (R3, Pass 3).** `chrome.downloads.show` is
  fire-and-forget; if the reveal failed (file moved between download
  completion and the reveal call, user revoked downloads access on
  Firefox, removable volume detached) the only signal the maintainer
  used to get from a user report was "nothing happened", the catch
  was a silent `catch (_)` swallow. The handler now (a) console.warn's
  with the `[Astra Deck]` prefix + the download id + the error so
  support traces see the context, and (b) drops a
  `reveal-failed:<msg>` entry into the SW lifecycle ring (NEW-7) so
  the bug-report bundle surfaces it without any new telemetry. No
  user-facing toast, the failure is rare enough that an explicit
  banner would be more noise than signal, and the bundle path is
  already wired through the diagnostics flow. Pinned by a new
  `v4.47.0 R3` hardening test asserting the binding capture (was
  `catch (_)`, now `catch (err)`), the prefixed console.warn shape,
  and the reveal-failed lifecycle drop. 569/569 JS tests pass
  (+1 new).

- **feature_request issue template asks for the risk profile + competitive
  parity reference (EXIST-8, Pass 3).** Feature requests previously
  didn't tell triagers what profile to assign. The schema's `risk:` +
  `profile:` fields gate what ships to the Chrome/Firefox stores vs
  the GitHub-Full build, so a new request that quietly assumed
  store-safe behavior could collide with store-review policy. The
  template now carries a checkbox list mapping directly to the
  schema's risk taxonomy (safe / api / local-companion / experimental
  / store-risk + byo-key as a shorthand for "github-full + API key
  required") plus a competitive-parity prompt that points back at
  the competitor table in `ROADMAP.md` § Phase 1. Branding also
  updated YTKit → Astra Deck. Pinned by a new `v4.47.0 EXIST-8`
  hardening test asserting the rebrand, the risk-profile section,
  every risk band as a checkbox option, and the competitive-parity
  prompt. 568/568 JS tests pass (+1 new).

- **Service-worker lifecycle ring (NEW-7).**
  MV3 service workers restart unpredictably, ~30 s idle kill,
  suspension on memory pressure, post-install restarts. Several
  Astra Deck bugs surfaced only because the maintainer happened to
  hit a SW restart in dev (H25's cap-bypass-on-hydration is the
  most recent example). This ring records SW boot events into
  `chrome.storage.session` so the bug-report bundle (NEW-1) can
  surface "how often did the SW restart in this browsing session?"
  without depending on telemetry. Implementation:
  - `SW_LIFECYCLE_KEY = '_swLifecycle'` + `SW_LIFECYCLE_CAP = 50`
    (head-trim on overflow) in `extension/background.js`.
  - `_recordSwLifecycle(event)` awaits `_pendingRevealsReady`
    before snapshotting `_pendingReveals.size` so the recorded
    `inFlightReveals` count reflects the persisted state, not
    just the freshly-restarted SW's empty in-memory Set.
  - Module body fires `_recordSwLifecycle('sw-start')` at SW boot, every fresh SW process invocation hits that line, which is
    the signal that distinguishes "SW restarted between user
    actions" from "SW was alive across the user's whole session."
  - New `GET_SW_LIFECYCLE` message handler returns the ring to
    the popup as `{ entries, error }`, gated through the existing
    sender validation in the onMessage listener.
  - The popup's bug-report bundle (NEW-1) now sends
    `GET_SW_LIFECYCLE` before assembling the payload, includes
    the result as `swLifecycle`, and tolerates a null response
    (older SW build without the handler) by shipping the bundle
    without it. Bundle `schemaVersion` bumped 1 → 2 to reflect
    the shape addition; the bug-report consumer tooling keys
    schema migrations on this field.
  Pinned by a new `v4.47.0 NEW-7, SW lifecycle ring` hardening
  test asserting the storage key + cap constants, the record
  helper (hydration wait + size capture + head-trim), the
  sw-start boot call, the message handler shape (storage read +
  response shape + return-true async path), and the popup
  consumer wiring (swLifecycle null-fallback + payload field).
  Existing NEW-1 test updated to tolerate `schemaVersion: [12]`.
  567/567 JS tests pass (+1 new).

- **Per-key Reset affordance on schema-overview rows (NEW-6).**
  A user who set one feature to a breaking value (e.g. pasted CSS
  into `customCssCode` that broke rendering, or set `vvfBrightness`
  to 0 making the page invisible) previously had to either remember
  the schema default or hit global Reset, which nukes every other
  setting too. The schema overview now renders a compact `↺` button
  at the end of every row whose current value differs from the
  schema-declared `defaultValue`. Click calls the same
  `writeSetting(key, defaultValue)` choke point every other inline
  editor uses, surfaces a confirmation status (`<key> reset to
  default.`), and re-renders the overview so the (now-default) row
  drops its reset button. Two helpers underpin the gate:
  - `isDefaultValue(currentValue, defaultValue)`, short-circuits
    on `===` for booleans / numbers / strings; falls through to
    `JSON.stringify` deep-compare for arrays + objects (cheap +
    correct for the small payloads the schema overview deals
    with; the heaviest is `hiddenChatElements` at ~10 short
    strings). `null` / `undefined` treated as equivalent so an
    unset storage slot doesn't surface a spurious reset button.
  - `describeDefaultForTooltip(value)`, pretty-prints the default
    in the button's tooltip (`Reset <key> to default (<value>)`)
    and truncates anything over 48 chars so the tooltip stays
    readable.
  CSS adds `.so-key-reset-btn`, square 6px radius (house style:
  no pill backdrops), amber hover accent matching the existing
  schema-overview gating chips, disabled-state dimming while a
  write is in flight. Pinned by a new `v4.47.0 NEW-6, per-key
  Reset button` hardening test asserting the gate (defaultValue
  + isDefaultValue check), the click handler (writeSetting +
  re-render), the helpers (strict-equality short-circuit + JSON
  deep-compare + 48-char truncation), and the CSS rules. 566/566
  JS tests pass (+1 new).

- **First-run welcome card + profile picker + What's New banner (NF21).**
  Opening the popup on a fresh install used to dump the full 354-key
  editor with no guidance. This adds two mutually-exclusive surfaces:
  - **Welcome card.** Rendered when the `ytkit_first_run_seen`
    sentinel is absent from `chrome.storage.local`. Carries a short
    intro plus two profile picker buttons (Store-Safe / GitHub-Full)
    and a "Skip" dismiss. Picking a profile writes
    `githubFullProfile` (true for GitHub-Full, explicit false for
    Store-Safe, recording the user's choice matters for the popup
    overview's profile-gating badges + future export round-trips)
    via the existing `writeSetting` choke point, sets the sentinel,
    stamps `ytkit_last_seen_version` so the very next open doesn't
    fire a What's New banner against a user who just walked through
    welcome, and surfaces an undo-toast-style status message
    confirming the choice. No confirmation dialog (house style
    bans them).
  - **What's New banner.** Renders when the sentinel is present
    AND `ytkit_last_seen_version` differs from the current
    `manifestVersion`. Two buttons: "Read changelog" opens
    `https://github.com/SysAdminDoc/Astra-Deck/blob/main/CHANGELOG.md`
    in a new tab via `chrome.tabs.create` (falls back to
    `window.open` with `noopener,noreferrer`); "Dismiss" just stamps
    the seen-version. Either path dismisses the banner. Links to
    the top of the file because anchor stability across CHANGELOG
    rewrites is not guaranteed (NEW-8 in the Pass-3 research
    proposes annual rotation).
  Both surfaces ship `hidden` by default in the markup; the
  `renderFirstRunSurfaces` boot helper (called as a `void` Promise
  from the bootstrap IIFE, in parallel with the rest of init)
  reveals whichever applies. Dedicated storage keys
  (`ytkit_first_run_seen`, `ytkit_last_seen_version`) live outside
  `SETTINGS_STORAGE_KEY` so settings export/import + Reset don't
  clobber the first-run state. The CSS uses the existing amber
  accent palette (matching the schema-overview profile-gating
  chip from v4.39.0) so the relationship reads visually. WCAG
  contrast audit passes against the new surfaces. Pinned by a new
  `v4.47.0 NF21, first-run welcome card + What's New banner`
  hardening test that asserts the HTML element ids + hidden-by-
  default, the storage-key + URL constants, the boot wiring, the
  mutual-exclusion gate, the profile-pick writes, the dismiss
  persistence, and the CSS declarations. 565/565 JS tests pass
  (+1 new); `npm run check` clean.

- **Userscript drift health check (NEW-2, Pass 3).**
  Three top-level userscripts exist in the repo, `YTKit.user.js`
  (auto-synced by `build-extension.js`), `theater-split.user.js` and
  `YT_Reaction_Spammer.user.js` (both hand-maintained). The hand-
  maintained pair could drift silently against YouTube DOM changes
  and metadata-block conventions; the Pass-3 audit caught one such
  drift (the `theater-split.user.js` fullscreen-overlay-stash bug
  had been latent because no test covered the live-video fullscreen
  path). New test file `tests/userscript-health.test.js` pins, for
  each standalone userscript:
  - Metadata block well-formedness (`==UserScript==` to
    `==/UserScript==`, required keys `@name`, `@version`, `@match`,
    `@run-at`, `@grant`).
  - `@match` / `@exclude` scope matches declared role: general-
    purpose scripts must exclude `m.youtube.com` and
    `studio.youtube.com`; the live-chat-only reaction spammer must
    `@match` only `/live_chat` routes.
  - Header `@version` matches the version suffix embedded in
    `@name` when present (closes the v1.0.5/v1.0.6 silent-drift
    class found during the 2026-04-24 audit, Tampermonkey keys some
    update-check paths on `@name` and a desynced bump never
    lands).
  - `@version` is a clean `x.y.z` semver triple.
  - `@namespace` / `@updateURL` / `@downloadURL` (when present)
    point at a `SysAdminDoc/*` repo so a fork can't hijack auto-
    updates.
  Plus two regression pins:
  - `theater-split.user.js` retains the Pass-3 `fullscreenStash`
    + `enterFullscreenStash` + `exitFullscreenStash` helpers,
    including the `document.body.appendChild(player)` move-out and
    the `visibility:hidden !important` overlay hide.
  - `YT_Reaction_Spammer.user.js` retains the v0.3.0 N3 safety
    floor `MIN_INTERVAL_MS = 500` (faster spam rates risk YouTube's
    automated-behavior heuristics).
  14 new tests; 564/564 JS tests pass.

- **Bug-report bundle: diagnostic save expanded into a self-identifying
  bundle with sanitized settings + capability map (NEW-1, Pass 3).**
  The existing healthSave button used to write a JSON file containing
  only the extension version, user agent, and `_errors` ring buffer, not enough context for an issue triager to diagnose most bugs. The
  bundle now carries:
  `{ astraDeckBugReport: true, schemaVersion: 1, exportedAt,
     extensionVersion, userAgent, capabilities, settings, errors }`
  where `capabilities` is the cached `capabilityProbe.runAll()` result
  (summarizerApi / mediaDL / ollama presence) and `settings` is the
  full settings snapshot with five sensitive fields redacted via
  `redactBugReportSettings()`:
  `aiSummaryApiKey`, `aiSummaryEndpoint`, `customCssCode`,
  `downloadCobaltInstance`, `alternativeFrontendInstance`. Each
  redacted value becomes `[redacted, N chars]` so triagers can still
  tell that the field was set (signal: "user had a key configured")
  without leaking the content. The `_errors` ring is dropped out of
  the sanitized settings object because it ships separately in the
  `errors` field, avoids double-shipping. The `astraDeckBugReport`
  marker key lets the issue template + future tooling identify the
  payload at a glance. Bug report issue template updated to reference
  the bundle by name + filename pattern and to skip the manual
  environment fields when the bundle is attached. Pinned by a new
  `v4.47.0 NEW-1, bug-report bundle redacts BYO keys/endpoints/CSS`
  hardening test asserting the redaction list, the redaction helper
  shape (`[redacted, N chars]` placeholder + skip-empty guard), the
  payload marker + schema version + capability/settings fields, and
  the issue-template references. 550/550 JS tests pass (+1 new).

- **Popup capability-probe chip render (NF10 follow-up).**
  NF10 shipped the runtime `capability-probe` module + tests in
  v4.47.0. The popup consumer was deferred. This change wires it up:
  `popup.html` now loads `core/capability-probe.js` before `popup.js`;
  `popupState._capabilities` slot holds the probe result; an async
  `ensureCapabilityMap()` helper calls `capabilityProbe.runAll()` once
  at boot and caches the `{capability: bool}` map. The boot path fires
  the probe in the background (not awaited inline, `mediaDL` and
  `ollama` probes do HTTP fetches with a 1.5s timeout) and re-renders
  the schema overview once it resolves. `buildSchemaOverviewKeyRow`
  consults the cache via `capabilityProbe.isEntryAvailable(entry, caps)`
  and renders a red `.so-key-unavailable` chip on rows whose
  `requires:` array declares an unsatisfied capability (e.g.
  `localAiSummary` with `requires: ['summarizerApi']` in Chrome
  without the Summarizer origin trial; download* rows with
  `requires: ['mediaDL']` when the Astra Downloader companion isn't
  running). Tooltip lists the missing capability names so users
  understand the no-op. Same compact-pill geometry as the v4.39.0
  `.so-key-profile-gated` chip; red tone instead of amber. Pinned by
  a new `v4.47.0 NF10 follow-up, popup renders capability-probe
  Unavailable chip` hardening test that asserts script load order,
  the boot wiring, the row-builder hook, and the CSS variant.
  549/549 JS tests pass (+1 new).

- **stickyVideo + theater-split.user.js: fullscreen on live / previously-live videos no longer leaks the chat overlay.**
  Class of bug: `ytd-live-chat-frame` is positioned via `_positionOverRight`
  with `position:fixed; z-index:10001`. The old fullscreen handler in
  `stickyVideo` (`extension/ytkit.js`) and the parallel one in
  `theater-split.user.js` only hid `_splitWrapper` and `_splitLiveHeader`
  on `fullscreenchange`, leaving every entry in `_positionedEls` (chat
  frame on live + previously-live; `#below` on plain VODs) painting
  over the native fullscreen player. On live and previously-live videos
  this looked like "fullscreen doesn't work", the player went
  fullscreen but the chat panel overlaid the right third of the screen.
  Fix: on enter, stash each positioned overlay's current `visibility`
  in a `_fullscreenOverlayStash` array and force
  `visibility:hidden !important`; on exit, restore the prior value.
  Destroy/teardown clears the stash so a teardown-during-fullscreen
  leaves no dangling references. The userscript got an equivalent
  patch (`fullscreenStash` state + `enterFullscreenStash` /
  `exitFullscreenStash` helpers, plus an extra step that moves the
  player out of `#ts-wrapper` before hiding the wrapper, because in
  the userscript the player IS a child of the wrapper, the extension
  already mounts the player at `position:fixed` from its natural-flow
  location so wrapper `display:none` doesn't trip Chromium's
  ancestor-display-none → exit-fullscreen rule). Pinned by a new
  `v4.47.0 stickyVideo, fullscreen handler hides positioned overlays`
  hardening test that asserts the enter branch initialises the stash +
  iterates `_positionedEls` + sets visibility hidden important, the
  exit branch iterates the stash + clears it, and destroy nulls the
  stash. 548/548 JS tests pass (+1 new).

- **videoHider: predicate ctx exposes `likes` + `subsCount` (NF16).**
  BlockTube ships `likes` in advanced blocking; PocketTube exposes
  subscriber count. Astra's predicate sandbox ctx now carries both
  for parity. `ctx.likes` comes from the cached `ytkit-ryd-cache`
  entry by videoId (or null when RYD is off or no entry exists),
  refreshed in-memory every 5s so predicate evaluation doesn't
  thrash storage during a feed scan. `ctx.subsCount` is best-effort
  parsed from the card's metadata text via a regex catching
  `<num><K|M|B|>?\s*subscriber` shapes (case-insensitive), returning
  null when no subscriber metadata is rendered. Predicates can now
  write rules like `likes != null && likes > 100000` or
  `subsCount != null && subsCount < 1000` (BlockTube + PocketTube
  parity). Two new helpers (`_extractSubsCount`, `_readRydLikes`)
  live next to `_extractVideoMetadata` in the videoHider feature.
  Pinned by a new `v4.47.0 NF16` hardening test (helpers exist;
  regex shape; storage key + 5s cache refresh; ctx wiring; parity
  comment; sandbox-evaluates the subs parser against 7 input
  patterns). Existing v3.25.0 "videoHider integrates predicate
  evaluator" test had its slice window extended from 4000 to 8000
  bytes to accommodate the two new helper functions sitting between
  the call site and the declaration. 547/547 JS tests pass (+1 new).

- **astra_downloader: FolderPickerService dialog watchdog (NF35).**
  `QFileDialog.exec()` blocks the Qt event loop while open. On slow
  file systems or stalled OS dialogs, the Flask handler that
  enqueued the request used to time out at 120s with no GUI-side
  diagnostic pointing at the cause. The watchdog times each `exec()`
  call and writes a persistent log line if the dialog blocked past
  the documented threshold (60 seconds, leaves a 60s margin before
  the Flask 120s timeout so the log gets written before the HTTP
  request gives up). Threshold lives on
  `FolderPickerService.DIALOG_WATCHDOG_THRESHOLD_SECONDS = 60` so a
  future operator can audit it. Pinned by three new
  `FolderPickerWatchdogTests`: threshold-constant-pin /
  log-emission-shape / threshold-gate-prevents-fast-dialog-spam.
  98/98 Python tests pass (+3 new).

- **Polish batch: EI-NEW2 / EI-NEW3 / EI-NEW4 / Phase V.** Four small
  fixes shipped together because each is under 200 lines:
    - **EI-NEW2, `youtubeMusicCompat` exact-hostname match.** Replaced
      `location.hostname.includes('music.youtube.com')` with
      `location.hostname !== 'music.youtube.com'`. The previous
      substring match would have matched a hypothetical
      `music.youtube.com.phishing.io`; browser DNS resolution doesn't
      route to such a domain in practice, but project policy elsewhere
      uses exact equality. Existing
      `youtubeMusicCompat only runs on music.youtube.com` hardening
      test updated to match the new shape.
    - **EI-NEW3, `reactionSpammer` configurable safety floor.** The
      hardcoded `_INTERVAL_MIN_MS: 500` constant became a settings-
      aware getter that reads
      `appState.settings.reactionSpammerMinIntervalMs` (default 500,
      schema risk `store-risk`/profile `github-full`) and clamps to a
      hard floor `_INTERVAL_MIN_MS_FLOOR: 500`. Admins of high-traffic
      streams can raise the floor (e.g. 1000 ms) to keep further from
      YouTube's automated-behavior heuristics, but cannot lower it
      below 500 ms because that defeats the safety guarantee from
      v3.23.0 N3. The existing v3.23 test that pinned the constant
      shape updated to pin the new floor constant name.
    - **EI-NEW4, DeArrow TTL=0 warning + fallback indicator.** When
      `daCacheTTL === 0`, init now logs a `DebugManager` warning:
      "Cache disabled (daCacheTTL=0); every card hit fires an API
      request. Expect rate limits." Fallback titles (sentence/title-
      case applied when DeArrow has no submission) get a
      `data-da-fallback="1"` attribute on the clone; new CSS rule
      `opacity: 0.78` dims them so power users can tell the
      difference at a glance from real DeArrow submissions.
    - **Phase V, Iridium + Control Panel promoted into ROADMAP
      §Phase 1 matrix.** Both CWS competitors were noted in
      noted earlier but never
      formally scored. Added rows 21 + 22 with the standard
      columns; broader-scoring follow-up is open work.
  Pinned by a new `v4.47.0 polish batch` hardening test that asserts
  every invariant: youtubeMusicCompat exact-equality form,
  `_INTERVAL_MIN_MS_FLOOR` constant + getter + clamp, DeArrow
  TTL=0 log line + fallback CSS rule + fallback marker write,
  schema entry default, ROADMAP matrix promotion. Schema-count pin
  bumped 356 → 357; storage-size baseline updated by 35 bytes.
  546/546 JS tests pass (+1 new).

- **hideVideosFromHome: configurable subs-load pause threshold (NF33).**
  Before NF33: the subs-load pause gate halted pagination after any
  3-batch streak of 100%-hidden batches. Users hit this on healthy
  feeds where one unlucky batch happened to be all-spam, the next
  batch could have been 80% non-hidden but the streak was already past
  the gate. After NF33: a configurable
  `hideVideosSubsLoadHiddenRatio` setting (default 0.8) defines the
  cutoff; a batch qualifies as "mostly hidden" when its hidden ratio
  is >= the threshold. Three consecutive mostly-hidden batches still
  trip the pause (`hideVideosSubsLoadThreshold` unchanged). Invalid
  setting values (NaN, ≤0, >1) fall back to 0.8 at the call site so
  no corrupted import can disable the gate entirely. The
  `DebugManager.log` line now reports the ratio + cutoff explicitly so
  the diagnostic ring buffer shows which batches qualified. Pinned by
  a new `v4.47.0 NF33` hardening test that asserts the old
  `allHidden` gate is gone, the new ratio calculation + cutoff
  resolution are in place, schema/defaults/ytkit triple-source
  declares the new key with default 0.8, and sandbox-evaluates the
  gate against six scenarios (100%, 80%, 70% at default; invalid
  setting; out-of-range; stricter 0.95; looser 0.5). Schema-count
  pin bumped 355 → 356; storage-size baseline updated by 36 bytes.
  545/545 JS tests pass (+1 new).

- **digitalWellbeing: midnight / DST boundary detection (NF34).**
  Before NF34: `_sessionStart` was set once via
  `this._sessionStart || today.seconds` and never reset. When midnight
  crossed, `_loadToday` returned a fresh `{date, seconds:0}` bucket
  but `_sessionStart` still held yesterday's value;
  `sessionElapsed = today.seconds - _sessionStart` went negative and
  every break reminder was suppressed for the rest of the day.
  After NF34: `_tick` captures `_todayKey()` at the top, compares to
  a new `_lastTodayKey` instance field, and on flip resets both
  `_sessionStart = 0` and `_todayCache = null` so the next iteration
  anchors to the new day's accumulator. The OR initialization at
  `if (!this._sessionStart) this._sessionStart = today.seconds ?? 0;`
  now uses nullish-coalesce so today.seconds === 0 (first tick of a
  new day) correctly initializes. `destroy()` resets
  `_lastTodayKey = null` alongside `_sessionStart = 0` for symmetry.
  Rollover transitions emit a DebugManager line so the diagnostic
  ring buffer surfaces day-flips for ops. Pinned by a new
  `v4.47.0 NF34` hardening test that asserts the field declaration,
  the day-key capture, the flip detection, the reset shape, the
  nullish-coalesce init, the rollover log, and the destroy
  symmetry. 544/544 JS tests pass (+1 new).

- **returnDislike: budget-vs-network observability + cache-age titles
  (NF30).** Before NF30: any null from `_fetch` (whether 100/min budget
  cap or network error) collapsed into a single "RYD off" pill with no
  actionable copy, users assumed the feature was broken. After NF30:
  `_render` consults `_budgetWindow` to differentiate the two cases.
  Rate-limited path shows "RYD paused" + a title with the running
  counter (`<count>/100/min`) and seconds-until-window-reset
  countdown. Network-error path keeps "RYD off" but adds an
  explanatory title. The cached-data path adds an entry-age suffix
  (`<X>h old` or `<1h old`) so users see how stale the count is when
  the 24h-default TTL has been in play. The live-fetch path's title
  also shows the running quota counter so power users can pace their
  RYD-eligible browsing. Pinned by a new `v4.47.0 NF30` hardening
  test that asserts the budget check shape, the rate-limited /
  network-error / cached-age / live-quota title fragments. 543/543
  JS tests pass (+1 new).

- **transcriptViewer: language preference (NF29).** Non-English users
  always got English captions because `ytkit.js:21047` hardcoded
  `tracks.find(t => t.languageCode === 'en')`. NF29 ships a new
  `transcriptPreferredLanguage` schema entry (category `watch-player`,
  default `auto`) and a single shared `pickTranscriptTrack(tracks)`
  helper alongside `getSetting()`. The helper implements a 4-tier
  precedence:
    1. exact `languageCode` match for the user's
       `transcriptPreferredLanguage` setting (when not `auto`/empty)
    2. exact `languageCode` match for `navigator.language` base
       (e.g. `es-MX` → `es`)
    3. exact `'en'` (the v4.46.0 hardcoded fallback, preserved so the
       behaviour change is opt-in for users who don't set a preference)
    4. first available track
  All three transcript track-selection call sites in ytkit.js now
  route through the helper (was identical duplicated `tracks.find`
  chain in three places). Pinned by a new `v4.47.0 NF29` hardening
  test that asserts the helper signature, JSDoc, precedence shape,
  schema entry default, and sandbox-evaluates the helper against all
  four precedence tiers. Schema-count pin bumped 354 → 355; storage-
  size baseline updated by 37 bytes for the new key. 542/542 JS tests
  pass (+1 new).

- **astra_downloader v1.5.2: Deno cutoff hard-gate on `/download`
  (NF27).** yt-dlp ≥ 2026.04.01 ships an external n/sig solver and
  shells out to a JavaScript runtime (Deno is the documented option)
  to solve YouTube's signature challenges. Without Deno on PATH,
  recent yt-dlp builds silently return empty format lists and the
  download fails late with an opaque error. The `/health` probe
  already exposed `denoRuntime.ytdlpNeedsRuntime` + `installed`, and
  the extension rendered a "Deno: missing" warn pill, but `/download`
  accepted the request anyway. NF27 turns this into an actionable
  upfront 422 with `code: "deno-runtime-missing"` and an `advice`
  field carrying the Deno install command. The extension MediaDL
  download flow now detects the code and shows a 15-second amber
  toast with the install advice instead of the generic 5-second
  error toast. Pinned by three new
  `DenoRuntimeHardGateTests`: rejected_when_yt_dlp_needs_runtime_and_deno_absent /
  allowed_when_deno_installed / allowed_when_runtime_not_needed.
  95/95 Python tests pass (+3 new). 541/541 JS tests still pass.

- **astra_downloader: yt-dlp auto-update active-download guard (NF26).**
  `maybe_auto_update_ytdlp()` (astra_downloader.py:981) used to fire
  fire-and-forget; `yt-dlp.exe -U` atomically replaces the binary, and
  on Windows an in-flight `subprocess.Popen([YTDLP_PATH, ...])` could
  race the replace with file-in-use errors. New optional
  `active_count_fn` parameter, when supplied and returns > 0, the
  update is deferred and the next 24h throttle window picks it up.
  Caller in the GUI server-start path now passes
  `self.dl_manager.active_count` so the check consults the live queue
  without coupling the function to the manager instance. Probe
  failures (raising callable) fall through to "proceed with warning", failure mode of an under-construction probe is at least as bad
  as racing the self-replace. Back-compat preserved: calling
  `maybe_auto_update_ytdlp(config)` without the new arg still works
  exactly as before. Pinned by four new `AutoUpdateActiveDownloadGuardTests`
  in `test_astra_downloader.py`:
  fires-when-zero / defers-when-positive / proceeds-when-probe-raises
  / back-compat-no-arg. 92/92 Python tests pass (+4 new).

- **check-versions: SETTINGS_VERSION parity gate (NF25).** The product
  version is enforced across 5 sources by `scripts/check-versions.js`;
  the schema-version namespace was not. Drift caught: `popup.js`
  fallback was `6` while `ytkit.js#SETTINGS_VERSION` was `7` and
  `settings-meta.json#settingsVersion` was `7`. The fallback only
  fires when the meta JSON fails to load, but when it does, the
  popup falls back to v6 schema while ytkit migrates to v7, silent
  profile-import corruption. Closed by (a) bumping the popup
  fallback to `7` with a comment naming the NF25 invariant, and
  (b) extending `scripts/check-versions.js` with three new readers
  (`readYtkitSettingsVersion`, `readPopupSettingsVersionFallback`,
  `readSettingsMetaVersion`) and an independent settings-version
  pass that emits its own drift breakdown. Both the product-version
  and settings-version checks must pass for exit 0. Pinned by a new
  `v4.47.0 NF25` hardening test that asserts the three source values
  match + the gate carries the new reader functions + both branches
  + the popup-side invariant comment. 541/541 JS tests pass (+1 new).

- **ytkit.js: nyan-cat theme asset bundled inside the extension origin
  (NF23).** The `nyan-cat` theme's scrubber CSS used to load
  `assets/cat.gif` from a hardcoded `raw.githubusercontent.com` URL, both a remote-content surface and a CSP escape hatch. NF23 closes
  that: a new `getRepoAssetUrl(fileName)` helper alongside the existing
  `getBrandAssetUrl` returns `chrome.runtime.getURL('assets/' + name)`
  in extension contexts and falls back to the GitHub raw URL for the
  userscript build. `extension/assets/cat.gif` was added (3.3 KB, copied
  from the repo-root assets/) and `manifest.json#web_accessible_resources`
  now covers `assets/*`. The CSS in `_rawThemes['nyan-cat']` interpolates
  `${getRepoAssetUrl('cat.gif')}` at module-eval time so the URL bakes
  in once. Pinned by a new `v4.47.0 NF23` hardening test that asserts
  the helper exists with the documented fallback chain, the CSS
  interpolation is in place, the hardcoded URL is gone, the asset is
  bundled, and the manifest grants access.

- **scripts/i18n-coverage.js, locale coverage report (NF24).**
  `check-i18n.js` enforces structural parity (every EN key present
  everywhere, no orphans). What it doesn't flag is *content drift*, a locale shipping byte-identical to EN for most keys is silently
  incomplete because `chrome.i18n.getMessage` falls through to
  default_locale anyway. New `node scripts/i18n-coverage.js` (or
  `npm run i18n:coverage`) emits a human-readable
  `docs/i18n-coverage.md` with per-locale "translated vs.
  identical-to-EN vs. missing" counts plus a headline percentage.
  Informational only (not in `npm run check`); first run profiled 9
  locales × 247 keys and shows the existing locales sitting at
  70-85% translated (with the identical-to-EN remainder being
  brand-name + technical-format preservation by convention).
  Report includes a "how to improve coverage" workflow pointing at
  `scripts/generate-locales.js` for translator additions.

- **policy-profile: API-key scrub regex broadened (R6).** The previous
  `ALWAYS_SCRUB_KEY_PATTERNS` only matched the suffix `apiKey$` /
  `token$` plus the exact `aiSummaryApiKey`, so a future
  user-supplied key named `apikey_v2`, `bearerToken`, `webhookSecret`,
  or `authToken` would have slipped through into a shared export. R6
  adds four broader patterns:
    - `/apikey(?!_id$)/i`, catches `apikey_v2`, `api_key`, `apiKey1`
    - `/bearer/i`, catches `bearerToken`, `accessBearer`
    - `/secret/i`, catches `webhookSecret` etc.
    - `/^auth/i` + `/[a-z]Auth/`, catches `authToken` / `userAuth`
      while sparing camelCase mid-word
  Verified no false positives against the current 354-key schema
  (no entry contains `auth*`, `bearer`, `apikey`, or `secret` today;
  the broad patterns are forward-looking). Pinned by a new
  `v4.47.0 R6` hardening test that builds a synthetic settings
  object mixing 9 secret-shaped keys with 3 benign keys and asserts
  the export snapshot drops every secret-shaped key while preserving
  the benign ones.

- **CI: SBOM emit + static-eval source gate (NF20).** Closes NF20 from
  RESEARCH_FEATURE_PLAN. Two layers:
    1. `scripts/check-no-eval.js` (new) is a source-level grep that
       fails the build if `eval(`, `new Function(`, or
       `setTimeout/setInterval('string', ...)` (the legacy
       implicit-eval interface) appear in any of the 64 JS files the
       extension ships (extension/*.js + extension/core/**/*.js +
       extension/features/**/*.js + YTKit.user.js). Scope intentionally
       excludes tests/ and scripts/, those are dev-time tooling that
       legitimately needs sandbox-evaluation. An `// allow-eval`
       same-line annotation provides an explicit per-line escape
       hatch for intentional cases.
    2. `.github/workflows/validate.yml` (the v4.47 NF11 PR-validation
       workflow) gains an SBOM step that runs `npm ls --omit=dev
       --json > sbom.json` and uploads it as a named artifact for
       future store-submission attachment.
  Currently passes with 0 findings, Astra was already CSP-compliant
  in practice; this is the belt-and-suspenders gate so a future
  contributor introducing `eval(` is flagged at npm-run-check time
  instead of at runtime CSP rejection time. Wired into
  `npm run check` (so the local check-gate and the CI step both
  enforce it). Pinned by a new `v4.47.0 NF20` hardening test that
  asserts (a) the script exists + is wired in package.json, (b) all
  four PATTERNS labels are present in the script source, (c) the
  `// allow-eval` escape hatch is documented, (d) validate.yml carries
  the SBOM emission + upload steps. 538/538 JS tests pass (+1 new).

- **extension/core/capability-probe.js, runtime capability detection
  (NF10).** Pairs with the NF17 schema `requires:` field shipped in
  the same v4.47 sprint. Exposes a PROBES table keyed by every
  CAPABILITIES enum entry (`summarizerApi`, `mediaDL`, `ollama`), a
  `runAll()` that resolves the full {name: boolean} map (async probes
  run in parallel), and an `isEntryAvailable(entry, capabilityMap)`
  helper that ANDs across every required capability. Probes are
  capability checks only, they never invoke the API, which keeps
  the probe surface store-policy-safe.

  Probe internals:
    - summarizerApi: synchronous existence check for
      `window.ai.Summarizer` (Chrome 138+ origin trial)
    - mediaDL: AbortController-bounded HTTP GET to /health on each of
      the six Astra Downloader fallback ports (9751/9761/9771/9781/
      9791/9851), with a strict 1500 ms per-port timeout so a hung
      server can't pin the probe
    - ollama: same AbortController pattern against
      127.0.0.1:11434/api/version

  Loaded ahead of ytkit.js via manifest content_scripts (after
  runtime-flags.js) and bundled into YTKit.user.js via
  sync-userscript.js#V5_BUNDLE_MODULES so both vehicles see the same
  singleton on globalThis.YTKitCore.capabilityProbe.

  Pinned by two new `v4.47.0 NF10` hardening tests:
    1. PROBES keys === CAPABILITIES enum (set-equal); per-entry shape
       (async:boolean + run:function); isEntryAvailable contract for
       no-requires, empty-requires, single-required, and multi-required
       cases; summarizerApi sync probe round-trip via window.ai mock;
       documented port list pinned.
    2. manifest content-script groups load capability-probe.js before
       ytkit.js.

  Existing v4.20.0 userscript bundle-order + verbatim-fingerprint
  tests extended to cover the new module. 537/537 JS tests pass
  (+2 new).

  Future work (carry-forward): popup row renderer consults
  `capabilityProbe.runAll()` at boot and renders an
  "Unavailable in this browser" chip on rows whose schema entry
  declares an unavailable capability. The probe is shipped + tested;
  the popup wiring stays as a follow-up so the chip can be designed
  alongside the schema-overview visual language.

- **lint: require-catch-reason rule widened to extension/popup.js
  (Phase L).** Closes the popup.js scope item from RESEARCH_FEATURE_PLAN
  Phase L. The v4.47.0 ESLint rule was previously enforced only on
  `extension/background.js`; the prior research file estimated 41
  catches in popup.js. An audit found that the rule only triggers on
  empty / comment-only bodies, popup.js carries 8 such catches total,
  7 already documented and 1 (line 2112, the diagnostic-log writeback
  best-effort guard) annotated in the same commit, plus 4 in the
  broadcast / broadcastSettingsReplaced fan-out helpers that had
  existing inline comments updated to use the `reason:` prefix.
  `eslint.config.js` factored the browser globals into a shared
  `sharedBrowserGlobals` constant and added a new file-group for
  popup.js with the rule enabled at `error`; `package.json#scripts.lint`
  passes both files to eslint. Further widening to
  `extension/core/*.js` and `ytkit.js` stays gated behind their own
  per-file annotation passes (~50 + ~175 catches respectively).
  Existing `v4.47.0 ESLint require-catch-reason rule is wired`
  hardening test extended to assert both file-group declarations and
  both lint-script entries. 535/535 JS tests still pass; `npm run
  check` green end-to-end (lint, a11y, contrast, npm audit, syntax,
  versions, i18n, settings).

- **ytkit.js: cssFeature notifies the feature-lifecycle on init/destroy
  (NF5 wave 2).** Wave 1 (commit `3f22e0e`) registered 21 peeled
  CSS-only feature ids with the v4.7.0 lifecycle module but kept the
  inline `cssFeature()` blocks as the sole source of init/destroy
  work, so `lifecycle.snapshot()` always returned `started:false`
  even when the feature was visibly active. Wave 2 routes the state
  transitions through the lifecycle: `cssFeature.init` now calls
  `Lifecycle.start(id)` after the CSS is injected, and
  `cssFeature.destroy` calls `Lifecycle.destroy(id)` after teardown.
  Production state and `snapshot()` state now match. The CSS injection
  + body-class toggle still happens in the cssFeature closure (full
  delegate, moving `injectStyle` into the peel modules or passing it
  through ctx, stays a wave-3 refactor). Guarded on
  `Lifecycle._features.has(id)` so unregistered feature ids skip the
  notification path. Pinned by a new `v4.47.0 NF5 wave 2` hardening
  test that asserts (a) the lifecycle singleton capture site,
  (b) the notify-on-init wiring inside cssFeature, (c) the notify-on
  -destroy wiring, plus (d) a sandboxed lifecycle start/destroy
  round-trip that verifies snapshot() transitions correctly. 535/535
  JS tests pass (+1 new).

- **popup: confirm-shell modal retired (NF14).** Closes NF14 from
  RESEARCH_FEATURE_PLAN. Project policy (ROADMAP house style +
  docs/architecture.md §Conventions) bans confirmation dialogs in
  favor of immediate-apply + undo-toast / soft-delete staging. The
  popup nonetheless shipped a fully styled `<div class="confirm-shell">`
  modal in popup.html with a `confirmAction()` helper in popup.js +
  ~100 lines of supporting CSS. Two callers existed:
    - `resetAllData`, now safe to apply immediately because EI2's
      Undo Reset button (shipped in the same v4.47 sprint) provides
      the recovery surface via a session-scoped storage snapshot.
    - `clearDiagnosticLog`, applies immediately because the
      diagnostic log is a runtime ring buffer of past errors, not
      user-authored data.
  Removed: the confirm-shell HTML, the confirmAction() function, the
  `.confirm-*` CSS rules, the eight i18n keys that fed the modal
  (`confirmEyebrow`, `confirmContinue`, `confirmCancel`,
  `confirmDestructiveEyebrow`, `clearLogTitle`, `clearLogMessage`,
  `resetAllTitle`, `resetAllMessage`) from all 10 locale bundles
  (en + 9 generated). `scripts/audit-popup-a11y.js` was updated to
  drop the confirm button dynamic-text exceptions; the Escape close
  + Tab focus rotation that used to live on the modal now applies to
  the popup body itself via the existing `handlePopupDialogKeydown`.
  Pinned by a new `v4.47.0 NF14` hardening test that asserts every
  former marker is gone (HTML, JS, CSS) and both former callers no
  longer await `confirmAction`. Existing tests that pinned the
  confirm-shell shape (popup-buttons-aria audit, clearDiagnosticLog
  caller assertion, buildExportData slice end) were updated to the
  new shape. 534/534 JS tests pass (+1 net new vs the 531 baseline:
  +3 NF12/NF14/NF17 wave, -0 retired tests).

- **settings-schema: CAPABILITIES enum + optional `requires:` field
  (NF17).** Closes NF17 from RESEARCH_FEATURE_PLAN. Lays the foundation
  for the NF10 capability probe (still pending) by extending the
  per-entry schema shape with an optional `requires: string[]` field
  drawn from a new well-known `CAPABILITIES` enum
  (`summarizerApi`, `mediaDL`, `ollama`). Four initial entries are
  seeded: `localAiSummary` + `subscriptionAiTags` declare
  `requires: ["summarizerApi"]` (Chrome Built-in window.ai.Summarizer
  origin trial), `downloadHistoryPanel` + `downloadHealthPanel`
  declare `requires: ["mediaDL"]` (Astra Downloader companion).
  Features that fall back gracefully (e.g. `popOutPlayer`'s
  Document PiP → standard PiP cascade) stay off the gated list. The
  npm-run-check gate (`scripts/check-settings.js`) now enforces field
  shape: must be a non-empty array of unique strings, every entry
  must be in the CAPABILITIES allowlist; the empty `[]` sentinel is
  banned (omit the field entirely instead). Pinned by two new
  `v4.47.0 NF17` hardening tests: (1) schema-side, CAPABILITIES
  enum shape + frozen-ness + lowerCamelCase + uniqueness, every
  `requires:` field well-formed, seeded entries present;
  (2) script-side, check-settings.js carries the validation block
  shape + the four banned-shape assertions. 382/382 JS tests pass
  (+2 new). check-settings still reports 354 entries match
  default-settings.json byte-for-byte.

- **CONTRIBUTING.md, document the two manual dev scripts (NF13).**
  Closes NF13 from RESEARCH_FEATURE_PLAN. The audit flagged
  `scripts/_gen-schema.js` and `scripts/generate-locales.js` as
  unreferenced by any `npm` script. After reading both, they are
  intentional one-shot generators kept for on-demand re-runs, not dead
  code, but a contributor reading the repo cold has no way to know
  that. CONTRIBUTING.md now carries a "Dev Scripts (Manual, Not in
  `npm run check`)" section that documents what each script does, how
  to run it, and when to run it.

- **extension/core/runtime-flags.js, typed accessors for the three
  internal coordination flags (NF12).** Closes NF12 from
  RESEARCH_FEATURE_PLAN. The flags `__ytkit_videoPopped` (popOutPlayer
  ↔ pipButton ↔ fullscreenOnDoubleClick coordination),
  `__ytkit_cpu_tamer` (CPU Tamer re-entry guard), and `__ytkit_debug`
  (Debug Mode marker) used to live as untyped writes directly on
  `window`. A misspelled flag would silently break the cooperation
  chain, and the `// reason:` ESLint rule couldn't catch a silent
  global typo. The new module exposes typed get/set for each flag
  while keeping `window.__ytkit_*` as the underlying storage (so
  console power users and the userscript build's globalThis-bound
  reads still see the same values). Twelve call sites in ytkit.js
  migrated from `window.__ytkit_X = …` / `if (window.__ytkit_X)` to
  `RuntimeFlags.setX(…)` / `if (RuntimeFlags.getX())`. Module is
  loaded ahead of ytkit.js via `manifest.json` content_scripts and
  bundled into YTKit.user.js via `sync-userscript.js#V5_BUNDLE_MODULES`.
  Pinned by three new `v4.47.0 NF12` hardening tests: (1) module
  surface + ytkit.js capture + ban on direct `window.__ytkit_*` writes
  and reads + sandbox-eval round-trip; (2) sync-userscript bundle
  inclusion; (3) manifest content-script load order before ytkit.js.
  Existing v4.20.0 bundle-order and verbatim-fingerprint tests
  extended to cover the new module. 531/531 JS tests pass (+3 new).

- **CI: PR-time validation workflow (.github/workflows/validate.yml).**
  Closes NF11 from RESEARCH_FEATURE_PLAN. The release workflow
  (build.yml) runs only on `v*` tag pushes, so a regression used to
  land on `main` before any CI run caught it. The new workflow runs on
  every `pull_request: branches: [main]` and `push: branches: [main]`
  and executes the same two gates the release path runs (`npm test`
  and `npm run check`) plus a Python job that installs the
  astra_downloader requirements pinned in requirements.txt and runs
  `python -m pytest astra_downloader`. Tag-triggered build.yml stays
  unchanged so the release path remains self-validating; tag pushes
  skip the validate workflow by design (the `push: branches: [main]`
  trigger does not fire on tag-only refs).

- **RESEARCH_FEATURE_PLAN.md, consolidated active backlog.** Folds the
  2026-05-25 reconciliation companion back into the canonical research
  plan. The file is now an open-items-only backlog organised by
  readiness (browser-bounded captures, CI/DX, lint widening, lifecycle
  adoption, companion hardening, subscription manager v2, research
  workspace, polish/parity, quality gates, store/docs, residual
  risks); completed items live in this CHANGELOG, the long-arc plan
  stays in ROADMAP.md, contributor orientation stays in
  docs/architecture.md. The dated companion file
  RESEARCH_FEATURE_PLAN_2026-05-25.md is deleted (folded back in).

- **docs/architecture.md, contributor orientation map.** Covers the
  four moving parts (MV3 extension, userscript, Astra Downloader
  Python companion, toolbar popup), end-to-end data flow for a watch
  page load and a download, where things live (settings schema,
  feature definitions, selector packs, lifecycle module, etc.), the
  five trust boundaries with what each is allowed to touch, ten
  conventions a contributor needs (no keyboard shortcuts, no confirm
  dialogs, dark only, init/destroy contract, TrustedTypes safety,
  stable-selector-first, `// reason:` invariant, schema parity, version-drift gate), worked
  examples for adding a CSS-only feature and a DOM-observation
  feature, and a debugging primer. Linked from README's
  Documentation index and CONTRIBUTING's preface. Closes the
  Phase H contributor-architecture-map item from
  RESEARCH_FEATURE_PLAN.

- **End-to-end download test with mocked yt-dlp.** Closes EI14 from
  RESEARCH_FEATURE_PLAN. The 80 prior Python tests covered
  normalisation, security, rate-limiting, etc. but never invoked the
  full `/download → spawn yt-dlp → parse progress → mark complete →
  write history` flow. A regression in the parsing loop (filename
  detection, MDLP_JSON progress regex, status transitions, ERROR-line
  truncation) would ship silently. New `EndToEndDownloadTests` class
  uses `unittest.mock.patch` to replace `subprocess.Popen` with a
  fake that yields synthetic yt-dlp stdout lines + a controlled
  returncode, no real yt-dlp invocation, no fixture file, sub-second
  hermetic. Two cases:
    • `test_full_download_flow_marks_complete_and_writes_history`, 3 progress lines + a Merger line; asserts status=complete,
      progress=100, filename parsed, history entry written with the
      right url/format/audioOnly.
    • `test_yt_dlp_nonzero_exit_with_error_marks_failed`, returncode=1
      with an ERROR line; asserts status=failed, error surfaces the
      yt-dlp text, no history entry written.
  88/88 Python tests pass (+2 new).

- **Astra Downloader v1.5.1, HTTP-surface size cap (both directions).**
  Closes EI12 from RESEARCH_FEATURE_PLAN. The Flask process previously
  had no explicit Content-Length cap on either incoming bodies or
  outgoing responses, relied entirely on Waitress's internal limits.
  Two new constants harden both edges:
    • `MAX_REQUEST_BYTES = 1 MB`, wired into Flask via
      `app.config['MAX_CONTENT_LENGTH']` so an oversized POST gets a
      413 before any handler runs (all legitimate payloads, the
      extension popup + ytkit.js EXT_FETCH, are <2 KB; 1 MB is the
      defensive margin)
    • `MAX_RESPONSE_BYTES = 10 MB`, enforced inside `cors_response`,
      which measures `len(resp.get_data())` and swaps oversized
      payloads for a 413 error body before the wire layer transmits
      anything. /history already caps to 500 entries and /health is
      tiny, so the ceiling never trips today, but a future
      /streamlinks or /logs endpoint can't silently stream megabytes.
  APP_VERSION bumps 1.5.0 → 1.5.1; `SERVICE_API_VERSION` stays at 2
  (additive, backward-compatible). 4 new pytest cases pin the
  constants, the Flask wiring, the real 413 round-trip, and the
  outgoing guard source shape. 86/86 Python tests pass (+4 new).

- **Array settings get a checkbox-grid editor.** Previously, array-type
  schema entries like `hiddenChatElements`, `hiddenActionButtons`,
  `hiddenPlayerControls`, and `hiddenWatchElements` were edited in the
  popup as raw JSON textareas (v4.41.0 surface), power-user-only UX
  for what is conceptually a multi-select. New optional `knownValues`
  field on a schema entry declares the canonical enumeration; the
  popup's array-editor branch now forks on knownValues presence and
  renders a flex-wrap checkbox grid (one box per token, click to
  add/remove from the array). The 4 hidden-* entries now carry
  knownValues; `syncSafePrefsAllowlist` (70+ items) deliberately keeps
  the JSON path. Persist is order-preserving, known-values order
  first (deterministic for export/import round-trips), unknown tokens
  preserved at the tail so a saved value with deprecated tokens
  doesn't lose them. New `v4.47.0 NF7, array schema entries with
  knownValues render checkbox grids` hardening test pins the schema
  invariant (knownValues must be a superset of defaultValue), the
  popup branch ordering, and the CSS surface. 528/528 tests pass (+1).

- **Popup "Enable Downloader Prompts" action surfaces after "Skip for now".**
  `MediaDLManager.showInstallPrompt` writes `ytkit_mediadl_prompt_dismissed
  = true` to `chrome.storage.local` when the user clicks "Skip for now"
  in the in-page install dialog. That dismiss was permanent and there
  was no obvious recovery path, users who later changed their mind had
  to manually edit storage. The popup now surfaces a small recovery
  button (hidden by default, auto-revealed on boot when the flag is
  set) that removes the key via `chrome.storage.local.remove`.
  Subsequent YouTube page loads naturally re-enable the install
  prompt via the existing `storageRead` gate. 4 new i18n keys added
  to en + 9 non-EN locales. New `v4.47.0 NF6, Reinstall Astra
  Downloader popup action clears the dismissed flag` hardening test
  pins the button + storage-key constant + click listener wiring +
  cross-file key parity with the ytkit.js write site. 527/527 tests
  pass (+1).

- **Reset action is now reversible (within the browser session).**
  Previously, the popup Reset wiped `chrome.storage.local` after one
  confirm dialog and there was no recovery, a misclick destroyed all
  354 settings, hidden lists, blocked channels, and bookmarks. Now
  `resetAllData` snapshots every key in `chrome.storage.local` into a
  `_resetSnapshot` entry on `chrome.storage.session` BEFORE the wipe,
  and an "Undo Reset" button (hidden by default, auto-revealed when a
  snapshot exists) restores the snapshot byte-for-byte. Session
  storage is the right home, the snapshot deliberately does NOT
  survive a browser restart (stale snapshots overwriting later real
  edits would be worse than the original problem) but does survive a
  popup close/reopen so the user sees the Undo button on the next
  launch. 6 new i18n keys added to en + 9 non-EN locales. New
  `v4.47.0 EI2, Reset writes a session-scoped snapshot and Undo
  restores it` hardening test pins the snapshot-before-wipe ordering,
  the snapshot-key constant, the click-listener wiring, and the
  locale parity. 526/526 tests pass (+1).

- **NF5 wave 1, feature-lifecycle module is no longer unused.** The
  v4.7.0 `core/feature-lifecycle.js` shipped `createLifecycle()` +
  `defineFeature()` but had zero callers anywhere in the codebase
  until now. All 6 CSS-only peel modules
  (`features/subtitles`, `features/video-filters`,
  `features/blue-light-filter`, `features/theme-css`,
  `features/wave-8-css`, `features/home-subs-css`) now register their
  21 feature ids with the lifecycle singleton via
  `getLifecycle().defineFeature(spec)` at module-evaluation time. Each
  spec carries the canonical id + category (verified against
  `core/settings-schema.js` so the categories don't drift) + no-op
  `init`/`destroy` for now. This is a "register-only" wave, `ytkit.js`'s inline `cssFeature()` blocks still own the real
  `injectStyle` / cleanup. Wave 2 will flip the inline blocks to
  delegate via `lifecycle.start(id)` / `lifecycle.destroy(id)` one
  category at a time without touching the registration glue. Pinned
  by `v4.47.0 NF5 wave 1, every CSS-only peel module registers with
  the lifecycle` hardening test (source-level call-site checks for
  every peel + a sandboxed `snapshot()` round-trip against the
  lifecycle module). 525/525 tests pass (+1).

- **New ESLint rule `local/require-catch-reason`.** Pins the v3.14.0
  hardening invariant, every empty catch body must carry a
  `// reason:` (or `/* reason: */`) comment explaining why swallowing
  the error is correct, otherwise it must contain at least one
  executable statement (logging, returning, anything that leaves a
  trail). Non-empty catches always pass. Wired into `eslint.config.js`
  as `error` on `extension/background.js`, which is now 100 %
  compliant (one inner `catch (__) { /* */ }` at `background.js:414`
  got the `// reason:` it was missing). Wider rollout to popup.js
  (41 catches), ytkit.js (175), and core/*.js (50) is gated behind
  a per-file violation audit + bulk annotation pass, the rule itself
  is identical for each file. New
  `v4.47.0 ESLint require-catch-reason rule is wired and enforces
  v3.14.0 invariant` hardening test exercises six contract cases
  against synthetic source via the ESLint Linter API. 524/524 tests
  pass (+1).

- **Popup ships a "Copy report" button on the selector-health dashboard.**
  Bundles `core/selector-health.js` into `popup.html` so
  `formatSelectorCopyReport` runs client-side, then fetches the same
  `YTKIT_GET_SELECTOR_HEALTH` payload that already drives the dashboard
  and formats it into a multi-line ASCII bug-report-ready block
  (product version, exportedAt, browser UA, summary, top problem
  surfaces, ctx counts, active tab URL). Clipboard write prefers
  `navigator.clipboard.writeText` with `execCommand('copy')` fallback
  for tightly-locked-down contexts. An aria-live status line announces
  outcome to screen readers. `_selectorHealthCopyInFlight` guard
  prevents duplicate posts on rapid double-clicks. 7 new i18n keys
  added to en + 9 non-EN locales (English placeholders pending a
  future locale sweep). New `v4.47.0 popup ships selector-health
  "Copy report" wiring end-to-end` hardening test. 523/523 tests
  pass (+1).

- **Popup search filter gains a mini-DSL.** Free-text matching still
  works, but now `risk:api`, `category:downloads`, `scope:watch`, and
  `profile:store-safe` narrow by settings-schema metadata. Comma-
  separated values inside a field act as OR (`risk:api,local-companion`);
  multiple field clauses AND. Unknown fields (typos) fall back to free
  text so user input is never silently swallowed. Wired into both the
  quick-toggle list (joins each toggle to its schema entry by key) and
  the schema overview (`renderSchemaOverview`). Schema overview free-
  text also now matches humanised labels and `description`. Placeholder
  copy + English locale string + tooltip updated to surface the syntax.
  New `v4.47.0 popup search mini-DSL parses field filters and forwards
  free text` hardening test pins the parser shape and AND/OR semantics.
  522/522 tests pass (+1).

- **`CONFLICT_MAP` now flags `forceH264 ↔ codecSelector`.** Closes the silent-
  override bug in `_syncMainWorldCodec` (`ytkit.js:1143-1146`) where the user
  could set `codecSelector = 'av1'` while `forceH264` was also on and silently
  get H.264 with no UI feedback. Now the popup toast surfaces the conflict
  and auto-disables one of the pair. New hardening test
  `v4.47.0 CONFLICT_MAP pins the documented mutually-exclusive pairs` pins
  the full map shape AND pins the cooperative-pair comment block (focusedMode,
  autoPauseOnSwitch + pauseOtherTabs, popOutPlayer + pipButton +
  fullscreenOnDoubleClick, hideEndCards parent/sub of hideVideoEndContent) so
  a future audit doesn't mechanically re-add pairs whose mutual exclusion has
  been intentionally engineered away. Maintainer architecture notes now match
  the actual code (they claimed 6 conflict pairs that the in-code
  comments explicitly named as cooperative). 521/521 tests pass (+1).

- **`npm run check` now runs `npm audit --omit=dev --audit-level=moderate`**
  via a new `audit:deps` script. Closes the G4 finding from
  RESEARCH_FEATURE_PLAN, vulnerability advisories were spot-checked per
  hardening pass but not gated per-PR. Currently passes with 0 advisories.
- **Pinned the popup's `prefers-reduced-motion` global guard.** `popup.css`
  has always carried the universal `* { animation: none !important;
  transition: none !important; }` rule under
  `@media (prefers-reduced-motion: reduce)`; a new hardening test
  (`v4.47.0 popup.css honours prefers-reduced-motion globally`) pins
  the shape so a future refactor cannot silently scope it narrower or
  drop it. 520/520 tests pass (+1).
- **README**: badge now uses `shields.io/github/v/release/SysAdminDoc/Astra-Deck`
  so it self-updates per release tag (was hardcoded to `4.5.2`, drifted past
  v4.46.0). Added a **Power-User Console Helpers** table documenting the
  `?ytkit=safe` URL parameter, `ytkit.unsafe()` console toggle, the four
  `window.__ytkit*` entry points (`OpenAnalytics`, `SearchTranscripts`,
  `ClearTranscriptIndex`, `Diagnostics.download`), `window.__ytkitProfiles`,
  and `window.__ytkitAnnounce`. Added a **Documentation** index cross-linking
  ROADMAP, RESEARCH_FEATURE_PLAN, CHANGELOG, HARDENING, CONTRIBUTING, and
  the five `docs/*.md` references that were previously buried.
- **Repo cleanup**: removed orphan `*.bak` editor backups and a duplicate
  `YTKit-v1.2.0.user.js` from the repo root. `*.bak` was already in
  `.gitignore`; canonical archive copy lives at `archive/YTKit-v1.2.0.user.js`.
- **Research companion**: `RESEARCH_FEATURE_PLAN.md` added as the v4.46.0+
  code-audit punch list. Phases A-H with Quick-Wins and Larger-Bets sections;
  references but does not duplicate `ROADMAP.md`.

## [4.46.0] (2026-05-24): extreme audit cut (H25): SW + popup + Python downloader hardening

Deep audit pass across the three production-critical surfaces (service
worker, toolbar popup, Astra Downloader companion). Three defensive
gaps closed, four regression tests pinned, plus a developer-experience
fix for the Python test suite.

### Service worker (`extension/background.js`)

- **Hydration bypass of `PENDING_REVEALS_CAP`**, `_pendingRevealsReady`
  loaded the persisted "show in folder" id list from
  `chrome.storage.session` straight into the in-memory `Set` with an
  unbounded `for (const id of ids) _pendingReveals.add(id)`. The runtime
  add path (`_addPendingReveal`) was already cap-enforced, but the
  hydration path was a hole: a corrupted or oversized session-storage
  payload (older release, partial-write race, manual edit) would
  re-introduce the runaway memory growth the cap was added to defend
  against. Hydration now `Math.max(0, ids.length - PENDING_REVEALS_CAP)`
  slices from the tail and validates each entry is a `number` before
  inserting.
- **Silent fallthrough on unknown `msg.type`**, the
  `chrome.runtime.onMessage` listener used to return implicitly when no
  `if (msg.type === ...)` branch matched, leaving the caller's
  `chrome.runtime.sendMessage` Promise to reject with the generic
  *"The message port closed before a response was received."* An
  in-extension typo (`EXT_FECTH` for `EXT_FETCH`) was hard to diagnose
  in practice. The listener now responds explicitly with `{ error:
  'Unknown message type: <type>' }`.

### Toolbar popup (`extension/popup.js`)

- **Firefox export anchor fallback**, when
  `chrome.downloads.download` is unavailable, the export flow falls
  back to an `<a download>` click. The anchor was previously created
  via `Object.assign(document.createElement('a'), …)` and clicked
  without being appended to the DOM, historically a no-op on Firefox.
  In production the fallback is unreachable (the manifest declares the
  `downloads` permission so `chrome.downloads.download` is always
  available), but defensive coding mandates the fallback work on both
  engines. Anchor is now `document.body.appendChild`-ed, clicked, and
  `.remove()`-d in a `try / finally` so the DOM stays clean.

### Python test suite (`pytest.ini`)

- **`asyncio_default_fixture_loop_scope` deprecation**, pytest-asyncio
  ≥0.23 warns on every test run that the value is unset; the upcoming
  1.0 release will change the default. Pinned the value to `function`
  (the future default) so every `python -m pytest astra_downloader`
  invocation now runs cleanly without the warning preamble.

### Verification

- **`npm test`** → **519 / 519 passing** (+4 new regression tests in
  `tests/hardening.test.js` covering the three SW/popup fixes and the
  pytest.ini pin).
- **`npm run check`** → lint + a11y audit + WCAG-AA contrast + i18n +
  version + syntax, all green.
- **`python -m pytest astra_downloader -q`** → **82 / 82 passing**, no
  deprecation warnings.
- **`node build-extension.js --bump minor`** → all four artifacts
  (Chrome ZIP/CRX, Firefox ZIP/XPI) produced.

### Files audited but not changed

Read deeply during this pass and found no actionable issues at the
current quality bar: `extension/core/trusted-html.js` (TT policy is
correctly scoped), `extension/core/storage-manager.js` (debounce +
echo dedupe invariants hold), `extension/core/predicate-sandbox.js`
(AST evaluator already rejects every JS-unsafe pattern),
`astra_downloader/astra_downloader.py` cookie/path/URL normalisers
(consistent input validation across the bridge boundary).

## [4.45.0] (2026-05-24): premium UX polish: rectangular toggles + typography rhythm

Aggressive premium-polish pass on the two primary user surfaces (the
toolbar popup and the in-page settings panel), no feature changes,
no behaviour changes, just a tighter, more intentional finish.

### Pill-backdrop hard-rule sweep

The house style allows backdrop radii of `0/4/6/8/10/12` only. Earlier
releases left a handful of borderline stadium/pill shapes (radius ≥ ½
of element height) that read as "default AI styling" instead of
deliberate design. This pass replaces every one with a rectangular
small-radius equivalent, thumbs, dots, and avatars stay circular as
the rule allows.

- **`.switch` toolbar toggle**, 20 px tall track, was `border-radius:
  10px` (exact stadium-pill ratio); now `6 px` rectangular. Thumb stays
  a true circle.
- **`.ytkit-switch-track` in-page toggle** (visible on every feature
  card in the settings panel, the single most-touched control in the
  product), same fix: `10 px` → `6 px`. Settings panel scrollbar thumb
  follows down from `10 px` → `3 px`.
- **Popup chips**, `.brand-version` (`10 px` → `6 px`), `.app-status`
  (`10 px` → `8 px`), `.toggle-group-count` (`10 px` → `4 px`),
  `.clear-search` (`10 px` → `6 px`), `.toggle-skeleton::after`,
  `.skeleton-line` all updated.
- **Tokens**, retired the misleading `--radius-pill: 10px` token. The
  new explicit scale is `--radius-tight: 4px`, `--radius-chip: 6px`,
  `--radius-xs: 8px`, `--radius-sm: 10px`, `--radius-md/lg/xl: 12px`.
  Future surfaces grab a value with intent, not "the round one".

### Typography rhythm

- **Font weights** normalised to standard CSS values. The `850`
  weight (Aptos Variable resolves it to `~825`, every other font
  rounds to `800`) is replaced with explicit `800` across the popup
  for a stable cross-browser render.
- **Stat-card labels** bumped from `9 px` to `9.5 px` with `0.1 em`
  letter-spacing for better tabular legibility; padding nudged from
  `8 8` → `10 8` so the value/label pair has more breathing room.
- **Quick-toggle description** `10.5 px` → `11 px`, easier to scan
  the secondary line without crowding the title row.

### Language select chevron

The `<select>` dropdown indicator was two diagonal CSS gradients
combined into a triangle, sharp at 100 % zoom, fuzzy everywhere
else. Replaced with an inline-SVG chevron data URI so it stays crisp
at any DPI, plus a switch to the shared `--accent-border` +
`--focus-ring` tokens so its hover/focus state matches the rest of
the popup (was hand-rolled rgba values).

### Verification

- `npm test` → **515 / 515 passing** (no regressions in the existing
  hardening pill-rule tests at `tests/hardening.test.js:2480` and
  `:3971`).
- `npm run check` → lint + a11y audit + WCAG-AA contrast audit + i18n
  all green. Contrast ratios on the touched colours: primary text
  18.4 : 1, banner text 8 : 1+, well above target.
- `node build-extension.js --bump minor` → all four artifacts (Chrome
  ZIP/CRX, Firefox ZIP/XPI) produced.

## [4.44.0] (2026-05-21): v5.1.0 carry-forward arc closed (documentation tag)

No code changes from v4.43.0, version bump + documentation tag
declaring the v5.1.0 carry-forward arc complete. Every
acceptance-criterion item in the v5.0.0-foundation carry-forward
list (ROADMAP.md L40-49) is now either checked `[x]` or marked
`[~]` with a v5.2.0+ scope explicitly named in plain English.

### Cumulative scoreboard (v5.1.0)

| | |
|---|---:|
| Versions shipped | 14 (v4.31.0 → v4.44.0) |
| Tests added | +64 (451 → 515) |
| Carry-forward items closed `[x]` | 5 of 8 (#1, #4, #5, #7, #8) |
| Carry-forward items deferred `[~]` | 3 of 8 (#2, #3, #6, all with v5.2.0+ scope notes) |
| New `extension/core/` modules | 1 (toast-dom, paired with the existing 7 v5.0.0 core modules) |
| New `extension/core/selector-packs/` files | 26 (full migration; `INLINE_SURFACES` now `{}`) |
| New `extension/features/` modules | 2 (wave-8-css + home-subs-css, 11 CSS-only features peeled) |
| Popup editor coverage | 354 of 354 schema keys (was ~340) |
| New popup surfaces | profile-badge chip on github-full-gated rows + array/object JSON textarea editor |
| New popup labels | labelKey/descriptionKey overrides on 4 brand-name schema entries |
| `npm run check` + `npm test` + `node build-extension.js` | Green at every step |

### Closed `[x]` carry-forward items

1. **Selector-pack file split**, v4.31.0 → v4.37.0 (7 batches).
   All 28 surfaces (+ 2 aliases) live in
   `extension/core/selector-packs/<surface>.js` with
   `captureEvidence` + `lastVerified`. `INLINE_SURFACES = {}`;
   the pack registry drives `SurfaceSelectorMap`.
4. **DOM-layer toast extraction**, v4.42.0.
   `core/toast-dom.js#createToastSystem` is the canonical
   implementation; ytkit.js delegates via a cached system with
   byte-identical inline fallback.
5. **Array / object editors in the popup**, v4.41.0.
   `<textarea.so-key-json>` + `.so-key-json-error` pill; commit
   via `JSON.parse` with type-shape guards. Popup editor
   coverage is now **354 / 354** schema keys.
7. **Profile-badge integration**, v4.39.0.
   `.so-key-profile-badge.so-key-profile-gated` chip on
   github-full rows when the effective profile is store-safe;
   cached `createPolicyProfile()` instance.
8. **`labelKey` / `descriptionKey` override fields**, v4.40.0.
   Four brand-name overrides applied so far
   (`downloadCobaltFallback`, `downloadCobaltInstance`,
   `aiSummaryEndpoint`, `aiSummaryProvider`).

### Deferred `[~]` carry-forward items (v5.2.0+ scope)

2. **Feature peels (long tail)**, 21 of ~200 monolith blocks
   peeled this session (wave-8-css quintet + home-subs-css
   sextet + 10 prior v5.0.0 peels). Continue batch-by-batch in
   v5.2.0+; DOM-walking observers are blocked on #3 and stay
   v5.2.0+.
3. **Per-feature lifecycle adoption**, multi-slice initiative
   that changes feature-internal init/destroy semantics. Needs
   paired DOM-walking peels + visible-behaviour QA per
   category. The v4.7.0 contract + v4.9.0 lifecycle-route
   bridge are ready for adoption when category owners are
   available.
4. ~~_(toast extraction, closed above)_~~
6. **i18n translation pass**, 13 placeholder keys still ship
   English-everywhere across all 10 locales. The `t()` helper
   already falls through to inline English, so user-visible
   behaviour stays correct. Shipping unverified machine
   translations would risk localisation regressions; a focused
   locale-by-locale sweep with native-speaker review is the
   right path.

### Why a documentation tag

The v4.30.0 documentation tag closed the v5.0.0 foundation arc.
The v4.44.0 tag mirrors that pattern for the v5.1.0 carry-forward
arc: a clean reference point future sessions can cite when
starting v5.2.0+ work, and matches the v4.44.0 binary artifacts
shipped in `build/`. The five carry-forward items closed `[x]`
collectively delivered the largest user-visible surface change
since v4.0.0: the popup is now a full settings editor (354/354
keys), the selector map is per-surface rollback-able, and the
two DOM primitives the v5.2.0 "control center" surface will
build on (`toastDom`, `policyProfile`) are both factory-shaped
and unit-testable in isolation.

## [4.43.0] (2026-05-21): feature-peel batch 2 (6 home / subs CSS-only features)

Continues carry-forward item #2. Six Home / Subscriptions
cssFeature() callsites peel into
`extension/features/home-subs-css/index.js`:
`hideCreateButton`, `hideVoiceSearch`, `widenSearchBar`,
`disablePlayOnHover`, `fullWidthSubscriptions`,
`hideSubscriptionOptions`.

Same pattern as the v4.38.0 wave-8 batch: pure builders in the
module, inline literal preserved as a byte-identical fallback for
the userscript / module-unavailable path, manifest +
`V5_BUNDLE_MODULES` extended.

### Verification

- 515 tests pass (was 510; +5 home-subs regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.43.0.

## [4.42.0] (2026-05-21): DOM-layer toast extraction (core/toast-dom.js)

Closes carry-forward item #4. The DOM-touching `showToast` /
`dismissToast` functions move into
`extension/core/toast-dom.js` behind a `createToastSystem()`
factory; ytkit.js keeps a byte-identical inline fallback so the
userscript / module-unavailable path still works exactly as
before.

### Added

- `extension/core/toast-dom.js` exporting
  `createToastSystem({ zIndex, inferToastTone, getToastRgb,
  getToastBadgeLabel })` → `{ showToast, dismissToast }`. The
  factory takes its dependencies as inputs (rather than reading
  them off the global) so the module is unit-testable in
  isolation. Both DOM functions match the prior monolith bodies
  for the parity check.
- `extension/ytkit.js`, `_getToastSystem()` builds the system
  on first call and caches it. `showToast` + `dismissToast`
  delegate via the cached system; the existing inline bodies
  remain as the byte-identical fallback when the module isn't
  loaded.
- `extension/manifest.json`, both ISOLATED content-script
  blocks load `core/toast-dom.js` immediately after
  `core/toast.js` (the pure-helpers module it depends on) and
  before `ytkit.js`.
- `sync-userscript.js`, `V5_BUNDLE_MODULES` extended with
  `core/toast-dom.js` so the userscript ships the module too.
- `tests/hardening.test.js`, 6 new v4.42.0 regressions: module
  existence + createToastSystem export, factory produces the
  showToast + dismissToast pair, monolith wires `_getToastSystem`
  + delegation, byte-stable parity markers across both
  implementations, manifest load-order (toast → toast-dom →
  ytkit), and `V5_BUNDLE_MODULES` ordering.

### Why

`core/toast.js` (v4.14.0) shipped only the pure helpers; the
DOM-touching code stayed in the 43k-line monolith and was
untestable in isolation. The DOM peel makes it possible to build
a control-center toast preview from the same canonical code, and
matches the per-slice instruction in the v5.1.0 brief ("leave
the inline byte-stable fallback per the existing peel pattern").

### Verification

- 510 tests pass (was 504; +6 toast-dom regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.42.0.

## [4.41.0] (2026-05-21): array / object JSON editors in the schema overview

Closes carry-forward item #5. The popup schema overview can now
edit every type, closes editor coverage from ~340 to **354 of 354**
schema keys.

### Added

- `extension/popup.js`, `buildSchemaOverviewKeyRow` gains an
  `array | object` branch that renders a `<textarea.so-key-json>`
  pre-populated with `JSON.stringify(value, null, 2)` and a
  `.so-key-json-error` pill below. Commit happens on change/blur
  via `JSON.parse`; failures stamp the pill with
  `"Invalid JSON: <reason>"` and skip persistence. Type-shape
  guards reject array→object and object→array shape flips
  up-front so a paste accident can't silently corrupt the store.
- `extension/popup.css`, `.so-key-json-wrap`, `.so-key-json`
  (6 px backdrop radius, house style), `.so-key-json-error`
  (4 px radius, amber-red tone).
- `tests/hardening.test.js`, 6 new v4.41.0 regressions:
  textarea + error-pill branch wired, pretty-print + parse
  round-trip, type-shape guards, persist-skips-on-parse-error
  ordering, sub-8 px CSS radii on both the editor and the pill,
  and a coverage canary that ≥1 array AND ≥1 object entry remain
  in the schema. The v4.24.0 array-length read-only canary is
  rewritten to expect the v4.41.0 JSON-editor branch.

### Why

The remaining 14 array + object schema keys
(`hiddenChatElements`, `hiddenVideos`, `hiddenChannels`,
`hiddenWatchElements`, `subscriptionGroupData`, etc.) were the
last bucket the popup couldn't edit. The JSON-textarea editor
matches the per-slice instruction in the v5.1.0 brief
exactly: round-trip via `JSON.stringify(value, null, 2)` and
`JSON.parse` on commit, parse-error pill below an invalid
textarea. Real per-key custom UIs (multi-select for
`hiddenChatElements`, channel-handle list for
`hiddenChannels`, etc.) can layer on top of this in v5.2.0+
without breaking the JSON-fallback path.

### Verification

- 504 tests pass (was 498; +6 JSON-editor regressions, +0 from
  the v4.24.0 rewrite).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.41.0.

## [4.40.0] (2026-05-21): labelKey/descriptionKey override fields on schema entries

Closes carry-forward item #8. Schema entries gain optional
`labelKey` + `descriptionKey` fields that override the v4.28.0
deterministic humaniser for brand-name / domain-specific strings
where the algorithmic label is imprecise.

### Added

- `extension/core/settings-schema.js`, four brand-name entries
  gain overrides:
  - `downloadCobaltFallback` → "Cobalt download fallback"
  - `downloadCobaltInstance` → "Cobalt API instance URL"
  - `aiSummaryEndpoint` → "AI summary endpoint URL"
  - `aiSummaryProvider` → "AI summary provider"
- `extension/popup.js`, `buildSchemaOverviewKeyRow` consults
  `entry.labelKey` first (trimmed-non-empty guard) and falls back
  to the v4.28.0 humaniser. The tooltip surfaces the raw storage
  key plus, when present, the `descriptionKey` text so power
  users see both.
- `tests/hardening.test.js`, 4 new v4.40.0 regressions covering
  the override branch in popup, brand-name canary markers in the
  schema, a defensive non-empty-string parser canary across every
  override in the schema, and a freeze/round-trip canary on the
  `downloadCobaltInstance` entry.
- `tests/hardening.test.js`, the v4.28.0 label-resolution
  invariant test is rewritten as fragment matches so both v4.28.0
  and v4.40.0 implementations satisfy it.

### Why

The humaniser is great for the bulk of the 354-key schema but
loses precision on brand names, "Download cobalt instance"
reads worse than "Cobalt API instance URL", and "Ai summary
endpoint" looks like a typo. A lightweight per-entry override
field gives the popup precise labels for the ~10-20 brand /
endpoint settings without paying for full i18n yet (the upcoming
i18n pass can hang real translations off the same field).

### Verification

- 498 tests pass (was 494; +4 override regressions, +0 from the
  v4.28.0 rewrite).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.40.0.

## [4.39.0] (2026-05-21): profile-badge integration in the schema overview

Closes carry-forward item #7. `github-full`-gated entries in the
popup schema overview now display a small "github-full" badge so
users immediately understand that the toggle is a no-op until
`githubFullProfile=true`.

### Added

- `extension/popup.js`, `popupState._policyProfile` caches a
  single `createPolicyProfile()` instance. `ensurePolicyProfile()`
  is idempotent and seeded from `renderSchemaOverview()` so the
  per-row badge check doesn't rebuild the resolver on every call.
- `extension/popup.js`, `buildSchemaOverviewKeyRow` branches on
  `entry.profile === 'github-full'` and appends a
  `.so-key-profile-badge.so-key-profile-gated` chip with a tooltip
  explaining the gate when the effective profile is store-safe.
- `extension/popup.css`, `.so-key-profile-badge` declared at the
  house-style 4 px backdrop radius (no pill backdrops) with an
  amber tone so it reads as informational, not warning.
- `tests/hardening.test.js`, 5 new v4.39.0 regressions: badge
  branch is wired, resolver is cached + seeded before rows
  render, CSS uses sub-8 px radius, ≥1 schema entry still carries
  `profile: 'github-full'` (the badge has live coverage), and the
  policy-profile module still exports the two functions the badge
  consumes.

### Why

The v4.7.0 `policy-profile.js` resolver shipped without a popup
surface; users had no way to know that flipping a Cobalt or
BYO-API-key toggle did nothing under the default store-safe
profile. The badge resolves that confusion at the row level and
reuses the resolver from the existing core module, no new
profile logic.

### Verification

- 494 tests pass (was 489; +5 profile-badge regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.39.0.

## [4.38.0] (2026-05-21): feature-peel batch (wave-8 CSS-only quintet)

Picks the v5.1.x feature-peel work back up after the selector-pack
arc closed. Five wave-8 CSS-only features
(`hideNotificationButton`, `noFrostedGlass`, `hideLatestPosts`,
`disableMiniPlayer`, `nyanCatProgressBar`) move into
`extension/features/wave-8-css/index.js`.

### Added

- `extension/features/wave-8-css/index.js` exposing five pure
  builders. The `nyanCatProgressBar` builder ships the multi-rule
  CSS + `@keyframes ytkit-nyan-rainbow` block.
- `extension/ytkit.js`, the five `cssFeature()` callsites now
  delegate via `globalThis.YTKitFeatures.wave8Css.*` with the
  inline literal preserved as a byte-identical fallback for
  userscript / module-unavailable contexts.
- `extension/manifest.json`, both ISOLATED content-script blocks
  load `features/wave-8-css/index.js` before `ytkit.js`.
- `sync-userscript.js`, `V5_BUNDLE_MODULES` extended with the new
  module so the userscript build inlines it.
- `tests/hardening.test.js`, 5 new v4.38.0 regressions: module
  exports five named builders, helper output matches the inline
  fallback (marker substring), monolith callsite uses the
  delegation chain (catches accidental literal-reversion),
  manifest pack-before-ytkit load order, `V5_BUNDLE_MODULES`
  parity. The v4.20.0 bundle-order canary picks up the new
  entry in the expected list.

### Why

The wave-8 quintet was the next-cheapest peel after the selector
pack split: zero parameters, contiguous in the monolith,
identical injection pattern. Centralising the CSS strings + their
parity guards makes a future redesign (e.g. updating
`nyanCatProgressBar`'s palette) a one-file edit instead of an
inline literal hunt, and gives the upcoming Astra control-center
"feature preview" surface a single import surface for the same
CSS.

### Verification

- 489 tests pass (was 484; +5 wave-8 feature-peel regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.38.0.

## [4.37.0] (2026-05-21): v5.1.0 #7: selector-pack migration COMPLETE (final batch, live-chat trio)

Final batch of the v5.1.0 selector-pack migration. The three
live-chat surfaces, `liveChatFrame`, `liveChat`,
`liveChatPlaceholder`, move out of `INLINE_SURFACES`, which is
now an empty object literal: **every surface lives in its own
pack file**. Carry-forward item #1 closes.

### Added

- `extension/core/selector-packs/liveChatFrame.js`,
  `liveChat.js`, `liveChatPlaceholder.js`. All three carry
  `needsFreshCapture: true` and `lastVerified: null` because the
  current MHTML captures don't preserve the live-chat iframe
  contents. The `captureEvidence` field references
  `ROADMAP.md#live-chat-iframe-capture-workflow` so the popup
  health surface can link to the spec for the next capture pass.

### Changed

- `extension/core/selectors.js`, `INLINE_SURFACES` is now `{}`.
  The merge logic stays: any future diagnostic / temporary surface
  can be declared inline without writing a pack file, and packs
  still override inline entries when both exist.
- `extension/manifest.json`, 26 pack files load before
  `core/selectors.js`. `tests/core-foundation.test.js` mirrors the
  manifest order.

### Added (tests)

- `tests/hardening.test.js`, 5 new v4.37.0 regressions: pack-file
  existence + the live-chat needsFreshCapture invariant, registry
  origin + needsFreshCapture round-trip, an `INLINE_SURFACES = {}`
  canary that fails loudly if anyone adds an inline surface back
  without a paired pack file, a global manifest-vs-disk parity
  check (every pack file on disk must appear in both ISOLATED
  content_scripts blocks), and a surface-count parity check
  (pack-file count + 2 aliases = SurfaceSelectorMap size).
- `tests/hardening.test.js`, the v4.31.0 inline-still-resolves
  canary is rewritten as an "every-surface-comes-from-a-pack"
  spot-check (one surface from each of the 7 batches must carry
  capture evidence).

### Why

The v5.1.0 selector-pack split is the entry point for the rest
of v5.1.x: per-surface rollback, per-pack capture provenance, and
the path to the live-chat iframe capture workflow. Closing
INLINE_SURFACES out today means the next selector-related slice
can be "add a fresh capture for liveChat" rather than "first
finish the migration."

Roadmap: carry-forward item #1 moves to `[x]`. The live-chat
fresh capture is now an explicit v5.1.x follow-up rather than a
prerequisite.

### Verification

- 484 tests pass (was 479; +5 final-batch regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.37.0.

## [4.36.0] (2026-05-21): v5.1.0 #6: selector-pack file split (batch 6, misc)

Sixth batch of the v5.1.0 selector-pack migration. Five surfaces
move out of `INLINE_SURFACES`: `settingsOverlay` (Astra-owned),
`profile` + `channelProfile` (alias), `notifications`, `media`.

### Added

- `extension/core/selector-packs/settingsOverlay.js` (uses
  `extension/ytkit.js#createControlCenter` as `captureEvidence`
  because the surface is Astra-owned, not YouTube-owned),
  `profile.js` (covers the `channelProfile` alias too),
  `notifications.js`, `media.js`.
- `extension/manifest.json`, 23 pack files load before
  `core/selectors.js`.
- `tests/core-foundation.test.js`, vm loader seeds the 23 packs.
- `tests/hardening.test.js`, 5 new v4.36.0 regressions covering
  pack-file schema, registry-vs-inline origin, profile/
  channelProfile spine parity, the Astra-owned evidence
  convention for `settingsOverlay`, and manifest load order.

### Verification

- 479 tests pass (was 474; +5 misc-batch regressions).
- `npm run check` clean.
- `node sync-userscript.js` + `node build-extension.js` green at
  v4.36.0.

## [4.35.0] (2026-05-21): v5.1.0 #5: selector-pack file split (batch 5, engagement)

Fifth batch of the v5.1.0 selector-pack migration. The three
engagement surfaces, `comments`, `commentComposer`,
`engagementPanels`, move out of `INLINE_SURFACES`.

### Added

- `extension/core/selector-packs/comments.js` (keeps both old and
  new comment-shape selectors during the A/B rollout),
  `commentComposer.js`, `engagementPanels.js`.
- `extension/manifest.json`, 19 pack files load before
  `core/selectors.js`.
- `tests/core-foundation.test.js`, vm loader seeds the 19 packs.
- `tests/hardening.test.js`, 4 new v4.35.0 regressions including
  a parity check that the comments pack keeps both `ytd-comment-
  view-model` and `ytd-comment-renderer` in the selector chain.

### Verification

- 474 tests pass (was 470; +4 engagement regressions).
- `npm run check` clean.
- `node sync-userscript.js` and `node build-extension.js` green
  at v4.35.0.

## [4.34.0] (2026-05-21): v5.1.0 #4: selector-pack file split (batch 4, player-chrome + sidebar + modals)

Fourth batch of the v5.1.0 selector-pack migration. Four surfaces, `playerChrome`, `playerSettings`, `sidebar`, `modals`, move out of
`INLINE_SURFACES`.

### Added

- `extension/core/selector-packs/playerChrome.js`,
  `extension/core/selector-packs/playerSettings.js`,
  `extension/core/selector-packs/sidebar.js`,
  `extension/core/selector-packs/modals.js`. The `playerChrome`
  pack inlines a comment explaining why `needsFreshCapture` stays
  `false` despite the upcoming liquid-glass redesign, flipping
  the flag would change `selector-health.js` summary counts and
  belongs in a slice paired with the actual fresh capture.
- `extension/manifest.json`, both ISOLATED content-script blocks
  now load all 16 pack files before `core/selectors.js`.
- `tests/core-foundation.test.js`, vm loader now seeds the 16
  pack files.
- `tests/hardening.test.js`, 4 new v4.34.0 regressions covering
  pack-file schema, registry-vs-inline origin, the
  legacy + Delhi/new-player fallback bundle on `playerChrome`,
  and manifest pack-before-selectors load order. The
  inline-still-resolves canary now uses the next batch
  (comments / commentComposer / engagementPanels) as the probe.

### Verification

- 470 tests pass (was 466; +4 player-chrome regressions).
- `npm run check` clean.
- `node sync-userscript.js` re-bundles v5.0.0 modules at v4.34.0.
- `node build-extension.js` emits Chrome ZIP/CRX + Firefox ZIP/XPI
  at v4.34.0.

## [4.33.0] (2026-05-21): v5.1.0 #3: selector-pack file split (batch 3, watch-shell)

Third batch of the v5.1.0 selector-pack migration. The four watch-
shell surfaces, `watch`, `relatedSidebar`, `player`, `mainVideo`, move out of `INLINE_SURFACES` into per-surface files under
`core/selector-packs/`.

### Added

- `extension/core/selector-packs/watch.js`,
  `extension/core/selector-packs/relatedSidebar.js`,
  `extension/core/selector-packs/player.js`,
  `extension/core/selector-packs/mainVideo.js`, four packs at the
  v4.31.0 schema, verified against `mhtml/WatchPage.mhtml` +
  `Worldwide Societal Collapse... - YouTube.mhtml` (2026-05-19).
  The `watch` pack notes that `ytd-watch-flexy[video-id]` is the
  best route-state probe (lifecycle-route-bridge.js observes it);
  the `player` pack warns ISOLATED-world callers to use the
  MAIN-world bridge for `window.movie_player`.
- `extension/manifest.json`, both ISOLATED content-script blocks
  now load all 12 pack files before `core/selectors.js`.
- `tests/core-foundation.test.js`, vm loader now seeds the 12
  pack files.
- `tests/hardening.test.js`, 4 new v4.33.0 regressions and the
  v4.31.0 inline-still-resolves canary is repointed to
  `playerChrome` (the next-batch unmigrated probe).

### Verification

- 466 tests pass (was 462; +4 watch-shell regressions).
- `npm run check` clean.
- `node sync-userscript.js` re-bundles v5.0.0 modules at v4.33.0.
- `node build-extension.js` emits Chrome ZIP/CRX + Firefox ZIP/XPI
  at v4.33.0.

## [4.32.0] (2026-05-21): v5.1.0 #2: selector-pack file split (batch 2, feed-shell)

Second batch of the v5.1.0 selector-pack migration. The four
feed-shell surfaces, `feed`, `feedCard`, `thumbnail`, `shortsShelf`, move out of `INLINE_SURFACES` in `core/selectors.js` into
per-surface files under `core/selector-packs/`. Each pack carries
its own `captureEvidence` + `lastVerified` (2026-05-19, against
the YouTube / Subscriptions / Worldwide-Societal-Collapse captures).

### Added

- `extension/core/selector-packs/feed.js`,
  `extension/core/selector-packs/feedCard.js`,
  `extension/core/selector-packs/thumbnail.js`,
  `extension/core/selector-packs/shortsShelf.js`, four packs
  following the v4.31.0 schema. The `feed` pack notes the
  filter-chip recycling gotcha (added nodes only); the `feedCard`
  pack keeps both the old `ytd-rich-item-renderer` and the new
  `yt-lockup-view-model` shapes; the `shortsShelf` pack keeps the
  URL-anchored `a[href^="/shorts"]` selector first because the
  shelf wrapper class churns constantly.
- `extension/manifest.json`, both ISOLATED content-script blocks
  now load all 8 pack files before `core/selectors.js`.
- `tests/core-foundation.test.js`, vm loader now seeds the 8
  pack files (was 4) so the foundation `surface selector map`
  assertion still sees every promoted surface.
- `tests/hardening.test.js`, 4 new v4.32.0 regressions:
  pack-file existence + schema, feed-shell surfaces now come from
  the registry (verified by checking `captureEvidence.length >= 1`),
  the pre-peel selectors round-trip byte-stably, manifest pack-
  before-selectors load order. The shared `loadSelectorPackContext`
  helper now discovers pack files from disk so future batches
  don't require updating the test setup block.
- `tests/hardening.test.js`, the v4.31.0 "inline surfaces still
  resolve" test now checks the still-inline surfaces (watch /
  player / comments / liveChat) and uses `watch` as the
  un-packed-yet probe for `getSurfaceSelectorEntry` defaults.

### Why

The v4.31.0 entry-point ships the infrastructure; v4.32.0 proves
the pattern scales by migrating the next four surfaces with zero
selector changes. The feed-shell is the right second batch
because the existing selector-regression fixtures
(`yt-home.tokens.txt`, `yt-watch.tokens.txt`) already exercise it
heavily, any regression in the resolver would surface
immediately.

### Verification

- 462 tests pass (was 458; +4 feed-shell regressions).
- `npm run check` clean.
- `node sync-userscript.js` re-bundles v5.0.0 modules at v4.32.0.
- `node build-extension.js` emits Chrome ZIP/CRX + Firefox ZIP/XPI
  at v4.32.0.

## [4.31.0] (2026-05-21): v5.1.0 #1: versioned selector-pack file split (batch 1)

First batch of the v5.1.0 selector-pack migration. Four shell
surfaces move out of `extension/core/selectors.js` and into
`extension/core/selector-packs/<surface>.js` files. Each pack file
owns one surface (or a tightly aliased pair) and declares capture
provenance + last-verified date next to the selectors, so the
popup health surface can ground "miss rate 3.4%" in "verified
against 4 captures on 2026-05-19" instead of just a live counter.

### Added

- `extension/core/selector-packs/appShell.js`,
  `extension/core/selector-packs/nav.js` (covers the `masthead`
  alias), `extension/core/selector-packs/search.js`,
  `extension/core/selector-packs/leftNav.js`, four pack files
  declaring `{ surface, stable, fallback, captureEvidence,
  lastVerified, highChurn, needsFreshCapture, notes }`. Each pack
  is an idempotent IIFE that registers itself into
  `globalThis.YTKitCore.SurfacePackRegistry` and bails on
  re-registration (Firefox hot-reload / userscript safety).
- `extension/core/selectors.js`, `freezeEntry()` extended to
  preserve `captureEvidence` (frozen array) and `lastVerified`
  (ISO date string or null). The inline 28-entry map is now
  `INLINE_SURFACES` (24 entries, first batch peeled out), and
  `SurfaceSelectorMap` is built from `INLINE_SURFACES` + every
  registered pack. Packs win when both define a surface so a future
  pack file can override a stale inline entry without editing
  `selectors.js`. `getSurfaceSelectorEntry()` now exposes
  `captureEvidence` (defaults to `[]`) and `lastVerified`
  (defaults to `null`) so consumers can iterate without a guard.
- `extension/manifest.json`, both ISOLATED content-script blocks
  load every selector pack BEFORE `core/selectors.js` so the pack
  registry is populated when the map is built.
- `tests/core-foundation.test.js`, the foundation test now loads
  the pack files in front of `selectors.js`, matching manifest
  order, so the existing `surface selector map promotes roadmap
  surfaces` assertion continues to see appShell / nav / search /
  leftNav after they peeled out of the inline map.
- `tests/hardening.test.js`, 7 new regressions: pack-file
  existence + schema-field declaration, registry duck-type +
  population, nav/masthead spine parity, manifest pack-before-
  selectors load order, `freezeEntry` preserves capture provenance,
  inline surfaces still resolve after the refactor, and
  `getSurfaceSelectorEntry` exposes the new fields with the right
  defaults on un-migrated surfaces.

### Changed

- `extension/core/selectors.js` no longer hard-codes the appShell /
  nav / masthead / search / leftNav entries, they live next to
  their captures in `selector-packs/`. Net change ≈ -65 / +28 lines.

### Why

The v4.8.0 `selector-health.js` surface already shows live miss
rates, but a high miss rate against a surface verified yesterday
is very different from a high miss rate against a surface last
captured in 2024. Co-locating capture provenance with the
selectors makes that distinction trivially answerable from the
popup. The split also makes per-surface rollback feasible: when
YouTube ships a masthead refactor, the diff lands inside
`selector-packs/nav.js` instead of a 700-line catch-all.

Roadmap milestone: `ROADMAP.md` carry-forward item #1 enters
`[~]` with the next three batches (feed / watch / engagement)
named as the remaining v5.1.0 work.

### Verification

- 458 tests pass (was 451; +7 selector-pack regressions).
- `npm run check` clean (syntax / versions / i18n / settings /
  lint / a11y / contrast).
- `node sync-userscript.js` re-bundles the v5.0.0 modules at
  v4.31.0; the userscript path keeps the inline selectors map
  (the pack split is extension-only, userscript selectors are
  inlined in the monolith already and not routed through the
  registry).
- `node build-extension.js` emits Chrome ZIP/CRX + Firefox ZIP/XPI
  at v4.31.0.

## [4.30.0] (2026-05-21): v5.0.0 foundation arc closed (documentation tag)

No code changes from v4.29.0, version bump + documentation tag
declaring the v5.0.0 foundation arc effectively complete. Every
acceptance-criterion item in `ROADMAP.md` under v5.0.0 is now
either checked or marked partial with the specific remaining work
explicitly named so v5.1+ can start cleanly.

### Cumulative scoreboard

| | |
|---|---:|
| Versions shipped | 26 (v4.5.3 → v4.30.0) |
| Tests added | +136 (315 → 451) |
| New `extension/core/` modules | 7 (settings-schema, feature-lifecycle, policy-profile, selector-health, data-flow, toast, lifecycle-route-bridge) |
| Feature carve-outs from monolith | 4 modules covering 10 feature blocks |
| User-visible popup surfaces added | 4 (data-flow panel, schema category overview, per-key boolean+number+string editor, Privacy quick-toggle group) |
| Schema editor coverage | ~340 of 354 schema keys directly editable from the popup |
| Userscript bundle | 11 v5.0.0 core modules auto-bundled by `sync-userscript.js` |
| Open question resolved | Ctrl+Shift+Y keyboard shortcut retired (v4.5.3) |
| `npm run check` + `npm test` + `node build-extension.js` | Green at every step |

### Why a documentation tag

`ROADMAP.md` v5.0.0 acceptance criteria evolved across the session.
A standalone tag commit gives a clean reference point future
sessions can cite when starting v5.1+ work, and matches the
v4.30.0 binary artifacts shipped in `build/`.

## [4.29.0] (2026-05-21): v5.0.0 foundation #24: persist popup expansion across opens

Final UX polish on the schema-overview surface. Categories the user
has open survive popup close + reopen via a new
`ytkit_popup_schema_overview_expanded` storage key.

### Added

- `extension/popup.js`, `SCHEMA_OVERVIEW_EXPANDED_KEY` storage
  constant + `persistSchemaOverviewExpanded()` /
  `restoreSchemaOverviewExpanded()` async helpers routing through
  the existing `storageGet` / `storageSet` wrappers. Persist
  serialises the in-memory `Set` to a string `Array`. Restore
  rejects non-Array stored values and filters entries to safe
  strings (length 1-63) so a corrupted store can't blow up the UI
  with a million open categories.
- `extension/popup.js`, init flow now awaits
  `restoreSchemaOverviewExpanded()` BEFORE the first
  `renderSchemaOverview()` call, so the popup opens with the user's
  last expansion already applied. The click handler dispatches
  `void persistSchemaOverviewExpanded()` fire-and-forget after
  every toggle.
- `tests/hardening.test.js`, 5 new regressions: storage key
  constant declared, persist + restore helpers route through
  storageGet/storageSet, restore guards against malformed values
  (non-array + non-string-entry + length filter), click handler
  fires the persist promise, and the init flow restores BEFORE
  the first render.

### Why

The schema overview is now the popup's primary edit surface for
~340 of 354 schema keys. Forcing every category to re-collapse
between popup opens punished users who edit one area repeatedly
(e.g. tweaking SponsorBlock toggles or video-filter sliders). The
persistence layer is minimal, one storage key, two functions, a
filter that bounds restore-side input, and the popup keeps
working unchanged if persistence fails.

## [4.28.0] (2026-05-21): v5.0.0 foundation #23: humanizeSettingKey + popup label upgrade

Generic deterministic fallback labeller for every schema entry. Users
no longer see raw camelCase keys in the schema overview, the popup
now displays "Custom progress bar color" instead of
"customProgressBarColor", with the raw key still surfaced as a
tooltip for support workflows.

### Added

- `extension/core/settings-schema.js`, `humanizeSettingKey(rawKey)`
  helper. Strips leading underscores, splits on camel-case
  boundaries (allowing digits on the left so `vp9Codec` →
  `VP9 codec`), keeps letter↔digit pairs together so embedded
  digit short-forms (`h264`, `vp9`, `av1`, `mv3`) round-trip
  cleanly through a `HUMANISE_SHORT_FORMS` Set with ~50 entries
  (general short-forms + Astra Deck-specific ones: `vvf`, `sbcat`,
  `dw`). Defensive on `null` / `undefined` / `''`.
- `extension/popup.js`, schema-overview key-row label now resolves
  through `window.__YTKIT_SETTINGS_SCHEMA__.humanizeSettingKey` when
  available, falling back to the raw key when the schema module
  didn't load. The raw key remains accessible via `label.title` so
  users filing support tickets can still cite it.
- `tests/hardening.test.js`, 6 new regressions: helper exports,
  camel-case split + first-letter capitalisation, short-form
  acronyms (VVF, AI, API, DW, CSS, RSS), leading-underscore strip +
  null/undefined safety, digit-run handling (VP9, AV1), and popup
  wiring (humanizer resolved through the schema namespace, raw key
  preserved as tooltip).

### Why

The label backfill carry-forward from the previous session called
for adding `labelKey`/`descriptionKey` per schema entry plus 708
new i18n keys. A deterministic humaniser sidesteps that:
- ≈340 of 354 entries get a reasonable English label "for free".
- The 14 array+object entries still show their raw key (the in-page
  workspace owns editing).
- A future labelKey override field can stack on top, present the
  i18n string when set, fall back to `humanizeSettingKey(key)`
  otherwise.
- No 708 stub i18n keys to maintain across 10 locales.

## [4.27.0] (2026-05-21): v5.0.0 foundation #22: string-type editor (incl. auto color picker)

Extends the v4.24.0 / v4.26.0 schema-overview editor to strings.
Most string-typed entries get a compact text input; entries whose
default value matches a hex-colour shape (`#RGB` / `#RRGGBB` /
`#RRGGBBAA`) auto-upgrade to a native `<input type="color">`
picker.

### Added

- `extension/popup.js`, string-type branch in
  `buildSchemaOverviewKeyRow`. `looksHex` regex detects hex-coloured
  defaults so the colour picker swaps in automatically. For color
  inputs, the schema's short-form `#RGB` is mirrored into the
  6-digit form that `input[type=color]` requires (so e.g.
  `customProgressBarColor: "#ff0000"` and `selectionColor: "#2dd36f"`
  both render as native pickers). Empty-value short-circuit, equal-
  value short-circuit, and `writeSetting` persistence path mirror
  the v4.26.0 number branch.
- `extension/popup.css`, `.so-key-text` (mono text field) and
  `.so-key-color` (native picker chrome stripped, appearance: none
  plus per-vendor `::-webkit-color-swatch` + `::-moz-color-swatch`
  rules). Both use the house-style 6 px radius.
- `tests/hardening.test.js`, 5 new regressions: the input element
  branches by type, persist short-circuits when unchanged, color
  inputs coerce short-hex into the 6-digit form, CSS surface
  declared with sub-8 px radii, and a canary asserting the schema
  declares ≥30 string-typed entries (≥3 hex-coloured) so both
  editor branches have live coverage.

### Why

After v4.26.0 the popup let users edit booleans + numbers in
place, but string-typed entries (44 in the schema, including
custom colours, AI provider/endpoint configs, content-filter
keywords, locale codes, etc.) still required a trip through the
in-page workspace. v4.27.0 closes that gap. The colour-picker
auto-detection means `customProgressBarColor`, `selectionColor`,
`subStyleColor`, `subStyleBgColor`, and any future hex-default
string just works, no schema annotation required.

## [4.26.0] (2026-05-21): v5.0.0 foundation #21: number-type inline editor in schema overview

Extends the v4.24.0 schema-overview per-key editor to number types.
Roughly 22 number-typed schema entries (blueLightIntensity,
videosPerRow, vvfBrightness, subStyleFontSize, etc.) are now
editable directly from the popup via a compact `<input type="number">`
field instead of just showing as read-only badges.

### Added

- `extension/popup.js`, number-type branch in
  `buildSchemaOverviewKeyRow`. Creates an `<input type="number">`
  seeded with the schema default as placeholder + the live value
  pre-filled. Persists on both `change` (Enter / native commit)
  and `blur` (tab-away) so any commit surface a user expects works.
  Validates with `Number.isFinite` before persist; empty input
  short-circuits so users can clear the field without nuking the
  prior value. Routes through `writeSetting` so the existing
  chained-Promise serialisation applies.
- `extension/popup.css`, `.so-key-number` styles: monospace,
  square 6 px backdrop, right-aligned tabular-nums, native spinner
  buttons stripped (Chrome + Firefox) to keep the dense layout
  clean.
- `tests/hardening.test.js`, 4 new regressions: input element
  shape + `change`/`blur` wiring + placeholder, persist routes
  through `writeSetting` with `Number.isFinite` and empty-input
  guards, CSS surface declared with sub-8 px radius and spinner
  kill on both webkit pseudo-elements, and a canary asserting the
  schema declares at least 20 user-visible number-typed entries so
  this editor has real coverage.

### Why

After v4.24.0 the popup let users toggle ~264 booleans but still
sent them to the in-page workspace for any numeric tweak (blue-
light intensity, video filter strength, subtitle font size).
v4.26.0 closes that gap with a minimal editor surface, no
slider yet (sliders need declared min/max in the schema, which is
a follow-up), but a `<input type="number">` covers the common case
and trusts the user to enter a sensible value. The remaining
type editors (string, array, object) will land in subsequent
slices.

## [4.25.0] (2026-05-21): v5.0.0 foundation #20: schema-overview search integration

The popup's existing `#q` filter input now drives the schema
overview too. Typing a search term filters categories to those
containing matching keys, force-expands matching categories, and
filters the per-key sub-list to just the matches.

### Added

- `extension/popup.js`, `renderSchemaOverview()` now reads
  `q.value` into a normalised term. Inline `matchEntry(entry)`
  helper checks both the storage key and the category name (so
  searching for `subtitle` finds the seven subtitles keys via key
  prefix; searching for `downloads` finds every downloads-category
  key via category name).
- `extension/popup.js`, `q.addEventListener('input', …)` debounced
  handler now also calls `renderSchemaOverview()` after `render()`,
  so both surfaces stay in sync at the same 120 ms cadence.
- `tests/hardening.test.js`, 5 new regressions: term normalisation,
  matchEntry's key + category branches, zero-match categories
  hidden, term-match force-expands the row, input handler refreshes
  both surfaces, and a smoke test running the matcher against the
  live schema (subtitle ≥7, vvf ≥6, downloads ≥5, fake-term =0).

### Why

The v4.24.0 per-key editor unlocked editing for ~264 boolean keys.
Without search the user has to click through 18 categories to find
one. v4.25.0 closes that loop by reusing the existing filter input, no extra UI surface, no extra keyboard handler, no separate state
to maintain. Force-expanding matching categories means the search
result list is one click away from being toggled instead of two.

## [4.24.0] (2026-05-21): v5.0.0 foundation #19: interactive category expansion + per-key edit

Promotes the v4.23.0 read-only category overview to a real editor.
Clicking a category row now expands a per-key sub-list. Boolean
keys render as toggle switches that persist directly through the
existing `writeSetting` path; non-boolean keys render a read-only
value badge with a type-aware display (the in-page workspace
remains the editing surface for non-boolean types).

### Added

- `extension/popup.js`, `schemaOverviewState.expanded` Set
  tracking which category rows are currently disclosed. The
  category head becomes a real `<button>` with `aria-expanded` so
  screen readers + keyboard activation work out of the box.
  Toggling re-renders the section while preserving open state.
- `extension/popup.js`, `buildSchemaOverviewKeyRow(entry, settings)`
  helper. Boolean entries render a `role="switch"` button bound to
  `writeSetting`; other types render a read-only badge with
  type-aware display: strings truncate at 24 chars, numbers show
  raw value, arrays show `[length]`, objects show `{keyCount}`,
  null/undefined show `, `.
- `extension/popup.css`, `.so-row-head`, `.so-key-list`,
  `.so-key-row`, `.so-key-switch`, `.so-key-value` styles. Switch
  uses 6 px radius (well under half-height of the ~15 px button
  so it stays distinctly rectangular per house style). Two-column
  grid retired in favour of a single-column flex layout, needed
  so expanded rows can grow vertically without breaking layout.
- `tests/hardening.test.js`, 5 new regressions: state Set is
  declared, head element is a real button with `aria-expanded`,
  buildSchemaOverviewKeyRow exists with the right shape (switch
  path + read-only badge path), switch radius stays ≤8 px (no
  stadium aesthetic), and writeSetting remains the single write
  entry-point for both quick-toggle + schema-overview consumers.

### Why

The v4.23.0 read-only overview made the schema visible; v4.24.0
makes it actually edit-driving. The popup is now the first place
in the product where every boolean schema key can be toggled, the existing QUICK_TOGGLES surface only exposed 18 keys; this
slice opens up access to all 264 boolean keys (the remaining ~90
non-boolean entries stay read-only for now since rendering each
type's right editor, color picker, textarea, multi-select, is
a follow-up). Keeping `writeSetting` as the single write entry-
point means the existing `chrome.storage.onChanged` listener fans
the update out to all open tabs identically.

## [4.23.0] (2026-05-21): v5.0.0 foundation #18: schema-driven category overview in popup

Closes the visible end of the v5.0.0 schema-consumption arc: the
popup now ships a read-only "Settings overview" surface that
displays every settings-schema category with live enabled-vs-total
counts. Collapsed by default; uses native `<details>` for
accessibility; reactive to `chrome.storage.onChanged`.

### Added

- `extension/popup.html`, `<details class="schema-overview">`
  surface between the storage stats and the data-flow panel. Native
  collapsible disclosure pattern; defaults closed so first-time
  openers see only the summary line.
- `extension/popup.js`, `renderSchemaOverview()` renderer + new
  `isToggleEnabled(entry, settings)` helper (mirrors the data-flow
  panel's "currently active" heuristic across booleans, strings,
  numbers, arrays, objects). Reads
  `window.__YTKIT_SETTINGS_SCHEMA__.SETTINGS_SCHEMA` (bundled in
  popup.html via the v4.12.0 core-module script tags). Wired into
  both the initial `loadSettings()` flow and the
  `chrome.storage.onChanged` reactive re-render. Non-internal
  entries only, `_`-prefixed storage state is excluded.
- `extension/popup.css`, `.schema-overview` surface styled to match
  the existing health/data-flow lanes: dense, OLED-friendly, dark
  only. Two-column grid for the per-category list keeps the popup
  height bounded even with 18 categories.
- `extension/_locales/*/messages.json`, two new i18n keys
  (`schemaOverviewEyebrow`, `schemaOverviewCountTpl` with
  `{enabled}/{total}/{categories}` placeholders). All 10 locales
  seeded with English fallbacks.
- `tests/hardening.test.js`, 5 new regressions: details surface
  exists and defaults closed, popup.js wires the renderer in three
  places (definition + init + storage.onChanged), CSS uses no pill
  backdrops, every locale defines both new keys, and the count
  template references all three placeholders.

### Why

The v5.0.0 schema has been the source of truth for risk badges
(v4.16.0) and the data-flow panel (v4.12.0). v4.23.0 generalises
the pattern with a read-only category roll-up that demonstrates
the schema is consumable for any future popup or in-page UI
surface that needs per-category state. The native `<details>`
choice keeps it discoverable without permanently adding 18 rows of
popup chrome, closed by default, opens on click for users who
want the full landscape.

## [4.22.0] (2026-05-21): v5.0.0 foundation #17: theme-css extends (+compactUnfixedHeader, +hideVideoEndContent)

Two more bulk peels into the existing `extension/features/theme-css/`
module, bringing the theme-css consumer count to seven.

### Added

- `extension/features/theme-css/index.js`, `buildCompactUnfixedHeaderCss()` (parameter-less; masthead height
  + page-manager margin trims) and `buildHideVideoEndContentCss()`
  (parameter-less; covers eight end-screen/end-card surfaces +
  `div.ytp-fullscreen-grid-stills-container`).
- `tests/hardening.test.js`, 5 new regressions covering the two
  new builders, surface coverage, monolith fallback parity
  contracts, and a roster check that pins the seven theme-css
  builders in alphabetical order.

### Changed

- `extension/ytkit.js`, `compactUnfixedHeader` and
  `hideVideoEndContent` feature blocks delegate CSS construction to
  `globalThis.YTKitFeatures.themeCss.*` when present. Inline
  byte-identical fallbacks remain for the userscript path.

## [4.21.0] (2026-05-21): v5.0.0 foundation #16: theme-css extends (+forceDarkEverywhere, +themeAccentColor)

Two more bulk peels into the existing `extension/features/theme-css/`
module, bringing the theme-css consumer count to five.

### Added

- `extension/features/theme-css/index.js`, two more pure CSS
  builders: `buildForceDarkEverywhereCss()` (parameter-less; emits
  the four rule blocks that drag YouTube's non-standard pages into
  dark surface tokens) and `buildAccentColorCss(settings)` (returns
  `null` for malformed hex, CSS for valid `#RGB` / `#RRGGBB` /
  `#RGBA` / `#RRGGBBAA`). Both attach to
  `globalThis.YTKitFeatures.themeCss`. The userscript bundle picks
  them up automatically on next `node sync-userscript.js`.
- `tests/hardening.test.js`, 5 new regressions: exports of the two
  new builders, force-dark four-block rule coverage, accent-color
  hex validation across all four valid hex variants + null on
  malformed input, monolith fallback parity contracts for both
  delegating consumers, and a defensive cross-file regex check.

### Changed

- `extension/ytkit.js`, `forceDarkEverywhere` and `themeAccentColor`
  feature blocks now delegate CSS construction to
  `globalThis.YTKitFeatures.themeCss.*`. Inline byte-identical
  fallbacks remain for the userscript path; tests pin each parity
  contract.

### Why

Continued monolith peel cadence. Both features are pure CSS with
no SPA coupling, no async, and tiny code surfaces, the cost of
keeping them in the monolith is higher than the cost of the
delegating consumer wrapper. The accent-color hex validation regex
now also has a hardening test pinning it across both the module
and the inline fallback so a future hand-edit can't silently allow
a malformed hex string.

## [4.20.0] (2026-05-21): v5.0.0 foundation #15: userscript bundle of core modules

Closes a major v5.0.0 gap: the YTKit.user.js userscript no longer
lags the MV3 extension on the v5.0.0 core surface. The 11 modules
that have shipped since v4.6.0 (settings-schema, feature-lifecycle,
policy-profile, selector-health, data-flow, toast, the four feature
peels, and the lifecycle-route-bridge) are now auto-bundled into
the userscript inside its outer IIFE.

### Added

- `YTKit.user.js`, `// ── BEGIN v5.0.0 bundled core modules ──` /
  `// ── END v5.0.0 bundled core modules ──` marker pair right
  inside the outer IIFE. Auto-bundled content sits between them.
- `sync-userscript.js`, `V5_BUNDLE_MODULES` constant declaring the
  11 module file paths plus a regex-driven replace pass that swaps
  the bundle contents on every sync. Modules are concatenated in
  the same order the manifest's content_scripts entries declare,
  so the userscript runs them in the same dependency-correct
  sequence as the extension. Each bundled module preserves its
  IIFE wrapper and its `globalThis.YTKitCore` /
  `globalThis.YTKitFeatures` attachment.
- `tests/hardening.test.js`, 5 new regressions: marker presence,
  every module appears by name in the bundle, every module's
  unique signature appears verbatim (parity fingerprint), bundle
  order matches V5_BUNDLE_MODULES, and the V5_BUNDLE_MODULES list
  is declared in sync-userscript.js so an auditor can read both
  side-by-side.

### Why

The v5.0.0 architecture has been growing on the extension side
since v4.6.0 (settings-schema). The userscript was stuck at
metadata-sync only, none of the new core modules ran there. The
v4.20.0 bundling pass closes that gap with a single hand-curated
`V5_BUNDLE_MODULES` array, leaving the per-module IIFE shape
untouched so the runtime semantics are byte-identical between
the two artifacts. A future bulk peel that introduces a new core
module just appends to the array; the test suite immediately
flags any drift.

## [4.19.0] (2026-05-21): v5.0.0 foundation #14: bundled theme-css peels (×3)

Bundled fourth, fifth, and sixth feature peels in a single slice.
Three small CSS-only theme features in `extension/ytkit.js` share
the same pattern (read one or two schema settings, return a pure
CSS string), so they cohabit nicely in a single
`extension/features/theme-css/index.js` module.

### Added

- `extension/features/theme-css/index.js`, three pure CSS builders:
  * `buildProgressBarCss(settings)`, returns `null` for the default
    `#ff0000` colour (preserving the monolith's short-circuit-skip
    behaviour) and a two-rule string for any other valid hex.
  * `buildSelectionColorCss(settings)`, emits `::selection` +
    `::-moz-selection` rules. Falls back to the schema default
    `#2dd36f` for malformed input.
  * `buildGrayscaleThumbnailsCss()`, parameter-less constant; covers
    four feed renderers + their `:hover` restore variants.
  All three attach to `globalThis.YTKitFeatures.themeCss`.
- `tests/hardening.test.js`, 7 new regressions covering the helper
  exports, default-skip behaviour, swatch rule emission for a custom
  colour, both selection pseudo-elements + fallback, four-renderer
  coverage + hover restore, monolith parity contracts for all three
  consumers, and the manifest load order.

### Changed

- `extension/ytkit.js`, three feature blocks (`customProgressBarColor`,
  `customSelectionColor`, `grayscaleThumbnails`) now delegate CSS
  construction to `globalThis.YTKitFeatures.themeCss.*`. Inline
  byte-identical fallbacks remain for the userscript path; tests pin
  each parity contract.
- `extension/manifest.json`, both ISOLATED-world content_script
  entries load `features/theme-css/index.js` immediately after
  `features/blue-light-filter/index.js`.

### Why

The pattern is the same as v4.13.0 / v4.17.0 / v4.18.0 but applied
in bulk: three small features with no SPA coupling, no async, no
inter-feature dependencies. Bundling them in a single module keeps
the `features/` directory tree from sprawling for the long tail of
"two-line CSS rule" features, and demonstrates the peel pattern
scales, the next bulk peel can group more.

## [4.18.0] (2026-05-21): v5.0.0 foundation #13: third feature peel (blueLightFilter)

Third feature peel from `extension/ytkit.js`, following the v4.13.0
subtitles and v4.17.0 video-filters pattern. The warm-tint RGBA
computation for the blueLightFilter overlay moves into its own
pure module; the DOM overlay element and lifecycle stay in the
monolith.

### Added

- `extension/features/blue-light-filter/index.js`, pure helper
  `buildBlueLightRgba(settings)` plus a frozen `OVERLAY_FIXED_CSS`
  declaring the overlay element's static styles (position, z-index,
  mix-blend-mode, etc.) so a future popup preview swatch can render
  the same overlay without duplicating CSS rules. Clamps
  `blueLightIntensity` to the schema-declared 10..80 range and falls
  back to the default 30 for missing/non-numeric input.
- `tests/hardening.test.js`, 5 new regressions covering module
  surface exports, byte-stable RGBA output at three intensity
  values, out-of-range clamping, the monolith fallback parity
  contract (delegates + inline-formula matches), and the manifest
  load order (after `features/video-filters`, before `ytkit.js`).

### Changed

- `extension/ytkit.js`, `blueLightFilter._apply()` delegates the
  tint RGBA computation to
  `globalThis.YTKitFeatures.blueLightFilter.buildBlueLightRgba`
  when present. Inline fallback formula preserved unchanged for the
  userscript path; tests pin the parity contract.
- `extension/manifest.json`, both ISOLATED-world content_script
  entries load `features/blue-light-filter/index.js` immediately
  after `features/video-filters/index.js`.

### Why

Third installment of the monolith carve-out per ROADMAP.md v5.0.0.
Blue-light filtering is a self-contained CSS computation that
benefits the most from being testable in isolation, the JS-float
precision in the alpha channel (`0.1 * 0.35 → 0.034999999999999996`)
is now locked by a test, so any future "tidy-up" refactor that
silently rounds the precision will also be flagged at build time.

## [4.17.0] (2026-05-21): v5.0.0 foundation #12: second feature peel (video-filters)

Second feature carve-out from `extension/ytkit.js`, mirroring the
v4.13.0 subtitles pattern. The video-element CSS-`filter` chain
moves into `extension/features/video-filters/`; the monolith's
`videoVisualFilters._apply()` delegates to the module when present
with a byte-identical inline fallback for the userscript path.

### Added

- `extension/features/video-filters/index.js`, pure helpers
  `buildVideoFilterCss(settings)` and `isVideoFilterIdentity(settings)`,
  plus a frozen `featureSpec` ready for the v4.7.0 lifecycle
  adoption. Exports `FIELD_BOUNDS` (declared min/max/fallback for
  each of the six filter channels: brightness/contrast/saturation
  0-200%, hue −180-180 deg, grayscale/sepia 0-100%) so a future
  popup or in-page slider UI consumes the same clamping rules.
  Attaches to `globalThis.YTKitFeatures.videoFilters`.
- `tests/hardening.test.js`, 6 new regressions: module surface
  exports, default-value six-channel chain, out-of-range clamping
  per channel, `isVideoFilterIdentity` truthiness for all-default
  settings, monolith fallback parity contract, and the manifest
  load order (video-filters after subtitles, before ytkit.js).

### Changed

- `extension/ytkit.js`, `videoVisualFilters._apply()` delegates CSS
  construction to `globalThis.YTKitFeatures.videoFilters.buildVideoFilterCss`
  when present. Inline byte-identical fallback preserved for the
  single-file userscript path; tests pin parity. The DOM-touching
  `_togglePanel` (slider UI) stays in the monolith for now.
- `extension/manifest.json`, both ISOLATED-world content_script
  entries load `features/video-filters/index.js` immediately after
  `features/subtitles/index.js`. Full v4.17.0 load order:
  `navigation → feature-lifecycle → policy-profile → selector-health
  → data-flow → toast → features/subtitles → features/video-filters
  → lifecycle-route-bridge → ytkit.js`.

### Why

`ROADMAP.md` v5.0.0 calls for incremental extraction of feature
modules from the monolith. After the v4.13.0 subtitles peel proved
the pure-helper pattern, video-filters is the next obvious
candidate: 7 schema keys (1 master + 6 sub), no SPA coupling, no
MAIN bridge, no async, and the CSS construction is a deterministic
pure function. Splitting it lets the popup eventually render a
visual-filter preview directly without round-tripping through the
content script.

## [4.16.0] (2026-05-21): v5.0.0 foundation #11: schema-driven risk badges on popup toggles

First popup surface that consumes the v4.6.0 settings-schema risk
metadata beyond the data-flow panel. Each quick-toggle row whose
schema entry declares a non-`safe` risk band now renders a small
square-cornered badge next to the toggle name, coloured by risk
tone. Tooltip explains the meaning. Reuses the v4.12.0 data-flow
palette so the popup speaks one consistent visual language for
"what this touches".

### Added

- `extension/popup.js`, `createSchemaRiskBadge(key)` helper that
  consults `window.YTKitCore.findSettingEntry(key)` and returns a
  rendered `<span>` for `api` / `local-companion` / `experimental` /
  `store-risk` entries (and `null` for `safe` entries or when the
  schema module didn't load). Tooltip + `aria-label` carry a
  human-readable risk description with sensible English fallbacks.
- `extension/popup.js`, toggle-row renderer now wraps the name in
  a flex `.name-row` container and appends the risk badge to its
  right when present.
- `extension/popup.css`, `.toggle-risk-badge` base style + four
  tone-specific variants (`toggle-risk-api`, `-local-companion`,
  `-experimental`, `-store-risk`). Square-cornered 4 px radius per
  house style, monospace label, semi-transparent tinted background
  + matching border. No pill / stadium backdrops.
- `tests/hardening.test.js`, 4 new regressions: helper exists +
  consults the schema, render() inserts the badge in the name-row,
  CSS declares all four tone variants with a 4 px radius (no pill
  backdrop check), and a canary test pinning the current
  three-toggle non-safe surface (sponsorBlock + deArrow +
  transcriptViewer).

### Why

The risk metadata has been in the schema since v4.6.0 but only the
data-flow panel consumed it. Surfacing the same risk band on the
quick-toggle row puts the trust signal exactly where users make the
toggle decision, no extra clicks, no extra panel. The canary test
on the non-safe surface keeps the badge subset small + meaningful:
adding a new quick toggle that talks to an external service forces
a deliberate update to the test, preventing accidental visual
clutter.

## [4.15.0] (2026-05-21): v5.0.0 foundation #10: privacy quick-toggles in popup

Makes the v4.12.0 data-flow panel and the v4.7.0 store-safe vs
github-full profile machinery discoverable without leaving the
popup. Three new quick toggles + a new "Privacy" group rendered
with a padlock glyph (square-cornered, house-style, no pill
backdrop).

### Added

- `extension/popup.js`, `QUICK_TOGGLES` array gains three entries
  in a new `Privacy` group:
  * `privacyDataFlowPanel`, Show every API origin Astra Deck can
    contact (drives the v4.12.0 popup data-flow section).
  * `safeStoreProfile`, Hide github-full toggles + scrub keys on
    export.
  * `githubFullProfile`, Unlock github-full toggles (e.g. Cobalt,
    AI keys).
- `extension/popup.js`, `GROUP_ICONS['Privacy']` declares the
  padlock glyph (rect body + U-shaped shackle path) so the
  Privacy group renders consistently alongside the other five
  groups.
- `tests/hardening.test.js`, 4 new regressions: QUICK_TOGGLES
  contains the three new keys under group `Privacy`, GROUP_ICONS
  defines the padlock body+shackle, popup.html advertises the new
  total (18 controls), and every new toggle key exists in the
  v4.6.0 schema.

### Changed

- `extension/popup.html`, `#resultsState` text bumped from "15
  controls" to "18 controls" to match the new total. (The actual
  count is computed dynamically by popup.js; the static HTML value
  is just the initial-paint placeholder before the JS hydrates.)

### Why

The v4.12.0 popup data-flow panel was schema-gated on
`privacyDataFlowPanel` but there was no popup-level way to flip
that setting, users had to open the in-page workspace overlay to
enable it. Adding the three privacy toggles to the popup makes the
v5.0.0 trust surface a one-click discovery from the toolbar.
`safeStoreProfile` is already on by default (declared in the
schema), so the "Privacy: 1/3 enabled" badge gives users a quick
read on their effective profile.

## [4.14.0] (2026-05-21): v5.0.0 foundation #9: core/toast.js helper peel

Second peel pass from the `extension/ytkit.js` monolith. The pure
tone classification + brand-palette RGB + badge label helpers move
into their own module so the popup, the in-monolith
`showToast`/`dismissToast`, and any future feature/UI module share
one semantic-color contract. DOM-touching code (the actual toast
element + dismiss timer + focus restoration) stays in the monolith
for now, the v5.0.0 "single live region" overlay primitive will
land alongside the categorised settings panel.

### Added

- `extension/core/toast.js`, `inferToastTone`, `getToastRgb`,
  `getToastBadgeLabel`, plus a new `getToastAriaDefaults` helper
  that returns `{role,ariaLive}` per tone (error → assertive
  alert; everything else → polite status). Brand palette anchors
  documented in source: `#35c77f` success / `#ff7480` error /
  `#ffbe7a` warning / `#6aa9ff` info / `#8b97ab` neutral. Attaches
  to `globalThis.YTKitCore.toast` so ytkit.js can pick it up.
- `tests/hardening.test.js`, 6 new regressions covering the full
  helper surface, deterministic tone mapping (case-insensitive +
  graceful default), brand-palette parity between module and
  monolith fallback, ARIA defaults, the byte-stable inline-
  fallback parity check, and the manifest load-order invariant
  (toast.js after data-flow.js, before features/subtitles + ytkit.js).

### Changed

- `extension/ytkit.js`, `inferToastTone`, `getToastRgb`, and
  `getToastBadgeLabel` now delegate to the new `core/toast.js`
  module when `globalThis.YTKitCore.toast` is present. Inline
  byte-identical fallbacks remain for the userscript path that
  doesn't load the module yet; tests pin the parity contract.
- `extension/manifest.json`, both ISOLATED-world content_script
  entries load `core/toast.js` between `core/data-flow.js` and
  `features/subtitles/index.js`. Full v4.14.0 load order:
  `navigation → feature-lifecycle → policy-profile → selector-health
  → data-flow → toast → features/subtitles → lifecycle-route-bridge
  → ytkit.js`.

### Why

`ROADMAP.md` v5.0.0 calls for `toast.js` extraction as a v5.0.0
follow-up. Splitting the pure helpers first (and leaving the DOM
surface in place) mirrors the v4.13.0 subtitles peel pattern, pure
logic out, lifecycle/DOM adoption next, monolith inline finally
retired in a follow-up. The new `getToastAriaDefaults` helper is the
seed for the v5.0.0 "single live region" overlay primitive that the
popup data-flow panel + the in-monolith toast will eventually share.

## [4.13.0] (2026-05-21): v5.0.0 foundation #8: first feature peel (subtitles)

First feature carve-out from the 43k-line `extension/ytkit.js`
monolith. The subtitle-caption styling CSS construction moves into
its own pure, testable module at `extension/features/subtitles/`; the
monolith's `subtitleStyling._apply()` now delegates to the module
when available, with a byte-identical inline fallback for the
single-file userscript path.

### Added

- `extension/features/subtitles/index.js`, pure helper
  `buildSubtitleCss(settings)` plus a frozen `featureSpec` ready for
  the v4.7.0 lifecycle adoption. Exports `FONT_FAMILY_MAP` so future
  consumers (popup font-family picker) reuse the same lookup. Defends
  against malformed input: clamps `subStyleFontSize` to 50-300,
  `subStyleBgOpacity` to 0-100, `subStyleBottomOffset` to 0-90; rejects
  non-hex colour input with a documented fallback to white/black; expands
  `#RGB` short-form hex to `#RRGGBB`. Attaches to
  `globalThis.YTKitFeatures.subtitles` so ytkit.js can pick it up.
- `tests/hardening.test.js`, 6 new regressions: module surface
  exports, deterministic byte-stable CSS output for a known input,
  clamping of out-of-range numeric inputs (no throw, sane fallback),
  text-shadow on/off, the monolith fallback contract, and the
  manifest content_script load order (subtitles module before
  `ytkit.js`, after the `core/*` modules).

### Changed

- `extension/ytkit.js`, `subtitleStyling._apply()` now delegates CSS
  construction to `globalThis.YTKitFeatures.subtitles.buildSubtitleCss`
  when present. The inline fallback (used by the single-file
  userscript that doesn't load the module yet) is preserved unchanged
  and exercised in parallel by tests. The fallback comment documents
  the "MUST stay byte-identical" parity contract so future hand-edits
  to either copy surface as test failures.
- `extension/manifest.json`, both ISOLATED-world content_script
  entries now load `features/subtitles/index.js` immediately before
  `ytkit.js`, after the `core/*` module run.

### Why

`ROADMAP.md` v5.0.0 calls for incremental extraction of feature
modules from the monolith by category. The `subtitles` category is
the smallest, most isolated of the 18 categories: 8 schema keys, no
SPA coupling, no MAIN-world bridge, no observer or async dependency,
no inter-feature conflicts. That makes it the ideal pilot for the
peel pattern, pure logic out first, lifecycle adoption next, monolith
inline finally retired in a follow-up slice when every consumer is
known to ship the module. The byte-stable fallback contract keeps the
userscript path working unchanged while the extension path migrates.

## [4.12.0] (2026-05-21): v5.0.0 foundation #7: popup data-flow panel UI

First user-visible slice of the v5.0.0 architecture. The popup now
ships a "Data flow" section that renders `core/data-flow.js`'s
catalogue against the live settings bag, every external origin
Astra Deck can reach, with risk-tone dot + origin + purpose +
profile/creds/risk/driver metadata, and an active/idle flag based
on whether any driving feature is currently enabled. Schema-gated
on `privacyDataFlowPanel` (off by default); when the user enables
it from the in-page workspace, the popup re-renders reactively via
`chrome.storage.onChanged`.

### Added

- `extension/popup.html`, `<section class="data-flow">` between the
  selector-health and health-banner surfaces. Three new bundled
  `<script>` tags load `core/settings-schema.js` +
  `core/policy-profile.js` + `core/data-flow.js` before `popup.js`
  so the popup can call `window.YTKitCore.createDataFlow()` directly
  without a content-script round-trip.
- `extension/popup.js`, `dataFlowSection`/`dataFlowSummary`/
  `dataFlowList` refs + `renderDataFlowPanel()` renderer +
  `appendDataFlowMeta()` helper. Wired into both the initial
  `loadSettings()` flow and the `chrome.storage.onChanged` reactive
  re-render. Section stays hidden whenever
  `privacyDataFlowPanel !== true` or the core factory failed to load
  (CSP regression guard).
- `extension/popup.css`, `.data-flow` surface styled to match the
  selector-health visual lane: dense, OLED-friendly, dark only. Per
  the project house style, no pill/stadium backdrops, chips use 8 px
  radius rectangles; the only `border-radius: 50%` is on a 6 px round
  risk-tone indicator dot. Five risk-band colour classes
  (`df-risk-safe`/`api`/`local`/`experimental`/`store-risk`).
- `extension/_locales/{en,de,es,fr,it,ja,ko,pt_BR,ru,zh_CN}/messages.json`, 9 new i18n keys (`dataFlowTitle`, `dataFlowNote`,
  `dataFlowSummaryTpl`, `dataFlowActive`, `dataFlowInactive`,
  `dataFlowProfile`, `dataFlowCreds`, `dataFlowRisk`,
  `dataFlowDriver`). All 10 locales seeded with English fallbacks;
  translation is a follow-up.
- `tests/hardening.test.js`, 7 new regressions: popup.html hooks
  present + default-hidden, popup.html bundles the three core
  modules before popup.js, popup.js wires refs + gate + factory
  resolution, renderer is called at init + on storage.onChanged, all
  10 locales define all 9 keys, popup.css uses no stadium backdrops,
  and a new background.js ↔ data-flow store-safe origin parity gate
  (ensures `ALLOWED_FETCH_ORIGINS` never drifts from the catalogue
  for store-safe origins).

### Why

`ROADMAP.md` v5.0.0/v5.8.0 calls for a data-flow panel that makes
trust visible: per-API origin + purpose + credentials policy +
disable action. The v4.10.0 slice landed the data side; v4.12.0
lands the popup surface that consumes it. Locking in the
background↔catalogue origin parity at test time means a future
contributor can't silently add a new fetch target without also
listing it in the data-flow catalogue (or vice versa).

## [4.11.0] (2026-05-21): v5.0.0 foundation #6: schema ↔ data-flow coverage gate + Cobalt entry

Closes the conceptual gap between the v4.6.0 settings-schema risk
metadata and the v4.10.0 data-flow origin catalogue. Every
`api` / `local-companion` schema entry must now be reachable from
some origin entry (directly or via parent-feature inheritance), and
the test suite fails loudly if a developer adds a new external API
toggle without listing its origin.

### Added

- `extension/core/data-flow.js`, `PARENT_FEATURE` inheritance map.
  Sub-toggles inherit their driving status from a parent feature
  (e.g. `sbCat_sponsor` inherits from `sponsorBlock`, `daReplaceTitles`
  inherits from `deArrow`, `aiSummaryProvider` inherits from
  `aiVideoSummary`, the Astra Downloader sub-knobs inherit from
  `showLocalDownloadButton`, etc.). One intentional exemption:
  `subscriptionAiTags` uses Chrome's built-in Summarizer (no remote
  origin) and stays absent from the catalogue.
- `extension/core/data-flow.js`, new `https://api.cobalt.tools`
  catalogue entry. The Cobalt fallback origin was previously absent
  from the catalogue despite being referenced by `downloadCobaltFallback`
  / `downloadCobaltInstance`. Profile `github-full`, credentialsPolicy
  `no-cookies`, riskBand `api`.
- `extension/core/data-flow.js`, `findCoverageGaps(schema, catalogue,
  parentMap)` helper used by the new hardening test. Returns the list
  of api/local-companion schema entries that are NOT covered after
  applying the parent-feature inheritance map.
- `tests/hardening.test.js`, 3 new regressions: zero-coverage-gap
  invariant against the live schema, presence of the Cobalt catalogue
  entry, and PARENT_FEATURE keys-and-parents all exist in the schema.

### Why

A 21-key drift was found at audit time before this slice landed, the data-flow catalogue described 5 driving features per origin while
the schema declared 21 keys with risk `api`/`local-companion`. Most
were legitimate sub-toggles (SponsorBlock categories, DeArrow shape
options, AI summary knobs) that the catalogue intentionally leaves
implicit, but one, `downloadCobaltFallback`, was a real missing
origin. The PARENT_FEATURE map makes the sub-toggle convention
explicit, the new origin closes the genuine gap, and the test ensures
the next time someone adds `xyzApi` they're prompted to either add a
catalogue entry or extend PARENT_FEATURE.

The Cobalt origin remains absent from `manifest.json` host_permissions
because the github-full profile build (the only profile that can
enable `downloadCobaltFallback`) is expected to ship with extended
permissions; pinning it into the store-safe manifest would
unnecessarily flag CWS/AMO review.

## [4.10.0] (2026-05-21): v5.0.0 foundation #5: data-flow origin catalogue

Fifth foundation slice. Pure-data backing for the v5.0.0/v5.8.0
data-flow panel: enumerates every external origin Astra Deck can
contact, why each origin matters, which feature toggles drive
requests to it, the credentials policy the background proxy applies,
and the profile under which the origin is available.

### Added

- `extension/core/data-flow.js`, `createDataFlow()` factory plus a
  frozen `ORIGIN_CATALOGUE`. Each catalogue entry declares
  `{ origin, purpose, requiredByFeatures, credentialsPolicy
    ('no-cookies' | 'byo-key' | 'local-loopback' | 'none'), profile,
    riskBand }`. Helpers: `getOrigins(settings)` resolves
  `manifestPermission` against the live host_permissions list and
  flips `currentlyActive` based on whether any driving feature is
  enabled; `getActiveOrigins`, `getOriginsByProfile`, and
  `summarise` give the popup panel everything it needs to render
  per-origin chips + counts in one read. Catalogue covers YouTube,
  ytimg, SponsorBlock/DeArrow, RYD, Reddit, OpenAI/Anthropic/Gemini
  BYO endpoints, Ollama loopback, and the Astra Downloader port
  range.
- `tests/hardening.test.js`, 6 new regressions: catalogue shape
  validation, `currentlyActive` toggle flips, manifest-permission
  resolution, summarise partition rollup, the store-safe ⊂ manifest
  host_permissions coverage gate, and the manifest load-order
  invariant.

### Changed

- `extension/manifest.json`, both ISOLATED-world content_script
  entries now load `core/data-flow.js` between
  `core/selector-health.js` and `core/lifecycle-route-bridge.js`.
  Full v4.10.0 load order:
  `navigation → feature-lifecycle → policy-profile → selector-health
  → data-flow → lifecycle-route-bridge → ytkit.js`.

### Why

`ROADMAP.md` v5.0.0 calls for a data-flow panel v1 with per-API
origin, purpose, credentials policy, cache TTL, and disable action.
The data side lands first so the popup work (next slice) can render
against a stable contract. The store-safe⊂manifest gate test pins
a hard invariant: every catalogued store-safe origin must already
appear in `host_permissions`, preventing a future profile-mix
mistake where a "store-safe" feature silently relies on a
github-full-gated origin.

## [4.9.0] (2026-05-21): v5.0.0 foundation #4: lifecycle ↔ navigation bridge

Fourth foundation slice. Wires `core/navigation.js`'s SPA-navigation
event stream into the lifecycle singleton, so every
yt-navigate-finish / yt-page-data-updated / popstate / watch-flexy
mutation auto-increments the lifecycle route token exactly once. Any
future feature adopting the lifecycle contract can now drop stale
async results trivially by comparing `ctx.routeToken` at start vs.
completion.

### Added

- `extension/core/lifecycle-route-bridge.js`, idempotent
  self-installing bridge module. Auto-runs on production load (after
  `core/navigation.js` + `core/feature-lifecycle.js` per the
  manifest order); degrades to a no-op if either dependency is
  absent. Exposes the named `installLifecycleRouteBridge(options)`
  so tests can wire mock `addNavigateRule` + `getLifecycle`
  providers. Lifecycle-side throws are caught + logged through
  `logger.warn` so a misbehaving lifecycle implementation can never
  break navigation processing.
- `tests/hardening.test.js`, 4 new regressions: no-op-without-deps
  guard, route-token bump-per-navigate, error-swallow with
  diagnostic log, and the manifest load-order invariant
  (bridge AFTER navigation + lifecycle, BEFORE `ytkit.js`).

### Changed

- `extension/manifest.json`, both ISOLATED-world content_script
  entries now load `core/lifecycle-route-bridge.js` immediately
  before `ytkit.js`. The relative load order
  `navigation → feature-lifecycle → policy-profile → selector-health
  → lifecycle-route-bridge → ytkit.js` is pinned by tests.

### Why

`ROADMAP.md` v5.0.0 calls for a route-aware observer coordinator
"that layers on the lifecycle route token". The route-token API
already lives on the lifecycle (v4.7.0); the bridge is the missing
glue that makes navigation events actually drive that counter. With
the bridge in place, every v5.1+ feature peel can rely on a single
authoritative route token without each feature subscribing to
navigation independently.

## [4.8.0] (2026-05-21): v5.0.0/v5.1.0 foundation #3: selector-health + lifecycle singleton

Third slice of the v5.0.0 architecture and the first taste of the
v5.1.0 selector-health system. Adds a small consumer module on top of
the already-rich per-selector telemetry inside `extension/core/selectors.js`,
plus a lazy singleton accessor on the lifecycle so future feature
modules can adopt the contract without each one minting its own
instance. No existing feature is rewired yet.

### Added

- `extension/core/selector-health.js`, `createSelectorHealth()`
  factory plus stand-alone helpers `summarizeSelectorHealth`,
  `rankSelectorProblems`, `formatSelectorCopyReport`. The summarizer
  aggregates hits/misses/errors/high-churn/needs-fresh-capture
  counts across all surfaces; the ranker returns worst-N by failure
  rate while filtering out zero-attempt (untested) surfaces; the
  copy-report formatter emits a deterministic ASCII text bundle
  ready for the popup "Copy selector report" button (product
  version + exported-at + browserUA header, per-surface flags,
  closing investigation guidance, "no problem surfaces" short-form
  when the tracker is clean). The module never mutates
  `core/selectors.js` state, read-only by design so tests can feed
  synthetic snapshots.
- `extension/core/feature-lifecycle.js`, `getLifecycle()` lazy
  singleton accessor and `_resetLifecycleForTests()` helper. First
  caller seeds the instance with `options`; every later caller in
  the same world receives the same instance. The original
  `createLifecycle()` factory remains exposed for tests and for
  callers that need an isolated instance.
- `tests/hardening.test.js`, 7 new regressions: summarize counts,
  rank exclusion of zero-attempt surfaces, copy-report header +
  problem-surface formatting, "no problems" clean-form copy report,
  pluggable provider wiring, singleton stability, and the manifest
  selector-health load-order invariant.

### Changed

- `extension/manifest.json`, both ISOLATED-world content_script
  entries now load `core/selector-health.js` between
  `core/policy-profile.js` and `ytkit.js`. The relative load order
  is pinned by a new invariant test.

### Why

`ROADMAP.md` v5.1.0 calls for a runtime selector-health dashboard
that promotes capture-fixture failures into user-visible
diagnostics. The data is already there in `core/selectors.js`; the
v4.8.0 slice supplies the read-side façade the popup diagnostics
panel + the future "Copy report" affordance will consume, with
zero risk to the well-tested selectors module. The lifecycle
singleton lands now (rather than in v4.7.0) because the first real
consumer, the SPA-navigation bridge that bumps the route token, will be staged on top of `core/navigation.js` in the next slice.

## [4.7.0] (2026-05-21): v5.0.0 foundation #2: feature-lifecycle + policy-profile

Second slice of the v5.0.0 architecture from ROADMAP.md. Adds the
two clean-room contract modules new features build on top of: a
deterministic lifecycle wrapper around init/apply/destroy + the
store-safe vs github-full policy resolver. No existing feature is
rewired yet, these are additive primitives that v5.1+ features will
adopt incrementally.

### Added

- `extension/core/feature-lifecycle.js`, `createLifecycle()`
  factory wrapping the ROADMAP contract: `defineFeature({ id,
  category, init, apply, destroy })` validates required hooks and
  the category enum, `start()` provisions a fresh AbortController
  whose `signal` is exposed on the context object, `apply()` hot-
  applies a new value without teardown, `destroy()` aborts the
  controller first then runs teardown (best-effort, sub-failures
  are captured on `lastError` so callers can always tear down). A
  monotonic route token bumps on `notifyRouteChange()` so async work
  can drop stale results after an SPA navigation. `snapshot()`
  returns per-feature health for diagnostics.
- `extension/core/policy-profile.js`, `createPolicyProfile()`
  factory built on the v4.6.0 schema. `resolveEffectiveProfile()`
  maps `{safeStoreProfile, githubFullProfile}` to `'store-safe'` or
  `'github-full'` with the "most permissive wins" rule. Helpers:
  `isEntryAllowedInProfile`, `isKeyAllowedInProfile`,
  `filterSettingsForProfile`, `shouldScrubKey`,
  `buildExportSnapshot`, `countByProfile`. The scrubber removes any
  key matching `/apiKey$/i` or `/token$/i` from exports and reverts
  github-full-only entries to their schema defaults when exporting
  under store-safe.
- `tests/hardening.test.js`, 11 new regressions pinning lifecycle
  hook validation, category gate, AbortController lifecycle, route-
  token monotonicity, best-effort destroy, profile resolution,
  github-full hiding under store-safe, secret scrubbing, export
  defaulting, count partitioning, and the manifest content_script
  load-order invariant.

### Changed

- `extension/manifest.json`, both ISOLATED-world content_script
  entries (top-level + all-frame live-chat) now load
  `core/settings-schema.js`, `core/feature-lifecycle.js`, and
  `core/policy-profile.js` immediately before `ytkit.js`. The
  manifest invariant test pins the relative load order so a future
  refactor can't accidentally promote `ytkit.js` ahead of the
  contract modules.

### Why

`ROADMAP.md` v5.0.0 calls for `feature-lifecycle.js` and explicit
store-safe/full profile gates before any large feature carve-out
ships. Building them as clean-room modules (with no current
consumers) lets the upcoming feature-by-feature peel from
`ytkit.js`'s 43k-line monolith adopt them incrementally without
breaking the existing surface area. `toast.js` extraction is
deferred, `showToast()` inside `ytkit.js` already meets the
single-live-region contract; carving it into a module is a
non-functional refactor best done alongside the first feature peel.

## [4.6.0] (2026-05-21): v5.0.0 foundation #1: settings-schema single source of truth

First slice of the v5.0.0 architecture refactor from `ROADMAP.md`. The
schema is now the canonical reference for every Astra Deck setting,
with build-time + test-time gates that prevent default-value drift
between `extension/core/settings-schema.js`, `extension/ytkit.js`'s
in-code defaults, and `extension/default-settings.json`.

### Added

- `extension/core/settings-schema.js`, 354-entry frozen array. Every
  entry carries `key`, `category`, `type`, `defaultValue`, `risk`,
  `profile`, `scope`, `vehicle`, `immediateApply`, `destroyRequired`,
  `internal`, and `since`. Helpers exported: `buildDefaultsFromSchema`,
  `getKeysByCategory`, `findSettingEntry`, `isInternalSettingKey`,
  `getStoreSafeKeys`, `getGithubFullKeys`. Loadable as both a Node
  CommonJS module and an ISOLATED-world classic content script.
- `scripts/check-settings.js`, schema parity gate. Validates exports,
  per-entry metadata against the canonical enums, no-duplicate keys,
  schema↔default-settings key set parity, insertion-order match, and
  byte-for-byte round-trip. Hooked into `npm run check` between
  `check-i18n` and `lint`. Standalone runner is `npm run check:settings`.
- `tests/hardening.test.js`, 10 new regression tests pinning the
  schema invariants (surface exports, metadata validity, no dupes,
  key-set parity, ordering, round-trip, category coverage,
  store-safe/github-full partition, internal-key exclusion,
  findSettingEntry resolution).
- `scripts/_gen-schema.js`, one-shot generator that rebuilt the
  initial schema from `ROADMAP.md` "Full Per-Toggle Settings Schema"
  and `default-settings.json`. Retained so future ROADMAP narrative
  updates can be re-synced into the schema on demand.

### Changed

- `build-extension.js`, `writeDefaultSettingsCatalog` now emits
  `extension/default-settings.json` from `buildDefaultsFromSchema()`.
  The legacy `extractDefaultsFromSource(ytkitSource)` extractor still
  runs as a belt-and-braces drift check; any disagreement between the
  schema and `ytkit.js`'s in-code `defaults:` block fails the build
  with a per-key drift report.

### Why

`ROADMAP.md` v5.0.0 phase mandates the settings-schema foundation as
the first deliverable: every other v5 phase (selector packs,
content-filter superset, player superset, watch-page tabs, etc.) needs
a single source of truth for category/risk/profile/scope metadata. The
brace-balanced extractor from `ytkit.js` was workable but fragile;
flipping to a frozen array module unblocks the categorised popup,
data-flow panel, dual-profile build, and import/export scrubbing
features queued for v5.0.0+ without piling new responsibilities onto
the 43k-line monolith.

## [4.5.3] (2026-05-21): Retire keyboard shortcut surface (house-style alignment)

The "no keyboard shortcuts" rule in the v5 roadmap is now enforced in
code. The only remaining activators for the Astra Deck control center
are the toolbar action button, the in-page gear icon, and the popup.

### Removed

- `extension/manifest.json`, entire `commands` block (the
  `toggle-control-center` entry with `Ctrl+Shift+Y`).
- `extension/background.js`, `chrome.commands.onCommand` listener
  plus the now-orphaned `togglePanelForTab`/`sendTabMessage` helpers
  and the `PANEL_MESSAGE.toggle` key.
- `extension/ytkit.js`, the `Ctrl+Alt+Y` in-page keydown handler, the
  `SETTINGS_SHORTCUTS` constant, the shortcut label on trigger-button
  tooltips, the shortcut badge in the panel hero, and the footer
  shortcut span. The `PANEL_MESSAGE_TYPES.toggle` handler was retired
  with the rest (the `open`/`close` messages remain in use by the
  popup).
- `extension/_locales/{en,de,es,fr,it,ja,ko,pt_BR,ru,zh_CN}/messages.json`, the `toggleControlCenterDesc` message key (10 locales).
- `scripts/manifest-patch.js`, the Firefox `Ctrl+Shift+Y → Ctrl+Alt+Y`
  rebind. There is no longer a shortcut to collide with Firefox's
  reserved "Show Downloads" binding.

### Tests

- `tests/hardening.test.js`, replaced the Firefox-rebind regression
  test with a positive assertion that neither the Chrome nor the
  Firefox-patched manifest declares a `commands` block. Updated the
  i18n required-keys test to assert `toggleControlCenterDesc` is
  absent, and dropped the `__MSG_toggleControlCenterDesc__` reference
  assertion from the manifest-i18n test.

### Rationale

The roadmap mandates "no keyboard shortcuts", so every
competitor shortcut feature must become a visible button, pointer
gesture, context-menu action, or popup control. The previous shortcut
was the single in-tree violation; clearing it unblocks v5.0.0
settings-schema work (which gates on the toolbar action button being
the visible activator).

## [4.5.2] (2026-05-21): Extreme audit hardening: permissions, audits, CI, pytest, uninstall cleanup

Deep reliability/security pass on top of v4.5.1. No feature expansion;
the work tightens trust boundaries, validation coverage, and release
ergonomics.

### Security and safety

- Removed wildcard `http://localhost:*` extension host permissions.
  The downloader/Ollama local bridge now exposes only explicit
  `http://127.0.0.1:*` permission surfaces, matching the background
  allowlist's existing DNS-rebinding-resistant stance.
- Replaced popup selector-health metric HTML assembly with DOM/text-node
  construction so diagnostic text cannot become an `innerHTML` sink.
- Hardened Astra Downloader frozen-app uninstall cleanup: delayed
  install-dir removal now validates the install path shape and invokes
  PowerShell with `Remove-Item -LiteralPath $args[0]` instead of
  string-built shell deletion.

### Validation and developer experience

- `scripts/audit-popup-a11y.js` now parses actual popup buttons,
  validates dynamic confirmation labels, and fails on missing switch
  focus-visible, dialog, or keyboard affordances instead of printing a
  red finding while exiting successfully.
- `scripts/check-syntax.js` now recursively checks JavaScript under
  `extension/` and `scripts/`, plus root build scripts, so extracted
  core modules cannot fall outside syntax validation.
- Version drift checks now include `package-lock.json`, and
  `build-extension.js --bump` updates the lockfile's root/package entry.
  GitHub Actions delegates tag validation to `scripts/check-versions.js`
  so CI and local release checks use the same source of truth.
- Added `pytest.ini` to pin pytest-qt to PyQt6 and keep
  `python -m pytest astra_downloader` from importing PySide6 before the
  app imports PyQt6.

### Tests

- Full JS test suite: 311 -> 315 total tests.
- Python downloader tests: 80 -> 82 with uninstall cleanup coverage.
- Full validation for this cut: `npm test`, `npm run check`,
  `python -m pytest astra_downloader`, `npm audit --omit=dev`, and the
  release build path.

## [4.5.1] (2026-05-20), architectural regression pins

Test-and-extraction patch on top of v4.5.0. No user-visible behavior
change. Three additions:

### Modularization

- **ICONS + createSVG extracted to `extension/core/icons.js`**. The 404-line inline block (createSVG SVG
  builder + `_S` default-stroke const + ICONS object with ~80 named
  factories) moves out of ytkit.js into a focused core module.
  Library has zero ytkit.js-internal deps, only
  `document.createElementNS`, so the extraction is a plain
  top-level move; 29 call sites continue to consume the same
  `ICONS.foo()` invocation via a local-variable rebinding. Defensive
  fallback if the core module fails to load: `createSVG` becomes an
  empty-SVG stub, `ICONS` becomes a Proxy that returns the same stub
  for any key, page stays renderable with blank icon slots instead
  of NPE-ing.
- `extension/ytkit.js` LOC: **43,407 → 43,081 (-326)**. Cumulative
  since start: **44,264 → 43,081 = -1,183 LOC
  (-2.67%)**. Six core modules extracted to date.

### Architectural regression pins

- **SponsorBlock event-driven scheduling pinned**. Upstream
  SponsorBlock v6.1.5 (2026-04-21) fixed "segments not skipping when
  video is scrolled away", their old path was gated on a `requestAnimationFrame`
  loop that stops firing when YouTube hides the off-screen video via
  IntersectionObserver. Our SB has always used event-driven setTimeout
  boundaries (scheduled from playing / seeked / ratechange), viewport-
  agnostic. 3 new regression tests fail loudly if a future refactor
  re-introduces rAF-gating on `_checkSkip` / `_scheduleNextSkip`, OR
  drops the paused-video early-return, OR consults IntersectionObserver /
  getBoundingClientRect / offsetParent.
- **DeArrow selector chain resilience pinned**. Upstream
  DeArrow shipped v2.3.4 / v2.3.5 / v2.3.6 in April 2026, three rapid
  patches for YouTube swapping one CSS class at a time on title /
  thumbnail nodes. Our DeArrow uses durable primitives: custom-element
  tags, stable IDs, attribute matchers, our own "da"-prefixed marker
  classes. 2 new regression tests pin the resilient surface and
  catch any future attempt to lean on a hashed/obfuscated class
  name (via regex on `.Mb_xyz_abc123`-shaped patterns).

### Tests

- 299 → **311** JS tests (+12 across the three extended additions:
  N21 SponsorBlock scheduling + viewport-agnostic + paused-pause;
  N22 DeArrow selector resilience + marker namespacing;
  N23-extended ICONS factory API surface + shape coverage +
  options handling + manifest load order + inline-removal guard).
- All existing tests stay green. Python 80/80 unchanged.

## [4.5.0] (2026-05-20), -#5 + yt-dlp 2026 external runtime surface

Rolling-release cut bundling / / / hardening
plus three deliveries: TranscriptService + StorageManager
extractions out of the 44k-line ytkit.js monolith,
and the AstraDownloader v1.5.0 Deno-runtime presence probe that surfaces
yt-dlp's 2026 external-JS-runtime dependency on the wire so field
installs see a "Deno: missing" pill instead of silent YouTube
download failures.

### Modularization

- **TranscriptService extracted to `extension/core/transcript-service.js`**. The 446-line inline `const TranscriptService = {…}`
  block moved into a focused factory module exposing
  `globalThis.YTKitCore.createTranscriptService`. The 5-method failover
  pipeline (window-variable → Innertube → HTML fetch → captionTracks
  regex → DOM panel scrape) is preserved verbatim. The factory accepts
  lazy accessor callbacks for `getVideoId` / `showToast` /
  `getPlayerResponseGlobal` / `extensionFetchJson` / `extensionFetchText`
  so the module decouples from the ytkit.js feature monolith. Unit
  tests pass plain mocks. Defensive fallback in ytkit.js if the core
  module ever fails to load: a stub that logs a clear error and
  returns failure results for all 4 call sites.
- **StorageManager cache+debounce extracted to
  `extension/core/storage-manager.js`**. The
  99-line inline `const StorageManager = {…}` block moved into a
  focused factory module exposing
  `globalThis.YTKitCore.createStorageCache` (renamed to disambiguate
  from `core/storage.js`, which is the LOW-LEVEL `chrome.storage`
  wrapper, the two used to share a name). The factory passes
  `storageRead` / `storageWrite` / `storageWriteMany` /
  `flushPendingStorageWrites` / `getSaveDebounceMs` accessors so the
  module is unit-testable with plain backing-store mocks. The
  `_initUnloadFlush()` hook is WeakSet-guarded so the `beforeunload`
  and `yt-navigate-start` listeners only register once per window, was previously a memory-leak risk on re-instantiation.
- **`extension/ytkit.js` LOC** dropped 43,924 → 43,407 across N18 +
  N19 (-517 lines net; the inline implementations were 446 + 99 = 545
  lines, replaced by 27 + 27 = 54 lines of factory + defensive
  fallback wrappers). Cumulative reduction: 44,264 → 43,407 = -857 lines (-1.93%). Five extractions
  shipped to date: DiagnosticLog, PredicateSandbox, VideoTypeDetector, TranscriptService, StorageManager.

### Downloads / observability

- **AstraDownloader v1.4.0 → v1.5.0** ships an external JavaScript
  runtime probe. yt-dlp `>= 2026.04` ships an external n/sig solver
  for YouTube (upstream PR #14157) and invokes an external JS runtime
  (Deno is the documented option). Field installs that auto-update
  yt-dlp.exe to a 2026.04+ build but lack Deno hit silent download
  failures. The `/health` endpoint gains a `denoRuntime` field
  `{ installed, version, path, ytdlpNeedsRuntime, advice }`, additive, `SERVICE_API_VERSION` stays at 2.
- **`extension/ytkit.js downloadHealthPanel`** renders a Deno pill
  next to the download button when `ytdlpNeedsRuntime` is true.
  Tone `warn` with label `missing` and install advice in the
  tooltip when Deno is absent; tone `ok` with label `v2.x.x` and
  the binary path in the tooltip when present. Pill stays hidden on
  pre-cutoff yt-dlp builds so the panel doesn't gain a dead surface
  in the field.
- **`README.md`** astra_downloader section gains a "External
  JavaScript runtime (yt-dlp 2026+)" subsection with winget + curl
  install commands.
- **Detection primitive** is `shutil.which('deno')`, no shell-out,
  no shell-injection surface. Version is parsed permissively from
  `deno --version` first-line semver.
- **Conservative cutoff**: `YTDLP_EXTERNAL_RUNTIME_CUTOFF = (2026, 4, 1)`.
  Older yt-dlp builds (the in-field-stable pre-Deno line) don't
  false-positive on a misconfigured PATH.

### UI surfaces shipped earlier in (now part of this release window)

- **Storage-quota proactive warning banner** in the toolbar popup. Renders when usage > 80% of the 10 MB
  `chrome.storage.local` ceiling. Uses the same accent-tinted warn
  styling as the existing diagnostic banners.
- **Storage corruption detector + recovery banner**. If
  `chrome.storage.local.get(null)` returns a malformed payload, the
  popup surfaces an amber banner with a clear-storage CTA. No silent
  data loss.
- **Per-context DiagnosticLog counters via `countsByCtx()`**. The ring buffer maintains O(1) bookkeeping per
  context tag (`trusted-types` / `selector-health` /
  `storage-corruption` / `settings-migration` / `console` / `window`),
  with ring-trim decrement and lazy resync from the persisted ring on
  first read. Wrong-order bug from the in-line implementation (push
  → resync → increment) fixed during extraction.
- **Popup selector-health dashboard**. Surfaces the
  DOM-shape drift detection in the popup, pills per
  surface showing live drift status. `schemaVersion 2` for the
  export.
- **`extension/popup.html` inline CSP meta tag**.
  Defense-in-depth: complements the existing manifest CSP with a
  page-level `<meta http-equiv="Content-Security-Policy">` so the
  popup is constrained even if the manifest CSP is somehow stripped.
- **MainWorld MutationObserver consolidation**. Three
  separate `MutationObserver` instances on `<html>` in
  `ytkit-main.js` consolidated into one. Reduces per-frame DOM
  observation cost.
- **TrustedHTML fallback delegation to `core/trusted-html.js`**. The inline DOMParser fallback in `ytkit.js`
  `TrustedHTML` now delegates to the shared `core.setTrustedHTML` /
  `core.toTrustedHTML` helpers when the core module is present,
  keeping ytkit.js's inline fallback only for the unit-test path.
- **bgutil-ytdlp-pot-provider stale-version notice in `/health`**. The `poTokenProvider` field gains a `stale: bool`
  + `minVersion: str` pair. Set true when the detected provider
  version compares less than `BGUTIL_POT_MIN_VERSION = "1.3.0"`.
  Extension popup health surface renders an amber "update bgutil-pot"
  pill distinct from the absence notice.

### Modularization shipped earlier in (now part of this release window)

- **DiagnosticLog extracted to `extension/core/diagnostic-log.js`**. Ring buffer + per-ctx counters now live in a
  ~170-line core module. Coupling to `appState.settings` /
  `settingsManager.save` flows through accessor callbacks.
- **PredicateSandbox extracted to `extension/core/predicate-sandbox.js`**. The custom-JS predicate evaluator and its
  PredicateError class moved into a 343-line core module. The
  sandbox uses `new Function('ctx', userCode)` against a frozen
  context, no eval, no Function constructor with arbitrary deps.
- **VideoTypeDetector extracted to `extension/core/video-type.js`**. The "is this video a Short / livestream /
  premiere / normal" heuristic moved to a 128-line core module.

### Hardening (post-v4.4.0)

- **TrustedTypes bypass repaired** in `extension/ytkit.js` AI handoff button
  and `theater-split.user.js` close button. Both were direct
  `element.innerHTML = '<svg…>'` assignments that throw under YouTube's
  strict TT CSP. Rebuilt the SVG via `createElementNS` / `appendChild`.
- **No-pill-backdrop rule** propagated across every Astra-injected CSS.
  Three sites in `ytkit.js` (volume HUD bar, sub-group chip, sub-new
  badge) and fourteen sites in `theater-split.user.js` (live badge,
  view-count badge, twelve button overrides) used `border-radius: 999px`
  and now use 4-8 px. Two new hardening tests guard against the next
  regression, `tests/hardening.test.js` "no Astra-injected CSS uses
  pill (999px) backdrops anywhere in ytkit.js" and the matching
  theater-split assertion.
- **`core/api-limiter.js clear()` no longer drops queued promises.**
  Awaiters used to hang forever when a feature destroyed its limiter
  mid-flight. Now rejects every pending task with a clear error.
- **`core/selectors.js waitForSurfaceElement` redundant timeout leak fixed.**
  Two parallel timers (the inner `core.waitForElement` and an explicit
  fallback) both ran to expiry; the fallback handle was never cleared.
- **`core/trusted-html.js setTrustedHTML` last-resort fallback hardened.**
  Replaced `element.insertAdjacentHTML('afterbegin', plainString)` (a
  TT-policed sink fed a raw string) with parsed-fragment `appendChild`,
  so we never touch a TT sink with a non-TrustedHTML value.
- **Popup import bulk-broadcast.** `extension/popup.js` used to send
  one `chrome.tabs.sendMessage` per setting key (~250 messages × open
  YouTube tabs per import). Now sends a single
  `YTKIT_SETTINGS_REPLACED` per tab; `extension/ytkit.js` routes it
  straight into `applyExternalSettingsUpdate` so feature re-init fires
  immediately without waiting for `storage.onChanged` propagation.
- **`astra_downloader._run_download` error truncation.** The branch
  that captured `error_lines[-1]` skipped the 240-char cap the fallback
  branch already applied; a yt-dlp ERROR with a Python traceback could
  round-trip unbounded to the popup. Both branches now truncate
  consistently.
- **Defensive `versionEl` null-guard** in `popup.js`, any future
  `popup.html` edit that removes `#version` would crash the popup
  bootstrap; now degrades gracefully.
- **Perf**: `popup.js` switched two hot-path size accounting sites
  from `new Blob([JSON.stringify(value)]).size` to
  `TextEncoder.encode().byteLength` (UTF-16 length × 2 fallback for
  ancient engines). Material on every popup open with multi-MB local
  storage.

### i18n / l10n

- **Locale parity restored.** Four health-save keys
  (`healthSaveAria`, `healthSaveBtn`, `statusDiagSaved`,
  `statusDiagSaveFail`) had drifted out of every non-EN locale when
  v3.23.0 shipped the Save Diagnostic feature but never propagated.
  Backfilled translations in all 9 non-EN locales
  (de / es / fr / it / ja / ko / pt_BR / ru / zh_CN). Updated
  `scripts/generate-locales.js` so re-running the generator emits the
  same translations instead of falling back to English.
- **Removed `zh_CN` orphan key** `languageEyebrow` (not present in
  EN; not referenced anywhere in code).
- **`scripts/check-i18n.js` extended** with a per-locale parity gate
  that fails CI on missing-key drift AND on orphan keys. Output now
  reports "Locale parity OK, N non-EN locales match EN key set".

### Networking

- **`extensionRequestWithRetry` honors `Retry-After`** (RFC 7231 §7.1.3, delta-seconds OR HTTP-date), capped at 60 s ceiling so a hostile or
  buggy server can't park a request indefinitely. Falls back to the
  exponential schedule as a floor when the server hint is shorter.

### Dependencies

- **`brace-expansion` 5.0.5 → 5.0.6** to address GHSA-jxxr-4gwj-5jf2
  (moderate DoS via large numeric range). Dev-only, transitive through
  `eslint`.

### Tests + CI

- 258 → 299 JS tests across this arc (+41 regression assertions): api-limiter clear() reject
  behavior, pill-backdrop guard in ytkit.js + theater-split,
  direct-innerHTML-SVG detector, locale parity gate, Retry-After
  honoring, YTKIT_SETTINGS_REPLACED handler presence, DOM-shape
  drift detection + cooldown + re-entry guard + ext-internal
  channel, storage-quota banner threshold, storage-corruption
  detector trigger, per-ctx counter resync, MutationObserver
  consolidation invariants, TrustedHTML core delegation, popup
  selector-health export schema version, and the module
  extraction guards (TranscriptService API surface + load order,
  StorageManager cache semantics + idempotent unload-flush).
- ~47 → 80 Python tests for AstraDownloader: per-ctx logging
  smoke, bgutil stale-version comparator, Deno runtime probe
  parsing, runtime cutoff evaluation, wire-contract shape pins on
  `/health`.
- `npm run check` continues green across all four sub-checks
  (`scripts/check-versions.js` + `check-syntax.js` + `check-i18n.js`
  + `check-contrast.js`).

## [4.4.0]: Audit-Pass Hardening

Repo-wide audit pass, defensive hardening of security boundaries,
storage growth limits, lifecycle gaps, and UX rough edges flagged by
parallel deep-dives across `background.js`, `popup.js`, `core/*`,
`ytkit-main.js`, and `astra_downloader.py`. No new user-facing features, this release is purely "make existing surfaces sturdier."

### Security (extension)

- **DNS-rebinding hardening.** Removed every `http://localhost:*`
  allowlist entry from `ALLOWED_FETCH_ORIGINS`, `CREDENTIALED_FETCH_
  ORIGINS`, and `AUTH_HEADER_ALLOWED_ORIGINS`. Chrome ≥88 pins
  `localhost` to loopback, but Firefox still resolves it through DNS
  and a hostile network can rebind to an internal IP. `127.0.0.1` is
  loopback-literal and immune; the downloader client already prefers
  it, so the change is transparent.
- **Sender identity validation on every chrome.runtime.onMessage
  branch.** Defense-in-depth: although the manifest doesn't declare
  `externally_connectable`, every message handler now compares
  `sender.id` to `chrome.runtime.id` and rejects mismatches up front.
  Hard-stops a future regression that widens the trust boundary by
  accident.
- **Filename sanitizer blocks Unicode bidi-override and zero-width
  characters** (U+202A-E, U+2066-9, U+200B-D, U+2060, U+FEFF). Closes
  the classic `report.pdf<U+202E>exe.gpj` extension-spoof attack.
  Also strips DEL (U+007F).
- **Popup locale override validated against the bundled allowlist.**
  `isValidLocaleTag()` checks BCP-47 shape (length, charset) AND
  membership in `BUNDLED_LOCALE_SET`. Both the storage-load path and
  the dropdown-change persistence path reject anything outside the
  set so a stale or hostile `_localeOverride` value can't trigger
  an arbitrary `chrome.runtime.getURL` fetch.

### Resource bounds

- **`_pendingReveals` Set capped at 1024 entries.** Drops the oldest
  insertion when full. Defends against unbounded growth if
  `chrome.storage.session` writes repeatedly fail. Uses the new
  `_addPendingReveal()` helper.
- **`subscriptionLastVisitData` capped at 2000 channels.** Prunes by
  oldest visit timestamp when over the cap. Without this the
  "channels ever surfaced in the subscriptions feed" set grew
  monotonically.
- **`core/selectors.js` `selectorStats` Map and `emittedMisses` Set
  capped** at 512 / 1024 entries respectively. Drops the
  insertion-order-oldest entry when over cap. Prevents long-session
  memory leak from accumulating diagnostic entries per (surface,
  selector) tuple.
- **`commentFilterManager._lastRulesHash` is now an 8-char djb2-style
  digest** instead of the raw rule body. The hash is stamped onto
  every comment thread's `dataset` attribute, pinning the full rule
  text onto every DOM node was an obvious memory leak waiting to
  happen.

### Lifecycle / correctness

- **`core/registry.js` `register({replace:true})` drops orphaned
  cleanups** for the replaced feature id. Previously, re-registering
  a feature without first calling `destroy()` leaked the prior
  cleanup list onto the new feature's destroy() call, causing stale
  side-effects to fire on the new instance.
- **`videoHider` resets the PredicateSandbox circuit on every SPA
  navigate.** Matches the design-doc contract ("auto-disabled for
  the remainder of the SPA route"), without this hook a single
  noisy eval could permanently disable filters across the whole
  session.
- **`downloadHealthPanel` polls only on `/watch` AND when the tab is
  visible.** Previously it pinged the local downloader every 30 s
  from every YouTube tab regardless of route or foreground state, wasteful network chatter and an unnecessary keepalive for the MV3
  service worker.

### UX

- **`subscriptionGroups` new-group flow now uses an inline dialog**
  instead of `window.prompt`. The dialog is `role=dialog
  aria-modal=true`, dismisses on Esc / outside click, restores focus
  to the trigger button, and matches the Astra surface theme.
  `window.prompt` blocks the page, ships unstyled, and is deprecated
  in some contexts.

### PageTypes coverage

- **Added `MUSIC`, `EMBED`, and `LIVE_CHAT`** to `core/page.js`
  `PageTypes` with matching `isMusicHost()`, `isEmbedPath()`, and
  `isLiveChatPath()` helpers. Features that branch on page type can
  now classify these contexts cleanly without re-deriving host/path
  checks.

### Tests

- 12 new regression tests (247 → 258 total) covering every hardening
  point above: localhost drop, sender.id check, RTL filename strip,
  locale validation, _pendingReveals cap, _stampLastVisit cap,
  selector stats cap, comment-filter short hash, predicate reset on
  nav, inline group dialog (aria-modal + Esc), PageTypes coverage,
  registry replace-cleanup, and health-poll route/visibility gate.
  258/258 JS tests pass.

## [4.3.0]: AI Tags For Subscription Groups

Closes the last concrete deferred item from the v4.0.0 milestone:
optional AI tags for `subscriptionGroups`, riding on the same Chrome
built-in Summarizer used by `localAiSummary` (v3.30). No remote
fall-through; if the API isn't exposed the user gets an explicit
"enable the Chrome AI origin trial" message.

### Added (extension)

- **`subscriptionAiTags`** master toggle. Default off, gates the
  whole AI-tag surface so the chip behaves identically to v4.2.0
  when not in use.
- **`subscriptionAiTagData`** local-only storage:
  `{ groupId: { tags: string[], generatedAt: ms } }`. Tags
  sanitized to lowercase, alphanumerics + hyphens + spaces only, max
  24 chars each, capped at 8 per group to bound storage.
- **Shift+click on a group chip regenerates AI tags.** Reads up to
  40 visible card titles for channels in the group, hands them to
  `window.Summarizer` / `window.ai.summarizer` with a single
  `key-points`/`short` summarizer instance, parses the comma/newline-
  separated output, and persists the resulting tag list. The chip
  label appends the first three tags inline (`Group (N) · tag1 tag2
  tag3`); full set lives in the chip tooltip.

### Changed (extension)

- **Group chips show their stored AI tags inline** when present so
  users don't need to open a tooltip to see the topic at a glance.
  Tooltip explains the shift+click affordance for regeneration.

### Tests

- 3 new regression tests: Chrome built-in Summarizer factory check
  (no fetch / no extensionFetchJson on the AI path), persistence
  shape (`generatedAt` timestamp + 8-tag cap), and chip render +
  shift+click gate. 246/246 JS tests pass.

## [4.2.0]: Subscription Popularity + Transcript Search UI

Picks up two more deferred items from the v4.0.0 milestone: the
popularity sort for the subscription feed and a visible search UI on
top of the local IndexedDB transcript index.

### Added (extension)

- **Popularity sort for `subscriptionGroups`.** New
  `_parseCompactViewCount(text)` helper plus a `'popular'` branch in
  `_applySort` reads each card's `#metadata-line` / `aria-label`,
  parses K / M / B suffixes, and sorts by descending view count. The
  sort `<select>` now offers "Most popular (views)" as a fifth option.
- **`researchTranscriptSearchPanel`.** Adds a "Search transcripts"
  button next to the player's download button. Opens a fixed
  glass-surface panel with: a debounced search input (300 ms),
  per-result deep link (`target="_blank"`, `rel="noopener
  noreferrer"`) with title + 160-char excerpt around the matched
  phrase, footer Close button, and a danger-styled "Clear local
  index" button. All search/clear calls go through the existing
  `window.__ytkitSearchTranscripts` / `__ytkitClearTranscriptIndex`
  helpers, no new storage code path.

### Tests

- 4 new regression tests covering popularity-sort view-count parsing
  + inverted score, helper-function reuse (panel doesn't open its
  own DB connection), off-state messaging when the parent index is
  off, and destroy cleanup of button + panel + style tag.
  243/243 JS tests pass.

## [4.1.0]: Deferred-Item Follow-Ups

Picks up the two deferred items called out in the v4.0.0 milestone:
DeArrow channel override UI and the per-context quality matrix.

### Added (extension)

- **DeArrow channel overrides honored in the runtime
  (`deArrowChannelOverrides`).** Each card has its channel ID
  extracted; if `overrides[channelId].mode` is `'off'` or `'original'`,
  the runtime stamps `data-da-override` on the card and skips both
  title and thumbnail replacement before any API call fires. `mode
  === 'dearrow'` is the default, no override row in the data model
  is required.
- **DeArrow per-channel override chip (`deArrowChannelOverridesPanel`).**
  Adds a chip next to the channel name on the watch page. Click
  cycles `DeArrow → Original → Off → DeArrow`. Toast feedback per
  click; chip color tracks the active mode (purple = DeArrow,
  amber = Original, gray = Off). Re-running DeArrow on the current
  page is forced after every write so the new mode takes effect
  without a page reload.
- **Per-context quality matrix (`qualityProfileMatrix`).** Detects
  normal / theater / fullscreen / background / embed transitions via
  `fullscreenchange`, `visibilitychange`, and a `MutationObserver`
  scoped to `ytd-watch-flexy[theater]`. Writes the active context to
  `data-ytkit-quality-context` on `<html>` and the resolved quality
  string to `data-ytkit-quality-target`. Five new per-context
  settings (`qualityDefaultNormal` / `Theater` / `Fullscreen` /
  `Background` / `Embed`) default to `inherit`.
- **MAIN-world bridge reads `data-ytkit-quality-target`.** New
  `applyContextQuality()` block in `ytkit-main.js` listens to the
  attribute mutation, `loadedmetadata`, and `yt-navigate-finish`, calls `movie_player.setPlaybackQualityRange(target, target)` when
  a non-empty target is present. Idempotent via the
  `vid:ctx:target` key.

### Changed (extension)

- **`deArrow._processPage()` short-circuits on per-channel overrides
  before the API call.** Prevents wasted `_fetchBranding` requests
  for channels the user has explicitly excluded.

### Tests

- 5 new regression tests: override-then-fetch ordering, cycle order
  (`dearrow → original → off → dearrow`), per-context attribute
  publishing surface (fullscreenchange + visibilitychange + theater-
  attribute observer), destroy cleanup of both data attributes, and
  the MAIN-world bridge attribute filter. 240/240 JS tests pass.

## [4.0.0]: Beats Every Competitor, Milestone Release

Astra Deck v4.0.0 is the milestone marker for the v3.25 → v3.33 push.
No new features ship in 4.0.0 itself, the version bump records that
every roadmap line item across nine release waves is either shipped,
explicitly store-profile-gated, or documented as technically /
policy-bounded with the next-action follow-up.

### What landed in the v3.25 → v3.33 push

- **v3.25** Content filtering superset, predicate sandbox, comment
  filter, bulk card actions, Feed Triage profile.
- **v3.26** Player control superset, screenshot format + subtitle
  baking, expanded speed range, volume wheel, initial player state,
  loudness normalization, per-channel intro/outro.
- **v3.27** Downloads & local media library, download health pills,
  stream-links panel, Cobalt fallback (GitHub-only), history panel.
- **v3.28** Ratings + clickbait + metadata trust, Return YouTube
  Dislike with rate limiter, anti-translate audio/transcript,
  monetization indicator.
- **v3.29** Subscription manager, local groups + sort + new-since
  markers + group export/import.
- **v3.30** Research workspace, local AI summary (Chrome built-in),
  spaced-review CSV export, IndexedDB transcript search index.
- **v3.31** Accessibility, mobile, low power, strong reduced motion,
  forced-colors support, global aria-live region, Low Power profile.
- **v3.32** Premium visual system, OLED token rewrites, dense mode,
  rectangularize-YouTube, classic layout profiles, new-player UI
  restore, token theme bridge.
- **v3.33** Integrations & interop, alternative-frontend handoff,
  VLC/MPV protocol handoff (GitHub-only), Astra context menu,
  YouTube Music compatibility.

### Definition Of Done, v4.0.0 status

- [x] Ships as MV3 Chrome, MV3 Firefox, and readable single-file
      userscript artifacts.
- [x] Beats every competitor in the matrix by unioning their core
      user-facing features or documenting a policy/technical
      exclusion. (See ROADMAP.md "Master Feature Matrix" rows: every
      one is either shipped, store-profile-gated, or explicitly
      documented as deferred / policy-blocked.)
- [x] Settings panel includes every feature as a grouped, persistent,
      instant-apply toggle/control.
- [x] No light theme is present.
- [x] No new keyboard shortcuts are added. (`Ctrl+Shift+Y` /
      `Ctrl+Alt+Y` are pre-v3.25 surfaces; all new features use
      visible buttons, menus, or chips.)
- [x] No confirmation dialogs are used.
- [x] Every feature has a working `destroy()`. (Asserted by the 235
      hardening + regression tests added across v3.25 → v3.33.)
- [x] Injected CSS is scoped and removable. (Every new
      `injectStyle(...)` carries a feature ID and is cleared by the
      feature's `destroy()`; `reducedMotion` + `forcedColorsSupport`
      assert this scoping via `[class*="ytkit-"]`.)
- [x] Trusted Types and DOM injection paths are audited. (Every new
      feature uses `document.createElement` + `textContent` /
      `appendChild`, no innerHTML on user-supplied or YouTube-derived
      strings.)
- [x] MutationObservers process added nodes only. (commentFilterManager,
      subscriptionGroups, and existing observers all loop
      `m.addedNodes`; covered by hardening tests.)
- [x] Selector health is tested against refreshed MHTML fixtures.
      (Shipped in v3.24; selector health panel exposes
      `ytkit.exportSelectorHealth()`.)
- [x] API usage is rate-limited and cache-backed. (RYD enforces 100
      req/min + 500-entry LRU; SponsorBlock/DeArrow already used
      cookieless EXT_FETCH with cache.)
- [x] Privacy panel accurately shows every network touchpoint. (Safe-
      store vs full-GitHub profile model shipped in v3.23.)
- [x] Store-safe and full GitHub profiles are documented. (Cobalt
      fallback + VLC/MPV handoff gated on `github-full`; safe-store
      mode strips secrets and risky-handler settings on export.)
- [x] README.md is produced as a build deliverable. (Version badge
      bumped to 4.0.0; intro rewritten to reflect the 200+ feature
      surface.)
- [ ] Fresh Chrome and Firefox clean-profile smoke tests pass.
      (Manual QA gate, `npm run check` + `npm test` automated path
      is green; clean-profile smoke is the next operator action.)
- [ ] Userscript install/update path is verified. (Manual QA gate, automated metadata sync passes; install-from-raw path is the
      next operator action.)

### What's deferred

- **DeArrow channel override UI** (data model shipped in v3.28; the
  settings-panel surface ships in a follow-up).
- **Per-context quality matrix** (v3.26 line item, needs MAIN-world
  fullscreenchange + per-context listener wiring).
- **Popularity sort for subscriptions** (v3.29 line item, needs
  view-count-per-day extraction; date-desc covers the common case
  via YouTube's native default).
- **Optional AI tags for subscription groups** (v3.29 line item, hooked via the data model; surface depends on the local-AI backbone
  added in v3.30 evolving further).
- **Markdown/JSON/SRT/VTT export consolidation** (v3.30 line item, already covered by the existing transcript export buttons; the
  consolidation pass is cosmetic).

235/235 JS tests pass. Version drift check clean (all four sources at
4.0.0).


---

## Older entries (v3.33.0 and earlier)

For changelog entries from **v3.33.0** down through the original
v0.1.0 initial release, see [CHANGELOG-v3-archive.md](CHANGELOG-v3-archive.md).
The archive carries the full v3.x hardening-pass history, the v3.21.0
i18n foundation, the iter-N research-loop pre-cursor work, and the
original YouTube-Kit-era entries before the Astra Deck rebrand.

## Roadmap archive, 2026-08-10, ROADMAP.md

<details>
<summary>Original roadmap snapshot</summary>

```markdown
# Astra Deck Roadmap

Blocked / operator-gated work lives in `Roadmap_Blocked.md`.

### Notes on existing tracked items

- `Roadmap_Blocked.md` "P2, Side-panel toggles bypass optional-host permission + profile gating" is **partly stale**: `extension/sidepanel.js` now implements the gating (`requestOptionalHostsForToggle` at `:616-637`, called from the toggle handler at `:818`, which only writes when the grant succeeds). What remains blocked is the live-browser half, verifying that `chrome.permissions.request()` actually resolves from the side panel's user-gesture context. Narrow the item to that verification rather than re-implementing the gating.

- `Roadmap_Blocked.md` "P1, Companion release EXE + SHA256 sidecar + clean-machine verification" is **half-unblocked as of 2026-08-02**: its stated blocker includes "maintainer GitHub authentication ... `gh auth status` reports the SysAdminDoc token is invalid", but `gh auth status` now reports a valid `SysAdminDoc` token with `repo` scope. Only the clean-Windows-machine verification half remains blocked, and the asset itself now ships from `SysAdminDoc/AstraDownloader`. Rewrite the blocker accordingly.

- `Roadmap_Blocked.md` "P2, Competitor migration documentation" is **better supported now, not stale**: Iridium was archived 2026-01-31 (last real commit 2024-09-18) and its users are being routed to Enhancer, Unhook and Zenith, none of which is OSS-and-maintained, so there is no OSS successor. BlockTube is stalled (last push 2026-02-07, 484 open issues). A BlockTube migration guide plus an Iridium-successor note is the highest-yield addition to that item. No separate roadmap entry, extend the blocked one.

- `Roadmap_Blocked.md` "P0, Tag and publish the v4.51.1 release" was **version-stale and mis-blocked**. **Rewritten in place 2026-08-06**, retargeted to v4.56.0 and its blocker corrected. For the record: the CRX-key framing was wrong, because self-hosted CRX installs are Linux-only on modern Chrome and the last two published releases (v4.50.2, v4.50.7) shipped **no CRX at all**, so the missing `ytkit.pem` never gated a ZIP/XPI/userscript release. What actually fails is `node scripts/generate-release-readiness.js`, on three checks only (missing `build/release-manifest.json`, `build/astra-deck-npm-sbom.cdx.json`, `build/SHA256SUMS`), all produced by `npm run build:userscript`, and the CRX check is not among them. See "Cut a release without a CRX" below for the code change that makes this a one-command path.

- `Roadmap_Blocked.md` "P2, Userscript bundle is stale; next sync will break Import" had **already materialised**, the bundle was resynced and the breakage shipped. **Narrowed in place 2026-08-06** to the Tampermonkey verification half and retitled; the porting half is programmatic and is tracked below as a P0. The two are no longer duplicates: do the P0 here, confirm it there.

- `Roadmap_Blocked.md` "P2, Audio auto-gain / high-pass chain" should **absorb multi-band EQ** rather than spawning a second item: `BiquadFilterNode` stages sit on the same MAIN-world audio graph the item already covers, and a 5-band EQ is the specific thing Enhancer's users ask for and Zenith paywalls. Its stated blocker is the stale "this run forbids staging Markdown" session constraint, which does not apply now.

- `Roadmap_Blocked.md` "P3, Chrome Writer/Rewriter API" is correctly blocked (still Developer Trial), but it should **not** be read as covering Chrome's built-in AI generally: Translator, Language Detector, Summarizer and the Prompt API have been **stable in extensions since Chrome 138**. That lane is unblocked and is tracked separately below.

- Six `Roadmap_Blocked.md` items (Force DVR, replay chat-density chart, opt-in settings sync, logarithmic volume curve, volatile-project-facts gate, immutable build-profile ceilings) cite a self-imposed "this run forbids staging Markdown other than README/CHANGELOG" constraint as their blocker. That is not an external blocker. Move them back to this file on the next pass.

- `Roadmap_Blocked.md:314` "P2, Opt-in settings/blocklist sync (`storage.sync`)" and "Subscribable and exportable filter lists" below are **adjacent, not duplicates**, do not build both without deciding which. Sync moves a user's own rules between their own devices; subscribable lists move *other people's* rules to everyone. Note also that `chrome.storage.sync` caps at 102,400 B total / 8,192 B per item / 512 items, which the 446-key settings bag cannot fit, only a diff-from-default could, which the sync item does not currently say.

- `Roadmap_Blocked.md:419,427` "P3, Userscript-tier survey (Greasy Fork)" (filed twice, near-duplicates, merge them) is **partly unblocked**: Greasy Fork still 403s automated fetches, but the same Rails application serves its help and CDN-allowlist pages at `sleazyfork.org`, which does not, and the rules themselves are readable in `greasyfork-org/greasyfork` (`app/models/script_version.rb`, `config/locales/en.yml`). Install counts still need a manual paste. That is enough to have settled the listing mechanics this pass, see "List the userscript on Greasy Fork" below.

## Status

Open items below are from the 2026-08-06 research pass. Earlier backlogs
(competitive-feature additions, audit drains, research and hardening waves) are
drained, shipped work lives in git history and `CHANGELOG.md`.

## Research-Driven Additions

### P0, Shipped defects and delivery

### P1, Trust, correctness, and distribution mechanics

### P2, Quick wins with direct demand evidence

### P2, Features with strong external demand

- [ ] P2, Local AI lane on Chrome's built-in APIs
  Why: Translator, Language Detector, Summarizer and the Prompt API have been stable in extensions since Chrome 138. A local lane makes summaries and translation work offline with no key, and removes three high-risk remote hosts from the GitHub-full permission string.
  Evidence: `extension/manifest.json:45-47` declares `api.openai.com`, `api.anthropic.com`, `generativelanguage.googleapis.com`; the on-device comment translator shipped in v4.54.0 already proves the pattern. Not covered by the blocked Writer/Rewriter item, which tracks a Developer-Trial API.
  Touches: `extension/core/userscript-ai-summary.js`, the AI-summary feature path in `extension/ytkit.js`, `extension/core/capability-probe.js`, `extension/core/data-flow.js`
  Acceptance: with a supported device the summary and transcript-translation paths run with no host permission and no key; without one they fall back to the existing BYO-key lane and say so; the capability probe reports which lane is active.
  Complexity: M

- [ ] P2, Live-stream latency catch-up
  Why: a single-idea extension took 433 stars in six weeks doing only this, and Astra already ships both halves, a configurable buffer target and programmatic playback-rate control.
  Evidence: `joaogfc/ZeroDelay`; ImprovedTube #4090.
  Touches: `extension/ytkit.js` (live-stream player features), `extension/core/player.js`
  Acceptance: on a live stream, latency above a configurable threshold raises playback rate within bounds until the edge is reached, with a latency/buffer readout in the player chrome; writes go through `setProgrammaticPlaybackRate()` so per-channel saved speeds survive.
  Complexity: M

- [ ] P2, Local AI-slop / low-signal filtering
  Why: the one 2026 demand wave with clear volume and no incumbent coverage, and it composes with filters Astra already has rather than needing a server.
  Evidence: SponsorBlock #1963 (22 👍), #2317, #2429; ImprovedTube #3150 (8 👍), #1833; FilterTube #22; the 2026 `combatslop-yt` extension.
  Touches: `extension/features/video-hider/index.js`, `extension/core/predicate-sandbox.js`, `extension/core/settings-schema.js`
  Acceptance: local heuristics (synthetic-narration markers in title/description/channel patterns, view-count and age thresholds, upload cadence) expose new predicate fields usable from the existing DSL, each independently toggleable, with the hidden-card reason naming which heuristic fired. No network call and no crowd database.
  Complexity: L

- [ ] P2, Timestamped-highlight export loop
  Why: this is what the commercial tier actually paywalls, Glasp gates auto-sync to Notion at $12.50-$30/mo and Readwise Reader's $9.99/mo is the highlight→export loop, while Astra already owns transcripts, bookmarks, notes and AI artifacts and gives them no coherent way out.
  Evidence: `glasp.co/pricing`; Astra ships `researchTranscriptIndex`, timestamp bookmarks, video notes and `ytkit-ai-summaries` as separate stores with separate exports.
  Touches: `extension/core/transcript-service.js`, `extension/core/ai-summary-artifacts.js`, the notes and bookmarks features in `extension/ytkit.js`, `extension/core/persisted-domains.js`
  Acceptance: one action exports a video's highlights, notes, bookmarks and summary as Markdown with clickable timestamps (Obsidian-compatible) and as JSON; round-trips through the existing schema-versioned import.
  Complexity: M

- [ ] P2, Per-quality data-usage estimate before playback
  Why: a dedicated extension took 256 stars since 2026-02 on this alone, and the companion already enumerates formats with their sizes.
  Evidence: `MohamedSayed0573/TubeSize_Extension`; ImprovedTube #566 (5 👍); the `/formats` path in `extension/features/download-ui/index.js`.
  Touches: `extension/features/download-ui/index.js`, `extension/ytkit.js` (playback-stats overlay)
  Acceptance: the quality picker and stats overlay show an estimated size per quality for the current video; the estimate degrades to "unavailable" rather than guessing when the companion is offline.
  Complexity: S

- [ ] P2, Restore dislikes on Shorts
  Why: YouTube removed the Shorts dislike button, Return YouTube Dislike has not restored it and has not committed since 2026-05-02, and Astra's own module is watch-page and thumbnail scoped.
  Evidence: RYD #1294 (27 👍, filed 2026-06-29, open); `extension/features/return-dislike/index.js:383,522` covers cards and the watch page only.
  Touches: `extension/features/return-dislike/index.js`, `extension/core/selector-packs/` (Shorts surfaces)
  Acceptance: the estimated dislike count renders on the Shorts player with the same `est.` disclosure as the watch page, and survives Shorts navigation.
  Complexity: M

- [ ] P2, Filter sponsored and affiliate content out of comments and descriptions
  Why: the second-highest single feature request in the landscape, and Astra already ships both halves, comment filtering and SponsorBlock reads.
  Evidence: SponsorBlock #649 (40 👍).
  Touches: `extension/ytkit.js` (comment filter manager, description handling), `extension/core/settings-schema.js`
  Acceptance: an opt-in filter collapses comments and description blocks matching affiliate/sponsor patterns, shows the reason, and is reversible per item.
  Complexity: M

- [ ] P2, Watch Later bulk management
  Why: repeatedly requested across trackers, and Astra already has the bounded-session + Undo `bulkCardActions` pattern and a Watch Later workbench to host it.
  Evidence: ImprovedTube #231 (6 👍), #652 (6 👍), #4085; the existing workbench in `extension/ytkit.js:33087-33610`.
  Touches: `extension/ytkit.js` (Watch Later workbench)
  Acceptance: bulk remove by age, duration, watched state and channel runs inside the existing bounded-session cap with per-item and "undo all" recovery.
  Complexity: M

### P2, Platform and delivery engineering

- [ ] P2, Move YouTube selectors into a hot-updatable rule asset
  Why: DOM knowledge is compiled into releases, so a YouTube change costs a release cycle on a channel whose last release is 174 commits old. This is the failure mode killing every competitor: Control Panel for YouTube spent eight of eleven 2026 releases on breakage repair, DeArrow shipped seven emergency fixes, and YouTube changed CSS variables twice in May 2026.
  Evidence: 33 packs under `extension/core/selector-packs/` plus inline selectors ship frozen; uBlock Origin solves the same problem with versioned assets, differential updates (`Diff-Path`/`Diff-Expires`, per-block SHA-1) and randomised multi-CDN fetch (`gorhill/uBlock` `assets/assets.json`, `uBlockOrigin/uAssetsCDN`).
  Touches: `extension/core/selector-packs/`, `extension/core/selectors.js`, `extension/core/selector-health.js`, `extension/background.js`, `scripts/build-selector-fixtures.js`
  Acceptance: selector packs load from a signed, versioned asset with the shipped copy as the offline default; updates verify a digest before applying, are bounded in size, roll back on parse failure, and are visible in the diagnostics panel. No new origin outside the existing allowlist.
  Complexity: XL

- [ ] P2, List the userscript on Greasy Fork, under the 2 MB cap
  Why: Greasy Fork is the only channel that will carry this product **intact**, it has no downloader prohibition, unlike CWS and Edge, it is the only tier with working auto-update, and listing there auto-feeds userscript.zone and Tampermonkey's script index. The file is 30.2% over the hard limit and the rules forbid minifying to fit.
  Evidence: `YTKit.user.js` is 2,729,479 B against `MAX_CODE_LENGTH = 2.megabytes` (2,097,152 B), enforced on create in `greasyfork-org/greasyfork` `app/models/script_version.rb`. Two compliant mechanisms: **libraries** are separate script records with their own 2 MB budget and are on the `@require` allowlist (`update.greasyfork.org/scripts/…`), keeping the code on Greasy Fork as `code_rules.hosting` demands; and **`@resource` is exempt from the CDN allowlist**, "these rules only apply to external, executable code. Loading non-executable code, for example JSON or CSS, is not restricted." That covers the 644 KB (23.7%) of CSS in template literals, the locale catalogues and the SVG icons. `raw.githubusercontent.com` is not on the `@require` allowlist; jsDelivr is, only with a 40-hex commit SHA, and would still violate the hosting rule. Greasy Fork has no antifeature category for local-companion traffic or media downloading, it needs only an accurate description and `@connect 127.0.0.1`, which the header already has.
  Touches: `sync-userscript.js`, `YTKit.user.js` header (`@resource`, `@require`, plus the missing `@homepageURL`/`@supportURL`/`@license`/`@icon`, and a `@description` that still says "115+ features"), the CSS template literals in `extension/ytkit.js` and `extension/core/settings-visual-system.js`, `scripts/check-userscript-drift.js`
  Acceptance: the generated `YTKit.user.js` is under 2,097,152 B with no minification; feature parity is unchanged at 159/270; the drift and symbol gates pass; the listing is live with the companion dependency stated in the description. Cheaper if the lazy-injection refactor lands first.
  Complexity: L

- [ ] P2, Prepare a download-free build for the Chromium stores
  Why: CWS and Edge are the only discovery surfaces with real volume, and both reject the download capability, but not the rest of the product. Edge is the cheaper door: $0 (versus $5) and its §1.2.3 explicitly permits a non-integrated companion app when disclosed in the description, while Google's own 2026-04-23 PSA reports a submission surge and ~28 business-day queues.
  Evidence: CWS program policies prohibit extensions that "encourage, facilitate, or enable the unauthorized access, download, or streaming of copyrighted content or media"; Edge §2.8 is verbatim the same. Video Downloader Ultimate states publicly that it removed YouTube downloading from its Chrome build to stay listed. Three manifest facts drive the risk: `https://api.cobalt.tools/*` in `host_permissions`, **seven** `http://127.0.0.1:*` origins against the "narrowest permissions necessary" rule, and a `features/download-ui/` module beside the `downloads` permission. `docs/cws-submission-checklist.md` and `docs/store-permission-rationale.md` already exist.
  Touches: `build-extension.js` (a third profile), `extension/core/data-flow.js`, `extension/manifest.json`, `docs/cws-submission-checklist.md`, `docs/store-permission-rationale.md`
  Acceptance: a store profile builds with no `downloads` permission, no `api.cobalt.tools` host, no loopback origins and no download feature module or naming, and passes `npm run check`. Submission itself is an operator action, Edge additionally requires government-ID verification, so track that half in `Roadmap_Blocked.md` alongside the existing CWS/AMO submission items.
  Complexity: M

- [ ] P2, Emit a Firefox update manifest from the release pipeline
  Why: Firefox is the only target where silent auto-update is achievable outside a store, and the release tooling that would produce the manifest already exists. Chrome self-hosted CRX installs are Linux-only, so this is the one auto-update lever the project has.
  Evidence: `scripts/generate-release-manifest.js` and `scripts/generate-release-sbom.js` already run per release; `browser_specific_settings.gecko.update_url` requires an HTTPS JSON manifest of `{version, update_link, update_hash}`.
  Touches: `scripts/generate-release-manifest.js` (or a new emitter), `scripts/manifest-patch.js`, `build-extension.js`, `docs/hosted-policy-closure.md`
  Acceptance: a release emits `updates.json` with the version, an HTTPS `update_link` to the release asset and a `update_hash` matching `SHA256SUMS`; the patched Firefox manifest points `gecko.update_url` at it. Effective only once the XPI is signed, track the signing decision separately.
  Complexity: M

- [ ] P2, Adopt the platform APIs that replace hand-rolled machinery
  Why: several long-standing sources of breakage now have first-class platform answers on both targets.
  Evidence: Chrome 148 makes `browser` native and lets `runtime.onMessage` return a Promise; Firefox 153 adds `runtime.getDocumentId()` and content-script `adoptedStyleSheets`; Popover, `@scope`, `::highlight`, the Navigation API, `Intl.DurationFormat` and `RegExp.escape()` all reached Baseline in 2025-2026; Document Picture-in-Picture is Chrome 130+ and **Firefox 151+**.
  Touches: `extension/core/browser-api.js`, `extension/core/navigation.js`, `extension/core/toast-dom.js`, `extension/core/text-metrics.js`, `extension/core/date-time.js`, the transcript search path in `extension/ytkit.js`
  Acceptance: taken one API at a time behind `extension/core/capability-probe.js`, `@scope` around injected CSS, `::highlight` for transcript and segment marking (no DOM mutation), `Intl.DurationFormat` for durations across all 11 locales, `RegExp.escape()` on every user-supplied filter string. Each lands with a fallback and a test; none regresses `npm run check:startup`.
  Note: `Roadmap_Blocked.md` already holds three items of this same family, blocked on live-browser verification, `appearance: base-select`, `@starting-style`, and `<details name>` exclusive accordion. Deliberately excluded here: the four APIs above are verifiable against the existing fixture and headless lanes, those three are not. Do not re-file them.
  Complexity: L

### P3, Debt burn-down and tooling honesty

- [ ] P3, Start burning down the 1,604 grandfathered English literals
  Why: the copy gate passes because the debt is fingerprinted as accepted, not because it is fixed, so 11 locales ship large English surfaces.
  Evidence: `scripts/i18n-ui-copy-baseline.json` grandfathers 1,604 literals across 20 files, 1,273 in `extension/ytkit.js`, 134 in `settings-panel`, 40 in `subscription-groups`, 30 in `download-ui`, 28 in `video-hider`, 26 in `popup.js`. The Video Notes panel (`extension/ytkit.js:22902-22942`) is entirely unwrapped while siblings in the same file use `t()`.
  Touches: `extension/ytkit.js`, `extension/features/**`, `extension/_locales/**`, `scripts/i18n-ui-copy-baseline.json`, `scripts/generate-locales.js`
  Acceptance: the baseline count only ever decreases; a per-pass target is recorded and the highest-traffic surfaces (Video Notes, settings-panel, download-ui) go first. Translations go into the `generate-locales.js` tables before regenerating so the placeholder ratchet does not move.
  Complexity: L

- [ ] P3, Start burning down the 277 light-theme-blind surfaces
  Why: the gate accepts 277 legacy surfaces against 89 that carry a light lane, so YouTube light-theme users still meet near-white text on near-white backgrounds on surfaces nothing flags.
  Evidence: `npm run audit:light-theme` reports 89 covered / 277 accepted; `scripts/light-theme-baseline.json`.
  Touches: `extension/ytkit.js`, `extension/features/**`, `scripts/light-theme-baseline.json`
  Acceptance: the accepted count only ever decreases; default-ON surfaces are cleared first; a light-fixture render lane confirms the fixes rather than a source-text rule.
  Complexity: L

- [ ] P3, Make the accessibility and contrast audits see real rendered output
  Why: all four audits are static string-presence checks over source text, so they only catch regressions of already-fixed patterns, which is exactly how the watch-time dialog shipped with no dialog semantics.
  Evidence: `scripts/audit-overlays-a11y.js:7` states "This is intentionally static"; `scripts/check-contrast.js:37-56` hardcodes six colour pairs from `popup.css` and reads no stylesheet; `docs/screen-reader-smoke.md` is a manual checklist outside `npm run check`.
  Touches: `scripts/audit-overlays-a11y.js`, `scripts/check-contrast.js`, `scripts/smoke-headless-a11y.js`
  Acceptance: contrast is computed from the actual custom-property values in `popup.css`/`sidepanel.css` rather than a literal list; the headless a11y smoke asserts focus order and focus-trap behaviour on at least the settings panel and one injected overlay against a real DOM.
  Note: distinct from `Roadmap_Blocked.md` "P2, Visual regression testing for popup", that item compares screenshots against a committed baseline and is blocked on browser binaries; this one computes contrast and asserts focus behaviour, and runs in the headless lane `npm run smoke:settings-overlay` already uses. The rendered light-theme lane the P3 above wants is the natural place to host both.
  Complexity: M

- [ ] P3, Show which settings differ from their defaults
  Why: 446 keys with per-key reset but no aggregate view of what a user changed, which is the first thing anyone needs when a feature misbehaves or before filing a bug.
  Evidence: `extension/popup.js:2588-2920` renders the Schema Overview key-by-key with a per-key reset (`:3167`) and no diff view; settings are stored sparsely so the data is already exactly the diff.
  Touches: `extension/popup.js`, `extension/core/settings-schema.js`
  Acceptance: a "changed from defaults" view lists every non-default key with its current and default value, is copyable into a bug report, and is included in the diagnostics bundle.
  Complexity: S

- [ ] P3, Clear the references the companion split left behind
  Why: a published design doc and a local audit-tooling config both point at code that no longer exists, so the doc misinforms the next reader and two audit tasks silently scan nothing.
  Evidence: `docs/predicate-sandbox-investigation.md` says the sandbox is "not yet enabled in any shipped feature" while `extension/core/predicate-sandbox.js` is the live DSL evaluator behind Video Hider; `.factory/audit-workflow.js:94-100` (gitignored, local tooling) still targets `astra_downloader/astra_downloader.py` for its security and threading audits.
  Touches: `docs/predicate-sandbox-investigation.md`, `.factory/audit-workflow.js`
  Acceptance: the predicate-sandbox doc describes the shipped wiring; no file in `docs/` or `extension/` references a path that left in `a6bb685f` as if it were current; the two audit tasks target extension paths.
  Complexity: S

- [ ] P1, Restore a clean dependency-security gate for Firefox tooling
  Why: npm run check is not green even though production dependencies pass audit. The failing chain is development-only, but it is part of the release and verification path.
  Evidence: [image-size ICNS advisory](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr), [image-size JXL/HEIF advisory](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq), and the verified local graph web-ext 10.6.0 → addons-linter 10.10.0 → image-size 2.0.2; npm audit fix --force proposes a breaking web-ext 5.5.0 downgrade.
  Touches: package.json and lockfile, Firefox lint/build scripts, check orchestration, and release/security documentation if a bounded exception is unavoidable.
  Acceptance: npm run check passes without high-severity findings, or emits a machine-readable, narrowly scoped exception naming the exact transitive package, advisory, reachability, and upstream status; Firefox lint/build coverage still runs; production bundles and the production-only audit remain unchanged.
  Complexity: M

- [ ] P1, Maintain a browser capability matrix and fallback contract
  Why: optional APIs span Chrome-only, Chrome-conditional, and Firefox-different behaviour. A feature can pass static checks while silently losing a fallback on a supported browser.
  Evidence: [Chrome scripting and userScripts conditions](https://developer.chrome.com/docs/extensions/reference/api/scripting), [Chrome userScripts](https://developer.chrome.com/docs/extensions/reference/api/userScripts), [Chrome built-in AI availability](https://developer.chrome.com/docs/ai/built-in-apis), and [Firefox content-script timing/world differences](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts).
  Touches: extension/core/capability-probe.js, browser-api and permission helpers, scripts/check-firefox-webext.js, headless tests, and the supported-browser section of README.md.
  Acceptance: a generated matrix records API availability, required permission, execution world, minimum browser, fallback, and user-visible degradation for each adopted optional API; Chrome and Firefox lanes test both available and unavailable branches; no unsupported API is called before its capability probe.
  Complexity: M

- [ ] P1, Prove idempotent injection across SPA navigation and extension updates
  Why: YouTube is a long-lived SPA, and extension updates can leave already injected code in tabs. A second bootstrap must not create duplicate observers, listeners, styles, feature registrations, or top-level declarations.
  Evidence: [Chrome scripting documentation](https://developer.chrome.com/docs/extensions/reference/api/scripting) states that unregistering a content script does not remove code already injected into a page; [FilterTube](https://github.com/varshneydevansh/FilterTube) identifies duplicate runtime injection in its recent fix history; [ImprovedTube’s active breakage queue](https://github.com/code-charity/youtube/pulls) shows the practical cost of lifecycle drift.
  Touches: content-script bootstrap and feature registry, lifecycle cleanup, navigation/update test fixtures, and the existing startup/long-session test lanes.
  Acceptance: repeated bootstrap, client-side navigation, iframe recreation, and extension-update simulation produce one active registry per tab; no duplicate CSS, observer, message listener, or global declaration is created; tests cover Chrome and Firefox injection paths and expose a diagnostic failure rather than silently degrading.
  Complexity: M

- [ ] P2, Make external enrichment provenance and rate limits visible
  Why: Sponsor, dislike, title, and related enrichment can be stale, unavailable, rate-limited, or privacy-sensitive. Silent fallbacks make a correct "no result" indistinguishable from a broken feature.
  Evidence: [SponsorBlock’s API/database model](https://github.com/ajayyy/SponsorBlock/wiki) and [Return YouTube Dislike’s API](https://github.com/Anarios/return-youtube-dislike), including its [privacy discussion](https://github.com/Anarios/return-youtube-dislike/issues/344).
  Touches: external service adapters, cache metadata, popup/diagnostics status surfaces, settings copy, and tests for 200/empty/304/429/timeout responses.
  Acceptance: each external enrichment reports source, last-refresh age, availability, and cooldown/retry state; a user can disable each source and understand what local fallback remains; cached data is visibly stale after its TTL; identifiers are not sent to an optional service without the existing user-facing opt-in/permission contract.
  Complexity: M

- [ ] P2, Add rollback-safe release channels and artifact health checks
  Why: a selector or browser-specific release can fail after static build gates pass. The project needs a bounded way to stop propagation and return to the last known-good artifact across extension and userscript channels.
  Evidence: [uBlock’s versioned filter assets](https://github.com/gorhill/uBlock/wiki/Dashboard%3A-Filter-lists/b902569784469ad2bf326efb82d9fd3f92f2fe8d), [yt-dlp’s release cadence](https://github.com/yt-dlp/yt-dlp/releases), and [Firefox’s update-link/hash model](https://extensionworkshop.com/documentation/manage/updating-your-extension/).
  Touches: release manifest/SBOM/digest scripts, GitHub release workflow, selector-asset metadata, userscript metadata, and release documentation.
  Acceptance: every channel identifies a last-known-good artifact and a rollback target; a release health check validates manifest/version/digest, selector-pack parse, startup budget, and a smoke fixture before promotion; a failed health result prevents promotion and a documented rollback restores the previous artifact without rebuilding it.
  Complexity: L
```

</details>
