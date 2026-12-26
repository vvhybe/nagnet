import type { Span } from "./evidence";

/*
 * The heavy download: "someone at home starts a download". It fills the line to see how lag behaves then, and reads
 * its width on the way.
 */

/** `span` runs from the first byte to the last. `mbps` is null when it was too short to tell. */
export type Load = { span: Span; bytes: number; mbps: number | null };

const SPEED_UP_MS = 500; // a download takes a moment to reach its speed
const TELLING_MS = 500; // the first pieces come all at once: over less than this they tell of no speed

/** The most a download may spend, in bytes. Only some browsers tell what connection they are on. */
export const budget = (connection?: { type?: string; saveData?: boolean }) =>
  connection?.saveData || connection?.type === "cellular" ? 25_000_000 : 100_000_000;

/** Null when nothing arrived. `spent` is told of bytes as they come, so a second try can be given what is left. */
export async function download(
  urls: string[],
  opts: { maxMs: number; maxBytes: number; clock: () => number; signal: AbortSignal; spent: (bytes: number) => void },
): Promise<Load | null> {
  const { clock } = opts;
  const stop = new AbortController();
  const { signal } = stop;
  const enough = () => stop.abort();
  const timer = setTimeout(enough, opts.maxMs);
  if (opts.signal.aborted) enough();
  opts.signal.addEventListener("abort", enough, { once: true });
  let bytes = 0;
  let span: Span | null = null;
  let atSpeed: { at: number; bytes: number } | null = null;

  await Promise.all(
    urls.map(async (url) => {
      try {
        // "omit" keeps these apart from the light watch: browsers don't mix the two kinds on one connection
        const res = await fetch(url, { cache: "no-store", credentials: "omit", signal });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
          if (signal.aborted) return;
          const now = clock();
          bytes += part.value.length;
          opts.spent(part.value.length);
          span = { from: span?.from ?? now, to: now };
          if (now - span.from >= SPEED_UP_MS) atSpeed ??= { at: now, bytes };
          if (bytes >= opts.maxBytes) enough();
        }
      } catch {
        // stopped, or the line failed: what came counts
      }
    }),
  );
  clearTimeout(timer);
  opts.signal.removeEventListener("abort", enough);

  const all = span as Span | null;
  if (!all) return null;
  const from = all.to - all.from >= 3 * SPEED_UP_MS ? (atSpeed as { at: number; bytes: number } | null) : null;
  const ms = all.to - (from?.at ?? all.from);
  return { span: all, bytes, mbps: ms >= TELLING_MS ? ((bytes - (from?.bytes ?? 0)) * 8) / 1000 / ms : null };
}
