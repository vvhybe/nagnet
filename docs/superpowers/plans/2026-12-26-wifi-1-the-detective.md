# wifi, part 1: the detective. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page that watches a connection for 60 seconds with two witnesses and gives a verdict that is right, in plain text and without its final look.

**Architecture:** The witnesses (`src/witness/`) turn the network into one list of timed shots, the *evidence*. The court (`src/court/`) turns evidence into measures, charges and a verdict with pure functions, and the live notes come from the same functions, so the notes and the verdict cannot disagree. A container on the developer's PC (`lab/`) is a line whose faults are known, and every claim is checked against it. A scheduled Cloudflare job (`desk/`) publishes the relay's passwords.

**Tech Stack:** Vite 8, React 19, TypeScript 5.9, Tailwind 4, pnpm 10.33.2, Node 24.12.0; Vitest 5 and Playwright 1.65; WebRTC data channels; Docker with coturn and `tc netem` for the lab; one Cloudflare Worker with a cron trigger and an R2 bucket.

**Spec:** `docs/superpowers/specs/2026-12-26-wifi-design.md`, approved by the owner on 2026-12-26.

**Not in this plan.** Part 2, planned after the trial passes and the owner has picked a look from mockups: the jokes, the one thing to try, the evidence explained, the final screens, the card and sharing, the test beside the router, keep watching and its report, the kept case, README, icons and social card, the page's weight, the limits set on real connections, launch.

## Global Constraints

- **Every number shown is measured.** What was not judged is absent, never zero and never guessed.
- English only. No trackers, cookies or accounts. Nothing about the visitor leaves the browser.
- 20 packets a second; light watch 4 times a second, 10 during the download. A packet not back after 3,000 ms is missing.
- The download stops at 8 seconds or 100 MB (100,000,000 bytes); 25 MB when the browser reports mobile data or data saving. The page promises "Up to 100 MB", so a download that starts over spends what is left of the same budget.
- Relay: forced (`iceTransportPolicy: "relay"`), UDP addresses only. Connecting takes 5 seconds at most.
- Everything a verdict needs, workers included, is loaded before the watch starts.
- Conventions of the sibling apps in `/home/whybe/projects/vvhybe.app`: copy their configuration files, comment style and `src/frame/` as they are (`src/frame/` from `vvhybe-tv`). `pnpm check` passes at every commit.
- **Commits:** as `vvhybe <95445743+vvhybe@users.noreply.github.com>`, set in the repository before the first one. Conventional messages, each ending with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- No push, no GitHub repository, no deploy, nothing created in Cloudflare without the owner's OK.

## Review Focus

1. The phone locks or the tab is hidden in the middle of the download: it starts over, and the total still stays under the budget. (Task 9)
2. The connection dies halfway and never returns: a verdict still comes, GUILTY ON ALL COUNTS. (Task 9)
3. After a phone wakes, WebRTC stays dead while the web works: real packets are dismissed, and there is no false freeze or missing packet. (Task 7)
4. A slow phone whose page stalls for 100 to 1,500 ms on a perfect line: NOT GUILTY. (Task 7)
5. `desk.json` is missing, broken or out of date: the light watch works alone, and the page shows no error. (Task 9)

## Files

```
wifi/
  src/frame/            from vvhybe-tv, unchanged
  src/app.ts            name, address, icon
  src/App.tsx           the plain page: start, notes, verdict as text
  src/witness/evidence.ts     the types both sides share
  src/witness/clock.ts        watched time: stops while the page is hidden
  src/witness/packets.ts      real packets through the relay
  src/witness/beats.ts        light watch; beats.worker.ts does the asking
  src/witness/stalls.ts       when the page itself was busy; pulse.worker.ts ticks
  src/witness/download.ts     the heavy download
  src/witness/desk.ts         reads desk.json
  src/witness/stakeout.ts     the 60 seconds: runs the witnesses, returns evidence
  src/court/measure.ts        evidence to measures
  src/court/judge.ts          measures to charges, verdict, activities
  lab/                        Dockerfile, serve.mjs, lab.ts (the faults)
  tests/lab/                  the trial, against the lab
  tests/e2e/                  the built page, no lab needed
  desk/                       the scheduled job: wrangler.jsonc, src/index.ts
```

---

### Task 1: The project

