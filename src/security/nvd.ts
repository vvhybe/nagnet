import { LEVELS, type Level } from "../status/read";

/*
 * Known holes, from the American national vulnerability database (nvd.nist.gov), which any page may ask. It also marks
 * the ones that CISA has seen used in real attacks. Pure reading below, the asking at the end.
 */

export type Hole = {
  id: string;
  level: Level;
  score: number | null;
  text: string;
  published: string;
  /** Since when it is known to be used in attacks. */
  exploited: string | null;
};

type Metric = { type?: string; baseSeverity?: string; cvssData?: { baseScore?: number; baseSeverity?: string } };
type Cve = {
  id: string;
  published: string;
  vulnStatus?: string;
  descriptions?: { lang: string; value: string }[];
  metrics?: Record<string, Metric[]>;
  cisaExploitAdd?: string;
};

/** The usual words for how bad a hole is, on the same four levels as everything else here. */
const SEVERITY: Record<string, Level> = { CRITICAL: "critical", HIGH: "alert", MEDIUM: "warning", LOW: "info" };
const SCALES = ["cvssMetricV40", "cvssMetricV31", "cvssMetricV30", "cvssMetricV2"]; // the newest that was used

export function readHoles(told: unknown): { total: number; holes: Hole[] } {
  const { totalResults, vulnerabilities } = told as { totalResults?: number; vulnerabilities?: { cve: Cve }[] };
  if (typeof totalResults !== "number" || !vulnerabilities) throw new Error("not a list of holes");
  const holes = vulnerabilities.flatMap(({ cve }): Hole[] => {
    if (cve.vulnStatus === "Rejected") return [];
    const scale = SCALES.map((s) => cve.metrics?.[s]).find((m) => m?.length);
    const metric = scale?.find((m) => m.type === "Primary") ?? scale?.[0];
    const word = metric?.cvssData?.baseSeverity ?? metric?.baseSeverity ?? "";
    return [
      {
        id: cve.id,
        // not rated yet is not harmless
        level: SEVERITY[word.toUpperCase()] ?? "warning",
        score: metric?.cvssData?.baseScore ?? null,
        text: cve.descriptions?.find((d) => d.lang === "en")?.value ?? "",
        published: cve.published.slice(0, 10),
        exploited: cve.cisaExploitAdd ?? null,
      },
    ];
  });
  return { total: totalResults, holes: holes.sort(byDanger) };
}

/** What is used in attacks comes before what only could be; then by weight, then the newest. */
export const byDanger = (a: Hole, b: Hole) =>
  Number(!!b.exploited) - Number(!!a.exploited) ||
  LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) ||
  b.published.localeCompare(a.published);

export const pageOf = (id: string) => `https://nvd.nist.gov/vuln/detail/${id}`;

export async function askNvd(question: Record<string, string>, flags: string[] = []) {
  const query = [new URLSearchParams(question).toString(), ...flags].join("&");
  const res = await fetch(`https://services.nvd.nist.gov/rest/json/cves/2.0?${query}`, {
    signal: AbortSignal.timeout(20_000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (res.status === 403 || res.status === 429)
    throw new Error("The database wants a break after five questions. Try again in half a minute.");
  if (!res.ok) throw new Error(`The database answered ${res.status}.`);
  return readHoles(await res.json());
}

/** Everything known about a make and model. */
export const holesOf = (model: string) => askNvd({ keywordSearch: model, resultsPerPage: "200" });
