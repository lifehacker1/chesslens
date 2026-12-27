import { build } from "esbuild";
import { Chess } from "chess.js";
import { expect, test } from "@playwright/test";
let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/backupSavedWirePrototype.ts"; export * from "./src/backupSavedSourcePrototype.ts"; export * from "./src/reviewStorage.ts"; export { defaultOptions } from "./src/engine.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
test("Saved wire frames preserve exact records, stay bounded and reject provisional failures", async ({
  page,
  context,
}) => {
  await context.route("**/__backup-wire.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__backup-wire.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated Saved wire fixture</title>",
    }),
  );
  await page.goto("/__backup-wire.html");
  const result = await page.evaluate(async () => {
    const api = await import("/__backup-wire.js");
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
    const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90148";
    const original = (await api.listSavedGames())
      .sort((a: any, b: any) => (a.id < b.id ? -1 : 1))
      .map((g: any) => api.validateSavedSourceRecord(g.id, g).game);
    let ordinal = 1,
      previous: string | null = null,
      totalBytes = 0,
      maxBytes = 0;
    const collected: any[] = [];
    const cap = 8200;
    const proof = await api.captureSavedWireFrames(
      db,
      id,
      async (frame: Blob, d: any) => {
        if (d.ordinal !== ordinal || frame.size > cap || d.records > 30)
          throw Error("bounded frame");
        const decoded = await api.decodeSavedWireFrame(
          frame,
          d,
          id,
          ordinal,
          previous,
          { frameBytes: cap },
        );
        ordinal++;
        previous = decoded.lastKey;
        collected.push(...decoded.games);
        totalBytes += frame.size;
        maxBytes = Math.max(maxBytes, frame.size);
      },
      { frameBytes: cap },
    );
    const exact = JSON.stringify(original) === JSON.stringify(collected);
    const fails = async (work: () => Promise<unknown>, why: string) => {
      try {
        await work();
        return false;
      } catch (e) {
        return String(e).includes(why);
      }
    };
    const countProof = await api.captureSavedWireFrames(db, id, async () => {});
    // 65 records and the default count cap yield 30 + 30 + 5. Mutate in the
    // *last sink*, after the source's initial EOF; completion must fail.
    let lastFlush = 0;
    const lateChange = await fails(
      () =>
        api.captureSavedWireFrames(db, id, async () => {
          if (++lastFlush === 3) await api.saveGame(session(0), "Late rename");
        }),
      "changed revision",
    );
    const during = await fails(
      () =>
        api.captureSavedWireFrames(db, id, async () => {
          await api.saveGame(session(66), "Concurrent insert");
        }),
      "changed revision",
    );
    let emits = 0;
    const oversize = await fails(
      () =>
        api.captureSavedWireFrames(
          db,
          id,
          async () => {
            emits++;
          },
          { frameBytes: 100 },
        ),
      "record does not fit frame",
    );
    const sinkFault = await fails(
      () =>
        api.captureSavedWireFrames(db, id, async () => {
          throw Error("fixture sink failed");
        }),
      "fixture sink failed",
    );
    const controller = new AbortController();
    const cancel = await fails(
      () =>
        api.captureSavedWireFrames(
          db,
          id,
          async () => {
            controller.abort(Error("fixture cancel"));
          },
          { signal: controller.signal },
        ),
      "fixture cancel",
    );
    db.close();
    return {
      proof,
      exact,
      totalBytes,
      maxBytes,
      frames: ordinal - 1,
      countProof,
      lastFlush,
      lateChange,
      during,
      oversize,
      emits,
      sinkFault,
      cancel,
    };
  });
  expect(result.exact).toBe(true);
  expect(result.proof).toMatchObject({
    count: 65,
    frames: result.frames,
    totalBytes: result.totalBytes,
    maxBytes: result.maxBytes,
  });
  expect(result.frames).toBeGreaterThan(3);
  expect(result.maxBytes).toBeLessThanOrEqual(8200);
  expect(result.countProof).toMatchObject({ count: 65, frames: 3 });
  expect(result.lastFlush).toBe(3);
  expect(result.lateChange).toBe(true);
  expect(result.during).toBe(true);
  expect(result.oversize).toBe(true);
  expect(result.emits).toBe(0);
  expect(result.sinkFault).toBe(true);
  expect(result.cancel).toBe(true);
});

