import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "./fixture";

async function askMs(url: string) {
  const from = performance.now();
  await (await fetch(url)).text();
  return performance.now() - from;
}

async function medianMs(url: string) {
  const all: number[] = [];
  for (let i = 0; i < 20; i++) all.push(await askMs(url));
  return all.sort((a, b) => a - b)[10];
}

async function longestMs(url: string, forMs: number) {
  const until = performance.now() + forMs;
  let longest = 0;
  while (performance.now() < until) longest = Math.max(longest, await askMs(url));
  return longest;
}

test("the line does what it is told", async ({ lab }) => {
  await lab.fault({ kind: "clean" });
  expect(await medianMs(lab.beat)).toBeLessThan(10);

  await lab.fault({ kind: "delay", ms: 100 });
  expect(await medianMs(lab.beat)).toBeGreaterThan(95);

  await lab.fault({ kind: "clean" });
  const [longest] = await Promise.all([longestMs(lab.beat, 4000), lab.cut(2000)]);
  expect(longest).toBeGreaterThan(1900);
});

test("a narrow line is as narrow as it says, and counts what it sent", async ({ lab }) => {
  await lab.fault({ kind: "slow", mbit: 80 });
  const before = await lab.sent();
  const from = performance.now();
  const bytes = (await (await fetch(`${lab.files}/load-1.bin`)).arrayBuffer()).byteLength;
  const mbit = (bytes * 8) / 1000 / (performance.now() - from);
  expect(bytes).toBe(26_214_400);
  expect(mbit).toBeGreaterThan(60);
  expect(mbit).toBeLessThan(85);
  expect((await lab.sent()) - before).toBeGreaterThanOrEqual(bytes);
});

test("on a home network, nobody else can use the relay or change what the page is told", async ({ lab }) => {
  // a password of its own each run
  expect(lab.relay.credential).toMatch(/^[0-9a-f]{32}$/);

  // with the password, the relay still reaches nothing but itself: here, the container's gateway is refused
  const client =
    "turnutils_uclient -u lab -w $LAB_PASSWORD -e $(ip route | awk '/default/ {print $3}') -n 1 -m 1 $(hostname -i)";
  const { stdout, stderr } = await promisify(execFile)("docker", [
    "exec",
    lab.box,
    "timeout",
    "4",
    "sh",
    "-c",
    client,
  ]).catch((e: { stdout: string; stderr: string }) => e);
  expect(stdout + stderr).toMatch(/403/);

  const before = await (await fetch(`${lab.files}/desk.json`)).json();
  expect(before.relay.urls).toEqual(lab.relay.urls);
  await fetch(`${lab.files}/desk`, { method: "PUT", body: '{"urls":["turn:elsewhere"]}' });
  expect((await (await fetch(`${lab.files}/desk.json`)).json()).relay.urls).toEqual(lab.relay.urls);
});
