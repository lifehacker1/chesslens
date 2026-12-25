# Light glass design system

This is the original proposal. For current behaviour and proposed shared patterns see the [cross-tab audit](audits/cross-tab-2026-12-24/README.md) and [improvement plan](audits/cross-tab-2026-12-24/plan.md). The app currently falls back to Obsidian Jade.

## Direction

Jade Glass is the first proposed theme. Frosted Ivory and Sky Glass reuse the same components with different tokens. Retain the current theme until the new appearance passes acceptance. App theme, board palette and piece set are independent preferences; recommended pairings require an explicit choice.

Use semantic CSS variables for canvas, surface, surface-solid, text, muted text, border, accent, accent-text, focus, danger and shadow. Starting palette values are in tokens/themes.json; they are proposals, not contrast-certified production values.

## Learn interaction rules

1. Start with a short list of activities. Show lessons in a single page of tappable rows with a short title and one line of context. Use filters above the list. Keep answers out of challenge titles, navigation and accessible names.
2. Open one activity at a time. Use one heading, one Back arrow and one primary action. A drill starts at its board. Keep descriptions secondary and hints optional.
3. Show frequent choices directly. Use labelled button groups with a visible selected state and `aria-pressed` for side, timer and category. Do not use dropdowns, modal pickers or collapsed lists for these choices. Reserve the board tools menu for secondary actions.
4. Use the shared board, move controls and timer. Keep the side and timer separate from the position. Re-selecting the active option must preserve progress. Keep board geometry stable across opening modes.
5. Back from an exercise restores its list, filter, focus and scroll offset. Back from a list restores its activity. Direct launches may return to their origin. Preserve saved solves, analysis and existing storage keys.
6. Check portrait widths of 360, 390 and 407 CSS pixels first. Provide 44px touch targets, visible focus and dock clearance. Cover both heading Back and browser Back with Playwright, including timer expiry, completion and reopening a solved challenge.

## Numbered content lists

Implemented for portrait mobile. Use the Endgames lesson badge as the visual reference for repeated, selectable content such as games, openings, players and exercises. Keep the primary title, one line of useful context and existing row actions. See the [numbering rules and rollout](numbered-lists.md).

Show the row's position in the current results, starting at `01`. Continue across pages and date headings. Keep completion, saved and analysis status distinct from the number. Preserve chess move numbers, tournament rounds, ECO codes, ratings and actual ranks. Leave navigation, settings and calendar cells unnumbered.

## Components

Reuse existing React components and handlers. Introduce small presentation primitives only where useful: GlassSurface, ActionButton, PlayerRow, StatusStrip and NavigationItem. Avoid a new UI framework or a wholesale component rewrite.

- System font; 16px body; clear semibold headings.
- Spacing: 4, 8, 12, 16, 24, 32px. Cards: 18px radius; controls: 12px.
- One accent action per screen. Setup keeps side selector and Start game above the board.
- Glass is for cards and navigation. Board squares and pieces remain opaque and legible.
- Start with approximately 85% opaque white surfaces and at most 10px blur on small surfaces. Use solid fallbacks without backdrop-filter support.
- Controls have visible focus, descriptive labels and 44px targets; chess squares are an exception to target size.
- Preserve save errors and recovery controls. Do not communicate state through color alone.
- Reduced motion disables decorative transitions. Avoid animated gradients and whole-screen blur.

Navigation remains Review, Games, New game, Learn, More. Game Insights opens from Review. More contains My Patterns and Settings.

Clocks, engine Elo and Hint in the generated image are illustrative and must not be added through styling work.
