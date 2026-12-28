import { describe, expect, it } from "vitest";
import {
  coloOf,
  onlyOf,
  readApple,
  readAws,
  readAzure,
  readCloudflare,
  readDeepseek,
  readFastly,
  readGoogle,
  readIncidents,
  readMeta,
  readMicrosoft,
  readPlaystation,
  readSlack,
  readStatusIo,
  readStatuspage,
  readUptime,
  readXai,
  readXbox,
} from "./read";

/* Each shape is cut from what the real feed sent on 2026-12-28. */

describe("Statuspage", () => {
  const page = (indicator: string, o = {}) => ({
    status: { indicator, description: "Partially Degraded Service" },
    ...o,
  });
  it("fine is fine, and trouble is told in their words", () => {
    expect(readStatuspage(page("none"))).toMatchObject({ health: "ok", says: "All systems operational" });
    expect(readStatuspage(page("minor"))).toMatchObject({ health: "trouble", says: "Partially Degraded Service" });
    expect(readStatuspage(page("critical")).health).toBe("outage");
  });
  it("leaves out the headings among the parts, and incidents that are over", () => {
    const read = readStatuspage(
      page("minor", {
        components: [
          { id: "g", name: "Europe", status: "partial_outage", group: true },
          { id: "lis", name: "Lisbon, Portugal - (LIS)", status: "under_maintenance", group_id: "g" },
        ],
        incidents: [
          { name: "Slow", created_at: "2026-12-28T06:00:00Z", resolved_at: null, shortlink: "https://stspg.io/x" },
          { name: "Over", created_at: "2026-12-27T06:00:00Z", resolved_at: "2026-12-27T07:00:00Z" },
        ],
      }),
    );
    expect(read.parts).toEqual([{ id: "lis", name: "Lisbon, Portugal - (LIS)", health: "maintenance" }]);
    expect(read.incidents.map((i) => i.title)).toEqual(["Slow"]);
  });
  it("their own rating is the level, less loud once it is repaired", () => {
    const incident = (impact: string, status = "investigating") => ({
      name: impact,
      impact,
      status,
      created_at: "2026-12-28T06:00:00Z",
    });
    const incidents = [
      incident("none"),
      incident("minor"),
      incident("major"),
      incident("critical"),
      incident("critical", "monitoring"),
    ];
    const read = readStatuspage(page("critical", { incidents }));
    expect(read.incidents.map((i) => i.level)).toEqual(["info", "warning", "alert", "critical", "warning"]);
  });
  it("file marks read as words", () => {
    const incidents = [{ name: "[RBX5][Cooling System] - Rack 45A04", created_at: "2026-12-28T06:00:00Z" }];
    expect(readStatuspage(page("minor", { incidents })).incidents[0].title).toBe("RBX5, Cooling System: Rack 45A04");
  });
  it("work that is announced counts from when it begins", () => {
    const work = (status: string) => ({
      name: status,
      status,
      impact: "maintenance",
      created_at: "2026-12-01T00:00:00Z",
      scheduled_for: "2026-12-28T08:00:00Z",
    });
    const scheduled_maintenances = [work("scheduled"), work("in_progress"), work("completed")];
    expect(readStatuspage(page("none", { scheduled_maintenances })).works).toEqual([
      { title: "in_progress", level: "info", url: null, since: Date.parse("2026-12-28T08:00:00Z") },
    ]);
  });
  it("some leave the list of incidents out", () => {
    expect(readStatuspage(page("none")).incidents).toEqual([]);
  });
  it("a word it doesn't know is an error, never fine", () => {
    expect(() => readStatuspage(page("purple"))).toThrow();
    expect(() => readStatuspage({})).toThrow();
  });
  it("past incidents come newest first", () => {
    const at = (created_at: string) => ({ name: created_at, created_at });
    const read = readIncidents({ incidents: [at("2026-12-01T00:00:00Z"), at("2026-12-20T00:00:00Z")] });
    expect(read[0].title).toContain("12-20");
  });
  it("uptime: the official share, and each day's worst", () => {
    const days = [
      { date: "2026-12-26", outages: {} },
      { date: "2026-12-27", outages: { p: 900 } },
      { date: "2026-12-28", outages: { p: 60, m: 1200 } },
    ];
    const read = readUptime({
      values: [{ component: "a", ninety: 99.97 }, { component: "b" }],
      timelines: { a: { days } },
    });
    expect(read.a.share).toBe(99.97);
    expect(read.a.days.map((d) => d.health)).toEqual(["ok", "trouble", "outage"]);
    expect(read.b).toBeUndefined();
  });
});

