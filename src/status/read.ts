/*
 * What companies say about their own services, brought into one shape. Pure reading, shared by the page and by the
 * small function that fetches what a page may not (functions/status). What can't be understood throws: a feed that
 * changed its form must not look like a service that is fine.
 */

/** trouble: part of it, or slower. outage: down for most. */
export type Health = "ok" | "maintenance" | "trouble" | "outage";
/**
 * How loud to say it. Most companies rate their own incidents, and then it is their word: for the rest, what comes
 * closest. info: work, or news. warning: small. alert: large. critical: down.
 */
export type Level = "info" | "warning" | "alert" | "critical";
export const LEVELS: Level[] = ["info", "warning", "alert", "critical"];
export type Incident = { title: string; since: number; url: string | null; level: Level };
export type Part = { id: string; name: string; health: Health };
export type Official = {
  health: Health;
  /** In the company's own words where it has some. */
  says: string;
  /** Those going on now. */
  incidents: Incident[];
  /** Work that was announced, and is going on now. */
  works?: Incident[];
  parts: Part[];
};

/** What our own function brought, which a login page or an older version of it may have answered for. */
export function asOfficial(told: unknown): Official {
  const { health, says, incidents, parts } = (told ?? {}) as Partial<Official>;
  if (!SCALE.includes(health!) || typeof says !== "string" || !Array.isArray(incidents) || !Array.isArray(parts))
    throw new Error("not what a company says of itself");
  return told as Official;
}

const SCALE: Health[] = ["ok", "maintenance", "trouble", "outage"];
export const worst = (all: Health[]): Health =>
  all.reduce((a, b) => (SCALE.indexOf(b) > SCALE.indexOf(a) ? b : a), "ok" as Health);

const FINE = "All systems operational";
const spoken = (incidents: Incident[]) => incidents[0]?.title ?? FINE;

// ---- Statuspage, which most of them use

const OVERALL: Record<string, Health> = {
  none: "ok",
  maintenance: "maintenance",
  minor: "trouble",
  major: "outage",
  critical: "outage",
};
const PART: Record<string, Health> = {
  operational: "ok",
  under_maintenance: "maintenance",
  degraded_performance: "trouble",
  partial_outage: "trouble",
  major_outage: "outage",
};

type Statuspage = {
  status: { indicator: string; description: string };
  components?: { id: string; name: string; status: string; group?: boolean; group_id?: string | null }[];
  incidents?: StatuspageIncident[];
  scheduled_maintenances?: StatuspageIncident[];
};
type StatuspageIncident = {
  name: string;
  impact?: string;
  status?: string;
  scheduled_for?: string;
  started_at?: string | null;
  created_at: string;
  resolved_at?: string | null;
  shortlink?: string | null;
};

const IMPACT: Record<string, Level> = {
  none: "info",
  maintenance: "info",
  minor: "warning",
  major: "alert",
  critical: "critical",
};
/** "[RBX5][Cooling System] - Rack 45A04" is how OVHcloud files things, not how anyone reads them. */
const readable = (name: string) =>
  name.replace(/^((?:\[[^\]]+\]\s*)+)-?\s*/, (_, tags: string) => {
    const words = [...tags.matchAll(/\[([^\]]+)\]/g)].map(([, w]) => (w === "GLOBAL" ? "Global" : w));
    return `${words.join(", ")}: `;
  });
function toIncident(i: StatuspageIncident): Incident {
  const level = IMPACT[i.impact ?? "minor"] ?? "warning";
  return {
    title: readable(i.name),
    since: Date.parse(i.started_at ?? i.created_at),
    url: i.shortlink ?? null,
    // repaired, and only being watched: no longer worth a shout
    level: i.status === "monitoring" && level !== "info" ? "warning" : level,
  };
}

