import { expect, test, type Locator } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("Learn Home lists each activity once and resumes the current opening checkpoint", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  const activities = page.getByRole("navigation", {
    name: "Learning activities",
  });
  await expect(activities.getByRole("button")).toHaveCount(5);
  for (const name of ["Move coach", "Practice", "Openings", "Endgames", "Master Games"]) {
    await expect(page.locator(".learn-home").getByRole("button", { name, exact: true })).toHaveCount(1);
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
  await page.getByLabel("Jump to key position").selectOption("5");
  await expect(page.getByRole("button", { name: "Back to Learn" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "All openings" }).click();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  const resume = page.getByRole("region", { name: "Continue opening lesson" });
  await expect(
    resume.getByRole("heading", { name: "Italian Game" }),
  ).toBeVisible();
  await resume.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByText("3. Bc4 · 5/9 plies", { exact: true }),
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
  await page.getByLabel("Jump to key position").selectOption("5");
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
  await replay.getByRole("button", { name: "Last", exact: true }).click();
  await expect(
    page.getByText("25. Rxh7+ · 49/49 plies", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Jump to key position").selectOption("5");
  await page
    .getByRole("button", { name: "Play the position against Stockfish" })
    .click();

  const play = page.getByRole("region", { name: "Play chess" });
  const board = play.getByRole("group", { name: "Play board" });
  await expect(square(board, "c4")).toHaveAccessibleName("c4 White b");
  await expect(play.getByLabel("Play as")).toHaveValue("b");
  await play.getByLabel("Opponent strength").selectOption({ index: 0 });
  await play.getByLabel("Time control").selectOption({ index: 1 });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByText(/Your turn.*Saved on this device/)).toBeVisible();
  await move(board, "f8", "c5");
  await expect(play.getByLabel("Played moves")).toContainText("Bc5");
  await expect(play.getByText(/Your turn.*Saved on this device/)).toBeVisible();
  await play.getByRole("button", { name: "Back to Master Openings" }).click();
  await expect(
    page.getByText("3. Bc4 · 5/49 plies", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Study line", exact: true }).click();
  await expect(
    page.getByText("3. Bc4 · 5/9 plies", { exact: true }),
  ).toBeVisible();
});

test("drills both colours, supports deviations, and recovers the previous active game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  const playBoard = play.getByRole("group", { name: "Play board" });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await move(playBoard, "d2", "d4");
  await expect(play.getByLabel("Played moves")).not.toBeEmpty();

  await play
    .getByRole("button", { name: "Practice an opening", exact: true })
    .click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await page.getByRole("button", { name: "Drill", exact: true }).click();
  const drill = page.getByRole("group", { name: "Opening drill board" });
  await move(drill, "e2", "e4");
  await expect(square(drill, "e5")).toHaveAccessibleName("e5 Black p");
  await page.getByLabel("Practise as").selectOption("b");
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
  await expect(play.getByLabel("Play as")).toHaveValue("b");
  await play.getByRole("button", { name: "All play games" }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(square(playBoard, "d4")).toHaveAccessibleName("d4 White p");
  await play
    .getByRole("button", { name: "Practice an opening", exact: true })
    .click();
  await expect(page.getByText(/Nf6 is legal and leaves/)).toBeVisible();
});
