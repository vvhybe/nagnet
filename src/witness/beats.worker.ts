import { epoch } from "./evidence";
import { READY } from "./orders";

export type BeatOrder = { url: string; every: number }; // every 0 ms: stop
export type BeatNote = { n: number; sent: number } | { n: number; back: number };

const GIVE_UP_MS = 5000;
const OPEN_AT_MOST = 12;

let timer: ReturnType<typeof setInterval> | undefined;
let n = 0;
let open = 0;

async function ask(url: string) {
  if (open >= OPEN_AT_MOST) return;
  const note = (what: BeatNote) => self.postMessage(what);
  const mine = n++;
  open++;
  note({ n: mine, sent: epoch() });
  try {
    const signal = AbortSignal.timeout(GIVE_UP_MS);
    const res = await fetch(url, { cache: "no-store", referrerPolicy: "no-referrer", signal });
    // the file holds a 1, and Cloudflare names its data centre; the rest is someone else's answer, like a login page
    const text = res.ok ? (await res.text()).trim() : "";
    if (text === "1" || /^colo=/m.test(text)) note({ n: mine, back: epoch() });
  } catch {
    // no answer: `back` stays null
  }
  open--;
}

self.addEventListener("message", ({ data }: MessageEvent<BeatOrder>) => {
  clearInterval(timer);
  if (data.every) timer = setInterval(ask, data.every, data.url);
});
self.postMessage(READY);
