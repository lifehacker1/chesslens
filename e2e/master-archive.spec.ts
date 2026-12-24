import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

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
  await page.getByLabel("Game result filter").selectOption("1-0");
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
