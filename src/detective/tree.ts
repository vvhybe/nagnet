import type { Asked, Reply, Scene } from "./case";
import type { Cause } from "./causes";
import type { Afar, Hop, HopState, Verdict } from "./locate";
import { AT_ONCE_MS } from "../clues/ask";

/*
 * How a verdict is reached: one question after the other, the one that rules out most first. What each fault looks
 * like from a page was measured on real networks with that fault made on purpose (lab/home.ts), not guessed.
 *
 * Every answer has its branch: a tree with a hole in it doesn't compile. verdicts.test.ts walks it with everything a
 * page could ever see, and with every cause that is known.
 */

type Clues = {
  s: Scene;
  os: string;
  afar: Afar;
  /** Who answered, by number, without any name being looked up. */
  numbers: string[];
  /** Who was asked by name and answered, and who didn't. This site's own server is one of them. */
  named: string[];
  unnamed: string[];
  /** The questions that got no answer. IPv6 isn't counted: most lines have none, and nothing is wrong with them. */
  silent: Reply[];
};
export type Ending = (k: Clues) => Verdict;
export type Fork = {
  ask: string;
  /** Which branch, and why in words. Null: not worth a word. */
  look: (k: Clues) => [branch: string, told: string | null];
  to: Record<string, Fork | Ending>;
};
const fork = <B extends string>(
  ask: string,
  look: (k: Clues) => [B, string | null],
  to: Record<NoInfer<B>, Fork | Ending>,
): Fork => ({ ask, look, to });

/** This site's own server, among those asked by name. */
export const HERE = "this site";
const who = (all: Asked[], ok: boolean) => all.filter((a) => a.ok === ok).map((a) => a.who);
const list = (all: string[]) => {
  const once = [...new Set(all)];
  return once.length < 2 ? (once[0] ?? "") : `${once.slice(0, -1).join(", ")} and ${once.at(-1)}`;
};
const ms = (v: number) => `${Math.max(1, Math.round(v))} ms`;

export function cluesOf(s: Scene, os: string, afar: Afar): Clues {
  const byName = [...s.byName, ...(s.own ? [{ who: HERE, ...s.own }] : [])];
  return {
    ...{ s, os, afar },
    numbers: [...who(s.byNumber, true), ...(s.v6?.ok ? ["Cloudflare (over IPv6)"] : [])],
    named: who(byName, true),
    unnamed: who(byName, false),
    silent: [...s.byNumber, ...byName, s.freshName].filter((a) => !a.ok),
  };
}

// ---- what can be told from the clues

const atOnce = (all: Reply[]) => all.every((a) => !a.late && a.ms < AT_ONCE_MS);
/** Slower than any refusal, and sooner than a computer gives up on a router that is gone, which takes three seconds. */
const REFUSED_MS = 1500;
/** Names don't count: with a dead line the router itself often says at once that it can't look them up. */
const refused = ({ s }: Clues) => s.byNumber.length > 0 && s.byNumber.every((a) => !a.late && a.ms < REFUSED_MS);

/**
 * Sites prove who they are with papers that are good for 398 days at most. To a clock further back than that, no
 * paper is good yet, and nothing opens. It only has to be right about the past, so it never needs to be moved.
 */
const WRITTEN = Date.UTC(2026, 11, 29);
const PAPERS_MS = 400 * 86_400_000;
const inThePast = (at: number) => at < WRITTEN - PAPERS_MS;
const day = (at: number) =>
  new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// ---- the endings

