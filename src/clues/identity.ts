import type { Identity } from "../detective/case";
import { ask } from "./ask";
import { remember } from "./memory";
import { hostnameOf, ownerOf } from "./names";
import { isTrace } from "./scene";

export const readTrace = (text: string) =>
  Object.fromEntries(
    text
      .split("\n")
      .filter((l) => l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  );

/** Who the internet thinks you are. What Cloudflare sees comes first; whose address it is takes two lookups more. */
export async function identify(): Promise<Identity | null> {
  // by number where possible: it works without a name server too
  const [first, second, six] = await Promise.all([
    ask("https://1.1.1.1/cdn-cgi/trace", { expect: isTrace }),
    ask("https://cloudflare-dns.com/cdn-cgi/trace", { expect: isTrace }),
    ask("https://[2606:4700:4700::1111]/cdn-cgi/trace", { ms: 3000, expect: isTrace }),
  ]);
  const seen = [first, second].find((r) => r.ok);
  if (!seen) return null;
  const t = readTrace(seen.text);
  const [owner, hostname] = await Promise.all([ownerOf(t.ip), hostnameOf(t.ip)]);
  remember({ good: { at: Date.now(), provider: owner?.provider ?? null, ip: t.ip, colo: t.colo } });
  return {
    ip: t.ip,
    v6: six.ok ? readTrace(six.text).ip : null,
    country: t.loc ?? "",
    colo: t.colo ?? "",
    http: t.http ?? "",
    tls: t.tls ?? "",
    kex: t.kex || null,
    warp: t.warp !== undefined && t.warp !== "off",
    gateway: t.gateway === "on",
    asn: owner?.asn ?? null,
    provider: owner?.provider ?? null,
    prefix: owner?.prefix ?? null,
    since: owner?.since ?? null,
    hostname,
  };
}
