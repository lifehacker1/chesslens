# New game workspace

See [Learn flows and position practice](learn-position-practice.md) for the proposed session types, source labels, and return routes.

The New game destination replaces the modal used for engine play. Review, Games,
New game, Learn and More remain available through the shared navigation. More
contains My Patterns and Settings. Challenge remains unimplemented until its
product scope is defined.

## Behavior

- New game opens active play or setup. Start game creates the first library record.
  Games → ChessLens lists games played in ChessLens. Imported PGNs and Chess.com games have their own tabs. The ChessLens New game action opens fresh setup even when another game is in progress.
- The three-dot Game actions menu below the board contains Saved games, Focused play, and game actions. Icon-only Undo and Hint share the toolbar with the move arrows. First and Back to live appear while replaying earlier positions. Focused play keeps its exit in the sticky heading.
- Practice an opening is available during standard game setup. Appearance is available in Settings.
- Play later returns to fresh setup and leaves the game resumable in the library. Both clocks pause until the game is resumed. Resign saves the loss and returns to setup. Both choices leave setup selected after a reload in the same browser tab.
- Choose a time preset during setup. Timed games show two countdown clocks. Untimed games show two count-up clocks, with only the side to move accumulating time, only while the game is visible and active. Both clocks stop when the game ends. Switching destinations, backgrounding or closing the app freezes both clocks, including count-up clocks. Returning resumes the same side without resetting the clock, adding an increment or replaying a move. A synchronous clock checkpoint is kept alongside the revision-checked game save; if the process is killed without a lifecycle event, the most recent checkpoint is used. Earlier unpaused saves resume from their last persisted clock boundary. Timed training scorecard deadlines are separate and unchanged.
- Use the move arrows or select notation to inspect earlier positions without changing the saved game. The live clock and engine keep running. Back to live restores board input. Final position returns to the end of a finished game.
- Play from this position opens setup using the displayed full FEN, including
  variation previews, without replacing the review. Terminal positions cannot start.
- Active setup/play stays mounted while other destinations are visible. An active/visible flag cancels an engine search on departure and resumes a missing turn on return.
  Selecting New game also cancels review analysis to avoid competing review jobs.
- New requests receive a new component key so starting a different position cannot
  accidentally reuse the previous session's component state.
- Saves retain the existing revision-checked IndexedDB contract. While a save is
  pending or failed, navigation is guarded. A failure offers retry, unsaved PGN
  export and explicit leave without unsaved changes.
- Restart and End game require confirmation. Games library returns to Games → ChessLens. Source-position games also expose Back to review. Review this game
  explicitly imports the played PGN.
- Reload opens the persisted destination. New game restores the active session;
  Resume in Games opens the selected session. Unsaved setup selections are preserved across tabs, not across reload.
- Existing review destination values and play database/backup versions remain
  compatible. No database migration is required.

## Validation

Run `npm test`, `npm run build` and the Playwright suites `play`, `mobile-shell`,
`persistence`, `settings-persistence`, `replay-scroll` and `variation-navigation`.
The play suite exercises both desktop and mobile projects, including 360×640,
390×844 and 844×390 layouts. Browser emulation does not certify physical Android
battery use, background lifecycle or touch ergonomics.

Validation on 4 December 2026: 122 unit tests passed; TypeScript/Vite production
build passed; 38 targeted browser checks passed with two mobile-only checks skipped
in the desktop project. Local browser tests used Chromium Headless Shell 134 through
an uncommitted environment-specific Playwright config. Portrait and landscape
screenshots were inspected. Physical Android testing remains pending.


### Difficulty and player material

New Casual and Club games use the selected engine's ranked candidate moves,
not just a faster best-move search. Casual can pick a materially weaker legal
move, while Club stays closer to the engine's best line. Master, Max, existing
saved games, and Review analysis retain their previous selection. When no
usable alternative is returned, the opponent uses the best move. These are
practice presets, not calibrated Elo ratings.

Live play uses Review's captured-piece badges and material advantage, computed
for the board position currently on screen. The display follows replay, resume
and undo. If play starts from a custom position, earlier captures are not
invented. No board-palette or theme settings change.


### NG06: bare-king flag fall (reader-first)

[FIDE Article 6.9](https://handbook.fide.com/chapter/e012023) treats flag fall
as a draw when no legal sequence can lead to mate by the opponent. A bare king
is a provable subset; the application does not attempt all helpmate or dead
position adjudication. [Issue #149](https://github.com/lifehacker1/chesslens/issues/149)
records the incorrect legacy outcome and test fixtures.

Phase A allows a completed timeout draw only when the expired clock is zero
and the nonflagging side has only its king on the final replayed board.
Previously stored decisive timeout results remain unchanged. A clock draw
remains a timeout (PGN termination time forfeit), not a draw agreement or
successful board conversion/defence. This phase does not change the writer,
clock timing, board, difficulty or database version. After reader release,
phase B can change new adjudications independently. Older offline clients
predating this compatibility release reject the new combination and must
update; their list/restore validation fails closed rather than deleting data.
Rollback of the later writer must retain the reader.

NG06 reader-only release was verified on main `4b7d3ec` in
[Pages 53157828789](https://github.com/lifehacker1/chesslens/actions/runs/53157828789):
467 unit, 315 mobile and 312 desktop checks passed (three existing skips);
all 8,743 artifact files matched the tested candidate fingerprint and 22
public paths matched the artifact.

### NG07: actual clock result (writer)

[Issue #151](https://github.com/lifehacker1/chesslens/issues/151) follows NG06.
The new adjudication reuses the same bare-king predicate on the final replayed
board. The expired side's clock, expiry timestamp, increment, late-move
rejection, previously recorded results, termination and data format are
unchanged. This is deliberately not a general implementation of every
FIDE 6.9 mating-possibility case. Existing pre-NG06 offline installations
must refresh before reading newly written timeout draws. Roll back the writer
only, retaining NG06 compatibility.

Red tests on the verified reader-only base reproduced the erroneous result
at the 500 ms boundary and after the last opposing nonking piece was captured.
The corrected unit tests cover both flag colours, before/at expiry,
late moves, legacy records, illegal drawn-result rejection and the decisive
control where the bare king flags against a rook. Clock draws remain
unsuccessful in conversion/defence evidence. Browser coverage uses real
resumed 3+2 games restored from synthetic paused sessions, with the engine
request held until the flag falls; it verifies saved result, zero clock,
unchanged moves, exact exported PGN, Review replay and reload/backup parity.
Physical Android behaviour remains unverified (IF03/NG04).


### NG08: release test reload navigation

[Pages 53174021543](https://github.com/lifehacker1/chesslens/actions/runs/53174021543)
failed one mobile test after both actual clock draws and backup assertions
had passed. Diagnostic artifact 18415733115 showed Settings still at the
backup section: the test reloaded from the scrolled position, resized to
390px and sampled the initial dock state before restored scroll hid it.
The Games click then stayed outside the viewport. This is a navigation
fixture race, not evidence of incorrect clock adjudication. [Issue #153](https://github.com/lifehacker1/chesslens/issues/153)
returns to the top at the final portrait size before reload and checks the
actual Games button in the viewport before proceeding. All clock, PGN,
Review, restore and backup assertions remain, as does the short landscape
case. No runtime, dock, retries, timeout, test skip or workflow change.
