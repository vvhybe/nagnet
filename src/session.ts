import { askApple } from "./clues/apple";
import { connection, readDevice, readLink } from "./clues/device";
import { keepHere, learnHere, leaveHere } from "./clues/here";
import { identify } from "./clues/identity";
import { shortName } from "./clues/names";
import { askRouter } from "./clues/router";
import { lookAround } from "./clues/scene";
import { callServices } from "./clues/services";
import { askUdp } from "./clues/udp";
import { callWorld } from "./clues/world";
import { EMPTY, type Case, type Handshake, type Point } from "./detective/case";
import { deduce, type Finding } from "./detective/deduce";
import { locate, NOTHING_KNOWN, type Afar, type Break, type Location } from "./detective/locate";
import { HERE } from "./detective/tree";
import { numbers, quality } from "./detective/quality";
import { nagOf, sneer, type Memory } from "./detective/tongue";
import { askLookups } from "./road/lookups";
import { askRoutes } from "./road/routes";
import { askWorld, type Mine, type Place } from "./road/world";
import { askAttacks, type Attack } from "./security/attacks";
import { checkBrowser, type BrowserCheck } from "./security/browser";
import { askLists, type Listed } from "./security/lists";
import { holesOf, type Hole } from "./security/nvd";
import { askOutside, type Outside } from "./security/outside";
import { askRadar, type News } from "./security/radar";
import { testSpeed } from "./speed/run";
import type { Phase, SpeedNote } from "./speed/speed.worker";
import { alertsNow, type Alert } from "./status/alerts";
import { keepSeen, readSeen } from "./status/seen";
import { lookNearby } from "./status/nearby";
import type { Official } from "./status/read";
import { BOARDS, heard, readGithubPast, readOfficials, type Officials, type Record90 } from "./status/sources";
import { keepHistory, NOTHING, readHistory, type History } from "./watch/history";
import { minuteOf, steadiness, type Minute } from "./watch/steady";
import { answering, follow, isOut, lasted, silentSince, type Outage } from "./watch/line";
import { beatFor, sendBeats, type BeatWitness } from "./witness/beats";
import { epoch, type Shot } from "./witness/evidence";
import { everySecond } from "./witness/seconds";

/*
 * The case that is open in this tab: what is known, what is being done, and what was said. The page only draws it, and
 * the terminal gives it orders, so both always tell the same story.
 */

export type Step = "looking" | Phase | "around";
export type Tone = "plain" | "good" | "warn" | "bad" | "input";
export type Line = { id: number; at: number; text: string; tone: Tone };

/** What is known of the holes around this visitor. Null: not asked, or no answer. */
export type Safety = {
  browser: BrowserCheck | null;
  attacks: { total: number; latest: Attack[] } | null;
  /** What Cloudflare saw happen to the internet lately. */
  radar: News[] | null;
  router: { model: string; total: number; holes: Hole[] } | null;
  outside: Outside | null;
  /** The lists of spammers and attackers this address is on. */
  lists: { asked: number; on: Listed[] } | null;
  /** What is being asked right now, and what went wrong with it. */
  asking: "router" | "outside" | null;
  trouble: { router?: string; outside?: string };
};
const UNASKED: Safety = {
  ...{ browser: null, attacks: null, radar: null, router: null, outside: null, lists: null },
  ...{ asking: null, trouble: {} },
};

/** A site that the visitor asked about, seen from here and from elsewhere. */
export type Elsewhere = {
  host: string | null;
  asking: boolean;
  answer: { mine: Mine; places: Place[] } | null;
  trouble: string | null;
};

export type Session = {
  /** What is going on, null when nothing is. */
  step: Step | null;
  case: Case;
  where: Location | null;
  findings: Finding[];
  /** The speed test as it goes. */
  live: { down: Point[]; up: Point[]; delays: Record<Phase, number[]> };
  /** Why the speed test has no result, in words. */
  trouble: string | null;
  lines: Line[];
  beats: Shot[];
  watchingSince: number | null;
  outage: Outage | null;
  history: History;
  /** The watch, minute by minute, for as long as the page is open. */
  minutes: Minute[];
  safety: Safety;
  elsewhere: Elsewhere;
  /** Being asked whether the line can be fooled. */
  roading: boolean;
  /** The detective is rude, unless he is asked not to be. */
  kind: boolean;
  /** The alerts that were seen, by name: they no longer shout. */
  seen: string[];
  /** When the companies' own status was last read, and what GitHub keeps of its past. */
  officialAt: number | null;
  github: Record90 | null;
  light: boolean;
  /** The page is kept in the browser and opens without internet. */
  kept: boolean;
};

