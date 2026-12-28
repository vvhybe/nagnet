import type { ReactNode } from "react";
import type { Session } from "../session";
import { coloOf, type Health, type Incident, type Official, type Uptime } from "../status/read";
import { places } from "../world/places";
import { Brand } from "./brands";
import { cx, day, Empty, HEALTHS, Out, PANEL, plural, Sign } from "./bits";

const MONTH = 30 * 86_400_000;
/** An ordinary day is a low green bar. What wasn't one is drawn in full. */
const BARS: Record<Health, string> = {
  ok: "var(--color-ok)",
  maintenance: "var(--color-info)",
  trouble: "var(--color-warning)",
  outage: "var(--color-alarm)",
};

/** The two that much of the web stands on, looked at more closely. */
export function StatusCards({ s }: { s: Session }) {
  const { official, who } = s.case;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card name="GitHub" page="https://www.githubstatus.com" told={official?.GitHub}>
        {official?.GitHub && <Github told={official.GitHub} past={s.github} now={s.officialAt ?? 0} />}
      </Card>
      <Card name="Cloudflare" page="https://www.cloudflarestatus.com" told={official?.Cloudflare}>
        {official?.Cloudflare && <Cloudflare told={official.Cloudflare} mine={who?.colo ?? null} />}
      </Card>
    </div>
  );
}

function Card({
  name,
  page,
  told,
  children,
}: {
  name: string;
  page: string;
  told: Official | null | undefined;
  children: ReactNode;
}) {
  return (
    <section className={cx(PANEL, "min-w-0 p-5 sm:p-7")}>
      <div className="flex items-start gap-4">
        <Brand name={name} size={24} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl leading-7 font-medium tracking-[-0.015em]">{name}</h3>
          {told && (
            <p className="mt-0.5 flex items-center gap-2">
              <Sign mark={HEALTHS[told.health]} size={18} />
              {told.says}
            </p>
          )}
        </div>
        <Out href={page} className="text-sm">
          status page ↗
        </Out>
      </div>
      <div className="mt-6">
        {children ||
          (told === null ? (
            <Empty>The status page couldn&apos;t be read just now. The next try is in a few minutes.</Empty>
          ) : (
            <Empty>Read as soon as the line answers.</Empty>
          ))}
      </div>
    </section>
  );
}

function Github({ told, past, now }: { told: Official; past: Session["github"]; now: number }) {
  const recent = past?.incidents?.filter((i) => now - i.since < MONTH) ?? null;
  return (
    <>
      <ul className="space-y-1.5">
        {told.parts.map((p) => {
          const up = past?.uptime?.[p.id];
          return (
            <li key={p.id} className="grid h-7 grid-cols-[minmax(0,8.5rem)_1fr_4rem] items-center gap-3">
              <span className="flex min-w-0 items-center gap-2">
                {p.health !== "ok" && <Sign mark={HEALTHS[p.health]} size={16} />}
                <span className="truncate" title={p.name}>
                  {p.name}
                </span>
              </span>
              {up ? <Days up={up} name={p.name} /> : <span />}
              <span className="text-right readout text-dim">
                {up ? `${up.share.toFixed(2)}%` : HEALTHS[p.health].word}
              </span>
            </li>
          );
        })}
      </ul>
      {past?.uptime && (
        <p className="mt-2 text-xs text-dim">
          Each bar is a day, the last 90 of them. The share is the uptime GitHub itself reports.
        </p>
      )}
      {recent && (
        <div className="mt-6">
          <h4 className="font-medium">
            {recent.length
              ? `${plural(recent.length, "incident")} in the last 30 days`
              : "No incident in the last 30 days"}
          </h4>
          <Incidents all={recent.slice(0, 3)} />
        </div>
      )}
    </>
  );
}

/** Ninety days side by side. A day with an incident stands out by its height too, not only its colour. */
function Days({ up, name }: { up: Uptime; name: string }) {
  const off = up.days.filter((d) => d.health !== "ok").length;
  const step = 100 / up.days.length;
  return (
    <svg
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      className="h-5 w-full"
      role="img"
      aria-label={`${name}: ${off ? `${plural(off, "day")} with an incident` : "no incident"} in ${up.days.length} days`}
    >
      {up.days.map((d, i) => (
        <rect
          key={d.date}
          x={i * step}
          y={d.health === "ok" ? 5 : 1}
          width={step * 0.66}
          height={d.health === "ok" ? 10 : 18}
          fill={BARS[d.health]}
          opacity={d.health === "ok" ? 0.55 : 1}
        >
          <title>{`${d.date}: ${HEALTHS[d.health].word.toLowerCase()}`}</title>
        </rect>
      ))}
    </svg>
  );
}

function Cloudflare({ told, mine }: { told: Official; mine: string | null }) {
  const sites = told.parts.filter(coloOf);
  const services = told.parts.filter((p) => !coloOf(p));
  const here = sites.find((p) => coloOf(p) === mine);
  const count = (h: Health) => sites.filter((p) => p.health === h).length;
  const off = services.filter((p) => p.health !== "ok");
  const shares = (["ok", "maintenance", "trouble", "outage"] as const)
    .map((h) => ({ h, n: count(h) }))
    .filter(({ n }) => n > 0);
  const WORDS: Record<Health, string> = {
    ok: "operational",
    maintenance: "in maintenance",
    trouble: "partly down or rerouted",
    outage: "down",
  };
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
        <div className="min-w-0">
          <dt className="text-sm text-dim">The data centre you reach</dt>
          <dd className="mt-0.5 text-lg font-medium">
            {mine ? `${places.colo(mine)?.city ?? mine} (${mine})` : "Not known yet"}
          </dd>
          {here && (
            <dd className="mt-0.5 flex items-center gap-1.5 text-sm">
              <Sign mark={HEALTHS[here.health]} size={16} />
              {HEALTHS[here.health].word}
            </dd>
          )}
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-dim">Services</dt>
          <dd className="mt-0.5 text-lg font-medium">
            {services.length - off.length} of {services.length}
          </dd>
          <dd className="mt-0.5 text-sm text-dim">operational</dd>
        </div>
      </dl>
      <div className="mt-6">
        <h4 className="font-medium">{sites.length} data centres</h4>
        <div className="mt-2 flex h-2 gap-0.5" aria-hidden>
          {shares.map(({ h, n }) => (
            <span
              key={h}
              className="min-w-1.5 rounded-full"
              style={{ flexGrow: n, background: BARS[h], opacity: h === "ok" ? 0.5 : 1 }}
            />
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-dim">
          {shares.map(({ h, n }) => (
            <li key={h} className="flex items-center gap-1.5">
              <Sign mark={HEALTHS[h]} size={14} />
              {n} {WORDS[h]}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6">
        <h4 className="font-medium">
          {told.incidents.length ? `${plural(told.incidents.length, "incident")} open now` : "No incident open"}
        </h4>
        <Incidents all={told.incidents.slice(0, 4)} />
      </div>
    </>
  );
}

function Incidents({ all }: { all: Incident[] }) {
  if (!all.length) return null;
  return (
    <ul className="mt-2">
      {all.map((i) => (
        <li key={`${i.since}${i.title}`} className="flex items-baseline gap-4 border-t border-edge py-2.5">
          <span className="min-w-0 flex-1">{i.url ? <Out href={i.url}>{i.title}</Out> : i.title}</span>
          <span className={"shrink-0 readout text-dim"}>{day(i.since, false)}</span>
        </li>
      ))}
    </ul>
  );
}
