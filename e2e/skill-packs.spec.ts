import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
test("starter skills work without saved games, time out, restart and complete", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Practice", exact: true })
    .click();
  await page.getByText("Starter skills", { exact: true }).click();
  await page.getByRole("button", { name: "Forks", exact: true }).click();
  const board = page.getByRole("group", { name: "Skill exercise board" });
  await expect(board).toBeVisible();
  await page.clock.install();
  const timer = page.getByRole("group", { name: "Exercise timer" });
  await expect(timer.getByRole("button")).toHaveCount(5);
  await timer.getByRole("button", { name: "1 min", exact: true }).click();
  await page.clock.fastForward(61000);
  await expect(page.getByText(/Time expired ·/)).toBeVisible();
  await page.getByRole("button", { name: "Restart timer" }).click();
  await board.getByRole("button", { name: "b5 White n" }).click();
  await board.getByRole("button", { name: "d6 empty" }).click();
  await expect(page.getByText(/Completed · 1 move tried/)).toBeVisible();
  await page.getByRole("button", { name: "Back to Starter skills" }).click();
  await expect(
    page.getByRole("button", { name: "Forks", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Back to practice list" }).click();
  await expect(page.getByText("Starter skills", { exact: true })).toBeVisible();
});

test("tactic list masks answers, keeps its filter, and restores a solved challenge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const open = async () => {
    await openMobileTab(page, "Learn");
    await btn("Practice").click();
    await btn("Advanced tactics").click();
  };
  await open();
  const list = page.getByRole("group", { name: "Advanced tactics list" });
  const row = list.getByRole("button", { name: /Morphy’s Opera/ });
  await expect(list.getByRole("button")).toHaveCount(12);
  await expect(list).not.toContainText(/Qb8|Qh6|Rxe2/);
  await btn("Brilliant (!!)").click();
  await expect(list.getByRole("button")).toHaveCount(6);
  const position = await row.locator(".list-number").innerText();
  expect(position).toMatch(/^0[1-6]$/);
  await row.click();
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  await expect(board).toBeVisible();
  await expect(
    page.locator(
      ".learning-hub :is(select,.lesson-picker,[aria-haspopup=dialog]):visible",
    ),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      name: "Morphy’s Opera Brilliancy",
      exact: true,
    }),
  ).toBeVisible();
  // The hidden Review tab contains the full sample PGN for this same game.
  await expect(page.locator(".learning-hub")).not.toContainText("Qb8");
  await expect(page.getByText(/Qb8/).filter({ visible: true })).toHaveCount(0);
  await btn("Next lesson").click();
  await expect(
    page.getByRole("heading", {
      name: "Leave the Queen En Prise",
      exact: true,
    }),
  ).toBeVisible();
  await btn("Previous lesson").click();
  await btn("3 min").click();
  const square = (s: string) => board.locator('[data-square="' + s + '"]');
  await square("b3").click();
  await square("b8").click();
  await expect(square("b8")).toHaveAccessibleName("b8 Black n");
  await btn("3 min").click();
  await expect(square("b8")).toHaveAccessibleName("b8 Black n");
  await page.goBack();
  await expect(row).toBeFocused();
  await expect(btn("Brilliant (!!)")).toHaveAttribute("aria-pressed", "true");
  await row.click();
  await expect(square("b8")).toHaveAccessibleName("b8 Black n");
  await square("d1").click();
  await square("d8").click();
  await expect(page.getByText(/16\. Qb8/)).toBeVisible();
  await expect(btn("Next · Leave the Queen En Prise")).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(row).toContainText("✓");
  await expect(row.locator(".list-number")).toHaveText(position);
  await page.goBack();
  await expect(btn("Advanced tactics")).toBeFocused();
  await page.reload();
  await open();
  await expect(row).toContainText("✓");
  await expect(list).not.toContainText("Qb8");
});

test("quick practice starts Forks directly and returns to the launcher", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Practice").click();
  await btn("Start practice").click();
  await expect(page.getByRole("heading", { name: "Forks" })).toBeVisible();
  await btn("Practise as Black").click();
  await expect(
    page.getByRole("button", { name: "b4 Black n", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(btn("Start practice")).toBeFocused();
});
