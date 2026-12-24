# ChessLens UI Component & Token Guide

Use these primitives and semantic CSS variables for all new UI work (New Game polish, Learn 2.0, Games, Insights, and Settings) so every feature automatically adapts across **Current**, **Light Glass** (`jade`, `ivory`, `sky`), and **Dark Glass** (`obsidian-jade`, `smoked-espresso`, `abyssal-sapphire`).

## Portrait phones

Use `usePortraitPhone()` for conditional controls and the matching `(max-width: 600px) and (orientation: portrait)` in `src/workspace-layout.css`. Keep state and commands in the workspace. Share actions between inline and menu presentations. Keep accessible names on icon buttons, 44px targets, distinct list and row menus, and a route back to the invoking control.

Constrain board grids with `minmax(0, 1fr)`. Check the visible board edges and controls against the dock before scrolling. A clipped child can pass a document-width check. See `e2e/portrait-layout.spec.ts` and the [portrait evidence](audits/cross-tab-2026-12-24/portrait.md).

## Shared Primitives (`src/uiPrimitives.tsx`)

| Primitive | Purpose | Styling contract |
| --- | --- | --- |
| `SurfacePanel` | Top-level section card (`<section className="ui-panel ...">`) | Receives `18px` radius, `--ui-solid` / macro `--ui-surface` blur, `--ui-border-subtle`, and `--ui-surface-rim` + `--ui-shadow`. |
| `TabStrip` | Section switchers (`games-tabs`, `learning-tabs`, etc.) | Renders `role="group"`, `aria-label`, and `aria-pressed` buttons; active tab inherits `--ui-accent` / `--ui-accent-text`. |
| `DialogShell` | Modal dialogs (`<dialog className="ui-dialog ...">`) | Calls `showModal()`, restores focus on close, handles `Escape`, and styles close button & backdrop. |
| `ActionButton` | Interactive `<button type="button" className="ui-action ...">` | Enforces `min-height: 44px`, `12px` radius, and `--ui-focus` ring. |
| `ActionGroup` | Button clusters / confirmation bars (`role="group"`) | Keeps one primary accent action per group; secondary actions use `--ui-surface-raised`. |
| `StatusBanner` | Inline status (`role="status"`) or error (`role="alert"`) | Maps to `--ui-surface-raised` (status) or `--ui-danger` / `--ui-danger-surface` (alert). |

## Semantic CSS Token Rules

- Use recognizable icons for frequent compact actions such as Undo, Restart, End, Rename and Delete. Give each icon-only action an accessible name and a 44 × 44 CSS pixel target, with a tooltip or title when useful. Use visible labels for ambiguous actions and in confirmation prompts.
- Use `MoveGradeIcon` for move classifications. The same symbol identifies a grade in Review and Insights. Keep the grade name visible in summaries and available through the accessible label on icon-only badges.

- **Never hardcode hex colors** for UI text, card backgrounds, borders, progress bars, or SVG graph accents. Always use `var(--ui-*, <fallback>)`:
  - Surfaces & depth: `--ui-canvas`, `--ui-solid`, `--ui-surface`, `--ui-surface-raised`, `--ui-soft`, `--ui-hover`
  - Text & borders: `--ui-text`, `--ui-muted`, `--ui-border`, `--ui-border-subtle`, `--ui-focus`
  - Primary CTA: `--ui-accent`, `--ui-accent-text` (at most one primary action per group)
  - Feedback: `--ui-danger`, `--ui-danger-surface`, `--ui-warning`, `--ui-warning-surface`, `--ui-info`, `--ui-info-surface`
- **Board & piece independence**: Keep `--board-light`, `--board-dark`, `--board-last-light`, and `--board-last-dark` in `BoardAppearance.tsx` / `style.css` independent from `[data-app-theme]`.
- **Blur & motion guardrails**: Apply `backdrop-filter` only to macro shells in `app-appearance.css` under `[data-solid-surfaces="false"]` and `@media not (prefers-reduced-transparency: reduce)`—never on individual `.move-row` or `.game-row` items.

## New Learn lessons

Use [LearnLessonFrame](../../src/LearnLessonFrame.tsx) with the existing `StudyBoard`, `TabStrip`, `ActionGroup`, and `StatusBanner`. Keep the board immediately after the prompt and put navigation and explanation below it. Enrol the new route in the focused browser gate and check an accessible heading, narrow portrait and landscape fit, touch targets, saved checkpoints, and the position passed into Review. Reuse semantic theme tokens and leave board preferences independent.


### Board controls are a release contract

Game Review is the reference. All interactive Learn boards use
`LearnBoardPanel`, `LearnBoardControls`, and the existing `StudyBoard`.
`TimedStudyBoard` supplies this layout for timed exercises. Do not add a
route-specific board toolbar.

Order is prompt/timer, board, toolbar, then replay context or exercise actions.
Use the same replay toolbar arrangement: Previous, the horizontal numbered
move strip with a fixed center marker, Next, and **Board tools** at the right
edge. Do not add a vertical list, duplicate position count or standalone Review
button. **Open in Game Review** belongs inside Board tools only when a real
source exists. **Flip board** stays in Board tools; first/last jumps only appear
where navigation exists. Position-only drills keep Board tools without dummy
navigation buttons. Preserve the exact recorded ply; drills with a real source
open the position before the attempted move. Blind scorecards don't reveal a
source or offer move history.

Use `LearnExerciseActions` below the board toolbar for reveal, retry and
sparring instead of adding a second toolbar. Keep inline feedback and replay
status out of the space between the board and its toolbar. The Learn home
thumbnail is non-interactive; the Coach comparison is the deliberate two-board
exception, with one shared toolbar for both displayed lines.

The focused browser gate must assert actual rendered toolbar geometry, label
order, touch sizing, Escape dismissal, orientation, exact Review handoff, and
saved progress. Add each new Learn board to this gate. Review, Learn and New
Game use the same semantic button and menu styling, radius, focus and disabled
states. Physical Android validation remains a separate check.

Use `GameWinner` beside the winning player's name (or `GamePlayers` for a
paired game title). Only a recorded White or Black win gets a trophy;
draws, unfinished games and standalone drills do not.


### Review and Games styling guardrails

- Short landscape Review uses the existing side-by-side layout when the phone
  is narrower than the desktop breakpoint. Assert all 64 cells, not just the
  outer board aspect ratio; the 44px minimum does not apply to chess squares.
  Keep portrait Review, its vertical move list and dock auto-hide unchanged.
- Sticky move heading uses an opaque semantic surface; move actions have a
  44px minimum. Computed styles, not token definitions alone, are the gate.
- Games uses one primary action per group; put progress/status on a separate
  row on narrow phones. Saved and recent records share the same card action
  wrapper and filter field/footer layout. Keep individual rows opaque even
  in glass themes and retain the active review accent marker.
- Before adding a Games view, test narrow portrait, short landscape and real
  filters, action targets, current-game identity, and review/resume/export.
  Use synthetic fixtures, not a user's Chess.com account history.
