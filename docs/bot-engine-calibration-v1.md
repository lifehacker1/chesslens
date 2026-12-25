# BOT-01 initial difficulty calibration: measured, no rating claim

36 calibration decisions from a frozen sample of 72 distinct event/game/
canonical-position records in the licensed 10,000-game corpus. Six calibration
and six untouched validation positions per phase and colour (36+36).
Anand-associated games excluded. Sample SHA-256
`8119af51a47fc831c6405755e3f9061fc4bef6ddc675b626e742ca16d9353aeb`.
The 36 validation positions were **not evaluated**. The current production
policy and exact engine option presets were bundled from source; all 144
chosen moves legal. Stockfish 19.0.1 Lite single, 16 MiB hash reset per position;
warm Node worker, real `go depth ... movetime ...` and MultiPV policy.
Reference Full single, 200,000 nodes each unconstrained and selected
`searchmoves` search, reset hash; compare exact best-matching score, signed
from side-to-move. Approximate centipawn regret can be negative from limited
reference search variance; no positions had reference or chosen mate and all
36*4 were scored. Separate forced-mate/control tests remain necessary.

The first exploratory pass accidentally used the default analysis MultiPV 3
for Master and Max rather than the actual Play setting of 1. That pass is
not evidence of Play runtime. The **corrected actual baseline below** is
authoritative. Casual/Club override MultiPV to 8/4, so their regret results
were identical on the rerun. All timing is from cloud Node, not a phone.

The current Casual and Club policies have distinct average strength but
very uneven decision severity. Their shallow cap is not an independent
deep regret guarantee: Casual 8/36 severe >=300cp, one >700cp; Club
0/36 >=300cp yet 7 >=100cp. Beginners need consistent, teachable human-like
mistakes, not arbitrary giveaways or near-perfect streaks. Do not change
existing session policies, presets, or advertise human rating from this test.

Next: use calibration-only results to design a repeatable explicit strength
policy, define targets by decision quality and paired game outcomes, and
evaluate one locked validation once after policy freeze. Separate forced
mates, promotion, check evasions and draw outcomes. Compare strength and
latency on same games/clock formats, multiple seeds, both colours, actual
won/drawn/lost results and confidence. Study whether the default
Master budget offers substantially better experience than Max for mobile;
measure on physical Android. Keep named player style benchmarking independent
and gated by held-out events and matched strength, not this calibration.

## Calibration-only candidate 1 (not accepted for release)

Depth 8 / 250ms, MultiPV 8, choose legal non-mate candidate nearest 180cp
positive shallow loss, capped 300cp. On the same 36 calibration positions,
reference best/score identical for all 36. Median approximate regret 75cp
(vs 94), P90 242 (vs 503), severe >=300cp 1/36 (vs 8), p50/p95 warm
latency 93/252ms (vs 11/27). 36 legal, all scored. This improves consistency
but makes median Casual **stronger**, contrary to the user's earlier concern
that Easy is too hard. Do not ship or evaluate locked validation yet.
Candidate result SHA-256
`9c40c994f75379f8e563ba287c18b1f99291c7723fe24fc5124652aa3884b61e`.

Before candidate 2 results: development gate target median approximate
regret 85–150cp (close to or weaker than existing), severe >=300cp at most
4/36, legal 36/36, fixed reference and warm p95 <=300ms. These are exploratory
quality targets only, not rating claims. If a candidate passes, freeze
policy and evaluate locked validation once; separately test actual paired
games and begin/continue existing stored session controls.

## Calibration-only candidate 2 (rejected)

Same depth 8 / 250ms MultiPV 8, target 250cp, cap 400cp. All 36 legal,
reference identical. Median 79.5cp, P90 306, severe >=300cp 4/36,
maximum 924cp, warm p50/p95 77/251ms. Missed the 85–150 median
criterion (would again make Casual stronger at typical positions). A deeper
internal cap did not bound independent regret; the worst error was severe.
Result SHA-256
`50c59a6e54b20ec62a6cbe83c5656e72ef278ed994d2d19b7f4f25e67137b20a`.
Both candidates rejected; no production change and no locked validation
used. Next evaluate existing UCI approximate target and low skill baseline
with actual repeated game matches and isolated forced-mate/tainted score
tests. Resist adjusting these two variants until they pass by chance.

### Harness conformance correction (before release)

Source reinspection of `startPlaySession` found that all stored Play sessions
set MultiPV 1, single CPU, no cache; Casual and Club override to 8 and 4 in
opponentSearchOptions. The first benchmark incorrectly used default analysis
MultiPV 3 for Master/Max. Casual/Club and the two experimental candidate
results are unaffected. The exploratory Master/Max data is excluded from the authoritative table.
Corrected full 36-position rerun completed with actual session options
(MultiPV 1 before policy overrides); original retained for audit. No
validation positions used.

## Corrected actual Play preset baseline (authoritative)

Reran all 36 calibration positions using actual Play session options
MultiPV 1, single CPU and no cache, including the same production
Casual/Club overrides 8/4. All 144 choices legal and all reference scores
exact-matched; no mate cases. SHA-256
`1a48212ad1ea7480fa9b60fae65e89e67df725b7a3f54099c351fb31b766dd23`,
results calibration-results-actual-36.jsonl and
calibration-summary-actual-36.json.

