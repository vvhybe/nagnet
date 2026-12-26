import type { Measures } from "./measure";

/*
 * The charges and the verdict. The judge is fair: wifi its owner is happy with is not guilty, or suspicious at worst,
 * and "guilty" is for what a person would have felt in a call or a game.
 */

/** In the order they are told when equally serious. */
const CRIMES = ["freezing", "packets", "ambush", "panic", "moods"] as const;
export type Crime = (typeof CRIMES)[number];
export type Grade = "minor" | "serious";
export type Charge = { crime: Crime; grade: Grade };
export type Verdict = "not-guilty" | "suspicious" | "guilty" | "all-counts" | "mistrial";
export type Level = "fine" | "risky" | "hopeless";
export type Judgment = {
  verdict: Verdict;
  /** Worst first. */
  charges: Charge[];
  gaming: Level;
  calls: Level;
  movies: Level;
  /** The servers are far away: no fault of the wifi, but games feel it. */
  far: boolean;
};

const FAR_MS = 100;
const LONG_FREEZE_MS = 5000;
const FROZEN_MS = 10_000;

const grade = (value: number | null, minor: number, serious: number): Grade | null =>
  value === null || value < minor ? null : value < serious ? "minor" : "serious";

const rise = (p: Measures["panic"]) => (p && p.loaded !== null ? p.loaded - p.usual : null);

function grades(m: Measures, longest: number): Record<Crime, Grade | null> {
  return {
    freezing: longest >= LONG_FREEZE_MS ? "serious" : grade(m.freezes.length, 1, 3),
    packets: grade(m.missing, 0.01, 0.05),
    ambush: grade(m.ambushes, 3, 10),
    panic: m.panic?.silent ? "serious" : grade(rise(m.panic), 50, 200),
    moods: grade(m.jitter, 20, 50),
  };
}

export function judge(m: Measures): Judgment {
  if (m.witnesses === "none")
    return { verdict: "mistrial", charges: [], gaming: "fine", calls: "fine", movies: "fine", far: false };

  const frozen = m.freezes.map((f) => f.ms);
  const [longest, inAll] = [Math.max(0, ...frozen), frozen.reduce((a, b) => a + b, 0)];
  const found = grades(m, longest);
  const of = (wanted: Grade) =>
    CRIMES.filter((crime) => found[crime] === wanted).map((crime) => ({ crime, grade: wanted }));
  const [serious, minor] = [of("serious"), of("minor")];

  const level = (...crimes: Crime[]): Level =>
    crimes.some((c) => found[c] === "serious") ? "hopeless" : crimes.some((c) => found[c]) ? "risky" : "fine";
  const far = (m.lag ?? 0) >= FAR_MS;
  const gaming = level("freezing", "packets", "ambush", "panic");
  // players load ahead, so a film only minds long freezes and a narrow line
  const narrow = (mbps: number) => m.mbps !== null && m.mbps < mbps;

  return {
    verdict:
      serious.length >= 3 || inAll >= FROZEN_MS
        ? "all-counts"
        : serious.length || minor.length >= 3
          ? "guilty"
          : minor.length
            ? "suspicious"
            : "not-guilty",
    charges: [...serious, ...minor],
    gaming: far && gaming === "fine" ? "risky" : gaming,
    calls: level("freezing", "packets", "moods", "panic"),
    movies: inAll >= FROZEN_MS || narrow(2) ? "hopeless" : longest >= LONG_FREEZE_MS || narrow(5) ? "risky" : "fine",
    far,
  };
}
