import { createHash } from "node:crypto";
import { build } from "esbuild";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
import type { ReviewSession, SavedGame } from "../src/reviewStorage";

const pgn =
  '[White "Storage Fixture"]\n[Black "Synthetic Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 *';
const session: ReviewSession = {
  version: 1,
  pgn,
  ply: 3,
  flipped: true,
  view: "review",
  source: "pgn",
  options: {
    depth: 12,
    movetime: 2000,
    hash: 16,
    multiPV: 3,
    cpuMode: "single",
    engine: {
      id: "stockfish-19-lite",
      name: "Stockfish 19 · Lite",
      url: "./engine/stockfish-19-lite-single.js",
    },
  },
  evaluations: {
    0: { cp: 18, depth: 12, best: "e2e4" },
    1: { cp: 11, depth: 12, best: "e7e5" },
  },
  running: false,
  updatedAt: 1700000000000,
  branch: null,
  branchMove: null,
  branchCaptures: null,
  betterMovesOpen: false,
};
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const shape = (g: SavedGame) => ({
  id: g.id,
  name: g.name,
  collections: g.collections,
  pgn: g.session.pgn,
  evaluations: g.session.evaluations,
  options: g.session.options,
  ply: g.session.ply,
  flipped: g.session.flipped,
  updatedAt: g.session.updatedAt,
});
let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/reviewStorage.ts"; export * from "./src/backup.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
async function routes(context: BrowserContext) {
  await context.route("**/__compat.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__compat.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Review storage compatibility fixture</title>",
    }),
  );
}
test.beforeEach(async ({ context }) => {
  await routes(context);
});
async function openFixture(page: Page) {
  await page.goto("/__compat.html");
}

// Test-only additive schema. The compatibility release does not request
// version 2 anywhere in production, or create this sentinel store.
async function additive(page: Page) {
  return page.evaluate(
    async () =>
      new Promise<{ version: number; stores: string[] }>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews", 2);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains("sessions"))
            d.createObjectStore("sessions");
          if (!d.objectStoreNames.contains("games"))
            d.createObjectStore("games", { keyPath: "id" });
          d.createObjectStore("future-additive-fixture").put(
            "preserve",
            "sentinel",
          );
        };
        r.onblocked = () =>
          reject(
            new Error("Compatible connection did not close on versionchange"),
          );
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const d = r.result;
          resolve({
            version: d.version,
            stores: Array.from(d.objectStoreNames),
          });
          d.close();
        };
      }),
  );
}
async function schema(page: Page) {
  return page.evaluate(
    async () =>
      new Promise<{
        version: number;
        stores: string[];
        count: number;
        sentinel?: unknown;
      }>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews");
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const d = r.result;
          const stores = Array.from(d.objectStoreNames);
          const t = d.transaction(stores, "readonly");
          const count = t.objectStore("games").count();
          const sentinel = stores.includes("future-additive-fixture")
            ? t.objectStore("future-additive-fixture").get("sentinel")
            : undefined;
          t.oncomplete = () => {
            resolve({
              version: d.version,
              stores,
              count: count.result,
              sentinel: sentinel?.result,
            });
            d.close();
          };
          t.onabort = () => {
            d.close();
            reject(t.error);
          };
        };
      }),
  );
}

