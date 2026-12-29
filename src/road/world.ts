import { ask, AT_ONCE_MS } from "../clues/ask";
import type { Identity } from "../detective/case";
import type { Level } from "../status/read";

/*
 * The same question from somewhere else. Globalping has thousands of small helpers in other people's networks, and
 * lets any page send them somewhere: a site that only fails here isn't down. One of them may well sit at the visitor's
 * own provider. What is asked there is public, so the page says so before anyone types.
 */

const API = "https://api.globalping.io/v1/measurements";
const ASK_AGAIN_MS = 600; // their rule: no sooner than 500 ms after an answer
const GIVE_UP_MS = 20_000;

type Probe = { country: string; city: string; asn: number; network: string };
type Hop = {
  resolvedAddress: string | null;
  resolvedHostname: string | null;
  asn?: number[];
  stats?: { avg?: number };
};
type Result = {
  status: string;
  statusCode?: number | null;
  rawOutput?: string | null;
  headers?: Record<string, string | string[]>;
  timings?: { total?: number | null };
  hops?: Hop[];
};
type Told = { id: string; status: string; results: { probe: Probe; result: Result }[] };
type From = { asn: number } | { country: string } | { continent: string };

/** Sends the question out and waits for it. From: places, or whoever answered an earlier one. Null: nobody is there. */
async function send(what: Record<string, unknown>, from: From[] | string): Promise<Told | null> {
  const options = { credentials: "omit", referrerPolicy: "no-referrer" } as const;
  const post = () =>
    fetch(API, {
      ...options,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...what,
        locations: typeof from === "string" ? from : from.map((f) => ({ ...f, limit: 1 })),
      }),
      signal: AbortSignal.timeout(7000),
    });
  // whoever asks this has a line that may lose a question or two
  const res = await post().catch(post);
  if (res.status === 422) return null;
  if (res.status === 429) throw new Error("Globalping has answered enough questions from here for this hour.");
  if (!res.ok) throw new Error(`Globalping won't ask that (${res.status}).`);
  const { id } = (await res.json()) as { id: string };
  const until = Date.now() + GIVE_UP_MS;
  for (;;) {
    await new Promise((r) => setTimeout(r, ASK_AGAIN_MS));
    const told = await fetch(`${API}/${id}`, { ...options, signal: AbortSignal.timeout(5000) }).then(
      (r) => r.json() as Promise<Told>,
      () => null,
    );
    if (!told) {
      if (Date.now() > until) throw new Error("Globalping's answer got lost on the way. Ask again.");
      continue;
    }
    if (told.status !== "in-progress" || Date.now() > until) return told;
  }
}

// ---- is it down?

export type Place = {
  /** Whose place it is: the visitor's own provider, another network in the same country, or far away. */
  near: "provider" | "country" | "far";
  city: string;
  country: string;
  network: string;
  /** Null: this one didn't report back. */
  up: boolean | null;
  says: string;
  ms: number | null;
};
/** How it went from this browser. sealed: the site lets no other page test it, so a failure here means nothing. */
export type Mine = { state: "up" | "silent" | "blocked" | "sealed"; ms: number };

function reason(raw: string) {
  if (/ENOTFOUND|ENODATA|NXDOMAIN|query[A-Z]* E/i.test(raw)) return "the name doesn't exist";
  if (/refused/i.test(raw)) return "refused";
  if (/time[d ]*out|timeout/i.test(raw)) return "no answer in time";
  if (/certificate|ssl|tls/i.test(raw)) return "its certificate is bad";
  return "no answer";
}

export function readPlaces(told: Told["results"], who: Pick<Identity, "asn" | "country"> | null): Place[] {
  return told.map(({ probe, result }) => {
    const code = result.statusCode;
    const failed = result.status === "failed";
    return {
      near: who?.asn === probe.asn ? "provider" : who?.country === probe.country ? "country" : "far",
      city: probe.city,
      country: probe.country,
      network: probe.network,
      // turned away is still answered: many sites don't like robots
      up: code ? code < 500 : failed ? false : null,
      says: code ? (code < 400 ? "answers" : code < 500 ? `answers (${code})` : `error ${code}`) : reasonOf(result),
      ms: code ? (result.timings?.total ?? null) : null,
    };
  });
}
const reasonOf = ({ status, rawOutput }: Result) => (status === "failed" ? reason(rawOutput ?? "") : "no word yet");

