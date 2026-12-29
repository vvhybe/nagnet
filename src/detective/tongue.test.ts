import { describe, expect, it } from "vitest";
import { EMPTY, type Case, type Side } from "./case";
import type { Break, Location } from "./locate";
import { quality } from "./quality";
import { jab, sneer } from "./tongue";

const side = (mbps: number, delay: number): Side => ({ mbps, series: [], bytes: 1, ms: 8000, delays: [delay, delay] });
const where = (kind: Break) => ({ kind, at: kind === "none" ? null : "router" }) as Location;
const ran = (down: number, up: number, idle = 20, busy = 25): Case => ({
  ...EMPTY,
  speed: { idle: [idle, idle, idle], down: side(down, busy), up: side(up, busy), resent: 0 },
});
/** Everything he could say about this. */
const all = (c: Case, kind: Break = "none") =>
  Array.from({ length: 30 }, (_, seed) => sneer(c, where(kind), quality(c), seed)!).join("\n");

describe("the tongue", () => {
  it("holds until there is something to talk about", () => {
    expect(sneer(EMPTY, null, null, 1)).toBeNull();
  });
  it("doesn't change its mind while you read", () => {
    const c = ran(3, 1);
    expect(sneer(c, where("none"), quality(c), 7)).toBe(sneer(c, where("none"), quality(c), 7));
  });
  it("has something for every kind of break", () => {
    for (const kind of [
      "no-link",
      "no-address",
      "past-router",
      "router-silent",
      "router-or-past",
      "mobile",
      "provider-dark",
      "turned-away",
      "clock",
      "blocked",
      "few",
      "names",
      "some-sites",
    ])
      expect(all(EMPTY, kind as Break).length).toBeGreaterThan(20);
  });
  it("goes for the worst sin, with its number", () => {
    expect(all(ran(3.2, 1))).toContain("3.2 Mbps. Your network is shit");
    expect(all(ran(190, 170, 20, 420))).toContain("400 ms");
    expect(all(ran(100, 1.5))).toContain("100 down, 1.5 up");
    expect(all(ran(12, 10))).toContain("12 Mbps");
  });
  it("never calls a fine line bad, and never swears at one", () => {
    expect(all(ran(300, 200))).not.toMatch(/shit|despise|dead/);
    expect(all(ran(300, 200))).toContain("lost your last excuse");
  });
  it("doesn't mock what wasn't measured", () => {
    const c: Case = { ...EMPTY, speed: { idle: [20, 20, 20], down: null, up: null, resent: null } };
    expect(all(c)).not.toMatch(/null|NaN|undefined/);
  });
  it("has a word for every use", () => {
    expect(jab("Gaming", 5)).toContain("chair");
  });
});
