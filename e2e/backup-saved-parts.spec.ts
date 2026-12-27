import { build } from "esbuild";
import { Chess } from "chess.js";
import { expect, test, type BrowserContext } from "@playwright/test";

let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/backupSavedPartsPrototype.ts";export * from "./src/backupSavedWirePrototype.ts";export * from "./src/backupSavedSourcePrototype.ts";export * from "./src/reviewStorage.ts";export { defaultOptions } from "./src/engine.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
async function routes(context: BrowserContext) {
  await context.route("**/__backup-parts.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__backup-parts.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated Saved parts</title>",
    }),
  );
}
test("Saved parts preserve real records across volumes and withhold completion on final sink failure", async ({
  page,
  context,
}) => {
  await routes(context);
  await page.goto("/__backup-parts.html");
  const r = await page.evaluate(async () => {
    const api = await import("/__backup-parts.js");
    const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90148";
    const session = (i: number) => ({
      version: 1,
      pgn:
        '[White "Synthetic ' +
        String(i).padStart(3, "0") +
        '"]\n[Black "Opponent"]\n\n1. e4 e5 *',
      ply: i % 3,
      flipped: !!(i % 2),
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
      const p = indexedDB.open("chesslens-reviews");
      p.onsuccess = () => resolve(p.result);
      p.onerror = () => reject(p.error);
    });
    const limits = { frame: 8200, volume: 16000 };
    const original = (await api.listSavedGames())
      .sort((a: any, b: any) => (a.id < b.id ? -1 : 1))
      .map((g: any) => api.validateSavedSourceRecord(g.id, g).game);
    const parts: { name: string; blob: Blob }[] = [];
    let maxVolume = 0;
    const archive = await api.captureSavedParts(
      db,
      id,
      async (p: any, d: any) => {
        if (p.blob.size > limits.volume || p.blob.size !== d.bytes)
          throw Error("volume limit");
        maxVolume = Math.max(maxVolume, p.blob.size);
        parts.push(p);
        // A recipient cannot mutate the certified manifest's private descriptors.
        d.bytes = 0;
        d.frames[0].sha256 = "0".repeat(64);
      },
      { limits },
    );
    let slices = 0,
      wholeReads = 0;
    for (const part of parts) {
      const slice = part.blob.slice.bind(part.blob);
      part.blob.slice = (a, b, c) => {
        slices++;
        return slice(a, b, c);
      };
      part.blob.arrayBuffer = async () => {
        wholeReads++;
        throw Error("whole volume");
      };
    }
    const proof = await api.preflightSavedParts(
      archive.blob,
      [...parts].reverse(),
      { limits },
    );
    const preflightStats = { slices, wholeReads };
    let index = 0,
      lastKey: null | string = null,
      ordinal = 0;
    for (const descriptor of archive.manifest.volumes) {
      const volume = parts.find((p) => p.name === descriptor.name)!.blob;
      for (const d of descriptor.frames) {
        const decoded = await api.decodeSavedWireFrame(
          volume.slice(d.offset, d.offset + d.bytes),
          d,
          id,
          ++ordinal,
          lastKey,
          { frameBytes: limits.frame },
        );
        for (const game of decoded.games) {
          if (JSON.stringify(game) !== JSON.stringify(original[index++]))
            throw Error("record mismatch");
        }
        lastKey = decoded.lastKey;
      }
    }
    const fails = async (work: () => Promise<unknown>, why: string) => {
      try {
        await work();
        return false;
      } catch (e) {
        return String(e).includes(why);
      }
    };
    let volumes = 0;
    // Defaults fit all three wire frames in a single volume, sent *only* by
    // the final finishSink hook after source's first EOF.
    const lastMutation = await fails(
      () =>
        api.captureSavedParts(db, id, async () => {
          volumes++;
          await api.saveGame(session(0), "Late final-volume rename");
        }),
      "changed revision",
    );
    const sinkFail = await fails(
      () =>
        api.captureSavedParts(db, id, async () => {
          throw Error("fixture sink failure");
        }),
      "fixture sink failure",
    );
    const abort = new AbortController();
    const cancelled = await fails(
      () =>
        api.captureSavedParts(
          db,
          id,
          async () => {
            abort.abort(Error("fixture cancel"));
          },
          { signal: abort.signal },
        ),
      "fixture cancel",
    );
    let tooManyEmits = 0;
    const tooMany = await fails(
      () =>
        api.captureSavedParts(
          db,
          id,
          async () => {
            tooManyEmits++;
          },
          { limits: { ...limits, volumes: 1 } },
        ),
      "volume count",
    );
    const manifestLimit = await fails(
      () =>
        api.captureSavedParts(db, id, async () => {}, {
          limits: { manifest: 1 },
        }),
      "manifest byte limit",
    );
    const clearDuring = await fails(
      () =>
        api.captureSavedParts(db, id, async () => {
          await api.clearSavedGames();
        }),
      "changed revision",
    );
    let emptyEmits = 0;
    const empty = await api.captureSavedParts(db, id, async () => {
      emptyEmits++;
    });
    const emptyProof = await api.preflightSavedParts(empty.blob, []);
    db.close();
    return {
      partCount: parts.length,
      maxVolume,
      records: proof.recordsRead,
      frames: proof.frames,
      maxReadBytes: proof.maxReadBytes,
      preflightStats,
      index,
      volumes,
      lastMutation,
      sinkFail,
      cancelled,
      tooMany,
      tooManyEmits,
      manifestLimit,
      clearDuring,
      emptyEmits,
      emptyRecords: emptyProof.recordsRead,
      emptyFrames: emptyProof.frames,
    };
  });
  expect(r.records).toBe(65);
  expect(r.index).toBe(65);
  expect(r.partCount).toBeGreaterThan(1);
  expect(r.maxVolume).toBeLessThanOrEqual(16000);
  expect(r.maxReadBytes).toBeLessThanOrEqual(8200);
  expect(r.preflightStats).toEqual({ slices: r.frames, wholeReads: 0 });
  expect(r.volumes).toBe(1);
  expect(r.lastMutation).toBe(true);
  expect(r.sinkFail).toBe(true);
  expect(r.cancelled).toBe(true);
  expect(r.tooMany).toBe(true);
  expect(r.tooManyEmits).toBe(1);
  expect(r.manifestLimit).toBe(true);
  expect(r.clearDuring).toBe(true);
  expect(r.emptyEmits).toBe(0);
  expect(r.emptyRecords).toBe(0);
  expect(r.emptyFrames).toBe(0);
  console.log("Saved parts bounded fixture", JSON.stringify(r));
});

