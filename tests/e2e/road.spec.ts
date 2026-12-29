import type { Page } from "@playwright/test";
import { expect, headline, order, test } from "./internet";

/* Whom the line believes, and whether a site is down for everyone. */

const road = (page: Page) =>
  page.locator("section", { has: page.getByRole("heading", { name: "Can your line be fooled?" }) }).last();
const row = (page: Page, name: string) => road(page).locator("dl > div", { hasText: name });
const site = (page: Page) => page.getByLabel(/Is another site down/);

test("a false route that is refused is seen on opening, and names are only tested when asked", async ({
  home,
  net,
}) => {
  await expect(road(home)).toContainText("The false route was refused");
  await expect(row(home, "Your provider's own addresses")).toContainText("signed");
  await expect(row(home, "Names of the sites you open")).toContainText("readable on the way");
  await expect(row(home, "Forged names")).toContainText("checked when you investigate");
  expect(net.asked.filter((host) => /dnscheck|ippacket|globalping/.test(host))).toEqual([]);

  await road(home).getByRole("button", { name: "check" }).click();
  await expect(row(home, "Forged names")).toContainText("refused");
  await expect(row(home, "Who looks up your names")).toContainText("Example Telecom");
  await expect(row(home, "Who looks up your names")).toContainText("Your provider does");
  await expect(road(home).getByRole("button", { name: "check again" })).toBeEnabled();
});

test("a provider that follows false routes is told on", async ({ page, net }) => {
  net.careless = true;
  await page.goto("/bgp-hijack-test");
  await expect(road(page)).toContainText("The false route was followed", { timeout: 20_000 });
  await expect(page.locator("[data-finding]", { hasText: "Your provider follows hijacked routes" })).toBeVisible();
  await expect(row(page, "Your provider's own addresses")).toContainText("not signed");
  await road(page).getByRole("button", { name: "check" }).click();
  await expect(row(page, "Forged names")).toContainText("believed");
});

test("a blocker that stops the question doesn't make the provider look careful", async ({ page, net }) => {
  await net.blocked(["valid.rpki.cloudflare.com", "invalid.rpki.cloudflare.com"]);
  await page.goto("/");
  await expect(road(page)).toContainText("It couldn't be told", { timeout: 20_000 });
  await expect(page.locator("[data-finding]", { hasText: "Hijacked routes are refused" })).toHaveCount(0);
});

test("on another network, what was said of the last provider is forgotten", async ({ home, net }) => {
  await expect(road(home)).toContainText("The false route was refused");
  await road(home).getByRole("button", { name: "check" }).click();
  await expect(row(home, "Forged names")).toContainText("refused");
  net.gone = true;
  await expect(headline(home)).not.toContainText("The line is clear", { timeout: 20_000 });
  Object.assign(net, { gone: false, moved: true, careless: true });
  await expect(road(home)).toContainText("The false route was followed", { timeout: 25_000 });
  await expect(row(home, "Forged names")).toContainText("checked when you investigate");
});

test("a site that fails here is asked for elsewhere, and only once it was typed", async ({ home, net }) => {
  expect(net.asked).not.toContain("api.globalping.io");
  net.silent.add("shop.example");
  await site(home).fill("https://shop.example/basket?id=1");
  await site(home).press("Enter");
  await expect(home.getByText("shop.example is up. It's just you")).toBeVisible();
  await expect(home.getByText(/your own provider's network among them/)).toBeVisible();
  await expect(home.getByRole("listitem").filter({ hasText: "Firsttown" })).toContainText("your provider's network");

  net.down.add("shop.example");
  await home.getByRole("button", { name: "ask the world" }).click();
  await expect(home.getByText("shop.example is down for everyone")).toBeVisible();
});

test("what isn't a site is sent nowhere, and the console asks the same question", async ({ home, net }) => {
  await site(home).fill("two words");
  await site(home).press("Enter");
  await expect(home.getByText("That isn't the address of a site.")).toBeVisible();
  await expect(site(home)).toHaveAttribute("aria-invalid", "true");
  await site(home).fill("news.example");
  await expect(site(home)).toHaveAttribute("aria-invalid", "false");
  expect(net.asked).not.toContain("api.globalping.io");

  await order(home, "down news.example");
  await expect(home.getByRole("log")).toContainText("Firsttown, MA (Example Telecom): answers in 80 ms");
  await expect(home.getByRole("log")).toContainText("news.example is up, for you too");
});

test("the blocklists are asked with Shodan, and never before", async ({ home, net }) => {
  net.listed.add("bl.spamcop.net");
  const button = home.getByRole("button", { name: "look from outside" });
  await expect(home.getByText(/On the list of/)).toHaveCount(0);
  await button.click();
  const told = home.locator("p", { hasText: /On the list of/ });
  await expect(told.getByRole("link", { name: "SpamCop" })).toHaveAttribute("href", /spamcop\.net/);
  await expect(told).not.toContainText("DroneBL");
});

test("what Cloudflare saw stands beside what attackers use", async ({ home }) => {
  const safety = home.locator("section", { has: home.getByRole("heading", { name: "What Cloudflare saw happen" }) });
  await expect(safety.last().getByRole("link", { name: /A country went dark/ })).toHaveAttribute(
    "href",
    "https://blog.cloudflare.com/dark/",
  );
  await expect(safety.last()).toContainText("outage");
});

test("all of it fits a small phone", async ({ page, net }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  net.careless = true;
  await page.goto("/bgp-hijack-test");
  await expect(road(page)).toContainText("The false route was followed", { timeout: 20_000 });
  await road(page).getByRole("button", { name: "check" }).click();
  await expect(row(page, "Forged names")).toContainText("believed");
  await site(page).fill("a-shop-with-an-unreasonably-long-name.example");
  await site(page).press("Enter");
  await expect(page.getByText(/is up, for you too/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
