import { expect, type Page } from "@playwright/test";
export async function revealAppDock(page: Page) {
  await page.locator(".app").waitFor({ state: "visible" });
  const nav = page.getByRole("navigation", { name: "App navigation" });
  if ((await nav.getAttribute("data-dock-hidden")) === "true") {
    await page.evaluate(() => {
      const focused = document.activeElement;
      if (
        focused instanceof HTMLElement &&
        focused.matches(
          'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea',
        )
      ) {
        // Dismiss the text field before attempting to tap the app dock.
        focused.blur();
        return;
      }
      const review = document.querySelector<HTMLElement>(".review-content");
      if (review?.scrollTop) review.scrollBy({ top: -60, behavior: "instant" });
      else window.scrollBy({ top: -60, behavior: "instant" });
    });
    // Wait for the actual dock to reappear through Playwright's locator polling.
    await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  }
  return nav;
}
export async function openMobileTab(
  page: Page,
  tab:
    | "Review"
    | "Games"
    | "Insights"
    | "My Patterns"
    | "Learn"
    | "Settings"
    | "New game"
    | "More",
) {
  const nav = await revealAppDock(page);
  if (await nav.isVisible()) {
    if (tab === "Insights") {
      await nav.getByRole("button", { name: "Review", exact: true }).click();
      await page
        .getByRole("button", { name: "Game Insights", exact: true })
        .click();
    } else if (tab === "Settings" || tab === "My Patterns") {
      await nav.getByRole("button", { name: "More", exact: true }).click();
      await page
        .getByRole("region", { name: "More destinations" })
        .getByRole("button", { name: new RegExp(`^${tab}`) })
        .click();
    } else await nav.getByRole("button", { name: tab, exact: true }).click();
  }
}
export async function clickReviewTool(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  if (!(await button.isVisible()))
    await page.locator(".replay-navigation .replay-menu summary").click();
  await button.click();
}

export async function explainReviewMove(page: Page) {
  await openMobileTab(page, "Review");
  if ((await page.locator(".app").getAttribute("data-current-ply")) === "0")
    await page.getByRole("button", { name: "Next move", exact: true }).click();
  await clickReviewTool(page, "Explain move");
}

export async function openSavedOnline(page: Page) {
  if (
    await page
      .getByLabel("Chess.com views", { exact: true })
      .and(page.locator("select"))
      .isVisible()
  )
    await page
      .getByLabel("Chess.com views", { exact: true })
      .selectOption("saved");
  else
    await page
      .getByRole("button", { name: "Saved & downloads", exact: true })
      .click();
}

export async function showGamesSearch(page: Page) {
  if (
    await page.getByRole("button", { name: "Search", exact: true }).isVisible()
  )
    await page.getByRole("button", { name: "Search", exact: true }).click();
}

export async function showListActions(page: Page) {
  if (
    await page
      .getByRole("button", { name: "List actions", exact: true })
      .isVisible()
  )
    await page
      .getByRole("button", { name: "List actions", exact: true })
      .click();
}
