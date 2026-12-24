import { clickReviewTool, openMobileTab } from "./mobile-helpers";
import { test, expect } from "@playwright/test";
test("mobile tabs organise screens, preserve the game and persist comfort preferences", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "The app navigation is specific to mobile layouts.");
  await page.goto("/");
  // Prevent the mobile gate from silently becoming a resized desktop browser.
  const profile = await page.evaluate(() => ({
    touchPoints: navigator.maxTouchPoints,
    coarsePointer: matchMedia("(pointer: coarse)").matches,
    viewportWidth: innerWidth,
  }));
  expect(profile.touchPoints).toBeGreaterThan(0);
  expect(profile.coarsePointer).toBe(true);
  expect(profile.viewportWidth).toBe(390);
  const nav = page.getByRole("navigation", { name: "App navigation" });
  await expect(nav).toBeVisible();
  await expect(
    nav.getByRole("button", { name: "Review", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Game PGN", { exact: true })).toBeHidden();

  // Replay auto-centering must not be treated as a player's downward swipe.
  // Jump across the real demo's move list, then wait for centering to settle
  // before testing the actual dock tap. Analysis may still resize move rows.
  const moves = page.getByLabel("Review content", { exact: true });
  const observer = await nav.evaluateHandle((element) => {
    element.setAttribute("data-test-scroll-hidden", "false");
    const observer = new MutationObserver((records) => {
      if (
        element.getAttribute("data-dock-hidden") === "true" ||
        records.some((record) => record.oldValue === "true")
      )
        element.setAttribute("data-test-scroll-hidden", "true");
    });
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["data-dock-hidden"],
      attributeOldValue: true,
    });
    return observer;
  });
  await clickReviewTool(page, "Last position");
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "33");
  await expect
    .poll(() => moves.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(150);
  await expect(moves).not.toHaveAttribute("data-programmatic-scroll", "1");
  await expect(page.locator(".moves button.current")).toBeInViewport();
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await observer.evaluate((value) => value.disconnect());
  expect(await nav.getAttribute("data-test-scroll-hidden")).toBe("false");
  await nav.evaluate((element) =>
    element.removeAttribute("data-test-scroll-hidden"),
  );
  await nav.getByRole("button", { name: "Games", exact: true }).tap();
  await expect(
    page.getByRole("heading", { name: "Games", exact: true, level: 1 }),
  ).toBeVisible();
  const source = page.getByRole("group", { name: "Games sections" });
  await source.getByRole("button", { name: "Chess.com", exact: true }).click();
  await expect(page.getByLabel("Chess.com username")).toBeVisible();
  await expect(page.getByLabel("Game PGN", { exact: true })).toBeHidden();

  await page.screenshot({
    path: "test-results/mobile-games.png",
    fullPage: false,
  });
  await source.getByRole("button", { name: "ChessLens" }).click();
  await page.getByRole("button", { name: "Import PGN", exact: true }).click();
  await page
    .getByLabel("Game PGN", { exact: true })
    .fill("1. d4 d5 2. c4 e6 *");
  await page.getByRole("button", { name: "Import game", exact: true }).click();
  await expect(
    nav.getByRole("button", { name: "Review", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".mobile-toast")).toContainText("Game loaded");
  await expect(
    page.getByRole("button", { name: "Better move", exact: true }),
  ).toBeVisible();
  const cursor = page.locator(".app");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(cursor).toHaveAttribute("data-current-ply", "1");
  await clickReviewTool(page, "Last position");
  await openMobileTab(page, "Insights");
  await expect(page.locator(".eval-graph-card")).toBeVisible();
  await expect(page.getByRole("region", { name: "Game board" })).toBeHidden();
  await openMobileTab(page, "Settings");
  await expect(
    page.getByLabel("Analysis engine", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Reduce animations", { exact: false }),
  ).not.toBeChecked();
  await page.getByLabel("Reduce animations", { exact: false }).check();
  await page.getByLabel("Haptic move ticks", { exact: false }).check();
  await page.getByLabel("Move sounds", { exact: false }).check();
  await openMobileTab(page, "Review");
  await expect(cursor).toHaveAttribute("data-current-ply", "4");
  await expect(page.locator(".app")).toHaveClass(/reduce-motion/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const box = await nav.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(
    page.viewportSize()!.height + 1,
  );
  await page.reload();
  await openMobileTab(page, "Settings");
  await expect(
    page.getByLabel("Reduce animations", { exact: false }),
  ).toBeChecked();
  await expect(
    page.getByLabel("Haptic move ticks", { exact: false }),
  ).toBeChecked();
  await expect(page.getByLabel("Move sounds", { exact: false })).toBeChecked();
  await page.screenshot({
    path: "test-results/mobile-settings.png",
    fullPage: true,
  });
  await openMobileTab(page, "Review");
  await page.screenshot({
    path: "test-results/mobile-app-navigation.png",
    fullPage: false,
  });
});

test("small phones keep controls and navigation within the viewport", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Small-screen layout test.");
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const nav = page.getByRole("navigation", { name: "App navigation" });
  for (const button of await nav.getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  for (const button of await page
    .locator(".replay-navigation > button")
    .all()) {
    const box = await button.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await nav.getByRole("button", { name: "Games", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Android system back gesture steps back through subviews and tabs instead of exiting", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Openings", exact: true })
    .click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await page
    .getByRole("group", { name: "Board controls", exact: true })
    .locator("summary")
    .click();
  await page
    .getByRole("button", { name: "Play from this position", exact: true })
    .click();
  await expect(page.getByRole("region", { name: "Play chess" })).toBeVisible();

  // 1. Back from Play returns to Italian Game lesson.
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Italian Game" }),
  ).toBeVisible();

  // 2. Back from Italian Game returns to Master Openings catalogue.
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Master Openings" }),
  ).toBeVisible();

  // 3. Back from Master Openings returns to Learn Home.
  await page.goBack();
  await expect(
    page.getByRole("navigation", { name: "Learning activities" }),
  ).toBeVisible();

  // 4. Back from Learn Home returns to Review without leaving the app.
  await page.goBack();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "review",
  );
});

