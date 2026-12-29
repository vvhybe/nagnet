import type { RouterClue } from "../detective/case";
import { ask } from "./ask";
import { leaveHere, learnHere, sinceJoined } from "./here";
import { recall, remember } from "./memory";

/*
 * Knocking on the router's door. Since version 142 Chrome lets a page reach the home network if the visitor agrees
 * (https://developer.chrome.com/blog/local-network-access). The page only learns that something answered at an
 * address, not what it said. Browsers without that permission block the request, so nothing is asked there.
 */

/** Where routers usually live, the most common first; the last two are phones sharing their connection. */
const USUAL = [
  ...["192.168.1.1", "192.168.0.1", "192.168.1.254", "10.0.0.1", "192.168.8.1", "192.168.100.1", "192.168.178.1"],
  ...["192.168.2.1", "192.168.50.1", "192.168.31.1", "192.168.10.1", "10.0.0.138", "172.20.10.1", "192.168.43.1"],
];
const KNOCK_MS = 2500;
/** While a line is down the page looks every few seconds; going round all the usual addresses each time is rude. */
const ROUND_MS = 60_000;
let lastRound = -Infinity;

/** An address inside a home: the only kind this may be pointed at. */
export function isHome(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && +p < 256 && String(+p) === p)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b < 32);
}

export type Leave = "granted" | "prompt" | "denied" | "unsupported";

/** Whether the page may reach the home network. Chrome renamed the permission in version 145. */
export async function mayKnock(): Promise<Leave> {
  // a page served from this very computer is not from outside, and isn't asked
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return "granted";
  for (const name of ["local-network", "local-network-access"]) {
    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state;
    } catch {
      // not a name this browser knows
    }
  }
  return "unsupported";
}

const knock = async (ip: string, ms: number) => ({ ip, ...(await ask(`http://${ip}/`, { sealed: true, ms })) });

/**
 * `asking`: the visitor pressed the button, so the browser's question may come up. `typed`: an address they gave.
 */
export async function askRouter({
  asking = false,
  typed,
}: { asking?: boolean; typed?: string } = {}): Promise<RouterClue> {
  if (!navigator.onLine) leaveHere();
  const home = recall().router ?? null;
  const met = (ip: string | null): RouterClue["met"] =>
    !ip ? null : ip === sinceJoined().router ? "here" : ip === home ? "once" : null;
  const none = { ip: home, ms: null, met: met(home) };
  const leave = await mayKnock();
  if (leave === "unsupported" || leave === "denied") return { state: leave, ...none };
  if (leave === "prompt" && !asking) return { state: "unasked", ...none };

  if (leave === "prompt") {
    // the browser's question may take the visitor a while: only what comes after the answer is timed
    await knock(typed ?? home ?? USUAL[0], 60_000);
    const now = await mayKnock();
    if (now !== "granted") return { state: now === "denied" ? "denied" : "unasked", ...none };
  }

  const known = typed ?? home;
  if (known) {
    const { ok, ms } = await knock(known, KNOCK_MS);
    if (ok) return found(known, ms);
    if (typed) return { state: "silent", ip: typed, ms: null, met: met(typed) };
  }
  if (!asking && performance.now() - lastRound < ROUND_MS) return { state: "silent", ...none };
  lastRound = performance.now();
  const answers = (await Promise.all(USUAL.map((ip) => knock(ip, KNOCK_MS)))).filter((a) => a.ok);
  return answers[0] ? found(answers[0].ip, answers[0].ms) : { state: "silent", ...none };
}

function found(ip: string, ms: number): RouterClue {
  remember({ router: ip });
  learnHere({ router: ip });
  return { state: "answered", ip, ms, met: "here" };
}
