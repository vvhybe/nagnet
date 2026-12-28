import type { Point, Side, Speed } from "../detective/case";
import { READY } from "../witness/orders";
import { headline, knownUntil, nextSize, rate, seriesOf, type Part } from "./math";

/*
 * The speed test, away from the page's thread so that drawing never slows it down. Several connections fill the line
 * one way, then the other, against the servers Cloudflare's own test uses; meanwhile a tiny question goes to another
 * address of theirs again and again, to feel how the line answers when it is at rest and when it is full.
 */

export type Phase = "idle" | "down" | "up";
export type SpeedOrder = { light: boolean };
export type SpeedNote =
  | { kind: "phase"; phase: Phase }
  | { kind: "delay"; phase: Phase; ms: number }
  | { kind: "flow"; phase: "down" | "up"; point: Point }
  /** The servers wouldn't: too many tests from here, or a box in between. */
  | { kind: "refused"; phase: "down" | "up"; status: number }
  /** `signs`: when something of the test arrived, on the clock all workers share. */
  | { kind: "done"; speed: Speed; signs: number[] };

const HOST = "https://speed.cloudflare.com";
/** The nearest address first; some networks keep 1.1.1.1 for themselves. */
const ECHOES = ["https://1.1.1.1/cdn-cgi/trace", `${HOST}/cdn-cgi/trace`];
const STREAMS = 5; // browsers open six connections to one place at most: one stays free
const FEW = 2; // on a very slow line more of them only wait for each other
const SLOW = 100; // bytes a millisecond: 0.8 Mbps
const FIRST_UP = 16_384;
const LOST_MS = 3000;
const TRIES = 5; // a connection that breaks is opened again this often
const SHORT_MS = 2000; // a line that eats its ration sooner may have had more to give
const PATIENCE_MS = 800; // a connection can be dead without anyone knowing: then another is tried beside it
const GRACE_MS = 700; // for what is still on its way up when the ration is gone
const RAMP_MS = 600; // answers sent before the line is full say nothing of a full line
const FULL = { ms: 8000, down: 300e6, up: 150e6 };
const LIGHT = { ms: 5000, down: 25e6, up: 12e6 };

const note = (what: SpeedNote) => self.postMessage(what);
const now = () => performance.now();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let n = 0;

const signs: number[] = [];
function sign() {
  const at = performance.timeOrigin + now();
  if (at - (signs.at(-1) ?? 0) >= 50) signs.push(at);
}

class Refused extends Error {
  constructor(readonly status: number) {
    super(`refused: ${status}`);
  }
}

/** One tiny question, timed. Null: no answer in the time a packet has. */
async function echo(url: string): Promise<number | null> {
  const from = now();
  try {
    const res = await fetch(`${url}?${n++}`, {
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(LOST_MS),
    });
    if (!(await res.text()).includes("colo=")) return null;
    sign();
    return now() - from;
  } catch {
    return null;
  }
}

async function findEcho(): Promise<string | null> {
  for (const url of ECHOES) if ((await echo(url)) !== null) return url;
  return null;
}

async function atRest(url: string): Promise<number[]> {
  const delays: number[] = [];
  for (let i = 0; i < 3; i++) await echo(url); // the connection warms up
  const from = now();
  while (delays.length < 24 && now() - from < 4000) {
    const ms = await echo(url);
    if (ms !== null) {
      delays.push(ms);
      note({ kind: "delay", phase: "idle", ms });
    }
    await wait(50);
  }
  return delays;
}

