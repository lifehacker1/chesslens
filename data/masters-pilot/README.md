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
