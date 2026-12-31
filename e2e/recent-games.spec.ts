import { seedDownload } from "./download-fixture";
import {
  openSavedOnline,
  showGamesSearch,
  showListActions,
} from "./mobile-helpers";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openMobileTab } from "./mobile-helpers";
// Edge can inherit Windows short-date ordering even with a Playwright locale.
function october(page: Page, day: number) {
  return page.evaluate(
    (d) => new Intl.DateTimeFormat().format(new Date(2026, 9, d)),
    day,
  );
}
const mobile = () => test.info().project.name === "mobile";
async function openOctober(page: Page, beforeLoad?: () => void) {
  if (mobile()) {
    await page.getByRole("button", { name: "Activity calendar" }).click();
    await page.locator('[data-year="2026"]').click();
    await expect(page.locator("[data-month]")).toHaveCount(12);
    await expect(page.getByLabel("Select archive month")).toHaveCount(0);
    beforeLoad?.();
    await page.locator('[data-month="2026-10"]').click();
  } else {
    await page.getByRole("button", { name: "By month", exact: true }).click();
    const picker = page.getByLabel("Select archive month");
    await expect(picker).toBeVisible();
    await picker.selectOption("2026-10");
    await expect(
      page.getByRole("button", { name: /^Activity calendar/ }),
    ).toHaveCount(0);
    beforeLoad?.();
    await page.getByRole("button", { name: "Load month", exact: true }).click();
  }
}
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
  if (mobile()) {
    // A fresh portrait session starts on Recent, even from a saved review.
    await expect(
      page.getByRole("button", { name: "Saved games and downloads" }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".cc-game-card.is-current")).toHaveCount(1);
    await openSavedOnline(page);
  }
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
    const picker = page.getByLabel("Select archive month");
    await openOctober(page, () => expect(calls).toEqual([]));
    await expect(
      page.getByText(/127 games loaded.*October 2026/),
    ).toBeVisible();
    expect(calls).toEqual(["10", "09"]);
    await expect(
      page.getByRole("navigation", { name: "Games pagination" }),
    ).toContainText(/1–30 of 127/);
    await expect(page.locator(".saved-badge")).toHaveCount(0);
    if (mobile()) {
      const firstNumber = page.locator(".cc-game-card .list-number").first();
      await expect(firstNumber).toHaveText("01");
      await page
        .getByRole("button", { name: "Next page", exact: true })
        .click();
      await expect(firstNumber).toHaveText("31");
      await page
        .getByRole("button", { name: "Previous page", exact: true })
        .click();
      await expect(firstNumber).toHaveText("01");
    }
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
        if (width < height) {
          for (const name of ["Back from activity", "Activity calendar"]) {
            const target = await page
              .getByRole("button", { name, exact: true })
              .boundingBox();
            expect(target!.height).toBeGreaterThanOrEqual(44);
          }
          continue;
        }
        const pick = await picker.boundingBox();
        expect(pick!.height).toBeGreaterThanOrEqual(44);
        expect(
          (await page
            .getByRole("button", { name: "Load month", exact: true })
            .boundingBox())!.height,
        ).toBeGreaterThanOrEqual(44);
      }
      await page.setViewportSize(previous);
      // Wait for the portrait toolbar to remount after matchMedia reflow.
      // An immediate isVisible probe can still see the landscape toolbar.
      await expect(
        page.getByRole("button", { name: "Search", exact: true }),
      ).toBeVisible();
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
      page.getByRole("button", {
        name: mobile() ? "Activity calendar" : "By month",
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    if (mobile())
      await expect(
        page.getByRole("group", { name: "October 2026 activity days" }),
      ).toBeVisible();
    else await expect(picker).toHaveValue("2026-10");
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
    await openOctober(page);
    await expect(
      page.getByRole("alert").filter({ hasText: "Partial archive coverage" }),
    ).toBeVisible();
    await expect(page.getByText("No games match these filters.")).toHaveCount(
      0,
    );
    if (!mobile())
      await page.getByRole("button", { name: /^Activity calendar/ }).click();
    const firstDay = page.locator('[data-date="2026-10-01"]');
    const secondDay = page.locator('[data-date="2026-10-02"]');
    await expect(firstDay).toHaveAccessibleName(
      (await october(page, 1)) + ": unknown game count",
    );
    await expect(firstDay).toBeDisabled();
    fail = false;
    await page
      .getByRole("button", {
        name: mobile() ? "Retry month" : "Load month",
        exact: true,
      })
      .click();
    await expect(
      page.getByText(
        mobile()
          ? /1 game loaded.*October 2026.*Complete/
          : /1 game loaded.*All required listed archive months loaded/,
      ),
    ).toBeVisible();
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await expect(firstDay).toHaveAccessibleName(
      (await october(page, 1)) + ": 1 game",
    );
    await expect(secondDay).toHaveAccessibleName(
      (await october(page, 2)) + ": 0 games",
    );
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
    await openOctober(page);
    await expect(page.getByText(/1 game loaded.*October 2026/)).toBeVisible();
    expect(calls).toEqual(["10", "11"]);
    await expect(
      page.getByRole("heading", { name: await october(page, 31), exact: true }),
    ).toBeVisible();
    await expect(page.locator(".cc-game-card")).toContainText("Boundary west");
  });
});

