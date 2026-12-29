import { describe, expect, it } from "vitest";
import type { Reply } from "../detective/case";
import { askerIn, checked, together } from "./lookups";
import { readSigned, refusal } from "./routes";
import { judge, onwards, readPlaces, type Mine, type Place } from "./world";

const reply = (o: Partial<Reply> = {}): Reply => ({ ok: true, ms: 40, late: false, ...o });
const answers = reply();
const refused = reply({ ok: false, ms: 900 });
const late = reply({ ok: false, ms: 4000, late: true });

describe("hijacked routes", () => {
  it("whoever reaches the false address follows false routes", () => expect(refusal(answers, answers)).toBe(false));
  it("silence is a refusal, however it comes", () => {
    expect(refusal(answers, refused)).toBe(true);
    expect(refusal(answers, late)).toBe(true);
  });
  it("where the honest one is silent too, nothing is proven", () => expect(refusal(late, late)).toBeNull());
  it("a blocker in the browser isn't a careful provider", () =>
    expect(refusal(answers, reply({ ok: false, ms: 2 }))).toBeNull());
  it("reads whether a block is signed", () => {
    const told = (status?: string) => readSigned({ data: { status } });
    expect(["valid", "unknown", "invalid_asn", "invalid_length", undefined].map(told)).toEqual([
      ...["yes", "no", "wrong", "wrong"],
      null,
    ]);
    expect(readSigned({})).toBeNull();
  });
});

describe("who looks up names", () => {
  it("hears who asked for our name, however it is spelled, and for no other", () => {
    const told = (qname: string) => JSON.stringify({ remoteIp: "203.0.113.53", qname });
    expect(askerIn(told("1A2b3c4D.TeST.dnscheck.tools."), "1a2b3c4d")).toBe("203.0.113.53");
    expect(askerIn(told("ffffffff.test.dnscheck.tools."), "1a2b3c4d")).toBeNull();
    expect(askerIn("hello", "1a2b3c4d")).toBeNull();
    expect(askerIn("{}", "1a2b3c4d")).toBeNull();
  });
  it("a forged name that opens is proof, and one that doesn't only beside a right one that does", () => {
    expect(checked(answers, answers)).toBe(false);
    expect(checked(answers, refused)).toBe(true);
    expect(checked(answers, late)).toBeNull();
    expect(checked(refused, refused)).toBeNull();
  });
  it("one that opens outweighs any that didn't", () => {
    expect(together([true, false])).toBe(false);
    expect(together([null, true])).toBe(true);
    expect(together([null, null])).toBeNull();
  });
});

type Told = Parameters<typeof readPlaces>[0];
const told = (result: Partial<Told[number]["result"]>, probe = {}): Told[number] => ({
  probe: { country: "DE", city: "Berlin", asn: 64511, network: "Example Net", ...probe },
  result: { status: "finished", ...result },
});

describe("what other places say", () => {
  it("knows the visitor's own provider and country among them", () => {
    const from = [{ asn: 64500, country: "MA" }, { country: "MA" }, {}].map((p) => told({ statusCode: 200 }, p));
    const near = readPlaces(from, { asn: 64500, country: "MA" }).map((p) => p.near);
    expect(near).toEqual(["provider", "country", "far"]);
    expect(readPlaces(from, null).map((p) => p.near)).toEqual(["far", "far", "far"]);
  });
  it("turned away is still answered, and an error isn't well", () => {
    const read = [200, 301, 403, 503].map((statusCode) => readPlaces([told({ statusCode })], null)[0]);
    expect(read.map((p) => p.up)).toEqual([true, true, true, false]);
    expect(read.map((p) => p.says)).toEqual(["answers", "answers", "answers (403)", "error 503"]);
  });
  it("says why there was no answer, and doesn't call a lost helper a dead site", () => {
    const failed = (rawOutput: string) => readPlaces([told({ status: "failed", rawOutput })], null)[0];
    expect(failed("getaddrinfo ENOTFOUND nope.example")).toMatchObject({ up: false, says: "the name doesn't exist" });
    expect(failed("connect ECONNREFUSED 203.0.113.1:443")).toMatchObject({ up: false, says: "refused" });
    expect(readPlaces([told({ status: "offline" })], null)[0]).toMatchObject({ up: null, ms: null });
  });
  it("follows a signpost to where most are sent, and never to itself", () => {
    const to = (location: string, statusCode = 301) => told({ statusCode, headers: { location } });
    expect(onwards([to("https://www.a.example/"), to("https://www.a.example/x")], "a.example")).toBe("www.a.example");
    expect(
      onwards([to("https://de.a.example/"), to("https://a.example.org"), to("https://a.example.org")], "a.example"),
    ).toBe("a.example.org");
    expect(onwards([to("/en"), to("https://a.example/en")], "a.example")).toBeNull();
    expect(onwards([to("http://www.a.example/")], "a.example")).toBeNull();
    expect(onwards([to("https://www.a.example/", 503)], "a.example")).toBeNull();
  });
});

