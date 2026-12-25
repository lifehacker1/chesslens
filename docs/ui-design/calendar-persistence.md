# Persistent Chess.com activity calendar and all-history generation

Requested 25 December 2026: "Persist the activity calendar once generated";
provide an option to generate all history, and reuse saved games where possible.
This is the follow-up to the existing portrait year → month → day calendar.
Preserve the Recent-first portrait entry, bookmark filters, Review return,
shared controls and dock. The calendar is user data; never put it in GitHub.

## Storage and counting contract

- Keep a versioned, account-scoped IndexedDB archive **activity index**:
  validated source archive URLs, last verified index time, and for each
  successfully retrieved UTC source month compact distinct game identity and
  finish-time records (no PGN, analysis, rating or duplicate game-library
  record). Derive local daily/monthly/yearly counts from the source records;
  a timezone change recomputes local days without new network requests.
- Retain generated activity permanently until the user clears local storage
  or requests a refresh. Display the last successful refresh. A previously
  fetched historical source can be reused; open/current source months remain
  snapshots and can be explicitly refreshed. A new or changed archive index
  can reveal new adjacent sources; incomplete coverage stays visibly partial.
- On initial Calendar entry, show locally persisted index/activity data first;
  missing or failed archive sources remain unknown, not zero. Offline entry
  must work using the saved index and compact records, without attempting to
  impersonate a fresh network success. On explicit refresh, retain prior valid
  snapshots until a new valid response replaces each source atomically.
- Saved games with trustworthy Chess.com URLs, exact finish timestamps and
  account membership can seed counts when no full source record exists. Treat
  these as lower bounds, never proof of an otherwise empty day. Deduplicate
  by canonical game identity; never sum overlapping saved and fetched games.
  Complete archive downloads can record the compact activity index from their
  existing response, avoiding a second request. Older saved collections with
  only `finished` URLs and lossy per-game metadata do not independently prove
  full source coverage; don't turn their missing records into zeroes.
- Calendar counts alone do not promise offline viewing of every PGN. Opening
  a month/day with unsaved games may fetch missing scores; separately saved
  game PGNs stay in the existing Library and must not be re-downloaded or
  overwritten just to generate the calendar.

## Interaction and jobs

- Years screen: primary action **Generate all history** when missing source
  coverage exists; after generation label coverage and last checked time.
  Keep existing **Load year**, and an explicit refresh for recent/open months.
  One serial request at a time, no burst of archive endpoints. Count progress
  by distinct source months, deduplicate adjacent sources across the entire
  job, commit each valid source immediately and resume only missing sources.
- Cancel on demand, stop on rate limit/partial response or account change;
  retain completed sources and show Resume. No automatic all-history network
  download. No automatic saving of PGNs or analysis. Preserve recent and saved
  filter separation; archive date filters still compose with current list,
  selected day, export, pagination and exact Review return.
- Use the existing shared button and status styles. Never cover the dock.
  Do not silently hide an offline/storage failure or count an unverified month
  as complete. Consider explicit cache clearing via existing storage controls.

## Acceptance gates

1. Generate all for synthetic account with multiple years, overlapping UTC
   boundaries and duplicate IDs. Assert one fetch per unique source, exact
   date counts, one serial request, saved summary after reload/offline.
2. Cancel/rate limit after a completed source; reopen app and resume exactly
   missing sources; no partial record marked complete. Retry current month
   does not double-count games. An archive index gaining a new adjacent source
   downgrades incomplete local coverage until that source is fetched.
3. Account switch does not expose another account's saved data; timezone
   change correctly reassigns boundary dates without new network requests.
4. Partial saved games show only known lower-bound dates; duplicate saved and
   downloaded IDs count once; a previously complete downloaded source
   contributes without fetching it again; unknown/undated are distinct from 0.
5. Mobile-first 360×640, 390×844, 407×904 then landscape; fresh Recent entry,
   calendar persistence and filter/review round trips, no overflow/dock change.
   Desktop calendar parity; existing archive and Library regressions stay green.

Status: deployed, hosted regression gates and public artifact verified. No personal archive data in source, fixtures or repository.

## Verified local implementation

The versioned compact activity index persists complete source responses and
account archive lists in IndexedDB, independently of the expiring raw game
cache. The source-month plan deduplicates adjacent URLs, reuses downloaded
archive responses and saves each completed request. The explicit **Generate
all history** action has progress, cancel/resume and a latest-listed refresh.
Saved local game metadata contributes only known dated lower bounds when
source coverage is missing. The offline calendar has a read-only daily grid;
a live incomplete response always keeps the interactive Activity disclosure
and explicit retry, including a zero-row partial response. The existing
Recent-first portrait entry, Review return, saved filters and dock remain.

Final local proof: all 275 unit tests/66 files passed, normal pinned production
build passed (unchanged 6,335-file public master corpus), all 20 distinct
mobile-first tests then all 20 desktop tests passed on the same production
artifact. The focused cases cover multi-year generation, rate-limit resume,
reload after clearing the ordinary game cache, offline daily counts, zero
additional archive fetches after saved download, and partial-day unknown/retry.
Previous runtime was rejected when desktop zero-row partial response hid the
live disclosure; this was corrected without changing existing assertions.
Physical Android remains separate. Hosted and actual public verification follow below.

## Hosted and public verification

[Pages run 51776503899](https://github.com/lifehacker1/chesslens/actions/runs/51776503899)
for commit `fc921884b22ff9deeb6139a2ca04c8566bbbaa1b` succeeded on 25 December
2026. All 275 unit tests in 66 files passed, followed by all 181 mobile-first
browser checks and 178 desktop checks (three mobile-only skips). The reviewed
6,335-file master corpus was verified and reused, the tested production
artifact remained unchanged, and deployment succeeded. The public app was
independently fetched and matched the tested JavaScript SHA-256
`7438534efa5cd81f23708270da013413c09e061fbe7455438018441a09370532`
and CSS SHA-256
`1b10e0ced430fc13596451002b1f77007651219fd7032117880242799fe2b6a4`.
All six published catalogue pointers and sampled source scores/profile data
were verified, including the unchanged 10,268-score V5 corpus.

The physical Android acceptance gate remains open. Browser tests use synthetic
accounts and archived responses, not personal game data.

## Follow-up: month rollover

See [Refresh latest month discovery](calendar-rollover.md). The refreshed
archive index must discover newly published sources, retain saved history
on failure, and load only missing or latest boundary months. Local mobile
and desktop regression gates passed; hosted verification pending.
