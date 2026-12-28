import { median } from "../speed/math";
import type { Shot } from "../witness/evidence";

/*
 * A match lasts forty minutes, and one bad second loses it. A speed test can't see that, but the watch asks once a
 * second for as long as the page is open: here each minute of it is judged on its own.
 */

export type Minute = {
  at: number;
  /** Questions asked. */
  n: number;
  lost: number;
  /** Answers that took much longer than usual. */
  spikes: number;
  median: number | null;
  worst: number | null;
  /** The line was being filled on purpose, so this minute says nothing about it. */
  busy: boolean;
};

const GIVEN_MS = 1500; // a question this young may still be answered
const ENOUGH = 30; // of sixty: the rest was asleep

/** The minute that ended at `at`. Null: the page slept through most of it. */
export function minuteOf(shots: Shot[], at: number, busy: boolean): Minute | null {
  const minute = tally(shots, at - 60_000, at, busy);
  return minute.n < ENOUGH ? null : minute;
}

/** What was asked between two moments, and what became of it. */
export function tally(shots: Shot[], from: number, at: number, busy: boolean): Minute {
  const mine = shots.filter((s) => s.sent > from - GIVEN_MS && s.sent <= at - GIVEN_MS);
  const took = mine.flatMap((s) => (s.back === null ? [] : [s.back - s.sent]));
  const usual = median(took);
  const limit = usual === null ? Infinity : Math.max(usual * 2, usual + 40);
  return {
    at,
    n: mine.length,
    lost: mine.length - took.length,
    spikes: took.filter((ms) => ms > limit).length,
    median: usual,
    worst: took.length ? Math.max(...took) : null,
    busy,
  };
}

export type Mood = "calm" | "shaky" | "rough";
/** One stumble is a shaky minute, several a rough one: that is when a game stutters. */
export const moodOf = ({ lost, spikes }: Minute): Mood =>
  lost >= 2 || spikes >= 4 || lost + spikes >= 4 ? "rough" : lost || spikes >= 2 ? "shaky" : "calm";

export type Steadiness = {
  minutes: number;
  rough: number;
  shaky: number;
  spikes: number;
  lost: number;
  /** Null while it has watched for less than five minutes: too short to say. */
  score: 1 | 2 | 3 | 4 | 5 | null;
};
const LIMITS = [0.02, 0.06, 0.15, 0.3];
export function steadiness(all: Minute[]): Steadiness | null {
  const quiet = all.filter((m) => !m.busy);
  if (!quiet.length) return null;
  const moods = quiet.map(moodOf);
  const rough = moods.filter((m) => m === "rough").length;
  const shaky = moods.filter((m) => m === "shaky").length;
  const share = (rough + shaky / 2) / quiet.length;
  const step = LIMITS.findIndex((l) => share <= l);
  return {
    minutes: quiet.length,
    rough,
    shaky,
    spikes: quiet.reduce((sum, m) => sum + m.spikes, 0),
    lost: quiet.reduce((sum, m) => sum + m.lost, 0),
    score: quiet.length < 5 ? null : ((step < 0 ? 1 : 5 - step) as Steadiness["score"]),
  };
}
