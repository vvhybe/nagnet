import { describe, expect, it } from "vitest";
import type { Asked, RouterClue, Scene } from "./case";
import { HOPS, locate } from "./locate";

/* The scenes are what Chrome really reported on networks with each fault made on purpose (lab/home.ts). */

const ok = (who: string, ms = 20): Asked => ({ who, ok: true, ms, late: false });
const no = (who: string, ms = 3, late = false): Asked => ({ who, ok: false, ms, late });
const router = (r: Partial<RouterClue>): RouterClue => ({ state: "unasked", ip: null, ms: null, known: false, ...r });
const ROUTER_OK = router({ state: "answered", ip: "192.168.1.1", ms: 6 });

const FINE: Scene = {
  at: 0,
  online: true,
  address: true,
  router: router({}),
  byNumber: [ok("Cloudflare"), ok("Google")],
  byName: [ok("Cloudflare"), ok("Google")],
  freshName: { ok: true, ms: 280, late: false },
  v6: null,
};
const DEAD: Scene = {
  ...FINE,
  byNumber: [no("Cloudflare", 5000, true), no("Google", 5000, true)],
  byName: [no("Cloudflare"), no("Google")],
  freshName: { ok: false, ms: 3, late: false },
};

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
    const l = locate({ ...DEAD, router: router({ state: "silent", ip: "192.168.1.1", known: true }) });
    expect(l).toMatchObject({ kind: "router-silent", at: "router", confidence: "likely" });
  });
  it("a dead name server hides behind the names the browser remembers", () => {
    const fresh = { ok: false, ms: 5000, late: true };
    const some = locate({ ...FINE, byName: [ok("Cloudflare"), no("Google", 5000, true)], freshName: fresh });
    expect(some).toMatchObject({ kind: "names", confidence: "likely" });
    const all = locate({ ...FINE, freshName: fresh });
    expect(all).toMatchObject({ kind: "names", confidence: "hunch" });
    expect(all.because.join(" ")).toContain("remember");
  });
  it("new names are found and one place is silent: that place, not the name server", () => {
    expect(locate({ ...FINE, byName: [ok("Cloudflare"), no("Google")] }).kind).toBe("some-sites");
  });
  it("a silent guess at the router's address accuses nobody", () => {
    const l = locate({ ...DEAD, router: router({ state: "silent" }) });
    expect(l).toMatchObject({ kind: "router-or-past", confidence: "hunch" });
    expect(l.hops).toMatchObject({ router: "unsure", provider: "unsure" });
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
    const l = locate({ ...FINE, byName: [ok("Cloudflare"), no("Google")] });
    expect(l).toMatchObject({ kind: "some-sites", at: "sites" });
  });
  it("a fresh name failing where no number answers either proves nothing about names", () => {
    const fresh = { ok: false, ms: 5000, late: true };
    expect(locate({ ...FINE, byNumber: DEAD.byNumber, freshName: fresh }).kind).toBe("none");
  });
  it("numbers blocked while names work is a working line", () => {
    expect(locate({ ...FINE, byNumber: DEAD.byNumber }).kind).toBe("none");
  });
  it("a browser that says offline while servers answer is wrong", () => {
    expect(locate({ ...FINE, online: false }).kind).toBe("none");
  });
  it("a router that keeps quiet on a working line is not broken", () => {
    const l = locate({ ...FINE, router: router({ state: "silent", ip: "192.168.1.1", known: true }) });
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
    expect(l.because.length).toBeGreaterThan(0);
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
