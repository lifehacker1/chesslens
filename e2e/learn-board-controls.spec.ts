import { test, expect, type Locator } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("Learn boards keep the Review toolbar contract across lesson types", async ({
  page,
}) => {
  await page.goto("/");
  const oldViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 640 });
  const review = page.getByRole("group", {
    name: "Move navigation",
    exact: true,
  });
  const reviewNext = review.getByRole("button", {
    name: "Next move",
    exact: true,
  });
  const expectedNext = await reviewNext.evaluate((el) => ({
    radius: getComputedStyle(el).borderRadius,
    color: getComputedStyle(el).backgroundColor,
  }));
  const choose = async (name: string) => {
    await openMobileTab(page, "Learn");
    await page
      .getByRole("navigation", { name: "Learning activities" })
      .getByRole("button", { name, exact: true })
      .click();
  };
  async function inspect(
    board: Locator,
    hasReview: boolean,
    nextLabel?: string,
  ) {
    const controls = page.getByRole("group", {
      name: "Board controls",
      exact: true,
    });
    await expect(controls).toHaveCount(1);
    const reviewAction = controls.getByRole("button", {
      name: "Open in Game Review",
      exact: true,
    });
    await expect(reviewAction).toBeHidden();
    await expect(
      board.locator("xpath=../following-sibling::*[1]"),
    ).toHaveAttribute("aria-label", "Board controls");
    const boardBox = (await board.boundingBox())!;
    const tools = controls.locator("summary");
    const toolsBox = (await tools.boundingBox())!;
    expect(toolsBox.height).toBeGreaterThanOrEqual(44);
    expect(
      Math.abs(toolsBox.x + toolsBox.width - boardBox.x - boardBox.width),
    ).toBeLessThanOrEqual(1);
    expect(
      (await controls.boundingBox())!.y - boardBox.y - boardBox.height,
    ).toBeCloseTo(8, 0);
    if (nextLabel) {
      const next = controls.getByRole("button", {
        name: nextLabel,
        exact: true,
      });
      await expect(next).toBeVisible();
      expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await next.evaluate((el) => ({
          radius: getComputedStyle(el).borderRadius,
          color: getComputedStyle(el).backgroundColor,
        })),
      ).toEqual(expectedNext);
    } else {
      await expect(controls.locator(".replay-step")).toHaveCount(0);
    }
    const squares = board.locator("[data-square]");
    const first = await squares.first().getAttribute("data-square");
    const last = await squares.last().getAttribute("data-square");
    await tools.click();
    await expect(reviewAction).toHaveCount(hasReview ? 1 : 0);
    if (hasReview) await expect(reviewAction).toBeVisible();
    await controls
      .getByRole("button", { name: "Flip board", exact: true })
      .click();
    await expect(squares.first()).toHaveAttribute("data-square", last!);
    await tools.click();
    await page.keyboard.press("Escape");
    await expect(tools).toBeFocused();
    await expect(squares.last()).toHaveAttribute("data-square", first!);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
  await choose("Openings");
  await page.getByRole("button", { name: /Italian Game/ }).click();
  await inspect(
    page.getByRole("group", { name: "Opening study board", exact: true }),
    true,
    "Next move",
  );
  await page.getByRole("button", { name: "Model game", exact: true }).click();
  await inspect(
    page.getByRole("group", { name: "Opening model game board", exact: true }),
    true,
    "Next move",
  );
  await page.getByRole("button", { name: "Drill", exact: true }).click();
  await inspect(
    page.getByRole("group", { name: "Opening drill board", exact: true }),
    true,
  );
  const drillActions = page.getByRole("group", {
    name: "Opening drill actions",
  });
  await expect(
    drillActions.getByRole("button", { name: "Show hint" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to lesson", exact: true })
    .click();
  await page.getByRole("button", { name: "All openings", exact: true }).click();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Middlegames");
  await page.getByRole("button", { name: /Isolated queen’s pawn/ }).click();
  await inspect(
    page.getByRole("group", { name: "Middlegame study board", exact: true }),
    false,
    "Next lesson",
  );
  await page.getByRole("button", { name: "Back to Middlegames" }).click();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Championship training");
  await page
    .getByRole("button", { name: /Capablanca’s rook activity/ })
    .click();
  await inspect(
    page.getByRole("group", {
      name: "Championship training board",
      exact: true,
    }),
    true,
    "Next position",
  );
  await page
    .getByRole("button", { name: "Back to Championship training" })
    .click();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Endgames");
  await page.getByRole("button", { name: /Take the opposition/ }).click();
  await inspect(
    page.getByRole("group", { name: "Study position", exact: true }),
    false,
    "Next lesson",
  );
  await page.getByRole("button", { name: "Back to Endgames" }).click();
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Training scorecard");
  await page
    .getByRole("button", { name: "Start first check", exact: true })
    .click();
  await inspect(
    page.getByRole("group", { name: "Scorecard board", exact: true }),
    false,
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(
    page.getByRole("group", { name: "Board controls", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(844);
  await page.setViewportSize(oldViewport);
});

test("New Game shares Review board button and menu styles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("/");
  const buttonStyle = (target: Locator) =>
    target.evaluate((el) => {
      const css = getComputedStyle(el);
      return {
        radius: css.borderRadius,
        surface: css.backgroundColor,
        text: css.color,
        border: css.borderColor,
        height: css.minHeight,
      };
    });
  const review = page.getByRole("group", { name: "Move navigation" });
  const reviewStep = review.getByRole("button", { name: "Previous move" });
  const reviewNext = review.getByRole("button", { name: "Next move" });
  const reviewMenu = review.locator("summary");
  const expectedStep = await buttonStyle(reviewStep);
  const expectedNext = await buttonStyle(reviewNext);
  const expectedMenu = await buttonStyle(reviewMenu);
  await reviewMenu.click();
  const expectedMenuItem = await buttonStyle(
    review.getByRole("button", { name: "Play from this position" }),
  );
  await page.keyboard.press("Escape");
  await openMobileTab(page, "New game");
  const game = page.getByRole("region", { name: "Play chess" });
  await game.getByRole("button", { name: "Casual", exact: true }).click();
  await game.getByRole("button", { name: "Start game", exact: true }).click();
  await game.getByRole("button", { name: "e2 White p", exact: true }).click();
  await game.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(game.getByRole("status")).toContainText("Your turn", {
    timeout: 30000,
  });
  const controls = game.getByRole("group", { name: "Play controls" });
  const prev = controls.getByRole("button", { name: "Previous move" });
  const next = controls.getByRole("button", { name: "Next move" });
  const menu = controls.locator("summary");
  expect(await buttonStyle(prev)).toEqual(expectedStep);
  expect(await buttonStyle(menu)).toEqual(expectedMenu);
  await prev.click();
  await expect(next).toBeEnabled();
  // The color transitions when move navigation becomes available.
  await expect.poll(() => buttonStyle(next)).toEqual(expectedNext);
  await menu.click();
  expect(
    await buttonStyle(controls.getByRole("button", { name: "Saved games" })),
  ).toEqual(expectedMenuItem);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await next.click();
  await expect(next).toBeDisabled();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("opening replay centers moves without a duplicate counter and keeps position through Max board", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  const board = page.getByRole("group", {
    name: "Opening study board",
    exact: true,
  });
  const controls = page.getByRole("group", {
    name: "Board controls",
    exact: true,
  });
  const strip = controls.getByRole("group", { name: "Scrollable moves" });
  const selected = strip.locator("[aria-current=step]");
  const tools = controls.locator("summary");
  await expect(selected).toHaveText("Start");
  await controls.getByRole("button", { name: "Next move" }).click();
  await expect(selected).toHaveText("1. e4");
  await expect(board.locator('[data-square="e4"]')).toHaveAccessibleName(
    "e4 White p",
  );
  await selected.press("ArrowRight");
  await expect(selected).toHaveText("1… e5");
  if (testInfo.project.name === "mobile") {
    await strip.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await strip.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    for (let step = 0; step <= 6; step++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: step === 0 ? "touchStart" : "touchMove",
        touchPoints: [
          { x: x + width * 0.85 - step * width * 0.12, y: y + height / 2 },
        ],
      });
    }
    // The browser can select an intermediate chip during touch momentum.
    // Record native scroll completion before lifting the finger, then wait
    // for the app's debounced selection to match the final snapped center.
    await strip.evaluate((el) => {
      el.addEventListener(
        "scrollend",
        () => el.setAttribute("data-test-swipe-settled", "true"),
        { once: true },
      );
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(strip).toHaveAttribute("data-test-swipe-settled", "true");
    await expect
      .poll(async () => Number(await selected.getAttribute("data-learn-ply")))
      .toBeGreaterThan(2);
    await expect
      .poll(() =>
        strip.evaluate((el) => {
          const chip = el.querySelector('[aria-current="step"]');
          if (!chip) return Infinity;
          const rect = chip.getBoundingClientRect();
          return Math.abs(
            rect.left +
              rect.width / 2 -
              (el.getBoundingClientRect().left + el.clientWidth / 2),
          );
        }),
      )
      .toBeLessThanOrEqual(1);
  }
  const ply = (await selected.getAttribute("data-learn-ply"))!;
  const firstSquare = (await board
    .locator("[data-square]")
    .first()
    .getAttribute("data-square"))!;
  await expect(controls).not.toContainText(/of 9|\/9 plies/);
  await expect(controls.getByText("Vertical list")).toHaveCount(0);
  const before = (await board.boundingBox())!.width;
  await tools.click();
  await controls.getByRole("button", { name: "Max board view" }).click();
  const exit = page.getByRole("button", { name: "Exit Max board" });
  await expect(exit).toBeFocused();
  expect((await board.boundingBox())!.width).toBeGreaterThan(before);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(selected).toHaveAttribute("data-learn-ply", ply);
  await expect(board.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    firstSquare,
  );
  await exit.click();
  await expect(exit).toHaveCount(0);
  await tools.click();
  await controls
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", ply);
});

test("keyboard board tools restore focus without stealing destination focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  const board = page.getByRole("group", { name: "Opening study board" });
  const controls = page.getByRole("group", { name: "Board controls" });
  const tools = controls.locator("summary");
  const selected = controls.locator(".learn-move-chip[aria-current]");
  const next = controls.getByRole("button", { name: "Next move", exact: true });
  await next.click();
  const activate = async (summary: Locator, item: Locator) => {
    await summary.press("Enter");
    await expect(item).toBeVisible();
    await item.press("Enter");
    await expect(item).toBeHidden();
  };
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [407, 904],
  ]) {
    await page.setViewportSize({ width, height });
    const oldFirst = await board
      .locator("[data-square]")
      .first()
      .getAttribute("data-square");
    const oldLast = await board
      .locator("[data-square]")
      .last()
      .getAttribute("data-square");
    await activate(tools, controls.getByRole("button", { name: "Flip board" }));
    await expect(tools).toBeFocused();
    await expect(selected).toHaveText("1. e4");
    await expect(board.locator("[data-square]").first()).toHaveAttribute(
      "data-square",
      oldLast!,
    );
    await expect(board.locator("[data-square]").last()).toHaveAttribute(
      "data-square",
      oldFirst!,
    );
  }
  // A pointer dismissal must not pull focus back from the tapped control.
  await tools.press("Enter");
  await next.click();
  await expect(
    controls.getByRole("button", { name: "Flip board" }),
  ).toBeHidden();
  await expect(next).toBeFocused();
  await expect(selected).toHaveText("1… e5");
  await activate(
    tools,
    controls.getByRole("button", { name: "Last position" }),
  );
  await expect(tools).toBeFocused();
  await expect(selected).toHaveAttribute("data-learn-ply", "9");
  await activate(
    tools,
    controls.getByRole("button", { name: "Max board view" }),
  );
  const exit = page.getByRole("button", { name: "Exit Max board" });
  await expect(exit).toBeFocused();
  await exit.press("Enter");
  await expect(tools).toBeFocused();
  await activate(
    tools,
    controls.getByRole("button", { name: "Open in Game Review" }),
  );
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "9");
  await expect(tools).toHaveCount(0);
  const review = page.getByRole("group", { name: "Move navigation" });
  const reviewTools = review.locator("summary");
  await activate(
    reviewTools,
    review.getByRole("button", { name: "Flip board", exact: true }),
  );
  await expect(reviewTools).toBeFocused();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "9");
});

