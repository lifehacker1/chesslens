import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("browses a player and championship, then studies a recorded game", async ({
  page,
}) => {
  await page.goto("/");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Master Games", exact: true }).click();
  const catalogue = page.getByRole("group", { name: "Master Games catalogue" });
  const search = page.getByRole("searchbox", {
    name: "Search Master Games catalogue",
  });
  await catalogue.getByRole("button", { name: "Players", exact: true }).click();
  await search.fill("jose");
  await page.getByRole("button", { name: /José Raúl Capablanca/ }).click();
  await expect(
    page.getByRole("heading", { name: "José Raúl Capablanca" }),
  ).toBeVisible();
  await expect(page.getByText(/without losing a game/)).toBeVisible();
  await page.getByRole("button", { name: "Back to catalogue" }).click();
  await expect(search).toHaveValue("jose");

  await catalogue
    .getByRole("button", { name: "Championships", exact: true })
    .click();
  await search.fill("1972");
  await page
    .getByRole("button", { name: /1972 World Chess Championship/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "1972 World Chess Championship" }),
  ).toBeVisible();
  await expect(page.getByText(/12½–8½/)).toBeVisible();
  await page
    .getByRole("button", { name: /Fischer vs Spassky · Game 6/ })
    .click();
  const board = page.getByRole("group", {
    name: "Master game challenge board",
    exact: true,
  });
  await board.getByRole("button", { name: "e3 White p", exact: true }).click();
  await board.getByRole("button", { name: "e4 empty", exact: true }).click();
  await expect(page.getByText(/Correct — 20. e4/)).toBeVisible();
  await page.getByRole("button", { name: "Replay full game" }).click();
  const navigation = page.getByRole("group", {
    name: "Master game replay board navigation",
  });
  await navigation.getByRole("button", { name: "Last", exact: true }).click();
  await expect(navigation).toContainText("41. Qf4 · 81/81 plies");
  await page.getByRole("button", { name: "Back to challenge" }).click();
  await page
    .getByRole("button", { name: "Back to profile or championship" })
    .click();
  await expect(
    page.getByRole("heading", { name: "1972 World Chess Championship" }),
  ).toBeVisible();
});
