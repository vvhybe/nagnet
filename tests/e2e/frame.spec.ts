import { expect, test } from "@playwright/test";

test("the page names itself and offers one button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("wifi");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Is your wifi guilty?");
  await expect(page.getByRole("button", { name: "Watch my wifi" })).toBeEnabled();
  await expect(page.getByText("Takes a minute. Uses up to 100 MB.")).toBeVisible();
  await expect(page.getByRole("contentinfo")).not.toContainText("the original");
});

test("the light watch's file is tiny", async ({ request }) => {
  const res = await request.get("/beat.txt");
  expect(res.status()).toBe(200);
  expect((await res.body()).length).toBeLessThanOrEqual(2);
});
