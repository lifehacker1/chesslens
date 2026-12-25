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

test.describe("Chess.com local date browsing", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("historic month loads only intersecting archives, survives Review, and composes with existing filters", async ({
    page,
  }) => {
    const base = "https://api.chess.com/pub/player/dateuser/games/";
    const secs = (iso: string) => Date.parse(iso) / 1000;
    const game = (
      id: number,
      end_time: number,
      speed = "rapid",
      opponent = "Opponent" + id,
    ) => ({
      url: "https://www.chess.com/game/live/" + id,
      pgn: `[White "dateuser"]\n[Black "${opponent}"]\n\n1. e4 e5 *`,
      white: { username: "dateuser", result: "win" },
      black: { username: opponent, result: "resigned" },
      rules: "chess",
      end_time,
      time_control: "600",
      time_class: speed,
    });
    const ordinary = Array.from({ length: 125 }, (_, i) =>
      game(i + 1, secs("2026-10-15T12:00:00Z") + i),
    );
    const boundary = game(
      200,
      secs("2026-09-30T20:00:00Z"),
      "blitz",
      "Boundary",
    );
    const unknown = game(201, 0, "rapid", "Unknown");
    const out = game(
      202,
      secs("2026-10-31T20:00:00Z"),
      "rapid",
      "Next local month",
    );
    const calls: string[] = [];
    await page.route(base + "archives", (r) =>
      r.fulfill({
        json: {
          archives: [base + "2026/09", base + "2026/10", base + "2026/11"],
        },
      }),
    );
    await page.route(base + "2026/09", (r) => {
      calls.push("09");
      return r.fulfill({ json: { games: [boundary, ordinary[0]] } });
    });
    await page.route(base + "2026/10", (r) => {
      calls.push("10");
      return r.fulfill({ json: { games: [...ordinary, unknown, out] } });
    });
    await page.route(base + "2026/11", (r) => {
      calls.push("11");
      return r.fulfill({
        json: { games: [game(300, secs("2026-11-15T00:00:00Z"))] },
      });
    });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("dateuser");
    await page.getByRole("button", { name: "Load games", exact: true }).click();
    await expect(
      page.getByText(/100 recent games loaded.*latest 100 maximum/),
    ).toBeVisible();
    await expect(page.getByLabel("Select archive month")).toHaveCount(0);
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await page.getByLabel("Group dates").selectOption("month");
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "November 2026", exact: true }),
    ).toBeVisible();
    calls.length = 0;
    const scope = page.getByRole("group", { name: "Chess.com history scope" });
    await scope.getByRole("button", { name: "By month", exact: true }).click();
    const picker = page.getByLabel("Select archive month");
    await expect(picker).toBeVisible();
    await picker.selectOption("2026-10");
    expect(calls).toEqual([]);
    await page.getByRole("button", { name: "Load month", exact: true }).click();
    await expect(
      page.getByText(/127 games loaded.*October 2026/),
    ).toBeVisible();
    expect(calls).toEqual(["10", "09"]);
    await expect(
      page.getByRole("navigation", { name: "Games pagination" }),
    ).toContainText(/1–30 of 127/);
    await expect(page.locator(".saved-badge")).toHaveCount(0);
    if (test.info().project.name === "mobile") {
      const previous = page.viewportSize()!;
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [407, 904],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const pick = await picker.boundingBox();
        expect(pick!.height).toBeGreaterThanOrEqual(44);
        expect(
          (await page
            .getByRole("button", { name: "Load month", exact: true })
            .boundingBox())!.height,
        ).toBeGreaterThanOrEqual(44);
      }
      await page.setViewportSize(previous);
    }
    await showGamesSearch(page);
    await page.getByLabel("Search games").fill("Boundary");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await expect(page.locator(".cc-game-card")).toContainText("Boundary");
    await showListActions(page);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export filtered games PGN", exact: true })
      .click();
    const data = await readFile((await (await download).path())!, "utf8");
    expect(data).toContain("Boundary");
    expect(data).not.toContain("Opponent");
    // Close list-actions popover if open; Review keeps month and query on return.
    await page
      .getByRole("button", { name: "Review game", exact: true })
      .click();
    await openMobileTab(page, "Games");
    await expect(
      scope.getByRole("button", { name: "By month", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(picker).toHaveValue("2026-10");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    expect(calls).toEqual(["10", "09"]);
    if (!(await page.getByLabel("Search games").isVisible()))
      await showGamesSearch(page);
    await page.getByLabel("Search games").fill("Unknown");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: "Date unknown", exact: true }),
    ).toBeVisible();
  });
  test("a failed adjacent archive stays partial until explicit retry", async ({
    page,
  }) => {
    const base = "https://api.chess.com/pub/player/partialuser/games/";
    const game = {
      url: "https://www.chess.com/game/live/900",
      pgn: '[White "partialuser"]\n[Black "Boundary"]\n\n1. e4 e5 *',
      white: { username: "partialuser", result: "win" },
      black: { username: "Boundary", result: "resigned" },
      rules: "chess",
      end_time: Date.parse("2026-09-30T20:00:00Z") / 1000,
      time_control: "600",
      time_class: "rapid",
    };
    let fail = true;
    await page.route(base + "archives", (r) =>
      r.fulfill({ json: { archives: [base + "2026/09", base + "2026/10"] } }),
    );
    await page.route(base + "2026/10", (r) =>
      r.fulfill({ json: { games: [] } }),
    );
    await page.route(base + "2026/09", (r) =>
      fail
        ? r.fulfill({ status: 503, body: "unavailable" })
        : r.fulfill({ json: { games: [game] } }),
    );
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("partialuser");
    await page
      .getByRole("group", { name: "Chess.com history scope" })
      .getByRole("button", { name: "By month" })
      .click();
    await page.getByLabel("Select archive month").selectOption("2026-10");
    await page.getByRole("button", { name: "Load month", exact: true }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Partial archive coverage" }),
    ).toBeVisible();
    await expect(page.getByText("No games match these filters.")).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: /^Activity calendar/ }).click();
    const firstDay = page.locator('[data-date="2026-10-01"]');
    const secondDay = page.locator('[data-date="2026-10-02"]');
    await expect(firstDay).toHaveAccessibleName(
      "10/1/2026: unknown game count",
    );
    await expect(firstDay).toBeDisabled();
    fail = false;
    await page.getByRole("button", { name: "Load month", exact: true }).click();
    await expect(
      page.getByText(
        /1 game loaded.*All required listed archive months loaded/,
      ),
    ).toBeVisible();
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await expect(firstDay).toHaveAccessibleName("10/1/2026: 1 game");
    await expect(secondDay).toHaveAccessibleName("10/2/2026: 0 games");
  });
});

