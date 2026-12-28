const KEY = "speed-test:seen";
const KEEP = 300;

/** Which alerts this browser's owner has already seen. */
export function readSeen(): string[] {
  try {
    const seen: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(seen) ? seen.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

export function keepSeen(all: string[]): string[] {
  const kept = [...new Set(all)].slice(-KEEP);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // full or refused: this visit still knows
  }
  return kept;
}
