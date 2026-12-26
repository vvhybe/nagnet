import { withoutPauses } from "../witness/clock";
import type { Evidence, Shot, Span } from "../witness/evidence";

/* Made-up evidence for the court's tests: a perfect line, and ways to spoil it. */

const END = 60_000;
const shotsOf = (every: number, lag: number, from = 0, to = END): Shot[] =>
  Array.from({ length: Math.ceil((to - from) / every) }, (_, i) => ({
    sent: from + i * every,
    back: from + i * every + lag,
  }));

/** A perfect minute: no download, quiet throughout. `beatsFrom`: when the first request leaves. */
export function line({ lag = 20, beatLag = 40, beatsFrom = 0, packets = true } = {}): Evidence {
  return {
    packets: packets ? shotsOf(50, lag) : null,
    beats: shotsOf(250, beatLag, beatsFrom),
    stalls: [],
    pauses: [],
    quiet: [{ from: 0, to: END }],
    load: null,
    ended: END,
  };
}

type Who = "packets" | "beats";
const change = (e: Evidence, who: Who, f: (s: Shot, i: number) => Shot): Evidence => ({
  ...e,
  [who]: e[who]?.map(f) ?? null,
});

/** Loses the packets for which `which` holds. */
export const lose = (e: Evidence, which: (i: number) => boolean) =>
  change(e, "packets", (s, i) => (which(i) ? { ...s, back: null } : s));

/** Nothing gets through. Packets are lost; the web asks again, and is answered once the line is back. */
export function cut(e: Evidence, { from, to }: Span, who: Who[] = ["packets", "beats"]): Evidence {
  const hit = (s: Shot) => s.back !== null && s.back >= from && s.sent < to;
  const over = to >= e.ended;
  return who.reduce(
    (all, w) =>
      change(all, w, (s) => (hit(s) ? { ...s, back: w === "beats" && !over ? to + (s.back! - s.sent) : null } : s)),
    e,
  );
}

/** Slows what is sent in a stretch by `extra` ms. */
export const slow = (e: Evidence, { from, to }: Span, extra: number, who: Who = "packets") =>
  change(e, who, (s) => (s.sent >= from && s.sent < to && s.back !== null ? { ...s, back: s.back + extra } : s));

/** The page is busy: nothing leaves, and what lands is only seen when it is free again. */
export function hold(e: Evidence, { from, to }: Span): Evidence {
  const held = (shots: Shot[]) =>
    shots
      .filter((s) => s.sent < from || s.sent >= to)
      .map((s) => (s.back !== null && s.back >= from && s.back < to ? { ...s, back: to } : s));
  return { ...e, packets: e.packets && held(e.packets), beats: held(e.beats), stalls: [...e.stalls, { from, to }] };
}

/** A download of `ms` from 25,000 on, with quiet again from 35,000. */
export const loaded = (e: Evidence, ms = 8000, mbps = 94): Evidence => ({
  ...e,
  quiet: [
    { from: 0, to: 25_000 },
    { from: 35_000, to: END },
  ],
  load: { span: { from: 25_000, to: 25_000 + ms }, bytes: (mbps * 1000 * ms) / 8, mbps },
});

/** The visitor looks away at `at`: what was on its way is no evidence. */
export function pause(e: Evidence, at: number): Evidence {
  const seen = (shots: Shot[]) => withoutPauses(shots, [at]);
  return { ...e, packets: e.packets && seen(e.packets), beats: seen(e.beats), pauses: [...e.pauses, at] };
}

/** What was known at `ended`. */
export function until(e: Evidence, ended: number): Evidence {
  const seen = (shots: Shot[]) =>
    shots.filter((s) => s.sent < ended).map((s) => (s.back !== null && s.back > ended ? { ...s, back: null } : s));
  return {
    ...e,
    packets: e.packets && seen(e.packets),
    beats: seen(e.beats),
    quiet: e.quiet.filter((q) => q.from < ended).map((q) => ({ from: q.from, to: Math.min(q.to, ended) })),
    ended,
  };
}
