# ChessLens UI Component & Token Guide

Use these primitives and semantic CSS variables for all new UI work (New Game polish, Learn 2.0, Games, Insights, and Settings) so every feature automatically adapts across **Current**, **Light Glass** (`jade`, `ivory`, `sky`), and **Dark Glass** (`obsidian-jade`, `smoked-espresso`, `abyssal-sapphire`).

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

Game Review is the reference. Use `BoardStep` and `BoardTools` through
`LearnBoardControls` on Learn boards, immediately below the board. Keep
previous/next in the same order, **Open in Review** visible beside them when
a real source is available, and **Flip board** inside the shared overflow.
The toolbar must not move when a hint or solution appears. Lesson-only
actions (reveal, retry, timers, and sparring) belong outside this toolbar.
Show only supported capabilities: an unreplayable drill has no move arrows,
and a generated endgame without a source has no Review link. Do not add
route-specific replacements. Add each new board surface to the focused
UI gate and verify sizing, Escape dismissal, orientation, exact Review
handoff, and saved progress.

Baseline for this pass: `693cabb`, Review and Capablanca lesson at 407×904
in mobile Chromium. Practice, Openings, Middlegames, Endgames, gallery replays,
and coach use the shared controls. Existing Play keeps its separate in-game
actions. Physical Android validation remains separate.

Review, Learn, and New Game use the same `board-controls` styling for the
buttons and overflow: semantic surfaces, radius, 44px targets, focus and
disabled states. Use `BoardStep` for move arrows and keep the underlying
mode-specific actions (e.g. Undo, Hint, Open in Review) intact. Apply
`board-action-row` to lesson actions below the shared navigation; don't
copy toolbar colors or sizes into a new page. The focused UI test compares
rendered styles, not only CSS classes.

Use `GameWinner` beside the winning player's name (or `GamePlayers` for a
paired game title). Only a recorded White or Black win gets a trophy;
draws, unfinished games and standalone drills do not.
