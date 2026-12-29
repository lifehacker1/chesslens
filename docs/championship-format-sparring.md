# LE08 / LE11 — tournament-format sparring from checkpoints

Issue [#112](https://github.com/lifehacker1/chesslens/issues/112), implementation owner dot-format-training (model unknown; runtime does not disclose the label), base 84fad0899ff6e6dc779827766f329ff6b5f4102f.

## Requirement and decision

Mohan asked for blitz, rapid and classical practice linked to championship lessons. Previously **Play 15+10** opened the exact checkpoint in the existing New Game setup. Keep that default, source identity, board geometry and return-to-lesson behavior. Add one shared, compact format selector after the existing actions without a new navigation item, new clock algorithm or duplicate board.

| Practice format | Existing preset | Objective |
|---|---|---|
| Blitz 3+2 | 180 seconds + 2 per move | Recognize tactical threats and choose safe moves quickly |
| Rapid 15+10 | 900 seconds + 10 per move | Compare candidate moves and plans |
| Rapid 30+0 | 1,800 seconds, no increment | Calculate deeper variations and budget time |

The choice updates the existing single Play action, not the historical lesson timer. The handoff uses the original checkpoint FEN, original side, prior FEN and exact prior moves, even after the game move is shown. Play setup remains the place to change opponent settings or choose a different supported clock. Practising an alternate line does not falsely mark the historical exercise solved.

## Compatibility and follow-up

Only already supported clock tuples are used. No new IndexedDB schema, saved-game metadata, engine options, backup format or corpus changes. Existing preferences and solves remain untouched. The validated new device-local selection defaults to 15+10 on a fresh profile and survives Back to lesson or reload; it is not a gameplay or portable backup setting. An invalid value falls back to 15+10. Older versions already validate these existing clock tuples. PGN stores 180+2, 900+10 or 1800.

Classical-style 60+30 requires a separate compatibility step: the Play validator currently rejects clock tuples not found in playTimeControls. Future deployment must preserve all existing tuples, demonstrate old backup restore, new session save/resume/export/backup and rollback compatibility before exposing a new preset. Keep validator support if reverting only the UI; don't silently downgrade a saved clock. Rapid 30+0 is deliberately not labeled classical. These are practice formats, not tournament eligibility, calibrated ratings or proof of training improvement.

Tests: `championshipSparring.test.ts` verifies each checkpoint's original position/source/history/side for all three formats and existing session/PGN validation. Browser tests cover exact choice, original FEN after reveal, no solution leakage before reveal, clocks and actual divergent play, pause/resume and source-position Review. Preserve the existing 15+10 test, mobile before desktop. Match rendered layout against the verified prior championship screen. Physical Android acceptance remains distinct. During the first mobile test the selected clock reset after returning from Play setup (the lesson remounts). A validated local preference fixes that reproduced issue without changing the Play record or backup whitelist.

### Classical reader compatibility (phase 1, before selector)

The exact accepted serialization adds 3,600,000 ms + 30,000 ms, separately from the selectable menu. All nine legacy timed tuples, untimed records, existing field names and IndexedDB schema remain unchanged. Restore must reject unknown tuples rather than relabel or shorten a saved clock. The separate constant will be added to the existing selection list only after this compatible reader is deployed. Current and future backups use the same version; older installed shells still reject 60+30 records (including a backup containing one), so update those clients before importing them. Never roll back the reader after 60+30 sessions can exist; a UI rollback must remove the choice while retaining validation and playback support. No storage migration or automatic record conversion occurs.

Focused tests cover exact old/new backup parsing, unknown tuples, increment and deadline, PGN TimeControl 3600+30, checkpoint revision and time bounds. The browser fixture uses an isolated synthetic backup via the real Settings flow, asserts malformed clock rejection, merges with an existing 5-minute game, resumes the exact 60+30 clock, plays a move and engine reply, checks paused/reloaded values and PGN, and backs up both exact records again. It also checks 60:00 display in the existing board layout at the four mobile viewports. Physical Android acceptance and the new selectable classical category remain separate.
