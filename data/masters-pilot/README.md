# November 2026 expanded pilot

This is the reviewed, normalized game-score subset derived from the official
Lichess broadcast export under CC BY-SA 4.0; the original multi-event raw
archive is not in Git. FIDE profile IDs, federation and rating-month facts
are from the December 2026 standard list. See [NOTICE.txt](NOTICE.txt)
and [pilot evidence](../../docs/grandmasters-pilot-2026-11.md).

- 1,150 distinct legally replayed games, 67 GMs, 48 score shards.
- Repackaged as deterministic gzip JSON containing the 50 normalized source
  files (index, notice and 48 event shards). Compressed size 429,952 bytes;
  SHA-256 `02e592fa1c73d1649ec3fff74369851c3923a1d6affb52386a591a036dd3179f`.
- Existing separately published 100-game starter remains unchanged;
  the two collections can overlap and their counts must not be added.
- `npm run build` independently replays legal moves, checks provenance,
  hashes and size limits, regenerates immutable static assets from this
  archive, and publishes its separate pilot pointer. The generated
  version is `cd8a0f9798e9f8bd57f38b0f64c8bf5d8417b13478fc3b6809039e3c86c82645`.
- Scores and catalogue metadata remain CC BY-SA 4.0. No copied annotations,
  private PGNs, raw broadcast archive, full rating dump or bot weights.

## August–November 2026 expanded edition

The second edition preserves every original game, adds independently replayed
September/October broadcast scores (with 30 August civil dates), and expands
to 3,350 unique scores and 174 formally verified GM profiles. The compressed
normalized source `august-november-2026.v2.json.gz` is 1,289,306 bytes;
SHA-256 `cbef8589e728c1f0503ab0f06a81f8cb7d04dea13033c091a3d984ddbd24212f`.
The pinned immutable version is
`6c5af8d507dbf11049b92d660574072fe35dc459a6556d3deed9091fe6b56b45`.
See [NOTICE-v2.txt](NOTICE-v2.txt) and the [source/merge/verification evidence](../../docs/grandmasters-expansion-2026-08-11.md).
The builder verifies both editions and keeps the original immutable version
accessible; Starter remains the default. Neither archive represents a
curated signature-game collection or a validated style bot.

## Partitioned 10,000-game edition

The third edition stages 10,000 independently replayed unique games from
official Lichess broadcasts, 399 verified formal GM profiles, and 355
score shards. All 3,350 prior canonical scores and player associations are
preserved. 76 players have 50+ collected games, not curated selections.
See [NOTICE-v3.txt](NOTICE-v3.txt) and
[partition evidence](../../docs/grandmasters-index-partition-plan.md).

The normalized UTF-8 JSON envelope contains exactly 357 files; 22,693,261
decoded bytes and 3,785,384 gzip bytes, split into four ordered parts
`august-november-2026.v3.json.gz.part-00` through `part-03`.
Combined SHA-256
`1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775`.
Each part's exact byte count and digest is checked by the build. The
schema 2 immutable version is
`8cf3d098d3a9c89d0b4af448de46af428afc030d4db829d03dc8607cce9acb82`.
No raw archives, full FIDE dump, copied annotations, training weights or
personal games are stored here. Starter remains default; pilot-v1.json and
pilot-v2.json keep the older Expanded versions accessible.
