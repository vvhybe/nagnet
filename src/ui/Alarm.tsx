import { CaretDown } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { APP } from "../app";
import { OUT_ICON } from "../mark";
import { acknowledge, alerts, type Session } from "../session";
import { countOf, type Alert } from "../status/alerts";
import type { Level } from "../status/read";
import { BASE, COMPANIES, heard } from "../status/sources";
import { ago, cx, LEVEL, Light, Out, plural } from "./bits";
import { Num } from "./Num";
import { Brand } from "./brands";

const BACKBONE = COMPANIES.filter((c) => BASE.includes(c.group)).length;

/**
 * What is wrong right now, above everything else. It takes the colour of the worst and its light flashes until someone
 * has seen it; then it steps back, and shouts again when something new comes.
 */
export function Alarm({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", away);
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", away);
      document.removeEventListener("pointerdown", away);
    };
  }, [open]);

  const all = alerts(s);
  const news = all.filter((a) => !s.seen.includes(a.id));
  const first = news.at(0);
  const loud = first && (first.level === "critical" || first.level === "alert");
  const out = !!s.outage && first?.who === "Your line";
  const title = first && (out && !s.kind ? "Nag, nag. Your line broke" : `${LEVEL[first.level].word}: ${first.who}`);
  useEffect(() => {
    if (!loud || !title) return;
    // Only while the tab is out of sight. In sight the bar says it, and a search engine, which looks at the page as a
    // visitor does, would take the alarm for the page's name.
    let own = document.title;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const tell = () => {
      if (icon) icon.href = out && document.hidden ? OUT_ICON : APP.icon;
      if (document.title !== title) own = document.title; // Next writes it late, and again on another page
      const now = document.hidden ? title : own;
      if (document.title !== now) document.title = now;
    };
    tell();
    const head = new MutationObserver(tell);
    head.observe(document.head, { childList: true, subtree: true, characterData: true });
    document.addEventListener("visibilitychange", tell);
    return () => {
      head.disconnect();
      document.removeEventListener("visibilitychange", tell);
      document.title = own;
      if (icon) icon.href = APP.icon;
    };
  }, [loud, title, out]);

  const seen = () => {
    acknowledge(all);
    setOpen(false);
  };
  const button =
    "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[scale] duration-150 active:scale-[0.97] pointer-coarse:min-h-11";
  return (
    <aside ref={box} aria-label="Alerts" className="sticky top-0 z-40 font-sans" data-alarm={first?.level ?? "quiet"}>
      <div
        className={cx(
          "flex min-h-14 items-center gap-3 border-b px-4 py-1.5 sm:px-6",
          first ? `level-${first.level} border-transparent bg-(--fill) text-(--on)` : "border-edge bg-bg",
        )}
      >
        {first ? <Shout a={first} loud={!!loud} /> : <Quiet s={s} all={all} />}
        {all.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={cx(button, "bg-bg text-fg", !first && "border border-edge hover:border-signal")}
          >
            <Counts all={all} />
            <CaretDown
              size={12}
              weight="bold"
              className={cx("transition-[rotate]", open && "rotate-180")}
              aria-hidden
            />
          </button>
        )}
        {first && (
          <button type="button" onClick={seen} className={cx(button, "border-2 border-current max-sm:hidden")}>
            got it
          </button>
        )}
      </div>
      {open && all.length > 0 && (
        <div className="absolute inset-x-0 top-full max-h-[70dvh] overflow-y-auto overscroll-contain border-b border-edge bg-bg shadow-[0_24px_48px_rgb(0_0_0/0.35)]">
          <ul className="mx-auto max-w-[1240px] px-4 sm:px-6">
            {all.map((a) => (
              <Row key={a.id + a.since} a={a} />
            ))}
          </ul>
          {first && (
            <p className="p-4 sm:hidden">
              <button type="button" onClick={seen} className={cx(button, "w-full justify-center border border-edge")}>
                got it
              </button>
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

function Shout({ a, loud }: { a: Alert; loud: boolean }) {
  const { Icon, word } = LEVEL[a.level];
  return (
    <>
      <Icon size={26} weight="fill" className={cx("shrink-0", loud && "beacon")} aria-hidden />
      <p className="min-w-0 flex-1 leading-snug max-sm:text-sm" aria-live="polite">
        <span className="line-clamp-2">
          <strong className="font-semibold">
            {word}: {a.who}.
          </strong>{" "}
          {a.title}
          {a.since > 0 && <span className="max-md:hidden">, {ago(a.since)}</span>}
        </span>
      </p>
    </>
  );
}

function Quiet({ s, all }: { s: Session; all: Alert[] }) {
  const asked = s.officialAt !== null || all.length > 0;
  const word = heard(s.case.official);
  const worst = all.at(0)?.level ?? (word ? null : "info");
  return (
    <>
      <span className={asked ? undefined : "live"}>
        <Light level={asked ? worst : "info"} size={20} />
      </span>
      <p className="min-w-0 flex-1 leading-snug text-dim max-sm:text-sm">
        {!asked
          ? `Asking the ${BACKBONE} companies the internet runs on`
          : all.length
            ? "Nothing new. What you have seen is still going on."
            : word === BACKBONE
              ? `All clear at the ${BACKBONE} companies the internet runs on`
              : word
                ? `All clear at ${word} of the ${BACKBONE} companies the internet runs on, and no word from the rest`
                : "No word from the companies the internet runs on"}
      </p>
    </>
  );
}

const Counts = ({ all }: { all: Alert[] }) => (
  <span className="flex items-center gap-2.5 readout text-xs">
    {countOf(all).map(({ level, n }) => (
      <span key={level} className="flex items-center gap-1">
        <LevelIcon level={level} />
        <Num value={n} aria-hidden />
        <span className="sr-only">{n}</span>
        <span className="sr-only"> {n === 1 ? LEVEL[level].word.toLowerCase() : LEVEL[level].many},</span>
      </span>
    ))}
    <span className="sr-only">{plural(all.length, "alert")} in all</span>
  </span>
);
function LevelIcon({ level }: { level: Level }) {
  const { Icon } = LEVEL[level];
  return <Icon size={15} weight="fill" className={`level-${level} text-(--ink)`} aria-hidden />;
}

function Row({ a }: { a: Alert }) {
  return (
    <li
      className={cx(
        `level-${a.level}`,
        "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-0.5 border-edge py-3 not-first:border-t md:grid-cols-[104px_170px_minmax(0,1fr)_auto]",
      )}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-(--ink)">
        <LevelIcon level={a.level} />
        {LEVEL[a.level].word}
      </span>
      <span className="flex min-w-0 items-center gap-2 font-medium">
        {!a.who.startsWith("Your ") && <Brand name={a.who} size={15} className="shrink-0" />}
        <span className="truncate">{a.who}</span>
      </span>
      <span className="min-w-0 max-md:col-span-2">{a.url ? <Out href={a.url}>{a.title}</Out> : a.title}</span>
      <span className="readout text-dim max-md:col-span-2">{a.since > 0 && ago(a.since)}</span>
    </li>
  );
}
