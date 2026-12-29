import { describe, expect, it } from "vitest";
import { places } from "../world/places";
import { EMPTY, type Case, type Identity, type Side, type Speed } from "./case";
import { deduce, fibreMs } from "./deduce";
import { numbers, quality } from "./quality";
import { report } from "./report";

const flat = (ms: number, n = 20) => Array.from({ length: n }, () => ms);
const side = (mbps: number, delay: number): Side => ({ mbps, series: [], bytes: 1e8, ms: 8000, delays: flat(delay) });
const speed = (o: Partial<Speed> = {}): Speed => ({
  idle: flat(20),
  down: side(190, 25),
  up: side(170, 25),
  resent: 0,
  ...o,
});
const WHO: Identity = {
  ip: "203.0.113.7",
  v6: "2001:db8::7",
  country: "MA",
  colo: "MAD",
  http: "http/2",
  tls: "TLSv1.3",
  kex: "X25519",
  warp: false,
  gateway: false,
  asn: 64500,
  provider: "Example Telecom",
  prefix: "203.0.113.0/24",
  since: null,
  hostname: null,
};
const HERE = {
  browser: "Chrome",
  os: "Linux",
  cores: 8,
  memory: 8,
  zone: "Africa/Casablanca",
  language: "en",
  link: null,
};
const c = (o: Partial<Case>): Case => ({ ...EMPTY, ...o });
const ids = (x: Case, past = [] as Parameters<typeof deduce>[1]) => deduce(x, past).map((f) => f.id);

it("nothing gathered, nothing claimed", () => {
  expect(deduce(EMPTY)).toEqual([]);
  expect(quality(EMPTY)).toBeNull();
  expect(Object.values(numbers(EMPTY)).every((v) => v === null)).toBe(true);
});

describe("under load", () => {
  it("a calm line is told so", () => {
    expect(ids(c({ speed: speed() }))).toEqual(["calm"]);
  });
  it("a line that chokes on uploads says uploads, and what to set the router to", () => {
    const [f] = deduce(c({ speed: speed({ up: side(100, 320) }) }));
    expect(f).toMatchObject({ id: "bloat", weight: "bad", title: "The line chokes during an upload" });
    expect(f.fix).toContain("162 Mbps down, 85 Mbps up");
  });
  it("no loaded delay, no claim either way", () => {
    expect(ids(c({ speed: speed({ down: null, up: null }) }))).toEqual([]);
  });
});

describe("losses", () => {
  it("not measured is not zero", () => {
    const x = c({ speed: speed(), steady: { missing: null, freezes: [] } });
    expect(ids(x)).not.toContain("missing");
    expect(numbers(x).missing).toBeNull();
    expect(report(x, null, [], "x")).toContain("Packets lost: not measured");
  });
  it("1% is worth a word and 5% is bad", () => {
    const at = (missing: number) => deduce(c({ steady: { missing, freezes: [] } }))[0];
    expect(at(0.009)).toBeUndefined();
    expect(at(0.01)).toMatchObject({ id: "missing", weight: "warn" });
    expect(at(0.05).weight).toBe("bad");
  });
  it("freezes are bad, however fast the line", () => {
    expect(deduce(c({ steady: { missing: 0, freezes: [1200, 3400] } }))[0]).toMatchObject({
      id: "freezes",
      weight: "bad",
      title: "The line froze 2 times",
    });
  });
});

it("what the server sent again is a number, not an accusation: a good line shows 14% while it is being filled", () => {
  expect(ids(c({ speed: speed({ resent: 0.14 }) }))).toEqual(["calm"]);
});

describe("who and where", () => {
  it("a clock in Morocco and an address in Spain", () => {
    expect(ids(c({ device: HERE, who: { ...WHO, country: "ES" } }))).toContain("elsewhere");
    expect(ids(c({ device: HERE, who: WHO }))).not.toContain("elsewhere");
  });
  it("an old name for a time zone is the same place", () => {
    expect(places.zone("Asia/Calcutta")).toEqual(places.zone("Asia/Kolkata"));
  });
  it("two public addresses are only compared like with like", () => {
    const udp = { open: true, ip: "198.51.100.1", nat: null };
    expect(ids(c({ who: WHO, udp }))).toContain("two-exits");
    expect(ids(c({ who: { ...WHO, ip: "2001:db8::1" }, udp }))).not.toContain("two-exits");
  });
  it("UDP is only called blocked where the web works", () => {
    const udp = { open: false, ip: null, nat: null };
    expect(ids(c({ udp }))).not.toContain("udp");
    expect(ids(c({ udp, who: WHO }))).toContain("udp");
  });
});

