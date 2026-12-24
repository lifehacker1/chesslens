# Light glass design system

This is the original proposal. For current behaviour and proposed shared patterns see the [cross-tab audit](audits/cross-tab-2026-12-24/README.md) and [improvement plan](audits/cross-tab-2026-12-24/plan.md). The app currently falls back to Obsidian Jade.

## Direction

Jade Glass is the first proposed theme. Frosted Ivory and Sky Glass reuse the same components with different tokens. Retain the current theme until the new appearance passes acceptance. App theme, board palette and piece set are independent preferences; recommended pairings require an explicit choice.

Use semantic CSS variables for canvas, surface, surface-solid, text, muted text, border, accent, accent-text, focus, danger and shadow. Starting palette values are in tokens/themes.json; they are proposals, not contrast-certified production values.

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
