import { LOST_MS } from "../witness/clock";
import type { Evidence, Shot, Span } from "../witness/evidence";

/*
 * What the evidence amounts to. Nothing here is a guess: what could not be judged is null, and what may have been the
 * phone's fault, or the relay's, is left out.
 */

export type Measures = {
  witnesses: "both" | "beats" | "none";
  /** The usual lag: the median of the quiet stretches, in ms. */
  lag: number | null;
  /** No answer for a second or more, in the quiet stretches. A stall of the page inside one is taken off its end. */
  freezes: Span[];
  /** The share of packets that never came back, 0 to 1. Null: not judged. */
  missing: number | null;
  /** Sudden jumps of lag. */
  ambushes: number;
  /** The average change from one answer to the next, in ms. Null: not judged. */
  jitter: number | null;
  /** Lag during the download against the usual. Null: not judged. */
  panic: { usual: number; loaded: number; silent: boolean } | null;
  mbps: number | null;
};

const FREEZE_MS = 1000;
/** A silence of the light watch that bears out one of the packets: it sees a little less, asking less often. */
const CONFIRM_MS = 900;
const RELAY_SILENCES = 2; // this many of its own, or this long in all, and the relay is no witness
const RELAY_SILENT_MS = 5000;
const AMBUSH_MS = { packets: 100, beats: 200 }; // a web request wavers more by itself
const ONE_AMBUSH_MS = 500;
const STALL_MARGIN_MS = 50; // what was held up lands a little after the page is free
const BEATS_NEEDED = 20;
const LOAD_NEEDED = { ms: 500, shots: 5 };

const long = (s: Span) => s.to - s.from;
const total = (spans: Span[]) => spans.reduce((ms, s) => ms + long(s), 0);
const overlap = (a: Span, b: Span) => Math.max(0, Math.min(a.to, b.to) - Math.max(a.from, b.from));
const within = (at: number, spans: Span[]) => spans.some((s) => at >= s.from && at < s.to);
function median(all: number[]) {
  if (!all.length) return null;
  const sorted = [...all].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}
const lagsOf = (shots: Shot[]) => shots.flatMap((s) => (s.back === null ? [] : [s.back - s.sent]));

/** The times without an arrival, stalls of the page taken off, of `ms` or more. */
function silences(shots: Shot[], stalls: Span[], ended: number, ms: number): Span[] {
  const arrivals = shots.flatMap((s) => (s.back === null || s.back < 0 ? [] : [s.back])).sort((a, b) => a - b);
  const marks = [0, ...arrivals.filter((at) => at < ended), ended];
  return marks.slice(1).flatMap((to, i) => {
    const gap = { from: marks[i], to };
    if (long(gap) < ms) return [];
    const net = { from: gap.from, to: to - stalls.reduce((held, s) => held + overlap(gap, s), 0) };
    return long(net) >= ms ? [net] : [];
  });
}

/** The parts of `spans` that lie in `where`, of `ms` or more. */
const clip = (spans: Span[], where: Span[], ms: number) =>
  spans.flatMap((s) =>
    where.flatMap((w) => (overlap(s, w) >= ms ? [{ from: Math.max(s.from, w.from), to: Math.min(s.to, w.to) }] : [])),
  );

export function measure(e: Evidence): Measures {
  const stalls = e.stalls.map((s) => ({ from: s.from - STALL_MARGIN_MS, to: s.to + STALL_MARGIN_MS }));
  const beatSilences = silences(e.beats, stalls, e.ended, CONFIRM_MS);
  const confirmed = (s: Span) => beatSilences.some((b) => overlap(s, b) > 0);
  const stalled = (s: Shot) => stalls.some((st) => s.sent < st.to && (s.back ?? s.sent) > st.from);
  const quietShots = (shots: Shot[]) => shots.filter((s) => within(s.sent, e.quiet));

  // the relay: silences of its own are left out, and too many of them, or too many losses, dismiss it
  const packetSilences = e.packets ? silences(e.packets, stalls, e.ended, FREEZE_MS) : [];
  const usual = median(lagsOf(quietShots(e.packets ?? []))) ?? 0;
  const lostIn = packetSilences.map((s) => ({ from: s.from - usual, to: s.to }));
  const counted = quietShots(e.packets ?? []).filter((s) => !within(s.sent, lostIn));
  const missing = counted.length ? counted.filter((s) => s.back === null).length / counted.length : 0;
  const relayOnly = clip(
    packetSilences.filter((s) => !confirmed(s)),
    e.quiet,
    0,
  ).filter((s) => long(s) > 0);
  const dismissed =
    !e.packets ||
    relayOnly.length >= RELAY_SILENCES ||
    total(relayOnly) > RELAY_SILENT_MS ||
    (missing > 0.5 && !beatSilences.length);

  if (dismissed && lagsOf(e.beats).length < BEATS_NEEDED)
    return {
      ...{ witnesses: "none", lag: null, freezes: [], missing: null },
      ...{ ambushes: 0, jitter: null, panic: null, mbps: null },
    };

  const main = dismissed ? e.beats : e.packets!;
  const mainSilences = dismissed
    ? beatSilences.filter((s) => long(s) >= FREEZE_MS)
    : packetSilences.filter((s) => confirmed(s));
  const freezes = clip(mainSilences, e.quiet, FREEZE_MS);

  // what lag is read from: the quiet, without the silences or what the page held up
  const apart = (dismissed ? mainSilences : packetSilences).map((s) => ({ from: s.from - usual, to: s.to }));
  const kept = quietShots(main).filter((s) => s.back !== null && !within(s.sent, apart) && !stalled(s));
  const lags = lagsOf(kept);
  const lag = median(lags);

  const jump = AMBUSH_MS[dismissed ? "beats" : "packets"];
  let ambushes = 0;
  let lastJump = -Infinity;
  kept.forEach((s, i) => {
    if (lag === null || lags[i] < lag + jump) return;
    if (s.sent - lastJump > ONE_AMBUSH_MS) ambushes++;
    lastJump = s.sent;
  });
  const changes = lags.slice(1).map((l, i) => Math.abs(l - lags[i]));

  return {
    witnesses: dismissed ? "beats" : "both",
    lag,
    freezes,
    missing: dismissed ? null : missing,
    ambushes,
    jitter: dismissed ? null : changes.reduce((a, b) => a + b, 0) / Math.max(1, changes.length),
    panic: panicOf(e, main, mainSilences, lag, stalled),
    mbps: e.load?.mbps ?? null,
  };
}

function panicOf(e: Evidence, main: Shot[], silent: Span[], usual: number | null, stalled: (s: Shot) => boolean) {
  if (!e.load || usual === null || long(e.load.span) < LOAD_NEEDED.ms) return null;
  const during = main.filter((s) => within(s.sent, [e.load!.span]) && !stalled(s));
  if (during.length < LOAD_NEEDED.shots) return null;
  // a line that collapses must not look better than one that slows down
  const lags = during.map((s) => (s.back === null ? LOST_MS : Math.min(LOST_MS, s.back - s.sent)));
  // the last byte may come long before the line does again: until the next quiet, a silence is the download's
  const calm = e.quiet.find((q) => q.from >= e.load!.span.from)?.from ?? e.ended;
  const window = [{ from: e.load.span.from, to: Math.max(calm, e.load.span.to) }];
  return { usual, loaded: median(lags)!, silent: clip(silent, window, FREEZE_MS).length > 0 };
}
