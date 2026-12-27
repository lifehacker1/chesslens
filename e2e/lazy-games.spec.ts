import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

const gamesChunk = /\/assets\/GamesWorkspace-[^/]+\.js(?:\?.*)?$/;

test.describe("Games route activation without an installed shell", () => {
  test.use({ serviceWorkers: "block" });

  test("cold Review defers Games; a pending download does not block Review or lose route state", async ({
    page,
  }, info) => {
    if (info.project.name === "mobile")
      await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    const requests: string[] = [];
    page.on("request", (request) => {
      if (gamesChunk.test(request.url())) requests.push(request.url());
    });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(gamesChunk, async (route) => {
      await pending;
      await route.continue();
    });
    try {
      await page.goto("/");
      const app = page.locator(".app");
      await expect(app).toHaveAttribute("data-mobile-view", "review");
      await page
        .getByRole("button", { name: "Next move", exact: true })
        .click();
      await expect(app).toHaveAttribute("data-current-ply", "1");
      expect(requests).toHaveLength(0);

      await openMobileTab(page, "Games");
      await expect(
        page.getByRole("status").filter({ hasText: "Loading view…" }),
      ).toBeVisible();
      await expect.poll(() => requests.length).toBe(1);
      await openMobileTab(page, "Review");
      await expect(app).toHaveAttribute("data-current-ply", "1");
      await page
        .getByRole("button", { name: "Next move", exact: true })
        .click();
      await expect(app).toHaveAttribute("data-current-ply", "2");
      release();
      await openMobileTab(page, "Games");
      const sections = page.getByRole("group", { name: "Games sections" });
      await expect(sections).toBeVisible();
      await sections
        .getByRole("button", { name: "PGN imports", exact: true })
        .click();
      await expect(
        sections.getByRole("button", { name: "PGN imports", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("region", { name: "Saved games" }),
      ).toBeVisible();
      if (info.project.name === "mobile") {
        for (const viewport of [
          { width: 390, height: 844 },
          { width: 407, height: 904 },
          { width: 740, height: 360 },
          { width: 390, height: 844 },
        ]) {
          await page.setViewportSize(viewport);
          await expect(sections).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(viewport.width + 1);
        }
      }
      await openMobileTab(page, "Review");
      await expect(app).toHaveAttribute("data-current-ply", "2");
      await openMobileTab(page, "Games");
      await expect(
        sections.getByRole("button", { name: "PGN imports", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(requests).toHaveLength(1);
    } finally {
      release();
    }
  });

  test("failed Games module leaves the Review board and dock usable", async ({
    page,
  }) => {
    await page.route(gamesChunk, (route) => route.abort("failed"));
    await page.goto("/");
    const app = page.locator(".app");
    await expect(app).toHaveAttribute("data-mobile-view", "review");
    await openMobileTab(page, "Games");
    await expect(
      page.getByRole("alert").filter({ hasText: "This view could not load" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reload ChessLens" }),
    ).toBeVisible();
    await openMobileTab(page, "Review");
    await page.getByRole("button", { name: "Next move", exact: true }).click();
    await expect(app).toHaveAttribute("data-current-ply", "1");
  });
});

test("installed shell opens Games for the first time offline", async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("chesslens-auto-sync-v1", "false"),
  );
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  const installed = await page.evaluate(async () => {
    const shell = (await caches.keys()).find((key) =>
      key.includes("-release-"),
    );
    return shell
      ? (await (await caches.open(shell)).keys()).map((request) => request.url)
      : [];
  });
  expect(installed.some((url) => gamesChunk.test(url))).toBe(true);
  expect(installed.some((url) => url.includes("/data/master-packs/"))).toBe(
    false,
  );
  expect(installed.some((url) => url.includes("patterns.worker-"))).toBe(false);
  await context.setOffline(true);
  try {
    await page.reload();
    await openMobileTab(page, "Games");
    const sections = page.getByRole("group", { name: "Games sections" });
    await expect(sections).toBeVisible();
    await sections
      .getByRole("button", { name: "PGN imports", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Saved games" }),
    ).toBeVisible();
    await expect(
      page.getByText("No saved games yet.", { exact: true }),
    ).toBeVisible();
    await openMobileTab(page, "Review");
    await page.getByRole("button", { name: "Next move", exact: true }).click();
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
  } finally {
    await context.setOffline(false);
  }
});
