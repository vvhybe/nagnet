import { describe, expect, it } from "vitest";
import type { Location } from "../detective/locate";
import { entry, glowOf, lineOf, pace } from "./glow";

const at = (kind: Location["kind"], stop: Location["at"] = null) => ({ kind, at: stop }) as Location;
const live = (down: number[], up: number[] = []) => ({
  down: down.map((mbps, i) => ({ t: i, mbps })),
  up: up.map((mbps, i) => ({ t: i, mbps })),
  delays: { idle: [], down: [], up: [] },
});
const quiet = { where: at("none"), outage: null, step: null, live: live([]) };
const wide = 1440;

describe("the light is the line", () => {
  it("has no colour of its own before anything is known", () => {
    expect(lineOf({ where: null, outage: null })).toBe("unknown");
    const { color } = glowOf({ ...quiet, where: null }, false, wide);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(16);
  });
  it("tells a line that works from one that works here and there, and one that is cut", () => {
    expect(lineOf({ where: at("none"), outage: null })).toBe("clear");
    expect(lineOf({ where: at("some-sites", "sites"), outage: null })).toBe("partly");
    expect(lineOf({ where: at("no-link", "link"), outage: null })).toBe("cut");
    // still cut while the first look after it is half awake
    const outage = { from: 1, to: null, kind: "no-link" as const, title: "" };
    expect(lineOf({ where: at("none"), outage })).toBe("cut");
  });
  it("is the same line on paper, in other inks", () => {
    for (const where of [null, at("none"), at("some-sites", "sites"), at("no-link", "link")])
      expect(glowOf({ ...quiet, where }, true, wide).color).not.toBe(glowOf({ ...quiet, where }, false, wide).color);
  });
  it("reaches down to the visitor only while the line does", () => {
    const cut = glowOf({ ...quiet, where: at("no-link", "link") }, false, wide);
    expect(cut.length).toBeLessThan(glowOf(quiet, false, wide).length);
    expect(cut.rush).toBe(0);
  });
});

describe("in a test, the dust is the data", () => {
  it("falls with the download, rises with the upload, and otherwise only floats", () => {
    expect(glowOf(quiet, false, wide).rush).toBe(0);
    expect(glowOf({ ...quiet, step: "idle", live: live([50]) }, false, wide).rush).toBe(0);
    expect(glowOf({ ...quiet, step: "down", live: live([10, 50]) }, false, wide).rush).toBe(pace(50));
    expect(glowOf({ ...quiet, step: "up", live: live([500], [50]) }, false, wide).rush).toBe(-pace(50));
  });
  it("goes faster on a faster line, and never too fast to follow", () => {
    const speeds = [0, 1, 10, 100, 1000, 10_000].map(pace);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    expect(pace(100)).toBeGreaterThan(pace(10) + 0.1);
    expect(pace(1e9)).toBe(1);
  });
});

describe("where it comes in", () => {
  it("is above the internet on a wide page, and clear of the header's link", () => {
    for (const width of [1050, 1100, 1360, 1440, 1920, 3840]) {
      const { from, narrow } = entry(width);
      expect(narrow).toBe(false);
      expect(from).toBeGreaterThan(0.5);
      expect(width - from * width).toBeGreaterThanOrEqual(230 - 1e-6);
    }
    // 1240 px of page, its line drawn from edge to edge of it: the last of six stops is five twelfths off the middle
    expect(entry(1920).from * 1920).toBeCloseTo(960 + 1182 * (5 / 12));
  });
  it("is straight above on a narrow one, where it keeps back behind the words", () => {
    for (const width of [320, 390, 820, 1040]) expect(entry(width)).toEqual({ from: 0.5, lean: 0, narrow: true });
    expect(glowOf(quiet, false, 390).intensity).toBeLessThan(glowOf(quiet, false, wide).intensity);
  });
});
