import { expect, test } from "@playwright/test";
import { readRadar } from "../../src/security/radar";
import { SERVICES } from "../../src/status/sources";

/*
 * `pnpm knocks`, on the real internet, so not part of `pnpm test`. A company can forbid other sites to see that its
 * server answers (cross-origin-resource-policy), and then a healthy service would be called silent. This finds out.
 */
test("every service can be heard from a page", async ({ page }) => {
  await page.goto("/");
  const deaf = await page.evaluate(
    (all) =>
      Promise.all(
        all.map(([name, url]) =>
          fetch(url, {
            mode: "no-cors",
            cache: "no-store",
            credentials: "omit",
            signal: AbortSignal.timeout(8000),
          }).then(
            () => null,
            () => name,
          ),
        ),
      ).then((names) => names.filter(Boolean)),
    SERVICES.map((s) => [s.name, s.knock]),
  );
  expect(deaf).toEqual([]);
});

/*
 * Who is asked whether the line can be fooled. An example block and no address of anybody's: only whether they still
 * answer, and in the shape that is read here.
 */
test("those who know about routes, names and places still answer", async ({ page }) => {
  await page.goto("/");
  const told = await page.evaluate(async () => {
    const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(10_000) }).then((r) => r.text(), String);
    const id = "1a2b3c4d";
    const socket = new WebSocket(`wss://ws.dnscheck.tools/watch/${id}`);
    const asker = new Promise<string>((heard) => {
      socket.onmessage = ({ data }) => heard(String(data));
      socket.onerror = () => heard("no word");
      setTimeout(() => heard("no word"), 10_000);
      socket.onopen = () => void fetch(`https://${id}.test.dnscheck.tools/`, { mode: "no-cors" }).catch(() => {});
    });
    const sealed = (url: string) => fetch(url, { mode: "no-cors" }).then(() => "opens", String);
    return {
      valid: await get("https://valid.rpki.cloudflare.com/x"),
      signed: await get("https://stat.ripe.net/data/rpki-validation/data.json?resource=3333&prefix=193.0.0.0/21"),
      hidden: await get("https://crypto.cloudflare.com/cdn-cgi/trace"),
      names: await sealed("https://sigok.ippacket.stream/"),
      places: await get("https://api.globalping.io/v1/limits"),
      asker: await asker,
    };
  });
  expect(told.valid).toMatch(/^\s*\{"status":"valid"/);
  expect(JSON.parse(told.signed)).toMatchObject({ data: { status: "valid" } });
  expect(told.hidden).toMatch(/^sni=(plaintext|encrypted)$/m);
  expect(told.names).toBe("opens");
  expect(told.places).toContain("rateLimit");
  expect(JSON.parse(told.asker)).toMatchObject({ remoteIp: expect.any(String), qname: expect.any(String) });
});

test("Radar's blog still sorts its posts by the subjects that are looked for", async ({ request }) => {
  const xml = await (await request.get("https://blog.cloudflare.com/tag/cloudflare-radar/rss")).text();
  expect(readRadar(xml).length).toBeGreaterThan(0);
});
