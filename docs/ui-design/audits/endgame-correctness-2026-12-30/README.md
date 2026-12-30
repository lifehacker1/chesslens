# LE21 Endgame correctness mobile audit

Baseline actual published #133 (merge `53274d9e27ddcc543a86e1da92dd3a7d6f438902`, Pages ZIP 18222101046 SHA-256 `18cb2c7b37318e9920b3990dd32ab55a8f45d06e9eaeea69b3e18ee22996da3f`); candidate final local production build. [Comparison](comparison.jpg): 390×844 touch Chromium DPR 1, clean synthetic profile, same default green board, pieces, theme and root position. Top captures at entry, lower captures after scrolling to the lesson idea; existing dock automatically hides, all text and actions remain reachable. No new design tokens or changes to Dock, board, controls or CSS.

- Same board geometry 344×344 CSS pixels at x23; document width 390, height 1375 on both.
- New endgame browser regression rejects losing Kd4 and Rb1, plays Rb3, returns from Stockfish setup to exact alternate FEN, completes the forced king defence and actual stalemate, then plays all 13 Lucena plies including the shared promotion picker. Checked document width and board bounds at 360×640, 390×844, 407×904, 844×390; completed count persists after reload.
- Existing practice persistence and both timed scorecard route checks passed, four mobile then four desktop (1.6m and 2.5m). All 461 unit checks / 91 files passed serially in 197.26s, including 30 legal roots and replay of all alternatives, incorrect moves rejected, exact alternate return and obsolete-FEN reset. No skip or timeout changes.
- Built actual 8,743-file candidate fingerprint `fdd1d9d537ab8a36814fdf6b88367864fe686eb8ee69027cccf18f4fc1c8e1b8`. Twelve JS/index/SW paths changed; all 8,713 data files, CSS, engines and static assets preserved. Main JS +~0.95KB raw, lazy Learn essentially unchanged. Protected full CI and actual Pages verification separate.

[LE21 exact position evidence](../../../endgame-correctness-v1.md). Physical Android measurements, touch/haptics and accessibility acceptance remain separate.
