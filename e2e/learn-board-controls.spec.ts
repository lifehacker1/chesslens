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
    await expect(
      controls.getByRole("button", { name: "Open in Review", exact: true }),
    ).toHaveCount(hasReview ? 1 : 0);
    if (hasReview) {
      const open = controls.getByRole("button", {
        name: "Open in Review",
        exact: true,
      });
      expect(
        await open.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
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
  await inspect(
    page.getByRole("group", {
      name: "Championship training board",
      exact: true,
    }),
    true,
    "Next position",
  );
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Endgames");
  await inspect(
    page.getByRole("group", { name: "Study position", exact: true }),
    false,
    "Next lesson",
  );
  await page
    .getByRole("button", { name: "Back to Learn", exact: true })
    .click();
  await choose("Training scorecard");
  await page
    .getByRole("button", { name: "Start baseline", exact: true })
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
