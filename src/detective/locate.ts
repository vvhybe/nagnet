import type { Cause } from "./causes";
import type { Confidence, Scene } from "./case";
import { cluesOf, TREE, type Ending, type Fork } from "./tree";

/*
 * Where the line breaks. A signal leaves the device, goes over the wifi or the cable to the router, through the
 * provider, is told where a name lives, and reaches a site. Each stop leaves its own trace in a browser when it fails.
 * Which trace means what is in tree.ts; this walks it, and keeps the way it went.
 */

export const HOPS = ["device", "link", "router", "provider", "names", "sites"] as const;
export type Hop = (typeof HOPS)[number];
/** beyond: past the break, so nothing can be known of it. */
export type HopState = "ok" | "broken" | "unsure" | "beyond";

export type Break =
  | (
      | "none"
      | "no-link"
      | "clock"
      | "no-address"
      | "router-silent"
      | "past-router"
      | "mobile"
      | "provider-dark"
      | "turned-away"
    )
  | ("router-or-past" | "names" | "some-sites" | "blocked" | "few");

export type Verdict = {
  kind: Break;
  /** Null: no break. */
  at: Hop | null;
  confidence: Confidence;
  title: string;
  explain: string;
  /** The likeliest cause, and the others that would look the same from here. */
  cause: Cause;
  or: Cause[];
  steps: string[];
  hops: Record<Hop, HopState>;
};
/** `path`: what was asked on the way to this verdict, and what the answer was. */
export type Location = Verdict & { path: { ask: string; told: string }[] };

/** What was known from outside the last time anyone could be asked. */
export type Afar = {
  /** What is wrong with the visitor's own provider, in words. */
  provider: string | null;
  /** Companies that say themselves that they are down. */
  down: string[];
};
export const NOTHING_KNOWN: Afar = { provider: null, down: [] };

export function locate(scene: Scene, os = "", afar: Afar = NOTHING_KNOWN): Location {
  const clues = cluesOf(scene, os, afar);
  const path: Location["path"] = [];
  let at: Fork | Ending = TREE;
  while (typeof at !== "function") {
    const [branch, told] = at.look(clues);
    if (told) path.push({ ask: at.ask, told });
    at = at.to[branch];
  }
  return { ...at(clues), path };
}
