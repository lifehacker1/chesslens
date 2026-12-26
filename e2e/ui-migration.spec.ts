import { test, expect, type Locator, type Page } from "@playwright/test";
import { openMobileTab, revealAppDock } from "./mobile-helpers";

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
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Black", exact: true }).click();
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await reachable(play.getByRole("button", { name: "Black", exact: true }));
    await reachable(
      play.getByRole("button", { name: "Start game", exact: true }),
    );
    const nav = await revealAppDock(page);
    for (const control of await nav.getByRole("button").all())
      await reachable(control);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      play.getByRole("button", { name: "Black", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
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

// Give each theme its own report and default test budget. This is the same
// matrix (three themes × four viewport sizes × all destinations), not a
// larger timeout or reduced coverage. State-preservation tests are separate.
for (const theme of ["current", "jade", "obsidian-jade"] as const) {
  test(`all 7 destinations maintain non-overlap, mobile dock clearance, 44px controls, and zero overflow: ${theme}`, async ({
    page,
  }) => {
    await page.goto("/");
    const destinations = [
      "Review",
      "Games",
      "New game",
      "Learn",
      "More",
      "Insights",
      "My Patterns",
      "Settings",
    ] as const;

    await openMobileTab(page, "Settings");
    await page.getByLabel("App appearance theme").selectOption(theme);

    for (const viewport of [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      for (const tab of destinations) {
        await openMobileTab(page, tab);
        const result = await page.evaluate(() => {
          const isVisible = (el: Element) => {
            const s = getComputedStyle(el);
            if (
              s.display === "none" ||
              s.visibility === "hidden" ||
              parseFloat(s.opacity) === 0
            )
              return false;
            const d = el.closest("details");
            if (
              d &&
              !d.open &&
              !(el.tagName === "SUMMARY" && el.parentElement === d)
            )
              return false;
            const r = el.getBoundingClientRect();
            return r.width > 1 && r.height > 1;
          };

          const overflow =
            document.documentElement.scrollWidth - window.innerWidth;
          const badControls: string[] = [];
          const clippedControls: string[] = [];
          const controls = [
            ...document.querySelectorAll(
              'main button, main select, main input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), main textarea, details > summary',
            ),
          ].filter(
            (el) =>
              isVisible(el) &&
              !el.closest(
                ".board, .study-board, .mobile-app-nav, .eval-graph, .moves, .move-row",
              ),
          );

          for (const el of controls) {
            const r = el.getBoundingClientRect();
            const label =
              el.getAttribute("aria-label") ||
              (el.textContent || "").trim().slice(0, 24) ||
              el.tagName;
            if (r.height < 43) {
              badControls.push(`${label} (${Math.round(r.height)}px)`);
            }
            if (r.right > window.innerWidth + 1.5) {
              clippedControls.push(
                `${label} (right=${Math.round(r.right)} > ${window.innerWidth})`,
              );
            }
          }

          let boardOverlap = false;
          const board = document.querySelector(".board");
          const stopBtn = document.querySelector(
            'button[aria-label="Stop analysis"]',
          );
          if (board && stopBtn && isVisible(board) && isVisible(stopBtn)) {
            const br = board.getBoundingClientRect();
            const sr = stopBtn.getBoundingClientRect();
            const ox =
              Math.min(br.right, sr.right) - Math.max(br.left, sr.left);
            const oy =
              Math.min(br.bottom, sr.bottom) - Math.max(br.top, sr.top);
            if (ox > 2 && oy > 2) boardOverlap = true;
          }

          let dockOverlap = "";
          const nav = document.querySelector(".mobile-app-nav");
          if (nav && getComputedStyle(nav).position === "fixed") {
            const nr = nav.getBoundingClientRect();
            if (nr.top > window.innerHeight / 2) {
              window.scrollTo(0, document.documentElement.scrollHeight);
              const isClippedAbove = (el: Element) => {
                let p = el.parentElement;
                while (p && p !== document.body) {
                  const ps = getComputedStyle(p);
                  if (/(auto|scroll|hidden|clip)/.test(ps.overflowY)) {
                    if (p.getBoundingClientRect().bottom <= nr.top + 2)
                      return true;
                  }
                  p = p.parentElement;
                }
                return false;
              };
              const bottomEls = [
                ...document.querySelectorAll(
                  "button, select, input, textarea, summary, h1, h2, h3, p",
                ),
              ].filter(
                (el) =>
                  isVisible(el) &&
                  !el.closest(".mobile-app-nav, dialog, .review-content") &&
                  !isClippedAbove(el),
              );
              for (const el of bottomEls) {
                const r = el.getBoundingClientRect();
                const xOv =
                  Math.min(r.right, nr.right) - Math.max(r.left, nr.left);
                if (xOv > 2 && r.bottom > nr.top + 2 && r.top < nr.bottom) {
                  dockOverlap = `${el.tagName}:${(el.textContent || "").trim().slice(0, 24)} (${Math.round(r.bottom - nr.top)}px)`;
                  break;
                }
              }
              window.scrollTo(0, 0);
            }
          }

          return {
            overflow,
            badControls,
            clippedControls,
            boardOverlap,
            dockOverlap,
          };
        });

        const ctx = `${theme} ${viewport.width}x${viewport.height} ${tab}`;
        expect(
          result.overflow,
          `${ctx} horizontal overflow`,
        ).toBeLessThanOrEqual(0);
        expect(result.badControls, `${ctx} controls < 44px`).toEqual([]);
        expect(result.clippedControls, `${ctx} clipped controls`).toEqual([]);
        expect(result.boardOverlap, `${ctx} Stop button overlaps board`).toBe(
          false,
        );
        expect(result.dockOverlap, `${ctx} mobile dock clearance`).toBe("");
      }
    }
  });
}

test("Review stays playable in short landscape without changing the selected move", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const app = page.locator(".app");
  const board = page.locator(".board-section .board");
  const next = page.getByRole("button", { name: "Next move", exact: true });
  await next.click();
  await expect(app).toHaveAttribute("data-current-ply", "1");
  for (const theme of ["obsidian-jade", "current"] as const) {
    await openMobileTab(page, "Settings");
    await page.getByLabel("App appearance theme").selectOption(theme);
    await openMobileTab(page, "Review");
    const ply = await app.getAttribute("data-current-ply");
    await page.setViewportSize({ width: 740, height: 360 });
    await expect
      .poll(async () => (await board.boundingBox())?.width ?? 0)
      .toBeGreaterThanOrEqual(160);
    const bounds = (await board.boundingBox())!;
    expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(1);
    // The outer square alone cannot detect clipped bottom ranks or oversized cells.
    const cells = await board
      .locator(":scope > .square")
      .evaluateAll((squares) =>
        squares.map((square) => {
          const r = square.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        }),
      );
    expect(cells).toHaveLength(64);
    for (const [i, cell] of cells.entries()) {
      expect(Math.abs(cell.width - bounds.width / 8)).toBeLessThan(1);
      expect(Math.abs(cell.height - bounds.height / 8)).toBeLessThan(1);
      expect(
        Math.abs(cell.x - (bounds.x + ((i % 8) * bounds.width) / 8)),
      ).toBeLessThan(1);
      expect(
        Math.abs(cell.y - (bounds.y + (Math.floor(i / 8) * bounds.height) / 8)),
      ).toBeLessThan(1);
    }

    const stop = page.getByRole("button", {
      name: "Stop analysis",
      exact: true,
    });
    if (await stop.isVisible()) {
      const button = (await stop.boundingBox())!;
      expect(button.y).toBeGreaterThanOrEqual(bounds.y + bounds.height);
    }
    await expect(app).toHaveAttribute("data-current-ply", ply!);
    await expect(next).toBeVisible();
    await next.click();
    await expect(app).toHaveAttribute(
      "data-current-ply",
      String(Number(ply) + 1),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (theme === "obsidian-jade") {
      await expect(page.locator(".move-list-heading")).not.toHaveCSS(
        "background-color",
        "rgba(0, 0, 0, 0)",
      );
      expect(
        parseFloat(
          await page
            .locator(".move-row > button")
            .first()
            .evaluate((el) => getComputedStyle(el).minHeight),
        ),
      ).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(async () => (await board.boundingBox())?.width ?? 0)
      .toBeGreaterThan(280);
    await expect(app).toHaveAttribute(
      "data-current-ply",
      String(Number(ply) + 1),
    );
  }
});

test("Games has one primary heading action and solid game rows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openMobileTab(page, "Games");
  const heading = page.getByRole("group", {
    name: "Saved game analysis progress",
  });
  const primary = heading.getByRole("button", {
    name: "Import PGN",
    exact: true,
  });
  const secondary = heading.getByRole("button", {
    name: "New game",
    exact: true,
  });
  await expect(primary).toBeVisible();
  await expect(secondary).toBeVisible();
  // Capture all geometry in the same layout frame. Initial Games rendering
  // can shift the whole workspace between separate boundingBox calls.
  const layout = await heading.evaluate((el) => {
    const buttons = Array.from(
      el.querySelectorAll<HTMLButtonElement>(":scope > button"),
    );
    const primary = buttons.find(
      (button) => button.textContent?.trim() === "Import PGN",
    );
    const secondary = buttons.find(
      (button) => button.textContent?.trim() === "New game",
    );
    const status = el.querySelector(":scope > span");
    if (!primary || !secondary || !status)
      throw new Error("Saved games heading controls missing");
    const primaryRect = primary.getBoundingClientRect();
    const secondaryRect = secondary.getBoundingClientRect();
    return {
      primaryColor: getComputedStyle(primary).backgroundColor,
      secondaryColor: getComputedStyle(secondary).backgroundColor,
      statusBottom: status.getBoundingClientRect().bottom,
      primaryY: primaryRect.y,
      secondaryY: secondaryRect.y,
    };
  });
  expect(layout.primaryColor).not.toBe(layout.secondaryColor);
  expect(layout.statusBottom).toBeLessThanOrEqual(layout.primaryY);
  expect(Math.abs(layout.primaryY - layout.secondaryY)).toBeLessThan(1);
  await secondary.click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Play chess" }).getByRole("status"),
  ).toContainText("Saved on this device");
  await openMobileTab(page, "Games");
  const row = page.locator(".game-row.saved-game-card").first();
  await expect(row).toBeVisible();
  await expect(row).toHaveCSS("backdrop-filter", "none");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
