import type { Page } from "@playwright/test";
import { APP } from "../../src/app";
import { SITE } from "../../src/site";
import { HOLE, expect, figure, headline, order, test } from "./internet";

test("opens in the frame of the vvhybe apps", async ({ home }) => {
  await expect(home.getByRole("heading", { level: 1 })).toHaveText(SITE.title);
  await expect(home.getByRole("link", { name: SITE.short, exact: true })).toHaveAttribute("href", "/");
  await expect(home.getByRole("link", { name: "source ↗" })).toHaveAttribute("href", /github\.com\/vvhybe/);
  await expect(home.getByRole("link", { name: "sponsor" })).toHaveAttribute("href", "https://vvhybe.com/sponsor");
  const footer = home.getByRole("contentinfo");
  await expect(footer).toContainText("© 2026 vvhybe. No data collected.");
  await expect(footer.getByRole("link")).toHaveText(["Home", "About", "Privacy", "License"]);
});

test("an address that doesn't exist says so, in the same frame, and leads home", async ({ page, net }) => {
  void net;
  expect((await page.goto("/no-such-page"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is nothing here");
  await expect(page.getByRole("contentinfo")).toContainText("No data collected.");
  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE.title);
});

test("collects nothing, as its footer says", async ({ home, net, context }) => {
  await expect(home.getByRole("contentinfo")).toContainText("No data collected.");
  await expect.poll(() => net.asked.length).toBeGreaterThan(20);
  expect(await context.cookies()).toEqual([]);
  // whoever counts visitors would be asked too
  expect(net.asked.filter((host) => /analytics|insights|doubleclick|tagmanager|sentry|segment/.test(host))).toEqual([]);
});

test("names everybody it asks, a click away, and the case stays open meanwhile", async ({ home }) => {
  await order(home, "nonsense");
  await home.getByRole("link", { name: "Privacy" }).click();
  await expect(home.getByRole("heading", { level: 1 })).toHaveText("Privacy");
  for (const { who } of APP.privacy!.asks!) await expect(home.getByRole("main")).toContainText(who);
  await home.setViewportSize({ width: 320, height: 700 });
  expect(await home.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await home.getByRole("contentinfo").getByRole("link", { name: "Home" }).click();
  await expect(home.getByRole("log")).toContainText("nonsense");
});

test("says where the line breaks, and that it came back", async ({ home, net, context }) => {
  net.gone = true;
  await context.setOffline(true);
  await expect(headline(home)).toHaveText("This device isn't connected to any network", { timeout: 15_000 });
  await expect(home.getByRole("heading", { name: "What to do, in this order" })).toBeVisible();
  net.gone = false;
  await context.setOffline(false);
  await expect(headline(home)).toContainText("The line is clear", { timeout: 15_000 });
  await expect(home.getByRole("log")).toContainText("The line is back after");
});

test("a line that dies without the browser noticing is noticed by the watch", async ({ home, net }) => {
  await home.waitForTimeout(3000); // some answers first: silence is only news after them
  net.gone = true;
  await expect(home.getByRole("log")).toContainText("The line went silent", { timeout: 20_000 });
  await expect(home.getByRole("complementary", { name: "Alerts" })).toHaveAttribute("data-alarm", "critical");
  net.gone = false;
  await expect(home.getByRole("log")).toContainText("The line is back after", { timeout: 20_000 });
});

test("the watch goes on in a tab that nobody is looking at", async ({ page, net }) => {
  // there a browser calls the page's own timers once a minute; here they are never called at all
  await page.addInitScript(() => (window.setInterval = (() => 0) as unknown as typeof window.setInterval));
  await page.goto("/internet-monitor");
  await expect(headline(page)).toHaveText("The line is clear, end to end", { timeout: 15_000 });
  await page.waitForTimeout(3000);
  net.gone = true;
  await expect(page.getByRole("log")).toContainText("The line went silent", { timeout: 20_000 });
  net.gone = false;
  await expect(page.getByRole("log")).toContainText("The line is back after", { timeout: 20_000 });
  await expect(page.getByRole("table").getByText("Outage")).toHaveCount(1);
});

test("a line that dies in the middle of a test is found dead, and nobody is called well over it", async ({
  home,
  net,
  context,
}) => {
  test.setTimeout(60_000);
  const alarm = home.getByRole("complementary", { name: "Alerts" });
  await expect(alarm).toContainText("All clear at the", { timeout: 15_000 });
  await home.getByRole("button", { name: "save data" }).click();
  await home.getByRole("button", { name: "investigate" }).click();
  await expect(headline(home)).toHaveText("Filling the way down", { timeout: 15_000 });
  net.gone = true;
  await context.setOffline(true);
  await expect(home.getByText("The line broke in the middle of the test.")).toBeVisible({ timeout: 40_000 });
  await expect(alarm).toHaveAttribute("data-alarm", "critical");
  await expect(home.getByRole("log")).not.toContainText("services answered");
});

test("the light behind the page follows the line", async ({ home, net }) => {
  const light = home.locator(".light");
  await expect(light).toHaveAttribute("data-line", "clear");
  await home.waitForTimeout(3000); // some answers first: silence is only news after them
  net.gone = true;
  await expect(light).toHaveAttribute("data-line", "cut", { timeout: 20_000 });
  net.gone = false;
  await expect(light).toHaveAttribute("data-line", "clear", { timeout: 20_000 });
});

/** Counts what is drawn, on what says it is a graphics card. The browser of the tests has none, and gets a picture. */
const countDrawing = (page: Page) =>
  page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const { drawArrays, getExtension } = gl;
    Object.assign(window, { drawn: 0 });
    gl.drawArrays = function (...a) {
      (window as unknown as { drawn: number }).drawn++;
      return drawArrays.apply(this, a);
    };
    gl.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === "WEBGL_debug_renderer_info" ? null : getExtension.call(this, name);
    } as typeof gl.getExtension;
    const { getParameter } = gl;
    gl.getParameter = function (what) {
      return what === this.RENDERER ? "A graphics card" : getParameter.call(this, what);
    };
  });
