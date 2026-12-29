import { ask, AT_ONCE_MS } from "../clues/ask";
import { readTrace } from "../clues/identity";
import { isTrace } from "../clues/scene";
import type { Identity, Reply, Routes } from "../detective/case";

/*
 * Whether the visitor's provider can be fooled about the way. Networks tell each other where addresses live (BGP), and
 * anyone can lie. Owners therefore sign which network may speak for their addresses (RPKI), but a signature only helps
 * where somebody checks it.
 *
 * Cloudflare announces two blocks for whoever wants to know: one signed as it should be, one signed for nobody. Who
 * gets an answer from the second follows false routes. It is the test of isbgpsafeyet.com.
 */

const isWord = (text: string) => /^\s*\{"status":/.test(text);

/** True: the false route was refused. Null: nothing can be told. */
export function refusal(real: Reply, lie: Reply): boolean | null {
  // where even the good one doesn't answer, the silence of the other proves nothing
  if (!real.ok) return null;
  if (lie.ok) return false;
  // it never left: a blocker in the browser said no, and not the provider
  return !lie.late && lie.ms < AT_ONCE_MS ? null : true;
}

async function askRefusal(): Promise<boolean | null> {
  const knock = (which: string) =>
    ask(`https://${which}.rpki.cloudflare.com/${Math.random().toString(16).slice(2)}`, { ms: 3000, expect: isWord });
  const both = () => Promise.all([knock("valid"), knock("invalid")]);
  const first = refusal(...(await both()));
  // an answer that got lost, or a line that died in between, would pass for a refusal: silence is asked twice
  return first ? refusal(...(await both())) : first;
}

export function readSigned(told: unknown): Routes["signed"] {
  const status = (told as { data?: { status?: string } }).data?.status;
  if (status === "valid") return "yes";
  if (status === "unknown") return "no";
  return status?.startsWith("invalid") ? "wrong" : null;
}

/** Whether the provider signed the block this visitor's address lies in, by RIPE's record. It learns the block only. */
async function askSigned({ asn, prefix }: Identity): Promise<Routes["signed"]> {
  if (!asn || !prefix) return null;
  const query = `resource=${asn}&prefix=${encodeURIComponent(prefix)}`;
  const { ok, text } = await ask(`https://stat.ripe.net/data/rpki-validation/data.json?${query}`, { ms: 10_000 });
  try {
    return ok ? readSigned(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

/** Every site's name is sent in the open, unless site and browser agree to hide it (ECH). This one offers to. */
async function askHidden(): Promise<boolean | null> {
  const { ok, text } = await ask("https://crypto.cloudflare.com/cdn-cgi/trace", { expect: isTrace });
  const { sni } = ok ? readTrace(text) : {};
  return sni === "encrypted" ? true : sni === "plaintext" ? false : null;
}

export async function askRoutes(who: Identity | null): Promise<Routes> {
  const [refuses, signed, hidden] = await Promise.all([askRefusal(), who ? askSigned(who) : null, askHidden()]);
  return { refuses, signed, hidden };
}