const QUIET = { down: [], up: [], delays: { idle: [], down: [], up: [] } };
const START: Session = {
  step: null,
  case: EMPTY,
  where: null,
  findings: [],
  live: QUIET,
  trouble: null,
  lines: [],
  beats: [],
  watchingSince: null,
  outage: null,
  history: NOTHING,
  minutes: [],
  safety: UNASKED,
  elsewhere: { host: null, asking: false, answer: null, trouble: null },
  roading: false,
  kind: false,
  seen: [],
  officialAt: null,
  github: null,
  light: false,
  kept: false,
};

const BEATS_SHOWN = 600; // ten minutes
const LINES_KEPT = 300;
const LOOK_AGAIN_MS = 4000;
const LOOK_NOW_AND_THEN_MS = 60_000;

let state = START;
const listeners = new Set<() => void>();
export const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const current = () => state;
export const atFirst = () => START;
function set(patch: Partial<Session>) {
  state = { ...state, ...patch };
  listeners.forEach((f) => f());
}
/** The run this case holds: it is judged against the runs before it, not against itself. */
let ownRun: number | null = null;
/** Adds to the case, and thinks it over again. */
function learn(what: Partial<Case>) {
  const next = { ...state.case, ...what, at: Date.now() };
  const past = state.history.runs.filter((r) => r.at !== ownRun);
  set({ case: next, findings: deduce(next, past) });
}

let lineId = 0;
export function say(text: string, tone: Tone = "plain") {
  set({ lines: [...state.lines, { id: lineId++, at: Date.now(), text, tone }].slice(-LINES_KEPT) });
}
export const clearLines = () => set({ lines: [] });

// ---- the line: where it breaks

let open: ReturnType<typeof follow>["open"] = null;
let looking: Promise<Location> | null = null;

const ROUTER_SAID = {
  answered: "",
  silent: "Knocked on the router's usual addresses. No answer.",
  unasked: "The router wasn't asked: the browser wants your permission first.",
  denied: "The router wasn't asked: this page isn't allowed to reach your home network.",
  unsupported: "The router can't be asked from this browser.",
};

/** Follows the line from here to the internet. Asked twice at once, it looks once. */
export function look(o: { aloud?: boolean; asking?: boolean; router?: string } = {}): Promise<Location> {
  looking ??= lookNow(o).finally(() => {
    looking = null;
    again();
  });
  return looking;
}

/** What was heard from outside can explain a dead line, as long as it is fresh and of the network this device is on. */
const FRESH_MS = 30 * 60_000;
let leftAt = 0;
function afar(): Afar {
  const { officialAt, case: c } = state;
  const fresh = officialAt !== null && officialAt > leftAt && Date.now() - officialAt < FRESH_MS;
  const bad = (told: Official | null | undefined) =>
    told && told.incidents.find((i) => i.level === "critical" || i.level === "alert");
  // the servers that a look asks, and the boards of who runs them; this site stands on Cloudflare
  const run: Record<string, string[]> = { Cloudflare: ["Cloudflare", HERE], "Google Cloud": ["Google"] };
  const down = Object.entries(run).flatMap(([board, names]) => {
    const told = c.official?.[board];
    return told?.health === "outage" || bad(told) ? names : [];
  });
  return fresh ? { provider: bad(c.nearby?.provider)?.title ?? null, down } : NOTHING_KNOWN;
}

