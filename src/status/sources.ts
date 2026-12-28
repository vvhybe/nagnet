import {
  readCloudflare,
  readGoogle,
  readIncidents,
  readMeta,
  readSlack,
  readStatusIo,
  readStatuspage,
  readUptime,
  readXbox,
  type Incident,
  type Official,
  type Uptime,
} from "./read";

/*
 * The services people use all day: how to ask each one for a sign of life, and where the company itself says how it
 * is doing. `page` is for people to read; `read` is only there where a machine can read it too.
 */

export type Group = "Backbone" | "Social" | "Play" | "Everyday" | "Build";
export type Known = {
  name: string;
  group: Group;
  /** Its icon, or nothing at all where it offers that. That it answers is all a page can see. */
  knock: string;
  page?: string;
  read?: () => Promise<Official>;
  /** What the official word doesn't cover, or why there is none. */
  only?: string;
};

const get = async (url: string) => {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-cache",
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res;
};
const json = async (url: string) => (await get(url)).json() as Promise<unknown>;

const statuspage = (host: string) => ({
  page: `https://${host}`,
  read: async () => readStatuspage(await json(`https://${host}/api/v2/summary.json`)),
});
const google = (home: string) => ({
  page: home,
  read: async () => readGoogle(await json(new URL("incidents.json", home).href), home),
});
const meta = (...ids: string[]) => ({
  page: "https://metastatus.com",
  read: async () => readMeta(await json("https://metastatus.com/data/orgs.json"), ids),
  only: "Meta only reports on its services for businesses. The app itself may differ.",
});
/** Through our own function: these feeds are public, but closed to pages (src/status/relay.ts). */
const relayed = (name: string, page: string) => ({
  page,
  read: async () => (await json(`/status/${name}`)) as Official,
});
const NONE = "This company publishes no status that a page could read.";

const GITHUB = "www.githubstatus.com";
const CLOUDFLARE = "www.cloudflarestatus.com";
const LETS_ENCRYPT = "https://letsencrypt.status.io";

