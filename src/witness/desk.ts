import type { RelayPass } from "./evidence";

/** What the desk (desk/) says today: the relay's password, and whether there is a download to be had. */
export type Desk = { relay: RelayPass | null; download: boolean };

const PATIENCE_MS = 3000;
/** The relay's password must outlast the minute. */
const OUTLAST_MS = 120_000;

const isPass = (r: unknown): r is RelayPass => {
  const p = r as RelayPass | null;
  return (
    !!p &&
    Array.isArray(p.urls) &&
    p.urls.every((url) => typeof url === "string") &&
    typeof p.username === "string" &&
    typeof p.credential === "string" &&
    typeof p.until === "number"
  );
};

/** Never throws: a file that is missing or malformed switches both off, and the light watch works alone. */
export async function readDesk(url: string, now: number): Promise<Desk> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!res.ok) return { relay: null, download: false };
    const { relay, download } = (await res.json()) as { relay: unknown; download: unknown };
    return { relay: isPass(relay) && relay.until - now >= OUTLAST_MS ? relay : null, download: download === true };
  } catch {
    return { relay: null, download: false };
  }
}
