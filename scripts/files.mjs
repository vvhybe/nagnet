// Answers requests with the files of a folder, the way the host does.
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

export function filesOf(folder) {
  const root = resolve(folder);
  return (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://here").pathname));
    const asked = join(root, path.endsWith("/") ? `${path}index.html` : path);
    // /some-page is some-page.html; a folder of that name holds what Next loads when a link is followed
    const file = extname(asked) ? asked : `${asked}.html`;
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { "content-type": TYPES[".html"] });
      return void createReadStream(join(root, "404.html")).pipe(res);
    }
    const cache = path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-store";
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": cache });
    createReadStream(file).pipe(res);
  };
}
