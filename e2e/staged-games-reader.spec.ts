import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Chess } from "chess.js";
import { build } from "esbuild";
import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import type { SavedGame } from "../src/reviewStorage";
import { openMobileTab, openSavedOnline } from "./mobile-helpers";

const base = 1700000000000;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function fixtures(n: number): SavedGame[] {
  return Array.from({ length: n }, (_, i) => {
    const chess = new Chess();
    chess.setHeader(
      "White",
      "Synthetic " + String(i).padStart(5, "0") + (i === 31 ? " vs guest" : ""),
    );
    chess.setHeader("Black", "Opponent");
    chess.setHeader("Date", "2023.11.14");
    chess.setHeader("TimeControl", i % 2 ? "180+2" : "900+10");
    chess.setHeader("ECO", "C50");
    for (const move of ["e4", "e5", "Nf3", "Nc6"]) chess.move(move);
    const pgn = chess.pgn();
    return {
      id: pgn,
      name: "Fixture " + i,
      playedAt: base + i * 1000,
      collections: [],
      session: {
        version: 1,
        pgn,
        ply: i % 5,
        flipped: false,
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
            name: "Stockfish 19 Lite",
            url: "./engine/stockfish-19-lite-single.js",
          },
        },
        evaluations: {},
        running: false,
        updatedAt: base + i,
        branch: null,
        branchMove: null,
        branchCaptures: null,
        betterMovesOpen: false,
      },
    };
  });
}
let js = "",
  styleHref = "";