const header = ({ headers }: Result, name: string) => [headers?.[name] ?? []].flat()[0]?.toString() ?? null;
/** A site can forbid other pages to load anything from it. The browser then calls it silent, however well it is. */
const seals = (all: Told["results"]) =>
  all.some(({ result }) => /same-(origin|site)/.test(header(result, "cross-origin-resource-policy") ?? ""));
/** Where the site sends its visitors, if anywhere: example.com is often only a signpost to www.example.com. */
export function onwards(all: Told["results"], host: string): string | null {
  const to = all.flatMap(({ result }) => {
    const where = result.statusCode && result.statusCode < 400 ? header(result, "location") : null;
    const url = where && URL.canParse(where, `https://${host}/`) ? new URL(where, `https://${host}/`) : null;
    return url && url.protocol === "https:" && url.hostname !== host ? [url.hostname] : [];
  });
  // some send each country elsewhere: where most are sent
  const votes = (name: string) => to.filter((t) => t === name).length;
  return to.sort((a, b) => votes(b) - votes(a))[0] ?? null;
}

const http = (target: string) => ({
  type: "http",
  target,
  measurementOptions: { protocol: "HTTPS", request: { method: "GET", path: "/" } },
});

/** A signpost that stands proves nothing about the shop, so the same places are sent on to where it points. */
async function askPlaces(host: string, from: From[]): Promise<Told["results"]> {
  let told = await send(http(host), from);
  for (let at = host, hops = 0; told && hops < 2; hops++) {
    const next = onwards(told.results, at);
    const there = next ? await send(http(next), told.id).catch(() => null) : null;
    if (!next || !there) break;
    [at, told] = [next, there];
  }
  return told?.results ?? [];
}

async function knock(host: string): Promise<Mine> {
  const once = () => ask(`https://${host}/`, { sealed: true, ms: 7000 });
  let told = await once();
  if (!told.ok && !told.late) told = await once();
  return { ms: told.ms, state: told.ok ? "up" : !told.late && told.ms < AT_ONCE_MS ? "blocked" : "silent" };
}

export async function askWorld(host: string, who: Identity | null): Promise<{ mine: Mine; places: Place[] }> {
  const from: From[] = [
    ...(who?.asn ? [{ asn: who.asn }] : []),
    ...(who ? [{ country: who.country }] : []),
    ...["EU", "NA", "AS"].map((continent) => ({ continent })),
  ];
  const [mine, all] = await Promise.all([knock(host), askPlaces(host, from)]);
  const places = readPlaces(all, who);
  if (mine.state === "silent" && places.some((p) => p.up) && seals(all)) mine.state = "sealed";
  return { mine, places };
}