test("fresh review database is still v1; additive upgrade in another tab preserves original data and reopens same document", async ({
  page,
  context,
  browser,
}, info) => {
  await openFixture(page);
  const before = await page.evaluate(async (s) => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    await api.saveGame(s, "Fixture saved", { collections: ["synthetic"] });
    await api.persistReview(s);
    await api.cacheGameAnalysis(s);
    const saved = await api.listSavedGames();
    const active = await api.loadReview();
    const backup = await api.createBackup(active.session!);
    return { saved, active, backup, revision: await api.readLibraryRevision() };
  }, session);
  expect(await schema(page)).toMatchObject({
    version: 1,
    stores: ["games", "sessions"],
    count: 1,
  });
  expect(before.active.warning).toBe("");
  expect(before.revision).toMatch(/^[0-9a-f]{32}$/);
  expect(JSON.stringify(before.backup)).not.toContain(before.revision);
  expect(before.backup.analyses.every((a) => a.version === 1)).toBe(true);
  expect(before.active.session.ply).toBe(3);
  expect(before.saved[0].session.evaluations).toEqual(session.evaluations);

  const newer = await context.newPage();
  await openFixture(newer);
  expect(await additive(newer)).toEqual({
    version: 2,
    stores: ["future-additive-fixture", "games", "sessions"],
  });
  // An actual old explicit-v1 opener fails against the additive schema.
  // This is why the release is a compatible rollback candidate, not a
  // permission to upgrade browsers using historical pre-compatibility code.
  const oldError = await newer.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onerror = () => resolve(r.error?.name || "Unknown");
        r.onsuccess = () => {
          r.result.close();
          resolve("unexpected-success");
        };
      }),
  );
  expect(oldError).toBe("VersionError");
  const after = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const saved = await api.listSavedGames();
    const active = await api.loadReview();
    const cache = await api.loadGameAnalysis(
      saved[0].session.pgn,
      saved[0].session.options,
    );
    return { saved, active, cache, revision: await api.readLibraryRevision() };
  });
  expect(digest(after.saved.map(shape))).toBe(digest(before.saved.map(shape)));
  expect(after.active).toEqual(before.active);
  expect(after.cache).toEqual(session.evaluations);
  expect(after.revision).toBe(before.revision);
  // The SAME old document now writes against the current original stores,
  // not a permanently closed cached connection.
  const renamed = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const g = (await api.listSavedGames())[0];
    await api.saveGame(g.session, "Renamed after reopen");
    return {
      game: (await api.listSavedGames())[0],
      revision: await api.readLibraryRevision(),
    };
  });
  expect(renamed.game.name).toBe("Renamed after reopen");
  expect(renamed.revision).toMatch(/^[0-9a-f]{32}$/);
  expect(renamed.revision).not.toBe(before.revision);
  expect(await schema(newer)).toEqual({
    version: 2,
    stores: ["future-additive-fixture", "games", "sessions"],
    count: 1,
    sentinel: "preserve",
  });
  // Validate the real production entry against the existing synthetic v2.
  const app = await context.newPage();
  await app.goto("/");
  await expect(app.locator(".app")).toHaveAttribute("data-current-ply", "3");
  await expect(app.locator(".storage-warning")).toHaveCount(0);
  await openMobileTab(app, "Games");
  await app.getByRole("button", { name: "PGN imports", exact: true }).click();
  await expect(app.locator(".saved-game-card")).toHaveCount(1);
  await expect(app.locator(".saved-game-card")).toContainText(
    "Renamed after reopen",
  );
  await app.close();

  // An exported v1 backup restores into a fresh additive v2 browser without
  // touching an unrelated future store. The backup is synthetic and local.
  const copy = await browser.newContext({
    viewport: page.viewportSize() ?? { width: 390, height: 844 },
    isMobile: info.project.name === "mobile",
    hasTouch: info.project.name === "mobile",
  });
  try {
    await routes(copy);
    const target = await copy.newPage();
    await openFixture(target);
    await additive(target);
    const restored = await target.evaluate(async (backup) => {
      const api = await import(/* @vite-ignore */ "/__compat.js");
      await api.restoreBackup(backup, false, () => {});
      const saved = await api.listSavedGames();
      const cache = await api.loadGameAnalysis(
        saved[0].session.pgn,
        saved[0].session.options,
      );
      return { saved, cache, revision: await api.readLibraryRevision() };
    }, before.backup);
    expect(digest(restored.saved.map(shape))).toBe(
      digest(before.saved.map(shape)),
    );
    expect(restored.cache).toEqual(session.evaluations);
    expect(restored.revision).toMatch(/^[0-9a-f]{32}$/);
    expect(restored.revision).not.toBe(before.revision);
    expect(await schema(target)).toEqual({
      version: 2,
      stores: ["future-additive-fixture", "games", "sessions"],
      count: 1,
      sentinel: "preserve",
    });
  } finally {
    await copy.close();
  }
  await newer.close();
});