export function readStatuspage(told: unknown): Official {
  const { status, components = [], incidents = [], scheduled_maintenances = [] } = told as Statuspage;
  const health = OVERALL[status.indicator];
  if (!health) throw new Error(`unknown status: ${status.indicator}`);
  return {
    health,
    says: health === "ok" ? FINE : status.description,
    incidents: incidents.filter((i) => !i.resolved_at).map(toIncident),
    works: scheduled_maintenances
      .filter((i) => i.status === "in_progress" || i.status === "verifying")
      .map((i) => ({ ...toIncident(i), since: Date.parse(i.scheduled_for ?? i.created_at), level: "info" })),
    parts: components
      // GitHub keeps a sign among its parts: "Visit www.githubstatus.com for more information"
      .filter((c) => !c.group && !c.name.startsWith("Visit "))
      .map((c) => ({ id: c.id, name: c.name, health: PART[c.status] ?? "trouble" })),
  };
}

const COLO = / - \(([A-Z]{3})\)$/;
/** The airport code of a part that is a data centre. */
export const coloOf = (part: Part): string | null => COLO.exec(part.name)?.[1] ?? null;

/** Cloudflare lists its services and its data centres together. How it is doing is told by the services. */
export function readCloudflare(told: unknown): Official {
  const all = readStatuspage(told);
  const services = all.parts.filter((p) => !coloOf(p));
  const off = services.filter((p) => p.health !== "ok");
  const health = all.health === "outage" ? "outage" : worst(services.map((p) => p.health));
  const named =
    off
      .slice(0, 3)
      .map((p) => p.name)
      .join(", ") + (off.length > 3 ? ` and ${off.length - 3} more` : "");
  const says = health === "ok" ? "All services operational" : off.length ? `Trouble with ${named}` : all.says;
  // one service down of eighty is trouble, not all of Cloudflare down
  return { ...all, health: health === "outage" && all.health !== "outage" ? "trouble" : health, says };
}

/** The last incidents, open or over, the newest first. */
export const readIncidents = (told: unknown): Incident[] =>
  (told as { incidents: StatuspageIncident[] }).incidents.map(toIncident).sort((a, b) => b.since - a.since);

/** Ninety days of each part: the official share of time it was up, and each day's worst. */
export type Uptime = { share: number; days: { date: string; health: Health }[] };

type Showcase = {
  values: { component: string; ninety: number }[];
  timelines: Record<string, { days: { date: string; outages: Record<string, number> }[] }>;
};
export function readUptime(told: unknown): Record<string, Uptime> {
  const { values, timelines } = told as Showcase;
  return Object.fromEntries(
    values.flatMap(({ component, ninety }) => {
      const days = timelines[component]?.days;
      if (!days || typeof ninety !== "number") return [];
      const of = (o: Record<string, number>): Health =>
        o.m ? "outage" : o.p || Object.keys(o).length ? "trouble" : "ok";
      return [[component, { share: ninety, days: days.map((d) => ({ date: d.date, health: of(d.outages) })) }]];
    }),
  );
}

// ---- Google: a list of everything that ever happened; what has no end is going on

type GoogleIncident = {
  begin: string;
  end?: string | null;
  external_desc: string;
  status_impact: string;
  service_name: string;
  affected_products?: { title: string }[];
  uri?: string;
};
/** `about`: only what touches these products. */
export function readGoogle(told: unknown, home: string, about = /./): Official {
  if (!Array.isArray(told)) throw new Error("not a list");
  const touches = (i: GoogleIncident) =>
    [i.service_name, ...(i.affected_products ?? []).map((p) => p.title)].some((name) => about.test(name));
  const going = (told as GoogleIncident[]).filter((i) => !i.end && touches(i));
  const news = (i: GoogleIncident) => i.status_impact === "SERVICE_INFORMATION";
  const toIncident = (i: GoogleIncident): Incident => ({
    title: `${i.service_name}: ${i.external_desc.split("\n")[0].replace(/\*\*/g, "").slice(0, 140)}`,
    since: Date.parse(i.begin),
    url: i.uri ? new URL(i.uri, home).href : null,
    level: news(i) ? "info" : i.status_impact === "SERVICE_OUTAGE" ? "critical" : "alert",
  });
  const open = going.filter((i) => !news(i));
  const incidents = open.map(toIncident);
  return {
    health: worst(open.map((i) => (i.status_impact === "SERVICE_OUTAGE" ? "outage" : "trouble"))),
    says: spoken(incidents),
    incidents,
    works: going.filter(news).map(toIncident),
    parts: [],
  };
}

