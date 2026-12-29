# MP03 — timed rook conversion v1

Scope: two original Lucena-family positions, five minutes each against the same bundled Stockfish 19 Lite engine (Master, depth 12, 2 seconds, 16 MiB hash, one PV, single CPU, no cache). White must checkmate; an opponent flag is not conversion. Draw, resignation, abandonment and own timeout are distinct. The two original positions were checked against the Lichess seven-piece tablebase; each is a win, DTZ 9 and 11 of 16 moves preserve WDL. DTZ is distance to a zeroing move, not mate or proof of equal human difficulty.

Use the existing Play board, clock, save/resume, and backup storage. The reserved versioned Play IDs are exact point reads, not a new database or schema. A revision conflict cannot overwrite another attempt. Records that do not match source/FEN/settings are not interpreted; a missing or reversed pair is not compared. Users control their saved games. No attempt is tamper-proof. The app does not claim fresh practice: the original lesson progress is not timestamped. Both forms are single small samples; no Elo, causal effect, or retained improvement is established.

The old first-move tracks retain their persisted preferences. Only the new conversion track choice is ephemeral. Play from a fresh scorecard or return from its source. No active-assessment restart or Review/export, while timed hint/undo restrictions remain. Ordinary Play is unchanged.

Acceptance: mobile 360/390/407 and short landscape, existing scorecard and Play regressions, exact saved-record roundtrip through backup/restore, legal mate versus flag outcomes. Physical Android acceptance remains separate.

Visual evidence: [matched mobile captures and geometry](ui-design/audits/conversion-scorecard-2026-12-29/README.md).
