import { Broadcast, CaretDown, GlobeHemisphereWest, Prohibit } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { shortName } from "../clues/names";
import type { Case, Service } from "../detective/case";
import { alertsOf, levelOf, type Alert } from "../status/alerts";
import { IODA } from "../status/nearby";
import type { Level, Official } from "../status/read";
import { COMPANIES, type Board, type Company, type Group } from "../status/sources";
import { ago, cx, Light, ms, Out, plural } from "./bits";
import { Brand } from "./brands";
import { Drop } from "./controls";

/** Side by side, and about as long as each other. */
const COLUMNS: Group[][] = [
  ["Internet providers", "Data centres", "Build"],
  ["AI", "Everyday"],
  ["Social", "Play"],
];

/**
 * Everybody that much depends on, one row for each company. Who is well gets a quiet line, who isn't says so there and
 * then, and what lies behind a row opens when it is pressed.
 */
export function Services({ c, seen }: { c: Case; seen: string[] }) {
  return (
    <div className="grid items-start gap-x-10 gap-y-4 md:grid-cols-2 md:gap-y-9 lg:grid-cols-3">
      {COLUMNS.map((groups, i) => (
        <div
          key={groups[0]}
          className={cx(
            "grid min-w-0 items-start gap-x-10 gap-y-4 md:gap-y-9",
            // where there is only room for two columns, the third lies down under them
            i === 2 && "md:max-lg:col-span-2 md:max-lg:grid-cols-2",
          )}
        >
          {groups.map((group) => (
            <Kind key={group} group={group} c={c} seen={seen} />
          ))}
        </div>
      ))}
    </div>
  );
}

type Line = { key: string; quiet: boolean; row: ReactNode };

