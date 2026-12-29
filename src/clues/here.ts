/*
 * What this browser has seen since it joined the network it is on, unlike memory.ts, which holds for any. It is kept
 * for a page that is loaded again in the middle of an outage, and only that long: the next one may be opened anywhere.
 */

export type Here = {
  /** The router that answered. */
  router?: string;
  /** The internet was reached from here. */
  worked?: boolean;
};

const KEY = "speed-test:here";
const RELOADED_MS = 5 * 60_000;
let here: Here | null = null;

export function sinceJoined(): Here {
  if (here) return here;
  here = {};
  try {
    const { at, ...kept } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Here & { at?: number };
    sessionStorage.removeItem(KEY);
    if (at && Math.abs(Date.now() - at) < RELOADED_MS) here = kept;
  } catch {
    // private windows may refuse: then only this page remembers
  }
  return here;
}
export const learnHere = (what: Here) => void (here = { ...sinceJoined(), ...what });

/** The network was left, and what comes next may be another one. */
export function leaveHere(): void {
  sinceJoined();
  here = {};
}
/** The page is being left. */
export function keepHere(): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...sinceJoined(), at: Date.now() }));
  } catch {
    // the same
  }
}
