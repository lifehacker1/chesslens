# New Game, Review and Learn follow-up

Scope from [the original notes](<to do .txt>). Prioritize portrait phones while keeping desktop controls and existing saves working.

1. New Game. Separate automatic recovery from intentional start and resume. Require a deliberate action before either clock or the engine runs after recovery. Add an optional Stockfish target using the worker's supported Elo range. Keep full-strength hints and review independent.
2. Review. Give game and variation replay one persisted speed and pause when hidden. The third autoplay note is unfinished, so treat replay from the end as a restart. Tighten sacrifice and missed-opportunity checks using legal positions and comparable engine evidence. Retain a transparent ChessLens model.
3. Learn. Rename the Grand Masters destination, expand the championship collection from existing sourced games, expose replay and decision navigation, replace the endgame dropdown and suggest the next exercise at completion.
4. Verify. Compare portrait views at 360 × 640 and 407 × 904, run unit, build and browser checks and record outstanding limitations.

Baseline observations

- Reopening New Game with an unfinished game resumes the active clock immediately. A blank setup does not run a clock.
- The bundled Lite worker advertises UCI_LimitStrength and UCI_Elo from 1320 to 3190. The four depth presets alone cannot target a rating.
- Review hard-codes 1400 ms and has separate replay timers.
- Training opens the single Lasker–Capablanca pack. The phase buttons pick decisions within one game. The control lacks move labels. Endgames uses a native selection dropdown.

## New Game

1. Start a game, make a move and reload. ChessLens restores the position and both clocks. Automatic restoration pauses even if the engine was about to reply. Choose **Resume play** or play a legal move when it is your turn. An expired checkpoint settles as a timeout. Opening setup alone never starts a game.
2. **Start game** and **Resume game** from the library are explicit choices and start the clock. In the same page session, switching away from a running game pauses it and coming back resumes it. Switching away from a game awaiting confirmation keeps it paused.
3. **Target Elo** switches from presets to a slider. Bundled Stockfish 19 Lite and Full support the control. The Lite worker reported 1320–3190 in its UCI handshake. The app uses steps of 10, starts at 1600, checks the engine for both required options and sends UCI_LimitStrength and UCI_Elo only for opponent moves. Use presets to return to the existing four difficulty choices. Lozza and custom engines retain preset play.
4. The target persists in the played game, appears in the Library strength metadata and exports as ChessLensTargetElo. Elo uses a depth 16 and 2200 ms ceiling. Device speed and time limits affect actual strength. The number is an opponent setting, independent of human performance scores. Hints, draw evaluations and game reviews receive unrestricted options. Old saves retain their original difficulty.

## Review scoring

The classifier is now `chesslens-expected-score-v3`. It reuses saved evaluations. No engine download or reanalysis is required. The [published classification guide](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc) informs the broad categories. ChessLens uses its own scoring curve and evidence rules. Agreement with a proprietary rating-dependent model has not been measured.

- Brilliant requires a near-best move (loss ≤ 0.02) and a legal capture of the offered non-pawn piece. Deduct the material gained on the initial move and any immediate capture in the following continuation. Require a net investment worth at least two pawns. Use equal-depth candidates or a comparable reply from the next search when the original continuation is unavailable. Reject an unsound outcome and positions where every other comparable choice is already overwhelmingly winning. Declined and delayed sacrifices can still be missed.
- Great uses equal-depth alternatives. The strongest alternative must drop below 0.45 expected points and trail by at least 0.15.
- Miss requires the preceding evaluation, comparable searches and a loss of at least 0.10. A new winning opportunity goes from ≤0.60 to ≥0.75 and falls back into 0.25–0.55. A saving opportunity goes from ≤0.25 into 0.45–0.60 and back to ≤0.25. Adjacent searches must agree on known engine identity and stay within two depth levels. A move that gives away a win outright falls through to ordinary loss grading.
- Blunder remains a loss above 0.20 after special cases. The [v2 comparison order and accuracy curve](../review-scoring-v2.md) remain unchanged. Personal category counts now receive the same move and preceding evaluation as Review.

### Engine spot checks

One local run used the bundled Lite worker, three variations and the default depth 12 and 2000 ms limits. For each score, analyse the positions before the opponent's preceding move, before the listed move and immediately after it. All fifteen positions reached depth 12. Search results can vary with depth and hardware. These examples are checks of the rules, not ground-truth labels.

