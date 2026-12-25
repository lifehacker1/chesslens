# Targeted catalogue expansion: edition v5

The v5 collection builds on the current published v4 (10,142 unique legal
games, 399 formally verified GM profiles). It adds 126 verified normalized
scores from six official checksum-pinned Lichess broadcast month archives:
2024-11/12, 2025-10/11 and 2026-02/03. The [source ledger](grandmasters-source-ledger-v1.md)
records source attribution, official hashes and staging counts. Source scores
retain individual broadcast URLs and CC BY-SA 4.0 credit. No raw archive,
third-party annotations or private game records are committed.
The compact delta in `data/masters-pilot` is only 55,962 compressed bytes
(294,022 decoded), not a second copy of the 10,142 original scores.

## Exact independent staging evidence

- Six screened sources yielded 581 unique legal candidate scores;
  55,748 legal plies independently replayed. Prior IDs and canonical
  ordered score identity checked before selection.
- Select 126 unique scores to fill the first ten-player editorial cohort
  toward 75 collected games per player, then requested Anand/Carlsen
  buffer of 100 where source data allows. They add 222 player-game
  associations; no duplicate or conflict.
- Full merge and partition verified 10,268 legal scores, 399 profiles,
  13,776 player-game associations, 103 profiles at least 50 collected
  and 13 at least 100. All previous 10,142 exact PGNs and metadata
  retained, except internal regrouping of score shards.
- Anand 90, Carlsen 100, Gukesh 74, Humpy 75, Vaishali 75, Assaubayeva 99,
  Zhu 75, Caruana 151, Ivanchuk 75, Le 75. These are collected-game counts,
  not counts of individually approved best games, lessons or named bots.

Version `6c3e4a36b1eda7ebababeb1afb3c23a921e3992bfdae1830ecf1c9386b477514`,
16 civil months, 381 events, 114 metadata pages, 431 score shards. Root
directory 112,176 decoded bytes / 35,861 gzip bytes. The independently
derived profile companion has 399 profiles with all 13,776 exact side
associations and zero unresolved. Its version is
`9b61780ac3cc4eade04dc61d6abe8f1d167fc2ed7f895c5a54bbc02ea2464b7a`.
No strengths or weaknesses inferred merely from counts or ratings.

## Preservation and release contract

The full cold replay is mandatory because the source input changes.
Generate all previous editions and the new merged edition, verify the
exact staging graph and profile companion, and retain all previous
immutable version paths. The old v4 catalogue pointer remains available
as `pilot-v4.json`; starter and v1/v2/v3 pointers are unchanged. Old
coaching references and saved offline pins remain bound to their original
version, not the mutable new default. Switch `pilot.json` only after the
new version is fully generated and verified.
The generator does not automatically import the user's Chess.com games
or automatically download game scores onto the phone.

Expected retained output: 6,335 files, 80,752,138 bytes. This is hosted
immutable release history, not required local phone storage. The phone
still fetches bootstrap and selected metadata/score shards on demand.
Explicit offline downloads remain controlled by the existing quota,
cancellation and scope rules. The new browser regression opens an actual
v4 September 2026 Anand scoped pin, validates the exact old source PGN,
switches to v5, deletes the latest pointer from cache and reopens the
saved v4 score offline at the exact Review ply. Existing historical
v1/v3 download regressions remain in place.

## Local release evidence

The original complete cold replay succeeded, including all starter and
expanded editions, with no prior score change or conflicting merge. The
independent output verifier matched 4,171 prior immutable paths plus the
exact v4 pointer alias, all 1,761 new version files and 400 new profile
files. The verified input SHA-256 is
`add87eaa59b28f6078e58d8daa6121d00810e3960f4d8696ec558c83de3d945b`;
6,335 output files (80,752,138 bytes) digest
`3836351a09880075e62c4599efb094c059bb33468d6f072f7a17993757875330`.

Integrated and retested on the repaired `5fa9fa5` main after preserving
parallel Calendar/List changes. That predecessor deployed via
[Pages run 51756656784](https://github.com/lifehacker1/chesslens/actions/runs/51756656784):
271 unit tests, 178 mobile-first and 175 desktop checks (3 skips), exact
artifact manifest and public v4 corpus/asset verification. The portrait
Saved-entry repair preserves the selected collection after fresh Recent
entry and reopening Saved; desktop behavior and the dock are unchanged.

Local integrated v5 gates passed 272 unit tests in 65 files, 32 distinct
mobile-first checks and 32 distinct subsequent desktop checks. The mobile
suite initially passed 29 and timed out on three unchanged regressions;
all three passed on isolated reruns with the original timeouts. Desktop
coverage also includes completed checks from the interrupted invocation,
the remaining exact test addresses and successful isolated integrity retry.
The Carlsen coaching backup test had a separate deterministic coordination
issue: active Review analysis intentionally disables backup export. It now
stops analysis via the existing user-visible control before each Review
handoff leaves the board, retaining all position and backup-content assertions.
The revised test passed mobile first (41.7s) then desktop (34.2s). Only the
test changed; all runtime artifact bytes are identical. All expected addresses
matched distinct passing results; no assertions or deadlines were weakened.
The same 6,374-file production artifact passed before/after SHA-256
comparison. Hosted full replay or verified reuse, mobile-before-desktop
CI, artifact identity and actual public HTTP verification are still required
before v5 may be marked released. Physical Android acceptance remains separate.

## Hosted release and public verification

Published as `3994a17` through [Pages run 51766560225](https://github.com/lifehacker1/chesslens/actions/runs/51766560225). The cache was absent; GitHub independently replayed all starter and expanded editions, verified 10,268 legal unique games and 399 profiles, and matched the reviewed corpus digest. The complete hosted gate passed 272 unit tests in 65 files, 179 mobile-first browser checks, then 176 desktop checks (3 skips). Production artifact checksums matched before and after testing. Actual public HTTP verification confirmed exact JS/CSS and all six catalogue pointers, the unchanged historical v4 edition, original score hashes, profile manifests, and new exact Anand, Carlsen and Gukesh scores and counts (90, 100 and 74). Released and verified 25 December 2026. Physical Android acceptance remains separate.
