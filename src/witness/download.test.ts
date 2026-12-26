import { afterEach, describe, expect, it, vi } from "vitest";
import { budget, download } from "./download";

it("spends 100 MB at most, and 25 where the browser reports mobile data or data saving", () => {
  expect(budget()).toBe(100_000_000);
  expect(budget({ type: "wifi" })).toBe(100_000_000);
  expect(budget({ type: "cellular" })).toBe(25_000_000);
  expect(budget({ saveData: true })).toBe(25_000_000);
});

describe("the speed", () => {
  afterEach(() => void vi.unstubAllGlobals());
  /** One file that comes in pieces of `size` bytes, `every` ms apart. */
  async function speed(pieces: number, size: number, every: number) {
    let now = 0;
    const body = () =>
      new ReadableStream<Uint8Array>(
        {
          pull(to) {
            if (!pieces--) return to.close();
            now += every;
            to.enqueue(new Uint8Array(size));
          },
        },
        { highWaterMark: 0 }, // nothing ahead of time: the clock moves with the reader
      );
    vi.stubGlobal("fetch", async () => new Response(body()));
    const { signal } = new AbortController();
    const opts = { maxMs: 8000, maxBytes: 1e8, clock: () => now, signal, spent: () => {} };
    return (await download(["/a"], opts))?.mbps;
  }
  it("is read from what came at full speed", async () => {
    expect(await speed(40, 125_000, 100)).toBeCloseTo(10, 1);
  });
  it("is not told from a few pieces that came at once", async () => {
    expect(await speed(4, 16_000, 0.1)).toBeNull();
    expect(await speed(1, 40_000, 1)).toBeNull();
  });
});
