# GM-08: check-evasion first-decision transfer pilot

## Scope and evidence

This is a second track under Learn → Training scorecard, alongside the existing
rook-endings pilot. It compares three baseline positions with three different
retake positions after the two Anand defense lessons. It does not estimate Elo,
prove a coaching effect, or equate the forms in human difficulty.

- Source: six distinct published broadcast games in the existing 10,142-game
  corpus, licensed CC BY-SA 4.0. No new game records or private data uploaded.
- Sample selection: 600 deterministic non-Anand games outside 4,350 selected
  curation candidate IDs and the 72 frozen engine-calibration event groups.
  Screened 25 check/knight-fork positions from 24 games. The six chosen
  positions span six event groups; no symmetry/color-swap duplicate.
- [Evidence](../data/master-coaching/check-evasion-v1-evidence.json):
  Stockfish Full 19.0.1, single-thread, fresh 16 MB hash, 1,000,000-node
  search restricted individually to every legal response. 393 principal
  variation plies independently legally replayed. Best-to-second gaps ≥200 cp.
  The two forms each have two White/one Black decisions; nine versus ten
  total legal replies and 34 versus 36 non-pawn/non-king pieces. The
  corresponding results are approximate matching, not human validation.
- Correct answers are engine-checked best replies, not necessarily master
  game moves. Do not expose solutions/source game links before both forms
  finish; assessment assets are client-side, not tamper-proof exam security.

## Interaction and progress contract

Use one existing shared tab strip and scorecard layout. One primary action;
the active test has only its existing shared board/flip controls, no hints,
review, evaluation, answer reveal or retry. 90 seconds per question, absolute
deadline retained across background/reload, immutable first legal submission.
The original rook-v1 IDs and decisions remain unchanged. Track choice persists
on this device. Switching tracks cannot restart attempts.

After all three baseline attempts finish, use the single primary action to
open the next Anand coaching position directly; back returns to this scorecard.
Track actual correct solves, explicitly distinguishing an assisted solve
from a reveal. Merely viewing/replaying/playing a position does not count.
A solve without a hint is not necessarily first-try or unseen. Only
completions strictly after the last baseline result and before the first
retake start contribute to the between-check report. A user can continue
without completing both lessons; show this explicitly instead of implying a
measured coaching benefit. Results show correct moves, timeouts and total
time separately, then allow review of the six positions and source license.
No private activity leaves browser-local storage.

Storage: new separate versioned IndexedDB key `coach-completions-v1`, no
database schema change or mutation of existing Endgames completion totals.
Each terminal coaching outcome has a stable UUID, versioned master game/ply,
timestamp and outcome. Atomic additive merge, local record wins on
duplicate ID; a retry preserves that ID. Old backups omit the field and
remain valid. Imported malformed/duplicate records are rejected; backups
include the ledger and existing independent scorecard attempts. These
personal records are not authoritative or synchronized automatically.

## Validation and next work

Run mobile first (360×640, 390×844, 407×904, 844×390), then desktop; check
both routes, wrong first move, timeout/reload, no premature answers, reveal
not solve, assisted vs unassisted, return to scorecard, original rook track,
backup/restore and exact game source/engine alternatives. The physical Android
gate remains separate. After first real user results, review transfer data;
add fresh delayed parallel forms and actual full-playout conversion/defense.
Named sparring bots, personal rating estimates, and causal claims stay outside
this pilot.

### Mobile geometry audit

The unchanged 360×640 rook scorecard from b3176c2 had a 268px board starting
at about y=298 and ending at y=566, under the unchanged dock (y=558); the
board tools were below the first screen. The active scorecard now puts the
track name in the shared heading and groups stage and timer on the same
line. No redundant title appears during an attempt. On 360×640 Chromium,
both tracks have a 270px board at y=227, ending at y=497, with the
44px shared tools row ending at y=549, above the dock at y=558. Larger
portrait checks maintain the existing board lane and short landscape
constrains the board by available viewport height. The dock itself,
piece theme, board rules and assessment timing are untouched. These
are mobile-emulation measurements, not physical Android acceptance.

Local validation on December 25, 2026: 232 unit tests across 54 files passed.
20 focused production-preview browser tests (Master archive and both
scorecard tracks) passed mobile first, then the same 20 passed desktop.
Browser tests included mobile portrait menu/dock clearance, landscape
square size, first legal moves, timer persistence, reveal versus two
actual solves, assisted classification, exact source links after both
checks, earlier rook route, library downloads, Review handoff and
backup/restore. The full normal corpus prebuild legally replayed all prior and current editions, then TypeScript and Vite built the production bundle. The full 4,211-file SHA-256 manifest exactly matched the independently tested preview (cmp passed). Hosted [Pages run 51712693928](https://github.com/lifehacker1/chesslens/actions/runs/51712693928) passed 232 unit tests, 171 mobile-first browser tests and 168 desktop browser tests (3 expected skips), with exact tested artifact comparison. Public HTTPS verified the same app assets, both coaching/assessment identifiers, all five catalogue pointers, selected score records and both profile versions on December 25 at 08:56 IST. Physical Android acceptance remains open.
