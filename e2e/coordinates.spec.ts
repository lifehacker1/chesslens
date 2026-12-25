import { test, expect, type Page } from "@playwright/test";
import { clickReviewTool, openMobileTab } from "./mobile-helpers";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function enter(page: Page) {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  if (page.viewportSize()?.width === 390) {
    await expect(button(page, "Coordinates")).toBeVisible();
    await page.screenshot({ path: "test-results/ct-after.png" });
  }
  await button(page, "Coordinates").click();
}
test("Find from Black, reject duplicate taps, resume and inspect the map", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 640 });
  await enter(page);
  const begin = button(page, "Start");
  await expect(begin).toBeInViewport({ ratio: 1 });
  const dock = page.locator(".mobile-app-nav");
  if (info.project.name === "mobile" && (await dock.isVisible())) {
    const box = await begin.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(
      (await dock.boundingBox())!.y - 8,
    );
  }
  await button(page, "Black").click();
  await button(page, "Unlimited").click();
  const grid = page.getByRole("group", { name: "Coordinate board" });
  await expect(grid.getByRole("button").first()).toHaveAccessibleName("h1");
  const colors = await grid
    .getByRole("button")
    .evaluateAll((list) =>
      list.map((b) => getComputedStyle(b).backgroundColor),
    );
  expect(colors[0]).not.toBe(colors[8]);
  expect(colors[1]).toBe(colors[8]);
  await page.screenshot({
    path: "test-results/ct-setup-" + info.project.name + ".png",
  });
  await button(page, "Start").click();
  await expect(button(page, "a1")).toBeEnabled();
  const target = (await page.locator(".ct-prompt").innerText()).slice(0, 2);
  const square = button(page, target);
  await square.evaluate((el: HTMLButtonElement) => {
    el.click();
    el.click();
  });
  await expect(page.locator(".ct-meter")).toContainText("✓ 1");
  await expect(page.locator(".ct-meter")).toContainText("100%");
  await expect(page.locator(".ct-grid [data-mark]")).toHaveCount(0);
  await square.click();
  await expect(page.locator(".ct-meter")).toContainText("50%");
  await button(page, "Back to Learn").click();
  await enter(page);
  await expect(button(page, "Resume")).toBeVisible();
  await button(page, "Resume").click();
  await expect(button(page, "a1")).toBeEnabled();
  await button(page, "Finish round").click();
  await expect(page.locator(".ct-score")).toContainText("50%");
  await button(page, "Back to setup").click();
  await button(page, "Accuracy heatmap").click();
  await button(page, target + " 1 of 1").click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 of 1 correct" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ct-map-" + info.project.name + ".png",
  });
  await button(page, "White").click();
  await expect(button(page, target + " untried")).toBeVisible();
});
test("Name a square, keyboard and touch, timer and personal best", async ({
  page,
}, info) => {
  await enter(page);
  await page.clock.install();
  await button(page, "Name").click();
  await button(page, "Start").click();
  await page.clock.fastForward(2200);
  const marked = page.locator('.ct-grid [data-mark="●"]');
  await expect(marked).toBeVisible();
  const i = await marked.evaluate((el) =>
    Array.from(el.parentElement!.children).indexOf(el),
  );
  const square = "abcdefgh"[i % 8] + (8 - Math.floor(i / 8));
  await page.screenshot({
    path: "test-results/ct-name-" + info.project.name + ".png",
  });
  if (info.project.name === "mobile") {
    await button(page, square[0]).tap();
    await button(page, square[1]).tap();
  } else await page.keyboard.type(square);
  await expect(page.locator(".ct-meter")).toContainText("✓ 1");
  await page.clock.fastForward(31000);
  await expect(page.locator(".ct-score")).toContainText("Personal best");
  await button(page, "Back to setup").click();
  await expect(button(page, /Start · Best 1/)).toBeVisible();
  await button(page, "60s").click();
  await expect(button(page, "Start")).toBeVisible();
  await button(page, "Start").click();
  await page.clock.fastForward(2300);
  await button(page, "Pause").click();
  await page.clock.fastForward(65000);
  await button(page, "Resume").click();
  await page.clock.fastForward(63000);
  await expect(page.locator(".ct-score")).not.toContainText("Personal best");
  await expect(page.locator(".ct-score")).toBeVisible();
});