/** How often each connection's packets had to be sent again, as the server's own system tells in a header. */
const kernel = new Map<string, { sent: number; again: number }>();
function readKernel(url: string) {
  const entry = performance.getEntriesByName(url).at(-1) as PerformanceResourceTiming | undefined;
  const text = entry?.serverTiming?.find((t) => t.name === "cfL4")?.description;
  if (!text) return;
  const told = new URLSearchParams(text.replace(/^\?/, ""));
  const [id, sent, again] = [told.get("cid"), Number(told.get("sent")), Number(told.get("retrans"))];
  if (id && sent >= (kernel.get(id)?.sent ?? 0)) kernel.set(id, { sent, again });
}
function resent(): number | null {
  const all = [...kernel.values()];
  const sum = (f: (k: { sent: number; again: number }) => number) => all.reduce((t, k) => t + f(k), 0);
  const sent = sum((k) => k.sent);
  return sent >= 1000 ? sum((k) => k.again) / sent : null; // fewer packets than that are an anecdote
}

type Flow = { add: (part: Part) => void; signal: AbortSignal; full: () => boolean };

async function pullStream({ add, signal, full }: Flow) {
  let size = 1e6;
  while (!signal.aborted && !full()) {
    const url = `${HOST}/__down?bytes=${size}&n=${n++}`;
    const res = await fetch(url, { cache: "no-store", credentials: "omit", signal });
    if (!res.ok || !res.body) throw new Refused(res.status);
    const from = now();
    let last = from;
    const reader = res.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      const at = now();
      add({ from: last, to: at, bytes: part.value.length });
      last = at;
      if (full()) return void reader.cancel().catch(() => {}); // already broken off by the end of the test
    }
    readKernel(url);
    size = nextSize({ from, to: last, bytes: size }, 1500, 1e5, 5e7);
  }
}

const MIB = 1 << 20;
const noise = (() => {
  // random, so that nothing on the way can squeeze it
  const all = new Uint8Array(MIB);
  for (let i = 0; i < MIB; i += 65_536) crypto.getRandomValues(all.subarray(i, i + 65_536));
  return all;
})();
const parcel = (size: number) =>
  new Blob(Array<Uint8Array<ArrayBuffer>>(Math.ceil(size / MIB)).fill(noise)).slice(0, size);

/** Where each parcel on its way set off, so that the end of the test can leave out what never arrived. */
async function pushStream({ add, signal, full }: Flow, underway: Map<number, number>, id: number) {
  let size = FIRST_UP; // a very slow line must get some through; a fast one soon asks for more
  while (!signal.aborted && !full()) {
    const from = now();
    underway.set(id, from);
    try {
      const res = await fetch(`${HOST}/__up?n=${n++}`, {
        method: "POST",
        body: parcel(size),
        credentials: "omit",
        signal,
      });
      await res.arrayBuffer();
      if (!res.ok) throw new Refused(res.status);
    } catch (e) {
      // broken off, not cut short by the end of the test: this parcel is no longer on its way
      if (!signal.aborted) underway.delete(id);
      throw e;
    }
    const part = { from, to: now(), bytes: size };
    add(part);
    underway.delete(id);
    size = nextSize(part, 450, FIRST_UP, 25e6);
  }
}

/** Opens a connection again when it breaks: one that is lost early would leave the line half empty. */
async function persist(stream: () => Promise<void>, { signal, full }: Flow) {
  for (let i = 0; i < TRIES && !signal.aborted && !full(); i++) {
    try {
      return await stream();
    } catch (e) {
      if (e instanceof Refused) throw e;
      if (signal.aborted) return;
      await wait(200 * (i + 1));
    }
  }
}

