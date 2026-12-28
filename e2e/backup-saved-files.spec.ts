import { build } from "esbuild";
import { Chess } from "chess.js";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90249";
const limits = { frame: 8200, volume: 16000 };
let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/backupSavedFilesPrototype.ts"; export * from "./src/backupSavedWirePrototype.ts"; export * from "./src/backupSavedSourcePrototype.ts"; export * from "./src/reviewStorage.ts"; export { defaultOptions } from "./src/engine.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});

async function routes(context: BrowserContext) {
  await context.route("**/__saved-files.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__saved-files.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><title>Saved file fixture</title><input type="file" multiple aria-label="Select backup files"><button>Download selected file</button>',
    }),
  );
}

async function seed(page: Page, count: number, analysed = false) {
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
  return page.evaluate(
    async ({ count, pgn, evaluations, analysed }) => {
      const a = await import("/__saved-files.js");
      const session = (i: number) => ({
        version: 1,
        pgn: pgn.replace(
          "Synthetic_UNIQUE",
          "Synthetic_" + String(i).padStart(4, "0"),
        ),
        ply: i % (analysed ? 81 : 5),
        flipped: !!(i % 2),
        view: "review",
        source: "pgn",
        options: { ...a.defaultOptions, cpuMode: "single" },
        evaluations,
        running: false,
        updatedAt: i,
        branch: null,
        branchMove: null,
        branchCaptures: null,
        betterMovesOpen: false,
        filters: { speed: "all", result: "all", search: "" },
      });
      for (let i = 0; i < count; i++)
        await a.saveGame(session(i), "Synthetic " + i, {
          collections: ["fixture"],
          downloadOnly: false,
        });
      const oracle = await a.listSavedGames();
      const hashes = new Map<string, string>();
      const encoder = new TextEncoder();
      for (const g of oracle) {
        const record = a.validateSavedSourceRecord(g.id, g).game;
        const digest = await crypto.subtle.digest(
          "SHA-256",
          encoder.encode(JSON.stringify(record)),
        );
        hashes.set(
          g.id,
          Array.from(new Uint8Array(digest), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join(""),
        );
      }
      (window as any).session = session;
      return Array.from(hashes);
    },
    { count, pgn: chess.pgn(), evaluations, analysed },
  );
}

async function capture(page: Page, cap: Partial<typeof limits>) {
  return page.evaluate(
    async ({ id, cap }) => {
      const a = await import("/__saved-files.js");
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const root = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("saved-files-fixture", { create: true });
      const start = performance.now();
      try {
        const result = await a.stageSavedFiles(db, root, id, { limits: cap });
        return { ...result, captureMs: Math.round(performance.now() - start) };
      } finally {
        db.close();
      }
    },
    { id, cap },
  );
}

async function reopen(
  page: Page,
  cap: Partial<typeof limits>,
  oracle: string[][],
  fromSelection: boolean,
) {
  return page.evaluate(
    async ({ id, cap, oracle, fromSelection }) => {
      const a = await import("/__saved-files.js");
      const root = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("saved-files-fixture");
      const directory = await root.getDirectoryHandle(id);
      const files = Array.from(
        (document.querySelector("input") as HTMLInputElement).files!,
      );
      let wholeReads = 0,
        slices = 0,
        writes = 0;
      const slice = File.prototype.slice;
      const arrayBuffer = File.prototype.arrayBuffer;
      const store = IDBObjectStore.prototype;
      const methods = ["put", "add", "delete", "clear"] as const;
      const original = methods.map((n) => store[n]);
      File.prototype.slice = function (...args) {
        if (this.name.endsWith(".clbpart")) slices++;
        return slice.apply(this, args);
      };
      File.prototype.arrayBuffer = async function () {
        if (this.name.endsWith(".clbpart")) {
          wholeReads++;
          throw Error("whole file read");
        }
        return arrayBuffer.call(this);
      };
      methods.forEach((n, i) => {
        (store as any)[n] = function (...args: any[]) {
          writes++;
          return (original[i] as any).apply(this, args);
        };
      });
      let proof: any, stats: any;
      const start = performance.now();
      try {
        proof = fromSelection
          ? await a.preflightSavedFileSelection(files, { limits: cap })
          : await a.reopenSavedFiles(root, id, { limits: cap });
        stats = {
          wholeReads,
          slices,
          writes,
          preflightMs: Math.round(performance.now() - start),
        };
        // Independently compare each decoded record to the real writer result;
        // retain only the oracle hashes, not the entire decoded library.
        const hashes = new Map(oracle);
        let ordinal = 0,
          prior: string | null = null,
          checked = 0;
        for (const volume of proof.manifest.volumes) {
          const file = fromSelection
            ? files.find((f) => f.name === volume.name)!
            : await (await directory.getFileHandle(volume.name)).getFile();
          for (const d of volume.frames) {
            const decoded = await a.decodeSavedWireFrame(
              file.slice(d.offset, d.offset + d.bytes),
              d,
              id,
              ++ordinal,
              prior,
              { frameBytes: cap.frame },
            );
            for (const game of decoded.games) {
              const digest = await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(JSON.stringify(game)),
              );
              const hash = Array.from(new Uint8Array(digest), (b) =>
                b.toString(16).padStart(2, "0"),
              ).join("");
              if (hashes.get(game.id) !== hash)
                throw Error("record identity mismatch");
              hashes.delete(game.id);
              checked++;
            }
            prior = decoded.lastKey;
          }
        }
        if (hashes.size) throw Error("missing source records");
        return {
          ...stats,
          checked,
          records: proof.recordsRead,
          frames: proof.frames,
          maxReadBytes: proof.maxReadBytes,
          totalBytes: proof.manifest.totalBytes,
        };
      } finally {
        File.prototype.slice = slice;
        File.prototype.arrayBuffer = arrayBuffer;
        methods.forEach((n, i) => {
          (store as any)[n] = original[i];
        });
      }
    },
    { id, cap, oracle, fromSelection },
  );
}

