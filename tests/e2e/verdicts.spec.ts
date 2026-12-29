import type { Page } from "@playwright/test";
import { expect, headline, order, test } from "./internet";

/* What is wrong, told from a page. The tree itself is tested in src/detective/verdicts.test.ts, and on real networks in lab/home.ts; here it has to find its clues in a real browser. */

const KNOWS = /^How it knows$/;
const panel = (page: Page) => page.getByRole("heading", { name: KNOWS }).locator("..");
const NAME_SERVERS = ["1.1.1.1", "8.8.8.8", "cloudflare-dns.com", "dns.google"];

/** The page as it is outside, on a name of its own: its own server is then one of those that can be asked. */
async function outside(page: Page) {
  await page.context().route("https://speed.example/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/status/"))
      return route.fulfill({ json: { health: "ok", says: "All well", incidents: [], parts: [] } });
    const response = await route.fetch({ url: `http://localhost:4180${url.pathname}` });
    return route.fulfill({ response });
  });
  await page.goto("https://speed.example/");
}

/** A "no" on the spot tells a blocker from a dead line, and must be heard on the spot by a slow phone too. */
for (const slower of [1, 4]) {
  const slowDown = async (page: Page) =>
    (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slower });

  test(`an extension that blocks strangers isn't taken for a dead line, ${slower}x slower`, async ({ page, net }) => {
    await slowDown(page);
    await page.addInitScript(() => {
      const real = window.fetch;
      window.fetch = (what, how) =>
        new URL(what as string, location.href).origin === location.origin
          ? real(what, how)
          : Promise.reject(new TypeError("Failed to fetch"));
    });
    void net;
    await outside(page);
    await expect(headline(page)).toHaveText("The line works. Something near you blocks nearly everything", {
      timeout: 15_000,
    });
    await expect(page.getByRole("status").first().getByText("likely")).toBeVisible();
    await expect(panel(page)).toContainText("Sooner than any server could");
    await expect(panel(page)).toContainText("This network only lets some places through");
    await expect(page.getByText("down since")).toHaveCount(0);
  });

  test(`a filter for name servers is named, and the line isn't called clear, ${slower}x slower`, async ({
    page,
    net,
  }) => {
    await slowDown(page);
    await net.blocked(NAME_SERVERS);
    await page.goto("/");
    await expect(headline(page)).toHaveText("The line works. Something near you blocks Cloudflare and Google", {
      timeout: 15_000,
    });
  });
}

test("a device that lives in the past is told the date", async ({ page, net }) => {
  net.gone = true;
  await page.clock.setFixedTime(new Date("2020-01-01T12:00:00Z"));
  await page.goto("/");
  await expect(headline(page)).toHaveText("This device's clock is wrong");
  await expect(page.getByRole("status").first()).toContainText("1 January 2020");
  await expect(page.getByRole("button", { name: "check my router" })).toHaveCount(0);
});

test("a provider that was going dark explains the silence after it", async ({ page, net }) => {
  net.dark = 0.6;
  await page.goto("/");
  await headline(page).filter({ hasText: "The line is clear" }).waitFor();
  await expect(page.getByText("60% of its networks have gone silent").first()).toBeVisible();
  await expect(page.getByRole("log")).toContainText("Your provider, officially");
  net.gone = "lost";
  await expect(headline(page)).toHaveText("Your provider is going dark, and you with it", { timeout: 20_000 });
  await expect(panel(page)).toContainText("Yes: 60% of its networks have gone silent.");
});

test("on mobile data no router is looked for", async ({ page, net }) => {
  net.gone = "lost";
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { type: "cellular", effectiveType: "4g", saveData: false }),
    }),
  );
  await page.goto("/");
  await expect(headline(page)).toHaveText("You are on mobile data, and it leads nowhere", { timeout: 15_000 });
  await expect(page.getByText("None on mobile data")).toBeVisible();
  await expect(page.getByLabel(/No router answers/)).toHaveCount(0);
});

test("a company that says it is down is blamed, and not the line", async ({ page, net }) => {
  net.says.set("www.cloudflarestatus.com", { indicator: "critical", description: "Major outage" });
  await page.goto("/");
  await headline(page).filter({ hasText: "The line is clear" }).waitFor();
  await expect(page.getByText("Major outage").first()).toBeVisible();
  await expect(page.getByRole("log")).toContainText("Cloudflare, officially");
  net.silent.add("1.1.1.1").add("cloudflare-dns.com");
  await order(page, "where");
  await expect(headline(page)).toHaveText("Your line works. Cloudflare doesn't");
});

test("why: every question behind the verdict, and what else it could be", async ({ page, net }) => {
  net.gone = "lost";
  await page.goto("/");
  await expect(headline(page)).toHaveText("The break is at your router or beyond it", { timeout: 15_000 });
  await order(page, "why");
  const log = page.getByRole("log");
  await expect(log).toContainText("Does anything outside answer? Nothing: not Cloudflare, not Google.");
  await expect(log).toContainText("Most likely: The line outside or the provider is down.");
  await expect(log).toContainText("Could also be: The router is frozen");
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    // the charts are measured and drawn again after a change of width
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("on a dead line nothing is said about what couldn't be asked", async ({ home, net }) => {
  net.gone = "lost";
  await home.getByRole("button", { name: "investigate" }).click();
  await expect(home.getByText("No speed test: there is no line to test")).toBeVisible({ timeout: 20_000 });
  await expect(home.locator("[data-finding]").filter({ hasText: /IPv6|UDP/ })).toHaveCount(0);
  await expect(home.getByRole("log")).not.toContainText("UDP");
});
