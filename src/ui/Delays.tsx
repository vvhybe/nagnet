import { useRef } from "react";
import { quantile } from "../speed/math";
import type { Phase } from "../speed/speed.worker";
import { ms } from "./bits";
import { roundUp } from "./FlowChart";
import { useWidth } from "./useSession";

const ROWS: [Phase, string][] = [
  ["idle", "At rest"],
  ["down", "While downloading"],
  ["up", "While uploading"],
];
const TALL = 28;

/** Every answer as a dot, on one scale: how far the crowd moves when the line fills is the whole story. */
export function Delays({ delays }: { delays: Record<Phase, number[]> }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const all = ROWS.flatMap(([phase]) => delays[phase]);
  // a few stragglers must not squeeze the rest into a corner: they are drawn at the edge
  const top = roundUp(Math.max(40, (quantile(all, 0.97) ?? 0) * 1.15));
  const x = (v: number) => 4 + (Math.min(v, top) / top) * (width - 8);

  return (
    <div ref={box}>
      {ROWS.map(([phase, name]) => {
        const some = delays[phase];
        const [low, mid, high] = [0.25, 0.5, 0.75].map((q) => quantile(some, q));
        const past = some.filter((v) => v > top).length;
        return (
          <div key={phase} className="mt-2 first:mt-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-dim">{name}</span>
              <span className="readout whitespace-nowrap">{mid === null ? "–" : `${ms(mid)} ms`}</span>
            </div>
            <div style={{ height: TALL }}>
              {width > 0 && (
                <svg
                  width={width}
                  height={TALL}
                  role="img"
                  aria-label={
                    mid === null
                      ? `${name}: not measured`
                      : `${name}: half of ${some.length} answers took between ${ms(low)} and ${ms(high)} ms${past ? `, ${past} took more than ${top}` : ""}`
                  }
                >
                  <line x1={0} x2={width} y1={TALL - 0.5} y2={TALL - 0.5} stroke="var(--color-edge)" />
                  {some.map((v, i) => (
                    <circle
                      key={i}
                      cx={x(v)}
                      cy={6 + ((i * 5) % 16)}
                      r={2.25}
                      fill="var(--color-signal)"
                      opacity={0.6}
                    />
                  ))}
                  {mid !== null && (
                    <line
                      x1={x(mid)}
                      x2={x(mid)}
                      y1={1}
                      y2={TALL - 1}
                      stroke="var(--color-fg)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              )}
            </div>
          </div>
        );
      })}
      <div className="mt-1 flex h-5 justify-between readout text-dim">
        {all.length > 0 && (
          <>
            <span>0</span>
            <span>{top} ms</span>
          </>
        )}
      </div>
    </div>
  );
}
