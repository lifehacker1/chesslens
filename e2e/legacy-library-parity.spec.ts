import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import {
  openMobileTab,
  showGamesSearch,
  showListActions,
} from "./mobile-helpers";
import type { ReviewSession, SavedGame } from "../src/reviewStorage";

// Build fixture records against the literal old on-disk schema, not saveGame.
// This remains a reference seed if a later reader changes its schema.
const oldOptions: ReviewSession["options"] = {
  depth: 12,
  movetime: 2000,
  hash: 16,
  multiPV: 3,
  cpuMode: "single",
  engine: {
    id: "stockfish-19-lite",
    name: "Stockfish 19 Lite",
    url: "./engine/stockfish-19-lite-single.js",
  },
};
const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const baseTime = 1700000000000;
function fixture(count = 61): SavedGame[] {
  return Array.from({ length: count }, (_, i) => {
    const chess = new Chess();
    chess.setHeader("White", "Synthetic " + String(i).padStart(5, "0"));
    chess.setHeader("Black", "Opponent");
    chess.setHeader("Date", "2023.11.14");
    chess.setHeader("ECO", i % 2 ? "C20" : "C50");
    chess.setHeader("TimeControl", i % 2 ? "180+2" : "900+10");
    for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
    const pgn = chess.pgn();
    return {
      id: pgn,
      name: "Fixture " + String(i).padStart(5, "0"),
      collections: i % 2 ? ["synthetic-a", "synthetic-b"] : ["synthetic-a"],
      playedAt: baseTime + i * 1000,
      downloadOnly: false,
      session: {
        version: 1,
        pgn,
        ply: i % 5,
        flipped: i % 2 === 1,
        view: "review",
        source: "pgn",
        options: oldOptions,
        evaluations: i % 2 ? { 0: { cp: i, depth: 12, best: "e2e4" } } : {},
        running: false,
        updatedAt: baseTime + i,
        branch: null,
        branchMove: null,
        branchCaptures: null,
        betterMovesOpen: false,
      },
    };
  });
}
let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/reviewStorage.ts"; export * from "./src/libraryShadow.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
async function openFixture(page: Page) {
  await page.route("**/__legacy-parity.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await page.route("**/__legacy-parity.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated version 1 fixture</title>",
    }),
  );
  await page.goto("/__legacy-parity.html");
}
async function seed(page: Page, rows: SavedGame[], activeIndex = 0) {
  await openFixture(page);
  await page.evaluate(
    async ({ rows, activeIndex }) => {
      localStorage.setItem("chesslens-auto-sync-v1", "false");
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore("sessions");
          r.result.createObjectStore("games", { keyPath: "id" });
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction(["games", "sessions"], "readwrite");
        for (const row of rows) t.objectStore("games").put(row);
        // Invalid future record is retained physically, but not shown as a saved game.
        t.objectStore("games").put({
          ...rows[0],
          id: "corrupt-fixture",
          session: { ...rows[0].session, version: 999 },
        });
        t.objectStore("sessions").put(
          { ...rows[activeIndex].session, ply: 2 },
          "active",
        );
        t.oncomplete = () => resolve();
        t.onerror = t.onabort = () => reject(t.error);
      });
      db.close();
    },
    { rows, activeIndex },
  );
}
const shape = (g: SavedGame) => ({
  id: g.id,
  name: g.name,
  collections: g.collections,
  pgn: g.session.pgn,
  evaluations: g.session.evaluations,
  options: g.session.options,
  ply: g.session.ply,
  flipped: g.session.flipped,
  playedAt: g.playedAt,
  updatedAt: g.session.updatedAt,
});
test("legacy v1 reader preserves PGN, analysis, options, order and selected ply", async ({
  page,
}) => {
  // Optional scale integrity sweep of the same legacy oracle; default CI stays small.
  const count = Number(process.env.CHESSLENS_PARITY_RECORDS || "61");
  expect([61, 1000, 10000]).toContain(count);
  const rows = fixture(count);
  await seed(page, rows);
  const actual = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    const listed = await api.listSavedGames();
    const selected = await api.getSavedGame(listed[30].id);
    const tail = await Promise.all(
      listed.slice(-2).map((g: SavedGame) => api.getSavedGame(g.id)),
    );
    const active = await api.loadReview();
    // Read raw version 1 after legacy API calls, without version upgrade.
    const raw = await new Promise<{ version: number; count: number }>(
      (resolve, reject) => {
        const request = indexedDB.open("chesslens-reviews", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const count = db.transaction("games").objectStore("games").count();
          count.onsuccess = () => {
            resolve({ version: db.version, count: count.result });
            db.close();
          };
          count.onerror = () => reject(count.error);
        };
      },
    );
    return { listed, selected, tail, active, raw };
  });
  const expected = [...rows].reverse();
  expect(actual.raw).toEqual({ version: 1, count: count + 1 });
  expect(actual.listed.map((g: SavedGame) => g.id)).toEqual(
    expected.map((g) => g.id),
  );
  expect(digest(actual.listed.map(shape))).toBe(digest(expected.map(shape)));
  expect(digest(shape(actual.selected))).toBe(digest(shape(expected[30])));
  expect(digest(actual.tail.map(shape))).toBe(
    digest(expected.slice(-2).map(shape)),
  );
  expect(actual.active.warning).toBe("");
  expect(actual.active.session.ply).toBe(2);
  expect(actual.active.session.pgn).toBe(rows[0].session.pgn);
});

