import { test, expect } from "@playwright/test";
import { openMobileTab } from "./mobile-helpers";
test("Google Drive save and restore use the local preview and recovery flow", async ({
  page,
}) => {
  let backup = "";
  await page.route("https://accounts.google.com/gsi/client", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: 'window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:"fixture",expires_in:600})})}}}',
    }),
  );
  await page.route("https://www.googleapis.com/**", async (r) => {
    expect(r.request().headers().authorization).toBe("Bearer fixture");
    if (r.request().method() === "POST") {
      const body = r.request().postData()!;
      backup = body
        .split("Content-Type: application/json\r\n\r\n")
        .at(-1)!
        .split("\r\n--")[0];
      await r.fulfill({ json: { id: "file" } });
      return;
    }
    if (r.request().url().includes("alt=media"))
      await r.fulfill({ contentType: "application/json", body: backup });
    else
      await r.fulfill({
        json: {
          files: backup ? [{ id: "file", size: String(backup.length) }] : [],
        },
      });
  });
  await page.goto("/");
  await openMobileTab(page, "Settings");
  const section = page.getByRole("region", { name: "Backup and restore" });
  await section.getByText("Google Drive backup", { exact: true }).click();
  await section
    .getByLabel("Google OAuth web client ID")
    .fill("fixture.apps.googleusercontent.com");
  await section.getByRole("button", { name: "Sign in with Google" }).click();
  await section
    .getByRole("button", { name: "Save backup to Google Drive" })
    .click();
  await expect(section).toContainText("Backup saved to Google Drive.");
  expect(JSON.parse(backup).format).toBe("chesslens-backup");
  await section
    .getByRole("button", { name: "Restore from Google Drive" })
    .click();
  await expect(section.getByLabel("Restore preview")).toBeVisible();
  await expect(
    section.getByRole("button", { name: "Merge backup into this device" }),
  ).toBeDisabled();
});
