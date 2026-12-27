# Ultra-Clean Pulse Network Monitoring Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the network monitoring application into a premium speed test and reliability app with real-time SVG latency graphs, radial speed/latency gauges, and real-world impact scorecards (Gaming, Video Calls, 4K Streaming), while maintaining the rigorous core measurement engine.

**Architecture:** 
- Keep existing robust measurement engine (`witness/stakeout.ts`, `court/measure.ts`, `court/judge.ts`).
- Build dedicated visual components in `src/components/`:
  - `LatencyGraph.tsx`: Interactive SVG real-time pulse and latency graph with spike/drop highlights.
  - `RadialGauge.tsx`: Smooth animated gauge arc for Mbps download speed and ping.
  - `ImpactCards.tsx`: Real-world impact scorecards for Gaming, Calls, and Streaming with fine/risky/hopeless indicators.
  - `Header.tsx` & `VerdictDashboard.tsx`: Polished frosted-glass UI containers.
- Update `App.tsx` to orchestrate the new premium experience with smooth state transitions.

**Tech Stack:** React 19, TypeScript, Tailwind CSS 4, Vite, Vitest, Playwright.

**Spec:** [`docs/superpowers/specs/2026-12-26-network-monitoring-redesign-design.md`](../specs/2026-12-26-network-monitoring-redesign-design.md)

## Global Constraints
- No external heavy charting libraries (rely on clean, accessible custom SVG components for speed and zero bloat).
- Preserve all existing core test and judgment logic.
- Fully responsive across mobile and desktop.

## Review Focus
1. **Empty / Mistrial States:** Gracefully handle when no relay responds or when the user skips heavy download.
2. **SVG Graph Responsiveness:** Ensure the real-time latency SVG chart scales correctly across mobile screens without overflow.
3. **Impact Card Accessibility:** Proper aria attributes and color-blind friendly badges (fine = emerald, risky = amber, hopeless = rose).
4. **Live Sighting Feed:** Smooth real-time update during watch mode without jank.
5. **Speed Gauge Animation:** Graceful fallback and smooth rendering when speed test results arrive.

---

## Tasks

### Task 1: Create Latency & Pulse SVG Graph Component

**Files:**
- Create: `src/components/LatencyGraph.tsx`
- Test: `src/components/LatencyGraph.test.ts` (or unit test via Vitest)

**Interfaces:**
- Consumes: Array of `Sighting` objects or shot timestamps/lags during the watch phase.
- Produces: `LatencyGraph` React component rendering a 60fps responsive SVG line chart with gridlines and spike highlights.

- [ ] **Step 1: Write the test for latency graph calculations and path generation**

```typescript
import { describe, expect, it } from "vitest";
import { generatePath, formatPing } from "./LatencyGraph";

describe("LatencyGraph helpers", () => {
  it("formats ping correctly", () => {
    expect(formatPing(15.4)).toBe("15 ms");
    expect(formatPing(null)).toBe("—");
  });

  it("generates valid SVG path data", () => {
    const points = [{ x: 0, y: 50 }, { x: 100, y: 30 }];
    const path = generatePath(points, 200, 100);
    expect(path).toContain("M");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/LatencyGraph.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `src/components/LatencyGraph.tsx`**

```tsx
import type { Sighting } from "../witness/stakeout";

export function formatPing(ms: number | null): string {
  if (ms === null || isNaN(ms)) return "—";
  return `${Math.round(ms)} ms`;
}

export function generatePath(points: { x: number; y: number }[], width: number, height: number): string {
  if (points.length === 0) return `M 0 ${height}`;
  return points.reduce((acc, p, i) => `${acc} ${i === 0 ? "M" : "L"} ${p.x} ${p.y}`, "");
}

