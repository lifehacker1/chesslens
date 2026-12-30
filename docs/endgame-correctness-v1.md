# LE21 / LE06 — Endgame lesson correctness (v1)

[Issue #134](https://github.com/lifehacker1/chesslens/issues/134) · Owner dot-endgame-verifier / model unknown (exact label unavailable) · base `53274d9e27ddcc543a86e1da92dd3a7d6f438902`. Self-review; no historical data acquisition. Thirty existing original diagrams were tested with chess.js 1.4.0 and, for at most seven pieces, the [Lichess Syzygy tablebase endpoint](https://tablebase.lichess.ovh/standard) on 30 December 2026. WDL is from the side to move; a child loss preserves a learner win. DTZ is distance to a zeroing move, not mate or human difficulty. The existing legality test checked only that moves could be played; chess.js FEN syntax validation does not reject the side not to move already being in check.

## Findings and decisions

| Lesson | Original evidence | Correction / acceptance |
| --- | --- | --- |
| Queen vs pawn on seventh | White to move while Black king is already in check; tablebase 400 | Queen c2 instead of d2; Qxe2# legal mate, root win DTZ 1 |
| Opposite-color bishops blockade | White bishop f4 already checks black king; tablebase 400; square colors reversed | Bishop e3, dark-square blockade, Bf4+ Ke6 Be3 all draw |
| Queen vs c-pawn stalemate | Black to move when White king on d1 is in check from c2; tablebase 400; sequence did not show stalemate | Original replacement K h5/Q c4 vs K b1/P c2, Black to move; Ka1 Qxc2 is actual stalemate |
| Square of pawn | Kd5 draws; accepted Kd4 loses (child win for White), and canonical following move d5c6 impossible from d4 | Only Kd5 accepted, every scripted reply draws through capture of promoted queen |
| Key squares | Kd6 and Ke6 both win | Both retained with identical legal Kd8/e5 reply path, all child WDL preserved |
| Philidor rear checks | Rb1 loses to best play; Rh8+ wrongly gives draw back | Rb2/Rb3/Rb4 draw; Rh8+ Ke7 leaves draw for all three, rank-two title; exact alternate return |
| Triangulation | Kd5/Kb5 change win to draw, scripted opponent blunder restores win | Kd6/Kb6 preserve win. Teach explicitly when **not** to triangulate; genuine winning triangulation still needed |
| Trebuchet | Original root and Kd4 both draw, no forced win | True reciprocal zugzwang: White Kg5/e4 vs Black Kd4/e5, Kf5 uniquely wins. Position after Kf5 loses for either side to move. Kc5 Kxe5 preserves win |
| Lucena full bridge | Original f7 king and truncated line preserve win through Kc6, but after Rc2+ Kd5 draws; Rd4 then captures cannot recover | Shift king to g7, extend from existing bridge all the way to promotion. Root win DTZ 7, all 13 plies preserve WDL (not necessarily the only or longest defence). |
| Same-color bishops | b7 is a light square, no permanent pawn freeze proved | Correct square color and qualify the strategic point, not a forced result. |

## Root inventory

For seven-piece roots, original unchanged or corrected position WDL and representative accepted **child** WDL. A draw or a weaker result in a specific-motif demonstration is not mislabeled as best play. Dynamic mate accepts actual checkmates only. All accepted first moves and scripted paths are independently replayed and the non-moving king cannot start in check.

| Lesson ID | Root | Accepted child | Objective |
| --- | --- | --- | --- |
| opposition | win | loss | Specified motif |
| passed | draw | draw | Passed-pawn demonstration, drawn |
| rook | win | loss | Specified motif |
| queen-mate | win | loss (mate) | Specified motif |
| rook-mate | win | loss (mate) | Specified motif |
| underpromotion | win | draw | Specific knight check, not best move |
| king-support | win | loss | Specified motif |
| rook-cutoff | win | loss | Specified motif |
| lucena | win | loss | Specified motif |
| philidor | draw | draw | Specified motif |
| bishop-knight | draw | draw | Fork demonstration, drawn |
| queen-seventh | win | loss | Qxe2# |
| distant-opposition | draw | draw | Bare-king geometry, drawn |
| triangulation | win | loss | Do not lose the win: two key squares |
| breakthrough | 8 pieces | not tablebase-verified | Scripted motif |
| wrong-bishop | draw | draw | Specified motif |
| square-of-pawn | draw | draw | Catch the pawn |
| key-squares-sixth | win | loss | Two winning sixth-rank choices |
| outside-passer-decoy | win | loss | Specified motif |
| trebuchet-zugzwang | win | loss | Mutual zugzwang |
| lucena-full-bridge | win | loss | Bridge to promotion |
| philidor-back-rank-switch | draw | draw | Three equivalent rear-check choices |
| vancura-defence | draw | draw | Specified motif |
| short-side-defence | draw | draw | Specified motif |
| active-rook-invasion | 8 pieces | not tablebase-verified | Scripted activity |
| opposite-bishops-fortress | draw | draw | Dark-square blockade |
| opposite-bishops-two-targets | win | loss | Specified motif |
| same-color-fix-pawns | 8 pieces | not tablebase-verified | Specific strategic move |
| dominate-rim-knight | draw | draw | Specified motif |
| queen-stalemate-corner | draw | draw | Actual stalemate |

Lucena verified original constructed line: `3K4/3P2k1/8/8/7R/8/r7/8 w - - 0 1`, Kc7 Rc2+ Kd6 Rd2+ Kc6 Rc2+ Kd5 Rd2+ Rd4 Rxd4+ Kxd4 Kf7 d8=Q. Child DTZ: −12, 11, −10, 9, −10, 5, −4, 3, −2, 1, −2, 1, −10. For the corrected trebuchet root `8/8/8/4p1K1/3kP3/8/8/8 w - - 0 1`, Kf5 is the sole winning legal move. Both turns of `8/8/8/4pK2/3kP3/8/8/8` are losses for the side to move (DTZ −2). No runtime network requests, tablebase downloads or engine changes. The three eight-piece examples have legal replays, but no exhaustive WDL or resistance certification. Do not imply a complete championship endgame curriculum.

## Compatibility

All 30 lesson IDs and prior completion records retained; no schema, backup, data or assessment format changes. A Play handoff from any current valid canonical or equivalent branch resumes the exact FEN after the scripted reply. A stale/invalid source from a corrected lesson safely restarts the lesson from its new validated root, with a clear message; the saved practice game itself is untouched. No fabricated continuation or user game rewrite. The fixed timed assessments use distinct unchanged positions and remain independent. Rollback is a scoped code/content revert, not a storage migration. UI uses existing board, timer, controls, promotion picker, dock and styling.

[Unit regression](../src/learning.test.ts) · [Mobile and desktop regression](../e2e/learning.spec.ts) · [Timed scorecard routes](../e2e/training-scorecard.spec.ts). Physical Android acceptance and broad endgame alternative-resistance coverage remain separate.

[Matched mobile capture and test results](ui-design/audits/endgame-correctness-2026-12-30/README.md).