async function lookNow({ aloud = true, asking, router }: Parameters<typeof look>[0] & object): Promise<Location> {
  // a page that is still busy opening hears a "no" late, and a refusal on the spot then looks like one from far away
  await new Promise((free) => setTimeout(free));
  const device = readDevice();
  const door = asking || router ? await askRouter({ asking: true, typed: router }) : undefined;
  const scene = await lookAround(door);
  const where = locate(scene, device.os, afar());
  if (!isOut(where.kind)) learnHere({ worked: true });
  const before = state.where?.kind;
  set({ where });
  learn({ device, scene });

  if (aloud) {
    if (scene.router.state === "answered") say(`Router ${scene.router.ip} answered in ${ms(scene.router.ms)}.`, "good");
    else say(ROUTER_SAID[scene.router.state]);
    for (const a of scene.byNumber)
      say(`${a.who}, by number: ${a.ok ? `answered in ${ms(a.ms)}` : a.late ? "never answered" : "failed at once"}.`);
    for (const a of scene.byName)
      say(`${a.who}, by name: ${a.ok ? `answered in ${ms(a.ms)}` : a.late ? "never answered" : "failed at once"}.`);
  }
  if (aloud || where.kind !== before) say(`${where.title}.`, where.at ? "bad" : "good");

  const { open: now, closed } = follow(open, where, Date.now(), silent());
  open = now;
  if (closed) {
    say(`The line is back after ${lasted(closed.to! - closed.from)}.`, "good");
    set({ history: keepHistory({ ...state.history, outages: [...state.history.outages, closed] }) });
    void meet();
    void askAround();
    if (!state.light) {
      void askSafety();
      void askRoadOnly();
    }
  }
  if (now?.from !== state.outage?.from || now?.kind !== state.outage?.kind) set({ outage: now });
  return where;
}

let next: ReturnType<typeof setTimeout> | undefined;
/** How many looks in a row found a line that works, but not everywhere. */
let odd = 0;
/**
 * While something is wrong, looks again and again. One lost question makes a fine line look odd, so that is looked at
 * again soon; after a few times it is real, a network that blocks somebody, and now and then will do.
 */
function again() {
  clearTimeout(next);
  odd = !open && state.where?.at ? odd + 1 : 0;
  if (!open && !odd) return;
  const wait = open || odd < 3 ? LOOK_AGAIN_MS : LOOK_NOW_AND_THEN_MS;
  // the test fills the line on purpose, and what a look finds then says little
  next = setTimeout(() => (state.step && !open ? again() : void look({ aloud: false })), wait);
}

/** Learns who the internet thinks this is. */
let meeting: Promise<void> | null = null;
const meet = (): Promise<void> => (meeting ??= meetNow().finally(() => (meeting = null)));

async function meetNow() {
  const who = await identify();
  if (!who) return;
  const before = state.case.who;
  learn({ who });
  if (before && before.asn !== who.asn) {
    // another network: what was found out about the one before isn't true of this one
    leaveHere();
    learn({ routes: null, lookups: null, nearby: null });
    learnSafety({ outside: null, lists: null });
  }
  say(
    `You are ${who.ip}${who.provider ? `, a customer of ${shortName(who.provider)}` : ""}. Cloudflare answers from ${who.colo}.`,
  );
}

/** The visitor asks for the router to be checked: the browser may put its question. */
export async function checkRouter(ip?: string) {
  say(ip ? `Knocking on ${ip}.` : "Knocking on your router's door.");
  // a look already on its way doesn't know of this order
  await looking;
  await look({ asking: true, router: ip });
}

// ---- the services: whether they answer from here, and what they say of themselves

const STATUS_EVERY_MS = 5 * 60_000;
let around: Promise<void> | null = null;

/** Asked twice at once, it asks once. */
export const askAround = (): Promise<void> => (around ??= askAroundNow().finally(() => (around = null)));

/** The first round is asked while the line is still being followed: what is wrong out there can't wait. */
let early: Promise<Officials> | null = null;
const hearOfficials = () =>
  readOfficials((name, told) => learn({ official: { ...state.case.official, [name]: told } }));
/** The alerts of the round before, by name. Null: there was none. */
let known: Set<string> | null = null;

async function askAroundNow() {
  const first = early;
  early = null;
  const others = [callServices().then((services) => learn({ services })), lookAroundHere()];
  const official = await (first ?? hearOfficials());
  learn({ official });
  await Promise.all(others);
  set({ officialAt: Date.now() });
  const now = alertsNow({ official, boards: BOARDS, nearby: state.case.nearby }).filter((a) => a.level !== "info");
  const news = now.filter((a) => !known?.has(a.id));
  for (const a of news) say(`${a.who}, officially: ${a.title}.`, a.level === "warning" ? "warn" : "bad");
  if (!known && !news.length && heard(official)) say("No company reports trouble on its status page.", "good");
  known = new Set(now.map((a) => a.id));
  const github = official.GitHub;
  if (github) set({ github: await readGithubPast(github.parts.map((p) => p.id)) });
}

