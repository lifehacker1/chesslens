# LE16 / MP03 — timed rook defence v1

[Issue #124](https://github.com/lifehacker1/chesslens/issues/124) · dot-rook-defence / unknown (runtime model label unavailable) · base `76d6339301eac6157653cc39c855e65f18025743`.

A first move that preserves a draw does not show whether the learner can actually defend an ending under resistance. Add two original Philidor-family five-piece positions to the existing Training scorecard, with fixed Black side, five minutes per player, Stockfish 19 Lite Master (12 depth, 2 seconds, 16 MiB hash, single CPU, one PV, cache off). Both start with a theoretically drawn position. The positions have different piece geometry, not a board symmetry or a copy of the Philidor lesson. Same nominal settings and move counts are not proof of equal difficulty for humans.

## Position evidence

Lichess Syzygy [tablebase endpoint](https://tablebase.lichess.ovh/standard), queried 29 December 2026, WDL draw and DTZ 0 for each. Child category is measured from the opponent's turn: `draw` preserves the draw, `win` loses for Black. Chess.js 1.4.0 independently replays the legal roots. No tablebase download or request at runtime.

| Form | FEN | Drawing moves | Losing moves |
| --- | --- | --- | --- |
| Before | `3k4/8/1r6/3K4/3P4/8/8/7R b - - 0 1` | b6b2 b6b3 b6b4 b6b5 b6a6 b6f6 b6g6 d8c7 d8d7 d8e7 d8c8 d8e8 | b6b7 b6b8 b6h6 b6b1 b6c6 b6e6 b6d6 |
| After | `4k3/8/2r5/4K3/4P3/8/8/7R b - - 0 1` | c6c2 c6c3 c6c4 c6c5 c6a6 c6b6 c6g6 e8d7 e8e7 e8f7 e8d8 e8f8 | c6c7 c6c8 c6h6 c6c1 c6d6 c6f6 c6e6 |

Board draws (including threefold repetition) and verified checkmate wins by Black count as held. Checkmate loss, agreement, flags, resignations and abandonment are distinct; an opponent flag is not a held board and an agreed draw cannot certify defence. The active defence assessment does not offer draw, restart, hint, undo or Review/export. The existing Play session revision, point reads, clock pause, backup and source-return behavior are reused. Reserved IDs are new and versioned; conversion IDs/settings/outcomes unchanged. Ordinary play is unchanged. No migrated storage/schema, external account or inference of rating or mastery.

The second form is not enabled until the first is finished, and an incomplete/incompatible history is not compared. Practice uses the existing Philidor lesson and returns to the correct track; practice is self-directed and is not claimed as fresh, complete or causal. The assessment overview reads the four exact timed records on demand and keeps first-move, delayed, conversion and defence outcomes separate.

## Mobile layout

Reuse the existing scorecard and actions. At 520px and below, make four assessment choices a two-by-two grid, four columns otherwise. Each is at least 44px in both dimensions; preserve the dock, theme, headers, board and existing first-move actions. Compact the timed-form wording and spacing so the small-phone primary action stays clear of the dock. Use the same 360×640, 390×844, 407×904 and 844×390 mobile-browser fixtures, followed by desktop. Physical Android is a separate gate.

Rollback is a scoped revert; attempts are ordinary saved Play records and are not deleted. Prior installed app versions can display the saved PGN as an ordinary position-practice game but do not understand the new assessment-specific UI.

[Unit](../src/rookDefenceAssessment.test.ts) · [Browser](../e2e/training-scorecard.spec.ts).

[Mobile audit and matched captures](ui-design/audits/rook-defence-2026-12-30/README.md).

## Verification

The production candidate contains 8,743 files, fingerprint `0c3043973667c4576520e03fda498e170e3939ea062053a233cf5b314b4c331f`. Compared to the actual #123 Pages artifact, only five app JS filename pairs, the CSS pair, index.html and service worker changed (14 paths). All 8,700 corpus files and all other engines/static assets are identical. The tablebase root move sets match all 19 legal chess.js moves for each form; an exhaustive eight board transforms × colour swap does not identify a symmetry.

All eight affected browser checks on the final production build passed mobile first (2.4m), then eight desktop (2.3m), including actual Black move and committed engine reply, resume and exact Philidor return, forced board repetition vs agreed draw, backup/restore including prior conversion outcomes, and bounded overview reads (four exact timed IDs on each expansion/retry, no reads while collapsed). Early local test diagnostics: corrected the expected accessible piece name to the existing `Black r`; one first-run confirm tap overlapped an engine reply save and left the confirmation visible, so the intended user-turn resignation scenario explicitly verifies the committed reply before confirming. No blanket retry, timeout weakening, or production change to shared confirmation behavior. A separate in-flight confirmation UX check remains useful.

All 432 unit tests in 88 files passed (114.9s), including the exact legal root sets, legal repetition, damaged history, flag and agreement classifications. TypeScript/Vite passed; register 94 task IDs and 452 references, eight skill entries and worktree checks passed. Independent review, hosted CI, deployment and physical Android remain distinct; this is scoped self-review only.
