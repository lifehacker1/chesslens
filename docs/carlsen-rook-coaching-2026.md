# Carlsen rook-ending coach: active king and pawn conversion

## Source and scope

Artemiev–Carlsen, Budapest, Total Chess World Championship Tour Pilot Finals,
2026-11-20. Exact licensed normalized score `xEBTZPuQ`, 109 plies, 0–1.
[Lichess source](https://lichess.org/broadcast/total-chess-world-championship-tour-pilot-2026-finals/armageddon/NP95wvlW/xEBTZPuQ), CC BY-SA 4.0. The Armageddon broadcast and PGN `TimeControl 600` field do not establish equal allotted clocks. This game already exists in both the 10,000 and 10,142-game editions; no new collection count. Source score SHA256 `9d889f45c408499ca8d3a61d198ee617435fc90d60c07db5b6a2e712296a3c09`.

Carlsen has 76 collected scores and 50 metadata-diversity candidates (not a
verified career-best list). A legal replay of his rook/mixed/minor-tagged wins
identified 16 quiet candidate rook-ending positions in two games. The initial
screen ran 100,000 nodes per best/restricted played move; two connected
positions from Artemiev were selected for deeper evidence. No claim of the
player's intentions, style-model fidelity or verified human rating.

## Lesson and alternatives

Full Stockfish 19.0.1 single thread, hash 16 MiB, fresh search per each legal root
move, 1,000,000 nodes. Evaluation is from the root mover's perspective (Black).
All 31 legal root moves and complete returned PVs are recorded in
`data/master-coaching/carlsen-rook-2026-evidence.json`; tested via independent
legal replay. Fixed-budget evaluations are estimates, not tablebase proof.

| Checkpoint | Recorded move | Selected evidence | Acceptance |
|---|---|---|---|
| 49… (ply 97) | Ke4 (+138 cp) | e4 +146, Kg4 +107; other replies weaker at this budget | Both comparable alternatives accepted (threshold +100 cp) |
| 51… (ply 101) | Ke2 (+705 cp) | Rb1+ +672, Rxb5 +493, e4 +439, Kd2 +435, f5 +380 | All five alternatives accepted (threshold +300 cp) |

Actual continuation: 49…Ke4 50.b5 Kd3 51.Rf7 Ke2 52.Rxf6 Rb1+ 53.Kh2 Kxf2
54.e4 Ke2. The lesson uses the active king/rook and advanced pawn; do not
call these the only winning moves. If the learner chooses an accepted
alternative, explicitly acknowledge that choice and display the master’s
actual continuation for the historical board/Review. Unassisted/assisted
completion remains recorded through the existing local coach ledger. The
Chennai 2013 Carlsen lesson stays available; do not add this newer game to
that historical championship. No named sparring bot or coaching-effect claim.

## Validation

Use the shared Grand Masters lesson and board controls; verify exact source,
all legal candidate lines, alternate feedback, original plies 97 and 101 in
Review, local backup events, and mobile portrait 360×640/390×844/407×904 plus
landscape, then desktop. Physical Android remains separate.
Local production build reused only the exact reviewed 4,172-file corpus
through the verified cache gate. All 250 unit tests (56 files) passed,
including full 31-reply evidence, exact PGN and actual alternatives.
The new mobile Chromium test passed: 360/390/407 portrait and 844×390
landscape board/prompt/tool geometry, invalid move, accepted e4 alternate,
actual board continuation, 51…Ke2 solve, source license, exact Review plies
97/101 and two independent local coach-completion backup events. Existing four coaching regressions passed on mobile, then all five (including new Carlsen case) passed on desktop. Post-test production SHA manifest unchanged; all 4,172 data-file hashes match the existing public corpus. Hosted [Pages run 51724185538](https://github.com/lifehacker1/chesslens/actions/runs/51724185538) succeeded: 250 unit, 172 mobile-first, 169 desktop with three skips, exact tested artifact comparison, and deployment.