/** The visitor's own provider and country, as seen from outside. */
async function lookAroundHere() {
  await meeting; // both are only known once it is known who the visitor is
  const { who } = state.case;
  if (who) learn({ nearby: await lookNearby(who.asn, who.country) });
}

/** Everything that is wrong now: first the visitor's own line, then what the companies report. */
export function alerts({ case: c, where, outage, safety: { browser } }: Session): Alert[] {
  const all = alertsNow({
    official: c.official,
    boards: BOARDS,
    nearby: c.nearby,
    colo: c.who?.colo,
    line: where?.at ? { title: where.title, since: outage?.from ?? 0, out: isOut(where.kind) } : null,
  });
  const used = browser?.exploited?.length;
  if (!browser || !used) return all;
  const title = `${browser.name} ${parseInt(browser.version)} has ${used === 1 ? "a hole" : `${used} holes`} that attackers are using. Update it`;
  const mine: Alert = { who: "Your browser", title, since: 0, url: null, level: "critical", id: `browser|${title}` };
  return all.at(0)?.who === "Your line" ? [all[0], mine, ...all.slice(1)] : [mine, ...all];
}
/** Seen: these stay lit, and stop shouting. */
export function acknowledge(all: Alert[]) {
  set({ seen: keepSeen([...state.seen, ...all.map((a) => a.id)]) });
}

/** Now and then, while someone is looking and the line isn't being measured. */
function keepAsking() {
  setInterval(() => {
    const old = Date.now() - (state.officialAt ?? 0) > STATUS_EVERY_MS;
    if (old && !state.light && !state.step && !open && document.visibilityState === "visible") void askAround();
  }, 15_000);
}

// ---- the whole investigation

