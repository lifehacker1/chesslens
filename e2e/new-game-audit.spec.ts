import { test, expect, type Locator } from "@playwright/test";
import { openMobileTab, clickReviewTool } from "./mobile-helpers";

async function colours(board: Locator) {
  return board.locator("[data-square]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      square: node.getAttribute("data-square")!,
      dark: node.classList.contains("dark"),
    })),
  );
}
test("review and play share standard square colours and rotated edge coordinates", async ({
  page,
}) => {
  await page.goto("/");
  const review = page.locator(".board");
  const correct = (s: { square: string; dark: boolean }) =>
    s.dark === ((s.square.charCodeAt(0) + Number(s.square[1])) % 2 === 0);
  expect((await colours(review)).every(correct)).toBe(true);
  await clickReviewTool(page, "Flip board");
  expect((await colours(review)).every(correct)).toBe(true);
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const board = page.getByRole("group", { name: "Play board" });
  for (const side of ["w", "b"]) {
    await page
      .getByRole("button", {
        name: side === "w" ? "White" : "Black",
        exact: true,
      })
      .click();
    expect((await colours(board)).every(correct)).toBe(true);
    await expect(board.locator(".rank-coordinate")).toHaveCount(8);
    await expect(board.locator(".file-coordinate")).toHaveCount(8);
    await expect(board.locator("button").first()).toHaveAttribute(
      "data-square",
      side === "w" ? "a8" : "h1",
    );
    await expect(board.locator(".rank-coordinate").first()).toHaveText(
      side === "w" ? "8" : "1",
    );
    await expect(board.locator(".file-coordinate").first()).toHaveText(
      side === "w" ? "a" : "h",
    );
    await expect(board.locator('[data-square="e2"]')).toHaveAccessibleName(
      "e2 White p",
    );
  }
});

test("setup has a real accent action and stays ahead of secondary appearance controls", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  for (const theme of ["current", "jade", "ivory", "sky"]) {
    await openMobileTab(page, "Settings");
    await page.getByLabel("App appearance theme").selectOption(theme);
    await openMobileTab(page, "New game");
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => scrollTo(0, 0));
      const action = play.getByRole("button", {
        name: "Start game",
        exact: true,
      });
      const style = await action.evaluate((el) => {
        const css = getComputedStyle(el),
          probe = document.createElement("span");
        probe.style.backgroundColor = "var(--ui-accent, #a8eed0)";
        el.append(probe);
        const accent = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const rgb = (s: string) =>
          s
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number);
        const lum = (c: number[]) =>
          c
            .map((n) => n / 255)
            .map((n) =>
              n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4,
            )
            .reduce((v, n, i) => v + n * [0.2126, 0.7152, 0.0722][i], 0);
        const l = [lum(rgb(css.color)), lum(rgb(css.backgroundColor))].sort(
          (a, b) => b - a,
        );
        return {
          background: css.backgroundColor,
          accent,
          contrast: (l[0] + 0.05) / (l[1] + 0.05),
        };
      });
      expect(style.background).toBe(style.accent);
      expect(style.contrast).toBeGreaterThanOrEqual(4.5);
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(
        page.getByRole("region", { name: "App appearance" }),
      ).toBeHidden();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await action.click({ trial: true });
    }
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.addStyleTag({ content: "body {font-size:32px !important}" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await play
    .getByRole("button", { name: "Start game", exact: true })
    .click({ trial: true });
});

test("mobile turn status and recovery stay ahead of the board without restarting the game", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn");
  const status = await play.getByRole("status").boundingBox(),
    board = await play.getByRole("group", { name: "Play board" }).boundingBox();
  expect(status!.y + status!.height).toBeLessThanOrEqual(board!.y);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("chesslens-play", 1);
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("sessions", "readwrite"),
            store = tx.objectStore("sessions"),
            get = store.getAll();
          get.onsuccess = () =>
            store.put({
              ...get.result[0],
              revision: get.result[0].revision + 1,
            });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(play.getByRole("alert")).toContainText("changed in another tab");
  const feedback = play.locator(".play-feedback");
  const box = await feedback.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(
    (await play.getByRole("group", { name: "Play board" }).boundingBox())!.y,
  );
  await feedback
    .getByRole("button", { name: "Export unsaved PGN", exact: true })
    .click({ trial: true });
  await feedback
    .getByRole("button", { name: "Retry save", exact: true })
    .click({ trial: true });
  await expect(play.getByRole("status")).toContainText("Not saved");
});
