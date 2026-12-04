import { test, expect, type Locator, type Page } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

// Catch controls that look visible but are covered by glass layers/navigation.
async function reachable(control: Locator) {
  // Center scrollable controls clear of fixed headers/bottom navigation.
  // Trial action waits for stable geometry without activating the control.
  await control.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await control.click({ trial: true });
  await expect(control).toBeVisible();
  expect(
    await control.evaluate((element) => {
      const r = element.getBoundingClientRect();
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      return !!hit && element.contains(hit);
    }),
    "control center must receive pointer input",
  ).toBe(true);
}
async function storedPlay(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const request = indexedDB.open("chesslens-play", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("sessions");
          const get = tx.objectStore("sessions").getAll();
          get.onsuccess = () => resolve(get.result);
          get.onerror = () => reject(get.error);
          tx.oncomplete = () => db.close();
        };
      }),
  );
}

test("setup controls remain reachable through reflow and reduced motion", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByLabel("Play as").selectOption("b");
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await reachable(play.getByLabel("Play as"));
    await reachable(
      play.getByRole("button", { name: "Start game", exact: true }),
    );
    const nav = page.getByRole("navigation", { name: "App navigation" });
    for (const control of await nav.getByRole("button").all())
      await reachable(control);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(play.getByLabel("Play as")).toHaveValue("b");
  }
  expect(await storedPlay(page)).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("visual reflow preserves a real played session and its saved revision", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await play.getByRole("button", { name: "e2 White p", exact: true }).click();
  await play.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  const before = await storedPlay(page);
  expect(before).toHaveLength(1);
  const moves = await play.getByLabel("Played moves").innerText();
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(play.getByLabel("Played moves")).toHaveText(moves);
    await reachable(
      play.getByRole("button", { name: "Undo turn", exact: true }),
    );
  }
  await openMobileTab(page, "More");
  await openMobileTab(page, "New game");
  await expect(play.getByLabel("Played moves")).toHaveText(moves);
  expect(await storedPlay(page)).toEqual(before);
  expect(errors).toEqual([]);
});
