import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
import { openPlayMenu } from "./play-helpers";

test("championship lesson uses shared controls and resumes the source position", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const entry = page.getByRole("button", {
    name: "Championship training",
    exact: true,
  });
  await entry.click();
  await expect(
    page.getByRole("heading", {
      name: "Championship training",
      exact: true,
    }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  const board = pack.getByRole("group", {
    name: "Championship training board",
  });
  const tabs = pack.getByRole("group", { name: "Training phase" });
  const btn = (name: string) => pack.getByRole("button", { name, exact: true });
  await expect(
    tabs.getByRole("button", { name: "Middlegame", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(board.locator(".board-coordinate")).toHaveCount(16);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(
    page.getByRole("heading", {
      name: "Capablanca’s rook activity",
      exact: true,
    }),
  ).toBeVisible();
  await expect(btn("Show game move")).toBeVisible();
  expect(
    (await btn("Show game move").boundingBox())!.height,
  ).toBeGreaterThanOrEqual(44);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(board).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(844);
  await page.setViewportSize(viewport);

  await tabs.getByRole("button", { name: "Opening", exact: true }).click();
  await expect(
    pack.getByRole("heading", { name: "Challenge the centre" }),
  ).toBeVisible();
  const square = (name: string) =>
    board.locator('[data-square="' + name + '"]');
  await square("c7").click();
  await square("c6").click();
  await expect(pack.getByRole("status")).toContainText("not the one played");
  await square("c7").click();
  await square("c5").click();
  await expect(pack.getByRole("status")).toContainText("7…c5");
  await expect(pack).toContainText("1/6 solved");
  await expect(btn("Next · Open the centre")).toBeVisible();
  await btn("Retry position").click();
  await expect(
    pack.getByRole("group", { name: "Scrollable moves" }),
  ).not.toContainText("c5");

  await tabs.getByRole("button", { name: "Endgame", exact: true }).click();
  await expect(
    pack.getByRole("heading", { name: "Invade the second rank" }),
  ).toBeVisible();
  await btn("Next position").click();
  await expect(
    pack.getByRole("heading", { name: "Advance the passed pawn" }),
  ).toBeVisible();
  await page.reload();
  await openMobileTab(page, "Learn");
  await entry.click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  await expect(
    pack.getByRole("heading", { name: "Advance the passed pawn" }),
  ).toBeVisible();
  await expect(pack).toContainText("1/6 solved");
  await btn("Show game move").click();
  await expect(pack.getByRole("status")).toContainText("67…d4");
  await expect(pack).toContainText("1/6 solved");
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await btn("Open in Game Review").click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "134");
});

test("the cached lesson opens offline in Frosted Ivory with solid surfaces", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await openMobileTab(page, "Settings");
  await page.getByLabel("App appearance theme").selectOption("ivory");
  await page.getByLabel("Solid surfaces", { exact: true }).check();
  await context.setOffline(true);
  await page.reload();
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", {
      name: "Championship training",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-app-theme", "ivory");
  await expect(page.locator(".app")).toHaveAttribute(
    "data-solid-surfaces",
    "true",
  );
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await expect(
    pack.getByRole("group", { name: "Championship training board" }),
  ).toBeVisible();
  await pack.getByRole("button", { name: "Show game move" }).click();
  await expect(pack.getByRole("status")).toContainText("10…cxd4");
  if (!process.env.CI && info.project.name === "mobile") {
    await page.screenshot({
      path: info.outputPath("chess-training-preview.png"),
      fullPage: true,
    });
  }
});

test("Rapid 15+10 preserves a divergent training line through Games and Review", async ({
  page,
}, { project }) => {
  const start = Date.UTC(2026, 0, 1);
  await page.clock.setFixedTime(start);
  await page.goto("./");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", {
      name: "Championship training",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await pack.getByRole("button", { name: "Opening", exact: true }).click();
  await pack
    .getByRole("button", { name: "Show game move", exact: true })
    .click();
  await expect(pack.getByRole("status")).toContainText("7…c5");
  const launch = pack.getByRole("button", { name: "Play 15+10", exact: true });
  await launch.click();

  const app = page.locator(".app");
  await expect(app).toHaveAttribute("data-mobile-view", "play");
  const play = page.getByRole("region", { name: "Play chess" });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await expect(button("Rapid")).toHaveAttribute("aria-pressed", "true");
  await expect(button("15 min + 10 sec")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button("Black")).toHaveAttribute("aria-pressed", "true");
  await expect(play.locator('[data-square="c7"]')).toHaveAttribute(
    "aria-label",
    "c7 Black p",
  );
  await button("Back to lesson").click();
  await expect(
    pack.getByRole("heading", { name: "Challenge the centre" }),
  ).toBeVisible();
  await launch.click();
  await button("Start game").click();
  const black = play.getByRole("timer", { name: "Black clock" });
  const white = play.getByRole("timer", { name: "White clock" });
  const status = play.getByRole("status");
  await expect(status).toContainText("Your turn");
  await expect(black).toHaveAttribute("data-running", "true");
  await expect(black).toHaveText("15:00");
  await expect(button("c2 White q")).toBeVisible();

  // Spend six seconds, then play 7…c6 instead of Capablanca’s 7…c5.
  await page.clock.setFixedTime(start + 6_000);
  await expect(black).toHaveText("14:54");
  for (const name of ["c7 Black p", "c6 empty"]) {
    if (project.use.hasTouch) await button(name).tap();
    else await button(name).click();
  }
  const moves = play.getByLabel("Played moves");
  await expect(moves.getByRole("button")).toHaveCount(2, { timeout: 30000 });
  await expect(status).toContainText("Your turn");
  const line = await moves.getByRole("button").allTextContents();
  expect(line[0]).toBe("c6");
  await expect(black).toHaveText("15:04");
  // Browser time is fixed while Stockfish thinks; its legal reply adds 10s.
  await expect(white).toHaveText("15:10");
  const board = play.locator("[data-square]");
  const position = await board.evaluateAll((squares) =>
    squares.map((square) => square.getAttribute("aria-label")),
  );
  expect(position).toHaveLength(64);

  const games = async (state: "In progress" | "Completed") => {
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "ChessLens", exact: true }).click();
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const filters = page.getByRole("dialog", { name: "Filters" });
    await filters.getByLabel("Game status").selectOption({ label: state });
    await filters
      .getByRole("button", { name: "Show games", exact: true })
      .click();
  };
  await games("In progress");
  const initialRow = page.locator("[data-game-id]").filter({
    has: page.getByRole("button", { name: "Resume game", exact: true }),
  });
  await expect(initialRow).toHaveCount(1);
  const id = await initialRow.getAttribute("data-game-id");
  expect(id).toMatch(/^play:/);
  const row = page.locator(`[data-game-id="${id}"]`);

  await page.clock.setFixedTime(start + 23_000);
  await page.reload();
  await games("In progress");
  await row.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(status).toContainText("Your turn");
  await expect(moves.getByRole("button")).toHaveText(line);
  expect(
    await board.evaluateAll((squares) =>
      squares.map((square) => square.getAttribute("aria-label")),
    ),
  ).toEqual(position);
  await expect(black).toHaveAttribute("data-running", "true");
  await expect(black).toHaveText("15:04");
  await expect(white).toHaveText("15:10");

  await openPlayMenu(play);
  await button("Resign").click();
  await button("Confirm resign").click();
  await games("Completed");
  await row.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(app).toHaveAttribute("data-mobile-view", "review");
  // Completed position practice opens at its checkpoint, not the historical game.
  await expect(app).toHaveAttribute("data-current-ply", "0");
  const next = page.getByRole("button", { name: "Next move", exact: true });
  await next.click();
  await expect(app).toHaveAttribute("data-current-ply", "1");
  await expect(app.locator('[data-square="c6"]:visible')).toHaveAttribute(
    "aria-label",
    "c6 Black p",
  );
  await next.click();
  await expect(app).toHaveAttribute("data-current-ply", "2");
  const reviewed = await app
    .locator("[data-square]:visible")
    .evaluateAll((squares) =>
      squares.map((square) => square.getAttribute("aria-label")).sort(),
    );
  expect(reviewed).toEqual(
    position.map((label) => label?.replace(/ empty$/, "")).sort(),
  );
});

