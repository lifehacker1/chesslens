import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
test("starter skills work without saved games, time out, restart and complete", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page
    .getByRole("navigation", { name: "Learning activities" })
    .getByRole("button", { name: "Practice", exact: true })
    .click();
  await page.getByText("Starter skills", { exact: true }).click();
  await page.getByRole("button", { name: "Forks", exact: true }).click();
  const board = page.getByRole("group", { name: "Skill exercise board" });
  await expect(board).toBeVisible();
  await page.clock.install();
  await page
    .getByRole("combobox", { name: "Exercise timer" })
    .selectOption("1");
  await page.clock.fastForward(61000);
  await expect(page.getByText(/Time expired ·/)).toBeVisible();
  await page.getByRole("button", { name: "Restart timer" }).click();
  await board.getByRole("button", { name: "b5 White n" }).click();
  await board.getByRole("button", { name: "d6 empty" }).click();
  await expect(page.getByText(/Completed · 1 move tried/)).toBeVisible();
  await page.getByRole("button", { name: "Back to practice list" }).click();
  await expect(page.getByText("Starter skills", { exact: true })).toBeVisible();
});
