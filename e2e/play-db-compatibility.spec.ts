import { build } from "esbuild";
import { expect, test } from "@playwright/test";

let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents: 'export * from "./src/playStorage.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
test.beforeEach(async ({ page, context }) => {
  await context.route("**/__play-db.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__play-db.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated Play DB fixture</title>",
    }),
  );
  await page.goto("/__play-db.html");
});

test("Play keeps v1 layout and preserves legacy clocks, identities and history", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const api = await import("/__play-db.js");
    let game = await api.savePlaySession(
      api.newPlaySession(undefined, "w", undefined, 180_000, 2_000),
    );
    game = await api.savePlaySession(
      api.advancePlay(game, "e2e4", game.clock.startedAt + 1000),
    );
    api.checkpointPlayClocks(game, game.clock.startedAt + 3000);
    const before = await api.getPlaySession(game.id);
    await api.renamePlaySession(game.id, "Legacy title");
    const after = await api.getPlaySession(game.id);
    const list = await api.listPlaySessions();
    const snapshot = await api.readPlaySessionSnapshot(1);
    const revision = await api.readPlayHistoryRevision();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onupgradeneeded = () => reject(Error("Unexpected upgrade"));
    });
    const version = db.version;
    const stores = Array.from(db.objectStoreNames);
    db.close();
    await api.deletePlaySession(game.id);
    return {
      version,
      stores,
      revision,
      preserved:
        JSON.stringify({ ...before, title: "Legacy title" }) ===
        JSON.stringify(after),
      clock: after.clock,
      listExact: JSON.stringify(list) === JSON.stringify([after]),
      snapshotExact: JSON.stringify(snapshot) === JSON.stringify([after]),
      countAfterDelete: (await api.listPlaySessions()).length,
      checkpointRemoved:
        localStorage.getItem("chesslens-play-clock-v1:" + game.id) === null,
    };
  });
  expect(result).toEqual({
    version: 1,
    stores: ["sessions"],
    revision: null,
    preserved: true,
    clock: {
      initialMs: 180_000,
      incrementMs: 2_000,
      remaining: { w: 181_000, b: 177_000 },
      startedAt: null,
    },
    listExact: true,
    snapshotExact: true,
    countAfterDelete: 0,
    checkpointRemoved: true,
  });
});

test("Play's isolated v2 marker is atomic with save, rename and delete; checkpoints are separate", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-db.js");
    const original = await a.savePlaySession({
      ...a.newPlaySession(undefined, "b", undefined, 180_000, 2_000),
      id: "existing",
    });
    // Explicit fixture upgrade only; there is no production upgrade path.
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => r.result.createObjectStore(a.PLAY_HISTORY_META);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("Fixture upgrade blocked"));
    });
    db.close();
    const tokens: (string | null)[] = [await a.readPlayHistoryRevision()];
    const origBefore = await a.getPlaySession(original.id);
    const second = await a.savePlaySession({
      ...a.newPlaySession(),
      id: "new",
    });
    tokens.push(await a.readPlayHistoryRevision());
    await a.renamePlaySession(original.id, "Renamed");
    tokens.push(await a.readPlayHistoryRevision());
    const renamed = await a.getPlaySession(original.id);
    const next = await a.savePlaySession(
      a.advancePlay(renamed, "e2e4", renamed.updatedAt + 1000),
    );
    tokens.push(await a.readPlayHistoryRevision());
    const checkpointBefore = await a.getPlaySession(next.id);
    const running = a.resumePlayClocks(checkpointBefore, 10000);
    a.checkpointPlayClocks(running, 11000);
    const checkpointAfter = await a.getPlaySession(next.id);
    const checkpointToken = await a.readPlayHistoryRevision();
    const restored = await a.savePlaySession(original, true);
    const noOpToken = await a.readPlayHistoryRevision();
    const staleRejected = await a.savePlaySession(original).then(
      () => false,
      () => true,
    );
    const staleToken = await a.readPlayHistoryRevision();

    // Inject a marker write failure after the sessions mutation is queued.
    // Both stores must abort, including a rename that doesn't alter record revision.
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === a.PLAY_HISTORY_META)
        throw new DOMException("synthetic quota failure", "QuotaExceededError");
      return put.apply(this, args);
    };
    let faults: boolean[];
    try {
      faults = [
        await a.renamePlaySession(next.id, "Lost").then(
          () => false,
          () => true,
        ),
        await a.deletePlaySession(second.id).then(
          () => false,
          () => true,
        ),
        await a.savePlaySession(a.advancePlay(checkpointAfter, "e7e5")).then(
          () => false,
          () => true,
        ),
      ];
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    // A native asynchronous request error must abort as well.
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === a.PLAY_HISTORY_META) return this.add(...args); // The revision key already exists.
      return put.apply(this, args);
    };
    try {
      faults.push(
        await a.renamePlaySession(next.id, "Async failure").then(
          () => false,
          () => true,
        ),
      );
    } finally {
      IDBObjectStore.prototype.put = put;
    }
    const afterFault = await a.getPlaySession(next.id);
    const secondAfterFault = await a.getPlaySession(second.id);
    const faultToken = await a.readPlayHistoryRevision();
    const checkpointKept =
      localStorage.getItem("chesslens-play-clock-v1:" + next.id) !== null;
    await a.deletePlaySession(second.id);
    tokens.push(await a.readPlayHistoryRevision());
    const list = await a.listPlaySessions();
    const snapshot = await a.readPlaySessionSnapshot(1);
    return {
      tokens,
      unchangedByCheckpoint: checkpointToken === tokens[3],
      checkpointReduced:
        checkpointAfter.clock.remaining.b ===
        checkpointBefore.clock.remaining.b - 1000,
      originalRetained:
        origBefore.id === original.id && origBefore.moves.length === 0,
      renameRevisionUnchanged: renamed.revision === original.revision,
      restoredExisting:
        restored.id === next.id &&
        restored.revision === next.revision &&
        restored.title === "Renamed",
      noOpToken,
      staleRejected,
      staleToken,
      faults,
      faultToken,
      afterFaultExact:
        JSON.stringify(afterFault) === JSON.stringify(checkpointAfter),
      secondKept: secondAfterFault.id === second.id,
      checkpointKept,
      listExact: JSON.stringify(list) === JSON.stringify([checkpointAfter]),
      snapshotExact: JSON.stringify(snapshot) === JSON.stringify(list),
    };
  });
  const [initial, ...tokens] = result.tokens;
  expect(initial).toBeNull();
  expect(tokens).toHaveLength(4);
  for (const token of tokens) expect(token).toMatch(/^[0-9a-f]{32}$/);
  expect(new Set(tokens).size).toBe(4);
  expect(result.noOpToken).toBe(tokens[2]);
  expect(result.staleToken).toBe(tokens[2]);
  expect(result.faultToken).toBe(tokens[2]);
  expect(result.faults).toEqual([true, true, true, true]);
  expect(result).toMatchObject({
    unchangedByCheckpoint: true,
    checkpointReduced: true,
    originalRetained: true,
    renameRevisionUnchanged: true,
    restoredExisting: true,
    staleRejected: true,
    afterFaultExact: true,
    secondKept: true,
    checkpointKept: true,
    listExact: true,
    snapshotExact: true,
  });
});