/** Marks every stop before `at` as fine, `at` as broken and the rest as out of sight; `over` corrects single ones. */
const ORDER: Hop[] = ["device", "link", "router", "provider", "names", "sites"];
function hopsTo(at: Hop, over: Partial<Record<Hop, HopState>> = {}): Record<Hop, HopState> {
  const i = ORDER.indexOf(at);
  const all = ORDER.map((hop, n) => [hop, n < i ? "ok" : n === i ? "broken" : "beyond"]);
  return { ...(Object.fromEntries(all) as Record<Hop, HopState>), ...over };
}
/** The internet answers, so whatever lies before it works; a router that keeps quiet is only shy. */
const working = ({ s }: Clues, over: Partial<Record<Hop, HopState>> = {}): Record<Hop, HopState> => ({
  ...{ device: "ok", link: "ok", provider: "ok", names: "ok", sites: "ok" },
  router: s.router.state === "answered" ? "ok" : "unsure",
  ...over,
});
const doorOpen = ({ s }: Clues) => s.router.state === "answered";
/** A phone that doesn't say how it is connected may be on mobile data, where there is no router to blame. */
const maybeMobile = ({ s, os }: Clues) => s.mobile === null && /android|ios/i.test(os);
const metHere = ({ s }: Clues) => s.router.met === "here";
/** Apple's systems say no themselves, for twenty seconds, once a router doesn't answer to its name. */
const goneOnApple = (k: Clues) => /mac|ios/i.test(k.os) && metHere(k) && !doorOpen(k);
/** A router that answered on an earlier visit, and is silent now. */
const metOnce = ({ s }: Clues) => s.router.state === "silent" && s.router.met !== null;
const MOBILE: Cause[] = ["signal", "allowance"];
/** What fits as well when the device doesn't say whether it holds an address. */
const UNSAID: Cause[] = ["no-address", "unplugged"];
/** With no answer from the router, the way to it is only known to work if the router gave this device an address. */
const linkOf = ({ s }: Clues): Partial<Record<Hop, HopState>> => (s.address === true ? {} : { link: "unsure" });

const LOGIN = "On hotel, café or office wifi, open http://neverssl.com: a login page may be waiting.";
const GUARD = "Using a VPN, a firewall or a security app? Turn it off for a moment and look again.";
const LIGHT =
  "Look at the router: a red or missing internet light (WAN, PON, LOS or DSL) means the line outside is down.";
const UNPLUG = "Unplug the router and the provider's box for 30 seconds, then wait three minutes.";

const clear: Ending = (k) => ({
  kind: "none",
  at: null,
  confidence: "certain",
  title: "The line is clear, end to end",
  explain: `Every stop between this device and the internet that can be checked from a browser is working.${
    k.numbers.length
      ? ""
      : " The two name servers that were called by number kept quiet, as they do on networks that allow only their own."
  }`,
  cause: "fine",
  or: [],
  steps: [],
  hops: working(k),
});

const noLink: Ending = () => ({
  kind: "no-link",
  at: "link",
  confidence: "certain",
  title: "This device isn't connected to any network",
  explain:
    "The signal never leaves this device, so your provider and your router's internet are not to blame yet. Wifi is off or out of range, the cable is out or dead, or the network gave this device no address at all.",
  cause: "unplugged",
  or: ["no-address"],
  steps: [
    "Wifi: check it is on, airplane mode is off, and the device has joined your network.",
    "Cable: push both ends in until they click, and look for a light beside the socket. No light: try another cable, then another port on the router.",
    "It says connected all the same? Then it has no address: restart the router, which hands them out.",
    "Still nothing: restart this device's network adapter, or the device.",
  ],
  hops: hopsTo("link"),
});

const wrongClock: Ending = ({ s, os }) => ({
  kind: "clock",
  at: "device",
  confidence: "certain",
  title: "This device's clock is wrong",
  explain: `It says ${day(s.at)}, and this page is younger than that. Every secure site shows papers with a date, and to this device they are all from the future, so it refuses them. Until the date is right, the finest line looks dead.`,
  cause: "clock",
  or: [],
  steps: [
    setClock(os),
    "Then look again. If something else is broken too, it only shows once the date is right.",
    "Wrong again after the next start? The little battery on the computer's main board is empty. It costs less than a coffee.",
  ],
  hops: hopsTo("device"),
});

const noAddress: Ending = ({ os }) => ({
  kind: "no-address",
  at: "link",
  confidence: "likely",
  title: "Connected, but the router gave this device no address",
  explain:
    "The wifi or the cable is up, yet this device has no usable address on the network. Routers hand these out automatically (DHCP), and that step seems to have failed.",
  cause: "no-address",
  or: ["router"],
  steps: [
    "Turn wifi off and on again, or unplug the cable for ten seconds.",
    renew(os),
    "If other devices have the same problem, restart the router: it is the one handing out addresses.",
    "If you once typed an address by hand on this device, set it back to automatic.",
  ],
  hops: hopsTo("link"),
});

