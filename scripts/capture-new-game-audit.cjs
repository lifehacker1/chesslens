const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHESSLENS_TEST_EXECUTABLE_PATH
      ? { executablePath: process.env.CHESSLENS_TEST_EXECUTABLE_PATH }
      : {}),
    headless: true,
  });
  const out = process.argv[2] || "test-results/new-game-audit";
  fs.mkdirSync(out, { recursive: true });
  const metrics = [];
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["mobile", 390, 844],
    ["small", 360, 640],
    ["landscape", 844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await page.goto(
      process.env.CHESSLENS_AUDIT_URL || "http://127.0.0.1:4190/",
    );
    const nav = page.getByRole("navigation", { name: "App navigation" });
    await nav.getByRole("button", { name: "New game", exact: true }).click();
    await page
      .getByRole("button", { name: "Play against Stockfish", exact: true })
      .click();
    for (const theme of ["current", "jade", "ivory", "obsidian-jade", "sky"]) {
      await page.getByLabel("App appearance theme").selectOption(theme);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({
        path: `${out}/${name}-${theme}-setup.png`,
        animations: "disabled",
      });
      metrics.push({
        name,
        theme,
        ...(await page.evaluate(() => {
          const rect = (s) => {
            const e = document.querySelector(s),
              r = e?.getBoundingClientRect();
            if (!r) return null;
            const c = getComputedStyle(e);
            return {
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              color: c.color,
              background: c.backgroundColor,
              font: c.fontSize,
              fontFamily: c.fontFamily,
              fontWeight: c.fontWeight,
              lineHeight: c.lineHeight,
              padding: c.padding,
              border: c.border,
              radius: c.borderRadius,
              shadow: c.boxShadow,
              backdrop: c.backdropFilter,
            };
          };
          return {
            fonts: Array.from(document.fonts, ({ family, status }) => ({ family, status })),
            overflow: document.documentElement.scrollWidth > innerWidth,
            setup: rect(".play-setup"),
            board: rect(".study-board"),
            heading: rect(".games-heading"),
            title: rect(".play-workspace h2"),
            start: rect(".play-setup > button"),
            dock: rect(".mobile-app-nav"),
            activeDockButton: rect(".mobile-app-nav button[aria-current=page]"),
            a8: rect('[data-square="a8"]'),
            h1: rect('[data-square="h1"]'),
          };
        })),
      });
    }
    if (name === "mobile") {
      await page.getByLabel("Play as").selectOption("b");
      await page.screenshot({ path: `${out}/mobile-sky-black-setup.png` });
      await page.getByLabel("Play as").selectOption("w");
      await page
        .getByRole("button", { name: "Start game", exact: true })
        .click();
      await page.getByRole("status").filter({ hasText: "Your turn" }).waitFor();
      await page.screenshot({ path: `${out}/mobile-sky-active.png` });
      await page
        .getByRole("button", { name: "Focused play", exact: true })
        .click();
      await page.screenshot({ path: `${out}/mobile-sky-focused.png` });
    }
    if (name === "small") {
      await page.addStyleTag({ content: "body {font-size:32px !important}" });
      await page.screenshot({
        path: `${out}/small-sky-large-text.png`,
        fullPage: true,
      });
    }
    await page.close();
  }
  fs.writeFileSync(out + "/metrics.json", JSON.stringify(metrics, null, 2));
  console.log(`Captured ${metrics.length} setup fixtures in ${out}`);
  await browser.close();
})();
