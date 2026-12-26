import { epoch, type Clock, type Span } from "./evidence";

/*
 * When the page itself was busy. Packets land on the page's one thread, and a slow phone that holds it up would look
 * like slow wifi. A worker sends a steady tick: one that comes late was held up here, not on the line.
 */

export const TICK_MS = 50;
const LATE_MS = 30;

/** `sent` is on the worker's clock, `got` on the page's. */
export type Tick = { sent: number; got: number };

/** The stretches in which the page, or the whole browser, was held up; on the page's clock. */
export function stallsIn(ticks: Tick[]): Span[] {
  // the two clocks may differ by a little: what counts is the lateness over the least seen
  const ahead = Math.min(...ticks.map((t) => t.got - t.sent));
  const stalls: Span[] = [];
  ticks.forEach(({ sent, got }, i) => {
    const due = sent + ahead;
    const before = ticks[i - 1];
    const slept = before && sent - before.sent > TICK_MS + 2 * LATE_MS;
    if (!slept && got - due <= LATE_MS) return;
    const from = slept ? before.sent + ahead : due;
    const last = stalls[stalls.length - 1];
    if (last && from <= last.to) last.to = Math.max(last.to, got);
    else stalls.push({ from, to: got });
  });
  return stalls;
}

/** Loads its worker at once. */
export function watchStalls(clock: Clock): { spans(): Span[]; close(): void } {
  const worker = new Worker(new URL("./pulse.worker.ts", import.meta.url), { type: "module" });
  const ticks: Tick[] = [];
  worker.addEventListener("message", ({ data }: MessageEvent<number>) => {
    ticks.push({ sent: data, got: epoch() });
  });
  return {
    spans: () => stallsIn(ticks).map(({ from, to }) => ({ from: clock.at(from), to: clock.at(to) })),
    close: () => worker.terminate(),
  };
}