const FLY = "Turn airplane mode on, count to ten, and turn it off: the phone looks for a mast afresh.";

const mobileDead: Ending = (k) => ({
  kind: "mobile",
  at: "provider",
  confidence: "likely",
  title: "You are on mobile data, and it leads nowhere",
  explain:
    "The phone says it is on the mobile network, and nothing outside answers. No router is involved: the break is between the phone, the mast and the company behind it.",
  // a weak signal loses questions; a company that wants to be paid first turns them away
  cause: refused(k) ? "allowance" : "signal",
  or: [refused(k) ? "signal" : "allowance", "line", "guard"],
  steps: [
    FLY,
    "Fewer than two bars? Go to a window, or outside. In a crowd the mast itself is the bottleneck: wait, or walk.",
    "Used up this month's data? Many plans then stop. Abroad, roaming may be switched off: look in the settings, and at the price.",
    "Use wifi if there is any.",
    GUARD,
  ],
  hops: hopsTo("provider", { router: "unsure" }),
});

const providerDark: Ending = (k) => ({
  kind: "provider-dark",
  at: "provider",
  confidence: "likely",
  title: "Your provider is going dark, and you with it",
  explain: `The last word from outside, before you were cut off: ${k.afar.provider}. Your line died too, and that is hardly a coincidence.`,
  cause: "line",
  or: k.s.mobile
    ? [...MOBILE, "guard"]
    : ["gate", "guard", ...(doorOpen(k) ? [] : (["router"] as const)), ...(maybeMobile(k) ? MOBILE : [])],
  steps: [
    ...(k.s.mobile
      ? ["Nothing you do to the phone will repair this.", "Use wifi meanwhile, if it comes from another company."]
      : [
          "Nothing in your home will repair this. Leave the router alone.",
          "Use mobile data meanwhile, if it comes from another company.",
        ]),
    "Leave this page open: it says when the line is back, and how long it was gone.",
    ...(doorOpen(k) || k.s.mobile
      ? []
      : ["Only you, and the neighbours are fine? Then unplug the router for 30 seconds after all."]),
  ],
  hops: hopsTo("provider", doorOpen(k) ? {} : { router: "unsure", ...linkOf(k) }),
});

const pastRouter: Ending = () => ({
  kind: "past-router",
  at: "provider",
  confidence: "likely",
  title: "Your router answers. The internet behind it doesn't",
  explain:
    "Your device and your wifi or cable are fine. The break is where your router meets your provider: the line outside, the provider itself, or the box that joins them.",
  cause: "line",
  or: ["gate", "guard"],
  steps: [
    LIGHT,
    UNPLUG,
    LOGIN,
    GUARD,
    "Still down: call your provider and say the router answers but nothing past it does. It skips their first ten questions.",
  ],
  hops: hopsTo("provider"),
});

/** Somebody says no. Who, depends on whether this network has let anything through before. */
const turnedAway: Ending = (k) => {
  const { s, os } = k;
  const first = !s.worked ? "gate" : metHere(k) && !doorOpen(k) ? "guard" : "line";
  const why = {
    gate: "A login page does that until you have logged in, and so does a router that knows its line is down.",
    line: "A router does that when it knows that its line is down. So does a login page, when it has forgotten you.",
    guard:
      "And the router no longer hears you either, so it is most likely something on this device that lets nothing out.",
  };
  const order: Record<typeof first, Cause[]> = {
    gate: ["gate", "line", "guard"],
    line: ["line", "gate", "guard"],
    guard: ["guard", "line", "gate"],
  };
  const advice: Partial<Record<Cause, string>> = { gate: LOGIN, line: LIGHT, guard: GUARD };
  const unsaid = s.address === null && !doorOpen(k);
  return {
    kind: "turned-away",
    at: doorOpen(k) ? "provider" : "router",
    confidence: "hunch",
    title: "Something turns every question away",
    explain: `On a dead line questions get lost. Yours come back with a no, within ${ms(Math.max(...s.byNumber.map((a) => a.ms)))}. ${why[first]}`,
    cause: first,
    or: [
      ...order[first].slice(1),
      "clock",
      // some computers say no themselves, in the name of a router that is gone
      ...(doorOpen(k) ? [] : (["router"] as const)),
      ...(unsaid ? UNSAID : []),
      ...(maybeMobile(k) ? MOBILE : []),
    ],
    steps: [
      ...order[first].map((cause) => advice[cause]!),
      `Look at this device's date. It says ${day(s.at)}: with a wrong one, every secure site refuses you.`,
      UNPLUG,
      ...(unsaid ? [renew(os)] : []),
    ],
    hops: doorOpen(k) ? hopsTo("provider") : hopsTo("router", { router: "unsure", provider: "unsure", ...linkOf(k) }),
  };
};

