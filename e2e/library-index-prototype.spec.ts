import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { build } from "esbuild";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import type { SavedGame } from "../src/reviewStorage";

const base = 1700000000000;
const keyHash = (id: string) => createHash("sha256").update(id).digest("hex");
function fixtures(
  count: number,
  plies = 4,
  fullyAnalysed = false,
): SavedGame[] {
  return Array.from({ length: count }, (_, i) => {
    const chess = new Chess();
    chess.setHeader("White", "Synthetic " + String(i).padStart(5, "0"));
    chess.setHeader("Black", "Opponent");
    chess.setHeader("Date", "2023.11.14");
    chess.setHeader("ECO", i % 2 ? "C20" : "C50");
    chess.setHeader("TimeControl", i % 2 ? "180+2" : "900+10");
    for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
    const cycle = ["Ng1", "Nb8", "Nf3", "Nc6"];
    for (let j = 4; j < plies; j++) chess.move(cycle[(j - 4) % 4]);
    const pgn = chess.pgn();
    const full = fullyAnalysed
      ? Object.fromEntries(
          chess.history({ verbose: true }).map((move, j) => [
            j,
            {
              cp: j - 20,
              depth: 12,
              best: move.from + move.to,
              pv: [move.from + move.to],
              lines: [
                {
                  cp: j - 20,
                  depth: 12,
                  best: move.from + move.to,
                  pv: [move.from + move.to],
                },
              ],
            },
          ]),
        )
      : {};
    const finalMove = fullyAnalysed ? chess.moves({ verbose: true })[0] : null;
    return {
      id: pgn,
      name: "Fixture " + i,
      collections: i % 2 ? ["a", "b"] : ["a"],
      playedAt: base + Math.floor(i / 6) * 1000,
      session: {
        version: 1,
        pgn,
        ply: i % (plies + 1),
        flipped: !!(i % 2),
        view: "review",
        source: i % 3 === 1 ? "chesscom" : "pgn",
        ...(i % 3 === 2 ? { sessionType: "new-game" as const } : {}),
        options: {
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
        },
        evaluations: fullyAnalysed
          ? {
              ...full,
              [plies]: {
                cp: 0,
                depth: 12,
                best: finalMove ? finalMove.from + finalMove.to : "",
              },
            }
          : i % 2
            ? { 0: { cp: i, depth: 12, best: "e2e4" } }
            : {},
        running: false,
        updatedAt: base + Math.floor(i / 6),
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
          'export * from "./src/libraryIndexPrototype.ts"; export * from "./src/reviewStorage.ts"; export * from "./src/gameLibrary.ts"; export * from "./src/playStorage.ts"; export async function fixtureDigest(v){ const b=new TextEncoder().encode(JSON.stringify(v));return {bytes:b.length,hash:[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("")}; }',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
async function routes(context: BrowserContext) {
  await context.route("**/__index-fixture.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__index-fixture.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated test-only v2 index</title>",
    }),
  );
}
test.beforeEach(async ({ context }) => routes(context));
async function openFixture(page: Page) {
  await page.goto("/__index-fixture.html");
}
async function seed(page: Page, rows: SavedGame[]) {
  await openFixture(page);
  await page.evaluate(async (rows) => {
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
      for (const g of rows) t.objectStore("games").put(g);
      t.objectStore("games").put({
        ...rows[0],
        id: "corrupt-fixture",
        session: { ...rows[0].session, version: 999 },
      });
      t.objectStore("sessions").put(rows[0].session, "active");
      t.oncomplete = () => resolve();
      t.onabort = () => reject(t.error);
    });
    db.close();
  }, rows);
}

test("additive v2 resumes bounded scan, exact source order and selected legacy game; no PGN reads in metadata pages", async ({
  page,
}) => {
  const count = Number(process.env.CHESSLENS_INDEX_RECORDS || "97");
  expect([97, 1000, 10000]).toContain(count);
  const plies = Number(process.env.CHESSLENS_INDEX_PLIES || "4");
  expect([4, 80, 200]).toContain(plies);
  const rows = fixtures(count, plies, plies > 4);
  await seed(page, rows);
  const first = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    // Existing compatibility connection observes real versionchange.
    const before = await api.listSavedGames();
    const db = await api.explicitUpgradeForIndexPrototype();
    try {
      let oldError = "";
      await new Promise<void>((resolve) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onerror = () => {
          oldError = r.error!.name;
          resolve();
        };
        r.onsuccess = () => {
          r.result.close();
          resolve();
        };
      });
      const beforeToken = await api.readLibraryRevision();
      const start = await api.beginIndexPrototype(db);
      const initial = await api.readIndexPrototypePage(db, "PGN import");
      const step = await api.stepIndexPrototype(db, start, 17);
      const partial = await api.readIndexPrototypePage(db, "PGN import");
      return {
        before: await api.fixtureDigest(before),
        beforeToken,
        oldError,
        stores: Array.from(db.objectStoreNames),
        version: db.version,
        start,
        initial,
        step,
        partial,
      };
    } finally {
      db.close();
    }
  });
  expect(first.beforeToken).toBeNull();
  expect(first.oldError).toBe("VersionError");
  expect(first.version).toBe(2);
  expect(first.stores).toEqual([
    "games",
    "library-index-locators",
    "library-index-metadata",
    "library-index-state",
    "sessions",
  ]);
  expect(first.initial.available).toBe(false);
  expect(first.partial.available).toBe(false);
  expect(first.step.checkpoint.scanned).toBe(17);
  await page.reload();
  const completed = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    const resumed = await api.currentIndexCheckpoint(db);
    let checkpoint = resumed,
      maxBatch = 0;
    const start = performance.now();
    while (checkpoint.phase === "building") {
      const step = await api.stepIndexPrototype(db, checkpoint);
      if (!step.applied) throw new Error("Unexpected concurrent write");
      maxBatch = Math.max(
        maxBatch,
        step.checkpoint.scanned - checkpoint.scanned,
      );
      checkpoint = step.checkpoint;
    }
    const scanMs = Math.round(performance.now() - start);
    const get = IDBObjectStore.prototype.get,
      all = IDBObjectStore.prototype.getAll,
      open = IDBObjectStore.prototype.openCursor,
      indexOpen = IDBIndex.prototype.openCursor;
    let observed = 0,
      gameReads = 0,
      selectedMode = false;
    let stateTx: IDBTransaction | null = null,
      revisionTx: IDBTransaction | null = null;
    IDBObjectStore.prototype.getAll = function () {
      throw new Error("Unbounded read");
    };
    IDBObjectStore.prototype.get = function (...args) {
      if (this.name === "library-index-state") stateTx = this.transaction;
      if (this.name === "sessions") {
        if (args[0] !== "library-revision-v1")
          throw new Error("Non-revision session read");
        revisionTx = this.transaction;
      }
      if (this.name === "games" || this.name === "library-index-locators") {
        if (this.transaction !== stateTx || this.transaction !== revisionTx)
          throw new Error("Selected-game lookup escaped revision transaction");
        if (!selectedMode)
          throw new Error("Legacy/locator record read in page");
        if (this.name === "games") gameReads++;
      }
      return get.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function () {
      throw new Error("Store scan during page/selection");
    };
    IDBIndex.prototype.openCursor = function (...args) {
      if (
        this.objectStore.transaction !== stateTx ||
        this.objectStore.transaction !== revisionTx
      )
        throw new Error("Page cursor escaped revision transaction");
      const r = indexOpen.apply(this, args);
      r.addEventListener("success", () => {
        if (r.result) observed++;
      });
      return r;
    };
    const pages: any[] = [];
    const pageStart = performance.now();
    let pageMs = 0;
    let queryMs = 0;
    const sparse = { keys: [] as string[], physical: 0, max: 0, steps: 0 };
    let selected: any;
    try {
      for (const source of ["PGN import", "Chess.com", "ChessLens"]) {
        let cursor = null;
        do {
          const before = observed;
          const next = await api.readIndexPrototypePage(db, source, cursor);
          if (!next.available) throw new Error("Complete page unavailable");
          pages.push({
            source,
            rows: next.rows,
            reads: observed - before,
            reported: next.readRows,
          });
          cursor = next.cursor;
          if (!selected && next.rows.length) {
            selectedMode = true;
            selected = await api.readIndexPrototypeGame(
              db,
              next.fence,
              next.rows[0].keyHash,
            );
            selectedMode = false;
          }
        } while (cursor);
      }
      pageMs = Math.round(performance.now() - pageStart);
      const queryStart = performance.now();
      let cursor = null;
      do {
        const before = observed;
        const next = await api.readIndexPrototypeQueryBatch(
          db,
          { source: "PGN import", order: "oldest", search: "Synthetic 00000" },
          cursor,
        );
        if (!next.available) throw new Error("Complete query unavailable");
        const physical = observed - before;
        if (physical !== next.readRows)
          throw new Error("Incorrect physical read count");
        sparse.physical += physical;
        sparse.max = Math.max(sparse.max, physical);
        sparse.steps++;
        sparse.keys.push(...next.rows.map((r) => r.keyHash));
        cursor = next.cursor;
      } while (cursor);
      queryMs = Math.round(performance.now() - queryStart);
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.getAll = all;
      IDBObjectStore.prototype.openCursor = open;
      IDBIndex.prototype.openCursor = indexOpen;
    }
    const after = await api.listSavedGames();
    const active = await api.loadReview();
    const rawCount = await new Promise<number>((resolve, reject) => {
      const r = db.transaction("games").objectStore("games").count();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return {
      resumed,
      checkpoint,
      maxBatch,
      pages,
      selected,
      gameReads,
      after: await api.fixtureDigest(after),
      selectedMatches:
        JSON.stringify(selected) ===
        JSON.stringify(after.find((g: SavedGame) => g.id === selected.id)),
      active,
      rawCount,
      scanMs,
      pageMs,
      sparse,
      queryMs,
    };
  });
  expect(completed.resumed).toEqual(first.step.checkpoint);
  expect(completed.checkpoint).toMatchObject({
    phase: "complete",
    scanned: count + 1,
    accepted: count,
  });
  expect(completed.maxBatch).toBeLessThanOrEqual(30);
  expect(completed.rawCount).toBe(count + 1);
  expect(completed.gameReads).toBe(1);
  expect(completed.after).toEqual(first.before);
  expect(completed.active.session.pgn).toBe(rows[0].session.pgn);
  expect(completed.active.session.ply).toBe(rows[0].session.ply);
  for (const source of ["PGN import", "Chess.com", "ChessLens"]) {
    const sourceOf = (g: SavedGame) =>
      g.session.sessionType
        ? "ChessLens"
        : g.session.source === "chesscom"
          ? "Chess.com"
          : "PGN import";
    const ordered = rows
      .filter((g) => sourceOf(g) === source)
      .sort(
        (a, b) =>
          b.playedAt! - a.playedAt! ||
          b.session.updatedAt - a.session.updatedAt ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
    const pages = completed.pages.filter((p) => p.source === source);
    const metadata = pages.flatMap((p) => p.rows);
    expect(metadata.map((r) => r.keyHash)).toEqual(
      ordered.map((g) => keyHash(g.id)),
    );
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
          r.positionCount === plies + 1 &&
          !("pgn" in r) &&
          !("session" in r) &&
          !("evaluations" in r) &&
          !("key" in r),
      ),
    ).toBe(true);
    expect(
      pages.every(
        (p) => p.rows.length <= 30 && p.reads <= 31 && p.reported === p.reads,
      ),
    ).toBe(true);
    expect(pages[0].rows).toHaveLength(Math.min(30, ordered.length));
  }
  expect(completed.selectedMatches).toBe(true);
  expect(completed.sparse.keys).toEqual([keyHash(rows[0].id)]);
  expect(completed.sparse.physical).toBe(Math.ceil(count / 3));
  expect(completed.sparse.max).toBeLessThanOrEqual(30);
  expect(completed.sparse.steps).toBe(
    Math.floor(Math.ceil(count / 3) / 30) + 1,
  );
  console.info(
    "[sparse-index-query]",
    count,
    "total games",
    completed.sparse.physical,
    "physical source metadata rows",
    completed.sparse.steps,
    "steps",
    completed.queryMs,
    "ms",
  );

  const metadataBytes = Buffer.byteLength(
    JSON.stringify(completed.pages.flatMap((p) => p.rows)),
  );
  const locatorBytes = Buffer.byteLength(
    JSON.stringify(rows.map((g) => ({ keyHash: keyHash(g.id), key: g.id }))),
  );
  console.info(
    "[index-bytes]",
    count,
    plies,
    "plies",
    completed.after.bytes,
    "legacy serialized bytes",
    metadataBytes,
    "metadata bytes",
    locatorBytes,
    "locator bytes (not physical IndexedDB size)",
  );
  console.info(
    "[index-scale]",
    count,
    "games",
    completed.pages.length,
    "pages",
    completed.scanMs,
    "ms scan",
    completed.pageMs,
    "ms pages + one selection",
  );
});

