# Next increment: partitioned master index (proposed, after 3,350 release)

The combined catalogue compact index is 1,718,234 decoded / 175,851 gzip bytes, close to the existing 200 KiB gzip budget. Do not increase limits to fit 10,000. Distinguish archive edition v2 (still manifest schema 1) from a new partitioned schema. Keep existing Starter and both prior Expanded immutable versions available; maintain schema 1 path and previously saved pins.

## Small implementation steps
1. Define a versioned partition manifest/directory, hashed and bounded. Root bootstrap contains roster, date groups with coverage/counts, and typed refs for metadata pages (not all game metadata). Each canonical game row lives in one month/page partition; player and event grouping maps reference canonical IDs and partition refs rather than copying scores. Stable game IDs and exact PGN civil dates. A small per-shard hashed membership descriptor allows validating exact score keys without global index load. Never publish pointer until every ref is verified.
2. Add backwards-compatible readers + isolated tests, build a real/staged corpus partition model and measure bytes. On entry fetch only directory/roster; player selection fetch only the needed metadata; All games initially newest page, date filters select partitions, search/result filter cancels stale requests and clearly reports unloaded or failed partitions rather than false "no results". Preserve 30 rows/page and Review exact game/ply handoff. No dock/layout changes.
3. Add schema 2 explicit full-player / year / month download planning; pins store exact version+scope and verified partition/score refs; reopening uses cached directory/pages/shared dependencies independently of latest pointer. Cross-scope removal preserves other shared score files; old schema 1 pins remain readable. Corrupt, quota, partial, concurrent and offline tests.
4. Integrate 10k+ actual licensed canonical-deduplicated games from additional official months with provenance and roster facts. Report distinct unique and association counts, curated versus collected, measured bootstrap and per-page latency, cache bytes and release time; synthetic fixtures only for tests, never as corpus data. Preserve old versions. Build replay/integrity mandatory; future CI efficiency can move immutable legal replay to a verified data-artifact build on changes without weakening verification. Physical Android acceptance separate.

Do not claim 10k is delivered from 3,350 collection. No named bot claim until held-out player-style gates; engine difficulty calibration independent of data growth.

## Prototype on actual 3,350-game edition

Schema 2 staging now has a bounded reader/writer prototype; **no application
pointer is activated**. `scripts/partition-masters-corpus.mjs` independently
replays the normalized source, assigns each canonical metadata row to one
chronological month page, emits player/event ID references and per-shard
membership descriptors, hashes every file and writes candidate.json only
in a new non-public stage. `scripts/verify-partitioned-master-pack.mjs`
independently checks graph counts, exact membership, ordering and all
referenced bytes, including score files. Small manifest identifies the
hashed directory; roster and month descriptors have bounded lazy refs.
`src/masterPartitionReader.ts` opens only manifest/directory, then selected
player/month metadata partitions and one requested score shard. Browser
cache adapter, versioned pin management and UI migration are next; schema 1
reader remains the production app path.

| Actual verified prototype | Result |
| --- | ---: |
| Games / players | 3,350 / 174 |
| Metadata pages (max 100 rows) | 36 |
| Months / event groups / score shards | 4 / 101 / 119 |
| Root directory decoded / gzip | 46,086 / 15,245 bytes |
| Previous whole index gzip | 175,851 bytes |
| Largest metadata page | 57,086 bytes |
| Largest player association index | 11,786 bytes |
| Manifest | 546 bytes |
| All partition files including scores | 7,866,648 bytes |

The actual directory bootstrap is 91% smaller; the full player metadata
and score files are still fetched on demand (no claim of measured physical
Android speedup). Source legal replay and independent graph verification
passed. Prototype version
`8751be8e26a96600f7c63b844d0c99324d21f6cd0f359aa54d5d73919e987558`.
Four focused graph/lazy-reader unit tests and one separate actual-directory
Anand reader smoke passed: it opens the real 174-player directory, retrieves
only Anand's ten game metadata references/pages and one requested score.
Checksum corruption and cancelled/invalid scope reads fail closed.

