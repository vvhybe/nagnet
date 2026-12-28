import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { relayOnce } from "./relay";

const WELL = {
  page: {},
  status: { indicator: "none", description: "All Systems Operational" },
  components: [],
  incidents: [],
};
const KEY = "https://speed.example/status/mistral";
let kept: Map<string, Response>;
const cache = {
  match: async (key: RequestInfo | URL) => kept.get(String(key))?.clone(),
  put: async (key: RequestInfo | URL, told: Response) => void kept.set(String(key), told),
};
const fetched = vi.fn<typeof fetch>();
const ask = () => relayOnce("mistral", KEY, cache);

beforeEach(() => {
  kept = new Map();
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 28) });
  vi.stubGlobal(
    "fetch",
    fetched.mockReset().mockImplementation(async () => Response.json(WELL)),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("asks a company once a minute, however many want to know", async () => {
  expect(await (await ask()).json()).toMatchObject({ health: "ok" });
  expect(await (await ask()).json()).toMatchObject({ health: "ok" });
  expect(fetched).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 61_000);
  await ask();
  expect(fetched).toHaveBeenCalledTimes(2);
});

it("when it is turned away, the last word counts; without one it says so", async () => {
  fetched.mockImplementation(async () => new Response("slow down", { status: 429 }));
  expect((await ask()).status).toBe(502);
  expect(kept.size).toBe(0);
  fetched.mockImplementation(async () => Response.json(WELL));
  await ask();
  vi.setSystemTime(Date.now() + 120_000);
  fetched.mockImplementation(async () => new Response("slow down", { status: 429 }));
  const told = await ask();
  expect([told.status, (await told.json()).health]).toEqual([200, "ok"]);
});

it("nobody else is asked", async () => {
  expect((await relayOnce("constructor", KEY, cache)).status).toBe(404);
  expect(fetched).not.toHaveBeenCalled();
});
