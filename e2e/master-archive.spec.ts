import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

// Keep the historical edition as an actual verified fixture instead of
// rewriting date/player expectations whenever the latest corpus grows.
const historicalPilotPattern = "**/data/master-packs/pilot.json";
async function openHistoricalPilot(page: Page, edition = "pilot-v1.json") {
  await page.route(historicalPilotPattern, async (route) => {
    const url = new URL(edition, route.request().url()).href;
    const response = await route.fetch({ url });
    if (!response.ok()) throw Error("Historical expanded pointer unavailable");
    await route.fulfill({ response });
  });
}

function masterDateControl(page: Page) {
  return page.getByRole("button", { name: "Game date filter", exact: true });
}

function masterResultControl(page: Page) {
  return page.getByRole("group", { name: "Game result filter", exact: true });
}

async function selectMasterDate(page: Page, value: string) {
  const control = masterDateControl(page);
  await control.click();
  const dialog = page.getByRole("dialog", { name: "Game dates" });
  await expect(dialog).toBeVisible();
  if (value === "all" || value === "undated") {
    await dialog
      .getByRole("button", {
        name: value === "all" ? "All dates" : "Undated",
        exact: true,
      })
      .click();
  } else {
    const anotherYear = dialog.getByRole("button", {
      name: "Choose another year",
    });
    if (await anotherYear.isVisible()) await anotherYear.click();
    const year = value.slice(0, 4);
    await dialog
      .getByRole("group", { name: "Years" })
      .getByRole("button", { name: year, exact: true })
      .click();
    const name =
      value.length === 4
        ? "All of " + year
        : new Intl.DateTimeFormat("en", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(value + "-01T00:00:00Z"));
    await dialog.getByRole("button", { name, exact: true }).click();
  }
  await expect(dialog).not.toBeVisible();
  await expect(control).toHaveAttribute("data-value", value);
}

async function selectMasterResult(
  page: Page,
  value: "all" | "1-0" | "0-1" | "1/2-1/2",
) {
  const result = masterResultControl(page);
  const label = {
    all: "All results",
    "1-0": "White wins (1-0)",
    "0-1": "Black wins (0-1)",
    "1/2-1/2": "Draw",
  }[value];
  const button = result.getByRole("button", { name: label, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(result).toHaveAttribute("data-value", value);
}

test("current masters load the selected event on demand and open its score in Review", async ({
  page,
}) => {
  const eventRequests: string[] = [];
  page.on("request", (request) => {
    if (
      /\/data\/master-packs\/versions\/[0-9a-f]{64}\/events\//.test(
        request.url(),
      )
    )
      eventRequests.push(request.url());
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  const search = page.getByRole("searchbox", {
    name: "Search current players",
  });
  await search.fill("Magnus Carlsen");
  await page.getByRole("button", { name: /Magnus Carlsen/ }).click();
  await expect(
    page.getByRole("link", { name: "FIDE profile and achievements" }),
  ).toHaveAttribute("href", "https://ratings.fide.com/profile/1503014");
  expect(eventRequests).toHaveLength(0);
  await page.locator(".master-games-list .master-game-row").first().click();
  const navigation = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await navigation.locator('[data-learn-ply="2"]').click();
  expect(eventRequests).toHaveLength(1);
  await expect(
    page.getByRole("link", { name: "Lichess broadcast" }),
  ).toHaveAttribute("href", /https:\/\/lichess\.org\/broadcast\//);
  await navigation.locator(".replay-menu > summary").click();
  await navigation
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
});

test("browses a player and championship, then studies a recorded game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  const catalogue = page.getByRole("group", {
    name: "Grand Masters catalogue",
  });
  const search = page.getByRole("searchbox", {
    name: "Search Grand Masters catalogue",
  });
  await catalogue.getByRole("button", { name: "Players", exact: true }).click();
  await search.fill("jose");
  await page.getByRole("button", { name: /José Raúl Capablanca/ }).click();
  await expect(
    page.getByRole("heading", { name: "José Raúl Capablanca" }),
  ).toBeVisible();
  await expect(page.getByText(/without losing a game/)).toBeVisible();
  await page.getByRole("button", { name: "Back to catalogue" }).click();
  await expect(search).toHaveValue("jose");
  await expect(
    page.getByRole("button", { name: /José Raúl Capablanca/ }),
  ).toBeFocused();

  await catalogue
    .getByRole("button", { name: "Championships", exact: true })
    .click();
  await search.fill("1972");
  await page
    .getByRole("button", { name: /1972 World Chess Championship/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "1972 World Chess Championship" }),
  ).toBeVisible();
  await expect(page.getByText(/12½–8½/)).toBeVisible();
  await page
    .getByRole("button", { name: /Fischer vs Spassky · Game 6/ })
    .click();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
    exact: true,
  });
  await board.getByRole("button", { name: "e3 White p", exact: true }).click();
  await board.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(page.getByText(/Correct — 20. e4/)).toBeVisible();
  await page.getByRole("button", { name: "Replay full game" }).click();
  const navigation = page.getByRole("group", {
    name: "Master game replay board navigation",
  });
  await navigation.locator(".replay-menu > summary").click();
  await navigation.getByRole("button", { name: /Last position/ }).click();
  await expect(navigation.locator(".learn-move-chip[aria-current]")).toHaveText(
    "41. Qf4",
  );
  await page.getByRole("button", { name: "Back to challenge" }).click();
  await page
    .getByRole("button", { name: "Back to profile or championship" })
    .click();
  await expect(
    page.getByRole("heading", { name: "1972 World Chess Championship" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Fischer vs Spassky · Game 6/ })
    .click();
  await page.getByRole("button", { name: "Replay full game" }).click();
  const replayBoard = page.getByRole("group", {
    name: "Master game replay board",
    exact: true,
  });
  await expect(replayBoard.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await navigation.locator(".replay-menu > summary").click();
  await navigation.getByRole("button", { name: "Flip board" }).click();
  await expect(replayBoard.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await navigation.locator('[data-learn-ply="39"]').click();
  await navigation.locator(".replay-menu > summary").click();
  await navigation
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "39");
});

test("opens the full model game in Review from an opening checkpoint", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Key position: 3. Bc4", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "5");
  await expect(
    page.getByRole("button", { name: "Next move", exact: true }),
  ).toBeEnabled();
});

test("the current World Championship games use the official round dates", async ({
  page,
}) => {
  const roundDates = [
    ["j7pdr7s2", "2026-11-24"],
    ["p6HX9bPF", "2026-11-25"],
    ["RD8sbYw1", "2026-11-26"],
    ["IriXvwPw", "2026-11-28"],
    ["qF0qEop5", "2026-11-29"],
  ] as const;
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Sindarov");
  await page.getByRole("button", { name: /Javokhir Sindarov/ }).click();
  const games = page
    .locator(".master-games-list .master-game-row")
    .filter({ hasText: "FIDE World Chess Championship 2026" });
  for (const [, date] of roundDates)
    await expect(games.filter({ hasText: date })).toHaveCount(1);

  const event = page.waitForResponse(
    (response) =>
      response.ok() &&
      /\/data\/master-packs\/versions\/[0-9a-f]{64}\/events\/fide-world-chess-championship-2026\.json$/.test(
        new URL(response.url()).pathname,
      ),
  );
  await games.filter({ hasText: "2026-11-24" }).click();
  const scores: Record<string, string> = await (await event).json();
  for (const [id, date] of roundDates) {
    const pgnDate = date.replaceAll("-", ".");
    expect(scores[id]).toContain(`[Date "${pgnDate}"]`);
    expect(scores[id]).toContain(`[UTCDate "${pgnDate}"]`);
  }
  await expect(
    page.getByText(/FIDE World Chess Championship 2026 · 2026-11-24/),
  ).toBeVisible();
});

test("tournament labels distinguish matching scores and open the chosen move in Review", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  const search = page.getByRole("searchbox", {
    name: "Search current players",
  });
  await search.fill("Vaishali");
  await page.getByRole("button", { name: /Rameshbabu Vaishali/ }).click();
  const blitz = page.getByRole("button", {
    name: /^Vaishali, Rameshbabu vs Lagno, Kateryna.*2026-11-22.*0-1/,
  });
  await expect(blitz).toHaveCount(2);
  await expect(blitz.filter({ hasText: "Quarterfinals · Game 1" })).toHaveCount(
    1,
  );
  await expect(blitz.filter({ hasText: "Quarterfinals · Game 3" })).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: "Back to current players" }).click();
  await search.fill("Assaubayeva");
  await page.getByRole("button", { name: /Bibisara Assaubayeva/ }).click();
  const navigation = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  const rows = page.getByRole("button", {
    name: /^Hong, Andrew vs Assaubayeva, Bibisara.*2026-11-19.*1-0/,
  });
  await expect(rows).toHaveCount(2);
  for (const [label, sourceId, move] of [
    ["Game 3 · Blitz", "nzOiYbIo", "3… Bd7"],
    ["Game 5 · Rapid", "NtAbogDb", "3… Nc6"],
  ] as const) {
    await rows.filter({ hasText: label }).click();
    await expect(
      page.locator(".master-archive-profile > p.muted"),
    ).toContainText(label);
    await expect(
      page.getByRole("link", { name: "Lichess broadcast" }),
    ).toHaveAttribute("href", new RegExp("/" + sourceId + "$"));
    await navigation.locator('[data-learn-ply="6"]').click();
    await expect(
      navigation.locator(".learn-move-chip[aria-current]"),
    ).toContainText(move);
    if (sourceId === "nzOiYbIo") {
      await page.getByRole("button", { name: "Back to player" }).click();
    }
  }
  await navigation.locator(".replay-menu > summary").click();
  await navigation
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "6");
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(
    page.locator('.board [data-square="c6"].move-destination'),
  ).toHaveCount(1);
});