test("Saved parts preflight separate analysed 80-ply workload", async ({
  page,
  context,
}) => {
  const count = Number(process.env.CHESSLENS_BACKUP_PARTS_COUNT ?? 1000);
  expect([1000, 5000]).toContain(count);
  test.setTimeout(count === 5000 ? 300000 : 120000);
  await routes(context);
  const chess = new Chess();
  chess.setHeader("White", "Synthetic_UNIQUE");
  chess.setHeader("Black", "Opponent");
  for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
  for (let i = 4; i < 80; i++)
    chess.move(["Ng1", "Nb8", "Nf3", "Nc6"][(i - 4) % 4]);
  const evaluations = Object.fromEntries(
    chess.history({ verbose: true }).map((m, i) => [
      i,
      {
        cp: i - 20,
        depth: 12,
        best: m.from + m.to,
        pv: [m.from + m.to],
        lines: [
          { cp: i - 20, depth: 12, best: m.from + m.to, pv: [m.from + m.to] },
        ],
      },
    ]),
  );
  await page.goto("/__backup-parts.html");
  const r = await page.evaluate(
    async ({ count, pgn, evaluations }) => {
      const api = await import("/__backup-parts.js");
      for (let i = 0; i < count; i++)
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
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const p = indexedDB.open("chesslens-reviews");
        p.onsuccess = () => resolve(p.result);
        p.onerror = () => reject(p.error);
      });
      const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90149";
      const limits = count === 5000 ? {} : { volume: 2 * 1024 * 1024 };
      const parts: { name: string; blob: Blob }[] = [];
      let maxVolume = 0,
        wholeReads = 0,
        slices = 0;
      const start = performance.now();
      const archive = await api.captureSavedParts(
        db,
        id,
        async (p: any) => {
          maxVolume = Math.max(maxVolume, p.blob.size);
          parts.push(p);
        },
        { limits },
      );
      const captureMs = Math.round(performance.now() - start);
      for (const part of parts) {
        const slice = part.blob.slice.bind(part.blob);
        part.blob.slice = (a, b, c) => {
          slices++;
          return slice(a, b, c);
        };
        part.blob.arrayBuffer = async () => {
          wholeReads++;
          throw Error("whole volume");
        };
      }
      const before = performance.now();
      const proof = await api.preflightSavedParts(archive.blob, parts, {
        limits,
      });
      const preflightMs = Math.round(performance.now() - before);
      db.close();
      return {
        count: proof.recordsRead,
        frames: proof.frames,
        totalBytes: archive.manifest.totalBytes,
        parts: parts.length,
        maxVolume,
        maxReadBytes: proof.maxReadBytes,
        wholeReads,
        slices,
        captureMs,
        preflightMs,
      };
    },
    { count, pgn: chess.pgn(), evaluations },
  );
  expect(r.count).toBe(count);
  expect(r.frames).toBe(Math.ceil(count / 30));
  expect(r.parts).toBeGreaterThan(1);
  expect(r.maxVolume).toBeLessThanOrEqual(
    count === 5000 ? 32 * 1024 * 1024 : 2 * 1024 * 1024,
  );
  expect(r.maxReadBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
  expect(r.slices).toBe(r.frames);
  expect(r.wholeReads).toBe(0);
  if (count === 5000) expect(r.totalBytes).toBeGreaterThan(50 * 1024 * 1024);
  console.log("Saved parts synthetic analysed workload", JSON.stringify(r));
});