type SlackNow = {
  status: string;
  active_incidents?: { title: string; type: string; date_created: string; url: string }[];
};
export function readSlack(told: unknown): Official {
  const { status, active_incidents = [] } = told as SlackNow;
  if (!status) throw new Error("no status in the answer");
  const incidents = active_incidents.map((i): Incident => ({
    title: i.title,
    since: Date.parse(i.date_created),
    url: i.url,
    level: i.type === "outage" ? "critical" : i.type === "incident" ? "alert" : "info",
  }));
  const kinds = active_incidents.map((i): Health =>
    i.type === "outage" ? "outage" : i.type === "maintenance" ? "maintenance" : "trouble",
  );
  return {
    health: status === "ok" ? "ok" : worst(["trouble", ...kinds]),
    says: spoken(incidents),
    incidents,
    parts: [],
  };
}

// ---- Meta: it speaks of what it offers to businesses, the nearest thing there is

type MetaPart = { id: string; name: string; services: { id: number; name: string; status: string }[] };
export function readMeta(told: unknown, ids: string[]): Official {
  const mine = (told as MetaPart[]).filter((p) => ids.includes(p.id));
  if (!mine.length) throw new Error("gone from the list");
  const parts = mine.flatMap((p) =>
    p.services.map((s): Part => ({
      id: `${p.id}-${s.id}`,
      name: s.name === "Platform Status" ? p.name : `${p.name}: ${s.name}`,
      health: /^no known issues$/i.test(s.status) ? "ok" : /major|high/i.test(s.status) ? "outage" : "trouble",
    })),
  );
  const off = parts.filter((p) => p.health !== "ok");
  return {
    health: worst(parts.map((p) => p.health)),
    says: off.length ? `Trouble with ${off.map((p) => p.name).join(", ")}` : "No known issues",
    incidents: [],
    parts,
  };
}

// ---- Xbox: XML, read without a parser so that it can be read anywhere

export function readXbox(xml: string): Official {
  const [, services] = /<CoreServices>([\s\S]*?)<\/CoreServices>/.exec(xml) ?? [];
  if (!services) throw new Error("not the list of services");
  const parts = [...services.matchAll(/<Category><Id>(\d+)<\/Id><Name>([^<]*)<\/Name><Status><Name>([^<]*)</g)].map(
    ([, id, name, status]): Part => ({
      id,
      name: name.replace(/&amp;/g, "&"),
      health: status === "None" ? "ok" : /major|outage/i.test(status) ? "outage" : "trouble",
    }),
  );
  if (!parts.length) throw new Error("no services in the list");
  const off = parts.filter((p) => p.health !== "ok");
  return {
    health: worst(parts.map((p) => p.health)),
    says: off.length ? `Trouble with ${off.map((p) => p.name.toLowerCase()).join(", ")}` : "All services up",
    incidents: [],
    parts,
  };
}

// ---- those a page may not read itself