**Files:** Create the repository in `wifi/` (it already holds `docs/`), configuration copied from `UniversalAge`, `src/frame/` from `vvhybe-tv`, `src/app.ts`, `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `index.html`, `public/_headers`, `public/beat.txt`, `public/icon-192.png` (a plain placeholder), `LICENSE` (2026), `.github/workflows/ci.yml`, `tests/e2e/frame.spec.ts`.

**Interfaces:** Produces `APP: AppInfo` with `name: "wifi"`, `line: "Watches your wifi for a minute, then judges it."`, `built: "2026-12"`, `repo: "https://github.com/vvhybe/wifi"`, `original: false`, `url: "https://wifi.vvhybe.app"`.

- [ ] **Step 1:** `git init -b main`, set the commit identity, commit `docs/` first: `docs: the design and the first plan`.
- [ ] **Step 2:** Copy the configuration. `package.json`: name `wifi`, version `0.1.0`, the siblings' scripts, preview on port **4180**. `playwright.config.ts` uses the same port.
- [ ] **Step 3: Write the failing test**, `tests/e2e/frame.spec.ts`

```ts
test("the page names itself and offers one button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("wifi");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Is your wifi guilty?");
  await expect(page.getByRole("button", { name: "Watch my wifi" })).toBeEnabled();
  await expect(page.getByText("Takes a minute. Uses up to 100 MB.")).toBeVisible();
  await expect(page.getByRole("contentinfo")).not.toContainText("the original");
});
test("the light watch's file is tiny and never cached", async ({ request }) => {
  const res = await request.get("/beat.txt");
  expect(res.status()).toBe(200);
  expect((await res.body()).length).toBeLessThanOrEqual(2);
});
```

- [ ] **Step 4:** Run `pnpm build && pnpm exec playwright test`. Expected: FAIL, no such heading.
- [ ] **Step 5:** Build the page: `Frame`, the heading, the button (it does nothing yet), the line under it. In `public/_headers`, add `Cache-Control: no-store` for `/beat.txt` to the siblings' three headers.
- [ ] **Step 6:** Run `pnpm check && pnpm build && pnpm test`. Expected: PASS. Commit: `feat: the page, in the family's frame`.

### Task 2: A line with known faults

**Files:** Create `src/witness/evidence.ts`, `lab/Dockerfile`, `lab/serve.mjs`, `lab/lab.ts`, `tests/lab/lab.spec.ts`, `playwright.lab.config.ts`, `.env.lab`. Modify `package.json` (scripts `lab`, `trial`).

**Interfaces:** Produces:

```ts
// src/witness/evidence.ts
export type RelayPass = { urls: string[]; username: string; credential: string; until: number }; // until: epoch ms
// lab/lab.ts
export type Fault =
  | { kind: "clean" }
  | { kind: "loss"; percent: number }
  | { kind: "delay"; ms: number }
  | { kind: "slow"; mbit: number }; // a narrow line with a long queue: lag grows when it is full
export async function up(): Promise<void>; // builds and starts the container, waits until it answers
export async function down(): Promise<void>;
export async function fault(f: Fault): Promise<void>;
export async function cut(ms: number): Promise<void>; // 100% loss for ms, then the last fault again
export const LAB: { relay: RelayPass; beat: string; files: string };
```

The container (`node:24-slim` with `coturn` and `iproute2`, `--cap-add NET_ADMIN`) runs coturn on 3478/udp with one fixed user, the tiny file on port 8081, and on port 8080 `desk.json` and `load-1.bin` to `load-4.bin` (25 MiB of random bytes each, made at image build). Both servers allow any origin and forbid caching. Two ports, because browsers open six connections at most to one address.

Faults go on the container's outgoing side only (`tc qdisc replace dev eth0 root …`). A packet crosses that side once, on its way down, so the loss set is the loss a perfect witness reads. `slow` is `tbf rate <n>mbit latency 1000ms`, with a burst of 32 kbit or 10 kbit for each Mbit, whichever is larger. `serve.mjs` counts the bytes it sends and tells them at `/sent`.

- [ ] **Step 1: Write the failing test**, `tests/lab/lab.spec.ts`: ask for `LAB.beat` 20 times under each fault.

