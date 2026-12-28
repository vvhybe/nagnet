import { describe, expect, it } from "vitest";
import { boardOf, BOARDS, COMPANIES, SERVICES } from "./sources";

const twice = (names: string[]) => names.filter((n, i) => names.indexOf(n) !== i);

describe("the companies", () => {
  it("nobody is listed twice", () => {
    expect(twice(COMPANIES.map((c) => c.name))).toEqual([]);
    expect(twice(SERVICES.map((s) => s.name))).toEqual([]);
    expect(twice(BOARDS.map((b) => b.name))).toEqual([]);
  });
  it("an app that several boards could speak of says which one does", () => {
    for (const { apps, boards } of COMPANIES)
      if (boards.length > 1) for (const a of apps) expect(boards.map((b) => b.name)).toContain(boardOf(a.name));
    expect(boardOf("Teams")).toBe("Microsoft 365");
    expect(boardOf("Gmail")).toBe("Google Workspace");
    expect(boardOf("TikTok")).toBe("TikTok");
  });
});
