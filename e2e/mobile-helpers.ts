import type { Page } from "@playwright/test";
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
  await page.locator(".app").waitFor({ state: "visible" });
  const nav = page.getByRole("navigation", { name: "App navigation" });
  if ((await nav.getAttribute("data-dock-hidden")) === "true") {
    await page.evaluate(() => {
      window.scrollBy(0, -60);
      const rc = document.querySelector<HTMLElement>(".review-content");
      if (rc && rc.scrollTop > 0) rc.scrollBy(0, -60);
    });
    await page.waitForFunction(
      () => !document.querySelector('[data-dock-hidden="true"]'),
    );
  }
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
    await page.locator(".replay-menu summary").click();
  await button.click();
}

export async function explainReviewMove(page: Page) {
  await openMobileTab(page, "Review");
  if ((await page.locator(".app").getAttribute("data-current-ply")) === "0")
    await page.getByRole("button", { name: "Next move", exact: true }).click();
  await clickReviewTool(page, "Explain move");
}
