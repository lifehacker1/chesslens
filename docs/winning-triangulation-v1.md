# LE22 / LE06 — Winning king triangulation
[Issue #136](https://github.com/lifehacker1/chesslens/issues/136) · dot-triangulation / unknown (runtime model undisclosed) · base `b7260b786a281d65d4f3e3b7f5c594500c782e49`.

## Requirements and result
Keep the existing warning against needless triangulation (LE21, stable ID). Add a distinct original five-piece example where the same placement is reached after three White king moves with Black to move instead. Teach the shortest triangle under resistance, not a general claim that other winning moves are wrong. No games or tablebase files redistributed. New ID `triangulation-win`; all 30 existing lesson IDs, scores, backup format, shared board, dock, engine, theme, orientation and Play source remain.

Constructed by enumerating legal positions of two white pawns vs one black pawn (locked pair and nearby kings), using locally probed Syzygy WDL and DTZ via python-chess 1.11.2 and temporary Lichess 3–5 piece tables on 30 Dec 2026; independently cross-checked every ply and each legal alternative using the [Lichess tablebase endpoint](https://tablebase.lichess.ovh/standard). DTZ measures distance to a zeroing move, not checkmate. The first move is the only winning legal move. Both initial Black defensive choices tie for longest resistance. The selected line follows shortest DTZ for White and longest DTZ for Black; it does not claim unique defence.

| Position before move | Side WDL/DTZ | Selected move | Alternatives (child WDL/DTZ, opponent perspective) |
| --- | --- | --- | --- |
| `8/5p1k/5P2/6K1/7P/8/8/8 w - - 0 1` | Win 19 | Kh5 | h5, Kf4, Kg4, Kf5 all draw 0 |
| After Kh5 | Loss −18 | …Kh8 | …Kg8 win 17 (tie) |
| After …Kh8 | Win 17 | Kg4 | Kg5, Kh6 loss −20 (still win, slower) |
| After Kg4 | Loss −16 | …Kh7 | …Kg8 win 13 (shorter resistance) |
| After …Kh7 | Win 15 | Kg5 | Kh5 loss −18 (still win, slower); all six other legal moves draw |
| After Kg5 | Loss −14 | End of exercise | Black to move; either …Kg8 or …Kh8 gives White win 13 |

Final exact FEN `8/5p1k/5P2/6K1/7P/8/8/8 b - - 5 3`. Same piece placement, changed side to move, five nonzeroing plies. Shortest first move and three-step objective are deliberately distinct from a complete endgame conversion; Play vs Stockfish from the final position is available, and no win/game result credit is manufactured.

## UI and persistence
Existing lesson text, hint and status surfaces. Optional per-step hints/feedback explain draws versus winning alternatives that do not complete the shortest triangle. The displayed turn was previously fixed to the initial learner color even at the end of a lesson (reproduced with original deployed #135 Queen vs pawn on seventh after Qxe2#); use the actual shown FEN for current side to move, checkmate or stalemate, but preserve learner orientation. Restart resets the board, not prior completion. Intermediate and final Play returns match exact FEN, not piece placement alone. The new lesson is additional; backups continue referencing stable existing IDs, and progress denominator increases from 30 to 31.

[Unit](../src/learning.test.ts) · [Mobile-first browser](../e2e/learning.spec.ts) · [Backup](../e2e/backup.spec.ts). No runtime tablebase lookups or new data pack. Physical Android acceptance, broader alternate resistance and genuine full-game skill transfer remain separate. Rollback is a scoped application/content revert; no migration needed.

[Matched mobile capture and validation](ui-design/audits/triangulation-2026-12-30/README.md).

Local candidate evidence: 462 unit checks across 91 files, exact production build, three focused Learn mobile checks and unchanged backup recheck (initial transient wait recorded in audit), then four desktop checks; 100 task IDs, 481 references, eight skill entries, three worktree helper tests. Artifact fingerprint `62ff6cb320050a63a0167dc55b05a47c8d30383095f44c4f46e68a07b546586c` (8,743 paths; only 12 JS/index/service-worker paths differ from #135, all 8,713 data files and all static CSS/engine assets unchanged). Initial JS 501,450 → 502,587 raw bytes (+1,137). Self-review, protected CI and live publication not yet verified.

### Protected mobile gate repair (30 Dec, dot-triangulation / unknown)

The first protected [full run](https://github.com/lifehacker1/chesslens/actions/runs/52742827143) (308 passed, 1 failed) and [UI run](https://github.com/lifehacker1/chesslens/actions/runs/52742827057) (179 passed, 1 failed) both reached the same classroom list assertion: expected 30 rows, received 31. Unit/build and provenance passed. The new lesson was present, not a rendering regression. The missed hardcoded count in the shared classroom list test is corrected to 31 and now additionally verifies the unique triangulation row, exactly ten Rook lessons, and exclusion of triangulation under the Rook filter. Existing focus, scroll, timer, no-dropdown and overflow assertions remain unchanged. Both focused tests passed locally (mobile first, then desktop); rebuilt all 8,743 production paths with exactly the same fingerprint recorded above. No app source, timeout, retry or workflow changes. Both protected gates must rerun on the corrected head; do not merge until green.