test("legacy tabs merge deeper evaluations and account membership without losing newer navigation", async ({
  page,
  context,
}) => {
  const rows = fixture(3);
  await seed(page, rows);
  const other = await context.newPage();
  await openFixture(other);
  const original = rows[1];
  const newer = {
    ...original.session,
    ply: 4,
    updatedAt: baseTime + 1000,
    evaluations: { 0: { cp: 22, depth: 18, best: "e2e4" } },
  };
  const older = {
    ...original.session,
    ply: 0,
    updatedAt: baseTime + 900,
    evaluations: { 1: { cp: 14, depth: 20, best: "e7e5" } },
  };
  await Promise.all([
    page.evaluate(async (s) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      await api.saveGame(s, "Renamed synthetic", {
        collections: ["synthetic-c"],
      });
    }, newer),
    other.evaluate(async (s) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      await api.updateSavedGame(s);
    }, older),
  ]);
  const result = await page.evaluate(
    async ({ id, otherId, pgn, options }) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      const merged = await api.getSavedGame(id);
      await api.removeGameCollection(id, "synthetic-a");
      await api.deleteSavedGame(otherId);
      const cached = await api.loadGameAnalysis(pgn, options);
      const different = await api.loadGameAnalysis(pgn, {
        ...options,
        depth: 24,
      });
      const listed = await api.listSavedGames();
      return { merged, cached, different, listed };
    },
    {
      id: original.id,
      otherId: rows[2].id,
      pgn: original.session.pgn,
      options: oldOptions,
    },
  );
  expect(result.merged.name).toBe("Renamed synthetic");
  expect(result.merged.collections).toEqual([
    "synthetic-a",
    "synthetic-b",
    "synthetic-c",
  ]);
  expect(result.merged.session.ply).toBe(4);
  expect(result.merged.session.updatedAt).toBe(newer.updatedAt);
  expect(result.merged.session.evaluations).toEqual({
    ...newer.evaluations,
    ...older.evaluations,
  });
  expect(result.cached).toEqual(result.merged.session.evaluations);
  expect(result.different).toEqual({});
  expect(result.listed.map((g: SavedGame) => g.id)).toEqual([
    original.id,
    rows[0].id,
  ]);
  expect(result.listed[0].collections).toEqual(["synthetic-b", "synthetic-c"]);
  await other.reload();
  const reopened = await other.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    return api.listSavedGames();
  });
  expect(digest(reopened.map(shape))).toBe(digest(result.listed.map(shape)));
  await other.close();
});

test("legacy Saved list has exact 30-row boundaries and filters across pages", async ({
  page,
}) => {
  const rows = fixture();
  await seed(page, rows, rows.length - 1);
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "PGN imports", exact: true }).click();
  const cards = page.locator(".saved-game-card");
  const expected = [...rows].reverse().map((g) => g.id);
  const ids = () =>
    cards.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute("data-game-id")),
    );
  await expect(cards).toHaveCount(30);
  expect(await ids()).toEqual(expected.slice(0, 30));
  const pagination = page.getByRole("navigation", { name: "Games pagination" });
  await expect(pagination).toContainText("1–30 of 61");
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination).toContainText("31–60 of 61");
  expect(await ids()).toEqual(expected.slice(30, 60));
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination).toContainText("61–61 of 61");
  await expect(cards).toHaveCount(1);
  expect(await ids()).toEqual(expected.slice(60));
  await showGamesSearch(page);
  await page
    .getByRole("textbox", { name: "Search saved games" })
    .fill("Synthetic 00031");
  await expect(cards).toHaveCount(1);
  expect(await ids()).toEqual([rows[31].id]);
  await showListActions(page);
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export filtered PGN", exact: true })
    .click();
  const exported = await pending;
  expect(await readFile(await exported.path(), "utf8")).toBe(
    rows[31].session.pgn,
  );
  if (await page.getByRole("dialog", { name: "List actions" }).isVisible())
    await page.keyboard.press("Escape");
  await cards.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-current-ply",
    String(rows[31].session.ply),
  );
  await openMobileTab(page, "Games");
  await expect(cards).toHaveCount(1);
  expect(await ids()).toEqual([rows[31].id]);
});

