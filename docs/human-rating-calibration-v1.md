# Human rating-band calibration, development pilot

This is a baseline for improving bot difficulty, **not a rating mapping or a production engine change**.

## Public data and holdout

[Lichess open database](https://database.lichess.org/) standard rated-game exports are CC0. Lichess identifies the rating fields as Glicko2 and supports partial decompression. We read the first 8 MiB of each of two monthly archives (HTTP206 exact byte ranges). August 2026 yielded 25,597 complete PGNs, November 25,661. See the checked-in source report in [benchmarks/data/human-rating-v1](../benchmarks/data/human-rating-v1/). Archive prefixes are not a random sample of the entire months. No raw archives, account handles, names, personal game uploads or URLs to individual players are committed. The public archive month, prefix digest, record ordinal, observed move, FEN and rating data suffice to reproduce the sample.

Filter: rated 10+0 rapid, normal completed games, neither player tagged BOT, both pregame ratings in one of 800–1199, 1200–1599, 1600–1999, 2000–2399 and within 200 points. No claim that public accounts are guaranteed free of undisclosed engine assistance. One decision per game with at least four legal moves and no check; phase explicitly defined by ply and material (opening 8–18 with >=10 non-pawn/non-king pieces, middlegame >=20 with >=8, endgame >=36 with <=4 and at least five total pieces). Excludes other positions, nonstandard controls, timeout and abandoned games, and some important defensive tactical decisions.

August: 1,948 qualifying games; November: 2,249. Deterministic source-month/ordinal rank and selection produced 96 development positions (August), 96 untouched holdout (November), four per rating/phase/side cell in each. Independent python-chess replay of all 192 exact source records confirmed 192 distinct positions, 384 distinct player handles across both samples (identities discarded), no repeated games, legal moves and correct ratings/phase. The checked-in sample SHA256 is 03b5ed7a52ee56e4a6034f9f53881d255fca9b578b3eee533ea917ecdfa41f07. Do not inspect or evaluate holdout decisions to fit a candidate.

## Same-position engine baseline

The actual production Lite single-thread engine uses existing Casual, Club, Master and Max settings. Each actual human choice and each preset choice (480 moves total, independently legally replayed) was measured against Full Stockfish 19.0.1 single-thread, fresh hash16, 200,000 nodes per unconstrained and restricted query. All 96 development decisions were evaluated; no held-out engine analyses.

CP loss is estimated reference-best minus restricted selected-move value from the mover's perspective, not rating points. Negative estimates are retained in raw results and clipped to zero only for the summary. Mate cases (including a missed positive mate) and missing exact evaluations are separate from finite CP. Two whole rows had a restricted result exceeding its unconstrained reference by >100 CP; sensitivity excludes both rows and does not cherry-pick policies. The sample is small (24 per band), selected by phase, and normal-completion filtering is not representative of pressure or time loss.

| Observed pregame rating band | Human median CP loss | Casual median | Club median | Human >=200 CP | Casual >=200 CP |
| --- | ---: | ---: | ---: | ---: | ---: |
| 800–1199 | 18 (21/24 finite) | 152 (21/24) | 5 (21/24) | 4 | 7 |
| 1200–1599 | 0 (20/24) | 123 (19/24) | 40 (22/24) | 3 | 6 |
| 1600–1999 | 17 (20/24) | 72.5 (20/24) | 21.5 (20/24) | 6 | 5 |
| 2000–2399 | 33 (23/24) | 118 (23/24) | 58 (23/24) | 4 | 9 |

Across all 96, the human median 9 CP, p90 307; Casual median 117 CP, p90 507; Club 21/182; Master 0/57; Max 0/22. Finite samples: 84, 83, 86, 85, 87 respectively. The human high-loss tail (>=200 CP) was 17/84 versus Casual 27/83, Club 7/86, Master 2/85 and Max 1/87. Of four positive reference mate opportunities, human 4/4, Casual 2/4, Club 3/4, Master/Max 4/4. Two cases lacked an exact reference score. Human opening/middlegame/endgame medians were 0/80.5/5 on 31/30/23 finite cases. Full raw/summary data are checked in and the sensitivity results are preserved. Engine latency is measured in the cloud, not on a physical Android phone; we have no per-move human latency comparison.

This does **not** say an 800-rated person is stronger than a 2000-rated person, or that Casual is easier in full games. Human medians are not monotonically ordered in this limited sample; the game's position difficulty, selection and time pressure differ. Casual loses more evaluation than sampled human moves on average but with a different error shape. In particular, a deliberately weak move can still be frustrating to a novice if the bot is strong in forcing tactics or conversions. We should not relabel the bots or make Casual stronger/weaker merely to match a median.

## Reproduce and next decision

Optional Python dependencies: zstandard and python-chess, isolated from the app.

    python benchmarks/download-human-rating-prefixes.py /tmp/chesslens-human /tmp/human-prefix-report.json
    node benchmarks/prepare-human-rating-sample.mjs /tmp/chesslens-human /tmp/human-prefix-report.json /tmp/human-sample.json
    python benchmarks/validate-human-rating-sample.py /tmp/chesslens-human /tmp/human-sample.json
    node benchmarks/evaluate-human-rating-dev.mjs /tmp/human-sample.json /tmp/human-rating-dev-results.jsonl 96
    python benchmarks/summarize-human-rating-dev.py /tmp

The development runner rejects the wrong sample SHA, exact measured production source bundle or actual engine binary, and can resume only an exact ordered prefix with matching engine and legal choices. The reproduction pin records the unchanged measured source commit and production policy bundle, checked against the same checkout after the run. It never runs the held-out split. The raw results SHA256 is 2614a2b16f0ac7403c9c1848d8e8b2c7fefd918f29ad15f691db02610ed9e995.

Next: collect more independent rating-banded observations (including several days/months, separate time controls, actual time pressure and in-check decisions); defer mapping to rating until an independent benchmark shows stable ordering. For the user's report that Easy is hard, test a prospective explicit Beginner policy **offline** against current Casual in balanced paired full games with both colors and the same clock/starts, and compare phase-specific choice/error and latency distributions. Freeze the candidate and the success gates before touching the November holdout. If it helps novices, add a separate clearly named level, preserve existing games/settings and review haptics/dock. No numerical Elo guarantee or named GM impersonation from this work.

### Local verification

Reproducing the anonymized sample from the exact two range downloads yielded
the same SHA256; independent python-chess source replay passed all 192 again.
The summary regenerated byte-for-byte, resume validation succeeded on a
complete copy, and all 253 app unit tests (57 files) passed. Normal verified
corpus build reused the exact 4,172-file pin; the complete 4,211-file app
artifact matches the already mobile-first tested Carlsen build byte-for-byte.
No user-facing app or public catalogue bytes change in this evidence increment.

### Prospective Beginner probe v1 — rejected, do not ship

Separate pre-registered development-only [probe plan](../benchmarks/data/beginner-probe-v1/plan.md): Lite depth 2, 250ms MultiPV12, fixed seeded distribution among legal same-depth candidates. No app policy changes. Tested against existing Casual (not Club) using six previous balanced original GM development starts, both color assignments, identical simulated 3+2 clocks, fresh hash and 100-ply cap. The acceptance gate was Casual at least nine confirmed wins/12 games, candidate at least one nonloss, no candidate flags, no fabricated completion.

Actual results: Beginner won five by checkmate, existing Casual won one, one repetition draw, five games reached the unresolved ply cap. No flags; all 1,047 moves and exact terminal FENs independently replayed. No unresolved caps are counted as wins/draws. Observed cloud reply median/p95 ms Beginner 4/11 (524), Casual 7/25 (523). **Rejected:** despite reduced depth the candidate was more effective at winning than Casual in this limited sample. A seemingly lower setting does not guarantee easier play; keep the more approachable bot goal open. Do not tweak and retest on these same six starts as validation or evaluate the locked November positions. The next candidate should be pre-registered on fresh development match starts and compared with the current Casual baseline before any holdout use or rating label.

The recorded source game score evidence is in benchmarks/data/beginner-probe-v1/results.jsonl, SHA256 a1097bdf897ee2cfe8af53faa00f252826bbcb4b24dae4004712975ef0fcd35b. In this probe's inherited paired-results schema, the field named casualColor denotes the tested Beginner candidate's color; policy labels in moves and wins explicitly identify both. Run the same development script only for reproduction, not new validation:

    node scripts/prepare-bot-calibration-sample.mjs /tmp/bot-sample.json
    node benchmarks/probe-beginner-v1.mjs /tmp/bot-sample.json benchmarks/data/bot-calibration-v1/calibration-results-actual-36.jsonl /tmp/beginner-probe-new.jsonl

Hosted [Pages run 51726706841](https://github.com/lifehacker1/chesslens/actions/runs/51726706841) succeeded, 253 unit tests, 172 mobile-first, 169 desktop, three skips, exact verified corpus cache hit and tested artifact comparison. The separate [review benchmark run 51726706853](https://github.com/lifehacker1/chesslens/actions/runs/51726706853) also succeeded. This evidence release did not change actual app bytes or any production difficulty policy.
