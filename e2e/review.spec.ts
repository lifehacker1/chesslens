import { openMobileTab, clickReviewTool } from "./mobile-helpers";
import { test, expect } from "@playwright/test";
test("reviews the complete demo including the final checkmate", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Analysis complete")).toBeVisible({
    timeout: 90000,
  });
  await clickReviewTool(page, "Last position");

  await expect(page.getByLabel("White evaluation M0")).toBeVisible();
  await clickReviewTool(page, "Position details");
  await expect(page.getByText("Forced mate", { exact: true })).toBeVisible();
  await expect(page.getByText("No legal moves", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Close position details", exact: true })
    .click();
  await clickReviewTool(page, "First position");
  await page.getByRole("button", { name: "White Qb3", exact: false }).click();
  await page.screenshot({
    path: `test-results/demo-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("imports, replays, explores and analyses with real WASM", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Game board", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(page.getByLabel("e4 White p", { exact: true })).toBeVisible();
  await clickReviewTool(page, "First position");
  await page.getByLabel("e2 White p", { exact: true }).click();
  await page.getByLabel("e4", { exact: true }).click();
  await expect(
    page.getByText("Alternative preview", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Return to game" }).click();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill("1. e4 e5 2. Nf3 Nc6 *");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(page.getByText("Analysis complete")).toBeVisible({
    timeout: 90000,
  });
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await clickReviewTool(page, "Position details");
  await expect(page.getByText(/Depth 12/)).toBeVisible();
  await page
    .getByRole("button", { name: "Close position details", exact: true })
    .click();
  await openMobileTab(page, "Insights");
  await expect(
    page.getByText("Full game review", { exact: true }),
  ).toBeVisible();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page.getByLabel("Game PGN", { exact: true }).fill("bad PGN");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({
    path: `test-results/review-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("cancels stale analysis on import", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page.getByLabel("Game PGN", { exact: true }).fill("1. d4 d5 *");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Next move", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Analysis progress", exact: true }),
  ).toHaveAttribute("aria-valuemax", "3");
});

test("imports a file with a black-to-move FEN start", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "position.pgn",
    mimeType: "text/plain",
    buffer: Buffer.from(
      '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K3 b - - 0 20"]\n\n20... Kf7 21. Kf2 *',
    ),
  });
  const rows = page.locator(".move-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("20.");
  await expect(rows.nth(0).getByRole("button")).toHaveAccessibleName(
    /^Black Kf7(?:, .+)?$/,
  );
  await expect(rows.nth(1).getByRole("button")).toHaveAccessibleName(
    /^White Kf2(?:, .+)?$/,
  );
});