test("failed open is retriable in the same document; abandoned blocked open does not leak a connection", async ({
  page,
  context,
}) => {
  await openFixture(page);
  const recovered = await page.evaluate(async (s) => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const original = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function () {
      throw new DOMException("Synthetic permission failure", "SecurityError");
    };
    let denied = "";
    try {
      await api.listSavedGames();
    } catch (e) {
      denied = (e as Error).name;
    } finally {
      IDBFactory.prototype.open = original;
    }
    await api.saveGame(s, "Recovered after denied open");
    return { denied, saved: await api.listSavedGames() };
  }, session);
  expect(recovered.denied).toBe("SecurityError");
  expect(recovered.saved).toHaveLength(1);
  await page.reload(); // new module/connection, existing v1 data
  const blocked = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const original = IDBFactory.prototype.open;
    let late: IDBDatabase | undefined;
    let settle!: () => void;
    const lateDone = new Promise<void>((resolve) => {
      settle = resolve;
    });
    // Synthetic blocked event before a real v1 open completes. This is
    // deliberately fault injection; normal versionless v1 opens don't block.
    IDBFactory.prototype.open = function (...args) {
      const r = original.apply(this, args);
      if (args[0] === "chesslens-reviews") {
        r.addEventListener("success", () => {
          late = r.result;
          // Inspect after all success handlers have run.
          setTimeout(settle, 0);
        });
        queueMicrotask(() =>
          r.dispatchEvent(
            new IDBVersionChangeEvent("blocked", { oldVersion: 1 }),
          ),
        );
      }
      return r;
    };
    let message = "";
    try {
      await api.listSavedGames();
    } catch (e) {
      message = (e as Error).message;
    } finally {
      IDBFactory.prototype.open = original;
    }
    await lateDone;
    let lateClosed = false;
    try {
      late!.transaction("games");
    } catch (e) {
      lateClosed = (e as Error).name === "InvalidStateError";
    }
    const saved = await api.listSavedGames();
    return { message, lateClosed, saved };
  });
  expect(blocked.message).toContain("Close other ChessLens tabs");
  expect(blocked.lateClosed).toBe(true);
  expect(digest(blocked.saved.map(shape))).toBe(
    digest(recovered.saved.map(shape)),
  );
  const other = await context.newPage();
  await openFixture(other);
  await additive(other); // would be blocked by a leaked abandoned handle
  expect(await schema(page)).toMatchObject({
    version: 2,
    count: 1,
    sentinel: "preserve",
  });
  await other.close();
});

for (const scenario of [
  { version: 2, keyPath: "wrong", label: "incompatible v2 store" },
  { version: 3, keyPath: "id", label: "unreviewed v3 schema" },
]) {
  test(
    "review storage fails closed for " + scenario.label,
    async ({ page }) => {
      await openFixture(page);
      const result = await page.evaluate(
        async ({ scenario, session }) => {
          const raw = await new Promise<IDBDatabase>((resolve, reject) => {
            const r = indexedDB.open("chesslens-reviews", scenario.version);
            r.onupgradeneeded = () => {
              r.result.createObjectStore("sessions");
              r.result
                .createObjectStore("games", { keyPath: scenario.keyPath })
                .put({
                  [scenario.keyPath]: "sentinel",
                  payload: "do not alter",
                });
              r.result
                .createObjectStore("future-additive-fixture")
                .put("preserve", "sentinel");
            };
            r.onsuccess = () => resolve(r.result);
            r.onerror = () => reject(r.error);
          });
          raw.close();
          const api = await import(/* @vite-ignore */ "/__compat.js");
          const loaded = await api.loadReview();
          let readError = "",
            writeError = "";
          try {
            await api.listSavedGames();
          } catch (e) {
            readError = (e as Error).message;
          }
          try {
            await api.saveGame(session);
          } catch (e) {
            writeError = (e as Error).message;
          }
          const retained = await new Promise<any>((resolve, reject) => {
            const r = indexedDB.open("chesslens-reviews");
            r.onerror = () => reject(r.error);
            r.onsuccess = () => {
              const db = r.result;
              const t = db.transaction(
                ["games", "future-additive-fixture"],
                "readonly",
              );
              const games = t.objectStore("games").getAll();
              const sentinel = t
                .objectStore("future-additive-fixture")
                .get("sentinel");
              t.oncomplete = () => {
                resolve({
                  version: db.version,
                  games: games.result,
                  sentinel: sentinel.result,
                });
                db.close();
              };
              t.onabort = () => reject(t.error);
            };
          });
          return { loaded, readError, writeError, retained };
        },
        { scenario, session },
      );
      expect(result.loaded.session).toBeNull();
      expect(result.loaded.warning).toContain("Review storage is unavailable");
      expect(result.readError).toMatch(
        /Incompatible review storage layout|Unsupported review storage version/,
      );
      expect(result.writeError).toBe(result.readError);
      expect(result.retained).toEqual({
        version: scenario.version,
        games: [{ [scenario.keyPath]: "sentinel", payload: "do not alter" }],
        sentinel: "preserve",
      });
    },
  );
}

