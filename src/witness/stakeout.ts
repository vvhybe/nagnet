import { judge } from "../court/judge";
import { measure } from "../court/measure";
import { sendBeats } from "./beats";
import { createClock, LOST_MS, withoutPauses } from "./clock";
import { readDesk } from "./desk";
import { budget, download, type Load } from "./download";
import type { Evidence, Shot, Span } from "./evidence";
import { callPackets } from "./packets";
import { watchStalls } from "./stalls";

/*
 * The minute: 25 seconds of quiet, a heavy download and the calm after it, 25 more of quiet. What the visitor is told
 * on the way comes from the court itself, so the notes and the verdict can't disagree.
 */

const BEAT = import.meta.env.VITE_BEAT ?? "/beat.txt";
const FILES = import.meta.env.VITE_FILES ?? "";

export const WATCH_MS = 60_000;
const LOAD_AT = 25_000;
const LOAD_MS = 8000;
const CALM_AT = 35_000;
const TOLD_AFTER_MS = 1000; // the last answers of the download are in by then
const STEP_MS = 250;
const BEAT_LOADED_MS = 100;
const NOBODY_MS = 10_000;

export type Sighting =
  | { at: number; kind: "start" | "load" }
  | { at: number; kind: "freeze"; ms: number }
  | { at: number; kind: "panic"; usual: number; loaded: number | null; silent: boolean };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Connection = { type?: string; saveData?: boolean };

export async function stakeout(o: {
  /** Whether to do the heavy download. */
  heavy: boolean;
  onSighting: (s: Sighting) => void;
  onTime: (ms: number) => void;
}): Promise<Evidence> {
  const clock = createClock();
  const beats = sendBeats(BEAT, clock);
  const stalls = watchStalls(clock);
  const release = keepAwake();
  beats.start();
  const desk = await readDesk(`${FILES}/desk.json`, Date.now());
  const packets = desk.relay && (await callPackets(desk.relay, clock.time));
  // the light watch throws its first requests away: started before the next one, the clock would show a silence
  while (!beats.shots().length) await wait(50);

  const heavy = o.heavy && desk.download;
  let late = 0; // how much later everything is, for a download that had to start over
  let load: Load | null = null;
  let left = budget((navigator as { connection?: Connection }).connection);
  let loading: AbortController | null = null;
  let loadOver = false; // also when it got nothing: it is not tried twice

  async function startLoad() {
    const mine = (loading = new AbortController());
    late = clock.time() - LOAD_AT;
    beats.every(BEAT_LOADED_MS);
    const urls = [1, 2, 3, 4].map((n) => `${FILES}/load-${n}.bin`);
    const got = await download(urls, {
      maxMs: LOAD_MS,
      maxBytes: left,
      clock: clock.time,
      signal: mine.signal,
      spent: (bytes) => (left -= bytes),
    });
    if (mine.signal.aborted) return;
    beats.start();
    loadOver = true;
    load = got;
  }
  // nobody asks anything of the line while nobody watches; back again, the clock waits for both to be answered
  clock.onHidden(beats.stop);
  clock.settle(() => {
    beats.start();
    const answered = [beats.nextAnswer(), ...(packets ? [packets.nextAnswer()] : [])];
    return () => answered.every((yes) => yes());
  });
  clock.onPause(() => {
    if (!loadOver) loading?.abort();
  });
  clock.onResume(() => {
    if (loading?.signal.aborted && left > 0) void startLoad();
  });

  /** The evidence up to `ended`. */
  function evidence(ended: number): Evidence {
    const seen = (shots: Shot[]) =>
      withoutPauses(
        shots.filter((s) => s.sent >= 0 && s.sent < ended),
        clock.pauses(),
      );
    const quiet: Span[] = heavy
      ? [
          { from: 0, to: Math.min(ended, LOAD_AT) },
          { from: Math.min(ended, CALM_AT + late), to: ended },
        ]
      : [{ from: 0, to: ended }];
    return {
      packets: packets && seen(packets.shots()),
      beats: seen(beats.shots()),
      stalls: stalls.spans(),
      pauses: clock.pauses(),
      quiet: quiet.filter((q) => q.to > q.from),
      load,
      ended,
    };
  }

  const told: Span[] = [];
  let toldPanic = false;
  function look(at: number) {
    const m = measure(evidence(at));
    for (const f of m.freezes) {
      const over = f.to < at - STEP_MS;
      if (!over || told.some((t) => f.from < t.to && f.to > t.from)) continue;
      told.push(f);
      o.onSighting({ at: f.from - (f.from > LOAD_AT ? late : 0), kind: "freeze", ms: f.ms });
    }
    if (!toldPanic && m.panic && at >= CALM_AT + late + TOLD_AFTER_MS) {
      toldPanic = true;
      if (judge(m).charges.some((c) => c.crime === "panic")) o.onSighting({ at: CALM_AT, kind: "panic", ...m.panic });
    }
  }

  clock.start();
  packets?.start();
  o.onSighting({ at: 0, kind: "start" });

  const ended = await new Promise<number>((resolve) => {
    let steps = 0;
    const timer = setInterval(() => {
      const at = clock.time();
      if (heavy && !loading && at >= LOAD_AT) {
        o.onSighting({ at: LOAD_AT, kind: "load" });
        void startLoad();
      }
      o.onTime(Math.max(0, Math.min(WATCH_MS, at - late)));
      if (steps++ % 2 === 0) look(at);
      const nobody = !packets && at >= NOBODY_MS && beats.shots().every((s) => s.back === null);
      if (at - late < WATCH_MS && !nobody) return;
      clearInterval(timer);
      resolve(Math.min(at, WATCH_MS + late));
    }, STEP_MS);
  });

  // what is still on its way gets the time any packet has
  packets?.stop();
  beats.stop();
  for (
    let i = 0;
    i < LOST_MS / 100 && evidence(ended).packets?.some((s) => s.back === null && s.sent > ended - LOST_MS);
    i++
  )
    await wait(100);
  look(ended + 2 * STEP_MS);
  const all = evidence(ended);

  packets?.close();
  beats.close();
  stalls.close();
  release();
  return all;
}

/** Asks the phone to keep its screen on, where the browser can; again each time the page is back in view. */
function keepAwake(): () => void {
  let lock: WakeLockSentinel | undefined;
  let over = false;
  const ask = async () => {
    if (over || document.visibilityState === "hidden") return;
    lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
    if (over) void lock?.release();
  };
  void ask();
  document.addEventListener("visibilitychange", ask);
  return () => {
    over = true;
    document.removeEventListener("visibilitychange", ask);
    void lock?.release();
  };
}
