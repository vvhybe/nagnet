import { describe, expect, it } from "vitest";
import { headline, jitter, knownUntil, median, nextSize, quantile, rate, seriesOf, type Part } from "./math";

/** 100 Mbps is 12,500 bytes a millisecond. */
const steady = (mbps: number, from: number, to: number, step = 50): Part[] =>
  Array.from({ length: (to - from) / step }, (_, i) => ({
    from: from + i * step,
    to: from + (i + 1) * step,
    bytes: mbps * 125 * step,
  }));

it("quantiles lie between the values around them", () => {
  expect(quantile([], 0.5)).toBeNull();
  expect(median([3, 1, 2])).toBe(2);
  expect(median([1, 2, 3, 4])).toBe(2.5);
  expect(quantile([0, 10], 0.9)).toBe(9);
});
it("jitter is the average step, and one answer has none", () => {
  expect(jitter([20])).toBeNull();
  expect(jitter([20, 30, 20])).toBe(10);
});

describe("rate", () => {
  it("reads a steady line as it is", () => {
    expect(rate(steady(100, 0, 2000), 500, 1500)).toBeCloseTo(100, 6);
  });
  it("counts only the share of a part that lies inside", () => {
    expect(rate([{ from: 0, to: 1000, bytes: 1_000_000 }], 500, 1500)).toBeCloseTo(4, 6);
  });
  it("adds up connections side by side", () => {
    expect(rate([...steady(40, 0, 1000), ...steady(60, 0, 1000)], 0, 1000)).toBeCloseTo(100, 6);
  });
  it("counts what came all at once", () => {
    expect(rate([{ from: 500, to: 500, bytes: 125_000 }], 0, 1000)).toBeCloseTo(1, 6);
  });
  it("is nothing over no time", () => {
    expect(rate(steady(100, 0, 1000), 500, 500)).toBe(0);
  });
});

describe("the one number", () => {
  it("is the speed of a steady line", () => {
    expect(headline(seriesOf(steady(100, 0, 8000), 0, 8000))).toBeCloseTo(100, 6);
  });
  it("isn't dragged down by the slow start", () => {
    const parts = [...steady(5, 0, 1500), ...steady(200, 1500, 8000)];
    expect(headline(seriesOf(parts, 0, 8000))).toBeCloseTo(200, 0);
  });
  it("isn't lifted by a burst of a tenth of a second", () => {
    const parts = [...steady(100, 0, 8000), { from: 4000, to: 4100, bytes: 1_250_000 }];
    expect(headline(seriesOf(parts, 0, 8000))).toBeLessThan(112);
  });
  it("is zero when nothing came", () => {
    expect(headline(seriesOf([], 0, 8000))).toBe(0);
  });
});

it("the next request grows with the line, four times at most, and stays within its limits", () => {
  const took = (ms: number, bytes: number): Part => ({ from: 0, to: ms, bytes });
  expect(nextSize(took(1000, 1e6), 1500, 1e5, 5e7)).toBe(1_500_000);
  expect(nextSize(took(10, 1e6), 1500, 1e5, 5e7)).toBe(4_000_000);
  expect(nextSize(took(10_000, 1e5), 500, 65_536, 5e7)).toBe(65_536);
  expect(nextSize(took(100, 4e7), 1500, 1e5, 5e7)).toBe(5e7);
});

describe("how far the sending is known", () => {
  const parts = steady(80, 0, 7600, 400);
  it("ends where the first parcel still on its way set off", () => {
    expect(knownUntil(parts, [7700, 7650], 0, 8000)).toBe(7650);
  });
  it("is the whole test when nothing is on its way", () => {
    expect(knownUntil(parts, [], 0, 8000)).toBe(8000);
  });
  it("one parcel that hangs doesn't take the test with it", () => {
    expect(knownUntil(parts, [300, 7650], 0, 8000)).toBe(7600);
  });
  it("is nothing when nothing arrived", () => {
    expect(knownUntil([], [0, 0], 0, 8000)).toBe(0);
  });
});
