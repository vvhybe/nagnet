import type { Page } from "@playwright/test";
import { expect, test } from "./fixture";

async function fetchAll(page: Page, site: string, files: string, maxBytes: number, abortAt?: number) {
  await page.goto(`${site}beat.txt`);
  return page.evaluate(
    async ({ files, maxBytes, abortAt }) => {
      const at = "/src/witness/download.ts";
      const { download } = (await import(at)) as typeof import("../../src/witness/download");
      const stop = new AbortController();
      let abortedAt = Infinity;
      if (abortAt) setTimeout(() => ((abortedAt = performance.now()), stop.abort()), abortAt);
      let spent = 0;
      const from = performance.now();
      const urls = [1, 2, 3, 4].map((n) => `${files}/load-${n}.bin`);
      const load = await download(urls, {
        maxMs: 8000,
        maxBytes,
        clock: () => performance.now(),
        signal: stop.signal,
        spent: (bytes) => (spent += bytes),
      });
      return { load, spent, ms: performance.now() - from, afterAbort: performance.now() - abortedAt };
    },
    { files, maxBytes, abortAt },
  );
}

test("a narrow line: stops at 8 s and reads its width", async ({ page, site, lab }) => {
  await lab.fault({ kind: "slow", mbit: 20 });
  const { load, spent, ms } = await fetchAll(page, site, lab.files, 100_000_000);
  expect(ms).toBeGreaterThan(7900);
  expect(ms).toBeLessThan(8500);
  expect(load!.mbps).toBeGreaterThan(17);
  expect(load!.mbps).toBeLessThan(21);
  expect(load!.bytes).toBe(spent);
});

test("a wide line: stops at the budget", async ({ page, site, lab }) => {
  const { load, ms } = await fetchAll(page, site, lab.files, 50_000_000);
  expect(ms).toBeLessThan(8000);
  expect(load!.bytes).toBeGreaterThanOrEqual(50_000_000);
  expect(load!.bytes).toBeLessThan(51_000_000);
});

test("told to stop, it stops", async ({ page, site, lab }) => {
  await lab.fault({ kind: "slow", mbit: 20 });
  const { load, afterAbort } = await fetchAll(page, site, lab.files, 100_000_000, 1000);
  expect(afterAbort).toBeLessThan(200);
  expect(load!.bytes).toBeGreaterThan(0);
});

test("nothing there: null, and no error", async ({ page, site }) => {
  expect((await fetchAll(page, site, "http://127.0.0.1:9", 1000)).load).toBeNull();
});
