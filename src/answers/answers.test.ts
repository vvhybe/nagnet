import { describe, expect, it } from "vitest";
import { SITE } from "../site";
import { ANSWERS, answerFor, FRONT, LINK } from "./answers";

const textsOf = (a: Pick<(typeof ANSWERS)[number], "sections">) =>
  a.sections.flatMap((s) => [s.text ?? [], s.list ?? [], s.steps ?? []].flat());
const linksOf = (a: Parameters<typeof textsOf>[0]) =>
  textsOf(a).flatMap((text) => [...text.matchAll(new RegExp(LINK, "g"))].map(([, , path]) => path.slice(1)));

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
  const said = [FRONT, ...ANSWERS].flatMap(textsOf);
  expect(new Set(said).size).toBe(said.length);
});

describe("links in the texts", () => {
  it("lead to a page that exists, and never to the one that is open", () => {
    for (const a of [{ ...FRONT, slug: "" }, ...ANSWERS])
      for (const to of linksOf(a)) expect(answerFor(to) && to !== a.slug, `${a.slug} -> ${to}`).toBeTruthy();
  });
  it("are all read as links", () => {
    for (const text of [FRONT, ...ANSWERS].flatMap(textsOf))
      expect(text.replace(new RegExp(LINK, "g"), "")).not.toMatch(/\]\(|\[/);
  });
});

// Google shows about 60 letters of a title
it.each([FRONT.ask, ...ANSWERS.map((a) => a.title)])("%s: shown whole", (title) =>
  expect(`${title} | ${SITE.by}`.length).toBeLessThanOrEqual(60),
);
