# Championship training plan

Proposed scope, 16 December 2026. Keep analysis free and on-device. Extend the existing Learn workspace rather than adding another top-level navigation item or a second chess board.

## Training progression

| Area | First useful increment | Advanced progression |
| --- | --- | --- |
| Openings | Extend the five existing model openings with a White/Black repertoire, common deviations, transpositions and drills drawn from real games. | Explain plans from the resulting pawn structures and schedule missed positions for review. |
| Middlegames | Add a **Middlegames** entry inside Learn. Start with isolated queen's pawn, minority attack and king safety: predict the move, explain the plan, then replay the game. | Calculation without hints, prophylaxis, quiet moves, intermediate moves, deflection, counterplay and multiple defensible plans. |
| Endgames | Build on existing exercises with opposition/key squares, Lucena and Philidor. Practise conversion and defence against resistance, not just memorized moves. | Add rook activity, opposite-colour bishops, and tablebase-verified exercises where applicable; store only the small curated verdicts and preserve offline practice. |
| Tournament training | One weekly cycle: learn a position, solve blind under a clock, review, then retry weak themes. | Tournament simulation, time-budget decisions, repertoire gaps from personal reviews and a readiness report by skill. No eligibility or rating claims. |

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