test("Saved files survive reload, real download and file selection without whole-file reads", async ({
  page,
  context,
}, info) => {
  await routes(context);
  await page.goto("/__saved-files.html");
  const oracle = await seed(page, 65);
  const staged = await capture(page, limits);
  expect(staged.records).toBe(65);
  expect(staged.partNames.length).toBeGreaterThan(1);
  await page.reload();
  const persisted = await reopen(page, limits, oracle, false);
  expect(persisted).toMatchObject({
    wholeReads: 0,
    writes: 0,
    checked: 65,
    records: 65,
    totalBytes: staged.totalBytes,
  });
  expect(persisted.slices).toBe(persisted.frames);
  expect(persisted.maxReadBytes).toBeLessThanOrEqual(limits.frame);
  // One explicit click per file. Browser JS itself cannot certify completion
  // in the user's Downloads folder; Playwright waits for actual downloads.
  // Manifest is downloaded last, only after all provisional parts complete.
  const paths: string[] = [];
  for (const name of [...staged.partNames, staged.manifestName]) {
    await page.evaluate(
      async ({ id, name }) => {
        const root = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle("saved-files-fixture");
        const directory = await root.getDirectoryHandle(id);
        const file = await (await directory.getFileHandle(name)).getFile();
        const button = document.querySelector("button")!;
        button.onclick = () => {
          const url = URL.createObjectURL(file);
          const link = document.createElement("a");
          link.href = url;
          link.download = file.name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          button.onclick = null;
        };
      },
      { id, name },
    );
    const event = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download selected file" }).click();
    const download = await event;
    expect(download.suggestedFilename()).toBe(name);
    const path = info.outputPath(name);
    await download.saveAs(path);
    expect(await download.failure()).toBeNull();
    paths.push(path);
  }
  const input = page.getByLabel("Select backup files");
  await input.setInputFiles([...paths].reverse());
  const selected = await reopen(page, limits, oracle, true);
  expect(selected).toMatchObject({
    wholeReads: 0,
    writes: 0,
    checked: 65,
    records: 65,
    totalBytes: staged.totalBytes,
  });
  expect(selected.slices).toBe(selected.frames);
  const fails = async (why: string) => {
    const error = await page.evaluate(async () => {
      const a = await import("/__saved-files.js");
      try {
        await a.preflightSavedFileSelection(
          Array.from(
            (document.querySelector("input") as HTMLInputElement).files!,
          ),
          { limits: { frame: 8200, volume: 16000 } },
        );
        return "accepted";
      } catch (e) {
        return String(e);
      }
    });
    expect(error).toContain(why);
  };
  await input.setInputFiles(paths.slice(1));
  await fails("missing/extra parts");
  await input.setInputFiles([]);
  await fails("select exactly one manifest");
  const corruptDir = info.outputPath("corrupt");
  await import("node:fs/promises").then((fs) =>
    fs.mkdir(corruptDir, { recursive: true }),
  );
  const corrupt = join(corruptDir, staged.partNames[0]);
  const bytes = await readFile(paths[0]);
  bytes[bytes.length - 1] ^= 1;
  await writeFile(corrupt, bytes);
  await input.setInputFiles([corrupt, ...paths.slice(1)]);
  await fails("digest");
  const foreign = info.outputPath("foreign.clbpart");
  await writeFile(foreign, bytes);
  await input.setInputFiles([foreign, ...paths.slice(1)]);
  await fails("missing/foreign/wrong-sized part");
  await input.setInputFiles(paths);
  const duplicate = await page.evaluate(
    async ({ cap }) => {
      const a = await import("/__saved-files.js");
      const files = Array.from(
        (document.querySelector("input") as HTMLInputElement).files!,
      );
      files[1] = files[0];
      try {
        await a.preflightSavedFileSelection(files, { limits: cap });
        return "accepted";
      } catch (e) {
        return String(e);
      }
    },
    { cap: limits },
  );
  expect(duplicate).toContain("duplicate part");
  await input.setInputFiles([...paths].reverse());
  expect((await reopen(page, limits, oracle, true)).checked).toBe(65);
  console.log("Saved files persisted and selected", {
    staged,
    persisted,
    selected,
  });
});

