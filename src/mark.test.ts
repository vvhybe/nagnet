import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { OUT_ICON, tile } from "./mark";

it("the icon is drawn from the mark: pnpm card", () => {
  expect(readFileSync("public/icon.svg", "utf8").trim()).toBe(tile());
});
it("the icon of a dead line needs no line", () => {
  expect(OUT_ICON).toMatch(/^data:image\/svg/);
  expect(decodeURIComponent(OUT_ICON)).toContain("#ff4b3e");
});
