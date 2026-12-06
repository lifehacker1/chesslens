# npm Commands Reference

All commands below are defined in [`package.json`](../package.json) and should be run from the `chesslens/` directory.

**Prerequisites:** Node.js 22.12+ (tested with Node 24) and npm.

## Quick Reference

| Command | Script | Purpose |
| --- | --- | --- |
| `npm ci` | *(built-in)* | Clean-install dependencies from `package-lock.json` and trigger `postinstall` (`prepare:engine`). |
| `npm run dev` | `vite --host 0.0.0.0` | Start the local Vite development server on localhost and LAN. |
| `npm run build` | `tsc -b && vite build` | Type-check with TypeScript and build the production bundle into `dist/`. |
| `npm run preview` | `vite preview --host 127.0.0.1` | Serve the production build in `dist/` locally on `127.0.0.1`. |
| `npm run prepare:engine` | `node scripts/prepare-engine.mjs` | Copy Stockfish 19 (Full & Lite), GPLv3 files, and pinned Lozza 12.1 workers into `public/engine/` with SHA-256 checksums. |
| `postinstall` | `npm run prepare:engine` | Lifecycle hook that runs automatically after `npm install` or `npm ci`. |
| `npm run export:pieces` | `node scripts/export-pieces.mjs` | Export the original Sculpted and Flat piece SVGs (and optional PNGs/previews). |
| `npm test` | `vitest run src` | Run unit tests under `src/` with Vitest. |
| `npm run test:ui` | `playwright test ...` | Run the targeted Playwright UI regression suite across desktop and mobile viewports. |
| `npm run test:e2e` | `playwright test` | Run the full Playwright end-to-end test suite under `e2e/`. |
| `npm run test:benchmark` | `node --test benchmarks/*.test.mjs` | Run Node unit tests for the benchmark pipeline. |
| `npm run benchmark` | `node benchmarks/run.mjs` | Run the Stockfish Lite vs. Full review benchmark and write reports. |
| `npm run benchmark:export-chesscom` | `node benchmarks/export-chesscom.mjs` | Export public Chess.com monthly archive games and published accuracies. |
| `npm run benchmark:review-queue` | `node benchmarks/chesscom-review-queue.mjs` | Generate an HTML checklist of exported Chess.com games missing published accuracies. |

---

## Development & Build

### `npm ci`
Installs exact dependency versions from `package-lock.json` and automatically runs `postinstall` to prepare the bundled chess engines in `public/engine/`.

### `npm run dev`
Runs `vite --host 0.0.0.0`.
- Starts the local dev server with HMR (default port `5173`, accessible at `http://localhost:5173/` and your local network IP).
- Does **not** register the production service worker; use `npm run build` + `npm run preview` to test offline PWA behavior.

### `npm run build`
Runs `tsc -b && vite build`.
- Performs TypeScript project compilation/type-checking (`tsc -b`).
- Outputs the static production bundle to `dist/` with relative asset paths (`base: "./"`).

### `npm run preview`
Runs `vite preview --host 127.0.0.1`.
- Serves the compiled `dist/` directory locally for production and PWA/service-worker verification.
- Pass extra Vite flags after `--`, for example:
  ```sh
  npm run preview -- --port 4190 --strictPort
  ```

---

## Engine Setup & Assets

### `npm run prepare:engine` (and `postinstall`)
Runs `node scripts/prepare-engine.mjs`.
- Copies Stockfish 19.0.1 (`stockfish-19-single.{js,wasm}` and `stockfish-19-lite-single.{js,wasm}`), `COPYING.txt`, and `stockfish-source.tar.gz` into `public/engine/`, writing SHA-256 hashes to `public/engine/checksums.json`.
- Verifies SHA-256 checksums for the pinned Lozza 12.1 NNUE and HCE workers in `vendor/lozza-12.1/` and copies them into `public/engine/lozza/`.
- Runs automatically via `postinstall` during `npm ci` / `npm install`. Run manually if npm lifecycle scripts are disabled.

