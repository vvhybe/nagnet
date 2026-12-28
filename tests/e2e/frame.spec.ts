import { expect, test } from "@playwright/test";
import { APP, SEARCH } from "../../src/app";

/* What every vvhybe app keeps to, whatever it does. Tests of the app itself go in files of their own. */

test("wears the frame", async ({ page }) => {
  await page.goto("/");
  const [header, footer] = [page.getByRole("banner"), page.getByRole("contentinfo")];
  await expect(header.getByRole("link", { name: APP.name, exact: true })).toHaveAttribute("href", "/");
  await expect(header.getByRole("link", { name: "source ↗" })).toHaveAttribute("href", APP.repo);
  await expect(footer.getByRole("link", { name: "a vvhybe app" })).toHaveAttribute("href", "https://vvhybe.com");
  await expect(footer.getByRole("link", { name: APP.licence })).toBeVisible();
});

test("stands on night, and on paper by day", async ({ page }) => {
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto("/");
  expect(await ground()).toBe("rgb(7, 7, 8)");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await ground()).toBe("rgb(239, 236, 228)");
});

test("collects nothing, if its footer says so", async ({ page, context, baseURL }) => {
  test.skip(!APP.privacy, "it makes no such promise");
  const others = new Set<string>();
  page.on("request", (r) => new URL(r.url()).origin !== new URL(baseURL!).origin && others.add(new URL(r.url()).host));
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("contentinfo")).toContainText("I collect none of this.");
  expect(await context.cookies()).toEqual([]);
  // Whoever is asked for something sees who asks: then the footer has to name them. (Playwright keeps quiet about
  // files called favicon.ico, wherever they come from: those don't show up here.)
  if (!APP.privacy?.asks) expect([...others]).toEqual([]);
});

test("a search engine that runs no scripts gets every page whole", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  const pages = [...map.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => url);
  expect(pages[0]).toBe(`${APP.url}/`);
  expect(await (await request.get("/robots.txt")).text()).toContain(`${APP.url}/sitemap.xml`);
  const titles = new Set<string>();
  for (const url of pages) {
    const res = await request.get(new URL(url).pathname);
    expect(res.status(), url).toBe(200);
    const html = await res.text();
    const title = /<title>(.+?)<\/title>/.exec(html)?.[1] ?? "";
    expect(title.length, `the title of ${url} is shown whole`).toBeLessThanOrEqual(62);
    titles.add(title);
    expect(html.match(/<h1/g), `${url} has one heading`).toHaveLength(1);
    expect(/rel="canonical" href="(.+?)"/.exec(html)?.[1].replace(/\/$/, "")).toBe(url.replace(/\/$/, ""));
  }
  expect(titles.size, "every page has a title of its own").toBe(pages.length);
  expect(SEARCH.description.length).toBeGreaterThanOrEqual(110);
  expect(SEARCH.description.length).toBeLessThanOrEqual(185);
  for (const picture of ["/card.png", "/icon-192.png", "/icon-512.png"])
    expect((await request.get(picture)).status(), picture).toBe(200);
});

test("an address that doesn't exist says so, and leads home", async ({ page }) => {
  expect((await page.goto("/no-such-page"))?.status()).toBe(404);
  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(page).toHaveURL("/");
});

for (const [what, width] of [
  ["a small phone", 320],
  ["a tablet", 768],
] as const)
  test(`fits ${what}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
