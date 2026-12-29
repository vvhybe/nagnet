import { describe, expect, it } from "vitest";
import type { Asked, RouterClue, Scene } from "./case";
import { HOPS, locate } from "./locate";

/* The scenes are what Chrome really reported on networks with each fault made on purpose (lab/home.ts). */

const ok = (who: string, ms = 20): Asked => ({ who, ok: true, ms, late: false });
const no = (who: string, ms = 3, late = false): Asked => ({ who, ok: false, ms, late });
const router = (r: Partial<RouterClue>): RouterClue => ({ state: "unasked", ip: null, ms: null, met: null, ...r });
const ROUTER_OK = router({ state: "answered", ip: "192.168.1.1", ms: 6 });

const FINE: Scene = {
  at: Date.UTC(2027, 0, 15),
  online: true,
  mobile: null,
  worked: true,
  address: true,
  router: router({}),
  byNumber: [ok("Cloudflare"), ok("Google")],
  byName: [ok("Cloudflare"), ok("Google")],
  own: null,
  freshName: { ok: true, ms: 280, late: false },
  v6: null,
};
const DEAD: Scene = {
  ...FINE,
  byNumber: [no("Cloudflare", 5000, true), no("Google", 5000, true)],
  byName: [no("Cloudflare"), no("Google")],
  freshName: { ok: false, ms: 3, late: false },
};
const once = router({ state: "silent", ip: "192.168.1.1", met: "once" });

