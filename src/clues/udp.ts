import type { Udp } from "../detective/case";

/*
 * Two servers are asked, over UDP, which address and port they see. From one port of ours, a relaxed router shows both
 * the same one and a strict router opens a new one for each. The browser leaves out an answer that repeats another, so
 * each server is also asked alone, to know that it answers at all.
 */

const SERVERS = ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"];
const GATHER_MS = 3000;

type Seen = { ip: string; port: number };

async function seenBy(servers: string[]): Promise<Seen[]> {
  const call = new RTCPeerConnection({ iceServers: servers.map((urls) => ({ urls })) });
  const seen: Seen[] = [];
  try {
    const done = new Promise<void>((resolve) => {
      call.addEventListener("icecandidate", ({ candidate: c }) => {
        if (!c) resolve();
        else if (c.type === "srflx" && c.protocol === "udp" && c.address && c.port)
          seen.push({ ip: c.address, port: c.port });
      });
      setTimeout(resolve, GATHER_MS);
    });
    call.createDataChannel("");
    await call.setLocalDescription();
    await done;
  } catch {
    // no answer is an answer
  } finally {
    call.close();
  }
  return seen;
}

export async function askUdp(): Promise<Udp | null> {
  if (typeof RTCPeerConnection === "undefined") return null;
  const [one, other, both] = await Promise.all([seenBy([SERVERS[0]]), seenBy([SERVERS[1]]), seenBy(SERVERS)]);
  const v4 = (all: Seen[]) => all.filter((s) => !s.ip.includes(":"));
  const first = v4([...both, ...one, ...other])[0] ?? [...both, ...one, ...other][0];
  const ports = new Set(v4(both).map((s) => s.port));
  const bothAnswer = v4(one).length > 0 && v4(other).length > 0;
  return {
    open: !!first,
    ip: first?.ip ?? null,
    nat: bothAnswer && ports.size ? (ports.size > 1 ? "strict" : "easy") : null,
  };
}