export const SERVICES: Known[] = [
  // what the others stand on
  {
    name: "Cloudflare",
    group: "Backbone",
    knock: "https://www.cloudflare.com/favicon.ico",
    page: `https://${CLOUDFLARE}`,
    read: async () => readCloudflare(await json(`https://${CLOUDFLARE}/api/v2/summary.json`)),
    only: "Its data centres are counted apart: with over three hundred, a few are always in repair.",
  },
  {
    name: "AWS",
    group: "Backbone",
    knock: "https://aws.amazon.com/favicon.ico",
    ...relayed("aws", "https://health.aws.amazon.com/health/status"),
  },
  {
    name: "Google Cloud",
    group: "Backbone",
    knock: "https://cloud.google.com/favicon.ico",
    ...google("https://status.cloud.google.com/"),
  },
  {
    name: "Azure",
    group: "Backbone",
    knock: "https://azure.microsoft.com/favicon.ico",
    ...relayed("azure", "https://azure.status.microsoft"),
    only: "Microsoft only lists what is large. Smaller trouble is shown to its customers alone.",
  },
  {
    name: "Akamai",
    group: "Backbone",
    knock: "https://www.akamai.com/favicon.ico",
    ...statuspage("www.akamaistatus.com"),
  },
  {
    name: "Fastly",
    group: "Backbone",
    knock: "https://www.fastly.com/favicon.ico",
    ...relayed("fastly", "https://www.fastlystatus.com"),
    only: "Fastly gives no rating to its incidents: each is counted as a small one.",
  },
  {
    name: "Oracle Cloud",
    group: "Backbone",
    knock: "https://www.oracle.com/favicon.ico",
    page: "https://ocistatus.oraclecloud.com",
    read: async () => readStatuspage(await json("https://ocistatus.oraclecloud.com/api/v2/status.json")),
  },
  {
    name: "DigitalOcean",
    group: "Backbone",
    knock: "https://www.digitalocean.com/favicon.ico",
    ...statuspage("status.digitalocean.com"),
  },
  {
    name: "OVHcloud",
    group: "Backbone",
    knock: "https://www.ovhcloud.com/favicon.ico",
    ...statuspage("network.status-ovhcloud.com"),
    only: "This is about its network and its buildings. Each product has a page of its own.",
  },
  {
    name: "Vercel",
    group: "Backbone",
    knock: "https://vercel.com/favicon.ico",
    ...statuspage("www.vercel-status.com"),
  },
  {
    name: "bunny.net",
    group: "Backbone",
    knock: "https://bunny.net/favicon.ico",
    ...statuspage("status.bunny.net"),
  },
  {
    name: "Let's Encrypt",
    group: "Backbone",
    knock: "https://letsencrypt.org/favicon.ico",
    page: LETS_ENCRYPT,
    read: async () =>
      readStatusIo(await json("https://api.status.io/1.0/status/55957a99e800baa4470002da"), LETS_ENCRYPT),
  },

  {
    name: "WhatsApp",
    group: "Social",
    knock: "https://web.whatsapp.com/favicon.ico",
    ...meta("whatsapp-business-api"),
  },
  { name: "Instagram", group: "Social", knock: "https://www.instagram.com/favicon.ico", ...meta("ig-messenger") },
  {
    name: "Facebook",
    group: "Social",
    knock: "https://www.facebook.com/favicon.ico",
    ...meta("facebook-login", "messenger"),
  },
  { name: "TikTok", group: "Social", knock: "https://www.tiktok.com/favicon.ico", only: NONE },
  { name: "X", group: "Social", knock: "https://x.com/favicon.ico", only: NONE },
  { name: "Telegram", group: "Social", knock: "https://telegram.org/favicon.ico", only: NONE },
  { name: "Discord", group: "Social", knock: "https://discord.com/favicon.ico", ...statuspage("discordstatus.com") },
  {
    name: "Reddit",
    group: "Social",
    knock: "https://www.reddit.com/favicon.ico",
    ...statuspage("www.redditstatus.com"),
  },

  { name: "YouTube", group: "Play", knock: "https://www.youtube.com/generate_204", only: NONE },
  {
    name: "Netflix",
    group: "Play",
    knock: "https://www.netflix.com/favicon.ico",
    page: "https://help.netflix.com/en/is-netflix-down",
    only: "Netflix answers this on a page of its own, which other pages can't read.",
  },
  { name: "Spotify", group: "Play", knock: "https://open.spotify.com/favicon.ico", only: NONE },
  {
    name: "Twitch",
    group: "Play",
    knock: "https://www.twitch.tv/favicon.ico",
    ...statuspage("status.twitch.com"),
  },
  { name: "Steam", group: "Play", knock: "https://store.steampowered.com/favicon.ico", only: NONE },
  {
    name: "PlayStation",
    group: "Play",
    knock: "https://www.playstation.com/favicon.ico",
    ...relayed("playstation", "https://status.playstation.com"),
  },
  {
    name: "Xbox",
    group: "Play",
    knock: "https://www.xbox.com/favicon.ico",
    page: "https://support.xbox.com/xbox-live-status",
    read: async () => readXbox(await (await get("https://xnotify.xboxlive.com/servicestatusv6/US/en-US")).text()),
  },
  {
    name: "Epic Games",
    group: "Play",
    knock: "https://account-public-service-prod.ol.epicgames.com/account/api/oauth/verify",
    ...statuspage("status.epicgames.com"),
  },

  {
    name: "Google Search",
    group: "Everyday",
    knock: "https://www.google.com/generate_204",
    ...google("https://status.search.google.com/"),
  },
  {
    name: "Gmail",
    group: "Everyday",
    knock: "https://mail.google.com/generate_204",
    ...google("https://www.google.com/appsstatus/dashboard/"),
  },
  {
    name: "Apple",
    group: "Everyday",
    knock: "https://www.apple.com/favicon.ico",
    ...relayed("apple", "https://www.apple.com/support/systemstatus/"),
  },
  {
    name: "Microsoft 365",
    group: "Everyday",
    knock: "https://www.microsoft.com/favicon.ico",
    ...relayed("microsoft", "https://status.cloud.microsoft"),
  },
  {
    name: "Teams",
    group: "Everyday",
    knock: "https://teams.microsoft.com/favicon.ico",
    ...relayed("microsoft", "https://status.cloud.microsoft"),
    only: "Microsoft gives one answer for all of Microsoft 365.",
  },
  { name: "Zoom", group: "Everyday", knock: "https://zoom.us/favicon.ico", ...statuspage("www.zoomstatus.com") },
  {
    name: "Slack",
    group: "Everyday",
    knock: "https://slack.com/favicon.ico",
    page: "https://slack-status.com",
    read: async () => readSlack(await json("https://slack-status.com/api/v2.0.0/current")),
  },
  {
    name: "Wikipedia",
    group: "Everyday",
    knock: "https://www.wikipedia.org/favicon.ico",
    ...statuspage("www.wikimediastatus.net"),
  },

  { name: "GitHub", group: "Build", knock: "https://github.com/favicon.ico", ...statuspage(GITHUB) },
  { name: "npm", group: "Build", knock: "https://registry.npmjs.org/favicon.ico", ...statuspage("status.npmjs.org") },
  { name: "ChatGPT", group: "Build", knock: "https://chatgpt.com/favicon.ico", ...statuspage("status.openai.com") },
  { name: "Claude", group: "Build", knock: "https://claude.ai/favicon.ico", ...statuspage("status.claude.com") },
  {
    name: "Docker Hub",
    group: "Build",
    knock: "https://hub.docker.com/favicon.ico",
    ...statuspage("www.dockerstatus.com"),
  },
];

export type Officials = Record<string, Official | null>;
/**
 * What every company says of itself, told one by one as they answer and once more together. Missing: it says nothing.
 * Null: it does, but it couldn't be read just now.
 */
export async function readOfficials(tell: (name: string, told: Official) => void): Promise<Officials> {
  // two of ours may stand on one feed
  const asked = new Map<string, Promise<Official | null>>();
  const all = SERVICES.flatMap(({ name, page, read }) => {
    if (!read) return [];
    const key = page!.includes("metastatus") ? name : page!;
    if (!asked.has(key))
      asked.set(
        key,
        read().catch(() => null),
      );
    return [
      asked.get(key)!.then((told) => {
        if (told) tell(name, told);
        return [name, told] as const;
      }),
    ];
  });
  return Object.fromEntries(await Promise.all(all));
}

export type Record90 = { incidents: Incident[] | null; uptime: Record<string, Uptime> | null };
/**
 * What GitHub's page keeps of the past: its incidents, and ninety days of each part. The second is what its own page is
 * drawn from and is promised to nobody, so either may be missing.
 */
export async function readGithubPast(parts: string[]): Promise<Record90> {
  const [incidents, uptime] = await Promise.all([
    json(`https://${GITHUB}/api/v2/incidents.json`)
      .then(readIncidents)
      .catch(() => null),
    json(`https://${GITHUB}/uptime_showcase?components=${parts.join(",")}`)
      .then(readUptime)
      .catch(() => null),
  ]);
  return { incidents, uptime };
}
