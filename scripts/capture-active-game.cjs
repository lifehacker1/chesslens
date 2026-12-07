const { chromium } = require("playwright");
const { expect } = require("@playwright/test");
const fs = require("node:fs/promises");

async function capture() {
  const browser = await chromium.launch({ channel: "msedge" });
  const output = process.argv[2] || "test-results/active-game";
  await fs.mkdir(output, { recursive: true });
  try {
    for (const [name, width, height] of [
      ["small", 360, 640],
      ["phone", 390, 844],
      ["landscape", 844, 390],
      ["desktop", 1440, 900],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      await page.clock.setFixedTime(new Date("2026-12-07T12:00:00Z"));
      await page.goto(
        process.env.CHESSLENS_AUDIT_URL || "http://127.0.0.1:4190/",
      );
      await page.getByRole("button", { name: "New game", exact: true }).click();
      await page
        .getByRole("button", { name: "Play against Stockfish", exact: true })
        .click();
      await page
        .getByLabel("App appearance theme")
        .selectOption("obsidian-jade");
      await page.getByLabel("Time control").selectOption("five");
      await page
        .getByRole("button", { name: "Start game", exact: true })
        .click();
      await page
        .getByRole("button", { name: "e2 White p", exact: true })
        .click();
      await page.getByRole("button", { name: "e4 empty", exact: true }).click();
      await expect(page.getByLabel("Played moves")).toHaveText(/^e4\s+\S+$/);
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      await page.screenshot({
        path: `${output}/${name}-obsidian-active.png`,
        fullPage: true,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

capture().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
