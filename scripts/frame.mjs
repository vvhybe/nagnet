// Brings src/frame/ up to date with the template's: pnpm frame. A copy of the template doesn't follow it by itself.
// It reads the template from GitHub, or from a folder on this computer: pnpm frame ../app-template
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const FRAME = "src/frame";

if (git("status", "--porcelain", "--", FRAME)) {
  console.error(`${FRAME} has changes that aren't committed. Changes to it belong in the template: nothing was done.`);
  process.exit(1);
}
const given = process.argv[2];
const fetched = given ? null : mkdtempSync(join(tmpdir(), "vvhybe-frame-"));
try {
  if (fetched) {
    // the same way in as this repository's own: SSH or HTTPS
    const ssh = git("remote", "get-url", "origin").startsWith("git@");
    git("clone", "--depth", "1", `${ssh ? "git@github.com:" : "https://github.com/"}vvhybe/app-template.git`, fetched);
  }
  const from = join(given ?? fetched, FRAME);
  if (!existsSync(join(from, "Frame.tsx"))) throw new Error(`There is no frame in ${from}.`);
  rmSync(FRAME, { recursive: true, force: true });
  cpSync(from, FRAME, { recursive: true });
} finally {
  if (fetched) rmSync(fetched, { recursive: true, force: true });
}
console.log(git("status", "--short", "--", FRAME) || "The frame is up to date.");
console.log("If the frame asks for something new, pnpm check says what src/app.ts is missing.");