test("maps recent samples by side and mode, with a visible low-sample threshold", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const counts = {
      a1: [0, 4, 5000],
      b2: [2, 3, 2200],
      c3: [3, 4, 3100],
      d4: [9, 10, 6300],
      e5: [1, 1, 400],
    };
    const config = {
      mode: "Find",
      side: "White",
      labels: "Edges",
      duration: "30s",
    };
    const r = {
      id: crypto.randomUUID(),
      config,
      black: false,
      elapsed: 30000,
      startedAt: Date.now(),
      interrupted: false,
      streak: 0,
      longest: 4,
      target: "a1",
      counts,
    };
    localStorage.setItem(
      "chesslens-coordinates-v1",
      JSON.stringify({ version: 1, history: [r], best: {} }),
    );
  });
  await enter(page);
  await button(page, "Accuracy heatmap").click();
  for (const [i, s] of ["e5", "a1", "b2", "c3", "d4"].entries()) {
    await expect(button(page, new RegExp("^" + s + " "))).toHaveAttribute(
      "data-level",
      String(i),
    );
  }
  await button(page, "d4 9 of 10").click();
  await expect(page.locator(".ct")).toContainText("0.63s");
  await page.screenshot({
    path: "test-results/ct-samples-" + info.project.name + ".png",
  });
  await button(page, "Back to setup").click();
  await button(page, "Name").click();
  await button(page, "Accuracy heatmap").click();
  await expect(button(page, "d4 untried")).toBeVisible();
});

test("Mixed alternates, hidden labels persist, reload pauses and never awards a best", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 407, height: 904 });
  await enter(page);
  await button(page, "Mixed").click();
  await button(page, "Coordinate settings").click();
  await button(page, "Hidden").click();
  await button(page, "Coordinate settings").click();
  await button(page, "Start").click();
  await expect(button(page, "a1")).toBeEnabled();
  await expect(page.locator(".ct-grid small")).toHaveCount(0);
  const prompt = (await page.locator(".ct-prompt").innerText()).slice(0, 2);
  await page.screenshot({
    path: "test-results/ct-find-" + info.project.name + ".png",
  });
  await button(page, prompt).click();
  await expect(page.locator(".ct-meter")).toContainText("✓ 1");
  await page.reload();
  await openMobileTab(page, "Learn");
  await button(page, "Coordinates").click();
  await expect(page.locator(".ct")).toContainText("1 correct");
  await button(page, "Finish round").click();
  await expect(page.locator(".ct-score")).not.toContainText("Personal best");
  await button(page, "Play again").click();
  await expect(page.locator(".ct-grid button").first()).toHaveAccessibleName(
    "h1",
  );
  await expect(page.locator(".ct-grid small")).toHaveCount(0);
});

test("training works offline without disturbing the reviewed move", async ({
  page,
  context,
}) => {
  await page.goto("/");
  if (await button(page, "Previous move").isEnabled())
    await clickReviewTool(page, "First position");
  await button(page, "Next move").click();
  await openMobileTab(page, "Learn");
  await context.setOffline(true);
  try {
    await button(page, "Coordinates").click();
    await button(page, "Unlimited").click();
    await button(page, "Start").click();
    await expect(button(page, "a1")).toBeEnabled();
    const square = (await page.locator(".ct-prompt").innerText()).slice(0, 2);
    await button(page, square).click();
    await expect(page.locator(".ct-meter")).toContainText("✓ 1");
    await button(page, "Finish round").click();
    await button(page, "Back to setup").click();
    await button(page, "Back to Learn").click();
    await openMobileTab(page, "Review");
    await expect(button(page, "Previous move")).toBeEnabled();
    await button(page, "Previous move").click();
    await expect(button(page, "Previous move")).toBeDisabled();
  } finally {
    await context.setOffline(false);
  }
});
