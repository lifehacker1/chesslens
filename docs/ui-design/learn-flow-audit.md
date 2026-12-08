# Learn flow audit

Baseline `c2f1bcc`, local Edge, Obsidian Jade, sample game, reduced motion. Matched captures are in the workspace’s `work/learn-flow-evidence/before/` and `after/` directories at 360 × 640, 844 × 390, and 1440 × 900.

| Reproduction | Expected | Observed | Capture |
| --- | --- | --- | --- |
| Learn → Openings → Italian Game → jump to 3.Bc4 | One lesson heading and one parent action ahead of the board | Global Learn heading, conditional analysis banner, Back to Learn, and a second catalogue back action precede the board | `*-opening.png` |
| Learn → Coach → Compare moves | Comparison has its own Back to Coach and preserves the selected move | The button scrolls into an inline section with no return action | `*-compare.png` |
| Learn → Practice on a fresh library | Clear empty state and a route into practice when drills exist | Disabled launch actions and the empty collection repeat the setup context | `*-practice.png` |
| Learn Home → Master Games | Back returns to Learn Home | Back to Practice and Back to Learn are both offered, even though the user arrived directly from Home | `*-master-games.png` |
| Learn Home → Endgames | Endgame title and objective lead into the board | Global Learn heading and a second module navigation row precede the classroom | `*-endgames.png` |

Study retained the selected checkpoint across Model Game and Drill at all three audit sizes.

## Implemented

- Learn owns its screen title and local back action. The main app header and dock remain available. The analysis banner is omitted in Learn to keep the board and the current activity near the top.
- Opening lesson → catalogue → Learn Home preserves the current lesson checkpoint and catalogue query. Continue reopens the selected lesson. The Stockfish round trip continues to preserve the current drill and existing saves.
- Compare opens a focused screen and returns to the selected coached move. Entry from Review has an explicit route back to Review. The mobile line switch keeps the replay step and board width.
- A puzzle opens as a separate view with the same practice list behind it. Returning restores the due filter, scroll position, and focus when launched from the list. Warmup has its timer and end action in the puzzle view.
- Master Games returns to its entry point. Master game replay returns to the challenge, and Endgames returns to Learn Home.

After captures showed no horizontal overflow at the three audited sizes. On the 360 px phone, comparison opened at the top, down from 1,077 px of page scroll. The opening navigation cleared the dock by 13.5 px in the same viewport. Lesson recovery after reload and practice-library classification remain in the [position-practice plan](../learn-position-practice.md).

## Validation

- Production build passed and 132 unit tests passed.
- All 52 focused Learn, openings, theme, backup, and roadmap browser checks passed on desktop Edge and the emulated mobile project.
- The 14 selected shared UI checks for theme, play, and persistence also passed. Physical Android and Pages verification are pending.