A new August–November source intake has selected 10,000 legally normalized
games and 399 verified GM profiles, with all 3,350 earlier score IDs,
PGN bytes, metadata and prior roster associations unchanged. Independent
full replay/partition validation is required before publication; the
staged monolithic gzip index (~517 KB) exceeds the existing boot budget,
which is precisely why the partitioned reader matters.

## Staged 10,000-game edition and application integration

Independent normalized source legal replay passed: **10,000 unique legal
games, 399 verified formal GM profiles, 355 score shards**. All 3,350
previous score IDs, texts, metadata and player associations remain unchanged.
76 profiles have at least 50 collected games, nine at least 100; these are
not curated best-game selections. Anand has 10, Carlsen 75, Caruana 141,
Ding 41. Source civil dates: March 11, May 1, July 85, August 3,332,
September 1,882, October 1,955, November 2,734.

| Actual verified graph | Result |
| --- | ---: |
| Games / players | 10,000 / 399 |
| Metadata pages / months | 104 / 7 |
| Event groups / score shards | 305 / 355 |
| Root directory decoded / gzip | 109,644 / 35,265 bytes |
| Previous monolithic 10k index gzip (rejected by budget) | 517,392 bytes |
| Largest metadata page / player group | 57,143 / 17,952 bytes |
| Manifest / total version files | 547 / 22,871,094 bytes |

Independent full graph checks passed for version
`8cf3d098d3a9c89d0b4af448de46af428afc030d4db829d03dc8607cce9acb82`.
The new bootstrap is about 93% smaller than the rejected monolithic index;
this is byte size, not measured device latency. Do not load scores until
selected or explicitly downloaded. All games page loads only intersecting
metadata partitions, scoped search is explicit and cancellable, with exact
verified coverage before showing no matches. Player metadata group contains
the exact date references. The existing Current Masters views, shared
action primitives, horizontal game replay and Review hand-off are reused.

Schema 2 version/scope pins use a separate namespace in the same public
cache; each stores immutable pointer and exact verified dependency refs.
Full metadata + selected scores are independently re-read offline before
pin completion. Removal deletes only unshared score files; malformed
other pins retain bytes. No private data, auto-downloads, or new dock.
Schema 1 Starter, 1,150 and 3,350 editions remain available, with historical
pointers and unchanged legacy pins. Event-scoped download, explicit version
update, broader source/partial-date ingestion, curated profiles and
physical Android acceptance remain open. Release requires actual
mobile-first and desktop browser checks, build and live SHA verification.

The four normalized compressed source chunks are pinned individually and
together in `scripts/prepare-partitioned-master-pack.mjs`. The build joins
them, checks decoded count, license and exact bytes, then runs independent
legal replay and graph verification before publishing the latest pointer.

### Local acceptance before GitHub deployment

- 215 unit tests across 49 suites passed; the exact normalized v3 source
  archive was decompressed, independently legally replayed and graph-verified,
  then production TypeScript/Vite build passed. The generated dist graph and
  all three historical/current prior pointers were independently checked.
- Six targeted mobile browser tests passed before six matching desktop tests:
  actual 10000/399 lazy entry, date pagination and completed search coverage;
  scoped Anand pack and exact same selected ply after offline reload even
  without latest pointers; legacy Starter and 1150 packs survive catalogue
  upgrade; actual 3350 historical browsing; source failure gives retry/back,
  never false empty results; legacy shared full/month pack removal preserved.
- Mobile touch rendering checked at 360×640, 390×844, 407×904 and 844×390;
  date/download controls were 44px high, no horizontal overflow. Physical
  Android remains unverified. No new dock or board-specific styling.
- FIDE December 2026 rating data was refreshed and previous profile metadata
  cross-checked; source extract SHA-256
  `dd696418d9762c6f2dc53f206711121d21cccedbe575a9190d4c272a8b0f5ac5`.
  The full rating dump is not published. Full CI and live verification remain
  the release gate.

### CI recovery and build efficiency

