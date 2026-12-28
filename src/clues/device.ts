import type { Device, Link } from "../detective/case";

type Connection = EventTarget & Partial<Link>;
type Brand = { brand: string; version: string };
type Nav = Navigator & {
  connection?: Connection;
  deviceMemory?: number;
  userAgentData?: { brands: Brand[]; platform: string };
};

export const connection = () => (navigator as Nav).connection;

/** Newest names first: Edge and Opera also call themselves Chrome, and everyone calls themselves Safari. */
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:A|iOS)?\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+).*Safari/, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/Android/, "Android"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

export function readAgent(agent: string): { browser: string; os: string } {
  const [pattern, name] = BROWSERS.find(([p]) => p.test(agent)) ?? [];
  const version = pattern?.exec(agent)?.[1];
  return {
    browser: name ? `${name} ${version}` : "Unknown browser",
    os: SYSTEMS.find(([p]) => p.test(agent))?.[1] ?? "Unknown system",
  };
}

export function readLink(): Link | null {
  const c = connection();
  if (!c) return null;
  return {
    type: c.type ?? null,
    effectiveType: c.effectiveType ?? null,
    downlink: c.downlink ?? null,
    rtt: c.rtt ?? null,
    saveData: c.saveData ?? false,
  };
}

export function readDevice(): Device {
  const nav = navigator as Nav;
  return {
    ...readAgent(nav.userAgent),
    cores: nav.hardwareConcurrency ?? null,
    memory: nav.deviceMemory ?? null,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: nav.language,
    link: readLink(),
  };
}