test("Anand calculation study preserves the exact position through coaching and Stockfish practice", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  const catalogue = page.getByRole("group", {
    name: "Grand Masters catalogue",
  });
  await catalogue.getByRole("button", { name: "Players", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
    .fill("Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  await page
    .getByRole("button", { name: /Aronian vs Anand · Wijk aan Zee 2013/ })
    .click();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  await expect(page.getByText(/name the white piece/)).toBeVisible();
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    await page.setViewportSize({ width: 360, height: 640 });
    const prompt = page.getByText(/name the white piece/);
    const box = await board.boundingBox();
    const promptBox = await prompt.boundingBox();
    const dockBox = await page
      .getByRole("navigation", { name: "App navigation" })
      .boundingBox();
    expect(promptBox!.y + promptBox!.height).toBeLessThanOrEqual(box!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(dockBox!.y + 1);
    await page.setViewportSize(original);
  }

  await expect(board.locator('[data-square="d7"]')).toHaveAccessibleName(
    "d7 Black n",
  );
  await board.locator('[data-square="d7"]').click();
  await board.locator('[data-square="e5"]').click();
  await expect(page.getByText(/Correct — 16… Nde5/)).toBeVisible();
  await expect(board.locator('[data-square="e5"]')).toHaveAccessibleName(
    "e5 Black n",
  );
  await page
    .getByRole("button", { name: "Next turning point", exact: true })
    .click();
  await expect(
    page.getByText(/White has taken the knight on g4/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(
    play.getByRole("heading", { name: "Position practice" }),
  ).toBeVisible();
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(play).toContainText(/Aronian vs Anand.*move 17…/);
  await play
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(
    page.getByText(/White has taken the knight on g4/),
  ).toBeVisible();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "33");
});

test("browses all tournament games by opening/result and completes an advanced brilliancy drill", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: /All games/ }).click();
  const gameSearch = page.getByRole("searchbox", {
    name: "Search tournament games",
  });
  await gameSearch.fill("Berlin");
  await selectMasterResult(page, "1-0");
  await expect(
    page.locator(".master-games-list .master-game-row").first(),
  ).toBeVisible();

  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Back to Learn" }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await page
    .getByRole("button", { name: "Advanced tactics", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Advanced tactics list" })
    .getByRole("button", { name: /Morphy’s Opera Brilliancy/ })
    .click();
  const board = page.getByRole("group", {
    name: "Brilliancy challenge board",
    exact: true,
  });
  await board.locator('[data-square="b3"]').click();
  await board.locator('[data-square="b8"]').click();
  await board.locator('[data-square="d1"]').click();
  await board.locator('[data-square="d8"]').click();
  await expect(page.getByText(/16\. Qb8\+!!/)).toBeVisible();
});

test("verified master packs reject altered score bytes, retry, and replay cached scores offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search current players" })
      .fill("Magnus Carlsen");
    await page.getByRole("button", { name: /Magnus Carlsen/ }).click();
  };
  const scores = "**/data/master-packs/versions/*/events/*.json";
  let damaged = 0;
  await page.route(scores, async (route) => {
    const response = await route.fetch();
    const bytes = await response.body();
    // Valid JSON whitespace, same size, wrong SHA-256.
    bytes[bytes.length - 1] = 32;
    damaged++;
    await route.fulfill({ response, body: bytes });
  });
  await open();
  const first = page.locator(".master-games-list .master-game-row").first();
  const title = (await first.getAttribute("aria-label"))!;
  await first.click();
  await expect(page.getByRole("alert")).toContainText(
    "Could not load this game.",
  );
  expect(damaged).toBe(1);
  await expect(
    page.getByRole("group", { name: "Tournament game board navigation" }),
  ).toHaveCount(0);
  const scoreCacheEntries = () =>
    page.evaluate(async () => {
      let count = 0;
      for (const name of await caches.keys()) {
        if (!name.startsWith("chesslens-public-master-packs-v1:")) continue;
        count += (await (await caches.open(name)).keys()).filter((r) =>
          r.url.includes("/events/"),
        ).length;
      }
      return count;
    });
  expect(await scoreCacheEntries()).toBe(0);
  await page.unroute(scores);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  const navigation = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await navigation.locator('[data-learn-ply="2"]').click();
  expect(await scoreCacheEntries()).toBe(1);
  // A corrupt update must not replace the previously verified catalogue.
  const latest = "**/data/master-packs/latest.json";
  await page.route(latest, (route) =>
    route.fulfill({ json: { schemaVersion: 99 } }),
  );
  await page.reload();
  await open();
  await expect(first).toHaveAttribute("aria-label", title);
  await page.unroute(latest);
  await context.setOffline(true);
  await page.reload();
  await open();
  await expect(first).toHaveAttribute("aria-label", title);
  await first.click();
  await navigation.locator('[data-learn-ply="2"]').click();
  await navigation.locator(".replay-menu > summary").click();
  await navigation
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await context.setOffline(false);
});

test("player downloads activate only complete verified packs, retain shared files and survive offline reload", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const findPlayer = async (name: string, button: RegExp) => {
    await page
      .getByRole("searchbox", { name: "Search current players" })
      .fill(name);
    await page.getByRole("button", { name: button }).click();
  };
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
  };
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  const status = download.getByRole("status");
  const back = page.getByRole("button", { name: "Back to current players" });
  const pinPaths = async () =>
    page.evaluate(async () => {
      const name = (await caches.keys()).find((k) =>
        k.startsWith("chesslens-public-master-packs-v1:"),
      );
      if (!name) return [];
      return (await (await caches.open(name)).keys())
        .map((r) => new URL(r.url).pathname)
        .sort();
    });
  const semifinal =
    "**/data/master-packs/versions/*/events/total-chess-world-championship-tour-pilot-2026-semifinals.json";
  const finals =
    "/events/total-chess-world-championship-tour-pilot-2026-finals.json";
  const semis =
    "/events/total-chess-world-championship-tour-pilot-2026-semifinals.json";
  await open();
  await findPlayer("Fabiano Caruana", /Fabiano Caruana/);
  // Cancel after the first verified file but before the second is delivered.
  let arrived!: () => void, resume!: () => void;
  const reached = new Promise<void>((resolve) => (arrived = resolve));
  const go = new Promise<void>((resolve) => (resume = resolve));
  await page.route(semifinal, async (route) => {
    arrived();
    await go;
    await route.continue().catch(() => {});
  });
  await download.getByRole("button", { name: "Download for offline" }).click();
  await reached;
  await download.getByRole("button", { name: "Cancel download" }).click();
  resume();
  await page.unroute(semifinal);
  await expect(status).toContainText("Download cancelled");
  expect((await pinPaths()).filter((p) => p.includes("/pins/"))).toHaveLength(
    0,
  );
  // A same-size damaged score must never create a completed pin.
  await page.route(semifinal, async (route) => {
    const response = await route.fetch();
    const bytes = await response.body();
    bytes[bytes.length - 1] = 32;
    await route.fulfill({ response, body: bytes });
  });
  await download.getByRole("button", { name: "Retry download" }).click();
  await expect(status).toContainText("Download incomplete");
  expect((await pinPaths()).filter((p) => p.includes("/pins/"))).toHaveLength(
    0,
  );
  await page.unroute(semifinal);
  // Refused quota/metadata writes must also leave a pin uncommitted.
  await page.evaluate(() => {
    const original = Cache.prototype.put;
    (window as Window & { restorePackPut?: () => void }).restorePackPut =
      () => {
        Cache.prototype.put = original;
      };
    Cache.prototype.put = function (key, response) {
      if (String(key).includes("/pins/"))
        return Promise.reject(
          new DOMException("Test quota", "QuotaExceededError"),
        );
      return original.call(this, key, response);
    };
  });
  await download.getByRole("button", { name: "Retry download" }).click();
  await expect(status).toContainText("Download incomplete");
  expect((await pinPaths()).filter((p) => p.includes("/pins/"))).toHaveLength(
    0,
  );
  await page.evaluate(() =>
    (window as Window & { restorePackPut?: () => void }).restorePackPut?.(),
  );
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) =>
      k.startsWith("chesslens-public-master-packs-v1:"),
    )!;
    const cache = await caches.open(name);
    for (const req of await cache.keys())
      if (req.url.endsWith("/latest.json")) await cache.delete(req);
  });
  await download.getByRole("button", { name: "Retry download" }).click();
  await expect(status).toContainText("Saved for offline");
  expect((await pinPaths()).filter((p) => p.includes("/pins/"))).toHaveLength(
    1,
  );
  await back.click();
  await findPlayer("Magnus Carlsen", /Magnus Carlsen/);
  await download.getByRole("button", { name: "Download for offline" }).click();
  await expect(status).toContainText("Saved for offline");
  expect((await pinPaths()).filter((p) => p.includes("/pins/"))).toHaveLength(
    2,
  );
  expect((await pinPaths()).filter((p) => p.endsWith(finals))).toHaveLength(1);
  // Simulate storage eviction, re-open, verify incomplete then repair.
  await page.evaluate(async (suffix) => {
    const name = (await caches.keys()).find((k) =>
      k.startsWith("chesslens-public-master-packs-v1:"),
    )!;
    const cache = await caches.open(name);
    for (const req of await cache.keys())
      if (req.url.endsWith(suffix)) await cache.delete(req);
  }, semis);
  await back.click();
  await findPlayer("Fabiano Caruana", /Fabiano Caruana/);
  await expect(status).toContainText("Download incomplete");
  await download.getByRole("button", { name: "Retry download" }).click();
  await expect(status).toContainText("Saved for offline");
  await download.getByRole("button", { name: "Remove download" }).click();
  await expect(status).toContainText("Download removed");
  const paths = await pinPaths();
  expect(paths.filter((p) => p.includes("/pins/"))).toHaveLength(1);
  expect(paths.filter((p) => p.endsWith(finals))).toHaveLength(1);
  expect(paths.filter((p) => p.endsWith(semis))).toHaveLength(0);
  await context.setOffline(true);
  await page.reload();
  await open();
  await findPlayer("Magnus Carlsen", /Magnus Carlsen/);
  await expect(status).toContainText("Saved for offline");
  await page.locator(".master-games-list .master-game-row").first().click();
  const navigation = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await navigation.locator('[data-learn-ply="2"]').click();
  await navigation.locator(".replay-menu > summary").click();
  await navigation
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await context.setOffline(false);
});

