import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

const learnChunk = /\/assets\/LearningHub-[^/]+\.js(?:\?.*)?$/;

test.describe("Learn route activation without an installed shell", () => {
  test.use({ serviceWorkers: "block" });

  test("Review does not request Learn; first entry loads it and revisits retain the opening", async ({
    page,
  }, info) => {
    if (info.project.name === "mobile")
      await page.setViewportSize({ width: 360, height: 640 });
    const requests: string[] = [];
    const packs: string[] = [];
    page.on("request", (request) => {
      if (learnChunk.test(request.url())) requests.push(request.url());
      if (request.url().includes("/data/master-packs/"))
        packs.push(request.url());
    });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    const app = page.locator(".app");
    await expect(app).toHaveAttribute("data-mobile-view", "review");
    await page.getByRole("button", { name: "Next move", exact: true }).click();
    await expect(app).toHaveAttribute("data-current-ply", "1");
    expect(requests).toHaveLength(0);
    expect(packs).toHaveLength(0);

    await openMobileTab(page, "Learn");
    const activities = page.getByRole("navigation", {
      name: "Learning activities",
    });
    await expect(activities).toBeVisible();
    expect(requests).toHaveLength(1);
    await activities
      .getByRole("button", { name: "Openings", exact: true })
      .click();
    await page.getByRole("button", { name: /Italian Game/ }).click();
    await page
      .getByRole("group", { name: "Board controls", exact: true })
      .locator("summary")
      .click();
    await page.getByRole("button", { name: "Key position: 3. Bc4" }).click();
    const move = page
      .locator(".learn-move-chip[aria-current]")
      .filter({ hasText: "3. Bc4" });
    await expect(move).toBeVisible();
    if (info.project.name === "mobile") {
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 407, height: 904 },
        { width: 740, height: 360 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(viewport);
        await expect(move).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(viewport.width + 1);
      }
    }

    await openMobileTab(page, "Review");
    await expect(app).toHaveAttribute("data-current-ply", "1");
    await openMobileTab(page, "Learn");
    await expect(move).toBeVisible();
    expect(requests).toHaveLength(1);
  });
  test("a failed lazy download leaves Review usable", async ({ page }) => {
    await page.route(learnChunk, (route) => route.abort("failed"));
    await page.goto("/");
    const app = page.locator(".app");
    await expect(app).toHaveAttribute("data-mobile-view", "review");
    await openMobileTab(page, "Learn");
    await expect(
      page.getByRole("alert").filter({ hasText: "This view could not load" }),
    ).toBeVisible();
    await openMobileTab(page, "Review");
    await page.getByRole("button", { name: "Next move", exact: true }).click();
    await expect(app).toHaveAttribute("data-current-ply", "1");
  });
});

test("installed shell opens Learn for the first time offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  // The offline cache contains executable code, not the remote master scores.
  const installedAssets = await page.evaluate(async () => {
    const keys = await caches.keys();
    const shell = keys.find((key) => key.includes("-release-"));
    if (!shell) return [];
    return (await (await caches.open(shell)).keys()).map(
      (request) => request.url,
    );
  });
  expect(installedAssets.some((url) => learnChunk.test(url))).toBe(true);
  expect(
    installedAssets.some((url) => url.includes("/data/master-packs/")),
  ).toBe(false);
  expect(installedAssets.some((url) => url.includes("patterns.worker-"))).toBe(
    false,
  );

  await context.setOffline(true);
  try {
    await page.reload();
    await openMobileTab(page, "Learn");
    await expect(
      page.getByRole("navigation", { name: "Learning activities" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Openings", exact: true }).click();
    await page.getByRole("button", { name: /Italian Game/ }).click();
    await expect(
      page.getByRole("group", { name: "Opening study board", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "All openings", exact: true })
      .click();
    await page.getByRole("searchbox", { name: "Search openings" }).fill("B12");
    await page.locator(".master-game-row").click();
    await page.getByRole("button", { name: "Model game", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "Game source" }),
    ).toHaveAttribute("href", /ZLEcLbcn$/);
    await expect(
      page.getByRole("group", {
        name: "Opening model game board",
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