test("compatibility writer invalidates complete pages and in-flight scan, including same-count changes", async ({
  page,
  context,
}) => {
  const rows = fixtures(97);
  await seed(page, rows);
  const other = await context.newPage();
  await openFixture(other);
  const complete = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    let s = await api.beginIndexPrototype(db);
    while (s.phase === "building")
      s = (await api.stepIndexPrototype(db, s)).checkpoint;
    const next = await api.readIndexPrototypePage(db, "PGN import");
    (window as any).__db = db;
    return next;
  });
  expect(complete.available).toBe(true);
  expect(complete.cursor).not.toBeNull();
  await other.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    await api.saveGame(g.session, "Renamed by compatibility writer");
  }, rows[0]);
  const stale = await page.evaluate(async (prev) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
      db = (window as any).__db;
    return {
      page: await api.readIndexPrototypePage(db, "PGN import"),
      old: await api.readIndexPrototypePage(db, "PGN import", prev.cursor),
      selected: await api.readIndexPrototypeGame(
        db,
        prev.fence,
        prev.rows[0].keyHash,
      ),
      state: await api.currentIndexCheckpoint(db),
    };
  }, complete);
  expect(stale.page).toMatchObject({ available: false, rows: [] });
  expect(stale.old.available).toBe(false);
  expect(stale.selected).toBeNull();
  expect(stale.state).toBeNull();
  // Pause between the bounded snapshot and commit. A compatible writer
  // modifies the original data without changing its record count.
  await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
      db = (window as any).__db;
    const s = await api.beginIndexPrototype(db);
    const real = crypto.subtle.digest.bind(crypto.subtle);
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    (window as any).__release = release;
    (window as any).__hashStarted = false;
    const original = crypto.subtle.digest;
    crypto.subtle.digest = async (...args) => {
      (window as any).__hashStarted = true;
      await hold;
      return real(...args);
    };
    (window as any).__pending = api.stepIndexPrototype(db, s).finally(() => {
      crypto.subtle.digest = original;
    });
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__hashStarted))
    .toBe(true);
  await other.evaluate(
    async ({ old, added }) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      await api.deleteSavedGame(old.id);
      await api.saveGame(added.session, "Replacement");
    },
    {
      old: rows[3],
      added: {
        ...rows[0],
        session: {
          ...rows[0].session,
          pgn: rows[0].session.pgn.replace("Synthetic 00000", "New Synthetic"),
        },
      },
    },
  );
  const rejected = await page.evaluate(async () => {
    (window as any).__release();
    return (window as any).__pending;
  });
  expect(rejected).toEqual({ applied: false, checkpoint: null });
  const rebuilt = await page.evaluate(async (prev) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
      db = (window as any).__db;
    let checkpoint = await api.beginIndexPrototype(db);
    while (checkpoint.phase === "building")
      checkpoint = (await api.stepIndexPrototype(db, checkpoint)).checkpoint;
    const invalidCursor = await api.readIndexPrototypePage(
      db,
      "PGN import",
      prev.cursor,
    );
    const titles = [];
    let cursor = null;
    do {
      const p = await api.readIndexPrototypePage(db, "PGN import", cursor);
      titles.push(...p.rows.map((r: any) => r.title));
      cursor = p.cursor;
    } while (cursor);
    const saved = await api.listSavedGames();
    db.close();
    return {
      checkpoint,
      invalidCursor,
      titles,
      ids: saved.map((g: SavedGame) => g.id),
    };
  }, complete);
  expect(rebuilt.checkpoint.accepted).toBe(97);
  expect(rebuilt.invalidCursor).toMatchObject({
    available: false,
    reason: "stale-cursor",
  });
  expect(rebuilt.titles).toContain("Replacement");
  expect(rebuilt.titles).toContain("Renamed by compatibility writer");
  expect(rebuilt.ids).not.toContain(rows[3].id);
  await other.close();
});

test("aborted locator write leaves checkpoint unchanged; concurrent generations and collision are fenced", async ({
  page,
  context,
}) => {
  await seed(page, fixtures(7));
  const first = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
      db = await api.explicitUpgradeForIndexPrototype();
    const start = await api.beginIndexPrototype(db);
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "library-index-locators")
        throw new DOMException("Synthetic quota", "QuotaExceededError");
      return add.apply(this, args);
    };
    let error = "";
    try {
      await api.stepIndexPrototype(db, start);
    } catch (e) {
      error = (e as Error).name;
    } finally {
      IDBObjectStore.prototype.add = add;
    }
    const retained = await api.currentIndexCheckpoint(db);
    const size = await new Promise<number>((resolve, reject) => {
      const r = db
        .transaction("library-index-metadata")
        .objectStore("library-index-metadata")
        .count();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    // Inject hash collision, not just a thrown write. add() rejects duplicates.
    const original = crypto.subtle.digest;
    crypto.subtle.digest = async () => new Uint8Array(32).buffer;
    let collision = "";
    try {
      await api.stepIndexPrototype(db, start);
    } catch (e) {
      collision = (e as Error).name;
    } finally {
      crypto.subtle.digest = original;
    }
    const afterCollision = await api.currentIndexCheckpoint(db);
    (window as any).__db = db;
    return { start, retained, error, size, collision, afterCollision };
  });
  expect(first.error).toBe("QuotaExceededError");
  expect(first.retained).toEqual(first.start);
  expect(first.size).toBe(0);
  expect(first.collision).toBe("ConstraintError");
  expect(first.afterCollision).toEqual(first.start);
  const other = await context.newPage();
  await openFixture(other);
  const newer = await other.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
      db = await api.explicitUpgradeForIndexPrototype();
    const s = await api.beginIndexPrototype(db);
    db.close();
    return s;
  });
  const result = await page.evaluate(
    async ({ start, newer }) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js"),
        db = (window as any).__db;
      const stale = await api.stepIndexPrototype(db, start);
      let s = newer;
      while (s.phase === "building")
        s = (await api.stepIndexPrototype(db, s)).checkpoint;
      const p = await api.readIndexPrototypePage(db, "PGN import");
      // A tampered locator is verified against exact identity and record hash.
      const saved = await api.listSavedGames();
      const target = p.rows[0].keyHash;
      const wrong = saved.find((g: SavedGame) => g.name !== p.rows[0].title);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("library-index-locators", "readwrite");
        tx.objectStore("library-index-locators").put({
          keyHash: target,
          key: wrong.id,
        });
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      const tampered = await api.readIndexPrototypeGame(db, p.fence, target);
      db.close();
      return { stale, s, tampered, saved: saved.length };
    },
    { start: first.start, newer },
  );
  expect(result.stale).toEqual({ applied: false, checkpoint: newer });
  expect(result.s.accepted).toBe(7);
  expect(result.tampered).toBeNull();
  expect(result.saved).toBe(7);
  await other.close();
});

test("blocked explicit upgrade is abandoned and leaves original v1 intact", async ({
  page,
  context,
}) => {
  await seed(page, fixtures(2));
  const other = await context.newPage();
  await openFixture(other);
  await other.evaluate(async () => {
    (window as any).__hold = await new Promise<IDBDatabase>(
      (resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      },
    );
  });
  const failed = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    try {
      await api.explicitUpgradeForIndexPrototype();
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  });
  expect(failed).toContain("Close old clients");
  await other.evaluate(() => {
    (window as any).__hold.close();
  });
  const preserved = await page.evaluate(async () => {
    return new Promise<{ version: number; stores: string[]; count: number }>(
      (resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const db = r.result;
          const q = db.transaction("games").objectStore("games").count();
          q.onsuccess = () => {
            resolve({
              version: db.version,
              stores: Array.from(db.objectStoreNames),
              count: q.result,
            });
            db.close();
          };
          q.onerror = () => reject(q.error);
        };
      },
    );
  });
  expect(preserved).toEqual({
    version: 1,
    stores: ["games", "sessions"],
    count: 3,
  });
  await other.close();
});

test("revision-only fence distinguishes empty, missing and corrupt state; ordinary review writes do not invalidate", async ({
  page,
}) => {
  await seed(page, fixtures(2));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    async function finish() {
      let s = await api.beginIndexPrototype(db);
      while (s.phase === "building")
        s = (await api.stepIndexPrototype(db, s)).checkpoint;
      return s;
    }
    async function alterMarker(value: unknown) {
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction("sessions", "readwrite");
        if (value === undefined)
          t.objectStore("sessions").delete("library-revision-v1");
        else t.objectStore("sessions").put(value, "library-revision-v1");
        t.oncomplete = () => resolve();
        t.onabort = () => reject(t.error);
      });
    }
    const completed = await finish();
    const g = (await api.listSavedGames())[0];
    await api.persistReview(g.session);
    await api.cacheGameAnalysis(g.session);
    await api.removeGameCollection(g.id, "not-present");
    const retained = await api.currentIndexCheckpoint(db);
    const emptySource = await api.readIndexPrototypePage(db, "ChessLens");
    await alterMarker(undefined);
    const missing = await api.readIndexPrototypePage(db, "PGN import");
    const rebuilt = await finish();
    await alterMarker({ kind: "library-revision-v1", token: "malformed" });
    const malformed = await api.readIndexPrototypePage(db, "PGN import");
    let failed = "";
    try {
      await api.beginIndexPrototype(db);
    } catch (e) {
      failed = (e as Error).message;
    }
    // A normal writer restores a well-formed revision, not the prototype.
    await api.clearSavedGames();
    const afterClear = await api.readIndexPrototypePage(db, "PGN import");
    const empty = await finish();
    const verifiedEmpty = await api.readIndexPrototypePage(db, "PGN import");
    const loaded = await api.loadReview();
    db.close();
    return {
      completed,
      retained,
      emptySource,
      missing,
      rebuilt,
      malformed,
      failed,
      afterClear,
      empty,
      verifiedEmpty,
      active: loaded.session,
    };
  });
  expect(result.retained).toEqual(result.completed);
  expect(result.emptySource).toMatchObject({
    available: true,
    rows: [],
    readRows: 0,
  });
  expect(result.missing).toMatchObject({ available: false, rows: [] });
  expect(result.rebuilt.generation).not.toBe(result.completed.generation);
  expect(result.malformed).toMatchObject({ available: false, rows: [] });
  expect(result.failed).toContain("Invalid saved-library revision");
  expect(result.afterClear.available).toBe(false);
  expect(result.empty).toMatchObject({
    phase: "complete",
    scanned: 0,
    accepted: 0,
  });
  expect(result.verifiedEmpty).toMatchObject({
    available: true,
    rows: [],
    readRows: 0,
  });
  expect(result.active).not.toBeNull();
});

