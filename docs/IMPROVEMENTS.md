# Ranked improvements

[Authoritative task register](MASTER-TODO.md) · [Sequence and exit criteria](ROADMAP.md)

Ranked by user impact, evidence and how much other work each item unlocks. Proposals below remain optional. No feature changes are part of this audit.

| Rank | ID | Recommended outcome | Reason to prioritize |
| ---: | --- | --- | --- |
| 1 | GA06 | Separate download completion from date certainty | Reproduced a misleading retry on a successfully fetched month. |
| 2 | GA07 | Verify calendar recovery on account, zone and network changes | An archive may span years. Avoid repeating work and showing another account’s totals. |
| 3 | NG04 | Establish when the first clock should start and reproduce the report | Timing errors can invalidate a whole game. Existing pause tests do not settle phone startup. |
| 4 | IF03 | Run installed Android acceptance on the Edge 50 | Touch, system Back and dock insets affect every board. |
| 5 | IF05 / EN05 | Separate startup, pattern calculation and engine cost | Measure before reducing engine quality or clearing useful data. |
| 6 | GA08 / IF04 | Complete narrow-screen list and accessibility checks | Long names and status badges compete with selection and review actions. |
| 7 | LE12 / GM07 | Unify board controls and simplify frequent master filters | Reuse portrait navigation while preserving calendar semantics and current ply. |
| 8 | RV04 | Verify disputed classifications on pinned positions | A repeatable explanation makes a verdict useful for learning. |
| 9 | LE06 / LE09 | Close repertoire gaps and explain tempting mistakes | A larger lesson count alone cannot validate exact opening and tactical coverage. |
| 10 | GM05 / GM06 | Approve the first evidence-backed player collection | A small reviewed set tests the process before scaling to 100 profiles. |

## New proposals from the audit

- **RV06** — When deeper analysis changes a classification, show the two evaluations, engine and depth beside the exact move. Keep the original analysis inspectable.
- **GA10** — Give each account a calendar storage summary and a clear-activity-only action. Protect saved games and other accounts.
- **NG05** — Use the existing clock area to explain a paused or restored game and announce the transition to play.
- **MP04** — Show the eligible sample, exclusions and time window beside a trend. Hide comparisons when either period has too little evidence.
- **ST05** — Extend the existing backup preview beyond totals to show records retained, merged or skipped before confirmation.
- **GM11** — Make edition selection explicit in the coverage report. Preserve the reproducible v4 snapshot and support v6 independently.
- **IF06** — Extract one tightly scoped lifecycle after profiling. Require identical user-visible behavior before the next extraction.
- **IF08** — Display installed revision, service-worker state and update availability under Settings to diagnose phone/laptop differences.
- **IF10** — Check task IDs, dependencies, evidence links and dashboard totals when documentation changes.
