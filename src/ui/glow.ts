import type { Glow } from "../rays/rays";
import type { Session } from "../session";
import { isOut } from "../watch/line";

/*
 * The light behind the page is the line. It comes in from above, as the internet does, and shows only what was
 * measured: its colour is how the line is, and in a test its dust is the data, going the way the data goes, as fast as
 * the data goes.
 */

type Ink = Pick<Glow, "color" | "dust">;
const NIGHT = {
  /** Nothing is known yet: no colour that means something. */
  unknown: { color: "#8f8d86", dust: "#d8d6cd" },
  clear: { color: "#3f74ff", dust: "#8fb0ff" },
  partly: { color: "#ffab2e", dust: "#ffe0a3" },
  cut: { color: "#ff3b2f", dust: "#ff9c90" },
} satisfies Record<string, Ink>;
/** Ink on paper is the darker one of each. */
const PAPER: Record<keyof typeof NIGHT, Ink> = {
  unknown: { color: "#a5a196", dust: "#8d897e" },
  clear: { color: "#1150e3", dust: "#1150e3" },
  partly: { color: "#c77700", dust: "#a84300" },
  cut: { color: "#c4271d", dust: "#c4271d" },
};

/** How the line is, as far as it is known. */
export function lineOf({ where, outage }: Pick<Session, "where" | "outage">): keyof typeof NIGHT {
  if (outage || (where && isOut(where.kind))) return "cut";
  if (!where) return "unknown";
  return where.at ? "partly" : "clear";
}

/** Heights per second for so many Mbps: ten times the speed is a step more, or a slow line would stand still. */
export const pace = (mbps: number) => Math.min(1, 0.1 + 0.25 * Math.log10(1 + Math.max(0, mbps)));

/**
 * Where it comes in. On a wide page that is over the last stop of the drawn line, "the internet", from where it leans
 * towards this device, but never so near the edge that it shines through the header's link; globals.css paints its
 * stand-in at the same place. On a narrow one the words are as wide as the page, and the light keeps back.
 */
const CLEAR_OF_EDGE = 230;
export function entry(width: number): Pick<Glow, "from" | "lean"> & { narrow: boolean } {
  const drawn = Math.min(1240, width - 32) - 58;
  if (drawn < 960) return { from: 0.5, lean: 0, narrow: true };
  const over = width / 2 + drawn * (5 / 12);
  return { from: Math.min(over, width - CLEAR_OF_EDGE) / width, lean: -9, narrow: false };
}

export function glowOf(s: Pick<Session, "where" | "outage" | "step" | "live">, paper: boolean, width: number): Glow {
  const { from, lean, narrow } = entry(width);
  const line = lineOf(s);
  const way = s.step === "down" || s.step === "up" ? s.step : null;
  const rush = way ? pace(s.live[way].at(-1)?.mbps ?? 0) * (way === "down" ? 1 : -1) : 0;
  return {
    ...(paper ? PAPER : NIGHT)[line],
    paper,
    from,
    lean,
    spread: 1,
    // a cut line reaches nobody: what is left of the light stays up there, and its dust hangs still
    intensity: { unknown: 0.45, clear: 0.9, partly: 0.7, cut: 0.6 }[line] * (way ? 1.15 : 1) * (narrow ? 0.5 : 1),
    length: line === "cut" ? 0.5 : 1,
    speed: line === "cut" ? 0.12 : s.step ? 1.6 : 1,
    rush,
  };
}
