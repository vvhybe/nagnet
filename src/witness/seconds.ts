/**
 * Calls `f` every second, also in a tab that nobody is looking at. Browsers slow a hidden page's own timers down to one
 * call a minute, and a watch that opens its eyes once a minute sleeps through a short outage. A worker's keep their pace.
 */
export function everySecond(f: () => void) {
  const worker = new Worker(new URL("./seconds.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", f);
}
