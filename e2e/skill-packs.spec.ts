import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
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
  await expect(list.getByRole("button")).toHaveCount(14);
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

test("underpromotion choices teach actual draws, then save only the correct mates", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "chesslens-advanced-tactics-v1",
      JSON.stringify(["opera-queen-brilliancy"]),
    ),
  );
  await page.reload();
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const open = async () => {
    await openMobileTab(page, "Learn");
    await btn("Practice").click();
    await btn("Advanced tactics").click();
    await btn("GM Motifs").click();
  };
  await open();
  const list = page.getByRole("group", { name: "Advanced tactics list" });
  await expect(list.getByRole("button")).toHaveCount(8);
  const knight = page.getByRole("button", {
    name: /Promotion trap: the knight’s check/,
  });
  const rook = page.getByRole("button", {
    name: /Promotion trap: leave an escape/,
  });
  await expect(list).not.toContainText(/g8=N|f1=R/);
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await square(from).click();
    await square(to).click();
  };
  const promote = async (from: string, to: string, piece: string) => {
    await move(from, to);
    const picker = page.getByRole("group", { name: "Choose promotion piece" });
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("button")).toHaveCount(5);
    await picker.getByRole("button", { name: piece, exact: true }).click();
    await expect(picker).toHaveCount(0);
  };
  await knight.click();
  await promote("g7", "g8", "Queen");
  await expect(square("g8")).toHaveAccessibleName("g8 White q");
  await expect(page.getByText(/g8=Q is stalemate/)).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(knight).not.toContainText("✓");
  await knight.click();
  await btn("Try again").click();
  await promote("g7", "g8", "Knight");
  await expect(square("g8")).toHaveAccessibleName("g8 White n");
  await expect(
    page.getByText(/g8=N# is the only immediate mate/),
  ).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(knight).toContainText("✓");
  await rook.click();
  await expect(square("f2")).toHaveAccessibleName("f2 Black p");
  await promote("f2", "f1", "Queen");
  await expect(page.getByText(/f1=Q is stalemate/)).toBeVisible();
  await btn("Try again").click();
  await promote("f2", "f1", "Bishop");
  await expect(page.getByText(/f1=B is an immediate draw/)).toBeVisible();
  await btn("Try again").click();
  await btn("Reveal brilliant move").click();
  await expect(square("h1")).toHaveAccessibleName("h1 Black r");
  await btn("Back to Advanced tactics").click();
  await expect(rook).not.toContainText("✓");
  await rook.click();
  await btn("Restart").click();
  await promote("f2", "f1", "Rook");
  await expect(square("h3")).toHaveAccessibleName("h3 White k");
  await expect(square("f1")).toHaveAccessibleName("f1 Black r");
  await move("f1", "h1");
  await expect(page.getByText(/f1=R forces 2. Kh3/)).toBeVisible();
  await btn("Back to Advanced tactics").click();
  await expect(rook).toContainText("✓");
  await page.reload();
  await open();
  await expect(knight).toContainText("✓");
  await expect(rook).toContainText("✓");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("chesslens-advanced-tactics-v1")!),
    ),
  ).toEqual(["opera-queen-brilliancy"]);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("chesslens-promotion-tactics-v1")!),
    ),
  ).toEqual(["knight-promotion-mate", "rook-promotion-mate"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );

  // Export from the actual settings screen, then merge into an isolated
  // browser context; keep the older training preference byte-for-byte.
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const pending = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const bytes = await readFile((await (await pending).path())!);
  const preferences = JSON.parse(bytes.toString("utf8")).preferences;
  expect(preferences["chesslens-advanced-tactics-v1"]).toBe(
    JSON.stringify(["opera-queen-brilliancy"]),
  );
  expect(preferences["chesslens-promotion-tactics-v1"]).toBe(
    JSON.stringify(["knight-promotion-mate", "rook-promotion-mate"]),
  );
  const context = await browser.newContext({
    viewport: page.viewportSize()!,
    isMobile: info.project.name === "mobile",
  });
  try {
    const target = await context.newPage();
    await target.goto("/");
    await openMobileTab(target, "Settings");
    const restore = target.getByRole("region", { name: "Backup and restore" });
    await restore
      .getByLabel("Choose backup JSON")
      .setInputFiles({
        name: "tactics.json",
        mimeType: "application/json",
        buffer: bytes,
      });
    await expect(
      restore.getByText("Restore preview", { exact: true }),
    ).toBeVisible();
    await restore
      .getByLabel("Restore app preferences too (takes effect after reload)")
      .check();
    const safety = target.waitForEvent("download");
    await restore.getByRole("button", { name: "Download full backup" }).click();
    await safety;
    await restore
      .getByRole("button", { name: "Merge backup into this device" })
      .click();
    await expect(restore).toContainText("Restore complete");
    await target.reload();
    await openMobileTab(target, "Learn");
    await target.getByRole("button", { name: "Practice", exact: true }).click();
    await target
      .getByRole("button", { name: "Advanced tactics", exact: true })
      .click();
    for (const name of [
      /Morphy’s Opera Brilliancy/,
      /Promotion trap: the knight’s check/,
      /Promotion trap: leave an escape/,
    ]) {
      await expect(target.getByRole("button", { name })).toContainText("✓");
    }
  } finally {
    await context.close();
  }
});

