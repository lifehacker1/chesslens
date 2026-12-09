import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
const shot = async (
  page: import("@playwright/test").Page,
  state: string,
  project: string,
) => {
  await page.screenshot({
    path: `test-results/jade-${state}-${project}.png`,
    fullPage: true,
    animations: "disabled",
  });
};
test("invalid appearance falls back and keyboard selection persists independently of board preferences", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("theme-test-seeded")) {
      localStorage.setItem(
        "chesslens-app-appearance-v1",
        '{"theme":"future","solid":true}',
      );
      localStorage.setItem("theme-test-seeded", "yes");
    }
  });
  await page.goto("/");
  await openMobileTab(page, "Settings");
  const selector = page.getByLabel("App appearance theme");
  await expect(selector).toHaveValue("obsidian-jade");
  const boardPrefs = await page.evaluate(() =>
    localStorage.getItem("chesslens-board"),
  );
  await selector.focus();
  await page.keyboard.press("j");
  await page.keyboard.press("Enter");
  await expect(selector).toHaveValue("jade");
  await page.getByLabel("Solid surfaces", { exact: true }).check();
  await page.reload();
  await openMobileTab(page, "Settings");
  await expect(selector).toHaveValue("jade");
  await expect(
    page.getByLabel("Solid surfaces", { exact: true }),
  ).toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem("chesslens-board")),
  ).toBe(boardPrefs);
});
test("appearance changes preserve an in-flight engine search and the play component", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const Native = window.Worker;
    (window as any).__workers = 0;
    window.Worker = class extends Native {
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        (window as any).__workers++;
      }
    };
  });
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page.getByLabel("App appearance theme").selectOption("jade");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await play
      .getByRole("button", { name: "Start game", exact: true })
      .click({ trial: true });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await shot(page, "setup", info.project.name);
  await play.getByRole("button", { name: "Black", exact: true }).click();
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/engine/stockfish-19-lite-single.js", async (route) => {
    await gate;
    await route.continue();
  });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Engine thinking");
  const workers = await page.evaluate(() => {
    (window as any).__playRoot = document.querySelector(".play-workspace");
    return (window as any).__workers;
  });
  await play.getByText("Game actions", { exact: true }).click();
  for (const theme of ["current", "ivory", "sky", "jade"])
    await page.getByLabel("App appearance theme").selectOption(theme);
  await page.getByLabel("Solid surfaces", { exact: true }).check();
  expect(await page.evaluate(() => (window as any).__workers)).toBe(workers);
  expect(
    await page.evaluate(
      () =>
        (window as any).__playRoot ===
        document.querySelector(".play-workspace"),
    ),
  ).toBe(true);
  await shot(page, "thinking", info.project.name);
  release();
  await expect(play.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  expect(
    (await play.getByLabel("Played moves").innerText()).split(" "),
  ).toHaveLength(1);
  expect(await page.evaluate(() => (window as any).__workers)).toBe(workers);
  await shot(page, "human-turn", info.project.name);
  await play.getByRole("button", { name: "End game", exact: true }).click();
  await play
    .getByRole("button", { name: "Confirm end game", exact: true })
    .click();
  await expect(play.getByRole("status")).toContainText("Game ended");
  await shot(page, "finished", info.project.name);
});
test("theme changes preserve review navigation and board identity", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  const ply = await page.locator(".app").getAttribute("data-current-ply");
  await page.evaluate(
    () =>
      ((window as any).__reviewBoard =
        document.querySelector(".board-section")),
  );
  await openMobileTab(page, "Settings");
  await page.getByLabel("App appearance theme").selectOption("jade");
  await openMobileTab(page, "Review");
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", ply!);
  expect(
    await page.evaluate(
      () =>
        (window as any).__reviewBoard ===
        document.querySelector(".board-section"),
    ),
  ).toBe(true);
});
test("jade save errors remain recoverable without losing unsaved PGN", async ({
  page,
}, info) => {
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page.getByLabel("App appearance theme").selectOption("jade");
  await openMobileTab(page, "New game");
  await page
    .getByRole("button", { name: "Play against Stockfish", exact: true })
    .click();
  const play = page.getByRole("region", { name: "Play chess" });
  await play.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(play.getByRole("status")).toContainText("Saved on this device");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("chesslens-play", 1);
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
  await shot(page, "save-failed", info.project.name);
  const download = page.waitForEvent("download");
  await play
    .getByRole("button", { name: "Export unsaved PGN", exact: true })
    .click();
  expect((await download).suggestedFilename()).toContain("unsaved");
  await play.getByText("Game actions", { exact: true }).click();
  await page.getByLabel("App appearance theme").selectOption("current");
  await expect(play.getByRole("status")).toContainText("Not saved");
});

