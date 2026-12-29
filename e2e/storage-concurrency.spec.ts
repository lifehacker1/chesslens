import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { openMobileTab } from "./mobile-helpers";
let bundle = "";
test.beforeAll(async () => {
  const result = await build({
    stdin: {
      contents:
        'export * from "./src/reviewStorage.ts"; export * from "./src/backgroundJobs.ts"; export * from "./src/archiveLibrary.ts"; export * from "./src/filteredGames.ts"; export * from "./src/jobs.ts"; export * from "./src/engine.ts";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
  });
  bundle = result.outputFiles[0].text;
});
test.beforeEach(async ({ context }) => {
  // Test-only module route; no test hooks ship in the app.
  await context.route("**/__storage-harness.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__storage-harness.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Storage regression</title>",
    }),
  );
});
test("competing tabs preserve analysis, collections and manual saves", async ({
  context,
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const other = await context.newPage();
  await other.goto("/__storage-harness.html");
  const session = {
    version: 1,
    pgn: '[White "Concurrent Alice"]\n[Black "Concurrent Bob"]\n\n1. e4 e5 *',
    ply: 0,
    flipped: false,
    view: "review",
    source: "pgn",
    options: {
      depth: 12,
      movetime: 2000,
      hash: 16,
      multiPV: 3,
      engine: {
        id: "stockfish-19-lite",
        name: "Stockfish 19 Lite",
        url: "./engine/stockfish-19-lite-single.js",
      },
    },
    evaluations: {},
    running: false,
    updatedAt: 1,
    branch: null,
    branchMove: null,
    branchCaptures: null,
    betterMovesOpen: false,
  };
  await page.evaluate(async (s) => {
    const api = await import("/__storage-harness.js");
    await api.saveGame(s);
  }, session);
  await Promise.all(
    [page, other].map((tab, index) =>
      tab.evaluate(
        async ({ session, index }) => {
          const api = await import("/__storage-harness.js");
          await Promise.all(
            Array.from({ length: 12 }, (_, i) =>
              api.saveGame(
                {
                  ...session,
                  ply: index,
                  updatedAt: 100 + i * 2 + index,
                  evaluations: {
                    [index]: {
                      cp: 10,
                      depth: i + 10,
                      best: index ? "e7e5" : "e2e4",
                    },
                  },
                },
                undefined,
                { collections: [index ? "b" : "a"], downloadOnly: true },
              ),
            ),
          );
        },
        { session, index },
      ),
    ),
  );
  const saved = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    return (await api.listSavedGames())[0];
  });
  expect(Object.keys(saved.session.evaluations)).toEqual(["0", "1"]);
  expect(saved.session.evaluations[0].depth).toBe(21);
  expect(saved.session.evaluations[1].depth).toBe(21);
  expect(saved.collections.sort()).toEqual(["a", "b"]);
  expect(saved.downloadOnly).toBe(false);
  expect(saved.session.updatedAt).toBe(123);
  expect(saved.session.ply).toBe(1);
  const app = await context.newPage();
  await app.goto("/");
  await openMobileTab(app, "Games");
  await app.getByRole("button", { name: "PGN imports", exact: true }).click();
  await expect(app.locator(".saved-game-card")).toContainText(
    "Concurrent Alice",
  );
  await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const g = (await api.listSavedGames())[0];
    await api.saveGame(g.session, "Renamed from another tab", {
      downloadOnly: false,
    });
  });
  await expect(app.locator(".saved-game-card")).toContainText(
    "Renamed from another tab",
  );
  await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const g = (await api.listSavedGames())[0];
    await Promise.all([
      api.removeGameCollection(g.id, "a"),
      api.removeGameCollection(g.id, "b"),
    ]);
  });
  const remaining = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    return await api.listSavedGames();
  });
  expect(remaining).toHaveLength(1);
  expect(remaining[0].collections).toEqual([]);
});
test("background jobs wait across tabs and queued cancellation releases cleanly", async ({
  context,
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const other = await context.newPage();
  await other.goto("/__storage-harness.html");
  const first = page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    return api.withBackgroundJob(new AbortController().signal, async () => {
      (window as any).jobStarted = true;
      await new Promise<void>(
        (resolve) => ((window as any).releaseJob = resolve),
      );
      return "first";
    });
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).jobStarted))
    .toBe(true);
  const second = other.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const c = new AbortController();
    (window as any).cancelJob = () => c.abort();
    try {
      return await api.withBackgroundJob(c.signal, async () => {
        (window as any).secondStarted = true;
        return "second";
      });
    } catch (e) {
      return (e as Error).name;
    }
  });
  await expect
    .poll(() =>
      other.evaluate(
        async () => (await navigator.locks.query()).pending?.length,
      ),
    )
    .toBe(1);
  expect(
    await other.evaluate(() => (window as any).secondStarted),
  ).toBeUndefined();
  await other.evaluate(() => (window as any).cancelJob());
  expect(await second).toBe("AbortError");
  await page.evaluate(() => (window as any).releaseJob());
  expect(await first).toBe("first");
  expect(
    await other.evaluate(async () => {
      const api = await import("/__storage-harness.js");
      return api.withBackgroundJob(
        new AbortController().signal,
        async () => "resumed",
      );
    }),
  ).toBe("resumed");
});

