import {
  asOfficial,
  readCloudflare,
  readGoogle,
  readIncidents,
  readMeta,
  readSlack,
  readStatusIo,
  readStatuspage,
  readUptime,
  readXbox,
  onlyOf,
  type Incident,
  type Official,
  type Uptime,
} from "./read";

/*
 * Who people depend on all day, by what it is for. A company is one row, however many apps and status pages it has:
 * `apps` is how to ask each for a sign of life, `boards` is where the company itself says how it is doing. `page` is
 * for people to read; `read` is only there where a machine can read it too.
 */

export type Group = "Internet providers" | "Data centres" | "Build" | "AI" | "Everyday" | "Social" | "Play";
/** What most of the others stand on. */
export const BASE: Group[] = ["Internet providers", "Data centres"];
export type App = {
  name: string;
  /** Its icon, or nothing at all where it offers that. That it answers is all a page can see. */
  knock: string;
  /** The board that speaks of it, where the company has several and none has its name. */
  told?: string;
};
export type Board = {
  name: string;
  page: string;
  read?: () => Promise<Official>;
  /** What the official word doesn't cover, or why there is none. */
  only?: string;
};
export type Company = { name: string; group: Group; apps: App[]; boards: Board[] };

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
/** Several boards may stand on one address, and are read at once: it is only asked once. */
const inTheAir = new Map<string, Promise<unknown>>();
export const json = (url: string): Promise<unknown> => {
  const asked = inTheAir.get(url) ?? get(url).then((res) => res.json() as Promise<unknown>);
  inTheAir.set(url, asked);
  void asked.catch(() => {}).finally(() => inTheAir.delete(url));
  return asked;
};

type Told = Omit<Board, "name">;
const statuspage = (host: string): Told => ({
  page: `https://${host}`,
  read: async () => readStatuspage(await json(`https://${host}/api/v2/summary.json`)),
});
const google = (home: string, about?: RegExp): Told => ({
  page: home,
  read: async () => readGoogle(await json(new URL("incidents.json", home).href), home, about),
});
const meta = (...ids: string[]): Told => ({
  page: "https://metastatus.com",
  read: async () => readMeta(await json("https://metastatus.com/data/orgs.json"), ids),
  only: "Meta only reports on its services for businesses. The app itself may differ.",
});
/** Through our own function: these feeds are public, but closed to pages (src/status/relay.ts). */
const relayed = (name: string, page: string): Told => ({
  page,
  read: async () => asOfficial(await json(`/status/${name}`)),
});

/** The most common kind: one app, and at most one page that speaks of it. */
const one = (group: Group, name: string, knock: string, told?: Told): Company => ({
  name,
  group,
  apps: [{ name, knock }],
  boards: told ? [{ name, ...told }] : [],
});

const WORKSPACE = "https://www.google.com/appsstatus/dashboard/";
const MICROSOFT = "https://status.cloud.microsoft";
const GITHUB = "www.githubstatus.com";
const CLOUDFLARE = "www.cloudflarestatus.com";
const LETS_ENCRYPT = "https://letsencrypt.status.io";

