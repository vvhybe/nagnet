import { afterEach, describe, expect, it, vi } from "vitest";
import { ask } from "./ask";
import { callServices } from "./services";

vi.mock(import("./ask"), async (real) => ({ ...(await real()), ask: vi.fn() }));
const knocks = vi.mocked(ask);
const answers = (of: (url: string, time: number) => { ok: boolean; ms: number; late?: boolean }) => {
  const times = new Map<string, number>();
  knocks.mockImplementation(async (url) => {
    times.set(url, (times.get(url) ?? 0) + 1);
    return { text: "", late: false, ...of(url, times.get(url)!) };
  });
};
const named = async (name: string) => (await callServices()).find((s) => s.name === name);
afterEach(() => knocks.mockReset());

describe("knocking on every door", () => {
  it("what fails on the spot was blocked here, and says nothing of the service", async () => {
    answers((url) => (url.includes("discord") ? { ok: false, ms: 2 } : { ok: true, ms: 80 }));
    expect(await named("Discord")).toEqual({ name: "Discord", ok: false, ms: 2, blocked: true });
  });
  it("what takes its time to fail didn't answer", async () => {
    answers((url) => (url.includes("discord") ? { ok: false, ms: 320 } : { ok: true, ms: 80 }));
    expect(await named("Discord")).toEqual({ name: "Discord", ok: false, ms: 320 });
  });
  it("a question that got lost is asked again", async () => {
    answers((url, time) => ({ ok: !url.includes("discord") || time > 1, ms: 90 }));
    expect(await named("Discord")).toMatchObject({ ok: true });
  });
  it("without a line everything fails on the spot, and nobody blocked anything", async () => {
    answers(() => ({ ok: false, ms: 1 }));
    expect((await callServices()).some((s) => s.blocked)).toBe(false);
  });
});
