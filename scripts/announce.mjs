// Tells Bing, DuckDuckGo's source, and the other search engines of indexnow.org which pages exist: pnpm announce, once a
// change is live. Google doesn't listen; it reads the sitemap. The key isn't a secret: it proves that whoever announces
// the pages can also put a file beside them.
import { readdirSync } from "node:fs";
import { SITE } from "../src/site.ts";

const key = readdirSync("public")
  .map((f) => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1])
  .find(Boolean);
const get = async (path) => {
  const res = await fetch(new URL(path, SITE.url));
  if (!res.ok) throw new Error(`${res.url} answers ${res.status}: is it live?`);
  return (await res.text()).trim();
};
if ((await get(`/${key}.txt`)) !== key) throw new Error("the key isn't live yet");
const urlList = [...(await get("/sitemap.xml")).matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => url);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE.url).host, key, keyLocation: `${SITE.url}/${key}.txt`, urlList }),
});
console.log(`${urlList.length} pages announced: ${res.status} ${res.statusText}`);
if (!res.ok) process.exit(1);
