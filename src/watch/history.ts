import type { Past } from "../detective/deduce";
import type { Outage } from "./line";

/** Past runs and outages, kept in this browser only. Newest last. */
export type Run = Past & { provider: string | null };
export type History = { runs: Run[]; outages: Outage[] };

const KEY = "speed-test:history";
const KEEP = { runs: 60, outages: 200 };

export const NOTHING: History = { runs: [], outages: [] };

export function readHistory(): History {
  try {
    const { runs, outages } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<History>;
    return { runs: Array.isArray(runs) ? runs : [], outages: Array.isArray(outages) ? outages : [] };
  } catch {
    return NOTHING;
  }
}

export function keepHistory(h: History): History {
  const kept = { runs: h.runs.slice(-KEEP.runs), outages: h.outages.slice(-KEEP.outages) };
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // full or refused: this visit still has it
  }
  return kept;
}
