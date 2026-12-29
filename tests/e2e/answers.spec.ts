import { ANSWERS, FRONT } from "../../src/answers/answers";
import { SITE } from "../../src/site";
import { expect, headline, test } from "./internet";

const find = (html: string, what: RegExp) => what.exec(html)?.[1].replaceAll("&#x27;", "'").replaceAll("&amp;", "&");

test("a search engine that runs no scripts gets every page whole", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  const listed = [...map.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => url);
  expect(listed).toEqual([`${SITE.url}/`, ...ANSWERS.map((a) => `${SITE.url}/${a.slug}`), `${SITE.url}/privacy`]);
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${SITE.url}/sitemap.xml`);

  const front = (await (await request.get("/")).text()).replaceAll("&#x27;", "'");
  expect(find(front, /<title>(.+?)<\/title>/)).toBe(`${SITE.title} | ${SITE.by}`);
  expect(front.match(/<h1/g)).toHaveLength(1);
  for (const s of [FRONT.short, ...FRONT.sections.map((s) => s.title)]) expect(front).toContain(s);
  for (const a of ANSWERS) expect(front).toContain(`href="/${a.slug}"`);

  for (const a of ANSWERS) {
    const res = await request.get(`/${a.slug}`);
    expect(res.status(), a.slug).toBe(200);
    const html = await res.text();
    expect(find(html, /<title>(.+?)<\/title>/)).toBe(`${a.title} | ${SITE.by}`);
    expect(find(html, /<link rel="canonical" href="(.+?)"/)).toBe(`${SITE.url}/${a.slug}`);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(find(html, /<h1[^>]*>(.+?)<\/h1>/)).toBe(a.ask);
    for (const s of a.sections) expect(html.replaceAll("&#x27;", "'")).toContain(s.title);
    const facts = JSON.parse(find(html, /<script type="application\/ld\+json">(.+?)<\/script>/)!);
    expect(facts["@type"]).toBe("BreadcrumbList");
  }
  expect((await request.get("/card.png")).status()).toBe(200);
  expect((await request.get("/no-such-page")).status()).toBe(404);
});

test("an answer brings its panel up, and leads to the next one without starting over", async ({ page, net }) => {
  await page.goto("/router-security-check");
  await expect(page.getByRole("heading", { level: 1, name: "Is my router safe?" })).toBeVisible();
  const heads = await page.getByRole("heading", { level: 2 }).allInnerTexts();
  expect(heads.indexOf("How exposed you are")).toBeLessThan(heads.indexOf("Download"));
  await headline(page).filter({ hasText: "The line is clear" }).waitFor();
  await page.getByLabel(/can't see what router/).fill("Archer AX21");
  await page.getByRole("button", { name: "look it up" }).click();
  await expect(page.getByText("1 known hole for “Archer AX21”")).toBeVisible();

  const before = net.asked.length;
  await page.getByRole("link", { name: "NAT type test" }).click();
  await expect(page).toHaveTitle(/^NAT type test/);
  // the case stays open: what was found is still there, and nobody is asked everything again
  await expect(page.getByText("1 known hole for “Archer AX21”")).toBeVisible();
  expect(net.asked.length - before).toBeLessThan(10);
});

test("the internet monitor shows what it sees and all it wrote down, before anything else", async ({ page, net }) => {
  void net;
  await page.addInitScript(() => {
    const out = (i: number) => ({ from: i * 1e6, to: i * 1e6 + 95_000, kind: "past-router", title: `Break ${i}` });
    const outages = Array.from({ length: 12 }, (_, i) => out(i + 1));
    localStorage.setItem("speed-test:history", JSON.stringify({ runs: [], outages }));
  });
  await page.goto("/internet-monitor");
  const heads = await page.getByRole("heading", { level: 2 }).allInnerTexts();
  expect(heads.filter((h) => /^(Long sessions|On record)$/.test(h))).toEqual(["Long sessions", "On record"]);
  expect(heads.indexOf("On record")).toBeLessThan(heads.indexOf("Download"));
  const rows = page.getByRole("table").getByRole("row").filter({ hasText: "Break" });
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toContainText("Break 12, for 1 min 35 s");
  await page.getByRole("button", { name: "show all 12" }).click();
  await expect(rows).toHaveCount(12);

  await page.getByRole("article").getByRole("link", { name: "a site is down for everyone" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Is it down, or is it me?" })).toBeVisible();
});

test("an answer fits a small phone", async ({ page, net }) => {
  void net;
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/ping-so-high");
  await page.getByRole("heading", { level: 1, name: "Why is my ping so high?" }).waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