export type Judgement = { level: Level | null; title: string; detail: string };
/** Whose fault it is, as far as these answers go. */
export function judge(host: string, { mine, places }: { mine: Mine; places: Place[] }): Judgement {
  const known = places.filter((p) => p.up !== null);
  const up = known.filter((p) => p.up);
  const down = known.filter((p) => !p.up);
  const count = `${up.length} of ${known.length} places`;
  const here = mine.state === "up";
  const say = (level: Level | null, title: string, detail: string): Judgement => ({
    level,
    title: `${host} ${title}`,
    detail,
  });
  /** Everyone who was asked there failed, and somebody was. */
  const deadAt = (near: Place["near"]) =>
    down.some((p) => p.near === near) && !up.some((p) => p.near === near) ? down.find((p) => p.near === near)! : null;

  if (!known.length)
    return say(
      here ? null : "warning",
      here ? "answers you" : "doesn't answer you",
      "Nobody else could be asked just now.",
    );

  if (!up.length) {
    const unknown = down.every((p) => p.says === "the name doesn't exist");
    // a page isn't told what a site answers, only that it does: an error page counts as an answer from here
    if (here && down.every((p) => p.says.startsWith("error")))
      return say(
        "alert",
        "answers, but only with errors",
        `All ${known.length} places got one. Either it is broken, or it turns away robots. Open it and you'll see which.`,
      );
    if (here)
      return say(
        "warning",
        "answers you, and nobody else",
        unknown
          ? "Nobody elsewhere knows the name. It lives on your own network, or it is about to vanish."
          : `None of ${known.length} places got a proper answer. It may be going down, or turning strangers away.`,
      );
    if (unknown) return say("warning", "doesn't exist", "Nobody anywhere knows the name. Check the spelling.");
    if (deadAt("far"))
      return say(
        "critical",
        "is down for everyone",
        mine.state === "blocked"
          ? "Something on your side blocks it too, but that makes no difference now."
          : "It isn't you. Go and do something else.",
      );
    return say(
      "warning",
      "doesn't answer you, nor your neighbours",
      `It doesn't answer in ${known.length === 1 ? "the one place" : `the ${known.length} places`} near you that could be asked. Nobody far away could be, so it may be down for everyone, or only around you.`,
    );
  }

  if (here)
    return down.length
      ? say(
          "warning",
          "answers you, but not everyone",
          `It answers in ${count}. Part of it is in trouble, or it keeps some countries out.`,
        )
      : say(null, "is up, for you too", `It answers here and in all ${known.length} places.`);
  if (mine.state === "sealed")
    return say(
      down.length ? "warning" : null,
      "is up",
      `It answers in ${count}. From here it can't be tested, because the site lets no other page load it. Open it: if it fails, it's on your side.`,
    );
  if (mine.state === "blocked")
    return say(
      "warning",
      "is up. Something on your side blocks it",
      `It answers in ${count}. Your question never left: look at your ad blocker or name filter.`,
    );

  if (down.some((p) => p.near === "far"))
    return say(
      "alert",
      "is up, but not everywhere",
      `It answers in ${count}, and yours isn't among them. Part of it is in trouble, or it keeps some countries out. Your device is probably innocent.`,
    );
  // a country is cut off when its other networks fail as well, and none of them gets through
  const land = deadAt("country");
  if (land && !up.some((p) => p.near === "provider"))
    return say(
      "alert",
      "is up, but not in your country",
      `It answers in ${count}, all of them abroad. Somebody at the border says no: the site, or your country.`,
    );
  const provider = deadAt("provider");
  if (provider)
    return say(
      "alert",
      "is up, but not at your provider",
      `It answers in ${count}, and not to another customer of ${provider.network} either. Your provider can't reach it, or won't.`,
    );
  if (down.length)
    return say(
      "alert",
      "is up, but not everywhere",
      `It answers in ${count}. It fails for others near you as well, so it isn't only your device.`,
    );
  return say(
    "alert",
    "is up. It's just you",
    up.some((p) => p.near === "provider")
      ? `It answers in ${count}, your own provider's network among them. So it is this device, this wifi or your name server.`
      : `It answers in ${count}. So it is your device, your wifi, your name server or your provider.`,
  );
}

// ---- the way there

export type Trace = {
  from: Probe;
  near: Place["near"];
  hops: { ip: string | null; name: string | null; asn: number | null; ms: number | null }[];
};

/** Every stop on the way, from the nearest helper there is. No page can do this from the visitor's own device. */
export async function trace(host: string, who: Identity | null): Promise<Trace | null> {
  const from: From[] = [
    ...(who?.asn ? [{ asn: who.asn }] : []),
    ...(who ? [{ country: who.country }] : []),
    { continent: "EU" },
  ];
  for (const place of from) {
    const told = await send({ type: "mtr", target: host, measurementOptions: { packets: 3 } }, [place]);
    const found = told?.results[0];
    if (!found) continue;
    const { probe, result } = found;
    return {
      from: probe,
      near: who?.asn === probe.asn ? "provider" : who?.country === probe.country ? "country" : "far",
      hops: (result.hops ?? []).map((h) => ({
        ...{ ip: h.resolvedAddress, asn: h.asn?.[0] ?? null, ms: h.resolvedAddress ? (h.stats?.avg ?? null) : null },
        name: h.resolvedHostname && h.resolvedHostname !== h.resolvedAddress ? h.resolvedHostname : null,
      })),
    };
  }
  return null;
}
