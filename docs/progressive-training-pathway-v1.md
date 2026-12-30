# LE20 — Progressive training pathway (v1)

[Task #132](https://github.com/lifehacker1/chesslens/issues/132) · [Championship rehearsal](championship-rehearsal-v1.md) · [Master backlog](MASTER-TODO.md)

**Owner:** dot-training-pathway (implementation, integration and release verification; self-review only), model unknown (exact label unavailable). Base `2652843a468c464a759f155893e8f2cf5b5fe0d4`. The existing catalogue and assessment overview were separate destinations. This slice connects them, rather than inventing a new rating, coaching engine or level unlock.

| Curriculum stage | Goal | Existing training and separate evidence |
| --- | --- | --- |
| Club fundamentals | Recognise threats and respond safely | Practice and check-evasion before/after with seven-day transfer. |
| Advanced decisions | Pawn structures, piece activity and endings | Middlegames, Endgames and rook first-move pair. |
| Tournament play | Convert a win, defend a draw, manage time | Championship training and fixed-engine timed conversion/defence. |
| Master study | Real master decisions under time pressure | Grand Masters study plus Capablanca/Tal timed rehearsals; not an unseen mastery test. |

All stages are selectable. No grade, unlocking, Elo, personal rating or claim of causal improvement. Recommendation continues the highest-priority valid check (active, due/partial, then not started in curriculum order); a waiting seven-day follow-up does not block other work. Invalid history does not count as achievement; the existing assessment remains accessible for inspection. The snapshot reuses the assessment overview's validated model, counts and timings and shares its bounded reader (one scorecard ledger and four exact timed Play sessions). Loading the pathway does not start, finish or resolve a check. No added preference, offline pack, database schema, backup format, corpus, engine, theme, CSS or dock behavior. It reads on arrival/visibility or retry; leaving rejects stale asynchronous results. Existing routes retain their own back/Review/Play flows; back to Learn and open pathway again for fresh evidence. Limit: this is organized progression, not mastery certification; broader unseen positions, calibrated levels, transfer samples, player imitation and physical Android remain open (LE11, MP03, EN06, IF03).

**Acceptance:** initial recommendation Club check evasion; preserve existing active/due checks; no partial scores, no unavailable record certified, no automatic check start; retry a failed read without resolving an expired stored attempt. Check all four stages and real navigation/clocked attempt/reload; 360/390/407 portrait, 844×390 and 200% text, shared tokens and 44px controls. No changes to existing board routes. Rollback removes the new entry/screen and restores prior reader location; no data migration or persistent changes to undo. Record local and hosted runs separately.

[Matched mobile audit](ui-design/audits/training-pathway-2026-12-30/README.md) and [comparison](ui-design/audits/training-pathway-2026-12-30/comparison.jpg) cover the actual published baseline and final candidate. No new default theme or physical Android claims. The master links now share the existing Learn action-group gap instead of touching at narrow widths. Main JS size unchanged; lazy Learn adds 3,921 raw bytes.
