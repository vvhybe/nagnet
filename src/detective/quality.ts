import { nearestServer } from "../games/servers";
import { jitter, median } from "../speed/math";
import type { Steadiness } from "../watch/steady";
import { LOST_MS } from "../witness/clock";
import type { Case, Side } from "./case";
import { voice } from "./voice";

/*
 * What the line is good for. Each use starts at five and is held back by its weakest point, which is named: a score
 * that can't say why is no use to anyone. What wasn't measured holds nothing back, and is shown as not measured. The
 * limits for delay, jitter and loss follow the scale Cloudflare published for its own test
 * (https://blog.cloudflare.com/aim-database-for-internet-quality/); calls are judged by how a voice would sound.
 */

export type Use = "Streaming" | "Gaming" | "Calls";
export type Score = 1 | 2 | 3 | 4 | 5;
/** One thing a use needs, and how this line does at it. No score: not measured. */
export type Check = { name: string; says: string; score: Score | null; held: string };
export type Quality = { use: Use; score: Score; word: string; held: string; checks: Check[] };

const WORDS = { 1: "Bad", 2: "Poor", 3: "OK", 4: "Good", 5: "Great" } as const;

const unmeasured = (name: string, says = "not measured"): Check => ({ name, says, score: null, held: "" });
/** Steps are the limits for 5, 4, 3 and 2; past the last it is 1. */
function over(
  name: string,
  value: number | null,
  steps: number[],
  says: (v: number) => string,
  held: (v: number) => string,
): Check {
  if (value === null) return unmeasured(name);
  const step = steps.findIndex((limit) => value <= limit);
  return { name, says: says(value), score: (step < 0 ? 1 : 5 - step) as Score, held: held(value) };
}
const under = (
  name: string,
  value: number | null,
  steps: number[],
  says: (v: number) => string,
  held: (v: number) => string,
): Check =>
  over(
    name,
    value === null ? null : -value,
    steps.map((s) => -s),
    (v) => says(-v),
    (v) => held(-v),
  );
const known = (name: string, says: string, score: Score, held: string): Check => ({ name, says, score, held });

export type Numbers = {
  down: number | null;
  up: number | null;
  idle: number | null;
  jitter: number | null;
  /** The same while the line was full, on the worse of the two ways. */
  busyJitter: number | null;
  loadedDown: number | null;
  loadedUp: number | null;
  /** The worse of the two loaded delays over the idle one. */
  bloat: number | null;
  missing: number | null;
  /** The longest silence. */
  froze: number | null;
};

/** A question that was never answered is a silence, and counted as one elsewhere: it says nothing of the rhythm. */
const swing = (side: Side | null | undefined) => jitter(side?.delays.filter((ms) => ms < LOST_MS) ?? []);

/** The numbers people read, from a case. */
export function numbers(c: Case): Numbers {
  const s = c.speed;
  const idle = s ? median(s.idle) : null;
  const loadedDown = s?.down ? median(s.down.delays) : null;
  const loadedUp = s?.up ? median(s.up.delays) : null;
  const loaded = [loadedDown, loadedUp].filter((v) => v !== null);
  const swings = [swing(s?.down), swing(s?.up)].filter((v) => v !== null);
  return {
    down: s?.down?.mbps ?? null,
    up: s?.up?.mbps ?? null,
    idle,
    jitter: s ? jitter(s.idle) : null,
    busyJitter: swings.length ? Math.max(...swings) : null,
    loadedDown,
    loadedUp,
    bloat: idle !== null && loaded.length ? Math.max(0, Math.max(...loaded) - idle) : null,
    missing: c.steady?.missing ?? null,
    froze: c.steady ? Math.max(0, ...c.steady.freezes) : null,
  };
}

