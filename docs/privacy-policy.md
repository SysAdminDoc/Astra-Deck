# Astra Deck Privacy Policy

Last updated: 2026-12-22

Astra Deck is a local-first browser extension and companion workflow for
YouTube. It improves playback, layout, comments, transcripts, notes, exports,
and explicit user-started download handoff. Astra Deck does not run ads, sell
data, broker data, inject affiliate tracking, or collect telemetry.

Summary: No telemetry. No advertising. No sale of data.

## Data Astra Deck Stores Locally

Astra Deck stores data in the user's browser profile or, for the optional local
companion, on the user's machine:

- Settings, feature flags, safe-store/GitHub-full profile choice, and UI state.
- Hidden-video lists, blocked channels, allowed restored videos, subscription
  groups, dead-channel staging records, and per-channel preferences.
- Watch progress, watch-time summaries, timestamp bookmarks, video notes,
  transcript index data, SponsorBlock/DeArrow/RYD caches, the cache of
  YouTube "Made with AI" labels, and thumbnail/cache metadata.
- How many visits each video was on screen on Home without being opened, only
  while Hide Videos You Pass Over is on. A count goes away after 30 days or
  once you open the video.
- The channels you're subscribed to, only while Hide Subscribed Channels on Home
  is on. The list goes away when you switch it off.
- Local diagnostic ring-buffer entries and selector-health snapshots used for
  user-downloaded support bundles.
- Astra Downloader local configuration, download history, logs, and temporary
  per-download cookie jars.

This data stays local unless the user manually exports it, downloads a support
bundle, or enables a feature that sends page/video context to a documented
external service.

In a private window, or anywhere Astra can't tell whether the window is
private, watch progress, watch time, resume points, the Watch Feed, bookmarks,
usage stats, the counts of videos you passed over, the list of channels you're
subscribed to, the SponsorBlock/DeArrow/RYD/AI
caches and diagnostic entries are kept in that tab's memory only. They never reach the regular profile's storage
or its backups, and they're gone when the tab closes. Settings changes still
save normally, and Copy, Export and Download keep working.

## Chrome Web Store Data Categories

| Chrome category | Astra Deck use |
| --- | --- |
| Authentication information | A versioned minimum set of YouTube sign-in cookies can be read only when the user starts an authenticated local download flow and the registered Astra Downloader native host proves its identity. The cookies are handed to Astra Downloader on `127.0.0.1` and are not sent to Astra Deck servers. |
| Personal communications | Not collected. |
| Financial information | Not collected. |
| Health information | Not collected. |
| Location | Not collected. |
| Web history | YouTube page URLs, video IDs, channel/page context, and watch-progress state are used for YouTube-only features. |
| User activity | Settings changes, watch progress, export/download actions, hidden videos, notes, subscription group state, and panel interactions are stored locally for user-visible features. |
| Website content | Astra Deck reads YouTube page text, titles, thumbnails, comments, captions/transcripts, video metadata, links, request/response data needed by enabled features, and YouTube cookies for local download handoff. |

## Data Transmissions

Every build (`chromium-store`, `store-safe` and `github-full`) can contact
these origins for user-visible features:

