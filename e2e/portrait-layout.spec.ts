import { expect, test } from "@playwright/test";
import { clickReviewTool, openMobileTab } from "./mobile-helpers";

for (const width of [360, 390, 407]) {
  test(
    "portrait boards and actions stay clear of the dock at " + width,
    async ({ page }) => {
      await page.setViewportSize({
        width,
        height: width === 360 ? 640 : width === 390 ? 844 : 904,
      });
      await page.goto("/");
      const check = async (selector: string) => {
        await expect
          .poll(
            () =>
              page.evaluate((sel) => {
                const dock = document
                  .querySelector(".mobile-app-nav")!
                  .getBoundingClientRect();
                const boxes = Array.from(document.querySelectorAll(sel))
                  .map((el) => el.getBoundingClientRect())
                  .filter((r) => r.width && r.height);
                return (
                  boxes.length > 0 &&
                  boxes.every(
                    (r) =>
                      r.top >= 48 &&
                      r.bottom <= dock.top + 1 &&
                      r.left >= 0 &&
                      r.right <= innerWidth,
                  )
                );
              }, selector),
            { message: selector },
          )
          .toBe(true);
      };
      const tools = page.locator(".replay-navigation summary");
      await tools.click();
      const last = page.getByRole("button", { name: "Next blunder" });
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(tools).toBeFocused();
      await expect(last).toBeHidden();
      const next = page.getByRole("button", { name: "Next move", exact: true });
      await next.click();
      await next.click();
      await clickReviewTool(page, "Explain move");
      await page.getByRole("button", { name: "Compare moves" }).click();
      const comparison = page.locator(".variation-grid .study-board:visible");
      await check(
        ".learn-board-comparison .study-board,.learn-board-comparison .learn-board-navigation",
      );
      const board = await comparison.boundingBox();
      await page
        .getByRole("button", { name: "Engine line", exact: true })
        .click();
      await check(
        ".learn-board-comparison .study-board,.learn-board-comparison .learn-board-navigation",
      );
      expect(await comparison.boundingBox()).toEqual(board);
      await page.getByRole("button", { name: "Back to Explain move" }).click();
      await page
        .getByRole("button", { name: "Back to Review", exact: true })
        .click();
      await openMobileTab(page, "New game");
      const start = page.getByRole("button", {
        name: "Start game",
        exact: true,
      });
      const bg = (el: Element) => getComputedStyle(el).backgroundColor;
      expect(await start.evaluate(bg)).not.toBe(
        await page
          .getByRole("button", { name: "Practice an opening" })
          .evaluate(bg),
      );
      await start.click();
      await expect(page.locator(".play-clock")).toHaveCount(2);
      if (width === 360) {
        await expect(page.locator(".app main")).toHaveCSS("padding-top", "2px");
        expect(
          (await page.locator(".play-workspace .study-board").boundingBox())!
            .width,
        ).toBeGreaterThan(300);
      }
      await check(
        ".play-player .play-clock,.play-workspace .study-board,.play-control-panel",
      );
      await openMobileTab(page, "Learn");
      await page.getByRole("button", { name: "Openings", exact: true }).click();
      await page
        .getByRole("button", { name: /Italian Game/ })
        .first()
        .click();
      const lessonBoard = page.locator(".opening-lesson .study-board");
      const study = await lessonBoard.boundingBox();
      for (const name of ["Model game", "Drill"]) {
        await page.getByRole("button", { name, exact: true }).click();
        await check(
          ".opening-lesson .study-board,.opening-lesson .learn-board-navigation",
        );
        expect(await lessonBoard.boundingBox()).toEqual(study);
      }
      await expect(page.locator(".opening-lesson select")).toHaveCount(0);
      await expect(
        page.locator(".opening-lesson .lesson-side button"),
      ).toHaveCount(2);
      await expect(
        page.locator(".opening-lesson .lesson-timer button"),
      ).toHaveCount(5);
      await check(
        ".opening-lesson .lesson-side button, .opening-lesson .lesson-timer button, .opening-lesson summary[aria-label='Board tools']",
      );
      const ten = page.getByRole("button", { name: "10 min", exact: true });
      await ten.click();
      await expect(ten).toHaveAttribute("aria-pressed", "true");
      await check(
        ".opening-lesson .lesson-timer button, .opening-lesson [role=timer]",
      );
      await page.getByRole("button", { name: "Untimed", exact: true }).click();
      await page.getByRole("button", { name: "Back to lesson" }).click();
      await page.getByRole("button", { name: "All openings" }).click();
      await page.getByRole("button", { name: "Back to Learn" }).click();
      await page.getByRole("button", { name: "Endgames", exact: true }).click();
      await page.getByRole("button", { name: /Take the opposition/ }).click();
      await check(
        ".learning-hub .study-board,.learning-hub .learn-board-navigation",
      );
      await page.getByText("Lesson idea", { exact: true }).click();
      await expect(page.getByText(/Place the kings/)).toBeVisible();
      await page.getByRole("button", { name: "Back to Endgames" }).click();
      await page.getByRole("button", { name: "Back to Learn" }).click();
      await page
        .getByRole("button", { name: "Middlegames", exact: true })
        .click();
      await page.getByRole("button", { name: /Isolated queen’s pawn/ }).click();
      await check(
        ".learning-hub .study-board,.learning-hub .learn-board-navigation",
      );
      await page.getByRole("button", { name: "Back to Middlegames" }).click();
      await page.getByRole("button", { name: "Back to Learn" }).click();
      await page
        .getByRole("button", { name: "Championship training", exact: true })
        .click();
      await page
        .getByRole("button", { name: /Capablanca’s rook activity/ })
        .click();
      await check(
        ".learning-hub .study-board,.learning-hub .learn-board-navigation",
      );
      await openMobileTab(page, "Settings");
      await expect(
        page.getByLabel("App appearance theme").locator("option"),
      ).toHaveCount(7);
      await page.getByText("Preview glass themes", { exact: true }).click();
      await expect(page.locator(".theme-preset-chip")).toHaveCount(6);
      await page
        .getByLabel("Jump to settings section")
        .selectOption({ label: "Engine & analysis" });
      await expect(
        page.getByLabel("Analysis engine", { exact: true }),
      ).toBeInViewport();
      await page.getByRole("button", { name: "Back to More" }).click();
      await expect(
        page.getByRole("region", { name: "More destinations" }),
      ).toBeVisible();
      await expect(page.locator('[data-destination="settings"]')).toBeFocused();
      await page.locator('[data-destination="patterns"]').click();
      await page.goBack();
      await expect(page.locator('[data-destination="patterns"]')).toBeFocused();
    },
  );
}
