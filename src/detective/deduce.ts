import { boardOf } from "../status/sources";
import { isApple, isExit } from "../clues/apple";
import { coloOf } from "../status/read";
import { places } from "../world/places";
import type { Case, Confidence } from "./case";
import { numbers } from "./quality";

/*
 * What the clues say together. Every deduction carries the evidence it stands on and how sure it is, and is only made
 * when its clues were really gathered: a clue that is missing proves nothing.
 */

export type Weight = "bad" | "warn" | "note" | "good";
export type Finding = {
  id: string;
  weight: Weight;
  confidence: Confidence;
  title: string;
  detail: string;
  because: string[];
  /** One thing to do about it, if anything can be done. */
  fix?: string;
};

/** What a past run looked like, enough to tell an ordinary day from a bad one. */
export type Past = { at: number; down: number | null; up: number | null; idle: number | null };

const ORDER: Weight[] = ["bad", "warn", "note", "good"];
const r = Math.round;
const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
const speed = (v: number) => `${v < 10 ? v.toFixed(1) : r(v)} Mbps`;
const isV4 = (ip: string | null | undefined): ip is string => !!ip && !ip.includes(":");

/** Light in glass covers 200 km in a millisecond, there and back is twice the way. */
export const fibreMs = (km: number) => (2 * km) / 200;

export function deduce(c: Case, past: Past[] = []): Finding[] {
  const all: Finding[] = [
    ...underLoad(c),
    ...losses(c),
    ...reach(c),
    ...identity(c),
    ...trust(c),
    ...ways(c),
    ...habits(c, past),
  ];
  return all.sort((a, b) => ORDER.indexOf(a.weight) - ORDER.indexOf(b.weight));
}

function underLoad(c: Case): Finding[] {
  const n = numbers(c);
  const found: Finding[] = [];
  if (n.bloat !== null && n.idle !== null) {
    const worse = (n.loadedUp ?? 0) > (n.loadedDown ?? 0) ? "an upload" : "a download";
    const loaded = n.idle + n.bloat;
    const because = [`Delay at rest: ${r(n.idle)} ms.`, `Delay during ${worse}: ${r(loaded)} ms.`];
    if (n.bloat >= 60) {
      const cap = (v: number | null) => (v === null ? null : speed(v * 0.85));
      found.push({
        id: "bloat",
        weight: n.bloat >= 200 ? "bad" : "warn",
        confidence: "certain",
        title: `The line chokes during ${worse}`,
        detail: `Delay goes from ${r(n.idle)} to ${r(loaded)} ms when the line is full. One big transfer at home is enough to make calls stutter and games lag, however fast the line is. This is called bufferbloat.`,
        because,
        fix: `In your router, turn on smart queue management (SQM) or QoS and cap it a little under your speed: ${[cap(n.down) && `${cap(n.down)} down`, cap(n.up) && `${cap(n.up)} up`].filter(Boolean).join(", ")}.`,
      });
    } else if (n.bloat < 30)
      found.push({
        id: "calm",
        weight: "good",
        confidence: "certain",
        title: "Stays calm when busy",
        detail: `A full line adds only ${r(n.bloat)} ms of delay, so a download won't ruin a call.`,
        because,
      });
  }
  if (n.jitter !== null && n.jitter >= 20)
    found.push({
      id: "jitter",
      weight: n.jitter >= 50 ? "bad" : "warn",
      confidence: "certain",
      title: "The delay keeps changing",
      detail: `From one answer to the next it moves by ${r(n.jitter)} ms on average, with nothing else running. Voices break up when packets arrive this unevenly.`,
      because: [`Jitter at rest: ${r(n.jitter)} ms over ${c.speed!.idle.length} answers.`],
      fix: "Test again beside the router, or on a cable. If the jitter goes, the wifi signal is the cause.",
    });
  if (n.down !== null && n.up !== null && n.up < 3 && n.up < n.down / 10)
    found.push({
      id: "narrow-up",
      weight: "warn",
      confidence: "certain",
      title: "The way up is very narrow",
      detail: `You send at ${speed(n.up)} and receive at ${speed(n.down)}. One photo backup can fill the way up, and then everything waits.`,
      because: [`Upload is ${r(n.down / Math.max(0.1, n.up))} times slower than download.`],
      fix: "Pause cloud backups during calls, or let them run at night.",
    });
  return found;
}

