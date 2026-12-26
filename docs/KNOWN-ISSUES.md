# Known issues and verification gaps

[Task register](MASTER-TODO.md) · [Current evidence](PROJECT-STATUS.md)

No unresolved P0 was reproduced in this audit. This page separates user-visible defects from release history and checks that need equipment or credentials.

## GA06 · A fetched month can stay marked as missing (resolved and live)

**Impact** — On the portrait calendar a player can finish loading a year, see zero loaded months and retry indefinitely. The games still open. No record loss was observed.

**Reproduced** on `76f341e` in an isolated Edge context, 360 × 640, UTC, with intercepted synthetic Chess.com responses. No personal games were used.

1. Start with empty site data. Supply one February 2024 archive containing two distinct legal standard games. Give one a valid February finish timestamp and the other an end time of zero.
2. Open Games → Chess.com → Activity calendar → 2024. Choose Load year twice.
3. The summary still says “0 / 1 months loaded” and the February tile says “≥1 game”. Opening February shows “2 games loaded · February 2024 · Complete” alongside a warning that one game is undated. [Captured month](ui-design/audits/calendar-undated.png).

**Expected** — Report one fetched month, one dated game and one unplaced game. Preserve unknown daily counts. Offer retry only for missing or invalid sources. A user-triggered refresh may still replace the snapshot.

**Cause** — [Date aggregation](../src/chesscomActivity.ts) marks the day counts incomplete if any record has no date. [Year progress](../src/ArchiveCalendar.tsx) treats that flag as a missing download. [Source selection](../src/calendarActivity.ts) correctly sees no missing source, so the action cannot change the result. Earlier `5fa9fa5` made two source requests for two presses. The updated implementation made one. Opening the month separately fetched the game details.

**Resolution** — [GA06 local fix and evidence](ui-design/calendar-undated-coverage.md): independent archive retrieval and date placement, unknown daily counts retained. [Calendar unit checks](../src/calendarActivity.test.ts) and [browser checks](../e2e/recent-games.spec.ts) now cover mixed and all-undated records, a failed adjacent source, reload, genuine refresh, labels, day selection, unfiltered export and exact request counts. All 283 distinct units, 22 mobile-first and 22 desktop checks passed locally; [hosted and public verification](ui-design/calendar-undated-coverage.md#hosted-and-public-verification) passed.

## GA07 · Calendar Review return jumps down the list (resolved and live)

**Impact** — A selected day, search, speed and result filter produce 38 games. Page 2 and the current review stay selected after leaving Review, but the row moves 167 CSS pixels at 390 × 844 instead of retaining its previous position.

**Resolution** — [Reproduction and fix](ui-design/calendar-review-return.md): restore only the exact calendar account/month/day/filter scope and clicked game URL, otherwise retain normal current-game location. The regression and full related suites passed 16 mobile-first and 16 desktop checks; 288 distinct unit tests passed with two unchanged timeouts rerun in isolation. [Hosted and public verification](ui-design/calendar-review-return.md#hosted-and-public-verification) passed. Cases where review-status filtering removes the reviewed row and physical Android remain unverified.

## Resolved regressions

- **GA02 / IF01** — Reload after saving or analysing a filtered library, then reopen Games. Earlier checks expected Saved to remain active. Reopening Saved could also clear its selected collection. [Failed mobile gate](https://github.com/lifehacker1/chesslens/actions/runs/51753640918), [targeted fix](https://github.com/lifehacker1/chesslens/commit/5fa9fa543fc9522ca3d974f19e8b2bf1d8ec5afd) and [successful replacement](https://github.com/lifehacker1/chesslens/actions/runs/51756656784). Preserve Recent on fresh portrait entry and the previous filter on explicit Saved entry.
- Windows dev startup and pinned input line endings were corrected in `c9392d7` and `678dede`. See the [original audit](ui-design/audits/games-calendar/README.md). Keep the distinct module names and LF attributes.

## Reports awaiting evidence

| ID | What is known | What would settle it |
| --- | --- | --- |
| NG04 | A clock starting on initial launch was reported. Play already has visibility, pause and checkpoint handlers. | Record a fresh profile, a restored game awaiting resume, both colours, both clocks and first legal move on a real phone. Separate intended start timing from background drift. |
| RV04 | Review v4 uses expected loss and tactical evidence. A disagreement with another service alone does not establish a wrong label. | Freeze PGN, ply, engine, principal variations, depth and reviewer rationale. Repeat with negative controls. |
| IF05 / EN05 | Slow navigation has been reported. Bundle sizes, worker concurrency and synchronous storage are candidates. | Compare the same phone, game and cache with analysis paused and active. Capture long tasks before changing concurrency or retention. |
| ST03 / IF03 | Browser automation cannot confirm a registered live Drive account or physical Android behaviour. | Obtain consent and a test account for a disposable backup. Record installed PWA checks separately from emulation. |

## Test environment

Two all-history cases waited on `navigator.serviceWorker.ready` on the Vite development server. [Registration](../src/main.tsx) requires a production build. Use the Playwright preview against the built artifact. Keep the offline assertions enabled.
