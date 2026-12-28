import { build } from "esbuild";
import { Chess } from "chess.js";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

let bundle = "";
const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90349";
const small = { frame: 8200, volume: 16000 };
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/backupSavedRestorePrototype.ts"; export * from "./src/backupSavedMergePrototype.ts"; export * from "./src/backupSavedFilesPrototype.ts"; export * from "./src/backupSavedPartsPrototype.ts"; export * from "./src/backupSavedSourcePrototype.ts"; export * from "./src/reviewStorage.ts"; export { parseBackup, restoreBackup } from "./src/backup.ts"; export { defaultOptions } from "./src/engine.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
async function routes(context: BrowserContext) {
  await context.route("**/__saved-restore.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__saved-restore.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Disposable Saved recovery fixture</title>",
    }),
  );
}
async function seed(
  page: Page,
  count: number,
  analysed = false,
  variedOptions = false,
) {
  const chess = new Chess();
  chess.setHeader("White", "Synthetic_UNIQUE");
  chess.setHeader("Black", "Opponent");
  for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
  if (analysed)
    for (let i = 4; i < 80; i++)
      chess.move(["Ng1", "Nb8", "Nf3", "Nc6"][(i - 4) % 4]);
  const evaluations = Object.fromEntries(
    chess
      .history({ verbose: true })
      .map((m, i) => [
        i,
        { cp: i - 20, depth: 12, best: m.from + m.to, pv: [m.from + m.to] },
      ]),
  );
  await page.evaluate(
    async ({ count, pgn, evaluations, analysed, id, small, variedOptions }) => {
      const a = await import("/__saved-restore.js");
      for (let i = 0; i < count; i++)
        await a.saveGame(
          {
            version: 1,
            pgn: pgn.replace(
              "Synthetic_UNIQUE",
              "Synthetic_" + String(i).padStart(4, "0"),
            ),
            ply: i % (analysed ? 81 : 5),
            flipped: !!(i % 2),
            view: "review",
            source: "pgn",
            options: {
              ...a.defaultOptions,
              cpuMode: "single",
              ...(variedOptions && i === count - 1 ? { depth: 16 } : {}),
            },
            evaluations,
            running: false,
            updatedAt: i,
            branch: null,
            branchMove: null,
            branchCaptures: null,
            betterMovesOpen: false,
            filters: { speed: "all", result: "all", search: "" },
          },
          "Synthetic " + i,
          { collections: ["fixture", "shared"], downloadOnly: false },
        );
      const oracle = new Map<string, string>();
      const records = (await a.listSavedGames()).map(
        (g: any) => a.validateSavedSourceRecord(g.id, g).game,
      );
      const digest = async (g: any) =>
        Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(JSON.stringify(g)),
            ),
          ),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
      for (const game of records) oracle.set(game.id, await digest(game));
      const source = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const root = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("restore-test", { create: true });
      const limits = analysed ? { volume: 2 * 1024 * 1024 } : small;
      const archive = await a.stageSavedFiles(source, root, id, { limits });
      const dir = await root.getDirectoryHandle(id);
      const files = await Promise.all(
        [archive.manifestName, ...archive.partNames].map(async (n) =>
          (await dir.getFileHandle(n)).getFile(),
        ),
      );
      Object.assign(window, {
        oracle,
        digest,
        files,
        limits,
        source,
        first: records[0],
        second: records[1],
        archive,
      });
    },
    {
      count,
      pgn: chess.pgn(),
      evaluations,
      analysed,
      id,
      small,
      variedOptions,
    },
  );
}

