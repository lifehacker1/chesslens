import type { Locator } from "@playwright/test";

export async function openPlayMenu(play: Locator) {
  const menu = play.locator("details.play-game-menu");
  if ((await menu.getAttribute("open")) === null) {
    await menu.locator("summary").click();
  }
}
