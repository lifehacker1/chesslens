import { openSavedOnline } from "./mobile-helpers";
import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
test("one Load action refreshes results and card actions support save/export", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("chesslens-auto-sync-v1", "false"),
  );
  let loads = 0;
  const base = "https://api.chess.com/pub/player/buttonuser/games/";
  await page.route(base + "archives", (r) => {
    loads++;
    return r.fulfill({ json: { archives: [base + "2026/11"] } });
  });
  await page.route(base + "2026/11", (r) =>
    r.fulfill({
      json: {
        games: [
          {
            url: "https://www.chess.com/game/live/" + loads,
            pgn: `[White "buttonuser"]\n[Black "Opponent${loads}"]\n\n1. e4 e5 *`,
            white: { username: "buttonuser", result: "win" },
            black: { username: "Opponent" + loads, result: "resigned" },
            rules: "chess",
            time_class: "blitz",
            time_control: "180",
            end_time: 1700000000,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await page.getByLabel("Chess.com username").fill("buttonuser");
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  const card = page.locator(".cc-game-card");
  await expect(card).toContainText("Opponent1");
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  await expect(card).toContainText("Opponent2");
  const mark = card.getByRole("img", { name: "Saved", exact: true });
  await expect(mark).toHaveCount(0);
  await expect(
    page.getByRole("combobox", { name: "Chess.com views" }),
  ).toHaveCount(0);
  expect(loads).toBe(2);
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("@buttonuser", { exact: true })).toHaveCount(0);
  const actions = card.getByRole("button", { name: "Game actions" });
  if (await actions.isVisible()) {
    await expect(card.getByRole("button", { name: "Save game" })).toHaveCount(
      0,
    );
    await actions.click();
  }
  await expect(
    card.getByRole("button", { name: "Save game", exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Export PGN", exact: true }),
  ).toBeVisible();
  await expect(card.locator("details")).toHaveCount(0);
  await card.getByRole("button", { name: "Save game", exact: true }).click();
  await expect(page.getByText("Game saved.", { exact: true })).toBeVisible();
  await expect(mark).toBeVisible();
  await expect(mark).toHaveText("");
  await expect(card.locator(".review-badge")).toHaveCount(0);
  await expect(page.locator(".game-row")).toHaveCount(1);
  if (await actions.isVisible()) await actions.click();
  const pending = page.waitForEvent("download");
  await card.getByRole("button", { name: "Export PGN", exact: true }).click();
  expect((await pending).suggestedFilename()).toBe("game.pgn");
  if (await card.getByRole("dialog").isVisible())
    await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await openSavedOnline(page);
  await expect(card).toHaveCount(0);
  await expect(page.locator(".game-row")).toHaveCount(1);
  const bookmark = page.getByRole("button", {
    name: "Saved games and downloads",
  });
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await bookmark.click();
  await expect(mark).toBeVisible();
  expect(loads).toBe(2);
  await openSavedOnline(page);
  const saved = page
    .locator(".saved-game-card")
    .filter({ hasText: "Opponent2" });
  await saved.getByRole("button", { name: "Details" }).click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Export PGN" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
