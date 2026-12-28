import { expect, it } from "vitest";
import { stallsIn } from "./stalls";

const tick = (sent: number, late = 0) => ({ sent, got: sent + late });

it("a tick over 30 ms late means the page was busy, from the tick to its arrival", () => {
  expect(stallsIn([tick(0), tick(50), tick(100, 120), tick(150, 70), tick(200, 20), tick(250)])).toEqual([
    { from: 100, to: 220 },
  ]);
});
it("the two clocks may differ: lateness is counted from the least seen", () => {
  expect(stallsIn([tick(0, 500), tick(50, 501), tick(100, 505)])).toEqual([]);
  // 40 ms ahead, the page's clock expects the third tick at 60; it comes at 100
  expect(stallsIn([tick(0, -40), tick(50, -40), tick(100, 0)])).toEqual([{ from: 60, to: 100 }]);
});
it("ticks that weren't even sent mean the whole browser slept", () => {
  expect(stallsIn([tick(0), tick(50), tick(1550), tick(1600)])).toEqual([{ from: 50, to: 1550 }]);
});
it("a page left alone for hours has hundreds of thousands of ticks", () => {
  expect(stallsIn(Array.from({ length: 300_000 }, (_, i) => tick(i * 50)))).toEqual([]);
});
