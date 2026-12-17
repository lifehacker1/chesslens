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
    nextLabel: string,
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
    const next = controls.getByRole("button", { name: nextLabel, exact: true });
    await expect(next).toBeVisible();
    expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(
      await next.evaluate((el) => ({
        radius: getComputedStyle(el).borderRadius,
        color: getComputedStyle(el).backgroundColor,
      })),
    ).toEqual(expectedNext);
    const tools = controls.locator("summary");
    expect((await tools.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await controls.boundingBox())!.y).toBeGreaterThanOrEqual(
      (await board.boundingBox())!.y + (await board.boundingBox())!.height - 1,
    );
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
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(
    page.getByRole("group", { name: "Board controls", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(844);
  await page.setViewportSize(oldViewport);
});