const drawnIn = async (page: Page, ms: number) => {
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn);
  const before = await drawn();
  await page.waitForTimeout(ms);
  return (await drawn()) - before;
};
for (const [who, reducedMotion] of [
  ["moves", "no-preference"],
  ["stands still for who asked for less motion", "reduce"],
] as const)
  test(`the light ${who}`, async ({ page, net }) => {
    void net;
    await countDrawing(page);
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await expect(page.locator(".light[data-line=clear] canvas[data-on]")).toBeAttached({ timeout: 15_000 });
    await page.waitForTimeout(500);
    const drawn = await drawnIn(page, 1500);
    if (reducedMotion === "reduce") expect(drawn).toBe(0);
    else expect(drawn).toBeGreaterThan(3);
  });

test("a light that stands still costs a speed test nothing", async ({ page, net }) => {
  void net;
  await countDrawing(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".light[data-line=clear] canvas[data-on]")).toBeAttached({ timeout: 15_000 });
  await page.getByRole("button", { name: "investigate" }).click();
  await expect(headline(page)).toHaveText("Filling the way down", { timeout: 15_000 });
  await page.waitForTimeout(500);
  expect(await drawnIn(page, 1500)).toBe(0);
});

test("a browser that can't draw the light has a painted one", async ({ page, net }) => {
  void net;
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await page.goto("/");
  await expect(headline(page)).toHaveText("The line is clear, end to end", { timeout: 15_000 });
  const light = page.locator(".light");
  await expect(light.locator("canvas")).not.toHaveAttribute("data-on");
  expect(await light.evaluate((e) => getComputedStyle(e, "::before").opacity)).toBe("1");
  expect(wrong).toEqual([]);
});

test("one lost question doesn't leave a working line accused", async ({ page, net }) => {
  net.silent.add("dns.google");
  await page.goto("/");
  await expect(headline(page)).toHaveText("Some places answer and others don't", { timeout: 15_000 });
  // most of it works: worth a word, not the red light
  await expect(page.getByRole("complementary", { name: "Alerts" })).toHaveAttribute("data-alarm", "warning");
  net.silent.clear();
  await expect(headline(page)).toHaveText("The line is clear, end to end", { timeout: 15_000 });
});

test("measures the line both ways, and calls nothing measured that wasn't", async ({ home }) => {
  test.setTimeout(60_000);
  const speed = (name: string) =>
    home.locator("section", { has: home.getByRole("heading", { name, exact: true }) }).locator("p span");
  await expect(speed("Download").first()).toHaveText("--");
  await home.getByRole("button", { name: "save data" }).click();
  await home.getByRole("button", { name: "investigate" }).click();
  await expect(headline(home)).toHaveText("Filling the way down", { timeout: 15_000 });
  await home.getByRole("button", { name: "investigate again" }).waitFor({ timeout: 45_000 });
  for (const way of ["Download", "Upload"]) expect(await figure(speed(way).first())).toBeGreaterThan(1);
  await expect(home.getByText("Packet loss").locator("../..")).toContainText("not measured");
  // how good depends on the computer this runs on, which has to play the line as well: the unit tests hold the grades
  await expect(home.getByText(/^(Nothing holds it back|Held back by )/)).toHaveCount(3);
});

