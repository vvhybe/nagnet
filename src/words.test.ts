import { expect, it } from "vitest";
import { noteText } from "./words";

it("a line that went silent under the download has no lag to tell", () => {
  expect(noteText({ at: 35_000, kind: "panic", usual: 20, loaded: null, silent: true })).toBe("It stopped answering");
  expect(noteText({ at: 35_000, kind: "panic", usual: 20, loaded: 640, silent: false })).toBe(
    "Lag went from 20 to 640 ms",
  );
});
