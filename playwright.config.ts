import { defineConfig, devices } from "@playwright/test";

// PLAYWRIGHT_BASE_URL runs the same suite against a deployed site; without it, against the local build
const remote = process.env.PLAYWRIGHT_BASE_URL;
const local = "http://localhost:4180";

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: remote ?? local,
    // Playwright pretends to be a light device by default; night is the app's own default
    colorScheme: "dark",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", testDir: "tests/e2e", use: { ...devices["Desktop Chrome"], colorScheme: "dark" } },
    // on the real internet: pnpm knocks
    ...(process.env.LIVE ? [{ name: "live", testDir: "tests/live", use: { ...devices["Desktop Chrome"] } }] : []),
  ],
  webServer: remote ? undefined : { command: "pnpm preview", url: local, reuseExistingServer: !process.env.CI },
});
