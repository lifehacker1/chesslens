# New game workspace

See [Learn flows and position practice](learn-position-practice.md) for the proposed session types, source labels, and return routes.

The New game destination replaces the modal used for engine play. Review, Games,
New game, Learn and More remain available through the shared navigation. More
contains My Patterns and Settings. Challenge remains unimplemented until its
product scope is defined.

## Behavior

- New game opens active play or setup. Start game creates the first library record.
  Games → ChessLens owns played sessions, imports and saved Chess.com games. Its New game action opens fresh setup even when another game is in progress.
- Play from this position opens setup using the displayed full FEN, including
  variation previews, without replacing the review. Terminal positions cannot start.
- Active setup/play stays mounted while other destinations are visible. An active
  flag cancels an engine search on departure and resumes a missing turn on return.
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
