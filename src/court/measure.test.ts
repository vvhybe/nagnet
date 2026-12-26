import { describe, expect, it } from "vitest";
import { cut, hold, line, lose, loaded, slow } from "./fixtures";
import { measure } from "./measure";

const long = (s: { from: number; to: number }) => s.to - s.from;

describe("a quiet line", () => {
  it("has nothing against it", () => {
    expect(measure(line())).toEqual({
      witnesses: "both",
      lag: 20,
      freezes: [],
      missing: 0,
      ambushes: 0,
      jitter: 0,
      panic: null,
      mbps: null,
    });
  });
  it("with the light watch alone: packets and jitter are not judged", () => {
    expect(measure(line({ packets: false }))).toMatchObject({
      witnesses: "beats",
      lag: 40,
      freezes: [],
      missing: null,
      ambushes: 0,
      jitter: null,
    });
  });
});

describe("missing packets", () => {
  it("4 in 100, scattered", () => {
    const m = measure(lose(line(), (i) => i % 25 === 7));
    expect(m.missing).toBeCloseTo(0.04, 3);
    expect(m).toMatchObject({ witnesses: "both", freezes: [], ambushes: 0 });
  });
  it("lost during the download, they are not counted", () => {
    expect(measure(lose(loaded(line()), (i) => i >= 500 && i < 700 && i % 2 === 0)).missing).toBe(0);
  });
});

describe("freezes", () => {
  it("both witnesses silent for 2 s: one freeze, and its packets are not also missing", () => {
    const m = measure(cut(line(), { from: 12_000, to: 14_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(long(m.freezes[0])).toBeGreaterThan(1950);
    expect(long(m.freezes[0])).toBeLessThan(2100);
    expect(m).toMatchObject({ witnesses: "both", missing: 0, ambushes: 0 });
  });
  it("under a second is not one", () => {
    expect(measure(cut(line(), { from: 12_000, to: 12_900 })).freezes).toEqual([]);
  });
  it("the light watch alone sees it too", () => {
    const m = measure(cut(line({ packets: false }), { from: 12_000, to: 14_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(long(m.freezes[0])).toBeGreaterThan(1950);
  });
  it("a line that dies halfway: one freeze to the end", () => {
    const m = measure(cut(line(), { from: 30_000, to: 60_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(long(m.freezes[0])).toBeGreaterThan(29_900);
    expect(long(m.freezes[0])).toBeLessThan(30_100);
  });
  it("one that starts in the download counts from the quiet on", () => {
    const m = measure(cut(loaded(line()), { from: 30_000, to: 60_000 }));
    expect(m.freezes).toEqual([{ from: 35_000, to: 60_000 }]);
    expect(m.panic?.silent).toBe(true);
  });
});

describe("a relay that fails while the web works", () => {
  const relayOnly = ["packets"] as const;
  it("once, for 2 s: left out", () => {
    expect(measure(cut(line(), { from: 12_000, to: 14_000 }, [...relayOnly]))).toMatchObject({
      witnesses: "both",
      freezes: [],
      missing: 0,
    });
  });
  it("twice: dismissed", () => {
    const once = cut(line(), { from: 12_000, to: 14_000 }, [...relayOnly]);
    expect(measure(cut(once, { from: 40_000, to: 42_000 }, [...relayOnly]))).toMatchObject({
      witnesses: "beats",
      freezes: [],
      missing: null,
      jitter: null,
    });
  });
  it("from 20 s to the end, as after a phone wakes: dismissed", () => {
    expect(measure(cut(line(), { from: 20_000, to: 60_000 }, [...relayOnly]))).toMatchObject({
      witnesses: "beats",
      freezes: [],
      missing: null,
    });
  });
  it("losing 60% of them: dismissed", () => {
    expect(measure(lose(line(), (i) => i % 5 < 3))).toMatchObject({ witnesses: "beats", freezes: [], missing: null });
  });
});

describe("ambushes", () => {
  it("jumps within half a second are one", () => {
    let e = line();
    for (const at of [10_000, 10_200, 10_400]) e = slow(e, { from: at, to: at + 50 }, 150);
    expect(measure(e).ambushes).toBe(1);
  });
  it("two far apart are two", () => {
    let e = line();
    for (const at of [10_000, 20_000]) e = slow(e, { from: at, to: at + 50 }, 150);
    expect(measure(e).ambushes).toBe(2);
  });
  it("99 ms more is not one", () => {
    expect(measure(slow(line(), { from: 10_000, to: 10_050 }, 99)).ambushes).toBe(0);
  });
  it("the light watch alone needs a jump of 200 ms", () => {
    let e = line({ packets: false });
    e = slow(e, { from: 10_000, to: 10_250 }, 150, "beats");
    e = slow(e, { from: 20_000, to: 20_250 }, 250, "beats");
    expect(measure(e).ambushes).toBe(1);
  });
});

it("jitter is the average change from one answer to the next", () => {
  const e = line();
  e.packets = e.packets!.map((s, i) => ({ ...s, back: s.back! + (i % 2 ? 30 : 0) }));
  expect(measure(e).jitter).toBeCloseTo(30, 5);
});

describe("a busy page on a perfect line", () => {
  it.each([100, 150, 300, 700, 1000, 1500])("held up for %i ms: nothing against the line", (ms) => {
    expect(measure(hold(line(), { from: 10_010, to: 10_010 + ms }))).toMatchObject({
      witnesses: "both",
      freezes: [],
      missing: 0,
      ambushes: 0,
      jitter: 0,
    });
  });
  it("held up often: still nothing", () => {
    let e = line();
    for (let at = 1010; at < 58_000; at += 3000) e = hold(e, { from: at, to: at + 400 });
    expect(measure(e)).toMatchObject({ witnesses: "both", freezes: [], missing: 0, ambushes: 0, jitter: 0 });
  });
});

describe("panic", () => {
  const during = { from: 25_000, to: 33_000 };
  it("is the lag during the download against the usual", () => {
    const m = measure(slow(loaded(line({ lag: 18 })), during, 622));
    expect(m.panic).toEqual({ usual: 18, loaded: 640, silent: false });
    expect(m.mbps).toBe(94);
    expect(m).toMatchObject({ lag: 18, freezes: [], ambushes: 0 });
  });
  it("packets that never came back count as 3 s", () => {
    const m = measure(lose(loaded(line()), (i) => i >= 500 && i <= 660));
    expect(m.panic?.loaded).toBe(3000);
  });
  it("a silence after the last byte, before the quiet, is still the download's", () => {
    const m = measure(cut(loaded(line(), 5000), { from: 30_000, to: 33_500 }));
    expect(m.panic?.silent).toBe(true);
    expect(m.freezes).toEqual([]);
  });
  it("less than half a second of download judges nothing", () => {
    expect(measure(loaded(line(), 400)).panic).toBeNull();
  });
  it("nor do fewer than 5 answers", () => {
    const e = loaded(line({ packets: false }), 900);
    expect(measure(e).panic).toBeNull();
  });
  it("no download, no speed", () => {
    expect(measure(line())).toMatchObject({ panic: null, mbps: null });
  });
});

it("no relay and hardly an answer: no witness", () => {
  const e = line({ packets: false });
  e.beats = e.beats.map((s, i) => (i < 10 ? s : { ...s, back: null }));
  expect(measure(e)).toEqual({
    witnesses: "none",
    lag: null,
    freezes: [],
    missing: null,
    ambushes: 0,
    jitter: null,
    panic: null,
    mbps: null,
  });
});