test.describe("saved-only query parity", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("bounded physical batches preserve legacy order and compound filter results, including sparse and empty searches", async ({
    page,
    context,
  }) => {
    const boundary = Date.parse("2026-12-26T00:00:00+05:30");
    const rows = fixtures(243).map((g, i) => {
      const result = ["*", "1-0", "0-1", "1/2-1/2"][i % 4];
      const pgn = g.session.pgn
        .replace('[Event "?"]', '[Event "Élite ' + (i % 5) + '"]')
        .replace('[Result "*"]', '[Result "' + result + '"]')
        .replace(/\*$/, result)
        .replace('[Date "2023.11.14"]', '[Date "????.??.??"]');
      const evaluations =
        i % 4 === 0
          ? Object.fromEntries(
              Array.from({ length: 5 }, (_, j) => [
                j,
                { cp: j, depth: 12, best: "e2e4" },
              ]),
            )
          : i % 4 === 1
            ? { 0: { cp: 1, depth: 12, best: "e2e4" } }
            : {};
      return {
        ...g,
        id: pgn,
        name: i === 0 ? "Unique sparse fixture" : "Fixture " + i,
        playedAt:
          i % 9 === 0
            ? undefined
            : boundary +
              ((i % 8) - 4) * 86_400_000 +
              (i % 2 || i % 16 === 4 ? 0 : -1),
        collections: i % 3 === 0 ? ["alpha", "beta"] : ["beta"],
        session: {
          ...g.session,
          pgn,
          evaluations,
          updatedAt: i % 11 === 0 ? 0 : boundary + Math.floor(i / 9) * 1000,
          ...(i % 6 === 2 ? { sessionType: "position-practice" as const } : {}),
        },
      };
    });
    await seed(page, rows);
    const result = await page.evaluate(async () => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      const original = await api.listSavedGames();
      const originalRows = api.libraryRows(original, []);
      const db = await api.explicitUpgradeForIndexPrototype();
      let checkpoint = await api.beginIndexPrototype(db);
      while (checkpoint.phase === "building")
        checkpoint = (await api.stepIndexPrototype(db, checkpoint)).checkpoint;
      const midnight = new Date(2026, 11, 26);
      midnight.setHours(0, 0, 0, 0);
      const monday = new Date(midnight);
      monday.setDate(monday.getDate() - 6);
      const month = new Date(midnight);
      month.setDate(month.getDate() - 29);
      const sources = ["Chess.com", "PGN import", "ChessLens"];
      const orders = ["played", "recent", "oldest"];
      const scenarios: any[] = sources.flatMap((source) =>
        orders.map((order) => ({ source, order })),
      );
      scenarios.push(
        { source: "PGN import", order: "recent", search: "  UNIQUE SPARSE  " },
        { source: "PGN import", order: "oldest", search: "no match anywhere" },
        { source: "Chess.com", order: "played", search: "ÉLITE" },
        {
          source: "Chess.com",
          order: "recent",
          search: "c20 élite",
          dateFrom: +monday,
        },
        { source: "PGN import", order: "played", dateFrom: +midnight },
        { source: "ChessLens", order: "oldest", type: "Position practice" },
        {
          source: "ChessLens",
          order: "recent",
          result: "1-0",
          status: "Completed",
        },
        {
          source: "ChessLens",
          order: "played",
          result: "*",
          status: "Unknown",
        },
        {
          source: "PGN import",
          order: "played",
          control: "3+2",
          review: "pending",
        },
        { source: "Chess.com", order: "oldest", review: "analysed" },
        {
          source: "PGN import",
          order: "recent",
          collection: "alpha",
          review: "analysed",
          dateFrom: +monday,
        },
        { source: "Chess.com", order: "oldest", collection: "missing" },
        { source: "ChessLens", order: "played", status: "In progress" },
        { source: "ChessLens", order: "oldest", dateFrom: +month },
        { source: "PGN import", order: "played", collection: "" },
      );
      // Literal legacy filter and comparator from GamesWorkspace; never call
      // the prototype match or sort helpers to generate the oracle.
      const expected = [];
      for (const q of scenarios) {
        const matches = originalRows
          .filter((r) => r.source === q.source)
          .map((r) => ({
            ...r,
            review:
              Object.keys(r.saved.session.evaluations).length >=
              api.reviewPositionCount(r.saved.session.pgn)
                ? "Analysed"
                : "Pending",
          }))
          .filter(
            (r) =>
              [
                r.players,
                r.title,
                r.h.ECO,
                r.h.Event,
                r.play?.options.engine.name,
              ]
                .join(" ")
                .toLowerCase()
                .includes((q.search ?? "").trim().toLowerCase()) &&
              (!q.status || q.status === r.status) &&
              (!q.type || q.type === r.type) &&
              (!q.result || q.result === r.result) &&
              (q.dateFrom === undefined || r.date >= q.dateFrom) &&
              (!q.control || q.control === r.control) &&
              (!q.review ||
                q.review === "all" ||
                (r.review === "Analysed") === (q.review === "analysed")) &&
              (q.collection === undefined ||
                q.collection === "all" ||
                r.saved.collections?.includes(q.collection)),
          )
          .sort((a, b) => {
            const recent = (r) => r.saved.session.updatedAt || r.date;
            return q.order === "played"
              ? b.date - a.date || recent(b) - recent(a)
              : q.order === "oldest"
                ? recent(a) - recent(b)
                : recent(b) - recent(a);
          });
        expected.push(matches.map((r) => r.saved.id));
      }
      // Compute independent SHA-256 for the original canonical keys.
      const digest = async (id: string) =>
        [
          ...new Uint8Array(
            await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)),
          ),
        ]
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("");
      const expectedHashes = await Promise.all(
        expected.map((ids) => Promise.all(ids.map(digest))),
      );
      const objectGet = IDBObjectStore.prototype.get;
      const objectCursor = IDBObjectStore.prototype.openCursor;
      const objectAll = IDBObjectStore.prototype.getAll;
      const indexCursor = IDBIndex.prototype.openCursor;
      const indexAll = IDBIndex.prototype.getAll;
      let deliveries = 0;
      let stateTx: IDBTransaction | null = null;
      let revisionTx: IDBTransaction | null = null;
      IDBObjectStore.prototype.get = function (...args) {
        if (this.name === "library-index-state" && args[0] === "checkpoint")
          stateTx = this.transaction;
        else if (this.name === "sessions" && args[0] === "library-revision-v1")
          revisionTx = this.transaction;
        else throw new Error("Unexpected full record/locator read in query");
        return objectGet.apply(this, args);
      };
      IDBObjectStore.prototype.getAll = IDBIndex.prototype.getAll =
        function () {
          throw new Error("Unbounded query read");
        };
      IDBObjectStore.prototype.openCursor = function () {
        throw new Error("Unbounded store cursor");
      };
      IDBIndex.prototype.openCursor = function (...args) {
        if (
          this.objectStore.name !== "library-index-metadata" ||
          this.objectStore.transaction !== stateTx ||
          this.objectStore.transaction !== revisionTx
        )
          throw new Error("Metadata query escaped the revision snapshot");
        const req = indexCursor.apply(this, args);
        req.addEventListener("success", () => {
          if (req.result) deliveries++;
        });
        return req;
      };
      const actual = [];
      let sparseEmptyBeforeMatch = false;
      let selectedBatch;
      let initial;
      let changedQuery;
      let changedOrder;
      let changedSource;
      let equivalent;
      try {
        for (const [i, q] of scenarios.entries()) {
          let cursor = null;
          const hashes: string[] = [];
          const batches = [];
          do {
            const prior = deliveries;
            const batch = await api.readIndexPrototypeQueryBatch(db, q, cursor);
            if (!batch.available)
              throw new Error("Unexpected unavailable query");
            const physical = deliveries - prior;
            batches.push({
              physical,
              reported: batch.readRows,
              matches: batch.rows.length,
            });
            if (i === 9 && batch.cursor && !batch.rows.length && !hashes.length)
              sparseEmptyBeforeMatch = true;
            hashes.push(...batch.rows.map((r) => r.keyHash));
            if (batch.rows.length && !selectedBatch) selectedBatch = batch;
            cursor = batch.cursor;
          } while (cursor);
          actual.push({ hashes, batches });
        }
        const q = {
          source: "PGN import",
          order: "recent",
          search: "  FIXTURE ",
        };
        initial = await api.readIndexPrototypeQueryBatch(db, q);
        changedQuery = await api.readIndexPrototypeQueryBatch(
          db,
          { ...q, search: "other" },
          initial.cursor,
        );
        changedOrder = await api.readIndexPrototypeQueryBatch(
          db,
          { ...q, order: "oldest" },
          initial.cursor,
        );
        changedSource = await api.readIndexPrototypeQueryBatch(
          db,
          { ...q, source: "Chess.com" },
          initial.cursor,
        );
        equivalent = await api.readIndexPrototypeQueryBatch(
          db,
          { ...q, search: "fixture" },
          initial.cursor,
        );
      } finally {
        IDBObjectStore.prototype.get = objectGet;
        IDBObjectStore.prototype.openCursor = objectCursor;
        IDBObjectStore.prototype.getAll = objectAll;
        IDBIndex.prototype.openCursor = indexCursor;
        IDBIndex.prototype.getAll = indexAll;
      }
      const chosen = await api.readIndexPrototypeGame(
        db,
        selectedBatch.fence,
        selectedBatch.rows[0].keyHash,
      );
      const selected = original.find((g: SavedGame) => g.id === chosen.id);
      const unchanged = await api.listSavedGames();
      (window as any).__queryFixture = {
        db,
        initial,
        q: { source: "PGN import", order: "recent", search: "fixture" },
      };
      return {
        accepted: checkpoint.accepted,
        boundary: +midnight,
        expectedHashes,
        actual,
        sparseEmptyBeforeMatch,
        changedQuery,
        changedOrder,
        changedSource,
        equivalent,
        selectedExact: JSON.stringify(chosen) === JSON.stringify(selected),
        originalExact: JSON.stringify(original) === JSON.stringify(unchanged),
        unknownDates: originalRows.filter((r) => r.date === 0).length,
        todayDates: originalRows.filter((r) => r.date === +midnight).length,
      };
    });
    expect(result.accepted).toBe(rows.length);
    expect(result.boundary).toBe(boundary);
    expect(result.unknownDates).toBeGreaterThan(0);
    expect(result.todayDates).toBeGreaterThan(0);
    expect(result.actual.map((x) => x.hashes)).toEqual(result.expectedHashes);
    for (const query of result.actual)
      for (const batch of query.batches) {
        expect(batch.physical).toBe(batch.reported);
        expect(batch.physical).toBeLessThanOrEqual(30);
        expect(batch.matches).toBeLessThanOrEqual(batch.physical);
      }
    expect(result.actual.slice(0, 9).every((x) => x.hashes.length === 81)).toBe(
      true,
    );
    expect(result.actual[9].hashes).toHaveLength(1);
    expect(result.sparseEmptyBeforeMatch).toBe(true);
    expect(result.actual[10].hashes).toHaveLength(0);
    console.info(
      "[bounded-query-parity]",
      result.actual.length,
      "queries",
      result.actual.reduce((s, q) => s + q.batches.length, 0),
      "steps",
      result.actual.map((q) => q.hashes.length),
      "matched records",
    );

    // Prove the positive facet cases actually matched records, not just
    // an accidental all-empty parity result.
    expect(result.actual.slice(11, 20).every((r) => r.hashes.length > 0)).toBe(
      true,
    );
    expect(result.actual[20].hashes).toHaveLength(0);
    expect(result.actual[21].hashes).toHaveLength(0);
    expect(result.actual[22].hashes.length).toBeGreaterThan(0);
    expect(result.actual[23].hashes).toHaveLength(0);
    for (const res of [
      result.changedQuery,
      result.changedOrder,
      result.changedSource,
    ])
      expect(res).toMatchObject({
        available: false,
        reason: "stale-cursor",
        rows: [],
      });
    expect(result.equivalent.available).toBe(true);
    expect(result.selectedExact).toBe(true);
    expect(result.originalExact).toBe(true);
    const other = await context.newPage();
    await openFixture(other);
    await other.evaluate(async (g) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      await api.saveGame(g.session, "Changed by compatible writer");
    }, rows[0]);
    const stale = await page.evaluate(async () => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      const { db, q, initial } = (window as any).__queryFixture;
      const prior = await api.readIndexPrototypeQueryBatch(
        db,
        q,
        initial.cursor,
      );
      let state = await api.beginIndexPrototype(db);
      while (state.phase === "building")
        state = (await api.stepIndexPrototype(db, state)).checkpoint;
      const old = await api.readIndexPrototypeQueryBatch(db, q, initial.cursor);
      const fresh = await api.readIndexPrototypeQueryBatch(db, q);
      db.close();
      return { prior, old, fresh };
    });
    expect(stale.prior).toMatchObject({
      available: false,
      reason: "incomplete-or-stale",
    });
    expect(stale.old).toMatchObject({
      available: false,
      reason: "stale-cursor",
    });
    expect(stale.fresh.available).toBe(true);
  });
});

test("bounded v2 journal repairs repeated updates and deletion with exact legacy parity", async ({
  page,
}) => {
  const count = Number(process.env.CHESSLENS_REPAIR_RECORDS || "97");
  expect([97, 1000, 10000]).toContain(count);
  const plies = Number(process.env.CHESSLENS_REPAIR_PLIES || "4");
  expect([4, 80]).toContain(plies);
  const games = fixtures(count, plies, plies > 4);
  await seed(page, games);
  const result = await page.evaluate(
    async ({ first, second, removed, unchanged, count }) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      const db = await api.explicitUpgradeForIndexPrototype();
      const build = async () => {
        let s = await api.beginIndexPrototype(db);
        while (s.phase === "building")
          s = (await api.stepIndexPrototype(db, s)).checkpoint;
        return s;
      };
      const before = await build();
      const prior = await api.readIndexPrototypePage(db, "PGN import");
      const original = await api.listSavedGames();
      const noOpToken = await api.readLibraryRevision();
      await api.removeGameCollection(first.id, "not-a-member");
      if ((await api.readLibraryRevision()) !== noOpToken)
        throw Error("no-op changed revision");
      await api.saveGame(
        {
          ...first.session,
          updatedAt: first.session.updatedAt + 999,
          evaluations: { 0: { cp: 99, depth: 14, best: "e2e4" } },
        },
        "Renamed fixture",
      );
      await api.removeGameCollection(first.id, "a");
      await api.saveGame(
        { ...second.session, updatedAt: second.session.updatedAt + 500 },
        "Second renamed",
      );
      await api.deleteSavedGame(removed.id);
      const stale = await api.readIndexPrototypePage(db, "PGN import");
      const start = performance.now();
      let getCount = 0,
        fullReads = 0;
      const get = IDBObjectStore.prototype.get,
        all = IDBObjectStore.prototype.getAll,
        open = IDBObjectStore.prototype.openCursor;
      IDBObjectStore.prototype.get = function (key) {
        if (this.name === "games") getCount++;
        return get.call(this, key);
      };
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === "games") fullReads++;
        return all.apply(this, args);
      };
      IDBObjectStore.prototype.openCursor = function (...args) {
        if (this.name === "games") fullReads++;
        return open.apply(this, args);
      };
      let repaired;
      try {
        repaired = await api.repairIndexPrototype(db);
      } finally {
        IDBObjectStore.prototype.get = get;
        IDBObjectStore.prototype.getAll = all;
        IDBObjectStore.prototype.openCursor = open;
      }
      const repairMs = Math.round(performance.now() - start);
      const invalid = await api.readIndexPrototypePage(
        db,
        "PGN import",
        prior.cursor,
      );
      const legacy = await api.listSavedGames();
      const metadata = {};
      const parity = {};
      const selections = [];
      for (const source of ["PGN import", "Chess.com", "ChessLens"]) {
        for (const order of ["played", "recent", "oldest"]) {
          let cursor = null,
            collected = [];
          do {
            const p = await api.readIndexPrototypeQueryBatch(
              db,
              { source, order },
              cursor,
            );
            if (!p.available) throw Error("repair unavailable");
            collected.push(...p.rows);
            cursor = p.cursor;
          } while (cursor);
          const expected = api
            .libraryRows(legacy, [])
            .filter((r) => r.source === source);
          const recent = (r) => r.saved.session.updatedAt || r.date;
          expected.sort((a, b) =>
            order === "played"
              ? b.date - a.date || recent(b) - recent(a)
              : order === "recent"
                ? recent(b) - recent(a)
                : recent(a) - recent(b),
          );
          const hashes = await Promise.all(
            expected.map(async (r) =>
              [
                ...new Uint8Array(
                  await crypto.subtle.digest(
                    "SHA-256",
                    new TextEncoder().encode(r.id),
                  ),
                ),
              ]
                .map((x) => x.toString(16).padStart(2, "0"))
                .join(""),
            ),
          );
          parity[source + order] =
            JSON.stringify(collected.map((r) => r.keyHash)) ===
            JSON.stringify(hashes);
          if (order === "played") {
            for (let i = 0; i < collected.length; i++) {
              const row = collected[i],
                expectedRow = expected[i];
              if (
                count === 97 ||
                i === 0 ||
                i === collected.length - 1 ||
                [first.id, second.id, unchanged].includes(expectedRow.id)
              ) {
                const exact = await api.readIndexPrototypeGame(
                  db,
                  repaired.checkpoint,
                  row.keyHash,
                );
                selections.push(
                  JSON.stringify(exact) === JSON.stringify(expectedRow.saved),
                );
              }
              if (
                row.title !== expectedRow.title ||
                JSON.stringify(row.collections) !==
                  JSON.stringify(expectedRow.saved.collections) ||
                row.analysisCount !==
                  Object.keys(expectedRow.saved.session.evaluations).length
              )
                throw Error("metadata mismatch");
            }
            metadata[source] = collected.length;
          }
        }
      }
      const marker = await new Promise<any>((resolve) => {
        const r = db
          .transaction("sessions")
          .objectStore("sessions")
          .get("library-revision-v1");
        r.onsuccess = () => resolve(r.result);
      });
      if ("changes" in marker || marker.token !== repaired.checkpoint.token)
        throw Error("repaired marker not compact");
      const noOp = await api.repairIndexPrototype(db);
      const active = await api.loadReview();
      db.close();
      return {
        before,
        repaired,
        stale,
        invalid,
        getCount,
        fullReads,
        repairMs,
        parity,
        selections,
        metadata,
        noOp,
        renamed: legacy.find((g) => g.id === first.id),
        removed: legacy.some((g) => g.id === removed.id),
        unchanged:
          JSON.stringify(legacy.find((g) => g.id === unchanged)) ===
          JSON.stringify(original.find((g) => g.id === unchanged)),
        active,
      };
    },
    {
      first: games[0],
      second: games[1],
      removed: games[3],
      unchanged: games[4].id,
      count,
    },
  );
  expect(result.repaired).toMatchObject({
    applied: true,
    readRecords: 3,
    checkpoint: { phase: "complete", accepted: count - 1, scanned: count },
  });
  expect(result.repaired.checkpoint.generation).not.toBe(
    result.before.generation,
  );
  expect(result.getCount).toBe(3);
  expect(result.fullReads).toBe(0);
  expect(result.stale.available).toBe(false);
  expect(result.invalid).toMatchObject({
    available: false,
    reason: "stale-cursor",
  });
  expect(Object.values(result.parity)).toEqual(Array(9).fill(true));
  expect(result.selections.length).toBeGreaterThanOrEqual(
    count === 97 ? 96 : 6,
  );
  expect(result.selections.every(Boolean)).toBe(true);
  expect(Object.values(result.metadata).reduce((a, b) => a + b, 0)).toBe(
    count - 1,
  );
  expect(result.noOp).toMatchObject({
    applied: false,
    reason: "already-current",
    readRecords: 0,
  });
  expect(result.renamed.name).toBe("Renamed fixture");
  expect(result.renamed.collections).toEqual([]);
  expect(result.renamed.session.evaluations[0].cp).toBe(99);
  expect(result.removed).toBe(false);
  expect(result.unchanged).toBe(true);
  expect(result.active.session.pgn).toBe(games[0].session.pgn);
  console.info(
    "[point-repair]",
    count,
    plies,
    "plies",
    result.getCount,
    "original reads",
    result.repairMs,
    "ms for 3 distinct changes",
  );
});

