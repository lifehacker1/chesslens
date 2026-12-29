# LE14 — full-game sparring

Baseline: exact integrated #120 commit `38b1b2008388b5ae99ab137cb57c9fa3b41e2878` built locally while Pages was running; candidate adds a secondary Play full game action beside existing Replay full game. Both captures are local production builds; no physical-device or deployment claim. Browser: mobile Chromium, 1× DPR, default theme and synthetic Lasker–Capablanca opening lesson.

[Matched phone screenshots](comparison.jpg) centered on the action row. Four actual rendered viewports, CSS pixels:

| Viewport | Board width before → after | Existing checkpoint Play button width × height before → after | New two actions |
|---|---:|---:|---|
| 360×640 | 218 → 218 | 100×44 → 100×44 | 154×44, 178×44, wrap |
| 390×844 | 344 → 344 | 100×44 → 100×44 | 154×44, 178×44 |
| 407×904 | 361 → 361 | 100×44 → 100×44 | 154×44, 178×44 |
| 844×390 | 440 → 440 | 104×44 → 104×44 | 154×44, 178×44 |

Both new-row actions center-hit correctly on all four widths, label and document horizontal overflow zero. Existing checkpoint action and board geometry are unchanged. Reused ActionGroup and ActionButton; no CSS, board or dock changes. Current clock selection is visible in the secondary Play full game label; no extra menu or duplicate board. Actual full-game practice uses the original initial position and preserves the exact selected checkpoint as return anchor, including after a reveal. It does not credit any historical solve or imply the engine mimics a GM.

Physical Android and broader tournament progression remain open.
