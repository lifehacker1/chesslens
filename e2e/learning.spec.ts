import { test, expect } from "@playwright/test";
import {
  explainReviewMove,
  clickReviewTool,
  openMobileTab,
} from "./mobile-helpers";

test("Learn from Review preserves the move through comparison and returns to Review", async ({
  page,
}) => {
  await page.goto("/");
  const next = page.getByRole("button", { name: "Next move", exact: true });
  await next.click();
  await next.click();
  await clickReviewTool(page, "Explain move");
  await expect(page.locator(".learn-move-chip[aria-current]")).toHaveAttribute(
    "data-learn-ply",
    "2",
  );
  await page.getByRole("button", { name: "Compare moves" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Compare variations" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Back to Explain move" }).click();
  await expect(page.locator(".learn-move-chip[aria-current]")).toHaveAttribute(
    "data-learn-ply",
    "2",
  );
  await page
    .getByRole("button", { name: "Back to Review", exact: true })
    .click();
  await expect(next).toBeVisible();
});
test("learn: compare roots, retry hidden solution, persist practice and lessons", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill('[White "Learner"]\n[Black "Partner"]\n\n1. e4 e5 2. Nf3 Nc6 *');
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await openMobileTab(page, "Learn");
  await explainReviewMove(page);
  await expect(
    page.getByRole("heading", { name: "Explain move", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Compare moves" }).click();
  const own = page.getByRole("group", {
      name: "Your move position",
      exact: true,
    }),
    best = page.getByRole("group", {
      name: "Engine recommendation position",
      exact: true,
    });
  const ownStart = await own
    .getByRole("button")
    .evaluateAll((es) => es.map((e) => e.getAttribute("aria-label")));
  const picker = page.getByRole("group", { name: "Comparison line" });
  const compact = await picker.isVisible();
  const ownWidth = (await own.boundingBox())?.width;
  if (compact) {
    await picker.getByRole("button", { name: "Engine line" }).click();
    expect((await best.boundingBox())?.width).toBe(ownWidth);
  }
  expect(ownStart).toEqual(
    await best
      .getByRole("button")
      .evaluateAll((es) => es.map((e) => e.getAttribute("aria-label"))),
  );
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(best.locator(".last")).toHaveCount(2);
  if (compact) await picker.getByRole("button", { name: "Your move" }).click();
  await expect(own.locator(".last")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Reset comparison", exact: true })
    .click();
  await page.screenshot({
    path: testInfo.outputPath("learn.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Back to Explain move" }).click();
  await page
    .getByRole("button", { name: "Retry this position", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reveal solution", exact: true }),
  ).toBeVisible();
  const practiceControls = page.getByRole("group", {
    name: "Board controls",
    exact: true,
  });
  await practiceControls.locator("summary").click();
  await expect(
    practiceControls.getByRole("button", {
      name: "Open in Game Review",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    practiceControls.getByRole("button", { name: "Next move", exact: true }),
  ).toHaveCount(0);
  await expect(
    practiceControls.getByRole("button", { name: "Flip board", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("group", { name: "Exercise timer" }).getByRole("button"),
  ).toHaveCount(5);
  await expect(page.getByText(/Saved solution:/)).toHaveCount(0);
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(page.getByText(/Hint: consider the piece/)).toBeVisible();
  await page
    .getByRole("button", { name: "Reveal solution", exact: true })
    .click();
  await expect(
    page.locator(".learn-board-panel").getByText(/1 attempts/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to practice list" }).click();
  await page.getByLabel("Due now only").check();
  const start = page.getByRole("button", {
    name: "Start practice",
    exact: true,
  });
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Find a better move" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Back to practice list" }).click();
  await expect(page.getByLabel("Due now only")).toBeChecked();
  await expect(start).toBeFocused();
  await page.getByRole("button", { name: "Start 3-min warmup" }).click();
  await expect(page.getByRole("button", { name: "End warmup" })).toBeVisible();
  await page.getByRole("button", { name: "End warmup" }).click();
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Practice from your games" })
      .getByText(/1 attempt\b/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to Learn" }).click();
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await page.getByRole("button", { name: /Take the opposition/ }).click();
  const study = page.getByRole("group", {
    name: "Study position",
    exact: true,
  });
  await study.getByRole("button", { name: "e3 White k", exact: true }).click();
  await study.getByRole("button", { name: "e4 empty", exact: true }).click();
  await page.getByRole("button", { name: "Back to Endgames" }).click();
  await expect(
    page.getByText("1 of 31 lessons completed on this device."),
  ).toBeVisible();
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await expect(
    page.getByText("1 of 31 lessons completed on this device."),
  ).toBeVisible();
});

test("learning storage failure preserves future-version data", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".app").waitFor();
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("chesslens-learning", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const db = r.result;
        const t = db.transaction("data", "readwrite");
        t.objectStore("data").put(
          { version: 99, puzzles: [], completed: [] },
          "current",
        );
        t.oncomplete = () => {
          db.close();
          resolve();
        };
      };
    });
  });
  await openMobileTab(page, "Learn");
  await expect(
    page.getByRole("alert").filter({ hasText: "Unsupported learning data" }),
  ).toBeVisible();
  await explainReviewMove(page);
  await expect(
    page.getByRole("button", {
      name: "Save for practice",
      includeHidden: true,
      exact: true,
    }),
  ).toBeDisabled();
  const version = await page.evaluate(
    async () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open("chesslens-learning", 1);
        r.onsuccess = () => {
          const db = r.result;
          const q = db.transaction("data").objectStore("data").get("current");
          q.onsuccess = () => {
            db.close();
            resolve(q.result.version);
          };
        };
      }),
  );
  expect(version).toBe(99);
});

test("saved games dashboard isolates the selected player", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill('[White "Learner"]\n[Black "Partner"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await openMobileTab(page, "Games");
  await expect(page.locator(".saved-game-card").first()).toBeVisible();
  await expect(page.locator(".saved-game-card.is-current")).toBeVisible();
  await openMobileTab(page, "My Patterns");
  const dashboard = page.getByRole("region", {
    name: "Personal weakness dashboard",
  });
  await expect(
    dashboard.getByText(/2 analysed moves across 1 games/),
  ).toBeVisible();
  await dashboard.getByLabel("Dashboard player").selectOption("Partner");
  await expect(
    dashboard.getByText(/2 analysed moves across 1 games/),
  ).toBeVisible();
  await expect(dashboard.getByText("0 / 2", { exact: true })).toBeVisible();
});

test("practice verifies an unlisted legal alternative with the real engine", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page.getByLabel("Game PGN", { exact: true }).fill("1. e4 e5 *");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await openMobileTab(page, "Learn");
  await explainReviewMove(page);
  await page
    .getByRole("button", { name: "Retry this position", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reveal solution", exact: true }),
  ).toBeVisible();
  const candidate = await page.evaluate(
    async () =>
      new Promise<string>((resolve) => {
        const r = indexedDB.open("chesslens-learning", 1);
        r.onsuccess = () => {
          const db = r.result;
          const q = db.transaction("data").objectStore("data").get("current");
          q.onsuccess = () => {
            const p = q.result.puzzles[0];
            const known = [
              p.before.best,
              ...(p.before.lines || []).map((e: { best: string }) => e.best),
            ];
            resolve(
              [
                "a2a3",
                "b2b3",
                "c2c3",
                "d2d3",
                "e2e3",
                "f2f3",
                "g2g3",
                "h2h3",
              ].find((m) => !known.includes(m))!,
            );
            db.close();
          };
        };
      }),
  );
  const board = page.getByRole("group", {
    name: "Study position",
    exact: true,
  });
  await board
    .getByRole("button", {
      name: `${candidate.slice(0, 2)} White p`,
      exact: true,
    })
    .click();
  await board
    .getByRole("button", {
      name: `${candidate.slice(2, 4)} empty`,
      exact: true,
    })
    .click();
  await expect(
    page.getByText(/It is unverified, not marked wrong/),
  ).toBeVisible();
  await expect(page.getByText(/Hint: consider/)).toHaveCount(0);
  await page.getByRole("button", { name: /Verify this move with/ }).click();
  await expect(
    page.getByText(/Engine verified:|The new engine check prefers/),
  ).toBeVisible({ timeout: 30000 });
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
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "0");
});

test("learn 2.0 master games guess-the-move and play-vs-stockfish bridge work end-to-end", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Start 3-min warmup", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Grand Masters", exact: true })
    .click();
  await page
    .getByRole("button", { name: /Paul Morphy · Opera Game \(1858\)/ })
    .click();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
    exact: true,
  });
  await expect(
    page.getByRole("group", { name: "Exercise timer" }).getByRole("button"),
  ).toHaveCount(5);
  await board.getByRole("button", { name: "c3 White n", exact: true }).click();
  await board.getByRole("button", { name: "b5 Black p", exact: true }).click();
  await expect(page.getByText(/Correct — 10\. Nxb5!/)).toBeVisible();
  await page.getByRole("button", { name: "Replay full game" }).click();
  await page.getByRole("button", { name: "Back to challenge" }).click();
  await expect(board).toBeVisible();
  await page
    .getByRole("button", { name: "Next turning point", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Play chess" })
      .getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
});

