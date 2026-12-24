# Portrait phone implementation

[Original audit](README.md) · [Design proposal](plan.md) · [Next checks](../../next-todo.md)

The phone layout applies up to 600 CSS pixels wide in portrait. The five dock destinations and game formats are unchanged. The shared timeline and incomplete-date fixes also apply when displaying the same data elsewhere. Desktop and landscape layout work is deferred.

## Where to find each action

| Area | Path in the portrait layout | What remains available |
| --- | --- | --- |
| Games · GA1, GA2 | Choose ChessLens, Chess.com or PGN imports. On Chess.com the [bookmark button](bookmarks/README.md) filters to saved games and downloads. Press it again to see recent games. | Editable player, explicit load/refresh, search, filters, analysed status, result counts, current game highlight, paging and saved download collections. Tab switches reuse the existing session. |
| Recent Chess.com games | Tap the row to review. Open its three dots for **Game actions**. Open the heading’s three dots for **List actions**. | Save or export one game. Download, export or analyse and save all matching results. The menu shows the affected count. Stop and job status remain on the page. |
| Saved games | Review or Resume on the row. Row dots open **Details**. Heading dots open **List actions**. | Inspect metadata, export PGN, rename or delete. Select games, select all matching, export selected or export filtered. The menu is contextual when no games match. |
| Review · RV1, RV2 | Open the progress line for engine details. Open Review tools for labelled commands. | Engine and ETA, stop, depth, worker, memory, candidate lines and search limits. First, last, key moves, focus, flip, arrows, practice, Explain, analysis and details remain accessible. |
| Game Insights · IN1 | Select any position on the advantage timeline. | Missing scores read Pending. A true zero remains equality. Gaps close as analysis completes. Unknown dates are formatted only for display. |
| New game · NG2, NG3 | Start game is primary. Practice an opening remains a secondary action. | Both clocks and the action row fit at 360 × 640. Strength, engine choice, colours, time controls, Hint, Undo, replay and the game menu keep their original behaviour. |
| Learn · LE1–LE5, CO1 | Endgame text is under Lesson idea. Championship training is the previous Middlegames entry. Master Games keeps four direct destinations. | Opening study, model attribution, drill side, timer, hints and Stockfish handoff. Practice eligibility, scorecard and saved progress remain. Explain move leads to Compare and back to the same ply. |
| More · MO1, ST1 | Settings has a section picker, one theme chooser and optional preview swatches. Empty My Patterns links to Games. | Seven themes, board and piece settings, jobs, storage, backups and engine controls. Both visible Back and browser Back restore focus on More. |

## Matched captures

The captures below document the first portrait pass. See [Games bookmarks](bookmarks/README.md) for updated Games and New game captures.

Default Obsidian Jade, Classic Green and local sample data in fresh Edge profiles. Online rows use a fictional account with mocked responses. Engine progress can differ between captures.

| Screen | Before | After |
| --- | --- | --- |
| Chess.com, 390 × 844 | [Two switchers](screens/390-Online.jpg) | [Single picker](portrait/390-Online.jpg) · [Demo results](portrait/390-Populated.jpg) · [List actions](portrait/390-Menu.jpg) |
| New game | [Setup at 390](screens/390-Newgame.jpg) · [Play at 360](screens/360-Active.jpg) | [Setup](portrait/390-Newgame.jpg) · [Both clocks and controls](portrait/360-Active.jpg) |
| Review | [360](screens/360-Review.jpg) · [Tools](screens/390-Tools.jpg) · [Insights](screens/390-Insights.jpg) | [360](portrait/360-Review.jpg) · [Tools](portrait/390-Tools.jpg) · [Insights](portrait/390-Insights.jpg) |
| Coach and Compare | [Coach](screens/390-Coach.jpg) · [Compare](screens/360-Compare.jpg) | [Coach](portrait/390-Coach.jpg) · [Compare](portrait/360-Compare.jpg) |
| Openings, 390 × 844 | [Study](screens/390-Study.jpg) · [Model](screens/390-Model.jpg) · [Drill](screens/390-Drill.jpg) | [Study](portrait/390-Study.jpg) · [Model](portrait/390-Model.jpg) · [Drill](portrait/390-Drill.jpg) |
| Other Learn tasks | [Home](screens/390-Learn.jpg) · [Practice](screens/390-Practice.jpg) · [Endgames](screens/360-Endgames.jpg) · [Master Games](screens/390-MasterGames.jpg) | [Home](portrait/390-Learn.jpg) · [Practice](portrait/390-Practice.jpg) · [Endgames](portrait/360-Endgames.jpg) · [Master Games](portrait/390-MasterGames.jpg) |
| More | [Settings](screens/390-Settings.jpg) · [Patterns](screens/390-MyPatterns.jpg) | [Settings](portrait/390-Settings.jpg) · [Patterns](portrait/390-MyPatterns.jpg) |