```ts
test("the line does what it is told", async () => {
  await fault({ kind: "clean" });
  expect(await medianMs(LAB.beat)).toBeLessThan(10);
  await fault({ kind: "delay", ms: 100 });
  expect(await medianMs(LAB.beat)).toBeGreaterThan(95);
  await fault({ kind: "clean" });
  const [longest] = await Promise.all([longestMs(LAB.beat, 4000), cut(2000)]);
  expect(longest).toBeGreaterThan(1900);
});
```

- [ ] **Step 2:** Run `pnpm trial lab.spec.ts`. Expected: FAIL, no module `lab.ts`.
- [ ] **Step 3:** Write the container and `lab.ts`. `playwright.lab.config.ts` starts the container and `vite --mode lab` (so pages can import source modules), runs one worker, and has the projects `chromium` and `firefox`. `.env.lab` sets `VITE_BEAT` and `VITE_FILES` to the lab's two addresses.
- [ ] **Step 4:** Run it again. Expected: PASS. Commit: `test: a line with known faults`.

### Task 3: Real packets, and the trial

**Files:** Create `src/witness/packets.ts`, `src/witness/packets.test.ts`, `tests/lab/packets.spec.ts`. Modify `src/witness/evidence.ts`.

**Interfaces:** Consumes `RelayPass`, `LAB`, `fault`, `cut`. Produces:

```ts
// evidence.ts. All times are milliseconds of watched time.
export type Shot = { sent: number; back: number | null }; // null: never came back
export type Span = { from: number; to: number };

// packets.ts
export type PacketWitness = {
  start(): void;
  stop(): void; // stops sending; arrivals still count
  shots(): Shot[]; // a packet still on its way has back: null
  close(): void;
};
export function udpOnly(urls: string[]): string[];
/** Null when the relay cannot be reached over UDP within connectMs (5000). Never throws. */
export function callPackets(pass: RelayPass, clock: () => number, connectMs?: number): Promise<PacketWitness | null>;
```

- [ ] **Step 1: Write the failing unit test.** `udpOnly` given Cloudflare's eight addresses keeps exactly `turn:turn.cloudflare.com:3478?transport=udp` and `turn:turn.cloudflare.com:443?transport=udp`.
- [ ] **Step 2:** Run `pnpm exec vitest run`. Expected: FAIL. Write `udpOnly`. Run again. Expected: PASS.
- [ ] **Step 3: Write the trial**, `tests/lab/packets.spec.ts`. Each run imports `packets.ts` in the page, sends for 50 s and waits 3 s. The ten runs are ten pages at once. The pages connect on a clean line and the fault comes just before they start sending.

```ts
const share = (s: Shot[]) => s.filter((x) => x.back === null).length / s.length;
const lags = (s: Shot[]) => s.flatMap((x) => (x.back === null ? [] : [x.back - x.sent]));

test("a clean line reads clean", async () => {
  const [shots] = await runs(1, { kind: "clean" });
  expect(shots.length).toBeGreaterThan(950);
  expect(share(shots)).toBe(0);
  expect(Math.max(...lags(shots))).toBeLessThan(100);
});
test("3% loss reads 2.5 to 3.5%, and as loss only", async () => {
  const ten = await runs(10, { kind: "loss", percent: 3 });
  expect(mean(ten.map(share))).toBeGreaterThan(0.025);
  expect(mean(ten.map(share))).toBeLessThan(0.035);
  for (const shots of ten) expect(longestSilence(shots)).toBeLessThan(500); // a lost packet must not hold up the next
});
test("100 ms of delay reads 100 ms", async () => {
  const [shots] = await runs(1, { kind: "delay", ms: 100 });
  expect(median(lags(shots))).toBeGreaterThan(95);
  expect(median(lags(shots))).toBeLessThan(115);
});
test("a cut of 2 s reads as one silence of about 2 s", async () => {
  const [shots] = await runs(1, { kind: "clean" }, { cutAt: 20_000, cutMs: 2000 });
  expect(silences(shots, 1000)).toHaveLength(1);
  expect(longestSilence(shots)).toBeGreaterThan(1900);
  expect(longestSilence(shots)).toBeLessThan(2600);
});
test("no relay: null within the time allowed, and no error", async () => {
  expect(await callIn(page, { ...LAB.relay, urls: ["turn:127.0.0.1:9?transport=udp"] })).toEqual({ witness: null, under: 5500 });
});
```