describe("Cloudflare", () => {
  const read = (indicator: string, lisbon: string, workers: string) =>
    readCloudflare({
      status: { indicator, description: "Minor Service Outage" },
      components: [
        { id: "1", name: "Lisbon, Portugal - (LIS)", status: lisbon },
        { id: "2", name: "Bring Your Own IP (BYOIP)", status: "operational" },
        { id: "3", name: "Workers", status: workers },
      ],
    });
  it("a data centre in repair is not Cloudflare in trouble", () => {
    expect(read("minor", "partial_outage", "operational")).toMatchObject({ health: "ok" });
  });
  it("names the services that are", () => {
    const told = read("minor", "operational", "major_outage");
    expect(told).toMatchObject({ health: "trouble", says: "Trouble with Workers" });
    expect(told.parts.map(coloOf)).toEqual(["LIS", null, null]);
    expect(read("critical", "operational", "operational").health).toBe("outage");
  });
});

describe("the others", () => {
  it("Slack", () => {
    expect(readSlack({ status: "ok", active_incidents: [] }).health).toBe("ok");
    const active_incidents = [{ title: "Slow", type: "incident", date_created: "2026-12-09T08:37:05-08:00", url: "" }];
    expect(readSlack({ status: "active", active_incidents })).toMatchObject({ health: "trouble", says: "Slow" });
    expect(() => readSlack({})).toThrow();
  });
  it("Google: news about ranking is no trouble, an incident without an end is", () => {
    const news = {
      begin: "2026-12-16T18:00:00+00:00",
      service_name: "Ranking",
      external_desc: "Core update",
      status_impact: "SERVICE_INFORMATION",
    };
    const real = {
      ...news,
      service_name: "Gmail",
      external_desc: "**Delays** in delivery",
      status_impact: "SERVICE_OUTAGE",
    };
    const home = "https://www.google.com/appsstatus/dashboard/";
    expect(readGoogle([news, { ...real, end: "2026-12-17T00:00:00+00:00" }], home).health).toBe("ok");
    expect(readGoogle([real], home)).toMatchObject({ health: "outage", says: "Gmail: Delays in delivery" });
    // one list for everything: Gemini is only told of what touches it
    expect(readGoogle([real], home, /^gemini/i).health).toBe("ok");
    const both = { ...real, affected_products: [{ title: "Gmail" }, { title: "Gemini" }] };
    expect(readGoogle([both], home, /^gemini/i).health).toBe("outage");
  });
  it("Meta: by the parts asked for", () => {
    const org = (id: string, status: string) => ({
      id,
      name: id,
      services: [{ id: 1, name: "Platform Status", status }],
    });
    const list = [org("messenger", "No known issues"), org("graph-api", "High disruptions")];
    expect(readMeta(list, ["messenger"])).toMatchObject({ health: "ok", says: "No known issues" });
    expect(readMeta(list, ["graph-api"])).toMatchObject({ health: "outage", says: "Trouble with graph-api" });
    expect(() => readMeta(list, ["gone"])).toThrow();
  });
  it("Xbox", () => {
    const category = (name: string, status: string) =>
      `<Category><Id>1</Id><Name>${name}</Name><Status><Name>${status}</Name><Id>1</Id></Status><Scenarios/></Category>`;
    const xml = (...all: string[]) => `<ServiceStatus><CoreServices>${all.join("")}</CoreServices></ServiceStatus>`;
    expect(readXbox(xml(category("Account &amp; profile", "None"))).parts[0]).toMatchObject({
      name: "Account & profile",
      health: "ok",
    });
    expect(readXbox(xml(category("Store", "Impacted")))).toMatchObject({
      health: "trouble",
      says: "Trouble with store",
    });
    expect(() => readXbox("<html>sorry</html>")).toThrow();
  });
  it("Apple: wrapped in a call or not, and one service down is not Apple down", () => {
    const list = (events: object[]) => JSON.stringify({ services: [{ serviceName: "App Store", events }] });
    expect(readApple(`jsonCallback(${list([])});`)).toMatchObject({ health: "ok" });
    expect(readApple(list([{ eventStatus: "ongoing", statusType: "Outage", epochStartDate: 5 }]))).toMatchObject({
      health: "trouble",
      says: "App Store: Outage",
    });
    expect(readApple(list([{ eventStatus: "resolved", statusType: "Outage" }])).health).toBe("ok");
  });
  it("PlayStation", () => {
    const list = (status: object[]) => ({
      countries: [{ countryCode: "US", services: [{ serviceId: "a", serviceName: "Store", status }] }],
    });
    expect(readPlaystation(list([])).health).toBe("ok");
    expect(readPlaystation(list([{ statusType: "Outage" }]))).toMatchObject({
      health: "outage",
      says: "Trouble with Store",
    });
  });
  it("AWS: names the regions", () => {
    const event = {
      date: "1772369485",
      region_name: "UAE",
      service_name: "Multiple services",
      summary: "Region Availability",
      status: "3",
    };
    expect(readAws([event])).toMatchObject({ health: "trouble", says: "Trouble in UAE" });
    expect(readAws([]).health).toBe("ok");
  });
  describe("Microsoft", () => {
    const work = { Status: "Available", Title: "" };
    const home = (status = "Operational", title = "") => [
      { ServiceDisplayName: "Microsoft Copilot", Status: "Operational", Title: "" },
      {
        ServiceDisplayName: "Microsoft Teams Free",
        Status: status,
        Title: title,
        AuthoredDateTime: "2026-12-28T10:00:00+00:00",
      },
      { ServiceDisplayName: "Microsoft 365 (Consumer)", Status: "Unknown", Title: "" },
    ];
    it("puts what companies pay for and what people use at home in one word", () => {
      const all = readMicrosoft(work, home());
      expect(all).toMatchObject({ health: "ok", says: "No widespread issue", incidents: [] });
      // what it doesn't know of isn't called well
      expect(all.parts.map((p) => p.name)).toEqual(["Copilot", "Teams"]);
      expect(readMicrosoft({ Status: "Down", Title: "Can't sign in" }, home())).toMatchObject({
        health: "trouble",
        says: "Can't sign in",
      });
    });
    it("one app in trouble is named, and the others are left alone", () => {
      const all = readMicrosoft(work, home("Service degradation", "Calls drop"));
      expect(all.incidents).toMatchObject([
        { title: "Teams: Calls drop", level: "warning", since: Date.UTC(2026, 11, 28, 10) },
      ]);
      expect(onlyOf(all, "Teams")).toMatchObject({ health: "trouble", says: "Teams: Calls drop" });
      expect(onlyOf(all, "Copilot")).toMatchObject({ health: "ok", incidents: [] });
      expect(() => onlyOf(all, "Clippy")).toThrow();
    });
    it("no answer isn't a good one", () => {
      expect(() => readMicrosoft({}, home())).toThrow();
      expect(() => readMicrosoft(work, [])).toThrow();
    });
  });
  it("xAI: one trouble in many places is one trouble", () => {
    const post = (where: string, id: string, state: string, severity: string) =>
      `<item><title>[${where}] Slow answers</title><link>https://status.x.ai/${id}</link><guid isPermaLink="false">${id}</guid>
      <description><![CDATA[<h3>Status: ${state}</h3><p>Severity: ${severity}</p><hr />]]></description>
      <pubDate>Mon, 28 Dec 2026 12:00:00 GMT</pubDate></item>`;
    const feed = (...items: string[]) => `<rss version="2.0"><channel>${items.join("")}</channel></rss>`;
    const old = post("Grok: grok.com", "a", "RESOLVED", "outage");
    expect(readXai(feed(old))).toMatchObject({ health: "ok", says: "All systems operational" });
    const build = readXai(
      feed(post("Grok Build: iOS", "b", "ACTIVE", "outage"), post("Grok Build: Desktop", "b", "ACTIVE", "outage"), old),
    );
    expect(build.health).toBe("trouble");
    expect(build.incidents).toMatchObject([{ title: "Grok Build: Slow answers", level: "alert" }]);
    // what everybody means by Grok
    expect(readXai(feed(post("Grok: grok.com", "c", "ACTIVE", "outage")))).toMatchObject({
      health: "outage",
      incidents: [{ level: "critical" }],
    });
    expect(readXai(feed(post("Origin", "d", "ACTIVE", "disruption"))).incidents[0].level).toBe("warning");
    expect(() => readXai(feed("<item><title>New look</title><description>Hello</description></item>"))).toThrow();
  });
  it("DeepSeek: the English is in the brackets", () => {
    const feed = (title: string, state: string) =>
      `<rss version="2.0"><channel><item><title>${title}</title><description>&lt;p&gt;&lt;strong&gt;Status:&lt;/strong&gt; ${state}&lt;/p&gt;</description><pubDate>Sat, 26 Dec 2026 14:50:00 +0800</pubDate></item></channel></rss>`;
    const slow = "DeepSeek API 性能下降（DeepSeek API Degraded Performance）";
    expect(readDeepseek(feed(slow, "Resolved")).health).toBe("ok");
    expect(readDeepseek(feed(slow, "Investigating"))).toMatchObject({
      health: "trouble",
      incidents: [{ title: "DeepSeek API Degraded Performance", level: "warning" }],
    });
    expect(readDeepseek(feed("DeepSeek Platform Service is not available", "Identified")).incidents[0].level).toBe(
      "alert",
    );
  });
  it("Azure: what is on the list is going on", () => {
    const xml = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel>${items}</channel></rss>`;
    expect(readAzure(xml(""))).toMatchObject({ health: "ok", incidents: [] });
    const item = "<item><title>Storage &amp;amp; more</title><pubDate>Mon, 28 Dec 2026 12:00:00 Z</pubDate></item>";
    expect(readAzure(xml(item))).toMatchObject({
      health: "trouble",
      incidents: [{ level: "alert", since: Date.UTC(2026, 11, 28, 12) }],
    });
    expect(() => readAzure("<html>sorry</html>")).toThrow();
  });
  it("Fastly: a thread is open until one of its posts says it is over", () => {
    const post = (id: number, title: string, text: string, day: number) =>
      `<item><title>${title}</title><description>&lt;p&gt;${text}&lt;/p&gt;</description><link>https://x/${id}</link><guid isPermaLink="false">/${id}/9</guid><pubDate>${new Date(Date.UTC(2026, 11, day)).toUTCString()}</pubDate></item>`;
    const read = (...all: string[]) =>
      readFastly(`<rss version="2.0"><channel>${all.join("")}</channel></rss>`, Date.UTC(2026, 11, 28));
    expect(read(post(1, "Errors", "resolved", 28), post(1, "Errors", "looking", 27)).incidents).toEqual([]);
    expect(read(post(1, "Errors", "looking", 28), post(1, "Errors", "looking", 27))).toMatchObject({
      health: "trouble",
      incidents: [{ title: "Errors", level: "warning", since: Date.UTC(2026, 11, 27) }],
    });
    // forgotten, announced, told afterwards
    expect(read(post(1, "Errors", "looking", 20)).incidents).toEqual([]);
    expect(read(post(1, "Errors", "looking", 30)).incidents).toEqual([]);
    expect(read(post(1, "Retrospective: Errors", "it was", 28)).incidents).toEqual([]);
    expect(read(post(1, "Capacity Expansion", "more room", 28))).toMatchObject({ health: "ok", works: [{}] });
  });
  it("Let's Encrypt, on status.io", () => {
    const at = (status_code: number, o = {}) => ({
      result: {
        status_overall: { status: "Partial Service Disruption", status_code },
        status: [
          { id: "a", name: "acme-v02 (Production)", status_code },
          { id: "b", name: "acme-staging-v02 (Staging)", status_code: 500 },
        ],
        incidents: [],
        maintenance: { active: [] },
        ...o,
      },
    });
    expect(readStatusIo(at(100), "https://x")).toMatchObject({ health: "ok", parts: [{ id: "a" }] });
    const incidents = [{ name: "No certificates", datetime_open: "2026-12-28T06:00:00Z" }];
    expect(readStatusIo(at(400, { incidents }), "https://x")).toMatchObject({
      health: "trouble",
      says: "No certificates",
      incidents: [{ level: "alert" }],
    });
    expect(() => readStatusIo({}, "https://x")).toThrow();
  });
});