test("bottom dock and title bar auto-hide on scroll / moves scroll / text input and can be pinned in Settings", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Mobile chrome auto-hide test.");
  await page.goto("/");
  const app = page.locator(".app");
  const nav = page.getByRole("navigation", { name: "App navigation" });

  await page.setViewportSize({ width: 407, height: 904 });
  await nav.getByRole("button", { name: "Games", exact: true }).tap();
  await nav.getByRole("button", { name: "Review", exact: true }).tap();

  // 1. Scrolling the Moves list in Review hides both the bottom dock and ChessLens title bar AND expands the moves area to full height.
  const reviewContent = page.locator(".review-content");
  await expect(reviewContent).toBeVisible();
  const navBoxReview = await nav.boundingBox();
  const movesBefore = await reviewContent.boundingBox();
  const touch = await page.context().newCDPSession(page);
  const x = movesBefore!.x + movesBefore!.width / 2;
  const y = movesBefore!.y + 100;
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (const distance of [10, 25, 40, 55, 70])
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - distance }],
    });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await touch.detach();
  await expect
    .poll(() => reviewContent.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(24);
  await expect(app).toHaveAttribute("data-current-ply", "0");
  await expect(nav).toHaveAttribute("data-dock-hidden", "true");
  await expect(app).toHaveAttribute("data-chrome-hidden", "true");
  await expect
    .poll(async () => (await reviewContent.boundingBox())!.height)
    .toBeGreaterThan(movesBefore!.height + 35);
  await reviewContent.evaluate((el) => el.scrollTo(0, 0));
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await expect(app).not.toHaveAttribute("data-chrome-hidden", "true");

  // Verify the bottom dock keeps identical width and height across Review, New game, and Learn.
  await openMobileTab(page, "New game");
  const navBoxNewGame = await nav.boundingBox();
  expect(
    Math.abs(navBoxNewGame!.width - navBoxReview!.width),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(navBoxNewGame!.height - navBoxReview!.height),
  ).toBeLessThanOrEqual(1);
  await openMobileTab(page, "Learn");
  const navBoxLearn = await nav.boundingBox();
  expect(
    Math.abs(navBoxLearn!.width - navBoxNewGame!.width),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(navBoxLearn!.height - navBoxNewGame!.height),
  ).toBeLessThanOrEqual(1);

  // 2. Scroll down past threshold in Settings -> both dock and title bar hide cleanly.
  await openMobileTab(page, "Settings");
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await page.evaluate(() => window.scrollTo(0, 260));
  await expect(nav).toHaveAttribute("data-dock-hidden", "true");
  await expect(app).toHaveAttribute("data-chrome-hidden", "true");

  // Scroll back up -> both reveal.
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await expect(app).not.toHaveAttribute("data-chrome-hidden", "true");

  // 3. Focusing a text input (openings search) hides both; blurring restores them.
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Openings", exact: true })
    .click();
  const search = page.getByRole("searchbox", { name: "Search openings" });
  await search.focus();
  await expect(nav).toHaveAttribute("data-dock-hidden", "true");
  await expect(app).toHaveAttribute("data-chrome-hidden", "true");
  await search.blur();
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");

  // 4. Disabling Auto-hide navigation bar keeps both pinned even when scrolling down.
  await openMobileTab(page, "Settings");
  const toggle = page.getByLabel("Auto-hide navigation bar", { exact: false });
  await toggle.uncheck();
  await page.evaluate(() => window.scrollTo(0, 260));
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await expect(app).not.toHaveAttribute("data-chrome-hidden", "true");
});
