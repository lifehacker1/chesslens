# Championship training plan

Proposed scope, 16 December 2026. Keep analysis free and on-device. Extend the existing Learn workspace rather than adding another top-level navigation item or a second chess board.

## Training progression

| Area                | First useful increment                                                                                                                                                 | Advanced progression                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Openings            | Extend the five existing model openings with a White/Black repertoire, common deviations, transpositions and drills drawn from real games.                             | Explain plans from the resulting pawn structures and schedule missed positions for review.                                                                          |
| Middlegames         | Add a **Middlegames** entry inside Learn. Start with isolated queen's pawn, minority attack and king safety: predict the move, explain the plan, then replay the game. | Calculation without hints, prophylaxis, quiet moves, intermediate moves, deflection, counterplay and multiple defensible plans.                                     |
| Endgames            | Build on existing exercises with opposition/key squares, Lucena and Philidor. Practise conversion and defence against resistance, not just memorized moves.            | Add rook activity, opposite-colour bishops, and tablebase-verified exercises where applicable; store only the small curated verdicts and preserve offline practice. |
| Tournament training | One weekly cycle: learn a position, solve blind under a clock, review, then retry weak themes.                                                                         | Tournament simulation, time-budget decisions, repertoire gaps from personal reviews and a readiness report by skill. No eligibility or rating claims.               |

In Practice and Review, add “find the opponent’s threat” and “why the tempting move fails.” Grade verified alternatives fairly; for strategic positions show reasonable plans rather than assuming a single best move. Keep hints out of competitive live play.

## Public training library

Keep curated PGN scores, small versioned JSON lesson packs and an index in Git; publish requested packs as static assets through Pages and cache them on demand. Reuse the bundled Master Games archive before importing more. Add Lichess open puzzle/position exports for selected themes and verified tournament scores for model games; retain item-level source, license and attribution, including the terms of any broadcast source. Never copy proprietary annotations. Use original explanations and credit contributors.

Ingest: **fetch a pinned source → normalize → verify → curate → publish**. Store stable lesson IDs, version, phase, theme, difficulty, side, starting FEN or game ID and ply, acceptable moves and replies, explanation, provenance and verification method. CI checks schema, legal move replay, metadata, position duplicates and pack size. Use Stockfish for candidate lines and curated tablebase evidence for tractable endings; do not treat either as a substitute for teaching notes.

