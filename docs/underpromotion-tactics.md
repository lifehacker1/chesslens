# LE17 — promotion choices, not automatic queens

Task [#126](https://github.com/lifehacker1/chesslens/issues/126), baseline `9d08c30af3436dea020859ca724ac363e9e92d13`; implementation owner dot-underpromotion, model unknown (exact model not reported). LE09 remains partial.

## Requirements

Add two constructed tactical exercises to Practice → Advanced tactics → GM Motifs, retaining the twelve existing IDs, order, filter and original progress key byte-for-byte. Store new solves separately to keep the older build compatible. Use the existing StudyBoard promotion picker and shared Learn board controls, not a separate board. A failed promotion must display the actual drawn position and a specific reason, not invent an opponent reply or award a solve. Retry and reveal must remain distinct from correctly playing the forced line; reveal grants no credit. These are exact tactical motifs, not historical scores or engine verdicts, and no rating or difficulty calibration is inferred.

| Position | Correct line | Other promotions |
| --- | --- | --- |
| White: `8/6P1/5K1k/5B2/6P1/8/8/8 w - - 0 1` | g8=N# is the unique mate in one: h6 is checked while h5/h7/g5/g6/g7 are sealed. | g8=Q, g8=R, g8=B all immediately stalemate. |
| Black: `8/8/8/8/8/5k2/5p1K/8 b - - 0 1` | f1=R Kh3 Rh1# is the unique forced mate in two; Kh3 is the only reply and Rh1 is the only mate. | f1=Q stalemates; f1=B and f1=N+ end by insufficient material. |

Constructed using legal king/flight-square geometry, not imported from third-party scores. Exhaustive chess.js enumeration of all 18 White and nine Black legal root moves verifies the stated mate horizons, including all legal king moves and four promotions. The terminal branches are accepted only if the actual post-move board matches the declared draw type. No fabricated reply, no network/tablebase requests during play, and no engine, DB, dock, theme or promotion-widget change. Existing reply-based refutations continue using actual legal replies. The user-facing badge says Correct, not an inferred engine grade.

## Acceptance

- Unit: all 14 entries replay legally; the two new roots are unique at their stated horizons; terminal refutations are actual game-ending draws; legacy refutations and stored IDs remain valid.
- Mobile before desktop: filter includes 8 motifs; titles do not leak answers; square promotion chooser presents all four pieces and Cancel; actual queen/bishop draw, restart, reveal without solve, Black-side correct reply, persisted correct solve after reload; actual full backup download and merge into a clean browser context with preferences enabled restores all three tested IDs.
- Existing design reference and unchanged dock retained; physical Android acceptance remains separate. No personal data or corpus/schema changes. Storage uses a separate bounded two-ID preference; backup import now correctly accepts the legacy tactic array (previous generic text validation rejected it) and validates the new array.
- Rollback: revert scoped PR, older builds retain the original twelve solves unchanged and ignore the separate new key. New-format exports containing the new key require this version or later; existing exports are unaffected. No database migration.

[Matched mobile evidence](ui-design/audits/underpromotion-2026-12-30/README.md).

Final local verification: production TypeScript/Vite build passed; reviewed corpus reused unchanged. All **434 unit tests in 88 files** passed. **8 mobile-first browser checks (1.5 min)**, then **8 desktop browser checks (1.3 min)** passed on the same artifact, including actual backup export/restore. Register 95 IDs/456 links, eight portable skills and five helper tests passed. The first focused run caught an outdated six-motif expectation; corrected to eight. Earlier full mobile run passed seven checks before adding the stronger backup round trip; the final eight include it. GitHub integration and deployment are separate gates.
