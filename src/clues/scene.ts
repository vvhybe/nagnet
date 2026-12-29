import type { Asked, Reply, RouterClue, Scene } from "../detective/case";
import { ask, bare } from "./ask";
import { sinceJoined } from "./here";
import { recall, remember } from "./memory";
import { connection } from "./device";
import { ownBeat } from "../witness/beats";
import { askRouter } from "./router";

/*
 * The questions that tell where a line breaks. Two companies by number, two by name, one name nobody has asked for
 * before: when they fail, which of them fail is the answer.
 */

export const isTrace = (text: string) => /^ip=\S+$/m.test(text) && /^colo=\w+$/m.test(text);
const isLookup = (text: string) => text.includes('"Status"');

const ADDRESS_MS = 1500; // it takes a tenth of a second where there is one

/**
 * Whether this device holds an address with a way out: WebRTC lists one, or none. It hides which, and that's fine.
 * Chrome lists what the device had when a page first asked, and goes on doing so after the address is gone (seen in
 * lab/home.ts), so a new, empty frame does the asking each time.
 */
async function holdsAddress(): Promise<boolean | null> {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  document.body.append(frame);
  let call: RTCPeerConnection | null = null;
  try {
    const { RTCPeerConnection: Call } = frame.contentWindow as unknown as typeof globalThis;
    const c = (call = new Call());
    const any = new Promise<boolean>((resolve) => {
      c.addEventListener("icecandidate", (e) => e.candidate?.candidate && resolve(true));
      setTimeout(resolve, ADDRESS_MS, false);
    });
    c.createDataChannel("");
    await c.setLocalDescription();
    if (await any) {
      remember({ address: true });
      return true;
    }
    // some browsers and extensions never show one: only a browser that has can be believed when it doesn't
    return recall().address ? false : null;
  } catch {
    return null; // no WebRTC here
  } finally {
    call?.close();
    frame.remove();
  }
}

const unheard = () => `x${Math.random().toString(36).slice(2, 12)}`;

/** Every name under these exists, so asking for a new one makes the name server work and still finds someone. */
const HOSTS = ["github.io", "netlify.app"];
/** Asked when the first two fail: some networks block one company or another, and that isn't the name server. */
const OTHERS = ["vercel.app", "web.app"];

async function askFreshName(hosts: string[], ms: number): Promise<Reply> {
  const all = await Promise.all(hosts.map((host) => ask(`https://${unheard()}.${host}/`, { sealed: true, ms })));
  return bare(all.find((r) => r.ok) ?? all[0]);
}

/** `router`: an answer already in hand, for when the visitor has just asked for it. */
export async function lookAround(router?: RouterClue): Promise<Scene> {
  // where the browser knows of no network an answer would be a surprise: it gets less time
  const ms = navigator.onLine ? 5000 : 1500;
  const who = async (name: string, reply: Promise<Reply>): Promise<Asked> => ({ who: name, ...bare(await reply) });
  const site = ownBeat(location.hostname);
  const [address, door, fresh, v6, own, byNumber, byName] = await Promise.all([
    holdsAddress(),
    router ?? askRouter(),
    askFreshName(HOSTS, ms),
    ask("https://[2606:4700:4700::1111]/cdn-cgi/trace", { ms: Math.min(ms, 3000), expect: isTrace }),
    site ? ask(site, { ms, expect: (text) => text.trim() === "1" }).then(bare) : null,
    Promise.all([
      who("Cloudflare", ask("https://1.1.1.1/cdn-cgi/trace", { ms, expect: isTrace })),
      who("Google", ask("https://8.8.8.8/resolve?name=example.com&type=A", { ms, expect: isLookup })),
    ]),
    Promise.all([
      who("Cloudflare", ask("https://cloudflare-dns.com/cdn-cgi/trace", { ms, expect: isTrace })),
      who("Google", ask("https://dns.google/resolve?name=example.com&type=A", { ms, expect: isLookup })),
    ]),
  ]);
  const others = [...byNumber, ...byName, own, v6].some((a) => a?.ok);
  const freshName = !fresh.ok && others ? await askFreshName(OTHERS, ms) : fresh;
  const type = connection()?.type;
  return {
    ...{
      at: Date.now(),
      online: navigator.onLine,
      mobile: type ? type === "cellular" : null,
      worked: !!sinceJoined().worked,
    },
    ...{ address, router: door, byNumber, byName, own, freshName, v6: bare(v6) },
  };
}
