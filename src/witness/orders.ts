/** What a worker says once it listens. */
export const READY = "ready";

/**
 * Gives a worker its orders. Some builds load a worker's code after it has started, and an order sent before that is
 * lost without a word: until the worker says it is ready, they wait here.
 */
export function ordersTo<T>(worker: Pick<Worker, "postMessage" | "addEventListener">): (order: T) => void {
  let waiting: T[] | null = [];
  worker.addEventListener("message", (e) => {
    if ((e as MessageEvent).data !== READY || !waiting) return;
    const all = waiting;
    waiting = null;
    all.forEach((order) => worker.postMessage(order));
  });
  return (order) => void (waiting ? waiting.push(order) : worker.postMessage(order));
}
