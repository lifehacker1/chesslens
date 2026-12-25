# Anand editorial batch 1: first-pass review

Source: the frozen ten-player editorial roster and its first ten Anand
candidate IDs, Expanded v4 edition
`b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12`.
This is an AI-assisted provisional editorial review, not approved games,
new in-app lessons, or a named sparring bot. There are **10 reviewed,
0 approved**. The ten PGNs already exist in the licensed public corpus;
this evidence references exact game IDs, source links and SHA-256 of each
score, rather than duplicating PGNs. The Lichess broadcast scores are
CC BY-SA 4.0; retain their source attribution. Explanations are original.

## Evidence and limitations

* Frozen screening sample: 87 Anand-side decisions, across opening,
  middlegame and endgame (including the two existing teaching plies).
  Full Stockfish 19.0.1, single thread, 16 MiB hash, 100k nodes per root
  and recorded-move restriction. Three shallow scores are explicitly
  missing rather than incorrectly attributed to a UCI bestmove.
* Frozen deep-selection rule produces two distinct positions per game,
  including existing check-evasion lessons. Re-evaluate at 1m nodes per
  root and recorded-move restriction. All 40 searches have finite CP
  scores. Independent bounded searches can disagree in depth/evaluation
  even if they select the same move; negative apparent regret is not a
  proof of improvement over the engine.
* Independent Python replay: 2,451 shallow PV plies and 875 deep PV plies.
  The repository verifier independently loads the licensed source scores
  from the pinned v3 and v4 envelopes, checks all exact positions,
  recorded UCIs/SANs and 3,326 legal PV plies. Raw FENs with a non-capturable
  en-passant midpoint are checked against the exact prior double pawn
  push and normalized only for comparison with chess.js's legal FEN.
* Review individual games by clarity, decision quality and historical
  significance (0–2 each); the historical score identifies current
  evidence, not a ranking of the player. Event membership alone does
  not establish a title or a career milestone. A human/editorial
  approval pass and exact accepted alternatives for interactive training
  remain required. No automatic promotion from engine score.

The record deliberately includes instructive losses and successful
defence, not merely wins. For example, in Arjun–Anand the recorded
Bxd6 removes the advanced knight but does not make Black's already worse
position equal. In Anand–Sindarov, the reviewed 45.Bxd5 is paired with
the stronger continuation on the following move. Each record
contains its own evidence, context, original takeaway and approval blocker.

## Reproduce the verification

From the repository root, after dependency installation:
```sh
node benchmarks/verify-anand-editorial.mjs benchmarks/data/anand-editorial-v1
```
For a new engine run, use a separate writable directory with copied
positions/protocol and **no existing result logs**. The checked-in evidence
must remain immutable; do not overwrite it. The runners require the
pinned Full Stockfish engine/source manifest and can resume a validated
prefix, not change the selected positions or search budget.

## Local verification

Both the exact source/PV/ledger tests and all 271 unit tests (65 files)
passed. Normal production build reproduced every one of the 4,211 files
from the preceding artifact. This is evidence only: no app lesson,
catalogue or engine policy changed. Hosted verification is still pending.

## Keep the bot-training benchmark separate

A subsequent exact ordered UCI / Anand-colour overlap audit against the
existing offline research pools found three previously held-out Bundesliga
scores also in the public v4 catalogue: `KdGEuV1a`, `x1z6ZOnE`,
`rWrYh8RK`. The last is the seventh candidate in this editorial batch,
and the first two occur later in the frozen Anand queue. Do not use
these records, their derived explanations, or overlapping decisions to
fit or tune a model that will be evaluated on the corresponding protected
held-out event family. The published public replay may remain available;
the editorial review is not a training manifest or a fresh unseen benchmark.
Any future named-bot fitting must freeze separate whole-event/time splits,
deduplicate positions across them, and exclude editorial examples from
final evaluation. The older rejected benchmark is not silently rerun or
relabelled.
