import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
const port = process.env.CHESSLENS_TEST_PORT || "4190";
const prebuilt = process.env.CHESSLENS_TEST_PREBUILT === "1";
if (prebuilt && !existsSync("dist/index.html"))
  throw Error(
    "CHESSLENS_TEST_PREBUILT requires an existing verified production build",
  );
export default defineConfig({
  timeout: 120000,
  forbidOnly: !!process.env.CI,
  testDir: "./e2e",
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    baseURL: `http://127.0.0.1:${port}`,
    ...devices["Desktop Chrome"],
    launchOptions: process.env.CHESSLENS_TEST_EXECUTABLE_PATH
      ? { executablePath: process.env.CHESSLENS_TEST_EXECUTABLE_PATH }
      : undefined,
    channel:
      process.env.CI || process.env.CHESSLENS_TEST_EXECUTABLE_PATH
        ? undefined
        : process.env.CHESSLENS_TEST_BROWSER || "msedge",
  },
  webServer: process.env.CHESSLENS_TEST_SKIP_SERVER
    ? undefined
    : {
        command: `${prebuilt ? "" : "npm run build && "}npm run preview -- --port ${port} --strictPort`,
        url: `http://127.0.0.1:${port}`,
        // A local non-prebuilt run performs independent replay of 10k source
        // games. The CI prebuilt server still has the normal 60s readiness cap.
        timeout: prebuilt ? 60_000 : 15 * 60_000,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: "desktop" },
  ],
});
