import type { PrivateRelay } from "../detective/case";

/*
 * iCloud Private Relay: Apple sends what Safari asks through two strangers, so that nobody sees both who you are and
 * what you read. Two things can be known from a page: whether this visit came out of it, and whether this network lets
 * it through at all.
 */

/**
 * The blocks that all of Apple's 285,228 published exits lie in (https://mask-api.icloud.com/egress-ip-ranges.csv, as
 * of 2026-12-28). Cloudflare's own WARP leaves through some of them too, and says so.
 */
const EXITS = ["104.28.", "140.248.", "146.75.", "172.224.", "172.225.", "172.226."];
const EXITS6 = ["2606:54c0:", "2606:54c3:", "2a02:26f7:", "2a04:4e41:", "2a09:bac2:", "2a09:bac3:"];
export const isExit = (ip: string) =>
  (ip.includes(":") ? EXITS6 : EXITS).some((start) => ip.toLowerCase().startsWith(start));

export const isApple = (os: string) => os === "iOS" || os === "macOS";

/** A network that doesn't want the relay answers that these names don't exist: Apple asks it to do just that. */
const NAMES = ["mask.icloud.com", "mask-h2.icloud.com"];
const HOLDS_ON_MS = 3000;

/**
 * Whether a name exists for this device. A page can't look names up, but the part of the browser that makes calls can
 * be sent to one: it gives up at once on a name that doesn't exist, and keeps knocking for seconds on one that does.
 */
async function exists(host: string): Promise<boolean> {
  const call = new RTCPeerConnection({ iceServers: [{ urls: `stun:${host}:3478` }] });
  try {
    return await new Promise<boolean>((resolve) => {
      call.addEventListener("icecandidate", ({ candidate }) => {
        if (!candidate) resolve(false);
        else if (candidate.type === "srflx") resolve(true);
      });
      setTimeout(() => resolve(true), HOLDS_ON_MS);
      call.createDataChannel("");
      call.setLocalDescription().catch(() => resolve(false));
    });
  } finally {
    call.close();
  }
}

export async function askApple(): Promise<PrivateRelay | null> {
  if (typeof RTCPeerConnection === "undefined") return null;
  // the third is known to exist: without it, silence would only mean that this browser makes no calls
  const [one, two, sure] = await Promise.all([...NAMES, "stun.cloudflare.com"].map(exists));
  return sure ? { allowed: one || two } : null;
}
