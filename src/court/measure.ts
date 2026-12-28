import { LOST_MS } from "../witness/clock";
import type { Evidence, Shot, Span } from "../witness/evidence";

/*
 * What the evidence amounts to. Nothing here is a guess: what could not be judged is null, and what may have been the
 * phone's fault, or the relay's, is left out.
 */

/** From the last answer before it to the first one after. `ms` is what the line answers for: less, if the page was
 * busy meanwhile. */
export type Freeze = Span & { ms: number };

export type Measures = {
  witnesses: "both" | "beats" | "none";
  /** The usual lag: the median of the quiet stretches, in ms. */
  lag: number | null;
  /** No answer for a second or more, in the quiet stretches. */
  freezes: Freeze[];
  /** The share of packets that never came back, 0 to 1. Null: not judged. */
  missing: number | null;
  /** Sudden jumps of lag. */
  ambushes: number;
  /** The average change from one answer to the next, in ms. Null: not judged. */
  jitter: number | null;
  /** Lag during the download against the usual; `silent`: a second or more without an answer. Null: not judged. */
  panic: { usual: number; loaded: number | null; silent: boolean } | null;
  mbps: number | null;
};

const FREEZE_MS = 1000;
const RELAY_SILENCES = 2; // this many of its own, or this long in all, and the relay is no witness
const RELAY_SILENT_MS = 5000;
/** A relay that loses most packets is to blame if this share of the web's answers are as fast as ever. On a line that
 * loses half of everything, 4 to 5 in 10 are (measured on the trial's line); on a good one, nearly all. */
const WEB_WELL = 0.75;
const AMBUSH_MS = { packets: 100, beats: 200 }; // a web request wavers more by itself
const ONE_AMBUSH_MS = 500;
const STALL_MARGIN_MS = 50; // what was held up lands a little after the page is free
const BEATS_NEEDED = 20;
const LOAD_NEEDED = { ms: 500, shots: 5 };

const long = (s: Span) => s.to - s.from;
const total = (spans: Span[]) => spans.reduce((ms, s) => ms + long(s), 0);
const within = (at: number, spans: Span[]) => spans.some((s) => at >= s.from && at < s.to);

/** The parts that lie in both. */
const common = (a: Span[], b: Span[]): Span[] =>
  a.flatMap((x) =>
    b.flatMap((y) => {
      const both = { from: Math.max(x.from, y.from), to: Math.min(x.to, y.to) };
      return long(both) > 0 ? [both] : [];
    }),
  );
