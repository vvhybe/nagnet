import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { atFirst, current, subscribe } from "../session";

export const useSession = () => useSyncExternalStore(subscribe, current, atFirst);

/** The width of an element, kept up to date. Zero until it is on the page. */
export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const seen = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, [ref]);
  return width;
}
