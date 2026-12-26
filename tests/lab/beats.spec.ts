import type { Page } from "@playwright/test";
import type { BeatWitness } from "../../src/witness/beats";
import type { Span } from "../../src/witness/evidence";
import { expect, test } from "./fixture";
import { lags, longestSilence, median, silences } from "./read";

type Held = { beats: BeatWitness };

async function watch(page: Page, site: string, url: string, ms: number, meanwhile?: () => Promise<unknown>) {
  if (!page.url().startsWith(site)) await page.goto(`${site}beat.txt`);
  await page.evaluate(async (url) => {
    const at = "/src/witness/beats.ts";
    const { sendBeats } = (await import(at)) as typeof import("../../src/witness/beats");
    const beats = sendBeats(url, { time: () => performance.now(), at: (t) => t - performance.timeOrigin });
    (window as unknown as Held).beats = beats;
    beats.start();
  }, url);
  await Promise.all([page.waitForTimeout(ms), meanwhile?.()]);
  return page.evaluate(() => {
    const { beats } = window as unknown as Held;
    beats.stop();
    return beats.shots();
  });
}

test("a clean line: four a second, all back", async ({ page, site, lab }) => {
  const shots = await watch(page, site, lab.beat, 10_000);
  expect(shots.length).toBeGreaterThanOrEqual(34);
  expect(shots.length).toBeLessThanOrEqual(41);
  expect(shots.slice(0, -1).every((s) => s.back !== null)).toBe(true);
  expect(median(lags(shots))).toBeLessThan(20);
});

test("100 ms of delay reads about 100 ms", async ({ page, site, lab }) => {
  await lab.fault({ kind: "delay", ms: 100 });
  const read = median(lags(await watch(page, site, lab.beat, 8000)));
  expect(read).toBeGreaterThan(95);
  expect(read).toBeLessThan(130);
});

test("a cut of 2 s reads as one silence", async ({ page, site, lab }) => {
  const cut = async () => (await page.waitForTimeout(4000), lab.cut(2000));
  const shots = await watch(page, site, lab.beat, 14_000, cut);
  console.log(`[${test.info().project.name}] light watch, a cut of 2 s: ${longestSilence(shots).toFixed(0)} ms`);
  expect(silences(shots, 1000)).toHaveLength(1);
  expect(longestSilence(shots)).toBeGreaterThan(1900);
  // the web's own recovery adds to the cut
  expect(longestSilence(shots)).toBeLessThan(4500);
});

test("a busy page is never taken for a silent line", async ({ page, site, lab }) => {
  await page.goto(`${site}beat.txt`);
  const stalled = page.waitForTimeout(500).then(() =>
    page.evaluate(async () => {
      const at = "/src/witness/stalls.ts";
      const { watchStalls } = (await import(at)) as typeof import("../../src/witness/stalls");
      const stalls = watchStalls({ time: () => performance.now(), at: (t) => t - performance.timeOrigin });
      await new Promise((r) => setTimeout(r, 3000));
      const until = performance.now() + 1000;
      while (performance.now() < until);
      await new Promise((r) => setTimeout(r, 1000));
      return stalls.spans();
    }),
  );
  const shots = await watch(page, site, lab.beat, 7000);
  const busy = await stalled;
  const inside = ({ from, to }: Span) =>
    busy.reduce((ms, b) => ms + Math.max(0, Math.min(to, b.to) - Math.max(from, b.from)), 0);
  const unexplained = silences(shots, 0).map((s) => s.to - s.from - inside(s));
  expect(busy.some((b) => b.to - b.from > 900)).toBe(true);
  expect(Math.max(...unexplained)).toBeLessThan(500);
});

test("an answer that isn't ours is no answer: a hotel's login page", async ({ page, site, lab }) => {
  const shots = await watch(page, site, `${lab.files}/sent`, 3000);
  expect(shots.length).toBeGreaterThan(4);
  expect(shots.every((s) => s.back === null)).toBe(true);
});