test("old writer, invalid-to-valid original, clear, truncation and corrupt locator require rebuilding", async ({
  page,
}) => {
  await seed(page, fixtures(9));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    const build = async () => {
      let s = await api.beginIndexPrototype(db);
      while (s.phase === "building")
        s = (await api.stepIndexPrototype(db, s)).checkpoint;
      return s;
    };
    const done = (tx) =>
      new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    const results = [];
    const saved = (await api.listSavedGames())[0];
    await build();
    // Simulate the exact compatible prior version: atomically write a
    // changed game and token-only marker, without the new journal.
    let tx = db.transaction(["games", "sessions"], "readwrite");
    tx.objectStore("games").put({ ...saved, name: "Old writer" });
    tx.objectStore("sessions").put(
      { kind: "library-revision-v1", token: "1".repeat(32) },
      "library-revision-v1",
    );
    await done(tx);
    await api.saveGame(saved.session, "New point after old writer");
    results.push(await api.repairIndexPrototype(db));
    await build();
    await api.saveGame(
      {
        ...saved.session,
        pgn: saved.session.pgn.replace("Synthetic", "New identity"),
      },
      "Inserted",
    );
    const inserted = await api.repairIndexPrototype(db);
    if (!inserted.applied) throw Error("Known valid insertion should repair");
    await build();
    // A legacy record skipped during backfill is not a new key. Native
    // original count detects the ambiguity instead of inventing an increment.
    await api.replaceSavedGame({ ...saved, id: "corrupt-fixture" });
    results.push(await api.repairIndexPrototype(db));
    await build();
    for (let i = 0; i < 31; i++) await api.saveGame(saved.session, "Edit " + i);
    results.push(await api.repairIndexPrototype(db));
    await build();
    await api.saveGame(saved.session, "Corrupt locator mutation");
    const hash = [
      ...new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(saved.id),
        ),
      ),
    ]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    tx = db.transaction("library-index-locators", "readwrite");
    tx.objectStore("library-index-locators").put({
      keyHash: hash,
      key: "wrong",
    });
    await done(tx);
    results.push(await api.repairIndexPrototype(db));
    await build();
    await api.clearSavedGames();
    results.push(await api.repairIndexPrototype(db));
    const stale = await api.readIndexPrototypePage(db, "PGN import");
    const empty = await build();
    db.close();
    return { results, stale, empty };
  });
  expect(result.results).toHaveLength(5);
  for (const r of result.results)
    expect(r).toMatchObject({ applied: false, reason: "rebuild-required" });
  expect(result.stale.available).toBe(false);
  expect(result.empty.accepted).toBe(0);
});

test("incremental repair is atomic on quota failure and concurrent point writer", async ({
  page,
  context,
}) => {
  const rows = fixtures(9);
  await seed(page, rows);
  const other = await context.newPage();
  await openFixture(other);
  const initial = await page.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    let s = await api.beginIndexPrototype(db);
    while (s.phase === "building")
      s = (await api.stepIndexPrototype(db, s)).checkpoint;
    (window as any).__db = db;
    const originalPut = IDBObjectStore.prototype.put;
    let writerRejected = false;
    IDBObjectStore.prototype.put = function (...args) {
      if (
        this.name === "sessions" &&
        args[1] === "library-revision-v1" &&
        args[0]?.changes
      )
        throw new DOMException("synthetic journal quota", "QuotaExceededError");
      return originalPut.apply(this, args);
    };
    try {
      await api.saveGame(g.session, "Must not commit");
    } catch {
      writerRejected = true;
    } finally {
      IDBObjectStore.prototype.put = originalPut;
    }
    if (
      !writerRejected ||
      (await api.readLibraryRevision()) !== s.token ||
      (await api.getSavedGame(g.id)).name !== g.name
    )
      throw Error("journal failure did not roll back original mutation");
    await api.saveGame(g.session, "New name");
    const insertedId = g.id.replace("Synthetic 00000", "Synthetic 00000a");
    const insertedGame = {
      ...g,
      id: insertedId,
      name: "Concurrent insert",
      session: { ...g.session, pgn: insertedId },
    };
    await api.replaceSavedGame(insertedGame);
    let rejected = "";
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "library-index-state")
        throw new DOMException("synthetic quota", "QuotaExceededError");
      return originalPut.apply(this, args);
    };
    try {
      await api.repairIndexPrototype(db);
    } catch (e) {
      rejected = e.name;
    } finally {
      IDBObjectStore.prototype.put = originalPut;
    }
    const raw = await new Promise<any>((resolve) => {
      const r = db
        .transaction("library-index-state")
        .objectStore("library-index-state")
        .get("checkpoint");
      r.onsuccess = () => resolve(r.result);
    });
    const hash = [
      ...new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(g.id)),
      ),
    ]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    const indexed = await new Promise<any>((resolve) => {
      const r = db
        .transaction("library-index-metadata")
        .objectStore("library-index-metadata")
        .get(hash);
      r.onsuccess = () => resolve(r.result);
    });
    const addedHash = [
      ...new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(insertedId),
        ),
      ),
    ]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    const uncommitted = await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction([
        "library-index-metadata",
        "library-index-locators",
      ]);
      const row = tx.objectStore("library-index-metadata").get(addedHash);
      const loc = tx.objectStore("library-index-locators").get(addedHash);
      tx.oncomplete = () =>
        resolve(row.result === undefined && loc.result === undefined);
      tx.onabort = () => reject(tx.error);
    });
    if (!uncommitted) throw Error("Aborted insertion left derived records");
    const real = crypto.subtle.digest.bind(crypto.subtle);
    const original = crypto.subtle.digest;
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    (window as any).__release = release;
    (window as any).__hashStarted = false;
    let count = 0;
    crypto.subtle.digest = async (...args) => {
      if (++count === 5) {
        (window as any).__hashStarted = true;
        await hold;
      }
      return real(...args);
    };
    (window as any).__repair = api
      .repairIndexPrototype(db)
      .finally(() => (crypto.subtle.digest = original));
    return { s, rejected, raw, indexedTitle: indexed.title };
  }, rows[0]);
  expect(initial.rejected).toBe("QuotaExceededError");
  expect(initial.raw).toEqual(initial.s);
  expect(initial.indexedTitle).toBe(rows[0].name);
  await expect
    .poll(() => page.evaluate(() => (window as any).__hashStarted))
    .toBe(true);
  await other.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    await api.saveGame(g.session, "Concurrent change");
  }, rows[1]);
  const result = await page.evaluate(async () => {
    (window as any).__release();
    const stale = await (window as any).__repair;
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = (window as any).__db;
    const unavailable = await api.readIndexPrototypePage(db, "PGN import");
    const repaired = await api.repairIndexPrototype(db);
    const originals = await api.listSavedGames();
    db.close();
    return {
      stale,
      unavailable,
      repaired,
      names: originals.map((g) => g.name),
    };
  });
  expect(result.stale).toMatchObject({
    applied: false,
    reason: "rebuild-required",
  });
  expect(result.unavailable.available).toBe(false);
  expect(result.repaired).toMatchObject({ applied: true, readRecords: 3 });
  expect(result.names).toContain("New name");
  expect(result.names).toContain("Concurrent change");
  expect(result.names).toContain("Concurrent insert");
  await other.close();
});

test("indexed source/filter counts, cross-page selection and exact PGN export match saved-only legacy", async ({
  page,
}) => {
  const count = Number(process.env.CHESSLENS_EXPORT_RECORDS || "97");
  expect([97, 1000, 10000]).toContain(count);
  const games = fixtures(count).map((g, i) => ({
    ...g,
    session: {
      ...g.session,
      updatedAt: i % 11 === 0 ? 0 : g.session.updatedAt,
      evaluations:
        i % 6 === 0
          ? Object.fromEntries(
              Array.from({ length: 5 }, (_, j) => [
                j,
                { cp: j, depth: 12, best: "e2e4" },
              ]),
            )
          : g.session.evaluations,
    },
  }));
  await seed(page, games);
  const result = await page.evaluate(async (count) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const legacy = api.libraryRows(await api.listSavedGames(), []);
    const hash = async (key: string) =>
      [
        ...new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
        ),
      ]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    const digest = async (rows) => Promise.all(rows.map((r) => hash(r.id)));
    const source = "PGN import";
    const all = legacy.filter((r) => r.source === source);
    const query = { source, order: "played" };
    const filteredQuery = { source, order: "oldest", collection: "b" };
    const recent = (r) => r.saved.session.updatedAt || r.date;
    const expected = all
      .filter((r) => r.saved.collections.includes("b"))
      .sort((a, b) => recent(a) - recent(b));
    const sortedAll = all
      .slice()
      .sort((a, b) => b.date - a.date || recent(b) - recent(a));
    const signal = new AbortController().signal;
    const originalGet = IDBObjectStore.prototype.get,
      originalAll = IDBObjectStore.prototype.getAll,
      originalOpen = IDBObjectStore.prototype.openCursor,
      originalIndex = IDBIndex.prototype.openCursor;
    let originalReads = 0,
      locatorReads = 0,
      unboundedReads = 0,
      cursorReads = 0;
    const perTx = new Map<IDBTransaction, number>();
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "games") originalReads++;
      if (this.name === "library-index-locators") locatorReads++;
      return originalGet.call(this, key);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      unboundedReads++;
      return originalAll.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function (...args) {
      unboundedReads++;
      return originalOpen.apply(this, args);
    };
    IDBIndex.prototype.openCursor = function (...args) {
      const tx = this.objectStore.transaction,
        r = originalIndex.apply(this, args);
      r.addEventListener("success", () => {
        if (r.result) {
          cursorReads++;
          perTx.set(tx, (perTx.get(tx) || 0) + 1);
        }
      });
      return r;
    };
    let summaries,
      selection,
      filteredExport,
      selectedExport,
      emptyExport,
      invalid,
      limited,
      readBefore,
      readAfter,
      measure,
      byteLimited;
    try {
      const begin = performance.now();
      const totals = await Promise.all(
        ["PGN import", "Chess.com", "ChessLens"].map((source) =>
          api.summarizeIndexPrototypeQuery(
            db,
            { source, order: "played" },
            signal,
          ),
        ),
      );
      const allSelection = await api.summarizeIndexPrototypeQuery(
        db,
        query,
        signal,
        true,
      );
      const filtered = await api.summarizeIndexPrototypeQuery(
        db,
        filteredQuery,
        signal,
        true,
      );
      const sparse = await api.summarizeIndexPrototypeQuery(
        db,
        { ...query, search: "Synthetic 00000" },
        signal,
        true,
      );
      const empty = await api.summarizeIndexPrototypeQuery(
        db,
        { ...query, search: "unmatched fixture" },
        signal,
        true,
      );
      const emptyCollection = await api.summarizeIndexPrototypeQuery(
        db,
        { ...query, collection: "" },
        signal,
      );
      const reviewed = await api.summarizeIndexPrototypeQuery(
        db,
        { ...query, review: "analysed" },
        signal,
      );
      measure = Math.round(performance.now() - begin);
      if (
        !allSelection.available ||
        !filtered.available ||
        !sparse.available ||
        !empty.available
      )
        throw Error("summary unavailable");
      const selectedKeys =
        count === 97
          ? [
              ...filtered.keys,
              ...sparse.keys,
              allSelection.keys.at(-1),
              filtered.keys[0],
            ]
          : [
              allSelection.keys[0],
              allSelection.keys[Math.floor(allSelection.keys.length / 2)],
              allSelection.keys.at(-1),
              ...sparse.keys,
              allSelection.keys[0],
            ];
      const expectedKeys = new Set(selectedKeys);
      const selectedExpected = [];
      for (const r of all) {
        const key = await hash(r.id);
        if (expectedKeys.has(key)) selectedExpected.push(r);
      }
      const ordered = await api.orderIndexPrototypeSelection(
        db,
        source,
        state,
        selectedKeys,
        signal,
      );
      invalid = await Promise.all([
        api.orderIndexPrototypeSelection(
          db,
          source,
          state,
          ["0".repeat(64)],
          signal,
        ),
        api.orderIndexPrototypeSelection(
          db,
          source,
          state,
          [await hash(legacy.find((r) => r.source === "Chess.com").id)],
          signal,
        ),
        api.orderIndexPrototypeSelection(db, source, state, ["bad"], signal),
      ]);
      limited = await api.orderIndexPrototypeSelection(
        db,
        source,
        state,
        Array(25001).fill(selectedKeys[0]),
        signal,
      );
      readBefore = {
        originalReads,
        locatorReads,
        unboundedReads,
        cursorReads,
        max: Math.max(0, ...perTx.values()),
      };
      summaries = {
        totals,
        allSelection,
        filtered,
        sparse,
        empty,
        emptyCollection,
        reviewed,
        expectedTotals: ["PGN import", "Chess.com", "ChessLens"].map(
          (s) => legacy.filter((r) => r.source === s).length,
        ),
        allKeys: await digest(sortedAll),
        filteredKeys: await digest(expected),
        reviewedCount: all.filter(
          (r) =>
            Object.keys(r.saved.session.evaluations).length >=
            api.reviewPositionCount(r.pgn),
        ).length,
        sparseKeys: await digest(
          sortedAll.filter((r) => r.players.includes("Synthetic 00000")),
        ),
      };
      selection = { ordered, expected: await digest(selectedExpected) };
      // Explicit selection must export legacy allRows order, not selected
      // insertion order or the active oldest/played filter order.
      const selected = await api.prepareIndexPrototypePgn(
        db,
        { mode: "selected", source, keys: selectedKeys, fence: state },
        signal,
      );
      const exportQuery =
        count === 97 ? filteredQuery : { ...query, search: "Synthetic 00000" };
      const filteredFile = await api.prepareIndexPrototypePgn(
        db,
        { mode: "filtered", query: exportQuery, fence: state },
        signal,
      );
      const emptyFile = await api.prepareIndexPrototypePgn(
        db,
        {
          mode: "filtered",
          query: { ...query, search: "unmatched fixture" },
          fence: state,
        },
        signal,
      );
      if (
        !selected.available ||
        !filteredFile.available ||
        !emptyFile.available
      )
        throw Error("export unavailable");
      selectedExport = {
        count: selected.count,
        type: selected.blob.type,
        exact:
          (await selected.blob.text()) ===
          selectedExpected.map((r) => r.pgn).join("\n\n"),
      };
      const filteredExpected =
        count === 97
          ? expected
          : sortedAll.filter((r) => r.players.includes("Synthetic 00000"));
      filteredExport = {
        count: filteredFile.count,
        type: filteredFile.blob.type,
        exact:
          (await filteredFile.blob.text()) ===
          filteredExpected.map((r) => r.pgn).join("\n\n"),
      };
      emptyExport = { count: emptyFile.count, size: emptyFile.blob.size };
      readAfter = {
        originalReads,
        locatorReads,
        unboundedReads,
        max: Math.max(...perTx.values()),
      };
      // First PGN fits, second cannot. No partial download/Blob may leak.
      byteLimited = await api.prepareIndexPrototypePgn(
        db,
        {
          mode: "selected",
          source,
          keys: selectedKeys,
          fence: state,
        },
        signal,
        new Blob([selectedExpected[0].pgn]).size,
      );
    } finally {
      IDBObjectStore.prototype.get = originalGet;
      IDBObjectStore.prototype.getAll = originalAll;
      IDBObjectStore.prototype.openCursor = originalOpen;
      IDBIndex.prototype.openCursor = originalIndex;
      db.close();
    }
    return {
      summaries,
      selection,
      selectedExport,
      filteredExport,
      emptyExport,
      invalid,
      limited,
      readBefore,
      readAfter,
      measure,
      byteLimited,
    };
  }, count);
  const s = result.summaries;
  expect(s.totals.map((t) => t.total)).toEqual(s.expectedTotals);
  expect(
    s.totals.every(
      (t) =>
        t.available &&
        t.matched === t.total &&
        t.readRows === 0 &&
        t.steps === 0,
    ),
  ).toBe(true);
  expect(s.allSelection).toMatchObject({
    available: true,
    total: s.expectedTotals[0],
    matched: s.allKeys.length,
    keys: s.allKeys,
  });
  expect(s.allSelection.matched).toBeGreaterThan(30);
  expect(s.filtered).toMatchObject({
    available: true,
    matched: s.filteredKeys.length,
    keys: s.filteredKeys,
  });
  expect(s.sparse).toMatchObject({
    available: true,
    matched: 1,
    keys: s.sparseKeys,
  });
  expect(s.empty).toMatchObject({
    available: true,
    matched: 0,
    keys: [],
    readRows: s.expectedTotals[0],
  });
  expect(s.emptyCollection).toMatchObject({
    available: true,
    matched: 0,
    readRows: s.expectedTotals[0],
  });
  expect(s.reviewed).toMatchObject({
    available: true,
    matched: s.reviewedCount,
  });
  expect(result.selection.ordered).toMatchObject({
    available: true,
    keys: result.selection.expected,
    count: result.selection.expected.length,
  });
  for (const invalid of result.invalid)
    expect(invalid).toEqual({ available: false, reason: "invalid-selection" });
  expect(result.limited).toEqual({
    available: false,
    reason: "selection-limit",
  });
  expect(result.readBefore).toMatchObject({
    originalReads: 0,
    locatorReads: 0,
    unboundedReads: 0,
  });
  expect(result.readBefore.max).toBeLessThanOrEqual(30);
  expect(result.selectedExport).toMatchObject({
    count: result.selection.expected.length,
    type: "application/x-chess-pgn",
    exact: true,
  });
  expect(result.filteredExport).toMatchObject({
    count: count === 97 ? s.filteredKeys.length : 1,
    type: "application/x-chess-pgn",
    exact: true,
  });
  expect(result.emptyExport).toEqual({ count: 0, size: 0 });
  expect(result.readAfter).toMatchObject({
    originalReads: result.selectedExport.count + result.filteredExport.count,
    locatorReads: result.selectedExport.count + result.filteredExport.count,
    unboundedReads: 0,
  });
  expect(result.readAfter.max).toBeLessThanOrEqual(30);
  expect(result.byteLimited).toEqual({
    available: false,
    reason: "export-limit",
  });
  console.info(
    "[index-count-select]",
    count,
    "games",
    result.readBefore.cursorReads,
    "metadata deliveries",
    result.measure,
    "ms summaries/selection setup",
    result.readAfter.originalReads,
    "explicit export reads",
  );
});