type AppleEvent = { eventStatus?: string; statusType?: string; epochStartDate?: number; usersAffected?: string };
export function readApple(text: string): Official {
  const { services } = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as {
    services: { serviceName: string; events: AppleEvent[] }[];
  };
  if (!services.length) throw new Error("no services in the list");
  const going = (e: AppleEvent) => !/resolved|completed|upcoming/i.test(e.eventStatus ?? "");
  const kind = (e: AppleEvent): Health =>
    /maintenance/i.test(e.statusType ?? "") ? "maintenance" : /outage/i.test(e.statusType ?? "") ? "outage" : "trouble";
  const parts = services.map((s): Part => ({
    id: s.serviceName,
    name: s.serviceName,
    health: worst(s.events.filter(going).map(kind)),
  }));
  const incidents = services.flatMap((s) =>
    s.events.filter(going).map((e): Incident => ({
      title: `${s.serviceName}: ${e.statusType ?? "issue"}`,
      since: e.epochStartDate ?? 0,
      url: null,
      level: ({ ok: "info", maintenance: "info", trouble: "warning", outage: "alert" } as const)[kind(e)],
    })),
  );
  // one of eighty services down is trouble, not Apple down
  const health = worst(parts.map((p) => p.health));
  return { health: health === "outage" ? "trouble" : health, says: spoken(incidents), incidents, parts };
}

type SonyStatus = { statusType?: string }[];
export function readPlaystation(told: unknown): Official {
  const { countries } = told as {
    countries: { countryCode: string; services: { serviceId: string; serviceName: string; status: SonyStatus }[] }[];
  };
  const parts = countries[0].services.map((s): Part => ({
    id: s.serviceId,
    name: s.serviceName,
    health: worst(
      s.status.map((x) =>
        /outage/i.test(x.statusType ?? "") ? "outage" : /maint/i.test(x.statusType ?? "") ? "maintenance" : "trouble",
      ),
    ),
  }));
  const off = parts.filter((p) => p.health !== "ok");
  return {
    health: worst(parts.map((p) => p.health)),
    says: off.length ? `Trouble with ${off.map((p) => p.name).join(", ")}` : "All services up",
    incidents: [],
    parts,
  };
}

type AwsEvent = { date: string; region_name: string; service_name: string; summary: string; status: string };
export function readAws(told: unknown): Official {
  if (!Array.isArray(told)) throw new Error("not a list");
  const events = (told as AwsEvent[]).filter((e) => e.status !== "0");
  const regions = [...new Set(events.map((e) => e.region_name))];
  return {
    // the list is of regions, over thirty of them: a few in trouble are not AWS down
    health: events.length ? "trouble" : "ok",
    says: events.length ? `Trouble in ${regions.slice(0, 3).join(", ")}${regions.length > 3 ? " and more" : ""}` : FINE,
    incidents: events.map((e) => ({
      title: `${e.region_name}, ${e.service_name.toLowerCase()}: ${e.summary.toLowerCase()}`,
      since: Number(e.date) * 1000,
      url: "https://health.aws.amazon.com/health/status",
      // its own scale: 1 is a word of information, 2 slower than usual, 3 disrupted
      level: e.status === "3" ? "critical" : e.status === "2" ? "alert" : "info",
    })),
    parts: [],
  };
}

type MicrosoftPost = { ServiceDisplayName: string; Status: string; Title?: string | null; AuthoredDateTime?: string };
/** Two lists: one line for everything companies pay for, and one of what people use at home, app by app. */
export function readMicrosoft(work: unknown, home: unknown): Official {
  const { Status, Title } = work as MicrosoftPost;
  if (!Status || !Array.isArray(home) || !home.length) throw new Error("no status in the answer");
  const kind = (status: string): Health =>
    /^(available|operational|service ?restored)$/i.test(status)
      ? "ok"
      : /interruption|outage|unavailable/i.test(status)
        ? "outage"
        : "trouble";
  // "Microsoft Teams Free", "Microsoft 365 (Consumer)"
  const short = (name: string) => name.replace(/^Microsoft (?!365)| \(Consumer\)$| Free$/g, "");
  const apps = (home as MicrosoftPost[]).filter((p) => !/^unknown$/i.test(p.Status));
  const parts = apps.map((p): Part => ({
    id: p.ServiceDisplayName,
    name: short(p.ServiceDisplayName),
    health: kind(p.Status),
  }));
  const incidents = apps
    .filter((p) => kind(p.Status) !== "ok")
    .map((p): Incident => ({
      title: `${short(p.ServiceDisplayName)}: ${p.Title || p.Status.toLowerCase()}`,
      since: Math.max(0, Date.parse(p.AuthoredDateTime ?? "") || 0),
      url: null,
      level: kind(p.Status) === "outage" ? "alert" : "warning",
    }));
  if (kind(Status) !== "ok") incidents.unshift({ title: Title || Status, since: 0, url: null, level: "alert" });
  return {
    health: incidents.length ? "trouble" : "ok",
    says: incidents.length ? spoken(incidents) : "No widespread issue",
    incidents,
    parts,
  };
}