test("expanded catalogue is opt-in and saved players reopen their exact versions after offline reload", async ({
  page,
  context,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/data/master-packs/"))
      requested.push(new URL(request.url()).pathname);
  });
  await openHistoricalPilot(page);
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
  };
  const catalogue = page.getByRole("group", { name: "Master game catalogue" });
  const playerSearch = page.getByRole("searchbox", {
    name: "Search current players",
  });
  const profile = page.locator(".master-archive-profile");
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  const first = page.locator(".master-games-list .master-game-row").first();
  const findCarlsen = async () => {
    await playerSearch.fill("Magnus Carlsen");
    await page.getByRole("button", { name: /Magnus Carlsen/ }).click();
  };
  await open();
  await expect(
    page.getByRole("button", { name: "Players (20)", exact: true }),
  ).toBeVisible();
  expect(requested.some((p) => p.endsWith("/pilot.json"))).toBe(false);
  await findCarlsen();
  const starterGame = (await first.getAttribute("aria-label"))!;
  await download.getByRole("button", { name: "Download for offline" }).click();
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  await page.getByRole("button", { name: "Back to current players" }).click();
  requested.length = 0;
  await catalogue
    .getByRole("button", { name: "Expanded", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Players (67)", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "All games (1150)", exact: true }),
  ).toBeVisible();
  await findCarlsen();
  expect(requested.some((p) => p.endsWith("/pilot.json"))).toBe(true);
  expect(requested.filter((p) => p.includes("/events/"))).toHaveLength(0);
  await expect(download).toContainText("43 games");
  const expandedGame = (await first.getAttribute("aria-label"))!;
  await first.click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  expect(requested.filter((p) => p.includes("/events/"))).toHaveLength(1);
  await page.getByRole("button", { name: "Back to player" }).click();
  await download.getByRole("button", { name: "Download for offline" }).click();
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  await page.getByRole("button", { name: "Back to current players" }).click();
  await page.unroute(historicalPilotPattern);
  await catalogue.getByRole("button", { name: "Starter", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (20)", exact: true }),
  ).toBeVisible();
  await catalogue
    .getByRole("button", { name: "Expanded", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Players (399)", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "All games (10729)", exact: true }),
  ).toBeVisible();
  // Simulate an unavailable/evicted latest pointer. Old saved pins' own
  // validated immutable version references must remain usable independently.
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) =>
      k.startsWith("chesslens-public-master-packs-v1:"),
    )!;
    const cache = await caches.open(name);
    for (const req of await cache.keys())
      if (/\/(latest|pilot)\.json$/.test(req.url)) await cache.delete(req);
  });
  await context.setOffline(true);
  await page.reload();
  await open();
  await catalogue
    .getByRole("button", { name: "Downloads", exact: true })
    .click();
  const saved = page.locator(".master-games-list .master-game-row");
  await expect(saved).toHaveCount(2);
  await saved.filter({ hasText: "100-game catalogue" }).click();
  await expect(profile).toContainText("Saved 100-game catalogue");
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  await expect(first).toHaveAttribute("aria-label", starterGame);
  await first.click();
  await nav.locator('[data-learn-ply="2"]').click();
  await page.getByRole("button", { name: "Back to player" }).click();
  await page.getByRole("button", { name: "Back to downloads" }).click();
  await saved.filter({ hasText: "1150-game catalogue" }).click();
  await expect(profile).toContainText("Saved 1150-game catalogue");
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  await expect(first).toHaveAttribute("aria-label", expandedGame);
  await first.click();
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await context.setOffline(false);
});

test("master catalogue filters expose direct results and a bounded date picker without premature scope changes", async ({
  page,
}, testInfo) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/\/data\/master-packs\/versions\/[^/]+\/(metadata|events)\//.test(url))
      requests.push(url);
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await page
    .getByRole("button", { name: "All games (10729)", exact: true })
    .click();
  const rows = page.locator(".master-games-list .master-game-row");
  await expect(rows).toHaveCount(30);
  const first = await rows.first().getAttribute("aria-label");
  const date = masterDateControl(page);
  const results = masterResultControl(page);
  await expect(results.getByRole("button")).toHaveCount(4);
  await expect(
    results.getByRole("button", { name: "All results", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(date).toHaveAttribute("data-value", "all");

  const original = page.viewportSize()!;
  const viewports =
    testInfo.project.name === "mobile"
      ? [
          { width: 360, height: 640 },
          { width: 390, height: 844 },
          { width: 407, height: 904 },
          { width: 844, height: 390 },
        ]
      : [original];
  const assertTarget = async (target: import("@playwright/test").Locator) => {
    await target.scrollIntoViewIfNeeded();
    const bounds = await target.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    expect(
      await target.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        return hit === el || (!!hit && el.contains(hit));
      }),
    ).toBe(true);
  };
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const search = page.getByRole("searchbox", {
      name: "Search tournament games",
    });
    await assertTarget(search);
    // Keep the useful search hint legible beside the compact date trigger.
    expect(
      await search.evaluate((input) => {
        const el = input as HTMLInputElement;
        const style = getComputedStyle(el);
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const available =
          el.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight);
        return context.measureText(el.placeholder).width <= available;
      }),
    ).toBe(true);
    await assertTarget(date);
    for (const button of await results.getByRole("button").all())
      await assertTarget(button);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }

  const before = requests.length;
  await date.click();
  const dialog = page.getByRole("dialog", { name: "Game dates" });
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("group", { name: "Years" })
    .getByRole("button", { name: "2025", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "All of 2025", exact: true }),
  ).toBeFocused();
  await expect(date).toHaveAttribute("data-value", "all");
  expect(requests).toHaveLength(before);
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
    await assertTarget(
      dialog.getByRole("button", { name: "All of 2025", exact: true }),
    );
    await assertTarget(
      dialog.getByRole("button", { name: "December 2025", exact: true }),
    );
  }
  if (testInfo.project.name === "mobile") {
    await page.setViewportSize({ width: 390, height: 844 });
    const enlarged = await page.addStyleTag({
      content: "html { font-size: 200% !important; }",
    });
    await assertTarget(
      dialog.getByRole("button", { name: "December 2025", exact: true }),
    );
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await enlarged.evaluate((el) => el.remove());
    await page.screenshot({ path: testInfo.outputPath("date-picker-390.png") });
  }
  await page.setViewportSize(original);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(date).toBeFocused();
  await expect(date).toHaveAttribute("data-value", "all");
  await expect(rows.first()).toHaveAttribute("aria-label", first!);
  expect(requests).toHaveLength(before);

  await selectMasterDate(page, "2025-12");
  await expect(date).toBeFocused();
  await expect(page.locator(".master-date-heading")).toHaveText(
    "December 2025",
  );
  await date.click();
  await expect(
    dialog.getByRole("button", { name: "December 2025", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(dialog).not.toBeVisible();
  await expect(date).toBeFocused();
  await expect(date).toHaveAttribute("data-value", "2025-12");
  await expect(page.locator(".master-date-heading")).toHaveText(
    "December 2025",
  );
  await selectMasterDate(page, "all");
  await selectMasterResult(page, "1-0");
  await selectMasterResult(page, "0-1");
  await selectMasterResult(page, "1/2-1/2");
  await selectMasterResult(page, "all");
  expect(requests.filter((url) => url.includes("/events/"))).toHaveLength(0);
});

test("master dates group civil months, compose filters and preserve the exact replay", async ({
  page,
}) => {
  await openHistoricalPilot(page);
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page
    .getByRole("button", { name: "All games (100)", exact: true })
    .click();
  const date = masterDateControl(page);
  const rows = page.locator(".master-games-list .master-game-row");
  const heading = page.locator(".master-date-heading");
  const pagination = page.getByRole("group", { name: "Catalogue pagination" });
  await expect(heading).toHaveText("November 2026");
  await selectMasterDate(page, "2026");
  await expect(rows).toHaveCount(30);
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await page
    .getByRole("button", { name: "All games (1150)", exact: true })
    .click();
  await expect(date).toHaveAttribute("data-value", "all");
  await selectMasterDate(page, "2026-10");
  expect((await date.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(heading).toHaveText("October 2026");
  await expect(rows).toHaveCount(30);
  await expect(pagination).toContainText("Page 1 of 2 (57 total)");
  await pagination.getByRole("button", { name: "Next", exact: true }).click();
  await expect(rows).toHaveCount(27);
  await expect(heading).toHaveText("October 2026");
  expect(
    (
      await rows.evaluateAll((elements) =>
        elements.map((el) => el.getAttribute("data-master-game-date")),
      )
    ).every((d) => d?.startsWith("2026-10")),
  ).toBe(true);
  const result = masterResultControl(page);
  await selectMasterResult(page, "1-0");
  await expect(rows).toHaveCount(21);
  const search = page.getByRole("searchbox", {
    name: "Search tournament games",
  });
  await search.fill("Jerusalem Masters");
  await expect(rows).toHaveCount(6);
  const selected = await rows.first().getAttribute("aria-label");
  await rows.first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await page.getByRole("button", { name: "Back to games" }).click();
  await expect(date).toHaveAttribute("data-value", "2026-10");
  await expect(result).toHaveAttribute("data-value", "1-0");
  await expect(search).toHaveValue("Jerusalem Masters");
  await expect(rows.first()).toHaveAttribute("aria-label", selected!);
  await page.getByRole("button", { name: "Players (67)", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Pia Cramling");
  await page.getByRole("button", { name: /Pia Cramling/ }).click();
  await expect(heading).toHaveText(["November 2026", "October 2026"]);
  await selectMasterDate(page, "2026-10");
  await expect(rows).toHaveCount(7);
  await expect(heading).toHaveText("October 2026");
  await rows.first().click();
  await nav.locator('[data-learn-ply="2"]').click();
  await page.getByRole("button", { name: "Back to player" }).click();
  await expect(date).toHaveAttribute("data-value", "2026-10");
  await expect(rows).toHaveCount(7);
  await rows.first().click();
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
});

test("date-scoped offline packs keep full-player pins compatible and shared scores intact", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("/data/master-packs/versions/") &&
      request.url().includes("/events/")
    )
      requests.push(request.url());
  });
  await openHistoricalPilot(page);
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
  };
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  const date = masterDateControl(page);
  const rows = page.locator(".master-games-list .master-game-row");
  const status = download.getByRole("status");
  const downloadPack = async () => {
    await download
      .getByRole("button", { name: "Download for offline" })
      .click();
    await expect(status).toContainText("Saved for offline");
  };
  const snapshot = async () =>
    page.evaluate(async () => {
      const name = (await caches.keys()).find((k) =>
        k.startsWith("chesslens-public-master-packs-v1:"),
      )!;
      const cache = await caches.open(name);
      const keys = await cache.keys();
      const pins = await Promise.all(
        keys
          .filter((k) => k.url.includes("/pins/"))
          .map(async (key) => ({
            path: new URL(key.url).pathname,
            ...(await (await cache.match(key))!.json()),
          })),
      );
      return { pins, paths: keys.map((k) => new URL(k.url).pathname) };
    });
  await open();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Ding Liren");
  await page.getByRole("button", { name: /Liren Ding/ }).click();
  await expect(download).toContainText("All dates · 13 games");
  await downloadPack();
  const before = await snapshot();
  expect(before.pins).toHaveLength(1);
  expect(before.pins[0].dateScope).toBeUndefined();
  expect(before.pins[0].path).toMatch(/\/player-\d+\.json$/);
  const requestCount = requests.length;
  await selectMasterDate(page, "2026-10");
  await expect(download).toContainText("October 2026 · 8 games");
  await expect(rows).toHaveCount(8);
  expect(requests).toHaveLength(requestCount);
  const selected = await rows.first().getAttribute("aria-label");
  await downloadPack();
  const both = await snapshot();
  expect(both.pins).toHaveLength(2);
  const month = both.pins.find((pin) => pin.dateScope === "2026-10");
  expect(month.gameCount).toBe(8);
  expect(month.path).toMatch(/\/player-\d+-date-2026-10\.json$/);
  const full = both.pins.find((pin) => !pin.dateScope);
  expect(full.gameCount).toBe(13);
  const exclusive = full.shardIds.filter(
    (id: string) => !month.shardIds.includes(id),
  );
  expect(exclusive.length).toBeGreaterThan(0);
  for (const id of month.shardIds) expect(full.shardIds).toContain(id);
  await download.getByRole("button", { name: "Remove download" }).click();
  await expect(status).toContainText("Download removed");
  const fullOnly = await snapshot();
  expect(fullOnly.pins).toHaveLength(1);
  for (const id of full.shardIds)
    expect(
      fullOnly.paths.some((path) => path.endsWith("/events/" + id + ".json")),
    ).toBe(true);
  await downloadPack();
  await selectMasterDate(page, "all");
  await expect(status).toContainText("Saved for offline");
  await download.getByRole("button", { name: "Remove download" }).click();
  await expect(status).toContainText("Download removed");
  const monthOnly = await snapshot();
  expect(monthOnly.pins).toHaveLength(1);
  expect(monthOnly.pins[0].dateScope).toBe("2026-10");
  for (const id of month.shardIds)
    expect(
      monthOnly.paths.some((path) => path.endsWith("/events/" + id + ".json")),
    ).toBe(true);
  for (const id of exclusive)
    expect(
      monthOnly.paths.some((path) => path.endsWith("/events/" + id + ".json")),
    ).toBe(false);

  // Exact scoped version reopens offline even when latest pointers were evicted.
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) =>
      k.startsWith("chesslens-public-master-packs-v1:"),
    )!;
    const cache = await caches.open(name);
    for (const req of await cache.keys())
      if (/\/(latest|pilot)\.json$/.test(req.url)) await cache.delete(req);
  });
  await context.setOffline(true);
  await page.reload();
  await open();
  await page.getByRole("button", { name: "Downloads", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("October 2026 · 8 games");
  await rows.first().click();
  await expect(download).toContainText("October 2026 · 8 games");
  await expect(status).toContainText("Saved for offline");
  await expect(date).toHaveCount(0);
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toHaveAttribute("aria-label", selected!);
  expect(
    (
      await rows.evaluateAll((elements) =>
        elements.map((el) => el.getAttribute("data-master-game-date")),
      )
    ).every((d) => d?.startsWith("2026-10")),
  ).toBe(true);
  await rows.first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await context.setOffline(false);
});

