import { expect, test } from "@playwright/test";
import { clickReviewTool, openMobileTab } from "./mobile-helpers";

test("live material follows captures, replay, saved game and undo", async ({
  page,
}, info) => {
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill(
      '[SetUp "1"]\n[FEN "r6k/8/8/8/8/8/8/R5K1 w - - 0 1"]\n\n1. Rxa8+ Kh7 *',
    );
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await openMobileTab(page, "Review");
  await clickReviewTool(page, "Play from this position");
  const play = page.getByRole("region", { name: "Play chess" });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await button("Start game").click();
  const captures = play.getByRole("group", { name: "White captured pieces" });
  const rook = captures.getByRole("img", { name: "1 Black rook captured" });
  const lead = captures.getByLabel("White material advantage +5");
  await expect(rook).toHaveCount(0);
  await expect(lead).toHaveCount(0);
  await button("a1 White r").click();
  await button("a8 Black r").click();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await expect(rook).toBeVisible();
  await expect(lead).toHaveText("+5");
  await play
    .locator(".play-board-panel")
    .screenshot({ path: info.outputPath("captured-material.png") });
  await button("Previous move").click();
  await button("Previous move").click();
  await expect(rook).toHaveCount(0);
  await expect(lead).toHaveCount(0);
  await button("Back to live").click();
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(rook).toBeVisible();
  await expect(lead).toHaveText("+5");
  await button("Undo turn").click();
  await expect(rook).toHaveCount(0);
  await expect(lead).toHaveCount(0);
});
