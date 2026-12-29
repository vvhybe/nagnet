import { describe, expect, it } from "vitest";
import { EMPTY, type Case, type Side } from "./case";
import type { Break, Location } from "./locate";
import { quality } from "./quality";
import { jab, nagOf, sneer, type Memory } from "./tongue";

const side = (mbps: number, delay: number): Side => ({ mbps, series: [], bytes: 1, ms: 8000, delays: [delay, delay] });
const where = (kind: Break) => ({ kind, at: kind === "none" ? null : "router" }) as Location;
const ran = (down: number, up: number, idle = 20, busy = 25): Case => ({
  ...EMPTY,
  speed: { idle: [idle, idle, idle], down: side(down, busy), up: side(up, busy), resent: 0 },
});
/** Everything he could say about this. */
const all = (c: Case, kind: Break = "none", memory?: Memory) =>
  Array.from({ length: 30 }, (_, seed) => sneer(c, where(kind), quality(c), seed, memory)!).join("\n");
const MIN = 60_000;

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
  it("knocks first, then says what he thinks, and then nags", () => {
    const at = (down: number) => all(EMPTY, "past-router", { down });
    expect(at(0)).toMatch(/^(Nag, nag\. Who's there\? Just your router\. Your provider couldn't make it\.\n?)+$/);
    expect(at(MIN)).toContain("Your provider is down.");
    expect(at(6 * MIN)).toContain("Over five minutes");
    expect(at(70 * MIN)).toContain("Over an hour");
    expect(at(24 * 60 * MIN)).toContain("Over three hours");
  });
  it("never says that more time has gone by than has", () => {
    const said = { "five minutes": 5, "fifteen minutes": 15, "a quarter of an hour": 15 };
    const more = { "half an hour": 30, "an hour": 60, "three hours": 180 };
    for (let min = 0; min < 300; min++)
      for (const [words, least] of Object.entries({ ...said, ...more }))
        if (all(EMPTY, "names", { down: min * MIN }).includes(`Over ${words}`))
          expect(min, words).toBeGreaterThanOrEqual(least);
  });
  it("has something new to say at each step, and only then", () => {
    expect([0, 59_999, MIN, 5 * MIN, 15 * MIN, 30 * MIN, 60 * MIN, 180 * MIN, 999 * MIN].map(nagOf)).toEqual([
      0, 0, 1, 2, 3, 4, 5, 6, 6,
    ]);
  });
  it("doesn't forget a line that comes back, or one that keeps dying", () => {
    expect(all(EMPTY, "none", { gone: "3 min 20 s" }).match(/3 min 20 s/g)).toHaveLength(30);
    expect(all(EMPTY, "none", { died: 4 })).toContain("4 times in seven days");
    expect(all(EMPTY, "none", { died: 2 })).not.toContain("seven days");
  });
  it("wonders what a page without a test is open for, and holds that once there was one", () => {
    expect(all(EMPTY, "none", { waited: 11 * MIN })).toContain("haven't run the test");
    expect(all(EMPTY, "none", { waited: 61 * MIN })).toContain("aquarium");
    expect(all(ran(300, 200), "none", { waited: 61 * MIN })).not.toContain("Nag");
  });
  it("has a word for every use", () => {
    expect(jab("Gaming", 5)).toContain("chair");
  });
});