export const COMPANIES: Company[] = [
  // those that carry it
  one("Internet providers", "Cloudflare", "https://www.cloudflare.com/favicon.ico", {
    page: `https://${CLOUDFLARE}`,
    read: async () => readCloudflare(await json(`https://${CLOUDFLARE}/api/v2/summary.json`)),
    only: "Its data centres are counted apart: with over three hundred, a few are always in repair.",
  }),
  one("Internet providers", "Akamai", "https://www.akamai.com/favicon.ico", statuspage("www.akamaistatus.com")),
  one("Internet providers", "Fastly", "https://www.fastly.com/favicon.ico", {
    ...relayed("fastly", "https://www.fastlystatus.com"),
    only: "Fastly gives no rating to its incidents: each is counted as a small one.",
  }),
  one("Internet providers", "bunny.net", "https://bunny.net/favicon.ico", statuspage("status.bunny.net")),

  // those that house it
  one(
    "Data centres",
    "AWS",
    "https://aws.amazon.com/favicon.ico",
    relayed("aws", "https://health.aws.amazon.com/health/status"),
  ),
  one(
    "Data centres",
    "Google Cloud",
    "https://cloud.google.com/favicon.ico",
    google("https://status.cloud.google.com/"),
  ),
  one("Data centres", "Azure", "https://azure.microsoft.com/favicon.ico", {
    ...relayed("azure", "https://azure.status.microsoft"),
    only: "Microsoft only lists what is large. Smaller trouble is shown to its customers alone.",
  }),
  one("Data centres", "Oracle Cloud", "https://www.oracle.com/favicon.ico", {
    page: "https://ocistatus.oraclecloud.com",
    read: async () => readStatuspage(await json("https://ocistatus.oraclecloud.com/api/v2/status.json")),
  }),
  one("Data centres", "OVHcloud", "https://www.ovhcloud.com/favicon.ico", {
    ...statuspage("network.status-ovhcloud.com"),
    only: "This is about its network and its buildings. Each product has a page of its own.",
  }),
  one(
    "Data centres",
    "DigitalOcean",
    "https://www.digitalocean.com/favicon.ico",
    statuspage("status.digitalocean.com"),
  ),

  {
    name: "GitHub",
    group: "Build",
    apps: [
      { name: "GitHub", knock: "https://github.com/favicon.ico" },
      { name: "npm", knock: "https://registry.npmjs.org/favicon.ico" },
    ],
    boards: [
      { name: "GitHub", ...statuspage(GITHUB) },
      { name: "npm", ...statuspage("status.npmjs.org") },
    ],
  },
  one("Build", "Docker Hub", "https://hub.docker.com/favicon.ico", statuspage("www.dockerstatus.com")),
  one("Build", "Vercel", "https://vercel.com/favicon.ico", statuspage("www.vercel-status.com")),
  one("Build", "Let's Encrypt", "https://letsencrypt.org/favicon.ico", {
    page: LETS_ENCRYPT,
    read: async () =>
      readStatusIo(await json("https://api.status.io/1.0/status/55957a99e800baa4470002da"), LETS_ENCRYPT),
  }),

  one("AI", "ChatGPT", "https://chatgpt.com/favicon.ico", statuspage("status.openai.com")),
  one("AI", "Claude", "https://claude.ai/favicon.ico", statuspage("status.claude.com")),
  {
    name: "Gemini",
    group: "AI",
    apps: [{ name: "Gemini", knock: "https://gemini.google.com/favicon.ico" }],
    boards: [
      { name: "Gemini", ...google(WORKSPACE, /^gemini/i) },
      {
        name: "Google AI Studio",
        page: "https://aistudio.google.com/status",
        only: "Google shows the state of AI Studio and of the Gemini API on this page alone, where no other can read it.",
      },
    ],
  },
  one("AI", "Copilot", "https://copilot.microsoft.com/favicon.ico", {
    page: MICROSOFT,
    read: async () => onlyOf(asOfficial(await json("/status/microsoft")), "Copilot"),
  }),
  one("AI", "Grok", "https://grok.com/favicon.ico", relayed("xai", "https://status.x.ai")),
  one("AI", "DeepSeek", "https://chat.deepseek.com/favicon.svg", {
    ...relayed("deepseek", "https://status.deepseek.com"),
    only: "DeepSeek gives no rating to its incidents: how large they are is read from their names.",
  }),
  one("AI", "Kimi", "https://www.kimi.com/favicon.ico", statuspage("status.moonshot.cn")),
  one("AI", "Mistral", "https://mistral.ai/favicon.ico", relayed("mistral", "https://status.mistral.ai")),
  one("AI", "Perplexity", "https://www.perplexity.ai/favicon.ico", statuspage("status.perplexity.com")),

  {
    name: "Google",
    group: "Everyday",
    apps: [
      { name: "Google Search", knock: "https://www.google.com/generate_204" },
      { name: "Gmail", knock: "https://mail.google.com/generate_204", told: "Google Workspace" },
      { name: "Drive", knock: "https://drive.google.com/generate_204", told: "Google Workspace" },
    ],
    boards: [
      { name: "Google Search", ...google("https://status.search.google.com/") },
      { name: "Google Workspace", ...google(WORKSPACE), only: "Gmail, Drive, Docs, Meet, Calendar and the rest." },
      { name: "Google Health", ...google("https://status.healthapp.google.com/"), only: "Once called Fitbit." },
    ],
  },
  {
    name: "Microsoft",
    group: "Everyday",
    apps: [
      { name: "Microsoft 365", knock: "https://www.microsoft.com/favicon.ico" },
      { name: "Teams", knock: "https://teams.microsoft.com/favicon.ico" },
      { name: "Outlook", knock: "https://outlook.live.com/favicon.ico" },
    ],
    boards: [
      {
        name: "Microsoft 365",
        ...relayed("microsoft", MICROSOFT),
        only: "What it offers to companies has one line for all of it. Their administrators see more.",
      },
    ],
  },
  {
    name: "Apple",
    group: "Everyday",
    apps: [
      { name: "Apple", knock: "https://www.apple.com/favicon.ico" },
      { name: "iCloud", knock: "https://www.icloud.com/favicon.ico", told: "Apple" },
    ],
    boards: [
      { name: "Apple", ...relayed("apple", "https://www.apple.com/support/systemstatus/") },
      {
        name: "Apple for developers",
        ...relayed("apple-developers", "https://developer.apple.com/system-status/"),
      },
    ],
  },
  one("Everyday", "Zoom", "https://zoom.us/favicon.ico", statuspage("www.zoomstatus.com")),
  one("Everyday", "Slack", "https://slack.com/favicon.ico", {
    page: "https://slack-status.com",
    read: async () => readSlack(await json("https://slack-status.com/api/v2.0.0/current")),
  }),
  one("Everyday", "Wikipedia", "https://www.wikipedia.org/favicon.ico", statuspage("www.wikimediastatus.net")),

  {
    name: "Meta",
    group: "Social",
    apps: [
      { name: "WhatsApp", knock: "https://web.whatsapp.com/favicon.ico" },
      { name: "Instagram", knock: "https://www.instagram.com/favicon.ico" },
      { name: "Facebook", knock: "https://www.facebook.com/favicon.ico" },
    ],
    boards: [
      { name: "WhatsApp", ...meta("whatsapp-business-api") },
      { name: "Instagram", ...meta("ig-messenger") },
      { name: "Facebook", ...meta("facebook-login", "messenger") },
    ],
  },
  one("Social", "TikTok", "https://www.tiktok.com/favicon.ico"),
  one("Social", "X", "https://x.com/favicon.ico"),
  one("Social", "Telegram", "https://telegram.org/favicon.ico"),
  one("Social", "Discord", "https://discord.com/favicon.ico", statuspage("discordstatus.com")),
  one("Social", "Reddit", "https://www.reddit.com/favicon.ico", statuspage("www.redditstatus.com")),
  one("Social", "LinkedIn", "https://www.linkedin.com/favicon.ico", statuspage("www.linkedin-status.com")),

  one("Play", "YouTube", "https://www.youtube.com/generate_204"),
  one("Play", "Netflix", "https://www.netflix.com/favicon.ico", {
    page: "https://help.netflix.com/en/is-netflix-down",
    only: "Netflix answers this on a page of its own, which other pages can't read.",
  }),
  one("Play", "Spotify", "https://open.spotify.com/favicon.ico"),
  one("Play", "Twitch", "https://www.twitch.tv/favicon.ico", statuspage("status.twitch.com")),
  one("Play", "Steam", "https://store.steampowered.com/favicon.ico"),
  one(
    "Play",
    "PlayStation",
    "https://www.playstation.com/favicon.ico",
    relayed("playstation", "https://status.playstation.com"),
  ),
  one("Play", "Xbox", "https://www.xbox.com/favicon.ico", {
    page: "https://support.xbox.com/xbox-live-status",
    read: async () => readXbox(await (await get("https://xnotify.xboxlive.com/servicestatusv6/US/en-US")).text()),
  }),
  one(
    "Play",
    "Epic Games",
    "https://account-public-service-prod.ol.epicgames.com/account/api/oauth/verify",
    statuspage("status.epicgames.com"),
  ),
];