test("Saved recovery preview distinguishes identical and conflicting records, then atomically adds new ones", async ({
  page,
  context,
}) => {
  await routes(context);
  await page.goto("/__saved-restore.html");
  await seed(page, 65);
  const result = await page.evaluate(async () => {
    const a = await import("/__saved-restore.js"),
      w = window as any;
    const target = await a.openSavedRestoreFixture();
    const req = (r: IDBRequest) =>
      new Promise<any>((resolve, reject) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    const read = async (store: string, key?: string) =>
      req(
        key === undefined
          ? target.transaction(store).objectStore(store).count()
          : target.transaction(store).objectStore(store).get(key),
      );
    const fail = async (f: () => Promise<any>) =>
      f().then(
        () => "accepted",
        (e) => String(e),
      );
    // Use valid source records for both targets. Local conflict intentionally
    // has different analysis and local label; keep-local is explicit.
    const identical = w.first;
    const conflict = {
      ...w.second,
      name: "Local name",
      collections: ["local"],
      session: {
        ...w.second.session,
        updatedAt: 9999,
        ply: 3,
        evaluations: {
          ...w.second.session.evaluations,
          0: { ...w.second.session.evaluations[0], depth: 18, cp: 42 },
        },
      },
    };
    await a.putRestoreFixtureTarget(target, identical);
    await a.putRestoreFixtureTarget(target, conflict);
    // Source normalization agrees with the existing V1 import parser;
    // conflict policy intentionally differs from V1's metadata/analysis merge.
    const v1 = a.parseBackup(
      JSON.stringify({
        format: "chesslens-backup",
        version: 1,
        games: [identical, w.second],
        analyses: [],
        collections: [],
        learning: { version: 1, puzzles: [], completed: [] },
        preferences: {},
      }),
    );
    const v1Exact =
      (await w.digest(v1.games[0])) === (await w.digest(identical)) &&
      (await w.digest(v1.games[1])) === (await w.digest(w.second));
    const legacyMerge = a.mergeSavedAnalysis(
      conflict.session,
      w.second.session,
    );
    let wholeFileReads = 0,
      wholeStoreReads = 0,
      targetAdds = 0,
      targetPuts = 0;
    const readFile = File.prototype.arrayBuffer,
      getAll = IDBObjectStore.prototype.getAll,
      add = IDBObjectStore.prototype.add,
      put = IDBObjectStore.prototype.put;
    File.prototype.arrayBuffer = async function () {
      if (this.name.endsWith(".clbpart")) {
        wholeFileReads++;
        throw Error("whole file");
      }
      return readFile.call(this);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      wholeStoreReads++;
      return getAll.apply(this, args);
    };
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "target") targetAdds++;
      return add.apply(this, args);
    };
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "target") targetPuts++;
      return put.apply(this, args);
    };
    try {
      const stage = await a.stageSavedRestore(target, w.files, {
        limits: w.limits,
      });
      const before = await read("target");
      const preview = await a.previewSavedRestore(target);
      const denied = await fail(() => a.commitSavedRestore(target, preview));
      const deniedCount = await read("target");
      const receipt = await a.commitSavedRestore(target, preview, "keep-local");
      const replay = await a.commitSavedRestore(target, preview, "keep-local");
      const changedDecision = await fail(() =>
        a.commitSavedRestore(target, preview, "reject"),
      );
      const received = new Map(w.oracle);
      received.set(conflict.id, await w.digest(conflict));
      let matched = 0;
      // Test comparison may read each target separately by known key; no getAll.
      for (const [key, hash] of received as Map<string, string>) {
        const game = await read("target", key);
        if (!game || (await w.digest(game)) !== hash)
          throw Error("target record mismatch");
        matched++;
      }
      return {
        stage,
        preview,
        before,
        denied,
        deniedCount,
        receipt,
        replay,
        changedDecision,
        matched,
        targetAdds,
        targetPuts,
        wholeFileReads,
        wholeStoreReads,
        count: await read("target"),
        v1Exact,
        legacyMergeKeepsDeeper: legacyMerge.evaluations[0].depth === 18,
        sourceCount: await req(
          w.source.transaction("games").objectStore("games").count(),
        ),
      };
    } finally {
      File.prototype.arrayBuffer = readFile;
      IDBObjectStore.prototype.getAll = getAll;
      IDBObjectStore.prototype.add = add;
      IDBObjectStore.prototype.put = put;
      target.close();
      w.source.close();
    }
  });
  expect(result.preview).toMatchObject({
    added: 63,
    identical: 1,
    conflicts: 1,
  });
  expect(result.denied).toContain("explicit keep-local");
  expect(result.before).toBe(2);
  expect(result.deniedCount).toBe(2);
  expect(result.receipt).toEqual(result.replay);
  expect(result.changedDecision).toContain("different committed decision");
  expect(result).toMatchObject({
    v1Exact: true,
    legacyMergeKeepsDeeper: true,
    matched: 65,
    count: 65,
    targetAdds: 63,
    targetPuts: 0,
    wholeFileReads: 0,
    wholeStoreReads: 0,
    sourceCount: 65,
  });
  console.log("Saved restore preview and receipt", result);
});