test("updated expanded catalogue includes the larger verified roster and fresh dates without eager score downloads", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("/data/master-packs/versions/") &&
      request.url().includes("/events/")
    )
      requests.push(request.url());
  });
  await page.route(historicalPilotPattern, async (route) => {
    const response = await route.fetch({
      url: new URL("pilot-v2.json", route.request().url()).href,
    });
    if (!response.ok()) throw Error("Prior expanded edition unavailable");
    await route.fulfill({ response });
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Players (20)", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (174)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "All games (3350)", exact: true })
    .click();

  await selectMasterDate(page, "2026-08");
  await expect(page.locator(".master-date-heading")).toHaveText("August 2026");
  await expect(page.locator(".master-games-list .master-game-row")).toHaveCount(
    30,
  );
  expect(requests).toHaveLength(0);
  await page
    .getByRole("button", { name: "Players (174)", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  await expect(
    page.getByRole("region", { name: "Player offline download" }),
  ).toContainText("All dates · 10 games");
  await expect(page.locator(".master-games-list .master-game-row")).toHaveCount(
    10,
  );
  expect(requests).toHaveLength(0);
  await page.locator(".master-games-list .master-game-row").first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
});

test("partitioned 10000-game catalogue lazily browses, searches and reopens scoped offline download", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/data/master-packs/versions/"))
      requests.push(new URL(request.url()).pathname);
  });
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
  };
  await openHistoricalPilot(page, "pilot-v3.json");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await open();
  await expect(
    page.getByRole("button", { name: "Players (20)", exact: true }),
  ).toBeVisible();
  requests.length = 0;
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (399)", exact: true }),
  ).toBeVisible();
  expect(requests.map((p) => p.split("/").at(-1))).toEqual([
    "manifest.json",
    "directory.json",
  ]);
  await page
    .getByRole("button", { name: "All games (10000)", exact: true })
    .click();
  const rows = page.locator(".master-games-list .master-game-row");
  const date = masterDateControl(page);
  await selectMasterDate(page, "2026-03");
  await expect(page.locator(".master-date-heading")).toHaveText("March 2026");
  await expect(rows).toHaveCount(11);
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(0);
  await page
    .getByRole("searchbox", { name: "Search tournament games" })
    .fill("no-such-example");
  await expect(
    page.getByText("Search the selected dates to check matching games."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Search selected dates" }).click();
  await expect(
    page.getByText("No tournament games match your search."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Players (399)", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  await expect(download).toContainText("All dates · 10 games");
  await selectMasterDate(page, "2026-09");
  await expect(rows).toHaveCount(1);
  await expect(download).toContainText("September 2026 · 1 games");
  const label = (await rows.first().getAttribute("aria-label"))!;
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(0);
  await download.getByRole("button", { name: "Download for offline" }).click();
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(1);
  await page.getByRole("button", { name: "Back to current players" }).click();
  await page.unroute(historicalPilotPattern);
  await page.getByRole("button", { name: "Starter", exact: true }).click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "All games (10729)", exact: true }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) =>
      k.startsWith("chesslens-public-master-packs-v1:"),
    )!;
    const cache = await caches.open(name);
    for (const req of await cache.keys())
      if (/\/(latest|pilot)\.json$/.test(req.url)) await cache.delete(req);
  });
  await context.setOffline(true);
  await page.reload();
  await open();
  await page.getByRole("button", { name: "Downloads", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await rows.first().click();
  await expect(page.getByText(/Saved 10000-game catalogue/)).toBeVisible();
  await expect(rows.first()).toHaveAttribute("aria-label", label);
  await expect(download.getByRole("status")).toContainText("Saved for offline");
  await expect(date).toHaveCount(0);
  await rows.first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await context.setOffline(false);
});

