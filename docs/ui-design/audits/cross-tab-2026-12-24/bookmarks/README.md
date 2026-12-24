# Games bookmarks and deployment review

Baseline for these changes is main at `fa0b5ef`. The captures use Edge, a fresh phone profile, Obsidian Jade, the default board and a fictional Chess.com archive. No live account was used.

## Reproduction and result

1. In Games → Chess.com, load the demo player and save the first game through Game actions. Previously the saved library appeared above the account controls. The same game remained in the recent results below. Both lists could create their own pagination from the recent count. Search could open two inputs.
2. The recent row now shows one filled bookmark with the accessible name Saved. The separate Analysed indicator only appears for completed analysis. Saving does not switch lists. The toolbar bookmark toggles saved games and download collections, including older records outside the latest 100. Its pressed state, filter selection and saved-game data survive reload. The recent list reuses the loaded player snapshot on return.
3. Filters, search, selection, pagination and List actions belong to the displayed list. Saved game details retain rename, delete and PGN export. Open a completed review from recent results to restore the saved session. Unanalysed positions still enter the standard review flow. Records with missing API player fields use PGN names and results when available. A missing result has its own unknown state.
4. At 360 × 640 in live play, Edge rejected a selector with nested `:has()`. The computed top padding stayed at 12px. A single relational selector applies the intended 2px. The action row ends at y=543 instead of y=553 with the dock at y=568. Existing board dimensions, touch targets and game clocks are preserved.

| Case | Before | After |
| --- | --- | --- |
| Save, 360 × 640 | [Two copies](before360-Saved.jpg) | [One row with bookmark](after360-Saved.jpg) |
| Save, 407 × 904 | [Two copies](before407-Saved.jpg) | [One row with bookmark](after407-Saved.jpg) |
| New game, 360 × 640 | [Baseline](before360-Play.jpg) | [Live toolbar clearance](after360-Play.jpg) |

## Deployment history

The five failed push runs below reached the browser gate after the unit tests. The Pages upload and deployment steps did not run for those commits. Both project names can refer to the same portrait issue because the affected tests explicitly resize to 360 × 640.

| Commit | Browser failures | Evidence |
| --- | --- | --- |
| [acf15ad](https://github.com/lifehacker1/chesslens/actions/runs/51510706601) and [c0fa5a8](https://github.com/lifehacker1/chesslens/actions/runs/51520585519) | Six each | Drill controls displaced the shared toolbar, the live board was 288px wide and a Learn board or controls extended below the dock. |
| [a1046f4](https://github.com/lifehacker1/chesslens/actions/runs/51534534499) | Four | The drill toolbar order was fixed. Board width and training clearance still failed. |
| [5b2593b](https://github.com/lifehacker1/chesslens/actions/runs/51550284971) | Three | Training toolbar gap measured 4px instead of 8px in both projects. Short-phone live play also failed on mobile. |
| [080265c](https://github.com/lifehacker1/chesslens/actions/runs/51554457330) | Two | Both projects reported the training toolbar gap. |

[fa0b5ef](https://github.com/lifehacker1/chesslens/actions/runs/51556901763) restored the shared toolbar gap by reclaiming title and panel space. All six previously failing test combinations passed locally at that commit. The invalid live-play selector was still present. The new check asserts the intended padding and guards the board width.

## Why two devices could show different titles

At the start of the review the public Pages document was last modified 23 December and loaded `index-COF2CwBx.js`. Its Learn entry and page title were Middlegames. In the next local builds from `acf15ad` through `fa0b5ef`, portrait windows up to 600 CSS pixels used Championship training and wider windows used Middlegames. A local dev page and the last successful Pages deployment could therefore show different names. No device cache needs to be cleared to explain this difference.

The [Pages run for `fa0b5ef`](https://github.com/lifehacker1/chesslens/actions/runs/51556901763) subsequently succeeded. The live bundle changed to `index-pcnEbzEP.js` on 24 December. It contains the viewport-dependent title. The following changes are local to this follow-up.

The activity and its heading now share one title, Championship training. Both were checked on the running development server at 407 × 904 and 1366 × 768. [Phone capture](local407-Learn.jpg). The internal `middlegames` ID still resolves the existing routes. Opening, Middlegame and Endgame are the same three training phases. The home and lesson tests now expect a single name, including after a resize.

The six commits after `25ab857` through `fa0b5ef` form one parent chain. The observed local and remote-tracking branch histories show commits, pushes and fast-forwards. These records cannot establish which editor made an uncommitted edit. For work across machines, check `git status -sb` and `git log -1 --oneline` before editing, fast-forward a clean working tree, and compare the last successful Pages deployment with the commit being tested.

## Local verification

The targeted Playwright pass covered 36 cases across both projects, including the previous failures, saved and analysed markers, selection, downloads, pagination, review and sync. The unit suite passed 170 tests. The full local Playwright run against the Games and layout fixes passed 295 cases with zero failures. Three mobile-only cases were skipped by their existing desktop guards. After unifying the title, a fresh build and all ten affected Learn checks passed in both projects combined. Physical Android remains unverified.