function losses(c: Case): Finding[] {
  const found: Finding[] = [];
  const missing = c.steady?.missing ?? null;
  if (missing !== null && missing >= 0.01)
    found.push({
      id: "missing",
      weight: missing >= 0.05 ? "bad" : "warn",
      confidence: "certain",
      title: "Packets are getting lost",
      detail: `${pct(missing)} of the packets sent never came back. Games and calls don't send them again, so you feel each one.`,
      because: ["Counted on a channel that never resends, bounced off a relay."],
      fix: "Test beside the router. If the loss stops, it is the wifi; if not, tell your provider the number.",
    });
  const freezes = c.steady?.freezes ?? [];
  if (freezes.length)
    found.push({
      id: "freezes",
      weight: "bad",
      confidence: "certain",
      title: freezes.length === 1 ? "The line froze during the test" : `The line froze ${freezes.length} times`,
      detail: `Nothing got through for ${(Math.max(...freezes) / 1000).toFixed(1)} seconds at the longest. A speed test averages this away; a call doesn't.`,
      because: ["A small request left four times a second, and none was answered in those stretches."],
      fix: "Leave this page open for an hour. The watch writes down each freeze with its time.",
    });
  return found;
}

function reach(c: Case): Finding[] {
  const found: Finding[] = [];
  if (c.udp && !c.udp.open && c.who)
    found.push({
      id: "udp",
      weight: "warn",
      confidence: "likely",
      title: "This network blocks UDP",
      detail:
        "Calls and games prefer UDP because it doesn't wait for lost packets. Here they fall back to something slower, or don't connect.",
      because: ["Two address servers were asked over UDP and neither answered, while the web works."],
      fix: "On office or school wifi this is usually on purpose. At home, look at the router's or the computer's firewall.",
    });
  if (c.udp?.nat === "strict")
    found.push({
      id: "nat",
      weight: "warn",
      confidence: "likely",
      title: "Your router is strict about who may reach you",
      detail:
        "It opens a different door for each place you talk to, so other players can't connect to you directly. Consoles call this strict or type 3 NAT.",
      because: ["Two servers asked from the same port each saw a different one."],
      fix: "Turn on UPnP in the router. If nothing changes, your provider shares one address between customers: ask for your own.",
    });
  found.push(...silences(c));
  const mine = c.who && c.official?.Cloudflare?.parts.find((p) => coloOf(p) === c.who!.colo);
  if (mine && mine.health !== "ok") {
    const what = mine.health === "maintenance" ? "in repair" : "in trouble";
    found.push({
      id: "colo",
      weight: "note",
      confidence: "likely",
      title: `The data centre nearest to you is ${what}`,
      detail: `Cloudflare carries a fifth of the web, and you reach it in ${mine.name.replace(/ - .*/, "")}. While that lasts, many sites may answer more slowly, and so may this test.`,
      because: [`Cloudflare's status page lists ${c.who!.colo} as ${what}.`],
    });
  }
  const veiled = !!c.who && !c.who.warp && isExit(c.who.ip) && isApple(c.device?.os ?? "");
  if (veiled)
    found.push({
      id: "relay-on",
      weight: "note",
      confidence: "likely",
      title: "You are behind Apple's Private Relay",
      detail:
        "Sites see an address of Apple's relay instead of yours, so the provider and the city shown here are the relay's. The test measured the way through it as well.",
      because: [
        `${c.who!.ip} lies in the blocks that Apple publishes for its relay.`,
        `The device runs ${c.device!.os}.`,
      ],
      fix: "To test the bare line, turn it off for this network: Settings, Wi-Fi, the i beside the name, Limit IP Address Tracking.",
    });
  else if (c.apple && !c.apple.allowed)
    found.push({
      id: "relay-refused",
      weight: isApple(c.device?.os ?? "") ? "warn" : "note",
      confidence: "likely",
      title: "This network refuses Apple's Private Relay",
      detail:
        "iPhones and Macs with iCloud+ hide their address from sites and from the provider. Here they can't: whoever runs this network can see which sites they visit.",
      because: ["The names Apple's relay lives at don't exist on this network, which is how a network turns it away."],
      fix: "If the network is yours, look for a filter or parental control in the router or the DNS service. If it isn't, use mobile data for what is private.",
    });
  // on a dead line nobody answers, over the old protocol or the new
  if (c.who && c.scene?.v6 && !c.scene.v6.ok && c.scene.byNumber.some((a) => a.ok))
    found.push({
      id: "v6",
      weight: "note",
      confidence: "certain",
      title: "No IPv6 here",
      detail: "Your line only speaks the older internet protocol. Everything works, through more shared addresses.",
      because: ["A server that only has an IPv6 address didn't answer."],
      fix: "Look for an IPv6 switch in the router, or ask your provider if they offer it.",
    });
  return found;
}

