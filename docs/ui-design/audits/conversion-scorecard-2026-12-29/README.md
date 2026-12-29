# MP03 mobile conversion scorecard visual evidence

2026-12-29; Chromium mobile emulation, DPR 1, clean synthetic profiles. Not physical Android acceptance.

Baseline: production Pages artifact for c4f79ee8bbf8472a2f803a8f2b2769e6e97fd4e1 (verified ZIP SHA-256 b8b65826c07ebaaf79f17b131861585d97696376c6d6548a7a0df87382223a01). Candidate: exact d48f70cae592afbdb28b5f64c71623d68284e398, TypeScript/Vite production build with verified corpus. Both have 8,742 files; all 8,700 master packs and all other non-app files are byte-identical. Only 12 app paths differ (five old/new bundle pairs, index and service worker). Sorted path/size/SHA-256 inventory fingerprints baseline 4991c871cb5631a50b779fc85c39682390393f3a20fc5765b18ff4e4b5f80149 and candidate 72a645ae6bfe5fd5c5fd9ab94d919afaa308c34ece4c9988d911cce2ad5ce217.

| CSS viewport | Before tab width | After tab width | All tab heights | Document width |
|---|---:|---:|---:|---:|
| 360 × 640 | 142 px | 93.33 px | 44 px | 360 px |
| 390 × 844 | 157 px | 103.33 px | 44 px | 390 px |
| 407 × 904 | 165.5 px | 109 px | 44 px | 407 px |

All tabs share the same row and top coordinate (198.5 px), names remain readable with wrapping inside targets. The original scorecard and the conversion panel were captured at the same 390 × 844 viewport. On the shortest phone the caveat can be scrolled below the unchanged auto-hiding app dock; the first check CTA is visible without scrolling. The new card reuses typography, tabs, controls and dock; active assessment reuses the existing Play board, player bars, material, clocks and menu. Active menu deliberately has no Restart or Review/export controls, and timed Undo is disabled. Focused play is available as in ordinary Play.

- [Before, first-decision scorecard](before-390.png)
- [After, conversion track](after-390.png)
- [Before-check live board](play-390.png)
- [Active game menu](menu-390.png)

Prior local focused runs passed 23 units and synthetic mobile live/backup flows; final exact head was rebuilt and visually checked, with both protected mobile gate steps passing. Exact protected desktop and full regression verification remain required before integration. This audit is self-review, not independent or physical-device acceptance.
