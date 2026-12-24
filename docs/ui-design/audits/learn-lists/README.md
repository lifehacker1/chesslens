# Learn classroom lists

Local working tree on main, based on b95449e. Edge mobile emulation at 390 × 844 with default Obsidian Jade appearance and a fresh profile.

| Learn activity | Before | New first screen | Selected lesson |
| --- | --- | --- | --- |
| Middlegames | [Picker](middle-before.jpg) | [12 lessons](middle-list.jpg) | [Pawn structure](middle-after.jpg) |
| Endgames | [Picker](end-before.jpg) | [30 lessons](end-list.jpg) | [Opposition](end-after.jpg) |
| Championship training | [Picker](training-before.jpg) | [4 games](training-list.jpg) | [Capablanca](training-after.jpg) |

## Reproduction and changes

1. Open any activity above from Learn. Previously it loaded a board immediately. Seeing other lessons required opening the title button, scrolling a separate dialog and finding the right entry. Module and category filters were below the board.
2. Each activity now shows rows on the page. Filter the list before choosing a lesson. Completed exercises show a check. The championship list highlights the selected game. Entering from a scorecard or returning from practice can still open a particular position directly.
3. On a board, use the title arrow to return to the list. Browser Back uses the same route, after closing any active replay or timed attempt. A regression test caught native scroll restoration overwriting the list offset. Restore the offset and focus on the next frame. Back from the list returns to Learn.
4. Middlegame and endgame exercises offer Untimed, 1, 3, 5 and 10 minutes directly below navigation. The preferred duration uses the existing storage key. Opening a board starts a fresh exercise timer. Championship decisions keep their 90-second and three-minute options.

## Verification

Run `npm test` and `npm run test:e2e -- e2e/championship-training.spec.ts e2e/portrait-layout.spec.ts e2e/learn-board-controls.spec.ts e2e/learning.spec.ts e2e/training-scorecard.spec.ts e2e/backup.spec.ts`. The portrait checks cover 360, 390 and 407 CSS pixels. The regression test checks visibility of choices, timer settings, focus, filter persistence and scroll recovery after browser Back.

The production build, 191 unit tests and all 46 focused browser checks passed locally (23 mobile and 23 desktop). Prettier passed on the changed components and specs. Physical Android checks and deployment are still pending.
