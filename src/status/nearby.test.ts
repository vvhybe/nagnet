import { describe, expect, it } from "vitest";
import { dropOf, readNearby } from "./nearby";

const NOW = Date.UTC(2026, 11, 28, 12);
const STEP = 900;
/** Two days of measurements that end half an hour ago, as they do. */
const series = (last: (number | null)[], usual = 4000, datasource = "bgp") => {
  const values = [...Array<number>(190 - last.length).fill(usual), ...last, null, null];
  return { datasource, step: STEP, from: NOW / 1000 - values.length * STEP, values };
};
const gone = (last: (number | null)[], usual?: number) => dropOf(series(last, usual), NOW)?.gone;

describe("how much of a provider can be reached", () => {
  it("measures against the days before", () => {
    expect(gone([])).toBe(0);
    expect(gone([1000, 1000, 1000])).toBe(0.75);
    // more than usual isn't less than nothing
    expect(gone([5000, 5000])).toBe(0);
  });
  it("one odd measurement isn't a breakdown", () => {
    expect(gone([0])).toBe(0);
    expect(gone([0, 4000])).toBe(0);
  });
  it("knows since when", () => {
    const { since } = dropOf(series([2000, 2000, 2000, 2000]), NOW)!;
    expect(NOW - since).toBe(6 * STEP * 1000);
  });
  it("what isn't measured is not called fine", () => {
    expect(gone([], 5)).toBeUndefined(); // too small
    const old = series([]);
    expect(dropOf({ ...old, from: old.from - 86_400 }, NOW)).toBeNull();
    expect(dropOf({ ...old, values: old.values.map(() => null) }, NOW)).toBeNull();
    expect(() => readNearby({ data: [] }, "of its networks", "https://x", NOW)).toThrow();
  });
});

describe("in words", () => {
  const read = (...all: ReturnType<typeof series>[]) =>
    readNearby({ data: [all] }, "of its networks", "https://x", NOW);
  it("fine", () => {
    expect(read(series([]))).toMatchObject({ health: "ok", says: "All of its networks can be reached", incidents: [] });
    expect(read(series([3900, 3900])).says).toBe("97% of its networks can be reached");
  });
  it("as loud as it is large, and the worse of the two ways to measure counts", () => {
    const level = (left: number) => read(series([]), series([left, left], 4000, "ping-slash24")).incidents[0]?.level;
    expect([3900, 3600, 3000, 1000].map(level)).toEqual([undefined, "warning", "alert", "critical"]);
    expect(read(series([1000, 1000]))).toMatchObject({
      health: "outage",
      says: "75% of its networks have gone silent",
    });
  });
  it("leaves out what is known to cry wolf", () => {
    expect(read(series([]), series([0, 0], 4000, "merit-nt")).health).toBe("ok");
  });
});
