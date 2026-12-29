# LE11: Connected Anand coaching path

**Owner:** dot-anand-path (model unknown), base `2a536a1fb539180e25be375e58bf1d9088367b98`, [issue #93](https://github.com/lifehacker1/chesslens/issues/93).

On the prior 360×640 Chromium production profile, the player biography
and list of recorded games were available, but there was no recommended
next exercise, no aggregate progress, and no direct assessment action.
Keep the same profile, game list, accessible board, Review controls and
dock. Put the coaching action ahead of the biography, using the existing
header, button styles and profile spacing. No new theme, engine or score.

| Module                    | Decisions                               |
| ------------------------- | --------------------------------------- |
| Check evasion             | Anand–Nie ply 42; Erigaisi–Anand ply 31 |
| Calculation/counterattack | Aronian–Anand 2013 plies 31, 33, 45     |
| Passed-pawn play          | Anand–Petrov plies 76, 78               |

The seven decisions are explicitly selected from the existing four games;
the Carlsen-perspective Chennai lesson remains independently available.
Source evidence and answer/alternative policy remain in the original
[defence](anand-defense-coaching-2026.md) and
[passed-pawn](anand-passed-pawn-coaching-2026.md) notes and original score.
The original PGN, orientation, Review position and Play starting position
are not rewritten. The sequence is a study order, not validated levels.

One next-decision action chooses the first untouched point, then revisits
assisted or revealed points. Status derives from the existing browser-local
append-only coach ledger; each point counts once (strongest outcome:
without hints > assisted > revealed), independent of repeat attempts.
Unrelated events do not affect the path. A save failure blocks the guided
advance until the same event ID is retried successfully; stale next reads
cannot reopen a closed exercise. A returning profile reloads persisted
progress, rather than showing an optimistic result. Exact current
recorded position can be opened in Review. Existing Play practice source
allows an optional validated `coachPath: "anand-v1"` return marker, so a
guided Play handoff can restore the appropriate profile and exact point.
No IndexedDB schema/engine/backup-format migration; legacy sources
remain valid, and optional metadata round-trips through existing backup.

The independent [check-evasion scorecard](check-evasion-scorecard-v1.md)
is accessible from the profile, with baseline-before-practice guidance.
Do not infer improvement, human difficulty or Elo from remembered
positions. The scorecard's first-decision, timed, fresh-position rules
and between-check completion window remain unchanged. Delayed unseen
forms, opening/endgame depth, additional levels and speed-specific
training remain partial; the unvalidated style sparring bot is separate.

## Verification

Mobile 360×640 before/after profile capture, 390×844, 407×904 and
844×390 button geometry/hit-target checks; test seven connected
decisions, wrong/assisted/revealed status, failed/ retried write, exact
Review and Play handoff, reloaded profile resume, alternate move and
scorecard route. Existing master-game and scorecard tests are retained.
Physical Android remains a separate acceptance gate.

Local result, 29 Dec 2026: production build and TypeScript passed;
375 unit tests in 78 files (the negative four-of-five corpus fixture
emits the expected error), eight focused mobile-browser checks first,
then the same eight desktop checks. Included the real guided Play
handoff/return, exact Review ply 33, assisted/revealed revisits, simulated
quota failure, both independent scorecards and Carlsen/Tal coaching.
The 360×640 baseline and final profile screenshots were inspected:
primary and assessment buttons now fit above the unchanged dock at
the top of the profile. Recorded game list remains accessible by
scrolling. No nested new card border. Register (91 tasks, 429 file
references), eight skill entries and three isolated-worktree checks
passed. Same 8,742-file production SHA-256 fingerprint before and after
tests: `aff93c1671c092a2a4a3ae0811d4d198bcef004939570f3cd7d8a7130df8cc63`.
All 8,700 master-corpus files, CSS, worker and engine files match the
previous verified Pages artifact; only four JS bundle filename pairs,
index.html and sw.js differ. Self-review only; protected CI and live
verification are separate release gates.

## Follow-up: opening plans (issue #109)

29 December 2026 · dot-anand-openings / unknown (runtime model label unavailable) · base `f0ba7720f66d113979e77dfdca85f4196c3ba2e0`.

Extend the same guided path with four **opening decisions first**, followed by the seven original decisions. All existing game and checkpoint IDs and their per-game order remain unchanged. A learner with the previous seven completions has 7/11 without hints and the first opening decision is next. This is an eleven-decision progression, not a rating, a complete opening repertoire or a simulated Anand bot. The fresh-position check-evasion assessment remains independent.

Source: [Anand–Gao, FIDE World Team Blitz 2026](https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-6/uq6Cjjm3/8KjYJtSW), 3+2, 20 June 2026, B90, 1–0, 81 plies. Exact normalized score from the already verified CC BY-SA 4.0 corpus; no new corpus download. Immutable pack `b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12`, source game `8KjYJtSW`, normalized score SHA-256 `6541bcf09938316aba8c29a3ddb2efef64aa3907da4c2ac0665425e7581156c2`. Source archive shard SHA-256 `ae37f91c4dd27d9ddcd3181d9fd180cd851cf0cbae92aa43e49ef4822d2e6de7`; deployed shard `2833a4337edbd6b9e34bcee3c52fa765ff70312e5ac1697bda86e5d60e6892d8` has identical selected PGN.

| Ply | Anand's recorded move | Actual reply | Screened alternatives | Recorded CP, d13/d14 |
| --- | --- | --- | --- | --- |
| 16 | 9.Qd2 | ...O-O | Qd3 | +25/+23 |
| 18 | 10.O-O-O | ...Nbd7 | None within gate | +33/+33 |
| 20 | 11.g4 | ...b5 | a3, Nd5 | +29/+37 |
| 24 | 13.g5 | ...Nh5 | Na5, Qf2 | +8/+11 |

Actual bundled Stockfish 19 Lite single-thread WASM, Hash 16, MultiPV 6, fresh engine for each full depth 13/14 search. [Eight raw completed searches](../data/master-coaching/anand-najdorf-2026-evidence.jsonl) (SHA-256 `629ac8d010786fd263a898b44b0e35d79522937c7ec8484fb99b99da7238b49e`); 722 PV plies replayed legally. Each recorded move ranked first in both bounded searches. A candidate qualifies only if it appears in both top-six lists and is within 20 centipawns of the best in each. Kb1 at ply 20 varied +26/−1 and did not qualify; non-selected moves are not necessarily mistakes. Actual source engine JS SHA-256 `ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a`, WASM `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de`. This is bounded analysis, not a claim of unique optimal moves.

Lessons explicitly distinguish alternatives from the recorded move and display the recorded position. The game illustrates plans and counterplay, not a free attack. Keep the same board/controller/menu, dock, engine, storage and scorecard. Rollback: revert this scoped change; the old checkpoint IDs and saved data remain intact. Four new IDs are stable so restored progress can be reused by the feature if reinstated.

[Matched mobile capture and test evidence](ui-design/audits/anand-najdorf-2026-12-29/README.md).