test("loads and analyses offline after caching the app and engine without losing the original review", async ({
  page,
  context,
}) => {
  // Use distinct synthetic games and a fresh browser profile; read the real
  // persisted records rather than seeding or altering the database.
  type Session = import("../src/reviewStorage").ReviewSession;
  type Game = import("../src/reviewStorage").SavedGame;
  const firstPgn =
    '[White "Offline First White"]\n[Black "Offline First Black"]\n\n1. e4 e5 2. Nf3 Nc6 *';
  const secondPgn =
    '[White "Offline Second White"]\n[Black "Offline Second Black"]\n\n1. d4 d5 *';
  const read = () =>
    page.evaluate(
      () =>
        new Promise<{ active: Session; games: Game[] }>((resolve, reject) => {
          const request = indexedDB.open("chesslens-reviews", 1);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction(["sessions", "games"], "readonly");
            const active = tx.objectStore("sessions").get("active");
            const games = tx.objectStore("games").getAll();
            tx.oncomplete = () => {
              db.close();
              resolve({ active: active.result, games: games.result });
            };
            tx.onabort = tx.onerror = () => {
              db.close();
              reject(tx.error);
            };
          };
        }),
    );
  const importPgn = async (pgn: string) => {
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Import PGN", exact: true }).click();
    await page.getByLabel("Game PGN", { exact: true }).fill(pgn);
    await page
      .getByRole("button", { name: "Import game", exact: true })
      .click();
    await expect(
      page.getByText("Analysis complete", { exact: true }),
    ).toBeVisible({
      timeout: 90000,
    });
  };
  const app = page.locator(".app");
  const evaluation = page.getByLabel(/^White evaluation /);
  const assertFirstBoard = async () => {
    await expect(
      page.getByText("Offline First White", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Offline First Black", { exact: true }),
    ).toBeVisible();
    await expect(app).toHaveAttribute("data-current-ply", "2");
    await expect(page.getByLabel("e4 White p", { exact: true })).toBeVisible();
    await expect(page.getByLabel("e5 Black p", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Analysis complete", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Stop analysis", exact: true }),
    ).toHaveCount(0);
  };
  const exactReview = (session: Session) => ({
    pgn: session.pgn,
    ply: session.ply,
    // v1 restores an absent CPU preference as the existing single-worker
    // default. Compare its effective value, not an omitted default field.
    options: {
      ...session.options,
      cpuMode: session.options.cpuMode ?? "single",
    },
    evaluations: session.evaluations,
    running: session.running,
  });

  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await openMobileTab(page, "Settings");
  const engine = page.getByLabel("Analysis engine", { exact: true });
  await engine.selectOption("stockfish-19-lite");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await importPgn(firstPgn);
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await assertFirstBoard();
  const firstScore = await evaluation.getAttribute("aria-label");
  expect(firstScore).toMatch(/^White evaluation (?!—$).+/);
  await expect
    .poll(async () => {
      const { active, games } = await read();
      return {
        activePly: active?.ply,
        activeComplete:
          !active?.running && Object.keys(active?.evaluations || {}).length,
        games: games.map((g) => [
          g.name,
          g.session.ply,
          Object.keys(g.session.evaluations).length,
        ]),
      };
    })
    .toEqual({
      activePly: 2,
      activeComplete: 5,
      games: [["Offline First White vs Offline First Black", 2, 5]],
    });
  const first = await read();
  const original = exactReview(first.active);
  const savedOriginal = exactReview(first.games[0].session);
  expect(savedOriginal).toEqual(original);
  expect(first.active.pgn).toContain("Offline First White");
  expect(first.active.options.engine.id).toBe("stockfish-19-lite");

  // A worker started before service-worker control can use only HTTP cache.
  // Explicitly download the engine and observe durable readiness before going offline.
  await openMobileTab(page, "Settings");
  await expect(engine).toHaveValue("stockfish-19-lite");
  const download = page.getByRole("region", {
    name: "Engine download",
    exact: true,
  });
  await expect(download).toContainText(/Saved on this device|Not downloaded/);
  const remove = download.getByRole("button", {
    name: "Remove download",
    exact: true,
  });
  if (await remove.isVisible()) await remove.click();
  await download
    .getByRole("button", { name: "Download engine", exact: true })
    .click();
  await expect(remove).toBeVisible({ timeout: 30000 });
  await expect(download).toContainText("Saved on this device");
  await openMobileTab(page, "Review");
  await expect.poll(async () => (await read()).active?.view).toBe("review");
  await context.setOffline(true);
  await page.reload();
  await assertFirstBoard();
  await expect(evaluation).toHaveAttribute("aria-label", firstScore!);
  await expect
    .poll(async () => exactReview((await read()).active))
    .toEqual(original);

  // A new game still needs its own completed analysis while offline.
  await importPgn(secondPgn);
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(
    page.getByText("Offline Second White", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("d4 White p", { exact: true })).toBeVisible();
  await expect(app).toHaveAttribute("data-current-ply", "1");
  await expect
    .poll(async () => {
      const { active, games } = await read();
      return {
        second: active?.pgn.includes("Offline Second White"),
        ply: active?.ply,
        completed:
          !active?.running && Object.keys(active?.evaluations || {}).length,
        games: games.length,
        secondSaved: games.find(
          (g) => g.name === "Offline Second White vs Offline Second Black",
        )?.session.ply,
      };
    })
    .toEqual({ second: true, ply: 1, completed: 3, games: 2, secondSaved: 1 });
  const second = await read();
  expect(second.active.pgn).not.toBe(first.active.pgn);
  const stillSaved = second.games.find((g) => g.id === first.games[0].id);
  expect(exactReview(stillSaved!.session)).toEqual(savedOriginal);

  // Reopen the first exact saved row, not the latest review or a matching score.
  await openMobileTab(page, "Games");
  await expect(page.locator(".saved-game-card")).toHaveCount(2);
  const firstCard = page.locator(".saved-game-card").filter({
    hasText: "Offline First White",
  });
  await firstCard
    .getByRole("button", { name: "Open review", exact: true })
    .click();
  await assertFirstBoard();
  await expect(evaluation).toHaveAttribute("aria-label", firstScore!);
  await expect
    .poll(async () => exactReview((await read()).active))
    .toEqual(original);
  const final = await read();
  expect(
    exactReview(final.games.find((g) => g.id === first.games[0].id)!.session),
  ).toEqual(savedOriginal);
  expect(
    exactReview(
      final.games.find(
        (g) => g.name === "Offline Second White vs Offline Second Black",
      )!.session,
    ),
  ).toEqual(exactReview(second.active));
});

