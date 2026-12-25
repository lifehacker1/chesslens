# Verified public master-corpus reuse

## Goal and non-goals

Make ordinary UI and coaching builds faster as the public catalogue grows.
Never replace legal replay of new source data with a cache hit. Never include
personal games, browser-local records, engine caches or app build outputs in
this cache. Keep the existing mobile-first, desktop and exact tested-artifact
release gates unchanged.

## Trust boundary

The reviewed pin in `data/verified-master-pack-pin.json` identifies the source
commit whose normal full replay and production preview produced the known
corpus. `inputSha256` hashes sorted relative path, actual content SHA256 and
byte length for the complete checked-in starter and expanded corpus inputs,
all current transitive generators/verifiers, opening catalogue, package and
lockfile, and the installed `chess.js` package bytes. The preparation wrapper
is itself an input. Node 22 and 24 are allowed only for exact byte reuse; the
cache key is scoped by platform and Node major. Any other runtime replays.
A generator adding a new input or dependency must update the fingerprint
coverage and renew the pin after independent replay.

The output pin hashes *every* relative file path and content SHA256 as sorted
JSON pairs; the exact file count and total bytes are also checked. It derives
from the earlier verified full artifact, not from restored cache metadata.
This pins every pointer, manifest, membership index, score shard, attribution
notice and profile companion, including all historical editions. Restored
content cannot change the trusted output hash. Missing, extra, changed, linked,
symlinked or unexpected files/directories are rejected. The canonical tree
walk never follows symlinks in the pack. The full generated directory is
recreated before replay so stray or partial output cannot be published. If a
reviewed input regenerates different output, fail closed.

## Build and CI

`npm run build` and `npm run dev` call the verifier automatically. A matching
pin plus exact valid local output takes the fast path. Use
`npm run corpus:prepare:full` to explicitly force all three previous generation
steps (including each edition's independent legal PGN replay and graph checks).

The GitHub Actions deployment, PR and UI workflows restore only
`public/data/master-packs` with the exact matching pin key, computed after
`npm ci`; no prefix restore keys or fallback caches. If the source fingerprint
is not reviewed there is no cache step. Corrupt cache content forces normal
full replay; it cannot become new trusted content. GitHub caches are immutable,
so an invalid stored entry can require removing that exact entry administratively
for performance, not for correctness. Full build and mobile-first/desktop tests
still run once against the exact production artifact, compared before and after.

## Reviewing a new pin

1. Pull and verify changed inputs. Invoke forced replay in a clean checkout.
2. Independently verify the corpus graph, all legal scores, exact source
   attribution and retention of existing immutable versions. Validate production
   preview/mobile-first/desktop artifact; compare full artifact to normal build.
3. Record the source commit and `--input-fingerprint` from the wrapper. Derive
   output count, byte total and SHA256 from the independently verified complete
   artifact (`--output-fingerprint` may compare, not replace independent evidence).
4. Review and commit the pin explicitly. The tool never updates the pin itself.
5. Force a cold replay and check pin equality, then check the warm path and
   corruption/missing/extra/linked input tests. Measure time and compressed
   public-only cache transfer. Verify hosted artifact and keep physical Android
   acceptance separate.

Initial pin: 4,172 public files / 56,642,848 bytes; output SHA256
`81b9f51d5c94de3e15c143d194a650e18e49ce7fe195d7a1ba3ab5e5208035c0`.
Source normal full replay and independently preview-tested production artifact
from `5ddbcb9` (all five corpus editions; 10,142 current legal games, 399 GMs).

## Observed local verification

December 25, 2026: clean full replay succeeded in 17m30.031s in the cloud
checkout (Node 24.24.0), verifying all five editions. Actual output matched
all 4,172 files, 56,642,848 bytes and reviewed SHA256. Same-input warm check
via npm took 1.038s; 11,219,012-byte local gzip archive creation 3.003s,
extraction 0.733s, Node 22.24.0 restored-data check 0.670s. These are local
measurements (not GitHub network/cache timings nor mobile-engine performance).
248 unit tests across 55 files passed, including 16 new cache safety tests.
The normal build and the previously mobile-first tested 4,211-file full
production artifact matched byte-for-byte.
After gzip restoration the 4,211-file artifact still matched exactly. The
focused production archive/scorecard suite passed 20 mobile checks first,
then 20 desktop checks; post-test artifact SHA manifest was unchanged.
Hosted [Pages run 51718588941](https://github.com/lifehacker1/chesslens/actions/runs/51718588941) completed successfully: 248 unit tests, 171 mobile-first, 168 desktop (3 skips), exact tested production artifact comparison, and deployment. First exact Node22 cache key was absent, so CI replayed all editions (5m32.536s for the corpus replay) and saved that reviewed cache key after the successful job. The [next hosted run 51724185538](https://github.com/lifehacker1/chesslens/actions/runs/51724185538) hit the exact primary key. Restore plus exact corpus verification took ~2.34s (key logged 04:25:59.174 UTC, verified 04:26:01.512 UTC) instead of the previous 5m32.536s legal replay, saving roughly 5m30s of corpus preparation. The entire app build and both browser gates still ran: 250 unit, 172 mobile-first, 169 desktop (3 skips), exact tested artifact comparison and deployment. These timings are for corpus preparation, not total CI or engine response.
