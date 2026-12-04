import { defineConfig, devices } from "@playwright/test";
const port = process.env.CHESSLENS_TEST_PORT || "4190";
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
        command: `npm run build && npm run preview -- --port ${port} --strictPort`,
        url: `http://127.0.0.1:${port}`,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    { name: "desktop" },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
