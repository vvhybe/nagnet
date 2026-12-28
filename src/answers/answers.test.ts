import { describe, expect, it } from "vitest";
import { SITE } from "../site";
import { ANSWERS, FRONT } from "./answers";

const words = (a: (typeof ANSWERS)[number]) =>
  [a.short, ...a.sections.flatMap((s) => [s.title, s.text ?? "", ...(s.list ?? []), ...(s.steps ?? [])])]
    .join(" ")
    .split(/\s+/).length;

describe.each(ANSWERS)("$slug", (a) => {
  it("fits in a search engine's list", () => {
    expect(a.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(a.title.length).toBeLessThanOrEqual(50);
    expect(a.description.length).toBeGreaterThan(110);
    expect(a.description.length).toBeLessThanOrEqual(185);
  });
  it("is an answer, not a signpost", () => expect(words(a)).toBeGreaterThan(200));
});

it("no two pages say the same", () => {
  for (const of of [(a) => a.slug, (a) => a.title, (a) => a.description, (a) => a.short] as ((
    a: (typeof ANSWERS)[number],
  ) => string)[])
    expect(new Set(ANSWERS.map(of)).size).toBe(ANSWERS.length);
  const said = [FRONT, ...ANSWERS].flatMap((a) =>
    a.sections.flatMap((s) => [s.text ?? [], s.list ?? [], s.steps ?? []].flat()),
  );
  expect(new Set(said).size).toBe(said.length);
});

// Google shows about 60 letters of a title
it.each([FRONT.ask, ...ANSWERS.map((a) => a.title)])("%s: shown whole", (title) =>
  expect(`${title} | ${SITE.by}`.length).toBeLessThanOrEqual(60),
);
