import { expect, headline, test } from "./internet";

test.use({ serviceWorkers: "allow" });

test("opens with no internet at all, and still investigates", async ({ page, net, context }) => {
  await page.goto("/");
  await expect(page.getByText("works offline")).toBeVisible({ timeout: 20_000 });
  net.gone = true;
  await context.setOffline(true);
  await page.reload();
  // its workers come out of the cache too: without them the watch and the look wouldn't start
  await expect(headline(page)).toHaveText("This device isn't connected to any network", { timeout: 20_000 });
  await expect(page.getByText("signal", { exact: true }).locator("..")).toContainText("lost", { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "look again" })).toBeEnabled();
  // a page that was never opened before: the front page stands in for it
  await page.goto("/wifi-connected-no-internet");
  await expect(headline(page)).toHaveText("This device isn't connected to any network", { timeout: 20_000 });
});
