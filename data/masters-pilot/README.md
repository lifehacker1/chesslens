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