test.describe("Chess.com activity calendar", () => {
  test("portrait year loading is explicit, deduplicates shared sources and survives Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const base = "https://api.chess.com/pub/player/yearuser/games/";
    const calls: string[] = [];
    await page.route(base + "archives", (r) =>
      r.fulfill({ json: { archives: [base + "2024/01", base + "2024/02"] } }),
    );
    await page.route(base + "2024/*", (r) => {
      const id = r.request().url().slice(-2);
      calls.push(id);
      return r.fulfill({
        json: {
          games: [
            {
              url: "https://www.chess.com/game/live/" + id,
              pgn: '[White "yearuser"]\\n[Black "B"]\\n\\n1. e4 *',
              end_time: Date.UTC(2024, Number(id) - 1, 2, 12) / 1000,
              white: { username: "yearuser" },
              black: { username: "B" },
              rules: "chess",
            },
          ],
        },
      });
    });
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("yearuser");
    await page.getByRole("button", { name: "Activity calendar" }).click();
    await page.locator('[data-year="2024"]').click();
    await expect(page.locator("[data-month]")).toHaveCount(12);
    const feb = page.locator('[data-month="2024-02"]');
    await expect(feb.locator("i")).toHaveCount(29);
    await expect(feb).toContainText("Load");
    expect(calls).toEqual([]);
    await page.getByRole("button", { name: "Load year" }).click();
    await expect(page.locator(".year-total")).toHaveText("2 games");
    await expect(feb).toContainText("1 game");
    await page.getByRole("button", { name: "Back from activity" }).click();
    await expect(page.locator('[data-year="2024"]')).toContainText("2 games");
    expect(calls.sort()).toEqual(["01", "02"]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });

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
    if (!mobile()) await expect(disclosure).toHaveCount(0);
    await openOctober(page);
    await expect(page.locator(".cc-game-card")).toHaveCount(3);
    if (!mobile()) {
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");
      await disclosure.click();
    }
    const grid = page.getByRole("group", {
      name: "October 2026 activity days",
    });
    const first = grid.locator('[data-date="2026-10-01"]');
    const second = grid.locator('[data-date="2026-10-02"]');
    const third = grid.locator('[data-date="2026-10-03"]');
    await expect(first).toHaveAccessibleName(
      (await october(page, 1)) + ": 2 games",
    );
    await expect(first).toHaveAttribute("data-intensity", "2");
    await expect(second).toHaveAccessibleName(
      (await october(page, 2)) + ": 0 games",
    );
    await expect(second).toBeDisabled();
    await expect(third).toHaveAccessibleName(
      (await october(page, 3)) + ": 1 game",
    );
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
    await expect(third).toHaveAccessibleName(
      (await october(page, 3)) + ": 1 game",
    );
    if (!(await page.getByLabel("Search games").isVisible()))
      await showGamesSearch(page);
    await page.getByLabel("Search games").fill("Boundary");
    await expect(first).toHaveAccessibleName(
      (await october(page, 1)) + ": 1 game",
    );
    await expect(third).toHaveAccessibleName(
      (await october(page, 3)) + ": 0 games",
    );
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
    await expect(disclosure).toHaveAttribute(
      mobile() ? "aria-pressed" : "aria-expanded",
      "true",
    );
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
    if (mobile()) {
      await page.goBack();
      await expect(page.locator("[data-month]")).toHaveCount(12);
      await expect(grid).toHaveCount(0);
      await page.getByRole("button", { name: "Years", exact: true }).click();
      await expect(page.locator('[data-year="2026"]')).toBeVisible();
      expect(calls).toEqual(["10", "09"]);
    } else {
      await page.getByLabel("Select archive month").selectOption("2026-09");
      await expect(disclosure).toHaveCount(0);
    }
  });
});

test("generate all history persists completed sources and resumes missing months after reload", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const base = "https://api.chess.com/pub/player/persistcalendar/games/";
  const months = ["2024/01", "2025/02", "2025/03"];
  const calls: string[] = [];
  let fail = true,
    archives = 0;
  await page.route(base + "archives", (r) => {
    archives++;
    return r.fulfill({ json: { archives: months.map((m) => base + m) } });
  });
  for (const month of months) {
    await page.route(base + month, (r) => {
      calls.push(month);
      if (month === "2025/02" && fail)
        return r.fulfill({ status: 429, body: "retry later" });
      const [year, m] = month.split("/").map(Number);
      return r.fulfill({
        json: {
          games: [
            {
              url: "https://www.chess.com/game/live/" + year + m,
              pgn: '[White "persistcalendar"]\n[Black "other"]\n\n1. e4 e5 *',
              end_time: Date.UTC(year, m - 1, 15, 12) / 1000,
              white: { username: "persistcalendar" },
              black: { username: "other" },
              rules: "chess",
              time_class: "rapid",
              time_control: "600",
            },
          ],
        },
      });
    });
  }
  await page.addInitScript(() =>
    localStorage.setItem("chesslens-auto-sync-v1", "false"),
  );
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const openCalendar = async () => {
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Chess.com", exact: true }).click();
    await page.getByLabel("Chess.com username").fill("persistcalendar");
    await page
      .getByRole("button", { name: "Activity calendar", exact: true })
      .click();
  };
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await page.getByLabel("Chess.com username").fill("persistcalendar");
  await page
    .getByRole("button", { name: "Activity calendar", exact: true })
    .click();
  await page.getByRole("button", { name: "Generate all history" }).click();
  await expect(page.getByRole("alert")).toContainText("History incomplete");
  await expect(
    page.getByRole("button", { name: "Resume all history" }),
  ).toBeVisible();
  expect(calls).toEqual(["2025/03", "2025/02"]);
  await page.evaluate(() => {
    localStorage.removeItem("chesslens-games-username");
    localStorage.removeItem("chesslens_cc_user");
  });
  await page.reload();
  await openCalendar();
  await expect(
    page.getByRole("button", { name: "Resume all history" }),
  ).toBeVisible();
  expect(archives).toBe(1);
  fail = false;
  await page.getByRole("button", { name: "Resume all history" }).click();
  await expect(
    page.getByText("History generated", { exact: true }),
  ).toBeVisible();
  expect(calls).toEqual(["2025/03", "2025/02", "2025/02", "2024/01"]);
  await expect(page.locator('[data-year="2025"]')).toContainText("2 games");
  await page.evaluate(() => localStorage.removeItem("chesslens-games-v1"));
  await context.setOffline(true);
  await page.evaluate(() => {
    localStorage.removeItem("chesslens-games-username");
    localStorage.removeItem("chesslens_cc_user");
  });
  await page.reload();
  await openCalendar();
  await expect(
    page.getByText("History generated", { exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-year="2025"]')).toContainText("2 games");
  await page.locator('[data-year="2025"]').click();
  await expect(page.locator('[data-month="2025-02"]')).toContainText("1 game");
  await expect(page.locator('[data-month="2025-03"]')).toContainText("1 game");
  await page.locator('[data-month="2025-02"]').click();
  const savedGrid = page.getByRole("group", {
    name: "February 2025 saved activity days",
  });
  await expect(savedGrid.locator('[data-date="2025-02-15"]')).toContainText(
    "1",
  );
  await expect(savedGrid.locator('[data-date="2025-02-14"]')).toContainText(
    "0",
  );
  expect(archives).toBe(1);
  expect(calls).toHaveLength(4);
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
  }
  await context.setOffline(false);
});

