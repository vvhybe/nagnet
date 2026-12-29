import { describe, expect, it } from "vitest";
import type { Asked, Reply, RouterClue, Scene } from "./case";
import { CAUSES, type Cause } from "./causes";
import { HOPS, locate, NOTHING_KNOWN, type Afar, type Break, type Location } from "./locate";

/*
 * Whether the verdicts are right. Two ways to find out: every fault that is known, seen through every browser and
 * memory there is, and then everything that a page could see at all, whether a fault explains it or not.
 */

const NOW = Date.UTC(2027, 0, 15);
const IP = "192.168.1.1";

type Answer = (who: string) => Asked;
const say =
  (ok: boolean, ms: number, late = false): Answer =>
  (who) => ({ who, ok, ms, late });
const fine = say(true, 30);
/** Never answered. */
const lost = say(false, 5000, true);
/** Said no by this very device: no way out, no name server, or an extension. */
const here = say(false, 4);
/** Said no by somebody on the network, or after a handshake that ended badly. */
const near = say(false, 90);
/** What Linux says of a router that is gone, once it has given up calling for it. */
const gaveUp = say(false, 3060);

const both = (a: Answer, b: Answer = a) => [a("Cloudflare"), b("Google")];
const bare = ({ ok, ms, late }: Asked): Reply => ({ ok, ms, late });

/** What is asked, and how it ends: by number, by name, a new name, this site's own server, and over IPv6. */
type Seen = { number: Asked[]; name: Asked[]; fresh: Answer; own: Answer; v6?: Answer };
const ALL_LOST: Seen = { number: both(lost), name: both(lost), fresh: lost, own: lost };
const NO_WAY_OUT: Seen = { number: both(here), name: both(here), fresh: here, own: here };
const FINE: Seen = { number: both(fine), name: both(fine), fresh: fine, own: fine };

