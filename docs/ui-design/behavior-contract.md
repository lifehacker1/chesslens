# UI behavior contract

Appearance changes must preserve:

- Legal moves, castling, en passant, all promotions, game results and FEN fields.
- Engine identity, UCI lifecycle, concurrency limits, cancellation and stale-result protection.
- Review ply, orientation, manual variations, alternative cursor, score perspective and accuracy model.
- Autosave, revision conflicts, resume, storage recovery, exports, backups and offline assets.
- Navigation routes, accessible names and stable test selectors.

Theme switching must not remount play/review, start a duplicate search, cancel current work, reset a board or invalidate evaluations. Persist a validated theme identifier separately; absent/corrupt data falls back safely. Do not modify review or play database schemas for a visual change. If backup export needs a new preference, update its whitelist explicitly with compatibility coverage.

Do not copy prototype chess logic or introduce ratings, clocks, hints, cloud services or new game rules within the appearance migration. Any required behavior change must be separately described and tested.

On phones with auto-hide enabled, scrolling forward through Review moves hides the ChessLens title bar and bottom dock. Scrolling back reveals them. This also applies after tapping Review in the dock. Visible keyboard focus in the dock keeps it available, and scrolling the list preserves the selected move. App-driven centering of the selected replay move (including alternative-line steps) is not a user swipe and must not hide the dock; real touch, wheel and scroll-key input takes precedence immediately.
## Reviewing a game from another screen

Every screen that presents a game score must expose an action to open Game Review within the game view or card. In Learn board tools, **Open in Game Review** opens the full source score at the displayed recorded position and reuse any compatible analysis. A practice drill opens the position before the move being retried. Position-only exercises have no source game. An in-progress game can be reviewed once a move has been saved, and its **Resume** action remains separate.

Reuse the shared study board, icon buttons and theme tokens. Replay controls support first, previous, next, last, jump to move and flip. Flipping a study board preserves the selected position and independent board and piece settings.


## Learn classroom navigation

Use a page of tappable rows for Middlegames, Endgames and Championship training. The title above the board is plain text. Keep categories on the list and timer presets directly accessible. Do not put a dropdown or a modal chooser between these lists and their boards. The heading arrow and system Back return to the list with the filter, focus and page position restored. Returning from a saved position or the scorecard can open the board directly.

## Learn mobile replay controls

Keep the Game Review layout and app dock (including scroll auto-hide) unchanged.
On Learn replays, use one horizontally scrollable move strip with a center marker,
a distinct current move, and Previous/Next. No duplicate move counter or vertical
list. Preserve keyboard navigation, shared haptics preference, exact-ply Game
Review handoff, and independent orientation. Position drills do not reveal
their future or answer moves. The optional Max board view for Learn replays
resizes the same live board and keeps the selected position and a clear exit;
Review and New Game keep their existing expand/focus controls.
