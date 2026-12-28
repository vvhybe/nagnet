import { describe, expect, it } from "vitest";
import { cut, hold, line, lose, loaded, pause, slow, until } from "./fixtures";
import { measure, stillFrozen } from "./measure";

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
    expect(m.freezes[0].ms).toBeGreaterThan(1950);
    expect(m.freezes[0].ms).toBeLessThan(2100);
    expect(m).toMatchObject({ witnesses: "both", missing: 0, ambushes: 0 });
  });
  it("under a second is not one", () => {
    expect(measure(cut(line(), { from: 12_000, to: 12_900 })).freezes).toEqual([]);
  });
  it("the light watch alone sees it too", () => {
    const m = measure(cut(line({ packets: false }), { from: 12_000, to: 14_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeGreaterThan(1950);
  });
  it("a line that dies halfway: one freeze to the end", () => {
    const m = measure(cut(line(), { from: 30_000, to: 60_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeGreaterThan(29_900);
    expect(m.freezes[0].ms).toBeLessThan(30_100);
  });
  it("one that starts in the download counts from the quiet on", () => {
    const m = measure(cut(loaded(line()), { from: 30_000, to: 60_000 }));
    expect(m.freezes).toEqual([{ from: 35_000, to: 60_000, ms: 25_000 }]);
    expect(m.panic?.silent).toBe(true);
  });
  it("with the page busy in the middle: that part is not the line's, and no packet is charged twice", () => {
    const m = measure(hold(cut(line(), { from: 12_000, to: 15_000 }), { from: 13_000, to: 13_800 }));
    expect(m).toMatchObject({ witnesses: "both", missing: 0, ambushes: 0 });
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeGreaterThan(2100);
    expect(m.freezes[0].ms).toBeLessThan(2300);
    expect(m.freezes[0].to).toBeGreaterThanOrEqual(15_000); // it is over when the line is back, not before
  });
  it("on a phone that is busy all along, a dead line is still a freeze", () => {
    let e = cut(line(), { from: 12_000, to: 22_000 });
    for (let at = 12_010; at < 22_000; at += 100) e = hold(e, { from: at, to: at + 35 });
    const m = measure(e);
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeGreaterThan(6000);
    expect(m.missing).toBe(0);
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
  it("for 2 s, with the page busy in the middle: still left out", () => {
    const e = hold(cut(line(), { from: 12_000, to: 14_000 }, [...relayOnly]), { from: 12_500, to: 13_300 });
    expect(measure(e)).toMatchObject({ witnesses: "both", freezes: [], missing: 0 });
  });

  // a freeze is what both saw: a hiccup of the web doesn't vouch for the rest of the relay's silence
  it.each([
    ["dead from 20 s on, the web silent for its first second", [20_000, 60_000], [20_000, 21_000]],
    ["never back after a real cut of 1.5 s", [10_000, 60_000], [10_000, 11_500]],
    ["dead from 10 s on, and one hiccup of the web much later", [10_000, 60_000], [40_000, 41_000]],
  ])("%s: one short freeze, no more", (_, relay, web) => {
    const dead = cut(line(), { from: relay[0], to: relay[1] }, [...relayOnly]);
    const m = measure(cut(dead, { from: web[0], to: web[1] }, ["beats"]));
    expect(m).toMatchObject({ witnesses: "beats", missing: null });
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeLessThan(web[1] - web[0] + 300);
  });

  const mostLost = lose(line(), (i) => i % 5 < 3);
  it("losing 60% of them: dismissed", () => {
    expect(measure(mostLost)).toMatchObject({ witnesses: "beats", freezes: [], missing: null });
  });
  it("losing 60% of them, with one hiccup of the web: dismissed all the same", () => {
    const m = measure(cut(mostLost, { from: 40_000, to: 41_000 }, ["beats"]));
    expect(m).toMatchObject({ witnesses: "beats", missing: null });
  });
  it("but where the web is slow too, as on a line that loses 60%, they are the line's losses", () => {
    // the trial's line at 60%: 4 answers in 10 as fast as ever, the others asked for again
    const slowed = mostLost.beats.map((s, i) => (i % 10 < 4 ? s : { ...s, back: s.back! + 230 }));
    const m = measure({ ...mostLost, beats: slowed });
    expect(m.witnesses).toBe("both");
    expect(m.missing).toBeCloseTo(0.6, 2);
  });

  describe("during the download", () => {
    it("for 8 s: dismissed, and the light watch tells of the lag", () => {
      const e = cut(loaded(line()), { from: 25_000, to: 33_000 }, [...relayOnly]);
      expect(measure(e)).toMatchObject({ witnesses: "beats", panic: { usual: 40, loaded: 40, silent: false } });
    });
    it("for 4.5 s: that part says nothing of the lag", () => {
      const e = cut(loaded(line()), { from: 26_000, to: 30_500 }, [...relayOnly]);
      expect(measure(e)).toMatchObject({ witnesses: "both", panic: { usual: 20, loaded: 20, silent: false } });
    });
    it("for all of a short one: not judged", () => {
      const e = cut(loaded(line(), 2000), { from: 25_000, to: 27_100 }, [...relayOnly]);
      expect(measure(e)).toMatchObject({ witnesses: "both", panic: null });
    });
    it("and never back: the page has nothing to note a second later", () => {
      const e = until(cut(loaded(line()), { from: 26_000, to: 60_000 }, [...relayOnly]), 36_000);
      expect(measure(e)).toMatchObject({ witnesses: "beats", panic: { loaded: 40, silent: false } });
    });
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
    const m = measure(lose(loaded(line()), (i) => i >= 500 && i <= 660 && i % 5 < 3));
    expect(m.panic?.loaded).toBe(3000);
  });
  it("a silence after the last byte, before the quiet, is still the download's", () => {
    const m = measure(cut(loaded(line(), 5000), { from: 30_000, to: 33_500 }));
    expect(m.panic?.silent).toBe(true);
    expect(m.freezes).toEqual([]);
  });
  // a line that collapses must not look better than one that slows down
  it.each([
    ["not a byte came", { from: 25_050, to: 34_900 }, null],
    ["400 ms of it, then nothing", { from: 25_400, to: 34_900 }, { from: 25_000, to: 25_400 }],
    ["dead at first, then it goes on", { from: 25_100, to: 27_300 }, { from: 27_500, to: 33_000 }],
  ])("a line that collapses as the download starts, %s: silent", (_, dead, span) => {
    const e = cut(loaded(line()), dead);
    const m = measure({ ...e, load: span && { span, bytes: 1e6, mbps: 90 } });
    expect(m.panic?.silent).toBe(true);
    expect(m.freezes).toEqual([]);
  });
  it("no byte of the download on a line that works: nothing to judge", () => {
    expect(measure({ ...loaded(line()), load: null })).toMatchObject({ panic: null, freezes: [], mbps: null });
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

describe("a line with a long way to go", () => {
  // 850 ms, as by satellite, and the first request leaves 240 ms into the watch
  const far = (packets: boolean) => line({ lag: 850, beatLag: 850, beatsFrom: 240, packets });
  it.each([
    ["the light watch alone", false],
    ["both", true],
  ])("%s: waiting for the first answer is no freeze, at the start and after a pause", (_, packets) => {
    expect(measure(far(packets)).freezes).toEqual([]);
    expect(measure(pause(pause(far(packets), 20_000), 40_000)).freezes).toEqual([]);
  });
  it("but a line that is dead after a pause is one", () => {
    const m = measure(cut(pause(far(false), 20_000), { from: 20_000, to: 24_000 }));
    expect(m.freezes).toHaveLength(1);
    expect(m.freezes[0].ms).toBeGreaterThan(3500);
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

describe("a freeze during the speed test", () => {
  const freeze = { from: 1000, to: 4000, ms: 2900 };
  it("stands when nothing else arrived either", () => {
    expect(stillFrozen([freeze], [900, 4100])).toEqual([freeze]);
  });
  it("falls when the test's own bytes kept coming: the line was busy, not frozen", () => {
    expect(stillFrozen([freeze], [1400, 2100, 2900, 3600])).toEqual([]);
  });
  it("shrinks to the longest stretch without a sign of life", () => {
    expect(stillFrozen([freeze], [1200, 1500, 3900])).toEqual([{ from: 1500, to: 3900, ms: 2400 }]);
  });
  it("never answers for more than it did before", () => {
    expect(stillFrozen([{ from: 0, to: 5000, ms: 1500 }], [])).toEqual([{ from: 0, to: 5000, ms: 1500 }]);
  });
});
