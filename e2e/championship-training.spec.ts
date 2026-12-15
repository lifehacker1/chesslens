import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("championship lesson uses shared controls and resumes the source position", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const entry = page.getByRole("button", { name: "Middlegames", exact: true });
  await entry.click();
  await expect(
    page.getByRole("heading", { name: "Middlegames", exact: true }),
  ).toBeFocused();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  const board = pack.getByRole("group", {
    name: "Championship training board",
  });
  const tabs = pack.getByRole("group", { name: "Training phase" });
  const btn = (name: string) => pack.getByRole("button", { name, exact: true });
  await expect(
    tabs.getByRole("button", { name: "Middlegame", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(board.locator(".board-coordinate")).toHaveCount(16);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(btn("Show game move")).toBeVisible();
  expect(
    (await btn("Show game move").boundingBox())!.height,
  ).toBeGreaterThanOrEqual(44);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(board).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(844);
  await page.setViewportSize(viewport);

  await tabs.getByRole("button", { name: "Opening", exact: true }).click();
  await expect(
    pack.getByRole("heading", { name: "Challenge the centre" }),
  ).toBeVisible();
  const square = (name: string) =>
    board.locator('[data-square="' + name + '"]');
  await square("c7").click();
  await square("c6").click();
  await expect(pack.getByRole("status")).toContainText("not the one played");
  await square("c7").click();
  await square("c5").click();
  await expect(pack.getByRole("status")).toContainText("7…c5");
  await expect(pack).toContainText("1/6 solved");

  await tabs.getByRole("button", { name: "Endgame", exact: true }).click();
  await expect(
    pack.getByRole("heading", { name: "Invade the second rank" }),
  ).toBeVisible();
  await btn("Next position").click();
  await expect(
    pack.getByRole("heading", { name: "Advance the passed pawn" }),
  ).toBeVisible();
  await page.reload();
  await openMobileTab(page, "Learn");
  await entry.click();
  await expect(
    pack.getByRole("heading", { name: "Advance the passed pawn" }),
  ).toBeVisible();
  await expect(pack).toContainText("1/6 solved");
  await btn("Show game move").click();
  await expect(pack.getByRole("status")).toContainText("67…d4");
  await expect(pack).toContainText("1/6 solved");
  await btn("Open in Review").click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "134");
});

test("the cached lesson opens offline in Frosted Ivory with solid surfaces", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await openMobileTab(page, "Settings");
  await page.getByLabel("App appearance theme").selectOption("ivory");
  await page.getByLabel("Solid surfaces", { exact: true }).check();
  await context.setOffline(true);
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Middlegames", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-app-theme", "ivory");
  await expect(page.locator(".app")).toHaveAttribute(
    "data-solid-surfaces",
    "true",
  );
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await expect(
    pack.getByRole("group", { name: "Championship training board" }),
  ).toBeVisible();
  await pack.getByRole("button", { name: "Show game move" }).click();
  await expect(pack.getByRole("status")).toContainText("10…cxd4");
  if (!process.env.CI && info.project.name === "mobile") {
    await page.screenshot({
      path: info.outputPath("chess-training-preview.png"),
      fullPage: true,
    });
  }
});
