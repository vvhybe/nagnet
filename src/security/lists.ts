import { backwards, lookUp } from "../clues/names";

/*
 * Lists of addresses that sent spam or attacks, read by looking up a name. Being on one is why a site keeps asking
 * whether you are a robot, and why mail from here is refused. Only those that answer everybody: Spamhaus turns away
 * questions that come through Cloudflare or Google.
 */

export type Listed = { name: string; page: string };
const LISTS: (Listed & { zone: string })[] = [
  { name: "SpamCop", zone: "bl.spamcop.net", page: "https://www.spamcop.net/bl.shtml" },
  { name: "DroneBL", zone: "dnsbl.dronebl.org", page: "https://dronebl.org/lookup" },
  { name: "PSBL", zone: "psbl.surriel.com", page: "https://psbl.org/" },
  { name: "blocklist.de", zone: "bl.blocklist.de", page: "https://www.blocklist.de/en/search.html" },
];

/** Null: no answer, or one that only says that they won't tell. */
export function isListed(told: Awaited<ReturnType<typeof lookUp>>): boolean | null {
  if (!told) return null;
  if (told.status === 3) return false;
  if (told.status !== 0) return null;
  const found = told.answers.filter((a) => a.type === 1);
  if (!found.length) return false;
  return found.some((a) => /^127\.0\.0\.\d+$/.test(a.data)) || null;
}

/** `asked`: how many had an answer. Null: these lists only know the older kind of address. */
export async function askLists(ip: string): Promise<{ asked: number; on: Listed[] } | null> {
  if (ip.includes(":")) return null;
  const all = await Promise.all(
    LISTS.map(async ({ zone, ...list }) => ({ list, on: isListed(await lookUp(`${backwards(ip)}.${zone}`, "A")) })),
  );
  return { asked: all.filter((a) => a.on !== null).length, on: all.flatMap((a) => (a.on ? [a.list] : [])) };
}
