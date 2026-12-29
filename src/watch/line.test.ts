import { describe, expect, it } from "vitest";
import type { Location } from "../detective/locate";
import type { Shot } from "../witness/evidence";
import { answering, follow, lasted, silentSince } from "./line";

const answered = (sent: number): Shot => ({ sent, back: sent + 30 });
const lost = (sent: number): Shot => ({ sent, back: null });
const every = (from: number, to: number, shot: (at: number) => Shot) =>
  Array.from({ length: (to - from) / 1000 }, (_, i) => shot(from + i * 1000));

describe("a silence", () => {
  it("is none while answers come", () => {
    expect(silentSince(every(0, 10_000, answered), 10_000)).toBeNull();
    expect(silentSince([], 10_000)).toBeNull();
  });
  it("begins with the first of three questions that stay unanswered", () => {
    const shots = [...every(0, 5000, answered), ...every(5000, 8000, lost)];
    expect(silentSince(shots.slice(0, 7), 7100)).toBeNull();
    expect(silentSince(shots, 8100)).toBe(5000);
  });
  it("isn't told from questions that only just left", () => {
    expect(silentSince([answered(0), lost(9200), lost(9500), lost(9900)], 10_000)).toBeNull();
  });
  it("ends with one answer", () => {
    expect(silentSince([...every(0, 5000, lost), answered(5000)], 5100)).toBeNull();
  });
  it("isn't a sleeping device: no questions, no silence", () => {
    const shots = [...every(0, 5000, answered), ...every(5000, 8000, lost)];
    expect(silentSince(shots, 60_000)).toBeNull();
    expect(silentSince([...shots, lost(60_000)], 61_500)).toBeNull();
    expect(silentSince([...shots, ...every(60_000, 63_000, lost)], 63_100)).toBe(60_000);
  });
});

describe("an answer", () => {
  it("counts from the last question that had its time, not from one that only just left", () => {
    expect(answering([lost(0), answered(1000), lost(2000)], 2010)).toBe(true);
    expect(answering([answered(0), lost(1000)], 1900)).toBe(true);
    expect(answering([answered(0), lost(1000)], 2100)).toBe(false);
    expect(answering([], 0)).toBe(false);
  });
});

describe("a case", () => {
  const look = (kind: Location["kind"], confidence: Location["confidence"] = "likely") =>
    ({ kind, confidence, title: kind }) as Location;
  it("opens when the line is cut, from when it went silent", () => {
    expect(follow(null, look("past-router"), 9000, 5000).open).toMatchObject({ from: 5000, kind: "past-router" });
    expect(follow(null, look("no-link"), 9000, null).open).toMatchObject({ from: 9000 });
  });
  it("doesn't open for one place that is down", () => {
    expect(follow(null, look("some-sites"), 9000, 5000)).toEqual({ open: null, closed: null });
  });
  it("keeps the best explanation found on the way", () => {
    const { open } = follow(null, look("router-or-past", "hunch"), 9000, 5000);
    const better = follow(open, look("past-router"), 14_000, 5000).open;
    expect(better).toMatchObject({ from: 5000, kind: "past-router" });
    expect(follow(better, look("router-or-past", "hunch"), 19_000, 5000).open).toMatchObject({ kind: "past-router" });
  });
  it("closes when the line is back", () => {
    const { open } = follow(null, look("past-router"), 9000, 5000);
    expect(follow(open, look("none", "certain"), 65_000, null)).toEqual({
      open: null,
      closed: { from: 5000, to: 65_000, kind: "past-router", title: "past-router" },
    });
  });
});

it("says how long in words", () => {
  expect([400, 42_000, 95_000, 120_000, 3_900_000, 7_200_000].map(lasted)).toEqual([
    "1 s",
    "42 s",
    "1 min 35 s",
    "2 min",
    "1 h 5 min",
    "2 h",
  ]);
});