for (const historical of [
  {
    edition: "v4",
    version: "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    games: 10142,
    anand: 87,
  },
  {
    edition: "v5",
    version: "6c3e4a36b1eda7ebababeb1afb3c23a921e3992bfdae1830ecf1c9386b477514",
    games: 10268,
    anand: 90,
  },
]) {
  test(`${historical.edition} scoped offline score survives v6 pointer upgrade and exact Review handoff`, async ({
    page,
    context,
  }) => {
    const oldVersion = historical.version;
    const open = async () => {
      await openMobileTab(page, "Learn");
      await page
        .getByRole("button", { name: "Grand Masters", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Current players", exact: true })
        .click();
    };
    await openHistoricalPilot(page, `pilot-${historical.edition}.json`);
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await open();
    await page.getByRole("button", { name: "Expanded", exact: true }).click();
    await expect(
      page.getByRole("button", {
        name: `All games (${historical.games})`,
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Search current players" })
      .fill("Viswanathan Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
    const date = masterDateControl(page);
    const rows = page.locator(".master-games-list .master-game-row");
    const download = page.getByRole("region", {
      name: "Player offline download",
    });
    await expect(download).toContainText(
      `All dates · ${historical.anand} games`,
    );
    await selectMasterDate(page, "2026-09");
    await expect(rows).toHaveCount(1);
    await expect(download).toContainText("September 2026 · 1 games");
    const label = (await rows.first().getAttribute("aria-label"))!;
    const scoreResponse = page.waitForResponse(
      (r) => r.ok() && r.url().includes("/versions/" + oldVersion + "/events/"),
    );
    await download
      .getByRole("button", { name: "Download for offline" })
      .click();
    await expect(download.getByRole("status")).toContainText(
      "Saved for offline",
    );
    const score = (await (await scoreResponse).json())["CJFdcfwh"];
    expect(typeof score).toBe("string");
    expect(createHash("sha256").update(score).digest("hex")).toBe(
      "d9e4e48ec8009a6cb348372b2d6bfa7470607263ee24ea06032aff886b942ebd",
    );
    await page.getByRole("button", { name: "Back to current players" }).click();
    await page.unroute(historicalPilotPattern);
    await page.getByRole("button", { name: "Starter", exact: true }).click();
    await page.getByRole("button", { name: "Expanded", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "All games (10729)", exact: true }),
    ).toBeVisible();
    await page.evaluate(async () => {
      const name = (await caches.keys()).find((k) =>
        k.startsWith("chesslens-public-master-packs-v1:"),
      )!;
      const cache = await caches.open(name);
      for (const req of await cache.keys())
        if (/\/(latest|pilot)\.json$/.test(req.url)) await cache.delete(req);
    });
    await context.setOffline(true);
    await page.reload();
    await open();
    await page.getByRole("button", { name: "Downloads", exact: true }).click();
    await expect(rows).toHaveCount(1);
    await rows.first().click();
    await expect(
      page.getByText(`Saved ${historical.games}-game catalogue`, {
        exact: false,
      }),
    ).toBeVisible();
    await expect(rows.first()).toHaveAttribute("aria-label", label);
    await expect(download.getByRole("status")).toContainText(
      "Saved for offline",
    );
    await expect(date).toHaveCount(0);
    await rows.first().click();
    const nav = page.getByRole("group", {
      name: "Tournament game board navigation",
    });
    await nav.locator('[data-learn-ply="2"]').click();
    await nav.locator(".replay-menu > summary").click();
    await nav
      .getByRole("button", { name: "Open in Game Review", exact: true })
      .click();
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
    await context.setOffline(false);
  });
}

test("partition metadata failure is recoverable instead of showing an empty player", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (399)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  const pattern = "**/data/master-packs/versions/*/players/5000017.json";
  await page.route(pattern, (route) => route.abort());
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    /Could not load (player dates|these games)/,
  );
  await expect(page.getByText("No games match this date.")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to current players" }).click();
  await page.unroute(pattern);
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  await expect(page.locator(".master-games-list .master-game-row")).toHaveCount(
    30,
  );
  await expect(
    page.getByRole("region", { name: "Player offline download" }),
  ).toContainText("90 games");
});

test("selected achievements stay compact, source-linked and separate from game insights", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  const search = page.getByRole("searchbox", {
    name: "Search current players",
  });
  await search.fill("Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  const section = page.getByRole("region", {
    name: "Selected achievements",
    exact: true,
  });
  const open = section.getByRole("button", {
    name: "Selected achievements",
    exact: true,
  });
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await expect(section.getByRole("link")).toHaveCount(0);
  await selectMasterDate(page, "2025-12");
  await expect(
    page.getByRole("region", { name: "Player offline download" }),
  ).toContainText("December 2025");
  const original = page.viewportSize()!;
  if (test.info().project.name === "mobile") {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: test.info().outputPath("achievements-collapsed-390.png"),
    });
  }
  await open.click();
  const close = section.getByRole("button", {
    name: "Hide selected achievements",
    exact: true,
  });
  await expect(close).toHaveAttribute("aria-expanded", "true");
  await expect(section.getByText(/not a complete career record/)).toBeVisible();
  await expect(
    section.getByText("2000 · FIDE World Championship (knockout)"),
  ).toBeVisible();
  await expect(
    section.getByText("FIDE title during the split-title era."),
  ).toBeVisible();
  await expect(section.getByText(/not yet assessed/)).toBeVisible();
  await expect(section.getByRole("link")).toHaveCount(7);
  await expect(
    section.getByRole("link", {
      name: "FIDE source: 2000 FIDE World Championship (knockout)",
    }),
  ).toHaveAttribute(
    "href",
    "https://museum.fide.com/champions/viswanathan-anand",
  );
  await expect(masterDateControl(page)).toHaveAttribute(
    "data-value",
    "2025-12",
  );
  expect(
    requested.filter(
      (url) =>
        url.includes("/profile-insights") ||
        /https:\/\/[^/]*fide\.com\//.test(url) ||
        url.includes("/events/"),
    ),
  ).toHaveLength(0);
  if (test.info().project.name === "mobile") {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await close.scrollIntoViewIfNeeded();
      expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const link = section.getByRole("link").first();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(masterDateControl(page)).toHaveAttribute(
        "data-value",
        "2025-12",
      );
      if (width === 390)
        await page.screenshot({
          path: test.info().outputPath("achievements-open-390.png"),
        });
    }
    await page.setViewportSize(original);
  }
  await close.click();
  await expect(section.getByRole("link")).toHaveCount(0);
  await expect(masterDateControl(page)).toHaveAttribute(
    "data-value",
    "2025-12",
  );
  await page
    .getByRole("button", { name: "Back to current players", exact: true })
    .click();
  await search.fill("Gukesh");
  await page.getByRole("button", { name: /Gukesh/ }).click();
  await expect(
    section.getByRole("button", { name: "Selected achievements", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await section
    .getByRole("button", { name: "Selected achievements", exact: true })
    .click();
  await expect(section.getByRole("link")).toHaveCount(3);
  await expect(
    section.getByText("2024 · World Chess Championship"),
  ).toBeVisible();
  await expect(section.getByText(/split-title era/)).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to current players", exact: true })
    .click();
  await search.fill("Sindarov");
  await page.getByRole("button", { name: /Sindarov/ }).click();
  await expect(section).toHaveCount(0);
});

test("collected-game profile insights are opt-in, scoped, recoverable and cached per player", async ({
  page,
  context,
}) => {
  const insightRequests: string[] = [],
    scoreRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url()).pathname;
    if (url.includes("/profile-insights")) insightRequests.push(url);
    if (
      url.includes("/data/master-packs/versions/") &&
      url.includes("/events/")
    )
      scoreRequests.push(url);
  });
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Current players", exact: true })
      .click();
  };
  await openHistoricalPilot(page, "pilot-v3.json");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await open();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (399)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  const toggle = page.getByRole("button", {
    name: "Collected-game insights",
    exact: true,
  });
  await expect(toggle).toBeVisible();
  expect(insightRequests).toHaveLength(0);
  await page.route(
    "**/profile-insights/versions/**/profiles/5000017.json",
    (r) => r.abort(),
  );
  await toggle.click();
  await expect(
    page.getByText("Insights unavailable. Game browsing is unaffected."),
  ).toBeVisible();
  await expect(page.locator(".master-games-list .master-game-row")).toHaveCount(
    10,
  );
  await page.unroute("**/profile-insights/versions/**/profiles/5000017.json");
  await page.getByRole("button", { name: "Retry insights" }).click();
  await expect(
    page.getByText("Collected games only", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("10 games · 1 event · 2026-08-31 to 2026-09-05"),
  ).toBeVisible();
  await expect(
    page.getByText("Time control recorded for 0 of 10 games."),
  ).toBeVisible();
  await expect(page.getByText("0 wins · 3 draws · 2 losses")).toBeVisible();
  expect(
    insightRequests
      .filter((p) => p.includes("/profiles/"))
      .every((p) => p.endsWith("/5000017.json")),
  ).toBe(true);
  expect(scoreRequests).toHaveLength(0);
  await selectMasterDate(page, "2026-09");
  await expect(page.locator(".master-games-list .master-game-row")).toHaveCount(
    1,
  );
  await expect(
    page.getByText("10 games · 1 event · 2026-08-31 to 2026-09-05"),
  ).toBeVisible();
  const control = page.getByRole("button", {
    name: "Hide collected-game insights",
  });
  expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(control).toBeVisible();
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(
        page.getByText("Collected games only", { exact: true }),
      ).toBeVisible();
    }
    await page.setViewportSize(original);
  }
  await control.click();
  await expect(
    page.getByText("Collected games only", { exact: true }),
  ).toHaveCount(0);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Back to current players" }).click();
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  await toggle.click();
  await expect(
    page.getByText("Time control recorded for 0 of 10 games."),
  ).toBeVisible();
  await context.setOffline(false);
});

test("latest 10729-game edition exposes expanded Anand collection and exact profile without loading scores", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/data/master-packs/")) requests.push(path);
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "All games (10729)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  await expect(download).toContainText("All dates · 90 games");
  expect(requests.filter((p) => p.includes("/profile-insights"))).toHaveLength(
    0,
  );
  await page
    .getByRole("button", { name: "Collected-game insights", exact: true })
    .click();
  await expect(page.getByText(/90 games · 13 events/)).toBeVisible();
  await expect(
    page.getByText("Time control recorded for 63 of 90 games."),
  ).toBeVisible();
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    const control = page.getByRole("button", {
      name: "Hide collected-game insights",
    });
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(control).toBeVisible();
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.getByText(/90 games · 13 events/)).toBeVisible();
    }
    await page.setViewportSize(original);
  }

  await selectMasterDate(page, "2025-12");
  await expect(page.locator(".master-date-heading")).toHaveText(
    "December 2025",
  );
  await expect(page.getByText(/90 games · 13 events/)).toBeVisible();
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(0);
  const first = page.locator(".master-games-list .master-game-row").first();
  await first.click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(1);
});

test("v6 Gukesh reserve adds the exact October 2023 game and independently scoped profile", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/data/master-packs/")) requests.push(path);
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "All games (10729)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Gukesh");
  await page.getByRole("button", { name: /Gukesh/ }).click();
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  await expect(download).toContainText("All dates · 75 games");
  expect(requests.filter((p) => p.includes("/profile-insights"))).toHaveLength(
    0,
  );
  await page
    .getByRole("button", { name: "Collected-game insights", exact: true })
    .click();
  await expect(page.getByText(/75 games · 12 events/)).toBeVisible();
  await expect(
    page.getByText("Time control recorded for 52 of 75 games."),
  ).toBeVisible();

  await selectMasterDate(page, "2023-10");
  await expect(page.locator(".master-date-heading")).toHaveText("October 2023");
  const rows = page.locator(".master-games-list .master-game-row");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(/Narayanan/);
  await expect(download).toContainText("October 2023 · 1 games");
  expect(requests.filter((p) => p.includes("/events/"))).toHaveLength(0);
  const scoreResponse = page.waitForResponse(
    (r) =>
      r.ok() &&
      r
        .url()
        .includes(
          "/versions/ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0/events/",
        ),
  );
  await rows.first().click();
  const score = (await (await scoreResponse).json())["ASKCfobk"];
  expect(typeof score).toBe("string");
  expect(createHash("sha256").update(score).digest("hex")).toBe(
    "b20a4eed404a6ff91bb80218d432b3e0e8a6be015e45bead0c5bc2934c153f01",
  );
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
});