describe("Apple's Private Relay", () => {
  const relay = { ...WHO, ip: "172.224.226.1" };
  const iphone = { ...HERE, os: "iOS" };
  it("is seen by the address, on a device that has it", () => {
    expect(ids(c({ who: relay, device: iphone }))).toContain("relay-on");
    expect(ids(c({ who: relay, device: HERE }))).not.toContain("relay-on");
    expect(ids(c({ who: { ...relay, warp: true }, device: iphone }))).not.toContain("relay-on");
    expect(ids(c({ who: WHO, device: iphone }))).not.toContain("relay-on");
  });
  it("a network that turns it away matters to whoever could use it", () => {
    const refused = (device: typeof HERE) =>
      deduce(c({ who: WHO, device, apple: { allowed: false } })).find((f) => f.id === "relay-refused")?.weight;
    expect(refused(iphone)).toBe("warn");
    expect(refused(HERE)).toBe("note");
    expect(ids(c({ who: WHO, device: iphone, apple: { allowed: true } }))).not.toContain("relay-refused");
  });
});

describe("services", () => {
  const of = (silent: number) => Array.from({ length: 10 }, (_, i) => ({ name: `S${i}`, ok: i >= silent, ms: 100 }));
  it("a few silent ones are named; if most are, it is the line's business and not theirs", () => {
    expect(deduce(c({ services: of(2) }))[0].title).toBe("S0 and S1 don't answer");
    expect(ids(c({ services: of(0) }))).toEqual([]);
    expect(ids(c({ services: of(7) }))).toEqual([]);
  });
  it("a company that admits its trouble clears your line, and one that is fine points at what is between", () => {
    const official = (health: "ok" | "outage") => ({
      S0: { health, says: "Major outage", incidents: [], parts: [] },
      S1: null,
    });
    const [down] = deduce(c({ services: of(1), official: official("outage") }));
    expect(down).toMatchObject({ id: "theirs", confidence: "likely", title: "S0 is down, and it isn't you" });
    const [blocked] = deduce(c({ services: of(1), official: official("ok") }));
    expect(blocked).toMatchObject({ id: "services", confidence: "likely" });
    expect(blocked.because).toContain("Official status of S0: operational.");
    expect(ids(c({ services: of(2), official: official("outage") }))).toEqual(["theirs", "services"]);
  });
  it("what was blocked on this side accuses nobody, and leaves the others their say", () => {
    const all = of(2);
    const services = [{ ...all[0], ms: 2, blocked: true as const }, ...all.slice(1)];
    const [silent, blocked] = deduce(c({ services }));
    expect(silent).toMatchObject({ id: "services", title: "S1 doesn't answer" });
    expect(silent.because[0]).toBe("Asked 9 services, 1 gave no answer.");
    expect(blocked).toMatchObject({ id: "blocked", weight: "note", title: "A service is blocked on your side" });
  });
  it("an app is judged by the page that speaks of it", () => {
    const services = [...of(0), { name: "Teams", ok: false, ms: 6000 }];
    const told = { health: "trouble" as const, says: "Teams: Calls drop", incidents: [], parts: [] };
    const [down] = deduce(c({ services, official: { "Microsoft 365": told } }));
    expect(down).toMatchObject({ id: "theirs", title: "Teams is down, and it isn't you" });
    expect(down.because).toEqual(["Microsoft 365 says: Teams: Calls drop."]);
  });
  it("says when your own data centre is in repair, and not when another is", () => {
    const with_ = (colo: string) =>
      c({
        who: WHO,
        official: {
          Cloudflare: {
            health: "ok",
            says: "",
            incidents: [],
            parts: [{ id: "1", name: `Madrid, Spain - (${colo})`, health: "maintenance" }],
          },
        },
      });
    expect(ids(with_("MAD"))).toContain("colo");
    expect(ids(with_("LIS"))).not.toContain("colo");
  });
});