for (const [what, ups, least] of [
  ["one dead connection doesn't cost the whole upload", ["dead"], 5],
  // the first piece pays for opening the connection, and says little about the line
  ["a slow start and a dead connection don't pass for a slow line", ["late", "dead"], 25],
] as const)
  test(what, async ({ home, net }) => {
    test.setTimeout(60_000);
    net.ups.push(...ups);
    await home.getByRole("button", { name: "save data" }).click();
    await home.getByRole("button", { name: "investigate" }).click();
    await home.getByRole("button", { name: "investigate again" }).waitFor({ timeout: 45_000 });
    const upload = home.locator("section", { has: home.getByRole("heading", { name: "Upload", exact: true }) });
    expect(await figure(upload)).toBeGreaterThan(least);
  });

test("a service that is down and says so isn't blamed on you", async ({ page, net }) => {
  net.silent.add("discord.com");
  net.says.set("discordstatus.com", { indicator: "critical", description: "Major outage" });
  await page.goto("/");
  await expect(page.locator("[data-finding]", { hasText: "Discord is down, and it isn't you" })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: /^Discord/ }).click();
  const more = page.getByRole("dialog", { name: "Discord" });
  await expect(more).toContainText("no answer");
  await expect(more.getByRole("link", { name: "status page ↗" })).toHaveAttribute("href", /discordstatus\.com/);
});

