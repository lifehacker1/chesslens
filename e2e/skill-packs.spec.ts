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

test("advanced tactic shows a real refutation without awarding a solve", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  const row = page.getByRole("button", { name: /Zwischenzug/ });
  await row.click();
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  await square("e1").click();
  await square("e8").click();
  await expect(square("f8")).toHaveAccessibleName("f8 Black q");
  await expect(square("e8")).toHaveAccessibleName("e8 White r");
  await expect(page.getByText(/Re8\+\? Qf8!/)).toBeVisible();
  await expect(page.getByText(/Completed ·/)).toHaveCount(0);
  await expect(btn("Try again")).toBeEnabled();
  await btn("Try again").click();
  await expect(square("e1")).toHaveAccessibleName("e1 White r");
  await expect(square("d6")).toHaveAccessibleName("d6 Black q");
  await btn("Reveal brilliant move").click();
  await btn("Back to Advanced tactics").click();
  await expect(row).not.toContainText("✓");
  await row.click();
  await btn("Restart").click();
  await square("d1").click();
  await square("d6").click();
  await expect(square("d6")).toHaveAccessibleName("d6 Black b");
  await expect(page.getByText(/Correct! 1\. Qxd6!/)).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(row).toContainText("✓");
});

test("advanced tactics accepts independent mate and stalemate branches", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  const quiet = page.getByRole("button", { name: /Leave the Queen En Prise/ });
  await quiet.click();
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  await square("h3").click();
  await square("g4").click();
  await expect(square("g4")).toHaveAccessibleName("g4 White q");
  await expect(square("g6")).toHaveAccessibleName("g6 Black p");
  await square("f5").click();
  await square("h6").click();
  await expect(page.getByText(/Qg4 also forces mate in two/)).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(quiet).toContainText("✓");
  const stalemate = page.getByRole("button", { name: /Defensive Brilliance/ });
  await stalemate.click();
  await square("a1").click();
  await square("h8").click();
  await expect(square("h8")).toHaveAccessibleName("h8 Black k");
  await expect(
    page.getByText(/Qh8\+ Kxh8 also forces immediate stalemate/),
  ).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(stalemate).toContainText("✓");
  const clearance = page.getByRole("button", { name: /Clearance Brilliancy/ });
  await clearance.click();
  await square("c1").click();
  await square("h6").click();
  await expect(square("f5")).toHaveAccessibleName("f5 Black p");
  await square("h6").click();
  await square("h7").click();
  await expect(page.getByText(/Qh6! forces mate in two/)).toBeVisible();
  const viewport = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    width: innerWidth,
  }));
  expect(viewport.doc).toBe(viewport.width);
  await btn("Back to Advanced tactics").click();
  await expect(clearance).toContainText("✓");
  await page.reload();
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  for (const row of [quiet, stalemate, clearance])
    await expect(row).toContainText("✓");
});

test("windmill forces mate instead of material gain and keeps completed progress honest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  const row = page.getByRole("button", { name: /The Windmill/ });
  await row.click();
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await square(from).click();
    await square(to).click();
  };
  const playPrefix = async () => {
    await move("g3", "g7");
    await expect(square("h8")).toHaveAccessibleName("h8 Black k");
    await move("g7", "g5");
    await expect(square("e5")).toHaveAccessibleName("e5 Black q");
  };
  await playPrefix();
  await move("g5", "e5");
  await expect(square("g7")).toHaveAccessibleName("g7 Black k");
  await expect(square("e5")).toHaveAccessibleName("e5 White r");
  await expect(page.getByText(/Rxe5 Kg7 wins the queen/)).toBeVisible();
  await expect(btn("Try again")).toBeEnabled();
  await btn("Back to Advanced tactics").click();
  await expect(row).not.toContainText("✓");
  await row.click();
  await btn("Try again").click();
  await playPrefix();
  await move("b2", "e5");
  await expect(square("f6")).toHaveAccessibleName("f6 Black r");
  await move("e5", "f6");
  await expect(square("f6")).toHaveAccessibleName("f6 White b");
  await expect(
    page.getByText(/Against Qe5, 3. Bxe5\+ Rf6 4. Bxf6#/),
  ).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(row).toContainText("✓");
  await page.reload();
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  await expect(row).toContainText("✓");
  const opera = page.getByRole("button", { name: /Morphy’s Opera Brilliancy/ });
  await opera.click();
  await move("b3", "e6");
  await expect(square("e6")).toHaveAccessibleName("e6 Black p");
  await expect(page.getByText(/Qxe6\+ fxe6 removes/)).toBeVisible();
  await btn("Try again").click();
  await expect(square("b3")).toHaveAccessibleName("b3 White q");
  await btn("Back to Advanced tactics").click();
  await expect(opera).not.toContainText("✓");
});
