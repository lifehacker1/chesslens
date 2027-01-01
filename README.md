# ChessLens
https://lifehacker1.github.io/chesslens/
A mobile-first React + TypeScript chess review PWA. Paste or import a PGN, replay the game, explore legal moves, and analyse privately with Stockfish WebAssembly in a Web Worker. No account, backend, API key, or game uploads.

[Project health](docs/PROJECT-STATUS.md) · [Master backlog](docs/MASTER-TODO.md) · [Roadmap](docs/ROADMAP.md) · [Release history](docs/CHANGELOG.md)

[Shared skills](SKILLS.md) · [Contributing and parallel development](CONTRIBUTING.md) · [Architecture and performance plan](docs/architecture/scaling.md)

## Run

Requires Node.js 22.12+ (tested with Node 24) and npm.

```sh
npm ci
npm run dev
```

`npm ci` prepares the pinned single-thread Stockfish 19 lite engine and its GPLv3 distribution files. If lifecycle scripts are disabled, run `npm run prepare:engine` manually. The lite engine is smaller and weaker than full Stockfish; it requires WebAssembly but no SharedArrayBuffer or cross-origin isolation headers.

## Build and verify

```sh
npm test
npm run build
npm run preview
npm run test:e2e
```

See [npm commands reference](docs/npm-commands.md) for the complete list of `package.json` scripts, flags, and Playwright test environment variables.

Browser tests use installed Microsoft Edge through Playwright. Change `channel: 'msedge'` in playwright.config.ts to your installed Chromium browser or install Playwright Chromium and remove the channel setting. The browser suite builds and serves the production app, checks phone layouts first (360 × 640, 390 × 844, 407 × 904 and landscape), then desktop in CI, plus real WASM analysis, navigation, variations, validation, cancellation, file imports, FEN starts and offline analysis. Screenshots are written to ignored test-results/. `node scripts/generate-icons.mjs` regenerates the PNG PWA icons from the SVG using Edge.

## Features and controls

- Direct Chess.com player import via the official public Published-Data API with zero server proxy or tracking. Browse archives by month, filter by speed (Bullet, Blitz, Rapid, Daily) and outcome (Wins, Losses, Draws), search opponents/ECO, review games with 1-click, and download full month PGN archives.
- PGN paste and .pgn/.txt file import, including SetUp/FEN games, castling and promotion in imported games. Invalid input preserves the current game.
- Interactive board with last-move highlights, legal move indicators, board flip and click-to-explore variations. Exploration supports queen, rook, bishop and knight promotion; return to game resets the variation. Engine-recommended continuations have their own analysis.
- First/previous/next/last controls, move-list navigation and Left/Right/Home/End keyboard navigation.
- Configurable depth/time analysis with single, balanced or maximum worker modes, white-perspective centipawn/mate evaluation, evaluation bar, next best move, nine move classifications, per-side summary and estimated accuracy. Stop/restart and PGN import terminate the worker; stale results cannot overwrite a new game.
- Dark original ChessLens identity, responsive layout, manifest, install icons, install prompt on supported browsers, and a service worker for offline shell/engine use after the initial online load and analysis.

## Review methodology

Position scores are normalized to White's perspective. ChessLens estimates expected points using a transparent fixed-strength curve: `P(White) = 1 / (1 + exp(-centipawns / 250))`. Mate scores map to 1 or 0. Scores are inverted for Black; a move's expected-point loss is the non-negative decrease from the mover's perspective. Engine-best moves are assigned zero loss to avoid penalizing search noise.

The standard cutoffs follow the public [Chess.com classification guide](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc): Excellent ≤0.02, Good ≤0.05, Inaccuracy ≤0.10, Mistake ≤0.20, otherwise Blunder. Best matches the engine's top recommendation. **The curve is a local ChessLens estimate, not Chess.com's proprietary rating-trained model.** Scores and special labels may differ.

[New Game and Learn guide](docs/ui-design/play-review-learn.md) covers clock recovery, optional opponent Elo, the championship games and portrait screenshots.

The v4 special labels use these rules.