const routerSilent: Ending = (k) => ({
  kind: "router-silent",
  at: "router",
  confidence: "likely",
  title: "Your router stopped answering",
  explain:
    "This device is on the network, but the router that answered a while ago is silent. It may be frozen, restarting, or out of reach.",
  cause: "router",
  or: [
    ...(["unplugged", "guard"] as const),
    ...(k.s.address === null ? (["no-address"] as const) : []),
    ...(maybeMobile(k) ? MOBILE : []),
  ],
  steps: [
    "Check the router has power and its lights are on.",
    "Move closer to it, in case the wifi signal is only just there.",
    "Unplug it for 30 seconds, then wait three minutes.",
    GUARD,
  ],
  hops: hopsTo("router", linkOf(k)),
});

const routerOrPast: Ending = (k) => ({
  kind: "router-or-past",
  at: "router",
  confidence: "hunch",
  title: "The break is at your router or beyond it",
  explain: `This device is on a network, but nothing outside answers. ${
    k.s.router.state === "unasked"
      ? "Let the page check your router to tell the two apart."
      : metOnce(k)
        ? `If you are where ${k.s.router.ip} answered on an earlier visit, it is the router. Anywhere else, it may be either.`
        : k.s.router.state === "silent"
          ? "No router answered at the usual addresses. Yours may use another: type it in to tell the two apart."
          : "This browser can't check the router, so the two can't be told apart from here."
  }`,
  // a router that has answered before is the first to look at; where none is known, more lines die than routers
  cause: metOnce(k) ? "router" : "line",
  or: [
    metOnce(k) ? "line" : "router",
    ...(["gate", "guard"] as const),
    ...(k.s.address === null ? UNSAID : (["unplugged"] as const)),
    ...(maybeMobile(k) ? MOBILE : []),
  ],
  steps: [
    ...(maybeMobile(k) ? [`On mobile data? ${FLY}`] : []),
    ...["Try another device on the same network. If it works, restart this one.", LIGHT, UNPLUG, LOGIN, GUARD],
  ],
  hops: hopsTo("router", { router: "unsure", provider: "unsure", ...linkOf(k) }),
});

const namesDead: Ending = (k) => ({
  kind: "names",
  at: "names",
  // four hosting companies can be forbidden as well as unfindable; with known names failing too, that is less likely
  confidence: k.s.byName.some((a) => !a.ok) ? "likely" : "hunch",
  title: "The internet works. Looking up names doesn't",
  explain: k.named.length
    ? "Sites you opened a moment ago still work, because this browser remembers where they live. New ones fail: the name server (DNS) your network uses is down or blocked."
    : "Servers answer when asked by number, but every name fails. The name server (DNS) your network uses is down or blocked, so sites look dead when they aren't.",
  cause: "names",
  or: atOnce([k.s.freshName]) ? ["blocker", "filter"] : ["filter"],
  steps: [
    "Set your device's DNS to 1.1.1.1 or 8.8.8.8. This alone often fixes it.",
    "Restart the router: it usually passes name lookups on.",
    "Turn off a VPN or ad blocker that handles DNS, and try again.",
  ],
  hops: working(k, { names: "broken", sites: "beyond" }),
});

const blocked: Ending = (k) => {
  const all = !k.s.freshName.ok;
  return {
    kind: "blocked",
    at: "sites",
    confidence: "likely",
    title: all
      ? "The line works. Something near you blocks nearly everything"
      : `The line works. Something near you blocks ${list(k.unnamed)}`,
    explain:
      "The questions were turned away sooner than any server could answer, so they never got far: an extension in this browser, a security app on this device, or a filter in the router said no. Your provider has nothing to do with it.",
    cause: "blocker",
    or: ["filter"],
    steps: [
      "Open this page in a private window, where most extensions are off. Better there? Then it is one of them.",
      "Pause the ad blocker, the security app or the VPN, and look again.",
      "At a school, in an office or behind a family filter it may be a rule. Mobile data tells you.",
    ],
    hops: working(k, { sites: "broken" }),
  };
};

