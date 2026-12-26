import { defineConfig, devices } from "@playwright/test";

// The trial: the witnesses against a line whose faults are known (lab/). It needs Docker, so it is not part of
// `pnpm test`. Every worker has a container and a server of its own (tests/lab/fixture.ts), so faults never mix.
export default defineConfig({
  testDir: "tests/lab",
  globalSetup: "./tests/lab/setup.ts",
  outputDir: "test-results/lab",
  fullyParallel: true,
  workers: 8,
  timeout: 120_000,
  reporter: "list",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // the lab's relay is on this PC, where Firefox won't look for one unless told; the real one is on the internet
        launchOptions: { firefoxUserPrefs: { "media.peerconnection.ice.loopback": true } },
      },
    },
  ],
});
