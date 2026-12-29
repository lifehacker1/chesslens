# LE09 windmill and feedback: matched mobile evidence

Baseline: verified deployed PR #104, unchanged original windmill screen (same shared board layout and CSS as integrated PR #106). Candidate: this PR off `2d019a2`. Production artifacts, Chromium 158, touch enabled, DPR 1, clean synthetic data and identical theme/board/piece preferences. Portrait tested before desktop.

| Viewport | Board before / after | Document width | Action targets | Dock height before / after |
| --- | --- | --- | --- | --- |
| 360 × 640 | 270 / 270 px | 360 px | 44 px | 73.6875 / 73.6875 px |
| 390 × 844 | 344 / 344 px | 390 px | 44 px | 64 / 64 px |
| 407 × 904 | 361 / 361 px | 407 px | 44 px | 64 / 64 px |

[Before](before-390.png) · [After](after-390.png) · [Actual intermediate wrong-move defence](refutation-390.png).

The feedback appears below the unchanged timer row. Retry is below the message; scroll to reach it while retaining existing auto-hide dock behaviour. No new CSS or board control. Physical Android touch, rotation and haptics remain separate acceptance.

Candidate fingerprint `7d10e453259dbbddeed92f3281bc7cfae83407c3f2c562e7ae10b778c22079b0`, 8,742 regular output paths. Compared with verified PR #104 (baseline 8,742): all 8,700 corpus paths, CSS and engine/static output equal; exactly ten app paths differ (four old/new hashed bundles, index and worker). Exact release verification follows merge.