// A separate synthetic workload for each storage type. The legacy all-record
// oracle belongs to the test only; production/export code never uses it.
for (const analysed of [false, true]) {
  test(`Saved wire round trips 1,000 ${analysed ? "analysed" : "raw"} 80-ply games`, async ({
    page,
    context,
  }) => {
    test.setTimeout(120000);
    await context.route("**/__backup-wire.js", (r) =>
      r.fulfill({ contentType: "text/javascript", body: bundle }),
    );
    await context.route("**/__backup-wire.html", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Isolated workload</title>",
      }),
    );
    const chess = new Chess();
    chess.setHeader("White", "Synthetic_UNIQUE");
    chess.setHeader("Black", "Opponent");
    for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
    const cycle = ["Ng1", "Nb8", "Nf3", "Nc6"];
    for (let i = 4; i < 80; i++) chess.move(cycle[(i - 4) % 4]);
    const evaluations = analysed
      ? Object.fromEntries(
          chess.history({ verbose: true }).map((m, i) => [
            i,
            {
              cp: i - 20,
              depth: 12,
              best: m.from + m.to,
              pv: [m.from + m.to],
              lines: [
                {
                  cp: i - 20,
                  depth: 12,
                  best: m.from + m.to,
                  pv: [m.from + m.to],
                },
              ],
            },
          ]),
        )
      : {};
    await page.goto("/__backup-wire.html");
    const result = await page.evaluate(
      async ({ pgn, evaluations }) => {
        const api = await import("/__backup-wire.js");
        for (let i = 0; i < 1000; i++) {
          await api.saveGame(
            {
              version: 1,
              pgn: pgn.replace(
                "Synthetic_UNIQUE",
                "Synthetic_" + String(i).padStart(4, "0"),
              ),
              ply: i % 81,
              flipped: !!(i % 2),
              view: "review",
              source: "pgn",
              options: { ...api.defaultOptions, cpuMode: "single" },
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
            { collections: ["fixture"], downloadOnly: false },
          );
        }
        const legacy = (await api.listSavedGames()).sort((a: any, b: any) =>
          a.id < b.id ? -1 : 1,
        );
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const r = indexedDB.open("chesslens-reviews");
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90149";
        let ordinal = 1,
          previous: string | null = null,
          records = 0,
          maxBytes = 0,
          totalBytes = 0;
        const start = performance.now();
        const proof = await api.captureSavedWireFrames(
          db,
          id,
          async (frame: Blob, d: any) => {
            const decoded = await api.decodeSavedWireFrame(
              frame,
              d,
              id,
              ordinal++,
              previous,
            );
            for (const game of decoded.games) {
              const expected = api.validateSavedSourceRecord(
                legacy[records].id,
                legacy[records],
              ).game;
              if (JSON.stringify(game) !== JSON.stringify(expected))
                throw Error("record parity at " + records);
              records++;
            }
            previous = decoded.lastKey;
            maxBytes = Math.max(maxBytes, frame.size);
            totalBytes += frame.size;
          },
        );
        const elapsedMs = Math.round(performance.now() - start);
        db.close();
        return {
          proof,
          oracleCount: legacy.length,
          records,
          frames: ordinal - 1,
          maxBytes,
          totalBytes,
          elapsedMs,
          keyLength: previous?.length,
        };
      },
      { pgn: chess.pgn(), evaluations },
    );
    expect(result.oracleCount).toBe(1000);
    expect(result.records).toBe(1000);
    expect(result.proof).toMatchObject({
      count: 1000,
      frames: 34,
      totalBytes: result.totalBytes,
      maxBytes: result.maxBytes,
    });
    expect(result.frames).toBe(34);
    expect(result.keyLength).toBeGreaterThan(128);
    expect(result.maxBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
    console.log("Saved synthetic workload", JSON.stringify(result));
  });
}