test("new Anand check-evasion coaching uses shared controls and exact recorded Review positions", async ({
  page,
}) => {
  const open = async (title: RegExp) => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    const catalogue = page.getByRole("group", {
      name: "Grand Masters catalogue",
    });
    await catalogue
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
    await page.getByRole("button", { name: title }).click();
  };
  await page.goto("/");
  await open(/Anand vs Nie · World Team Blitz 2026/);
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  await expect(page.getByText(/forks your king and rook/)).toBeVisible();
  await expect(board.locator('[data-square="f3"]')).toHaveAccessibleName(
    "f3 White q",
  );
  await board.locator('[data-square="f3"]').click();
  await board.locator('[data-square="c3"]').click();
  await expect(page.getByText(/Not the master continuation/)).toBeVisible();
  await expect(board.locator('[data-square="f3"]')).toHaveAccessibleName(
    "f3 White q",
  );
  await expect(board.locator('[data-square="c3"]')).toHaveAccessibleName(
    "c3 Black n",
  );
  await board.locator('[data-square="d2"]').click();
  await board.locator('[data-square="c3"]').click();
  await expect(page.getByText(/Correct — 22\. Bxc3/)).toBeVisible();
  await expect(board.locator('[data-square="c3"]')).toHaveAccessibleName(
    "c3 White b",
  );
  await expect(
    page.getByRole("link", { name: "CC BY-SA 4.0" }),
  ).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
  await expect(
    page.getByRole("link", { name: "Lichess game record" }),
  ).toHaveAttribute("href", /X48w7T7e$/);
  const control = page.getByRole("button", {
    name: "Replay full game",
    exact: true,
  });
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      const prompt = page.getByText(/forks your king and rook/);
      const promptBox = await prompt.boundingBox();
      const boardBox = await board.boundingBox();
      expect(promptBox!.y + promptBox!.height).toBeLessThanOrEqual(boardBox!.y);
      if (height >= 640) {
        const dock = page.getByRole("navigation", { name: "App navigation" });
        await expect(dock).toBeVisible();
        expect(boardBox!.y + boardBox!.height).toBeLessThanOrEqual(
          (await dock.boundingBox())!.y + 1,
        );
      }
      await expect(board.locator('[data-square="c3"]')).toHaveAccessibleName(
        "c3 White b",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize(original);
  }
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "42");
  // Fresh session keeps the second exercise independently accessible.
  await page.goto("/");
  await open(/Erigaisi vs Anand · Tata Steel India Blitz 2026/);
  await expect(page.getByText(/Black is already worse/)).toBeVisible();
  await board.locator('[data-square="f8"]').click();
  await board.locator('[data-square="d6"]').click();
  await expect(page.getByText(/Correct — 16… Bxd6/)).toBeVisible();
  await expect(
    page.getByText(/White still had a clear advantage/),
  ).toBeVisible();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "31");
});

test("Carlsen rook coaching accepts strong alternatives and preserves the historical continuation", async ({
  page,
}) => {
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Grand Masters catalogue" })
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Carlsen");
    await page.getByRole("button", { name: /Magnus Carlsen/ }).click();
    await page
      .getByRole("button", { name: /Artemiev vs Carlsen · Rook ending/ })
      .click();
  };
  await page.goto("/");
  await open();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  const control = page.getByRole("group", {
    name: "Board controls",
    exact: true,
  });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await square(from).click();
    await square(to).click();
  };
  await expect(page.getByText(/Your king can march toward f2/)).toBeVisible();
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      const prompt = await page
        .getByText(/Your king can march toward f2/)
        .boundingBox();
      const b = await board.boundingBox();
      expect(prompt!.y + prompt!.height).toBeLessThanOrEqual(b!.y);
      expect(b!.width).toBeCloseTo(b!.height, 0);
      expect(b!.width).toBeGreaterThanOrEqual(220);
      if (height >= 640) {
        const dock = page.getByRole("navigation", { name: "App navigation" });
        await expect(dock).toBeVisible();
        const c = await control.boundingBox();
        expect(c!.y + c!.height).toBeLessThanOrEqual(
          (await dock.boundingBox())!.y + 1,
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize(original);
  }
  await move("b2", "f2");
  await expect(page.getByText(/Not the master continuation/)).toBeVisible();
  await expect(square("f5")).toHaveAccessibleName("f5 Black k");
  await move("e5", "e4");
  await expect(
    page.getByText(/Good alternative: e4. The master played 49… Ke4/),
  ).toBeVisible();
  // A sound alternative is acknowledged, but the board shows the recorded king move.
  await expect(square("e4")).toHaveAccessibleName("e4 Black k");
  await expect(square("e5")).toHaveAccessibleName("e5 Black p");
  await expect(
    page.getByRole("link", { name: "Lichess game record" }),
  ).toHaveAttribute("href", /xEBTZPuQ$/);
  await expect(page.getByRole("link", { name: "CC BY-SA 4.0" })).toBeVisible();
  await control.locator("summary").click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "97");
  await finishCoachReviewBefore(page, () => page.goto("/"));
  await open();
  await page
    .getByRole("button", { name: "Next turning point", exact: true })
    .click();
  await expect(page.getByText(/Where did Carlsen put his king/)).toBeVisible();
  await move("d3", "e2");
  await expect(page.getByText(/Correct — 51… Ke2/)).toBeVisible();
  await expect(square("e2")).toHaveAccessibleName("e2 Black k");
  await control.locator("summary").click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "101");
  await finishCoachReviewBefore(page, () => openMobileTab(page, "Settings"));
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const data = JSON.parse(
    (await readFile((await (await download).path())!)).toString("utf8"),
  );
  expect(
    data.coachCompletions.map((e: { pointId: string; outcome: string }) => [
      e.pointId,
      e.outcome,
    ]),
  ).toEqual([
    ["master-v1:artemiev-carlsen-rook-2026:97", "solved"],
    ["master-v1:artemiev-carlsen-rook-2026:101", "solved"],
  ]);
});

test("Tal coach distinguishes historical sacrifices from strongest defence and labels the excerpt", async ({
  page,
}) => {
  const open = async (title: RegExp) => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Grand Masters catalogue" })
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Tal");
    await page.getByRole("button", { name: /Mikhail Tal/ }).click();
    await page.getByRole("button", { name: title }).click();
  };
  await page.goto("/");
  await open(/Botvinnik vs Tal · Game 6/);
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await square(from).click();
    await square(to).click();
  };
  await expect(
    page.getByText(/not necessarily the best engine move/),
  ).toBeVisible();
  if (test.info().project.name === "mobile") {
    const previous = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      const rect = await board.boundingBox();
      expect(rect!.width).toBeCloseTo(rect!.height, 0);
      expect(rect!.width).toBeGreaterThanOrEqual(220);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize(previous);
  }
  await move("h5", "f4");
  await expect(page.getByText(/Recorded move — 21… Nf4/)).toContainText(
    "23.a3",
  );
  await expect(square("f4")).toHaveAccessibleName("f4 Black n");
  await page
    .getByRole("button", { name: "Next turning point", exact: true })
    .click();
  await move("f4", "f3");
  await expect(page.getByText(/Recorded move — 24… f3/)).toContainText(
    "25.Bxf3",
  );
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator(".replay-menu > summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "47");
  await open(/Mikhail Tal · Candidates excerpt/);
  await expect(
    page.getByRole("button", { name: "Replay game excerpt", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Replay full game", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Replay game excerpt", exact: true })
    .click();
  await expect(
    page.getByRole("group", { name: "Master game replay board", exact: true }),
  ).toBeVisible();
});

// Backup deliberately disables export during an active automatic Review job.
// The coaching regression verifies recorded positions and backed-up coaching
// outcomes, not the engine's speed. Stop any running Review before leaving.
async function finishCoachReviewBefore(
  page: Page,
  next: () => Promise<unknown>,
) {
  await expect(page.locator(".board-analysis-status")).toContainText(
    /Analysing|Analysis complete|Analysis stopped|Analysis unavailable/,
  );
  const stop = page.getByRole("button", { name: "Stop analysis", exact: true });
  if (await stop.isVisible()) {
    await stop.click();
    await expect(stop).toHaveCount(0);
  }
  await next();
}

test("Anand passed-pawn coaching distinguishes the best advance from the recorded knight move", async ({
  page,
}) => {
  const open = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Grand Masters catalogue" })
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
    await page
      .getByRole("button", { name: /Anand vs Petrov · Passed pawn/ })
      .click();
  };
  await page.goto("/");
  await open();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  await expect(page.getByText(/trade queens so your d-pawn/)).toBeVisible();
  await board.locator('[data-square="e3"]').click();
  await board.locator('[data-square="e5"]').click();
  await expect(page.getByText(/Correct — 39\. Qxe5/)).toBeVisible();
  await page.getByRole("button", { name: "Next turning point" }).click();
  await expect(
    page.getByText(/passed pawn can advance with tempo/),
  ).toBeVisible();
  await board.locator('[data-square="d5"]').click();
  await board.locator('[data-square="d6"]').click();
  await expect(
    page.getByText(/Good alternative: d6. The master played 40\. Ng4/),
  ).toBeVisible();
  await expect(board.locator('[data-square="g4"]')).toHaveAccessibleName(
    "g4 White n",
  );
  await expect(board.locator('[data-square="d5"]')).toHaveAccessibleName(
    "d5 White p",
  );
  await expect(
    page.getByRole("link", { name: "Lichess game record" }),
  ).toHaveAttribute("href", /lkZJ8nmn$/);
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      const box = await board.boundingBox();
      const prompt = await page
        .getByText(/passed pawn can advance with tempo/)
        .boundingBox();
      expect(prompt!.y + prompt!.height).toBeLessThanOrEqual(box!.y);
      if (height >= 640) {
        const dock = page.getByRole("navigation", { name: "App navigation" });
        await expect(dock).toBeVisible();
        expect(box!.y + box!.height).toBeLessThanOrEqual(
          (await dock.boundingBox())!.y + 1,
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(board.locator('[data-square="g4"]')).toHaveAccessibleName(
        "g4 White n",
      );
    }
    await page.setViewportSize(original);
  }
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "78");
  await page.goto("/");
  await open();
  await page.getByRole("button", { name: "Next turning point" }).click();
  await board.locator('[data-square="h2"]').click();
  await board.locator('[data-square="g4"]').click();
  await expect(page.getByText(/Recorded move — 40\. Ng4/)).toBeVisible();
  await expect(page.getByText(/engine preferred 40\.d6/)).toBeVisible();
});

