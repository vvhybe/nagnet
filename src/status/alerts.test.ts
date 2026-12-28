import { describe, expect, it } from "vitest";
import { alertsNow, alertsOf, countOf, levelOf } from "./alerts";
import type { Incident, Level, Official } from "./read";

const incident = (title: string, level: Level, since = 1): Incident => ({ title, level, since, url: null });
const told = (o: Partial<Official>): Official => ({ health: "ok", says: "fine", incidents: [], parts: [], ...o });
const boards = [{ name: "Cloudflare", base: true }, { name: "Akamai", base: true }, { name: "Zoom" }];

describe("what one company says", () => {
  it("nothing, when all is well", () => {
    expect(alertsOf("Akamai", told({}))).toEqual([]);
    expect(alertsOf("Akamai", null)).toEqual([]);
  });
  it("the worst first, and of two alike the newer", () => {
    const incidents = [
      incident("small", "warning", 9),
      incident("old", "alert", 1),
      incident("new", "alert", 5),
      incident("down", "critical", 1),
    ];
    const all = alertsOf("Akamai", told({ health: "trouble", incidents }));
    expect(all.map((a) => a.title)).toEqual(["down", "new", "old", "small"]);
    expect(levelOf(all)).toBe("critical");
    expect(countOf(all)).toEqual([
      { level: "critical", n: 1 },
      { level: "alert", n: 2 },
      { level: "warning", n: 1 },
    ]);
  });
  it("those who only say that they are unwell are heard too, once", () => {
    const unwell = told({ health: "outage", says: "Major outage" });
    expect(alertsOf("Zoom", unwell, "https://x")).toMatchObject([
      { title: "Major outage", level: "critical", url: "https://x" },
    ]);
    expect(alertsOf("Zoom", { ...unwell, incidents: [incident("No sound", "alert")] })).toHaveLength(1);
  });
  it("an incident without a rating counts as a small one: the page can be newer than the function it asks", () => {
    const old = { title: "Region down", since: 1, url: null } as Incident;
    expect(alertsOf("AWS", told({ health: "trouble", incidents: [old] }))).toMatchObject([{ level: "warning" }]);
  });
  it("trouble that gets worse is news again", () => {
    const at = (level: Level) => alertsOf("Zoom", told({ incidents: [incident("No sound", level)] }))[0].id;
    expect(at("warning")).not.toBe(at("critical"));
    expect(at("warning")).toBe(at("warning"));
  });
});

describe("everything at once", () => {
  it("work on the backbone is news, work on one app isn't", () => {
    const works = [incident("Moving racks", "info")];
    const official = { Akamai: told({ works }), Zoom: told({ works }) };
    expect(alertsNow({ official, boards }).map((a) => a.who)).toEqual(["Akamai"]);
  });
  it("your own line comes before everybody else's", () => {
    const official = { Akamai: told({ incidents: [incident("down", "critical", 9)] }) };
    const all = alertsNow({ official, boards, line: { title: "It breaks at your router", since: 3, out: true } });
    expect(all.map((a) => a.who)).toEqual(["Your line", "Akamai"]);
  });
  it("a line that mostly works is a warning, first among the warnings", () => {
    const official = {
      Akamai: told({ incidents: [incident("down", "critical", 9)] }),
      Zoom: told({ incidents: [incident("slow", "warning", 9)] }),
    };
    const line = { title: "Some places answer and others don't", since: 0, out: false };
    const all = alertsNow({ official, boards, line });
    expect(all.map((a) => `${a.who} ${a.level}`)).toEqual(["Akamai critical", "Your line warning", "Zoom warning"]);
  });
  it("of Cloudflare's data centres only the one you reach", () => {
    const parts = [
      { id: "1", name: "Casablanca, Morocco - (CMN)", health: "maintenance" as const },
      { id: "2", name: "Lisbon, Portugal - (LIS)", health: "trouble" as const },
    ];
    const official = { Cloudflare: told({ parts }) };
    expect(alertsNow({ official, boards })).toEqual([]);
    expect(alertsNow({ official, boards, colo: "CMN" })).toMatchObject([{ level: "info" }]);
    expect(alertsNow({ official, boards, colo: "LIS" })).toMatchObject([{ level: "warning" }]);
  });
  it("two that stand on one feed say it once", () => {
    const same = told({ incidents: [incident("Sign-in fails", "alert")] });
    const all = alertsNow({ official: { Akamai: same, Zoom: same }, boards });
    expect(all).toHaveLength(1);
  });
  it("your own provider going silent is news too", () => {
    const silent = told({ health: "trouble", incidents: [incident("30% of its networks have gone silent", "alert")] });
    const nearby = { provider: silent, country: told({}) };
    expect(alertsNow({ official: {}, boards, nearby })).toMatchObject([{ who: "Your provider", level: "alert" }]);
  });
});