test("advanced tactics replay every verified alternative defence without extra solves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  const reti = page.getByRole("button", { name: /Réti–Tartakower/ });
  const windmill = page.getByRole("button", { name: /The Windmill/ });
  const board = page.getByRole("group", { name: "Brilliancy challenge board" });
  const sq = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await sq(from).click();
    await sq(to).click();
  };
  const progress = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("chesslens-advanced-tactics-v1") || "[]"),
    );
  const other = btn("Practise another defence");
  await reti.click();
  await expect(other).toHaveCount(0);
  await btn("Reveal brilliant move").click();
  await expect(page.locator(".learn-turn")).toContainText("Checkmate");
  expect(await progress()).toEqual([]);
  await other.click();
  await expect(btn("Restart")).toBeFocused();
  await move("d3", "d7");
  await expect(btn("Try again")).toBeEnabled();
  expect(await progress()).toEqual([]);
  await btn("Try again").click();
  await move("d3", "d8");
  await move("d2", "g5");
  await expect(sq("e8")).toHaveAccessibleName("e8 Black k");
  await btn("Hint").click();
  await btn("Hint (1/3)").click();
  await btn("Hint (2/3)").click();
  await expect(page.locator(".learning-hub p").filter({ hasText: /^Rd8#$/ })).toBeVisible();
  await move("d1", "d8");
  await expect(page.locator(".learn-turn")).toContainText("Checkmate");
  expect(await progress()).toEqual(["reti-double-check-brilliancy"]);
  const bounds = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await other.scrollIntoViewIfNeeded();
    const box = await other.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
  };
  for (const [w, h] of [
    [360, 640],
    [390, 844],
    [407, 904],
    [844, 390],
  ])
    await bounds(w, h);
  await page.setViewportSize({ width: 390, height: 844 });
  await btn("Back to Advanced tactics").click();
  await expect(reti).toContainText("✓");
  await windmill.click();
  const prefix = async () => {
    await move("g3", "g7");
    await move("g7", "g5");
  };
  await prefix();
  await move("b2", "e5");
  await move("e5", "f6");
  await expect(page.locator(".learn-turn")).toContainText("Checkmate");
  await other.click();
  await prefix();
  await expect(sq("c3")).toHaveAccessibleName("c3 Black q");
  await move("b2", "c3");
  await move("c3", "f6");
  await expect(page.locator(".learn-turn")).toContainText("Checkmate");
  await other.click();
  await prefix();
  await expect(sq("f6")).toHaveAccessibleName("f6 Black r");
  await move("b2", "f6");
  await expect(page.locator(".learn-turn")).toContainText("Checkmate");
  await expect(other).toBeEnabled();
  expect(await progress()).toEqual([
    "reti-double-check-brilliancy",
    "windmill-queen-harvest",
  ]);
  await other.click();
  await prefix();
  await expect(sq("e5")).toHaveAccessibleName("e5 Black q");
  await btn("Back to Advanced tactics").click();
  await expect(windmill).toContainText("✓");
  await page.reload();
  await openMobileTab(page, "Learn");
  await btn("Practice").click();
  await btn("Advanced tactics").click();
  await expect(reti).toContainText("✓");
  await expect(windmill).toContainText("✓");
  expect(await progress()).toEqual([
    "reti-double-check-brilliancy",
    "windmill-queen-harvest",
  ]);
});