test("shadow index resumes bounded scan and returns non-authoritative 30-row metadata pages", async ({
  page,
}) => {
  const count = Number(process.env.CHESSLENS_SHADOW_RECORDS || "61");
  expect([61, 1000, 10000]).toContain(count);
  if (count > 61)
    page.on("console", (message) => {
      if (message.text().startsWith("[shadow-scale]"))
        console.log(message.text());
    });
  const rows = fixture(count);
  // A deliberate equal-date/update pair verifies the stable legacy key tie.
  rows[1].playedAt = rows[0].playedAt;
  rows[1].session.updatedAt = rows[0].session.updatedAt;
  await seed(page, rows);
  const first = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    const start = await api.beginShadowBuild();
    const initial = await api.readShadowPreview("PGN import");
    const step = await api.stepShadowBuild(start, 17);
    const partial = await api.readShadowPreview("PGN import");
    return { start, initial, step, partial };
  });
  expect(first.initial.available).toBe(false);
  expect(first.partial.available).toBe(false);
  expect(first.step.applied).toBe(true);
  expect(first.step.checkpoint.scanned).toBe(17);
  await page.reload();
  const completed = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    let checkpoint = await api.getShadowCheckpoint();
    const resumed = checkpoint;
    let maxBatch = 0;
    const scanStart = performance.now();
    let nextReport = 1000;
    while (checkpoint.phase === "building") {
      const step = await api.stepShadowBuild(checkpoint);
      if (!step.applied) throw new Error("Unexpected shadow checkpoint race");
      maxBatch = Math.max(
        maxBatch,
        step.checkpoint.scanned - checkpoint.scanned,
      );
      checkpoint = step.checkpoint;
      if (checkpoint.scanned >= nextReport) {
        console.info("[shadow-scale] scanned " + checkpoint.scanned);
        nextReport += 1000;
      }
    }
    const scanMs = Math.round(performance.now() - scanStart);
    console.info(
      "[shadow-scale] scan complete " +
        checkpoint.scanned +
        " rows in " +
        scanMs +
        "ms",
    );
    const compareStart = performance.now();
    const parity = await api.compareShadowToLegacy();
    console.info(
      "[shadow-scale] compare complete in " +
        Math.round(performance.now() - compareStart) +
        "ms",
    );
    // Prove the diagnostic paging path does not use any legacy record read
    // or getAll. Count actual cursor deliveries, not only rendered rows.
    const original = IDBObjectStore.prototype.getAll;
    const get = IDBObjectStore.prototype.get;
    const open = IDBObjectStore.prototype.openCursor;
    const indexOpen = IDBIndex.prototype.openCursor;
    let observed = 0;
    IDBObjectStore.prototype.getAll = function () {
      throw new Error("Unbounded read");
    };
    IDBObjectStore.prototype.get = function (...args) {
      if (this.name === "games" || this.name === "sessions")
        throw new Error("Legacy record read in indexed preview");
      return get.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function () {
      throw new Error("Store scan in indexed preview");
    };
    IDBIndex.prototype.openCursor = function (...args) {
      const r = indexOpen.apply(this, args);
      r.addEventListener("success", () => {
        if (r.result) observed++;
      });
      return r;
    };
    try {
      const pages = [];
      const pageStart = performance.now();
      let cursor = null;
      do {
        const before = observed;
        const next = await api.readShadowPreview("PGN import", cursor);
        if (!next.available || next.authoritative)
          throw new Error("Unsafe diagnostic preview");
        pages.push({
          rows: next.rows,
          reads: observed - before,
          reported: next.readRows,
        });
        cursor = next.cursor;
      } while (cursor);
      const empty = await api.readShadowPreview("Chess.com");
      console.info(
        "[shadow-scale] " +
          pages.length +
          " pages in " +
          Math.round(performance.now() - pageStart) +
          "ms",
      );
      return { resumed, checkpoint, maxBatch, parity, pages, empty };
    } finally {
      IDBObjectStore.prototype.getAll = original;
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.openCursor = open;
      IDBIndex.prototype.openCursor = indexOpen;
    }
  });
  expect(completed.resumed).toEqual(first.step.checkpoint);
  expect(completed.maxBatch).toBeLessThanOrEqual(30);
  expect(completed.checkpoint).toMatchObject({
    phase: "scanned",
    scanned: count + 1,
    accepted: count,
  });
  expect(completed.parity).toEqual({
    matched: true,
    authoritative: false,
    compared: count,
  });
  expect(completed.empty).toEqual({
    available: true,
    authoritative: false,
    rows: [],
    cursor: null,
    readRows: 0,
  });
  const ordered = [...rows].sort(
    (a, b) =>
      b.playedAt! - a.playedAt! ||
      b.session.updatedAt - a.session.updatedAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const expected = ordered.map((g) =>
    createHash("sha256").update(g.id).digest("hex"),
  );
  const metadata = completed.pages.flatMap((p) => p.rows);
  expect(metadata.map((r) => r.keyHash)).toEqual(expected);
  expect(metadata.map((r) => r.title)).toEqual(ordered.map((g) => g.name));
  expect(metadata.map((r) => r.collections)).toEqual(
    ordered.map((g) => g.collections),
  );
  expect(metadata.map((r) => r.analysisCount)).toEqual(
    ordered.map((g) => Object.keys(g.session.evaluations).length),
  );
  expect(
    metadata.every(
      (r) =>
        r.positionCount === 5 &&
        !("pgn" in r) &&
        !("session" in r) &&
        !("evaluations" in r),
    ),
  ).toBe(true);
  expect(
    completed.pages.every(
      (p) => p.rows.length <= 30 && p.reads <= 31 && p.reported === p.reads,
    ),
  ).toBe(true);
  expect(completed.pages[0].rows).toHaveLength(30);
  expect(completed.pages.at(-1)!.rows).toHaveLength(count % 30 || 30);
});

