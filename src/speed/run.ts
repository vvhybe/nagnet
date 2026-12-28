import type { Speed, Steady } from "../detective/case";
import { measure, stillFrozen } from "../court/measure";
import { beatFor, sendBeats } from "../witness/beats";
import { createClock } from "../witness/clock";
import { readDesk } from "../witness/desk";
import type { Span } from "../witness/evidence";
import { ordersTo, READY } from "../witness/orders";
import { callPackets } from "../witness/packets";
import { watchStalls } from "../witness/stalls";
import type { Phase, SpeedNote, SpeedOrder } from "./speed.worker";

const FILES = process.env.NEXT_PUBLIC_FILES;
const WARM_MS = 5000; // at most
const CALM_MS = 1500;
const PACKETS_MS = 12_000; // of quiet, to count losses to half a percent

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The speed test with witnesses beside it: a light watch that sees freezes, and real packets where there is a relay
 * to bounce them off. Without the relay, losses are not measured, and nobody pretends they were.
 */
export async function testSpeed(
  light: boolean,
  onNote: (n: SpeedNote) => void,
): Promise<{ speed: Speed; steady: Steady }> {
  const clock = createClock();
  const beats = sendBeats(beatFor(location.hostname), clock);
  const stalls = watchStalls(clock);
  beats.start();
  const pass = FILES ? (await readDesk(`${FILES}/desk.json`, Date.now())).relay : null;
  const packets = pass && (await callPackets(pass, clock.time));
  try {
    // its first answers include opening the connection, and aren't kept: a clock that started before the first one
    // that is would take the wait for a freeze
    for (const since = performance.now(); !beats.shots().length && performance.now() - since < WARM_MS;) await wait(50);
    return await witnessed();
  } finally {
    packets?.close();
    beats.close();
    stalls.close();
  }

  async function witnessed() {
    clock.start();
    packets?.start();

    const began = new Map<Phase, number>();
    const { speed, signs } = await new Promise<{ speed: Speed; signs: number[] }>((resolve, reject) => {
      const worker = new Worker(new URL("./speed.worker.ts", import.meta.url), { type: "module" });
      worker.addEventListener("error", (e) => reject(new Error(e.message || "the speed test couldn't start")));
      worker.addEventListener("message", ({ data }: MessageEvent<SpeedNote | typeof READY>) => {
        if (data === READY) return;
        if (data.kind === "phase") began.set(data.phase, clock.time());
        onNote(data);
        if (data.kind !== "done") return;
        worker.terminate();
        resolve(data);
      });
      ordersTo<SpeedOrder>(worker)({ light });
    }).finally(() => {
      beats.stop();
    });

    // the stretches when nothing of ours filled the line; packets get some more of it
    const busyFrom = began.get("down") ?? clock.time();
    const calm = clock.time() + CALM_MS;
    if (packets) {
      beats.start();
      await wait(CALM_MS + Math.max(0, PACKETS_MS - busyFrom));
      packets.stop();
      await wait(3000); // what is still on its way has the time any packet has
    }
    const ended = clock.time();
    const quiet: Span[] = [
      { from: 0, to: busyFrom },
      { from: calm, to: ended },
    ].filter((q) => q.to > q.from);
    const seen = packets?.shots().filter((s) => s.sent >= 0) ?? null;
    const m = measure({
      packets: seen,
      beats: beats.shots().filter((s) => s.sent >= 0 && s.sent < ended),
      stalls: stalls.spans(),
      pauses: clock.pauses(),
      // under load a slow answer is told by the delays; a silence is a silence
      quiet: packets ? quiet : [{ from: 0, to: ended }],
      load: null,
      ended,
    });
    const freezes = stillFrozen(m.freezes, signs.map(clock.at));
    return { speed, steady: { missing: m.missing, freezes: freezes.map((f) => f.ms) } };
  }
}