const ms = (v: number) => `${Math.round(v)} ms`;
const mbps = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} Mbps`;

const plus = (v: number) => `+${ms(v)}`;
const busyHeld = (v: number) => `${ms(v)} added when busy`;
const seconds = (v: number) => `${(v / 1000).toFixed(1)} s`;

/** Games and calls send packets without a connection (UDP), and like to be reached from outside. */
function packets(c: Case, use: "Gaming" | "Calls"): Check[] {
  const { udp } = c;
  if (!udp) return [unmeasured("UDP"), unmeasured("NAT")];
  if (!udp.open)
    return [
      use === "Gaming"
        ? known("UDP", "blocked", 1, "UDP being blocked: most games can't even connect")
        : known("UDP", "blocked", 2, "UDP being blocked: calls limp along on TCP, or fail"),
      unmeasured("NAT", "not known"),
    ];
  const nat =
    udp.nat === null
      ? unmeasured("NAT", "not known")
      : udp.nat === "easy"
        ? known("NAT", "open", 5, "")
        : known(
            "NAT",
            "strict",
            use === "Gaming" ? 3 : 4,
            use === "Gaming"
              ? "a strict router: hosting and party chat suffer"
              : "a strict router: calls take a detour",
          );
  return [known("UDP", "open", 5, ""), nat];
}

export function quality(c: Case, long: Steadiness | null = null): Quality[] | null {
  const n = numbers(c);
  // a use is only judged when what it needs most was measured
  const judged: Record<Use, boolean> = {
    Streaming: n.down !== null,
    Gaming: n.idle !== null,
    Calls: n.idle !== null && (n.down !== null || n.up !== null),
  };
  if (!Object.values(judged).some(Boolean)) return null;

  const froze = (steps: number[]) =>
    over(
      "freezes",
      n.froze,
      steps,
      (v) => (v ? seconds(v) : "none"),
      (v) => `a freeze of ${seconds(v)}`,
    );
  const share = (v: number) => `${(v * 100).toFixed(1)}%`;
  const lost = (v: number) => `${share(v)} of packets lost`;
  const jitters = (steps: number[]) => over("jitter", n.jitter, steps, ms, (v) => `${ms(v)} jitter`);
  // a match is played in some city, not at the provider's door
  const server = nearestServer(c.world);
  const ping = server && n.idle !== null ? { ms: Math.max(server.ms, n.idle), to: ` to ${server.city}` } : null;
  const mos = (added: number, uneven: number | null) =>
    n.idle === null ? null : voice({ ms: n.idle + added, jitter: uneven ?? 0, loss: n.missing ?? 0 });
  const sound = (name: string, value: number | null, when: string) =>
    under(
      name,
      value,
      [4.3, 4, 3.6, 3.1],
      (v) => `${v.toFixed(1)} of 4.4`,
      (v) => `how a voice sounds${when}: ${v.toFixed(1)} of 4.4`,
    );
  const way = (name: string, v: number | null, word: string) =>
    under(name, v, [5, 3, 1.5, 0.7], mbps, (x) => `${mbps(x)} ${word}`);

  const all: Record<Use, Check[]> = {
    Streaming: [
      under("download", n.down, [50, 25, 8, 4], mbps, (v) => `${mbps(v)} download`),
      over("when busy", n.bloat, [200, 400, 800, 1500], plus, busyHeld),
      froze([5000, 10_000, 20_000, 40_000]), // a player keeps some seconds in store
    ],
    Gaming: [
      over(
        "ping",
        ping?.ms ?? n.idle,
        [40, 70, 110, 180],
        (v) => `${ms(v)}${ping?.to ?? ""}`,
        (v) => (ping ? `${ms(v)}${ping.to}, the nearest game servers` : `${ms(v)} delay`),
      ),
      jitters([8, 20, 40, 80]),
      over("when busy", n.bloat, [30, 60, 150, 300], plus, busyHeld),
      ...packets(c, "Gaming"),
      over("loss", n.missing, [0.005, 0.01, 0.025, 0.05], share, lost),
      froze([0, 500, 1500, 4000]),
      long?.score
        ? known(
            "long session",
            long.rough || long.shaky
              ? `${long.rough + long.shaky} of ${long.minutes} min off`
              : `${long.minutes} min calm`,
            long.score,
            `${long.rough + long.shaky} unsteady minutes of ${long.minutes}`,
          )
        : unmeasured("long session", "watching"),
    ],
    Calls: [
      ...packets(c, "Calls"),
      sound("voice", mos(0, n.jitter), ""),
      // a full line doesn't only answer later, it answers unevenly, and that is what breaks a voice up
      sound("voice, line busy", n.bloat === null ? null : mos(n.bloat, n.busyJitter), " while the line is busy"),
      way("video out", n.up, "upload"),
      way("video in", n.down, "download"),
      over("loss", n.missing, [0.005, 0.01, 0.025, 0.05], share, lost),
      froze([0, 500, 1500, 4000]),
    ],
  };
  return (Object.keys(all) as Use[])
    .filter((use) => judged[use])
    .map((use) => {
      const worst = all[use].reduce((a, b) => ((b.score ?? 6) < (a.score ?? 6) ? b : a));
      const score = worst.score!;
      const held = score === 5 ? "nothing holds it back" : worst.held;
      return { use, score, word: WORDS[score], held, checks: all[use] };
    });
}
