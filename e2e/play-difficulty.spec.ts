import { expect, test } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";

test("a saved Casual game keeps its wider real-engine search", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    const commands: string[] = [];
    Object.defineProperty(window, "__chesslensUciCommands", {
      value: commands,
    });
    Worker.prototype.postMessage = function (
      message: unknown,
      ...other: unknown[]
    ) {
      if (typeof message === "string") commands.push(message);
      return Reflect.apply(send, this, [message, ...other]);
    } as typeof send;
  });
  await page.goto("/");
  await openMobileTab(page, "New game");
  const play = page.getByRole("region", { name: "Play chess" });
  const button = (name: string) =>
    play.getByRole("button", { name, exact: true });
  await button("Casual").click();
  await expect(play.getByText(/More forgiving/)).toBeVisible();
  await button("Start game").click();
  await expect(play.getByRole("status")).toContainText("Saved on this device");
  await page.reload();
  await openMobileTab(page, "Games");
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await button("e2 White p").click();
  await button("e4 empty").click();
  await expect(play.getByLabel("Played moves").getByRole("button")).toHaveCount(
    2,
    { timeout: 30000 },
  );
  const sent = await page.evaluate(
    () =>
      (window as unknown as { __chesslensUciCommands: string[] })
        .__chesslensUciCommands,
  );
  expect(sent).toContain("setoption name MultiPV value 8");
  expect(sent).toContain("go depth 4 movetime 250");
});