const list = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Services that don't answer from here: theirs to repair if they say so themselves, and otherwise something nearer. */
function silences(c: Case): Finding[] {
  const all = c.services ?? [];
  const blocked = all.filter((s) => s.blocked).map((s) => s.name);
  const services = all.filter((s) => !s.blocked);
  const found: Finding[] = [];
  if (blocked.length)
    found.push({
      id: "blocked",
      weight: "note",
      confidence: "likely",
      title: `${blocked.length === 1 ? "A service is" : `${blocked.length} services are`} blocked on your side`,
      detail: `${list(blocked)}: the question failed on the spot, before it could have reached anyone. So nothing is known about ${blocked.length === 1 ? "it" : "them"}, good or bad.`,
      because: [`${services.filter((s) => s.ok).length} others answered. These failed within a few milliseconds.`],
      fix: "If you want them checked, let this page past your ad blocker, tracking protection or name filter.",
    });
  const silent = services.filter((s) => !s.ok).map((s) => s.name);
  if (!silent.length || silent.length >= services.length / 2) return found;
  const official = (name: string) => c.official?.[boardOf(name)];
  const admits = (name: string) => ["trouble", "outage"].includes(official(name)?.health ?? "");
  const fine = (name: string) => official(name)?.health === "ok";
  const theirs = silent.filter(admits);
  const ours = silent.filter((name) => !admits(name));
  if (theirs.length)
    found.push({
      id: "theirs",
      weight: "warn",
      confidence: "likely",
      title: `${list(theirs)} ${theirs.length === 1 ? "is" : "are"} down, and it isn't you`,
      detail: `${theirs.length === 1 ? "It doesn't" : "They don't"} answer from here, and the official status page reports trouble. Nothing on your side needs repair.`,
      because: theirs.map((name) => `${boardOf(name)} says: ${official(name)!.says}.`),
      fix: "Wait for them. The link beside the service leads to its status page.",
    });
  if (ours.length) {
    const well = ours.filter(fine);
    found.push({
      id: "services",
      weight: "warn",
      confidence: well.length ? "likely" : "hunch",
      title: `${list(ours)} ${ours.length === 1 ? "doesn't" : "don't"} answer`,
      detail: `${services.length - silent.length} other services do, so the line isn't at fault. ${
        well.length
          ? `${list(well)} ${well.length === 1 ? "says it is" : "say they are"} fine, so something between you and them is in the way: this network, your country or a browser extension.`
          : "The service may be down, or blocked by this network, your country or a browser extension."
      }`,
      because: [
        `Asked ${services.length} services, ${silent.length} gave no answer.`,
        ...(well.length ? [`Official status of ${list(well)}: operational.`] : []),
      ],
      fix: "Try once from mobile data, or with extensions off.",
    });
  }
  return found;
}

function identity(c: Case): Finding[] {
  const found: Finding[] = [];
  const { who, udp, device } = c;
  if (!who) return found;
  if (who.warp || who.gateway)
    found.push({
      id: "vpn",
      weight: "note",
      confidence: "certain",
      title: "You are behind Cloudflare's own VPN",
      detail: "These results describe the VPN's way to the internet, not only your line.",
      because: [`Cloudflare reports ${who.warp ? "WARP" : "Gateway"} on this connection.`],
      fix: "Turn it off and test again to compare.",
    });
  else if (isV4(who.ip) && isV4(udp?.ip) && who.ip !== udp.ip)
    found.push({
      id: "two-exits",
      weight: "note",
      confidence: "likely",
      title: "Your traffic leaves by two doors",
      detail:
        "Websites and calls see different addresses for you. A VPN or proxy that only covers the browser does this, and it means calls still show your other address.",
      because: [`The web sees ${who.ip}, UDP sees ${udp.ip}.`],
    });
  const zone = device && places.zone(device.zone);
  if (zone && who.country && zone.country !== who.country && !who.warp)
    found.push({
      id: "elsewhere",
      weight: "note",
      confidence: "hunch",
      title: "Your clock and your address disagree",
      detail: `This device is set to ${device.zone}, and its address belongs to ${country(who.country)}. You are travelling, roaming, or on a VPN.`,
      because: [`Clock: ${country(zone.country)}. Address: ${country(who.country)}.`],
    });
  if (who.kex?.includes("MLKEM"))
    found.push({
      id: "quantum",
      weight: "good",
      confidence: "certain",
      title: "Your keys would survive a quantum computer",
      detail: "The browser and the server agreed on a key with a method built to resist one.",
      because: [`Key exchange: ${who.kex}, over ${who.tls}.`],
    });
  return found;
}

