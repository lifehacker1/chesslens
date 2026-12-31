# LE23: Practise verified alternative defences

30 December 2026 · [issue #138](https://github.com/lifehacker1/chesslens/issues/138) · dot-defence / unknown (runtime model label undisclosed) · base `737edc76578ce6fc155bc4552374c236938d04b7`.

## Requirement and decision

Existing [LE09](advanced-tactics-verification.md) already proves alternative opponent replies in Réti and Windmill, but the board always autoplayed the single model response. Reading the alternate solution is not equivalent to calculating it. Keep all 14 existing challenge IDs and progress formats. After solving or revealing one of these two challenges, **Practise another defence** reopens the same position with an unseen-in-this-attempt reply, cycling deterministically through the existing model and three verified alternative branches. Restart/retry restarts the selected branch, not a different opponent reply. Other challenges are unaffected. No engine change or independent rating claim.

| Challenge | Model | Additional playable defensive line |
| --- | --- | --- |
| Réti | Qd8+ Kxd8 Bg5+ Kc7 Bd8# | Qd8+ Kxd8 Bg5+ Ke8 Rd8# |
| Windmill | Rxg7+ Kh8 Rg5+ Qe5 Bxe5+ Rf6 Bxf6# | Rxg7+ Kh8 Rg5+ Qc3 Bxc3+ Rf6 Bxf6# |
| Windmill | same | Rxg7+ Kh8 Rg5+ Rf6 Bxf6# |

Every legal opponent reply at each position along the taught branches is represented and independently replayed with chess.js 1.4.0; every branch ends in mate, including the shorter rook interposition. This is not exhaustive training for every possible learner move or all 14 challenges. The selected branch owns its feedback, and incremental hints describe the actual board, not an unrelated model. A successful branch marks the challenge once; revealing a branch or a refuted move never earns a solve. Actual turn, mate, stalemate and insufficient material appear using the existing status label.

## Safety and UI

Reused Learn board/timer, ActionButton, status banner, LessonList, docks and existing preference keys. The new action is only shown when a branch ends, does not expose the upcoming defence, and restores focus to Restart on activation. Model/alternate-root support and prior saved progress remain intact. No schema, engine, source data or storage migration. Rollback: revert the scoped PR; older builds can still read both existing progress keys.

[Matched mobile capture and validation](ui-design/audits/tactic-defences-2026-12-30/README.md). Production build fingerprint `b450a908256a64299458e59e83f08fa6ef882d9d7e2f92f3bba71ee12926b8bc` (8,743 paths); exactly 12 changed app JS/index/service worker paths versus live #137. All 8,713 corpus/static CSS/engine assets unchanged; initial JS 502,587 bytes unchanged. Mobile emulation is not a physical Android test. Protected workflow and release verification remain separate.

Local candidate checks: 463 unit tests in 91 files (120.56 s), production build, 7 existing mobile skill-pack checks plus 1 focused branch test after strict-locator repair, then 8 desktop checks; 101 task IDs and 486 references, eight skills and three worktree helper tests. Self-review only; hosted full/UI/provenance gates and Pages still required. No new tests skipped or timeouts extended.