test.describe("Chess.com activity month rollover", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("Refresh latest discovers a new archive month, retains saved history on failure, and deduplicates the local boundary", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const user = "calendarrollover";
    const base = `https://api.chess.com/pub/player/${user}/games/`;
    const oldMonths = ["2025/11", "2025/12"];
    let published = false,
      indexFailure = false,
      monthFailure = false,
      archives = 0;
    const calls: string[] = [];
    await page.route(base + "archives", (r) => {
      archives++;
      if (indexFailure)
        return r.fulfill({ status: 503, body: "temporarily unavailable" });
      return r.fulfill({
        json: {
          archives: [...oldMonths, ...(published ? ["2026/01"] : [])].map(
            (month) => base + month,
          ),
        },
      });
    });
    const dates: Record<string, string> = {
      "2025/11": "2025-11-15T12:00:00Z",
      "2025/12": "2025-12-31T20:00:00Z",
      "2026/01": "2026-01-01T01:00:00Z",
    };
    for (const month of Object.keys(dates))
      await page.route(base + month, (r) => {
        calls.push(month);
        if (month === "2026/01" && monthFailure)
          return r.fulfill({ status: 429, body: "try later" });
        return r.fulfill({
          json: {
            games: [
              {
                url:
                  "https://www.chess.com/game/live/" + month.replace("/", ""),
                pgn: `[White "${user}"]\n[Black "other"]\n\n1. e4 e5 *`,
                end_time: Date.parse(dates[month]) / 1000,
                white: { username: user },
                black: { username: "other" },
                rules: "chess",
                time_class: "rapid",
                time_control: "600",
              },
            ],
          },
        });
      });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.clock.setFixedTime(new Date("2026-01-01T04:00:00Z"));
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const openCalendar = async () => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "Chess.com", exact: true })
        .click();
      await page.getByLabel("Chess.com username").fill(user);
      await page
        .getByRole("button", { name: "Activity calendar", exact: true })
        .click();
    };
    const clearUsername = () =>
      page.evaluate(() => {
        localStorage.removeItem("chesslens-games-username");
        localStorage.removeItem("chesslens_cc_user");
      });
    await openCalendar();
    await page.getByRole("button", { name: "Generate all history" }).click();
    await expect(
      page.getByText("History generated", { exact: true }),
    ).toBeVisible();
    expect(calls).toEqual(["2025/12", "2025/11"]);
    await expect(page.locator('[data-year="2026"]')).toContainText("1 game");
    await clearUsername();
    await page.reload();
    await openCalendar();
    await expect(
      page.getByRole("button", { name: "Refresh latest" }),
    ).toBeVisible();
    expect(archives).toBe(1);
    indexFailure = true;
    await page.getByRole("button", { name: "Refresh latest" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Could not check for new archive months",
    );
    await expect(page.locator('[data-year="2026"]')).toContainText("1 game");
    expect(calls).toEqual(["2025/12", "2025/11"]);
    indexFailure = false;
    published = true;
    await page.getByRole("button", { name: "Refresh latest" }).click();
    await expect(page.locator('[data-year="2026"]')).toContainText("2 games");
    await expect(
      page.getByRole("button", { name: "Refresh latest" }),
    ).toBeVisible();
    expect(calls).toEqual(["2025/12", "2025/11", "2026/01", "2025/12"]);
    expect(archives).toBeGreaterThanOrEqual(3);
    monthFailure = true;
    await page.getByRole("button", { name: "Refresh latest" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Latest refresh incomplete. Saved activity retained.",
    );
    await expect(page.locator('[data-year="2026"]')).toContainText("2 games");
    expect(calls.filter((m) => m === "2025/11")).toHaveLength(1);
    await context.setOffline(true);
    await clearUsername();
    await page.reload();
    await openCalendar();
    await expect(
      page.getByText("History generated", { exact: true }),
    ).toBeVisible();
    await expect(page.locator('[data-year="2026"]')).toContainText("2 games");
    await page.locator('[data-year="2026"]').click();
    await expect(page.locator('[data-month="2026-01"]')).toContainText(
      "2 games",
    );
    await page.locator('[data-month="2026-01"]').click();
    const grid = page.getByRole("group", {
      name: "January 2026 saved activity days",
    });
    await expect(grid.locator('[data-date="2026-01-01"]')).toContainText("2");
    await expect(grid.locator('[data-date="2026-01-02"]')).toContainText("0");
    await context.setOffline(false);
  });
});

