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
          'export * from "./src/libraryIndexPrototype.ts"; export * from "./src/reviewStorage.ts"; export * from "./src/gameLibrary.ts"; export async function fixtureDigest(v){ const b=new TextEncoder().encode(JSON.stringify(v));return {bytes:b.length,hash:[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("")}; }',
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
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.getAll = all;
      IDBObjectStore.prototype.openCursor = open;
      IDBIndex.prototype.openCursor = indexOpen;
    }
    const pageMs = Math.round(performance.now() - pageStart);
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
