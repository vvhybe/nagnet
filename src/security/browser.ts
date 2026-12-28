import { askNvd, type Hole } from "./nvd";

/** The visitor's own browser: how old it is, and which of its holes are being used in attacks. */
export type BrowserCheck = {
  name: string;
  version: string;
  latest: string | null;
  /** Major versions behind the newest. Null: the newest isn't known. */
  behind: number | null;
  /** Null: the database couldn't be asked. */
  exploited: Hole[] | null;
};

type Full = { brands?: unknown; fullVersionList?: { brand: string; version: string }[] };
type Nav = Navigator & { userAgentData?: { getHighEntropyValues(hints: string[]): Promise<Full> } };

/** How the database calls each. Whoever is built on Chrome has Chrome's holes, and is asked about as Chrome. */
const KNOWN: Record<string, { cpe: string; engine?: boolean }> = {
  Chrome: { cpe: "cpe:2.3:a:google:chrome" },
  Edge: { cpe: "cpe:2.3:a:google:chrome", engine: true },
  Opera: { cpe: "cpe:2.3:a:google:chrome", engine: true },
  "Samsung Internet": { cpe: "cpe:2.3:a:google:chrome", engine: true },
  Firefox: { cpe: "cpe:2.3:a:mozilla:firefox" },
  Safari: { cpe: "cpe:2.3:a:apple:safari" },
};
const PLATFORMS: Record<string, string> = {
  Windows: "win",
  macOS: "mac",
  Linux: "linux",
  Android: "android",
  ChromeOS: "chromeos",
};

export const cpeOf = (name: string, version: string) =>
  KNOWN[name] ? `${KNOWN[name].cpe}:${version}:*:*:*:*:*:*:*` : null;

export const behind = (mine: string, latest: string) => Math.max(0, parseInt(latest) - parseInt(mine));

/** The engine's version in full. The agent string of Chrome ends in zeros, which would look older than it is. */
async function engineOf(agent: string): Promise<string | null> {
  const full = await (navigator as Nav).userAgentData?.getHighEntropyValues(["fullVersionList"]).catch(() => null);
  const engine = full?.fullVersionList?.find((b) => b.brand === "Chromium")?.version;
  if (engine) return engine;
  const cut = /Chrome\/(\d+)\.0\.0\.0/.exec(agent)?.[1];
  // cut short: only the number in front is known, so it counts as the last of its kind
  return cut ? `${cut}.0.9999.999` : (/Chrome\/([\d.]+)/.exec(agent)?.[1] ?? null);
}

async function newest(name: string, os: string): Promise<string | null> {
  const get = async (url: string) =>
    (await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(8000) })).json() as Promise<never>;
  try {
    if (name === "Firefox") {
      const all: { LATEST_FIREFOX_VERSION: string } = await get(
        "https://product-details.mozilla.org/1.0/firefox_versions.json",
      );
      return all.LATEST_FIREFOX_VERSION;
    }
    // Chrome on an iPhone is Safari inside
    if (!KNOWN[name]?.cpe.includes("chrome") || !PLATFORMS[os]) return null;
    const { versions }: { versions: { version: string }[] } = await get(
      `https://versionhistory.googleapis.com/v1/chrome/platforms/${PLATFORMS[os]}/channels/stable/versions?pageSize=1`,
    );
    return versions[0]?.version ?? null;
  } catch {
    return null;
  }
}

/** `browser` as the clues tell it: a name, and the number in front of the version. */
export async function checkBrowser(browser: string, os: string): Promise<BrowserCheck | null> {
  const name = browser.replace(/ \d+$/, "");
  if (!KNOWN[name] || (os === "iOS" && name !== "Safari")) return null;
  const agent = navigator.userAgent;
  const chromium = KNOWN[name].cpe.includes("chrome");
  const version = chromium ? await engineOf(agent) : (/(?:Firefox|Version)\/([\d.]+)/.exec(agent)?.[1] ?? null);
  if (!version) return null;
  const [latest, exploited] = await Promise.all([
    newest(name, os),
    askNvd({ cpeName: cpeOf(name, version)!, resultsPerPage: "100" }, ["hasKev"]).then(
      (told) => told.holes,
      () => null,
    ),
  ]);
  return { name, version, latest, behind: latest ? behind(version, latest) : null, exploited };
}
