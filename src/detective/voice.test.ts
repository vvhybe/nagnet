import { expect, it } from "vitest";
import { voice } from "./voice";

const at = (ms: number, jitter = 0, loss = 0) => voice({ ms, jitter, loss });

it("a near line is as good as a call gets, and nothing is better than that", () => {
  expect(at(20, 1)).toBeGreaterThan(4.35);
  expect(at(0)).toBeLessThanOrEqual(4.5);
});
it("delay hurts little until people start to talk over each other", () => {
  expect(at(150)).toBeGreaterThan(4.3);
  expect(at(600)).toBeLessThan(3.6);
});
it("lost packets hurt at once, and jitter as much as the wait that hides it", () => {
  expect(at(40, 0, 0.01)).toBeLessThan(at(40) - 0.05);
  expect(at(40, 0, 0.1)).toBeLessThan(3.8);
  expect(at(40, 50)).toBeCloseTo(at(240), 5);
});
it("a hopeless line is a 1, never less", () => {
  expect(at(5000, 500, 0.6)).toBe(1);
});
