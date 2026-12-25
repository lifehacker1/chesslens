# Anand coaching: turn an advanced pawn into a threat

Implemented and deployed on the live v5 catalogue and persistent-calendar base.
Use the exact existing licensed Anand – Nikita Petrov score, FIDE World
Team Rapid 2026, [Lichess broadcast lkZJ8nmn](https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-rapid-matches-11/round-6/SS4fknq6/lkZJ8nmn),
played 18 June 2026. Exact public v4 score SHA
`2a26d6ab8099d16082eabfd6ba76e6693d500ff11b1c25b1f13a07f2259fbda3`;
the game and metadata are preserved by v5. Source CC BY-SA 4.0.
No new bulk score or named sparring bot.

Two connected positions:
- Before 39.Qxe5 (ply 76): exchange queens, then Black's actual ...dxe5
  creates the d5 passed pawn. Both fixed MultiPV6 searches prefer Qxe5
  by a wide finite evaluation margin (root +282/+420 CP; next candidate
  -182/-170). Teach why the central pawn is dangerous.
- Before 40.Ng4 (ply 78): actual Anand played Ng4; the two same-depth
  complete MultiPV6 searches prefer d6 (+303/+302 vs Ng4 +185/+157),
  gaining tempo against the c7 rook. Both are instructional, but d6 is
  an **engine-preferred alternative**, not a fabricated recorded game
  move. The original game is a White win. The lesson accepts the
  stronger d6 alternative and labels Ng4 as the historical move, not
  "correct" just because a GM played it. Exact Review handoff returns
  to the source position/move. No false unique-proof claim.

Pinned Stockfish 19.0.1 single-thread Full, Hash16, 1m and 2m nodes at
each position, exact complete MultiPV6 frame matching bestmove;
30CP near-best gate at both budgets, all 474 continuation plies replayed
independently. Data-only evidence tracks each budget and scores. It is a
bounded analysis, not a proof of objective uniqueness. Move discussion
uses the actual PGN; no synthetic annotated variations inserted into it.

Reuse standard MasterGameChallenge, same board and horizontal move
strip, menu and dock behavior; no new bespoke page. Progress is lesson
completion only. A separate improvement assessment should compare
unseen passed-pawn timing / conversion positions before and after coaching
with matched clocks, reject mirrors and near-duplicates, record hints and
time separately, and avoid conflating exact game recall with transfer.

Local prototype verification on the pre-v5 source base: six focused unit
tests across the new and existing Anand/Carlsen coaching modules, normal
production build with all 4,211 files including prepared engine assets,
and focused phone-emulated portrait/landscape browser test followed by
desktop both passed. The complete tested output SHA manifest matched
after both. This is an unpublished separate implementation; rebase
against the actual released catalogue and rerun its full unit,
mobile-first/desktop and hosted/public checks before publishing.


## Integrated local release evidence

Rebased onto the verified calendar release `fc921884b22ff9deeb6139a2ca04c8566bbbaa1b`,
preserving the existing Review-analysis-stop helper and every prior browser
assertion. All 277 unit tests in 67 files and the normal production build
passed; the exact 6,335-file v5 corpus was verified and reused. All 35
distinct mobile-first and 35 distinct desktop checks passed on the same
production artifact, with exact before/after manifest comparison.
The mobile case uses 360×640, 390×844, 407×904 and 844×390, preserves the
historical continuation through rotation, and hands off to Review at ply 78.
Both actual and stronger alternative moves are explicitly distinguished.
Cloud process detach/resume retained passing tests by exact test title and
source address; no failed tests, skips or weakened timeouts were introduced.
Physical Android and measurable improvement on fresh positions remain separate acceptance gates.

## Hosted and public verification

[Pages run 51782960182](https://github.com/lifehacker1/chesslens/actions/runs/51782960182)
for commit `5126821b2892a5a75921ae94df3a367a25fc3afb` succeeded on 25 December
2026. All 277 unit tests in 67 files, 182 mobile-first browser checks and
179 desktop checks passed (three mobile-only skips). The reviewed 6,335-file
V5 corpus was verified and reused, the tested production artifact remained
unchanged, and deployment succeeded. Published JavaScript SHA-256
`a9fa841a37cc03cbaff228cee6c0f924b3238f1627ca42b7614ee937478f14e4`
and CSS SHA-256
`1b10e0ced430fc13596451002b1f77007651219fd7032117880242799fe2b6a4`
matched the tested bytes. All six public catalogue pointers and sampled
immutable scores/profile data were independently fetched and verified.
Physical Android and fresh-position transfer are separate acceptance gates.
