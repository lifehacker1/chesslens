# Production screenshot plan

Stage one adds actual current-theme and Jade app captures. The concept image remains in ../references and is not a screenshot baseline. Captures are reference evidence, not automated golden-image assertions.

Use folders <theme>/<viewport>/<state>.png. Themes: current, jade, ivory, sky. Viewports: mobile-360x640, mobile-390x844, landscape-844x390, desktop-1440x900.

For New game capture setup, human-turn, engine-thinking, save-error and finished. For Review capture moves, alternatives and partial-analysis. For other destinations capture one representative screen plus relevant dialogs/errors.

Use deterministic PGNs, stable engine fixtures where appropriate, fixed preferences, disabled decorative animations and settled fonts. Keep a separate real-engine smoke test. Review baseline diffs; never regenerate all images merely to silence a failing test. Store accepted baselines only; transient traces belong in ignored test-results/.

Each capture batch must record source commit, browser/version, viewport, theme, fixture and capture command. Include physical Android observations separately from emulated screenshots.

## Stage one captures

390x844 mobile, Chromium Headless Shell 134, production Vite preview, 4 December 2026.
Source: the stage one commit containing these files. Current setup baseline was
captured at baseline 713e07c before the appearance change. Jade captures are produced
by `e2e/app-theme.spec.ts`; use the selector to reproduce each state. These are
full-page captures; image height can exceed the viewport when content scrolls.

- [Current setup](current/mobile-390x844/setup.png)
- [Jade setup](jade/mobile-390x844/setup.png)
- [Human turn](jade/mobile-390x844/human-turn.png)
- [Engine thinking](jade/mobile-390x844/engine-thinking.png)
- [Save error](jade/mobile-390x844/save-error.png)
- [User-ended game](jade/mobile-390x844/finished.png)

Setup and save-error use translucent navigation where supported; thinking/turn/end
captures use Solid surfaces, exercising its fallback. They are reference captures,
not visual-diff golden files. The test also checks setup reachability/overflow at
360x640 and 844x390; physical Android observations remain pending.
