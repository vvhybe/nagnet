import { useState, type FormEvent, type ReactNode } from "react";
import { SAFETY } from "../detective/tongue";
import { pageOf, type Hole } from "../security/nvd";
import { checkModel, lookFromOutside, type Safety, type Session } from "../session";
import type { Level } from "../status/read";
import type { News } from "../security/radar";
import { cx, day, Empty, LEVEL, Light, Out, plural } from "./bits";
import { Field, Live, Pill } from "./controls";

const SHOWN = 5;

/** The holes that are known: in this browser, in the router, at the address, and everywhere else. */
export function Security({ s }: { s: Session }) {
  return (
    <div className="grid gap-x-12 gap-y-9 lg:grid-cols-2">
      <div className="min-w-0 space-y-9">
        <Browser s={s} />
        <Router s={s} />
        <Address s={s} />
      </div>
      <div className="min-w-0 space-y-9">
        <Attacks s={s} />
        <Radar s={s} />
      </div>
    </div>
  );
}

function Part({ title, level, children }: { title: string; level?: Level | null; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 flex items-center gap-2.5 text-lg font-medium">
        {level !== undefined && <Light level={level} />}
        {title}
      </h3>
      {children}
    </section>
  );
}
const Jab = ({ s, children }: { s: Session; children: string }) => (s.kind ? null : <p className="mt-2">{children}</p>);

function Browser({ s }: { s: Session }) {
  const { browser: b } = s.safety;
  if (!b)
    return (
      <Part title="This browser">
        <Empty>Its version is held against the list of known holes once the line has been followed.</Empty>
      </Part>
    );
  const used = b.exploited?.length ?? 0;
  const level = used ? "critical" : b.behind ? "warning" : b.exploited ? null : undefined;
  return (
    <Part title="This browser" level={level}>
      <p>
        {b.name} {b.version}
        <span className="text-dim">
          {b.latest === null ? "" : b.behind ? `, ${plural(b.behind, "version")} behind ${b.latest}` : ", up to date"}
        </span>
      </p>
      {b.exploited === null ? (
        <p className="mt-1 text-dim">The database of holes didn&apos;t answer, so this is unknown.</p>
      ) : used ? (
        <>
          <p className="mt-1">{plural(used, "known hole")} in it that attackers are using.</p>
          <Holes all={b.exploited} />
          <Jab s={s}>{SAFETY.browser}</Jab>
        </>
      ) : (
        <>
          <p className="mt-1 text-dim">No hole in this version is known to be used in attacks.</p>
          <Jab s={s}>{SAFETY.fine}</Jab>
        </>
      )}
    </Part>
  );
}

function Router({ s }: { s: Session }) {
  const [model, setModel] = useState("");
  const { router, asking, trouble } = s.safety;
  const used = router?.holes.filter((h) => h.exploited).length ?? 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (model.trim()) void checkModel(model.trim());
  };
  return (
    <Part title="Your router" level={router ? (used ? "critical" : (router.holes.at(0)?.level ?? null)) : undefined}>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <label htmlFor="router-model" className="w-full text-dim">
          A page can&apos;t see what router you have. The make and model are on its label.
        </label>
        <Field
          id="router-model"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="Archer AX21"
          maxLength={60}
          className="w-52 flex-1 sm:flex-none"
        />
        <Pill type="submit" disabled={!!asking}>
          {asking === "router" && <Live />}
          {asking === "router" ? "looking" : "look it up"}
        </Pill>
      </form>
      {trouble.router && <p className="mt-3 text-alert">{trouble.router}</p>}
      {router && (
        <div className="mt-3">
          <p>
            {router.total
              ? `${plural(router.total, "known hole")} for “${router.model}”${used ? `, ${used} used in attacks` : ""}.`
              : `Nothing on record for “${router.model}”. Check the spelling, or leave the maker out.`}
          </p>
          <Holes all={router.holes} />
          {router.total > 0 && <Jab s={s}>{SAFETY.router}</Jab>}
        </div>
      )}
    </Part>
  );
}

function Address({ s }: { s: Session }) {
  const { outside: o, lists, asking, trouble } = s.safety;
  const listed = !!lists?.on.length;
  return (
    <Part
      title="Your address, from outside"
      level={o ? (o.doors.at(0)?.level ?? (listed ? "alert" : null)) : undefined}
    >
      {!o && (
        <>
          <p className="max-w-[60ch] text-dim">
            Shodan knocks on every address of the internet and keeps what opened, and four blocklists keep who sent spam
            or attacks. Asking tells them your address, so they are only asked if you say so.
          </p>
          <Pill className="mt-3" disabled={!!asking || !s.case.who} onClick={() => void lookFromOutside()}>
            {asking === "outside" && <Live />}
            {asking === "outside" ? "asking" : "look from outside"}
          </Pill>
        </>
      )}
      {trouble.outside && <p className="mt-3 text-alert">{trouble.outside}</p>}
      {o && !o.doors.length && <p>No open door on record. That is how it should be.</p>}
      {o && o.doors.length > 0 && (
        <>
          <ul>
            {o.doors.map((d) => (
              <li key={d.port} className="flex items-baseline gap-3 border-t border-edge py-2 first:border-t-0">
                <Light level={d.level} size={15} className="self-center" />
                <span className="w-12 shrink-0 readout">{d.port}</span>
                <span>{d.what}</span>
              </li>
            ))}
          </ul>
          {o.holes.length > 0 && (
            <p className="mt-2">
              Shodan suspects {plural(o.holes.length, "known hole")} behind them:{" "}
              {o.holes.slice(0, SHOWN).map((id, i) => (
                <span key={id}>
                  {i > 0 && ", "}
                  <Out href={pageOf(id)}>{id}</Out>
                </span>
              ))}
              .
            </p>
          )}
          <p className="mt-2 text-sm text-dim">
            The record can be days old, and with mobile or shared addresses a door may be a neighbour&apos;s.
          </p>
        </>
      )}
      {asking !== "outside" && (o || lists) && <Listing lists={lists} />}
      {o && o.doors.length > 0 ? <Jab s={s}>{SAFETY.open}</Jab> : listed && <Jab s={s}>{SAFETY.listed}</Jab>}
    </Part>
  );
}