test("what an ad blocker stops isn't held against the service", async ({ page, net }) => {
  await net.blocked(["discord.com", "teams.microsoft.com"]);
  await page.goto("/");
  await expect(page.locator("[data-finding]", { hasText: "2 services are blocked on your side" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("button", { name: /^Discord/ })).toContainText("blocked");
  // a company is one row, whatever it is that was blocked of it
  const microsoft = page.getByRole("button", { name: /^Microsoft/ });
  await expect(microsoft).toHaveCount(1);
  await expect(microsoft).toContainText("Teams: blocked");
  await expect(page.getByRole("button", { name: /no answer/ })).toHaveCount(0);
  await microsoft.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Microsoft" })).toContainText("The question never left");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a phone only shows who isn't well, and the rest when asked", async ({ page, net }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  net.silent.add("discord.com");
  await page.goto("/");
  const row = (name: RegExp) => page.getByRole("button", { name });
  await expect(row(/^Discord/)).toContainText("no answer", { timeout: 20_000 });
  await expect(row(/^Reddit/)).toBeHidden();
  await row(/^6 more are well/).press("Enter");
  await expect(row(/^Reddit/)).toBeVisible();
  // what lies behind a row fits too
  await row(/^Meta/).click();
  await expect(page.getByRole("dialog", { name: "Meta" })).toContainText("WhatsApp");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("a provider that goes dark is seen from outside", async ({ page, net }) => {
  net.dark = 0.6;
  net.late.add("cloudflare-dns.com"); // who the visitor is comes last: the provider is asked about all the same
  await page.goto("/");
  const alarm = page.getByRole("complementary", { name: "Alerts" });
  await expect(alarm).toContainText("Critical: Your provider. 60% of its networks have gone silent", {
    timeout: 20_000,
  });
  await expect(page.getByRole("button", { name: /^Morocco/ })).toContainText("reachable");
});

test("trouble on the backbone is shouted from the top until someone has seen it", async ({ page, net }) => {
  net.says.set("www.akamaistatus.com", { indicator: "critical", description: "Major outage" });
  net.says.set("status.digitalocean.com", { indicator: "minor", description: "Slow in one region" });
  await page.goto("/");
  const alarm = page.getByRole("complementary", { name: "Alerts" });
  await expect(alarm).toContainText("Critical: Akamai. Major outage", { timeout: 20_000 });
  await expect(alarm).toHaveAttribute("data-alarm", "critical");
  // the tab only takes the alarm's name while nobody looks at it: a search engine would keep that name
  await expect(page).toHaveTitle(`${SITE.title} | ${SITE.by}`);
  const look = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await look(true);
  await expect(page).toHaveTitle("Critical: Akamai");
  await look(false);
  await expect(page).toHaveTitle(`${SITE.title} | ${SITE.by}`);
  expect((await alarm.boundingBox())!.y).toBe(0);

  await alarm.getByRole("button", { expanded: false }).click();
  await expect(alarm.getByRole("listitem")).toHaveText([
    /Critical.*Akamai/,
    /Warning.*DigitalOcean.*Slow in one region/,
  ]);
  await page.keyboard.press("Escape");
  await expect(alarm.getByRole("listitem")).toHaveCount(0);

  // seen: it steps back, and stays so on the next visit, while the window on the board stays lit
  await alarm.getByRole("button", { name: "got it" }).click();
  await expect(alarm).toHaveAttribute("data-alarm", "quiet");
  await page.reload();
  await expect(page.getByRole("button", { name: /Akamai.*Major outage/ })).toBeVisible({ timeout: 20_000 });
  await expect(alarm).toHaveAttribute("data-alarm", "quiet");
});

test("a browser with a hole that is being used is shouted about", async ({ page, net }) => {
  net.holes = [HOLE];
  await page.goto("/");
  const alarm = page.getByRole("complementary", { name: "Alerts" });
  await expect(alarm).toContainText(/Critical: Your browser\. Chrome \d+ has a hole that attackers are using/, {
    timeout: 20_000,
  });
  const safety = page.locator("section", { has: page.getByRole("heading", { name: "This browser" }) }).last();
  await expect(safety.getByRole("link", { name: "CVE-2026-0001" })).toHaveAttribute("href", /nvd\.nist\.gov/);
});

test("looks up a router, and asks a stranger about you only when told to", async ({ home, net }) => {
  await home.getByLabel(/can't see what router/).fill("Archer AX21");
  await home.getByRole("button", { name: "look it up" }).click();
  await expect(home.getByText("1 known hole for “Archer AX21”, 1 used in attacks.")).toBeVisible();
  await expect(home.getByText("Example Router Command Injection")).toBeVisible();

  expect(net.asked).not.toContain("internetdb.shodan.io");
  await home.getByRole("button", { name: "look from outside" }).click();
  await expect(home.getByText("Remote login in plain text (Telnet)")).toBeVisible();
  expect(net.asked).toContain("internetdb.shodan.io");
});

for (const nonsense of ["{}", "[]", "null", "<!doctype html><title>Log in</title>"])
  test(`the page stands when everybody answers ${nonsense.slice(0, 15)}`, async ({ page, net }) => {
    const broken: Error[] = [];
    page.on("pageerror", (e) => broken.push(e));
    net.nonsense = nonsense;
    await page.goto("/");
    await expect(page.getByRole("log")).toContainText("Cloudflare, by number", { timeout: 15_000 });
    await expect(headline(page)).not.toHaveText(/Following the line|No connection/, { timeout: 15_000 });
    await page.waitForTimeout(5000); // the slow questions come back too
    await expect(headline(page)).toBeVisible();
    expect(broken).toEqual([]);
    await expect(page.getByRole("complementary", { name: "Alerts" })).toHaveAttribute("data-alarm", "warning");
  });

test("a dead line turns the icon red, on the page and in a tab out of sight, and is nagged about", async ({
  home,
  net,
}) => {
  const icon = home.getByRole("banner").locator("img");
  const tab = home.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute("src", "/icon.svg");
  await home.waitForTimeout(3000); // some answers first: silence is only news after them
  net.gone = true;
  await expect(icon).toHaveAttribute("src", /^data:image\/svg.+ff4b3e/, { timeout: 20_000 });
  // it is drawn, although nothing can be fetched
  expect(await icon.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  await expect(home.getByRole("status").first()).toContainText("Nag, nag. Who's there?");
  await expect(home.getByRole("log")).toContainText("Nag, nag. Who's there?");
  await expect(tab).toHaveAttribute("href", "/icon.svg");
  await home.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(home).toHaveTitle("Nag, nag. Your line broke");
  await expect(tab).toHaveAttribute("href", /^data:image/);
  net.gone = false;
  await expect(icon).toHaveAttribute("src", "/icon.svg", { timeout: 20_000 });
  await expect(tab).toHaveAttribute("href", "/icon.svg");
  await expect(home).toHaveTitle(`${SITE.title} | ${SITE.by}`);
  await expect(home.getByRole("status").first()).toContainText(/Gone for|It was out for|dead, and that stays/);
});

test("the detective nags until he is told to stop, and remembers it", async ({ home }) => {
  const status = home.getByRole("status").first();
  const polite = home.getByRole("button", { name: "nag me" });
  const said = async () => (await status.locator("p").allInnerTexts()).join("\n");
  const rude = await said();
  await home.getByRole("button", { name: "stop nagging" }).click();
  await expect(polite).toBeVisible();
  expect((await said()).length).toBeLessThan(rude.length);
  await order(home, "nag");
  await expect(home.getByRole("log")).toContainText("You told me to stop nagging");
  await home.reload();
  await expect(polite).toBeVisible();
});

test("the console takes orders, and hides addresses when asked", async ({ home }) => {
  const log = home.getByRole("log");
  await order(home, "whoami");
  await expect(log).toContainText("203.0.113.7");
  await home.getByRole("button", { name: "hide addresses" }).click();
  await expect(log).not.toContainText("203.0.113.7");
  await order(home, "nonsense");
  await expect(log).toContainText("No such command: nonsense");
});

for (const [name, width] of [
  ["a small phone", 320],
  ["a tablet", 820],
] as const)
  test(`fits ${name}`, async ({ home }) => {
    await home.setViewportSize({ width, height: 800 });
    await expect(home.getByText("the internet", { exact: true })).toBeVisible();
    expect(await home.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
