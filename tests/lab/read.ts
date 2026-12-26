import type { Shot, Span } from "../../src/witness/evidence";

/** How the trial reads a witness, written apart from the court so that one can't hide the other's mistakes. */

export const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
export const median = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];

/** The share that never came back. */
export const share = (shots: Shot[]) => shots.filter((s) => s.back === null).length / shots.length;
export const lags = (shots: Shot[]) => shots.flatMap((s) => (s.back === null ? [] : [s.back - s.sent]));

/** The times without an arrival, of `ms` or more. */
export function silences(shots: Shot[], ms: number): Span[] {
  const arrivals = shots.flatMap((s) => (s.back === null ? [] : [s.back])).sort((a, b) => a - b);
  return arrivals.slice(1).flatMap((to, i) => (to - arrivals[i] >= ms ? [{ from: arrivals[i], to }] : []));
}
export const longestSilence = (shots: Shot[]) => Math.max(0, ...silences(shots, 0).map((s) => s.to - s.from));
