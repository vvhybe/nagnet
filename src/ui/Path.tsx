import {
  AddressBook,
  Buildings,
  DeviceMobile,
  GlobeSimple,
  HardDrive,
  Laptop,
  WifiHigh,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { shortName } from "../clues/names";
import type { Case } from "../detective/case";
import { HOPS, type Hop, type HopState, type Location } from "../detective/locate";
import type { Step } from "../session";
import type { Shot } from "../witness/evidence";
import { cx, ms } from "./bits";
import { useWidth } from "./useSession";

/*
 * The way from here to the internet, as a conduit seen from the side. As far as something answered it is lit; where
 * nobody can tell it is a dashed guess; past a break it's dark. At the break the conduit ends, and the lock closes on
 * the stop that isn't reached.
 *
 * What moves in it is real. At rest each pulse is one question of the watch, sent once a second, and it dies where the
 * line is broken. During the test the conduit is full of bits, running the way the data runs.
 */

const ICONS: Record<Hop, Icon> = {
  device: Laptop,
  link: WifiHigh,
  router: HardDrive,
  provider: Buildings,
  names: AddressBook,
  sites: GlobeSimple,
};
const NAMES: Record<Hop, string> = {
  device: "this device",
  link: "wifi or cable",
  router: "router",
  provider: "provider",
  names: "name lookup",
  sites: "the internet",
};
const SAID: Record<HopState, string> = {
  ok: "Works",
  broken: "Broken here",
  unsure: "Can't tell",
  beyond: "Out of sight",
};

function detail(hop: Hop, c: Case, state: HopState): string {
  const s = c.scene;
  if (!s) return "";
  if (state === "broken" || state === "beyond") return SAID[state];
  switch (hop) {
    case "device":
      return c.device ? `${c.device.browser}, ${c.device.os}` : "";
    case "link": {
      const type = c.device?.link?.type;
      const known = type && !["unknown", "other", "none"].includes(type) ? type[0].toUpperCase() + type.slice(1) : "";
      return state === "ok" ? known || "Connected" : SAID[state];
    }
    case "router":
      if (s.mobile) return "None on mobile data";
      if (s.router.state === "answered") return `${s.router.ip}, ${ms(s.router.ms)} ms`;
      return s.router.state === "silent" ? "Keeps quiet" : "Not asked yet";
    case "provider":
      return c.who?.provider ? shortName(c.who.provider) : SAID[state];
    case "names":
      return s.freshName.ok ? `New name in ${ms(s.freshName.ms)} ms` : SAID[state];
    case "sites":
      return c.services
        ? `${c.services.filter((x) => x.ok).length} of ${c.services.filter((x) => !x.blocked).length} services`
        : s.byNumber.some((a) => a.ok)
          ? "Answers"
          : SAID[state];
  }
}

// ---- the drawing

type Spot = { x: number; y: number };
const SLOPE = 1; // every turn at 45 degrees, as on a circuit board

const WIDE = 960;
function lay(width: number) {
  if (width >= WIDE) {
    const [r, rise] = [26, 62];
    const stops = [2, 2, 1, 1, 0, 0].map((level, i) => ({ x: (width * (i + 0.5)) / 6, y: r + 6 + level * rise }));
    return { wide: true, r, thick: 20, stops, height: 2 * rise + 2 * r + 76 };
  }
  const [r, row] = [23, 82];
  const stops = [0, 0, 1, 1, 0, 0].map((side, i) => ({ x: r + 4 + side * 40, y: r + 4 + i * row }));
  return { wide: false, r, thick: 18, stops, height: 5 * row + 2 * r + 8 };
}

/** Its height is known before its width is, so that nothing below it moves when it appears. */
const ROOM = { "--tall": `${lay(0).height}px`, "--wide": `${lay(WIDE).height}px` } as CSSProperties;

/** From one stop to the next: straight, or with one turn up or aside. */
function leg(a: Spot, b: Spot, wide: boolean, r: number): Spot[] {
  if (wide) {
    if (a.y === b.y) return [a, b];
    const from = a.x + r + 14; // early, so that the turn leaves room for the next stop's name
    return [a, { x: from, y: a.y }, { x: from + Math.abs(b.y - a.y) / SLOPE, y: b.y }, b];
  }
  if (a.x === b.x) return [a, b];
  const tall = Math.abs(b.x - a.x) * SLOPE;
  const from = a.y + (b.y - a.y - tall) / 2;
  return [a, { x: a.x, y: from }, { x: b.x, y: from + tall }, b];
}

const gap = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);
const length = (way: Spot[]) => way.slice(1).reduce((sum, p, i) => sum + gap(way[i], p), 0);
/** The first `far` pixels of a way. */
function cut(way: Spot[], far: number): Spot[] {
  const kept = [way[0]];
  for (let i = 1; i < way.length; i++) {
    const step = gap(way[i - 1], way[i]);
    if (step >= far) {
      const share = step ? far / step : 0;
      const [a, b] = [way[i - 1], way[i]];
      return [...kept, { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }];
    }
    far -= step;
    kept.push(way[i]);
  }
  return kept;
}
const d = (way: Spot[]) => way.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

/** Bits that look like bits, and are the same in every drawing. */
const bit = (i: number) => (((i * 7919 + 13) ^ (i >> 1)) % 5 < 2 ? "0" : "1");

