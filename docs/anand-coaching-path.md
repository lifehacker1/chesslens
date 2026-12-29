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
