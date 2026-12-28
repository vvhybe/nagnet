import { readApple, readAws, readAzure, readFastly, readMicrosoft, readPlaystation, type Official } from "./read.ts";

/*
 * The feeds that companies publish but don't let other pages read. The function in functions/status asks for them on
 * the page's behalf. Only these addresses, never one that a visitor gives.
 */

const get = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "*/*" } });
  if (!res.ok) throw new Error(`${new URL(url).host} said ${res.status}`);
  return res;
};

const RELAYED: Record<string, () => Promise<Official>> = {
  apple: async () =>
    readApple(await (await get("https://www.apple.com/support/systemstatus/data/system_status_en_US.js")).text()),
  playstation: async () =>
    readPlaystation(await (await get("https://status.playstation.com/data/statuses/region/SCEA.json")).json()),
  microsoft: async () => readMicrosoft(await (await get("https://status.cloud.microsoft/api/posts/mac")).json()),
  azure: async () => readAzure(await (await get("https://azure.status.microsoft/en-us/status/feed/")).text()),
  // this one is open to pages, but far too long for a phone that pays by the megabyte
  fastly: async () => readFastly(await (await get("https://www.fastlystatus.com/rss")).text(), Date.now()),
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
