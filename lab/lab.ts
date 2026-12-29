import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { RelayPass } from "../src/witness/evidence";

/*
 * A line whose faults are known. A container holds everything the witnesses talk to (serve.mjs), and `tc` spoils its
 * outgoing side only: a packet crosses that side once, on its way down, so the loss set here is the loss a perfect
 * witness reads. Its ports are published on this PC alone (or at one address of it, for a phone: phone.ts), each on
 * whichever is free: Docker without root keeps its network to itself.
 */

export type Fault =
  | { kind: "clean" }
  | { kind: "loss"; percent: number }
  | { kind: "delay"; ms: number }
  /** a narrow line with a second of queue: lag grows when it is full */
  | { kind: "slow"; mbit: number };

export type Lab = {
  /** The container's name. */
  box: string;
  relay: RelayPass;
  beat: string;
  files: string;
  fault(f: Fault): Promise<void>;
  /** Nothing comes down for `ms`, then the last fault again. */
  cut(ms: number): Promise<void>;
  /** The bytes of big files sent so far. */
  sent(): Promise<number>;
  down(): Promise<void>;
};

const run = promisify(execFile);
const docker = async (...args: string[]) => (await run("docker", args)).stdout.trim();

function rule(f: Fault) {
  switch (f.kind) {
    case "clean":
      return "tc qdisc del dev eth0 root 2>/dev/null || true";
    case "loss":
      return `tc qdisc replace dev eth0 root netem loss ${f.percent}% limit 100000`;
    case "delay":
      return `tc qdisc replace dev eth0 root netem delay ${f.ms}ms limit 100000`;
    case "slow":
      return `tc qdisc replace dev eth0 root tbf rate ${f.mbit}mbit burst ${Math.max(32, f.mbit * 10)}kbit latency 1000ms`;
  }
}

export const buildLab = () => docker("build", "-q", "-t", "wifi-lab", fileURLToPath(new URL(".", import.meta.url)));

/** Starts a line of its own under `name`, in place of one left over from a run that was stopped. */
export async function openLab(name: string, address = "127.0.0.1"): Promise<Lab> {
  const box = `wifi-lab-${name}`;
  const ports = ["8080/tcp", "8081/tcp", "3478/udp"];
  const publish = ports.flatMap((port) => ["-p", `${address}::${port}`]);
  const password = randomBytes(16).toString("hex");
  const settings = ["--cap-add", "NET_ADMIN", "-e", `LAB_PASSWORD=${password}`];
  for (let tries = 1; ; tries++) {
    await docker("rm", "-f", box).catch(() => {});
    try {
      await docker("run", "-d", "--rm", "--name", box, ...settings, ...publish, "wifi-lab");
      break;
    } catch (e) {
      // Docker without root can't see which ports other programs on this PC hold, and picks a taken one now and then
      if (tries === 5 || !/address already in use/.test(String(e))) throw e;
    }
  }
  const [filesAt, beatAt, relayAt] = await Promise.all(ports.map((port) => docker("port", box, port)));
  const [beat, files] = [`http://${beatAt}/beat.txt`, `http://${filesAt}`];
  const relay = { urls: [`turn:${relayAt}?transport=udp`], username: "lab", credential: password };
  const tc = (script: string) => docker("exec", box, "sh", "-c", script);
  let last: Fault = { kind: "clean" };

  for (
    let i = 0;
    !(await fetch(beat).then(
      (r) => r.ok,
      () => false,
    ));
    i++
  ) {
    if (i > 100) throw new Error(`${box} doesn't answer`);
    await new Promise((r) => setTimeout(r, 50));
  }
  // What desk.json says of the relay: only this side of the container knows its address. Written from here, not sent
  // over the network, where a phone's neighbours could send another.
  await docker("exec", "-e", `RELAY=${JSON.stringify(relay)}`, box, "sh", "-c", 'printf %s "$RELAY" > relay.json');

  return {
    box,
    relay: { ...relay, until: Date.now() + 86_400_000 },
    beat,
    files,
    async fault(f) {
      // a qdisc of another kind can't replace one in place
      await tc(`${rule({ kind: "clean" })}; ${rule(f)}`);
      last = f;
    },
    async cut(ms) {
      const clean = rule({ kind: "clean" });
      await tc(`${clean}; tc qdisc add dev eth0 root netem loss 100%; sleep ${ms / 1000}; ${clean}; ${rule(last)}`);
    },
    sent: async () => ((await (await fetch(`${files}/sent`)).json()) as { sent: number }).sent,
    down: async () => void (await docker("rm", "-f", box).catch(() => {})),
  };
}
