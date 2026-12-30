# LE18 — exact opening coverage from the existing V6 corpus

30 December 2026 · owner `dot-opening-coverage`, model `unknown` (runtime label unavailable) · [issue #128](https://github.com/lifehacker1/chesslens/issues/128) · base `399ba06cc4431610b8b819f2e406181801c59b95`.

## Requirement and scope

Mohan requested deeper opening coverage, consistent Learn boards and lazy loading. LE06 listed twelve absent ECO entries. A search for B12 on the actual released mobile page returned no results. The verified 10,729-game corpus already contains all twelve codes. There is no need to fetch another archive, buy data, or change the collection. Add one recorded model per exact source-tagged code, four legal teaching checkpoints per model and plans for both colours. Preserve the original 26 lesson IDs, order, move lines, model scores and resume behaviour; append 12 stable IDs. Reuse the existing catalogue, board controls, Study, Model, Drill, exact Review ply and Play handoff. No CSS, dock, theme, engine, schema, personal game or corpus changes.

The drill teaches the recorded line, not the sole best move. The outcome of a game does not prove an opening's strength. The source ECO is preserved rather than reclassifying by a similar opening; D53 is the recorded Bg5/Be7 QGD, not the old D63 Orthodox model relabelled. Plans are original instructional descriptions, not copied annotations or engine verdicts. The two Fritz and King's Gambit Declined games include an IM; they are authentic tournament models, not claimed GM-vs-GM games.

## Game evidence

Each exact PGN, source URL, date, name, ECO, result, original compressed archive/shard and SHA-256 is recorded in [openingCoverageScores.json](../src/openingCoverageScores.json). The fixture matches both the source archive in Git and the deployed V6 score in corpus `ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0`. All scores are from already distributed Lichess broadcasts, CC BY-SA 4.0; game/attribution/license links appear in Model and in the Plans disclosure. Study notes are separate and original.

| ECO | Recorded branch | Model | Legal recorded plies | Checkpoint SAN |
|---|---|---|---:|---|
| C57 | Two Knights Fritz | Shirov–Rodi | 89 | Ng5, d5, Nd4, c3 |
| C25 | Vienna Max Lange | Praggnanandhaa–Mishra | 103 | Nc6, a3, d3, Nf3 |
| C30 | King's Gambit Declined Classical | Orozbaev–Pranav | 105 | f4, Bc5, d6, c3 |
| B70 | Dragon Fianchetto | Liang–Shankland | 78 | g6, g3, Bg7, Nc6 |
| C02 | French Advance Euwe | Sindarov–Aronian | 130 | e5, c5, c3, Bd7 |
| B12 | Caro-Kann Advance Short | Caruana–Keymer | 143 | e5, Bf5, e6, c5 |
| D53 | QGD Bg5/Be7 | Praggnanandhaa–Caruana | 96 | Nf6, Bg5, Be7, exd5 |
| D58 | QGD Tartakower | Narayanan–Vitiugov | 62 | h6, b6, exd5, Bb7 |
| E20 | Nimzo-Indian Kmoch | Gukesh–Giri | 72 | Bb4, f3, c5, Bxc3+ |
| D85 | Grünfeld Exchange | Carlsen–Firouzja | 98 | d5, e4, bxc3, c5 |
| E15 | Queen's Indian Nimzowitsch | Abdusattorov–Erdogmus | 46 | b6, Ba6, Nbd2, d5 |
| A57 | Benko Accepted Modern | Schoppen–Alexakis | 177 | b5, cxb5, a6, Qa5+ |

The published games were selected by source ECO, exact byte match, legal full recorded replay and illustrative branch. They are not a certified "best games" list, nor are these twelve scores a training or holdout set for a player-style model.

## Performance guardrail

The first candidate exposed an existing eager dependency: main imported the full opening catalogue just to validate a returned position-practice ID. Adding twelve scores there raised the initial JS by about 38 KB raw, before any Learn entry. Replace that dependency with [the ID-only registry](../src/openingIds.ts); unit parity checks enforce exact ID order and membership and reject unknown IDs. Full score parsing remains in lazy Learn; the installed service-worker shell still caches executable code for first-time offline Learn. No bulk archive reads at startup or personal IndexedDB edits. The existing Learn route still parses all 38 small curated games when loaded; splitting each Learn section remains an LE13 follow-up.

## Acceptance

- Exact source archive SHA, recorded score SHA, source headers, replay FENs, expected SAN and stable original IDs validated by unit tests.
- Mobile-first: all twelve ECO queries select a unique row; repertoire filtering; B12 study, model and Black drill, license link, exact ply-10 Review and Play return. Offline installed shell opens the new B12 model as well as the original Italian Game. Existing opening deviation, saved game and focus/rotation checks retained.
- Compare actual release and candidate at 360×640, 390×844, 407×904 and 844×390. Preserve unchanged board geometry, controls and dock.
- Verify exact production artifact and corpus integrity after tests. Physical Android is a separate gate; no actual device performance or Elo improvement claims.

Rollback: revert this scoped change; original 26 IDs and scores remain unchanged. A saved practice session from a new lesson still holds its exact position, and older versions fall back to Master Openings if its new ID is unavailable.

[Mobile capture and layout evidence](ui-design/audits/opening-coverage-2026-12-30/README.md).

## Local verified result

Production TypeScript/Vite build passed. 447 unit tests in 89 files passed (122.71s; the negative four-of-five corpus fixture emits its expected error). Ten focused mobile browser tests passed first (2.1m), then identical ten desktop tests (2.1m) against the same production artifact, including all 12 ECOs, a real B12 Stockfish handoff/return, installed offline model, and existing recovery/layout flows. The initial seven mobile checks before the lazy-ID improvement also passed; final results refer to the improved candidate only. Register 96 tasks / 460 references, eight skills, three workflow helper tests passed. Self-review only; protected CI and deployment are separate.

The exact initial JS entry decreased from 520,545 to 495,889 bytes (gzip 171,717 to 162,006 with the same Python compressor). Lazy Learn increased from 1,353,789 to 1,418,210 bytes (gzip 211,918 to 232,729); B12 source data is present only in the lazy Learn bundle. This measures bundle bytes, not startup time on Android. Build before and after tests: 8,743 paths, SHA-256 manifest fingerprint `6319b1e5843505b8cbf48ae5807eb1922c94a4c6d3a6494e46b85a1d9c1cb14e`. Compared with the previous deployed fingerprint `cf8fa287c0be96a73049512d8dca06e330deee3cbe5319026afd4c0e7d60909f`, only five JS filename pairs, index.html and sw.js differ. All 8,713 data files (including the 8,700 immutable corpus files), CSS, engine and static assets retain their checksums.

Parallel PR #80 is GA12 documentation-only and remains owned by its author; both aggregate status documents will need reconciliation on that branch when it updates to main. This slice does not adopt or modify its work.