The first 10,000-game push (`dffda4c`) passed all 215 unit tests, but
[Pages run 51694627213](https://github.com/lifehacker1/chesslens/actions/runs/51694627213)
failed **before browser execution**: Playwright's default webServer 60,000ms
readiness deadline included a full corpus legal-replay prebuild. No mobile
assertion failed; desktop and deployment were correctly skipped.

Build the exact production bundle once per workflow, independently rechecking
all normalized source scores, provenance and graph integrity. Run the entire
mobile gate against that prebuilt distribution, then the entire desktop gate,
and deploy the same tested bytes with an all-files SHA-256 manifest comparison.
Both PR validation workflows use the same prebuilt gate. The prebuilt flag
fails if dist/index.html is absent; no fallback to an unverified dev server.
A normal local Playwright run still builds and independently validates the
corpus, but has an explicit separate readiness window for the larger corpus.
The mobile/desktop assertions and test deadlines are unchanged.

Recovery local acceptance: all three workflow YAML files parsed with exactly
one build step and unchanged mobile-before-desktop test invocations. Missing
prebuilt artifact guard failed closed. Three real-data browser regressions
passed mobile first, then three desktop, using the actual configured
prebuilt webServer (not an external test server); complete dist file digests
were identical before and after both gates. Full successor CI remains the
release gate.

## Optional companion: collected-game insights

Starting with the 10,000-game edition, derive a separate content-addressed
companion from the same legally verified input; do not modify the game
manifest, partition checksums, pin formats, or prior catalogue pointers.
The profile pointer is keyed by the exact corpus version. On explicit
"Collected-game insights", verify the companion manifest (63,481 decoded
bytes), all 399 profile IDs/counts against the active directory, then fetch
only the requested profile (at most ~1.5 KB). Validate its identity, dates,
result counts, opening counts and clock coverage. Verified previously viewed
insights can be read offline; no score fetch or automatic player pinning.
Missing or corrupt data is optional and recoverable, and never replaces or
blocks games. The scope is the complete collected catalogue sample, not a
career record, strength estimate, or a filtered/downloaded date scope.

Build derives exact FIDE-side associations from normalized PGN headers,
not name strings. 399 profiles / 13,321 player-game associations / zero
unresolved sides. 44 players appear in just one collected event; 6,174
associations (46.3%) lack documented time controls. This is factual coverage,
not 399 curated repertoires, achievements or style-model evidence.
Companion version
`f99234a2a50d49f3d084ffb5fa4fd84eb53213d76c2eebe4962fdb843dace029`.

Local profile companion acceptance: 221 unit tests across 50 files; actual
production build replays all old and current 10,000 legal scores, verifies
the immutable partition graph and generates all 399 companion files.
Independent actual dist byte length/hash verification of the manifest and
all profiles passed. Five focused mobile-first and five desktop browser
checks passed, including explicit lazy profile fetch, recoverable selected
file failure, scope clarity after a date filter, and offline re-opening of
a previously viewed profile. The new controls were checked at 360×640,
390×844, 407×904 and 844×390; 44px minimum target and no horizontal
document overflow. Physical Android remains separate.

10,000-game release verified live December 25, 2026 IST:
[Pages run 51695292725](https://github.com/lifehacker1/chesslens/actions/runs/51695292725)
passed 215 unit, 167 mobile-first browser, 164 desktop browser, 3 expected
skips, exact tested artifact comparison, deployment. Actual production HTML
served index-BCPh7K9H.js (1,808,066 bytes) and index-VchS89A0.css
(184,192 bytes); both HTTP 200 and SHA-256 checked. Verified all 3 earlier
immutable pointers, manifests, index/groups/notice/selected score bytes;
new schema-2 pointer manifest, directory, event and score index, Anand
group and exact selected metadata/score/membership verified on live host.

## Targeted 10,142-game catalogue (v4)

Instead of publishing a second full source archive in Git, keep the 10,000-game
normalized v3 envelope and add a pinned 63,817-byte gzip delta (142 independently
legal-replayed games, 44 envelope files). The new build reconstructs v4
deterministically, checks merge duplicates/conflicts/ambiguities, and verifies
prior player facts, canonical IDs, score text and metadata associations before
publishing. Both partition graphs and profile companions remain immutable;
`pilot-v3.json` retains the previous 10,000-game edition. The current pointer
changes only when both graphs are validated. No automatic offline downloads.

Coverage suppliers are official Lichess broadcast archives under CC BY-SA 4.0;
the delta retains exact FIDE header identities, original source links and
checksums. Six recent months were screened for the 24 near-50 profiles; the
April/May intake closed remaining gaps. December 2025 and January 2026 yielded
55 additional exact Anand FIDE identities. Older sampled archives lacking exact
FIDE IDs are not silently attributed to a player. The source archive checksums
are preserved in the merged index and notice. No raw broadcast archives,
ratings dumps, or proprietary annotations are checked in.

The 142 additions target collection coverage, not "best games": independently verified
10,142 unique games, 399 profiles, 101 with at least 50 collected games; Anand
87 games across 13 event groups. Added Anand clocks: 26 at 3+2, 20 at 15+10,
14 at 15+5, 17 unknown; earlier 10 also have unknown clocks. No classical
coverage or style/strength claim is inferred. Independent merge verified all 10,000 prior canonical IDs, PGN bytes, player facts and metadata/associations unchanged; no duplicate, conflict or ambiguous source rows. The new partition graph is 110 pages across 12 months, 346 events, 396 shards, 35,613 gzip bytes for the directory; 13,554 FIDE player-game associations with zero unresolved sides. Local production build passed and reproduced the exact 4,211-file application artifact tested independently (SHA-256 manifest identical); 225 unit tests, 17 mobile-first archive browser checks followed by 17 desktop, plus final latest-edition matrix and desktop rerun. All 399 profiles in both v3 and v4 companions verified by bytes and digest; [Hosted Pages run 51704037287](https://github.com/lifehacker1/chesslens/actions/runs/51704037287) passed 225 units, 169 mobile-first, 166 desktop, 3 expected skips, tested artifact comparison and deployment. Actual hosted JS and CSS checksums matched; all five immutable pointers and selected old/current score and profile files verified, including Anand 87 and Carlsen 76.

**Next curation gate:** maintain a separate canonical-ID teaching index:
event diversity, both colours/outcomes, distinct opening structures, verified
middlegame and endgame teaching moments, and short selection rationales.
Compare held-out events separately for any style model; don't use catalogue
counts, open profile insights, or selected game results as bot validation.

Metadata-diversity candidate selection (not curated): 50 per each of 101
profiles (5,050 associations, 4,350 distinct games). Every candidate set
includes at least 15 each colour, at least three event groups and wins/draws/losses.
Anand's 50 are 25 White/25 Black covering 13 events, 21 ECO families,
14 wins/20 draws/16 losses, 34 known-clock records. These are candidates
for engine/coach review, not 5,050 finished lessons.
Use `node scripts/select-master-curation-candidates.mjs <verified-source-stage> <new-output.json>` to reproduce the candidate index without downloading or duplicating scores. Integer diversity scoring and stable ID tie-breaking matched a separate Python selection on all 5,050 ordered associations.

### Follow-on: keep routine UI CI fast as archive grows

V4 stores just the compressed delta in Git, but a cold build replays the
immutable v3 source and reconstructs/verifies v4 again. As data scales, move
verified immutable data generation to a separate reproducible data-artifact
job keyed by the exact input archive hashes, generator/verifier code and
locked chess.js version. On ordinary UI commits, retrieve only the exact
previously validated artifact declared by those pins, independently check its
entire manifest graph, file bytes and digests, then build the application and
run mobile before desktop against the resulting exact deployment artifact.
A new/changed data source or any generator, verifier or dependency change
must run full legal replay and regenerate the verified artifact; missing or
mismatched artifacts must fail closed or rebuild from source. Never skip
replay on unvalidated inputs, increase data budgets to hide a scaling
problem, or deploy a different artifact from the one tested. Keep the
current full replay build until a separate artifact-integrity regression
demonstrates the same guarantees.

### Reviewed immutable corpus cache (separate acceleration increment)

See [verified-corpus-cache.md](verified-corpus-cache.md): fingerprint source,
verifier, dependencies and every generated output byte before reuse. Unknown
inputs, absent/corrupt output or unsupported runtime trigger the original full
legal replay; reviewed-input output mismatch fails closed. Mobile-first and
exact tested deployment artifact checks remain mandatory.
