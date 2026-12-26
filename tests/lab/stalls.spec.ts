import { expect, test } from "./fixture";

test("a page busy for 150 ms is told, a quiet one isn't", async ({ page, site }) => {
  await page.goto(`${site}beat.txt`);
  const { quiet, busy } = await page.evaluate(async () => {
    const at = "/src/witness/stalls.ts";
    const { watchStalls } = (await import(at)) as typeof import("../../src/witness/stalls");
    const stalls = watchStalls({ time: () => performance.now(), at: (t) => t - performance.timeOrigin });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await wait(1000); // the worker loads
    const before = stalls.spans().length;
    await wait(5000);
    const quiet = stalls.spans().length - before;
    const until = performance.now() + 150;
    while (performance.now() < until);
    await wait(300);
    return { quiet, busy: stalls.spans().slice(before + quiet) };
  });
  expect(quiet).toBe(0);
  expect(busy).toHaveLength(1);
  expect(busy[0].to - busy[0].from).toBeGreaterThan(95);
  expect(busy[0].to - busy[0].from).toBeLessThan(200);
});
