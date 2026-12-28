import { useRef, useState, type PointerEvent } from "react";
import type { Point } from "../detective/case";
import { mbps } from "./bits";
import { useWidth } from "./useSession";

const HEIGHT = 180;
const PAD = { top: 10, right: 1, bottom: 22, left: 34 };

/** A round number a little over `top`, for the end of an axis. */
export function roundUp(top: number): number {
  if (top <= 0) return 1;
  const size = 10 ** Math.floor(Math.log10(top));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * size).find((v) => v >= top) ?? 10 * size;
}

/** The speed as it went. `held` is the one number the test ends with, drawn where it lies. */
export function FlowChart({
  points,
  held,
  span,
  name,
}: {
  points: Point[];
  held: number | null;
  /** How long the axis is while the test still runs, in ms. */
  span: number;
  name: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [at, setAt] = useState<number | null>(null);

  const long = held === null ? Math.max(span, points.at(-1)?.t ?? 0) : (points.at(-1)?.t ?? span);
  const top = roundUp(Math.max(1, ...points.map((p) => p.mbps)) * 1.08);
  const x = (t: number) => PAD.left + (t / long) * (width - PAD.left - PAD.right);
  const y = (v: number) => HEIGHT - PAD.bottom - (v / top) * (HEIGHT - PAD.top - PAD.bottom);
  const base = y(0);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.mbps).toFixed(1)}`).join("");
  const end = points.at(-1);
  const seen = at === null ? null : points[at];
  const drawn = points.length > 1;

  const point = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawn) return;
    const t = ((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / (width || 1)) * long;
    setAt(points.reduce((best, p, i) => (Math.abs(p.t - t) < Math.abs(points[best].t - t) ? i : best), 0));
  };

  return (
    <div ref={box} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setAt(null)}
          role="img"
          aria-label={
            held === null
              ? `${name}, ${drawn ? "not finished" : "not measured yet"}`
              : `${name} over ${Math.round(long / 1000)} seconds, ${mbps(held)} Mbps at the 90th percentile`
          }
          className="readout"
        >
          {[0, 0.5, 1].map((share) => (
            <g key={share}>
              <line x1={PAD.left} x2={width} y1={y(top * share)} y2={y(top * share)} stroke="var(--color-edge)" />
              {drawn && (
                <text x={PAD.left - 8} y={y(top * share) + 4} textAnchor="end" fill="var(--color-dim)">
                  {share ? mbps(top * share) : 0}
                </text>
              )}
            </g>
          ))}
          {drawn && (
            <>
              <defs>
                {/* upright strokes, as a scope would sweep them */}
                <pattern id="scan" width={4} height={4} patternUnits="userSpaceOnUse">
                  <path d="M1 0v4" stroke="var(--color-signal)" />
                </pattern>
              </defs>
              <path
                d={`${line}L${x(end!.t).toFixed(1)} ${base}L${x(points[0].t).toFixed(1)} ${base}Z`}
                fill="url(#scan)"
                opacity={0.5}
              />
              <path
                d={line}
                fill="none"
                stroke="var(--color-signal)"
                strokeWidth={2}
                className="text-signal lit"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <text x={PAD.left} y={HEIGHT - 5} fill="var(--color-dim)">
                0 s
              </text>
              <text x={width} y={HEIGHT - 5} textAnchor="end" fill="var(--color-dim)">
                {Math.round(long / 1000)} s
              </text>
            </>
          )}
          {held !== null && drawn && (
            <line x1={PAD.left} x2={width} y1={y(held)} y2={y(held)} stroke="var(--color-fg)" strokeDasharray="4 4" />
          )}
          {held === null && drawn && (
            <circle
              cx={x(end!.t)}
              cy={y(end!.mbps)}
              r={4}
              fill="var(--color-signal)"
              stroke="var(--color-panel)"
              strokeWidth={2}
            />
          )}
          {seen && (
            <g>
              <line x1={x(seen.t)} x2={x(seen.t)} y1={PAD.top} y2={base} stroke="var(--color-dim)" />
              <circle
                cx={x(seen.t)}
                cy={y(seen.mbps)}
                r={5}
                fill="var(--color-signal)"
                stroke="var(--color-panel)"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      )}
      {seen && (
        <div
          className="pointer-events-none absolute top-0 rounded-full border border-edge bg-panel px-3 py-1 text-sm whitespace-nowrap"
          style={x(seen.t) > width / 2 ? { right: width - x(seen.t) + 10 } : { left: x(seen.t) + 10 }}
        >
          <span className="font-medium">{mbps(seen.mbps)} Mbps</span>{" "}
          <span className="text-dim">at {(seen.t / 1000).toFixed(1)} s</span>
        </div>
      )}
    </div>
  );
}