test("Play refuses incompatible or future schemas without changing their records", async ({
  page,
}) => {
  const results = await page.evaluate(async () => {
    const a = await import("/__play-db.js");
    const make = async (version: number, wrongKey: boolean) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-play", version);
        r.onupgradeneeded = () => {
          r.result.createObjectStore("sessions", { keyPath: "id" });
          r.result.createObjectStore(
            a.PLAY_HISTORY_META,
            wrongKey ? { keyPath: "id" } : {},
          );
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").put({ id: "original", fixture: true });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      // A rejected schema probe must have completed its transaction before
      // returning. A close-pending IndexedDB connection can still block an
      // immediate upgrade/delete until its transactions finish.
      const transaction = IDBDatabase.prototype.transaction;
      let pending = 0;
      IDBDatabase.prototype.transaction = function (...args) {
        const tx = transaction.apply(this, args);
        if (this.name === "chesslens-play" && tx.mode === "readonly") {
          pending++;
          tx.addEventListener("complete", () => pending--, { once: true });
          tx.addEventListener("abort", () => pending--, { once: true });
        }
        return tx;
      };
      let readRejected: boolean;
      let writeRejected: boolean;
      let pendingAfterRead: number;
      let pendingAfterWrite: number;
      try {
        readRejected = await a.listPlaySessions().then(
          () => false,
          () => true,
        );
        pendingAfterRead = pending;
        writeRejected = await a.savePlaySession(a.newPlaySession()).then(
          () => false,
          () => true,
        );
        pendingAfterWrite = pending;
      } finally {
        IDBDatabase.prototype.transaction = transaction;
      }
      const inspect = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-play");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const records = await new Promise((resolve, reject) => {
        const tx = inspect.transaction("sessions");
        const r = tx.objectStore("sessions").getAll();
        tx.oncomplete = () => resolve(r.result);
        tx.onabort = () => reject(tx.error);
      });
      const keptVersion = inspect.version;
      inspect.close();
      await new Promise<void>((resolve, reject) => {
        const r = indexedDB.deleteDatabase("chesslens-play");
        r.onsuccess = () => resolve();
        r.onerror = () => reject(r.error);
        r.onblocked = () =>
          reject(Error("Rejected opener leaked a connection"));
      });
      return {
        readRejected,
        writeRejected,
        pendingAfterRead,
        pendingAfterWrite,
        records,
        keptVersion,
      };
    };
    return [await make(2, true), await make(3, false)];
  });
  expect(results).toEqual(
    [2, 3].map((keptVersion) => ({
      readRejected: true,
      writeRejected: true,
      pendingAfterRead: 0,
      pendingAfterWrite: 0,
      records: [{ id: "original", fixture: true }],
      keptVersion,
    })),
  );
});