function Listing({ lists }: Pick<Safety, "lists">) {
  const on = lists?.on ?? [];
  return (
    <p className="mt-3 flex items-start gap-2.5">
      <Light level={on.length ? "alert" : lists?.asked ? null : "info"} size={15} className="mt-1" />
      <span className="max-w-[60ch]">
        {on.length ? (
          <>
            On the list of{" "}
            {on.map((l, i) => (
              <span key={l.name}>
                {i > 0 && ", "}
                <Out href={l.page}>{l.name}</Out>
              </span>
            ))}{" "}
            for spam or attacks, from here or from whoever had this address before. Sites that look at it ask whether
            you are a robot, or turn you away.
          </>
        ) : !lists ? (
          "The blocklists only know the older kind of address (IPv4), and yours is the new one."
        ) : lists.asked ? (
          `On none of the ${lists.asked} blocklists that answered.`
        ) : (
          "None of the blocklists answered."
        )}
      </span>
    </p>
  );
}

function Holes({ all }: { all: Hole[] }) {
  if (!all.length) return null;
  return (
    <>
      <ul className="mt-3">
        {all.slice(0, SHOWN).map((h) => (
          <li key={h.id} className="flex items-baseline gap-3 border-t border-edge py-2.5">
            <Light level={h.exploited ? "critical" : h.level} size={15} className="self-center" />
            <span className="min-w-0 flex-1">
              <Out href={pageOf(h.id)}>{h.id}</Out>
              {h.exploited && <span className="text-alarm"> used in attacks</span>}
              <span className="mt-0.5 line-clamp-2 text-sm text-dim">{h.text}</span>
            </span>
            <span className="readout text-dim">{h.score?.toFixed(1) ?? "–"}</span>
          </li>
        ))}
      </ul>
      {all.length > SHOWN && <p className="text-sm text-dim">The {SHOWN} worst are shown.</p>}
    </>
  );
}

function Attacks({ s }: { s: Session }) {
  const { attacks } = s.safety;
  return (
    <Part title="What attackers are using now">
      {!attacks ? (
        <Empty>Read as soon as the line has been followed.</Empty>
      ) : (
        <>
          <p className="max-w-[60ch] text-dim">
            The latest of {attacks.total.toLocaleString("en")} holes that CISA has seen used in real attacks. Red is
            used by ransomware gangs. If you run one of these, update it today.
          </p>
          <ul className="mt-3">
            {attacks.latest.map((a) => (
              <li key={a.id} className="flex items-baseline gap-3 border-t border-edge py-2.5">
                <Light level={a.level} size={15} className="self-center" />
                <span className="min-w-0 flex-1">
                  <Out href={pageOf(a.id)}>{a.title}</Out>
                  <span className={cx("mt-0.5 block readout", a.ransom ? "text-alarm" : "text-dim")}>
                    {a.id}
                    {a.ransom && ", ransomware"}
                    <span className="sr-only">. {LEVEL[a.level].word}</span>
                  </span>
                </span>
                <span className="shrink-0 readout text-dim">
                  {new Date(a.added).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Part>
  );
}

const KINDS: Record<News["kind"], string> = {
  outage: "outage",
  attack: "attack",
  hole: "security hole",
  routes: "hijacked routes",
};

function Radar({ s }: { s: Session }) {
  const { radar } = s.safety;
  if (!radar?.length) return null;
  return (
    <Part title="What Cloudflare saw happen">
      <p className="max-w-[60ch] text-dim">
        Cloudflare carries a fifth of the web, and writes down who went dark and who was attacked.{" "}
        <Out href="https://radar.cloudflare.com">See it live</Out>
      </p>
      <ul className="mt-3">
        {radar.map((n) => (
          <li key={n.url} className="flex items-baseline gap-3 border-t border-edge py-2.5">
            <span className="min-w-0 flex-1">
              <Out href={n.url}>{n.title}</Out>
              <span className="mt-0.5 block readout text-dim">{KINDS[n.kind]}</span>
            </span>
            <span className="shrink-0 readout text-dim">{day(n.at, false)}</span>
          </li>
        ))}
      </ul>
    </Part>
  );
}