test("counts and exports are cancelled or stale without returning a partial count or blob", async ({
  page,
  context,
}) => {
  const games = fixtures(97);
  await seed(page, games);
  const other = await context.newPage();
  await openFixture(other);
  const initial = await page.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const query = { source: "PGN import", order: "played" };
    const sig = new AbortController().signal;
    const expected = await api.summarizeIndexPrototypeQuery(
      db,
      query,
      sig,
      true,
    );
    const cancelCount = new AbortController();
    const open = IDBIndex.prototype.openCursor;
    IDBIndex.prototype.openCursor = function (...args) {
      const r = open.apply(this, args);
      r.addEventListener("success", () => cancelCount.abort(), { once: true });
      return r;
    };
    let countAbort = "";
    try {
      await api.summarizeIndexPrototypeQuery(
        db,
        query,
        cancelCount.signal,
        true,
      );
    } catch (e) {
      countAbort = e.name;
    } finally {
      IDBIndex.prototype.openCursor = open;
    }
    // Queue a genuine atomic old-compatible writer after first query cursor
    // starts; overlapping transactions serialize before the next batch.
    let write: Promise<void> | undefined;
    IDBIndex.prototype.openCursor = function (...args) {
      const r = open.apply(this, args);
      if (!write) {
        const t = db.transaction(["games", "sessions"], "readwrite");
        t.objectStore("games").put({ ...g, name: "Concurrent count update" });
        t.objectStore("sessions").put(
          { kind: "library-revision-v1", token: "8".repeat(32) },
          "library-revision-v1",
        );
        write = new Promise<void>((resolve, reject) => {
          t.oncomplete = () => resolve();
          t.onabort = () => reject(t.error);
        });
      }
      return r;
    };
    let staleCount;
    try {
      staleCount = await api.summarizeIndexPrototypeQuery(db, query, sig, true);
      await write;
    } finally {
      IDBIndex.prototype.openCursor = open;
    }
    const staleExport = await api.prepareIndexPrototypePgn(
      db,
      {
        mode: "selected",
        source: query.source,
        keys: expected.keys,
        fence: state,
      },
      sig,
    );
    state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const fresh = await api.summarizeIndexPrototypeQuery(db, query, sig, true);
    const cancelExport = new AbortController();
    const digest = crypto.subtle.digest,
      real = digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...args) => {
      cancelExport.abort();
      return real(...args);
    };
    let exportAbort = "";
    try {
      await api.prepareIndexPrototypePgn(
        db,
        {
          mode: "selected",
          source: query.source,
          keys: fresh.keys.slice(0, 2),
          fence: state,
        },
        cancelExport.signal,
      );
    } catch (e) {
      exportAbort = e.name;
    } finally {
      crypto.subtle.digest = digest;
    }
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    (window as any).__release = release;
    (window as any).__hashStarted = false;
    let once = false;
    crypto.subtle.digest = async (...args) => {
      if (!once) {
        once = true;
        (window as any).__hashStarted = true;
        await hold;
      }
      return real(...args);
    };
    (window as any).__db = db;
    (window as any).__pending = api
      .prepareIndexPrototypePgn(
        db,
        {
          mode: "selected",
          source: query.source,
          keys: fresh.keys.slice(0, 1),
          fence: state,
        },
        sig,
      )
      .finally(() => (crypto.subtle.digest = digest));
    return { countAbort, exportAbort, staleCount, staleExport };
  }, games[0]);
  expect(initial.countAbort).toBe("AbortError");
  expect(initial.exportAbort).toBe("AbortError");
  expect(initial.staleCount).toEqual({
    available: false,
    reason: "incomplete-or-stale",
  });
  expect(initial.staleExport).toEqual({
    available: false,
    reason: "incomplete-or-stale",
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__hashStarted))
    .toBe(true);
  await other.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    await api.saveGame(g.session, "Changed after export read");
  }, games[3]);
  const result = await page.evaluate(async () => {
    (window as any).__release();
    const stale = await (window as any).__pending;
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = (window as any).__db;
    const repaired = await api.repairIndexPrototype(db);
    const fresh = await api.summarizeIndexPrototypeQuery(
      db,
      { source: "PGN import", order: "played" },
      new AbortController().signal,
      true,
    );
    db.close();
    return { stale, repaired, fresh };
  });
  expect(result.stale).toEqual({
    available: false,
    reason: "incomplete-or-stale",
  });
  expect(result.repaired).toMatchObject({ applied: true, readRecords: 1 });
  expect(result.fresh).toMatchObject({
    available: true,
    matched: 33,
    total: 33,
  });
  await other.close();
});

test("explicit selection spanning more than 30 saved rows uses bounded metadata gets in legacy order", async ({
  page,
}) => {
  const games = fixtures(97);
  await seed(page, games);
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const source = "PGN import",
      signal = new AbortController().signal;
    const expected = api
      .libraryRows(await api.listSavedGames(), [])
      .filter((r) => r.source === source);
    const summary = await api.summarizeIndexPrototypeQuery(
      db,
      { source, order: "oldest" },
      signal,
      true,
    );
    const hash = async (key) =>
      [
        ...new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
        ),
      ]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    const oracle = await Promise.all(expected.map((r) => hash(r.id)));
    const get = IDBObjectStore.prototype.get;
    const counts = new Map<IDBTransaction, number>();
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "games" || this.name === "library-index-locators")
        throw Error("selection read original");
      if (this.name === "library-index-metadata")
        counts.set(this.transaction, (counts.get(this.transaction) || 0) + 1);
      return get.call(this, key);
    };
    let ordered;
    try {
      ordered = await api.orderIndexPrototypeSelection(
        db,
        source,
        state,
        [...summary.keys].reverse().concat(summary.keys[0]),
        signal,
      );
    } finally {
      IDBObjectStore.prototype.get = get;
      db.close();
    }
    return { ordered, oracle, gets: [...counts.values()] };
  });
  expect(result.ordered).toMatchObject({
    available: true,
    count: 33,
    keys: result.oracle,
  });
  expect(result.gets).toEqual([30, 3]);
});

