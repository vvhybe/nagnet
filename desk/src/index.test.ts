import { expect, it } from "vitest";
import { READS_LIMIT, RELAY_LIMIT, run, type Env } from "./index";

const NOW = new Date("2027-03-14T15:20:00Z");
const OLD = { relay: { urls: ["turn:x"], username: "old-user", credential: "old", until: 1 }, download: true };

type Setup = {
  egressBytes?: number;
  reads?: number;
  usage?: "unreadable" | "errors" | "none yet";
  passwords?: "refused";
  kept?: unknown;
};

/** Runs the job once against a stand-in for Cloudflare, and tells what it asked and what it wrote. */
async function once({ egressBytes = 0, reads = 0, usage, passwords, kept = null }: Setup) {
  const asked: { url: string; body: string }[] = [];
  let written: { body: string; options: unknown } | null = null;
  const env: Env = {
    ACCOUNT_ID: "the-account",
    TURN_KEY_ID: "the-key",
    TURN_KEY_API_TOKEN: "relay-secret",
    ANALYTICS_TOKEN: "analytics-secret",
    FILES: {
      get: async () => (kept === null ? null : { json: async () => kept }),
      put: async (key, body, options) => {
        expect(key).toBe("desk.json");
        written = { body, options };
      },
    },
  };
  const cloudflare = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    asked.push({ url, body: String(init?.body ?? "") });
    const auth = new Headers(init?.headers).get("authorization");
    if (url === "https://api.cloudflare.com/client/v4/graphql") {
      expect(auth).toBe("Bearer analytics-secret");
      if (usage === "unreadable") return new Response("no", { status: 500 });
      if (usage === "errors") return Response.json({ data: null, errors: [{ message: "unknown field" }] });
      const groups = usage === "none yet" ? [[], []] : [[{ sum: { egressBytes } }], [{ sum: { requests: reads } }]];
      return Response.json({
        data: {
          viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: groups[0], r2OperationsAdaptiveGroups: groups[1] }] },
        },
        errors: null,
      });
    }
    expect(auth).toBe("Bearer relay-secret");
    if (url.endsWith("/revoke")) return new Response(null, { status: 204 });
    if (passwords === "refused") return new Response("no", { status: 403 });
    return Response.json(
      {
        iceServers: [
          { urls: ["stun:stun.cloudflare.com:3478"] },
          {
            urls: [
              "turn:turn.cloudflare.com:3478?transport=udp",
              "turn:turn.cloudflare.com:3478?transport=tcp",
              "turns:turn.cloudflare.com:443?transport=tcp",
            ],
            username: "new-user",
            credential: "new",
          },
        ],
      },
      { status: 201 },
    );
  };
  await run(env, NOW, cloudflare as typeof fetch);
  const file = written as { body: string; options: unknown } | null;
  return { asked, file, desk: file && JSON.parse(file.body), revoked: asked.filter((a) => a.url.endsWith("/revoke")) };
}

const KEYS = "https://rtc.live.cloudflare.com/v1/turn/keys/the-key/credentials";

it("under both limits: a password for 20 minutes, UDP addresses only, and the download on", async () => {
  const { asked, file, desk, revoked } = await once({
    egressBytes: RELAY_LIMIT - 1,
    reads: READS_LIMIT - 1,
    kept: OLD,
  });
  expect(desk).toEqual({
    relay: {
      urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
      username: "new-user",
      credential: "new",
      until: NOW.getTime() + 1_200_000,
    },
    download: true,
  });
  expect(asked.find((a) => a.url === `${KEYS}/generate-ice-servers`)?.body).toBe('{"ttl":1200}');
  expect(revoked).toEqual([]);
  expect(file?.options).toEqual({ httpMetadata: { contentType: "application/json", cacheControl: "no-store" } });
});
it("asks for this month's use, from its first day", async () => {
  const { asked } = await once({});
  const { variables } = JSON.parse(asked[0].body) as { variables: Record<string, string> };
  expect(variables).toEqual({
    account: "the-account",
    firstDay: "2027-03-01",
    today: "2027-03-14",
    from: "2027-03-01T00:00:00.000Z",
    now: "2027-03-14T15:20:00.000Z",
  });
});
it("a month with no use yet is no use, not a failure", async () => {
  expect((await once({ usage: "none yet" })).desk).toMatchObject({ relay: { username: "new-user" }, download: true });
});
it("at the relay's limit: no password, and the last one cancelled", async () => {
  const { desk, revoked, asked } = await once({ egressBytes: RELAY_LIMIT, kept: OLD });
  expect(desk).toEqual({ relay: null, download: true });
  expect(revoked.map((a) => a.url)).toEqual([`${KEYS}/old-user/revoke`]);
  expect(asked.some((a) => a.url.endsWith("/generate-ice-servers"))).toBe(false);
});
it("already off: nothing left to cancel", async () => {
  expect((await once({ egressBytes: RELAY_LIMIT, kept: { relay: null, download: true } })).revoked).toEqual([]);
});
it("at the storage's limit: no download", async () => {
  expect((await once({ reads: READS_LIMIT })).desk).toMatchObject({ relay: { username: "new-user" }, download: false });
});
it.each(["unreadable", "errors"] as const)("when unsure, spend nothing: the use is %s", async (usage) => {
  expect((await once({ usage, kept: OLD })).desk).toEqual({ relay: null, download: false });
});
it("no password to be had: the light watch works alone, the download stays", async () => {
  expect((await once({ passwords: "refused" })).desk).toEqual({ relay: null, download: true });
});
it("never writes a secret", async () => {
  expect((await once({})).file?.body).not.toMatch(/secret|the-account|the-key/);
});
it("stops at 80% of what is free", () => {
  expect(RELAY_LIMIT).toBe(800e9);
  expect(READS_LIMIT).toBe(8e6);
});

it("the file that Cloudflare starts exports nothing else", async () => {
  expect(Object.keys(await import("./worker"))).toEqual(["default"]);
});
