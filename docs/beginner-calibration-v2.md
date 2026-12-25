# Beginner v2 independent calibration — 25 December 2026

A prospective, **offline-only** easier opponent candidate. Current Casual,
Club, Master and Max production settings are unchanged. No Elo estimate,
grandmaster identity mimic, or claim of an easier experience on a real
Android device.

## Frozen policy and data

After the shallower v1 probe unexpectedly beat Casual, v2 kept the same
Lite depth 4 / 250 ms search as Casual. It searches 16 candidates instead
of 8 and selects the largest strictly positive same-depth legal non-mate
loss up to 750 CP, instead of Casual's 400 CP bound; root mate and ordinary
best fallback are preserved. Ties use engine rank then UCI. The exact
production source/Stockfish 19.0.1 binaries and bundled policy were pinned
before running. This is a deliberately weaker candidate, not simulated
human rating or a trained model.

Both [development plan](../benchmarks/data/beginner-probe-v2/plan.md)
and [independent holdout plan](../benchmarks/data/beginner-probe-v2/holdout-plan.md)
were frozen before their corresponding evaluations. The 12 August
development positions and distinct 12 November holdout positions are
from the previously anonymized, CC0, rating-banded sample. Two per
phase × side, finite root |CP| ≤ 100; original four presets and human
used for the exclusion of whole unstable rows. Candidate outcome did
not influence holdout start selection. Both color assignments were
tested on each position, identical 3+2 simulated search elapsed clocks,
140-ply cap. No tuning on November observations.

## Actual results

| Independent match set | Casual checkmates | Beginner wins | Draws | Unresolved cap | Flags | Legal plies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fresh August development | 21 | 0 | 2 | 1 | 0 | 1670 |
| Locked November holdout | 22 | 0 | 2 | 0 | 0 | 1161 |

Both passed the fixed gate: at least 14 Casual wins, at least one
Beginner nonloss, no more than six unresolved, no candidate flags,
and candidate p95 search latency ≤150 ms in cloud. Beginner
median/p95: 10/37 ms development and 12/52 ms holdout; Casual
7/22 and 9/35 ms. Candidate maxima 290/251 ms; averages or p95
are not hard limits, and cloud timing does not establish phone timing.
Exact terminal FENs and every move independently replayed with
python-chess, then checked by repository tests with chess.js.

The candidate is substantially weaker than current Casual in these
particular controlled conditions. It is **not** established that it is
enjoyable or suitable for actual beginners. No app setting or saved game
behaviour changed; a new level, if accepted after a separate real-device
novice playtest, should preserve Casual and all old stored strength IDs.

## Locked single-position evidence

All 96 November positions and 576 legal human/policy decisions verified.
The same Full Stockfish 200,000-node reference/restricted protocol was
used. Finite CP loss is estimated (negative clipped to zero only in
the reported median/tail); mate cases reported separately. No whole row
had a negative regret below −100 CP in this split.

| Policy | Finite rows | Median CP | p90 CP | ≥200 CP | Positive mate retained |
| --- | ---: | ---: | ---: | ---: | ---: |
| Human | 82 | 9 | 178 | 7 | 7/8 |
| Casual | 82 | 130.5 | 591 | 28 | 5/8 |
| Beginner candidate | 80 | 193 | 790 | 39 | 4/8 |
| Club | 85 | 20 | 146 | 4 | 8/8 |
| Master | 85 | 0 | 45 | 0 | 8/8 |
| Max | 85 | 0 | 22 | 0 | 8/8 |

No numeric Elo mapping: these are selected public games in limited rating
bands (normal completions, phase filters, 10+0 controls). A bot can play
unnaturally weak moves or strong forcing moves and still frustrate a
novice; these data show a reproducibly easier candidate, not equivalence
to a player rating.

## Exact evidence and reproduction

[Raw data and SHA256SUMS](../benchmarks/data/beginner-probe-v2/SHA256SUMS)
pin all results, source starts, both preregistered plans, summaries and
the actual benchmark/independent validation scripts. No personal games,
account names or URLs to individual players are present; only the
existing public archive month and ordinal, positions and legal moves.
For reproduction run scripts from repo root into **new** scratch paths.
To validate the stored results rather than rerunning matches:

```sh
sha256sum -c benchmarks/data/beginner-probe-v2/SHA256SUMS
cp -r benchmarks/data/beginner-probe-v2 /tmp/beginner-v2-verification
python benchmarks/verify-beginner-v2.py /tmp/beginner-v2-verification
python benchmarks/summarize-beginner-holdout.py /tmp/beginner-v2-verification benchmarks/data/human-rating-v1/human-rating-sample-v1.json
python benchmarks/verify-beginner-v2.py /tmp/beginner-v2-verification/holdout-pair
```

The Python verification uses python-chess 1.11.2 (python-chess package
1.999). The full raw held-out evaluation includes a second startup
record because execution resumed after row 81; the exact earlier rows
were validated and retained, not recomputed. No November parameter fit.

## Local evidence gate

Validated on merged main `2ce6aa9` (including the concurrent coverage
audit from Mohan). Both independent Python validation scripts completed;
the repository replay tests check all 48 match scores and 96 held-out
rows. A new replay test initially exceeded the default five-second limit,
so it was split into its two full 24-game fixtures and uses direct legal
push/pop instead of rendering all alternatives. Long-running fixture tests
have an explicit local 30-second budget (no existing test was changed).
All 269 unit tests across 63 files passed. Normal pinned build passed and
the full 4,211 production-file checksum manifest is byte-for-byte equal
to the already locally tested Tal artifact, including all 4,172 public
catalogue assets. This is data/docs/test-only evidence; no production
engine or UI bytes changed. Hosted gates remain required.

Hosted verification: [Pages run 51741382842](https://github.com/lifehacker1/chesslens/actions/runs/51741382842)
passed 269 unit, 177 mobile-first and 174 desktop checks (three existing
skips); exact 4,172-file corpus reuse and production byte comparison passed
before deployment. The separate [review benchmark run 51741382927](https://github.com/lifehacker1/chesslens/actions/runs/51741382927)
also passed. No Beginner engine policy is shipped; the physical novice
playtest gate is unchanged.