- [ ] **Step 4:** Run `pnpm trial packets.spec.ts`. Expected: FAIL.
- [ ] **Step 5: Implement `callPackets`.** Two `RTCPeerConnection`s in the page, each with the relay's UDP addresses and `iceTransportPolicy: "relay"`, passing each other their descriptions and candidates directly. The channel is `{ ordered: false, maxRetransmits: 0 }`. A packet is 100 bytes, the first four its number; send times stay in an array on the page. When open, read `getStats()`: unless the chosen local candidate is of type `relay` with `relayProtocol` `udp`, close and return null.
- [ ] **Step 6:** Run the trial in both browsers. Expected: PASS. Commit: `feat: real packets, proved on a line with known faults`.
- [ ] **Step 7: GATE.** Give the owner the numbers read against the numbers set, per browser. If any test fails and the cause is not a mistake of ours, stop here: the spec says to talk before going on.

### Task 4: The light watch

**Files:** Create `src/witness/beats.ts`, `src/witness/beats.worker.ts`, `tests/lab/beats.spec.ts`.

**Interfaces:** Produces:

```ts
export type BeatWitness = {
  start(): void;
  every(ms: number): void; // 250, and 100 during the download
  stop(): void;
  shots(): Shot[];
  close(): void;
};
export function sendBeats(url: string, clock: () => number): BeatWitness;
```

