import type { Clock, Shot } from "./evidence";
import type { BeatNote } from "./beats.worker";

/*
 * The light watch: a tiny file, asked for four times a second and timed. It works almost anywhere and sees freezes and
 * lag, but not lost packets: the browser has those sent again without a word. The asking is done in a worker, away
 * from a busy page; Firefox still sends it through the page's thread, and there the stalls (stalls.ts) tell.
 */

const EVERY_MS = 250;
/** The first answers include opening the connection. */
const WARM_UP = 4;

export type BeatWitness = {
  start(): void;
  every(ms: number): void;
  stop(): void;
  shots(): Shot[];
  close(): void;
};

/** Loads its worker at once, so nothing is left to fetch when the watch starts. */
export function sendBeats(url: string, clock: Clock): BeatWitness {
  const worker = new Worker(new URL("./beats.worker.ts", import.meta.url), { type: "module" });
  const shots: Shot[] = [];
  worker.addEventListener("message", ({ data }: MessageEvent<BeatNote>) => {
    if ("sent" in data) shots[data.n] = { sent: clock.at(data.sent), back: null };
    else shots[data.n].back = clock.at(data.back);
  });
  const every = (ms: number) => worker.postMessage({ url: new URL(url, location.href).href, every: ms });
  return {
    start: () => every(EVERY_MS),
    every,
    stop: () => every(0),
    shots: () => shots.slice(WARM_UP).map((shot) => ({ ...shot })),
    close: () => worker.terminate(),
  };
}