test.beforeAll(async () => {
  // Build the actual app source with one strictly test-only injection at its
  // existing boot site. Production main supplies no adapter, no runtime flag,
  // no automatic upgrade. The real App/Review/Games and dock are exercised.
  const main = resolve("src/main.tsx");
  const bundle = await build({
    stdin: {
      contents:
        'export * from "./src/libraryIndexPrototype.ts";export * from "./src/reviewStorage.ts";export * from "./src/fixtureSavedReader.ts";export * from "./src/playStorage.ts";export * from "./src/gameLibrary.ts";export {storeCollection} from "./src/archiveLibrary.ts";export async function boot(){await import("./src/main.tsx")}',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
    jsx: "automatic",
    loader: { ".css": "empty", ".svg": "dataurl", ".png": "dataurl" },
    define: {
      "import.meta.env.PROD": "false",
      "import.meta.env.BASE_URL": JSON.stringify("./"),
      "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(""),
    },
    plugins: [
      {
        name: "synthetic-app-injection",
        setup(b) {
          // Optional large benchmark starts in the bookmark state
          // retained across Review returns, not a fresh portrait Recent tab.
          b.onLoad({ filter: /GamesWorkspace\.tsx$/ }, async (args) => {
            const source = await readFile(args.path, "utf8");
            const marker = "let portraitSavedView = false;";
            if (source.split(marker).length !== 2)
              throw Error("Expected one portrait bookmark state");
            return {
              contents: source.replace(
                marker,
                "let portraitSavedView = !!(globalThis as any).__stageColdSavedBookmark;",
              ),
              loader: "tsx",
            };
          });
          b.onLoad({ filter: /main\.tsx$/ }, async (args) => {
            if (args.path !== main) return;
            const s = await readFile(main, "utf8");
            const marker =
              "<App restored={session} storageWarning={warning} />";
            if (s.split(marker).length !== 2)
              throw Error("Expected a single production boot injection site");
            return {
              contents: s.replace(
                marker,
                "<App restored={session} storageWarning={warning} stagedReader={(globalThis as any).__stageFixtureReader} />",
              ),
              loader: "tsx",
            };
          });
        },
      },
    ],
  });
  js = bundle.outputFiles[0].text;
  const html = await readFile("dist/index.html", "utf8");
  styleHref = html.match(/href="([^"]+\.css)"/)?.[1] ?? "";
  if (!styleHref) throw Error("Missing verified production CSS");
});
async function routes(context: BrowserContext) {
  await context.route("**/__staged-entry.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: js }),
  );
  await context.route("**/__staged-games.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${styleHref}"></head><body><div id="root"></div></body></html>`,
    }),
  );
}
async function openGames(page: Page) {
  await openMobileTab(page, "Games");
  await expect(
    page.getByRole("button", { name: "PGN imports", exact: true }),
  ).toBeVisible();
}
async function showSearch(page: Page) {
  const input = page.getByRole("textbox", { name: "Search saved games" });
  if (!(await input.isVisible()))
    await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(input).toBeVisible();
}
async function showListActions(page: Page) {
  const actions = page.getByRole("button", {
    name: "List actions",
    exact: true,
  });
  if (await actions.isVisible()) await actions.click();
}
async function seedAndBoot(
  page: Page,
  rows: SavedGame[],
  mode: "ready" | "building" | "v1" | "legacy" = "ready",
  activeSavedIndex?: number,
  joinedMode?: "joined" | "advancing",
  chesscomMode = false,
  coldSaved = false,
) {
  await page.goto("/__staged-games.html");
  await page.evaluate(
    async ({
      rows,
      mode,
      activeSavedIndex,
      joinedMode,
      chesscomMode,
      coldSaved,
    }) => {
      const api = await import(/* @vite-ignore */ "/__staged-entry.js");
      if (joinedMode) {
        const now = 1700000000000;
        const plays = Array.from({ length: 34 }, (_, i) => ({
          ...api.newPlaySession(),
          id: "joined-" + i,
          title: "Joined game " + i,
          moves: ["e2e4", "e7e5"],
          createdAt: now + i * 1000,
          updatedAt: now + i * 1000,
        }));
        plays[0] = { ...plays[0], taggedPgn: false, title: "Old shared A" };
        plays[1] = { ...plays[1], taggedPgn: false, title: "Old shared B" };
        plays[33] = {
          ...plays[33],
          title: "Finished linked",
          status: "completed",
          result: "0-1",
          endedBy: "resign",
        };
        plays[32] = {
          ...plays[32],
          title: "Paused clock",
          clock: {
            initialMs: 180000,
            incrementMs: 2000,
            remaining: { w: 150000, b: 160000 },
            startedAt: joinedMode === "advancing" ? Date.now() : null,
          },
        };
        for (let i = 0; i < plays.length; i++)
          plays[i] = await api.savePlaySession(plays[i]);
        const linked = (p, name, ply) => {
          const pgn = api.playPgn(p);
          return {
            ...rows[0],
            id: pgn,
            name,
            playedAt: p.updatedAt,
            session: { ...rows[0].session, pgn, ply, sessionType: "new-game" },
          };
        };
        const shared = linked(plays[0], "Shared review", 1);
        const ended = linked(plays[33], "Completed review", 1);
        const orphan = {
          ...rows[2],
          name: "Orphan ChessLens review",
          session: { ...rows[2].session, sessionType: "new-game" },
        };
        rows[2] = orphan;
        activeSavedIndex = rows.length;
        rows.push(shared, ended);
        const oracle = api
          .libraryRows(rows, plays, Date.now())
          .filter((r) => r.source === "ChessLens")
          .sort(
            (a, b) =>
              b.date - a.date ||
              (b.saved?.session.updatedAt || b.date) -
                (a.saved?.session.updatedAt || a.date),
          );
        (globalThis as any).__joinedExpected = oracle.map((r) => ({
          id: r.id,
          pgn: r.pgn,
          title: r.title,
          current: r.saved?.id === shared.id,
        }));
      }
      const raw = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews", 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore("sessions");
          r.result.createObjectStore("games", { keyPath: "id" });
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = raw.transaction(["games", "sessions"], "readwrite");
        for (const g of rows) tx.objectStore("games").put(g);
        // Leave active review distinct; do not fabricate a saved current row.
        const active = {
          ...rows[activeSavedIndex ?? 0].session,
          pgn:
            activeSavedIndex === undefined
              ? rows[0].session.pgn.replace(
                  "Synthetic 00000",
                  "Unsaved current",
                )
              : rows[activeSavedIndex].session.pgn,
          view: "review",
          running: false,
          // Keep the synthetic unsaved current review unrelated to the
          // Chess.com source, avoiding a real automatic completed-review save.
          ...(chesscomMode && activeSavedIndex === undefined
            ? { source: "pgn", evaluations: {} }
            : {}),
        };
        tx.objectStore("sessions").put(active, "active");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      if (mode === "v1")
        (globalThis as any).__stageFixtureReader =
          api.createFixtureSavedReader(raw);
      else {
        raw.close();
        if (mode !== "legacy") {
          const db = await api.explicitUpgradeForIndexPrototype();
          let state = await api.beginIndexPrototype(db);
          if (mode === "ready")
            while (state.phase === "building")
              state = (await api.stepIndexPrototype(db, state)).checkpoint;
          (globalThis as any).__stageFixtureReader =
            api.createFixtureSavedReader(db);
          (globalThis as any).__stageFixtureDb = db;
        }
      }
      if (chesscomMode) {
        for (const id of ["alpha", "beta", "empty"]) {
          await api.storeCollection({
            version: 1,
            id,
            username: "fixture-" + id,
            archives: ["archive1", "archive2"],
            finished: ["archive1"],
            state: "paused",
            analysis: "paused",
            updatedAt: 1700000000000,
            error: "",
            skipped: 0,
          });
        }
        if (rows.length === 10000 || coldSaved)
          (globalThis as any).__stageColdSavedBookmark = true;
        localStorage.setItem("chesslens-chesscom-saved-view", "true");
        localStorage.setItem("chesslens-games-username", JSON.stringify(""));
      }
      localStorage.setItem(
        "chesslens-games-section",
        JSON.stringify(
          chesscomMode ? "chesscom" : joinedMode ? "library" : "imports",
        ),
      );
      localStorage.setItem("chesslens-auto-sync-v1", "false");
      localStorage.setItem("chesslens-library-query", JSON.stringify(""));
      const stat = {
        full: 0,
        originals: 0,
        savedPoints: 0,
        valueCursors: 0,
        metadataGets: 0,
        maxGets: 0,
        metadataCursors: 0,
        maxCursor: 0,
      };
      const originalIds = new Set(rows.map((g) => g.id));
      const pointTrace: { key: string; stack?: string }[] = [];
      (globalThis as any).__joinedPointTrace = pointTrace;
      const txGets = new Map(),
        txCursor = new Map();
      const get = IDBObjectStore.prototype.get,
        all = IDBObjectStore.prototype.getAll,
        open = IDBObjectStore.prototype.openCursor,
        idx = IDBIndex.prototype.openCursor;
      IDBObjectStore.prototype.get = function (key) {
        if (this.name === "games") {
          stat.originals++;
          if (originalIds.has(String(key))) {
            stat.savedPoints++;
            if (joinedMode)
              pointTrace.push({ key: String(key), stack: new Error().stack });
          }
        }
        if (this.name === "library-index-metadata") {
          stat.metadataGets++;
          const n = (txGets.get(this.transaction) || 0) + 1;
          txGets.set(this.transaction, n);
          stat.maxGets = Math.max(stat.maxGets, n);
        }
        return get.call(this, key);
      };
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === "games") stat.full++;
        return all.apply(this, args);
      };
      IDBObjectStore.prototype.openCursor = function (...args) {
        if (this.name === "games") stat.valueCursors++;
        return open.apply(this, args);
      };
      IDBIndex.prototype.openCursor = function (...args) {
        const r = idx.apply(this, args),
          tx = this.objectStore.transaction;
        if (this.objectStore.name === "library-index-metadata")
          r.addEventListener("success", () => {
            if (r.result) {
              stat.metadataCursors++;
              const n = (txCursor.get(tx) || 0) + 1;
              txCursor.set(tx, n);
              stat.maxCursor = Math.max(stat.maxCursor, n);
            }
          });
        return r;
      };
      (globalThis as any).__stageStats = stat;
      await api.boot();
    },
    { rows, mode, activeSavedIndex, joinedMode, chesscomMode, coldSaved },
  );
  await expect(page.locator(".app")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Games", exact: true }),
  ).toBeVisible();
}
async function stats(page: Page) {
  return page.evaluate(() => ({ ...(globalThis as any).__stageStats }));
}
async function ids(page: Page) {
  return page
    .locator(".saved-game-card")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-game-id")));
}
test.beforeEach(async ({ context }) => routes(context));
test("actual Games screen uses bounded metadata pages, exact export and Review handoff in injected PGN scope", async ({
  page,
}) => {
  const n = Number(process.env.CHESSLENS_STAGED_RECORDS || "97");
  expect([97, 10000]).toContain(n);
  if (n === 10000) test.setTimeout(300000);
  const readyBudget = n === 10000 ? 30000 : 5000;
  const rows = fixtures(n);
  await seedAndBoot(page, rows);
  const before = await stats(page),
    start = Date.now();
  await openGames(page);
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(30, { timeout: readyBudget });
  const expected = [...rows].reverse().map((g) => hash(g.id));
  expect(await ids(page)).toEqual(expected.slice(0, 30));
  const firstVisibleMs = Date.now() - start;
  const visible = await stats(page);
  const pagination = page.getByRole("navigation", { name: "Games pagination" });
  await expect(pagination).toContainText(`1–30 of ${n}`, {
    timeout: readyBudget,
  });
  const first = await stats(page);
  expect(first.full - before.full).toBe(0);
  expect(first.savedPoints - before.savedPoints).toBe(0);
  expect(first.valueCursors - before.valueCursors).toBe(0);
  expect(first.maxGets).toBeLessThanOrEqual(30);
  expect(first.maxCursor).toBeLessThanOrEqual(30);
  const elapsedMs = Date.now() - start;
  await page.context().setOffline(true);
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination).toContainText(`31–60 of ${n}`);
  expect(await ids(page)).toEqual(expected.slice(30, 60));
  const second = await stats(page);
  expect(second.full - first.full).toBe(0);
  expect(second.savedPoints - first.savedPoints).toBe(0);
  expect(second.metadataCursors - first.metadataCursors).toBe(0);
  await page.context().setOffline(false);
  await showListActions(page);
  await page.getByRole("button", { name: "Select games", exact: true }).click();
  await cards.first().getByRole("checkbox").check();
  await pagination.getByRole("button", { name: "Previous page" }).click();
  await expect(pagination).toContainText(`1–30 of ${n}`);
  await cards.first().getByRole("checkbox").check();
  await expect(page.getByLabel("Game selection")).toContainText("2 selected");
  const selectedBefore = await stats(page);
  await showListActions(page);
  const selectedDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export selected PGN", exact: true })
    .click();
  const selectedFile = await selectedDownload;
  expect(await readFile(await selectedFile.path(), "utf8")).toBe(
    [rows[n - 1].session.pgn, rows[n - 31].session.pgn].join("\n\n"),
  );
  const selectedAfter = await stats(page);
  expect(selectedAfter.savedPoints - selectedBefore.savedPoints).toBe(2);
  expect(selectedAfter.full - before.full).toBe(0);
  await showListActions(page);
  await page
    .getByRole("button", { name: "Done selecting", exact: true })
    .click();

  await showSearch(page);
  await page
    .getByRole("textbox", { name: "Search saved games" })
    .fill("Synthetic 00031");
  await expect(cards).toHaveCount(1, { timeout: readyBudget });
  expect(await ids(page)).toEqual([hash(rows[31].id)]);
  await expect(cards).toContainText("Synthetic 00031 vs guest");
  const filtered = await stats(page);
  expect(filtered.full - before.full).toBe(0);
  expect(filtered.savedPoints - selectedAfter.savedPoints).toBe(0);
  await showListActions(page);
  const exportButton = page.getByRole("button", {
    name: "Export filtered PGN",
    exact: true,
  });
  const pending = page.waitForEvent("download");
  await exportButton.click();
  const file = await pending;
  expect(await readFile(await file.path(), "utf8")).toBe(rows[31].session.pgn);
  const afterExport = await stats(page);
  expect(afterExport.full - before.full).toBe(0);
  expect(afterExport.savedPoints - filtered.savedPoints).toBe(1);
  const modal = page.getByRole("dialog", { name: "List actions" });
  if (await modal.isVisible()) await page.keyboard.press("Escape");
  await cards.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute(
    "data-current-ply",
    String(rows[31].session.ply),
  );
  await openGames(page);
  await expect(cards).toHaveCount(1, { timeout: readyBudget });
  await expect(cards).toHaveClass(/is-current/);
  await expect.poll(async () => (await ids(page))[0]).toBe(hash(rows[31].id));
  expect((await stats(page)).full - before.full).toBe(0);
  await expect(
    page.getByRole("textbox", { name: "Search saved games" }),
  ).toHaveValue("Synthetic 00031");
  console.info("[staged-games]", {
    n,
    firstVisibleMs,
    countsReadyMs: elapsedMs,
    visible,
    first,
    second,
    filtered,
    afterExport,
    returned: await stats(page),
  });
});
test("stale indexed view falls back to complete legacy originals, never mixes partial cards", async ({
  page,
  context,
}) => {
  const rows = fixtures(97);
  await seedAndBoot(page, rows);
  await openGames(page);
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(30);
  expect(await ids(page)).toEqual(
    [...rows]
      .reverse()
      .map((g) => hash(g.id))
      .slice(0, 30),
  );
  const before = await stats(page);
  // Actual separate document changes a saved record using the prior token-only writer.
  const other = await context.newPage();
  await other.goto("/__staged-games.html");
  // A proven compatible mutation may repair the staged generation, but its
  // old selection must not survive into the changed snapshot.
  await showListActions(page);
  await page.getByRole("button", { name: "Select games", exact: true }).click();
  await cards.first().getByRole("checkbox").check();
  await expect(page.locator('[aria-label="Game selection"]')).toContainText(
    "1 selected",
  );
  await other.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__staged-entry.js");
    await api.saveGame(
      { ...g.session, updatedAt: 1700009000000 },
      "Compatible edit",
    );
  }, rows[96]);
  await expect(cards.first()).toContainText("Compatible edit");
  expect((await ids(page))[0]).toBe(hash(rows[96].id));
  await expect(page.locator('[aria-label="Game selection"]')).toHaveCount(0);
  expect((await stats(page)).full).toBe(before.full);

  await other.evaluate(async (g) => {
    const api = await import(/* @vite-ignore */ "/__staged-entry.js");
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-reviews");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = raw.transaction(["games", "sessions"], "readwrite");
      tx.objectStore("games").put({
        ...g,
        name: "Renamed from other tab",
        session: { ...g.session, updatedAt: 1700009999999 },
      });
      tx.objectStore("sessions").put(
        { kind: "library-revision-v1", token: "1".repeat(32) },
        "library-revision-v1",
      );
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    raw.close();
    api.libraryChanged();
  }, rows[96]);
  await other.close();
  await expect(cards.first()).toContainText("Renamed from other tab");
  await expect.poll(async () => (await ids(page))[0]).toBe(rows[96].id);
  expect(await ids(page)).toEqual(
    [...rows]
      .reverse()
      .map((g) => g.id)
      .slice(0, 30),
  );
  expect((await stats(page)).full).toBeGreaterThan(before.full);
});
for (const mode of ["building", "v1"] as const)
  test(`ineligible ${mode} index uses legacy Games without implicit upgrade`, async ({
    page,
  }) => {
    const rows = fixtures(97);
    await seedAndBoot(page, rows, mode);
    await openGames(page);
    await expect(page.locator(".saved-game-card")).toHaveCount(30);
    expect(await ids(page)).toEqual(
      [...rows]
        .reverse()
        .map((g) => g.id)
        .slice(0, 30),
    );
    expect((await stats(page)).full).toBeGreaterThan(0);
    const version = await page.evaluate(
      async () =>
        new Promise<number>((resolve, reject) => {
          const r = indexedDB.open("chesslens-reviews");
          r.onsuccess = () => {
            const v = r.result.version;
            r.result.close();
            resolve(v);
          };
          r.onerror = () => reject(r.error);
        }),
    );
    expect(version).toBe(mode === "v1" ? 1 : 2);
  });

test("indexed and legacy paths render the same saved cards at mobile viewport sizes", async ({
  page,
}) => {
  const rows = fixtures(97);
  await seedAndBoot(page, rows);
  await openGames(page);
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(30);
  const mobile = page.viewportSize()!.width < 800;
  const sizes = mobile
    ? [
        { width: 360, height: 640 },
        { width: 390, height: 844 },
        { width: 407, height: 904 },
        { width: 740, height: 360 },
      ]
    : [page.viewportSize()!];
  const capture = async (size) => {
    await page.setViewportSize(size);
    await expect(cards).toHaveCount(30);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            matchMedia("(max-width: 600px) and (orientation: portrait)")
              .matches,
        ),
      )
      .toBe(size.width <= 600 && size.height > size.width);
    return page.evaluate(() => {
      const card = document.querySelector<HTMLElement>(".saved-game-card")!;
      const list = document.querySelector<HTMLElement>(".games-list")!;
      const box = (el: HTMLElement) => {
        const r = el.getBoundingClientRect(),
          s = getComputedStyle(el);
        return {
          width: Math.round(r.width * 10) / 10,
          height: Math.round(r.height * 10) / 10,
          color: s.color,
          background: s.backgroundColor,
          border: s.borderRadius,
        };
      };
      return {
        titles: [...document.querySelectorAll(".saved-game-card")].map(
          (e) => e.textContent,
        ),
        card: box(card),
        listWidth: Math.round(list.getBoundingClientRect().width * 10) / 10,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
  };
  const staged = [];
  for (const size of sizes) staged.push(await capture(size));
  expect((await stats(page)).full).toBe(0);
  await page.evaluate(() => {
    (globalThis as any).__stageFixtureDb.close();
    window.dispatchEvent(new Event("chesslens-library-changed"));
  });
  await expect.poll(async () => (await ids(page))[0]).toBe(rows.at(-1)!.id);
  for (let i = 0; i < sizes.length; i++) {
    const legacy = await capture(sizes[i]);
    expect(legacy.titles).toEqual(staged[i].titles);
    expect(legacy.overflow).toBe(false);
    expect(staged[i].overflow).toBe(false);
    expect(
      Math.abs(legacy.card.width - staged[i].card.width),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(legacy.card.height - staged[i].card.height),
    ).toBeLessThanOrEqual(1);
    expect(legacy.card.color).toEqual(staged[i].card.color);
    expect(legacy.card.background).toEqual(staged[i].card.background);
    expect(legacy.card.border).toEqual(staged[i].card.border);
    expect(
      Math.abs(legacy.listWidth - staged[i].listWidth),
    ).toBeLessThanOrEqual(1);
  }
});

test("cancelled search cannot publish late rows; mutations switch to verified legacy originals", async ({
  page,
}) => {
  const rows = fixtures(97);
  await seedAndBoot(page, rows);
  await openGames(page);
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(30);
  // Hold only an obsolete search, then finish it after the new query.
  await page.evaluate(() => {
    const reader = (globalThis as any).__stageFixtureReader,
      original = reader.read.bind(reader);
    (globalThis as any).__queryHeld = false;
    reader.read = async (q, ...args) => {
      if (q.search === "Synthetic 00001") {
        await new Promise<void>((resolve) => {
          (globalThis as any).__releaseQuery = resolve;
          (globalThis as any).__queryHeld = true;
        });
        try {
          return await original(q, ...args);
        } finally {
          (globalThis as any).__queryFinished = true;
        }
      }
      return original(q, ...args);
    };
  });
  await showSearch(page);
  const search = page.getByRole("textbox", { name: "Search saved games" });
  await search.fill("Synthetic 00001");
  await expect
    .poll(() => page.evaluate(() => (globalThis as any).__queryHeld))
    .toBe(true);
  await search.fill("Synthetic 00002");
  await expect(cards).toHaveCount(1);
  expect(await ids(page)).toEqual([hash(rows[2].id)]);
  await page.evaluate(() => (globalThis as any).__releaseQuery());
  await expect
    .poll(() => page.evaluate(() => (globalThis as any).__queryFinished))
    .toBe(true);
  await expect(cards).toHaveCount(1);
  expect(await ids(page)).toEqual([hash(rows[2].id)]);
  expect((await stats(page)).full).toBe(0);
  // Details are one verified original; editing/deleting require the legacy
  // complete source first so shared review records are never guessed.
  const before = await stats(page);
  await cards.getByRole("button", { name: "Details", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Game details" });
  await expect(dialog).toBeVisible();
  expect((await stats(page)).savedPoints - before.savedPoints).toBe(1);
  expect((await stats(page)).full).toBe(0);
  await dialog.getByRole("button", { name: "Rename", exact: true }).click();
  const rename = page.getByRole("dialog", { name: "Rename game" });
  await rename
    .getByRole("textbox", { name: "Game name" })
    .fill("Fixture renamed safely");
  await rename.getByRole("button", { name: "Save name" }).click();
  await expect(cards).toContainText("Fixture renamed safely");
  expect(await ids(page)).toEqual([rows[2].id]);
  expect((await stats(page)).full).toBeGreaterThan(0);
  await cards.getByRole("button", { name: "Details", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Game details" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Delete game?" })
    .getByRole("button", { name: "Delete game", exact: true })
    .click();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "Undo delete" }).click();
  await expect(cards).toHaveCount(1);
  expect(await ids(page)).toEqual([rows[2].id]);
});

async function holdFirstSummary(page: Page) {
  await page.evaluate(() => {
    const globals = globalThis as any;
    const reader = globals.__stageFixtureReader;
    const original = reader.read.bind(reader);
    reader.read = async (q, requested, currentId, signal, publish) => {
      let held = false;
      try {
        return await original(q, requested, currentId, signal, async (view) => {
          await publish(view);
          if (globals.__heldFirst) return;
          globals.__heldFirst = held = true;
          await new Promise<void>((resolve) => {
            globals.__releaseFirst = resolve;
          });
        });
      } finally {
        if (held) globals.__heldFirstFinished = true;
      }
    };
  });
}

for (const chesscom of [false, true]) {
  const prefix = chesscom ? "Chess.com: " : "";
  function earlyRows(): SavedGame[] {
    return fixtures(97).map((g, i) =>
      chesscom
        ? {
            ...g,
            collections: i % 2 === 0 ? ["alpha"] : ["beta"],
            session: { ...g.session, source: "chesscom" },
            sourceUrl: "https://www.chess.com/game/live/" + (i + 1),
          }
        : g,
    );
  }
  test(
    prefix +
      "verified first cards publish before held counts, no invented totals, exact Review is available",
    async ({ page }) => {
      const rows = earlyRows();
      await seedAndBoot(
        page,
        rows,
        "ready",
        undefined,
        undefined,
        chesscom,
        chesscom,
      );
      await holdFirstSummary(page);
      const before = await stats(page);
      await openGames(page);
      if (chesscom) await openSavedOnline(page);
      const cards = page.locator(".saved-game-card");
      await expect(cards).toHaveCount(30);
      expect(await ids(page)).toEqual(
        [...rows]
          .reverse()
          .slice(0, 30)
          .map((g) => hash(g.id)),
      );
      await expect(
        page.getByRole("status").filter({ hasText: "Loading game counts…" }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Games pagination" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("group", { name: "Saved game analysis progress" }),
      ).not.toContainText("fully analysed");
      await expect(
        page.getByText("No saved games yet.", { exact: true }),
      ).toHaveCount(0);
      await showListActions(page);
      await expect(
        page.getByRole("button", { name: "Select games", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Export filtered PGN", exact: true }),
      ).toHaveCount(0);
      const modal = page.getByRole("dialog", { name: "List actions" });
      if (await modal.isVisible()) await page.keyboard.press("Escape");
      if (chesscom) {
        const manager = page.getByRole("region", { name: "Download manager" });
        const alpha = manager
          .locator(".download-card")
          .filter({ hasText: "@fixture-alpha" });
        await expect(alpha).toContainText("Loading collection totals…");
        await expect(
          alpha.getByRole("button", { name: "Analyse downloaded games" }),
        ).toBeDisabled();
        await alpha.locator("summary").click();
        await expect(
          alpha.getByRole("button", { name: "Export all PGN" }),
        ).toBeDisabled();
        await alpha.locator("summary").click();
      }
      const interim = await stats(page);
      expect(interim.full - before.full).toBe(0);
      expect(interim.savedPoints - before.savedPoints).toBe(0);
      expect(
        interim.metadataCursors - before.metadataCursors,
      ).toBeLessThanOrEqual(30);
      await cards
        .first()
        .getByRole("button", { name: "Open review", exact: true })
        .click();
      await expect(page.locator(".app")).toHaveAttribute(
        "data-mobile-view",
        "review",
      );
      await expect(page.locator(".app")).toHaveAttribute(
        "data-current-ply",
        String(rows[96].session.ply),
      );
      await page.evaluate(() => (globalThis as any).__releaseFirst());
      await openGames(page);
      if (chesscom) await openSavedOnline(page);
      await expect(
        page.getByRole("navigation", { name: "Games pagination" }),
      ).toContainText("1–30 of 97");
      await expect(
        cards.first().and(page.locator(".is-current")),
      ).toHaveAttribute("data-game-id", hash(rows[96].id));
      if (chesscom) {
        const alpha = page
          .getByRole("region", { name: "Download manager" })
          .locator(".download-card")
          .filter({ hasText: "@fixture-alpha" });
        await expect(alpha).toContainText("49 games · 1/2 months · 0 analysed");
      }
      expect((await stats(page)).full - before.full).toBe(0);
    },
  );

  test(
    prefix + "obsolete held summary cannot overwrite a newer query",
    async ({ page }) => {
      const rows = earlyRows();
      await seedAndBoot(
        page,
        rows,
        "ready",
        undefined,
        undefined,
        chesscom,
        chesscom,
      );
      await holdFirstSummary(page);
      await openGames(page);
      if (chesscom) await openSavedOnline(page);
      const cards = page.locator(".saved-game-card");
      await expect(cards).toHaveCount(30);
      if (chesscom) {
        const alpha = page
          .getByRole("region", { name: "Download manager" })
          .locator(".download-card")
          .filter({ hasText: "@fixture-alpha" });
        await alpha.getByRole("button", { name: "View games" }).click();
        await expect(
          page.getByRole("navigation", { name: "Games pagination" }),
        ).toContainText("1–30 of 49", { timeout: 60000 });
        const expected = rows
          .filter((g) => g.collections?.includes("alpha"))
          .reverse()
          .slice(0, 30)
          .map((g) => hash(g.id));
        expect(await ids(page)).toEqual(expected);
        await page.evaluate(() => (globalThis as any).__releaseFirst());
        await expect
          .poll(() =>
            page.evaluate(() => (globalThis as any).__heldFirstFinished),
          )
          .toBe(true);
        await expect(
          page.getByRole("navigation", { name: "Games pagination" }),
        ).toContainText("1–30 of 49", { timeout: 60000 });
        expect(await ids(page)).toEqual(expected);
      } else {
        await showSearch(page);
        await page
          .getByRole("textbox", { name: "Search saved games" })
          .fill("Synthetic 00002");
        await expect(cards).toHaveCount(1);
        expect(await ids(page)).toEqual([hash(rows[2].id)]);
        await expect(
          page.getByRole("status").filter({ hasText: "1 of 97 games" }),
        ).toBeVisible();
        await page.evaluate(() => (globalThis as any).__releaseFirst());
        await expect
          .poll(() =>
            page.evaluate(() => (globalThis as any).__heldFirstFinished),
          )
          .toBe(true);
        await expect(cards).toHaveCount(1);
        expect(await ids(page)).toEqual([hash(rows[2].id)]);
      }
      expect((await stats(page)).full).toBe(0);
    },
  );

  test(
    prefix +
      "deep current Review location is not presented as an unrelated provisional page",
    async ({ page }) => {
      const rows = earlyRows();
      await seedAndBoot(page, rows, "ready", 5, undefined, chesscom, chesscom);
      await page.evaluate(() => {
        const globals = globalThis as any;
        const reader = globals.__stageFixtureReader,
          original = reader.read.bind(reader);
        globals.__published = 0;
        reader.read = (q, requested, currentId, signal, publish) =>
          original(q, requested, currentId, signal, (view) => {
            globals.__published++;
            return publish(view);
          });
      });
      await openGames(page);
      if (chesscom) await openSavedOnline(page);
      await expect(
        page.getByRole("navigation", { name: "Games pagination" }),
      ).toContainText("91–97 of 97");
      const card = page.locator(".saved-game-card.is-current");
      await expect(card).toHaveAttribute("data-game-id", hash(rows[5].id));
      expect(await page.evaluate(() => (globalThis as any).__published)).toBe(
        0,
      );
      expect((await stats(page)).full).toBe(0);
    },
  );

  test(
    prefix +
      "a token-only writer between first page and counts invalidates the provisional page",
    async ({ page }) => {
      const rows = earlyRows();
      await seedAndBoot(
        page,
        rows,
        "ready",
        undefined,
        undefined,
        chesscom,
        chesscom,
      );
      await holdFirstSummary(page);
      await openGames(page);
      if (chesscom) await openSavedOnline(page);
      const cards = page.locator(".saved-game-card");
      await expect(cards).toHaveCount(30);
      expect((await ids(page))[0]).toBe(hash(rows[96].id));
      await page.evaluate(async (g) => {
        // Deliberately no libraryChanged notification: the same-snapshot fence
        // must catch the old writer independently of application events.
        const db = (globalThis as any).__stageFixtureDb as IDBDatabase;
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(["games", "sessions"], "readwrite");
          tx.objectStore("games").put({
            ...g,
            name: "Changed while counts pending",
          });
          tx.objectStore("sessions").put(
            { kind: "library-revision-v1", token: "2".repeat(32) },
            "library-revision-v1",
          );
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
        });
        (globalThis as any).__releaseFirst();
      }, rows[96]);
      await expect(cards.first()).toContainText("Changed while counts pending");
      expect((await ids(page))[0]).toBe(rows[96].id);
      await expect(
        page.getByRole("navigation", { name: "Games pagination" }),
      ).toContainText("1–30 of 97");
      expect((await stats(page)).full).toBeGreaterThan(0);
    },
  );
}

test("actual staged ChessLens history retains joined Play IDs, deep current review, exact export and resume", async ({
  page,
}) => {
  test.setTimeout(240000);
  const ready = { timeout: 30000 };
  await seedAndBoot(page, fixtures(97), "ready", undefined, "joined");
  const oracle = await page.evaluate(
    () => (globalThis as any).__joinedExpected,
  );
  const compact = oracle.map((r) =>
    r.id.startsWith("play:") ? r.id : hash(r.id),
  );
  await page.evaluate(() => {
    const reader = (globalThis as any).__stageFixtureReader;
    const original = reader.read.bind(reader);
    reader.read = async (q, requested, ...args) => {
      const start = performance.now();
      try {
        const result = await original(q, requested, ...args);
        console.info(
          "[joined-page]",
          requested,
          q.search,
          Math.round(performance.now() - start),
          result?.rows.length,
          result?.total,
        );
        return result;
      } catch (e) {
        console.info("[joined-page-error]", requested, String(e));
        throw e;
      }
    };
  });
  page.on("console", (m) => {
    if (m.text().startsWith("[joined-page")) console.info(m.text());
  });
  const before = await stats(page);
  const traceBefore = await page.evaluate(
    () => (globalThis as any).__joinedPointTrace.length,
  );
  await openGames(page);
  const cards = page.locator(".saved-game-card");
  const pagination = page.getByRole("navigation", { name: "Games pagination" });
  await expect(pagination).toContainText("31–35 of 35", ready);
  expect(await ids(page)).toEqual(compact.slice(30));
  await expect(cards.locator("span.current-game-label")).toHaveCount(2);
  expect((await stats(page)).full - before.full).toBe(0);
  const reads = await page.evaluate(
    (start) => (globalThis as any).__joinedPointTrace.slice(start),
    traceBefore,
  );
  // Leaving Review persists its own record; compatible repair reads that same
  // changed key. Neither is a card payload read. Prove both key and call site.
  expect(
    reads.every(
      (r) =>
        r.key === oracle.find((x) => x.current).pgn &&
        /mutateSavedGame|repairIndexPrototype/.test(r.stack ?? ""),
    ),
  ).toBe(true);
  const listStats = await stats(page);
  expect(listStats.valueCursors - before.valueCursors).toBe(0);
  expect(listStats.maxGets).toBeLessThanOrEqual(30);
  expect(listStats.maxCursor).toBeLessThanOrEqual(30);
  console.info("[joined-list-reads]", reads.length);
  await pagination.getByRole("button", { name: "Previous page" }).click();
  await expect(pagination).toContainText("1–30 of 35", ready);
  expect(await ids(page)).toEqual(compact.slice(0, 30));
  await showListActions(page);
  await page.getByRole("button", { name: "Select games", exact: true }).click();
  await cards
    .filter({ hasText: "Finished linked" })
    .getByRole("checkbox")
    .check();
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination).toContainText("31–35 of 35", ready);
  await cards
    .filter({ hasText: "Orphan ChessLens review" })
    .getByRole("checkbox")
    .check();
  await expect(page.getByLabel("Game selection")).toContainText("2 selected");
  await showListActions(page);
  const selectedDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export selected PGN", exact: true })
    .click();
  expect(await readFile(await (await selectedDownload).path(), "utf8")).toBe(
    [
      oracle.find((r) => r.title === "Finished linked").pgn,
      oracle.find((r) => r.title === "Orphan ChessLens review").pgn,
    ].join("\n\n"),
  );
  await showListActions(page);
  await page
    .getByRole("button", { name: "Done selecting", exact: true })
    .click();
  await showSearch(page);
  const search = page.getByRole("textbox", { name: "Search saved games" });
  await search.fill("Finished linked");
  await expect(cards).toHaveCount(1, ready);
  expect(await ids(page)).toEqual(["play:joined-33"]);
  await expect(cards).toContainText("Finished linked");
  await showListActions(page);
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export filtered PGN", exact: true })
    .click();
  expect(await readFile(await (await download).path(), "utf8")).toBe(
    oracle.find((r) => r.id === "play:joined-33").pgn,
  );
  const modal = page.getByRole("dialog", { name: "List actions" });
  if (await modal.isVisible()) await page.keyboard.press("Escape");
  await cards.getByRole("button", { name: "Details", exact: true }).click();
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details).toContainText("Resignation");
  await page.keyboard.press("Escape");
  await cards.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
  await openGames(page);
  await expect(cards).toHaveClass(/is-current/, ready);
  await showSearch(page);
  await search.fill("Paused clock");
  await expect(cards).toHaveCount(1, ready);
  expect(await ids(page)).toEqual(["play:joined-32"]);
  await cards.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await openGames(page);
  await expect(cards).toHaveCount(1, ready);
  expect((await stats(page)).full - before.full).toBe(0);
  // Deterministically reproduce the hosted failure: the user's Resume is
  // already underway when an active-compatible Saved writer refreshes the
  // same visible query. The old snapshot must fail and the exact Play primary
  // record must be reverified, not silently lose the click or rescan Saved.
  await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__staged-entry.js");
    const reader = (globalThis as any).__stageFixtureReader;
    const original = reader.open.bind(reader);
    const pgn = (globalThis as any).__joinedExpected.find(
      (r) => r.title === "Finished linked",
    ).pgn;
    const linked = await api.getSavedGame(pgn);
    if (!linked) throw Error("Expected linked original");
    const attempts: { id: string; available: boolean }[] = [];
    (globalThis as any).__resumeAttempts = attempts;
    let first = true;
    reader.open = async (view, id, signal) => {
      if (id === "play:joined-32" && first) {
        first = false;
        await api.updateSavedGame({ ...linked.session, updatedAt: Date.now() });
      }
      const result = await original(view, id, signal);
      if (id === "play:joined-32") attempts.push({ id, available: !!result });
      return result;
    };
  });
  await cards.getByRole("button", { name: "Resume game" }).click();
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(play.getByLabel("Played moves")).toHaveText("e4 e5");
  await expect(
    play.getByRole("timer", { name: "White clock" }),
  ).toHaveAttribute("data-running", "true");
  expect(
    await page.evaluate(() => (globalThis as any).__resumeAttempts),
  ).toEqual([{ id: "play:joined-32", available: false }]);
  expect((await stats(page)).full - before.full).toBe(0);
});

test("staged ChessLens preserves legacy clock normalization and rejects a silent Play writer", async ({
  page,
}) => {
  await seedAndBoot(page, fixtures(97), "ready", undefined, "advancing");
  await openGames(page);
  await showSearch(page);
  await page.getByRole("textbox", { name: "Search saved games" }).fill("clock");
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(1);
  expect(await ids(page)).toEqual(["play:joined-32"]);
  expect((await stats(page)).full).toBe(0);
  const clock = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__staged-entry.js");
    return (await api.getPlaySession("joined-32")).clock;
  });
  expect(clock).toMatchObject({
    startedAt: null,
    remaining: { w: 150000, b: 160000 },
  });
  // Contrast a real navigation: a held Details request must be cancelled
  // when the user changes the query, even if the underlying read was valid.
  await page.evaluate(() => {
    const globals = globalThis as any;
    const reader = globals.__stageFixtureReader;
    const original = reader.open.bind(reader);
    reader.open = async (view, id, signal) => {
      reader.open = original;
      await new Promise<void>((resolve) => {
        globals.__releaseDetailsAction = resolve;
      });
      globals.__detailsActionAborted = signal.aborted;
      return original(view, id, signal);
    };
  });
  await cards.getByRole("button", { name: "Details" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => !!(globalThis as any).__releaseDetailsAction),
    )
    .toBe(true);
  const search = page.getByRole("textbox", { name: "Search saved games" });
  await search.fill("Finished linked");
  await expect(cards).toContainText("Finished linked");
  await page.evaluate(() => (globalThis as any).__releaseDetailsAction());
  await expect
    .poll(() => page.evaluate(() => (globalThis as any).__detailsActionAborted))
    .toBe(true);
  await expect(page.getByRole("dialog", { name: "Game details" })).toHaveCount(
    0,
  );
  await search.fill("clock");
  await expect(cards).toContainText("Paused clock");
  // Simulate a separate writer with no event, leaving the displayed snapshot stale.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      const store = tx.objectStore("sessions");
      const read = store.get("joined-32");
      read.onsuccess = () =>
        store.put({
          ...read.result,
          title: "Renamed clock",
          revision: read.result.revision + 1,
        });
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  });
  await expect(cards).toContainText("Paused clock");
  await cards.getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("alert")).toContainText("Saved games changed");
  await expect(cards).toContainText("Renamed clock");
  expect((await stats(page)).full).toBeGreaterThan(0);
  await expect(page.getByRole("dialog", { name: "Game details" })).toHaveCount(
    0,
  );
  await expect(
    cards.getByRole("button", { name: "Resume game" }),
  ).toBeVisible();
  await expect(
    cards.getByRole("button", { name: "Open review" }),
  ).toBeEnabled();
});

test("staged Chess.com Saved retains exact collections, page identities and legacy online badges", async ({
  page,
}) => {
  test.setTimeout(240000);
  const n = Number(process.env.CHESSLENS_STAGED_CHESSCOM_RECORDS || "97");
  expect([97, 10000]).toContain(n);
  if (n === 10000) test.setTimeout(360000);
  const rows = fixtures(n).map((g, i): SavedGame => ({
    ...g,
    collections:
      i % 3 === 0
        ? ["alpha", "beta", "alpha"]
        : i % 3 === 1
          ? ["alpha"]
          : ["beta"],
    session: {
      ...g.session,
      source: i < n - 4 ? "chesscom" : "pgn",
      ...(i === n - 2 ? { sessionType: "new-game" as const } : {}),
      evaluations:
        i % 5 === 0
          ? Object.fromEntries(
              Array.from({ length: 5 }, (_, j) => [
                j,
                { cp: j * 5, depth: 12, best: "e2e4" },
              ]),
            )
          : {},
    },
    ...(i < n - 4
      ? { sourceUrl: "https://www.chess.com/game/live/" + (i + 1) }
      : {}),
  }));
  await seedAndBoot(page, rows, "ready", undefined, undefined, true);
  const start = Date.now(),
    initial = await stats(page);
  await openGames(page);
  const toggle = page.getByRole("button", {
    name: "Saved games and downloads",
    exact: true,
  });
  if ((await toggle.getAttribute("aria-pressed")) !== "true") {
    await expect(page.getByText("Loading games…", { exact: true })).toHaveCount(
      0,
      { timeout: 60000 },
    );
  }
  const before = await stats(page),
    savedStart = Date.now();
  await openSavedOnline(page);
  const cards = page.locator(".saved-game-card");
  const pagination = page.getByRole("navigation", { name: "Games pagination" });
  const expected = rows.slice(0, n - 4).reverse();
  await expect(cards).toHaveCount(30, { timeout: 60000 });
  expect(await ids(page)).toEqual(expected.slice(0, 30).map((g) => hash(g.id)));
  await expect(cards.first()).toBeVisible();
  const firstVisibleMs = Date.now() - (n === 10000 ? start : savedStart);
  await expect(pagination).toContainText(`1–30 of ${expected.length}`, {
    timeout: 60000,
  });
  expect(await ids(page)).toEqual(expected.slice(0, 30).map((g) => hash(g.id)));
  const manager = page.getByRole("region", { name: "Download manager" });
  const alpha = manager
    .locator(".download-card")
    .filter({ hasText: "@fixture-alpha" });
  const beta = manager
    .locator(".download-card")
    .filter({ hasText: "@fixture-beta" });
  const empty = manager
    .locator(".download-card")
    .filter({ hasText: "@fixture-empty" });
  const summaries = ["alpha", "beta"].map((id) => {
    const games = rows.filter((g) => g.collections?.includes(id));
    return {
      id,
      games: games.length,
      analysed: games.filter(
        (g) => Object.keys(g.session.evaluations).length === 5,
      ).length,
      pgnBytes: games.reduce(
        (sum, g) => sum + Buffer.byteLength(g.session.pgn),
        0,
      ),
    };
  });
  for (const [i, card] of [alpha, beta].entries()) {
    const sum = summaries[i];
    await expect(card).toContainText(
      `${sum.games} games · 1/2 months · ${sum.analysed} analysed · ${(sum.pgnBytes / 1048576).toFixed(1)} MB PGN`,
    );
  }
  await expect(empty).toContainText(
    "0 games · 1/2 months · 0 analysed · 0.0 MB PGN",
  );
  await expect(
    empty.getByRole("button", { name: "Analyse downloaded games" }),
  ).toBeDisabled();
  const countsReadyMs = Date.now() - (n === 10000 ? start : savedStart);
  if (n !== 10000) {
    const collectionTotals = await page.evaluate(async () => {
      const a = await import(/* @vite-ignore */ "/__staged-entry.js");
      const db = (globalThis as any).__stageFixtureDb;
      const actual = await a.summarizeJoinedIndexPrototypeQuery(
        db,
        { source: "Chess.com", order: "played" },
        Date.now(),
        new AbortController().signal,
        true,
      );
      if (!actual.available) throw Error(actual.reason);
      return actual.collectionTotals.sort((x, y) => x.id.localeCompare(y.id));
    });
    expect(collectionTotals).toEqual(summaries);
  }
  const first = await stats(page);
  if (n === 10000) expect(first.full).toBe(initial.full);
  expect(first.full - before.full).toBe(0);
  expect(first.savedPoints - before.savedPoints).toBe(0);
  expect(first.valueCursors - before.valueCursors).toBe(0);
  expect(first.maxGets).toBeLessThanOrEqual(30);
  expect(first.maxCursor).toBeLessThanOrEqual(30);
  await page.context().setOffline(true);
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination).toContainText(`31–60 of ${expected.length}`, {
    timeout: 60000,
  });
  expect(await ids(page)).toEqual(
    expected.slice(30, 60).map((g) => hash(g.id)),
  );
  const paged = await stats(page);
  expect(paged.full).toBe(first.full);
  expect(paged.savedPoints).toBe(first.savedPoints);
  expect(paged.metadataCursors).toBe(first.metadataCursors);
  await alpha.getByRole("button", { name: "View games", exact: true }).click();
  const filtered = expected.filter((g) => g.collections?.includes("alpha"));
  await expect(pagination).toContainText(`1–30 of ${filtered.length}`, {
    timeout: 60000,
  });
  expect(await ids(page)).toEqual(filtered.slice(0, 30).map((g) => hash(g.id)));
  if (n === 10000) {
    const end = await stats(page);
    expect(end.full).toBe(first.full);
    expect(end.savedPoints).toBe(first.savedPoints);
    console.info("[staged-chesscom-10k]", {
      n,
      firstVisibleMs,
      countsReadyMs,
      initial,
      summaries,
      before,
      first,
      paged,
      end,
    });
    return;
  }
  const originalViewport = page.viewportSize()!;
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 407, height: 904 },
    { width: 740, height: 360 },
    originalViewport,
  ]) {
    await page.setViewportSize(viewport);
    await expect(pagination).toContainText(`1–30 of ${filtered.length}`);
    expect(await ids(page)).toEqual(
      filtered.slice(0, 30).map((g) => hash(g.id)),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await showListActions(page);
  const result = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export filtered PGN", exact: true })
    .click();
  expect(await readFile(await (await result).path(), "utf8")).toBe(
    filtered.map((g) => g.session.pgn).join("\n\n"),
  );
  const modal = page.getByRole("dialog", { name: "List actions" });
  if (await modal.isVisible()) await page.keyboard.press("Escape");
  expect((await stats(page)).full).toBe(first.full);
  const chosen = filtered[0];
  await cards
    .first()
    .getByRole("button", { name: "Open review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-current-ply",
    String(chosen.session.ply),
    { timeout: 60000 },
  );
  await openGames(page);
  // The current Review writer may start a same-query refresh after the
  // first card appears. Check both identity and current marker atomically
  // on the same first card, including across the pending refresh.
  await expect(cards.first().and(page.locator(".is-current"))).toHaveAttribute(
    "data-game-id",
    hash(chosen.id),
    { timeout: 60000 },
  );
  expect((await stats(page)).full).toBe(first.full);
  await alpha.getByText("Export / manage", { exact: true }).click();
  const exported = page.waitForEvent("download");
  await alpha
    .getByRole("button", { name: "Export all PGN", exact: true })
    .click();
  const collectionPgn = await readFile(await (await exported).path(), "utf8");
  expect((await stats(page)).full).toBeGreaterThan(first.full);
  const legacyCollection = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__staged-entry.js");
    return (await api.listSavedGames())
      .filter((g) => g.collections?.includes("alpha"))
      .map((g) => g.session.pgn)
      .join("\n\n");
  });
  expect(collectionPgn).toBe(legacyCollection);
  await page.context().setOffline(false);
  await page.route(
    "https://api.chess.com/pub/player/fixture-alpha/games/archives",
    (r) =>
      r.fulfill({
        json: {
          archives: [
            "https://api.chess.com/pub/player/fixture-alpha/games/2023/11",
          ],
        },
      }),
  );
  await page.route(
    "https://api.chess.com/pub/player/fixture-alpha/games/2023/11",
    (r) =>
      r.fulfill({
        json: {
          games: [
            {
              url: chosen.sourceUrl,
              pgn: chosen.session.pgn,
              white: { username: "fixture-alpha", result: "win" },
              black: { username: "Opponent", result: "resigned" },
              rules: "chess",
              time_class: "rapid",
              time_control: "900+10",
              end_time: Math.floor(chosen.playedAt! / 1000),
            },
          ],
        },
      }),
  );
  await toggle.click();
  await expect(page.getByText("Loading games…", { exact: true })).toHaveCount(
    0,
    { timeout: 60000 },
  );
  await page.getByLabel("Chess.com username").fill("fixture-alpha");
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  const online = page.locator(".cc-game-card");
  await expect(
    online.getByRole("img", { name: "Saved", exact: true }),
  ).toBeVisible({ timeout: 60000 });
  console.info("[staged-chesscom]", {
    n,
    countsReadyMs,
    summaries,
    before,
    first,
    paged,
    final: await stats(page),
  });
});
test("Chess.com Saved with an older collection projection falls back to exact original totals", async ({
  page,
}) => {
  test.setTimeout(120000);
  const rows = fixtures(37).map((g, i): SavedGame => ({
    ...g,
    collections: i % 2 === 0 ? ["alpha"] : ["beta"],
    session: { ...g.session, source: "chesscom" },
  }));
  await seedAndBoot(page, rows, "ready", undefined, undefined, true);
  await page.evaluate(async (id) => {
    const db = (globalThis as any).__stageFixtureDb as IDBDatabase;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("library-index-metadata", "readwrite"),
        store = tx.objectStore("library-index-metadata");
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        delete row.pgnBytes;
        store.put(row);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  }, hash(rows[0].id));
  await openGames(page);
  await openSavedOnline(page);
  const cards = page.locator(".saved-game-card");
  await expect(cards).toHaveCount(30, { timeout: 60000 });
  const alpha = page
    .getByRole("region", { name: "Download manager" })
    .locator(".download-card")
    .filter({ hasText: "@fixture-alpha" });
  await expect(alpha).toContainText("19 games · 1/2 months · 0 analysed");
  expect(await ids(page)).toEqual(
    [...rows]
      .reverse()
      .slice(0, 30)
      .map((g) => g.id),
  );
  expect((await stats(page)).full).toBeGreaterThan(0);
});
