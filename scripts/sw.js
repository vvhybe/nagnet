/*
 * Keeps the whole page in the browser, so it opens and investigates with no internet at all. scripts/offline.mjs fills
 * in the two lines below after each build. Everything else, the tiny file of the watch above all, goes to the network
 * untouched: an answer from a cache would be a false witness.
 */
const VERSION = "__VERSION__";
const FILES = __FILES__;

const KEPT = `page-${VERSION}`;

self.addEventListener("install", (e) => {
  // "reload" goes past the browser's own cache, so an old file never gets into a new version
  const all = FILES.map((url) => new Request(url, { cache: "reload" }));
  e.waitUntil(
    caches
      .open(KEPT)
      .then((c) => c.addAll(all))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  const old = (names) => names.filter((n) => n !== KEPT);
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(old(names).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = e.request.mode === "navigate" && url.pathname === "/" ? "/" : url.pathname;
  if (FILES.includes(path)) return e.respondWith(keptOr(path, e.request));
  // another page of ours, and no internet to fetch it with: the front page investigates just as well
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => keptOr("/", e.request)));
});

async function keptOr(path, request) {
  const kept = await (await caches.open(KEPT)).match(path);
  // A copy without an address of its own takes the one that was asked for, with what follows its #. A worker reads its
  // settings from there, and with the kept file's own address it would find none.
  return kept ? new Response(kept.body, kept) : fetch(request);
}
