import { beforeEach, describe, expect, it, vi } from "vitest";

/** A tab: its storage outlives the page, and the page's own memory doesn't. */
const store = new Map<string, string>();
vi.stubGlobal("sessionStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
const open = async () => {
  vi.resetModules();
  return import("./here");
};

describe("what is known of the network this browser is on", () => {
  beforeEach(() => {
    store.clear();
    vi.useRealTimers();
  });
  it("starts with nothing", async () => {
    expect((await open()).sinceJoined()).toEqual({});
  });
  it("outlives a page that is loaded again", async () => {
    const before = await open();
    before.learnHere({ router: "192.168.1.1" });
    before.learnHere({ worked: true });
    before.keepHere();
    expect((await open()).sinceJoined()).toEqual({ router: "192.168.1.1", worked: true });
  });
  it("but not a tab that is opened again tomorrow, perhaps elsewhere", async () => {
    const before = await open();
    before.learnHere({ router: "192.168.1.1" });
    before.keepHere();
    vi.useFakeTimers({ now: Date.now() + 86_400_000 });
    expect((await open()).sinceJoined()).toEqual({});
  });
  it("is forgotten when the network is left, also what the page before had kept", async () => {
    const before = await open();
    before.learnHere({ router: "192.168.1.1", worked: true });
    before.keepHere();
    const after = await open();
    after.leaveHere();
    expect(after.sinceJoined()).toEqual({});
    after.keepHere();
    expect((await open()).sinceJoined()).toEqual({});
  });
  it("works where a page may keep nothing", async () => {
    vi.stubGlobal("sessionStorage", undefined);
    const here = await open();
    here.learnHere({ worked: true });
    here.keepHere();
    expect(here.sinceJoined()).toEqual({ worked: true });
  });
});
