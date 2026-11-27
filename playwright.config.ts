import { defineConfig, devices } from "@playwright/test";
import "dotenv/config";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests/e2e/specs",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // This is someone else's production site, so keep the load low.
  workers: isCI ? 2 : 3,
  reporter: [
    ["list"],
    ["html", { outputFolder: "reports/e2e-html", open: "never" }],
    ["junit", { outputFile: "reports/e2e-junit.xml" }],
  ],
  outputDir: "test-results",
  use: {
    baseURL: process.env.PH_BASE_URL ?? "https://www.producthunt.com",
    headless: true,
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "on-first-retry",
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    locale: "en-US",
    timezoneId: "UTC",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
      grepInvert: /@mobile/,
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
      grep: /@mobile/,
    },
  ],
});