test.describe("Chess.com local date browsing west", () => {
  test.use({ timezoneId: "America/Los_Angeles" });
  test("UTC November finish appears on local October 31 without loading September", async ({
    page,
  }) => {
    const base = "https://api.chess.com/pub/player/westuser/games/";
    const game = {
      url: "https://www.chess.com/game/live/950",
      pgn: '[White "westuser"]\n[Black "Boundary west"]\n\n1. e4 e5 *',
      white: { username: "westuser", result: "win" },
      black: { username: "Boundary west", result: "resigned" },
      rules: "chess",
      end_time: Date.parse("2026-11-01T02:00:00Z") / 1000,
      time_control: "600",
      time_class: "rapid",
    };
    const calls: string[] = [];
    await page.route(base + "archives", (r) =>
      r.fulfill({
        json: {
          archives: [base + "2026/09", base + "2026/10", base + "2026/11"],
        },
      }),
    );
    for (const month of ["09", "10", "11"])
      await page.route(base + "2026/" + month, (r) => {
        calls.push(month);
        return r.fulfill({ json: { games: month === "11" ? [game] : [] } });
      });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("westuser");
    await page
      .getByRole("group", { name: "Chess.com history scope" })
      .getByRole("button", { name: "By month" })
      .click();
    await page.getByLabel("Select archive month").selectOption("2026-10");
    await page.getByRole("button", { name: "Load month", exact: true }).click();
    await expect(page.getByText(/1 game loaded.*October 2026/)).toBeVisible();
    expect(calls).toEqual(["10", "11"]);
    await expect(
      page.getByRole("heading", { name: "10/31/2026", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".cc-game-card")).toContainText("Boundary west");
  });
});

test.describe("Chess.com activity calendar", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("month calendar filters exact rows and export, preserves day across Review", async ({
    page,
  }, info) => {
    const base = "https://api.chess.com/pub/player/calendaruser/games/";
    const game = (
      id: number,
      opponent: string,
      date: string,
      speed = "rapid",
    ) => ({
      url: "https://www.chess.com/game/live/" + id,
      pgn: `[White "calendaruser"]\n[Black "${opponent}"]\n\n1. e4 e5 *`,
      white: { username: "calendaruser", result: "win" },
      black: { username: opponent, result: "resigned" },
      rules: "chess",
      end_time: Date.parse(date) / 1000,
      time_control: "600",
      time_class: speed,
    });
    const boundary = game(1, "Boundary", "2026-09-30T20:00:00Z");
    const calls: string[] = [];
    await page.route(base + "archives", (r) =>
      r.fulfill({ json: { archives: [base + "2026/09", base + "2026/10"] } }),
    );
    await page.route(base + "2026/09", (r) => {
      calls.push("09");
      return r.fulfill({ json: { games: [boundary] } });
    });
    await page.route(base + "2026/10", (r) => {
      calls.push("10");
      return r.fulfill({
        json: {
          games: [
            boundary,
            game(2, "SameDay", "2026-10-01T12:00:00Z", "blitz"),
            game(3, "OtherDay", "2026-10-03T12:00:00Z"),
          ],
        },
      });
    });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("calendaruser");
    const disclosure = page.getByRole("button", { name: /^Activity calendar/ });
    await expect(disclosure).toHaveCount(0);
    await page.getByRole("button", { name: "By month", exact: true }).click();
    await page.getByLabel("Select archive month").selectOption("2026-10");
    await expect(disclosure).toHaveCount(0);
    await page.getByRole("button", { name: "Load month", exact: true }).click();
    await expect(page.locator(".cc-game-card")).toHaveCount(3);
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await disclosure.click();
    const grid = page.getByRole("group", {
      name: "October 2026 activity days",
    });
    const first = grid.locator('[data-date="2026-10-01"]');
    const second = grid.locator('[data-date="2026-10-02"]');
    const third = grid.locator('[data-date="2026-10-03"]');
    await expect(first).toHaveAccessibleName("10/1/2026: 2 games");
    await expect(first).toHaveAttribute("data-intensity", "2");
    await expect(second).toHaveAccessibleName("10/2/2026: 0 games");
    await expect(second).toBeDisabled();
    await expect(third).toHaveAccessibleName("10/3/2026: 1 game");
    expect(calls).toEqual(["10", "09"]);
    if (info.project.name === "mobile") {
      const previous = page.viewportSize()!;
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [407, 904],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await first.scrollIntoViewIfNeeded();
        const rect = await first.boundingBox();
        expect(rect!.width).toBeGreaterThanOrEqual(44);
        expect(rect!.height).toBeGreaterThanOrEqual(44);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      await page.setViewportSize(previous);
    }
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".cc-game-card")).toHaveCount(2);
    await expect(third).toHaveAccessibleName("10/3/2026: 1 game");
    if (!(await page.getByLabel("Search games").isVisible()))
      await showGamesSearch(page);
    await page.getByLabel("Search games").fill("Boundary");
    await expect(first).toHaveAccessibleName("10/1/2026: 1 game");
    await expect(third).toHaveAccessibleName("10/3/2026: 0 games");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await showListActions(page);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export filtered games PGN", exact: true })
      .click();
    const data = await readFile((await (await download).path())!, "utf8");
    expect(data).toContain("Boundary");
    expect(data).not.toContain("SameDay");
    expect(data).not.toContain("OtherDay");
    await page
      .getByRole("button", { name: "Review game", exact: true })
      .click();
    await openMobileTab(page, "Games");
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    expect(calls).toEqual(["10", "09"]);
    if (!(await page.getByLabel("Search games").isVisible()))
      await showGamesSearch(page);
    await page.getByLabel("Search games").fill("");
    await expect(page.locator(".cc-game-card")).toHaveCount(2);
    await page.getByRole("button", { name: /^Clear day/ }).click();
    await expect(page.locator(".cc-game-card")).toHaveCount(3);
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await page.getByLabel("Select archive month").selectOption("2026-09");
    await expect(disclosure).toHaveCount(0);
  });
});
