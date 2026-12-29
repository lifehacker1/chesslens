# LE09: Verified advanced-tactics corrections

29 December 2026 · issue [#105](https://github.com/lifehacker1/chesslens/issues/105) · dot-tactics / unknown (runtime model label unavailable) · base `bbc4ba62fbb61ab4bff8e763520bd862cb54e5ca`.

The reviewed source was `c4f79ee8bbf8472a2f803a8f2b2769e6e97fd4e1`; PR #104 did not change the tactics source. Audited all 12 existing combinations using chess.js 1.4.0 legal replay and exhaustive search to the stated mate horizon where applicable. Stockfish 19.0.1 Lite (single thread, 16 MB hash, depth 14, ≤2.5 s, root MultiPV 4) was a supplementary check, not a proof of equal human difficulty or optimality in non-mating positions.

| Challenge | Reproduced defect / decision |
| --- | --- |
| Quiet queen sacrifice | Old 1.Qh6 allowed ...Rd1# (mate in one for Black). Use the revised composed position without Black's d8 queen and d3 rook; Qh6, Qg4 and Qg3 all force mate in two against every legal reply. Qh4 ...Re8 demonstrates a legal escape from mate in two. |
| Zwischenzug | Old 1.Re8+? permits 1...Qf8! (bounded search +581 cp for Black). Keep the original position, teach the safer 1.Qxd6 Bxd6 (near equal at this search limit). If 1...Bxe1 instead, 2.Qxd8# is exact. Candidate replacement with a forced rook recapture was rejected since the immediate queen capture was stronger. |
| Stalemate | Both Qg7+ Kxg7 and Qh8+ Kxh8 force immediate stalemate; no unique solution claim. |
| Clearance | Qh6 forces mate in two against all defences, whereas Rxh7+ forces mate in three. Retain the model sacrifice and accept the faster alternative. |
| Smothered mate / Greek Gift / Windmill | Distinguish shortest mate from a longer mate, and model sacrifices/material wins from claims of unique best moves. Do not grade a model as the only winning attack. |

Every accepted root now owns its own legal reply and continuation. A known wrong move plays the verified defence on the existing board, with an explicit retry action; the attempt is not completed. Reveal still shows the model, without awarding a solve. Existing twelve IDs, progress key, board controls, timer presets and app dock remain unchanged. No schema migration; existing previously recorded completions remain as historical completions, not re-certified new solves.

Scope: this is the first correctness slice, not the complete LE09 curriculum. Other tempting wrong lines still need specific independently verified replies; the curated reply for an accepted root demonstrates one legal line, not a complete branching chess engine. Do not claim unique best moves from a bounded engine score. Physical Android touch, haptics and dock acceptance are separate.

Tests: [unit](../src/advancedTactics.test.ts), [browser](../e2e/skill-packs.spec.ts). Rollback: revert this PR; no persistent data format changes.

## Production artifact

The candidate built successfully with TypeScript and Vite. Compared its complete 8,742-file output with the verified PR #102 Pages artifact (the last live baseline at the time of work); all 8,700 master corpus files and all non-app static/engine files are byte-identical. Only the five old/new hashed app assets, index and service worker differ across both feature slices (#104 and LE09); the candidate retains #104's identical CSS asset `index-BmQHs7Qy.css`. Candidate fingerprint `c057a40451f8d431b17d62e86d91bf25d09674fcbad57fbc939fcb6c25c4cffc`. Public deployment remains separate.

## Mobile evidence

[Matched mobile screenshots and measured layout](ui-design/audits/advanced-tactics-2026-12-29/README.md). All five focused mobile tests passed, including the existing timer/filter/back/reload tests, actual refutation without completion, reveal without completion, retry, and three alternate solves verified after reload.
