# Learn, Review and the master game catalogue

This audit covers the local changes on main. The release checklist lives in [Next to-do](next-todo.md#local-verification).

## What changed

| Reproduction | Finding | Behaviour after this pass |
| --- | --- | --- |
| Learn → Championship training → Opening | Only an untimed decision was available. An unlisted legal move could be rejected without analysis. | Choose 90 seconds or 3 minutes to hide the answer, hints and replay controls. In untimed study, use **Check my move** for an unlisted move. |
| Solve a scheduled puzzle and revisit Practice | The stored streak was missing from the list. | The puzzle and its list entry show the streak. Advanced tactics also reports storage failures. |
| Review a sound move that leaves a piece attacked | A legal capture that the engine skipped could be counted as a declined sacrifice without evidence of a refutation. | A declined offer now needs concrete tactical evidence. The negative example is covered in `src/review.test.ts`. |
| Import a broadcast using a Windows drive path or a multi-frame export | An input could be unpinned, the drive letter split the checksum argument, and reading a large archive in one operation risked incomplete imports or high memory use. | The importer checks every hash, separates the digest at the last colon, streams records and checks frame boundaries. |

### Decision rules

The first legal move ends the decision clock. An expired or cancelled attempt earns no solve. The deadline follows wall time while mounted. An unfinished attempt is discarded on lesson replacement or reload. Completed progress uses the existing training storage keys.

The historical move earns a solve directly. In blind mode all other legal moves go to Stockfish Lite. In untimed mode suggested alternatives are checked automatically. The check uses one worker, depth 12, up to 2 seconds per position and three candidate lines. It compares the mover's expected result before and after the move using Review's comparison rules. Loss of at most 0.02 expected points earns a solve. A short search can miss a defence. Leaving the view cancels a pending search.

### Review v4

For a near-best non-pawn move, check the saved continuation for a sacrifice worth at least two pawns after material recovery. This includes a capture on another square and a delayed recapture after an intervening check. Exclude positions where all comparable alternatives score above 0.88. For a declined offer, require a comparable reply search and either mate in one after acceptance or an equal-depth capture line that improves the sacrificing side's expected result by at least 0.15 while still costing two pawns. Missing evidence can leave genuine sacrifices unlabelled. The four historical benchmarks remain open.

### Portrait evidence

Edge mobile emulation, same training entry point and default appearance. These are browser captures. Physical Android checks remain open.

| Viewport | Before | After | Blind decision |
| --- | --- | --- | --- |
| 360 × 640 | [Study](audits/championship-decisions/old360training.jpg) | [Study](audits/championship-decisions/new360training.jpg) | [Clock](audits/championship-decisions/new360clock.jpg) |
| 407 × 904 | [Study](audits/championship-decisions/old407training.jpg) | [Study](audits/championship-decisions/new407training.jpg) | [Clock](audits/championship-decisions/new407clock.jpg) |

## Offline catalogue workflow

Use Node 24 and a staging checkout. The builder writes to `public/data/masters` and does not remove old unused event files. Review the source terms and obtain approved digest values independently before importing. Supply one pin for the FIDE standard list and one for each Lichess broadcast export. Use the same path spelling in each argument and its pin. Example PowerShell invocation with placeholders for the approved hashes:

```powershell
npm run corpus:build -- "C:\data\ratings.txt" 2026-01 "C:\data\games.pgn.zst" `
  "--sha256=C:\data\ratings.txt:<ratings-sha256>" `
  "--sha256=C:\data\games.pgn.zst:<broadcast-sha256>" --max-games=5000
npm run corpus:verify
```

Plain PGN, single-frame Zstandard and framed pzstd are supported. The pipeline validates standard games, strips annotations, deduplicates by normalized moves, and limits event files to 150 KiB each. Matching candidate games still occupy memory while profiles are selected. Inspect the generated index, individual source links, event packs and CC BY-SA notice together before publishing. Measure peak memory on a real large archive first.

## Verification

- Production build and 191 unit tests passed. Import tests use an isolated fixture and cover invalid pins, split UTF-8, truncated frames and shard byte limits.
- Local Edge browser checks covered all 312 cases. The UI suite passed 223 with three mobile-only cases skipped on desktop. The remaining 86 passed against the same production build. The strengthened cancellation check passed again on both projects.
- `npm run corpus:verify` passed for 20 profiles and 100 games in 11 event files. No bulk download or replacement of the catalogue took place in this audit.