test("championship game selection isolates progress, masks answers and supports full replay", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  await button("Championship training").click();
  await expect(page.locator(".lesson-row")).toHaveCount(4);
  await button(/Tal’s counterattack/).click();
  const strip = page.getByRole("group", { name: "Scrollable moves" });
  await expect(strip.getByRole("button")).toHaveCount(4);
  await expect(strip).not.toContainText("Nf4");
  await button("Show game move").click();
  await expect(strip).toContainText("Nf4");
  await button("Replay full game").click();
  await expect(strip.getByRole("button")).toHaveCount(94);
  await button("Back to training").click();
  await button("Back to Championship training").click();
  await button(/Fischer’s central breakthrough/).click();
  await expect(button("Endgame")).toHaveCount(0);
  await expect(strip.getByRole("button")).toHaveCount(3);
  await page.reload();
  await openMobileTab(page, "Learn");
  await button("Championship training").click();
  await expect(button(/Fischer’s central breakthrough/)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await button(/Fischer’s central breakthrough/).click();
  await expect(strip).not.toContainText("e4");
});

test("endgame list and completion lead to another lesson", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await page.getByRole("button", { name: /Take the opposition/ }).click();
  const board = page.getByRole("group", {
    name: "Study position",
    exact: true,
  });
  for (const square of ["e3", "e4"])
    await board.locator('[data-square="' + square + '"]').click();
  await page
    .getByRole("button", { name: /Next · Advance a passed pawn/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Advance a passed pawn" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to Endgames" }).click();
  const row = page.getByRole("button", { name: /Take the opposition/ });
  await expect(row).toContainText("✓");
  await row.click();
  await expect(
    page.getByRole("heading", { name: "Take the opposition" }),
  ).toBeVisible();
});

