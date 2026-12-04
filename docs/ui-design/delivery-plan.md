# Delivery plan

1. Audit existing appearance selectors; map them to semantic tokens. Capture baseline screenshots before changing styles.
2. Implement Jade on New game behind an Appearance setting. Keep current appearance available. Cover setup, turn, thinking, save failure and finished states.
3. Add Ivory and Sky through tokens; preserve custom board/piece settings.
4. Extend tested primitives to Review, Games, Learn, Insights, More and Settings, including dialogs and empty/error states.
5. Validate physical Android readability and performance before changing the default. Roll back through the appearance setting if needed.

Each stage is independently reviewable. Do not mix engine refactoring, new features or storage migrations into theme commits. Run appropriate checks and record evidence before pushing.

## Efficient tooling

Use the existing MagicPath project ChessLens Light Glass UI for design refinement. It includes a Theme Studio component with palette, state and solid-surface controls. Build completed and the initial preview was inspected; this does not establish production behavior or mobile acceptance. Keep Figma optional; avoid overlapping design tools.

Reuse the accepted concept sheet. Prototype one representative screen, then reuse tokens. Inspect changed files only and run targeted tests during development; run all required release checks before pushing. Keep detailed decisions in these documents and progress messages short.

## Estimate

Planning range only: New game plus guardrails, 1.5–3 hours and 25k–50k model tokens; full three-theme rollout, 4.5–10 hours and 83k–175k tokens. Debugging, context repetition and plugin charges can change these figures. These are not usage measurements, commitments or a billing quote. Physical-device feedback can extend elapsed time.