/** What a company says of one of its apps, out of what it says of all of them. */
export function onlyOf(all: Official, name: string): Official {
  const part = all.parts.find((p) => p.name === name);
  if (!part) throw new Error(`gone from the list: ${name}`);
  const incidents = all.incidents.filter((i) => i.title.startsWith(`${name}: `));
  return { health: part.health, says: spoken(incidents), incidents, parts: [] };
}

// ---- lists of posts (RSS), read without a parser so that they can be read anywhere

type Post = { title: string; text: string; url: string | null; at: number; id: string; about: string[] };
const ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", amp: "&" };
const plain = (xml: string) =>
  xml
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(lt|gt|quot|apos|nbsp|amp);/g, (_, name: string) => ENTITIES[name])
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function posts(xml: string): Post[] {
  if (!/<rss[\s>]/.test(xml)) throw new Error("not a list of posts");
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const of = (tag: string) => plain(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(item)?.[1] ?? "");
    return {
      title: of("title"),
      text: of("description"),
      url: of("link") || null,
      at: Date.parse(of("pubDate")),
      id: of("guid"),
      about: [...item.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map(([, name]) => plain(name)),
    };
  });
}

/** Azure lists what is going on, and nothing else. It gives no rating: what makes it here is large. */
export function readAzure(xml: string): Official {
  const incidents = posts(xml).map((p): Incident => ({ title: p.title, since: p.at, url: p.url, level: "alert" }));
  return {
    health: incidents.length ? "trouble" : "ok",
    says: incidents.length ? spoken(incidents) : "No widespread issue",
    incidents,
    parts: [],
  };
}

/** xAI lists one trouble once for each part it touches. Its posts begin with "Status: ACTIVE Severity: outage". */
export function readXai(xml: string): Official {
  const open = posts(xml).filter((p) => !/^Status: RESOLVED/i.test(p.text));
  if (open.some((p) => !/^Status: \w/.test(p.text))) throw new Error("not the posts it used to be");
  const incidents = [...new Set(open.map((p) => p.id))].map((id): Incident => {
    const all = open.filter((p) => p.id === id);
    // "[Grok Build: Automations] Slow answers"
    const [, , what] = /^(\[[^\]]*\]\s*)?(.*)$/.exec(all[0].title)!;
    const where = [...new Set(all.flatMap((p) => /^\[([^:\]]+)/.exec(p.title)?.[1] ?? []))];
    const severity = /Severity: (\w+)/.exec(all[0].text)?.[1];
    // what everybody means by Grok: its site and its apps
    const itself = all.some((p) => p.title.startsWith("[Grok: "));
    return {
      title: where.length ? `${where.join(", ")}: ${what}` : what,
      since: Math.min(...all.map((p) => p.at)),
      url: all[0].url,
      level: severity === "outage" ? (itself ? "critical" : "alert") : severity === "info" ? "info" : "warning",
    };
  });
  const real = incidents.filter((i) => i.level !== "info");
  return {
    health: real.some((i) => i.level === "critical") ? "outage" : real.length ? "trouble" : "ok",
    says: spoken(real),
    incidents: real,
    works: incidents.filter((i) => i.level === "info"),
    parts: [],
  };
}

