import type { Shot } from "../witness/evidence";

export function formatPing(ms: number | null): string {
  if (ms === null || isNaN(ms)) return "—";
  return `${Math.ceil(ms)} ms`;
}

export function generatePath(
  points: { x: number; y: number }[],
  _width: number,
  height: number
): string {
  if (points.length === 0) return `M 0 ${height}`;
  return points.reduce((acc, p, i) => `${acc} ${i === 0 ? "M" : "L"} ${p.x} ${p.y}`, "");
}

export function LatencyGraph({
  shots,
  durationMs = 60000,
}: {
  shots: Shot[];
  durationMs?: number;
}) {
  const width = 800;
  const height = 180;
  const padding = 30;

  const validShots = shots
    .filter((s) => s.back !== null && s.back >= s.sent)
    .map((s) => ({
      time: s.sent,
      rtt: s.back! - s.sent,
    }));

  if (validShots.length === 0) {
    return (
      <div className="w-full h-44 rounded-2xl border border-edge bg-bg/80 p-6 flex flex-col items-center justify-center text-dim font-mono text-xs">
        <div className="size-4 rounded-full border-2 border-fg/30 border-t-fg animate-spin mb-2" />
        Establishing Telemetry Probes & Measuring RTT...
      </div>
    );
  }

  const maxRtt = Math.max(50, ...validShots.map((s) => s.rtt), 120);
  const minTime = validShots[0].time;
  const maxTime = minTime + durationMs;

  const points = validShots.map((s, i) => {
    const x = padding + ((i / Math.max(1, validShots.length - 1)) * (width - padding * 2));
    const y = height - padding - ((s.rtt / maxRtt) * (height - padding * 2));
    return { x, y, rtt: s.rtt };
  });

  const pathData = generatePath(points, width, height);

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-edge bg-bg/80 p-6 backdrop-blur-xl shadow-2xl">
      <div className="mb-4 flex items-center justify-between text-xs font-mono text-dim">
        <span className="flex items-center gap-2 text-fg font-medium">
          <span className="size-2 rounded-full bg-emerald-400 animate-ping" />
          Real-Time Latency & Packet Pulse
        </span>
        <span>{validShots.length} samples · Peak {Math.round(maxRtt)}ms</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        {[0.25, 0.5, 0.75].map((ratio, idx) => (
          <line
            key={idx}
            x1={padding}
            y1={height * ratio}
            x2={width - padding}
            y2={height * ratio}
            stroke="currentColor"
            strokeOpacity={0.08}
            strokeDasharray="4 4"
          />
        ))}

        {points.length > 1 && (
          <path
            d={`${pathData} L ${width - padding} ${height - padding} L ${padding} ${height - padding} Z`}
            fill="currentColor"
            className="text-fg/5"
          />
        )}

        {points.length > 1 && (
          <path
            d={pathData}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]"
          />
        )}

        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={2.5}
            className={p.rtt > 80 ? "fill-rose-500" : "fill-amber-400"}
          />
        ))}
      </svg>
    </div>
  );
}