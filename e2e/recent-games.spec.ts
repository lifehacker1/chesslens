import {
  openSavedOnline,
  showGamesSearch,
  showListActions,
} from "./mobile-helpers";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openMobileTab } from "./mobile-helpers";
test("recent game filters control downloads, export and auto-saved analysis", async ({
  page,
}) => {
  const base = "https://api.chess.com/pub/player/recentuser/games/";
  const game = (id: number, speed: string) => ({
    url: "https://www.chess.com/game/live/" + id,
    pgn: `[White "recentuser"]\n[Black "Opponent${id}"]\n\n1. e4 e5 *`,
    white: { username: "recentuser", result: "win" },
    black: { username: "Opponent" + id, result: "resigned" },
    rules: "chess",
    end_time: 1700000000 + id,
    time_control: "180",
    time_class: speed,
  });
  await page.route(base + "archives", (r) =>
    r.fulfill({ json: { archives: [base + "2026/09", base + "2026/10"] } }),
  );
  await page.route(base + "2026/10", (r) =>
    r.fulfill({ json: { games: [game(2, "rapid")] } }),
  );
  await page.route(base + "2026/09", (r) =>
    r.fulfill({ json: { games: [game(1, "blitz")] } }),
  );
  await page.addInitScript(() =>
    localStorage.setItem("chesslens-auto-sync-v1", "false"),
  );
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await page.getByLabel("Chess.com username").fill("recentuser");
  await page.getByRole("button", { name: "Load games", exact: true }).click();
  await expect(page.locator(".cc-game-card")).toHaveCount(2);
  await expect(page.getByLabel("Select archive month")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Downloads", exact: true }),
  ).toHaveCount(0);
  await showGamesSearch(page);
  await page.getByLabel("Search games", { exact: true }).fill("Opponent1");
  const download = page.waitForEvent("download");
  await showListActions(page);
  await page
    .getByRole("button", { name: "Export filtered games PGN", exact: true })
    .click();
  const file = await download;
  const text = await readFile((await file.path())!, "utf8");
  expect(text).toContain("Opponent1");
  expect(text).not.toContain("Opponent2");
  await showListActions(page);
  await page
    .getByRole("button", { name: "Analyse filtered games", exact: true })
    .click();
  await expect(
    page.getByText("Filtered Chess.com games analysed and saved.", {
      exact: true,
    }),
  ).toBeVisible({ timeout: 60000 });
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  const analysed = page
    .locator(".cc-game-card")
    .filter({ hasText: "Opponent1" });
  await expect(
    analysed.getByRole("img", { name: "Saved", exact: true }),
  ).toBeVisible();
  await expect(analysed.locator(".review-badge")).toHaveText("Analysed");
  await openSavedOnline(page);
  await expect(page.locator(".saved-game-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Open review", exact: true }).click();
  await openMobileTab(page, "Insights");
  const summary = page.getByRole("region", {
    name: "Game summary",
    exact: true,
  });
  await expect(summary).toContainText("recentuser vs Opponent1");
  const scoring = page.getByRole("region", {
    name: "Move scoring",
    exact: true,
  });
  const dashboard = page.getByRole("region", {
    name: "Personal weakness dashboard",
    exact: true,
  });
  await expect(scoring).toContainText("Full game review");
  await expect(
    scoring.getByText("White accuracy", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Advantage timeline", exact: true }),
  ).toBeVisible();
  await expect(dashboard).toHaveCount(0);
  const before = await scoring.locator(".summary").innerText();
  expect(
    await page.evaluate(() => {
      const identity = document.querySelector('[aria-label="Game summary"]')!;
      const timeline = document.querySelector(".eval-graph-card")!;
      const moves = document.querySelector('[aria-label="Move scoring"]')!;
      const precedes = (a: Element, b: Element) =>
        !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return precedes(identity, timeline) && precedes(timeline, moves);
    }),
  ).toBe(true);
  await page.reload();
  await expect(scoring.locator(".summary")).toHaveText(before, {
    useInnerText: true,
  });
  await expect(summary).toContainText("recentuser vs Opponent1");
  await openMobileTab(page, "My Patterns");
  await expect(dashboard).toBeVisible();
  await expect(scoring).toHaveCount(0);
  await openMobileTab(page, "Games");
  await expect(page.locator(".saved-game-card.is-current")).toHaveCount(1);
  await expect(page.locator(".saved-game-card.is-current")).toBeInViewport();
});