async function fill(phase: "down" | "up", limit: { ms: number; bytes: number }, url: string): Promise<Side | null> {
  note({ kind: "phase", phase });
  const parts: Part[] = [];
  const stop = new AbortController();
  const started = now();
  let bytes = 0;
  /** When the ration was gone. What still arrives after that no longer fills the line, and tells nothing of it. */
  let spent: number | null = null;
  let heard = () => {};
  const next = () => new Promise<void>((resolve) => (heard = resolve));
  const add = (part: Part) => {
    parts.push(part);
    bytes += part.bytes;
    sign();
    heard();
    if (spent !== null || bytes < limit.bytes) return;
    spent = part.to;
    if (phase === "down") stop.abort();
    else setTimeout(() => stop.abort(), GRACE_MS);
  };
  const flow = { add, signal: stop.signal, full: () => bytes >= limit.bytes };
  const underway = new Map<number, number>();
  let refused = null as Refused | null;

  const stream = (i: number) =>
    persist(() => (phase === "down" ? pullStream(flow) : pushStream(flow, underway, i)), flow).catch((e: unknown) => {
      if (e instanceof Refused) refused = e; // what went through before that counts
    });
  const over = (async () => {
    // The first goes alone, and what comes through tells how many can follow. Its first piece also pays for opening
    // the connection, so a slow one settles nothing: the rest follow as soon as any piece is quick.
    const all = [stream(0)];
    const grow = (to: number) => {
      while (all.length < to) all.push(stream(all.length));
    };
    let read = 0;
    let patience = PATIENCE_MS;
    while (all.length < STREAMS) {
      const ended = Promise.all(all).then(() => true);
      if (await Promise.race([next(), ended, wait(patience)])) break;
      const fresh = parts.slice(read);
      read = parts.length;
      if (fresh.length) {
        const quick = phase === "down" || fresh.some((p) => p.bytes / Math.max(1, p.to - p.from) >= SLOW);
        grow(quick ? STREAMS : FEW);
        patience = Math.max(patience, ...fresh.map((p) => 4 * (p.to - p.from)));
      } else {
        // silence: a dead connection, or a line so slow that more of them only wait for each other
        grow(all.length + 1);
        patience *= 2;
      }
    }
    await Promise.all(all);
  })();
  const timer = setTimeout(() => stop.abort(), limit.ms);

  // what is still on its way up isn't known yet, so the live line up runs a little behind
  const behind = phase === "up" ? 500 : 0;
  const showing = setInterval(() => {
    const at = now() - behind;
    if (parts.length && at > started && spent === null)
      note({ kind: "flow", phase, point: { t: at - started, mbps: rate(recent(parts, at - 1000), at - 1000, at) } });
  }, 200);

  const delays: number[] = [];
  let going = true;
  const feeling = (async () => {
    await wait(RAMP_MS);
    while (going && spent === null) {
      const ms = (await echo(url)) ?? LOST_MS;
      delays.push(ms);
      note({ kind: "delay", phase, ms });
      await wait(80);
    }
  })();

  await over;
  going = false;
  const until = spent ?? now();
  const ended = phase === "up" ? Math.min(until, knownUntil(parts, [...underway.values()], started, until)) : until;
  clearTimeout(timer);
  clearInterval(showing);
  await feeling;

  if (refused) note({ kind: "refused", phase, status: refused.status });
  const from = parts.reduce((least, p) => Math.min(least, p.from), Infinity);
  const ms = ended - from;
  if (!parts.length || ms < (spent === null ? 1000 : 200)) return null; // too little to tell a speed from
  const series = seriesOf(parts, from, ended);
  return {
    mbps: headline(series),
    series,
    bytes,
    ms,
    delays,
    ...(spent !== null && ms < SHORT_MS && { atLeast: true }),
  };
}

/** The parts that may reach past `from`; they are in the order they ended. */
function recent(parts: Part[], from: number) {
  let i = parts.length;
  while (i > 0 && parts[i - 1].to > from) i--;
  return parts.slice(i);
}

async function test({ light }: SpeedOrder) {
  performance.setResourceTimingBufferSize(5000);
  const limit = light ? LIGHT : FULL;
  note({ kind: "phase", phase: "idle" });
  const url = await findEcho();
  if (!url) return note({ kind: "done", speed: { idle: [], down: null, up: null, resent: null }, signs });
  const idle = await atRest(url);
  const down = await fill("down", { ms: limit.ms, bytes: limit.down }, url);
  const again = resent();
  await wait(700); // the line empties
  const up = await fill("up", { ms: limit.ms, bytes: limit.up }, url);
  note({ kind: "done", speed: { idle, down, up, resent: again }, signs });
}

self.addEventListener("message", ({ data }: MessageEvent<SpeedOrder>) => void test(data));
self.postMessage(READY);
