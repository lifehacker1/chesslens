# Learn flows and position practice

## Learn screen design

Design references: [Learn Home and Master Openings](ui-design/references/learn-home-and-master-openings.png) and [Move Coach and Practice](ui-design/references/learn-move-coach-and-practice.png).

Use the Obsidian Jade visual system, compact section shortcuts at the top, and a single vertical flow. Show one primary action at a time. Keep the board large on mobile and put its controls immediately below it. Opening catalogue details, coaching evidence, and practice progress can open on demand.

| Screen | First view | Next action |
| --- | --- | --- |
| Learn home | Coach, Practice, Openings, and Endgames shortcuts. Show one Continue item when there is an active activity, then a relevant next task such as drills due. | Open the activity directly. Put Master Games within Practice. |
| Move Coach | Current move, classification, and one sentence on what changed. Keep critical moments and Opening Explorer in compact rows below. | Compare moves, retry the position, or open the move in Review. |
| Compare moves | One large board on mobile, with Your move and Engine line at a shared replay step. Both lines start from the same position. | Switch lines, step through, reset, or return to the coached move. Keep evaluation labels tied to their actual positions. |
| Practice | Drills due and one Start practice action. Warmup, saved sets, Master Games, and progress follow. | Open the next due drill or a specific set. |
| Active puzzle | Board, side to move, and puzzle progress. Show hints and reveal below the board. | Play a move, verify an uncertain legal alternative when available, or return to the source game. |
| Master Openings | Searchable catalogue. The lesson uses Study line, Model game, and Drill with one board and a short note. | Jump to a checkpoint, practise either side, or play the displayed position against Stockfish. |
| Endgames | Lesson objective, board, and completion state. | Try a move, get a hint, restart, or continue the position against Stockfish. |

Generated mockups guide layout and visual hierarchy. The shared board renderer supplies the actual pieces, positions, and legal targets. Saved analysis supplies displayed scores.

## Current behavior

Learn reuses the study board for recorded lines and interactive exercises. Learn can hand a FEN to the existing Stockfish setup. Master Openings also carries a preferred colour for drill continuations and a route back to the lesson in the current page session.

**Start game** creates a separate autosaved play session. Each session already stores its starting FEN, moves, side, engine options, and optional clock. The play library currently uses an optional Review source containing PGN and ply to label position practice. Learn generally hands off a FEN without that persisted source, so its sessions can appear as **New game** in the library. The opening return route is held in memory and is lost after reload. See [New Game workspace](new-game-workspace.md) and [Master Openings](master-openings.md).

## Target behavior

| Entry | Session type | Starting position | Return path |
| --- | --- | --- | --- |
| New Game → Play against Stockfish | New game | Standard chess starting position | All play games |
| Learn → Play the position or Continue vs Stockfish | Position practice | Exact displayed position or the position after the attempted legal deviation | Back to lesson at the same step, or All play games |
| Review → Play from this position | Position practice | Exact displayed mainline or variation position | Back to the source review position, or All play games |

Learn owns the lesson state and scripted replies, puzzle objectives, hints, and completion. Starting free play hands control to New Game, which owns legal moves, clocks, Stockfish turns, autosave, and game results. Playing freely leaves the lesson completion state as it was at handoff. Simply opening setup creates no save. Starting creates an independent session and keeps any previous game resumable. If the engine has the first turn, it begins after Start. Restart returns to the practice starting position and Undo stops at the handoff boundary.

Persist an explicit session type plus the source needed to reopen the activity. Record the activity or game ID, move or checkpoint, board position, and variation or deviation where applicable. Use a human-readable source label such as **Italian Game · after 3.Bc4**. If the source becomes unavailable, show a fallback to the relevant Learn or Review landing and allow the session to remain resumable. Preserve existing Review sources, saved clocks, and backup compatibility. Define a conservative fallback for ambiguous old records.

Keep both types in **All play games** with **All**, **New games**, and **Position practice** filters alongside the existing status filters. Finished practice games can be reviewed and exported. Carry the session type into the review library so personal opening results and full-game trends exclude position practice by default.

**Example.** In the Italian Game drill, the learner plays **2…Nf6** where the line expects **2…Nc6**. Continue vs Stockfish opens the position after **2…Nf6**, with White to move. If the learner stays Black, Stockfish plays first. Back to lesson restores the deviation state so the learner can still retry **2…Nc6**.

FEN preserves piece placement, turn, castling rights, en passant, and move counters. Pre-handoff repetition requires position history. Retain a validated move prefix where it is available and continuity is intended. Positions supplied as FEN alone use the recorded history from the handoff onward. In both cases, review and export should retain the practice starting position.

## Implementation to-do

- [x] Migrate the Learn entry, Move Coach, comparison, and Practice flows. The coach evidence and opening plans are available on demand.
- [x] Add the session type and typed source to saved play sessions. Verify old saves, backups, validation, and revision-checked writes.
- [x] Wire opening study, model replay, drill completion and deviation, Master Games, Endgames, and Review handoffs through the shared setup. Pass the exact FEN and prefer the learner’s colour where known.
- [x] Add source labels, type filters, and durable return routes. Restore the precise lesson or review state after reload, including a legal deviation awaiting retry. Handle missing sources.
- [x] Carry practice provenance into finished-game review and PGN export. Exclude it from opening results and full-game trends by default.
- [x] Verify starting turn for both colours, a real Stockfish reply, two independently resumable saves, restart and undo boundaries, terminal positions, and repetition with and without prior history.
- [ ] Verify desktop and mobile navigation, loading and recovery states, and theme changes. Record physical Android and GitHub Pages checks separately. (Local desktop and mobile Playwright checks passed; physical Android and GitHub Pages checks remain pending.)
