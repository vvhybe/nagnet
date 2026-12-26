import { udpOnly } from "../../src/witness/packets";
import type { Desk } from "../../src/witness/desk";
import type { RelayPass } from "../../src/witness/evidence";

/*
 * The desk: every ten minutes it writes desk.json, which every visitor's page reads: a relay password that lasts
 * twenty, and whether there is a download to be had. Visitors never call a function, so however many come, the
 * account's free calls stay for the owner's other apps. And it reads the month's use first: at 80% of what is free it
 * switches that part off, and the page goes on without.
 */

export type Env = {
  ACCOUNT_ID: string;
  TURN_KEY_ID: string;
  TURN_KEY_API_TOKEN: string;
  ANALYTICS_TOKEN: string;
  /** The R2 bucket that visitors read; only what the desk uses of it. */
  FILES: {
    get(key: string): Promise<{ json(): Promise<unknown> } | null>;
    put(
      key: string,
      body: string,
      options: { httpMetadata: { contentType: string; cacheControl: string } },
    ): Promise<unknown>;
  };
};

/** Bytes a month through the relay: 80% of the free 1,000 GB. */
export const RELAY_LIMIT = 800e9;
/** Reads a month from storage: 80% of the free 10 million. */
export const READS_LIMIT = 8e6;
const TTL_S = 1200;

const QUERY = `query ($account: string!, $firstDay: Date!, $today: Date!, $from: Time!, $now: Time!) {
  viewer {
    accounts(filter: { accountTag: $account }) {
      callsTurnUsageAdaptiveGroups(filter: { date_geq: $firstDay, date_leq: $today }, limit: 1) { sum { egressBytes } }
      r2OperationsAdaptiveGroups(filter: { datetime_geq: $from, datetime_leq: $now }, limit: 1) { sum { requests } }
    }
  }
}`;

type Groups = {
  callsTurnUsageAdaptiveGroups: { sum: { egressBytes: number } }[];
  r2OperationsAdaptiveGroups: { sum: { requests: number } }[];
};
type Answer = { data: { viewer: { accounts: Groups[] } } | null; errors?: unknown[] | null };

/** The month's use so far, all kinds of storage requests counted as reads. Null when it can't be read. */
async function monthSoFar(env: Env, now: Date, fetch: typeof globalThis.fetch) {
  const today = now.toISOString().slice(0, 10);
  const firstDay = `${today.slice(0, 7)}-01`;
  const variables = {
    account: env.ACCOUNT_ID,
    firstDay,
    today,
    from: `${firstDay}T00:00:00.000Z`,
    now: now.toISOString(),
  };
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${env.ANALYTICS_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables }),
    });
    const { data, errors } = (await res.json()) as Answer;
    const account = data?.viewer.accounts[0];
    if (!res.ok || errors?.length || !account) return null;
    // no group at all: nothing used yet this month
    return {
      relay: account.callsTurnUsageAdaptiveGroups[0]?.sum.egressBytes ?? 0,
      reads: account.r2OperationsAdaptiveGroups[0]?.sum.requests ?? 0,
    };
  } catch {
    return null;
  }
}

export async function run(env: Env, now: Date, fetch: typeof globalThis.fetch): Promise<void> {
  const keys = `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials`;
  const headers = { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "content-type": "application/json" };

  async function password(): Promise<RelayPass | null> {
    try {
      const res = await fetch(`${keys}/generate-ice-servers`, {
        method: "POST",
        headers,
        body: JSON.stringify({ ttl: TTL_S }),
      });
      if (!res.ok) return null;
      type Server = { urls: string[]; username?: string; credential?: string };
      const { iceServers } = (await res.json()) as { iceServers: Server[] };
      const relay = iceServers.find((s) => s.username && s.credential);
      const urls = udpOnly(relay?.urls ?? []);
      if (!urls.length) return null;
      return { urls, username: relay!.username!, credential: relay!.credential!, until: now.getTime() + TTL_S * 1000 };
    } catch {
      return null;
    }
  }

  /** Cancels the password now in the file, so that what is switched off stops at once. */
  async function cancel() {
    try {
      const last = (await (await env.FILES.get("desk.json"))?.json()) as Desk | undefined;
      const username = last?.relay?.username;
      if (username) await fetch(`${keys}/${encodeURIComponent(username)}/revoke`, { method: "POST", headers });
    } catch {
      // it runs out by itself within twenty minutes
    }
  }

  // when unsure, spend nothing
  const used = await monthSoFar(env, now, fetch);
  const over = !used || used.relay >= RELAY_LIMIT;
  if (over && used) await cancel();
  const desk: Desk = { relay: over ? null : await password(), download: !!used && used.reads < READS_LIMIT };
  await env.FILES.put("desk.json", JSON.stringify(desk), {
    httpMetadata: { contentType: "application/json", cacheControl: "no-store" },
  });
}

export default {
  scheduled: (event: { scheduledTime: number }, env: Env) => run(env, new Date(event.scheduledTime), fetch),
};
