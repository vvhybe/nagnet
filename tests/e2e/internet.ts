import { test as base, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";

/*
 * An internet of our own, so that no test depends on the real one or talks to it. Everything outside the page's own
 * address is answered here, or not at all. Service workers are off unless a test turns them on: they'd hide requests.
 */

export type Internet = {
  /** Nothing outside answers any more, while the page's own server still does. */
  gone: boolean;
  /** What becomes of the next uploads: answered late, or never, as on a connection that died unnoticed. */
  ups: ("late" | "dead")[];
  /** Hosts that don't answer. */
  silent: Set<string>;
  /** Hosts that take four seconds to answer. */
  late: Set<string>;
  /** Hosts that an ad blocker keeps the page from asking at all: they fail on the spot. Set before opening it. */
  blocked: (hosts: string[]) => Promise<unknown>;
  /** The share of the visitor's provider that has gone silent. */
  dark: number;
  /** What a company says of itself, by the host it says it on, instead of "all well". */
  says: Map<string, { indicator: string; description: string }>;
  /** The holes in the visitor's browser. */
  holes: (typeof HOLE)[];
  /** Everything that was asked, by host. */
  asked: string[];
};

export const HOLE = {
  id: "CVE-2026-0001",
  published: "2026-12-01T00:00:00.000",
  descriptions: [{ lang: "en", value: "Anyone nearby can take it over." }],
  metrics: { cvssMetricV31: [{ type: "Primary", cvssData: { baseScore: 9.8, baseSeverity: "CRITICAL" } }] },
  cisaExploitAdd: "2026-12-10",
};
const OPEN = { "access-control-allow-origin": "*", "timing-allow-origin": "*" };
const TRACE = "ip=203.0.113.7\nloc=MA\ncolo=CMN\nhttp=http/2\ntls=TLSv1.3\nwarp=off\ngateway=off\nkex=X25519MLKEM768\n";
/** Whose the visitor's address is, as Team Cymru's list tells it by name. */
const OWNER = {
  ".origin.asn.cymru.com": '"64500 | 203.0.113.0/24 | MA | afrinic | 2010-01-01"',
  "AS64500.asn.cymru.com": '"64500 | MA | afrinic | 2010-01-01 | EXAMPLE-AS - Example Telecom, MA"',
};
const json = (route: Route, body: unknown) => route.fulfill({ headers: OPEN, json: body });

async function answer(route: Route, net: Internet) {
  const url = new URL(route.request().url());
  // what our own server would fetch for the page is of the internet too
  if (url.hostname === "localhost" && url.pathname.startsWith("/status/"))
    return net.gone
      ? route.abort()
      : json(route, {
          ...{ health: "ok", says: "All well", incidents: [] },
          parts: [{ id: "c", name: "Copilot", health: "ok" }],
        });
  if (url.hostname === "localhost") return route.continue();
  net.asked.push(url.hostname);
  // a name that doesn't answer takes its time to fail
  if (net.silent.has(url.hostname)) await new Promise((r) => setTimeout(r, 300));
  if (net.late.has(url.hostname)) await new Promise((r) => setTimeout(r, 4000));
  // a home's router, and the old protocol only: neither is here
  if (net.gone || net.silent.has(url.hostname) || /^(192\.168|10)\.|^\[/.test(url.hostname)) return route.abort();
  if (url.pathname === "/cdn-cgi/trace") return route.fulfill({ headers: OPEN, body: TRACE });
  if (["/resolve", "/dns-query"].includes(url.pathname)) {
    const name = url.searchParams.get("name") ?? "";
    const data = Object.entries(OWNER).find(([end]) => name.endsWith(end))?.[1];
    return json(route, { Status: 0, Answer: data ? [{ name, type: 16, TTL: 60, data }] : [] });
  }
  if (url.pathname === "/__down") {
    // a line of about 80 Mbps: each piece takes as long as it would on one
    const bytes = Math.min(4e6, Number(url.searchParams.get("bytes")));
    await new Promise((r) => setTimeout(r, bytes / 2000));
    return route.fulfill({ headers: OPEN, body: Buffer.alloc(bytes, 7) });
  }
  if (url.pathname === "/__up") {
    const fate = net.ups.shift();
    if (fate === "dead") return;
    const ms = (route.request().postDataBuffer()?.length ?? 0) / 2000;
    await new Promise((r) => setTimeout(r, ms + (fate ? 400 : 0)));
    return route.fulfill({ headers: OPEN, body: "ok" });
  }
  if (url.hostname === "api.ioda.inetintel.cc.gatech.edu") {
    const from = Number(url.searchParams.get("from"));
    const left = url.pathname.includes("/asn/") ? 1000 * (1 - net.dark) : 1000;
    const values = [...Array(185).fill(1000), left, left, left, left, left, null, null];
    return json(route, { data: [[{ datasource: url.searchParams.get("datasource"), from, step: 900, values }]] });
  }
  // Google's, where it means "none". From GitHub it's not what the page expects, and must not stop anything
  if (url.pathname.endsWith("/incidents.json")) return json(route, []);
  if (["/api/v2/summary.json", "/api/v2/status.json"].includes(url.pathname))
    return json(route, {
      status: net.says.get(url.hostname) ?? { indicator: "none", description: "All Systems Operational" },
      components: [{ id: "c1", name: "API", status: "operational", group: false }],
      incidents: [],
    });
  if (url.hostname === "services.nvd.nist.gov") {
    // the browser is fine unless a test says otherwise, and every router has a hole
    const holes = url.searchParams.has("keywordSearch") ? [HOLE] : net.holes;
    return json(route, { totalResults: holes.length, vulnerabilities: holes.map((cve) => ({ cve })) });
  }
  if (url.hostname === "raw.githubusercontent.com")
    return json(route, {
      vulnerabilities: [
        {
          cveID: "CVE-2026-0002",
          vulnerabilityName: "Example Router Command Injection Vulnerability",
          dateAdded: "2026-12-23",
          knownRansomwareCampaignUse: "Known",
        },
      ],
    });
  if (url.hostname === "versionhistory.googleapis.com") return json(route, { versions: [{ version: "999.0.0.0" }] });
  if (url.hostname === "internetdb.shodan.io")
    return json(route, { ip: "203.0.113.7", ports: [443, 23], vulns: [], hostnames: [] });
  return route.fulfill({ status: 200, headers: OPEN, body: "" });
}

export const test = base.extend<{ net: Internet; home: Page }>({
  serviceWorkers: "block",
  net: async ({ context }: { context: BrowserContext }, give) => {
    const blocked = (hosts: string[]) =>
      context.addInitScript((hosts) => {
        const real = window.fetch;
        window.fetch = (what, how) =>
          hosts.includes(new URL(typeof what === "string" ? what : "", location.href).hostname)
            ? Promise.reject(new TypeError("Failed to fetch"))
            : real(what, how);
      }, hosts);
    const net: Internet = {
      ...{ gone: false, ups: [], silent: new Set(), late: new Set(), blocked, dark: 0 },
      ...{ says: new Map(), holes: [], asked: [] },
    };
    // Playwright refuses whatever ends in /favicon.ico before a test can answer it, and most services are asked for theirs
    await context.addInitScript(() => {
      const real = window.fetch;
      window.fetch = (what, how) =>
        real(typeof what === "string" ? what.replace(/\/favicon\.ico$/, "/favicon.ico?") : what, how);
    });
    await context.route("**/*", (route) => answer(route, net).catch(() => {}));
    await give(net);
  },
  /** The page, open and past its first look. */
  home: async ({ page, net }, give) => {
    void net;
    await page.goto("/");
    await headline(page).filter({ hasText: "The line is clear" }).waitFor();
    await give(page);
  },
});
export { expect } from "@playwright/test";

export const headline = (page: Page) => page.getByRole("status").locator("p").first();
/** The figure in there, as a screen reader hears it: its digits may still be rolling. */
export const figure = (where: Locator) =>
  where
    .locator("number-flow-react")
    .first()
    .evaluate((e) => Number((e as unknown as { _internals: ElementInternals })._internals.ariaLabel));
export const order = async (page: Page, text: string) => {
  await page.locator("#order").fill(text);
  await page.keyboard.press("Enter");
};
