import { describe, expect, it } from "vitest";
import { readAttacks } from "./attacks";
import { behind, cpeOf } from "./browser";
import { readHoles } from "./nvd";
import { readOutside } from "./outside";

/* Each shape is cut from what the real database sent on 2026-12-28. */

describe("the database of holes", () => {
  const cve = (id: string, o = {}) => ({
    cve: {
      id,
      published: "2026-02-03T00:15:00.000",
      descriptions: [{ lang: "en", value: "A buffer overflow" }],
      metrics: { cvssMetricV31: [{ type: "Primary", cvssData: { baseScore: 5.3, baseSeverity: "MEDIUM" } }] },
      ...o,
    },
  });
  const read = (...vulnerabilities: object[]) => readHoles({ totalResults: 9, vulnerabilities }).holes;
  it("what is used in attacks comes first, then the heaviest", () => {
    const high = { cvssMetricV40: [{ type: "Secondary", cvssData: { baseScore: 8.6, baseSeverity: "HIGH" } }] };
    const all = read(cve("medium"), cve("high", { metrics: high }), cve("used", { cisaExploitAdd: "2026-03-01" }));
    expect(all.map((h) => h.id)).toEqual(["used", "high", "medium"]);
    expect(all.map((h) => h.level)).toEqual(["warning", "alert", "warning"]);
    expect(all[1].score).toBe(8.6);
  });
  it("the old scale keeps its word elsewhere, and what isn't rated isn't harmless", () => {
    expect(read(cve("old", { metrics: { cvssMetricV2: [{ baseSeverity: "LOW", cvssData: {} }] } }))[0].level).toBe(
      "info",
    );
    expect(read(cve("new", { metrics: {} }))[0]).toMatchObject({ level: "warning", score: null });
  });
  it("leaves out what was taken back, and doesn't take an error for an empty list", () => {
    expect(read(cve("x", { vulnStatus: "Rejected" }))).toEqual([]);
    expect(() => readHoles({})).toThrow();
  });
});

it("asks about a browser by the name the database knows", () => {
  expect(cpeOf("Chrome", "150.0.7871.46")).toBe("cpe:2.3:a:google:chrome:150.0.7871.46:*:*:*:*:*:*:*");
  expect(cpeOf("Edge", "150.0.7871.46")).toContain("google:chrome");
  expect(cpeOf("Lynx", "2")).toBeNull();
  expect([behind("150.0.1.2", "159.0.3.4"), behind("161.0", "159.0")]).toEqual([9, 0]);
});

it("the newest attacks first, ransomware the loudest", () => {
  const entry = (cveID: string, dateAdded: string, use: string) => ({
    cveID,
    dateAdded,
    vulnerabilityName: "Apple iOS SQL Injection Vulnerability",
    knownRansomwareCampaignUse: use,
  });
  const read = readAttacks({
    vulnerabilities: [entry("a", "2026-12-01", "Known"), entry("b", "2026-12-23", "Unknown")],
  });
  expect(read).toMatchObject({
    total: 2,
    latest: [
      { id: "b", level: "alert", title: "Apple iOS SQL Injection" },
      { id: "a", level: "critical", ransom: true },
    ],
  });
  expect(() => readAttacks({})).toThrow();
});

it("open doors, the worst first", () => {
  const told = readOutside({ ports: [443, 60001, 23, 7547], vulns: ["CVE-2023-1389"], hostnames: [] });
  expect(told.doors.map((d) => [d.port, d.level])).toEqual([
    [23, "critical"],
    [7547, "alert"],
    [443, "warning"],
    [60001, "info"],
  ]);
  expect(() => readOutside({ detail: "error" })).toThrow();
});
