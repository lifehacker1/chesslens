# GM-01 November 2026 pilot verification

Verified on 25 December 2026 IST, after pulling main `be3dc66`. This is a staged data milestone, **not a published catalogue, a curated “best games” collection, or a trained bot**. Existing public index/shards remain unchanged (20 GMs and 100 games). Next: versioned manifests, selected-pack integrity verification and public/offline mobile entry before activating this corpus.

## Sources and reproducibility

- Lichess official [November 2026 broadcast archive](https://database.lichess.org/#broadcasts): `lichess_db_broadcast_2026-11.pgn.zst`, SHA-256 `b6803dbb689344ada45fd0562a4f921a0b344596918774a1dddc09503977812d` verified against the [published checksums](https://database.lichess.org/broadcast/sha256sums.txt). Broadcast game data is licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); retained source URL per game and notice, no annotations.
- FIDE [December 2026 standard rating download](https://ratings.fide.com/download/standard_dec26frl.zip), extracted member `standard_dec26frl.txt`, locally computed SHA-256 `8f09a0b01f7a4eda13a134f735d42a51df29b39afb1f4f9abb98642fb41ef181`. Used title/ID/federation/rating metadata to identify GMs; the rating dump is not redistributed.
- Node 24.24.0; pinned app `chess.js` version. Raw inputs are offline and excluded from Git. The staged output is reproducible from these pins. Keep old public pack until a separate compatible release gate.

```sh
node scripts/build-masters-corpus.mjs \
  /path/standard-dec26.txt 2026-12 \
  /path/lichess_db_broadcast_2026-11.pgn.zst \
  --sha256=/path/standard-dec26.txt:8f09a0b01f7a4eda13a134f735d42a51df29b39afb1f4f9abb98642fb41ef181 \
  --sha256=/path/lichess_db_broadcast_2026-11.pgn.zst:b6803dbb689344ada45fd0562a4f921a0b344596918774a1dddc09503977812d \
  --output=/path/pilot --report=/path/pilot-report.json \
  --max-games=1200 --min-games=1000 --max-games-per-player=60 --min-games-for-profile=5
node scripts/verify-masters-corpus.mjs --output=/path/pilot
```

The importer now supports staging and minimum acceptance, report output and configurable profile coverage. The independent verifier accepts a staged root. It rejects invalid full civil dates and uses legal-move + player/date/event/round identity rather than treating every identical move sequence as a duplicate. Full partial-date support, uncertain cross-source conflicts and live-feed completeness still require further work. Old and new stages produced identical game files on the two runs.

## Actual pilot results

| Metric | Result |
| --- | ---: |
| Raw broadcast records screened | 36,537 |
| Nonqualifying headers/result/variant | 4,493 |
| Unusable exact civil date | 1 |
| No verified GM participant | 27,171 |
| Header-screened candidate records | 4,872 |
| Candidate GM IDs (before legal selection) | 645 |
| Candidate IDs with ≥50 header-screened records | 11 |
| Candidate IDs with ≥100 header-screened records | 0 |
| Attempted selections rejected by replay / too short | 8 / 11 |
| Staged unique games, independently legally replayed | **1,150** |
| Selected distinct GMs | **67** |
| Player/game associations | 1,726 |
| Selected GMs with both colours | 67 |
| Selected GMs with ≥50 collected games (not curated) | 10 |
| Selected game count range per GM | 5–69 |
| Static event shards | 48 |
| Largest shard | 126,094 bytes (below 150 KiB) |
| Shard bytes | 1,715,045 |
| Index bytes / gzip estimate | 742,567 / 57,981 |
| Verified index + shards | 2,400 KiB (rounded) |
| Build / independent verification elapsed | 46.5s / 33.0s on the development computer |

Time-control tags: 246 of 1,150 games had no usable tag. Other raw tags have mixed conventions (e.g. `15+10`, `900+10`, and descriptive classical formats); do not infer equal units or classify ambiguous values. Accurate time-class classification and clocks need a separate verified normalization step. The pilot does not establish all 4,872 candidates are legal, that game feeds are complete, or that 67 profiles have enough training or held-out decisions. Rejection counts describe attempted selections rather than every candidate.

### Pilot names versus initial roster goal

Exact known FIDE ID / exact player identities were checked, not substring guesses. The November archive is dominated by current events, so it cannot deliver historical coverage alone.

| Pilot target | Header-screened candidates this month | Selected pilot games |
| --- | ---: | ---: |
| Viswanathan Anand (5000017) | 0 | 0 |
| Magnus Carlsen (1503014) | 48 | 43 |
| Fabiano Caruana (2020009) | 48 | 48 |
| Gukesh D (46616543) | 6 | 6 |
| Hou Yifan (8602980) | 2 | 0 (below minimum profile count) |
| Garry Kasparov, Anatoly Karpov, Mikhail Tal, Bobby Fischer, Judit Polgár | Not covered in this selected modern month | 0 |

Anand's separate existing historical research corpus remains intact. More verified months and cleared historical sources are required to reach 50–100 signature games each and to create fresh event-held-out training sets. Current selection is rating/coverage-based, not curated or evidence of playing style.

## Regression results

- Added tests for minimum target failure, explicit staged output (published sentinel unchanged), exact date rejection, same-line distinct games, duplicate identity, selected profile coverage and time-control reporting. Existing pinned archive/frame tests retained.
- Focused importer tests: 6 passed. Full unit suite: 192 passed across 40 files. Production build passed; existing starter corpus independently re-verified at 20 GMs/100 legal games/11 shards. No app source UI changed; full mobile-first CI remains the release gate.
- Reproduction output and full report are retained off Git for the next approved increment. No bulk score files, new player profiles or weights were published by this change; no paid compute or training was started.

### Delivery follow-up (25 December IST)

The verified corpus is now packaged as a compact, separately reviewed gzip JSON source under [data/masters-pilot](../data/masters-pilot/README.md), preserving its attribution and exact version. The separate expanded catalogue is in release testing; Starter remains the default and overlaps this pilot. See [delivery contract](grandmasters-pack-delivery.md). No claim of curated best-game coverage or a style-trained bot.