/** DeepSeek writes in Chinese, with the English in brackets. */
export function readDeepseek(xml: string): Official {
  const open = posts(xml).filter((p) => !/^Status: (Resolved|Completed)/i.test(p.text));
  if (open.some((p) => !/^Status: \S/.test(p.text))) throw new Error("not the posts it used to be");
  const incidents = open.map((p): Incident => {
    const title = /（(.+)）/.exec(p.title)?.[1] ?? p.title;
    const small = /partial|degraded|slow|delay/i.test(title);
    return { title, since: p.at, url: p.url, level: small ? "warning" : "alert" };
  });
  return { health: incidents.length ? "trouble" : "ok", says: spoken(incidents), incidents, parts: [] };
}

const DAY = 86_400_000;
/** Fastly lists every post of the last weeks, several to an incident, with no word on which are still going on. */
export function readFastly(xml: string, now: number): Official {
  const threads = new Map<string, Post[]>();
  for (const p of posts(xml).filter((p) => p.at <= now)) {
    const id = /^\/(\d+)\//.exec(p.id)?.[1] ?? p.title;
    threads.set(id, [...(threads.get(id) ?? []), p]);
  }
  const over = (all: Post[]) =>
    all.some((p) => /^retrospective/i.test(p.title) || /\b(resolved|completed|fully restored)\b/i.test(p.text)) ||
    // forgotten rather than going on
    now - Math.max(...all.map((p) => p.at)) > 2 * DAY;
  const going = [...threads.values()]
    .filter((all) => !over(all))
    .map((all) => ({ ...all[0], since: Math.min(...all.map((p) => p.at)) }));
  const work = (p: Post) => /maintenance|expansion/i.test(p.title + p.text);
  const toIncident = (p: Post & { since: number }): Incident => ({
    title: p.title,
    since: p.since,
    url: p.url,
    level: work(p) ? "info" : "warning",
  });
  const incidents = going.filter((p) => !work(p)).map(toIncident);
  return {
    health: incidents.length ? "trouble" : "ok",
    says: spoken(incidents),
    incidents,
    works: going.filter(work).map(toIncident),
    parts: [],
  };
}

// ---- status.io, where Let's Encrypt keeps its page

type StatusIo = {
  result?: {
    status_overall: { status: string; status_code: number };
    status: { id: string; name: string; status_code: number }[];
    incidents: { name: string; datetime_open?: string }[];
    maintenance: { active: { name: string; datetime_planned_start?: string }[] };
  };
};
export function readStatusIo(told: unknown, page: string): Official {
  const { result } = told as StatusIo;
  if (!result?.status_overall?.status_code) throw new Error("no status in the answer");
  const { status_overall: all, status, incidents, maintenance } = result;
  const health = (code: number): Health =>
    code < 200 ? "ok" : code < 300 ? "maintenance" : code < 500 ? "trouble" : "outage";
  const level: Level =
    all.status_code >= 500
      ? "critical"
      : all.status_code >= 400
        ? "alert"
        : all.status_code >= 300
          ? "warning"
          : "info";
  const at = (when?: string) => (when ? Date.parse(when) : 0);
  const open = incidents.map((i): Incident => ({ title: i.name, since: at(i.datetime_open), url: page, level }));
  return {
    health: health(all.status_code),
    says: all.status_code < 200 ? FINE : (open[0]?.title ?? all.status),
    incidents: open,
    works: maintenance.active.map((m) => ({
      title: m.name,
      since: at(m.datetime_planned_start),
      url: page,
      level: "info",
    })),
    // the rest is for those who test against it
    parts: status
      .filter((s) => !/staging/i.test(s.name))
      .map((s) => ({ id: s.id, name: s.name, health: health(s.status_code) })),
  };
}
