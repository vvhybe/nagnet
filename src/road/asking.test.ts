import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ask } from "../clues/ask";
import { askLookups } from "./lookups";
import { askRoutes } from "./routes";

/* A line that comes and goes must not pass for a careful one: silence only counts beside an answer. */

vi.mock(import("../clues/ask"), async (real) => ({ ...(await real()), ask: vi.fn() }));
const knocks = vi.mocked(ask);
const host = (url: string) => new URL(url).hostname;
/** Who answers, by host and by how often it was asked before. */
const answers = (of: (host: string, time: number) => boolean) => {
  const times = new Map<string, number>();
  knocks.mockImplementation(async (url) => {
    const name = host(url).replace(/^[0-9a-f]{8}/, "id");
    times.set(name, (times.get(name) ?? 0) + 1);
    const ok = of(name, times.get(name)!);
    return { ok, ms: ok ? 50 : 900, late: false, text: "" };
  });
};
beforeEach(() => {
  vi.stubGlobal(
    "WebSocket",
    class {
      addEventListener(what: string, then: () => void) {
        if (what === "open") then();
      }
      close() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  knocks.mockReset();
});

const refuses = async () => (await askRoutes(null)).refuses;

it("a false route that stays silent while the honest one answers was refused", async () => {
  answers((name) => name !== "invalid.rpki.cloudflare.com");
  expect(await refuses()).toBe(true);
});
it("a line that died in between clears nobody", async () => {
  answers((name, time) => name !== "invalid.rpki.cloudflare.com" && time === 1);
  expect(await refuses()).toBeNull();
});
it("a false route whose first answer got lost is still found out", async () => {
  answers((name, time) => name !== "invalid.rpki.cloudflare.com" || time > 1);
  expect(await refuses()).toBe(false);
});

const forged = /-badsig\.|^sigfail\./;
it("forged names that fail while the right ones answer were refused", async () => {
  answers((name) => !forged.test(name));
  expect((await askLookups()).checks).toBe(true);
}, 10_000);
it("and with a line that died in between, nothing is known of them", async () => {
  answers((name, time) => !forged.test(name) && time === 1 && name !== "id.test.dnscheck.tools");
  expect((await askLookups()).checks).toBeNull();
}, 10_000);
