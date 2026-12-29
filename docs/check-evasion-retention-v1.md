# MP03 — seven-day delayed check-evasion transfer pilot

Issue [#111](https://github.com/lifehacker1/chesslens/issues/111); owner dot-retention-check / model unknown (runtime label unavailable), base a7e2b23785433e80a3de95d4269c1a048986e315.

## Requirement and evidence

Keep the existing six first-decision positions, scores and coaching evidence. Add three different first moves after 168 hours from the actual completion of the second form. Compare separate scores out of three, total time, timeouts, and elapsed days. Practice during the interval is allowed; this is not a causal estimate, rating, or proof of durable skill. Human difficulty equivalence and physical Android behavior remain unverified.

| Source position | Recorded / accepted | Other legal replies, full engine CP from side to move |
|---|---|---|
| [5FTbnwhr ply 22](https://lichess.org/broadcast/tournament-of-peace-2025/round-5/2a190Sjn/5FTbnwhr) | gxf3 +56 | Qxf3 −806; Kh1 −760 |
| [ZONzz1JK ply 34](https://lichess.org/broadcast/german-bundesliga-202526/round-11/AlyVP7Tj/ZONzz1JK) | Qxf3 +25 | gxf3 −407; Kh1 −778; Kf1 −785 |
| [qGKa83L0 ply 43](https://lichess.org/broadcast/european-corporate-chess-championship-2025/round-5/GAFS9TaY/qGKa83L0) | Qxe7 +12 | Kh8 −818 |

The previously verified V6 corpus uses CC BY-SA 4.0. Source archive reserve-coverage-v6-supplement.json.gz SHA256 11801d5ca4017cf42171b132665896cdf51a2166d85a9a75656c9cdba0c0835b; version ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0. Scanned 461 supplemental games outside earlier editorial selections; excluded six original form events, 72 calibration events and Anand games. 22 candidates/21 events. Both colors considered. Three chosen positions have nine legal replies, 35 non-pawn/non-king pieces; original forms have 9/10 replies, 34/36 such pieces. All nine distinct under board symmetries and color swap; no claim of equivalent human difficulty or guaranteed unfamiliarity.

Pinned Stockfish 19.0.1 Full single-thread JS SHA 8071dee87312f74805a859de933e1a1ef465579ab1a51fbd597388cdce9d444d, WASM 991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3b3a740; fresh hash16, one thread, one million nodes per restricted move. Independent Lite 100k screening agrees on all three best replies. [Full evidence](../data/master-coaching/check-evasion-retention-full.jsonl), [Lite evidence](../data/master-coaching/check-evasion-retention-lite.jsonl), [selection and screening scripts](https://github.com/lifehacker1/chesslens/issues/111#issuecomment-8187733383). Evidence test verifies exact archived scores, FEN at ply, all legal replies, all 182 full PV plies and 200cp minimum separation in both screens.

## Storage and visible experience

Use the same Training scorecard / Check evasion screen, lesson frame, board, controls and first-move ledger. No new tab, theme, dock, hints, review navigation or undo on active assessment. New records use check-evasion-retention-v1:after-1/2/3 under the existing validated backup namespace. Original records remain unchanged. The transaction checks ordered, legal, 90-second attempts and the unlock boundary. Concurrent starts use the actual transaction read time: an earlier click can be queued behind a later one. A held-open test inverts that order, confirms both tabs resume the same record, and verifies a stale answer cannot overwrite the first. Pending attempts resume their absolute original deadline; the first answer is immutable. Invalid restored chronology is not delayed evidence and is never erased automatically. No answers or source links for the delayed form until all three are completed. A waiting state displays the actual local availability date. No automatic start, rating or personal reminder.

Rollback by reverting this scoped PR. Older validators accept these IDs and preserve their data; the old UI ignores them. No new IndexedDB schema or bulk corpus update. MP03 remains partial: larger independently matched samples, timed defense and real Android testing remain.
