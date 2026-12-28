# Learn move-strip enlarged text (UI-01)

[Issue #81](https://github.com/lifehacker1/chesslens/issues/81) · LE12 / IF04 · baseline `0163f5b`.

## Reproduction and decision

Open Learn → Openings → Italian Game → Study line, navigate to `2… Nc6`, apply 200% root text size. In touch-enabled Chromium emulation at 360 × 640 (DPR 1, fresh browser, default appearance and board), the current chip is 82 CSS px wide but its text is 86.81 px wide. Its contents overflow the button by 7 px, crowding adjacent move labels. The same overflow was reproduced at 390 × 844, 407 × 904 and 844 × 390. Document width itself remains correct, so a page-overflow assertion would not detect this defect.

| Matched 360 × 640, 200% | Before | After |
| --- | --- | --- |
| Screenshot | [Baseline](360x640-baseline.jpg) | [Candidate](360x640-after.jpg) |
| Current chip width | 82 px | 120 px |
| Actual text width | 86.81 px | 86.81 px |
| Horizontal overflow | 7 px | 0 px |
| Dot-to-chip center offset | 0 px | 0 px |
| Board and control-row origin | Same | Same |

At normal text size the width stays 82 px, with the same 44 px control height and board position. Use a rem-aware shared chip size, cap it at the available track width and allow wrapping only when necessary. The entire selected move stays readable; labels scroll horizontally, not as a separate vertical list. No JS, board sizing, move data, scoring, haptics, storage, theme choice or dock behavior changes. Revert the scoped CSS to roll back; no data migration is involved.

Regression: `e2e/master-openings.spec.ts` verifies every label's rendered text bounds, current chip visibility, center-marker alignment, normal/enlarged text, 360/390/407 portrait and landscape rotation, plus Home/End/ArrowLeft navigation. Existing shared-board tests retain exact Review handoff, docking, Max board, offline and lesson-state coverage. Physical Android text scaling and touch remain separate; this does not complete LE12 or IF04.

Local candidate checks: build passed; 370 unit tests (77 files), 20 focused mobile checks, then 20 focused desktop checks passed. The focused set covers opening study/drill, shared Learn controls, Championship training and portrait layout. The new test passed separately before the full focused mobile run (counted once). Corpus verification reused all 8,700 immutable files, which also match the baseline deployment byte-for-byte. Full protected CI and exact Pages verification remain release gates.
