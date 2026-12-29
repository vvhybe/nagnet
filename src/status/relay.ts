import { readRadar } from "../security/radar.ts";
import {
  readApple,
  readAws,
  readAzure,
  readDeepseek,
  readFastly,
  readMicrosoft,
  readPlaystation,
  readStatuspage,
  readXai,
} from "./read.ts";

/*
 * The feeds that companies publish but don't let other pages read. The function in functions/status asks for them on
 * the page's behalf. Only these addresses, never one that a visitor gives.
 */

const get = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "*/*" } });
  if (!res.ok) throw new Error(`${new URL(url).host} said ${res.status}`);
  return res;
};

const text = async (url: string) => (await get(url)).text();
const json = async (url: string) => (await get(url)).json() as Promise<unknown>;

const APPLE = "https://www.apple.com/support/systemstatus/data";
const MICROSOFT = "https://status.cloud.microsoft/api/posts";
const RELAYED: Record<string, () => Promise<unknown>> = {
  apple: async () => readApple(await text(`${APPLE}/system_status_en_US.js`)),
  "apple-developers": async () => readApple(await text(`${APPLE}/developer/system_status_en_US.js`)),
  playstation: async () => readPlaystation(await json("https://status.playstation.com/data/statuses/region/SCEA.json")),
  microsoft: async () =>
    readMicrosoft(...(await Promise.all([json(`${MICROSOFT}/mac`), json(`${MICROSOFT}/m365Consumer`)]))),
  azure: async () => readAzure(await text("https://azure.status.microsoft/en-us/status/feed/")),
  mistral: async () => readStatuspage(await json("https://status.mistral.ai/api/v2/summary.json")),
  xai: async () => readXai(await text("https://status.x.ai/feed.xml")),
  deepseek: async () => readDeepseek(await text("https://status.deepseek.com/history.rss")),
  radar: async () => readRadar(await text("https://blog.cloudflare.com/tag/cloudflare-radar/rss")),
  // this one is open to pages, but far too long for a phone that pays by the megabyte
  fastly: async () => readFastly(await text("https://www.fastlystatus.com/rss"), Date.now()),
  aws: async () => {
    const bytes = await (await get("https://health.aws.amazon.com/public/currentevents")).arrayBuffer();
    // sent as UTF-16, which nobody expects of JSON
    const wide = new Uint8Array(bytes.slice(0, 2)).join() === "254,255";
    return readAws(JSON.parse(new TextDecoder(wide ? "utf-16be" : "utf-8").decode(bytes)));
  },
};

export async function relay(name: string): Promise<Response> {
  const read = Object.hasOwn(RELAYED, name) ? RELAYED[name] : null;
  if (!read) return new Response("no such service", { status: 404 });
  try {
    return Response.json(await read(), { headers: { "cache-control": "public, max-age=60" } });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : String(e), { status: 502 });
  }
}

/** For everybody who asks within this time, a company is asked once. */
const FRESH_MS = 60_000;
/** Some turn us away when they are asked too often. For as long as this, their last word counts then. */
const LAST_WORD_S = 600;
const READ_AT = "x-read-at";

/** The same, asked on behalf of many. `cache` is Cloudflare's, and `key` an address of our own. */
export async function relayOnce(name: string, key: string, cache: Pick<Cache, "match" | "put">): Promise<Response> {
  const last = await cache.match(key);
  if (last && Date.now() - Number(last.headers.get(READ_AT)) < FRESH_MS) return last;
  const told = await relay(name);
  if (!told.ok) return last ?? told;
  const headers = { "cache-control": `public, max-age=${LAST_WORD_S}`, [READ_AT]: String(Date.now()) };
  await cache.put(key, Response.json(await told.clone().json(), { headers }));
  return told;
}