test("Saved recovery rejects corrupt second-pass input and stale preview; atomic rollback on quota or cancellation", async ({
  page,
  context,
}) => {
  await routes(context);
  await page.goto("/__saved-restore.html");
  await seed(page, 65);
  const result = await page.evaluate(async () => {
    const a = await import("/__saved-restore.js"),
      w = window as any;
    const db = await a.openSavedRestoreFixture();
    const req = (r: IDBRequest) =>
      new Promise<any>((resolve, reject) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    const read = async (store: string, key?: string) =>
      req(
        key === undefined
          ? db.transaction(store).objectStore(store).count()
          : db.transaction(store).objectStore(store).get(key),
      );
    const fail = async (f: () => Promise<any>) =>
      f().then(
        () => "accepted",
        (e) => String(e),
      );
    const untouched = await read("meta", "targetRevision");
    const proof = await a.preflightSavedFileSelection(w.files, {
      limits: w.limits,
    });
    const slice = File.prototype.slice;
    let slices = 0;
    // First-pass admission is correct, second frame of the second pass is
    // tampered. The first staged frame cannot authorize a target commit.
    File.prototype.slice = function (...args) {
      const blob = slice.apply(this, args);
      if (this.name.endsWith(".clbpart") && ++slices === proof.frames + 2)
        return new Blob([new Uint8Array(blob.size)]);
      return blob;
    };
    let corrupt;
    try {
      corrupt = await fail(() =>
        a.stageSavedRestore(db, w.files, { limits: w.limits }),
      );
    } finally {
      File.prototype.slice = slice;
    }
    const partial = await read("incoming"),
      failedStage = await read("meta", "stage");
    const partialPreview = await fail(() => a.previewSavedRestore(db));
    const partialTarget = await read("target"),
      partialRevision = await read("meta", "targetRevision");
    await a.discardRestoreFixtureStage(db, failedStage.token);
    const discarded = await read("incoming");
    const ready = await a.stageSavedRestore(db, w.files, { limits: w.limits });
    const stale = await a.previewSavedRestore(db);
    const secondConnection = await new Promise<IDBDatabase>(
      (resolve, reject) => {
        const r = indexedDB.open(db.name);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      },
    );
    await a.putRestoreFixtureTarget(secondConnection, w.first);
    secondConnection.close();
    const staleError = await fail(() => a.commitSavedRestore(db, stale));
    const preview = await a.previewSavedRestore(db);
    const beforeRevision = await read("meta", "targetRevision");
    const beforeHash = await w.digest(await read("target", w.first.id));
    const add = IDBObjectStore.prototype.add;
    let adds = 0;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "target" && ++adds === 2)
        throw new DOMException(
          "injected quota after first add",
          "QuotaExceededError",
        );
      return add.apply(this, args);
    };
    let quota;
    try {
      quota = await fail(() => a.commitSavedRestore(db, preview));
    } finally {
      IDBObjectStore.prototype.add = add;
    }
    const quotaState = {
      target: await read("target"),
      existingHash: await w.digest(await read("target", w.first.id)),
      revision: await read("meta", "targetRevision"),
      receipt: await read("meta", "receipt"),
      state: (await read("meta", "stage")).state,
    };
    adds = 0;
    const controller = new AbortController();
    IDBObjectStore.prototype.add = function (...args) {
      const r = add.apply(this, args);
      if (this.name === "target" && ++adds === 2)
        r.addEventListener(
          "success",
          () => controller.abort(Error("cancel atomic restore")),
          { once: true },
        );
      return r;
    };
    let cancelled;
    try {
      cancelled = await fail(() =>
        a.commitSavedRestore(db, preview, "reject", controller.signal),
      );
    } finally {
      IDBObjectStore.prototype.add = add;
    }
    const abortState = {
      target: await read("target"),
      existingHash: await w.digest(await read("target", w.first.id)),
      revision: await read("meta", "targetRevision"),
      receipt: await read("meta", "receipt"),
      state: (await read("meta", "stage")).state,
    };
    const success = await a.commitSavedRestore(db, preview);
    const after = await read("target");
    const cannotDiscard = await fail(() =>
      a.discardRestoreFixtureStage(db, ready.token),
    );
    const protectedSource = await fail(() => a.previewSavedRestore(w.source));
    db.close();
    w.source.close();
    return {
      corrupt,
      partial,
      partialPreview,
      partialTarget,
      unchanged: partialRevision === untouched,
      discarded,
      staleError,
      preview,
      quota,
      cancelled,
      quotaState,
      abortState,
      beforeRevision,
      beforeHash,
      success,
      after,
      cannotDiscard,
      protectedSource,
    };
  });
  expect(result.corrupt).toContain("frame digest");
  expect(result.partial).toBeGreaterThan(0);
  expect(result.partialPreview).toContain("stage is not ready");
  expect(result).toMatchObject({
    partialTarget: 0,
    unchanged: true,
    discarded: 0,
    after: 65,
  });
  expect(result.staleError).toContain("stale target preview");
  expect(result.preview).toMatchObject({
    added: 64,
    identical: 1,
    conflicts: 0,
  });
  expect(result.quota).toContain("QuotaExceededError");
  expect(result.cancelled).toContain("cancel atomic restore");
  expect(result.quotaState).toEqual({
    target: 1,
    existingHash: result.beforeHash,
    revision: result.beforeRevision,
    receipt: undefined,
    state: "ready",
  });
  expect(result.abortState).toEqual(result.quotaState);
  expect(result.success).toMatchObject({
    added: 64,
    identical: 1,
    conflicts: 0,
  });
  expect(result.cannotDiscard).toContain("stage cannot be discarded");
  expect(result.protectedSource).toContain("not an isolated fixture database");
  console.log("Saved restore fault boundaries", result);
});

