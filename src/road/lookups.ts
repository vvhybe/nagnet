import { ask } from "../clues/ask";
import { ownerOf, shortName } from "../clues/names";
import type { Lookups, Reply } from "../detective/case";

/*
 * Who turns names into addresses for this visitor, and whether they check what they are told. A page can't see its own
 * name server, but the far end can: dnscheck.tools answers for made-up names, and says who came to ask for ours.
 *
 * Names can be signed (DNSSEC). Two places keep a name whose signature is wrong on purpose beside one that is right. A
 * name server that checks says that the wrong one doesn't exist, so a page that can open it has one that doesn't check.
 */

const LISTEN_MS = 3000;
/** The word of who asked can come after the answer itself, and some servers ask twice. */
const LINGER_MS = 700;
/** One company often sends several of its servers. */
const MOST = 6;

/** The address of whoever asked for one of our names. */
export function askerIn(told: string, id: string): string | null {
  try {
    const { remoteIp, qname } = JSON.parse(told) as { remoteIp?: string; qname?: string };
    // some spell a name in mixed letters, to make forging harder
    return remoteIp && qname?.toLowerCase().startsWith(id) ? remoteIp : null;
  } catch {
    return null;
  }
}

/** True: the forged name was refused. Null: nothing can be told. */
export const checked = (right: Reply, forged: Reply): boolean | null =>
  right.ok ? (forged.ok ? false : forged.late ? null : true) : null;
/** One forged name that opens is proof. Refusals count when nothing speaks against them. */
export const together = (all: (boolean | null)[]): boolean | null =>
  all.includes(false) ? false : all.includes(true) ? true : null;

async function pair(right: string, forged: string) {
  const open = (host: string) => ask(`https://${host}/`, { sealed: true, ms: 8000 });
  const [a, b] = await Promise.all([open(right), open(forged)]);
  const refused = checked(a, b);
  // it only counts as refused while the line still works
  return refused ? checked(await open(right), b) : refused;
}

const ZONE = "test.dnscheck.tools";
/** A name that nobody ever asked for, so that no name server knows it already. */
const madeUp = () => (1 + Math.floor(Math.random() * 0xfffffffe)).toString(16).padStart(8, "1");

/** Listens for whoever asks for a name of ours. Null: the far end can't be heard. */
async function listen(id: string) {
  const heard = new Set<string>();
  const socket = new WebSocket(`wss://ws.dnscheck.tools/watch/${id}`);
  socket.addEventListener("message", ({ data }) => {
    const ip = askerIn(String(data), id);
    if (ip && heard.size < MOST) heard.add(ip);
  });
  const open = await new Promise<boolean>((ready) => {
    socket.addEventListener("open", () => ready(true));
    socket.addEventListener("error", () => ready(false));
    setTimeout(() => ready(false), LISTEN_MS);
  });
  if (!open) socket.close();
  return open ? { heard, stop: () => socket.close() } : null;
}

/** Addresses of the name servers that work for this visitor. A question that gets lost is asked again, once. */
async function askers(): Promise<string[]> {
  for (let tries = 0; tries < 2; tries++) {
    const id = madeUp();
    const ear = await listen(id).catch(() => null);
    if (!ear) continue;
    await ask(`https://${id}.${ZONE}/`, { sealed: true, ms: 5000 });
    await new Promise((r) => setTimeout(r, LINGER_MS));
    ear.stop();
    if (ear.heard.size) return [...ear.heard];
  }
  return [];
}

export async function askLookups(): Promise<Lookups> {
  const id = madeUp();
  const [heard, ...pairs] = await Promise.all([
    askers(),
    pair(`${id}.${ZONE}`, `${id}-badsig.${ZONE}`),
    pair("sigok.ippacket.stream", "sigfail.ippacket.stream"),
  ]);
  const by = new Map<number, string>();
  for (const o of await Promise.all(heard.map(ownerOf)))
    if (o) by.set(o.asn, o.provider ? shortName(o.provider) : `AS${o.asn}`);
  return { checks: together(pairs), by: [...by].map(([asn, name]) => ({ asn, name })) };
}