## Verification

- Production build passed. Vite reported a chunk above 500 kB. All 169 unit tests passed, including a timeline with missing middle and tail scores, genuine zero, mate and completed analysis.
- 72 distinct mobile Playwright cases passed across overlapping targeted runs. Two initial timeouts passed on rerun. A broader run passed 42 of 43. The remaining test searched for Filters inside Saved games after that control moved to the header. Correcting its locator retained the game type, recovery and Insights assertions. The following 48-case run passed.
- Screenshot inspection caught a 365px Compare board extending past the 360px viewport even when the document reported no overflow. The fix constrains the grid track. All 17 focused Learn and layout cases passed. The last eight opening and layout checks passed again after putting the drill controls on one row. No new retries or skips.
- 27 states at each of 360 × 640, 390 × 844 and 407 × 904 had no document-level horizontal overflow. The new layout tests separately check board edges, dock clearance, menu focus, Compare line changes, settings and stable opening geometry. Study, Model and Drill all start at y=195 in the Italian Game fixture. Compare [360px](portrait/360-Drill.jpg) and [407px](portrait/407-Drill.jpg) drills.
- To repeat the last checks run `npm run test:ui -- --project=mobile --workers=2 --grep "portrait boards and actions|master-openings.spec"`. This is a focused gate. Physical Android, enlarged text, the full browser matrix and deployment remain unverified.

### Follow-up: Learn regression after the local merge (25 December IST)

CI runs [51662662518](https://github.com/lifehacker1/chesslens/actions/runs/51662662518) and [51664171490](https://github.com/lifehacker1/chesslens/actions/runs/51664171490) stopped at the mobile gate: 157 passed, 2 failed in the successor. The second run had all 192 unit tests pass. No deployment occurred.

| Issue | Reproduction and cause | Repair / acceptance |
| --- | --- | --- |
| Opening drill timer covered by dock | 360 × 640 touch emulation at `766d5f3`, Italian Game → Drill. Board 270 × 270, row of timer controls y=521–565, fixed dock starts y=558.31. | Reclaim 14px of main top padding for the short portrait opening workspace, across all three opening modes. Same 270px board, same dock; timer y=507–551, 7px clearance. Side and tools targets remain ≥44px, and selecting 10 minutes retains the same geometry. Existing portrait assertions remain intact. |
| Stale brilliancy test entry | The new Practice launcher routes challenges through Advanced tactics, not direct challenge rows. The old archive test waited for Morphy on the launcher and timed out. | Traverse Practice → Advanced tactics → Morphy’s Opera Brilliancy, scoped to the visible lesson list. Same board and two-move solve assertions, plus existing answer-hiding/progress regression coverage. No duplicate UI shortcuts. |

Observed on Chromium mobile emulation (touch + mobile rendering); no physical Android certification. No app data, dock behavior, puzzle rules or engine settings changed.

Local checks on the repair: production build and 192/192 unit tests passed; 5/5 focused mobile browser tests (360, 390, 407 portrait, archive-to-brilliancy and answer-hiding/progress) passed first, then the same 5/5 desktop browser tests. Full deployment gate remains pending.