type Fault = {
  is: string;
  cause: Cause;
  /** The verdicts that name it. Any other has to be true at least, and list the cause among the others. */
  right: Break[];
  seen: Seen;
  online?: false;
  /** The device holds no address. */
  bare?: true;
  /** Whether a knock on the router's door is answered. */
  door: boolean;
  mobile?: true;
  /** Another cause looks the same and is likelier: this one only has to be among the others. */
  second?: true;
  /** The page was opened when it was already so. */
  fresh?: true;
  /** The router lives where nobody knocks, so it was never met. */
  strange?: true;
  /** Seen on this system only. */
  os?: string;
  at?: number;
  afar?: Afar;
};
const FAULTS: Fault[] = [
  { is: "nothing", cause: "fine", right: ["none"], door: true, seen: { ...FINE, v6: fine } },
  {
    is: "nothing, on a network that forbids strange name servers by number",
    cause: "fine",
    right: ["none"],
    door: true,
    seen: { ...FINE, number: both(lost) },
  },
  { is: "nothing, on mobile data", cause: "fine", right: ["none"], door: false, mobile: true, seen: FINE },
  {
    is: "the wifi is off",
    cause: "unplugged",
    right: ["no-link"],
    online: false,
    bare: true,
    door: false,
    seen: NO_WAY_OUT,
  },
  {
    is: "no address, and the system calls that offline",
    second: true,
    cause: "no-address",
    right: ["no-link"],
    online: false,
    bare: true,
    door: false,
    seen: NO_WAY_OUT,
  },
  { is: "no address", cause: "no-address", right: ["no-address"], bare: true, door: false, seen: NO_WAY_OUT },
  {
    is: "the router is frozen",
    cause: "router",
    right: ["router-silent"],
    door: false,
    seen: { ...ALL_LOST, name: both(here), fresh: here, own: here },
  },
  {
    is: "the router is frozen, on Linux",
    cause: "router",
    right: ["router-silent"],
    door: false,
    seen: { number: both(gaveUp), name: both(lost), fresh: lost, own: gaveUp },
  },
  {
    is: "the router is frozen, on a system that says so at once",
    cause: "router",
    right: ["router-silent"],
    door: false,
    os: "macOS",
    seen: NO_WAY_OUT,
  },
  {
    is: "the wifi is nearly out of reach",
    second: true,
    cause: "unplugged",
    right: ["router-silent"],
    door: false,
    seen: ALL_LOST,
  },
  { is: "the line is dead", cause: "line", right: ["past-router"], door: true, seen: ALL_LOST },
  {
    is: "the line is dead, and the router says no to names",
    cause: "line",
    right: ["past-router"],
    door: true,
    seen: { ...ALL_LOST, name: both(near), fresh: near },
  },
  {
    is: "the line is dead, and the router says so",
    cause: "line",
    right: ["turned-away"],
    door: true,
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  {
    is: "the whole provider is dark",
    cause: "line",
    right: ["provider-dark"],
    door: true,
    seen: ALL_LOST,
    afar: { ...NOTHING_KNOWN, provider: "60% of its networks have gone silent" },
  },
  {
    is: "a login page that answers for everybody",
    cause: "gate",
    fresh: true,
    right: ["turned-away"],
    door: true,
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  { is: "a login page that swallows everything", cause: "gate", right: [], door: true, seen: ALL_LOST },
  {
    is: "a login page, and a router that isn't at a usual address",
    cause: "gate",
    fresh: true,
    strange: true,
    right: ["turned-away"],
    door: false,
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  {
    is: "a firewall on the device that says no",
    cause: "guard",
    right: ["turned-away"],
    door: false,
    seen: NO_WAY_OUT,
  },
  { is: "a VPN that swallows everything", cause: "guard", right: [], door: false, seen: ALL_LOST },
  {
    is: "a clock that is years behind",
    cause: "clock",
    right: ["clock"],
    door: true,
    at: Date.UTC(2020, 0, 1),
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  {
    is: "a clock that is years ahead",
    second: true,
    cause: "clock",
    right: ["turned-away"],
    door: true,
    at: Date.UTC(2035, 0, 1),
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  { is: "no signal on mobile data", cause: "signal", right: ["mobile"], door: false, mobile: true, seen: ALL_LOST },
  {
    is: "the month's data is used up",
    cause: "allowance",
    right: ["mobile"],
    door: false,
    mobile: true,
    seen: { number: both(near), name: both(near), fresh: near, own: near },
  },
  {
    is: "the name server is dead, and some names are remembered",
    cause: "names",
    right: ["names"],
    door: true,
    seen: { ...FINE, fresh: lost },
  },
  {
    is: "the name server is dead",
    cause: "names",
    right: ["names"],
    door: true,
    seen: { ...FINE, name: both(lost), fresh: lost, own: lost },
  },
  {
    is: "the name server is dead on an IPv6 line",
    cause: "names",
    right: ["names"],
    door: true,
    seen: { number: both(here), name: both(lost), fresh: lost, own: lost, v6: fine },
  },
  {
    is: "the name server is dead, strange ones are forbidden, this site is remembered",
    cause: "names",
    right: [],
    door: true,
    seen: { ...ALL_LOST, own: fine },
  },
  {
    is: "an extension that blocks all strangers",
    cause: "blocker",
    right: ["blocked"],
    door: false,
    seen: { ...NO_WAY_OUT, own: fine },
  },
  {
    is: "an extension that blocks the name servers",
    cause: "blocker",
    right: ["blocked"],
    door: true,
    seen: { ...FINE, number: both(here), name: both(here) },
  },
  {
    is: "an extension that blocks Google",
    cause: "blocker",
    right: ["blocked"],
    door: true,
    seen: { ...FINE, number: both(fine, here), name: both(fine, here) },
  },
  {
    is: "a school that forbids strange name servers",
    cause: "filter",
    right: ["some-sites"],
    door: false,
    seen: { ...FINE, number: both(lost), name: both(lost) },
  },
  {
    is: "a school that refuses strange name servers",
    cause: "filter",
    right: ["some-sites"],
    door: false,
    seen: { ...FINE, number: both(near), name: both(near) },
  },
  {
    is: "a network that refuses all but a few places",
    cause: "filter",
    right: ["few"],
    door: false,
    seen: { number: both(near), name: both(near), fresh: near, own: fine },
  },
  {
    is: "a network that lets few places through",
    cause: "filter",
    right: ["few"],
    door: false,
    seen: { ...ALL_LOST, own: fine },
  },
  {
    is: "Cloudflare is down, and says so",
    cause: "theirs",
    right: ["some-sites"],
    door: true,
    seen: { ...FINE, number: both(lost, fine), name: both(lost, fine), own: lost },
    afar: { ...NOTHING_KNOWN, down: ["Cloudflare", "this site"] },
  },
  {
    is: "Google is down, and nobody knows yet",
    second: true,
    cause: "theirs",
    right: ["some-sites"],
    door: true,
    seen: { ...FINE, number: both(fine, lost), name: both(fine, lost) },
  },
  {
    is: "one question got lost",
    second: true,
    cause: "loss",
    right: ["some-sites"],
    door: true,
    seen: { ...FINE, name: both(fine, lost) },
  },
];

/** How much of the network this visitor's browser gives away. */
type Eyes = {
  what: string;
  worked: boolean;
  router: (door: boolean) => RouterClue;
  address: (bare: boolean) => boolean | null;
  own: boolean;
  type: boolean;
  os: string;
};
const knocking =
  (met: RouterClue["met"]) =>
  (door: boolean): RouterClue =>
    door ? { state: "answered", ip: IP, ms: 6, met: "here" } : { state: "silent", ip: met && IP, ms: null, met };
const shut = (state: "unasked" | "denied" | "unsupported") => (): RouterClue => ({
  state,
  ip: null,
  ms: null,
  met: null,
});
const ROUTERS: [string, Eyes["router"]][] = [
  ["met the router here", knocking("here")],
  ["met a router once", knocking("once")],
  ["may knock, met nobody", knocking(null)],
  ["hasn't asked to knock", shut("unasked")],
  ["may not knock", shut("denied")],
  ["can't knock", shut("unsupported")],
];
const EYES: Eyes[] = ROUTERS.flatMap(([what, router]) =>
  [true, false].flatMap((shows) =>
    [true, false].flatMap((own) =>
      [true, false].flatMap((type) =>
        [true, false].map((worked) => ({
          worked,
          what: `${what}, ${worked ? "worked before" : "just opened"}, ${shows ? "shows" : "hides"} the address, ${own ? "" : "no "}server of its own, ${type ? "tells" : "hides"} the kind of link`,
          router,
          address: (bare: boolean) => (shows ? !bare : null),
          ...{ own, type, os: type ? "Android" : "iOS" },
        })),
      ),
    ),
  ),
);
function sceneOf(f: Fault, eyes: Eyes): Scene {
  return {
    at: f.at ?? NOW,
    online: f.online ?? true,
    mobile: eyes.type ? !!f.mobile : null,
    worked: eyes.worked,
    address: eyes.address(!!f.bare),
    router: eyes.router(f.door),
    byNumber: f.seen.number,
    byName: f.seen.name,
    own: eyes.own ? bare(f.seen.own("")) : null,
    freshName: bare(f.seen.fresh("")),
    v6: f.seen.v6 ? bare(f.seen.v6("")) : { ok: false, ms: 2, late: false },
  };
}

describe("every fault, through every pair of eyes", () => {
  it.each(FAULTS.map((f) => [f.is, f] as const))("%s", (_, f) => {
    for (const eyes of EYES) {
      const l = locate(sceneOf(f, eyes), f.os ?? eyes.os, f.afar);
      if (f.strange && eyes.router(false).met) continue;
      // a page served from this device has no server to hear of, and then an extension looks like a wall
      const deaf =
        !eyes.own && ["blocker", "filter", "names"].includes(f.cause) && l.path[0].told.startsWith("Nothing");
      if (deaf) continue;
      expect([l.cause, ...l.or], `${eyes.what}: ${l.title}`).toContain(f.cause);
    }
  });
  it("no cause is left out", () => {
    expect([...new Set(FAULTS.map((f) => f.cause))].sort()).toEqual(Object.keys(CAUSES).sort());
  });
  it("and the eyes that see most give each its own name", () => {
    for (const f of FAULTS.filter((f) => f.right.length)) {
      const l = locate(sceneOf(f, { ...EYES[0], worked: !f.fresh }), f.os ?? EYES[0].os, f.afar);
      expect(f.right, `${f.is}: ${l.title}`).toContain(l.kind);
      if (!f.second) expect(l.cause, `${f.is}: ${l.title}`).toBe(f.cause);
    }
  });
});

// ---- everything that a page could see

const WAYS = [fine, lost, near, here];
const pairs = WAYS.flatMap((a, i) => WAYS.slice(i).map((b) => both(a, b)));
const doors = [ROUTERS[0][1](true), ...ROUTERS.map(([, router]) => router(false))];
const DARK: Afar = { provider: "60% of its networks have gone silent", down: ["Cloudflare", "Google", "this site"] };

function* everything(): Generator<[Scene, string, Afar]> {
  for (const router of doors)
    for (const address of [true, false, null])
      for (const online of [true, false])
        for (const mobile of [true, false, null])
          for (const worked of [true, false])
            for (const byNumber of pairs)
              for (const byName of pairs)
                for (const fresh of WAYS)
                  for (const own of [fine, lost, here, null]) {
                    const scene = {
                      ...{ at: NOW, online, mobile, worked, address, byNumber, byName },
                      ...{ router, own: own && bare(own("")), freshName: bare(fresh("")), v6: null },
                    };
                    yield [scene, "Android", NOTHING_KNOWN];
                  }
}
/** Where each cause has its place. What is certain has all its causes in one. */
const PLACE: Record<Cause, string> = {
  ...{ fine: "nowhere", unplugged: "link", "no-address": "link", clock: "device", router: "router", line: "provider" },
  ...{ signal: "provider", allowance: "provider", gate: "provider", guard: "device", names: "names" },
  ...{ blocker: "sites", filter: "sites", theirs: "sites", loss: "sites" },
};
const OUT: Break[] = [
  "no-link",
  "clock",
  "no-address",
  "router-silent",
  "past-router",
  "mobile",
  "provider-dark",
  "turned-away",
  "router-or-past",
];

/** Everything a verdict may not do, whatever was seen. */
function wrong(s: Scene, l: Location): string | null {
  const numbers = s.byNumber.some((a) => a.ok) || !!s.v6?.ok;
  const answered = numbers || s.byName.some((a) => a.ok) || !!s.own?.ok || s.freshName.ok;
  if (answered === OUT.includes(l.kind))
    return answered ? "something answered, and it says all is dead" : "nothing answered, and it says the line works";
  if (l.kind === "none" && [...s.byName, s.freshName, ...(s.own ? [s.own] : [])].some((a) => !a.ok))
    return "somebody was silent, and it says all is well";
  if (l.kind === "names" && (s.freshName.ok || !numbers)) return "it blames the name server without a case";
  if (s.router.state === "answered" && ["no-link", "no-address", "router-silent", "router-or-past"].includes(l.kind))
    return "the router answered, and it is suspected";
  if (s.router.state === "answered" && l.or.includes("router"))
    return "the router answered, and it is among the others";
  if (l.kind === "router-silent" && s.router.met !== "here") return "it blames a router nobody met here";
  if (l.kind === "router-silent" && s.router.state !== "silent") return "it blames a router nobody asked";
  if (l.kind === "no-address" && s.address !== false) return "it blames the address without a case";
  if (s.address === true && [l.cause, ...l.or].includes("no-address") && l.kind !== "no-link")
    return "there is an address";
  if (l.or.includes(l.cause) || new Set(l.or).size < l.or.length) return "a cause is named twice";
  if (l.confidence === "certain" && new Set([l.cause, ...l.or].map((c) => PLACE[c])).size > 1)
    return "certain of a place it can't tell";
  if (l.kind === "none" ? l.at !== null || l.steps.length : !l.at || l.steps.length < 2)
    return "a break without a place, or without advice";
  if (l.at && l.hops[l.at] === "ok") return "the drawing shows the broken stop as working";
  if (HOPS.some((h) => !l.hops[h])) return "a stop without a state";
  if (!l.path.length || l.path.some((p) => !p.told || /undefined|null|NaN/.test(p.told)))
    return "it can't say how it knows";
  if (/undefined|null|NaN/.test(l.title + l.explain + l.steps.join())) return "a hole in the text";
  return null;
}

it("whatever a page sees, the verdict never contradicts it", () => {
  const reached = new Set<Break>();
  const odd = new Map<string, unknown>();
  let seen = 0;
  for (const [scene, os, _] of everything())
    for (const afar of [_, DARK]) {
      const l = locate(scene, os, afar);
      seen++;
      reached.add(l.kind);
      const what = wrong(scene, l);
      if (what && !odd.has(what)) odd.set(what, { l, scene });
    }
  expect([...odd]).toEqual([]);
  expect(seen).toBeGreaterThan(800_000);
  // the clock is held still here, and has its own test
  expect([...reached].sort()).toEqual(
    [...OUT.filter((k) => k !== "clock"), "none", "names", "some-sites", "blocked", "few"].sort(),
  );
}, 60_000);