test("Expanded player navigation reuses verified metadata without caching scores or losing the current page", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const reads: string[] = [];
    Object.defineProperty(window, "__masterCacheReads", { value: reads });
    const match = Cache.prototype.match;
    Cache.prototype.match = function (request, options) {
      const url = typeof request === "string" ? request : request.url;
      if (/\/data\/master-packs\/versions\//.test(url)) reads.push(url);
      return match.call(this, request, options);
    };
  });
  const reads = () =>
    page.evaluate(() =>
      (
        window as unknown as { __masterCacheReads: string[] }
      ).__masterCacheReads.slice(),
    );
  const metadata = (paths: string[]) =>
    paths.filter((path) =>
      /\/(players\/|metadata\/|scores-index\.json)/.test(path),
    );
  const scores = (paths: string[]) =>
    paths.filter((path) => /\/(events|members)\//.test(path));
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Players (20)", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Players (399)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  const player = page.getByRole("button", { name: /Viswanathan Anand/ });
  const rows = page.locator(".master-games-list .master-game-row");
  const download = page.getByRole("region", {
    name: "Player offline download",
  });
  const pagination = page.getByRole("group", { name: "Catalogue pagination" });
  await player.click();
  await expect(rows).toHaveCount(30);
  await expect(download).toContainText("All dates");
  const firstLabels = await rows.evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label")),
  );
  const initial = await reads();
  expect(
    metadata(initial).filter((p) => p.endsWith("/players/5000017.json")),
  ).toHaveLength(1);
  expect(scores(initial)).toHaveLength(0);
  await pagination.getByRole("button", { name: "Next", exact: true }).click();
  await expect(pagination).toContainText("Page 2");
  await expect(rows).toHaveCount(30);
  await expect(rows.first()).not.toHaveAttribute("aria-label", firstLabels[0]!);
  const secondLabels = await rows.evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label")),
  );
  await pagination
    .getByRole("button", { name: "Previous", exact: true })
    .click();
  await expect
    .poll(() =>
      rows.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
    )
    .toEqual(firstLabels);
  const before = (await reads()).length;
  if (info.project.name === "mobile") {
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 407, height: 904 },
      { width: 740, height: 360 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(rows).toHaveCount(30);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(viewport.width + 1);
    }
  }
  for (let i = 0; i < 10; i++) {
    await pagination.getByRole("button", { name: "Next", exact: true }).click();
    await expect
      .poll(() =>
        rows.evaluateAll((els) =>
          els.map((el) => el.getAttribute("aria-label")),
        ),
      )
      .toEqual(secondLabels);
    await pagination
      .getByRole("button", { name: "Previous", exact: true })
      .click();
    await expect
      .poll(() =>
        rows.evaluateAll((els) =>
          els.map((el) => el.getAttribute("aria-label")),
        ),
      )
      .toEqual(firstLabels);
  }
  await page.getByRole("button", { name: "Back to current players" }).click();
  await player.click();
  await expect
    .poll(() =>
      rows.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
    )
    .toEqual(firstLabels);
  await expect(download).toContainText("All dates");
  expect(metadata((await reads()).slice(before))).toHaveLength(0);
  expect(scores(await reads())).toHaveLength(0);
  await rows.first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  expect(scores(await reads()).length).toBeGreaterThan(0);
});

test("hot Expanded metadata survives actual Learn remounts while rechecking the edition and exact Review handoff", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const reads: string[] = [];
    Object.defineProperty(window, "__hotMasterReads", { value: reads });
    const match = Cache.prototype.match;
    Cache.prototype.match = function (request, options) {
      const url = typeof request === "string" ? request : request.url;
      if (/\/data\/master-packs\//.test(url)) reads.push(url);
      return match.call(this, request, options);
    };
  });
  const reads = () =>
    page.evaluate(() =>
      (
        window as unknown as { __hotMasterReads: string[] }
      ).__hotMasterReads.slice(),
    );
  const metadata = (paths: string[]) =>
    paths.filter((p) => /\/(players\/|metadata\/|scores-index\.json)/.test(p));
  const scores = (paths: string[]) =>
    paths.filter((p) => /\/(events|members)\//.test(p));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const rows = page.locator(".master-games-list .master-game-row");
  const pin = page.getByRole("region", { name: "Player offline download" });
  const current = button("Current players");
  const labels = () =>
    rows.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  async function browse() {
    await current.click();
    await expect(button("Players (20)")).toBeVisible();
    await button("Expanded").click();
    await expect(button("Players (399)")).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Search current players" })
      .fill("Viswanathan Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
    await expect(rows).toHaveCount(30);
    await expect(pin).toContainText("All dates");
  }

  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await button("Next move").click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
  await openMobileTab(page, "Learn");
  await button("Grand Masters").click();
  await browse();
  const expected = await labels();
  const initial = await reads();
  expect(metadata(initial).length).toBeGreaterThan(0);
  expect(scores(initial)).toHaveLength(0);

  const originalViewport = page.viewportSize()!;
  const viewports = [
    { width: 360, height: 640 },
    { width: 407, height: 904 },
    { width: 740, height: 360 },
    { width: 390, height: 844 },
  ];
  for (let i = 0; i < 4; i++) {
    if (info.project.name === "mobile")
      await page.setViewportSize(viewports[i]);
    // Leave the actual LearningHub subtree, not merely the player profile.
    // The existing Review position and navigation remain untouched.
    await openMobileTab(page, "Review");
    await expect(rows).toHaveCount(0);
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
    const n = (await reads()).length;
    await openMobileTab(page, "Learn");
    await button("Grand Masters").click();
    await browse();
    await expect.poll(labels).toEqual(expected);
    const reopened = (await reads()).slice(n);
    expect(
      reopened.some((p) => /\/versions\/[^/]+\/manifest\.json$/.test(p)),
    ).toBe(true);
    expect(
      reopened.some((p) => /\/versions\/[^/]+\/directory\.json$/.test(p)),
    ).toBe(true);
    expect(metadata(reopened)).toHaveLength(0);
    expect(scores(reopened)).toHaveLength(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  }
  await page.setViewportSize(originalViewport);
  await rows.first().click();
  const nav = page.getByRole("group", {
    name: "Tournament game board navigation",
  });
  await nav.locator('[data-learn-ply="2"]').click();
  await nav.locator(".replay-menu > summary").click();
  await nav
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  expect(scores(await reads()).length).toBeGreaterThan(0);
});

test("Anand connected coaching resumes distinct recorded decisions and retries failed progress", async ({
  page,
}) => {
  const openProfile = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Grand Masters catalogue" })
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  };
  const profile = page.getByRole("region", { name: "Anand coaching path" });
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  const next = page.getByRole("button", { name: "Next coaching decision" });
  const move = async (from: string, to: string) => {
    await board.locator(`[data-square="${from}"]`).click();
    await board.locator(`[data-square="${to}"]`).click();
  };
  await page.goto("/");
  // Keep the seven historic decisions' end-to-end regression independent of
  // the newly added opening module, which has its own interactive test below.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("chesslens-learning", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("data");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("data", "readwrite");
          tx.objectStore("data").put(
            [16, 18, 20, 24].map((ply, i) => ({
              id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
              pointId: `master-v1:anand-gao-najdorf-2026:${ply}`,
              outcome: "solved",
              completedAt: Date.now(),
            })),
            "coach-completions-v1",
          );
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
  );
  await page.reload();
  await openProfile();
  await expect(profile).toContainText(
    "4/11 without hints · 0 assisted · 0 revealed",
  );
  if (test.info().project.name === "mobile") {
    const original = page.viewportSize()!;
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      const button = profile.getByRole("button", { name: "Continue coaching" });
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await button.click({ trial: true });
    }
    await page.setViewportSize(original);
  }
  await profile.getByRole("button", { name: "Continue coaching" }).click();
  await expect(page.getByText(/forks your king and rook/)).toBeVisible();
  await move("d2", "c3");
  await expect(page.getByText(/Correct — 22\. Bxc3/)).toBeVisible();
  await next.click();
  await expect(page.getByText(/Black is already worse/)).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (args[1] === "coach-completions-v1")
        throw new DOMException("Test quota failure", "QuotaExceededError");
      return put.apply(this, args);
    };
    window.addEventListener(
      "restore-coach-put",
      () => {
        IDBObjectStore.prototype.put = put;
      },
      { once: true },
    );
  });
  await page.getByRole("button", { name: "Reveal master move" }).click();
  await expect(page.getByText(/Coach progress was not saved/)).toBeVisible();
  await expect(next).toBeDisabled();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("restore-coach-put")),
  );
  await page.getByRole("button", { name: "Retry saving progress" }).click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.getByText(/name the white piece/)).toBeVisible();
  await page.getByRole("button", { name: "Master hint" }).click();
  await move("d7", "e5");
  await expect(page.getByText(/Correct — 16… Nde5/)).toBeVisible();
  await next.click();
  await expect(
    page.getByText(/White has taken the knight on g4/),
  ).toBeVisible();
  // Exact recorded position still opens in Review; completed outcomes survive reload.
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "33");
  await page.reload();
  await openProfile();
  await expect(profile).toContainText(
    "5/11 without hints · 1 assisted · 1 revealed",
  );
  await profile.getByRole("button", { name: "Continue coaching" }).click();
  await expect(
    page.getByText(/White has taken the knight on g4/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(
    play.getByRole("heading", { name: "Position practice" }),
  ).toBeVisible();
  await expect(play).toContainText(/Aronian vs Anand.*move 17…/);
  await play
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(
    page.getByText(/White has taken the knight on g4/),
  ).toBeVisible();
  await move("c5", "d4");
  await next.click();
  await expect(page.getByText(/Where did Anand put the bishop/)).toBeVisible();
  await move("d4", "e3");
  await next.click();
  await expect(page.getByText(/trade queens so your d-pawn/)).toBeVisible();
  await move("e3", "e5");
  await next.click();
  await expect(
    page.getByText(/passed pawn can advance with tempo/),
  ).toBeVisible();
  await move("d5", "d6");
  await expect(page.getByText(/Good alternative: d6/)).toBeVisible();
  await next.click();
  await expect(page.getByText(/Black is already worse/)).toBeVisible();
  await move("f8", "d6");
  await next.click();
  await expect(page.getByText(/name the white piece/)).toBeVisible();
  await move("d7", "e5");
  await next.click();
  await expect(profile).toContainText(
    "11/11 without hints · 0 assisted · 0 revealed",
  );
  await expect(profile).toContainText("Practice progress is not a rating");
  await profile
    .getByRole("button", { name: "Check-evasion assessment" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Check evasion: before and after" }),
  ).toBeVisible();
});

test("Anand Najdorf opening connects four recorded decisions and accepts screened alternatives", async ({
  page,
}) => {
  const openProfile = async () => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Grand Masters", exact: true })
      .click();
    const catalogue = page.getByRole("group", {
      name: "Grand Masters catalogue",
    });
    await catalogue
      .getByRole("button", { name: "Players", exact: true })
      .click();
    await page
      .getByRole("searchbox", { name: "Search Grand Masters catalogue" })
      .fill("Anand");
    await page.getByRole("button", { name: /Viswanathan Anand/ }).click();
  };
  const profile = page.getByRole("region", { name: "Anand coaching path" });
  const board = page.getByRole("group", {
    name: "Master game challenge board",
  });
  const square = (s: string) => board.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    await square(from).click();
    await square(to).click();
  };
  const next = page.getByRole("button", { name: "Next coaching decision" });
  await page.goto("/");
  await openProfile();
  await expect(profile).toContainText("0/11 without hints");
  await expect(profile).toContainText("Najdorf opening plans");
  await profile.getByRole("button", { name: "Continue coaching" }).click();
  await expect(page.getByText(/Prepare queenside castling/)).toBeVisible();
  await move("d1", "d3");
  await expect(
    page.getByText(/Good alternative: Qd3.*master played 9\. Qd2/),
  ).toBeVisible();
  await expect(square("d2")).toHaveAccessibleName("d2 White q");
  await next.click();
  await expect(page.getByText(/secures his king/)).toBeVisible();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "18");
  await page.reload();
  await openProfile();
  await expect(profile).toContainText("1/11 without hints");
  await profile.getByRole("button", { name: "Continue coaching" }).click();
  await expect(page.getByText(/secures his king/)).toBeVisible();
  await move("e1", "c1");
  await expect(page.getByText(/Recorded move — 10\. O-O-O/)).toBeVisible();
  await expect(square("c1")).toHaveAccessibleName("c1 White k");
  await expect(square("d1")).toHaveAccessibleName("d1 White r");
  await next.click();
  await move("g2", "g4");
  await expect(page.getByText(/Recorded move — 11\. g4/)).toContainText(
    "...b5",
  );
  await next.click();
  await move("g4", "g5");
  await expect(page.getByText(/Recorded move — 13\. g5/)).toContainText(
    "...Nh5",
  );
  await next.click();
  await expect(page.getByText(/forks your king and rook/)).toBeVisible();
  await page.reload();
  await openProfile();
  await expect(profile).toContainText(
    "4/11 without hints · 0 assisted · 0 revealed",
  );
});

