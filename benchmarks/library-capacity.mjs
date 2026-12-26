/** Opt-in synthetic capacity measurement, not a CI speed gate or device claim. */
import { chromium } from "@playwright/test";
import { Chess } from "chess.js";
import { build } from "esbuild";
import { performance } from "node:perf_hooks";

const base = new URL(
  process.env.CHESSLENS_CAPACITY_BASE_URL || "http://127.0.0.1:4211/",
);
if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))
  throw new Error(
    "Run against an isolated local production preview, never a real account.",
  );
const counts = (process.env.CHESSLENS_CAPACITY_COUNTS || "100,500,1000,5000")
  .split(",")
  .map(Number);
if (!counts.every((n) => Number.isInteger(n) && n >= 30 && n <= 25000))
  throw new Error("Invalid synthetic count");
const mode = process.env.CHESSLENS_CAPACITY_MODE || "both";
if (!["raw", "analysed", "both"].includes(mode))
  throw new Error("Invalid mode");
const softStopMs = Number(process.env.CHESSLENS_CAPACITY_STOP_MS || 15000);
const timeout = 60000;
const elapsed = (t) => Math.round(performance.now() - t);
const scenarios = mode === "both" ? [false, true] : [mode === "analysed"];
const templates = [];
for (let seed = 1; templates.length < 16; seed++) {
  let state = seed;
  const chess = new Chess();
  chess.setHeader("Event", "CapacityTemplate");
  chess.setHeader("White", "CapacityFixture");
  chess.setHeader("Black", "OpponentTemplate");
  for (let ply = 0; ply < 80 && !chess.isGameOver(); ply++) {
    const moves = chess.moves();
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    chess.move(moves[state % moves.length]);
    chess.setComment(`[%clk 0:05:${String(59 - (ply % 60)).padStart(2, "0")}]`);
  }
  if (chess.history().length === 80) templates.push(chess.pgn());
}
const libraryModule = (
  await build({
    stdin: {
      contents: 'export { listSavedGames } from "./src/reviewStorage.ts";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHESSLENS_TEST_EXECUTABLE_PATH || undefined,
});
console.log(
  JSON.stringify({
    kind: "configuration",
    browser: browser.version(),
    viewport: "390x844 touch",
    physicalDevice: false,
    serviceWorkers: "blocked to isolate library data",
    templates: templates.length,
    plies: 80,
    softStopMs,
    counts,
    mode,
  }),
);

async function benchmark(n, analysed) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    timezoneId: "Asia/Kolkata",
  });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === base.origin ? route.continue() : route.abort();
  });
  await context.route("**/__capacity-seed.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Synthetic capacity fixture</title>",
    }),
  );
  await context.route("**/__capacity-read.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: libraryModule }),
  );
  await context.addInitScript(() => {
    window.__capacityLongTasks = [];
    try {
      new PerformanceObserver((list) => {
        for (const item of list.getEntries())
          window.__capacityLongTasks.push(Math.round(item.duration));
      }).observe({ type: "longtask", buffered: true });
    } catch {}
  });
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  let stage = "seed";
  let metrics = { kind: "result", games: n, analysed, status: "ok" };
  try {
    await page.goto(new URL("__capacity-seed.html", base).href);
    const seedStart = performance.now();
    const seeded = await page.evaluate(
      async ({ n, analysed, templates }) => {
        const estimateBefore = await navigator.storage.estimate();
        localStorage.setItem("chesslens-auto-sync-v1", "false");
        localStorage.setItem(
          "chesslens-games-section",
          JSON.stringify("chesscom"),
        );
        localStorage.setItem("chesslens-games-username", JSON.stringify(""));
        const options = {
          depth: 12,
          movetime: 2000,
          hash: 16,
          multiPV: 3,
          engine: {
            id: "stockfish-19-lite",
            name: "Stockfish 19 Lite",
            url: "./engine/stockfish-19-lite-single.js",
          },
          cpuMode: "single",
        };
        const session = {
          version: 1,
          ply: 0,
          flipped: false,
          view: "review",
          source: "chesscom",
          options,
          evaluations: {},
          running: false,
          updatedAt: 1,
          branch: null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: false,
        };
        const db = await new Promise((resolve, reject) => {
          const r = indexedDB.open("chesslens-reviews", 1);
          r.onupgradeneeded = () => {
            r.result.createObjectStore("sessions");
            r.result.createObjectStore("games", { keyPath: "id" });
          };
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        const encoder = new TextEncoder();
        let jsonBytes = 0,
          pgnBytes = 0;
        // Synthetic payload sizes only, not genuine engine analysis.
        const line = (offset) => ({
          cp: offset,
          depth: 12,
          best: "e2e4",
          pv: Array.from({ length: 12 }, (_, i) => (i % 2 ? "e7e5" : "e2e4")),
        });
        const evaluations = analysed
          ? Object.fromEntries(
              Array.from({ length: 81 }, (_, j) => [
                j,
                { ...line(j), lines: [line(j), line(j + 1), line(j + 2)] },
              ]),
            )
          : {};
        const txDone = (tx) =>
          new Promise((resolve, reject) => {
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error);
            tx.onerror = () => reject(tx.error);
          });
        for (let j = 0; j < n; j += 250) {
          const tx = db.transaction("games", "readwrite"),
            store = tx.objectStore("games"),
            done = txDone(tx);
          for (let i = j; i < Math.min(j + 250, n); i++) {
            const suffix = String(i).padStart(6, "0");
            const pgn = templates[i % templates.length]
              .replace("CapacityTemplate", "Capacity " + suffix)
              .replace("OpponentTemplate", "Opponent" + suffix);
            // Canonical PGN generated by chess.js with unique headers; no user data.
            const record = {
              id: pgn,
              name: "CapacityFixture vs Opponent" + suffix,
              collections: ["capacityfixture"],
              sourceUrl: "https://www.chess.com/game/live/" + (900000000 + i),
              playedAt: 1700000000000 + i * 1000,
              timeClass: "rapid",
              downloadOnly: true,
              session: { ...session, pgn, evaluations, updatedAt: i + 2 },
            };
            pgnBytes += encoder.encode(pgn).byteLength;
            jsonBytes += encoder.encode(JSON.stringify(record)).byteLength;
            store.put(record);
          }
          await done;
        }
        // Start in Games without a background engine analysis of the demo.
        const t = db.transaction("sessions", "readwrite"),
          done = txDone(t);
        t.objectStore("sessions").put(
          {
            ...session,
            pgn: '[White "Capacity active"]\n[Black "Separate"]\n\n1. e4 e5 *',
            view: "games",
            source: "pgn",
          },
          "active",
        );
        await done;
        db.close();
        const estimateAfter = await navigator.storage.estimate();
        return {
          jsonBytes,
          pgnBytes,
          observedOriginUsageIncrease: Math.max(
            0,
            (estimateAfter.usage || 0) - (estimateBefore.usage || 0),
          ),
          quota: estimateAfter.quota || null,
        };
      },
      { n, analysed, templates },
    );
    Object.assign(metrics, seeded, { seedMs: elapsed(seedStart) });
    stage = "library-read";
    const reads = await page.evaluate(async (expected) => {
      const api = await import("/__capacity-read.js");
      const first = performance.now();
      const games = await api.listSavedGames();
      const coldReadMs = Math.round(performance.now() - first);
      if (games.length !== expected)
        throw new Error("Incomplete cold library read");
      const second = performance.now();
      const warm = await api.listSavedGames();
      const warmReadMs = Math.round(performance.now() - second);
      if (warm.length !== expected)
        throw new Error("Incomplete warm library read");
      return { coldReadMs, warmReadMs };
    }, n);
    Object.assign(metrics, reads);
    // Loading the app and opening Saved invokes the actual current code.
    stage = "cold-library";
    const start = performance.now();
    await page.goto(base.href, { waitUntil: "domcontentloaded" });
    await page.locator('.app[data-mobile-view="games"]').waitFor();
    const saved = page.getByRole("button", {
      name: "Saved games and downloads",
      exact: true,
    });
    await saved.click();
    const cards = page.locator(".saved-game-card");
    await cards.first().waitFor();
    const pagination = page.getByRole("navigation", {
      name: "Games pagination",
    });
    if (n > 30)
      await pagination.getByText(`1–30 of ${n}`, { exact: true }).waitFor();
    if ((await cards.count()) !== Math.min(n, 30))
      throw new Error("Unexpected row count");
    metrics.coldLibraryMs = elapsed(start);
    metrics.touchProfile = await page.evaluate(() => ({
      width: innerWidth,
      touchPoints: navigator.maxTouchPoints,
      coarse: matchMedia("(pointer:coarse)").matches,
    }));
    if (
      metrics.touchProfile.width !== 390 ||
      !metrics.touchProfile.coarse ||
      !metrics.touchProfile.touchPoints
    )
      throw new Error("Mobile profile not active");
    stage = "search";
    const searchButton = page.getByRole("button", {
      name: "Search",
      exact: true,
    });
    if (await searchButton.isVisible()) await searchButton.click();
    const search = page.getByLabel("Search saved games", { exact: true });
    const queryStart = performance.now();
    await search.fill("Opponent000003");
    await page
      .locator(".saved-game-card")
      .filter({ hasText: "Opponent000003" })
      .waitFor();
    if ((await cards.count()) !== 1)
      throw new Error("Search did not return one game");
    metrics.searchMs = elapsed(queryStart);
    await search.fill("");
    if (n > 30) {
      await pagination.getByText(`1–30 of ${n}`, { exact: true }).waitFor();
      stage = "page";
      const pageStart = performance.now();
      await pagination.getByRole("button", { name: "Next page" }).click();
      await pagination
        .getByText(`31–${Math.min(n, 60)} of ${n}`, { exact: true })
        .waitFor();
      metrics.pageMs = elapsed(pageStart);
    }
    stage = "memory";
    const cdp = await context.newCDPSession(page);
    const heap = await cdp.send("Runtime.getHeapUsage");
    await cdp.detach();
    metrics.jsHeapUsedBytes = heap.usedSize;
    metrics.longTasks = await page.evaluate(() => ({
      count: window.__capacityLongTasks.length,
      maxMs: Math.max(0, ...window.__capacityLongTasks),
      totalMs: window.__capacityLongTasks.reduce((a, b) => a + b, 0),
    }));
    metrics.noHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
  } catch (e) {
    metrics = {
      ...metrics,
      status: "failed",
      stage,
      error: String(e).slice(0, 500),
    };
  } finally {
    await context.close();
  }
  console.log(JSON.stringify(metrics));
  return metrics;
}
try {
  for (const analysed of scenarios) {
    for (const n of counts) {
      const result = await benchmark(n, analysed);
      if (result.status !== "ok") process.exitCode = 1;
      if (
        result.status !== "ok" ||
        Math.max(result.coldReadMs || 0, result.coldLibraryMs || 0) > softStopMs
      ) {
        console.log(
          JSON.stringify({
            kind: "stop",
            analysed,
            afterGames: n,
            reason:
              result.status !== "ok"
                ? "measurement failed"
                : "cold library exceeded budget",
          }),
        );
        break;
      }
    }
  }
} finally {
  await browser.close();
}