test("blind decisions lock hints, respect both clocks and only count committed solves", async ({
  page,
}) => {
  const start = Date.UTC(2026, 11, 24, 12);
  await page.clock.setFixedTime(start);
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Championship training").click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await button("Opening").click();
  await button("90 sec").click();
  const time = pack.getByRole("timer", { name: "Decision time remaining" });
  await expect(time).toHaveText("1:30");
  await button("End attempt").click();
  await expect(time).toHaveCount(0);
  await expect(pack).toContainText("0/6 solved");
  await button("90 sec").click();
  await expect(button("Show game move")).toHaveCount(0);
  await expect(button("Replay full game")).toHaveCount(0);
  await expect(pack.getByText(/pawn break/)).toHaveCount(0);
  await page.clock.setFixedTime(start + 91_000);
  await expect(pack.getByRole("status")).toContainText("Time expired");
  await expect(pack).toContainText("0/6 solved");
  await button("3 min").click();
  await expect(time).toHaveText("3:00");
  for (const sq of ["c7", "c5"])
    await pack.locator('[data-square="' + sq + '"]').click();
  await expect(pack).toContainText("1/6 solved");
  await expect(pack.getByRole("status")).toContainText("7…c5");
  await expect(time).toHaveCount(0);
});

test("a non-recorded move can be checked by the bundled Stockfish worker", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Championship training").click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await button("Opening").click();
  for (const sq of ["c7", "c6"])
    await pack.locator('[data-square="' + sq + '"]').click();
  await button("Check my move").click();
  await expect(pack.getByRole("status")).toContainText("points lost at depth", {
    timeout: 30000,
  });
  await expect(pack.getByRole("status")).toContainText("7…c5");
  await expect(button("Retry position")).toBeVisible();
});

test("classroom lists retain filters, scroll, focus and the timer without dropdowns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const rows = page.locator(".lesson-row");
  const noPicker = async () => {
    await expect(
      page.locator(
        ".learning-hub :is(select,.lesson-picker,[aria-haspopup=dialog]):visible",
      ),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  };
  await button("Endgames").click();
  await expect(rows).toHaveCount(30);
  await noPicker();
  await button("Rook").click();
  const count = await rows.count();
  expect(count).toBeGreaterThan(2);
  expect(count).toBeLessThan(30);
  await rows.last().evaluate((el) => el.scrollIntoView({ block: "center" }));
  const offset = await page.evaluate(() => scrollY);
  expect(offset).toBeGreaterThan(0);
  await rows.last().click();
  await noPicker();
  await button("3 min").click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.goBack();
  await expect(button("Rook")).toHaveAttribute("aria-pressed", "true");
  await expect(rows.last()).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(offset);
  await button("Back to Learn").click();
  await button("Middlegames").click();
  await expect(rows).toHaveCount(12);
  await noPicker();
  await button("Activity").click();
  await expect(rows).toHaveCount(4);
  await rows.first().click();
  await noPicker();
  await expect(button("3 min")).toHaveAttribute("aria-pressed", "true");
  await button("Untimed").click();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await button("Back to Middlegames").click();
  await expect(rows.first()).toBeFocused();
  await expect(button("Activity")).toHaveAttribute("aria-pressed", "true");
  await button("Back to Learn").click();
  await button("Championship training").click();
  await expect(rows).toHaveCount(4);
  await noPicker();
  await rows.first().click();
  await noPicker();
  await button("Back to Championship training").click();
  await expect(rows.first()).toBeFocused();
});

