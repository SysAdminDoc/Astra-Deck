# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P1)

### Next (P2)

### Later (P3)

- [ ] P3: Continue peeling `ytkit.js` inline-only features (278 remaining) and split `extension/popup.js` (375 KB) and `tests/hardening.test.js` (742 KB)
  Why: Reduces monolith coupling, unblocks additional lazy feature loading, keeps `YTKit-app.user.js` safely below Greasy Fork's 2 MiB per-record limit, and makes popup UI and hardening tests maintainable.
  Evidence: `scripts/monolith-peel-baseline.json:5`, `scripts/check-userscript-size.js:4-7`, Greasy Fork code rules.
  Touches: `extension/ytkit.js`, `extension/features/*/index.js`, `extension/popup.js`, `tests/hardening.test.js`, `scripts/monolith-peel-baseline.json`.
  Acceptance: At least one high-size feature cluster per wave moves into peeled modules with `scripts/monolith-peel-baseline.json` ratcheted downward, `popup.js` panels extract into cohesive sub-modules, and `tests/hardening.test.js` splits by security/invariant domain with unchanged test coverage floors.
  Complexity: L

- [ ] P3: Localize the 581 legacy UI strings remaining in `extension/ytkit.js`
  Why: Eliminates untranslated English labels inside legacy monolith panels across the 10 non-English locales now that placeholder-baseline errors are at zero.
  Evidence: `scripts/i18n-ui-copy-baseline.json:4-6`, `docs/architecture.md:12`.
  Touches: `extension/ytkit.js`, `extension/_locales/*/messages.json`, `scripts/i18n-ui-copy-baseline.json`.
  Acceptance: Legacy UI literals are migrated to `t()` keys in batches with translations in all 11 locale files, ratcheting `scripts/i18n-ui-copy-baseline.json` count down toward `0` while keeping `npm run i18n:coverage:gate && npm run i18n:copy:gate` green.
  Complexity: L

- [ ] P3: Reclaim jsDelivr tracked-tree headroom by pruning or archiving legacy `archive/` scripts (7.40 MB)
  Why: Keeps tracked repository size safely under the 45 MB budget required for jsDelivr's 50 MB package ceiling on userscript `@require` installs.
  Evidence: `tests/userscript-cdn-package-size.test.js:3-19`, `archive/` directory holding superseded `v0.1` to `v2.1` scripts already preserved in Git history.
  Touches: `archive/`, `tests/userscript-cdn-package-size.test.js`.
  Acceptance: Legacy `v0.1` to `v2.1` scripts in `archive/` are removed from the tracked working tree (referencing their final Git commit in docs if needed), freeing ~7.4 MB of tracked-tree headroom with `npm test` passing.
  Complexity: S

- [ ] P3: Upgrade ESLint to `^10.17.0` and enable `no-undef` and `no-unused-vars` on peeled `core/` and `features/` modules
  Why: Catches undeclared-identifier typos, dead variables, and `__proto__` destructuring hazards (`no-proto` in ESLint `10.17.0`) in modern modular code without tripping over legacy monolith globals.
  Evidence: `eslint.config.js:95-97`, `package.json:126`, ESLint `v10.15.0` through `v10.17.0` release notes.
  Touches: `package.json`, `package-lock.json`, `eslint.config.js`, `extension/core/*.js`, `extension/features/**/*.js`.
  Acceptance: `eslint` upgrades to `^10.17.0`, `no-undef`, `no-unused-vars`, and `no-proto` run cleanly with zero errors across `extension/core/*.js` and `extension/features/**/*.js`, and `npm run lint` passes.
  Complexity: M

- [ ] P3: Support ordered multi-language fallback lists in `autoSubtitles`
  Why: Multilingual viewers currently must pick a single `autoSubtitleLang` value instead of an ordered preference list (for example `ja, en`) before falling back to auto-generated captions.
  Evidence: `extension/default-settings.json:260-261`, `YouTube-Enhancer/extension#1526` and `#1527`.
  Touches: `extension/core/settings-schema.js`, `extension/default-settings.json`, `extension/features/subtitles/index.js`, `extension/core/transcript-service.js`, `tests/features/subtitles.test.js`.
  Acceptance: `autoSubtitleLang` accepts a comma-separated ordered list of BCP-47 tags (preserving single-tag compatibility), selects the first available manual track in preference order before auto-generated tracks, and passes unit tests covering single-tag migration and multi-language fallback.
  Complexity: S

