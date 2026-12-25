# Reserve coverage expansion: edition v6

V6 extends the verified V5 collection of 10,268 unique legal scores and 399
formally verified GM profiles. It closes 20 specific candidate-pool gaps: the
19 first-100 editorial profiles previously without any spare games beyond
their first 50 candidates, plus one Gukesh game to make 75. The target is a
useful reserve for future editorial selection, coaching, and protected
whole-event splits, not a claim that all 75 are best games, approved lessons,
or a validated style bot. No private game data is used.

Reuse 15 previously SHA-256-verified public Lichess broadcast archives in
three successive targeted screening passes; 13 source archives contributed
selected games. No additional network download was needed. The first pass
screened 184,154 records, found 734 header candidates and independently
replayed 699 legal unique candidates; the second yielded 271 legal candidates,
and the final 16. The combined selected delta is 461 distinct legal scores,
43,018 independently replayed legal plies, 666 additional player-game
associations. No intermediate 407-score release is published. All selected
scores retain original broadcast URLs and the CC BY-SA 4.0 attribution
([NOTICE](../data/masters-pilot/NOTICE-v6-supplement.txt)).

## Exact independent preservation and profile evidence

- Full merged corpus: 10,729 distinct scores and 399 profiles, with zero
  source-ID duplicates, canonical duplicates, conflicts or ambiguous matches.
  All 10,268 V5 games and all 461 new games retain exact PGN bytes and normalized
  metadata. All formal roster records retained. All 20 targeted pools equal
  their independently selected before/after counts and reach at least 75.
- 103 profiles have at least 50 collected, 59 at least 75, and 13 at least 100.
  Anand 90, Carlsen 100, Gukesh 75.
- Candidate version `ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0`,
  18 civil months, 447 events, 118 metadata pages, 497 score shards.
  Directory 113,136 decoded bytes / 36,130 gzip; maximum page 57,143 bytes.
  Manifest 548 bytes, SHA-256 `51d54ab8e740694fee7cc51849436aa89b937f1de48aafe3d45a7f654f7b4a00`.
- Independently derived profile companion version
  `573174ff4e5eaaf58b5e27d7b852a262ebf2ac4f6bb534480b3fa2aaae20a9f1`,
  399 per-player profiles with 14,442 exact side associations and zero
  unresolved. It describes collected records, not career or causal inference.
