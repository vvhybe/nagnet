/** What the relay asks for: its addresses, and a password that lasts until `until`, in epoch milliseconds. */
export type RelayPass = { urls: string[]; username: string; credential: string; until: number };

/*
 * What a witness saw. All times are milliseconds of watched time.
 */

/** One packet or one request: when it left, and when its answer came. Null: it never came back. */
export type Shot = { sent: number; back: number | null };
export type Span = { from: number; to: number };

/** Watched time: `time` is now, `at` is any moment, given in epoch milliseconds to a fraction (see `epoch`). */
export type Clock = { time(): number; at(epochMs: number): number };

/** The page's own steady clock, counted from 1970 so that workers can share it. */
export const epoch = () => performance.timeOrigin + performance.now();