test("saved archive download reuses its activity response without another network request", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const username = "savedcalendar";
  const base = `https://api.chess.com/pub/player/${username}/games/`;
  let indexRequests = 0,
    monthRequests = 0;
  await page.route(base + "archives", (r) => {
    indexRequests++;
    return r.fulfill({ json: { archives: [base + "2024/01"] } });
  });
  await page.route(base + "2024/01", (r) => {
    monthRequests++;
    return r.fulfill({
      json: {
        games: [
          {
            url: "https://www.chess.com/game/live/1234",
            pgn: '[White "savedcalendar"]\n[Black "other"]\n\n1. e4 e5 *',
            end_time: Date.UTC(2024, 0, 15, 12) / 1000,
            rules: "chess",
            white: { username },
            black: { username: "other" },
            time_class: "blitz",
            time_control: "300",
          },
        ],
      },
    });
  });
  await page.addInitScript(() =>
    localStorage.setItem("chesslens-auto-sync-v1", "false"),
  );
  await seedDownload(page, username);
  // Background download waits for active Review analysis by design. Stop the
  // unrelated automatic job so this test measures calendar reuse, not engine speed.
  await openMobileTab(page, "Review");
  await expect(page.locator(".board-analysis-status")).toContainText(
    /Analysing|Analysis complete|Analysis stopped|Analysis unavailable/,
  );
  const stop = page.getByRole("button", { name: "Stop analysis", exact: true });
  if (await stop.isVisible()) {
    await stop.click();
    await expect(stop).toHaveCount(0);
  }
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Chess.com", exact: true }).click();
  await openSavedOnline(page);
  await page
    .getByRole("button", { name: "Resume download", exact: true })
    .click();
  await expect(page.locator(".download-card")).toContainText(
    "Download: complete",
  );
  await page
    .getByRole("button", { name: "Saved games and downloads", exact: true })
    .click();
  await page.getByLabel("Chess.com username").fill(username);
  await page
    .getByRole("button", { name: "Activity calendar", exact: true })
    .click();
  await expect(
    page.getByText("History generated", { exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-year="2024"]')).toContainText("1 game");
  expect(indexRequests).toBe(1);
  expect(monthRequests).toBe(1);
});

test.describe("Chess.com undated archive coverage", () => {
  test.use({ timezoneId: "UTC" });
  test("fetched year stays complete while undated days remain unknown", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const user = "calendarundated";
    const base = `https://api.chess.com/pub/player/${user}/games/`;
    let corrected = false;
    const calls: string[] = [];
    const game = (id: number, opponent: string, epoch: number) => ({
      url: "https://www.chess.com/game/live/" + id,
      pgn: `[White "${user}"]\n[Black "${opponent}"]\n\n1. e4 e5 *`,
      white: { username: user, result: "win" },
      black: { username: opponent, result: "resigned" },
      rules: "chess",
      end_time: epoch,
      time_class: "rapid",
      time_control: "600",
    });
    await page.route(base + "archives", (r) =>
      r.fulfill({ json: { archives: [base + "2024/01", base + "2024/02"] } }),
    );
    await page.route(base + "2024/01", (r) => {
      calls.push("01");
      return r.fulfill({
        json: {
          games: [
            game(1001, "DatedOpponent", Date.UTC(2024, 0, 15, 12) / 1000),
            game(1002, "UndatedOpponent", 0),
          ],
        },
      });
    });
    await page.route(base + "2024/02", (r) => {
      calls.push("02");
      return r.fulfill({
        json: {
          games: [
            game(
              1003,
              "FebruaryOpponent",
              corrected ? Date.UTC(2024, 1, 4, 12) / 1000 : 0,
            ),
          ],
        },
      });
    });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const openCalendar = async () => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "Chess.com", exact: true })
        .click();
      await page.getByLabel("Chess.com username").fill(user);
      await page
        .getByRole("button", { name: "Activity calendar", exact: true })
        .click();
    };
    const reload = async () => {
      await page.evaluate(() => {
        localStorage.removeItem("chesslens-games-username");
        localStorage.removeItem("chesslens_cc_user");
      });
      await page.reload();
      await openCalendar();
    };
    await openCalendar();
    await page.locator('[data-year="2024"]').click();
    await page.getByRole("button", { name: "Load year" }).click();
    await expect(page.locator(".year-total")).toContainText(
      "2 / 2 months loaded · 1 dated · 2 unplaced",
    );
    await expect(page.getByRole("button", { name: "Load year" })).toHaveCount(
      0,
    );
    expect(calls).toEqual(["02", "01"]);
    const jan = page.locator('[data-month="2024-01"]');
    const feb = page.locator('[data-month="2024-02"]');
    await expect(jan).toContainText("1 dated · 1 unplaced");
    await expect(feb).toContainText("0 dated · 1 unplaced");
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
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await jan.click();
    await expect(
      page.getByText(/2 games loaded.*Complete archive fetch/),
    ).toBeVisible();
    await expect(
      page.getByText(/1 undated \(not assigned to a day\)/),
    ).toBeVisible();
    const day = page.locator('[data-date="2024-01-15"]');
    const unknown = page.locator('[data-date="2024-01-14"]');
    await expect(day).toHaveAccessibleName(/at least 1 game/);
    await expect(unknown).toHaveAccessibleName(/unknown game count/);
    await expect(unknown).toBeDisabled();
    await expect(page.locator(".cc-game-card")).toHaveCount(2);
    await showListActions(page);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export filtered games PGN", exact: true })
      .click();
    const exported = await readFile((await (await download).path())!, "utf8");
    expect(exported).toContain("DatedOpponent");
    expect(exported).toContain("UndatedOpponent");
    await day.click();
    await expect(page.locator(".cc-game-card")).toHaveCount(1);
    await expect(page.locator(".cc-game-card")).toContainText("DatedOpponent");
    expect(calls).toEqual(["02", "01", "01"]);
    await context.setOffline(true);
    await reload();
    await expect(page.locator('[data-year="2024"]')).toContainText(
      "2 / 2 months loaded · 1 dated · 2 unplaced",
    );
    await page.locator('[data-year="2024"]').click();
    await expect(page.getByRole("button", { name: "Load year" })).toHaveCount(
      0,
    );
    await feb.click();
    await expect(page.getByLabel("Saved activity summary")).toContainText(
      "1 undated (not assigned to a day)",
    );
    await expect(page.locator('[data-date="2024-02-04"]')).toHaveAccessibleName(
      /unknown game count/,
    );
    expect(calls).toEqual(["02", "01", "01"]);
    await context.setOffline(false);
    await page.getByRole("button", { name: "Back from activity" }).click();
    await page.getByRole("button", { name: "Back from activity" }).click();
    corrected = true;
    await page.getByRole("button", { name: "Refresh latest" }).click();
    await expect(page.locator('[data-year="2024"]')).toContainText(
      "2 / 2 months loaded · 2 dated · 1 unplaced",
    );
    await expect(
      page.getByRole("button", { name: "Refresh latest" }),
    ).toBeVisible();
    expect(calls).toEqual(["02", "01", "01", "02"]);
  });
});

