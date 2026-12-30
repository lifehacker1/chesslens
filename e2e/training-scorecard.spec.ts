import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { scorecardPairs } from "../src/scorecardPositions";
import { openMobileTab } from "./mobile-helpers";

async function openScorecard(page: Page) {
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: /Training scorecard/ })
    .click();
}

test("scorecard keeps first decisions and restores them on a clean profile", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.clock.install();
  await page.goto("/");
  const reviewSummary = page
    .getByRole("group", { name: "Move navigation" })
    .locator("summary");
  const menuStyle = (el: Element) => {
    const css = getComputedStyle(el);
    return [css.borderRadius, css.backgroundColor, css.minHeight];
  };
  const expectedMenu = await reviewSummary.evaluate(menuStyle);
  await openScorecard(page);
  const start = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const board = page.getByRole("group", { name: "Scorecard board" });
  const timer = page.getByRole("timer", { name: "Time remaining" });
  const play = async (uci: string) => {
    await board.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
    await board.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
    if (uci[4]) {
      const promotion = {
        q: "Queen",
        r: "Rook",
        b: "Bishop",
        n: "Knight",
      } as const;
      await page
        .getByRole("button", {
          name: promotion[uci[4] as keyof typeof promotion],
          exact: true,
        })
        .click();
    }
  };
  await expect(board).toHaveCount(0);
  await start("Start first check");
  await expect(board).toBeVisible();
  const controls = page.getByRole("group", { name: "Board controls" });
  const menu = controls.locator("summary");
  await expect.poll(() => menu.evaluate(menuStyle)).toEqual(expectedMenu);
  await menu.click();
  await expect(
    controls.getByRole("button", { name: "Flip board" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /open in review|hint/i }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.clock.fastForward(30000);
  await page.reload();
  await openScorecard(page);
  await expect(timer).toContainText(/[0-6]\d?s remaining/);
  expect(Number((await timer.innerText()).split("s")[0])).toBeLessThanOrEqual(
    60,
  );
  await play(scorecardPairs[0].before.accepted[0]);
  await start("Start next position");
  await expect(board).toBeVisible();
  await page.clock.fastForward(91000);
  await start("Start next position");
  await play(scorecardPairs[2].before.accepted[0]);
  await expect(
    page.getByRole("heading", { name: "First check complete" }),
  ).toBeVisible();
  const actions = page.getByRole("group", { name: "Assessment actions" });
  await expect(
    actions.getByRole("button", { name: "Practise rook endings" }),
  ).toHaveClass(/\bprimary\b/);
  await expect(
    actions.getByRole("button", {
      name: "Start second check without practice",
    }),
  ).not.toHaveClass(/\bprimary\b/);
  await start("Practise rook endings");
  await expect(
    page.getByRole("button", { name: "Endgame", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await start("Open training scorecard");
  await start("Start second check without practice");
  for (const [i, pair] of scorecardPairs.entries()) {
    if (i) await start("Start next position");
    await play(pair.after.accepted[0]);
  }
  await expect(
    page.getByRole("heading", { name: "First-move results" }),
  ).toBeVisible();
  await expect(page.getByText(/Before:.*2\/3/)).toContainText("1 timeout");
  await expect(page.getByText(/After:.*3\/3/)).toContainText("0 timeouts");
  const overview = page.locator(".assessment-overview");
  await overview.locator("summary").click();
  await expect(overview).toContainText("Before 2/3 · After 3/3");
  await expect(overview).toContainText("Next assessment: Check evasion");
  await overview.locator("summary").click();

  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const bytes = await readFile((await (await download).path())!);
  const data = JSON.parse(bytes.toString("utf8"));
  expect(data.scorecardAttempts).toHaveLength(6);
  expect(
    data.scorecardAttempts.filter(
      (record: { result: { kind: string } }) =>
        record.result.kind === "timeout",
    ),
  ).toHaveLength(1);

  const context = await browser.newContext({
    viewport: page.viewportSize()!,
    isMobile: info.project.name === "mobile",
  });
  try {
    const target = await context.newPage();
    await target.goto("/");
    await openMobileTab(target, "Settings");
    const restore = target.getByRole("region", { name: "Backup and restore" });
    await restore.getByLabel("Choose backup JSON").setInputFiles({
      name: "scorecard.json",
      mimeType: "application/json",
      buffer: bytes,
    });
    const safety = target.waitForEvent("download");
    await restore.getByRole("button", { name: "Download full backup" }).click();
    await safety;
    await restore
      .getByRole("button", { name: "Merge backup into this device" })
      .click();
    await expect(restore).toContainText("Restore complete");
    await openScorecard(target);
    await expect(target.getByText(/Before:.*2\/3/)).toContainText("1 timeout");
    await expect(target.getByText(/After:.*3\/3/)).toContainText("0 timeouts");
  } finally {
    await context.close();
  }
});

test("check-evasion track measures fresh first decisions and only counts actual coaching solves between forms", async ({
  page,
  browser,
}, info) => {
  const { questionsForTrack } = await import("../src/scorecardTracks");
  const questions = questionsForTrack("check-evasion-v1");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install();
  await page.goto("/");
  await openScorecard(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Check evasion").click();
  const board = page.getByRole("group", { name: "Scorecard board" });
  const coach = page.getByRole("group", {
    name: "Master game challenge board",
  });
  const move = async (target: typeof board, uci: string) => {
    await target.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
    await target.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
  };
  await button("Start first check").click();
  await expect(board).toBeVisible();
  await expect(page.getByText("Review the decisions")).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Assessment track" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /hint|open in game review|reveal/i }),
  ).toHaveCount(0);
  if (info.project.name === "mobile") {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const b = await board.boundingBox();
      expect(b!.width).toBeGreaterThan(160);
      expect(Math.abs(b!.height - b!.width)).toBeLessThan(2);
      const controls = page.getByRole("group", { name: "Board controls" });
      const dock = page.getByRole("navigation", { name: "App navigation" });
      if (height >= 640) {
        await expect(dock).toBeVisible();
        expect(
          (await controls.boundingBox())!.y +
            (await controls.boundingBox())!.height,
        ).toBeLessThanOrEqual((await dock.boundingBox())!.y + 1);
      } else {
        expect(b!.height).toBeLessThanOrEqual(height - 110);
      }
      await expect(
        page.getByRole("timer", { name: "Time remaining" }),
      ).toBeVisible();
    }
    await page.setViewportSize({ width: 360, height: 640 });
  }
  // Wrong first legal decision persists; solve the other two, with a reload.
  await move(board, "e1e2");
  await button("Start next position").click();
  await page.clock.fastForward(25000);
  await page.reload();
  await openScorecard(page);
  await expect(
    page.getByRole("heading", { name: "Check evasion", exact: true }),
  ).toBeVisible();
  expect(
    parseInt(await page.getByRole("timer").innerText()),
  ).toBeLessThanOrEqual(65);
  await move(board, questions[1].accepted[0]);
  await button("Start next position").click();
  await move(board, questions[2].accepted[0]);
  await expect(
    page.getByText("0/2 coached positions solved since the first check."),
  ).toBeVisible();
  await expect(page.getByText("Review the decisions")).toHaveCount(0);
  // A revealed solution alone must not count as a solve.
  await button("Practise Anand vs Nie").click();
  await button("Reveal master move").click();
  await button("Back to training scorecard").click();
  await expect(
    page.getByText("0/2 coached positions solved since the first check."),
  ).toBeVisible();
  await button("Practise Anand vs Nie").click();
  await move(coach, "d2c3");
  await expect(page.getByText(/Correct — 22/)).toBeVisible();
  await button("Back to training scorecard").click();
  await expect(
    page.getByText("1/2 coached positions solved since the first check."),
  ).toBeVisible();
  await button("Practise Erigaisi vs Anand").click();
  await button("Master hint").click();
  await move(coach, "f8d6");
  await expect(page.getByText(/Correct — 16/)).toBeVisible();
  await button("Back to training scorecard").click();
  await expect(
    page.getByText("2/2 coached positions solved since the first check."),
  ).toBeVisible();
  await expect(button("Start second check")).toHaveClass(/\bprimary\b/);
  await button("Start second check").click();
  for (const [index, q] of questions.slice(3).entries()) {
    if (index) await button("Start next position").click();
    await move(board, q.accepted[0]);
  }
  await expect(page.getByText(/Before:.*2\/3/)).toBeVisible();
  await expect(page.getByText(/After:.*3\/3/)).toBeVisible();
  await expect(
    page.getByText(
      /2\/2 coaching positions solved between checks; 1 solved without a hint/,
    ),
  ).toBeVisible();
  await page.getByText("Review the decisions", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Source game" })).toHaveCount(6);
  await expect(
    page.getByText(/With gxf3, \.\.\.Bd4 creates further pressure/),
  ).toBeVisible();
  await expect(
    page.getByText(/Both king moves allow Nxe8, losing at least the exchange/),
  ).toBeVisible();
  // Existing scorecard remains an independent fresh track.
  await button("Rook endings").click();
  await expect(button("Start first check")).toBeVisible();
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const bytes = await readFile((await (await download).path())!);
  const data = JSON.parse(bytes.toString("utf8"));
  expect(data.learning.completed).toEqual([]);
  expect(
    data.scorecardAttempts.map((a: { positionId: string }) => a.positionId),
  ).toEqual(questions.map((q) => q.id));
  expect(
    data.coachCompletions.map((e: { outcome: string }) => e.outcome),
  ).toEqual(["revealed", "solved", "assisted"]);
  const context = await browser.newContext({
    viewport: page.viewportSize()!,
    isMobile: info.project.name === "mobile",
  });
  try {
    const target = await context.newPage();
    await target.goto("/");
    await openMobileTab(target, "Settings");
    const restore = target.getByRole("region", { name: "Backup and restore" });
    const upload = () =>
      restore.getByLabel("Choose backup JSON").setInputFiles({
        name: "coached.json",
        mimeType: "application/json",
        buffer: bytes,
      });
    await upload();
    const safety = target.waitForEvent("download");
    await restore.getByRole("button", { name: "Download full backup" }).click();
    await safety;
    await restore
      .getByRole("button", { name: "Merge backup into this device" })
      .click();
    await expect(restore).toContainText("Restore complete");
    await openScorecard(target);
    await target
      .getByRole("button", { name: "Check evasion", exact: true })
      .click();
    await expect(
      target.getByText(
        /2\/2 coaching positions solved between checks; 1 solved without a hint/,
      ),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("timed conversion uses fixed saved play and preserves an unfinished attempt", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openScorecard(page);
  await page.getByRole("button", { name: "Conversion", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Timed rook conversion" }),
  ).toBeVisible();
  const tabs = page
    .getByRole("group", { name: "Assessment track" })
    .getByRole("button");
  for (const width of [360, 390, 407]) {
    await page.setViewportSize({ width, height: 844 });
    const boxes = await tabs.evaluateAll((nodes) =>
      nodes.map((el) => ({
        top: el.getBoundingClientRect().top,
        height: el.getBoundingClientRect().height,
      })),
    );
    expect(boxes).toHaveLength(4);
    expect(new Set(boxes.map((b) => b.top)).size).toBe(2);
    expect(boxes[0].top).toBe(boxes[1].top);
    expect(boxes[2].top).toBe(boxes[3].top);
    expect(boxes.every((b) => b.height >= 44)).toBeTruthy();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page
    .getByRole("button", { name: "Start first check", exact: true })
    .click();
  await expect(page.getByRole("timer", { name: "White clock" })).toBeVisible();
  await expect(page.getByRole("timer", { name: "White clock" })).toContainText(
    /4:5\d|5:00/,
  );
  await page.getByLabel("Game actions").click();
  await expect(
    page.getByRole("button", { name: "Restart from starting position" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Review this game" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Hint", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Back to training scorecard" })
    .click();
  await expect(
    page.getByRole("button", { name: "Resume first check" }),
  ).toBeVisible();
  await page.reload();
  await openScorecard(page);
  await page.getByRole("button", { name: "Conversion", exact: true }).click();
  await page.getByRole("button", { name: "Resume first check" }).click();
  await page.getByLabel("Game actions").click();
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("button", { name: "Confirm resign" }).click();
  await expect(page.getByText(/Game over · Resigned/)).toBeVisible();
  await page
    .getByRole("button", { name: "Back to training scorecard" })
    .click();
  await expect(page.getByText("Resigned", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Practise Lucena" }).click();
  await expect(
    page.getByText("Lucena play-out · Shelter under the bridge", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Return to training scorecard", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Start second check" }).click();
  await expect(page.getByRole("timer", { name: "White clock" })).toBeVisible();
  await expect(page.getByRole("timer", { name: "White clock" })).toContainText(
    /4:5\d|5:00/,
  );
});

test("timed rook defence starts as Black, resumes and returns to Philidor practice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openScorecard(page);
  const select = () =>
    page.getByRole("button", { name: "Rook defence", exact: true }).click();
  await select();
  await expect(
    page.getByRole("heading", { name: "Timed rook defence" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start second check" }),
  ).toHaveCount(0);
  const tabs = page
    .getByRole("group", { name: "Assessment track" })
    .getByRole("button");
  for (const [width, height, rows] of [
    [360, 640, 2],
    [390, 844, 2],
    [407, 904, 2],
    [844, 390, 1],
  ]) {
    await page.setViewportSize({ width, height });
    const boxes = await tabs.evaluateAll((nodes) =>
      nodes.map((el) => ({
        top: el.getBoundingClientRect().top,
        height: el.getBoundingClientRect().height,
        width: el.getBoundingClientRect().width,
      })),
    );
    expect(boxes).toHaveLength(4);
    expect(new Set(boxes.map((b) => b.top)).size).toBe(rows);
    expect(boxes.every((b) => b.height >= 44 && b.width >= 44)).toBeTruthy();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (width === 360) {
      const start = await page
        .getByRole("button", { name: "Start first check", exact: true })
        .boundingBox();
      const dock = await page
        .getByRole("navigation", { name: "App navigation" })
        .boundingBox();
      expect(start).not.toBeNull();
      expect(dock).not.toBeNull();
      expect(start!.y + start!.height).toBeLessThanOrEqual(dock!.y);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Start first check", exact: true })
    .click();
  const board = page.getByRole("group", { name: "Play board" });
  const blackClock = page.getByRole("timer", { name: "Black clock" });
  await expect(blackClock).toContainText(/4:5\d|5:00/);
  await expect(board.locator('[data-square="b6"]')).toHaveAccessibleName(
    /Black r$/,
  );
  await page.getByLabel("Game actions").click();
  for (const name of [
    "Restart from starting position",
    "Review this game",
    "Hint",
    "Offer draw",
  ]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await page.keyboard.press("Escape");
  await board.locator('[data-square="b6"]').click();
  await board.locator('[data-square="a6"]').click();
  await expect(board.locator('[data-square="a6"]')).toHaveAccessibleName(
    /Black r$/,
  );
  await expect(
    page.getByRole("button", { name: "Back to training scorecard" }),
  ).toBeEnabled({ timeout: 20000 });
  await page
    .getByRole("button", { name: "Back to training scorecard" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Timed rook defence" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resume first check" }),
  ).toBeVisible();
  await page.reload();
  await openScorecard(page);
  await select();
  await page.getByRole("button", { name: "Resume first check" }).click();
  await expect(board.locator('[data-square="a6"]')).toHaveAccessibleName(
    /Black r$/,
  );
  // Resume may still be working on the opponent reply. Verify the committed reply
  // before testing the user-turn resignation, not an in-flight engine race.
  await expect(
    page.getByText(/Your turn(?: · Check)? · Saved on this device/),
  ).toBeVisible({ timeout: 20000 });
  await page.getByLabel("Game actions").click();
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("button", { name: "Confirm resign" }).click();
  await expect(page.getByText(/Game over · Resigned/)).toBeVisible();
  await page
    .getByRole("button", { name: "Back to training scorecard" })
    .click();
  await expect(page.getByText("Resigned", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Practise Philidor" }).click();
  await expect(
    page.getByText("Philidor switch · Rear checks from rank two", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Return to training scorecard", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("heading", { name: "Timed rook defence" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start second check" }).click();
  await expect(blackClock).toContainText(/4:5\d|5:00/);
  await expect(board.locator('[data-square="c6"]')).toHaveAccessibleName(
    /Black r$/,
  );
});

test("timed assessment backup preserves board outcomes and distinguishes flags and agreed draws", async ({
  page,
  browser,
}, info) => {
  const { conversionForms, newConversion, defenceForms, newDefence } =
    await import("../src/conversionAssessment");
  const { validatePlay } = await import("../src/playStorage");
  const before = newConversion(conversionForms[0]),
    after = newConversion(conversionForms[1]);
  const defenceBefore = newDefence(defenceForms[0]),
    defenceAfter = newDefence(defenceForms[1]);
  const rows = [
    validatePlay({
      ...before,
      revision: 1,
      status: "completed",
      result: "1-0",
      updatedAt: before.createdAt + 1000,
      moves: [
        "g1g7",
        "f7f6",
        "d8c7",
        "a2a1",
        "d7d8q",
        "f6f5",
        "d8g5",
        "f5e6",
        "g7e7",
      ],
    }),
    validatePlay({
      ...after,
      revision: 1,
      status: "completed",
      result: "1-0",
      endedBy: "timeout",
      createdAt: before.createdAt + 2000,
      updatedAt: before.createdAt + 302000,
      moves: ["h1h4"],
      clock: {
        ...after.clock!,
        remaining: { w: 299000, b: 0 },
        startedAt: null,
      },
    }),
    validatePlay({
      ...defenceBefore,
      revision: 1,
      status: "completed",
      result: "1/2-1/2",
      updatedAt: defenceBefore.createdAt + 1000,
      moves: ["b6a6", "h1h2", "a6b6", "h2h1", "b6a6", "h1h2", "a6b6", "h2h1"],
    }),
    validatePlay({
      ...defenceAfter,
      revision: 1,
      status: "completed",
      result: "1/2-1/2",
      endedBy: "draw",
      createdAt: defenceBefore.createdAt + 2000,
      updatedAt: defenceBefore.createdAt + 3000,
    }),
  ];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async (records) => {
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play");
      r.onupgradeneeded = () =>
        r.result.createObjectStore("sessions", { keyPath: "id" });
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const db = r.result,
          tx = db.transaction("sessions", "readwrite");
        for (const row of records) tx.objectStore("sessions").put(row);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }, rows);
  await openScorecard(page);
  await page.getByRole("button", { name: "Conversion", exact: true }).click();
  await expect(page.getByText("Converted", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Opponent flagged · not converted", { exact: true }),
  ).toBeVisible();
  await openMobileTab(page, "Settings");
  const backup = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await backup.getByRole("button", { name: "Download full backup" }).click();
  const bytes = await readFile((await (await download).path())!);
  const saved = JSON.parse(bytes.toString("utf8")).playSessions;
  expect(saved.map((r: { id: string }) => r.id).sort()).toEqual(
    rows.map((r) => r.id).sort(),
  );
  for (const row of rows) {
    const stored = saved.find((r: { id: string }) => r.id === row.id);
    expect(stored).toMatchObject({
      startingFen: row.startingFen,
      moves: row.moves,
      status: row.status,
      result: row.result,
      practiceSource: row.practiceSource,
      clock: row.clock,
      options: row.options,
    });
    expect(stored.endedBy).toBe(row.endedBy);
  }
  const context = await browser.newContext({
    viewport: page.viewportSize()!,
    isMobile: info.project.name === "mobile",
  });
  try {
    const target = await context.newPage();
    await target.goto("/");
    await openMobileTab(target, "Settings");
    const restore = target.getByRole("region", { name: "Backup and restore" });
    await restore.getByLabel("Choose backup JSON").setInputFiles({
      name: "conversion.json",
      mimeType: "application/json",
      buffer: bytes,
    });
    const safety = target.waitForEvent("download");
    await restore.getByRole("button", { name: "Download full backup" }).click();
    await safety;
    await restore
      .getByRole("button", { name: "Merge backup into this device" })
      .click();
    await expect(restore).toContainText("Restore complete");
    await openScorecard(target);
    await target
      .getByRole("button", { name: "Conversion", exact: true })
      .click();
    await expect(target.getByText("Converted", { exact: true })).toBeVisible();
    await expect(
      target.getByText("Opponent flagged · not converted", { exact: true }),
    ).toBeVisible();
    await target
      .getByRole("button", { name: "Rook defence", exact: true })
      .click();
    await expect(
      target.getByText("Held · board draw", { exact: true }),
    ).toBeVisible();
    await expect(
      target.getByText("Draw agreed · not held", { exact: true }),
    ).toBeVisible();
    await target.locator(".assessment-overview summary").click();
    await expect(target.locator(".assessment-overview")).toContainText(
      "Before: Held · board draw · After: Draw agreed · not held",
    );
  } finally {
    await context.close();
  }
});

test("delayed check unlocks after seven days, resumes fixed deadlines and reports separate results", async ({
  page,
}, info) => {
  const { questionsForTrack } = await import("../src/scorecardTracks");
  const { retentionQuestions, RETENTION_DELAY_MS } =
    await import("../src/checkEvasionRetention");
  const old = questionsForTrack("check-evasion-v1");
  await page.setViewportSize({ width: 360, height: 640 });
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.goto("/");
  await openScorecard(page);
  await page
    .getByRole("button", { name: "Check evasion", exact: true })
    .click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const board = page.getByRole("group", { name: "Scorecard board" });
  const play = async (uci: string) => {
    await board.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
    await board.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
  };
  // Complete the original flow through the actual UI; no hidden DB fixture.
  for (const [i, q] of old.entries()) {
    await button(
      i === 0
        ? "Start first check"
        : i === 3
          ? "Start second check without practice"
          : "Start next position",
    ).click();
    await play(q.accepted[0]);
  }
  const followup = page.getByRole("region", { name: "Delayed check" });
  await expect(followup).toContainText("Available");
  await expect(button("Start delayed check")).toHaveCount(0);
  await expect(page.getByText("Review delayed decisions")).toHaveCount(0);
  await expect(page.getByText(/Before:.*3\/3/)).toBeVisible();
  await expect(page.getByText(/After:.*3\/3/)).toBeVisible();
  await page.clock.fastForward(RETENTION_DELAY_MS - 10000);
  await expect(button("Start delayed check")).toHaveCount(0);
  await page.clock.fastForward(11000);
  await expect(button("Start delayed check")).toBeVisible();
  await button("Start delayed check").click();
  await expect(
    page.getByRole("heading", { name: "Delayed check · 1/3" }),
  ).toBeVisible();
  await expect(page.getByText("Review delayed decisions")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Source game" })).toHaveCount(0);
  if (info.project.name === "mobile") {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const bounds = (await board.boundingBox())!;
      expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(2);
      expect(bounds.width).toBeGreaterThan(160);
      const controls = (await page
        .getByRole("group", { name: "Board controls" })
        .boundingBox())!;
      if (height >= 640) {
        const dock = (await page
          .getByRole("navigation", { name: "App navigation" })
          .boundingBox())!;
        expect(controls.y + controls.height).toBeLessThanOrEqual(dock.y + 1);
      } else expect(bounds.height).toBeLessThanOrEqual(height - 110);
    }
    await page.setViewportSize({ width: 360, height: 640 });
  }
  await page.clock.fastForward(30_000);
  await page.reload();
  await openScorecard(page);
  await expect(
    page.getByRole("heading", { name: "Delayed check · 1/3" }),
  ).toBeVisible();
  expect(
    parseInt(await page.getByRole("timer").innerText()),
  ).toBeLessThanOrEqual(60);
  await play(retentionQuestions[0].accepted[0]);
  await expect(button("Start next delayed position")).toBeVisible();
  await expect(page.getByText("Review delayed decisions")).toHaveCount(0);
  await button("Start next delayed position").click();
  await expect(board).toBeVisible();
  await page.clock.fastForward(91_000);
  await button("Start next delayed position").click();
  await play(retentionQuestions[2].accepted[0]);
  await expect(page.getByText(/Delayed:.*2\/3/)).toContainText("1 timeout");
  await expect(page.getByText(/Before:.*3\/3/)).toBeVisible();
  await expect(page.getByText(/After:.*3\/3/)).toBeVisible();
  await page.getByText("Review delayed decisions").click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Delayed 1:" }),
  ).toContainText("You played gxf3.");
  await expect(
    page.getByRole("listitem").filter({ hasText: "Delayed 2:" }),
  ).toContainText("Time expired");
  await page.reload();
  await openScorecard(page);
  await button("Check evasion").click();
  await expect(page.getByText(/Delayed:.*2\/3/)).toContainText("1 timeout");
  await openMobileTab(page, "Settings");
  const panel = page.getByRole("region", { name: "Backup and restore" });
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download full backup" }).click();
  const data = JSON.parse(
    (await readFile((await (await download).path())!)).toString("utf8"),
  );
  expect(data.scorecardAttempts).toHaveLength(9);
  expect(
    data.scorecardAttempts.filter((a: { positionId: string }) =>
      a.positionId.startsWith("check-evasion-retention-v1:"),
    ),
  ).toHaveLength(3);
});

test("delayed assessment protects the same first attempt across tabs and rejects premature imported history", async ({
  page,
}) => {
  const { questionsForTrack } = await import("../src/scorecardTracks");
  const { retentionQuestions, RETENTION_DELAY_MS } =
    await import("../src/checkEvasionRetention");
  const now = Date.now();
  const old = questionsForTrack("check-evasion-v1").map((q, i) => {
    const startedAt = now - RETENTION_DELAY_MS - 100_000 + i * 10_000;
    return {
      positionId: q.id,
      startedAt,
      deadlineAt: startedAt + 90_000,
      result: { kind: "move", uci: q.accepted[0], elapsedMs: 1000 },
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // Only synthetic test history, injected through the existing ledger.
  const writeHistory = async (records: unknown[]) =>
    page.evaluate(async (data) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-learning", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("data");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("data", "readwrite");
        tx.objectStore("data").put(data, "scorecard-attempts-v1");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    }, records);
  await writeHistory(old);
  await openScorecard(page);
  await page
    .getByRole("button", { name: "Check evasion", exact: true })
    .click();
  const start = (p: Page) =>
    p.getByRole("button", { name: "Start delayed check", exact: true });
  await expect(start(page)).toBeVisible();
  const second = await page.context().newPage();
  try {
    await second.goto("/");
    await openScorecard(second);
    await expect(start(second)).toBeVisible();
    // Hold the first tab's ledger open after its earlier click, so the later
    // click commits first. This reproduces inverted actual transaction order
    // without relying on browser scheduling or arbitrary delays.
    await page.evaluate(() => {
      const original = IDBFactory.prototype.open;
      const descriptor = Object.getOwnPropertyDescriptor(
        IDBRequest.prototype,
        "onsuccess",
      )!;
      const control = { waiting: false, release: () => {} };
      (window as unknown as { delayedOpen: typeof control }).delayedOpen =
        control;
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      control.release = release;
      IDBFactory.prototype.open = function (name, version) {
        const request = original.call(this, name, version);
        if (name === "chesslens-learning") {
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
    await start(page).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { delayedOpen: { waiting: boolean } })
              .delayedOpen.waiting,
        ),
      )
      .toBe(true);
    try {
      await expect(start(page)).toBeDisabled();
      await start(second).click();
      await expect(
        second.getByRole("heading", { name: "Delayed check · 1/3" }),
      ).toBeVisible();
    } finally {
      await page.evaluate(() =>
        (
          window as unknown as { delayedOpen: { release: () => void } }
        ).delayedOpen.release(),
      );
    }
    // Both tabs now hold the same active position before testing a stale answer.
    for (const tab of [page, second]) {
      await expect(
        tab.getByRole("heading", { name: "Delayed check · 1/3" }),
      ).toBeVisible();
      await expect(
        tab.getByRole("group", { name: "Scorecard board" }),
      ).toBeVisible();
    }
    const play = async (p: Page, uci: string) => {
      const board = p.getByRole("group", { name: "Scorecard board" });
      await board.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
      await board.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
    };
    await play(page, retentionQuestions[0].accepted[0]);
    await expect(
      page.getByRole("button", { name: "Start next delayed position" }),
    ).toBeVisible();
    await play(second, "g1h1");
    await expect(
      second.getByRole("button", { name: "Start next delayed position" }),
    ).toBeVisible();
    const stored = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-learning", 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const data = await new Promise<unknown[]>((resolve, reject) => {
        const r = db
          .transaction("data")
          .objectStore("data")
          .get("scorecard-attempts-v1");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      db.close();
      return data;
    });
    expect(stored).toHaveLength(7);
    expect(stored[6]).toMatchObject({
      positionId: retentionQuestions[0].id,
      result: { kind: "move", uci: retentionQuestions[0].accepted[0] },
    });
  } finally {
    await second.close();
  }
  const premature = {
    positionId: retentionQuestions[0].id,
    startedAt: now - RETENTION_DELAY_MS,
    deadlineAt: now - RETENTION_DELAY_MS + 90_000,
    result: {
      kind: "move",
      uci: retentionQuestions[0].accepted[0],
      elapsedMs: 1000,
    },
  };
  await writeHistory([...old, premature]);
  await page.reload();
  await openScorecard(page);
  await expect(
    page.getByText(
      "The timing of the saved checks cannot be verified. Your existing results are unchanged.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Before:.*3\/3/)).toBeVisible();
  await expect(page.getByText("Review delayed decisions")).toHaveCount(0);
  await expect(start(page)).toHaveCount(0);
});

test("assessment overview reads on demand, hides partial scores, and opens the next check without starting it", async ({
  page,
}, info) => {
  const { questionsForTrack } = await import("../src/scorecardTracks");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openScorecard(page);
  const overview = page.locator(".assessment-overview");
  await expect(overview.locator("summary")).toBeVisible();
  const question = questionsForTrack("check-evasion-v1")[0];
  const startAt = Date.now() - 180_000;
  // A different track's expired, unsubmitted record must not be silently
  // resolved by reading the overview. The existing assessment can resolve it.
  await page.evaluate(
    async (record) => {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("chesslens-learning", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction("data", "readwrite");
          tx.objectStore("data").put([record], "scorecard-attempts-v1");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      });
      const original = IDBObjectStore.prototype.get;
      let fail = true;
      (window as any).overviewReads = 0;
      (window as any).overviewPlayKeys = [];
      IDBObjectStore.prototype.get = function (key: IDBValidKey | IDBKeyRange) {
        if (
          typeof key === "string" &&
          /^scorecard-(lucena|philidor)-v1-/.test(key)
        )
          (window as any).overviewPlayKeys.push(key);
        if (key === "scorecard-attempts-v1") {
          (window as any).overviewReads++;
          if (fail) {
            fail = false;
            throw new Error("Synthetic overview read failure");
          }
        }
        return original.call(this, key);
      };
    },
    {
      positionId: question.id,
      startedAt: startAt,
      deadlineAt: startAt + 90_000,
      result: null,
    },
  );
  expect(await page.evaluate(() => (window as any).overviewReads)).toBe(0);
  expect(await page.evaluate(() => (window as any).overviewPlayKeys)).toEqual(
    [],
  );
  await overview.locator("summary").click();
  await expect(overview).toContainText("Could not read saved assessments");
  await overview.getByRole("button", { name: "Retry overview" }).click();
  await expect(overview).toContainText(
    "First check in progress · 0/3 answered",
  );
  await expect(overview).toContainText("Next assessment: Check evasion");
  await expect(overview).not.toContainText("Before 0/3");
  await expect(overview.getByRole("link")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).overviewReads)).toBe(2);
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).overviewPlayKeys.slice().sort()),
    )
    .toEqual([
      "scorecard-lucena-v1-after",
      "scorecard-lucena-v1-after",
      "scorecard-lucena-v1-before",
      "scorecard-lucena-v1-before",
      "scorecard-philidor-v1-after",
      "scorecard-philidor-v1-after",
      "scorecard-philidor-v1-before",
      "scorecard-philidor-v1-before",
    ]);
  const original = await page.evaluate(async () => {
    return new Promise<any>((resolve, reject) => {
      const open = indexedDB.open("chesslens-learning", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result,
          read = db
            .transaction("data")
            .objectStore("data")
            .get("scorecard-attempts-v1");
        read.onsuccess = () => {
          db.close();
          resolve(read.result);
        };
        read.onerror = () => {
          db.close();
          reject(read.error);
        };
      };
    });
  });
  expect(original).toHaveLength(1);
  expect(original[0].result).toBeNull();
  const next = overview.getByRole("button", {
    name: "Open Check evasion assessment",
  });
  if (info.project.name === "mobile") {
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [407, 904],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await next.scrollIntoViewIfNeeded();
      const box = (await next.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect
        .poll(() =>
          next.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            );
          }),
        )
        .toBe(true);
    }
    await page.setViewportSize({ width: 360, height: 640 });
  }
  await next.click();
  await expect(
    page.getByRole("button", { name: "Check evasion", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Start next position", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Scorecard board" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Start next position", exact: true })
    .click();
  await expect(
    page.getByRole("group", { name: "Scorecard board" }),
  ).toBeVisible();
  await expect(page.locator(".assessment-overview")).toHaveCount(0);
});

test("training pathway connects curriculum stages to real checks without starting them", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install();
  await page.goto("/");
  const openPath = async () => {
    await page
      .getByRole("navigation", { name: "Learning activities" })
      .getByRole("button", { name: "Training pathway", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Training pathway" }),
    ).toBeVisible();
  };
  await openMobileTab(page, "Learn");
  await openPath();
  const recommendation = page.getByRole("region", {
    name: "Recommended next step",
  });
  await expect(recommendation).toContainText(
    "Recommended next check: Check evasion",
  );
  const stages = [
    "1. Club fundamentals",
    "2. Advanced decisions",
    "3. Tournament play",
    "4. Master study",
  ];
  for (const name of stages)
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  for (const size of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 407, height: 904 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(size.width);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.evaluate(() =>
    document.documentElement.style.removeProperty("font-size"),
  );
  const masterActions = page.getByRole("group", {
    name: "4. Master study practice",
  });
  expect(
    await masterActions.evaluate((el) => getComputedStyle(el).display),
  ).toBe("flex");
  expect(
    await masterActions.evaluate((el) =>
      parseFloat(getComputedStyle(el).rowGap),
    ),
  ).toBeGreaterThanOrEqual(8);
  const next = recommendation.getByRole("button", {
    name: "Open Check evasion check",
    exact: true,
  });
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await next.click();
  await expect(
    page.getByRole("button", { name: "Start first check", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start first check", exact: true })
    .click();
  await expect(
    page.getByRole("group", { name: "Scorecard board" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await openPath();
  await expect(page.getByRole("region", { name: stages[0] })).toContainText(
    "First check in progress · 0/3 answered",
  );
  await expect(recommendation).toContainText(
    "Recommended next check: Check evasion",
  );
  await context.setOffline(true);
  await page.reload();
  await openMobileTab(page, "Learn");
  await openPath();
  await expect(page.getByRole("region", { name: stages[0] })).toContainText(
    "First check in progress · 0/3 answered",
  );
  await page
    .getByRole("region", { name: stages[3] })
    .getByRole("button", { name: "Choose a championship rehearsal" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Championship training" }),
  ).toBeVisible();
  await context.setOffline(false);
});

test("training pathway retries failed evidence reads without starting or resolving expired attempts", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await expect(
    page.getByRole("navigation", { name: "Learning activities" }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const opened = indexedDB.open("chesslens-learning", 1);
    opened.onupgradeneeded = () => opened.result.createObjectStore("data");
    await new Promise<void>((resolve, reject) => {
      opened.onerror = () => reject(opened.error);
      opened.onsuccess = () => {
        const db = opened.result;
        const tx = db.transaction("data", "readwrite");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
        const start = Date.now() - 120_000;
        tx.objectStore("data").put(
          [
            {
              positionId: "check-evasion-v1:before-1",
              startedAt: start,
              deadlineAt: start + 90_000,
              result: null,
            },
          ],
          "scorecard-attempts-v1",
        );
      };
    });
    const original = IDBObjectStore.prototype.get;
    let fail = true;
    IDBObjectStore.prototype.get = function (key) {
      if (key === "scorecard-attempts-v1" && fail) {
        fail = false;
        throw new Error("Synthetic pathway read failure");
      }
      return original.call(this, key);
    };
  });
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Training pathway", exact: true })
    .click();
  const next = page.getByRole("region", { name: "Recommended next step" });
  await expect(next).toContainText("Could not read saved assessments");
  await next.getByRole("button", { name: "Retry pathway" }).click();
  await expect(next).toContainText("Recommended next check: Check evasion");
  await expect(
    page.getByRole("region", { name: "1. Club fundamentals" }),
  ).toContainText("First check in progress · 0/3 answered");
  const ledger = await page.evaluate(async () => {
    const open = indexedDB.open("chesslens-learning", 1);
    return new Promise<any[]>((resolve, reject) => {
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const req = db
          .transaction("data")
          .objectStore("data")
          .get("scorecard-attempts-v1");
        req.onsuccess = () => {
          db.close();
          resolve(req.result);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      };
    });
  });
  expect(ledger).toHaveLength(1);
  expect(ledger[0].result).toBeNull();
});
