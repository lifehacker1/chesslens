# LE19 Mobile-first rehearsal audit

Actual Pages baseline `e00b765a5cdb72687a9cb66ffdbecfa7bb927803` (run 52665815260, artifact 18206637481, verified SHA256) and candidate production build. Clean touch-enabled Chromium contexts (DPR 1), same default appearance, board and pieces, public Capablanca game. No account data or mock-up.

[390×844 matched study and new-mode captures](comparison.jpg). The original active board/FEN and controls remain identical. In the new mode the timer precedes the board, no answer controls appear, and the result opens with compact comparison above the board and explanation/repeat controls below it. The new mode uses shared controls; dock CSS and functionality remain unchanged.

| CSS viewport | Study before/after (square px) | Active rehearsal (px) | Result board (px) | Document width |
|---|---:|---:|---:|---:|
| 360×640 | 218 | 218 | 218 | 360 |
| 390×844 | 344 | 344 | 344 | 390 |
| 407×904 | 361 | 361 | 361 | 407 |
| 844×390 | 440 | 440 | 440 | 844 |

Each board stays square; the short portrait size already has a smaller board in the existing layout. Completed results include the shared Max board option. The timer deliberately stays visible in active decisions (same existing blind board functionality); scrolling is allowed. These captures do not certify physical Android touch, haptic feedback, dock behaviour or rotation lifecycle.

Artifact comparison: 8,743 paths total in both builds. All 8,713 data paths, engines, static assets and CSS unchanged; exactly five JS asset replacements plus index and service worker differ. The lightweight exact FEN registry and validation grow the raw entry bundle from 495,889 to 500,496 bytes (+0.93%; same-compressor gzip 162,006→163,680). Lazy Learn JS grows from 1,418,210 to 1,424,800 bytes; no source PGN archive is newly loaded at startup. This is build size, not an Android timing measurement.

Final local candidate: TypeScript/production build passed; 454 unit tests in 90 files, then **14 mobile and 14 desktop** checks (all passed; no added skips). Unit tests replay all ten checkpoint fixtures in both source packs; in the browser Capablanca is completed including a legal different move, background/reload timeout, 200% text and exact Review ply 13 after backup/restore with preferences off. Tal's active run exercises quota failure, retry without changing the move/time, and backward clock recovery. The original twelve championship tests and real Stockfish play/review handoff remain intact. The first exploratory mobile run caught a missing test await; the final regression includes the corrected assertion and compact result layout. Self-review only, hosted protection and Pages verification still required.

Candidate production fingerprint: `db5b7381b28fa4f57bf985392e9afe768e0be55b11f081641a5cdd5373787d86` (sorted path/size/SHA256).
