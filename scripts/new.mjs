// Makes a fresh copy of the template into an app: pnpm new <subdomain> "<name>"
// pnpm new qr "qr code"   ->   "qr code" at https://qr.vvhybe.app
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const [where, name] = process.argv.slice(2);
if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(where ?? "") || !name?.trim()) {
  console.error('Say where it lives and what it is called: pnpm new qr "qr code"');
  process.exit(1);
}
let repo = where;
try {
  const origin = execFileSync("git", ["remote", "get-url", "origin"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  repo = /([^/:]+?)(\.git)?\s*$/.exec(origin)[1];
} catch {
  // not on GitHub yet: it will be called like its address
}
if (repo === "app-template") {
  console.error("This is the template itself. Make a repository from it first (README.md), and run this there.");
  process.exit(1);
}

const now = new Date();
const built = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
/** Puts a value in place of the one a line has now. */
const fill = (text, key, value) => {
  const line = new RegExp(`^(\\s*"?${key}"?: )"[^"]*"`, "m");
  if (!line.test(text)) throw new Error(`No ${key} to fill in: has this app been set up already?`);
  return text.replace(line, (_, start) => start + JSON.stringify(value));
};
let app = readFileSync("src/app.ts", "utf8");
const facts = {
  name: name.trim(),
  built,
  repo: `https://github.com/vvhybe/${repo}`,
  url: `https://${where}.vvhybe.app`,
};
for (const [key, value] of Object.entries(facts)) app = fill(app, key, value);
writeFileSync("src/app.ts", app);
writeFileSync("package.json", fill(readFileSync("package.json", "utf8"), "name", repo));
writeFileSync(
  "README.md",
  `# ${name.trim()}\n\nhttps://${where}.vvhybe.app\n\nWhat it does, in a sentence or two.\n
## Run it\n\n\`\`\`sh\npnpm install\npnpm dev        # while working on it\npnpm build      # a static site in dist/
pnpm check      # lint, types, format\npnpm test       # in a browser, against dist/\n\`\`\`\n
## Licence\n\n[AGPL-3.0](LICENSE) for the code. The name, the icon and the vvhybe mark are not part of that: see [NOTICE](NOTICE).\n`,
);
writeFileSync(
  "NOTICE",
  readFileSync("NOTICE", "utf8")
    .replace(/^.*\n/, `vvhybe ${name.trim()}\n`)
    .replace(/\(c\) \d{4}/, `(c) ${now.getFullYear()}`),
);

console.log(`"${name.trim()}" at https://${where}.vvhybe.app. Left for you:
  src/app.ts        what it does, what people search for, and whether the privacy line is true
  public/icon.svg   its icon, then: pnpm pictures
  README.md         what it does`);
