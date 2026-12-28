/** What the relay asks for: its addresses, and a password that lasts until `until`, in epoch milliseconds. */
export type RelayPass = { urls: string[]; username: string; credential: string; until: number };

/*
 * What a witness saw. All times are milliseconds of watched time.
 */

/** One packet or one request: when it left, and when its answer came. Null: it never came back. */
export type Shot = { sent: number; back: number | null };
export type Span = { from: number; to: number };

/** A download that filled the line. `span` runs from the first byte to the last; `mbps` is null when it was too short. */
export type Load = { span: Span; bytes: number; mbps: number | null };

/** Watched time: `time` is now, `at` is any moment, given in epoch milliseconds to a fraction (see `epoch`). */
export type Clock = { time(): number; at(epochMs: number): number };

/** The page's own steady clock, counted from 1970 so that workers can share it. */
export const epoch = () => performance.timeOrigin + performance.now();

/** Everything the witnesses saw, for the court (src/court). */
export type Evidence = {
  /** Null: the relay was never reached. */
  packets: Shot[] | null;
  beats: Shot[];
  /** When the page itself was busy. */
  stalls: Span[];
  /** When the watch stood still: nothing can answer right after. */
  pauses: number[];
  /** The stretches with no download of ours. */
  quiet: Span[];
  load: Load | null;
  /** When the watch was over. */
  ended: number;
};
