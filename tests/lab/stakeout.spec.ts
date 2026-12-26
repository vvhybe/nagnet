import type { Page } from "@playwright/test";
import { expect, test } from "./fixture";

/* The whole minute, on the real page, against a line whose faults are known. */

const verdict = (page: Page) => page.getByRole("heading", { level: 2 });
const charges = (page: Page) => page.getByRole("list", { name: "Charges" }).getByRole("listitem");
const freezeNotes = (page: Page) => page.getByRole("list", { name: "Notes" }).getByText(/Freeze/);

async function press(page: Page, site: string, name = "Watch my wifi") {
  await page.goto(site);
  await page.getByRole("button", { name }).click();
  // the clock starts once the relay has answered
  await expect(page.getByText(/^\d+ of 60 seconds$/)).toBeVisible({ timeout: 10_000 });
}
/** Makes the page believe it is out of view, or back in it. */
const show = (page: Page, state: DocumentVisibilityState) =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
async function done(page: Page, withinMs = 70_000) {
  await expect(verdict(page)).toHaveText(/GUILTY|SUSPICIOUS|MISTRIAL/, { timeout: withinMs });
  const told = (await page.getByRole("main").innerText()).replace(/\s*\n\s*/g, " | ");
  console.log(`[${test.info().project.name}] ${test.info().title}: ${told}`);
  return told;
}

test("a clean line is not guilty", async ({ page, site }) => {
  await press(page, site);
  await done(page);
  await expect(verdict(page)).toHaveText("NOT GUILTY");
  await expect(charges(page)).toHaveCount(0);
  await expect(freezeNotes(page)).toHaveCount(0);
});

test("8% loss: guilty of losing packets", async ({ page, site, lab }) => {
  await lab.fault({ kind: "loss", percent: 8 });
  await press(page, site);
  const told = await done(page);
  await expect(verdict(page)).toHaveText("GUILTY");
  const missing = Number(told.match(/([\d.]+)% of packets missing/)?.[1]);
  expect(missing).toBeGreaterThan(6);
  expect(missing).toBeLessThan(10);
});

test("two cuts of 1.5 s: suspicious, two freezes, two notes", async ({ page, site, lab }) => {
  await press(page, site);
  await page.waitForTimeout(10_000);
  await lab.cut(1500);
  await page.waitForTimeout(33_500);
  await lab.cut(1500);
  const told = await done(page);
  await expect(verdict(page)).toHaveText("SUSPICIOUS");
  expect(told).toContain("Froze 2 times");
  await expect(freezeNotes(page)).toHaveCount(2);
});

test("a narrow line with a long queue: guilty of panic", async ({ page, site, lab }) => {
  await lab.fault({ kind: "slow", mbit: 10 });
  await press(page, site);
  const told = await done(page);
  await expect(verdict(page)).toHaveText("GUILTY");
  await expect(charges(page)).toHaveCount(1);
  expect(told).toMatch(/during a download/);
  const mbps = Number(told.match(/about ([\d.]+) Mbps/)?.[1]);
  expect(mbps).toBeGreaterThanOrEqual(8);
  expect(mbps).toBeLessThanOrEqual(11);
});

test("a line that dies halfway still gets its verdict", async ({ page, site, lab }) => {
  await press(page, site);
  await page.waitForTimeout(30_000);
  lab.cut(70_000).catch(() => {}); // the container goes before the cut is over
  await done(page, 36_000);
  await expect(verdict(page)).toHaveText("GUILTY ON ALL COUNTS");
});

test("a page hidden during the download: it starts over, within the budget", async ({ page, site, lab }) => {
  await lab.fault({ kind: "slow", mbit: 100 });
  const before = await lab.sent();
  await press(page, site);
  await page.waitForTimeout(27_000);
  await show(page, "hidden");
  await page.waitForTimeout(5000);
  await show(page, "visible");
  const told = await done(page);
  expect(told).not.toContain("Froze");
  expect(told).not.toContain("missing");
  const sent = (await lab.sent()) - before;
  console.log(`[${test.info().project.name}] sent ${(sent / 1e6).toFixed(0)} MB`);
  expect(sent).toBeGreaterThan(50_000_000);
  expect(sent).toBeLessThan(120_000_000);
});

test("a phone whose wifi wakes up 2.5 s after its screen: nothing against the line", async ({ page, site, lab }) => {
  await press(page, site, "Skip the heavy download");
  await page.waitForTimeout(12_000);
  await show(page, "hidden");
  await page.waitForTimeout(500);
  const asleep = lab.cut(3500);
  await page.waitForTimeout(1000);
  await show(page, "visible");
  await asleep;
  const told = await done(page);
  await expect(verdict(page)).toHaveText("NOT GUILTY");
  expect(told).not.toMatch(/Freeze|Froze|missing/);
});

test("the heavy download can be skipped", async ({ page, site }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await press(page, site, "Skip the heavy download");
  const told = await done(page);
  await expect(verdict(page)).toHaveText("NOT GUILTY");
  expect(asked.filter((url) => url.includes("/load-"))).toEqual([]);
  expect(told).not.toContain("Mbps");
});
