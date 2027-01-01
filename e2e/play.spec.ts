import { openPlayMenu } from "./play-helpers";
import { test, expect, type Page } from "@playwright/test";
import { openMobileTab, clickReviewTool } from "./mobile-helpers";

for (const [piece, symbol] of [
  ["Queen", "q"],
  ["Rook", "r"],
  ["Bishop", "b"],
  ["Knight", "n"],
]) {
  test(`New Game offers ${piece} only after choosing a legal promotion`, async ({
    page,
  }) => {
    await page.goto("/");
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "Import PGN", exact: true }).click();
    await page
      .getByLabel("Game PGN", { exact: true })
      .fill('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. a8=Q+ *');
    await page
      .getByRole("button", { name: "Import game", exact: true })
      .click();
    await openMobileTab(page, "Review");
    await clickReviewTool(page, "Play from this position");
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByRole("button", { name: "Start game", exact: true }).click();
    const picker = play.getByRole("group", { name: "Choose promotion piece" });
    await expect(picker).toHaveCount(0);
    await expect(
      play.getByRole("combobox", { name: "Promote to" }),
    ).toHaveCount(0);
    await play.getByRole("button", { name: "a7 White p", exact: true }).click();
    await play.getByRole("button", { name: "a8 empty", exact: true }).click();
    await expect(picker).toBeVisible();
    await expect(
      play.getByRole("button", { name: "a7 White p", exact: true }),
    ).toHaveCount(1);
    await picker.getByRole("button", { name: piece, exact: true }).click();
    await expect(
      play.getByRole("button", { name: `a8 White ${symbol}`, exact: true }),
    ).toBeVisible();
  });
}

test.describe("elapsed clock lifecycle", () => {
  // The test holds a real request; a cached service-worker response must not bypass it.
  test.use({ serviceWorkers: "block" });
  test("untimed New Game keeps both elapsed clocks after reload with no deadline", async ({
    page,
  }) => {
    const start = Date.parse("2026-12-06T12:00:00Z");
    await page.clock.setFixedTime(start);
    await page.goto("/");
    await openMobileTab(page, "New game");
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByRole("button", { name: "Start game", exact: true }).click();
    const white = play.getByRole("timer", { name: "White clock" });
    const black = play.getByRole("timer", { name: "Black clock" });
    await expect(white).toHaveText("0:00");
    await expect(black).toHaveText("0:00");
    await expect(white).toHaveAttribute("data-running", "true");
    await expect(
      play.getByRole("button", { name: "Saved games", exact: true }),
    ).toBeHidden();
    await expect(
      play.getByRole("button", { name: "Hint", exact: true }),
    ).toBeVisible();
    await page.clock.setFixedTime(start + 610_000);
    await page.reload();
    await openMobileTab(page, "New game");
    await expect(white).toHaveText("10:10");
    await expect(black).toHaveText("0:00");
    await openMobileTab(page, "Learn");
    await expect(play).toBeHidden();
    await page.clock.setFixedTime(start + 1210_000);
    await openMobileTab(page, "New game");
    await expect(white).toHaveText("10:10");
    await expect(black).toHaveText("0:00");
    await expect(play.getByRole("status")).toContainText("Your turn");
    let releaseEngine!: () => void;
    const waitForClock = new Promise<void>((resolve) => {
      releaseEngine = resolve;
    });
    let markEngineRequested!: () => void;
    const engineRequested = new Promise<void>((resolve) => {
      markEngineRequested = resolve;
    });
    await page.route("**/engine/stockfish-19-lite-single.js", async (route) => {
      markEngineRequested();
      await waitForClock;
      // The first search may be cancelled while the game is hidden.
      await route.continue().catch(() => {});
    });
    try {
      await play
        .getByRole("button", { name: "e2 White p", exact: true })
        .click();
      await play.getByRole("button", { name: "e4 empty", exact: true }).click();
      await engineRequested;
      await expect(black).toHaveAttribute("data-running", "true");
      await page.clock.setFixedTime(start + 1213_000);
      await expect(black).toHaveText("0:03");
      await expect(white).toHaveText("10:10");
      await openMobileTab(page, "Learn");
      await expect(play).toBeHidden();
      await page.clock.setFixedTime(start + 1813_000);
      await openMobileTab(page, "New game");
      await expect(black).toHaveText("0:03");
      await expect(white).toHaveText("10:10");
    } finally {
      releaseEngine();
    }
    await expect(white).toHaveAttribute("data-running", "true", {
      timeout: 30000,
    });
    await expect(black).toHaveText("0:03");
    await page.reload();
    await openMobileTab(page, "New game");
    await expect(white).toHaveText("10:10");
    await expect(black).toHaveText("0:03");
  });
});

test("Play later returns to setup and leaves the saved game resumable", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const start = play.getByRole("button", { name: "Start game", exact: true });
  await start.click();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Play later", exact: true }).click();
  await expect(start).toBeVisible();
  await page.reload();
  await openMobileTab(page, "New game");
  await expect(start).toBeVisible();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games", exact: true }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(play.getByRole("timer")).toHaveCount(2);
  await expect(start).toBeHidden();
});