function Kind({ group, c, seen }: { group: Group; c: Case; seen: string[] }) {
  const [open, setOpen] = useState(false);
  const lines = [
    ...(group === "Internet providers" ? here(c, seen) : []),
    ...COMPANIES.filter((k) => k.group === group).map((k) => lineOf(k, c, seen)),
  ];
  const well = lines.filter((l) => l.quiet).length;
  return (
    <section className="min-w-0">
      <div className="flex min-h-11 items-center justify-between gap-4 border-b border-edge md:min-h-0 md:pb-2.5">
        <h3 className="leading-none font-medium">{group}</h3>
        {well > 0 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-h-11 items-center gap-1.5 text-sm text-dim md:hidden"
          >
            {open ? "Show less" : well === lines.length ? `All ${well} are well` : `${well} more are well`}
            <CaretDown
              size={12}
              aria-hidden
              className={cx("transition-transform duration-200", open && "rotate-180")}
            />
          </button>
        )}
      </div>
      <ul>
        {lines.map(({ key, quiet, row }) => (
          // a phone has no room for those that are well
          <li key={key} className={cx("border-b border-edge last:border-b-0", quiet && !open && "max-md:hidden")}>
            {row}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- the visitor's own provider and country, measured from outside

function here(c: Case, seen: string[]): Line[] {
  const { who, nearby } = c;
  if (!who) return [];
  const country = new Intl.DisplayNames(["en"], { type: "region" }).of(who.country) ?? who.country;
  const line = (name: string, which: "provider" | "country", icon: ReactNode, page: string): Line => {
    const told = nearby?.[which];
    const about = `Your ${which}`;
    const alerts = alertsOf(about, told);
    return {
      key: which,
      quiet: !alerts.length,
      row: (
        <Row
          name={name}
          also={about.toLowerCase()}
          icon={icon}
          alerts={alerts}
          seen={seen}
          end={told ? "reachable" : "–"}
        >
          <p>
            {told
              ? `${told.says}.`
              : nearby
                ? "Too small to be measured from outside, or not measured just now."
                : "Not asked yet."}
          </p>
          <p className="mt-2 text-dim">
            Providers publish no status that a page can read. Georgia Tech measures from outside how many of their
            networks answer. <Out href={page}>See the measurements</Out>
          </p>
        </Row>
      ),
    };
  };
  return [
    ...(who.provider && who.asn
      ? [line(shortName(who.provider), "provider", <Broadcast size={20} aria-hidden />, `${IODA}/asn/${who.asn}`)]
      : []),
    line(country, "country", <GlobeHemisphereWest size={20} aria-hidden />, `${IODA}/country/${who.country}`),
  ];
}

// ---- a company

function lineOf(company: Company, c: Case, seen: string[]): Line {
  const { name, apps, boards } = company;
  const asked = apps.flatMap((a) => c.services?.find((s) => s.name === a.name) ?? []);
  const blocked = asked.filter((s) => s.blocked);
  const silent = asked.filter((s) => !s.ok && !s.blocked);
  // work that was announced is no trouble: it shows when the row is opened
  const alerts = boards
    .flatMap((b) => alertsOf(b.name, c.official?.[b.name], b.page))
    .filter((a) => a.level !== "info");
  const some = (these: Service[], what: string) =>
    these.length === apps.length
      ? what
      : these.length === 1
        ? `${these[0].name}: ${what}`
        : `${these.length} of ${apps.length}: ${what}`;
  const end = silent.length ? (
    <span className="text-alarm">{some(silent, "no answer")}</span>
  ) : blocked.length ? (
    <span className="flex items-center gap-1">
      <Prohibit size={13} aria-hidden />
      {some(blocked, "blocked")}
    </span>
  ) : asked.length ? (
    // of several, the slowest: the others are nearer
    `${ms(Math.max(...asked.map((s) => s.ms)))} ms`
  ) : (
    "–"
  );
  return {
    key: name,
    quiet: !alerts.length && !silent.length,
    row: (
      <Row
        name={name}
        also={apps.length > 1 ? apps.flatMap((a) => (a.name === name ? [] : a.name)).join(", ") : undefined}
        icon={<Brand name={name} size={18} />}
        alerts={alerts}
        seen={seen}
        end={end}
        silent={silent.length > 0}
      >
        <dl className="space-y-1">
          {apps.map((a) => (
            <Answer
              key={a.name}
              name={apps.length > 1 ? a.name : "From here"}
              s={asked.find((s) => s.name === a.name)}
            />
          ))}
        </dl>
        {blocked.length > 0 && (
          <p className="mt-2 text-dim">
            Blocked on your side, by an ad blocker, tracking protection or a name filter. The question never left, so it
            says nothing about {name}.
          </p>
        )}
        {boards.map((b) => (
          <Word
            key={b.name}
            board={b}
            title={boards.length > 1 ? b.name : "What it says of itself"}
            told={c.official?.[b.name]}
          />
        ))}
        {!boards.length && <p className="mt-3 border-t border-edge pt-3 text-dim">{name} publishes no status.</p>}
      </Row>
    ),
  };
}

function Answer({ name, s }: { name: string; s?: Service }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{name}</dt>
      <dd className={cx("readout", s && !s.ok && !s.blocked ? "text-alarm" : "text-dim")}>
        {!s ? "not asked yet" : s.ok ? `answers in ${ms(s.ms)} ms` : s.blocked ? "blocked" : "no answer"}
      </dd>
    </div>
  );
}

const MOST = 4;
/** What a company says of itself on one of its pages. */
function Word({
  board: { name, page, read, only },
  title,
  told,
}: {
  board: Board;
  title: string;
  told: Official | null | undefined;
}) {
  const all = alertsOf(name, told, page);
  return (
    <div className="mt-3 border-t border-edge pt-3">
      <div className="flex items-center gap-2">
        {told && <Light level={levelOf(all.filter((a) => a.level !== "info"))} size={18} />}
        <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
        <Out href={page} className="shrink-0">
          status page ↗
        </Out>
      </div>
      {all.length ? (
        <ul className="mt-1.5 space-y-1.5">
          {all.slice(0, MOST).map((a) => (
            <li key={a.id + a.since}>
              {a.url && a.url !== page ? <Out href={a.url}>{a.title}</Out> : a.title}
              {a.since > 0 && <span className="text-dim">, {ago(a.since)}</span>}
            </li>
          ))}
          {all.length > MOST && <li className="text-dim">and {all.length - MOST} more</li>}
        </ul>
      ) : (
        <p className="mt-1 text-dim">
          {told ? `${told.says}.` : !read ? null : told === null ? "It couldn't be read just now." : "Not asked yet."}
        </p>
      )}
      {only && <p className="mt-1 text-dim">{only}</p>}
    </div>
  );
}

// ---- a row

function Row({
  name,
  also,
  icon,
  alerts,
  seen,
  end,
  silent,
  children,
}: {
  name: string;
  also?: string;
  icon: ReactNode;
  alerts: Alert[];
  seen: string[];
  end: ReactNode;
  /** It doesn't answer from here: said beside whatever the company admits. */
  silent?: boolean;
  children: ReactNode;
}) {
  const level: Level | null = levelOf(alerts);
  const lit = level === "critical" || level === "alert";
  const loud = lit && alerts.some((a) => a.level === level && !seen.includes(a.id));
  return (
    <Drop
      title={name}
      trigger={
        <button
          type="button"
          className={cx(
            level && `level-${level}`,
            "grid min-h-10 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3 py-1.5 text-left pointer-coarse:min-h-11",
            lit
              ? "-mx-3 my-1 w-[calc(100%+1.5rem)] rounded-lg bg-(--fill) px-3 text-(--on) shadow-[0_0_calc(var(--glow)*16px)_color-mix(in_oklab,var(--fill)_40%,transparent)]"
              : "w-full transition-colors duration-150 hover:bg-fg/5",
          )}
        >
          <span className="grid place-items-center">{icon}</span>
          <span className={cx("min-w-0", !lit && "flex items-baseline gap-x-2.5")}>
            <span className={cx("shrink-0", lit && "font-medium")}>{name}</span>
            {level ? (
              <span className={cx("text-sm", lit ? "line-clamp-2 leading-snug" : "min-w-0 truncate text-dim")}>
                {alerts[0].title}
              </span>
            ) : (
              also && <span className="min-w-0 truncate text-sm text-dim">{also}</span>
            )}
          </span>
          <span className="flex items-center gap-2">
            {(!level || silent) && <span className={cx("readout", lit ? "*:text-inherit!" : "text-dim")}>{end}</span>}
            {level && <Light level={level} size={18} className={cx(lit && "text-inherit!", loud && "beacon")} />}
          </span>
        </button>
      }
    >
      {children}
    </Drop>
  );
}

/** In a sentence or two: who doesn't answer, and who admits to something. */
export function summary(c: Case): string {
  if (!c.services || !c.official) return "What answers from here, and what each company says of itself.";
  const few = (names: string[]) =>
    names.length > 3
      ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`
      : names.length > 1
        ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
        : names[0];
  const silent = c.services.filter((s) => !s.ok && !s.blocked).map((s) => s.name);
  const blocked = c.services.filter((s) => s.blocked);
  const worst = COMPANIES.map(({ name, boards }) => ({
    name,
    level: levelOf(boards.flatMap((b) => alertsOf(b.name, c.official?.[b.name]))),
  }));
  const large = worst.filter((w) => w.level === "critical" || w.level === "alert").map((w) => w.name);
  const small = worst.filter((w) => w.level === "warning").map((w) => w.name);
  return [
    silent.length
      ? `${few(silent)} ${silent.length === 1 ? "doesn't" : "don't"} answer from here.`
      : "Everyone who was asked answers from here.",
    blocked.length ? `${plural(blocked.length, "service")} couldn't be asked: something on your side blocks them.` : "",
    large.length ? `Large trouble at ${few(large)}.` : "",
    small.length ? `Something small at ${few(small)}.` : "",
    large.length || small.length
      ? ""
      : Object.values(c.official).some(Boolean)
        ? "No company reports trouble."
        : "No company could be asked how it is.",
  ]
    .filter(Boolean)
    .join(" ");
}
