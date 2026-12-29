import type { Service } from "../detective/case";
import { SERVICES } from "../status/sources";
import { ask, AT_ONCE_MS } from "./ask";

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