test("joined metadata pages preserve legacy play and saved identity, clock checks, order and filters", async ({
  page,
}) => {
  await seed(page, fixtures(97));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const now = 1700000020000;
    const seedReview = (await api.listSavedGames())[0];
    const play = (id, extra = {}) => ({
      ...api.newPlaySession(),
      id,
      createdAt: now - 6000,
      updatedAt: now - 5000,
      ...extra,
    });
    const played = Array.from({ length: 34 }, (_, i) =>
      play("play-" + String(i).padStart(2, "0"), {
        moves: ["e2e4", "e7e5"],
        updatedAt: now - 5000 - (i % 3),
      }),
    );
    played[0] = play("exact-title", {
      moves: ["e2e4", "e7e5"],
      title: "Player title",
    });
    played[1] = play("exact-review", { moves: ["d2d4", "d7d5"] });
    // Old untagged play records can share a PGN; both have their own identity.
    played[2] = play("old-a", { taggedPgn: false, moves: ["e2e4", "e7e5"] });
    played[3] = play("old-b", { taggedPgn: false, moves: ["e2e4", "e7e5"] });
    played[4] = {
      ...api.newPlaySession(undefined, "w", undefined, 180000, 2000),
      id: "timeout",
      createdAt: now - 200000,
      updatedAt: now - 200000,
      clock: {
        initialMs: 180000,
        incrementMs: 2000,
        remaining: { w: 180000, b: 180000 },
        startedAt: now - 200000,
      },
    };
    played[5] = play("practice", {
      sessionType: "position-practice",
      practiceSource: {
        kind: "opening",
        label: "Italian Game",
        openingId: "italian",
        mode: "study",
        ply: 2,
      },
    });
    played[6] = {
      ...api.newPlaySession(undefined, "w", undefined, 180000, 2000),
      id: "checkpoint-change",
      createdAt: now - 10000,
      updatedAt: now - 10000,
      clock: {
        initialMs: 180000,
        incrementMs: 2000,
        remaining: { w: 180000, b: 180000 },
        startedAt: now - 10000,
      },
    };
    for (let i = 0; i < played.length; i++)
      played[i] = await api.savePlaySession(played[i]);
    // Checkpoint expires white; listPlaySessions freezes at this checkpoint.
    api.checkpointPlayClocks(played[4], now);
    const review = (s, name, source, collections, pgn = api.playPgn(s)) => ({
      ...seedReview,
      id: pgn,
      name,
      collections,
      sourceUrl: undefined,
      playedAt: now - 5000,
      session: {
        ...seedReview.session,
        pgn,
        ply: 0,
        evaluations: {},
        source,
        sessionType: undefined,
        updatedAt: now - 5000,
      },
    });
    const effective = await api.listPlaySessions();
    const timeout = api.settlePlayTimeout(
      effective.find((x) => x.id === "timeout"),
      now,
    );
    const extras = [
      review(played[0], "Review title", "pgn", ["a"]),
      review(played[1], "Review only title", "chesscom", ["b"]),
      review(played[2], "Shared untagged review", "pgn", ["a", "b"]),
      review(timeout, "Expired review", "chesscom", ["b"]),
      // Not the current PGN, but references an existing play ID.
      review(
        played[0],
        "Stale review",
        "chesscom",
        ["a"],
        api.playPgn({ ...played[0], moves: ["e2e4"] }),
      ),
      review(
        played[1],
        "Stale import",
        "pgn",
        ["b"],
        api.playPgn({ ...played[1], moves: ["d2d4"] }),
      ),
      // An orphan ChessLensId must remain visible if the Play record is absent.
      review(play("orphan", { moves: ["e2e4"] }), "Orphan survives", "pgn", [
        "a",
      ]),
    ];
    extras[1].session.evaluations = Object.fromEntries(
      Array.from({ length: api.reviewPositionCount(extras[1].id) }, (_, i) => [
        i,
        { cp: 0, depth: 12, best: "e2e4" },
      ]),
    );
    // Seed exact legacy keys and source membership before the explicit upgrade.
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const t = raw.transaction("games", "readwrite");
      for (const x of extras) t.objectStore("games").put(x);
      t.oncomplete = () => resolve();
      t.onabort = () => reject(t.error);
    });
    raw.close();
    const saved = await api.listSavedGames();
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const old = api.libraryRows(saved, await api.listPlaySessions(), now);
    const hash = async (s) => (await api.fixtureDigest(s)).hash; // fixtureDigest hashes JSON; use raw hash for ids below
    const keyHash = async (s) =>
      [
        ...new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
        ),
      ]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    const expected = async (q) =>
      Promise.all(
        old
          .filter(
            (r) =>
              r.source === q.source &&
              [
                r.players,
                r.title,
                r.h.ECO,
                r.h.Event,
                r.play?.options.engine.name,
              ]
                .join(" ")
                .toLowerCase()
                .includes((q.search ?? "").trim().toLowerCase()) &&
              (!q.type || q.type === r.type) &&
              (!q.status || q.status === r.status) &&
              (!q.result || q.result === r.result) &&
              (!q.control || q.control === r.control) &&
              (q.dateFrom === undefined || r.date >= q.dateFrom) &&
              (!q.collection ||
                q.collection === "all" ||
                r.saved?.collections?.includes(q.collection)) &&
              (!q.review ||
                q.review === "all" ||
                (!!r.saved &&
                  Object.keys(r.saved.session.evaluations).length >=
                    api.reviewPositionCount(r.pgn)) ===
                  (q.review === "analysed")),
          )
          .sort((a, b) => {
            const ar = a.saved?.session.updatedAt || a.date,
              br = b.saved?.session.updatedAt || b.date;
            return q.order === "played"
              ? b.date - a.date || br - ar
              : q.order === "oldest"
                ? ar - br
                : br - ar;
          })
          .map(async (r) => ({
            identity: r.play ? r.id : await keyHash(r.id),
            savedKeyHash: r.saved ? await keyHash(r.saved.id) : undefined,
            savedRecordHash: r.saved ? await hash(r.saved) : undefined,
            title: r.title,
            players: r.players,
            status: r.status,
            result: r.result,
            date: r.date,
            type: r.type,
            control: r.control,
            collections: r.saved?.collections ?? [],
            engine: r.play?.options.engine.name,
          })),
      );
    const queries = [
      ...["ChessLens", "PGN import", "Chess.com"].flatMap((source) =>
        ["played", "recent", "oldest"].map((order) => ({ source, order })),
      ),
      { source: "ChessLens", order: "played", search: "stockfish" },
      {
        source: "ChessLens",
        order: "recent",
        status: "Completed",
        result: "0-1",
        control: "3+2",
      },
      { source: "ChessLens", order: "oldest", type: "Position practice" },
      { source: "ChessLens", order: "played", collection: "b" },
      { source: "PGN import", order: "recent", search: "orphan" },
      { source: "Chess.com", order: "played", review: "analysed" },
      { source: "ChessLens", order: "played", dateFrom: now + 1 },
      { source: "ChessLens", order: "played", review: "analysed" },
    ];
    const oracle = await Promise.all(queries.map(expected));
    let allowExport = false,
      explicitOriginals = 0,
      playSnapshots = 0,
      originalReads = 0,
      metadataGets = 0,
      maxGets = 0,
      maxCursorRows = 0;
    const get = IDBObjectStore.prototype.get,
      getAll = IDBObjectStore.prototype.getAll,
      open = IDBIndex.prototype.openCursor,
      storeOpen = IDBObjectStore.prototype.openCursor;
    let abortNextOriginal: AbortController | null = null;
    const getCounts = new Map(),
      cursorCounts = new Map();
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "games" || this.name === "library-index-locators") {
        if (!allowExport) {
          originalReads++;
          throw Error("Original read during joined list or summary");
        }
        if (this.name === "games") {
          explicitOriginals++;
          if (abortNextOriginal) {
            abortNextOriginal.abort();
            abortNextOriginal = null;
          }
        }
      }
      if (this.name === "library-index-metadata") {
        metadataGets++;
        const n = (getCounts.get(this.transaction) || 0) + 1;
        getCounts.set(this.transaction, n);
        maxGets = Math.max(maxGets, n);
      }
      return get.call(this, key);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (
        this.name !== "sessions" ||
        this.transaction.db.name !== "chesslens-play"
      )
        throw Error("Full saved read during join");
      playSnapshots++;
      return getAll.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function () {
      throw Error("Unexpected store cursor");
    };
    let changeCheckpoint = false;
    let abortNextScan: AbortController | null = null;
    IDBIndex.prototype.openCursor = function (...args) {
      if (abortNextScan) {
        abortNextScan.abort();
        abortNextScan = null;
      }
      if (changeCheckpoint) {
        changeCheckpoint = false;
        api.checkpointPlayClocks(played[6], now);
      }
      const request = open.apply(this, args),
        tx = this.objectStore.transaction;
      request.addEventListener("success", () => {
        if (request.result) {
          const n = (cursorCounts.get(tx) || 0) + 1;
          cursorCounts.set(tx, n);
          maxCursorRows = Math.max(maxCursorRows, n);
        }
      });
      return request;
    };
    const actual = [],
      pages = [],
      counts = [];
    let firstCursor;
    try {
      for (const q of queries) {
        const rows = [];
        let cursor = null,
          n = 0;
        do {
          const next = await api.readJoinedIndexPrototypePage(
            db,
            q,
            now,
            cursor,
            new AbortController().signal,
          );
          if (!next.available) throw Error("Unexpected stale join");
          if (next.rows.length > 30) throw Error("Page exceeded limit");
          rows.push(...next.rows);
          cursor = next.cursor;
          n++;
          if (q === queries[0] && n === 1) firstCursor = cursor;
          if (n > 20) throw Error("Cursor failed to progress");
        } while (cursor);
        actual.push(
          rows.map((r) => ({
            identity: r.identity,
            savedKeyHash: r.savedKeyHash,
            savedRecordHash: r.savedRecordHash,
            title: r.title,
            players: r.players,
            status: r.status,
            result: r.result,
            date: r.date,
            type: r.type,
            control: r.control,
            collections: r.collections,
            engine: r.engine,
          })),
        );
        pages.push(n);
        counts.push(rows.length);
      }
      const legacyIds = await Promise.all(
        old.map(async (r) => (r.play ? r.id : await keyHash(r.id))),
      );
      const pgns = new Map(legacyIds.map((id, i) => [id, old[i].pgn]));
      const sig = () => new AbortController().signal;
      const summaries = [];
      for (let i = 0; i < queries.length; i++) {
        const q = queries[i],
          before = playSnapshots;
        const summary = await api.summarizeJoinedIndexPrototypeQuery(
          db,
          q,
          now,
          sig(),
          true,
        );
        if (!summary.available || playSnapshots - before !== 2)
          throw Error("Summary must use exactly two Play snapshots");
        const sourceRows = old.filter((r) => r.source === q.source);
        const reviewed = sourceRows.filter(
          (r) =>
            r.saved &&
            Object.keys(r.saved.session.evaluations).length >=
              api.reviewPositionCount(r.pgn),
        ).length;
        const expectedKeys = oracle[i].map((r) => r.identity);
        if (
          JSON.stringify(summary.keys) !== JSON.stringify(expectedKeys) ||
          summary.matched !== expectedKeys.length ||
          summary.total !== sourceRows.length ||
          summary.reviewed !== reviewed ||
          JSON.stringify(summary.controls) !==
            JSON.stringify(
              [...new Set(sourceRows.map((r) => r.control))].sort(),
            )
        )
          throw Error(
            "Joined summary differs from legacy: " + JSON.stringify(q),
          );
        summaries.push(summary);
      }
      const snapshot = summaries[0].snapshot;
      const selected = [...summaries[0].keys.slice(0, 40)].reverse();
      selected.push(selected[0]);
      const expectedSelected = legacyIds.filter((id) => selected.includes(id));
      const ordered = await api.orderJoinedIndexPrototypeSelection(
        db,
        snapshot,
        "ChessLens",
        selected,
        sig(),
      );
      if (
        !ordered.available ||
        JSON.stringify(ordered.keys) !== JSON.stringify(expectedSelected)
      )
        throw Error("Legacy explicit selection mismatch");
      const invalid = [];
      for (const keys of [
        [summaries[3].keys[0]],
        ["play:missing"],
        ["0".repeat(64)],
        [await keyHash(extras[0].id)],
      ]) {
        invalid.push(
          await api.orderJoinedIndexPrototypeSelection(
            db,
            snapshot,
            "ChessLens",
            keys,
            sig(),
          ),
        );
      }
      const overCap = await api.orderJoinedIndexPrototypeSelection(
        db,
        snapshot,
        "ChessLens",
        Array(25001).fill(selected[0]),
        sig(),
      );
      allowExport = true;
      const openedIds = [
        "play:exact-title",
        "play:exact-review",
        "play:old-a",
        "play:old-b",
        "play:timeout",
        "play:practice",
        summaries[3].keys[0],
      ];
      for (const id of openedIds) {
        const legacy = old[legacyIds.indexOf(id)];
        const before = explicitOriginals;
        const opened = await api.readJoinedIndexPrototypeGame(
          db,
          snapshot,
          legacy.source,
          id,
          sig(),
        );
        if (
          !opened.available ||
          opened.pgn !== legacy.pgn ||
          JSON.stringify(opened.play) !== JSON.stringify(legacy.play) ||
          JSON.stringify(opened.saved) !== JSON.stringify(legacy.saved) ||
          explicitOriginals - before !== (legacy.saved ? 1 : 0)
        )
          throw Error("Opened game differs from legacy " + id);
      }
      let expectedOriginals = explicitOriginals;
      for (const i of [0, 1, 2, 3, 6, 9, 12, 13, 15, 16]) {
        const before = playSnapshots,
          keys = summaries[i].keys;
        const exp = await api.prepareJoinedIndexPrototypePgn(
          db,
          { mode: "filtered", query: queries[i], snapshot },
          sig(),
        );
        if (
          !exp.available ||
          exp.count !== keys.length ||
          (await exp.blob.text()) !==
            keys.map((k) => pgns.get(k)).join("\n\n") ||
          playSnapshots - before !== 2
        )
          throw Error("Filtered export mismatch " + i);
        expectedOriginals += keys.filter((k) => !k.startsWith("play:")).length;
      }
      const chosen = await api.prepareJoinedIndexPrototypePgn(
        db,
        { mode: "selected", source: "ChessLens", keys: selected, snapshot },
        sig(),
      );
      if (
        !chosen.available ||
        chosen.count !== expectedSelected.length ||
        (await chosen.blob.text()) !==
          expectedSelected.map((k) => pgns.get(k)).join("\n\n")
      )
        throw Error("Selected export mismatch");
      expectedOriginals += expectedSelected.filter(
        (k) => !k.startsWith("play:"),
      ).length;
      if (explicitOriginals !== expectedOriginals)
        throw Error(
          "Unexpected original reads: " +
            explicitOriginals +
            " vs " +
            expectedOriginals,
        );
      const limited = await api.prepareJoinedIndexPrototypePgn(
        db,
        {
          mode: "selected",
          source: "ChessLens",
          keys: [selected[0]],
          snapshot,
        },
        sig(),
        0,
      );
      abortNextOriginal = new AbortController();
      const abortExport = await api
        .prepareJoinedIndexPrototypePgn(
          db,
          {
            mode: "selected",
            source: "PGN import",
            keys: [summaries[3].keys[0]],
            snapshot,
          },
          abortNextOriginal.signal,
        )
        .then(
          () => false,
          (e) => e.name === "AbortError",
        );
      allowExport = false;
      abortNextScan = new AbortController();
      const aborted = await api
        .summarizeJoinedIndexPrototypeQuery(
          db,
          queries[0],
          now,
          abortNextScan.signal,
          true,
        )
        .then(
          () => false,
          (e) => e.name === "AbortError",
        );
      const wrongQuery = await api.readJoinedIndexPrototypePage(
        db,
        queries[1],
        now,
        firstCursor,
        new AbortController().signal,
      );
      const wrongTime = await api.readJoinedIndexPrototypePage(
        db,
        queries[0],
        now + 1,
        firstCursor,
        new AbortController().signal,
      );
      changeCheckpoint = true;
      const staleSummary = await api.summarizeJoinedIndexPrototypeQuery(
        db,
        queries[0],
        now,
        sig(),
        true,
      );
      const staleExport = await api.prepareJoinedIndexPrototypePgn(
        db,
        { mode: "selected", source: "ChessLens", keys: selected, snapshot },
        sig(),
      );
      api.checkpointPlayClocks(played[6], now - 1000);
      const beforeExport = await api.summarizeJoinedIndexPrototypeQuery(
        db,
        queries[13],
        now,
        sig(),
      );
      if (!beforeExport.available) throw Error("Expected fresh summary");
      allowExport = true;
      changeCheckpoint = true;
      const staleDuringExport = await api.prepareJoinedIndexPrototypePgn(
        db,
        {
          mode: "filtered",
          query: queries[13],
          snapshot: beforeExport.snapshot,
        },
        sig(),
      );
      allowExport = false;
      api.checkpointPlayClocks(played[6], now - 1000);
      changeCheckpoint = true;
      const checkpointChanged = await api.readJoinedIndexPrototypePage(
        db,
        queries[0],
        now,
        null,
        new AbortController().signal,
      );
      const fresh = await api.readJoinedIndexPrototypePage(
        db,
        queries[0],
        now,
        null,
        new AbortController().signal,
      );
      if (!fresh.available || !fresh.cursor)
        throw Error("Expected refreshed cursor");
      // Same-tab rename does not increment Play revision; snapshot must still reject.
      await api.renamePlaySession("exact-title", "Renamed after page");
      const changed = await api.readJoinedIndexPrototypePage(
        db,
        queries[0],
        now,
        fresh.cursor,
        new AbortController().signal,
      );
      return {
        checkpointChanged,
        invalid,
        overCap,
        limited,
        aborted,
        staleSummary,
        staleExport,
        staleDuringExport,
        abortExport,
        expectedOriginals,
        actual,
        oracle,
        pages,
        counts,
        originalReads,
        metadataGets,
        maxGets,
        maxCursorRows,
        wrongQuery,
        wrongTime,
        changed,
        timeout: old.find((r) => r.id === "play:timeout")?.result,
        matched: old.filter((r) => r.play && r.saved).length,
      };
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.getAll = getAll;
      IDBObjectStore.prototype.openCursor = storeOpen;
      IDBIndex.prototype.openCursor = open;
      db.close();
    }
  });
  expect(result.actual).toEqual(result.oracle);
  expect(result.aborted).toBe(true);
  expect(result.abortExport).toBe(true);
  expect(result.expectedOriginals).toBeGreaterThan(0);
  for (const failure of result.invalid)
    expect(failure).toEqual({ available: false, reason: "invalid-selection" });
  expect(result.overCap).toEqual({
    available: false,
    reason: "selection-limit",
  });
  expect(result.limited).toEqual({ available: false, reason: "export-limit" });
  for (const failure of [
    result.staleSummary,
    result.staleExport,
    result.staleDuringExport,
  ])
    expect(failure).toEqual({
      available: false,
      reason: "incomplete-or-stale",
    });
  expect(result.pages[0]).toBeGreaterThan(1);
  expect(result.matched).toBe(5);
  expect(result.oracle[13]).toHaveLength(1);
  expect(result.oracle[13][0].title).toBe("Orphan survives");
  expect(result.oracle[16].map((r) => r.identity)).toEqual([
    "play:exact-review",
  ]);
  const allSources = [0, 3, 6].flatMap((i) => result.oracle[i]);
  expect(
    allSources.some((r) => ["Stale review", "Stale import"].includes(r.title)),
  ).toBe(false);
  expect(result.timeout).toBe("0-1");
  expect(result.originalReads).toBe(0);
  expect(result.maxGets).toBe(30);
  expect(result.maxCursorRows).toBeLessThanOrEqual(30);
  for (const x of [
    result.wrongQuery,
    result.wrongTime,
    result.changed,
    result.checkpointChanged,
  ])
    expect(x).toEqual({ available: false, reason: "incomplete-or-stale" });
  console.log("joined metadata fixture", {
    counts: result.counts,
    pages: result.pages,
    maxGets: result.maxGets,
    maxCursorRows: result.maxCursorRows,
    originalReads: result.originalReads,
    explicitVerifiedOriginalReads: result.expectedOriginals,
  });
});

