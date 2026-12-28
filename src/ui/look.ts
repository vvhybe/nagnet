/** Joins class names, skipping the falsy ones. */
export const cx = (...all: (string | false | null | undefined)[]) => all.filter(Boolean).join(" ");

export const PANEL = "rounded-2xl border border-edge bg-panel";
