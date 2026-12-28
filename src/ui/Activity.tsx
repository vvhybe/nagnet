import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Line } from "../session";
import { COMMANDS, order } from "../terminal/commands";
import { clock, cx, PANEL } from "./bits";

const INKS: Record<Line["tone"], string> = {
  plain: "text-fg/80",
  good: "text-fg/80",
  warn: "text-fg",
  bad: "text-alarm",
  input: "font-semibold text-signal",
};
/** In front of each line, what kind of line it is. */
const MARKS: Record<Line["tone"], [string, string]> = {
  plain: ["·", "text-dim"],
  good: ["+", "text-signal"],
  warn: ["!", "text-fg"],
  bad: ["×", "text-alarm"],
  input: ["›", "text-signal"],
};

/** What the detective does, as it does it, and a place to give it orders. */
export function Activity({ lines, show }: { lines: Line[]; show: (text: string) => string }) {
  const [text, setText] = useState("");
  const [past, setPast] = useState<string[]>([]);
  const [back, setBack] = useState(0);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = screen.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (!text.trim()) return;
      void order(text);
      setPast([...past, text]);
      setBack(0);
      setText("");
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const to = Math.max(0, Math.min(past.length, back + (e.key === "ArrowUp" ? 1 : -1)));
      setBack(to);
      setText(to ? past[past.length - to] : "");
    } else if (e.key === "Tab" && text && !text.includes(" ")) {
      const fits = Object.keys(COMMANDS).filter((c) => c.startsWith(text));
      if (fits.length !== 1) return;
      e.preventDefault();
      setText(`${fits[0]} `);
    } else if (e.key === "Escape") e.currentTarget.blur();
  };

  return (
    <section className={cx(PANEL, "overflow-hidden")}>
      <h2 className="sr-only">Console</h2>
      <div
        ref={screen}
        className="h-80 overflow-y-auto px-5 py-4 readout text-xs leading-6 sm:px-7"
        role="log"
        aria-label="What the detective is doing"
        tabIndex={0}
      >
        {lines.map((l) => (
          <div key={l.id} className="flex gap-4">
            <span className="shrink-0 text-dim select-none max-sm:hidden">{clock(l.at)}</span>
            <span className={cx("shrink-0 select-none", MARKS[l.tone][1])} aria-hidden>
              {MARKS[l.tone][0]}
            </span>
            <span className={cx("min-w-0 break-words whitespace-pre-wrap", INKS[l.tone])}>{show(l.text)}</span>
          </div>
        ))}
      </div>
      <label className="flex items-center gap-3 border-t border-edge px-5 focus-within:border-signal sm:px-7">
        <span className="readout text-sm text-signal lit" aria-hidden>
          ›
        </span>
        <span className="sr-only">Give an order</span>
        <input
          id="order"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={key}
          placeholder="help, status github, dig example.com, report"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent readout text-xs caret-signal outline-none placeholder:text-dim max-md:text-[16px]"
        />
      </label>
    </section>
  );
}
