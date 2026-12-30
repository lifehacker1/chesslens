import { openPlayMenu } from "./play-helpers";
import { expect, test, type Locator } from "@playwright/test";
import {
  explainReviewMove,
  clickReviewTool,
  openMobileTab,
} from "./mobile-helpers";

test("Learn Home lists each activity once and resumes the current opening checkpoint", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const activities = page.getByRole("navigation", {
    name: "Learning activities",
  });
  await expect(activities.getByRole("button")).toHaveCount(9);
  for (const name of [
    "Training pathway",
    "Practice",
    "Coordinates",
    "Openings",
    "Middlegames",
    "Championship training",
    "Endgames",
    "Grand Masters",
    "Training scorecard",
  ]) {
    await expect(
      page.locator(".learn-home").getByRole("button", { name, exact: true }),
    ).toHaveCount(1);
  }
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toHaveCount(0);
  await activities
    .getByRole("button", { name: "Openings", exact: true })
    .press("Enter");
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Italian Game" }),
  ).toBeFocused();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Key position: 3. Bc4", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Back to Learn" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "All openings" }).click();
  await expect(
    page.getByRole("button", { name: /Italian Game/ }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  const resume = page.getByRole("region", { name: "Continue opening lesson" });
  await expect(
    resume.getByRole("heading", { name: "Italian Game" }),
  ).toBeVisible();
  await resume.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page
      .locator(".learn-move-chip[aria-current]")
      .filter({ hasText: "3. Bc4" }),
  ).toBeVisible();
});

function square(board: Locator, name: string) {
  return board.locator(`[data-square="${name}"]`);
}

async function move(board: Locator, from: string, to: string) {
  await square(board, from).click();
  await square(board, to).click();
}

