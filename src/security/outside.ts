import { LEVELS, type Level } from "../status/read";

/*
 * What strangers see at the visitor's own address. Shodan knocks on every door of the internet about once a week and
 * lets anyone read what it found (internetdb.shodan.io). It is only asked when the visitor says so.
 */

export type Door = { port: number; level: Level; what: string };
export type Outside = { doors: Door[]; holes: string[]; names: string[] };

const DOORS: Record<number, [Level, string]> = {
  21: ["alert", "File transfer (FTP), in plain text"],
  22: ["warning", "Remote login (SSH)"],
  23: ["critical", "Remote login in plain text (Telnet), what botnets look for first"],
  25: ["warning", "Mail server"],
  53: ["alert", "Name server, open to strangers"],
  80: ["warning", "A web page, often the router's own"],
  139: ["critical", "Windows file sharing"],
  443: ["warning", "A web page, often the router's own"],
  445: ["critical", "Windows file sharing"],
  554: ["alert", "Video stream, usually a camera"],
  1900: ["alert", "Device discovery (UPnP), never meant for the outside"],
  2323: ["critical", "Remote login in plain text (Telnet)"],
  3306: ["critical", "Database"],
  3389: ["critical", "Windows remote desktop"],
  5000: ["warning", "A home server or a router's page"],
  5432: ["critical", "Database"],
  5555: ["critical", "Android debugging: anyone can take the device over"],
  5900: ["critical", "Remote desktop (VNC)"],
  6379: ["critical", "Database"],
  7547: ["alert", "The provider's way into the router (TR-069)"],
  8080: ["warning", "A web page, often the router's own"],
  8291: ["alert", "MikroTik router administration"],
  9100: ["alert", "Printer"],
  27017: ["critical", "Database"],
};

export function readOutside(told: unknown): Outside {
  const { ports, vulns, hostnames } = told as { ports?: number[]; vulns?: string[]; hostnames?: string[] };
  if (!Array.isArray(ports)) throw new Error("not a record of an address");
  const doors = ports.map((port): Door => {
    const [level, what] = DOORS[port] ?? ["info", "Something that answers"];
    return { port, level, what };
  });
  doors.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || a.port - b.port);
  return { doors, holes: vulns ?? [], names: hostnames ?? [] };
}

/** An address that isn't on record has shown nobody an open door. */
export async function askOutside(ip: string): Promise<Outside> {
  const res = await fetch(`https://internetdb.shodan.io/${ip}`, {
    signal: AbortSignal.timeout(10_000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (res.status === 404) return { doors: [], holes: [], names: [] };
  if (!res.ok) throw new Error(`Shodan answered ${res.status}.`);
  return readOutside(await res.json());
}