for (const [gameCount, plies] of [
  [1000, 10],
  [100, 200],
])
  test(`library stress: ${gameCount} games of ${plies} plies`, async ({
    page,
  }, testInfo) => {
    await page.goto("/__storage-harness.html");
    await page.evaluate(
      async ({ gameCount, plies }) => {
        const api = await import("/__storage-harness.js");
        const games = Array.from({ length: gameCount }, (_, i) => {
          let pgn =
            '[Event "Benchmark ' +
            i +
            '"]\n[White "Benchmark Alice"]\n[Black "Benchmark Bob"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 *';
          if (plies === 200)
            pgn =
              '[Event "Long benchmark ' +
              i +
              '"]\n[White "Benchmark Alice"]\n[Black "Benchmark Bob"]\n\n' +
              Array.from(
                { length: 50 },
                (_, n) => `${n * 2 + 1}. Nf3 Nf6 ${n * 2 + 2}. Ng1 Ng8`,
              ).join(" ") +
              " *";
          return {
            id: api.canonicalPgn(pgn),
            name: "Benchmark " + i,
            session: {
              version: 1,
              pgn,
              ply: 0,
              flipped: false,
              view: "review",
              source: "pgn",
              options: {
                depth: 12,
                movetime: 2000,
                hash: 16,
                multiPV: 3,
                engine: {
                  id: "stockfish-19-lite",
                  name: "Stockfish Lite",
                  url: "./engine/stockfish-19-lite-single.js",
                },
              },
              evaluations: Object.fromEntries(
                Array.from({ length: plies + 1 }, (_, j) => [
                  j,
                  { cp: 0, depth: 12, best: "" },
                ]),
              ),
              running: false,
              updatedAt: i + 1,
              branch: null,
              branchMove: null,
              branchCaptures: null,
              betterMovesOpen: false,
            },
          };
        });
        await new Promise<void>((resolve, reject) => {
          const r = indexedDB.open("chesslens-reviews", 1);
          r.onupgradeneeded = () => {
            r.result.createObjectStore("sessions");
            r.result.createObjectStore("games", { keyPath: "id" });
          };
          r.onsuccess = () => {
            const db = r.result;
            const tx = db.transaction("games", "readwrite");
            games.forEach((g) => tx.objectStore("games").put(g));
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
        });
      },
      { gameCount, plies },
    );
    await page.goto("/");
    const start = Date.now();
    await openMobileTab(page, "Games");
    await page
      .getByRole("button", { name: "PGN imports", exact: true })
      .click();
    await expect(page.locator(".game-row.saved-game-card")).toHaveCount(30, {
      timeout: 30000,
    });
    const libraryMs = Date.now() - start;
    const patternsStart = Date.now();
    await openMobileTab(page, "My Patterns");
    await expect(
      page.getByRole("region", { name: "Personal weakness dashboard" }),
    ).toContainText(
      `${(gameCount * plies) / 2} analysed moves across ${gameCount} games`,
      { timeout: 60000 },
    );
    const metrics = {
      games: gameCount,
      pliesPerGame: plies,
      libraryMs,
      dashboardMs: Date.now() - patternsStart,
      project: testInfo.project.name,
    };
    console.log("Library benchmark", JSON.stringify(metrics));
    await testInfo.attach("library-benchmark", {
      body: JSON.stringify(metrics, null, 2),
      contentType: "application/json",
    });
  });

test("queued analysis uses the current collection manifest", async ({
  page,
  context,
}) => {
  await page.goto("/__storage-harness.html");
  const other = await context.newPage();
  await other.goto("/__storage-harness.html");
  const collection = {
    version: 1,
    id: "queued",
    username: "queued",
    archives: [],
    finished: [],
    state: "complete",
    analysis: "paused",
    updatedAt: 1,
    error: "",
    skipped: 0,
  };
  await page.evaluate(async (c) => {
    const api = await import("/__storage-harness.js");
    await api.storeCollection(c);
  }, collection);
  const holder = page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    await api.withBackgroundJob(
      new AbortController().signal,
      () =>
        new Promise<void>((resolve) => {
          (window as any).releaseJob = resolve;
        }),
    );
  });
  await expect
    .poll(() => page.evaluate(() => typeof (window as any).releaseJob))
    .toBe("function");
  const queued = other.evaluate(async (c) => {
    const api = await import("/__storage-harness.js");
    await api.analyseCollection(
      c,
      {
        depth: 12,
        movetime: 2000,
        hash: 16,
        multiPV: 3,
        engine: {
          id: "stockfish-19-lite",
          name: "Stockfish Lite",
          url: "./engine/stockfish-19-lite-single.js",
        },
      },
      new AbortController().signal,
      () => {},
    );
  }, collection);
  await expect
    .poll(() =>
      other.evaluate(
        async () => (await navigator.locks.query()).pending?.length,
      ),
    )
    .toBe(1);
  await page.evaluate(async (c) => {
    const api = await import("/__storage-harness.js");
    await api.storeCollection({
      ...c,
      archives: ["new-month"],
      finished: ["new-month"],
      updatedAt: 2,
    });
    (window as any).releaseJob();
  }, collection);
  await Promise.all([holder, queued]);
  const current = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    return (await api.collections())[0];
  });
  expect(current.finished).toEqual(["new-month"]);
  expect(current.analysis).toBe("complete");
});

