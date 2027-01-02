# Contributing to Astra Deck

Thanks for your interest in contributing to Astra Deck! This guide will help you get started.

<!-- BEGIN GENERATED PROJECT FACTS -->
### Source-derived project facts

| Fact | Current source value |
| --- | --- |
| Release | `v4.132.0` |
| Runtime floors | Node `>=24`; Chrome 120+ / equivalent Chromium release; Firefox 153+ |
| Extension locales | `11`: `ar`, `de`, `en`, `es`, `fr`, `it`, `ja`, `ko`, `pt_BR`, `ru`, `zh_CN` |
| Settings schema | `583` entries across `18` categories |
| Runtime graph | `160` modules, including `65` peeled feature modules and `376` declared feature IDs |
| Selector surfaces | `35` shipped surfaces from `33` selector packs (`2` aliases) |
| Build profiles | `store-safe`, `chromium-store`, `github-full`; github-full adds 7 full-only origins |
| Themes | `7` named color themes plus `oledTheme`, `denseMode`, `tokenThemeBridge` controls |
| Compatibility modes | Desktop YouTube extension; YouTube Music excluded; bounded /embed/:id player mode; mobile browsers and YouTube Studio; userscript follows the host desktop browser |
<!-- END GENERATED PROJECT FACTS -->

## Getting Started