- **Great:** the engine's best move preserves at least an equal expected outcome, while every other returned candidate is below 0.45 and trails by at least 0.15 expected points.
- **Brilliant** requires a sound near-best move and evidence of a net sacrifice worth at least two pawns. The continuation can capture a piece on another square. For declined offers, ChessLens looks for a forced mate in one after acceptance or a substantially worse capture line at matching depth. See [the v4 checks and limitations](docs/ui-design/next-wave-review.md).
- **Miss** marks an opponent-created chance to win that returns to roughly equal play, or a newly available defensive save that slips away. A direct reversal from winning to losing remains a Blunder. See [scoring thresholds and examples](docs/ui-design/play-review-learn.md#review-scoring).

Per-move accuracy is `100 * exp(-6 * expected-point loss)`; game accuracy is its mean across analysed moves. Both are ChessLens estimates. Partial results remain marked as partial, and unanalysed moves receive no invented classification or board badge. Independent depth/time-limited searches can be noisy. Longer games use more battery; analysis starts automatically for newly loaded reviews, and remembered-user latest-game sync runs when analysis resources are available. Both reuse compatible saved results. No opening book or cloud engine is used.

## Hosting and PWA

Publish the whole `dist/` directory to an HTTPS static host. The app uses relative asset URLs and supports a directory such as `/chesslens/` with a trailing slash. Serve `.wasm` as `application/wasm`; the bundled engine uses streaming WebAssembly compilation. HTTPS (or localhost) is required for service workers and installation. No special isolation headers are needed. Install support varies by browser; Android Chromium offers installation, while iOS uses Add to Home Screen.

### Deploying to GitHub Pages

ChessLens is pre-configured for GitHub Pages:

- `vite.config.ts` uses `base: "./"` so all assets and engine binaries resolve under any repository subpath (e.g. `https://<user>.github.io/chesslens/`).
- `public/.nojekyll` bypasses Jekyll static filtering so WASM and asset chunks are served directly.
- An automated GitHub Actions workflow is included at `.github/workflows/deploy.yml`.

To deploy via GitHub Actions:

1. Push your commits to GitHub on the `main` branch.
2. Go to repository **Settings** → **Pages**.
3. Under **Build and deployment** > **Source**, choose **GitHub Actions**.
4. GitHub Actions will automatically test, build, and deploy the site upon every push to `main`.

The service worker caches the production app shell and assets. For reliable offline analysis, select an engine in Settings, choose **Download engine**, and wait for **Saved on this device** before disconnecting. Imported games, completed evaluations and the current Review position are stored separately in the browser's local review database; a reload can restore them without an engine run. You can analyse a different PGN offline with the downloaded engine and reopen the original saved review with its stored scores. Clearing browser/site storage or storage eviction can remove both the app/engine caches and saved data, so keep a backup of important games. Removing an engine download alone does not delete saved reviews. Update the service-worker cache version when changing the caching strategy. Keep older hashed assets available during deployments to support existing offline clients.

## Structure and licensing

`src/game.ts` handles PGN parsing and review estimates; `src/engine.ts` owns the worker/UCI lifecycle; `src/main.tsx` contains the review UI; `public/sw.js` provides offline caching. `scripts/prepare-engine.mjs` assembles the engine distribution from pinned dependencies and checked-in corresponding source.

App code: MIT. Stockfish: GPLv3, with license, notices, corresponding source, embedded network and build instructions supplied with every build. **Deploy the complete engine directory, including source and license files.** See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for distribution requirements. The in-app footer exposes the license and source download.

## Review workspace and engine options

Choose **Review tools → Autoplay speed** for 0.5×, 1×, 1.5×, 2× or 3× playback. The speed applies to the game and engine variations. Leaving Review or hiding the page pauses playback. Pressing Play at the end restarts the current line.

The board and replay controls stay pinned while the move list scrolls normally. Use Previous/Next, autoplay, the keyboard, or select a move directly to change the board position. Scrolling does not select moves. Every analysed move displays its individual accuracy estimate; position details show review loss. Accuracy is an estimate, not a rating.

In Settings, open **Engine & analysis options** for Quick (depth 8, 0.5 seconds per position), Balanced (depth 12, 2 seconds), or Deep (depth 18, 5 seconds). Search stops at either limit. Configure 1–3 candidate lines and 16–64 MB of engine hash. Changing options cancels the current analysis and clears old results. Returning to Review starts analysis with the new settings. A bounded, session-only cache of 400 positions reuses exact matching engine/settings/FEN results, including when restarting a stopped game. The worker stays alive throughout a game and is terminated on stop, import or unmount.

The **Better move icon** in the replay toolbar compares your move with engine choices from the position _before_ you played it. Up to three lines show their score, depth and playable continuations. Click a continuation move to preview that position on the board; **Return to game** restores the game. Scores are from White's perspective, and a candidate may match your move. Time-limited or interrupted MultiPV searches may return fewer lines. Engines without MultiPV support return one line.

**Add another engine** registers an already hosted same-origin `.js` UCI Web Worker. Deploy the worker and its dependencies under this site's engine directory, then enter a name and relative worker path. It must accept string UCI commands (`uci`, `isready`, `position fen`, `go depth … movetime …`) and post string responses (`info … score … pv …`, `bestmove …`). Only advertised Hash/MultiPV/analysis-mode options are sent. Registrations are saved in this browser; no engine binary is uploaded by registration. Custom engine distributors must ship that engine's required notices and corresponding source, and must check browser isolation/threading requirements. ChessLens bundles Stockfish Lite and two Lozza evaluation builds; additional registrations remain optional.

Moves that match the selected engine’s top recommendation are assigned zero review loss and 100% move accuracy; other moves use the expected-point-loss estimate. Both individual and game-summary accuracy apply this rule to avoid penalizing engine-best moves for noise between independent searches.

## Mobile app navigation and touch feedback

On screens up to 800px wide, the bottom app bar separates Review (board and move review), Games (PGN or Chess.com import), Insights (accuracy summary and advantage timeline), and Settings (engine controls, touch preferences and licenses). Switching tabs keeps the selected game and move in memory; it does not restart analysis. Importing a game returns to Review with a confirmation. Desktop uses the same four destinations in its top navigation.

Previous/Next, autoplay/pause, navigation tools, and direct move selection use the saved haptic preference. Haptics are optional and off by default, and require browser/device vibration support. Autoplay does not vibrate on every automatic step. Reduced animations and sound preferences remain in Settings.

For browser testing, `CHESSLENS_TEST_BROWSER=chrome` selects an installed Chrome instead of the default Edge. CI uses Playwright Chromium. `CHESSLENS_TEST_PORT` changes the preview port; `CHESSLENS_TEST_SKIP_SERVER=1` runs against an already managed preview at that port.

## Captured pieces and material lead

Each player row shows the opponent pieces captured in the recorded game up to the displayed move. A single mint `+N` badge appears for the player ahead in remaining board material; neither player gets a badge when level. Values are pawn 1, knight/bishop 3, rook 5, queen 9, with kings excluded. This counter is independent of engine evaluation and game accuracy. It updates on replay, flip, manual variations and engine continuation previews. Promotions use the promoted piece's current value; capturing a promoted queen records a queen. For FEN starts, only recorded captures are shown, while the material badge still reflects the actual board.

## Larger boards, themes and move badges

On portrait phones, the board now uses the full available screen width; short landscape screens are height-limited so replay controls remain reachable. **Expand board** in the replay tools menu opens a focus view that uses the viewport and hides the surrounding app. Exit through the visible button or Escape.

**Board & review appearance** in Settings provides Classic Green, ChessLens Jade, Walnut, Slate Blue, Midnight and High Contrast palettes. The piece artwork is original inline SVG, so it remains sharp at any board size and needs no external assets. Theme and badge preferences stay in this browser.

After analysis, the selected move's destination square shows its classification symbol and individual accuracy. The badge follows replay and board flipping; it is hidden in unanalysed variations. It can be disabled in Settings.

## Original ChessLens pieces

Settings offers Sculpted (ivory/ebony shading) and Flat (high contrast) finishes of an entirely original six-piece vector set. Both use scalable SVG masters rather than raster images: they stay sharp on high-density displays without downloading large 4K files. The finish is saved with board preferences.

Export the 24 SVG assets with `npm run export:pieces`. For transparent 512×512 and 4096×4096 PNG exports plus design previews, run `npm run export:pieces -- dist/pieces --png` (requires a supported Playwright browser; `CHESSLENS_TEST_BROWSER=chrome` selects Chrome). Generated artwork is covered by the repository MIT license; Stockfish remains under its separate GPLv3 terms.

## Review interactions

Engine configuration lives in Settings. The vertical dial beside the move list supports direct seeking, up/down keys, dragging and wheel ticks. Synthesized move sounds and optional haptics are configured under Touch & comfort.

Adjacent replay moves glide for 420 ms, including the rook during castling and backward replay. Origin squares have an amber outline; destinations have a mint outline and inset marker. Nonadjacent jumps update directly, and reduced-motion preferences disable the glide.

## Extended engine options

Settings includes Battery saver (depth 6 / 0.25 s), Quick, Balanced, Deep and Thorough (depth 22 / 15 s) presets. Custom search limits allow depths 4–24 and 0.25–30 seconds per position, with 1–5 candidate lines and 16–128 MB of hash memory. The budget card shows the loaded game's maximum search-time budget before startup overhead; depth limits and cached results may finish earlier. Each bundled worker is single-threaded; CPU usage mode can run multiple independent positions concurrently.

Disable **Reuse analysed positions** to force fresh searches, use **Clear analysis cache** to empty the session cache without deleting the displayed review, or reset to defaults. Registered custom workers can be removed; removing the active one switches back to bundled Stockfish Lite.

## Bundled engine choices

Settings → Engine now offers three ready-to-use workers: Stockfish 19 Lite (default), Lozza 12.1 Neural (embedded neural evaluation) and Lozza 12.1 Classical (hand-coded evaluation). The Lozza entries are two builds of one independent engine family, not Stockfish presets. All run locally; Lozza workers are cached with the PWA for offline use. Switching engines clears the current review so scores from different engines are not mixed. Engine scores, classifications and accuracy are estimates that may differ between engines.

Pinned original Lozza workers and their MIT license are under `vendor/lozza-12.1/`; preparation verifies their SHA-256 manifest and copies them into the production engine directory. See THIRD_PARTY_NOTICES.md for attribution and upstream release. No remotely hosted workers or external network files are required.

## Unified Review workspace

Review opens with automatic analysis of the demo, and every imported game starts analysis automatically. Stop is beside the progress indicator; retry or reanalyse through the replay tools menu. Switching destinations preserves the current job and never starts duplicate analysis.

One toolbar contains Previous, Play/Pause, Next, Better move and tools. Classification and individual accuracy appear on the selected board square. Position details are hidden by default; the tools menu opens a dismissible dialog with evaluation, depth and explanation. Better move opens playable alternatives without resizing the board, with one Return to game action.

On mobile, the board and toolbar remain stable above one naturally scrolling move list. The dial and gesture-based position changes have been removed. Critical moves use one filter; short screens leave room for the controls.

Insights contains game summary, player accuracy and evaluation history. Games contains imports; Settings contains engine, appearance and touch options. Player rows retain names, captures and material advantage. Focus view keeps replay controls available.

## Simple replay controls

The list uses native scrolling. Explicit navigation selects a move and scrolls it into view, with reduced-motion preferences respected. Keyboard arrows and First/Last position tools remain available.

Analysis progress sits on the board’s lower edge while running and disappears when finished. Completion remains available to screen readers. Move grades stay on board badges; position details are in the tools menu. Replay buttons share SVG styling, with branching arrows for comparing alternatives. Soft synthesized move clicks are on for new preferences; saved mute settings are respected, and Settings → Touch & comfort controls sound.

Source and destination highlights follow recorded moves, manual variations and every selected engine continuation, including board flips.

## Saved fetched games

Chess.com profiles, archive indexes and monthly PGNs are cached in versioned localStorage on this device. The last successfully viewed account and month restore after reload. Fresh responses are reused for 15 minutes; older cached data is used when a normal fetch fails. The saved timestamp is displayed so offline or older results are identifiable.

Use **Refresh games** to update the account and latest month, **Refresh month** for the selected archive, or **Clear fetched games** to remove this app's fetched-game cache. Explicit refresh reports network errors while preserving the currently displayed games. Storage is bounded to about 3 MB; oldest cached entries are evicted when needed. Unavailable storage or oversized months do not prevent importing/reviewing games, but those results may not persist. This caches fetched PGNs, not engine evaluation results.

While analysis runs, a compact panel shows the engine name, completed positions, configured depth, candidate lines, memory, search time limit, and approximate time remaining. The estimate starts from the search budget and adapts to observed processing speed. It is not a guarantee. Details automatically hide on completion, cancellation, or error.

## Saved reviews and device storage

ChessLens restores the active imported game, replay position, board orientation,
alternative preview, selected tab, filters, and analysis after a reload. Imports
replace the active review only after PGN validation; unimported textarea edits do
not replace it. Previously running analysis resumes missing positions when Review
opens. Stopped analysis stays stopped. Search results are reused only with matching
engine identity and analysis options; autoplay never resumes automatically.

Use **Games → Save game** to keep a review in your device library. Saving the same
PGN updates its entry, and review progress updates saved entries automatically.
Saved games can be reopened, renamed, exported as PGN, or deleted. PGN export
contains the game, not ChessLens analysis or device preferences.

Board, touch, and engine settings use localStorage. Games and evaluation records
use the versioned `chesslens-reviews` IndexedDB database. A small synchronous
localStorage checkpoint protects the latest navigation state during reload, with
analysis saved separately in IndexedDB. The previous imported review is retained
as a recovery record. Fetched Chess.com caches are separate: **Clear fetched games**
does not remove the active review or saved library. **Reset settings** keeps games.

Storage is per browser and device, without account synchronization. Private
browsing, clearing site data, or browser storage eviction can remove it. Export
important games as backups. Storage errors are displayed instead of silently
claiming progress was saved. If two tabs are used, the most recently changed review
becomes the next session; older checkpoints cannot overwrite newer timestamps.

## Persistence audit

| State                                                            | Current behavior / recommendation                                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Engine, search limits, memory, candidate lines, cache preference | Saved immediately in localStorage; reload restores the configuration.                                        |
| Board theme, pieces, badges, sound, haptics, motion              | Saved immediately; Reset settings restores defaults without deleting games.                                  |
| Settings location and sections                                   | Scroll position and expanded sections restore on return and reload.                                          |
| Custom engine registration form                                  | Unfinished name/path are saved separately from registered engines; successful registration clears the draft. |
| Tactical arrows and Critical only filter                         | Saved as device review preferences and included in Reset settings.                                           |
| Current game, selected move, orientation, alternative preview    | Restored from the active review, independently of the import textarea.                                       |
| Analysis and saved-game library                                  | Stored in IndexedDB; compatible completed positions are reused.                                              |
| Chess.com account, month, fetched games, search and filters      | Existing cache and review restoration cover these.                                                           |
| Unimported PGN text                                              | Future improvement: a separate recoverable draft, never treated as the active game until valid import.       |
| Games list browsing position                                     | Future improvement: restore a visible game ID per account/month instead of a fragile pixel offset.           |
| Cross-device backup                                              | Settings provides versioned JSON backup/merge restore of games, analysis, practice and preferences. Engine files are excluded.  |
| Autoplay, open dialogs, selected piece, loading/error notices    | Intentionally transient; do not restart playback or reopen blocking dialogs on reload.                       |

Settings persistence is local to this browser. Unsupported/corrupt preference data
falls back to defaults; failed writes produce a visible warning. Browser storage
clearing or eviction still removes local data. Custom-engine drafts are not executed
or registered automatically.

## Downloadable engines

Settings → Engine offers **Stockfish 19 Full** alongside Lite and both Lozza builds.
Lite remains the default. Full uses the full neural network and a single-threaded
worker, requiring no cross-origin isolation headers. Its first download is about
99 MB (the unmodified pinned WASM is 99,169,054 bytes), plus worker overhead.

Select an engine and choose **Download engine**. The panel shows progress, saved
status, cancellation, removal, and the relative file URLs. These URLs refer to
browser-managed Cache Storage, not an operating-system Downloads-folder path.
The production PWA serves downloaded engines cache-first and keeps the engine
cache across app-shell updates. Full is never precached on app installation;
starting a Full review also downloads missing files before launching its worker.
Clearing an engine download does not delete saved reviews or settings. Browser
storage clearing/eviction can remove downloads; no cross-device transfer occurs.
Development mode does not register the service worker: use the production preview
or deployed PWA to verify offline worker reuse.

All bundled engines have known asset lists. Custom registrations save their
worker URL; additional local WASM/network dependencies are cached when requested
by the production worker, but arbitrary custom dependency graphs cannot be
inferred. Verify a custom engine offline after an online analysis.

The downloadable GPL source archive now includes both matching neural networks,
upstream source, notices and build instructions. `prepare:engine` copies both
unmodified Stockfish builds and records their SHA-256 checksums.

Completed and interrupted analyses are also saved automatically in a separate
recent-analysis cache. Reimporting the same sequence of positions with the same
engine version and search settings reuses these results—even if player labels or
PGN formatting differ. Complete matches do not launch an engine; partial matches
resume missing positions. **Analyse again** explicitly bypasses saved and in-memory
results. The automatic cache retains up to 20 recent game/configuration pairs, configurable in Settings;
**Save game** keeps its analysis in the library independently of this cache limit.

## Learning release (initial version)

Use **Learn** in the app navigation, or **Review tools → Learn from this position**.

- Move coach explains verified board facts and saved engine evaluations, lists critical moments, and compares legal variations from the same starting position.
- The opening explorer identifies 3,865 named opening entries, including named transpositions. Continuation counts are catalogue coverage, not player statistics.
- Practice saves positions from your games, hides the solution, offers optional hints, accepts comparable saved engine candidates, and can run a fresh engine check for an unlisted alternative. Assisted attempts are due again sooner.
- Endgames includes eight interactive concept exercises: opposition, passed pawns, rook placement, queen mate, rook mate, promotion with check, king support and rook cutoff.
- Insights includes a player-specific dashboard across saved games, with analysis coverage and explicitly heuristic phase/tactical indicators.

Progress is stored in IndexedDB on this browser and origin. Learning uses a separate `chesslens-learning` database; deleting saved reviews does not delete your practice collection. Delete practice cards individually. There is no cloud sync. Unknown future storage versions are preserved and shown as an error rather than overwritten.

See [learning release scope and acceptance criteria](docs/learning-release.md) and [architecture and testing](docs/learning-architecture.md).

## CPU usage and faster batch analysis

Settings → Engine & analysis options → **CPU usage**:

- **Single worker** (default): lower resource use.
- **Balanced**: up to half the browser-reported logical CPUs, capped at four workers and the memory budget.
- **Maximum**: uses the reported CPU count subject to the estimated memory budget and a 32-worker ceiling. The selector displays the effective maximum for your engine/device.

This analyses different positions concurrently using the existing single-thread engines; it does not make an individual search multi-threaded or guarantee 100% CPU use. Depth/time/candidate limits remain unchanged. Maximum uses more battery and memory, and Full Stockfish can permit fewer workers than Lite because each worker loads its own network. No special hosting headers or additional engine downloads are required beyond the selected engine's normal assets.

CPU mode persists across reloads and does not invalidate saved analyses. Cache hits are served before starting workers. Stop, changing jobs and errors terminate the worker pool. The progress panel shows the configured worker ceiling and an approximate parallel-search ETA.

Browser hardware hints are approximate: [CPU count](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/hardwareConcurrency), [memory](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory). The app does not measure free RAM or force OS/browser scheduling.

## Delivery tracking

See [delivery roadmap](docs/delivery-roadmap.md) for ordered work and acceptance criteria, and [reliability release](docs/reliability-release.md) for confirmed fixes and validation.

See [backup and sync release](docs/backup-sync-release.md) for full backup/restore and automatic latest-game sync controls, including limitations.

See [roadmap completion release](docs/roadmap-completion-release.md) for storage management, job controls, personal opening results, tactical practice sets, progress history and adaptive critical-position analysis.

## Review scoring v2

Insights now includes an evidence-based game performance profile: Opening, Tactics, Positional Play and Endgame move-quality scores, analysed sample counts, actual search depths and clickable move examples. Same-position, equal-depth engine alternatives are preferred for move comparisons. The former uncalibrated Elo estimate has been removed. Profiles are not rating-trained or equivalent to Chess.com Advanced Stats; calibrated ratings remain a separate stage. Player selection and the underlying analysis survive reload and JSON backups. See [review scoring v2](docs/review-scoring-v2.md) for definitions, limitations and the calibration roadmap.

## Play against the engine and keep your games

Choose the **New game** tab → **Play against Stockfish**, or **Review tools → Play from this position** to
start from the displayed board (including a variation). Choose White or Black;
Stockfish Lite plays the other side. Analysis hints are hidden during play.
Legal moves, castling, en passant, selectable promotion, checkmate and draws are
handled by the chess rules. A position start preserves its full FEN but starts a
new repetition history; moves before that starting position are not part of the
practice game.

Every completed move is autosaved to IndexedDB in this browser profile and site
origin. **New game → In progress → Resume game** restores the board and opponent
settings; an interrupted engine turn is searched again. **Undo turn** takes back
your last move and the engine reply (if present). **Restart from starting
position** resets this session's moves. **End game** marks it abandoned; finished
games remain under **New game → Finished games** and games with moves are also added
to the saved review library. **Back to review** preserves the original review and the current play workspace;
**All play games** returns to the play library. **Review this game** explicitly loads the played moves for
analysis. **Export PGN** includes FEN/SetUp headers for nonstandard starts.

Use **Settings → Backup and restore → Download full backup** to download a JSON
copy containing in-progress and finished play sessions alongside reviews,
analysis, learning history and preferences. To restore on another device, choose
the JSON file, download a recovery copy, then select **Merge backup into this
device**. Existing local play sessions with the same ID are kept; restore does
not overwrite them. Older backups without play sessions remain supported.
PGN preserves chess moves and starting position; full JSON also preserves resume
state, side, settings and source-review metadata.

There is no automatic cloud sync. Clearing site data or using a different browser
profile/origin will not retain access to these games; keep an external backup.
Save failures are shown explicitly and pause play, with retry and PGN export
available. Concurrent edits from another tab are rejected rather than overwriting
newer progress. Sessions use the versioned `chesslens-play` IndexedDB database.


## New game workspace and More navigation

Bottom navigation now offers Review, Games, New game, Learn and More. More opens
Insights, Settings and Learn. The same destinations are available on desktop.
Challenge is reserved for a future defined feature, so there is no empty tab.

New game owns setup, in-progress sessions and finished play history. Active play
is a page rather than a modal; navigation remains available. Returning to New game
keeps the current setup or board in memory. Leaving during an engine turn cancels
the search; returning resumes the pending turn. Saving or an unresolved save failure
keeps navigation on play until the save is resolved or the explicit discard action
is used. Unsaved moves can be exported as PGN. After reload, use Resume game in the
New game library. Opening the tab alone never creates a session.

Play from this position previews the displayed FEN, including variations, before
Start game. Back to review restores the source review. Restart and End game require
confirmation. Review this game explicitly imports the played game for analysis.
Existing saved review destinations and play-session backups remain compatible.


## App appearance and Focused play

Settings → App appearance offers Current and light and dark glass themes.
Obsidian Jade is the fallback for new profiles and invalid preferences, and the
default after resetting settings. Existing valid choices are kept. App appearance
is saved in this browser and included in JSON backups. Solid surfaces turns off
glass blur. Changing appearance does not change chess engines, saved games,
board palettes or piece preferences.

After starting a game, choose **Focused play** to keep the full board, turn
status and game actions on screen without app navigation. Use **Exit focused
play** or Escape to return to the regular layout without restarting the game.
Focused play hides visual coordinates while keeping accessible square names.
Regular Play keeps rank and file labels on the board edges. Adjacent moves
animate unless the app or operating system requests reduced motion.

See the [migration to-do and acceptance checks](docs/ui-design/migration-todo.md).

For UI work, follow the [migration checklist](docs/ui-design/migration-checklist.md).
The [New Game audit](docs/ui-design/audits/new-game-2026-12-06/README.md) includes
before/after captures, root causes and regression coverage. App appearance controls
follow the play workspace; active turn status and save recovery precede the board
on mobile. Review, Play and Learn share standard square colours (a1 dark, h1 light).

### Google Drive backup

ChessLens can store its version 1 JSON backup in the signed-in user's private Google Drive app-data folder. Local file backup and restore work independently. Under Settings → Backup and restore, open Google Drive backup, sign in, and choose Save or Restore. Restore shows the same local preview and merge controls as file import. The access token stays in memory until expiry, disconnect, or reload.

For a deployment, enable the Google Drive API in Google Cloud, configure the OAuth consent screen for the `drive.appdata` scope, and create a **Web application** OAuth client with the site's exact HTTPS origin under Authorized JavaScript origins. Add the public client ID as the GitHub Actions repository variable `VITE_GOOGLE_CLIENT_ID` before building Pages. Local builds can set the same Vite environment variable. Settings accepts the public client ID when no deployment default is configured.
