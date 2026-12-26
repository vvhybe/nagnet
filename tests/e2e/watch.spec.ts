import { expect, test } from "@playwright/test";

/* The built page with no relay to be had: the light watch works alone, against the preview's own tiny file. */

test.describe.configure({ timeout: 90_000 });
test.beforeEach(async ({ context }) => {
  await context.route("https://wifi-files.vvhybe.app/**", (r) => r.fulfill({ status: 404 }));
});

test("without the relay the light watch judges alone, and claims nothing it can't know", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Watch my wifi" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("NOT GUILTY", { timeout: 75_000 });
  await expect(page.getByRole("main")).not.toContainText(/packets|Mbps/);
  expect(errors).toEqual([]);
});

test("a download that got nothing is over: looking away, in the watch or after it, spends no more data", async ({
  page,
  context,
}) => {
  await context.route("**/desk.json", (r) =>
    r.fulfill({ json: { relay: null, download: true }, headers: { "access-control-allow-origin": "*" } }),
  );
  const asked: string[] = [];
  page.on("request", (r) => r.url().includes("/load-") && asked.push(r.url()));
  const lookAway = async () => {
    for (const state of ["hidden", "visible"]) {
      await page.evaluate((state) => {
        Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, state);
    }
    await page.waitForTimeout(2500);
  };
  await page.goto("/");
  await page.getByRole("button", { name: "Watch my wifi" }).click();
  await expect(page.getByText(/^4\d of 60 seconds$/)).toBeVisible({ timeout: 55_000 });
  expect(asked).toHaveLength(4);
  await lookAway();
  expect.soft(asked).toHaveLength(4);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("NOT GUILTY", { timeout: 70_000 });
  const before = asked.length;
  await lookAway();
  expect(asked).toHaveLength(before);
});

test("no witness at all: a mistrial, without a minute's wait, and another try", async ({ page, context }) => {
  await context.route("**/beat.txt", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Watch my wifi" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("MISTRIAL", { timeout: 25_000 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/^\d+ of 60 seconds$/)).toBeVisible({ timeout: 10_000 });
});

test("a browser that can't do the watch: a mistrial, not a page that waits forever", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error("no workers here");
      }
    } as unknown as typeof Worker;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Watch my wifi" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("MISTRIAL", { timeout: 5000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
