import { isHome } from "../clues/router";
import type { BeatNote, BeatOrder } from "./beats.worker";
import type { Clock, Shot } from "./evidence";
import { ordersTo, READY } from "./orders";

/*
 * The light watch: a tiny file, asked for four times a second and timed. It works almost anywhere and sees freezes and
 * lag, but not lost packets: the browser has those sent again without a word. The asking is done in a worker, away
 * from a busy page; Firefox still sends it through the page's thread, and there the stalls (stalls.ts) tell.
 */

/**
 * A file beside the page, which is out on the internet with it. Null: the page comes from this very machine or from
 * the home around it, and whoever hears it answer has heard nothing of the internet.
 */
export const ownBeat = (host: string) =>
  /^(localhost|127\.[\d.]+|\[::1\]|.+\.local)$/.test(host) || isHome(host) ? null : "/beat.txt";
/** What is asked for: that file, or Cloudflare where it would call a dead line calm. */
export const beatFor = (host: string) =>
  process.env.NEXT_PUBLIC_BEAT ?? ownBeat(host) ?? "https://cloudflare-dns.com/cdn-cgi/trace";

const EVERY_MS = 250;
/** The first answers include opening the connection. */
const WARM_UP = 4;

export type BeatWitness = {
  start(): void;
  every(ms: number): void;
  stop(): void;
  shots(): Shot[];
  /** Lets go of all but the last `n`, for a watch that lasts for hours. */
  forget(n: number): void;
  /** Tells whether something sent from now on has been answered. */
  nextAnswer(): () => boolean;
  close(): void;
};

export function sendBeats(url: string, clock: Clock): BeatWitness {
  // by number, so that old ones can be let go of
  const shots = new Map<number, Shot>();
  const worker = new Worker(new URL("./beats.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<BeatNote | typeof READY>) => {
    if (data === READY) return;
    if ("sent" in data) shots.set(data.n, { sent: clock.at(data.sent), back: null });
    else {
      const shot = shots.get(data.n);
      if (shot) shot.back = clock.at(data.back);
    }
  });
  const order = ordersTo<BeatOrder>(worker);
  const every = (ms: number) => order({ url: new URL(url, location.href).href, every: ms });
  return {
    start: () => every(EVERY_MS),
    every,
    stop: () => every(0),
    shots: () => [...shots].filter(([n]) => n >= WARM_UP).map(([, shot]) => ({ ...shot })),
    forget(keep) {
      for (const n of [...shots.keys()].slice(0, -keep || undefined)) shots.delete(n);
    },
    nextAnswer() {
      const last = [...shots.keys()].at(-1) ?? -1;
      return () => [...shots].some(([n, shot]) => n > last && shot.back !== null);
    },
    close: () => worker.terminate(),
  };
}
