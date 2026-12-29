// After a build: puts the notice of what others made beside the page, and lists every file the page is made of in its
// service worker, so all of them are kept for offline use.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { SITE } from "../src/site.ts";

const DIST = "dist";
/**
 * Never kept: the watch's tiny file must come from the network, and the rest isn't part of the page. The answers
 * (src/answers) aren't kept either: without internet, sw.js opens the front page in their place, which does the same.
 */
const LEFT_OUT = [
  /^(?!index\.).*\.html$/,
  /^sitemap\.xml$/,
  /^card\.png$/,
  /^beat\.txt$/,
  /^sw\.js$/,
  /^_headers$/,
  /^_not-found/,
  /\.map$/,
  /\.txt$/,
];

// minified scripts lose their comments, and with them whose they are
const notice = ["NOTICE", "src/rays/LICENSE.md"].map((f) => readFileSync(f, "utf8").trim());
writeFileSync(join(DIST, "notice.txt"), `${notice.join(`\n\n${"-".repeat(78)}\nsrc/rays/\n\n`)}\n`);

const files = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(DIST, join(f.parentPath, f.name)).split(sep).join("/"))
  .filter((f) => !LEFT_OUT.some((p) => p.test(f)))
  .sort();
if (!files.includes("index.html")) throw new Error(`${DIST}/index.html is missing: build first`);

const template = readFileSync(new URL("sw.js", import.meta.url), "utf8");
const hash = createHash("sha256").update(template);
for (const f of files) hash.update(f).update(readFileSync(join(DIST, f)));
const urls = files.map((f) => (f === "index.html" ? "/" : `/${f}`));
const version = hash.digest("hex").slice(0, 12);
writeFileSync(
  join(DIST, "sw.js"),
  template
    .replace("__VERSION__", version)
    .replace("__FILES__", JSON.stringify(urls, null, 2))
    .replace("__HOME__", SITE.url),
);
const kb = files.reduce((sum, f) => sum + readFileSync(join(DIST, f)).length, 0) / 1024;
console.log(`offline: ${files.length} files, ${Math.round(kb)} KB, version ${version}`);
