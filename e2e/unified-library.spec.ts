import { openPlayMenu } from "./play-helpers";
import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("a timed game keeps its identity, clocks and moves through Library and Review", async ({
  page,
}, info) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  const rows = page.locator("[data-game-id^='play:']");
  await expect(rows).toHaveCount(0);
  await openMobileTab(page, "New game");
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Blitz", exact: true }).click();
  await play
    .getByRole("button", { name: "3 min + 2 sec", exact: true })
    .click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(/^e4 \S+$/);
  const moves = await play.getByLabel("Played moves").innerText();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  await expect(rows).toHaveCount(1);
  const id = await rows.getAttribute("data-game-id");
  await rows.getByRole("button", { name: "Open review", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "2");
  await openMobileTab(page, "Games");
  await expect(rows).toHaveAttribute("data-game-id", id!);
  await expect(
    rows.getByRole("button", { name: "Resume game", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters
    .getByRole("combobox", { name: "Game status", exact: true })
    .selectOption("In progress");
  await expect(filters.getByRole("status")).toHaveText("1 matching game");
  await filters.getByRole("button", { name: "Show games" }).click();
  for (const [width, height] of [
    [407, 904],
    [360, 640],
    [844, 390],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      rows.getByRole("button", { name: "Resume game" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`library-${width}x${height}.png`),
    });
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const show = filters.getByRole("button", { name: "Show games" });
    await show.scrollIntoViewIfNeeded();
    await expect(show).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`filters-${width}x${height}.png`),
    });
    await show.click();
  }
  await rows.getByRole("button", { name: "Resume game" }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(moves);
  await expect(
    play.getByRole("timer", { name: "White clock" }),
  ).toHaveAttribute("data-running", "true");
  await expect(play.getByRole("button", { name: "e4 White p" })).toBeVisible();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Resign", exact: true }).click();
  await play.getByRole("button", { name: "Confirm resign" }).click();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  await expect(rows).toHaveCount(0);
  await page.getByRole("button", { name: "In progress ×" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute("data-game-id", id!);
  await expect(rows).toContainText("0-1");
  await rows.getByRole("button", { name: "Details" }).click();
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details).toContainText("Resignation");
  await expect(details).toContainText("Casual");
  await expect(details).toContainText("3+2");
  await details.getByRole("button", { name: "Close Game details" }).click();
  await rows.getByRole("button", { name: "Open review" }).click();
  await expect(page.locator(".board")).toBeVisible();
  await openMobileTab(page, "Games");
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute("aria-current", "true");
});

test("an untagged legacy save resumes its untimed board and keeps the review at completion", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Casual", exact: true }).click();
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await play.getByRole("button", { name: "d2 White p", exact: true }).click();
  await play.getByRole("button", { name: "d4 empty", exact: true }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(/^d4 \S+$/);
  const moves = await play.getByLabel("Played moves").innerText();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  const id = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const req = indexedDB.open("chesslens-play", 1);
        req.onsuccess = () => {
          const db = req.result,
            tx = db.transaction("sessions", "readwrite"),
            store = tx.objectStore("sessions"),
            get = store.getAll();
          let id = "";
          get.onsuccess = () => {
            const s = get.result[0];
            id = s.id;
            delete s.taggedPgn;
            delete s.sessionType;
            store.put(s);
          };
          tx.oncomplete = () => {
            db.close();
            resolve(id);
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await openMobileTab(page, "Games");
  const row = page.locator(`[data-game-id="play:${id}"]`);
  await expect(row).toContainText("Untimed");
  await row.getByRole("button", { name: "Resume game" }).click();
  await expect(play.getByLabel("Played moves")).toHaveText(moves);
  await expect(play.getByRole("timer")).toHaveCount(2);
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Resign", exact: true }).click();
  await play.getByRole("button", { name: "Confirm resign" }).click();
  await openPlayMenu(play);
  await play.getByRole("button", { name: "Saved games" }).click();
  await expect(page.locator(".saved-game-card")).toHaveCount(1);
  await row.getByRole("button", { name: "Open review" }).click();
  await expect(page.locator(".board")).toBeVisible();
});