const ms = (v: number | null) => (v === null ? "unknown time" : `${Math.round(v)} ms`);
const mbps = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} Mbps`;

export async function investigate() {
  if (state.step) return;
  set({ step: "looking", live: QUIET, trouble: null });
  say("Opening the case.");
  try {
    // questions still in the air would steal from the test
    const settled = Promise.race([around, new Promise((done) => setTimeout(done, 4000))]);
    const [where, , udp, handshake, apple] = await Promise.all([
      look(),
      meet(),
      askUdp(),
      shakeHands(),
      askApple(),
      settled,
    ]);
    const out = isOut(where.kind);
    // on a dead line their silence says nothing about them
    if (!out) learn({ udp, apple, ...(handshake && { handshake }) });
    if (udp && !out)
      say(
        udp.open
          ? `UDP gets through${udp.nat ? `, and your router is ${udp.nat === "easy" ? "relaxed" : "strict"} about it` : ""}.`
          : "UDP gets no answer.",
      );
    // without names the test may still get through, on what the browser remembers
    if (out && where.kind !== "names") {
      set({ trouble: "No speed test: there is no line to test. Find the break first." });
      return;
    }

    const { speed, steady } = await testSpeed(state.light, hear);
    learn({ speed, steady });
    // the watch looks away during a test, so a line that died in it is found out here, before anyone is called over it
    if ((silent() !== null || !navigator.onLine) && isOut((await look({ aloud: false })).kind)) {
      set({ trouble: "The line broke in the middle of the test." });
      return;
    }
    const n = numbers(state.case);
    if (n.down === null && n.up === null) set({ trouble: state.trouble ?? "The test servers didn't answer." });
    else {
      say(
        `Download ${n.down === null ? "not measured" : mbps(n.down)}, upload ${n.up === null ? "not measured" : mbps(n.up)}.`,
        "good",
      );
      const run = {
        at: (ownRun = Date.now()),
        down: n.down,
        up: n.up,
        idle: n.idle,
        provider: state.case.who?.provider ?? null,
      };
      set({ history: keepHistory({ ...state.history, runs: [...state.history.runs, run] }) });
    }

    set({ step: "around" });
    say("Calling the services and the far side of the world.");
    const [world] = await Promise.all([callWorld(), askAround(), checkRoad()]);
    learn({ world });
    const services = state.case.services!;
    const asked = services.filter((s) => !s.blocked);
    const count = asked.filter((s) => s.ok).length;
    say(`${count} of ${asked.length} services answered.`, count === asked.length ? "good" : "warn");
    if (asked.length < services.length)
      say(`${services.length - asked.length} were never asked: something on this side blocks them.`);
    const odd = state.findings.filter((f) => f.weight === "bad" || f.weight === "warn");
    say(
      odd.length
        ? `Case closed. ${odd.length} thing${odd.length > 1 ? "s" : ""} to look at.`
        : "Case closed. Nothing suspicious.",
      odd.length ? "warn" : "good",
    );
    const said = remark(state);
    if (said) say(said);
    void askSafety();
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    set({ trouble: `The test stopped: ${why}.` });
    say(`The test stopped: ${why}.`, "bad");
  } finally {
    set({ step: null });
  }
}

function hear(n: SpeedNote) {
  const { live } = state;
  if (n.kind === "phase") {
    set({ step: n.phase });
    say({ idle: "Feeling the line at rest.", down: "Filling the way down.", up: "Filling the way up." }[n.phase]);
  } else if (n.kind === "delay")
    set({ live: { ...live, delays: { ...live.delays, [n.phase]: [...live.delays[n.phase], n.ms] } } });
  else if (n.kind === "flow") set({ live: { ...live, [n.phase]: [...live[n.phase], n.point] } });
  else if (n.kind === "refused") {
    const why =
      n.status === 429
        ? "The test servers have had enough of us for now. Wait a few minutes."
        : `The test servers refused (${n.status}).`;
    set({ trouble: why });
    say(why, "warn");
  }
}

// ---- the detective's own words

const JUST_BACK_MS = 10 * 60_000;
const WEEK_MS = 7 * 24 * 60 * 60_000;
/** Breaks that aren't the line's own doing: no wifi, no signal, a wrong clock, a login page. */
const NOT_THE_LINE: Break[] = ["no-link", "mobile", "clock", "turned-away"];

/** What he remembers of this line. All of it is on the page too, in the record. */
function memory({ case: c, history: { runs, outages }, outage, watchingSince }: Session, now: number): Memory {
  const last = outages.at(-1);
  const back = !!last?.to && now - last.to < JUST_BACK_MS && !(c.speed && (runs.at(-1)?.at ?? 0) > last.to);
  return {
    down: outage ? Math.max(0, now - outage.from) : null,
    gone: back ? lasted(last.to! - last.from) : null,
    waited: watchingSince === null ? 0 : now - watchingSince,
    died: outages.filter((o) => now - o.from < WEEK_MS && !NOT_THE_LINE.includes(o.kind)).length,
  };
}

/** What he has to say about it, unless he was told to stop nagging. */
export function remark(s: Session, seed = seedOf(s)): string | null {
  return s.kind ? null : sneer(s.case, s.where, quality(s.case, steadiness(s.minutes)), seed, memory(s, Date.now()));
}
/** The same case keeps the same words. */
const seedOf = ({ case: c, history, outage, watchingSince }: Session) =>
  Math.floor((outage?.from ?? (c.speed ? history.runs.at(-1)?.at : null) ?? watchingSince ?? 0) / 1000);

/** The step he has reached with this outage: each is said aloud once. */
let nagged = -1;
function nag() {
  const { outage, kind } = state;
  const step = outage ? nagOf(Math.max(0, Date.now() - outage.from)) : -1;
  if (step > nagged && !kind) say(remark(state)!, "warn");
  nagged = step;
}

const KIND = "speed-test:kind";
export function setKind(kind: boolean) {
  set({ kind });
  try {
    localStorage.setItem(KIND, kind ? "yes" : "no");
  } catch {
    // refused: this visit still knows
  }
}
const readKind = () => {
  try {
    return localStorage.getItem(KIND) === "yes";
  } catch {
    return false;
  }
};

// ---- whether the line can be fooled

let road: Promise<void> | null = null;
/** Hijacked routes, forged names and who reads along. Asked twice at once, it asks once. */
export const checkRoad = (): Promise<void> =>
  (road ??= checkRoadNow().finally(() => {
    road = null;
    set({ roading: false });
  }));

async function checkRoadNow() {
  set({ roading: true });
  await meeting; // whose routes they are is only known once it is known who the visitor is
  await Promise.all([askRoadOnly(), askLookups().then((lookups) => learn({ lookups }))]);
}
/** The part that only asks who is asked anyway, and RIPE. */
async function askRoadOnly() {
  await meeting;
  const routes = await askRoutes(state.case.who);
  if (routes.refuses === false && state.case.routes?.refuses !== false)
    say("Went to an address with a false signature, and got there. Your provider doesn't check routes.", "warn");
  learn({ routes });
}

/** Whether a site is down, or only from here. Globalping makes public what it is asked, so only what was typed. */
export async function askElsewhere(host: string) {
  if (state.elsewhere.asking) return;
  set({ elsewhere: { host, asking: true, answer: null, trouble: null } });
  try {
    const answer = await askWorld(host, state.case.who);
    set({ elsewhere: { host, asking: false, answer, trouble: null } });
  } catch (e) {
    const trouble =
      e instanceof TypeError || (e as Error).name === "TimeoutError" ? "Globalping didn't answer." : why(e);
    set({ elsewhere: { host, asking: false, answer: null, trouble } });
  }
}

// ---- the holes: in this browser, in the router, and in everything else

const learnSafety = (patch: Partial<Safety>) => set({ safety: { ...state.safety, ...patch } });

/** The visitor's own browser, and what attackers use at the moment. Asked once: both change by the day. */
async function askSafety() {
  const { browser, attacks, radar } = state.safety;
  const device = state.case.device;
  await Promise.all([
    !browser &&
      device &&
      checkBrowser(device.browser, device.os).then((told) => {
        learnSafety({ browser: told });
        const used = told?.exploited?.length;
        if (told && used) say(`${told.name} ${told.version}: ${used} known holes that attackers are using.`, "bad");
      }),
    !attacks &&
      askAttacks().then(
        (told) => learnSafety({ attacks: told }),
        () => {},
      ),
    !radar &&
      askRadar().then(
        (told) => learnSafety({ radar: told }),
        () => {},
      ),
  ]);
}

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
export async function checkModel(model: string) {
  if (state.safety.asking) return;
  learnSafety({ asking: "router", trouble: {} });
  say(`Looking up what is known about "${model}".`);
  try {
    const told = await holesOf(model);
    learnSafety({ router: { model, ...told } });
    const used = told.holes.filter((h) => h.exploited).length;
    say(`${told.total} known holes, ${used} of them used in attacks.`, used ? "bad" : told.total ? "warn" : "good");
  } catch (e) {
    learnSafety({ router: null, trouble: { router: why(e) } });
  }
  learnSafety({ asking: null });
}

/** What Shodan and the blocklists have on this address. They learn it by being asked: only when the visitor says so. */
export async function lookFromOutside() {
  const { who } = state.case;
  if (!who || state.safety.asking) return;
  learnSafety({ asking: "outside", trouble: {} });
  say("Asking Shodan and the blocklists what they have on this address.");
  const listed = askLists(who.ip).then((lists) => {
    learnSafety({ lists });
    if (lists?.on.length) say(`This address is on the list of ${lists.on.map((l) => l.name).join(", ")}.`, "warn");
  });
  try {
    const outside = await askOutside(who.ip);
    learnSafety({ outside });
    say(
      outside.doors.length
        ? `Open to everyone: ${outside.doors.map((d) => d.port).join(", ")}.`
        : "No open door on record.",
      outside.doors.length ? "warn" : "good",
    );
  } catch (e) {
    learnSafety({ trouble: { outside: why(e) } });
  }
  await listed;
  learnSafety({ asking: null });
}

/** How long it takes to meet a server for the first time. Null when the browser had met it already. */
async function shakeHands(): Promise<Handshake | null> {
  const url = `https://speed.cloudflare.com/__down?bytes=0&hello=${Math.random()}`;
  try {
    await (
      await fetch(url, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(5000) })
    ).arrayBuffer();
  } catch {
    return null;
  }
  const e = performance.getEntriesByName(url).at(-1) as PerformanceResourceTiming | undefined;
  if (!e || e.connectEnd === e.connectStart) return null;
  const dns = e.domainLookupEnd - e.domainLookupStart;
  // the server says how long it took to think; the rest is the way
  const thought = (e.serverTiming ?? [])
    .filter((t) => t.name.startsWith("cfSpeed"))
    .reduce((sum, t) => sum + t.duration, 0);
  return {
    dns: dns > 0 ? dns : null,
    tcp: (e.secureConnectionStart || e.connectEnd) - e.connectStart,
    tls: e.secureConnectionStart ? e.connectEnd - e.secureConnectionStart : 0,
    first: Math.max(0, e.responseStart - e.requestStart - thought),
  };
}