export const SERVICES: App[] = COMPANIES.flatMap((c) => c.apps);
export const BOARDS = COMPANIES.flatMap((c) => c.boards.map((b) => ({ ...b, base: BASE.includes(c.group) })));

const SPOKEN_OF = new Map(
  COMPANIES.flatMap(({ apps, boards }) =>
    apps.flatMap((a) => {
      const board = boards.find((b) => b.name === (a.told ?? a.name)) ?? (boards.length === 1 ? boards[0] : null);
      return board ? [[a.name, board.name] as const] : [];
    }),
  ),
);
/** The name of the board that speaks of an app. */
export const boardOf = (app: string): string => SPOKEN_OF.get(app) ?? app;

export type Officials = Record<string, Official | null>;
/**
 * What every company says of itself, told one by one as they answer and once more together. Missing: it says nothing.
 * Null: it does, but it couldn't be read just now.
 */
export async function readOfficials(tell: (name: string, told: Official) => void): Promise<Officials> {
  const all = BOARDS.flatMap(({ name, read }) =>
    read
      ? [
          read()
            .catch(() => null)
            .then((told) => {
              if (told) tell(name, told);
              return [name, told] as const;
            }),
        ]
      : [],
  );
  return Object.fromEntries(await Promise.all(all));
}

/** How many of the companies the others stand on have said how they are. Those that didn't may be well or not. */
export const heard = (official: Officials | null): number =>
  COMPANIES.filter((c) => BASE.includes(c.group) && c.boards.every((b) => official?.[b.name])).length;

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
