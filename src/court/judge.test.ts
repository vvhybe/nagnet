import { describe, expect, it } from "vitest";
import { judge, type Charge } from "./judge";
import type { Measures } from "./measure";

const fine: Measures = {
  witnesses: "both",
  lag: 20,
  freezes: [],
  missing: 0,
  ambushes: 0,
  jitter: 2,
  panic: { usual: 20, loaded: 30, silent: false },
  mbps: 94,
};
const m = (o: Partial<Measures>): Measures => ({ ...fine, ...o });
/** `n` freezes of `ms` each. */
const frozen = (n: number, ms: number) =>
  Array.from({ length: n }, (_, i) => ({ from: i * 20_000, to: i * 20_000 + ms, ms }));
const panic = (rise: number, silent = false) => ({ usual: 20, loaded: 20 + rise, silent });

describe("each charge, on both sides of its limits", () => {
  it.each<[string, Partial<Measures>, Charge[]]>([
    ["no freeze", { freezes: [] }, []],
    ["1 freeze", { freezes: frozen(1, 1000) }, [{ crime: "freezing", grade: "minor" }]],
    ["2 freezes", { freezes: frozen(2, 1000) }, [{ crime: "freezing", grade: "minor" }]],
    ["3 freezes", { freezes: frozen(3, 1000) }, [{ crime: "freezing", grade: "serious" }]],
    ["one of 4,999 ms", { freezes: frozen(1, 4999) }, [{ crime: "freezing", grade: "minor" }]],
    ["one of 5,000 ms", { freezes: frozen(1, 5000) }, [{ crime: "freezing", grade: "serious" }]],
    [
      "6 s, half of them the phone's",
      { freezes: [{ from: 0, to: 6000, ms: 3000 }] },
      [{ crime: "freezing", grade: "minor" }],
    ],
    ["0.99% missing", { missing: 0.0099 }, []],
    ["1% missing", { missing: 0.01 }, [{ crime: "packets", grade: "minor" }]],
    ["4.99% missing", { missing: 0.0499 }, [{ crime: "packets", grade: "minor" }]],
    ["5% missing", { missing: 0.05 }, [{ crime: "packets", grade: "serious" }]],
    ["2 ambushes", { ambushes: 2 }, []],
    ["3 ambushes", { ambushes: 3 }, [{ crime: "ambush", grade: "minor" }]],
    ["9 ambushes", { ambushes: 9 }, [{ crime: "ambush", grade: "minor" }]],
    ["10 ambushes", { ambushes: 10 }, [{ crime: "ambush", grade: "serious" }]],
    ["19.9 ms of jitter", { jitter: 19.9 }, []],
    ["20 ms of jitter", { jitter: 20 }, [{ crime: "moods", grade: "minor" }]],
    ["49.9 ms of jitter", { jitter: 49.9 }, [{ crime: "moods", grade: "minor" }]],
    ["50 ms of jitter", { jitter: 50 }, [{ crime: "moods", grade: "serious" }]],
    ["49 ms more under load", { panic: panic(49) }, []],
    ["50 ms more under load", { panic: panic(50) }, [{ crime: "panic", grade: "minor" }]],
    ["199 ms more under load", { panic: panic(199) }, [{ crime: "panic", grade: "minor" }]],
    ["200 ms more under load", { panic: panic(200) }, [{ crime: "panic", grade: "serious" }]],
    ["silent under load, whatever the lag", { panic: panic(40, true) }, [{ crime: "panic", grade: "serious" }]],
    [
      "silent under load, the lag not judged",
      { panic: { usual: 20, loaded: null, silent: true } },
      [{ crime: "panic", grade: "serious" }],
    ],
    ["nothing judged", { missing: null, jitter: null, panic: null, mbps: null }, []],
  ])("%s", (_, o, charges) => {
    expect(judge(m(o)).charges).toEqual(charges);
  });

  it("the worst first: serious before minor, then in their own order", () => {
    const all = judge(
      m({ freezes: frozen(1, 1000), missing: 0.06, ambushes: 3, jitter: 60, panic: panic(300) }),
    ).charges;
    expect(all.map((c) => `${c.grade} ${c.crime}`)).toEqual([
      "serious packets",
      "serious panic",
      "serious moods",
      "minor freezing",
      "minor ambush",
    ]);
  });
});

describe("the verdict", () => {
  it.each<[string, Partial<Measures>, string]>([
    ["nothing", {}, "not-guilty"],
    ["one minor", { missing: 0.02 }, "suspicious"],
    ["two minor", { missing: 0.02, ambushes: 3 }, "suspicious"],
    ["three minor", { missing: 0.02, ambushes: 3, jitter: 25 }, "guilty"],
    ["one serious", { missing: 0.08 }, "guilty"],
    ["two serious", { missing: 0.08, jitter: 80 }, "guilty"],
    ["three serious", { missing: 0.08, jitter: 80, ambushes: 12 }, "all-counts"],
    ["9,999 ms frozen in all", { freezes: [...frozen(1, 5000), { from: 40_000, to: 44_999, ms: 4999 }] }, "guilty"],
    ["10,000 ms frozen in all", { freezes: frozen(2, 5000) }, "all-counts"],
  ])("%s", (_, o, verdict) => {
    expect(judge(m(o)).verdict).toBe(verdict);
  });
  it("no witness, no verdict", () => {
    expect(judge(m({ witnesses: "none", lag: null, missing: null, jitter: null, panic: null, mbps: null }))).toEqual({
      verdict: "mistrial",
      charges: [],
      gaming: "fine",
      calls: "fine",
      movies: "fine",
      far: false,
    });
  });
});

describe("what it is good for", () => {
  it.each<[string, Partial<Measures>, [string, string, string]]>([
    ["nothing wrong", {}, ["fine", "fine", "fine"]],
    ["some packets missing", { missing: 0.02 }, ["risky", "risky", "fine"]],
    ["many packets missing", { missing: 0.08 }, ["hopeless", "hopeless", "fine"]],
    ["ambushes hurt games, not calls", { ambushes: 12 }, ["hopeless", "fine", "fine"]],
    ["mood swings hurt calls, not games", { jitter: 60 }, ["fine", "hopeless", "fine"]],
    ["panic", { panic: panic(100) }, ["risky", "risky", "fine"]],
    ["a short freeze", { freezes: frozen(1, 1500) }, ["risky", "risky", "fine"]],
    ["a freeze of 5 s", { freezes: frozen(1, 5000) }, ["hopeless", "hopeless", "risky"]],
    ["10 s of freezes", { freezes: frozen(2, 5000) }, ["hopeless", "hopeless", "hopeless"]],
    ["4.9 Mbps", { mbps: 4.9 }, ["fine", "fine", "risky"]],
    ["1.9 Mbps", { mbps: 1.9 }, ["fine", "fine", "hopeless"]],
    ["speed not judged", { mbps: null, panic: null }, ["fine", "fine", "fine"]],
  ])("%s", (_, o, [gaming, calls, movies]) => {
    expect(judge(m(o))).toMatchObject({ gaming, calls, movies });
  });
  it("distance is no charge, and only games feel it", () => {
    expect(judge(m({ lag: 180, panic: { usual: 180, loaded: 190, silent: false } }))).toEqual({
      verdict: "not-guilty",
      charges: [],
      gaming: "risky",
      calls: "fine",
      movies: "fine",
      far: true,
    });
    expect(judge(m({ lag: 99 })).far).toBe(false);
  });
});
