import type { Level } from "../status/read";

/** What attackers are using now: the list CISA keeps for the American government, and gives to everyone. */
export type Attack = {
  id: string;
  title: string;
  added: string;
  /** Ransomware gangs use it: critical. The others are in use too, so never less than an alert. */
  level: Level;
  ransom: boolean;
};

type Entry = {
  cveID: string;
  vulnerabilityName: string;
  dateAdded: string;
  knownRansomwareCampaignUse?: string;
};
export function readAttacks(told: unknown, most = 8): { total: number; latest: Attack[] } {
  const { vulnerabilities } = told as { vulnerabilities?: Entry[] };
  if (!vulnerabilities?.length) throw new Error("not the list of attacks");
  const latest = [...vulnerabilities]
    .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
    .slice(0, most)
    .map((v): Attack => {
      const ransom = v.knownRansomwareCampaignUse === "Known";
      const title = v.vulnerabilityName.replace(/ Vulnerability$/, "");
      return { id: v.cveID, title, added: v.dateAdded, ransom, level: ransom ? "critical" : "alert" };
    });
  return { total: vulnerabilities.length, latest };
}

/** From CISA's own copy on GitHub: its site doesn't let pages read. */
export async function askAttacks() {
  const res = await fetch(
    "https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json",
    { signal: AbortSignal.timeout(20_000), credentials: "omit", referrerPolicy: "no-referrer" },
  );
  if (!res.ok) throw new Error(`The list of attacks answered ${res.status}.`);
  return readAttacks(await res.json());
}