test("joined index reads first two pages from a large saved library and rejects a changed saved generation", async ({
  page,
  context,
}) => {
  const count = Number(process.env.CHESSLENS_JOIN_RECORDS || "97");
  expect([97, 10000]).toContain(count);
  if (count === 10000) test.setTimeout(300000);
  await seed(page, fixtures(count));
  const first = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const now = 1700000020000;
    const p = await api.savePlaySession({
      ...api.newPlaySession(),
      id: "recent-play",
      moves: ["e2e4", "e7e5"],
      createdAt: now - 10,
      updatedAt: now,
    });
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const source = "ChessLens",
      order = "played",
      q = { source, order };
    const saved = await api.listSavedGames();
    const rows = api
      .libraryRows(saved, await api.listPlaySessions(), now)
      .filter((r) => r.source === source)
      .sort(
        (a, b) =>
          b.date - a.date ||
          (b.saved?.session.updatedAt || b.date) -
            (a.saved?.session.updatedAt || a.date),
      );
    const ids = await Promise.all(
      rows.map(async (r) =>
        r.play
          ? r.id
          : [
              ...new Uint8Array(
                await crypto.subtle.digest(
                  "SHA-256",
                  new TextEncoder().encode(r.id),
                ),
              ),
            ]
              .map((n) => n.toString(16).padStart(2, "0"))
              .join(""),
      ),
    );
    const get = IDBObjectStore.prototype.get,
      all = IDBObjectStore.prototype.getAll,
      open = IDBObjectStore.prototype.openCursor;
    let original = 0,
      playSnapshots = 0;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "games" || this.name === "library-index-locators") {
        original++;
        throw Error("Original read during join");
      }
      return get.call(this, key);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.transaction.db.name !== "chesslens-play")
        throw Error("All saved read during join");
      playSnapshots++;
      return all.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function () {
      throw Error("Original cursor during join");
    };
    try {
      const start = performance.now();
      const first = await api.readJoinedIndexPrototypePage(
        db,
        q,
        now,
        null,
        new AbortController().signal,
      );
      if (!first.available || !first.cursor)
        throw Error("First page unavailable");
      const second = await api.readJoinedIndexPrototypePage(
        db,
        q,
        now,
        first.cursor,
        new AbortController().signal,
      );
      if (!second.available) throw Error("Second page unavailable");
      const elapsed = Math.round(performance.now() - start);
      const readsBefore = playSnapshots;
      const summaryStart = performance.now();
      const summary = await api.summarizeJoinedIndexPrototypeQuery(
        db,
        q,
        now,
        new AbortController().signal,
        true,
      );
      const summaryMs = Math.round(performance.now() - summaryStart);
      if (
        !summary.available ||
        summary.total !== rows.length ||
        summary.matched !== rows.length ||
        JSON.stringify(summary.keys) !== JSON.stringify(ids) ||
        playSnapshots - readsBefore !== 2
      )
        throw Error("Large joined summary differs from oracle");

      return {
        q,
        now,
        first,
        second,
        ids: ids.slice(0, 60),
        original,
        elapsed,
        summaryMs,
        summaryRows: summary.readRows,
        summaryTotal: summary.total,
        replace: { ...saved[0], name: "Updated by other tab" },
      };
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.getAll = all;
      IDBObjectStore.prototype.openCursor = open;
      db.close();
    }
  });
  expect(
    [...first.first.rows, ...first.second.rows].map((r) => r.identity),
  ).toEqual(first.ids);
  expect(first.first.pointReads).toBe(1);
  expect(first.second.pointReads).toBe(1);
  expect(first.first.scanRows).toBeLessThanOrEqual(30);
  expect(first.second.scanRows).toBeLessThanOrEqual(60);
  expect(first.original).toBe(0);
  const other = await context.newPage();
  await openFixture(other);
  await other.evaluate(async (row) => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    await api.replaceSavedGame(row);
  }, first.replace);
  await other.close();
  const stale = await page.evaluate(
    async ({ q, now, cursor, snapshot, identity }) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      const db = await api.explicitUpgradeForIndexPrototype();
      try {
        const sig = () => new AbortController().signal;
        return [
          await api.readJoinedIndexPrototypePage(db, q, now, cursor, sig()),
          await api.orderJoinedIndexPrototypeSelection(
            db,
            snapshot,
            q.source,
            [identity],
            sig(),
          ),
          await api.prepareJoinedIndexPrototypePgn(
            db,
            { mode: "selected", source: q.source, keys: [identity], snapshot },
            sig(),
          ),
          await api.readJoinedIndexPrototypeGame(
            db,
            snapshot,
            q.source,
            identity,
            sig(),
          ),
        ];
      } finally {
        db.close();
      }
    },
    {
      q: first.q,
      now: first.now,
      cursor: first.first.cursor,
      snapshot: first.first.snapshot,
      identity: first.ids[0],
    },
  );
  for (const result of stale)
    expect(result).toEqual({ available: false, reason: "incomplete-or-stale" });
  console.log("joined first two pages", {
    count,
    elapsedMs: first.elapsed,
    summaryMs: first.summaryMs,
    summaryRows: first.summaryRows,
    summaryTotal: first.summaryTotal,
    metadataRows: first.first.scanRows + first.second.scanRows,
    playPointReads: first.first.pointReads + first.second.pointReads,
    originalReads: first.original,
  });
});

test("joined play admission checks native count before cloning over-limit records", async ({
  page,
}) => {
  await seed(page, fixtures(3));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const p = await api.savePlaySession({
      ...api.newPlaySession(),
      id: "play-fixture",
      moves: ["e2e4"],
    });
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = raw.transaction("sessions", "readwrite");
      for (let i = 0; i < 1000; i++)
        tx.objectStore("sessions").put({ ...p, id: "over-" + i });
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    raw.close();
    const db = await api.explicitUpgradeForIndexPrototype();
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const getAll = IDBObjectStore.prototype.getAll,
      count = IDBObjectStore.prototype.count;
    let payloads = 0,
      counts = 0;
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.transaction.db.name === "chesslens-play") payloads++;
      return getAll.apply(this, args);
    };
    IDBObjectStore.prototype.count = function (...args) {
      if (this.transaction.db.name === "chesslens-play") counts++;
      return count.apply(this, args);
    };
    try {
      const capped = await api.readJoinedIndexPrototypePage(
        db,
        { source: "ChessLens", order: "played" },
        Date.now(),
        null,
        new AbortController().signal,
      );
      const cappedSummary = await api.summarizeJoinedIndexPrototypeQuery(
        db,
        { source: "ChessLens", order: "played" },
        Date.now(),
        new AbortController().signal,
        true,
      );
      return { capped, cappedSummary, payloads, counts };
    } finally {
      IDBObjectStore.prototype.getAll = getAll;
      IDBObjectStore.prototype.count = count;
      db.close();
    }
  });
  expect(result).toEqual({
    capped: { available: false, reason: "play-limit" },
    payloads: 0,
    cappedSummary: { available: false, reason: "play-limit" },
    counts: 2,
  });
});