test("Learn lists activities and position practice returns to the selected Explain move", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByLabel("Review speed", { exact: true })
    .selectOption("battery");
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill('[White "Learner"]\n[Black "Partner"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    page.getByText("Analysis complete", { exact: true }),
  ).toBeVisible({ timeout: 30000 });

  await openMobileTab(page, "Learn");
  await expect(
    page
      .getByRole("navigation", { name: "Learning activities" })
      .getByRole("button"),
  ).toHaveCount(9);
  await openMobileTab(page, "Review");
  await clickReviewTool(page, "Last position");
  await explainReviewMove(page);

  // Move Coach renders its own Coached move board with edge-only coordinates (16 labels: 8 ranks + 8 files, not 64).
  const coachedBoard = page.getByRole("group", {
    name: "Coached move board",
    exact: true,
  });
  await expect(coachedBoard).toBeVisible();
  await expect(coachedBoard.locator(".board-coordinate")).toHaveCount(16);
  await expect(page.locator(".study-promotion")).toHaveCount(0);

  // Return from Stockfish setup to the same coached move.
  await page
    .getByRole("button", { name: "Previous move", exact: true })
    .click();
  await page.getByText("More options", { exact: true }).click();
  const activePlyValue = (await page
    .locator(".learn-move-chip[aria-current]")
    .getAttribute("data-learn-ply"))!;
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(
    play.getByRole("heading", { name: "Position practice" }),
  ).toBeVisible();
  await expect(play).toContainText("Explain move · before");
  await play
    .getByRole("button", { name: "Back to Explain move", exact: true })
    .click();
  await expect(page.locator(".learn-move-chip[aria-current]")).toHaveAttribute(
    "data-learn-ply",
    activePlyValue,
  );
});