// ---- the watch

let beats: BeatWitness | null = null;
/** After waking up a phone's wifi needs a moment: a silence that begins before this is no news. */
let excusedUntil = 0;

function silent(): number | null {
  const since = silentSince(state.beats, epoch());
  return since !== null && since >= excusedUntil ? since : null;
}

let told = false;
function watch() {
  beats = sendBeats(beatFor(location.hostname), { time: epoch, at: (t) => t });
  beats.every(1000);
  set({ watchingSince: Date.now() });
  everySecond(() => {
    beats!.forget(BEATS_SHOWN);
    set({ beats: beats!.shots() });
    keepMinute();
    nag();
    // the test fills the line on purpose
    if (state.step) return;
    const since = silent();
    if (since !== null && !open && !told) {
      told = true;
      say("The line went silent. Looking into it.", "warn");
      void look({ aloud: false });
    }
    if (since === null) {
      told = false;
      // answers are coming again: close the case now, not at the next look
      if (open && answering(state.beats, epoch())) void look({ aloud: false });
    }
  });
}

const MINUTES_KEPT = 720;
let minuteFrom = epoch();
/** A minute with a test in it is no fair minute: the test fills the line on purpose. */
let minuteBusy = false;
function keepMinute() {
  minuteBusy ||= state.step === "down" || state.step === "up";
  const now = epoch();
  if (now - minuteFrom < 60_000) return;
  const minute = minuteOf(state.beats, now, minuteBusy);
  minuteFrom = now;
  minuteBusy = false;
  if (minute) set({ minutes: [...state.minutes, minute].slice(-MINUTES_KEPT) });
}

