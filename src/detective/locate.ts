import type { Asked, Confidence, Scene } from "./case";

/*
 * Where the line breaks. A signal leaves the device, goes over the wifi or the cable to the router, through the
 * provider, is told where a name lives, and reaches a site. Each stop leaves its own trace in a browser when it fails:
 * these were measured on real networks with each fault made on purpose (lab/home.ts).
 */

export const HOPS = ["device", "link", "router", "provider", "names", "sites"] as const;
export type Hop = (typeof HOPS)[number];
/** beyond: past the break, so nothing can be known of it. */
export type HopState = "ok" | "broken" | "unsure" | "beyond";

export type Break =
  "none" | "no-link" | "no-address" | "router-silent" | "past-router" | "router-or-past" | "names" | "some-sites";

export type Location = {
  kind: Break;
  /** Null: no break. */
  at: Hop | null;
  confidence: Confidence;
  title: string;
  explain: string;
  because: string[];
  steps: string[];
  hops: Record<Hop, HopState>;
};

const answered = (all: Asked[]) => all.filter((a) => a.ok);
const list = (all: string[]) =>
  all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
const names = (all: Asked[]) => list(all.map((a) => a.who));

/** Marks every stop before `at` as fine, `at` as broken and the rest as out of sight; `over` corrects single ones. */
function hopsTo(at: Hop, over: Partial<Record<Hop, HopState>> = {}): Record<Hop, HopState> {
  const i = HOPS.indexOf(at);
  const all = HOPS.map((hop, n) => [hop, n < i ? "ok" : n === i ? "broken" : "beyond"]);
  return { ...(Object.fromEntries(all) as Record<Hop, HopState>), ...over };
}

const LOGIN = "On hotel, café or office wifi, open http://neverssl.com: a login page may be waiting.";

export function locate(s: Scene, os = ""): Location {
  const reached = [...answered(s.byNumber), ...answered(s.byName)];
  return reached.length || s.freshName.ok ? connected(s) : cutOff(s, os);
}

function cutOff(s: Scene, os: string): Location {
  const asked = [...s.byNumber, ...s.byName];
  const nobody = `None of ${asked.length} servers answered: ${names(asked)}.`;

  if (!s.online)
    return {
      kind: "no-link",
      at: "link",
      confidence: "certain",
      title: "This device isn't connected to any network",
      explain:
        "The signal never leaves this device, so your provider and your router's internet are not to blame yet. Wifi is off or out of range, the cable is out or dead, or the network gave this device no address at all.",
      because: ["The browser reports no network at all.", nobody],
      steps: [
        "Wifi: check it is on, airplane mode is off, and the device has joined your network.",
        "Cable: push both ends in until they click, and look for a light beside the socket. No light: try another cable, then another port on the router.",
        "It says connected all the same? Then it has no address: restart the router, which hands them out.",
        "Still nothing: restart this device's network adapter, or the device.",
      ],
      hops: hopsTo("link"),
    };

  if (s.address === false)
    return {
      kind: "no-address",
      at: "link",
      confidence: "likely",
      title: "Connected, but the router gave this device no address",
      explain:
        "The wifi or the cable is up, yet this device has no usable address on the network. Routers hand these out automatically (DHCP), and that step seems to have failed.",
      because: [
        "The browser reports a network, so the link itself is up.",
        "This device shows no address with a way out. It has shown one on a working connection before.",
        nobody,
      ],
      steps: [
        "Turn wifi off and on again, or unplug the cable for ten seconds.",
        renew(os),
        "If other devices have the same problem, restart the router: it is the one handing out addresses.",
        "If you once typed an address by hand on this device, set it back to automatic.",
      ],
      hops: hopsTo("link"),
    };

  if (s.router.state === "answered")
    return {
      kind: "past-router",
      at: "provider",
      confidence: "likely",
      title: "Your router answers. The internet behind it doesn't",
      explain:
        "Your device and your wifi or cable are fine. The break is where your router meets your provider: the line outside, the provider itself, or the box that joins them.",
      because: [
        `The router at ${s.router.ip} answered in ${Math.round(s.router.ms ?? 0)} ms.`,
        nobody,
        ...(s.byNumber.length > 1 ? ["Servers asked by number failed too, so it isn't only name lookup."] : []),
      ],
      steps: [
        "Look at the router: a red or missing internet light (WAN, PON, LOS or DSL) means the line outside is down.",
        "Unplug the router and the provider's box for 30 seconds, then wait three minutes.",
        LOGIN,
        "Still down: call your provider and say the router answers but nothing past it does. It skips their first ten questions.",
      ],
      hops: hopsTo("provider"),
    };

  const linkOk = s.address === true;
  if (s.router.state === "silent" && s.router.known)
    return {
      kind: "router-silent",
      at: "router",
      confidence: "likely",
      title: "Your router stopped answering",
      explain:
        "This device is on the network, but the router at the address that used to answer is silent. It may be frozen, restarting, or out of reach.",
      because: [`${s.router.ip} has answered before, and doesn't now.`, nobody],
      steps: [
        "Check the router has power and its lights are on.",
        "Move closer to it, in case the wifi signal is only just there.",
        "Unplug it for 30 seconds, then wait three minutes.",
        "If you changed networks since the last visit, this is another router: type its address in the router check.",
      ],
      hops: hopsTo("router", linkOk ? {} : { link: "unsure" }),
    };

  return {
    kind: "router-or-past",
    at: "router",
    confidence: "hunch",
    title: "The break is at your router or beyond it",
    explain: `This device is on a network, but nothing outside answers. ${
      s.router.state === "unasked"
        ? "Let the page check your router to tell the two apart."
        : s.router.state === "silent"
          ? "No router answered at the usual addresses. Yours may use another: type it in to tell the two apart."
          : "This browser can't check the router, so the two can't be told apart from here."
    }`,
    because: [
      "The browser reports a network.",
      ...(linkOk ? ["This device holds an address with a way out, so the router did hand one out."] : []),
      nobody,
    ],
    steps: [
      "Try another device on the same network. If it works, restart this one.",
      "Look at the router: a red or missing internet light means the line outside is down.",
      "Unplug the router for 30 seconds, then wait three minutes.",
      LOGIN,
    ],
    hops: hopsTo("router", { router: "unsure", provider: "unsure", ...(linkOk ? {} : { link: "unsure" }) }),
  };
}

