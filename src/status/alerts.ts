import type { Nearby } from "./nearby";
import { coloOf, LEVELS, type Health, type Incident, type Level, type Official } from "./read";

/*
 * Everything that is wrong at this moment, in one list and by weight: what the page shouts from its very top. It
 * shouts until someone has seen it, like the warning lights of a control room, and again when something new comes.
 */

export type Alert = Incident & {
  /** The same trouble keeps its name, so that what was seen stays seen; when it gets worse, it is news again. */
  id: string;
  who: string;
};

const SAID: Record<Health, Level> = { ok: "info", maintenance: "info", trouble: "warning", outage: "critical" };

/** What one company has to say, the worst first. */
export function alertsOf(who: string, told: Official | null | undefined, page: string | null = null): Alert[] {
  if (!told) return [];
  // a kept page can be newer or older than the function it asks: what comes without a rating is a small thing
  const rated = (i: Incident): Incident => (LEVELS.includes(i.level) ? i : { ...i, level: "warning" });
  const all = [...told.incidents, ...(told.works ?? [])].map(rated);
  // some only say that they are unwell, and leave it at that
  if (told.health !== "ok" && !all.some((i) => i.level !== "info"))
    all.push({ title: told.says, since: 0, url: page, level: SAID[told.health] });
  return all.map((i) => ({ ...i, who, id: `${who}|${i.title}|${i.level}` })).sort(byWeight);
}

const byWeight = (a: Alert, b: Alert) =>
  LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || (b.since || Infinity) - (a.since || Infinity) || 0;

export const levelOf = (all: Alert[]): Level | null =>
  all.reduce<Level | null>((l, a) => (!l || LEVELS.indexOf(a.level) > LEVELS.indexOf(l) ? a.level : l), null);

export const countOf = (all: Alert[]) =>
  [...LEVELS].reverse().flatMap((level) => {
    const n = all.filter((a) => a.level === level).length;
    return n ? [{ level, n }] : [];
  });

type Board = { name: string; page?: string; base?: boolean };
export function alertsNow(o: {
  official: Record<string, Official | null> | null;
  boards: Board[];
  /** What was measured of the visitor's own provider and country. */
  nearby?: Nearby | null;
  /** The Cloudflare data centre this visitor reaches. The others are its own business. */
  colo?: string | null;
  /** The visitor's own line, when something is wrong with it. `out`: nothing gets through. */
  line?: { title: string; since: number; out: boolean } | null;
}): Alert[] {
  const theirs = o.boards.flatMap(({ name, page, base }) =>
    alertsOf(name, o.official?.[name], page ?? null)
      // work on what the internet stands on is news; work on one app is not
      .filter((a) => base || a.level !== "info"),
  );
  theirs.push(...alertsOf("Your provider", o.nearby?.provider), ...alertsOf("Your country", o.nearby?.country));
  const near = o.colo && o.official?.Cloudflare?.parts.find((p) => coloOf(p) === o.colo);
  if (near && near.health !== "ok") {
    const title = `${near.name}, the data centre you reach, is ${near.health === "maintenance" ? "in repair" : "in trouble"}`;
    const level = near.health === "maintenance" ? "info" : "warning";
    const url = "https://www.cloudflarestatus.com";
    theirs.push({ title, level, url, since: 0, who: "Cloudflare", id: `Cloudflare|${title}|${level}` });
  }
  // two of ours may stand on one feed, and say the same
  const once = theirs.filter((a, i) => theirs.findIndex((b) => b.title === a.title && b.since === a.since) === i);
  once.sort(byWeight);
  if (!o.line) return once;
  const { title, since, out } = o.line;
  const mine: Alert = {
    ...{ who: "Your line", title, since, url: null, id: `line|${title}|${since}` },
    level: out ? "critical" : "warning",
  };
  // among equals the visitor's own comes first
  const worse = out ? 0 : once.filter((a) => a.level === "critical" || a.level === "alert").length;
  return [...once.slice(0, worse), mine, ...once.slice(worse)];
}
