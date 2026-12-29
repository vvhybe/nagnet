import { ask } from "./ask";

/** Looking up names over HTTPS, so the answer doesn't depend on the network's own name server. */

/** A host name, and nothing that could turn into a path or another address. */
export const isHost = (s: string) =>
  /^(?=.{1,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i.test(s);
/** The site in whatever was typed or pasted: "https://www.example.com/a?b" -> "www.example.com". */
export function hostIn(text: string): string | null {
  const url = text.trim().replace(/^(?![a-z][a-z0-9+.-]*:\/\/)/i, "https://");
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  return isHost(host) ? host : null;
}

export type Answer = { name: string; type: number; TTL: number; data: string };
export type Lookup = { status: number; answers: Answer[]; ms: number };

export async function lookUp(name: string, type: string): Promise<Lookup | null> {
  const query = `name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  for (const url of [`https://1.1.1.1/dns-query?${query}`, `https://8.8.8.8/resolve?${query}`]) {
    const { ok, text, ms } = await ask(url, { accept: "application/dns-json", ms: 4000 });
    if (!ok) continue;
    try {
      const { Status, Answer } = JSON.parse(text) as { Status: number; Answer?: Answer[] };
      return { status: Status, answers: Answer ?? [], ms };
    } catch {
      // not an answer: someone else's page
    }
  }
  return null;
}

/** "2001:db8::7" -> its 32 digits. */
function digits(v6: string): string {
  const [head, tail] = v6.split("::");
  const groups = (s: string | undefined) => (s ? s.split(":") : []);
  const [a, b] = [groups(head), groups(tail)];
  const zeros = v6.includes("::") ? Array<string>(8 - a.length - b.length).fill("0") : [];
  return [...a, ...zeros, ...b].map((g) => g.padStart(4, "0")).join("");
}

/** An address as names spell it: backwards. */
export const backwards = (ip: string) =>
  ip.includes(":") ? [...digits(ip)].reverse().join(".") : ip.split(".").reverse().join(".");

const fields = (data: string) =>
  data
    .replace(/^"|"$/g, "")
    .split("|")
    .map((f) => f.trim());

export type Owner = { asn: number; provider: string | null; prefix: string; since: string | null };

/** Who announces an address to the internet, from Team Cymru's public list, which is read by looking up names. */
export async function ownerOf(ip: string): Promise<Owner | null> {
  const zone = ip.includes(":") ? "origin6" : "origin";
  const origin = (await lookUp(`${backwards(ip)}.${zone}.asn.cymru.com`, "TXT"))?.answers[0];
  if (!origin) return null;
  const [asns, prefix, , , since] = fields(origin.data);
  const asn = parseInt(asns, 10); // several, now and then: the first
  if (!asn) return null;
  const name = (await lookUp(`AS${asn}.asn.cymru.com`, "TXT"))?.answers[0];
  return { asn, prefix, since: since || null, provider: name ? tidy(fields(name.data)[4]) : null };
}

/** "EXAMPLE-AS - Example Telecom, MA" -> "Example Telecom". The list repeats names and ends them with the country. */
export function tidy(name: string | undefined): string | null {
  if (!name) return null;
  const plain = name.replace(/,\s*[A-Z]{2}$/, "").trim();
  const parts = [...new Set(plain.split(/\s+-\s+/))];
  const rest = parts.length > 1 && /^[A-Z0-9_-]+$/.test(parts[0]) ? parts.slice(1) : parts;
  return (rest[0] || plain).replace(/\s*\/\s*[A-Z]{2,5}$/, "") || null;
}

export async function hostnameOf(ip: string): Promise<string | null> {
  const zone = ip.includes(":") ? "ip6.arpa" : "in-addr.arpa";
  const found = (await lookUp(`${backwards(ip)}.${zone}`, "PTR"))?.answers.find((a) => a.type === 12);
  return found?.data.replace(/\.$/, "") ?? null;
}

/** "Example National Post (Example Telecom)" is better known by the name in brackets. */
export function shortName(provider: string) {
  const inner = /\(([^()]{4,28})\)/.exec(provider)?.[1];
  return inner && !/^(private|pvt|pty|limited|ltd)/i.test(inner) ? inner : provider;
}