test("library revision changes atomically with saved-game writes and never with a failed transaction", async ({
  page,
}) => {
  await openFixture(page);
  const observed = await page.evaluate(async (s) => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const revisions = [await api.readLibraryRevision()];
    await api.saveGame(s, "Original name", {
      collections: ["synthetic-a", "synthetic-b"],
    });
    revisions.push(await api.readLibraryRevision());
    const id = (await api.listSavedGames())[0].id;
    await api.updateSavedGame({ ...s, ply: 4, updatedAt: s.updatedAt + 1 });
    revisions.push(await api.readLibraryRevision());
    await api.removeGameCollection(id, "synthetic-a");
    revisions.push(await api.readLibraryRevision());
    // A no-op removal and active/cached-analysis-only writes do not change
    // saved-game revision; the earlier marker is not an analysis backup.
    await api.removeGameCollection(id, "not-present");
    await api.persistReview(s);
    await api.cacheGameAnalysis(s);
    const noChange = await api.readLibraryRevision();
    const backupAnalyses = await api.listAnalysisBackups();
    const before = await api.listSavedGames();
    const put = IDBObjectStore.prototype.put;
    let errors: string[] = [];
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "sessions" && args[1] === "library-revision-v1")
        throw new DOMException(
          "Synthetic revision quota failure",
          "QuotaExceededError",
        );
      return put.apply(this, args);
    };
    try {
      // The game put/delete were already queued when the marker failed.
      for (const operation of [
        () => api.saveGame(s, "Must not persist"),
        () => api.deleteSavedGame(id),
        () => api.clearSavedGames(),
      ]) {
        try {
          await operation();
        } catch (e) {
          errors.push((e as Error).name);
        }
      }
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    const following = await api.listSavedGames();
    const afterFailure = await api.readLibraryRevision();
    await api.deleteSavedGame(id);
    revisions.push(await api.readLibraryRevision());
    await api.saveGame(s, "Recovered after abort");
    revisions.push(await api.readLibraryRevision());
    await api.clearSavedGames();
    revisions.push(await api.readLibraryRevision());
    const empty = await api.listSavedGames();
    return {
      revisions,
      noChange,
      backupAnalyses,
      before,
      following,
      afterFailure,
      errors,
      empty,
    };
  }, session);
  expect(observed.revisions[0]).toBeNull();
  expect(
    observed.revisions
      .slice(1)
      .every((token: string) => /^[0-9a-f]{32}$/.test(token)),
  ).toBe(true);
  expect(new Set(observed.revisions).size).toBe(observed.revisions.length);
  expect(observed.noChange).toBe(observed.revisions[3]);
  expect(observed.afterFailure).toBe(observed.noChange);
  expect(observed.errors).toEqual([
    "QuotaExceededError",
    "QuotaExceededError",
    "QuotaExceededError",
  ]);
  expect(digest(observed.following.map(shape))).toBe(
    digest(observed.before.map(shape)),
  );
  expect(observed.before[0].session.ply).toBe(4);
  expect(observed.before[0].collections).toEqual(["synthetic-b"]);
  expect(
    observed.backupAnalyses.every((a: ReviewSession) => a.version === 1),
  ).toBe(true);
  expect(JSON.stringify(observed.backupAnalyses)).not.toContain(
    observed.noChange,
  );
  expect(observed.empty).toEqual([]);
  expect(await schema(page)).toMatchObject({
    version: 1,
    stores: ["games", "sessions"],
    count: 0,
  });
});

test("ordinary v1 point writes retain the compact marker without journal reads", async ({
  page,
}) => {
  await openFixture(page);
  const observed = await page.evaluate(async (s) => {
    const api = await import(/* @vite-ignore */ "/__compat.js");
    const get = IDBObjectStore.prototype.get,
      put = IDBObjectStore.prototype.put;
    let journalReads = 0;
    const markers = [];
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "sessions" && key === "library-revision-v1")
        journalReads++;
      return get.call(this, key);
    };
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "sessions" && args[1] === "library-revision-v1")
        markers.push(args[0]);
      return put.apply(this, args);
    };
    try {
      // Include the first insert, not merely edits of a known identity.
      await api.saveGame(s, "Original", { collections: ["one", "two"] });
      const id = (await api.listSavedGames())[0].id;
      await api.saveGame(s, "Renamed");
      await api.removeGameCollection(id, "one");
      await api.updateSavedGame({ ...s, ply: 4, updatedAt: s.updatedAt + 10 });
      await api.deleteSavedGame(id);
    } finally {
      IDBObjectStore.prototype.get = get;
      IDBObjectStore.prototype.put = put;
    }
    return { journalReads, markers, remaining: await api.listSavedGames() };
  }, session);
  expect(observed.journalReads).toBe(0);
  expect(observed.markers).toHaveLength(5);
  for (const marker of observed.markers) {
    expect(Object.keys(marker).sort()).toEqual(["kind", "token"]);
    expect(marker.kind).toBe("library-revision-v1");
    expect(marker.token).toMatch(/^[0-9a-f]{32}$/);
  }
  expect(observed.remaining).toEqual([]);
  expect(await schema(page)).toMatchObject({
    version: 1,
    stores: ["games", "sessions"],
  });
});