describe("the long way round", () => {
  const world = (ms: Record<string, number>) =>
    ["us-east-1", "eu-central-1", "sa-east-1", "ap-northeast-1", "af-south-1"].map((id) => {
      const least = fibreMs(places.km(places.zone(HERE.zone)!, places.region(id)!));
      return { id, ms: ms[id] ?? least * 1.6 };
    });
  it("names the worst city, only when it is well past what distance explains", () => {
    expect(ids(c({ device: HERE, who: WHO, world: world({}) }))).not.toContain("detour");
    const f = deduce(c({ device: HERE, who: WHO, world: world({ "sa-east-1": 400 }) })).find((x) => x.id === "detour");
    expect(f?.title).toContain("São Paulo");
  });
  it("a near city is never a detour: there the servers' own time outweighs the way", () => {
    // Frankfurt, about 22 ms of fibre away
    expect(ids(c({ device: HERE, who: WHO, world: world({ "eu-central-1": 90 }) }))).not.toContain("detour");
  });
  it("behind a VPN the clock's city is no starting point", () => {
    const x = c({ device: HERE, who: { ...WHO, country: "ES" }, world: world({ "sa-east-1": 400 }) });
    expect(ids(x)).not.toContain("detour");
  });
});

it("slower than usual needs three runs to know the usual", () => {
  const past = (n: number) => Array.from({ length: n }, () => ({ at: 0, down: 190, up: 170, idle: 20 }));
  const x = c({ speed: speed({ down: side(60, 25) }) });
  expect(ids(x, past(2))).not.toContain("slower");
  expect(ids(x, past(3))).toContain("slower");
  expect(ids(c({ speed: speed() }), past(3))).not.toContain("slower");
});

it("the worst comes first", () => {
  const f = deduce(c({ who: WHO, speed: speed(), steady: { missing: 0.02, freezes: [2000] } }));
  expect(f.map((x) => x.weight)).toEqual(["bad", "warn", "good"]);
});

describe("what it is good for", () => {
  const of = (x: Case) => Object.fromEntries(quality(x)!.map((q) => [q.use, q]));
  it("a fine line is great at everything", () => {
    const q = of(c({ speed: speed(), steady: { missing: 0, freezes: [] } }));
    expect(Object.values(q).map((x) => x.score)).toEqual([5, 5, 5]);
    expect(q.Gaming.held).toBe("nothing holds it back");
  });
  it("each use names what holds it back", () => {
    const q = of(c({ speed: speed({ idle: flat(90), down: side(20, 95), up: side(1, 95) }) }));
    expect(q.Streaming).toMatchObject({ score: 3, held: "20 Mbps download" });
    expect(q.Gaming).toMatchObject({ score: 3, held: "90 ms delay" });
    expect(q.Calls).toMatchObject({ score: 2, held: "1.0 Mbps upload" });
  });
  it("a line that freezes is great for nothing live, however fast; a film has seconds in store", () => {
    const at = (...freezes: number[]) => {
      const q = of(c({ speed: speed(), steady: { missing: null, freezes } }));
      return [q.Streaming.score, q.Gaming.score, q.Calls.score];
    };
    expect(at(1300)).toEqual([5, 3, 3]);
    expect(at(1300, 6000)).toEqual([4, 1, 1]);
    expect(of(c({ speed: speed(), steady: { missing: null, freezes: [1300] } })).Gaming.held).toBe("a freeze of 1.3 s");
  });
  it("a game is played in a city, not at the provider's door", () => {
    const world = [
      { id: "eu-west-3", ms: 95 },
      { id: "us-east-1", ms: 160 },
    ];
    const q = of(c({ speed: speed(), world }));
    expect(q.Gaming).toMatchObject({ score: 3, held: "95 ms to Paris, the nearest game servers" });
    expect(q.Streaming.score).toBe(5);
  });
  it("without UDP there is hardly a game, and a poor call", () => {
    const udp = (o: object) => of(c({ speed: speed(), udp: { open: true, ip: null, nat: "easy", ...o } }));
    expect(udp({})).toMatchObject({ Gaming: { score: 5 }, Calls: { score: 5 } });
    expect(udp({ nat: "strict" })).toMatchObject({ Gaming: { score: 3 }, Calls: { score: 4 } });
    expect(udp({ open: false, nat: null })).toMatchObject({ Gaming: { score: 1 }, Calls: { score: 2 } });
  });
  it("what wasn't measured is said so, and holds nothing back", () => {
    const { Gaming } = of(c({ speed: speed() }));
    const loss = Gaming.checks.find((x) => x.name === "loss");
    expect(loss).toMatchObject({ says: "not measured", score: null });
    expect(Gaming.score).toBe(5);
  });
  it("a call suffers from a busy line and from lost packets", () => {
    expect(of(c({ speed: speed({ up: side(170, 700) }) })).Calls.held).toContain("while the line is busy");
    expect(of(c({ speed: speed(), steady: { missing: 0.03, freezes: [] } })).Calls.score).toBeLessThan(4);
  });
  it("a line that swings about once it is full isn't called crystal clear", () => {
    // 245 ms more than at rest, as in the lab's home with a long queue: borne evenly, a call survives that
    const busy = (...delays: number[]) => of(c({ speed: speed({ up: { ...side(10, 0), delays } }) })).Calls;
    expect(busy(265, 265, 265, 265, 265, 265).score).toBe(5);
    const swings = busy(110, 265, 180, 430, 150, 330, 265, 120, 390, 300, 200);
    expect(swings.score).toBeLessThan(4);
    expect(swings.held).toContain("while the line is busy");
    // a question that nobody answered is a silence, and counted as one: it says nothing of the rhythm
    expect(busy(265, 265, 3000, 265, 265, 265).score).toBe(5);
  });
  it("an evening that stumbles is no evening for a match", () => {
    const long = { minutes: 40, rough: 8, shaky: 4, spikes: 50, lost: 9, score: 2 as const };
    const gaming = quality(c({ speed: speed() }), long)!.find((q) => q.use === "Gaming")!;
    expect(gaming).toMatchObject({ score: 2, held: "12 unsteady minutes of 40" });
  });
  it("past every limit is a 1", () => {
    expect(of(c({ speed: speed({ idle: flat(900) }) })).Gaming.score).toBe(1);
  });
  it("a use is only judged when what it needs was measured", () => {
    const q = of(c({ speed: speed({ down: null }) }));
    expect(q.Calls.score).toBe(5);
    expect(q.Streaming).toBeUndefined();
    expect(Object.keys(of(c({ speed: speed({ down: null, up: null }) })))).toEqual(["Gaming"]);
    expect(quality(c({ speed: speed({ idle: [], down: null, up: null }) }))).toBeNull();
  });
});

