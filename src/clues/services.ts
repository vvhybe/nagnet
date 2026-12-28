import type { Service } from "../detective/case";
import { SERVICES } from "../status/sources";
import { ask } from "./ask";

/**
 * No server is this near. A question that fails sooner never left: an ad blocker, the browser's own protection or a
 * filter for names said no on the spot. A name that really doesn't answer takes hundreds of milliseconds to fail.
 */
const AT_ONCE_MS = 15;

/** Knocks on every door at once, and once more where nobody answered: a lost question isn't a closed door. */
export async function callServices(): Promise<Service[]> {
  const knock = (url: string) => ask(url, { sealed: true, ms: 6000 });
  const first = await Promise.all(SERVICES.map(async (s) => ({ ...s, ...(await knock(s.knock)) })));
  const again = await Promise.all(first.map(async (s) => (s.ok || s.late ? s : { ...s, ...(await knock(s.knock)) })));
  // where hardly anything answers it is the line, and then everything fails at once
  const works = again.filter((s) => s.ok).length >= again.length / 2;
  return again.map(({ name, ok, ms, late }) => ({
    name,
    ok,
    ms,
    ...(works && !ok && !late && ms < AT_ONCE_MS && { blocked: true }),
  }));
}