export function Path({ where, c, step, beats }: { where: Location | null; c: Case; step: Step | null; beats: Shot[] }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const states = HOPS.map((h, i): HopState => where?.hops[h] ?? (i ? "beyond" : "ok"));
  const mobile = /android|ios/i.test(c.device?.os ?? "");
  const { wide, r, thick, stops, height } = lay(width);
  const broken = states.indexOf("broken");

  return (
    <div className="@container">
      <div ref={box} className="relative min-h-(--tall) @min-[960px]:min-h-(--wide)" style={ROOM}>
        {width > 0 && (
          <Conduit
            states={states}
            step={step}
            beats={where ? beats : []}
            {...{ width, height, wide, r, thick, stops }}
          />
        )}
        {width > 0 && broken >= 0 && <Lock at={stops[broken]} r={r + 9} />}
        {width > 0 && step === "looking" && broken < 0 && <Sweep stops={stops} r={r + 9} />}
        <ol className={width ? "" : "invisible"}>
          {HOPS.map((hop, i) => {
            const state = states[i];
            const Drawn = hop === "device" && mobile ? DeviceMobile : ICONS[hop];
            const { x, y } = stops[i];
            return (
              <li key={hop}>
                <span
                  aria-hidden
                  className={cx(
                    "absolute z-10 grid place-items-center rounded-full border-[1.5px] bg-panel transition-colors duration-300",
                    state === "ok" && "border-signal text-fg",
                    state === "broken" && "border-alarm text-alarm",
                    state === "unsure" && "border-dashed border-dim text-dim",
                    state === "beyond" && "border-edge text-dim/60",
                  )}
                  style={{ left: x - r, top: y - r, width: 2 * r, height: 2 * r }}
                >
                  <Drawn size={r - 2} weight="regular" className={state === "ok" || state === "broken" ? "lit" : ""} />
                </span>
                <span
                  className={cx("absolute", wide ? "px-1 text-center" : "-translate-y-1/2")}
                  style={
                    wide
                      ? { left: x - width / 12, top: y + r + 13, width: width / 6 }
                      : { left: 118, top: y, width: Math.max(0, width - 118) }
                  }
                >
                  <span className={cx("block leading-tight font-medium", state === "beyond" ? "text-dim" : "text-fg")}>
                    {NAMES[hop]}
                  </span>
                  <span className={cx("mt-1 block truncate readout", state === "broken" ? "text-alarm" : "text-dim")}>
                    {where ? detail(hop, c, state) : i ? "looking" : ""}
                  </span>
                  {where && state !== "broken" && <span className="sr-only">{SAID[state]}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

const Lock = ({ at, r }: { at: Spot; r: number }) => (
  <span
    className="lock lock-on lit"
    style={{ left: at.x - r, top: at.y - r, width: 2 * r, height: 2 * r }}
    aria-hidden
  />
);

/** While it follows the line, the same four corners go from stop to stop. */
function Sweep({ stops, r }: { stops: Spot[]; r: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % stops.length), 420);
    return () => clearInterval(t);
  }, [stops.length]);
  return (
    <span
      className="lock lit"
      style={{ left: 0, top: 0, width: 2 * r, height: 2 * r, translate: `${stops[i].x - r}px ${stops[i].y - r}px` }}
      aria-hidden
    />
  );
}

function Conduit({
  states,
  step,
  beats,
  width,
  height,
  wide,
  r,
  thick,
  stops,
}: {
  states: HopState[];
  step: Step | null;
  beats: Shot[];
  width: number;
  height: number;
} & ReturnType<typeof lay>) {
  const broken = states.indexOf("broken");
  const legs = stops.slice(1).map((b, i) => {
    const way = leg(stops[i], b, wide, r);
    // it ends in the open, well clear of the stop it doesn't reach
    return { state: states[i + 1], way: i + 1 === broken ? cut(way, (length(way) - r) * 0.56) : way };
  });
  const reached = legs.slice(0, broken < 0 ? legs.length : broken).flatMap((l) => l.way);
  const far = length(reached);
  const end = reached.at(-1);
  const full = step === "down" || step === "up";
  const many = Math.floor(far / 15);
  const time = far / 330;

  return (
    <div className="absolute inset-0" aria-hidden>
      <svg width={width} height={height} fill="none" strokeLinejoin="round" className="absolute inset-0">
        {legs.map(({ state, way }, i) =>
          state === "ok" || state === "broken" ? (
            <g key={i} className="text-signal" strokeLinecap={state === "broken" ? "round" : "butt"}>
              <path d={d(way)} stroke="currentColor" strokeWidth={thick} className="lit" opacity={0.75} />
              <path d={d(way)} stroke="var(--color-panel)" strokeWidth={thick - 2.5} />
              <path d={d(way)} stroke="currentColor" strokeWidth={thick - 2.5} opacity={0.1} />
            </g>
          ) : (
            <path
              key={i}
              d={d(way)}
              stroke={state === "unsure" ? "var(--color-dim)" : "var(--color-edge)"}
              strokeWidth={1.5}
              strokeDasharray={state === "unsure" ? "7 6" : "1.5 7"}
              strokeLinecap="round"
            />
          ),
        )}
        {broken >= 0 && end && (
          <circle cx={end.x} cy={end.y} r={3.5} fill="var(--color-alarm)" className="live text-alarm lit" />
        )}
      </svg>
      <div style={{ "--way": `path("${d(reached)}")` } as CSSProperties}>
        {full
          ? Array.from({ length: many }, (_, i) => (
              <span
                key={i}
                className={cx("ride bit", step === "down" && "bit-back")}
                style={
                  {
                    offsetDistance: `${(i / many) * 100}%`,
                    "--time": `${time}s`,
                    "--late": `${(-i / many) * time}s`,
                    // some brighter than others, as in anything seen going by
                    "--lit": 0.45 + ((i * 37) % 11) / 20,
                  } as CSSProperties
                }
              >
                {bit(i)}
              </span>
            ))
          : beats.slice(-2).map((b) => <span key={b.sent} className="ride pulse" />)}
      </div>
    </div>
  );
}