describe("whose fault it is", () => {
  const place = (up: boolean | null, o: Partial<Place> = {}): Place => ({
    ...{ near: "far", city: "Berlin", country: "DE", network: "Example Net", ms: up ? 90 : null },
    ...{ up, says: up ? "answers" : "no answer", ...o },
  });
  const verdict = (state: Mine["state"], places: Place[]) => judge("a.example", { mine: { state, ms: 100 }, places });
  const up = place(true);
  const down = place(false);

  it.each<[string, Mine["state"], Place[], string | null, RegExp]>([
    ["everybody gets through", "up", [up, up], null, /is up, for you too/],
    ["nobody does", "silent", [down, down], "critical", /down for everyone/],
    ["only the visitor doesn't", "silent", [up, up], "alert", /just you/],
    ["a blocker stopped it", "blocked", [up, up], "warning", /your side blocks it/],
    ["the site can't be tested from a page", "sealed", [up, up], null, /is up$/],
    ["only some get through", "up", [up, down], "warning", /not everyone/],
    [
      "the name is misspelled",
      "silent",
      [place(false, { says: "the name doesn't exist" })],
      "warning",
      /doesn't exist$/,
    ],
    ["no other place could be asked, but it answers", "up", [], null, /answers you$/],
    ["no other place could be asked, and it doesn't", "silent", [place(null)], "warning", /doesn't answer you/],
  ])("%s", (_, state, places, level, title) => {
    const v = verdict(state, places);
    expect(v.level).toBe(level);
    expect(v.title).toMatch(title);
  });
  it("errors everywhere are errors here too: a page can't see what a site answers", () => {
    const error = place(false, { says: "error 503" });
    expect(verdict("up", [error, error])).toMatchObject({ level: "alert", title: expect.stringMatching(/errors/) });
    expect(verdict("silent", [error, error]).level).toBe("critical");
  });
  it("tells a country that is kept out from a site that is half down", () => {
    const near = (near: Place["near"]) => place(false, { near });
    expect(verdict("silent", [near("provider"), near("country"), up, up]).title).toMatch(/not in your country/);
    expect(verdict("silent", [near("provider"), near("country"), up, down]).title).toMatch(/not everywhere/);
  });
  it("a name that only this network knows does exist", () => {
    const unknown = place(false, { says: "the name doesn't exist" });
    expect(verdict("up", [unknown, unknown])).toMatchObject({
      title: expect.stringMatching(/answers you, and nobody/),
    });
  });
  it("two neighbours aren't everyone", () => {
    const v = verdict("silent", [place(false, { near: "provider" }), place(false, { near: "country" })]);
    expect(v).toMatchObject({ level: "warning", title: expect.stringMatching(/nor your neighbours/) });
  });
  it("never says more than the answers do, whatever they are", () => {
    const [nobody, unheard, broken, unknown] = [
      ...[null, place(null), place(false, { says: "error 503" })],
      place(false, { says: "the name doesn't exist" }),
    ];
    const ways = [nobody, unheard, up, down, broken, unknown];
    const seats = (near: Place["near"]) => ways.map((w) => w && { ...w, near });
    const wrong = new Map<string, string>();
    for (const state of ["up", "silent", "blocked", "sealed"] as const)
      for (const a of seats("provider"))
        for (const b of seats("provider"))
          for (const c of seats("country"))
            for (const d of seats("far"))
              for (const e of seats("far")) {
                const places = [a, b, c, d, e].filter((p) => p !== null);
                const known = places.filter((p) => p.up !== null);
                const [ups, downs] = [known.filter((p) => p.up), known.filter((p) => !p.up)];
                const at = (near: Place["near"], all: Place[]) => all.filter((p) => p.near === near).length;
                // whoever is told that a site is sealed was told so by somebody it answered
                if (state === "sealed" && !ups.length) continue;
                const { title, detail } = verdict(state, places);
                const says = (what: RegExp, needs: boolean) => {
                  if (what.test(title) && !needs)
                    wrong.set(
                      String(what),
                      `${title} (${state}: ${places.map((p) => `${p.near} ${p.says}`).join(", ")})`,
                    );
                };
                says(/down for everyone/, state !== "up" && !ups.length && at("far", downs) > 0);
                says(/doesn't exist/, state !== "up" && !ups.length && known.every((p) => /exist/.test(p.says)));
                says(/doesn't answer you/, state !== "up");
                says(/just you/, state === "silent" && ups.length > 0 && !downs.length);
                says(/not at your provider/, at("provider", downs) > 0 && !at("provider", ups) && !at("far", downs));
                says(/not in your country/, at("country", downs) > 0 && !at("country", ups) && !at("far", downs));
                says(/ is up/, ups.length > 0);
                says(/for you too/, state === "up" && !downs.length);
                says(/answers/, state === "up" || /doesn't answer/.test(title));
                if (/NaN|undefined|null/.test(title + detail)) wrong.set("hole", title + detail);
              }
    expect([...wrong.values()]).toEqual([]);
  });
  it("names the provider when its other customers fail too, and clears it when they don't", () => {
    const at = (ok: boolean) => place(ok, { near: "provider", network: "Example Telecom" });
    expect(verdict("silent", [at(false), up])).toMatchObject({ title: expect.stringMatching(/not at your provider/) });
    expect(verdict("silent", [at(true), up]).detail).toMatch(/this wifi/);
    expect(verdict("silent", [up, up]).detail).toMatch(/or your provider/);
  });
});