Do not commit bulk monthly databases, full tablebases, credentials, personal games or training progress. Keep private data in local storage/IndexedDB and use existing backup tools. Keep bulk processing outside Git; consider static object storage only when measured pack size or traffic warrants it. See [Lichess open data](https://database.lichess.org/) and [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Prevent UI drift

The existing [component and token guide](ui-design/component-guide.md), [behavior contract](ui-design/behavior-contract.md) and [AGENTS.md](../AGENTS.md) already define standards. They do not require every new surface to use the same shell, and the focused test list does not automatically enroll new Learn routes. Existing workflow checks are not the same thing as branch protection.

1. Add a shared Learn shell and lesson header, using `SurfacePanel`, `TabStrip`, `ActionButton`, `StatusBanner`, shared board controls and semantic tokens. Avoid local copies of tabs, cards and menus. Keep one primary action and 44px targets.
2. Make new routes declare loading, empty, error and restore states in a central test list. Reject new raw colors and duplicated primitives within migrated surfaces, with explicit exceptions for board palettes and approved legacy code.
3. Check mobile portrait, landscape and desktop; light/dark and Solid surfaces; keyboard, contrast and reduced motion. Review matched snapshots and test behavior: saved ply, board preferences, no duplicate engine jobs, and return to source at the same position. Add Learn navigation, opening recovery and a concrete middlegame path to the focused gate; keep full CI.
4. Record results and unresolved physical Android checks in the migration checklist. If required GitHub checks are wanted, verify repo rules separately before changing them.

## First slice

Build the shell and its checks before adding the tab. Pilot three middlegame plans, one opening expansion and two rook endings with the existing board and engine. Include one coherent tournament game linking its opening plan, middlegame decision and endgame conversion. Acceptance: each exercise can be played, explained, opened in Review at its source ply, and resumed where promised; packs stay small and work offline after caching. Expand only after the slice meets the UI and chess gates.

### Pilot implementation

Learn → Middlegames opens the first pack, **Capablanca’s rook activity**. It uses a single score already in Master Games (Lasker–Capablanca, Havana 1921, Game 10). The six annotated checkpoints cover one opening decision, three middlegame plans, and two rook-ending positions. The drill asks for the recorded move; a different legal move is not labelled a blunder. Revealing the continuation does not credit a solve. The versioned pack is small and bundled with the app, with no new engine download or login. The current checkpoint and correctly solved positions are stored on this browser; they are not synced or exported in this pilot.

Use [LearnLessonFrame](../src/LearnLessonFrame.tsx) for new lesson screens. The pilot reuses the normal board, heading, tab switcher, status, actions and Review handoff. The focused CI gate explicitly includes the championship and opening-recovery browser specs. Catalogue expansion, spaced repetition, timed training, tablebase lessons, and physical Android acceptance remain separate increments.

## Next-wave curriculum expansion (24 December 2026)

### 1. Separating Middlegames Classroom vs. Championship Training

In the pilot, the internal `middlegames` Learn route was titled **Championship training**, leaving Learn with **Openings** and **Endgames** as standalone classrooms while burying middlegame concepts inside full championship scores. Next-wave Learn separates them into two distinct pillars while keeping existing `chesslens-championship-pack-v1` and `chesslens-training-*` local-storage keys intact:

- **Middlegames (Standalone Phase Classroom):** Teaches one repeatable strategic structure or plan per multi-move lesson, mirroring the **Openings** and **Endgames** classrooms (`LearnLessonFrame` + `LessonPicker`).
- **Championship training (Full-Game Tournament Decision Simulation):** Simulates playing a connected classical game (`Opening transition → Critical Middlegame plan/calculation → Endgame conversion or defence`) under tournament discipline:
  - Blind / no-hint candidate commitment with decision clocks (`90s` / `3 min`) and `15+10` rapid sparring handoff.
  - Strategic & prophylaxis prompts (_"Find the opponent's threat"_, _"Why does the tempting move fail?"_) that accept Stockfish-verified equivalent alternatives (`<= 0.02` expected-point loss).
  - Paired before-and-after unseen conversion/defence assessment via [TrainingScorecard](../src/TrainingScorecard.tsx).

### 2. Middlegames Classroom Curriculum (12 Core Lessons in 3 Modules)

| Module                               | Planned Multi-Move Lessons                                                                                                                                                                                                                                                     | Primary Objective                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| **Pawn Structures & Breaks**         | 1. Isolated Queen's Pawn (`d4–d5` break vs. `d5` blockade)<br>2. Minority Attack (Carlsbad `b4–b5` creating backward `c6`)<br>3. Hanging Pawns (`c4+d4` advance vs. piece pressure)<br>4. Closed Centre & Flank Pawn Storms (French / KID `f4–f5` vs. `c5`/`b5`)               | Identify the structural pawn break and where each side has play |
| **Piece Activity & Weak Squares**    | 5. Outposts & Good Knight vs. Bad Bishop (`d5`/`e5` anchors)<br>6. The Bishop Pair (opening diagonals with timely breaks)<br>7. Open Files, Rook Lifts & 7th-Rank Invasion<br>8. Improving Your Worst-Placed Piece                                                             | Manoeuvre purposefully when no immediate tactical shot exists   |
| **Attack, Prophylaxis & Transition** | 9. Opposite-Side Castling & Hook Pawns (`h4–h5` / `g4–g5` line opening)<br>10. Central King Punishment (opening files before castling)<br>11. Prophylaxis ("Stop the opponent's plan before pushing yours")<br>12. Simplifying into a Won Endgame (trading vs. keeping pieces) | Neutralize counterplay and convert advantages cleanly           |

### 3. Advanced Tactics, "Find the Brilliant Move (`!!`)" & Review `v4`

- **Practice Packs (`Club` · `Master` · `GM Brilliance`):** Add multi-ply (3–7 ply) calculation lines against toughest resistance with optional calculation clocks (`3m` / `5m` / `Untimed`), 3-step progressive hints (_Theme → Candidate piece/threat → Full refutation/line_), and _"Why the tempting move fails"_ feedback:
  - _Find the Brilliant Move (`!!`):_ Sound accepted and declined sacrifices (`Bxh7+`, `Nxf7`/`Bxf7+`, exchange sacrifices `Rxc3!`), cross-board _en prise_ offers (leaving a major piece attacked to deliver a counter-blow elsewhere), clearance, deflection, and decoy sacrifices.
  - _GM Calculation Motifs:_ `Zwischenzug` (intermediate checks/threats), Quiet Killer Moves (non-check, non-capture dual threats), Interference / X-Ray / Windmill, and Defensive Brilliance ("only-move" saves under attack).
- **Review Brilliancy Classifier (`src/review.ts` → `v4`):** Extend `verifiedSacrifice` to recognize **declined sacrifices** (offered non-pawn piece legally capturable for `>= 2` pawns net cost even when the engine's best PV declines capture to avoid mate or collapse), **cross-board offers** (leaving an already-attacked own non-pawn piece _en prise_), and **3–4 ply delayed recovery**, benchmarked against canonical GM brilliancies (`Opera 16.Qb8+!!`, `Byrne–Fischer 17...Be6!!`, `Kasparov–Topalov 24.Rxd4!!`, `Aronian–Anand 16...Nde5!!`) with strict guards against routine trades and already-crushing (`> 0.88` expected points) positions.

### 4. Openings (11 → 24+) and Endgames (16 → 30+) Targets

- **Openings:** Add White (`1.e4`, `1.d4`, Flank) and Black (`vs 1.e4`, `vs 1.d4`) repertoire filters, link each opening to its resulting Middlegame structure lesson, and expand with Ruy López Closed (`C84`), Evans Gambit / Two Knights (`C51`/`C57`), Petrov (`C42`), Vienna / King's Gambit (`C25`/`C30`), Sicilian Najdorf (`B90`) & Dragon (`B70`), French Winawer/Advance (`C18`/`C02`), Caro-Kann Advance (`B12`), Scandinavian (`B01`), Pirc (`B07`), QGD Orthodox/Tartakower (`D53`/`D58`), Nimzo-Indian (`E20`), Grünfeld (`D85`), Queen's Indian (`E15`), Benko/Benoni (`A57`), Catalan (`E04`), and Réti (`A09`).
- **Endgames:** Group lessons by _King & Pawn_, _Rook Endgames_, and _Minor Pieces & Queen_, adding multi-move conversion and resistance drills (Square of the Pawn, Key Squares, Outside Passer Decoy, Mutual Zugzwang/Trebuchet, Full Lucena Bridge, Full Philidor Defence, Vancura Defence, Short- vs Long-Side Rook Defence, Checking Distance, Opposite-Colored Bishops Fortress vs Two Weaknesses, Same-Colored Bishops, Good Knight vs Bad Bishop, Dominating a Rim Knight, Queen vs 7th-Rank Rook/Bishop Pawn Stalemate Traps).