| Destination | Data sent | When |
| --- | --- | --- |
| YouTube / YouTube-nocookie / youtu.be / i.ytimg.com | YouTube page requests, video IDs, caption/thumbnail requests, and page context needed by YouTube features. | When the extension runs on YouTube pages or the user uses transcript/thumbnail features. |
| YouTube InnerTube (`www.youtube.com/youtubei/v1/next`) | One video ID per feed card, with a field mask that asks only for the watch page's label badges. No cookies are sent, so the lookup isn't tied to your account. At most four run at once. | Only when Look Up AI Labels and Made With AI Label are both on. Made With AI Label alone sends nothing: it reads the label from watch pages you open. |
| SponsorBlock / DeArrow (`sponsor.ajay.app`, then `api.sponsor.ajay.app` if the first fails. DeArrow covers come from `dearrow-thumb.ajay.app`) | Video IDs and feature requests for sponsor segments, titles, and thumbnails. | While SponsorBlock or DeArrow is on. Both are on by default, but the extension sends nothing until you grant access to the SponsorBlock host from the popup or the Grant access banner. |
| Return YouTube Dislike (`returnyoutubedislikeapi.com`) | Video IDs for estimated dislike counts. | Only when RYD features are enabled. They're off by default. |
| GitHub raw (`raw.githubusercontent.com`, the project's own repository) | An anonymous GET with no cookies, page data or settings. Each file comes with a detached signature that's checked before anything is used. | Two repair paths. The list of features the project has confirmed broken by a YouTube change is checked automatically, at most once every six hours, while Known-Breakage Notices is on (it's on by default). That list also names the newest release, and a copy installed from a ZIP shows a notice in the popup when it's behind. That uses the copy already fetched, never a request of its own. The selector packs are fetched when you run a selector refresh from the selector-health dashboard, or about once a day if you turn on selector auto-refresh (it's off by default). Pressing Check for a fix on a broken feature in the popup fetches both right away. |

The `store-safe` and `github-full` builds can also reach the local Astra
Downloader companion. The `chromium-store` build has no loopback access, no
downloader module and no cookie or native-messaging permission.

| Destination | Data sent | When |
| --- | --- | --- |
| Astra Downloader (`127.0.0.1:9751-9851`) | Download request metadata, selected format/quality (on Firefox, only after the optional data grant), health/history requests, and the minimum YouTube sign-in cookie set described below. | Only for explicit local downloader actions or enabled download panels; cookies require a fresh registered native-host proof. |

GitHub-full builds can additionally contact these destinations when the user
explicitly chooses the broader profile and enables the relevant feature:

| Destination | Data sent | When |
| --- | --- | --- |
| OpenAI (`api.openai.com`), Anthropic (`api.anthropic.com`), Gemini (`generativelanguage.googleapis.com`), or user-configured AI endpoint | User-selected transcript/video context and the user's own API key or configured endpoint. The Comment Draft button sends the words in the comment box and the video's title instead of a transcript. | Only for opt-in BYO-key AI summary, transcript Q&A, transcript-translation fallback, or comment draft features, and only when you press their button; Chrome's built-in AI lane does not contact these services. |
| Filmot (`apiv1.filmot.com`) | IDs of deleted or private videos in a playlist you reveal, plus your own Filmot API key. | Only when Filmot Title Restore is enabled in GitHub-full and you have granted access to `apiv1.filmot.com`. |
| Local Ollama (`127.0.0.1:11434`) | Transcript/video context for local summarization and Q&A, or the comment you typed and the video's title for a comment draft. | Only when the local AI feature is enabled and Ollama is running locally. |
| User-configured Video Hider filter-list host | An anonymous GET for the exact HTTPS URL the user entered. No YouTube page data, cookies, credentials, or local rules are sent. | Only after the user configures a list and grants that exact origin in GitHub-full; checks follow the selected daily, weekly, or manual cadence. |
| User-configured self-hosted Cobalt | The canonical YouTube watch URL containing only the video ID. Cookies, credentials, playlist context, and the page's other query parameters are omitted. | Only when GitHub-full fallback is enabled, Astra Downloader is offline, and the user has configured and granted one HTTPS instance they operate or are authorized to use. Astra Deck does not use `api.cobalt.tools`. |

The userscript runs the GitHub-full code, so the table above applies to it as
written, and the userscript manager also asks before the first connection to
each destination. It does not call public Cobalt or community downloader APIs.

Astra Deck does not send extension telemetry, analytics, crash reports, hidden
lists, notes, settings profiles, or diagnostic bundles to Astra Deck servers.
There are no Astra Deck servers.

## Third-Party Data Attribution

The SponsorBlock and DeArrow features use
[SponsorBlock API/database data](https://sponsor.ajay.app/) licensed under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
Astra Deck may reformat returned titles and visualize returned segments; those
presentation changes are made by Astra Deck and are not endorsed by
SponsorBlock.

## Cookies

Astra Deck uses the `cookies` permission only for an explicit authenticated
download handoff. Protocol version 1 queries `.youtube.com` and permits only
`LOGIN_INFO`, `SAPISID`, `__Secure-1PAPISID`, and
`__Secure-3PAPISID` cookies scoped to `.youtube.com`/`youtube.com`, path `/`,
and the Secure flag. Each value is capped at 4,096 UTF-8 bytes; the handoff
fails closed unless `LOGIN_INFO` and at least one permitted SAPISID variant are
present.

The background worker releases that set only after Astra Downloader identifies
itself as native API 2 or newer over the browser-pinned native-messaging pipe.
It issues a random, 20-second, one-use capability bound to the requesting
top-level YouTube tab and document, and to that tab's window type. A private
tab only ever reads the cookie store that holds it, and the handoff fails
closed when that store can't be identified. Background requests from a private
tab, or one that doesn't report its window type, never carry the regular
profile's cookies. A localized notice appears before the first
cookie-bearing companion request on an installation. Local diagnostics record
only protocol version and counts/byte totals, never cookie names, values, or
capabilities.

Permitted cookies are sent to the local Astra Downloader companion on
`127.0.0.1`, written to per-download cookie jars, used by yt-dlp for that
download, and cleaned up afterward. Astra Deck does not send YouTube cookies to
remote AI providers, SponsorBlock, DeArrow, RYD, or Cobalt. The legacy
HTTP `/health` token path can start a download but cannot authorize cookie access.

## Retention, Export, And Delete

Local browser data remains until the user changes settings, resets Astra Deck,
clears browser extension storage, uninstalls the extension, or triggers a
feature-specific cleanup. Large local stores are bounded by LRU caps. Diagnostic
logs are capped and are exported only when the user downloads a support bundle.

Users can export settings, notes, study/work data, transcripts, thumbnails, and
diagnostics from the extension UI where those features expose export controls.
Users can delete local data by using reset/clear controls in Astra Deck, clearing
extension storage in the browser, deleting Astra Downloader's local app data, or
uninstalling the extension/companion.

## Limited Use, Ads, And Sale

Astra Deck's use and transfer of information received from Google APIs adheres
to the Chrome Web Store User Data Policy, including Limited Use requirements.

Astra Deck uses user data only to provide or improve its single YouTube
workstation purpose. Astra Deck does not sell user data, transfer user data to
advertising platforms or data brokers, use user data for personalized ads, or
allow humans to read user data except when the user explicitly provides a
support bundle or other data for support.

## Firefox Data Collection Permissions

Firefox builds require Firefox 153+ and use Firefox's built-in data collection
and transmission consent prompt. Every generated Firefox profile declares
these required data categories for the core YouTube workflow:

- `browsingActivity`
- `websiteContent`
- `websiteActivity`

The companion-capable `store-safe` and `github-full` profiles additionally
declare `authenticationInfo` as required because an explicit authenticated
download can hand YouTube cookies to Astra Downloader. They declare
`technicalAndInteraction` as optional because the download format and quality
you save are extension settings data. Astra Deck sends those two settings to
Astra Downloader only after you turn on Send download settings in the toolbar
popup, which asks Firefox for that category. Until then a download carries the
video address and title (plus the format a menu item names, such as Download
Audio (MP3)), and Astra Downloader picks MP4 or MP3 at the best quality. Astra
Deck does not transmit telemetry, product metrics, crash reports, or diagnostic
bundles automatically.

The download-free `chromium-store` profile has no cookie, native-messaging,
download, downloader-module, or loopback capability, so its Firefox artifact
declares neither `authenticationInfo` nor `technicalAndInteraction`.

## Contact

Use GitHub issues on the Astra Deck repository for privacy questions, data
handling questions, or removal requests tied to repository-hosted content.