- Actual Gukesh addition: Narayanan–Gukesh, FIDE Grand Swiss, 29 October
  2023, [ASKCfobk](https://lichess.org/broadcast/fide-grand-swiss-2023/round-5/wDqmXlxz/ASKCfobk).
  Exact normalized game-score SHA-256
  `b20a4eed404a6ff91bb80218d432b3e0e8a6be015e45bead0c5bc2934c153f01`.
- Compressed normalized source `reserve-coverage-v6-supplement.json.gz`:
  201,635 bytes, SHA-256
  `11801d5ca4017cf42171b132665896cdf51a2166d85a9a75656c9cdba0c0835b`;
  decoded 1,057,847 bytes, SHA-256
  `4addcc696e84f67a86344f74f9fff0c5554c0965a675ba13202722da94da8b4c`;
  92 files. No original compressed broadcast archive is committed.

## Source archive pins

All 13 selected-source archive pins match the frozen official checksum
listing already preserved in the [monthly source ledger](grandmasters-source-ledger-v1.md).

| Source month | Official SHA-256 |
|---|---|
| 2023-10 | `9589177b519c848236fe684d28ad3cc2afa80a360755a31376efd7767a247452` |
| 2024-11 | `354d96760609711ce471c131339a3a999d83929cb790615be4d76fb00bd3a89d` |
| 2024-12 | `b2ae52c6cacfc078045760e2f4fd5e8e5ae3d24accf6d02fb8692d3fb5b02e9e` |
| 2025-10 | `77be4c998ca8d3b303928e1619f0f9dc2a03a71d5ab6a59d02d42291ae0524e3` |
| 2025-11 | `39deb43faf6e2f4569a76f369ca0a3b87aa7787330c9e2ff87705c6f3bf32ff1` |
| 2025-12 | `fadbe80ee65e9f8499578e934d7600ece69d09b1cf8abc75fdd3bd840f61e63f` |
| 2026-01 | `9abf10d106a8bf5ecd41359825b3bf55c2f124c8a790a380cb98844c2cca5dca` |
| 2026-02 | `ea977569917718b33940ba5379db2adad77d58876c29084294d357f15fe6a31b` |
| 2026-03 | `1a5ad83fc9f440dcdadde17b11cc81a953f4895aaf8b8588470b3078209dc7fc` |
| 2026-04 | `97b036f3a3639ae3be59c1508b1e18c76ac1b2e8fada4587d1b5c5a93c438d5d` |
| 2026-05 | `d212987f7972a70268809ff6c726acff8bf0987161aacd7647b160f8564f6a53` |
| 2026-06 | `65905d611c0d78d90ab57cd9edd3821f4119b46c22b5489fd7e265a74c6767b3` |
| 2026-07 | `714d0eb99f99fca8d791142038b6c59b5ca6a51b3339bd3891a92f4bdffcbf0c` |


## Release contract

Generate all previous editions and the new edition from their licensed
normalized source, verify exact staged V6 graph/profile companion and every
prior immutable file. Retain the former V5 pointer as `pilot-v5.json`.
Existing Starter and v1/v2/v3/v4 pointers and stored scoped offline pins
must continue to work. The latest pointer switches only after the entire
new edition is verified. Test the V4 and V5 scoped offline score handoff
after upgrade, exact Gukesh October 2023 score and opt-in profile, lazy
score downloads, existing Anand/Carlsen/Tal lessons and shared controls;
run mobile-first before desktop and compare the exact production artifact
before and after testing. No automatic bulk score import to the phone.
Physical Android verification remains separate.

**Status:** independent and full cold replays, final unit and candidate browser gates passed; normal pinned production build matched and hosted/public deployment verified.

## Profile reader correction

The first mobile Gukesh test exposed an existing mismatch: the generator
preserves descriptive classical time-control tags, but the reader rejected
keys over 100 characters. This made 12 V5 profiles and 28 V6 profiles
unavailable, despite correct counts and checksums. Official source descriptions
reach 179 characters. Correct the reader's bounded key limit to 256, keep
integer/total, version/hash and 16 KiB verified profile limits, and keep raw
clock labels out of the UI. The producer and all prior immutable profile bytes
remain unchanged. The regression accepts a verified 145-character description
and rejects oversized keys and invalid totals. An independent runtime-parser
test passed for all 1,596 actual V3/V4/V5/V6 profiles. The corrected new mobile tests (V4/V5 pin upgrades, Anand profile and Gukesh historical addition) passed; the subsequent responsive metadata correction and its final gates follow.

## Responsive player metadata loading

A repeated desktop Gukesh test timed out while the UI was still loading
metadata. Network trace showed 22 individually requested, verified selected
metadata pages in series (all actual responses were HTTP 200); no scores
were downloaded. Load only the distinct pages for the current visible player
slice in batches of at most four, preserving deterministic group order,
verified byte limits and checksums, exact metadata consistency, and abort
checks before/after each batch. No prefetch outside the requested slice.
New unit tests verify exact seven selected pages, maximum four concurrent
metadata reads, preserved order and no score requests, plus cancellation
before starting any subsequent batch. The previous candidate artifact
proof is superseded by the corrected runtime. Its original desktop traces
are retained; final gates run on the new artifact without changing timeouts.


## Final local data and regression evidence

An independent cold replay from the checked-in licensed normalized input
successfully generated every Starter/Expanded edition through V6. All 6,334
old immutable files and the exact V5 alias match their pinned checksums; the
entire new graph and all 400 profile companion files match independent staged
bytes. The final 8,700 generated files contain 105,947,608 bytes, aggregate
SHA-256 `5d9474645f07e6143046828e4dae92515d170e423ca206d2c59fca62eaee0d1e`.
Input fingerprint `8018d12de9a73f7893b36e2a97822a502b66ba857b505688b30a910683391c07`.
The cold per-file manifest exactly matches the independent candidate corpus
used for browser testing.

All 281 unit tests in 67 files passed. The final candidate build passed
TypeScript and Vite; all 37 distinct mobile-first and all 37 distinct
desktop browser checks passed on the same immutable artifact. Two desktop
loading timeouts occurred while the separate full legal replay was consuming
CPU; the exact original assertions and unchanged timeout passed in isolation
after the cold replay (Anand 17.8 seconds, Gukesh 26.4 seconds for their entire
tests). No skips or test weakening were introduced. The final before/after
production artifact hash manifests match exactly. The normal pinned production build verified and reused the exact 8,700-file cold corpus and matched all 8,739 tested production artifact files byte for byte (manifest SHA-256 `5979fac057789acee9ce4e6c50722a134cda86dffea32515d1dac685ec6637b3`). Hosted deployment and physical Android remain separate.

## Hosted and public verification

[Pages run 51797900733](https://github.com/lifehacker1/chesslens/actions/runs/51797900733)
for commit `76f341ea619533e8f9fac315193b8040cbe9888b` succeeded on 25 December
2026. All 281 unit tests in 67 files passed. The reviewed corpus cache was
absent or invalid, so the hosted builder independently performed a complete
cold replay of all editions. It merged 10,268 prior scores and 461 exact
new scores without duplicates, conflicts or ambiguity; verified all 10,729
legal scores, 399 GMs and 497 shards against the reviewed output pin.
184 mobile-first checks passed, followed by 181 desktop checks (three
mobile-only skips), exact artifact comparison and deployment success.

The public app independently matched the tested JavaScript SHA-256
`d2dbce383656e344f972f2e371ad3a7f37aa6277d8d6ff641c168b467547537b`
and CSS SHA-256
`1b10e0ced430fc13596451002b1f77007651219fd7032117880242799fe2b6a4`.
All seven catalogue pointers and sampled immutable scores and profile data
were fetched and verified, including the V5 alias and the new October 2023
Gukesh score, as well as retained Anand and Carlsen samples. Physical
Android and best-game selection remain separate.