test.describe("Chess.com calendar interruption and account isolation", () => {
  test.use({ timezoneId: "UTC" });
  test("cancelled year preserves completed sources without leaking accounts or replaying them", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const a = "cancelcalendara",
      b = "cancelcalendarb";
    const base = (user: string) =>
      `https://api.chess.com/pub/player/${user}/games/`;
    const monthsA = ["2024/01", "2024/02", "2024/03"];
    const monthsB = ["2025/06"];
    const calls: string[] = [];
    const indexCalls: string[] = [];
    let held = true;
    let release!: () => void;
    const deferred = new Promise<void>((resolve) => {
      release = resolve;
    });
    const game = (user: string, month: string, id: string) => {
      const [y, m] = month.split("/").map(Number);
      return {
        url: "https://www.chess.com/game/live/" + id,
        pgn: `[White "${user}"]\n[Black "other"]\n\n1. e4 e5 *`,
        white: { username: user, result: "win" },
        black: { username: "other", result: "resigned" },
        rules: "chess",
        time_class: "rapid",
        time_control: "600",
        end_time: Date.UTC(y, m - 1, 15, 12) / 1000,
      };
    };
    for (const [user, months] of [
      [a, monthsA],
      [b, monthsB],
    ] as const) {
      await page.route(base(user) + "archives", (r) => {
        indexCalls.push(user);
        return r.fulfill({
          json: { archives: months.map((m) => base(user) + m) },
        });
      });
      for (const month of months) {
        await page.route(base(user) + month, async (r) => {
          calls.push(user + "/" + month);
          // First A February request pauses until after account B has loaded.
          if (user === a && month === "2024/02" && held) {
            held = false;
            await deferred;
            // A cancelled route may already be closed by Chromium.
            try {
              await r.fulfill({
                json: { games: [game(user, month, "40299")] },
              });
            } catch {}
            return;
          }
          const id = (user === a ? "1" : "2") + month.replace("/", "");
          await r.fulfill({ json: { games: [game(user, month, id)] } });
        });
      }
    }
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const calendar = page.getByRole("region", {
      name: "Game activity",
      exact: true,
    });
    const open = async (user: string) => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "Chess.com", exact: true })
        .click();
      await page.getByLabel("Chess.com username").fill(user);
      await page
        .getByRole("button", { name: "Activity calendar", exact: true })
        .click();
    };
    const resetUsername = () =>
      page.evaluate(() => {
        localStorage.removeItem("chesslens-games-username");
        localStorage.removeItem("chesslens_cc_user");
      });
    try {
      await open(a);
      const yearA = page.locator('[data-year="2024"]');
      await yearA.click();
      await page.getByRole("button", { name: "Load year" }).click();
      await expect.poll(() => calls).toEqual([a + "/2024/03", a + "/2024/02"]);
      // A second network request means the first source's IndexedDB
      // transaction already completed, not merely that a label appeared.
      await expect(
        calendar.getByText("1 / 3 months loaded", { exact: true }),
      ).toBeVisible();
      await calendar
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(
        calendar.getByRole("button", { name: "Load year" }),
      ).toBeVisible();
      await expect(
        calendar.getByText("1 / 3 months loaded", { exact: true }),
      ).toBeVisible();
      await expect(calendar.getByRole("alert")).toHaveCount(0);

      await page.getByLabel("Chess.com username").fill(b);
      await page
        .getByRole("button", { name: "Load archive months", exact: true })
        .click();
      await expect(yearA).toHaveCount(0);
      const yearB = page.locator('[data-year="2025"]');
      await expect(yearB).toContainText("0 / 1 months loaded");
      await page.getByRole("button", { name: "Generate all history" }).click();
      await expect(yearB).toContainText("1 game");
      await expect(
        page.getByText("History generated", { exact: true }),
      ).toBeVisible();
      release();
      await expect(yearA).toHaveCount(0);
      await expect(yearB).toContainText("1 game");
      expect(calls).toEqual([a + "/2024/03", a + "/2024/02", b + "/2025/06"]);
      expect(indexCalls).toEqual([a, b]);

      // Reopen A offline. The partial saved year must not show B or
      // trigger a new request; A's completed March is still visible.
      await context.setOffline(true);
      await resetUsername();
      await page.reload();
      await open(a);
      await expect(yearA).toContainText("1 / 3 months loaded");
      await expect(yearB).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Resume all history" }),
      ).toBeVisible();
      await yearA.click();
      await expect(page.locator('[data-month="2024-03"]')).toContainText(
        "1 game",
      );
      await page.getByRole("button", { name: "Back from activity" }).click();
      expect(calls).toHaveLength(3);
      expect(indexCalls).toEqual([a, b]);

      await context.setOffline(false);
      await page.getByRole("button", { name: "Resume all history" }).click();
      await expect(yearA).toContainText("3 games");
      await expect(
        page.getByText("History generated", { exact: true }),
      ).toBeVisible();
      expect(calls).toEqual([
        a + "/2024/03",
        a + "/2024/02",
        b + "/2025/06",
        a + "/2024/02",
        a + "/2024/01",
      ]);
      expect(indexCalls).toEqual([a, b]);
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
      }
    } finally {
      release();
      await context.setOffline(false);
    }
  });
});

