import { afterEach, expect, it, vi } from "vitest";
import { readDesk } from "./desk";

const NOW = 1_800_000_000_000;
const relay = { urls: ["turn:a?transport=udp"], username: "u", credential: "c", until: NOW + 120_000 };
const answer = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
afterEach(() => void vi.unstubAllGlobals());

it("reads the relay's password and what is switched on", async () => {
  answer({ relay, download: true });
  expect(await readDesk("/desk.json", NOW)).toEqual({ relay, download: true });
  answer({ relay: null, download: false });
  expect(await readDesk("/desk.json", NOW)).toEqual({ relay: null, download: false });
});
it("a password about to run out is no password; the download stays as it is", async () => {
  answer({ relay: { ...relay, until: NOW + 119_000 }, download: true });
  expect(await readDesk("/desk.json", NOW)).toEqual({ relay: null, download: true });
});
it.each<[string, unknown, number]>([
  ["missing", "not found", 404],
  ["not JSON", "<!doctype html>", 200],
  ["null", null, 200],
  ["another shape", { relay: { urls: "turn:a" }, download: "yes" }, 200],
])("a file that is %s switches both off", async (_, body, status) => {
  answer(body, status);
  expect(await readDesk("/desk.json", NOW)).toEqual({ relay: null, download: false });
});
it("so does no answer at all", async () => {
  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
  expect(await readDesk("/desk.json", NOW)).toEqual({ relay: null, download: false });
});