describe("whom the line believes", () => {
  const routes = (o: Partial<NonNullable<Case["routes"]>>) => ({ refuses: null, signed: null, hidden: null, ...o });
  it("a provider that follows false routes is named, and one that refuses them gets its due", () => {
    expect(ids(c({ routes: routes({ refuses: false }) }))).toContain("fooled");
    expect(ids(c({ routes: routes({ refuses: true }) }))).toContain("careful");
  });
  it("what couldn't be told accuses nobody and clears nobody", () => {
    const found = ids(c({ routes: routes({}), lookups: { checks: null, by: [] } }));
    expect(found).not.toContain("fooled");
    expect(found).not.toContain("careful");
    expect(found).not.toContain("forged-names");
  });
  it("addresses signed for another network are trouble, unsigned ones are only a pity", () => {
    expect(ids(c({ who: WHO, routes: routes({ signed: "wrong" }) }))).toContain("signed-wrong");
    expect(ids(c({ who: WHO, routes: routes({ signed: "no" }) }))).not.toContain("signed-wrong");
  });
  it("a name server that believes forged names is told on", () =>
    expect(ids(c({ lookups: { checks: false, by: [] } }))).toContain("forged-names"));
  it("the report says it in the words a provider knows, and what isn't known isn't a no", () => {
    const told = report(
      c({
        who: WHO,
        routes: routes({ refuses: false }),
        lookups: { checks: null, by: [{ asn: 13335, name: "Cloudflare" }] },
      }),
      null,
      [],
      "https://speed.example",
    );
    expect(told).toContain("Refuses hijacked routes (RPKI): no");
    expect(told).toContain("Refuses forged names (DNSSEC): not known");
    expect(told).toContain("Names looked up by: Cloudflare (AS13335)");
  });
});

it("a dead line has no news of IPv6", () => {
  const reply = (ok: boolean) => ({ ok, ms: 20, late: false });
  const seen = (numbers: boolean, v6: boolean | null): Case => ({
    ...EMPTY,
    who: { ip: "203.0.113.7", v6: null, country: "MA" } as Case["who"],
    scene: {
      byNumber: [{ who: "Cloudflare", ...reply(numbers) }],
      v6: v6 === null ? null : reply(v6),
    } as Case["scene"],
  });
  const says = (c: Case) => deduce(c, []).some((f) => f.id === "v6");
  expect(says(seen(true, false))).toBe(true);
  expect(says(seen(false, false))).toBe(false);
  expect(says(seen(true, null))).toBe(false);
  expect(says(seen(true, true))).toBe(false);
});
