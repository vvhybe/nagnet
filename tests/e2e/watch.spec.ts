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

test("no witness at all: a mistrial, without a minute's wait, and another try", async ({ page, context }) => {
  await context.route("**/beat.txt", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Watch my wifi" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("MISTRIAL", { timeout: 25_000 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/^\d+ of 60 seconds$/)).toBeVisible({ timeout: 10_000 });
});