test("shadow abort does not advance checkpoint, and concurrent tabs cannot commit stale generation", async ({
  page,
  context,
}) => {
  const rows = fixture(3);
  await seed(page, rows);
  const aborted = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    const before = await api.listSavedGames();
    const checkpoint = await api.beginShadowBuild();
    const add = IDBObjectStore.prototype.add;
    let calls = 0,
      error = "";
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "metadata" && ++calls === 2)
        throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      return add.apply(this, args);
    };
    try {
      await api.stepShadowBuild(checkpoint, 30);
    } catch (e) {
      error = e.name;
    } finally {
      IDBObjectStore.prototype.add = add;
    }
    const after = await api.getShadowCheckpoint();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-library-shadow-v1", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const count = await new Promise<number>((resolve, reject) => {
      const r = db.transaction("metadata").objectStore("metadata").count();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    const following = await api.listSavedGames();
    return { checkpoint, after, count, error, before, following };
  });
  expect(aborted.error).toBe("QuotaExceededError");
  expect(aborted.after).toEqual(aborted.checkpoint);
  expect(aborted.count).toBe(0);
  expect(digest(aborted.following.map(shape))).toBe(
    digest(aborted.before.map(shape)),
  );
  const other = await context.newPage();
  await openFixture(other);
  const attempt = (p: Page) =>
    p.evaluate(async (cp) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      return api.stepShadowBuild(cp, 2);
    }, aborted.checkpoint);
  const race = await Promise.all([attempt(page), attempt(other)]);
  expect(race.filter((r) => r.applied)).toHaveLength(1);
  // Delay a real in-flight old batch after its legacy cursor read, before
  // its shadow transaction. A new generation must fence the late commit.
  await page.evaluate(
    async (cp) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      const original = SubtleCrypto.prototype.digest;
      let release: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      (window as any).__shadowHashStarted = false;
      (window as any).__shadowRelease = release!;
      SubtleCrypto.prototype.digest = async function (...args) {
        (window as any).__shadowHashStarted = true;
        await gate;
        return original.apply(this, args);
      };
      (window as any).__shadowPending = api
        .stepShadowBuild(cp, 2)
        .finally(() => {
          SubtleCrypto.prototype.digest = original;
        });
    },
    race.find((r) => r.applied)!.checkpoint,
  );
  await expect
    .poll(() => page.evaluate(() => (window as any).__shadowHashStarted))
    .toBe(true);
  const restarted = await other.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    return api.beginShadowBuild();
  });
  const stale = await page.evaluate(async () => {
    (window as any).__shadowRelease();
    return (window as any).__shadowPending;
  });
  expect(stale.applied).toBe(false);
  expect(stale.checkpoint).toEqual(restarted);
  const checked = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    let cp = await api.getShadowCheckpoint();
    while (cp.phase === "building")
      cp = (await api.stepShadowBuild(cp, 2)).checkpoint;
    const comparison = await api.compareShadowToLegacy();
    const preview = await api.readShadowPreview("PGN import");
    return { cp, comparison, preview };
  });
  expect(checked.cp.accepted).toBe(3);
  expect(checked.comparison.matched).toBe(true);
  expect(checked.preview.rows).toHaveLength(3);
  expect(checked.preview.authoritative).toBe(false);
  await other.close();
});

