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

## Follow-up: finish the windmill and teach the defender's answer

29 December 2026 · issue [#107](https://github.com/lifehacker1/chesslens/issues/107) · dot-tactics-followup / unknown (runtime model label unavailable) · base `2d019a2b76231e2d1ac597b4b4e9f1c6ac59364c`.

- **Windmill:** replace the old queen grab with the actual mate. After Rxg7+ Kh8 Rg5+, the only defences are Rf6, Qe5 and Qc3. Demonstrate the longer Qe5 Bxe5+ Rf6 Bxf6# line; against Qc3, Bxc3+ Rf6 Bxf6#; against Rf6, Bxf6# immediately. Taking with the rook after Qe5 allows Kg7, with no immediate mate. The incorrect material grab does not complete the lesson.
- **Overloaded defender:** after Rxe2 Rxd8+ Bf8, each side has a rook and five pawns; Black has an extra bishop, not an extra rook. The full-rook advantage occurs only if White chooses Rxf8+ Kxf8. Rxd1+ Qxd1 and Bxf2+ Kg2 are useful alternatives to calculate, not claims of a forced loss.
- **Tempting alternatives:** show verified legal responses in Opera, Boden, Anastasia, Réti and Smothered mate. Exact search confirms no forced mate within the remaining lesson horizon after those responses; a longer win is not automatically a blunder. Greek Gift remains a model attack, with Qxg5 a legal defence.
- **Implementation:** keep original challenge IDs, storage, board, menu, dock and timer. Match intermediate refutations against the exact FEN and attempted move. A known wrong line shows its actual reply and offers retry without marking solved. Existing completions stay historical. A mating exercise accepts an actual checkmate at the final step.

Evidence: the original and corrected combinations, every windmill defence, the stated escape horizons and final material balance are covered in the unit suite. A browser regression exercises the material grab, retry, forced mate, saved progress after reload and root-level refutation. This is a curated repertoire of replies, not exhaustive coverage of all legal alternatives or a new chess engine. LE09 remains partial for advanced curriculum expansion. Rollback: revert the scoped PR; no schema transformation.

[Matched mobile layout evidence](ui-design/audits/windmill-2026-12-29/README.md) records the 360/390/407 captures and full artifact comparison.
