import type { Page } from "@playwright/test";
import type { Fault, Lab } from "../../lab/lab";
import type { RelayPass, Shot } from "../../src/witness/evidence";
import type { PacketWitness } from "../../src/witness/packets";
import { expect, test } from "./fixture";
import { lags, longestSilence, mean, median, share, silences } from "./read";

type Held = { witness: PacketWitness | null };

/** Calls the relay in a page of its own. What it answers stays in the page. */
async function call(page: Page, site: string, pass: RelayPass) {
  await page.goto(`${site}beat.txt`); // the app's origin, with no app on it
  return page.evaluate(async (pass) => {
    const at = "/src/witness/packets.ts";
    const { callPackets } = (await import(at)) as typeof import("../../src/witness/packets");
    const from = performance.now();
    const witness = await callPackets(pass, () => performance.now());
    (window as unknown as Held).witness = witness;
    return { reached: witness !== null, ms: performance.now() - from };
  }, pass);
}

/** `n` pages at once send for 50 s. They connect on a clean line; the fault comes just before they start. */
async function runs(
  { page, site, lab }: { page: Page; site: string; lab: Lab },
  n: number,
  fault: Fault,
  cut?: { at: number; ms: number },
): Promise<Shot[][]> {
  const pages = [page, ...(await Promise.all(Array.from({ length: n - 1 }, () => page.context().newPage())))];
  for (const { reached } of await Promise.all(pages.map((p) => call(p, site, lab.relay)))) expect(reached).toBe(true);
  await lab.fault(fault);
  await Promise.all(pages.map((p) => p.evaluate(() => (window as unknown as Held).witness!.start())));
  if (cut) setTimeout(() => void lab.cut(cut.ms), cut.at);
  await page.waitForTimeout(50_000);
  await Promise.all(pages.map((p) => p.evaluate(() => (window as unknown as Held).witness!.stop())));
  await page.waitForTimeout(3000);
  return Promise.all(pages.map((p) => p.evaluate(() => (window as unknown as Held).witness!.shots())));
}

/** What was read, for the record the owner is shown. */
const say = (value: string) => console.log(`[${test.info().project.name}] ${test.info().title}: ${value}`);

test("a clean line reads clean", async ({ page, site, lab }) => {
  const [shots] = await runs({ page, site, lab }, 1, { kind: "clean" });
  say(`${shots.length} packets, ${share(shots) * 100}% missing, longest lag ${Math.max(...lags(shots)).toFixed(1)} ms`);
  expect(shots.length).toBeGreaterThan(950);
  expect(share(shots)).toBe(0);
  expect(Math.max(...lags(shots))).toBeLessThan(100);
});

test("3% loss reads 2.5 to 3.5%, and as loss only", async ({ page, site, lab }) => {
  const ten = await runs({ page, site, lab }, 10, { kind: "loss", percent: 3 });
  const silent = Math.max(...ten.map(longestSilence));
  say(
    `${(mean(ten.map(share)) * 100).toFixed(2)}% on average (${ten.map((s) => (share(s) * 100).toFixed(1)).join(", ")}); longest silence ${silent.toFixed(0)} ms`,
  );
  expect(mean(ten.map(share))).toBeGreaterThan(0.025);
  expect(mean(ten.map(share))).toBeLessThan(0.035);
  // a lost packet must not hold up the next ones
  expect(silent).toBeLessThan(500);
});

test("100 ms of delay reads 100 ms", async ({ page, site, lab }) => {
  const [shots] = await runs({ page, site, lab }, 1, { kind: "delay", ms: 100 });
  say(`${median(lags(shots)).toFixed(1)} ms`);
  expect(median(lags(shots))).toBeGreaterThan(95);
  expect(median(lags(shots))).toBeLessThan(115);
});

test("a cut of 2 s reads as one silence of about 2 s", async ({ page, site, lab }) => {
  const [shots] = await runs({ page, site, lab }, 1, { kind: "clean" }, { at: 20_000, ms: 2000 });
  say(`${silences(shots, 1000).length} silence, ${longestSilence(shots).toFixed(0)} ms`);
  expect(silences(shots, 1000)).toHaveLength(1);
  expect(longestSilence(shots)).toBeGreaterThan(1900);
  expect(longestSilence(shots)).toBeLessThan(2600);
});

test("no relay: null within the time allowed, and no error", async ({ page, site, lab }) => {
  const { reached, ms } = await call(page, site, { ...lab.relay, urls: ["turn:127.0.0.1:9?transport=udp"] });
  expect(reached).toBe(false);
  expect(ms).toBeLessThan(5500);
});