/** Whether the line believes whoever says "this way". */
function trust(c: Case): Finding[] {
  const { routes, lookups, who } = c;
  const found: Finding[] = [];
  if (routes?.refuses === false)
    found.push({
      id: "fooled",
      weight: "warn",
      confidence: "certain",
      title: "Your provider follows hijacked routes",
      detail:
        "Networks tell each other where addresses live, and some of them lie. Yours takes a route even when its signature is false, so whoever announces your bank's address can have your traffic come to them. Encryption still protects what is in it.",
      because: ["Cloudflare announces one address under a false signature, for tests like this. It answered you."],
      fix: "Only the provider can change this. Ask them when they will drop RPKI-invalid routes: that is the word for it.",
    });
  if (routes?.refuses)
    found.push({
      id: "careful",
      weight: "good",
      confidence: "likely",
      title: "Hijacked routes are refused",
      detail:
        "Somewhere between you and the internet, your provider or whoever carries it checks who may speak for an address.",
      because: ["Of two test addresses, the one signed properly answered, and the one with a false signature didn't."],
    });
  if (routes?.signed === "wrong")
    found.push({
      id: "signed-wrong",
      weight: "warn",
      confidence: "likely",
      title: "Your provider's addresses are signed for somebody else",
      detail:
        "Networks that check signatures may drop everything from your address, so some sites could stay out of reach.",
      because: [`RIPE's record calls ${who?.prefix ?? "your block"}, announced by AS${who?.asn}, invalid.`],
      fix: "Tell your provider: “your ROA doesn't match your announcement”. They'll know what it means, or should.",
    });
  if (lookups?.checks === false)
    found.push({
      id: "forged-names",
      weight: "note",
      confidence: "certain",
      title: "Your name server believes forged answers",
      detail:
        "Names can be signed, so that nobody can send you to the wrong address. Yours doesn't look at the signature.",
      because: ["A name whose signature is wrong on purpose was found all the same."],
      fix: "Set the DNS server to 1.1.1.1, 8.8.8.8 or 9.9.9.9, in the router or on this device. All three check.",
    });
  return found;
}

/** Nearer than this, the time the servers take themselves outweighs the way. */
const FAR_MS = 40;

function ways(c: Case): Finding[] {
  const here = c.device && places.zone(c.device.zone);
  // with a VPN the clock's city isn't where the traffic starts
  if (!here || !c.world || !c.who || c.who.country !== here.country) return [];
  const all = c.world.flatMap(({ id, ms }) => {
    const there = places.region(id);
    if (ms === null || !there) return [];
    const least = fibreMs(places.km(here, there));
    return least < FAR_MS ? [] : [{ city: there.city, ms, least, times: ms / least }];
  });
  if (all.length < 4) return [];
  const worst = all.reduce((a, b) => (b.times > a.times ? b : a));
  if (worst.times < 3) return [];
  return [
    {
      id: "detour",
      weight: "note",
      confidence: "likely",
      title: `Traffic to ${worst.city} takes the long way round`,
      detail: `It needs ${r(worst.ms)} ms there and back. A straight fibre would need ${r(worst.least)} ms. Your provider reaches it through somewhere else.`,
      because: [`${worst.times.toFixed(1)} times the shortest possible, the worst of ${all.length} cities tried.`],
    },
  ];
}

function habits(c: Case, past: Past[]): Finding[] {
  const downs = past.flatMap((p) => (p.down === null ? [] : [p.down])).sort((a, b) => a - b);
  const down = c.speed?.down?.mbps;
  if (down === undefined || downs.length < 3) return [];
  const usual = downs[Math.floor(downs.length / 2)];
  if (down > usual * 0.6) return [];
  return [
    {
      id: "slower",
      weight: "warn",
      confidence: "certain",
      title: "Slower than your usual",
      detail: `${speed(down)} now, against ${speed(usual)} on an ordinary run here.`,
      because: [`The middle of your last ${downs.length} runs in this browser.`],
      fix: "See if something at home is downloading. If it happens at the same hour each day, your provider is crowded then.",
    },
  ];
}

export function country(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code; // T1 and XX: Tor, and nobody knows
  }
}