test("live analysis cache retains deeper same-key results and trims only bounded valid cache keys atomically", async ({
  page,
}) => {
  await openFixture(page);
  const result = await page.evaluate(async (s) => {
    const api = await import("/__compat.js");
    const key = (session: any) => api.analysisKey(session.pgn, session.options);
    const high = {
      ...s,
      updatedAt: 100,
      evaluations: {
        0: { ...s.evaluations[0], depth: 25, cp: 91 },
        1: { ...s.evaluations[1], depth: 12, cp: 11 },
      },
    };
    const older = {
      ...s,
      updatedAt: 90,
      evaluations: {
        0: { ...s.evaluations[0], depth: 5, cp: -77 },
        1: { ...s.evaluations[1], depth: 12, cp: -33 },
        2: { cp: 44, depth: 9, best: "g1f3" },
      },
    };
    const newer = {
      ...s,
      updatedAt: 110,
      evaluations: { 1: { ...s.evaluations[1], depth: 12, cp: 55 } },
    };
    await api.saveGame(high, "Kept Saved", {
      collections: ["fixture"],
      downloadOnly: false,
    });
    await api.persistReview(high);
    await api.persistReview({
      ...high,
      pgn: "1. d4 d5 *",
      ply: 1,
      updatedAt: 101,
    });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const req = (r: IDBRequest) =>
      new Promise<any>((resolve, reject) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    const getAll = IDBObjectStore.prototype.getAll,
      getAllKeys = IDBObjectStore.prototype.getAllKeys;
    const read = (store: string, k: string) =>
      req(db.transaction(store).objectStore(store).get(k));
    const snapshot = async () => {
      const store = db.transaction("sessions").objectStore("sessions");
      const [ks, vs] = await Promise.all([
        req(getAllKeys.call(store)),
        req(getAll.call(store)),
      ]);
      return JSON.stringify(ks.map((k: any, i: number) => [k, vs[i]]));
    };
    const saved = JSON.stringify(await read("games", api.canonicalPgn(s.pgn))),
      active = JSON.stringify(await read("sessions", "active")),
      previous = JSON.stringify(await read("sessions", "previous"));
    let whole = 0,
      scans = 0,
      rows = 0;
    const open = IDBObjectStore.prototype.openCursor,
      del = IDBObjectStore.prototype.delete,
      cursorDel = IDBCursor.prototype.delete;
    IDBObjectStore.prototype.getAll = function (...args) {
      whole++;
      throw Error("whole store read forbidden");
    };
    IDBObjectStore.prototype.getAllKeys = function (...args) {
      whole++;
      throw Error("whole store key read forbidden");
    };
    IDBObjectStore.prototype.openCursor = function (...args) {
      const request = open.apply(this, args);
      if (this.name === "sessions") {
        scans++;
        request.addEventListener("success", () => {
          if (request.result) rows++;
        });
      }
      return request;
    };
    try {
      await api.cacheGameAnalysis(high);
      await api.cacheGameAnalysis(older);
      const afterOlder = await read("sessions", key(s));
      await api.cacheGameAnalysis(newer);
      const afterNewer = await read("sessions", key(s));
      // Same positions, different engine options: no cross-key merge.
      const distinct = { ...older, options: { ...s.options, hash: 32 } };
      await api.cacheGameAnalysis(distinct);
      const other = await read("sessions", key(distinct));
      // Simulate an older installation with 25 extra cache entries and equal
      // timestamps. Independent oracle uses IndexedDB's actual key comparator.
      const fixtures = Array.from({ length: 25 }, (_, i) => ({
        ...s,
        options: { ...s.options, depth: i + 20 },
        updatedAt: 200 + (i % 4),
        analysisCache: true,
      }));
      const all = [...fixtures, afterNewer, other];
      const expected = all
        .map((v) => ({ key: key(v), updatedAt: v.updatedAt }))
        .sort(
          (a, b) => b.updatedAt - a.updatedAt || indexedDB.cmp(a.key, b.key),
        )
        .slice(0, 5)
        .map((v) => v.key)
        .sort((a, b) => indexedDB.cmp(a, b));
      const badKey = "analysis-v1:invalid-key",
        bad = { ...s, analysisCache: true, updatedAt: 999 };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("sessions", "readwrite"),
          st = tx.objectStore("sessions");
        for (const v of fixtures) st.put(v, key(v));
        st.put(bad, badKey);
        st.put("unknown", "fixture-other");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      const before = await snapshot();
      let deletes = 0;
      const failDelete = () => {
        if (++deletes === 2)
          throw new DOMException("Injected trim quota", "QuotaExceededError");
      };
      IDBObjectStore.prototype.delete = function (...args) {
        if (this.name === "sessions") failDelete();
        return del.apply(this, args);
      };
      IDBCursor.prototype.delete = function () {
        if ((this.source as IDBObjectStore).name === "sessions") failDelete();
        return cursorDel.call(this);
      };
      localStorage.setItem("chesslens-cache-retention-v1", "5");
      const fresh = {
        ...s,
        options: { ...s.options, depth: 50 },
        updatedAt: 9999,
      };
      const quota = await api.cacheGameAnalysis(fresh).then(
        () => "accepted",
        (e: any) => String(e),
      );
      IDBObjectStore.prototype.delete = del;
      IDBCursor.prototype.delete = cursorDel;
      const rollback =
        (await snapshot()) === before && !(await read("sessions", key(fresh)));
      await api.retainAnalysisCaches(5);
      const actual = (
        await Promise.all(
          all.map(async (v) =>
            (await read("sessions", key(v))) ? key(v) : null,
          ),
        )
      )
        .filter(Boolean)
        .sort((a: any, b: any) => indexedDB.cmp(a, b));
      const exactRetention =
        JSON.stringify(actual) === JSON.stringify(expected);
      await api.retainAnalysisCaches(0);
      const zero = (
        await Promise.all(all.map((v) => read("sessions", key(v))))
      ).every((v) => v === undefined);
      const protectedRows =
        JSON.stringify(await read("games", api.canonicalPgn(s.pgn))) ===
          saved &&
        JSON.stringify(await read("sessions", "active")) === active &&
        JSON.stringify(await read("sessions", "previous")) === previous &&
        JSON.stringify(await read("sessions", badKey)) ===
          JSON.stringify(bad) &&
        (await read("sessions", "fixture-other")) === "unknown";
      return {
        afterOlder,
        afterNewer,
        other,
        quota,
        rollback,
        exactRetention,
        zero,
        protectedRows,
        whole,
        scans,
        rows,
        deletes,
      };
    } finally {
      IDBObjectStore.prototype.getAll = getAll;
      IDBObjectStore.prototype.getAllKeys = getAllKeys;
      IDBObjectStore.prototype.openCursor = open;
      IDBObjectStore.prototype.delete = del;
      IDBCursor.prototype.delete = cursorDel;
      db.close();
    }
  }, session);
  expect(result.afterOlder.updatedAt).toBe(100);
  expect(result.afterOlder.evaluations).toMatchObject({
    0: { depth: 25, cp: 91 },
    1: { depth: 12, cp: 11 },
    2: { depth: 9, cp: 44 },
  });
  expect(result.afterNewer.updatedAt).toBe(110);
  expect(result.afterNewer.evaluations).toMatchObject({
    0: { depth: 25, cp: 91 },
    1: { depth: 12, cp: 55 },
    2: { depth: 9, cp: 44 },
  });
  expect(result.other.evaluations[0]).toMatchObject({ depth: 5, cp: -77 });
  expect(result.quota).toContain("Injected trim quota");
  expect(result).toMatchObject({
    rollback: true,
    exactRetention: true,
    zero: true,
    protectedRows: true,
    whole: 0,
    deletes: 2,
  });
  expect(result.scans).toBeGreaterThanOrEqual(7);
  expect(result.rows).toBeGreaterThan(25);
  console.log("Live cache bounded retention", {
    scans: result.scans,
    rows: result.rows,
    whole: result.whole,
  });
});