for (const theme of [
  "jade",
  "ivory",
  "sky",
  "obsidian-jade",
  "smoked-espresso",
  "abyssal-sapphire",
]) {
  test(`${theme} semantic text and control tokens meet contrast thresholds`, async ({
    page,
  }) => {
    await page.goto("/");
    await openMobileTab(page, "Settings");
    await page.getByLabel("App appearance theme").selectOption(theme);
    const ratios = await page.locator(".app").evaluate((el) => {
      const styles = getComputedStyle(el);
      const luminance = (hex: string) => {
        const s = hex.trim().replace("#", "");
        const rgb = [0, 2, 4]
          .map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
          .map((n) =>
            n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4,
          );
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      };
      const ratio = (a: string, b: string) => {
        const [lo, hi] = [
          luminance(styles.getPropertyValue(a)),
          luminance(styles.getPropertyValue(b)),
        ].sort((x, y) => x - y);
        return (hi + 0.05) / (lo + 0.05);
      };
      return {
        text: ratio("--ui-text", "--ui-solid"),
        muted: ratio("--ui-muted", "--ui-solid"),
        accent: ratio("--ui-accent-text", "--ui-accent"),
        danger: ratio("--ui-danger", "--ui-danger-surface"),
        focus: ratio("--ui-focus", "--ui-canvas"),
        border: ratio("--ui-border", "--ui-canvas"),
      };
    });
    for (const key of ["text", "muted", "accent", "danger"] as const)
      expect(ratios[key], key).toBeGreaterThanOrEqual(4.5);
    expect(ratios.focus).toBeGreaterThanOrEqual(3);
    expect(ratios.border).toBeGreaterThanOrEqual(3);
  });
}
test("all light themes remain consistent across destinations and opaque mode", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Review");
  const square = page.locator(".board .square").first();
  const existingSquare = await square.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  const app = page.locator(".app");
  const nav = page.getByRole("navigation", { name: "App navigation" });
  const colors = new Set<string>();
  for (const theme of [
    "jade",
    "ivory",
    "sky",
    "obsidian-jade",
    "smoked-espresso",
    "abyssal-sapphire",
  ]) {
    await openMobileTab(page, "Settings");
    await page.getByLabel("App appearance theme").selectOption(theme);
    await page.getByLabel("Solid surfaces", { exact: true }).check();
    await expect(app).toHaveAttribute("data-app-theme", theme);
    const canvas = await app.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    colors.add(canvas);
    for (const tab of [
      "Review",
      "Games",
      "New game",
      "Learn",
      "More",
      "Insights",
      "Settings",
    ] as const) {
      await openMobileTab(page, tab);
      await expect(app).toHaveCSS("background-color", canvas);
      await expect(nav).toHaveCSS("backdrop-filter", "none");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        tab,
      ).toBe(true);
    }
    await openMobileTab(page, "Games");
    await expect(page.locator(".games-tabs")).toHaveAttribute("role", "group");
    await expect(page.locator(".continue-card")).toHaveCSS(
      "border-radius",
      "18px",
    );
    await openMobileTab(page, "Learn");
    await page.getByRole("button", { name: "Practice", exact: true }).click();
    await expect(
      page.locator('.learning-tabs button[aria-pressed="true"]'),
    ).toHaveCount(0);
    await expect(page.locator(".learning-card").first()).toHaveCSS(
      "border-radius",
      "18px",
    );
    await page.getByRole("button", { name: "Back to Learn" }).click();
    await openMobileTab(page, "Review");
    await expect(square).toHaveCSS("background-color", existingSquare);
  }
  expect(colors.size).toBe(6);
  await page.reload();
  await expect(app).toHaveAttribute("data-app-theme", "abyssal-sapphire");
  await expect(app).toHaveAttribute("data-solid-surfaces", "true");
});

test("unified control radii, card padding, and single-line tab strips stay consistent across themes", async ({
  page,
}) => {
  await page.goto("/");
  for (const theme of ["current", "jade", "obsidian-jade"] as const) {
    await page.setViewportSize({ width: 360, height: 640 });
    await openMobileTab(page, "Settings");
    const themeSelect = page.getByLabel("App appearance theme");
    await themeSelect.selectOption(theme);

    for (const label of [
      "App appearance theme",
      "Piece design",
      "Piece finish",
      "Analysis engine",
    ]) {
      const sel = page.getByLabel(label, { exact: true });
      await expect(sel).toBeVisible();
      await expect(sel).toHaveCSS("border-radius", "12px");
      const box = await sel.boundingBox();
      expect(box!.height, `${theme} ${label} height`).toBeGreaterThanOrEqual(
        44,
      );
      expect(
        box!.x + box!.width,
        `${theme} ${label} fits 360px`,
      ).toBeLessThanOrEqual(361);
    }

    await openMobileTab(page, "Learn");
    const home = page.getByRole("navigation", { name: "Learning activities" });
    if (!(await home.isVisible())) {
      await page.getByRole("button", { name: "Back to Learn" }).click();
    }
    const activities = home.getByRole("button");
    await expect(activities).toHaveCount(4);
    for (const activity of await activities.all()) {
      const box = await activity.boundingBox();
      expect(
        box!.height,
        `${theme} Learn row touch target`,
      ).toBeGreaterThanOrEqual(44);
      expect(
        box!.x + box!.width,
        `${theme} Learn row fits 360px`,
      ).toBeLessThanOrEqual(361);
    }

    await openMobileTab(page, "More");
    const morePad = await page
      .locator(".more-page")
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    expect(morePad, `${theme} .more-page padding`).toBeGreaterThanOrEqual(16);
  }
});
