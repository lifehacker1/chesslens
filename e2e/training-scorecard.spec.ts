import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { scorecardPairs } from "../src/scorecardPositions";
import { openMobileTab } from "./mobile-helpers";

async function openScorecard(page: Page) {
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: /Training scorecard/ })
    .click();
}

test("scorecard keeps first decisions and restores them on a clean profile", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.clock.install();
  await page.goto("/");
  const reviewSummary = page
    .getByRole("group", { name: "Move navigation" })
    .locator("summary");
  const menuStyle = (el: Element) => {
    const css = getComputedStyle(el);
    return [css.borderRadius, css.backgroundColor, css.minHeight];
  };
  const expectedMenu = await reviewSummary.evaluate(menuStyle);
  await openScorecard(page);
  const start = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const board = page.getByRole("group", { name: "Scorecard board" });
  const timer = page.getByRole("timer", { name: "Time remaining" });
  const play = async (uci: string) => {
    await board.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
    await board.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
    if (uci[4]) {
      const promotion = {
        q: "Queen",
        r: "Rook",
        b: "Bishop",
        n: "Knight",
      } as const;
      await page
        .getByRole("button", {
          name: promotion[uci[4] as keyof typeof promotion],
          exact: true,
        })
        .click();
    }
  };
  await expect(board).toHaveCount(0);
  await start("Start first check");
  await expect(board).toBeVisible();
  const controls = page.getByRole("group", { name: "Board controls" });
  const menu = controls.locator("summary");
  await expect.poll(() => menu.evaluate(menuStyle)).toEqual(expectedMenu);
  await menu.click();
  await expect(
    controls.getByRole("button", { name: "Flip board" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /open in review|hint/i }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.clock.fastForward(30000);
  await page.reload();
  await openScorecard(page);
  await expect(timer).toContainText(/[0-6]\d?s remaining/);
  expect(Number((await timer.innerText()).split("s")[0])).toBeLessThanOrEqual(
    60,
  );
  await play(scorecardPairs[0].before.accepted[0]);
  await start("Start next position");
  await expect(board).toBeVisible();
  await page.clock.fastForward(91000);
  await start("Start next position");
  await play(scorecardPairs[2].before.accepted[0]);
  await expect(
    page.getByRole("heading", { name: "First check complete" }),
  ).toBeVisible();
  const actions = page.getByRole("group", { name: "Assessment actions" });
  await expect(
    actions.getByRole("button", { name: "Practise rook endings" }),
  ).toHaveClass(/\bprimary\b/);
  await expect(
    actions.getByRole("button", {
      name: "Start second check without practice",
    }),
  ).not.toHaveClass(/\bprimary\b/);
  await start("Practise rook endings");
  await expect(
    page.getByRole("button", { name: "Endgame", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await start("Open training scorecard");
  await start("Start second check without practice");
  for (const [i, pair] of scorecardPairs.entries()) {
    if (i) await start("Start next position");
    await play(pair.after.accepted[0]);
  }
  await expect(
    page.getByRole("heading", { name: "First-move results" }),
  ).toBeVisible();
  await expect(page.getByText(/Before:.*2\/3/)).toContainText("1 timeout");
  await expect(page.getByText(/After:.*3\/3/)).toContainText("0 timeouts");

  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const bytes = await readFile((await (await download).path())!);
  const data = JSON.parse(bytes.toString("utf8"));
  expect(data.scorecardAttempts).toHaveLength(6);
  expect(
    data.scorecardAttempts.filter(
      (record: { result: { kind: string } }) =>
        record.result.kind === "timeout",
    ),
  ).toHaveLength(1);

  const context = await browser.newContext({
    viewport: page.viewportSize()!,
    isMobile: info.project.name === "mobile",
  });
  try {
    const target = await context.newPage();
    await target.goto("/");
    await openMobileTab(target, "Settings");
    const restore = target.getByRole("region", { name: "Backup and restore" });
    await restore.getByLabel("Choose backup JSON").setInputFiles({
      name: "scorecard.json",
      mimeType: "application/json",
      buffer: bytes,
    });
    const safety = target.waitForEvent("download");
    await restore.getByRole("button", { name: "Download full backup" }).click();
    await safety;
    await restore
      .getByRole("button", { name: "Merge backup into this device" })
      .click();
    await expect(restore).toContainText("Restore complete");
    await openScorecard(target);
    await expect(target.getByText(/Before:.*2\/3/)).toContainText("1 timeout");
    await expect(target.getByText(/After:.*3\/3/)).toContainText("0 timeouts");
  } finally {
    await context.close();
  }
});
