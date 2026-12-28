import { json } from "./sources";
import type { Health, Incident, Level, Official } from "./read";

/*
 * Internet providers publish no status that a machine could read. Georgia Tech's IODA measures them from outside: how
 * many networks of a provider, or of a country, are on the internet's map (BGP), and how many answer when called (ping).
 * Compared here with the two days before. A week of eleven providers and four large countries never moved by five percent.
 */

type Series = { datasource: string; from: number; step: number; values: (number | null)[] };
const SOURCES = ["bgp", "ping-slash24"];
/** Fewer than this, and a single network that sleeps would pass for a breakdown. */
const FEW = 20;
/** Older than this, it says nothing about now. */
const STALE_S = 2 * 3600;

const middle = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];

export type Drop = { gone: number; since: number };
/** The share that is gone, against the two days before, and since when (in ms). Null: not measured. */
export function dropOf(s: Series, now: number): Drop | null {
  const known = s.values.flatMap((v, i) => (v === null ? [] : [{ v, at: s.from + i * s.step }]));
  if (known.length < 12 || now / 1000 - known.at(-1)!.at > STALE_S) return null;
  const usual = middle(known.map((k) => k.v));
  if (usual < FEW) return null;
  // one odd measurement isn't a breakdown: the better of the last two counts
  const gone = Math.max(0, 1 - Math.max(...known.slice(-2).map((k) => k.v)) / usual);
  const fine = known.findLastIndex((k) => 1 - k.v / usual < SMALL);
  return { gone, since: known[Math.min(fine + 1, known.length - 1)].at * 1000 };
}

const SMALL = 0.05;
const levelOf = (gone: number): Level => (gone >= 0.5 ? "critical" : gone >= 0.2 ? "alert" : "warning");

/** `whose`: "of its networks", "of the networks in Morocco". */
export function readNearby(told: unknown, whose: string, page: string, now: number): Official {
  const { data } = told as { data: (Series | Series[])[] };
  const drops = data
    .flat()
    .filter((s) => SOURCES.includes(s.datasource))
    .flatMap((s) => dropOf(s, now) ?? []);
  if (!drops.length) throw new Error("not measured");
  const { gone, since } = drops.reduce((a, b) => (b.gone > a.gone ? b : a));
  const incidents: Incident[] =
    gone < SMALL
      ? []
      : [{ title: `${Math.round(gone * 100)}% ${whose} have gone silent`, since, url: page, level: levelOf(gone) }];
  const health: Health = !incidents.length ? "ok" : incidents[0].level === "critical" ? "outage" : "trouble";
  return { health, says: incidents[0]?.title ?? `${share(1 - gone)} ${whose} can be reached`, incidents, parts: [] };
}
const share = (part: number) => (part > 0.99 ? "All" : `${Math.floor(part * 100)}%`);

export type Nearby = { provider: Official | null; country: Official | null };
export const IODA = "https://ioda.inetintel.cc.gatech.edu";
const API = "https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw";

/** Null: it couldn't be measured just now, or never is. */
export async function lookNearby(asn: number | null, country: string, now = Date.now()): Promise<Nearby> {
  const until = Math.floor(now / 1000);
  const ask = async (what: string, whose: string) => {
    const asked = SOURCES.map((source) =>
      json(`${API}/${what}?from=${until - 2 * 86_400}&until=${until}&datasource=${source}&maxPoints=200`),
    );
    const got = await Promise.allSettled(asked);
    const data = got.flatMap((g) => (g.status === "fulfilled" ? (g.value as { data: Series[] }).data : []));
    return readNearby({ data }, whose, `${IODA}/${what}`, now);
  };
  const [provider, land] = await Promise.all([
    asn ? ask(`asn/${asn}`, "of its networks").catch(() => null) : null,
    /^[A-Z]{2}$/.test(country) ? ask(`country/${country}`, "of its networks").catch(() => null) : null,
  ]);
  return { provider, country: land };
}
