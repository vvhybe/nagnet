import { epoch, type Clock, type Shot } from "./evidence";

/*
 * Only watched time counts. A hidden page or a sleeping phone can't watch, so the clock stands still until the
 * visitor is back, and a second longer: a phone's wifi wakes up after its screen.
 */

const SETTLE_MS = 1000;
/** How long a packet has to come back before it is missing. */
export const LOST_MS = 3000;

export type WatchClock = Clock & {
  start(): void;
  watching(): boolean;
  /** The watched times at which it stopped. */
  pauses(): number[];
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
  const told = { pause: [] as (() => void)[], resume: [] as (() => void)[] };
  let settling: ReturnType<typeof setTimeout> | undefined;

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
    clearTimeout(settling);
    if (page.visibilityState === "hidden") {
      if (!last().runs) return;
      run(false);
      pauses.push(last().time);
      told.pause.forEach((f) => f());
    } else {
      settling = setTimeout(() => {
        run(true);
        told.resume.forEach((f) => f());
      }, SETTLE_MS);
    }
  });

  return {
    time,
    at,
    start: () => void run(page.visibilityState !== "hidden"),
    watching: () => !!marks.length && last().runs,
    pauses: () => [...pauses],
    onPause: (f) => void told.pause.push(f),
    onResume: (f) => void told.resume.push(f),
  };
}

/** Without the shots whose way there and back crosses a pause, or that had no time to come back before one. */
export const withoutPauses = (shots: Shot[], pauses: number[]) =>
  shots.filter((s) => !pauses.some((p) => s.sent <= p && (s.back === null ? p - s.sent < LOST_MS : s.back >= p)));
