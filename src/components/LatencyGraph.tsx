import type { Sighting } from "../witness/stakeout";

export function formatPing(ms: number | null): string {
  if (ms === null || isNaN(ms)) return "—";
  // Ceiling rounds up for cleaner display (15.4 → 16ms)
  return `${Math.ceil(ms)} ms`;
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