# LE16 — mobile scorecard evidence

[Scope and position verification](../../../timed-rook-defence-v1.md) · baseline `76d6339301eac6157653cc39c855e65f18025743`, exact deployed #123 artifact. Captured fresh synthetic profiles, default Obsidian Jade and blue board, DPR 1 Chromium, 360×640, 390×844, 407×904 and 844×390. [Matched 360×640 comparison](comparison.jpg).

| Issue | Baseline / first revision | Final design |
| --- | --- | --- |
| Four tracks need room | Conversion and two first-move tracks fit in one row. Adding a fourth risks tiny/crowded labels. | Existing tab strip, 2×2 at ≤520px, 4 columns otherwise. |
| Small phone primary action | First draft 2×2 strip put the new Start button partly behind the unchanged dock. | Short goal and result labels, identical engine settings below action; compact before/after results. Start is visible above the dock. |
| Context and return | Existing conversion returns to Lucena or same scorecard. | Shared timed assessment component and exact Philidor return, no additional top-level tab. |

Measured final four hit targets respectively 142×44, 157×44, 165.5×44 and 183×44 CSS px. Document scroll widths 360 / 390 / 407 / 844, matching the viewport. Landscape uses one row; portrait uses two. No board, app dock, theme, engine or persisted preference change. Physical Android acceptance remains separate.

Additional portrait regression measurements: at 360×640, old Rook endings and Check evasion Start buttons ended at y=440.875 and old conversion at y=545.5, against dock top y=558.313; new first-move buttons end at y=488.875, conversion at y=479.281, and the new defence button ends near y=505 (all above identical dock). At 390 and 407 all three older tracks also retain clear primary controls. The landscape timed-form capture and four-width regression cover short-landscape tab and scrolling behavior.