export function LatencyGraph({ sightings, durationMs = 60000 }: { sightings: Sighting[]; durationMs?: number }) {
  const width = 600;
  const height = 160;
  const padding = 20;

  // Extract valid ping readings from sightings
  const pings = sightings.map((s) => ({
    time: s.at,
    lag: s.lag ?? (s.packet ? s.packet.back !== null ? s.packet.back - s.packet.sent : null : null),
  }));

  const maxLag = Math.max(100, ...pings.map((p) => p.lag ?? 0), 150);
  const minTime = pings.length > 0 ? pings[0].time : 0;
  const maxTime = minTime + durationMs;

  const points = pings.map((p, i) => {
    const x = padding + ((i / Math.max(1, pings.length - 1)) * (width - padding * 2));
    const validLag = p.lag !== null ? Math.min(p.lag, maxLag) : maxLag / 2;
    const y = height - padding - ((validLag / maxLag) * (height - padding * 2));
    return { x, y, lag: p.lag };
  });

  const pathData = generatePath(points, width, height);

  return (
    <div className="w-full overflow-hidden rounded-xl border border-edge bg-bg/50 p-4 backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between text-xs text-dim">
        <span>Real-time Latency Pulse</span>
        <span>{pings.length > 0 ? `${Math.round((pings[pings.length - 1].time - minTime) / 1000)}s` : "Waiting..."}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
        {/* Grid lines */}
        <line x1={padding} y1={height / 4} x2={width - padding} y2={height / 4} stroke="currentColor" strokeOpacity={0.1} />
        <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="currentColor" strokeOpacity={0.1} />
        <line x1={padding} y1={(height * 3) / 4} x2={width - padding} y2={(height * 3) / 4} stroke="currentColor" strokeOpacity={0.1} />

        {/* Latency line */}
        {points.length > 1 && (
          <path d={pathData} fill="none" stroke="currentColor" strokeWidth={2} className="text-fg transition-all duration-300" />
        )}

        {/* Points */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={3}
            className={`${p.lag === null ? "fill-red-500" : "fill-fg"}`}
          />
        ))}
      </svg>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/LatencyGraph.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/LatencyGraph.tsx src/components/LatencyGraph.test.ts
