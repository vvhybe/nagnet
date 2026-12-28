/*
 * What this browser remembers of the good days, so that a bad one can be compared with them. It stays in the browser.
 */

export type Memory = {
  /** This browser has shown that the device holds an address, so not showing one means something. */
  address?: boolean;
  /** Where the router last answered. */
  router?: string;
  /** The last time the line was clear. */
  good?: { at: number; provider: string | null; ip: string; colo: string };
};

const KEY = "speed-test:memory";

export function recall(): Memory {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Memory | null) ?? {};
  } catch {
    return {}; // private windows may refuse, and old versions may have written something else
  }
}

export function remember(what: Partial<Memory>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...what }));
  } catch {
    // nowhere to keep it: the next visit starts afresh
  }
}
