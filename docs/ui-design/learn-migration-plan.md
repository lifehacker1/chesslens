# Icon-first Learn migration

## Reference decisions

Use the [Learn Home and Master Openings mockup](references/learn-home-and-master-openings.png) as the primary reference for the launcher and opening activities. Learn Home uses one vertical list of icon-first activity rows with current context. Keep Continue above the list when there is an active opening lesson. Use the Obsidian Glass exports and the Coach and Practice companion board for the remaining activities.

| Stitch reference | Use in ChessLens |
| --- | --- |
| [Learn Home · Obsidian Glass](stitch/learn_home_obsidian_glass.html) | Use the icon-first treatment on the activity rows. Keep a single Continue card when an actual activity can be resumed. |
| [Learn Home · Quiet](stitch/learn_quiet_home.html) | Use the calmer spacing and lightweight secondary rows. Show the coach move, due count, opening count, and endgame progress in those rows. Master Games has its own entry. |
| [Master Openings catalogue](stitch/master_openings_catalogue.html) | Use the simple search and compact rows. Each shows name, ECO, and a short move order. Put both sides’ plans in the lesson. |
| [Italian Game · Quiet](stitch/opening_lesson_italian_game.html) | Keep the single board large. Put replay arrows and the move label immediately beneath it. |
| [Italian Game · Obsidian Glass](stitch/italian_game_c54_obsidian_glass.html) | Use the mode selector and compact hint or key-position actions. Preserve the catalogue as the back destination. |
| [Move Coach · Obsidian Glass](stitch/move_coach_obsidian_glass.html) | Keep the move picker, classification, one useful observation, and Compare as the main action. Put full evidence, Opening Explorer, and deeper analysis below or behind disclosure. |
| [Practice · Obsidian Glass](stitch/practice_obsidian_glass.html) | Lead with the actual due count and one Start practice action. Warmup, saved sets, Master Games, and progress follow as compact actions. |

Companion references cover the [Learn and opening flow](references/learn-home-and-master-openings.png), [comparison and active puzzle](references/learn-move-coach-and-practice.png), and [Glass V2 Coach and Practice treatment](references/learn-glass-v2-coach-practice.jpg). The exports show sample data and standalone demo scripts. Build the screens in React using existing navigation, semantic theme tokens, local icons, and real game state.

## Migration order

| Pass | Deliverable | Acceptance |
| --- | --- | --- |
| 0 · Baseline | Record the current build and capture Learn entry, Coach, Practice, catalogue, and opening lesson in the same theme and viewports used for the after captures. | Identify controls, state transitions, and screens missing from the references before editing. |
| 1 · Learn Home | Show one icon-first list for Coach, Practice, Openings, Endgames, and Master Games. Include the due count in the Practice row and show Continue when applicable. | Activity rows and back routes work with touch and keyboard. New Game’s **Practice an opening** opens Openings directly, preserving an active lesson when there is one. Continue uses only a resumable activity from the current page session. |
| 2 · Master Openings | Migrate search and catalogue, then Study line, Model game, and Drill. Keep replay controls and feedback beside the board. | Both replay cursors survive switching modes. Both colours can drill, legal deviations can be retried or continued, and Stockfish gets the exact position. Back restores the lesson during the current page session. |
| 3 · Coach and comparison | Compact the coach overview. On phones show one board with Your move / Engine line at a shared replay step. On desktop keep both boards visible when there is space. | Both lines begin at the same FEN. Switching line or layout preserves the replay step, active move, and saved evaluations. Critical moments and Review links still open the exact move. |
| 4 · Practice and Endgames | Build the due-first Practice overview and board-first puzzle view. Apply the same patterns to Master Games and Endgames. | Due and empty states use real data. Hints and reveal behave as before. Warmup, saved sets, engine verification, master replay, and lesson completion remain reachable and preserve their state. |
| 5 · Verify and release | Compare paired screenshots, run targeted Learn, opening, play, and theme tests, then run the release gate. | Verify 360×640, 390×844, 844×390, and 1440×900, plus larger text, keyboard focus, reduced motion, and solid surfaces. Record physical Android and published Pages results separately. |

## Implementation rules

- Use recognizable icons with short visible labels for the four destinations. Reserve icon-only controls for familiar actions such as Back, Previous, Next, and Reset, with accessible names and 44 px targets.
- Reuse the shared app dock, button and tab primitives, classification icons, StudyBoard, and MasterGameReplay. Keep one page scroll on phones. Use existing board and piece preferences with opaque, readable board squares.
- Keep lesson state above layout switches and preserve the existing handoff into New Game, including active-game save and recovery. Keep Current as the default through physical Android acceptance.
- Track durable session type, after-reload lesson restoration, play-library filters, and historical Insights exclusions under the [position-practice plan](../learn-position-practice.md). The visual passes use existing session behavior.

The reference comparison is based on the seven HTML exports and saved image boards. See the [progress log](progress.md) for captures and checks by implementation pass.