git commit -m "feat: add LatencyGraph component with SVG pulse rendering"
```

---

### Task 2: Create Radial Speed & Metric Gauge Component

**Files:**
- Create: `src/components/RadialGauge.tsx`

**Interfaces:**
- Consumes: `value` (number | null), `label` (string), `units` (string), `max` (number).
- Produces: `RadialGauge` React component rendering a glowing SVG arc meter.

- [ ] **Step 1: Implement `src/components/RadialGauge.tsx`**

```tsx
export function RadialGauge({
  value,
  label,
  units,
  max = 1000,
  status = "fine",
}: {
  value: number | null;
  label: string;
  units: string;
  max?: number;
  status?: "fine" | "risky" | "hopeless";
}) {
  const radius = 60;
  const stroke = 8;
  const normalizedValue = value === null ? 0 : Math.min(value, max);
  const circumference = 2 * Math.PI * radius;
  // Semi-circle gauge (180 degrees)
  const strokeDashoffset = circumference - (normalizedValue / max) * (circumference / 2);

  const statusColor =
    status === "hopeless"
      ? "text-rose-500"
      : status === "risky"
        ? "text-amber-500"
        : "text-emerald-400";

  return (
    <div className="flex flex-col items-center rounded-xl border border-edge bg-bg/60 p-5 backdrop-blur-md transition-all hover:border-fg/40">
      <span className="text-xs font-medium uppercase tracking-wider text-dim">{label}</span>
      <div className="relative my-3 flex items-center justify-center">
        <svg width="140" height="80" viewBox="0 0 140 90" className="overflow-visible">
          {/* Background Arc */}
          <path
            d="M 10 80 A 60 60 0 0 1 130 80"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeOpacity={0.15}
            strokeLinecap="round"
          />
          {/* Value Arc */}
          <path
            d="M 10 80 A 60 60 0 0 1 130 80"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`${statusColor} transition-all duration-700 ease-out`}
          />
        </svg>
        <div className="absolute bottom-1 flex flex-col items-center">
          <span className="text-2xl font-bold tracking-tight">
            {value !== null ? (value < 10 ? value.toFixed(1) : Math.round(value)) : "—"}
          </span>
          <span className="text-[10px] text-dim">{units}</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/RadialGauge.tsx
git commit -m "feat: add RadialGauge component for speed and metrics"
```

---

### Task 3: Create Real-World Impact Scorecards Component

**Files:**
- Create: `src/components/ImpactCards.tsx`

**Interfaces:**
- Consumes: `judgment` object from `judge.ts` and `measures` object from `measure.ts`.
- Produces: `ImpactCards` React component showing gaming, video calls, and streaming readiness with icons and detailed reasoning.

- [ ] **Step 1: Implement `src/components/ImpactCards.tsx`**

```tsx
import type { Judgment, Level } from "../court/judge";
import type { Measures } from "../court/measure";

function Badge({ level }: { level: Level }) {
  const styles =
    level === "hopeless"
      ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
      : level === "risky"
        ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";

  const label = level === "hopeless" ? "Poor / High Impact" : level === "risky" ? "Noticeable Lag" : "Flawless";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function ImpactCards({ j, m }: { j: Judgment; m: Measures }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 w-full">
      {/* Gaming */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎮</span>
            <h3 className="font-semibold">Online Gaming</h3>
          </div>
          <Badge level={j.gaming} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.gaming === "fine"
            ? "Pings are rock solid. Competitive matches will feel responsive."
            : j.gaming === "risky"
              ? "Occasional ping spikes or packet drops may cause rubber-banding."
              : "High jitter or packet loss makes twitch games frustrating."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Latency Jumps</span>
          <span className="font-medium text-fg">{m.ambushes} detected</span>
        </div>
      </div>

      {/* Video Calls */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">📹</span>
            <h3 className="font-semibold">Video & Voice Calls</h3>
          </div>
          <Badge level={j.calls} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.calls === "fine"
            ? "Crystal clear audio and smooth HD video without stutter."
            : j.calls === "risky"
              ? "You may experience brief audio dropouts or pixelation."
              : "Frequent freezes or packet loss will disrupt meetings."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Jitter Variance</span>
          <span className="font-medium text-fg">{m.jitter !== null ? `${Math.round(m.jitter)} ms` : "—"}</span>
        </div>
      </div>

      {/* Streaming */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎬</span>
            <h3 className="font-semibold">4K Video Streaming</h3>
          </div>
          <Badge level={j.movies} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.movies === "fine"
            ? "Instant playback with zero buffering even on demanding 4K HDR streams."
            : j.movies === "risky"
              ? "1080p will stream fine, but 4K might experience initial buffering."
              : "Bandwidth or download stability is too restricted for smooth video."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Download Capacity</span>
          <span className="font-medium text-fg">{m.mbps !== null ? `${m.mbps.toFixed(0)} Mbps` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/ImpactCards.tsx
git commit -m "feat: add ImpactCards component for gaming, calls, and streaming"
```

---

### Task 4: Upgrade App.tsx with Premium Ultra-Clean Pulse Dashboard

**Files:**
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `LatencyGraph`, `RadialGauge`, `ImpactCards`, `stakeout`, `measure`, `judge`.
- Produces: Fully redesigned premium UI.

- [ ] **Step 1: Rewrite `src/App.tsx` to incorporate the new components and premium layout**

```tsx
import { useState } from "react";
import { APP } from "./app";
import { RadialGauge } from "./components/RadialGauge";
import { LatencyGraph } from "./components/LatencyGraph";
import { ImpactCards } from "./components/ImpactCards";
import { judge, type Judgment } from "./court/judge";
import { measure, type Measures } from "./court/measure";
import { Frame } from "./frame/Frame";
import type { Evidence } from "./witness/evidence";
import { stakeout, WATCH_MS, type Sighting } from "./witness/stakeout";
import { chargeText, clockText, noteText, usesText, VERDICT } from "./words";

type Case =
  | { step: "start" }
  | { step: "watch"; at: number | null }
  | { step: "verdict"; m: Measures; j: Judgment };

const NOTHING: Evidence = { packets: null, beats: [], stalls: [], pauses: [], quiet: [], load: null, ended: 0 };

const BUTTON_PRIMARY = "rounded-xl bg-fg text-bg font-semibold px-6 py-3 text-base transition-all hover:opacity-90 active:scale-95 shadow-lg shadow-fg/10 cursor-pointer";
const BUTTON_SECONDARY = "rounded-xl border border-edge px-4 py-2 text-sm text-dim hover:border-fg hover:text-fg transition-all cursor-pointer";

export function App() {
  const [now, setNow] = useState<Case>({ step: "start" });
  const [notes, setNotes] = useState<Sighting[]>([]);
  const [heavy, setHeavy] = useState(true);

  async function watch(heavy: boolean) {
    setHeavy(heavy);
    setNotes([]);
    setNow({ step: "watch", at: null });
    const evidence = await stakeout({
      heavy,
      onSighting: (s) => setNotes((all) => [...all, s]),
      onTime: (at) => setNow({ step: "watch", at }),
    }).catch((e: unknown) => {
      console.error(e);
      return NOTHING;
    });
    const m = measure(evidence);
    setNow({ step: "verdict", m, j: judge(m) });
  }

  const progressPercent = now.step === "watch" && now.at !== null ? Math.min(100, Math.round((now.at / WATCH_MS) * 100)) : 0;

  return (
    <Frame app={APP}>
      <div className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto px-4 py-4">
        {now.step === "start" && (
          <div className="flex flex-col items-center gap-6 py-12 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-edge bg-bg/40 px-3 py-1 text-xs text-dim backdrop-blur-md">
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
              Enterprise-Grade Network Diagnostics
            </div>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-tight text-fg max-w-xl">
              Is your connection truly ready for anything?
            </h2>
            <p className="text-dim text-base max-w-md">
              Test speed, stability, latency jitter, and real-world impact on gaming, video calls, and 4K streaming.
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-4 mt-4">
              <button type="button" className={BUTTON_PRIMARY} onClick={() => void watch(true)}>
                Start Network Pulse Check
              </button>
            </div>
            <div className="text-xs text-dim flex items-center gap-3 mt-2">
              <span>Takes ~60 seconds (up to 100MB)</span>
              <span>·</span>
              <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => void watch(false)}>
                Skip heavy download (Mobile Data mode)
              </button>
            </div>
          </div>
        )}

        {now.step === "watch" && (
          <div className="flex flex-col items-center gap-6 w-full py-8">
            <div className="flex flex-col items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight">Analyzing Network Pulse</h2>
              <p className="text-sm text-dim">
                {now.at === null ? "Initializing secure relay probes..." : `Testing progress: ${progressPercent}% (${Math.floor(now.at / 1000)}s / ${WATCH_MS / 1000}s)`}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full max-w-md h-1.5 rounded-full bg-edge overflow-hidden">
              <div className="h-full bg-fg transition-all duration-300 ease-out" style={{ width: `${progressPercent}%` }} />
            </div>

            {/* Live Latency Graph */}
            <div className="w-full max-w-2xl mt-4">
              <LatencyGraph sightings={notes} />
            </div>

            {/* Live Feed Stream */}
            <div className="w-full max-w-2xl rounded-xl border border-edge bg-bg/40 p-4 backdrop-blur-md text-left text-xs font-mono text-dim max-h-36 overflow-y-auto">
              <div className="mb-2 font-sans font-semibold text-fg">Live Event Log</div>
              {notes.length === 0 ? (
                <div>Awaiting telemetry packets...</div>
              ) : (
                notes.slice(-6).map((s, i) => (
                  <div key={i} className="py-0.5 border-b border-edge/30">
                    <span className="text-dim opacity-60">[{clockText(s.at)}]</span> {noteText(s)}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {now.step === "verdict" && <Verdict m={now.m} j={now.j} again={() => void watch(heavy)} />}
      </div>
    </Frame>
  );
}

function Verdict({ m, j, again }: { m: Measures; j: Judgment; again: () => void }) {
  const isHealthy = j.verdict === "not-guilty";
  const isMistrial = j.verdict === "mistrial";

  return (
    <div className="flex flex-col items-center gap-8 w-full py-6">
      {/* Top Banner */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-semibold ${
          isHealthy ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-amber-500/30 bg-amber-500/10 text-amber-400"
        }`}>
          <span className="size-2 rounded-full bg-current" />
          {VERDICT[j.verdict]}
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Network Diagnostic Report</h2>
        {j.far && <p className="text-xs text-amber-400">Note: Game servers are geographically distant (high baseline ping).</p>}
      </div>

      {isMistrial ? (
        <p className="text-dim">Nothing answered, so there is nothing to judge.</p>
      ) : (
        <>
          {/* Gauges Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
            <RadialGauge
              value={m.mbps}
              label="Download Speed"
              units="Mbps"
              max={1000}
              status={m.mbps !== null && m.mbps < 10 ? "hopeless" : m.mbps !== null && m.mbps < 50 ? "risky" : "fine"}
            />
            <RadialGauge
              value={m.lag}
              label="Median Latency"
              units="ms"
              max={200}
              status={m.lag !== null && m.lag > 100 ? "hopeless" : m.lag !== null && m.lag > 50 ? "risky" : "fine"}
            />
            <RadialGauge
              value={m.missing !== null ? m.missing * 100 : 0}
              label="Packet Loss"
              units="%"
              max={10}
              status={m.missing !== null && m.missing > 0.05 ? "hopeless" : m.missing !== null && m.missing > 0.01 ? "risky" : "fine"}
            />
            <RadialGauge
              value={m.jitter}
              label="Jitter Variance"
              units="ms"
              max={100}
              status={m.jitter !== null && m.jitter > 50 ? "hopeless" : m.jitter !== null && m.jitter > 20 ? "risky" : "fine"}
            />
          </div>

          {/* Real-World Impact Scorecards */}
          <div className="w-full flex flex-col gap-3">
            <h3 className="text-left text-sm font-semibold tracking-wide text-dim uppercase">Real-World Application Impact</h3>
            <ImpactCards j={j} m={m} />
          </div>

          {/* Charges & Details */}
          {j.charges.length > 0 && (
            <div className="w-full rounded-xl border border-edge bg-bg/40 p-5 text-left backdrop-blur-md">
              <h3 className="font-semibold mb-3 text-sm text-dim uppercase tracking-wider">Detected Anomalies & Charges</h3>
              <ul className="flex flex-col gap-2">
                {j.charges.map(({ crime }) => (
                  <li key={crime} className="text-sm flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">⚠️</span>
                    <span>{chargeText(crime, m)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {/* Action Buttons */}
      <div className="flex items-center gap-4 pt-4">
        <button type="button" className={BUTTON_PRIMARY} onClick={again}>
          Test Again
        </button>
        <button type="button" className={BUTTON_SECONDARY} onClick={() => window.print()}>
          Export Report
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run build and type check to verify everything compiles cleanly**

Run: `pnpm check`
Expected: PASS with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: upgrade App.tsx with premium pulse dashboard, gauges, and impact scorecards"
```

---

### Task 5: Verify Tests and End-to-End Suite

**Files:**
- Test existing test suite via Vitest and Playwright.

- [ ] **Step 1: Run vitest unit tests**

Run: `pnpm vitest run`
Expected: All unit tests pass successfully.

- [ ] **Step 2: Run build**

Run: `pnpm build`
Expected: Successful production build without TypeScript or bundling errors.

- [ ] **Step 3: Final Commit**

```bash
git add docs/superpowers/plans/2026-12-26-network-monitoring-redesign-plan.md
git commit -m "docs: add implementation plan for ultra-clean pulse network monitoring dashboard"
```
