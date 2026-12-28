import type { Case } from "../detective/case";
import { alertsOf, levelOf } from "../status/alerts";
import { SERVICES, type Known } from "../status/sources";
import { ago, cx, LEVEL, Light, ms } from "./bits";
import { Brand } from "./brands";

/** The board of warning lights: a window for each company, dark while it is well, and lit in the colour of its trouble. */
export function Backbone({ c, seen }: { c: Case; seen: string[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
      {SERVICES.filter((k) => k.group === "Backbone").map((k) => (
        <Window key={k.name} known={k} c={c} seen={seen} />
      ))}
    </ul>
  );
}

function Window({ known: { name, page, only }, c, seen }: { known: Known; c: Case; seen: string[] }) {
  const told = c.official?.[name];
  const mine = c.services?.find((s) => s.name === name);
  const all = alertsOf(name, told, page);
  const level = levelOf(all);
  const worst = all.at(0);
  const lit = level === "critical" || level === "alert";
  const loud = lit && all.some((a) => a.level === level && !seen.includes(a.id));
  const says =
    worst?.title ?? told?.says ?? (told === null ? "Its status page couldn't be read just now" : "Not asked yet");
  return (
    <li className="min-w-0">
      <a
        href={page}
        target="_blank"
        rel="noopener noreferrer"
        title={only}
        className={cx(
          level && `level-${level}`,
          "flex h-full min-h-33 flex-col rounded-xl border p-3.5 transition-[border-color,box-shadow] duration-150 sm:p-4",
          lit
            ? "border-transparent bg-(--fill) text-(--on) shadow-[0_0_calc(var(--glow)*22px)_color-mix(in_oklab,var(--fill)_45%,transparent)]"
            : level === "warning"
              ? "border-(--ink) bg-[color-mix(in_oklab,var(--fill)_14%,transparent)]"
              : level === "info"
                ? "border-(--ink)/50 bg-[color-mix(in_oklab,var(--fill)_10%,transparent)]"
                : "border-edge hover:border-signal",
        )}
      >
        <span className="flex items-center gap-2.5">
          <Brand name={name} size={18} className="shrink-0" />
          <strong className="min-w-0 flex-1 truncate font-medium">{name}</strong>
          {told ? (
            <Light level={level} size={20} className={cx(lit && "text-inherit!", loud && "beacon")} />
          ) : (
            <i className="size-2 rounded-full bg-edge" aria-hidden />
          )}
        </span>
        <span className={cx("mt-2.5 line-clamp-2 text-sm leading-snug", !lit && (level ? "text-fg" : "text-dim"))}>
          {says}
        </span>
        <span
          className={cx("mt-auto flex flex-wrap justify-between gap-x-3 pt-3 readout", lit ? "opacity-85" : "text-dim")}
        >
          <span className={cx(mine && !mine.ok && !lit && "text-alarm")}>
            {!mine ? "–" : mine.ok ? `${ms(mine.ms)} ms away` : "no answer"}
          </span>
          {worst && (
            <span>
              {all.length > 1
                ? `${all.length} open`
                : worst.since > 0
                  ? ago(worst.since)
                  : LEVEL[worst.level].word.toLowerCase()}
            </span>
          )}
        </span>
      </a>
    </li>
  );
}
