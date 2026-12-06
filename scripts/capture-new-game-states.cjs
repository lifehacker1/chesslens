require("fs").mkdirSync(process.argv[2] || "test-results/new-game-audit", {
  recursive: true,
});
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHESSLENS_TEST_EXECUTABLE_PATH
      ? { executablePath: process.env.CHESSLENS_TEST_EXECUTABLE_PATH }
      : {}),
  });
  const out = process.argv[2] || "test-results/new-game-audit";
  for (const [name, width, height] of [
    ["mobile", 390, 844],
    ["desktop", 1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await page.goto(
      process.env.CHESSLENS_AUDIT_URL || "http://127.0.0.1:4190/",
    );
    await page.screenshot({ path: `${out}/${name}-review.png` });
    await page
      .getByRole("navigation", { name: "App navigation" })
      .getByRole("button", { name: "New game", exact: true })
      .click();
    await page.getByLabel("App appearance theme").selectOption("jade");
    await page
      .getByRole("button", { name: "Play against Stockfish", exact: true })
      .click();
    await page.getByRole("button", { name: "Start game", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Your turn" }).waitFor();
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const r = indexedDB.open("chesslens-play", 1);
          r.onsuccess = () => {
            const d = r.result,
              t = d.transaction("sessions", "readwrite"),
              s = t.objectStore("sessions"),
              g = s.getAll();
            g.onsuccess = () =>
              s.put({ ...g.result[0], revision: g.result[0].revision + 1 });
            t.oncomplete = () => {
              d.close();
              resolve();
            };
          };
        }),
    );
    await page.getByRole("button", { name: "e2 White p", exact: true }).click();
    await page.getByRole("button", { name: "e4 empty", exact: true }).click();
    await page
      .getByRole("alert")
      .filter({ hasText: "changed in another tab" })
      .waitFor();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({
      path: `${out}/${name}-jade-save-error.png`,
      fullPage: true,
    });
    await page.close();
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await p.goto(process.env.CHESSLENS_AUDIT_URL || "http://127.0.0.1:4190/");
    await p
      .getByRole("navigation", { name: "App navigation" })
      .getByRole("button", { name: "New game", exact: true })
      .click();
    await p.getByLabel("App appearance theme").selectOption("jade");
    await p
      .getByRole("button", { name: "Play against Stockfish", exact: true })
      .click();
    await p.getByLabel("Play as").selectOption("b");
    let release;
    const gate = new Promise((r) => (release = r));
    await p.route("**/engine/stockfish-19-lite-single.js", async (route) => {
      await gate;
      await route.continue().catch(() => {});
    });
    await p.getByRole("button", { name: "Start game", exact: true }).click();
    await p
      .getByRole("status")
      .filter({ hasText: "Engine thinking" })
      .waitFor();
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({
      path: `${out}/${name}-jade-thinking.png`,
      fullPage: true,
    });
    release();
    await p.getByRole("status").filter({ hasText: "Your turn" }).waitFor();
    await p.getByText("Game actions", { exact: true }).click();
    await p.getByRole("button", { name: "End game", exact: true }).click();
    await p
      .getByRole("button", { name: "Confirm end game", exact: true })
      .click();
    await p.getByRole("status").filter({ hasText: "Game ended" }).waitFor();
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({
      path: `${out}/${name}-jade-finished.png`,
      fullPage: true,
    });
    await p.close();
  }
  await browser.close();
})();
