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
    expect(boxes).toHaveLength(3);
    expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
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

test("conversion backup preserves a legal board win and distinguishes opponent flag", async ({
  page,
  browser,
}, info) => {
  const { conversionForms, newConversion } =
    await import("../src/conversionAssessment");
  const { validatePlay } = await import("../src/playStorage");
  const before = newConversion(conversionForms[0]),
    after = newConversion(conversionForms[1]);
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
    await restore
      .getByLabel("Choose backup JSON")
      .setInputFiles({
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
  } finally {
    await context.close();
  }
});
