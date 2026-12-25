# GM-02/03: expanded broadcast corpus, August–November 2026

Mohan requested at least 100 GM profiles and progressively 10,000+ unique
games, plus 50–100 curated signature games per profile. This increment
reaches the collected profile target, not the curation/bot targets. It is
a verified staged collection until the successor mobile-first release gate
and public deployment pass. Pulling main `9490b4d` preserved the user's
concurrent changes.

## Source and provenance

- Keep the previous 1,150-score edition unchanged and deliver its immutable
  version alongside the larger release. The 100-game Starter remains the
  default, and collection counts overlap: never add them.
- Official [Lichess broadcast exports and license](https://database.lichess.org/#broadcasts)
  under CC BY-SA 4.0, SHA-256 confirmed against
  [published checksums](https://database.lichess.org/broadcast/sha256sums.txt):

| Broadcast archive | Verified SHA-256 |
| --- | --- |
| September 2026 | `27a39d035767a30901b89602f33f2a7b27d4ab5025842071165fa079f8fff1df` |
| October 2026 | `d9c0c78c7ed8cd200723c9972b01a1cd35fd8568dd4b6324fbcc3ee7c07374c9` |
| November 2026 (existing pilot) | `b6803dbb689344ada45fd0562a4f921a0b344596918774a1dddc09503977812d` |

- Official [December 2026 FIDE standard list](https://ratings.fide.com/download/standard_dec26frl.zip)
  snapshot changed since the initial pilot. Newly retrieved ZIP SHA-256
  `bc25d94f625d4d08cc52e4e1018c4a439743f7f640775026dc2cb1c9e5740401`;
  extracted member `standard_dec26frl.txt` 79,620,759 bytes, SHA-256
  `dd696418d9762c6f2dc53f206711121d21cccedbe575a9190d4c272a8b0f5ac5`.
  Verified all 67 original FIDE IDs still have identical GM title,
  federation and standard rating facts. The new snapshot is explicitly
  identified; previous archive and ratings metadata are not rewritten.
- Publish normalized selected scores, attributed source links and dated
  factual profile metadata only. Raw archives, full FIDE dump, private
  PGNs, external annotations and engine analysis are not committed.

## Reproducible staging and verification

Run the importer with the two new archives and pinned current rating
snapshot: `--max-games=2200 --min-games=1800 --max-games-per-player=50
--max-players-per-sex=150 --min-games-for-profile=5`. A first 30-game/player
attempt yielded 1,649, correctly failed its minimum, and left no staged
corpus. The second collection screened 64,068 broadcast records, 7,309
header-qualified candidate records across 759 candidate GM IDs, selected
2,200 legal games and 165 GMs over 77 shards (8 rejected on replay, 5 too
short among attempted selections). Independently replayed all 2,200.
The selection remains rating/coverage-based, not curated.

```sh
node scripts/merge-masters-corpora.mjs \
  --base=/path/to/verified-v1-corpus \
  --supplement=/path/to/verified-september-october-corpus \
  --output=/fresh/combined-corpus \
  --report=/fresh/combined-report.json
node scripts/verify-masters-corpus.mjs --output=/fresh/combined-corpus
node scripts/prepare-master-packs.mjs \
  --source=/fresh/combined-corpus --output=/fresh/immutable-pack
```

The merger retains all original IDs and score material, replays each input,
recomputes associations only from verified participant FIDE IDs in the union
roster, rejects clashes between a source ID and its score/result, de-duplicates
exact canonical fingerprints, and quarantines ambiguous cross-export
same-player/day/move sequences with different event/round. Legitimate
different-date/opponent games remain distinct. No conflicts, ambiguous
records or duplicate canonical scores were identified between these selected
sets; all 1,150 original plus 2,200 supplemental scores survive. This is a
conservative identity check, not a guarantee that every live broadcast
archive is perfectly complete.

## Actual combined evidence

| Metric | Verified result |
| --- | ---: |
| Unique games | **3,350** |
| Distinct formally verified GM IDs | **174** |
| Original 1,150 IDs preserved | 1,150 |
| Supplemental GM profiles | 165 (58 shared with original roster) |
| GMs with ≥50 collected scores | 29 |
| GMs with ≥100 collected scores | 0 |
| Carlsen / Caruana / Anand / Ding | 55 / 88 / 10 / 41 |
| Civil months (Aug / Sep / Oct / Nov) | 30 / 1,115 / 1,112 / 1,093 |
| Shards | 119 |
| Largest score shard | 137,443 bytes |
| Compact decoded index | 1,718,234 bytes |
| Compressed index | 175,851 bytes (within 200 KiB bootstrap budget) |
| Source index + score shards (independent verification) | 6,944 KiB |

Normalized deterministic gzip envelope has 121 files (index, notice,
119 shards), 7,749,182 decoded bytes and 1,289,306 compressed bytes.
SHA-256 `cbef8589e728c1f0503ab0f06a81f8cb7d04dea13033c091a3d984ddbd24212f`.
Immutable version
`6c5af8d507dbf11049b92d660574072fe35dc459a6556d3deed9091fe6b56b45`,
manifest SHA-256
`2619b7cb9ecd011c2967e3e18a63dca98a81299e4af9ff6177bd348e35b107d2`.
The pack builder independently verified all 3,350 legal scores and budgets.
Publish the new Expanded pointer only after both immutable editions are
installed; retain the old pointer as pilot-v1.json so historical test
fixtures and saved references remain exact. Old pins stay readable without
forcing a new download. The next 10,000+ goal requires actual partitioned
indexes to avoid exceeding the bootstrap budget, not relaxed integrity caps.

## Local release verification

Rebuilt both immutable expanded editions plus the unchanged Starter from
the exact pinned source archives. All 204 unit tests passed across 46 files;
production bundle passed twice with unchanged app JS/CSS (only data and
test/build tooling changed). Four focused mobile browser cases passed before
the same four desktop cases. The historical edition regression used its
actual verified pilot-v1 pointer, downloaded the old score pack, switched to
the new 3,350-game pointer, removed latest pointers, and reopened the exact
older pinned version offline. The actual newest catalogue verified 174
players / 3,350 games, the 30 August games, Anand's 10 recorded games, no
eager score requests, and exact ply 2 Review. Captured touch-emulated
360×640, 390×844, 407×904, 844×390 then desktop: date and download targets
44px, no horizontal overflow. Physical Android acceptance and full successor
CI are separate.
