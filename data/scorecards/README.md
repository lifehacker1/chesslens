# Rook-ending scorecard v1

Six original composed positions, distinct even under board symmetries and
color swapping. None is taken from the practice lesson. Each before/after
pair shares the same objective, piece material, side to move, time allowance,
and number of accepted moves. The number of legal candidates is comparable
within a pair, not an empirically calibrated difficulty claim.

| Objective | Legal candidates (before / after) | Accepted |
| --- | ---: | ---: |
| Keep the win while in check | 5 / 3 | 1 each |
| Save the draw against a passer | 19 / 19 | 2 each |
| Keep the win by coordinating king, rook and passer | 20 / 22 | 5 each |

`rook-v1-syzygy.json` records the exact [Lichess tablebase](https://github.com/lichess-org/lila-tablebase#http-api)
categories returned on 19 December 2026. For a winning position, accept
every move leaving the opponent a tablebase loss; for a drawn position,
accept every move retaining a draw. `b` lists legal SAN and child outcome
(from the opponent’s perspective); `a` lists accepted UCI, SAN and DTZ,
`c` is the root position category and `n` is the legal count. The game
scores locally from the checked-in move keys; no tablebase request is
made during assessment. This is a short first-decision assessment,
not a full play-out, rating estimate or claim of coaching effectiveness.
