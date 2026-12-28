import { expect, it } from "vitest";
import { beatFor } from "./beats";

it("a page served by this very machine watches the internet, not itself", () => {
  for (const here of ["localhost", "127.0.0.1", "[::1]"]) expect(beatFor(here)).toMatch(/^https:/);
  for (const out of ["sharelook.example", "127.0.0.1.example"]) expect(beatFor(out)).toBe("/beat.txt");
});
