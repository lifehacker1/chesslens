import { expect, test } from "@playwright/test";
import { clickReviewTool, openMobileTab } from "./mobile-helpers";

test("winner badge follows the actual winner in Play, Games, Review and Learn", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill('[SetUp "1"]\n[FEN "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"]\n\n1. Qg7# *');
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await openMobileTab(page, "Review");
  const badge = page.getByRole("img", { name: "Winner", exact: true });
  await expect(badge).toHaveCount(0);

  await clickReviewTool(page, "Play from this position");
  const play = page.getByRole("region", { name: "Play chess", exact: true });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await button("Start game").click();
  await expect(badge).toHaveCount(0);
  await button("f7 White q").click();
  await button("g7 empty").click();
  await expect(play.getByRole("status")).toContainText("Checkmate");
  await expect(
    play
      .locator("strong")
      .filter({ hasText: "You" })
      .getByRole("img", { name: "Winner" }),
  ).toBeVisible();
  await expect(badge).toHaveCount(1);
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  const winningPlayer = page
    .locator(".game-result-player")
    .filter({ hasText: "You" });
  await expect(
    winningPlayer.getByRole("img", { name: "Winner" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open review", exact: true }).click();
  const identity = page.locator(".player-identity").filter({ hasText: "You" });
  await expect(identity.getByRole("img", { name: "Winner" })).toBeVisible();
  await clickReviewTool(page, "Flip board");
  await expect(identity.getByRole("img", { name: "Winner" })).toBeVisible();
  await expect(badge).toHaveCount(1);

  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await expect(badge).toHaveCount(0);
  await page.getByRole("button", { name: "Model game", exact: true }).click();
  await expect(
    page
      .locator(".game-result-player")
      .filter({ hasText: "Steinitz" })
      .getByRole("img", { name: "Winner" }),
  ).toBeVisible();
  await expect(badge).toHaveCount(1);
});
