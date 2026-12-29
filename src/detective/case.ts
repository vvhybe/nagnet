/*
 * Everything the app can learn about a connection. The collectors (src/clues, src/speed) fill it in, the detective
 * (this folder) reads it. What could not be learned is null, never zero: "not measured" and "none" are different facts.
 */

import type { Nearby } from "../status/nearby";
import type { Official } from "../status/read";

/** A question put to the network. `late`: nothing came back in the time allowed; otherwise a failure came at once. */
export type Reply = { ok: boolean; ms: number; late: boolean };
export type Asked = Reply & { who: string };

export type RouterClue = {
  /**
   * answered: it spoke. silent: asked, and nothing. unasked: the browser wants the visitor's permission first.
   * denied: the visitor said no. unsupported: this browser lets no page do it.
   */
  state: "answered" | "silent" | "unasked" | "denied" | "unsupported";
  ip: string | null;
  ms: number | null;
  /**
   * Whether this address has answered before. here: since the browser joined the network it is on, so that a silence
   * means something. once: on an earlier visit, which may have been another network.
   */
  met: "here" | "once" | null;
};

/** What is needed to say where a line breaks. Cheap, and gathered again each time the line goes quiet. */
export type Scene = {
  at: number;
  /** What the browser believes. False is worth something, true very little. */
  online: boolean;
  /** On mobile data, where there is no router. Null: the browser doesn't say. */
  mobile: boolean | null;
  /** The internet has been reached since this browser joined the network it is on. */
  worked: boolean;
  /** Whether this device holds an address with a way out. Null: this browser has never shown one, so no telling. */
  address: boolean | null;
  router: RouterClue;
  /** Servers asked by number: no name lookup involved. */
  byNumber: Asked[];
  /** Servers asked by name. */
  byName: Asked[];
  /** This site's own server. Null: the page comes from this very device or home, and asking it proves nothing. */
  own: Reply | null;
  /** Names nobody has asked for before, so no memory can answer for the name server. Failed: at four companies. */
  freshName: Reply;
  v6: Reply | null;
};

export type Link = {
  type: string | null;
  effectiveType: string | null;
  downlink: number | null;
  rtt: number | null;
  saveData: boolean;
};

export type Device = {
  browser: string;
  os: string;
  cores: number | null;
  memory: number | null;
  zone: string;
  language: string;
  link: Link | null;
};

export type Identity = {
  ip: string;
  v6: string | null;
  country: string;
  /** Cloudflare's data centre that answers, as an airport code. */
  colo: string;
  http: string;
  tls: string;
  /** How the key was agreed on; names with MLKEM resist quantum computers. */
  kex: string | null;
  warp: boolean;
  gateway: boolean;
  asn: number | null;
  provider: string | null;
  prefix: string | null;
  since: string | null;
  hostname: string | null;
};

/** What calls and games need: packets without a connection (UDP). */
export type Udp = {
  open: boolean;
  /** The public address seen over UDP. */
  ip: string | null;
  /** easy: one outside port for everyone, so others can reach in. strict: a new one for each. */
  nat: "easy" | "strict" | null;
};

/** Whether this network lets Apple's Private Relay through. */
export type PrivateRelay = { allowed: boolean };

/** Whether the way through the provider can be trusted. Null: it couldn't be told. */
export type Routes = {
  /** A route announced by somebody with no right to it was refused, by the provider or by whoever carries it. */
  refuses: boolean | null;
  /** The provider's own addresses. wrong: they are signed, but not for the network that announces them. */
  signed: "yes" | "no" | "wrong" | null;
  /** Where a site offers to hide its name on the way, this browser takes the offer. */
  hidden: boolean | null;
};

/** Who looks up names for this visitor, as seen from the far end. */
export type Lookups = {
  /** Names with a forged signature are refused. */
  checks: boolean | null;
  by: { asn: number; name: string }[];
};

export type Handshake = { dns: number | null; tcp: number; tls: number; first: number };

export type Point = { t: number; mbps: number };
export type Side = {
  mbps: number;
  series: Point[];
  bytes: number;
  ms: number;
  /** Delay while the line was full, in ms. An answer that never came counts as the time waited for it. */
  delays: number[];
  /** The test ran out of its ration before the line had shown its best. */
  atLeast?: boolean;
};
export type Speed = {
  idle: number[];
  down: Side | null;
  up: Side | null;
  /** Share of packets the server had to send again, as its own kernel counted them. */
  resent: number | null;
};

/** How steady the line was during the test. */
export type Steady = {
  /** Share of packets that never came back. Null: no relay to count them with. */
  missing: number | null;
  /** Silences of a second or more, in ms. */
  freezes: number[];
};

export type Service = {
  name: string;
  ok: boolean;
  ms: number;
  /** The question never left: something on this side said no. That tells nothing about the service. */
  blocked?: true;
};
export type Region = { id: string; ms: number | null };

export type Case = {
  at: number;
  device: Device | null;
  scene: Scene | null;
  who: Identity | null;
  udp: Udp | null;
  apple: PrivateRelay | null;
  routes: Routes | null;
  lookups: Lookups | null;
  handshake: Handshake | null;
  speed: Speed | null;
  steady: Steady | null;
  services: Service[] | null;
  /** How much of the visitor's provider and country can be reached from outside. */
  nearby: Nearby | null;
  /** What companies say of themselves, by the name of the board. Missing: nothing. Null: it couldn't be read. */
  official: Record<string, Official | null> | null;
  world: Region[] | null;
};

export const EMPTY: Case = {
  at: 0,
  device: null,
  scene: null,
  who: null,
  udp: null,
  apple: null,
  routes: null,
  lookups: null,
  handshake: null,
  speed: null,
  steady: null,
  services: null,
  nearby: null,
  official: null,
  world: null,
};

/** certain: nothing else fits. likely: the best of several. hunch: worth checking first. */
export type Confidence = "certain" | "likely" | "hunch";