test("new saved games get bounded stable ranks and exact joined ordering without rebuild", async ({
  page,
}) => {
  const count = Number(process.env.CHESSLENS_INSERT_RECORDS || "97");
  expect([97, 1000, 10000]).toContain(count);
  const plies = Number(process.env.CHESSLENS_INSERT_PLIES || "4");
  expect([4, 80]).toContain(plies);
  if (count > 97) test.setTimeout(300000);
  const rows = fixtures(count, plies, plies > 4);
  await seed(page, rows);
  const result = await page.evaluate(
    async ({ first, second, third, middle, last, count }) => {
      const api = await import(/* @vite-ignore */ "/__index-fixture.js");
      const db = await api.explicitUpgradeForIndexPrototype();
      // This fixture specifically exercises both boundaries of a valid library.
      // Other tests retain the intentionally unindexed corrupt original.
      const tx = db.transaction("games", "readwrite");
      tx.objectStore("games").delete("corrupt-fixture");
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      let before = await api.beginIndexPrototype(db);
      while (before.phase === "building")
        before = (await api.stepIndexPrototype(db, before)).checkpoint;
      const oldPage = await api.readIndexPrototypePage(db, "PGN import");
      const make = (g, label) => {
        const id = g.id.replace(/Synthetic \d+/, label);
        if (id === g.id) throw Error("Fixture identity unchanged");
        return { ...g, id, name: label, session: { ...g.session, pgn: id } };
      };
      const baseName = first.id.match(/Synthetic \d+/)[0];
      const newGames = [
        make(first, "AAA first"),
        make(first, baseName + "a"),
        make(first, baseName + "b"),
        make(first, baseName + "c"),
        make(middle, middle.id.match(/Synthetic \d+/)[0] + "a"),
        make(last, "ZZZ last"),
      ];
      for (const g of [...newGames].reverse()) await api.replaceSavedGame(g);
      await api.saveGame(newGames[2].session, "Edited new game");
      await api.deleteSavedGame(second.id);
      await api.saveGame(third.session, "Renamed existing");
      const unavailable = await api.readIndexPrototypePage(db, "PGN import");
      const savedBeforeRepair = await api.listSavedGames();
      const get = IDBObjectStore.prototype.get,
        all = IDBObjectStore.prototype.getAll,
        open = IDBObjectStore.prototype.openCursor,
        keyOpen = IDBObjectStore.prototype.openKeyCursor;
      const metadataCounts = new Map(),
        keyCounts = new Map();
      let originals = 0,
        fullReads = 0,
        neighbors = 0,
        maxMetadata = 0,
        maxKeyRows = 0;
      IDBObjectStore.prototype.get = function (key) {
        if (this.name === "games") originals++;
        if (this.name === "library-index-metadata") {
          const n = (metadataCounts.get(this.transaction) || 0) + 1;
          metadataCounts.set(this.transaction, n);
          maxMetadata = Math.max(maxMetadata, n);
        }
        return get.call(this, key);
      };
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === "games") {
          fullReads++;
          throw Error("Full original read");
        }
        return all.apply(this, args);
      };
      IDBObjectStore.prototype.openCursor = function (...args) {
        if (this.name === "games") {
          fullReads++;
          throw Error("Original cursor");
        }
        return open.apply(this, args);
      };
      IDBObjectStore.prototype.openKeyCursor = function (...args) {
        const r = keyOpen.apply(this, args);
        if (this.name === "games") {
          const tx = this.transaction;
          r.addEventListener("success", () => {
            if (r.result) {
              neighbors++;
              const n = (keyCounts.get(tx) || 0) + 1;
              keyCounts.set(tx, n);
              maxKeyRows = Math.max(maxKeyRows, n);
            }
          });
        }
        return r;
      };
      let repaired, repairMs;
      try {
        const start = performance.now();
        repaired = await api.repairIndexPrototype(db);
        repairMs = Math.round(performance.now() - start);
      } finally {
        IDBObjectStore.prototype.get = get;
        IDBObjectStore.prototype.getAll = all;
        IDBObjectStore.prototype.openCursor = open;
        IDBObjectStore.prototype.openKeyCursor = keyOpen;
      }
      if (!repaired.applied)
        throw Error(
          "Expected bounded new game repair: " + JSON.stringify(repaired),
        );
      // Existing keys are never re-ranked to make space for new games.
      const sameRanks = async () => {
        const tx = db.transaction("library-index-metadata");
        const store = tx.objectStore("library-index-metadata");
        const observed = await Promise.all(
          oldPage.rows.map(
            (r) =>
              new Promise<any>((resolve, reject) => {
                const req = store.get(r.keyHash);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
              }),
          ),
        );
        if (
          observed.some((r, i) => !r || r.ordinal !== oldPage.rows[i].ordinal)
        )
          throw Error("Existing rank changed");
      };
      await sameRanks();
      const after = await api.listSavedGames();
      if (JSON.stringify(after) !== JSON.stringify(savedBeforeRepair))
        throw Error("Repair changed original data");
      const oldCursor = await api.readIndexPrototypePage(
        db,
        "PGN import",
        oldPage.cursor,
      );
      const hash = async (id) =>
        [
          ...new Uint8Array(
            await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)),
          ),
        ]
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("");
      const legacy = api.libraryRows(after, []);
      const hashes = new Map(
        await Promise.all(legacy.map(async (r) => [r.id, await hash(r.id)])),
      );
      const sig = () => new AbortController().signal;
      let checked = 0;
      for (const source of ["PGN import", "Chess.com", "ChessLens"]) {
        const list = legacy.filter((r) => r.source === source);
        for (const order of ["played", "recent", "oldest"]) {
          const q = { source, order };
          const recent = (r) => r.saved.session.updatedAt || r.date;
          const expected = [...list].sort((a, b) =>
            order === "played"
              ? b.date - a.date || recent(b) - recent(a)
              : order === "recent"
                ? recent(b) - recent(a)
                : recent(a) - recent(b),
          );
          const ids = expected.map((r) => hashes.get(r.id));
          const summary = await api.summarizeJoinedIndexPrototypeQuery(
            db,
            q,
            1700000020000,
            sig(),
            true,
          );
          if (
            !summary.available ||
            summary.total !== list.length ||
            JSON.stringify(summary.keys) !== JSON.stringify(ids)
          )
            throw Error("Joined summary mismatch " + source + order);
          const firstPage = await api.readJoinedIndexPrototypePage(
            db,
            q,
            1700000020000,
            null,
            sig(),
          );
          if (
            !firstPage.available ||
            JSON.stringify(firstPage.rows.map((r) => r.identity)) !==
              JSON.stringify(ids.slice(0, 30))
          )
            throw Error("Joined first page mismatch");
          const selected = list
            .filter((r) => newGames.some((g) => g.id === r.id))
            .map((r) => hashes.get(r.id));
          if (selected.length) {
            const ordered = await api.orderJoinedIndexPrototypeSelection(
              db,
              summary.snapshot,
              source,
              [...selected].reverse(),
              sig(),
            );
            if (
              !ordered.available ||
              JSON.stringify(ordered.keys) !== JSON.stringify(selected)
            )
              throw Error("Selected order mismatch");
            const exp = await api.prepareJoinedIndexPrototypePgn(
              db,
              {
                mode: "selected",
                source,
                keys: [...selected].reverse(),
                snapshot: summary.snapshot,
              },
              sig(),
            );
            if (
              !exp.available ||
              (await exp.blob.text()) !==
                list
                  .filter((r) => selected.includes(hashes.get(r.id)))
                  .map((r) => r.pgn)
                  .join("\n\n")
            )
              throw Error("Exact selected export mismatch");
            for (const id of selected) {
              const opened = await api.readJoinedIndexPrototypeGame(
                db,
                summary.snapshot,
                source,
                id,
                sig(),
              );
              const original = list.find((r) => hashes.get(r.id) === id).saved;
              if (
                !opened.available ||
                JSON.stringify(opened.saved) !== JSON.stringify(original)
              )
                throw Error("Selected original mismatch");
            }
          }
          checked++;
        }
      }
      // A later insertion into the same gap must preserve the already assigned
      // ranks (no re-ranking the existing library), including the current first.
      const more = make(first, baseName + "aa");
      await api.replaceSavedGame(more);
      const secondRepair = await api.repairIndexPrototype(db);
      if (!secondRepair.applied || secondRepair.readRecords !== 1)
        throw Error("Second insert failed");
      const order = await api.summarizeJoinedIndexPrototypeQuery(
        db,
        { source: "PGN import", order: "played" },
        1700000020000,
        sig(),
        true,
      );
      const current = api
        .libraryRows(await api.listSavedGames(), [])
        .filter((r) => r.source === "PGN import")
        .sort(
          (a, b) =>
            b.date - a.date ||
            (b.saved.session.updatedAt || b.date) -
              (a.saved.session.updatedAt || a.date),
        );
      if (
        !order.available ||
        JSON.stringify(order.keys) !==
          JSON.stringify(await Promise.all(current.map((r) => hash(r.id))))
      )
        throw Error("Follow-up rank order mismatch");
      await sameRanks();
      const active = await api.loadReview();
      db.close();
      return {
        before,
        repaired,
        oldCursor,
        unavailable,
        originals,
        fullReads,
        neighbors,
        maxMetadata,
        maxKeyRows,
        repairMs,
        checked,
        secondRepair,
        active: active.session.pgn,
        count,
      };
    },
    {
      first: rows[0],
      second: rows[1],
      third: rows[2],
      middle: rows[Math.floor(count / 2)],
      last: rows.at(-1),
      count,
    },
  );
  expect(result.repaired).toMatchObject({
    applied: true,
    readRecords: 8,
    checkpoint: { schema: 4, accepted: count + 5, scanned: count + 5 },
  });
  expect(result.repaired.checkpoint.generation).not.toBe(
    result.before.generation,
  );
  expect(result.originals).toBe(8);
  expect(result.fullReads).toBe(0);
  expect(result.neighbors).toBeGreaterThan(0);
  expect(result.maxKeyRows).toBeLessThanOrEqual(60);
  expect(result.maxMetadata).toBeLessThanOrEqual(30);
  expect(result.unavailable.available).toBe(false);
  expect(result.oldCursor).toMatchObject({
    available: false,
    reason: "stale-cursor",
  });
  expect(result.checked).toBe(9);
  expect(result.secondRepair.checkpoint.accepted).toBe(count + 6);
  expect(result.active).toBe(rows[0].session.pgn);
  console.info("[insert-repair]", {
    count,
    plies,
    originals: result.originals,
    neighbors: result.neighbors,
    maxMetadata: result.maxMetadata,
    maxKeyRows: result.maxKeyRows,
    repairMs: result.repairMs,
  });
});

test("insert gaps fail closed for exhausted ranks and corrupt neighbors; empty index inserts", async ({
  page,
}) => {
  await seed(page, fixtures(9));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    const done = (tx) =>
      new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    const req = (r) =>
      new Promise<any>((resolve, reject) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    const build = async () => {
      let s = await api.beginIndexPrototype(db);
      while (s.phase === "building")
        s = (await api.stepIndexPrototype(db, s)).checkpoint;
      return s;
    };
    const orig = await api.listSavedGames(),
      sorted = [...orig].sort((a, b) => indexedDB.cmp(a.id, b.id));
    const make = (g, suffix) => {
      const id = g.id.replace(
        /Synthetic \d+/,
        g.id.match(/Synthetic \d+/)[0] + suffix,
      );
      return { ...g, id, name: suffix, session: { ...g.session, pgn: id } };
    };
    const hash = async (id) =>
      [
        ...new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)),
        ),
      ]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    let before = await build();
    const lo = await hash(sorted[0].id),
      hi = await hash(sorted[1].id);
    let t = db.transaction("library-index-metadata", "readwrite"),
      store = t.objectStore("library-index-metadata");
    const [left, right] = await Promise.all([
      req(store.get(lo)),
      req(store.get(hi)),
    ]);
    right.ordinal = left.ordinal + 1;
    right.sortKey[4] = right.recentKey[3] = right.oldestKey[3] = right.ordinal;
    store.put(right);
    await done(t);
    const inserted = make(sorted[0], "a");
    await api.replaceSavedGame(inserted);
    const exhausted = await api.repairIndexPrototype(db);
    const stillOld = await req(
      db
        .transaction("library-index-state")
        .objectStore("library-index-state")
        .get("checkpoint"),
    );
    if (JSON.stringify(stillOld) !== JSON.stringify(before))
      throw Error("Failed gap repair changed checkpoint");
    await build();
    t = db.transaction("library-index-locators", "readwrite");
    t.objectStore("library-index-locators").put({ keyHash: lo, key: "wrong" });
    await done(t);
    await api.replaceSavedGame(make(sorted[0], "0"));
    const corrupt = await api.repairIndexPrototype(db);
    await api.clearSavedGames();
    before = await build();
    await api.replaceSavedGame(sorted[0]);
    const empty = await api.repairIndexPrototype(db);
    // Synthetic old rank-only checkpoint format cannot be reused with smaller old ranks.
    t = db.transaction("library-index-state", "readwrite");
    t.objectStore("library-index-state").put(
      { ...empty.checkpoint, schema: 3 },
      "checkpoint",
    );
    await done(t);
    const oldSchema = await api.currentIndexCheckpoint(db);
    const stalePage = await api.readIndexPrototypePage(db, "PGN import");
    const rebuilt = await build();
    const temporary = make(sorted[0], "temporary");
    await api.replaceSavedGame(temporary);
    await api.deleteSavedGame(temporary.id);
    const ambiguous = await api.repairIndexPrototype(db);
    db.close();
    return {
      exhausted,
      corrupt,
      empty,
      oldSchema,
      stalePage,
      rebuilt,
      before,
      ambiguous,
    };
  });
  for (const f of [result.exhausted, result.corrupt])
    expect(f).toMatchObject({
      applied: false,
      reason: "rebuild-required",
      readRecords: 1,
    });
  expect(result.before.accepted).toBe(0);
  expect(result.empty).toMatchObject({
    applied: true,
    readRecords: 1,
    checkpoint: { schema: 4, scanned: 1, accepted: 1 },
  });
  expect(result.oldSchema).toBeNull();
  expect(result.stalePage.available).toBe(false);
  expect(result.rebuilt.accepted).toBe(1);
  expect(result.ambiguous).toMatchObject({
    applied: false,
    reason: "rebuild-required",
  });
});

test("30 journal inserts across independent gaps keep bounded neighbor batches and join the new Play review", async ({
  page,
}) => {
  await seed(page, fixtures(97));
  const result = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__index-fixture.js");
    const db = await api.explicitUpgradeForIndexPrototype();
    const done = (tx) =>
      new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    const tx = db.transaction("games", "readwrite");
    tx.objectStore("games").delete("corrupt-fixture");
    await done(tx);
    let state = await api.beginIndexPrototype(db);
    while (state.phase === "building")
      state = (await api.stepIndexPrototype(db, state)).checkpoint;
    const original = await api.listSavedGames(),
      byKey = [...original].sort((a, b) => indexedDB.cmp(a.id, b.id));
    const play = await api.savePlaySession({
      ...api.newPlaySession(),
      id: "linked-insert",
      moves: ["e2e4", "e7e5"],
      createdAt: 1700000000000,
      updatedAt: 1700000000010,
      title: "New linked Play",
    });
    for (let i = 0; i < 29; i++) {
      const g = byKey[i * 3],
        label = g.id.match(/Synthetic \d+/)[0];
      const pgn = g.id.replace(label, label + "a");
      await api.replaceSavedGame({
        ...g,
        id: pgn,
        name: label + "a",
        session: { ...g.session, pgn },
      });
    }
    const pgn = api.playPgn(play);
    const linked = {
      ...byKey[0],
      id: pgn,
      name: "New linked review",
      sourceUrl: undefined,
      session: {
        ...byKey[0].session,
        pgn,
        source: "pgn",
        sessionType: undefined,
        ply: 0,
        evaluations: {},
      },
    };
    await api.replaceSavedGame(linked);
    const marker = await new Promise<any>((resolve) => {
      const r = db
        .transaction("sessions")
        .objectStore("sessions")
        .get("library-revision-v1");
      r.onsuccess = () => resolve(r.result);
    });
    const get = IDBObjectStore.prototype.get,
      keyOpen = IDBObjectStore.prototype.openKeyCursor,
      all = IDBObjectStore.prototype.getAll,
      open = IDBObjectStore.prototype.openCursor;
    const batches = new Map();
    let originals = 0,
      neighbors = 0;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "games") originals++;
      if (this.name === "library-index-metadata")
        batches.set(this.transaction, (batches.get(this.transaction) || 0) + 1);
      return get.call(this, key);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "games") throw Error("Full original read");
      return all.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function (...args) {
      if (this.name === "games") throw Error("Original value cursor");
      return open.apply(this, args);
    };
    IDBObjectStore.prototype.openKeyCursor = function (...args) {
      const r = keyOpen.apply(this, args);
      if (this.name === "games")
        r.addEventListener("success", () => {
          if (r.result) neighbors++;
        });
      return r;
    };
    let repaired;
    try {
      repaired = await api.repairIndexPrototype(db);
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.openKeyCursor = keyOpen;
      IDBObjectStore.prototype.getAll = all;
      IDBObjectStore.prototype.openCursor = open;
    }
    if (!repaired.applied) throw Error("30 insert batch unavailable");
    const now = 1700000020000,
      sig = () => new AbortController().signal;
    const old = api.libraryRows(
      await api.listSavedGames(),
      await api.listPlaySessions(),
      now,
    );
    const summary = await api.summarizeJoinedIndexPrototypeQuery(
      db,
      { source: "ChessLens", order: "played" },
      now,
      sig(),
      true,
    );
    if (
      !summary.available ||
      summary.total !== old.filter((r) => r.source === "ChessLens").length
    )
      throw Error("Joined source count mismatch");
    const opened = await api.readJoinedIndexPrototypeGame(
      db,
      summary.snapshot,
      "ChessLens",
      "play:linked-insert",
      sig(),
    );
    if (
      !opened.available ||
      opened.pgn !== pgn ||
      opened.saved?.id !== pgn ||
      opened.saved?.name !== linked.name
    )
      throw Error("New linked review was not joined exactly");
    const pg = await api.summarizeJoinedIndexPrototypeQuery(
      db,
      { source: "PGN import", order: "played", search: linked.name },
      now,
      sig(),
      true,
    );
    if (!pg.available || pg.matched !== 0)
      throw Error("Linked Saved row not suppressed across sources");
    const exported = await api.prepareJoinedIndexPrototypePgn(
      db,
      {
        mode: "selected",
        source: "ChessLens",
        keys: ["play:linked-insert"],
        snapshot: summary.snapshot,
      },
      sig(),
    );
    if (!exported.available || (await exported.blob.text()) !== pgn)
      throw Error("New joined Play export mismatch");
    db.close();
    return {
      repaired,
      originals,
      neighbors,
      metadataBatches: [...batches.values()],
      journal: marker.changes?.length,
    };
  });
  expect(result.journal).toBe(30);
  expect(result.repaired).toMatchObject({
    applied: true,
    readRecords: 30,
    checkpoint: { accepted: 127, scanned: 127 },
  });
  expect(result.originals).toBe(30);
  expect(result.neighbors).toBeGreaterThan(30);
  expect(result.neighbors).toBeLessThanOrEqual(60);
  expect(result.metadataBatches.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...result.metadataBatches)).toBe(30);
  console.info("[insert-boundary]", result.neighbors, result.metadataBatches);
});
