import type { Point } from "../detective/case";

/** `bytes` that crossed between two moments, in ms. */
export type Part = { from: number; to: number; bytes: number };

/** The value that `share` of them are under, 0 to 1. */
export function quantile(all: number[], share: number): number | null {
  if (!all.length) return null;
  const sorted = [...all].sort((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const [low, high] = [sorted[Math.floor(at)], sorted[Math.ceil(at)]];
  return low + (high - low) * (at - Math.floor(at));
}
export const median = (all: number[]) => quantile(all, 0.5);

/** The average change from one answer to the next, in ms. */
export function jitter(delays: number[]): number | null {
  if (delays.length < 2) return null;
  return delays.slice(1).reduce((sum, d, i) => sum + Math.abs(d - delays[i]), 0) / (delays.length - 1);
}

/** Megabits a second between two moments, each part spread evenly over its own time. */
export function rate(parts: Part[], from: number, to: number): number {
  let bytes = 0;
  for (const p of parts) {
    const shared = Math.min(p.to, to) - Math.max(p.from, from);
    if (p.to === p.from ? p.to > from && p.to <= to : shared > 0)
      bytes += p.to === p.from ? p.bytes : (p.bytes * shared) / (p.to - p.from);
  }
  return to > from ? (bytes * 8) / 1000 / (to - from) : 0;
}

const EVERY_MS = 200;
const WINDOW_MS = 1000;

/** The speed as it went, each point the average of the second before it; `t` counts from `from`. */
export function seriesOf(parts: Part[], from: number, to: number): Point[] {
  const all: Point[] = [{ t: 0, mbps: 0 }];
  for (let at = from + EVERY_MS; at <= to; at += EVERY_MS)
    all.push({ t: at - from, mbps: rate(parts, Math.max(from, at - WINDOW_MS), at) });
  return all;
}

/** The one number: what the line held for its best tenth of the test, the way Cloudflare's own test counts it. */
export const headline = (series: Point[]) =>
  quantile(
    series.slice(1).map((p) => p.mbps),
    0.9,
  ) ?? 0;

/**
 * Up to when it is known what was sent. A parcel says nothing until all of it has arrived, so the test ends where the
 * first one still on its way set off; unless that one hangs, and would throw most of the test away: then the last
 * arrival is the end, and what hangs isn't counted.
 */
export function knownUntil(parts: Part[], underway: number[], from: number, now: number): number {
  const sure = Math.min(now, ...underway);
  return sure - from >= (now - from) / 2 ? sure : parts.reduce((last, p) => Math.max(last, p.to), from);
}

/** How big the next request should be to take about `ms`, given how the last one went. */
export function nextSize(last: Part, ms: number, least: number, most: number) {
  const perMs = last.bytes / Math.max(1, last.to - last.from);
  // at most four times the last, so one lucky start doesn't ask for more than the line can bring
  return Math.round(Math.min(most, Math.max(least, Math.min(perMs * ms, last.bytes * 4))));
}