test("fetches and reviews a game directly from Chess.com", async ({ page }) => {
  await page.route(
    "https://api.chess.com/pub/player/testplayer",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          username: "testplayer",
          name: "Test Player",
          title: "GM",
        }),
      });
    },
  );

  await page.route(
    "https://api.chess.com/pub/player/testplayer/games/archives",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          archives: [
            "https://api.chess.com/pub/player/testplayer/games/2026/10",
          ],
        }),
      });
    },
  );

  await page.route(
    "https://api.chess.com/pub/player/testplayer/games/2026/10",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          games: [
            {
              url: "https://www.chess.com/game/live/123456",
              pgn: '[Event "Live Chess"]\n[White "testplayer"]\n[Black "grandmaster"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O 1-0',
              time_control: "180+2",
              time_class: "blitz",
              rules: "chess",
              rated: true,
              end_time: 1792942103,
              white: { username: "testplayer", rating: 2800, result: "win" },
              black: {
                username: "grandmaster",
                rating: 2750,
                result: "resigned",
              },
              eco: "C68",
            },
          ],
        }),
      });
    },
  );

  await page.goto("/");
  await openMobileTab(page, "Games");
  const source = page.getByRole("group", { name: "Games sections" });
  await expect(source).toBeVisible();
  await source.getByRole("button", { name: "Chess.com", exact: true }).click();
  await page.getByLabel("Chess.com username").fill("testplayer");
  await page.getByRole("button", { name: "Load games" }).click();

  await expect(page.getByLabel("Chess.com username")).toHaveValue("testplayer");
  const importedGame = page
    .locator(".cc-game-card")
    .filter({ hasText: "testplayer vs grandmaster" });
  await expect(importedGame).toHaveCount(1);
  const result = importedGame.getByText("testplayer vs grandmaster · Win", {
    exact: true,
  });
  await expect(result).toBeVisible();
  await expect(importedGame).toBeVisible();
  await page.route("https://api.chess.com/**", (route) => route.abort());
  await page.reload();
  await openMobileTab(page, "Games");
  const restoredSource = page.getByRole("group", { name: "Games sections" });
  await expect(restoredSource).toBeVisible();
  await restoredSource
    .getByRole("button", { name: "Chess.com", exact: true })
    .click();
  const online = page.getByRole("region", {
    name: "Chess.com import",
    exact: true,
  });
  // This row and count survived reload with every Chess.com request blocked.
  await expect(result).toBeVisible();
  await expect(online).toContainText("1 recent games loaded for testplayer");
  await online.getByRole("button", { name: "Load games", exact: true }).click();
  await expect(online.getByRole("alert")).toBeVisible();
  await expect(result).toBeVisible();

  await importedGame
    .getByRole("button", { name: "Review game", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "White Bb5", exact: false }),
  ).toBeVisible();
});

test("renders visual board arrows, eval graph, critical filter, and transparent performance profiles", async ({
  page,
}) => {
  await page.goto("/");
  // Initial board arrows overlay is present
  await expect(page.locator(".board-arrows-overlay")).toBeVisible();
  await openMobileTab(page, "Insights");
  // EvalGraph timeline is rendered
  await expect(page.locator(".eval-graph-card")).toBeVisible();
  await expect(page.locator(".eval-graph-svg")).toBeVisible();

  // Analyse short game
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(page.getByText("Analysis complete")).toBeVisible({
    timeout: 90000,
  });

  // Game summary shows evidence-based profiles without an uncalibrated Elo estimate
  await openMobileTab(page, "Insights");
  await expect(page.locator(".summary-elo-badge")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Game performance profile", exact: true }),
  ).toBeVisible();

  // Switch back to Moves tab
  await openMobileTab(page, "Review");

  // Test critical only toggle
  const criticalToggle = page.getByRole("button", { name: "Critical only" });
  await expect(criticalToggle).toBeVisible();
  await criticalToggle.click();
  await expect(criticalToggle).toHaveClass(/active/);

  // Blunder seek button navigation
  const nextBlunderBtn = page.getByRole("button", { name: "Next blunder" });
  await page.locator(".replay-navigation .replay-menu summary").click();
  await expect(nextBlunderBtn).toBeVisible();
  await nextBlunderBtn.click();
  expect(
    Number(await page.locator(".app").getAttribute("data-current-ply")),
  ).toBeGreaterThan(0);

  // Tactical arrows toggle button
  const arrowsToggle = page.getByRole("button", {
    name: "Toggle tactical arrows",
  });
  await clickReviewTool(page, "Toggle tactical arrows");
  await clickReviewTool(page, "Toggle tactical arrows");
});
