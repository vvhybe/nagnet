import type { Crime, Judgment, Verdict } from "./court/judge";
import type { Measures } from "./court/measure";
import type { Sighting } from "./witness/stakeout";

/* What the page says, for now: plain words. The jokes come with the look. */

export const VERDICT: Record<Verdict, string> = {
  "not-guilty": "NOT GUILTY",
  suspicious: "SUSPICIOUS",
  guilty: "GUILTY",
  "all-counts": "GUILTY ON ALL COUNTS",
  mistrial: "MISTRIAL",
};

const seconds = (ms: number) => (ms / 1000).toFixed(1);
const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** Not for a line that went silent: its lag may not have been judged. */
const lagText = (p: { usual: number; loaded: number | null }) =>
  `Lag went from ${p.usual.toFixed(0)} to ${p.loaded!.toFixed(0)} ms`;

/** A charge with its number. Only what was judged is charged, so the numbers are there. */
export function chargeText(crime: Crime, m: Measures): string {
  switch (crime) {
    case "freezing":
      return `Froze ${times(m.freezes.length)}, ${seconds(m.freezes.reduce((ms, f) => ms + f.ms, 0))} seconds in all`;
    case "packets":
      return `${(m.missing! * 100).toFixed(1)}% of packets missing`;
    case "ambush":
      return `Lag jumped ${times(m.ambushes)}`;
    case "panic":
      return m.panic!.silent ? "Stopped answering during a download" : `${lagText(m.panic!)} during a download`;
    case "moods":
      return `Lag changes by ${m.jitter!.toFixed(0)} ms from one answer to the next`;
  }
}

export function usesText(j: Judgment): string[] {
  return [
    `Gaming: ${j.gaming}${j.far ? " (the servers are far away)" : ""}`,
    `Video calls: ${j.calls}`,
    `Movies: ${j.movies}`,
  ];
}

export function noteText(s: Sighting): string {
  switch (s.kind) {
    case "start":
      return "Watching";
    case "load":
      return "Someone at home starts a download";
    case "freeze":
      return `Freeze, ${seconds(s.ms)} seconds`;
    case "panic":
      return s.silent ? "It stopped answering" : lagText(s);
  }
}

/** 12_345 -> "00:12" */
export const clockText = (ms: number) => `00:${String(Math.floor(ms / 1000)).padStart(2, "0")}`;
