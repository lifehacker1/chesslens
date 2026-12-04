import { test, expect } from "@playwright/test";
import { openMobileTab, clickReviewTool } from "./mobile-helpers";

test("plays a new game, resumes after reload, exports and ends in the library", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const dialog = page.getByRole("region", { name: "Play chess" });
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await dialog.getByRole("button", { name: "e2 White p", exact: true }).click();
  await dialog.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  const moves = await dialog.getByLabel("Played moves").innerText();
  expect(moves.split(" ")).toHaveLength(2);
  await page.reload();
  await openMobileTab(page, "New game");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText(moves);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Export PGN", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("chesslens-play.pgn");
  await dialog.getByRole("button", { name: "Undo turn", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText("No moves played");
  await dialog.getByRole("button", { name: "e2 White p", exact: true }).click();
  await dialog.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await dialog.getByText("Game actions", { exact: true }).click();
  await dialog.getByRole("button", { name: "End game", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirm end game", exact: true })
    .click();
  await expect(dialog.getByRole("status")).toHaveText("Game ended");
  await dialog
    .getByRole("button", { name: "All play games", exact: true })
    .click();
  await openMobileTab(page, "New game");
  await expect(
    page.getByRole("button", { name: "Open played game", exact: true }),
  ).toBeVisible();
});

test("starts at the displayed position and returns to the unchanged review", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  const ply = await page.locator(".app").getAttribute("data-current-ply");
  await clickReviewTool(page, "Play from this position");
  const dialog = page.getByRole("region", { name: "Play chess" });
  await expect(dialog.getByLabel("Play as")).toHaveValue("b");
  await expect(
    dialog.getByRole("button", { name: "e4 White p", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn");
  await page.keyboard.press("ArrowRight");
  await dialog
    .getByRole("button", { name: "Back to review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", ply!);
});

test("backs up and restores a played session without overwriting local progress", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const dialog = page.getByRole("region", { name: "Play chess" });
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "Saved on this device",
  );
  await dialog
    .getByRole("button", { name: "All play games", exact: true })
    .click();
  await openMobileTab(page, "Settings");
  const backup = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await backup
    .getByRole("button", { name: "Download full backup", exact: true })
    .click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks),
    data = JSON.parse(bytes.toString());
  expect(data.playSessions).toHaveLength(1);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase("chesslens-play");
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await backup.getByLabel("Choose backup JSON").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(backup.getByLabel("Restore preview")).toContainText(
    "1 played sessions",
  );
  await backup
    .getByRole("button", { name: "Download full backup", exact: true })
    .click();
  await backup
    .getByRole("button", { name: "Merge backup into this device", exact: true })
    .click();
  await expect(backup).toContainText("Restore complete");
  // An older/different copy with the same ID must not replace local progress.
  data.playSessions[0].moves = ["e2e4"];
  await backup.getByLabel("Choose backup JSON").setInputFiles({
    name: "duplicate.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await backup
    .getByRole("button", { name: "Download full backup", exact: true })
    .click();
  await backup
    .getByRole("button", { name: "Merge backup into this device", exact: true })
    .click();
  await expect(backup).toContainText("Restore complete");
  await openMobileTab(page, "New game");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText("No moves played");
});

test("resumes an interrupted engine turn and cancels it when restarting", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const dialog = page.getByRole("region", { name: "Play chess" });
  await dialog.getByLabel("Play as").selectOption("b");
  await page.route("**/engine/stockfish-19-lite-single.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Engine thinking");
  await page.reload();
  await openMobileTab(page, "New game");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  expect(
    (await dialog.getByLabel("Played moves").innerText()).split(" "),
  ).toHaveLength(1);
  await dialog.getByText("Game actions", { exact: true }).click();
  await dialog
    .getByRole("button", {
      name: "Restart from starting position",
      exact: true,
    })
    .click();
  await dialog
    .getByRole("button", { name: "Confirm restart", exact: true })
    .click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  expect(
    (await dialog.getByLabel("Played moves").innerText()).split(" "),
  ).toHaveLength(1);
  await page.screenshot({
    path: `test-results/play-${test.info().project.name}.png`,
    fullPage: true,
  });
});

test("reports conflicting saves and preserves the newer stored game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const dialog = page.getByRole("region", { name: "Play chess" });
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "Saved on this device",
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("chesslens-play", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("sessions", "readwrite"),
            store = tx.objectStore("sessions");
          const get = store.getAll();
          get.onsuccess = () =>
            store.put({
              ...get.result[0],
              revision: get.result[0].revision + 1,
              moves: ["d2d4"],
            });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await dialog.getByRole("button", { name: "e2 White p", exact: true }).click();
  await dialog.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "changed in another tab",
  );
  await expect(dialog.getByRole("status")).toContainText("Not saved");
  await dialog
    .getByRole("button", { name: "Leave without unsaved changes" })
    .click();
  await openMobileTab(page, "New game");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await expect(dialog.getByLabel("Played moves")).toHaveText(/^d4 /);
});

test("new game is a stable destination and More keeps secondary screens reachable", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await expect(
    page.getByRole("heading", { name: "New game", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resume game", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByLabel("Play as").selectOption("b");
  await openMobileTab(page, "Games");
  await expect(play).toBeHidden();
  await openMobileTab(page, "New game");
  await expect(play.getByLabel("Play as")).toHaveValue("b");
  await expect(
    play.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
  await openMobileTab(page, "Settings");
  await expect(
    page
      .getByRole("navigation", { name: "App navigation" })
      .getByRole("button", { name: "More", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await openMobileTab(page, "New game");
  await expect(play.getByLabel("Play as")).toHaveValue("b");
});

test("leaving an engine turn cancels it and returning resumes only one reply", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByLabel("Play as").selectOption("b");
  await page.route("**/engine/stockfish-19-lite-single.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Engine thinking");
  await openMobileTab(page, "More");
  await expect(play).toBeHidden();
  await openMobileTab(page, "New game");
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  expect(
    (await play.getByLabel("Played moves").innerText()).split(" "),
  ).toHaveLength(1);
  await play.getByText("Game actions", { exact: true }).click();
  await play.getByRole("button", { name: "End game", exact: true }).click();
  await play.getByRole("button", { name: "Keep playing", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn");
});

test("play workspace fits portrait and landscape widths", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  for (const size of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const board = await page
      .getByRole("group", { name: "Play board" })
      .boundingBox();
    expect(board!.width).toBeGreaterThan(200);
    await expect(
      page
        .getByRole("navigation", { name: "App navigation" })
        .getByRole("button", { name: "New game", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `test-results/play-${size.width}-${test.info().project.name}.png`,
      fullPage: true,
    });
  }
  await page.screenshot({
    path: `test-results/play-workspace-${test.info().project.name}.png`,
    fullPage: true,
  });
});
