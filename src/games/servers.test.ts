import { expect, it } from "vitest";
import { GAMES, nearestServer, serverOf } from "./servers";

const [valve, ea, fortnite] = GAMES;
const world = [
  { id: "eu-south-2", ms: 31 }, // Zaragoza
  { id: "eu-west-3", ms: 44 },
  { id: "eu-west-1", ms: 58 },
  { id: "me-south-1", ms: null },
];

it("a city without a milestone of its own is judged by the one next to it", () => {
  expect(serverOf(valve, world)).toEqual({ city: "Madrid", ms: 31 });
  expect(serverOf(ea, world)).toEqual({ city: "Madrid", ms: 31 });
});
it("a company that names no cities gets the nearest that was measured", () => {
  expect(serverOf(fortnite, world)).toEqual({ city: "Zaragoza", ms: 31 });
  expect(nearestServer(world)).toEqual({ city: "Zaragoza", ms: 31 });
});
it("nothing answered, nothing claimed", () => {
  expect(serverOf(valve, [{ id: "eu-west-3", ms: null }])).toBeNull();
  expect(serverOf(valve, [{ id: "af-south-1", ms: 90 }])).toBeNull(); // Valve has nothing there
  expect(nearestServer(null)).toBeNull();
});
