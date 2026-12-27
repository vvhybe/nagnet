# Design Spec: Ultra-Clean Pulse Network Monitoring Dashboard

## 1. Intent & Purpose
The goal is to elevate the network monitoring app from a basic text-based UI into a premium, world-class network testing, reliability, and speed dashboard. Inspired by modern designs like Google Fiber Speedtest and Cloudflare Radar, this redesigned UI will provide real-time interactive graphs, visual impact gauges (Gaming, Video Calls, 4K Streaming), and an intuitive, elegant experience.

---

## 2. Key Goals & Non-Goals

### Goals
1. **Interactive Real-Time Visualizations:**
   - Smooth 60fps SVG/Canvas latency line charts showing real-time ping history, jitter, and packet drop spikes during watch/test mode.
   - Dynamic animated gauge arc for speed tests (Mbps), latency (ms), and stability (packet loss %).
2. **Real-World Impact Scorecards:**
   - Visual cards showing network readiness for:
     - 🎮 **Online Gaming:** Latency stability, ambushes, and ping values.
     - 📹 **Video Calls:** Voice/video freeze risk, jitter, and packet loss impact.
     - 🎬 **4K Streaming:** Download throughput and burst drop resilience.
3. **Elevated UI/UX Architecture:**
   - Sleek frosted glass aesthetics (`glass` utilities with backdrop blur, glowing accent borders).
   - Responsive, fluid layout adapting seamlessly to desktop and mobile screens.
   - Distinct interactive test states: **Start / Idle**, **Live Telemetry Watch**, and **Comprehensive Verdict & Impact Report**.
4. **Enhanced Live Event Stream:**
   - Structured visual timeline log displaying network events (packet loss, lag jumps, page stalls) with micro-badges and clean timestamps.

### Non-Goals
- Altering or refactoring the underlying core measurement algorithms (`witness/stakeout.ts`, `court/measure.ts`, `court/judge.ts`), which are already rigorously tested.
- Adding server-side database storage or mandatory user accounts.

---

## 3. Approaches Considered

| Approach | Description | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- | :--- |
| **Approach A: Ultra-Clean Pulse Dashboard** | Modern fluid design focused on real-time visual graphs, impact scorecards, and clean typography. | Exceptional visual impact, highly engaging, intuitive for all user types. | Requires building responsive SVG graph & radial gauge components. | **SELECTED** |
| **Approach B: Professional Telemetry Workbench** | Dense sysadmin grid with raw numerical data tables and complex protocol controls. | High information density. | Too complex and visually noisy ("louzy" clutter) for quick testing. | Rejected |

---

## 4. UI/UX Architecture & Layout Breakdown

### A. Core Views

1. **Idle / Launch View (`step: "start"`):**
   - Hero header: "Test Your Network Reliability & Speed".
   - Primary Call-to-Action: High-contrast, glowing "Start Reliability Watch" button.
   - Quick settings toggle: Full test (with speed download up to 100MB) vs Light test (data saver mode for mobile).
   - System context badge: Automatically detects connection environment.

2. **Active Testing / Watch Telemetry View (`step: "watch"`):**
   - **Main Telemetry Monitor:** Real-time SVG Sparkline Graph recording ping/beats latency every second. Spikes are highlighted with visual pulse markers.
   - **Phase Indicator:** Progress bar, countdown timer (e.g. `12s / 60s`), and status pill (Checking relay, Monitoring quiet latency, Testing download throughput).
   - **Live Log Feed:** Auto-scrolling, color-coded line items for detected anomalies (packet drop, ping ambush, stall).

3. **Verdict & Impact Dashboard View (`step: "verdict"`):**
   - **Top Summary Banner:** Prominent status badge (Network Healthy / Suspicious Drops / High Risk Instability).
   - **Hero Metric Tiles:**
     - ⚡ **Speed:** Mbps with animated gauge indicator.
     - ⏱️ **Median Latency:** Ping in ms with stability rank.
     - 📡 **Packet Drop:** Percentage loss with health bar.
     - 🌊 **Jitter & Ambushes:** Variance metrics.
   - **Impact Grid (3-Column Layout):**
     - **Gaming Score:** Fine / Risky / Hopeless + detailed metrics (far server warning if applicable).
     - **Video Calls Score:** Fine / Risky / Hopeless + freeze probability.
     - **Streaming Score:** Fine / Risky / Hopeless + resolution capability.
   - **Detailed Latency & Drops Graph:** Interactive post-test timeline showing full breakdown of quiet stretches vs load phase.
   - **Action Bar:** "Re-test Network", "Export Summary", "Toggle Light Test".

---

## 5. Technical Implementation Blueprint

- **Framework:** React 19 + TypeScript + Tailwind CSS 4.
- **Styling:** Custom CSS themes utilizing OKLCH color spaces, Tailwind dark mode variable mixings, glassmorphism filters, and clean fonts (`Funnel Sans`).
- **Graph Component:** Dedicated `LatencyGraph.tsx` SVG render engine for line plots, drop bands, and threshold lines without heavy external charting libraries.
- **Gauge Component:** Dedicated `RadialGauge.tsx` for visual speed meter arcs.
