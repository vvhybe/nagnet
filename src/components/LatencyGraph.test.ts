import { describe, expect, it } from "vitest";
import { generatePath, formatPing } from "./LatencyGraph";

describe("LatencyGraph helpers", () => {
  it("formats ping correctly", () => {
    expect(formatPing(15.4)).toBe("16 ms");
    expect(formatPing(null)).toBe("—");
  });

  it("generates valid SVG path data", () => {
    const points = [{ x: 0, y: 50 }, { x: 100, y: 30 }];
    const path = generatePath(points, 200, 100);
    expect(path).toContain("M");
  });
});