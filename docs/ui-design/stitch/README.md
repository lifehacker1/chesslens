# Stitch → Figma Reference Screens (Obsidian Jade · Dark Glass)

These 6 screens were generated in Google Stitch and imported onto Page `01 · Foundations & Components` (`node-id=0:1`) of the Figma file **[ChessLens Glass UI — Design System & Screens](https://www.figma.com/design/QOZrPnpfEMhu3puPjWniTQ/ChessLens-Glass-UI-%E2%80%94-Design-System---Screens?node-id=0-1)**.

> Note: Drop any exported Stitch `.html` files into this directory (`docs/ui-design/stitch/`) alongside `screens/`.

The [Learn migration plan](../learn-migration-plan.md) reviews the seven newer Learn exports and records which patterns to carry into React.

## Saved Reference Renders

| # | Screen | Figma Node | Local Snapshot |
|---|--------|------------|----------------|
| 1 | New Game — Play vs Stockfish | `11:2` | [01-new-game.png](./screens/01-new-game.png) |
| 2 | Game Review — Morphy vs Duke | `11:360` | [02-game-review.png](./screens/02-game-review.png) |
| 3 | Games — Local Library | `11:720` | [03-games-library.png](./screens/03-games-library.png) |
| 4 | Learn — Drills & Master Games | `11:873` | [04-learn.png](./screens/04-learn.png) |
| 5 | Insights — Performance & Weakness | `11:979` | [05-insights.png](./screens/05-insights.png) |
| 6 | Settings — Appearance & Engine | `11:1132` | [06-settings.png](./screens/06-settings.png) |

## Quick Audit Notes (Before Implementation)

- **Visual direction:** Strong, cohesive Obsidian Jade Dark Glass language (translucent bordered cards, mint primary CTAs `#5ee0a0`, subtle radial glow canvas, floating 5-tab pill dock, clean Space Grotesk / DM Sans hierarchy).
- **Small visual fixes to make in React:**
  - `Settings`: Theme grid chips clip `"Obsidian Jad"`, `"Smoked Espr"`, `"Abyssal Sapp"` at 390px in a 3-column grid → switch to 2 columns on narrow screens so full names never truncate.
  - `New Game`: Keep clock display aligned with selected time control (mock shows `5+0 Blitz` with `09:56`).
- **Missing real-app screens/states to build using the same Glass V2 primitives during migration:**
  - **Shared / Shell:** Desktop 1440px split layout (sidebar + board + right rail), `More` hub/sheet, toast/banner states, and 5 other themes (`Smoked Espresso`, `Abyssal Sapphire`, `Jade Glass`, `Frosted Ivory`, `Sky Glass`) + `Current` fallback.
  - **New Game:** Setup sheet (color, Stockfish strength, time control), promotion picker, `...` menu (Resign, Draw, Pause, Flip), game-over / save-conflict recovery banner.
  - **Game Review:** Move explanation & "Better Moves" / Lines drawer, live analysis progress bar, "Return to main line" banner, board flip & export options.
  - **Games:** `Chess.com` import tab, `+ Import` PGN/FEN modal, `Filters` popover, per-game `...` menu (Delete / Export PGN), empty states.
  - **Learn:** Interactive Drill / Practice board view (feedback, hint, solution, next), Endgames board + play-out vs Stockfish, Move Coach / Opening Explorer.
  - **Insights:** Weakness drill-down cards/list (openings & recurring blunders), color/time-control breakdown, empty state.
  - **Settings:** `Current` fallback theme option, `Reduce motion`, sound/coordinates toggles, storage reset/confirm dialogs.
