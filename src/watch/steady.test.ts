import { describe, expect, it } from "vitest";
import { minuteOf, moodOf, steadiness, type Minute } from "./steady";

const AT = 1_000_000;
/** A minute of questions, one a second, each answered in `took` ms; null: never. */
const minute = (took: (i: number) => number | null, n = 60) =>
  minuteOf(
    Array.from({ length: n }, (_, i) => {
      const sent = AT - 2000 - i * 1000;
      const ms = took(i);
      return { sent, back: ms === null ? null : sent + ms };
    }),
    AT,
    false,
  );

describe("a minute", () => {
  it("of even answers is calm", () => {
    expect(minute((i) => 20 + (i % 3))).toMatchObject({ n: 60, lost: 0, spikes: 0, median: 21, worst: 22 });
    expect(moodOf(minute(() => 20)!)).toBe("calm");
  });
  it("one hiccup is forgiven, one loss is noticed, a run of them is rough", () => {
    expect(moodOf(minute((i) => (i === 5 ? 200 : 20))!)).toBe("calm");
    expect(moodOf(minute((i) => (i === 5 ? null : 20))!)).toBe("shaky");
    expect(moodOf(minute((i) => (i < 5 ? 200 : 20))!)).toBe("rough");
  });
  it("a slow line isn't a stumbling one", () => {
    expect(minute((i) => 300 + (i % 2) * 40)).toMatchObject({ spikes: 0 });
  });
  it("mostly slept through, says nothing", () => {
    expect(minute(() => 20, 12)).toBeNull();
  });
});

describe("a long session", () => {
  const of = (lost: number, busy = false): Minute => ({ at: 0, n: 60, lost, spikes: 0, median: 20, worst: 30, busy });
  const many = (n: number, m: Minute) => Array.from({ length: n }, () => m);
  it("isn't judged before five minutes", () => {
    expect(steadiness([])).toBeNull();
    expect(steadiness(many(4, of(0)))).toMatchObject({ minutes: 4, score: null });
    expect(steadiness(many(5, of(0)))).toMatchObject({ score: 5 });
  });
  it("sinks with every bad minute, but not with the test's own", () => {
    expect(steadiness([...many(36, of(0)), ...many(4, of(3))])).toMatchObject({ rough: 4, lost: 12, score: 3 });
    expect(steadiness([...many(10, of(0)), ...many(10, of(3, true))])).toMatchObject({ minutes: 10, score: 5 });
    expect(steadiness(many(10, of(5)))).toMatchObject({ score: 1 });
  });
});