const few: Ending = (k) => ({
  kind: "few",
  at: "sites",
  confidence: "hunch",
  title: "Only a few places answer",
  explain: `The line works: ${list(k.named)} answered. But nobody could be reached by number, and no new name was found. Some networks let only chosen places through. A dead name server looks much the same, for as long as this browser remembers where the others live.`,
  cause: "filter",
  or: ["names", "loss"],
  steps: [
    "Open a site you haven't opened for weeks. If it fails, set your device's DNS to 1.1.1.1 or 8.8.8.8 and try again.",
    "Try from mobile data. If it works there, this network is choosing for you.",
    "At a school or an office, ask whoever runs the network. At home, look for a filter in the router.",
  ],
  hops: working(k, { names: "unsure", sites: "broken" }),
});

const someSites: Ending = (k) => ({
  kind: "some-sites",
  at: "sites",
  confidence: "hunch",
  title: "Some places answer and others don't",
  explain:
    "Your line works. Either those servers have a problem of their own, or something on this network blocks them.",
  cause: "filter",
  or: ["theirs", "loss"],
  steps: ["Wait a minute and check again.", "Try from mobile data. If it works there, this network is blocking it."],
  hops: working(k, { sites: "broken" }),
});

const theirs: Ending = (k) => {
  const down = list(k.unnamed.filter((name) => k.afar.down.includes(name)));
  return {
    kind: "some-sites",
    at: "sites",
    confidence: "likely",
    title: `Your line works. ${down} doesn't`,
    explain: `${down} says so itself. A good part of the internet stands on it, so many sites may be out that have nothing else in common.`,
    cause: "theirs",
    or: ["filter", "loss"],
    steps: ["Wait. It isn't yours to repair.", "Look under “Is it you, or is it them?” for what they say about it."],
    hops: working(k, { sites: "broken" }),
  };
};

// ---- the questions

const howLost = (lost: Fork | Ending) =>
  fork(
    "How did the questions fail?",
    (k) =>
      refused(k)
        ? goneOnApple(k)
          ? ["lost", "They were turned away at once, as this system does for a router that is gone."]
          : ["refused", `They were turned away, the first after ${ms(Math.min(...k.s.byNumber.map((a) => a.ms)))}.`]
        : ["lost", "They got lost. Nobody even said no."],
    { refused: turnedAway, lost },
  );

const fromOutside = (no: Fork | Ending) =>
  fork(
    "Is your provider in trouble, seen from outside?",
    ({ afar }) => (afar.provider ? ["yes", `Yes: ${afar.provider}.`] : ["no", null]),
    { yes: providerDark, no },
  );

/** Whoever is asked about here got no word from the router. */
const withoutRouter = fork(
  "Does this device hold an address?",
  ({ s }) =>
    s.address === false
      ? ["no", "None with a way out. It has shown one before, on a working connection."]
      : ["yes", s.address ? "Yes, one with a way out." : "This browser doesn't say."],
  {
    no: noAddress,
    yes: fork(
      "Has the router answered here before?",
      ({ s: { router } }) => {
        if (router.state !== "silent") return ["no", null];
        if (router.met === "here") return ["yes", "Yes, since this device joined this network. Now it doesn't."];
        const once = `${router.ip} has, on an earlier visit. That may have been another network.`;
        return ["no", router.met ? once : "Not that this page knows."];
      },
      { yes: howLost(routerSilent), no: fromOutside(howLost(routerOrPast)) },
    ),
  },
);

const byRouter = fork(
  "Does the router answer?",
  ({ s: { router } }) => {
    if (router.state === "answered") return ["yes", `Yes, ${router.ip} did, in ${ms(router.ms ?? 0)}.`];
    const why = {
      silent: router.ip ? `No. ${router.ip} is silent.` : "No, not at the usual addresses.",
      unasked: "It wasn't asked. The browser wants your permission first.",
      denied: "It wasn't asked. This page isn't allowed to.",
      unsupported: "This browser lets no page ask.",
    };
    return ["no", why[router.state]];
  },
  { yes: fromOutside(howLost(pastRouter)), no: withoutRouter },
);

