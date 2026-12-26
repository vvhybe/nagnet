import { expect, it } from "vitest";
import { budget } from "./download";

it("spends 100 MB at most, and 25 where the browser reports mobile data or data saving", () => {
  expect(budget()).toBe(100_000_000);
  expect(budget({ type: "wifi" })).toBe(100_000_000);
  expect(budget({ type: "cellular" })).toBe(25_000_000);
  expect(budget({ saveData: true })).toBe(25_000_000);
});
