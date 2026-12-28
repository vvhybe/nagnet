import {
  Check,
  ExclamationMark,
  Info,
  Warning,
  WarningCircle,
  WarningOctagon,
  Wrench,
  X,
  type Icon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { Case, Confidence } from "../detective/case";
import type { Weight } from "../detective/deduce";
import type { Health, Level } from "../status/read";

/** Joins class names, skipping the falsy ones. */
export const cx = (...all: (string | false | null | undefined)[]) => all.filter(Boolean).join(" ");

export const ms = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${Math.round(v)}`);
export const mbps = (v: number | null | undefined) =>
  v === null || v === undefined ? "–" : v < 10 ? v.toFixed(1) : `${Math.round(v)}`;
export const clock = (at: number) => new Date(at).toTimeString().slice(0, 8);
export const day = (at: number, time = true) =>
  new Date(at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    ...(time && { hour: "2-digit", minute: "2-digit" }),
  });
/** Since when: an hour while it is fresh, a date once it isn't. */
export function ago(at: number, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - at) / 60_000));
  if (!minutes) return "just now";
  if (minutes < 60) return `for ${plural(minutes, "minute")}`;
  if (minutes < 48 * 60) return `for ${plural(Math.round(minutes / 60), "hour")}`;
  return `since ${day(at, false)}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Covers what tells where someone is, wherever it is written. */
export function cover(c: Case): (text: string) => string {
  const secrets = [c.who?.ip, c.who?.v6, c.who?.hostname, c.who?.prefix, c.udp?.ip].filter((s) => !!s) as string[];
  secrets.sort((a, b) => b.length - a.length);
  return (text) => secrets.reduce((t, s) => t.replaceAll(s, "[hidden]"), text);
}

export const SURE: Record<Confidence, string> = { certain: "certain", likely: "likely", hunch: "a hunch" };

/** Colours that mean one thing each: red is broken, yellow wants a look, blue is news, green is as it should be. */
type Mark = { Icon: Icon; ink: string; word: string };
const LIT = "bg-(--fill) text-(--on)";
export const WEIGHTS: Record<Weight, Mark> = {
  bad: { Icon: X, ink: `level-critical ${LIT}`, word: "Bad" },
  warn: { Icon: ExclamationMark, ink: `level-warning ${LIT}`, word: "Look at this" },
  note: { Icon: Info, ink: "text-info", word: "Good to know" },
  good: { Icon: Check, ink: "text-ok", word: "Good" },
};
export const HEALTHS: Record<Health, Mark> = {
  ok: { Icon: Check, ink: "text-ok", word: "Operational" },
  maintenance: { Icon: Wrench, ink: "text-info", word: "Maintenance" },
  trouble: { Icon: ExclamationMark, ink: `level-warning ${LIT}`, word: "Trouble" },
  outage: { Icon: X, ink: `level-critical ${LIT}`, word: "Outage" },
};
/** Each level has a shape as well as a colour. */
export const LEVEL: Record<Level, { Icon: Icon; word: string; many: string }> = {
  critical: { Icon: WarningOctagon, word: "Critical", many: "critical" },
  alert: { Icon: Warning, word: "Alert", many: "alerts" },
  warning: { Icon: WarningCircle, word: "Warning", many: "warnings" },
  info: { Icon: Info, word: "Info", many: "infos" },
};
/** A warning light. Green and small when there is nothing to warn of. */
export function Light({ level, size = 18, className }: { level: Level | null; size?: number; className?: string }) {
  if (!level)
    return (
      <span className={cx("grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
        <i className="size-2 rounded-full bg-ok text-ok lit" aria-hidden />
        <span className="sr-only">All well. </span>
      </span>
    );
  const { Icon, word } = LEVEL[level];
  return (
    <span className={cx(`level-${level} shrink-0 text-(--ink)`, className)}>
      <Icon size={size} weight="fill" className="lit" aria-hidden />
      <span className="sr-only">{word}. </span>
    </span>
  );
}
/** An icon with its meaning said aloud. */
export function Sign({ mark: { Icon, ink, word }, size = 22 }: { mark: Mark; size?: number }) {
  return (
    <span
      className={cx("inline-grid shrink-0 place-items-center rounded-full", ink)}
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.64)} weight="bold" aria-hidden />
      <span className="sr-only">{word}. </span>
    </span>
  );
}

export const PANEL = "rounded-2xl border border-edge bg-panel";

export function Panel({
  title,
  about,
  aside,
  children,
  className,
}: {
  title: string;
  about?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx(PANEL, "min-w-0 p-5 sm:p-7", className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight font-medium tracking-[-0.015em]">{title}</h2>
          {about && <p className="mt-1.5 max-w-[80ch] text-dim">{about}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="max-w-[56ch] text-dim">{children}</p>;

export function Out({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cx(
        "underline decoration-fg/25 underline-offset-4 transition-colors hover:decoration-signal",
        className,
      )}
    >
      {children}
    </a>
  );
}