describe("where the line breaks", () => {
  it("nowhere", () => {
    expect(locate(FINE)).toMatchObject({ kind: "none", at: null, confidence: "certain" });
  });
  it("no network at all: before the router, and the provider is cleared", () => {
    const l = locate({ ...DEAD, online: false, address: false });
    expect(l).toMatchObject({ kind: "no-link", at: "link", confidence: "certain" });
    expect(l.hops).toMatchObject({ device: "ok", link: "broken", router: "beyond", provider: "beyond" });
  });
  it("a link without an address: the router's job of handing them out", () => {
    expect(locate({ ...DEAD, address: false })).toMatchObject({ kind: "no-address", at: "link", confidence: "likely" });
  });
  it("a browser that never shows its address proves nothing by not showing one", () => {
    expect(locate({ ...DEAD, address: null }).kind).toBe("router-or-past");
  });
  it("the router answers and nothing past it does", () => {
    const l = locate({ ...DEAD, router: ROUTER_OK });
    expect(l).toMatchObject({ kind: "past-router", at: "provider", confidence: "likely" });
    expect(l.hops).toMatchObject({ link: "ok", router: "ok", provider: "broken", names: "beyond" });
  });
  it("a router that used to answer is silent", () => {
    const l = locate({ ...DEAD, router: router({ state: "silent", ip: "192.168.1.1", met: "here" }) });
    expect(l).toMatchObject({ kind: "router-silent", at: "router", confidence: "likely" });
  });
  it("a dead name server hides behind the names the browser remembers", () => {
    const fresh = { ok: false, ms: 5000, late: true };
    const some = locate({ ...FINE, byName: [ok("Cloudflare"), no("Google", 5000, true)], freshName: fresh });
    expect(some).toMatchObject({ kind: "names", confidence: "likely" });
    const all = locate({ ...FINE, freshName: fresh });
    expect(all).toMatchObject({ kind: "names", confidence: "hunch" });
    expect(all.explain).toContain("remember");
  });
  it("new names are found and one place is silent: that place, not the name server", () => {
    expect(locate({ ...FINE, byName: [ok("Cloudflare"), no("Google", 900)] }).kind).toBe("some-sites");
  });
  it("a silent guess at the router's address accuses nobody", () => {
    const l = locate({ ...DEAD, router: router({ state: "silent" }) });
    expect(l).toMatchObject({ kind: "router-or-past", confidence: "hunch" });
    expect(l.hops).toMatchObject({ router: "unsure", provider: "unsure" });
  });
  it("a router met on an earlier visit may be another network's: named first, and not as a fact", () => {
    const l = locate({ ...DEAD, router: once });
    expect(l).toMatchObject({ kind: "router-or-past", confidence: "hunch", cause: "router" });
    expect(l.or).toContain("line");
  });
  it.each(["unasked", "denied", "unsupported"] as const)("router %s: it says it can't tell the two apart", (state) => {
    expect(locate({ ...DEAD, router: router({ state }) })).toMatchObject({
      kind: "router-or-past",
      confidence: "hunch",
    });
  });
  it("numbers answer and names don't: the name server", () => {
    const l = locate({ ...DEAD, byNumber: FINE.byNumber });
    expect(l).toMatchObject({ kind: "names", at: "names", confidence: "likely" });
    expect(l.hops).toMatchObject({ provider: "ok", names: "broken", sites: "beyond" });
  });
  it("one name fails and another answers: that place, not the line", () => {
    const l = locate({ ...FINE, byName: [ok("Cloudflare"), no("Google", 5000, true)] });
    expect(l).toMatchObject({ kind: "some-sites", at: "sites" });
  });
  it("a no that comes sooner than any server could is somebody near", () => {
    const l = locate({ ...FINE, byName: [ok("Cloudflare"), no("Google", 3)] });
    expect(l).toMatchObject({ kind: "blocked", at: "sites", confidence: "likely", cause: "blocker" });
    expect(l.title).toContain("Google");
  });
  it("a fresh name failing where no number answers either may be the name server, or a wall", () => {
    const fresh = { ok: false, ms: 5000, late: true };
    const l = locate({ ...FINE, byNumber: DEAD.byNumber, freshName: fresh });
    expect(l).toMatchObject({ kind: "few", confidence: "hunch" });
    expect(l.or).toContain("names");
  });
  it("numbers blocked while names work is a working line", () => {
    expect(locate({ ...FINE, byNumber: DEAD.byNumber }).kind).toBe("none");
  });
  it("this site's own server is a witness too", () => {
    const own = { ok: true, ms: 40, late: false };
    const fresh = { ok: false, ms: 5000, late: true };
    const wall = { ...DEAD, byName: DEAD.byNumber, freshName: fresh, own };
    expect(locate(wall)).toMatchObject({ kind: "few", confidence: "hunch" });
    const no3 = [no("Cloudflare"), no("Google")];
    expect(locate({ ...DEAD, byNumber: no3, own }).kind).toBe("blocked");
  });
  it("a line that only speaks IPv6 is a line", () => {
    const v6 = { ok: true, ms: 20, late: false };
    expect(locate({ ...DEAD, v6 })).toMatchObject({ kind: "names", at: "names" });
  });
  it("a clock that says the page isn't written yet can't open a single secure site", () => {
    const l = locate({ ...DEAD, at: Date.UTC(2020, 0, 1), router: ROUTER_OK }, "Windows");
    expect(l).toMatchObject({ kind: "clock", at: "device", confidence: "certain" });
    expect(l.explain).toContain("1 January 2020");
    expect(locate({ ...FINE, at: Date.UTC(2020, 0, 1) }).kind).toBe("none");
  });
  it("a provider that was seen going dark explains a dead line", () => {
    const afar = { provider: "60% of its networks have gone silent", down: [] };
    expect(locate({ ...DEAD, router: ROUTER_OK }, "", afar)).toMatchObject({ kind: "provider-dark", at: "provider" });
    expect(locate(FINE, "", afar).kind).toBe("none");
  });
  it("a company that says it is down is believed when it is silent", () => {
    const silent = { ...FINE, byName: [no("Cloudflare", 5000, true), ok("Google")] };
    const l = locate(silent, "", { provider: null, down: ["Cloudflare"] });
    expect(l).toMatchObject({ kind: "some-sites", confidence: "likely", cause: "theirs" });
    expect(l.title).toBe("Your line works. Cloudflare doesn't");
  });
  it("a no in the café is a login page, and the same no at home is a line", () => {
    const no90 = [no("Cloudflare", 90), no("Google", 90)];
    const shut = { ...DEAD, byNumber: no90, byName: no90, router: ROUTER_OK };
    expect(locate({ ...shut, worked: false })).toMatchObject({ kind: "turned-away", cause: "gate" });
    expect(locate({ ...shut, worked: true })).toMatchObject({ kind: "turned-away", cause: "line" });
  });
  it("on mobile data no router is blamed", () => {
    const l = locate({ ...DEAD, mobile: true });
    expect(l).toMatchObject({ kind: "mobile", at: "provider" });
    expect([l.cause, ...l.or]).not.toContain("router");
  });
  it("a browser that says offline while servers answer is wrong", () => {
    expect(locate({ ...FINE, online: false }).kind).toBe("none");
  });
  it("a router that keeps quiet on a working line is not broken", () => {
    const l = locate({ ...FINE, router: router({ state: "silent", ip: "192.168.1.1", met: "here" }) });
    expect(l.kind).toBe("none");
    expect(l.hops.router).toBe("unsure");
  });
});

it("every break says what it stands on, what to do, and has a state for each stop", () => {
  const scenes: Scene[] = [
    { ...DEAD, online: false },
    { ...DEAD, address: false },
    { ...DEAD, router: ROUTER_OK },
    DEAD,
    { ...DEAD, byNumber: FINE.byNumber },
  ];
  for (const l of scenes.map((s) => locate(s, "Windows"))) {
    expect(l.path.length).toBeGreaterThan(1);
    expect(l.steps.length).toBeGreaterThan(1);
    expect(Object.keys(l.hops).sort()).toEqual([...HOPS].sort());
  }
});
it("the way to renew an address is the one of the system in use", () => {
  const steps = (os: string) => locate({ ...DEAD, address: false }, os).steps.join(" ");
  expect(steps("Windows")).toContain("ipconfig /renew");
  expect(steps("macOS")).toContain("System Settings");
  expect(steps("Android")).toContain("Forget the network");
});