test("opens an ECO lesson, studies a key move, and hands the model position to New Game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Practice an opening", exact: true })
    .click();
  await page.getByRole("searchbox", { name: "Search openings" }).fill("c54");
  await expect(page.locator(".master-game-row")).toHaveCount(1);
  await page.getByRole("button", { name: /Italian Game/ }).click();

  const study = page.getByRole("group", {
    name: "Opening study board",
    exact: true,
  });
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Key position: 3. Bc4", exact: true })
    .click();
  await expect(study.getByRole("button", { name: "f1 empty" })).toHaveClass(
    /\blast\b/,
  );
  await expect(study.getByRole("button", { name: "c4 White b" })).toHaveClass(
    /\blast\b/,
  );
  await expect(page.getByText(/pawn defended only by the king/)).toBeVisible();

  await page.getByRole("button", { name: "Model game", exact: true }).click();
  await expect(page.getByText(/Steinitz vs von Bardeleben/)).toBeVisible();
  const replay = page.getByRole("group", {
    name: "Opening model game board navigation",
  });
  await replay.locator(".replay-menu > summary").click();
  await replay.getByRole("button", { name: /Last position/ }).click();
  await expect(
    page
      .locator(".learn-move-chip[aria-current]")
      .filter({ hasText: "25. Rxh7+" }),
  ).toBeVisible();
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
    .getByRole("button", { name: "Play from this position", exact: true })
    .click();

  const play = page.getByRole("region", { name: "Play chess" });
  const board = play.getByRole("group", { name: "Play board" });
  await expect(square(board, "c4")).toHaveAccessibleName("c4 White b");
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Blitz", exact: true }).click();
  await play
    .getByRole("button", { name: "3 min + 2 sec", exact: true })
    .click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByText(/Your turn.*Saved on this device/)).toBeVisible();
  await move(board, "f8", "c5");
  await expect(play.getByLabel("Played moves")).toContainText("Bc5");
  await expect(play.getByText(/Your turn.*Saved on this device/)).toBeVisible();
  await play.getByRole("button", { name: "Back to lesson" }).click();
  await expect(
    page
      .locator(".learn-move-chip[aria-current]")
      .filter({ hasText: "3. Bc4" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Study line", exact: true }).click();
  await expect(
    page
      .locator(".learn-move-chip[aria-current]")
      .filter({ hasText: "3. Bc4" }),
  ).toBeVisible();
});

test("drills both colours, supports deviations, and recovers the previous active game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const playBoard = play.getByRole("group", { name: "Play board" });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await move(playBoard, "d2", "d4");
  await expect(play.getByRole("status")).toContainText(
    "Your turn · Saved on this device",
    { timeout: 30000 },
  );

  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Openings", exact: true })
    .click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await page.getByRole("button", { name: "Drill", exact: true }).click();
  const drill = page.getByRole("group", { name: "Opening drill board" });
  await move(drill, "e2", "e4");
  await expect(square(drill, "e5")).toHaveAccessibleName("e5 Black p");
  const sides = page.getByRole("group", { name: "Practise as" });
  await sides.getByRole("button", { name: "White" }).click();
  await expect(square(drill, "e5")).toHaveAccessibleName("e5 Black p");
  await sides.getByRole("button", { name: "Black" }).click();
  await expect(sides.getByRole("button", { name: "Black" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(square(drill, "e4")).toHaveAccessibleName("e4 White p");
  await move(drill, "e7", "e5");
  await expect(square(drill, "f3")).toHaveAccessibleName("f3 White n");

  await move(drill, "g8", "f6");
  await expect(page.getByText(/Nf6 is legal and leaves/)).toBeVisible();
  await page.getByRole("button", { name: "Show hint" }).click();
  await expect(page.getByText(/Hint · 2… Nc6/)).toBeVisible();
  await page.getByRole("button", { name: "Retry move" }).click();
  await move(drill, "b8", "c6");
  await expect(square(drill, "c4")).toHaveAccessibleName("c4 White b");

  await move(drill, "g8", "f6");
  await page
    .getByRole("button", { name: "Continue freely against Stockfish" })
    .click();
  await expect(square(playBoard, "f6")).toHaveAccessibleName("f6 Black n");
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(square(playBoard, "d4")).toHaveAccessibleName("d4 White p");
  await openMobileTab(page, "Learn");
  await expect(page.getByText(/Nf6 is legal and leaves/)).toBeVisible();
});

test("persists position-practice type, engine-first turn, undo/restart boundaries, reload return to deviation, and Insights exclusion", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");

  // 1. Create an in-progress New Game so two independent saves coexist.
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const playBoard = play.getByRole("group", { name: "Play board" });
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await move(playBoard, "d2", "d4");
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });

  // 2. Enter Italian Game drill as Black, deviate with 2...Nf6, and start Position Practice.
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Openings", exact: true })
    .click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await page.getByRole("button", { name: "Drill", exact: true }).click();
  const drill = page.getByRole("group", { name: "Opening drill board" });
  await page
    .getByRole("group", { name: "Practise as" })
    .getByRole("button", { name: "Black" })
    .click();
  await move(drill, "e7", "e5");
  await expect(square(drill, "f3")).toHaveAccessibleName("f3 White n");
  await move(drill, "g8", "f6");
  await expect(page.getByText(/Nf6 is legal and leaves/)).toBeVisible();
  await page
    .getByRole("button", { name: "Continue freely against Stockfish" })
    .click();

  // Preferred side is Black while White is to move after 2...Nf6 -> Stockfish moves first!
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    play.getByRole("heading", { name: "Position practice" }),
  ).toBeVisible();
  await expect(play).toContainText("Italian Game · drill after 2… Nf6");
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await expect(play.getByLabel("Played moves")).not.toHaveText(
    "No moves played",
  );

  // Restart returns to the 2...Nf6 practice position (and Stockfish plays White's first move again).
  await openPlayMenu(play);
  await play
    .getByRole("button", {
      name: "Restart from starting position",
      exact: true,
    })
    .click();
  await play
    .getByRole("button", { name: "Confirm restart", exact: true })
    .click();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await expect(square(playBoard, "f6")).toHaveAccessibleName("f6 Black n");

  await page.reload();
  await openMobileTab(page, "Games");
  const library = page.getByRole("region", { name: "Saved games" });
  const played = library.locator("[data-game-id^='play:']");
  await expect(played).toHaveCount(2);
  for (const type of ["Standard", "Position practice"]) {
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await page
      .getByRole("combobox", { name: "Game type", exact: true })
      .selectOption(type);
    await page.getByRole("button", { name: "Show games" }).click();
    await expect(played).toHaveCount(1);
  }
  await expect(played).toContainText("Italian Game · drill after 2… Nf6");

  // Resume the position-practice session after reload and return to the exact 2...Nf6 deviation awaiting retry!
  await library
    .getByRole("button", { name: "Resume game", exact: true })
    .click();
  await play
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(page.getByText(/Nf6 is legal and leaves/)).toBeVisible();
  await page.getByRole("button", { name: "Retry move", exact: true }).click();
  await move(drill, "b8", "c6");
  await expect(square(drill, "c4")).toHaveAccessibleName("c4 White b");

  // 4. Finish the position-practice game and verify Insights excludes it by default.
  await openMobileTab(page, "New game");
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Resign", exact: true }).click();
  await play
    .getByRole("button", { name: "Confirm resign", exact: true })
    .click();
  await expect(
    play.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games", exact: true }).click();
  await played
    .getByRole("button", { name: "Open review", exact: true })
    .click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });

  await openMobileTab(page, "My Patterns");
  const dashboard = page.getByRole("region", {
    name: "Personal weakness dashboard",
  });
  await dashboard.getByLabel("Dashboard player").selectOption("You");
  await expect(
    dashboard.getByText(
      /1 position-practice game excluded from opening results and full-game trends by default/,
    ),
  ).toBeVisible();
  await expect(
    dashboard
      .getByRole("region", { name: "Personal opening results" })
      .locator("tbody tr"),
  ).toHaveCount(0);
  await dashboard.getByLabel("Include position practice").check();
  await expect(
    dashboard
      .getByRole("region", { name: "Personal opening results" })
      .locator("tbody tr"),
  ).toHaveCount(1);
});