test("filtered Chess.com jobs point-read only selected records in a 10,000-game library", async ({
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const short = '[Event "Selected fixture TOKEN"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const long =
      '[Event "Selected fixture TOKEN"]\n\n' +
      Array.from(
        { length: 20 },
        (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`,
      ).join(" ") +
      " *";
    const ids = [api.canonicalPgn(short), api.canonicalPgn(long)];
    const options = { ...api.defaultOptions, cpuMode: "single" };
    const evaluations = Object.fromEntries(
      Array.from({ length: 81 }, (_, i) => [
        i,
        {
          cp: i - 40,
          depth: 20,
          best: ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4],
        },
      ]),
    );
    function record(i: number) {
      const analysed = i >= 9000 && i < 10000;
      return {
        id: ids[+analysed].replace("TOKEN", String(i)),
        name: `Saved name ${i}`,
        sourceUrl: `https://www.chess.com/game/live/${i}`,
        playedAt: 1700000000000 + i,
        timeClass: "blitz",
        collections: ["keep-collection"],
        downloadOnly: true,
        session: {
          version: 1,
          pgn: (analysed ? long : short).replace("TOKEN", String(i)),
          ply: 2,
          flipped: false,
          view: "review",
          source: "chesscom",
          options,
          evaluations: analysed ? evaluations : {},
          running: false,
          updatedAt: 100 + i,
          branch: null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: false,
        },
      };
    }
    function incoming(i: number) {
      return {
        pgn: record(i).session.pgn,
        url: `https://www.chess.com/game/live/${20000 + i}`,
        end_time: 1700000000 + i,
        time_class: "rapid",
        time_control: "600",
        rated: true,
        rules: "chess",
        white: { username: "fixture", rating: 1234, result: "win" },
        black: { username: "synthetic", rating: 1234, result: "resigned" },
      };
    }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions");
        r.result.createObjectStore("games", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readwrite");
      for (let i = 0; i < 10000; i++) tx.objectStore("games").put(record(i));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
    const proto = IDBObjectStore.prototype,
      get = proto.get,
      put = proto.put;
    const scans = [
      "getAll",
      "getAllKeys",
      "openCursor",
      "openKeyCursor",
    ] as const;
    const originalScans = Object.fromEntries(scans.map((n) => [n, proto[n]]));
    const isGames = (store: IDBObjectStore) =>
      store.name === "games" &&
      store.transaction.db.name === "chesslens-reviews";
    const selected = new Set(
      [0, 1, 2, 3, 9000, 10000].map((i) => record(i).id),
    );
    let full = 0,
      unexpected = 0,
      readOnly = 0,
      writes = 0;
    let cancelOnRead: AbortController | undefined,
      failOnWrite: string | undefined;
    for (const n of scans)
      (proto as any)[n] = function (...args: any[]) {
        if (isGames(this)) {
          full++;
          throw Error("Whole Saved library read forbidden for selected jobs");
        }
        return (originalScans[n] as any).apply(this, args);
      };
    proto.get = function (...args) {
      const request = get.apply(this, args);
      if (isGames(this)) {
        if (!selected.has(String(args[0]))) {
          unexpected++;
          throw Error("Unselected Saved game read");
        }
        if (this.transaction.mode === "readonly") {
          readOnly++;
          if (cancelOnRead && args[0] === record(1).id)
            request.addEventListener("success", () => cancelOnRead?.abort(), {
              once: true,
            });
        }
      }
      return request;
    };
    proto.put = function (...args) {
      if (isGames(this)) {
        if (args[0].id === failOnWrite)
          throw new DOMException(
            "Injected selected write quota",
            "QuotaExceededError",
          );
        writes++;
      }
      return put.apply(this, args);
    };
    const saveProgress: string[] = [],
      analysisProgress: string[] = [],
      quotaProgress: string[] = [];
    let manualError = "",
      manualDone = false;
    const fail = async (promise: Promise<unknown>) =>
      promise.then(
        () => "unexpected success",
        (e: unknown) => String(e),
      );
    let cancelled = "",
      quota = "";
    const start = Date.now();
    try {
      await api.saveFilteredGames(
        [incoming(0), incoming(10000), incoming(0)],
        options,
        false,
        new AbortController().signal,
        (s: string) => saveProgress.push(s),
      );
      await api.saveFilteredGames(
        [incoming(9000), incoming(9000)],
        options,
        true,
        new AbortController().signal,
        (s: string) => {
          analysisProgress.push(s);
          if (analysisProgress.length !== 1) return;
          // A manual writer updates this game between duplicate selections.
          // Park the batch at its ordinary checkpoint until the separate
          // transaction commits; the next point reader must see the new ply.
          const job = api
            .jobSnapshot()
            .find(
              (j: any) =>
                j.label === "Analyse filtered games" && j.state === "running",
            );
          api.controlJob(job.id, "pause");
          const current = record(9000);
          void api
            .saveGame(
              {
                ...current.session,
                ply: 7,
                flipped: true,
                updatedAt: Date.now(),
                evaluations: {
                  ...evaluations,
                  0: { cp: 321, depth: 25, best: "g1f3" },
                },
              },
              "Manual rename",
              { collections: ["manual-collection"], downloadOnly: false },
            )
            .then(
              () => {
                manualDone = true;
              },
              (e: unknown) => {
                manualError = String(e);
              },
            )
            .finally(() => api.controlJob(job.id, "resume"));
        },
      );
      cancelOnRead = new AbortController();
      cancelled = await fail(
        api.saveFilteredGames(
          [incoming(1)],
          options,
          false,
          cancelOnRead.signal,
          () => {},
        ),
      );
      cancelOnRead = undefined;
      failOnWrite = record(2).id;
      quota = await fail(
        api.saveFilteredGames(
          [incoming(3), incoming(2), incoming(4)],
          options,
          false,
          new AbortController().signal,
          (s: string) => quotaProgress.push(s),
        ),
      );
    } finally {
      proto.get = get;
      proto.put = put;
      for (const n of scans) (proto as any)[n] = originalScans[n];
    }
    const jobMs = Date.now() - start;
    const actual = new Map<string, any>();
    let untouched = 0,
      total = 0;
    // Independent exact streamed oracle. Instrumentation excluded only here,
    // not during the actual game jobs.
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readonly");
      const changed = new Set([0, 3, 9000, 10000].map((i) => record(i).id));
      const r = tx.objectStore("games").openCursor();
      r.onsuccess = () => {
        try {
          const c = r.result;
          if (!c) return;
          total++;
          if (changed.has(String(c.key))) actual.set(String(c.key), c.value);
          else {
            const i = Number(/^Saved name (\d+)$/.exec(c.value.name)?.[1]);
            if (
              !Number.isInteger(i) ||
              i < 0 ||
              i >= 10000 ||
              JSON.stringify(c.value) !== JSON.stringify(record(i))
            )
              throw Error("Unselected or failed record changed: " + c.key);
            untouched++;
          }
          c.continue();
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    const raw = actual.get(record(0).id),
      partial = actual.get(record(3).id),
      added = actual.get(record(10000).id),
      analysed = actual.get(record(9000).id);
    const rawMatches = (i: number, g: any) =>
      JSON.stringify(g) ===
      JSON.stringify({
        ...record(i),
        ...{
          sourceUrl: incoming(i).url,
          playedAt: incoming(i).end_time * 1000,
          timeClass: "rapid",
          downloadOnly: false,
        },
        session: api.validateSession(record(i).session),
      });
    return {
      full,
      unexpected,
      readOnly,
      writes,
      total,
      untouched,
      jobMs,
      saveProgress,
      analysisProgress,
      quotaProgress,
      cancelled,
      quota,
      manualDone,
      manualError,
      rawMatches: rawMatches(0, raw) && rawMatches(3, partial),
      added: {
        sourceUrl: added.sourceUrl,
        downloadOnly: added.downloadOnly,
        pgn: added.session.pgn,
        options: added.session.options,
      },
      expectedAdded: {
        sourceUrl: incoming(10000).url,
        downloadOnly: false,
        pgn: incoming(10000).pgn,
        options,
      },
      analysed: {
        name: analysed.name,
        collections: analysed.collections,
        ply: analysed.session.ply,
        flipped: analysed.session.flipped,
        sourceUrl: analysed.sourceUrl,
        downloadOnly: analysed.downloadOnly,
        options: analysed.session.options,
        evaluations: analysed.session.evaluations,
      },
      expectedAnalysed: {
        name: "Manual rename",
        collections: ["keep-collection", "manual-collection"],
        ply: 7,
        flipped: true,
        sourceUrl: incoming(9000).url,
        downloadOnly: false,
        options,
        evaluations: {
          ...evaluations,
          0: { cp: 321, depth: 25, best: "g1f3" },
        },
      },
    };
  });
  expect(result).toMatchObject({
    full: 0,
    unexpected: 0,
    readOnly: 8,
    writes: 9,
    total: 10001,
    untouched: 9997,
    saveProgress: ["Saved 1/3 games", "Saved 2/3 games", "Saved 3/3 games"],
    analysisProgress: [
      "Analysed and saved 1/2 games",
      "Analysed and saved 2/2 games",
    ],
    quotaProgress: ["Saved 1/3 games"],
    manualDone: true,
    manualError: "",
    rawMatches: true,
  });
  expect(result.cancelled).toMatch(/AbortError|aborted|Cancelled/i);
  expect(result.quota).toContain("Injected selected write quota");
  expect(result.added).toEqual(result.expectedAdded);
  expect(result.analysed).toEqual(result.expectedAnalysed);
  console.log("Selected job fixture", {
    records: result.total,
    untouched: result.untouched,
    pointReads: result.readOnly,
    writes: result.writes,
    wholeReads: result.full,
    jobMs: result.jobMs,
  });
});

test("latest-game lookup preserves legacy newest and tie order with bounded validation", async ({
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const short = '[Event "Latest fixture TOKEN"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const long =
      '[Event "Latest fixture TOKEN"]\n\n' +
      Array.from(
        { length: 20 },
        (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`,
      ).join(" ") +
      " *";
    const templates = [api.canonicalPgn(short), api.canonicalPgn(long)];
    const options = { ...api.defaultOptions, cpuMode: "single" };
    const url = "https://www.chess.com/game/live/latest-fixture";
    function record(i: number) {
      const analysed = i >= 9000;
      const pgn = (analysed ? long : short).replace("TOKEN", String(i));
      const g = {
        id: templates[+analysed].replace("TOKEN", String(i)),
        name: `Fixture ${i}`,
        sourceUrl: i <= 4 ? url : `https://www.chess.com/game/live/${i}`,
        collections: ["kept"],
        downloadOnly: false,
        session: {
          version: 1,
          pgn,
          ply: 2,
          flipped: false,
          view: "review",
          source: "chesscom",
          options,
          evaluations: analysed
            ? Object.fromEntries(
                Array.from({ length: 81 }, (_, n) => [
                  n,
                  { cp: n - 40, depth: 20, best: "g1f3" },
                ]),
              )
            : {},
          updatedAt: i <= 4 ? [100, 300, 300, 500, 600][i] : 1000 + i,
          running: false,
          branch: null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: false,
        },
      };
      if (i === 3) g.session.version = 99;
      if (i === 4) (g as any).name = null;
      if (i === 2) {
        g.session.ply = 3;
        g.session.flipped = true;
      }
      return g;
    }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions");
        r.result.createObjectStore("games", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readwrite");
      for (let i = 0; i < 10000; i++) tx.objectStore("games").put(record(i));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
    // Independent reference: the legacy reader validates and stably sorts
    // matching objects in IDB key order; nonmatches cannot affect the winner.
    const matching = [0, 1, 2, 3, 4]
      .map(record)
      .sort((a, b) => indexedDB.cmp(a.id, b.id));
    const expected = matching
      .flatMap((g) => {
        const session = api.validateSession(g.session);
        return session && typeof g.name === "string" ? [{ ...g, session }] : [];
      })
      .sort((a, b) => b.session.updatedAt - a.session.updatedAt)[0];
    const proto = IDBObjectStore.prototype;
    const originalGetAll = proto.getAll,
      originalGet = proto.get,
      originalPut = proto.put,
      originalOpen = proto.openCursor;
    const valueProto = IDBCursorWithValue.prototype;
    const valueDescriptor = Object.getOwnPropertyDescriptor(
      valueProto,
      "value",
    )!;
    let scanned = 0,
      validated = 0,
      full = 0,
      writes = 0,
      opens = 0;
    let active: AbortController | undefined,
      fail = false;
    const isGames = (s: IDBObjectStore) =>
      s.name === "games" && s.transaction.db.name === "chesslens-reviews";
    proto.getAll = function (...args) {
      if (isGames(this)) {
        full++;
        throw Error("Whole library read");
      }
      return originalGetAll.apply(this, args);
    };
    proto.get = function (...args) {
      if (isGames(this)) throw Error("Unexpected point read");
      return originalGet.apply(this, args);
    };
    proto.put = function (...args) {
      if (isGames(this)) {
        writes++;
        throw Error("Unexpected write");
      }
      return originalPut.apply(this, args);
    };
    proto.openCursor = function (...args) {
      if (isGames(this)) opens++;
      return originalOpen.apply(this, args);
    };
    Object.defineProperty(valueProto, "value", {
      ...valueDescriptor,
      get() {
        const g = valueDescriptor.get!.call(this);
        if (!isGames(this.source)) return g;
        scanned++;
        if (active && scanned === 10) active.abort();
        if (fail && scanned === 10) throw Error("Injected cursor read failure");
        const session = g.session;
        Object.defineProperty(g, "session", {
          enumerable: true,
          configurable: true,
          get() {
            validated++;
            if (g.sourceUrl !== url && g.id !== record(9000).id)
              throw Error("Unrelated session was materialized for validation");
            return session;
          },
        });
        return g;
      },
    });
    const reject = (p: Promise<unknown>) =>
      p.then(
        () => "unexpected success",
        (e) => String(e),
      );
    const start = Date.now();
    let selected, tie, noMatch, cancelled, failed, normalScans, sessionReads;
    try {
      selected = await api.findLatestSavedGame(
        record(0).id,
        url,
        new AbortController().signal,
      );
      tie = await api.findLatestSavedGame(
        record(9000).id,
        url,
        new AbortController().signal,
      );
      noMatch = await api.findLatestSavedGame(
        "missing",
        "other",
        new AbortController().signal,
      );
      normalScans = scanned;
      sessionReads = validated;
      scanned = 0;
      active = new AbortController();
      cancelled = await reject(
        api.findLatestSavedGame("missing", "other", active.signal),
      );
      active = undefined;
      scanned = 0;
      fail = true;
      failed = await reject(
        api.findLatestSavedGame(
          "missing",
          "other",
          new AbortController().signal,
        ),
      );
    } finally {
      proto.getAll = originalGetAll;
      proto.get = originalGet;
      proto.put = originalPut;
      proto.openCursor = originalOpen;
      Object.defineProperty(valueProto, "value", valueDescriptor);
    }
    const ms = Date.now() - start;
    const exact = await new Promise<number>((resolve, reject) => {
      let n = 0;
      const tx = db.transaction("games", "readonly");
      const cursor = tx.objectStore("games").openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        const idx = Number(/Latest fixture (\d+)/.exec(String(c.key))?.[1]);
        if (
          !Number.isInteger(idx) ||
          JSON.stringify(c.value) !== JSON.stringify(record(idx))
        ) {
          reject(Error("Changed fixture record"));
          tx.abort();
          return;
        }
        n++;
        c.continue();
      };
      tx.oncomplete = () => resolve(n);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    return {
      selected,
      expected,
      expectedTieWinnerId: record(1).id,
      tie,
      expectedCanonical: {
        ...record(9000),
        session: api.validateSession(record(9000).session),
      },
      noMatch,
      cancelled,
      failed,
      normalScans,
      sessionReads,
      exact,
      full,
      writes,
      opens,
      ms,
    };
  });
  expect(result.selected).toEqual(result.expected);
  expect(result.selected.id).toBe(result.expectedTieWinnerId);
  expect(result.tie).toEqual(result.expectedCanonical);
  expect(result.selected.id).not.toBe(result.tie.id);
  expect(result.noMatch).toBeNull();
  expect(result.cancelled).toMatch(/AbortError|aborted/i);
  expect(result.failed).toContain("Injected cursor read failure");
  expect(result).toMatchObject({
    normalScans: 30000,
    exact: 10000,
    full: 0,
    writes: 0,
    opens: 5,
  });
  expect(result.sessionReads).toBeLessThanOrEqual(18);
  console.log("Latest lookup fixture", {
    scans: result.normalScans,
    sessionReads: result.sessionReads,
    untouched: result.exact,
    ms: result.ms,
  });
});

test("collection analysis streams 10,000 records and never recreates removed games", async ({
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const short = '[Event "Collection fixture TOKEN"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const long =
      '[Event "Collection fixture TOKEN"]\n\n' +
      Array.from(
        { length: 20 },
        (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`,
      ).join(" ") +
      " *";
    const ids = [api.canonicalPgn(short), api.canonicalPgn(long)];
    const options = { ...api.defaultOptions, cpuMode: "single" };
    const evaluations = Object.fromEntries(
      Array.from({ length: 81 }, (_, i) => [
        i,
        {
          cp: i - 40,
          depth: 30,
          best: ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4],
        },
      ]),
    );
    const selected = [9000, 9001, 9002, 9003];
    const id = (i: number) => ids[+(i >= 9000)].replace("TOKEN", String(i));
    function record(i: number) {
      const analysed = i >= 9000;
      return {
        id: id(i),
        name: `Collection fixture ${i}`,
        sourceUrl: `https://www.chess.com/game/live/${i}`,
        collections:
          selected.includes(i) || i === 9004 ? ["batch", "other"] : ["other"],
        downloadOnly: true,
        session: {
          version: i === 9004 ? 99 : 1,
          pgn: (analysed ? long : short).replace("TOKEN", String(i)),
          ply: 2,
          flipped: false,
          view: "review",
          source: "chesscom",
          options,
          evaluations: analysed ? evaluations : {},
          running: false,
          updatedAt: selected.includes(i)
            ? 100000 - Math.floor((i - 9000) / 2)
            : i,
          branch: null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: false,
        },
      };
    }
    const collection = {
      version: 1,
      id: "batch",
      username: "batch",
      archives: [],
      finished: [],
      state: "complete",
      analysis: "paused",
      updatedAt: 1,
      error: "",
      skipped: 0,
    };
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("chesslens-reviews");
      request.onupgradeneeded = () => {
        request.result.createObjectStore("sessions");
        request.result.createObjectStore("games", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readwrite");
      for (let i = 0; i < 10000; i++) tx.objectStore("games").put(record(i));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    await api.storeCollection(collection);
    const proto = IDBObjectStore.prototype;
    const { get, put, openCursor, getAll, getAllKeys, openKeyCursor } = proto;
    const isGames = (s: IDBObjectStore) =>
      s.name === "games" && s.transaction.db.name === "chesslens-reviews";
    let scans = 0,
      rows = 0,
      full = 0,
      unexpected = 0;
    const reads: string[] = [],
      writes: string[] = [];
    let quotaKey = "",
      cancelRead: AbortController | undefined;
    const fail = (p: Promise<unknown>) =>
      p.then(() => "unexpected success", String);
    const run = (signal: AbortSignal, progress: (s: string) => void) =>
      api.analyseCollection(collection, options, signal, progress);
    for (const name of ["getAll", "getAllKeys", "openKeyCursor"] as const) {
      const orig = proto[name];
      (proto as any)[name] = function (...args: any[]) {
        if (isGames(this)) {
          full++;
          throw new Error("Whole-library materialization forbidden");
        }
        return (orig as any).apply(this, args);
      };
    }
    proto.openCursor = function (...args) {
      const request = openCursor.apply(this, args);
      if (isGames(this)) {
        scans++;
        request.addEventListener("success", () => {
          if (request.result) rows++;
        });
      }
      return request;
    };
    proto.get = function (...args) {
      const request = get.apply(this, args);
      if (isGames(this)) {
        if (!selected.some((i) => id(i) === args[0])) unexpected++;
        if (this.transaction.mode === "readonly") {
          reads.push(String(args[0]));
          if (cancelRead)
            request.addEventListener("success", () => cancelRead?.abort(), {
              once: true,
            });
        }
      }
      return request;
    };
    proto.put = function (...args) {
      if (isGames(this)) {
        if (args[0].id === quotaKey)
          throw new DOMException(
            "Injected collection quota",
            "QuotaExceededError",
          );
        writes.push(args[0].id);
      }
      return put.apply(this, args);
    };
    let cancelled = "",
      quota = "",
      quotaState = "",
      pausedState = "",
      finalState = "",
      staleWrites: boolean[] = [],
      quotaPreserved = false,
      cancelPreserved = false,
      manualError = "";
    // Independent point oracle bypasses instrumentation, but never writes.
    const raw = (i: number) =>
      new Promise<any>((resolve, reject) => {
        const tx = db.transaction("games", "readonly");
        const request = get.call(tx.objectStore("games"), id(i));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const progress: string[] = [];
    const start = Date.now();
    try {
      quotaKey = id(9001);
      quota = await fail(run(new AbortController().signal, () => {}));
      quotaState = (await api.collections())[0].analysis;
      quotaPreserved = (
        await Promise.all(
          [9001, 9002, 9003].map(
            async (i) =>
              JSON.stringify(await raw(i)) === JSON.stringify(record(i)),
          ),
        )
      ).every(Boolean);
      const afterQuota = JSON.stringify(await raw(9000));
      quotaKey = "";
      cancelRead = new AbortController();
      cancelled = await fail(run(cancelRead.signal, () => {}));
      pausedState = (await api.collections())[0].analysis;
      cancelPreserved = JSON.stringify(await raw(9000)) === afterQuota;
      cancelRead = undefined;
      await run(new AbortController().signal, (s) => {
        if (!/^(Analysed |Processed |Skipped removed game )/.test(s)) return;
        progress.push(s);
        if (progress.length !== 1) return;
        const job = api
          .jobSnapshot()
          .find(
            (j: any) =>
              j.label === "Analyse collection: batch" && j.state === "running",
          );
        api.controlJob(job.id, "pause");
        const current = record(9001);
        void (async () => {
          await api.saveGame(
            {
              ...current.session,
              ply: 7,
              flipped: true,
              updatedAt: Date.now(),
              evaluations: {
                ...evaluations,
                0: { cp: 321, depth: 40, best: "g1f3" },
              },
            },
            "Manual rename",
            { downloadOnly: false, collections: ["manual"] },
          );
          await api.removeGameCollection(id(9002), "batch");
          await api.deleteSavedGame(id(9003));
          // An old analysis snapshot with a newer checkpoint timestamp
          // must preserve the manual board/name/deeper move and not revive
          // either removed record.
          staleWrites = await Promise.all([
            api.saveCollectionAnalysis(id(9001), "batch", {
              ...record(9001).session,
              updatedAt: Date.now() + 1,
            }),
            api.saveCollectionAnalysis(id(9002), "batch", record(9002).session),
            api.saveCollectionAnalysis(id(9003), "batch", record(9003).session),
          ]);
        })()
          .catch((error) => {
            manualError = String(error);
          })
          .finally(() => api.controlJob(job.id, "resume"));
      });
      finalState = (await api.collections())[0].analysis;
    } finally {
      Object.assign(proto, {
        get,
        put,
        openCursor,
        getAll,
        getAllKeys,
        openKeyCursor,
      });
    }
    const jobMs = Date.now() - start;
    const changed = new Map<string, any>();
    let untouched = 0;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readonly");
      const req = tx.objectStore("games").openCursor();
      req.onsuccess = () => {
        try {
          const c = req.result;
          if (!c) return;
          const index = Number(
            /^Collection fixture (\d+)$/.exec(c.value.name)?.[1],
          );
          if (selected.some((i) => id(i) === c.key))
            changed.set(String(c.key), c.value);
          else {
            if (
              !Number.isInteger(index) ||
              JSON.stringify(c.value) !== JSON.stringify(record(index))
            )
              throw Error("Unselected record changed");
            untouched++;
          }
          c.continue();
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    const manual = changed.get(id(9001)),
      removed = changed.get(id(9002));
    return {
      scans,
      rows,
      full,
      unexpected,
      reads: reads.map((k) => selected.find((i) => id(i) === k)),
      writes: writes.map((k) => selected.find((i) => id(i) === k)),
      untouched,
      jobMs,
      quota,
      quotaState,
      cancelled,
      pausedState,
      finalState,
      staleWrites,
      quotaPreserved,
      cancelPreserved,
      manualError,
      progress,
      manual: {
        name: manual.name,
        ply: manual.session.ply,
        flipped: manual.session.flipped,
        collections: manual.collections,
        downloadOnly: manual.downloadOnly,
        depth: manual.session.evaluations[0].depth,
      },
      removed: {
        collections: removed.collections,
        unchanged:
          JSON.stringify(removed.session) ===
          JSON.stringify(record(9002).session),
      },
      deleted: !changed.has(id(9003)),
    };
  });
  console.log("Collection analysis benchmark", JSON.stringify(result));
  expect(result).toMatchObject({
    scans: 3,
    rows: 30000,
    full: 0,
    unexpected: 0,
    reads: [9000, 9001, 9000, 9000, 9001, 9002, 9003],
    writes: [...Array(34).fill(9000), 9001, 9002, ...Array(18).fill(9001)],
    untouched: 9996,
    quotaState: "error",
    pausedState: "paused",
    finalState: "complete",
    staleWrites: [true, false, false],
    quotaPreserved: true,
    cancelPreserved: true,
    manualError: "",
    manual: {
      name: "Manual rename",
      ply: 7,
      flipped: true,
      collections: ["batch", "other", "manual"],
      downloadOnly: false,
      depth: 40,
    },
    removed: { collections: ["other"], unchanged: true },
    deleted: true,
  });
  expect(result.quota).toContain("Injected collection quota");
  expect(result.cancelled).toContain("Cancelled");
  expect(result.progress).toEqual([
    "Analysed 1/4 games",
    "Analysed 2/4 games",
    "Skipped removed game 3/4",
    "Skipped removed game 4/4",
  ]);
});

test("archive downloads stream URL locators and preserve exact 10,000-game history", async ({
  page,
}) => {
  await page.goto("/__storage-harness.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__storage-harness.js");
    const short = '[Event "Archive locator TOKEN"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const long =
      '[Event "Archive locator TOKEN"]\n\n' +
      Array.from(
        { length: 20 },
        (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`,
      ).join(" ") +
      " *";
    const canonical = [api.canonicalPgn(short), api.canonicalPgn(long)];
    const analysed = (i: number) => i >= 9000 && i < 10000;
    const id = (i: number) =>
      canonical[+analysed(i)].replace("TOKEN", String(i));
    const pgn = (i: number) =>
      (analysed(i) ? long : short).replace("TOKEN", String(i));
    const options = { ...api.defaultOptions, cpuMode: "single" };
    const evals = Object.fromEntries(
      Array.from({ length: 81 }, (_, i) => [
        i,
        {
          cp: i - 40,
          depth: 30,
          best: ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4],
        },
      ]),
    );
    const url = (i: number) => `https://www.chess.com/game/live/${i}`;
    const dup = url(123456),
      aliasOld = url(9004),
      aliasNew = url(234567),
      stale = url(9005),
      moved = url(345678),
      newUrl = url(456789);
    function record(i: number) {
      return {
        id: id(i),
        name: `Archive name ${i}`,
        sourceUrl: i >= 9000 && i <= 9003 ? dup : url(i),
        playedAt: 1700000000000 + i,
        timeClass: "blitz",
        collections: ["other"],
        downloadOnly: i !== 9001,
        session: {
          version: i === 9002 ? 99 : 1,
          pgn: pgn(i),
          ply: 2,
          flipped: false,
          view: "review",
          source: "chesscom",
          options,
          evaluations: analysed(i) ? evals : {},
          running: false,
          // Legacy newest-first then Map overwrite: invalid oldest skipped,
          // equal timestamps take the final primary key (9001, not 9000).
          updatedAt:
            i === 9002
              ? 1
              : i === 9000 || i === 9001
                ? 10
                : i === 9003
                  ? 20
                  : i + 100,
          branch: null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: false,
        },
      };
    }
    const incoming = (i: number, u: string) => ({
      url: u,
      pgn: pgn(i),
      rules: "chess",
      end_time: 1735689600 + i,
      time_class: "rapid",
      time_control: "600",
      rated: true,
      white: { username: "batch", rating: 1234, result: "win" },
      black: { username: "synthetic", rating: 1234, result: "resigned" },
    });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("chesslens-reviews");
      req.onupgradeneeded = () => {
        req.result.createObjectStore("sessions");
        req.result.createObjectStore("games", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readwrite");
      for (let i = 0; i < 10000; i++) tx.objectStore("games").put(record(i));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    const proto = IDBObjectStore.prototype;
    const { get, put, openCursor, getAll, getAllKeys, openKeyCursor } = proto;
    const originalFetch = window.fetch;
    const isGames = (s: IDBObjectStore) =>
      s.name === "games" && s.transaction.db.name === "chesslens-reviews";
    const known = [9001, 9002, 9004, 9005, 10003, 10004, 10006, 10007];
    let scans = 0,
      rows = 0,
      whole = 0,
      unexpected = 0,
      firstMonth = 0,
      secondMonth = 0;
    const reads: number[] = [],
      writes: number[] = [];
    let quotaKey = id(10007),
      cancel: AbortController | undefined;
    for (const name of ["getAll", "getAllKeys", "openKeyCursor"] as const) {
      const orig = proto[name];
      (proto as any)[name] = function (...args: any[]) {
        if (isGames(this)) {
          whole++;
          throw Error("Whole library materialization forbidden");
        }
        return (orig as any).apply(this, args);
      };
    }
    proto.openCursor = function (...args) {
      const req = openCursor.apply(this, args);
      if (isGames(this)) {
        scans++;
        req.addEventListener("success", () => {
          if (req.result) rows++;
        });
      }
      return req;
    };
    proto.get = function (...args) {
      const req = get.apply(this, args);
      if (isGames(this)) {
        const index = known.find((i) => id(i) === args[0]);
        if (index === undefined) unexpected++;
        else reads.push(index);
        if (cancel && args[0] === id(10006))
          req.addEventListener("success", () => cancel?.abort(), {
            once: true,
          });
      }
      return req;
    };
    proto.put = function (...args) {
      if (isGames(this)) {
        if (args[0].id === quotaKey)
          throw new DOMException(
            "Injected archive quota",
            "QuotaExceededError",
          );
        const index = known.find((i) => id(i) === args[0].id);
        if (index === undefined) unexpected++;
        else writes.push(index);
      }
      return put.apply(this, args);
    };
    const base = "https://api.chess.com/pub/player/batch/games/";
    const month1 = base + "2025/01",
      month2 = base + "2025/02";
    const reply = (value: unknown) =>
      new Response(JSON.stringify(value), {
        headers: { "Content-Type": "application/json" },
      });
    window.fetch = async (request, ...args) => {
      if (request === base + "archives")
        return reply({ archives: [month1, month2] });
      if (request === month1) {
        firstMonth++;
        // This occurs after the URL snapshot; preserve a current manual
        // review and reject a URL locator moved by a separate writer.
        const r = record(9004);
        await api.saveGame(
          {
            ...r.session,
            ply: 7,
            flipped: true,
            updatedAt: Date.now(),
            evaluations: { ...evals, 0: { cp: 321, depth: 40, best: "g1f3" } },
          },
          "Manual archive name",
          { downloadOnly: false, collections: ["manual"] },
        );
        await api.saveGame(record(9005).session, undefined, {
          sourceUrl: moved,
        });
        return reply({
          games: [
            incoming(10000, dup),
            incoming(9004, aliasNew),
            incoming(10001, aliasOld),
            incoming(10002, aliasNew),
            incoming(10003, stale),
            incoming(10004, newUrl),
            incoming(10005, newUrl),
          ],
        });
      }
      if (request === month2) {
        secondMonth++;
        return reply({
          games: [incoming(10006, url(10006)), incoming(10007, url(10007))],
        });
      }
      return originalFetch(request, ...args);
    };
    const fail = (promise: Promise<unknown>) =>
      promise.then(() => "unexpected success", String);
    const run = (signal: AbortSignal) =>
      api.downloadCollection("batch", options, signal, () => {});
    const raw = (i: number) =>
      new Promise<any>((resolve, reject) => {
        const req = get.call(
          db.transaction("games", "readonly").objectStore("games"),
          id(i),
        );
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    let quota = "",
      cancelled = "",
      invalid = "",
      quotaState: any,
      pausedState: any,
      finalState: any,
      cancellationExact = false,
      quotaExact = false;
    const start = Date.now();
    try {
      quota = await fail(run(new AbortController().signal));
      quotaState = (await api.collections())[0];
      const saved = await raw(10006);
      quotaExact = !!saved && !(await raw(10007));
      quotaKey = "";
      cancel = new AbortController();
      cancelled = await fail(run(cancel.signal));
      pausedState = (await api.collections())[0];
      cancellationExact =
        JSON.stringify(await raw(10006)) === JSON.stringify(saved) &&
        !(await raw(10007));
      cancel = undefined;
      await run(new AbortController().signal);
      finalState = (await api.collections())[0];
      // A broken original at an exact canonical key must not be replaced.
      invalid = await fail(
        api.saveArchiveDownload(
          api.newSession(pgn(9002), options),
          { collections: ["batch"], sourceUrl: url(9002) },
          new AbortController().signal,
        ),
      );
    } finally {
      Object.assign(proto, {
        get,
        put,
        openCursor,
        getAll,
        getAllKeys,
        openKeyCursor,
      });
      window.fetch = originalFetch;
    }
    const jobMs = Date.now() - start;
    const changed = new Map<string, any>();
    let untouched = 0,
      count = 0;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("games", "readonly");
      const req = tx.objectStore("games").openCursor();
      req.onsuccess = () => {
        try {
          const c = req.result;
          if (!c) return;
          count++;
          const selected = [9001, 9004, 9005, 10003, 10004, 10006, 10007];
          if (selected.some((i) => id(i) === c.key))
            changed.set(String(c.key), c.value);
          else {
            const index = Number(
              /^Archive name (\d+)$/.exec(c.value.name)?.[1],
            );
            if (
              !Number.isInteger(index) ||
              index < 0 ||
              index >= 10000 ||
              JSON.stringify(c.value) !== JSON.stringify(record(index))
            )
              throw Error("Untouched archive record changed");
            untouched++;
          }
          c.continue();
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    const dupe = changed.get(id(9001)),
      manual = changed.get(id(9004)),
      old = changed.get(id(9005));
    return {
      scans,
      rows,
      whole,
      unexpected,
      reads,
      writes,
      firstMonth,
      secondMonth,
      count,
      untouched,
      jobMs,
      cancelled,
      invalid,
      quotaExact,
      cancellationExact,
      quota: {
        error: quota,
        state: quotaState.state,
        finished: quotaState.finished,
      },
      paused: { state: pausedState.state, finished: pausedState.finished },
      final: { state: finalState.state, finished: finalState.finished },
      duplicate: {
        collections: dupe.collections,
        downloadOnly: dupe.downloadOnly,
        exactSession:
          JSON.stringify(dupe.session) === JSON.stringify(record(9001).session),
      },
      manual: {
        name: manual.name,
        ply: manual.session.ply,
        flipped: manual.session.flipped,
        depth: manual.session.evaluations[0].depth,
        collections: manual.collections,
        downloadOnly: manual.downloadOnly,
        url: manual.sourceUrl,
      },
      stale: { url: old.sourceUrl, collections: old.collections },
      newGames: [10003, 10004, 10006, 10007].map((i) => ({
        index: i,
        downloadOnly: changed.get(id(i)).downloadOnly,
        collections: changed.get(id(i)).collections,
      })),
    };
  });
  console.log("Archive locator fixture", JSON.stringify(result));
  const month1 = "https://api.chess.com/pub/player/batch/games/2025/01",
    month2 = "https://api.chess.com/pub/player/batch/games/2025/02";
  expect(result).toMatchObject({
    scans: 3,
    rows: 30006,
    whole: 0,
    unexpected: 0,
    firstMonth: 1,
    secondMonth: 3,
    count: 10004,
    untouched: 9997,
    quotaExact: true,
    cancellationExact: true,
    reads: [
      9004, 9005, 9002, 9001, 9004, 9004, 9004, 9005, 10003, 10004, 10004,
      10006, 10007, 10006, 10006, 10007, 9002,
    ],
    writes: [
      9004, 9005, 9001, 9004, 9004, 9004, 10003, 10004, 10004, 10006, 10006,
      10007,
    ],
    quota: { state: "error", finished: [month1] },
    paused: { state: "paused", finished: [month1] },
    final: { state: "complete", finished: [month1, month2] },
    duplicate: {
      collections: ["other", "batch"],
      downloadOnly: false,
      exactSession: true,
    },
    manual: {
      name: "Manual archive name",
      ply: 7,
      flipped: true,
      depth: 40,
      collections: ["other", "manual", "batch"],
      downloadOnly: false,
      url: "https://www.chess.com/game/live/234567",
    },
    stale: {
      url: "https://www.chess.com/game/live/345678",
      collections: ["other"],
    },
    newGames: [10003, 10004, 10006, 10007].map((index) => ({
      index,
      downloadOnly: true,
      collections: ["batch"],
    })),
  });
  expect(result.quota.error).toContain("Injected archive quota");
  expect(result.cancelled).toContain("Cancelled");
  expect(result.invalid).toContain("needs recovery");
});