test("shadow comparison detects uncooperative same-count rename or delete/insert and disables diagnostic pages", async ({
  page,
  context,
}) => {
  const rows = fixture(61);
  await seed(page, rows);
  const older = await context.newPage();
  await openFixture(older);
  // Same legacy writer path, which has no reference to the shadow database.
  const complete = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    let cp = await api.beginShadowBuild();
    while (cp.phase === "building")
      cp = (await api.stepShadowBuild(cp)).checkpoint;
    return { cp, preview: await api.readShadowPreview("PGN import") };
  });
  expect(complete.preview.authoritative).toBe(false);
  await older.evaluate(async (game) => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    await api.saveGame(game.session, "Renamed by legacy tab");
  }, rows[0]);
  const dirty = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    const beforeComparison = await api.readShadowPreview("PGN import");
    const comparison = await api.compareShadowToLegacy();
    return {
      beforeComparison,
      comparison,
      cp: await api.getShadowCheckpoint(),
      preview: await api.readShadowPreview("PGN import"),
    };
  });
  expect(dirty.beforeComparison.available).toBe(true);
  expect(dirty.beforeComparison.authoritative).toBe(false);
  expect(dirty.comparison.matched).toBe(false);
  expect(dirty.cp.phase).toBe("dirty");
  expect(dirty.preview.available).toBe(false);
  const first = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    return api.stepShadowBuild(await api.beginShadowBuild(), 3);
  });
  // Delete an already scanned key and add a different canonical PGN. The
  // physical number of valid records stays the same.
  await older.evaluate(
    async ({ deleted, inserted }) => {
      const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
      await api.deleteSavedGame(deleted);
      await api.saveGame(inserted.session, inserted.name);
    },
    { deleted: rows[0].id, inserted: fixture(62)[61] },
  );
  const interrupted = await page.evaluate(async (cp) => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    while (cp.phase === "building")
      cp = (await api.stepShadowBuild(cp)).checkpoint;
    const comparison = await api.compareShadowToLegacy();
    const legacy = await api.listSavedGames();
    return {
      comparison,
      checkpoint: await api.getShadowCheckpoint(),
      legacyCount: legacy.length,
    };
  }, first.checkpoint);
  expect(interrupted.legacyCount).toBe(61);
  expect(interrupted.comparison.matched).toBe(false);
  expect(interrupted.checkpoint.phase).toBe("dirty");
  const fresh = await page.evaluate(async (token) => {
    const api = await import(/* @vite-ignore */ "/__legacy-parity.js");
    let cp = await api.beginShadowBuild();
    while (cp.phase === "building")
      cp = (await api.stepShadowBuild(cp)).checkpoint;
    const comparison = await api.compareShadowToLegacy();
    const stalePage = await api.readShadowPreview("PGN import", token);
    const invalidated = await api.invalidateShadow();
    return {
      comparison,
      stalePage,
      invalidated,
      preview: await api.readShadowPreview("PGN import"),
    };
  }, complete.preview.cursor);
  expect(fresh.comparison.matched).toBe(true);
  expect(fresh.stalePage).toMatchObject({
    available: false,
    reason: "stale-cursor",
  });
  expect(fresh.invalidated).toBe(true);
  expect(fresh.preview.available).toBe(false);
  await older.close();
});
