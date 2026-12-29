import type { Shot } from "../witness/evidence";
import type { Break, Location } from "../detective/locate";

/*
 * The watch. While the page is open, a tiny question leaves every second. A silence only makes the detective look; what
 * opens a case, and closes it, is what the look finds.
 */

const SILENT_SHOTS = 3;
const GIVEN_MS = 1000; // a question this young may still be answered
const ASLEEP_MS = 5000; // questions stop when the device sleeps, and that is no silence of the line

/** Those that were answered, or have had their time. */
const dueBy = (shots: Shot[], now: number) => shots.filter((s) => s.back !== null || now - s.sent > GIVEN_MS);

/** Whether the last question that had its time was answered. */
export const answering = (shots: Shot[], now: number) => (dueBy(shots, now).at(-1)?.back ?? null) !== null;

/** Since when nothing has been answered, or null while things are fine. */
export function silentSince(shots: Shot[], now: number): number | null {
  const due = dueBy(shots, now);
  let i = due.length;
  while (i > 0 && due[i - 1].back === null) i--;
  const silent = due.slice(i);
  if (silent.length < SILENT_SHOTS || now - silent[silent.length - 1].sent > ASLEEP_MS) return null;
  // only what came after the last nap counts
  let from = silent.length - 1;
  while (from > 0 && silent[from].sent - silent[from - 1].sent < ASLEEP_MS) from--;
  return silent.length - from >= SILENT_SHOTS ? silent[from].sent : null;
}

export type Outage = { from: number; to: number | null; kind: Break; title: string };

/** Breaks that cut the line off, rather than one place or another. */
export const isOut = (kind: Break) => !["none", "some-sites", "blocked", "few"].includes(kind);

const SURE = { certain: 2, likely: 1, hunch: 0 } as const;

/**
 * What a look means for the case that is open. The best explanation found while the line was down is kept: the last
 * look before it comes back often catches it half awake.
 */
export function follow(
  open: (Outage & { sure: number }) | null,
  where: Location,
  at: number,
  since: number | null,
): { open: (Outage & { sure: number }) | null; closed: Outage | null } {
  if (!isOut(where.kind)) {
    if (!open) return { open: null, closed: null };
    const { from, kind, title } = open;
    return { open: null, closed: { from, to: at, kind, title } };
  }
  const found = { kind: where.kind, title: where.title, sure: SURE[where.confidence] };
  if (!open) return { open: { from: since ?? at, to: null, ...found }, closed: null };
  return { open: found.sure > open.sure ? { ...open, ...found } : open, closed: null };
}

/** 95_000 -> "1 min 35 s" */
export function lasted(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 60)} h`;
}