### `npm run export:pieces`
Runs `node scripts/export-pieces.mjs`.
- Exports all 24 original SVG piece masters (Sculpted and Flat finishes, White and Black) along with `LICENSE.txt`, `README.txt`, and `manifest.json` to `dist/pieces` by default.
- Optional arguments:
  ```sh
  # Export SVGs to a custom directory
  npm run export:pieces -- path/to/output

  # Also render 512x512 and 4096x4096 transparent PNGs plus preview sheets (requires Playwright browser)
  npm run export:pieces -- dist/pieces --png
  ```

---

## Testing

### `npm test`
Runs `vitest run src`.
- Executes all Vitest unit tests under `src/` in a single non-watch run.

### `npm run test:ui`
Runs a focused Playwright UI regression subset covering:
- `e2e/new-game-audit.spec.ts`
- `e2e/ui-migration.spec.ts`
- `e2e/play.spec.ts`
- `e2e/mobile-shell.spec.ts`
- `e2e/persistence.spec.ts`
- `e2e/settings-persistence.spec.ts`
- `e2e/replay-scroll.spec.ts`
- `e2e/variation-navigation.spec.ts`
- `e2e/app-theme.spec.ts`

### `npm run test:e2e`
Runs `playwright test` across the entire `e2e/` suite on both `desktop` and `mobile` (`390×844`) Playwright projects.
- By default, Playwright runs `npm run build && npm run preview -- --port 4190 --strictPort` automatically before executing tests.

#### Playwright Environment Variables
Configured in [`playwright.config.ts`](../playwright.config.ts):

| Variable | Default | Description |
| --- | --- | --- |
| `CHESSLENS_TEST_BROWSER` | `msedge` | Installed Chromium browser channel (e.g., `chrome`, `msedge`). Ignored in CI or when `CHESSLENS_TEST_EXECUTABLE_PATH` is set. |
| `CHESSLENS_TEST_EXECUTABLE_PATH` | *(unset)* | Explicit path to a Chromium browser executable. |
| `CHESSLENS_TEST_PORT` | `4190` | Local port used by the preview server and Playwright `baseURL`. |
| `CHESSLENS_TEST_SKIP_SERVER` | *(unset)* | Set to `1` to run tests against an already-running preview server on `CHESSLENS_TEST_PORT`. |

### `npm run test:benchmark`
Runs `node --test benchmarks/*.test.mjs`.
- Executes the built-in Node test runner against the benchmark suite's unit tests.

---

## Benchmarks

See [`benchmarks/README.md`](../benchmarks/README.md) for methodology and dataset details.

### `npm run benchmark`
Runs `node benchmarks/run.mjs`.
- Analyses games from the frozen dataset with Stockfish Lite and Stockfish Full, reusing position checkpoints in `benchmarks/results/cache/`, and writes `report.html` and `run.json` under `benchmarks/results/<scope>/`.
- Supported flags (pass after `--`):
  - `--scope pilot|development|holdout` (default: `pilot` — 5 games; `development` — 80 games; `holdout` — 20 games)
  - `--report-only` — regenerate reports strictly from existing cached evaluations without running the engine
  - `-h`, `--help` — print usage help
- Examples:
  ```sh
  npm run benchmark
  npm run benchmark -- --scope development
  npm run benchmark -- --scope holdout
  npm run benchmark -- --report-only
  ```

### `npm run benchmark:export-chesscom`
Runs `node benchmarks/export-chesscom.mjs`.
- Fetches recent standard chess games from the public Chess.com Published-Data API and writes `<player>.json` and `<player>.pgn` under `benchmarks/results/chesscom/`.
- Supported flags (pass after `--`):
  - `--player <username>` (default: `zohhon`)
  - `--limit <count>` (default: `100`)
- Example:
  ```sh
  npm run benchmark:export-chesscom -- --player zohhon --limit 100
  ```

### `npm run benchmark:review-queue`
Runs `node benchmarks/chesscom-review-queue.mjs`.
- Reads `benchmarks/results/chesscom/<player>.json` and generates `benchmarks/results/chesscom/<player>-review-queue.html` listing links to games missing published White/Black accuracy scores.
- Supported flags (pass after `--`):
  - `--player <username>` (default: `zohhon`)
- Example:
  ```sh
  npm run benchmark:review-queue -- --player zohhon
  ```
