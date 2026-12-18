# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P1)

### Next (P2)

- [ ] P2 Earn back the startup debt. `scripts/startup-performance-baseline.json` carries 15 ms of `acceptedRegression` on first feature paint, because the core loader and feature module stages grew from 53 and 6 ms to about 78 and 15 ms as modules went from 9 to 32. v4.113.0 took the first bite: the settings panel (about 300 KB) loads on first open and the 33 selector packs load as one file. Two steps remain. First, bench 7f69780d against v4.113.0 in one sitting on an idle machine (no emulators or Gradle daemons; loaded runs here swung 225 to 1077 ms per sample) and lower the debt by what that shows. Second, skip more feature modules whose features a default profile leaves off. `FEATURE_SETTINGS` in `scripts/generate-runtime-bootstrap.js` can only list modules with an inline fallback in ytkit.js, because the monolith builds its feature array at load. Every other module needs an off-to-on path that calls `YTKitCore.ensureFeatureModule()` and swaps in the real feature before init, the same way the settings panel loads. Then take the debt to zero and delete it.

### Later (P3)

