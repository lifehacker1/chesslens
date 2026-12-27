import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { openMobileTab, openSavedOnline } from "./mobile-helpers";

// Real app entry with only the backup byte cap reduced in the fixture: no
// artificial 50 MiB allocations, changed production limit or mocked writes.
const limit = 12 * 1024;

test("UTF-8 backup cap blocks oversized recovery and collection files without modifying saved games", async ({
  page,
}) => {
  test.setTimeout(180000);
  const bundle = await build({
    stdin: {
      contents:
        'export {saveGame,listSavedGames,persistReview} from "./src/reviewStorage";export {defaultOptions} from "./src/engine";export {newSession,storeCollection} from "./src/archiveLibrary";export {parseBackup} from "./src/backup";export async function boot(){await import("./src/main.tsx")}',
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
        name: "small-backup-boundary",
        setup(b) {
          b.onLoad({ filter: /backupSize\.ts$/ }, async (args) => {
            const original = await readFile(args.path, "utf8");
            const marker = "export const BACKUP_LIMIT = 50 * 1024 * 1024;";
            if (original.split(marker).length !== 2)
              throw Error("Expected one backup limit");
            return {
              contents: original.replace(
                marker,
                `export const BACKUP_LIMIT = ${limit};`,
              ),
              loader: "ts",
            };
          });
        },
      },
    ],
  });
  const html = await readFile("dist/index.html", "utf8");
  const style = html.match(/href="([^"]+\.css)"/)?.[1];
  if (!style) throw Error("Missing production CSS");
  await page.route("**/__backup-size-entry.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: bundle.outputFiles[0].text,
    }),
  );
  await page.route("**/__backup-size.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${style}"></head><body><div id="root"></div></body></html>`,
    }),
  );
  await page.goto("/__backup-size.html");
  await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__backup-size-entry.js");
    localStorage.setItem("chesslens-auto-sync-v1", "false");
    await api.storeCollection({
      version: 1,
      id: "fixture",
      username: "fixture",
      archives: ["https://api.chess.com/pub/player/fixture/games/2026/10"],
      finished: [],
      state: "paused",
      analysis: "paused",
      updatedAt: Date.now(),
      error: "",
      skipped: 0,
    });
    await api.saveGame(
      api.newSession(
        '[White "Small fixture"]\n\n1. e4 e5 *',
        api.defaultOptions,
      ),
      "అనంద్ ♞",
      { collections: ["fixture"] },
    );
    await api.persistReview({
      ...api.newSession(
        '[White "Unsaved short review"]\n\n1. d4 d5 *',
        api.defaultOptions,
      ),
      source: "pgn",
    });
    await api.boot();
  });
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const downloadButton = panel.getByRole("button", {
    name: "Download full backup",
  });
  const first = page.waitForEvent("download", { timeout: 30000 });
  await downloadButton.click();
  const raw = await readFile((await (await first).path())!, "utf8");
  expect(Buffer.byteLength(raw)).toBeLessThan(limit);
  expect(JSON.parse(raw).games[0].name).toBe("అనంద్ ♞");

  // Test the real parser at exactly the selected UTF-8 byte limit, with a
  // multibyte valid JSON string whose UTF-16 length remains below it.
  const boundary = await page.evaluate(
    async ({ raw, limit }) => {
      const api = await import(/* @vite-ignore */ "/__backup-size-entry.js");
      const value = JSON.parse(raw);
      value.createdAt = "棋".repeat(1000);
      const text = JSON.stringify(value);
      const exact = text + " ".repeat(limit - new Blob([text]).size);
      const accepted = api.parseBackup(exact);
      let rejected = "";
      try {
        api.parseBackup(exact + " ");
      } catch (e) {
        rejected = String(e);
      }
      return {
        bytes: new Blob([exact]).size,
        chars: exact.length,
        name: accepted.games[0].name,
        rejected,
      };
    },
    { raw, limit },
  );
  expect(boundary).toMatchObject({ bytes: limit, name: "అనంద్ ♞" });
  expect(boundary.chars).toBeLessThan(limit);
  expect(boundary.rejected).toContain("file exceeds 50 MB");

  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await openSavedOnline(page);
  const smallCard = page
    .getByRole("region", { name: "Download manager" })
    .locator(".download-card")
    .filter({ hasText: "@fixture" });
  await expect(smallCard).toContainText("1 games");
  await smallCard.locator("summary").click();
  const legacyDownload = page.waitForEvent("download", { timeout: 30000 });
  await smallCard.getByRole("button", { name: "Export backup JSON" }).click();
  const legacyText = await readFile(
    (await (await legacyDownload).path())!,
    "utf8",
  );
  expect(Buffer.byteLength(legacyText)).toBeLessThan(limit);
  expect(JSON.parse(legacyText)).toMatchObject({
    version: 1,
    collection: { id: "fixture" },
    games: [{ name: "అనంద్ ♞" }],
  });
  expect(
    await page.evaluate(async (text) => {
      const api = await import(/* @vite-ignore */ "/__backup-size-entry.js");
      return api.parseBackup(text).games[0].name;
    }, legacyText),
  ).toBe("అనంద్ ♞");
  await openMobileTab(page, "Settings");

  const input = panel.getByLabel("Choose backup JSON");
  await input.setInputFiles({
    name: "small.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  const merge = panel.getByRole("button", {
    name: "Merge backup into this device",
  });
  await expect(merge).toBeDisabled();
  const recovery = page.waitForEvent("download", { timeout: 30000 });
  await downloadButton.click();
  await recovery;
  await expect(merge).toBeEnabled();

  // Five valid saved records, each with a bounded name. UTF-16 length is
  // below the fixture limit, while their UTF-8 bytes exceed it.
  const oversized = await page.evaluate(async (raw) => {
    const api = await import(/* @vite-ignore */ "/__backup-size-entry.js");
    for (let i = 0; i < 5; i++) {
      await api.saveGame(
        api.newSession(
          `[White "Fixture ${i}"]\n\n1. e4 e5 *`,
          api.defaultOptions,
        ),
        "棋".repeat(900),
        { collections: ["fixture"] },
      );
    }
    const games = await api.listSavedGames();
    const full = JSON.stringify({ ...JSON.parse(raw), games });
    const legacy = JSON.stringify(
      { version: 1, collection: JSON.parse(raw).collections[0], games },
      null,
      2,
    );
    return { full, legacy, names: games.map((g) => g.name) };
  }, raw);
  for (const value of [oversized.full, oversized.legacy]) {
    expect(value.length).toBeLessThan(limit);
    expect(Buffer.byteLength(value)).toBeGreaterThan(limit);
  }
  let downloads = 0;
  page.on("download", () => downloads++);
  await downloadButton.click();
  await expect(panel.getByRole("alert")).toHaveText(
    "Invalid backup: file exceeds 50 MB.",
  );
  await expect(merge).toBeDisabled();
  await expect(
    panel.getByText("Backup download prepared. Keep this file safe."),
  ).toHaveCount(0);
  expect(downloads).toBe(0);
  await input.setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(oversized.full),
  });
  await expect(panel.getByRole("alert")).toContainText("exceeds the 50 MB");
  await expect(panel.getByLabel("Restore preview")).toHaveCount(0);
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await openSavedOnline(page);
  const manager = page.getByRole("region", { name: "Download manager" });
  const card = manager
    .locator(".download-card")
    .filter({ hasText: "@fixture" });
  await expect(card).toContainText("6 games");
  await card.locator("summary").click();
  await card.getByRole("button", { name: "Export backup JSON" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Backup exceeds the 50 MB limit.",
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Collection backup exported." }),
  ).toHaveCount(0);
  expect(downloads).toBe(0);
  const names = await page.evaluate(async () => {
    const api = await import(/* @vite-ignore */ "/__backup-size-entry.js");
    return (await api.listSavedGames()).map((g) => g.name);
  });
  expect(names.sort()).toEqual(oversized.names.sort());
});
