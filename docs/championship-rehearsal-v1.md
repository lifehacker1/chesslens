# Connected timed championship rehearsal (LE19)

[Issue #130](https://github.com/lifehacker1/chesslens/issues/130) · [LE08/LE11](MASTER-TODO.md) · base `e00b765a5cdb72687a9cb66ffdbecfa7bb927803`

## Requirements and evidence boundary

| Requirement | Implementation / acceptance |
| --- | --- |
| Connect real game decisions from opening to middlegame to ending | Learn → Championship training → Capablanca’s rook activity (6 positions) or Tal’s counterattack (4 positions) → Timed rehearsal. Ten exact FEN/recorded-move pairs from the existing verified packs, in original ply order. The two packs without an endgame checkpoint remain available for study but are not labelled complete-phase rehearsals. |
| Train under time pressure, without hints | Choose 90 seconds or 3 minutes per decision, commit one legal move. No game prompts, replay, Review, solutions or previous/next move tools during the attempt. Start each subsequent decision explicitly; only the current deadline runs while away. Reopen after offline reload; expired current decision becomes timeout, later ones do not automatically start. Back leaves the saved rehearsal; discard requires explicit confirmation and retains the previous completed result. |
| Explain and compare decisions only after the whole run | A recorded-game match, a different legal move and a timeout are separate outcomes. No accuracy, Elo, strength, best-move judgement, or mastery inferred; an alternative may be better than the actual move. Navigate the completed results with the shared horizontal move strip and exact-ply Review menu, explanation and original source. No solution during an incomplete run. |
| Preserve training and real-game practice | The next board is an actual later historical position, **not** a legal continuation of a divergent user move. Existing lesson solve data, source replay, Stockfish checking and separate live-game resistance remain unchanged. A saved rehearsal is not a fresh test: the player may have studied these positions already. Use Training scorecard for separate fresh-position and retention evidence. |
| Persist safely | One versioned local preference, two supported pack IDs, each containing at most one incomplete and one completed run, maximum 18 stored answers across both packs (10 completed + 8 incomplete). Persist before displaying success; on quota error keep the pending exact decision for retry. Strict checkpoint sequence, legal move, timestamp, duration, record shape and completion checks. A compact FEN manifest is independently asserted against source replays; backup validation does not import large master-game scores. Detected concurrent same-pack edits are rejected (localStorage is not an atomic cross-tab transaction); reopen to review stored state. |
| Backups | Export in existing backup preferences; validate full shape and legality on import, merge missing packs even with Restore app preferences off. Existing same-pack history takes precedence, including incomplete runs. Older clients may reject this new preference; keep the validator/reader for rollback or update before restoring a new backup. No personal data in Git, new database schema, source data or engine configuration. |

## UI decision

Rehearsal is a mode of the existing Championship training lesson, not a new dock tab or duplicate game board. A single direct action sits with Blind decision controls. During rehearsal use the same blind board, timer and menu (flip only); completed results use the shared board with Max board, move strip and Review handoff. The result summary and current decision precede the board; explanation, limitation and repeat setup follow it. The previous study stays mounted but hidden, and Back restores the action focus. Auto-hide dock, themes and board pieces are untouched. Physical Android acceptance remains separate.

## Verification

Baseline before edits: actual Pages run [52665815260](https://github.com/lifehacker1/chesslens/actions/runs/52665815260), exact prior artifact. Candidate checks and measured responsive evidence are recorded in the [visual audit](ui-design/audits/championship-rehearsal-2026-12-30/README.md). Full release and public verification are separate gates.

Follow-up: extend the curriculum to fresh independent timed positions and tournament-level progression with balanced evidence; do not convert recorded-game matches to a rating or a claim that a bot plays like the champion.