function merged(spans: Span[]) {
  const all: Span[] = [];
  for (const s of [...spans].sort((a, b) => a.from - b.from)) {
    const last = all[all.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else all.push({ ...s });
  }
  return all;
}
/** What `spans` leave of the watch. */
function rest(spans: Span[], ended: number): Span[] {
  const all = merged(spans);
  return [0, ...all.map((s) => s.to)].flatMap((from, i) => {
    const to = all[i]?.from ?? ended;
    return to > from ? [{ from, to }] : [];
  });
}

/** The value that `share` of them are under, 0 to 1. */
function quantile(all: number[], share: number) {
  if (!all.length) return null;
  const sorted = [...all].sort((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  return (sorted[Math.floor(at)] + sorted[Math.ceil(at)]) / 2;
}
const median = (all: number[]) => quantile(all, 0.5);
const lagsOf = (shots: Shot[]) => shots.flatMap((s) => (s.back === null ? [] : [s.back - s.sent]));

/** The times without an arrival. */
function gaps(shots: Shot[], ended: number): Span[] {
  const arrivals = shots.flatMap((s) => (s.back === null || s.back < 0 ? [] : [s.back])).sort((a, b) => a - b);
  const marks = [0, ...arrivals.filter((at) => at < ended), ended];
  return marks.slice(1).map((to, i) => ({ from: marks[i], to }));
}

export function measure(e: Evidence): Measures {
  const quietShots = (shots: Shot[]) => shots.filter((s) => within(s.sent, e.quiet));
  const usualOf = (shots: Shot[]) => median(lagsOf(quietShots(shots))) ?? 0;
  const usual = usualOf(e.packets ?? []);

  // what a silence is not blamed for: a busy page, and the wait for the first answer at the start and after a pause
  const first = Math.max(usual, usualOf(e.beats));
  const excused = merged([...e.stalls, ...[0, ...e.pauses].map((at) => ({ from: at, to: at + first }))]);
  const blamed = (s: Span) => long(s) - total(common([s], excused));
  const lasting = (spans: Span[]): Freeze[] =>
    spans.map((s) => ({ ...s, ms: blamed(s) })).filter((s) => s.ms >= FREEZE_MS);

  // A freeze is what every witness saw. The relay's own silences are left out, and too many of them, or too many
  // losses, dismiss it.
  const beatSilences = lasting(gaps(e.beats, e.ended));
  const packetSilences = lasting(e.packets ? gaps(e.packets, e.ended) : []);
  const relayOnly = lasting(common(packetSilences, rest(beatSilences, e.ended)));
  const lostIn = packetSilences.map((s) => ({ from: s.from - usual, to: s.to }));
  const counted = quietShots(e.packets ?? []).filter((s) => !within(s.sent, lostIn));
  const missing = counted.length ? counted.filter((s) => s.back === null).length / counted.length : 0;
  const dismissed =
    !e.packets ||
    relayOnly.length >= RELAY_SILENCES ||
    relayOnly.reduce((ms, s) => ms + s.ms, 0) > RELAY_SILENT_MS ||
    (missing > 0.5 && webIsWell(quietShots(e.beats)));

  if (dismissed && lagsOf(e.beats).length < BEATS_NEEDED)
    return {
      ...{ witnesses: "none", lag: null, freezes: [], missing: null },
      ...{ ambushes: 0, jitter: null, panic: null, mbps: null },
    };

  const main = dismissed ? e.beats : e.packets!;
  const silences = dismissed ? beatSilences : lasting(common(packetSilences, beatSilences));

  // what lag is read from: the quiet, without the silences or what the page held up
  const held = e.stalls.map((s) => ({ from: s.from - STALL_MARGIN_MS, to: s.to + STALL_MARGIN_MS }));
  const stalled = (s: Shot) => held.some((h) => s.sent < h.to && (s.back ?? s.sent) > h.from);
  const apart = dismissed ? beatSilences.map((s) => ({ from: s.from - usual, to: s.to })) : lostIn;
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

  // what the relay alone kept back says nothing of the line under the download
  const unheard = dismissed ? [] : relayOnly.map((s) => ({ from: s.from - usual, to: s.to }));
  const heard = main.filter((s) => !stalled(s) && !within(s.sent, unheard));
  // the last byte may come long before the line does again: until the next quiet, a silence is the download's
  const silent = lasting(common(silences, rest(e.quiet, e.ended))).length > 0;

  return {
    witnesses: dismissed ? "beats" : "both",
    lag,
    freezes: lasting(common(silences, e.quiet)),
    missing: dismissed ? null : missing,
    ambushes,
    jitter: dismissed ? null : changes.reduce((a, b) => a + b, 0) / Math.max(1, changes.length),
    panic: panicOf(e, heard, lag, silent),
    mbps: e.load?.mbps ?? null,
  };
}

function webIsWell(beats: Shot[]) {
  const best = quantile(lagsOf(beats), 0.1);
  if (best === null) return false;
  const fast = beats.filter((s) => s.back !== null && s.back - s.sent < best + AMBUSH_MS.beats);
  return fast.length / beats.length >= WEB_WELL;
}

function panicOf(e: Evidence, shots: Shot[], usual: number | null, silent: boolean): Measures["panic"] {
  if (usual === null) return null;
  const during =
    e.load && long(e.load.span) >= LOAD_NEEDED.ms ? shots.filter((s) => within(s.sent, [e.load!.span])) : [];
  // a line that collapses must not look better than one that slows down
  const lags = during.map((s) => (s.back === null ? LOST_MS : Math.min(LOST_MS, s.back - s.sent)));
  const loaded = lags.length >= LOAD_NEEDED.shots ? median(lags) : null;
  return loaded === null && !silent ? null : { usual, loaded, silent };
}

/**
 * What is left of the freezes when something else did get through. Under a speed test the small questions can drown in
 * the test's own traffic on a slow line; the line is only frozen while the traffic stands still too. `signs`: when
 * anything arrived.
 */
export function stillFrozen(freezes: Freeze[], signs: number[]): Freeze[] {
  const all = [...signs].sort((a, b) => a - b);
  return freezes.flatMap((f) => {
    const marks = [f.from, ...all.filter((at) => at > f.from && at < f.to), f.to];
    const [from, to] = marks
      .slice(1)
      .map((at, i) => [marks[i], at])
      .reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    const ms = Math.min(f.ms, to - from);
    return ms >= FREEZE_MS ? [{ from, to, ms }] : [];
  });
}
