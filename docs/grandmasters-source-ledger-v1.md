# Monthly broadcast source ledger: v1

This is the first resumable collection audit, not a published game edition.
The [source ledger](../data/master-curation/source-ledger-v1/ledger.json)
records 19 independently checksum-verified local month files, including
six newly fetched and screened for the first ten-player editorial cohort
(2024-11/12, 2025-10/11, 2026-02/03). It records the original official
checksum listing, exact file paths/bytes/hashes, attribution, real recorded
retrieval time for new files, and separately the date evidence of earlier
staged files. A previously pinned input does not imply all its games were
published. The earlier 2022-05/06 and 2023-10 scans checked Anand only.

The official source is [Lichess broadcast exports](https://database.lichess.org/#broadcasts),
CC BY-SA 4.0. Retain game-level source URLs and license notices. This
permits sourcing licensed factual scores as described; model training and
redistribution/output obligations are a separate review. Do not publish
raw archives, third-party annotations, private saves or credentials.

Six new archive scans screened 581 distinct legal candidate scores for the
ten-person cohort. The candidate selection and staging merge are separate
from this ledger. None are promoted to approved learning games by these
counts and no public catalogue version changes in this increment.

## Reproduce, fetch deliberately, and resume

Use a writable staging directory outside Git, a local copy of the official
[checksum list](https://database.lichess.org/broadcast/sha256sums.txt),
and a separate mutable ledger output outside the checked-in frozen snapshot.
The script compares the official list to exact prior reviewed input pins,
scans already-present local files, and fetches only explicitly queued months.
It verifies full SHA-256 before atomic local promotion, skips verified files,
retains changed files for investigation and quarantines interrupted or
mismatching downloaded bytes. Single writer lock, 100 MiB cap, up to three
bounded retries for transient failures; HTTP 429 pauses. Stale lock after
hard interruption must be inspected before removal. No data automatically
published or used to train a policy.

```sh
python3 scripts/stage-broadcast-ledger.py . /tmp/chesslens-broadcasts \
  data/master-curation/source-ledger-v1/official-broadcast-sha256sums-2026-12-25.txt \
  /tmp/chesslens-source-ledger.json --fetch 2024-11
# Repeating the command should skip an already verified local file.
# Independently test staging behavior using synthetic bytes; no network:
python3 scripts/test-stage-broadcast-ledger.py . \
  scripts/stage-broadcast-ledger.py \
  data/master-curation/source-ledger-v1/official-broadcast-sha256sums-2026-12-25.txt
```

Seven offline fixture scenarios cover first retrieval, repeat, changed file
retention, interrupted partial, checksum mismatch, rate limiting and bounded
503 retry. A dedicated repository test checks the immutable ledger against
the official pins, exact candidate counts, staging state and attribution.

## Local verification

The first Anand batch and source-ledger evidence increment passed all
271 unit tests in 65 files and the normal production build on main
`9724ba3`. The 4,172 previously verified public corpus files were reused
after integrity checks; the full 4,211-file production artifact matched
the preceding release byte for byte. The evidence increment at `49b903a`
was deployed through [Pages run 51745192165](https://github.com/lifehacker1/chesslens/actions/runs/51745192165):
271 unit tests, 177 mobile-first browser checks, 174 desktop checks and
3 skips; benchmark run 51745192146 also passed. The public production
bundle, all five catalogue pointers, profile samples and exact source
score were independently verified.


## Follow-on reserve selection

The [V6 reserve coverage audit](grandmasters-reserve-coverage-v6.md) uses 15
already verified archive files for targeted screening; 13 pinned source
months contribute 461 exact selected scores. Each pin matches the frozen
official checksum listing. That audit records exact source credit,
independent legal replay and retained associations, as well as separate
release gates. The frozen v1 ledger itself is unchanged.
