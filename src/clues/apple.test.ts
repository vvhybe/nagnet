import { expect, it } from "vitest";
import { isExit } from "./apple";

it("knows Apple's exits, taken from its own list, and nobody else's", () => {
  expect(["172.224.226.1", "146.75.253.254", "104.28.4.1", "2A02:26F7::1"].map(isExit)).toEqual(Array(4).fill(true));
  expect(["203.0.113.7", "172.22.4.1", "2001:db8::7"].map(isExit)).toEqual(Array(3).fill(false));
});
