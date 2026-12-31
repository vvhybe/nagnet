import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";
import { ANSWERS } from "./answers/answers";
import { TREE, type Ending, type Fork } from "./detective/tree";
import { SITE } from "./site";

/* The docs are read by people who can't know yet when they are wrong. So what can be checked about them is. */

const read = (file: string) => readFileSync(file, "utf8");
// not src/rays/: that page was written by somebody else
const PAGES = ["*.md", ".github/*.md", "docs/*.md", "desk/*.md"].flatMap((where) => globSync(where));

const prose = (text: string) => text.replace(/^```[\s\S]*?^```/gm, "");
const leadsTo = (text: string) => [
  ...[...prose(text).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]),
  ...[...prose(text).matchAll(/(?:src|srcset|href)="([^"]+)"/g)].map((m) => m[1]),
];
/** The name GitHub gives a heading, to link to. */
const anchor = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
const anchors = (file: string) => [...prose(read(file)).matchAll(/^#+ (.+)$/gm)].map((m) => anchor(m[1]));

/** What is wrong with a link, if anything is. */
function dead(link: string, from: string): string | null {
  const form = link.startsWith(SITE.repo) && new URL(link).searchParams.get("template");
  if (form) return existsSync(`.github/ISSUE_TEMPLATE/${form}`) ? null : `${link}: no such form`;
  if (link.startsWith(SITE.url)) {
    const to = new URL(link).pathname.slice(1);
    return ["", "privacy", ...ANSWERS.map((a) => a.slug)].includes(to) ? null : `${link}: no such page on the site`;
  }
  if (/^[a-z]+:/.test(link)) return null; // somebody else's page
  const [path, to] = link.split("#");
  const file = path ? normalize(join(dirname(from), path)) : from;
  if (!existsSync(file)) return `${link}: no such file`;
  return to && !anchors(file).includes(to) ? `${link}: no such heading` : null;
}

describe.each(PAGES)("%s", (page) => {
  it("only links to what is there", () => {
    expect(leadsTo(read(page)).flatMap((link) => dead(link, page) ?? [])).toEqual([]);
  });

  it("only names commands that exist", () => {
    const { scripts } = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    const own = new Set([...Object.keys(scripts), "install", "dlx"]);
    const named = [...read(page).matchAll(/\bpnpm ([a-z][a-z:]*)/g)].map((m) => m[1]);
    expect(named.filter((name) => !own.has(name))).toEqual([]);
  });
});

it("the drawing in docs/verdict.md asks every question that the tree asks", () => {
  const asks = new Set<string>();
  const walk = (at: Fork | Ending) => {
    if (typeof at === "function") return;
    asks.add(at.ask);
    Object.values(at.to).forEach(walk);
  };
  walk(TREE);
  const drawn = [...read("docs/verdict.md").matchAll(/\{"(.+?)"\}/g)].map((m) => m[1]);
  expect([...new Set(drawn)].sort()).toEqual([...asks].sort());
});
