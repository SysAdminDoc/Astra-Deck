# Roadmap: Astra Deck

Only incomplete, directly actionable work is kept here. Blocked work stays in `Roadmap_Blocked.md`; completed work belongs in `CHANGELOG.md`.

## Requested

## Research-Driven Additions

### Now (P1)

### Next (P2)

- [ ] P2 Earn back the startup debt. `scripts/startup-performance-baseline.json` carries 15 ms of `acceptedRegression` on first feature paint, because the core loader and feature module stages grew from 53 and 6 ms to about 78 and 15 ms as modules went from 9 to 32. Try not loading modules for features a default profile leaves off, then lower the debt to zero and delete it.
- [ ] P2 Translate the plain hide button label. `'Hide this video'` is a bare English string in three places in `extension/features/video-hider/index.js` (the title when channel blocking is off). Give it a message key in all 11 locales.

### Later (P3)