test.describe("Chess.com saved activity after timezone change", () => {
  test("offline calendar re-buckets cached finish times without refetching or double counting", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const user = "calendartimezone";
    const base = `https://api.chess.com/pub/player/${user}/games/`;
    const calls: string[] = [];
    const game = (id: number, date: string) => ({
      url: "https://www.chess.com/game/live/" + id,
      pgn: `[White "${user}"]\n[Black "other"]\n\n1. e4 e5 *`,
      white: { username: user, result: "win" },
      black: { username: "other", result: "resigned" },
      rules: "chess",
      time_class: "rapid",
      time_control: "600",
      end_time: Date.parse(date) / 1000,
    });
    const boundary = game(501, "2024-01-31T23:30:00Z");
    await page.route(base + "archives", (r) => {
      calls.push("index");
      return r.fulfill({
        json: { archives: [base + "2024/01", base + "2024/02"] },
      });
    });
    await page.route(base + "2024/01", (r) => {
      calls.push("01");
      return r.fulfill({
        json: { games: [game(502, "2024-01-15T12:00:00Z"), boundary] },
      });
    });
    await page.route(base + "2024/02", (r) => {
      calls.push("02");
      return r.fulfill({
        json: { games: [boundary, game(503, "2024-02-01T00:30:00Z")] },
      });
    });
    await page.addInitScript(() =>
      localStorage.setItem("chesslens-auto-sync-v1", "false"),
    );
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "UTC" });
    await page.goto("/");
    expect(
      await page.evaluate(() =>
        new Date("2024-02-01T00:00:00Z").getTimezoneOffset(),
      ),
    ).toBe(0);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const openCalendar = async () => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "Chess.com", exact: true })
        .click();
      await page.getByLabel("Chess.com username").fill(user);
      await page
        .getByRole("button", { name: "Activity calendar", exact: true })
        .click();
    };
    const year = page.locator('[data-year="2024"]');
    const month = (m: string) => page.locator(`[data-month="2024-${m}"]`);
    const day = (d: string) => page.locator(`[data-date="2024-${d}"]`);
    const reopen = async (timezoneId: string) => {
      await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "" });
      await cdp.send("Emulation.setTimezoneOverride", { timezoneId });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: true,
        latency: 0,
        downloadThroughput: 0,
        uploadThroughput: 0,
      });
      await page.evaluate(() => {
        localStorage.removeItem("chesslens-games-username");
        localStorage.removeItem("chesslens_cc_user");
      });
      await page.reload();
      await expect
        .poll(() => page.evaluate(() => navigator.onLine))
        .toBe(false);
      expect(
        await page.evaluate(() =>
          new Date("2024-02-01T00:00:00Z").getTimezoneOffset(),
        ),
      ).toBe(timezoneId === "Asia/Kolkata" ? -330 : 0);
      await openCalendar();
      await expect(year).toContainText("3 games");
      await year.click();
      await expect(page.getByRole("button", { name: "Load year" })).toHaveCount(
        0,
      );
    };
    const back = () =>
      page.getByRole("button", { name: "Back from activity" }).click();
    try {
      await openCalendar();
      await page.getByRole("button", { name: "Generate all history" }).click();
      await expect(
        page.getByText("History generated", { exact: true }),
      ).toBeVisible();
      await expect(year).toContainText("3 games");
      expect(calls).toEqual(["index", "02", "01"]);
      await context.setOffline(true);
      await reopen("UTC");
      await expect(month("01")).toContainText("2 games");
      await expect(month("02")).toContainText("1 game");
      await month("01").click();
      await expect(page.getByLabel("Saved activity summary")).toContainText(
        "2 dated games",
      );
      await expect(day("01-31")).toHaveAccessibleName(/: 1 game$/);
      await back();
      await reopen("Asia/Kolkata");
      await expect(month("01")).toContainText("1 game");
      await expect(month("02")).toContainText("2 games");
      await expect(month("03")).toContainText("0 games");
      await month("01").click();
      await expect(page.getByLabel("Saved activity summary")).toContainText(
        "1 dated game",
      );
      await expect(day("01-31")).toHaveAccessibleName(/: 0 games$/);
      await back();
      await month("02").click();
      await expect(page.getByLabel("Saved activity summary")).toContainText(
        "2 dated games",
      );
      await expect(day("02-01")).toHaveAccessibleName(/: 2 games$/);
      await expect(day("02-02")).toHaveAccessibleName(/: 0 games$/);
      await back();
      await reopen("UTC");
      await expect(month("01")).toContainText("2 games");
      await expect(month("02")).toContainText("1 game");
      expect(calls).toEqual(["index", "02", "01"]);
    } finally {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
      await context.setOffline(false);
      await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "" });
      await cdp.detach();
    }
  });
});

