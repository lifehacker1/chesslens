import { build } from "esbuild";
import { expect, test } from "@playwright/test";
let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/backupSavedSourcePrototype.ts"; export * from "./src/reviewStorage.ts"; export { defaultOptions } from "./src/engine.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
test("Saved backup source reads original records one at a time and fails closed on changed fences", async ({
  page,
  context,
}) => {
  await context.route("**/__backup-source.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__backup-source.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated Saved backup fixture</title>",
    }),
  );
  await page.goto("/__backup-source.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__backup-source.js");
    const session = (i: number) => ({
      version: 1,
      pgn:
        '[White "Synthetic ' +
        String(i).padStart(3, "0") +
        '"]\n[Black "Opponent"]\n\n1. e4 e5 *',
      ply: i % 3,
      flipped: false,
      view: "review",
      source: "pgn",
      options: api.defaultOptions,
      evaluations: { 0: { cp: i, depth: 12, best: "e2e4", pv: ["e2e4"] } },
      running: false,
      updatedAt: i,
      branch: null,
      branchMove: null,
      branchCaptures: null,
      betterMovesOpen: false,
      filters: { speed: "all", result: "all", search: "" },
    });
    for (let i = 0; i < 65; i++)
      await api.saveGame(session(i), "Synthetic " + i, {
        collections: ["a", "b"],
        downloadOnly: true,
      });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const revision = await api.readLibraryRevision();
    const legacy = await api.listSavedGames();
    const collected: any[] = [];
    let scans = 0,
      continues = 0,
      wholeReads = 0,
      writes = 0;
    const openCursor = IDBObjectStore.prototype.openCursor,
      getAll = IDBObjectStore.prototype.getAll,
      put = IDBObjectStore.prototype.put,
      cont = IDBCursor.prototype.continue;
    IDBObjectStore.prototype.openCursor = function (...args) {
      if (this.name === "games") scans++;
      return openCursor.apply(this, args);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "games") wholeReads++;
      return getAll.apply(this, args);
    };
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "games") writes++;
      return put.apply(this, args);
    };
    IDBCursor.prototype.continue = function (...args) {
      continues++;
      return cont.apply(this, args);
    };
    const proof = await api.captureSavedSource(db, async (g: any) => {
      collected.push(g);
    });
    const exact =
      JSON.stringify(collected) ===
      JSON.stringify(
        legacy
          .sort((a: any, b: any) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
          .map((g: any) => api.validateSavedSourceRecord(g.id, g).game),
      );
    const firstStats = { scans, continues, wholeReads, writes };
    const fails = async (fn: () => Promise<unknown>, reason: string) => {
      try {
        await fn();
        return false;
      } catch (e) {
        return String(e).includes(reason);
      }
    };
    let emitted = 0;
    const changed = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          emitted++;
          await api.saveGame(session(0), "Renamed");
        }),
      "changed revision",
    );
    const afterMutation = await api.readLibraryRevision();
    let lastEmits = 0;
    const lateInsert = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          if (++lastEmits === 65)
            await api.saveGame(session(65), "Inserted at end");
        }),
      "changed revision",
    );
    const insertedKey = api.canonicalPgn(session(65).pgn);
    let deleteEmits = 0;
    const deleted = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          deleteEmits++;
          await api.deleteSavedGame(insertedKey);
        }),
      "changed revision",
    );
    const controller = new AbortController();
    let cancelledEmits = 0;
    const cancelled = await fails(
      () =>
        api.captureSavedSource(
          db,
          async () => {
            cancelledEmits++;
            controller.abort(Error("fixture cancel"));
          },
          { signal: controller.signal },
        ),
      "fixture cancel",
    );
    const consumerFault = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          throw Error("fixture sink failure");
        }),
      "fixture sink failure",
    );
    const oversized = await fails(
      () =>
        api.captureSavedSource(
          db,
          async () => {
            throw Error("should not emit");
          },
          { limit: 1 },
        ),
      "record byte limit",
    );
    // Inject an invalid original with its canonical id. The tolerant legacy
    // reader would clamp the selected ply; the export proof must abort.
    const badKey = api.canonicalPgn(session(0).pgn);
    const raw = await api.getSavedGame(badKey);
    raw.session.ply = 999;
    const write = (work: (tx: IDBTransaction) => void) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(["sessions", "games"], "readwrite");
        work(tx);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    await write((tx) => {
      tx.objectStore("games").put(raw);
    });
    const corrupt = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          throw Error("should not emit");
        }),
      "lossy review normalization",
    );
    await write((tx) => {
      tx.objectStore("sessions").delete("library-revision-v1");
    });
    const missing = await fails(
      () =>
        api.captureSavedSource(db, async () => {
          throw Error("should not emit");
        }),
      "missing or changed revision",
    );
    IDBObjectStore.prototype.openCursor = openCursor;
    IDBObjectStore.prototype.getAll = getAll;
    IDBObjectStore.prototype.put = put;
    IDBCursor.prototype.continue = cont;
    db.close();
    return {
      proof,
      revision,
      exact,
      firstStats,
      changed,
      emitted,
      afterMutation,
      lateInsert,
      lastEmits,
      deleted,
      deleteEmits,
      cancelled,
      cancelledEmits,
      consumerFault,
      oversized,
      corrupt,
      missing,
    };
  });
  expect(result.proof).toMatchObject({ revision: result.revision, count: 65 });
  expect(result.proof.maxBytes).toBeLessThan(4096);
  expect(result.exact).toBe(true);
  expect(result.firstStats).toEqual({
    scans: 66,
    continues: 0,
    wholeReads: 0,
    writes: 0,
  });
  expect(result).toMatchObject({
    changed: true,
    emitted: 1,
    lateInsert: true,
    lastEmits: 65,
    deleted: true,
    deleteEmits: 1,
    cancelled: true,
    cancelledEmits: 1,
    consumerFault: true,
    oversized: true,
    corrupt: true,
    missing: true,
  });
  expect(result.afterMutation).not.toBe(result.revision);
});