| Bundled score | Move | Observed | Evidence |
| --- | --- | --- | --- |
| Morphy, Opera Game (1858) | 16.Qb8+ | Brilliant | The queen offer leads to …Nxb8 and Rd8#. |
| Anderssen, Immortal Game (1851) | 22.Qf6+ | Best | The engine found another forced mate and another line at +6.10. |
| Botvinnik–Tal (1960) | 21…Nf4 | Inaccuracy | The engine preferred …Nf6 at this depth. The lesson teaches the historical choice. |
| Fischer–Spassky (1972) | 28.Rcf1 | Excellent | +2.95 compared with +3.23 for Qg3. |
| Lasker–Capablanca (1921) | 38…Ra2 | Good | The best line began with …Ra1. |

### Playback

Choose **Review tools → Autoplay speed**. The 1× interval is 1400 ms per half-move. Available factors are 0.5×, 1×, 1.5×, 2× and 3×. Playback uses one timer for the game or the active variation, pauses when leaving Review or hiding the page and restarts the selected line when Play is pressed at the end. Manual navigation stops playback. Backup and reset include speed. Playback itself never resumes on reload.

## Learn

**Grand Masters** retains the archive's internal identity, saved returns, profile links and game review handoff. **Championship training** is a prediction exercise. Choose a game from the title row. Use the horizontal strip to jump between decisions. An unanswered or retried move shows its move number and a question mark. Show game move reveals the score without adding a solve. Replay full game opens the entire scored line with the shared move strip and exact-position Review handoff. Back to training returns to the exercise.

Phase buttons jump within the selected score. They appear below the board and include only phases with exercises. For example, Fischer–Spassky ends in a middlegame attack. Keep the original Havana storage key. Progress is stored locally per pack and the last chosen pack is remembered. Returning from 15+10 takes precedence over the most recent selection.

| Score already in the archive | Decisions | Source |
| --- | ---: | --- |
| Lasker–Capablanca, Havana 1921, game 10 | 6 | [ChessBase](https://en.chessbase.com/newsroom/post/lasker-capablanca-solved?page=0) |
| Botvinnik–Tal, Moscow 1960, game 6 | 4 | [ChessKage](https://chesskage.com/en/games/botvinnik-tal-1960-game-6) |
| Fischer–Spassky, Reykjavík 1972, game 6 | 3 | [ChessBase](https://en.chessbase.com/newsroom/post/50-years-ago-today-fischer-spassky-game-six?page=0) |

The new lesson data references existing game IDs and adds original questions and explanations. No third-party annotations or game downloads were added. The pack loader replays the recorded score with chess.js and checks move notation, checkpoint order, distinct positions and attribution. Recorded moves are historical examples, not engine recommendations.

**Endgames** shares the lesson picker with Championship training. Its 16 lessons retain completion marks, previous and next controls, hints and Stockfish handoff. Next steps are optional. Study leads to model replay, then a drill and Stockfish. A completed puzzle offers another due puzzle or Endgames. Starter skills lead to another skill. The final master challenge offers full replay. Championship training offers another unsolved decision, a subsequent game or the scorecard. Completed endgames offer an unfinished lesson or Championship training. The scorecard suggests a championship ending.

## Portrait evidence

Baseline is main at `97f781b`. Captured on the local dev server using clean Edge profiles, touch emulation, default Jade appearance and the same board preferences. These screenshots cover browser emulation. Physical Android remains a separate check.

| View | 360 × 640 | 407 × 904 |
| --- | --- | --- |
| New Game | [Before](audits/play-review-learn/before360setup.jpg) · [After](audits/play-review-learn/after360setup.jpg) | [Before](audits/play-review-learn/before407setup.jpg) · [After](audits/play-review-learn/after407setup.jpg) |
| Learn | [Before](audits/play-review-learn/before360learn.jpg) · [After](audits/play-review-learn/after360learn.jpg) | [Before](audits/play-review-learn/before407learn.jpg) · [After](audits/play-review-learn/after407learn.jpg) |
| Championship training | [Before](audits/play-review-learn/before360training.jpg) · [After](audits/play-review-learn/after360training.jpg) | [Before](audits/play-review-learn/before407training.jpg) · [After](audits/play-review-learn/after407training.jpg) |

Additional 360 × 640 views show [Elo](audits/play-review-learn/after360elo.jpg), [paused recovery](audits/play-review-learn/after360resume.jpg), [speed control](audits/play-review-learn/after360review.jpg), [championship picker](audits/play-review-learn/after360games.jpg) and [endgame picker](audits/play-review-learn/after360lessons.jpg).