- [ ] **Step 1: Write the failing tests** on the lab, in both browsers: clean for 10 s gives 36 to 41 shots, all back, median under 20 ms; `delay 100` gives a median between 95 and 130; a cut of 2,000 ms gives exactly one silence of 1,000 ms or more, between 1,900 and 4,500 ms (the web's own recovery adds to it); blocking the page's main thread for 1,000 ms leaves no silence over 500 ms.
- [ ] **Step 2:** Run `pnpm trial beats.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** The worker is created with the page, before the start. It asks on schedule whether or not earlier answers are back, 12 open at most, with `cache: "no-store"`; after 5,000 ms it gives a request up and `back` stays null. The first 4 answers are dropped. The worker stamps in epoch time (`performance.timeOrigin + performance.now()`); `beats.ts` converts to watched time.
- [ ] **Step 4:** Run again. Expected: PASS. Commit: `feat: the light watch`.

### Task 5: Watched time, and a busy page

**Files:** Create `src/witness/clock.ts`, `src/witness/clock.test.ts`, `src/witness/stalls.ts`, `src/witness/pulse.worker.ts`, `tests/lab/stalls.spec.ts`.

**Interfaces:** Produces:

```ts
export type WatchClock = {
  time(): number; // watched ms since start(); stands still while hidden, and for 1,000 ms after coming back
  start(): void;
  watching(): boolean;
  pauses(): number[]; // watched times at which it stopped
  onPause(f: () => void): void;
  onResume(f: () => void): void;
};
export function createClock(now: () => number, page: Pick<Document, "visibilityState" | "addEventListener">): WatchClock;
/** Shots whose way there and back crosses a pause are not evidence. */
export function withoutPauses(shots: Shot[], pauses: number[]): Shot[];

export function watchStalls(clock: () => number): { spans(): Span[]; close(): void };
```

- [ ] **Step 1: Write the failing tests.** Clock, with a fake `now` and page: hidden from 10,000 to 70,000 real ms, `time()` at 80,000 is 19,000. `withoutPauses([{sent: 900, back: 1100}, {sent: 1200, back: 1250}], [1000])` keeps the second only. A shot with `back: null` sent less than 3,000 ms before a pause is dropped.
- [ ] **Step 2: Stalls, in the lab browser:** blocking the main thread for 150 ms gives one span between 100 and 200 ms long; 5 idle seconds give none.
- [ ] **Step 3:** Run both. Expected: FAIL. Implement. The pulse worker ticks every 50 ms with its own time; lateness is measured against the smallest seen so far, since the two clocks can differ; over 30 ms late is a stall, from the tick's time to its arrival.
- [ ] **Step 4:** Run again. Expected: PASS. Commit: `feat: watched time, and the page's own stalls`.

### Task 6: The heavy download

**Files:** Create `src/witness/download.ts`, `src/witness/download.test.ts`, `tests/lab/download.spec.ts`.

**Interfaces:** Produces:

```ts
export type Load = { span: Span; bytes: number; mbps: number }; // span: first byte to last
export function budget(connection?: { type?: string; saveData?: boolean }): number; // 100_000_000 or 25_000_000
/** Null when nothing arrived. `spent` reports bytes as they come, so a second try can be given what is left. */
export function download(
  urls: string[],
  opts: { maxMs: number; maxBytes: number; clock: () => number; signal: AbortSignal; spent: (bytes: number) => void },
): Promise<Load | null>;
```

- [ ] **Step 1: Write the failing tests.** `budget()` and `budget({ type: "wifi" })` are 100,000,000; `{ type: "cellular" }` and `{ saveData: true }` are 25,000,000. On the lab: `slow 20` stops between 7,900 and 8,500 ms and reads 17 to 21 Mbps; `clean` stops at the budget, at most 1 MB over it; aborting after 1 s resolves within 200 ms.
- [ ] **Step 2:** Run. Expected: FAIL. Implement: all files at once, read as streams, `cache: "no-store"` and `credentials: "omit"` (browsers keep such requests on a connection apart from the light watch's). `mbps` leaves out the first 500 ms when the span is 1,500 ms or longer.
- [ ] **Step 3:** Run again. Expected: PASS. Commit: `feat: the heavy download`.

### Task 7: The court measures

**Files:** Create `src/court/measure.ts`, `src/court/measure.test.ts`, `src/court/fixtures.ts`. Modify `src/witness/evidence.ts`.

**Interfaces:** Produces:

```ts
// evidence.ts
export type Evidence = {
  packets: Shot[] | null; // null: the relay was never reached
  beats: Shot[];
  stalls: Span[];
  quiet: Span[];
  load: Load | null;
  ended: number;
};
// measure.ts
export type Measures = {
  witnesses: "both" | "beats" | "none";
  lag: number | null; // the usual lag: median, quiet
  freezes: Span[];
  missing: number | null; // 0 to 1; null: not judged
  ambushes: number;
  jitter: number | null; // null: not judged
  panic: { usual: number; loaded: number; silent: boolean } | null; // null: not judged
  mbps: number | null;
};
export function measure(e: Evidence): Measures;
// fixtures.ts: a perfect 60 s, both witnesses, no download, quiet throughout; and ways to spoil it
export function line(o?: { lag?: number; beatLag?: number; packets?: boolean }): Evidence;
```

Rules, beyond the spec's:

- A silence is the time between two arrivals next to each other, or from the last one to `ended`, less any stall inside it.
- With both witnesses, a freeze is a packet silence of 1,000 ms or more that a beat silence of 900 ms or more overlaps; its length is the packets'. With beats alone, a beat silence of 1,000 ms or more.
- Freezes count only the part of a silence that lies in the quiet stretches; what lies in the download is panic.
- Shots sent inside a freeze, inside a silence only the relay had, or touching a stall are left out of lag, jitter and ambushes; the first two also out of `missing`.
- `witnesses` is `none` when packets are absent or dismissed and fewer than 20 beats came back.
- `panic.silent`: a silence of 1,000 ms or more during the download, seen by every witness present.

- [ ] **Step 1: Write the failing tests**, one per line, each on `line()` spoiled in one way:

| Evidence | Expected |
| --- | --- |
| perfect, lag 20 | both, lag 20, no freezes, missing 0, ambushes 0, jitter 0 |
| 4 in 100 quiet packets lost, scattered | missing 0.04, no freezes, ambushes 0 |
| both silent 12,000 to 14,000 | one freeze of 2,000 (± 50), missing 0 |
| only the relay silent for 2,000, once | both, no freezes, missing 0 |
| only the relay silent for 2,000, twice | beats, missing null, jitter null |
| the relay silent from 20,000 to the end, beats fine | beats, no freezes, missing null |
| packets 60% lost, beats clean | beats, missing null |
| both silent from 30,000 to the end | one freeze of 30,000 |
| the same, with a download from 25,000 to 33,000 | one freeze of 25,000, panic silent |
| three packets at +150 ms within 400 ms | ambushes 1 |
| beats alone, one beat at +150 ms, another at +250 ms | ambushes 1 |
| every stall from 100 to 1,500 ms, arrivals held until it ends | no freezes, missing 0, ambushes 0 |
| download: loaded lag 640, usual 18 | panic 18, 640, not silent |
| download: no packet came back | panic loaded 3,000 |
| download of 400 ms, or with 4 answers | panic null |
| no download | panic null, mbps null |
| 10 beats back, no packets | none |

- [ ] **Step 2:** Run `pnpm exec vitest run src/court`. Expected: FAIL. Implement `measure`. Run again. Expected: PASS.
- [ ] **Step 3:** Commit: `feat: the court measures the evidence`.

### Task 8: The charges and the verdict

**Files:** Create `src/court/judge.ts`, `src/court/judge.test.ts`.

**Interfaces:** Consumes `Measures`. Produces:

```ts
export type Crime = "freezing" | "packets" | "ambush" | "panic" | "moods";
export type Charge = { crime: Crime; grade: "minor" | "serious" };
export type Verdict = "not-guilty" | "suspicious" | "guilty" | "all-counts" | "mistrial";
export type Level = "fine" | "risky" | "hopeless";
export type Judgment = {
  verdict: Verdict;
  charges: Charge[]; // worst first: serious before minor, then in the order of Crime
  gaming: Level;
  calls: Level;
  movies: Level;
  far: boolean; // the usual lag is 100 ms or more
};
export function judge(m: Measures): Judgment;
```

- [ ] **Step 1: Write the failing tests.** Both sides of every limit in the spec's charges table (0.99% and 1%, 4.99% and 5%, and so on), and:

| Measures | Expected |
| --- | --- |
| nothing wrong, lag 180 | not-guilty, `far`, gaming risky |
| one minor; two minor | suspicious |
| three minor; one serious | guilty |
| three serious; or freezes adding up to 10,000 ms | all-counts |
| `witnesses: "none"` | mistrial, no charges |
| a freeze of 5,000 ms, alone | freezing, serious |
| `panic.silent` with loaded 60 | panic, serious |

- [ ] **Step 2:** Activities, in the same file. Gaming follows freezing, packets, ambush and panic; calls follow freezing, packets, moods and panic: hopeless with a serious one, risky with a minor one, else fine. `far` makes a fine gaming risky. Movies: hopeless when freezes add up to 10,000 ms or `mbps` is under 2; risky with a freeze of 5,000 ms or `mbps` under 5; else fine.
- [ ] **Step 3:** Run. Expected: FAIL. Implement. Run again. Expected: PASS. Commit: `feat: the charges and the verdict`.

### Task 9: The stakeout, on a plain page

**Files:** Create `src/witness/desk.ts`, `src/witness/desk.test.ts`, `src/witness/stakeout.ts`, `tests/lab/stakeout.spec.ts`, `tests/e2e/watch.spec.ts`. Modify `src/App.tsx`.

**Interfaces:** Consumes everything above. Produces:

```ts
export type Desk = { relay: RelayPass | null; download: boolean };
/** Never throws. A file missing or malformed: relay null, download false. `until` under 120,000 ms away: relay null, download as the file says. */
export function readDesk(url: string, now: number): Promise<Desk>;

export type Sighting =
  | { at: number; kind: "start" | "load" }
  | { at: number; kind: "freeze"; ms: number }
  | { at: number; kind: "panic"; usual: number; loaded: number };
export function stakeout(o: { heavy: boolean; onSighting: (s: Sighting) => void; onTime: (ms: number) => void }): Promise<Evidence>;
```

The clock runs 0 to 60,000. With the download: quiet 0 to 25,000 and 35,000 to 60,000, download from 25,000, `maxMs` 8,000. Without it: quiet throughout. A pause during the download aborts it, and it starts over on return with what is left of the budget. After 60,000 it waits up to 3,000 ms for packets still on their way. Sightings come from running `measure` on the evidence so far every 500 ms; a freeze is told once, when it is over. A screen wake lock is asked for where the browser has one.

- [ ] **Step 1: Write the failing unit tests** for `readDesk`: good file; 404; broken JSON; `until` 119,000 ms away; `download: false`.
- [ ] **Step 2: Write the failing lab tests**, on the real page. Each presses the button and reads the verdict as text. Faults are set before the press, cuts at their second. Playwright cannot hide a page, so the test overrides `document.visibilityState` and fires `visibilitychange`.

| Line | Expected |
| --- | --- |
| clean | NOT GUILTY, no charges |
| 8% loss | GUILTY, packets, between 6 and 10% |
| cut of 1,500 ms at 10 s and at 45 s | SUSPICIOUS, two freezes, and two freeze notes |
| `slow 10` | GUILTY, panic; speed 8 to 11 Mbps |
| cut at 30 s, never restored | GUILTY ON ALL COUNTS, within 65 s of pressing |
| `slow 100`, page hidden from 27 to 32 s | 60 watched seconds, no freeze, no missing packet; the lab sent 120 MB at most (the budget, and what was on its way when the first try stopped) |
| clean, "Skip the heavy download" | no request for `load-*.bin`; no speed, no panic |

- [ ] **Step 3: Write the failing e2e tests** on the build, with `desk.json` answered 404 and `beat.txt` served normally: NOT GUILTY by the light watch alone, and the words "packets" and "Mbps" nowhere on the page. A second test aborts every `beat.txt`: "MISTRIAL" and a "Try again" button.
- [ ] **Step 4:** Run all three. Expected: FAIL. Implement `readDesk`, `stakeout` and the page: the button, "On mobile data? Skip the heavy download" as a second button, the seconds, the notes in an `aria-live="polite"` list, then verdict, charges with their numbers, activities and speed as plain text. No jokes and no styling beyond the frame.
- [ ] **Step 5:** Run all again, and `pnpm check`. Expected: PASS. Commit: `feat: sixty seconds, two witnesses, one verdict`.

### Task 10: The desk

**Files:** Create `desk/wrangler.jsonc`, `desk/src/index.ts`, `desk/src/index.test.ts`, `desk/README.md` (what the owner creates, and where each secret goes). Modify `package.json`, `vite.config.ts` (test include), `.env.production` (`VITE_FILES=https://wifi-files.vvhybe.app`).

**Interfaces:** Produces `desk.json`, as `Desk` in Task 9 reads it.

```ts
export type Env = { FILES: R2Bucket; ACCOUNT_ID: string; TURN_KEY_ID: string; TURN_KEY_API_TOKEN: string; ANALYTICS_TOKEN: string };
export const RELAY_LIMIT = 800e9; // bytes a month: 80% of the free 1,000 GB
export const READS_LIMIT = 8e6; // reads a month: 80% of the free 10 million
export function run(env: Env, now: Date, fetch: typeof globalThis.fetch): Promise<void>;
```

Each run (`*/10 * * * *`):

1. Reads this month's use from `https://api.cloudflare.com/client/v4/graphql`: `callsTurnUsageAdaptiveGroups { sum { egressBytes } }` and `r2OperationsAdaptiveGroups { sum { requests } }`, all kinds of request counted as reads.
2. If the relay is under its limit, asks `https://rtc.live.cloudflare.com/v1/turn/keys/$TURN_KEY_ID/credentials/generate-ice-servers` for a password with `{"ttl": 1200}`. If not, revokes the one in the current `desk.json`.
3. Writes `desk.json` with `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing tests**, with a fake bucket and `fetch`: under both limits, a relay with `until` 1,200,000 ms ahead and only addresses that `udpOnly` keeps, `download: true`; egress at 800e9, relay null and one revoke; reads at 8e6, `download: false`; **use cannot be read, relay null and `download: false`** (when unsure, spend nothing); the password request fails, relay null, `download` unchanged; no secret ever in the written file.
- [ ] **Step 2:** Run. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 3:** Commit: `feat: the desk, which publishes the relay's passwords`. Do not deploy.

### Task 11: The trial, second half (needs the owner)

**Files:** Create `docs/trial.md`: what was set, what was read, on what. Modify `package.json` (script `trial:phone`).

- [ ] **Step 1: The iPhone.** `pnpm trial:phone` serves the page and the lab on the PC's address in the home network. On the iPhone, on wifi, in Safari: clean, 8% loss, two cuts of 1,500 ms, and locking the screen for 10 s in the middle. Expected: as in Task 9's table; after the lock, no freeze and no missing packets.
- [ ] **Step 2: Cloudflare's relay.** With the owner's OK: the owner makes the relay key, the bucket and the analytics token; the desk is deployed. From the PC, ten runs on the clean wired line: missing under 0.5% on average, no freezes. Then 50 pages at once on the one shared password: all connect. If they do not, stop: the desk's design depends on it.
- [ ] **Step 3: Both witnesses under load**, on Cloudflare: the light watch's loaded lag within 30% of the packets'. If it is far higher, the download shares its connection and must move to another address.
- [ ] **Step 4:** Write `docs/trial.md`, commit: `docs: what the trial read`. Show it to the owner. Part 2 is planned from here.