test("blocks terminal practice positions and falls back gracefully when a saved practice drill is deleted", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");

  // 1. Terminal checkmate position in Review cannot start a play session.
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill('[White "Learner"]\n[Black "Partner"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Next move", exact: true }).click();
  await clickReviewTool(page, "Play from this position");
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(
    play.getByText("This position has already ended."),
  ).toBeVisible();
  await expect(
    play.getByRole("button", { name: "Start game", exact: true }),
  ).toBeDisabled();

  // 2. Create a saved Practice drill, start Position Practice from it, delete the drill, and test missing-source fallback.
  await openMobileTab(page, "Learn");
  await explainReviewMove(page);
  await page
    .getByRole("button", { name: "Retry this position", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Saved on this device", {
    timeout: 30000,
  });

  // Return to the active drill via Back to lesson, then return to list and delete it.
  await play
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to practice list", exact: true })
    .click();
  const deleteDrill = page.getByRole("button", { name: /^Delete / });
  await expect(deleteDrill).toHaveCount(1);
  await deleteDrill.click();
  // The drill disappears only after the storage update has completed.
  await expect(deleteDrill).toHaveCount(0);

  await page.reload();
  await openMobileTab(page, "Games");
  const sources = page.getByRole("group", { name: "Games sections" });
  await expect(
    sources.getByRole("button", { name: "PGN imports", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const played = page.locator('[data-game-id^="play:"]');
  await expect(played).toHaveCount(0);
  await sources.getByRole("button", { name: "ChessLens", exact: true }).click();
  await expect(played).toHaveCount(1);
  await played
    .getByRole("button", { name: "Resume game", exact: true })
    .click();
  await play
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(
    page
      .getByText(/That saved practice drill is no longer on this device/)
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Practice" }),
  ).toBeVisible();
});

test("Learn move strip fits enlarged text and keeps the selected move centered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  const track = page.locator(".learn-move-track");
  const selected = track.locator("[aria-current]");
  const next = page.getByRole("button", { name: "Next move", exact: true });
  for (let i = 0; i < 4; i++) await next.click();
  await expect(selected).toHaveText("2… Nc6");
  const assertStrip = async () => {
    await expect
      .poll(() =>
        track.evaluate((el) => {
          const current = el.querySelector("[aria-current]")!;
          const bounds = el.getBoundingClientRect();
          const chip = current.getBoundingClientRect();
          const marker = el
            .parentElement!.querySelector(".learn-move-marker")!
            .getBoundingClientRect();
          const labelsFit = Array.from(el.children).every((button) => {
            const r = button.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(button);
            return (
              r.height >= 44 &&
              Array.from(range.getClientRects()).every(
                (text) =>
                  text.left >= r.left - 0.5 &&
                  text.right <= r.right + 0.5 &&
                  text.top >= r.top - 0.5 &&
                  text.bottom <= r.bottom + 0.5,
              )
            );
          });
          return (
            labelsFit &&
            chip.left >= bounds.left - 1 &&
            chip.right <= bounds.right + 1 &&
            Math.abs(
              chip.left + chip.width / 2 - (marker.left + marker.width / 2),
            ) <= 1 &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
      )
      .toBe(true);
  };
  await assertStrip();
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [407, 904],
    [844, 390],
    [360, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(selected).toHaveText("2… Nc6");
    await assertStrip();
  }
  // Both ends of the strip must still center, even when the track is narrow.
  await selected.press("Home");
  await expect(selected).toHaveText("Start");
  await assertStrip();
  await selected.press("End");
  await expect(selected).toHaveAttribute("data-learn-ply", "9");
  await assertStrip();
  await selected.press("ArrowLeft");
  await expect(selected).toHaveAttribute("data-learn-ply", "8");
  await assertStrip();
});

test("all documented ECO gaps are searchable and new model games share the exact Review and drill position", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await expect(page.locator(".master-game-row")).toHaveCount(38);
  const search = page.getByRole("searchbox", { name: "Search openings" });
  for (const eco of [
    "C57",
    "C25",
    "C30",
    "B70",
    "C02",
    "D53",
    "D58",
    "E20",
    "D85",
    "E15",
    "A57",
    "B12",
  ]) {
    await search.fill(eco);
    await expect(page.locator(".master-game-row")).toHaveCount(1);
    await expect(page.locator(".master-game-row .opening-eco")).toHaveText(eco);
  }
  const filter = page.getByRole("group", { name: "Opening repertoire" });
  await filter.getByRole("button", { name: "White", exact: true }).click();
  await expect(page.getByText("No openings match your search.")).toBeVisible();
  await filter.getByRole("button", { name: "Black", exact: true }).click();
  const row = page.locator(".master-game-row");
  await expect(row).toContainText("Caro–Kann · Advance");
  await row.click();
  const study = page.getByRole("group", {
    name: "Opening study board",
    exact: true,
  });
  const controls = page.getByRole("group", {
    name: "Board controls",
    exact: true,
  });
  await controls.locator("summary").click();
  await page
    .getByRole("button", { name: "Key position: 5… c5", exact: true })
    .click();
  await expect(square(study, "c5")).toHaveAccessibleName("c5 Black p");
  await expect(
    page.getByText("c5 immediately tests the d4 pawn chain."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Model game", exact: true }).click();
  await expect(page.getByRole("link", { name: "Game source" })).toHaveAttribute(
    "href",
    /ZLEcLbcn$/,
  );
  await expect(
    page.getByRole("link", { name: "CC BY-SA 4.0", exact: true }),
  ).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
  await controls.locator("summary").click();
  await page
    .getByRole("button", { name: "Key position: 5… c5", exact: true })
    .click();
  await controls.locator("summary").click();
  await page
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "10");
  await expect(
    page.getByText("Caruana, Fabiano", { exact: true }).first(),
  ).toBeVisible();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Drill", exact: true }).click();
  const drill = page.getByRole("group", { name: "Opening drill board" });
  await page
    .getByRole("group", { name: "Practise as" })
    .getByRole("button", { name: "Black" })
    .click();
  await move(drill, "c7", "c6");
  await expect(square(drill, "d4")).toHaveAccessibleName("d4 White p");
  await move(drill, "d7", "d5");
  await expect(square(drill, "e5")).toHaveAccessibleName("e5 White p");
  await move(drill, "c8", "f5");
  await expect(square(drill, "f3")).toHaveAccessibleName("f3 White n");
  await page.getByRole("button", { name: "Model game", exact: true }).click();
  await controls.locator("summary").click();
  await page
    .getByRole("button", { name: "Play from this position", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(play).toContainText("Caro–Kann · Advance · model after 5… c5");
  const board = play.getByRole("group", { name: "Play board" });
  await expect(square(board, "c5")).toHaveAccessibleName("c5 Black p");
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn");
  await play.getByRole("button", { name: "Back to lesson" }).click();
  await expect(page.locator(".learn-move-chip[aria-current]")).toHaveText(
    "5… c5",
  );
});