const cutOff = fork(
  "Is this device on a network?",
  // some systems tell the browser nonsense; a router that answers knows better
  (k) =>
    k.s.online || doorOpen(k)
      ? ["yes", k.s.online ? "The browser says so." : "The browser says no, but the router answers."]
      : ["no", "The browser reports no network at all."],
  {
    no: noLink,
    yes: fork(
      "Can its clock be right?",
      ({ s }) => (inThePast(s.at) ? ["no", `It says ${day(s.at)}. This page wasn't written then.`] : ["yes", null]),
      {
        no: wrongClock,
        yes: fork(
          "Is it on mobile data?",
          ({ s }) => (s.mobile ? ["yes", "Yes, the browser says so."] : ["no", null]),
          { yes: fromOutside(mobileDead), no: byRouter },
        ),
      },
    ),
  },
);

const NEAR = "Sooner than any server could: something near you said no.";

const connected = fork(
  "Are names found that nobody asked for before?",
  ({ s }) => (s.freshName.ok ? ["yes", `Yes, in ${ms(s.freshName.ms)}.`] : ["no", "No, at four different companies."]),
  {
    yes: fork(
      "Does everybody answer who is asked by name?",
      (k) => (k.unnamed.length ? ["no", `Not ${list(k.unnamed)}.`] : ["yes", `Yes: ${list(k.named)}.`]),
      {
        yes: clear,
        no: fork(
          "How did the silent ones fail?",
          ({ s }) =>
            atOnce([...s.byName, ...(s.own ? [s.own] : [])].filter((a) => !a.ok))
              ? ["at once", NEAR]
              : ["later", "They took their time, so the questions did leave."],
          {
            "at once": blocked,
            later: fork(
              "Do they admit to trouble?",
              (k) => {
                const down = k.unnamed.filter((name) => k.afar.down.includes(name));
                return down.length ? ["yes", `Yes, ${list(down)} does.`] : ["no", null];
              },
              { yes: theirs, no: someSites },
            ),
          },
        ),
      },
    ),
    no: fork(
      "Does anybody answer by number, without a name?",
      (k) => (k.numbers.length ? ["yes", `Yes: ${list(k.numbers)}.`] : ["no", "Nobody does."]),
      {
        yes: namesDead,
        no: fork(
          "How did the silent ones fail?",
          (k) => (atOnce(k.silent) ? ["at once", NEAR] : ["later", "They got lost, or took their time."]),
          { "at once": blocked, later: few },
        ),
      },
    ),
  },
);

export const TREE: Fork = fork(
  "Does anything outside answer?",
  (k) => {
    const heard = [...k.numbers, ...k.named];
    if (heard.length || k.s.freshName.ok)
      return ["yes", `Yes: ${heard.length ? list(heard) : "a site with a name made up for this"}.`];
    const asked = new Set([...who(k.s.byNumber, false), ...k.unnamed]);
    return ["no", `Nothing: ${[...asked].map((name) => `not ${name}`).join(", ")}.`];
  },
  { yes: connected, no: cutOff },
);

// ---- what depends on the system in use

function renew(os: string) {
  if (/windows/i.test(os)) return "Ask for a new address: open Terminal and run ipconfig /renew.";
  if (/mac/i.test(os))
    return "Ask for a new address: System Settings, Network, your connection, Details, TCP/IP, Renew.";
  if (/android|ios/i.test(os)) return "Forget the network in your wifi settings, then join it again.";
  return "Ask for a new address: disconnect and reconnect the network from your system's settings.";
}

function setClock(os: string) {
  const where = /windows/i.test(os)
    ? "Settings, Time & language, Date & time"
    : /mac|ios/i.test(os)
      ? `${/mac/i.test(os) ? "System Settings" : "Settings"}, General, Date & Time`
      : "your system's settings, under date and time";
  return `Set the date and the time by hand, in ${where}. “Automatic” needs the internet, and that is what you haven't got.`;
}
