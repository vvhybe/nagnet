import { expect, it } from "vitest";
import { beatFor } from "./beats";

it("a page served by this very machine watches the internet, not itself", () => {
  for (const here of ["localhost", "127.0.0.1", "[::1]", "192.168.1.20", "box.local"])
    expect(beatFor(here)).toMatch(/^https:/);
  for (const out of ["speed.example", "127.0.0.1.example"]) expect(beatFor(out)).toBe("/beat.txt");
});
