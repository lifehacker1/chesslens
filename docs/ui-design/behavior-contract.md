# UI behavior contract

Appearance changes must preserve:

- Legal moves, castling, en passant, all promotions, game results and FEN fields.
- Engine identity, UCI lifecycle, concurrency limits, cancellation and stale-result protection.
- Review ply, orientation, manual variations, alternative cursor, score perspective and accuracy model.
- Autosave, revision conflicts, resume, storage recovery, exports, backups and offline assets.
- Navigation routes, accessible names and stable test selectors.

Theme switching must not remount play/review, start a duplicate search, cancel current work, reset a board or invalidate evaluations. Persist a validated theme identifier separately; absent/corrupt data falls back safely. Do not modify review or play database schemas for a visual change. If backup export needs a new preference, update its whitelist explicitly with compatibility coverage.

Do not copy prototype chess logic or introduce ratings, clocks, hints, cloud services or new game rules within the appearance migration. Any required behavior change must be separately described and tested.

On phones with auto-hide enabled, scrolling forward through Review moves hides the ChessLens title bar and bottom dock. Scrolling back reveals them. This also applies after tapping Review in the dock. Visible keyboard focus in the dock keeps it available, and scrolling the list preserves the selected move.
## Reviewing a game from another screen

Every screen that presents a game score must expose an **Open in Review** action within the game view or card. On Learn boards, open the full source score at the displayed recorded position and reuse any compatible analysis. A practice drill opens the position before the move being retried. Position-only exercises have no source game. An in-progress game can be reviewed once a move has been saved, and its **Resume** action remains separate.

Reuse the shared study board, icon buttons and theme tokens. Replay controls support first, previous, next, last, jump to move and flip. Flipping a study board preserves the selected position and independent board and piece settings.
