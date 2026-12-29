import { posts } from "../status/read.ts";

/*
 * What Cloudflare saw happen to the internet: it carries a fifth of the web, and writes about outages, attacks and
 * holes on its blog. Pages may not read that list, so our own function does (src/status/relay.ts).
 */

export type News = { title: string; url: string; at: number; kind: "outage" | "attack" | "hole" | "routes" };

/** By the blog's own subjects. What fits none of them is about their products, or about who watched the football. */
const KINDS: [News["kind"], RegExp][] = [
  ["hole", /^(vulnerabilities|cve)$/i],
  ["attack", /^(attacks|ddos|threat report)$/i],
  ["outage", /^(outage|internet shutdown)$/i],
  ["routes", /^(bgp|rpki|routing security)$/i],
];
const ADVERT = /^product news$/i;
const BLOG = "https://blog.cloudflare.com/";

export function readRadar(xml: string, most = 6): News[] {
  const all = posts(xml);
  if (!all.length) throw new Error("an empty list of posts");
  return all
    .flatMap(({ title, url, at, about }): News[] => {
      const kind = KINDS.find(([, is]) => about.some((a) => is.test(a)))?.[0];
      return kind && url?.startsWith(BLOG) && !about.some((a) => ADVERT.test(a)) ? [{ title, url, at, kind }] : [];
    })
    .slice(0, most);
}

export async function askRadar(): Promise<News[]> {
  const res = await fetch("/status/radar", { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`Radar's news: ${res.status}`);
  const all = (await res.json()) as News[];
  if (!Array.isArray(all)) throw new Error("not a list of news");
  return all;
}