test("Saved file staging withholds manifest on quota, cancellation, source mutation and manifest write failure", async ({
  page,
  context,
}) => {
  await routes(context);
  await page.goto("/__saved-files.html");
  await seed(page, 65);
  const result = await page.evaluate(
    async ({ id, limits }) => {
      const a = await import("/__saved-files.js");
      const root = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("saved-files-fixture", { create: true });
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const proto = FileSystemWritableFileStream.prototype;
      const write = proto.write;
      const close = proto.close;
      const handleProto = FileSystemFileHandle.prototype;
      const createWritable = handleProto.createWritable;
      const names = new WeakMap<FileSystemWritableFileStream, string>();
      const cases: Record<string, any> = {};
      const run = async (kind: string, suffix: string) => {
        const captureId = id.slice(0, -2) + suffix;
        const controller = new AbortController();
        let written = 0,
          closed = 0;
        handleProto.createWritable = async function (...args) {
          const writer = await createWritable.apply(this, args);
          names.set(writer, this.name);
          return writer;
        };
        proto.write = async function (...args) {
          written++;
          if (kind === "quota" && written === 2)
            throw new DOMException("injected quota", "QuotaExceededError");
          if (kind === "manifest" && names.get(this)?.endsWith(".clbmanifest"))
            throw Error("manifest write failure");
          return write.apply(this, args);
        };
        proto.close = async function () {
          if (kind === "close" && closed === 1)
            throw Error("injected close failure");
          await close.call(this);
          closed++;
          if (closed === 1 && kind === "cancel")
            controller.abort(Error("cancel staging"));
          if (closed === 5 && kind === "mutate")
            await a.saveGame((window as any).session(0), "Source changed");
        };
        let error = "accepted";
        try {
          await a.stageSavedFiles(db, root, captureId, {
            limits,
            signal: controller.signal,
          });
        } catch (e) {
          error = String(e);
        } finally {
          proto.write = write;
          proto.close = close;
          handleProto.createWritable = createWritable;
        }
        const directory = await root.getDirectoryHandle(captureId);
        let hasManifest = false;
        try {
          hasManifest =
            (
              await (
                await directory.getFileHandle(
                  a.savedManifestFileName(captureId),
                )
              ).getFile()
            ).size > 0;
        } catch {}
        let reopened = true;
        try {
          await a.reopenSavedFiles(root, captureId, { limits });
        } catch {
          reopened = false;
        }
        cases[kind] = { error, written, closed, hasManifest, reopened };
      };
      try {
        await run("quota", "50");
        await run("cancel", "51");
        await run("mutate", "52");
        await run("manifest", "53");
        await run("close", "54");
        const successful = await a.stageSavedFiles(db, root, id, { limits });
        let duplicate = "accepted";
        try {
          await a.stageSavedFiles(db, root, id, { limits });
        } catch (e) {
          duplicate = String(e);
        }
        const original = await a.reopenSavedFiles(root, id, { limits });
        return {
          cases,
          duplicate,
          records: original.recordsRead,
          partCount: successful.partNames.length,
        };
      } finally {
        db.close();
      }
    },
    { id, limits },
  );
  for (const [kind, entry] of Object.entries(result.cases) as [string, any][]) {
    expect(entry.error, kind).not.toBe("accepted");
    expect(entry.hasManifest, kind).toBe(false);
    expect(entry.reopened, kind).toBe(false);
  }
  expect(result.cases.quota.error).toContain("QuotaExceededError");
  expect(result.cases.cancel.error).toContain("cancel staging");
  expect(result.cases.mutate.error).toContain("changed revision");
  expect(result.cases.mutate.closed).toBe(result.partCount);
  expect(result.cases.close.error).toContain("injected close failure");
  expect(result.cases.manifest.error).toContain("manifest write failure");
  expect(result.cases.manifest.closed).toBe(result.partCount);
  expect(result.duplicate).toContain("capture ID already exists");
  expect(result.records).toBe(65);
  console.log("Saved file failure boundaries", result);
});

test("1,000 analysed games reopen from bounded persistent files", async ({
  page,
  context,
}) => {
  // Includes 1,000 real-writer inserts, full legal-PGN oracle hashes,
  // real file capture, admission and a second independent decode/hash pass.
  // Keep all records/assertions on slow browser hosts.
  test.setTimeout(300000);
  await routes(context);
  await page.goto("/__saved-files.html");
  const oracle = await seed(page, 1000, true);
  const cap = { volume: 2 * 1024 * 1024 };
  const staged = await capture(page, cap);
  await page.reload();
  const persisted = await reopen(page, cap, oracle, false);
  expect(staged.partNames.length).toBeGreaterThan(1);
  expect(persisted).toMatchObject({
    wholeReads: 0,
    writes: 0,
    checked: 1000,
    records: 1000,
    frames: 34,
    totalBytes: staged.totalBytes,
  });
  expect(persisted.slices).toBe(persisted.frames);
  expect(persisted.maxReadBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
  console.log("Saved file analysed workload", { staged, persisted });
});
