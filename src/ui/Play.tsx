import type { Region } from "../detective/case";
import { numbers } from "../detective/quality";
import { GAMES, serverOf } from "../games/servers";
import type { Session } from "../session";
import { median } from "../speed/math";
import { moodOf, steadiness, tally, type Minute, type Mood, type Steadiness } from "../watch/steady";
import { clock, cx, Empty, ms, Out, plural } from "./bits";
import { Num } from "./Num";
import { roundUp } from "./FlowChart";

const colour = (v: number) =>
  v <= 70 ? "text-ok" : v <= 110 ? "text-warning" : v <= 180 ? "text-alert" : "text-alarm";

/** How far away the games are played: the line's own delay, and then the way to each game's nearest city. */
export function Servers({ world, s }: { world: Region[] | null; s: Session }) {
  if (!world) return <Empty>Investigate, and the way to the cities where games are hosted is timed.</Empty>;
  const own = numbers(s.case).idle;
  return (
    <>
      <dl className="border-t border-edge">
        {own !== null && <Row name="your line alone" where="to the nearest exchange" value={own} colour="text-fg" />}
        {GAMES.map((g) => {
          const server = serverOf(g, world);
          return (
            <Row
              key={g.name}
              name={<Out href={g.source}>{g.name}</Out>}
              where={server ? server.city : "none of its cities answered"}
              value={server?.ms ?? null}
              colour={server ? colour(server.ms) : "text-dim"}
              says={g.says}
            />
          );
        })}
      </dl>
      <p className="mt-4 text-sm text-dim">
        A page can&apos;t ask a game&apos;s own server, so it times the way to Amazon&apos;s data centre in the same
        city or beside it. The game adds a few milliseconds of its own.
      </p>
    </>
  );
}

function Row({
  name,
  where,
  value,
  colour,
  says,
}: {
  name: React.ReactNode;
  where: string;
  value: number | null;
  colour: string;
  says?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-edge py-3">
      <dt className="min-w-0">
        {name}
        <span className="block text-sm text-dim">{says ? `${where}. ${says}` : where}</span>
      </dt>
      <dd className={cx("shrink-0 readout text-base", colour)}>
        <Num value={value} suffix=" ms" />
      </dd>
    </div>
  );
}

const MOODS: Record<Mood, { ink: string; word: string }> = {
  calm: { ink: "text-ok", word: "calm" },
  shaky: { ink: "text-warning", word: "shaky" },
  rough: { ink: "text-alarm", word: "rough" },
};
const SHOWN = 60;

/** A match lasts longer than a speed test: every minute the page has watched, from the usual delay up to the worst. */
export function Session({ s }: { s: Session }) {
  const now = s.beats.at(-1)?.sent ?? 0;
  const since = Math.max(s.minutes.at(-1)?.at ?? 0, now - 60_000);
  const running = tally(s.beats, since, now, s.step === "down" || s.step === "up");
  const shown = [...s.minutes.slice(1 - SHOWN), running];
  const quiet = [...s.minutes, running].filter((m) => !m.busy && m.n);
  const top = roundUp(Math.max(60, ...shown.map((m) => m.worst ?? 0)));
  const told = steadiness(s.minutes);
  const total = (of: "n" | "lost" | "spikes") => quiet.reduce((sum, m) => sum + m[of], 0);
  const figures: [name: string, value: number | null, unit?: string, ink?: string][] = [
    ["usually", median(quiet.flatMap((m) => m.median ?? [])), " ms"],
    ["at worst", quiet.length ? Math.max(...quiet.map((m) => m.worst ?? 0)) : null, " ms"],
    ["no answer", total("lost"), "", total("lost") ? "text-alarm" : undefined],
    ["late", total("spikes"), "", total("spikes") ? "text-warning" : undefined],
  ];
  const said = told ? describe(told) : "The first minute is still running.";
  return (
    <>
      <div className="flex gap-3">
        <div
          className="relative flex h-32 min-w-0 flex-1 items-end gap-px border-y border-edge sm:gap-[3px]"
          role="img"
          aria-label={said}
        >
          {Array.from({ length: SHOWN }, (_, i) => {
            const m = shown[i - (SHOWN - shown.length)];
            return m?.n ? <Bar key={i} m={m} top={top} /> : <i key={i} className="h-0.5 min-w-0 flex-1 bg-edge" />;
          })}
        </div>
        <p className="flex h-32 w-12 flex-col justify-between readout text-dim" aria-hidden>
          <span>{top} ms</span>
          <span>0</span>
        </p>
      </div>
      <p className="mt-2 mr-15 flex justify-between readout text-dim" aria-hidden>
        <span>an hour ago</span>
        <span>now</span>
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-y-4 sm:grid-cols-4">
        {figures.map(([name, value, unit, ink]) => (
          <div key={name}>
            <dt className="text-sm text-dim">{name}</dt>
            <dd className={cx("mt-0.5 readout text-base", ink)}>
              <Num value={value} suffix={unit} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5">{said}</p>
      <p className="mt-1 text-sm text-dim">
        One question a second, and several late answers in a minute is when a match stutters. Leave this page open while
        you play: afterwards you&apos;ll know whether it was the line, or you.
      </p>
    </>
  );
}

/** One minute: solid up to the usual delay, faint up to the worst, and red across the top when answers went missing. */
function Bar({ m, top }: { m: Minute; top: number }) {
  const mood = MOODS[moodOf(m)];
  const share = (v: number | null) => `${Math.max(2, ((v ?? 0) / top) * 100)}%`;
  const lost = m.lost > 0 && !m.busy;
  return (
    <span
      className={cx("relative h-full min-w-0 flex-1", m.busy ? "text-dim/60" : mood.ink)}
      title={`${clock(m.at).slice(0, 5)}, ${m.busy ? "a test was running" : mood.word}: usually ${ms(m.median)} ms, at worst ${ms(m.worst)} ms, ${m.lost} without an answer`}
    >
      <i
        className="absolute inset-x-0 bottom-0 rounded-t-xs bg-current opacity-30"
        style={{ height: share(m.worst) }}
      />
      <i className="absolute inset-x-0 bottom-0 rounded-t-xs bg-current" style={{ height: share(m.median) }} />
      {lost && <i className="absolute inset-x-0 top-0 h-1 bg-alarm" />}
    </span>
  );
}

function describe({ minutes, rough, shaky }: Steadiness) {
  const watched = `${plural(minutes, "minute")} watched`;
  if (!rough && !shaky) return minutes === 1 ? `${watched}, and calm.` : `${watched}, every one of them calm.`;
  return `${watched}: ${[rough && `${rough} rough`, shaky && `${shaky} shaky`].filter(Boolean).join(" and ")}.`;
}