for (const format of [
  {
    label: "Blitz 3+2",
    play: "Play 3+2",
    category: "Blitz",
    preset: "3 min + 2 sec",
    initial: "3:00",
    spent: "2:54",
    own: "2:56",
    opponent: "3:02",
  },
  {
    label: "Rapid 30+0",
    play: "Play 30+0",
    category: "Rapid",
    preset: "30 min",
    initial: "30:00",
    spent: "29:54",
    own: "29:54",
    opponent: "30:00",
  },
  {
    label: "Classical 60+30",
    play: "Play 60+30",
    category: "Classical",
    preset: "60 min + 30 sec",
    initial: "60:00",
    spent: "59:54",
    own: "60:24",
    opponent: "60:30",
  },
]) {
  test(`${format.label} uses the selected championship checkpoint and preserves the actual practice game`, async ({
    page,
  }, { project }) => {
    const start = Date.UTC(2026, 0, 1);
    await page.clock.setFixedTime(start);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Championship training", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Capablanca’s rook activity/ })
      .click();
    const pack = page.getByRole("region", {
      name: "Capablanca’s rook activity",
    });
    await pack.getByRole("button", { name: "Opening", exact: true }).click();
    const board = pack.getByRole("group", {
      name: "Championship training board",
    });
    const strip = pack.getByRole("group", { name: "Scrollable moves" });
    const group = pack.getByRole("group", { name: "Sparring format" });
    const choice = group.getByRole("button", {
      name: format.label,
      exact: true,
    });
    await expect(
      group.getByRole("button", { name: "Rapid 15+10", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(strip).not.toContainText("c5");
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(strip).not.toContainText("c5");
    const before = await board
      .locator("[data-square]")
      .evaluateAll((squares) =>
        squares.map((s) => s.getAttribute("aria-label")),
      );
    expect(before).toHaveLength(64);
    if (project.use.hasTouch) {
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [407, 904],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await choice.evaluate((el) => el.scrollIntoView({ block: "center" }));
        expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect
          .poll(() =>
            choice.evaluate((el) => {
              const r = el.getBoundingClientRect();
              const hit = document.elementFromPoint(
                r.x + r.width / 2,
                r.y + r.height / 2,
              );
              return el === hit || el.contains(hit);
            }),
          )
          .toBe(true);
        await choice.click();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const b = (await board.boundingBox())!;
        expect(Math.abs(b.width - b.height)).toBeLessThan(2);
        expect(b.width).toBeGreaterThan(160);
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await pack
      .getByRole("button", { name: "Show game move", exact: true })
      .click();
    await expect(pack.getByRole("status")).toContainText("7…c5");
    await expect(pack).toContainText("0/6 solved");
    const launch = pack.getByRole("button", { name: format.play, exact: true });
    await launch.click();
    const play = page.getByRole("region", { name: "Play chess" });
    const b = (name: string) => play.getByRole("button", { name, exact: true });
    await expect(b(format.category)).toHaveAttribute("aria-pressed", "true");
    await expect(b(format.preset)).toHaveAttribute("aria-pressed", "true");
    if (project.use.hasTouch && format.category === "Classical") {
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [407, 904],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        for (const target of [b(format.category), b(format.preset)]) {
          await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(
            44,
          );
          await expect
            .poll(() =>
              target.evaluate((el) => {
                const r = el.getBoundingClientRect();
                const hit = document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                );
                return (
                  el.scrollWidth <= el.clientWidth &&
                  (hit === el || el.contains(hit))
                );
              }),
            )
            .toBe(true);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await expect(b("Black")).toHaveAttribute("aria-pressed", "true");
    await expect(play.locator('[data-square="c7"]')).toHaveAttribute(
      "aria-label",
      "c7 Black p",
    );
    await b("Back to lesson").click();
    await expect(
      pack.getByRole("heading", { name: "Challenge the centre" }),
    ).toBeVisible();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    // Play setup remounts the lesson. The device-local choice also survives
    // a reload, without modifying the saved checkpoint or its progress.
    await page.reload();
    await openMobileTab(page, "Learn");
    await page
      .getByRole("button", { name: "Championship training", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Capablanca’s rook activity/ })
      .click();
    await expect(
      pack.getByRole("heading", { name: "Challenge the centre" }),
    ).toBeVisible();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await launch.click();
    await b("Start game").click();
    const black = play.getByRole("timer", { name: "Black clock" });
    const white = play.getByRole("timer", { name: "White clock" });
    const status = play.getByRole("status");
    await expect(status).toContainText("Your turn");
    await expect(black).toHaveText(format.initial);
    await page.clock.setFixedTime(start + 6000);
    await expect(black).toHaveText(format.spent);
    for (const name of ["c7 Black p", "c6 empty"]) {
      if (project.use.hasTouch) await b(name).tap();
      else await b(name).click();
    }
    const moves = play.getByLabel("Played moves").getByRole("button");
    await expect(moves).toHaveCount(2, { timeout: 30000 });
    const line = await moves.allTextContents();
    expect(line[0]).toBe("c6");
    await expect(status).toContainText("Your turn");
    await expect(black).toHaveText(format.own);
    await expect(white).toHaveText(format.opponent);
    const position = await play
      .locator("[data-square]")
      .evaluateAll((squares) =>
        squares.map((s) => s.getAttribute("aria-label")),
      );
    const games = async (state: "In progress" | "Completed") => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "ChessLens", exact: true })
        .click();
      await page.getByRole("button", { name: "Filters", exact: true }).click();
      const filters = page.getByRole("dialog", { name: "Filters" });
      await filters.getByLabel("Game status").selectOption({ label: state });
      await filters
        .getByRole("button", { name: "Show games", exact: true })
        .click();
    };
    await games("In progress");
    const row = page.locator("[data-game-id]").filter({
      has: page.getByRole("button", { name: "Resume game", exact: true }),
    });
    await expect(row).toHaveCount(1);
    const id = await row.getAttribute("data-game-id");
    expect(id).toMatch(/^play:/);
    await page.clock.setFixedTime(start + 23000);
    await page.reload();
    await games("In progress");
    await page
      .locator(`[data-game-id="${id}"]`)
      .getByRole("button", { name: "Resume game", exact: true })
      .click();
    await expect(status).toContainText("Your turn");
    await expect(moves).toHaveText(line);
    expect(
      await play
        .locator("[data-square]")
        .evaluateAll((squares) =>
          squares.map((s) => s.getAttribute("aria-label")),
        ),
    ).toEqual(position);
    await expect(black).toHaveText(format.own);
    await expect(white).toHaveText(format.opponent);
    if (format.category === "Classical") {
      const download = page.waitForEvent("download");
      await openPlayMenu(play);
      await b("Export PGN").click();
      const { readFile } = await import("node:fs/promises");
      expect(
        await readFile((await (await download).path())!, "utf8"),
      ).toContain('[TimeControl "3600+30"]');
    }
    await openPlayMenu(play);
    await b("Resign").click();
    await b("Confirm resign").click();
    await games("Completed");
    await page
      .locator(`[data-game-id="${id}"]`)
      .getByRole("button", { name: "Open review", exact: true })
      .click();
    await expect(page.locator(".app")).toHaveAttribute(
      "data-mobile-view",
      "review",
    );
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "0");
    const next = page.getByRole("button", { name: "Next move", exact: true });
    await next.click();
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
    await expect(
      page.locator('.app [data-square="c6"]:visible'),
    ).toHaveAttribute("aria-label", "c6 Black p");
    await next.click();
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  });
}

test("full-game practice starts at move one, saves its own line and returns to the exact lesson", async ({
  page,
}, { project }) => {
  const start = Date.UTC(2026, 11, 29, 18);
  await page.clock.setFixedTime(start);
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("button", { name: "Championship training", exact: true })
    .click();
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  const pack = page.getByRole("region", { name: "Capablanca’s rook activity" });
  await pack.getByRole("button", { name: "Endgame", exact: true }).click();
  await expect(
    pack.getByRole("heading", { name: "Invade the second rank", exact: true }),
  ).toBeVisible();
  await pack
    .getByRole("button", { name: "Show game move", exact: true })
    .click();
  await expect(pack).toContainText("0/6 solved");
  await pack.getByRole("button", { name: "Blitz 3+2", exact: true }).click();
  const group = pack.getByRole("group", { name: "Full game actions" });
  const launch = group.getByRole("button", {
    name: "Play full game 3+2",
    exact: true,
  });
  await expect(
    group.getByRole("button", { name: "Replay full game", exact: true }),
  ).toBeVisible();
  if (project.use.hasTouch) {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await launch.evaluate((el) => el.scrollIntoView({ block: "center" }));
      expect((await launch.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect
        .poll(() =>
          launch.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(
              r.x + r.width / 2,
              r.y + r.height / 2,
            );
            return (
              el.scrollWidth <= el.clientWidth &&
              (hit === el || el.contains(hit))
            );
          }),
        )
        .toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await launch.click();
  const play = page.getByRole("region", { name: "Play chess" });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await expect(
    play.getByText("Full-game practice · Capablanca’s rook activity", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(button("Black")).toHaveAttribute("aria-pressed", "true");
  await expect(button("3 min + 2 sec")).toHaveAttribute("aria-pressed", "true");
  await expect(button("e2 White p")).toBeVisible();
  await expect(button("d1 White q")).toBeVisible();
  await expect(button("e7 Black p")).toBeVisible();
  await expect(button("c2 White p")).toBeVisible();
  await button("Back to lesson").click();
  await expect(
    pack.getByRole("heading", { name: "Invade the second rank", exact: true }),
  ).toBeVisible();
  await expect(pack).toContainText("0/6 solved");
  await launch.click();
  await button("White").click();
  await button("Start game").click();
  const status = play.getByRole("status");
  const moves = play.getByLabel("Played moves");
  const white = play.getByRole("timer", { name: "White clock" });
  const black = play.getByRole("timer", { name: "Black clock" });
  await expect(status).toContainText("Saved on this device");
  await expect(moves).toHaveText("No moves played");
  await expect(white).toHaveText("3:00");
  await expect(black).toHaveText("3:00");
  await page.clock.setFixedTime(start + 5000);
  for (const square of ["e2 White p", "e4 empty"]) {
    if (project.use.hasTouch) await button(square).tap();
    else await button(square).click();
  }
  await expect(moves.getByRole("button")).toHaveCount(2, { timeout: 30000 });
  const line = await moves.getByRole("button").allTextContents();
  expect(line[0]).toBe("e4");
  await expect(status).toContainText("Your turn");
  await expect(white).toHaveText("2:57");
  await expect(black).toHaveText("3:02");
  const board = play.locator("[data-square]");
  const position = await board.evaluateAll((squares) =>
    squares.map((s) => s.getAttribute("aria-label")),
  );
  await button("Back to lesson").click();
  await expect(
    pack.getByRole("heading", { name: "Invade the second rank", exact: true }),
  ).toBeVisible();
  await expect(pack).toContainText("0/6 solved");
  await page.clock.setFixedTime(start + 60_000);
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  const row = page
    .locator("[data-game-id]")
    .filter({
      has: page.getByRole("button", { name: "Resume game", exact: true }),
    });
  await expect(row).toHaveCount(1);
  const id = await row.getAttribute("data-game-id");
  expect(id).toMatch(/^play:/);
  await row.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(status).toContainText("Your turn");
  await expect(moves.getByRole("button")).toHaveText(line);
  expect(
    await board.evaluateAll((squares) =>
      squares.map((s) => s.getAttribute("aria-label")),
    ),
  ).toEqual(position);
  await expect(white).toHaveText("2:57");
  await expect(black).toHaveText("3:02");
  await expect(
    play.getByText("Full-game practice · Capablanca’s rook activity", {
      exact: true,
    }),
  ).toBeVisible();
  const pgn = page.waitForEvent("download");
  await openPlayMenu(play);
  await button("Export PGN").click();
  const { readFile } = await import("node:fs/promises");
  const exported = await readFile((await (await pgn).path())!, "utf8");
  expect(exported).toContain('[TimeControl "180+2"]');
  const { Chess } = await import("chess.js");
  const actual = new Chess();
  actual.loadPgn(exported);
  expect(actual.history()).toEqual(line);
  expect(exported).not.toContain("[FEN ");
  await openPlayMenu(play);
  await button("Resign").click();
  await button("Confirm resign").click();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  await page
    .locator(`[data-game-id="${id}"]`)
    .getByRole("button", { name: "Open review", exact: true })
    .click();
  const app = page.locator(".app");
  await expect(app).toHaveAttribute("data-mobile-view", "review");
  await expect(app).toHaveAttribute("data-current-ply", "0");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(app).toHaveAttribute("data-current-ply", "1");
  await expect(app.locator('[data-square="e4"]:visible')).toHaveAttribute(
    "aria-label",
    "e4 White p",
  );
});