| Preset | Median cp regret | P90 cp regret | >=100 cp | >=300 cp | Warm p50 / p95 ms |
|---|---:|---:|---:|---:|---:|
| Casual | 94 | 503 | 18/36 | 8/36 | 10 / 36 |
| Club | 34.5 | 124 | 7/36 | 0/36 | 39 / 127 |
| Master | 0 | 58 | 2/36 | 0/36 | 53 / 209 |
| Max | 0 | 1 | 0/36 | 0/36 | 462 / 1,092 |

Casual/Club regrets were identical between runs. Adjacent paired
better/equal/worse: Casual→Club 27/4/5, Club→Master 25/7/4,
Master→Max 9/23/4. This demonstrates an actual warm Max latency/quality
tradeoff: about 8.7× median warm search, with lower P90 reference regret.
No human Elo or physical Android timing claim. Existing Master default
remains; a player can choose Max for stronger, less latency-sensitive
play. Two rejected Casual candidates did not reach the predefined goals;
locked validation remains untouched. Do not make an actual policy change
without game-match and validation evidence.

### Rating-control smoke (6 calibration positions, not comparative validation)

Actual target path depth16 / 2200ms MultiPV1, Stockfish UCI_LimitStrength
1320, 1600, 2000; separate exploratory Skill Level 0 with limit off.
24 legal moves, all scored by the same fixed full reference. Single
sample from each phase/colour, one run, randomized engine strength.
Median regret / median warm search time: target1320 25.5cp / 1901ms;
1600 0cp / 1883ms; 2000 0cp / 1865ms; Skill0 18.5cp / 1748ms.
This is a smoke test for correct option handling, not rating evidence.
Even minimum approximate target often chose reference move and is slower
than Casual, so replacing beginner policy with target1320 is not justified.
Need repeated seeds/paired game outcomes; no validation split consumed.
Raw SHA-256
`adbf8299ff6a386547cbfb7c8751aba03c9598ced2626c6805d94e09f19855e1`.

## Reproduce the calibration-only baseline

From the repository root after `npm ci` (pinned Stockfish and esbuild via the lockfile):

```sh
node scripts/prepare-bot-calibration-sample.mjs /tmp/chesslens-frozen-sample.json
node benchmarks/calibrate-play-policy.mjs /tmp/chesslens-frozen-sample.json /tmp/chesslens-calibration-smoke.jsonl 6
node benchmarks/calibrate-play-policy.mjs /tmp/chesslens-frozen-sample.json /tmp/chesslens-calibration-baseline.jsonl 36
```

The sample generator verifies the exact corpus and frozen sample hashes; the
runner accepts only 6 or 36 calibration positions, not the validation set, and
refuses to overwrite an existing output. It bundles the actual production
policy functions and session preset definitions. Timing and randomized
results are host-dependent, not a reproducible rating claim. The original
corrected baseline JSONL and summary are in
`benchmarks/data/bot-calibration-v1/`. Time-control and corpus attribution
are as recorded in the original normalized source; no private games are used.

Repository smoke: regenerated the 72-position sample with the exact frozen
SHA; ran the bundled production-policy benchmark on six development
positions (one per phase/colour), 24 legal and scored choices. Reference
regret values matched the earlier corrected baseline on those six positions.
The benchmark is opt-in; it is not a runtime feature or a validation gate.

### Paired development-only game smoke

Using the pinned actual baseline results, select the lowest absolute Full
reference score in each phase × side bucket of the 36 development positions.
The six starting reference scores: 20, 5, 0, 7, 0, 14 cp, not assumed equal
human difficulty. Run the actual production Casual and Club policies from
every start twice with colours swapped, warm Lite single workers, fresh
hash per move, simulated 3+2 clock (subtract elapsed search time, add
increment); cap at 100 plies without assigning a winner for a cap.
No locked positions or Anand style-training games used.

[Actual results](../benchmarks/data/bot-paired-dev-v1/results.jsonl):
12 completed games, Club checkmated Casual 11 times, one repetition draw,
no flag/cap, 528 legal plies independently replayed to identical terminal
FENs. On this cloud session Casual p50/p95 search 4/16 ms, Club 11/64 ms.
This supports relative ordering of these two policies on a tiny development
sample; it cannot establish any human rating or how forgiving Casual feels
on a phone. No strength changes made. Repeat with more paired starts and
rating-banded human decision evidence before any tuning release. These
derived positions originate in the licensed v3 Lichess broadcast source
(CC BY-SA 4.0); source game IDs and exact sample hash retained.

Reproduce (results vary with search timing; use a new output path):

```sh
node scripts/prepare-bot-calibration-sample.mjs /tmp/bot-sample.json
node benchmarks/paired-play-policy-dev.mjs /tmp/bot-sample.json \
  benchmarks/data/bot-calibration-v1/calibration-results-actual-36.jsonl \
  /tmp/bot-paired-new.jsonl
```

Recorded results SHA-256:
`fd484a036501133823298e724cdccfe402e80b3c42088d0063c4cd01285ef3c6`.
