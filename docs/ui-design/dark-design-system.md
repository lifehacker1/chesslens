# Dark glass design system

![ChessLens dark glass concept sheet](references/dark-theme-concepts.jpg)

## Direction

Dark equivalents of the three light glass explorations in [design-system.md](design-system.md), preserving ChessLens's existing semantic `--ui-*` token architecture:

| Dark theme | Light twin | Character |
| --- | --- | --- |
| **Obsidian Jade** | Jade Glass | Signature deep forest-obsidian with bioluminescent mint-jade accents. |
| **Smoked Espresso** | Frosted Ivory | Warm espresso & burnished champagne-gold for low-eye-strain night study. |
| **Abyssal Sapphire** | Sky Glass | Cool midnight-navy & icy slate-blue analytical studio. |

Starting palette values live in [tokens/dark-themes.json](tokens/dark-themes.json); they are design proposals, not contrast-certified production values. App theme, board palette, and piece finish remain independent preferences (`BoardAppearance.tsx`).

## Dark glass principles & chess adaptations

1. **Three-layer elevation**:
   - **Canvas**: Deep dark base (`#07110D`, `#110C09`, `#080E17`) layered with 2 large, low-opacity radial gradient orbs so frosted glass panels have subtle depth to refract.
   - **Macro glass shells**: Translucent dark fills (~58–60% opacity) with `backdrop-filter: blur(18px) saturate(140%)`, solid fallbacks when `backdrop-filter` is unsupported, and a `1px` specular border plus `inset 0 1px 0 rgba(255, 255, 255, 0.11)` top rim light.
   - **Accent pills**: High-contrast solid or glowing accent CTAs (`--ui-accent` with `--ui-accent-text`) limited to one primary action per group (e.g., `Next` move, active bottom nav item).
2. **Low-glare board squares**:
   - Light squares are toned down ~15% (`#B4C9BF`, `#C7B195`, `#B6C7D9`) compared to light-mode boards so pieces remain legible without harsh glare against dark glass bezels. Board squares and pieces stay opaque.
3. **Scroll performance & reduced motion**:
   - Apply `backdrop-filter` only to macro containers (`.unified-review`, `.review-toolbar`, `.mobile-app-nav`, `.games-tabs`, `.continue-card`, `.games-dialog`), never to individual `.move-row button` or `.game-row` items in scrolling lists.
   - Respect `.reduce-motion` and `prefers-reduced-motion: reduce` by disabling decorative transitions and avoiding animated gradients.
4. **Move-grade badge legibility**:
   - Keep move pills and grade badges on darker semi-opaque chips (`~62–72%` dark opacity) with semantic `1px` border rings so `Brilliant`, `Great`, `Inaccuracy`, `Mistake`, `Blunder`, and `Miss` never wash out over ambient waves.

## Token mapping to existing CSS

```css
.app[data-ui-theme="obsidian-jade"] {
  --ui-canvas: #07110d;
  --ui-solid: rgba(13, 30, 23, 0.78);
  --ui-soft: rgba(24, 52, 40, 0.48);
  --ui-surface-raised: rgba(30, 64, 49, 0.56);
  --ui-hover: rgba(45, 92, 71, 0.64);
  --ui-border-subtle: rgba(166, 242, 206, 0.14);
  --ui-text: #e8f5ee;
  --ui-muted: #98b8a8;
  --ui-accent: #59d49d;
  --ui-accent-text: #072217;
  --ui-focus: #9cf5d4;

  background:
    radial-gradient(900px 600px at 12% 8%, rgba(28, 96, 68, 0.36), transparent 60%),
    radial-gradient(750px 550px at 88% 72%, rgba(16, 72, 64, 0.30), transparent 62%),
    var(--ui-canvas);
}

.app[data-ui-theme^="obsidian-"] .unified-review,
.app[data-ui-theme^="obsidian-"] .mobile-app-nav,
.app[data-ui-theme^="obsidian-"] .games-tabs,
.app[data-ui-theme^="obsidian-"] .continue-card,
.app[data-ui-theme^="obsidian-"] .games-dialog {
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.11),
    0 16px 36px rgba(0, 0, 0, 0.36);
}
```

## Notes

- Navigation remains `Review`, `Games`, `Insights`, `Learn`, `Settings` (or the layout contracted in [behavior-contract.md](behavior-contract.md)).
- Clocks, engine Elo, and `Hint` controls in [references/dark-theme-concepts.jpg](references/dark-theme-concepts.jpg) are illustrative only and must not be added through styling work.