function onChange(what: string) {
  if (document.visibilityState === "hidden") return;
  say(what);
  // a look already on its way began before this, and may have seen the line half gone
  if (!state.step) void Promise.resolve(looking).then(() => look({ aloud: false }));
}

export function setLight(light: boolean) {
  set({ light });
}

/**
 * The few questions that follow the line leave first. Some thirty status pages asked in the same instant crowd them
 * out on a busy line, and a line that only answers late looks dead.
 */
const HEAD_START_MS = 400;

let begun = false;
/** Once per tab: the cheap questions, the watch, and keeping the page for a day without internet. */
export function begin() {
  if (begun) return;
  begun = true;
  const link = readLink();
  // a visitor who pays by the megabyte starts with the small test
  set({
    history: readHistory(),
    seen: readSeen(),
    kind: readKind(),
    light: !!link && (link.saveData || link.type === "cellular"),
  });
  if (!state.light) early = new Promise((go) => setTimeout(go, HEAD_START_MS)).then(hearOfficials);
  void look().then((where) => {
    // no line, no word from anyone: they are asked when it is back
    if (isOut(where.kind)) return void (early = null);
    void meet();
    if (state.light) return;
    void askAround();
    void askSafety();
    void askRoadOnly();
  });
  watch();
  keepAsking();
  window.addEventListener("offline", () => {
    leaveHere();
    leftAt = Date.now();
    onChange("The browser says the network is gone.");
  });
  window.addEventListener("pagehide", keepHere);
  window.addEventListener("online", () => onChange("The browser says the network is back."));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") excusedUntil = epoch() + 5000;
  });
  connection()?.addEventListener("change", () => {
    const now = readLink();
    if (now) learn({ device: readDevice() });
  });
  void keep();
}

async function keep() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    set({ kept: true });
  } catch (e) {
    say(`This browser won't keep the page for offline use: ${e instanceof Error ? e.message : e}.`, "warn");
  }
}
