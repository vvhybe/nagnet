/*
 * Keeps the whole page in the browser, so it opens and investigates with no internet at all. scripts/offline.mjs fills
 * in the three lines below after each build. Everything else, the tiny file of the watch above all, goes to the network
 * untouched: an answer from a cache would be a false witness.
 */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const HOME = "__HOME__";

const KEPT = `page-${VERSION}`;
/** The address it had before. Browsers that still keep the page from there are sent home, and keep nothing there. */
const MOVED = self.location.hostname === "speed.vvhybe.app";

self.addEventListener("install", (e) => {
  // nobody is sent to an address that doesn't answer: then this fails, and the page that is kept stays
  if (MOVED) return e.waitUntil(fetch(`${HOME}/beat.txt`, { mode: "no-cors" }).then(() => self.skipWaiting()));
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
  if (MOVED) return e.waitUntil(sendHome());
  const old = (names) => names.filter((n) => n !== KEPT);
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(old(names).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function sendHome() {
  await self.clients.claim();
  await Promise.all((await caches.keys()).map((n) => caches.delete(n)));
  const pages = await self.clients.matchAll({ type: "window" });
  await self.registration.unregister();
  await Promise.allSettled(pages.map((p) => p.navigate(HOME + p.url.slice(self.location.origin.length))));
}

self.addEventListener("fetch", (e) => {
  if (MOVED) return;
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