test("offline game clocks pause across app views, hidden pages and saved-game resume", async ({
  page,
}) => {
  const start = Date.parse("2026-12-06T12:00:00Z");
  await page.clock.setFixedTime(start);
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Blitz", exact: true }).click();
  await play
    .getByRole("button", { name: "3 min + 2 sec", exact: true })
    .click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  const white = play.getByRole("timer", { name: "White clock" });
  const black = play.getByRole("timer", { name: "Black clock" });
  await expect(white).toHaveText("3:00");
  await expect(white).toHaveAttribute("data-running", "true");
  await page.clock.setFixedTime(start + 5_000);
  await expect(white).toHaveText("2:55");
  await openMobileTab(page, "Learn");
  await expect(play).toBeHidden();
  await page.clock.setFixedTime(start + 605_000);
  await openMobileTab(page, "New game");
  await expect(white).toHaveAttribute("data-running", "true");
  await expect(white).toHaveText("2:55");
  await expect(black).toHaveText("3:00");

  await page.clock.setFixedTime(start + 609_000);
  await expect(white).toHaveText("2:51");
  // Emulate the browser's lifecycle notification without actually closing Chromium.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(white).not.toHaveAttribute("data-running", "true");
  await page.clock.setFixedTime(start + 1209_000);
  await expect(white).toHaveText("2:51");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(white).toHaveAttribute("data-running", "true");
  await expect(white).toHaveText("2:51");

  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(white).not.toHaveAttribute("data-running", "true");
  await page.clock.setFixedTime(start + 1509_000);
  await page.reload();
  await openMobileTab(page, "New game");
  await expect(white).not.toHaveAttribute("data-running", "true");
  await page.clock.setFixedTime(start + 1550_000);
  await expect(white).toHaveText("2:51");
  await play.getByRole("button", { name: "Resume play" }).click();
  await expect(white).toHaveAttribute("data-running", "true");
  await expect(white).toHaveText("2:51");
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Play later", exact: true }).click();
  await expect(
    play.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
  await page.clock.setFixedTime(start + 1809_000);
  await page.reload();
  await openMobileTab(page, "New game");
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games", exact: true }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(white).toHaveAttribute("data-running", "true");
  await expect(white).toHaveText("2:51");
  await expect(black).toHaveText("3:00");
  await page.clock.setFixedTime(start + 1811_000);
  await expect(white).toHaveText("2:49");
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(
    play.getByLabel("Played moves").getByRole("button").first(),
  ).toHaveText("e4");
  await expect(white).toHaveText("2:51");
});

test("timed New Game switches sides and settles an expired saved game after reload", async ({
  page,
}) => {
  const start = new Date("2026-12-06T12:00:00Z");
  await page.clock.setFixedTime(start);
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(play.getByRole("timer")).toHaveCount(0);
  await play.getByRole("button", { name: "Blitz", exact: true }).click();
  await play
    .getByRole("button", { name: "5 min per side", exact: true })
    .click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  const white = play.getByRole("timer", { name: "White clock" });
  await expect(white).toHaveText("5:00");
  await expect(white).toHaveAttribute("data-running", "true");
  await page.clock.setFixedTime(new Date(start.getTime() + 10_000));
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(/^e4 \S+$/, {
    timeout: 30_000,
  });
  await expect(white).toHaveText("4:50");
  await page.clock.setFixedTime(new Date(start.getTime() + 310_000));
  await page.reload();
  await openMobileTab(page, "New game");
  await expect(play.getByRole("status")).toHaveText(
    "Game over · Time expired · 0-1",
  );
  await expect(white).toHaveText("0:00");
});

test("plays a new game, resumes after reload, exports and ends in the library", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const dialog = page.getByRole("region", { name: "Play chess" });
  const startGame = dialog.getByRole("button", {
    name: "Start game",
    exact: true,
  });
  const liveBoard = dialog.locator('.play-board-panel[data-live="true"]');
  // The setup and live boards share square names. Hold the initial storage
  // open so the test cannot accidentally measure the preview while Start is
  // awaiting a saved session (the race observed in UI run 52561344111).
  await page.evaluate(() => {
    const original = IDBFactory.prototype.open;
    const descriptor = Object.getOwnPropertyDescriptor(
      IDBRequest.prototype,
      "onsuccess",
    )!;
    const control = { waiting: false, release: () => {} };
    const gate = new Promise<void>((resolve) => {
      control.release = resolve;
    });
    (
      window as unknown as { delayedPlayOpen: typeof control }
    ).delayedPlayOpen = control;
    IDBFactory.prototype.open = function (name, version) {
      const request = original.call(this, name, version);
      if (name === "chesslens-play") {
        IDBFactory.prototype.open = original;
        Object.defineProperty(request, "onsuccess", {
          set(handler: (this: IDBRequest, event: Event) => void) {
            descriptor.set!.call(
              request,
              function (this: IDBRequest, event: Event) {
                control.waiting = true;
                void gate.then(() => handler.call(this, event));
              },
            );
          },
        });
      }
      return request;
    };
  });
  try {
    await startGame.click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { delayedPlayOpen: { waiting: boolean } })
              .delayedPlayOpen.waiting,
        ),
      )
      .toBe(true);
    await expect(startGame).toBeDisabled();
    await expect(liveBoard).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: "e4 empty", exact: true }),
    ).toBeVisible();
  } finally {
    await page.evaluate(() =>
      (window as unknown as { delayedPlayOpen: { release: () => void } })
        .delayedPlayOpen.release(),
    );
  }
  await expect(dialog.getByRole("status")).toHaveText(
    "Your turn · Saved on this device",
  );
  await expect(liveBoard).toBeVisible();
  const pawn = dialog.getByRole("button", { name: "e2 White p", exact: true });
  const destination = dialog.getByRole("button", {
    name: "e4 empty",
    exact: true,
  });
  const before = await destination.boundingBox();
  expect(before).not.toBeNull();
  if (test.info().project.use.hasTouch) await pawn.tap();
  else await pawn.click();
  await expect(pawn).toHaveAttribute("aria-pressed", "true");
  expect(await destination.boundingBox()).toEqual(before);
  if (test.info().project.use.hasTouch)
    await destination.tap({ position: { x: 5, y: 5 } });
  else await destination.click({ position: { x: 5, y: 5 } });
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  const moves = await dialog.getByLabel("Played moves").innerText();
  expect(moves.split(" ")).toHaveLength(2);
  const replay = dialog.getByRole("group", { name: "Play controls" });
  const first = replay.getByRole("button", { name: "First", exact: true });
  const live = replay.getByRole("button", { name: "Back to live" });
  await expect(first).toBeHidden();
  await expect(live).toBeHidden();
  for (const name of ["Previous move", "Next move", "Undo turn", "Hint"]) {
    await expect(
      replay.getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    replay.getByLabel("Game actions", { exact: true }),
  ).toBeVisible();
  await replay.getByRole("button", { name: "Previous move" }).click();
  await first.click();
  await expect(pawn).toHaveAttribute("aria-disabled", "true");
  await replay.getByRole("button", { name: "Next move" }).click();
  const firstMove = dialog
    .getByLabel("Played moves")
    .getByRole("button", { name: "e4", exact: true });
  await expect(firstMove).toHaveAttribute("aria-current", "step");
  await expect(dialog.locator('[data-square="e4"]')).toHaveAttribute(
    "data-play-last",
    "destination",
  );
  await live.click();
  await expect(first).toBeHidden();
  await expect(live).toBeHidden();
  await expect(
    replay.getByRole("button", { name: "Next move" }),
  ).toBeDisabled();
  await firstMove.click();
  await expect(firstMove).toHaveAttribute("aria-current", "step");
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText(moves);
  const download = page.waitForEvent("download");
  await openPlayMenu(dialog);
  await dialog.getByRole("button", { name: "Export PGN", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("chesslens-play.pgn");
  await dialog.getByRole("button", { name: "Undo turn", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText("No moves played");
  await dialog.getByRole("button", { name: "e2 White p", exact: true }).click();
  await dialog.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await openPlayMenu(dialog);
  await dialog.getByRole("button", { name: "Resign", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirm resign", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
  await openPlayMenu(dialog);
  await dialog
    .getByRole("button", { name: "Saved games", exact: true })
    .click();
  await openMobileTab(page, "Games");
  await expect(
    page
      .locator("[data-game-id^='play:']")
      .getByRole("button", { name: "Open review", exact: true }),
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
  await expect(
    dialog.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    dialog.getByRole("button", { name: "e4 White p", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Your turn");
  const blackPawn = dialog.getByRole("button", {
    name: "e7 Black p",
    exact: true,
  });
  const target = dialog.getByRole("button", { name: "e5 empty", exact: true });
  if (test.info().project.use.hasTouch) {
    await blackPawn.tap();
    await target.tap();
  } else {
    await blackPawn.press("Enter");
    await target.press("Enter");
  }
  await expect(dialog.getByLabel("Played moves")).toHaveText(/^e5(?:\s|$)/);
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
  const dialog = page.getByRole("region", { name: "Play chess" });
  await dialog.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "Saved on this device",
  );
  await openPlayMenu(dialog);
  await dialog
    .getByRole("button", { name: "Saved games", exact: true })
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
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(dialog.getByLabel("Played moves")).toHaveText("No moves played");
});

test.describe(() => {
  // The worker fetch must go through the gate, not the service worker cache.
  test.use({ serviceWorkers: "block" });

  test("resumes an interrupted engine turn and cancels it when restarting", async ({
    context,
    page,
  }) => {
    let requestCount = 0;
    let releaseEngine!: () => void;
    const engineGate = new Promise<void>((resolve) => {
      releaseEngine = resolve;
    });
    await context.route(
      "**/engine/stockfish-19-lite-single.js",
      async (route) => {
        requestCount += 1;
        await engineGate;
        await route.continue();
      },
    );
    const dialog = page.getByRole("region", { name: "Play chess" });
    const resume = page.getByRole("button", {
      name: "Resume game",
      exact: true,
    });
    try {
      await page.goto("/");
      await openMobileTab(page, "New game");
      await dialog.getByRole("button", { name: "Black", exact: true }).click();
      await dialog
        .getByRole("button", { name: "Start game", exact: true })
        .click();
      await expect(dialog.getByRole("status")).toContainText("Engine thinking");
      await expect.poll(() => requestCount).toBeGreaterThan(0);
      await expect(dialog.getByLabel("Played moves")).toHaveText(
        "No moves played",
      );

      const sessionId = await page.evaluate(() =>
        sessionStorage.getItem("chesslens-active-play"),
      );
      expect(sessionId).toBeTruthy();
      const beforeReload = requestCount;
      await page.reload();
      await expect(dialog.getByRole("status")).toContainText("Paused");
      expect(requestCount).toBe(beforeReload);
      await dialog.getByRole("button", { name: "Resume play" }).click();
      await expect(dialog.getByRole("status")).toContainText("Engine thinking");
      await expect.poll(() => requestCount).toBeGreaterThan(beforeReload);
      await expect(dialog.getByLabel("Played moves")).toHaveText(
        "No moves played",
      );
      await openMobileTab(page, "Games");
      await expect(page.locator(".app")).toHaveAttribute(
        "data-mobile-view",
        "games",
      );
      await expect(
        page.locator("[data-game-id]").filter({ has: resume }),
      ).toHaveAttribute("data-game-id", "play:" + sessionId);
      await expect(resume).toBeVisible();
    } finally {
      releaseEngine();
    }
    await resume.click();
    await expect(dialog.getByRole("status")).toContainText("Your turn", {
      timeout: 30000,
    });
    expect(
      (await dialog.getByLabel("Played moves").innerText()).split(" "),
    ).toHaveLength(1);
    await openPlayMenu(dialog);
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
});

test("reports conflicting saves and preserves the newer stored game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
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
  await openMobileTab(page, "Games");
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
    page.getByRole("heading", { name: "Game setup", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resume game", exact: true }),
  ).toHaveCount(0);
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Black", exact: true }).click();
  await openMobileTab(page, "Games");
  await expect(play).toBeHidden();
  await openMobileTab(page, "New game");
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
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
  await expect(
    play.getByRole("button", { name: "Black", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test.describe(() => {
  // The navigation test holds the real engine before it replies. A cached
  // service-worker response would bypass this gate and race move saving.
  test.use({ serviceWorkers: "block" });

  test("leaving an engine turn cancels it and returning resumes only one reply", async ({
    page,
    context,
  }) => {
    let engineRequested = false;
    let releaseEngine!: () => void;
    const engineGate = new Promise<void>((resolve) => {
      releaseEngine = resolve;
    });
    await context.route(
      "**/engine/stockfish-19-lite-single.js",
      async (route) => {
        engineRequested = true;
        await engineGate;
        await route.continue();
      },
    );
    await page.goto("/");
    await openMobileTab(page, "New game");
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByRole("button", { name: "Black", exact: true }).click();
    try {
      await play
        .getByRole("button", { name: "Start game", exact: true })
        .click();
      await expect(play.getByRole("status")).toContainText("Engine thinking");
      await expect.poll(() => engineRequested).toBe(true);
      await expect(play.getByLabel("Played moves")).toHaveText(
        "No moves played",
      );
      await openMobileTab(page, "More");
      await expect(play).toBeHidden();
    } finally {
      releaseEngine();
    }
    await openMobileTab(page, "New game");
    await expect(play.getByRole("status")).toContainText("Your turn", {
      timeout: 30000,
    });
    expect(
      (await play.getByLabel("Played moves").innerText()).split(" "),
    ).toHaveLength(1);
    await openPlayMenu(play);
    const endGame = play.getByRole("button", { name: "Resign", exact: true });
    const keepPlaying = play.getByRole("button", {
      name: "Keep playing",
      exact: true,
    });
    await endGame.click();
    await expect(keepPlaying).toBeFocused();
    await expect(keepPlaying).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(keepPlaying).toHaveCount(0);
    await expect(
      play.locator("details.play-game-menu > summary"),
    ).toBeFocused();
    await expect(play.getByRole("status")).toContainText("Your turn");
  });
});

test("play workspace fits portrait and landscape widths", async ({ page }) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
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

test("play board stays square and mounted; focused play preserves the engine turn", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const motion: { square: string; transform: string }[] = [];
    const state = window as typeof window & {
      playMotion: typeof motion;
      playWorkers: number;
      playSquare?: Element;
    };
    state.playMotion = motion;
    state.playWorkers = 0;
    const WorkerBase = window.Worker;
    window.Worker = class extends WorkerBase {
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        state.playWorkers++;
      }
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const square = this.closest("[data-square]")?.getAttribute("data-square");
      if (
        this.classList.contains("play-piece-motion") &&
        square &&
        Array.isArray(frames)
      ) {
        motion.push({ square, transform: String(frames[0]?.transform) });
      }
      return animate.call(this, frames, options);
    };
  });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const board = play.getByRole("group", { name: "Play board" });
  const square = (name: string) => board.locator(`[data-square="${name}"]`);
  await expect(board.locator("small")).toHaveCount(0);
  const coordinates = board.locator(".board-coordinate:visible");
  await expect(coordinates).toHaveCount(16);
  await expect(square("e2")).toHaveAccessibleName("e2 White p");
  const setupWidth = (await board.boundingBox())!.width;

  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(square("e2")).toBeEnabled();
  const playingWidth = (await board.boundingBox())!.width;
  expect(playingWidth).toBeGreaterThan(300);
  expect(playingWidth).toBeCloseTo(setupWidth, 0);

  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/engine/stockfish-19-lite-single.js", async (route) => {
    await gate;
    await route.continue();
  });
  const state = () =>
    page.evaluate(() => {
      const w = window as typeof window & {
        playMotion: { square: string; transform: string }[];
        playWorkers: number;
        playSquare?: Element;
      };
      const node = document.querySelector(
        '.play-workspace [data-square="e4"]',
      )!;
      w.playSquare ??= node;
      return {
        motion: w.playMotion,
        workers: w.playWorkers,
        same: w.playSquare === node,
      };
    });
  await state();
  await square("e2").click();
  await expect(square("e2")).toHaveAttribute("aria-pressed", "true");
  await square("e2").click();
  await expect(square("e2")).toHaveAttribute("aria-pressed", "false");
  await square("e2").click();
  await square("e4").click();
  await expect(play.getByRole("status")).toContainText("Engine thinking");
  const thinking = await state();
  expect(thinking.same).toBe(true);
  expect(thinking.motion).toEqual([
    { square: "e4", transform: "translate3d(0%, 200%, 0)" },
  ]);
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Focused play", exact: true }).click();
  await expect(play).toHaveAttribute("data-play-focus", "true");
  await expect(coordinates).toHaveCount(0);
  const exit = play.getByRole("button", {
    name: "Exit focused play",
    exact: true,
  });
  await expect(exit).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "App navigation" }),
  ).toBeHidden();
  await expect(
    play.getByRole("button", { name: "Undo turn", exact: true }),
  ).toBeVisible();
  for (const size of [
    { width: 844, height: 390 },
    { width: 360, height: 640 },
  ]) {
    await page.setViewportSize(size);
    const box = (await square("e4").boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(coordinates).toHaveCount(0);
    await expect(square("e2")).toHaveAccessibleName("e2 empty");
    await exit.click({ trial: true });
  }
  expect((await state()).workers).toBe(thinking.workers);
  release();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  await expect.poll(async () => (await state()).motion.length).toBe(2);
  expect((await state()).same).toBe(true);
  expect((await state()).workers).toBe(thinking.workers);
  await page.keyboard.press("Escape");
  await expect(exit).toBeHidden();
  await expect(coordinates).toHaveCount(16);
  await expect(
    page.getByRole("navigation", { name: "App navigation" }),
  ).toBeVisible();
  expect(
    (await play.getByLabel("Played moves").innerText()).split(" "),
  ).toHaveLength(2);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await square("d2").click();
  await square("d4").click();
  await expect(square("d4")).toHaveAccessibleName("d4 White p");
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  expect((await state()).motion).toHaveLength(2);
});

test("starting practice from expanded Review reveals New game and releases the scroll lock", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  const ply = await page.locator(".app").getAttribute("data-current-ply");
  await clickReviewTool(page, "Expand board");
  await expect(page.locator(".board-section.board-focused")).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe(
    "hidden",
  );
  await clickReviewTool(page, "Play from this position");
  const play = page.getByRole("region", { name: "Play chess" });
  await expect(
    play.getByRole("button", { name: "Start game", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".board-section.board-focused")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await play
    .getByRole("button", { name: "Back to review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", ply!);
});

test("supports strength presets, pointer drag-and-drop, untimed hint, resign, and library delete", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play).toContainText("Casual · Depth 4");

  const board = play.getByRole("group", { name: "Play board" });
  const e2 = await board.locator('[data-square="e2"]').boundingBox();
  const e4 = await board.locator('[data-square="e4"]').boundingBox();
  await page.mouse.move(e2!.x + e2!.width / 2, e2!.y + e2!.height / 2);
  await page.mouse.down();
  await page.mouse.move(e4!.x + e4!.width / 2, e4!.y + e4!.height / 2, {
    steps: 6,
  });
  await page.mouse.up();
  await expect(board.locator('[data-square="e4"]')).toHaveAccessibleName(
    "e4 White p",
  );
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });

  await play.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(play.locator(".play-hint-banner")).toContainText("Hint: try", {
    timeout: 30000,
  });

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
  const lib = page.getByRole("region", { name: "Saved games" });
  await expect(lib.locator("[data-game-id^='play:']")).toHaveCount(1);
  await lib.getByRole("button", { name: "Details" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete game", exact: true }).click();
  await expect(lib.locator("[data-game-id^='play:']")).toHaveCount(0);
});

type TouchPoint = { x: number; y: number };

async function touchStream(
  page: Page,
  from: TouchPoint,
  to: TouchPoint,
  end: "touchEnd" | "touchCancel" = "touchEnd",
) {
  const touch = await page.context().newCDPSession(page);
  try {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [from],
    });
    for (let step = 1; step <= 6; step++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          {
            x: from.x + ((to.x - from.x) * step) / 6,
            y: from.y + ((to.y - from.y) * step) / 6,
          },
        ],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: end,
      touchPoints: [],
    });
  } finally {
    await touch.detach();
  }
}

for (const input of ["pointer", "keyboard"] as const) {
  test(`first ${input} selection works after a rejected pawn drag`, async ({
    page,
  }, info) => {
    await page.goto("/");
    await openMobileTab(page, "New game");
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByRole("button", { name: "Start game", exact: true }).click();
    await openPlayMenu(play);
    await play
      .getByRole("button", { name: "Focused play", exact: true })
      .click();
    const board = play.getByRole("group", { name: "Play board" });
    const square = (name: string) => board.locator(`[data-square="${name}"]`);
    const center = async (name: string) => {
      const box = (await square(name).boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const from = await center("e2");
    const to = await center("e5"); // Illegal three-square pawn advance.
    if (info.project.use.hasTouch) await touchStream(page, from, to);
    else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      await page.mouse.up();
    }
    await expect(square("e2")).toHaveAccessibleName("e2 White p");
    await expect(square("d2")).toHaveAttribute("aria-pressed", "false");

    const activate = async (name: string) => {
      if (input === "keyboard") await square(name).press("Enter");
      else if (info.project.name === "mobile") await square(name).tap();
      else await square(name).click();
    };
    await activate("d2");
    await expect(square("d2")).toHaveAttribute("aria-pressed", "true");
    await expect(square("d4")).toHaveClass(/\bstudy-legal-target\b/);
    await activate("d4");
    await expect(play.getByLabel("Played moves")).toContainText("d4");
  });
}

test.describe("touch-enabled Focused Play", () => {
  test.use({ hasTouch: true, viewport: { width: 407, height: 904 } });
  test("recovers after touch cancellation and release outside the board", async ({
    page,
  }) => {
    await page.goto("/");
    await openMobileTab(page, "New game");
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByRole("button", { name: "Casual", exact: true }).click();
    await play.getByRole("button", { name: "Start game", exact: true }).click();
    await openPlayMenu(play);
    await play.getByRole("button", { name: "Focused play", exact: true }).tap();
    const board = play.getByRole("group", { name: "Play board" });
    const square = (name: string) => board.locator(`[data-square="${name}"]`);
    const moves = play.getByLabel("Played moves");
    const center = async (name: string) => {
      const box = (await square(name).boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const from = await center("e2");
    const e5 = await center("e5");
    const bounds = (await board.boundingBox())!;
    const outside = { x: from.x, y: bounds.y - 4 };

    for (const [gesture, destination, end] of [
      ["cancel", e5, "touchCancel"],
      ["release outside", outside, "touchEnd"],
    ] as const) {
      await test.step(gesture, async () => {
        await touchStream(page, from, destination, end);
        await expect(square("e2")).toHaveAccessibleName("e2 White p");
        await expect(square("e4")).toHaveAccessibleName("e4 empty");
        await square("d2").tap();
        await expect(square("d2")).toHaveAttribute("aria-pressed", "true");
        await expect(square("d4")).toHaveClass(/\bstudy-legal-target\b/);
        await square("d2").tap();
        await expect(square("d2")).toHaveAttribute("aria-pressed", "false");
      });
    }

    const d2 = await center("d2");
    await touchStream(page, d2, { x: d2.x + 3, y: d2.y + 3 });
    await expect(square("d2")).toHaveAttribute("aria-pressed", "true");
    await square("d4").tap();
    await expect(moves).toHaveText(/^d4 \S+$/);
    await square("c2").tap();
    await expect(square("c2")).toHaveAttribute("aria-pressed", "true");
    await square("c4").tap();
    await expect(moves).toHaveText(/^d4 \S+ c4 \S+$/);
  });
});

test("Start game receives the tap from direct setup and from Games with a selected opponent", async ({
  page,
}) => {
  // A phone opening the dev server over HTTP has getRandomValues, but no randomUUID.
  await page.addInitScript(() => {
    Object.defineProperty(Crypto.prototype, "randomUUID", { value: undefined });
  });
  const touch = test.info().project.use.hasTouch;
  if (touch) await page.setViewportSize({ width: 407, height: 904 });
  await page.goto("/");
  for (const route of ["direct", "games"]) {
    if (route === "direct") await openMobileTab(page, "New game");
    else {
      await openMobileTab(page, "Games");
      await page
        .getByRole("region", { name: "Saved games" })
        .getByRole("button", { name: "New game", exact: true })
        .click();
    }
    const play = page.getByRole("region", { name: "Play chess" });
    await play.getByLabel("Opponent engine").selectOption("lozza-12.1-hce");
    const start = play.getByRole("button", { name: "Start game", exact: true });
    await start.scrollIntoViewIfNeeded();
    expect(
      await start.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        );
      }),
    ).toBe(true);
    if (touch) await start.tap();
    else await start.click();
    await expect(play.getByRole("status")).toContainText(
      "Saved on this device",
    );
    await expect(play.locator(".play-player").first()).toContainText("Lozza");
    await openPlayMenu(play);
    await play
      .getByRole("button", { name: "Saved games", exact: true })
      .click();
    await expect(page.locator("[data-game-id^='play:']")).toHaveCount(
      route === "direct" ? 1 : 2,
    );
  }
});

test("classical reader restores and resumes exact clocks while exposing the compatible preset", async ({
  page,
}, info) => {
  const { newPlaySession, pausePlayClocks } =
    await import("../src/playStorage");
  const { readFile } = await import("node:fs/promises");
  const now = Date.parse("2026-12-29T12:00:00Z");
  await page.clock.setFixedTime(now);
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const classicalCategory = play.getByRole("button", {
    name: "Classical",
    exact: true,
  });
  await classicalCategory.click();
  await expect(classicalCategory).toHaveAttribute("aria-pressed", "true");
  await expect(
    play.getByRole("button", { name: "60 min + 30 sec", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await play.getByRole("button", { name: "Blitz", exact: true }).click();
  await play
    .getByRole("button", { name: "5 min per side", exact: true })
    .click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Saved on this device");
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const backup = async () => {
    const download = page.waitForEvent("download");
    await panel
      .getByRole("button", { name: "Download full backup", exact: true })
      .click();
    return JSON.parse(await readFile((await (await download).path())!, "utf8"));
  };
  const before = await backup();
  expect(before.playSessions).toHaveLength(1);
  const legacy = before.playSessions[0];
  expect(legacy.clock.initialMs).toBe(300_000);
  const raw = newPlaySession(
    undefined,
    "w",
    undefined,
    3_600_000,
    30_000,
    "casual",
  );
  const classical = {
    ...pausePlayClocks(raw, raw.clock!.startedAt!),
    createdAt: now - 1,
    updatedAt: now - 1,
    title: "Classical compatibility fixture",
  };
  const upload = (fixture: unknown) =>
    panel.getByLabel("Choose backup JSON").setInputFiles({
      name: "synthetic-classical.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(fixture)),
    });
  await upload({
    ...before,
    playSessions: [
      legacy,
      { ...classical, clock: { ...classical.clock!, incrementMs: 29_999 } },
    ],
  });
  await expect(panel.getByRole("alert")).toContainText("Invalid play clock");
  await expect(
    panel.getByRole("button", {
      name: "Merge backup into this device",
      exact: true,
    }),
  ).toHaveCount(0);
  await upload({ ...before, playSessions: [legacy, classical] });
  await expect(panel.getByLabel("Restore preview")).toContainText(
    "2 played sessions",
  );
  await backup(); // safety backup before merge
  await panel
    .getByRole("button", { name: "Merge backup into this device", exact: true })
    .click();
  await expect(panel).toContainText("Restore complete");
  const merged = await backup();
  expect(merged.playSessions).toHaveLength(2);
  expect(
    merged.playSessions.find((p: { id: string }) => p.id === legacy.id),
  ).toEqual(legacy);
  const restored = merged.playSessions.find(
    (p: { id: string }) => p.id === classical.id,
  );
  expect(restored.clock).toEqual(classical.clock);
  expect(restored.moves).toEqual([]);
  const resume = async () => {
    await openMobileTab(page, "Games");
    await page.getByRole("button", { name: "ChessLens", exact: true }).click();
    await page
      .locator(`[data-game-id="play:${classical.id}"]`)
      .getByRole("button", { name: "Resume game", exact: true })
      .click();
    await expect(play.getByRole("status")).toContainText("Your turn");
  };
  await resume();
  const white = play.getByRole("timer", { name: "White clock" });
  const black = play.getByRole("timer", { name: "Black clock" });
  await expect(white).toHaveText("60:00");
  await expect(black).toHaveText("60:00");
  if (info.project.name === "mobile") {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      for (const clock of [white, black]) {
        const b = await clock.boundingBox();
        expect(b).not.toBeNull();
        expect(b!.x).toBeGreaterThanOrEqual(0);
        expect(b!.x + b!.width).toBeLessThanOrEqual(width + 1);
        expect(
          await clock.evaluate((e) => e.scrollWidth <= e.clientWidth),
        ).toBe(true);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.clock.setFixedTime(now + 5000);
  await expect(white).toHaveText("59:55");
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(/^e4 \S+$/, {
    timeout: 30000,
  });
  await expect(white).toHaveText("60:25");
  await expect(black).toHaveText("60:30");
  const line = await play.getByLabel("Played moves").innerText();
  await openMobileTab(page, "Learn");
  await page.clock.setFixedTime(now + 305_000);
  await page.reload();
  await resume();
  await expect(white).toHaveText("60:25");
  await expect(black).toHaveText("60:30");
  await expect(play.getByLabel("Played moves")).toHaveText(line);
  const pgnDownload = page.waitForEvent("download");
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Export PGN", exact: true }).click();
  expect(await readFile((await (await pgnDownload).path())!, "utf8")).toContain(
    '[TimeControl "3600+30"]',
  );
  await openMobileTab(page, "Settings");
  const after = await backup();
  const saved = after.playSessions.find(
    (p: { id: string }) => p.id === classical.id,
  );
  expect(saved.clock).toMatchObject({
    initialMs: 3_600_000,
    incrementMs: 30_000,
    remaining: { w: 3_625_000, b: 3_630_000 },
    startedAt: null,
  });
  expect(saved.moves).toHaveLength(2);
  expect(
    after.playSessions.find((p: { id: string }) => p.id === legacy.id),
  ).toEqual(legacy);
});

test("New Game directly starts and persists the classical preset", async ({
  page,
}) => {
  const now = Date.UTC(2026, 11, 29, 12);
  await page.clock.setFixedTime(now);
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await button("Classical").click();
  await expect(button("60 min + 30 sec")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button("White").click();
  await button("Start game").click();
  await expect(play.getByRole("status")).toContainText("Saved on this device");
  const white = play.getByRole("timer", { name: "White clock" });
  const black = play.getByRole("timer", { name: "Black clock" });
  await expect(white).toHaveText("60:00");
  await expect(black).toHaveText("60:00");
  await page.clock.setFixedTime(now + 5000);
  await expect(white).toHaveText("59:55");
  await openMobileTab(page, "Learn");
  await page.clock.setFixedTime(now + 305000);
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn");
  await expect(white).toHaveText("59:55");
  await expect(black).toHaveText("60:00");
  const pgn = page.waitForEvent("download");
  await openPlayMenu(play);
  await button("Export PGN").click();
  const { readFile } = await import("node:fs/promises");
  expect(await readFile((await (await pgn).path())!, "utf8")).toContain(
    '[TimeControl "3600+30"]',
  );
});

test("timeout draw reader restores both colours and preserves legacy wins and PGNs", async ({
  page,
}, info) => {
  const { newPlaySession, advancePlay, settlePlayTimeout, playPgn } =
    await import("../src/playStorage");
  const { readFile } = await import("node:fs/promises");
  const now = Date.UTC(2027, 0, 1, 12);
  await page.clock.setFixedTime(now);
  await page.goto("/");
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const backup = async () => {
    const download = page.waitForEvent("download");
    await panel
      .getByRole("button", { name: "Download full backup", exact: true })
      .click();
    return JSON.parse(await readFile((await (await download).path())!, "utf8"));
  };
  const before = await backup();
  const make = (
    fen: string,
    side: "w" | "b",
    move: string,
    title: string,
    id: string,
  ) => {
    const start = newPlaySession(fen, side, undefined, 180_000, 2_000);
    const moved = advancePlay(start, move, start.clock!.startedAt! + 1000);
    const expired = settlePlayTimeout(moved, moved.clock!.startedAt! + 180_000);
    return {
      ...expired,
      title,
      id,
      createdAt: now - 200_000,
      updatedAt: now - 1,
    };
  };
  const black = make(
    "r3k3/8/8/8/8/8/8/4K3 w - - 0 1",
    "w",
    "e1e2",
    "Black clock draw fixture",
    "ng06-black",
  );
  const white = make(
    "4k3/8/8/8/8/8/8/R3K3 b - - 0 1",
    "b",
    "e8e7",
    "White clock draw fixture",
    "ng06-white",
  );
  const draws = [black, white];
  expect(draws.map((game) => game.result)).toEqual(["1/2-1/2", "1/2-1/2"]);
  const legacy = {
    ...black,
    id: "ng06-legacy",
    title: "Legacy clock win fixture",
    result: "1-0",
  };
  const control = make(
    "r3k3/8/8/8/8/8/8/4K3 b - - 0 1",
    "b",
    "a8a7",
    "Bare king flagged fixture",
    "ng06-control",
  );
  const upload = (playSessions: unknown[]) =>
    panel.getByLabel("Choose backup JSON").setInputFiles({
      name: "synthetic-clock-draw.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...before, playSessions })),
    });
  await upload([...draws, legacy, { ...control, result: "1/2-1/2" }]);
  await expect(panel.getByRole("alert")).toContainText(
    "Invalid timeout result",
  );
  await expect(
    panel.getByRole("button", {
      name: "Merge backup into this device",
      exact: true,
    }),
  ).toHaveCount(0);
  expect((await backup()).playSessions).toEqual(before.playSessions);

  const fixtures = [...draws, legacy, control];
  await upload(fixtures);
  await expect(panel.getByLabel("Restore preview")).toContainText(
    "4 played sessions",
  );
  await backup();
  await panel
    .getByRole("button", { name: "Merge backup into this device", exact: true })
    .click();
  await expect(panel).toContainText("Restore complete");
  const stored = (await backup()).playSessions;
  for (const fixture of fixtures) {
    expect(stored.find((p: { id: string }) => p.id === fixture.id)).toEqual({
      ...fixture,
      revision: fixture.revision + 1,
    });
  }
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "ChessLens", exact: true }).click();
  const phoneLayouts = [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 407, height: 904 },
    { width: 844, height: 390 },
  ];
  for (const [i, fixture] of fixtures.entries()) {
    if (info.project.name === "mobile") await page.setViewportSize(phoneLayouts[i]);
    const row = page.locator(`[data-game-id="play:${fixture.id}"]`);
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Details", exact: true }).click();
    const details = page.getByRole("dialog", { name: "Game details" });
    await expect(
      details.getByText(fixture.result, { exact: true }),
    ).toBeVisible();
    await expect(
      details.getByText("Time expired", { exact: true }),
    ).toBeVisible();
    await expect(details.getByText("Draw agreed", { exact: true })).toHaveCount(
      0,
    );
    const download = page.waitForEvent("download");
    await details
      .getByRole("button", { name: "Export PGN", exact: true })
      .click();
    const pgn = await readFile((await (await download).path())!, "utf8");
    expect(pgn).toBe(playPgn(fixture));
    expect(pgn).toContain('[Termination "time forfeit"]');
    await details
      .getByRole("button", { name: "Close Game details", exact: true })
      .click();
  }
  if (info.project.name === "mobile")
    await page.setViewportSize(phoneLayouts[1]);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await openMobileTab(page, "Settings");
  expect((await backup()).playSessions).toEqual(stored);
});

test.describe("live bare-king clock adjudication", () => {
  test.use({ serviceWorkers: "block" });

  test("resumed player and engine flag falls persist draws with exact Review positions", async ({
    page,
  }, info) => {
    const { newPlaySession, advancePlay, pausePlayClocks, playPgn } =
      await import("../src/playStorage");
    const { readFile } = await import("node:fs/promises");
    const now = Date.UTC(2027, 0, 1, 12);
    await page.clock.install({ time: now });
    await page.goto("/");
    await openMobileTab(page, "Settings");
    const panel = page.getByRole("region", { name: "Backup and restore" });
    const backup = async () => {
      const download = page.waitForEvent("download");
      await panel
        .getByRole("button", { name: "Download full backup", exact: true })
        .click();
      return JSON.parse(
        await readFile((await (await download).path())!, "utf8"),
      );
    };
    const before = await backup();
    const make = (fen: string, flag: "w" | "b", move: string, id: string) => {
      const start = newPlaySession(fen, "w", undefined, 180_000, 2_000);
      const moved = advancePlay(start, move, start.clock!.startedAt! + 1000);
      const stopped = pausePlayClocks(moved, moved.clock!.startedAt!);
      return {
        ...stopped,
        id,
        title: id,
        createdAt: now - 200_000,
        updatedAt: now - 1,
        clock: {
          ...stopped.clock!,
          remaining: { ...stopped.clock!.remaining, [flag]: 30_000 },
        },
      };
    };
    const fixtures = [
      {
        game: make(
          "4k3/8/8/8/8/8/8/R3K3 b - - 0 1",
          "w",
          "e8e7",
          "ng07-player",
        ),
        flag: "White",
        san: "Ke7",
        square: "e7",
        label: "e7 Black k",
      },
      {
        game: make(
          "r3k3/8/8/8/8/8/8/4K3 w - - 0 1",
          "b",
          "e1e2",
          "ng07-engine",
        ),
        flag: "Black",
        san: "Ke2",
        square: "e2",
        label: "e2 White k",
      },
    ] as const;
    await panel.getByLabel("Choose backup JSON").setInputFiles({
      name: "synthetic-live-clocks.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          ...before,
          playSessions: fixtures.map(({ game }) => game),
        }),
      ),
    });
    await expect(panel.getByLabel("Restore preview")).toContainText(
      "2 played sessions",
    );
    await backup();
    await panel
      .getByRole("button", {
        name: "Merge backup into this device",
        exact: true,
      })
      .click();
    await expect(panel).toContainText("Restore complete");

    const games = async () => {
      await openMobileTab(page, "Games");
      await page
        .getByRole("button", { name: "ChessLens", exact: true })
        .click();
    };
    const play = page.getByRole("region", { name: "Play chess" });
    for (const [i, fixture] of fixtures.entries()) {
      if (info.project.name === "mobile")
        await page.setViewportSize(
          i === 0 ? { width: 360, height: 640 } : { width: 407, height: 904 },
        );
      await games();
      let releaseEngine!: () => void;
      let requested!: () => void;
      const held = new Promise<void>((resolve) => {
        releaseEngine = resolve;
      });
      const seen = new Promise<void>((resolve) => {
        requested = resolve;
      });
      if (fixture.flag === "Black") {
        await page.route(
          "**/engine/stockfish-19-lite-single.js",
          async (route) => {
            requested();
            await held;
            await route.continue().catch(() => {});
          },
        );
      }
      try {
        await page
          .locator(`[data-game-id="play:${fixture.game.id}"]`)
          .getByRole("button", { name: "Resume game", exact: true })
          .click();
        await expect(play.getByRole("status")).toContainText(
          fixture.flag === "White" ? "Your turn" : "Engine thinking…",
        );
        const clock = play.getByRole("timer", {
          name: fixture.flag + " clock",
        });
        await expect(clock).toHaveAttribute("data-running", "true");
        await expect(play.getByLabel("Played moves")).toHaveText(fixture.san);
        if (fixture.flag === "Black") await seen;
        await page.clock.fastForward(31_000);
        await expect(play.getByRole("status")).toHaveText(
          "Game over · Time expired · 1/2-1/2",
        );
        await expect(clock).toHaveText("0:00");
        await expect(clock).not.toHaveAttribute("data-running", "true");
        await expect(play.getByLabel("Played moves")).toHaveText(fixture.san);
      } finally {
        releaseEngine();
      }
      // Let the cancelled engine request unwind; it must not append a reply.
      if (fixture.flag === "Black") {
        await page.unroute("**/engine/stockfish-19-lite-single.js");
        await page.clock.fastForward(1000);
        await expect(play.getByRole("status")).toHaveText(
          "Game over · Time expired · 1/2-1/2",
        );
        await expect(play.getByLabel("Played moves")).toHaveText(fixture.san);
      }
    }

    await openMobileTab(page, "Settings");
    const completed = (await backup()).playSessions;
    for (const { game, flag } of fixtures) {
      const stored = completed.find((p: { id: string }) => p.id === game.id);
      expect(stored).toMatchObject({
        id: game.id,
        moves: game.moves,
        status: "completed",
        result: "1/2-1/2",
        endedBy: "timeout",
        clock: {
          startedAt: null,
          remaining: { [flag === "White" ? "w" : "b"]: 0 },
        },
      });
    }
    // Downloading the backup scrolls Settings down. A reload at that
    // offset can restore scroll after revealAppDock has sampled its initial
    // state, hiding the dock just before the click (Pages 53174021543).
    // Return to the top as a user would, then reload at the final portrait
    // size. Do not disable auto-hide or force the navigation click.
    const gamesTab = page
      .getByRole("navigation", { name: "App navigation" })
      .getByRole("button", { name: "Games", exact: true });
    if (info.project.name === "mobile") {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: "instant" }),
      );
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await expect(gamesTab).toBeInViewport({ ratio: 1 });
    }
    await page.reload();
    if (info.project.name === "mobile") {
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await expect(gamesTab).toBeInViewport({ ratio: 1 });
    }
    for (const [i, fixture] of fixtures.entries()) {
      if (i === 1 && info.project.name === "mobile")
        await page.setViewportSize({ width: 844, height: 390 });
      await games();
      const row = page.locator(`[data-game-id="play:${fixture.game.id}"]`);
      await row.getByRole("button", { name: "Details", exact: true }).click();
      const details = page.getByRole("dialog", { name: "Game details" });
      await expect(details.getByText("1/2-1/2", { exact: true })).toBeVisible();
      await expect(
        details.getByText("Time expired", { exact: true }),
      ).toBeVisible();
      const download = page.waitForEvent("download");
      await details
        .getByRole("button", { name: "Export PGN", exact: true })
        .click();
      const pgn = await readFile((await (await download).path())!, "utf8");
      expect(pgn).toBe(
        playPgn(
          completed.find((p: { id: string }) => p.id === fixture.game.id),
        ),
      );
      expect(pgn).toContain('[Termination "time forfeit"]');
      await details
        .getByRole("button", { name: "Close Game details", exact: true })
        .click();
      await row
        .getByRole("button", { name: "Open review", exact: true })
        .click();
      const app = page.locator(".app");
      await expect(app).toHaveAttribute("data-mobile-view", "review");
      await expect(app).toHaveAttribute("data-current-ply", "0");
      await page
        .getByRole("button", { name: "Next move", exact: true })
        .click();
      await expect(app).toHaveAttribute("data-current-ply", "1");
      await expect(
        app.locator(`[data-square="${fixture.square}"]:visible`),
      ).toHaveAttribute("aria-label", fixture.label);
      await expect(
        page.getByRole("button", { name: "Next move", exact: true }),
      ).toBeDisabled();
    }
    if (info.project.name === "mobile")
      await page.setViewportSize({ width: 390, height: 844 });
    await openMobileTab(page, "Settings");
    expect((await backup()).playSessions).toEqual(completed);
  });
});