test("open board tools remain reachable after rotation and scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Openings", exact: true }).click();
  await page.getByRole("button", { name: /Italian Game/ }).click();
  const controls = page.getByRole("group", { name: "Board controls" });
  const board = page.getByRole("group", { name: "Opening study board" });
  const selected = controls.locator("[aria-current=step]");
  const summary = controls.locator("summary");
  await controls
    .getByRole("button", { name: "Next move", exact: true })
    .click();
  await expect(selected).toHaveText("1. e4");
  const first = await board
    .locator("[data-square]")
    .first()
    .getAttribute("data-square");
  const last = await board
    .locator("[data-square]")
    .last()
    .getAttribute("data-square");
  await summary.click();
  const panel = controls.locator(".replay-menu-content");
  await expect(panel).toBeVisible();

  // The toolbar moves down the page in short landscape. Match the user's
  // scroll back to the open menu and ensure both edges fit its new viewport.
  const assertReachable = async (menu: Locator) => {
    await expect
      .poll(() =>
        menu.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= innerHeight && box.height >= 44;
        }),
      )
      .toBe(true);
  };
  await page.setViewportSize({ width: 740, height: 360 });
  await summary.scrollIntoViewIfNeeded();
  await assertReachable(panel);
  await expect(selected).toHaveText("1. e4");
  await controls
    .getByRole("button", { name: "Flip board", exact: true })
    .click();
  await expect(panel).toBeHidden();
  await expect(summary).toBeFocused();
  await expect(board.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    last!,
  );
  await expect(board.locator("[data-square]").last()).toHaveAttribute(
    "data-square",
    first!,
  );
  await expect(selected).toHaveText("1. e4");
  await summary.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await summary.scrollIntoViewIfNeeded();
  await assertReachable(panel);
  await controls
    .getByRole("button", { name: "Open in Game Review", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
  const review = page.getByRole("group", { name: "Move navigation" });
  const reviewSummary = review.locator("summary");
  await reviewSummary.click();
  const reviewPanel = review.locator(".replay-menu-content");
  await expect(reviewPanel).toBeVisible();
  await page.setViewportSize({ width: 740, height: 360 });
  await reviewSummary.scrollIntoViewIfNeeded();
  await assertReachable(reviewPanel);
  await review.getByRole("button", { name: "Flip board", exact: true }).click();
  await expect(reviewSummary).toBeFocused();
  await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
});
