import type { Reply } from "../detective/case";

/*
 * One question to one server. A page is told almost nothing about why a request failed, only that it did; whether it
 * failed at once or was never answered is the one more thing that can be known, so it is kept.
 */

/**
 * No server is this near. A question that fails sooner never left: an ad blocker, the browser's own protection or a
 * filter for names said no on the spot. A name that really doesn't answer takes hundreds of milliseconds to fail.
 */
export const AT_ONCE_MS = 15;

type Options = {
  ms?: number;
  /** The server doesn't let pages read its answers: that one came is all there is to know. */
  sealed?: boolean;
  /** What the answer must look like. Another answer is someone else's: a login page, or a box in between. */
  expect?: (text: string) => boolean;
  accept?: string;
};

export async function ask(url: string, { ms = 5000, sealed, expect, accept }: Options = {}) {
  const from = performance.now();
  const reply = (ok: boolean, text = "", late = false): Reply & { text: string } => ({
    ok,
    text,
    late,
    ms: performance.now() - from,
  });
  const signal = AbortSignal.timeout(ms);
  try {
    const res = await fetch(url, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal,
      ...(sealed && { mode: "no-cors" }),
      ...(accept && { headers: { accept } }),
    });
    if (sealed) return reply(true);
    const text = await res.text();
    return reply(res.ok && (expect?.(text) ?? true), text);
  } catch {
    return reply(false, "", signal.aborted);
  }
}

/** Without the text, for keeping. */
export const bare = ({ ok, ms, late }: Reply): Reply => ({ ok, ms, late });
