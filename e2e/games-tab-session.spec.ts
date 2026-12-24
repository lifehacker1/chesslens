import { openSavedOnline } from "./mobile-helpers";
import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("game sources stay separate and Chess.com pages reset when filtering", async ({
  page,
}) => {
  const base = "https://api.chess.com/pub/player/tabuser/games/";
  await page.route(base + "archives", (route) =>
    route.fulfill({ json: { archives: [base + "2026/11"] } }),
  );
  await page.route(base + "2026/11", (route) =>
    route.fulfill({
      json: {
        games: Array.from({ length: 35 }, (_, index) => ({
          url: "https://www.chess.com/game/live/" + (index + 1),
          pgn: `[White "tabuser"]\n[Black "Opponent ${index}"]\n\n1. e4 e5 1-0`,
          white: { username: "tabuser", result: "win" },
          black: { username: "Opponent " + index, result: "resigned" },
          end_time: 1700000000 + index,
          time_control: "180",
          time_class: "blitz",
          rules: "chess",
        })),
      },
    }),
  );
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Play chess" }).getByRole("status"),
  ).toContainText("Saved on this device");
  await openMobileTab(page, "Games");
  const tabs = page.getByRole("group", { name: "Games sections" });
  await tabs.getByRole("button", { name: "Chess.com", exact: true }).click();
  await page.getByLabel("Chess.com username").fill("tabuser");
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  const cards = page.locator(".cc-game-card");
  await expect(cards).toHaveCount(30);
  // Recent Chess.com cards reuse the saved-game action group and opaque row.
  const rowActions = cards.first().locator(".library-card-actions");
  const menu = rowActions.getByRole("button", { name: "Game actions" });
  await expect(rowActions.getByRole("button")).toHaveCount(
    (await menu.isVisible()) ? 2 : 3,
  );
  await expect(
    rowActions.getByRole("button", { name: "Review game" }),
  ).toBeVisible();
  await expect(cards.first()).toHaveCSS("backdrop-filter", "none");

  const pagination = page.getByRole("navigation", { name: "Games pagination" });
  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(cards).toHaveCount(5);
  await expect(pagination).toContainText("31–35 of 35");
  if (await menu.isVisible()) await menu.click();
  await cards
    .first()
    .getByRole("button", { name: "Save game", exact: true })
    .click();
  await expect(page.getByText("Game saved.", { exact: true })).toBeVisible();
  await expect(
    cards.first().getByRole("img", { name: "Saved", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Saved", exact: true }),
  ).toHaveCount(1);
  await expect(pagination).toHaveCount(1);
  await expect(pagination).toContainText("31–35 of 35");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByLabel("Review status").selectOption("analysed");
  await expect(filters.locator(".library-filter-fields")).toBeVisible();
  await expect(
    filters.locator(".library-filter-footer").getByRole("status"),
  ).toHaveText("0 matching games");

  await filters.getByRole("button", { name: "Done" }).click();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(cards).toHaveCount(30);
  await openSavedOnline(page);
  await expect(page.locator(".saved-game-card")).toHaveCount(1);
  await expect(page.locator("[data-game-id^='play:']")).toHaveCount(0);
  await tabs.getByRole("button", { name: "ChessLens", exact: true }).click();
  await expect(page.locator(".saved-game-card")).toHaveCount(1);
  await expect(page.locator("[data-game-id^='play:']")).toHaveCount(1);
});

test("tab visits reuse results without archive requests; reload and Load remain available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("chesslens-auto-sync-v1", "false");
    localStorage.setItem("chesslens-games-username", '"tabuser"');
    localStorage.setItem("chesslens-games-section", '"chesscom"');
  });
  const base = "https://api.chess.com/pub/player/tabuser/games/";
  let requests = 0;
  await page.route(base + "archives", (r) => {
    requests++;
    return r.fulfill({ json: { archives: [base + "2026/11"] } });
  });
  await page.route(base + "2026/11", (r) =>
    r.fulfill({
      json: {
        games: [
          {
            url: "https://www.chess.com/game/live/1",
            pgn: '[White "tabuser"]\n[Black "opponent"]\n\n1. e4 e5 *',
            white: { username: "tabuser", result: "win" },
            black: { username: "opponent", result: "resigned" },
            end_time: 1,
            time_control: "180",
            time_class: "blitz",
            rules: "chess",
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await expect(page.locator(".cc-game-card")).toHaveCount(1);
  expect(requests).toBe(1);
  // Expire persistent API data: switching tabs must still use the page snapshot.
  await page.evaluate(() => {
    const key = "chesslens-games-v1";
    const cache = JSON.parse(localStorage.getItem(key) || "{}");
    Object.values(cache).forEach((v: any) => (v.savedAt = 1));
    localStorage.setItem(key, JSON.stringify(cache));
  });
  for (const tab of ["Review", "Settings", "Insights"]) {
    await openMobileTab(page, tab);
    await openMobileTab(page, "Games");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
  }
  expect(requests).toBe(1);
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await expect(page.locator(".cc-game-card")).toHaveCount(1);
  expect(requests).toBe(1);
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Load games", exact: true }),
  ).toBeEnabled();
  expect(requests).toBe(2);
  await page.evaluate(() => {
    const key = "chesslens-games-v1";
    const cache = JSON.parse(localStorage.getItem(key) || "{}");
    Object.values(cache).forEach((v: any) => (v.savedAt = 1));
    localStorage.setItem(key, JSON.stringify(cache));
  });
  await page.reload();
  await expect(page.locator(".cc-game-card")).toHaveCount(1);
  expect(requests).toBe(3);
});

test("failed automatic load waits for manual retry instead of retrying on tab entry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("chesslens-auto-sync-v1", "false");
    localStorage.setItem("chesslens-games-username", '"faileduser"');
    localStorage.setItem("chesslens-games-section", '"chesscom"');
  });
  let requests = 0;
  await page.route("https://api.chess.com/**", (r) => {
    requests++;
    return r.fulfill({ status: 503, body: "temporarily unavailable" });
  });
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await expect(page.getByRole("alert")).toBeVisible();
  expect(requests).toBe(1);
  await openMobileTab(page, "Settings");
  await openMobileTab(page, "Games");
  await expect(page.getByRole("alert")).toBeVisible();
  expect(requests).toBe(1);
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Load games", exact: true }),
  ).toBeEnabled();
  expect(requests).toBe(2);
  await page.getByLabel("Chess.com username").fill("anotheruser");
  await openMobileTab(page, "Settings");
  await openMobileTab(page, "Games");
  await expect(page.getByLabel("Chess.com username")).toHaveValue(
    "anotheruser",
  );
  await expect(
    page.getByRole("button", { name: "Load games", exact: true }),
  ).toBeEnabled();
  expect(requests).toBe(2);
});