test("1,000 analysed games restore into a disposable target with only bounded file reads", async ({
  page,
  context,
}) => {
  test.setTimeout(300000);
  await routes(context);
  await page.goto("/__saved-restore.html");
  await seed(page, 1000, true);
  const result = await page.evaluate(async () => {
    const a = await import("/__saved-restore.js"),
      w = window as any;
    const db = await a.openSavedRestoreFixture();
    let whole = 0,
      slices = 0,
      wholeStore = 0;
    const arrayBuffer = File.prototype.arrayBuffer,
      slice = File.prototype.slice,
      getAll = IDBObjectStore.prototype.getAll;
    File.prototype.arrayBuffer = async function () {
      if (this.name.endsWith(".clbpart")) {
        whole++;
        throw Error("whole file");
      }
      return arrayBuffer.call(this);
    };
    File.prototype.slice = function (...args) {
      if (this.name.endsWith(".clbpart")) slices++;
      return slice.apply(this, args);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      wholeStore++;
      return getAll.apply(this, args);
    };
    const start = performance.now();
    try {
      const stage = await a.stageSavedRestore(db, w.files, {
        limits: w.limits,
      });
      const stagedMs = Math.round(performance.now() - start);
      const p0 = performance.now();
      const preview = await a.previewSavedRestore(db);
      const previewMs = Math.round(performance.now() - p0);
      const c0 = performance.now();
      const receipt = await a.commitSavedRestore(db, preview);
      const commitMs = Math.round(performance.now() - c0);
      let exact = 0;
      // Independent per-key hashes after receipt; no whole history load.
      for (const [key, hash] of w.oracle as Map<string, string>) {
        const game = await new Promise<any>((resolve, reject) => {
          const r = db.transaction("target").objectStore("target").get(key);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        if (!game || (await w.digest(game)) !== hash)
          throw Error("restored record mismatch");
        exact++;
      }
      const targetCount = await new Promise<number>((resolve, reject) => {
        const r = db.transaction("target").objectStore("target").count();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      return {
        stage,
        preview,
        receipt,
        exact,
        targetCount,
        slices,
        whole,
        wholeStore,
        stagedMs,
        previewMs,
        commitMs,
      };
    } finally {
      File.prototype.arrayBuffer = arrayBuffer;
      File.prototype.slice = slice;
      IDBObjectStore.prototype.getAll = getAll;
      db.close();
      w.source.close();
    }
  });
  expect(result.stage).toMatchObject({ records: 1000, frames: 34 });
  expect(result.preview).toMatchObject({
    added: 1000,
    identical: 0,
    conflicts: 0,
  });
  expect(result.receipt).toMatchObject({
    added: 1000,
    identical: 0,
    conflicts: 0,
  });
  expect(result).toMatchObject({
    exact: 1000,
    targetCount: 1000,
    slices: 68,
    whole: 0,
    wholeStore: 0,
  });
  expect(result.stage.maxReadBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
  console.log("Saved restore 1000 analysed games", result);
});

test("Saved merge preview contrasts historical cache loss and matches the safer live restore", async ({
  page,
  context,
  browser,
}) => {
  await routes(context);
  await page.goto("/__saved-restore.html");
  await seed(page, 5, false, true);
  const setup = await page.evaluate(async () => {
    const a = await import("/__saved-restore.js"),
      w = window as any;
    // Restore order matches the actual staged cursor, not locale sort.
    const incoming = (await a.listSavedGames())
      .map((g: any) => a.validateSavedSourceRecord(g.id, g).game)
      .sort((x: any, y: any) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const local = [
      {
        ...incoming[0],
        name: "Kept name",
        collections: ["local"],
        sourceUrl: "https://example.invalid/local",
        playedAt: 123,
        timeClass: "rapid",
        downloadOnly: false,
        session: {
          ...incoming[0].session,
          updatedAt: 900,
          ply: 3,
          sessionType: "position-practice",
          practiceSourceLabel: "Local practice",
          evaluations: {
            ...incoming[0].session.evaluations,
            0: { ...incoming[0].session.evaluations[0], depth: 25, cp: 80 },
          },
        },
      },
      {
        ...incoming[1],
        name: "Other options",
        collections: ["local"],
        session: {
          ...incoming[1].session,
          options: { ...incoming[1].session.options, depth: 20 },
          updatedAt: 800,
          ply: 2,
        },
      },
      {
        ...incoming[2],
        collections: ["local"],
        downloadOnly: true,
        session: {
          ...incoming[2].session,
          updatedAt: -1,
          ply: 1,
          evaluations: {
            ...incoming[2].session.evaluations,
            1: { ...incoming[2].session.evaluations[1], depth: 1, cp: 5 },
          },
        },
      },
      incoming[3],
    ];
    const cached = { ...local[0].session, analysisCache: true };
    const distinctCache = { ...local[1].session, analysisCache: true };
    const key = a.analysisKey(cached.pgn, cached.options),
      other = a.analysisKey(distinctCache.pgn, distinctCache.options);
    return {
      incoming,
      local,
      cache: [
        [key, cached],
        [other, distinctCache],
      ],
      cacheKeys: [
        key,
        other,
        a.analysisKey(incoming[4].session.pgn, incoming[4].session.options),
      ],
      retention: 20,
    };
  });
  const oracleContext = await browser.newContext({
    viewport: page.viewportSize()!,
  });
  let expected: any;
  try {
    await routes(oracleContext);
    const oracle = await oracleContext.newPage();
    await oracle.goto(page.url());
    expected = await oracle.evaluate(
      async ({ incoming, local, cache, cacheKeys }) => {
        const a = await import("/__saved-restore.js");
        for (const g of local)
          await a.saveGame(g.session, g.name, {
            collections: g.collections,
            sourceUrl: g.sourceUrl,
            playedAt: g.playedAt,
            timeClass: g.timeClass,
            downloadOnly: g.downloadOnly,
          });
        for (const [, c] of cache) {
          const { analysisCache: _, ...session } = c;
          await a.cacheGameAnalysis(session);
        }
        await a.persistReview(local[1].session);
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
        const before = await req(
          db.transaction("sessions").objectStore("sessions").get("active"),
        );
        const parsed = a.parseBackup(
          JSON.stringify({
            format: "chesslens-backup",
            version: 1,
            games: incoming,
            analyses: [],
            collections: [],
            learning: { version: 1, puzzles: [], completed: [] },
            preferences: {},
          }),
        );
        await a.restoreBackup(parsed, false, () => {});
        const games = await Promise.all(
          incoming.map((g: any) =>
            req(db.transaction("games").objectStore("games").get(g.id)),
          ),
        );
        const caches = await Promise.all(
          cacheKeys.map((key: any) =>
            req(db.transaction("sessions").objectStore("sessions").get(key)),
          ),
        );
        const after = await req(
          db.transaction("sessions").objectStore("sessions").get("active"),
        );
        db.close();
        return {
          games,
          caches,
          currentUnchanged: a.equalRestoreValue(before, after) && !!before,
        };
      },
      setup,
    );
  } finally {
    await oracleContext.close();
  }
  expect(expected.currentUnchanged).toBe(true);
  const result = await page.evaluate(
    async ({ setup, expected }) => {
      const a = await import("/__saved-restore.js"),
        w = window as any;
      const target = await a.openSavedRestoreFixture(true);
      const req = (r: IDBRequest) =>
        new Promise<any>((resolve, reject) => {
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      const read = (store: string, key: string) =>
        req(target.transaction(store).objectStore(store).get(key));
      const fail = async (f: () => Promise<any>) =>
        f().then(
          () => "accepted",
          (e) => String(e),
        );
      const getAll = IDBObjectStore.prototype.getAll,
        put = IDBObjectStore.prototype.put;
      let whole = 0,
        cacheWrites = 0;
      for (const g of setup.local) await a.putRestoreFixtureTarget(target, g);
      for (const [key, c] of setup.cache)
        await a.putRestoreFixtureCache(target, key, c);
      await a.stageSavedRestore(target, w.files, { limits: w.limits });
      IDBObjectStore.prototype.getAll = function (...args) {
        whole++;
        return getAll.apply(this, args);
      };
      try {
        // Unsupported target rows cannot be silently normalized on import.
        await a.putRestoreFixtureTarget(target, {
          ...setup.local[0],
          session: { ...setup.local[0].session, ply: 999 },
        });
        const malformed = await fail(() =>
          a.previewLegacySavedRestore(target, 20, "depth-preserving"),
        );
        const malformedKept =
          (await read("target", setup.local[0].id)).session.ply === 999;
        await a.putRestoreFixtureTarget(target, setup.local[0]);
        const historical = await a.previewLegacySavedRestore(target);
        const preview = await a.previewLegacySavedRestore(
          target,
          20,
          "depth-preserving",
        );
        const wrongPolicy = await fail(() =>
          a.commitLegacySavedRestore(target, preview, "legacy-merge"),
        );
        const noConsent = await fail(() =>
          a.commitLegacySavedRestore(target, preview, undefined),
        );
        const retention = await fail(() =>
          a.previewLegacySavedRestore(target, 2, "depth-preserving"),
        );
        // A cooperating cache-only write invalidates the combined preview.
        await a.putRestoreFixtureCache(
          target,
          setup.cache[0][0],
          setup.cache[0][1],
        );
        const stale = await fail(() =>
          a.commitLegacySavedRestore(target, preview, "depth-preserving"),
        );
        const fresh = await a.previewLegacySavedRestore(
          target,
          20,
          "depth-preserving",
        );
        const before = await Promise.all(
          setup.incoming.map((g: any) => read("target", g.id)),
        );
        const oldCaches = await Promise.all(
          setup.cacheKeys.map((k: any) => read("cache", k)),
        );
        IDBObjectStore.prototype.put = function (...args) {
          if (this.name === "cache" && ++cacheWrites === 2)
            throw new DOMException(
              "Injected cache quota",
              "QuotaExceededError",
            );
          return put.apply(this, args);
        };
        const quota = await fail(() =>
          a.commitLegacySavedRestore(target, fresh, "depth-preserving"),
        );
        IDBObjectStore.prototype.put = put;
        const rollback =
          a.equalRestoreValue(
            before,
            await Promise.all(
              setup.incoming.map((g: any) => read("target", g.id)),
            ),
          ) &&
          a.equalRestoreValue(
            oldCaches,
            await Promise.all(
              setup.cacheKeys.map((k: any) => read("cache", k)),
            ),
          ) &&
          a.equalRestoreValue(
            fresh,
            await a.previewLegacySavedRestore(target, 20, "depth-preserving"),
          ) &&
          !(await read("meta", "legacyReceipt"));
        const changedPreview = await fail(() =>
          a.commitLegacySavedRestore(
            target,
            { ...fresh, cacheUpdates: fresh.cacheUpdates + 1 },
            "depth-preserving",
          ),
        );
        const mismatchRollback =
          a.equalRestoreValue(
            before,
            await Promise.all(
              setup.incoming.map((g: any) => read("target", g.id)),
            ),
          ) &&
          a.equalRestoreValue(
            oldCaches,
            await Promise.all(
              setup.cacheKeys.map((k: any) => read("cache", k)),
            ),
          ) &&
          !(await read("meta", "legacyReceipt"));
        const cancel = new AbortController();
        IDBObjectStore.prototype.put = function (...args) {
          const request = put.apply(this, args);
          if (this.name === "cache")
            request.addEventListener(
              "success",
              () => cancel.abort(new Error("Cancelled after cache write")),
              { once: true },
            );
          return request;
        };
        const cancelled = await fail(() =>
          a.commitLegacySavedRestore(
            target,
            fresh,
            "depth-preserving",
            cancel.signal,
          ),
        );
        IDBObjectStore.prototype.put = put;
        const cancelRollback =
          a.equalRestoreValue(
            before,
            await Promise.all(
              setup.incoming.map((g: any) => read("target", g.id)),
            ),
          ) &&
          a.equalRestoreValue(
            oldCaches,
            await Promise.all(
              setup.cacheKeys.map((k: any) => read("cache", k)),
            ),
          ) &&
          !(await read("meta", "legacyReceipt")) &&
          a.equalRestoreValue(
            fresh,
            await a.previewLegacySavedRestore(target, 20, "depth-preserving"),
          );
        const receipt = await a.commitLegacySavedRestore(
          target,
          fresh,
          "depth-preserving",
        );
        const replay = await a.commitLegacySavedRestore(
          target,
          fresh,
          "depth-preserving",
        );
        const games = await Promise.all(
          setup.incoming.map((g: any) => read("target", g.id)),
        );
        const caches = await Promise.all(
          setup.cacheKeys.map((key: any) => read("cache", key)),
        );
        return {
          preview,
          historical,
          wrongPolicy,
          cacheDepthKept:
            caches[0].evaluations[0].depth === 25 &&
            caches[0].updatedAt === 900,
          malformed,
          malformedKept,
          noConsent,
          retention,
          stale,
          quota,
          rollback,
          changedPreview,
          mismatchRollback,
          cancelled,
          cancelRollback,
          whole,
          receipt,
          replay,
          exactGames: games.every((g: any, i: number) =>
            a.equalRestoreValue(g, expected.games[i]),
          ),
          exactCaches: caches.every((c: any, i: number) =>
            a.equalRestoreValue(c, expected.caches[i]),
          ),
          localKept:
            games[0].name === "Kept name" &&
            games[0].session.ply === 3 &&
            games[0].session.evaluations[0].depth === 25 &&
            games[0].session.practiceSourceLabel === "Local practice" &&
            games[0].collections.includes("local") &&
            games[0].collections.includes("fixture") &&
            games[0].sourceUrl === "https://example.invalid/local" &&
            games[0].playedAt === 123 &&
            games[0].timeClass === "rapid" &&
            games[0].downloadOnly === false,
          distinctOptions:
            games[1].session.options.depth === 20 && games[1].session.ply === 2,
          improved:
            games[2].session.evaluations[1].depth === 12 &&
            games[2].session.ply === setup.incoming[2].session.ply,
          stagedCount: await req(
            target.transaction("incoming").objectStore("incoming").count(),
          ),
        };
      } finally {
        IDBObjectStore.prototype.getAll = getAll;
        IDBObjectStore.prototype.put = put;
        target.close();
        w.source.close();
      }
    },
    { setup, expected },
  );
  expect(result.preview).toMatchObject({
    added: 1,
    identical: 1,
    conflicts: 3,
    metadataChanges: 3,
    nameChanges: 0,
    membershipChanges: 3,
    sourceChanges: 0,
    downloadOnlyChanges: 1,
    selectedPlyChanges: 1,
    evaluationChanges: 1,
    localOptionsPreserved: 1,
    cacheAdds: 1,
    cacheUpdates: 4,
    cacheDepthRegressions: 0,
    cacheDeeperRetained: 4,
    cacheEvaluationReplacements: 0,
  });
  expect(result.malformed).toContain("unsupported or lossy");
  expect(result.malformedKept).toBe(true);
  expect(result.historical).toMatchObject({
    cacheDepthRegressions: 1,
    cacheDeeperRetained: 0,
    cacheEvaluationReplacements: 1,
  });
  expect(result.cacheDepthKept).toBe(true);
  expect(result.wrongPolicy).toContain("explicit matching merge");
  expect(result.noConsent).toContain("explicit matching merge");
  expect(result.retention).toContain("cache eviction unsupported");
  expect(result.stale).toContain("stale target preview");
  expect(result.quota).toContain("Injected cache quota");
  expect(result.changedPreview).toContain("preview changed");
  expect(result.cancelled).toContain("Cancelled after cache write");
  expect(result.mismatchRollback).toBe(true);
  expect(result.cancelRollback).toBe(true);
  expect(result.receipt).toEqual(result.replay);
  expect(result).toMatchObject({
    rollback: true,
    whole: 0,
    exactGames: true,
    exactCaches: true,
    localKept: true,
    distinctOptions: true,
    improved: true,
    stagedCount: 5,
  });
  console.log("Legacy Saved/cache parity", result.preview);
});
