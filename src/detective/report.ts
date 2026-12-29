import { places } from "../world/places";
import type { Case } from "./case";
import type { Finding } from "./deduce";
import { CAUSES } from "./causes";
import type { Location } from "./locate";
import { numbers, quality } from "./quality";

/** The case in plain text, for a provider's support desk: what was measured, how, and what it can't tell. */
export function report(c: Case, where: Location | null, findings: Finding[], site: string): string {
  const n = numbers(c);
  const ms = (v: number | null) => (v === null ? "not measured" : `${v.toFixed(0)} ms`);
  const mbps = (v: number | null) => (v === null ? "not measured" : `${v.toFixed(1)} Mbps`);
  const share = (v: number | null) => (v === null ? "not measured" : `${(v * 100).toFixed(2)}%`);
  const lines = [`${site}, ${new Date(c.at).toString()}`, ""];
  if (where)
    lines.push(
      `Connection: ${where.title}${where.at ? ` [${where.confidence}]` : ""}.`,
      ...where.path.map((p) => `  - ${p.ask} ${p.told}`),
      ...(where.or.length ? [`  - Most likely: ${CAUSES[where.cause]}`] : []),
      ...where.or.map((other) => `  - Could also be: ${CAUSES[other]}`),
      "",
    );
  if (c.who) {
    const colo = places.colo(c.who.colo)?.city ?? c.who.colo;
    lines.push(
      `Provider: ${c.who.provider ?? "unknown"}${c.who.asn ? ` (AS${c.who.asn})` : ""}`,
      `Public address: ${c.who.ip}${c.who.v6 ? `, ${c.who.v6}` : ""}`,
      `Measured to: Cloudflare, ${colo}`,
      "",
    );
  }
  if (c.speed)
    lines.push(
      `Download: ${c.speed.down?.atLeast ? "at least " : ""}${mbps(n.down)}`,
      `Upload: ${c.speed.up?.atLeast ? "at least " : ""}${mbps(n.up)}`,
      `Delay at rest: ${ms(n.idle)}`,
      `Delay while downloading: ${ms(n.loadedDown)}`,
      `Delay while uploading: ${ms(n.loadedUp)}`,
      `Jitter: ${ms(n.jitter)}`,
      `Packets lost: ${share(n.missing)}`,
      `Packets the server sent again: ${share(c.speed.resent)}`,
      "",
    );
  const yes = (is: boolean | null | undefined) => (is ? "yes" : is === false ? "no" : "not known");
  if (c.routes || c.lookups)
    lines.push(
      `Refuses hijacked routes (RPKI): ${yes(c.routes?.refuses)}`,
      `Its own addresses signed: ${c.routes?.signed === "wrong" ? "for another network" : (c.routes?.signed ?? "not known")}`,
      `Refuses forged names (DNSSEC): ${yes(c.lookups?.checks)}`,
      `Names looked up by: ${c.lookups?.by.map((b) => `${b.name} (AS${b.asn})`).join(", ") || "not known"}`,
      "",
    );
  const uses = quality(c);
  if (uses) lines.push(...uses.map((q) => `${q.use}: ${q.word} (${q.held})`), "");
  if (findings.length) {
    lines.push("Deductions:");
    for (const f of findings) lines.push(`  - ${f.title} [${f.confidence}]. ${f.detail}`);
    lines.push("");
  }
  lines.push(
    "Measured from a web browser. Speeds are the 90th percentile of one-second averages over several connections at once.",
    "It can't tell wifi from cable faults, or see other devices on the network.",
  );
  return lines.join("\n");
}
