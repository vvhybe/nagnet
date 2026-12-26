import { epoch, type Clock, type Shot } from "./evidence";

/*
 * Only watched time counts. A hidden page or a sleeping phone can't watch, so the clock stands still until the
 * visitor is back and the line answers again: a phone's wifi wakes up after its screen, some later than others.
 */

const SETTLE_MS = 1000; // at least, after a return
const GIVEN_MS = 5000; // at most: a line that is silent for longer is not waking up
const ASK_MS = 50;
/** How long a packet has to come back before it is missing. */
export const LOST_MS = 3000;

export type WatchClock = Clock & {
  start(): void;
  watching(): boolean;
  /** The watched times at which it stopped, 0 if it never ran before. */
  pauses(): number[];
  /** `back` is called on each return; the clock goes on once what it gives holds. */
  settle(back: () => () => boolean): void;
  /** Each time the page is out of view, also before the clock went on again. */
  onHidden(f: () => void): void;
  onPause(f: () => void): void;
  onResume(f: () => void): void;
};

export function createClock(
  now: () => number = epoch,
  page: Pick<Document, "visibilityState" | "addEventListener"> = document,
): WatchClock {
  // where the count stood each time it stopped or went on
  const marks: { at: number; time: number; runs: boolean }[] = [];
  const pauses: number[] = [];
  const told = { hidden: [] as (() => void)[], pause: [] as (() => void)[], resume: [] as (() => void)[] };
  let settling: ReturnType<typeof setInterval> | undefined;
  let settle: () => () => boolean = () => () => true;

  const last = () => marks[marks.length - 1];
  const at = (moment: number) => {
    const mark = [...marks].reverse().find((m) => m.at <= moment) ?? marks[0];
    if (!mark) return 0;
    return mark.time + (mark.runs || moment < mark.at ? moment - mark.at : 0);
  };
  const time = () => at(now());
  const run = (runs: boolean) => marks.push({ at: now(), time: time(), runs });

  page.addEventListener("visibilitychange", () => {
    if (!marks.length) return;
    clearInterval(settling);
    if (page.visibilityState === "hidden") {
      told.hidden.forEach((f) => f());
      if (!last().runs) return;
      run(false);
      pauses.push(last().time);
      told.pause.forEach((f) => f());
    } else {
      const [since, settled] = [now(), settle()];
      settling = setInterval(() => {
        const waited = now() - since;
        if (waited < SETTLE_MS || (waited < GIVEN_MS && !settled())) return;
        clearInterval(settling);
        run(true);
        told.resume.forEach((f) => f());
      }, ASK_MS);
    }
  });

  return {
    time,
    at,
    start() {
      run(page.visibilityState !== "hidden");
      if (!last().runs) pauses.push(0);
    },
    watching: () => !!marks.length && last().runs,
    pauses: () => [...pauses],
    settle: (back) => void (settle = back),
    onHidden: (f) => void told.hidden.push(f),
    onPause: (f) => void told.pause.push(f),
    onResume: (f) => void told.resume.push(f),
  };
}

/** Without the shots whose way there and back crosses a pause, or that had no time to come back before one. */
export const withoutPauses = (shots: Shot[], pauses: number[]) =>
  shots.filter((s) => !pauses.some((p) => s.sent <= p && (s.back === null ? p - s.sent < LOST_MS : s.back >= p)));