test("Expanded master ordinals keep a stable result-wide column across pages and filters", async ({
  page,
}, info) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  const players = page.getByRole("button", {
    name: "Players (399)",
    exact: true,
  });
  await expect(players).toBeVisible();
  const rows = page.locator(".master-games-list .master-game-row");
  const numbers = rows.locator(".list-number");
  const pagination = page.getByRole("group", { name: "Catalogue pagination" });
  const assertNumbers = async (
    first: number,
    count: number,
    digits: number,
  ) => {
    await expect(numbers).toHaveCount(count);
    await expect(numbers).toHaveText(
      Array.from({ length: count }, (_, i) =>
        String(first + i).padStart(2, "0"),
      ),
    );
    expect(
      await numbers.evaluateAll((els) =>
        els.map((el) => (el as HTMLElement).style.minWidth),
      ),
    ).toEqual(Array(count).fill(digits + "ch"));
    expect(
      await numbers.evaluateAll((els) =>
        els.every((el) => el.getAttribute("aria-hidden") === "true"),
      ),
    ).toBe(true);
  };
  await assertNumbers(1, 30, 3);
  await pagination.getByRole("button", { name: "Next", exact: true }).click();
  await assertNumbers(31, 30, 3);
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await assertNumbers(1, 1, 2);
  await rows.first().click();
  await assertNumbers(1, 30, 2);
  await pagination.getByRole("button", { name: "Next", exact: true }).click();
  await assertNumbers(31, 30, 2);
  await page.getByRole("button", { name: "Back to current players" }).click();
  await assertNumbers(1, 1, 2);
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("");
  await page
    .getByRole("button", { name: "All games (10729)", exact: true })
    .click();
  await assertNumbers(1, 30, 5);
  const firstLabel = await rows.first().getAttribute("aria-label");
  if (info.project.name === "mobile") {
    for (const width of [360, 390, 407]) {
      await page.setViewportSize({
        width,
        height: width === 360 ? 640 : width === 390 ? 844 : 904,
      });
      const fit = async () => {
        expect(
          await rows.evaluateAll((elements) => {
            const widths = new Set<number>();
            let valid = true;
            for (const element of elements) {
              const row = element.getBoundingClientRect();
              const number = element
                .querySelector(".list-number")!
                .getBoundingClientRect();
              const copy = element
                .querySelector(".master-game-row-text")!
                .getBoundingClientRect();
              const arrow = element.lastElementChild!.getBoundingClientRect();
              widths.add(number.width);
              valid &&=
                row.width > 0 &&
                row.height >= 44 &&
                row.left >= 0 &&
                row.right <= innerWidth + 1 &&
                number.width > 0 &&
                number.right <= copy.left + 1 &&
                copy.right <= arrow.left + 1 &&
                arrow.right <= row.right;
            }
            return { columnUniform: widths.size === 1, valid };
          }),
        ).toEqual({ columnUniform: true, valid: true });
      };
      await fit();
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      await fit();
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "";
      });
    }
  }
  await pagination.getByRole("button", { name: "Next", exact: true }).click();
  await expect(rows.first()).not.toHaveAttribute("aria-label", firstLabel!);
  await assertNumbers(31, 30, 5);
  const selected = await rows.first().getAttribute("aria-label");
  await rows.first().click();
  await expect(
    page.getByRole("group", { name: "Tournament game board", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to games" }).click();
  await assertNumbers(31, 30, 5);
  await expect(rows.first()).toHaveAttribute("aria-label", selected!);
  await selectMasterDate(page, "2026-11");
  await expect(pagination).toContainText("Page 1");
  const filterCount = Number(
    (await pagination.innerText()).match(/\((\d+) total\)/)?.[1],
  );
  expect(filterCount).toBeGreaterThan(30);
  expect(filterCount).toBeLessThan(10729);
  await assertNumbers(1, 30, Math.max(2, String(filterCount).length));
});

test("Master catalogue jumps directly across five-digit ordinals without loading intervening scores", async ({
  page,
}, info) => {
  const reads: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (
      /\/data\/master-packs\/versions\/[^/]+\/(metadata|events|members)\//.test(
        path,
      )
    )
      reads.push(path);
  });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Current players", exact: true })
    .click();
  await page.getByRole("button", { name: "Expanded", exact: true }).click();
  await page
    .getByRole("button", { name: "All games (10729)", exact: true })
    .click();
  const rows = page.locator(".master-games-list .master-game-row");
  const numbers = rows.locator(".list-number");
  const pagination = page.getByRole("group", { name: "Catalogue pagination" });
  const jump = pagination.getByRole("button", { name: /^Jump to page/ });
  const input = pagination.getByRole("spinbutton", { name: "Page number" });
  const go = pagination.getByRole("button", { name: "Go", exact: true });
  const checkOrdinals = async (start: number, count: number) => {
    await expect(numbers).toHaveText(
      Array.from({ length: count }, (_, i) =>
        String(start + i).padStart(2, "0"),
      ),
    );
  };
  const enterPage = async (n: number) => {
    await jump.click();
    await expect(input).toBeFocused();
    await input.fill(String(n));
    await go.click();
  };
  await checkOrdinals(1, 30);
  await pagination.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("initial-pager.png"),
    animations: "disabled",
  });
  await expect(jump).toBeVisible({ timeout: 5000 });
  const readStart = reads.length;
  await jump.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("max", "358");
  for (const value of ["0", "359", "334.5", ""]) {
    await input.fill(value);
    expect(
      await input.evaluate((el: HTMLInputElement) => el.checkValidity()),
    ).toBe(false);
    await go.click();
    await expect(pagination).toContainText("Page 1 of 358 (10729 total)");
    await checkOrdinals(1, 30);
  }
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(jump).toBeFocused();
  await enterPage(334);
  await checkOrdinals(9991, 30);
  await expect(numbers.nth(8)).toHaveText("9999");
  await expect(numbers.nth(9)).toHaveText("10000");
  await expect(pagination).toContainText("Page 334 of 358 (10729 total)");
  await expect(jump).toBeFocused();
  expect(
    reads
      .slice(readStart)
      .map((path) => path.split("/").at(-1))
      .sort(),
  ).toEqual(["2026-06-p001.json", "2026-07-p001.json", "2026-07-p002.json"]);
  const identity = await rows.nth(9).getAttribute("aria-label");
  await rows.nth(9).click();
  await expect(
    page.getByRole("group", { name: "Tournament game board", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to games" }).click();
  await checkOrdinals(9991, 30);
  await expect(rows.nth(9)).toHaveAttribute("aria-label", identity!);
  if (info.project.name === "mobile") {
    await jump.click();
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      for (const control of [jump, input, go]) {
        await control.scrollIntoViewIfNeeded();
        const bounds = (await control.boundingBox())!;
        expect(bounds.width).toBeGreaterThanOrEqual(44);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
        expect(
          await control.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            return el.contains(
              document.elementFromPoint(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2,
              ),
            );
          }),
        ).toBe(true);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await pagination.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath("expanded-pager.png"),
      animations: "disabled",
    });
    await page.setViewportSize({ width: 360, height: 640 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await expect(input).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await input.press("Escape");
  }
  await enterPage(358);
  await checkOrdinals(10711, 19);
  await expect(
    pagination.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  await selectMasterDate(page, "2026-11");
  await expect(pagination).toContainText("Page 1");
  await jump.click();
  const monthPages = Number(await input.getAttribute("max"));
  expect(monthPages).toBeGreaterThan(1);
  expect(monthPages).toBeLessThan(358);
  await input.fill(String(monthPages));
  await go.click();
  await expect(pagination).toContainText(
    "Page " + monthPages + " of " + monthPages,
  );
  await expect(
    pagination.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Players (399)", exact: true })
    .click();
  await enterPage(14);
  await checkOrdinals(391, 9);
  await page
    .getByRole("searchbox", { name: "Search current players" })
    .fill("Viswanathan Anand");
  await checkOrdinals(1, 1);
  await rows.first().click();
  await enterPage(3);
  await checkOrdinals(61, 30);
  await expect(
    pagination.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
});