test("corrected endgames reject losing moves, resume a drawing alternative, and finish the stalemate", async ({
  page,
}) => {
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  const study = page.getByRole("group", {
    name: "Study position",
    exact: true,
  });
  const square = (name: string) => study.locator(`[data-square="${name}"]`);
  async function move(from: string, to: string) {
    await square(from).click();
    await square(to).click();
  }
  async function select(name: RegExp) {
    await page.getByRole("button", { name }).click();
    await expect(study).toBeVisible();
  }
  const status = page.getByRole("status").filter({
    hasText: /Try another legal move|Your opponent replied|Objective achieved/,
  });
  await select(/Rule of the square/);
  await move("e4", "d4");
  await expect(status).toContainText("Try another legal move");
  await expect(square("e4")).toHaveAccessibleName("e4 Black k");
  await move("e4", "d5");
  await expect(status).toContainText("Your opponent replied");
  await expect(square("d5")).toHaveAccessibleName("d5 Black k");
  await expect(square("a6")).toHaveAccessibleName("a6 White p");
  await page.getByRole("button", { name: "Back to Endgames" }).click();

  await select(/Philidor switch/);
  await move("b6", "b1");
  await expect(status).toContainText("Try another legal move");
  await expect(square("b6")).toHaveAccessibleName("b6 Black r");
  await move("b6", "b3");
  await expect(status).toContainText("Your opponent replied");
  await expect(square("b3")).toHaveAccessibleName("b3 Black r");
  await expect(square("h8")).toHaveAccessibleName("h8 White r");
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(square("b3")).toHaveAccessibleName("b3 Black r");
  await expect(square("h8")).toHaveAccessibleName("h8 White r");
  await move("e8", "e7");
  await expect(status).toContainText("Objective achieved");
  await expect(square("e7")).toHaveAccessibleName("e7 Black k");
  await page.getByRole("button", { name: "Back to Endgames" }).click();

  await select(/Stalemate corner/);
  await move("b1", "a1");
  await expect(status).toContainText("Objective achieved");
  await expect(square("a1")).toHaveAccessibleName("a1 Black k");
  await expect(square("c2")).toHaveAccessibleName("c2 White q");
  await expect(page.locator(".learn-turn:visible")).toHaveText(
    "Stalemate · Completed ✓",
  );
  await expect(
    page.getByRole("button", { name: "Play vs Stockfish", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Back to Endgames" }).click();

  await select(/Lucena play-out/);
  for (const size of [
    { width: 360, height: 640 },
    { width: 407, height: 904 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(size.width);
    const box = await study.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
  }
  await expect(square("g7")).toHaveAccessibleName("g7 Black k");
  for (const [from, to] of [
    ["d8", "c7"],
    ["c7", "d6"],
    ["d6", "c6"],
    ["c6", "d5"],
    ["h4", "d4"],
    ["d5", "d4"],
    ["d7", "d8"],
  ])
    await move(from, to);
  await page
    .getByRole("group", { name: "Choose promotion piece" })
    .getByRole("button", { name: "Queen", exact: true })
    .click();
  await expect(status).toContainText("Objective achieved");
  await expect(square("d8")).toHaveAccessibleName("d8 White q");
  await page.getByRole("button", { name: "Back to Endgames" }).click();
  await expect(
    page.getByText("3 of 31 lessons completed on this device."),
  ).toBeVisible();
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await expect(
    page.getByText("3 of 31 lessons completed on this device."),
  ).toBeVisible();
});

test("winning triangulation follows the shortest triangle, preserves return position and labels the final turn", async ({
  page,
}) => {
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await page
    .getByRole("button", { name: /Winning king triangulation/ })
    .click();
  const board = page.getByRole("group", {
    name: "Study position",
    exact: true,
  });
  const square = (name: string) => board.locator(`[data-square="${name}"]`);
  async function move(from: string, to: string) {
    await square(from).click();
    await square(to).click();
  }
  const turn = page.locator(".learn-turn:visible");
  const hint = page.getByRole("button", { name: "Lesson hint", exact: true });
  await expect(turn).toHaveText("White to move");
  await move("g5", "f5");
  await expect(
    page.getByRole("status").filter({ hasText: "draws against best defence" }),
  ).toBeVisible();
  await expect(square("g5")).toHaveAccessibleName("g5 White k");
  await expect(turn).not.toContainText("Completed");
  await hint.click();
  await expect(
    page.getByText("Start the triangle by moving to h5.", { exact: true }),
  ).toBeVisible();
  await move("g5", "h5");
  await expect(square("h8")).toHaveAccessibleName("h8 Black k");
  await expect(
    page.getByText("Start the triangle by moving to h5.", { exact: true }),
  ).toHaveCount(0);
  await hint.click();
  await expect(
    page.getByText("Move diagonally back to g4, keeping the win.", {
      exact: true,
    }),
  ).toBeVisible();
  // Kg5 is a winning but longer line, not a false chess error.
  await move("h5", "g5");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Other legal king moves still win" }),
  ).toBeVisible();
  await expect(square("h5")).toHaveAccessibleName("h5 White k");
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(square("h5")).toHaveAccessibleName("h5 White k");
  await expect(square("h8")).toHaveAccessibleName("h8 Black k");
  await move("h5", "g4");
  await expect(square("h7")).toHaveAccessibleName("h7 Black k");
  await expect(turn).toHaveText("White to move");
  await hint.click();
  await expect(
    page.getByText(/Return to g5. The pieces are back/),
  ).toBeVisible();
  await move("g4", "g5");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Same piece placement, Black to move" }),
  ).toBeVisible();
  await expect(turn).toHaveText("Black to move · Completed ✓");
  await expect(square("g5")).toHaveAccessibleName("g5 White k");
  await expect(square("h7")).toHaveAccessibleName("h7 Black k");
  await expect(square("f6")).toHaveAccessibleName("f6 White p");
  await expect(square("f7")).toHaveAccessibleName("f7 Black p");
  await expect(square("h4")).toHaveAccessibleName("h4 White p");
  await expect(hint).toBeDisabled();
  for (const size of [
    { width: 360, height: 640 },
    { width: 407, height: 904 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(size.width);
    const box = await board.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
  }
  await page
    .getByRole("button", { name: "Play vs Stockfish", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await expect(turn).toHaveText("Black to move · Completed ✓");
  await expect(square("g5")).toHaveAccessibleName("g5 White k");
  await page
    .getByRole("button", { name: "Restart lesson", exact: true })
    .click();
  await expect(turn).toHaveText("White to move · Completed ✓");
  await expect(hint).toBeEnabled();
  await page.getByRole("button", { name: "Back to Endgames" }).click();
  await expect(
    page.getByText("1 of 31 lessons completed on this device."),
  ).toBeVisible();
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Endgames", exact: true }).click();
  await expect(
    page.getByText("1 of 31 lessons completed on this device."),
  ).toBeVisible();
});
