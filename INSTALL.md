# Installing Astra Deck

Pick the method that fits you. The **userscript** is the easiest (one click), and
the **Load unpacked** method works on any Chromium browser without a store.

Every download is on the [latest release page](https://github.com/SysAdminDoc/Astra-Deck/releases/latest).

---

## Easiest: Userscript (Chrome, Edge, Firefox, Opera, Brave…)

Best if you just want it working in under a minute.

1. Install a userscript manager once:
   - **[Tampermonkey](https://www.tampermonkey.net/)** (recommended), or
   - **[Violentmonkey](https://violentmonkey.github.io/)**.
2. Click the userscript on the
   [latest release](https://github.com/SysAdminDoc/Astra-Deck/releases/latest)
   (the file ending in **`.user.js`**).
3. Your userscript manager opens an install tab. Click **Install**.
4. On Chrome, Edge or Brave 138 and newer, let the manager run scripts: open
   `chrome://extensions`, click **Details** on Tampermonkey (or Violentmonkey)
   and turn on **Allow User Scripts**. It's off for a fresh install, and nothing
   runs until it's on. Older versions use the **Developer mode** toggle at the
   top right of `chrome://extensions` instead. Firefox doesn't need this step.
5. Open YouTube. Done. It auto-updates when new versions ship.

---

### What works differently in the userscript

It runs the extension's own files, so the features and settings match. A userscript manager isn't a browser extension though, and a few things follow from that:

- **Ads.** The userscript hides ads but can't block the requests behind them.
- **Settings Sync** needs the browser's own sync storage, so only the extension has it.
- **New sites ask first.** The first time a feature reaches a new address (SponsorBlock, Return YouTube Dislike, or Astra Downloader on `127.0.0.1`), your manager asks you to allow it.
- **Settings live in your manager's storage.** Settings saved by the older userscript carry over the first time the new one runs.
- **AI keys** go in through your manager's menu, under **AI provider key**. YouTube's own scripts can't read them there.
- **Bug reports.** Pick **Copy Astra Deck diagnostics** in your manager's menu, or click the bug button at the bottom of the settings sidebar, then paste the result into your issue. Keys and other secrets are taken out first.
- **Astra Downloader pairs once.** In Astra Downloader 2.16.0 or newer, open Browser extension and choose Pair userscript, then press a download button on YouTube within two minutes. Regenerating the token in its settings unpairs the userscript.
- **Members-only and age-restricted videos** won't download, because only the extension can hand your YouTube sign-in to Astra Downloader.

The three libraries it loads are pinned to the exact commit of the release and carry the hash of the file they should be. Tampermonkey refuses a file that doesn't match, from version 5.5.1 on (its changelog for 5.5.1, 2026-10-01, fixes that check), so update it if yours is older. Violentmonkey doesn't check yet.

---

## Full extension on Chrome / Edge / Brave / Opera (Load unpacked)

Gives you the toolbar popup and every feature.

1. On the [latest release](https://github.com/SysAdminDoc/Astra-Deck/releases/latest),
   download **`astra-deck-github-full-chrome-vX.Y.Z.zip`**.
2. **Unzip it** to a folder you'll keep (e.g. `Documents/AstraDeck`). The
   extension runs from this folder, so don't delete it after installing.
3. Open `chrome://extensions` (Edge: `edge://extensions`).
4. Turn on **Developer mode** (top-right toggle).
5. Click **Load unpacked** and select the **unzipped folder**.
6. Pin Astra Deck from the puzzle-piece menu and open YouTube.

> There are three builds of the same extension. **`github-full`** has everything:
> downloads through Astra Downloader, the optional AI summary and the optional
> self-hosted Cobalt fallback. **`store-safe`** keeps Astra Downloader but drops the
> features that need extra site permissions. **`chromium-store`** is the
> download-free build, shaped like the Chrome Web Store and Edge package. Pick it
> if you don't want any download features at all. Each one comes as a Chrome
> `.zip` and a Firefox `.xpi` on the release page.

---

## Firefox

Firefox only runs extensions that are signed by Mozilla, so for now the smoothest
Firefox option is the **userscript** method above. To try the full extension
temporarily (it stays until you restart Firefox):

1. Download **`astra-deck-github-full-firefox-vX.Y.Z.xpi`** from the
   [latest release](https://github.com/SysAdminDoc/Astra-Deck/releases/latest).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the `.xpi`.

Firefox Developer Edition, Nightly and ESR can keep it for good. Regular Firefox and Beta can't.

1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Open `about:addons`, press the gear and choose **Install Add-on From File**.
3. Select the `.xpi`.

It needs Firefox 153 or newer.

---

## Updating

- **Userscript:** updates automatically.
- **Load unpacked:** download the new ZIP, unzip over the same folder, then click
  the refresh icon on the card in `chrome://extensions`.

## Coming from another extension

Turn the old extension off once you've moved over. Two extensions changing the same player controls will get in each other's way.

### BlockTube

Your filters come across directly:

1. On BlockTube's options page, click **Export** and save the `.json` file.
2. In the Astra Deck popup, click **Import** and pick that file. It can be up to 8 MB.

The rules go into **Video Hider** and your settings stay as they were. Astra Deck saves an undo point first, and nothing already in your lists gets pushed out. ChannelSieve backups import the same way.

| In BlockTube | After the import |
| --- | --- |
| Channel IDs | Blocked channels |
| Video IDs | Hidden videos (regex lines in this list can't move) |
| Video titles and channel names | Keyword or regex rules, listed under imported rules in Video Hider |
| Comment rules | Left behind, so add them by hand in **Comment Filter** |
| Duration range | Left behind, and Video Hider has its own duration filter |
| JavaScript filter | Left behind, and never run or stored |

When it finishes you'll see how many filters were added, already there, invalid, not supported or over the limit.

### UnTrap, ImprovedTube and Control Panel for YouTube

Settings from these three come across, and their exports are free:

1. Export from the old extension.
   - UnTrap: open the menu, then **More**, **Backup** and **Export**. UnTrap copies your settings as text, so paste it into a new text file and save that.
   - ImprovedTube: **Settings**, then **Backup & reset**, **Export settings** and **Ok**. It saves a `.json` file.
   - Control Panel for YouTube: on its options page, open the **Settings** tab, then **Backup & restore** and **Export**. It saves a `.json` file.
2. In the Astra Deck popup, click **Import** and pick that file. With the userscript, use **Import** at the bottom of Astra's settings panel on YouTube instead.

The status line says which settings carry over and which have no match here. The popup saves a backup file of your old settings before it changes anything, and **Undo Import** puts them back. In the settings panel, **Undo** on the notice that follows does the same.

Only options that mean the same thing come across: removing or redirecting Shorts, hiding related videos and end screens, autoplay, theater mode, the home page going to Subscriptions and the default channel tab are some of them. Hiding all comments or all of live chat, the player quality and square thumbnails have no match, so they're named in the list and left alone. UnTrap's export holds every switch, so only the ones you turned on are read, and its channel, video, comment and post filters stay behind.

### Unhook

Unhook has no export, so there's nothing to bring over. Turn on what you used by hand. The closest matches are **Remove Shorts**, **Hide Home Feed**, **Hide Related Videos**, **Hide Video End Content** and **Disable Autoplay Next Video**.

### Iridium

Iridium's repository is archived, and its README says it's no longer actively maintained. Its settings don't import, so turn on what you used by hand:

| In Iridium | In Astra Deck |
| --- | --- |
| Ad options | The extension's built-in rules block ad requests, with nothing to turn on. The userscript doesn't have them. |
| Default quality | **Always Best Quality** or **Per-Context Quality** |
| Default speed | **Persistent Playback Speed** or **Per-Channel Speed Memory** |
| Scroll for volume | **Volume Wheel** |
| Loudness off | **Keep Volume At Full** |
| Ambient mode off | **Disable Ambient Mode** (already on) |
| Shorts on the home, search, subscription and watch pages | **Remove Shorts** and **Redirect Shorts** (both already on) |
| End screen and info cards | **Hide End Screen Cards** and **Hide Info Cards** |
| Creator merch | **Hide Merch Shelf** (already on) |
| Autoplay and channel trailers | **Prevent Autoplay** and **Disable Autoplay Next Video** |
| Default channel tab | **Channels → Videos Tab** |
| Logo goes to subscriptions | **Logo Click → Subscriptions** |
| Full titles | **Show Full Video Titles** (already on) |
| Reverse playlist | **Reverse Playlist Button** |
| Always visible player | **Mini Player Bar** |
| Focus mode | **Focused Mode** |
| Screenshots | **Video Screenshot** |
| Thumbnails | **Download Thumbnail Button** |
| Channel blacklist | **Video Hider** |

### Enhancer for YouTube

Enhancer's settings don't import either. These are the closest matches:

| In Enhancer | In Astra Deck |
| --- | --- |
| Playback speed | **Persistent Playback Speed**, **Fine Speed Control** and **Speed Preset Buttons** |
| Default quality | **Always Best Quality** or **Per-Context Quality** |
| Volume and volume booster | **Volume Boost** and **Volume Wheel** |
| Codecs and formats | **Codec Selector** or **Force H.264 Codec** |
| Autoplay | **Prevent Autoplay** and **Disable Autoplay Next Video** |
| Mini player and pop-up player | **Mini Player Bar** and **Pop-Out Player** |
| Loop | **Video Loop Button** and **A-B Loop** |
| Screenshots | **Video Screenshot** |
| Cinema mode and larger player | **Focused Mode** and **Auto Theater Mode** |
| Custom themes | **Color Theme** and **Accent Color** |
| Custom CSS | **Custom CSS**, in the GitHub-full build only |

Enhancer's keyboard shortcuts, custom script and brightness or contrast video filters have no match here. The closest filter is **Blue Light Filter**, which adds a warm tint.

## Removing

- Extension: open `chrome://extensions` and click **Remove**.
- Userscript: open your userscript manager's dashboard and delete Astra Deck.

## Trouble?

- Nothing appears on YouTube? Reload the YouTube tab after installing.
- The popup is empty? Make sure you loaded the **unzipped folder**, not the ZIP.
- Found a bug? Open an issue on the
  [tracker](https://github.com/SysAdminDoc/Astra-Deck/issues).
