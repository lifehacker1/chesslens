# Locked November validation — freeze before any evaluation
The unchanged v2 policy is frozen in the development runner (SHA
196a2dd02bfef200b740c915083be95f0fd11090ed953b497915c3bd55663c79).
Development: 21 Casual checkmate wins, 2 repetition draws, 1 unresolved,
1670 independent legal plies, 0 candidate flags and p95 37ms; passed the
development gate, not proof of appropriate novice experience.
 
Before opening the locked November split: run the same exact pinned
reference/actual production baseline evaluator on all 96 November
positions, adding only the frozen v2 candidate (same Lite depth4/250ms,
MultiPV16, same-depth legal max positive <=750cp, preserve root mate).
Report exact legal move choices, finite CP regret distributions, mate
opportunities, missing scores and negative-estimate sensitivity, no Elo
claim. Do not tune on any November outcomes. Use the same predeclared
development start selection: two per phase/side, finite root |CP|<=100,
exclude a row for regret<-100 in any of the original four presets or
human, not on candidate outcome. Rank |CP|, source ordinal, ply. If
any cell has fewer than two, report that the paired full-game holdout
gate cannot be completed as registered; do not change the filters.
If all 12 present, use same locked v2 full-game runner with only the
start-set hash and month changed, 24 opposite-color matched games,
identical 140-ply cap, clock and success gates. Fully independent
legal replay, no unplayed position fabricated, unresolved separate.
This is one prospective validation, no re-fitting, real Android
and actual novice playtest still open even if passed.