test.describe("Calendar list restoration", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("returning from Review preserves filtered day, second page and list position", async ({
    page,
  }) => {
    const user = "calendarrestore";
    const base = `https://api.chess.com/pub/player/${user}/games/`;
    const calls: string[] = [];
    const game = (
      id: number,
      opponent: string,
      day = 1,
      speed = "blitz",
      win = true,
    ) => ({
      url: "https://www.chess.com/game/live/" + id,
      pgn: `[White "${user}"]\n[Black "${opponent}"]\n[Result "${win ? "1-0" : "0-1"}"]\n\n1. e4 e5 ${win ? "1-0" : "0-1"}`,
      white: { username: user, result: win ? "win" : "resigned" },
      black: { username: opponent, result: win ? "resigned" : "win" },
      rules: "chess",
      time_class: speed,
      time_control: "180",
      end_time: Date.UTC(2026, 9, day, 12, 0, id) / 1000,
    });
    await page.route(base + "archives", (r) => {
      calls.push("index");
      return r.fulfill({ json: { archives: [base + "2026/10"] } });
    });
    await page.route(base + "2026/10", (r) => {
      calls.push("10");
      return r.fulfill({
        json: {
          games: [
            ...Array.from({ length: 38 }, (_, i) =>
              game(i + 1, `Match ${String(i + 1).padStart(2, "0")}`),
            ),
            game(39, "Unrelated"),
            game(40, "Match rapid", 1, "rapid"),
            game(41, "Match loss", 1, "blitz", false),
            game(42, "Match other day", 2),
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
    await page.getByLabel("Chess.com username").fill(user);
    await openOctober(page);
    const activity = page.getByRole("button", { name: /^Activity calendar/ });
    if (!mobile()) await activity.click();
    const day = page.locator('[data-date="2026-10-01"]');
    await expect(day).toHaveAccessibleName(/: 41 games$/);
    await day.click();
    await showGamesSearch(page);
    await page.getByLabel("Search games").fill("Match");
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const filters = page.getByRole("dialog", { name: "Filters" });
    await filters.getByLabel("Speed").selectOption("blitz");
    await filters.getByLabel("Result").selectOption("win");
    await expect(filters.getByRole("status")).toContainText(
      "38 matching games",
    );
    await filters.getByRole("button", { name: "Done" }).click();
    const pagination = page.getByRole("navigation", {
      name: "Games pagination",
    });
    const cards = page.locator(".cc-game-card");
    await expect(pagination).toContainText("1–30 of 38");
    await pagination.getByRole("button", { name: "Next page" }).click();
    await expect(pagination).toContainText("31–38 of 38");
    await expect(cards).toHaveCount(8);
    const target = cards.filter({ hasText: "Match 05" });
    await expect(target).toHaveCount(1);
    await target.evaluate((el) =>
      window.scrollBy({
        top: el.getBoundingClientRect().top - 170,
        behavior: "instant",
      }),
    );
    await expect(
      target.getByRole("button", { name: "Review game", exact: true }),
    ).toBeInViewport();
    const before = await target.evaluate((el) => ({
      scroll: scrollY,
      top: el.getBoundingClientRect().top,
    }));
    expect(before.top).toBeGreaterThan(100);
    await target
      .getByRole("button", { name: "Review game", exact: true })
      .click();
    await openMobileTab(page, "Games");
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await expect(pagination).toContainText("31–38 of 38");
    await expect(cards).toHaveCount(8);
    await expect(target).toHaveAttribute("aria-current", "true");
    await expect(page.getByLabel("Search games")).toHaveValue("Match");
    await expect(
      page.getByRole("button", { name: "blitz ×", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "win ×", exact: true }),
    ).toBeVisible();
    // Compare the actual selected row's position, not just visibility or a
    // stored scroll value; the Review return must not recenter it.
    await expect
      .poll(async () =>
        Math.abs(
          (await target.evaluate((el) => el.getBoundingClientRect().top)) -
            before.top,
        ),
      )
      .toBeLessThanOrEqual(6);
    expect(calls).toEqual(["index", "10"]);
    if (mobile()) {
      const size = page.viewportSize()!;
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
        await expect(day).toHaveAttribute("aria-pressed", "true");
        await expect(pagination).toContainText("31–38 of 38");
      }
      await page.setViewportSize(size);
      await page.getByRole("button", { name: "Back from activity" }).click();
      await expect(page.locator('[data-month="2026-10"]')).toBeFocused();
      await page.getByRole("button", { name: "Back from activity" }).click();
      await expect(page.locator('[data-year="2026"]')).toBeFocused();
    }
  });
});

test.describe("calendar pending review return", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  for (const { count, targetNumber, survivorNumber, title } of [
    {
      count: 38,
      targetNumber: "05",
      survivorNumber: "04",
      title:
        "completing a pending review returns to the surviving row and page",
    },
    {
      count: 31,
      targetNumber: "01",
      survivorNumber: "02",
      title:
        "completing the final pending row returns to the previous surviving page",
    },
  ]) {
    test(title, async ({ page }, info) => {
      const user = "calendarpending";
      const targetName = "Pending Match " + targetNumber;
      const survivorName = "Pending Match " + survivorNumber;
      const base = `https://api.chess.com/pub/player/${user}/games/`;
      const calls: string[] = [];
      const game = (id: number, opponent: string, day = 1) => ({
        url: "https://www.chess.com/game/live/" + (1000 + id),
        pgn: `[White "${user}"]\n[Black "${opponent}"]\n[Result "1-0"]\n\n1. e4 e5 1-0`,
        white: { username: user, result: "win" },
        black: { username: opponent, result: "resigned" },
        rules: "chess",
        time_class: "blitz",
        time_control: "180",
        end_time: Date.UTC(2026, 9, day, 12, 0, id) / 1000,
      });
      await page.route(base + "archives", (r) => {
        calls.push("index");
        return r.fulfill({ json: { archives: [base + "2026/10"] } });
      });
      await page.route(base + "2026/10", (r) => {
        calls.push("10");
        return r.fulfill({
          json: {
            games: [
              ...Array.from({ length: count }, (_, i) =>
                game(i + 1, `Pending Match ${String(i + 1).padStart(2, "0")}`),
              ),
              game(count + 1, "Different opponent"),
              game(count + 2, "Pending Match other day", 2),
            ],
          },
        });
      });
      await page.addInitScript(() =>
        localStorage.setItem("chesslens-auto-sync-v1", "false"),
      );
      await page.goto("/");
      await openMobileTab(page, "Settings");
      await page
        .getByLabel("Review speed", { exact: true })
        .selectOption("battery");
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "Chess.com", exact: true })
        .click();
      await page.getByLabel("Chess.com username").fill(user);
      await openOctober(page);
      const activity = page.getByRole("button", { name: /^Activity calendar/ });
      if (!mobile()) await activity.click();
      const day = page.locator('[data-date="2026-10-01"]');
      await day.click();
      await showGamesSearch(page);
      await page.getByLabel("Search games").fill("Pending Match");
      await page.getByRole("button", { name: "Filters", exact: true }).click();
      const filters = page.getByRole("dialog", { name: "Filters" });
      await filters.getByLabel("Speed").selectOption("blitz");
      await filters.getByLabel("Result").selectOption("win");
      await filters.getByLabel("Review status").selectOption("pending");
      await expect(filters.getByRole("status")).toContainText(
        count + " matching games",
      );
      await filters.getByRole("button", { name: "Done" }).click();
      const pagination = page.getByRole("navigation", {
        name: "Games pagination",
      });
      const cards = page.locator(".cc-game-card");
      await pagination.getByRole("button", { name: "Next page" }).click();
      await expect(pagination).toContainText(`31–${count} of ${count}`);
      const target = cards.filter({ hasText: targetName });
      const survivor = cards.filter({ hasText: survivorName });
      await target.evaluate((el) =>
        window.scrollBy({
          top: el.getBoundingClientRect().top - 170,
          behavior: "instant",
        }),
      );
      await expect(
        target.getByRole("button", { name: "Review game", exact: true }),
      ).toBeInViewport();
      const beforeTop = await target.evaluate(
        (el) => el.getBoundingClientRect().top,
      );
      expect(beforeTop).toBeGreaterThan(100);
      await page.screenshot({
        path: info.outputPath("pending-before.png"),
        animations: "disabled",
      });
      await target
        .getByRole("button", { name: "Review game", exact: true })
        .click();
      await expect(
        page.getByText("Analysis complete", { exact: true }),
      ).toBeVisible({ timeout: 60000 });
      // The completed record must be durable, not merely a transient UI state.
      await expect
        .poll(() =>
          page.evaluate(
            (name) =>
              new Promise<number>((resolve, reject) => {
                const request = indexedDB.open("chesslens-reviews");
                request.onerror = () => reject(request.error);
                request.onsuccess = () => {
                  const db = request.result;
                  const read = db
                    .transaction("games", "readonly")
                    .objectStore("games")
                    .getAll();
                  read.onerror = () => {
                    db.close();
                    reject(read.error);
                  };
                  read.onsuccess = () => {
                    const saved = read.result.find((entry) =>
                      entry.session?.pgn?.includes(name),
                    );
                    resolve(
                      Object.keys(saved?.session?.evaluations ?? {}).length,
                    );
                    db.close();
                  };
                };
              }),
            targetName,
          ),
        )
        .toBe(3);
      await openMobileTab(page, "Games");
      await expect(day).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("button", { name: "Pending ×", exact: true }),
      ).toBeVisible();
      const remaining = count - 1;
      await expect(day).toHaveAccessibleName(
        new RegExp(`: ${remaining} games$`),
      );
      await page.screenshot({
        path: info.outputPath("pending-return.png"),
        animations: "disabled",
      });
      if (remaining > 30) {
        await expect(pagination).toContainText(
          `31–${remaining} of ${remaining}`,
        );
        await expect(cards).toHaveCount(remaining - 30);
        await expect
          .poll(async () =>
            Math.abs(
              (await survivor.evaluate(
                (el) => el.getBoundingClientRect().top,
              )) - beforeTop,
            ),
          )
          .toBeLessThanOrEqual(6);
      } else {
        await expect(pagination).toHaveCount(0);
        await expect(cards).toHaveCount(remaining);
        // The original page no longer exists; the neighbouring row on the
        // surviving page must be visible, rather than restoring a dead anchor.
        await expect(
          survivor.getByRole("button", { name: "Review game", exact: true }),
        ).toBeInViewport();
      }
      await expect(target).toHaveCount(0);
      await expect(survivor).toBeVisible();
      await expect(page.getByLabel("Search games")).toHaveValue(
        "Pending Match",
      );
      for (const name of ["blitz ×", "win ×", "Pending ×"]) {
        await expect(
          page.getByRole("button", { name, exact: true }),
        ).toBeVisible();
      }
      if (mobile()) {
        const size = page.viewportSize()!;
        for (const [width, height] of [
          [360, 640],
          [390, 844],
          [407, 904],
          [844, 390],
        ]) {
          await page.setViewportSize({ width, height });
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          ).toBe(true);
          await expect(day).toHaveAttribute("aria-pressed", "true");
          await expect(cards).toHaveCount(
            remaining > 30 ? remaining - 30 : remaining,
          );
          await expect(target).toHaveCount(0);
          await expect(survivor).toBeVisible();
        }
        await page.setViewportSize(size);
      }
      expect(calls).toEqual(["index", "10"]);
      // Clearing the status filter exposes the completed game, without stale
      // fallback restoration or another archive fetch.
      await page
        .getByRole("button", { name: "Pending ×", exact: true })
        .click();
      await expect(pagination).toContainText(`1–30 of ${count}`);
      await pagination.getByRole("button", { name: "Next page" }).click();
      await expect(target).toContainText("Analysed");
      await expect(target).toHaveAttribute("aria-current", "true");
      expect(calls).toEqual(["index", "10"]);
    });
  }
});
