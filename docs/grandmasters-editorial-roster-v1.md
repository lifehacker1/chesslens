# First ten-player editorial queue (v1)

Frozen 25 December 2026 from the exact reviewed Expanded v4 edition
`b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12`.
This is a **proposed editorial work queue**, not an ability ranking, a
certified best-game collection or a bot training set. Current collected
profiles come from the formally verified GM roster; historical masters
including Tal, Capablanca and Fischer stay in the separate historical
curriculum until provenance and a suitable data set are established.

The ten include Anand and Carlsen (requested priorities), Gukesh
(deliberately thin coverage), four women (Humpy, Vaishali, Assaubayeva
and Zhu), and players spanning India, Norway, Kazakhstan, China, USA,
Ukraine and Vietnam. The rationale for each is in the machine-readable
queue. Different leading recorded opening families and the available
time controls make this a useful editorial sample, not a statement of
career-wide style. No tournament title or dated championship claim is
inferred here; each such claim needs its own official source.

## Available inventory, not approvals

| Player | Collected | Queued / reserves | White / Black | Wins / draws / losses | Events | Unknown clock | More for pool of 75 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Viswanathan Anand](https://ratings.fide.com/profile/5000017) | 87 | 50 / 37 | 45 / 42 | 23 / 41 / 23 | 13 | 27 | 0 |
| [Magnus Carlsen](https://ratings.fide.com/profile/1503014) | 76 | 50 / 26 | 38 / 38 | 37 / 34 / 5 | 9 | 12 | 0 |
| [Gukesh D](https://ratings.fide.com/profile/46616543) | 23 | 23 / 0 | 12 / 11 | 8 / 10 / 5 | 4 | 17 | 52 |
| [Koneru Humpy](https://ratings.fide.com/profile/5008123) | 50 | 50 / 0 | 25 / 25 | 15 / 25 / 10 | 10 | 37 | 25 |
| [Rameshbabu Vaishali](https://ratings.fide.com/profile/5091756) | 67 | 50 / 17 | 34 / 33 | 7 / 20 / 40 | 9 | 20 | 8 |
| [Bibisara Assaubayeva](https://ratings.fide.com/profile/13708694) | 98 | 50 / 48 | 46 / 52 | 20 / 39 / 39 | 10 | 31 | 0 |
| [Zhu Jiner](https://ratings.fide.com/profile/8608059) | 64 | 50 / 14 | 33 / 31 | 21 / 22 / 21 | 9 | 30 | 11 |
| [Fabiano Caruana](https://ratings.fide.com/profile/2020009) | 143 | 50 / 93 | 72 / 71 | 40 / 68 / 35 | 13 | 50 | 0 |
| [Vasyl Ivanchuk](https://ratings.fide.com/profile/14100010) | 69 | 50 / 19 | 34 / 35 | 26 / 33 / 10 | 11 | 60 | 6 |
| [Le Quang Liem](https://ratings.fide.com/profile/12401137) | 67 | 50 / 17 | 34 / 33 | 18 / 26 / 23 | 9 | 3 | 8 |

473 candidate assignments across 453 distinct canonical scores; this is
not 473 new games. 0 reviewed / 0 approved under this versioned editorial
standard. Existing published coaching remains live, but its status is not
silently promoted to this new review standard. 27 additional Gukesh
appearances are needed even for a 50-game pool; 110 total appearances
would bring every member to at least 75 and 756 to at least 150.
These are planning buffers for future picks, not a promise that 110 new
unique scores will meet all gaps. Shared games may serve two players.

The [machine-readable roster](../data/master-curation/editorial-roster-v1.json)
has exact IDs, candidate and reserve scores, month/event counts, both
colours/outcomes, raw recorded time controls, opening-family counts by
side, distinct recorded opponent FIDE IDs, unknown opponent IDs and absent
head-to-head opponents **within this cohort's collected v4 edition**. Absence
does not mean the players have never played. An unknown clock is not
classical, and raw tags are not necessarily complete or comparable. The
counts are public score observations, not measured strengths or weaknesses.
For example the leading observed ECO families differ: Carlsen's Black B3
(8), Humpy's Black D3 (7), Vaishali's Black C5 (8), and Le's Black D3 (9)
and C7 (7). These are sample counts, not definitive repertoires.

## Next review and fetch steps

1. First ten Anand candidates: use a separate review record per player,
   game and exact ply. Score instructional clarity, quality of decision and
   historical significance separately (0–2 each), cite source/engine
   evidence, include acceptable alternatives and rejected/replacement
   reason. Do not label a game "best" merely because it is in this file.
2. Fill missing time-window/colour/opponent/event coverage from verified
   licensed sources. Prioritise thin Gukesh and reserve-free Humpy; inspect
   specific head-to-head and unknown-clock metadata in the roster. Avoid
   downloading more Aug–Nov games solely to inflate counts.
3. Record exact months, attribution, file hashes and rights in a resumable
   source ledger before importing. Promote only individually reviewed
   picks, and keep their approved counts distinct from collected totals.
   Expand the editorial cohort to 25 then 100 after the reviewer workflow
   is established.

Reproduce locally:
```sh
node scripts/build-editorial-roster-v1.mjs /tmp/editorial-roster-reproduced.json
cmp /tmp/editorial-roster-reproduced.json data/master-curation/editorial-roster-v1.json
```
The builder checks both pinned licensed archive hashes, exact 10,142 scores,
399 formally verified identities, and all 13,554 associations. It uses the
existing metadata-diversity candidate selector, handles the 23-score thin
profile without pretending it has 50, and stores game IDs only. No private
game data or new downloaded score is included.

## Local verification

The exact roster rebuilt in a new path and matched the checked-in JSON.
Two dedicated tests verify the ten fixed IDs, candidate/reserve uniqueness,
counts, thin-pool deficits, side/event/clock reconciliation and zero
approvals; the full suite (269 unit tests in 63 files) passed on merged
main `2ce6aa9`. Normal production build reused all 4,172 pinned corpus
files; the complete 4,211-file artifact is byte-for-byte unchanged.
No new catalogue was published. Hosted release and the first ten
individual reviews are pending.

## Hosted verification

[Pages run 51741382842](https://github.com/lifehacker1/chesslens/actions/runs/51741382842)
passed on the exact roster/evidence commit `9724ba3`: 269 unit tests, 177
mobile-first browser checks, 174 desktop checks and three existing skips.
All 4,172 pinned public corpus files verified; tested production artifact
comparison passed and Pages deployment succeeded. The
[review benchmark workflow](https://github.com/lifehacker1/chesslens/actions/runs/51741382927)
also passed. The public application and catalogue bytes are intentionally
unchanged by this research-only increment.