function renew(os: string) {
  if (/windows/i.test(os)) return "Ask for a new address: open Terminal and run ipconfig /renew.";
  if (/mac/i.test(os))
    return "Ask for a new address: System Settings, Network, your connection, Details, TCP/IP, Renew.";
  if (/android|ios/i.test(os)) return "Forget the network in your wifi settings, then join it again.";
  return "Ask for a new address: disconnect and reconnect the network from your system's settings.";
}

function connected(s: Scene): Location {
  const router: HopState = s.router.state === "answered" ? "ok" : "unsure";
  // the internet answers, so whatever lies before it works; a router that keeps quiet is only shy
  const hops: Record<Hop, HopState> = {
    device: "ok",
    link: "ok",
    router,
    provider: "ok",
    names: "ok",
    sites: "ok",
  };
  const byNumber = answered(s.byNumber);
  const byName = answered(s.byName);

  const failed = s.byName.filter((a) => !a.ok);
  // the browser remembers names for a while, so with a dead name server some still answer; a new one can't
  if (byNumber.length && !s.freshName.ok)
    return {
      kind: "names",
      at: "names",
      confidence: failed.length ? "likely" : "hunch",
      title: "The internet works. Looking up names doesn't",
      explain: byName.length
        ? "Sites you opened a moment ago still work, because this browser remembers where they live. New ones fail: the name server (DNS) your network uses is down or blocked."
        : "Servers answer when asked by number, but every name fails. The name server (DNS) your network uses is down or blocked, so sites look dead when they aren't.",
      because: [
        `${names(byNumber)} answered by number.`,
        ...(failed.length ? [`${names(failed)} failed by name.`] : []),
        "Names nobody had asked for before failed at four different companies.",
        ...(byName.length ? [`${names(byName)} answered by name, which this browser may still remember.`] : []),
      ],
      steps: [
        "Set your device's DNS to 1.1.1.1 or 8.8.8.8. This alone often fixes it.",
        "Restart the router: it usually passes name lookups on.",
        "Turn off a VPN or ad blocker that handles DNS, and try again.",
      ],
      hops: { ...hops, names: "broken", sites: "beyond" },
    };

  if (failed.length && byName.length)
    return {
      kind: "some-sites",
      at: "sites",
      confidence: "hunch",
      title: "Some places answer and others don't",
      explain:
        "Your line works. Either those servers have a problem of their own, or something on this network blocks them.",
      because: [`${names(byName)} answered.`, `${names(failed)} didn't.`],
      steps: [
        "Wait a minute and check again.",
        "Try from mobile data. If it works there, this network is blocking it.",
      ],
      hops: { ...hops, sites: "broken" },
    };

  return {
    kind: "none",
    at: null,
    confidence: "certain",
    title: "The line is clear, end to end",
    explain: "Every stop between this device and the internet that can be checked from a browser is working.",
    because: [
      ...(byNumber.length ? [`${names(byNumber)} answered by number.`] : []),
      ...(byName.length ? [`${names(byName)} answered by name.`] : []),
      ...(s.freshName.ok ? ["A name nobody had asked for before was found."] : []),
    ],
    steps: [],
    hops,
  };
}