1. **Fork** the repository
2. **Clone** your fork locally
3. Use **Node 24+** (`.nvmrc` is included for `nvm use`)
4. Run `npm ci`
5. If you are testing the userscript build, install [Tampermonkey](https://www.tampermonkey.net/) (Chrome) or [Violentmonkey](https://violentmonkey.github.io/) (Firefox). Note: Chrome 138+ moved the "Allow User Scripts" toggle to a per-extension control; fresh Tampermonkey installs default OFF and must be enabled manually under `chrome://extensions` → Tampermonkey → Details

> **New contributor?** Start with [docs/architecture.md](docs/architecture.md). It walks the four moving parts (MV3 extension, userscript, Astra Downloader, popup), end-to-end data flow on a watch page load and a download, where things live, the five trust boundaries, conventions, and a worked example of adding a CSS-only feature.

## Project Structure

```
Astra-Deck/
  extension/           # MV3 extension source
    core/              # Shared runtime utilities (env, storage, styles, url,
                       #   page, navigation, player)
    _locales/          # WebExtension i18n catalogues (11 bundled locales)
    ytkit.js           # Main feature/content-script runtime (ISOLATED world)
    ytkit-main.js      # MAIN-world bridge (codec filter, quality forcer)
    background.js      # Service worker (fetch proxy, downloads, broadcasts)
    popup.*            # Toolbar popup UI (only extension surface;
                       #   options.html / options.js retired in v3.19.0)
    manifest.json      # MV3 manifest
    default-settings.json  # Auto-generated catalogue (don't hand-edit)
    settings-meta.json     # Auto-generated SETTINGS_VERSION pin
  # The Python/Flask + PyQt6 download companion lives in its own
  # repository: https://github.com/SysAdminDoc/AstraDownloader
  build-extension.js   # Canonical packager for Chrome/Firefox/userscript artifacts
  tests/               # Focused Node-based verification (npm test)
  scripts/             # check-versions, check-i18n, audit-storage,
                       #   audit-popup-a11y, check-contrast,
                       #   build-selector-fixtures, generate-locales,
                       #   extract-i18n-keys, custom ESLint rules
  userscript/host.js   # Userscript host: the GM_*-backed stand-in for
                       #   chrome.* that runs the extension's own files
  YTKit.user.js        # Generated userscript (legacy filename kept for a
                       #   stable @updateURL): header, build data and
                       #   userscript/host.js. Never hand-edit.
  YTKit-{core,features,app}.user.js
                       # Generated @require libraries holding every
                       #   extension file. `node sync-userscript.js`
                       #   writes all four; check-userscript-drift fails
                       #   when they don't match extension/.
  YT_Reaction_Spammer.user.js  # Standalone live-chat reaction spammer
  theater-split.user.js        # Standalone theater split userscript
  CHANGELOG.md         # Public version history
  HARDENING.md         # Cumulative hardening audit log
  ROADMAP.md           # Working roadmap (Now / Next / Later)
```

## Architecture

The repo ships an MV3 extension, and the userscript is built from the same files, so there is one implementation to change. After editing anything under `extension/`, run `node sync-userscript.js` and commit the regenerated `YTKit*.user.js` files with it. Most feature logic lives in `extension/ytkit.js` and follows the feature object pattern:

```javascript
{
    id: 'featureName',
    name: 'Human Readable Name',
    description: 'What this feature does',
    group: 'Category',        // Appearance, Playback, Interface, etc.
    icon: 'lucide-icon-name',
    init() { /* activate */ },
    destroy() { /* clean up */ }
}
```

The icon name has to exist in `extension/core/icons.js`. If it doesn't, copy the glyph from [Lucide](https://lucide.dev) into that map. `tests/icon-coverage.test.js` fails on a name the map doesn't have, because the panel would otherwise draw the settings gear in its place.

### Key patterns:
- **CSS-only features**: Use `cssFeature()` factory
- **DOM observation**: Use `addMutationRule()` / `removeMutationRule()`
- **SPA navigation**: Use `addNavigateRule()` / `removeNavigateRule()`
- **Settings storage**: Use `StorageManager.get()` / `StorageManager.set()`
- **Extension packaging**: Use `build-extension.js` rather than ad-hoc zipping
- **Generated catalogs**: the build writes `default-settings.json` from `extension/core/settings-schema.js` and `settings-meta.json` from `ytkit.js`. Don't edit either by hand.

## Adding a Feature

1. Add the setting to `SETTINGS_SCHEMA` in `extension/core/settings-schema.js` with its category, risk, profile, scope and `since` version. The schema is where a setting is defined. `npm run check:settings` lists anything it disagrees with.
2. Give it the same default in `settingsManager.defaults` in `extension/ytkit.js`. The build stops if the two drift apart.
3. Write the feature object with `init()` and `destroy()`. Small features still sit in the feature list in `ytkit.js`. A bigger one gets its own module in `extension/features/<name>/index.js`, listed with the other runtime modules in `extension/manifest.json` (then run `npm run generate:runtime-bootstrap`), and `ytkit.js` keeps a small stand-in for when that module can't load.
4. Add `feature_<id>_name` and `feature_<id>_desc` to every locale in `extension/_locales/`.
5. `destroy()` has to remove every listener, observer and element `init()` added. Turn the feature on and off a few times to check.
6. Regenerate what the checks compare against: `npm run generate:settings-reference`, `npm run project-facts`, `npm run i18n:coverage` and `node sync-userscript.js`. The setting counts pinned in `tests/hardening.test.js`, `tests/project-facts.test.js`, `tests/settings-reference.test.js` and `tests/storage-size-audit.test.js` move with the schema.

## Verification

Run these before sending changes:

```bash
npm test
npm run check
npm run build
```

`npm run release:prepare` runs the test suite itself, between `npm run check`
and the browser smoke lanes, so a unit regression stops a release in seconds
instead of after a full smoke pass. This repository ships no CI and no git
hooks by policy, so those two commands are the only thing that runs the suite.

For YouTube DOM drift or refreshed MHTML captures, follow
`docs/selector-fixture-workflow.md` before changing selector canaries.

### Windows / UNC checkouts

`npm run <script>` fails on a checkout served from a UNC path
(`\\host\share\...`, e.g. a mapped VMware/SMB share) with
*"CMD.EXE ... UNC paths are not supported. Defaulting to Windows directory."*
This is a `cmd.exe` limitation. It refuses any working directory on a UNC
path, and it affects every npm script, not just one. Two workarounds:

- **Map the share to a drive letter** and work from there
  (`net use Z: \\host\share`), or
- **Run the tools directly with Node/bash**, which handle UNC paths:
  ```bash
  node --test tests/*.test.js tests/features/*.test.js
  node ./node_modules/eslint/bin/eslint.js extension/background.js extension/popup.js extension/core/*.js extension/ytkit.js
  ```

Do not commit an `.npmrc` `script-shell` override to "fix" this. It would
force a shell that does not exist on other contributors' machines.

## Build and check commands

```bash
npm run build                             # Build store-safe + Chromium-store + GitHub-full artifacts
npm run build:userscript                  # Include userscript, SBOM, manifest, and SHA256SUMS
npm run check:zero-ads                    # Validate the static rule contract and packaged manifest
npm run smoke:zero-ads:live               # Cold-load desktop YouTube and verify blocked requests + collapsed shells
npm run smoke:main-bridge:live            # Check on live YouTube that page-context features get their settings and a page can't forge them
npm run smoke:a11y                        # Check real extension pages plus controlled locale and accessibility states
npm run visual:popup                      # Compare the real popup against saved baselines in Chromium and Firefox, light and dark
npm run smoke:live-chat                   # Open a current YouTube live-chat frame and verify Astra attached
npm run smoke:firefox                     # Prove Firefox DNR, shell collapse, search, and SPA player behavior
npm run smoke:userscript-managers         # Install and exercise YTKit in real Tampermonkey + Violentmonkey builds
npm run smoke:userscript-managers -- --browser chromium # The same with Tampermonkey in Chromium, Allow User Scripts on
npm run smoke:private-window              # Use Watch Feed and bookmarks in real private windows and check regular storage and cookies stay untouched
npm run smoke:companion:live              # Press Download on a short video against the Astra Downloader installed here and follow it to Complete
npm run release:browser-smokes            # Run Chromium, live-chat, Firefox, and userscript-manager release gates
npm run smoke:settings-overlay -- --desktop-only # Verify every extension settings destination at desktop sizes
npm run smoke:settings-userscript         # Verify every userscript settings destination at desktop sizes
npm run release:prepare                   # Check + desktop browser gates + build + readiness
npm run release:prepare:no-crx            # Same release gates, without any CRX or maintainer key
npm run release:sbom                      # Regenerate build/astra-deck-npm-sbom.cdx.json
npm run release:manifest                  # Regenerate release-manifest.json + SHA256SUMS
npm run release:readiness -- --require-pass # Generate release readiness JSON/Markdown
npm run release:health                    # Gate manifest, selectors, startup, and real-DOM smoke
npm run release:channels                  # Validate the checked-in channel ledger
npm run release:promote -- --channel userscript # Promote only after release:health passes
npm run release:rollback -- --channel userscript # Restore the recorded artifact without rebuilding
npm run release:verify-digests -- --tag vX.Y.Z # Compare uploaded asset digests after release upload
node build-extension.js --profile store-safe
node build-extension.js --profile chromium-store
node build-extension.js --profile github-full
node build-extension.js --bump patch      # Bump and build
node build-extension.js --bump minor --with-userscript
```

The live browser checks run at desktop sizes and need network access, Firefox and
`geckodriver` on `PATH` (or `FIREFOX_PATH` / `GECKODRIVER_PATH`). They use
throwaway profiles and never touch your own. The userscript manager check
downloads only the add-ons pinned in `scripts/userscript-manager-fixtures.json`
and compares each one's size and SHA-256 before it installs anything. It
currently passes with Violentmonkey 2.47.0 and Tampermonkey 5.5.1 in Firefox.
With `--browser chromium` it gets Tampermonkey 5.5.1 from the Chrome Web
Store's update service instead, turns on its **Allow User Scripts** switch the
way a user does and runs the same checks. That lane needs a browser that still
loads unpacked extensions from the command line, so point `CHROMIUM_PATH` or
`--chromium` at Chromium or Chrome for Testing (Playwright's copy works).
Branded Chrome 137 and later ignores `--load-extension`, so the lane skips it
and moves on to Edge, which still loads it.
The store only serves its newest build, so a SHA-256 failure there usually
means Tampermonkey shipped an update and the pin needs refreshing.
The Chromium ad check tries each installed browser in turn and reports the ones
it had to skip.

`node scripts/smoke-experience-live.js --browser <chromium-path>` drives the
sidebar, feeds, comment menus, divider drags and narrow layouts in both themes.
The subscriptions page needs a sign-in, so the signed-out run checks those
layouts with public videos.

### CRX files and the signing key

`npm run build` is safe to run without a key. It signs the CRX files with a
temporary one that isn't kept. A build that bumps the version or includes the
userscript needs the maintainer's key, from `ASTRA_CRX_KEY_PATH`, the default
`%LOCALAPPDATA%\Astra-Deck\keys\ytkit.pem` or
`node build-extension.js --crx-key <path>`.

Releases normally skip the CRX, because installing one yourself only works on
Linux. `--no-crx` (or `ASTRA_SKIP_CRX=1`) builds everything else and needs no key:

```bash
npm run release:prepare:no-crx                       # Build, SBOM, manifest and readiness
node build-extension.js --with-userscript --no-crx   # The build on its own
```

### What a build leaves behind

`build/` ends up with these. The `.crx` files are only there when the build ran without `--no-crx`.

- `astra-deck-chromium-store-chrome-v*.zip` (download-free Chrome Web Store / Edge posture)
- `astra-deck-chromium-store-firefox-v*.zip` + `.xpi`
- `astra-deck-store-safe-chrome-v*.zip` + `.crx` (companion-capable self-hosted posture)
- `astra-deck-store-safe-firefox-v*.zip` + `.xpi`
- `astra-deck-github-full-chrome-v*.zip` + `.crx` (AI, local companion, optional self-hosted Cobalt)
- `astra-deck-github-full-firefox-v*.zip` + `.xpi`
- `astra-deck-store-safe-firefox-amo-v*.zip`, only with `--amo-listed` (or
  `ASTRA_AMO_LISTED=1`). It's the store-safe Firefox package without the
  self-hosted `update_url`, the one to upload as a listed AMO version. Never
  attach it to a GitHub release, since installs from it wouldn't update.
- `ytkit-v*.user.js` (with `--with-userscript` / `npm run build:userscript`)
- `astra-deck-npm-sbom.cdx.json`, `release-manifest.json`, and `SHA256SUMS`
- `release-readiness/release-readiness.json` and
  `release-readiness/release-readiness.md` after `npm run release:readiness`
- `release-health.json` after `npm run release:health`. Promotion refuses a
  failed or stale one

`release-channels.json` records the current, last good and rollback file for
every extension build plus the userscript. A promotion checks the manifest hash
and the file's digest before it moves anything. If a release goes wrong after
it's published, `npm run release:rollback -- --channel <id>` points the channel
back at the stored file without rebuilding it. Leave out `--channel` to roll
back all of them.

Astra Downloader is built and released from
[its own repository](https://github.com/SysAdminDoc/AstraDownloader).
`npm run release:readiness` fails if `AstraDownloader.exe` is in `build/` or in
the release manifest.

## Dev Scripts (Manual, Not in `npm run check`)

The `scripts/` directory holds two manual generators that are
intentionally not wired into `package.json` because they're run on
demand, not on every commit:

- **`scripts/_gen-schema.js`:** One-shot ROADMAP to settings-schema
  re-generator. Re-extracts the per-category schema embedded in
  `ROADMAP.md §Full Per-Toggle Settings Schema` and emits a draft
  `extension/core/settings-schema.js`. Used to re-validate the
  canonical schema against the ROADMAP narrative when either changes
  significantly. The repo's working source-of-truth is the existing
  `extension/core/settings-schema.js`; this script is the
  re-derivation path.
  - Run: `node scripts/_gen-schema.js`
  - When to run: after a meaningful ROADMAP schema-section edit, or
    when sanity-checking the schema after a large refactor.

- **`scripts/generate-locales.js`:** Translation-table to locale-file
  generator. Reads `extension/_locales/en/messages.json`, applies the
  inline per-locale translation tables embedded in the script, and
  writes `extension/_locales/<lang>/messages.json` for every non-EN
  locale (de, es, fr, it, ja, ko, pt_BR, ru, zh_CN). Brand names
  (Astra Deck, Astra Downloader, DeArrow, SponsorBlock, YouTube) and
  technical formats (MP4, M4A, VP9, AV1, H.264, TrustedTypes, ETA)
  are intentionally preserved as English.
  - Run: `node scripts/generate-locales.js`
  - Gate: `node scripts/generate-locales.js --check` writes nothing and fails
    if a rerun would change a committed string. A string proofed straight in a
    locale file goes in `PROOFED_KEY_TRANSLATIONS` too, along with the English
    it translates, so the entry stops applying when that wording changes.
  - When to run: after adding new EN strings to
    `_locales/en/messages.json` (extend the translation tables first,
    then re-run); reviewers should treat the generated locales as
    machine-authored and queue native-speaker proofing.

- **`npm run i18n:coverage` / `npm run i18n:coverage:warn`:** Locale
  proofing report. Refreshes `docs/i18n-coverage.md`, separates exact
  do-not-translate brand/technical matches from unresolved
  identical-to-EN placeholders, and lists the per-locale
  `feature_*_(name|desc)` proofing queue with sample keys.
  - Run: `npm run i18n:coverage`
  - Warning run: `npm run i18n:coverage:warn`
  - When to run: after any locale or feature-copy change. Native-speaker
    patches should update the locale's translation table, preserve exact
    reviewed brand/technical terms, run the generator, then refresh the
    coverage report.

- **`npm run i18n:proofing-export`:** Translator handoff export. Writes
  per-locale CSV files plus `index.json` under ignored `build/i18n-proofing/`
  with one row for each unresolved feature name/description placeholder.
  Translators fill `proposed_translation` and `notes`; accepted entries are
  then ported back into `scripts/generate-locales.js` or
  `extension/_locales/zh_CN/messages.json`. Formula-like CSV cells are
  neutralized before escaping so the generated files can be opened in
  spreadsheet tools for review.
  - Run: `npm run i18n:proofing-export`
  - Optional: `node scripts/export-i18n-proofing.js --locale de --output-dir <path>`

## Code Style

- Avoid new dependencies unless they solve a clear, high-value problem
- Use `cachedQuery()` for frequently accessed DOM elements
- Use `DebugManager.log()` for debug output
- Always clean up in `destroy()` -- no leaked listeners or DOM nodes
- Follow existing indentation (4 spaces)

## Submitting Changes

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes
3. Run `npm test`, `npm run check`, and `npm run build`
4. Test thoroughly on YouTube (watch page, home, search, channels)
5. Commit with a clear message
6. Push and open a Pull Request

## Security Reports

Do not use public issues for vulnerabilities, suspected signing-key exposure,
private logs, exploit chains, or credential material. Use the private reporting
path in [SECURITY.md](SECURITY.md) so the report can be triaged before public
disclosure.

## Reporting Bugs

If one feature broke, open the toolbar popup, find it under **Feature health**
and pick **Check for a fix**, then **Report this**. It shows you the report
first and opens a GitHub form with it filled in.

Use the [Bug Report template](https://github.com/SysAdminDoc/Astra-Deck/issues/new?template=bug_report.md)
for non-sensitive bugs and include:
- Browser + version
- Userscript manager + version
- Astra Deck version
- Steps to reproduce
- Console errors (F12 > Console)

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
